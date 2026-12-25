// 📐 학사관리 탭들의 짜임이 한결같은지 잽니다.
//
//  선교사님 말씀: 「이게 전부 제각각이야. 학생 섹션처럼 왼쪽에 학생 리스트가
//  있고 오른쪽에 내용이 나와야 하잖아. 근데 학생 리스트가 없는 것도 있고,
//  오른쪽 내용 부분이 왼쪽으로 쏠려 있는 게 있고 제각각이야」
//
//  재어 보니 셋으로 갈려 있었습니다:
//    A 목록+내용   student·record·reading·memory   (왼쪽 354 · 너비 1006)
//    B 목록 없는데 들여씀  daily·feedback           (왼쪽 354 · 너비 760 · 오른쪽 286 빈칸) ← 쏠림
//    C 전체 너비   review·parents·timetable·attendance·leave (왼쪽 108 · 너비 1252)
//
//  B 를 없애고 **둘**로 맞췄습니다:
//    · 한 학생을 골라 보는 탭  → 왼쪽 목록 + 오른쪽 내용
//    · 학생을 안 고르는 탭     → 전체 너비
//
//  ⚠️ 글자로 찾지 않습니다. **그려진 자리와 너비를 잽니다.** 코드를 읽어
//     'flex 로 짰네' 로 넘기면 안에서 max-width 로 좁혀 놓은 것을 못 봅니다 —
//     실제로 daily·feedback 이 그렇게 760px 로 묶여 있었습니다.
const { launch, openApp, ok, done } = require('./_harness.js');

//  한 학생을 골라 보는 탭 — 왼쪽 목록이 있어야 합니다
const 목록쓰는탭 = ['student', 'record', 'reading', 'memory', 'daily', 'feedback'];
//  학생을 안 고르는 탭 — 전체 너비를 써야 합니다
const 전체너비탭 = ['review', 'parents', 'timetable', 'attendance', 'leave'];

const 재기 = () => {
  const main = document.getElementById('school-main');
  if (!main) return null;
  const mr = main.getBoundingClientRect();
  const 목록 = document.getElementById('s360-list');
  const 목록보임 = !!(목록 && 목록.getBoundingClientRect().width > 100);
  //  ⚠️ 껍데기(#s360-detail)를 재면 안 됩니다. 안쪽에 max-width 를 걸어
  //     좁혀 놔도 껍데기 너비는 그대로라 '쏠림' 을 못 잡습니다 —
  //     처음에 그렇게 재서 되돌리기가 ❌ 를 못 냈습니다.
  //     **글이 실제로 놓인 가장 바깥 덩어리**를 찾아 잽니다.
  const host = document.getElementById('s360-detail') || main;
  let el = host;
  //  자식이 하나뿐이면 계속 안으로 — 진짜 내용 덩어리까지
  while (el && el.children.length === 1 && el.children[0].getBoundingClientRect().width > 100) {
    el = el.children[0];
  }
  const r = el.getBoundingClientRect();
  return { 목록: 목록보임, 왼쪽: Math.round(r.left), 너비: Math.round(r.width),
           오른여백: Math.round(mr.right - r.right) };
};

(async () => {
  console.log('\n══ 학사관리 탭 짜임 ══\n');
  const b = await launch();
  const pg = await openApp(b, { as: 'teacher', viewport: { width: 1400, height: 950 } });
  await pg.evaluate(() => { try { setMode('school'); } catch (e) {} });
  await pg.waitForTimeout(1500);

  const 잰값 = {};
  //  ⚠️ 탭을 차례로 넘기며 재면 앞 탭이 만든 틀(#s360-detail)이 남아 있어서,
  //     공동 틀에서 빠진 탭도 그 자리에 그려집니다 — 되돌려도 ❌ 가 안 났습니다.
  //     탭마다 화면을 **처음부터 다시 그려** 잽니다.
  for (const t of 목록쓰는탭.concat(전체너비탭)) {
    await pg.evaluate(() => { const m = document.getElementById('school-main'); if (m) m.innerHTML = ''; });
    await pg.evaluate((tt) => { try { setSchoolSubMode(tt); } catch (e) {} }, t);
    await pg.waitForTimeout(1300);
    잰값[t] = await pg.evaluate(재기);
  }

  // ── ① 한 학생을 골라 보는 탭은 모두 왼쪽 목록이 있다 ────────
  const 목록없는것 = 목록쓰는탭.filter((t) => !(잰값[t] && 잰값[t].목록));
  ok(목록없는것.length === 0, '학생을 고르는 탭은 모두 왼쪽 목록이 있다', 목록없는것.join(', '));

  // ── ② 그 탭들의 내용 자리가 서로 같다 ──────────────────────
  //  ⚠️ 여기가 핵심입니다. 목록만 붙이고 안쪽 너비를 안 풀면
  //     오른쪽에 빈칸이 남아 '쏠린' 채로 보입니다.
  const 자리 = 목록쓰는탭.map((t) => `${잰값[t].왼쪽}/${잰값[t].너비}`);
  ok(new Set(자리).size === 1, `목록 쓰는 탭 ${목록쓰는탭.length}개의 내용 자리가 같다 → ${자리[0]}`,
     목록쓰는탭.map((t, i) => t + ':' + 자리[i]).join(' · '));

  // ── ③ 오른쪽에 빈칸이 남지 않는다 (쏠림 없음) ──────────────
  const 쏠린것 = 목록쓰는탭.concat(전체너비탭)
    .filter((t) => 잰값[t] && 잰값[t].오른여백 > 80)
    .map((t) => `${t}(${잰값[t].오른여백}px)`);
  ok(쏠린것.length === 0, '어느 탭도 오른쪽에 빈칸이 남지 않는다', 쏠린것.join(', '));

  // ── ④ 학생을 안 고르는 탭은 전체 너비를 쓴다 ───────────────
  const 안맞는것 = 전체너비탭.filter((t) => !잰값[t] || 잰값[t].목록 || 잰값[t].왼쪽 > 200);
  ok(안맞는것.length === 0, '학생을 안 고르는 탭은 전체 너비를 쓴다', 안맞는것.join(', '));
  const 넓이 = 전체너비탭.map((t) => `${잰값[t].왼쪽}/${잰값[t].너비}`);
  ok(new Set(넓이).size === 1, `전체 너비 탭 ${전체너비탭.length}개도 서로 같다 → ${넓이[0]}`,
     전체너비탭.map((t, i) => t + ':' + 넓이[i]).join(' · '));

  // ── ⑤ 짜임이 **두 가지**뿐이다 (셋이었던 것을 줄였습니다) ──
  const 종류 = new Set(목록쓰는탭.concat(전체너비탭).map((t) => `${잰값[t].목록}|${잰값[t].왼쪽}|${잰값[t].너비}`));
  ok(종류.size === 2, `짜임이 두 가지다 (전에는 셋) → ${종류.size}가지`, [...종류].join('  '));

  // ── ⑥ 목록이 있는 탭에는 학생 고르는 칸이 겹쳐 있지 않다 ───
  //  왼쪽 목록이 하는 일을 위에서 또 하면 두 군데서 고르게 됩니다.
  const 겹침 = [];
  for (const t of ['daily', 'feedback']) {
    await pg.evaluate((tt) => { try { setSchoolSubMode(tt); } catch (e) {} }, t);
    await pg.waitForTimeout(1200);
    const 있나 = await pg.evaluate(() => !!document.querySelector('#s360-detail select[onchange*="Student"]'));
    if (있나) 겹침.push(t);
  }
  ok(겹침.length === 0, '목록이 있는 탭에 학생 고르는 칸이 겹쳐 있지 않다', 겹침.join(', '));

  await b.close();
  done();
})();
