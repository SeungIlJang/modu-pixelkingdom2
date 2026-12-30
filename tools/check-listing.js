/*
 * check-listing.js — STORE-LISTING.md 의 글이 Play 스토어 글자 수 제한 안에 드는지 본다.
 *
 *   node tools/check-listing.js
 *
 *   "### 제목 (최대 N자)" 또는 "### Title (max N)" 바로 아래의 ``` 블록을 그 제한으로 잰다.
 *   넘는 것이 있으면 종료 코드 1.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'STORE-LISTING.md');
const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
let lang = '', bad = 0, n = 0;
for (let i = 0; i < lines.length; i++) {
  const h2 = /^## (.+)/.exec(lines[i]);
  if (h2) { lang = h2[1]; continue; }
  const h3 = /^### (.+?) \((?:최대|max) (\d+)자?\)/.exec(lines[i]);
  if (!h3) continue;
  let a = i + 1;
  while (a < lines.length && !lines[a].startsWith('```') && !lines[a].startsWith('#')) a++;
  if (a >= lines.length || !lines[a].startsWith('```')) { console.log('✗ ' + lang + ' / ' + h3[1] + ': 글 블록이 없습니다'); bad++; continue; }
  let b = a + 1;
  while (b < lines.length && !lines[b].startsWith('```')) b++;
  const text = lines.slice(a + 1, b).join('\n');
  const len = [...text].length, max = +h3[2], ok = len > 0 && len <= max;
  console.log((ok ? '✓ ' : '✗ ') + lang + ' / ' + h3[1] + ': ' + len + ' / ' + max);
  if (!ok) bad++;
  n++;
}
if (!n) { console.log('잴 글을 찾지 못했습니다'); process.exit(1); }
process.exit(bad ? 1 : 0);
