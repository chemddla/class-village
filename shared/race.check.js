// 장애물 달리기 규칙 점검: node shared/race.check.js
import assert from 'node:assert';
import { doorsOf, groundAt, respawnZ, RESPAWN_Z, inWater, TILES, tilesOf, tileAt, tileCenter, raceBlocked, RACE_START, RACE_RESPAWN, racePrize, RACE_SLOTS, slotOff, raceSlot, localX, SLOT_X, RACE } from './race.js';

// 꽝 발판: 어느 판이든 앞줄에서 끝줄까지 진짜 발판만 밟고 갈 수 있다 (옆 칸·앞 칸으로만 걷는다)
for (let seed = 0; seed < 2000; seed++) {
  const real = tilesOf(seed);
  let reach = new Set([0, 1, 2].filter((c) => real[c]));
  for (let r = 0; r < TILES.rows; r++) {
    // 같은 줄에서 옆으로 번지기
    for (let k = 0; k < TILES.cols; k++) for (const c of [...reach]) for (const n of [c - 1, c + 1]) if (n >= 0 && n < TILES.cols && real[r * TILES.cols + n]) reach.add(n);
    assert.ok(reach.size, `seed ${seed}: ${r}번째 줄에서 막힘`);
    if (r + 1 < TILES.rows) reach = new Set([...reach].filter((c) => real[(r + 1) * TILES.cols + c]));
  }
}
for (let i = 0; i < TILES.cols * TILES.rows; i++) assert.strictEqual(tileAt(tileCenter(i).x, tileCenter(i).z), i);
assert.ok(!raceBlocked(RACE_START.x + slotOff(0), RACE_START.z, 0.35) && !raceBlocked(RACE_RESPAWN.x + slotOff(0), RACE_RESPAWN.z, 0.35), '출발·다시 서는 자리는 비어 있음');
assert.deepStrictEqual([0, 1, 2, 3].map((k) => racePrize(k, 4)), [30, 20, 10, 5]);
assert.strictEqual(racePrize(0, 1), 5, '혼자 달리면 완주 상만');
// 방 자리: 자리마다 같은 모양, 서로 안 겹친다
for (let k = 0; k < RACE_SLOTS; k++) {
  const x = RACE_START.x + slotOff(k);
  assert.strictEqual(raceSlot(x, RACE_START.z), k);
  assert.strictEqual(localX(x), RACE_START.x);
  assert.ok(!raceBlocked(x, RACE_START.z, 0.35), `자리 ${k} 출발 자리`);
}
// 서버 위치는 cm 16비트 정수 (±327.67m): 경주장 어디든 그 안이어야 한다. 섬(바닷가 약 135m)과도 안 겹친다
for (const x of SLOT_X) assert.ok(Math.abs(x) + 25 < 327 && Math.abs(x) - 25 > 135, `자리 x ${x}`);
assert.ok(RACE.z1 + 20 < 134 && RACE.z0 - 20 > -170, '들판(z 134~)·집 안(z -170 아래)과 안 겹침');
assert.strictEqual(raceSlot(0, 0), -1, '마을은 경주장이 아님');
// 종이 문: 판마다 진짜는 꼭 둘
for (let seed = 0; seed < 500; seed++) { const d = doorsOf(seed); assert.ok(d.length === 10 && d.slice(0, 5).filter(Boolean).length === 2 && d.slice(5).filter(Boolean).length === 2); }
// 다시 서는 자리는 물 밖, 막힌 곳 아님 · 물에 빠지면 그 구간 앞에서
for (const z of RESPAWN_Z) assert.ok(!inWater(z) && !raceBlocked(RACE.x + slotOff(0), z, 0.35) && groundAt(RACE.x, z, 0) === 0, `다시 서는 자리 ${z}`);
assert.strictEqual(respawnZ(5), -1.5);
assert.strictEqual(respawnZ(40), 28.5);
assert.strictEqual(respawnZ(65), 57.5);
// 시소 사이 틈은 물
assert.strictEqual(groundAt(RACE.x, 4.25, 0), null);
console.log('race.check: ok');
