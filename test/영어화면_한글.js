//  🌐 영어로 켰을 때 한글이 남아 있지 않은가
//
//  「나가기」 같은 고정 글자, 화면 제목, 공동체 설정이 영어에서도 한글이었습니다.
//  코드를 훑어서는 끝이 안 나서(성경읽기표처럼 일부러 한글인 것이 섞여 있습니다)
//  **영어로 켜 놓고 화면을 다 열어** 남은 한글을 셉니다.
//
//  ⚠️ 켠 다음에 말을 바꾸면 안 됩니다. 메뉴·상태 이름은 쪽이 뜰 때 한 번만
//     정해지므로, 진짜처럼 **영어로 적어 두고 새로 띄웁니다.**
//  ⚠️ 저장되는 값(분류·학년)은 한글 그대로여야 합니다. 보여 줄 때만 영어입니다.
const { launch, openApp, ok, done } = require('./_harness.js');

//  일부러 한글로 두는 것 — 언어 고르기 단추와 기록에 적힌 과목 이름
const 봐줌 = /^(🇰🇷 한국어|성경|국어|영어|수학|사회|과학)$/;

(async () => {
  const b = await launch();
  const 켜기 = async (who) => {
    const pg = await openApp(b, { as: who, viewport: { width: 1300, height: 900 } });
    pg.on('dialog', d => d.dismiss().catch(() => {}));
    await pg.addInitScript(() => { try { localStorage.setItem('app_lang', 'en'); } catch (_) {} });
    await pg.reload(); await pg.waitForTimeout(700);
    await pg.evaluate((who) => {
      const s = window.__seed(), W = { teacher:['me','community_admin'], student:['s1','student'], parent:['p1','parent'], super:['me','super_admin'] }[who];
      ME = { id:W[0], name:'Kim', community_id:'c1', community_role:W[1], initials:'K', color:'#2a5298', language:'en' };
      members = {}; s.members.forEach(m => { members[m.id] = m; }); members[ME.id] = ME;
      channels = s.channels.slice(); myChannelIds = new Set(channels.map(c => c.id)); myRealChannelIds = new Set(myChannelIds); myBlocks = new Set();
      try { schoolStudents = s.members.filter(m => m.community_role === 'student'); } catch (_) {}
      if (!(window.__DB.communities || []).length) window.__DB.communities = [{ id:'c1', name:'IM', kind:'community', color:'#1d3a5f' }];
      const sp = document.getElementById('splash'); if (sp) sp.remove();
      document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').style.display = 'flex'; applyI18n();
    }, who === 'super' ? 'super' : who);
    //  시험 자료에 든 한글(이름·방 이름)은 빼고 센다
    const 자료 = await pg.evaluate(() => { const o = new Set(); const w = x => { if (typeof x === 'string') o.add(x.trim()); else if (x && typeof x === 'object') Object.values(x).forEach(w); }; w(window.__seed()); return [...o].filter(x => /[가-힣]/.test(x)).sort((a, b) => b.length - a.length); });
    return { pg, 자료 };
  };
  const 남은 = async ({ pg, 자료 }, code, ms = 550) => {
    await pg.evaluate((c) => { try { (0, eval)(c); } catch (e) {} }, code); await pg.waitForTimeout(ms);
    const l = await pg.evaluate(() => {
      const K = /[가-힣]/, o = new Set();
      document.querySelectorAll('#app *, body > div[id*=modal] *').forEach(e => {
        const 보임 = e.offsetParent || (e.tagName === 'OPTION' && e.closest('select').offsetParent);
        if (!보임) return;
        const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
        if (K.test(own)) o.add(own.slice(0, 80));
        for (const a of ['placeholder', 'title', 'aria-label']) { const v = e.getAttribute(a); if (v && K.test(v)) o.add(v.slice(0, 80)); }
        if (e.tagName === 'INPUT' && K.test(e.value)) o.add(e.value.slice(0, 80));
      });
      return [...o];
    });
    return l.filter(v => { if (봐줌.test(v)) return false; let r = v; 자료.forEach(n => { r = r.split(n).join(''); }); return /[가-힣]/.test(r); });
  };
  const 훑기 = async (who, 자리) => {
    const p = await 켜기(who), 샌 = {}, 안그림 = []; let 그림 = 0;
    for (const [이름, code, ms] of 자리) {
      const l = await 남은(p, code, ms); if (l.length) 샌[이름] = l;
      //  그 화면의 칸이 켜져 있고 글자가 들어 있어야 '그려졌다'
      if (await p.pg.evaluate(() => [...document.querySelectorAll('[id$="-view"]')].some(v => v.offsetParent && v.innerText.trim().length > 15))) 그림++; else 안그림.push(이름);
    }
    const k = Object.keys(샌);
    ok(그림 === 자리.length, `${who} — ${자리.length}곳이 모두 그려졌다`, 안그림.join());
    ok(k.length === 0, `${who} — 영어 화면에 한글이 없다`, k.slice(0, 5).map(x => x + ': ' + 샌[x].slice(0, 3).join(' / ')).join(' | '));
    return p;
  };
  const M = (l) => l.map(m => [m, `setMode('${m}')`]);
  const 학사 = ['student','record','reading','memory','daily','feedback','review','parents','timetable','attendance','leave'].map(x => ['학사/' + x, `setMode('school');setSchoolSubMode('${x}')`]);
  const 관리 = ['mysettings','members','channels','notices','reports','goals','calls','storage','home'].map(x => ['관리/' + x, `setMode('admin');switchAdminTab('${x}')`]);
  const 재정 = ['tuition','allowance','deposit','offering','ledger'].map(x => ['재정/' + x, `setMode('ops');setSchoolSubMode('tuition');setFinTab('${x}')`]);

  const [t1] = await Promise.all([
    훑기('teacher', [...M(['home','chat','calendar','prayer','store','approval','news','note','drive','improve','profile']), ...학사, ...관리, ...재정]),
    훑기('student', M(['home','chat','calendar','prayer','tcs','reading','memory','bookreport','review','mytt','allowance','deposit','leave','note'])),
    훑기('parent', M(['home','chat','calendar','prayer','child','news','note','profile'])),
    훑기('super', [['관리/communities', `setMode('admin');switchAdminTab('communities')`], ['관리/members', `setMode('admin');switchAdminTab('members')`]]),
  ]);

  console.log('\n── 저장되는 값은 한글 그대로');
  const v = await t1.pg.evaluate(async () => {
    setMode('ops'); setSchoolSubMode('tuition'); setFinTab('allowance'); await new Promise(r => setTimeout(r, 400));
    const box = document.createElement('div'); box.innerHTML = ALLOW_CATS.expense.map(c => `<option value="${c}">${tv(c)}</option>`).join('');
    return { 값: ALLOW_CATS.expense[0], 보임: tv(ALLOW_CATS.expense[0]), 모름: tv('선생님이 직접 쓴 분류'), 학년: tv('G9 (중3)'), 돈: allowMoney(5000, '원') };
  });
  ok(v.값 === '간식/군것질' && v.보임 === 'Snacks', '분류는 한글로 저장하고 영어로 보여 준다', JSON.stringify(v));
  ok(v.모름 === '선생님이 직접 쓴 분류', '사람이 직접 쓴 말은 건드리지 않는다', v.모름);
  ok(v.돈 === '₩5,000' && !/[가-힣]/.test(v.학년), '돈과 학년도 영어로 읽힌다', JSON.stringify(v));

  console.log('\n── 알림은 말이 달라도 사라진다');
  const 알림 = await t1.pg.evaluate(async () => {
    setMode('chat'); try { await openChannel(channels[0].id); } catch (e) {}
    await new Promise(r => setTimeout(r, 600));   // 이 알림은 채팅방 안에서만 이 모양입니다
    const 있나 = () => { const e = document.getElementById('upload-toast'); return !!e; };
    showUploadToast('✅ Saved!'); const 떴다 = 있나(); await new Promise(r => setTimeout(r, 3000)); const 뒤 = 있나();
    showUploadToast('Uploading… (1/3)'); await new Promise(r => setTimeout(r, 3000)); const 하는중 = 있나();
    return { 떴다, 뒤, 하는중 };
  });
  ok(알림.떴다 && !알림.뒤, '다 된 알림은 저절로 사라진다', JSON.stringify(알림));
  ok(알림.하는중, '아직 하는 중인 알림은 남아 있다', JSON.stringify(알림));

  await b.close();
  done();
})();
