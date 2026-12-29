/*
 * setup-android.js — `npx cap add android` 가 만든 기본 프로젝트를 이 게임에 맞게 고친다.
 *
 *   node tools/setup-android.js          (npm run setup)
 *
 *   android/ 폴더는 언제든 지우고 다시 만들 수 있어야 한다. 그래서 손으로 고치지 않고 여기에 모아 둔다.
 *   몇 번을 돌려도 결과가 같다(이미 고쳐진 것은 건드리지 않는다).
 *
 *     1. 가로 화면 고정 (sensorLandscape)
 *     2. 전체 화면 — 상태바·내비게이션바를 숨기고, 돌아올 때마다 다시 숨긴다 (MainActivity)
 *     3. 시작 화면에서 Capacitor 기본 그림을 빼고 게임 바탕색만 쓴다
 *     4. 버전 이름
 *     5. Android SDK 위치 (local.properties — 없을 때만 만든다)
 *     6. 런처 아이콘 (../tools/make-icons.js)
 *     7. 출시 서명 — android/keystore.properties 가 있으면 그 키로 서명한다(다른 앱들과 같은 형식)
 *     8. 앱 이름 — 설정의 앱 목록에 보이는 이름은 capacitor.config.json 의 appName,
 *                  아이콘 아래 이름은 package.json 의 launcherName(없으면 appName)을 따른다. `cap add` 뒤에는 저절로 바뀌지 않는다
 */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const HERE = path.join(__dirname, '..'), AND = path.join(HERE, 'android'), MAIN = path.join(AND, 'app', 'src', 'main');
if (!fs.existsSync(MAIN)) throw new Error('android/ 가 없습니다 — 먼저 npx cap add android');
const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'capacitor.config.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8'));
const done = [];
const edit = (file, fn) => { const a = fs.readFileSync(file, 'utf8'), b = fn(a); if (b !== a) { fs.writeFileSync(file, b); done.push(path.relative(HERE, file).replace(/\\/g, '/')); } };
const must = (ok, msg) => { if (!ok) throw new Error(msg + ' — Capacitor 기본 프로젝트의 모양이 바뀐 것 같습니다. tools/setup-android.js 를 맞춰 고치세요'); };

// 1) 가로 화면
edit(path.join(MAIN, 'AndroidManifest.xml'), (s) => {
  if (s.includes('android:screenOrientation=')) return s;
  must(s.includes('android:name=".MainActivity"'), 'AndroidManifest.xml 에 MainActivity 가 없습니다');
  return s.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"');
});

// 2) 전체 화면
const javaDir = path.join(MAIN, 'java', ...cfg.appId.split('.'));
must(fs.existsSync(path.join(javaDir, 'MainActivity.java')), 'MainActivity.java 가 없습니다');
edit(path.join(javaDir, 'MainActivity.java'), () => `package ${cfg.appId};

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

// tools/setup-android.js 가 만든 파일 — 고치려면 그 도구를 고친다.
public class MainActivity extends BridgeActivity {
    @Override
    public void onResume() {
        super.onResume();
        hideSystemBars();
        // 웹뷰 준비가 끝난 뒤 한 번 더(시작 직후 다시 나타나는 경우 대비)
        getWindow().getDecorView().postDelayed(this::hideSystemBars, 600);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars(); // 알림창 등에서 돌아왔을 때 다시 숨긴다
    }

    /** 몰입 모드 — 상태바·내비게이션바를 숨긴다(가장자리를 쓸면 잠깐 나온다). */
    private void hideSystemBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
`);

// 3) 시작 화면
const BG = (cfg.android && cfg.android.backgroundColor) || '#10151d';
const colors = path.join(MAIN, 'res', 'values', 'colors.xml');
const colorsXml = `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="app_background">${BG}</color>\n</resources>\n`;
if (!fs.existsSync(colors) || fs.readFileSync(colors, 'utf8') !== colorsXml) { fs.writeFileSync(colors, colorsXml); done.push('android/app/src/main/res/values/colors.xml'); }
edit(path.join(MAIN, 'res', 'values', 'styles.xml'), (s) => {
  if (!s.includes('@drawable/splash')) return s;
  return s.replace('<item name="android:background">@drawable/splash</item>',
    '<item name="android:background">@color/app_background</item>\n        <item name="windowSplashScreenBackground">@color/app_background</item>');
});
let removed = 0;
for (const d of fs.readdirSync(path.join(MAIN, 'res'))) {
  const f = path.join(MAIN, 'res', d, 'splash.png');
  if (/^drawable/.test(d) && fs.existsSync(f)) { fs.rmSync(f); removed++; }
}
if (removed) done.push('기본 시작 그림 ' + removed + '장 삭제');

// 4) 버전 이름 (package.json 의 version 을 따른다. versionCode 는 스토어에 올릴 때 손으로 올린다)
edit(path.join(AND, 'app', 'build.gradle'), (s) => {
  must(/versionName "[^"]*"/.test(s), 'app/build.gradle 에 versionName 이 없습니다');
  return s.replace(/versionName "[^"]*"/, 'versionName "' + pkg.version + '"');
});

// 5) SDK 위치
const lp = path.join(AND, 'local.properties');
if (!fs.existsSync(lp)) {
  const home = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT
    || [path.join(process.env.USERPROFILE || '', 'Android', 'Sdk'), path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk')].find((p) => fs.existsSync(p));
  if (home) { fs.writeFileSync(lp, 'sdk.dir=' + home.replace(/\\/g, '/') + '\n'); done.push('android/local.properties (' + home + ')'); }
  else console.log('⚠ Android SDK 를 찾지 못했습니다 — android/local.properties 에 sdk.dir 을 적어 주세요');
}

// 6) 아이콘
execFileSync(process.execPath, [path.join(HERE, '..', 'tools', 'make-icons.js')], { stdio: 'inherit' });

// 7) 출시 서명. 값은 android/keystore.properties 에 둔다(storeFile, storePassword, keyAlias, keyPassword — git 에 올리지 않는다).
//    파일이 없으면 서명 없이 빌드된다. 키와 비밀번호는 이 도구가 읽지도 쓰지도 않는다.
edit(path.join(AND, 'app', 'build.gradle'), (s) => {
  if (s.includes('keystore.properties')) return s;
  const head = /apply plugin: 'com\.android\.application'\r?\n/, rel = /buildTypes \{\s*release \{/;
  must(head.test(s) && rel.test(s), 'app/build.gradle 에서 서명 설정을 넣을 자리를 찾지 못했습니다');
  return s.replace(head, (m) => m + `
// 출시 서명 값: android/keystore.properties (git 제외). 없으면 서명 없이 빌드한다 — tools/setup-android.js 가 넣은 블록
def keystorePropsFile = rootProject.file('keystore.properties')
def keystoreProps = new Properties()
if (keystorePropsFile.exists()) keystorePropsFile.withInputStream { keystoreProps.load(it) }
`).replace(rel, `signingConfigs {
        release {
            if (keystorePropsFile.exists()) {
                storeFile file(keystoreProps['storeFile'])
                storePassword keystoreProps['storePassword']
                keyAlias keystoreProps['keyAlias']
                keyPassword keystoreProps['keyPassword']
            }
        }
    }
    buildTypes {
        release {
            if (keystorePropsFile.exists()) signingConfig signingConfigs.release`);
});

// 8) 앱 이름. app_name 은 앱 전체의 이름(설정의 앱 목록), title_activity_main 은 시작 화면의 이름(아이콘 아래)이다.
//    정식 이름이 길어서 아이콘 아래에는 짧은 이름을 따로 둔다.
edit(path.join(MAIN, 'res', 'values', 'strings.xml'), (s) => {
  const xml = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, "\\'");
  const names = { app_name: cfg.appName, title_activity_main: pkg.launcherName || cfg.appName };
  for (const key in names) {
    const re = new RegExp('(<string name="' + key + '">)[^<]*(</string>)');
    must(re.test(s), 'strings.xml 에 ' + key + ' 가 없습니다');
    s = s.replace(re, (m, a, b) => a + xml(names[key]) + b);
  }
  return s;
});

console.log(done.length ? '고친 것:\n  ' + done.join('\n  ') : '이미 다 맞춰져 있습니다');
