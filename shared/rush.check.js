// 몬스터 러시 점검: node shared/rush.check.js
// 야영지 자리가 다른 맵과 겹치지 않는지 · 들어오는 자리와 걸을 곳 · 막힌 곳 · 자리마다 친구가 따로 보이는지
import assert from 'node:assert';
import {
  RUSH_PORTAL, RUSH, RUSH_CAMP, RUSH_SLOTS, RUSH_REST, RUSH_CAVES, RUSH_FENCES, RUSH_EXIT,
  rushSlot, inRush, rushWorld, rushArrive, rushExitPortal, atRushExit, rushBlocked,
  RUSH_TIERS, RUSH_POOLS, rushRound, rushWave, rushMobId, rushMobOf, rushSpawn,
  RUSH_BOSS, RUSH_BOSSES, rushBossOf, rushRest, rushBossSpawn, rushDropAt, rushRestClamp,
} from './rush.js';
import { MONSTERS, MON_TOP_LV, BOSS_KINDS, isBlocked, inField, FIELD, fieldEdge, PORTALS, PORTAL, PLAYER_RADIUS, DONATE } from './world.js';
import { inDungeon, dgCrowd } from './dungeon.js';
import { inRaid } from './raid.js';
import { inForest } from './forest.js';
import { inSwamp } from './swamp.js';
import { inDesert } from './desert.js';
import { inRace, PLAY_PORTAL } from './race.js';
import { inArena } from './duel.js';
import { mapKey } from './house.js';

// 자리 수: 반 전체(32명)가 한꺼번에
assert.ok(RUSH_SLOTS.length * RUSH.max >= 32, '자리 × 사람 수가 32명보다 적음');

// 자리끼리 겹치지 않고, 자리 칸 전체가 다른 맵 밖이다 (들판 쪽 맵이라 inField 는 참)
const H = RUSH_CAMP.half;
RUSH_SLOTS.forEach((sx, k) => {
  if (k) assert.ok(sx - RUSH_SLOTS[k - 1] >= H * 2, `자리 ${k - 1}·${k} 가 겹침`);
  for (let x = sx - H + 0.5; x < sx + H; x += 2) for (let z = RUSH_CAMP.z - H + 0.5; z < RUSH_CAMP.z + H; z += 2) {
    assert.strictEqual(rushSlot(x, z), k, `자리 ${k} 안 (${x}, ${z}) 가 다른 자리로 잡힘`);
    assert.ok(inField(x, z), '야영지는 들판 쪽 맵이어야 함');
    for (const [name, f] of Object.entries({ 던전: inDungeon, 레이드: inRaid, 숲: inForest, 늪: inSwamp, 사막: inDesert, 경주장: inRace, 대결장: inArena }))
      assert.ok(!f(x, z), `자리 ${k} 가 ${name}과 겹침 (${x}, ${z})`);
    assert.ok(Math.hypot(x - FIELD.x, z - FIELD.z) > fieldEdge(x, z) + 30, `자리 ${k} 가 들판에 너무 가까움 (${x}, ${z})`);
  }
  assert.strictEqual(rushSlot(sx, RUSH_CAMP.z - H - 1), -1, '자리 북쪽 밖');
  assert.strictEqual(rushSlot(sx, RUSH_CAMP.z + H + 1), -1, '자리 남쪽 밖');
});
assert.ok(!inRush(FIELD.x, FIELD.z) && !inRush(RUSH_PORTAL.x, RUSH_PORTAL.z) && !inRush(170, 224) && !inRush(460, 230), '들판·광장·던전·레이드는 야영지가 아님');

// 걸을 곳: 들어오는 자리 · 빈터 가운데 · 빈터 가장자리 안쪽 · 쉼터 → 빈터로 걸어갈 수 있다
const walk = (x, z) => !isBlocked(x, z, PLAYER_RADIUS);
RUSH_SLOTS.forEach((_, k) => {
  const a = rushArrive(k);
  assert.ok(walk(a.x, a.z), `자리 ${k} 들어오는 자리가 막힘`);
  assert.ok(!atRushExit(a.x, a.z), `자리 ${k} 들어오자마자 나가는 포탈에 닿음`);
  const c = rushWorld(k, 0, 0);
  assert.ok(walk(c.x, c.z), `자리 ${k} 빈터 가운데가 막힘`);
  for (let x = a.x; x < c.x; x += 0.25) assert.ok(walk(x, a.z), `자리 ${k} 쉼터에서 빈터로 가는 길이 막힘 (x ${x})`);
  for (let i = 0; i < 64; i++) {
    const t = (i / 64) * Math.PI * 2, r = RUSH_CAMP.r;
    const inR = rushWorld(k, Math.sin(t) * (r - 1), Math.cos(t) * (r - 1));
    const out = rushWorld(k, Math.sin(t) * (r + 1.5), Math.cos(t) * (r + 1.5));
    assert.ok(walk(inR.x, inR.z) || RUSH_FENCES.some((f) => Math.hypot(inR.x - c.x - f.dx, inR.z - c.z - f.dz) < f.r + 1), `자리 ${k} 빈터 안쪽이 막힘`);
    if (Math.hypot(out.x - c.x - RUSH_REST.dx, out.z - c.z - RUSH_REST.dz) > RUSH_REST.r) assert.ok(!walk(out.x, out.z), `자리 ${k} 빈터 밖으로 나가짐`);
  }
  // 굴: 빈터 밖 (학생은 못 들어감) · 자리 칸 안
  for (const cave of RUSH_CAVES) {
    const p = rushWorld(k, cave.dx, cave.dz);
    assert.ok(!walk(p.x, p.z), `자리 ${k} ${cave.name} 속으로 들어가짐`);
    assert.strictEqual(rushSlot(p.x, p.z), k, `${cave.name} 이 자리 칸 밖`);
  }
  // 바리케이드: 부딪힌다 · 빈터 안 · 가운데와 쉼터 길목을 막지 않는다
  for (const f of RUSH_FENCES) {
    const p = rushWorld(k, f.dx, f.dz);
    assert.ok(!walk(p.x, p.z), '바리케이드를 뚫고 지나감');
    assert.ok(Math.hypot(f.dx, f.dz) + f.r < RUSH_CAMP.r - 2, '바리케이드가 빈터 가장자리에 걸침');
    assert.ok(Math.abs(f.dz) - f.r > 2.5, '바리케이드가 가운데 길(쉼터 → 동쪽 굴)을 막음');
  }
  // 나가는 포탈: 닿을 수 있고, 닿으면 나가는 것으로 본다
  const e = rushExitPortal(k);
  assert.ok(walk(e.x, e.z) && atRushExit(e.x, e.z), `자리 ${k} 나가는 포탈에 못 들어감`);
  assert.ok(!walk(e.x, e.z + PORTAL.half) && !walk(e.x, e.z - PORTAL.half), '나가는 포탈 기둥을 뚫고 지나감');
  assert.ok(Math.abs(e.rot - RUSH_EXIT.rot) < 1e-9);
});

// 자리마다 친구가 따로 보인다 (서버 updateViews 의 mapKey)
const keys = RUSH_SLOTS.map((_, k) => { const c = rushWorld(k, 0, 0); return mapKey(c.x, c.z, true); });
assert.strictEqual(new Set(keys).size, RUSH_SLOTS.length, '야영지 자리끼리 친구가 섞여 보임');
assert.ok(!keys.includes(mapKey(FIELD.x, FIELD.z, true)), '야영지와 들판 친구가 섞여 보임');
RUSH_SLOTS.forEach((_, k) => { const a = rushArrive(k), c = rushWorld(k, 0, 0); assert.strictEqual(mapKey(a.x, a.z, true), mapKey(c.x, c.z, true), '쉼터와 빈터가 다른 맵으로 잡힘'); });

// 광장의 들어가는 포탈: 걸어서 닿고, 다른 포탈·기부함과 떨어져 있다
assert.ok(walk(RUSH_PORTAL.x, RUSH_PORTAL.z), '들어가는 포탈 자리가 막힘');
for (const q of [...PORTALS, PLAY_PORTAL, DONATE]) assert.ok(Math.hypot(q.x - RUSH_PORTAL.x, q.z - RUSH_PORTAL.z) > 4, `들어가는 포탈이 ${q.name} 과 너무 가까움`);

// ── 라운드 표와 떼 구성 ──
assert.strictEqual(RUSH_TIERS.at(-1).to, RUSH.rounds, '구간 표가 마지막 라운드까지 닿지 않음');
assert.ok(RUSH.open >= 1 && RUSH.open <= RUSH.rounds);
for (const p of RUSH_POOLS) for (const kind of p.kinds) assert.ok(MONSTERS[kind] && !BOSS_KINDS.has(kind), `떼에 없는 종류·보스가 섞임: ${kind}`);
assert.deepStrictEqual(RUSH_POOLS.map((p) => p.kinds.every((kind) => MONSTERS[kind].lv <= 19)), [true, false, false, false], '들판 구간에 높은 레벨 종류가 섞임');
let prev = null;
for (let r = 1; r <= RUSH.rounds; r++) {
  for (const base of [1, 10, 25, 45, 60]) for (const n of [1, 2, 3, 4]) {
    const R = rushRound(r, base, n);
    assert.ok(R.lv >= 1 && R.lv <= MON_TOP_LV, `${r}라운드 레벨이 한도 밖 (${R.lv})`);
    assert.ok(R.count >= 1 && R.count <= 30, `${r}라운드 마릿수가 30을 넘음`);
    assert.ok(R.live >= 1 && R.caves >= 1 && R.caves <= RUSH_CAVES.length);
    assert.ok(Math.abs(R.hpMul - RUSH_TIERS[R.tier].hp * dgCrowd(n)) < 1e-9, '체력 배수가 던전 사람 수 배수와 다름');
    const w = rushWave(77, r, base);
    assert.strictEqual(w.length, R.count);
    assert.deepStrictEqual(w, rushWave(77, r, base), '같은 씨앗인데 떼가 다름');
    const mobs = w.filter((m) => !m.boss), kinds = new Set(mobs.map((m) => m.kind));
    assert.ok(kinds.size >= 2 && kinds.size <= 3, `${r}라운드 종류 수 ${kinds.size}`);
    for (const m of mobs) assert.ok(RUSH_POOLS.find((p) => base <= p.to).kinds.includes(m.kind) && m.cave < R.caves);
    // 보스: 5라운드마다 맨 처음에 하나, 그 레벨대 보스, 하늘에서 떨어지지 않는다
    assert.strictEqual(w.filter((m) => m.boss).length, r % 5 ? 0 : 1, `${r}라운드 보스 수`);
    if (R.boss) {
      assert.ok(w[0].boss === R.boss && !w[0].sky && RUSH_BOSSES.find((p) => base <= p.to).kinds.includes(w[0].kind));
      assert.ok(R.bossLv >= R.lv && R.bossLv <= MON_TOP_LV && Math.abs(R.bossHp - RUSH_BOSS[R.boss].hp * dgCrowd(n)) < 1e-9);
    }
    // 하늘: 21라운드부터, 넷에 하나쯤
    const sky = w.filter((m) => m.sky).length;
    assert.ok(r < RUSH.skyFrom ? sky === 0 : sky >= 1 && sky <= Math.ceil(w.length / RUSH.skyEvery), `${r}라운드 하늘에서 떨어지는 수 ${sky}`);
  }
  const R = rushRound(r, 30, 1);
  if (prev) assert.ok(R.lv >= prev.lv && (R.boss || prev.boss || R.count >= prev.count), `${r}라운드가 앞 라운드보다 쉬움`);
  prev = R;
}
assert.deepStrictEqual([1, 9, 11, 19, 21, 29].map((r) => rushRound(r, 30, 1).count), [6, 10, 10, 14, 14, 18]);
assert.deepStrictEqual([5, 10, 20, 30].map((r) => rushRound(r, 30, 1).count), [6, 7, 9, 12], '보스 라운드: 졸개 60% + 보스 하나');
assert.deepStrictEqual(Array.from({ length: 30 }, (_, i) => rushBossOf(i + 1)).filter(Boolean), ['boss', 'big', 'boss', 'big', 'boss', 'final']);
assert.deepStrictEqual([4, 5, 10, 20, 30].map(rushRest), [RUSH.rest, RUSH.rest, RUSH.longRest, RUSH.longRest, RUSH.rest]);
for (const p of RUSH_BOSSES) for (const kind of p.kinds) assert.ok(MONSTERS[kind] && BOSS_KINDS.has(kind), `보스가 아닌 종류: ${kind}`);
// 한 판에서 보스가 같은 것만 되풀이되지 않는다 (종류가 여럿인 레벨대)
assert.strictEqual(new Set([5, 10, 15, 20].map((r) => rushWave(9, r, 30)[0].kind)).size, 4);
// 보스·하늘 자리: 걸을 수 있는 빈터 안. 하늘 자리는 굴에서 멀고 같은 값이 되풀이된다
RUSH_SLOTS.forEach((_, k) => {
  const b = rushBossSpawn(k);
  assert.ok(!isBlocked(b.x, b.z, 2.5), '보스 자리가 막힘');
  for (let i = 0; i < 30; i++) {
    const p = rushDropAt(k, 123, 25, i), c = rushWorld(k, 0, 0);
    assert.ok(!isBlocked(p.x, p.z, 1.2) && Math.hypot(p.x - c.x, p.z - c.z) <= 12.01, '떨어지는 자리가 막히거나 빈터 밖');
    for (const cave of RUSH_CAVES) assert.ok(Math.hypot(p.x - c.x - cave.dx, p.z - c.z - cave.dz) > 20, '떨어지는 자리가 굴 쪽');
    assert.deepStrictEqual(p, rushDropAt(k, 123, 25, i));
  }
  // 쉼터에 붙들기: 쉼터 안은 그대로, 빈터로 나가면 쉼터 안쪽 걸을 수 있는 자리로
  const a = rushArrive(k), c = rushWorld(k, 0, 0);
  assert.strictEqual(rushRestClamp(a.x, a.z), null);
  const back = rushRestClamp(c.x, c.z);
  assert.ok(back && walk(back.x, back.z) && rushRestClamp(back.x, back.z, 0.59) === null);
});
assert.strictEqual(rushRestClamp(0, 0), null);
assert.deepStrictEqual([1, 10, 20, 30].map((r) => rushRound(r, 30, 1).lv), [27, 30, 32, 35]);
assert.strictEqual(RUSH.open, RUSH.rounds, '모든 라운드가 열려 있어야 함');
assert.deepStrictEqual([1, 11, 21].map((r) => rushRound(r, 30, 4).live), [8, 9, 10]);
assert.notDeepStrictEqual(rushWave(1, 5, 12), rushWave(2, 5, 12), '씨앗이 달라도 떼가 같음');
// id: 자리·라운드·차례가 되돌아오고, 이어진 라운드끼리 겹치지 않는다. 서버가 받는 꼴(글자 하나 + 숫자 넷까지)
const ids = new Set();
for (let k = 0; k < RUSH_SLOTS.length; k++) for (const r of [4, 5, 6]) for (let i = 0; i < 30; i++) {
  const id = rushMobId(k, r, i);
  assert.ok(/^[a-z][0-9]{1,4}$/.test(id) && !ids.has(id), `id 가 겹치거나 꼴이 다름: ${id}`);
  ids.add(id);
  assert.deepStrictEqual(rushMobOf(id), { k, r3: r % 3, i });
}
assert.strictEqual(rushMobOf('d105'), null);
assert.strictEqual(rushMobOf('u890'), null);
// 나타나는 자리: 걸을 수 있고, 한 떼 안에서 서로 떨어져 있다 (여섯 자리를 돌려 쓴다)
RUSH_SLOTS.forEach((_, k) => RUSH_CAVES.forEach((_c, cave) => {
  const at = Array.from({ length: 6 }, (_v, i) => rushSpawn(k, cave, i));
  at.forEach((p, i) => {
    assert.ok(walk(p.x, p.z) && !isBlocked(p.x, p.z, 1.6), `자리 ${k} 굴 ${cave} 의 나타나는 자리 ${i} 가 막힘`);
    for (let j = 0; j < i; j++) assert.ok(Math.hypot(p.x - at[j].x, p.z - at[j].z) > 1.4, '나타나는 자리가 겹침');
  });
}));

console.log(`rush.check: ok (야영지 ${RUSH_SLOTS.length}자리 · 최대 ${RUSH_SLOTS.length * RUSH.max}명)`);

// ── 보상 ──
{
  const { rushPay, rushDay, rushRank, RUSH_PAY, rushXpKind } = await import('./rush.js');
  const all = rushPay(0, 30, 20);
  assert.strictEqual(all.coin, 3600, '완주 돈이 설계(3600)와 다름: ' + all.coin);
  assert.strictEqual(all.kills.reduce((a, k) => a + k[1], 0), 3 * 30 + 10 * 6);
  assert.deepStrictEqual(all.chests, [1, 2, 3]);
  assert.deepStrictEqual(rushPay(12, 12, 20), { coin: 0, kills: [], chests: [] }, '같은 라운드로 또 받음');
  assert.deepStrictEqual(rushPay(15, 9, 20), { coin: 0, kills: [], chests: [] });
  const part = rushPay(12, 15, 20);
  assert.strictEqual(part.coin, 30 * 2 * 3 + 150 * 2);
  assert.strictEqual(rushPay(0, 12, 20).coin + part.coin, rushPay(0, 15, 20).coin, '나눠 받은 것과 한 번에 받은 것이 다름');
  assert.deepStrictEqual(rushPay(9, 10, 20).chests, [1]);
  assert.ok(RUSH_PAY.full > 0 && typeof rushXpKind(5) === 'string' && typeof rushXpKind(50) === 'string');
  assert.deepStrictEqual(rushDay({ d: 'a', r: 7 }, 'a'), { d: 'a', r: 7 });
  assert.deepStrictEqual(rushDay({ d: 'a', r: 7 }, 'b'), { d: 'b', r: 0 });
  assert.deepStrictEqual(rushDay({ d: 'a', r: 99 }, 'a'), { d: 'a', r: 0 });
  assert.deepStrictEqual(rushDay(null, 'a'), { d: 'a', r: 0 });
  assert.deepStrictEqual(rushRank([{ name: 'a', best: 5, at: 9 }, { name: 'b', best: 9, at: 5 }, { name: 'c', best: 5, at: 3 }, { name: 'd', best: 0 }]).map((x) => x.name), ['b', 'c', 'a']);
  console.log('rush.check: 보상 ok');
}

// ── 고양이 용병 ──
{
  const { RUSH_MERC } = await import('./rush.js');
  const { MERCS } = await import('./mercs.js');
  assert.ok(MERCS.some((m) => RUSH_MERC.tools.includes(m.tool)), '가까이서 치는 용병이 없음');
  for (const r of [1, 5, 30]) {
    const a = rushRound(r, 20, 2), b = rushRound(r, 20, 2, true);
    assert.ok(b.hpMul > a.hpMul && b.hpMul < rushRound(r, 20, 3).hpMul, '용병 몫이 사람 한 명보다 큼');
    assert.deepStrictEqual([b.count, b.lv, b.live], [a.count, a.lv, a.live], '용병이 체력 말고 다른 것을 바꿈');
    if (a.boss) assert.ok(b.bossHp > a.bossHp);
  }
  console.log('rush.check: 용병 ok');
}

// ── 길이 (몬스터 체력 합) ── 혼자 30라운드의 체력 합이 그 레벨 던전 '매우 어려움' 한 판의 1.5~4배 (완주 20분 남짓을 겨냥)
{
  const { monsterStats, MONSTERS } = await import('./world.js');
  const { DUNGEONS, dgMobLv, dgMobMul, dgBossHp, dgOpenKinds } = await import('./dungeon.js');
  for (const i of dgOpenKinds()) {
    const D = DUNGEONS[i], base = D.lv[3];
    const dg = D.mobs.reduce((a, m, j) => a + (MONSTERS[m.kind] ? monsterStats(m.kind, dgMobLv(D, j, 3)).hp * dgMobMul(D, j, 1) * dgBossHp(D, j, 3) : 0), 0);
    let all = 0;
    for (let r = 1; r <= RUSH.rounds; r++) {
      const R = rushRound(r, base, 1);
      for (const m of rushWave(1234, r, base)) all += monsterStats(m.kind, m.boss ? R.bossLv : R.lv).hp * (m.boss ? R.bossHp : R.hpMul);
    }
    assert.ok(all / dg > 1.5 && all / dg < 4, `기준 Lv ${base}: 러시 체력 합이 ${D.name} 한 판의 ${(all / dg).toFixed(1)}배`);
  }
  console.log('rush.check: 길이 ok');
}
