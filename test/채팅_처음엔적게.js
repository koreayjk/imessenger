//  ⬆️ 방을 열 때는 적게, 위로 올리면 저절로 더
//
//  선교사님: 「카톡은 방 들어가면 일정한 것만 먼저 부르고, 스크롤해서
//             올라가면 이전 것을 불러서 보여주던데 그게 좋지 않아?」
//
//  맞습니다. 운영 자료로 쟀습니다 (IntoGen · 999개짜리 방) —
//      최신 200개 → 149 KB
//      최신  60개 →  46 KB
//  103KB 를 **글이 보이기 전에** 받고 있었습니다. 이 컨테이너는 회선이
//  빨라 차이가 작지만(3.5MB/s), 쓰시는 분들은 휴대폰입니다.
//  4G 에서 149KB 는 0.3~0.6초, 46KB 는 0.1~0.2초입니다.
//
//  ⚠️ 단추를 없애지 않았습니다. 저절로 불러오는 것이 안 되는 자리가
//     있고(스크롤이 짧은 방·키보드로 올릴 때), 눌러서 가져오는 쪽이
//     확실합니다. 띠가 있으면 불러오는 중인지도 보입니다.
//
//  재는 것:
//   ① 방을 열 때 60개만 받는다 (200개가 아니다)
//   ② 60개를 꽉 채워 오면 '더 있을 수 있다' 로 본다
//   ③ 60개가 안 되면 '맨 처음이에요' 가 뜬다
//   ④ 위로 올리면 **저절로** 이전 글을 불러온다
//   ⑤ 귀는 한 번만 단다 — 방을 바꿔도 겹치지 않는다
//     (겹치면 한 번 올릴 때 여러 묶음이 한꺼번에 들어온다)
//   ⑥ 이미 불러오는 중이면 또 부르지 않는다
//   ⑦ [이전 글 더 보기] 단추는 그대로 있다
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

(async () => {
const b = await launch();

console.log('\n① 방을 열 때 몇 개를 받는가');
{
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  ok(/const MSG_FIRST = 60;/.test(src), '첫 묶음은 60개', (src.match(/const MSG_FIRST = \d+/)||[])[0]);
  ok(/const MSG_PAGE = 200;/.test(src), '[이전 글] 한 묶음은 200개 그대로');
  ok(/\.limit\(MSG_FIRST\)/.test(src), '방을 열 때 MSG_FIRST 만큼만 받는다');
  ok(/olderMaybe = \(msgsDesc \|\| \[\]\)\.length >= MSG_FIRST/.test(src),
     '더 있는지도 첫 묶음 크기로 본다 ← MSG_PAGE 로 보면 60개를 꽉 채워도 「없다」가 된다');
  ok(/149 ?KB|149 kB/.test(src) && /46 ?KB|46 kB/.test(src),
     '왜 줄였는지 잰 값을 적어 두었다');
}

console.log('\n②③⑦ 더 있을 때 · 없을 때');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const ch = channels[0];
    const mk = (n) => Array.from({ length: n }, (_, i) => ({
      id: 'm' + i, channel_id: ch.id, sender_id: 'other', sender_name: '홍길동',
      text: '글 ' + i, created_at: new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString(),
    }));
    const out = {};
    setMode('chat');

    //  (가) 방에 글이 많다 — 60개를 꽉 채워 온다
    window.__DB.messages = mk(300);
    await openChannel(ch.id);
    await new Promise(r => setTimeout(r, 500));
    out.many = { 받은수: document.querySelectorAll('.msg-row').length,
                 더있나: olderMaybe,
                 단추: !!document.getElementById('msg-older-btn') };

    //  (나) 방에 글이 적다 — 맨 처음이라고 알려 준다
    window.__DB.messages = mk(12);
    await openChannel(ch.id);
    await new Promise(r => setTimeout(r, 500));
    const bar = document.getElementById('msg-older-bar');
    out.few = { 받은수: document.querySelectorAll('.msg-row').length,
                더있나: olderMaybe,
                단추: !!document.getElementById('msg-older-btn'),
                띠: bar ? bar.innerText.trim() : '' };
    return out;
  });
  ok(r.many.받은수 === 60, '글이 300개인 방에서 60개만 받는다 (200개가 아니다)', r.many.받은수);
  ok(r.many.더있나 === true, '더 있다고 본다', String(r.many.더있나));
  ok(r.many.단추 === true, '[이전 글 더 보기] 단추가 있다');

  ok(r.few.받은수 === 12, '글이 12개면 12개만', r.few.받은수);
  ok(r.few.더있나 === false, '더 없다고 본다', String(r.few.더있나));
  ok(r.few.단추 === false, '그때는 단추가 없다');
  ok(/맨 처음|Beginning/.test(r.few.띠), '「맨 처음이에요」 라고 알려 준다', r.few.띠);
  await pg.close();
}

console.log('\n④⑥ 위로 올리면 저절로');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const ch = channels[0];
    window.__DB.messages = Array.from({ length: 300 }, (_, i) => ({
      id: 'm' + i, channel_id: ch.id, sender_id: 'other', sender_name: '홍길동',
      text: '글 ' + i, created_at: new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString(),
    }));
    setMode('chat');
    await openChannel(ch.id);
    await new Promise(r => setTimeout(r, 500));
    const area = document.getElementById('msg-area');
    const before = document.querySelectorAll('.msg-row').length;

    //  위로 올린다
    area.scrollTop = 0;
    area.dispatchEvent(new Event('scroll'));
    await new Promise(r => setTimeout(r, 700));
    const after = document.querySelectorAll('.msg-row').length;

    //  ⑥ 불러오는 중에 또 올려도 겹쳐 부르지 않는다
    olderBusy = true;
    const n0 = document.querySelectorAll('.msg-row').length;
    area.scrollTop = 0; area.dispatchEvent(new Event('scroll'));
    await new Promise(r => setTimeout(r, 400));
    const n1 = document.querySelectorAll('.msg-row').length;
    olderBusy = false;

    return { before, after, n0, n1 };
  });
  ok(r.before === 60, '처음엔 60개', r.before);
  ok(r.after > r.before, '위로 올리니 **저절로** 더 들어왔다 ← 단추를 안 눌렀다',
     r.before + ' → ' + r.after);
  ok(r.after === 260, '한 묶음(200개)이 들어왔다', r.after);
  ok(r.n1 === r.n0, '불러오는 중이면 또 부르지 않는다', r.n0 + ' → ' + r.n1);
  await pg.close();
}

console.log('\n⑤ 귀는 한 번만');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const ch = channels[0], ch2 = channels[1] || channels[0];
    window.__DB.messages = Array.from({ length: 300 }, (_, i) => ({
      id: 'm' + i, channel_id: ch.id, sender_id: 'other', sender_name: '홍길동',
      text: '글 ' + i, created_at: new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString(),
    })).concat(Array.from({ length: 300 }, (_, i) => ({
      id: 'x' + i, channel_id: ch2.id, sender_id: 'other', sender_name: '홍길동',
      text: '다른방 ' + i, created_at: new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString(),
    })));
    setMode('chat');
    //  방을 여러 번 오간다
    for (const id of [ch.id, ch2.id, ch.id, ch2.id, ch.id]) {
      await openChannel(id);
      await new Promise(r => setTimeout(r, 250));
    }
    const area = document.getElementById('msg-area');
    const before = document.querySelectorAll('.msg-row').length;
    //  한 번 올린다 — 귀가 여러 개면 여러 묶음이 한꺼번에 들어온다
    area.scrollTop = 0;
    area.dispatchEvent(new Event('scroll'));
    await new Promise(r => setTimeout(r, 900));
    return { before, after: document.querySelectorAll('.msg-row').length };
  });
  ok(r.before === 60, '방을 다섯 번 오가도 처음엔 60개', r.before);
  ok(r.after === 260,
     '한 번 올리면 **한 묶음만** 들어온다 ← 귀가 겹치면 여러 묶음이 쏟아진다',
     r.before + ' → ' + r.after);
  await pg.close();
}

await b.close();
done();
})();
