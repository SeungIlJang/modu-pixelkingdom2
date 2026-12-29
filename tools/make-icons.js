/*
 * make-icons.js — 앱 아이콘을 만든다. 그림 파일을 따로 두지 않고 게임의 무사 그림(src/art.js)에서 뽑는다.
 *
 *   node tools/make-icons.js          (npm run icons)
 *
 *   만드는 것
 *     icon-192.png, icon-512.png                       사이트(manifest.webmanifest)용
 *     app/android/.../mipmap-*\/ic_launcher*.png       안드로이드 런처용 — app/android 가 있을 때만
 *     app/android/.../values/ic_launcher_background.xml
 *
 *   무사를 바꾸려면 HERO 를, 바탕색을 바꾸려면 BG·HALO 를 고친다.
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..');
global.window = global;
require(path.join(ROOT, 'src', 'art.js'));

const HERO = 'yushin';
const BG = '#3a2416', HALO = '#6b4423'; // 시즌 1(푸른 바탕)과 헷갈리지 않게 갈색 바탕. 왕건 그림이 오면 HERO 를 바꾼다
const sp = global.PK.ART.unitPx[HERO];
if (!sp) throw new Error('무사 그림이 없습니다: ' + HERO + ' (먼저 npm run art)');
const SW = sp.rows[0].length, SH = sp.rows.length;
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/* ── PNG (RGBA) ── */
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'latin1'), d]), cb = Buffer.alloc(4); cb.writeUInt32BE(crc(td)); return Buffer.concat([len, td, cb]); };
function png(n, px) {
  const raw = Buffer.alloc((n * 4 + 1) * n);
  for (let y = 0; y < n; y++) px.copy(raw, y * (n * 4 + 1) + 1, y * n * 4, (y + 1) * n * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ── 그리기 ──
 *   shape: 'full'(네모 가득) | 'round'(둥근 네모) | 'circle'(동그라미) | 'none'(바탕 없이 무사만)
 *   fill : 무사의 키가 아이콘 한 변에서 차지하는 비율(대략). 점이 뭉개지지 않게 정수 배로만 키운다. */
function draw(n, shape, fill) {
  const px = Buffer.alloc(n * n * 4);
  const over = (x, y, c, a) => { // 덧칠
    if (x < 0 || y < 0 || x >= n || y >= n || a <= 0) return;
    const i = (y * n + x) * 4, da = px[i + 3] / 255, oa = a + da * (1 - a);
    for (let k = 0; k < 3; k++) px[i + k] = Math.round((c[k] * a + px[i + k] * da * (1 - a)) / oa);
    px[i + 3] = Math.round(oa * 255);
  };
  // 가장자리가 계단지지 않게 한 점을 4×4 로 나눠 덮인 만큼만 칠한다
  const cover = (x, y, inside) => { let c = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (inside(x + (i + 0.5) / 4, y + (j + 0.5) / 4)) c++; return c / 16; };
  const inMask = shape === 'circle' ? (x, y) => Math.hypot(x - n / 2, y - n / 2) <= n / 2
    : shape === 'round' ? (x, y) => { const r = n * 0.22, dx = Math.max(r - x, 0, x - (n - r)), dy = Math.max(r - y, 0, y - (n - r)); return Math.hypot(dx, dy) <= r; }
    : () => true;
  const k = Math.max(1, Math.floor((n * fill) / SH)), w = SW * k, h = SH * k;
  const x0 = Math.round((n - w) / 2), y0 = Math.round((n - h) / 2), cy = n / 2;
  if (shape !== 'none') {
    const bg = rgb(BG), halo = rgb(HALO), R = Math.max(w, h) * 0.66;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const m = cover(x, y, inMask); if (!m) continue;
      over(x, y, bg, m);
      over(x, y, halo, m * cover(x, y, (px_, py) => Math.hypot(px_ - n / 2, py - cy) <= R));
    }
  }
  // 발밑 그림자
  const sy = y0 + h - k * 0.5, srx = w * 0.42, sry = Math.max(1, k * 1.1);
  for (let y = Math.floor(sy - sry); y <= Math.ceil(sy + sry); y++) for (let x = Math.floor(n / 2 - srx); x <= Math.ceil(n / 2 + srx); x++)
    over(x, y, [0, 0, 0], 0.3 * cover(x, y, (px_, py) => ((px_ - n / 2) / srx) ** 2 + ((py - sy) / sry) ** 2 <= 1) * (shape === 'none' ? 1 : cover(x, y, inMask)));
  // 무사
  sp.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
    if (ch === '.') return; const c = rgb(sp.pal[ch]);
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) over(x0 + rx * k + dx, y0 + ry * k + dy, c, 1);
  }));
  return png(n, px);
}

const out = [];
const write = (file, buf) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, buf); out.push(path.relative(ROOT, file).replace(/\\/g, '/')); };
for (const n of [192, 512]) write(path.join(ROOT, 'icon-' + n + '.png'), draw(n, 'full', 0.56));

const RES = path.join(ROOT, 'app', 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(RES)) {
  // 런처: 옛 방식(네모·동그라미 그림) + 새 방식(바탕색 + 앞그림 — 앞그림은 가운데 61%만 보인다고 보고 작게 그린다)
  for (const [dpi, s] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    const d = path.join(RES, 'mipmap-' + dpi);
    write(path.join(d, 'ic_launcher.png'), draw(48 * s, 'round', 0.62));
    write(path.join(d, 'ic_launcher_round.png'), draw(48 * s, 'circle', 0.58));
    write(path.join(d, 'ic_launcher_foreground.png'), draw(108 * s, 'none', 0.4));
  }
  write(path.join(RES, 'values', 'ic_launcher_background.xml'),
    Buffer.from('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">' + BG + '</color>\n</resources>\n'));
} else console.log('app/android 가 아직 없어 런처 아이콘은 건너뜁니다 (app 에서 npx cap add android 뒤에 다시 실행)');
console.log('아이콘 ' + out.length + '개 · 무사 ' + HERO + ' (' + SW + '×' + SH + ')\n  ' + out.join('\n  '));
