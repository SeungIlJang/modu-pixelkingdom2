/*
 * data-enemies.js — 적 편성: 첫 판 당나라군(698) · 1장 도적, 후백제군, 수군, 바다 도적, 반란군(901~918)
 *   (전부 도형. 색이 아니라 "몸 모양 + 표식"으로 구분된다. 색은 어느 무리인지 알리는 데만 쓴다)
 *   있던 사람만 적장으로 세운다(SEASON2-PLAN.md 「역사에 맞추는 원칙」). 병사는 이름 없는 군사다.
 *   shape: 몸 모양 / feat: 덧붙는 표식(창·투구·돛·깃발 등)
 *   armor = 물리 피해 경감, mr = 법술 피해 경감 (0~1)
 *   새 재주(시즌 2):
 *     boat  : 배. 물길로 와서 뭍(나루)에 닿으면 carry 의 군사를 내려놓는다. 물 위에서 부서지면 아무도 내리지 못한다. 병사로 막을 수 없다.
 *     siege : 성을 치는 군사. 길을 오다 어느 편도 아닌 호족의 성에 닿으면 성으로 들어가 성의 「버티는 힘」을 깎는다.
 *   적장의 마무리(out): 쓰러지는 대신 실제 기록대로 물러나거나 사로잡힌다.
 *     kind: retreat 물러난다 · captured 사로잡힌다 · caught 달아나다 붙잡힌다 / say: 싸움터에 뜨는 글 / title: 결과 창의 제목
 *   같은 뼈대를 다른 무리가 쓸 때는 twin() 으로 수치를 그대로 물려받는다.
 *   → 웨이브 구성은 수치로만 정해지므로, 이름표를 바꿔도 밸런스가 달라지지 않는다.
 */
(function () {
  const PK = (window.PK = window.PK || {});

  const E = (PK.ENEMIES = {
    /* ── 첫 판 · 당나라군 (698년 천문령) ── */
    tfoot: { name: '당 보졸', world: 1, shape: 'circle', feat: ['hat', 'spear'], color: '#c8553d', r: 9,
      hp: 28, speed: 55, dmg: [2, 4], cd: 1.0, gap: 0.7,
      desc: '창을 든 당나라 군사. 약하지만 여럿이 온다.', tip: '어느 탑으로나 잡을 수 있다.' },
    tscout: { name: '당 기병', world: 1, shape: 'arrow', feat: ['rider', 'pennon'], color: '#b08a62', rider: '#c8553d', r: 10,
      hp: 34, speed: 112, dmg: [2, 5], cd: 0.8, gap: 0.45,
      desc: '작은 깃발을 달고 말을 달린다. 아주 빠르다.', tip: '병영의 군사로 길을 막고 궁수탑으로 잡는다.' },
    lihaego: { name: '이해고', from: '당나라', world: 1, shape: 'triangle', feat: ['plume', 'spear'], color: '#c79a3a', r: 22, boss: true,
      hp: 1500, speed: 26, armor: 0.2, dmg: [30, 45], cd: 1.2, lives: 99, gap: 5, threat: 130, bounty: 120,
      out: { kind: 'retreat', say: '이해고가 말을 돌려 물러난다!', title: '이해고를 물리쳤다!' },
      desc: '대조영을 뒤쫓아 온 당나라 장수. 특별한 재주는 없지만 튼튼하다.', tip: '길 앞쪽부터 탑을 세워 오래 때린다.' },

    /* ── 1장 · 도적 (901년 송악 길목) ── */
    bandit: { name: '도적', world: 2, shape: 'tri', feat: ['hood', 'club'], color: '#8a7355', r: 8,
      hp: 22, speed: 68, dmg: [1, 3], cd: 0.9, gap: 0.5,
      desc: '두건을 쓰고 몽둥이를 든 도적. 약하지만 떼로 몰려온다.', tip: '투석기처럼 넓게 때리는 탑이 좋다.' },

    /* ── 1장 · 후백제군 (903년 나주, 906년 사화진, 909년 덕진포) ── */
    hfoot: { name: '후백제 보졸', world: 2, shape: 'circle', feat: ['crest', 'spear'], color: '#3f9a6c', r: 9,
      hp: 28, speed: 55, dmg: [2, 4], cd: 1.0, gap: 0.7,
      desc: '투구에 깃을 꽂은 견훤의 군사.', tip: '어느 탑으로나 잡을 수 있다.' },
    hscout: { name: '후백제 기병', world: 2, shape: 'arrow', feat: ['rider', 'spear'], color: '#a98a6a', rider: '#3f9a6c', r: 10,
      hp: 34, speed: 112, dmg: [2, 5], cd: 0.8, gap: 0.45,
      desc: '창을 앞으로 겨누고 말을 달린다. 아주 빠르다.', tip: '병영의 군사로 길을 막고 궁수탑으로 잡는다.' },
    harmored: { name: '후백제 갑사', world: 2, shape: 'square', feat: ['helm', 'blade'], color: '#2f7a58', r: 11,
      hp: 95, speed: 46, armor: 0.35, dmg: [4, 8], cd: 1.2, gap: 1.0,
      desc: '쇠 갑옷을 입고 큰 칼을 들었다. 화살이 잘 안 통한다.', tip: '법사탑이 잘 듣는다.' },
    sieger: { name: '성을 치는 군사', world: 2, shape: 'pentagon', feat: ['ladder', 'pennon'], color: '#2f8f7a', r: 10, siege: true,
      hp: 62, speed: 52, dmg: [3, 6], cd: 1.0, gap: 0.9,
      desc: '사다리를 멘 견훤의 군사. 길을 오다가 호족의 성으로 들어가 성을 빼앗으려 한다.', tip: '성에 닿기 전에 잡는다. 성을 먼저 한편으로 만들면 그냥 지나간다.' },
    warship: { name: '싸움배', world: 2, shape: 'boat', feat: ['sail', 'noface'], color: '#7a5a3a', r: 16, boat: true, unblockable: true,
      hp: 120, speed: 30, armor: 0.1, gap: 2.6, carry: { type: 'marine', n: 3 },
      desc: '후백제의 싸움배. 물길로 와서 나루에 닿으면 수군 셋이 내린다.', tip: '물 위에 있을 때 부수면 아무도 내리지 못한다. 물가에 탑을 세운다.' },
    marine: { name: '수군', world: 2, shape: 'tri', feat: ['oar'], color: '#4fb08a', r: 7,
      hp: 40, speed: 78, dmg: [2, 4], cd: 0.9, gap: 0.4,
      desc: '배에서 내린 후백제 군사. 노를 들고 빠르게 뛴다.', tip: '나루 바로 뒤에 병영을 둔다.' },

    /* ── 1장 · 바다 도적 (909년 압해도) ── */
    pirate: { name: '바다 도적', world: 2, shape: 'hexagon', feat: ['band', 'daggers'], color: '#5f76a3', r: 7,
      hp: 22, speed: 96, armor: 0.2, dmg: [1, 3], cd: 0.8, gap: 0.3,
      desc: '머리띠를 매고 칼 두 자루를 든 작은 무리. 빠르게 쏟아져 들어온다.', tip: '투석기로 한꺼번에 쓸어 버린다.' },
    pboat: { name: '도적 배', world: 2, shape: 'boat', feat: ['tornsail', 'noface'], color: '#5a4a44', r: 12, boat: true, unblockable: true,
      hp: 60, speed: 44, gap: 1.6, carry: { type: 'pirate', n: 2 },
      desc: '찢어진 돛을 단 빠른 배. 나루에 닿으면 바다 도적 둘이 내린다.', tip: '물 위에 있을 때 부순다. 궁수탑이 좋다.' },
    neungchang: { name: '능창', from: '바다 도적', world: 2, shape: 'hexagon', feat: ['band', 'daggers', 'orbit'], color: '#3f5f9a', r: 22, boss: true, unblockable: true,
      hp: 2400, speed: 25, armor: 0.15, lives: 99, gap: 5,
      summon: { type: 'pirate', n: 3, every: 9, max: 24 }, threat: 220, bounty: 200,
      out: { kind: 'captured', say: '능창을 사로잡았다!', title: '능창을 사로잡았다!' },
      desc: "'수달'이라 불린 압해도의 바다 도적 우두머리. 물에서 재빨라 병사 사이를 빠져나가고, 바다 도적을 불러 모은다.", tip: '병사로는 못 막는다. 탑을 길 전체에 나눠 세운다.' },

    /* ── 1장 · 반란군 (918년 철원) ── */
    hwanseongil: { name: '환선길', from: '반란군', world: 2, shape: 'arrow', feat: ['rider', 'sword'], color: '#6a5a4a', rider: '#9a4a3a', r: 22, boss: true,
      hp: 2600, speed: 32, armor: 0.25, dmg: [50, 80], cd: 1.1, lives: 99, gap: 5,
      enrage: { below: 0.4, speed: 1.4 }, threat: 240, bounty: 220,
      out: { kind: 'caught', say: '환선길이 달아나다 붙잡혔다!', title: '환선길을 붙잡았다!' },
      desc: '궁궐을 지키던 장수. 왕건이 임금이 된 지 나흘째에 군사를 이끌고 쳐들어왔다. 말을 달려 빠르고, 힘이 빠지면 더 거세게 몰아친다.', tip: '병영과 무사로 길을 막고, 불화살 비를 아껴 두었다가 쓴다.' },
  });

  // 같은 뼈대를 다른 무리가 쓸 때: 수치는 그대로, 이름·모습만 다르다
  const twin = (base, over) => Object.assign({}, E[base], over);
  E.rbandit = twin('tscout', { name: '말 탄 도적', world: 2, feat: ['rider', 'club'], color: '#9a8468', rider: '#8a7355',
    desc: '말을 훔쳐 탄 도적. 아주 빠르다.' });
  E.rebel = twin('hfoot', { name: '반란군', world: 2, shape: 'square', feat: ['cap', 'sword'], color: '#9a4a3a',
    desc: '환선길을 따라 궁궐로 쳐들어온 군사. 검은 관모를 썼다.' });
  E.rrider = twin('hscout', { name: '반란 기병', world: 2, feat: ['rider', 'sword'], color: '#8a7a6a', rider: '#9a4a3a',
    desc: '칼을 들고 말을 달리는 반란군. 아주 빠르다.' });

  // 위협도(웨이브 예산 계산용)와 현상금
  function threat(t) {
    if (t._th != null) return t._th;
    let v = (t.hp * (1 + (t.armor || 0) * 1.2 + (t.mr || 0) * 0.8) * (0.5 + t.speed / 120)) / 10;
    if (t.flying) v *= 1.25;
    if (t.regen) v *= 1.25;
    if (t.unblockable && !t.flying) v *= 1.15;
    if (t.heal) v *= 1.5;
    if (t.explode) v *= 1.1;
    if (t.split) v += t.split.n * threat(E[t.split.type]);
    if (t.carry) v += t.carry.n * threat(E[t.carry.type]) * 0.7; // 물 위에서 부서지면 내리지 못하므로 조금 덜 친다
    if (t.summon && !t.boss) v *= 1.6;
    t._th = v;
    return v;
  }
  for (const id in E) {
    const t = E[id];
    t.id = id;
    if (t.threat == null) t.threat = Math.round(threat(t) * 10) / 10;
    if (t.bounty == null) t.bounty = Math.max(1, Math.round(1.5 * Math.pow(t.threat, 0.86)));
  }

  // 도감에 늘어놓는 순서: 장 → 병사 → 적장
  PK.ENEMY_ORDER = Object.keys(E).filter((k) => !E[k].hidden)
    .sort((a, b) => E[a].world - E[b].world || (E[a].boss ? 1 : 0) - (E[b].boss ? 1 : 0));
})();
