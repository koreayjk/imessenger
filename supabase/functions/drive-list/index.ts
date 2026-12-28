// Supabase Edge Function: drive-list
// 구글 드라이브의 '지정된 루트 폴더' 아래를 탐색해 목록을 돌려줍니다.
// 앱(index.html)의 자료실 화면에서 호출합니다.
//
// 루트 폴더는 공동체마다 다릅니다 (communities.drive_root_folder_id).
// 시크릿은 프로젝트 전체에 하나뿐이라 공동체별로 나눌 수 없어서,
// 폴더 ID 는 DB 에 두고 호출자의 토큰으로 소속 공동체를 서버에서 판단합니다.
// (클라이언트가 보내는 공동체 ID 를 그대로 믿으면 남의 공동체 폴더를 열 수 있습니다)
//
// 필요한 Secrets (Edge Functions → Secrets):
//   DRIVE_API_KEY         : Google Cloud 에서 만든 API 키 (Drive API 사용 설정 필요)
//                           ※ 없으면 GOOGLE_API_KEY 를 대신 사용합니다
//
// ※ 공동체에 폴더가 지정되지 않았으면 '아직 지정되지 않았습니다' 라고 답합니다.
//   예전에는 DRIVE_ROOT_FOLDER_ID 시크릿으로 되돌아갔는데, 그러면 폴더를 등록하지 않은
//   공동체가 전부 남의 공동체 자료실을 보게 됩니다. 그래서 되돌아가지 않습니다.
//
// 자료실은 두 칸입니다.
//   🏠 우리 공동체  : communities.drive_root_folder_id
//   🌐 전체 공용    : app_settings.drive_shared_folder_id_<종류> (총관리자만 정함)
//                     종류마다 따로 둡니다 — 리뉴젠 공동체 · 리뉴젠 아카데미 ·
//                     해외 그룹이 서로 다른 자료실을 봅니다.
// 요청의 scope 가 "shared" 면 공동체를 따지지 않고 전체 공용 폴더를 엽니다.
//
// 🔒 누가 볼 수 있나 (drive_visibility)
//   공동체 관리자가 폴더·파일마다 볼 수 있는 직급을 정합니다. 줄이 없으면 모두.
//   폴더에 걸면 그 안에 든 것도 전부 같이 걸립니다 (앞으로 넣을 것까지).
//   ⚠️ 폴더는 '링크가 있는 모든 사용자' 로 공유되어 있습니다. 그래서 목록에서만
//      빼면 소용이 없습니다 — 폴더 ID 를 아는 사람은 구글 드라이브에서 바로
//      열 수 있습니다. 관리자가 아닌 사람에게는 폴더 ID 를 **암호로 바꾼 표**로
//      내보내고, 가린 것은 있다는 사실도 알리지 않습니다.
//
// 폴더는 '링크가 있는 모든 사용자 - 뷰어' 로 공유되어 있어야 합니다.
//
// ※ API 키만으로 접근하면 구글이 parents(상위 폴더) 정보를 주지 않습니다.
//   그래서 상위로 거슬러 올라가지 않고, 루트에서 경로를 따라 내려가며 검증합니다.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const API_KEY = ((Deno.env.get("DRIVE_API_KEY") ?? Deno.env.get("GOOGLE_API_KEY")) ?? "").trim();
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const FOLDER_MIME = "application/vnd.google-apps.folder";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const DRIVE = "https://www.googleapis.com/drive/v3";
const COMMON = `key=${encodeURIComponent(API_KEY)}&supportsAllDrives=true&includeItemsFromAllDrives=true`;
const esc = (s: string) => String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");

async function driveGet(path: string): Promise<any> {
  const res = await fetch(`${DRIVE}${path}`);
  const text = await res.text();
  let body: any = null;
  try { body = JSON.parse(text); } catch { /* ignore */ }
  if (!res.ok) {
    const err: any = new Error(body?.error?.message || text.slice(0, 300));
    err.status = res.status;
    throw err;
  }
  return body;
}

const FILE_FIELDS = "id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink";

// 한 폴더의 바로 아래 항목 (페이지 전부 모음)
async function listChildren(folderId: string, foldersOnly = false): Promise<any[]> {
  const out: any[] = [];
  let pageToken = "";
  for (let i = 0; i < 10; i++) {
    const p = new URLSearchParams({
      q: `'${esc(folderId)}' in parents and trashed = false` + (foldersOnly ? ` and mimeType = '${FOLDER_MIME}'` : ""),
      fields: `nextPageToken, files(${FILE_FIELDS})`,
      pageSize: "200",
      orderBy: "folder,name",
    });
    if (pageToken) p.set("pageToken", pageToken);
    const data = await driveGet(`/files?${p.toString()}&${COMMON}`);
    out.push(...(data?.files || []));
    pageToken = data?.nextPageToken || "";
    if (!pageToken) break;
  }
  return out;
}

// 루트에서 경로를 따라 내려가며 각 단계가 실제 하위 폴더인지 확인
// 반환: 브레드크럼 [{id,name}, ...] (루트 포함)
async function walkPath(rootId: string, path: string[], canSee: (id: string) => boolean): Promise<{ id: string; name: string }[]> {
  let rootName = "";
  try {
    const meta = await driveGet(`/files/${encodeURIComponent(rootId)}?fields=id,name&${COMMON}`);
    rootName = meta?.name || "";
  } catch { rootName = ""; }

  const crumbs = [{ id: rootId, name: rootName }];
  let cur = rootId;
  for (const want of path.slice(0, 15)) {
    if (!want || want === rootId) continue;
    const kids = await listChildren(cur, true);
    //  가려진 폴더는 '없는 폴더' 와 똑같이 답한다 — 있다는 것도 알리지 않는다.
    const hit = kids.find((k: any) => k.id === want && canSee(k.id));
    if (!hit) { const e: any = new Error("PATH"); e.status = 403; throw e; }
    crumbs.push({ id: hit.id, name: hit.name || "" });
    cur = hit.id;
  }
  return crumbs;
}

// 검색 범위를 루트 하위로 제한하기 위해 폴더 목록을 모은다 (개수 제한)
//  가려진 폴더로는 내려가지 않는다. 안 그러면 이름 검색으로 새어 나온다.
async function collectFolders(rootId: string, canSee: (id: string) => boolean, maxFolders = 60): Promise<string[]> {
  const ids = [rootId];
  const queue = [rootId];
  while (queue.length && ids.length < maxFolders) {
    const cur = queue.shift()!;
    let kids: any[] = [];
    try { kids = await listChildren(cur, true); } catch { kids = []; }
    for (const k of kids) {
      if (ids.length >= maxFolders) break;
      if (!ids.includes(k.id) && canSee(k.id)) { ids.push(k.id); queue.push(k.id); }
    }
  }
  return ids;
}

function shape(f: any) {
  const isFolder = f.mimeType === FOLDER_MIME;
  return {
    id: f.id,
    name: f.name,
    isFolder,
    mimeType: f.mimeType,
    size: f.size ? Number(f.size) : null,
    modifiedTime: f.modifiedTime || "",
    viewUrl: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
    downloadUrl: isFolder ? "" : `https://drive.google.com/uc?export=download&id=${f.id}`,
    thumb: f.thumbnailLink || "",
  };
}

// ── 🔒 폴더 ID 를 표로 바꾸기 ─────────────────────────────────────
//  같은 폴더는 늘 같은 표가 됩니다 (앱이 들고 있다가 다시 보내므로).
//  표가 아닌 값은 그대로 폴더 ID 로 봅니다 — 홈 사진 위젯이 예전부터 ID 를
//  적어 두고 씁니다. 그래도 볼 수 있는 폴더인지는 walkPath 가 다시 따집니다.
const te = new TextEncoder();
const b64u = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (t: string) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
let _keys: Promise<{ enc: CryptoKey; mac: CryptoKey }> | null = null;
function tokenKeys() {
  if (!_keys) {
    _keys = (async () => {
      const h = (x: string) => crypto.subtle.digest("SHA-256", te.encode(x + SERVICE_KEY));
      return {
        enc: await crypto.subtle.importKey("raw", await h("drive-list:enc:"), "AES-CTR", false, ["encrypt", "decrypt"]),
        mac: await crypto.subtle.importKey("raw", await h("drive-list:mac:"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]),
      };
    })();
  }
  return _keys;
}
async function hideId(id: string): Promise<string> {
  const k = await tokenKeys();
  const iv = new Uint8Array(await crypto.subtle.sign("HMAC", k.mac, te.encode(id))).slice(0, 16);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-CTR", counter: iv, length: 64 }, k.enc, te.encode(id)));
  const out = new Uint8Array(16 + ct.length); out.set(iv); out.set(ct, 16);
  return "t_" + b64u(out);
}
async function realId(v: string): Promise<string> {
  if (!v.startsWith("t_")) return v;
  try {
    const raw = unb64u(v.slice(2));
    const k = await tokenKeys();
    const id = new TextDecoder().decode(await crypto.subtle.decrypt(
      { name: "AES-CTR", counter: raw.slice(0, 16), length: 64 }, k.enc, raw.slice(16)));
    return (await hideId(id)) === v ? id : v;
  } catch { return v; }
}

// ── 공동체 종류 ──────────────────────────────────────────────────
//  index.html 의 COMM_KINDS 와 짝입니다. 한쪽만 늘리면 어긋납니다.
//  ⚠️ 예전에는 'academy 냐 아니냐' 로만 갈랐습니다. 그러면 세 번째 종류를
//     더했을 때 그 그룹이 조용히 **리뉴젠 공동체 자료실을 보게** 됩니다.
//     남의 그룹 자료실이 보이는 그 사고가 처음에 이 파일을 고친 까닭입니다.
//     그러니 아는 종류만 그대로 쓰고, 모르는 값만 공동체로 봅니다.
const COMM_KIND_KO: Record<string, string> = {
  community: "리뉴젠 공동체",
  academy: "리뉴젠 아카데미",
  overseas: "해외 그룹",
};
function commKind(c: any): string {
  const v = String(c?.kind || "");
  return Object.prototype.hasOwnProperty.call(COMM_KIND_KO, v) ? v : "community";
}

// 호출자의 토큰으로 소속 공동체를 확인하고, 그 공동체의 루트 폴더를 돌려준다.
// 총관리자만 다른 공동체를 명시해 열 수 있다 (앱의 공동체 전환 기능 때문).
//
// scope = "shared" 면 공동체를 따지지 않고 '전체 공용 폴더' 를 돌려준다.
// 그 폴더는 app_settings 에 종류별로 하나씩 있고,
// **일부러 모두에게 보여주는** 폴더다 (총관리자만 정한다).
async function resolveRoot(req: Request, wantedCommunityId: string, scope: string) {
  if (!SUPABASE_URL || !SERVICE_KEY) {
    // DB 에 닿지 못하면 어느 공동체인지 알 수 없다. 모르면 아무것도 열지 않는다.
    const e: any = new Error("서버 설정이 끝나지 않았습니다. 잠시 뒤 다시 시도해 주세요.");
    e.status = 503;
    throw e;
  }
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const authHeader = req.headers.get("Authorization") || "";
  const userClient = createClient(SUPABASE_URL, ANON_KEY || SERVICE_KEY, {
    global: { headers: { Authorization: authHeader } }, auth: { persistSession: false },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) { const e: any = new Error("로그인이 필요합니다"); e.status = 401; throw e; }

  const { data: me } = await admin.from("members")
    .select("community_id, community_role").eq("id", user.id).single();
  if (!me) { const e: any = new Error("공동체 정보를 찾을 수 없습니다"); e.status = 403; throw e; }

  // ── 학부모는 자료실을 열지 않습니다 (선교사님 지시, 2026-12-05) ──
  //
  //  ⚠️ 앱에서 단추를 숨기는 것만으로는 **안 막힙니다.** 이 함수는 로그인만
  //     보고 역할을 보지 않았습니다. 그래서 학부모 계정의 토큰으로 그냥
  //     부르면 공동체 자료실 목록이 그대로 나왔습니다. 자물쇠는 여기입니다.
  //  자료실은 공동체 운영 자료를 담는 곳이라 학부모가 볼 자리가 아닙니다.
  //  학부모에게 보여드릴 것은 '내 아이' 화면에 따로 있습니다.
  //  ⚠️ 🌐 전체 공용 폴더(scope=shared)도 같이 막습니다. 한쪽만 막으면
  //     그쪽으로 그대로 들어옵니다.
  if (me.community_role === "parent") {
    const e: any = new Error("자료실은 학부모에게 열려 있지 않습니다.");
    e.status = 403;
    throw e;
  }

  // 클라이언트가 보낸 공동체 ID 는 공동체를 넘나들 수 있는 사람만 인정
  // (총관리자 · 부총관리자. 부총관리자는 읽기만 하지만 '보는 곳'이 따라와야 한다)
  const communityId = ((me.community_role === "super_admin" || me.community_role === "vice_admin") && wantedCommunityId) ? wantedCommunityId : me.community_id;

  const { data: comm } = await admin.from("communities")
    .select("drive_root_folder_id, name, kind").eq("id", communityId).single();

  // ── 🔒 누가 볼 수 있나 ──
  //  관리자 셋(총·부총·공동체)은 늘 다 봅니다. 나머지는 정해 둔 직급만.
  const seesAll = ["super_admin", "vice_admin", "community_admin"].includes(me.community_role);

  // ── 🌐 전체 공용 폴더 ──
  //  종류마다 **따로** 둔다. 리뉴젠 공동체 · 리뉴젠 아카데미 · 해외 그룹이
  //  서로 다른 자료실을 본다. 보고 있는 공동체의 종류를 따른다
  //  (총·부총관리자가 공동체를 바꾸면 그 종류의 공용 폴더가 보인다).
  if (scope === "shared") {
    const kind = commKind(comm);
    const { data: st } = await admin.from("app_settings")
      .select("value").eq("key", "drive_shared_folder_id_" + kind).maybeSingle();
    return {
      rootId: String((st as any)?.value || "").trim(),
      communityId,
      role: me.community_role,
      communityName: "",
      scope: "shared",
      sharedKind: kind,
      seesAll,
      canManage: false,                       // 볼 사람 정하기는 우리 공동체 칸에서만
      rules: new Map<string, string[]>(),
    };
  }

  //  ⚠️ 규칙을 못 읽었으면 '규칙이 없다' 로 치면 안 됩니다. 그러면 읽기가
  //     한 번 실패할 때마다 가려 둔 자료가 학생에게 열립니다. 닫습니다.
  const { data: vis, error: visErr } = await admin.from("drive_visibility")
    .select("item_id, roles").eq("community_id", communityId);
  if (visErr && !seesAll) {
    const e: any = new Error("자료실 설정을 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    e.status = 503;
    throw e;
  }
  const rules = new Map<string, string[]>((vis || []).map((r: any) => [String(r.item_id), (r.roles || []) as string[]]));
  //  정할 수 있는 사람인지는 데이터베이스의 규칙 하나에 묻습니다 (표도 같은 것을 씁니다).
  const { data: canEdit } = seesAll
    ? await userClient.rpc("can_edit_community", { p_id: communityId })
    : { data: false };
  //  폴더 ID 는 관리자만 읽는 표로 옮겼습니다. 옛 칸은 옮기기 전까지만 봅니다.
  const { data: dr } = await admin.from("community_drive_roots")
    .select("folder_id").eq("community_id", communityId).maybeSingle();
  // 이 공동체에 지정된 폴더만 쓴다. 없으면 빈 값 → 호출부에서 needsFolder 로 안내한다.
  const rootId = String((dr as any)?.folder_id || (comm as any)?.drive_root_folder_id || "").trim();
  return { rootId, communityId, role: me.community_role,
           communityName: (comm as any)?.name || "", scope: "mine",
           sharedKind: commKind(comm), seesAll, canManage: canEdit === true, rules };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    if (!API_KEY) {
      return json({ error: "드라이브 API 키가 없습니다. Supabase → Edge Functions → Secrets 에 DRIVE_API_KEY 를 추가하세요." }, 400);
    }

    const b = await req.json().catch(() => ({}));
    const search = (b.search || "").toString().trim();
    const path: string[] = await Promise.all(
      (Array.isArray(b.path) ? b.path : []).map((x: any) => String(x || "").trim()).filter(Boolean).slice(0, 15).map(realId));

    const wantScope = (String(b.scope || "mine").trim() === "shared") ? "shared" : "mine";
    const { rootId, communityName, scope, sharedKind, role, seesAll, canManage, rules } = await resolveRoot(req, String(b.communityId || "").trim(), wantScope);
    const kindKo = COMM_KIND_KO[sharedKind] || COMM_KIND_KO.community;
    if (!rootId) {
      return json({
        error: scope === "shared"
          ? `${kindKo} 그룹의 전체 공용 자료실 폴더가 아직 지정되지 않았습니다. 총관리자가 관리자 → 공동체 에서 등록해야 합니다.`
          : "이 공동체의 자료실 폴더가 아직 지정되지 않았습니다. 관리자 → 공동체 설정 에서 구글 드라이브 폴더 ID 를 등록해 주세요.",
        needsFolder: true,
        scope,
        sharedKind,
      }, 400);
    }

    // ── 🔒 이 사람에게 보여도 되나 · 어떤 모양으로 내보내나 ──
    //  자료실 전체에 건 규칙은 'root' 라는 이름으로 적힙니다 (폴더를 바꿔도 남게).
    const keyOf = (id: string) => (id === rootId ? "root" : id);
    const canSee = (id: string) => {
      if (seesAll) return true;
      const r = rules.get(keyOf(id));
      return !r || r.includes(role);
    };
    if (!canSee(rootId)) {
      return json({ error: "이 공동체의 자료실은 지금 내 직급에게 열려 있지 않습니다.", closed: true }, 403);
    }
    const out = async (f: any) => {
      const x: any = shape(f);
      if (!seesAll && x.isFolder) { x.id = await hideId(f.id); x.viewUrl = ""; }
      if (canManage) x.roles = rules.get(f.id) ?? null;       // null = 모두
      return x;
    };
    const outId = (id: string) => (seesAll ? Promise.resolve(id) : hideId(id));

    // ── 검색: 루트 하위 폴더들 안에서만 이름 검색 ──
    if (search) {
      const folderIds = await collectFolders(rootId, canSee);
      const parentsQ = folderIds.map((id) => `'${esc(id)}' in parents`).join(" or ");
      const p = new URLSearchParams({
        q: `name contains '${esc(search)}' and trashed = false and (${parentsQ})`,
        fields: `files(${FILE_FIELDS})`,
        pageSize: "100",
        orderBy: "folder,name",
      });
      const data = await driveGet(`/files?${p.toString()}&${COMMON}`);
      return json({
        v: 6,
        scope,
        sharedKind,
        canManage,
        rootId: await outId(rootId),
        folderId: await outId(rootId),
        communityName,
        files: await Promise.all((data?.files || []).filter((f: any) => canSee(f.id)).map(out)),
        breadcrumb: [],
        searchScopeLimited: folderIds.length >= 60,
      });
    }

    // ── 폴더 열기: 루트에서 경로를 따라 내려가며 검증 ──
    const crumbs = await walkPath(rootId, path, canSee);
    const folderId = crumbs[crumbs.length - 1].id;
    const files = await Promise.all((await listChildren(folderId)).filter((f: any) => canSee(f.id)).map(out));
    const breadcrumb = await Promise.all(crumbs.map(async (c) => ({
      id: await outId(c.id), name: c.name,
      ...(canManage ? { key: keyOf(c.id), roles: rules.get(keyOf(c.id)) ?? null } : {}),
    })));

    return json({ v: 6, scope, sharedKind, canManage, rootId: await outId(rootId), folderId: await outId(folderId),
                  communityName, files, breadcrumb });
  } catch (e: any) {
    const status = e?.status;
    let msg = String(e?.message || e);
    //  ⚠️ 우리가 던진 403 은 그대로 돌려줘야 합니다. 아래로 흘려보내면
    //     「구글이 요청을 거부했습니다」 로 덮어써져서, 왜 막혔는지 알 수
    //     없는 메시지가 학부모에게 보입니다.
    if (status === 401 || status === 503 || (status === 403 && /로그인|공동체 정보|열려 있지 않습니다/.test(msg))) {
      return json({ error: msg }, status);
    }
    if (status === 403 && msg === "PATH") {
      msg = "폴더 경로를 확인하지 못했습니다. 자료실을 새로고침한 뒤 다시 열어주세요.";
    } else if (status === 404) {
      msg = "폴더를 찾을 수 없습니다. 공동체 설정의 폴더 ID 가 맞는지, 폴더가 '링크가 있는 모든 사용자'로 공유되었는지 확인하세요.";
    } else if (status === 403) {
      msg = `구글이 요청을 거부했습니다. API 키에 Drive API 사용이 켜져 있는지 확인하세요. 상세: ${msg}`;
    }
    return json({ error: msg }, 400);
  }
});
