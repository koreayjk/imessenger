// 📘 아베카 진도 체크 — 화면과 권한
//
//  선교사님 말씀: 「아베카를 하는 공동체가 있고 안 하는 공동체가 있어서 옵션으로 …
//  체크하면 이 기능을 쓸 수 있게」 · 「학생들이 했으면 체크하고, 선생님들은 학생들이
//  빼먹지 않고 강의·숙제·퀴즈·시험 등을 했는지 체크」
//  「링크만 TCS에서 입력하면 그 학생의 시간표가 자동으로 들어가게」
//
//  재는 것 (화면을 띄워서 잰다 — 코드를 읽고 그럴듯하다고 넘기지 않는다)
//    ① 꺼져 있으면 아무 입구도 없다 (선생님 탭·학생 메뉴·직접 들어가기 모두)
//    ② 켜면 선생님에게 탭, 학생에게 메뉴가 생긴다. 학부모에게는 안 보인다
//    ③ 읽기 모둠이 다른 줄은 목록·밀린 수에서 빠진다
//    ④ 학생은 영상만 「했어요」를 누른다. 시험·읽기·암송은 선생님이 점수를 적는다
//    ⑤ 점수는 0~100, 범위 밖이면 보내지 않는다
//    ⑥ 달력 주소는 저장하자마자 화면에서 사라진다. 틀린 주소는 가져오기를 시작하지 않는다
//    ⑦ DB 를 아직 안 깔았으면 선생님에게는 파일 이름, 학생에게는 「준비 중」
//    ⑧ 영어 화면에 한글이 없다
//    ⑨ 공동체 설정의 체크 칸이 저장된다
const { launch, openApp, ok, done } = require('./_harness.js');

const 오늘 = '2026-12-29';
const 자료 = () => {
  const r = (id, o) => Object.assign({ id, community_id: 'c1', student_id: 's1', plan_key: id, plan_date: '2026-12-29', end_date: null,
    kind: 'video', lesson: 66, course: null, subject: null, grp: null, title: id, seq: 0,
    checked_at: null, confirmed_at: null, confirmed_by: null, score: null }, o);
  return [
    r('p1', { subject: 'Bible', course: 'Bible 2', title: 'Bible 2 | Video Lesson 66 - Bible', seq: 1 }),
    r('p2', { subject: 'Arithmetic', course: 'Arithmetic 2', title: 'Arithmetic 2 | Video Lesson 66 - Arithmetic', seq: 2, checked_at: '2026-12-29T14:00:00Z' }),
    r('p3', { kind: 'test', subject: 'Phonics/Language', title: 'Phonics/Language | Test 8 (Day 66)', seq: 3 }),
    r('p7', { subject: 'Writing', course: 'Writing 2', title: 'Writing 2 | Video Lesson 66 - Writing', seq: 4, checked_at: '2026-12-29T13:00:00Z', confirmed_at: '2026-12-29T14:30:00Z' }),
    r('p4', { plan_date: '2026-12-28', lesson: 65, subject: 'Bible', course: 'Bible 2', title: 'Bible 2 | Video Lesson 65 - Bible', seq: 5 }),
    r('p5', { plan_date: '2026-12-28', lesson: 65, subject: 'AM Bees', course: 'Reading 2', grp: 1, title: 'Reading 2 | Video Lesson 65 - AM Bees', seq: 6 }),
    r('p6', { plan_date: '2026-12-28', lesson: 65, subject: 'AM Birds', course: 'Reading 2', grp: 3, title: 'Reading 2 | Video Lesson 65 - AM Birds', seq: 7 }),
    r('p9', { plan_date: '2027-06-09', lesson: 170, subject: 'Bible', course: 'Bible 2', title: 'Bible 2 | Video Lesson 170 - Bible', seq: 9 }),
    r('p8', { kind: 'off', plan_date: '2027-01-18', lesson: null, title: 'Martin L. King Day — Enjoy the holiday', seq: 8 }),
  ];
};
const 연결됨 = { has_link: true, reading_group: 1, last_synced_at: '2026-12-29T12:00:00Z', last_status: 'ok', item_count: 8 };

(async () => {
  console.log('\n══ 아베카 진도 체크 ══\n');
  const b = await launch();

  //  화면을 열고 자료를 심는다. enabled 가 false 면 공동체 설정이 꺼진 상태.
  const 열기 = async (who, o = {}) => {
    const pg = await openApp(b, { as: who, viewport: { width: 1300, height: 950 }, tz: 'America/Chicago', now: '2026-12-29T18:00:00Z' });
    pg.on('dialog', d => d.accept().catch(() => {}));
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
      D.communities[0].abeka_enabled = !!c.enabled;
      D.abeka_plan = c.rows;
      D['rpc:abeka_link_info'] = [c.info];
      D['rpc:abeka_overview'] = [{ student_id: 's1', has_link: true, reading_group: 1, last_synced_at: c.info.last_synced_at, today_lesson: 66,
        due: 6, done: 2, missing: 2, today_left: 2, waiting: 1, first_date: '2026-09-02', last_date: '2027-06-09' }];
      abekaFlagFor = null; await abekaLoadFlag(true);
    }, { enabled: o.enabled !== false, rows: o.rows || 자료(), info: o.info || 연결됨 });
    return pg;
  };
  const 글 = (pg, id) => pg.evaluate((i) => { const e = document.getElementById(i); return e ? e.innerText : null; }, id);
  const 기다림 = (pg, ms = 900) => pg.waitForTimeout(ms);
  const 통 = (pg, label) => pg.evaluate((l) => {
    const d = [...document.querySelectorAll('#s360-abeka-body div, #abeka-body div')].find(x => x.children.length === 2 && x.children[0].textContent.trim() === l);
    return d ? d.children[1].textContent.trim() : null;
  }, label);
  const 호출 = (pg, name) => pg.evaluate((n) => window.__rpc.filter(x => x.name === n), name);
  const 누르기 = (pg, sel, text) => pg.evaluate(({ sel, text }) => {
    const e = [...document.querySelectorAll(sel)].find(x => x.textContent.trim() === text); if (e) e.click(); return !!e;
  }, { sel, text });

  // ═══ ① 꺼져 있으면 아무 입구도 없다 ═══
  console.log('── ① 꺼짐(기본) — 입구가 없다');
  {
    const t = await 열기('teacher', { enabled: false });
    await t.evaluate(() => setMode('school')); await 기다림(t);
    const nav = await 글(t, 'subnav-school');
    ok(nav && nav.indexOf('아베카') < 0, '선생님 학사 탭에 「아베카」가 없다', nav);
    await t.evaluate(() => setSchoolSubMode('abeka')); await 기다림(t);
    const 안내 = await 글(t, 'school-main');
    ok(!/Bible|밀린/.test(안내 || ''), '탭 이름을 직접 불러도 목록이 안 나온다', 안내 && 안내.slice(0, 80));
    await t.close();

    const s = await 열기('student', { enabled: false });
    const 입구 = await s.evaluate(() => ({ nav: tcsSubnavHtml('home'), sc: abekaForStudent() }));
    ok(!/아베카/.test(입구.nav) && !입구.sc, '학생 메뉴에 「아베카」가 없다', 입구.nav.slice(0, 60));
    await s.evaluate(() => setMode('abeka')); await 기다림(s, 500);
    const 보임 = await s.evaluate(() => getComputedStyle(document.getElementById('abeka-view')).display);
    ok(보임 === 'none', '학생이 주소(모드)로 직접 들어가도 화면이 안 열린다', 보임);
    await s.close();
  }

  // ═══ ② 켜면 입구가 생긴다 ═══
  console.log('\n── ② 켬 — 선생님 탭 · 학생 메뉴');
  {
    const t = await 열기('teacher');
    await t.evaluate(() => setMode('school')); await 기다림(t);
    const nav = await 글(t, 'subnav-school');
    ok(nav && nav.indexOf('아베카') >= 0, '선생님 학사 탭에 「아베카」가 생긴다', nav);
    await t.close();

    const s = await 열기('student');
    const 입구 = await s.evaluate(() => ({ nav: tcsSubnavHtml('home'), sc: abekaForStudent() }));
    ok(/아베카/.test(입구.nav) && 입구.sc, '학생 메뉴에 「아베카」가 생긴다');
    await s.close();

    const p = await 열기('parent');
    await p.evaluate(() => setMode('abeka')); await 기다림(p, 500);
    const 부모 = await p.evaluate(() => ({ 보임: getComputedStyle(document.getElementById('abeka-view')).display, 입구: abekaForStudent() }));
    ok(부모.보임 === 'none' && !부모.입구, '학부모에게는 안 보이고 들어가지도 못한다', JSON.stringify(부모));
    await p.close();
  }

  // ═══ ③④⑤ 선생님 — 한 학생 ═══
  console.log('\n── ③ 선생님 — 오늘·밀린 것 (읽기 모둠 걸러내기)');
  const T = await 열기('teacher');
  await T.evaluate(() => { setMode('school'); }); await 기다림(T);
  await T.evaluate(() => { abekaMode = 'one'; s360Id = 's1'; setSchoolSubMode('abeka'); }); await 기다림(T, 1200);
  {
    const 본문 = await 글(T, 's360-abeka-body');
    ok(본문 && /Bible/.test(본문) && /Arithmetic/.test(본문) && /Test 8/.test(본문), '오늘 할 것에 영상·시험이 나온다', 본문 && 본문.slice(0, 120));
    ok(await 통(T, '밀린 것') === '2', '밀린 것 = 2 (어제 성경 영상 + 내 모둠 Bees 읽기)', await 통(T, '밀린 것'));
    ok(await 통(T, '오늘 남은 것') === '2', '오늘 남은 것 = 2 (성경 영상 · 시험)', await 통(T, '오늘 남은 것'));
    ok(await 통(T, '확인 기다림') === '1', '확인 기다림 = 1 (학생이 했다고 한 산수 영상)', await 통(T, '확인 기다림'));
    ok(await 통(T, '오늘까지 수업') === '수업 66', '오늘까지 수업 = 66', await 통(T, '오늘까지 수업'));
    ok(/AM Bees/.test(본문) && !/AM Birds/.test(본문), '내 모둠(Bees) 읽기만 나오고 Birds 는 안 나온다', 본문 && 본문.match(/AM \w+/g));
  }

  console.log('\n── 한눈에 — 진도 · 어제까지 · 종료까지');
  {
    const 본문 = await 글(T, 's360-abeka-body');
    ok(/수업 66 \/ 170 · 39%/.test(본문), '진도 — 전체 170수업 중 66 (39%)', 본문.match(/수업 66.{0,20}/));
    ok(/104수업 남음/.test(본문), '종료까지 104수업 남음', 본문.match(/\d+수업 남음/));
    ok(/마지막 수업 6월 9일/.test(본문), '마지막 수업 날짜가 나온다', 본문.match(/마지막 수업.{0,14}/));
    ok(/어제까지 한 것: 0 \/ 2 \(0%\)/.test(본문), '어제까지 한 것 0 / 2 (모둠 걸러낸 뒤의 수)', 본문.match(/어제까지.{0,20}/));
  }

  console.log('\n── ④⑤ 선생님 — 점수 확인');
  {
    //  시험 줄: 점수 칸 + 확인 단추
    const 칸 = await T.evaluate(() => !!document.getElementById('abk-sc-p3'));
    ok(칸, '시험 줄에 점수 칸이 있다');
    const 영상칸 = await T.evaluate(() => !!document.getElementById('abk-sc-p1'));
    ok(!영상칸, '영상 줄에는 점수 칸이 없다 (했는지만 확인)');

    //  범위 밖은 보내지 않는다
    const 전 = (await 호출(T, 'abeka_confirm')).length;
    await T.evaluate(() => { document.getElementById('abk-sc-p3').value = '120'; document.getElementById('abk-sc-p3').nextElementSibling.click(); });
    await 기다림(T, 300);
    ok((await 호출(T, 'abeka_confirm')).length === 전, '점수 120 은 보내지 않는다 (0~100)');
    await T.evaluate(() => { document.getElementById('abk-sc-p3').value = '-5'; document.getElementById('abk-sc-p3').nextElementSibling.click(); });
    await 기다림(T, 300);
    ok((await 호출(T, 'abeka_confirm')).length === 전, '점수 -5 도 보내지 않는다');

    //  88점 확인
    await T.evaluate(() => { document.getElementById('abk-sc-p3').value = '88'; document.getElementById('abk-sc-p3').nextElementSibling.click(); });
    await 기다림(T, 500);
    const c = await 호출(T, 'abeka_confirm');
    const 마지막 = c[c.length - 1];
    ok(c.length === 전 + 1 && 마지막.args.p_plan === 'p3' && 마지막.args.p_on === true && 마지막.args.p_score === 88, '88점 확인 — DB 함수에 (줄, 켬, 88) 이 간다', JSON.stringify(마지막 && 마지막.args));
    const 본문 = await 글(T, 's360-abeka-body');
    ok(/88 \(B\)/.test(본문), '화면에 88점 · 등급 B 가 보인다 (아베카 점수표: 88~90 = B)', 본문.match(/.{0,20}88.{0,10}/));
    //  점수표 경계 — 틀리면 학부모에게 나가는 성적이 한 등급 어긋난다
    const 표 = await T.evaluate(() => [100, 99, 98, 96, 95, 94, 93, 91, 90, 88, 87, 85, 84, 82, 81, 79, 78, 77, 76, 74, 73, 70, 69, 0].map(n => abekaLetter(n)).join(' '));
    ok(표 === 'A+ A+ A A A- A- B+ B+ B B B- B- C+ C+ C C C- C- D+ D+ D D F F', '점수 → 등급 경계 (99 A+ · 96 A · 94 A- · 91 B+ · 88 B · 85 B- · 82 C+ · 79 C · 77 C- · 74 D+ · 70 D · 69 F)', 표);
    ok(await T.evaluate(() => abekaLetter(null) === '' && abekaLetter('') === '' && abekaLetter(undefined) === ''), '점수가 없으면 등급도 비어 있다');
    ok(await 통(T, '오늘 남은 것') === '1', '확인하면 오늘 남은 것이 1로 준다', await 통(T, '오늘 남은 것'));
    ok(/점수 기록[\s\S]*Test 8[\s\S]*88 \(B\)/.test(본문), '점수 기록 목록에 시험 이름과 88점이 쌓인다', 본문.slice(-160));

    //  영상 확인 (점수 없이) → 취소
    await T.evaluate(() => { const row = [...document.querySelectorAll('.abk-row')].find(r => /Video Lesson|Bible/.test(r.innerText) && r.innerText.includes('Bible') && r.innerText.includes('수업 66')); [...row.querySelectorAll('button')].find(x => x.textContent.trim() === '확인').click(); });
    await 기다림(T, 400);
    const c2 = await 호출(T, 'abeka_confirm');
    ok(c2[c2.length - 1].args.p_plan === 'p1' && c2[c2.length - 1].args.p_score === null, '영상 확인은 점수 없이 간다', JSON.stringify(c2[c2.length - 1].args));
    await T.evaluate(() => { const row = [...document.querySelectorAll('.abk-row')].find(r => r.innerText.includes('Bible') && r.innerText.includes('수업 66')); [...row.querySelectorAll('button')].find(x => x.textContent.trim() === '확인 취소').click(); });
    await 기다림(T, 400);
    const c3 = await 호출(T, 'abeka_confirm');
    ok(c3[c3.length - 1].args.p_on === false && c3[c3.length - 1].args.p_plan === 'p1', '「확인 취소」는 끄는 값(false)으로 간다');

    //  막히면 소리 내어 알린다
    await T.evaluate(() => { window.__err = { table: 'rpc:abeka_confirm', e: { message: '확인 권한이 없습니다' }, times: 1 }; });
    const 줄수 = (await 호출(T, 'abeka_confirm')).length;
    await T.evaluate(() => { document.getElementById('abk-sc-p3'); const row = [...document.querySelectorAll('.abk-row')].find(r => r.innerText.includes('Bible') && r.innerText.includes('수업 66')); [...row.querySelectorAll('button')].find(x => x.textContent.trim() === '확인').click(); });
    await 기다림(T, 500);
    const 알림 = await T.evaluate(() => document.body.innerText.includes('확인 권한이 없습니다'));
    const 반영 = await T.evaluate(() => { const r = abekaRows.find(x => x.id === 'p1'); return !!r.confirmed_at; });
    ok(알림 && !반영, '저장이 막히면 까닭을 보여 주고, 화면은 확인된 것처럼 바뀌지 않는다', JSON.stringify({ 알림, 반영 }));
    void 줄수;
  }

  // ═══ ⑥ 달력 주소 넣기 ═══
  console.log('\n── 건너뛴 일정 알림');
  {
    const 알림 = async (status) => {
      await T.evaluate((st) => { window.__DB['rpc:abeka_link_info'] = [{ has_link: true, reading_group: 1, last_synced_at: '2026-12-29T12:00:00Z', last_status: st, item_count: 8 }]; abekaMode = 'one'; renderS360Abeka(schoolStudents.find(x => x.id === 's1')); }, status);
      await 기다림(T, 900);
      return (await 글(T, 's360-abeka-body')) || '';
    };
    const 있음 = await 알림('ok:skipped=3');
    ok(/읽지 못한 일정 3개를 건너뛰었어요/.test(있음), '읽지 못해 건너뛴 일정이 있으면 몇 개인지 알려 준다', 있음.match(/달력에서.{0,40}/));
    const 없음 = await 알림('ok');
    ok(!/건너뛰었어요/.test(없음), '건너뛴 것이 없으면 알림이 없다');
    await T.evaluate(() => { window.__DB['rpc:abeka_link_info'] = [{ has_link: true, reading_group: 1, last_synced_at: '2026-12-29T12:00:00Z', last_status: 'ok', item_count: 8 }]; });
  }

  console.log('\n── ⑥ 달력 주소 — 저장하면 화면에서 사라진다');
  {
    const 열쇠 = 'TESTKEY' + 'abcdef0123456789';
    const 주소 = 'webcal://academy.abeka.com/Calendar/Calendar_Subscription.aspx?data=' + 열쇠;
    await T.evaluate(() => { window.__DB['rpc:abeka_link_info'] = [{ has_link: false, reading_group: null, last_synced_at: null, last_status: null, item_count: null }]; window.__DB.abeka_plan = []; window.__fn.length = 0; window.__rpc.length = 0; });
    await T.evaluate(() => { abekaMode = 'one'; selectS360('s2'); }); await 기다림(T, 1000);
    const 칸 = await T.evaluate(() => { const e = document.getElementById('abk-url'); return e ? { type: e.type, auto: e.autocomplete } : null; });
    ok(칸 && 칸.type === 'password', '주소 칸은 가려서 보인다 (어깨너머로 열쇠가 보이지 않게)', JSON.stringify(칸));

    //  틀린 주소 — 화면에서 먼저 걸러 이유를 말해 준다 (서버에도 안 보낸다)
    await T.evaluate(() => { document.getElementById('abk-url').value = 'https://example.com/x'; window.__rpc.length = 0; abekaSaveUrl(); }); await 기다림(T, 500);
    ok((await T.evaluate(() => window.__fn.filter(x => x.name === 'abeka-sync').length)) === 0 && (await T.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_set_link').length)) === 0, '틀린 주소는 서버에 보내지도, 가져오기를 시작하지도 않는다');
    ok(await T.evaluate(() => document.body.innerText.includes('example.com')), '왜 안 되는지 말해 준다');
    //  모양은 맞는데 DB 가 거절하면 — 가져오기를 시작하지 않고 DB 가 주는 말을 보여 준다
    await T.evaluate(() => { window.__err = { table: 'rpc:abeka_set_link', e: { message: '아베카 아카데미 달력 주소가 아닙니다' }, times: 1 }; });
    await T.evaluate((u) => { document.getElementById('abk-url').value = u; abekaSaveUrl(); }, 주소); await 기다림(T, 500);
    const 가져옴1 = await T.evaluate(() => window.__fn.filter(x => x.name === 'abeka-sync').length);
    ok(가져옴1 === 0, 'DB 가 거절하면 가져오기를 시작하지 않는다', 가져옴1);
    ok(await T.evaluate(() => document.body.innerText.includes('달력 주소가 아닙니다')), 'DB 가 거절한 이유도 보여 준다');

    //  맞는 주소
    await T.evaluate(() => { window.__DB['rpc:abeka_link_info'] = [{ has_link: true, reading_group: null, last_synced_at: new Date().toISOString(), last_status: 'ok', item_count: 8 }]; });
    //  가져오는 도중(서버가 느릴 때)에도 열쇠가 화면에 남아 있으면 안 된다
    await T.evaluate(() => { window.__fnResult['abeka-sync'] = async () => { await new Promise(r => setTimeout(r, 1200)); return { data: { ok: true, count: 8, added: 8 }, error: null }; }; });
    await T.evaluate((u) => { document.getElementById('abk-url').value = u; abekaSaveUrl(); }, 주소); await 기다림(T, 400);
    const 도중 = await T.evaluate((k) => ({ 입력칸: (document.getElementById('abk-url') || {}).value || '', 화면: document.documentElement.innerHTML.includes(k), 가져오는중: abekaBusy }), 열쇠);
    ok(도중.가져오는중 && 도중.입력칸 === '' && !도중.화면, '가져오는 도중에도 주소 칸이 비어 있고 열쇠가 화면에 없다', JSON.stringify(도중));
    await 기다림(T, 1200);
    const 저장 = await 호출(T, 'abeka_set_link');
    const 마지막 = 저장[저장.length - 1];
    ok(마지막 && 마지막.args.p_student === 's2' && 마지막.args.p_url === 주소.replace('webcal://', 'https://'), '선생님이 넣은 주소가 DB 함수로 간다 (그 학생 것으로, webcal 은 https 로 바꿔서)', JSON.stringify(마지막 && Object.keys(마지막.args)));
    const 가져옴 = await T.evaluate(() => window.__fn.filter(x => x.name === 'abeka-sync'));
    ok(가져옴.length === 1 && 가져옴[0].body.student_id === 's2', '저장하면 바로 서버가 그 학생 달력을 가져온다', JSON.stringify(가져옴));
    const 샘 = await T.evaluate((k) => ({
      화면: document.documentElement.innerHTML.includes(k) || document.body.innerText.includes(k),
      입력칸: (document.getElementById('abk-url') || {}).value || '',
      로컬: JSON.stringify(localStorage).includes(k) || JSON.stringify(sessionStorage).includes(k),
    }), 열쇠);
    ok(!샘.화면 && !샘.입력칸 && !샘.로컬, '저장한 뒤 화면·입력칸·브라우저 저장소 어디에도 열쇠가 남지 않는다', JSON.stringify(샘));
    const 읽음 = await T.evaluate(() => window.__fn.map(x => JSON.stringify(x.body)).join().includes('TESTKEY'));
    ok(!읽음, '서버 함수를 부를 때 주소는 보내지 않는다 (학생 번호만)');

    //  모둠 정하기
    await T.evaluate(() => { window.__rpc.length = 0; abekaSetGroup('2'); }); await 기다림(T, 400);
    const g = await 호출(T, 'abeka_set_link');
    ok(g.length === 1 && g[0].args.p_group === 2 && g[0].args.p_url === null, '읽기 모둠만 바꿀 때는 주소를 건드리지 않는다', JSON.stringify(g[0] && g[0].args));
  }

  // ═══ 반 전체 ═══
  console.log('\n── 반 전체 현황');
  {
    await T.evaluate(() => { window.__DB.abeka_plan = (window.__abkSeed || []); });
    await T.evaluate(() => { abekaMode = 'class'; renderS360Abeka(schoolStudents.find(x => x.id === s360Id)); }); await 기다림(T, 900);
    const 표 = await T.evaluate(() => { const t = document.querySelector('#s360-abeka table'); return t ? t.innerText : ''; });
    ok(/홍길동/.test(표) && /수업 66/.test(표), '연결된 학생이 한 줄씩 나온다 (이름 · 오늘까지 수업)', 표.slice(0, 160));
    ok(!/김하은|이준서/.test(표), '연결 안 된 학생은 표에 안 나온다', 표);
    await T.evaluate(() => { document.querySelector('#s360-abeka table tr[onclick]').click(); }); await 기다림(T, 900);
    ok(await T.evaluate(() => abekaMode === 'one' && s360Id === 's1'), '줄을 누르면 그 학생 화면으로 간다');
  }
  await T.close();

  // ═══ 학생 화면 ═══
  console.log('\n── ④ 학생 — 영상만 「했어요」');
  {
    const S = await 열기('student');
    await S.evaluate(() => setMode('abeka')); await 기다림(S, 1300);
    const 보임 = await S.evaluate(() => getComputedStyle(document.getElementById('abeka-view')).display);
    ok(보임 === 'flex', '학생이 아베카 화면을 연다', 보임);
    const 본문 = await 글(S, 'abeka-page');
    ok(/Bible/.test(본문) && /Test 8/.test(본문) && !/AM Birds/.test(본문), '오늘 할 것이 나오고, 다른 모둠 읽기는 안 나온다', 본문 && 본문.slice(0, 100));
    const 단추 = await S.evaluate(() => {
      const rows = [...document.querySelectorAll('.abk-row')];
      const 줄 = (txt) => rows.find(r => r.innerText.includes(txt));
      const b = (r) => r ? [...r.querySelectorAll('button')].map(x => x.textContent.trim()) : null;
      return { 성경: b(줄('Bible')), 시험: b(줄('Test 8')), 확인됨: b(줄('Writing')), 점수칸: !!document.querySelector('[id^="abk-sc-"]') };
    });
    ok(단추.성경 && 단추.성경.includes('했어요'), '영상 줄에 「했어요」 단추가 있다', JSON.stringify(단추));
    ok(단추.시험 && 단추.시험.length === 0, '시험 줄에는 학생이 누를 단추가 없다 (선생님이 점수를 적는다)', JSON.stringify(단추.시험));
    ok(단추.확인됨 && 단추.확인됨.length === 0, '선생님이 확인한 줄은 학생이 바꿀 수 없다', JSON.stringify(단추.확인됨));
    ok(!단추.점수칸, '학생 화면에는 점수 칸이 없다');
    ok(!/확인 기다림/.test((await 통(S, '확인 기다림')) || '') && (await 통(S, '확인 기다림')) === null, '「확인 기다림」 숫자는 선생님에게만 보인다');
    ok(!/지금 가져오기|연결 끊기|주소 바꾸기/.test(본문) && !(await S.evaluate(() => !!document.getElementById('abk-url'))), '학생에게는 달력 연결·끊기 단추와 주소 칸이 없다');

    await S.evaluate(() => { window.__rpc.length = 0; const row = [...document.querySelectorAll('.abk-row')].find(r => r.innerText.includes('Bible') && r.innerText.includes('수업 66')); [...row.querySelectorAll('button')].find(x => x.textContent.trim() === '했어요').click(); });
    await 기다림(S, 500);
    const 체크 = await 호출(S, 'abeka_check');
    ok(체크.length === 1 && 체크[0].args.p_plan === 'p1' && 체크[0].args.p_on === true, '「했어요」는 DB 함수(abeka_check)로 간다', JSON.stringify(체크));
    ok((await 호출(S, 'abeka_confirm')).length === 0, '학생은 확인 함수를 부르지 않는다');
    const 후 = await 글(S, 'abeka-page');
    ok(/Bible[\s\S]{0,80}했어요 · 확인 기다림/.test(후), '누르면 「했어요 · 확인 기다림」으로 바뀐다', 후.slice(0, 200));
    await S.evaluate(() => { const row = [...document.querySelectorAll('.abk-row')].find(r => r.innerText.includes('Bible') && r.innerText.includes('수업 66')); [...row.querySelectorAll('button')].find(x => x.textContent.trim() === '취소').click(); });
    await 기다림(S, 400);
    const 끔 = await 호출(S, 'abeka_check');
    ok(끔[끔.length - 1].args.p_on === false, '「취소」는 끄는 값으로 간다');

    //  달력이 안 이어진 학생
    await S.evaluate(() => { window.__DB['rpc:abeka_link_info'] = [{ has_link: false, reading_group: null, last_synced_at: null, last_status: null, item_count: null }]; window.__DB.abeka_plan = []; setMode('home'); });
    await S.evaluate(() => setMode('abeka')); await 기다림(S, 900);
    ok(/선생님께 달력 주소를 넣어 달라고/.test(await 글(S, 'abeka-page')), '달력이 안 이어졌으면 선생님께 부탁하라고 안내한다');
    await S.close();
  }

  // ═══ ⑦ DB 를 안 깔았을 때 ═══
  console.log('\n── ⑦ DB 설치 전');
  {
    const bad = { message: 'relation "public.abeka_plan" does not exist' };
    const t = await 열기('teacher');
    await t.evaluate(() => { setMode('school'); }); await 기다림(t);
    await t.evaluate((e) => { window.__err = { table: 'abeka_plan', e }; abekaMode = 'one'; s360Id = 's1'; setSchoolSubMode('abeka'); }, bad); await 기다림(t, 1200);
    ok(/아베카_DB설치\.sql/.test((await 글(t, 'school-main')) || ''), '선생님에게는 어떤 파일을 실행할지 알려 준다');
    await t.close();
    const s = await 열기('student');
    await s.evaluate((e) => { window.__err = { table: 'abeka_plan', e }; setMode('abeka'); }, bad); await 기다림(s, 1200);
    const 학생글 = await 글(s, 'abeka-page');
    ok(/아직 준비 중/.test(학생글) && !/\.sql/.test(학생글), '학생에게는 「아직 준비 중」만 — 파일 이름은 안 보인다', 학생글);
    await s.close();
  }

  // ═══ ⑨ 공동체 설정 ═══
  console.log('\n── ⑨ 공동체 설정의 체크 칸');
  {
    const t = await 열기('teacher', { enabled: false });
    await t.evaluate(() => { setMode('admin'); switchAdminTab('mysettings'); }); await 기다림(t, 1200);
    const 칸 = await t.evaluate(() => { const e = document.getElementById('cs-abeka'); return e ? { 켜짐: e.checked, 글: e.closest('label').innerText.trim() } : null; });
    ok(칸 && 칸.켜짐 === false && /아베카 교육과정 사용/.test(칸.글), '설정에 「아베카 교육과정 사용」 칸이 있고 처음엔 꺼져 있다', JSON.stringify(칸));
    await t.evaluate(() => { document.getElementById('cs-abeka').checked = true; window.__upd.length = 0; saveCommSettings('c1'); }); await 기다림(t, 900);
    const 저장 = await t.evaluate(() => window.__upd.filter(x => x.t === 'communities'));
    ok(저장.length >= 1 && 저장[0].u.abeka_enabled === true, '체크하고 저장하면 abeka_enabled=true 로 저장된다', JSON.stringify(저장[0] && 저장[0].u.abeka_enabled));
    ok(await t.evaluate(() => abekaEnabled === true), '저장하면 바로 탭에 반영된다 (새로고침 없이)');
    await t.close();
  }

  // ═══ ⑧ 영어 화면 ═══
  console.log('\n── ⑧ 영어 화면에 한글이 없다');
  {
    const 한글 = (pg) => pg.evaluate(() => {
      const K = /[가-힣]/, o = new Set();
      document.querySelectorAll('#app *').forEach(e => {
        if (!e.offsetParent) return;
        const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
        if (K.test(own)) o.add(own.slice(0, 70));
        for (const a of ['placeholder', 'title', 'aria-label']) { const v = e.getAttribute(a); if (v && K.test(v)) o.add(v.slice(0, 70)); }
        if (e.tagName === 'OPTION' && K.test(e.textContent)) o.add(e.textContent.slice(0, 70));
      });
      return [...o];
    });
    //  자료에 든 한글(이름)은 뺀다
    //  (이름·머리글자·학년·방 이름은 시험 자료에 든 것 — 내 화면의 글자가 아니다)
    const 거름 = (l) => l.filter(v => !/홍길동|김하은|이준서|박교사|김선생|전체 공지/.test(v) && !/^(김|이|홍|박|\d학년)$/.test(v));
    const t = await 열기('teacher', { lang: 'en' });
    const 장면 = [
      ['반 전체', `setMode('school');`, `abekaMode='class';setSchoolSubMode('abeka')`],
      ['한 학생', null, `abekaMode='one';s360Id='s1';renderS360Abeka(schoolStudents.find(x=>x.id==='s1'))`],
      ['설정', `setMode('admin');`, `switchAdminTab('mysettings')`],
    ];
    for (const [이름, 앞, 코드] of 장면) {
      if (앞) { await t.evaluate((c) => (0, eval)(c), 앞); await 기다림(t, 500); }
      await t.evaluate((c) => (0, eval)(c), 코드); await 기다림(t, 1300);
      const 남음 = 거름(await 한글(t));
      ok(남음.length === 0, `선생님 영어 — ${이름}`, 남음.slice(0, 4).join(' | '));
    }
    await t.evaluate(() => { window.__DB['rpc:abeka_link_info'] = [{ has_link: true, reading_group: 1, last_synced_at: '2026-12-29T12:00:00Z', last_status: 'ok:skipped=2', item_count: 8 }]; setMode('school'); abekaMode = 'one'; s360Id = 's1'; setSchoolSubMode('abeka'); }); await 기다림(t, 1400);
    const 남음0 = 거름(await 한글(t));
    ok(남음0.length === 0 && /2 calendar items could not be read/.test(await t.evaluate(() => document.body.innerText)), '선생님 영어 — 건너뛴 일정 알림', 남음0.slice(0, 3).join(' | '));
    //  주소 칸이 있는 화면(연결 전)
    await t.evaluate(() => { window.__DB['rpc:abeka_link_info'] = [{ has_link: false }]; });
    await t.evaluate(() => { setMode('school'); abekaMode = 'one'; s360Id = 's1'; setSchoolSubMode('abeka'); }); await 기다림(t, 1300);
    const 남음2 = 거름(await 한글(t));
    ok(남음2.length === 0, '선생님 영어 — 달력 연결 전(주소 칸)', 남음2.slice(0, 4).join(' | '));
    await t.close();

    const s = await 열기('student', { lang: 'en' });
    await s.evaluate(() => setMode('abeka')); await 기다림(s, 1300);
    const 남음3 = 거름(await 한글(s));
    ok(남음3.length === 0, '학생 영어 — 아베카 화면', 남음3.slice(0, 4).join(' | '));
    const 내용 = await 글(s, 'abeka-page');
    ok(/Today|Left today/.test(내용) && /I|Done/.test(내용), '영어로 내용이 나온다', 내용.slice(0, 80));
    await s.close();
  }

  await b.close();
  done();
})().catch(e => { console.error(e); process.exit(1); });
