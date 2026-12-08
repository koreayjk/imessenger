//  📝 IM노트 — 지금 보고 있는 공동체 것만
//
//  선교사님: 「여기 노트는 필리핀 공동체건데 왜 나한테도 보여?」
//
//  ⚠️ 먼저 **새는 것인지부터** 가렸습니다. 서버 규칙을 선교사님 계정으로
//     직접 돌려 보니 —
//        IM USA · 남이 쓴 공개 노트   11개  (같은 공동체니 정상)
//        IM USA · 내가 쓴 것           7개
//        IMOHP  · 내가 쓴 것          16개  ← 화면에 보이던 그것
//        IMOHP  · 남이 쓴 것           0개  ← 새지 않았습니다
//     필리핀 **다른 분들의 노트는 한 건도** 안 보였습니다. 서버 규칙이
//     「내가 쓴 것 + 같은 공동체의 공개 노트」라서, 공동체 전환으로
//     IMOHP 에서 만드신 노트가 「내 것」으로 따라온 것입니다.
//
//  그래도 어수선합니다 — 학사·재정·채팅은 모두 보고 있는 공동체를 따르는데
//  노트만 안 따랐습니다. 지금 공동체 것만 보여 줍니다.
//  ⚠️ 지워지는 것은 없습니다. 공동체를 바꾸면 그쪽 노트가 보입니다.
//
//  재는 것:
//   ① 노트를 읽을 때 지금 공동체로 거른다
//   ② 공동체를 바꾸면 그쪽 것이 보인다 (사라지는 게 아니다)
//   ③ 남의 노트를 더 보이게 만들지 않았다 (거르개를 더한 것뿐)
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

(async () => {
const b = await launch();

console.log('\n① 지금 공동체로 거른다');
{
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  const i = src.indexOf('async function loadImNotes');
  const body = src.slice(i, i + 1400);
  ok(/\.eq\('community_id', CID\(\)\)/.test(body),
     "노트 질의에 .eq('community_id', CID()) 가 있다");
  ok(/보고 있는 공동체/.test(body) || /지금 보고 있는/.test(body),
     '왜 걸렀는지 적어 두었다');
}

console.log('\n②③ 실제로 걸러지는가');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    //  내가 두 공동체에 노트를 썼다 + 남이 쓴 공개 노트
    window.__DB.notes = [
      { id:'n1', community_id:'c1', user_id:'me',    title:'우리 공동체 내 노트',  visibility:'private',   updated_at:'2026-12-01' },
      { id:'n2', community_id:'c1', user_id:'other', title:'우리 공동체 남의 공개', visibility:'community', updated_at:'2026-12-02' },
      { id:'n3', community_id:'c9', user_id:'me',    title:'필리핀에서 쓴 내 노트', visibility:'community', updated_at:'2026-12-03' },
      { id:'n4', community_id:'c9', user_id:'other', title:'필리핀 남의 노트',      visibility:'community', updated_at:'2026-12-04' },
    ];
    window.__DB.note_templates = [];
    const seen = {};
    //  우리 공동체(c1) 에서
    VIEW_CID = null; ME.community_id = 'c1';
    await loadImNotes();
    seen.c1 = imNotes.map(n => n.title);
    //  공동체 전환으로 필리핀(c9) 을 볼 때
    VIEW_CID = 'c9';
    await loadImNotes();
    seen.c9 = imNotes.map(n => n.title);
    VIEW_CID = null;
    return seen;
  });
  ok(r.c1.includes('우리 공동체 내 노트'), '우리 공동체 내 노트는 보인다', r.c1.join(' / '));
  ok(r.c1.includes('우리 공동체 남의 공개'), '우리 공동체의 공개 노트도 보인다');
  ok(!r.c1.includes('필리핀에서 쓴 내 노트'),
     '필리핀에서 쓴 내 노트가 **여기서는 안 보인다** ← 이게 고친 것', r.c1.join(' / '));
  ok(!r.c1.includes('필리핀 남의 노트'), '필리핀 남의 노트는 당연히 안 보인다');

  console.log('\n② 공동체를 바꾸면');
  ok(r.c9.includes('필리핀에서 쓴 내 노트'),
     '필리핀으로 바꾸면 그 노트가 보인다 ← 지워진 게 아니다', r.c9.join(' / '));
  ok(!r.c9.includes('우리 공동체 내 노트'), '그때는 이쪽 노트가 안 보인다');

  console.log('\n③ 남의 노트를 더 보이게 하지 않았다');
  ok(r.c1.length === 2 && r.c9.length === 2,
     '거르개를 **더한** 것뿐 — 보이는 것이 늘지 않았다',
     'c1 ' + r.c1.length + '개 · c9 ' + r.c9.length + '개');
  await pg.close();
}

await b.close();
done();
})();
