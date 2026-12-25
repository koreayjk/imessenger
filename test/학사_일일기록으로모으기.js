// 📒 관찰 누가기록을 접고 **일일기록 한 곳으로 모은** 것을 지킵니다.
//
//  선교사님 뜻: 「일일기록을 쓰고 관찰 누가기록을 지우는 게 좋지 않아?」
//  옛 관찰기록 26건은 일일기록으로 옮겼고, 원본 표와 복사본은 남겨 뒀습니다.
//
//  여기서 재는 것:
//    ① 학사관리에 관찰 누가기록 칸이 더는 없다
//    ② '생기부로 보내기' 길도 없다 (갈 곳이 없어졌으니)
//    ③ 생기부 초안의 재료가 **일일기록**에서 온다 — 빈 글이 되지 않게
//    ④ 다섯 칸을 펴서 보내고, 글 없는 칸은 안 보낸다
//
//  ⚠️ ③ 이 가장 중요합니다. 관찰기록만 내리고 재료를 안 옮기면 초안이
//     조용히 빈 글이 됩니다 — 화면은 멀쩡해 보이고 아무도 모릅니다.
const { launch, openApp, ok, done } = require('./_harness.js');

(async () => {
  console.log('\n══ 일일기록 한 곳으로 모으기 ══\n');
  const b = await launch();
  const pg = await openApp(b, { as: 'teacher' });

  // ── ①② 화면에서 내려갔나 ────────────────────────────────────
  await pg.evaluate(() => { try { setMode('school'); } catch (e) {} });
  await pg.waitForTimeout(1400);
  const 화면 = await pg.evaluate(() => {
    const txt = (document.getElementById('school-main') || {}).textContent || '';
    return {
      관찰칸: txt.includes('관찰 누가기록'),
      초안칸: txt.includes('생기부 종합의견 초안'),
      보내기단추: !!document.querySelector('[onclick*="openDailyToRecord"]'),
      보내기함수: typeof window.openDailyToRecord,
    };
  });
  ok(화면.관찰칸 === false, '학사관리에 관찰 누가기록 칸이 없다', 화면.관찰칸);
  ok(화면.보내기단추 === false && 화면.보내기함수 === 'undefined',
     "'생기부로 보내기' 길이 사라졌다", JSON.stringify(화면));
  //  ⚠️ 같이 지워 버리면 안 되는 것 — 초안 칸은 남아야 합니다.
  ok(화면.초안칸 === true, '생기부 초안 칸은 그대로 있다', 화면.초안칸);

  // ── ③ 초안 재료가 일일기록에서 오나 ─────────────────────────
  //  떠나는 짐을 가로채서 **실제로 무엇이 실리는지** 봅니다.
  const 짐 = await pg.evaluate(async () => {
    let body = null;
    const real = sb.functions.invoke;
    //  일일기록을 읽는 자리를 가짜로 바꿔 둔다 (시험 밑판에는 이 표가 없다)
    const realLoad = window.loadDailyForDraft;
    window.loadDailyForDraft = async () => ([
      { date: '2026-11-26', academic_note: '[관찰기록·학습] 발표 적극적\n수학 시간에 손을 들었다' },
      { date: '2026-11-20', life_note: '[관찰기록·교우관계] 친구와 다툼', growth_note: '[관찰기록·칭찬] 청소를 도왔다', self_note: '   ' },
    ]);
    sb.functions.invoke = (n, o) => { body = (o && o.body) || {}; return Promise.resolve({ data: { draft: '시험' }, error: null }); };
    try {
      const st = (schoolStudents || [])[0];
      if (!st) return { 오류: '학생 없음' };
      s360Id = st.id;
      await generateAssessmentDraft();
    } catch (e) { return { 오류: String(e).slice(0, 140) }; }
    finally { sb.functions.invoke = real; window.loadDailyForDraft = realLoad; }
    return { body };
  });

  ok(!짐.오류, '초안 만들기가 짐을 보냈다', 짐.오류);
  const body = 짐.body || {};
  const obs = body.observations || [];
  ok(obs.length === 3, `일일기록 두 줄이 재료 3개로 펴졌다 (${obs.length})`, obs.length);
  //  ⚠️ 공백만 있는 칸(self_note: '   ')은 빼야 합니다. 빈 줄을 보내면
  //     초안이 그걸 사실인 양 읽습니다.
  ok(!obs.some((o) => !String(o.content || '').trim()), '빈 칸은 재료로 안 보낸다',
     JSON.stringify(obs.map((o) => o.content)).slice(0, 80));
  //  옮겨 둔 옛 기록의 분류 딱지가 살아 있어야 합니다.
  ok(obs.some((o) => String(o.content).includes('[관찰기록·교우관계]')),
     '옮긴 옛 관찰기록의 분류 딱지가 그대로 간다',
     JSON.stringify(obs.map((o) => o.content.slice(0, 20))));
  ok(obs.every((o) => o.date), '재료마다 날짜가 붙는다');

  // ── ④ 상담은 여전히 안 간다 (앞서 고친 것이 안 깨졌나) ─────
  ok(!('counseling' in body), '상담기록은 여전히 안 보낸다', Object.keys(body).join(', '));

  await b.close();
  done();
})();
