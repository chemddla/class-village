// 안개 늪 지도 점검: node shared/swamp.check.js
import assert from 'node:assert/strict';
import { isBlocked, inField, PORTALS, portalArrive, FIELD, FIELD_BOSS, FIELD_MOBS, PLAYER_RADIUS } from './world.js';
import { inDungeon } from './dungeon.js';
import { inForest, FOREST } from './forest.js';
import { inRace } from './race.js';
import { mapKey } from './house.js';
import { inSwamp, SWAMP, SWAMP_ENTRY, SWAMP_NEST, NEST_WATER, SWAMP_DG, SWAMP_RINGS, SWAMP_PATH, SWAMP_MAP, swampBlocked, swampEdge, swampDepth, swampZone, swampMudAt, inSwampRing, SWAMP_ZONES } from './swamp.js';

// 다른 곳과 겹치지 않음: 깊은 숲 · 들판 · 던전 · 경주장
for (let x = SWAMP.x0 - 3; x <= SWAMP.x1 + 3; x += 3) for (let z = SWAMP.z0 - 3; z <= SWAMP.z1 + 3; z += 3) {
  assert.ok(inSwamp(x, z) && inField(x, z), `늪 자리 (${x}, ${z}) 는 늪이고 들판 쪽`);
  assert.ok(!inForest(x, z) && !inDungeon(x, z) && !inRace(x, z), `늪 자리 (${x}, ${z}) 가 다른 곳과 겹침`);
  assert.equal(mapKey(x, z, true), 'm');
}
for (let x = FOREST.x0 - 3; x <= FOREST.x1 + 3; x += 3) for (let z = FOREST.z0 - 3; z <= FOREST.z1 + 3; z += 3) assert.ok(!inSwamp(x, z), `숲 자리 (${x}, ${z}) 는 늪이 아님`);
assert.ok(Math.abs(SWAMP.x0 - 20) * 100 < 2 ** 31, '좌표가 int32 cm 안');
console.log('swamp.check (자리): ok');

// 포탈: 들판 → 늪(잠금, 숲과 같은 조건), 늪 → 들판. 도착 자리가 비어 있고 서로 이어짐
const toSwamp = PORTALS.find((p) => p.name === '안개 늪'), toField = PORTALS[toSwamp.to];
assert.equal(toSwamp.lock, 'forest');
assert.equal(PORTALS[toField.to], toSwamp);
assert.ok(inField(toSwamp.x, toSwamp.z) && !inForest(toSwamp.x, toSwamp.z) && !inSwamp(toSwamp.x, toSwamp.z), '들판 쪽 포탈은 들판에');
assert.ok(inSwamp(toField.x, toField.z), '늪 쪽 포탈은 늪에');
for (const p of [toSwamp, toField]) assert.ok(!isBlocked(...Object.values(portalArrive(p)).slice(0, 2)), `${p.name} 포탈 앞 도착 자리가 비어 있음`);
assert.ok(Math.hypot(toSwamp.x - FIELD_BOSS.x, toSwamp.z - FIELD_BOSS.z) > FIELD_BOSS.arena + 4, '늪 포탈은 필드보스 싸움터 밖');
assert.ok(FIELD_MOBS.every((m) => Math.hypot(toSwamp.x - m.x, toSwamp.z - m.z) - m.r > 7), '늪 포탈은 들판 몬스터 자리에서 떨어짐');
const forestGate = PORTALS.find((p) => p.lock === 'forest');
assert.ok(Math.hypot(toSwamp.x - forestGate.x, toSwamp.z - forestGate.z) > 6, '숲 포탈과 붙지 않음');
console.log('swamp.check (포탈): ok');

// 걸어서 닿는 곳: 입구에서 둥지·던전 공터·흙길까지, 넓이 (깊은 숲과 비슷)
const start = portalArrive(toField);
const key = (i, j) => i * 8192 + j;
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
assert.ok(reach(SWAMP_NEST.x + NEST_WATER + 3, SWAMP_NEST.z), '입구에서 둥지까지 걸어감');
assert.ok(reach(SWAMP_DG.x, SWAMP_DG.z), '던전 공터까지 걸어감');
for (const p of SWAMP_PATH.slice(0, -1)) assert.ok(reach(p.x, p.z), `흙길 (${p.x.toFixed(0)}, ${p.z.toFixed(0)}) 에 닿음`);
for (let a = 0; a < 32; a++) for (const rr of [NEST_WATER + 1.5, SWAMP_NEST.r - 1]) assert.ok(!swampBlocked(SWAMP_NEST.x + Math.sin(a * Math.PI / 16) * rr, SWAMP_NEST.z + Math.cos(a * Math.PI / 16) * rr, 1.2), '둥지 둘레 비어 있음');
assert.ok(isBlocked(SWAMP_NEST.x, SWAMP_NEST.z), '둥지 가운데는 깊은 물');
for (let a = 0; a < 32; a++) assert.ok(!swampBlocked(SWAMP_DG.x + Math.sin(a * Math.PI / 16) * (SWAMP_DG.r - 1), SWAMP_DG.z + Math.cos(a * Math.PI / 16) * (SWAMP_DG.r - 1), 1), '던전 공터 둘레 비어 있음');
assert.equal(swampZone(SWAMP_DG.x, SWAMP_DG.z), 1, '던전 공터는 버들 웅덩이');
assert.equal(swampZone(SWAMP_NEST.x, SWAMP_NEST.z), 2, '둥지는 안개 수렁');
console.log(`swamp.check (길): ok — 걸을 수 있는 넓이 ${seen.size}m²`);

// 물길: 다리 말고는 건널 수 없음 · 다리는 건널 수 있음 · 구역마다 걸어서 닿는 곳이 있음
for (const R of SWAMP_RINGS) {
  for (let a = -Math.PI / 2; a < Math.PI / 2; a += 0.4 / R.r) {
    const x = SWAMP_ENTRY.x - Math.cos(a) * R.r, z = SWAMP_ENTRY.z + Math.sin(a) * R.r;
    if (swampEdge(x, z) < 0 || R.bridges.some((b) => Math.abs(a - b.a) * R.r < b.w / 2 + 1)) continue;
    assert.ok(swampBlocked(x, z, PLAYER_RADIUS), `물길에 구멍 (반지름 ${R.r}, ${x.toFixed(1)}, ${z.toFixed(1)})`);
  }
  for (const b of R.bridges) {
    for (const dr of [-R.half - 1, 0, R.half + 1]) {
      const x = SWAMP_ENTRY.x - Math.cos(b.a) * (R.r + dr), z = SWAMP_ENTRY.z + Math.sin(b.a) * (R.r + dr);
      assert.ok(reach(x, z) && !inSwampRing(x, z), `다리로 건넘 (반지름 ${R.r}, 방향 ${b.a})`);
    }
  }
}
const zoneArea = [0, 0, 0];
for (const k of seen) { const x = Math.floor(k / 8192 + 0.5), z = k - x * 8192; if (inSwamp(x, z)) zoneArea[swampZone(x, z)]++; }
assert.ok(zoneArea.every((n) => n > 3000), `구역마다 넓이 (${zoneArea.join(' · ')})`);
let mud = 0;
for (const k of seen) { const x = Math.floor(k / 8192 + 0.5), z = k - x * 8192; if (swampMudAt(x, z)) mud++; }
assert.ok(mud / seen.size > 0.12 && mud / seen.size < 0.45, `진흙물이 알맞게 (${(mud / seen.size * 100).toFixed(0)}%)`);
assert.ok(!swampMudAt(SWAMP_ENTRY.x - 3, SWAMP_ENTRY.z) && SWAMP_PATH.every((p) => !swampMudAt(p.x, p.z)), '입구·흙길은 마른 땅');
console.log(`swamp.check (물길·진흙): ok — 구역 ${zoneArea.join(' · ')}m² · 진흙물 ${(mud / seen.size * 100).toFixed(0)}% · 웅덩이 ${SWAMP_MAP.pools.length} · 나무 ${SWAMP_MAP.trees.length}`);

// 늪 몬스터 자리: 구역 안, 기본 레벨이 MONSTERS 와 같고, 도는 길이 비어 있고, 포탈·던전·둥지에서 떨어짐
{
  const { SWAMP_ZONE_KINDS, SWAMP_MONSTERS, SWAMP_MOBS } = await import('./swamp.js');
  const { MONSTERS } = await import('./world.js');
  const { LOOT_OF } = await import('./loot.js');
  for (const ZK of SWAMP_ZONE_KINDS) for (const [k, lv] of ZK.kinds) { assert.equal(MONSTERS[k]?.lv, lv, `${k} 기본 레벨`); assert.ok(LOOT_OF[k], `${k} 부산물`); }
  assert.ok(SWAMP_MONSTERS.length <= SWAMP_ZONE_KINDS.reduce((s, z) => s + z.n, 0), '자리 수 (무리만큼 자리를 뺀다)');
  for (const m of SWAMP_MOBS) {
    const zi = SWAMP_ZONE_KINDS.findIndex((z) => z.kinds.some(([k]) => k === m.kind)), lv = SWAMP_ZONES[zi].lv;
    assert.ok(swampZone(m.x, m.z) === zi && m.lv >= lv[0] && m.lv <= lv[1] && m.lv >= MONSTERS[m.kind].lv, `${m.kind} Lv${m.lv} 자리`);
    for (let a = 0; a < 16; a++) assert.ok(!swampBlocked(m.x + Math.sin(a * Math.PI / 8) * m.r, m.z + Math.cos(a * Math.PI / 8) * m.r, 0.5), `${m.kind} 도는 길`);
    assert.ok(Math.hypot(m.x - SWAMP_ENTRY.x, m.z - SWAMP_ENTRY.z) > 18, '포탈 앞은 비움');
  }
  assert.ok(SWAMP_MOBS.length < 10000, "번호 'n' + 네 자리");
  for (const s of SWAMP_MONSTERS) if (s.mobs[0].kind === 'geomi') assert.ok((s.mobs.length === 2 || s.mobs.length >= 5) && s.mobs[1].kind === 'geomi', '거미는 늘 둘 (무리면 5~8)');
  const n = Object.fromEntries(SWAMP_ZONE_KINDS.flatMap((z) => z.kinds.map(([k]) => k)).map((k) => [k, SWAMP_MOBS.filter((m) => m.kind === k).length]));
  assert.ok(Object.values(n).every((c) => c >= 4), `종류마다 넉넉히 ${JSON.stringify(n)}`);
  console.log(`swamp.check (몬스터): ok · ${SWAMP_MONSTERS.length}자리 ${SWAMP_MOBS.length}마리 ${JSON.stringify(n)}`);
}

// 필드보스 늪지기 만년필: 자는 자리가 비어 있고, 싸움터가 늪 안이며, 보스 이름이 숲 보스와 겹치지 않음
{
  const { SWAMP_BOSSES, SWAMP_MOBS, SWAMP_POND, POND_WATER } = await import('./swamp.js');
  const { FOREST_BOSSES } = await import('./forest.js');
  const { MONSTERS } = await import('./world.js');
  const { LOOT_OF } = await import('./loot.js');
  assert.equal(new Set(SWAMP_BOSSES.map((b) => b.id)).size, SWAMP_BOSSES.length, '늪 보스 이름이 겹치지 않음');
  assert.equal(swampZone(SWAMP_POND.x, SWAMP_POND.z), 1, '연잎 못은 버들 웅덩이');
  assert.ok(isBlocked(SWAMP_POND.x, SWAMP_POND.z), '연잎 못 가운데는 깊은 물');
  for (let a = 0; a < 32; a++) assert.ok(!swampBlocked(SWAMP_POND.x + Math.sin(a * Math.PI / 16) * (POND_WATER + 1.5), SWAMP_POND.z + Math.cos(a * Math.PI / 16) * (POND_WATER + 1.5), 1.2), '연잎 못 물가 둘레 비어 있음');
  assert.ok(Math.hypot(SWAMP_BOSSES[0].x - SWAMP_BOSSES[1].x, SWAMP_BOSSES[0].z - SWAMP_BOSSES[1].z) > SWAMP_BOSSES[0].arena + SWAMP_BOSSES[1].arena + 20, '두 보스 싸움터가 멀리 떨어짐');
  for (const B of SWAMP_BOSSES) {
  assert.equal(MONSTERS[B.kind]?.lv, B.lv, '보스 레벨');
  assert.ok(LOOT_OF[B.kind]?.boss, '보스 부산물');
  assert.ok(!swampBlocked(B.x, B.z, 1.2) && inSwamp(B.x, B.z), '보스 자리 비어 있음');
  assert.ok(![...FOREST_BOSSES.map((b) => b.id), 'b0'].includes(B.id) && /^b\d$/.test(B.id), '보스 이름');
  let open = 0, all = 0;
  for (let a = 0; a < 64; a++) for (let r = 2; r < B.arena; r += 2) { all++; if (!swampBlocked(B.x + Math.sin(a / 64 * Math.PI * 2) * r, B.z + Math.cos(a / 64 * Math.PI * 2) * r, 0.6)) open++; }
  assert.ok(open / all > 0.6, `싸움터가 넉넉히 비어 있음 ${(open / all * 100).toFixed(0)}%`);
  assert.ok(SWAMP_MOBS.every((m) => Math.hypot(m.x - B.x, m.z - B.z) > B.arena - 4), '싸움터 안에 일반 몬스터 없음');
  console.log(`swamp.check (보스 ${B.kind}): ok · 싸움터 빈 곳 ${(open / all * 100).toFixed(0)}%`);
  }
}

// 늪 채집: 나무·바위·풀 자리가 늪 안 걸을 수 있는 곳 둘레에 있고, 늪 목재·돌·풀이 나오며, 쓰러뜨리거나 깨면 지나간다 · 웅덩이에서 늪 물고기
{
  const W = await import('./world.js');
  const { SWAMP_GATHER: G, WORLD, treeWoodKind, rockStone, rollWood, WOOD_BY_ID, MUSH_BY_ID, flowerSpotItem, TREES_DOWN, STUMPS_GONE, ROCKS_GONE, waterNear, waterAt, FISH, BUGS } = W;
  const { SWAMP_MOBS } = await import('./swamp.js');
  assert.ok(G.trees.length >= 60 && G.rocks.length >= 50 && G.plants.length >= 60, `늪 채집 수 ${G.trees.length}/${G.rocks.length}/${G.plants.length}`);
  for (const [k, t] of G.trees.entries()) {
    assert.equal(WORLD.trees[G.base.trees + k], t);
    assert.ok(inSwamp(t.x, t.z) && ['willow', 'deadwood'].includes(treeWoodKind(G.base.trees + k)), '늪 나무');
    for (let n = 0; n < 10; n++) { const w = WOOD_BY_ID[rollWood(G.base.trees + k)]; assert.ok(w.id === 'branch' || w.id === 'goldwood' || w.tree === treeWoodKind(G.base.trees + k) || (!w.tree && w.forest), '늪 나무에서 늪 목재 (보통·희귀는 숲 원목·숲 고목)'); }
  }
  for (const [k, o] of G.rocks.entries()) assert.ok(inSwamp(o.x, o.z) && rockStone(G.base.rocks + k).swamp, '늪 바위는 늪 돌');
  for (const o of [...G.trees, ...G.rocks]) for (const m of SWAMP_MOBS) assert.ok(Math.hypot(o.x - m.x, o.z - m.z) > m.r + 1, '몬스터 도는 길을 막지 않음');
  for (const [k, f] of G.plants.entries()) {
    assert.equal(WORLD.flowers[G.base.flowers + k], f, '늪 풀 자리는 꽃 목록 뒤에');
    assert.ok(inSwamp(f.x, f.z) && !isBlocked(f.x, f.z, 0.2) && MUSH_BY_ID[flowerSpotItem(f)]?.swamp, '늪 풀은 걸을 수 있는 늪 땅에');
  }
  assert.ok(G.plants.some((f) => f.m === 'reed_lotus') && G.plants.some((f) => f.m === 'reed_root'), '연꽃·연근 자리');
  const t0 = G.base.trees, t = WORLD.trees[t0];
  assert.ok(isBlocked(t.x, t.z) && isBlocked(t.x + t.r + 0.1, t.z), '늪 나무는 막힘');
  TREES_DOWN.add(t0); assert.ok(!isBlocked(t.x + t.r + 0.1, t.z), '쓰러진 늪 나무는 밑동만');
  STUMPS_GONE.add(t0); assert.ok(!isBlocked(t.x, t.z), '파낸 밑동은 지나감');
  TREES_DOWN.delete(t0); STUMPS_GONE.delete(t0);
  const r0 = G.base.rocks, rk = WORLD.rocks[r0];
  assert.ok(isBlocked(rk.x, rk.z)); ROCKS_GONE.add(r0); assert.ok(!isBlocked(rk.x, rk.z), '깨진 늪 바위는 지나감'); ROCKS_GONE.delete(r0);
  // 낚시: 웅덩이 물가에 서서 앞으로 던지면 늪 물고기
  let fishable = 0;
  for (const p of SWAMP_MAP.pools) {
    for (let a = 0; a < 16; a++) {
      const ux = Math.cos(a / 16 * Math.PI * 2), uz = Math.sin(a / 16 * Math.PI * 2);
      const sx = p.x + ux * (p.r + 0.6), sz = p.z + uz * (p.r + 0.6);
      if (isBlocked(sx, sz)) continue;
      assert.equal(waterNear(sx, sz), 'swamp');
      if (waterAt(sx - ux * 1.6, sz - uz * 1.6) === 'swamp') { fishable++; break; }
    }
  }
  assert.ok(fishable >= SWAMP_MAP.pools.length - 1, `낚시할 수 있는 웅덩이 ${fishable}/${SWAMP_MAP.pools.length}`);
  const sf = FISH.filter((f) => f.where === 'swamp'), sb = BUGS.filter((b) => b.swamp);
  for (const r of ['common', 'uncommon', 'rare', 'legend']) assert.ok(sf.some((f) => f.rarity === r) && sb.some((b) => b.rarity === r), `늪 물고기·곤충 ${r}`);
  assert.ok(sb.every((b) => b.forest), '늪 곤충은 숲 곤충 재료로도');
  console.log(`swamp.check (채집): ok · 나무 ${G.trees.length} 바위 ${G.rocks.length} 풀 ${G.plants.length} · 낚시 웅덩이 ${fishable}/${SWAMP_MAP.pools.length}`);
}

// 장어 가죽 전기 손잡이: up 'zap' 은 저장(upList)에 남고, 도구 목록엔 안 들며, 레벨·작업장 레벨을 본다 · 연근은 먹을 수 있다
{
  const { upList, elemMult, FRUIT_HEAL } = await import('./world.js');
  const { RECIPE_BY_ID, cannotMake } = await import('./shop.js');
  assert.deepEqual(upList('axe,zap,nope'), ['axe', 'zap']);
  const r = RECIPE_BY_ID.zapGrip;
  const bag = new Map([['loot_eelskin', 8], ['willow', 10], ['shellstone', 6], ['loot_ink', 4]]);
  const base = { bag, own: [], lv: 33, job: 'warrior', smith: 7, shop: 0, money: 0, up: [] };
  assert.equal(cannotMake(r, base), '');
  assert.ok(cannotMake(r, { ...base, lv: 32 }).includes('33'), '레벨 모자람');
  assert.ok(cannotMake(r, { ...base, smith: 6 }).includes('작업장'), '작업장 레벨 모자람');
  assert.ok(cannotMake(r, { ...base, up: ['zap'] }), '이미 달았음');
  assert.equal(elemMult('electric', 'water'), 2);
  assert.ok(FRUIT_HEAL.reed_root.hp > 0);
  console.log('swamp.check (전기 손잡이·연근): ok');
}
