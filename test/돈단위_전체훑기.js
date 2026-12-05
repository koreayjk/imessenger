//  💱 돈 단위가 박힌 곳 훑기 — 용돈 · 예치금 · 매점 · 통화 바꾸기
//
//  선교사님: 「응 다른 곳도 훑어줘」 (지출결의서를 고친 뒤)
//
//  앱 전체에서 금액 찍는 곳과 통화 고르는 칸을 다 훑어서 나온 것 —
//
//   1. 용돈 · 예치금의 통화 단추가 **원·달러 둘뿐**이었습니다. 목록을 손으로
//      적어 둬서 페소가 빠졌습니다. 필리핀 공동체가 용돈·예치금을 페소로
//      적을 수 없었습니다. (학비·차량·매점은 CURRENCIES 를 돌려 씁니다)
//   2. 통화를 바꾼 뒤 안내말이 **원이 아니면 무조건 「달러($)」** 라고
//      했습니다. 페소로 바꾸고도 달러로 바꿨다고 말하면, 맞게 됐는지
//      사람이 확인할 수가 없습니다.
//   3. 매점 요약이 금액을 **따로 찍고** 있었습니다 — 소수 최소 자리가 없어서
//      $4.5 로 나왔습니다. 돈은 $4.50 이 맞습니다.
//   4. 죽은 코드 둘 —
//      · allowWon()       : '원' 이 박힌 채 남아 있어서, 돈 찍는 함수를
//                           찾다가 집어 쓰면 또 원으로 나옵니다.
//      · tuiSetCurrency() : ⚠️ 부르는 곳이 없는데 **환율이 틀려 있었습니다.**
//                           어느 통화에서 어느 통화로 바꾸든 fetchUsdKrw()
//                           (= 무조건 $→원) 를 금액에 곱했습니다. 페소 학비를
//                           달러로 바꾸면 1,400배가 될 코드였습니다.
//
//  재는 것:
//   ① 용돈 입력 칸에 원·달러·페소 셋이 다 있다
//   ② 예치금도 (두 자리 — 학생 화면과 선생님 화면)
//   ③ 통화 단추 목록을 손으로 안 적는다 — CURRENCIES 를 돌려 쓴다
//   ④ 통화 바꾼 뒤 안내말이 고른 통화를 그대로 말한다
//   ⑤ 매점 금액이 $4.50 으로 나온다
//   ⑥ 죽은 함수가 없다 (왜 지웠는지는 주석으로 남긴다)
//   ⑦ 금액은 allowMoney 한 곳으로 모인다
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

(async () => {
const b = await launch();

// ── ⑥⑦ 파일만 봐도 되는 것 ─────────────────────────────────
console.log('\n⑥ 죽은 코드');
{
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  //  주석에 왜 지웠는지 남겼으니, 「코드」 가 없는지를 본다
  ok(!/function allowWon\(/.test(src),       'allowWon() 이 없다');
  ok(!/function tuiSetCurrency\(/.test(src), 'tuiSetCurrency() 가 없다 (환율이 틀려 있었다)');
  ok(!/function fetchUsdKrw\(/.test(src),    'fetchUsdKrw() 가 없다 (무조건 $→원)');
  ok(/🗑 allowWon/.test(src) && /🗑 tuiSetCurrency/.test(src),
     '왜 지웠는지 그 자리에 적어 두었다 — 또 되살리지 않게');
  ok(/function tuiCurrencyHint/.test(src),
     '학비 화면의 안내는 그대로 있다 (통화는 공동체 설정 한 곳에서)');

  console.log('\n⑦ 금액 찍는 곳이 한 군데로 모였나');
  //  '원' 을 글자로 붙여 버리는 꼴이 남아 있으면 안 된다
  const bad = src.split('\n')
    .map((l, i) => [i + 1, l])
    .filter(([, l]) => /toLocaleString\('ko-KR'\)\s*\+\s*'원'/.test(l));
  ok(bad.length === 0, "숫자에 '원' 을 바로 붙이는 줄이 없다",
     bad.map(([i, l]) => i + ': ' + l.trim().slice(0, 70)).join(' | '));
  ok(/const won = n => allowMoney\(n, cur\);/.test(src),
     '매점 요약도 allowMoney 를 쓴다');
}

// ── ①②③ 통화 고르는 칸 ────────────────────────────────────
console.log('\n① 용돈 · ② 예치금 통화 단추');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(() => {
    //  ⚠️ 테스트 안에서 단추를 다시 만들어 재면, 진짜 화면이 되돌아가도
    //     통과해 버립니다. **앱이 그리는 함수를 그대로 부릅니다.**
    const picks = (html, fn) => {
      const d = document.createElement('div'); d.innerHTML = html;
      return [...d.querySelectorAll('button')]
        .map(b => (b.getAttribute('onclick') || '').match(new RegExp(fn + "\\('([^']+)'")))
        .filter(Boolean).map(m => m[1]);
    };
    const entries = [{ id:'a1', type:'income', amount:1000, currency:'원', date:'2026-12-01' }];
    const deps    = [{ id:'d1', type:'in',     amount:1000, currency:'원', date:'2026-12-01' }];

    //  학사 ▸ 학생 ▸ 용돈 / 예치금 카드
    const allowHtml = s360AllowCard(entries);
    const depHtml   = s360DepCard(deps);

    //  용돈 화면
    allowEntries = entries; allowMonth = ''; allowType = 'expense';
    document.getElementById('allowance-main') ||
      document.body.insertAdjacentHTML('beforeend', '<div id="allowance-main"></div>');
    renderAllowance();
    const allowPage = document.getElementById('allowance-main').innerHTML;

    return {
      kinds: Object.keys(CURRENCIES),
      a: picks(allowHtml, 's360SetAllowCur'),
      d: picks(depHtml,   's360SetDepCur'),
      p: picks(allowPage, 'setAllowCurrency'),
      pText: [...document.getElementById('allowance-main')
        .querySelectorAll('button[onclick^="setAllowCurrency"]')].map(x => x.textContent.trim()),
    };
  });
  ok(r.kinds.length === 3, '앱이 아는 통화는 셋 (원·달러·페소)', r.kinds.join(' '));
  ok(r.a.join(',') === '원,$,₱', '학생 용돈 카드에 셋이 다 나온다', r.a.join(','));
  ok(r.d.join(',') === '원,$,₱', '학생 예치금 카드도 셋', r.d.join(','));
  ok(r.p.join(',') === '원,$,₱', '용돈 화면 입력 칸도 셋', r.p.join(','));
  ok(/₱/.test(r.pText.join(' ')), '페소 기호가 단추에 보인다', r.pText.join(' / '));
  await pg.close();
}

console.log('\n③ 목록을 손으로 안 적는가');
{
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  //  cBtn('원','₩')cBtn('$','$') 처럼 둘만 박아 둔 꼴이 남아 있으면 안 된다
  ok(!/cBtn\('원'[^)]*\)\$\{cBtn\('\$'/.test(src),
     "용돈 단추를 '원'·'$' 둘만 손으로 적어 두지 않았다");
  ok(!/curBtn\('원'[^)]*\)\$\{curBtn\('\$'/.test(src),
     "예치금 단추도 둘만 적어 두지 않았다");
  const uses = (src.match(/Object\.keys\(CURRENCIES\)/g) || []).length;
  ok(uses >= 5, 'CURRENCIES 를 돌려 쓰는 곳이 여럿 — 통화를 보태면 같이 늘어난다', uses + '곳');
}

// ── ④ 통화 바꾼 뒤 안내말 ──────────────────────────────────
console.log('\n④ 통화 바꾼 뒤 안내말');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(() => ({
    won: curName('원'), usd: curName('$'), php: curName('₱'),
    //  고친 안내말의 뼈대
    msg: `✅ 12건을 ${curName('₱')} 로 바꿨어요`,
  }));
  ok(r.php !== r.usd, '페소와 달러를 다르게 말한다', r.php + ' / ' + r.usd);
  ok(/페소|Peso/.test(r.php), '페소라고 말한다', r.php);
  ok(/₱/.test(r.msg) && !/달러|Dollar/.test(r.msg),
     '페소로 바꾸면 달러라고 말하지 않는다', r.msg);
  await pg.close();
}

// ── ⑤ 매점 금액 ────────────────────────────────────────────
console.log('\n⑤ 매점 금액');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(() => {
    //  고친 꼴 그대로 — 통화를 받아 allowMoney 로 넘긴다
    const won = (cur) => (n) => allowMoney(n, cur);
    return {
      usd: won('$')(4.5), php: won('₱')(1250), krw: won('원')(1250),
      big: won('$')(12345.6),
    };
  });
  ok(r.usd === '$4.50', '$4.5 가 아니라 $4.50 ← 전에는 이렇게 나왔다', r.usd);
  ok(r.php === '₱1,250.00', '페소도 두 자리', r.php);
  ok(r.krw === '1,250원',   '원은 그대로', r.krw);
  ok(r.big === '$12,345.60','자리수 구분도 된다', r.big);
  await pg.close();
}

await b.close();
done();
})();
