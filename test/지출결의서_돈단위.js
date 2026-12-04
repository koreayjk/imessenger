//  💱 전자결의서 금액 — 원·달러·페소
//
//  선교사님: 「지출결의서가 한화 원밖에 안된다는데 체크해줘.
//             달러나 패소로도 바뀌는지. 안되어있으면 바꿔줘」
//
//  재 보니 정말 그랬습니다 —
//    const apprWon = n => (Number(n)||0).toLocaleString('ko-KR') + '원';
//  '원' 이 박혀 있어서, 미국·필리핀 공동체가 달러·페소를 적어도 화면과
//  인쇄물에 「1,250원」 으로 나왔습니다. 결재하는 분이 보고 판단하는 값이라
//  단위가 틀리면 결재가 틀립니다.
//
//  앱에는 이미 돈 단위 체계가 있었습니다 — CURRENCIES(원 ₩ · 달러 $ ·
//  페소 ₱) · allowMoney() · 관리 ▸ 공동체 설정의 COMM_CUR. 용돈·매점·차량은
//  그걸 쓰는데 전자결재만 안 쓰고 있었습니다. 새로 만들지 않고 붙였습니다.
//
//  ⚠️ 돈 단위는 **문서마다** form_data._cur 에 같이 저장합니다. 공동체 설정만
//     보면, 공동체가 나중에 단위를 바꿀 때 지나간 지출결의서의 액수가 통째로
//     달라집니다. 지나간 서류의 숫자가 오늘 설정 때문에 변하면 안 됩니다.
//
//  재는 것:
//   ① apprMoney 가 통화마다 맞게 찍는다 (소수점·기호 자리·마이너스)
//   ② apprCur — 옛 문서(_cur 없음)와 모르는 값은 원으로 본다
//   ③ 작성 화면이 공동체 돈 단위로 시작하고, 돈 단위 고르는 칸이 있다
//   ④ 달러로 바꾸면 합계와 금액칸 입력 단위(step)가 같이 바뀐다
//   ⑤ 올릴 때 form_data._cur 에 담긴다
//   ⑥ 읽기 화면은 **문서에 적힌 단위**로 보여준다 (공동체 설정이 달라도)
//   ⑦ 인쇄물 — 원이면 「일금 …원정」, 달러·페소면 원정을 안 붙인다
//   ⑧ 코드에 '원' 이 박힌 함수가 안 남아 있다
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

(async () => {
const b = await launch();

// ── ⑧ 코드에 흔적 (파일만 봐도 되는 것) ────────────────────
console.log('\n⑧ 박아 둔 원이 안 남았나');
{
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  ok(!/apprWon/.test(src), "apprWon 이 없다 ('원' 이 박혀 있던 함수)");
  ok(/function apprCur\(fd\)/.test(src),      '문서의 돈 단위를 읽는 apprCur 이 있다');
  ok(/function apprDraftCur\(\)/.test(src),   '작성 중 돈 단위를 읽는 apprDraftCur 이 있다');
  ok(/const apprMoney = \(v, cur\) => allowMoney/.test(src),
     '금액 찍기를 이미 있던 allowMoney 에 붙였다 (새로 만들지 않았다)');
  ok(/_cur: apprDraftCur\(\)/.test(src),      '올릴 때 문서에 단위를 남긴다');
}

// ── ① 통화마다 찍히는 모양 ──────────────────────────────────
console.log('\n① 금액 찍기');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(() => ({
    won:  apprMoney(1250, '원'),
    usd:  apprMoney(1250, '$'),
    php:  apprMoney(1250, '₱'),
    //  ⚠️ 돈은 $4.5 보다 $4.50 이 맞다
    cent: apprMoney(4.5, '$'),
    //  마이너스는 기호 앞에 (전에 '$-4.5' 로 나온 적이 있다)
    neg:  apprMoney(-12.5, '$'),
    zero: apprMoney(0, '$'),
    //  모르는 값·빈 값은 원
    bad:  apprMoney(1250, 'XYZ'),
    none: apprMoney(1250),
  }));
  ok(r.won  === '1,250원', '원은 숫자 뒤에 원', r.won);
  ok(r.usd  === '$1,250.00', '달러는 앞에 $ · 소수 둘째까지', r.usd);
  ok(r.php  === '₱1,250.00', '페소는 앞에 ₱', r.php);
  ok(r.cent === '$4.50',  '$4.5 가 아니라 $4.50', r.cent);
  ok(r.neg  === '-$12.50','마이너스는 기호 앞에', r.neg);
  ok(r.zero === '$0.00',  '0 도 통화 모양으로', r.zero);
  ok(r.bad  === '1,250원','모르는 단위는 원으로 본다', r.bad);
  ok(r.none === '1,250원','안 적어도 원으로 본다', r.none);
  await pg.close();
}

// ── ② 옛 문서 ───────────────────────────────────────────────
console.log('\n② 옛 문서와 이상한 값');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(() => ({
    old:  apprCur({ _items:[] }),      // 단위가 없던 시절 문서
    nul:  apprCur(null),
    bad:  apprCur({ _cur:'유로' }),
    usd:  apprCur({ _cur:'$' }),
    php:  apprCur({ _cur:'₱' }),
  }));
  ok(r.old === '원', '옛 문서는 원 (그때는 원밖에 없었다)', r.old);
  ok(r.nul === '원', '문서가 없어도 안 터진다', r.nul);
  ok(r.bad === '원', '모르는 단위는 원', r.bad);
  ok(r.usd === '$' && r.php === '₱', '적힌 단위는 그대로 쓴다', r.usd + ' ' + r.php);
  await pg.close();
}

// ── ③④ 작성 화면 ───────────────────────────────────────────
console.log('\n③ 작성 화면이 공동체 단위로 시작한다');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    //  이 공동체는 달러를 쓴다 (관리 ▸ 공동체 설정)
    COMM_CUR = '$';
    startApprCompose('builtin:expense', true);
    await new Promise(r => setTimeout(r, 300));
    const box = document.getElementById('appr-items');
    apprDraft.items = [{ name:'프린터 토너', purpose:'사무', amount:'125.5' }];
    box.innerHTML = apprItemsHtml();
    const amt = [...box.querySelectorAll('input')].find(i => i.type === 'number');
    return {
      cur: apprDraft.cur,
      sum: (document.getElementById('appr-sum')||{}).textContent,
      hasPick: /돈 단위|Currency/.test(box.innerText),
      btns: [...box.querySelectorAll('button[onclick^="apprSetCur"]')].map(x => x.textContent.trim()),
      step: amt ? amt.getAttribute('step') : '(금액칸 없음)',
    };
  });
  ok(r.cur === '$', '공동체가 달러면 달러로 시작한다', r.cur);
  ok(r.sum === '$125.50', '합계가 달러로 나온다', r.sum);
  ok(r.hasPick, '돈 단위 고르는 칸이 있다');
  ok(r.btns.length === 3, '원·달러·페소 셋 다 고를 수 있다', r.btns.join(' / '));
  ok(/₩/.test(r.btns.join('')) && /\$/.test(r.btns.join('')) && /₱/.test(r.btns.join('')),
     '세 기호가 다 보인다', r.btns.join(' / '));
  ok(r.step === '0.01', '달러 금액칸은 0.01 단위 ← 안 주면 12.50 을 잘못된 값으로 본다', r.step);
  await pg.close();
}

console.log('\n④ 단위를 바꾸면 같이 바뀐다');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    COMM_CUR = '원';
    startApprCompose('builtin:expense', true);
    await new Promise(r => setTimeout(r, 300));
    const box = document.getElementById('appr-items');
    apprDraft.items = [{ name:'토너', amount:'1250' }];
    box.innerHTML = apprItemsHtml();
    const stepOf = () => {
      const i = [...document.getElementById('appr-items').querySelectorAll('input')].find(x => x.type === 'number');
      return i ? i.getAttribute('step') : '';
    };
    const won = { sum: document.getElementById('appr-sum').textContent, step: stepOf() };
    apprSetCur('$');
    const usd = { sum: document.getElementById('appr-sum').textContent, step: stepOf(), cur: apprDraft.cur };
    apprSetCur('₱');
    const php = { sum: document.getElementById('appr-sum').textContent, step: stepOf() };
    apprSetCur('없는단위');
    return { won, usd, php, afterBad: apprDraft.cur, rows: apprDraft.items.length };
  });
  ok(r.won.sum === '1,250원' && r.won.step === '100', '원일 때 1,250원 · 100 단위',
     r.won.sum + ' / ' + r.won.step);
  ok(r.usd.sum === '$1,250.00', '달러로 바꾸면 합계도 달러', r.usd.sum);
  ok(r.usd.step === '0.01', '입력 단위도 달러로 바뀐다', r.usd.step);
  ok(r.php.sum === '₱1,250.00' && r.php.step === '1', '페소도 된다', r.php.sum + ' / ' + r.php.step);
  ok(r.afterBad === '₱', '모르는 단위를 넣으면 안 바꾼다', r.afterBad);
  ok(r.rows === 1, '단위를 바꿔도 적어 둔 내역은 그대로 남는다', r.rows);
  await pg.close();
}

// ── ⑤ 올릴 때 문서에 담긴다 ─────────────────────────────────
console.log('\n⑤ 올릴 때');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    COMM_CUR = '₱';
    startApprCompose('builtin:expense', true);
    await new Promise(r => setTimeout(r, 300));
    apprDraft.items = [{ name:'쌀', amount:'1500' }];
    apprDraft.line  = [{ approver_id:'me', approver_name:'김선생', status:'pending' }];
    document.getElementById('appr-title').value = '마닐라 식자재';
    await submitApprDoc();
    await new Promise(r => setTimeout(r, 400));
    const ins = (window.__ins || []).filter(x => x.t === 'approval_docs');
    const row = ins.length ? (ins[0].rows ? ins[0].rows[0] : ins[0].vals) : null;
    return { cur: row && row.form_data && row.form_data._cur,
             amount: row && row.form_data && row.form_data._items[0].amount };
  });
  ok(r.cur === '₱', '문서에 ₱ 가 적혀서 올라간다', r.cur);
  ok(String(r.amount) === '1500', '액수는 숫자 그대로 저장된다 (환율 안 건드린다)', r.amount);
  await pg.close();
}

// ── ⑥ 읽기 화면은 문서에 적힌 단위로 ───────────────────────
console.log('\n⑥ 읽을 때 — 공동체 설정이 바뀌어도');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(() => {
    const meta = { enabled:true, sumKey:'amount', sumLabel:'지출 금액 합계',
                   columns:[{key:'name',label:'내용',type:'text'},{key:'amount',label:'금액',type:'number'}] };
    const mk = (cur) => ({ _fields:[], _itemsMeta:meta, _cur:cur,
                           _items:[{name:'토너',amount:'1000'},{name:'용지',amount:'250.5'}] });
    //  공동체는 지금 원을 쓰는 중인데, 문서는 달러로 적힌 것
    COMM_CUR = '원';
    const d = document.createElement('div');
    d.innerHTML = apprFormReadHtml(mk('$'));
    const usd = d.innerText;
    const d2 = document.createElement('div');
    d2.innerHTML = apprFormReadHtml(mk('₱'));
    const php = d2.innerText;
    //  단위가 안 적힌 옛 문서 — 공동체가 지금 달러를 쓰더라도 원으로
    COMM_CUR = '$';
    const old = mk(undefined); delete old._cur;
    const d3 = document.createElement('div');
    d3.innerHTML = apprFormReadHtml(old);
    return { usd, php, old: d3.innerText };
  });
  ok(/\$1,000\.00/.test(r.usd), '달러 문서는 공동체가 원이어도 달러로 보인다', r.usd.replace(/\s+/g,' ').slice(0,70));
  ok(/\$1,250\.50/.test(r.usd), '합계도 달러로 더해진다 (1000 + 250.5)', r.usd.replace(/\s+/g,' ').slice(0,90));
  ok(!/원/.test(r.usd.replace(/[가-힣]*금액[가-힣]*/g,'')) || !/[0-9]원/.test(r.usd),
     '달러 문서에 「원」 이 안 붙는다', r.usd.replace(/\s+/g,' ').slice(0,90));
  ok(/₱1,250\.50/.test(r.php), '페소 문서도 마찬가지', r.php.replace(/\s+/g,' ').slice(0,70));
  ok(/1,250원|1,250\.5원/.test(r.old) || /1,251원|1,250원/.test(r.old),
     '단위 없는 옛 문서는 공동체가 달러여도 원으로 보인다', r.old.replace(/\s+/g,' ').slice(0,90));
  await pg.close();
}

// ── ⑦ 인쇄물 ───────────────────────────────────────────────
console.log('\n⑦ 인쇄 / PDF');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const meta = { enabled:true, sumKey:'amount', sumLabel:'지출 금액 합계',
                   columns:[{key:'name',label:'내용',type:'text'},{key:'amount',label:'금액',type:'number'}] };
    const doc = (cur) => ({ id:'d-'+String(cur), community_id:'c1', title:'지출', template_name:'지출결의서',
      submitter_id:'me', submitter_name:'김선생', status:'approved', current_step:1, line:[],
      created_at:'2026-12-04T00:00:00Z',
      form_data:{ _fields:[], _src:'builtin:expense', _itemsMeta:meta, _cur:cur,
                  _items:[{name:'토너',amount:'1250'}] } });
    const old = doc(undefined); old.id = 'd-old'; delete old.form_data._cur;
    window.__DB.approval_docs = [doc('원'), doc('$'), doc('₱'), old];
    window.__DB.approval_notes = [];
    //  인쇄 창을 띄우지 않고 글만 받아 둔다
    const got = {};
    let key = '';
    window.openPrintDoc = (o) => { got[key] = o.body; return null; };
    const grab = async (id, k) => { key = k; printApprDoc(id); await new Promise(r=>setTimeout(r,400)); };
    await grab('d-원', 'won'); await grab('d-$', 'usd');
    await grab('d-₱', 'php'); await grab('d-old', 'old');
    const strip = (h) => { const d=document.createElement('div'); d.innerHTML=h||''; return d.innerText.replace(/\s+/g,' '); };
    return { won: strip(got.won), usd: strip(got.usd), php: strip(got.php), old: strip(got.old) };
  });
  ok(/일금/.test(r.won) && /원정/.test(r.won), '원 문서에는 「일금 …원정」 이 그대로 있다',
     (r.won.match(/일금[^(]*\(([^)]*)\)/) || [r.won.slice(0,60)])[0]);
  ok(/일천이백오십/.test(r.won), '한글 금액도 그대로', r.won.slice(0, 80));
  ok(/\$1,250\.00/.test(r.usd), '달러 문서는 $1,250.00', r.usd.slice(0, 80));
  ok(!/원정/.test(r.usd), "달러 문서에 「원정」 을 안 붙인다 ← 붙으면 금액이 틀린 서류가 된다",
     (r.usd.match(/.{0,40}원정.{0,20}/) || ['(없음 ✔)'])[0]);
  ok(!/일금/.test(r.usd), '달러 문서에 「일금」 도 안 쓴다');
  ok(/₱1,250\.00/.test(r.php) && !/원정/.test(r.php), '페소도 마찬가지', r.php.slice(0, 60));
  ok(/원정/.test(r.old), '단위 없는 옛 문서는 전과 똑같이 원정으로 나온다', r.old.slice(0, 60));
  await pg.close();
}

await b.close();
done();
})();
