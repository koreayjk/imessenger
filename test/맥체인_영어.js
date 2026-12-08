//  📖 맥체인 성경읽기 — 영어 화면에서도 영어로
//
//  선교사님: 「이거 영어로 안보인다는데」 (맥체인 위젯 사진과 함께)
//
//  재 보니 MCCHEYNE 표가 **한글 약자만** 들고 있었습니다 — 「대하8」
//  「요삼1」 「합3」 「눅22」. 위젯은 그걸 그대로 찍었습니다. 그래서 앱을
//  영어로 쓰는 분에게도 한글로 보였습니다. 제목과 「오늘의 4구절」 은
//  영어로 나오는데 정작 **읽을 구절만** 한글이었습니다.
//
//  ⚠️ 표를 영어로 한 벌 더 만들지 않았습니다. 365일 × 4구절을 두 벌 두면
//     한쪽만 고쳐져 어긋납니다. **약자만 바꿔 끼웁니다.**
//     주소를 만드는 getMcCheyneUrl() 에 이미 한글→영어 대응표가 있었습니다.
//     그 표를 한 곳으로 모아 화면에서도 같이 씁니다.
//
//  재는 것:
//   ① 한글 화면은 전과 똑같다 (건드리지 않았다)
//   ② 영어 화면은 영어로 나온다
//   ③ ⚠️ **365일 × 4구절 전부** 바뀐다 — 하나라도 빠지면 그날 한글이 보인다
//   ④ 긴 약자를 먼저 본다 (요삼1 이 요한복음이 되면 안 된다)
//   ⑤ 장·절 모양(1:1-38 · 9-10 · 36,45)은 그대로 둔다
//   ⑥ 바이블게이트웨이 주소는 전과 같다 (고치면서 링크가 깨지면 안 된다)
//   ⑦ 위젯 화면에 영어로 그려진다
const { launch, openApp, ok, done } = require('./_harness');

(async () => {
const b = await launch();
const pg = await openApp(b, { as:'teacher' });

// ── ①② 한글 · 영어 ────────────────────────────────────────
console.log('\n① 한글 화면은 그대로');
{
  const r = await pg.evaluate(() => {
    APP_LANG = 'ko';
    return ['대하8','요삼1','합3','눅22','눅1:1-38','창9-10','렘36,45'].map(x => mcRefLabel(x));
  });
  ok(r.join(',') === '대하8,요삼1,합3,눅22,눅1:1-38,창9-10,렘36,45'.replace('렘36,45','렘36,45'),
     '한글은 적힌 그대로 나온다', r.join(' · '));
}

console.log('\n② 영어 화면');
{
  const r = await pg.evaluate(() => {
    APP_LANG = 'en';
    const out = {};
    [['대하8','2 Chr 8'],['요삼1','3 John 1'],['합3','Hab 3'],['눅22','Luke 22'],
     ['삼상17','1 Sam 17'],['고전13','1 Cor 13'],['살후2','2 Thess 2'],
     ['시119:1-24','Ps 119:1-24'],['창9-10','Gen 9-10'],['렘36,45','Jer 36,45'],
     ['아4','Song 4'],['옵1','Obad 1'],['몬1','Phlm 1']].forEach(([k, want]) => {
      out[k] = { got: mcRefLabel(k), want };
    });
    return out;
  });
  Object.entries(r).forEach(([k, v]) =>
    ok(v.got === v.want, `${k} → ${v.want}`, v.got));
}

// ── ③ 365일 × 4구절 전부 ──────────────────────────────────
console.log('\n③ 한 해 전부 — 하나라도 빠지면 그날 한글이 보인다');
{
  const r = await pg.evaluate(() => {
    APP_LANG = 'en';
    const bad = [];
    let count = 0;
    MCCHEYNE.forEach((day, i) => day.forEach(ref => {
      count++;
      const out = mcRefLabel(ref);
      //  한글이 한 글자라도 남아 있으면 안 된다
      if (/[가-힣]/.test(out)) bad.push((i + 1) + '일 ' + ref + ' → ' + out);
    }));
    return { count, days: MCCHEYNE.length, bad: bad.slice(0, 10), badCount: bad.length };
  });
  ok(r.days >= 365, '한 해치가 들어 있다', r.days + '일');
  ok(r.count >= 1460, '구절이 365일 × 4개 있다', r.count + '개');
  ok(r.badCount === 0, '영어 화면에 한글이 한 글자도 안 남는다',
     r.badCount + '개 남음: ' + r.bad.join(' | '));
}

// ── ④ 긴 약자 먼저 ────────────────────────────────────────
console.log('\n④ 긴 약자를 먼저 본다');
{
  const r = await pg.evaluate(() => {
    APP_LANG = 'en';
    return {
      yosam: mcRefLabel('요삼1'),   // 요 를 먼저 보면 John 이 된다
      yoil:  mcRefLabel('요일3'),
      yoi:   mcRefLabel('요이1'),
      yo:    mcRefLabel('요21'),
      samsang: mcRefLabel('삼상1'), // 삼 만 보면 안 된다
      samha:   mcRefLabel('삼하1'),
      gojeon:  mcRefLabel('고전1'),
      gohu:    mcRefLabel('고후1'),
      daesang: mcRefLabel('대상1'),
      daeha:   mcRefLabel('대하1'),
    };
  });
  ok(r.yosam === '3 John 1', '요삼1 이 요한복음으로 안 샌다', r.yosam);
  ok(r.yoil === '1 John 3' && r.yoi === '2 John 1', '요일·요이도 제대로', r.yoil + ' / ' + r.yoi);
  ok(r.yo === 'John 21', '요한복음은 John', r.yo);
  ok(r.samsang === '1 Sam 1' && r.samha === '2 Sam 1', '삼상·삼하', r.samsang + ' / ' + r.samha);
  ok(r.gojeon === '1 Cor 1' && r.gohu === '2 Cor 1', '고전·고후', r.gojeon + ' / ' + r.gohu);
  ok(r.daesang === '1 Chr 1' && r.daeha === '2 Chr 1', '대상·대하', r.daesang + ' / ' + r.daeha);
}

// ── ⑤⑥ 장·절과 주소 ──────────────────────────────────────
console.log('\n⑤ 장·절 모양은 그대로');
{
  const r = await pg.evaluate(() => {
    APP_LANG = 'en';
    return ['눅1:1-38','출11:1-12:21','시119:145-176','창35-36','렘36,45','삿10:1-11:11']
      .map(x => mcRefLabel(x));
  });
  ok(r[0] === 'Luke 1:1-38', '1:1-38 그대로', r[0]);
  ok(r[1] === 'Exod 11:1-12:21', '장을 넘는 범위도 그대로', r[1]);
  ok(r[2] === 'Ps 119:145-176', '시편 긴 범위도', r[2]);
  ok(r[3] === 'Gen 35-36', '여러 장', r[3]);
  ok(r[4] === 'Jer 36,45', '쉼표로 나뉜 것', r[4]);
  ok(r[5] === 'Judg 10:1-11:11', '사사기 범위', r[5]);

  console.log('\n⑥ 바이블게이트웨이 주소는 전과 같다');
  const u = await pg.evaluate(() => ({
    ko: (APP_LANG = 'ko', getMcCheyneUrl('요삼1')),
    en: (APP_LANG = 'en', getMcCheyneUrl('요삼1')),
    daeha: getMcCheyneUrl('대하8'),
    range: getMcCheyneUrl('눅1:1-38'),
    unknown: getMcCheyneUrl('없는책9'),
  }));
  ok(/search=3\+John\+1/.test(u.en), '요삼1 → 3+John+1', u.en);
  ok(u.ko === u.en, '주소는 화면 언어와 상관없이 같다 ← 영어 성경 사이트다');
  ok(/search=2\+Chronicles\+8/.test(u.daeha), '대하8 → 2+Chronicles+8', u.daeha);
  ok(/search=Luke\+1:1-38/.test(u.range), '범위도 그대로 넘긴다', u.range);
  ok(/biblegateway/.test(u.unknown), '모르는 약자여도 안 터진다', u.unknown);
}

// ── ⑦ 위젯 화면 ──────────────────────────────────────────
console.log('\n⑦ 위젯에 그려지는 것');
{
  const r = await pg.evaluate(async () => {
    const strip = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.innerText.replace(/\s+/g,' '); };
    APP_LANG = 'en';
    const en = strip(await HOME_WIDGETS.mccheyne.render({}));
    APP_LANG = 'ko';
    const ko = strip(await HOME_WIDGETS.mccheyne.render({}));
    return { en, ko };
  });
  ok(!/[가-힣]/.test(r.en), '영어 위젯에 한글이 없다', r.en.slice(0, 80));
  ok(/M'Cheyne/.test(r.en), '제목도 영어', r.en.slice(0, 40));
  ok(/맥체인 성경읽기/.test(r.ko), '한글 위젯은 그대로', r.ko.slice(0, 40));
  ok(/[가-힣]/.test(r.ko), '한글 위젯에는 한글 구절이 나온다');
  await pg.close();
}

await b.close();
done();
})();
