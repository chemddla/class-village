// 제련소 강화 자가 점검: node shared/forge.check.js
import assert from 'node:assert/strict';
import { ENH_MAX, ENH_RATE, ENH_BREAK, ENH_DROP, enhCap, enhOf, enhText, enhAtk, enhCost, cannotEnhance, enhRoll, enhName } from './forge.js';
import { armorBonus, ARMOR_BY_ID } from './armor.js';
import { LACK } from './shop.js';

// 확률은 오를수록 내려가고, 부서짐은 ENH_DROP 부터만
for (let n = 1; n < ENH_MAX; n++) assert.ok(ENH_RATE[n] < ENH_RATE[n - 1], `확률 ${n}`);
assert.ok(ENH_BREAK.every((b, n) => (n < ENH_DROP ? b === 0 : b > 0 && b <= 0.1)), '부서짐은 +5 부터 낮게');

// 저장 글 ↔ 표 (모르는 id·범위 밖은 버림)
assert.deepEqual(enhOf('woodSword:3,bearMail:5,nope:2,bow:11,club:0'), { woodSword: 3, bearMail: 5 });
assert.equal(enhText({ woodSword: 3, bearMail: 5 }), 'woodSword:3,bearMail:5');
assert.deepEqual(enhOf(enhText({ club: 10 })), { club: 10 });

// 무기 공격력: 나무 +1 · 곰 +2 · 0 이면 0
assert.equal(enhAtk('woodSword', [], 3), 3);
assert.equal(enhAtk('woodSword', ['woodSword'], 3), 6);
assert.equal(enhAtk('axe', [], 3), 0, '생활 도구는 강화 몫 없음');
assert.equal(enhName('woodSword', ['woodSword']), '곰발톱 한손검');
assert.equal(enhName('woodSword'), '나무 한손검');
assert.equal(enhName('bearMail'), '곰털 갑옷');

// 방어구: 몸 갑옷 +5 = 방어력 50% · 체력 5%×5
const mail = ARMOR_BY_ID.swampMail; // def 12 · hp 70
const b0 = armorBonus(['swampMail']);
const b5 = armorBonus(['swampMail'], { swampMail: 5 });
assert.equal(Math.round((b5.def - b0.def) * 10) / 10, Math.round(mail.def * 0.5 * 10) / 10);
assert.equal(b5.hp - b0.hp, Math.ceil(mail.hp * 0.05) * 5);
assert.equal(armorBonus(['woodHelm'], { woodHelm: 2 }).def - armorBonus(['woodHelm']).def, 1, '작은 방어구도 한 단계에 0.5');

// 값: 오를수록 비싸고, +5 부터 금광석
assert.ok(enhCost('woodSword', 9).price > enhCost('woodSword', 0).price);
assert.equal(enhCost('woodSword', 0).price, 50, '나무 한손검(150 C) +0 → +1');
for (let n = 1; n < ENH_MAX; n++) assert.ok(enhCost('woodSword', n).price >= enhCost('woodSword', n - 1).price * 1.6, `단계마다 크게 오른다 ${n}`);
assert.equal(enhCost('woodSword', 9, ['woodSword']).price, 14240, '곰 무기 +9 → +10');
assert.equal(enhCost('woodSword', 4).cost.goldore, undefined);
assert.equal(enhCost('woodSword', 5).cost.goldore, 1);

// 할 수 없는 까닭
const bag = new Map([['ironore', 20], ['goldore', 10]]);
const ok = { own: ['woodSword'], armors: [], up: [], en: {}, forge: 5, shop: 1, bag, money: 99999 };
assert.equal(cannotEnhance('woodSword', ok), '');
assert.match(cannotEnhance('bow', ok), /강화할 수 없어요/, '가진 것만');
assert.match(cannotEnhance('woodSword', { ...ok, forge: 1, en: { woodSword: 2 } }), /제련소가 Lv2가/);
assert.match(cannotEnhance('woodSword', { ...ok, en: { woodSword: 10 } }), /끝/);
assert.equal(cannotEnhance('woodSword', { ...ok, bag: new Map() }), LACK);
assert.match(cannotEnhance('woodSword', { ...ok, money: 0 }), /돈이 모자라요/);
assert.equal(enhCap(0), 0);
assert.equal(enhCap(7), 10);

// 굴리기: +4 실패는 그대로, +5 실패는 내려가거나 부서짐
const seq = (...v) => () => v.shift();
assert.equal(enhRoll(0, seq(0.5)), 'up');
assert.equal(enhRoll(4, seq(0.99)), 'keep');
assert.equal(enhRoll(5, seq(0.99, 0.5)), 'down');
assert.equal(enhRoll(9, seq(0.99, 0.01)), 'break');
console.log('forge.check: 통과');
