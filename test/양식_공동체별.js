//  📋 보고·기록 양식 — 지금 보고 있는 공동체 것만
//
//  선교사님(화면 사진과 함께): 「이거 내가 만든거라 여전히 보이는건가?
//    IMOHP건데? 만약 그러면 나한테 안보이게 해줘 이건 IMOHP것이라
//    거기만 보이면 돼」
//
//  ⚠️ 「내가 만들어서」 가 아니었습니다. 두 가지가 겹쳤습니다 —
//
//    ① 앱의 양식 질의에 공동체 거르개가 **아예 없었습니다.**
//       노트는 지난번(노트_공동체별)에 걸렀는데 양식은 빠뜨렸습니다.
//
//    ② 서버 규칙 note_tpl_admin_select 가 report_is_admin(community_id) 인데
//       **총관리자는 공동체를 안 가립니다.** 오늘 IM Keeper 쪽 작업으로
//       들어간 규칙입니다. 그래서 IMOHP 의 주간미팅 노트북 14개가
//       IM USA 화면에 그대로 떴습니다 (IM USA 것은 「보고」 하나뿐).
//
//  서버 규칙은 그대로 둡니다 — 총관리자가 IMOHP 로 **전환했을 때는**
//  읽어야 하니까요. 보고 있는 곳으로 거르는 것이 맞습니다.
//
//  재는 것:
//   ① 양식 질의에 .eq('community_id', CID()) 가 있다
//   ② 우리 공동체 양식만 왼쪽에 뜬다 (남의 공동체 노트북이 안 뜬다)
//   ③ 공동체를 바꾸면 그쪽 것이 뜬다 (지워진 게 아니다)
//   ④ 거르개를 **더한** 것뿐 — 보이는 것이 늘지 않았다
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

(async () => {
const b = await launch();

console.log('\n① 질의에 거르개가 있나');
{
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  const i = src.indexOf("from('note_templates')");
  const body = src.slice(Math.max(0, i - 1400), i + 400);
  ok(/\.eq\('community_id', CID\(\)\)/.test(src.slice(i, i + 400)),
     "양식 질의에 .eq('community_id', CID()) 가 있다");
  ok(/총관리자는 공동체를 안 가립니다/.test(body),
     '왜 그랬는지(총관리자 규칙) 적어 두었다');
}

console.log('\n②③④ 실제로 걸러지는가');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    //  우리(c1) 양식 하나 · 남의 공동체(c9) 양식 셋
    window.__DB.note_templates = [
      { id:'t1', community_id:'c1', user_id:null, name:'주간 보고', notebook:'보고',
        icon:'📋', visibility:'community', schedule:{ kind:'weekly', dow:5 }, sort:1, body:'' },
      { id:'t2', community_id:'c9', user_id:null, name:'학교운영·학사미팅',
        notebook:'주간 ①월 13:30 학교운영·학사미팅', icon:'📝', visibility:'community',
        schedule:{ kind:'weekly', dow:1 }, sort:1, body:'' },
      { id:'t3', community_id:'c9', user_id:null, name:'기숙사 리더 미팅',
        notebook:'주간 ①월 17:30 기숙사 리더 미팅', icon:'📝', visibility:'community',
        schedule:{ kind:'weekly', dow:1 }, sort:2, body:'' },
      { id:'t4', community_id:'c9', user_id:null, name:'데일리보고서', notebook:'데일리보고서',
        icon:'📝', visibility:'admins', schedule:{ kind:'daily', due:'21:30' }, sort:3, body:'' },
    ];
    window.__DB.notes = [];
    window.__DB.report_rules = [];
    setMode('note');
    const out = {};

    //  우리 공동체(c1) 에서
    VIEW_CID = null; ME.community_id = 'c1';
    await loadImNotes();
    renderNotePage();
    out.c1_양식 = imTpls.map(x => x.notebook);
    out.c1_옆 = document.getElementById('note-side').innerText;

    //  공동체 전환으로 c9 를 볼 때
    VIEW_CID = 'c9';
    await loadImNotes();
    renderNotePage();
    out.c9_양식 = imTpls.map(x => x.notebook);
    out.c9_옆 = document.getElementById('note-side').innerText;
    VIEW_CID = null;
    return out;
  });

  ok(r.c1_양식.length === 1 && r.c1_양식[0] === '보고',
     '우리 공동체 양식만 들어온다', r.c1_양식.join(' / ') || '(없음)');
  ok(!/주간 ①월 13:30/.test(r.c1_옆),
     'IMOHP 의 「주간 ①월 13:30 학교운영·학사미팅」 이 **안 보인다** ← 이게 고친 것');
  ok(!/기숙사 리더 미팅/.test(r.c1_옆), '「기숙사 리더 미팅」 도 안 보인다');
  ok(!/데일리보고서/.test(r.c1_옆), '「데일리보고서」 도 안 보인다');
  ok(/보고/.test(r.c1_옆), '우리 것(「보고」)은 그대로 보인다');

  console.log('\n③ 공동체를 바꾸면');
  ok(r.c9_양식.length === 3, '그쪽으로 가면 그쪽 양식 셋이 보인다 ← 지워진 게 아니다',
     r.c9_양식.length + '개');
  ok(/주간 ①월 13:30/.test(r.c9_옆), '그때는 「주간 ①월 13:30 …」 이 보인다');
  //  ⚠️ 여기 「|| true」 가 붙은 줄이 하나 있었습니다 — 무엇을 재든 늘
  //     통과하는 줄입니다. 그런 줄은 고장을 못 잡습니다. 지웠습니다.
  ok(!r.c9_양식.includes('보고'), '그때 우리 공동체 양식은 안 들어온다', r.c9_양식.join(' / '));

  console.log('\n④ 더 보이게 만든 것은 없다');
  ok(r.c1_양식.length + r.c9_양식.length === 4,
     '거르개를 **더한** 것뿐 — 네 개가 두 곳으로 갈렸을 뿐 늘지 않았다',
     'c1 ' + r.c1_양식.length + '개 · c9 ' + r.c9_양식.length + '개');
  await pg.close();
}

await b.close();
done();
})();
