// 📘 아베카 — 달력 주소 붙여 넣기
//
//  선교사님 말씀: 「이렇게 아베카 주소가 아니라고 나온다는데 확인해줘」
//  → 붙여 넣은 글에서 주소만 골라 다듬고(따옴표·앞뒤 글·보이지 않는 글자·http), 그래도 안 되면
//    「어디가 다른지」를 알려 준다. 비밀 열쇠(data= 뒤)는 안내 글에 넣지 않고, 서버 규칙은 그대로 엄격하다.
const { launch, openApp, ok, done } = require('./_harness.js');

const 기본 = 'https://academy.abeka.com/Calendar/Calendar_Subscription.aspx?data=';
const 열쇠 = 'ZXhhbXBsZUtleU5vdFJlYWwxMjM0NTY3ODkw%2BabC%3D';   // 가짜 열쇠

(async () => {
  console.log('\n══ 아베카 — 달력 주소 붙여 넣기 ══\n');
  const b = await launch();
  const pg = await openApp(b, { as: 'teacher' });
  const 검사 = (v) => pg.evaluate((v) => abekaCheckUrl(v), v);

  console.log('── ① 고쳐서 받는 것');
  const 좋음 = 기본 + 열쇠;
  const 받음 = {
    'https 그대로':              좋음,
    'webcal://':                 좋음.replace('https://', 'webcal://'),
    'WEBCAL:// 대문자':          좋음.replace('https://', 'WEBCAL://'),
    'http://':                   좋음.replace('https://', 'http://'),
    '홈스쿨(athome) 주소':       좋음.replace('academy.', 'athome.'),
    '앞뒤 공백·줄바꿈':          '  \n' + 좋음 + '\n ',
    '큰따옴표':                  '"' + 좋음 + '"',
    '굽은 따옴표':               '\u201c' + 좋음 + '\u201d',
    '앞에 설명 글':              '달력 주소: ' + 좋음,
    '뒤에 쉼표·괄호':            '(' + 좋음 + '),',
    '보이지 않는 글자(zero-width)': '\u200b' + 좋음 + '\ufeff',
    '줄바꿈 두 번(주소 두 개 → 첫째)': 좋음 + '\n' + 좋음,
  };
  for (const [이름, v] of Object.entries(받음)) {
    const r = await 검사(v);
    ok(r && r.url === (/athome/.test(v) ? 좋음.replace('academy.', 'athome.') : 좋음), `받는다 — ${이름}`, JSON.stringify(r));
  }

  console.log('\n── ② 거르고 이유를 알려 주는 것');
  const 거름 = {
    '다른 서버':    ['https://evil.example.com/Calendar/Calendar_Subscription.aspx?data=abc', /evil\.example\.com/],
    '닮은 서버':    ['https://academy.abeka.com.evil.com/Calendar/Calendar_Subscription.aspx?data=abc', /academy\.abeka\.com\.evil\.com/],
    '다른 아베카 서버': ['https://store.abeka.com/Calendar/Calendar_Subscription.aspx?data=abc', /store\.abeka\.com/],
    '다른 길':      ['https://academy.abeka.com/Calendar/Other.aspx?data=abc', /Other\.aspx/],
    'data 가 없음': ['https://academy.abeka.com/Calendar/Calendar_Subscription.aspx?id=abc', /data=/],
    '다른 항목 붙음': [기본 + 열쇠 + '&type=ics', /type/],
    '이상한 글자':  [기본 + 'abc\u2026def', /U\+2026/],
    '주소 아님':    ['그냥 글자', /webcal:\/\/|https:\/\//],
    '빈 값':        ['   ', /붙여 넣어/],
  };
  for (const [이름, [v, 말]] of Object.entries(거름)) {
    const r = await 검사(v);
    ok(r && !r.url && 말.test(r.err || ''), `거르고 이유를 말한다 — ${이름}`, JSON.stringify(r));
  }
  const r열쇠 = await 검사(기본 + 'SECRETKEYVALUE123' + '&type=ics');
  ok(r열쇠 && !/SECRETKEYVALUE123/.test(r열쇠.err), '안내 글에 비밀 열쇠(data= 뒤의 값)가 들어가지 않는다', r열쇠 && r열쇠.err);

  console.log('\n── ③ 저장 단추');
  {
    await pg.evaluate(() => {
      window.__DB.communities[0].abeka_enabled = true;
      window.__DB['rpc:abeka_link_info'] = [{ has_link: false, reading_group: null }];
      abekaStudentId = 's1'; abekaStaff = true; abekaHostId = 'abeka-page';
      document.getElementById('abeka-page') || document.body.insertAdjacentHTML('beforeend', '<div id="abeka-page"></div>');
      abekaRerender();
    });
    // 고쳐 받는 경우 — 서버에는 다듬은 주소가 간다
    await pg.evaluate((v) => { document.getElementById('abk-url').value = v; window.__rpc.length = 0; abekaSync = async () => {}; }, '"' + 좋음.replace('https://', 'webcal://') + '" ');
    await pg.evaluate(() => abekaSaveUrl()); await pg.waitForTimeout(150);
    const c = await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_set_link').map(x => x.args));
    ok(c.length === 1 && c[0].p_url === 좋음 && c[0].p_student === 's1', '따옴표·webcal 이 붙은 글도 다듬어서 서버에 보낸다', JSON.stringify(c).replace(/ZXh[^"]*/, '…'));
    // 안 되는 경우 — 서버에 보내지 않는다
    await pg.evaluate((v) => { abekaEditUrl = true; abekaRerender(); document.getElementById('abk-url').value = v; window.__rpc.length = 0; }, 'https://evil.example.com/x?data=abc');
    await pg.evaluate(() => abekaSaveUrl()); await pg.waitForTimeout(150);
    ok((await pg.evaluate(() => window.__rpc.filter(x => x.name === 'abeka_set_link').length)) === 0, '다른 서버 주소는 서버에 보내지도 않는다');
    ok(await pg.evaluate(() => /evil\.example\.com/.test(document.body.innerText)), '왜 안 되는지가 화면에 나온다');
  }

  await b.close();
  done();
})();
