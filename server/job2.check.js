// 2차 전직 퀘스트 검사: node server/job2.check.js
import assert from 'node:assert/strict';
import { job2Pick, job2Quit, job2Add, job2Reset, job2Finish, job2Next, job2Complete, job2Clear, job2Step, giveJob2Tool } from './job2.js';
import { questClearAll } from './shop.js';
import { levelOf, JOB2, JOB2_LEVEL, job2Options, job2Open, jobTitle, TUT_STEPS, TOOLS, WEAPONS, WEAPON_MULT, TOOL_DURABILITY, weaponAtk, canWield, skillOf, JOB2_TOOL, JOB2_SKILLS, ANIM } from '../shared/world.js';
import { rushMult, rushNext, rushKeep } from '../client/src/dual.js';

const xpAt = (lv) => 50 * lv * (lv - 1);
assert.equal(levelOf(xpAt(JOB2_LEVEL)).lv, JOB2_LEVEL);
const fresh = (lv, job = 'warrior') => ({ xp: xpAt(lv), job, own: 'woodSword', sk: '', qk: 0, pk: 0, tut: 0, j2: '', jq: '', js: 0, jn: 0 });

// 데이터: 갈래마다 3단계, 마지막은 무기 만들기, 1·2단계는 경험치를 준다
assert.deepEqual(job2Options('warrior'), ['knight', 'dual', 'great']);
assert.deepEqual(job2Options('archer'), [], '궁수 2차는 아직 없음');
assert.deepEqual(job2Options(''), []);
for (const [id, j] of Object.entries(JOB2)) {
  assert.equal(j.steps.length, 3, id);
  assert.equal(j.steps[2].by, 'make', `${id} 3단계는 무기 만들기`);
  for (const st of j.steps.slice(0, 2)) assert.ok(st.n > 0 && st.xp > 0 && st.what && st.tip, `${id} ${st.by}`);
}
assert.equal(jobTitle('warrior', 'knight'), '전사 › 기사');
assert.equal(jobTitle('warrior'), '전사');
assert.equal(jobTitle(''), '모험가');

// 열리는 때: 전사 Lv30 부터
assert.equal(job2Open('warrior', 29), false);
assert.equal(job2Open('warrior', 30), true);
assert.equal(job2Open('archer', 30), false);
assert.equal(job2Open('warrior', 30, 'knight'), false, '이미 2차면 닫힘');
assert.ok(job2Pick(fresh(29), 'knight'), 'Lv29 는 못 고름');
assert.ok(job2Pick(fresh(30, 'archer'), 'knight'), '궁수는 기사를 못 고름');
assert.ok(job2Pick(fresh(30), 'nope'), '없는 직업');

// 고르기 → 단계 쌓기 → 경험치 → 다음 단계
const p = fresh(30);
assert.equal(job2Pick(p, 'knight'), '');
assert.equal(p.jq, 'knight');
assert.equal(p.js, 1);
assert.ok(job2Pick(p, 'dual'), '진행 중에는 포기해야 다른 길');
assert.equal(job2Add(p, 'chain', 5), 0, '다른 갈래의 일은 안 셈');
assert.equal(p.jn, 0);
assert.equal(job2Add(p, 'tank', 29), 0);
assert.equal(p.jn, 29);
const xp0 = p.xp;
assert.equal(job2Add(p, 'tank', 5), 1, '다 차면 1단계 마침');
assert.equal(p.xp - xp0, JOB2.knight.steps[0].xp);
assert.equal(p.js, 2);
assert.equal(p.jn, 0, '다음 단계는 0부터 (넘친 것은 버림)');
assert.equal(job2Step(p).by, 'boss');
assert.equal(job2Finish(p), false, '무기 단계 전에는 못 끝냄');
assert.equal(job2Add(p, 'boss'), 2);
assert.equal(job2Step(p).by, 'make');
assert.equal(job2Add(p, 'make'), 0, '무기 단계는 만들기로만');
assert.equal(job2Finish(p), true);
assert.equal(p.j2, 'knight');
assert.equal(p.jq, '');
assert.equal(job2Step(p), null);
assert.equal(job2Quit(p), false, '2차가 정해지면 포기도 없음');
assert.ok(job2Pick(p, 'dual'), '2차가 정해지면 못 바꿈');

// 포기: 쌓은 것은 사라지고 몇 번이든 다른 길로
const q = fresh(31);
job2Pick(q, 'dual');
job2Add(q, 'chain', 7);
assert.equal(q.jn, 7);
job2Reset(q, 'chain');
assert.equal(q.jn, 0, '끊기면 처음부터');
job2Next(q);
assert.equal(q.js, 2);
for (let i = 0; i < 5; i++) {
  assert.equal(job2Quit(q), true);
  assert.deepEqual([q.jq, q.js, q.jn], ['', 0, 0]);
  assert.equal(job2Pick(q, i % 2 ? 'dual' : 'great'), '', '포기하면 다시 고름');
}
assert.equal(job2Quit(q), true);
assert.equal(job2Quit(q), false, '진행 중이 없으면 포기할 것도 없음');

// 시험 서버: 끝까지 · 처음부터
const r = fresh(30);
assert.equal(job2Complete(r, 'great'), '');
assert.equal(r.j2, 'great');
job2Clear(r);
assert.deepEqual([r.j2, r.jq, r.js, r.jn], ['', '', 0, 0]);
const r2 = fresh(30);
job2Pick(r2, 'dual');
assert.equal(job2Complete(r2, 'knight'), '', '진행 중인 갈래가 달라도 바꿔서 끝냄');
assert.equal(r2.j2, 'knight');

// /quest: Lv30 전사면 2차 전직까지 (진행 중인 갈래를 따른다)
const s = fresh(30);
job2Pick(s, 'dual');
const done = questClearAll(s, () => {}, 'warrior');
assert.ok(done.includes('쌍검사 2차 전직'), done.join(','));
assert.equal(s.j2, 'dual');
const t = { ...fresh(29), tut: TUT_STEPS }; // 튜토리얼 경험치로 Lv30 이 되지 않게
assert.ok(!questClearAll(t, () => {}, 'warrior').some((d) => d.includes('2차')), 'Lv29 는 2차 전직 안 함');

// 쌍검사 무기·스킬 (docs/2차_전직_설계.md 2-3)
const D = JOB2.dual;
assert.equal(D.tool, 'twinSword');
assert.ok(TOOLS.includes('twinSword') && WEAPONS.includes('twinSword'), '쌍둥이 검은 도구이자 무기');
assert.equal(WEAPON_MULT.twinSword, 0.55);
assert.equal(TOOL_DURABILITY.twinSword, 500);
assert.equal(weaponAtk('twinSword'), 18);
assert.equal(JOB2_TOOL.twinSword, D);
assert.ok(!JOB2_TOOL.woodSword, '1차 무기는 2차 무기가 아님');
assert.ok(canWield('twinSword', 'warrior', false, 'dual'), '쌍검사는 쌍둥이 검을 든다');
assert.ok(canWield('woodSword', 'warrior', false, 'dual'), '1차 무기도 그대로 든다');
assert.ok(!canWield('twinSword', 'warrior', false, 'knight'), '기사는 못 든다');
assert.ok(!canWield('twinSword', 'warrior'), '2차 전직 전에는 못 든다');
assert.equal(skillOf('strike', 'warrior', 'dual').weapons.twinSword, ANIM.TWIN_STRIKE);
assert.equal(skillOf('whirl', 'warrior', 'dual').weapons.twinSword, ANIM.TWIN_WHIRL);
assert.ok(skillOf('whirl', 'warrior', 'dual').weapons.woodSword, '목검 회전베기도 남음');
assert.equal(skillOf('whirl', 'warrior', 'knight').weapons.twinSword, undefined);
// 강베기 1.1 두 번 = 2.2 · 회전베기 여덟 번 합 = 목검 다섯 번 합
assert.equal(JOB2_SKILLS.dual.strike.power * JOB2_SKILLS.dual.strike.hits, 2.2);
assert.ok(Math.abs(JOB2_SKILLS.dual.whirl.power * JOB2_SKILLS.dual.whirl.hits - 0.75 * 5) < 1e-9);
// 2차 전직을 끝내면 무기를 받는다 (두 번 받지 않음)
const w = { ...fresh(30), j2: 'dual' };
assert.equal(giveJob2Tool(w), 'twinSword');
assert.equal(giveJob2Tool(w), '');
assert.ok(w.own.split(',').includes('woodSword') && w.own.split(',').includes('twinSword'), w.own);
// 몰아치기: 같은 대상을 1.5초 안에 이어 치면 한 번에 +3%, 열 번째부터 +30%
assert.equal(rushMult(0), 1);
assert.ok(Math.abs(rushMult(10) - 1.3) < 1e-9 && rushMult(20) === rushMult(10));
const mon = {};
let h = rushNext(mon, 0); assert.equal(h.n, 1); rushKeep(mon, h.n, 0);
h = rushNext(mon, 1); assert.equal(h.n, 2); rushKeep(mon, h.n, 1);
h = rushNext(mon, 3); assert.equal(h.n, 1, '1.5초가 지나면 처음부터');

console.log('2차 전직 퀘스트 검사 통과');
