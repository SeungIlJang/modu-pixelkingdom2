/*
 * planned.js — 그림을 먼저 받아 두는 것들. 아직 게임 데이터에 없는 4장의 적과 무사의 이름과 설명을 적는다.
 *   makeprompts.js 는 여기서 이름과 설명을 읽고, buildart.js 는 여기 있는 이름의 그림도 받아 준다(게임에는 그 장을 만들 때부터 나온다).
 *   그 장을 만들어 data-enemies.js · data-meta.js 에 같은 이름이 생기면 그쪽을 쓴다. 그때 여기서는 지운다.
 */
module.exports = {
  enemies: {
    hram: { name: '충차', desc: '지붕을 씌운 수레에 굵은 통나무를 매달았다. 느리고 아주 튼튼하다.' },
    hsiege: { name: '성 오르는 수레', desc: '성벽에 걸치는 다리를 단 높은 수레. 화살도 법술도 잘 듣지 않는다.' },
  },
  heroes: {
    gyeonhwon: { name: '견훤', from: '후백제', rank: '왕', line: '왕건 편에 서서, 자기가 세운 나라와 마주한 임금', color: '#e0b23a' },
    gyeongsun: { name: '경순왕', from: '신라', rank: '왕', line: '싸우지 않고 천 년의 나라를 고려에 넘긴 임금', color: '#e58fb8' },
  },
};
