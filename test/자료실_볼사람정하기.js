//  🔒 자료실 — 학생에게 가린 자료가 정말 안 나가는가
//
//  「학생들이 보면 안되는 자료들이 있다고 하네 그럼 그런것들은 학생신분은
//    빼고 보게 하고 이런걸 설정하도록」
//
//  화면에서 숨겼는지가 아니라 **서버 함수가 내보내는 답 전체**를 봅니다.
//  drive-list 를 그대로 가져와 가짜 드라이브·가짜 데이터베이스로 돌립니다.
//  폴더가 '링크 있으면 누구나' 로 공유돼 있어서, 폴더 ID 한 개만 새도
//  구글 드라이브에서 가린 것까지 다 열립니다. 그래서 ID 도 같이 찾습니다.
const fs = require('fs'), path = require('path');
const { stripTypeScriptTypes } = require('module');
const { launch, openApp, ok, done, ROOT } = require('./_harness.js');

const D = 'application/vnd.google-apps.folder';
const TREE = {
  ROOTFOLDERID: [ { id:'OPENFOLDER1', name:'수련회', mimeType:D }, { id:'SECRETFOLDR', name:'교사회의', mimeType:D },
                  { id:'file_open', name:'주보.pdf', mimeType:'application/pdf' }, { id:'file_hide', name:'상담일지.pdf', mimeType:'application/pdf' } ],
  OPENFOLDER1: [ { id:'DEEPSECRET1', name:'평가', mimeType:D }, { id:'file_deepopen', name:'찬양악보.pdf', mimeType:'application/pdf' } ],
  SECRETFOLDR: [ { id:'file_in', name:'회의록 비밀.pdf', mimeType:'application/pdf' }, { id:'SUBINSECRET', name:'속폴더', mimeType:D } ],
  DEEPSECRET1: [ { id:'file_deep', name:'평가표 비밀.pdf', mimeType:'application/pdf' } ],
  SUBINSECRET: [ { id:'file_sub', name:'속 비밀.pdf', mimeType:'application/pdf' } ],
};
const 줄 = (item_id, roles) => ({ item_id, roles });
const 교직원 = ['admin_officer','teacher','staff'];
const 기본규칙 = [줄('SECRETFOLDR', 교직원), 줄('file_hide', 교직원), 줄('DEEPSECRET1', ['teacher'])];

function 서버() {
  let src = fs.readFileSync(path.join(ROOT, 'supabase/functions/drive-list/index.ts'), 'utf8')
    .replace(/^import .*$/gm, '');
  src = stripTypeScriptTypes(src);
  let handler;
  const st = { role:'student', rules:기본규칙, visErr:null, rootNew:'ROOTFOLDERID', rootOld:'' };
  const Deno = { env:{ get:(k) => ({ DRIVE_API_KEY:'k', SUPABASE_URL:'u', SUPABASE_SERVICE_ROLE_KEY:'svc', SUPABASE_ANON_KEY:'a' })[k] },
                 serve:(h) => { handler = h; } };
  const createClient = () => ({
    auth:{ getUser: async () => ({ data:{ user:{ id:'x' } } }) },
    rpc: async () => ({ data: ['super_admin','community_admin'].includes(st.role) }),
    from:(tb) => { const q = { select:() => q, eq:() => q,
      single: async () => ({ data: tb === 'members' ? { community_id:'c1', community_role:st.role } : { name:'IM', kind:'community', drive_root_folder_id: st.rootOld } }),
      maybeSingle: async () => ({ data: tb === 'community_drive_roots' ? (st.rootNew ? { folder_id: st.rootNew } : null) : { value:'SHAREDROOTX' } }),
      then:(r) => r(tb === 'drive_visibility' ? { data: st.visErr ? null : st.rules, error: st.visErr } : { data:[], error:null }) }; return q; },
  });
  const fetchFake = async (u) => {
    const url = new URL(u), q = url.searchParams.get('q') || '';
    let body;
    if (!q) body = { id:'ROOTFOLDERID', name:'우리 자료' };
    else {
      const 부모 = [...q.matchAll(/'([^']+)' in parents/g)].map(m => m[1]);
      const 말 = (q.match(/name contains '([^']+)'/) || [])[1];
      let f = 부모.flatMap(x => TREE[x] || []);
      if (말) f = f.filter(x => x.name.includes(말));
      if (/mimeType = /.test(q)) f = f.filter(x => x.mimeType === D);
      body = { files: f.map(x => ({ ...x, webViewLink: (x.mimeType === D ? 'https://drive.google.com/drive/folders/' : 'https://drive.google.com/file/d/') + x.id })) };
    }
    return new Response(JSON.stringify(body), { status:200 });
  };
  new Function('Deno', 'createClient', 'fetch', src)(Deno, createClient, fetchFake);
  return { st, 불러: async (role, body = {}, 더 = {}) => {
    Object.assign(st, { role, rules:기본규칙, visErr:null, rootNew:'ROOTFOLDERID', rootOld:'' }, 더);
    const r = await handler(new Request('http://x', { method:'POST', body: JSON.stringify(body), headers:{ Authorization:'Bearer t' } }));
    const raw = await r.text();
    return { status:r.status, raw, j: JSON.parse(raw), 이름: (JSON.parse(raw).files || []).map(f => f.name) };
  } };
}

(async () => {
  const { 불러 } = 서버();
  const 폴더ID = /ROOTFOLDERID|OPENFOLDER1|SECRETFOLDR|DEEPSECRET1|SUBINSECRET/;

  console.log('\n── 학생');
  const s = await 불러('student');
  ok(s.이름.join() === '수련회,주보.pdf', '가린 폴더와 파일만 빠지고 나머지는 보인다', s.이름.join());
  ok(!/교사회의|상담일지|file_hide/.test(s.raw), '가린 것은 이름도 번호도 답에 없다');
  ok(!폴더ID.test(s.raw), '진짜 폴더 ID 가 하나도 안 나간다 (드라이브로 바로 못 연다)', s.raw.slice(0, 200));
  ok(s.j.canManage !== true && !/"roles"/.test(s.raw), '정할 수 있는 사람이 아니고, 규칙이 있다는 것도 안 알린다');

  const 표 = s.j.files.find(f => f.isFolder).id;
  const 안 = await 불러('student', { path:[표] });
  ok(안.status === 200 && 안.이름.join() === '찬양악보.pdf' && 안.j.breadcrumb.length === 2, '열린 폴더는 표로 들어가지고, 그 안의 가린 폴더는 빠진다', 안.raw.slice(0, 200));
  for (const [뭐, p] of [['가린 폴더를 진짜 ID 로', ['SECRETFOLDR']], ['가린 폴더 속 폴더까지', ['SECRETFOLDR','SUBINSECRET']], ['열린 폴더 안의 가린 폴더를', ['OPENFOLDER1','DEEPSECRET1']]]) {
    const r = await 불러('student', { path:p });
    ok(r.status >= 400 && !/비밀|속폴더/.test(r.raw), `${뭐} 열려고 해도 안 열린다`, r.status + ' ' + r.raw.slice(0, 120));
  }
  const 찾 = await 불러('student', { search:'비밀' });
  ok(찾.이름.length === 0, '이름으로 찾아도 가린 자료가 안 나온다', 찾.이름.join());
  const 찾2 = await 불러('student', { search:'상담' });
  ok(찾2.이름.length === 0, '열린 폴더에 있어도 따로 가린 파일은 찾기에 안 나온다', 찾2.이름.join());
  const 찾3 = await 불러('student', { search:'악보' });
  ok(찾3.이름.join() === '찬양악보.pdf', '열린 자료는 찾아진다 (위 두 줄이 헛시험이 아니다)', 찾3.이름.join());

  console.log('\n── 다른 직급');
  const t1 = await 불러('teacher');
  ok(t1.이름.length === 4, '교사는 넷 다 본다', t1.이름.join());
  const sf = await 불러('staff', { path:['OPENFOLDER1'] });
  ok(sf.이름.join() === '찬양악보.pdf', '교사만 보게 한 폴더는 간사에게도 안 보인다', sf.이름.join());
  const a = await 불러('community_admin');
  ok(a.이름.length === 4 && a.j.canManage === true, '관리자는 다 보고, 정할 수 있다', a.raw.slice(0, 150));
  ok(a.j.files.find(f => f.id === 'SECRETFOLDR').roles.join() === 교직원.join() && a.j.files.find(f => f.id === 'file_open').roles === null, '관리자에게는 지금 설정이 같이 온다');
  const v = await 불러('vice_admin');
  ok(v.이름.length === 4 && v.j.canManage === false, '남의 공동체를 보는 부총관리자는 다 보되 바꾸지는 못한다', v.raw.slice(0, 120));
  const pr = await 불러('parent');
  ok(pr.status === 403, '학부모는 여전히 못 연다', pr.status);

  console.log('\n── 자료실 전체 · 못 읽었을 때 · 폴더 ID 를 옮기는 동안');
  const 닫 = await 불러('student', {}, { rules:[줄('root', 교직원)] });
  ok(닫.status === 403 && /열려 있지 않습니다/.test(닫.j.error), '자료실 전체를 학생에게 닫을 수 있다', 닫.raw);
  const 고장 = await 불러('student', {}, { visErr:{ message:'x' } });
  ok(고장.status === 503 && !/files/.test(고장.raw), '설정을 못 읽으면 다 보여 주지 않고 닫는다', 고장.raw);
  const 옛 = await 불러('teacher', {}, { rootNew:'', rootOld:'ROOTFOLDERID' });
  ok(옛.이름.length === 4, '폴더 ID 를 옮기기 전에도 자료실이 열린다', 옛.raw.slice(0, 100));
  const 공 = await 불러('student', { scope:'shared' });
  ok(공.status === 200 && !/SHAREDROOTX/.test(공.raw), '전체 공용 칸도 그대로 열린다', 공.raw.slice(0, 120));

  // ── 화면 ────────────────────────────────────────────────────────
  console.log('\n── 관리자 화면');
  const b = await launch();
  const pg = await openApp(b, { as:'teacher', viewport:{ width:390, height:844 } });
  await pg.evaluate(() => {
    window.__DB.drive_visibility = []; window.__DB.community_drive_roots = [];
    window.__ans = { v:6, scope:'mine', canManage:true, rootId:'R', folderId:'R', breadcrumb:[{ id:'R', name:'우리 자료', key:'root', roles:null }],
      files:[{ id:'F1', name:'교사회의', isFolder:true, mimeType:'', roles:null }, { id:'f2', name:"이름에 ' 가 있는 자료.pdf", isFolder:false, mimeType:'application/pdf', viewUrl:'x', downloadUrl:'y', roles:['admin_officer','teacher','staff'] }] };
    window.__fnResult = { 'drive-list': () => ({ data: window.__ans, error:null }) };
    setMode('drive');
  });
  await pg.waitForTimeout(600);
  const 단추 = () => pg.evaluate(() => [...document.querySelectorAll('#drive-main [data-drive-vis]')].map(x => x.dataset.driveVis + ':' + x.textContent.trim()));
  ok((await 단추()).join() === 'root:모두,F1:모두,f2:학생 빼고', '폴더·파일·자료실 전체에 지금 설정이 적힌 단추가 있다', (await 단추()).join());
  await pg.click('[data-drive-vis="F1"]');
  const 창 = await pg.evaluate(() => ({ 켜진: [...document.querySelectorAll('.drive-vis-role:checked')].length, 넘침: document.documentElement.scrollWidth - innerWidth, 경로: drivePath.length,
    작음: [...document.querySelectorAll('#drive-vis-modal button')].filter(x => x.getBoundingClientRect().height < 32).length }));
  ok(창.켜진 === 4 && 창.경로 === 0, '단추를 누르면 창이 열리고, 폴더로 들어가 버리지 않는다', JSON.stringify(창));
  ok(창.넘침 <= 0 && 창.작음 === 0, '휴대폰 폭에서 안 넘치고 단추가 누를 만하다', JSON.stringify(창));
  await pg.evaluate(() => driveVisPreset('nostudent'));
  await pg.click('#drive-vis-save'); await pg.waitForTimeout(400);
  const 저장 = await pg.evaluate(() => window.__DB.drive_visibility.map(r => [r.community_id, r.item_id, r.is_folder, (r.roles || []).join('+')].join('/')));
  ok(저장.join() === 'c1/F1/true/admin_officer+teacher+staff', '「학생 빼고」 가 그대로 저장된다', 저장.join());

  //  윗 폴더가 학생을 막은 자리에서 연다
  const 위막힘 = await pg.evaluate(async () => {
    window.__ans = { ...window.__ans, breadcrumb:[{ id:'R', name:'우리 자료', key:'root', roles:null }, { id:'F1', name:'교사회의', key:'F1', roles:['admin_officer','teacher','staff'] }], files:[{ id:'f9', name:'a.pdf', mimeType:'', viewUrl:'x', downloadUrl:'y', roles:null }] };
    drivePath = ['F1']; await initDrivePage(); driveVisOpen('f9');
    const c = document.querySelector('.drive-vis-role[value=student]');
    return { 막힘:c.disabled, 켜짐:c.checked, 글:document.getElementById('drive-main').innerText.includes('보이지 않습니다') };
  });
  ok(위막힘.막힘 && !위막힘.켜짐 && 위막힘.글, '윗 폴더에서 빠진 직급은 여기서 못 켜고, 왜인지 말해 준다', JSON.stringify(위막힘));
  await pg.evaluate(() => { imCloseModal('drive-vis-modal'); window.__ans = { ...window.__ans, canManage:false, files:window.__ans.files.map(({ roles, ...f }) => f), breadcrumb:[{ id:'t_x', name:'우리 자료' }] }; drivePath = []; return initDrivePage(); });
  ok((await 단추()).length === 0, '정할 수 없는 사람에게는 단추가 하나도 없다', (await 단추()).join());
  //  공동체 설정 — 폴더 연결이 저장하다가 끊기면 안 된다
  console.log('\n── 공동체 설정의 자료실 폴더 칸');
  const pg2 = await openApp(b, { as:'teacher' });
  const 칸 = await pg2.evaluate(async () => {
    window.__DB.communities = [{ id:'c1', name:'IM', kind:'community', drive_root_folder_id:null, color:'#1d3a5f' }];
    window.__DB.community_drive_roots = [{ community_id:'c1', folder_id:'지금폴더ID1234' }];
    setMode('admin'); switchAdminTab('mysettings'); await new Promise(r => setTimeout(r, 700));
    const el = document.getElementById('cs-drive'), 처음 = el.value;
    el.value = 'https://drive.google.com/drive/folders/NEWFOLDER12345?usp=sharing';
    await saveCommSettings('c1'); await new Promise(r => setTimeout(r, 200));
    const 뒤 = window.__DB.community_drive_roots.map(x => x.folder_id).join();
    el.disabled = true; el.value = ''; await saveCommSettings('c1');
    return { 처음, 뒤, 잠김뒤: window.__DB.community_drive_roots.length, 옛칸: window.__DB.communities[0].drive_root_folder_id };
  });
  ok(칸.처음 === '지금폴더ID1234', '관리자만 읽는 표에서 지금 폴더를 보여 준다', JSON.stringify(칸));
  ok(칸.뒤.includes('NEWFOLDER12345') && !칸.옛칸, '새 폴더는 새 표에만 적는다 (누구나 읽는 칸에는 안 적는다)', JSON.stringify(칸));
  ok(칸.잠김뒤 >= 1, '값을 못 읽어 잠긴 칸은 저장해도 연결을 끊지 않는다', JSON.stringify(칸));
  await b.close();
  done();
})();
