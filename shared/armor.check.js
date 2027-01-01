// 방어구 자가 점검: node shared/armor.check.js
import assert from 'node:assert/strict';
import { ARMORS, ARMOR_BY_ID, ARMOR_SLOTS, ARMOR_TIERS, armorList, wornList, toggleWear, setTier, armorBonus, betterArmor, iceGrip } from './armor.js';
import { MATS } from './ages.js';
import { RECIPE_BY_ID, cannotMake } from './shop.js';
import { abilitiesOf, statsOf, ELEMENTS, RESIST_MAX } from './world.js';
import { LOOT } from './loot.js';
import { FOREST_MOBS } from './forest.js';
import { SWAMP_MOBS } from './swamp.js';
import { DESERT_MOBS } from './desert.js';
import { MOUNT_MOBS } from './mountain.js';

// 등급마다 세 부위가 하나씩, 재료는 모두 있는 묶음, 속성 이름도 있는 것
for (const t of Object.keys(ARMOR_TIERS)) assert.deepEqual(ARMORS.filter((a) => a.tier === t).map((a) => a.slot).sort(), Object.keys(ARMOR_SLOTS).sort(), `${t} 세 부위`);
for (const a of ARMORS) {
  for (const m of Object.keys(a.cost)) assert.ok(MATS[m], `${a.id} 재료 ${m}`);
  for (const e of Object.keys(a.resist ?? {})) assert.ok(ELEMENTS[e], `${a.id} 속성 ${e}`);
  assert.ok(RECIPE_BY_ID[a.id]?.armor === a.id, `${a.id} 작업대 제작법`);
}
// 높은 등급일수록 부위마다 더 좋다
const order = Object.keys(ARMOR_TIERS);
for (const slot of Object.keys(ARMOR_SLOTS)) {
  const defs = order.map((t) => ARMORS.find((a) => a.tier === t && a.slot === slot).def);
  assert.ok(defs.every((d, i) => i === 0 || d >= defs[i - 1]), `${slot} 방어력이 등급 따라 오름`);
}
for (const [t, v] of Object.entries(ARMOR_TIERS)) for (const e of Object.keys(v.set.resist ?? {})) assert.ok(ELEMENTS[e], `${t} 세트 속성 ${e}`);
// 세트 최대 체력은 등급 따라 오른다 (예전에는 숲이 곰보다 적었다)
const setHp = order.map((t) => ARMORS.filter((a) => a.tier === t).reduce((n, a) => n + (a.hp ?? 0), 0) + (ARMOR_TIERS[t].set.hp ?? 0));
assert.ok(setHp.every((h, i) => i === 0 || h > setHp[i - 1]), `세트 체력이 등급 따라 오름 ${setHp}`);
// 숲·늪·사막 몬스터 재료는 열리는 레벨쯤(+2 까지)에 나오는 몬스터 것이어야 한다 (열려도 한참 뒤에야 만들 수 있으면 안 된다)
const lowest = {};
for (const m of [...FOREST_MOBS, ...SWAMP_MOBS, ...DESERT_MOBS, ...MOUNT_MOBS]) lowest[m.kind] = Math.min(lowest[m.kind] ?? Infinity, m.lv);
for (const a of ARMORS) for (const mat of Object.keys(a.cost)) {
  const l = LOOT.find((x) => x.mat === mat);
  if (!l || lowest[l.mon] === undefined) continue;
  assert.ok(lowest[l.mon] <= ARMOR_TIERS[a.tier].minLv + 2, `${a.id} 재료 ${mat}: ${l.mon} 가 Lv${lowest[l.mon]} 부터라 Lv${ARMOR_TIERS[a.tier].minLv} 에 못 만든다`);
}

// 목록 읽기: 모르는 id·겹친 id 빼기 · 부위마다 하나 · 가진 것만
assert.deepEqual(armorList('woodHelm,nope,woodHelm,bearMail'), ['woodHelm', 'bearMail']);
assert.deepEqual(wornList('woodHelm,fieldHelm'), ['fieldHelm']); // 같은 부위는 뒤에 온 것
assert.deepEqual(wornList('woodMail,woodHelm'), ['woodHelm', 'woodMail']); // 머리·몸·신발 차례
assert.deepEqual(wornList('woodHelm,woodMail', ['woodMail']), ['woodMail']); // 안 가진 것은 못 입는다
// 입기·벗기
assert.deepEqual(toggleWear(['woodHelm'], 'woodHelm'), []);
assert.deepEqual(toggleWear(['woodHelm', 'woodMail'], 'fieldHelm'), ['fieldHelm', 'woodMail']);
// 세트: 같은 등급 세 부위
assert.equal(setTier(['woodHelm', 'woodMail', 'woodShoes']), 'wood');
assert.equal(setTier(['woodHelm', 'woodMail', 'fieldShoes']), '');
assert.equal(setTier(['woodHelm', 'woodMail']), '');
// 효과 합치기 (세트 효과 포함)
const wood = armorBonus(['woodHelm', 'woodMail', 'woodShoes']);
assert.equal(wood.def, 1 + 3 + 1 + ARMOR_TIERS.wood.set.def);
assert.equal(wood.hp, 10 + ARMOR_TIERS.wood.set.hp);
assert.equal(wood.move, 1.02);
const swamp = armorBonus(['swampHelm', 'swampMail', 'swampShoes']);
assert.ok(swamp.def >= 25 && swamp.def <= 30, `늪 세트 방어력 ${swamp.def}`);
assert.ok(Math.abs(swamp.resist.water - 0.11) < 1e-9);
const desert = armorBonus(['desertHelm', 'desertMail', 'desertShoes']);
assert.ok(desert.def >= 34 && desert.def <= 40 && desert.hp === 120, `사막 세트 방어력 ${desert.def} · 체력 ${desert.hp}`);
assert.ok(Math.abs(desert.resist.fire - 0.12) < 1e-9 && Math.abs(desert.resist.ground - 0.12) < 1e-9);
const mount = armorBonus(['mountHelm', 'mountMail', 'mountShoes']);
assert.ok(mount.def === 46 && mount.hp === 140, `설산 세트 방어력 ${mount.def} · 체력 ${mount.hp}`);
assert.ok(Math.abs(mount.resist.ice - 0.13) < 1e-9 && Math.abs(mount.resist.water - 0.13) < 1e-9);
assert.equal(iceGrip(['mountShoes', 'woodHelm']), 0.5); assert.equal(iceGrip([]), 1);
assert.deepEqual(armorBonus([]), { def: 0, hp: 0, move: 1, acc: 0, avoid: 0, resist: {}, set: '' });
// 새로 만든 것을 저절로 입을까
assert.ok(betterArmor([], 'woodHelm'));
assert.ok(betterArmor(['woodHelm'], 'fieldHelm'));
assert.ok(!betterArmor(['fieldHelm'], 'woodHelm'));

// 능력치에 더해진다: 방어력·최대 체력·내성(한도 안)·빠르기
const base = abilitiesOf(statsOf(30, 'mage'), 30, 'mage', [], '');
const worn = abilitiesOf(statsOf(30, 'mage'), 30, 'mage', [], '', swamp);
assert.equal(Math.round((worn.def - base.def) * 10) / 10, swamp.def);
assert.equal(worn.hpMax - base.hpMax, swamp.hp);
assert.ok(worn.resist.water > base.resist.water && worn.resist.water <= RESIST_MAX);
assert.ok(worn.move > base.move);
assert.equal(worn.avoid - base.avoid, swamp.avoid);
// 방어구 없이 부르면 예전과 같다
assert.deepEqual(abilitiesOf(statsOf(10, 'warrior'), 10, 'warrior'), abilitiesOf(statsOf(10, 'warrior'), 10, 'warrior', [], '', armorBonus([])));

// 작업대: 레벨이 모자라면 못 만들고, 이미 가졌으면 못 만든다
const bag = new Map([['oak', 99], ['branch', 99], ['loot_fluff', 99]]);
const ok = { bag, own: [], lv: 3, job: '', smith: 1, shop: 0, money: 0 };
assert.equal(cannotMake(RECIPE_BY_ID.woodHelm, ok), '');
assert.match(cannotMake(RECIPE_BY_ID.woodHelm, { ...ok, lv: 2 }), /Lv3이/);
assert.equal(cannotMake(RECIPE_BY_ID.woodHelm, { ...ok, armors: ['woodHelm'] }), '이미 가지고 있어요');
console.log('armor.check ok');
// 방어구 이름 = 재료 + 그 부위 종류 (투구 · 갑옷 · 장화)
for (const a of ARMORS) assert.ok(a.name.endsWith(` ${ARMOR_SLOTS[a.slot].kind}`), `${a.id}: '${a.name}' 은 ${ARMOR_SLOTS[a.slot].kind} 로 끝나야`);
console.log('방어구 이름: ok');
