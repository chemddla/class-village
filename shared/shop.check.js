// 가방 칸·가방 만들기 자가 점검: node shared/shop.check.js
import assert from 'node:assert/strict';
import { RECIPE_BY_ID, BAG_SLOTS, bagSlots, bagRoom, cannotMake } from './shop.js';
import { BAG_MAX, clawList, upList, upText } from './world.js';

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
// 애기곰 부산물 쓰임: 곰털 배낭(Lv6·7) · 곰발톱 무기
assert.equal(bagSlots(7), BAG_SLOTS + 27);
const bear = { bag: new Map([['loot_bearfur', 99], ['loot_bearclaw', 99], ['oakHard', 99], ['peachwood', 99], ['loot_spring', 99], ['oakOld', 99], ['loot_whisker', 99], ['flint', 99]]), own: ['woodSword'], lv: 20, job: 'warrior', smith: 5, shop: 0, money: 0, bl: 5, up: ['woodSword'], claw: [] };
assert.equal(cannotMake(RECIPE_BY_ID.bag6, bear), '');
assert.match(cannotMake(RECIPE_BY_ID.bag6, { ...bear, lv: 11 }), /Lv12가/);
assert.match(cannotMake(RECIPE_BY_ID.bag7, bear), /가방 Lv6/);
assert.equal(cannotMake(RECIPE_BY_ID.bag7, { ...bear, bl: 6 }), '');
assert.equal(cannotMake(RECIPE_BY_ID.clawSword, bear), '');
assert.match(cannotMake(RECIPE_BY_ID.clawSword, { ...bear, lv: 19 }), /Lv20이/);
assert.match(cannotMake(RECIPE_BY_ID.clawSword, { ...bear, up: [] }), /돌검을 먼저/);
assert.match(cannotMake(RECIPE_BY_ID.clawSword, { ...bear, claw: ['woodSword'] }), /이미/);
assert.match(cannotMake(RECIPE_BY_ID.clawBow, bear), /궁수만/);
// Player.up 글: 돌·곰발톱이 함께 남는다
const upS = upText(['axe', 'woodSword'], ['woodSword']);
assert.equal(upS, 'axe,woodSword,claw_woodSword');
assert.deepEqual(upList(upS), ['axe', 'woodSword']);
assert.deepEqual(clawList(upS), ['woodSword']);
assert.deepEqual(clawList('claw_nope,claw_bow'), ['bow']);
console.log('shop.check ok');
