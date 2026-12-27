// 눈사람 규칙 자가 점검: node shared/snow.check.js
import assert from 'node:assert/strict';
import { SNOW, snowStep, snowGround, lyingSpot, rollBall, snowGift, SNOW_GOODS, SNOW_MILESTONE } from './snow.js';
import { CLOTH_BY_ID, clothesStock, wearLook } from './clothes.js';
import { HOUSE_ITEMS, cannotCraft } from './house.js';
import { cleanLook, SPAWN } from './world.js';

// 땅의 눈: 1분에 다 쌓이고 1분 반에 다 녹는다
let g = 0;
for (let t = 0; t < 30; t++) g = snowStep(g, 'snow', 1);
assert.ok(Math.abs(g - 0.5) < 1e-9);
for (let t = 0; t < 60; t++) g = snowStep(g, 'snow', 1);
assert.equal(g, 1);
for (let t = 0; t < 90; t++) g = snowStep(g, 'clear', 1);
assert.ok(g < 1e-9);
// 눈덩이: 몸통은 몇 미터 굴려야, 끝은 SNOW.max
assert.equal(rollBall(SNOW.start, 0), SNOW.start);
assert.ok(rollBall(SNOW.start, 6) < SNOW.body && rollBall(SNOW.start, 8) >= SNOW.body); // 몸통은 8m 쯤 굴려야
assert.equal(rollBall(100, 100), SNOW.max);
assert.ok(SNOW.max <= 255 && SNOW.head < SNOW.body);
// 광장은 되고 집 안은 안 된다
assert.ok(snowGround(SPAWN.x, SPAWN.z));
assert.ok(!snowGround(0, -200));

// 눈덩이 자리: 늘 찾고, 광장에서 멀지 않다
for (let i = 0; i < 300; i++) { const at = lyingSpot(); assert.ok(at && snowGround(...at) && Math.hypot(at[0], at[1] - 3) < SNOW.near + 12, String(at)); }
// 두 번째 눈덩이는 첫 눈덩이 곁에
let beside = 0;
for (let i = 0; i < 300; i++) { const a = lyingSpot(); const b = lyingSpot(Math.random, a); assert.ok(b && snowGround(...b), String(b)); if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= SNOW.pair[1] + 0.01) beside++; }
assert.ok(beside >= 290, `곁에 놓인 것 ${beside} / 300`); // 곁에 빈자리가 없으면 드물게 다른 곳에 놓는다 (lyingSpot)
// 굿즈: 옷은 shared/clothes.js, 가구는 shared/house.js 에 있고, 가게·공방에서는 못 산다/못 만든다
for (const c of SNOW_GOODS) {
  if (c.kind === 'cloth') { assert.ok(CLOTH_BY_ID[c.id]?.gift, c.id); assert.equal(JSON.parse(cleanLook(wearLook({}, 'top', CLOTH_BY_ID[c.id]))).print, 'snowman'); }
  else { assert.ok(HOUSE_ITEMS[c.id]?.def.gift, c.id); assert.match(cannotCraft(c.id, 1, { bag: new Map(), lv: 5 }), /만들 수 없는/); }
}
for (let d = 0; d < 200; d++) assert.ok(clothesStock(d).every((id) => !CLOTH_BY_ID[id].gift));
// 선물: 1·3·5 번째는 정해진 것, 가진 옷은 다시 안 나온다
for (const [n, id] of Object.entries(SNOW_MILESTONE)) assert.equal(snowGift(Number(n), []), id);
assert.notEqual(snowGift(3, ['snowhood']), 'snowhood');
for (let i = 0; i < 200; i++) assert.ok(!['snowtee', 'snowhood', 'snowst'].includes(snowGift(2, ['snowtee', 'snowhood', 'snowst'])));
const seen = new Set();
for (let i = 0; i < 500; i++) seen.add(snowGift(7, []));
assert.equal(seen.size, SNOW_GOODS.length);
console.log('snow ok');
