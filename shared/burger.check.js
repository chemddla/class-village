// 햄버거 가게 규칙 점검: node shared/burger.check.js
import assert from 'node:assert';
import { grade, judge, makeOrder, burgerPoints, BURGER_PTS_MAX, burgerPrize, burgerScoreOk, BURGER_TIME, COOK, DONE, patienceAt, nextGuestAt } from './burger.js';

// 굽기 칸
assert.equal(grade(0.2), 'raw');
assert.equal(grade(0.5), 'good');
assert.equal(grade(0.7), 'perfect');
assert.equal(grade(0.95), 'burnt');
assert.ok(DONE.raw < DONE.perfect[0] && DONE.perfect[1] < DONE.burnt);
for (const c of Object.values(COOK)) assert.ok((DONE.perfect[1] - DONE.perfect[0]) * c.sec >= 0.8, '딱 좋음 칸이 너무 짧다');

const order = { bacon: 2, veg: ['lettuce'], cheese: true, note: '' };
const good = { butter: true, bun: 0.7, bacon: [0.7, 0.5], veg: ['lettuce'], cheese: true };
let j = judge(order, good);
assert.ok(j.ok, j.why.join());
assert.equal(j.perfect, 2);
// 틀린 것들
const wrong = (b, word) => { const r = judge(order, { ...good, ...b }); assert.ok(!r.ok && r.why.some((w) => w.includes(word)), `${word}: ${r.why}`); };
wrong({ butter: false }, '버터');
wrong({ bun: null }, '번이 없어요');
wrong({ bun: 0.2 }, '덜 구워');
wrong({ bun: 0.99 }, '탔');
wrong({ bacon: [0.7] }, '2장');
wrong({ bacon: [0.7, 0.1] }, '덜 익');
wrong({ veg: ['lettuce', 'onion'] }, '양파는 빼');
wrong({ veg: [] }, '양상추가 없어요');
wrong({ cheese: false }, '치즈가 없어요');

// 주문은 늘 만들 수 있는 것
for (let i = 0; i < 500; i++) {
  const o = makeOrder(Math.random, Math.random() * BURGER_TIME);
  assert.ok([1, 2].includes(o.bacon) && Array.isArray(o.veg) && typeof o.cheese === 'boolean');
}
assert.ok(patienceAt(0) > patienceAt(BURGER_TIME) && patienceAt(BURGER_TIME) > 20);
assert.ok(nextGuestAt(BURGER_TIME) >= 5);

// 점수 · 코인 · 서버 점검
assert.equal(burgerPoints(0, 0, 1), 10);
assert.equal(burgerPoints(3, 1, 99), BURGER_PTS_MAX);
assert.equal(burgerPrize(-5), 0);
assert.equal(burgerPrize(10000), 30);
assert.ok(burgerScoreOk(200, 15, BURGER_TIME));
assert.ok(!burgerScoreOk(200, 5, BURGER_TIME)); // 손님 다섯에 200점은 안 나온다
assert.ok(!burgerScoreOk(100, 100, BURGER_TIME)); // 2분에 100개는 못 만든다
assert.ok(!burgerScoreOk(1.5, 1, BURGER_TIME) && !burgerScoreOk('9', 1, BURGER_TIME));
console.log('burger ok');
