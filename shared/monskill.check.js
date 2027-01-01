// 숲·늪 몬스터 스킬 표 점검: node shared/monskill.check.js
import assert from 'node:assert/strict';
import { FOREST_MOBS, forestZone } from './forest.js';
import { SWAMP_MOBS, swampZone } from './swamp.js';
import { DESERT_MOBS, DESERT_ZONE_KINDS, desertZone } from './desert.js';
import { MOUNT_MOBS, mountZone } from './mountain.js';
import { MON_SKILLS, SKILL_WARN } from './monskill.js';
import { ELEMENTS, STATUS, PLAYER_STATUS } from './world.js';

const zoneOf = {};
for (const m of FOREST_MOBS) zoneOf[m.kind] = Math.min(zoneOf[m.kind] ?? 9, forestZone(m.x, m.z));
assert.equal(Object.keys(zoneOf).length, 9, '숲 몬스터 9종');
for (const m of SWAMP_MOBS) zoneOf[m.kind] = Math.min(zoneOf[m.kind] ?? 9, swampZone(m.x, m.z));
assert.equal(Object.keys(zoneOf).length, 18, '숲 9종 + 늪 9종');
for (const m of DESERT_MOBS) zoneOf[m.kind] = Math.min(zoneOf[m.kind] ?? 9, desertZone(m.x, m.z));
assert.equal(Object.keys(zoneOf).length, 18 + DESERT_ZONE_KINDS.flatMap((z) => z.kinds).length, '사막 종류까지');
for (const m of MOUNT_MOBS) zoneOf[m.kind] = Math.min(zoneOf[m.kind] ?? 9, mountZone(m.x, m.z)); // 설산 (눈밭 4종부터)
for (const [kind, zi] of Object.entries(zoneOf)) {
  const S = MON_SKILLS[kind];
  assert.ok(S, `${kind} 스킬 있음`);
  assert.ok(S.warn >= SKILL_WARN[zi] && S.warn >= 0.8, `${kind} 예고 ${S.warn}초 (구역 ${zi} 는 ${SKILL_WARN[zi]}초 이상)`);
  assert.ok((S.mul > 0 || (S.mul === 0 && S.guard)) && S.mul <= 1.6, `${kind} 아픔 배수 ${S.mul} (보스보다 약하게)`);
  assert.ok(S.cool >= 7 && S.cool <= 12, `${kind} 쿨 ${S.cool}초`);
  assert.ok(S.name && S.icon, `${kind} 이름`);
  assert.ok(ELEMENTS[S.el], `${kind} 스킬 속성 ${S.el}`);
  for (const [st, p] of Object.entries(S.st ?? {})) assert.ok(PLAYER_STATUS.includes(st) && STATUS[st]?.time > 0 && p > 0 && p <= 1, `${kind} 상태 이상 ${st} (확률 ${p})`);
}
assert.ok(Object.keys(MON_SKILLS).every((k) => k in zoneOf), '숲·늪·사막 몬스터가 아닌 스킬 없음');
console.log('monskill.check: ok');
