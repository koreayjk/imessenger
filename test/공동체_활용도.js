//  📊 공동체 활용도 — 관리 ▸ 공동체 목록의 상태 딱지
//
//  선교사님: 「각 공동체가 얼마나 TCS를 잘 활용하고 있는지 한눈에」
//
//  ⚠️ 점수 하나로 줄이면 거꾸로 읽힙니다. 운영 자료로 재 본 실제 값 —
//       · 아크      96건 중 94건이 채팅(98%) → 카톡 대용으로만 씀
//       · 프로토스  308건 중 채팅 9건(3%)     → 기록만 씀
//     건수는 비슷한데 상태가 전혀 다릅니다. 그래서 딱지로 가릅니다.
//
//  ⚠️ 「손댄 사람」 은 그 공동체의 **승인된** 멤버만 셉니다.
//     · 전체 공동체 소통창 탓에 남의 공동체 사람이 섞이면 IM USA 가 111%
//     · 분모만 승인자로 세면 탈퇴·대기 멤버 탓에 더초즌이 111%
//     둘 다 실제로 나왔던 값입니다. 서버 함수에서 양쪽을 맞췄습니다.
//
//  재는 것:
//   ① 다섯 상태가 규칙대로 갈린다
//   ② 실제 운영 자료 모양으로 넣으면 아크=채팅만, 프로토스=일부만 이 된다
//   ③ 딱지가 카드에 붙고, 설명(title)에 숫자가 들어간다
//   ④ 한 줄 요약에 참여율·기능수·채팅%·마지막날이 나온다
//   ⑤ 함수가 없는 서버에서도 목록이 그대로 나온다 (딱지만 안 보임)
const { launch, openApp, ok, done } = require('./_harness');

const U = (o) => Object.assign(
  { members:10, actors:5, acts:100, chat:10, feats:5, ever:true, last_at:'2026-12-01T00:00:00Z' }, o);

(async () => {
const b = await launch();

// ── ① 상태 가르기 ───────────────────────────────────────────
console.log('\n① 다섯 상태');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate((u) => ({
    never: useStateOf(Object.assign({}, u, { ever:false, acts:0 })),
    stop:  useStateOf(Object.assign({}, u, { ever:true, acts:0 })),
    //  채팅 98%, 다른 기능 2가지 — 아크 모양
    chat:  useStateOf(Object.assign({}, u, { acts:96, chat:94, feats:2 })),
    //  기능 5가지 + 참여율 50%
    good:  useStateOf(Object.assign({}, u, { members:10, actors:5, feats:5 })),
    //  기능은 많은데 한 사람만 쓴다 → 잘 돌아간다고 하면 안 된다
    alone: useStateOf(Object.assign({}, u, { members:13, actors:1, feats:5 })),
    //  사람은 많이 쓰는데 기능이 하나뿐
    thin:  useStateOf(Object.assign({}, u, { members:10, actors:9, feats:1, chat:0 })),
    none:  useStateOf(null),
  }), U({}));
  ok(r.never === 'never', '한 번도 안 썼으면 ⚪ 시작 안 함', r.never);
  ok(r.stop  === 'stop',  '쓰다가 30일 조용하면 🔴 멈춤', r.stop);
  ok(r.chat  === 'chat',  '채팅 98%·기능 2가지면 🟠 채팅만', r.chat);
  ok(r.good  === 'good',  '기능 5가지·참여율 50%면 🟢 잘 돌아감', r.good);
  ok(r.alone === 'part',  '한 사람만 쓰면 🟢 가 아니다 ← 도입이 아니라 입력 대행', r.alone);
  ok(r.thin  === 'part',  '기능이 하나뿐이면 🟡 일부만', r.thin);
  ok(r.none  === null,    '숫자가 없으면 딱지도 없다', String(r.none));
  await pg.close();
}

// ── ② 실제 운영 자료 모양으로 ───────────────────────────────
console.log('\n② 진짜 숫자로 재보기');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(() => ({
    //  아크: 4명·3명 손댐·96건·채팅 94·기능 2
    ark:   useStateOf({ members:4,  actors:3,  acts:96,  chat:94, feats:2, ever:true, last_at:'2026-11-11' }),
    //  프로토스: 23명·12명·308건·채팅 9·기능 4
    proto: useStateOf({ members:23, actors:12, acts:308, chat:9,  feats:4, ever:true, last_at:'2026-12-02' }),
    //  IM HQ: 110명·57명·2521건·채팅 1707·기능 10
    hq:    useStateOf({ members:110,actors:57, acts:2521,chat:1707,feats:10,ever:true, last_at:'2026-12-02' }),
    //  GUS: 13명인데 1명만·27건·채팅 0·기능 2
    gus:   useStateOf({ members:13, actors:1,  acts:27,  chat:0,  feats:2, ever:true, last_at:'2026-11-18' }),
    //  아임홈스쿨러: 33명 중 6명·57건·기능 5
    home:  useStateOf({ members:33, actors:6,  acts:57,  chat:38, feats:5, ever:true, last_at:'2026-11-20' }),
  }));
  ok(r.ark   === 'chat', '아크 = 채팅만 (96건 중 94건이 채팅)', r.ark);
  ok(r.proto === 'good', '프로토스 = 잘 돌아감 (채팅 3%인데 기록을 쓴다)', r.proto);
  ok(r.hq    === 'good', 'IM HQ = 잘 돌아감', r.hq);
  ok(r.gus   === 'part', 'GUS = 일부만 (13명 중 1명만 손댐)', r.gus);
  ok(r.home  === 'part', '아임홈스쿨러 = 일부만 (33명 중 6명 · 18%)', r.home);
  await pg.close();
}

// ── ③④ 화면에 붙는 모양 ────────────────────────────────────
console.log('\n③ 딱지와 설명');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate((u) => {
    const d = document.createElement('div');
    d.innerHTML = useBadgeHtml(Object.assign({}, u, { members:4, actors:3, acts:96, chat:94, feats:2 }));
    const sp = d.querySelector('span');
    const d2 = document.createElement('div');
    d2.innerHTML = useLineHtml(Object.assign({}, u, { members:33, actors:6, acts:57, chat:38, feats:5 }));
    const d3 = document.createElement('div');
    d3.innerHTML = useLineHtml(Object.assign({}, u, { ever:false, acts:0 }));
    return { badge: sp ? sp.textContent.trim() : '(없음)',
             tip: sp ? sp.getAttribute('title') : '',
             line: d2.textContent.replace(/\s+/g,' ').trim(),
             bars: d2.querySelectorAll('span span').length,
             never: d3.textContent.trim() };
  }, U({}));
  ok(/채팅만/.test(r.badge), '딱지에 「채팅만」 이 적힌다', r.badge);
  ok(/🟠/.test(r.badge),     '주황 동그라미가 붙는다', r.badge);
  ok(/96건/.test(r.tip) && /94/.test(r.tip) === false || /채팅 98%/.test(r.tip),
     '설명에 채팅 비중이 들어간다', r.tip);
  ok(/3명/.test(r.tip) && /4명/.test(r.tip), '설명에 몇 명 중 몇 명인지 들어간다', r.tip);

  console.log('\n④ 한 줄 요약');
  ok(/6\/33/.test(r.line),   '참여율이 6/33 으로 나온다', r.line);
  ok(/5/.test(r.line),       '기능 수가 나온다', r.line);
  ok(/67%/.test(r.line),     '채팅 비중이 나온다 (38/57=67%)', r.line);
  ok(r.bars >= 1,            '참여율 막대가 그려진다', r.bars);
  ok(/아직 아무도/.test(r.never), '한 번도 안 쓴 곳은 그렇게 적는다', r.never);
  await pg.close();
}

// ── ⑤ 함수가 없는 서버에서도 ────────────────────────────────
console.log('\n⑤ 아직 SQL 을 안 돌린 서버');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    ME.community_role = 'super_admin';
    window.__DB.communities = [
      { id:'c1', name:'행복한 공동체', kind:'community', color:'#1d3a5f', created_at:'2026-01-01T00:00:00Z' },
      { id:'c2', name:'두번째 공동체', kind:'community', color:'#2a7a5a', created_at:'2026-02-01T00:00:00Z' },
    ];
    window.__DB.members = [];
    //  rpc 가 없는 서버인 척
    const realRpc = sb.rpc;
    sb.rpc = () => Promise.reject(new Error('function public.community_usage_30d() does not exist'));
    document.getElementById('admin-content') ||
      document.body.insertAdjacentHTML('beforeend', '<div id="admin-content"></div>');
    let threw = '';
    try { await renderAdminCommunities(); } catch (e) { threw = String(e.message || e); }
    await new Promise(r => setTimeout(r, 400));
    sb.rpc = realRpc;
    const box = document.getElementById('admin-content');
    return { threw, txt: box.innerText,
             badges: box.querySelectorAll('[title*="최근 30일"]').length };
  });
  ok(!r.threw, '함수가 없어도 화면이 터지지 않는다', r.threw);
  ok(/행복한 공동체/.test(r.txt) && /두번째 공동체/.test(r.txt),
     '공동체 목록은 그대로 다 나온다');
  ok(r.badges === 0, '딱지만 안 보인다', r.badges);
  await pg.close();
}

await b.close();
done();
})();
