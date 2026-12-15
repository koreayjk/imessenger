// 새 메시지를 그 방 사람들의 기기로 밀어 보낸다 (웹푸시).
//
//  보내는 쪽에서 메시지를 넣자마자 이 함수를 부릅니다. 함수는 그 메시지가
//  진짜인지, 부른 사람이 정말 그 메시지를 쓴 사람인지 서버에서 다시 확인한
//  뒤에야 보냅니다. 클라이언트가 보내 준 제목·내용은 믿지 않습니다 —
//  믿으면 아무나 남의 이름으로 알림을 뿌릴 수 있습니다.
//
//  길이 둘입니다. 브라우저는 웹푸시(VAPID), 아이폰 앱은 애플 APNs 입니다.
//  같은 표(push_subscriptions)를 쓰고 kind 로 갈라집니다. 한쪽 비밀값만
//  넣어 두어도 그쪽 길은 정상으로 돕니다.
//
//  배포:  supabase functions deploy push-notify
//  비밀값: supabase secrets set VAPID_PUBLIC=... VAPID_PRIVATE=... VAPID_SUBJECT=mailto:...
//         supabase secrets set APNS_KEY_ID=... APNS_TEAM_ID=... \
//                              APNS_BUNDLE_ID=io.github.koreayjk.tcs \
//                              APNS_PRIVATE_KEY="$(cat AuthKey_XXXXXXXXXX.p8)"
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const VAPID_PUBLIC  = Deno.env.get('VAPID_PUBLIC')  ?? '';
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE') ?? '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com';
const HAS_WEB = !!(VAPID_PUBLIC && VAPID_PRIVATE);

// ── 🍎 애플 APNs ────────────────────────────────────────────────────
//  아이폰 앱(WKWebView)은 서비스워커 푸시를 받지 못합니다. 애플에
//  직접 넣어야 합니다. 인증은 .p8 키로 서명한 짧은 토큰(ES256 JWT)입니다.
const APNS_KEY_ID      = Deno.env.get('APNS_KEY_ID') ?? '';
const APNS_TEAM_ID     = Deno.env.get('APNS_TEAM_ID') ?? '';
const APNS_BUNDLE_ID   = Deno.env.get('APNS_BUNDLE_ID') ?? '';
const APNS_PRIVATE_KEY = Deno.env.get('APNS_PRIVATE_KEY') ?? '';
// production | sandbox | auto. Xcode 로 직접 돌린 앱의 기기 표는 sandbox
// 에서만, TestFlight·앱스토어 앱은 production 에서만 받습니다. auto 는
// 한쪽이 BadDeviceToken 을 내면 다른 쪽으로 한 번 더 넣어 봅니다.
const APNS_ENV = (Deno.env.get('APNS_ENV') ?? 'auto').toLowerCase();
const HAS_IOS = !!(APNS_KEY_ID && APNS_TEAM_ID && APNS_BUNDLE_ID && APNS_PRIVATE_KEY);

const APNS_HOST = {
  production: 'https://api.push.apple.com',
  sandbox: 'https://api.sandbox.push.apple.com',
};
function apnsHosts(): string[] {
  if (APNS_ENV === 'sandbox') return [APNS_HOST.sandbox];
  if (APNS_ENV === 'production') return [APNS_HOST.production];
  return [APNS_HOST.production, APNS_HOST.sandbox];
}

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlText(s: string): string {
  return b64url(new TextEncoder().encode(s));
}
function pemToDer(pem: string): Uint8Array {
  // 비밀값으로 넣는 길이 여러 가지라 별게 다 섞여 들어옵니다 —
  // 줄바꿈이 \n 글자로, 따옴표가 그대로, 캐리지리턴, 앞뒤 공백.
  // 머리말을 걷어낸 다음 base64 글자가 아닌 것은 전부 버립니다.
  let clean = pem
    .replace(/\\n/g, '\n')
    .replace(/-----[^-]*-----/g, '')
    .replace(/[^A-Za-z0-9+/=]/g, '');
  if (!clean) throw new Error('APNS_PRIVATE_KEY 가 비어 있습니다');
  // base64 는 길이가 4의 배수여야 합니다. 패딩(=)만 빠진 경우는 채웁니다.
  const rest = clean.length % 4;
  if (rest === 2) clean += '==';
  else if (rest === 3) clean += '=';
  // 나머지 1 은 있을 수 없는 길이입니다 — 글자가 빠졌거나 더해진 것이라
  // 채워도 소용이 없습니다. 어떻게 넣어야 하는지 바로 알려 줍니다.
  const how = 'openssl 로 키만 뽑아 넣으세요:  supabase secrets set APNS_PRIVATE_KEY=' +
              '"$(openssl pkcs8 -topk8 -nocrypt -in AuthKey_XXXX.p8 -outform DER | base64 | tr -d \'\\n\')"';
  // 키 내용은 절대 찍지 않습니다. 모양만 알려 줍니다.
  const shape = `받은 길이 ${pem.length}, base64 글자만 남기면 ${clean.length - (rest ? 4 - rest : 0)}, ` +
                `머리말 ${/-----BEGIN/.test(pem) ? '있음' : '없음'}`;
  if (rest === 1) {
    throw new Error(
      `APNS_PRIVATE_KEY 의 길이가 base64 로 있을 수 없는 값입니다 (${shape}). ` +
      `글자가 빠졌거나 더해졌습니다. 애플 키는 보통 184자입니다. ${how}`,
    );
  }
  let raw: string;
  try { raw = atob(clean); }
  catch {
    throw new Error(`APNS_PRIVATE_KEY 를 읽을 수 없습니다 (${shape}). ${how}`);
  }
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

let _apnsKey: CryptoKey | null = null;
let _apnsJwt = { tok: '', at: 0 };

async function apnsJwt(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  // 애플은 1시간 넘은 토큰을 거절하고, 너무 자주 새로 만들어도 막습니다.
  if (_apnsJwt.tok && now - _apnsJwt.at < 2400) return _apnsJwt.tok;
  if (!_apnsKey) {
    const der = pemToDer(APNS_PRIVATE_KEY);
    try {
      _apnsKey = await crypto.subtle.importKey(
        'pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'],
      );
    } catch (e) {
      throw new Error(
        `APNS_PRIVATE_KEY 가 애플 키 모양이 아닙니다 (${der.length}바이트). ` +
        `애플 .p8 의 알맹이는 138바이트 안팎입니다. 파일을 메모장으로 열어 ` +
        `-----BEGIN PRIVATE KEY----- 줄부터 끝까지 통째로 넣으셨는지 보세요. ` +
        `원인: ${String(e)}`,
      );
    }
  }
  const head = b64urlText(JSON.stringify({ alg: 'ES256', kid: APNS_KEY_ID }));
  const body = b64urlText(JSON.stringify({ iss: APNS_TEAM_ID, iat: now }));
  const sig = new Uint8Array(await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' }, _apnsKey,
    new TextEncoder().encode(head + '.' + body),
  ));
  const tok = head + '.' + body + '.' + b64url(sig);
  _apnsJwt = { tok, at: now };
  return tok;
}

// 📞 VoIP 푸시 — 전화 화면(CallKit)을 띄우는 푸시
//
//  보통 알림과 **다른 길**입니다. 주소 뒤에 .voip 가 붙고, 종류도 voip 입니다.
//  열쇠는 같은 .p8 을 씁니다 — 따로 받을 것이 없습니다.
//
//  ⚠️ 이 푸시를 받으면 앱은 **그 자리에서** 전화를 알려야 합니다. 안 그러면
//     iOS 가 앱을 죽이고, 몇 번 반복되면 VoIP 푸시를 아예 끊습니다.
//     그래서 '혹시 모르니 미리 보내두기' 같은 건 절대 하면 안 됩니다 —
//     진짜로 전화가 울릴 때만 보냅니다.
async function apnsVoip(device: string, callId: string, callerName: string): Promise<boolean | 'dead'> {
  const jwt = await apnsJwt();
  let last: boolean | 'dead' = false;
  for (const host of apnsHosts()) {
    try {
      const r = await fetch(`https://${host}/3/device/${device}`, {
        method: 'POST',
        headers: {
          authorization: `bearer ${jwt}`,
          'apns-topic': `${APNS_BUNDLE_ID}.voip`,
          'apns-push-type': 'voip',
          'apns-priority': '10',
          'apns-expiration': String(Math.floor(Date.now() / 1000) + 60),
          'content-type': 'application/json',
        },
        body: JSON.stringify({ callId, callerName }),
      });
      if (r.status === 200) return true;
      const txt = await r.text();
      // 표가 죽었다 — 지운다
      if (r.status === 410 || /BadDeviceToken|Unregistered/i.test(txt)) { last = 'dead'; continue; }
      console.error('📞 VoIP 푸시', r.status, txt.slice(0, 200));
      last = false;
    } catch (e) { console.error('📞 VoIP 던짐', String(e)); }
  }
  return last;
}

async function apnsPost(host: string, device: string, jwt: string, payload: unknown,
                        opts?: { priority?: string }) {
  const r = await fetch(`${host}/3/device/${device}`, {
    method: 'POST',
    headers: {
      'authorization': 'bearer ' + jwt,
      'apns-topic': APNS_BUNDLE_ID,
      // 숫자만 바꾸는 알림도 종류는 'alert' 입니다. 'background' 로 보내면
      // 애플이 badge 를 거부합니다 — 배경 알림에는 alert·sound·badge 를
      // 넣을 수 없다고 못 박아 뒀습니다. 글자가 없으면 아무것도 안 뜨고
      // 아이콘 숫자만 바뀝니다. 그게 우리가 바라는 것입니다.
      'apns-push-type': 'alert',
      'apns-priority': opts?.priority ?? '10',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600),
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const txt = await r.text();          // 안 읽으면 연결이 남습니다
  let reason = '';
  if (r.status !== 200) { try { reason = String(JSON.parse(txt).reason ?? ''); } catch { reason = txt.slice(0, 120); } }
  return { status: r.status, reason };
}

// 보냈으면 true, 그 기기가 죽었으면 'dead', 아니면 false
async function apnsSend(device: string, payload: unknown,
                        opts?: { priority?: string }): Promise<true | 'dead' | false> {
  const jwt = await apnsJwt();
  let last = { status: 0, reason: '' };
  for (const host of apnsHosts()) {
    last = await apnsPost(host, device, jwt, payload, opts);
    if (last.status === 200) return true;
    // 환경이 어긋났을 때만 다른 쪽을 더 본다. 나머지는 더 봐도 같다.
    if (!(last.status === 400 && last.reason === 'BadDeviceToken')) break;
  }
  // 410 Unregistered = 앱을 지웠다. 400 BadDeviceToken = 쓸 수 없는 표.
  if (last.status === 410) return 'dead';
  if (last.status === 400 && (last.reason === 'BadDeviceToken' || last.reason === 'DeviceTokenNotForTopic')) return 'dead';
  console.error('APNs 실패', last.status, last.reason);
  return false;
}

// 꾸민 글(HTML)에서 글자만. 알림에 <span style=...> 가 나가면 안 된다.
function strip(html: string): string {
  return String(html ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ').trim();
}

function previewOf(m: Record<string, unknown>): string {
  const kind = String(m.kind ?? 'text');
  const raw  = String(m.text ?? '');
  if (kind === 'poll') { try { return '📊 ' + (JSON.parse(raw).q ?? '투표'); } catch { return '📊 투표'; } }
  if (kind === 'file') {
    try {
      const f = JSON.parse(raw);
      const names = f.name ?? (Array.isArray(f.items) ? f.items.map((x: any) => x.name).join(', ') : '');
      return '📎 ' + (names || '첨부파일');
    } catch { return '📎 첨부파일'; }
  }
  return (m.format === 'html' ? strip(raw) : raw).slice(0, 140);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!HAS_WEB && !HAS_IOS) {
    return json({ error: '보낼 길이 없습니다. VAPID_* (웹) 또는 APNS_* (아이폰) 비밀값을 먼저 넣으세요.' }, 500);
  }

  const auth = req.headers.get('Authorization') ?? '';
  if (!auth) return json({ error: '로그인이 필요합니다' }, 401);

  let body: { message_id?: string; check?: boolean; sync?: boolean; call_id?: string; feed_post_id?: string };
  try { body = await req.json(); } catch { return json({ error: '잘못된 요청' }, 400); }
  const messageId = String(body.message_id ?? '');
  const callId = String(body.call_id ?? '');
  const feedId = String(body.feed_post_id ?? '');
  if (!messageId && !callId && !feedId && !body.check && !body.sync) {
    return json({ error: 'message_id 가 없습니다' }, 400);
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  // 부른 사람이 누구인지는 그 사람의 토큰으로 확인한다
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user }, error: uErr } = await asUser.auth.getUser();
  if (uErr || !user) return json({ error: '로그인이 필요합니다' }, 401);
  // 아래 작은 함수들 안에서도 쓰므로 여기서 한 번 꺼내 둔다.
  // user 를 그대로 쓰면 타입스크립트가 함수 안에서는 '없을 수도 있다' 고 본다.
  const uid = user.id;

  // 보낼 대상은 RLS 너머라서 service_role 로 읽는다
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // 지금 이 사람이 몇 개를 안 읽었는지. 못 세면 null 을 돌려준다 —
  // 0 으로 돌려주면 '다 읽었다' 는 거짓말이 되어 아이콘 숫자가 꺼진다.
  async function myUnread(): Promise<number | null> {
    try {
      const { data, error } = await admin.rpc('unread_counts', { p_members: [uid] });
      if (error) return null;
      return Number((data ?? [])[0]?.n ?? 0);
    } catch { return null; }
  }

  // 그 수가 '어느 방에서' 왔는지. 숫자가 뜻밖일 때 어디를 열어야 할지
  // 바로 알 수 있게 한다. 세는 규칙은 unread_counts 와 같다.
  // 방마다 세 가지를 같이 낸다:
  //   안읽음 — 마지막 읽은 시각 뒤에 온 글
  //   전체   — 45일 안에 온 글 (읽음을 안 뺀 수)
  //   읽음   — 마지막 읽은 시각. '없음' 이면 그 방은 한 번도 안 읽은 것
  //
  //  ⚠️ 글을 가져와서 세면 안 된다. PostgREST 는 한 번에 1000줄까지만
  //  돌려주고, 그 상한은 .limit() 으로 못 넘는다. 처음 쓴 판이 그래서
  //  1000줄만 받아 놓고 '다 읽었다' 고 셌다 — 안 가져온 새 글이 바로
  //  안 읽은 글이었는데도. 이제는 행을 안 받고 수만 센다(head).
  async function myUnreadByRoom(): Promise<
    { rooms: Array<{ 방: string; 안읽음: number; 전체: number; 읽음: string }>;
      안읽음합: number; 전체합: number; 방수: number; 다봤나: boolean } | string
  > {
    const since = new Date(Date.now() - 45 * 86400000).toISOString();
    const ROOM_CAP = 80;        // 방이 이보다 많으면 큰 방부터 본다

    const { data: mems, error: e1 } = await admin.from('channel_members')
      .select('channel_id').eq('member_id', uid);
    if (e1) return '방 목록을 못 읽었어요 — ' + e1.message;
    const allIds = [...new Set((mems ?? []).map((m) => m.channel_id as string))];
    if (!allIds.length) return '이 계정이 들어가 있는 방이 없어요';
    const ids = allIds.slice(0, ROOM_CAP);

    const { data: reads, error: e2 } = await admin.from('channel_reads')
      .select('channel_id,last_read_at').eq('member_id', uid);
    if (e2) return '읽은 시각을 못 읽었어요 — ' + e2.message;
    const lastRead: Record<string, string> = {};
    (reads ?? []).forEach((r) => { lastRead[r.channel_id as string] = r.last_read_at as string; });

    // 한 방의 두 수를 센다. 행은 안 받고 수만 받는다(head: true).
    //  기준 시각은 '마지막 읽음' 과 '45일 전' 중 나중 것 — 문자로 견주면
    //  +00:00 과 Z 가 섞여 틀릴 수 있어 시각으로 바꿔 견준다.
    const countsFor = async (id: string) => {
      const lr = lastRead[id];
      const base = (lr && Date.parse(lr) > Date.parse(since)) ? lr : since;
      const q = () => admin.from('messages').select('id', { count: 'exact', head: true })
        .eq('channel_id', id).neq('sender_id', uid).is('hidden_at', null);
      const [un, all] = await Promise.all([
        q().gt('created_at', base),
        q().gt('created_at', since),
      ]);
      if (un.error) throw new Error(un.error.message);
      if (all.error) throw new Error(all.error.message);
      return { id, 안읽음: un.count ?? 0, 전체: all.count ?? 0 };
    };

    let got: Array<{ id: string; 안읽음: number; 전체: number }> = [];
    try {
      for (let k = 0; k < ids.length; k += 10) {        // 한 번에 10방씩
        got = got.concat(await Promise.all(ids.slice(k, k + 10).map(countsFor)));
      }
    } catch (e) { return '수를 못 셌어요 — ' + String((e as Error).message ?? e); }

    const hot = got.filter((r) => r.전체 > 0);
    if (!hot.length) return '45일 안에 남이 쓴 글이 아예 없어요 (방 ' + allIds.length + '개)';

    const { data: chs, error: e4 } = await admin.from('channels')
      .select('id,name').in('id', hot.map((r) => r.id));
    if (e4) return '방 이름을 못 읽었어요 — ' + e4.message;
    const nameOf: Record<string, string> = {};
    (chs ?? []).forEach((c) => { nameOf[c.id as string] = String(c.name ?? ''); });

    const rooms = hot.map((r) => ({
      방: nameOf[r.id] || '(이름 없는 방)',
      안읽음: r.안읽음,
      전체: r.전체,
      읽음: lastRead[r.id] ? String(lastRead[r.id]).slice(0, 16).replace('T', ' ') : '없음',
    })).sort((a, b) => (b.안읽음 - a.안읽음) || (b.전체 - a.전체));

    return {
      rooms,
      안읽음합: rooms.reduce((a, r) => a + r.안읽음, 0),
      전체합: rooms.reduce((a, r) => a + r.전체, 0),
      방수: allIds.length,
      다봤나: ids.length === allIds.length,
    };
  }

  // ── 🔕 읽었다 ({ sync: true }) ────────────────────────────────────
  //  "맥북에서 문자 확인하면 아이폰에서도 알람이 없어져야 하는데 남아 있다"
  //
  //  남아 있었습니다. 아이콘 숫자는 알림이 올 때 애플이 붙여 주는 것이라,
  //  다른 기기에서 읽었다는 사실을 아이폰에 알려 주는 길이 아예 없었습니다.
  //  여기서 '자기' 기기들에만 글자 없는 알림을 보내 숫자만 고쳐 씁니다.
  //  글자가 없으니 배너도 소리도 없습니다.
  //
  //  남의 기기로는 절대 안 보냅니다. 부른 사람의 토큰으로 확인한
  //  user.id 의 기기만 봅니다.
  if (body.sync) {
    if (!HAS_IOS) return json({ 아이콘숫자: null, 보낸기기: 0, 까닭: 'APNS 비밀값이 없습니다' });
    const n = await myUnread();
    if (n === null) return json({ 아이콘숫자: null, 보낸기기: 0, 까닭: '안읽음 수를 못 셌습니다' });
    const { data: mine } = await admin.from('push_subscriptions')
      .select('id,endpoint,kind').eq('member_id', uid).eq('kind', 'ios');
    let sent = 0;
    const dead: string[] = [];
    for (const s2 of mine ?? []) {
      // 우선순위 5 — 급한 알림이 아니라 숫자 고치기다. 배터리를 아낀다.
      const r = await apnsSend(String(s2.endpoint), { aps: { badge: n } }, { priority: '5' });
      if (r === true) sent++;
      else if (r === 'dead') dead.push(String(s2.id));
    }
    if (dead.length) await admin.from('push_subscriptions').delete().in('id', dead);
    return json({ 아이콘숫자: n, 보낸기기: sent, 지운기기: dead.length });
  }

  // ── 📞 전화 왔다고 깨우기 ({ call_id }) ───────────────────────────
  //  앱이 닫혀 있으면 실시간 줄이 끊겨 벨이 울리지 않습니다. 걸은 쪽이
  //  이걸 불러 상대 기기를 깨웁니다.
  //  ⚠️ 건 사람만 자기 전화의 알림을 쏠 수 있습니다. 아니면 아무나
  //     남의 통화 번호로 벨을 뿌릴 수 있습니다.
  //  ⚠️ 받는 사람은 '그 전화의 받는 사람' 한 명뿐입니다. 방 사람 전부가
  //     아닙니다 — 1:1 전화인데 단체방에 벨이 울리면 안 됩니다.
  //  ※ 아이폰 잠금화면의 '진짜 전화 화면'(CallKit)은 앱 쪽 작업이라
  //    여기서는 보통 알림으로 깨웁니다. 눌러서 들어오면 벨이 울립니다.
  if (callId) {
    const { data: call } = await admin.from('calls')
      .select('id,caller_id,callee_id,status,created_at').eq('id', callId).maybeSingle();
    if (!call) return json({ error: '통화를 찾을 수 없습니다' }, 404);
    if (call.caller_id !== uid) return json({ error: '이 통화를 건 사람이 아닙니다' }, 403);
    if (call.status !== 'ringing') return json({ sent: 0, skipped: call.status });
    // 지난 전화 번호로 뒤늦게 벨을 울리지 못하게
    if (Date.now() - new Date(String(call.created_at)).getTime() > 90_000) {
      return json({ sent: 0, skipped: 'stale' });
    }
    // 날 차단한 사람에게는 걸지 않는다
    const { data: blk } = await admin.from('user_blocks')
      .select('blocker_id').eq('blocked_id', uid).eq('blocker_id', call.callee_id).maybeSingle();
    if (blk) return json({ sent: 0, skipped: 'blocked' });

    const { data: meRow } = await admin.from('members').select('name').eq('id', uid).maybeSingle();
    const callerName = String(meRow?.name ?? '누군가');
    const { data: cSubs } = await admin.from('push_subscriptions').select('*').eq('member_id', call.callee_id);
    if (!cSubs || !cSubs.length) return json({ sent: 0 });

    if (HAS_WEB) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
    //  이 사람의 아이폰이 전화 화면을 쓸 수 있나. 쓸 수 있으면 보통 알림은
    //  건너뜁니다 — 전화 화면이 뜨는데 알림까지 오면 두 번 울립니다.
    const hasVoip = cSubs.some((x) => x.kind === 'ios_voip' && x.enabled);
    const title = '📞 전화가 왔어요';
    const bodyText = callerName + ' 님';
    let cSent = 0;
    const cDead: string[] = [];
    await Promise.all(cSubs.map(async (s) => {
      // 전화는 방별 알림 끄기(mutes)와 '멘션만' 설정을 따르지 않습니다 —
      // 방이 아니라 사람에게 거는 것이고, 놓치면 연락이 안 됩니다.
      if (!s.enabled) return;
      //  📞 아이폰 전화 화면(CallKit) — 잠금화면에 전체화면으로 뜨고 계속 울린다
      if (s.kind === 'ios_voip') {
        if (!HAS_IOS) return;
        try {
          const r = await apnsVoip(String(s.endpoint), String(call.id), callerName);
          if (r === true) cSent++;
          else if (r === 'dead') cDead.push(String(s.id));
        } catch (e) { console.error('📞 VoIP 던짐', String(e)); }
        return;
      }
      if (s.kind === 'ios') {
        if (!HAS_IOS) return;
        //  이 기기가 전화 화면을 쓸 수 있으면 보통 알림은 보내지 않는다 —
        //  전화 화면이 뜨는데 알림까지 같이 오면 두 번 울린다.
        if (hasVoip) return;
        try {
          const r = await apnsSend(String(s.endpoint), {
            aps: { alert: { title, body: bodyText }, sound: 'default', 'interruption-level': 'time-sensitive' },
            callId: call.id,
          });
          if (r === true) cSent++;
          else if (r === 'dead') cDead.push(String(s.id));
        } catch (e) { console.error('📞 APNs 던짐', String(e)); }
        return;
      }
      if (!HAS_WEB || !s.p256dh || !s.auth) return;
      try {
        await webpush.sendNotification(
          { endpoint: String(s.endpoint), keys: { p256dh: String(s.p256dh), auth: String(s.auth) } },
          JSON.stringify({ title, body: bodyText, tag: 'tcs-call', callId: call.id, renotify: true }),
          // 벨은 지금 울려야 뜻이 있다. 45초 지나면 버린다.
          { TTL: 45, urgency: 'high' },
        );
        cSent++;
      } catch (e) {
        const code = (e as { statusCode?: number })?.statusCode ?? 0;
        if (code === 404 || code === 410) cDead.push(String(s.id));
      }
    }));
    if (cDead.length) await admin.from('push_subscriptions').delete().in('id', cDead);
    return json({ sent: cSent, removed: cDead.length });
  }


  // ── 📣 가정통신문 알림 ({ feed_post_id }) ─────────────────────────
  //  소식(feed_posts)의 **가정통신문 중 「중요」 를 켠 것만** 울립니다.
  //
  //  ⚠️ 밴드를 쓰는 미국 학부모들이 가장 많이 한 불평이 「알림이 거슬린다」
  //     였습니다. 올리는 글마다 울리면 똑같아집니다. 그래서 여기는
  //     important = true 인 가정통신문만 통과시킵니다.
  //  ⚠️ 쓴 사람만 자기 글의 알림을 쏠 수 있습니다. 아니면 아무나 남의 글
  //     번호로 학부모 전체에게 알림을 뿌릴 수 있습니다.
  //  ⚠️ 받는 사람은 **그 반 학부모**뿐입니다. group_id 가 없으면 공동체
  //     전체 학부모입니다. 반을 안 가리면 남의 반 공지가 울립니다.
  //  ⚠️ 10분이 지난 글은 안 울립니다 — 지난 공지 번호로 뒤늦게 울리지 못하게.
  if (feedId) {
    const { data: post } = await admin.from('feed_posts')
      .select('id,community_id,group_id,kind,title,body,important,author_id,author_name,created_at,deleted_at')
      .eq('id', feedId).maybeSingle();
    if (!post) return json({ error: '글을 찾을 수 없습니다' }, 404);
    if (post.author_id !== uid) return json({ error: '이 글을 쓴 사람이 아닙니다' }, 403);
    if (post.deleted_at) return json({ sent: 0, skipped: 'deleted' });
    if (post.kind !== 'notice' || !post.important) return json({ sent: 0, skipped: 'not-important' });
    if (Date.now() - new Date(String(post.created_at)).getTime() > 600_000) {
      return json({ sent: 0, skipped: 'stale' });
    }

    //  받는 사람 — 그 반 학부모 (반이 없으면 공동체 전체 학부모)
    let parentIds: string[] = [];
    const { data: allParents } = await admin.from('members')
      .select('id').eq('community_id', post.community_id)
      .eq('status', 'approved').eq('community_role', 'parent');
    parentIds = (allParents ?? []).map((m) => String(m.id));
    if (post.group_id) {
      const { data: kids } = await admin.from('members')
        .select('id').eq('group_id', post.group_id);
      const kidIds = (kids ?? []).map((k) => String(k.id));
      if (!kidIds.length) return json({ sent: 0, skipped: 'no-students' });
      const { data: links } = await admin.from('student_parents')
        .select('parent_id').in('student_id', kidIds);
      const ok = new Set((links ?? []).map((x) => String(x.parent_id)));
      parentIds = parentIds.filter((id) => ok.has(id));
    }
    parentIds = parentIds.filter((id) => id !== uid);     // 쓴 사람에게는 안 울립니다
    if (!parentIds.length) return json({ sent: 0 });

    const { data: fSubs } = await admin.from('push_subscriptions').select('*').in('member_id', parentIds);
    if (!fSubs || !fSubs.length) return json({ sent: 0 });
    if (HAS_WEB) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

    const fTitle = '✉️ ' + String(post.title ?? '가정통신문');
    const fBody = String(post.body ?? '').slice(0, 120);
    let fSent = 0;
    const fDead: string[] = [];
    await Promise.all(fSubs.map(async (s) => {
      if (!s.enabled) return;
      if (s.kind === 'ios_voip') return;                  // 전화 전용 통로입니다
      if (s.kind === 'ios') {
        if (!HAS_IOS) return;
        try {
          const r = await apnsSend(String(s.endpoint), {
            aps: { alert: { title: fTitle, body: fBody }, sound: 'default' },
            feedPostId: post.id,
          });
          if (r === true) fSent++;
          else if (r === 'dead') fDead.push(String(s.id));
        } catch (e) { console.error('📣 APNs 던짐', String(e)); }
        return;
      }
      if (!HAS_WEB || !s.p256dh || !s.auth) return;
      try {
        await webpush.sendNotification(
          { endpoint: String(s.endpoint), keys: { p256dh: String(s.p256dh), auth: String(s.auth) } },
          JSON.stringify({ title: fTitle, body: fBody, tag: 'tcs-feed-' + post.id, feedPostId: post.id }),
          //  전화와 달리 급하지 않습니다. 늦게 받아도 뜻이 있으니 하루를 둡니다.
          { TTL: 86400, urgency: 'normal' },
        );
        fSent++;
      } catch (e) {
        const code = (e as { statusCode?: number })?.statusCode ?? 0;
        if (code === 404 || code === 410) fDead.push(String(s.id));
      }
    }));
    if (fDead.length) await admin.from('push_subscriptions').delete().in('id', fDead);
    return json({ sent: fSent, removed: fDead.length });
  }

  // ── 🔎 시험 ({ check: true }) ──────────────────────────────────────
  //  '왜 안 오지' 를 로그를 뒤지며 찾지 않게 한다. 부른 사람 '자기'
  //  기기에만 시험 알림을 쏘고, 애플·구글이 뭐라 했는지 그대로 돌려준다.
  //  남의 기기로는 절대 보내지 않는다 — 보냈다면 아무나 남을 괴롭힐 수 있다.
  //  키 내용은 길이와 모양만 돌려준다. 값은 어디에도 찍지 않는다.
  if (body.check) {
    const rep: Record<string, unknown> = {
      웹푸시_비밀값: HAS_WEB, 아이폰_비밀값: HAS_IOS,
      번들id: APNS_BUNDLE_ID || '(없음)', 보내는곳: APNS_ENV,
    };
    if (HAS_IOS) {
      const k: Record<string, unknown> = {
        받은_길이: APNS_PRIVATE_KEY.length,
        머리말: /-----BEGIN/.test(APNS_PRIVATE_KEY) ? '있음' : '없음',
        키id_길이: APNS_KEY_ID.length, 팀id_길이: APNS_TEAM_ID.length,
      };
      try { k.키_바이트 = pemToDer(APNS_PRIVATE_KEY).length; }
      catch (e) { k.오류 = String((e as Error).message ?? e); }
      try { k.토큰_서명 = (await apnsJwt()).split('.').length === 3 ? '됨' : '안 됨'; }
      catch (e) { k.토큰_서명 = String((e as Error).message ?? e); }
      rep.애플키 = k;
    }

    // 🔴 아이콘 숫자도 같이 확인한다. 시험 알림에 숫자가 안 붙으면
    //  '숫자가 되는지' 를 알 길이 없다 — 여기서 실제 안읽음 수를 붙여 본다.
    let myBadge: number | null = null;
    try {
      const { data: c, error: ce } = await admin.rpc('unread_counts', { p_members: [uid] });
      if (ce) rep.아이콘숫자 = '못 셈 — ' + ce.message + ' (db/앱아이콘_숫자_DB설치.sql 을 돌렸나요?)';
      else {
        myBadge = Number((c ?? [])[0]?.n ?? 0);
        rep.아이콘숫자 = myBadge;
        // 숫자가 뜻밖이면 '어느 방인지' 를 알아야 한다. 안 그러면
        //  '7 이 왜 7 이지' 를 사람이 방마다 열어 보며 찾아야 한다.
        try {
          const parts = await myUnreadByRoom();
          if (typeof parts === 'string') { rep.숫자_내역 = parts; }
          else {
            rep.숫자_내역 = parts.rooms;
            rep.읽음뺀_합 = parts.안읽음합;
            rep.읽음안뺀_합 = parts.전체합;
            rep.방수 = parts.방수;
            if (!parts.다봤나) rep.방을_다_못봄 = true;
            // 서버 함수가 낸 수와 내가 다시 센 수가 다르면 그 사실을 적는다.
            //  같으면 굳이 적지 않는다 — 평소에 숫자를 늘어놓지 않는다.
            if (parts.안읽음합 !== myBadge) rep.안맞음 = true;
          }
        } catch (e) { rep.숫자_내역 = '못 셈 — ' + String(e); }
      }
    } catch (e) { rep.아이콘숫자 = '못 셈 — ' + String(e); }

    const { data: mine } = await admin.from('push_subscriptions')
      .select('*').eq('member_id', uid);
    rep.내_기기수 = (mine ?? []).length;
    // 기기 수는 여기서 센다. 보낸 결과로 세면 한 기기에 두 번
    // 넣어 본 것(production·sandbox)을 두 대로 잘못 센다.
    rep.내_아이폰 = (mine ?? []).filter((x) => x.kind === 'ios').length;
    rep.내_브라우저 = (mine ?? []).filter((x) => x.kind !== 'ios').length;
    const out: unknown[] = [];
    for (const s of mine ?? []) {
      if (s.kind === 'ios') {
        if (!HAS_IOS) { out.push({ 길: 'ios', 건너뜀: 'APNS 비밀값이 없습니다' }); continue; }
        try {
          const jwt = await apnsJwt();
          for (const host of apnsHosts()) {
            const r = await apnsPost(host, s.endpoint, jwt, {
              aps: {
                alert: { title: 'TCS', body: '시험 알림입니다 🔔' }, sound: 'default',
                ...(typeof myBadge === 'number' ? { badge: myBadge } : {}),
              },
            });
            out.push({ 길: 'ios', 어디: host.includes('sandbox') ? 'sandbox' : 'production',
                       상태: r.status, 까닭: r.reason || (r.status === 200 ? '보냈습니다' : '') });
            if (r.status === 200) break;
            if (!(r.status === 400 && r.reason === 'BadDeviceToken')) break;
          }
        } catch (e) { out.push({ 길: 'ios', 오류: String((e as Error).message ?? e) }); }
      } else {
        if (!HAS_WEB) { out.push({ 길: 'web', 건너뜀: 'VAPID 비밀값이 없습니다' }); continue; }
        try {
          webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ title: 'TCS', body: '시험 알림입니다 🔔', tag: 'tcs-test' }),
            { TTL: 60 },
          );
          out.push({ 길: 'web', 상태: 201, 까닭: '보냈습니다' });
        } catch (e) {
          const err = e as { statusCode?: number; body?: string; message?: string };
          out.push({ 길: 'web', 상태: err?.statusCode ?? 0,
                     까닭: String(err?.body ?? err?.message ?? '').slice(0, 160) });
        }
      }
    }
    rep.결과 = out;
    return json(rep);
  }

  const { data: msg } = await admin.from('messages')
    .select('id,channel_id,sender_id,sender_name,text,kind,format,hidden_at')
    .eq('id', messageId).maybeSingle();
  if (!msg) return json({ error: '메시지를 찾을 수 없습니다' }, 404);
  // 쓴 사람만 자기 메시지의 알림을 쏠 수 있다. 아니면 아무나
  // 남의 메시지 번호로 알림을 뿌릴 수 있다.
  if (msg.sender_id !== user.id) return json({ error: '이 메시지의 작성자가 아닙니다' }, 403);
  if (msg.hidden_at) return json({ sent: 0, skipped: 'hidden' });

  const { data: ch } = await admin.from('channels')
    .select('id,name,kind').eq('id', msg.channel_id).maybeSingle();

  // 그 방 사람들 (쓴 사람 빼고)
  const { data: mems } = await admin.from('channel_members')
    .select('member_id').eq('channel_id', msg.channel_id);
  const targets = (mems ?? []).map((x) => x.member_id).filter((id) => id !== msg.sender_id);
  if (!targets.length) return json({ sent: 0 });

  // 나를 차단한 사람에게는 안 보낸다
  const { data: blocks } = await admin.from('user_blocks')
    .select('blocker_id').eq('blocked_id', msg.sender_id).in('blocker_id', targets);
  const blockedBy = new Set((blocks ?? []).map((b) => b.blocker_id));

  const { data: subs } = await admin.from('push_subscriptions')
    .select('*').in('member_id', targets.filter((id) => !blockedBy.has(id)));
  if (!subs || !subs.length) return json({ sent: 0 });

  // @멘션 — 이름으로 가린다 (mentions 칸이 있으면 그걸 먼저 본다)
  const plain = msg.format === 'html' ? strip(String(msg.text ?? '')) : String(msg.text ?? '');
  const atAll = /@(전체|everyone|all)(?![\w가-힣])/i.test(plain);
  const { data: names } = await admin.from('members')
    .select('id,name').in('id', targets);
  const nameOf = new Map((names ?? []).map((m) => [m.id, String(m.name ?? '')]));

  // ── 🔴 앱 아이콘의 빨간 숫자 ──
  //  애플은 보낸 payload 의 badge 칸에 적힌 수를 그대로 아이콘에 붙입니다.
  //  안 적어 보내면 아무것도 안 붙습니다 — 지금까지 그래서 숫자가 없었습니다.
  //  받는 사람마다 '지금 몇 개 안 읽었나' 가 다르므로 한 번에 세어 옵니다.
  //  (db/앱아이콘_숫자_DB설치.sql — 아직 안 깔았으면 그냥 숫자 없이 갑니다)
  const badgeOf = new Map<string, number>();
  try {
    const { data: cnt, error: cntErr } = await admin.rpc('unread_counts', { p_members: targets });
    if (cntErr) console.warn('안읽음 세기 건너뜀:', cntErr.message);
    else (cnt ?? []).forEach((r: { member_id: string; n: number }) =>
      badgeOf.set(r.member_id, Number(r.n) || 0));
  } catch (e) { console.warn('안읽음 세기 건너뜀:', String(e)); }

  if (HAS_WEB) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

  const who   = String(msg.sender_name ?? '새 메시지');
  const where = ch && ch.kind !== 'dm' && ch.name ? ' · ' + ch.name : '';
  const text  = previewOf(msg as Record<string, unknown>);

  let sent = 0;
  const dead: string[] = [];
  const ok = async (s: any) => {
    sent++;
    await admin.from('push_subscriptions')
      .update({ last_ok_at: new Date().toISOString(), fail_count: 0 }).eq('id', s.id);
  };
  const bad = async (s: any) => {
    await admin.from('push_subscriptions')
      .update({ fail_count: (s.fail_count ?? 0) + 1 }).eq('id', s.id);
  };

  await Promise.all(subs.map(async (s) => {
    if (!s.enabled) return;
    if (String(s.mutes ?? '').split(',').filter(Boolean).includes(msg.channel_id)) return;
    const myName = nameOf.get(s.member_id) ?? '';
    const mentioned = atAll || (!!myName && plain.includes('@' + myName));
    if (s.only_mention && !mentioned) return;

    const title = (mentioned ? '@ ' : '') + who + where;
    const bodyText = s.preview ? text : '새 메시지가 왔어요';

    // ── 🍎 아이폰 앱
    if (s.kind === 'ios') {
      if (!HAS_IOS) return;
      try {
        const n = badgeOf.get(s.member_id);
        const r = await apnsSend(s.endpoint, {
          aps: {
            alert: { title, body: bodyText },
            sound: 'default',
            'thread-id': msg.channel_id,
            // 세지 못했으면 아예 안 적는다. 0 을 적으면 애플이
            // '다 읽었다' 로 알아듣고 있던 숫자까지 지운다.
            ...(typeof n === 'number' ? { badge: n } : {}),
          },
          channelId: msg.channel_id,
        });
        if (r === true) await ok(s);
        else if (r === 'dead') dead.push(s.id);
        else await bad(s);
      } catch (e) {
        console.error('APNs 던짐', String(e));
        await bad(s);
      }
      return;
    }

    // ── 브라우저 웹푸시
    if (!HAS_WEB || !s.p256dh || !s.auth) return;
    const payload = JSON.stringify({
      title, body: bodyText,
      tag: 'tcs-' + msg.channel_id,
      channelId: msg.channel_id,
      // 'badge' 라고 쓰면 안 된다 — 브라우저 알림에서 badge 는 '작은 단색
      // 아이콘' 을 뜻해서, 숫자를 넣으면 알림 아이콘이 깨진다. count 로 보낸다.
      count: badgeOf.get(s.member_id),   // 설치형(PWA·안드로이드)도 아이콘에 숫자를 단다
    });
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { TTL: 3600, urgency: 'high' },
      );
      await ok(s);
    } catch (e: any) {
      const code = e?.statusCode ?? 0;
      // 404·410 = 그 기기가 더는 받지 않는다(브라우저를 지웠거나 껐다). 치운다.
      if (code === 404 || code === 410) dead.push(s.id);
      else await bad(s);
    }
  }));

  if (dead.length) await admin.from('push_subscriptions').delete().in('id', dead);

  return json({ sent, removed: dead.length });
});
