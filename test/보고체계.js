//  📤 보고 체계 1단계 — 관리자가 규칙을 정하고, 지정된 사람이 「보고 올리기」
//    · 규칙의 작성자만 「내가 올릴 보고」 가 보인다
//    · 관리자만 「보고 설정」 이 보인다
//    · 보고 노트에는 공유·(제출 뒤) 삭제 단추가 없다
//    · 제출됨 / 수정됨 / 지각 표시
//    · 규칙 표가 없는 DB(SQL 미설치) 에서도 화면이 멀쩡하다
const { launch, openApp, ok, done } = require('./_harness');

const MEMBERS = [
  { id:'me', name:'김선생', community_id:'c1', community_role:'teacher', status:'approved' },
  { id:'u1', name:'전여진', community_id:'c1', community_role:'staff', status:'approved' },
];
const RULE = { id:'r1', community_id:'c1', title:'주간 보고', template_id:null, assignee_members:['me'], assignee_roles:[], recipients:['u1'],
  freq:'weekly', weekday:5, day_of_month:1, once_date:null, due_time:'21:30', tz:'America/Chicago', active:true };

async function setup(b, role, rules, notes) {
  const pg = await openApp(b, { as:'teacher' });
  await pg.evaluate((d) => {
    members = {}; d.MEMBERS.forEach(m => { members[m.id] = Object.assign({}, m); });
    ME = members['me']; ME.community_role = d.role;
    imRules = d.rules; imNotes = d.notes; imNoteCur = null; imTpls = [];
  }, { MEMBERS, role, rules, notes });
  return pg;
}

(async () => {
const b = await launch();

console.log('\n① 사이드바');
{
  let pg = await setup(b, 'teacher', [RULE], []);
  let h = await pg.evaluate(() => imSideHtml());
  ok(/내가 올릴 보고/.test(h) && /주간 보고/.test(h) && /미작성/.test(h), '작성자에게 「내가 올릴 보고 · 미작성」');
  ok(!/보고 설정/.test(h), '교사에게는 「보고 설정」 이 없다'); await pg.close();

  pg = await setup(b, 'community_admin', [RULE], []);
  h = await pg.evaluate(() => imSideHtml());
  ok(/보고 설정/.test(h) && /받은 보고 현황/.test(h), '관리자에게 「보고 설정」 · 「받은 보고 현황」'); await pg.close();

  pg = await setup(b, 'teacher', [Object.assign({}, RULE, { assignee_members:['u1'] })], []);
  h = await pg.evaluate(() => imSideHtml());
  ok(!/내가 올릴 보고/.test(h), '작성자가 아니면 안 보인다'); await pg.close();

  pg = await setup(b, 'teacher', [], []);
  h = await pg.evaluate(() => imSideHtml());
  ok(!/내가 올릴 보고|보고 설정/.test(h), '규칙이 없으면(SQL 미설치) 아무 것도 안 나온다'); await pg.close();
}

console.log('\n② 상태 표시');
{
  const pg = await setup(b, 'teacher', [RULE], []);
  const r = await pg.evaluate(() => {
    const past = new Date(Date.now() - 86400000).toISOString(), fut = new Date(Date.now() + 86400000).toISOString();
    const sub = new Date(Date.now() - 3600000).toISOString();
    return {
      draft: imReportBadge({ rule_id:'r1', report_status:'draft', due_at:fut }).txt,
      overdue: imReportBadge({ rule_id:'r1', report_status:'draft', due_at:past }).txt,
      ok: imReportBadge({ rule_id:'r1', report_status:'submitted', submitted_at:sub, updated_at:sub, due_at:fut }).txt,
      late: imReportBadge({ rule_id:'r1', report_status:'submitted', submitted_at:sub, updated_at:sub, due_at:past }).txt,
      edited: imReportBadge({ rule_id:'r1', report_status:'submitted', submitted_at:sub, updated_at:new Date().toISOString(), due_at:fut }).txt,
      quick: imReportBadge({ rule_id:'r1', report_status:'submitted', submitted_at:sub, updated_at:new Date(Date.now()-3600000+30000).toISOString(), due_at:fut }).txt,
    };
  });
  ok(r.draft === '작성 중', '작성 중'); ok(/마감 지남/.test(r.overdue), '마감 지남');
  ok(r.ok === '제출됨', '제출됨'); ok(/지각/.test(r.late), '지각');
  ok(/수정됨/.test(r.edited), '제출 뒤 고치면 수정됨'); ok(r.quick === '제출됨', '2분 안 수정은 수정됨 아님');
  await pg.close();
}

console.log('\n③ 편집기');
{
  const mk = (st) => ({ id:'n1', user_id:'me', community_id:'c1', title:'주간 보고 · 12/1 주', body:'x', format:'html', visibility:'selected',
    share_members:['u1'], rule_id:'r1', period_key:'2026-12-07', report_status:st, submitted_at:st==='submitted'?new Date().toISOString():null, due_at:new Date(Date.now()+86400000).toISOString() });
  let pg = await setup(b, 'teacher', [RULE], [mk('draft')]);
  let h = await pg.evaluate(() => { imNoteCur = imNotes[0]; return imNoteEditorHtml(); });
  ok(/보고 올리기/.test(h), '초안: 📤 보고 올리기'); ok(!/imOpenShare\(\)/.test(h), '공유 단추 없음'); ok(/imDeleteNote\(\)/.test(h), '초안은 삭제 가능'); await pg.close();
  pg = await setup(b, 'teacher', [RULE], [mk('submitted')]);
  h = await pg.evaluate(() => { imNoteCur = imNotes[0]; return imNoteEditorHtml(); });
  ok(/다시 올리기/.test(h), '제출 후: 다시 올리기'); ok(!/imDeleteNote\(\)/.test(h), '제출 후 삭제 단추 없음'); await pg.close();
  pg = await setup(b, 'teacher', [RULE], [Object.assign(mk('submitted'), { user_id:'u1' })]);
  h = await pg.evaluate(() => { imNoteCur = imNotes[0]; return imNoteEditorHtml(); });
  ok(!/보고 올리기|다시 올리기/.test(h), '받는 사람에게는 올리기 단추가 없다'); await pg.close();
}

console.log('\n④ 보고 시작 · 올리기 (서버 호출)');
{
  const pg = await setup(b, 'teacher', [RULE], []);
  const r = await pg.evaluate(async () => {
    window.__DB['rpc:report_start'] = [{ id:'n9', user_id:'me', community_id:'c1', title:'t', body:'a\nb', format:'text', rule_id:'r1', period_key:imRuleAnchor(imRules[0]), report_status:'draft', visibility:'selected', share_members:['u1'] }];
    window.__DB['rpc:report_submit'] = [{ id:'n9', report_status:'submitted', submitted_at:new Date().toISOString(), updated_at:new Date().toISOString(), share_members:['u1'] }];
    window.confirm = () => true;
    await imOpenReport('r1');
    const a = window.__rpc.find(x => x.name === 'report_start');
    const cur = imNoteCur && imNoteCur.id;
    const anchorMonday = new Date(a.args.p_period + 'T00:00:00Z').getUTCDay() === 1;
    imNoteCur = imNotes.find(n => n.id === 'n9');
    return { a, cur, anchorMonday };
  });
  ok(r.a && r.a.args.p_rule === 'r1', 'report_start 를 규칙 id 로 부름'); ok(r.anchorMonday, '매주 규칙의 기간 날짜는 월요일');
  ok(r.cur === 'n9', '만든 노트가 열린다');
  await pg.close();
}
await b.close(); done();
})();
