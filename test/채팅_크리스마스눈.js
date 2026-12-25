// ❄️ 채팅방의 크리스마스 눈 — 켜지는 자리와 **안 켜져야 하는 자리**를 잽니다.
//
//  재미로 넣은 것이라 「되나」 보다 「안 될 때 제대로 안 되나」 가 더 중요합니다.
//  끝없이 도는 움직임은 배터리를 먹고, 멀미를 하는 분도 있습니다.
//
//  ⚠️ 글자로 찾지 않습니다. 천에 **실제로 칠해진 점**을 세고, 시계를 옮겨
//     철을 바꿔 가며 잽니다. 그래야 '그리는 코드를 지워도 통과' 하지 않습니다.
const path = require('path');
const { launch, openApp, ok, done } = require('./_harness.js');

//  천에 칠해진 점 수 (알파 > 8). 0 이면 아무것도 안 그린 것.
const PAINTED = () => {
  const cv = document.getElementById('xmas-snow');
  if (!cv || !cv.width) return 0;
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++;
  return n;
};

const STATE = () => {
  const cv = document.getElementById('xmas-snow');
  const btn = document.getElementById('snow-btn');
  const host = cv && cv.parentElement;
  const r = cv ? cv.getBoundingClientRect() : { width: 0, height: 0 };
  return {
    단추: btn ? getComputedStyle(btn).display : '없음',
    천: cv ? getComputedStyle(cv).display : '없음',
    돎: typeof _snowRaf !== 'undefined' ? _snowRaf !== 0 : null,
    송이: typeof _snowFlakes !== 'undefined' ? _snowFlakes.length : -1,
    넓이: Math.round(r.width), 높이: Math.round(r.height),
    쌓임: host ? getComputedStyle(host).isolation : '-',
    //  z-index 가 -1 이어야 말풍선 **뒤**로 갑니다. 0 이면 글을 덮습니다.
    층: cv ? getComputedStyle(cv).zIndex : '-',
  };
};

//  글이 가장 많은 방을 연다 (말풍선과 겹치는 모습을 재려면 글이 있어야 합니다)
const OPEN_BUSY = () => {
  try {
    const db = window.__DB, c = {};
    (db.messages || []).forEach((m) => { c[m.channel_id] = (c[m.channel_id] || 0) + 1; });
    const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    openChannel(best ? best[0] : channels[0].id);
    return true;
  } catch (e) { return String(e); }
};

async function openChat(b, o) {
  const pg = await openApp(b, o);
  await pg.evaluate(() => { try { setMode('chat'); } catch (e) {} });
  await pg.waitForTimeout(400);
  //  ⚠️ channels 는 let 이라 window 에 안 붙습니다. window.channels 로 보면
  //     늘 비어서 방이 안 열리고, 시험이 '눈이 없다' 로 통과해 버립니다.
  await pg.evaluate(OPEN_BUSY);
  await pg.waitForTimeout(1500);
  return pg;
}

(async () => {
  console.log('\n══ 채팅방 크리스마스 눈 ══\n');
  const b = await launch();

  // ── ① 크리스마스에 채팅방을 열면 ───────────────────────────────
  const pg = await openChat(b, { as: 'teacher', now: '2026-12-25T10:00:00' });
  const s = await pg.evaluate(STATE);

  ok(s.단추 === 'flex', '12월에는 눈 단추가 보인다', s.단추);
  ok(s.천 === 'block', '눈 천이 켜진다', s.천);
  ok(s.돎 === true, '눈이 돌고 있다', s.돎);
  ok(s.송이 >= 10, `눈송이가 ${s.송이}개 만들어졌다`, s.송이);

  //  ⚠️ <canvas> 는 width/height 속성(기본 300x150)이 CSS 크기로도 쓰여서,
  //     inset:0 만으로는 안 늘어납니다. 여기서 한 번 데었습니다 — 눈이
  //     왼쪽 위 작은 네모 안에서만 내렸습니다. 넓이를 꼭 잽니다.
  ok(s.넓이 > 300 && s.높이 > 300, `천이 채팅칸만큼 넓다 (${s.넓이}×${s.높이})`, `${s.넓이}×${s.높이}`);

  //  ⚠️ 말풍선 뒤로 가야 글을 읽을 수 있습니다.
  ok(s.층 === '-1', '눈이 말풍선 뒤에 깔린다 (z-index -1)', s.층);
  ok(s.쌓임 === 'isolate', '부모가 제 쌓임칸을 가진다 (안 그러면 -1 이 화면 밖으로 샌다)', s.쌓임);

  // ── ② 진짜로 움직이나 ─────────────────────────────────────────
  //  ⚠️ 처음엔 '칠해진 점 개수' 를 두 번 세어 견줬습니다. 틀린 자였습니다 —
  //     송이 수와 크기가 그대로니 **개수는 눈이 움직여도 거의 안 바뀝니다.**
  //     전체 시험을 돌릴 때 525 → 525 가 나와서 들통났습니다.
  //     바뀌는 것은 **자리**이니 송이의 y 를 직접 봅니다.
  const a1 = await pg.evaluate(PAINTED);
  ok(a1 > 0, `천에 눈이 그려져 있다 (점 ${a1}개)`, a1);

  const 자리 = () => pg.evaluate(() => (_snowFlakes || []).map((f) => Math.round(f.y)).join(','));
  const y1 = await 자리();
  //  느린 기계에서도 한 칸은 지나가도록 넉넉히 기다리되, 멈춰 있으면
  //  끝까지 안 바뀌므로 기다림을 늘려도 통과해 버리지 않습니다.
  let y2 = y1;
  for (let k = 0; k < 20 && y2 === y1; k++) { await pg.waitForTimeout(100); y2 = await 자리(); }
  ok(y2 !== y1, '눈송이가 아래로 내려갔다 (자리가 바뀜)', `${y1.slice(0, 40)} … 그대로`);

  //  내려가기만 하고 좌우로 안 흔들리면 눈이 아니라 빗줄기입니다.
  const 흔들 = await pg.evaluate(() => {
    const f = (_snowFlakes || [])[0];
    return f ? { 폭: Math.round(f.drift), 속도: Math.round(f.vy) } : null;
  });
  ok(흔들 && 흔들.폭 > 0 && 흔들.속도 > 0, `좌우로 흔들리며 내려온다 (폭 ${흔들 && 흔들.폭}, 속도 ${흔들 && 흔들.속도})`, JSON.stringify(흔들));

  // ── ③ 끄면 정말 멈추나 ───────────────────────────────────────
  await pg.evaluate(() => { try { snowToggle(); } catch (e) {} });
  await pg.waitForTimeout(500);
  const off = await pg.evaluate(() => ({
    천: getComputedStyle(document.getElementById('xmas-snow')).display,
    돎: _snowRaf !== 0,
    점: (() => { const cv = document.getElementById('xmas-snow');
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++; return n; })(),
    기억: localStorage.getItem('tcs_snow_off'),
  }));
  ok(off.천 === 'none', '끄면 천이 사라진다', off.천);
  ok(off.돎 === false, '끄면 도는 것도 멈춘다 (배터리)', off.돎);
  ok(off.점 === 0, '끄면 그려 둔 눈도 지운다', off.점);
  ok(off.기억 === '1', '끈 것을 이 기기가 기억한다', off.기억);

  await pg.evaluate(() => { try { snowToggle(); } catch (e) {} });
  await pg.waitForTimeout(700);
  const on = await pg.evaluate(() => ({ 천: getComputedStyle(document.getElementById('xmas-snow')).display, 돎: _snowRaf !== 0 }));
  ok(on.천 === 'block' && on.돎 === true, '다시 켜면 돌아온다', JSON.stringify(on));

  // ── ④ 휴대폰은 눈송이가 적어야 한다 ──────────────────────────
  const ph = await openChat(b, { as: 'teacher', now: '2026-12-25T10:00:00', viewport: { width: 390, height: 844 } });
  const sp = await ph.evaluate(STATE);
  ok(sp.돎 === true, '휴대폰에서도 내린다', sp.돎);
  ok(sp.송이 > 0 && sp.송이 < s.송이, `휴대폰은 눈송이가 적다 (${sp.송이} < ${s.송이})`, `${sp.송이} vs ${s.송이}`);

  // ── ⑤ 철이 아니면 아무것도 안 한다 ───────────────────────────
  const jl = await openChat(b, { as: 'teacher', now: '2027-07-15T10:00:00' });
  const sj = await jl.evaluate(STATE);
  ok(await jl.evaluate(() => snowSeason()) === false, '7월은 눈철이 아니다');
  ok(sj.단추 === 'none', '철이 아니면 단추를 아예 안 보여 준다', sj.단추);
  ok(sj.천 === 'none', '철이 아니면 천도 안 켠다', sj.천);
  ok(sj.돎 === false, '철이 아니면 아무것도 안 돈다', sj.돎);

  //  1월 6일까지는 겨울, 7일부터는 아니다 — 경계를 못 박아 둔다
  const edge = await jl.evaluate(() => ({
    십이월1: snowSeason(new Date('2026-12-01T12:00:00')),
    일월6: snowSeason(new Date('2027-01-06T12:00:00')),
    일월7: snowSeason(new Date('2027-01-07T12:00:00')),
    십일월30: snowSeason(new Date('2026-11-30T12:00:00')),
  }));
  ok(edge.십이월1 === true && edge.일월6 === true, '12월 1일 ~ 1월 6일은 눈철이다', JSON.stringify(edge));
  ok(edge.일월7 === false && edge.십일월30 === false, '1월 7일과 11월 30일은 아니다', JSON.stringify(edge));

  // ── ⑥ 움직임 줄이기를 켠 기기에서는 안 튼다 ──────────────────
  const ctx = await b.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 950 } });
  const rm = await ctx.newPage();
  await rm.route('**', (r) => {
    const u = r.request().url();
    return (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) ? r.continue() : r.abort();
  });
  await rm.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await rm.waitForTimeout(1200);
  const red = await rm.evaluate(() => {
    try { return { 줄이기: matchMedia('(prefers-reduced-motion: reduce)').matches, 틀까: snowWanted() }; }
    catch (e) { return { 오류: String(e) }; }
  });
  ok(red.줄이기 === true, '이 기기는 움직임 줄이기가 켜져 있다 (시험 밑판)', JSON.stringify(red));
  ok(red.틀까 === false, '움직임 줄이기면 눈을 안 튼다 (멀미·발작)', JSON.stringify(red));

  await b.close();
  done();
})();
