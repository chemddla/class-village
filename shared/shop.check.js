// 가방 칸·가방 만들기 자가 점검: node shared/shop.check.js
import assert from 'node:assert/strict';
import { RECIPE_BY_ID, BAG_SLOTS, bagSlots, bagRoom, cannotMake, repairRecipe, cannotRepair } from './shop.js';
import { BAG_MAX, weaponAtk } from './world.js';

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
// 애기곰 부산물 쓰임: 곰털 배낭(Lv6·7)
assert.equal(bagSlots(7), BAG_SLOTS + 27);
const bear = { bag: new Map([['loot_bearfur', 99], ['loot_bearclaw', 99], ['hardwood', 99], ['peachwood', 99], ['loot_spring', 99], ['oldwood', 99], ['loot_whisker', 99], ['flint', 99]]), own: ['woodSword'], lv: 20, job: 'warrior', smith: 5, shop: 0, money: 0, bl: 5, up: ['woodSword'] };
assert.equal(cannotMake(RECIPE_BY_ID.bag6, bear), '');
assert.match(cannotMake(RECIPE_BY_ID.bag6, { ...bear, lv: 11 }), /Lv12가/);
assert.match(cannotMake(RECIPE_BY_ID.bag7, bear), /가방 Lv6/);
assert.equal(cannotMake(RECIPE_BY_ID.bag7, { ...bear, bl: 6 }), '');
// 무기 공격력은 더하기: 나무 0 · 돌 +12
assert.equal(weaponAtk('woodSword'), 0);
assert.equal(weaponAtk('woodSword', ['woodSword']), 12);
assert.equal(weaponAtk('axe', ['axe']), 0); // 돌 생활 도구는 공격력이 없다
console.log('shop.check ok');

// 약국 물약: 재료가 모두 있는 묶음 · 약국 레벨로 열림 · 공사 안내에 Lv1~10 하나씩
{
  const { POTIONS, RECIPE_BY_ID: R } = await import('./shop.js');
  const { MATS, BUILDINGS } = await import('./ages.js');
  for (const r of POTIONS) for (const m of Object.keys(r.cost)) assert.ok(MATS[m], `${r.id} 재료 ${m}`);
  assert.deepEqual(POTIONS.map((r) => r.lv), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(BUILDINGS.pharmacy.ages.every((a) => a.opens.length === 5), '약국 Lv 마다 물약 안내');
  const bag = new Map([['peach', 5], [Object.keys((await import('./world.js')).FLOWER_BY_ID)[0], 5]]);
  assert.match(cannotMake(R.potHp1, { bag, own: [], lv: 1, smith: 0 }), /약국이 Lv1이/);
  assert.equal(cannotMake(R.potHp1, { bag, own: [], lv: 1, smith: 1 }), '');
  assert.match(cannotMake(R.potMp1, { bag, own: [], lv: 1, smith: 2 }), /재료가 모자라요/);
}
console.log('shop.check: potions ok');

// 몬스터 부산물: 모두 상점 Lv1부터 팔 수 있고, 보스 것은 3배 · 재료라 '모두 팔기'에서는 빠진다
{
  const { sellPrice, sellAllSkip, cannotSell } = await import('./shop.js');
  const { LOOT } = await import('./loot.js');
  for (const l of LOOT) {
    assert.ok(Number.isInteger(sellPrice(l.id)) && sellPrice(l.id) > 0, `${l.id} 파는 값`);
    assert.equal(cannotSell(l.id, 1), '');
    assert.ok(sellAllSkip(l.id), `${l.id} 모두 팔기에서 빠짐`);
  }
  assert.deepEqual(['loot_fluff', 'loot_squirrel', 'loot_wrap', 'loot_bearclaw', 'loot_goldbeard'].map(sellPrice), [10, 50, 110, 90, 330]);
}
console.log('shop.check: loot ok');

// 고치기: 닳은 비율만큼 (다 닳기 직전이면 만든 재료·값의 반, 조금 닳으면 1개씩). 돌로 바꿨으면 돌 제작법 것. 새것·부서진 것·안 가진 것은 못 고친다
{
  assert.deepEqual(repairRecipe('club', [], 1).cost, { oak: 2, graystone: 1 }); // 3000 중 1 남음: 반에 가깝다
  assert.equal(repairRecipe('club', [], 1).price, 15);
  assert.deepEqual(repairRecipe('club', [], 2999).cost, { oak: 1, graystone: 1 }); // 조금 닳음: 1개씩
  assert.equal(repairRecipe('club', [], 2999).price, 1);
  assert.equal(repairRecipe('club', [], 1500).price, 8); // 반 닳음: 30원의 1/4 올림
  assert.equal(repairRecipe('club', [], 3000), null); // 새것 (몽둥이 내구도 3000)
  assert.equal(repairRecipe('club', [], 0), null);
  assert.equal(repairRecipe('club', [], 1.5), null);
  assert.equal(repairRecipe('axe', ['axe'], 1).name, '돌 도끼');
  assert.equal(repairRecipe('axe', ['axe'], 1).cost.darkstone, 4);
  const bag = new Map([['oak', 2], ['stone', 1]]); // 회색 돌멩이 물건 id 는 'stone'
  assert.equal(cannotRepair('club', 1, { bag, own: ['club'], shop: 1, money: 15 }), '');
  assert.match(cannotRepair('club', 1, { bag, own: ['club'], shop: 1, money: 14 }), /돈이 모자라요/);
  assert.match(cannotRepair('club', 1, { bag, own: [] }), /고칠 수 없어요/);
  assert.match(cannotRepair('club', 1, { bag: new Map(), own: ['club'] }), /재료가 모자라요/);
}
console.log('shop.check: repair ok');
