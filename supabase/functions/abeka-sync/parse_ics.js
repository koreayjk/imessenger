// 아베카 아카데미 「학생 달력」(.ics) 을 체크리스트 줄로 바꾼다.
//
//  서버 함수(abeka-sync/index.ts)와 시험(test/아베카_달력읽기.js)이 같이 쓴다.
//  그래서 Deno 에도 Node 에도 없는 것(파일 읽기 같은 것)은 쓰지 않는다.
//
//  달력에 들어 있는 것 (제목 모양)
//    과목 영상   "Bible 2 | Video Lesson 5 - Bible"
//                "Reading 2 | Video Lesson 5 - AM Bees"   (읽기 모둠마다 따로)
//    시험        "Phonics/Language | Test 3 (Day 19)"
//                "Arithmetic | Arithmetic Test 2 - Oral (Day 18)"
//                "Writing | Writing Test 1 (Day 17)"
//    성경 암송   "Bible | Psalm 24 (Day 56)"
//    읽기 평가   "Reading | Reading Lesson 14 (Day 14)"   (설명이 Quiz 또는 Misc. Assignments)
//    쉬는 날     "Labor Day | …" · "Family Trip |"        (설명이 Holiday 또는 Day Off)
//
//  ⚠️ 이 달력에는 비밀 열쇠가 든 주소로 받아 온다. 여기서는 그 주소를 모른다 —
//     글(text)만 받는다. 오류 문구에도 주소를 넣지 않는다.

export const KINDS = ['video', 'test', 'verse', 'reading', 'off'];

// 줄 이음(다음 줄이 공백으로 시작하면 앞줄에 붙는다)을 풀고 일정 덩어리로 나눈다
function unfold(text) {
  return String(text || '').replace(/\r?\n[ \t]/g, '');
}
function unescapeIcs(s) {
  return String(s || '').replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}
function field(block, name) {
  const m = block.match(new RegExp('^' + name + '(?:;[^:\\n]*)?:(.*)$', 'm'));
  return m ? unescapeIcs(m[1].trim()) : '';
}
// 20261221 · 20261221T090000 → '2026-12-21'
function ymd(v) {
  const m = String(v || '').match(/^(\d{4})(\d{2})(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// 읽기 모둠: 1 Bees(위) · 2 Beavers(보통) · 3 Birds(아래). 아래 줄 어디에도 없으면 null.
export function groupOf(subject) {
  const m = String(subject || '').match(/\b(Bees|Beavers|Birds)\b/i);
  if (!m) return null;
  return { bees: 1, beavers: 2, birds: 3 }[m[1].toLowerCase()];
}

// 한 일정 → 줄 하나 (못 알아보면 null)
export function classify(summary, description, dateIso, endIso) {
  const sum = String(summary || '').trim();
  const desc = String(description || '').trim();
  if (!sum) return null;

  // 쉬는 날 — 같은 제목(Family Trip)이 여러 번 나오니 날짜까지 열쇠에 넣는다
  if (/^(holiday|day off)$/i.test(desc) || /^family trip\b/i.test(sum)) {
    const title = sum.split('|').map(x => x.trim()).filter(Boolean).join(' — ') || sum;
    // DTEND 는 그날을 포함하지 않는다 (하루 일정이면 다음 날)
    const last = endIso && endIso > dateIso ? addDays(endIso, -1) : null;
    return { kind: 'off', title, subject: null, course: null, lesson: null, grp: null,
             key: 'off|' + sum + '|' + dateIso, endDate: last && last > dateIso ? last : null };
  }

  // 과목 영상
  let m = sum.match(/^(.*?)\s*\|\s*Video Lesson\s+(\d+)\s*-\s*(.+)$/i);
  if (m) {
    const course = m[1].trim(), lesson = Number(m[2]), subject = m[3].trim();
    return { kind: 'video', title: sum, subject, course, lesson, grp: groupOf(subject), key: sum, endDate: null };
  }

  // 성경 암송 평가: "Bible | Psalm 24 (Day 56)"
  m = sum.match(/^Bible\s*\|\s*(.+?)\s*\(Day\s+(\d+)\)\s*$/i);
  if (m) {
    return { kind: 'verse', title: sum, subject: 'Bible', course: null, lesson: Number(m[2]), grp: null, key: sum, endDate: null };
  }

  // 읽기 평가: "Reading | Reading Lesson 14 (Day 14)"
  m = sum.match(/^Reading\s*\|\s*Reading Lesson\s+(\d+)\s*\(Day\s+(\d+)\)\s*$/i);
  if (m) {
    return { kind: 'reading', title: sum, subject: 'Reading', course: null, lesson: Number(m[2]), grp: null, key: sum, endDate: null };
  }

  // 시험: "<과목> | … (Day 19)"
  m = sum.match(/^(.+?)\s*\|\s*(.*\bTest\b.*?)\s*\(Day\s+(\d+)\)\s*$/i);
  if (m) {
    return { kind: 'test', title: sum, subject: m[1].trim(), course: null, lesson: Number(m[3]), grp: null, key: sum, endDate: null };
  }

  // 그 밖에 설명이 Test/Quiz 인 것은 시험으로 — 날짜는 있으나 번호는 모른다
  //  (다른 학년 달력은 제목 모양이 다를 수 있다. 숨기느니 점수를 적는 줄로 보이게 한다)
  if (/^(test|quiz|exam|misc\.? assignments?|assignment)$/i.test(desc)) {
    const [subj] = sum.split('|');
    const n = sum.match(/\b(?:Day|Lesson)\s+(\d+)/i);
    return { kind: 'test', title: sum, subject: (subj || '').trim() || null, course: null, lesson: n ? Number(n[1]) : null, grp: null, key: sum, endDate: null };
  }
  //  설명이 Video 인데 제목이 "Video Lesson N - 과목" 꼴이 아닌 것 — 영상 줄로 받는다
  if (/^video$/i.test(desc)) {
    const parts = sum.split('|').map(x => x.trim());
    const course = parts.length > 1 ? parts[0] : null;
    const subject = (parts.length > 1 ? parts.slice(1).join(' | ') : parts[0]).replace(/^Video( Lesson)?\s*\d*\s*-?\s*/i, '') || sum;
    const n = sum.match(/\b(?:Video )?Lesson\s+(\d+)/i) || sum.match(/\bDay\s+(\d+)/i);
    return { kind: 'video', title: sum, subject, course, lesson: n ? Number(n[1]) : null, grp: groupOf(sum), key: sum, endDate: null };
  }
  return null;   // 모르는 모양은 건너뛴다 — 틀리게 넣느니 빼는 게 낫다. (건너뛴 수는 화면에 알린다)
}

// 달력 글 전체 → { rows, skipped }
export function parseAbekaIcs(text) {
  const blocks = unfold(text).split('BEGIN:VEVENT').slice(1).map(b => b.split('END:VEVENT')[0]);
  const rows = [], seen = new Set();
  let skipped = 0;
  blocks.forEach(b => {
    const date = ymd(field(b, 'DTSTART'));
    if (!date) { skipped++; return; }
    const r = classify(field(b, 'SUMMARY'), field(b, 'DESCRIPTION'), date, ymd(field(b, 'DTEND')));
    if (!r) { skipped++; return; }
    if (seen.has(r.key)) { skipped++; return; }    // 같은 줄이 두 번 오면 하나만
    seen.add(r.key);
    rows.push({ plan_key: r.key, plan_date: date, end_date: r.endDate, kind: r.kind, lesson: r.lesson,
                course: r.course, subject: r.subject, grp: r.grp, title: r.title });
  });
  // 같은 날 안에서 보기 좋은 차례: 성경 → … 은 달력이 주는 차례를 따르되 날짜·수업 번호로 정렬
  rows.sort((a, b) => a.plan_date.localeCompare(b.plan_date) || (a.lesson || 0) - (b.lesson || 0) || a.title.localeCompare(b.title));
  rows.forEach((r, i) => { r.seq = i; });
  return { rows, skipped };
}

// 달력 주소가 우리가 받아도 되는 모양인가. webcal:// 은 https:// 로 바꿔 읽는다.
// 아무 주소나 받으면 서버가 남의 서버를 대신 열어 주게 된다 — 아베카 아카데미 달력 주소만 받는다.
export function normalizeAbekaUrl(input) {
  let u = String(input || '').trim();
  if (/^webcal:\/\//i.test(u)) u = 'https://' + u.slice(9);
  if (!/^https:\/\/(?:academy|athome)\.abeka\.com\/Calendar\/Calendar_Subscription\.aspx\?data=[A-Za-z0-9%+\/=_\-.~]+$/.test(u)) return null;
  return u;
}
