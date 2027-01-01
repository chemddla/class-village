// 지도 도우미 자가 점검: node shared/world.check.js
import assert from 'node:assert/strict';
import { inSwing } from './world.js';

assert.ok(inSwing(0, 0, 0, 0, 1)); // 바로 앞 (+z를 볼 때)
assert.ok(!inSwing(0, 0, 0, 0, -1)); // 등 뒤
assert.ok(!inSwing(0, 0, 0, 0, 2)); // 너무 멂
assert.ok(inSwing(0, 0, Math.PI * 2 - 0.1, 0.1, 1)); // 각도가 한 바퀴 넘어가도
assert.ok(inSwing(0, 0, Math.PI / 2, 1, 0)); // +x를 볼 때 오른쪽
{ // 나무·바위·지형지물이 건물 터에 박히지 않는다 · 강 다리 둘은 길과 이어진다 (다리 발판 끝까지)
  const { WORLD, PLOTS, onRoad, riverCenterZ, RIVER_HALF_WIDTH } = await import('./world.js');
  for (const p of PLOTS.filter((q) => !q.hut && !q.id.startsWith('bridge'))) for (const o of [...WORLD.trees, ...WORLD.rocks, ...WORLD.props])
    assert.ok(Math.max(Math.abs(o.x - p.x) - p.w / 2, Math.abs(o.z - p.z) - p.d / 2) >= (o.r ?? 0) - 1e-6, `${p.name} 안에 ${o.kind ?? '나무'} (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`);
  for (const p of PLOTS.filter((q) => q.id.startsWith('bridge'))) for (let z = riverCenterZ(p.x) + RIVER_HALF_WIDTH + 1.1; z < 2; z += 0.25) assert.ok(onRoad(p.x, z), `${p.name} 앞길이 z ${z.toFixed(1)} 에서 끊김`);
}
console.log('world.check: ok');

// 들판·포탈: 도착 자리는 갈 수 있고, 들판 가장자리 밖·연못은 막히고, 들판에서는 낚시가 안 된다
import { isBlocked, PORTALS, portalArrive, FIELD, FIELD_POND, FIELD_MONSTERS, FIELD_MOBS, FIELD_BOSS, waterNear } from './world.js';
for (const p of PORTALS) assert.ok(!isBlocked(portalArrive(p).x, portalArrive(p).z), `${p.name} 포탈 도착 자리`);
for (const p of PORTALS) assert.ok(!isBlocked(p.x, p.z), `${p.name} 포탈 가운데는 지나갈 수 있음`);
// 사냥터 포탈: 사냥터끼리 잇는 포탈은 없다 (gone) · 사냥터 입구의 포탈은 마을로 (home) · 고르는 곳은 열린 곳만
{
  const { portalDest, HUNT_AREAS, huntAreas, inField: inF } = await import('./world.js');
  const { MOUNT_READY } = await import('./dungeon.js');
  const live = PORTALS.filter((p) => !p.gone);
  for (const p of live) assert.ok(inF(p.x, p.z) !== inF(portalDest(p).x, portalDest(p).z), `${p.name} 포탈이 사냥터에서 사냥터로 감`);
  for (const p of PORTALS.filter((q) => q.gone)) assert.equal(portalDest(p), null);
  assert.deepEqual(huntAreas(0).map((a) => a.key), ['field']);
  assert.deepEqual(huntAreas(0xffffffff).map((a) => a.key), HUNT_AREAS.map((a) => a.key).filter((k) => k !== 'mount' || MOUNT_READY)); // 설산은 스위치가 켜져야 보인다
  for (const a of HUNT_AREAS) assert.ok(a.gate() && !a.gate().gone && portalDest(a.gate()) === PORTALS[0], `${a.name} 입구 포탈이 마을로 안 감`);
}
assert.ok(!isBlocked(FIELD.x, FIELD.z));
assert.ok(isBlocked(FIELD.x, FIELD.z - FIELD.r - 10)); // 들판 바깥 숲
assert.ok(isBlocked(FIELD_POND.x, FIELD_POND.z));
for (const m of FIELD_MOBS) for (let a = 0; a < 8; a++) assert.ok(!isBlocked(m.x + Math.sin(a * Math.PI / 4) * m.r, m.z + Math.cos(a * Math.PI / 4) * m.r), `들판 몬스터 길 (${m.kind})`);
// 들판 몬스터 레벨: 포탈에서 멀수록 높다 (입구 근처에 높은 레벨 없음) · 1~19 가 다 있다 · 필드보스 자리는 비어 있다
{
  const gate = PORTALS[1];
  const band = (d) => (d < 31 ? [1, 3] : d < 50 ? [3, 7] : d < 78 ? [7, 12] : d < 105 ? [12, 16] : [16, 19]);
  for (const m of FIELD_MOBS) {
    const [lo, hi] = band(Math.hypot(m.x - gate.x, m.z - gate.z));
    assert.ok(m.lv >= lo && m.lv <= hi, `들판 ${m.kind} Lv${m.lv} 는 포탈에서 그 거리에 맞지 않음`);
  }
  for (let lv = 1; lv <= 19; lv++) assert.ok(FIELD_MOBS.some((m) => m.lv === lv), `들판에 Lv${lv} 몬스터 없음`);
  for (const s of FIELD_MONSTERS) assert.ok(Math.hypot(s.x - FIELD_BOSS.x, s.z - FIELD_BOSS.z) > s.r + FIELD_BOSS.r, '필드보스 자리 비움');
  assert.ok(!isBlocked(FIELD_BOSS.x, FIELD_BOSS.z), '필드보스 자리는 들판 안');
}
assert.equal(waterNear(FIELD.x, FIELD.z), null);
assert.equal(waterNear(FIELD_POND.x + FIELD_POND.r + 0.5, FIELD_POND.z), 'river'); // 연못가에서는 낚시
// 들판 나무·바위·꽃은 마을 목록 뒤에 붙고, 지형지물은 막히며 길·몬스터 자리를 막지 않는다
import { WORLD, FIELD_MAP, fruitOf, ROCKS_GONE } from './world.js';
for (const k of ['trees', 'rocks', 'flowers', 'props']) { const o = WORLD[k].find((q) => waterAt(q.x, q.z)); assert.ok(!o, `${k} 물에 잠김 ${o?.x}, ${o?.z}`); }
assert.equal(WORLD.trees[FIELD_MAP.base.trees], FIELD_MAP.trees[0]);
assert.equal(fruitOf(FIELD_MAP.base.fruit + FIELD_MAP.fruitTrees.length - 1), 'apple');
assert.equal(fruitOf(0), 'peach');
for (const c of FIELD_MAP.propCircles) assert.ok(isBlocked(c.x, c.z), '지형지물은 부딪힘');
const r0 = FIELD_MAP.base.rocks;
assert.ok(isBlocked(WORLD.rocks[r0].x, WORLD.rocks[r0].z));
ROCKS_GONE.add(r0);
assert.ok(!isBlocked(WORLD.rocks[r0].x, WORLD.rocks[r0].z), '깨진 들판 바위는 지나감');
ROCKS_GONE.delete(r0);
console.log('지형지물', Object.entries(FIELD_MAP.props.reduce((t, o) => ({ ...t, [o.kind]: (t[o.kind] ?? 0) + 1 }), {})), '꽃', FIELD_MAP.flowers.length, '사과나무', FIELD_MAP.fruitTrees.length);
// 칸으로 나눠 본 부딪힘이 모두 훑은 것과 같은지: 부딪힘 원마다 둘레 안팎
for (const c of FIELD_MAP.colliders) for (const r of [0.1, 0.45, 1]) for (let a = 0; a < 6.28; a += 0.5) {
  const x = c.x + Math.sin(a) * (c.r + r - 0.01), z = c.z + Math.cos(a) * (c.r + r - 0.01);
  assert.ok(isBlocked(x, z, r), `들판 부딪힘 ${c.x}, ${c.z}`);
}
console.log('world.check (들판): ok');

// 깊은 숲 채집: 숲 나무·바위는 들판 다음에 붙고, 숲 안 걸을 수 있는 곳에 놓이며, 쓰러지면 밑동만, 깨지면 지나간다. 도토리는 숲 참나무에만
import { FOREST_GATHER, SWAMP_GATHER, DESERT_GATHER, MOUNT_GATHER, TREES_DOWN, STUMPS_GONE, treeWoodKind, rockStone, rollWood, WOOD_BY_ID, MUSH_BY_ID, flowerSpotItem, FISH, BUGS, BOB_AHEAD, waterAt } from './world.js';
import { inForest as inForestG, FOREST_MONSTERS as FMON, FOREST_SPRINGS } from './forest.js';
{
  const G = FOREST_GATHER;
  assert.equal(G.base.trees, FIELD_MAP.base.trees + FIELD_MAP.trees.length, '숲 나무는 들판 나무 다음');
  assert.equal(G.base.rocks, FIELD_MAP.base.rocks + FIELD_MAP.rocks.length, '숲 바위는 들판 바위 다음');
  assert.ok(G.trees.length >= 100 && G.rocks.length >= 90, '숲 나무·바위 수');
  assert.equal(SWAMP_GATHER.base.trees, G.base.trees + G.trees.length, '늪 나무는 숲 나무 다음 (저장된 번호가 밀리지 않게)');
  assert.equal(WORLD.trees.length, SWAMP_GATHER.base.trees + SWAMP_GATHER.trees.length + FRUIT_GROVE.length + DESERT_GATHER.trees.length + MOUNT_GATHER.trees.length, '늪 나무 뒤에는 과일 전용 나무, 그 뒤에 사막 나무, 맨 뒤에 설산 나무');
  for (const o of [...G.trees, ...G.rocks]) {
    assert.ok(inForestG(o.x, o.z), '숲 안');
    for (const m of FMON) assert.ok(Math.hypot(o.x - m.x, o.z - m.z) > m.r + 1, '몬스터 도는 길을 막지 않음');
  }
  const t0 = G.base.trees, t = WORLD.trees[t0];
  assert.ok(isBlocked(t.x, t.z), '숲 나무는 막힘');
  assert.ok(isBlocked(t.x + t.r + 0.1, t.z), '서 있는 숲 나무 옆');
  TREES_DOWN.add(t0);
  assert.ok(!isBlocked(t.x + t.r + 0.1, t.z), '쓰러진 숲 나무는 밑동만');
  STUMPS_GONE.add(t0);
  assert.ok(!isBlocked(t.x, t.z), '파낸 밑동은 지나감');
  TREES_DOWN.delete(t0); STUMPS_GONE.delete(t0);
  const k0 = G.base.rocks, rk = WORLD.rocks[k0];
  assert.ok(isBlocked(rk.x, rk.z));
  ROCKS_GONE.add(k0);
  assert.ok(!isBlocked(rk.x, rk.z), '깨진 숲 바위는 지나감');
  ROCKS_GONE.delete(k0);
  for (let k = 0; k < G.trees.length; k++) {
    const kind = treeWoodKind(G.base.trees + k);
    assert.ok(kind === 'foak' || kind === 'fir', '숲 나무는 숲 목재');
    for (let n = 0; n < 20; n++) { const w = WOOD_BY_ID[rollWood(G.base.trees + k)]; assert.ok(w.id === 'branch' || w.id === 'goldwood' || w.forest, '숲 나무에서 마을 목재가 나오지 않음'); }
  }
  for (let k = 0; k < G.rocks.length; k++) assert.ok(rockStone(G.base.rocks + k).forest, '숲 바위는 숲 돌');
  assert.ok(G.fruitTrees.length >= 8, '도토리 참나무 수');
  for (const k of G.fruitTrees) assert.equal(G.trees[k].kind, 3, '도토리는 숲 참나무에');
  assert.equal(fruitOf(G.base.fruit + G.fruitTrees.length - 1), 'acorn');

  // 버섯: 숲 안, 걸을 수 있는 땅, G 로 따면 버섯 물건
  assert.ok(G.mush.length >= 40, '버섯 자리 수');
  for (const [k, f] of G.mush.entries()) {
    assert.equal(WORLD.flowers[G.base.flowers + k], f, '버섯 자리는 꽃 목록 뒤에');
    assert.ok(inForestG(f.x, f.z) && !isBlocked(f.x, f.z, 0.2), '버섯은 숲 땅 위');
    assert.ok(MUSH_BY_ID[flowerSpotItem(f)], '버섯 자리에서는 버섯');
  }
  assert.ok(!MUSH_BY_ID[flowerSpotItem(WORLD.flowers[0])] && flowerSpotItem(WORLD.flowers[0]).startsWith('flower_'), '꽃 자리는 그대로 꽃');
  // 숲 샘: 물속은 못 들어가고, 둑에서 앞으로 던지면 계곡 물고기
  for (const sp of FOREST_SPRINGS) {
    assert.ok(isBlocked(sp.x, sp.z), '샘 물속은 못 들어감');
    const bx = sp.x + sp.water + 0.5, bz = sp.z;
    assert.ok(!isBlocked(bx, bz), `${sp.name} 둑에 설 수 있음`);
    assert.equal(waterNear(bx, bz), 'creek');
    assert.equal(waterAt(bx - BOB_AHEAD, bz), 'creek', '찌가 샘에 떨어짐');
  }
  assert.ok(FISH.filter((f) => f.where === 'creek').length >= 5, '계곡 물고기');
  assert.ok(BUGS.some((b) => b.forest && b.where === 'spring') && BUGS.filter((b) => b.forest).length >= 6, '숲 곤충');
  console.log('world.check (깊은 숲 채집): ok', G.trees.length, G.rocks.length, '도토리나무', G.fruitTrees.length, '버섯', G.mush.length);
}

// 과일 전용 나무: 원래 나무 뒤(맨 끝)에 새로 심고, 곳마다 그곳 과일 · 걸을 수 없는 자리를 막고, 쓰러지면 밑동만
import { FRUIT_GROVE } from './world.js';
import { inForest } from './forest.js';
import { inSwamp } from './swamp.js';
{
  assert.equal(FRUIT_GROVE.base, SWAMP_GATHER.base.trees + SWAMP_GATHER.trees.length, '전용 나무는 늪 나무 다음 (저장된 번호가 밀리지 않게)');
  assert.equal(DESERT_GATHER.base.trees, FRUIT_GROVE.base + FRUIT_GROVE.length, '전용 나무 뒤에는 사막 나무만');
  const want = { orange: 4, pear: 4, cherry: 5, grape: 6, blueberry: 6 };
  for (const [f, n] of Object.entries(want)) assert.equal(FRUIT_GROVE.filter((t) => t.fruit === f).length, n, `${f} 나무 수`);
  const where = { orange: (x, z) => !inField(x, z), pear: (x, z) => !inField(x, z), cherry: (x, z) => inField(x, z) && !inForest(x, z) && !inSwamp(x, z), grape: inForest, blueberry: inSwamp };
  for (const [k, t] of FRUIT_GROVE.entries()) {
    const i = FRUIT_GROVE.base + k;
    assert.ok(where[t.fruit](t.x, t.z), `${t.fruit} 나무 자리`);
    assert.equal(fruitOf(WORLD.fruitTrees.indexOf(i)), t.fruit);
    assert.equal(treeWoodKind(i), 'fruit', '과일나무 목재');
    assert.ok(isBlocked(t.x + t.r + 0.25, t.z), '서 있는 전용 나무는 막힘');
    TREES_DOWN.add(i);
    assert.ok(!isBlocked(t.x + t.r + 0.25, t.z), '쓰러지면 밑동만');
    TREES_DOWN.delete(i);
  }
  assert.equal(WORLD.fruitKinds.length, WORLD.fruitTrees.length, '과일나무마다 과일 하나');
  console.log('world.check (과일 전용 나무): ok', FRUIT_GROVE.length);
}

// 마을 몬스터: 도는 길(과 조금 바깥)이 모두 풀밭이고, 광장에서 떨어져 있고, 자리끼리 드문드문 · 둘이 사는 자리는 들판에도 있는 짝
import { VILLAGE_MONSTERS, VILLAGE_MOBS, SPAWN, groundKind, inField } from './world.js';
{
  const pair = (s) => s.mobs.map((m) => m.kind).sort().join('+');
  const fieldPairs = new Set(FIELD_MONSTERS.filter((s) => s.mobs.length === 2).map(pair));
  for (const s of VILLAGE_MONSTERS) {
    assert.ok(!inField(s.x, s.z), `마을 몬스터 자리 ${s.x},${s.z} 는 마을 안`);
    for (let a = 0; a < 12; a++) assert.equal(groundKind(s.x + Math.sin(a * Math.PI / 6) * (s.r + 0.6), s.z + Math.cos(a * Math.PI / 6) * (s.r + 0.6)), 'grass', `마을 몬스터 자리 ${s.x},${s.z} 도는 길`);
    assert.ok(Math.hypot(s.x - SPAWN.x, s.z - SPAWN.z) > 24, `마을 몬스터 자리 ${s.x},${s.z} 는 광장에서 떨어져 있음`);
    for (const n of VILLAGE_MONSTERS) if (n !== s) assert.ok(Math.hypot(s.x - n.x, s.z - n.z) > 19, '마을 몬스터 자리는 드문드문');
    if (s.mobs.length === 2) assert.ok(fieldPairs.has(pair(s)), `마을 ${pair(s)} 는 들판에 있는 합동 모션 짝`);
  }
  assert.equal(VILLAGE_MOBS.length, VILLAGE_MONSTERS.reduce((t, s) => t + s.mobs.length, 0));
}
import { PLAZA_BIRDS } from './world.js';
for (const m of PLAZA_BIRDS) for (let d = 0; d < 3000; d += 0.5) { const p = m.roam(d); assert.ok(!isBlocked(p.x, p.z, 0.3), `광장 새 길 ${m.kind} ${p.x.toFixed(1)},${p.z.toFixed(1)}`); }
console.log('world.check (마을 몬스터): ok');

// 레벨: 경계에서 정확히 오르고, 남은 경험치가 다음 레벨 몫으로 넘어간다
import { levelOf, afterDeath, statsOf, abilitiesOf, hitChance, monAvoid, HIT_MIN, dodgeChance, monAcc, DODGE_MAX, monsterStats, passiveId, passiveIds, defenseOf, defCut, HURT_ALL, DEF_HALF, MONSTERS, dmgRoll, DMG_SPREAD, shareXp } from './world.js';
assert.deepEqual(levelOf(0), { lv: 1, xp: 0, need: 100 });
assert.deepEqual(levelOf(99), { lv: 1, xp: 99, need: 100 });
assert.deepEqual(levelOf(100), { lv: 2, xp: 0, need: 200 });
assert.deepEqual(levelOf(350), { lv: 3, xp: 50, need: 300 });
assert.equal(afterDeath(700), 684); // Lv4 칸(400)의 4% = 16
assert.equal(afterDeath(610), 600); // 모은 만큼까지만: 레벨은 그대로
assert.equal(afterDeath(0), 0);
console.log('world.check (레벨): ok');

// 스텟: 모험가는 힘만 레벨마다 +4, 전직하면 처음부터 주 +3 · 부 +1 로 다시 짠다. Lv1 능력치는 예전 기본값 그대로
import { canWield } from './world.js';
assert.deepEqual(statsOf(1), { str: 1, dex: 1, int: 1, luk: 1 });
assert.deepEqual(statsOf(10), { str: 28, dex: 1, int: 1, luk: 1 });
assert.deepEqual(statsOf(10, 'mage'), { str: 1, dex: 1, int: 28, luk: 10 });
assert.deepEqual(statsOf(12, 'archer'), { str: 1, dex: 34, int: 1, luk: 12 });
assert.ok(canWield('club', '') && canWield('axe', '') && !canWield('bow', '') && canWield('bow', 'archer'));
assert.ok(canWield('club', 'archer') && !canWield('staff', 'archer') && !canWield('woodSword', 'thief') && canWield('woodSword', 'warrior'));
const a1 = abilitiesOf(statsOf(1));
assert.equal(a1.hpMax, 100); assert.equal(a1.attack.str, 10); assert.equal(a1.crit, 0.1); assert.equal(a1.miss, 0.05); assert.equal(a1.dodgeCool, 0.3);
assert.equal(HURT_ALL, 0.6, '받는 피해는 어디서나 0.6배'); assert.equal(a1.def, 0); assert.equal(defCut(0), 1); assert.equal(defCut(DEF_HALF), 0.5);
{ // 받는 피해 배수는 레벨·직업에 상관없이 같다 (패시브를 배우기 전) · 모험가는 같은 레벨 들판 몬스터의 보통 공격을 네 대는 버틴다
  const { monsterStats } = await import('./world.js');
  const hurt = (lv, job = '') => abilitiesOf(statsOf(lv, job), lv, job).hurt;
  for (const lv of [1, 5, 10, 30]) for (const job of ['', 'warrior', 'archer', 'mage', 'thief', 'healer']) assert.equal(hurt(lv, job), 1, `${job || '모험가'} Lv${lv}`);
  for (let lv = 1; lv <= 10; lv++) for (const k of ['jjaek', 'nalgae', 'gugu', 'mongdang', 'ttok', 'kkreyong', 'banjjok', 'kkakkak', 'haak']) {
    if (MONSTERS[k].lv > lv) continue;
    const a = abilitiesOf(statsOf(lv), lv);
    assert.ok(a.hpMax / (monsterStats(k, lv).atk * defCut(a.def) * a.hurt * HURT_ALL) > 4, `모험가 Lv${lv} 가 ${k} 에게 네 대는 버팀`);
  }
}
assert.ok(defenseOf(30, 'warrior') > defenseOf(30, 'thief') && defenseOf(30, 'thief') > defenseOf(30, '') && defenseOf(30, '') > defenseOf(30, 'archer') && defenseOf(30, 'archer') > defenseOf(30, 'mage'), '방어력: 전사 > 도적 > 모험가 > 궁수 > 마법사');
for (const [k, m] of Object.entries(MONSTERS)) assert.ok(m.name && m.lv >= 1 && m.hp > 0 && m.atk > 0 && m.def >= 0 && m.eva >= 0 && m.xp > 0, `몬스터 능력치: ${k}`);
// 레벨이 다른 몬스터: 기본 레벨이면 표 값 그대로, 레벨이 오를수록 단단·아프게·경험치 많이 · 나보다 많이 낮으면 경험치를 덜 줌
{
  const { monsterStats, killXp } = await import('./world.js');
  for (const k in MONSTERS) {
    const b = monsterStats(k, MONSTERS[k].lv);
    assert.ok(b.hp === MONSTERS[k].hp && b.atk === MONSTERS[k].atk && b.xp === MONSTERS[k].xp, `기본 레벨 ${k}`);
    const hi = monsterStats(k, MONSTERS[k].lv + 5);
    assert.ok(hi.hp > b.hp && hi.atk > b.atk && hi.def > b.def && hi.xp > b.xp, `레벨 오름 ${k}`);
  }
  assert.equal(monsterStats('nalgae', 99).lv, 65); // MON_TOP_LV (설산 던전 매우 어려움까지)
  assert.equal(killXp('nalgae', 5, 5), monsterStats('nalgae', 5).xp);
  assert.ok(killXp('nalgae', 1, 19) < killXp('nalgae', 1, 6));
  assert.ok(killXp('nalgae', 1, 19) >= 1);
}
assert.equal(dmgRoll(DMG_SPREAD, () => 0), 1 - DMG_SPREAD); assert.equal(dmgRoll(0.3, () => 0.5), 1); assert.ok(Math.abs(dmgRoll(0.3, () => 1) - 1.3) < 1e-9);
// 직업 패시브: 퀘스트로 배운(sk 에 든) 지금 직업의 패시브만 켜진다
{
  const ab = (lv, job, sk = [passiveId(job)]) => abilitiesOf(statsOf(lv, job), lv, job, sk);
  assert.deepEqual(ab(15, 'warrior', []).passives, [], '안 배웠으면 없음'); assert.deepEqual(ab(20, '').passives, []);
  assert.deepEqual(ab(15, 'archer', ['ironSkin']).passives, [], '다른 직업 패시브는 안 켜짐');
  // Lv 25 패시브: 직업마다 둘 (Lv 15 → 25 차례), 다음에 배울 것은 안 배운 것 중 낮은 레벨
  for (const job of ['warrior', 'archer', 'mage', 'thief']) assert.deepEqual(passiveIds(job).map((k) => SK[k].lv), [15, 25], job);
  assert.equal(passiveId('warrior', ['ironSkin']), 'giantHeart'); assert.equal(passiveId('warrior', ['ironSkin', 'giantHeart']), null); assert.equal(passiveId(''), null);
  const all = (lv, job) => ab(lv, job, passiveIds(job));
  assert.equal(all(25, 'warrior').hpMax, Math.round(ab(25, 'warrior', []).hpMax * 1.2), '거인의 심장: 최대 체력 +20%');
  assert.equal(all(25, 'warrior').hurt, 0.85, '두 패시브가 함께 켜짐');
  assert.ok(Math.abs(all(25, 'archer').critMult - ab(25, 'archer', []).critMult - 0.3) < 1e-9, '급소 저격: 치명타 피해 +0.3배');
  assert.ok(all(25, 'archer').critMult > 2, '치명타 피해 한도 2배 위로');
  assert.equal(all(25, 'mage').mpMax, Math.round(ab(25, 'mage', []).mpMax * 1.25), '마나의 샘: 최대 마나 +25%');
  assert.ok(Math.abs(all(25, 'thief').avoid / ab(25, 'thief', []).avoid - 2) < 1e-9, '그림자 몸놀림: 회피치 ×2');
  assert.equal(all(25, 'thief').move, 1.12);
  assert.equal(abilitiesOf(statsOf(1), 1, '', [], '', { acc: 5 }).acc, 15, '방어구 명중치가 능력치로');
  { // 메이플 명중: 같은 레벨 모험가는 회피 0.18 몬스터에게 77% · 궁수는 더 잘 맞힘 · 높은 몬스터에게는 덜 · 가장 낮아도 HIT_MIN
    const mv = (lv, job) => abilitiesOf(statsOf(lv, job), lv, job).acc;
    assert.ok(Math.abs(hitChance(mv(1, ''), monAvoid(1, 0.18)) - 0.77) < 1e-9);
    assert.equal(hitChance(mv(20, ''), monAvoid(20, 0)), 1, '회피 0 이면 늘 맞힘');
    assert.ok(hitChance(mv(40, 'mage'), monAvoid(40, 0.15)) < hitChance(mv(10, 'mage'), monAvoid(10, 0.15)), '높은 레벨은 같은 레벨끼리도 덜 맞힘 (MON_SHARP)');
    assert.ok(mv(20, 'archer') > mv(20, 'warrior') && mv(20, 'warrior') > mv(20, ''));
    assert.ok(hitChance(mv(20, ''), monAvoid(25, 0.1)) < hitChance(mv(20, ''), monAvoid(20, 0.1)));
    assert.equal(hitChance(mv(1, ''), monAvoid(40, 0.2)), HIT_MIN);
    assert.ok(mv(20, 'archer') > mv(20, 'mage') && mv(20, 'archer') > mv(20, 'warrior'), '마법사·전사는 지능·힘으로 명중치가 더 (궁수보다는 덜)');
    assert.ok(Math.abs(hitChance(mv(9, ''), monAvoid(9, 0.1)) - 0.85) < 1e-9, 'Lv9 모험가는 예전처럼');
    assert.equal(monsterStats('nalgae', 20).avoid, monAvoid(20, MONSTERS.nalgae.eva), '회피치·명중치는 실제 레벨로');
    const av = (lv, job) => abilitiesOf(statsOf(lv, job), lv, job).avoid; // 회피: 같은 레벨 모험가 5% · 도적이 가장 잘 피함 · 높은 몬스터는 덜 · 한도
    assert.ok(Math.abs(dodgeChance(av(1, ''), monAcc(1)) - 0.05) < 1e-9);
    assert.ok(dodgeChance(av(30, 'thief'), monAcc(30)) < dodgeChance(av(10, 'thief'), monAcc(10)), '높은 레벨은 같은 레벨끼리도 덜 피함');
    assert.ok(av(20, 'thief') > av(20, 'archer') && av(20, 'archer') > av(20, 'warrior'));
    assert.ok(dodgeChance(av(20, 'thief'), monAcc(25)) < dodgeChance(av(20, 'thief'), monAcc(20)));
    assert.equal(dodgeChance(av(40, 'thief'), monAcc(1)), DODGE_MAX);
  }
  assert.equal(ab(15, 'warrior').hurt, 0.85); assert.equal(ab(15, 'mage').dmg, 1.12); assert.equal(ab(15, 'thief').move, 1.12);
  assert.ok(Math.abs(ab(15, 'archer').crit - ab(15, 'archer', []).crit - 0.12) < 1e-9, '매의 눈: 치명타 +12%p');
  assert.equal(ab(15, 'archer').hurt, 1); assert.equal(ab(15, 'warrior').move, 1);
}
assert.ok(abilitiesOf(statsOf(10, 'archer'), 10, 'archer').spread < abilitiesOf(statsOf(10, 'thief'), 10, 'thief').spread, '흔들림: 궁수 < 도적');
{ // 경험치 나누기: 혼자면 그대로, 둘이 반반이면 각자 (1.1배의) 반, 맞아 준 것도 기여
  const one = shareXp(() => 20, new Map([['a', 90]]), new Map());
  assert.equal(one.get('a'), 20);
  const two = shareXp(() => 20, new Map([['a', 45], ['b', 45]]), new Map());
  assert.equal(two.get('a'), 11); assert.equal(two.get('b'), 11);
  const tank = shareXp(() => 20, new Map([['a', 90]]), new Map([['b', 30]]));
  assert.ok(tank.get('b') > 0 && tank.get('a') > tank.get('b'), '맞아 준 사람도 받음');
  assert.equal(shareXp(() => 20, new Map(), new Map()).size, 0);
}
console.log('world.check (스텟): ok');
// 속성: 2배(ELEM_BEATS)와 반(ELEM_DULL)은 따로 정한 표 · 이중 속성은 두 배수를 곱한다 (docs/속성_상성.md)
{
  const { elemMult, monEls, fireRes, iceRes, elecRes, JOB2, ELEMENTS, ELEM_BEATS, ELEM_DULL, MONSTERS: M } = await import('./world.js');
  assert.equal(elemMult('fire', 'grass'), 2); assert.equal(elemMult('fire', 'ice'), 2); assert.equal(elemMult('fire', 'water'), 0.5);
  assert.equal(elemMult('water', 'fire'), 2); assert.equal(elemMult('electric', 'water'), 2); assert.equal(elemMult('ground', 'electric'), 2);
  assert.equal(elemMult('grass', 'ground'), 2); assert.equal(elemMult('ice', 'dragon'), 2); assert.equal(elemMult('dragon', 'dark'), 2);
  assert.equal(elemMult('dark', 'neutral'), 2); assert.equal(elemMult('neutral', 'dark'), 1);
  assert.equal(elemMult('neutral', 'neutral'), 1); assert.equal(elemMult('fire', 'fire'), 1); assert.equal(elemMult('fire', 'ground'), 1);
  assert.equal(elemMult(), 1);
  // 이중 속성: 4배 · 1배(2배와 반) · 반의 반
  assert.equal(elemMult('dragon', 'water', 'dark'), 4); assert.equal(elemMult('fire', 'grass', 'dragon'), 1); assert.equal(elemMult('dragon', 'electric', 'light'), 0.25); assert.equal(elemMult('dark', 'neutral', 'dark'), 1);
  // 균형: 노말 말고는 모두 셋에게 2배 · 둘에게 반, 겹치지 않고, 어느 속성이든 약점이 있다
  for (const T of [ELEM_BEATS, ELEM_DULL]) for (const [a, list] of Object.entries(T)) { assert.ok(ELEMENTS[a]); assert.equal(new Set(list).size, T === ELEM_BEATS ? 3 : 2, a); for (const d of list) assert.ok(ELEMENTS[d]); }
  for (const e of Object.keys(ELEMENTS)) { assert.ok(e === 'neutral' ? !ELEM_BEATS[e] && !ELEM_DULL[e] : !ELEM_BEATS[e].some((d) => ELEM_DULL[e].includes(d)), e); assert.ok(Object.values(ELEM_BEATS).some((l) => l.includes(e)), `${e} 약점`); }
  // 몬스터 속성: 있는 속성이고 둘이 서로 다르다 · 속성을 못 바꾸는 마법사 2차 직업이 반의 반만 들어가는 몬스터는 없다
  for (const k in M) {
    const E = monEls(k); assert.ok(E.length === new Set(E).size && E.every((e) => ELEMENTS[e]), k);
    for (const J of Object.values(JOB2)) if (J.base === 'mage' && J.el) assert.ok(elemMult(J.el, ...E) >= 0.5, `${J.name ?? J.el} → ${M[k].name}`);
  }
  assert.deepEqual([fireRes('meok'), iceRes('meok'), fireRes('domabaem'), elecRes('bandi'), elecRes('soettong'), elecRes('saseum')], [0.3, 0.2, 0.6, 0.6, 0.6, 0.6]); // 이중 속성이면 더 잘 버티는 쪽
  for (const [k, m] of Object.entries(M)) assert.ok(ELEMENTS[m.el], `${k} 속성`);
  console.log('world.check (속성): ok');
}
// 속성 내성: Lv1 은 0, 레벨마다 직업 res 만큼 노말 빼고 모든 속성에, 노말은 부여한 내성만, 한도 RESIST_MAX
{
  const { abilitiesOf, statsOf, resistCut, RESIST_MAX, ELEMENTS } = await import('./world.js');
  const at = (lv, job) => abilitiesOf(statsOf(lv, job), lv, job);
  const one = at(1, '');
  assert.deepEqual(Object.keys(one.resist).sort(), Object.keys(ELEMENTS).sort());
  for (const v of Object.values(one.resist)) assert.equal(v, 0);
  const mage = at(30, 'mage');
  assert.ok(Math.abs(mage.resist.fire - 0.145) < 1e-9, `마법사 Lv30 불 내성 ${mage.resist.fire}`);
  assert.ok(mage.resist.fire > at(30, 'warrior').resist.fire, '마법사가 전사보다 내성이 높다');
  assert.ok(Math.abs(resistCut(mage.resist, 'fire') - 0.855) < 1e-9);
  assert.equal(resistCut(mage.resist, 'neutral'), 1); assert.equal(resistCut(mage.resist), 1); assert.equal(resistCut({ neutral: 0.1 }), 0.9);
  assert.equal(resistCut({ fire: 0.9 }, 'fire'), 1 - RESIST_MAX);
  assert.equal(resistCut(undefined, 'fire'), 1);
  console.log('world.check (속성 내성): ok');
}
// 속성 공격력: Lv1 은 0, 레벨마다 직업 eatk 만큼 노말 빼고 모든 속성에, 노말은 속성 강화만, 한도 ELEM_ATK_MAX
{
  const { abilitiesOf, statsOf, elemAtkMult, ELEM_ATK_MAX, ELEMENTS } = await import('./world.js');
  const at = (lv, job) => abilitiesOf(statsOf(lv, job), lv, job);
  const one = at(1, '');
  assert.deepEqual(Object.keys(one.elemAtk).sort(), Object.keys(ELEMENTS).sort());
  for (const v of Object.values(one.elemAtk)) assert.equal(v, 0);
  const mage = at(30, 'mage');
  assert.ok(Math.abs(mage.elemAtk.fire - 0.145) < 1e-9, `마법사 Lv30 불 공격력 ${mage.elemAtk.fire}`);
  assert.ok(mage.elemAtk.fire > at(30, 'warrior').elemAtk.fire, '마법사가 전사보다 속성 공격력이 높다');
  assert.ok(Math.abs(elemAtkMult(mage.elemAtk, 'fire') - 1.145) < 1e-9);
  assert.equal(elemAtkMult(mage.elemAtk, 'neutral'), 1); assert.equal(elemAtkMult(mage.elemAtk), 1);
  assert.equal(elemAtkMult({ fire: 3 }, 'fire'), 1 + ELEM_ATK_MAX);
  assert.equal(elemAtkMult(undefined, 'fire'), 1);
  console.log('world.check (속성 공격력): ok');
}

// 질풍베기: 다 달린 자리에서 지나온 길(뒤로 4.5m)과 앞 0.9m, 옆 0.8m 안만 맞는다
import { inGale, SKILLS as SK, ANIM as AN } from './world.js';
{
  assert.equal(SK.gale.job, 'thief');
  assert.equal(SK.gale.weapons.dagger, AN.GALE);
  assert.equal(SK.twinGale.j2, 'dual');
  assert.equal(SK.guard.j2, 'knight');
  assert.equal(SK.guard.weapons.knightSword, AN.GUARD_KNIGHT);
  assert.ok(SK.guard.stun <= 1, '패링 멈춤은 서버가 1초까지만 전한다 (monHit st)');
  assert.deepEqual(SK.knightStance.weapons, { knightSword: AN.KNIGHT_STANCE });
  assert.ok(SK.knightStance.j2 === 'knight' && SK.knightStance.desc.includes(`${SK.knightStance.dur}초`) && SK.knightStance.desc.includes(`${SK.knightStance.shield * 100}%`), '방어태세 설명의 숫자');
  assert.equal(SK.twinGale.weapons.twinSword, AN.TWIN_GALE);
  assert.ok(inGale(0, 0, 0, 0.85, -2, 4.5, SK.twinGale.width) && !inGale(0, 0, 0, 0.85, -2), 'X자 돌진베기는 질풍베기보다 조금 넓게');
  // 북쪽(+z)을 보고 (0,0)에서 다 달렸다
  assert.ok(inGale(0, 0, 0, 0, -2, 4.5)); // 지나온 길 한가운데
  assert.ok(inGale(0, 0, 0, 0.7, -4.6, 4.5)); // 출발점 바로 옆
  assert.ok(inGale(0, 0, 0, 0, 0.8, 4.5)); // 바로 앞
  assert.ok(!inGale(0, 0, 0, 0, -5.2, 4.5)); // 출발점보다 뒤
  assert.ok(!inGale(0, 0, 0, 1.0, -2, 4.5)); // 길에서 옆으로 멀리
  assert.ok(!inGale(0, 0, 0, 0, -3, 2)); // 나무에 막혀 2m만 달렸으면 그 뒤는 안 맞는다
  console.log('world.check (질풍베기): ok');
}

// 풍선 선물 상자: 마을회관 레벨에 비례해 늘어난다 (Lv0 ×1 · Lv5 ×2 · Lv10 ×3)
{
  const { rollGift, giftHall } = await import('./world.js');
  assert.equal(giftHall(0), 1); assert.equal(giftHall(3), 1.6); assert.equal(giftHall(10), 3);
  const lo = () => 0; // 첫 칸(돈)의 가장 적은 값
  assert.equal(rollGift(0, lo, 0).n, 80);
  assert.equal(rollGift(0, lo, 5).n, 160);
  assert.equal(rollGift(3, lo, 10).n, 9000);
}
