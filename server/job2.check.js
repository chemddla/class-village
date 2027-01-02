// 2차 전직 퀘스트 검사: node server/job2.check.js
import assert from 'node:assert/strict';
import { job2Pick, job2Quit, job2Add, job2Reset, job2Finish, job2Next, job2Complete, job2Clear, job2Step, giveJob2Tool } from './job2.js';
import { questClearAll } from './shop.js';
import { levelOf, xpAt, JOB2, JOB2_LEVEL, job2Options, job2Open, jobTitle, TUT_STEPS, TOOLS, WEAPONS, canWield, weaponAtk, WEAPON_MULT, WEAPON_STAT, TOOL_DURABILITY, skillOf, swingAs, ANIM, SKILLS, JOB2_TOOL, bowSpec, farMult, ARROW, BOLTS, AMMO_OLD } from '../shared/world.js';
import { makeStack, rush, flow, dualSwing } from '../client/src/dual.js';
import { TELEPORT, canTeleport, RUN_SPEED, STATUS, freezeRoll, iceRes, burnRoll } from '../shared/world.js';

assert.equal(levelOf(xpAt(JOB2_LEVEL)).lv, JOB2_LEVEL);
const fresh = (lv, job = 'warrior') => ({ xp: xpAt(lv), job, own: 'woodSword', sk: '', qk: 0, pk: 0, tut: 0, j2: '', jq: '', js: 0, jn: 0 });

// 데이터: 갈래마다 3단계, 마지막은 무기 만들기, 1·2단계는 경험치를 준다
assert.deepEqual(job2Options('warrior'), ['knight', 'dual', 'great']);
assert.deepEqual(job2Options('archer'), ['long', 'cross', 'hunt'], '궁수 2차는 궁사·석궁수·사냥꾼');
assert.equal(JOB2.hunt.tool, 'huntBow');
assert.equal(swingAs('huntBow'), 'bow', '사냥 활은 활 동작 그대로');
assert.ok(JOB2.hunt.mult < 1 && JOB2.hunt.dog.bite > 0 && JOB2.hunt.dog.leash < JOB2.hunt.dog.warp);
assert.deepEqual(job2Options(''), []);
for (const [id, j] of Object.entries(JOB2)) {
  assert.equal(j.steps.length, 3, id);
  assert.equal(j.steps[2].by, 'make', `${id} 3단계는 무기 만들기`);
  for (const st of j.steps.slice(0, 2)) assert.ok(st.n > 0 && st.xp > 0 && st.what && st.tip, `${id} ${st.by}`);
}
assert.equal(jobTitle('warrior', 'knight'), '전사 › 기사');
assert.equal(jobTitle('warrior'), '전사');
assert.equal(jobTitle(''), '모험가');

// 열리는 때: 전사·궁수 Lv30 부터
assert.equal(job2Open('warrior', 29), false);
assert.equal(job2Open('warrior', 30), true);
assert.equal(job2Open('archer', 30), true, '궁수도 Lv30 에 열림 (궁사)');
assert.equal(job2Open('mage', 30), true, '마법사도 Lv30 에 열림 (화염술사)');
assert.equal(job2Open('thief', 30), true, '도적도 Lv30 에 열림 (로그)');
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
assert.deepEqual(p.own.split(','), ['woodSword', 'knightSword'], '무기를 만들면 2차 무기를 가지고, 목검도 남는다');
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
const rk = fresh(30);
job2Complete(rk, 'knight');
job2Clear(rk);
assert.equal(rk.own, 'woodSword', '2차 전직을 지우면 2차 무기도 거둔다');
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
assert.equal(questClearAll(t, () => {}, 'warrior')[0], 'Lv 40', '모자라면 Lv 40 까지 올린다 (가장 높은 스킬 퀘스트)');
assert.ok(t.j2 && t.sk.split(',').filter((k) => SKILLS[k].j2 === t.j2).length === 3 && t.qd, '2차 전직과 Lv 35 스킬, Lv 40 스킬 둘까지');

// 기사 무기 (나무 검방패): 기사만 쥔다 · 목검·돌검도 그대로 쥔다
const K = JOB2.knight;
assert.equal(K.tool, 'knightSword');
assert.ok(TOOLS.includes(K.tool) && WEAPONS.includes(K.tool));
assert.ok(canWield('knightSword', 'warrior', 'knight'));
assert.ok(canWield('woodSword', 'warrior', 'knight'), '기사도 목검을 쥔다');
assert.ok(!canWield('knightSword', 'warrior'), '기사가 아니면 못 쥔다');
assert.ok(!canWield('knightSword', 'warrior', 'dual'));
assert.ok(!canWield('knightSword', 'thief'), '다른 직업은 못 쥔다');
assert.equal(weaponAtk('knightSword'), 18, '무기 공격력 +18');
assert.equal(weaponAtk('knightSword', ['woodSword']), 18);
assert.equal(weaponAtk('woodSword', ['woodSword']), 12, '돌검은 그대로');
assert.equal(WEAPON_MULT.knightSword, 0.95);
assert.equal(WEAPON_STAT.knightSword, 'str');
assert.equal(TOOL_DURABILITY.knightSword, 10000);
assert.equal(swingAs('knightSword'), 'woodSword', '기본 공격은 목검 동작');
// Lv30 전사 스텟 공격력(60 쯤)에서 기사 검 한 대가 돌검 한 대보다 세다: (60 + 18) × 0.95 > 60 + 12
assert.ok((60 + 18) * WEAPON_MULT.knightSword > 60 + 12, 'Lv30 이면 기사 검이 돌검보다 세다');
// 방패 막기 · 회전베기 −30% · 강베기 밀치기
assert.deepEqual(K.block, { chance: 0.25, take: 0.3, arc: Math.PI / 3 });
assert.equal(K.whirlHurt, 0.7);
assert.ok(K.shove > 1);
// 강베기·회전베기: 한손검(목검)을 들었을 때만. 기사가 돼도 검방패로는 못 쓴다
for (const id of ['slash', 'whirl']) {
  const s1 = skillOf(id, 'warrior');
  const s2 = skillOf(id, 'warrior', 'knight');
  assert.deepEqual(Object.keys(s2.weapons), ['woodSword'], `${id} 는 목검만`);
  assert.equal(s2.weapons.woodSword, s1.weapons.woodSword, `${id} 목검 모습은 그대로`);
  assert.equal(s2.power, SKILLS[id].power);
  assert.equal(s2.mp, s1.mp);
}
assert.equal(skillOf('slash', 'warrior', 'dual').weapons.knightSword, undefined);
// 대회전 (대검사 Lv 35): 2차 전직하고 Lv 35 퀘스트로 · 대검으로만 · 경직은 베는 사이보다 짧게
{
  const { knowsSkill } = await import('../shared/world.js');
  const S = SKILLS.greatSpin;
  assert.ok(knowsSkill('greatSpin', ['greatSpin'], 'warrior', 35, 'great'));
  assert.ok(!knowsSkill('greatSpin', [], 'warrior', 35, 'great') && !knowsSkill('greatSpin', ['greatSpin'], 'warrior', 40, 'dual'));
  assert.deepEqual(S.weapons, { greatSword: ANIM.GREAT_WHIRL });
  assert.ok(S.stiff > 0 && S.stiff < S.gap && S.mpHit > 0);
  // 돌수록 빨라지다가 상한에서 멈춘다 · 몬스터가 공격할 틈(움찔이 풀리는 때)은 늘 남는다
  const { greatSpinSpeed, GREAT_FLINCH } = await import('../client/src/great.js');
  const ks = Array.from({ length: 30 }, (_, i) => greatSpinSpeed(i + 1));
  assert.ok(ks[0] < 1.1 && ks.at(-1) === S.fast && ks.every((k, i) => !i || k >= ks[i - 1]));
  assert.ok(GREAT_FLINCH < S.gap);
}
// 쌍검사 무기·스킬 (docs/2차_전직_설계.md 2-3)
const D = JOB2.dual;
assert.equal(D.tool, 'twinSword');
assert.ok(TOOLS.includes('twinSword') && WEAPONS.includes('twinSword'), '나무 쌍검은 도구이자 무기');
assert.equal(WEAPON_MULT.twinSword, 0.8);
assert.equal(TOOL_DURABILITY.twinSword, 10000);
assert.equal(weaponAtk('twinSword'), 18);
assert.equal(JOB2_TOOL.twinSword, D);
assert.ok(!JOB2_TOOL.woodSword, '1차 무기는 2차 무기가 아님');
assert.ok(canWield('twinSword', 'warrior', 'dual'), '쌍검사는 나무 쌍검을 든다');
assert.ok(canWield('woodSword', 'warrior', 'dual'), '1차 무기도 그대로 든다');
assert.ok(!canWield('twinSword', 'warrior', 'knight'), '기사는 못 든다');
assert.ok(!canWield('twinSword', 'warrior'), '2차 전직 전에는 못 든다');
assert.equal(skillOf('slash', 'warrior', 'dual').weapons.twinSword, undefined, '강베기는 쌍검으로 못 쓴다');
assert.equal(skillOf('slash', 'warrior', 'great').weapons.greatSword, undefined, '강베기는 대검으로 못 쓴다');
for (const j of ['dual', 'great']) assert.equal(skillOf('slash', 'warrior', j).weapons.woodSword, ANIM.STRIKE_SWORD, '한손검 강베기는 남음');
assert.equal(skillOf('whirl', 'warrior', 'dual').weapons.twinSword, undefined, '회전베기는 한손검일 때만');
assert.equal(skillOf('whirl', 'warrior', 'great').weapons.greatSword, undefined, '회전베기는 한손검일 때만');
assert.ok(skillOf('whirl', 'warrior', 'dual').weapons.woodSword, '목검 회전베기도 남음');
assert.equal(skillOf('whirl', 'warrior', 'knight').weapons.twinSword, undefined);
assert.deepEqual(SKILLS.twinFlurry.weapons, { twinSword: ANIM.TWIN_FLURRY });
const W0 = await import('../shared/world.js');
assert.ok(W0.knowsSkill('twinFlurry', ['twinFlurry'], 'warrior', 35, 'dual') && !W0.knowsSkill('twinFlurry', [], 'warrior', 35, 'dual') && !W0.knowsSkill('twinFlurry', ['twinFlurry'], 'warrior', 40, 'great'));
// 2차 전직을 끝내면 무기를 받는다 (두 번 받지 않음)
const w = { ...fresh(30), j2: 'dual' };
assert.equal(giveJob2Tool(w), 'twinSword');
assert.equal(giveJob2Tool(w), '');
assert.ok(w.own.split(',').includes('woodSword') && w.own.split(',').includes('twinSword'), w.own);
// 몰아치기·흐름: 맞힐 때마다 한 스택, 5초 안에 또 맞히면 이어지고 끊기면 처음부터. 둘은 따로 센다
{
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
  near(rush.next(0), 0.03);
  for (let n = 1; n <= 12; n++) rush.hit(n * 1000);
  assert.equal(rush.count(12000), 10, '10스택까지');
  near(rush.k(12000), 0.3);
  assert.equal(rush.until(12000), 17000);
  assert.equal(flow.count(12000), 0, '흐름은 따로 센다');
  assert.equal(rush.count(16999), 10, '5초까지는 남는다');
  assert.equal(rush.count(17001), 0, '5초가 지나면 모두 사라진다');
  near(rush.next(17001), 0.03);
  for (let n = 0; n < 10; n++) flow.hit(n);
  assert.equal(flow.until(9), 5009, '흐름도 5초');
  near(dualSwing(flow.k(9), false), 1.2);
  near(dualSwing(flow.k(9), true), 1.5);
  const one = makeStack({ step: 0.1, max: 2, gap: 1 });
  one.hit(0); one.clear();
  assert.equal(one.count(0), 0);
}
// 전사 Lv 40 (docs/Lv40_스킬_설계.md): Lv 40 스킬 퀘스트로 배우고 (server/lv40quest.check.js), 배워도 그 2차 직업일 때만 안다
{
  const { SKILLS: K, knowsSkill, abilitiesOf, statsOf, defCut } = await import('../shared/world.js');
  for (const [j2, act, pas] of [['knight', 'taunt', 'steelArmor'], ['great', 'greatCrash', 'tenacity'], ['dual', 'swiftness', 'flow']]) for (const id of [act, pas]) {
    assert.ok(knowsSkill(id, [id], 'warrior', 40, j2), id);
    assert.ok(!knowsSkill(id, [], 'warrior', 40, j2), `${id} 저절로는 모른다`);
    for (const o of ['', 'knight', 'great', 'dual', 'long'].filter((x) => x !== j2)) assert.ok(!knowsSkill(id, [id], 'warrior', 40, o), `${id} 는 ${o} 가 모른다`);
  }
  // 강철 갑옷: 힘에 비례해 방어력·체력이 붙는다 (기사만)
  const st = statsOf(40, 'warrior'), of = (j2, sk = ['steelArmor']) => abilitiesOf(st, 40, 'warrior', sk, j2);
  const k = of('knight'), g = of('great'), b = st.str - 1, near = (x, y, m) => assert.ok(Math.abs(x - y) <= 1, `${m}: ${x} ≠ ${y}`);
  near(k.def - g.def, b * K.steelArmor.strDef, '강철 갑옷 방어력');
  near(k.hpMax - g.hpMax, b * K.steelArmor.strHp, '강철 갑옷 체력');
  assert.equal(of('knight', []).def, of('great', []).def, '배우기 전에는 없다');
  // 파쇄참: 직격은 앞으로 좁고 길게, 충격파는 둘레. 한 몬스터는 둘 가운데 하나만
  const { greatMelee } = await import('../client/src/great.js');
  const c = greatMelee('greatCrash'), G = JOB2.great;
  near(c.power * G.mult, K.greatCrash.power, '직격'); near(c.wave * G.mult, K.greatCrash.splash, '충격파');
  assert.ok(c.direct(0, 0, 0, 0, 2.5) && c.direct(0, 0, 0, 0.8, 1) && !c.direct(0, 0, 0, 1, 1) && !c.direct(0, 0, 0, 0, 2.7), '직격 넓이');
  assert.ok(c.hits(0, 0, 0, 3.9, 1.3) && c.hits(0, 0, 0, 0, -2.6) && !c.hits(0, 0, 0, 0, 5.4), '충격파 넓이');
  // 파쇄참 뛰는 거리: 빈 곳 3m · 앞에 있으면 칼에 맞을 만큼만 · 붙어 있으면 제자리 · 옆·뒤는 상관없음. 내려앉으면 꼭 직격 안에 든다
  const { crashLeap } = await import('../client/src/great.js');
  const leap = (...mobs) => crashLeap(0, 0, 0, mobs.map(([x, z, r = 0.35]) => ({ x, z, r })));
  assert.equal(leap(), 3);
  assert.equal(leap([2, 2], [0, -1]), 3);
  assert.equal(leap([0, 0.8]), 0);
  assert.ok(Math.abs(leap([0, 2.4], [0, 4]) - 1.1) < 1e-9, '가까운 쪽에 맞춘다');
  for (let z = 0.2; z < 5.5; z += 0.1) assert.ok(c.direct(0, leap([0.3, z]), 0, 0.3, z), `${z.toFixed(1)}m 앞은 직격`);
  for (let z = 2.5; z < 7; z += 0.25) { const at = leap([0, z, 2]); assert.ok(at >= 0 && c.direct(0, at, 0, 0, z - 2 * 0.85), `큰 보스 ${z}m`); } // 보스는 때린 쪽 몸 가장자리(0.85)도 본다
  // 도발 서버: 기사만, 다시 쓰기 시간, 이상한 번호 거르기, 레이드 보스는 서버가 직접
  const { setupTaunt } = await import('./taunt.js');
  const h = {}, out = [], raid = [];
  const p = { job: 'warrior', j2: 'knight', xp: xpAt(40), sk: 'taunt', t: TOOLS.indexOf('knightSword') };
  const room = { state: { players: new Map([['a', p]]) }, raid: { taunt: (...a) => { raid.push(a); return false; } }, onMessage: (n, f) => { h[n] = f; }, broadcast: (...a) => out.push(a) };
  let now = 0;
  setupTaunt(room, (v) => (/^[a-z][0-9]{1,4}$/.test(v) ? v : null), () => now);
  const me = { sessionId: 'a' };
  h.taunt(me, ['f1', 'f2', 'f1', '<b>', 'r1']);
  assert.deepEqual(out[0].slice(0, 2), ['taunt', ['a', ['f1', 'f2']]], '서버가 거절한 레이드 보스와 이상한 번호는 빠진다');
  assert.deepEqual(raid, [['a', K.taunt.dur]]);
  now = 5000; h.taunt(me, ['f3']); assert.equal(out.length, 1, '다시 쓰기 시간');
  now = 60000; p.j2 = 'great'; h.taunt(me, ['f3']); assert.equal(out.length, 1, '기사만');
  p.j2 = 'knight'; p.sk = ''; h.taunt(me, ['f3']); assert.equal(out.length, 1, '퀘스트로 배워야');
  p.sk = 'taunt'; h.taunt(me, null); h.taunt(me, ['f3']); assert.equal(out.length, 2);
}

// 궁사: 장궁은 활 동작 그대로 · 멀리·세게 · 더 오래 당김 · 먼 과녁
const L = JOB2.long;
assert.equal(L.base, 'archer');
assert.equal(swingAs('longBow'), 'bow');
assert.ok(TOOLS.includes('longBow') && WEAPONS.includes('longBow'));
assert.equal(WEAPON_STAT.longBow, 'dex');
assert.equal(WEAPON_MULT.longBow, 1.5);
assert.equal(TOOL_DURABILITY.longBow, 10000);
assert.equal(weaponAtk('longBow'), 18);
assert.ok(canWield('longBow', 'archer', 'long') && canWield('bow', 'archer', 'long'), '궁사는 장궁과 나무 활을 든다');
assert.ok(!canWield('longBow', 'archer') && !canWield('longBow', 'warrior', 'knight'), '궁사가 아니면 못 든다');
assert.deepEqual(bowSpec('bow'), { range: ARROW.range, speed: ARROW.speed, draw: 1, fall: 1 }, '나무 활은 그대로');
{ const b = bowSpec('longBow'); assert.ok(Math.abs(b.fall * (b.range / b.speed) ** 2 - (ARROW.range / ARROW.speed) ** 2) < 1e-9, '사거리 끝에서 떨어진 높이가 나무 활과 같음'); }
assert.ok(bowSpec('longBow').range > ARROW.range);
// 시간당 피해: 한 대 배수 ÷ 당기는 시간 배수가 활의 1~1.1배 (먼 과녁 빼고)
const per = (L.mult / L.draw) / WEAPON_MULT.bow;
assert.ok(per > 1 && per < 1.1, per);
assert.equal(farMult('longBow', 10), 1);
assert.ok(Math.abs(farMult('longBow', 15) - 1.1) < 1e-9);
assert.ok(Math.abs(farMult('longBow', 40) - 1.2) < 1e-9, '최대 +20%');
assert.equal(farMult('bow', 30), 1, '나무 활에는 없음');
// 관통 화살·연사는 무기 종류 '활'로만 (장궁 불가)
assert.equal(skillOf('pierceShot', 'archer', 'long').weapons.longBow, undefined);
assert.equal(skillOf('volley', 'archer', 'long').weapons.longBow, undefined);
assert.equal(skillOf('volley', 'archer', 'long').weapons.bow, ANIM.VOLLEY);
// 차지샷: 궁사 2차 액티브. 장궁으로만 · 2단계가 1단계보다 늦게, 더 세고 더 많이 꿰뚫는다
assert.equal(SKILLS.charge.j2, 'long');
assert.equal(SKILLS.charge.weapons.longBow, ANIM.CHARGE);
assert.equal(SKILLS.charge.weapons.bow, undefined);
// 백발백중 (궁사 Lv 35): 35가 되면 저절로 · 장궁으로만 · 피해 없는 버프 · 설명의 숫자가 값과 같게 · 1차 패시브와 이름이 겹치지 않게
{
  const { knowsSkill } = await import('../shared/world.js');
  const S = SKILLS.sureShot;
  assert.deepEqual(S.weapons, { longBow: ANIM.SURE_SHOT });
  assert.ok(knowsSkill('sureShot', ['sureShot'], 'archer', 35, 'long') && !knowsSkill('sureShot', [], 'archer', 35, 'long') && !knowsSkill('sureShot', ['sureShot'], 'archer', 40, 'cross'));
  assert.ok(S.power === undefined && S.dur < S.cool);
  for (const t of [`${S.dur}초`, `${S.crit * 100}%p`, `${S.critDmg}배`]) assert.ok(S.desc.includes(t), `백발백중 설명: ${t}`);
  assert.equal(new Set(Object.values(SKILLS).map((s) => s.name)).size, Object.keys(SKILLS).length, '스킬 이름은 서로 다르다');
}
{ const [a, b] = SKILLS.charge.stages; assert.ok(b.at > a.at && b.power > a.power && b.pierce > a.pierce); }
// 석궁수: 석궁은 짧고 빠르게 곧게 · 스트림샷은 석궁으로만 · 볼트 제작은 석궁이 있어야
const C = JOB2.cross;
assert.equal(C.tool, 'crossbow');
assert.ok(TOOLS.includes('crossbow') && WEAPONS.includes('crossbow'));
{ const b = bowSpec('crossbow'); assert.ok(b.range < ARROW.range && b.speed > ARROW.speed && b.fall === 1, '석궁은 짧고 빠르고 덜 떨어짐'); }
assert.ok(C.mag > 0 && C.rate > 0 && C.reload > 0 && C.defIgnore > 0 && C.push > 1);
assert.equal(SKILLS.streamShot.j2, 'cross');
assert.equal(SKILLS.streamShot.weapons.crossbow, ANIM.STREAM_SHOT);
assert.ok(Math.abs(SKILLS.streamShot.hits * SKILLS.streamShot.power - 4) < 0.05, '스트림샷 다 맞으면 약 4배');
// 벅샷 (석궁수 Lv 35): 석궁으로만 · 석궁보다 짧게 · 부채꼴 끝에서도 볼트 사이로 몬스터가 새지 않게 (맞는 폭 0.8m) · 설명의 볼트 수가 값과 같게
{
  const { knowsSkill } = await import('../shared/world.js');
  const S = SKILLS.buckshot;
  assert.deepEqual(S.weapons, { crossbow: ANIM.BUCKSHOT });
  assert.ok(knowsSkill('buckshot', ['buckshot'], 'archer', 35, 'cross') && !knowsSkill('buckshot', [], 'archer', 35, 'cross') && !knowsSkill('buckshot', ['buckshot'], 'archer', 40, 'long'));
  assert.ok(S.range < C.range / 2 && (S.arc / (S.hits - 1)) * S.range < 0.8);
  assert.equal(S.desc.split(`${S.hits}`).length, 3, '벅샷 설명: 볼트 수');
  assert.equal(Object.values(ANIM).filter((n) => n === ANIM.BUCKSHOT).length, 1, '동작 번호가 겹치지 않게');
}
// 야성 해방 (사냥꾼 Lv 35): 사냥활로만 · 모두 세지기만 · 무는 간격이 물기 동작(0.6초)보다 길게 · 설명의 숫자가 값과 같게
{
  const { knowsSkill } = await import('../shared/world.js');
  const S = SKILLS.dogCall;
  assert.deepEqual(S.weapons, { huntBow: ANIM.DOG_CALL });
  assert.ok(knowsSkill('dogCall', ['dogCall'], 'archer', 35, 'hunt') && !knowsSkill('dogCall', [], 'archer', 35, 'hunt') && !knowsSkill('dogCall', ['dogCall'], 'archer', 40, 'cross'));
  assert.ok(S.dur < S.cool && [S.size, S.bite, S.aspd, S.move].every((v) => v > 1));
  assert.ok(JOB2.hunt.dog.every > 0.6);
  for (const t of [`${S.dur}초`, `${S.bite}배 세게`, `${S.aspd}배 빠르게`, `${S.move}배 빨리`]) assert.ok(S.desc.includes(t), `야성 해방 설명: ${t}`);
  assert.equal(Object.values(ANIM).filter((n) => n === ANIM.DOG_CALL).length, 1, '동작 번호가 겹치지 않게');
}
assert.equal(SKILLS.setTrap.j2, 'hunt');
assert.equal(SKILLS.setTrap.weapons.huntBow, ANIM.SET_TRAP, '덫 설치는 사냥 활로');
assert.ok(SKILLS.setTrap.bind > 0 && SKILLS.setTrap.bind * 10 <= 50, '묶는 시간은 서버가 5초까지 전한다');
assert.equal(SKILLS.boltRain, undefined, '볼트 난사는 없앰');
assert.ok(BOLTS.test >= BOLTS.max && ARROW.test >= ARROW.max && ARROW.test < AMMO_OLD && BOLTS.test < AMMO_OLD);
assert.equal(skillOf('volley', 'archer', 'cross').weapons.crossbow, undefined, '연사는 석궁으로 못 씀');
const ar = { ...fresh(30), job: 'archer', own: 'bow', j2: 'long' };
assert.equal(giveJob2Tool(ar), 'longBow');

// 화염술사 (docs/2차_전직_마법사_설계.md 2-1): 2차 무기 나무 스태프 (지팡이 동작) · 패시브 불꽃 마력 (불 속성 · 불 공격력 +30% · 화상)
{
  const W = await import('../shared/world.js');
  const F = JOB2.flame;
  assert.equal(F.base, 'mage');
  assert.deepEqual(job2Options('mage'), ['flame', 'frost', 'storm'], '마법사 2차는 화염술사·빙결술사·전격술사');
  assert.equal(F.tool, 'flameStaff');
  assert.ok(TOOLS.includes(F.tool) && WEAPONS.includes(F.tool));
  assert.equal(swingAs('flameStaff'), 'staff', '지팡이 동작·마법 볼 그대로');
  assert.equal(W.WEAPON_STAT.flameStaff, 'int');
  assert.ok(WEAPON_MULT.flameStaff > WEAPON_MULT.staff, '지팡이보다 한 대가 세다');
  assert.equal(weaponAtk('flameStaff'), F.atk);
  assert.ok(canWield('flameStaff', 'mage', 'flame') && !canWield('flameStaff', 'mage', ''), '화염술사만 든다');
  assert.equal(skillOf('fireball', 'mage', 'flame').weapons.flameStaff, undefined, '파이어볼은 지팡이로만');
  assert.ok(skillOf('meditate', 'mage', 'flame').weapons.flameStaff, '명상은 나무 스태프로도');
  // 플레임볼 (화염술사 2차 액티브): 나무 스태프로만 · 파이어볼보다 크고 넓게 · 불 속성
  const FB = SKILLS.flameball, FI = SKILLS.fireball;
  assert.equal(FB.j2, 'flame');
  assert.equal(FB.type, 'active');
  assert.deepEqual(Object.keys(FB.weapons), ['flameStaff'], '나무 스태프로만');
  assert.equal(FB.el, 'fire');
  assert.ok(FB.radius > FI.radius && FB.power > FI.power && FB.splash > FI.splash && FB.size > 1.5, '파이어볼보다 크고 넓게');
  assert.equal(new Set(Object.values(ANIM)).size, Object.keys(ANIM).length, '동작 번호가 겹치지 않음');
  // 불꽃 폭발 (화염술사 Lv 35 액티브): 나무 스태프로만 · 내 둘레를 불 속성으로 터뜨려 밀어낸다
  const FN = SKILLS.fireNova;
  assert.ok(FN.j2 === 'flame' && FN.type === 'active' && FN.lv === 35 && FN.el === 'fire');
  assert.deepEqual(FN.weapons, { flameStaff: ANIM.FIRE_NOVA });
  assert.ok(FN.push > 1 && FN.radius < FB.radius, '플레임볼보다 좁은 대신 밀어낸다');
  assert.ok(W.knowsSkill('fireNova', ['fireNova'], 'mage', 35, 'flame') && !W.knowsSkill('fireNova', [], 'mage', 35, 'flame') && !W.knowsSkill('fireNova', ['fireNova'], 'mage', 40, 'frost'));
  // 텔레포트: 마법사 2차 전직만 (1차 마법사·다른 직업은 구르기 그대로) · 한 번에 달리기 1초 거리보다 짧게 · 마나가 든다
  assert.ok(canTeleport('mage', 'flame'));
  assert.ok(!canTeleport('mage', ''), '1차 마법사는 구르기');
  assert.ok(!canTeleport('warrior', 'knight'));
  assert.ok(TELEPORT.dist > 2 && TELEPORT.dist < RUN_SPEED && TELEPORT.mp > 0 && TELEPORT.cool > 0);
  const mg = { ...fresh(30), job: 'mage', own: 'staff', j2: 'flame' };
  assert.equal(giveJob2Tool(mg), 'flameStaff');
  const ab = W.abilitiesOf(W.statsOf(30, 'mage'), 30, 'mage', [], 'flame');
  const ab0 = W.abilitiesOf(W.statsOf(30, 'mage'), 30, 'mage', []);
  assert.ok(Math.abs(ab.elemAtk.fire - ab0.elemAtk.fire - 0.3) < 1e-9, '불 속성 공격력 +30%');
  assert.equal(ab.elemAtk.water, ab0.elemAtk.water, '다른 속성은 그대로');
  // 화상 확률·시간: 불 공격력이 높을수록 · 내성이 높을수록 덜
  const r0 = W.burnRoll(0, 0), r1 = W.burnRoll(ab.elemAtk.fire, 0), r2 = W.burnRoll(ab.elemAtk.fire, 0.6);
  assert.equal(r0.chance, W.STATUS.burn.chance);
  assert.equal(r0.time, W.STATUS.burn.time);
  assert.ok(r1.chance > r0.chance && r1.time > r0.time);
  assert.ok(r2.chance < r1.chance && r2.time < r1.time);
  assert.ok(W.burnRoll(5, 0).time <= W.STATUS.burn.max && W.burnRoll(0, 0.9).time >= W.STATUS.burn.min, '시간은 min ~ max');
  // 화염 내성: 불 0.6 · 물 0.3 · 보스 0.4 · 보통 0
  assert.equal(W.fireRes('haak'), 0.6);
  assert.equal(W.fireRes('gaeguri'), 0.3);
  assert.equal(W.fireRes('dotori'), 0);
  assert.equal(W.fireRes('mulgam'), 0.4, '물 보스는 더 큰 쪽(보스 0.4)');
}

console.log('2차 전직 퀘스트 검사 통과');

// 빙결술사: 2차 무기 나무 마법책 (지금은 무기만, 지팡이 동작·마법 볼을 빌려 쓴다)
{
  const R = JOB2.frost;
  assert.equal(R.base, 'mage');
  assert.equal(R.tool, 'frostBook');
  assert.ok(TOOLS.includes('frostBook') && WEAPONS.includes('frostBook'));
  assert.equal(swingAs('frostBook'), 'staff', '나무 마법책은 지팡이 동작을 빌려 쓴다');
  assert.equal(canWield('frostBook', 'mage', 'frost'), true);
  assert.equal(canWield('frostBook', 'mage', 'flame'), false, '화염술사는 나무 마법책을 못 든다');
  assert.equal(canTeleport('mage', 'frost'), true, '빙결술사도 텔레포트');
  // 패시브 서리 마력: 기본 공격 얼음 속성 · 얼음 속성 공격력 +30% · 빙결
  assert.equal(R.el, 'ice');
  assert.equal(R.elemAtk.ice, 0.3);
  assert.ok(R.freeze && !R.burn && R.anyWeapon && R.traitReady);
  const Z = STATUS.freeze;
  assert.ok(Z && Z.time > 0 && Z.chance > 0 && Z.chance < 1 && Z.max <= 3 && Z.min > 0, '빙결은 짧게 (3초까지)');
  const base = freezeRoll(0, 0), strong = freezeRoll(0.6, 0), resisted = freezeRoll(0.6, iceRes('udu'));
  assert.ok(strong.chance > base.chance && strong.time > base.time, '얼음 속성 공격력이 높을수록 잘·오래');
  assert.ok(resisted.chance < strong.chance && resisted.time < strong.time, '빙결 내성이 높으면 덜·짧게');
  assert.ok(freezeRoll(99, 0).time <= Z.max && freezeRoll(0, 0.9).time >= Z.min);
  assert.equal(iceRes('udu'), 0.5, '보스는 빙결 내성 0.5');
  assert.equal(iceRes('gaeguri'), 0.2, '물 몬스터는 0.2');
  assert.equal(iceRes('neukdae'), 0, '보통 몬스터는 0');
  // 아이스 애로우: 빙결술사 2차 액티브 (나무 마법책으로만, 얼음 속성, 반드시 빙결)
  const IA = SKILLS.iceArrow;
  assert.ok(IA && IA.type === 'active' && IA.j2 === 'frost' && IA.lv === 30 && IA.el === 'ice' && IA.freeze);
  assert.deepEqual(Object.keys(IA.weapons), ['frostBook']);
  assert.equal(IA.weapons.frostBook, ANIM.ICE_ARROW);
  assert.ok(IA.mp > 0 && IA.cool > 0 && IA.power > 1);
  // 아이스스톰 (Lv 35): 2차 전직하고 35가 되면 저절로 · 나무 마법책으로만 · 끝까지 쓰면 여러 번 얼릴 만큼 맞는다 · 마나가 가득하면 끝까지 쓸 수 있다
  const W = await import('../shared/world.js');
  const IS = SKILLS.iceStorm, ticks = Math.floor(IS.dur / IS.gap + 1e-9), mage35 = W.abilitiesOf(W.statsOf(35, 'mage'), 35, 'mage', [], 'frost');
  assert.ok(IS.j2 === 'frost' && IS.type === 'active' && IS.lv === 35 && IS.el === 'ice');
  assert.deepEqual(IS.weapons, { frostBook: ANIM.ICE_STORM });
  assert.ok(W.knowsSkill('iceStorm', ['iceStorm'], 'mage', 35, 'frost') && !W.knowsSkill('iceStorm', [], 'mage', 35, 'frost') && !W.knowsSkill('iceStorm', ['iceStorm'], 'mage', 40, 'flame'));
  assert.ok(IS.stack > 1 && ticks >= IS.stack * 2, '톡 눌러서는 얼지 않고, 끝까지 쓰면 두 번 얼릴 수 있다');
  assert.ok(IS.mp + IS.mpHit * ticks < mage35.mpMax);
  assert.deepEqual(burnRoll(0.3, 0.2), { chance: Math.min(1, STATUS.burn.chance * 1.3 * 0.8), time: Math.min(STATUS.burn.max, Math.max(STATUS.burn.min, STATUS.burn.time * 1.3 * 0.8)) }, '화상 셈은 그대로');
}

// 로그: 2차 무기 단도 · 특성 질풍(걷기·베기 빠르기, 가속) · Lv 30 어썰트 · Lv 35 쾌속
{
  const W = await import('../shared/world.js');
  const R = W.JOB2.rogue;
  assert.deepEqual(W.job2Options('thief'), ['rogue', 'ninja', 'assassin']);
  assert.equal(R.base, 'thief');
  assert.equal(R.tool, 'windDagger');
  assert.ok(W.TOOLS.includes('windDagger') && W.WEAPONS.includes('windDagger'));
  assert.equal(W.swingAs('windDagger'), 'dagger', '단도는 단검 동작을 빌려 쓴다');
  assert.equal(W.canWield('windDagger', 'thief', 'rogue'), true);
  assert.equal(W.canWield('windDagger', 'warrior', 'dual'), false);
  assert.equal(W.WEAPON_STAT.windDagger, 'luk', '도적 무기라 운으로 센다');
  assert.ok(R.swing > 1 && R.move > 1 && R.aspd > 1 && R.haste.step > 0 && R.haste.max > 0 && R.haste.gap > 0);
  assert.equal(R.steps.length, 3);
  assert.equal(R.steps.at(-1).by, 'make');
  const H = W.SKILLS.haste;
  assert.ok(H && H.type === 'active' && H.j2 === 'rogue' && H.lv === 35 && H.power === undefined && H.dur > 0 && H.dur < H.cool && H.move > 0 && H.aspd > 0);
  for (const t of [`${H.dur}초`, `+${Math.round(H.move * 100)}%`, `+${Math.round(H.aspd * 100)}%`]) assert.ok(H.desc.includes(t), `쾌속 설명: ${t}`);
  assert.deepEqual(Object.keys(H.weapons), ['windDagger']);
  assert.equal(Object.values(W.ANIM).filter((v) => v === W.ANIM.ROGUE_HASTE).length, 1, '쾌속 동작 번호는 하나뿐');
  // 로그는 도적 스킬을 쓰지 않는다
  assert.equal(W.skillOf('upper', 'thief', 'rogue').weapons.windDagger, undefined, '로그는 도적 스킬을 쓰지 않는다');
  assert.equal(W.skillOf('gale', 'thief', 'rogue').weapons.windDagger, undefined);
  assert.ok(W.knowsSkill('haste', ['haste'], 'thief', 35, 'rogue') && !W.knowsSkill('haste', [], 'thief', 35, 'rogue') && !W.knowsSkill('haste', ['haste'], 'thief', 40, 'ninja'), '쾌속은 로그가 퀘스트로');
  { // 가장 빠른 신발·패시브로 쾌속을 켜고 달려도 서버의 이동 허용치(1.6배 × 쾌속 몫) 안이라 뒤로 튕기지 않는다
    const { ARMORS } = await import('../shared/armor.js');
    const shoes = Math.max(...ARMORS.filter((a) => a.slot === 'feet').map((a) => a.move ?? 1));
    const base = shoes * W.SKILLS.windStep.move * R.move, tune = 1 + W.JOB2.bard.aura.max.move; // 가락이 가장 셀 때: 서버 허용치도 그만큼 는다 (healer.js songMove)
    assert.ok(base * tune * (1 + H.move) < 1.6 * tune * (1 + H.move) * 0.95, '쾌속 달리기는 서버 허용치 안');
  }
  const GX = W.SKILLS.galeCross;
  assert.ok(GX && GX.j2 === 'rogue' && GX.lv === 30 && GX.hits === 1 && GX.dist > W.SKILLS.gale.dist && GX.power * GX.hits > W.SKILLS.gale.power, '어썰트는 질풍베기보다 멀리·세게');
  assert.ok(W.knowsSkill('galeCross', [], 'thief', 30, 'rogue') && !W.knowsSkill('galeCross', [], 'thief', 30, ''));
  assert.equal(GX.weapons.windDagger, W.ANIM.ROGUE_GALE);
  assert.equal(Object.values(W.ANIM).filter((v) => v === W.ANIM.ROGUE_GALE).length, 1);
  // 단도 5~8타: 네 타의 세기 자료와 겹치지 않는 동작 번호
  const C = W.JOB2.rogue.combo;
  assert.equal(C.length, 4);
  assert.ok(C.every((c) => c.power > 0 && c.hits >= 1), '5~8타 세기');
  for (const k of ['ROGUE5', 'ROGUE6', 'ROGUE7', 'ROGUE8']) assert.ok(W.ANIM[k] && !Object.entries(W.ANIM).some(([n, v]) => n !== k && v === W.ANIM[k]), `${k} 번호는 겹치지 않게`);
}

// 어쌔신 Lv 35 처형: 35가 되면 저절로 · 나이프로만 · 보스는 더 낮은 체력에서 · 칼을 뽑을 때까지 멈춰 있게 · 설명의 숫자가 값과 같게
{
  const W = await import('../shared/world.js');
  const { EXECUTE_T } = await import('../client/src/villager/assassin-actions.js');
  const X = W.SKILLS.execute;
  assert.ok(X && X.type === 'active' && X.j2 === 'assassin' && X.lv === 35 && X.key !== W.SKILLS.assassinStep.key);
  assert.deepEqual(Object.keys(X.weapons), ['woodKnife']);
  assert.ok(W.knowsSkill('execute', ['execute'], 'thief', 35, 'assassin') && !W.knowsSkill('execute', [], 'thief', 35, 'assassin') && !W.knowsSkill('execute', ['execute'], 'thief', 40, 'rogue'), '처형은 어쌔신이 퀘스트로');
  assert.ok(X.range <= W.SKILLS.assassinStep.range, '서버의 미끄러지기 허용 거리 안');
  assert.ok(EXECUTE_T.pull < X.hold && X.hold <= 5, '칼을 뽑을 때까지 멈춰 있고, 서버가 전하는 한도(5초) 안');
  assert.equal(W.executeAt(1000, 10), 200, '보통 몬스터는 전체 체력의 20%');
  assert.equal(W.executeAt(1000, 10, true), 100, '보스는 10%');
  assert.equal(W.executeAt(480, 71.4), 71.4 * X.atkCut, '약한 몬스터는 내 공격력의 배수로');
  for (const t of [`${X.hpCut * 100}%`, `${X.bossCut * 100}%`, `${X.atkCut}배`]) assert.ok(X.desc.includes(t), `처형 설명: ${t}`);
  for (const k of ['KNIFE_EXECUTE', 'KNIFE_EXECUTE_UP']) assert.equal(Object.values(W.ANIM).filter((v) => v === W.ANIM[k]).length, 1, `${k} 번호는 하나뿐`);
}

// 닌자: 2차 무기 표창 · 던지는 표창(소모품) · 특성 그림자(회피율) · 기본 공격 3타 던지기
{
  const W = await import('../shared/world.js');
  const S = await import('../shared/shop.js');
  const N = W.JOB2.ninja;
  assert.equal(N.base, 'thief');
  assert.equal(N.tool, 'shuriken');
  assert.ok(W.TOOLS.includes('shuriken') && W.WEAPONS.includes('shuriken'));
  assert.equal(W.canWield('shuriken', 'thief', 'ninja'), true);
  assert.equal(W.canWield('shuriken', 'archer', 'cross'), false);
  assert.equal(W.WEAPON_STAT.shuriken, 'luk', '도적 무기라 운으로 센다');
  assert.equal(W.TOOL_DURABILITY.shuriken, 10000);
  assert.ok(N.range > 0 && N.speed > 0 && W.bowSpec('shuriken').range === N.range, '표창 사거리');
  assert.ok(N.avoidMul > 1, '그림자: 회피치 곱하기');
  assert.equal(N.shadow, undefined, '그림자: 피한 뒤 표창 강화는 없앴다');
  assert.ok(N.move > 1, '그림자: 표창을 들면 이동 속도가 오른다');
  assert.equal(N.throws.length, 3);
  assert.ok(N.throws.every((t) => t.n === 1 && t.power > 0), '세 타 모두 한 장씩');
  assert.ok(N.throws[2].power > N.throws[0].power && N.throws[2].speed > 1, '3타는 더 빠르고 세게');
  for (const k of ['STAR1', 'STAR2', 'STAR3']) assert.ok(W.ANIM[k] && !Object.entries(W.ANIM).some(([n, v]) => n !== k && v === W.ANIM[k]), `${k} 번호는 겹치지 않게`);
  assert.ok(N.dash.power > 0 && N.dash.dash > 0 && N.dash.width > 0, '대시 공격: 허리 단도로 짧게 내달리며 베기');
  assert.ok(W.ANIM.NINJA_DASH && !Object.entries(W.ANIM).some(([n, v]) => n !== 'NINJA_DASH' && v === W.ANIM.NINJA_DASH));
  assert.equal(N.steps.length, 3);
  assert.equal(N.steps.at(-1).by, 'make');
  // 표창은 단도와 한 세트: 개수를 따로 세지 않는다 (작업대 표창 묶음·주머니 없음, 내구도만)
  assert.equal(W.STARS, undefined);
  assert.ok(!S.RECIPES.some((r) => r.item === 'stars'));
  assert.equal(W.skillOf('upper', 'thief', 'ninja').weapons.shuriken, undefined, '닌자는 도적 스킬을 표창으로 쓰지 않는다');
  // 표창 난무 (Lv 35): 표창으로만 · 35가 되면 저절로 · 부채꼴 끝에서도 표창 사이로 몬스터가 새지 않게 (맞는 폭 0.8m) · 설명의 숫자가 값과 같게
  const SS = W.SKILLS.starStorm;
  assert.deepEqual(SS.weapons, { shuriken: W.ANIM.STAR_STORM });
  assert.ok(W.knowsSkill('starStorm', ['starStorm'], 'thief', 35, 'ninja') && !W.knowsSkill('starStorm', [], 'thief', 35, 'ninja') && !W.knowsSkill('starStorm', ['starStorm'], 'thief', 40, 'rogue'));
  assert.notEqual(SS.key, W.SKILLS.stealth.key, '은신과 다른 칸');
  assert.ok(SS.range < N.range && (SS.arc / (SS.hits - 1)) * SS.range < 0.8 && SS.hits % SS.waves === 0);
  assert.ok(SS.cap * SS.power < SS.hits * SS.power / 4, '한 마리가 다 맞지는 않는다');
  assert.ok(SS.desc.includes(`${SS.hits}장`) && SS.desc.includes(`${SS.cap}장`), '표창 난무 설명: 장수');
  assert.equal(Object.values(W.ANIM).filter((v) => v === W.ANIM.STAR_STORM).length, 1, '표창 난무 동작 번호는 하나뿐');
}

// 전격술사: 2차 무기 나무 팔찌 · 기본 공격 전격 · 패시브 전류(감전)
{
  const W = await import('../shared/world.js');
  // 체인 라이트닝: 전격술사 2차 액티브 (나무 팔찌로만, 전기 속성, 반드시 감전, 다섯 마리까지 잇는다)
  const CL = W.SKILLS.chainLightning;
  assert.ok(CL && CL.type === 'active' && CL.j2 === 'storm' && CL.lv === 30 && CL.el === 'electric' && CL.shock);
  assert.deepEqual(Object.keys(CL.weapons), ['stormBand']);
  assert.equal(CL.weapons.stormBand, W.ANIM.CHAIN_LIGHTNING);
  assert.ok(CL.mp > 0 && CL.cool > 0 && CL.links === 5 && CL.hits > 0 && CL.flow > 0 && CL.power > 0);
  assert.equal(Object.values(W.ANIM).filter((v) => v === W.ANIM.CHAIN_LIGHTNING).length, 1, '체인 라이트닝 동작 번호는 하나뿐');
  // 방전 (Lv 35): 2차 전직하고 35가 되면 저절로 · 나무 팔찌로만 · 반드시 감전 · 불꽃 폭발보다 넓은 대신 한 마리 피해는 낮다
  const DC = W.SKILLS.discharge, FN = W.SKILLS.fireNova, K0 = W.STATUS.shock;
  assert.ok(DC.j2 === 'storm' && DC.type === 'active' && DC.lv === 35 && DC.el === 'electric' && DC.shock);
  assert.deepEqual(DC.weapons, { stormBand: W.ANIM.DISCHARGE });
  assert.equal(Object.values(W.ANIM).filter((v) => v === W.ANIM.DISCHARGE).length, 1, '방전 동작 번호는 하나뿐');
  assert.ok(W.knowsSkill('discharge', ['discharge'], 'mage', 35, 'storm') && !W.knowsSkill('discharge', [], 'mage', 35, 'storm') && !W.knowsSkill('discharge', ['discharge'], 'mage', 40, 'flame'));
  assert.ok(DC.hits > 1 && DC.radius > FN.radius && DC.power * (1 + (DC.hits - 1) * (1 + K0.dmg)) < FN.power);
  assert.ok(W.shockRoll(0.47, 0.6).time > DC.gap * DC.hits, '전기 내성이 높아도 마지막 물결까지는 감전되어 있다');
  const S = JOB2.storm;
  assert.equal(S.base, 'mage');
  assert.equal(S.tool, 'stormBand');
  assert.ok(TOOLS.includes('stormBand') && WEAPONS.includes('stormBand'));
  assert.equal(swingAs('stormBand'), 'staff', '나무 팔찌는 지팡이 동작을 빌려 쓴다');
  assert.equal(canWield('stormBand', 'mage', 'storm'), true);
  assert.equal(canWield('stormBand', 'mage', 'frost'), false, '빙결술사는 나무 팔찌를 못 찬다');
  assert.equal(canTeleport('mage', 'storm'), true, '전격술사도 텔레포트');
  assert.equal(S.steps.length, 3);
  // 패시브 전류: 기본 공격 전기 속성 · 전기 속성 공격력 +30% · 감전
  assert.equal(S.el, 'electric');
  assert.equal(S.elemAtk.electric, 0.3);
  assert.ok(S.shock && S.traitReady && !S.burn && !S.freeze);
  const K = W.STATUS.shock;
  assert.ok(K && K.time > 0 && K.chance > 0 && K.chance < 1 && K.min > 0 && K.max >= K.time && K.dmg > 0);
  const kb = W.shockRoll(0, 0), ks = W.shockRoll(0.6, 0), kr = W.shockRoll(0.6, W.elecRes('udu'));
  assert.ok(ks.time > kb.time, '전기 속성 공격력이 높을수록 오래');
  assert.ok(kr.time < ks.time && kr.chance < ks.chance, '전기 내성이 높으면 덜·짧게');
  assert.equal(W.elecRes('udu'), 0.5, '보스는 전기 내성 0.5');
  assert.equal(W.elecRes('neukdae'), 0, '보통 몬스터는 0');
  const Z = W.ZAP;
  assert.ok(Z.range > 0 && Z.tick > 0 && Z.power > 0 && Z.chain === 0, '기본 공격 전격은 대상 하나만');
  assert.ok(W.ANIM.STORM_ZAP && !Object.entries(W.ANIM).some(([k, v]) => k !== 'STORM_ZAP' && v === W.ANIM.STORM_ZAP), '전격 동작 번호는 겹치지 않게');
}
console.log('전격술사 검사 통과');

// ── 숲·늪에서 단계 세기 (job2Kill · job2Hurt · job2Died · job2Multi) ──
{
  const { job2Kill, job2Hurt, job2Died, job2Multi, wildKind } = await import('./job2.js');
  const { FOREST_MOBS } = await import('../shared/forest.js');
  const { SWAMP_MOBS } = await import('../shared/swamp.js');
  const { RECIPES, cannotMake } = await import('../shared/shop.js');
  const { MATS } = await import('../shared/ages.js');
  const { LOOT } = await import('../shared/loot.js');
  const { WOODS, STONES } = await import('../shared/world.js');
  const fid = (k) => `s${FOREST_MOBS.findIndex((m) => m.kind === k)}`;
  const nid = (k) => `n${SWAMP_MOBS.findIndex((m) => m.kind === k)}`;
  assert.equal(wildKind(fid('dotori')), 'dotori');
  assert.equal(wildKind(nid('somgeum')), 'somgeum');
  assert.equal(wildKind('b1'), 'mulgam');
  assert.equal(wildKind('b3'), 'manyeon');
  assert.equal(wildKind('b0'), null, '들판 철필통대장은 안 셈');
  assert.equal(wildKind('d3'), null, '던전 몬스터는 안 셈');
  assert.equal(wildKind('w1'), null);
  // 2단계 몬스터와 3단계 무기 재료는 모두 깊은 숲 것: 안개 늪은 2차 전직을 마쳐야 하는 11장에서 열린다 (2027-01-02)
  const forestKinds = new Set(FOREST_MOBS.map((m) => m.kind)), swampMats = new Set(LOOT.filter((l) => l.use?.includes('안개 늪')).map((l) => l.mat));
  for (const w of WOODS) if (['willow', 'deadwood'].includes(w.tree)) swampMats.add(w.id);
  for (const s of STONES) if (s.swamp) swampMats.add(s.id);
  assert.ok(swampMats.has('strider') && swampMats.has('willow') && swampMats.has('mudstone'), '늪 재료 목록');
  for (const [id, J] of Object.entries(JOB2)) {
    const ks = J.steps[1].kinds ?? [];
    if (J.steps[1].by === 'boss') assert.ok(forestKinds.size && J.steps[1].mon === 'mulgam', `${id} 2단계 보스`); // 기사는 숲 보스 · 1단계와 무기 재료가 늪
    else assert.ok(ks.length >= 2 && ks.every((k) => forestKinds.has(k)), `${id} 2단계는 깊은 숲 몬스터만`);
    assert.ok(J.steps.every((s) => !/늪/.test(`${s.what}${s.tip ?? ''}`)), `${id} 글에 늪이 안 나옴`);
    const r = RECIPES.find((x) => x.j2 === id);
    assert.ok(r && r.tool === J.tool, `${id} 3단계 제작법`);
    assert.ok(Object.keys(r.cost).every((m) => MATS[m]), `${id} 재료 이름`);
    assert.ok(Object.keys(r.cost).some((m) => MATS[m].age === 2) && Object.keys(r.cost).every((m) => !swampMats.has(m)), `${id} 깊은 숲 재료만`);
  }
  const t = 1e6;
  const k = fresh(30); job2Pick(k, 'dual');
  for (let i = 0; i < 14; i++) assert.equal(job2Kill(k, { id: fid('dotori'), dealt: 10, now: t + i * 5000 }), 0);
  assert.equal(k.jn, 14);
  job2Kill(k, { id: fid('dotori'), dealt: 10, now: t + 14 * 5000 + 9000 });
  assert.equal(k.jn, 1, '8초 넘게 끊기면 그 마리부터 다시');
  job2Kill(k, { id: 'd1', dealt: 10, now: t + 14 * 5000 + 10000 });
  assert.equal(k.jn, 1, '던전 몬스터는 안 셈');
  job2Died(k);
  assert.equal(k.jn, 0, '쓰러지면 처음부터');
  job2Next(k);
  job2Kill(k, { id: fid('dotori'), dealt: 1 }); job2Kill(k, { id: fid('bandi'), dealt: 1 }); job2Kill(k, { id: fid('gosum'), dealt: 1 });
  job2Kill(k, { id: fid('bandi'), dealt: 0, taken: 5 });
  assert.equal(k.jn, 2, '정한 몬스터를 때려서 잡은 것만');
  // 기사: 가장 많이 맞기 · 보스를 잡는 동안 안 쓰러지기
  const kn = fresh(30); job2Pick(kn, 'knight');
  job2Kill(kn, { id: nid('ureong'), dealt: 5, taken: 30, top: 50 });
  job2Kill(kn, { id: nid('ureong'), dealt: 5, taken: 0, top: 0 });
  job2Kill(kn, { id: nid('ureong'), dealt: 5, taken: 50, top: 50 });
  assert.equal(kn.jn, 1);
  job2Next(kn);
  job2Died(kn, 5000);
  assert.equal(job2Kill(kn, { id: 'b1', dealt: 100, t0: 4000, now: 9000 }), 0, '보스 싸움 중 쓰러짐');
  assert.equal(job2Kill(kn, { id: 'b2', dealt: 100, t0: 6000, now: 9000 }), 0, '다른 보스');
  assert.equal(job2Kill(kn, { id: 'b1', dealt: 100, t0: 6000, now: 9000 }), 2, '쓰러지기 전 싸움이 아니면 됨');
  // 3단계: 무기 단계에서만 만든다
  const rk = RECIPES.find((x) => x.j2 === 'knight');
  const full = new Map(); // 재료가 넉넉한 가방
  assert.equal(cannotMake(rk, { bag: full, own: [], lv: 30, job: 'warrior', smith: 1, jq: 'knight', js: 2 }), '기사 2차 전직 퀘스트 1·2단계를 먼저 마쳐요');
  assert.notEqual(cannotMake(rk, { bag: full, own: [], lv: 30, job: 'warrior', smith: 1, jq: 'knight', js: 3 }), '기사 2차 전직 퀘스트 1·2단계를 먼저 마쳐요');
  assert.match(cannotMake(rk, { bag: full, own: [], lv: 30, job: 'warrior', smith: 1, jq: 'dual', js: 3 }), /골라야/);
  // 궁수: 먼 과녁·물러서지 않기는 마지막 한 대를 친 학생만
  const lo = fresh(30, 'archer'); job2Pick(lo, 'long');
  job2Kill(lo, { id: fid('bueong'), dealt: 5, killer: true, dist: 16 });
  job2Kill(lo, { id: fid('bueong'), dealt: 5, killer: false, dist: 20 });
  job2Kill(lo, { id: fid('bueong'), dealt: 5, killer: true, dist: 12 });
  assert.equal(lo.jn, 1);
  // 빙결술사: 안 맞고 잡기 · 어쌔신: 안 맞고 5초 안에
  const fr = fresh(30, 'mage'); job2Pick(fr, 'frost');
  job2Kill(fr, { id: fid('ikki'), dealt: 5, taken: 0 }); job2Kill(fr, { id: fid('ikki'), dealt: 5, taken: 3 });
  assert.equal(fr.jn, 1);
  const as = fresh(30, 'thief'); job2Pick(as, 'assassin');
  job2Kill(as, { id: fid('ikki'), dealt: 5, t0: 0, now: 4000 }); job2Kill(as, { id: fid('ikki'), dealt: 5, t0: 0, now: 6000 });
  assert.equal(as.jn, 1);
  // 성전사: 맞으면서 내가 가장 많이 때려야 (안 맞았거나 친구가 더 때렸으면 안 셈)
  const { job2Cheer, job2Heal } = await import('./job2.js');
  const ex = fresh(30, 'healer'); job2Pick(ex, 'exorcist');
  job2Kill(ex, { id: fid('bueong'), dealt: 50, topDealt: 50, taken: 0 });
  job2Kill(ex, { id: fid('bueong'), dealt: 40, topDealt: 50, taken: 9 });
  job2Kill(ex, { id: 'd1', dealt: 50, topDealt: 50, taken: 9 });
  assert.equal(ex.jn, 0);
  job2Kill(ex, { id: fid('bueong'), dealt: 50, topDealt: 50, taken: 9, top: 30 });
  assert.equal(ex.jn, 1);
  // 음유시인: 축복을 건 힐러에게, 숲·늪 몬스터만 · 사제: 숲·늪에서 회복한 만큼, 친구는 두 배
  const bd = fresh(30, 'healer'); job2Pick(bd, 'bard');
  assert.equal(job2Cheer(bd, 'd1') + job2Cheer(ex, fid('ikki')), 0);
  job2Cheer(bd, fid('ikki')); job2Cheer(bd, nid('meok'));
  assert.equal(bd.jn, 2);
  const pr = fresh(30, 'healer'); job2Pick(pr, 'priest');
  const [fm, sm] = [FOREST_MOBS[0], SWAMP_MOBS[0]];
  job2Heal(pr, 100, 0, 0, false);
  assert.equal(pr.jn, 0, '마을에서는 안 셈');
  job2Heal(pr, 100, fm.x, fm.z, false); job2Heal(pr, 100, sm.x, sm.z, true);
  assert.equal(pr.jn, 300);
  assert.equal(job2Heal(pr, 9999, fm.x, fm.z, false), 1, '다 차면 1단계 마침');
  // 닌자: 숲·늪 몬스터에게 맞으면 처음부터
  const nj = fresh(30, 'thief'); job2Pick(nj, 'ninja');
  job2Kill(nj, { id: fid('ikki'), dealt: 5 }); job2Kill(nj, { id: fid('ikki'), dealt: 5 });
  job2Hurt(nj, 'w3'); assert.equal(nj.jn, 2, '마을 몬스터에게 맞은 것은 상관없음');
  job2Hurt(nj, nid('gamul')); assert.equal(nj.jn, 0);
  // 한꺼번에 맞히기
  const gr = fresh(30); job2Pick(gr, 'great');
  assert.equal(job2Multi(gr, 2), 0); assert.equal(job2Multi(gr, 3), 0); assert.equal(gr.jn, 1);
}
console.log('2차 전직 숲·늪 퀘스트 세기 검사 통과');

// 몽둥이: 전직해도 누구나 · 공격 스텟은 그 직업 주 스텟 · 강타는 몽둥이로
{
  const W = await import('../shared/world.js');
  assert.equal(W.weaponStat('club', ''), 'str');
  assert.equal(W.weaponStat('club', 'mage'), 'int');
  assert.equal(W.weaponStat('bow', 'mage'), 'dex');
  assert.deepEqual(W.skillOf('strike', 'archer').weapons, { club: W.ANIM.STRIKE_CLUB }, '강타는 몽둥이로만');
}
console.log('job2.check: club ok');
// 2차 무기: 이름(나무 ○○)과 종류(○○)를 따로 · 작업대 이름·장비 이름표도 같은 이름
for (const [k, J] of Object.entries(JOB2)) {
  assert.ok(J.weapon.startsWith('나무 ') && J.kind && J.weapon === `나무 ${J.kind}`, `${k}: 무기 이름은 '나무 ' + 종류`);
  assert.equal(J.toolName ?? J.weapon, J.weapon, `${k}: toolName 과 weapon 이 같다`);
}
console.log('job2 무기 이름: ok');
// 1차 무기도: 작업대 이름 = '나무 ' + 종류 · 곰 무기 = '곰발톱 ' + 종류
{
  const { WEAPON_KIND, STONE_UP } = await import('../shared/world.js');
  const { RECIPES } = await import('../shared/shop.js');
  for (const [w, kind] of Object.entries(WEAPON_KIND)) {
    assert.equal(RECIPES.find((r) => r.tool === w)?.name, `나무 ${kind}`, `${w}: 작업대 이름`);
    if (STONE_UP[w]) assert.equal(STONE_UP[w].name, `곰발톱 ${kind}`, `${w}: 곰 무기 이름`);
  }
  console.log('1차 무기 이름: ok');
}
// 도구: 작업대 이름 = '나무 ' + 종류 · 돌 도구 = '돌 ' + 종류
{
  const { TOOL_KIND, STONE_UP } = await import('../shared/world.js');
  const { RECIPES } = await import('../shared/shop.js');
  for (const [t, kind] of Object.entries(TOOL_KIND)) {
    assert.equal(RECIPES.find((r) => r.tool === t)?.name, `나무 ${kind}`, `${t}: 작업대 이름`);
    if (STONE_UP[t]) assert.equal(STONE_UP[t].name, `돌 ${kind}`, `${t}: 돌 도구 이름`);
  }
  console.log('도구 이름: ok');
}
// Lv 35 2차 액티브 스킬 퀘스트 (JOB2_QUESTS): 받아야 쌓이고, 두 단계를 차례로 깨야 배운다 · 스킬 퀘스트마다 이야기가 있다
{
  const { JOB2_QUESTS, SKILL_QUESTS, ACTIVE_QUEST, job2Active, skillQuestXp, knowsSkill, MONSTERS } = await import('../shared/world.js');
  const { FOREST_MOBS } = await import('../shared/forest.js');
  const { SWAMP_MOBS } = await import('../shared/swamp.js');
  const { SKILL_TALES: { job2: job2Tale, ...SKILL_TALES }, JOB2_TALES } = await import('../client/src/skill-tales.js');
  const { job2Kill, job2Multi, job2Heal, job2Cheer, job2Hurt } = await import('./job2.js');
  const idOf = (kind) => { const i = FOREST_MOBS.findIndex((m) => m.kind === kind); return i >= 0 ? `s${i}` : `n${SWAMP_MOBS.findIndex((m) => m.kind === kind)}`; };
  const kill = (p, kind, more) => job2Kill(p, { id: idOf(kind), dealt: 10, taken: 0, top: 0, topDealt: 10, killer: true, dist: 3, t0: Date.now(), ...more });
  // 1단계를 세는 일마다 한 번 해내기
  const once = {
    tank: (p) => kill(p, 'dotori', { taken: 5, top: 5 }), brawl: (p) => kill(p, 'dotori', { taken: 5, top: 5 }), far: (p) => kill(p, 'dotori', { dist: 20 }),
    chain: (p) => kill(p, 'dotori'), near: (p) => kill(p, 'dotori'), nohit: (p) => kill(p, 'dotori'), clean: (p) => kill(p, 'dotori'), quiet: (p) => kill(p, 'dotori'),
    multi: (p) => job2Multi(p, 3), cheer: (p) => job2Cheer(p, idOf('dotori')), heal: (p) => job2Heal(p, 500, FOREST_MOBS[0].x, FOREST_MOBS[0].z, true),
  };
  for (const [j2, J] of Object.entries(JOB2)) {
    const id = job2Active(j2), Q = JOB2_QUESTS[id];
    assert.ok(Q && SKILLS[id].lv === 35 && Q.steps.length === 2, `${j2}: Lv 35 퀘스트`);
    for (const st of Q.steps) assert.ok(st.n > 0 && st.what.includes(': ') && st.tip, `${id} ${st.by}`);
    for (const k of Q.steps[1].kinds) assert.ok((MONSTERS[k].lv >= 33 || k === 'neukdae') && Q.steps[1].what.includes(MONSTERS[k].name) && [...FOREST_MOBS, ...SWAMP_MOBS].some((m) => m.kind === k), `${id} ${k}`);
    const p = { ...fresh(34, J.base), j2, tq: '' };
    once[Q.steps[0].by](p);
    assert.equal(p.jn, 0, `${id}: Lv 34 에는 안 열림`);
    p.xp = xpAt(35);
    once[Q.steps[0].by](p);
    assert.equal(p.jn, 0, `${id}: 훈련소에서 받기 전에는 안 쌓임`);
    p.tq = id;
    let n = 0;
    while (!p.js && n++ < 200) once[Q.steps[0].by](p);
    assert.deepEqual([p.js, p.jn, p.sk], [2, 0, ''], `${id}: 1단계 ${Q.steps[0].by} 를 마치면 2단계`);
    kill(p, 'dotori');
    assert.equal(p.jn, 0, `${id}: 2단계는 정한 몬스터만`);
    assert.ok(!knowsSkill(id, [], J.base, 35, j2), `${id}: 저절로 배우지 않음`);
    const xp = p.xp;
    for (let i = 0; i < Q.steps[1].n; i++) kill(p, Q.steps[1].kinds[i % 2]);
    assert.deepEqual([p.sk, p.js, p.jn, p.xp - xp], [id, 0, 0, skillQuestXp(id)], `${id}: 다 하면 배우고 경험치`);
    kill(p, Q.steps[1].kinds[0]); once[Q.steps[0].by](p);
    assert.deepEqual([p.sk, p.js, p.jn, p.xp - xp], [id, 0, 0, skillQuestXp(id)], `${id}: 배운 뒤에는 더 안 쌓임`);
  }
  const nj = { ...fresh(35, 'thief'), j2: 'ninja' };
  once.nohit(nj); once.nohit(nj); job2Hurt(nj, idOf('dotori'));
  assert.equal(nj.jn, 0, '맞지 않기는 맞으면 처음부터');
  assert.deepEqual([job2Next(nj), nj.js, job2Next(nj), nj.sk, job2Next(nj)], [1, 2, 2, 'starStorm', 0], '시험 서버 /job2 next');
  // 사냥꾼 1단계(흔적 쫓기): 종류마다 5마리까지, 다섯 종류가 다 차야 끝 (2026-12-30: 세는 곳이 없어 0 에서 안 올라가던 것)
  {
    const { varietyGot } = await import('../shared/world.js');
    const st = JOB2.hunt.steps[0], p = fresh(30, 'archer');
    assert.deepEqual([...st.kinds].sort(), [...new Set(FOREST_MOBS.map((m) => m.kind))].sort(), '숲 몬스터 모두');
    job2Pick(p, 'hunt');
    for (let i = 0; i < 8; i++) kill(p, 'dotori');
    assert.equal(p.jn, 5, '한 종류는 5마리까지');
    kill(p, 'geomi'); assert.equal(p.jn, 5, '늪 몬스터는 안 셈');
    kill(p, 'gosum', { dealt: 0 }); assert.equal(p.jn, 5, '안 때렸으면 안 셈');
    for (const k of st.kinds.slice(1)) for (let i = 0; i < 4; i++) kill(p, k);
    assert.deepEqual([p.js, p.jn], [1, 21], '여러 종류를 조금씩 잡아서는 안 끝난다');
    assert.equal(varietyGot(p.jv, st).gosum, 4);
    for (const k of st.kinds.slice(1, 4)) kill(p, k);
    assert.deepEqual([p.js, p.jn], [1, 24]);
    const xp = p.xp;
    kill(p, st.kinds[4]);
    assert.deepEqual([p.js, p.jn, p.jv, p.xp - xp], [2, 0, '', st.xp], '다섯 종류가 차면 2단계');
  }
  // 단계를 세는 말(by)마다 서버에 세는 곳이 있다
  {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('./job2.js', import.meta.url), 'utf8');
    for (const st of [...Object.values(JOB2), ...Object.values(JOB2_QUESTS)].flatMap((J) => J.steps)) assert.ok(st.by === 'make' || src.includes(`job2Add(p, '${st.by}'`), `세는 곳이 없는 단계: ${st.by}`);
  }
  // 이야기: 스킬 퀘스트마다 하나, 단계 수와 같게, 짧은 문장으로
  assert.deepEqual(Object.keys(SKILL_TALES).sort(), Object.keys(SKILL_QUESTS).filter((k) => !SKILL_QUESTS[k].lv40).sort(), '스킬 퀘스트마다 이야기 하나 (Lv 40 패시브는 그 퀘스트의 2단계에서 배우니 따로 없다)');
  assert.deepEqual(Object.keys(JOB2_TALES).sort(), Object.keys(JOB2).sort(), '2차 직업마다 이야기 하나');
  for (const [id, T] of [['job2', { ...job2Tale, steps: [], done: job2Tale.take }], ...Object.entries(JOB2_TALES), ...Object.entries(SKILL_TALES)]) {
    const q = SKILL_QUESTS[id];
    if (id !== 'job2') assert.equal(T.steps.length, JOB2[id] || id === 'strike' ? 3 : (q.active ? ACTIVE_QUEST.steps : q.steps ?? [0]).length, `${id}: 이야기 단계 수`);
    for (const t of [T.take, ...T.steps, T.done]) for (const line of t.split(/(?<=[.!?])\s+/)) assert.ok(line.length > 3 && line.length <= 45, `${id}: ${line}`);
  }
  console.log('Lv 35 스킬 퀘스트 · 이야기: ok');
}
