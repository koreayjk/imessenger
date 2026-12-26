//  📷 사진 올리기가 '용량 확인' 때문에 기다리지 않는가
//
//  올리기 전에 서버에 용량을 묻습니다. 그 답이 8.5초씩 걸려 늘 실패했고,
//  그동안 사진은 올라가기 시작도 못 했습니다 (2026-12-26 서버 기록).
//  서버도 고쳤지만, 다시 느려져도 사진은 기다리지 않아야 합니다.
//  그렇다고 한도까지 안 보면 안 되니 그것도 같이 잽니다.
const { launch, openApp, ok, done } = require('./_harness.js');

(async () => {
  const b = await launch();
  const 올리기 = (pg, 답) => pg.evaluate(async (답) => {
    _csCache = null; if (typeof _csDeadUntil !== 'undefined') _csDeadUntil = 0;
    let 물음 = 0;
    const 원래 = sb.rpc;
    sb.rpc = (n, a) => {
      if (n !== 'community_storage_one') return 원래.call(sb, n, a);
      물음++;
      if (답 === '늦음') return new Promise((r) => setTimeout(() => r({ data: null, error: { message: 'canceling statement due to statement timeout' } }), 8500));
      return Promise.resolve({ data: [답], error: null });
    };
    const 한번 = async () => {
      const t0 = performance.now();
      const r = await sb.storage.from('messenger').upload('chat/c/x.jpg', new Blob(['x'.repeat(2000)], { type: 'image/jpeg' }), {});
      return { ms: Math.round(performance.now() - t0), 막힘: !!(r && r.error), 말: r && r.error && r.error.message };
    };
    const 첫 = await 한번(), 둘 = await 한번();
    sb.rpc = 원래;
    return { 첫, 둘, 물음 };
  }, 답);

  const pg = await openApp(b, { as: 'student' });
  console.log('\n── 서버가 8.5초 동안 답을 못 할 때');
  const 늦 = await 올리기(pg, '늦음');
  ok(늦.물음 >= 1, '용량을 묻기는 한다 (안 물으면 아래는 헛시험)', 늦.물음);
  ok(늦.첫.ms < 4000, `첫 사진이 4초 안에 올라간다 (${늦.첫.ms}ms)`, 늦.첫.ms);
  ok(!늦.첫.막힘, '확인을 못 했다고 사진을 막지 않는다', 늦.첫.말);
  ok(늦.둘.ms < 500, `이어 올리는 사진은 바로 올라간다 (${늦.둘.ms}ms)`, 늦.둘.ms);

  console.log('\n── 서버가 제때 답할 때');
  const 남음 = await 올리기(pg, { '사용 바이트': 1000, '한도 MB': 5120, '볼 수 있음': true });
  ok(!남음.첫.막힘 && 남음.첫.ms < 500, '자리가 남으면 바로 올라간다', JSON.stringify(남음.첫));
  const 가득 = await 올리기(pg, { '사용 바이트': 5120 * 1048576, '한도 MB': 5120, '볼 수 있음': true });
  ok(가득.첫.막힘 && /가득/.test(가득.첫.말 || ''), '가득 찼으면 막고 까닭을 말한다', JSON.stringify(가득.첫));

  await b.close();
  done();
})();
