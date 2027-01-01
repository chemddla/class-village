// 마법탑 규칙 점검: node shared/magic.check.js
import assert from 'node:assert/strict';
import { RUNES, MAGIC_OPEN, RESIST_PCT, RESIST_ELS, RESIST_PARTS, MAGE_NO, magicOf, magicText, magicDrop, magicResist, magicCost, magicLabel, weaponEl, weaponMagic, withWeaponUp, bornEl, UP_MAX, UP_ATK, UP_ATK_NEUTRAL, upCap, upCost, cannotUp, runesIn, clearFee, cannotClear, cannotMagic, pickParts, resistPct, runeOfKill, runeOfDungeon, runeOfLife, RUNE_LIFE, LIFE_RUNE } from './magic.js';
import { MON_SKILLS } from './monskill.js';
import { ELEMENTS, MONSTERS, JOB2, WEAPONS } from './world.js';
import { ARMORS, armorBonus } from './armor.js';
import { BUILDINGS, MAX_LEVEL, opensOf } from './ages.js';
import { itemName, sellPrice, sellAllSkip } from './shop.js';

// 룬은 노말까지 모든 속성에 하나씩 · 이름·값
assert.deepEqual(RUNES.map((r) => r.el).sort(), Object.keys(ELEMENTS).sort());
assert.deepEqual(Object.keys(MAGIC_OPEN).sort(), RUNES.map((r) => r.el).sort());
for (const r of RUNES) assert.ok(itemName(r.id) === r.name && sellPrice(r.id) > 0 && sellAllSkip(r.id));
assert.equal(RESIST_PCT.length, MAX_LEVEL);
// 건물 안내 글이 규칙과 맞는지: 속성마다 여는 레벨 줄에 그 이름이 있다 · 내성이 오르는 레벨 줄에 그 %
const opens = opensOf('magetower');
assert.equal(opens.length, MAX_LEVEL);
for (const [el, lv] of Object.entries(MAGIC_OPEN)) assert.ok(opens[lv - 1].includes(ELEMENTS[el].name), `Lv${lv} ${el}`);
RESIST_PCT.forEach((v, i) => { if (i && v !== RESIST_PCT[i - 1]) assert.ok(opens[i].includes(`${v}%`), `Lv${i + 1} 내성`); });
assert.equal(BUILDINGS.magetower.ages.length, 2);

// 저장 글: 모르는 것·잘못된 것은 버린다
const s = 'woodSword:fire,bearMail:water:8,axe:fire,bow:neutral,woodMail:nope:6,woodHelm:fire:77,nope:fire'; // 없는 속성·없는 내성 값·없는 장비
assert.deepEqual(magicOf(s), { woodSword: { el: 'fire', n: 0 }, bearMail: { el: 'water', pct: 8 } });
assert.equal(magicText(magicOf(s)), 'woodSword:fire,bearMail:water:8');
assert.equal(magicDrop('woodSword:fire,bearMail:water:8', 'woodSword'), 'bearMail:water:8');
assert.equal(magicDrop(undefined, 'woodSword'), '');
assert.deepEqual([magicLabel({ el: 'fire' }), magicLabel({ el: 'water', pct: 8 })], ['불 속성', '물 내성 8%']);

// 공격 속성: 든 무기만 · 마법사 2차 직업은 늘 직업 속성
const mg = magicOf('woodSword:fire,staff:water');
assert.deepEqual([weaponEl('', mg, 'woodSword'), weaponEl('', mg, 'club'), weaponEl('knight', mg, 'woodSword')], ['fire', 'neutral', 'fire']);
const mages = Object.keys(JOB2).filter((k) => JOB2[k].base === 'mage');
assert.equal(mages.length, 3);
for (const j of mages) assert.equal(weaponEl(j, mg, 'staff'), JOB2[j].el);

// 내성은 입은 방어구만 더한다
const res = magicResist(magicOf('bearMail:water:8,woodHelm:fire:6,woodSword:fire'));
assert.ok(Math.abs(armorBonus(['bearMail'], {}, res).resist.water - 0.08) < 1e-9 && !armorBonus(['bearMail'], {}, res).resist.fire);

// 부여할 수 없는 까닭
const bag = new Map([['rune_fire', 1], ['rune_dark', 1], ['loot_crayon', 7], ['loot_ink', 4]]);
const base = { own: ['woodSword', 'staff'], armors: ['bearMail'], magic: 1, shop: 1, bag, money: 99999 };
assert.equal(cannotMagic('woodSword', 'fire', base), '');
for (const j2 of mages) { assert.equal(cannotMagic('staff', 'fire', { ...base, j2 }), MAGE_NO); assert.equal(cannotMagic('bearMail', 'water', { ...base, j2, magic: 2 }), '', '마법사 2차도 방어구는 된다'); }
assert.ok(cannotMagic('woodSword', 'dark', base).includes('Lv7'));
assert.ok(cannotMagic('woodSword', 'electric', base).includes('전기 룬'));
assert.ok(cannotMagic('woodSword', 'fire', { ...base, magic: 0 }) && cannotMagic('woodSword', 'fire', { ...base, money: 0 }).includes('돈'));
assert.ok(cannotMagic('bow', 'fire', base) && cannotMagic('axe', 'fire', base) && cannotMagic('woodSword', 'constructor', base), '없는 것·무기 아닌 것·모르는 속성');
assert.equal(cannotMagic('woodSword', 'fire', { ...base, mg: { woodSword: { el: 'fire' } } }), '이미 부여했어요');
assert.equal(cannotMagic('bearMail', 'water', { ...base, magic: 2 }), '');
// 그 속성으로 때리는 몬스터의 부산물이 없는 속성은 내성이 없다 (설산 사냥터가 생겨 지금은 모든 속성에 있다: 얼음·용도 열렸다)
for (const el of Object.keys(MAGIC_OPEN)) assert.equal(cannotMagic('bearMail', el, { ...base, magic: 10 }).includes('아직'), !RESIST_ELS.includes(el), `${el} 내성`);
assert.ok(RESIST_ELS.includes('ice') && RESIST_PARTS.ice.length, '얼음 내성 재료');
assert.equal(cannotMagic('bearMail', 'water', { ...base, magic: 4, mg: { bearMail: { el: 'water', pct: 6 } } }), '이미 부여했어요');
assert.equal(cannotMagic('bearMail', 'water', { ...base, magic: 5, mg: { bearMail: { el: 'water', pct: 6 } } }), '', '탑이 오르면 더 센 내성으로 다시');
assert.equal(resistPct(10), 12);
assert.deepEqual(pickParts(bag, 'water', 10), [['loot_crayon', 7], ['loot_ink', 3]]);
for (const el of RESIST_ELS) assert.ok(RESIST_PARTS[el].length >= 2, el);
assert.ok(RESIST_ELS.includes('light'));
for (const el of Object.keys(MAGIC_OPEN)) assert.equal(RESIST_ELS.includes(el), el === 'neutral' || Object.values(MON_SKILLS).some((s) => s.el === el), `${el}: 그 속성으로 때리는 몬스터가 있어야 내성이 있다`);
for (const a of ARMORS) assert.ok(magicCost(a.id, 'fire').parts > 0 && magicCost(a.id, 'fire').price >= 100);
for (const w of WEAPONS) assert.ok(magicCost(w, 'fire', 10).price * 2 >= magicCost(w, 'fire', 1).price && magicCost(w, 'fire').rune === 'rune_fire');

// 마법사 2차 무기: 처음부터 그 속성 · 다른 속성은 저장에서도 버린다
assert.deepEqual([bornEl('flameStaff'), bornEl('frostBook'), bornEl('stormBand'), bornEl('greatSword')], ['fire', 'ice', 'electric', null]);
assert.deepEqual(weaponMagic({}, 'flameStaff'), { el: 'fire', n: 0 });
assert.deepEqual(magicOf('flameStaff:water:3,frostBook:ice:2'), { frostBook: { el: 'ice', n: 2 } });
assert.equal(cannotMagic('flameStaff', 'water', { ...base, own: ['flameStaff'], magic: 10 }), MAGE_NO);
// 속성 강화: 단계마다 룬이 늘고, 탑 레벨이 한도 · 든 무기만 속성 공격력이 오른다
assert.equal(magicText(magicOf('woodSword:fire:9')), `woodSword:fire:${UP_MAX}`);
assert.deepEqual([1, 2, 3, 5, 7, 9, 10].map(upCap), [1, 1, 2, 3, 4, 5, 5]);
for (let n = 1; n < UP_MAX; n++) assert.ok(upCost('woodSword', 'fire', n).runes > upCost('woodSword', 'fire', n - 1).runes && upCost('woodSword', 'fire', n).price > upCost('woodSword', 'fire', n - 1).price);
for (let lv = 1; lv <= MAX_LEVEL; lv++) if (upCap(lv) > upCap(lv - 1)) assert.ok(opens[lv - 1].includes(`+${upCap(lv)}까지`), `Lv${lv} 속성 강화`);
const up = magicOf('woodSword:fire:2');
assert.ok(Math.abs(withWeaponUp({ fire: 0.1, water: 0.1 }, up, 'woodSword').fire - 0.1 - 2 * UP_ATK) < 1e-9);
assert.equal(withWeaponUp({ fire: 0.1 }, up, 'club').fire, 0.1);
assert.equal(withWeaponUp({ fire: 0.99 }, up, 'woodSword').fire, 1);
const many = new Map([['rune_fire', 2]]), ub = { ...base, bag: many, mg: magicOf('woodSword:fire') };
assert.equal(cannotUp('woodSword', ub), '');
assert.ok(cannotUp('staff', ub).includes('노말 룬') && cannotUp('woodSword', { ...ub, mg: up }).includes('Lv5'));
assert.ok(cannotUp('woodSword', { ...ub, mg: up, magic: 9 }).includes('모자라요'), '3개가 드는데 2개');
assert.equal(cannotUp('flameStaff', { ...ub, own: ['flameStaff'], j2: 'flame' }), '', '마법사 2차 무기도 강화는 된다');
// 해제: 쓴 룬을 모두 돌려받고 돈을 낸다 · 처음부터 붙은 속성은 강화 몫만
assert.deepEqual([runesIn('woodSword', { el: 'fire', n: 0 }), runesIn('woodSword', { el: 'fire', n: 5 }), runesIn('flameStaff', { el: 'fire', n: 0 }), runesIn('flameStaff', { el: 'fire', n: 2 })], [1, 16, 0, 3]);
assert.ok(clearFee(3) > clearFee(0) && clearFee(0) > 0);
assert.equal(cannotClear('woodSword', ub), '');
assert.ok(cannotClear('staff', ub) && cannotClear('flameStaff', { ...ub, own: ['flameStaff'] }) && cannotClear('woodSword', { ...ub, money: 10 }).includes('돈'));
assert.ok(cannotClear('woodSword', { ...ub, bag: new Map([['rune_fire', 255]]) }).includes('자리'));
assert.equal(cannotMagic('woodSword', 'electric', { ...base, bag: new Map([['rune_electric', 1]]), mg: up }), '지금 속성을 먼저 해제해요');

// 노말 속성: 모든 무기에 처음부터 · 부여 없이 노말 룬으로 강화 · 강화를 풀면 쓴 룬만 · 내성은 절반
assert.deepEqual([weaponMagic({}, 'bow'), weaponMagic({}, 'axe')], [{ el: 'neutral', n: 0 }, null]);
const nb = { ...base, bag: new Map([['rune_neutral', 2]]) }, nm = magicOf('woodSword:neutral:2,bearMail:neutral:4,woodMail:neutral:12');
assert.equal(magicText(nm), 'woodSword:neutral:2,bearMail:neutral:4', '노말 내성은 절반 값만');
assert.ok(cannotMagic('woodSword', 'neutral', nb).includes('처음부터') && cannotUp('woodSword', nb) === '');
assert.ok(cannotMagic('woodSword', 'fire', { ...base, mg: nm }).includes('노말 속성 강화'));
assert.deepEqual([runesIn('woodSword', { el: 'neutral', n: 0 }), runesIn('woodSword', nm.woodSword)], [0, 3]);
assert.ok(cannotClear('woodSword', nb) && cannotClear('woodSword', { ...nb, mg: nm }) === '');
assert.ok(Math.abs(withWeaponUp({ neutral: 0 }, nm, 'woodSword').neutral - 2 * UP_ATK_NEUTRAL) < 1e-9 && UP_ATK_NEUTRAL > UP_ATK && weaponEl('', nm, 'woodSword') === 'neutral');
assert.deepEqual([resistPct(1, 'neutral'), resistPct(10, 'neutral')], [3, 6]);
assert.ok(Math.abs(armorBonus(['bearMail'], {}, magicResist(nm)).resist.neutral - 0.04) < 1e-9);

// 룬: 몬스터 속성 룬 (이중 속성이면 둘을 따로) · 어둠은 더 드물게 · 아주 낮은 확률
assert.equal(runeOfKill('nalgae', false, () => 0), 'rune_grass');
assert.equal(runeOfKill('gugu', false, () => 0), 'rune_neutral');
const rolls = (...v) => () => v.shift(); // 차례로 나오는 주사위
assert.deepEqual([runeOfKill('bueong', false, () => 0), runeOfKill('bueong', false, rolls(0.5, 0.0005)), runeOfKill('bueong', false, rolls(0.5, 0.001))], ['rune_neutral', 'rune_dark', null]);
assert.equal(runeOfKill('bandi', false, rolls(0.5, 0.001)), 'rune_light');
assert.equal(runeOfKill('nalgae', false, () => 0.01), null);
assert.equal(runeOfKill('nope', false, () => 0), null);
for (const k in MONSTERS) assert.ok(runeOfKill(k, true, () => 0), k);
for (const k of Object.keys(RUNE_LIFE)) { assert.ok(LIFE_RUNE[k] && RUNE_LIFE[k] <= 0.02 && runeOfLife(k, () => 0)); assert.equal(runeOfLife(k, () => 0.5), null); }
assert.equal(runeOfLife('grab', () => 0), null);
assert.ok(runeOfDungeon(0, () => 0) && runeOfDungeon(-1, () => 0) === null && runeOfDungeon(3, () => 0.5) === null);
let n = 0;
for (let i = 0; i < 2e5; i++) if (runeOfKill('nalgae')) n++;
assert.ok(n > 280 && n < 530, `사냥 룬 ${n}/20만`);
console.log('magic.check: 통과');
