// 들판 던전 자가 점검: node shared/dungeon.check.js
import assert from 'node:assert/strict';
import { isBlocked, inField, FIELD_DG_GATE, FIELD_MONSTERS, FIELD_MAP, portalArrive, PORTALS } from './world.js';
import { inRace } from './race.js';
import {
  DG, DG_SLOTS, DG_LONG, DG_ZONES, DG_LINKS, DG_MOBS, DG_OPEN, dgSlot, inDungeon, dgWorld, dgZoneAt, dgMobId, dgMobOf, DUNGEONS,
  dgOpenMask, dgReach, dgExitPortal, dgArrive, dgMudAt, dgBridgeAt, PARAO_ROOM,
} from './dungeon.js';

const AG = DUNGEONS[0]; // 애기곰의 숲길
const dgZoneMobs = (g) => AG.zoneMobs[g];
const DG_GATES = AG.links.length; // 한 줄 던전이라 문 수 = 길목 수
const first = (n) => (1 << n) - 1; // 앞에서부터 길목 n 개가 열림
const openAll = () => DG_OPEN.fill(first(DG_GATES));
const closeAll = () => DG_OPEN.fill(1);

// 칸: 들판·경주장과 겹치지 않고, 좌표가 cm int16(±327m) 안
for (let k = 0; k < DG_SLOTS.length; k++) {
  for (const zn of DG_ZONES) {
    const w = dgWorld(k, zn.dx, zn.dz);
    assert.equal(dgSlot(w.x, w.z), k, `${k}번 칸 ${zn.name} 은 그 칸`);
    assert.ok(inField(w.x, w.z), '던전도 들판으로 친다');
    assert.ok(!inRace(w.x, w.z), '경주장과 겹치지 않음');
    for (const [x, z] of [[w.x + zn.r, w.z + zn.r], [w.x - zn.r, w.z - zn.r]]) {
      assert.ok(Math.abs(x) * 100 < 32767 && Math.abs(z) * 100 < 32767, 'cm int16 안');
      assert.ok(z > DG_LONG.z0 && z < DG_LONG.z1, `${zn.name} 이 칸 z 범위 안`);
      assert.ok(Math.abs(x - DG_SLOTS[k]) < DG.half, `${zn.name} 이 칸 x 범위 안`);
    }
  }
}
for (let a = 0; a < DG_SLOTS.length; a++) for (let b = a + 1; b < DG_SLOTS.length; b++) assert.ok(Math.abs(DG_SLOTS[a] - DG_SLOTS[b]) >= 2 * DG.half, '칸끼리 겹치지 않음');
assert.ok(!inDungeon(0, 224), '들판 가운데는 던전이 아님');
assert.ok(DG_SLOTS[0] - DG.half > 101 + 10, '들판 둘레 숲(가운데에서 101m)과 떨어짐');

// 구역 가운데는 다닐 수 있고, 구역 밖 숲은 막힘
openAll();
for (let k = 0; k < DG_SLOTS.length; k++) {
  for (const [g, zn] of DG_ZONES.entries()) {
    const w = dgWorld(k, zn.dx, zn.dz);
    assert.ok(!isBlocked(w.x, w.z), `${zn.name} 가운데`);
    assert.equal(dgZoneAt(w.x, w.z), g);
    assert.ok(isBlocked(w.x + zn.r + 3, w.z), `${zn.name} 동쪽 숲`);
  }
}

// 길목: 문이 열리면 지나가고 닫히면 막힘. 0번 문은 늘 열림
for (const [g, L] of DG_LINKS.entries()) {
  const w = dgWorld(0, L.gx, L.gz);
  DG_OPEN[0] = first(g + 1);
  assert.ok(!isBlocked(w.x, w.z), `${g}번 문 열림`);
  DG_OPEN[0] = first(g);
  if (g > 0) assert.ok(isBlocked(w.x, w.z), `${g}번 문 닫힘`);
  const side = dgWorld(0, L.gx + L.uz * 3.5, L.gz - L.ux * 3.5);
  assert.ok(isBlocked(side.x, side.z), `${g}번 길목 옆은 숲`);
}

// 입구에서 끝(곰굴)까지 실제로 걸어갈 수 있다 (문이 다 열렸을 때 · 0.5m 칸 넓이 우선 찾기)
function reach(slot, from, to) {
  const S = 0.5;
  const key = (i, j) => `${i},${j}`;
  const seen = new Set([key(0, 0)]);
  const q = [[0, 0]];
  const o = dgWorld(slot, from.dx, from.dz);
  const t = dgWorld(slot, to.dx, to.dz);
  while (q.length) {
    const [i, j] = q.shift();
    const x = o.x + i * S;
    const z = o.z + j * S;
    if (Math.hypot(x - t.x, z - t.z) < 1) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = key(i + di, j + dj);
      if (seen.has(n) || isBlocked(x + di * S, z + dj * S)) continue;
      seen.add(n);
      q.push([i + di, j + dj]);
    }
  }
  return false;
}
openAll();
assert.ok(reach(0, DG_ZONES[0], DG_ZONES.at(-1)), '입구에서 곰굴까지 걸어갈 수 있음');
closeAll();
assert.ok(reach(0, DG_ZONES[0], DG_ZONES[1]), '처음에는 1구역까지 갈 수 있음');
assert.ok(!reach(0, DG_ZONES[1], DG_ZONES[2]), '처음에는 2구역으로 못 감');

// 몬스터 도는 길은 모두 다닐 수 있고, 자기 구역 빈터 안 · 이름은 칸마다 겹치지 않고 되돌려 찾을 수 있다
openAll();
const ids = new Set();
for (let k = 0; k < DG_SLOTS.length; k++) {
  DG_MOBS.forEach((m, i) => {
    const zn = DG_ZONES[m.zone];
    for (let a = 0; a < 8; a++) {
      const lx = m.dx + Math.sin(a * Math.PI / 4) * m.r;
      const lz = m.dz + Math.cos(a * Math.PI / 4) * m.r;
      const w = dgWorld(k, lx, lz);
      assert.ok(!isBlocked(w.x, w.z, 0.5), `${zn.name} ${m.kind} 도는 길`);
      if (!m.boss) assert.ok(Math.hypot(lx - zn.dx, lz - zn.dz) < zn.r - 2, `${zn.name} ${m.kind} 는 빈터 안쪽`); // 보스는 굴 속 (DG_DEN)
    }
    const id = dgMobId(k, i);
    assert.ok(/^[a-z][0-9]{1,4}$/.test(id), '서버 monId 꼴');
    assert.ok(!ids.has(id));
    ids.add(id);
    assert.deepEqual(dgMobOf(id), { slot: k, i, mob: m, D: AG });
  });
}
assert.equal(dgMobOf('f3'), null);
assert.equal(dgMobOf('d999'), null);
assert.ok(DG_MOBS.length < 100, '칸마다 몬스터 100마리 안쪽');
for (let g = 1; g < DG_GATES; g++) assert.ok(dgZoneMobs(g).length > 0, `${g}구역에 몬스터가 있음`);

// 열린 문 수: 앞 구역부터 차례로
const dead = new Set();
assert.equal(dgOpenMask(AG, dead), first(1));
for (const i of dgZoneMobs(2)) dead.add(i);
assert.equal(dgOpenMask(AG, dead), first(1), '1구역을 건너뛰고 2구역만 잡아도 안 열림');
for (const i of dgZoneMobs(1)) dead.add(i);
assert.equal(dgOpenMask(AG, dead), first(3));
for (const g of [3, 4]) for (const i of dgZoneMobs(g)) dead.add(i);
assert.equal(dgOpenMask(AG, dead), first(DG_GATES));
assert.deepEqual([...dgReach(AG, first(3))], [0, 1, 2, 3], '열린 문까지만 닿음');
closeAll();

// 포탈: 도착 자리는 다닐 수 있고, 들판 입구 포탈은 들판 몬스터 자리·나무와 떨어져 있다
for (let k = 0; k < DG_SLOTS.length; k++) {
  const p = dgExitPortal(k);
  const a = dgArrive(p);
  assert.ok(!isBlocked(a.x, a.z), '나가는 포탈 앞');
  assert.ok(!isBlocked(p.x, p.z), '나가는 포탈 가운데');
  assert.equal(dgZoneAt(a.x, a.z), 0, '들어오면 입구 구역');
}
{
  const a = portalArrive(FIELD_DG_GATE);
  assert.ok(!isBlocked(a.x, a.z), '들판 던전 포탈 앞');
  assert.ok(!isBlocked(FIELD_DG_GATE.x, FIELD_DG_GATE.z), '들판 던전 포탈 가운데');
  assert.ok(!inDungeon(FIELD_DG_GATE.x, FIELD_DG_GATE.z));
  for (const s of FIELD_MONSTERS) assert.ok(Math.hypot(s.x - FIELD_DG_GATE.x, s.z - FIELD_DG_GATE.z) > s.r + 5, '들판 몬스터 자리와 떨어짐');
  for (const c of FIELD_MAP.colliders) if (c.r > 0.3) assert.ok(Math.hypot(c.x - a.x, c.z - a.z) > c.r + 1, '도착 자리 둘레는 비어 있음');
  for (const p of PORTALS) assert.ok(Math.hypot(p.x - FIELD_DG_GATE.x, p.z - FIELD_DG_GATE.z) > 20);
}
console.log('dungeon.check: ok');

// 난이도: 입장 레벨 5·10·15·20 · 몬스터 레벨은 입장 레벨부터 · 능력치 한도(MON_TOP_LV) 안
import { DG_DIFFS, dgMobLv, dgDiffOk } from './dungeon.js';
import { MON_TOP_LV, monsterStats } from './world.js';
assert.deepEqual(AG.lv, [5, 10, 15, 20]);
assert.deepEqual(DG_DIFFS.map((D) => D.name), ['쉬움', '보통', '어려움', '매우 어려움']);
DG_DIFFS.forEach((D, d) => {
  const lvs = DG_MOBS.map((_, i) => dgMobLv(AG, i, d));
  assert.equal(Math.min(...lvs), AG.lv[d], `${D.name} 가장 낮은 몬스터는 입장 레벨`);
  assert.ok(Math.max(...lvs) <= MON_TOP_LV, `${D.name} 몬스터 레벨 한도`);
  for (const [i, m] of DG_MOBS.entries()) assert.equal(monsterStats(m.kind, dgMobLv(AG, i, d)).lv, dgMobLv(AG, i, d));
});
for (const [i, m] of DG_MOBS.entries()) for (const [j, n] of DG_MOBS.entries()) if (n.zone > m.zone) assert.ok(n.up >= m.up || n.zone === m.zone, '깊은 구역일수록 레벨이 낮지 않음');
assert.ok(dgDiffOk(0) && dgDiffOk(3) && !dgDiffOk(4) && !dgDiffOk(-1) && !dgDiffOk(1.5));
console.log('dungeon.check (난이도): ok');

// 출발 전에는 0번 문도 닫혀 입구에 갇혀 있고, 출발하면 1구역까지 · 정예 · 사람 수 배수
import { dgCrowd, dgMobMul, DG_ELITE, DG_MAX, dgXpRate, DG_XP } from './dungeon.js';
assert.deepEqual([0, 1, 2, 3].map((d) => dgXpRate(0, d)), [1, 1, DG_XP.mul, DG_XP.mul], '애기곰의 숲길은 어려움(Lv15)부터 경험치가 준다');
assert.ok([1, 2].every((k) => [0, 1, 2, 3].every((d) => dgXpRate(k, d) === DG_XP.mul)));
DG_OPEN.fill(0);
assert.ok(!reach(0, DG_ZONES[0], DG_ZONES[1]), '출발 전에는 1구역으로 못 감');
assert.equal(dgOpenMask(AG, new Set(), false), 0);
assert.equal(dgOpenMask(AG, new Set(), true), 1);
DG_OPEN.fill(1);
assert.ok(reach(0, DG_ZONES[0], DG_ZONES[1]), '출발하면 1구역까지 감');
DG_OPEN.fill(0);
assert.deepEqual([1, 2, 3, 4].map(dgCrowd), [1, 1.5, 2, 2.5]);
assert.equal(dgCrowd(9), dgCrowd(DG_MAX));
const elites = DG_MOBS.flatMap((m, i) => (m.elite ? [i] : []));
assert.equal(elites.length, 1, '정예는 하나');
assert.equal(DG_MOBS[elites[0]].zone, 3, '정예는 3구역');
assert.equal(dgMobMul(AG, elites[0], 2), DG_ELITE.hp * 1.5);
assert.equal(dgMobMul(AG, 0, 1), 1);
console.log('dungeon.check (출발·정예·사람 수): ok');

// 보스: 곰굴에 애기곰 하나 · 난이도마다 Lv 10·15·20·25 · 보스는 문 수를 세지 않는다 (곰굴은 마지막 구역)
import { DG_BOSS, DG_BOSS_ZONE } from './dungeon.js';
assert.equal(DG_MOBS.filter((m) => m.boss).length, 1, '보스는 하나');
assert.equal(DG_MOBS[DG_BOSS].kind, 'aegom');
assert.equal(DG_MOBS[DG_BOSS].zone, DG_BOSS_ZONE);
assert.equal(DG_BOSS_ZONE, DG_GATES, '곰굴은 마지막 구역 (뒤에 문이 없다)');
assert.deepEqual(DG_DIFFS.map((_, d) => dgMobLv(AG, DG_BOSS, d)), [10, 15, 20, 25]);
assert.equal(monsterStats('aegom', 25).hp, 3060, '매우 어려움 애기곰 체력 (설계 문서 4장)');
assert.ok(monsterStats('aegom', 20).hp > monsterStats('chul', 20).hp * 1.3, '같은 Lv20 이면 철필통대장보다 단단 (2026-12-13 철필통대장을 메인 퀘스트 필드보스답게 올려 2배 → 1.3배)');
{
  const all = new Set(DG_MOBS.map((_, i) => i).filter((i) => i !== DG_BOSS));
  assert.equal(dgOpenMask(AG, all), first(DG_GATES), '구역 몬스터를 다 잡으면 곰굴까지 열림 (보스는 세지 않음)');
}
{ // 애기곰은 굴 속에서 자고, 몸(반지름 약 1m)이 들어갈 만큼 굴이 넓다 · 굴 뒤는 막힘
  const b = DG_MOBS[DG_BOSS], cave = DG_ZONES[DG_BOSS_ZONE];
  for (let k = 0; k < DG_SLOTS.length; k++) {
    const w = dgWorld(k, b.dx, b.dz);
    assert.ok(!isBlocked(w.x, w.z, 0.6), '애기곰 자리는 굴 속, 막히지 않음');
    assert.ok(Math.hypot(b.dx - cave.dx, b.dz - cave.dz) > cave.r - 1.5, '애기곰은 빈터 가장자리 굴 안쪽');
    const back = dgWorld(k, cave.dx, cave.dz - 15);
    assert.ok(isBlocked(back.x, back.z, 0.35), '굴 뒤 바위는 막힘');
  }
}
console.log('dungeon.check (보스): ok');

// 탈출 포탈: 곰굴 빈터 안, 걸어서 닿는 자리 · 문 앞 도착 자리도 막히지 않음
import { dgClearPortal, dungeonBlocked } from './dungeon.js';
for (let k = 0; k < DG_SLOTS.length; k++) {
  const p = dgClearPortal(k);
  assert.ok(!dungeonBlocked(p.x, p.z), `칸 ${k} 탈출 포탈 자리가 막힘`);
  assert.ok(!dungeonBlocked(p.x + Math.sin(p.rot) * 2, p.z + Math.cos(p.rot) * 2), `칸 ${k} 탈출 포탈 앞이 막힘`);
}
console.log('dungeon.check (탈출 포탈): ok');

// 던전 부산물·보상 상자: 애기곰 털은 모든 난이도 · 발톱은 어려움부터 · 상자는 던전마다, 난이도마다 더 많이
import { rollLoot, bossExtraLoot, LOOT, LOOT_BY_ID, LOOT_OF, dgBoxId, dgBoxDiff, dgBoxKind, rollDgBox, DG_BOXES } from './loot.js';
assert.deepEqual(rollLoot('aegom'), ['loot_bearfur', 3], '털은 늘 3개');
assert.deepEqual(DG_DIFFS.map((_, d) => bossExtraLoot('aegom', d)), [[], [['loot_bearfur', 1]], [['loot_bearfur', 3], ['loot_bearclaw', 2]], [['loot_bearfur', 5], ['loot_bearclaw', 3]]], '털은 난이도마다 더 · 발톱은 어려움부터');
assert.deepEqual(bossExtraLoot('chul', 3), [], '철필통대장은 발톱 없음');
assert.ok(LOOT_BY_ID.loot_bearclaw && LOOT_BY_ID.loot_bearfur);
assert.equal(new Set(LOOT.map((l) => l.id)).size, LOOT.length, '부산물 id 겹침');
for (const k of Object.keys(MONSTERS)) assert.ok(LOOT_OF[k], `${k} 부산물 없음`); // 몬스터마다 부산물이 하나씩
for (const k of ['mulgam', 'udu', 'daram', 'eomgom', 'manyeon', 'akeo', 'gaemi', 'parao']) assert.deepEqual(rollLoot(k), [LOOT_OF[k].id, 3], `${k} 보스 부산물`);
assert.ok(DG_DIFFS.every((_, d) => bossExtraLoot('eomgom', d)[0]?.[0] === 'loot_goldacorn'), '엄마곰이 황금 도토리도 (도토리 굴 몫)');
assert.equal(DG_BOXES.length, ALL_DG.length, '던전마다 보상 상자');
assert.equal(dgBoxId(2), 'dgbox2', '애기곰 상자 이름은 저장된 것 그대로');
for (let kind = 0; kind < ALL_DG.length; kind++) {
  for (let d = 0; d < DG_DIFFS.length; d++) {
    assert.equal(dgBoxDiff(dgBoxId(d, kind)), d);
    assert.equal(dgBoxKind(dgBoxId(d, kind)), kind);
    for (let i = 0; i < 50; i++) {
      const g = rollDgBox(d, Math.random, kind);
      assert.ok(typeof g.item === 'string' && g.n >= 1, '물건 하나');
      assert.ok(g.money >= DG_BOXES[kind].money[d][0] - 10 && g.money <= DG_BOXES[kind].money[d][1] + 10, '돈 범위');
      assert.equal(g.xp, DG_BOXES[kind].xp[d]);
    }
  }
}
assert.equal(dgBoxDiff('gift'), -1);
assert.equal(dgBoxDiff('dgbox7_1'), -1, '없는 던전 상자');
console.log('dungeon.check (던전 부산물·보상 상자): ok');

// 개울: 물에는 못 들어가고 돌다리 위로만 건넌다 · 문이 다 열리면 입구에서 곰굴까지 걸어서 닿는다 · 몬스터 자리는 물 밖
import { DG_CREEK, creekPoint, creekHalf, DG_OPEN as OPEN2 } from './dungeon.js';
{
  const k = 0, sx = DG_SLOTS[k];
  const at = ([lx, lz]) => [sx + lx, DG.z + lz];
  const b = DG_CREEK.bridge;
  assert.ok(!dungeonBlocked(...at(creekPoint(b.t, 0))), '돌다리 가운데는 지나감');
  for (const dt of [-4, 4]) assert.ok(dungeonBlocked(...at(creekPoint(b.t + dt, 0))), `다리 옆(${dt}m) 물은 막힘`);
  for (const i of DG_MOBS.keys()) assert.ok(!dungeonBlocked(sx + DG_MOBS[i].dx, DG.z + DG_MOBS[i].dz, 0.5), `몬스터 ${i} 자리가 막힘`);
  // 문 다 열고 걸어서 닿는지 (0.5m 칸으로 퍼져 나가기)
  const keep = OPEN2[k]; OPEN2[k] = first(DG_GATES);
  const S = 0.5, key = (i, j) => i * 10000 + j;
  const start = [Math.round(DG_ZONES[0].dx / S), Math.round(DG_ZONES[0].dz / S)];
  const seen = new Set([key(...start)]); const q = [start];
  while (q.length) {
    const [i, j] = q.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj, kk = key(ni, nj);
      if (seen.has(kk) || dungeonBlocked(sx + ni * S, DG.z + nj * S)) continue;
      seen.add(kk); q.push([ni, nj]);
    }
  }
  const reach = (lx, lz) => seen.has(key(Math.round(lx / S), Math.round(lz / S)));
  const boss = DG_ZONES.at(-1);
  assert.ok(reach(boss.dx, boss.dz), '입구에서 곰굴까지 걸어서 닿음 (돌다리로 개울을 건넘)');
  // 다리를 없애면 못 건넘 (다리가 정말 유일한 길인지)
  const half = b.half; b.half = -9;
  seen.clear(); seen.add(key(...start)); q.push(start);
  while (q.length) {
    const [i, j] = q.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj, kk = key(ni, nj);
      if (seen.has(kk) || dungeonBlocked(sx + ni * S, DG.z + nj * S)) continue;
      seen.add(kk); q.push([ni, nj]);
    }
  }
  assert.ok(!reach(boss.dx, boss.dz), '다리가 없으면 개울을 못 건넘');
  b.half = half; OPEN2[k] = keep;
  assert.ok(creekHalf(b.t) * 2 < 4, '다리 길이가 알맞음');
}
console.log('dungeon.check (개울·돌다리): ok');

// ── 클리어 기록 (dc): 던전마다 4비트, 애기곰의 숲길 매우 어려움을 깨야 깊은 숲이 열림 ──
import { dgClearBit, dgCleared, forestOpen, swampOpen, DC_MAX } from './dungeon.js';
{
  const all = [0, 1, 2, 3, 4].flatMap((g) => DG_DIFFS.map((_, d) => dgClearBit(g, d)));
  assert.equal(new Set(all).size, all.length, '던전·난이도마다 비트가 다름');
  assert.ok(all.every((b) => b > 0 && b <= DC_MAX), '비트가 uint32 안');
  assert.equal(Math.min(DC_MAX, dgClearBit(4, 0)), dgClearBit(4, 0), '저장 한도에 잘려 다른 던전 비트로 바뀌지 않음');
  let dc = 0;
  for (let d = 0; d < DG_DIFFS.length - 1; d++) { dc |= dgClearBit(0, d); assert.ok(!forestOpen(dc), '매우 어려움 전에는 숲이 닫힘'); }
  dc |= dgClearBit(1, DG_DIFFS.length - 1);
  assert.ok(!forestOpen(dc), '다른 던전 매우 어려움으로는 안 열림');
  dc |= dgClearBit(0, DG_DIFFS.length - 1);
  assert.ok(forestOpen(dc) && dgCleared(dc, 0, 0) && !dgCleared(dc, 2, 0), '애기곰의 숲길 매우 어려움을 깨면 열림');
  assert.ok(!forestOpen(0) && !forestOpen(undefined), '기록이 없으면 닫힘');
  // 안개 늪 (2027-01-02): 엄마곰의 굴 매우 어려움 · 늪이 숲과 함께 열리던 때 왕악어를 이미 깬 학생은 그대로 들어간다
  let bear = dgClearBit(0, DG_DIFFS.length - 1);
  for (let d = 0; d < DG_DIFFS.length - 1; d++) { bear |= dgClearBit(1, d); assert.ok(!swampOpen(bear), '엄마곰의 굴 매우 어려움 전에는 늪이 닫힘'); }
  assert.ok(swampOpen(bear | dgClearBit(1, DG_DIFFS.length - 1)) && swampOpen(dgClearBit(2, 0)) && !swampOpen(dgClearBit(3, 0)) && !swampOpen(0) && !swampOpen(undefined));
}
console.log('dungeon.check (클리어 기록): ok');

// ── 던전마다 (엄마곰의 굴 …): 칸 안에 들어감 · 구역 이름·몬스터 종류 · 보스 하나는 마지막 구역 · 구역이 걸어서 이어짐 · 입구 포탈 자리 ──
import { DUNGEONS as ALL_DG, dgEntryLv, dgLvRange, DG_KIND } from './dungeon.js';
import { MONSTERS, dgGateOf, isBlocked as worldBlocked } from './world.js';
for (const [kind, D] of ALL_DG.entries()) {
  assert.equal(D.id, kind, `${D.name} 차례`);
  assert.equal(D.lv.length, DG_DIFFS.length, `${D.name} 난이도마다 입장 레벨`);
  for (const zn of D.zones) {
    assert.ok(Math.abs(zn.dx) + zn.r < DG.half - 1, `${D.name} ${zn.name} 칸 폭 안`);
    assert.ok(DG.z + zn.dz - zn.r > DG_LONG.z0 && DG.z + zn.dz + zn.r < DG_LONG.z1, `${D.name} ${zn.name} 칸 길이 안`);
  }
  for (const m of D.mobs) assert.ok(MONSTERS[m.kind], `${D.name} 몬스터 ${m.kind} 있음`);
  assert.equal(D.mobs.filter((m) => m.boss).length, 1, `${D.name} 보스 하나`);
  assert.equal(D.mobs[D.boss].zone, D.bossZone, `${D.name} 보스는 마지막 구역`);
  for (const L of D.links) for (const g of L.need ?? []) assert.ok(D.zoneMobs[g].length > 0, `${D.name} ${g}구역에 몬스터`);
  assert.ok(dgLvRange(D, DG_DIFFS.length - 1)[1] <= MON_TOP_LV, `${D.name} 몬스터 레벨 한도`);
  for (let d = 1; d < D.lv.length; d++) assert.ok(dgEntryLv(kind, d) > dgEntryLv(kind, d - 1), `${D.name} 입장 레벨이 오름`);
  // 칸 0 에 이 던전을 펼치고 문을 모두 열면 입구에서 보스방까지 걸어서 이어짐 (몬스터 자리도 막히지 않음)
  const keep = [DG_KIND[0], DG_OPEN[0]];
  DG_KIND[0] = kind; DG_OPEN[0] = first(D.links.length);
  const sx = DG_SLOTS[0];
  const S = 0.5, key = (i, j) => `${i},${j}`;
  const start = [Math.round((sx + D.exit.dx) / S), Math.round((DG.z + D.exit.dz - 2) / S)];
  const seen = new Set([key(...start)]), q = [start];
  while (q.length) {
    const [i, j] = q.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj, k = key(ni, nj);
      if (seen.has(k) || worldBlocked(ni * S, nj * S, 0.3)) continue;
      seen.add(k); q.push([ni, nj]);
    }
  }
  for (const zn of D.zones) if (!D.blocks?.some((b) => b.dx === zn.dx && b.dz === zn.dz)) assert.ok(seen.has(key(Math.round((sx + zn.dx) / S), Math.round((DG.z + zn.dz) / S))), `${D.name} ${zn.name} 까지 걸어감`); // 한가운데 그루터기가 있는 구역은 아래 '갈라지는 던전' 이 본다
  for (const m of D.mobs) assert.ok(!dungeonBlocked(sx + m.dx, DG.z + m.dz, 0.5) || m.boss, `${D.name} ${m.kind} 자리 비어 있음`);
  [DG_KIND[0], DG_OPEN[0]] = keep;
  // 들어가는 포탈: 그 맵의 걸을 수 있는 곳, 포탈 앞(나오는 자리)이 비어 있음
  const g = dgGateOf(kind);
  assert.ok(!worldBlocked(g.x + Math.sin(g.rot) * 2, g.z + Math.cos(g.rot) * 2, 0.4), `${D.name} 들어가는 포탈 앞이 비어 있음`);
}
assert.equal(new Set(ALL_DG.map((D) => D.key)).size, ALL_DG.length, '던전 이름표가 겹치지 않음');
console.log('dungeon.check (던전마다): ok');

// ── 갈라지는 던전 (엄마곰의 굴 · 왕악어의 연꽃 늪): 실제로 걸어서 닿는 구역이 dgReach 와 같다 · 갈림길 순서 자유 · 진짜 샛길 하나로만 늑대 길에 ──
{
  let D = ALL_DG[1];
  const sx = DG_SLOTS[0];
  assert.deepEqual(D.ways, [5, 6, 7]);
  // 구역끼리 겹치거나 길목이 다른 구역에 닿으면 문을 돌아서 갈 수 있다
  for (const { zones } of [ALL_DG[1], ALL_DG[2]]) zones.forEach((a, i) => zones.forEach((b, j) => { if (j > i) assert.ok(Math.hypot(a.dx - b.dx, a.dz - b.dz) > a.r + b.r + 2, `${a.name}·${b.name} 떨어짐`); }));
  const keep = [DG_KIND[0], DG_OPEN[0]];
  DG_KIND[0] = 1;
  const walk = (mask) => { // 입구에서 걸어서 닿는 구역 (0.5m 칸)
    DG_OPEN[0] = mask;
    const got = new Set(), seen = new Set(), q = [[Math.round(D.zones[0].dx * 2), Math.round(D.zones[0].dz * 2)]];
    while (q.length) {
      const [i, j] = q.pop(), k = `${i},${j}`;
      if (seen.has(k) || dungeonBlocked(sx + i / 2, DG.z + j / 2)) continue;
      seen.add(k);
      const g = dgZoneAt(sx + i / 2, DG.z + j / 2);
      if (g >= 0) got.add(g);
      q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    return [...got].sort((a, b) => a - b);
  };
  const reach = (mask) => [...dgReach(D, mask)].sort((a, b) => a - b);
  for (const way of D.ways) for (const order of [[1, 2, 3, 8], [1, 3, 2, 8]]) {
    const dead = new Set(D.zoneMobs[way]);
    const at = (started = true) => { const m = dgOpenMask(D, dead, started, way); assert.deepEqual(walk(m), reach(m), `샛길 ${way}: 걸어서 닿는 곳 = dgReach`); return reach(m); };
    assert.deepEqual(at(false), [0], '출발 전에는 입구에 갇힘');
    const want = [[0, 1], [0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3, 4, 5, 6, 7, 8], D.zones.map((_, g) => g)];
    want.forEach((w, n) => {
      if (n) for (const i of D.zoneMobs[order[n - 1]]) dead.add(i);
      assert.deepEqual(at(), w, `샛길 ${way}, ${order} 가운데 ${n}곳 비움`);
    });
    const mask = dgOpenMask(D, new Set(), true, way) | first(5); // 고목 마당까지 열고 진짜 샛길만 막아 보면 늑대 길에 못 간다
    const only = D.links.findIndex((L) => L.way && L.a === way);
    assert.ok(!walk(mask & ~(1 << only)).includes(8), '가짜 샛길로는 늑대 길에 못 감');
  }
  // 연꽃 늪: 고리는 어느 쪽부터 돌아도 되고, 둔덕(5·6)은 안 비워도 되고, 셋을 다 비워야 보스 섬 다리가 떠오름
  D = ALL_DG[2];
  DG_KIND[0] = 2;
  const ring = [0, 1, 2, 3, 4, 5, 6];
  for (const order of [[1, 2, 4, 3], [1, 3, 4, 2], [1, 4, 3, 2]]) {
    const dead = new Set();
    const at = (started = true) => { const m = dgOpenMask(D, dead, started); assert.deepEqual(walk(m), reach(m), '연꽃 늪: 걸어서 닿는 곳 = dgReach'); return reach(m); };
    assert.deepEqual(at(false), [0], '출발 전에는 나루터에 갇힘');
    [[0, 1], ring, ring, ring, [...ring, 7]].forEach((w, n) => {
      if (n) for (const i of D.zoneMobs[order[n - 1]]) dead.add(i);
      assert.deepEqual(at(), w, `연꽃 늪 ${order} 가운데 ${n}곳 비움`);
    });
  }
  { // 진흙: 수렁의 절반 넘게 · 둑길은 진흙 · 마른 둔덕과 연잎 섬은 아님 · 떠오른 다리만 밟힘 (모든 길목이 열린 채)
    const mud = (lx, lz) => dgMudAt(sx + lx, DG.z + lz);
    const zn = D.zones[3];
    let n = 0, m = 0;
    for (let x = -zn.r; x <= zn.r; x += 0.5) for (let z = -zn.r; z <= zn.r; z += 0.5) if (Math.hypot(x, z) < zn.r) { n++; if (mud(zn.dx + x, zn.dz + z)) m++; }
    assert.ok(m / n > 0.5 && m / n < 0.8, `수렁 진흙 넓이 ${m / n}`);
    for (const L of D.links) { assert.equal(mud(L.gx, L.gz), L.mud, '둑길만 진흙'); assert.equal(dgBridgeAt(sx + L.gx, DG.z + L.gz), L.need ? L : undefined, '떠오른 다리'); }
    assert.ok(!mud(-18, 20) && !mud(14, 24), '연잎 섬 · 마른 둔덕');
    DG_OPEN[0] = 0;
    assert.equal(dgBridgeAt(sx, DG.z + 53), undefined, '아직 안 떠오른 다리');
    DG_KIND[0] = 0;
    assert.ok(!dgMudAt(sx, DG.z), '애기곰의 숲길에는 진흙이 없음');
  }
  // 모래시계 굴: 갈림길마다 한쪽만 비워도 다음 문이 열리고, 안 고른 쪽도 열려 있다
  D = ALL_DG[3];
  DG_KIND[0] = 3;
  D.zones.forEach((p, i) => D.zones.forEach((q, j) => { if (j > i) assert.ok(Math.hypot(p.dx - q.dx, p.dz - q.dz) > p.r + q.r + 2, `${p.name}·${q.name} 떨어짐`); }));
  for (const a of [2, 3]) for (const b of [5, 6]) {
    const dead = new Set();
    const at = (started = true) => { const m = dgOpenMask(D, dead, started); assert.deepEqual(walk(m), reach(m), '모래시계 굴: 걸어서 닿는 곳 = dgReach'); return reach(m); };
    assert.deepEqual(at(false), [0], '출발 전에는 굴 입구에 갇힘');
    [[0, 1], [0, 1, 2, 3], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6, 7]].forEach((w, n) => {
      if (n) for (const i of D.zoneMobs[[1, a, 4, b][n - 1]]) dead.add(i);
      assert.deepEqual(at(), n === 2 ? [0, 1, 2, 3, 4] : w, `모래시계 굴 ${a}·${b} 가운데 ${n}곳 비움`);
    });
  }
  DG_OPEN[0] = first(D.links.length);
  for (const zn of D.zones) { // 방 기믹: 발판은 걸을 수 있는 빈터 안(가장자리에서 넉넉히), 몬스터 도는 길은 막히지 않음
    const T = zn.trap;
    for (const [x, z] of T?.pads ?? []) for (let i = 0; i < 8; i++) assert.ok(!dungeonBlocked(sx + x + Math.sin(i * Math.PI / 4) * 1.5, DG.z + z + Math.cos(i * Math.PI / 4) * 1.5) && Math.hypot(x - zn.dx, z - zn.dz) < zn.r - 1.8, `${zn.name} 모래시계 발판`);
    if (T?.kind === 'wind') { const b = D.blocks[T.rock]; assert.ok(!dungeonBlocked(sx + b.dx + b.r + 0.8, DG.z + b.dz) && !dungeonBlocked(sx + b.dx + b.r + 1.8, DG.z + b.dz), '바위 뒤에 설 자리'); }
  }
  for (const m of D.mobs) if (!m.boss) for (let i = 0; i < 8; i++) assert.ok(!dungeonBlocked(sx + m.dx + Math.sin(i * Math.PI / 4) * m.r, DG.z + m.dz + Math.cos(i * Math.PI / 4) * m.r, 0.5), `모래시계 굴 ${m.kind} 도는 길`);
  // 모래 피라미드: 두 무덤은 차례가 자유롭지만 둘 다 비워야 보물 방 문이 열린다
  D = ALL_DG[4];
  DG_KIND[0] = 4;
  D.zones.forEach((p, i) => D.zones.forEach((q, j) => { if (j > i) assert.ok(Math.hypot(p.dx - q.dx, p.dz - q.dz) > p.r + q.r + 1, `${p.name}·${q.name} 떨어짐`); }));
  for (const [a, b] of [[3, 4], [4, 3]]) {
    const dead = new Set();
    const at = (started = true) => { const m = dgOpenMask(D, dead, started); assert.deepEqual(walk(m), reach(m), '모래 피라미드: 걸어서 닿는 곳 = dgReach'); return reach(m); };
    assert.deepEqual(at(false), [0], '출발 전에는 입구에 갇힘');
    [[0, 1], [0, 1, 2], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]].forEach((w, n) => {
      if (n) for (const i of D.zoneMobs[[1, 2, a, b, 5][n - 1]]) dead.add(i);
      assert.deepEqual(at(), w, `모래 피라미드 ${a}→${b} 가운데 ${n}곳 비움`);
    });
  }
  DG_OPEN[0] = first(D.links.length);
  const round = (x, z, r, pad, msg) => { for (let i = 0; i < 8; i++) assert.ok(!dungeonBlocked(sx + x + Math.sin(i * Math.PI / 4) * r, DG.z + z + Math.cos(i * Math.PI / 4) * r, pad), msg); };
  for (const zn of D.zones) {
    const T = zn.trap;
    for (const [x, z] of T?.pads ?? []) round(x, z, 1.2, 0, `${zn.name} 거울 발판`);
    for (const k of T?.pillars ?? []) for (let i = 0; i < 4; i++) { // 그림자가 어느 쪽으로 뻗어도 서 있을 자리가 있음
      const b = D.blocks[k], a = i * Math.PI / 2, d = b.r + 1.2;
      assert.ok(Math.hypot(b.dx - zn.dx, b.dz - zn.dz) < zn.r && !dungeonBlocked(sx + b.dx + Math.sin(a) * d, DG.z + b.dz + Math.cos(a) * d), `${zn.name} 기둥 그림자`);
    }
  }
  const room = D.zones[D.bossZone];
  for (const [x, z] of PARAO_ROOM.pads) round(room.dx + x, room.dz + z, 1.2, 0, '파라오의 방 거울 발판');
  for (const [x, z] of PARAO_ROOM.pillars) { round(room.dx + x, room.dz + z, PARAO_ROOM.r + 1.2, 0, '파라오의 방 기둥 둘레'); assert.ok(dungeonBlocked(sx + room.dx + x, DG.z + room.dz + z), '기둥은 막힘'); }
  for (const m of D.mobs) if (!m.boss) round(m.dx, m.dz, m.r, 0.5, `모래 피라미드 ${m.kind} 도는 길 (${m.dx}, ${m.dz})`);
  [DG_KIND[0], DG_OPEN[0]] = keep;
}
console.log('dungeon.check (갈라지는 던전): ok');

// 입장료 (2026-12-17): 애기곰 쉬움은 공짜 · 상점이 서기 전엔 모두 공짜 · 던전마다 어려울수록 비싸다
import { DG_FEE, dgFee } from './dungeon.js';
assert.equal(DG_FEE.length, ALL_DG.length, '던전마다 입장료 줄');
assert.equal(dgFee(0, 0), 0, '처음 가는 애기곰의 숲길 쉬움은 공짜');
assert.ok(DG_FEE.every((row, k) => row.length === DG_DIFFS.length && row.every((c, d) => dgFee(k, d, 0) === 0 && (d === 0 || c > row[d - 1]))), '상점 전엔 공짜 · 어려울수록 비쌈');
console.log('dungeon.check (입장료): ok');

// 닫힌 던전(사막)은 '모든 던전' 칭호에 안 들어간다: 아직 못 들어가는 곳 때문에 칭호를 못 받는 일이 없게
import { dgOpenKinds, DESERT_READY, MOUNT_READY } from './dungeon.js';
assert.deepEqual(dgOpenKinds(), ALL_DG.map((_, i) => i).filter((i) => (ALL_DG[i].gate.map !== 'desert' || DESERT_READY) && (ALL_DG[i].gate.map !== 'mount' || MOUNT_READY))); // 닫힌 지역의 던전은 빠진다
console.log('dungeon.check (열린 던전): ok');

// 받는 피해 (HURT_ALL, 2026-12-29): 입장 레벨에 그 레벨 방어구를 다 입으면 어느 직업이든 던전 몬스터 보통 공격을 세 대, 보스 보통 공격을 두 대는 버틴다
import { abilitiesOf, statsOf, defCut, HURT_ALL, JOBS, JOB_LEVEL } from './world.js';
import { ARMORS, ARMOR_TIERS, armorBonus } from './armor.js';
for (const D of ALL_DG) for (let d = 0; d < DG_DIFFS.length; d++) {
  const lv = D.lv[d];
  const tier = Object.keys(ARMOR_TIERS).filter((t) => ARMOR_TIERS[t].minLv <= lv).at(-1);
  const arm = armorBonus(ARMORS.filter((a) => a.tier === tier).map((a) => a.id));
  for (const job of lv < JOB_LEVEL ? [''] : Object.keys(JOBS).filter(Boolean)) {
    const ab = abilitiesOf(statsOf(lv, job), lv, job, [], '', arm);
    D.mobs.forEach((m, i) => {
      const hits = ab.hpMax / (monsterStats(m.kind, dgMobLv(D, i, d)).atk * defCut(ab.def) * ab.hurt * HURT_ALL);
      assert.ok(hits > (m.boss || m.cub ? 2 : 3), `${D.name} ${DG_DIFFS[d].name}: ${JOBS[job].name} 이(가) ${m.kind} 에게 ${hits.toFixed(1)}대`);
    });
  }
}
console.log('dungeon.check (받는 피해): ok');
