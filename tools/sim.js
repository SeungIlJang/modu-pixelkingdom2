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
 *   node tools/sim.js --castle   호족의 성이 있는 판을 성을 얻는 봇 / 얻지 않는 봇으로 돌려 견준다(--castle 14,19 처럼 고를 수 있다)
 *   node tools/sim.js --check    지도 검증(건설지 수, 길과의 간격, 성의 자리, 물길)
 *
 *   봇이 호족의 성을 다루는 법(cfg.castle): 'get' 골드가 되면 예물을 보내고 안 되면 무사를 보낸다(기본) /
 *     'gift' 예물만 / 'hero' 무사만 / 'ignore' 성을 내버려 둔다
 *
 *   표와 조정은 판마다 따로 프로세스를 띄워 한꺼번에 돌린다(JOBS 개까지). 씨앗이 같으면 결과가 같으므로 한 줄로 돌린 것과 값이 같다.
 */
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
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
        // 귀순: 둘 넘게 돌아서거나, 튼튼한 병사 하나라도 돌아설 때
        else if (d.kind === 'turn') { const l = g.turnable(d); if (l.length >= 2 || (l.length && l[0].t.hp >= 250)) g.heroSkill(i, h.x, h.y); }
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
  return { id: stage.id, won: g.won, castles, sunk: g.stats.sunk, landed: g.stats.landed, turned: g.stats.turned, yielded: g.stats.yielded, lives: g.lives, time: g.time, wave: g.waveIndex + 1, waves: g.waves.length,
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
      if (c.side === 'ally' && (c.raids || []).length) msg.push('처음부터 한편인 성 ' + ci + ' 을 치는 웨이브가 있음');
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

const HEADER = ' #  이름           결과  목숨  별  웨이브   시간   탑  남은골드  총수입  수입비  탑 단계 · 성 · 배(가라앉힘/닿음)';
function row(st, cfg) {
  const r = play(st, cfg);
  const text = [String(r.id).padStart(2), st.name.padEnd(12), r.won ? ' 승 ' : ' 패 ', String(r.lives).padStart(4), ' ' + r.stars + ' ',
    (r.wave + '/' + r.waves).padStart(6), PK.fmtTime(r.time).padStart(6), String(r.towers).padStart(4), String(r.goldLeft).padStart(8), String(r.earned).padStart(7),
    (PK.stageIncome(st) / PK.maxSpend(st)).toFixed(2).padStart(6), ' ' + r.lv,
    r.castles.length ? ' 성 ' + r.castles.map((c) => c.side + (c.how ? '(' + c.how + (c.at === null ? '' : ' ' + c.at + '초') + ')' : '')).join(' ') : '',
    r.sunk + r.landed ? ' 배 ' + r.sunk + '/' + r.landed : '', r.turned ? ' 귀순 ' + r.turned : '', r.yielded ? ' 내려놓음 ' + r.yielded : ''].join(' ');
  return { text, time: r.time, won: r.won };
}
function printTable(label, rows) {
  const tot = rows.reduce((a, r) => a + r.time, 0), wins = rows.filter((r) => r.won).length;
  console.log('── ' + label + ' ──\n' + HEADER);
  for (const r of rows) console.log(r.text);
  console.log('승리 ' + wins + '/' + rows.length + ' · 합계 시간 ' + PK.fmtTime(tot) + ' (' + (tot / 60).toFixed(0) + '분)');
  return { tot, wins };
}
const table = (cfg, label) => printTable(label, PK.STAGES.map((st) => row(st, cfg)));

/* ── 나눠 돌리기 ── */
const JOBS = Math.max(1, Math.min(6, os.cpus().length - 2)); // 컴퓨터가 버벅이지 않게 두 개는 남긴다
function child(args) {
  return new Promise((ok, no) => {
    const c = spawn(process.execPath, [__filename].concat(args), { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    c.stdout.setEncoding('utf8');
    c.stdout.on('data', (d) => { out += d; });
    c.on('error', no);
    c.on('close', (code) => (code === 0 ? ok(JSON.parse(out)) : no(new Error('나눠 돌리던 일이 멈췄습니다: ' + args.join(' ')))));
  });
}
async function fanOut(list, done) {
  const res = new Array(list.length);
  let next = 0;
  const work = async () => { while (next < list.length) { const i = next++; res[i] = await child(list[i]); if (done) done(res[i]); } };
  await Promise.all(Array.from({ length: Math.min(JOBS, list.length) }, work));
  return res;
}
const TABLES = [
  [{}, '보통 · 평범한 봇 (조기 호출 없음)'],
  [{ early: 3 }, '보통 · 평범한 봇 (적이 3 이하면 조기 호출)'],
  [{ skill: 0.85, starsPerStage: 1.5 }, '보통 · 서툰 봇 (골드 85%만 사용, 별 1.5개/판)'],
  [{ diff: 'easy', skill: 0.75, starsPerStage: 1 }, '쉬움 · 아주 서툰 봇 (골드 75%, 별 1개/판)'],
  [{ diff: 'hard' }, '어려움 · 평범한 봇'],
];
async function tables(which) {
  const jobs = [];
  for (const k of which) for (const st of PK.STAGES) jobs.push(['--row', String(k), String(st.id)]);
  const rows = await fanOut(jobs);
  which.forEach((k, i) => printTable(TABLES[k][1], rows.slice(i * PK.STAGES.length, (i + 1) * PK.STAGES.length)));
}

/* 튜닝: 웨이브 구성(마릿수)은 설계값 그대로 두고,
     goldMul  — 총수입이 "건설지를 다 올리는 비용"의 일정 비율이 되게(계산으로 바로 구함)
     hpTune   — 평범한 봇이 목숨 lo 이상을 남기고 이기는 가장 센 적 체력 배율
     bossMul  — 적장이 길의 62% 지점 전에(서툰 봇은 85% 전에) 쓰러지는 가장 센 적장 체력 배율 */
function worst(st, seeds, cfg) {
  let lives = 99, prog = 0;
  for (const seed of seeds) {
    const r = play(st, Object.assign({ seed }, cfg || {}));
    if (!r.won) return { won: false, lives: 0, prog: 1 }; // 한 번이라도 지면 그 값은 못 쓴다. 나머지는 돌려 보지 않는다
    lives = Math.min(lives, r.lives);
    prog = Math.max(prog, r.bossProg);
  }
  return { won: true, lives, prog };
}
// 얻어야 하는 성이 있는 판인가(처음부터 한편인 성만 있는 판은 고를 것이 없다)
const canGain = (st) => (st.castles || []).some((c) => c.side !== 'ally');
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
  if (canGain(st)) {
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
// 적장의 체력 보정(병사 보정 × 적장 보정)의 아래쪽 한계. 판에 bossMin 이 적혀 있으면 그것을 쓴다(그 장의 큰 싸움은 더 높게).
// 길이가 맞아도 병사만 세고 적장은 허수아비인 판이 나올 수 있어서 따로 본다
const BOSS_MIN_POWER = 0.3;
function tuneOne(st, keep) {
  const seeds = [1, 2, 3], log = [];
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
  if (hp === null) log.push('   ⚠ ' + st.id + ': 맞는 적 체력을 찾지 못해 0.3 을 씁니다');
  st.hpTune = hp === null ? 0.3 : hp;
  // 3) 보스 체력
  //    맞는 값이 없거나 적장이 너무 일찍 쓰러지거나 너무 약하면, 병사들의 체력을 5%씩 물려서 다시 찾는다.
  //    (병사 체력을 한계까지 올려 두면 서툰 봇에게 여유가 없어, 적장이 허수아비여야만 조건이 맞는다)
  let res;
  if (duel) {
    for (let tries = 0; ; tries++) {
      const beats = (m) => { st.bossMul = m; return okBoss(st, seeds); };
      // 가장 약한 적장부터 시험한다. 그것도 안 되면 열두 번 더 찾아 볼 것 없이 바로 병사를 물린다
      const floor = round3((st.bossMin || BOSS_MIN_POWER) / st.hpTune + 0.0005);
      const b = beats(floor) ? bsearch(floor, 8, 12, beats) || floor : null;
      st.bossMul = b === null ? floor : b;
      res = worst(st, seeds);
      if (b !== null && res.prog >= BOSS_MIN_PROG) break;
      if (tries >= 10) { log.push('   ⚠ ' + st.id + ': 적장 조건을 다 맞추지 못했습니다'); break; }
      st.hpTune = round3(st.hpTune * 0.95);
    }
  } else res = worst(st, seeds);
  const rec = { hpTune: st.hpTune, goldMul: st.goldMul };
  if (duel) rec.bossMul = st.bossMul;
  log.push([String(st.id).padStart(2), st.name.padEnd(12), 'hp×', rec.hpTune.toFixed(2), 'gold×', rec.goldMul.toFixed(2),
    duel ? 'boss×' + rec.bossMul.toFixed(2) + ' 진행 ' + res.prog.toFixed(2) : st.holdout ? '버티는 판' : '', '목숨', res.won ? res.lives : 'X'].join(' '));
  return { id: st.id, rec, log };
}
async function tune(only, keep) {
  const out = {};
  for (const st of PK.STAGES) { // 고르지 않은 판은 지금 값을 그대로 둔다
    if (!only || only.indexOf(st.id) >= 0) continue;
    if (!PK.TUNING || !PK.TUNING[st.id]) throw new Error('지금 보정값이 없는 판: ' + st.id);
    out[st.id] = PK.TUNING[st.id];
  }
  const ids = PK.STAGES.map((st) => st.id).filter((id) => !out[id]);
  // 적장이 있는 판이 오래 걸리므로 먼저 돌린다
  ids.sort((a, b) => (PK.stageById(b).boss ? 1 : 0) - (PK.stageById(a).boss ? 1 : 0) || b - a);
  await fanOut(ids.map((id) => ['--tune-one', String(id)].concat(keep ? ['--keep'] : [])), (r) => { out[r.id] = r.rec; console.log(r.log.join('\n')); });
  const body = '/* data-tuning.js — tools/sim.js --tune 이 만든 파일(직접 고치지 말 것).\n   판마다의 적 체력(hpTune)·현상금(goldMul)·보스 체력(bossMul) 보정값. */\n(function () {\n  const PK = (window.PK = window.PK || {});\n  PK.TUNING = ' +
    JSON.stringify(out, null, 1).replace(/\n\s*/g, ' ') + ';\n  for (const st of PK.STAGES) {\n    const t = PK.TUNING[st.id];\n    if (!t) continue;\n    st.hpTune = t.hpTune; st.goldMul = t.goldMul; st.bossMul = t.bossMul || 1; st._waves = null;\n  }\n})();\n';
  fs.writeFileSync(path.join(SRC, 'data-tuning.js'), body);
  console.log('→ src/data-tuning.js 기록');
}

/* 호족의 성이 실제로 결과를 바꾸는지: 성이 있는 판을 네 가지 봇으로 돌린다 */
const CASTLE_MODES = [['get', '기준 봇(예물과 무사)'], ['gift', '예물만'], ['hero', '무사만(왕건)'],
  ['hero', '무사만(왕건 아님)', 'sungyeom'], // 성을 얻는 데 18초가 걸리는 무사로 돌린다(왕건은 10초)
  ['ignore', '성을 내버려 둠']];
function castleRows(st, [mode, label, heroId]) {
  return [['평범한 봇', {}], ['서툰 봇', { skill: 0.85, starsPerStage: 1.5 }]].map((bot) => {
    const rs = [1, 2, 3].map((seed) => play(st, Object.assign({ seed, castle: mode, heroId }, bot[1])));
    return '  ' + label.padEnd(18) + ' ' + bot[0].padEnd(6) + ' ' + rs.map((r) => (r.won ? '승 ' + String(r.lives).padStart(2) : '패 ' + (r.wave + '/' + r.waves).padStart(5)) +
      ' [' + r.castles.map((c) => c.side + (c.at === null ? '' : c.at + '초')).join(',') + ']').join('   ');
  });
}
async function castleTable(only) {
  const sts = PK.STAGES.filter((st) => canGain(st) && (!only || only.indexOf(st.id) >= 0)), jobs = [];
  for (const st of sts) CASTLE_MODES.forEach((m, k) => jobs.push(['--castle-row', String(st.id), String(k)]));
  const rows = await fanOut(jobs);
  sts.forEach((st, i) => console.log('── ' + PK.stageTitle(st) + ' ──\n' + rows.slice(i * CASTLE_MODES.length, (i + 1) * CASTLE_MODES.length).map((r) => r.join('\n')).join('\n')));
}

const args = require.main === module ? process.argv.slice(2) : ['--none'];
const idsAfter = (flag) => { const v = args[args.indexOf(flag) + 1]; return /^[\d,]+$/.test(v || '') ? v.split(',').map(Number) : null; };
const answer = (v) => process.stdout.write(JSON.stringify(v)); // 나눠 돌리는 쪽이 주인에게 돌려주는 답
const main = async () => {
  if (args.includes('--check')) check();
  else if (args[0] === '--row') answer(row(PK.stageById(+args[2]), TABLES[+args[1]][0]));
  else if (args[0] === '--tune-one') answer(tuneOne(PK.stageById(+args[1]), args.includes('--keep')));
  else if (args[0] === '--castle-row') answer(castleRows(PK.stageById(+args[1]), CASTLE_MODES[+args[2]]));
  else if (args.includes('--castle')) await castleTable(idsAfter('--castle'));
  else if (args.includes('--tune')) {
    const t0 = Date.now();
    await tune(idsAfter('--tune'), args.includes('--keep'));
    console.log('튜닝 ' + ((Date.now() - t0) / 1000).toFixed(0) + '초');
    // 표는 새로 띄운 프로세스가 방금 적은 파일을 읽어 만든다
    await tables([0]);
  } else if (args.includes('--all')) await tables([0, 1, 2, 3, 4]);
  else if (args.length && !isNaN(+args[0])) {
    const st = PK.stageById(+args[0]);
    waveTable(st);
    console.log(play(st, {}));
  } else if (!args.includes('--none')) await tables([0]);
};
main().catch((e) => { console.error(e); process.exitCode = 1; });
module.exports = { play, metaFor, table, PK };
