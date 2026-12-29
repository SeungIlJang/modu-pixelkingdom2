/*
 * make-www.js — 앱에 넣는 웹 폴더(www/)를 만든다.
 *
 *   앱은 게임을 담지 않고 capacitor.config.json 의 server.url 을 읽어 온다(OTA).
 *   그래서 www/ 에 들어가는 것은 "불러오지 못했을 때 보이는 화면" 한 장뿐이다(server.errorPath).
 *   주소를 두 군데에 적지 않도록, 그 화면의 「다시 시도」 주소는 설정 파일에서 가져와 넣는다.
 */
const fs = require('fs'), path = require('path');
const HERE = path.join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'capacitor.config.json'), 'utf8'));
const url = cfg.server && cfg.server.url;
if (!/^https:\/\//.test(url || '')) throw new Error('capacitor.config.json 에 https 로 시작하는 server.url 이 없습니다');
const tpl = fs.readFileSync(path.join(HERE, 'offline.html'), 'utf8');
if (tpl.split('__OTA_URL__').length !== 2) throw new Error('offline.html 에 __OTA_URL__ 자리가 하나여야 합니다');
const out = path.join(HERE, cfg.webDir || 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, cfg.server.errorPath || 'index.html'), tpl.replace('__OTA_URL__', url));
console.log('www/ 생성 · 읽어 올 주소 ' + url);
