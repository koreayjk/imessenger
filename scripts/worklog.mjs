#!/usr/bin/env node
//  🕒 작업 일지 — 매일 **처음 작업한 시각**을 남깁니다.
//
//    선교사님: 「여기는 작업한 시간이 표시가 안되잖아.
//               매일 첫번째로 작업한 시점을 체크해서 남겨주고 시작할수있어?」
//
//    맞습니다. 이 터미널에는 시계가 없습니다. 그래서 그날 처음 손댄 시각을
//    docs/작업일지.md 에 한 줄로 남겨 둡니다.
//
//    쓰는 법
//      npm run log                  → 오늘 줄이 없으면 만든다 (처음 시각)
//      npm run log -- "한 일 요약"   → 오늘 줄의 「한 일」 과 「마지막」 을 채운다
//
//    ⚠️ 처음 시각은 **한 번 적으면 다시 안 건드립니다.** 그게 요청이었습니다.
//       두 번째부터는 「마지막」 칸만 고칩니다.
//    ⚠️ 시간대는 시카고입니다. 다른 곳에서 보실 때는 TCS_TZ 로 바꾸세요 —
//         TCS_TZ=Asia/Seoul npm run log
//       (이 그릇은 UTC 로 돌아갑니다. 그대로 적으면 시각이 여섯 시간 어긋납니다)
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const TZ = process.env.TCS_TZ || 'America/Chicago';
const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'docs', '작업일지.md');

const p = {};
new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
}).formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });

const today = `${p.year}-${p.month}-${p.day}`;
const now = `${p.hour}:${p.minute}`;
const DOW = { Mon: '월', Tue: '화', Wed: '수', Thu: '목', Fri: '금', Sat: '토', Sun: '일' };
const dow = DOW[p.weekday] || p.weekday;
const where = TZ.split('/').pop().replace(/_/g, ' ');
//  ⚠️ 줄표(|)는 표를 깨뜨리므로 바꿔 둡니다
const note = process.argv.slice(2).join(' ').replace(/\|/g, '/').trim();

if (!fs.existsSync(FILE)) {
  console.error(`일지 파일이 없습니다: ${FILE}`);
  process.exit(1);
}
const lines = fs.readFileSync(FILE, 'utf8').split('\n');
const at = lines.findIndex((l) => l.startsWith(`| ${today} `));

if (at < 0) {
  //  ── 오늘 첫 줄 — 여기가 「처음 작업한 시점」 입니다 ──
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  lines.push(`| ${today} (${dow}) | **${now}** | ${now} | ${note} |`, '');
  fs.writeFileSync(FILE, lines.join('\n'));
  console.log(`🕒 오늘 처음 작업 시각을 남겼습니다 — ${today} (${dow}) ${now} · ${where}`);
} else {
  //  ── 이미 시작한 날 — 처음 시각은 그대로 두고 「마지막」 만 ──
  const c = lines[at].split('|');          // ['', ' 날짜 ', ' 처음 ', ' 마지막 ', ' 한 일 ', '']
  const started = (c[2] || '').replace(/\*/g, '').trim();
  c[3] = ` ${now} `;
  if (note) {
    const had = (c[4] || '').trim();
    c[4] = ` ${had ? had + ' · ' + note : note} `;
  }
  lines[at] = c.join('|');
  fs.writeFileSync(FILE, lines.join('\n'));
  console.log(`🕒 오늘은 이미 ${started} 에 시작했습니다 (${today} ${dow}) · ${where}`);
  if (note) console.log(`   한 일에 더했습니다: ${note}`);
}
