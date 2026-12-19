//  🧭 왼쪽 메뉴 아이콘 — 크기가 다 같아야 한다
//
//  선교사님(화면 사진과 함께): 「왼쪽 메뉴에 소식 아이콘이 왜 저렇게 되었어?」
//
//  소식 아이콘 하나만 거대하게 떠서 칸을 밀어내고 있었습니다.
//  까닭은 한 가지였습니다 — 제가 넣은 <svg> 에 **width/height 가 없었습니다.**
//  크기를 안 적은 SVG 는 기본값(가로 100% · 세로 150px)으로 퍼집니다.
//  옆 단추들은 전부 width="22" height="22" 를 적어 두고 있었습니다.
//
//  ⚠️ 이건 **시험으로는 안 잡히고 화면으로만 잡히는** 종류입니다. 기능은
//     멀쩡히 돌았고, 눌러도 잘 열렸습니다. 선교사님이 보시고 알려 주셨습니다.
//     그래서 이제 **재어** 둡니다.
//
//  재는 것:
//   ① 보이는 메뉴 아이콘은 모두 같은 크기다
//   ② 터무니없이 큰 것이 없다 (크기를 안 적으면 150px 가 된다)
//   ③ 이름표에 한글·영어가 둘 다 적혀 있다 (언어를 바꾸면 따라 바뀐다)
const { launch, openApp, ok, done } = require('./_harness');

(async () => {
const b = await launch();

for (const who of ['teacher', 'parent']) {
  console.log(`\n── ${who === 'teacher' ? '교직원' : '학부모'} 화면`);
  const pg = await openApp(b, { as: who, viewport: { width: 1280, height: 900 } });
  const r = await pg.evaluate(() => {
    //  ⚠️ sb-news 처럼 역할에 따라 켜지는 단추는 처음에 display:none 입니다.
    //     이걸 안 부르면 **재려던 바로 그 단추를 건너뜁니다.**
    //     (처음에 그래서 되돌려도 ❌ 가 안 났습니다 — 시험이 헛돌았습니다)
    applySidebarRoles();
    const out = [];
    document.querySelectorAll('.sb-btn').forEach(el => {
      if (el.offsetParent === null) return;          // 숨겨진 것은 뺀다
      const svg = el.querySelector('svg');
      if (!svg) return;                              // 아이콘이 그림(img)인 것도 있다
      const box = svg.getBoundingClientRect();
      const sp = el.querySelector('span');
      out.push({
        id: el.id,
        w: Math.round(box.width), h: Math.round(box.height),
        ko: sp ? sp.getAttribute('data-ko') : null,
        en: sp ? sp.getAttribute('data-en') : null,
        label: sp ? sp.textContent.trim() : '',
      });
    });
    return out;
  });
  await pg.close();

  ok(r.length >= 6, '메뉴 아이콘을 여럿 찾았다', r.length + '개');

  //  ① 「나가기」 는 맨 아래 따로 놓인 것이라 조금 작습니다 — 본 메뉴만 봅니다
  const menu = r.filter(x => x.id && x.id.startsWith('sb-'));
  const sizes = [...new Set(menu.map(x => x.w + 'x' + x.h))];
  ok(sizes.length === 1,
     '보이는 메뉴 아이콘이 모두 같은 크기다',
     sizes.join(' · ') + '  →  ' + menu.map(x => `${x.id} ${x.w}x${x.h}`).join(', '));

  //  ② 크기를 안 적은 SVG 는 150px 로 퍼집니다
  const huge = menu.filter(x => x.w > 40 || x.h > 40);
  ok(huge.length === 0,
     '터무니없이 큰 것이 없다 ← width/height 를 안 적으면 150px 가 된다',
     huge.map(x => `${x.id} ${x.w}x${x.h}`).join(', ') || '없음');

}

console.log('\n── 영어로 바꾸면 이름표도 바뀌는가');
{
  //  ⚠️ 처음엔 「data-ko 가 있는가」 로 쟀습니다. 그런데 사이드바는 그 길이
  //     아니라 applyI18n() 의 목록으로 바꿉니다 — 엉뚱한 것을 재고 있었습니다.
  //     **실제로 바뀌는지** 를 봅니다.
  const pg = await openApp(b, { as:'teacher', viewport:{ width:1280, height:900 } });
  const r = await pg.evaluate(() => {
    //  ⚠️ sb-news 는 처음에 display:none 입니다. applySidebarRoles() 가 돌아야
    //     역할에 맞게 켜집니다 — 안 부르면 숨은 채라 안 읽힙니다.
    applySidebarRoles();
    const read = () => {
      const out = {};
      document.querySelectorAll('.sb-btn').forEach(el => {
        if (el.offsetParent === null || !el.id) return;
        //  ⚠️ 개선창처럼 첫 <span> 이 이모지(💡)인 단추가 있습니다.
        //     applyI18n() 은 **마지막** span 을 바꿉니다 — 같은 칸을 봐야 합니다.
        const sp = el.querySelector('span:last-of-type');
        if (sp) out[el.id] = sp.textContent.trim();
      });
      return out;
    };
    const ko = read();
    APP_LANG = 'en'; applyI18n();
    const en = read();
    APP_LANG = 'ko'; applyI18n();
    return { ko, en, 되돌림: read() };
  });
  await pg.close();

  ok(r.en['sb-news'] === 'News', '소식 → News', r.ko['sb-news'] + ' → ' + r.en['sb-news']);
  ok(r.en['sb-prayer'] === 'Prayer',
     '기도 → Prayer ← 원래 목록에서 빠져 있어 영어로 바꿔도 한글로 남던 자리',
     r.ko['sb-prayer'] + ' → ' + r.en['sb-prayer']);
  ok(r.되돌림['sb-news'] === '소식', '한국어로 되돌리면 소식으로 돌아온다', r.되돌림['sb-news']);

  //  하나도 안 바뀐 것이 있으면 목록에서 빠진 것이다
  const stuck = Object.keys(r.ko).filter(id => r.ko[id] === r.en[id] && !/Triple/.test(r.ko[id]));
  ok(stuck.length === 0,
     '영어로 바꿨을 때 한글로 남는 메뉴가 없다',
     stuck.map(id => id + '(' + r.ko[id] + ')').join(', ') || '없음');
}

await b.close();
done();
})();
