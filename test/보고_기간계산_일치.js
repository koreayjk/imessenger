//  📋 보고 기간 계산 — TCS 와 IM Keeper 가 같은 답을 내는가
//
//  보고서는 「어느 기간 것인가」(period_key) 로 묶입니다. 그 기간을
//    · TCS 앱        : index.html 의 imRuleAnchor()
//    · IM Keeper 쪽  : supabase/functions/biseo-bridge 의 ruleAnchor()
//  **두 곳에서 따로** 셈합니다. 두 벌이면 언젠가 어긋납니다.
//
//  ⚠️⚠️ 어긋나면 제일 고약한 꼴이 됩니다 —
//       TCS 는 「제출함」, IM Keeper 는 「안 냈음」.
//       둘 중 어느 쪽이 맞는지 아무도 모르고, 낸 사람은 억울하고,
//       받는 사람은 독촉하게 됩니다. 화면 어디에도 단서가 없습니다.
//
//  그래서 이 시험은 **다리 함수의 코드를 그대로 가져다** 나란히 돌립니다.
//  한쪽만 고치면 여기서 바로 ❌ 가 납니다.
//
//  재는 것:
//   ① 시간대·빈도·요일·날짜를 두루 바꿔 가며 두 셈이 같은가
//   ② 날짜가 바뀌는 자리(자정 앞뒤)에서도 같은가
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

const BRIDGE = fs.readFileSync(__dirname + '/../supabase/functions/biseo-bridge/index.ts', 'utf8');

//  다리 함수(타입스크립트)에서 시각 계산 토막만 떼어 자바스크립트로
function bridgeTimeCode() {
  const a = BRIDGE.indexOf('function localDay(');
  const b = BRIDGE.indexOf('Deno.serve(');
  if (a < 0 || b < 0) throw new Error('다리 함수에서 시각 계산 토막을 못 찾았습니다');
  return BRIDGE.slice(a, b)
    .replace(/: *Record<[^>]*>/g, '')
    .replace(/: *(string|number|boolean|Date)\b/g, '');
}

(async () => {
const b = await launch();

const pg = await openApp(b, { as:'teacher' });

console.log('\n① 두루 바꿔 가며');
{
  const r = await pg.evaluate((code) => {
    const B = new Function(code + '; return { ruleAnchor, ruleDueMs };')();
    const rules = [];
    ['America/Chicago','America/New_York','America/Los_Angeles','Asia/Seoul','Asia/Manila']
      .forEach(tz => ['daily','weekly','monthly','once'].forEach(freq => {
        for (const wd of [1,2,3,4,5,6,7]) for (const dom of [1,15,28,31]) {
          rules.push({ freq, weekday: wd, day_of_month: dom, tz,
                       due_time: '21:30:00', once_date: '2026-12-25' });
        }
      }));
    const bad = [];
    rules.forEach(rr => {
      const a1 = imRuleAnchor(rr), a2 = B.ruleAnchor(rr);
      if (a1 !== a2) bad.push({ freq: rr.freq, tz: rr.tz, wd: rr.weekday, dom: rr.day_of_month, a1, a2 });
    });
    return { 몇가지: rules.length, 틀린수: bad.length, 처음: bad[0] || null };
  }, bridgeTimeCode());
  ok(r.몇가지 > 300, '시간대 5곳 × 빈도 4가지 × 요일·날짜를 두루 재 봤다', r.몇가지 + '가지');
  ok(r.틀린수 === 0,
     'TCS 와 다리 함수의 기간이 **한 가지도 안 다르다** ← 다르면 TCS 는 「제출함」, IM Keeper 는 「안 냈음」 이 된다',
     r.틀린수 ? JSON.stringify(r.처음) : '0개');
}

console.log('\n② 자정 앞뒤에서도');
{
  const r = await pg.evaluate((code) => {
    const B = new Function(code + '; return { ruleAnchor };')();
    //  ⚠️ 시간대가 다르면 「오늘」 이 서로 다릅니다. 서울이 자정을 넘겼는데
    //     시카고는 아직 어제인 때가 하루에 여러 시간 있습니다. 그 자리에서
    //     두 셈이 갈리면 보고가 엉뚱한 기간으로 들어갑니다.
    //  ⚠️ Date.now 만 바꾸면 안 됩니다. TCS 쪽 imRuleToday 는 `new Date()` 를
    //     쓰는데 그건 Date.now 를 보지 않습니다 — 한쪽만 시간이 되돌아가서
    //     없는 고장이 잡힙니다 (처음에 그렇게 헛걸음했습니다).
    //     시계 전체를 멈춥니다.
    const RealDate = Date;
    const freeze = (at) => {
      window.Date = class extends RealDate {
        constructor(...a) { if (a.length === 0) super(at); else super(...a); }
        static now() { return at; }
      };
    };
    const base = RealDate.now();
    const bad = [];
    let 몇번 = 0;
    //  오늘을 기준으로 24시간을 30분씩 옮겨 가며
    for (let m = 0; m < 24 * 60; m += 30) {
      freeze(base - (m * 60000));
      for (const tz of ['America/Chicago','Asia/Seoul','Asia/Manila']) {
        for (const freq of ['daily','weekly','monthly']) {
          const rr = { freq, weekday: 5, day_of_month: 1, tz, due_time: '21:30:00' };
          몇번++;
          const a1 = imRuleAnchor(rr), a2 = B.ruleAnchor(rr);
          if (a1 !== a2) bad.push({ m, tz, freq, a1, a2 });
        }
      }
    }
    window.Date = RealDate;
    return { 몇번, 틀린수: bad.length, 처음: bad[0] || null };
  }, bridgeTimeCode());
  ok(r.몇번 > 300, '24시간을 30분씩 옮겨 가며 재 봤다', r.몇번 + '번');
  ok(r.틀린수 === 0, '자정 앞뒤에서도 두 셈이 같다',
     r.틀린수 ? JSON.stringify(r.처음) : '0개');
}

await pg.close();
await b.close();
done();
})();
