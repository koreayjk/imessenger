//  🧾 용돈 사용내역서 / 예치금 거래내역서 — 인쇄물 양식
//
//  선교사님: 「용돈 pdf 양식이 좀 멋이 없네 프로페셔널하게 만들어줘」
//  나온 PDF(Grace_이보금 · 2026-11-11 ~ 12-05)를 보고 고쳤습니다.
//
//  ⚠️ 가장 중요한 것은 **숫자가 안 틀어지는 것**입니다. 모양을 고치다가
//     합계나 잔액이 달라지면 서류로서 못 씁니다. 그래서 ① 을 먼저 잽니다.
//     올려 주신 PDF 의 실제 값 — 수입 $660.00 · 지출 $589.75 · 잔액 $70.25.
//
//  고친 것:
//   ⚠️ 머리글이 **비어 있었습니다** (파란 줄만, 기관 이름 없음). 재정 화면이
//      기관 정보를 안 읽어서였습니다. 이제 먼저 읽습니다.
//   ⚠️ 그런데 읽느라 기다리면 창이 **팝업으로 막힙니다.** 그래서 창을 먼저
//      열고 기다립니다 (증명서가 하는 방식).
//   · 둥근 파스텔 칸 네 개 → 선이 있는 요약표
//   · 제목 밑 작은 글씨 → 머리 정보표 (성명·학년·기간·통화·발급기관)
//   · 「기타 · 자연사박물관」 한 칸 → 분류 / 내용 두 칸
//   · 한글이 단어 가운데서 잘리던 것 → keep-all
//   · 잔액 마이너스를 빨갛게 · 빈 금액 칸에 대시 · 자릿수 정렬
//   · 끝에 확인란
//
//  재는 것:
//   ① 숫자가 그대로다 (합계·잔액·이월) ← 모양보다 이게 먼저다
//   ② 머리글에 기관 이름이 들어간다
//   ③ 머리 정보표
//   ④ 분류와 내용이 두 칸이다
//   ⑤ 마이너스 잔액이 빨갛다 · 빈 칸에 대시
//   ⑥ 요약이 표다 (둥근 칸이 아니다)
//   ⑦ 확인란이 있다
//   ⑧ 창을 기다리기 전에 연다 (팝업 차단)
//   ⑨ 통화가 둘이면 따로 묶는다
//   ⑩ 예치금은 입금/출금으로 적힌다
const { launch, openApp, ok, done } = require('./_harness');

//  올려 주신 PDF 와 같은 자료
const E = (date, type, category, memo, amount, cur) =>
  ({ id: date + memo + (cur||'$'), member_id:'stu1', community_id:'c1', date, type, category, memo,
     amount, currency: cur || '$', created_at: date + 'T00:00:00Z' });
const ROWS = [
  E('2026-11-11','expense','기타','자연사박물관',5),
  E('2026-11-11','expense','취미/여가','조지부시 박물관 입장료',5),
  E('2026-11-12','income','용돈','입금',400),
  E('2026-11-12','expense','외식','A&M 점심',13.53),
  E('2026-11-12','expense','간식/군것질','snack shopping',4.62),
  E('2026-11-14','expense','기타','휴스턴 NASA + 차량, 버키스10, 저녁20',75),
  E('2026-11-14','expense','취미/여가','나사 기념품',29.20),
  E('2026-11-15','expense','헌금','주일헌금',2),
  E('2026-11-16','expense','간식/군것질','Barns and Noble - Cheesecake Oreo',7.31),
  E('2026-11-19','expense','매점','메로나, 뿌셔뿌셔',3),
  E('2026-11-21','expense','취미/여가','샌안토니오 관광',141.20),
  E('2026-11-21','expense','취미/여가','씨월드 기념품',18.39),
  E('2026-11-22','expense','간식/군것질','snack shopping',9.91),
  E('2026-11-23','expense','외식','떡볶이,김밥 저녁',11.36),
  E('2026-11-23','expense','외식','오스틴 인앤아웃 점심',9.35),
  E('2026-11-23','expense','간식/군것질','오스틴 캔디샵',3.09),
  E('2026-11-23','expense','취미/여가','Austin Capitol 기념품',9.75),
  E('2026-11-27','income','용돈','용돈',260),
  E('2026-11-28','expense','취미/여가','풋볼관람',170),
  E('2026-11-29','expense','매점','돈코츠 라멘',1.50),
  E('2026-11-30','expense','매점','메로나, 뿌셔뿌셔',3),
  E('2026-12-01','expense','매점','메로나, 뿌셔뿌셔',3),
  E('2026-12-03','expense','취미/여가','산타윈더랜드37.89 + 군것질 9.25',47.14),
  E('2026-12-04','expense','취미/여가','뮤지컬',14.40),
  E('2026-12-04','expense','간식/군것질','음료수',3),
];

//  내역서를 한 장 뽑아 그 HTML 을 돌려준다 (창은 안 띄운다)
const MAKE = `async (arg) => {
  const { rows, kind, from, to, orgs } = arg;
  orgSeals = arg.seals || [];
  loadOrgSeals = async () => { orgSeals = arg.lateSeals || orgSeals; };
  ME.name = '김선생';
  schoolStudents = [{ id:'stu1', name:'Grace_이보금', grade:'G10 (고1)', community_id:'c1' }];
  finKind = kind; finAll = rows;
  tcsOrgs = orgs; tcsSelectedOrgId = orgs.length ? orgs[0].id : '';
  let opts = null, passedWin = undefined, openedBeforeWait = null;
  //  ⑧ 창을 '기다리기 전에' 여는지 — window.open 이 불린 시점을 적어 둔다
  let orgsLoaded = false;
  //  ⚠️ 재정 화면에서는 tcsOrgs 가 **비어 있습니다.** 그래서 전에 머리글이
  //     빈 파란 줄로 나갔습니다. arg.orgs 를 미리 채워 두면 고친 길을 안
  //     지나가서, 되돌려도 ❌ 가 안 납니다 (실제로 그랬습니다).
  //     lateOrgs 를 주면 '불러와야 채워지는' 진짜 상황으로 잽니다.
  if (arg.lateOrgs) { tcsOrgs = []; tcsSelectedOrgId = ''; }
  loadRecordOrgs = async () => {
    orgsLoaded = true;
    if (arg.lateOrgs) { tcsOrgs = arg.lateOrgs; tcsSelectedOrgId = arg.lateOrgs[0].id; }
  };
  const realOpen = window.open;
  window.open = () => { openedBeforeWait = !orgsLoaded; return { closed:false }; };
  window.openPrintDoc = (o, w) => { opts = o; passedWin = w; return null; };
  await finStatementPdf('stu1', from, to);
  window.open = realOpen;
  return { html: buildPrintDoc(opts), opts, openedBeforeWait, gotWin: !!passedWin };
}`;

(async () => {
const b = await launch();
const pg = await openApp(b, { as:'teacher' });
const ORG = [{ id:'o1', name:'아임홈스쿨러 미니스트리', logo_url:'', sort:0 }];

const run = (arg) => pg.evaluate(eval('(' + MAKE + ')'), arg);
const textOf = (html) => pg.evaluate((h) => {
  const d = document.createElement('div'); d.innerHTML = h;
  return d.innerText.replace(/\s+/g, ' ');
}, html);

// ── ① 숫자 ────────────────────────────────────────────────
console.log('\n① 숫자가 그대로인가 ← 모양보다 이게 먼저다');
const main = await run({ rows: ROWS, kind:'allowance', from:'2026-11-11', to:'2026-12-05', orgs: ORG });
{
  const txt = await textOf(main.html);
  ok(/\$660\.00/.test(txt), '기간 수입 $660.00', (txt.match(/.{0,18}660.{0,8}/)||[])[0]);
  ok(/\$589\.75/.test(txt), '기간 지출 $589.75');
  ok(/\$70\.25/.test(txt),  '기간 말 남은 금액 $70.25');
  ok(/이월 잔액 \(기간 시작 전\) \$0\.00/.test(txt), '이월 잔액 $0.00');
  //  중간 잔액도 한두 개 — 누적이 어긋나면 여기서 걸린다
  ok(/\$390\.00/.test(txt), '첫 입금 뒤 잔액 $390.00');
  ok(/\$114\.14/.test(txt), '샌안토니오 뒤 잔액 $114.14');
  ok(/-\$5\.00/.test(txt) && /-\$10\.00/.test(txt), '첫 이틀 마이너스 잔액도 그대로');
  //  줄 수 — 빠뜨린 것 없이 다 찍히나
  const n = await pg.evaluate((h) => { const d=document.createElement('div'); d.innerHTML=h;
    return d.querySelectorAll('.fs-led tbody tr').length; }, main.html);
  ok(n === ROWS.length + 2, `장부에 ${ROWS.length}줄 + 이월 + 합계 = ${ROWS.length+2}줄`, n);
}

// ── ②③ 머리 ──────────────────────────────────────────────
console.log('\n② 머리글 — 전에는 비어 있었다');
{
  const txt = await textOf(main.html);
  ok(/아임홈스쿨러 미니스트리/.test(txt), '기관 이름이 들어간다', txt.slice(0, 50));
  //  ⚠️ 진짜 상황 — 재정 화면은 기관 정보를 안 읽은 채로 들어옵니다.
  //     불러오지 않으면 머리글이 빈 파란 줄입니다.
  const late = await run({ rows: ROWS, kind:'allowance', from:'2026-11-11', to:'2026-12-05',
                           orgs: [], lateOrgs: ORG });
  const lateTxt = await textOf(late.html);
  ok(/아임홈스쿨러 미니스트리/.test(lateTxt),
     '기관 정보가 아직 없으면 **불러와서** 찍는다 ← 이게 비어 있던 버그',
     lateTxt.slice(0, 60));
  const noOrg = await run({ rows: ROWS, kind:'allowance', from:'2026-11-11', to:'2026-12-05', orgs: [] });
  ok(!/undefined|null/.test(await textOf(noOrg.html)), '기관이 아예 없어도 undefined 가 안 샌다');

  console.log('\n③ 머리 정보표');
  ['성 명','Grace_이보금','학 년','G10 (고1)','기 간','2026-11-11 ~ 2026-12-05','통 화','달러','발급 기관']
    .forEach(v => ok(txt.includes(v), `「${v}」 가 적힌다`));
}

// ── ④⑤⑥⑦ 표 모양 ────────────────────────────────────────
console.log('\n④ 분류와 내용이 두 칸');
{
  const r = await pg.evaluate((h) => {
    const d = document.createElement('div'); d.innerHTML = h;
    const ths = [...d.querySelectorAll('.fs-led thead th')].map(x => x.textContent.trim());
    const first = d.querySelector('.fs-led tbody tr:nth-child(2)');   // 이월 다음 줄
    const tds = first ? [...first.querySelectorAll('td')].map(x => x.textContent.trim()) : [];
    return { ths, tds,
      minus: [...d.querySelectorAll('.fs-led .minus')].map(x => x.textContent.trim()),
      dashes: d.querySelectorAll('.fs-led .zero').length,
      sumIsTable: !!d.querySelector('table.fs-sum'),
      roundCards: /border-radius:2mm/.test(h),
      sign: !!d.querySelector('.fs-sign'),
      signText: (d.querySelector('.fs-sign') || {}).textContent || '',
      keepAll: /word-break: keep-all/.test(h),
      tabular: /tabular-nums/.test(h),
    };
  }, main.html);
  ok(r.ths.join(',') === '날짜,구분,분류,내용,수입,지출,잔액', '칸이 일곱 개', r.ths.join(','));
  ok(r.tds[2] === '기타' && r.tds[3] === '자연사박물관',
     "분류와 내용이 갈렸다 ← 전에는 '기타 · 자연사박물관' 한 칸",
     r.tds.join(' | '));

  console.log('\n⑤ 마이너스 · 빈 칸');
  ok(r.minus.includes('-$5.00'), '마이너스 잔액에 빨강 표시가 붙는다', r.minus.join(' '));
  ok(r.dashes > 20, '빈 금액 칸마다 대시가 들어간다', r.dashes + '개');
  ok(r.keepAll, '한글이 단어 가운데서 안 잘린다 (keep-all)');
  ok(r.tabular, '숫자 자릿수가 맞는다 (tabular-nums)');

  console.log('\n⑥ 요약 — 둥근 칸이 아니라 표');
  ok(r.sumIsTable, '요약이 표다');
  ok(!r.roundCards, '둥근 파스텔 칸이 안 남아 있다');

  console.log('\n⑦ 확인란');
  ok(r.sign, '확인란이 있다');
  ok(/장부와 일치함을 확인/.test(r.signText), '확인 문구가 적힌다');
  ok(/김선생/.test(r.signText), '담당자 이름이 들어간다', r.signText.replace(/\s+/g,' ').slice(0,40));
  ok(/아임홈스쿨러 미니스트리/.test(r.signText), '발급 기관도 적힌다');
}

// ── ⑦-2 기관 직인 ────────────────────────────────────────
console.log('\n⑦-2 기관 직인 (관리 ▸ 공동체 설정 ▸ 직인)');
{
  const SEAL = 'data:image/svg+xml;base64,PHN2Zy8+';
  const check = (res) => pg.evaluate((h) => {
    const d = document.createElement('div'); d.innerHTML = h;
    const img = d.querySelector('.fs-sign .fs-seal');
    const txt = d.querySelector('.fs-sign');
    return { img: img ? img.getAttribute('src') : '',
             circle: !!d.querySelector('.fs-sign .pseal'),
             //  td 에 직접 flex 를 주면 테두리가 어긋난다 — 안쪽을 감쌌는지
             wrapped: !!d.querySelector('.fs-sign td.org .row'),
             nm: !!d.querySelector('.fs-sign td.org .nm'),
             text: txt ? txt.textContent.replace(/\s+/g,' ') : '' };
  }, res.html);

  //  도장을 올려 둔 공동체
  const withSeal = await run({ rows: ROWS, kind:'allowance', from:'2026-11-11', to:'2026-12-05',
                               orgs: ORG, seals: [{ id:'s1', name:'대표자 직인', image_url: SEAL }] });
  const a = await check(withSeal);
  ok(a.img === SEAL, '올려 둔 도장 그림이 찍힌다', a.img.slice(0, 40));
  ok(!a.circle, '도장이 있으면 빨간 「인」 동그라미는 안 쓴다');
  ok(a.wrapped && a.nm, '도장 줄을 안쪽 칸으로 감쌌다 ← td 에 flex 를 주면 테두리가 어긋난다');

  //  아직 안 올린 공동체 — 칸이 비면 서류가 덜 된 것처럼 보인다
  const b2 = await check(main);
  ok(!b2.img, '도장이 없으면 그림이 없다');
  ok(b2.circle, '대신 빨간 「인」 동그라미가 온다 ← 칸을 비워 두지 않는다');

  //  ⚠️ 진짜 상황 — 재정 화면은 직인도 안 읽은 채로 들어옵니다
  const late = await run({ rows: ROWS, kind:'allowance', from:'2026-11-11', to:'2026-12-05',
                           orgs: ORG, seals: [],
                           lateSeals: [{ id:'s1', name:'대표자 직인', image_url: SEAL }] });
  const c = await check(late);
  ok(c.img === SEAL, '직인이 아직 없으면 **불러와서** 찍는다 (기관 이름과 같은 길)', c.img.slice(0, 40));
}

// ── ⑧ 팝업 차단 ──────────────────────────────────────────
console.log('\n⑧ 창을 기다리기 전에 여는가');
{
  ok(main.openedBeforeWait === true,
     '기관 정보를 받아오기 **전에** 창을 연다 ← 기다린 뒤 열면 팝업으로 막힌다',
     String(main.openedBeforeWait));
  ok(main.gotWin, '그 창을 인쇄 함수에 넘긴다');
}

// ── ⑨⑩ ───────────────────────────────────────────────────
console.log('\n⑨ 통화가 둘이면');
{
  const two = await run({ rows: ROWS.concat([E('2026-11-20','expense','매점','라면',1500,'원')]),
                          kind:'allowance', from:'2026-11-11', to:'2026-12-05', orgs: ORG });
  const r = await pg.evaluate((h) => { const d=document.createElement('div'); d.innerHTML=h;
    return { heads: [...d.querySelectorAll('.fs-cur')].map(x=>x.textContent.trim()),
             leds: d.querySelectorAll('table.fs-led').length }; }, two.html);
  ok(r.leds === 2, '통화마다 장부를 따로 낸다', r.leds + '개');
  ok(r.heads.length === 2, '묶음마다 통화 이름을 적는다', r.heads.join(' / '));
  const txt = await textOf(two.html);
  ok(/1,500원/.test(txt) && /\$660\.00/.test(txt), '섞지 않고 각자 통화로 적는다');
}

console.log('\n⑩ 예치금');
{
  const dep = await run({ rows:[
      { id:'d1', member_id:'stu1', community_id:'c1', date:'2026-11-12', type:'in',  amount:100, currency:'$', memo:'입금', created_at:'2026-11-12T00:00:00Z' },
      { id:'d2', member_id:'stu1', community_id:'c1', date:'2026-11-20', type:'out', amount:30,  currency:'$', memo:'출금', created_at:'2026-11-20T00:00:00Z' },
    ], kind:'deposit', from:'2026-11-01', to:'2026-11-30', orgs: ORG });
  const txt = await textOf(dep.html);
  ok(/예치금 거래내역서/.test(txt), '제목이 예치금 거래내역서', txt.slice(0, 60));
  ok(/입금/.test(txt) && /출금/.test(txt), '수입·지출이 아니라 입금·출금');
  ok(/\$70\.00/.test(txt), '잔액 $70.00 (100 − 30)');
  await pg.close();
}

await b.close();
done();
})();
