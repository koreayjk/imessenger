// 📘 아베카 — 프로그레스 리포트 (종이 보고서를 여기서 미리 채워 두기)
//
//  선교사님 말씀: 「프로그레스 리포트도 여기서 양식 그대로 작성할 수 있게 … 제출은 원본 페이지에 수기로
//  적긴 해야 하는데 여기서 관리하고 나중에 제출할 때만 한 번에 온라인에서 작성한 걸 그대로 적으면 되니」
//
//  재는 것
//   ① 입구: 선생님에게만 「프로그레스 리포트」 단추 · 학생에게는 없다
//   ② 양식: 학년·학기별 칸이 양식 순서대로 (성경 → 역사 → 언어, 2쪽은 산수부터) · 칸 수가 양식과 같다
//   ③ 적기: 서버에 보낸 값 · 지우면 빈 글자 · 이상한 글자는 안 보냄 · 서버가 막으면 되돌림
//   ④ 달력 점수: 같은 시험이면 연하게 보이고 「가져오기」를 눌러야 들어간다
//      애매한 것(같은 이름 둘)·확인 안 된 것·이미 적은 칸은 건드리지 않는다
//   ⑤ 학기 바꾸기 · 학년 고르기 · 학생 정보 칸(학기 0)
//   ⑥ 영어 화면에 한글이 없다
const fs = require('fs');
const path = require('path');
const { launch, openApp, ok, done } = require('./_harness.js');
const FORMS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'abeka_report_forms.json'), 'utf8'));
const rowsOf = (g, n) => FORMS.g[g].p.find(p => p.n === n).pg.reduce((a, pg) => a + pg.s.reduce((b, s) => b + s.t.reduce((c, t) => c + t.r.length, 0), 0), 0);

const R = (id, o) => Object.assign({ id, community_id: 'c1', student_id: 's1', plan_key: id, plan_date: '2026-10-05', end_date: null,
  kind: 'test', lesson: 30, course: null, subject: 'Science/Health', grp: null, title: id, seq: 0,
  checked_at: 'x', confirmed_at: 'y', confirmed_by: 'me', score: null }, o);
const 달력 = () => [
  R('sc2', { subject: 'Science/Health', title: 'Science/Health | Test 2 (Day 30)', score: 88 }),                   // 가져옴 (Science Test 2)
  R('sc1', { subject: 'Science/Health', title: 'Science/Health | Quiz 1 (Day 7)', score: null }),                  // 점수 없음 → 안 가져옴
  R('la4', { subject: 'Language', title: 'Language | Test 4 (Day 42)', score: 90 }),                               // 양식은 EXAM 4 → 번호로 가져옴
  R('vs1', { kind: 'verse', subject: 'Bible', title: 'Bible | Philippians 2:4-11 (Day 16)', score: 97 }),         // 하이픈/긴 줄 달라도 같은 구절
  R('sp1', { subject: 'Spelling', title: 'Spelling | Test 1 (Day 8)', score: 91 }),                               // 같은 이름 둘 → 애매 → 안 가져옴
  R('sp1b', { subject: 'Spelling', title: 'Spelling | Test 1 (Day 8) redo', score: 60 }),
  R('hq1', { subject: 'History', title: 'History | Quiz 1 (Day 5)', score: 95, confirmed_at: null }),             // 확인 안 됨 → 안 가져옴
];
const 연결됨 = { has_link: true, reading_group: 1, last_synced_at: '2026-12-29T12:00:00Z', last_status: 'ok', item_count: 33 };

(async () => {
  console.log('\n══ 아베카 — 프로그레스 리포트 ══\n');
  const b = await launch();
  const 열기 = async (who, o = {}) => {
    const pg = await openApp(b, { as: who, viewport: { width: 1300, height: 1300 }, tz: 'America/Chicago', now: '2026-12-29T18:00:00Z' });
    if (o.lang === 'en') {
      await pg.addInitScript(() => { try { localStorage.setItem('app_lang', 'en'); } catch (_) {} });
      await pg.reload(); await pg.waitForTimeout(700);
      await pg.evaluate((who) => {
        const s = window.__seed(), W = { teacher: ['me', 'community_admin'], student: ['s1', 'student'] }[who];
        ME = { id: W[0], name: 'Kim', community_id: 'c1', community_role: W[1], initials: 'K', color: '#2a5298', language: 'en' };
        members = {}; s.members.forEach(m => { members[m.id] = m; }); members[ME.id] = ME;
        channels = s.channels.slice(); myChannelIds = new Set(channels.map(c => c.id)); myRealChannelIds = new Set(myChannelIds); myBlocks = new Set();
        const sp = document.getElementById('splash'); if (sp) sp.remove();
        document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').style.display = 'flex'; applyI18n();
      }, who);
    }
    await pg.evaluate(async (c) => {
      const D = window.__DB;
      D.communities[0].abeka_enabled = true; D.abeka_plan = c.rows; D.abeka_report = c.saved || [];
      D['rpc:abeka_link_info'] = [c.info];
      D['rpc:abeka_overview'] = [{ student_id: 's1', has_link: true, reading_group: 1, last_synced_at: c.info.last_synced_at, today_lesson: 30, due: 1, done: 0, missing: 1, today_left: 0, waiting: 0, first_date: '2026-09-02', last_date: '2027-07-05' }];
      window.__fetched = [];
      window.fetch = async (u) => { window.__fetched.push(String(u)); return { ok: true, status: 200, json: async () => JSON.parse(c.forms), text: async () => c.forms }; };
      abekaFlagFor = null; await abekaLoadFlag(true);
    }, { rows: o.rows || 달력(), info: 연결됨, saved: o.saved || [], forms: JSON.stringify(FORMS) });
    if (who === 'teacher') {
      await pg.evaluate((grade) => { abekaDay = null; abekaMode = 'one'; abekaView = 'track'; setMode('school'); schoolSection = 'school'; s360Id = 's1'; setSchoolSubMode('abeka');
        window.__grade = grade; }, o.grade === undefined ? '5' : o.grade);
    } else {
      await pg.evaluate(() => { abekaDay = null; setMode('abeka'); });
    }
    await pg.waitForTimeout(1300);
    if (who === 'teacher') await pg.evaluate((g) => { schoolStudents.forEach(x => { if (x.id === 's1') x.grade = g; }); }, o.grade === undefined ? '5' : o.grade);
    return pg;
  };
  const 보고서열기 = async (pg) => { await pg.evaluate(() => abekaOpenReport()); await pg.waitForTimeout(500); };
  // 칸 찾기: 과목 이름 + 수업 번호 + 글
  const 칸 = (pg, sec, l, x) => pg.evaluate(([sec, l, x]) => {
    for (const s of document.querySelectorAll('.abk-rp-sec')) {
      const t = s.querySelector('.abk-rp-t'); if (!t || t.textContent.trim() !== sec) continue;
      for (const r of s.querySelectorAll('.abk-rp-row')) {
        if (r.querySelector('.abk-rp-l').textContent.trim() === l && r.querySelector('.abk-rp-x').textContent.trim() === x) {
          const i = r.querySelector('input'); return { k: i.getAttribute('data-k'), v: i.type === 'checkbox' ? i.checked : i.value, ph: i.getAttribute('placeholder') };
        }
      }
    }
    return null;
  }, [sec, l, x]);
  const 쓰기 = (pg, sec, l, x, v) => pg.evaluate(([sec, l, x, v]) => {
    for (const s of document.querySelectorAll('.abk-rp-sec')) {
      const t = s.querySelector('.abk-rp-t'); if (!t || t.textContent.trim() !== sec) continue;
      for (const r of s.querySelectorAll('.abk-rp-row')) if (r.querySelector('.abk-rp-l').textContent.trim() === l && r.querySelector('.abk-rp-x').textContent.trim() === x) {
        const i = r.querySelector('input'); i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); return true;
      }
    }
    return false;
  }, [sec, l, x, v]);
  const 호출 = (pg) => pg.evaluate(() => window.__rpc.filter(r => r.name === 'abeka_report_set').map(r => r.args));

  console.log('── ⓪ 양식 파일 (1~6학년)');
  {
    const per = { 1: 6, 2: 6, 3: 6, 4: 4, 5: 4, 6: 4 };
    Object.keys(per).forEach(g => {
      const ps = FORMS.g[g].p;
      ok(ps.length === per[g] && ps.every((p, i) => p.n === i + 1), `${g}학년은 ${per[g]}기가 차례대로 있다`, ps.map(p => p.n).join(','));
      const bad = ps.filter(p => {
        const keys = []; p.pg.forEach(pg => pg.s.forEach(sec => sec.t.forEach(t => t.r.forEach(r => keys.push(r.k)))));
        return keys.length < 10 || new Set(keys).size !== keys.length;
      });
      ok(!bad.length, `${g}학년: 모든 학기에 칸이 있고 칸 이름이 겹치지 않는다 (겹치면 두 칸이 한 값을 같이 쓴다)`, bad.map(p => p.n).join(','));
    });
  }

  console.log('\n── ① 입구');
  {
    let pg = await 열기('teacher');
    ok(await pg.evaluate(() => /프로그레스 리포트/.test(document.getElementById(abekaHostId).innerText) && [...document.querySelectorAll('button')].some(x => /abekaOpenReport/.test(x.getAttribute('onclick') || ''))), '선생님 화면에 「프로그레스 리포트」 단추가 있다');
    await pg.close();
    pg = await 열기('student');
    ok(await pg.evaluate(() => ![...document.querySelectorAll('button')].some(x => /abekaOpenReport/.test(x.getAttribute('onclick') || '')) && !/프로그레스 리포트/.test(document.body.innerText)), '학생 화면에는 단추도 글자도 없다');
    ok(await pg.evaluate(() => { abekaView = 'report'; abekaStaff = false; return !/abk-rp-/.test(abekaOneHtml()); }), '학생이 어떻게든 보고서 상태로 들어가도 보고서는 그려지지 않는다');
    await pg.close();
  }

  console.log('\n── ② 양식 (5학년 1기)');
  {
    const pg = await 열기('teacher'); await 보고서열기(pg);
    const r = await pg.evaluate(() => ({
      rel: window.__fetched[0],
      tabs: [...document.querySelectorAll('.abk-rp-tab')].length,
      rows: document.querySelectorAll('.abk-rp-row').length,
      pages: [...document.querySelectorAll('.abk-rp-grid')].map(g => [...g.querySelectorAll('.abk-rp-t')].map(x => x.textContent.trim())),
    }));
    ok(/abeka_report_forms\.json$/.test(r.rel) && !/^https/.test(r.rel), '양식은 같은 곳(상대 주소)에서 먼저 가져온다', r.rel);
    ok(r.tabs === 4, '5학년은 4기 (9·18·27·34주)', r.tabs);
    ok(r.rows === rowsOf('5', 1), `칸 수가 양식과 같다 (${rowsOf('5', 1)})`, r.rows);
    const idx = n => r.pages[0].indexOf(n);
    ok(idx('BIBLE') === 0 && idx('BIBLE') < idx('HISTORY') && idx('HISTORY') < idx('LANGUAGE'), '1쪽: 성경 → 역사 → 언어 순서', JSON.stringify(r.pages[0]));
    ok(r.pages[1][0] === 'ARITHMETIC' && r.pages[1].includes('PENMANSHIP') && r.pages[1].some(x => /^ORAL READING/.test(x)), '2쪽은 산수부터, 필기체·구두 읽기 포함', JSON.stringify(r.pages[1]));
    const v = await 칸(pg, 'BIBLE', '21', 'Philippians 2:4–11');
    ok(!!v && v.v === '', '성경 21과 「Philippians 2:4–11」 칸이 있고 비어 있다');
    ok(/9th week/.test(await pg.evaluate(() => document.querySelector('.abk-rp-tab.on').innerText)), '1기 이름에 9th week 가 붙는다');
    ok(/1–42/.test(await pg.evaluate(() => document.getElementById(abekaHostId).innerText)), '이 보고서가 다루는 수업(Bible 1–42)이 나온다');
    ok(await pg.evaluate(() => /0 \/ \d+/.test(document.getElementById('abk-rp-count').innerText)), '처음에는 0칸 적음');
    await pg.close();
  }

  console.log('\n── ③ 적기');
  {
    const pg = await 열기('teacher'); await 보고서열기(pg);
    await 쓰기(pg, 'HISTORY', '5', '1', '95'); await pg.waitForTimeout(150);
    let c = await 호출(pg);
    const k = (await 칸(pg, 'HISTORY', '5', '1')).k;
    ok(c.length === 1 && c[0].p_student === 's1' && c[0].p_period === 1 && JSON.stringify(c[0].p_patch) === JSON.stringify({ [k]: '95' }), '95 를 적으면 그 학생·1기·그 칸만 보낸다', JSON.stringify(c));
    ok(await pg.evaluate(() => /^1 \//.test(document.getElementById('abk-rp-count').innerText)), '적은 칸 수가 바로 올라간다');
    await 쓰기(pg, 'HISTORY', '5', '1', ''); await pg.waitForTimeout(150);
    c = await 호출(pg);
    ok(c.length === 2 && c[1].p_patch[k] === '', '지우면 빈 글자를 보낸다 (서버가 그 칸을 비운다)', JSON.stringify(c[1]));
    ok(await pg.evaluate(() => /^0 \//.test(document.getElementById('abk-rp-count').innerText)), '지우면 다시 0칸');
    await 쓰기(pg, 'HISTORY', '10', '2', 'abc'); await pg.waitForTimeout(150);
    ok((await 호출(pg)).length === 2 && (await 칸(pg, 'HISTORY', '10', '2')).v === '', '「abc」는 보내지 않고 칸도 비워 둔다');
    await 쓰기(pg, 'HISTORY', '10', '2', '105'); await pg.waitForTimeout(150);
    ok((await 호출(pg)).length === 3, '(점수 범위는 서버가 아닌 칸 모양만 본다: 세 자리까지)'); // 105 는 모양은 맞다
    await 쓰기(pg, 'LANGUAGE', '7', 'A (Appendix D)', 'B+'); await pg.waitForTimeout(150);
    ok((await 호출(pg)).length === 4 && (await 호출(pg))[3].p_patch[(await 칸(pg, 'LANGUAGE', '7', 'A (Appendix D)')).k] === 'B+', '글자 점수(B+)도 적을 수 있다');
    // 서버가 막으면
    await pg.evaluate(() => { window.__err = { table: 'rpc:abeka_report_set', e: { message: '적을 권한이 없습니다' } }; });
    await 쓰기(pg, 'HISTORY', '13', '3', '80'); await pg.waitForTimeout(200);
    ok((await 칸(pg, 'HISTORY', '13', '3')).v === '', '서버가 막으면 칸을 되돌린다 (적은 것처럼 남지 않는다)');
    ok(await pg.evaluate(() => /적을 권한이 없습니다/.test(document.body.innerText)), '막힌 이유를 보여 준다');
    await pg.close();
  }

  console.log('\n── ④ 달력 점수 가져오기');
  {
    const pg = await 열기('teacher'); await 보고서열기(pg);
    const sci = await 칸(pg, 'SCIENCE', '30', '2'), lan = await 칸(pg, 'LANGUAGE', '43', '4'), ver = await 칸(pg, 'BIBLE', '21', 'Philippians 2:4–11');
    ok(sci.ph === '88' && sci.v === '', '확인된 같은 시험(과학 시험 2) 점수가 연하게만 보인다 — 아직 값은 비어 있다', JSON.stringify(sci));
    ok(lan.ph === '90', '양식이 EXAM 4 이고 달력이 Test 4 여도 번호가 같고 하나뿐이면 보인다', JSON.stringify(lan));
    ok(ver.ph === '97', '성경 구절은 하이픈/긴 줄이 달라도 같은 구절로 본다', JSON.stringify(ver));
    ok((await 칸(pg, 'SPELLING', '8', '1')).ph === null, '같은 이름이 둘이라 애매한 것(철자 1)은 비워 둔다');
    ok((await 칸(pg, 'SCIENCE', '5', '1')).ph === null, '점수가 없는 것(과학 퀴즈 1)은 안 보인다');
    ok((await 칸(pg, 'SCIENCE', '7', '2')).ph === null, '퀴즈 2 칸에 시험 2 점수가 따라붙지 않는다 (종류가 다르면 번호만 같아도 안 가져온다)');
    ok((await 칸(pg, 'HISTORY', '5', '1')).ph === null, '확인이 안 된 것(역사 퀴즈 1, 95점)은 안 보인다');
    ok(await pg.evaluate(() => !document.getElementById('abk-rp-import').disabled && /3/.test(document.getElementById('abk-rp-import').innerText)), '「가져오기」 단추에 3칸이라고 나온다');
    ok((await 호출(pg)).length === 0, '보이기만 해서는 서버에 아무것도 안 보낸다');
    await pg.evaluate(() => abekaRepImport()); await pg.waitForTimeout(300);
    const c = await 호출(pg);
    const want = JSON.stringify({ [ver.k]: '97', [lan.k]: '90', [sci.k]: '88' }, Object.keys({ [ver.k]: 1, [lan.k]: 1, [sci.k]: 1 }).sort());
    ok(c.length === 1 && JSON.stringify(c[0].p_patch, Object.keys(c[0].p_patch).sort()) === want, '누르면 세 칸만 한 번에 보낸다', JSON.stringify(c));
    ok((await 칸(pg, 'SCIENCE', '30', '2')).v === '88' && (await 칸(pg, 'LANGUAGE', '43', '4')).v === '90', '화면 칸에 값이 들어간다');
    ok(await pg.evaluate(() => document.getElementById('abk-rp-import').disabled), '다 가져오면 단추가 꺼진다');
    await pg.close();
  }
  {
    const pg = await 열기('teacher', { saved: [{ student_id: 's1', period: 1, data: { '2.20': '70' } }] });
    await 보고서열기(pg);
    const k = (await 칸(pg, 'SCIENCE', '30', '2')).k;
    await pg.evaluate((k) => { abekaRepData[1][k] = '70'; abekaRerender(); }, k);
    const sci = await 칸(pg, 'SCIENCE', '30', '2');
    ok(sci.v === '70' && sci.ph === null, '이미 적은 칸에는 달력 점수가 따라붙지 않는다');
    await pg.evaluate(() => abekaRepImport()); await pg.waitForTimeout(250);
    const c = await 호출(pg);
    ok(c.length === 1 && !(k in c[0].p_patch) && Object.keys(c[0].p_patch).length === 2, '가져오기도 이미 적은 칸은 덮어쓰지 않는다', JSON.stringify(c));
    ok((await 칸(pg, 'SCIENCE', '30', '2')).v === '70', '내가 적은 70 이 그대로다');
    await pg.close();
  }

  console.log('\n── ⑤ 저장된 값 · 학기 바꾸기 · 학생 정보 · 학년');
  {
    const pg = await 열기('teacher', { saved: [{ student_id: 's1', period: 1, data: { '1.3': '92' } }, { student_id: 's1', period: 0, data: { 'x:acct': 'A-1234' } }] });
    await 보고서열기(pg);
    ok((await pg.evaluate(() => [...document.querySelectorAll('.abk-rp-in')].filter(i => i.value === '92').length)) === 1, '저장해 둔 값이 칸에 나온다');
    ok(await pg.evaluate(() => document.querySelector('input[data-k="x:acct"]').value === 'A-1234'), '학생 정보(계정 번호)가 나온다');
    await pg.evaluate(() => { const i = document.querySelector('input[data-k="x:sid"]'); i.value = '777'; i.dispatchEvent(new Event('change', { bubbles: true })); });
    await pg.waitForTimeout(150);
    const c = await 호출(pg);
    ok(c.length === 1 && c[0].p_period === 0 && c[0].p_patch['x:sid'] === '777', '학생 번호는 0번 칸(학생 정보)에 저장된다', JSON.stringify(c));
    await pg.evaluate(() => { document.querySelectorAll('.abk-rp-tab')[1].click(); }); await pg.waitForTimeout(200);
    const r = await pg.evaluate(() => ({ on: document.querySelector('.abk-rp-tab.on').innerText, filled: [...document.querySelectorAll('.abk-rp-in')].filter(i => i.value).length, text: document.getElementById(abekaHostId).innerText }));
    ok(/18th week/.test(r.on) && r.filled === 0, '2기로 넘기면 2기 양식이 나오고 1기 값은 섞이지 않는다', r.on);
    ok(/43–91/.test(r.text), '2기 수업 범위(Bible 43–91)가 나온다');
    ok((await pg.evaluate(() => document.querySelectorAll('.abk-rp-row').length)) === rowsOf('5', 2), `2기 칸 수가 양식과 같다 (${rowsOf('5', 2)})`);
    await pg.close();
  }
  {
    const pg = await 열기('teacher', { grade: 'K' }); await 보고서열기(pg);
    ok(await pg.evaluate(() => !document.querySelector('.abk-rp-sec') && /학년\(1~6\)을 골라/.test(document.getElementById(abekaHostId).innerText)), '학년을 알 수 없으면 양식 대신 학년을 고르라고 한다');
    await pg.evaluate(() => { const s = document.querySelector('select[data-k="x:grade"]'); s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await pg.waitForTimeout(400);
    const c = await 호출(pg);
    ok(c.length === 1 && c[0].p_period === 0 && c[0].p_patch['x:grade'] === '3', '고른 학년은 학생 정보에 저장된다', JSON.stringify(c));
    ok((await pg.evaluate(() => document.querySelectorAll('.abk-rp-tab').length)) === 6, '3학년은 6기까지 나온다');
    await pg.close();
  }
  {
    // 2학년: 산수가 필기·구두 두 표
    const pg = await 열기('teacher', { grade: '2' }); await 보고서열기(pg);
    const r = await pg.evaluate(() => [...document.querySelectorAll('.abk-rp-h .abk-rp-x')].map(x => x.textContent.trim()).filter(x => /Written|Oral/.test(x)));
    ok(r.length === 2 && /Written/.test(r[0]) && /Oral/.test(r[1]), '2학년 산수는 Written 표와 Oral 표가 따로 나온다', JSON.stringify(r));
    await pg.close();
  }

  console.log('\n── ⑥ 영어 화면');
  {
    const pg = await 열기('teacher', { lang: 'en' }); await 보고서열기(pg);
    const txt = await pg.evaluate(() => { const h = document.getElementById(abekaHostId); return h ? h.innerText : ''; });
    const names = await pg.evaluate(() => Object.values(members).map(m => m.name || ''));
    const ko = (txt.match(/[가-힣]+/g) || []).filter(w => !names.some(n => n.includes(w)));
    ok(/Progress Report/.test(txt) && ko.length === 0, '영어 화면에 한글이 없다', ko.join(','));
    await pg.close();
  }

  await b.close();
  done();
})();
