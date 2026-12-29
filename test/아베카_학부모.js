// 📘 아베카 — 학부모에게는 진도와 점수만
//
//  선교사님 말씀: 「점수와 진도만 보여주기」. 부모님이 들어와 보는 「내 아이」 화면에
//  카드가 하나 붙는다. 영상을 했는지·밀린 것·달력 주소는 보이지 않는다.
//  (DB 쪽은 abeka_child_summary 가 그것만 돌려준다 — 여기서는 화면이 그것만 그리는지,
//   그리고 안 쓰는 공동체·DB 미설치·아이 0점 때 카드가 깨끗이 빠지는지를 잰다.)
const { launch, openApp, ok, done } = require('./_harness.js');

const 요약 = {
  enabled: true, lesson_now: 66, total: 170, last_date: '2027-06-09',
  scores: [
    { date: '2026-12-22', kind: 'test', title: 'Phonics/Language | Test 8 (Day 66)', score: 88 },
    { date: '2026-12-10', kind: 'reading', title: 'Reading | Reading Lesson 64 (Day 64)', score: 97 },
  ],
};

(async () => {
  console.log('\n══ 아베카 — 학부모 화면 ══\n');
  const b = await launch();
  const 열기 = async (d, o = {}) => {
    const pg = await openApp(b, { as: 'parent', viewport: { width: 1200, height: 950 }, tz: 'America/Chicago', now: '2026-12-29T18:00:00Z' });
    if (o.lang === 'en') {
      await pg.addInitScript(() => { try { localStorage.setItem('app_lang', 'en'); } catch (_) {} });
      await pg.reload(); await pg.waitForTimeout(700);
      await pg.evaluate(() => {
        const s = window.__seed();
        ME = { id: 'p1', name: 'Hong', community_id: 'c1', community_role: 'parent', initials: 'H', color: '#be5b2a', language: 'en' };
        members = {}; s.members.forEach(m => { members[m.id] = m; }); members[ME.id] = ME;
        channels = s.channels.slice(); myChannelIds = new Set(channels.map(c => c.id)); myRealChannelIds = new Set(myChannelIds); myBlocks = new Set();
        const sp = document.getElementById('splash'); if (sp) sp.remove();
        document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').style.display = 'flex'; applyI18n();
      });
    }
    await pg.evaluate(async (c) => {
      Object.assign(window.__DB, { deposit_entries: [], allowance_entries: [], store_sales: [], tuition_bills: [], cert_requests: [], weekly_feedbacks: [] });
      window.__DB['rpc:abeka_child_summary'] = c.d === undefined ? [] : [c.d];
      if (c.err) window.__err = { table: 'rpc:abeka_child_summary', e: { message: c.err } };
      childList = [{ id: 's1', name: '홍길동', community_id: 'c1' }]; childPicked = 's1';
      await renderChildPage(); await new Promise(r => setTimeout(r, 400));
    }, { d, err: o.err });
    return pg;
  };
  const 글 = (pg) => pg.evaluate(() => document.getElementById('child-main').innerText);

  console.log('── 켠 공동체: 진도와 점수');
  {
    const pg = await 열기(요약);
    const 호출 = await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_child_summary'));
    ok(호출.length === 1 && 호출[0].args.p_student === 's1' && 호출[0].args.p_today === '2026-12-29', '내 아이 번호와 오늘 날짜로 함수를 부른다', JSON.stringify(호출));
    const 본문 = await 글(pg);
    ok(/아베카/.test(본문) && /수업 66 \/ 170 · 39%/.test(본문), '진도 — 수업 66 / 170 · 39%', 본문.match(/수업 66.{0,20}/));
    ok(/104수업 남음/.test(본문) && /마지막 수업 6월 9일/.test(본문), '종료까지 104수업 · 마지막 수업 날짜', 본문.match(/\d+수업 남음.{0,24}/));
    ok(/Test 8[\s\S]*88 \(B\)/.test(본문) && /Reading Lesson 64[\s\S]*97 \(A\)/.test(본문), '점수와 등급이 나온다 (88 B · 97 A)');
    ok(!/밀린|했어요|확인 기다림|Behind/.test(본문.split('아베카')[1].split('예치금')[0]), '밀린 것·했어요·확인 기다림은 보이지 않는다');
    const 단추 = await pg.evaluate(() => [...document.querySelectorAll('#child-main button')].map(x => x.getAttribute('onclick') || '').filter(x => /abeka/i.test(x)));
    ok(단추.length === 0, '부모님 화면에는 아베카를 건드리는 단추가 없다', 단추.join());
    const 순서 = 본문.indexOf('아베카') > 본문.indexOf('주간') && 본문.indexOf('아베카') < 본문.indexOf('예치금');
    ok(순서, '주간 피드백 다음, 예치금 앞에 놓인다');
    await pg.close();
  }

  console.log('\n── 카드가 빠져야 하는 때');
  {
    for (const [이름, d, o] of [
      ['안 쓰는 공동체(enabled=false — 숫자가 딸려 와도)', Object.assign({}, 요약, { enabled: false }), {}],
      ['DB 를 아직 안 깔았다(오류)', undefined, { err: 'Could not find the function public.abeka_child_summary' }],
      ['달력이 아직 없다(수업 0 · 점수 0)', { enabled: true, lesson_now: 0, total: 0, last_date: null, scores: [] }, {}],
    ]) {
      const pg = await 열기(d, o);
      const 본문 = await 글(pg);
      ok(!/아베카/.test(본문), `${이름} → 카드가 없다`, 본문.slice(0, 60));
      ok(/예치금|용돈/.test(본문), `${이름} → 나머지 카드는 그대로 나온다`);
      await pg.close();
    }
    const pg = await 열기({ enabled: true, lesson_now: 5, total: 170, last_date: '2027-06-09', scores: [] });
    ok(/아직 선생님이 확인한 점수가 없어요/.test(await 글(pg)), '진도는 있고 점수가 아직 없으면 그렇게 말해 준다');
    await pg.close();
  }

  console.log('\n── 영어 화면');
  {
    const pg = await 열기(요약, { lang: 'en' });
    const 한글 = await pg.evaluate(() => {
      const K = /[가-힣]/, o = [];
      document.querySelectorAll('#child-main *').forEach(e => {
        const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim();
        if (K.test(own) && !/홍길동/.test(own)) o.push(own.slice(0, 60));
      });
      return o;
    });
    // 점수 줄의 제목은 아베카 원문(영어)이라 한글이 섞일 일이 없다
    ok(한글.length === 0, '영어 화면 — 아베카 카드에 한글이 없다', 한글.join(' | '));
    const 본문 = await 글(pg);
    ok(/Progress and scores/.test(본문) && /lessons to go/.test(본문), '영어로 진도가 나온다', 본문.slice(0, 120));
    await pg.close();
  }

  await b.close();
  done();
})().catch(e => { console.error(e); process.exit(1); });
