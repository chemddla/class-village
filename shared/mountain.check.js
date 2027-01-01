// 눈꽃 설산 땅 점검 (node shared/mountain.check.js): 자리가 다른 맵과 안 겹치는지 · 길이 끝까지 트였는지 · 절벽이 단을 가르는지 · 높이가 단마다 맞는지
import assert from 'node:assert';
import { MOUNT, MOUNT_EDGE, MOUNT_MID, MOUNT_ENTRY, MOUNT_PATHS, MOUNT_TRAILS, MOUNT_MAP, MOUNT_TOP, RESTS, LAKE, CLEARING, SUMMIT, CAMPFIRES, CREVASSE, BRIDGE,
  inMount, mountBlocked, mountEdge, mountZone, mountHeight, mountPathDist, cliffZ, lakeIn, crevasseIn } from './mountain.js';
import { mapKey } from './house.js';
import { inField, isBlocked, terrainH, MOUNT_TERRAIN, PORTALS, HUNT_AREAS, huntAreas, portalArrive, portalDest } from './world.js';
import { mountOpen, mountNeeds, MOUNT_READY, dgClearBit, DG_DIFFS } from './dungeon.js';

// 자리: 땅 그림 안의 모든 자리가 설산이고 (다른 맵 판정에 안 걸린다), 걸을 수 있는 곳은 맵 글자가 'i'
const half = Math.max(MOUNT.x1 - MOUNT.x0, MOUNT.z1 - MOUNT.z0) / 2 + MOUNT_EDGE;
for (let x = MOUNT_MID.x - half + 1; x < MOUNT_MID.x + half; x += 7) for (let z = Math.max(MOUNT.z0 - 12, MOUNT_MID.z - half + 1); z < MOUNT_MID.z + half; z += 7) {
  assert(inMount(x, z), `땅 그림 안인데 설산이 아님 (${x}, ${z})`);
  assert.equal(mapKey(x, z, inField(x, z)), 'i', `맵 글자가 i 가 아님 (${x}, ${z})`);
}
for (const [x, z] of [[-640, 400], [-585, 400], [-900, 120], [0, 300], [700, 400]]) assert(!inMount(x, z), `설산 밖인데 설산으로 봄 (${x}, ${z})`);

// 높이 지도가 땅 그림을 다 덮는다
assert(MOUNT_TERRAIN.x0 <= MOUNT_MID.x - half && MOUNT_TERRAIN.x0 + MOUNT_TERRAIN.step * (MOUNT_TERRAIN.n - 1) >= MOUNT_MID.x + half, '높이 지도가 동서로 모자람');
assert(MOUNT_TERRAIN.z0 <= MOUNT_MID.z - half && MOUNT_TERRAIN.z0 + MOUNT_TERRAIN.step * (MOUNT_TERRAIN.n - 1) >= MOUNT_MID.z + half, '높이 지도가 남북으로 모자람');

// 길: 1m 마다 짚어 막힌 곳이 없다 (절벽은 비탈길에서, 얼음 골짜기는 다리에서 트여 있어야 한다)
for (const { pts } of [...MOUNT_PATHS, ...MOUNT_TRAILS]) for (let i = 1; i < pts.length; i++) {
  const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.ceil(Math.hypot(bx - ax, bz - az));
  for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; if (z < MOUNT.z1 - 6) assert(!isBlocked(x, z, 0.4), `길이 막힘 (${x.toFixed(1)}, ${z.toFixed(1)})`); }
}
// 쉼터·빈터·꼭대기·모닥불 곁에 설 수 있다
for (const o of [...RESTS, CLEARING, SUMMIT, LAKE]) assert(!mountBlocked(o.x, o.z + 4, 0.4), `${o.name ?? '빈터'} 가운데가 막힘`);
for (const c of CAMPFIRES) { assert(mountBlocked(c.x, c.z, 0.3), '모닥불이 안 막힘'); assert(!mountBlocked(c.x, c.z + 1.6, 0.4), `모닥불 앞이 막힘 (${c.x}, ${c.z})`); assert(mountPathDist(c.x, c.z) > 3.6, `모닥불이 길 위 (${c.x}, ${c.z})`); }

// 절벽: 길에서 12m 넘게 떨어진 곳은 절벽 줄을 못 넘는다
for (let k = 0; k < 2; k++) for (let x = MOUNT.x0 + 8; x < MOUNT.x1 - 8; x += 1.5) {
  const z = cliffZ(k, x);
  if (mountPathDist(x, z) > 12) assert(mountBlocked(x, z, 0.4), `절벽이 뚫림 (${x}, ${z.toFixed(1)})`);
}
// 얼음 골짜기: 다리 말고는 못 건넌다
for (let x = CREVASSE.x0 + 16; x < CREVASSE.x1 - 16; x += 1) assert.equal(mountBlocked(x, CREVASSE.z, 0.4), Math.abs(x - BRIDGE.x) >= BRIDGE.half - 0.4, `얼음 골짜기 (${x})`);

// 입구에서 걸어서 갈 수 있는 곳: 쉼터 셋 · 빈터 · 호수 · 꼭대기. 2m 칸으로 번져 본다
{
  const key = (x, z) => `${Math.round(x / 2)},${Math.round(z / 2)}`, seen = new Set(), todo = [[MOUNT_ENTRY.x, MOUNT_ENTRY.z - 6]];
  seen.add(key(...todo[0]));
  while (todo.length) {
    const [x, z] = todo.pop();
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = x + dx, nz = z + dz, k = key(nx, nz);
      if (seen.has(k) || mountBlocked(nx, nz, 0.4) || mountBlocked(x + dx / 2, z + dz / 2, 0.4)) continue;
      seen.add(k); todo.push([nx, nz]);
    }
  }
  for (const o of [...RESTS, CLEARING, SUMMIT, LAKE]) assert([[0, 4], [4, 0], [-4, 0], [0, -4], [0, 6]].some(([dx, dz]) => seen.has(key(Math.round((o.x + dx) / 2) * 2, Math.round((o.z + dz) / 2) * 2))), `입구에서 못 가는 곳: ${o.name ?? JSON.stringify(o)}`);
  // 절벽 말고 다른 길로 단을 넘을 수 없다: 갈 수 있는 곳 가운데 절벽 줄 위에 있는 것은 모두 길 곁이다
  for (const k of seen) { const [x, z] = k.split(',').map((v) => v * 2); for (let c = 0; c < 2; c++) if (Math.abs(z - cliffZ(c, x)) < 1 && mountEdge(x, z) > 1) assert(mountPathDist(x, z) < 9, `길이 아닌 곳으로 절벽을 넘음 (${x}, ${z})`); }
  console.log(`  걸을 수 있는 칸 ${seen.size}개 (2m 칸)`);
}

// 높이: 단마다 정한 범위 · 호수는 수평 · 가장 높은 곳이 MOUNT_TOP 안 · 높이 지도(terrainH)가 mountHeight 와 같다
let top = 0;
for (let x = MOUNT.x0 - 18; x < MOUNT.x1 + 18; x += 5) for (let z = MOUNT.z0 - 12; z < MOUNT.z1 + 18; z += 5) {
  const h = mountHeight(x, z); top = Math.max(top, h);
  assert(h > -8 && h < MOUNT_TOP, `높이가 범위를 벗어남 ${h.toFixed(1)} (${x}, ${z})`);
  if (lakeIn(x, z) > 2) assert(Math.abs(h - 11) < 0.01, '호수가 수평이 아님');
  if (crevasseIn(x, z) < -5 && Math.abs(z - cliffZ(0, x)) > 8 && Math.abs(z - cliffZ(1, x)) > 8) assert(Math.abs(terrainH(x, z) - h) < 1.2, `높이 지도가 다름 (${x}, ${z}): ${terrainH(x, z).toFixed(2)} ≠ ${h.toFixed(2)}`);
}
assert(mountHeight(MOUNT_ENTRY.x, MOUNT_ENTRY.z) < 0.5, '입구가 높음');
assert(mountHeight(SUMMIT.x, SUMMIT.z) > 28, '꼭대기가 낮음');
assert(mountZone(RESTS[0].x, RESTS[0].z) === 0 && mountZone(RESTS[1].x, RESTS[1].z) === 1 && mountZone(RESTS[2].x, RESTS[2].z) === 2, '쉼터가 단마다 하나씩이 아님');

// 포탈: 입구에 마을로 가는 포탈 하나 · 사냥터 목록에 설산 (닫혀 있으면 안 보임)
const gate = PORTALS.filter((p) => inMount(p.x, p.z));
assert(gate.length === 1 && gate[0].home && portalDest(gate[0]) === PORTALS[0], '설산 입구 포탈');
assert(!isBlocked(portalArrive(gate[0]).x, portalArrive(gate[0]).z, 0.4), '포탈 앞이 막힘');
const area = HUNT_AREAS.find((a) => a.key === 'mount');
assert(area && area.gate() === gate[0], '사냥터 목록에 설산이 없음');
const both = dgClearBit(3, DG_DIFFS.length - 1) | dgClearBit(4, DG_DIFFS.length - 1);
assert.equal(mountOpen(both), MOUNT_READY, '사막 던전 둘을 매우 어려움으로 깨면 열린다 (준비됐을 때만)');
assert(!mountOpen(0) && mountNeeds(0).length === 2 && !huntAreas(0).includes(area), '처음에는 닫혀 있다');

console.log(`설산 땅 점검 통과: 절벽 바위 ${MOUNT_MAP.cliffs.length} · 바위 ${MOUNT_MAP.rocks.length} · 자작나무 ${MOUNT_MAP.birches.length} · 전나무 ${MOUNT_MAP.firs.length} · 얼음 기둥 ${MOUNT_MAP.spikes.length} · 깃대 ${MOUNT_MAP.flags.length} · 잔것 ${MOUNT_MAP.bits.length} · 가장 높은 곳 ${top.toFixed(1)}m`);

// ── 몬스터 자리 · 깊은 눈더미 (3단계) ──
{
  const { MOUNT_MOBS, MOUNT_MONSTERS, DRIFTS, mountDriftAt, mountBlocked: blocked, mountZone: zoneOf, mountPathDist: pathDist, RESTS: rests, CAMPFIRES: fires, MOUNT_ENTRY: entry, MOUNT_ZONES: zones, byFire } = await import('./mountain.js');
  const { MONSTERS, MON_MAX_LV, MOUNT_GROW } = await import('./world.js');
  const M0 = await import('./mountain.js');
  const count = {};
  for (const m of MOUNT_MOBS) {
    count[m.kind] = (count[m.kind] ?? 0) + 1;
    const M = MONSTERS[m.kind], zi = zoneOf(m.x, m.z);
    assert.ok(M && M.grow === MOUNT_GROW, `${m.kind} 은 설산 몬스터`);
    assert.ok(m.lv >= M.lv && m.lv <= Math.min(MON_MAX_LV, zones[zi].lv[1]), `${m.kind} Lv${m.lv} (구역 ${zi})`);
    assert.ok(!blocked(m.x, m.z, 0.6), `${m.kind} 자리가 막힘`);
    assert.ok(pathDist(m.x, m.z) > 2.8 && Math.hypot(m.x - entry.x, m.z - entry.z) > 20, `${m.kind} 이 길·입구에 너무 가까움`);
    assert.ok(rests.every((o) => Math.hypot(m.x - o.x, m.z - o.z) > o.r + 2) && !byFire(m.x, m.z), `${m.kind} 이 쉼터·모닥불에 있음`);
  }
  assert.deepEqual(count, { dambi: 16, alpaka: 20, bunpil: 20, tokki: 24, durumi: 18, wonsung: 22, bada: 20, penggwin: 30, seorin: 24, agiyong: 22, pyobeom: 20, yakeu: 24 }, '자작나무 눈밭 80마리 · 얼음 호수 90마리 · 눈보라 봉우리 90마리');
  for (const h of MOUNT_MONSTERS) assert.ok(MOUNT_MONSTERS.every((o) => o === h || Math.hypot(o.x - h.x, o.z - h.z) >= (h.mobs[0].kind === 'penggwin' || o.mobs[0].kind === 'penggwin' ? 17 : 26)), '무리 사이 26m (얼음 위 펭귄은 17m)');
  assert.ok(MOUNT_MOBS.filter((m) => m.kind === 'penggwin').every((m) => M0.mountIceAt(m.x, m.z)) && MOUNT_MONSTERS.every((h) => Math.hypot(h.x - M0.LAKE.x, h.z - M0.LAKE.z) >= M0.LAKE_ARENA + h.r), '펭귄은 얼음 위 · 호수 한가운데는 비움');
  assert.ok(DRIFTS.length >= 20, `눈더미 ${DRIFTS.length}곳`);
  for (const d of DRIFTS) {
    assert.ok(mountDriftAt(d.x, d.z) && pathDist(d.x, d.z) > d.r + 2.8, '눈더미는 길 밖');
    assert.ok(rests.every((o) => Math.hypot(d.x - o.x, d.z - o.z) > o.r + d.r) && fires.every((f) => Math.hypot(d.x - f.x, d.z - f.z) > d.r), '눈더미가 쉼터·모닥불을 덮지 않음');
  }
  console.log(`설산 몬스터 점검 통과: ${MOUNT_MOBS.length}마리 · 무리 ${MOUNT_MONSTERS.length} · 눈더미 ${DRIFTS.length}곳`);
}

// ── 필드보스 ──
{
  const { MOUNT_BOSSES, MOUNT_MOBS, CLEARING: clearing, mountBlocked: blocked, mountEdge: edge, DRIFTS: drifts } = await import('./mountain.js');
  const { MONSTERS, BOSS_KINDS } = await import('./world.js');
  const { LOOT_OF } = await import('./loot.js');
  const { BOSS_ID } = await import('./mercs.js');
  for (const b of MOUNT_BOSSES) {
    assert.ok(BOSS_ID.test(b.id) && MONSTERS[b.kind] && BOSS_KINDS.has(b.kind) && LOOT_OF[b.kind], `${b.kind} 보스 자료`);
    assert.ok(edge(b.x, b.z) > b.arena + 4, `${b.kind} 싸움터가 가장자리에 닿음`);
    for (let a = 0; a < 24; a++) for (const r of [0, 6, 12, b.arena - 2]) assert.ok(!blocked(b.x + Math.sin(a * Math.PI / 12) * r, b.z + Math.cos(a * Math.PI / 12) * r, 0.6), `${b.kind} 싸움터 안이 막힘 (${a}, ${r})`);
    assert.ok(MOUNT_MOBS.every((m) => Math.hypot(m.x - b.x, m.z - b.z) > b.arena + 4), `${b.kind} 싸움터에 몬스터`);
    assert.ok(drifts.every((d) => Math.hypot(d.x - b.x, d.z - b.z) > b.arena + d.r), `${b.kind} 싸움터에 눈더미`);
  }
  assert.equal(MOUNT_BOSSES[0].x, clearing.x);
  console.log(`설산 필드보스 점검 통과: ${MOUNT_BOSSES.map((b) => MONSTERS[b.kind].name).join(' · ')}`);
}

// ── 이정표와 썰매 ──
{
  const M = await import('./mountain.js');
  for (const [k, s] of M.MOUNT_STOPS.entries()) {
    const to = M.mstopArrive(k);
    assert.ok(!M.mountBlocked(to.x, to.z, 0.5), `${s.name} 이정표 앞이 막힘`);
    assert.ok(M.mountBlocked(s.x, s.z, 0.2), `${s.name} 이정표에 부딪히지 않음`);
    assert.ok(M.MOUNT_MOBS.every((m) => Math.hypot(m.x - s.x, m.z - s.z) > m.r + 3), `${s.name} 이정표 곁에 몬스터`);
    assert.equal(M.mstopNear(to.x, to.z), k);
  }
  assert.ok(M.mstopOpen(0, 0) && !M.mstopOpen(1, 0) && M.mstopOpen(2, 2) && !M.mstopOpen(9, 7));
  // 입구에서 북쪽(산 위)으로는 오르막, 돌아 내려오면 내리막
  const up = M.sledSpeed(-950, 470, 0, -1), down = M.sledSpeed(-950, 470, 0, 1);
  assert.ok(down >= up && down <= M.SLED.down && up >= M.SLED.up, `썰매 빠르기 ${up} ${down}`);
  let fast = 0, slow = 0;
  for (let z = 220; z < 580; z += 6) for (let x = -1060; x < -740; x += 6) { if (M.sledSpeed(x, z, 0, 1) > 1.9) fast++; if (M.sledSpeed(x, z, 0, -1) < 0.7) slow++; }
  assert.ok(fast > 20 && slow > 20, `비탈이 너무 적음 ${fast} ${slow}`);
  console.log(`설산 이정표 점검 통과: 이정표 ${M.MOUNT_STOPS.length} · 남쪽으로 빠른 칸 ${fast} · 북쪽으로 느린 칸 ${slow}`);
}

// ── 설산 채집 · 얼음낚시 · 곤충 · 얼음 속 보물 (docs/설산_사냥터_설계.md 7장) ──
{
  const W = await import('./world.js');
  const { MOUNT_GATHER: G, WORLD, treeWoodKind, rockStone, rollWood, WOOD_BY_ID, MUSH_BY_ID, FRUIT_HEAL, waterNear, waterAt, rollFish, FISH_ALL, BUGS_ALL, ICE_FINDS, DESERT_RELICS, RELICS, pickFossil, groundKind, isBlocked, gatherLv, GATHER_LV } = W;
  const { FISH_HOLES, FISH_HOLE_R, lakeIn } = await import('./mountain.js');
  assert.ok(G.trees.length >= 90 && G.rocks.length >= 80 && G.plants.length >= 90, `설산 채집 수 ${G.trees.length}/${G.rocks.length}/${G.plants.length}`);
  assert.equal(G.base.trees + G.trees.length, WORLD.trees.length, '설산 나무는 목록 맨 뒤 (저장된 번호가 밀리지 않게)');
  assert.equal(G.base.rocks + G.rocks.length, WORLD.rocks.length, '설산 바위는 목록 맨 뒤');
  assert.ok(WORLD.trees.slice(0, G.base.trees).every((t) => !inMount(t.x, t.z)) && WORLD.rocks.slice(0, G.base.rocks).every((t) => !inMount(t.x, t.z)), '설산 것은 뒤에만');
  for (const [k, t] of G.trees.entries()) {
    const i = G.base.trees + k, kind = treeWoodKind(i);
    assert.ok(inMount(t.x, t.z) && ['sbirch', 'snowpine'].includes(kind), '설산 나무');
    assert.ok(isBlocked(t.x, t.z, 0.1), '나무는 길을 막는다');
    for (let n = 0; n < 12; n++) { const w = WOOD_BY_ID[rollWood(i)]; assert.ok(w.id === 'branch' || w.id === 'goldwood' || w.tree === kind || (!w.tree && w.mount), `설산 나무에서 ${w.name}`); }
  }
  for (const [k, o] of G.rocks.entries()) assert.ok(inMount(o.x, o.z) && rockStone(G.base.rocks + k).mount, '설산 바위는 얼음돌');
  assert.ok(G.rocks.some((o) => o.stone === 'blueice') && G.rocks.some((o) => o.stone === 'whiteice'), '얼음돌 두 가지');
  assert.ok(G.plants.every((o) => MUSH_BY_ID[o.m]?.mount && inMount(o.x, o.z)) && FRUIT_HEAL.winter_berry, '겨울딸기는 먹을 수 있다');
  for (const h of FISH_HOLES) {
    assert.ok(lakeIn(h.x, h.z) > FISH_HOLE_R + 1, '얼음 구멍은 호수 얼음 위');
    assert.equal(waterAt(h.x, h.z), 'ice'); assert.equal(waterNear(h.x + FISH_HOLE_R + 0.8, h.z), 'ice');
    assert.ok(!isBlocked(h.x + FISH_HOLE_R + 0.8, h.z, 0.3), '구멍 곁에 설 수 있다');
  }
  assert.equal(waterNear(-870, 375), null, '호수 한가운데는 낚시터가 아니다');
  const ice = FISH_ALL.filter((f) => f.where === 'ice');
  assert.deepEqual(ice.map((f) => f.rarity), ['common', 'uncommon', 'rare', 'legend']);
  for (let n = 0; n < 50; n++) assert.equal(rollFish('ice').where, 'ice');
  assert.equal(BUGS_ALL.filter((b) => b.mount).length, 5);
  assert.equal(ICE_FINDS.length, 3); assert.equal(DESERT_RELICS.length + ICE_FINDS.length, RELICS.length);
  for (let n = 0; n < 50; n++) assert.ok(pickFossil(Math.random, ICE_FINDS).mount);
  assert.equal(groundKind(-950, 520), 'snow'); assert.equal(groundKind(-870, 375), null, '호수 얼음은 못 판다');
  for (const id of ['sbirch', 'mhard', 'whiteice', 'smelt', 'snowfly', 'ice_bell']) assert.equal(gatherLv(id), GATHER_LV.mount, `${id} 채집 레벨`);
}
console.log('설산 채집 확인');
