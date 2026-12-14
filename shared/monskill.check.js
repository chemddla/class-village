// 숲·늪 몬스터 스킬 표 점검: node shared/monskill.check.js
import assert from 'node:assert/strict';
import { FOREST_MOBS, forestZone } from './forest.js';
import { SWAMP_MOBS, swampZone } from './swamp.js';
import { MON_SKILLS, SKILL_WARN } from './monskill.js';
import { ELEMENTS } from './world.js';

const zoneOf = {};
for (const m of FOREST_MOBS) zoneOf[m.kind] = Math.min(zoneOf[m.kind] ?? 9, forestZone(m.x, m.z));
assert.equal(Object.keys(zoneOf).length, 9, '숲 몬스터 9종');
for (const m of SWAMP_MOBS) zoneOf[m.kind] = Math.min(zoneOf[m.kind] ?? 9, swampZone(m.x, m.z));
assert.equal(Object.keys(zoneOf).length, 18, '숲 9종 + 늪 9종');
for (const [kind, zi] of Object.entries(zoneOf)) {
  const S = MON_SKILLS[kind];
  assert.ok(S, `${kind} 스킬 있음`);
  assert.ok(S.warn >= SKILL_WARN[zi] && S.warn >= 0.8, `${kind} 예고 ${S.warn}초 (구역 ${zi} 는 ${SKILL_WARN[zi]}초 이상)`);
  assert.ok((S.mul > 0 || (S.mul === 0 && S.guard)) && S.mul <= 1.6, `${kind} 아픔 배수 ${S.mul} (보스보다 약하게)`);
  assert.ok(S.cool >= 7 && S.cool <= 12, `${kind} 쿨 ${S.cool}초`);
  assert.ok(S.name && S.icon, `${kind} 이름`);
  assert.ok(ELEMENTS[S.el], `${kind} 스킬 속성 ${S.el}`);
}
assert.ok(Object.keys(MON_SKILLS).every((k) => k in zoneOf), '숲·늪 몬스터가 아닌 스킬 없음');
console.log('monskill.check: ok');
