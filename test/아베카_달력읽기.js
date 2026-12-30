// 📘 아베카 달력(.ics) 읽기
//
//  아베카 아카데미가 학생마다 주는 달력 파일을 체크리스트 줄로 바꾸는 부분
//  (supabase/functions/abeka-sync/parse_ics.js) 을 잽니다.
//
//  ⚠️ 여기 쓰는 달력은 **손으로 만든 가짜**입니다. 진짜 학생 달력에는 학생 이름과
//     비밀 열쇠가 든 주소가 있어서 공개 저장소에 둘 수 없습니다.
//     아래에서 저장소 안에 그런 주소가 새어 들어가지 않았는지도 같이 잽니다.
//
//  재는 것
//    · 영상·시험·읽기 평가·성경 암송·쉬는 날이 제 갈래로 나뉜다
//    · 읽기 영상은 모둠(Bees/Beavers/Birds)이 붙는다
//    · 줄 이음(접힌 줄)이 풀린다
//    · 같은 제목이 여러 번 나와도(Family Trip) 서로 다른 줄이 된다
//    · 같은 줄이 두 번 오면 하나만 — 열쇠가 겹치지 않는다
//    · 날짜가 옮겨져도 같은 줄로 본다 (열쇠가 제목이지 날짜가 아니다)
//    · 아베카 아카데미 달력 주소만 받는다 (서버가 남의 서버를 대신 열지 않게)
//    · 저장소에 진짜 달력 주소가 없다
const fs = require('fs'), path = require('path');
const { ok, done } = require('./_harness.js');
const ROOT = path.resolve(__dirname, '..');

const ev = (date, sum, desc, end) => [
  'BEGIN:VEVENT',
  'DTSTAMP:20260101T000000Z',
  `DTSTART;VALUE=DATE:${date.replace(/-/g, '')}`,
  `DTEND;VALUE=DATE:${(end || date).replace(/-/g, '')}`,
  `SUMMARY:${sum}`,
  `DESCRIPTION:${desc}`,
  `UID:x-${date}-${sum.length}@example.test`,
  'END:VEVENT',
].join('\r\n');

const 달력 = (events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Abeka Academy//Student Calendar//EN',
  'X-WR-CALNAME:Test Student', ...events, 'END:VCALENDAR'].join('\r\n');

(async () => {
  console.log('\n══ 아베카 달력 읽기 ══\n');
  const { parseAbekaIcs, normalizeAbekaUrl, classify, groupOf } =
    await import(path.join(ROOT, 'supabase/functions/abeka-sync/parse_ics.js'));

  const 글 = 달력([
    ev('2026-09-02', 'Bible 2 | Video Lesson 1 - Bible', 'Video'),
    ev('2026-09-02', 'Arithmetic 2 | Video Lesson 1 - Arithmetic', 'Video'),
    ev('2026-09-02', 'Reading 2 | Video Lesson 5 - AM Bees', 'Video'),
    ev('2026-09-02', 'Reading 2 | Video Lesson 5 - PM Birds', 'Video'),
    ev('2026-09-02', 'Reading 2 | Video Lesson 5 - AM Class Reading', 'Video'),
    ev('2026-09-10', 'Phonics/Language | Test 1 (Day 7)', 'Test'),
    ev('2026-09-11', 'Arithmetic | Arithmetic Test 1 - Oral (Day 8)', 'Test'),
    ev('2026-09-11', 'Arithmetic | Arithmetic Test 1 - Written (Day 8)', 'Test'),
    ev('2026-09-14', 'Reading | Reading Lesson 14 (Day 14)', 'Quiz'),
    ev('2026-10-30', 'Bible | Psalm 24 (Day 56)', 'Misc. Assignments'),
    ev('2026-09-07', 'Labor Day | Enjoy the Labor Day holiday!', 'Holiday'),
    ev('2026-10-14', 'Family Trip |', 'Day Off'),
    ev('2026-10-15', 'Family Trip |', 'Day Off'),
    ev('2026-11-19', 'Family Trip | Family Thanksgiving Vacation', 'Day Off', '2026-12-01'),
    ev('2026-09-02', 'Bible 2 | Video Lesson 1 - Bible', 'Video'),               // 같은 줄이 두 번
    ev('2026-09-03', 'Mystery | Something new', 'Other'),                         // 모르는 모양
  ]);
  const { rows, skipped } = parseAbekaIcs(글);
  const by = (k) => rows.filter(r => r.kind === k);
  const 줄 = (key) => rows.find(r => r.plan_key === key);

  console.log('── 갈래');
  ok(by('video').length === 5, '영상 5줄 (같은 줄 두 번은 하나)', by('video').length);
  ok(by('test').length === 3, '시험 3줄 (말하기·쓰기는 따로)', by('test').length);
  ok(by('reading').length === 1 && by('reading')[0].lesson === 14, '읽기 평가 1줄, 수업 14', JSON.stringify(by('reading')));
  ok(by('verse').length === 1 && by('verse')[0].lesson === 56, '성경 암송 1줄, 수업 56', JSON.stringify(by('verse')));
  ok(by('off').length === 4, '쉬는 날 4줄 (Labor Day · Family Trip 3)', by('off').length);
  ok(skipped === 2, '두 번 온 줄과 모르는 모양은 건너뛴다', skipped);

  console.log('\n── 영상: 수업 번호·과목');
  const 성경 = 줄('Bible 2 | Video Lesson 1 - Bible');
  ok(성경 && 성경.lesson === 1 && 성경.subject === 'Bible' && 성경.course === 'Bible 2', '성경 영상 — 수업 1 · 과목 Bible', JSON.stringify(성경));
  ok(성경 && 성경.plan_date === '2026-09-02', '날짜가 달력 그대로', 성경 && 성경.plan_date);

  console.log('\n── 읽기 모둠');
  ok(줄('Reading 2 | Video Lesson 5 - AM Bees').grp === 1, 'AM Bees → 모둠 1');
  ok(줄('Reading 2 | Video Lesson 5 - PM Birds').grp === 3, 'PM Birds → 모둠 3');
  ok(줄('Reading 2 | Video Lesson 5 - AM Class Reading').grp === null, '전체 읽기(Class Reading)는 모둠 없음 — 모두가 한다');
  ok(줄('Bible 2 | Video Lesson 1 - Bible').grp === null, '다른 과목은 모둠 없음');
  ok(groupOf('PM Beavers') === 2 && groupOf('Arithmetic') === null, '모둠 이름 알아보기');

  console.log('\n── 시험·쉬는 날');
  const 구술 = 줄('Arithmetic | Arithmetic Test 1 - Oral (Day 8)'), 필기 = 줄('Arithmetic | Arithmetic Test 1 - Written (Day 8)');
  ok(구술 && 필기 && 구술.plan_key !== 필기.plan_key, '같은 날 말하기·쓰기 시험은 서로 다른 줄');
  ok(구술.lesson === 8 && 구술.subject === 'Arithmetic', '시험 — 수업 8 · 과목 Arithmetic', JSON.stringify(구술));
  const 여행 = by('off').filter(r => /Family Trip/.test(r.title));
  ok(new Set(여행.map(r => r.plan_key)).size === 3, '제목이 같은 Family Trip 도 날짜가 달라 세 줄', 여행.map(r => r.plan_key).join(' | '));
  const 긴방학 = rows.find(r => r.title.indexOf('Thanksgiving Vacation') >= 0);
  ok(긴방학 && 긴방학.plan_date === '2026-11-19' && 긴방학.end_date === '2026-11-30', '여러 날 쉬는 날 — 끝나는 날은 포함해서 11-30', 긴방학 && 긴방학.end_date);
  const 하루 = rows.find(r => r.plan_date === '2026-10-14');
  ok(하루 && 하루.end_date === null, '하루짜리 쉬는 날은 끝나는 날이 없다', 하루 && JSON.stringify(하루.end_date));

  console.log('\n── 다른 학년 달력의 낯선 제목 (숨기지 않고 보이게)');
  const 낯섦 = parseAbekaIcs(달력([
    ev('2026-09-02', 'Science 4 | Chapter 3 Quiz', 'Quiz'),
    ev('2026-09-03', 'Math 5 | Unit Test 2 (Day 20)', 'Test'),
    ev('2026-09-04', 'History 6 | Project due', 'Misc. Assignments'),
    ev('2026-09-05', 'English 4 | Grammar Lesson 12', 'Video'),
    ev('2026-09-06', 'Science 4 | Something unknown', 'Other'),
  ]));
  const 낯 = (k) => 낯섦.rows.find(r => r.title.indexOf(k) >= 0);
  ok(낯('Chapter 3 Quiz').kind === 'test', '설명이 Quiz 면 제목이 낯설어도 점수 줄로 받는다', JSON.stringify(낯('Chapter 3 Quiz')));
  ok(낯('Unit Test 2').kind === 'test' && 낯('Unit Test 2').lesson === 20, '시험 번호(Day 20)를 읽는다');
  ok(낯('Project due').kind === 'test', '설명이 Misc. Assignments 면 숨기지 않고 점수 줄로 받는다');
  const 영상 = 낯('Grammar Lesson 12');
  ok(영상 && 영상.kind === 'video' && 영상.lesson === 12 && 영상.course === 'English 4', '설명이 Video 인 낯선 제목도 영상 줄로 받는다 (수업 12)', JSON.stringify(영상));
  ok(낯섦.skipped === 1 && !낯('Something unknown'), '그래도 정말 모르는 것(설명 Other)은 건너뛰고 그 수를 센다', 낯섦.skipped);

  console.log('\n── 줄 이음·열쇠');
  const 접힘 = 달력([
    'BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20260902\r\nSUMMARY:Bible 2 | Video Lesson 3 - Bi\r\n ble\r\nDESCRIPTION:Video\r\nEND:VEVENT',
  ]);
  const f = parseAbekaIcs(접힘).rows[0];
  ok(f && f.subject === 'Bible' && f.lesson === 3, '접힌 줄(앞줄에 이어 붙는 줄)을 풀어 읽는다', JSON.stringify(f));
  ok(new Set(rows.map(r => r.plan_key)).size === rows.length, '열쇠(plan_key)가 겹치지 않는다');
  // 날짜가 옮겨져도 같은 열쇠
  const 옮김 = parseAbekaIcs(달력([ev('2026-09-09', 'Bible 2 | Video Lesson 1 - Bible', 'Video')])).rows[0];
  ok(옮김.plan_key === 성경.plan_key && 옮김.plan_date !== 성경.plan_date, '날짜가 옮겨져도 같은 줄로 본다 (체크가 안 사라진다)');
  ok(rows.every((r, i) => r.seq === i), '차례(seq)가 0부터 이어진다');
  ok(rows.map(r => r.plan_date).join() === rows.map(r => r.plan_date).slice().sort().join(), '날짜순으로 정렬된다');
  ok(parseAbekaIcs('').rows.length === 0 && parseAbekaIcs('not a calendar').rows.length === 0, '빈 글·달력이 아닌 글은 0줄 (오류 없이)');
  ok(classify('', 'x', '2026-01-01') === null, '제목이 없으면 건너뛴다');

  console.log('\n── 주소 검사 (서버가 남의 서버를 대신 열지 않게)');
  const 좋은 = 'webcal://academy.abeka.com/Calendar/Calendar_Subscription.aspx?data=AbC123%2fxyz%3d';
  ok(normalizeAbekaUrl(좋은) === 'https://academy.abeka.com/Calendar/Calendar_Subscription.aspx?data=AbC123%2fxyz%3d', 'webcal:// 은 https:// 로 바꿔 받는다');
  ok(normalizeAbekaUrl(좋은.replace('webcal://', 'https://')) !== null, 'https:// 도 받는다');
  ok(normalizeAbekaUrl(좋은.replace('academy.', 'athome.')) === 'https://athome.abeka.com/Calendar/Calendar_Subscription.aspx?data=AbC123%2fxyz%3d', '홈스쿨 계정(athome.abeka.com) 주소도 받는다');
  const 나쁜 = {
    '남의 서버':        'https://evil.example.com/Calendar/Calendar_Subscription.aspx?data=abc',
    '닮은 서버':        'https://academy.abeka.com.evil.com/Calendar/Calendar_Subscription.aspx?data=abc',
    '앞에 붙인 서버':   'https://evil.com/?x=https://academy.abeka.com/Calendar/Calendar_Subscription.aspx?data=abc',
    '로그인 정보로 속이기': 'https://academy.abeka.com@evil.com/Calendar/Calendar_Subscription.aspx?data=abc',
    '닮은 athome 서버': 'https://athome.abeka.com.evil.com/Calendar/Calendar_Subscription.aspx?data=abc',
    'athome 로그인 정보로 속이기': 'https://athome.abeka.com@evil.com/Calendar/Calendar_Subscription.aspx?data=abc',
    '다른 아베카 서버': 'https://store.abeka.com/Calendar/Calendar_Subscription.aspx?data=abc',
    '다른 길':          'https://academy.abeka.com/Admin/Calendar_Subscription.aspx?data=abc',
    'http(안 잠김)':    'http://academy.abeka.com/Calendar/Calendar_Subscription.aspx?data=abc',
    '내부 주소':        'https://169.254.169.254/latest/meta-data',
    '뒤에 덧붙임':      'https://academy.abeka.com/Calendar/Calendar_Subscription.aspx?data=abc&next=//evil.com',
    '줄바꿈 끼우기':    'https://academy.abeka.com/Calendar/Calendar_Subscription.aspx?data=abc\nHost: evil.com',
    '빈 값':            '',
  };
  Object.entries(나쁜).forEach(([이름, u]) => ok(normalizeAbekaUrl(u) === null, `거른다 — ${이름}`, normalizeAbekaUrl(u)));

  console.log('\n── 저장소에 진짜 달력 주소가 없다');
  //  data= 뒤에 열쇠처럼 긴 글이 붙은 아베카 주소가 파일에 있으면 안 된다.
  const 훑기 = (dir, out = []) => {
    for (const n of fs.readdirSync(dir)) {
      if (n === 'node_modules' || n === '.git') continue;
      const p = path.join(dir, n), st = fs.statSync(p);
      if (st.isDirectory()) 훑기(p, out);
      else if (/\.(html|js|ts|sql|md|json|sh|csv|txt|ics)$/i.test(n) && st.size < 6e6) out.push(p);
    }
    return out;
  };
  const 샌 = [];
  for (const p of 훑기(ROOT)) {
    const s = fs.readFileSync(p, 'utf8');
    if (/Calendar_Subscription\.aspx\?data=[A-Za-z0-9%+\/=_.~-]{16,}/.test(s)) 샌.push(path.relative(ROOT, p));
    if (/\.ics$/i.test(p)) 샌.push(path.relative(ROOT, p) + ' (달력 파일 자체)');
  }
  ok(샌.length === 0, '저장소 어느 파일에도 진짜 달력 주소(긴 열쇠)가 없다', 샌.join(', '));
  //  주소 모양의 설명 글(짧은 예시)은 괜찮다 — 위 검사는 16자 이상만 잡는다.

  done();
})().catch(e => { console.error(e); process.exit(1); });
