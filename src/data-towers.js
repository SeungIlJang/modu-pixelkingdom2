/*
 * data-towers.js — 아군(왕건의 군대)의 탑 4종(1~3단계)
 *   탑의 값과 수치는 시즌 1과 같다(밸런스 도구가 이 수치 위에서 맞춰져 있다).
 *   최종 특화 8종은 시즌 2의 것으로 새로 짠다(SEASON2-BUILD.md 4). 2장부터 열리므로 아직 넣지 않았다.
 *   비용: 쓸모가 큰 것일수록 비싸게, 그리고 같은 값이 하나도 없게 둔다(병영 < 궁수탑 < 법사탑 < 투석기).
 *         값을 고친 뒤에는 node tools/sim.js --tune 으로 적 체력·수입을 다시 맞춘다.
 *   dmgType: physical(갑옷에 막힘) / magic(법술 — 법술 저항에 막힘)
 *   air: 공중 적 공격 가능 여부
 */
(function () {
  const PK = (window.PK = window.PK || {});

  PK.TOWERS = {
    arrow: {
      name: '궁수탑', color: '#4aa3ff', kind: 'ranged', dmgType: 'physical', air: true, proj: 'arrow',
      desc: '빠르게 쏜다. 공중 공격 가능. 갑옷에는 약하다.',
      tiers: [
        { cost: 75, range: 130, dmg: [4, 7], cd: 0.8, ps: 520 },
        { cost: 115, range: 145, dmg: [9, 14], cd: 0.7, ps: 560 },
        { cost: 165, range: 160, dmg: [17, 25], cd: 0.6, ps: 600 },
      ],
      specs: [],
    },
    barracks: {
      name: '병영', color: '#c6a35a', kind: 'barracks',
      desc: '군사 셋이 길을 막고 싸운다. 쓰러져도 다시 나온다.',
      tiers: [
        { cost: 60, range: 130, count: 3, hp: 50, dmg: [1, 3], armor: 0, scd: 1.0, respawn: 10 },
        { cost: 85, range: 135, count: 3, hp: 100, dmg: [3, 6], armor: 0.15, scd: 1.0, respawn: 10 },
        { cost: 125, range: 140, count: 3, hp: 160, dmg: [6, 11], armor: 0.3, scd: 1.0, respawn: 10 },
      ],
      specs: [],
    },
    mage: {
      name: '법사탑', color: '#b36bff', kind: 'ranged', dmgType: 'magic', air: true, proj: 'bolt',
      desc: '법사의 법술은 갑옷을 무시한다. 강한 한 방. 느리다.',
      tiers: [
        { cost: 100, range: 115, dmg: [10, 18], cd: 1.5, ps: 440 },
        { cost: 150, range: 125, dmg: [24, 40], cd: 1.5, ps: 460 },
        { cost: 220, range: 135, dmg: [44, 72], cd: 1.5, ps: 480 },
      ],
      specs: [],
    },
    bomb: {
      name: '투석기', color: '#f0923e', kind: 'ranged', dmgType: 'physical', air: false, proj: 'shell',
      desc: '큰 돌을 던져 넓은 범위에 피해. 공중은 못 맞힌다.',
      tiers: [
        { cost: 130, range: 140, dmg: [8, 15], cd: 3.0, ps: 330, splash: 55 },
        { cost: 180, range: 150, dmg: [20, 36], cd: 3.0, ps: 340, splash: 60 },
        { cost: 260, range: 160, dmg: [40, 70], cd: 3.0, ps: 350, splash: 65 },
      ],
      specs: [],
    },
  };
  PK.TOWER_ORDER = ['arrow', 'barracks', 'mage', 'bomb'];

  // 최종 특화(4단계). 3단계 탑에서 둘 중 하나를 고른다. 새 특화 8종은 2장을 만들 때 넣는다.
  PK.SPECS = {};
})();
