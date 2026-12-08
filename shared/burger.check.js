// 햄버거 가게 규칙 점검: node shared/burger.check.js
import assert from 'node:assert';
import {
  grade, judge, makeOrder, burgerPoints, BURGER_PTS_MAX, burgerPrize, burgerScoreOk, BURGER_TIME, COOK, DONE, STATIONS,
  patienceAt, nextGuestAt, LEVELS, levelItems, levelStations, orderExtras, levelNo,
} from './burger.js';

// 굽기 칸
assert.equal(grade(0.2), 'raw');
assert.equal(grade(0.5), 'good');
assert.equal(grade(0.7), 'perfect');
assert.equal(grade(0.95), 'burnt');
assert.ok(DONE.raw < DONE.perfect[0] && DONE.perfect[1] < DONE.burnt);
for (const [k, c] of Object.entries(COOK)) {
  assert.ok((DONE.perfect[1] - DONE.perfect[0]) * c.sec >= 0.8, `${k}: 딱 좋음 칸이 너무 짧다`);
  assert.ok(STATIONS[c.st], k);
}

// 철판 것은 버터를 바르고 구운 것 (butter), 튀김·음료는 버터 없음
const m = (kind, d = 0.7) => ({ kind, d, butter: STATIONS[COOK[kind].st].butter === true });
const order = { patty: ['beef', 'chicken'], bacon: 1, veg: ['lettuce'], sauce: ['ketchup'], cheese: true, drink: 'cola', sides: ['fries'], togo: false, note: '' };
const good = { top: m('top'), bot: m('bot', 0.5), patty: [m('chicken'), m('beef')], bacon: [m('bacon')], drink: m('cola'), sides: [m('fries')], veg: ['lettuce'], sauce: ['ketchup'], cheese: true, pack: 'here' };
const j = judge(order, good);
assert.ok(j.ok, j.why.join());
assert.equal(j.perfect, 6);
// 틀린 것들
const wrong = (b, word) => { const r = judge(order, { ...good, ...b }); assert.ok(!r.ok && r.why.some((w) => w.includes(word)), `${word}: ${r.why}`); };
wrong({ top: null }, '번 위가 없어요');
wrong({ bot: null }, '번 아래가 없어요');
wrong({ top: { kind: 'top', d: 0.7, butter: false } }, '번 위를 버터 없이');
wrong({ patty: [m('beef'), { kind: 'beef', d: 0.7, butter: false }] }, '소고기 패티를 버터 없이');
wrong({ bot: m('bot', 0.2) }, '번 아래가 덜 익');
wrong({ patty: [m('beef')] }, '패티는 2장');
wrong({ patty: [m('beef'), m('shrimp')] }, '소고기 패티 · 치킨 패티를 시켰어요');
wrong({ patty: [m('beef'), m('chicken', 0.99)] }, '치킨 패티가 탔어요');
wrong({ bacon: [] }, '베이컨은 1장');
wrong({ drink: null }, '콜라가 없어요');
wrong({ drink: m('milk') }, '콜라를 시켰어요');
wrong({ drink: m('cola', 0.2) }, '콜라가 덜 찼어요');
wrong({ drink: m('cola', 0.99) }, '콜라가 넘쳤어요');
wrong({ sides: [] }, '감자튀김이 없어요');
wrong({ sides: [m('fries'), m('icecream')] }, '아이스크림은 안 시켰어요');
wrong({ sides: [m('fries'), m('fries')] }, '감자튀김은 1개예요');
wrong({ veg: ['lettuce', 'onion'] }, '양파는 빼');
wrong({ veg: [] }, '양상추가 없어요');
wrong({ cheese: false }, '치즈가 없어요');
wrong({ veg: ['lettuce', 'pickle'] }, '피클은 빼');
wrong({ sauce: [] }, '케첩이 없어요');
wrong({ sauce: ['ketchup', 'mayo'] }, '마요네즈는 빼');
wrong({ pack: 'togo' }, '여기서 먹고 갈 거예요');
assert.ok(judge({ ...order, togo: true }, good).why.includes('포장해 달랬어요'));
assert.ok(judge({ ...order, drink: null }, good).why.includes('음료는 안 시켰어요'));

// 레벨: 주문은 그 레벨 재료로만 · 늘 만들 수 있는 것
LEVELS.forEach((L, i) => {
  const lv = i + 1;
  const items = new Set(levelItems(lv));
  assert.ok(levelStations(lv).includes('grill'));
  let extra = 0;
  for (let n = 0; n < 500; n++) {
    const o = makeOrder(lv, Math.random, Math.random() * BURGER_TIME);
    for (const k of [...o.patty, o.drink, ...o.sides].filter(Boolean)) assert.ok(items.has(k), `Lv${lv}: ${k}`);
    assert.ok(o.patty.length >= 1 && o.patty.length <= 2 && [0, 1, 2].includes(o.bacon) && o.sides.length <= 2);
    for (const v of o.veg) assert.ok(L.vegs.includes(v));
    extra = Math.max(extra, orderExtras(o));
  }
  if (lv === 1) assert.equal(extra, 0);
  if (lv === 5) assert.ok(extra >= 3);
});
assert.deepEqual(levelStations(1), ['grill']);
assert.deepEqual(levelStations(2), ['grill', 'fry', 'drink']);
assert.equal(levelNo('9'), 5);
assert.equal(levelNo(undefined), 1);
assert.ok(patienceAt(0) > patienceAt(BURGER_TIME) && patienceAt(BURGER_TIME) > 20);
assert.ok(patienceAt(0, 2) > patienceAt(0));
assert.ok(nextGuestAt(BURGER_TIME) >= 5);

// 점수 · 코인 · 서버 점검
assert.equal(burgerPoints(0, 0, 1), 10);
assert.equal(burgerPoints(9, 1, 99, 4), BURGER_PTS_MAX);
assert.equal(burgerPrize(-5), 0);
assert.equal(burgerPrize(10000, 1), 30);
assert.equal(burgerPrize(10000, 5), 90);
assert.equal(burgerPrize(100, 1), 20);
assert.equal(burgerPrize(100, 2), 30); // 같은 점수면 높은 레벨이 더
assert.equal(burgerPrize(100, 5), 60);
assert.ok(burgerScoreOk(200, 15, BURGER_TIME));
assert.ok(!burgerScoreOk(300, 5, BURGER_TIME)); // 손님 다섯에 300점은 안 나온다
assert.ok(!burgerScoreOk(100, 100, BURGER_TIME)); // 3분에 100명은 못 만든다
assert.ok(!burgerScoreOk(1.5, 1, BURGER_TIME) && !burgerScoreOk('9', 1, BURGER_TIME));
console.log('burger ok');
