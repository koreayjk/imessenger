//  🌐 생활기록부 영어 출력 — 개선창 · 나라 (IMOHP, 2026-11-15)
//
//    「영어로도 출력할 수 있으면 좋겠습니다.」
//
//  재 보니 껍데기는 이미 있었습니다 — buildTcsPreviewHtml(lang) 이 언어를
//  **받기는 하는데**, 부르는 곳마다 'ko' 로 박혀 있고 안쪽 글자도 전부
//  한글이었습니다. 즉 lang 은 아무 일도 안 하고 있었습니다.
//
//  ⚠️ 영어로 바뀌는 것은 **칸 이름**입니다. 선생님과 아이들이 한글로 적어
//     넣은 내용은 한글 그대로 나옵니다. 그 내용까지 번역하면 기록을 제가
//     고쳐 쓰는 셈입니다 — 생활기록부에 그렇게 하면 안 됩니다.
//  ⚠️ 이 서식은 한국 생활기록부 별지(제7·9·11호)를 따릅니다. 영어판은
//     그 공식 서식이 아니라 읽기 위한 번역본입니다.
//  ⚠️ 출력 언어는 **앱 화면 언어와 따로** 둡니다. 한국 기관에 낼 것은
//     한글로, 현지 학교에 낼 것은 영어로 — 같은 아이 것을 둘 다 뽑습니다.
//
//  재는 것:
//   ① 한글로 뽑으면 전과 똑같다 (바꾸면서 한글판이 망가지면 안 된다)
//   ② 영어로 뽑으면 칸 이름·섹션 제목이 영어다
//   ③ 적어 넣은 내용은 번역하지 않는다 ← 가장 중요한 선
//   ④ 학년·출결 칸 이름도 영어다 (열쇠는 그대로여서 숫자가 안 어긋난다)
//   ⑤ 교과 표 머리는 화면 언어가 아니라 **출력 언어**를 따른다
//   ⑥ 미리보기에 한글/English 단추가 있고, 누르면 다시 그린다
//   ⑦ PDF 제목·바닥글·발급일도 고른 언어를 따른다
//   ⑧ 빈 칸 안내말도 영어다
const { launch, openApp, ok, done } = require('./_harness');

//  한 아이치 기록 — 한글로 적어 넣은 내용을 일부러 섞는다
const SEED = `
  tcsCurrentStudent = { id:'s1', name:'홍길동', grade:'G10 (고1)' };
  tcsOrgs = []; tcsSelectedOrgId = ''; tcsInclude = null; tcsPrintGrade = 'ALL';
  tcsRecords = {
    personal: { name_ko:'홍길동', name_en:'Hong Gildong', birth:'2009-04-02',
                gender:'남', nationality:'대한민국', address:'서울시 강남구',
                father_name:'홍아버지', father_phone:'010-0000-0000' },
    school:   { school_name:'리뉴젠 아카데미', school_type:'대안학교',
                enroll_date:'2024-03-02', course:'일반' },
    attendance: { g10: JSON.stringify({ '수업일수':'190', '결석_질병':'2', '특기사항':'개근에 가까움' }) },
    academic: { g10_grades: JSON.stringify([
                  { sem:'1', area:'국어', name:'문학', score:'92', detail:'발표를 잘함' } ]),
                total_credits:'32', avg_score:'88' },
    faith:    { baptism:'2023-05-01', church:'사랑의교회', scripture:'요한복음 3:16' },
    career:   { career_goal:'교사', sat:'1400' },
    comment:  { comment_ko:'성실하고 친구를 잘 돕습니다.', teacher_name:'김선생' },
  };
`;

(async () => {
const b = await launch();

// ── ①② 한글판 · 영어판 ──────────────────────────────────────
console.log('\n① 한글로 뽑기 (전과 같아야 한다)');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate((seed) => {
    eval(seed);
    const strip = (h) => { const d=document.createElement('div'); d.innerHTML=h; return d.innerText.replace(/\s+/g,' '); };
    return { ko: strip(buildTcsPreviewHtml('ko')), en: strip(buildTcsPreviewHtml('en')) };
  }, SEED);

  ok(/학생 종합 기록부/.test(r.ko), '제목이 한글이다');
  ok(/인적사항/.test(r.ko) && /학적사항/.test(r.ko), '섹션 제목이 한글이다');
  ok(/성명 \(한글\)/.test(r.ko), '칸 이름이 한글이다');
  ok(/담임교사/.test(r.ko) && /위 내용이 사실과 다름없음/.test(r.ko), '확인란도 한글이다');

  console.log('\n② 영어로 뽑기');
  ok(/STUDENT COMPREHENSIVE RECORD/.test(r.en), '제목이 영어다');
  ok(/Personal Information/.test(r.en),  '인적사항 → Personal Information', r.en.slice(0,60));
  ok(/Enrollment/.test(r.en),            '학적사항 → Enrollment');
  ok(/Attendance/.test(r.en),            '출결상황 → Attendance');
  ok(/Academic Performance/.test(r.en),  '교과학습발달상황 → Academic Performance');
  ok(/Faith & Character/.test(r.en),     '신앙 및 인성 → Faith & Character');
  ok(/Career & College/.test(r.en),      '진로 및 진학 → Career & College');
  ok(/Homeroom Teacher/.test(r.en),      '담임교사 → Homeroom Teacher');
  ok(/Date of Birth/.test(r.en),         '생년월일 → Date of Birth');
  ok(/I certify that the above is true/.test(r.en), '확인 문구도 영어다');
  ok(!/인적사항|학적사항|출결상황|생년월일|담임교사/.test(r.en),
     '영어판에 한글 칸 이름이 안 섞인다',
     (r.en.match(/인적사항|학적사항|출결상황|생년월일|담임교사/) || [])[0]);

  console.log('\n③ 적어 넣은 내용은 그대로 ← 번역하면 기록을 고쳐 쓰는 것이다');
  ['홍길동','서울시 강남구','사랑의교회','성실하고 친구를 잘 돕습니다',
   '발표를 잘함','리뉴젠 아카데미','개근에 가까움'].forEach(v => {
    ok(r.en.includes(v), `「${v}」 은 영어판에도 적은 그대로 나온다`);
  });
  ok(/Hong Gildong/.test(r.en) && /Hong Gildong/.test(r.ko),
     '영문 이름 칸은 양쪽 다 그대로');

  console.log('\n④ 학년 · 출결 칸 이름');
  ok(/G10 \(Grade 10\)/.test(r.en), '학년이 G10 (Grade 10)', (r.en.match(/G10[^·|]{0,16}/)||[])[0]);
  ok(/G10 \(고1\)/.test(r.ko),      '한글판은 G10 (고1) 그대로');
  ok(/Absence/.test(r.en) && /Tardy/.test(r.en), '결석·지각 → Absence·Tardy');
  ok(/Illness/.test(r.en) && /Unexcused/.test(r.en), '질병·미인정 → Illness·Unexcused');
  ok(/School days/.test(r.en) && /Remarks/.test(r.en), '수업일수·특기사항도 영어');
  ok(/190/.test(r.en) && /190/.test(r.ko), '숫자는 양쪽 다 제자리에 있다 (열쇠를 안 바꿨다)');

  console.log('\n⑧ 빈 칸 안내말');
  const empty = await pg.evaluate(() => {
    tcsRecords = { personal:{}, school:{}, faith:{}, career:{}, comment:{}, attendance:{}, academic:{} };
    const strip = (h) => { const d=document.createElement('div'); d.innerHTML=h; return d.innerText.replace(/\s+/g,' '); };
    return { ko: strip(buildTcsPreviewHtml('ko')), en: strip(buildTcsPreviewHtml('en')) };
  });
  ok(/No attendance records/.test(empty.en), '출결 없음 → No attendance records', empty.en.slice(0,90));
  ok(/No academic records/.test(empty.en),   '성적 없음 → No academic records');
  ok(/No overall comment/.test(empty.en),    '종합의견 없음도 영어');
  ok(/출결 기록이 없습니다/.test(empty.ko),  '한글판은 그대로');
  await pg.close();
}

// ── ⑤ 표 머리는 화면 언어가 아니라 출력 언어 ────────────────
console.log('\n⑤ 교과 표 머리 — 화면 언어에 끌려가지 않는다');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate((seed) => {
    eval(seed);
    const strip = (h) => { const d=document.createElement('div'); d.innerHTML=h; return d.innerText.replace(/\s+/g,' '); };
    //  ⚠️ 앱 화면을 영어로 두고 **한글 기록부**를 뽑는 경우.
    //     전에는 TCS_ACAD_FIELDS.label(= 화면 언어)을 그대로 써서 칸 이름만
    //     영어로 남았습니다.
    APP_LANG = 'en';
    const koDoc = strip(buildTcsPreviewHtml('ko'));
    APP_LANG = 'ko';
    const enDoc = strip(buildTcsPreviewHtml('en'));
    return { koDoc, enDoc };
  }, SEED);
  ok(/학기/.test(r.koDoc) && /원점수/.test(r.koDoc),
     '화면이 영어여도 한글 기록부의 표 머리는 한글', r.koDoc.slice(0, 90));
  ok(/Term/.test(r.enDoc) && /Score/.test(r.enDoc),
     '화면이 한글이어도 영어 기록부의 표 머리는 영어', r.enDoc.slice(0, 90));
  ok(/Course/.test(r.enDoc) && /Detailed Abilities & Remarks/.test(r.enDoc),
     '세부능력 및 특기사항도 영어');
  await pg.close();
}

// ── ⑥ 미리보기 단추 ─────────────────────────────────────────
console.log('\n⑥ 한글 / English 단추');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async (seed) => {
    eval(seed);
    tcsDocLang = 'ko';
    await showTcsPreview();
    await new Promise(r => setTimeout(r, 300));
    const bar = document.getElementById('tcs-doc-lang');
    const txt = () => (document.getElementById('tcs-preview-content')||{}).innerText || '';
    const before = txt();
    setTcsDocLang('en');
    const after = txt();
    setTcsDocLang('엉뚱한값');
    const bad = tcsDocLang;
    const ov = document.getElementById('tcs-preview-overlay'); if (ov) ov.remove();
    return { has: !!bar, btns: bar ? [...bar.querySelectorAll('button')].map(x=>x.textContent.trim()) : [],
             before, after, bad };
  }, SEED);
  ok(r.has, '미리보기 머리에 언어 칸이 있다');
  ok(r.btns.join(',') === '한글,English', '한글 / English 두 단추', r.btns.join(','));
  ok(/학생 종합 기록부/.test(r.before), '처음엔 한글로 보인다');
  ok(/STUDENT COMPREHENSIVE RECORD/.test(r.after) && !/인적사항/.test(r.after),
     'English 를 누르면 그 자리에서 영어로 다시 그린다', r.after.slice(0, 70));
  ok(r.bad === 'ko', '모르는 값을 넣으면 한글로 둔다 (영어로 튀지 않는다)', r.bad);
  await pg.close();
}

// ── ⑦ PDF 제목 · 바닥글 ─────────────────────────────────────
console.log('\n⑦ PDF');
{
  const pg = await openApp(b, { as:'teacher' });
  const r = await pg.evaluate(async (seed) => {
    eval(seed);
    const got = {};
    let key = '';
    window.openPrintDoc = (o) => { got[key] = o; return null; };
    tcsDocLang = 'ko'; key = 'ko'; await printTcsPdf();
    tcsDocLang = 'en'; key = 'en'; await printTcsPdf();
    //  바닥글의 「발급일」 은 buildPrintDoc 이 찍는다 — 그것도 따라가야 한다
    const foot = (o) => { const d=document.createElement('div');
      d.innerHTML = buildPrintDoc(o); return d.innerText.replace(/\s+/g,' '); };
    return { ko: got.ko, en: got.en, footKo: foot(got.ko), footEn: foot(got.en) };
  }, SEED);
  ok(/TCS 기록부/.test(r.ko.title),          '한글 PDF 제목', r.ko.title);
  ok(/TCS Student Record/.test(r.en.title),  '영어 PDF 제목', r.en.title);
  ok(/생활기록부/.test(r.ko.footerNote),     '한글 바닥글', r.ko.footerNote);
  ok(/Student Record/.test(r.en.footerNote) && !/생활기록부/.test(r.en.footerNote),
     '영어 바닥글', r.en.footerNote);
  ok(r.en.lang === 'en', '인쇄 틀에도 언어를 넘긴다', r.en.lang);
  ok(/발급일/.test(r.footKo),  '한글 인쇄물 바닥글은 「발급일」');
  ok(/Issued/.test(r.footEn) && !/발급일/.test(r.footEn),
     '영어 인쇄물 바닥글은 「Issued」 ← 본문만 영어고 바닥은 한글이면 반쪽이다',
     (r.footEn.match(/.{0,20}(Issued|발급일).{0,16}/)||[])[0]);
  await pg.close();
}

await b.close();
done();
})();
