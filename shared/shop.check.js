// 가방 칸·가방 만들기 자가 점검: node shared/shop.check.js
import assert from 'node:assert/strict';
import { RECIPE_BY_ID, BAG_SLOTS, bagSlots, bagRoom, cannotMake } from './shop.js';
import { BAG_MAX } from './world.js';

assert.equal(bagSlots(0), BAG_SLOTS);
assert.equal(bagSlots(1), BAG_SLOTS + 3);
assert.equal(bagSlots(5), BAG_SLOTS + 17);
const full = new Map(Array.from({ length: BAG_SLOTS }, (_, i) => [`x${i}`, 1]));
assert.equal(bagRoom(full, 'new', 0), 0); // 칸이 다 차면 새 종류는 못 넣는다
assert.equal(bagRoom(full, 'x0', 0), BAG_MAX - 1); // 이미 있는 종류는 넣는다
assert.equal(bagRoom(full, 'new', 1), BAG_MAX); // 가방 Lv1 이면 칸이 는다
const ok = { bag: new Map([['oak', 99], ['loot_fluff', 99]]), own: [], lv: 1, job: '', smith: 5, shop: 0, money: 0 };
assert.equal(cannotMake(RECIPE_BY_ID.bag1, ok), '');
assert.equal(cannotMake(RECIPE_BY_ID.bag1, { ...ok, bl: 1 }), '이미 가지고 있어요');
assert.match(cannotMake(RECIPE_BY_ID.bag3, { ...ok, bl: 1 }), /가방 Lv2/); // 한 Lv 씩 차례로
assert.match(cannotMake(RECIPE_BY_ID.bag2, { ...ok, bl: 1 }), /레벨/); // 학생 Lv3 이 되어야
assert.match(cannotMake(RECIPE_BY_ID.bag1, { ...ok, smith: 0 }), /작업장/);
console.log('shop.check ok');
