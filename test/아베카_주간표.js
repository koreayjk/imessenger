// 📘 아베카 — 주간 표와 「여기까지는 했음」
//
//  선교사님 말씀: 「여기까지는 했음이라고 일괄 확인 누를 수 있게 하고 점수는 다시 기록하는 거로.
//  근데 뭔가 직관적이지가 않아. 리스트로만 쭉 나열되어 있으니」
//  → 과목(세로) × 요일(가로) 표로 놓고, 칸 색과 눌러서 바로 체크. 밀린 것은 주마다 묶는다.
//
//  재는 것
//   ① 표: 과목 줄 · 월~금 · 쉬는 날 · 시험 줄, 그리고 이번 주/지난주 넘기기
//   ② 칸 상태(확인·했어요·밀림·오늘·아직)가 데이터대로 나오나
//   ③ 칸 누르기: 학생=했어요(확인된 것은 안 바뀜) · 선생님=확인/취소 · 시험 칸=그날 열기
//   ④ 밀린 것이 주별로 묶여 나오고 줄줄이 나열되지 않나
//   ⑤ 「여기까지는 했음」: 개수 미리보기 · 물어봄 · 서버에 보낸 값 · 화면 반영 · 점수 안 건드림
//      다른 읽기 모둠·쉬는 날·고른 날 이후는 안 건드림 · 서버가 0 이면 성공이라 하지 않음
//   ⑥ 학생에게는 일괄 처리 상자가 없다 · 점수 없이 확인된 시험에 점수를 나중에 적을 수 있다
//   ⑦ 영어 화면에 한글이 없다
const { launch, openApp, ok, done } = require('./_harness.js');

const R = (id, o) => Object.assign({ id, community_id: 'c1', student_id: 's1', plan_key: id, plan_date: '2026-12-14', end_date: null,
  kind: 'video', lesson: 70, course: null, subject: 'Bible', grp: null, title: id, seq: 0,
  checked_at: null, confirmed_at: null, confirmed_by: null, score: null }, o);
// 지난 3주(12/7~12/18) + 쉬는 주 + 새해 첫 주
const 자료 = () => {
  const rows = []; let n = 0;
  const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
  days.forEach((d, i) => ['Bible', 'Arithmetic', 'History'].forEach(sj => rows.push(R('v' + (++n), { plan_date: d, lesson: 61 + i, subject: sj, title: sj + ' | Video Lesson ' + (61 + i) + ' - ' + sj, seq: n }))));
  rows.push(R('q1', { kind: 'test', plan_date: '2026-12-11', lesson: 65, subject: 'Language', title: 'Language | Quiz 13 (Day 65)', seq: 91 }));
  rows.push(R('q2', { kind: 'test', plan_date: '2026-12-18', lesson: 70, subject: 'Language', title: 'Language | Quiz 14 (Day 70)', seq: 92, checked_at: 'x', confirmed_at: 'y', score: 93 }));
  rows.push(R('g1', { plan_date: '2026-12-14', lesson: 66, subject: 'AM Bees', grp: 1, title: 'Reading | Video Lesson 66 - AM Bees', seq: 93 }));
  rows.push(R('g2', { plan_date: '2026-12-14', lesson: 66, subject: 'AM Birds', grp: 3, title: 'Reading | Video Lesson 66 - AM Birds', seq: 94 }));
  rows.push(R('o1', { kind: 'off', plan_date: '2026-12-21', end_date: '2027-01-01', lesson: null, subject: null, title: 'Christmas Break — Enjoy the holiday', seq: 95 }));
  rows.push(R('n1', { plan_date: '2027-01-04', lesson: 71, subject: 'Bible', title: 'Bible | Video Lesson 71 - Bible', seq: 96 }));
  return rows;
};
const 연결됨 = { has_link: true, reading_group: 1, last_synced_at: '2026-12-29T12:00:00Z', last_status: 'ok', item_count: 33 };

(async () => {
  console.log('\n══ 아베카 — 주간 표 · 여기까지는 했음 ══\n');
  const b = await launch();
  const 열기 = async (who, o = {}) => {
    const pg = await openApp(b, { as: who, viewport: { width: 1300, height: 1300 }, tz: 'America/Chicago', now: '2026-12-29T18:00:00Z' });
    let dlg = o.confirm === false ? 'dismiss' : 'accept';
    pg.on('dialog', d => { pg.__dialogs = (pg.__dialogs || []).concat(d.message()); (dlg === 'accept' ? d.accept() : d.dismiss()).catch(() => {}); });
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
      D.communities[0].abeka_enabled = true; D.abeka_plan = c.rows;
      D['rpc:abeka_link_info'] = [c.info];
      D['rpc:abeka_overview'] = [{ student_id: 's1', has_link: true, reading_group: 1, last_synced_at: c.info.last_synced_at, today_lesson: 70, due: 1, done: 0, missing: 1, today_left: 0, waiting: 0, first_date: '2026-12-07', last_date: '2027-01-04' }];
      if (c.rpc) Object.keys(c.rpc).forEach(k => { D['rpc:' + k] = c.rpc[k]; });
      abekaFlagFor = null; await abekaLoadFlag(true);
    }, { rows: o.rows || 자료(), info: 연결됨, rpc: o.rpc || null });
    if (who === 'teacher') {
      await pg.evaluate(() => { abekaDay = null; abekaMode = 'one'; setMode('school'); schoolSection = 'school'; s360Id = 's1'; setSchoolSubMode('abeka'); });
    } else {
      await pg.evaluate(() => { abekaDay = null; setMode('abeka'); });
    }
    await pg.waitForTimeout(1300);
    return pg;
  };
  const 이동 = async (pg, d) => { await pg.evaluate((x) => abekaPickDate(x), d); await pg.waitForTimeout(80); };
  const 칸 = (pg, id) => pg.evaluate((i) => { const e = document.querySelector(`[data-abk-cell="${i}"]`); return e ? { st: e.dataset.state, txt: e.innerText.trim(), stat: !!e.dataset.static } : null; }, id);

  console.log('── ① 표 모양');
  {
    const pg = await 열기('teacher'); await 이동(pg, '2026-12-16');
    const r = await pg.evaluate(() => {
      const t = document.querySelector('.abk-grid'); if (!t) return null;
      const heads = [...t.querySelectorAll('thead th')].map(x => x.innerText.replace(/\s+/g, ' ').trim());
      const subs = [...t.querySelectorAll('tbody td.abk-sub')].map(x => x.textContent.trim());
      const tb = t.getBoundingClientRect(), c0 = t.querySelector('[data-abk-cell]').getBoundingClientRect();
      return { heads, subs, w: tb.width, cell: c0.width, h: c0.height, cells: t.querySelectorAll('[data-abk-cell]').length };
    });
    ok(r && r.heads.slice(1).join('|') === '월 12/14|화 12/15|수 12/16|목 12/17|금 12/18', '월~금 다섯 칸에 날짜가 붙는다', r && r.heads.join('|'));
    ok(r && r.subs.includes('Bible') && r.subs.includes('Arithmetic') && r.subs.includes('History') && r.subs.some(x => /시험/.test(x)), '과목마다 한 줄 + 시험 줄이 있다', r && r.subs.join(','));
    ok(r && !r.subs.some(x => /Birds/.test(x)) && r.subs.some(x => /Bees/.test(x)), '다른 읽기 모둠(Birds) 줄은 안 나오고 내 모둠(Bees)만 나온다');
    ok(r && r.cell > 60 && r.h >= 30, '칸이 눌러 볼 만한 크기다 (터치)', r && `${Math.round(r.cell)}×${Math.round(r.h)}`);
    ok(r && r.cells <= 3 * 5 + 1 + 2 + 1, '이 주 칸이 과목×요일 수만큼만 있다 (줄줄이 나열이 아니다)', r && r.cells);
    await pg.close();
  }

  console.log('\n── ② 칸 상태');
  {
    const rows = 자료();
    const hid = rows.find(r => r.plan_date === '2026-12-16' && r.subject === 'History').id;
    rows.find(r => r.id === hid).checked_at = 'x';
    const pg = await 열기('teacher', { rows }); await 이동(pg, '2026-12-16');
    const ids = await pg.evaluate(() => [...document.querySelectorAll('[data-abk-cell]')].map(e => e.dataset.abkCell));
    ok(ids.includes(hid) && (await 칸(pg, hid)).st === 'waiting', '「했어요」로 표시해 둔 칸이 파랑으로 나온다');
    const 상태 = await pg.evaluate(() => [...document.querySelectorAll('.abk-grid [data-abk-cell]')].map(e => e.dataset.state));
    ok(상태.includes('waiting') && 상태.includes('missing'), '했어요(확인 기다림)와 밀림이 구분되어 나온다', [...new Set(상태)].join(','));
    ok((await 칸(pg, 'q1')) === null, '다른 주(12/11)의 칸은 이 주 표에 없다');
    await 이동(pg, '2026-12-18');
    const q2 = await 칸(pg, 'q2');
    ok(q2 && q2.st === 'confirmed' && /93/.test(q2.txt), '확인된 시험 칸은 초록 상태이고 점수가 보인다', JSON.stringify(q2));
    //  선교사님: 「이게 어떤 수업의 과제인지 알아?」 — 시험 칸에 「Quiz 12」만 있으면 어느 과목 것인지 모른다
    const sub = await pg.evaluate(() => { const e = document.querySelector('[data-abk-cell="q2"]'); const s = e && e.querySelector('.abk-exs'), n = e && e.querySelector('.abk-exn');
      const r = e && e.getBoundingClientRect(), a = s && s.getBoundingClientRect(), b = n && n.getBoundingClientRect();
      return e ? { s: s && s.textContent.trim(), n: n && n.textContent.trim(), above: !!(a && b && a.top < b.top), inside: !!(r && a && b && a.top >= r.top - 1 && b.bottom <= r.bottom + 1) } : null; });
    ok(sub && sub.s === 'Language' && /Quiz 14/.test(sub.n) && sub.above && sub.inside, '시험 칸에 과목 이름(Language)이 시험 이름 위에 함께 나온다', JSON.stringify(sub));
    const q1 = await 칸(pg, 'q1'); await 이동(pg, '2026-12-11');
    ok((await 칸(pg, 'q1')).st === 'missing', '지난 주 안 한 시험은 밀림으로 나온다');
    await 이동(pg, '2027-01-04');
    ok((await 칸(pg, 'n1')).st === 'later', '앞날 칸은 「아직」이다');
    ok(await pg.evaluate(() => !!document.querySelector('.abk-grid')) && (await pg.evaluate(() => document.querySelector('.abk-grid').innerText)).includes('71'), '새해 첫 주 표에 수업 71이 있다');
    await 이동(pg, '2026-12-23');
    ok(await pg.evaluate(() => /🏖/.test(document.querySelector('.abk-grid').innerText)), '쉬는 주에는 🏖 칸이 나온다');
    await pg.evaluate(() => abekaStepWeek(1)); await pg.waitForTimeout(80);
    const d1 = await pg.evaluate(() => abekaDay); await pg.evaluate(() => abekaStepWeek(-1)); const d2 = await pg.evaluate(() => abekaDay);
    ok(d1 === '2026-12-30' && d2 === '2026-12-23', '▶ ◀ 가 한 주(7일)씩 움직인다', `${d2} → ${d1}`);
    await pg.close();
  }

  console.log('\n── ③ 칸 누르기');
  {
    let pg = await 열기('student'); await 이동(pg, '2026-12-16');
    const id = (await pg.evaluate(() => abekaRows.find(r => r.plan_date === '2026-12-16' && r.subject === 'Bible').id));
    await pg.evaluate((i) => document.querySelector(`[data-abk-cell="${i}"]`).click(), id); await pg.waitForTimeout(250);
    let log = await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_check'));
    ok(log.length === 1 && log[0].args.p_plan === id && log[0].args.p_on === true, '학생이 칸을 누르면 「했어요」가 간다', JSON.stringify(log));
    ok((await 칸(pg, id)).st === 'waiting', '그 칸이 파랑(확인 기다림)으로 바뀐다');
    await pg.evaluate((i) => document.querySelector(`[data-abk-cell="${i}"]`).click(), id); await pg.waitForTimeout(250);
    ok((await 칸(pg, id)).st === 'missing', '다시 누르면 취소된다');
    const conf = await pg.evaluate(() => { const r = abekaRows.find(x => x.plan_date === '2026-12-16' && x.subject === 'Arithmetic'); r.checked_at = 'a'; r.confirmed_at = 'b'; abekaRerender(); return r.id; });
    const before = await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_check').length);
    await pg.evaluate((i) => document.querySelector(`[data-abk-cell="${i}"]`).click(), conf); await pg.waitForTimeout(200);
    ok(await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_check').length) === before && (await 칸(pg, conf)).st === 'confirmed', '선생님이 확인한 칸은 학생이 눌러도 안 바뀐다');
    ok((await 칸(pg, conf)).stat === true, '그 칸은 눌러지는 모양이 아니다(정적)');
    await pg.close();

    pg = await 열기('teacher'); await 이동(pg, '2026-12-16');
    await pg.evaluate((i) => document.querySelector(`[data-abk-cell="${i}"]`).click(), id); await pg.waitForTimeout(250);
    log = await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_confirm'));
    ok(log.length === 1 && log[0].args.p_plan === id && log[0].args.p_on === true, '선생님이 칸을 누르면 「확인」이 간다', JSON.stringify(log));
    ok((await 칸(pg, id)).st === 'confirmed', '초록으로 바뀐다');
    await pg.evaluate((i) => document.querySelector(`[data-abk-cell="${i}"]`).click(), id); await pg.waitForTimeout(250);
    //  확인을 취소해도 학생이 눌러 둔 「했어요」는 남는다 (서버도 같다) — 그래서 파랑이다
    ok((await 칸(pg, id)).st === 'waiting', '다시 누르면 확인이 취소된다 (「했어요」 표시는 남는다)');
    ok(await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_confirm').pop().args.p_on) === false, '취소 요청이 서버에 간다');
    await 이동(pg, '2026-12-11');
    const before2 = await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_confirm').length);
    await pg.evaluate(() => document.querySelector('[data-abk-cell="q1"]').click()); await pg.waitForTimeout(200);
    ok(await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_confirm').length) === before2, '시험 칸은 점수 없이 곧바로 확인되지 않는다');
    ok(await pg.evaluate(() => !!document.getElementById('abk-sc-q1')), '시험 칸을 누르면 아래 날 칸에 점수 입력이 열린다');
    await pg.close();
  }

  console.log('\n── ④ 밀린 것은 주별로');
  {
    const pg = await 열기('teacher');
    const r = await pg.evaluate(() => ({ wk: [...document.querySelectorAll('.abk-wk')].map(x => x.innerText.replace(/\s+/g, ' ').trim()),
      rowsInMiss: document.querySelectorAll('.abk-row').length }));
    ok(r.wk.length === 2 && /12\/7 – 12\/11 .*(16|15)/.test(r.wk[1] + r.wk[0]), '밀린 것이 주마다 한 줄로 묶여 나온다 (두 주)', r.wk.join(' | '));
    ok(r.rowsInMiss < 20, '밀린 줄을 줄줄이 나열하지 않는다', r.rowsInMiss);
    await pg.evaluate(() => document.querySelectorAll('.abk-wk')[1].click()); await pg.waitForTimeout(100);
    ok(await pg.evaluate(() => abekaDay) === '2026-12-07', '주를 누르면 그 주 표로 간다');
    await pg.close();
  }

  console.log('\n── ⑤ 여기까지는 했음');
  {
    const pg = await 열기('teacher', { rpc: { abeka_catch_up: [26] } });
    const box = await pg.evaluate(() => ({ has: !!document.getElementById('abk-cu-date'), v: document.getElementById('abk-cu-date').value, n: document.getElementById('abk-cu-n').textContent }));
    ok(box.has && box.v === '2026-12-28', '날짜 상자가 있고 어제로 맞춰져 있다', JSON.stringify(box));
    // 12/18까지: 영상 30 + 시험(q1 안 함) 1 + Bees 읽기 1 (Birds·쉬는날·q2 확인됨 제외) = 32
    await pg.evaluate(() => { const e = document.getElementById('abk-cu-date'); e.value = '2026-12-18'; e.dispatchEvent(new Event('change')); });
    const n = await pg.evaluate(() => document.getElementById('abk-cu-n').textContent);
    ok(/32/.test(n), '개수 미리보기 — 내 모둠 읽기만 세고 확인된 것·쉬는 날은 뺀다 (32개)', n);
    await pg.evaluate(() => { const e = document.getElementById('abk-cu-date'); e.value = '2026-12-09'; e.dispatchEvent(new Event('change')); });
    ok(/9개/.test(await pg.evaluate(() => document.getElementById('abk-cu-n').textContent)), '날짜를 바꾸면 개수가 바로 바뀐다 (12/9까지 9개)');
    await pg.close();

    const run = async (opts, date, fn) => {
      const p = await 열기('teacher', opts);
      await p.evaluate((d) => { const e = document.getElementById('abk-cu-date'); e.value = d; e.dispatchEvent(new Event('change')); }, date);
      await p.evaluate(() => document.getElementById('abk-cu-btn').click()); await p.waitForTimeout(400);
      await fn(p); await p.close();
    };
    await run({ rpc: { abeka_catch_up: [32] } }, '2026-12-18', async (p) => {
      const log = await p.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_catch_up'));
      ok(log.length === 1 && log[0].args.p_student === 's1' && log[0].args.p_through === '2026-12-18', '서버에 학생과 날짜를 보낸다', JSON.stringify(log));
      ok((p.__dialogs || []).length === 1 && /32개/.test(p.__dialogs[0]) && /점수는 비워/.test(p.__dialogs[0]), '누르기 전에 개수와 점수 안내로 한 번 물어본다', (p.__dialogs || [])[0]);
      const st = await p.evaluate(() => { const g = id => abekaRows.find(r => r.id === id);
        return { vid: g('v1').confirmed_at && g('v1').checked_at, q1: g('q1').confirmed_at, q1s: g('q1').score, q2s: g('q2').score, bees: g('g1').confirmed_at, birds: g('g2').confirmed_at, off: g('o1').confirmed_at, later: g('n1').confirmed_at, miss: document.querySelectorAll('.abk-wk').length }; });
      ok(st.vid && st.q1 && st.bees, '영상·시험·내 모둠 읽기가 「했음·확인」으로 바뀐다');
      ok(st.q1s === null && st.q2s === 93, '점수는 건드리지 않는다 (없던 것은 비어 있고, 있던 93은 그대로)', `${st.q1s} / ${st.q2s}`);
      ok(!st.birds && !st.off && !st.later, '다른 모둠 읽기·쉬는 날·고른 날 이후는 그대로다');
      ok(st.miss === 0, '밀린 것이 사라진다');
      ok(await p.evaluate(() => !document.getElementById('abk-cu-date')), '밀린 것이 없으면 처리 상자도 사라진다');
    });
    await run({ confirm: false, rpc: { abeka_catch_up: [32] } }, '2026-12-18', async (p) => {
      ok(await p.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_catch_up').length) === 0, '「취소」를 누르면 서버에 아무것도 보내지 않는다');
      ok(await p.evaluate(() => !abekaRows.find(r => r.id === 'v1').confirmed_at), '그리고 화면도 그대로다');
    });
    await run({ rpc: { abeka_catch_up: [0] } }, '2026-12-18', async (p) => {
      const msg = await p.evaluate(() => document.getElementById('upload-toast') ? document.getElementById('upload-toast').innerText : document.body.innerText);
      ok(await p.evaluate(() => !abekaRows.find(r => r.id === 'v1').confirmed_at), '서버가 0줄이라고 하면 화면을 바꾸지 않는다');
      ok(/아무것도 바뀌지 않았어요/.test(msg), '그리고 성공했다고 말하지 않는다', msg.slice(0, 80));
    });
    await run({ rpc: {} }, '2026-12-18', async (p) => {
      await p.evaluate(() => { window.__err = { table: 'rpc:abeka_catch_up', e: { message: '확인 권한이 없습니다' } }; });
      await p.evaluate(() => document.getElementById('abk-cu-btn').click()); await p.waitForTimeout(300);
      ok(await p.evaluate(() => !abekaRows.find(r => r.id === 'v1').confirmed_at), '서버가 거절하면 화면도 안 바뀐다');
    });
  }

  console.log('\n── ⑥ 학생 화면 · 점수를 나중에 적기');
  {
    const pg = await 열기('student');
    ok(await pg.evaluate(() => !document.getElementById('abk-cu-date') && !/여기까지는 했음/.test(document.body.innerText)), '학생 화면에는 일괄 처리 상자가 없다');
    ok(await pg.evaluate(() => !!document.querySelector('.abk-grid')), '학생도 주간 표를 본다');
    await pg.close();
    const p2 = await 열기('teacher', { rpc: { abeka_catch_up: [32] } });
    await p2.evaluate(() => { const e = document.getElementById('abk-cu-date'); e.value = '2026-12-18'; e.dispatchEvent(new Event('change')); document.getElementById('abk-cu-btn').click(); });
    await p2.waitForTimeout(400);
    await 이동(p2, '2026-12-11');
    const st = await p2.evaluate(() => ({ input: !!document.getElementById('abk-sc-q1'), txt: document.getElementById('school-main').innerText }));
    ok(st.input && /점수 저장/.test(st.txt) && /점수 아직 없음/.test(st.txt), '점수 없이 확인된 시험에는 점수 칸과 「점수 저장」이 남아 있다');
    await p2.evaluate(() => { document.getElementById('abk-sc-q1').value = '88'; }); 
    await p2.evaluate(() => abekaConfirm('q1', true)); await p2.waitForTimeout(250);
    const log = await p2.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_confirm').pop());
    ok(log && log.args.p_plan === 'q1' && log.args.p_score === 88 && log.args.p_on === true, '나중에 점수를 적으면 서버에 점수가 간다', JSON.stringify(log));
    ok(await p2.evaluate(() => abekaRows.find(r => r.id === 'q1').score) === 88 && /88 \(B\)/.test(await p2.evaluate(() => document.getElementById('school-main').innerText)), '화면에 88 (B)가 나온다');
    await p2.close();
  }

  console.log('\n── ⑦ 영어 화면');
  {
    const pg = await 열기('teacher', { lang: 'en' });
    const 한글 = await pg.evaluate(() => {
      const K = /[가-힣]/, o = [];
      document.querySelectorAll('#school-main *').forEach(e => { const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim();
        if (K.test(own) && !/Christmas|Bible|김|이준서|홍길동|학년|^[이홍김]$/.test(own)) o.push(own.slice(0, 60)); });
      document.querySelectorAll('#school-main [title]').forEach(e => { if (K.test(e.title) && !/Christmas|Bible/.test(e.title)) o.push('title:' + e.title.slice(0, 40)); });
      return o;
    });
    ok(한글.length === 0, '영어 화면 — 표와 일괄 처리 상자에 한글이 없다', 한글.slice(0, 4).join(' | '));
    const t = await pg.evaluate(() => document.getElementById('school-main').innerText);
    ok(/Mark as done up to here/.test(t) && /Mon/.test(t) && /View week/.test(t), '영어 문구가 나온다', t.replace(/\s+/g, ' ').slice(380, 1100));
    await 이동(pg, '2026-12-11');
    ok(/Tests/.test(await pg.evaluate(() => document.querySelector('.abk-grid').innerText)), '영어 표의 시험 줄 이름이 영어다');
    await pg.close();
  }

  await b.close();
  done();
})().catch(e => { console.error(e); process.exit(1); });
