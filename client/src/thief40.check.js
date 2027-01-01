// Lv 40 도적 스킬 점검 (docs/Lv40_스킬_설계.md 10~12장): 숫자 · 난도질이 맞는 범위와 스무 번의 박자 · 관성·분신 비율·출혈 겹의 셈
import assert from 'node:assert/strict';
import { SKILLS, JOB2, ANIM, STATUS, job2Passives, knowsSkill, abilitiesOf, inHack, inStrike, inertiaOf, cloneRate, bleedOf } from '../../shared/world.js';
import { ACTIONS, HACK_T } from './villager/actions.js';
import './villager/ninja-actions.js';
import { INSIGHT_T } from './villager/assassin-actions.js';

const job2Actives = (j2) => Object.keys(SKILLS).filter((k) => SKILLS[k].type === 'active' && SKILLS[k].j2 === j2);
for (const [j2, active, passive] of [['rogue', 'hack', 'inertia'], ['ninja', 'clone', 'starMastery'], ['assassin', 'insight', 'temper']]) {
  assert.ok(job2Actives(j2).includes(active) && job2Passives(j2).includes(passive), `${j2}: 액티브와 패시브가 하나씩`);
  assert.ok(SKILLS[active].weapons[JOB2[j2].tool], `${active}: 그 직업 무기로 쓴다`);
  assert.equal(Object.keys(SKILLS[active].weapons).length, 1, `${active}: 그 무기로만`);
  assert.equal(SKILLS[active].key, 'E', `${active}: E 키`);
  for (const id of [active, passive]) {
    assert.ok(!knowsSkill(id, [], 'thief', 40, j2) && knowsSkill(id, [id], 'thief', 40, j2), `${id}: 저절로 배우지 않고 Lv 40 스킬 퀘스트로 배운다`);
    assert.ok(!knowsSkill(id, '', 'thief', 60, j2 === 'rogue' ? 'ninja' : 'rogue'), `${id}: 다른 갈래는 못 쓴다`);
  }
  // 패시브는 능력치(공격력·치명타 따위)를 건드리지 않는다: 쓰는 곳에서만 읽는다
  const stat = { str: 10, dex: 60, int: 10, luk: 70 };
  const a = abilitiesOf(stat, 40, 'thief', [passive], j2), b = abilitiesOf(stat, 40, 'thief', [], j2);
  assert.ok(a.passives.includes(SKILLS[passive]) && !b.passives.includes(SKILLS[passive]), `${passive}: 퀘스트로 배우면 그 갈래의 패시브 목록에 든다`);
  for (const k of ['dmg', 'hurt', 'move', 'crit', 'critMult', 'avoid']) assert.equal(a[k], abilitiesOf(stat, 40, 'thief', [], '')[k], `${passive}: ${k} 를 바꾸지 않는다`);
}
const nums = Object.values(ANIM);
assert.equal(new Set(nums).size, nums.length, '동작 번호가 겹치지 않는다');
for (const [anim, act] of [[ANIM.ROGUE_HACK, 'daggerHack'], [ANIM.NINJA_CLONE, 'ninjaClone'], [ANIM.KNIFE_INSIGHT, 'knifeInsight']]) {
  assert.ok(anim > 0 && ACTIONS[act], `${act}: 동작이 있다`);
  assert.ok([].concat(ACTIONS[act].hitAt).every((u) => u > 0 && u < 1), `${act}: 맞는 순간이 동작 안에 있다`);
}

// ── 난도질 ──
{
  const S = SKILLS.hack, A = ACTIONS.daggerHack;
  assert.deepEqual([S.hits, S.power, S.mp, S.cool, S.reach], [20, 0.5, 45, 15, 2.6]);
  assert.equal(S.power * S.hits, 10, '스무 번 다 맞히면 10배');
  assert.ok(Math.abs(A.duration - 1.5) < 1e-9 && Math.abs(HACK_T.set + HACK_T.cut + HACK_T.end - 1.5) < 1e-9, '1.5초');
  const at = A.hitAt.map((u) => u * A.duration);
  assert.equal(at.length, S.hits, '스무 번 맞힌다');
  assert.ok(at[0] > HACK_T.set && at.at(-1) < HACK_T.set + HACK_T.cut, '자세를 잡은 뒤부터 다 벨 때까지');
  for (let i = 1; i < at.length; i++) assert.ok(Math.abs(at[i] - at[i - 1] - 0.055) < 1e-9, '0.055초마다');
  // 맞는 범위: 강타와 같은 폭, 더 멀리
  assert.ok(inHack(0, 0, 0, 0, 2.5) && !inHack(0, 0, 0, 0, 2.7), '앞 2.6m');
  assert.ok(inStrike(0, 0, 0, 0, 1.7) && !inStrike(0, 0, 0, 0, 2.5), '강타는 1.8m');
  assert.ok(inHack(0, 0, 0, 1.5, 1) && !inHack(0, 0, 0, 2, -0.5) && !inHack(0, 0, 0, 0, -1), '옆은 넓게, 뒤는 안 맞는다');
  assert.ok(inHack(3, 4, Math.PI / 2, 5, 4) && !inHack(3, 4, Math.PI / 2, 1, 4), '보는 쪽을 따라 돈다');
  for (const [x, z] of [[0.5, 1.5], [-1, 1.2], [1.6, 0.7]]) assert.equal(inHack(0, 0, 0, x, z), inStrike(0, 0, 0, x, z), '강타가 닿는 곳은 난도질도 같다');
}

// ── 관성 ──
{
  const S = SKILLS.inertia, R = JOB2.rogue, near = (a, b) => Math.abs(a - b) < 1e-9;
  assert.deepEqual([S.per, S.top], [0.4, 0.4]);
  assert.ok(inertiaOf(0) === 0 && inertiaOf(-0.3) === 0, '빨라지지 않았으면 그대로');
  const up = (haste, fast, song = 1) => (1 + (R.aspd - 1) + haste + (fast ? SKILLS.haste.aspd : 0)) * song - 1; // main.js inertiaNow 와 같은 셈
  assert.ok(near(inertiaOf(up(0, false)), 0.06), '질풍만: +15% → +6%');
  assert.ok(near(inertiaOf(up(R.haste.max, false)), 0.14), '가속 가득: +35% → +14%');
  assert.ok(near(inertiaOf(up(R.haste.max, true)), 0.30), '쾌속: +75% → +30%');
  assert.ok(near(inertiaOf(up(R.haste.max, true, 1.2)), 0.4), '쾌속 + 노래: +110% → 상한 +40%');
  assert.ok(inertiaOf(9) === S.top, '상한을 넘지 않는다');
}

// ── 분신 · 표창 숙련 ──
{
  const S = SKILLS.clone, near = (a, b) => Math.abs(a - b) < 1e-9;
  assert.deepEqual([S.dur, S.cool, S.mp, S.lag, S.behind, S.top], [40, 60, 50, 0.15, 1, 0.6]);
  assert.ok(S.dur < S.cool, '분신은 한 번에 하나');
  assert.ok(near(cloneRate(100), 0.45) && near(cloneRate(120), 0.54) && Math.abs(cloneRate(87) - 0.39) < 0.005, '공격력 × 0.45%');
  assert.ok(cloneRate(134) === 0.6 && cloneRate(999) === 0.6 && cloneRate(-5) === 0, '60% 에서 멈춘다');
  assert.deepEqual(SKILLS.starMastery.seek, { range: 11, side: 3, turn: 6, max: 0.6 }, '표창 숙련: 더 멀리·넓게 찾아 더 크게 휜다');
  assert.ok(!('power' in SKILLS.starMastery) && !('dmg' in SKILLS.starMastery), '표창 숙련은 피해를 올리지 않는다');
}

// ── 급소 간파 · 연단 ──
{
  const S = SKILLS.insight, T = SKILLS.temper, A = JOB2.assassin;
  assert.deepEqual([S.dur, S.cool, S.mp], [30, 60, 40]);
  assert.ok(INSIGHT_T.raise < INSIGHT_T.see && INSIGHT_T.see < INSIGHT_T.cut && INSIGHT_T.cut < INSIGHT_T.end);
  assert.ok(A.back > 1 && A.backStun > 0, '백어택 배수·굳는 시간은 급소 특성 그대로');
  assert.deepEqual([T.odds, T.stacks, T.bleed], [0.3, 5, 0.2]);
  assert.deepEqual(bleedOf(true), { dmg: 0.2, stacks: 5 }, '연단: 한 겹 0.2배 · 다섯 겹');
  assert.deepEqual(bleedOf(false), { dmg: STATUS.bleed.dmg, stacks: 1 }, '배우기 전: 한 겹 0.12배');
  assert.equal(STATUS.bleed.dmg, 0.12, '보스가 학생에게 거는 출혈은 그대로');
  assert.ok(Math.abs(bleedOf(true).dmg * bleedOf(true).stacks - 1) < 1e-9, '다섯 겹이면 1초마다 공격력만큼');
}
console.log('thief40 ok');
