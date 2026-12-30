# 모두의 픽셀왕국2-고려건국 — 안드로이드 앱

Capacitor 8 로 만든 얇은 껍데기입니다. 앱 안에는 게임이 없고, 켤 때마다 사이트에서 게임을 읽어 옵니다(OTA).

- 읽어 오는 주소: `https://seungiljang.github.io/games/pixelkingdom2/` (`capacitor.config.json` 의 `server.url`)
- 앱 ID: `com.moduseries.pixelkingdom2` · 가로 고정 · 상태 표시줄과 내비게이션 바 숨김
- 앱에 들어 있는 화면은 "게임을 불러오지 못했습니다" 한 장뿐입니다(`offline.html`).

## 게임을 고쳤을 때 (APK 는 그대로)

게임 폴더(이 저장소의 맨 위)에서:

```powershell
npm run deploy
```

`dist/` 를 새로 만들어 games 저장소의 `pixelkingdom2/` 으로 옮깁니다. 그다음 games 저장소에서 `pixelkingdom2/` 만 커밋하고 푸시하면, 앱을 다시 켤 때 새 게임이 보입니다.

- 서비스 워커가 네트워크를 먼저 보고, 안 되면 저장해 둔 것을 씁니다. 한 번 켠 뒤에는 인터넷 없이도 열립니다.
- 처음 켤 때는 인터넷이 필요합니다.
- 뒤로 가기는 게임(`index.html`, `src/main.js` 의 `PK.onBack`)이 맡습니다: 창 닫기 → 싸움 중이면 일시정지 → 지도에서는 첫 화면 → 첫 화면에서는 한 번 더 눌러 끄기. 이 동작도 게임 쪽이라 APK 없이 고칠 수 있습니다. 다만 뒤로 가기를 게임에 전해 주는 것은 앱에 든 `@capacitor/app` 플러그인이라, 이 플러그인이 없는 옛 APK(0.1.0)에서는 동작하지 않습니다.
- 소스 저장소는 `https://github.com/SeungIlJang/modu-pixelkingdom2` 입니다. games 저장소의 `ota-sources.json`(GitHub 의 소스 저장소와 견주는 검사가 읽는 목록)에는 아직 적지 않았습니다.

## APK 를 다시 만들어야 할 때

앱 이름·아이콘·읽어 올 주소·화면 방향 같은 앱 쪽 설정이나 Capacitor 버전·플러그인을 바꿨을 때뿐입니다.

필요한 것: Node 22 이상, JDK 21, Android SDK(플랫폼 36).

```powershell
npm install
```

```powershell
npx cap add android
```

`android/` 폴더가 없을 때 한 번만 합니다.

```powershell
npm run setup
```

가로 고정, 전체 화면, 아이콘, 시작 화면 색, 버전 이름, SDK 위치를 맞춥니다. 여러 번 돌려도 같은 결과입니다.

```powershell
npm run apk
```

결과물: 이 폴더의 `pixelkingdom2-v<버전>c<versionCode>-debug.apk` (예: `pixelkingdom2-v1.0.0c2-debug.apk`)

- 영문 이름은 `package.json` 의 `config.apkName`, 버전은 `package.json` 의 `version`(`npm run setup` 이 `versionName` 에 넣음), `versionCode` 는 `android/app/build.gradle` 에서 올립니다.
- 앱 쪽을 바꾸지 않았으면 다시 빌드해도 같은 APK 가 나옵니다(게임은 사이트에서 읽어 오므로).

## 서명

`npm run apk` 가 만드는 것은 디버그 서명 APK 입니다. 기기에 직접 깔아 시험하는 용도이고, 스토어에는 올릴 수 없습니다.

스토어용(AAB)은 출시 키가 있는 PC 에서 만듭니다. 저장소를 새로 받은 폴더라면 이 폴더(`app`)에서 차례로 합니다. `npm run setup` 을 건너뛰면 Android SDK 위치를 몰라 빌드가 멈춥니다. 서명 값(`android/keystore.properties`)은 `npm run aab` 전에 두면 됩니다.

```powershell
npm ci
```

```powershell
npm run setup
```

```powershell
npm run aab
```

결과물: `android/app/build/outputs/bundle/release/app-release.aab`

- 서명 값은 `android/keystore.properties` 에 둡니다(다른 앱들과 같은 형식: `storeFile`, `storePassword`, `keyAlias`, `keyPassword`). 이 파일과 키 저장소는 git 에 올라가지 않습니다. 파일이 없으면 서명 없이 빌드됩니다.
- 새 버전을 올릴 때는 `android/app/build.gradle` 의 `versionCode` 를 올립니다.
- 개인정보처리방침: `https://seungiljang.github.io/games/pixelkingdom2-privacy.html` (games 저장소의 `pixelkingdom2-privacy.html`). 광고·결제·이용 통계가 없다고 적혀 있으므로, 그런 것을 앱에 넣게 되면 방침부터 고칩니다.
- 스토어 글: 저장소의 `STORE-LISTING.md`. 글자 수는 게임 폴더에서 `npm run listing` 으로 봅니다.
- 스토어 그림: 저장소의 `store/` 폴더에 있습니다. 스크린샷 8장(1920×1080), 기능 그래픽(1024×500), 아이콘(512×512). 게임 화면이 바뀌면 게임 폴더에서 `npm run store` 로 다시 찍습니다(Node 22 이상, Edge 나 Chrome 필요).

## 파일

```
capacitor.config.json   앱 ID, 이름, 읽어 올 주소
offline.html            게임을 못 불러왔을 때의 화면(원본). 뒤로 가기를 누르면 앱을 끈다
tools/make-www.js       offline.html → www/index.html
tools/setup-android.js  android/ 에 이 앱의 설정을 입힌다
tools/gradle.js         android/ 의 Gradle 래퍼를 돌린다
tools/name-apk.js       만든 APK 를 영문 이름·버전이 붙은 파일로 꺼낸다
www/, android/          만들어지는 폴더
```
