/*
 * name-apk.js — 방금 만든 APK 를 영문 이름과 버전이 붙은 파일로 꺼내 놓는다.
 *
 *   app/<이름>-v<버전>c<versionCode>-debug.apk      예) pixelkingdom2-v0.1.0c1-debug.apk
 *
 *   이름은 package.json 의 config.apkName, 버전은 Gradle 이 빌드하며 남긴 output-metadata.json 에서 읽는다
 *   (build.gradle 을 다시 해석하지 않는다 — 실제로 만들어진 APK 의 값이다).
 *   예전에 꺼내 둔 같은 이름의 파일은 지운다. 디버그 서명이라 이름에 debug 를 붙인다.
 */
const fs = require('fs'), path = require('path');
const HERE = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8'));
const name = pkg.config && pkg.config.apkName;
if (!/^[a-z0-9]+$/.test(name || '')) throw new Error('package.json 의 config.apkName 은 영문 소문자와 숫자여야 합니다: ' + name);

const outDir = path.join(HERE, 'android', 'app', 'build', 'outputs', 'apk', 'debug');
const metaFile = path.join(outDir, 'output-metadata.json');
if (!fs.existsSync(metaFile)) throw new Error('빌드 결과가 없습니다 — 먼저 gradlew assembleDebug: ' + metaFile);
const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
const el = meta.elements && meta.elements[0];
if (!el || !el.outputFile || !el.versionName || el.versionCode == null) throw new Error('output-metadata.json 에서 버전을 읽지 못했습니다');
const src = path.join(outDir, el.outputFile);
if (!fs.existsSync(src)) throw new Error('APK 가 없습니다: ' + src);

for (const f of fs.readdirSync(HERE)) if (f.startsWith(name + '-v') && f.endsWith('.apk')) fs.rmSync(path.join(HERE, f));
const file = name + '-v' + el.versionName + 'c' + el.versionCode + '-debug.apk';
fs.copyFileSync(src, path.join(HERE, file));
console.log('APK · app/' + file + ' · ' + (fs.statSync(src).size / 1048576).toFixed(1) + 'MB · ' + meta.applicationId + ' ' + el.versionName + ' (' + el.versionCode + ')');
