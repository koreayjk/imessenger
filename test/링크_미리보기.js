//  🔗 링크 미리보기 — 카톡에 붙였을 때 뜨는 카드
//
//  선교사님: 「카톡 미리보기 페이지 예쁘게 만들어줘」
//
//  index.html 에는 og 태그가 **하나도** 없었고(그래서 카톡에 주소만 밋밋하게
//  떴습니다), lp.html 에는 제목·설명만 있고 **그림이 없었습니다.**
//
//  ⚠️ 이건 틀려도 **조용히** 안 뜨는 종류입니다. 앱은 멀쩡히 돌고, 보내는
//     사람은 카드가 안 뜬 줄도 모릅니다. 그래서 재 둡니다.
//
//  재는 것:
//   ① og:image 가 **절대 주소**다 — './og.jpg' 면 카톡이 못 찾는다
//   ② 그림이 저장소에 있고 1200x630 이다 — 이 비율이라야 **큰 카드**로 뜬다
//      (정사각형에 가까우면 작은 썸네일로 쪼그라든다)
//   ③ 제목·설명·주소·종류·사이트이름·언어가 다 있다
//   ④ twitter:card 가 summary_large_image (없으면 작게 뜬다)
//   ⑤ 두 페이지가 같은 그림을 쓴다
//   ⑥ 그림이 너무 무겁지 않다 — 무거우면 카톡이 읽다 포기한다
const { ok, done } = require('./_harness');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const IMG = 'og-tcs.jpg';
const PAGES = ['index.html', 'lp.html'];

//  JPEG 머리에서 크기를 읽는다 (SOF 표시를 찾아간다)
function jpegSize(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xFF) { i++; continue; }
    const m = buf[i + 1];
    //  SOF0~SOF3 · SOF5~SOF7 · SOF9~SOF11 · SOF13~SOF15 가 크기를 담는다
    if ((m >= 0xC0 && m <= 0xCF) && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
const meta = (src, prop) => {
  const re = new RegExp('<meta[^>]*(?:property|name)="' + prop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*>', 'i');
  const tag = (src.match(re) || [''])[0];
  return (tag.match(/content="([^"]*)"/i) || [, ''])[1];
};

console.log('\n② 그림');
let dim = null;
{
  const p = path.join(ROOT, IMG);
  ok(fs.existsSync(p), `${IMG} 이 저장소에 있다`);
  if (fs.existsSync(p)) {
    const buf = fs.readFileSync(p);
    dim = jpegSize(buf);
    ok(!!dim && dim.w === 1200 && dim.h === 630,
       '1200x630 이다 ← 이 비율이라야 카톡에서 **큰 카드**로 뜬다',
       dim ? dim.w + 'x' + dim.h : '크기를 못 읽음');
    console.log('\n⑥ 무게');
    ok(buf.length < 1024 * 1024,
       '1MB 아래다 ← 무거우면 카톡이 읽다 포기한다', Math.round(buf.length / 1024) + 'KB');
    ok(buf.length > 10 * 1024, '빈 파일이 아니다', Math.round(buf.length / 1024) + 'KB');
  }
}

const imgs = [];
PAGES.forEach((f) => {
  console.log(`\n①③④ ${f}`);
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const img = meta(src, 'og:image');
  imgs.push(img);

  ok(/^https:\/\//.test(img),
     'og:image 가 절대 주소다 ← 상대 주소면 카톡이 그림을 못 찾아 글자만 뜬다', img || '(없음)');
  ok(img.includes(IMG), `그 카드(${IMG})를 가리킨다`, img || '(없음)');

  ok(!!meta(src, 'og:title').trim(), 'og:title 이 있다', meta(src, 'og:title'));
  ok(!!meta(src, 'og:description').trim(), 'og:description 이 있다', meta(src, 'og:description'));
  ok(/^https:\/\//.test(meta(src, 'og:url')), 'og:url 이 절대 주소다', meta(src, 'og:url'));
  ok(meta(src, 'og:type') === 'website', 'og:type 이 website 다', meta(src, 'og:type'));
  ok(meta(src, 'og:site_name') === 'TCS', 'og:site_name 이 있다', meta(src, 'og:site_name'));
  ok(meta(src, 'og:locale') === 'ko_KR', 'og:locale 이 한국어다', meta(src, 'og:locale'));

  //  카톡은 크기를 적어 두면 더 확실히 큰 카드로 그린다
  ok(meta(src, 'og:image:width') === '1200' && meta(src, 'og:image:height') === '630',
     'og:image 크기를 적어 두었다',
     meta(src, 'og:image:width') + 'x' + meta(src, 'og:image:height'));

  ok(meta(src, 'twitter:card') === 'summary_large_image',
     'twitter:card 가 summary_large_image 다 ← 없으면 작은 썸네일로 뜬다',
     meta(src, 'twitter:card'));

  ok(/카카오 개발자센터|캐시 초기화/.test(src),
     '옛 카드가 보일 때 어떻게 하는지 적어 두었다 (카톡은 주소를 오래 기억합니다)');
});

console.log('\n⑤ 두 페이지가 같은 그림을');
ok(imgs.length === 2 && imgs[0] === imgs[1],
   '같은 카드를 쓴다 ← 따로 두면 한쪽만 고치게 된다', imgs.join('  /  '));

done();
