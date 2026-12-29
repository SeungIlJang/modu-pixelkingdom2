/*
 * planned.js — 아직 게임 데이터에 없지만 그림을 먼저 받아 두는 것들의 이름과 설명을 적는 자리.
 *   makeprompts.js 는 여기서 이름과 설명을 읽고, buildart.js 는 여기 있는 이름의 그림도 받아 준다(게임에는 데이터에 넣을 때부터 나온다).
 *   데이터에 같은 이름이 생기면 그쪽을 쓴다. 그때 여기서는 지운다.
 *   지금은 비어 있다(4장까지 모두 데이터에 있다).
 *
 *   적는 꼴: enemies: { id: { name, desc } } · heroes: { id: { name, from, rank, line, color } }
 */
module.exports = { enemies: {}, heroes: {} };
