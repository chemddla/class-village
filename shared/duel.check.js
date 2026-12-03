// 활쏘기 대결 규칙 점검: node shared/duel.check.js
import assert from 'node:assert';
import { DUEL_SLOT_X, ARENA, COVERS, duelSlot, duelSpawn, duelExit, arenaBlocked, arenaShotBlocked, roundWinner, arenaSight, duelDamage } from './duel.js';
import { raceSlot } from './race.js';
import { isBlocked, toCm } from './world.js';
import { mapKey, roomAt, inRooms } from './house.js';

DUEL_SLOT_X.forEach((x, k) => {
  // 자리마다 따로 보이고, 경주장·집 방과 겹치지 않고, cm 16비트 안
  assert.equal(duelSlot(x, ARENA.z), k);
  assert.equal(raceSlot(x, ARENA.z), -1);
  assert.equal(mapKey(x, ARENA.z, false), `d${k}`);
  assert.ok(!inRooms(x, ARENA.z) && roomAt(x, ARENA.z) === 0);
  for (const [dx, dz] of [[-ARENA.hx, -ARENA.hz], [ARENA.hx, ARENA.hz]]) assert.ok(Math.abs(toCm(x + dx)) < 32767 && Math.abs(toCm(ARENA.z + dz)) < 32767);
  // 시작 자리는 걸을 수 있고, 울타리 밖·포탈 기둥은 막힌다
  for (const team of [0, 1]) for (let i = 0; i < 2; i++) { const s = duelSpawn(k, team, i, 2); assert.ok(!isBlocked(s.x, s.z), `${k} ${team} ${i}`); }
  assert.ok(!isBlocked(x, ARENA.z + 2.5)); // 가운데 바위 앞 빈 곳
  assert.ok(isBlocked(x + ARENA.hx + 0.1, ARENA.z) && isBlocked(x, ARENA.z - ARENA.hz - 0.1));
  // 엄폐물: 걸어서는 못 지나가고, 화살은 엄폐물 높이까지만 막힌다. 시작 자리끼리는 가운데 바위가 가린다
  for (const c of COVERS) {
    assert.ok(isBlocked(x + c.x, ARENA.z + c.z), c.kind);
    assert.ok(arenaShotBlocked(x + c.x, ARENA.z + c.z, c.h - 0.1) && !arenaShotBlocked(x + c.x, ARENA.z + c.z, c.h + 0.1));
    assert.equal(arenaShotBlocked(x + c.x, ARENA.z + c.z, 0.7), c.kind !== 'bush', c.kind); // 조준해 쏜 화살 높이 (약 0.7m): 덤불만 넘어간다
  }
  assert.ok(!arenaShotBlocked(x + 2.5, ARENA.z, 1.4) && arenaShotBlocked(x + ARENA.hx + 0.5, ARENA.z, 0.3));
  // 시야: 시작 자리끼리 마주 보면 가운데 바위가 가린다 (1:1), 옆으로 비껴 서면 보인다
  assert.ok(!arenaSight(x, ARENA.z - 9, x, ARENA.z + 9));
  assert.ok(arenaSight(x + 3, ARENA.z - 9, x + 3, ARENA.z + 9));
  const e = duelExit(k);
  assert.ok(arenaBlocked(e.x, e.z + 0.85, 0.2) && !arenaBlocked(e.x, e.z, 0.2));
  for (let dx = 0; dx <= 3; dx += 0.25) assert.ok(!arenaBlocked(e.x + dx, e.z, 0.3), `포탈 앞 ${dx}m`); // 포탈 앞은 비어 있다
});
// 집 방 자리는 그대로 집 방
assert.ok(inRooms(0, -200));

assert.equal(roundWinner([[0, 50], [1, 0]], false), 0);
assert.equal(roundWinner([[0, 0], [0, 0], [1, 10], [1, 0]], false), 1);
assert.equal(roundWinner([[0, 30], [1, 40]], false), null);
assert.equal(roundWinner([[0, 30], [1, 40]], true), 1);
assert.equal(roundWinner([[0, 40], [1, 40]], true), -1);
assert.equal(roundWinner([[0, 0], [1, 0]], false), -1);
assert.equal(duelDamage(1, false), 34);
assert.equal(duelDamage(0, false), 12);
assert.equal(duelDamage(1, true), 51);
assert.equal(duelDamage(5, false), 34);
console.log('duel ok');
