/*
 * buildart.js — design/ 의 디자인 결과물(글자 격자)을 모아 src/art.js 를 만든다.
 *
 *   node tools/buildart.js
 *
 *   design/*-design.txt 한 파일 안에는 아래 같은 덩어리가 하나 이상 들어 있다(맨 바깥 중괄호 없음).
 *     enemyPx:{ footman:{ px:1, pal:{ o:'#141019', ... }, rows:[ "....", ... ] }, ... }
 *   표는 넷이다: enemyPx(적) · towerPx(탑) · unitPx(군사와 무사) · castlePx(호족의 성, 편마다 하나).
 *   아직 만들지 않은 장의 그림도 planned.js 에 이름이 있으면 미리 받아 둔다.
 *   그림이 들어온 캐릭터만 그림으로 바뀌고, 나머지는 그대로 도형으로 그려진다.
 *   형식이 어긋난 그림이 하나라도 있으면 아무것도 쓰지 않고 멈춘다.
 *   다 쓰고 나면 index.html 의 art.js 주소 꼬리표(?v=)도 바꿔서, 새로 고침만 해도 새 그림이 보이게 한다.
 */
const path = require('path');
const fs = require('fs');
const vm = require('vm');

global.window = global;
const ROOT = path.join(__dirname, '..');
for (const f of ['util', 'data-enemies', 'data-towers', 'data-meta']) require(path.join(ROOT, 'src', f + '.js'));
const PK = global.PK;

const PLANNED = require('./planned.js');
const KNOWN = {
  enemyPx: Object.keys(PK.ENEMIES),
  towerPx: PK.TOWER_ORDER.concat(Object.keys(PK.SPECS)),
  unitPx: ['gunsa', 'hojok', 'reinf', 'rider', 'archer'].concat(PK.HERO_ORDER),
  castlePx: ['neutral', 'ally', 'enemy'],
};
// 아직 게임에 없는 이름(그 장을 만들 때부터 나온다)
const LATER = {
  enemyPx: Object.keys(PLANNED.enemies).filter((id) => !PK.ENEMIES[id]),
  unitPx: Object.keys(PLANNED.heroes).filter((id) => !PK.HEROES[id]),
};
const later = (tbl) => LATER[tbl] || [];

const DESIGN = path.join(ROOT, 'design');
const files = fs.existsSync(DESIGN)
  ? fs.readdirSync(DESIGN).filter((f) => /-design\.txt$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  : [];

const art = { enemyPx: {}, towerPx: {}, unitPx: {}, castlePx: {} };
const errors = [];
for (const f of files) {
  let data;
  try {
    const text = fs.readFileSync(path.join(DESIGN, f), 'utf8').trim().replace(/,\s*$/, '');
    data = vm.runInNewContext('({' + text + '})', Object.create(null), { timeout: 2000 });
  } catch (e) { errors.push(f + ': 읽을 수 없습니다 — ' + e.message); continue; }
  for (const tbl of Object.keys(data)) {
    if (!KNOWN[tbl]) { errors.push(f + ': 모르는 표 ' + tbl + ' (enemyPx · towerPx · unitPx · castlePx 만 씁니다)'); continue; }
    for (const id of Object.keys(data[tbl])) {
      const at = f + ' ' + tbl + '.' + id, a = data[tbl][id];
      if (KNOWN[tbl].indexOf(id) < 0 && later(tbl).indexOf(id) < 0) { errors.push(at + ': 게임에 없는 이름입니다'); continue; }
      if (art[tbl][id]) { errors.push(at + ': 다른 파일에 같은 이름이 또 있습니다'); continue; }
      const bad = check(a);
      if (bad) { errors.push(at + ': ' + bad); continue; }
      art[tbl][id] = { pal: a.pal, rows: a.rows };
    }
  }
}

function check(a) {
  if (!a || typeof a !== 'object') return '객체가 아닙니다';
  if (!a.pal || typeof a.pal !== 'object') return 'pal 이 없습니다';
  if (!Array.isArray(a.rows) || !a.rows.length) return 'rows 가 비었습니다';
  for (const k of Object.keys(a.pal)) {
    if (k.length !== 1 || k === '.') return 'pal 의 글자는 마침표가 아닌 한 글자여야 합니다 (' + k + ')';
    if (!/^#[0-9a-fA-F]{6}$/.test(a.pal[k])) return 'pal.' + k + ' 은 #rrggbb 여야 합니다 (' + a.pal[k] + ')';
  }
  const w = a.rows[0].length;
  for (let j = 0; j < a.rows.length; j++) {
    const row = a.rows[j];
    if (typeof row !== 'string') return (j + 1) + '번째 줄이 문자열이 아닙니다';
    if (row.length !== w) return (j + 1) + '번째 줄 길이가 ' + row.length + '칸입니다(첫 줄은 ' + w + '칸)';
    for (const ch of row) if (ch !== '.' && !a.pal[ch]) return (j + 1) + '번째 줄에 pal 에 없는 글자 ' + ch + ' 가 있습니다';
  }
  return null;
}

if (errors.length) {
  console.error('그림 데이터를 만들지 않았습니다. 고칠 곳 ' + errors.length + '군데:');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}

const body = Object.keys(art).map((tbl) => '  ' + tbl + ': {\n' +
  Object.keys(art[tbl]).map((id) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(art[tbl][id])).join(',\n') +
  (Object.keys(art[tbl]).length ? '\n' : '') + '  }').join(',\n');
const out = '/* 모두의 픽셀왕국2 — 그림 데이터(자동 생성: node tools/buildart.js). 원본은 design/ 의 디자인 결과물. 직접 고치지 말 것 */\n' +
  '(window.PK = window.PK || {}).ART = {\n' + body + '\n};\n';
fs.writeFileSync(path.join(ROOT, 'src', 'art.js'), out);

// 브라우저가 예전 그림을 붙잡고 있지 않도록, index.html 이 art.js 를 부르는 주소의 꼬리표를 그림 내용에 맞춰 바꾼다.
// 내용이 같으면 꼬리표도 같아서 아무것도 고치지 않는다.
const stamp = 'a' + require('crypto').createHash('sha1').update(out).digest('hex').slice(0, 8);
const htmlPath = path.join(ROOT, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const ART_SRC = /src\/art\.js(\?v=[\w.-]*)?/;
if (!ART_SRC.test(html)) console.error('주의: index.html 에서 src/art.js 를 부르는 줄을 찾지 못했습니다. 새 그림이 안 보이면 브라우저 캐시를 비워 주세요.');
else {
  const stamped = html.replace(ART_SRC, 'src/art.js?v=' + stamp);
  if (stamped !== html) fs.writeFileSync(htmlPath, stamped);
}

console.log('읽은 파일 ' + files.length + '개 → src/art.js (' + out.length + '자, 꼬리표 ' + stamp + ')');
// 적장으로 서는 무사는 unitPx 의 무사 그림을 두 배로 키워 쓰므로 enemyPx 에 따로 그릴 필요가 없다(따로 그리면 그것을 쓴다).
const warlords = KNOWN.enemyPx.filter((id) => PK.ENEMIES[id].fig && !art.enemyPx[id]);
for (const tbl of Object.keys(KNOWN)) {
  // px 가 있는 적은 다른 적의 그림을 함께 쓴다
  const need = tbl === 'enemyPx' ? KNOWN[tbl].filter((id) => warlords.indexOf(id) < 0 && !PK.ENEMIES[id].px) : KNOWN[tbl];
  const missing = need.filter((id) => !art[tbl][id]);
  console.log(' ' + tbl + ': 그림 ' + (need.length - missing.length) + ' / ' + need.length + (missing.length ? ' · 아직 도형: ' + missing.join(', ') : ''));
  if (later(tbl).length) console.log('   뒤에 나올 것: 그림 ' + later(tbl).filter((id) => art[tbl][id]).length + ' / ' + later(tbl).length + ' (' + later(tbl).join(', ') + ')');
}
if (warlords.length) {
  const bare = warlords.filter((id) => !art.unitPx[PK.ENEMIES[id].fig]);
  console.log(' 적장으로 서는 무사 ' + warlords.length + '명은 unitPx 의 무사 그림을 씁니다' + (bare.length ? ' · 아직 도형: ' + bare.join(', ') : ''));
}
