/*
 * deploy-ota.js — 배포본(dist/)을 OTA 사이트 저장소로 옮긴다.
 *
 *   node tools/deploy-ota.js [옮길 폴더]          (npm run deploy = 배포본 만들기 + 옮기기)
 *
 *   앱은 게임을 담고 있지 않고 https://seungiljang.github.io/games/pixelkingdom2/ 을 읽어 온다
 *   (app/capacitor.config.json 의 server.url). 그래서 여기서 고친 것은 저 주소에 올라가야 앱에 보인다.
 *   이 도구는 파일을 옮기기만 한다. 커밋과 푸시는 games 저장소에서 따로 한다(공개되는 순간이므로).
 *
 *   소스 저장소: https://github.com/SeungIlJang/modu-pixelkingdom2
 *   games 저장소의 ota-sources.json(GitHub 의 소스 저장소와 견주는 검사 tools/check-ota-freshness.mjs 가
 *   읽는 목록)에는 아직 적지 않았다. 적을 때는 그 목록의 형식을 따른다.
 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist');
// games 저장소(SeungIlJang/games)의 기본 위치: 이 폴더에서 세 단계 위의 game/games (다르면 인자로 준다)
const DEST = path.resolve(process.argv[2] || path.join(ROOT, '..', '..', '..', 'game', 'games', 'pixelkingdom2'));
const REPO = path.dirname(DEST);

if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('dist/index.html 이 없습니다 — 먼저 node tools/build-dist.js');
if (!fs.existsSync(path.join(REPO, '.git'))) throw new Error('games 저장소를 찾을 수 없습니다: ' + REPO);
// 폴더 이름이 다르면 멈춘다 — 같은 저장소에 있는 다른 게임(시즌 1 등)의 사이트를 지우지 않게.
if (path.basename(DEST) !== 'pixelkingdom2') throw new Error('옮길 폴더 이름은 pixelkingdom2 이어야 합니다(앱이 그 주소를 읽습니다): ' + DEST);

// 지운 파일이 사이트에 남지 않도록 통째로 비우고 다시 깐다
fs.rmSync(DEST, { recursive: true, force: true });
fs.cpSync(DIST, DEST, { recursive: true });

let files = 0, bytes = 0;
(function walk(p) { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const q = path.join(p, e.name); if (e.isDirectory()) walk(q); else { files++; bytes += fs.statSync(q).size; } } })(DEST);
console.log('옮김 · ' + DEST + ' · 파일 ' + files + '개 · ' + (bytes / 1024).toFixed(0) + 'KB');
console.log('다음: games 저장소에서 pixelkingdom2/ 만 커밋하고 푸시  (git add pixelkingdom2 && git commit && git push)');
