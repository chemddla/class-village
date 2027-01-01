// Lv 40 궁수 스킬 점검 (docs/Lv40_스킬_설계.md 4~6장): 숫자 · 멀티샷이 다음 적을 고르는 차례 · 퀵로딩과 과열 시간
import assert from 'node:assert/strict';
import { SKILLS, JOB2, ANIM, drawRate, job2Passives, knowsSkill, HAWK_COATS, dogOn, dogCoat, DOG_ON } from '../../shared/world.js';
import { nextTarget } from './multi-target.js';
import { quickOn, heatOn, heatUntil } from './quick-time.js';

const job2Actives = (j2) => Object.keys(SKILLS).filter((k) => SKILLS[k].type === 'active' && SKILLS[k].j2 === j2);
for (const [j2, active, passive] of [['long', 'multiShot', 'quickDraw'], ['cross', 'quickLoad', 'luckyShot'], ['hunt', 'arrowBoom', 'hawk']]) {
  assert.ok(job2Actives(j2).includes(active) && job2Passives(j2).includes(passive), `${j2}: 액티브와 패시브가 하나씩`);
  assert.ok(SKILLS[active].weapons[JOB2[j2].tool], `${active}: 그 직업 무기로 쓴다`);
  for (const id of [active, passive]) {
    assert.ok(!knowsSkill(id, [], 'archer', 40, j2) && knowsSkill(id, [id], 'archer', 40, j2), `${id}: 저절로 배우지 않고 Lv 40 스킬 퀘스트로 배운다`);
    assert.ok(!knowsSkill(id, '', 'archer', 60, 'knight'), `${id}: 다른 갈래는 못 쓴다`);
  }
}
const nums = Object.values(ANIM);
assert.equal(new Set(nums).size, nums.length, '동작 번호가 겹치지 않는다');
assert.equal(drawRate(false), 1);
assert.ok(Math.abs(1 / drawRate(true) - 0.8) < 1e-9, '빠른 준비: 당기는 시간 20% 줄어듦');
assert.equal(SKILLS.multiShot.power * SKILLS.multiShot.hits, 4.5);
assert.ok(SKILLS.hawk.every / SKILLS.dogCall.aspd >= 1.2, '야성 해방 중에도 내리꽂고 솟을 틈이 있다');
assert.deepEqual([dogOn(2 | DOG_ON), dogCoat(2 | DOG_ON), dogOn(DOG_ON), dogCoat(HAWK_COATS)], [true, 1, false, HAWK_COATS - 1], '사냥매 상태는 사냥개와 같은 꼴');

// 멀티샷이 가는 차례
const mon = (x, z, alive = true) => ({ x, z, alive, tryHit(ax, az, hits) { if (this.alive) hits(this.x, this.z); return null; } });
function run(mons) { // 첫 몬스터를 맞힌 뒤 가는 차례 (번호)
  const seen = new Set([mons[0]]), order = [0];
  let last = mons[0];
  for (let i = 1; i < SKILLS.multiShot.hits; i++) {
    const t = nextTarget(mons, last.x, last.z, seen, last);
    if (!t) break;
    order.push(mons.indexOf(t.mon)); seen.add(t.mon); last = t.mon;
  }
  return order;
}
assert.deepEqual(run([mon(0, 0)]), [0, 0, 0], '한 마리: 세 번 모두');
assert.deepEqual(run([mon(0, 0), mon(3, 0)]), [0, 1, 0], '두 마리: 1 → 2 → 1');
assert.deepEqual(run([mon(0, 0), mon(6, 0), mon(3, 0), mon(4, 0)]), [0, 2, 3], '여럿: 안 맞은 가장 가까운 적부터');
assert.deepEqual(run([mon(0, 0), mon(9, 0)]), [0, 0, 0], '8m 밖은 못 간다');
{ const dead = mon(0, 0, false); assert.equal(nextTarget([dead], 0, 0, new Set([dead]), dead), null, '쓰러졌고 둘레에 아무도 없으면 끝'); }

// 퀵로딩: 20초 → 과열 3초
const c = { quickUntil: 20000 };
assert.deepEqual([quickOn(c, 0), heatOn(c, 0), quickOn(c, 20000), heatOn(c, 20000), heatOn(c, 22999), heatOn(c, 23000), heatUntil(c, 21000), heatUntil(c, 5)], [true, false, false, true, true, false, 23000, 0]);
assert.ok(!quickOn({}, 5) && !heatOn({}, 5) && !heatOn({ quickUntil: 0 }, 5) && !heatOn(null, 5), '안 쓴 사람은 과열도 없다');
console.log('궁수 Lv 40: 모두 통과');
