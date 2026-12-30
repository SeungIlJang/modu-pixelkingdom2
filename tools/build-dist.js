/*
 * build-dist.js — 배포본(dist/)을 만든다. 사이트에 올라가는 것은 이 폴더뿐이다.
 *
 *   node tools/build-dist.js          (npm run dist)
 *
 *   · index.html 이 부르는 파일만 싣는다. design/, tools/, app/, README 는 싣지 않는다.
 *   · 부르는 주소마다 그 파일의 내용 꼬리표(?v=…)를 붙인다 → 파일이 바뀌면 주소가 바뀌어 옛 캐시가 쓰이지 않는다.
 *     (개발본 index.html 의 ?v=숫자 는 손으로 올리지만, 배포본에서는 이 도구가 다시 붙인다.)
 *   · service-worker.js 의 틀에 배포본 꼬리표와 파일 목록을 채운다.
 *   · index.html 에 이 판의 이름표(버전·만든 때·꼬리표)를 채운다 → 첫 화면에 버전이 보이고, 판이 바뀌면 「업데이트 중입니다」가 뜬다.
 *     버전은 package.json 의 앞 두 자리 + 커밋 수(올릴 때마다 저절로 올라간다), 만든 때는 마지막 커밋 시각이다.
 *     커밋하지 않은 변경이 있으면 버전 끝에 + 가 붙고 지금 시각을 쓴다(올리기 전에 커밋할 것).
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'dist');
const tag = (buf) => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
const read = (rel) => { const p = path.join(ROOT, rel); if (!fs.existsSync(p)) throw new Error('없는 파일: ' + rel); return fs.readFileSync(p); };

fs.rmSync(OUT, { recursive: true, force: true });
const put = (rel, buf) => { const p = path.join(OUT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, buf); };

// 1) index.html 이 부르는 파일 — 주소에 내용 꼬리표를 붙여 옮긴다
const urls = [];
const html = read('index.html').toString('utf8').replace(/\b(src|href)="([^"?#:]+)(\?v=[\w.-]*)?"/g, (m, attr, rel) => {
  const buf = read(rel), url = rel + '?v=' + tag(buf);
  put(rel, buf); urls.push(url);
  return attr + '="' + url + '"';
});
if (urls.length < 10) throw new Error('index.html 에서 찾은 파일이 ' + urls.length + '개뿐입니다 — 주소 형식이 바뀌었는지 확인하세요');

// 2) manifest 가 부르는 아이콘 (주소에 꼬리표가 없으므로 이름 그대로)
const icons = JSON.parse(read('manifest.webmanifest').toString('utf8')).icons.map((i) => i.src);
for (const rel of icons) put(rel, read(rel));

// 3) 서비스워커 — 꼬리표와 목록을 채운다
const assets = ['./', './index.html'].concat(urls.map((u) => './' + u), icons.map((u) => './' + u));
const build = tag(Buffer.from(html + icons.map((rel) => tag(read(rel))).join('')));
let sw = read('service-worker.js').toString('utf8');
for (const mark of ["'__BUILD__'", '[/*__ASSETS__*/]']) if (sw.split(mark).length !== 2) throw new Error('service-worker.js 에 채울 자리가 없습니다: ' + mark);
sw = sw.replace("'__BUILD__'", JSON.stringify(build)).replace('[/*__ASSETS__*/]', JSON.stringify(assets, null, 2));
put('service-worker.js', sw);

// 3-1) 이 판의 이름표 — 꼬리표는 내용이 같으면 같고, 버전과 만든 때는 커밋을 따른다
const git = (args) => { try { return require('child_process').execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return ''; } };
const pad = (n) => String(n).padStart(2, '0'), stamp = (d) => d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
const dirty = git(['status', '--porcelain', '--untracked-files=no']) !== '', count = git(['rev-list', '--count', 'HEAD']), when = git(['log', '-1', '--format=%cI']);
const release = { ver: JSON.parse(read('package.json').toString('utf8')).version.split('.').slice(0, 2).join('.') + '.' + (count || '0') + (dirty ? '+' : ''), at: stamp(dirty || !when ? new Date() : new Date(when)), tag: build };
if (html.split("'__RELEASE__'").length !== 2) throw new Error('index.html 에 이름표를 채울 자리가 없습니다');
put('index.html', html.replace("'__RELEASE__'", () => JSON.stringify(release)));

// 4) 확인 — 목록의 파일이 모두 배포본에 있는지
for (const u of assets) {
  const rel = u === './' ? 'index.html' : u.slice(2).split('?')[0];
  if (!fs.existsSync(path.join(OUT, rel))) throw new Error('목록에는 있는데 배포본에 없는 파일: ' + rel);
}
let files = 0, bytes = 0;
(function walk(p) { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const q = path.join(p, e.name); if (e.isDirectory()) walk(q); else { files++; bytes += fs.statSync(q).size; } } })(OUT);
console.log('dist/ 생성 · 파일 ' + files + '개 · ' + (bytes / 1024).toFixed(0) + 'KB · 버전 ' + release.ver + ' (' + release.at + ') · 꼬리표 ' + build);
