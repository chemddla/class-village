// Lv 40 마법사 스킬 점검 (docs/Lv40_스킬_설계.md 7~9장): 숫자 · 플레어가 불꽃을 나누는 차례 · 아이스 니들이 맺히는 때 · 한기와 정전기가 바꾸는 확률
import assert from 'node:assert/strict';
import { SKILLS, JOB2, ANIM, STATUS, job2Passives, knowsSkill, abilitiesOf, freezeRoll, shockRoll, shockJump, elecRes, burstWide, FREEZE_MAX } from '../../shared/world.js';
import { shareTargets, nearestTarget } from './flare-target.js';
import { NEEDLE_T, needlesAt } from './needle-time.js';

const job2Actives = (j2) => Object.keys(SKILLS).filter((k) => SKILLS[k].type === 'active' && SKILLS[k].j2 === j2);
for (const [j2, active, passive] of [['flame', 'flare', 'heatUp'], ['frost', 'iceNeedle', 'chill'], ['storm', 'teslaBall', 'staticCharge']]) {
  assert.ok(job2Actives(j2).includes(active) && job2Passives(j2).includes(passive), `${j2}: 액티브와 패시브가 하나씩`);
  assert.ok(SKILLS[active].weapons[JOB2[j2].tool], `${active}: 그 직업 무기로 쓴다`);
  for (const id of [active, passive]) {
    assert.ok(!knowsSkill(id, [], 'mage', 40, j2) && knowsSkill(id, [id], 'mage', 40, j2), `${id}: 저절로 배우지 않고 Lv 40 스킬 퀘스트로 배운다`);
    assert.ok(!knowsSkill(id, '', 'mage', 60, j2 === 'flame' ? 'frost' : 'flame'), `${id}: 다른 갈래는 못 쓴다`);
  }
  // 패시브는 능력치(공격력·마나 따위)를 건드리지 않는다: 쓰는 곳에서만 읽는다
  const stat = { str: 10, dex: 10, int: 115, luk: 10 };
  const a = abilitiesOf(stat, 40, 'mage', [passive], j2), b = abilitiesOf(stat, 40, 'mage', [passive], '');
  assert.ok(a.passives.includes(SKILLS[passive]) && !b.passives.includes(SKILLS[passive]), `${passive}: 그 갈래의 패시브 목록에 든다`);
  for (const k of ['dmg', 'hurt', 'move', 'crit', 'critMult', 'mpMax', 'hpMax']) assert.equal(a[k], b[k], `${passive}: ${k} 를 바꾸지 않는다`);
}
const nums = Object.values(ANIM);
assert.equal(new Set(nums).size, nums.length, '동작 번호가 겹치지 않는다');

// 한 번에 넣는 피해 (기본 공격 몇 대 값인지)
assert.equal(SKILLS.flare.power * SKILLS.flare.count, 4, '플레어: 여덟 개가 한 적에게 다 맞으면 4배');
assert.ok(Math.abs(SKILLS.iceNeedle.power * SKILLS.iceNeedle.count - 4.8) < 1e-9, '아이스 니들: 여섯 개 4.8배');
assert.equal(SKILLS.teslaBall.power * (SKILLS.teslaBall.dur / SKILLS.teslaBall.tick), 4, '테슬라볼: 8초 내내 닿으면 4배');
assert.ok(SKILLS.flare.splash < SKILLS.flare.power, '플레어: 곁의 적은 덜 아프다');
assert.ok(SKILLS.teslaBall.dur < SKILLS.teslaBall.cool, '테슬라볼: 구체는 한 번에 하나');

// 열기 · 한기 · 정전기
assert.deepEqual([burstWide(false), burstWide(true)], [1, 1.3], '열기: 폭발 반지름 30% 넓게');
{
  const a = freezeRoll(0.5, 0), b = freezeRoll(0.5, 0, true);
  assert.ok(Math.abs(b.chance / a.chance - SKILLS.chill.odds) < 1e-9 && Math.abs(b.time / a.time - SKILLS.chill.last) < 1e-9, '한기: 확률 1.3배 · 시간 1.25배');
  assert.equal(FREEZE_MAX, 4, '빙결 시간 한도: 한기를 배우면 4초 (서버도 이 값을 쓴다)');
  assert.deepEqual([freezeRoll(9, 0).time, freezeRoll(9, 0, true).time], [STATUS.freeze.max, FREEZE_MAX], '아무리 세도 한도를 넘지 않는다');
  assert.ok(freezeRoll(0.5, 0.5, true).chance < b.chance && freezeRoll(0.5, 0.5, true).time < b.time, '내성이 있는 적은 한기를 배워도 덜 언다');
}
{
  // 정전기: 감전이 곁의 적에게 번진다 (감전 확률과 감전된 적의 추가 피해는 건드리지 않는다)
  const S = SKILLS.staticCharge;
  assert.deepEqual([S.jump, S.reach], [0.3, 3], '정전기: 둘레 3m 적마다 30%');
  assert.equal(shockJump(0), S.jump);
  assert.ok(Math.abs(shockJump(0.5) - S.jump * 0.5) < 1e-9 && Math.abs(shockJump(elecRes('udu')) - S.jump * 0.5) < 1e-9, '전기 내성만큼 덜 번진다 (보스는 절반)');
  assert.ok(shockJump(9) > 0 && Math.abs(shockJump(9) - S.jump * 0.1) < 1e-9, '내성이 아무리 높아도 조금은 번진다');
  assert.deepEqual(shockRoll(0.5, 0), shockRoll(0.5, 0, true), '감전 확률은 정전기와 상관없다');
  assert.ok(!('odds' in S) && !('extra' in S));
}

// 플레어: 불꽃을 나누는 차례
const mon = (x, z) => ({ mon: { x, z }, x, z });
const share = (mons) => shareTargets(mons, 0, 0, SKILLS.flare.seek, SKILLS.flare.count).map((t) => mons.indexOf(t));
assert.deepEqual(share([mon(1, 0)]), [0, 0, 0, 0, 0, 0, 0, 0], '한 마리: 여덟 개 모두');
assert.deepEqual(share([mon(5, 0), mon(1, 0), mon(3, 0)]), [1, 2, 0, 1, 2, 0, 1, 2], '세 마리: 가까운 차례로 3·3·2');
assert.deepEqual(share([mon(9, 0)]), [], '8m 밖: 맡을 적이 없다');
assert.equal(share(Array.from({ length: 12 }, (_, i) => mon(i * 0.5 + 0.5, 0))).length, 8, '적이 많아도 불꽃은 여덟 개');
{
  const ms = [mon(6, 0), mon(2, 0)];
  assert.equal(nearestTarget(ms, 0, 0, 8), ms[1], '가장 가까운 적');
  assert.equal(nearestTarget(ms, 0, 0, 8, ms[1].mon), ms[0], '뺀 적은 건너뛴다');
  assert.equal(nearestTarget(ms, 0, 0, 1), null, '범위 밖이면 없음');
}

// 아이스 니들: 0.2초마다 하나씩, 여섯 개가 다 맺히고 0.3초 뒤에 날린다
const S = SKILLS.iceNeedle;
assert.equal(needlesAt(NEEDLE_T.start - 0.01), 0);
for (let i = 0; i < S.count; i++) assert.equal(needlesAt(NEEDLE_T.start + i * S.gap + 0.01), i + 1, `${i + 1}번째 가시`);
assert.equal(needlesAt(99), S.count);
assert.ok(Math.abs(NEEDLE_T.fire - (NEEDLE_T.start + (S.count - 1) * S.gap + S.hold)) < 1e-9 && NEEDLE_T.end > NEEDLE_T.fire);
assert.ok(NEEDLE_T.fire >= 1.4 && NEEDLE_T.fire <= 1.6, '불러내는 데 1.5초쯤');

console.log('Lv 40 마법사 스킬 점검 통과');
