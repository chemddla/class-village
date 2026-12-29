// 장애물 달리기 규칙 점검: node shared/race.check.js
import assert from 'node:assert';
import { doorsOf, groundAt, respawnZ, inWater, TILES, tilesOf, tileAt, tileCenter, raceBlocked, RACE_START, racePrize, RACE_SLOTS, slotOff, raceSlot, localX, SLOT_X, RACE, BLOCKS, layoutOf, courseOf, setCourse, blockAt, ropeAt, SPIN, TOP, topAt, MOLE } from './race.js';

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
assert.ok(!raceBlocked(RACE_START.x + slotOff(0), RACE_START.z, 0.35), '출발 자리는 비어 있음');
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
// 구간 배치: 판마다 섞이고, 겹치지 않고, 출발 문과 결승선 사이에 들어간다
const orders = new Set();
const seen = new Set();
for (let seed = 0; seed < 300; seed++) {
  const L = layoutOf(seed);
  orders.add(L.map((b) => b.id).join());
  L.forEach((b) => seen.add(b.id));
  assert.ok(L.length >= 12, `seed ${seed}: 구간 ${L.length}개`);
  assert.ok(L[0].z0 >= RACE.gate + 2 && L.at(-1).z1 <= RACE.finish - 2, `seed ${seed}: 길 밖`);
  for (let i = 1; i < L.length; i++) assert.ok(L[i].z0 - L[i - 1].z1 >= 2, `seed ${seed}: 구간 사이 빈 바닥`);
  assert.strictEqual(new Set(L.map((b) => b.id)).size, L.length, '같은 구간 두 번');
  // 다시 서는 자리 (구간마다 바로 앞): 물 밖, 막힌 곳 아님, 맨바닥
  const C = courseOf(seed);
  setCourse(0, seed);
  for (const b of L) {
    const z = respawnZ(C, (b.z0 + b.z1) / 2);
    assert.ok(z === b.z0 - 1 && !inWater(C, z) && !raceBlocked(RACE.x + slotOff(0), z, 0.35) && groundAt(C, RACE.x, z, 0) === 0, `seed ${seed}: ${b.id} 다시 서는 자리`);
  }
  if (C.tiles) for (let i = 0; i < TILES.cols * TILES.rows; i++) assert.strictEqual(tileAt(C, tileCenter(C, i).x, tileCenter(C, i).z), i);
  // 물 구간 밖은 어디든 맨바닥 · 물 구간 가운데 빈 곳은 물
  for (let z = RACE.gate + 0.5; z < RACE.finish; z += 0.5) if (!inWater(C, z)) assert.strictEqual(groundAt(C, RACE.x + 5.9, z, 0), 0);
  const see = C.seesaws[0];
  if (see) assert.strictEqual(groundAt(C, RACE.x, see.z + 2.3, 0), null, '시소 사이 틈은 물');
  assert.ok(!blockAt(C, RACE.gate - 1) && !blockAt(C, RACE.finish + 1));
}
// 난간에 붙거나 구멍 사이로 곧장 달려도 그냥 지나갈 수 있는 줄이 없다 (몸 반지름 0.35)
const has = (id) => { for (let s = 0; ; s++) if (layoutOf(s).some((b) => b.id === id)) return courseOf(s); };
const T = Array.from({ length: 4000 }, (_, i) => i * 0.02);
const [ropes, disc, tops, moles] = ['ropes', 'disc', 'tops', 'moles'].map(has);
for (let dx = -5.65; dx <= 5.65; dx += 0.05) {
  const x = RACE.x + dx;
  for (const rp of ropes.ropes) assert.ok(T.some((t) => { const r = ropeAt(rp, x, t); return r.y < 0.8 && Math.abs(r.z - rp.z) < 0.45; }), `줄넘기 x ${dx}`);
  assert.ok(T.some((t) => [0, 1, 2, 3].some((k) => Math.abs(topAt(tops, k, t).x - x) < TOP.r + 0.35)), `팽이 x ${dx}`);
  assert.ok(moles.moles.some((m) => Math.abs(m.x - x) < MOLE.r + 0.35), `두더지 x ${dx}`);
}
assert.ok(SPIN.arm1 + 0.35 > 5.65 && disc.sweepers.find((s) => s.kind === 'disc').len + 0.35 > 5.65, '원판 막대·담장이 난간까지 닿는다');
assert.ok(orders.size > 290, '판마다 순서가 다르다');
assert.strictEqual(seen.size, Object.keys(BLOCKS).length, '모든 구간이 나온다');
setCourse(0, 1);
console.log('race.check: ok');
