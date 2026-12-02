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
const fs = require('fs');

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

// ── ⑥ 부총관리자는 자기 묶음만 ──────────────────────────────
//
//  선교사님: 「각 부총리더들도 자신들 단체의 공동체를 볼수있게 해줘」
//
//  가르는 곳은 **서버 함수**입니다 (db/공동체_활용도_DB설치.sql).
//  실제 운영 DB 로 재 보니 —
//    · 총관리자(Moses)              23개 전부
//    · 부총관리자 Clara (IM HQ)     21개 (리뉴젠 공동체 묶음)
//    · 부총관리자 Nayeon (IMOHP)     2개 (해외 그룹 묶음)
//    · 공동체 관리자·행정담당자·간사·선생님·학생·학부모  0개
//  21 + 2 = 23 으로 딱 맞습니다.
//
//  여기서 재는 것은 화면 쪽입니다 — 서버가 준 줄만큼 딱지가 붙고,
//  다른 묶음 공동체는 애초에 카드가 안 나온다.
console.log('\n⑥ 부총관리자가 보는 범위');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    ME.community_role = 'vice_admin';
    ME.community_id   = 'c1';
    window.__DB.communities = [
      { id:'c1', name:'우리 본부',   kind:'community', color:'#1d3a5f', created_at:'2026-01-01T00:00:00Z' },
      { id:'c2', name:'같은 묶음',   kind:'community', color:'#2a7a5a', created_at:'2026-02-01T00:00:00Z' },
      { id:'c3', name:'해외 그룹네', kind:'overseas',  color:'#7a2a5a', created_at:'2026-03-01T00:00:00Z' },
    ];
    window.__DB.members = [];
    //  서버가 하는 일을 그대로 흉내 낸다 — 같은 묶음 두 줄만 돌려준다
    const realRpc = sb.rpc;
    sb.rpc = (name, ...rest) => name === 'community_usage_30d'
      ? Promise.resolve({ data: [
          { community_id:'c1', members:10, actors:5, acts:100, chat:10, feats:5, ever:true,  last_at:'2026-12-01T00:00:00Z' },
          { community_id:'c2', members:4,  actors:3, acts:96,  chat:94, feats:2, ever:true,  last_at:'2026-11-11T00:00:00Z' },
        ] })
      : realRpc.call(sb, name, ...rest);
    document.getElementById('admin-content') ||
      document.body.insertAdjacentHTML('beforeend', '<div id="admin-content"></div>');
    await renderAdminCommunities();
    await new Promise(r => setTimeout(r, 400));
    sb.rpc = realRpc;
    const box = document.getElementById('admin-content');
    const txt = box.innerText;
    //  ⚠️ onclick 으로 카드를 찾으면 안 됩니다 — 부총관리자에게는 남의
    //     공동체 카드에 「수정·삭제」 단추가 없어서 onclick 이 아예 없습니다.
    //     이름이 적힌 카드를 찾습니다.
    const badgeIn = (name) => {
      const card = [...box.querySelectorAll('.adm-card')]
        .find(x => x.innerText.includes(name));
      if (!card) return '(카드 없음)';
      const sp = card.querySelector('[title*="최근 30일"]');
      return sp ? sp.textContent.trim() : '(딱지 없음)';
    };
    return { txt, c1: badgeIn('우리 본부'), c2: badgeIn('같은 묶음'),
             badges: box.querySelectorAll('[title*="최근 30일"]').length };
  });
  ok(/우리 본부/.test(r.txt) && /같은 묶음/.test(r.txt),
     '같은 묶음 공동체는 목록에 나온다');
  ok(!/해외 그룹네/.test(r.txt),
     '다른 묶음 공동체는 애초에 안 나온다 ← visibleCommunities()');
  ok(/잘 돌아감/.test(r.c1), '내 본부에 딱지가 붙는다', r.c1);
  ok(/채팅만/.test(r.c2),   '같은 묶음 다른 공동체에도 붙는다', r.c2);
  await pg.close();
}

// ── ⑦ 설치 SQL 이 같은 규칙인가 ─────────────────────────────
//
//  ⚠️ 여기서 한 번 틀렸습니다 — 처음에 종류를 community·academy 둘만
//     적어서 세 번째인 overseas(해외 그룹)가 조용히 'community' 로
//     삼켜졌습니다. 그러면 해외 그룹 담당 부총관리자에게 리뉴젠 공동체
//     21개가 다 보입니다. index.html 의 COMM_KINDS 주석이 바로 그
//     실수를 경고하고 있었는데 SQL 에서 되풀이했습니다.
console.log('\n⑦ 설치 SQL');
{
  const sql = fs.readFileSync(__dirname + '/../db/공동체_활용도_DB설치.sql', 'utf8');
  ok(/is_vice_admin\(\)/.test(sql),      '부총관리자를 본다');
  ok(/is_improve_admin\(\)/.test(sql),   '총관리자도 그대로 본다');
  ok(!/where g\.ok/.test(sql),           '옛 「총관리자만」 guard 가 안 남아 있다');
  //  종류 세 가지가 다 적혀 있어야 한다
  const kinds = (sql.match(/'community','academy','overseas'/) || [])[0];
  ok(!!kinds, 'comm_kind_of 가 종류 세 가지를 다 안다', String(kinds));
  ok(/comm_kind_of\(c\.kind\) = me\.my_kind/.test(sql),
     '내 묶음과 같은 공동체만 돌려준다');
  ok(/m2\.status = 'approved'/.test(sql),
     '손댄 사람은 승인된 멤버만 센다 (111% 사고 방지)');
  //  화면과 목록이 어긋나면 안 된다 — index.html 의 COMM_KINDS 와 맞춘다
  //  ⚠️ `{ v: '...' }` 를 파일 전체에서 긁으면 다른 배열(mine·comm·cross)까지
  //     걸립니다. COMM_KINDS 블록만 잘라서 읽습니다.
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  const block = (src.match(/const COMM_KINDS = \[([\s\S]*?)\];/) || [])[1] || '';
  const uiKinds = [...block.matchAll(/v: '([a-z]+)'/g)].map(m => m[1]);
  ok(uiKinds.length === 3, '화면 종류는 세 가지다', uiKinds.join(','));
  ok(uiKinds.length && uiKinds.every(k => sql.includes("'" + k + "'")),
     '화면 COMM_KINDS 의 모든 종류가 SQL 에도 있다', uiKinds.join(','));
}

await b.close();
done();
})();
