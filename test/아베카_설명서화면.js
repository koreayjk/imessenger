// 📘 아베카 글 설명서 — 사용법 강의 칸 안에서 열린다
//
//  선교사님 말씀: 「사용법 강의에 넣어줘」. 설명서 파일(docs/아베카_선생님_설명서.md)을
//  앱이 그대로 가져와 보여 준다. 재는 것:
//   ① 아베카를 켠 공동체에서만 카드가 보이나 (안 쓰는 곳엔 군더더기)
//   ② 누르면 실제 설명서가 열리고 제목·표·목록이 제대로 그려지나
//   ③ 파일에 스크립트가 들어 있어도 돌지 않나
//   ④ 첫 주소가 안 되면 공개 주소로 다시 시도하나, 둘 다 안 되면 사실대로 말하나
//   ⑤ 영어 화면에는 한글 안내가 아니라 영어 안내가 나오나
const fs = require('fs');
const path = require('path');
const { launch, openApp, ok, done } = require('./_harness');
const MD = fs.readFileSync(path.join(__dirname, '..', 'docs', '아베카_선생님_설명서.md'), 'utf8');

async function setup(b, o = {}) {
  const pg = await openApp(b, { as: 'teacher' });
  await pg.evaluate(([enabled, md, mode]) => {
    abekaEnabled = enabled;
    schoolSection = 'ops'; schoolSubMode = 'lecture';
    guideLinks = {}; guideSel = null; guideEdit = false; guideManual = null;
    document.getElementById('school-main') || document.body.insertAdjacentHTML('beforeend', '<div id="school-main"></div>');
    window.__urls = [];
    window.fetch = async (u) => {
      window.__urls.push(String(u));
      if (mode === 'fail') return { ok: false, status: 404, text: async () => '' };
      if (mode === 'second' && !/^https:/.test(String(u))) return { ok: false, status: 404, text: async () => '' };
      return { ok: true, status: 200, text: async () => md };
    };
  }, [o.enabled !== false, o.md === undefined ? MD : o.md, o.mode || 'ok']);
  return pg;
}
const 열기 = async (pg) => { await pg.evaluate(async () => { renderLectureMain(); }); await pg.waitForTimeout(100); };
const 누르기 = async (pg) => { await pg.evaluate(async () => { await openManual('abeka'); }); await pg.waitForTimeout(150); };

(async () => {
  console.log('\n══ 아베카 글 설명서 (사용법 강의 안) ══\n');
  const b = await launch();

  console.log('── ① 카드는 아베카를 켠 공동체에만');
  {
    let pg = await setup(b, { enabled: true }); await 열기(pg);
    ok(await pg.evaluate(() => !!document.querySelector('[data-manual="abeka"]')), '아베카를 켜면 설명서 카드가 보인다');
    await pg.close();
    pg = await setup(b, { enabled: false }); await 열기(pg);
    ok(await pg.evaluate(() => !document.querySelector('[data-manual="abeka"]') && !/글로 보는 설명서/.test(document.getElementById('school-main').innerText)),
       '안 쓰는 공동체에는 카드도 제목도 없다');
    await pg.close();
  }

  console.log('\n── ② 열면 진짜 설명서가 그려진다');
  {
    const pg = await setup(b); await 열기(pg); await 누르기(pg);
    const r = await pg.evaluate(() => {
      const m = document.querySelector('#school-main .mnl');
      return m ? { h2: [...m.querySelectorAll('.mnl-h2')].map(x => x.textContent), tables: m.querySelectorAll('table').length,
        rows: m.querySelectorAll('table tbody tr').length, li: m.querySelectorAll('li').length, bold: m.querySelectorAll('b').length,
        raw: /\*\*|\| ---|^#{2,3} /m.test(m.innerText), txt: m.innerText } : null;
    });
    ok(r && r.h2.length >= 7, '큰 제목이 여럿 그려진다', r && r.h2.length);
    ok(r && r.h2.some(x => /읽기|켜기/.test(x)) && r.h2.some(x => /안 될 때/.test(x)), '「켜기」와 「안 될 때」 장이 있다');
    ok(r && r.tables >= 3 && r.rows >= 15, '표가 표로 그려진다 (점수표·오류표 …)', r && `표 ${r.tables} · 줄 ${r.rows}`);
    ok(r && r.li >= 15 && r.bold >= 10, '목록과 굵은 글씨가 그려진다', r && `li ${r.li} · b ${r.bold}`);
    ok(r && !r.raw, '**·|---|## 같은 표시가 그대로 남지 않는다');
    const 점수표 = await pg.evaluate(() => [...document.querySelectorAll('#school-main .mnl td')].map(x => x.textContent));
    ok(점수표.includes('A+') && 점수표.includes('F') && 점수표.includes('99–100'), '점수 → 등급표가 들어 있다');
    ok(!/Calendar_Subscription\.aspx\?data=[A-Za-z0-9%+/=_.~-]{16,}/.test(r.txt), '설명서에 실제 달력 주소가 없다');
    ok(await pg.evaluate(() => /← 강의 목록/.test(document.querySelector('#school-main').innerText)), '「강의 목록」으로 돌아가는 단추가 있다');
    await pg.evaluate(() => closeManual()); await pg.waitForTimeout(80);
    ok(await pg.evaluate(() => !!document.querySelector('[data-manual="abeka"]') && !document.querySelector('.mnl')), '돌아가면 목록이 다시 나온다');
    await pg.close();
  }

  console.log('\n── ③ 파일에 스크립트가 있어도 돌지 않는다');
  {
    const evil = '# 제목\n\n## 장\n\n<img src=x onerror="window.__pwn=1"> **굵게** <script>window.__pwn=2</script>\n\n| a | b |\n| - | - |\n| <b onmouseover="window.__pwn=3">x</b> | y |\n';
    const pg = await setup(b, { md: evil }); await 열기(pg); await 누르기(pg); await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => ({ pwn: window.__pwn || 0, img: document.querySelectorAll('#school-main .mnl img, #school-main .mnl script').length,
      onev: [...document.querySelectorAll('#school-main .mnl *')].some(e => [...e.attributes].some(a => /^on/i.test(a.name))),
      bold: document.querySelectorAll('#school-main .mnl p b').length }));
    ok(r.pwn === 0 && r.img === 0 && !r.onev, '스크립트·이미지·이벤트가 하나도 살아나지 않는다', JSON.stringify(r));
    ok(r.bold === 1, '그래도 정상적인 굵은 글씨는 먹는다');
    await pg.close();
  }

  console.log('\n── ④ 가져오기 실패');
  {
    let pg = await setup(b, { mode: 'second' }); await 열기(pg); await 누르기(pg);
    const urls = await pg.evaluate(() => window.__urls);
    ok(urls.length === 2 && !/^https:/.test(urls[0]) && /^https:\/\/koreayjk\.github\.io\/imessenger\/docs\//.test(urls[1]),
       '첫 주소가 안 되면 공개 주소로 다시 시도한다', urls.join(' | '));
    ok(await pg.evaluate(() => !!document.querySelector('#school-main .mnl')), '두 번째로 가져와 보여 준다');
    await pg.close();
    pg = await setup(b, { mode: 'fail' }); await 열기(pg); await 누르기(pg);
    const txt = await pg.evaluate(() => document.getElementById('school-main').innerText);
    ok(/설명서를 불러오지 못했어요/.test(txt) && !(await pg.evaluate(() => !!document.querySelector('.mnl'))), '둘 다 안 되면 사실대로 말한다');
    await pg.close();
    pg = await setup(b, { md: '<html>404 not found</html>' }); await 열기(pg); await 누르기(pg);
    ok(/설명서를 불러오지 못했어요/.test(await pg.evaluate(() => document.getElementById('school-main').innerText)), '엉뚱한 페이지(제목 없는 글)가 오면 설명서로 착각하지 않는다');
    await pg.close();
  }

  console.log('\n── ⑤ 영어 화면');
  {
    const pg = await setup(b);
    await pg.evaluate(() => { APP_LANG = 'en'; });
    await 열기(pg);
    const k = (s) => /[가-힣]/.test(s);
    const 목록 = await pg.evaluate(() => document.getElementById('school-main').innerText);
    ok(/Written manuals/.test(목록) && /Abeka progress tracker/.test(목록), '영어 목록에 카드 이름이 영어로 나온다');
    await 누르기(pg);
    const 머리 = await pg.evaluate(() => { const m = document.querySelector('#school-main .mnl'); const c = document.querySelector('#school-main').cloneNode(true); c.querySelectorAll('.mnl').forEach(x => x.remove()); return c.innerText; });
    ok(!k(머리), '영어 화면 — 설명서 본문 밖에는 한글이 없다', 머리.match(/.{0,10}[가-힣].{0,10}/));
    ok(/This manual is written in Korean/.test(머리), '한국어 설명서라고 영어로 알려 준다');
    await pg.close();
  }

  await b.close();
  done();
})().catch(e => { console.error(e); process.exit(1); });
