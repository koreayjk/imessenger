//  ⚡ 채팅방 바꾸기 — 서버를 몇 번 '차례로' 다녀오는가
//
//  선교사님: 「채팅창에서 다른 채팅창을 누르면 한참있다가 바뀌어
//             왜케 느리지 체크해줘」
//
//  운영 서버에 붙여 재 봤습니다. **글이 8개뿐인 빈 방인데도 704ms** 였습니다.
//  서버 일 자체는 10~30ms 인데, 한 번 다녀오는 데 80~150ms 가 듭니다.
//  그걸 **다섯 번 차례로** 하고 있었습니다 —
//      공지배너 → 메시지 → 리액션 → 읽음표시 → 읽음쓰기 → 그제서야 그리기
//
//  고친 뒤 같은 방 214ms (3.3배), 다른 방 402ms → 182ms.
//  차례로 다녀오는 단계가 5 → 2 로 줄었습니다.
//
//  ⚠️ 이 시험이 지키는 것은 **'차례로 기다리는 것'을 다시 늘리지 않는 것**
//     입니다. 밀리초를 재면 기계가 바쁠 때마다 들쭉날쭉해서 못 믿습니다.
//     그래서 '몇 번 차례로 기다리는가' 를 셉니다 — 그게 곧 시간입니다.
//
//  재는 것:
//   ① 방을 열 때 질의를 한꺼번에 보낸다 (차례로 기다리는 단계가 2 이하)
//   ② 공지 배너를 기다리지 않는다
//   ③ 리액션·읽음표시·투표를 한꺼번에 보낸다
//   ④ 읽음 쓰기는 **그린 뒤에** 한다 — 그래도 꼭 한다
//   ⑤ 그려지는 것은 전과 똑같다 (빨라지느라 빠뜨리면 안 된다)
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

(async () => {
const b = await launch();

// ── ①②③ 코드 모양 ────────────────────────────────────────
console.log('\n① 차례로 기다리는 단계 세기');
{
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  const i = src.indexOf('async function openChannel');
  const j = src.indexOf('// 리액션 새로고침', i);
  const body = src.slice(i, j);
  //  주석 줄은 뺀다 — 주석에 적힌 await 는 기다리지 않는다
  const code = body.split('\n').filter(l => !/^\s*(\/\/|\*)/.test(l)).join('\n');
  const awaits = (code.match(/await /g) || []).length;
  //  실시간 구독 안쪽(payload 처리)의 await 둘은 방을 열 때 도는 것이 아니다
  //   ⚠️ 전에는 '.subscribe()' 라는 **글자**가 있는지로 찾았습니다. 거기에
  //      상태 받는 함수를 넣어 '.subscribe((status) => …' 가 되자 못 찾아서,
  //      구독 안쪽 await 를 하나도 못 걸러 내고 3군데를 5군데로 셌습니다.
  //      (코드는 멀쩡했는데 시험만 깨졌습니다.) 글자 대신 **자리**로 찾습니다.
  const subAt = code.indexOf('realtimeSub = sb.channel');
  const inSub = subAt >= 0 ? ((code.slice(subAt).match(/await /g) || []).length) : 0;
  const blocking = awaits - inSub;
  ok(blocking <= 3, `방을 열 때 기다리는 곳이 ${blocking}군데 (전에는 5단계였다)`, blocking);

  console.log('\n② 공지 배너를 기다리지 않는다');
  ok(!/await sb\.from\('channels'\)\s*\.select\('announce_text/.test(code.replace(/\s+/g,' ')),
     '공지 배너를 await 로 기다리지 않는다');
  ok(/annP\.then\(/.test(code), '배너는 와서 고친다 (먼저 아는 값으로 그려 둔다)');
  ok(/const annP\s*=\s*sb\.from\('channels'\)/.test(code), '배너 질의를 맨 위에서 같이 보낸다');

  console.log('\n③ 리액션·읽음표시·투표를 한꺼번에');
  ok(/const \[reactRes, readRes, pvRes\] = await Promise\.all\(\[/.test(code),
     '세 가지를 Promise.all 로 함께 보낸다');
  ok(!/await sb\.from\('message_reactions'\)/.test(code),
     '리액션을 혼자 기다리지 않는다');
  ok(!/await sb\.from\('message_reads'\)\s*\.select/.test(code.replace(/\s+/g,' ')),
     '읽음표시를 혼자 기다리지 않는다');

  console.log('\n④ 읽음 쓰기는 그린 뒤에');
  //  ⚠️ 전에는 renderMessages(msgsWithReactions 라는 **글자 그대로**를 찾았습니다.
  //     글부터 그리게 고치면서 그 줄이 renderMessages((msgs||[]).map(...)) 로
  //     바뀌자, 말은 맞는데 시험만 깨졌습니다. 함수 이름으로 찾습니다.
  const iRender = code.indexOf('renderMessages(');
  const iMark   = code.indexOf('markAllRead(msgs');
  ok(iRender > 0 && iMark > iRender,
     '읽음 쓰기가 그리기 **뒤**에 온다 ← 앞에 있으면 그만큼 늦게 보인다',
     'render@' + iRender + ' markAllRead@' + iMark);
  ok(!/await markAllRead/.test(code), '읽음 쓰기를 기다리지 않는다');
  ok(/markAllRead\(msgs\|\|\[\]\)\.catch\(/.test(code),
     '그래도 **꼭 보낸다** (안 보내면 안읽음 숫자가 안 줄어든다)');
  ok(/맨 위에서 이미 보내 둔 것/.test(body) || /한꺼번에/.test(body),
     '왜 이렇게 했는지 적어 두었다');
}

// ── ⑤ 그려지는 것은 전과 같다 ──────────────────────────────
console.log('\n⑤ 빨라지느라 빠뜨린 것은 없는가');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const ch = channels[0];
    //  글 세 개 · 리액션 하나 · 읽음표시 하나 · 공지 한 줄
    window.__DB.messages = [
      { id:'m1', channel_id:ch.id, sender_id:'other', sender_name:'홍길동', text:'첫 글',
        created_at:'2026-12-01T01:00:00Z' },
      { id:'m2', channel_id:ch.id, sender_id:'me', sender_name:'김선생', text:'둘째 글',
        created_at:'2026-12-01T02:00:00Z' },
      { id:'m3', channel_id:ch.id, sender_id:'other', sender_name:'홍길동', text:'셋째 글',
        created_at:'2026-12-01T03:00:00Z' },
    ];
    window.__DB.message_reactions = [{ id:'r1', message_id:'m2', member_id:'other', emoji:'👍' }];
    window.__DB.message_reads = [{ id:'rd1', message_id:'m2', member_id:'other' }];
    window.__DB.channel_members = [{ channel_id:ch.id, member_id:'me' },
                                   { channel_id:ch.id, member_id:'other' }];
    const row = window.__DB.channels.find(c => c.id === ch.id);
    if (row) row.announce_text = '공지입니다';
    window.__ins = []; window.__upd = [];

    setMode('chat');
    await openChannel(ch.id);
    await new Promise(r => setTimeout(r, 600));

    const box = document.getElementById('messages') || document.body;
    const txt = box.innerText;
    const writes = (window.__ins||[]).concat(window.__upd||[]);
    return {
      rows: document.querySelectorAll('.msg-row').length,
      txt,
      reaction: /👍/.test(document.body.innerText),
      announce: /공지입니다/.test(document.body.innerText),
      name: (document.getElementById('ch-name')||{}).textContent || '',
      readWrites: writes.filter(w => w.t === 'message_reads').length,
    };
  });
  ok(r.rows === 3, '글 세 개가 다 그려진다', r.rows);
  ok(/첫 글/.test(r.txt) && /셋째 글/.test(r.txt), '글 내용이 나온다');
  ok(r.reaction, '리액션도 같이 그려진다 (같이 보내도 빠지지 않는다)');
  ok(r.announce, '공지 배너도 나온다 (기다리지 않아도)');
  ok(!!r.name.trim(), '방 이름이 머리글에 적힌다', r.name);
  ok(r.readWrites >= 1, '읽음 표시가 **써진다** (그린 뒤라도 꼭 쓴다)', r.readWrites + '번');
  await pg.close();
}

// ── ⑧ 글부터 그리고 리액션·읽음은 나중에 ───────────────────
//
//  두 번째로 재 보니, 한꺼번에 보내도 **리액션과 읽음을 다 받은 뒤에야**
//  그리고 있었습니다. 글이 다 와 있는데 100ms 를 더 기다린 셈입니다.
//  글이 눈에 보이기까지 — 265ms → 101ms (운영 서버에서 쟀습니다).
//
//  ⚠️ 읽음 수는 **내가 보낸 글에만** 붙습니다 (msgHtml 의 if (isMine)).
//     그런데 200개 전부의 읽음을 받고 있었습니다. 운영 자료로 재 보니
//     누구나 1,939줄(79KB)을 받는데 쓰는 건 자기 글 것뿐이라, 글을 적게
//     쓴 사람은 92%를 받아서 버렸습니다.
console.log('\n⑧ 글부터 그리고, 리액션·읽음은 와서 채운다');
{
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  const i = src.indexOf('async function openChannel');
  const j = src.indexOf('// 리액션 새로고침', i);
  const code = src.slice(i, j).split('\n').filter(l => !/^\s*(\/\/|\*)/.test(l)).join('\n');

  const iRender = code.indexOf('renderMessages(');
  const iFetch  = code.indexOf('await Promise.all([');
  ok(iRender > 0 && iFetch > iRender,
     '그리기가 리액션·읽음 **받기보다 먼저** 온다', 'render@' + iRender + ' fetch@' + iFetch);
  ok(/renderMessages\(\(msgs\|\|\[\]\)\.map\(m => \(\{ \.\.\.m, reactions: \[\] \}\)\), \{\}\)/.test(code),
     '처음엔 리액션·읽음 없이 글만 그린다');
  ok(/paintReactions\(reactionsMap, msgIds\)/.test(code) && /paintReadLabels\(readMap, myIds\)/.test(code),
     '와서 그 자리에 끼워 넣는다 (전체를 다시 안 그린다 — 보던 자리가 안 튄다)');
  ok(/const myIds = \(msgs\|\|\[\]\)\.filter\(m => m\.sender_id === ME\.id\)/.test(code),
     '읽음은 **내가 보낸 글만** 받는다 ← 200개 다 받으면 92%를 버린다');
  ok(/in\('message_id', myIds\)/.test(code), '읽음 질의에 내 글 id 만 넣는다');
  ok(/currentChannel\.id !== id\) return/.test(code),
     '그 사이 다른 방으로 옮겼으면 그 방 화면을 안 건드린다');
  ok(/function paintReactions/.test(src) && /function paintReadLabels/.test(src),
     '칠하는 일을 따로 떼어 두 곳(처음 열 때·실시간 갱신)이 같은 것을 쓴다');
}

// ── ⑨ 나중에 채워도 빠지는 것이 없는가 ─────────────────────
console.log('\n⑨ 나중에 채워도 다 나오는가');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const ch = channels[0];
    window.__DB.messages = [
      { id:'m1', channel_id:ch.id, sender_id:'other', sender_name:'홍길동', text:'남이 쓴 글',
        created_at:'2026-12-01T01:00:00Z' },
      { id:'m2', channel_id:ch.id, sender_id:'me', sender_name:'김선생', text:'내가 쓴 글',
        created_at:'2026-12-01T02:00:00Z' },
    ];
    window.__DB.message_reactions = [{ id:'r1', message_id:'m1', member_id:'other', emoji:'👍' }];
    //  내 글(m2)을 두 사람이 읽었다
    window.__DB.message_reads = [{ id:'rd1', message_id:'m2', member_id:'other' },
                                 { id:'rd2', message_id:'m2', member_id:'other2' }];
    window.__DB.channel_members = [{ channel_id:ch.id, member_id:'me' },
                                   { channel_id:ch.id, member_id:'other' },
                                   { channel_id:ch.id, member_id:'other2' }];
    setMode('chat');
    await openChannel(ch.id);
    await new Promise(r => setTimeout(r, 700));
    const mine = document.querySelector('.msg-row[data-id="m2"]');
    return {
      rows: document.querySelectorAll('.msg-row').length,
      reaction: /👍/.test(document.body.innerText),
      readLabel: mine ? (mine.querySelector('.read-label')||{}).textContent || '' : '(없음)',
    };
  });
  ok(r.rows === 2, '글이 다 그려진다', r.rows);
  ok(r.reaction, '리액션이 **나중에 와서** 끼워진다', String(r.reaction));
  ok(/모두 읽음|All read/.test(r.readLabel),
     '내 글의 읽음 수도 나중에 채워진다 (둘 다 읽었으니 「모두 읽음」)', r.readLabel);
  await pg.close();
}

await b.close();
done();
})();
