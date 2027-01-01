// 사막 지도 점검: node shared/desert.check.js
import assert from 'node:assert/strict';
import { DUNGEONS } from './dungeon.js';
import { MONSTERS, BOSS_KINDS, isBlocked, inField, PORTALS, portalArrive, FIELD, FIELD_BOSS, FIELD_MOBS, FIELD_MAP, fieldEdge, terrainH, TERRAIN, DESERT_TERRAIN } from './world.js';
import { inDungeon, dgClearBit, desertOpen, desertNeeds, DESERT_READY } from './dungeon.js';
import { inForest, FOREST_BOSSES } from './forest.js';
import { inSwamp, SWAMP_BOSSES } from './swamp.js';
import { LOOT } from './loot.js';
import { inRaid } from './raid.js';
import { inRace } from './race.js';
import { mapKey } from './house.js';
import {
  DESERT, DESERT_ENTRY, DESERT_EDGE, DESERT_MAP, DESERT_PATHS, DESERT_TRAILS, SHIP, BONES, SKULL, CAMP, TEMPLE, SMALL_PYRAMIDS, DESERT_ZONES, OASES, ARCHES, STATUES, DRY_BED, STATUE_PLAZA, PYRAMID, PYRAMID_DOOR,
  DESERT_ZONE_KINDS, DESERT_MONSTERS, DESERT_MOBS, DESERT_CRAB, DESERT_WORM, DESERT_BOSSES, DESERT_CAVE, inDesert, desertBlocked, desertEdge, desertZone, desertHeight, desertPathDist, DESERT_SPHINX,
} from './desert.js';

// 다른 곳과 겹치지 않음
for (let x = DESERT.x0 - DESERT_EDGE; x <= DESERT.x1 + DESERT_EDGE; x += 4) for (let z = DESERT.z0 - 10; z <= DESERT.z1 + DESERT_EDGE; z += 4) {
  assert.ok(inDesert(x, z) && inField(x, z), `사막 자리 (${x}, ${z}) 는 사막이고 들판 쪽`);
  assert.ok(!inForest(x, z) && !inSwamp(x, z) && !inRaid(x, z) && !inDungeon(x, z) && !inRace(x, z), `사막 자리 (${x}, ${z}) 가 다른 곳과 겹침`);
  assert.equal(mapKey(x, z, true), 'e');
}
for (let x = -600; x < 570; x += 5) for (let z = -300; z < 700; z += 5) assert.ok(!inDesert(x, z), `(${x}, ${z}) 는 사막이 아님`);
assert.ok(Math.max(DESERT.x1, DESERT.z1) + DESERT_EDGE < 1310, '몬스터 스킬 겨눈 자리(±1310m) 안');
console.log('desert.check (자리): ok');

// 포탈: 들판 ↔ 사막. 도착 자리가 비어 있고, 들판 나무·몬스터·보스·다른 포탈에서 떨어짐
const toDesert = PORTALS.find((p) => p.name === '사막'), toField = PORTALS[toDesert.to];
assert.equal(toDesert.lock, 'desert');
assert.equal(PORTALS[toField.to], toDesert);
assert.ok(inField(toDesert.x, toDesert.z) && !inDesert(toDesert.x, toDesert.z), '들판 쪽 포탈은 들판에');
assert.ok(inDesert(toField.x, toField.z), '사막 쪽 포탈은 사막에');
assert.ok(Math.hypot(toDesert.x - FIELD.x, toDesert.z - FIELD.z) < fieldEdge(toDesert.x, toDesert.z) - 3, '들판 안');
for (const p of [toDesert, toField]) { const a = portalArrive(p); assert.ok(!isBlocked(a.x, a.z, 0.6), `${p.name} 포탈 앞 도착 자리가 비어 있음`); }
assert.ok(FIELD_MAP.colliders.every((c) => { const d = Math.hypot(toDesert.x - c.x, toDesert.z - c.z); return d < 1.6 || d - c.r > 2; }), '포탈이 들판 나무·바위와 안 겹침 (1.6m 안은 제 기둥)');
assert.ok(FIELD_MOBS.every((m) => Math.hypot(toDesert.x - m.x, toDesert.z - m.z) - m.r > 7), '들판 몬스터 자리에서 떨어짐');
assert.ok(Math.hypot(toDesert.x - FIELD_BOSS.x, toDesert.z - FIELD_BOSS.z) > FIELD_BOSS.arena + 4, '필드보스 싸움터 밖');
for (const p of PORTALS) if (p !== toDesert) assert.ok(Math.hypot(p.x - toDesert.x, p.z - toDesert.z) > 20, `${p.name} 포탈과 떨어짐`);
// 잠금: 엄마곰의 굴과 왕악어의 연꽃 늪 매우 어려움을 둘 다. 아직 준비 중이면 누구도 못 들어감
assert.equal(desertOpen(dgClearBit(1, 3) | dgClearBit(2, 3)), DESERT_READY);
for (const k of [1, 2]) { assert.equal(desertOpen(65535 & ~dgClearBit(k, 3)), false); assert.deepEqual(desertNeeds(65535 & ~dgClearBit(k, 3)), [k]); }
assert.deepEqual(desertNeeds(0), [1, 2]);
console.log('desert.check (포탈): ok');

// 걸어서 닿는 곳: 입구에서 모든 표지·길까지
const key = (i, j) => i * 8192 + j;
const start = portalArrive(toField);
const seen = new Set([key(Math.round(start.x), Math.round(start.z))]);
const q = [[Math.round(start.x), Math.round(start.z)]];
while (q.length) {
  const [i, j] = q.pop();
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ni = i + di, nj = j + dj, k = key(ni, nj);
    if (seen.has(k) || isBlocked(ni, nj)) continue;
    seen.add(k); q.push([ni, nj]);
  }
}
const reach = (x, z) => seen.has(key(Math.round(x), Math.round(z)));
for (const { pts: P } of [...DESERT_PATHS, ...DESERT_TRAILS]) for (let i = 1; i < P.length; i++) {
  const [a, b] = [P[i - 1], P[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
  for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (Math.hypot(x - toField.x, z - toField.z) > 3) assert.ok(!desertBlocked(x, z, 1.2), `길이 막힘 (${x.toFixed(0)}, ${z.toFixed(0)})`); }
}
for (const t of DESERT_TRAILS) for (const [x, z] of [t.pts[0], t.pts.at(-1)]) assert.ok([...OASES, DRY_BED, STATUE_PLAZA].some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 3) || [...DESERT_PATHS, ...DESERT_TRAILS].some((o) => o !== t && o.pts.some(([a, b]) => Math.hypot(a - x, b - z) < 8)), `오솔길 끝 (${x}, ${z}) 이 다른 길·표지로 이어짐`);
for (const [n, p, d] of [['배', SHIP, 8], ['천막촌', CAMP, 4], ['신전', TEMPLE, 0], ['큰 뼈', BONES, 0], ['머리뼈', SKULL, 4]]) assert.ok(reach(p.x, p.z + d), `${n} 곁까지 걸어감`);
for (const p of SMALL_PYRAMIDS) assert.ok(isBlocked(p.x, p.z) && reach(p.x, p.z - p.half - 3), '작은 피라미드');
for (const o of OASES) {
  assert.ok(isBlocked(o.x, o.z), `${o.name} 물은 못 들어감`);
  assert.ok([0, 1, 2, 3, 4, 5, 6, 7].filter((k) => reach(o.x + Math.cos(k * Math.PI / 4) * (o.water + 1.5), o.z + Math.sin(k * Math.PI / 4) * (o.water + 1.5))).length >= 4, `${o.name} 물가에 닿음`);
}
for (const a of ARCHES) assert.ok(reach(a.x, a.z), '아치 밑을 지나감');
for (const p of [DRY_BED, STATUE_PLAZA]) for (let a = 0; a < 24; a++) for (const r of [0, p.r * 0.5, p.r - 8]) assert.ok(!desertBlocked(p.x + Math.cos(a * Math.PI / 12) * r, p.z + Math.sin(a * Math.PI / 12) * r, 1.2), '필드보스 자리가 비어 있음');
assert.ok(reach(PYRAMID_DOOR.x, PYRAMID_DOOR.z) && isBlocked(PYRAMID.x, PYRAMID.z), '피라미드 문 앞까지');
{ const g = DUNGEONS[4].gate; assert.ok(g.map === 'desert' && reach(g.x, g.z + 2) && Math.hypot(g.x - PYRAMID_DOOR.x, g.z - PYRAMID_DOOR.z) < PYRAMID_DOOR.r, '모래 피라미드 포탈 앞'); }
assert.deepEqual(OASES.map((o) => desertZone(o.x, o.z)), [0, 1, 2], '오아시스는 구역마다 하나');
// 갇히는 빈터가 거의 없음
let open = 0; const area = DESERT_ZONES.map(() => 0);
for (let x = DESERT.x0 - 8; x <= DESERT.x1 + 8; x++) for (let z = DESERT.z0 - 8; z <= DESERT.z1 + 8; z++) if (!isBlocked(x, z)) { open++; if (reach(x, z)) area[desertZone(x, z)]++; }
assert.ok(seen.size / open > 0.995, `걸어서 못 가는 빈터 (${open - seen.size}m²)`);
assert.ok(seen.size > 150000, `아주 넓음 (${seen.size}m²)`);
assert.equal(DESERT_MAP.finds.length, 18, '숨은 볼거리 18곳을 모두 놓음');
console.log(`desert.check (길): ok — 걸을 수 있는 넓이 ${seen.size}m² (못 가는 빈터 ${open - seen.size}m²) · 구역 ${area.join(' · ')}m² · 바위 ${DESERT_MAP.rocks.length} · 선인장 ${DESERT_MAP.cacti.length} · 야자 ${DESERT_MAP.palms.length} · 기둥 ${DESERT_MAP.pillars.length} · 벽 ${DESERT_MAP.walls.length} · 덤불 ${DESERT_MAP.shrubs.length} · 소품 ${DESERT_MAP.bits.length} · 숨은 볼거리 ${DESERT_MAP.finds.length}`);

// 모래 언덕 높이: 길·표지는 평평 · 너무 가파르지 않음 · 높이 지도 끝에서 0 · 마을 높이 지도와 칸 수가 같음 (셰이더가 함께 씀)
assert.equal(DESERT_TERRAIN.n, TERRAIN.n);
let top = 0, steep = 0;
for (let x = DESERT.x0; x < DESERT.x1; x += 2) for (let z = DESERT.z0; z < DESERT.z1; z += 2) if (desertEdge(x, z) > 1.5) { const h = desertHeight(x, z); top = Math.max(top, h); steep = Math.max(steep, Math.abs(desertHeight(x + 1, z) - h), Math.abs(desertHeight(x, z + 1) - h)); }
assert.ok(top > 3 && top < 7, `가장 높은 언덕 ${top.toFixed(1)}m`);
assert.ok(steep < 0.65, `가장 가파른 곳 1m 에 ${steep.toFixed(2)}m`);
for (const { pts } of [...DESERT_PATHS, ...DESERT_TRAILS]) for (const [x, z] of pts) assert.ok(desertHeight(x, z) < 0.05, '길은 평평');
for (const p of [...OASES, ...ARCHES, ...STATUES, PYRAMID, STATUE_PLAZA]) assert.ok(desertHeight(p.x, p.z) < 0.05, '표지는 평평한 곳에');
{ const T = DESERT_TERRAIN, e = (T.n - 1) * T.step; for (let t = 0; t <= e; t += 4) for (const [x, z] of [[T.x0, T.z0 + t], [T.x0 + e, T.z0 + t], [T.x0 + t, T.z0], [T.x0 + t, T.z0 + e]]) assert.ok(desertHeight(x, z) < 0.01, '높이 지도 끝은 0'); }
assert.ok([[700, 250], [760, 500], [690, 460]].some(([x, z]) => terrainH(x, z) > 0.5) && terrainH(460, 230) === 0, 'terrainH 가 사막 언덕도 돌려줌');
assert.ok(desertEdge(DESERT_ENTRY.x, DESERT_ENTRY.z) > 6);
console.log(`desert.check (언덕): ok — 가장 높은 곳 ${top.toFixed(1)}m · 가장 가파른 곳 1m 에 ${steep.toFixed(2)}m`);

// 몬스터 무리: 구역·레벨이 맞고, 종류마다 정한 마릿수를 다 놓고, 길·싸움터·막힌 곳을 비켜 가며 걸어서 닿는다
for (const [zi, ZK] of DESERT_ZONE_KINDS.entries()) for (const [kind, base, n] of ZK.kinds) {
  assert.equal(MONSTERS[kind].lv, base, `${kind} 기본 레벨`);
  const mine = DESERT_MOBS.filter((m) => m.kind === kind && desertZone(m.x, m.z) === zi);
  assert.equal(DESERT_MOBS.filter((m) => m.kind === kind).length, n, `${kind} ${n}마리`);
  assert.ok(mine.length >= n * 0.9, `${kind} 는 제 구역에`);
}
for (const h of DESERT_MONSTERS) {
  assert.ok(h.mobs.length >= 3 && h.mobs.length <= 5, '무리는 3~5마리');
  for (const b of [...DESERT_BOSSES, { ...DESERT_CAVE, arena: 0 }, { ...PYRAMID_DOOR, arena: 0 }]) assert.ok(Math.hypot(h.x - b.x, h.z - b.z) > b.arena + 10, '필드보스 싸움터·굴 입구 밖');
  for (const m of h.mobs) {
    const [lo, hi] = DESERT_ZONES[desertZone(h.x, h.z)].lv;
    assert.ok(m.lv >= Math.max(lo, MONSTERS[m.kind].lv) && m.lv <= hi, `${m.kind} Lv${m.lv}`);
    assert.ok(desertPathDist(m.x, m.z) - m.r > 3 && !desertBlocked(m.x, m.z, 0.6) && reach(m.x, m.z), `${m.kind} 자리 (${m.x}, ${m.z})`);
  }
}
for (const m of DESERT_MOBS.filter((m) => m.kind === 'jakal')) assert.ok(DESERT_MOBS.some((o) => o !== m && o.kind === 'jakal' && Math.hypot(o.x - m.x, o.z - m.z) < 3.5), '석상 자칼은 늘 짝과 함께');
for (const b of DESERT_BOSSES) assert.ok(!desertBlocked(b.x, b.z, 3.5) && reach(b.x, b.z), `${b.kind} 자리가 비어 있음`);
for (let a = 0; a < 72; a++) for (let r = 0; r <= DESERT_CRAB.arena; r++) assert.ok(!desertBlocked(DESERT_CRAB.x + Math.cos(a * Math.PI / 36) * r, DESERT_CRAB.z + Math.sin(a * Math.PI / 36) * r, 0.2), '소라게 싸움터에는 막힘이 없음 (바늘이 어느 쪽을 가리켜도 설 수 있게)');
for (const [ox, oz] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10], [15, 0], [-15, 0], [0, 15], [0, -15]]) { // 스핑크스: 싸움터 어디서든 답 발판 셋(앞 8m, 사이 6m, 반지름 2.5m)을 빈 땅에 놓을 쪽이 있음
  const S = DESERT_SPHINX, px = S.x + ox, pz = S.z + oz;
  assert.ok(Array.from({ length: 16 }, (_, i) => i * Math.PI / 8).some((a) => [-6, 0, 6].every((k) => { const x = px + Math.sin(a) * 8 + Math.cos(a) * k, z = pz + Math.cos(a) * 8 - Math.sin(a) * k; return Math.hypot(x - S.x, z - S.z) < S.arena - 2.5 && !desertBlocked(x, z, 1.5); })), `답 발판 자리 (${ox}, ${oz})`);
}
for (const [ox, oz] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14], [16, 16], [-16, 16], [16, -16], [-16, -16]]) { // 줄자: 싸움터 어디서든 12m 를 드러누울 쪽이 있음
  const px = DESERT_WORM.x + ox, pz = DESERT_WORM.z + oz;
  assert.ok(Array.from({ length: 16 }, (_, i) => i * Math.PI / 8).some((a) => Array.from({ length: 13 }, (_, m) => m + 1).every((m) => { const x = px + Math.sin(a) * m, z = pz + Math.cos(a) * m; return Math.hypot(x - DESERT_WORM.x, z - DESERT_WORM.z) < DESERT_WORM.arena - 0.6 && !desertBlocked(x, z, 0.7); })), `줄자가 드러누울 자리 (${px}, ${pz})`);
}
// 필드보스: 능력치·부산물이 있고, 번호가 다른 맵 필드보스와 겹치지 않는다
const otherBoss = new Set(['b0', ...[...FOREST_BOSSES, ...SWAMP_BOSSES].map((b) => b.id)]); // b0: 들판 철이
for (const b of DESERT_BOSSES) {
  assert.equal(MONSTERS[b.kind].lv, b.lv, `${b.kind} 레벨`);
  assert.ok(BOSS_KINDS.has(b.kind) && !otherBoss.has(b.id), `${b.kind} 필드보스 번호 ${b.id}`);
  assert.ok(LOOT.some((l) => l.mon === b.kind && l.boss), `${b.kind} 부산물`);
}
console.log(`desert.check (몬스터): ok — 무리 ${DESERT_MONSTERS.length} · ${DESERT_MOBS.length}마리 · 레벨 ${[40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50].map((l) => `Lv${l} ${DESERT_MOBS.filter((m) => m.lv === l).length}`).join(' · ')}`);
// 메인 퀘스트에서 찾아가는 곳 (DESERT_SPOTS · 숨은 볼거리): 찾은 것으로 치는 둘레 안에 설 자리가 넉넉하고, 배 앞에 서도 소라게가 깨지 않는다
{
  const { DESERT_SPOTS, DESERT_MAP, FIND_NEAR, DESERT_CRAB } = await import('./desert.js');
  const room = (o, r) => { let n = 0; for (let a = 0; a < 24; a++) n += !isBlocked(o.x + Math.cos(a * 0.262) * r, o.z + Math.sin(a * 0.262) * r, 0.4); return n; };
  for (const [k, s] of Object.entries(DESERT_SPOTS)) assert.ok(room(s, s.r - 0.8) >= 12, `${k} 둘레에 설 자리`);
  for (const o of DESERT_MAP.finds) assert.ok(room(o, o.r + FIND_NEAR - 1) >= 12, `${o.kind} 둘레에 설 자리`);
  assert.ok(Math.hypot(DESERT_SPOTS.ship.x - DESERT_CRAB.x, DESERT_SPOTS.ship.z - DESERT_CRAB.z) + DESERT_SPOTS.ship.r > DESERT_CRAB.arena + 4, '소라게 싸움터에 안 들어가도 배를 찾는다');
}
// 이정표와 낙타: 이정표 앞과 낙타 둘레에 설 자리가 있고 걸어서 갈 수 있으며, 몬스터와 떨어져 있다. 오아시스 이정표는 그 오아시스를 가 본 것으로 치는 곳 가까이
{
  const { STOPS, STOP_REACH, OASES, stopCamel, stopNear, stopBit, stopOpen, stopArrive } = await import('./desert.js');
  STOPS.forEach((s, k) => {
    for (const p of [...(s.sign ? [stopArrive(k)] : []), ...(s.camel ? [{ x: stopCamel(s).x, z: stopCamel(s).z + 1.4 }] : [])]) {
      assert.ok(!isBlocked(p.x, p.z, 0.4) && reach(p.x, p.z), `${s.name}: 설 자리`);
      assert.equal(stopNear(p.x, p.z, STOP_REACH), k, `${s.name}: 거기 서면 쓸 수 있음`);
      assert.ok(DESERT_MOBS.every((m) => Math.hypot(m.x - p.x, m.z - p.z) > 7), `${s.name}: 몬스터와 떨어짐`);
    }
    assert.ok(desertPathDist(s.x, s.z) > 3.2 && desertPathDist(s.x, s.z) < 10, `${s.name}: 길가`);
    const o = OASES.find((q) => q.id === s.id);
    if (o) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) < o.r + 2 && stopBit(k) === 1 << OASES.indexOf(o), `${s.name}: 제 오아시스`);
  });
  const no = (id) => STOPS.findIndex((s) => s.id === id);
  assert.ok(stopOpen(no('gate'), 0) && !stopOpen(no('camp'), 7) && !stopOpen(no('o1'), 1) && stopOpen(no('o1'), 2), '입구는 늘, 오아시스는 가 본 뒤에');
}

// 사막 채집: 나무·바위·선인장 열매 자리는 목록 맨 뒤에 붙고(예전 번호가 안 밀림), 길과 몬스터를 막지 않으며, 사막 것만 나온다 · 오아시스 낚시 · 곤충 · 유물
{
  const W = await import('./world.js');
  const { MATS } = await import('./ages.js');
  const { STOPS, stopArrive, stopCamel } = await import('./desert.js');
  const { DESERT_GATHER: G, MOUNT_GATHER, WORLD, treeWoodKind, rockStone, rollWood, WOOD_BY_ID, MUSH_BY_ID, FRUIT_HEAL, flowerSpotItem, TREES_DOWN, STUMPS_GONE, ROCKS_GONE, waterNear, waterAt, rollFish, FISH, FISH_ALL, BUGS, BUGS_ALL, RELICS, pickFossil } = W;
  assert.ok(G.trees.length >= 120 && G.rocks.length >= 80 && G.plants.length >= 100, `사막 채집 수 ${G.trees.length}/${G.rocks.length}/${G.plants.length}`);
  assert.equal(G.base.trees + G.trees.length, MOUNT_GATHER.base.trees, '나무는 목록 뒤 (그 뒤에는 설산 나무만)');
  assert.equal(G.base.rocks + G.rocks.length, MOUNT_GATHER.base.rocks, '바위는 목록 뒤 (그 뒤에는 설산 바위만)');
  assert.ok(WORLD.trees.slice(0, G.base.trees).every((t) => !inDesert(t.x, t.z)) && WORLD.rocks.slice(0, G.base.rocks).every((t) => !inDesert(t.x, t.z)), '사막 것은 뒤에만');
  assert.equal(G.trees.filter((t) => t.kind === 8).length, DESERT_MAP.palms.length, '오아시스 야자수는 모두 벨 수 있다');
  for (const [k, t] of G.trees.entries()) {
    const i = G.base.trees + k, kind = treeWoodKind(i);
    assert.equal(WORLD.trees[i], t);
    assert.ok(inDesert(t.x, t.z) && ['palm', 'thorn'].includes(kind), '사막 나무');
    for (let n = 0; n < 10; n++) { const w = WOOD_BY_ID[rollWood(i)]; assert.ok(w.id === 'branch' || w.id === 'goldwood' || (w.desert && (!w.tree || w.tree === kind)), `사막 나무에서 ${w.id}`); }
  }
  for (const [k, o] of G.rocks.entries()) assert.ok(inDesert(o.x, o.z) && rockStone(G.base.rocks + k).desert, '사막 바위는 사막 돌');
  for (const o of [...G.trees, ...G.rocks]) {
    for (const m of DESERT_MOBS) assert.ok(Math.hypot(o.x - m.x, o.z - m.z) > o.r + 0.6, '몬스터 자리를 막지 않음');
    for (const b of DESERT_BOSSES) assert.ok(Math.hypot(o.x - b.x, o.z - b.z) > b.arena, `${b.kind} 싸움터 밖`);
    STOPS.forEach((s, k) => { for (const p of [...(s.sign ? [stopArrive(k)] : []), ...(s.camel ? [stopCamel(s)] : [])]) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > o.r + 0.8, `${s.name} 앞을 막지 않음`); });
  }
  let far = 0;
  for (const [k, f] of G.plants.entries()) {
    assert.equal(WORLD.flowers[G.base.flowers + k], f, '열매 자리는 꽃 목록에 이어서');
    assert.ok(inDesert(f.x, f.z) && !isBlocked(f.x, f.z, 0.2) && MUSH_BY_ID[flowerSpotItem(f)]?.desert, '열매는 걸을 수 있는 사막 땅에');
    if (!reach(f.x, f.z)) far++;
  }
  assert.equal(far, 0, `걸어서 못 가는 선인장 ${far}`);
  assert.ok(FRUIT_HEAL.cactus_fruit.hp > 0 && FRUIT_HEAL.cactus_fruit.mp > 0, '선인장 열매는 먹을 수 있다');
  const t0 = G.base.trees, t = WORLD.trees[t0], r0 = G.base.rocks, rk = WORLD.rocks[r0];
  assert.ok(isBlocked(t.x, t.z)); TREES_DOWN.add(t0); STUMPS_GONE.add(t0); assert.ok(!isBlocked(t.x, t.z), '파낸 밑동은 지나감'); TREES_DOWN.delete(t0); STUMPS_GONE.delete(t0);
  assert.ok(isBlocked(rk.x, rk.z)); ROCKS_GONE.add(r0); assert.ok(!isBlocked(rk.x, rk.z), '깨진 바위는 지나감'); ROCKS_GONE.delete(r0);
  for (const o of OASES) {
    let n = 0;
    for (let a = 0; a < 32; a++) {
      const ux = Math.cos(a * 0.196), uz = Math.sin(a * 0.196), x = o.x + ux * (o.water + 0.7), z = o.z + uz * (o.water + 0.7);
      if (!isBlocked(x, z, 0.4) && waterNear(x, z) === 'oasis' && waterAt(x - ux * 1.6, z - uz * 1.6) === 'oasis') n++;
    }
    assert.ok(n >= 6, `오아시스 ${o.id}: 낚시할 자리 ${n}`);
  }
  for (let n = 0; n < 300; n++) assert.equal(rollFish('oasis').where, 'oasis');
  const of = FISH_ALL.filter((f) => f.where === 'oasis'), db = BUGS_ALL.filter((b) => b.desert);
  for (const r of ['common', 'uncommon', 'rare', 'legend']) assert.ok(of.some((f) => f.rarity === r) && db.some((b) => b.rarity === r), `사막 물고기·곤충 ${r}`);
  // 사막이 닫혀 있으면 도감·박물관·칭호 목록(FISH·BUGS)에 안 들어, 아무도 못 채우는 칸이 안 생긴다
  assert.equal(FISH.some((f) => f.where === 'oasis'), DESERT_READY);
  assert.equal(BUGS.some((b) => b.desert), DESERT_READY);
  for (let n = 0; n < 100; n++) { assert.ok(RELICS.includes(pickFossil(Math.random, RELICS))); assert.ok(!RELICS.includes(pickFossil()), '마을 화석 자리에서는 유물이 안 나온다'); }
  // 마을·숲 건물이 받는 재료 묶음에는 사막 것이 안 섞인다
  const mine = [...['palmwood', 'thornwood', 'dhard', 'dold', 'sandstone', 'duskstone', 'cactus_fruit'], ...of.map((x) => x.id), ...db.map((x) => x.id), ...RELICS.map((x) => x.id)];
  for (const id of mine) {
    const at = Object.entries(MATS).filter(([, m]) => m.has(id));
    assert.ok(at.length >= 1 && at.every(([, m]) => m.age === 3), `${id} 재료 묶음 ${at.map(([k, m]) => `${k}(${m.age})`)}`);
  }
  console.log(`desert.check (채집): ok · 나무 ${G.trees.length} 바위 ${G.rocks.length} 열매 ${G.plants.length} · 물고기 ${of.length} 곤충 ${db.length} 유물 ${RELICS.length}`);
}

// 부산물은 모두 재료로 쓸 수 있다: 묶음 이름이 다른 것과 겹치면 뒤의 것이 덮어쓴다 (선인장 가시가 선인장 열매에 덮였던 일)
{
  const { MATS } = await import('./ages.js');
  const { LOOT } = await import('./loot.js');
  for (const l of LOOT) assert.ok(MATS[l.mat]?.has(l.id), `부산물 ${l.id}: 묶음 이름 ${l.mat} 이 다른 것과 겹침`);
  console.log('desert.check (부산물 재료): ok');
}
