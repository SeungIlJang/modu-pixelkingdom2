/*
 * sim.js — 자동 플레이 시뮬레이터 (Node)
 *   실제 게임과 같은 엔진을 화면 없이 돌려서, 평범하게 두는 봇이 각 판을
 *   깰 수 있는지 · 목숨이 얼마나 남는지 · 몇 분 걸리는지를 잰다.
 *   판 번호는 안에서 세는 번호다(첫 판이 1, 기획의 n번이 n+1).
 *
 *   node tools/sim.js            모든 판의 결과표
 *   node tools/sim.js 4          4번째 판(3번 사화진)만(웨이브 표 포함)
 *   node tools/sim.js --tune     목표 난이도에 맞는 적 체력·현상금 보정을 찾아 src/data-tuning.js 에 기록
 *   node tools/sim.js --tune 4,5 웨이브를 바꾼 판만 다시 맞춘다(나머지는 지금 값을 그대로 둔다)
 *   node tools/sim.js --tune --keep  병사 체력을 지금 값보다 올리지 않고 다시 맞춘다. 기준을 벗어난 곳만 낮추고 적장만 새로 맞춘다
 *                                (주문·업그레이드처럼 모든 판에 걸친 것을 고친 뒤, 게임이 크게 달라지지 않게 할 때)
 *   node tools/sim.js --all      난이도·실력별 결과표 5종
 *   node tools/sim.js --castle   호족의 성이 있는 판을 성을 얻는 봇 / 얻지 않는 봇으로 돌려 견준다
 *   node tools/sim.js --check    지도 검증(건설지 수, 길과의 간격, 성의 자리, 물길)
 *
 *   봇이 호족의 성을 다루는 법(cfg.castle): 'get' 골드가 되면 예물을 보내고 안 되면 무사를 보낸다(기본) /
 *     'gift' 예물만 / 'hero' 무사만 / 'ignore' 성을 내버려 둔다
 */
const path = require('path');
const fs = require('fs');
global.window = global;
const SRC = path.join(__dirname, '..', 'src');
for (const f of ['util', 'data-enemies', 'data-towers', 'data-meta', 'data-stages', 'data-tuning', 'waves', 'engine']) {
  const p = path.join(SRC, f + '.js');
  if (fs.existsSync(p)) require(p);
}
const PK = global.PK;
const dist = PK.dist;

/* 봇이 그 판에 이르렀을 때 가졌을 법한 성장 상태 */
function metaFor(sid, starsPerStage) {
  let stars = Math.floor((sid - 1) * (starsPerStage == null ? 2.5 : starsPerStage));
  const lv = {};
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const line of PK.UPGRADE_ORDER) {
      const n = lv[line] || 0;
      const it = PK.UPGRADES[line].items[n];
      if (it && it.cost <= stars) { stars -= it.cost; lv[line] = n + 1; progressed = true; }
    }
  }
  let xp = 0;
  for (let s = 2; s < sid; s++) xp += PK.stageXp(s);
  return { upg: lv, heroLevel: PK.heroLevel(xp) };
}

function coverage(g, x, y, R) {
  let c = 0;
  for (const p of g.paths) for (let d = 0; d <= p.total; d += 10) { const q = p.pos(d); if (dist(x, y, q.x, q.y) <= R) c++; }
  return c;
}

function play(stage, cfg) {
  cfg = cfg || {};
  const meta = cfg.meta || metaFor(stage.id, cfg.starsPerStage);
  const caps = PK.stageCaps(stage.id);
  const hero = caps.hero ? { id: stage.hero || cfg.heroId || PK.HERO_MAIN, level: meta.heroLevel } : null;
  const g = new PK.Game(stage, { mods: PK.computeMods(meta.upg), diff: cfg.diff || 'normal', hero, quiet: true, seed: cfg.seed || 1 });
  const cov = g.spots.map((s) => coverage(g, s.x, s.y, 135));
  const share = { arrow: 0.34, mage: 0.26, bomb: 0.2, barracks: 0.2 };
  const types = PK.TOWER_ORDER.filter((t) => g.canBuild(t));
  const skill = cfg.skill == null ? 1 : cfg.skill; // 1=정상, 낮을수록 서툰 봇(골드를 덜 쓴다)
  let specFlip = 0;

  function nextType() {
    const cnt = {};
    for (const t of g.towers) cnt[t.type] = (cnt[t.type] || 0) + 1;
    const n = g.towers.length + 1;
    let best = types[0], bd = -1e9;
    for (const t of types) { const d = share[t] - (cnt[t] || 0) / n; if (d > bd) { bd = d; best = t; } }
    return best;
  }
  function spend() {
    for (let guard = 0; guard < 20; guard++) {
      const budget = g.gold * skill;
      const empty = g.spots.filter((s) => !s.tower && !s.locked);
      const wantNew = empty.length && g.towers.length < 3 + (g.waveIndex + 1);
      if (wantNew) {
        const type = nextType();
        if (g.cost(type, 0) > budget) return;
        let bi = -1, bc = -1;
        for (const s of empty) if (cov[s.i] > bc) { bc = cov[s.i]; bi = s.i; }
        g.build(g.spots[bi], type);
        continue;
      }
      // 강화: 낮은 단계부터, 같으면 잘 덮는 자리부터
      let pick = null, pv = 1e9;
      for (const t of g.towers) {
        const info = g.upgradeInfo(t);
        if (!info || info.kind === 'locked') continue;
        if (info.kind === 'spec' && !info.options.some((o) => o.open)) continue;
        const v = t.level * 1000 - cov[t.spot.i];
        if (v < pv) { pv = v; pick = { t, info }; }
      }
      if (!pick) {
        if (!empty.length) return;
        const type = nextType();
        if (g.cost(type, 0) > budget) return;
        let bi = -1, bc = -1;
        for (const s of empty) if (cov[s.i] > bc) { bc = cov[s.i]; bi = s.i; }
        g.build(g.spots[bi], type);
        continue;
      }
      if (pick.info.kind === 'tier') {
        if (pick.info.cost > budget) return;
        g.upgrade(pick.t);
      } else {
        const open = pick.info.options.filter((o) => o.open);
        const o = open[specFlip++ % open.length];
        if (o.cost > budget) return;
        g.specialize(pick.t, o.id);
      }
    }
  }
  function cluster(R, pred) {
    let best = null, bv = 0;
    for (const a of g.enemies) {
      if (a.dead || (pred && !pred(a))) continue;
      let v = 0, n = 0;
      for (const b of g.enemies) if (!b.dead && dist(a.x, a.y, b.x, b.y) <= R) { v += b.hp; n++; }
      if (v > bv) { bv = v; best = { x: a.x, y: a.y, hp: v, n }; }
    }
    return best;
  }
  function magic() {
    const m = g.spells.meteor;
    if (m.enabled && m.cdT <= 0 && g.enemies.length) {
      const c = cluster(78);
      const dmg = 190 * g.spellScale * g.mods.meteor.dmg;
      if (c && (c.n >= 5 || c.hp >= dmg * 2.2 || g.enemies.some((e) => e.boss))) g.castSpell('meteor', c.x, c.y);
    }
    const r = g.spells.reinf;
    if (r.enabled && r.cdT <= 0) {
      let lead = null;
      for (const e of g.enemies) if (!e.dead && !e.unblockable && (!lead || e.path.total - e.d < lead.path.total - lead.d)) lead = e;
      if (lead) { const p = lead.path.pos(Math.min(lead.path.total - 10, lead.d + 40)); g.castSpell('reinf', p.x, p.y); }
    }
    const h = g.hero;
    if (h && !h.dead) {
      h.skills.forEach((s, i) => {
        if (!s.unlocked || s.cdT > 0) return;
        const d = s.def;
        if (d.kind === 'aoe') {
          if (d.self) { let n = 0; for (const e of g.enemies) if (dist(h.x, h.y, e.x, e.y) <= d.radius) n++; if (n >= 2) g.heroSkill(i, h.x, h.y); }
          else { const c = cluster(d.radius, (e) => dist(h.x, h.y, e.x, e.y) <= d.range); if (c && c.n >= 3) g.heroSkill(i, c.x, c.y); }
        } else if (d.kind === 'guard') { if (h.hp < h.hpMax * 0.5) g.heroSkill(i, h.x, h.y); }
        else if (d.kind === 'haste') { if (g.enemies.some((e) => dist(h.x, h.y, e.x, e.y) <= 170)) g.heroSkill(i, h.x, h.y); }
      });
    }
  }

  // 호족의 성: 골드가 되면 예물을 보내고, 안 되면 무사를 보낸다.
  // 성이 둘이면 처음 골드를 예물에 다 쓰지 않는다 — 무사가 한 성에 가고, 무사가 못 가는 성에만 예물을 보낸다.
  const castleMode = cfg.castle || 'get';
  const gotAt = g.castles.map(() => null);
  function castle() {
    if (castleMode === 'ignore') return;
    const many = g.castles.length > 1;
    for (const c of g.castles) {
      if (c.side === 'ally') continue;
      const free = g.hero && !g.hero.dead && !g.hero.envoy;
      if (g.hero && g.hero.envoy === c) continue;
      if (many && castleMode === 'get' && free) { g.castleSend(c); continue; }
      if (castleMode !== 'hero' && g.gold * skill >= g.castleCost(c) && g.castleGift(c)) continue;
      if (castleMode !== 'gift' && free) g.castleSend(c);
    }
  }

  const dt = 1 / 30;
  let think = 0;
  castle();
  spend();
  g.callWave();
  let bossProg = 0;
  while (!g.over && g.time < 3600) {
    for (const e of g.enemies) if (e.boss) bossProg = Math.max(bossProg, e.d / e.path.total);
    if (g.time >= think) {
      think = g.time + 0.5;
      castle();
      spend();
      magic();
      if (cfg.early && g.phase === 'interval' && g.enemies.length <= cfg.early) g.callWave();
    }
    g.update(dt);
    g.castles.forEach((c, i) => { if (gotAt[i] === null && c.side === 'ally') gotAt[i] = g.time; });
  }
  // 성: 끝났을 때의 편(a 한편 / e 견훤 편 / n 어느 편도 아님) · 어떻게(gift 예물 / hero 무사 / siege 빼앗김) · 한편이 된 때
  const castles = g.castles.map((c, i) => ({ side: c.side[0], how: c.how, at: gotAt[i] === null ? null : Math.round(gotAt[i]) }));
  return { id: stage.id, won: g.won, castles, sunk: g.stats.sunk, landed: g.stats.landed, lives: g.lives, time: g.time, wave: g.waveIndex + 1, waves: g.waves.length,
    towers: g.towers.length, goldLeft: Math.round(g.gold), earned: g.stats.earned, kills: g.stats.kills, stars: g.stars(), bossProg,
    lv: g.towers.map((t) => t.level).sort().join('') };
}

function waveTable(stage) {
  const ws = PK.genWaves(stage);
  for (const w of ws) {
    const parts = w.groups.map((g) => PK.ENEMIES[g.type].name + '×' + g.count + (stage.paths.length > 1 ? '@' + (g.path + 1) : '')).join(', ');
    console.log(String(w.n).padStart(3), w.theme, String(Math.round(w.budget)).padStart(6), (w.dur.toFixed(0) + 's').padStart(5), ' ', parts);
  }
}

function check() {
  let bad = 0;
  for (const st of PK.STAGES) {
    const spots = PK.stageSpots(st);
    const paths = st.paths.map((p, i) => new PK.Path(p, i));
    const own = spots.filter((s) => s.castle == null);
    let msg = [];
    if (own.length < st.spots) msg.push('건설지 ' + own.length + '/' + st.spots);
    for (const s of spots) {
      let md = 1e9;
      for (const p of paths) md = Math.min(md, p.nearest(s.x, s.y).dist);
      if (md < 46 || md > 80) msg.push('건설지 거리 ' + md.toFixed(0));
      if (s.x < 44 || s.x > PK.W - 44 || s.y < 52 || s.y > PK.H - 44) msg.push('건설지가 화면 가장자리 ' + s.x + ',' + s.y);
      for (const o of spots) if (o !== s && dist(o.x, o.y, s.x, s.y) < 80) msg.push('건설지끼리 가까움 ' + dist(o.x, o.y, s.x, s.y).toFixed(0));
    }
    // 호족의 성: 문이 닿는 길에서 알맞게 떨어져 있고, 다른 길이나 건설지와 겹치지 않아야 한다. 성문은 길의 가운데쯤에 닿아야 막을 틈이 있다.
    (st.castles || []).forEach((c, ci) => {
      const n = paths[c.path].nearest(c.x, c.y);
      if (n.dist < 62 || n.dist > 100) msg.push('성 ' + ci + ' 길과의 거리 ' + n.dist.toFixed(0));
      for (const p of paths) if (p.nearest(c.x, c.y).dist < 60) msg.push('성 ' + ci + ' 이 길을 덮음');
      for (const s of spots) if (dist(s.x, s.y, c.x, c.y) < 70) msg.push('성 ' + ci + ' 과 건설지가 겹침');
      const f = n.d / paths[c.path].total;
      if (f < 0.2 || f > 0.75) msg.push('성 ' + ci + ' 문의 자리 ' + f.toFixed(2));
      if (PK.waterEnd(st, c.path)) msg.push('성 ' + ci + ' 이 물길에 닿음');
      if ((c.spots || []).length !== 2) msg.push('성 ' + ci + ' 건설지 수');
      for (const w of c.raids || []) if (w < 2 || w >= st.waves.n) msg.push('성 ' + ci + ' 을 치는 웨이브 ' + w);
    });
    // 물길: 배가 나오는 판에만 있어야 하고, 뭍길도 하나는 있어야 한다
    const wet = paths.filter((p) => PK.waterEnd(st, p.idx)).length, boats = st.waves.pool.filter((q) => PK.ENEMIES[q[0]].boat).length;
    if (!!wet !== !!boats) msg.push(wet ? '물길은 있는데 배가 없음' : '배는 있는데 물길이 없음');
    if (wet && wet === paths.length) msg.push('뭍길이 없음');
    for (const q of st.waves.pool) if (!PK.ENEMIES[q[0]]) msg.push('없는 적 ' + q[0]);
    for (const b of PK.stageBosses(st)) if (!PK.ENEMIES[b] || !PK.ENEMIES[b].boss) msg.push('적장이 아님 ' + b);
    // 버티는 판: 쓰러뜨릴 수 없는 적장이 버티는 시간 안에 길 끝에 닿아서는 안 된다(닿으면 무조건 진다)
    if (st.holdout) {
      const b = PK.ENEMIES[PK.stageBosses(st)[0]], p0 = paths.find((p) => !PK.waterEnd(st, p.idx)) || paths[0];
      if (!b) msg.push('버티는 판에 적장이 없음');
      else if (p0.total / b.speed < (st.holdout.secs + 5) * 1.1) msg.push('적장이 ' + (p0.total / b.speed).toFixed(0) + '초면 길 끝에 닿음(버티는 시간 ' + st.holdout.secs + '초)');
    }
    if (st.hero && !PK.HEROES[st.hero]) msg.push('없는 무사 ' + st.hero);
    const len = paths.map((p) => Math.round(p.total)).join('/');
    console.log(String(st.id).padStart(2), PK.stageLabel(st.id).padEnd(4), st.name.padEnd(10), '길', len.padEnd(12), '건설지', own.length + (spots.length > own.length ? '+' + (spots.length - own.length) : ''), msg.length ? '⚠ ' + msg.join(', ') : 'ok');
    if (msg.length) bad++;
  }
  // 무사: 함께하는 때와 물려받을 무사가 맞는지
  for (const id of PK.HERO_ORDER) {
    const H = PK.HEROES[id];
    if (H.heir && !PK.HEROES[H.heir]) { console.log('⚠ 물려받을 무사가 없음', id); bad++; }
    if (H.until && H.until <= (H.unlockAfter || 0) && !PK.STAGES.some((st) => st.hero === id)) { console.log('⚠ 함께하는 때가 없음', id); bad++; }
  }
  console.log(bad ? bad + '곳 확인 필요' : '지도 검증 통과');
}

function table(cfg, label) {
  let tot = 0, wins = 0;
  console.log('── ' + label + ' ──');
  console.log(' #  이름           결과  목숨  별  웨이브   시간   탑  남은골드  총수입  수입비  탑 단계 · 성 · 배(가라앉힘/닿음)');
  for (const st of PK.STAGES) {
    const r = play(st, cfg);
    tot += r.time; if (r.won) wins++;
    console.log(String(r.id).padStart(2), st.name.padEnd(12), r.won ? ' 승 ' : ' 패 ', String(r.lives).padStart(4), ' ' + r.stars + ' ',
      (r.wave + '/' + r.waves).padStart(6), PK.fmtTime(r.time).padStart(6), String(r.towers).padStart(4), String(r.goldLeft).padStart(8), String(r.earned).padStart(7),
      (PK.stageIncome(st) / PK.maxSpend(st)).toFixed(2).padStart(6), ' ' + r.lv,
      r.castles.length ? ' 성 ' + r.castles.map((c) => c.side + (c.how ? '(' + c.how + (c.at === null ? '' : ' ' + c.at + '초') + ')' : '')).join(' ') : '',
      r.sunk + r.landed ? ' 배 ' + r.sunk + '/' + r.landed : '');
  }
  console.log('승리 ' + wins + '/' + PK.STAGES.length + ' · 합계 시간 ' + PK.fmtTime(tot) + ' (' + (tot / 60).toFixed(0) + '분)');
  return { tot, wins };
}

/* 튜닝: 웨이브 구성(마릿수)은 설계값 그대로 두고,
     goldMul  — 총수입이 "건설지를 다 올리는 비용"의 일정 비율이 되게(계산으로 바로 구함)
     hpTune   — 평범한 봇이 목숨 lo 이상을 남기고 이기는 가장 센 적 체력 배율
     bossMul  — 적장이 길의 62% 지점 전에(서툰 봇은 85% 전에) 쓰러지는 가장 센 적장 체력 배율 */
function worst(st, seeds, cfg) {
  let lives = 99, won = true, prog = 0;
  for (const seed of seeds) {
    const r = play(st, Object.assign({ seed }, cfg || {}));
    if (!r.won) won = false;
    lives = Math.min(lives, r.won ? r.lives : 0);
    prog = Math.max(prog, r.bossProg);
  }
  return { won, lives, prog };
}
// 평범한 봇만이 아니라 서툰 플레이어도 넘을 수 있어야 한다(난이도 절벽 방지)
function okAll(st, seeds, lo) {
  const r = worst(st, seeds);
  if (!(r.won && r.lives >= lo)) return null;
  // 봇의 솜씨와 결과는 나란히 움직이지 않는다(더 서툰 봇이 이기는 판을 덜 서툰 봇이 지기도 한다) — 그래서 둘 다 본다
  const m = worst(st, seeds, { skill: 0.85, starsPerStage: 1.5 });
  if (!(m.won && m.lives >= 6)) return null;
  const w = worst(st, [1, 2], { skill: 0.75, starsPerStage: 1.5 });
  if (!(w.won && w.lives >= 6)) return null;
  const e = worst(st, [1, 2], { diff: 'easy', skill: 0.6, starsPerStage: 1 });
  if (!(e.won && e.lives >= 8)) return null;
  // 호족의 성은 고르는 것이어야 한다: 성을 내버려 둬도(견훤에게 넘어가도) 이길 수는 있어야 한다
  if (st.castles) {
    const a = worst(st, seeds, { castle: 'ignore' });
    if (!(a.won && a.lives >= 6)) return null;
    const b = worst(st, [1, 2], { castle: 'ignore', skill: 0.85, starsPerStage: 1.5 });
    if (!b.won) return null;
  }
  return r;
}
// 적장은 놓치는 순간 지기 때문에, 서툰 플레이어도 성문에 닿기 한참 전에 잡을 수 있어야 한다.
// (평범한 봇만 보고 맞추면 서툰 봇은 씨앗 하나 차이로 지는 벼랑 끝에 선다)
function okBoss(st, seeds) {
  const r = okAll(st, seeds, 16);
  if (!r || r.prog > 0.62) return false;
  for (const cfg of [{ skill: 0.85, starsPerStage: 1.5 }, { skill: 0.75, starsPerStage: 1.5 }, { diff: 'easy', skill: 0.6, starsPerStage: 1 }]) {
    const w = worst(st, seeds, cfg);
    if (!w.won || w.prog > 0.85) return false;
  }
  return true;
}
function goldTarget(st) { return st.id <= 6 ? 0.62 : st.id <= 12 ? 0.66 : st.id <= 18 ? 0.7 : st.id <= 23 ? 0.74 : 0.78; }
// 파일에는 소수 셋째 자리까지 적는다. 시험한 값과 적는 값이 같도록 처음부터 그 자리에서 끊어 시험한다
// (끊기 전 값으로 시험하면, 적힌 값으로는 결과가 달라지는 벼랑 끝 판이 생긴다).
const round3 = (v) => Math.round(v * 1000) / 1000;
// 조건을 만족한 가장 큰 값. 하나도 없으면 null.
function bsearch(lo, hi, n, ok) {
  let best = null;
  for (let i = 0; i < n; i++) { const m = round3((lo + hi) / 2); if (ok(m)) { best = m; lo = m; } else hi = m; }
  return best;
}
const BOSS_MIN_PROG = 0.4; // 적장은 적어도 길의 이만큼은 걸어와야 한다(나오자마자 쓰러지면 적장이 아니다)
function tune(only, keep) {
  const out = {};
  const seeds = [1, 2, 3];
  for (const st of PK.STAGES) {
    if (only && only.indexOf(st.id) < 0) { // 고르지 않은 판은 지금 값을 그대로 둔다
      if (!PK.TUNING || !PK.TUNING[st.id]) throw new Error('지금 보정값이 없는 판: ' + st.id);
      out[st.id] = PK.TUNING[st.id];
      continue;
    }
    // 1) 골드
    st.goldMul = 1; st._waves = null;
    const base = PK.stageIncome(st) - st.gold;
    st.goldMul = round3(Math.max(0.3, (goldTarget(st) * PK.maxSpend(st) - st.gold) / base)); st._waves = null;
    // 2) 적 체력
    // 버티는 판은 그 장에서 가장 어렵게 둔다(목숨을 조금 더 잃어도 된다). 적장을 쓰러뜨릴 수 없으므로 적장 체력은 맞추지 않는다.
    const duel = st.boss && !st.holdout;
    const lo = st.id <= 3 ? 20 : st.holdout ? 15 : 18;
    st.bossMul = duel ? 0.02 : 1;
    const fits = (m) => { st.hpTune = m; return !!okAll(st, seeds, lo); };
    // --keep: 지금 값이 아직 기준에 맞으면 그대로 두고, 아니면 그 아래에서만 찾는다(병사를 더 세게 만들지 않는다)
    const prev = keep && PK.TUNING && PK.TUNING[st.id] ? PK.TUNING[st.id].hpTune : null;
    const hp = prev === null ? bsearch(0.3, 5, 12, fits) : fits(prev) ? prev : bsearch(0.3, prev, 12, fits);
    if (hp === null) console.log('   ⚠ ' + st.id + ': 맞는 적 체력을 찾지 못해 0.3 을 씁니다');
    st.hpTune = hp === null ? 0.3 : hp;
    // 3) 보스 체력
    //    맞는 값이 없거나 적장이 너무 일찍 쓰러지면, 병사들의 체력을 5%씩 물려서 다시 찾는다.
    //    (병사 체력을 한계까지 올려 두면 서툰 봇에게 여유가 없어, 적장이 허수아비여야만 조건이 맞는다)
    let res;
    if (duel) {
      for (let tries = 0; ; tries++) {
        const b = bsearch(0.05, 8, 12, (m) => { st.bossMul = m; return okBoss(st, seeds); });
        st.bossMul = b === null ? 0.05 : b;
        res = worst(st, seeds);
        if (b !== null && res.prog >= BOSS_MIN_PROG) break;
        if (tries >= 8) { console.log('   ⚠ ' + st.id + ': 적장 조건을 다 맞추지 못했습니다'); break; }
        st.hpTune = round3(st.hpTune * 0.95);
      }
    } else res = worst(st, seeds);
    out[st.id] = { hpTune: st.hpTune, goldMul: st.goldMul };
    if (duel) out[st.id].bossMul = st.bossMul;
    console.log(String(st.id).padStart(2), st.name.padEnd(12), 'hp×', out[st.id].hpTune.toFixed(2), 'gold×', out[st.id].goldMul.toFixed(2),
      duel ? 'boss×' + out[st.id].bossMul.toFixed(2) + ' 진행 ' + res.prog.toFixed(2) : st.holdout ? '버티는 판' : '', '목숨', res.won ? res.lives : 'X');
  }
  const body = '/* data-tuning.js — tools/sim.js --tune 이 만든 파일(직접 고치지 말 것).\n   판마다의 적 체력(hpTune)·현상금(goldMul)·보스 체력(bossMul) 보정값. */\n(function () {\n  const PK = (window.PK = window.PK || {});\n  PK.TUNING = ' +
    JSON.stringify(out, null, 1).replace(/\n\s*/g, ' ') + ';\n  for (const st of PK.STAGES) {\n    const t = PK.TUNING[st.id];\n    if (!t) continue;\n    st.hpTune = t.hpTune; st.goldMul = t.goldMul; st.bossMul = t.bossMul || 1; st._waves = null;\n  }\n})();\n';
  fs.writeFileSync(path.join(SRC, 'data-tuning.js'), body);
  console.log('→ src/data-tuning.js 기록');
}

/* 호족의 성이 실제로 결과를 바꾸는지: 성이 있는 판을 네 가지 봇으로 돌린다 */
function castleTable() {
  // 「무사만(왕건 아님)」은 성을 얻는 데 18초가 걸리는 무사로 돌린다(왕건은 10초)
  const modes = [['get', '기준 봇(예물과 무사)'], ['gift', '예물만'], ['hero', '무사만(왕건)'], ['hero', '무사만(왕건 아님)', 'sungyeom'], ['ignore', '성을 내버려 둠']];
  for (const st of PK.STAGES) {
    if (!st.castles) continue;
    console.log('── ' + PK.stageTitle(st) + ' ──');
    for (const [mode, label, heroId] of modes) {
      for (const bot of [['평범한 봇', {}], ['서툰 봇', { skill: 0.85, starsPerStage: 1.5 }]]) {
        const rs = [1, 2, 3].map((seed) => play(st, Object.assign({ seed, castle: mode, heroId }, bot[1])));
        console.log('  ' + label.padEnd(18), bot[0].padEnd(6), rs.map((r) => (r.won ? '승 ' + String(r.lives).padStart(2) : '패 ' + (r.wave + '/' + r.waves).padStart(5)) +
          ' [' + r.castles.map((c) => c.side + (c.at === null ? '' : c.at + '초')).join(',') + ']').join('   '));
      }
    }
  }
}

const args = require.main === module ? process.argv.slice(2) : ["--none"];
if (args.includes('--check')) check();
else if (args.includes('--castle')) castleTable();
else if (args.includes('--tune')) { const t0 = Date.now(), pick = args[args.indexOf('--tune') + 1]; tune(/^[\d,]+$/.test(pick || '') ? pick.split(',').map(Number) : null, args.includes('--keep')); console.log('튜닝 ' + ((Date.now() - t0) / 1000).toFixed(0) + '초'); table({}, '보통 · 평범한 봇'); }
else if (args.includes('--all')) {
  table({}, '보통 · 평범한 봇 (조기 호출 없음)');
  table({ early: 3 }, '보통 · 평범한 봇 (적이 3 이하면 조기 호출)');
  table({ skill: 0.85, starsPerStage: 1.5 }, '보통 · 서툰 봇 (골드 85%만 사용, 별 1.5개/판)');
  table({ diff: 'easy', skill: 0.75, starsPerStage: 1 }, '쉬움 · 아주 서툰 봇 (골드 75%, 별 1개/판)');
  table({ diff: 'hard' }, '어려움 · 평범한 봇');
}
else if (args.length && !isNaN(+args[0])) {
  const st = PK.stageById(+args[0]);
  waveTable(st);
  console.log(play(st, {}));
} else if (!args.includes('--none')) {
  table({}, '보통 · 평범한 봇 (조기 호출 없음)');
}
module.exports = { play, metaFor, table, PK };
