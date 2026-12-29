/*
 * probe.js — 실력·난이도별로 스테이지마다 남는 목숨을 표로 보여 준다(난이도 절벽 찾기용).
 *   node tools/probe.js
 *   열: 보통·평범한 봇 / 보통·골드 75%만 쓰는 봇 / 보통·60% / 쉬움·60% / 쉬움·50%에 업그레이드 없음
 *   값: 세 번 돌린 것 중 가장 나쁜 결과의 남은 목숨. "0@9" = 9웨이브에서 패배.
 */
const { play, PK } = require('./sim.js');
const rows = [];
for (const st of PK.STAGES) {
  const cells = [];
  for (const [skill, sps, diff] of [[1, 2.5, 'normal'], [0.75, 1.5, 'normal'], [0.6, 1, 'normal'], [0.6, 1, 'easy'], [0.5, 0, 'easy']]) {
    let worst = 99, wave = '';
    for (const seed of [1, 2, 3]) { const r = play(st, { skill, starsPerStage: sps, diff, seed }); if (r.lives < worst) { worst = r.lives; wave = r.won ? '' : '@' + r.wave; } }
    cells.push((worst + wave).padStart(7));
  }
  rows.push(String(st.id).padStart(2) + ' ' + cells.join(' '));
}
console.log('st  n1.0   n.75    n.6    e.6    e.5(no upg)');
console.log(rows.join('\n'));
