// 깊은 숲 지도 점검: node shared/forest.check.js
import assert from 'node:assert/strict';
import { isBlocked, inField, PORTALS, portalArrive, FIELD, FIELD_BOSS, FIELD_MOBS, HALF, PLAYER_RADIUS } from './world.js';
import { inDungeon } from './dungeon.js';
import { inForest, forestEdge, forestBlocked, FOREST, FOREST_ENTRY, FOREST_DEEP, FOREST_WALLS, FOREST_PATH, FOREST_MAP, forestDepth, FOREST_BOSSES, FOREST_DG } from './forest.js';

// 다른 곳과 겹치지 않음: 들판·던전·마을 바닷가
// 들판 걸을 수 있는 곳(반지름 약 87m)은 숲이 아니다 (땅 그림은 조금 겹쳐도 한 번에 하나만 보인다)
for (let x = -90; x <= 90; x += 2) for (let z = HALF + 14; z <= 327; z += 2) assert.ok(!inForest(x, z), `들판 땅은 숲이 아님 (${x}, ${z})`);
for (let x = FOREST.x0 - 3; x <= FOREST.x1 + 3; x += 3) for (let z = FOREST.z0 - 3; z <= FOREST.z1 + 3; z += 3) { // 걸을 수 있는 곳 (가장자리 물결 ±3m 까지)
  assert.ok(inForest(x, z) && !inDungeon(x, z), `숲 자리 (${x}, ${z})`);
  assert.ok(Math.abs(x) <= 327 && Math.abs(z) <= 327, '좌표가 int16 cm 안');
}
assert.ok(FOREST.z0 - 8 > HALF + 11, '숲 판정이 마을 바닷가 밖에서 시작');
console.log('forest.check (자리): ok');

// 포탈: 들판 → 숲(잠금), 숲 → 들판. 도착 자리가 비어 있고 서로 이어짐
const [toForest, toField] = [PORTALS[2], PORTALS[3]];
assert.equal(toForest.lock, 'forest');
assert.equal(PORTALS[toForest.to], toField);
assert.equal(PORTALS[toField.to], toForest);
assert.ok(inField(toForest.x, toForest.z) && !inForest(toForest.x, toForest.z), '들판 쪽 포탈은 들판에');
assert.ok(inForest(toField.x, toField.z), '숲 쪽 포탈은 숲에');
for (const p of [toForest, toField]) {
  const a = portalArrive(p);
  assert.ok(!isBlocked(a.x, a.z), `${p.name} 포탈 앞 도착 자리가 비어 있음`);
}
assert.ok(Math.hypot(toForest.x - FIELD_BOSS.x, toForest.z - FIELD_BOSS.z) > FIELD_BOSS.arena + 4, '숲 포탈은 필드보스 싸움터 밖');
assert.ok(FIELD_MOBS.every((m) => Math.hypot(toForest.x - m.x, toForest.z - m.z) - m.r > 7), '숲 포탈은 들판 몬스터 자리에서 떨어짐');
console.log('forest.check (포탈): ok');

// 걸어서 닿는 곳: 입구에서 가장 깊은 공터까지, 그리고 넓이 (들판의 약 2배)
const S = 1;
const start = portalArrive(toField);
const key = (i, j) => i * 4096 + j;
const seen = new Set([key(Math.round(start.x / S), Math.round(start.z / S))]);
const q = [[Math.round(start.x / S), Math.round(start.z / S)]];
while (q.length) {
  const [i, j] = q.pop();
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ni = i + di, nj = j + dj, k = key(ni, nj);
    if (seen.has(k) || isBlocked(ni * S, nj * S)) continue;
    seen.add(k); q.push([ni, nj]);
  }
}
assert.ok(seen.has(key(Math.round(FOREST_DEEP.x / S), Math.round(FOREST_DEEP.z / S))), '입구에서 가장 깊은 공터까지 걸어갈 수 있음');
// 필드보스 둘: 걸어서 닿고, 비워 둔 둘레 r 안에 덤불·나무가 없고, 싸움터 안 대부분을 걸을 수 있음 · 웅덩이 보스는 이끼 골짜기
for (const b of FOREST_BOSSES) {
  assert.ok(MONSTERS[b.kind]?.lv === b.lv, `${b.kind} 기본 레벨이 자리 레벨과 같음`);
  assert.ok(seen.has(key(Math.round(b.x / S), Math.round(b.z / S))), `${b.kind} 자리에 걸어서 닿음`);
  for (let a = 0; a < 32; a++) for (const rr of [0, b.r / 2, b.r - 1]) assert.ok(!forestBlocked(b.x + Math.sin(a * Math.PI / 16) * rr, b.z + Math.cos(a * Math.PI / 16) * rr, 1.2), `${b.kind} 둘레 비어 있음`);
  let open = 0, all = 0;
  for (let x = -b.arena; x <= b.arena; x++) for (let z = -b.arena; z <= b.arena; z++) if (x * x + z * z <= b.arena ** 2) { all++; if (seen.has(key(Math.round(b.x + x), Math.round(b.z + z)))) open++; }
  assert.ok(open / all > 0.6, `${b.kind} 싸움터를 걸을 수 있음 (${(open / all * 100).toFixed(0)}%)`);
}
assert.equal(forestZone(FOREST_BOSSES[0].x, FOREST_BOSSES[0].z), 1, '물감통 대장은 이끼 골짜기');
assert.equal(new Set(FOREST_BOSSES.map((b) => b.id)).size, FOREST_BOSSES.length, '보스 이름이 겹치지 않음');
// 숲 던전 입구 공터: 걸어서 닿고, 둘레가 비어 있음 · 숲 어귀
for (const [name, g] of Object.entries(FOREST_DG)) {
  assert.ok(seen.has(key(Math.round((g.x + Math.sin(g.rot) * 2) / S), Math.round((g.z + Math.cos(g.rot) * 2) / S))), `${name} 던전 포탈 앞에 걸어서 닿음`);
  for (let a = 0; a < 32; a++) assert.ok(!forestBlocked(g.x + Math.sin(a * Math.PI / 16) * (g.r - 1), g.z + Math.cos(a * Math.PI / 16) * (g.r - 1), 1), `${name} 던전 공터 둘레 비어 있음`);
}
for (const p of FOREST_PATH) assert.ok(seen.has(key(Math.round(p.x / S), Math.round(p.z / S))), `흙길 꺾이는 곳 (${p.x.toFixed(0)}, ${p.z.toFixed(0)}) 에 닿음`);
let fieldArea = 0;
for (let x = FIELD.x - 95; x <= FIELD.x + 95; x += S) for (let z = FIELD.z - 95; z <= FIELD.z + 95; z += S) if (!isBlocked(x, z)) fieldArea++;
const ratio = seen.size / fieldArea;
assert.ok(ratio > 1.5 && ratio < 2.3, `걸을 수 있는 넓이가 들판의 약 2배 (꾸밈 나무가 빽빽해 1.5배까지) (지금 ${ratio.toFixed(2)}배)`);
console.log(`forest.check (길·넓이): ok — 숲 ${seen.size}m² · 들판 ${fieldArea}m² · ${ratio.toFixed(2)}배`);

// 덤불 벽: 빈틈 말고는 지나갈 수 없음 (벽 둥근 선을 따라 0.5m 마다)
for (const W of FOREST_WALLS) {
  for (let a = -0.3 * Math.PI; a > -1.2 * Math.PI; a -= 0.5 / W.r) {
    const x = FOREST_ENTRY.x + Math.cos(a) * W.r, z = FOREST_ENTRY.z + Math.sin(a) * W.r;
    if (forestEdge(x, z) < 0 || W.gaps.some((g) => Math.abs(a - g.a) * W.r < g.w / 2 + 9)) continue;
    assert.ok(forestBlocked(x, z, PLAYER_RADIUS), `덤불 벽에 구멍 (반지름 ${W.r}, ${x.toFixed(1)}, ${z.toFixed(1)})`);
  }
  for (const g of W.gaps) {
    const x = FOREST_ENTRY.x + Math.cos(g.a) * W.r, z = FOREST_ENTRY.z + Math.sin(g.a) * W.r;
    assert.ok(seen.has(key(Math.round(x / S), Math.round(z / S))), `덤불 벽 빈틈으로 지나갈 수 있음 (반지름 ${W.r})`);
  }
}
// 벽 너머로 가려면 빈틈을 지나야 함: 빈틈 둘레를 막고 다시 걸어 보면 첫 벽 안쪽에서 못 나간다
{
  const W = FOREST_WALLS[0];
  const plugs = W.gaps.map((g) => ({ x: FOREST_ENTRY.x + Math.cos(g.a) * W.r, z: FOREST_ENTRY.z + Math.sin(g.a) * W.r, r: g.w / 2 + 6 }));
  const plugged = (x, z) => isBlocked(x, z) || plugs.some((p) => Math.hypot(x - p.x, z - p.z) < p.r);
  const s2 = new Set([key(Math.round(start.x), Math.round(start.z))]);
  const q2 = [[Math.round(start.x), Math.round(start.z)]];
  let out = false;
  while (q2.length && !out) {
    const [i, j] = q2.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj, k = key(ni, nj);
      if (s2.has(k) || plugged(ni, nj)) continue;
      if (forestDepth(ni, nj) > W.r + 8) { out = true; break; }
      s2.add(k); q2.push([ni, nj]);
    }
  }
  assert.ok(!out, '첫 덤불 벽은 빈틈으로만 지나감');
}
console.log('forest.check (덤불 벽): ok');

// 나무·덤불이 흙길을 막지 않음
for (const t of FOREST_MAP.trees) assert.ok(forestEdge(t.x, t.z) > 1, '나무는 숲 안에');
console.log(`forest.check: ok — 덤불 ${FOREST_MAP.thickets.length} · 나무 ${FOREST_MAP.trees.length}`);

// 숲 몬스터: 도는 길이 막히지 않음 · 레벨은 어귀 Lv20~26 · 능력치 표에 있음 · 종류는 기본 레벨부터
import { FOREST_MONSTERS, FOREST_MOBS, FOREST_ZONES, forestZone } from './forest.js';
import { MONSTERS, MON_MAX_LV } from './world.js';
assert.ok(FOREST_MOBS.length >= 150 && FOREST_MOBS.length <= 230, `숲 몬스터 수 ${FOREST_MOBS.length}`);
for (const m of FOREST_MOBS) {
  assert.ok(Object.hasOwn(MONSTERS, m.kind), `몬스터 표에 ${m.kind}`);
  assert.ok(m.lv >= MONSTERS[m.kind].lv && m.lv <= MON_MAX_LV, `${m.kind} Lv${m.lv}`);
  const zn = FOREST_ZONES[forestZone(m.x, m.z)];
  assert.ok(m.lv >= zn.lv[0] && m.lv <= zn.lv[1], `${m.kind} Lv${m.lv} 이 ${zn.name} 레벨 안`);
  for (let a = 0; a < 8; a++) assert.ok(!isBlocked(m.x + Math.sin(a * Math.PI / 4) * m.r, m.z + Math.cos(a * Math.PI / 4) * m.r), `숲 몬스터 길 (${m.kind})`);
}
for (let lv = 20; lv <= 37; lv++) assert.ok(FOREST_MOBS.some((m) => m.lv === lv), `숲에 Lv${lv} 몬스터 없음`);
for (const s of FOREST_MONSTERS) if (s.mobs.some((m) => m.kind === 'neukdae')) assert.ok((s.mobs.length === 2 || s.mobs.length >= 5) && s.mobs.every((m) => m.kind === 'neukdae'), '숲 늑대는 둘이 함께 (무리면 5~8)');
assert.ok(FOREST_MOBS.length < 1000, '몬스터 번호 s0~s999 (서버 monId 정규식)');
console.log(`forest.check (몬스터): ok — ${FOREST_MONSTERS.length}자리 ${FOREST_MOBS.length}마리`);

// 길을 잃는 숲: 흙길·입구는 길목(지도 보임), 흙길에서 멀리 떨어진 숲 땅은 길목 밖
{
  const { onForestPath, FOREST_PATH, FOREST_ENTRY, FOREST_MAP, forestPathDist, inForest } = await import('./forest.js');
  for (const p of FOREST_PATH) assert.ok(onForestPath(p.x, p.z), '흙길 위는 지도가 보임');
  assert.ok(onForestPath(FOREST_ENTRY.x - 5, FOREST_ENTRY.z), '입구 공터');
  const off = FOREST_MAP.trees.filter((t) => forestPathDist(t.x, t.z) > 10 && inForest(t.x, t.z));
  assert.ok(off.length > 50 && off.every((t) => !onForestPath(t.x, t.z)), '흙길에서 먼 숲은 길목 밖');
  console.log('forest.check (길을 잃는 숲): ok');
}
