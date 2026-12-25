// 🎨 「AI 가 만든 화면」 티가 다시 끼어드는지 지키는 시험.
//
//  unslop 으로 훑어 고친 세 가지를 지킵니다:
//    ① 옆줄 아이콘 14개가 모두 같은 선 그림일 것 (개선창만 💡 였습니다)
//    ② 생기부 초안 칸에 보라색과 🤖·✨ 가 없을 것
//    ③ 색이 도는 그라데이션이 없을 것
//
//  ⚠️ 글자로 찾지 않습니다. '💡 가 없나' 를 세면 이모지를 다른 걸로
//     바꿔 놓아도 통과해 버립니다. 옆줄은 **그려진 아이콘의 종류와 크기**를
//     재고, 그라데이션은 **두 색의 색상환 거리**를 잽니다. 그래야 새로
//     들어온 것도 걸립니다.
const fs = require('fs'), path = require('path');
const { launch, openApp, ok, done, ROOT } = require('./_harness.js');

// 색을 색상환 각도로. 거의 무채색이면 null (명암만 바뀌는 건 봐줍니다)
function hue(hex) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 18) return null;
  let h;
  if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

(async () => {
  console.log('\n══ 화면에 「AI 가 만든 티」 가 없는지 ══\n');

  // ───────────────────────────────────────────────────────────
  // ③ 색이 도는 그라데이션 — 파일 전체를 잽니다.
  //    화면을 띄워 재면 '그 순간 안 그려진' 위젯은 빠집니다. 실제로
  //    처음 훑을 때 1군데만 보였는데, 파일을 재니 9군데였습니다.
  // ───────────────────────────────────────────────────────────
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').split('\n');
  const spun = [];
  src.forEach((L, i) => {
    [...L.matchAll(/linear-gradient\([^)]*\)/g)].forEach((m) => {
      const hs = [...m[0].matchAll(/#[0-9a-fA-F]{6}/g)].map((x) => hue(x[0])).filter((x) => x !== null);
      if (hs.length < 2) return;
      let d = Math.max(...hs) - Math.min(...hs);
      if (d > 180) d = 360 - d;                     // 색상환은 둥급니다
      if (d > 25) spun.push(`줄 ${i + 1}: ${m[0].slice(0, 56)} (${Math.round(d)}°)`);
    });
  });
  ok(spun.length === 0, '색이 25° 넘게 도는 그라데이션이 없다', spun.slice(0, 4).join(' / '));

  const b = await launch();
  const pg = await openApp(b, { as: 'teacher' });

  // ───────────────────────────────────────────────────────────
  // ① 옆줄 아이콘 — 숨어 있는 것까지 보이게 한 뒤 잽니다.
  //    ⚠️ 여기서 한 번 데었습니다. sb-* 는 처음에 display:none 이라
  //       그냥 재면 전부 0x0 이 나와 '다 똑같다' 고 통과합니다.
  // ───────────────────────────────────────────────────────────
  await pg.evaluate(() => { try { applySidebarRoles(); } catch (e) {} });
  await pg.waitForTimeout(250);

  //  ⚠️ '내 프로필'(sb-me)은 아이콘이 아니라 얼굴 사진 자리라 빼야 합니다.
  //     id 로 빼면 단추 이름이 바뀔 때 조용히 샙니다. **구조로** 가릅니다 —
  //     길잡이 단추는 아이콘 밑에 글자 딱지(<span>홈</span>)가 붙어 있고,
  //     얼굴 자리는 그 딱지가 없습니다.
  const icons = await pg.evaluate(() => {
    const 길잡이 = [...document.querySelectorAll('.sb-btn[id^="sb-"]')]
      .filter((el) => !!el.querySelector(':scope > span'));
    return 길잡이.map((el) => {
      const svg = el.querySelector('svg');
      const first = el.firstElementChild;
      const r = svg ? svg.getBoundingClientRect() : (first ? first.getBoundingClientRect() : { width: 0, height: 0 });
      return {
        id: el.id,
        보임: getComputedStyle(el).display !== 'none',
        선그림: !!svg,
        너비: Math.round(r.width), 높이: Math.round(r.height),
        획: svg ? (svg.getAttribute('stroke-width') || '') : '',
      };
    });
  });
  const shown = icons.filter((x) => x.보임);
  ok(shown.length >= 10, `옆줄 단추가 ${shown.length}개 보인다 (재려면 여럿 보여야 합니다)`, shown.length);

  const 그림아닌것 = shown.filter((x) => !x.선그림).map((x) => x.id);
  ok(그림아닌것.length === 0, '옆줄 단추가 모두 선 그림이다 (이모지 아이콘 없음)', 그림아닌것.join(', '));

  const 크기 = [...new Set(shown.filter((x) => x.선그림).map((x) => x.너비 + '×' + x.높이))];
  ok(크기.length === 1, `옆줄 아이콘 크기가 한 가지다 → ${크기[0]}`, 크기.join(' · '));

  const 획 = [...new Set(shown.filter((x) => x.선그림).map((x) => x.획))];
  ok(획.length === 1, `옆줄 아이콘 획 굵기가 한 가지다 → ${획[0]}`, 획.join(' · '));

  // ───────────────────────────────────────────────────────────
  // ② 생기부 초안 칸 — 그려 놓고 '칠해진 색' 을 잽니다.
  // ───────────────────────────────────────────────────────────
  const card = await pg.evaluate(() => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-99999px;top:0;width:900px';
    document.body.appendChild(host);
    try { host.innerHTML = s360AssessmentCard(); } catch (e) { return { 오류: String(e) }; }
    const 글 = host.textContent || '';
    const 색 = [];
    host.querySelectorAll('*').forEach((el) => {
      const cs = getComputedStyle(el);
      [cs.color, cs.backgroundColor, cs.borderTopColor, cs.backgroundImage].forEach((v) => v && 색.push(v));
    });
    host.remove();
    return { 글, 색: 색.join(' ') };
  });
  ok(!card.오류, '초안 칸이 그려진다', card.오류);

  // 보라 — 빨강과 파랑이 높고 초록이 낮은 색
  const 보라 = [...String(card.색).matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g)]
    .map((m) => [+m[1], +m[2], +m[3]])
    .filter(([r, g, bb]) => bb > 90 && r > 60 && bb - g > 60 && r - g > 30);
  ok(보라.length === 0, '초안 칸에 보라색이 없다', 보라.slice(0, 3).map((c) => 'rgb(' + c.join(',') + ')').join(' '));

  const 이모지 = (String(card.글).match(/\p{Extended_Pictographic}/gu) || []);
  ok(이모지.length === 0, '초안 칸에 이모지가 없다', 이모지.join(' '));

  //  ⚠️ 처음엔 초안 칸 하나만 봤습니다. 그래서 독후감 분석 **결과** 머리에
  //     남아 있던 🤖 를 놓쳤습니다 — 눌러야 나오는 칸이라 화면에도 안 보입니다.
  //     'AI 라고 티 내는 꾸밈' 을 쓰는 칸은 둘이니 둘 다 그려서 봅니다.
  const ai = await pg.evaluate(() => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-99999px;top:0;width:900px';
    document.body.appendChild(host);
    const 글 = [], 색 = [];
    try {
      // 네 가지 판정(높음·있음·낮음·보류)을 다 그려 본다
      ['high', 'medium', 'low', 'unknown'].forEach((lv) => {
        host.innerHTML = renderAiAnalysis({ likelihood: lv, score: 50, summary: '', signals: [], excerpts: [] }, {}, 300);
        글.push(host.textContent || '');
        host.querySelectorAll('*').forEach((el) => {
          const cs = getComputedStyle(el);
          색.push(cs.color, cs.backgroundColor, cs.borderTopColor);
        });
      });
    } catch (e) { host.remove(); return { 오류: String(e) }; }
    host.remove();
    return { 글: 글.join(' '), 색: 색.join(' ') };
  });
  ok(!ai.오류, '독후감 분석 결과 칸이 그려진다', ai.오류);

  const 로봇 = (String(ai.글).match(/🤖|✨/gu) || []);
  ok(로봇.length === 0, '분석 결과 머리에 🤖·✨ 가 없다', 로봇.join(' '));

  const ai보라 = [...String(ai.색).matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g)]
    .map((m) => [+m[1], +m[2], +m[3]])
    .filter(([r, g, bb]) => bb > 90 && r > 60 && bb - g > 60 && r - g > 30);
  ok(ai보라.length === 0, '분석 결과 칸에 보라색이 없다', ai보라.slice(0, 3).map((c) => 'rgb(' + c.join(',') + ')').join(' '));

  // ───────────────────────────────────────────────────────────
  // 학사관리·운영관리 — 이모지를 떼고 글자만 남긴 곳
  //
  //  ⚠️ 탭은 snBar() 라는 **공용 부품**을 지나갑니다. TCS·결재 탭줄도
  //     같은 부품을 쓰고 거기는 아직 이모지가 있습니다. 그러니 '부품에
  //     이모지가 없나' 로 재면 안 되고, **이 화면에 그려진 것**을 셉니다.
  // ───────────────────────────────────────────────────────────
  for (const [모드, 이름] of [['school', '학사관리'], ['ops', '운영관리']]) {
    await pg.evaluate((m) => { try { setMode(m); } catch (e) {} }, 모드);
    await pg.waitForTimeout(1100);

    const r = await pg.evaluate(() => {
      //  ⚠️ \p{Extended_Pictographic} 하나로 재면 ◀ ▶ 같은 **색 없는 삼각형
      //     글자**까지 이모지로 잡습니다. 유니코드가 그것들도 '그림문자' 로
      //     치기 때문인데, 화면에서는 그냥 글자색을 따르는 기호라 흔한 티가
      //     아닙니다. '기본이 그림으로 그려지는 것' 만 셉니다 —
      //       ① 기본이 이모지인 글자(✅ ➕ 📄)
      //       ② 뒤에 FE0F 가 붙어 이모지로 그려 달라고 한 것(✏️ ⚙️)
      //       ③ U+1F000 위쪽 그림문자 영역(🗂 🐷 …)
      const EMO = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|[\u{1F000}-\u{1FAFF}]/gu;
      let 이모지 = [];
      document.querySelectorAll('*').forEach((el) => {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) return;
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
        const m = own.match(EMO);
        if (m) 이모지 = 이모지.concat(m.map(() => own.replace(/\s+/g, ' ').trim().slice(0, 26)));
      });
      const tile = document.getElementById('school-header-icon');
      return {
        이모지: [...new Set(이모지)],
        머리이름: (document.getElementById('school-header-name') || {}).textContent || '',
        타일그림: !!(tile && tile.querySelector('svg')),
        //  textContent 로 꽂으면 <svg …> 가 글자 그대로 보입니다. 그 사고를 잡습니다.
        타일글자샘: /<svg/.test((tile && tile.textContent) || ''),
        탭수: document.querySelectorAll('[data-snbar="school"] button').length,
      };
    });

    ok(r.머리이름 === 이름, `${이름} 머리글이 맞다`, r.머리이름);
    ok(r.탭수 >= 5, `${이름} 탭이 ${r.탭수}개 그려진다`, r.탭수);
    ok(r.타일그림, `${이름} 머리 타일이 선 그림이다`, r.타일그림);
    ok(!r.타일글자샘, `${이름} 머리 타일에 <svg 글자가 새지 않는다`, r.타일글자샘);
    ok(r.이모지.length === 0, `${이름} 화면에 이모지가 없다`, r.이모지.slice(0, 5).join(' / '));
  }

  // ───────────────────────────────────────────────────────────
  // 공동체 설정 (관리자 페이지) — 38군데였던 곳
  //
  //  ⚠️ 탭 10개는 표가 아니라 HTML 에 박혀 있고, 이름이 data-ko·data-en·
  //     본문 **세 군데**에 따로 적혀 있습니다. 한 군데만 고치면 말을
  //     바꾸는 순간(applyI18n) 이모지가 되살아납니다. 그래서 글자를
  //     세지 않고 **한국어·영어 양쪽으로 그려 보고** 잽니다.
  // ───────────────────────────────────────────────────────────
  await pg.evaluate(() => { try { setMode('admin'); } catch (e) {} });
  await pg.waitForTimeout(1400);

  for (const 말 of ['ko', 'en']) {
    const r = await pg.evaluate((lang) => {
      try { APP_LANG = lang; applyI18n(); } catch (e) {}
      const EMO = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|[\u{1F000}-\u{1FAFF}]/gu;
      let 이모지 = [];
      document.querySelectorAll('*').forEach((el) => {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) return;
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
        const m = own.match(EMO);
        if (m) 이모지 = 이모지.concat(m.map(() => own.replace(/\s+/g, ' ').trim().slice(0, 26)));
      });
      //  탭의 '숨은 이름' 까지 본다 — 지금 안 쓰는 말에 이모지가 남아 있으면
      //  말을 바꾸는 순간 되살아납니다.
      const 숨은 = [];
      document.querySelectorAll('[id^="adm-tab-"]').forEach((el) => {
        ['data-ko', 'data-en'].forEach((k) => {
          const v = el.getAttribute(k) || '';
          if (v.match(EMO)) 숨은.push(k + '=' + v.slice(0, 20));
        });
      });
      return { 이모지: [...new Set(이모지)], 숨은, 탭수: document.querySelectorAll('[id^="adm-tab-"]').length };
    }, 말);

    ok(r.탭수 === 10, `공동체 설정 탭이 10개 있다 (${말})`, r.탭수);
    ok(r.이모지.length === 0, `공동체 설정 화면에 이모지가 없다 (${말})`, r.이모지.slice(0, 5).join(' / '));
    ok(r.숨은.length === 0, `탭의 숨은 이름에도 이모지가 없다 (${말})`, r.숨은.slice(0, 4).join(' / '));
  }
  await pg.evaluate(() => { try { APP_LANG = 'ko'; applyI18n(); } catch (e) {} });

  // ───────────────────────────────────────────────────────────
  // 학사관리 **안쪽 폼** — 탭을 다 열어 보고 잽니다
  //
  //  ⚠️ 여기서 크게 데었습니다. 「학사관리 이모지 38 → 0」 이라고
  //     말씀드렸는데, 그건 **탭 하나(학생)만 열어 놓고** 잰 것이었습니다.
  //     일일기록·주간 피드백·생활기록부 안쪽 폼은 그때 안 그려져 있어서
  //     한 개도 못 봤고, 선교사님 화면에는 그대로 남아 있었습니다.
  //     그래서 이 시험은 **탭 11개 + 생활기록부 칸 14개를 다 열어** 봅니다.
  //
  //  ※ ✕ · ✔ · › 같은 글자 기호는 이모지가 아닙니다 (닫기·표시·화살표).
  //     그림으로 뜨는 것(Emoji_Presentation)과 VS16 붙은 것만 셉니다.
  //  ※ 탭을 옮길 때 school-main 을 비웁니다. 안 비우면 앞 탭이 남아
  //     있어서 '그려지지도 않은 탭' 이 깨끗한 것처럼 보입니다.
  // ───────────────────────────────────────────────────────────
  const 학사탭 = ['student', 'record', 'reading', 'memory', 'daily', 'feedback',
                  'review', 'parents', 'timetable', 'attendance', 'leave'];
  await pg.evaluate(() => { try { setMode('school'); } catch (e) {} });
  await pg.waitForTimeout(700);

  const 학사 = await pg.evaluate(async (탭들) => {
    const EMO = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|[\u{1F000}-\u{1FAFF}]/gu;
    const 재기 = () => {
      const host = document.getElementById('school-main');
      if (!host) return ['school-main 이 없다'];
      const out = [];
      host.querySelectorAll('*').forEach((el) => {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) return;
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
        if (own.match(EMO)) out.push(own.replace(/\s+/g, ' ').trim().slice(0, 26));
        //  아이콘을 뗀 자리에 undefined 가 찍히지 않는지도 같이 봅니다.
        if (/undefined/.test(own)) out.push('undefined ← ' + own.replace(/\s+/g, ' ').trim().slice(0, 26));
      });
      return out;
    };
    //  ⚠️ '그려졌나' 를 school-main 안의 칸 수로 세었다가 또 데었습니다.
    //     일부러 renderDailyHub 를 던지게 해 봤더니 **그래도 통과**했습니다 —
    //     왼쪽 학생 명단이 든 **껍데기**는 이미 그려져 있어서입니다.
    //     그려야 할 것은 **오른쪽 내용 칸**이니 거기를 잽니다.
    const 내용칸 = () => document.getElementById('s360-detail') || document.getElementById('school-main');
    const 찼나 = () => {
      const c = 내용칸();
      return !!c && (c.textContent || '').trim().length >= 20;
    };
    const 열기 = async (탭) => {
      const h = document.getElementById('school-main');
      if (h) h.innerHTML = '';
      try { setSchoolSubMode(탭); } catch (e) { return ['탭 오류 ' + 탭]; }
      await new Promise((r) => setTimeout(r, 650));
      const 첫애 = document.querySelector('#school-main [onclick*="openS360"]');
      if (첫애) { 첫애.click(); await new Promise((r) => setTimeout(r, 750)); }
      return null;
    };
    const 샌것 = {}, 빈탭 = []; let 그린탭 = 0, 그린칸 = 0;
    for (const 탭 of 탭들) {
      const e = await 열기(탭);
      if (e) { 샌것[탭] = e; 빈탭.push(탭); continue; }
      if (찼나()) 그린탭++; else 빈탭.push(탭);
      const h = 재기();
      if (h.length) 샌것[탭] = [...new Set(h)];
    }
    //  생활기록부 14칸 — 눌러야 나오는 안쪽 폼입니다.
    await 열기('record');
    for (const s of (typeof TCS_SECTIONS !== 'undefined' ? TCS_SECTIONS : [])) {
      try { openTcsSection(s.id); } catch (e) { 샌것['생기부/' + s.id] = ['오류']; continue; }
      await new Promise((r) => setTimeout(r, 500));
      if (찼나()) 그린칸++; else 빈탭.push('생기부/' + s.id);
      const h = 재기();
      if (h.length) 샌것['생기부/' + s.id] = [...new Set(h)];
    }
    return { 샌것, 빈탭, 그린탭, 그린칸, 칸수: (typeof TCS_SECTIONS !== 'undefined' ? TCS_SECTIONS.length : 0) };
  }, 학사탭);

  //  ⚠️ '아무것도 안 그려져서 깨끗하다' 를 통과로 세지 않기 위한 빗장입니다.
  ok(학사.그린탭 === 학사탭.length, `학사 탭 ${학사탭.length}개가 모두 그려진다`,
     `${학사.그린탭}/${학사탭.length} · 빈 곳: ${학사.빈탭.join(' ')}`);
  ok(학사.칸수 === 14 && 학사.그린칸 === 14, '생활기록부 14칸이 모두 그려진다',
     `${학사.그린칸}/${학사.칸수} · 빈 곳: ${학사.빈탭.join(' ')}`);
  const 샌곳 = Object.keys(학사.샌것);
  ok(샌곳.length === 0, '학사관리 모든 탭·생기부 안쪽 폼에 이모지가 없다',
     샌곳.slice(0, 4).map((k) => k + ': ' + 학사.샌것[k].slice(0, 2).join(' ')).join(' | '));

  // ───────────────────────────────────────────────────────────
  // 로그인·회원가입 화면 — 앱을 켜면 모두가 **처음 보는** 곳
  //
  //  ⚠️ 시험 밑판은 들어가자마자 auth-screen 을 숨깁니다. 그냥 재면
  //     전부 0x0 이라 '이모지가 없다' 로 통과해 버립니다 — 다시 보이게
  //     한 뒤에 잽니다. (옆줄 아이콘 때 똑같이 데었습니다)
  //  ※ 인사말 글 자체(샬롬 · 다시 만나서 반가워요)는 선교사님이 그대로
  //     두기로 하셨습니다. 여기서 재는 것은 **이모지** 뿐입니다.
  // ───────────────────────────────────────────────────────────
  await pg.evaluate(() => {
    const a = document.getElementById('auth-screen');
    if (a) a.style.display = 'flex';
    const app = document.getElementById('app');
    if (app) app.style.display = 'none';
  });
  await pg.waitForTimeout(300);

  for (const [탭, 이름] of [['signin', '로그인'], ['signup', '회원가입']]) {
    const r = await pg.evaluate((t) => {
      try { switchTab(t); } catch (e) {}
      const EMO = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|[\u{1F000}-\u{1FAFF}]/gu;
      let 이모지 = [];
      document.querySelectorAll('#auth-screen *').forEach((el) => {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) return;
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
        const m = own.match(EMO);
        if (m) 이모지 = 이모지.concat(m.map(() => own.replace(/\s+/g, ' ').trim().slice(0, 24)));
      });
      //  말을 바꿨을 때 되살아나는 것까지. data-ko·data-en 양쪽을 본다.
      const 숨은 = [];
      document.querySelectorAll('#auth-screen [data-ko],#auth-screen [data-en]').forEach((el) => {
        ['data-ko', 'data-en'].forEach((k) => {
          const v = el.getAttribute(k) || '';
          if (v.match(EMO)) 숨은.push(k + '=' + v.slice(0, 20));
        });
      });
      const 네모 = [...document.querySelectorAll('.feat-icon')];
      return {
        이모지: [...new Set(이모지)], 숨은,
        네모수: 네모.length,
        네모그림: 네모.filter((e) => e.querySelector('svg')).length,
      };
    }, 탭);

    ok(r.이모지.length === 0, `${이름} 화면에 이모지가 없다`, r.이모지.slice(0, 5).join(' / '));
    ok(r.숨은.length === 0, `${이름} 의 숨은 이름에도 이모지가 없다`, r.숨은.slice(0, 4).join(' / '));
    ok(r.네모수 === 4 && r.네모그림 === 4, `안내 네모 4개가 모두 선 그림이다 (${이름})`, `${r.네모그림}/${r.네모수}`);
  }

  await b.close();
  done();
})();
