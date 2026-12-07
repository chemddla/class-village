// 활쏘기 대결 규칙 점검: node shared/duel.check.js
import assert from 'node:assert';
import { DUEL_SLOT_X, DUEL_TEAM_MAX, ARENA, COVERS, duelSlot, duelSpawn, arenaBlocked, arenaShotBlocked, roundWinner, duelDamage, tdmWinner, duelTeamOk, CLIMB, CLIMB_KINDS, CLIMB_STEP, climbHeight } from './duel.js';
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
  for (const team of [0, 1]) for (let n = 1; n <= DUEL_TEAM_MAX; n++) for (let i = 0; i < n; i++) { const s = duelSpawn(k, team, i, n); assert.ok(!isBlocked(s.x, s.z), `${k} ${team} ${i}`); }
  assert.ok(!isBlocked(x, ARENA.z + 6)); // 가운데 바위 더미 앞 빈 곳
  assert.ok(isBlocked(x + ARENA.hx + 0.1, ARENA.z) && isBlocked(x, ARENA.z - ARENA.hz - 0.1));
  // 엄폐물: 걸어서는 못 지나가고, 화살은 엄폐물 높이까지만 막힌다
  for (const c of COVERS) {
    if (CLIMB_KINDS.has(c.kind)) { // 올라서는 곳: 서버(발 높이 모름)는 막지 않고, 화면은 발이 낮으면 막고 윗면 높이면 지나간다 · 위에 서면 그 높이
      assert.ok(!isBlocked(x + c.x, ARENA.z + c.z), c.kind);
      if (c.kind !== 'stair') { CLIMB.feet = 0; assert.ok(isBlocked(x + c.x, ARENA.z + c.z), c.kind); } // 계단 첫 칸은 땅에서 걸어 오른다
      CLIMB.feet = c.h; assert.ok(!isBlocked(x + c.x, ARENA.z + c.z), c.kind);
      CLIMB.feet = null;
      assert.ok(climbHeight(x + c.x, ARENA.z + c.z) >= c.h);
    } else assert.ok(isBlocked(x + c.x, ARENA.z + c.z), c.kind);
    assert.ok(arenaShotBlocked(x + c.x, ARENA.z + c.z, c.h - 0.1) && !arenaShotBlocked(x + c.x, ARENA.z + c.z, c.h + 0.1));
    assert.equal(arenaShotBlocked(x + c.x, ARENA.z + c.z, 0.7), c.h > 0.7, c.kind); // 조준해 쏜 화살 높이 (약 0.7m): 덤불·짚단 디딤돌만 넘어간다
  }
  assert.ok(!arenaShotBlocked(x + 4.5, ARENA.z, 1.4) && arenaShotBlocked(x + ARENA.hx + 0.5, ARENA.z, 0.3));
  // 다음 방 대결장과 겹치지 않는다 (자리 간격 100m)
  assert.ok(duelSlot(x + ARENA.hx, ARENA.z) === k && duelSlot(x - ARENA.hx, ARENA.z) === k);
});
// 두 시작 자리가 걸어서 이어진다 (벽·컨테이너가 길을 막지 않는다): 0.5m 칸으로 퍼져 나가기, 몸 반지름 0.4m
{
  const x0 = DUEL_SLOT_X[0];
  const key = (i, j) => i * 1000 + j;
  const start = duelSpawn(0, 0, 0, 1);
  const goal = duelSpawn(0, 1, 0, 1);
  const at = (i, j) => [x0 - ARENA.hx + i * 0.5, ARENA.z - ARENA.hz + j * 0.5];
  const si = Math.round((start.x - x0 + ARENA.hx) * 2), sj = Math.round((start.z - ARENA.z + ARENA.hz) * 2);
  const seen = new Set([key(si, sj)]);
  const todo = [[si, sj]];
  while (todo.length) {
    const [i, j] = todo.pop();
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (seen.has(key(a, b)) || arenaBlocked(...at(a, b), 0.4)) continue;
      seen.add(key(a, b));
      todo.push([a, b]);
    }
  }
  assert.ok(seen.has(key(Math.round((goal.x - x0 + ARENA.hx) * 2), Math.round((goal.z - ARENA.z + ARENA.hz) * 2))), '두 시작 자리가 이어진다');
  assert.ok(seen.has(key(Math.round(ARENA.hx * 2), Math.round((ARENA.hz + 6) * 2))), '창고 안으로 들어갈 수 있다');
}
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
assert.equal(duelDamage(1, true, 0), 51); // 머리는 몸통 한가운데의 1.5배 (끝까지 당기면 두 방)
assert.equal(duelDamage(0, true, 1), 18);
assert.equal(duelDamage(5, false), 34);
assert.equal(duelDamage(1, false, 0), 12); // 팔다리 끝
assert.ok(duelDamage(1, false, 0.5) > 12 && duelDamage(1, false, 0.5) < 34);
assert.equal(duelDamage(1, false, 'x'), 12);
assert.equal(tdmWinner([5, 3]), 0);
assert.equal(tdmWinner([2, 7]), 1);
assert.equal(tdmWinner([4, 4]), -1);
assert.ok(duelTeamOk(0, [2, 2]) && duelTeamOk(1, [2, 3]) && duelTeamOk(0, [4, 1]) && !duelTeamOk(1, [1, DUEL_TEAM_MAX]));
assert.ok(!duelTeamOk(0, [DUEL_TEAM_MAX, DUEL_TEAM_MAX]));
console.log('duel ok');

// 망루는 땅에서 한 번 점프(발 0.85m)로는 못 오르고, 짚단(0.55m) 위에서 점프하면 오른다
// 모래주머니 · 통나무 · 나무통 · 그루터기는 땅에서 바로, 상자는 나무통·모래주머니 위에서 오른다
{
  const h = (k) => COVERS.find((c) => c.kind === k).h;
  const up = (from, k) => from + 0.85 >= h(k) - CLIMB_STEP;
  assert.ok(!up(0, 'deck') && up(h('step'), 'deck') && up(0, 'step'));
  for (const k of ['low', 'log', 'barrel', 'stump']) assert.ok(up(0, k), k);
  // 높은 망루: 땅에서 계단 칸칸을 점프 없이 걸어 오르고 (한 칸 CLIMB_STEP 이하), 마지막 칸에서 망루로. 점프로는 못 오른다
  const st = COVERS.filter((c) => c.kind === 'stair' && c.z < 0).sort((a, b) => a.h - b.h);
  assert.ok(st.length && st[0].h <= CLIMB_STEP && st.every((c, i) => !i || c.h - st[i - 1].h <= CLIMB_STEP + 1e-9));
  assert.ok(h('tower') - st.at(-1).h <= CLIMB_STEP + 1e-9 && !up(h('step'), 'tower'));
  assert.ok(!up(0, 'crate') && up(h('barrel'), 'crate') && up(h('low'), 'crate'));
}
