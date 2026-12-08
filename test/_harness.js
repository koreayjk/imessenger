// 🧪 시험 밑판 — 진짜 index.html 을 띄우고, Supabase 자리에 가짜를 끼웁니다.
//
//  화면을 '재서' 확인합니다. 코드를 읽어서 그럴듯하면 통과시키는 시험은
//  고치고 나서도 통과해 버립니다. 그래서 늘 되돌려 보고 ❌ 가 나오는지까지
//  확인합니다.
const fs = require('fs'), path = require('path');

//  ⚠️ 컨테이너가 바뀌면 playwright 와 크로미움 자리가 달라진다. 한 자리에
//     못 박아 두면 그때마다 시험이 통째로 안 돈다 — 찾아서 쓴다.
function pick(cands, what) {
  for (const c of cands) { try { if (fs.existsSync(c)) return c; } catch (_) {} }
  throw new Error(what + ' 를 못 찾았습니다. 찾아본 곳:\n  ' + cands.join('\n  '));
}
function findPlaywright() {
  const cands = [
    '/opt/node-tools/node_modules/playwright-core',
    '/opt/node22/lib/node_modules/playwright/node_modules/playwright-core',
    'playwright-core', 'playwright',
  ];
  for (const c of cands) { try { return require(c); } catch (_) {} }
  throw new Error('playwright 를 못 찾았습니다');
}
function findChrome() {
  const roots = ['/opt/pw-browsers'];
  const names = ['chrome-linux64/chrome', 'chrome-linux/chrome'];
  const out = [];
  for (const r of roots) {
    let dirs = [];
    try { dirs = fs.readdirSync(r).filter(d => /^chromium/.test(d)).sort().reverse(); } catch (_) {}
    for (const d of dirs) for (const n of names) out.push(path.join(r, d, n));
  }
  out.push('/usr/bin/chromium', '/usr/bin/google-chrome');
  return pick(out, '크로미움');
}
const { chromium } = findPlaywright();
const ROOT = path.resolve(__dirname, '..');
const STUB = fs.readFileSync(path.join(__dirname, 'stub.js'), 'utf8');

const state = { pass: 0, fail: 0 };
//  셋째 값(실제로 나온 것)은 **틀렸을 때만** 같이 찍는다.
//   ⚠️ 예전에는 그냥 버렸다. 시험마다 공들여 적어 둔 설명이 하나도
//      안 보여서, 틀릴 때마다 디버그 코드를 새로 심어야 했다.
const ok = (c, m, detail) => {
  if (c) { state.pass++; console.log('  ✅', m); }
  else {
    state.fail++;
    console.log('  ❌', m + (detail === undefined || detail === null || detail === ''
      ? '' : '\n       → 나온 것: ' + String(detail).slice(0, 300)));
  }
};

//  가짜 Supabase — from()/rpc() 가 메모리 위의 표를 다룹니다.
function dbScript() {
  return `(() => {
    const DB = window.__seed();
    window.__DB = DB; window.__ins = []; window.__upd = []; window.__err = null;
    //  ⚠️ 「저장은 됐는데 답이 오다가 끊긴」 경우를 재는 자리입니다.
    //     __err 로는 못 잽니다 — 그쪽은 저장도 안 됩니다. 채팅에서 「보냈는데
    //     새로고침해야 보인다」 가 바로 이 경우라, 이것 없이는 재지 못합니다.
    //     window.__swallow = { table:'messages', times:1 }
    window.__swallow = null;
    window.__rpc = []; window.__rm = []; window.__rmResult = null;
    window.__fn = []; window.__fnResult = {};
    let seq = 0;
    const mkq = (t) => { const q = { _t:t, _eq:{}, _cmp:[], _is:[], _or:[] };
      ['not','range','filter','contains']
        .forEach(k => q[k] = function(){ return this; });
      //  ⚠️ .or('a.eq.X,b.eq.Y') 를 그냥 넘기면 표의 모든 줄이 돌아온다.
      //     그러면 '본부가 받은 신청까지 읽는지' 를 잴 수가 없습니다 —
      //     읽는 길을 지워도 시험이 통과해 버립니다 (limit·gte·is 때와
      //     같은 자리에서 또 데었습니다). 진짜로 거릅니다.
      q.or = function(expr){ this._or.push(String(expr || '')); return this; };
      //  ⚠️ .is('group_id', null) 을 그냥 넘기면 '공통 기록' 과 '그룹 기록' 이
      //     한 통에 섞여 나온다. 그러면 갈라져 쌓이는지 잴 수가 없다
      //     (limit·gte·엣지함수 때와 같은 자리에서 또 데었다). 진짜로 거른다.
      q.is = function(k, v){ this._is.push([k, v]); return this; };
      //  ⚠️ gte/lt 를 그냥 넘기면 '이 달 것만 보이는지' 를 잴 수가 없다.
      //     달을 걸러도 지난달 것이 같이 나오는데 시험은 통과해 버린다
      //     (limit 때와 똑같은 자리에서 또 데었다). 진짜로 거른다.
      ['gte','gt','lte','lt','neq'].forEach(op => {
        q[op] = function(k, v){ this._cmp.push([op, k, v]); return this; };
      });
      //  limit 은 진짜로 자른다. 무시하면 '40통만 보이던 것' 같은 가정을
      //  시험이 아예 못 재게 된다 (되돌려 보고 ❌ 가 안 나와서 들켰다).
      q.limit = function(n){ this._lim = Number(n); return this; };
      q.order = function(k, o){ (this._ord = this._ord || []).push([k, !(o && o.ascending === false)]); return this; };
      q.in = function(k,v){ this._in=[k,v]; return this; };
      q.select = function(){ return this; };
      q.single = q.maybeSingle = function(){ this._s=1; return this; };
      q.eq = function(k,v){ this._eq[k]=v; return this; };
      q.insert = function(v){ this._i=v; return this; };
      q.upsert = function(v){ this._i=v; return this; };
      q.update = function(v){ this._u=v; return this; };
      q.delete = function(){ this._d=1; return this; };
      q.then = function(res, rej){
        if (window.__err && window.__err.table === this._t) {
          const e = window.__err.e;
          //  times 를 주면 그 횟수만 실패한다 — '한 번 실패하고 다시 해보는 길'
          //  을 재려면 이게 있어야 한다.
          if (window.__err.times != null && --window.__err.times <= 0) window.__err = null;
          return Promise.resolve({ data:null, error: e }).then(res, rej);
        }
        if (this._i) {
          const arr = Array.isArray(this._i) ? this._i : [this._i];
          const rows = arr.map(x => Object.assign({ id: this._t+'-'+(++seq), created_at:new Date().toISOString() }, x));
          (DB[this._t] = DB[this._t] || []).push(...rows);
          window.__ins.push({ t:this._t, rows });
          //  저장은 해 놓고 답만 삼킨다 (회선이 끊긴 흉내)
          if (window.__swallow && window.__swallow.table === this._t) {
            if (window.__swallow.times != null && --window.__swallow.times <= 0) window.__swallow = null;
            return Promise.resolve({ data:null, error:{ message:'Failed to fetch' } }).then(res, rej);
          }
          return Promise.resolve({ data: this._s ? rows[0] : rows, error:null }).then(res, rej);
        }
        let rows = (DB[this._t] || []).slice();
        Object.entries(this._eq).forEach(([k,v]) => { rows = rows.filter(x => String(x[k]) === String(v)); });
        if (this._in) { const [k,vs] = this._in; rows = rows.filter(x => vs.map(String).includes(String(x[k]))); }
        //  숫자끼리면 숫자로, 아니면 글자로 견준다 ('2026-11-01' 같은 날짜는 글자로 맞다)
        const cmp = (a, b) => {
          const na = Number(a), nb = Number(b);
          if (a !== null && a !== '' && b !== null && b !== '' && !isNaN(na) && !isNaN(nb)) return na - nb;
          return String(a == null ? '' : a).localeCompare(String(b == null ? '' : b));
        };
        //  or 는 'col.op.value' 를 쉼표로 이은 것. 하나라도 맞으면 통과.
        //   ⚠️ eq 만 다루면 안 됩니다. 실제로 쓰이는 꼴이 섞여 있습니다 —
        //      text.like.*이름*  ·  group_id.is.null  ·  start_date.gte.2026-11-14
        //      like 를 모르면 '올린 이름 찾아오기' 가 통째로 걸러져 빈손이
        //      됩니다 (여기서 다른 시험 여섯 개를 깨고 알았습니다).
        (this._or || []).forEach(expr => {
          //  ⚠️ 여기서 정규식을 쓰면 안 됩니다. 이 토막은 Node 의 템플릿
          //     문자열 안에 들어가므로 역슬래시가 먹힙니다 — 전에 쓰던
          //     /^([A-Za-z0-9_]+)\.([a-z]+)\.([\s\S]*)$/ 가 브라우저에서는
          //     /^([A-Za-z0-9_]+).([a-z]+).([sS]*)$/ 로 들어가서, 'name.ilike.*유은*'
          //     이 아예 안 맞고 terms 가 비었습니다. terms 가 비면 아래에서
          //     return 해 버려서 **or 가 한 줄도 안 거르고 전부 통과**했습니다.
          //     (조용히 통과하던 터라, 되돌려 봐도 ❌ 가 안 났습니다.)
          //     점 두 개를 손으로 찾습니다.
          const terms = expr.split(',').map(x => x.trim()).filter(Boolean).map(x => {
            const i = x.indexOf('.');            if (i < 1) return null;
            const j = x.indexOf('.', i + 1);     if (j < 0) return null;
            return { k: x.slice(0, i), op: x.slice(i + 1, j), v: x.slice(j + 1) };
          }).filter(Boolean);
          if (!terms.length) return;
          //  like/ilike — '*' 와 '%' 를 '아무 글자' 로 본다.
          //   ⚠️ 이 토막은 템플릿 문자열 안에 들어가므로 정규식 escape
          //      ($& 같은 것)를 쓸 수 없습니다. 토막을 차례로 찾습니다.
          const like = (val, pat, ci) => {
            let v = String(val == null ? '' : val), q = String(pat);
            if (ci) { v = v.toLowerCase(); q = q.toLowerCase(); }
            const parts = q.split('*').join('%').split('%');
            if (parts.length === 1) return v === q;
            if (parts[0] && v.indexOf(parts[0]) !== 0) return false;
            const last = parts[parts.length - 1];
            if (last && v.lastIndexOf(last) !== v.length - last.length) return false;
            let i = parts[0].length;
            for (let n = 1; n < parts.length; n++) {
              if (!parts[n]) continue;
              const j = v.indexOf(parts[n], i);
              if (j < 0) return false;
              i = j + parts[n].length;
            }
            return true;
          };
          rows = rows.filter(x => terms.some(tm => {
            const cur = x[tm.k];
            switch (tm.op) {
              case 'is':    return tm.v === 'null' ? (cur == null)
                                 : tm.v === 'true' ? cur === true
                                 : tm.v === 'false' ? cur === false : String(cur) === tm.v;
              case 'neq':   return String(cur) !== tm.v;
              case 'like':  return like(cur, tm.v, false);
              case 'ilike': return like(cur, tm.v, true);
              case 'gte': case 'gt': case 'lte': case 'lt': {
                if (cur == null) return false;
                const c = cmp(cur, tm.v);
                return tm.op === 'gte' ? c >= 0 : tm.op === 'gt' ? c > 0
                     : tm.op === 'lte' ? c <= 0 : c < 0;
              }
              default:      return String(cur == null ? '' : cur) === tm.v;   // eq
            }
          }));
        });
        (this._is || []).forEach(([k, v]) => {
          rows = rows.filter(x => v === null ? (x[k] == null)
                                : v === true ? x[k] === true
                                : v === false ? x[k] === false
                                : String(x[k]) === String(v));
        });
        this._cmp.forEach(([op, k, v]) => {
          rows = rows.filter(x => {
            if (op === 'neq') return String(x[k]) !== String(v);
            if (x[k] == null) return false;       // 비어 있으면 견줄 수 없다 → 빠진다
            const c = cmp(x[k], v);
            return op === 'gte' ? c >= 0 : op === 'gt' ? c > 0 : op === 'lte' ? c <= 0 : c < 0;
          });
        });
        if (this._u) { window.__upd.push({ t:this._t, eq:{...this._eq}, u:this._u });
          rows.forEach(r => Object.assign(r, this._u));
          return Promise.resolve({ data: rows.map(r => ({ id:r.id })), error:null }).then(res, rej); }
        if (this._d) { DB[this._t] = (DB[this._t]||[]).filter(x => !rows.includes(x));
          return Promise.resolve({ data: rows.map(r => ({ id:r.id })), error:null }).then(res, rej); }
        (this._ord || []).slice().reverse().forEach(([k, asc]) => {
          rows.sort((a,b) => String(a[k]||'').localeCompare(String(b[k]||'')) * (asc ? 1 : -1));
        });
        if (this._s) return Promise.resolve({ data: rows[0] || null, error:null }).then(res, rej);
        if (Number.isFinite(this._lim)) rows = rows.slice(0, this._lim);
        return Promise.resolve({ data: rows, error:null }).then(res, rej);
      };
      return q; };
    window.supabase = { createClient: () => ({
      from: t => mkq(t),
      //  rpc 는 이름마다 따로 답할 수 있게 한다 — 한 화면에서 여러 rpc 를
      //  부르면 한 통에 몰아넣을 수 없다. DB['rpc:<이름>'] 을 먼저 본다.
      rpc: (name, args) => { window.__rpc.push({ name, args }); return mkq('rpc:' + name); },
      channel: () => ({ on(){return this}, subscribe(){return this}, send(){return Promise.resolve('ok')} }),
      removeChannel(){},
      storage:{ from: (b) => ({
        getPublicUrl: (path) => ({ data:{ publicUrl: 'about:blank#' + path } }),
        upload: async () => ({ data:null, error:null }),
        remove: async (paths) => { window.__rm.push({ b, paths });
          return window.__rmResult ? window.__rmResult(paths)
                                   : { data: paths.map(nm => ({ name: nm })), error: null }; },
      }) },
      //  ⚠️ 예전에는 엣지 함수를 부르면 늘 빈 답을 줬다. 그러면 '자료실이
      //     scope 를 보내는지' 같은 걸 아예 잴 수가 없다 (limit·gte 때와
      //     같은 자리에서 세 번째로 데었다). 부른 것을 적어 두고,
      //     __fnResult['이름'] 으로 이름마다 따로 답하게 한다.
      functions:{ invoke: async (name, opts) => {
        const body = (opts && opts.body) || null;
        window.__fn.push({ name, body });
        const ans = (window.__fnResult || {})[name];
        if (typeof ans === 'function') return ans(body || {});
        if (ans !== undefined) return ans;
        return { data:null, error:null };
      } },
      auth:{ getSession: async () => ({ data:{ session:null } }), onAuthStateChange(){}, signOut: async () => ({}) },
    }) };
  })();`;
}

async function launch() {
  return chromium.launch({ executablePath: findChrome() });
}

//  as: 'teacher'(기본) | 'parent' | 'student'
async function openApp(b, o = {}) {
  const pg = await b.newPage(Object.assign(
    { viewport: o.viewport || { width: 1280, height: 950 } },
    o.ua ? { userAgent: o.ua } : {},
    //  날짜를 toISOString() 으로 만들면 UTC 로 밀려 **하루가 어긋난다**.
    //  시험을 UTC 컨테이너에서만 돌리면 그 버릇이 안 드러난다 — 시간대를 옮겨 본다.
    o.tz ? { timezoneId: o.tz } : {}));
  pg.on('pageerror', e => console.log('  ⚠️', e.message.slice(0, 130)));
  //  ⚠️ '오늘' 을 toISOString() 으로 만들면 UTC 로 하루가 밀립니다. 그런데 그
  //     어긋남은 하루 중 몇 시간에만 드러나서, 지금 시각에 맡기면 시험이
  //     어떤 때는 잡고 어떤 때는 못 잡습니다. 시계를 못 박아 둡니다.
  //     setFixedTime 은 Date 만 고정하고 타이머는 그대로 돌려줍니다.
  if (o.now) await pg.clock.setFixedTime(new Date(o.now));
  //  🚧 바깥으로 나가는 길을 전부 막는다.
  //
  //  index.html 은 19줄에서 supabase-js 를 CDN 에서 받아옵니다. 그게 받아지면
  //  window.supabase 가 진짜 라이브러리로 덮어써지고, 시험이 **운영 데이터베이스에**
  //  말을 걸게 됩니다. 실제로 그런 일이 있었습니다(select 라 읽기만 했지만,
  //  insert 를 쓰는 시험이었다면 운영에 글이 들어갔을 겁니다).
  //  파일에서 읽는 것 말고는 전부 끊습니다.
  await pg.route('**', (route) => {
    const u = route.request().url();
    if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    return route.abort();
  });
  await pg.addInitScript(STUB);
  await pg.addInitScript(dbScript());
  await pg.goto('file://' + path.join(ROOT, 'index.html'));
  await pg.waitForTimeout(900);
  await pg.evaluate((who) => {
    const s = window.__seed();
    const WHO = {
      parent:  { id:'p1', name:'홍어머니', community_id:'c1', community_role:'parent',  initials:'홍', color:'#be5b2a' },
      student: { id:'s1', name:'홍길동',   community_id:'c1', community_role:'student', initials:'홍', color:'#2a5298' },
      teacher: { id:'me', name:'김선생',   community_id:'c1', community_role:'community_admin', initials:'김', color:'#1d3a5f' },
    };
    ME = WHO[who] || WHO.teacher;
    members = {}; s.members.forEach(m => { m.color = avColor(m.color); members[m.id] = m; });
    members[ME.id] = ME;
    channels = s.channels.slice();
    myChannelIds = new Set(channels.map(c => c.id));
    myRealChannelIds = new Set(myChannelIds);
    myBlocks = new Set();
    try { schoolStudents = s.members.filter(m => m.community_role === 'student'); } catch (_) {}
    const sp = document.getElementById('splash'); if (sp) sp.remove();
    document.getElementById('auth-screen').style.display = 'none';
    document.getElementById('app').style.display = 'flex';
  }, o.as || 'teacher');
  await pg.waitForTimeout(250);
  return pg;
}

function done() {
  console.log('\n통과 ' + state.pass + ' · 실패 ' + state.fail);
  process.exit(state.fail ? 1 : 0);
}

module.exports = { launch, openApp, ok, done, state, ROOT };
