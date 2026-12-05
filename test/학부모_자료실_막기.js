//  🔒 학부모에게 자료실을 열지 않습니다 (선교사님 지시, 2026-12-05)
//
//    「학부모들이 자료실 볼수있다는데 막아줘」
//
//  재 보니 자료실 단추에 **권한 제어가 아예 없었습니다.** 사이드바에도,
//  홈 바로가기에도, setMode 에도 없었습니다. 학부모·학생 모두에게 열려
//  있었습니다. (학생은 그대로 둡니다 — 막으라신 것은 학부모입니다)
//
//  ⚠️ 화면에서 숨기는 것만으로는 **안 막힙니다.** 목록을 주는 것은 엣지 함수
//     drive-list 인데, 그 함수는 로그인만 보고 역할을 보지 않았습니다.
//     진짜 서버에 대고 재 봤습니다 —
//       · 교사   : 전체 공용 자료실 → HTTP 200 · 파일 2개
//       · 학부모 : 우리 공동체 → HTTP 403 · 전체 공용 → HTTP 403
//     자물쇠는 서버입니다. 이 시험은 **화면 쪽**을 지킵니다.
//
//  ⚠️ 🌐 전체 공용 폴더도 같이 막아야 합니다. 한쪽만 막으면 그쪽으로
//     그대로 들어옵니다.
//  ⚠️ 홈의 🖼️ 사진 위젯도 자료실과 **같은 드라이브**를 보고, 폴더를 직접
//     고르게 돼 있습니다. 그것을 열어 두면 막은 것이 아닙니다.
//
//  재는 것:
//   ① 학부모 사이드바에 자료실이 없다 (다른 사람에게는 그대로 있다)
//   ② 주소로 들어가도 홈으로 돌려보낸다 (새로고침 복원 포함)
//   ③ 홈 바로가기에도 없다
//   ④ 눌러도 '내 아이' 로 튕기던 바로가기(용돈기입장·Triple School)도 없앴다
//   ⑤ 사진 위젯을 학부모에게는 주지 않는다
//   ⑥ 권한 안내표에서 자료실 칸이 학부모에게 ✗ 다
//   ⑦ 서버 함수에도 막는 코드가 들어 있다
//   ⑧ 학부모가 보던 것(채팅·일정·기도·노트·내 아이)은 그대로다
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

const vis = `(el) => { if (!el) return false; const s = getComputedStyle(el);
                       return s.display !== 'none' && s.visibility !== 'hidden'; }`;

(async () => {
const b = await launch();

// ── ⑦ 서버 (파일만 봐도 되는 것) ────────────────────────────
console.log('\n⑦ 서버 함수 — 진짜 자물쇠');
{
  const fn = fs.readFileSync(__dirname + '/../supabase/functions/drive-list/index.ts', 'utf8');
  //  ⚠️ 시험이 터지면 뒤의 것을 하나도 못 잽니다. 없을 때도 빈 글자로 둡니다
  //     (되돌리기 확인을 하다가 여기서 터져 ❌ 가 하나만 나왔습니다).
  const after = fn.split('community_role === "parent"')[1] || '';
  ok(/me\.community_role === "parent"/.test(fn), '학부모면 막는다');
  ok(/e\.status = 403/.test(after.slice(0, 200)), '403 으로 돌려준다');
  //  ⚠️ 우리가 던진 403 이 「구글이 요청을 거부했습니다」 로 덮어써지면
  //     왜 막혔는지 알 수 없는 메시지가 보입니다
  ok(/열려 있지 않습니다/.test(fn.split('catch').pop()),
     '우리가 보낸 메시지가 그대로 나간다 (구글 오류로 안 덮어써진다)');
  //  막는 자리가 scope 를 가르기 **전**이어야 전체 공용도 같이 막힌다
  const iParent = fn.indexOf('community_role === "parent"');
  const iShared = fn.indexOf('if (scope === "shared")');
  ok(iParent > 0 && iShared > iParent,
     '전체 공용 폴더를 가르기 전에 막는다 ← 뒤에 두면 그쪽으로 들어온다',
     'parent@' + iParent + ' shared@' + iShared);
}

// ── ①③④⑤⑧ 학부모 화면 ──────────────────────────────────
console.log('\n① 학부모 사이드바');
{
  const pg = await openApp(b, { as:'parent' });
  const r = await pg.evaluate((visSrc) => {
    const visible = eval(visSrc);
    setMode('home');
    const sb = [...document.querySelectorAll('.sb-btn')].filter(visible).map(e => e.id);
    return {
      role: ME.community_role,
      sidebar: sb,
      links: HOME_LINKS.filter(l => !l.can || l.can()).map(l => l.m),
      photoWidget: !HOME_WIDGETS.photos.can || HOME_WIDGETS.photos.can(),
    };
  }, vis);
  ok(r.role === 'parent', '학부모로 들어왔다', r.role);
  ok(!r.sidebar.includes('sb-drive'), '자료실 단추가 없다', r.sidebar.join(' '));

  console.log('\n⑧ 보던 것은 그대로');
  ['sb-home','sb-chat','sb-calendar','sb-prayer','sb-note'].forEach(id =>
    ok(r.sidebar.includes(id), id.replace('sb-','') + ' 는 그대로 있다'));

  console.log('\n③④ 홈 바로가기');
  ok(!r.links.includes('drive'), '자료실 바로가기가 없다', r.links.join(' '));
  ok(!r.links.includes('allowance'),
     '용돈기입장도 없앴다 ← 눌러도 「내 아이」 로 튕기던 단추', r.links.join(' '));
  ok(!r.links.includes('reading'), 'Triple School 도 없앴다 (같은 까닭)');
  ok(r.links.includes('chat') && r.links.includes('prayer') && r.links.includes('note'),
     '채팅·기도제목·노트 바로가기는 그대로', r.links.join(' '));

  console.log('\n⑤ 사진 위젯');
  ok(!r.photoWidget,
     '학부모에게는 사진 위젯을 주지 않는다 ← 자료실과 같은 드라이브를 보고 폴더를 직접 고른다');
  await pg.close();
}

// ── ② 주소·새로고침으로도 못 들어간다 ──────────────────────
console.log('\n② 주소로 들어가도');
{
  const pg = await openApp(b, { as:'parent' });
  const r = await pg.evaluate(() => {
    const out = {};
    setMode('drive');       out.direct = mode;
    //  새로고침 복원 — sessionStorage 에 남은 화면으로 돌아오는 길
    sessionStorage.setItem('last_mode', 'drive');
    restoreLastChrome();    out.restored = mode;
    //  '내 아이' 가 아니라 홈이어야 한다 (아이 기록이 아니라 공동체 자료라서)
    return out;
  });
  ok(r.direct === 'home', "자료실로 가도 홈으로 돌려보낸다 ('내 아이' 가 아니라)", r.direct);
  ok(r.restored === 'home', '새로고침 복원으로도 못 들어간다', r.restored);
  await pg.close();
}

// ── ① (뒤집기) 다른 사람에게는 그대로 ───────────────────────
console.log('\n① 다른 사람에게는 그대로 열려 있다');
{
  for (const who of ['teacher', 'student']) {
    const pg = await openApp(b, { as: who });
    const r = await pg.evaluate((visSrc) => {
      const visible = eval(visSrc);
      setMode('home');
      setMode('drive');
      return {
        sidebar: [...document.querySelectorAll('.sb-btn')].filter(visible).map(e => e.id),
        links: HOME_LINKS.filter(l => !l.can || l.can()).map(l => l.m),
        went: mode,
        photoWidget: !HOME_WIDGETS.photos.can || HOME_WIDGETS.photos.can(),
      };
    }, vis);
    const ko = who === 'teacher' ? '선생님' : '학생';
    ok(r.sidebar.includes('sb-drive'), `${ko} 에게는 자료실 단추가 보인다`, r.sidebar.join(' '));
    ok(r.links.includes('drive'),      `${ko} 홈에 자료실 바로가기가 있다`);
    ok(r.went === 'drive',             `${ko} 는 자료실로 들어간다`, r.went);
    ok(r.photoWidget,                  `${ko} 는 사진 위젯을 쓸 수 있다`);
    await pg.close();
  }
}

// ── ⑥ 권한 안내표 ───────────────────────────────────────────
console.log('\n⑥ 역할별 권한 안내표');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(() => {
    const row = (name) => ROLE_CAPS.find(c => c.name === name);
    return {
      drive: row('자료실'),
      note:  row('노트'),
      merged: !!ROLE_CAPS.find(c => c.name === '노트 · 자료실'),
    };
  });
  ok(!r.merged, "'노트 · 자료실' 한 줄을 둘로 갈랐다 ← 붙여 두면 따로 못 적는다");
  ok(r.drive && !r.drive.roles.includes('parent'), '표에서 자료실은 학부모에게 ✗',
     r.drive && r.drive.roles.join(','));
  ok(r.drive && r.drive.roles.includes('student') && r.drive.roles.includes('teacher'),
     '학생·교사는 그대로 ✓');
  ok(r.note && r.note.roles.includes('parent'), '노트는 학부모에게 그대로 ✓ (막으라신 적 없음)');
  await pg.close();
}

await b.close();
done();
})();
