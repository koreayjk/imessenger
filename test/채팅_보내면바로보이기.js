//  💬 보내면 바로 보이기
//
//  선교사님: 「채팅은 보내면 바로바로 보여져야하잖아.
//             근데 가끔 보내면 새로고침 해야 보인다고 하네」
//
//  까닭을 찾았습니다. 글을 보내는 자리가 이렇게 되어 있었습니다 —
//      const { data: ins } = await sb.from('messages').insert(...).select().single();
//      if (ins) appendMessage(ins);          ← ins 가 없으면 **아무것도 안 함**
//  else 가 없습니다. 글은 서버에 **저장되었는데** 그 답(ins)이 오는 길에
//  끊기면, 화면에 안 그려지고 잘못됐다는 말도 안 나옵니다. 새로고침하면
//  그제야 보입니다. 휴대폰에서 회선이 한 번 끊기면 그렇게 됩니다 —
//  「가끔」인 까닭입니다.
//
//  ⚠️ 글을 지레 그려 놓는 길(낙관적 표시)은 안 골랐습니다. 아직 저장도 안 된
//     글을 보여 주면, 안 간 글을 간 줄 알게 됩니다. 대신 **정말 저장됐는지
//     물어보고** 저장돼 있으면 그려 주고, 아니면 글을 돌려 드립니다.
//
//  재는 것:
//   ① 저장은 됐는데 답이 끊겼을 때 — 새로고침 없이 글이 보인다
//   ② 그때 글을 두 번 그리지 않는다
//   ③ 정말 못 보냈을 때 — 쓴 글을 돌려주고 알려 준다 (저절로 다시 보내진 않는다)
//   ④ 소켓이 끊겼다 붙으면 그 사이에 온 남의 글도 들어온다
//   ⑤ 겹쳐 받아도 두 번 안 그려진다 (gte 로 겹쳐 받으니 이게 중요하다)
//   ⑥ appendMessage 는 채팅칸 **안**에서만 겹침을 본다
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

(async () => {
const b = await launch();

console.log('\n① 저장은 됐는데 답이 끊겼다');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const ch = channels[0];
    window.__DB.messages = [{
      id:'m0', channel_id: ch.id, sender_id:'other', sender_name:'홍길동',
      text:'먼저 있던 글', created_at:'2026-12-01T00:00:00.000Z',
    }];
    setMode('chat');
    await openChannel(ch.id);
    await new Promise(r => setTimeout(r, 400));

    const inp = document.getElementById('msgInput');
    inp.value = '이 글이 보여야 합니다';
    //  저장은 되지만 답은 한 번 삼켜진다 — 회선이 끊긴 흉내
    window.__swallow = { table:'messages', times:1 };
    await sendMsg();
    await new Promise(r => setTimeout(r, 600));

    const rows = Array.from(document.querySelectorAll('#msg-area .msg-row'));
    const texts = rows.map(el => el.innerText);
    return {
      저장됨: (window.__DB.messages || []).some(m => m.text === '이 글이 보여야 합니다'),
      보이는수: texts.filter(x => x.includes('이 글이 보여야 합니다')).length,
      글칸: inp.value,
      전체줄수: rows.length,
    };
  });
  ok(r.저장됨, '서버에는 저장되었다 (흉내가 맞다)');
  ok(r.보이는수 === 1,
     '새로고침 없이 **화면에 보인다** ← 전에는 0개였다 (이게 고친 것)', r.보이는수 + '개');
  console.log('\n② 두 번 그리지 않는다');
  ok(r.보이는수 === 1, '한 번만 그려졌다 (겹쳐 받아도)', r.보이는수 + '개');
  ok(r.글칸 === '', '보내진 글이니 글칸은 비워 둔다', JSON.stringify(r.글칸));
  await pg.close();
}

console.log('\n③ 정말 못 보냈을 때');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const ch = channels[0];
    window.__DB.messages = [{
      id:'m0', channel_id: ch.id, sender_id:'other', sender_name:'홍길동',
      text:'먼저 있던 글', created_at:'2026-12-01T00:00:00.000Z',
    }];
    setMode('chat');
    await openChannel(ch.id);
    await new Promise(r => setTimeout(r, 400));

    const inp = document.getElementById('msgInput');
    inp.value = '안 가는 글';
    //  ⚠️ __err 는 저장도 안 됩니다 — 진짜 실패입니다
    window.__err = { table:'messages', e:{ message:'Failed to fetch' }, times: 3 };
    await sendMsg();
    await new Promise(r => setTimeout(r, 600));
    window.__err = null;

    const texts = Array.from(document.querySelectorAll('#msg-area .msg-row')).map(el => el.innerText);
    return {
      저장안됨: !(window.__DB.messages || []).some(m => m.text === '안 가는 글'),
      보이는수: texts.filter(x => x.includes('안 가는 글')).length,
      글칸: inp.value,
      알림: (document.body.innerText.match(/보내지 못[^\n]*/) || [''])[0],
    };
  });
  ok(r.저장안됨, '서버에 안 들어갔다 (흉내가 맞다)');
  ok(r.보이는수 === 0, '안 간 글을 간 것처럼 보여 주지 않는다', r.보이는수 + '개');
  ok(r.글칸 === '안 가는 글',
     '쓴 글을 **돌려준다** ← 다시 타이핑하지 않으시도록', JSON.stringify(r.글칸));
  ok(/보내지 못/.test(r.알림), '못 보냈다고 알려 준다', r.알림);
  await pg.close();
}

console.log('\n④⑤ 소켓이 다시 붙으면 그 사이 글이 들어온다');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const ch = channels[0];
    window.__DB.messages = [{
      id:'m0', channel_id: ch.id, sender_id:'other', sender_name:'홍길동',
      text:'처음 글', created_at:'2026-12-01T00:00:00.000Z',
    }];
    setMode('chat');
    await openChannel(ch.id);
    await new Promise(r => setTimeout(r, 400));
    const before = document.querySelectorAll('#msg-area .msg-row').length;

    //  소켓이 끊긴 사이에 남이 두 개 썼다 (실시간 알림은 못 받았다)
    window.__DB.messages.push(
      { id:'m1', channel_id: ch.id, sender_id:'other', sender_name:'홍길동',
        text:'못 받은 글 하나', created_at:'2026-12-01T00:01:00.000Z' },
      { id:'m2', channel_id: ch.id, sender_id:'other', sender_name:'홍길동',
        text:'못 받은 글 둘', created_at:'2026-12-01T00:02:00.000Z' });

    const n1 = await syncNewMessages();              // 소켓이 다시 붙었다
    await new Promise(r => setTimeout(r, 200));
    const mid = document.querySelectorAll('#msg-area .msg-row').length;
    const n2 = await syncNewMessages();              // ⑤ 또 붙어도 (겹쳐 받는다)
    await new Promise(r => setTimeout(r, 200));
    const after = document.querySelectorAll('#msg-area .msg-row').length;

    const txt = document.getElementById('msg-area').innerText;
    return { before, mid, after, n1, n2,
             하나: (txt.match(/못 받은 글 하나/g) || []).length,
             둘:   (txt.match(/못 받은 글 둘/g) || []).length };
  });
  ok(r.before === 1, '처음엔 글 하나', r.before);
  ok(r.n1 === 2, '놓친 글 두 개를 메꿨다', r.n1);
  ok(r.mid === 3, '화면에 셋이 되었다 ← 새로고침을 안 했다', r.mid);
  ok(r.하나 === 1 && r.둘 === 1, '각각 한 번씩만 그려졌다', '하나 ' + r.하나 + ' · 둘 ' + r.둘);
  ok(r.n2 === 0, '다시 불러도 더해지지 않는다 (겹친 것은 id 로 걸러 낸다)', r.n2);
  ok(r.after === 3, '줄 수도 그대로', r.after);
  await pg.close();
}

console.log('\n⑥ 겹침은 채팅칸 안에서만 본다');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const ch = channels[0];
    window.__DB.messages = [{
      id:'m0', channel_id: ch.id, sender_id:'other', sender_name:'홍길동',
      text:'처음 글', created_at:'2026-12-01T00:00:00.000Z',
    }];
    setMode('chat');
    await openChannel(ch.id);
    await new Promise(r => setTimeout(r, 400));

    //  채팅칸 **밖** 다른 자리에 같은 id 가 붙어 있다 (공지·검색 미리보기처럼)
    const ghost = document.createElement('div');
    ghost.setAttribute('data-id', 'mZZ');
    document.body.appendChild(ghost);

    appendMessage({ id:'mZZ', channel_id: ch.id, sender_id:'other', sender_name:'홍길동',
                    text:'바깥에 같은 id 가 있는 글', created_at:'2026-12-01T00:05:00.000Z' }, {});
    await new Promise(r => setTimeout(r, 100));
    return { 보임: document.getElementById('msg-area').innerText.includes('바깥에 같은 id') };
  });
  ok(r.보임,
     '칸 밖에 같은 id 가 있어도 글이 그려진다 ← 전에는 문서 전체에서 찾아 소리 없이 사라졌다',
     String(r.보임));
  await pg.close();
}

console.log('\n⑦ 왜 고쳤는지 적어 두었다');
{
  const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  ok(/async function syncNewMessages/.test(src), 'syncNewMessages 가 있다');
  ok(/새로고침 해야 보인다/.test(src), '선교사님 말씀을 그대로 적어 두었다');
  ok(/gt 가 아니라 gte/.test(src), 'gte 로 겹쳐 받는 까닭을 적어 두었다');
  const i = src.indexOf('.subscribe((status) =>');
  ok(i > 0 && /subbedOnce/.test(src.slice(i, i + 300)),
     '처음 붙을 때는 쓸데없이 조회하지 않는다');
}

await b.close();
done();
})();
