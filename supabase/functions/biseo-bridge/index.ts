// IM비서 ↔ TCS 다리 — IM비서 서버만 부릅니다 (x-bridge-secret).
//
//   POST { action:'claim',  code }            → 연결 열쇠 발급 (코드는 한 번 쓰면 사라짐)
//   POST { action:'claim_email', email }       → 같은 이메일(확인된 계정)이면 코드 없이 연결 열쇠 발급
//   POST { action:'status', token, tz, date? } → 오늘 보고·미팅 기록 제출 현황
//   POST { action:'communities', token }       → 볼 수 있는 공동체 (총관리자는 여러 곳)
//   POST { action:'unlink', token }            → 연결 끊기
//
//  status 에는 보고 규칙(report_rules) 현황 reports 도 들어갑니다 (내가 올릴 것 · 내가 받는 것).
//  읽기만 합니다. 노트 내용은 보내지 않고 '누가 썼나 · 언제 · 링크' 만 보냅니다.
//  관리자(총관리자·관리자·부총관리자)는 공동체 전체를, 그 밖의 교직원은 자기 것만 봅니다.
//
//  배포:  supabase functions deploy biseo-bridge --no-verify-jwt
//  비밀값: biseo_bridge_config 표의 secret (IM비서 쪽 biseo_config 의 tcs_bridge_secret 과 같은 값)
import { createClient } from 'npm:@supabase/supabase-js@2';

const APP = 'https://koreayjk.github.io/imessenger/';
const ADMIN_ROLES = ['super_admin', 'community_admin', 'vice_admin'];
const WRITER_ROLES = ['teacher', 'staff', 'community_admin', 'vice_admin', 'admin_officer'];

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });

async function sha256(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function localDay(tz: string, at = Date.now()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(at)).map((x) => [x.type, x.value]),
  );
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, dow, minutes: +p.hour * 60 + +p.minute };
}

// 어떤 시간대의 'YYYY-MM-DD HH:MM' 을 실제 시각(ms)으로
function zonedToMs(date: string, hhmm: string, tz: string) {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(guess)).map((x) => [x.type, x.value]),
  );
  const asLocal = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return guess - (asLocal - guess);
}
// 보고 규칙의 지금 기간 기준 날짜 (매일=오늘, 매주=월요일, 매달=1일, 한 번=그날)
function ruleAnchor(r: Record<string, unknown>) {
  const t = localDay(String(r.tz || 'America/Chicago'));
  const d = new Date(t.date + 'T00:00:00Z');
  const f = (x: Date) => x.toISOString().slice(0, 10);
  if (r.freq === 'weekly') { const w = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() - (w - 1)); return f(d); }
  if (r.freq === 'monthly') { d.setUTCDate(1); return f(d); }
  if (r.freq === 'once') return String(r.once_date || t.date);
  return t.date;
}
function ruleDueMs(r: Record<string, unknown>, anchor: string) {
  const d = new Date(anchor + 'T00:00:00Z');
  if (r.freq === 'weekly') d.setUTCDate(d.getUTCDate() + Number(r.weekday) - 1);
  else if (r.freq === 'monthly') {
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(Number(r.day_of_month), last));
  } else if (r.freq === 'once') return zonedToMs(String(r.once_date || anchor), String(r.due_time).slice(0, 5), String(r.tz));
  return zonedToMs(d.toISOString().slice(0, 10), String(r.due_time).slice(0, 5), String(r.tz));
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  // 공유 비밀값: 비밀값 칸(BISEO_BRIDGE_SECRET) 이 있으면 그것, 없으면 biseo_bridge_config 표 (서비스 키로만 읽힘)
  let secret = Deno.env.get('BISEO_BRIDGE_SECRET') ?? '';
  if (!secret) {
    const { data } = await db.from('biseo_bridge_config').select('v').eq('k', 'secret').maybeSingle();
    secret = (data?.v as string) ?? '';
  }
  if (!secret || req.headers.get('x-bridge-secret') !== secret) return json({ error: 'forbidden' }, 403);
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? '');

  try {
    if (action === 'claim') {
      const code = String(body.code ?? '').replace(/\D/g, '');
      if (code.length !== 6) return json({ error: '6자리 코드를 넣어 주세요' }, 400);
      const { data: row } = await db.from('biseo_links').select('id,member_id').eq('code', code)
        .gt('code_expires', new Date().toISOString()).is('linked_at', null).maybeSingle();
      if (!row) return json({ error: '코드가 맞지 않거나 시간이 지났어요. TCS에서 새 코드를 받아 주세요' }, 404);
      const token = crypto.randomUUID() + crypto.randomUUID();
      await db.from('biseo_links').update({ code: null, code_expires: null, token_hash: await sha256(token), linked_at: new Date().toISOString() }).eq('id', row.id);
      const { data: m } = await db.from('members').select('id,name,community_id,community_role').eq('id', row.member_id).single();
      const { data: c } = await db.from('communities').select('id,name').eq('id', m!.community_id).maybeSingle();
      return json({ token, member: { id: m!.id, name: m!.name, role: m!.community_role }, community: c ?? null });
    }

    if (action === 'claim_email') {
      // 같은 이메일로 IM Keeper 에 로그인한 사람을 코드 없이 연결한다.
      // IM Keeper 서버가 '확인된 이메일' 만 보냅니다. 여기서도 TCS 쪽 이메일이 확인된 계정인지 한 번 더 봅니다.
      const email = String(body.email ?? '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'email' }, 400);
      const { data: ms } = await db.from('members').select('id,name,community_id,community_role,status,email').ilike('email', email).eq('status', 'approved');
      const hit = (ms ?? []).filter((x) => String(x.email ?? '').toLowerCase() === email);
      if (hit.length !== 1) return json({ error: 'no match', nomatch: true }, 404);
      const m = hit[0];
      const { data: au } = await db.auth.admin.getUserById(m.id as string);
      if (!au?.user?.email_confirmed_at || au.user.email?.toLowerCase() !== email) return json({ error: 'no match', nomatch: true }, 404);
      const token = crypto.randomUUID() + crypto.randomUUID();
      const { error: ie } = await db.from('biseo_links').insert({ member_id: m.id, community_id: m.community_id, token_hash: await sha256(token), linked_at: new Date().toISOString() });
      if (ie) throw ie;
      const { data: c } = await db.from('communities').select('id,name').eq('id', m.community_id).maybeSingle();
      return json({ token, member: { id: m.id, name: m.name, role: m.community_role }, community: c ?? null });
    }

    const token = String(body.token ?? '');
    if (!token) return json({ error: 'token' }, 400);
    const { data: link } = await db.from('biseo_links').select('id,member_id').eq('token_hash', await sha256(token)).maybeSingle();
    if (!link) return json({ error: 'TCS 연결이 끊겼어요. 다시 연결해 주세요', unlinked: true }, 401);

    if (action === 'unlink') {
      await db.from('biseo_links').delete().eq('id', link.id);
      return json({ ok: true });
    }
    if (action === 'communities') {
      const { data: me0 } = await db.from('members').select('community_id,community_role').eq('id', link.member_id).maybeSingle();
      if (me0?.community_role !== 'super_admin') {
        const { data: c } = await db.from('communities').select('id,name').eq('id', me0?.community_id).maybeSingle();
        return json({ communities: c ? [c] : [] });
      }
      // 총관리자: 보고·기록 양식이 있는 공동체만
      const { data: t } = await db.from('note_templates').select('community_id').not('notebook', 'is', null).is('user_id', null);
      const ids = [...new Set((t ?? []).map((x) => x.community_id as string))];
      const { data: cs } = ids.length ? await db.from('communities').select('id,name').in('id', ids).order('name') : { data: [] };
      return json({ communities: cs ?? [] });
    }
    if (action !== 'status') return json({ error: 'unknown action' }, 400);

    await db.from('biseo_links').update({ last_seen: new Date().toISOString() }).eq('id', link.id);
    const { data: me } = await db.from('members').select('id,name,community_id,community_role,status').eq('id', link.member_id).maybeSingle();
    if (!me || me.status !== 'approved') return json({ error: 'TCS 계정을 쓸 수 없어요', unlinked: true }, 401);
    // 총관리자는 다른 공동체도 골라 볼 수 있다 (여러 공동체를 맡으므로)
    let cid = me.community_id as string;
    if (me.community_role === 'super_admin' && typeof body.community === 'string' && /^[0-9a-f-]{36}$/i.test(body.community)) cid = body.community;
    const isAdmin = ADMIN_ROLES.includes(me.community_role);
    const tz = typeof body.tz === 'string' && body.tz ? body.tz : 'America/Chicago';
    const today = localDay(tz);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date ?? '')) ? String(body.date) : today.date;
    const dow = date === today.date ? today.dow : new Date(date + 'T12:00:00Z').getUTCDay();

    const { data: comm } = await db.from('communities').select('id,name').eq('id', cid).maybeSingle();
    const { data: tpls } = await db.from('note_templates').select('id,name,icon,notebook,visibility,schedule,sort')
      .eq('community_id', cid).is('user_id', null).not('notebook', 'is', null).order('sort');
    const books = (tpls ?? []).map((t) => t.notebook as string);

    // 그날 쓴 기록 (안내 노트는 빼고) — 내용은 가져오지 않는다
    const { data: notes } = books.length
      ? await db.from('notes').select('id,user_id,author_name,notebook,updated_at,created_at')
          .eq('community_id', cid).in('notebook', books).eq('event_date', date).eq('pinned', false)
      : { data: [] as Record<string, string>[] };

    // 써야 하는 사람들
    const { data: people } = isAdmin
      ? await db.from('members').select('id,name,phone,community_role').eq('community_id', cid).eq('status', 'approved').in('community_role', WRITER_ROLES).order('name')
      : await db.from('members').select('id,name,phone,community_role').eq('id', me.id);

    const daily = [];
    const meetings = [];
    for (const t of tpls ?? []) {
      const sc = (t.schedule ?? {}) as Record<string, unknown>;
      const mine = (notes ?? []).filter((n) => n.notebook === t.notebook);
      if (sc.kind === 'daily') {
        const due = (dow === 3 && sc.due_wed) ? String(sc.due_wed) : String(sc.due ?? '21:30');
        const wrote = new Map(mine.map((n) => [n.user_id, n]));
        daily.push({
          id: t.id, name: t.name, icon: t.icon, notebook: t.notebook, due,
          wrote: (people ?? []).filter((p) => wrote.has(p.id)).map((p) => ({ id: p.id, name: p.name, at: wrote.get(p.id)!.created_at, url: APP + '#note=' + wrote.get(p.id)!.id })),
          missing: (people ?? []).filter((p) => !wrote.has(p.id)).map((p) => ({ id: p.id, name: p.name, phone: p.phone || null })),
        });
      } else if (sc.kind === 'weekly' && Number(sc.dow) === dow) {
        meetings.push({
          id: t.id, name: t.name, icon: t.icon, notebook: t.notebook,
          start: sc.start ?? null, end: sc.end ?? null, part: sc.part ?? null,
          records: mine.map((n) => ({ by: n.author_name, at: n.created_at, url: APP + '#note=' + n.id })),
        });
      }
    }
    // ── 보고 규칙 (관리자가 정한 것) — 내가 올릴 것 · 내가 받는 것 ──
    const reports: unknown[] = [];
    try {
      const { data: rules } = await db.from('report_rules').select('*').eq('community_id', cid).eq('active', true).order('created_at');
      for (const r of rules ?? []) {
        const iWrite = (r.assignee_members ?? []).includes(me.id) || (r.assignee_roles ?? []).includes(me.community_role);
        const iRead = isAdmin || (r.recipients ?? []).includes(me.id);
        if (!iWrite && !iRead) continue;
        const anchor = ruleAnchor(r);
        const dueMs = ruleDueMs(r, anchor);
        const { data: rn } = await db.from('notes').select('id,user_id,report_status,submitted_at,updated_at').eq('rule_id', r.id).eq('period_key', anchor);
        const st = (n?: Record<string, string>) => !n ? 'none'
          : n.report_status !== 'submitted' ? 'draft'
          : (new Date(n.submitted_at).getTime() > dueMs ? 'late' : 'submitted');
        const edited = (n?: Record<string, string>) => !!n && n.report_status === 'submitted' && new Date(n.updated_at).getTime() > new Date(n.submitted_at).getTime() + 120000;
        const mineN = (rn ?? []).find((n) => n.user_id === me.id);
        let who: unknown[] | undefined;
        if (iRead) {
          const { data: ws } = await db.from('members').select('id,name,community_role').eq('community_id', cid).eq('status', 'approved');
          who = (ws ?? []).filter((w) => (r.assignee_members ?? []).includes(w.id) || (r.assignee_roles ?? []).includes(w.community_role))
            .map((w) => { const n = (rn ?? []).find((x) => x.user_id === w.id); return { id: w.id, name: w.name, status: st(n), edited: edited(n), url: n ? APP + '#note=' + n.id : null }; });
        }
        reports.push({
          id: r.id, title: r.title, freq: r.freq, due: new Date(dueMs).toISOString(), period: anchor,
          mine: iWrite ? { status: st(mineN), edited: edited(mineN), url: mineN ? APP + '#note=' + mineN.id : null } : null,
          who,
        });
      }
    } catch (_) { /* 보고 규칙 표가 아직 없으면 건너뜀 */ }
    return json({
      date, dow, now: date === today.date ? today.minutes : null,
      me: { id: me.id, name: me.name, role: me.community_role, admin: isAdmin },
      community: comm, daily, meetings, reports,
    });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
