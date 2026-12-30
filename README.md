# 모두의 픽셀왕국2-고려건국

후삼국 시대(900~936년), 왕건의 고려가 다시 하나로 만드는 타워 디펜스 게임입니다. 시즌 1의 다음 편이고, 시즌 1과는 다른 앱입니다.

**지금 상태(2026-12-30): 출시 준비 중입니다.** 첫 판(천문령)과 1~4장(1~24번)이 엔딩까지 되고, 그림도 모두 픽셀 그림입니다. 앱 아이콘, 스토어 글과 그림, 버전 표시까지 갖췄고, 웹(`https://seungiljang.github.io/games/pixelkingdom2/`)에 올렸습니다. 스토어에는 아직 올리지 않았습니다. 자세한 것은 아래 문서에 있습니다.

- [SEASON2-PLAN.md](SEASON2-PLAN.md) — 이야기, 싸움터, 적장, 무사
- [SEASON-STRATEGY.md](SEASON-STRATEGY.md) — 시즌 2의 새 전략 「사람을 얻는다」
- [SEASON2-BUILD.md](SEASON2-BUILD.md) — 만들기 안(적 병종, 무사, 특화, 호족의 성)
- [SEASON2-NOTES.md](SEASON2-NOTES.md) — 정해진 것과 기록

## 실행

빌드가 필요 없습니다. 이 폴더를 정적 서버로 띄우면 됩니다.

```powershell
npm start
```

그다음 브라우저에서 `http://localhost:8138` 을 엽니다(시즌 1은 8137).

## 밸런스 도구

```powershell
npm run check
```

지도 검증(건설지 수, 길과의 거리).

```powershell
npm run sim
```

화면 없이 같은 엔진을 돌리는 자동 플레이 봇.

```powershell
node tools/sim.js --castle
```

호족의 성이 있는 판을 「얻는 봇」(예물만, 무사만, 둘 다)과 「내버려 두는 봇」으로 돌려 성이 결과를 바꾸는지 봅니다.

```powershell
node tools/sim.js --all
```

난이도와 봇의 솜씨를 바꿔 가며 다섯 가지 결과표를 냅니다. 표와 조정은 판마다 프로세스를 나눠 한꺼번에 돌립니다.

```powershell
npm run tune
```

적 체력 · 현상금 · 적장 체력 보정을 다시 찾아 `src/data-tuning.js` 에 씁니다. 이 파일은 손으로 고치지 않습니다.

## 출시 도구

```powershell
npm run dist
```

사이트에 올릴 파일만 `dist/` 에 모읍니다. 첫 화면에 적는 버전도 이때 채웁니다. 버전은 `package.json` 의 앞 두 자리에 커밋 수를 붙인 것이고(예: 1.0.26), 옆에 마지막 커밋 시각이 붙습니다. 커밋하지 않고 만들면 버전 끝에 `+` 가 붙으니 커밋한 뒤에 만듭니다. 앱이 지난번에 연 판과 다른 판을 받으면 시작 화면에 「업데이트 중입니다…」가 뜹니다.

```powershell
npm run store
```

스토어 그림(스크린샷 8장, 기능 그래픽, 아이콘)을 게임 화면에서 찍어 `store/` 에 둡니다(Node 22 이상, Edge 나 Chrome 필요).

```powershell
npm run listing
```

스토어 글([STORE-LISTING.md](STORE-LISTING.md))이 글자 수 제한 안에 드는지 봅니다.

```powershell
npm run icons
```

왕건 그림으로 앱 아이콘을 다시 만듭니다.

## 구조

```
index.html, styles.css
src/
  util.js          공통 수학, 난수, 경로
  data-enemies.js  적 정의
  data-towers.js   탑
  data-meta.js     난이도, 열리는 순서, 업그레이드, 무사, 주문, 호족의 성의 값
  data-stages.js   싸움터(경로, 웨이브 재료)
  data-story.js    이야기 글
  data-tuning.js   밸런스 보정값 — tools/sim.js --tune 이 만드는 파일
  waves.js         웨이브 생성
  engine.js        전투 규칙(DOM 없음 — 브라우저와 시뮬레이터가 같이 씀)
  render.js        도형 렌더러
  art.js           캐릭터 그림 데이터 — tools/buildart.js 가 만드는 파일
  audio.js, save.js, ui-*.js, main.js
tools/             시뮬레이터, 그림 도구, 배포 도구
app/               안드로이드 앱 껍데기(Capacitor) — app/BUILD.md
design/            캐릭터 그림 요청 프롬프트와 결과물(필요한 그림이 모두 있음)
```

## 저장과 주소

- 진행 상황은 브라우저 `localStorage` 의 `pixel-kingdom2-save-v1` 에 저장됩니다.
- 시즌 1과 같은 주소(`seungiljang.github.io`)에 올라가므로 저장 키, 서비스 워커 캐시 이름(`pixel-kingdom2-`), 사이트 폴더(`pixelkingdom2/`)가 시즌 1과 달라야 합니다. 셋 다 바꿔 두었습니다.
