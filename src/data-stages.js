/*
 * data-stages.js — 싸움터. 지금은 첫 판(천문령)과 1장(1~6번)까지 있다.
 *   번호    : 안에서는 첫 판이 id 1, 기획의 n번이 id n+1 이다. 화면에는 PK.stageLabel 로 「첫 판」「1번」… 을 쓴다.
 *   paths   : 꺾은선 길(여러 개면 들어오는 곳이 여럿)
 *   water   : { 길 번호: 꼭짓점 번호 } — 그 길은 처음부터 그 꼭짓점까지가 물길이다. 꼭짓점이 나루(배가 닿는 곳)다.
 *             배(boat)는 물길이 있는 길로만 오고, 걸어오는 적은 물길이 없는 길로만 온다.
 *   castles : 호족의 성 [{ x, y, path 문이 닿는 길, raids 성을 치는 군사가 오는 웨이브, foe 넘어가면 나오는 적, spots 한편이 되면 열리는 건설지 }]
 *   hero    : 그 판에 정해진 무사(첫 판은 대조영만)
 *   kind    : 'gil' = 길목 판(「모두의 픽셀모험」의 옛 길목지기가 지키던 길과 이어지는 판)
 *   theme   : 싸움터의 땅 빛깔(THEMES). 없으면 장의 것을 쓴다.
 *   spots   : 건설지 개수(위치는 길을 보고 자동으로 놓는다 — stageSpots)
 *   fixed   : 꼭 있어야 하는 건설지의 자리(물가처럼 자동으로는 잘 놓이지 않는 곳). spots 개수 안에 든다.
 *   waves   : 웨이브 재료 (n=웨이브 수, b0=첫 웨이브 위협 예산, g=웨이브마다 늘어나는 비율,
 *             pool=[적, 처음 나오는 웨이브, 가중치], themes=웨이브별 성격, scale=전체 보정)
 *   themes  : m 섞임 / r 빠른 적 / t 튼튼한 적 / s 떼 / F 총공격 / B 적장
 *   boss    : 마지막 웨이브에 나오는 적장
 *   싸움터와 해, 사람은 SEASON2-PLAN.md 와 SEASON2-NOTES.md 「역사 대조」에 있는 것만 쓴다. 이야기 글은 data-story.js.
 */
(function () {
  const PK = (window.PK = window.PK || {});

  /* 땅 빛깔. special 은 그 땅에만 놓이는 꾸밈(render.js drawDeco), water 는 물길의 빛깔이다. */
  const THEMES = (PK.THEMES = {
    // 고갯길 — 바위와 소나무
    pass: { bg: ['#30353a', '#262a2f'], blob: ['#3a4046', '#2c3136'], road: '#8c7f69', edge: '#5b5145', inner: 'rgba(172,156,130,.45)', speck: ['rgba(96,88,74,.7)', 'rgba(190,178,156,.5)'], deco: ['#33503c', '#3e6247', '#567a5b'], rock: '#727880', special: 'peak' },
    // 들길 — 송악과 벌판
    field: { bg: ['#26332a', '#1d281f'], blob: ['#2b3a2e', '#30432f'], road: '#6b533b', edge: '#4b3a2a', inner: 'rgba(124,99,68,.55)', speck: ['rgba(90,72,50,.7)', 'rgba(150,122,86,.5)'], deco: ['#2f4a34', '#365739', '#3f6645'], rock: '#555d68', special: 'reed' },
    // 바닷가 — 모랫길과 갯벌
    shore: { bg: ['#23393a', '#1b2e30'], blob: ['#2b4546', '#22393b'], road: '#b09a6c', edge: '#7a6a48', inner: 'rgba(206,188,146,.45)', speck: ['rgba(128,112,78,.7)', 'rgba(226,212,172,.5)'], deco: ['#3a6a4e', '#4a7d5a', '#8fb37a'], rock: '#62737b', special: 'boat',
      water: '#2a6c92', waterEdge: '#1d4c69', waterLight: 'rgba(170,220,240,.55)' },
    // 궁궐 — 황토 마당과 붉은 기둥
    court: { bg: ['#3b2f27', '#2e241e'], blob: ['#463830', '#3a2c25'], road: '#a8936c', edge: '#6e5d42', inner: 'rgba(196,176,134,.45)', speck: ['rgba(120,100,70,.7)', 'rgba(214,196,150,.5)'], deco: ['#7b3a2d', '#93463a', '#c9a24a'], rock: '#6a5a50', special: 'pillar' },
  });

  PK.WORLDS = [
    { id: 1, name: '시작 · 천문령', short: '천문령', foe: '당나라군', theme: 'pass',
      intro: '698년. 고구려가 무너진 지 서른 해가 지났다. 대조영이 사람들을 이끌고 동쪽으로 간다. 당나라 군대가 그 뒤를 쫓는다.' },
    { id: 2, name: '1장 · 궁예', short: '송악', foe: '후백제군', theme: 'field', scene: 'start',
      intro: '이백 해가 흘렀다. 신라가 기울자 견훤과 궁예가 저마다 나라를 세웠다. 송악의 왕건은 궁예의 장수가 되어 바다로 나간다.' },
  ];

  const S = (PK.STAGES = []);
  function add(o) {
    o.id = S.length + 1;
    o.lives = o.lives || 20;
    S.push(o);
  }

  /* ───────────── 시작 ───────────── */
  add({ world: 1, name: '천문령', boss: 'lihaego', hero: 'daejoyeong',
    brief: '698년, 천문령 고개. 대조영이 뒤쫓아 온 당나라 군대를 기다린다. 길 옆에 탑을 세워 막아라.',
    paths: [[[-30, 440], [230, 440], [230, 180], [520, 180], [520, 420], [780, 420], [780, 200], [990, 200]]],
    spots: 7, gold: 260, hpMul: 1.0, goldMul: 1.0,
    waves: { n: 7, b0: 18, g: 1.2, interval: 14, pool: [['tfoot', 1, 3], ['tscout', 3, 2]], themes: 'm m r m m r B' } });

  /* ───────────── 1장 궁예 ───────────── */
  add({ world: 2, name: '송악 길목', kind: 'gil',
    brief: '옛 길목지기가 지키던 바로 그 길이다. 어지러운 틈을 타 도적 떼가 송악으로 몰려온다.',
    paths: [[[-30, 150], [300, 150], [300, 430], [640, 430], [640, 210], [990, 210]]],
    spots: 7, gold: 270, hpMul: 1.0, goldMul: 1.0,
    waves: { n: 8, b0: 22, g: 1.2, interval: 14, pool: [['bandit', 1, 3], ['rbandit', 3, 2]], themes: 'm m r s m r m F' } });
  add({ world: 2, name: '나주 바닷길', theme: 'shore',
    brief: '903년, 왕건이 배를 타고 가서 나주를 얻었다. 후백제 군대가 땅을 되찾으러 몰려온다.',
    paths: [[[430, -30], [430, 150], [160, 150], [160, 440], [700, 440], [700, 250], [990, 250]]],
    spots: 8, gold: 290, hpMul: 1.05, goldMul: 1.0,
    waves: { n: 9, b0: 26, g: 1.19, interval: 14, pool: [['hfoot', 1, 3], ['hscout', 2, 2]], themes: 'm r m s m r m s F' } });
  add({ world: 2, name: '사화진',
    brief: '906년, 사화진. 견훤의 군대가 밀려온다. 길 옆에 호족의 성이 있다. 견훤보다 먼저 한편으로 만들어라.',
    paths: [[[-30, 130], [250, 130], [250, 450], [610, 450], [610, 190], [990, 190]]],
    castles: [{ x: 168, y: 300, path: 0, raids: [5], foe: 'hfoot', spots: [[176, 216], [176, 384]] }],
    spots: 8, gold: 320, hpMul: 1.1, goldMul: 1.0,
    waves: { n: 10, b0: 30, g: 1.18, interval: 14, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 3, 2]], themes: 'm m m r m s m r m F' } });
  add({ world: 2, name: '덕진포', theme: 'shore',
    brief: '909년, 덕진포 앞바다. 견훤의 싸움배가 몰려온다. 배가 나루에 닿으면 수군이 내린다. 닿기 전에 부숴라.',
    paths: [[[-30, 500], [330, 500], [330, 320], [600, 320], [600, 140], [990, 140]], [[-30, 120], [190, 120], [190, 320], [330, 320], [600, 320], [600, 140], [990, 140]]],
    water: { 0: 1 }, fixed: [[100, 448], [200, 552], [270, 448]],
    castles: [{ x: 108, y: 230, path: 1, raids: [4, 8], foe: 'hfoot', spots: [[118, 316], [256, 226]] }],
    spots: 9, gold: 340, hpMul: 1.15, goldMul: 1.0,
    waves: { n: 11, b0: 34, g: 1.17, interval: 14, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 1, 2], ['warship', 2, 3]], themes: 'm m r m s m r m s m F' } });
  add({ world: 2, name: '압해도', boss: 'neungchang', theme: 'shore',
    brief: '바다 도적의 우두머리 능창이 섬에 숨어 있다. 물에 밝아 「수달」이라 불린다. 군사들 사이를 빠져나가니 탑으로 잡아라.',
    paths: [[[-30, 110], [260, 110], [260, 300], [560, 300], [560, 120], [800, 120], [800, 400], [990, 400]], [[-30, 500], [420, 500], [420, 400], [800, 400], [990, 400]]],
    water: { 1: 1 }, fixed: [[90, 448], [210, 552], [330, 448]],
    spots: 10, gold: 380, hpMul: 1.2, goldMul: 1.0,
    waves: { n: 12, b0: 38, g: 1.16, interval: 14, pool: [['pirate', 1, 3], ['pboat', 2, 3], ['hfoot', 1, 1]], themes: 'm m r m s m r m s r m B' } });
  add({ world: 2, name: '철원', boss: 'hwanseongil', theme: 'court',
    brief: '918년, 왕건이 임금이 된 지 나흘째. 환선길이 군사 쉰 명쯤을 데리고 궁궐로 뛰어든다. 두 길이 만나는 곳을 지켜라.',
    paths: [[[-30, 300], [200, 300], [200, 110], [480, 110], [480, 300], [760, 300], [760, 480], [990, 480]], [[480, 630], [480, 300], [760, 300], [760, 480], [990, 480]]],
    spots: 9, gold: 400, hpMul: 1.25, goldMul: 1.0,
    waves: { n: 10, b0: 40, g: 1.15, interval: 15, pool: [['rebel', 1, 3], ['rrider', 2, 2]], themes: 'm m r m s m r m s B' } });

  PK.stageById = (id) => S[id - 1];
  PK.stageBosses = (stage) => (stage.boss ? [].concat(stage.boss) : []);
  PK.worldOf = (stage) => PK.WORLDS[stage.world - 1];
  PK.stageTheme = (stage) => THEMES[stage.theme || PK.worldOf(stage).theme];
  // 화면에 쓰는 판의 이름: 첫 판 / 1번 / 2번 …
  PK.stageLabel = (id) => (id === 1 ? '첫 판' : id - 1 + '번');
  PK.stageTitle = (stage) => PK.stageLabel(stage.id) + ' · ' + stage.name;
  // 그 길에서 물길이 끝나는 거리(나루). 물길이 없으면 0
  PK.waterEnd = function (stage, pi) {
    const k = stage.water && stage.water[pi];
    if (!k) return 0;
    const pts = stage.paths[pi];
    let d = 0;
    for (let i = 0; i < k; i++) d += PK.dist(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    return d;
  };

  /* ── 건설지 자동 배치: 길을 고르게 덮도록 안쪽 굽이부터 고른다 ──
   *   호족의 성과 그 성이 내어 주는 건설지(castle: 성 번호) 둘레는 비워 둔다. 성의 건설지는 목록 끝에 붙는다. */
  PK.stageSpots = function (stage) {
    if (stage._spots) return stage._spots;
    if (stage.spotList) return (stage._spots = stage.spotList.map((p) => ({ x: p[0], y: p[1] })));
    const castles = stage.castles || [], extra = [];
    castles.forEach((c, ci) => (c.spots || []).forEach((p) => extra.push({ x: p[0], y: p[1], castle: ci })));
    const dist = PK.dist;
    const paths = stage.paths.map((p, i) => new PK.Path(p, i));
    const samples = [];
    for (const p of paths) {
      for (let d = 0; d <= p.total; d += 12) {
        const q = p.pos(d);
        if (q.x < 0 || q.x > PK.W || q.y < 0 || q.y > PK.H) continue;
        if (samples.some((s) => dist(s.x, s.y, q.x, q.y) < 6)) continue;
        samples.push({ x: q.x, y: q.y, cover: 0 });
      }
    }
    const cands = [];
    for (const p of paths) {
      for (let d = 30; d < p.total - 10; d += 16) {
        const a = p.pos(d), b = p.pos(d + 2);
        const tx = b.x - a.x, ty = b.y - a.y, L = Math.hypot(tx, ty) || 1;
        const nx = -ty / L, ny = tx / L;
        for (const side of [1, -1]) {
          for (const off of [52, 66]) {
            const x = Math.round(a.x + nx * side * off), y = Math.round(a.y + ny * side * off);
            if (x < 44 || x > PK.W - 44 || y < 52 || y > PK.H - 44) continue;
            let md = 1e9;
            for (const q of paths) md = Math.min(md, q.nearest(x, y).dist);
            if (md < 47) continue;
            if (castles.some((c) => dist(c.x, c.y, x, y) < 78) || extra.some((e) => dist(e.x, e.y, x, y) < 86)) continue;
            cands.push({ x, y });
          }
        }
      }
    }
    const R = 135, chosen = [];
    for (const p of stage.fixed || []) {
      chosen.push({ x: p[0], y: p[1] });
      for (const s of samples) if (dist(p[0], p[1], s.x, s.y) <= R) s.cover++;
    }
    while (chosen.length < stage.spots) {
      let best = null, bs = 0;
      for (const c of cands) {
        if (chosen.some((s) => dist(s.x, s.y, c.x, c.y) < 86)) continue;
        let sc = 0;
        for (const s of samples) if (dist(c.x, c.y, s.x, s.y) <= R) sc += 1 / (1 + s.cover * 1.5);
        if (sc > bs) { bs = sc; best = c; }
      }
      if (!best) break;
      chosen.push(best);
      for (const s of samples) if (dist(best.x, best.y, s.x, s.y) <= R) s.cover++;
    }
    stage._spots = chosen.concat(extra);
    return stage._spots;
  };
})();
