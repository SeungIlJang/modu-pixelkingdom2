/*
 * gradle.js — android/ 의 Gradle 래퍼를 돌린다.   node tools/gradle.js assembleDebug
 *
 *   npm 스크립트에 `cd android && gradlew.bat …` 라고 쓰면 셸에 따라 래퍼를 못 찾는다
 *   (cmd 는 현재 폴더를 찾지 않도록 설정될 수 있고, bash 는 ./ 가 필요하다).
 *   그래서 래퍼의 전체 경로를 직접 부른다.
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'android'), win = process.platform === 'win32';
const wrapper = path.join(dir, win ? 'gradlew.bat' : 'gradlew');
if (!fs.existsSync(wrapper)) throw new Error('Gradle 래퍼가 없습니다 — 먼저 npx cap add android: ' + wrapper);
// 윈도우에서 .bat 은 셸을 거쳐야 실행된다
const r = spawnSync(win ? '"' + wrapper + '"' : wrapper, process.argv.slice(2), { cwd: dir, stdio: 'inherit', shell: win });
if (r.error) throw r.error;
process.exit(r.status == null ? 1 : r.status);
