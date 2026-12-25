// ✍️ 쓰다 만 글이 다른 화면 갔다 와도 남아 있는지 잽니다.
//
//  선교사님 말씀: 「작성중에 다른 페이지로 갔다가 다시 와도 그 글이
//  그대로 보여지게 해줘. 중간에 다른 페이지 갔다 돌아오면 없어져 지금은」
//
//  ⚠️ 코드를 읽어 '저장하는 줄이 있네' 로 넘기면 안 됩니다. 실제로
//     **다른 화면에 갔다 돌아와서** 글이 있는지 봅니다. 처음 만들 때
//     저장하는 줄은 다 있었는데 장치를 켜는 자리를 잘못 둬서 채팅
//     말고는 하나도 안 지켜졌습니다 — 화면으로 재서야 알았습니다.
const { launch, openApp, ok, done } = require('./_harness.js');

const 가기 = async (pg, m) => {
  await pg.evaluate((mm) => { try { setMode(mm); } catch (e) {} }, m);
  await pg.waitForTimeout(1100);
};

(async () => {
  console.log('\n══ 쓰다 만 글 지켜 주기 ══\n');
  const b = await launch();
  const pg = await openApp(b, { as: 'teacher' });

  // ── ① 장치가 켜져 있나 ───────────────────────────────────────
  //  ⚠️ 함수가 있는 것과 켜진 것은 다릅니다. 적어 둔 것이 생기는지로 봅니다.
  const 켜짐 = await pg.evaluate(async () => {
    const el = document.createElement('textarea');
    el.id = '시험-켜짐'; document.body.appendChild(el);
    el.value = '가'; el.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
    const got = localStorage.getItem('tcs_draft_시험-켜짐');
    el.remove(); localStorage.removeItem('tcs_draft_시험-켜짐');
    return !!got;
  });
  ok(켜짐, '글자를 치면 이 기기에 적어 둔다 (장치가 켜져 있다)', 켜짐);

  // ── ② 다른 화면 갔다 와도 남아 있나 (원래 말씀하신 것) ──────
  await 가기(pg, 'school');
  await pg.evaluate(() => { try { setSchoolSubMode('daily'); } catch (e) {} });
  await pg.waitForTimeout(1500);

  const 쓴것 = await pg.evaluate(() => {
    const ta = [...document.querySelectorAll('#school-main textarea')].filter((x) => x.id);
    if (!ta.length) return null;
    ta[0].value = '오늘 수학 시간에 손을 들었어요';
    ta[0].dispatchEvent(new Event('input', { bubbles: true }));
    return { id: ta[0].id, 글: ta[0].value };
  });
  ok(!!쓴것, '일일기록에 글칸이 있다', 쓴것);
  if (쓴것) {
    await pg.waitForTimeout(600);
    await 가기(pg, 'chat');          // 다른 화면으로
    await 가기(pg, 'home');          // 한 번 더
    await 가기(pg, 'school');        // 돌아오기
    await pg.evaluate(() => { try { setSchoolSubMode('daily'); } catch (e) {} });
    await pg.waitForTimeout(1600);

    const 돌아와서 = await pg.evaluate((id) => {
      const el = document.getElementById(id);
      return el ? el.value : null;
    }, 쓴것.id);
    ok(돌아와서 === 쓴것.글, '다른 화면 두 번 갔다 와도 글이 그대로다', 돌아와서);
  }

  // ── ③ 채팅은 방마다 따로 ────────────────────────────────────
  const 방 = await pg.evaluate(async () => {
    const A = channels[0], B = channels[1];
    if (!A || !B) return { 오류: '방이 둘 이상 필요' };
    await openChannel(A.id); await new Promise((r) => setTimeout(r, 500));
    const inp = document.getElementById('msgInput');
    if (!inp) return { 오류: '입력칸 없음' };
    inp.value = 'A방에 쓰던 글'; inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
    await openChannel(B.id); await new Promise((r) => setTimeout(r, 400));
    const B값 = document.getElementById('msgInput').value;
    await openChannel(A.id); await new Promise((r) => setTimeout(r, 400));
    const A값 = document.getElementById('msgInput').value;
    //  보낸 뒤에는 되살아나면 안 된다
    const i2 = document.getElementById('msgInput');
    i2.value = ''; i2.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
    await openChannel(B.id); await openChannel(A.id);
    await new Promise((r) => setTimeout(r, 400));
    return { B값, A값, 보낸뒤: document.getElementById('msgInput').value };
  });
  ok(!방.오류, '채팅방 둘로 재 볼 수 있다', 방.오류);
  if (!방.오류) {
    //  ⚠️ 이게 중요합니다. 3학년 방 글이 교사실 방에 나타나면 안 됩니다.
    ok(방.B값 === '', '다른 방에는 그 글이 안 보인다', 방.B값);
    ok(방.A값 === 'A방에 쓰던 글', '쓰던 방으로 돌아오면 글이 그대로다', 방.A값);
    //  보낸 뒤 화면이 칸을 비우는데, 그 빈 값을 봐야 적어 둔 것을 지웁니다.
    ok(방.보낸뒤 === '', '보내고 나면 옛 글이 되살아나지 않는다', 방.보낸뒤);
  }

  // ── ④ 저장하면 안 되는 것 ───────────────────────────────────
  const 안전 = await pg.evaluate(async () => {
    const mk = (type, id) => {
      const el = document.createElement('input');
      el.type = type; el.id = id; document.body.appendChild(el);
      el.value = '비밀이나 찾는말'; el.dispatchEvent(new Event('input', { bubbles: true }));
      return el;
    };
    const pw = mk('password', '시험-비번');
    const sq = mk('text', 'note-search');
    await new Promise((r) => setTimeout(r, 600));
    const out = {
      비번: localStorage.getItem('tcs_draft_시험-비번'),
      검색: localStorage.getItem('tcs_draft_note-search'),
    };
    pw.remove(); sq.remove();
    return out;
  });
  //  🔐 비밀번호는 기기에 남기면 안 됩니다.
  ok(안전.비번 === null, '비밀번호는 적어 두지 않는다', 안전.비번);
  //  검색칸을 되살리면 돌아왔을 때 엉뚱하게 걸러져 있어 헤맵니다.
  ok(안전.검색 === null, '검색칸도 적어 두지 않는다', 안전.검색);

  // ── ⑤ 이미 글이 든 칸은 덮어쓰지 않는다 ────────────────────
  //  ⚠️ '고치기' 로 연 칸에는 화면이 옛 글을 넣어 둡니다. 거기에
  //     적어 둔 것을 덮어쓰면 고치던 것이 딴 글로 바뀝니다.
  const 덮어씀 = await pg.evaluate(async () => {
    localStorage.setItem('tcs_draft_시험-덮기', JSON.stringify({ v: '적어둔 옛 글', at: Date.now() }));
    const el = document.createElement('textarea');
    el.id = '시험-덮기'; el.value = '화면이 넣어 준 글';
    document.body.appendChild(el);
    await new Promise((r) => setTimeout(r, 300));
    const v = el.value;
    el.remove(); localStorage.removeItem('tcs_draft_시험-덮기');
    return v;
  });
  ok(덮어씀 === '화면이 넣어 준 글', '이미 글이 든 칸은 안 덮어쓴다', 덮어씀);

  await b.close();
  done();
})();
