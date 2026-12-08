//  📋 보고 — TCS 에 규칙 화면 만들기
//
//  IM Keeper 쪽에서 보고 체계(report_rules)를 넣었는데, TCS 앱에는 그걸
//  다루는 자리가 **한 군데도** 없었습니다 (index.html 에 report_rules 0개).
//  그래서 관리자가 규칙을 켤 수도, 담당자가 보고서를 쓸 수도 없었습니다.
//  DB 와 다리 함수만 있고 사람이 쓸 화면이 없던 것입니다.
//
//  ⚠️⚠️ 제일 무서운 고장은 「TCS 는 제출함, IM Keeper 는 안 냈음」 입니다.
//     기간 계산(period_key)과 마감 계산이 양쪽에서 조금만 달라도 그렇게
//     됩니다. 그러면 둘 중 어느 쪽이 맞는지 아무도 모릅니다.
//     그래서 ⑦ 에서 **다리 함수의 코드를 그대로 가져다** 돌려 보고,
//     TCS 쪽 계산과 한 글자도 안 틀리는지 날짜를 바꿔 가며 맞춰 봅니다.
//
//  재는 것:
//   ① 걸린 규칙이 없고 관리자도 아니면 「보고」 자리가 안 보인다
//   ② 관리자면 규칙이 없어도 보인다 (만들어야 하니까)
//   ③ 담당자가 「쓰기」 를 누르면 rule_id·period_key·초안 으로 만들어진다
//   ④ 보고서는 **비공개**로 만들어진다 (공동체 공개로 새지 않는다)
//   ⑤ 제출하면 submitted + submitted_at 이 적힌다
//   ⑥ 꺼진 규칙은 담당자에게 안 보인다 (관리자에게만 「꺼진 규칙」)
//   ⑦ 기간·마감 계산이 다리 함수와 **똑같다**
//   ⑧ RLS 가 0줄로 막는 경우를 세어 본다 (저장·제출·켜기 세 군데)
const { launch, openApp, ok, done } = require('./_harness');
const fs = require('fs');

const SRC = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const BRIDGE = fs.readFileSync(__dirname + '/../supabase/functions/biseo-bridge/index.ts', 'utf8');

//  다리 함수(타입스크립트)에서 시각 계산 토막만 떼어 자바스크립트로
function bridgeTimeCode() {
  const a = BRIDGE.indexOf('function localDay(');
  const b = BRIDGE.indexOf('Deno.serve(');
  if (a < 0 || b < 0) throw new Error('다리 함수에서 시각 계산 토막을 못 찾았습니다');
  return BRIDGE.slice(a, b)
    .replace(/: *Record<[^>]*>/g, '')
    .replace(/: *(string|number|boolean|Date)\b/g, '');
}

(async () => {
const b = await launch();

console.log('\n①② 「보고」 자리가 언제 보이나');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    const out = {};
    window.__DB.report_rules = [];
    window.__DB.note_templates = [];
    setMode('note');

    //  (가) 관리자 — 규칙이 없어도 보인다
    await loadImNotes();
    renderNotePage();
    out.관리자 = document.getElementById('note-side').innerText.includes('보고 현황');

    //  (나) 그냥 간사 — 걸린 규칙이 없으면 안 보인다
    ME.community_role = 'staff';
    await loadImNotes();
    renderNotePage();
    out.간사_규칙없음 = document.getElementById('note-side').innerText.includes('보고 현황');

    //  (다) 그 간사에게 규칙이 걸리면 보인다
    window.__DB.report_rules = [{
      id:'r1', community_id:'c1', title:'IMUSA 주간 보고', freq:'weekly', weekday:5,
      day_of_month:1, once_date:null, due_time:'21:30:00', tz:'America/Chicago',
      active:true, assignee_roles:['staff'], assignee_members:[], recipients:[], template_id:null,
      created_at:'2026-12-08T00:00:00Z',
    }];
    await loadImNotes();
    renderNotePage();
    out.간사_규칙있음 = document.getElementById('note-side').innerText.includes('보고 현황');
    ME.community_role = 'community_admin';
    return out;
  });
  ok(r.관리자 === true, '관리자에게는 규칙이 없어도 보인다 (만들어야 하니까)', String(r.관리자));
  ok(r.간사_규칙없음 === false, '걸린 규칙이 없는 간사에게는 안 보인다', String(r.간사_규칙없음));
  ok(r.간사_규칙있음 === true, '규칙이 걸리면 보인다', String(r.간사_규칙있음));
  await pg.close();
}

console.log('\n③④⑤ 쓰기 → 제출');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    window.confirm = () => true;          // 제출 확인 창을 받아 준다
    ME.community_role = 'staff';          // 담당자로
    window.__DB.note_templates = [];
    window.__DB.notes = [];
    window.__DB.report_rules = [{
      id:'r1', community_id:'c1', title:'IMUSA 주간 보고', freq:'weekly', weekday:5,
      day_of_month:1, once_date:null, due_time:'21:30:00', tz:'America/Chicago',
      active:true, assignee_roles:['staff'], assignee_members:[], recipients:[], template_id:null,
      created_at:'2026-12-08T00:00:00Z',
    }];
    setMode('note');
    await loadImNotes();
    imSetScope('rules');
    const out = {};
    out.내가올릴 = document.getElementById('note-main').innerText.includes('내가 올릴 보고');

    //  ③ 쓰기
    await rpWrite('r1');
    await new Promise(r2 => setTimeout(r2, 200));
    const made = (window.__DB.notes || []).find(n => n.rule_id === 'r1');
    out.만들어짐 = !!made;
    out.기간 = made ? made.period_key : '';
    out.기대기간 = rpAnchor(window.__DB.report_rules[0]);
    out.상태 = made ? made.report_status : '';
    out.보임범위 = made ? made.visibility : '';
    out.event_date = made ? made.event_date : '';

    //  ⑤ 제출
    imSetScope('rules'); imNoteCur = null; renderNotePage();
    await rpSubmit(made.id);
    await new Promise(r2 => setTimeout(r2, 200));
    const after = (window.__DB.notes || []).find(n => n.id === made.id);
    out.제출상태 = after.report_status;
    out.제출시각있나 = !!after.submitted_at;
    out.화면 = document.getElementById('note-main').innerText;

    //  한 기간에 두 장이 생기지 않는다
    imNoteCur = null;
    await rpWrite('r1');
    await new Promise(r2 => setTimeout(r2, 200));
    out.노트수 = (window.__DB.notes || []).filter(n => n.rule_id === 'r1').length;
    ME.community_role = 'community_admin';
    return out;
  });
  ok(r.내가올릴, '담당자에게 「내가 올릴 보고」 가 뜬다');
  ok(r.만들어짐, '「쓰기」 를 누르면 보고서가 만들어진다');
  ok(r.기간 === r.기대기간 && !!r.기간, 'period_key 가 이번 기간으로 적힌다', r.기간 + ' (기대 ' + r.기대기간 + ')');
  ok(r.event_date === r.기간, 'event_date 도 같은 기간으로', r.event_date);
  ok(r.상태 === 'draft', '처음엔 초안이다 (아직 제출 아님)', r.상태);
  ok(r.보임범위 === 'private',
     '보고서는 **비공개**로 만들어진다 ← community 로 만들면 공동체 전체가 본다', r.보임범위);
  ok(r.제출상태 === 'submitted', '제출하면 submitted 로 바뀐다', r.제출상태);
  ok(r.제출시각있나, '제출 시각이 적힌다 (늦었는지 가리려면 꼭 필요하다)');
  ok(/제출/.test(r.화면), '화면에도 제출로 보인다');
  ok(r.노트수 === 1, '한 기간에 두 장이 생기지 않는다 (다시 눌러도 그 장을 연다)', r.노트수 + '장');
  await pg.close();
}

console.log('\n⑥ 꺼진 규칙');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async () => {
    window.__DB.note_templates = []; window.__DB.notes = [];
    window.__DB.report_rules = [{
      id:'r9', community_id:'c1', title:'꺼둔 보고', freq:'weekly', weekday:5,
      day_of_month:1, once_date:null, due_time:'21:30:00', tz:'America/Chicago',
      active:false, assignee_roles:['staff'], assignee_members:[], recipients:[], template_id:null,
      created_at:'2026-12-08T00:00:00Z',
    }];
    setMode('note');
    const out = {};
    //  담당 간사에게는 안 보인다
    ME.community_role = 'staff';
    await loadImNotes(); imSetScope('rules');
    out.간사 = document.getElementById('note-main').innerText;
    //  관리자에게는 '꺼진 규칙' 으로 보이고 켤 수 있다
    ME.community_role = 'community_admin';
    await loadImNotes(); imSetScope('rules');
    out.관리자 = document.getElementById('note-main').innerText;
    //  ⚠️ 이 규칙의 역할('staff')에 해당하는 사람이 **아무도 없습니다**
    //     (밑판 멤버에 간사가 없습니다). 그때는 「그래도 켤까요?」 를 묻습니다 —
    //     아무도 없는 규칙을 켜면 IM Keeper 에 빈 줄만 뜨기 때문입니다.
    window.confirm = () => false;         // 「아니오」
    await rpToggle('r9');
    await new Promise(r2 => setTimeout(r2, 200));
    out.물어봤을때_안켬 = (window.__DB.report_rules[0] || {}).active;

    //  ⚠️ 여기서부터는 **서버에 무엇을 보냈는지**로 잽니다.
    //     가짜 DB 는 select 에서 **표의 그 객체를 그대로** 돌려줍니다. 그래서
    //     update 가 그 객체를 고치고, 앱이 또 r.active = !r.active 로 고치면
    //     두 번 뒤집혀 제자리로 옵니다. 진짜 Supabase 는 새 객체를 주니
    //     이런 일이 없습니다 — 밑판 탓이지 코드 탓이 아닙니다.
    window.__upd = [];
    window.confirm = () => true;          // 「예」
    await rpToggle('r9');
    await new Promise(r2 => setTimeout(r2, 200));
    out.켜라고보냈나 = (window.__upd || []).some(u => u.t === 'report_rules' && u.u.active === true);

    //  해당하는 사람이 있으면 묻지 않고 바로 켠다
    window.__DB.report_rules[0].active = false;
    window.__DB.report_rules[0].assignee_roles = ['teacher'];   // 박교사가 있다
    let asked = false;
    window.confirm = () => { asked = true; return false; };
    await loadReportRules();
    window.__upd = [];
    await rpToggle('r9');
    await new Promise(r2 => setTimeout(r2, 200));
    out.안물어봄 = !asked;
    out.바로보냈나 = (window.__upd || []).some(u => u.t === 'report_rules' && u.u.active === true);
    return out;
  });
  ok(!/내가 올릴 보고/.test(r.간사), '꺼진 규칙은 담당자에게 안 보인다');
  ok(/꺼진 규칙/.test(r.관리자), '관리자에게는 「꺼진 규칙」 으로 보인다');
  ok(r.물어봤을때_안켬 === false,
     '해당하는 사람이 없으면 **묻고**, 아니라고 하면 안 켠다 ← 아무도 없는 규칙을 켜면 빈 줄만 뜬다',
     String(r.물어봤을때_안켬));
  ok(r.켜라고보냈나 === true, '그래도 켜겠다고 하면 서버에 켜라고 보낸다', String(r.켜라고보냈나));
  ok(r.안물어봄 === true, '해당하는 사람이 있으면 묻지 않는다', String(r.안물어봄));
  ok(r.바로보냈나 === true, '바로 켜라고 보낸다', String(r.바로보냈나));
  await pg.close();
}

console.log('\n⑦ 기간·마감 계산이 다리 함수와 똑같은가');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate((code) => {
    //  다리 함수(엣지함수)의 계산을 그대로 가져와 나란히 돌린다
    const mk = new Function(code + '; return { ruleAnchor, ruleDueMs };');
    const B = mk();
    const rules = [];
    const tzs = ['America/Chicago','Asia/Seoul','Asia/Manila','America/New_York'];
    const freqs = ['daily','weekly','monthly','once'];
    tzs.forEach(tz => freqs.forEach(freq => {
      for (const wd of [1,3,5,7]) for (const dom of [1,15,31]) {
        rules.push({ freq, weekday: wd, day_of_month: dom, tz,
                     due_time: '21:30:00', once_date: '2026-12-25' });
        rules.push({ freq, weekday: wd, day_of_month: dom, tz,
                     due_time: '07:05:00', once_date: '2027-03-01' });
      }
    }));
    const bad = [];
    rules.forEach((rr, i) => {
      const a1 = rpAnchor(rr),            a2 = B.ruleAnchor(rr);
      const d1 = rpDueMs(rr, a1),         d2 = B.ruleDueMs(rr, a2);
      if (a1 !== a2 || d1 !== d2) bad.push({ i, freq: rr.freq, tz: rr.tz, wd: rr.weekday,
                                             dom: rr.day_of_month, due: rr.due_time, a1, a2, d1, d2 });
    });
    return { 몇개재나: rules.length, 틀린수: bad.length, 처음틀린것: bad[0] || null };
  }, bridgeTimeCode());
  ok(r.몇개재나 > 200, '여러 시간대·빈도·요일을 두루 재 봤다', r.몇개재나 + '가지');
  ok(r.틀린수 === 0,
     'TCS 와 다리 함수의 기간·마감이 **한 가지도 안 다르다** ← 다르면 TCS 는 「제출함」, IM Keeper 는 「안 냈음」 이 된다',
     r.틀린수 ? JSON.stringify(r.처음틀린것) : '0개');
  await pg.close();
}

console.log('\n⑧ RLS 가 0줄로 막을 때를 세어 보나');
{
  const i = SRC.indexOf('async function rpSaveForm');
  const j = SRC.indexOf('async function rpSubmit');
  const k = SRC.indexOf('async function rpToggle');
  const save = SRC.slice(i, i + 1800), sub = SRC.slice(j, j + 1400), tog = SRC.slice(k, k + 900);
  ok(/!res\.data \|\| !res\.data\.length/.test(save), '규칙 저장 — 0줄을 세어 본다');
  ok(/!data \|\| !data\.length/.test(sub), '제출 — 0줄을 세어 본다');
  ok(/!data \|\| !data\.length/.test(tog), '켜기·끄기 — 0줄을 세어 본다');
  ok(/오류 없이/.test(SRC.slice(j, j + 1400)) || /오류 없이/.test(SRC.slice(i, i + 1800)),
     '왜 세는지 적어 두었다 (Supabase 는 RLS 로 막아도 오류를 안 줍니다)');
  ok(/글자 그대로 똑같아야/.test(SRC), '양쪽 계산을 같이 고쳐야 한다고 적어 두었다');
}

await b.close();
done();
})();
