//  📣 소식 — 학부모 반별 피드 (카톡 그룹톡 대신)
//
//  선교사님: 「원래 카톡에서 그룹톡으로 사진올리고 같이 답변달고 하긴해.
//             근데 카톡은 없어지니깐 그걸 밴드처럼 만들어서 TCS에 넣으려고
//             하는거야. 하지만 학부모끼리는 말 하게」
//
//  ⚠️⚠️ 이 기능에서 제일 무서운 고장은 **남의 반 이야기와 남의 집 아이
//     사진이 보이는 것** 입니다. 한 번 새면 주워 담을 수 없습니다.
//     그래서 ①②③ 에 가장 공을 들였습니다.
//
//  ⚠️ 진짜로 막는 쪽은 **서버(RLS)** 입니다 — db/소식_DB설치.sql 의
//     feed_can_read(). 운영 DB 에서 실제 계정으로 재 봤습니다:
//        학부모(아이 반 하나) → 우리 반 + 전체 공지만  (남의 반 안 보임)
//        학생                → 0개
//        다른 공동체 교사     → 0개
//        같은 공동체 교사     → 전부
//     여기서는 **화면 쪽**이 같은 뜻으로 움직이는지 봅니다.
//
//  재는 것:
//   ① 학생에게는 소식이 안 열린다 (사이드바에도, 직접 들어가도)
//   ② 학부모는 자기 아이 반만 고를 수 있다
//   ③ 「전체」를 볼 때도 내 반 글만 섞어 받는다 (질의에 내 반이 들어간다)
//   ④ 사진첩에 그 피드의 사진이 전부 쌓인다 (카톡과 달리 안 사라진다)
//   ⑤ 읽기 전용일 때 학부모에게 글쓰기 단추가 없다
//   ⑥ 가정통신문은 교직원만 — 학부모가 올리면 'post' 로 깎인다
//   ⑦ 지우기는 **감추기**다 (기록이 남는다)
//   ⑧ RLS 가 0줄로 막는 경우를 세어 본다
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

const SRC = fs.readFileSync(__dirname + '/../index.html', 'utf8');

//  이 피드에 쓸 밑자료
function seed(pg, opts) {
  return pg.evaluate((o) => {
    window.__DB.student_groups = [
      { id:'g1', community_id:'c1', name:'1학년', sort:1 },
      { id:'g2', community_id:'c1', name:'2학년', sort:2 },
    ];
    window.__DB.student_parents = [{ id:'sp1', student_id:'s1', parent_id:'p1' }];
    //  홍길동(s1) 은 1학년
    (window.__DB.members || []).forEach(m => { if (m.id === 's1') m.group_id = 'g1'; });
    window.__DB.feed_settings = o.settings || [];
    window.__DB.feed_comments = [];
    window.__DB.feed_reads = [];
    window.__DB.feed_posts = [
      { id:'f1', community_id:'c1', group_id:'g1', kind:'post', body:'우리 반 소풍 사진',
        photos:[{url:'a.jpg'},{url:'b.jpg'}], files:[], important:false, pinned:false,
        author_id:'t2', author_name:'박교사', created_at:'2026-12-10T00:00:00Z', deleted_at:null },
      { id:'f2', community_id:'c1', group_id:'g2', kind:'post', body:'남의 반 글',
        photos:[{url:'z.jpg'}], files:[], important:false, pinned:false,
        author_id:'t2', author_name:'박교사', created_at:'2026-12-11T00:00:00Z', deleted_at:null },
      { id:'f3', community_id:'c1', group_id:null, kind:'notice', title:'겨울방학 안내', body:'전체 공지',
        photos:[], files:[], important:true, pinned:true,
        author_id:'me', author_name:'김선생', created_at:'2026-12-12T00:00:00Z', deleted_at:null },
    ];
  }, opts || {});
}

(async () => {
const b = await launch();

console.log('\n① 학생에게는 안 열린다');
{
  const pg = await openApp(b, { as:'student' });
  const r = await pg.evaluate(() => {
    const out = {};
    out.사이드바 = (document.getElementById('sb-news') || {}).style
      ? document.getElementById('sb-news').style.display : '(없음)';
    setMode('news');            // 직접 들어가 본다
    out.간곳 = mode;
    out.화면 = document.getElementById('news-view').style.display;
    return out;
  });
  ok(r.사이드바 === 'none', '학생 사이드바에 「소식」 이 없다', r.사이드바);
  ok(r.간곳 === 'home', '직접 들어가도 홈으로 돌린다 ← 새로고침 복원으로 들어올 수 있다', r.간곳);
  ok(r.화면 === 'none', '소식 화면이 안 뜬다', r.화면);
  await pg.close();
}

console.log('\n②③ 학부모는 자기 아이 반만');
{
  const pg = await openApp(b, { as:'parent' });
  await seed(pg);
  const r = await pg.evaluate(async () => {
    ME.id = 'p1';
    setMode('news');
    await loadNews();
    await new Promise(r2 => setTimeout(r2, 300));
    const txt = document.getElementById('news-main').innerText;
    return {
      내반: newsMyGids.slice(),
      고를수있는반: newsFeedList().map(f => f.name),
      보이는글: newsPosts.map(p => p.body),
      화면: txt,
    };
  });
  ok(r.내반.length === 1 && r.내반[0] === 'g1',
     '아이를 통해 반이 끌려온다 (학부모 반을 따로 입력하지 않는다)', r.내반.join(','));
  ok(r.고를수있는반.join(',') === '전체,1학년',
     '고를 수 있는 건 「전체」와 아이 반뿐 ← 2학년이 끼면 안 된다', r.고를수있는반.join(','));
  ok(!r.보이는글.includes('남의 반 글'),
     '**남의 반 글이 안 들어온다** ← 이게 제일 중요하다', r.보이는글.join(' / '));
  ok(!/남의 반 글/.test(r.화면), '화면에도 안 보인다');
  ok(r.보이는글.includes('우리 반 소풍 사진'), '우리 반 글은 보인다', r.보이는글.join(' / '));

  //  ⚠️ 반을 골라 봐도 **전체 공지는 늘 보여야** 합니다. eq('group_id', 반) 만
  //     하면 공동체 전체 가정통신문이 빠집니다 — 묻히지 말라고 만든 자리에서
  //     바로 묻힙니다. 화면을 눈으로 보고 알았습니다.
  const r2 = await pg.evaluate(async () => {
    newsPick('g1');
    await new Promise(x => setTimeout(x, 400));
    return { 글: newsPosts.map(p => p.body), 탭: newsFeed };
  });
  ok(r2.탭 === 'g1', '1학년 탭을 골랐다', r2.탭);
  ok(r2.글.includes('전체 공지'),
     '반을 골라도 **전체 공지가 보인다** ← 안 보이면 묻히지 말라고 만든 자리에서 묻힌다',
     r2.글.join(' / '));
  ok(!r2.글.includes('남의 반 글'), '그래도 남의 반 글은 여전히 안 보인다', r2.글.join(' / '));

  //  좁은 화면 — 왼쪽 목록칸을 숨기지 않으면 화면이 통째로 가려진다
  const r3 = await pg.evaluate(() => {
    setMode('news');
    return document.getElementById('panel').style.display;
  });
  ok(r3 === 'none', '왼쪽 목록칸을 숨긴다 ← 안 숨기면 좁은 화면에서 빈 화면이 된다', r3);
  await pg.close();
}

console.log('\n③ 「전체」를 볼 때도 내 반만 섞어 받는다');
{
  const i = SRC.indexOf('async function loadNewsPosts');
  const body = SRC.slice(i, i + 1400);
  ok(/group_id\.is\.null,group_id\.in\./.test(body),
     '「전체」 질의에 **내 반 목록**이 들어간다 ← 없으면 서버가 거르기 전까지 다 받아온다');
  ok(/믿는 쪽은 서버/.test(SRC) || /진짜로 막는 쪽은/.test(SRC),
     '서버가 진짜 방패라고 적어 두었다');
}

console.log('\n④ 사진첩에 쌓인다');
{
  const pg = await openApp(b, { as:'teacher' });
  await seed(pg);
  const r = await pg.evaluate(async () => {
    setMode('news');
    await loadNews();
    await new Promise(r2 => setTimeout(r2, 300));
    newsSetTab('album');
    const main = document.getElementById('news-main');
    return { 장수: main.querySelectorAll('img').length, 글: newsPosts.length };
  });
  ok(r.글 === 3, '교직원은 세 글을 다 본다', r.글);
  ok(r.장수 === 3, '사진첩에 세 장이 모인다 (2장 + 1장) ← 글에 흩어진 것이 한곳에', r.장수 + '장');

  //  ⚠️ 앱 전체에 「좁은 화면이면 3칸→2칸」 규칙이 있습니다(!important).
  //     보통 칸에는 맞지만 **사진 격자는 3장씩**이 맞습니다 — 3장일 때 2칸이면
  //     오른쪽 아래가 휑하게 빕니다. 화면을 눈으로 보고 알았습니다.
  const r4 = await pg.evaluate(async () => {
    newsSetTab('feed');
    await new Promise(x => setTimeout(x, 200));
    //  ⚠️ 첫 격자가 아니라 **사진 두 장짜리** 격자를 찾아야 합니다.
    //     그냥 첫 번째를 보면 사진 한 장짜리 글이 걸려 1칸이 나옵니다.
    const g = [...document.querySelectorAll('#news-main .news-ph')]
      .find(x => x.children.length === 2);
    return g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 0;
  });
  ok(r4 === 2, '사진 두 장이면 두 칸', String(r4));
  await pg.close();
}

console.log('\n④-2 사진 세 장이면 세 칸 (좁은 화면에서도)');
{
  const pg = await openApp(b, { as:'teacher', viewport:{ width:430, height:900 } });
  const r = await pg.evaluate(async () => {
    window.__DB.student_groups=[]; window.__DB.student_parents=[];
    window.__DB.feed_settings=[]; window.__DB.feed_reads=[]; window.__DB.feed_comments=[];
    window.__DB.feed_posts=[{ id:'f1', community_id:'c1', group_id:null, kind:'post', body:'사진 셋',
      photos:[{url:'a'},{url:'b'},{url:'c'}], files:[], important:false, pinned:false,
      author_id:'me', author_name:'김선생', created_at:'2026-12-15T00:00:00Z', deleted_at:null }];
    setMode('news'); await loadNews();
    await new Promise(x => setTimeout(x, 400));
    const g = document.querySelector('#news-main .news-ph');
    return { 칸: g ? getComputedStyle(g).gridTemplateColumns : '(없음)',
             적힌것: g ? /repeat\(/.test(g.getAttribute('style')) : null };
  });
  ok(r.칸.split(' ').length === 3,
     '좁은 화면에서도 세 칸이다 ← 두 칸이면 오른쪽 아래가 빈다', r.칸);
  ok(r.적힌것 === false,
     'inline 에 repeat(...) 를 안 적는다 ← 적으면 앱 전체 규칙이 잡아서 2칸으로 줄인다');
  await pg.close();
}

console.log('\n⑤ 읽기 전용이면 학부모에게 글쓰기가 없다');
{
  const pg = await openApp(b, { as:'parent' });
  await seed(pg, { settings: [{ id:'fs1', community_id:'c1', group_id:'g1', parents_can_post:false }] });
  const r = await pg.evaluate(async () => {
    ME.id = 'p1';
    setMode('news');
    await loadNews();
    await new Promise(r2 => setTimeout(r2, 300));
    newsPick('g1');
    await new Promise(r2 => setTimeout(r2, 300));
    const txt = document.getElementById('news-main').innerText;
    return { 쓸수있나: newsCanPost, 단추: /글쓰기/.test(txt), 안내: /읽기 전용/.test(txt) };
  });
  ok(r.쓸수있나 === false, '스위치를 끄면 못 쓰는 것으로 읽는다', String(r.쓸수있나));
  ok(r.단추 === false, '글쓰기 단추가 없다');
  ok(r.안내 === true, '왜 못 쓰는지 알려 준다 ← 안 알려 주면 고장인 줄 안다');
}

console.log('\n⑥⑦⑧ 소스로 확인');
{
  const i = SRC.indexOf('async function newsSavePost');
  const save = SRC.slice(i, i + 1600);
  ok(/kind: newsIsStaff\(\) \? d\.kind : 'post'/.test(save),
     '가정통신문은 교직원만 — 학부모가 올리면 보통 글로 깎인다');
  ok(/author_id: ME\.id/.test(save), '글쓴이를 자기 것으로 못 박는다 (남의 이름으로 못 쓴다)');
  ok(/error \|\| !data/.test(save), '올리기 — RLS 0줄을 세어 본다');

  const del = SRC.slice(SRC.indexOf('async function newsDelete'), SRC.indexOf('async function newsDelete') + 900);
  ok(/deleted_at: new Date\(\)/.test(del) && !/\.delete\(\)/.test(del),
     '지우기는 **감추기**다 ← 누가 언제 지웠는지가 남아야 한다');
  ok(/!data \|\| !data\.length/.test(del), '지우기 — RLS 0줄을 세어 본다');

  const set = SRC.slice(SRC.indexOf('async function newsSetParentsCanPost'), SRC.indexOf('async function newsSetParentsCanPost') + 900);
  ok(/!data \|\| !data\.length/.test(set), '설정 바꾸기 — RLS 0줄을 세어 본다');

  ok(/다른 집 아이/.test(SRC), '사진 올릴 때 「다른 집 아이」 를 한 번 보라고 알려 준다');
}

console.log('\n⑨ 쓰기 쉬운가 — 화면을 돌려 보고 찾은 것들');
{
  //  🔴 휴대폰에는 왼쪽 사이드바가 없습니다. 「더보기」 에 없으면 닿을 길이
  //     아예 없습니다. 소식을 만들고도 여기 안 넣어서, 학부모 대부분이 쓰는
  //     기기에서 기능이 통째로 안 보였습니다.
  const pg = await openApp(b, { as:'parent', viewport:{ width:430, height:932 } });
  const r = await pg.evaluate(() => ({
    더보기: moreMenuItems().map(i => i.label),
    소식: moreMenuItems().some(i => /소식/.test(i.label)),
    내아이: moreMenuItems().some(i => /내 아이/.test(i.label)),
    생기부: moreMenuItems().some(i => /생기부/.test(i.label)),
  }));
  ok(r.소식, '휴대폰 「더보기」 에 소식이 있다 ← 없으면 학부모는 닿을 길이 없다', r.더보기.join(' · '));
  ok(r.내아이, '「내 아이」 도 있다 ← 학부모의 주 화면인데 빠져 있었다');
  ok(!r.생기부, '학부모에게 「생기부」 라는 엉뚱한 이름표를 안 보인다 ← 누르면 내 아이로 가던 자리');
  await pg.close();

  const pg2 = await openApp(b, { as:'student', viewport:{ width:430, height:932 } });
  ok(await pg2.evaluate(() => !moreMenuItems().some(i => /소식/.test(i.label))),
     '학생 「더보기」 에는 소식이 없다');
  await pg2.close();
}

console.log('\n⑩ 내 글 고치기 · 읽음 현황 · 새 글 점');
{
  ok(/function newsEdit\(pid\)/.test(SRC), '내 글을 고칠 수 있다 ← 없으면 오타 하나에 글을 지우게 된다');
  const ed = SRC.slice(SRC.indexOf('function newsEdit'), SRC.indexOf('function newsEdit') + 700);
  ok(/p\.author_id !== ME\.id/.test(ed),
     '쓴 사람만 고친다 ← 교직원도 남의 말을 바꿔 놓을 수는 없어야 한다');
  const sv = SRC.slice(SRC.indexOf('async function newsSavePost'), SRC.indexOf('async function newsSavePost') + 2600);
  ok(/!wasEdit && row\.important/.test(sv), '고칠 때마다 알림이 울리지 않는다');
  ok(!/alert\(/.test(SRC.slice(SRC.indexOf('async function newsShowReaders'), SRC.indexOf('async function newsShowReaders') + 2600)),
     '읽음 현황이 브라우저 기본 경고창이 아니다 ← 스무 명만 넘어도 못 읽는다');
  ok(/아직 안 읽은 분/.test(SRC), '안 읽은 분을 따로 보여 준다 (독촉 전화 전에 보는 화면이다)');
  ok(/function checkNewsUnseen/.test(SRC) && /news-dot/.test(SRC),
     '안 본 소식이 있으면 점이 뜬다 ← 알림 배포 전까지 유일한 신호다');
}

console.log('\n⑪ 공감 ❤️');
{
  const pg = await openApp(b, { as:'parent', viewport:{ width:430, height:932 } });
  await seed(pg);
  const r = await pg.evaluate(async () => {
    ME.id = 'p1';
    window.__DB.feed_reactions = [];
    setMode('news'); await loadNews();
    await new Promise(x => setTimeout(x, 400));
    newsPick('g1'); await new Promise(x => setTimeout(x, 400));
    const out = {};
    await newsReact('f1', '❤️');
    await new Promise(x => setTimeout(x, 200));
    out.누른뒤 = { 내것: newsMyRx['f1'], 수: (newsRx['f1']||{})['❤️'],
                   보냄: (window.__DB.feed_reactions||[]).length };
    //  같은 것을 또 누르면 떼어진다
    await newsReact('f1', '❤️');
    await new Promise(x => setTimeout(x, 200));
    out.또누른뒤 = { 내것: newsMyRx['f1'] || null, 수: (newsRx['f1']||{})['❤️'] };
    //  다른 것을 누르면 **바뀐다** (한 사람당 하나)
    await newsReact('f1', '👍');
    await newsReact('f1', '🙏');
    await new Promise(x => setTimeout(x, 200));
    out.바꾼뒤 = { 내것: newsMyRx['f1'], 따봉: (newsRx['f1']||{})['👍'] || 0,
                   기도: (newsRx['f1']||{})['🙏'] || 0 };
    out.화면 = document.getElementById('news-main').innerText;
    return out;
  });
  ok(r.누른뒤.내것 === '❤️', '공감을 누르면 내 것으로 표시된다', String(r.누른뒤.내것));
  ok(r.누른뒤.수 === 1, '수가 1 이 된다', String(r.누른뒤.수));
  ok(r.누른뒤.보냄 === 1, '서버에도 보냈다', String(r.누른뒤.보냄));
  ok(r.또누른뒤.내것 === null, '같은 것을 또 누르면 떼어진다', String(r.또누른뒤.내것));
  ok(r.또누른뒤.수 === 0, '그때 수도 0 으로', String(r.또누른뒤.수));
  ok(r.바꾼뒤.내것 === '🙏' && r.바꾼뒤.따봉 === 0 && r.바꾼뒤.기도 === 1,
     '다른 것을 누르면 **바뀐다** (한 사람당 하나) ← 안 그러면 혼자 넷을 다 누른다',
     '내것 ' + r.바꾼뒤.내것 + ' · 👍' + r.바꾼뒤.따봉 + ' 🙏' + r.바꾼뒤.기도);
  await pg.close();
}

console.log('\n⑫ 대댓글 — 한 칸만');
{
  const pg = await openApp(b, { as:'parent', viewport:{ width:430, height:932 } });
  await seed(pg);
  const r = await pg.evaluate(async () => {
    ME.id = 'p1';
    window.__DB.feed_reactions = [];
    window.__DB.feed_comments = [
      { id:'c1', post_id:'f1', community_id:'c1', body:'첫 댓글', parent_id:null,
        author_id:'p2', author_name:'김하은 어머니', created_at:'2026-12-14T01:00:00Z', deleted_at:null },
    ];
    setMode('news'); await loadNews();
    await new Promise(x => setTimeout(x, 400));
    newsPick('g1'); await new Promise(x => setTimeout(x, 400));
    await newsToggleComments('f1');
    await new Promise(x => setTimeout(x, 300));
    newsReply('f1', 'c1');
    document.getElementById('news-c-f1').value = '저도 그래요';
    await newsAddComment('f1');
    await new Promise(x => setTimeout(x, 300));
    const saved = (window.__DB.feed_comments || []).find(c => c.body === '저도 그래요');
    //  답글에 답글을 달면 그 **부모의 답글**로 붙어야 한다 (칸이 더 안 들어간다)
    const rows = [...document.querySelectorAll('#news-main div')]
      .filter(d => /border-left:2px solid/.test(d.getAttribute('style') || ''));
    return { 부모: saved ? saved.parent_id : '(없음)',
             들어간줄: rows.length,
             답글칸초기화: newsReplyTo['f1'] };
  });
  ok(r.부모 === 'c1', '답글이 그 댓글에 달린다', String(r.부모));
  ok(r.들어간줄 === 1, '한 칸만 들어간다 ← 두세 칸이면 휴대폰에서 못 읽는다', String(r.들어간줄));
  ok(!r.답글칸초기화, '답글을 남기면 「답글 쓰기」 상태가 풀린다');
  await pg.close();
}

console.log('\n⑬ 이전 소식 더 보기 · 사진 먼저');
{
  const src2 = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  ok(/const NEWS_PAGE = 30;/.test(src2), '한 묶음은 30개', (src2.match(/const NEWS_PAGE = \d+/)||[])[0]);
  ok(/async function loadOlderNews/.test(src2),
     '[이전 소식 더 보기] 가 있다 ← 전에는 200개 받고 거기서 끝이었다');
  const older = src2.slice(src2.indexOf('async function loadOlderNews'), src2.indexOf('async function loadOlderNews') + 1600);
  ok(/have\.has\(x\.id\)/.test(older),
     '겹치는 글을 걸러 낸다 ← 고정(공지)은 맨 위에 또 끼어 온다');
  ok(/처음까지 다 봤어요/.test(src2), '다 봤으면 그렇다고 알려 준다');

  const pg = await openApp(b, { as:'parent', viewport:{ width:430, height:932 } });
  await seed(pg);
  const r = await pg.evaluate(async () => {
    ME.id='p1'; window.__DB.feed_reactions=[];
    setMode('news'); await loadNews();
    await new Promise(x => setTimeout(x, 400));
    newsCompose();
    await new Promise(x => setTimeout(x, 300));
    const txt = document.getElementById('news-modal').innerText;
    return { 사진칸: /사진 넣기/.test(txt), 작은단추: /사진 더/.test(txt) };
  });
  ok(r.사진칸, '사진이 없으면 **큰 「사진 넣기」 칸**이 먼저 보인다 ← 학부모 글은 거의 사진이다');
  ok(!r.작은단추, '그때는 작은 「사진 더」 단추를 안 보인다');
  await pg.close();
}

console.log('\n⑭ 읽은 지점을 서버에');
{
  const src2 = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  ok(/from\('feed_seen'\)/.test(src2),
     '어디까지 봤나를 **서버에** 둔다 ← 기기마다 따로면 휴대폰에서 보고 컴퓨터를 켜면 또 뜬다');
  ok(!/localStorage\.getItem\('news_seen|newsSeenKey/.test(src2), '기기에 두던 길은 걷어냈다');
  ok(/member_id,community_id/.test(src2), '사람당 한 줄만 쌓인다 (글마다 적지 않는다)');
}

await b.close();
done();
})();
