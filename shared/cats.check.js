// 고양이 레벨·2차 무기 (shared/cats.js)
import assert from 'node:assert/strict';
import { CATS, catLevel, catDmg, catWeapon } from './cats.js';
import { TOOLS } from './world.js';

assert.equal(catLevel(0), 1, '회관 전에도 Lv1');
assert.equal(catLevel(10), 40, '회관 Lv10 → 고양이 Lv40');
assert.equal(catDmg(1), 6, '낮은 레벨도 피해 6');
assert.equal(catWeapon(CATS[0], catLevel(7)), 'club', 'Lv28 은 아직 1차');
assert.equal(catWeapon(CATS[0], catLevel(8)), 'greatSword', 'Lv32 는 2차');
for (const c of CATS) assert.ok(TOOLS.includes(c.job2), `${c.name} 2차 무기가 도구 목록에`);
console.log('cats ok');
