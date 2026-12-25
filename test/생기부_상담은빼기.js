// 🔒 생기부 종합의견 초안에 **상담·생활지도 기록이 섞이지 않는지** 잽니다.
//
//  선교사님 말씀: 「생기부에는 원래 상담기록을 넣지 않아서 그건 다 빼줘」
//
//  두 가지를 지킵니다:
//    ① 보내는 쪽 — 함수로 가는 꾸러미에 counseling 이 아예 안 실린다
//    ② 받는 쪽   — 함수가 프롬프트를 만들 때 상담을 안 쓴다
//  한쪽만 막으면 옛 화면이나 다른 길에서 새어 들어갈 수 있습니다.
//
//  ⚠️ 이건 아이가 털어놓은 이야기입니다. '안 쓰이면 됐다' 가 아니라
//     **아예 밖으로 안 나가는 것**이 맞아서, 보내는 쪽부터 막았습니다.
const fs = require('fs'), path = require('path');
const { launch, openApp, ok, done, ROOT } = require('./_harness.js');

(async () => {
  console.log('\n══ 생기부 초안 — 상담기록은 빼기 ══\n');

  // ── ① 받는 쪽 (함수) ─────────────────────────────────────────
  //  글자로 'counseling' 을 세지 않습니다 — 설명글에도 그 말이 나옵니다.
  //  **코드 줄**만 남기고 주석을 걷어낸 뒤에 봅니다.
  const fnPath = path.join(ROOT, 'supabase/functions/draft-assessment/index.ts');
  const raw = fs.readFileSync(fnPath, 'utf8');
  const code = raw.split('\n')
    .map((L) => L.replace(/\/\/.*$/, ''))        // 한 줄 주석 떼기
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '');           // 여러 줄 주석 떼기

  ok(!/counseling/.test(code), '함수 코드가 counseling 을 읽지 않는다',
     (code.match(/.{0,40}counseling.{0,40}/) || [''])[0]);
  ok(!/상담/.test(code), '함수가 만드는 프롬프트에 「상담」 이 없다',
     (code.match(/.{0,40}상담.{0,40}/) || [''])[0]);
  //  관찰기록은 **그대로 있어야** 합니다 — 같이 지워 버리면 초안이 빈 글이 됩니다.
  ok(/observations/.test(code) && /관찰 누가기록/.test(code),
     '관찰 누가기록은 그대로 쓴다 (같이 지워지지 않았다)');

  // ── ② 보내는 쪽 (화면) ───────────────────────────────────────
  const b = await launch();
  const pg = await openApp(b, { as: 'teacher' });

  //  함수로 가는 꾸러미를 가로채서 **실제로 무엇이 실리는지** 본다.
  //  ⚠️ 코드를 읽어 'counseling: 이 없네' 로 넘기면, 나중에 다른 자리에서
  //     실어 보내도 시험이 통과해 버립니다. 떠나는 짐을 직접 엽니다.
  const sent = await pg.evaluate(async () => {
    let body = null;
    const real = sb.functions.invoke;
    sb.functions.invoke = (name, opts) => {
      body = (opts && opts.body) || {};
      return Promise.resolve({ data: { draft: '시험용' }, error: null });
    };
    //  학생 하나를 골라 두고 초안 만들기를 부른다
    try {
      const st = (schoolStudents || [])[0];
      if (!st) return { 오류: '학생이 없음' };
      window.s360Id = st.id;
      try { s360Id = st.id; } catch (e) {}
      await generateAssessmentDraft();
    } catch (e) { return { 오류: String(e).slice(0, 140), 짐: body }; }
    finally { sb.functions.invoke = real; }
    return { 짐: body };
  });

  const 짐 = sent && sent.짐;
  ok(!!짐, '초안 만들기가 함수로 짐을 보냈다', sent && sent.오류);
  if (짐) {
    const keys = Object.keys(짐);
    ok(!('counseling' in 짐), '짐에 counseling 칸이 아예 없다', keys.join(', '));
    //  칸 이름만이 아니라 **값**도 본다 — 다른 이름으로 숨어 들어갔는지.
    const 글 = JSON.stringify(짐);
    ok(!/상담|생활지도|counsel/i.test(글), '짐 어디에도 상담 기록이 섞이지 않았다',
       (글.match(/.{0,50}(상담|생활지도|counsel).{0,50}/i) || [''])[0]);
    ok(keys.includes('observations'), '관찰기록은 그대로 보낸다', keys.join(', '));
  }

  await b.close();
  done();
})();
