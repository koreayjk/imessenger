// Supabase Edge Function: abeka-sync
// 학생별 아베카 아카데미 달력(.ics)을 읽어 abeka_plan 에 채운다.
//
//   호출: { student_id }   — 그 학생의 공동체 교직원, 또는 학생 본인
//   하는 일: 저장된 달력 주소를 열어 → 줄로 바꿔 → 넣거나 고치고 → 달력에서 사라진
//            (그리고 체크도 안 된) 줄은 치운다. 체크된 줄은 달력에서 빠져도 남긴다.
//
//  ⚠️ 달력 주소에는 학생별 비밀 열쇠가 들어 있다.
//     · 이 함수는 주소를 클라이언트에 돌려주지 않는다 (상태·개수만)
//     · 로그와 오류 문구에도 주소를 넣지 않는다
//     · 아베카 아카데미 달력 주소가 아니면 열지 않는다 (서버가 남의 서버를 대신 열어 주지 않게)
//     · 다른 주소로 넘기는(리다이렉트) 응답은 따라가지 않는다
//
//  설치: db/아베카_DB설치.sql 을 먼저. 시크릿은 따로 필요 없다.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { parseAbekaIcs, normalizeAbekaUrl } from "./parse_ics.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

const MAX_BYTES = 6 * 1024 * 1024;   // 한 해 달력이 0.5MB 쯤 — 넉넉히 열 배
const FETCH_MS = 20000;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return await res.text();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) { try { await reader.cancel(); } catch { /* 이미 닫힘 */ } throw new Error("TOO_BIG"); }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { all.set(c, off); off += c.byteLength; }
  return new TextDecoder("utf-8").decode(all);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST 로 호출해 주세요." }, 405);
  if (!SUPABASE_URL || !SERVICE_KEY) return json({ error: "서버 설정이 빠져 있습니다." }, 500);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "로그인이 필요합니다." }, 401);

  const asUser = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: u, error: uErr } = await asUser.auth.getUser();
  const uid = u?.user?.id;
  if (uErr || !uid) return json({ error: "로그인 정보를 확인할 수 없습니다." }, 401);

  let body: any = {};
  try { body = await req.json(); } catch { /* 본문 없음 */ }
  const studentId = String(body?.student_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(studentId)) return json({ error: "학생을 알 수 없습니다." }, 400);

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  // 학생의 공동체는 서버가 정한다 (클라이언트가 보낸 값을 믿지 않는다)
  const { data: stu } = await admin.from("members").select("id, community_id").eq("id", studentId).maybeSingle();
  if (!stu || !stu.community_id) return json({ error: "학생을 찾을 수 없습니다." }, 404);
  const cid = stu.community_id as string;

  // 호출한 사람이 그 공동체 교직원인지는 DB 의 staff_of 에 묻는다 (보는 규칙과 같은 규칙)
  let allowed = uid === studentId;
  if (!allowed) {
    const { data: ok, error: sErr } = await asUser.rpc("staff_of", { cid });
    allowed = !sErr && ok === true;
  }
  if (!allowed) return json({ error: "권한이 없습니다." }, 403);

  const { data: link } = await admin.from("abeka_links").select("url").eq("student_id", studentId).maybeSingle();
  const url = normalizeAbekaUrl(link?.url || "");
  if (!url) {
    return json({ error: link?.url ? "저장된 주소가 아베카 아카데미 달력 주소가 아닙니다." : "달력 주소가 아직 없습니다." });
  }

  const fail = async (msg: string) => {
    await admin.from("abeka_links").update({ last_status: "오류: " + msg, updated_at: new Date().toISOString() })
      .eq("student_id", studentId);
    return json({ error: msg });
  };

  // ── 달력 받기 ─────────────────────────────────────────────
  let text = "";
  try {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_MS),
      headers: { Accept: "text/calendar, text/plain;q=0.8" },
    });
    if (res.status >= 300 && res.status < 400) return await fail("아베카가 다른 주소로 보냈어요. 달력 주소를 다시 받아 넣어 주세요.");
    if (res.status === 404 || res.status === 410) return await fail("달력 주소가 만료됐어요. 아베카에서 새 주소를 받아 넣어 주세요.");
    if (!res.ok) return await fail("아베카가 달력을 주지 않았어요 (" + res.status + "). 잠시 뒤 다시 해 주세요.");
    text = await readCapped(res);
  } catch (e) {
    const m = String((e as Error)?.message || e);
    if (m === "TOO_BIG") return await fail("달력이 너무 커서 받지 않았어요.");
    if (/timed? ?out|abort/i.test(m)) return await fail("아베카가 제때 답하지 않았어요. 잠시 뒤 다시 해 주세요.");
    return await fail("아베카에 연결하지 못했어요.");   // 오류 글에 주소가 섞일 수 있어 그대로 쓰지 않는다
  }
  if (!/BEGIN:VCALENDAR/.test(text)) return await fail("달력 파일이 아니에요. 주소를 다시 확인해 주세요.");

  const { rows, skipped } = parseAbekaIcs(text);
  if (!rows.length) return await fail("달력에서 읽을 일정을 찾지 못했어요.");

  // ── 넣기 · 고치기 (체크 칸은 건드리지 않는다 — 보내는 칸에 없으면 그대로 남는다) ──
  const now = new Date().toISOString();
  const payload = rows.map((r: any) => ({
    community_id: cid, student_id: studentId, plan_key: r.plan_key, plan_date: r.plan_date,
    end_date: r.end_date, kind: r.kind, lesson: r.lesson, course: r.course, subject: r.subject,
    grp: r.grp, title: r.title, seq: r.seq, updated_at: now,
  }));

  const { data: before } = await admin.from("abeka_plan").select("id, plan_key, checked_at")
    .eq("student_id", studentId).limit(20000);
  const had = new Set((before || []).map((x: any) => x.plan_key));

  for (let i = 0; i < payload.length; i += 400) {
    const { error } = await admin.from("abeka_plan")
      .upsert(payload.slice(i, i + 400), { onConflict: "student_id,plan_key" });
    if (error) return await fail("저장하지 못했어요: " + String(error.message || "").slice(0, 120));
  }

  // 달력에서 사라졌고 체크도 안 된 줄만 치운다 (체크된 줄은 기록이라 남긴다)
  const keep = new Set(rows.map((r: any) => r.plan_key));
  const stale = (before || []).filter((x: any) => !keep.has(x.plan_key) && !x.checked_at).map((x: any) => x.id);
  for (let i = 0; i < stale.length; i += 100) {
    const { error } = await admin.from("abeka_plan").delete().in("id", stale.slice(i, i + 100));
    if (error) break;   // 못 치워도 가져온 것은 유효하다
  }

  const added = rows.filter((r: any) => !had.has(r.plan_key)).length;
  await admin.from("abeka_links").update({
    last_synced_at: now,
    // 모르는 모양이라 건너뛴 일정이 있으면 선생님이 알 수 있게 적어 둔다
    //  (글이 아니라 'ok:skipped=3' 꼴로 — 화면이 한글·영어로 알아서 풀어 쓴다)
    last_status: skipped > 0 ? `ok:skipped=${skipped}` : "ok",
    item_count: rows.length, updated_at: now,
  }).eq("student_id", studentId);

  return json({ ok: true, count: rows.length, added, removed: stale.length, skipped });
});
