// 지하 던전 규칙 자가 점검: node shared/abyss.check.js
import assert from 'node:assert/strict';
import {
  ABYSS, ABYSS_SLOTS, ABYSS_AT, ABYSS_TIERS, ABYSS_GRID, ABYSS_MOB_MAX, ABYSS_STATS, ABYSS_RELICS, ABYSS_BOONS, ABYSS_BOX,
  abyssSlot, inAbyss, abyssMobId, abyssTierNo, abyssTier, abyssLoop, abyssBossFloor, abyssMobLv, abyssPower, abyssCrowd, abyssPoints, abyssNeed, abyssPicksAt,
  abyssRand, abyssKinds, abyssFloor, abyssCards, abyssPay, abyssReward,
} from './abyss.js';
import { ABYSS_JOBS, abyssJob2s, abyssSkills, abyssState, abyssDeck, abyssHero } from './abyss-hero.js';
import { DG, DG_SLOTS, DG_LONG, DG_PATH, dgOpenMask, dgReach, dgMobLv } from './dungeon.js';
import { MONSTERS, MON_TOP_LV, FIELD, JOBS, JOB2, SKILLS, JOB_STRIKE, JOB2_LEVEL, monsterStats, defCut, HURT_ALL } from './world.js';
import { FOREST } from './forest.js';
import { SWAMP } from './swamp.js';
import { DESERT } from './desert.js';
import { RAID } from './raid.js';
import { RUSH, RUSH_SLOTS, RUSH_CAMP } from './rush.js';

// ── 자리: 지하 던전 칸은 다른 땅과 겹치지 않는다 ──
{
  const rect = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });
  const mine = ABYSS_SLOTS.map((x) => rect(x - ABYSS_AT.half, x + ABYSS_AT.half, ABYSS_AT.z0, ABYSS_AT.z1));
  const others = {
    '들판': rect(FIELD.x - FIELD.r - 20, FIELD.x + FIELD.r + 20, FIELD.z - FIELD.r - 20, FIELD.z + FIELD.r + 20), // 가장자리 숲까지 넉넉히
    '깊은 숲': rect(FOREST.x0 - 20, FOREST.x1 + 20, FOREST.z0 - 20, FOREST.z1 + 20),
    '안개 늪': rect(SWAMP.x0 - 20, SWAMP.x1 + 20, SWAMP.z0 - 20, SWAMP.z1 + 20),
    '사막': rect(DESERT.x0 - 30, DESERT.x1 + 30, DESERT.z0 - 50, DESERT.z1 + 30),
    '던전 칸': rect(DG_SLOTS[0] - DG.half, DG_SLOTS.at(-1) + DG.half, DG_LONG.z0, DG_LONG.z1),
    '몬스터 러시 야영지': rect(RUSH_SLOTS[0] - RUSH_CAMP.half - 12, RUSH_SLOTS.at(-1) + RUSH_CAMP.half + 12, RUSH_CAMP.z - RUSH_CAMP.half - 12, RUSH_CAMP.z + RUSH_CAMP.half + 12), // 야영지 둘레 숲 바닥까지
    '레이드': rect(RAID.x - RAID.r - 10, RAID.x + RAID.r + 10, RAID.z - RAID.r - 10, RAID.z + RAID.r + 10),
  };
  const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
  for (const [name, r] of Object.entries(others)) assert.ok(!mine.some((m) => hit(m, r)), `지하 던전 칸이 ${name}와(과) 겹침`);
  ABYSS_SLOTS.forEach((x, k) => { if (k) assert.ok(x - ABYSS_SLOTS[k - 1] >= ABYSS_AT.half * 2, '칸끼리 겹침'); });
  assert.equal(ABYSS_AT.z1 - ABYSS_AT.z, ABYSS_AT.z - ABYSS_AT.z0);
  assert.equal(abyssSlot(ABYSS_SLOTS[2] + 5, ABYSS_AT.z - 70), 2);
  assert.ok(!inAbyss(DG_SLOTS[0], DG.z) && !inAbyss(0, 0) && !inAbyss(ABYSS_SLOTS[0], ABYSS_AT.z1 + 1));
  // 몬스터 이름: 칸마다 100 안 · 이웃한 세 층이 서로 다른 차례
  assert.ok(3 * ABYSS_MOB_MAX <= 100);
  assert.notEqual(abyssMobId(1, 4, 0), abyssMobId(1, 5, 0));
  assert.equal(abyssMobId(2, 5, 7), 'a267');
  console.log('abyss.check (자리): ok');
}

// ── 규칙 숫자 ──
{
  assert.equal(ABYSS.top, MON_TOP_LV);
  assert.equal(ABYSS.job2, JOB2_LEVEL);
  assert.equal(ABYSS.enter, RUSH.lv, '포탈을 같이 쓰는 몬스터 러시와 입장 레벨이 같음');
  assert.deepEqual([1, 5, 6, 10, 11, 16, 20, 21].map(abyssMobLv), [10, 18, 20, 28, 30, 40, 48, 50]);
  assert.deepEqual([1, 5, 6, 20, 21, 41].map((d) => [abyssTierNo(d), abyssTier(d).key, abyssLoop(d)]), [[0, 'soil', 0], [0, 'soil', 0], [1, 'root', 0], [3, 'tomb', 0], [4, 'soil', 1], [8, 'soil', 2]]);
  assert.ok(abyssBossFloor(5) && abyssBossFloor(20) && !abyssBossFloor(6));
  assert.equal(abyssPower(28), 1); // 지하 28층이 Lv64, 29층부터 한도(Lv65)
  assert.ok(Math.abs(abyssPower(29) - 1.09) < 1e-9 && Math.abs(abyssPower(31) - 1.09 ** 3) < 1e-9, '레벨 한도 뒤로는 층마다 +9%');
  for (let d = 2; d <= 60; d++) assert.ok(abyssMobLv(d) * abyssPower(d) > abyssMobLv(d - 1) * abyssPower(d - 1), `${d}층이 앞 층보다 안 셈`);
  assert.deepEqual([1, 2, 3, 4, 9].map((n) => abyssCrowd('hp', n)), [1, 1.6, 2.4, 3.2, 3.2]);
  assert.equal(abyssPoints({ boss: true }, 4), 10);
  assert.equal(abyssPoints({}, 4), 0.5);
  assert.deepEqual([1, 6, 21].map(abyssNeed), [4, 5, 8]);
  assert.deepEqual([11, 15, 30, 35].map(abyssPicksAt), [['stat'], ['stat', 'skill'], ['stat', 'job2'], ['stat', 'skill']]);
  // 몬스터: 적어 둔 기본 레벨이 world.js 와 같음 · 보스는 필드보스
  for (const T of ABYSS_TIERS) for (const [kind, base] of [...T.mobs, ...T.boss]) assert.equal(MONSTERS[kind]?.lv, base, `${kind} 기본 레벨`);
  assert.equal(new Set(ABYSS_TIERS.flatMap((T) => T.mobs.map(([k]) => k))).size, ABYSS_TIERS.reduce((a, T) => a + T.mobs.length, 0), '구역끼리 몬스터가 안 겹침');
  console.log('abyss.check (규칙): ok');
}

// ── 굴: 1~40층 × 씨앗 × 사람 수 ──
{
  let most = 0, floors = 0;
  const seen = { fight: 0, elite: 0, shrine: 0, trap: 0, loop: 0, riddle: 0 };
  for (let depth = 1; depth <= 40; depth++) for (let seed = 1; seed <= 40; seed++) for (const n of [1, 4]) {
    const D = abyssFloor(seed * 7919, depth, n), tag = `${depth}층 씨앗 ${seed} ${n}명`;
    floors++;
    assert.deepEqual(JSON.parse(JSON.stringify(abyssFloor(seed * 7919, depth, n))), JSON.parse(JSON.stringify(D)), `${tag}: 같은 씨앗인데 굴이 다름`);
    const boss = abyssBossFloor(depth), Z = D.zones;
    // 방 수와 종류
    assert.ok(boss ? Z.length === 4 : Z.length >= 4 && Z.length <= 6, `${tag}: 방 ${Z.length}개`);
    assert.equal(D.rooms[0], 'start');
    assert.equal(D.rooms.at(-1), boss ? 'boss' : 'stairs');
    const count = (k) => D.rooms.filter((r) => r === k).length;
    assert.ok(count('start') === 1 && count('shrine') === 1 && count('stairs') + count('boss') === 1 && count('fight') >= 1 && count('elite') <= 1, `${tag}: ${D.rooms}`);
    assert.ok(!boss || count('elite') === 0);
    Z.forEach((z, g) => {
      assert.equal(z.r, D.rooms[g] === 'boss' ? ABYSS_GRID.bossR : ABYSS_GRID.r);
      assert.ok(Math.abs(z.dx) + z.r < ABYSS_AT.half - 1 && Math.abs(z.dz) + z.r < ABYSS_AT.z1 - ABYSS_AT.z - 1, `${tag}: ${g}번 방이 칸 밖`);
      assert.equal(D.zoneMobs[g].length > 0, ['fight', 'elite', 'boss'].includes(D.rooms[g]), `${tag}: ${D.rooms[g]} 방 몬스터`);
      if (D.rooms[g] === 'shrine') assert.ok(ABYSS_BOONS[z.boon]);
      for (let h = 0; h < g; h++) assert.ok(Math.hypot(z.dx - Z[h].dx, z.dz - Z[h].dz) > z.r + Z[h].r + 2, `${tag}: 방 ${h}·${g} 겹침`);
    });
    // 길목: 이웃한 방끼리 · 문 둘 자리가 있음 · 다른 방을 스치지 않음
    assert.ok(D.links.length >= Z.length - 1 && D.links.length <= Z.length);
    for (const L of D.links) {
      assert.ok(L.t1 - L.t0 >= 2, `${tag}: 길목이 너무 짧음 ${L.a}-${L.b}`);
      Z.forEach((z, g) => {
        if (g === L.a || g === L.b) return;
        const t = Math.max(0, Math.min(L.len, (z.dx - L.ax) * L.ux + (z.dz - L.az) * L.uz));
        assert.ok(Math.hypot(z.dx - L.ax - L.ux * t, z.dz - L.az - L.uz * t) > z.r + DG_PATH + 1, `${tag}: 길목 ${L.a}-${L.b} 이 ${g}번 방을 스침`);
      });
    }
    assert.equal(D.links.filter((L) => L.a === D.stairs || L.b === D.stairs).length, 1, `${tag}: 끝 방은 길이 하나`);
    // 몬스터: 수 · 레벨 · 종류
    const T = abyssTier(depth), natives = Object.fromEntries(ABYSS_TIERS.flatMap((x) => [...x.mobs, ...x.boss]));
    assert.ok(D.mobs.length <= ABYSS_MOB_MAX, `${tag}: 몬스터 ${D.mobs.length}`);
    most = Math.max(most, D.mobs.length);
    D.mobs.forEach((m, i) => {
      const lv = dgMobLv(D, i, 0);
      assert.equal(lv, D.mobLv + (m.boss ? ABYSS.bossUp : 0));
      assert.ok(natives[m.kind] <= lv, `${tag}: ${m.kind} 기본 Lv ${natives[m.kind]} > ${lv}`);
      assert.ok(m.boss ? T.boss.some(([k]) => k === m.kind) : abyssKinds(depth).includes(m.kind), `${tag}: ${m.kind}`);
      assert.ok(Math.hypot(m.dx - Z[m.zone].dx, m.dz - Z[m.zone].dz) + m.r < Z[m.zone].r - 1, `${tag}: 몬스터가 방 가장자리 밖`);
      assert.equal(m.more && m.zone !== D.riddle, false, `${tag}: 수수께끼 방이 아닌데 덤 몬스터`);
    });
    assert.equal(D.boss >= 0, boss);
    assert.equal(D.riddle >= 0, !boss);
    if (!boss) assert.equal(D.rooms[D.riddle], 'fight');
    if (D.riddle >= 0) { const m = D.zoneMobs[D.riddle].filter((i) => D.mobs[i].more).length, b = D.zoneMobs[D.riddle].length - m; assert.equal(m, Math.ceil(b * 0.5), `${tag}: 틀리면 1.5배`); }
    // 문: 아무것도 안 잡으면 끝 방에 못 감 · 닿는 방을 어떤 차례로 비워도 끝 방에 닿음 (수수께끼를 맞혀 덤 몬스터가 없을 때 · 틀려서 있을 때)
    for (const wrong of [false, true]) {
      const dead = new Set(D.mobs.flatMap((m, i) => (m.more && !wrong ? [i] : [])));
      assert.ok(!dgReach(D, dgOpenMask(D, dead, false)).has(1) || Z.length < 2, `${tag}: 출발 전인데 열림`);
      assert.ok(!dgReach(D, dgOpenMask(D, dead)).has(D.stairs), `${tag}: 싸우지 않고 끝 방에 닿음`);
      const rand = abyssRand(seed + depth * 100 + (wrong ? 1 : 0));
      for (let step = 0; step < 10; step++) {
        const open = [...dgReach(D, dgOpenMask(D, dead))].filter((g) => D.zoneMobs[g].some((i) => !dead.has(i)));
        if (!open.length) break;
        const g = open[Math.floor(rand() * open.length)];
        if (g === D.stairs && open.length > 1) continue; // 보스는 맨 나중에도 잡을 수 있음
        D.zoneMobs[g].forEach((i) => dead.add(i));
      }
      assert.equal(dgReach(D, dgOpenMask(D, dead)).size, Z.length, `${tag}: 다 비워도 못 가는 방이 있음`);
      assert.equal(dead.size, D.mobs.length);
    }
    // 기믹
    const traps = Z.filter((z) => z.trap).length + (D.mud ? 1 : 0);
    const deep = D.loop > 0; // 21층부터: 기믹 방이 늘 나오고 하나 더 나올 수 있다 (구역 것이 아닌 기믹도)
    assert.ok(traps <= (deep ? 2 : 1) && (traps === 0 || deep || T.traps.length > 0));
    if (deep && Z.filter((z, g) => D.rooms[g] === 'fight').length > (D.rooms.includes('boss') ? 0 : 1)) assert.ok(traps >= 1, '깊은 곳은 기믹 방이 늘 있다');
    assert.equal(new Set(Z.filter((z) => z.trap).map((z) => z.trap.kind)).size, Z.filter((z) => z.trap).length, '같은 기믹이 두 번 나오지 않는다');
    Z.forEach((z, g) => { if (z.trap) assert.ok(D.rooms[g] === 'fight' && g !== D.riddle && (deep || T.traps.includes(z.trap.kind))); });
    seen.fight += count('fight'); seen.elite += count('elite'); seen.shrine += 1; seen.trap += traps; seen.loop += D.links.length - (Z.length - 1); seen.riddle += D.riddle >= 0 ? 1 : 0;
  }
  assert.ok(seen.elite > 0 && seen.trap > 0 && seen.loop > 0);
  console.log(`abyss.check (굴): ok — ${floors}층 · 가장 많은 몬스터 ${most} · 층마다 평균 보통 방 ${(seen.fight / floors).toFixed(2)} · 정예 방 ${(seen.elite / floors).toFixed(2)} · 기믹 ${(seen.trap / floors).toFixed(2)} · 고리 ${(seen.loop / floors).toFixed(2)}`);
}

// ── 카드 ──
{
  const rand = abyssRand(77);
  for (const job of ABYSS_JOBS) {
    assert.ok(abyssJob2s(job).length >= 1, `${job} 2차 갈래`);
    assert.ok(abyssSkills(job).includes(JOB_STRIKE[job]));
    const picks = [];
    for (let lv = ABYSS.lv + 1; lv <= 60; lv++) for (const type of abyssPicksAt(lv)) {
      const st = abyssState(job, picks), cards = abyssCards(rand, type, abyssDeck(st));
      assert.ok(cards.length >= 1 && cards.length <= 3, `${job} Lv${lv} ${type}: ${cards.length}장`);
      assert.equal(new Set(cards.map((c) => c.t + c.id)).size, cards.length, '같은 카드가 두 장');
      for (const c of cards) {
        if (c.t === 'stat') assert.ok(ABYSS_STATS.some((s) => s.id === c.id) && !(c.big && c.id === 'potion'));
        if (c.t === 'skill') assert.ok(abyssSkills(job, st.j2).includes(c.id) && !st.sk.includes(c.id), `${job}: ${c.id}`);
        if (c.t === 'up') assert.ok(SKILLS[c.id].type === 'active' && st.sk.includes(c.id) && st.ups[c.id] < ABYSS.up.max);
        if (c.t === 'relic') assert.ok(ABYSS_RELICS.some((r) => r.id === c.id) && !st.relics.includes(c.id));
        if (c.t === 'job2') assert.ok(lv === ABYSS.job2 && JOB2[c.id].base === job);
      }
      if (type === 'stat') assert.equal(cards.length, 3);
      if (type === 'job2') assert.deepEqual(cards.map((c) => c.id), abyssJob2s(job));
      picks.push(cards[Math.floor(rand() * cards.length)]);
    }
    const st = abyssState(job, picks);
    assert.ok(st.j2 && JOB2[st.j2].base === job, `${job}: Lv 30 에 2차 전직`);
    assert.deepEqual([...st.sk].sort(), abyssSkills(job, st.j2).sort(), `${job}: Lv 60 이면 스킬을 다 배움`);
    // 능력치: 카드가 쌓인 만큼 세짐
    const a = abyssHero(job, 60, picks.filter((c) => c.t !== 'stat')), b = abyssHero(job, 60, picks); // 같은 직업·스킬에서 능력치 카드만 뺀 것과 견줌
    assert.ok(b.hpMax >= a.hpMax && b.dmg >= a.dmg && b.hurt <= a.hurt && b.move <= a.move * 1.5 + 1e-9 && b.aspd >= 1);
  }
  const h0 = abyssHero('warrior', 20, []), h1 = abyssHero('warrior', 20, [{ t: 'stat', id: 'hp' }, { t: 'stat', id: 'hp', big: true }, { t: 'stat', id: 'atk' }, { t: 'stat', id: 'crit' }, { t: 'skill', id: 'whirl' }, { t: 'up', id: 'whirl' }, { t: 'skill', id: 'fireball' }]);
  assert.ok(Math.abs(h1.hpMax - h0.hpMax * 1.15 ** 3) <= 1);
  assert.ok(Math.abs(h1.dmg - h0.dmg * 1.12) < 1e-9 && Math.abs(h1.crit - h0.crit - 0.04) < 1e-9);
  assert.deepEqual(h1.sk, ['slash', 'whirl'], '다른 직업 스킬 카드는 안 먹힘');
  assert.deepEqual([h1.skillDmg.whirl, h1.skillCool.whirl, h1.skillDmg.slash], [1.2, 0.9, 1]);
  console.log('abyss.check (카드 · 지하 캐릭터): ok');
}

// ── 보상과 하루 한도 ──
{
  assert.deepEqual(abyssPay(1), { money: 40, mobs: 3 });
  assert.deepEqual(abyssPay(10), { money: 480, mobs: 13 });
  assert.equal(abyssReward(10).money, 1200);
  assert.equal(abyssReward(20).money, 4000);
  assert.equal(abyssReward(11, 8).money, abyssPay(9).money + abyssPay(10).money + abyssPay(11).money);
  assert.deepEqual([abyssReward(8, 8).money, abyssReward(5, 8).money, abyssReward(0).mobs], [0, 0, 0], '다시 깨면 0');
  assert.ok(abyssReward(25).money > abyssReward(20).money + 5 * abyssPay(20).money / 6, '21층부터도 보상이 늚');
  for (const f of Object.keys(ABYSS_BOX)) assert.ok(abyssBossFloor(Number(f)));
  console.log('abyss.check (보상): ok');
}

// ── 맷집 보기 (점검이 아니라 숫자 다듬기용): 카드 없이 몬스터 레벨과 같은 지하 레벨일 때, 그 층 몬스터 보통 공격 몇 대에 쓰러지나 ──
{
  const rows = [];
  for (const depth of [1, 5, 10, 15, 20]) {
    const lv = abyssMobLv(depth), kinds = abyssKinds(depth);
    const hits = ABYSS_JOBS.map((job) => {
      const ab = abyssHero(job, lv, []);
      return Math.min(...kinds.map((k) => ab.hpMax / (monsterStats(k, lv).atk * abyssPower(depth) * defCut(ab.def) * ab.hurt * HURT_ALL)));
    });
    hits.forEach((h, i) => assert.ok(h > 1.5, `${depth}층 ${JOBS[ABYSS_JOBS[i]].name}: ${h.toFixed(1)}대에 쓰러짐`));
    rows.push(`${depth}층(Lv${lv}) ${ABYSS_JOBS.map((j, i) => `${JOBS[j].name} ${hits[i].toFixed(1)}`).join(' · ')}`);
  }
  console.log('abyss.check (맷집, 가장 아픈 몬스터 기준 몇 대):\n  ' + rows.join('\n  '));
}

// ── 레벨 벌어짐 보기 (숫자 다듬기용): 방을 모두 돌며(수수께끼는 맞힘) 내려갈 때, 층에 들어설 때의 지하 레벨과 그 층 몬스터 레벨 ──
{
  const at = {};
  const SEEDS = 40;
  for (let seed = 1; seed <= SEEDS; seed++) {
    let lv = ABYSS.lv, pts = 0;
    for (let depth = 1; depth <= 30; depth++) {
      at[depth] = (at[depth] ?? 0) + lv / SEEDS;
      const D = abyssFloor(seed * 104729, depth, 1);
      pts += D.mobs.reduce((a, m) => a + (m.more ? 0 : abyssPoints(m, 1)), 0);
      while (pts >= abyssNeed(depth)) { pts -= abyssNeed(depth); lv++; }
    }
  }
  const line = [1, 3, 5, 6, 10, 11, 15, 16, 20, 25, 30].map((d) => `${d}층 Lv${at[d].toFixed(0)}/${abyssMobLv(d)}`).join(' · ');
  assert.ok(at[6] >= abyssMobLv(6) - 4 && at[11] >= ABYSS.job2 - 6, '방을 다 돌면 첫 구역은 몬스터 레벨을 따라가고, 3구역 들머리쯤 2차 전직에 닿음');
  console.log('abyss.check (지하 레벨/몬스터 레벨, 방을 다 돌 때):\n  ' + line);
}
