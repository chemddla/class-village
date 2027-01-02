// Lv 40 스킬 퀘스트 검사 (2차 직업마다 5단계 · shared/world.js LV40_QUESTS · server/job2.js): node server/lv40quest.check.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { job2Step, job2Kill, job2Hit, job2Mana, job2Heal, job2Cheer, job2Sung, job2Multi, job2Talk, job2Cat, job2Show, job2Died, job2Next } from './job2.js';
import { questClearAll } from './shop.js';
import { changeJob } from './jobchange.js';
import { SKILLS, JOB2, LV40_QUESTS, LV40_KINDS, AIL_BIT, SKILL_QUESTS, MONSTERS, TOOLS, xpAt, levelOf, xpNeed, knowsSkill, trainQuests, lv40Open, lv40Xp, doneList, job2Active, job2Final, skillQuestXp, monsterStats, questList } from '../shared/world.js';
import { FOREST_MOBS, FOREST_BOSSES } from '../shared/forest.js';
import { SWAMP_MOBS, SWAMP_BOSSES } from '../shared/swamp.js';
import { DESERT_MOBS } from '../shared/desert.js';
import { CATS } from '../shared/cats.js';

// ── 자료 ──
assert.equal(Object.keys(LV40_QUESTS).length, Object.keys(JOB2).length, '2차 직업마다 하나');
const BYS = new Set();
for (const [id, q] of Object.entries(LV40_QUESTS)) {
  const s = SKILLS[id], ps = SKILLS[q.passive], name = s.name;
  assert.ok(s.lv === 40 && s.type === 'active' && ps.lv === 40 && ps.type === 'passive' && s.j2 === ps.j2 && JOB2[s.j2], `${name}: Lv 40 액티브와 같은 직업의 패시브`);
  assert.equal(job2Final(s.j2), id);
  assert.equal(SKILL_QUESTS[id], q);
  assert.equal(SKILL_QUESTS[q.passive].lv40, id, `${name}: 패시브도 저절로 배우지 않음`);
  assert.equal(CATS.find((c) => c.coat === q.cat)?.name, q.who, `${name}: 이끄는 고양이`);
  assert.equal(q.steps.length, 5, `${name}: 5단계`);
  assert.deepEqual([q.steps[0].by, q.steps[3].by, q.steps[4].by], ['talk', 'boss', 'show'], `${name}: 찾아가기 · 보스 · 보여 주기`);
  assert.ok(['dukkeobi', 'manyeon'].includes(q.steps[3].mon) && MONSTERS[q.steps[3].mon].lv >= 35, `${name}: 늪 필드보스`);
  assert.ok(q.steps[3].tip.includes('용병'), `${name}: 용병과 함께 잡아도 된다고 알림`);
  assert.equal(lv40Xp(id), xpNeed(40), `${name}: 경험치를 모두 더하면 Lv 40 레벨업 경험치`);
  assert.equal(skillQuestXp(id), lv40Xp(id));
  assert.ok(q.steps[1].tip.includes(ps.name) && q.steps[4].what.includes(s.name), `${name}: 배우는 스킬 이름을 알림`);
  for (const st of q.steps) {
    assert.ok(st.n > 0 && st.what.includes(': ') && st.tip && !/[\u{1F300}-\u{1FAFF}]/u.test(st.what + st.tip), `${name} ${st.by}: 글`);
    for (const k of st.kinds ?? []) assert.ok(LV40_KINDS.includes(k) && MONSTERS[k], `${name}: ${k}`);
    if (st.by === 'ailing') assert.ok(AIL_BIT[st.ail], `${name}: 상태 이상 ${st.ail}`);
    if (st.by === 'variety') assert.ok(st.n % st.per === 0 && st.kinds.length >= st.n / st.per);
    BYS.add(st.by);
  }
  // 퀘스트가 생겼으니 레벨만으로는 모른다
  assert.equal(knowsSkill(id, [], JOB2[s.j2].base, 50, s.j2), false, `${name}: 저절로 안 배움`);
  assert.equal(knowsSkill(q.passive, [], JOB2[s.j2].base, 50, s.j2), false);
  assert.equal(knowsSkill(id, [id], JOB2[s.j2].base, 40, s.j2), true);
}
for (const k of LV40_KINDS) assert.ok(MONSTERS[k] && MONSTERS[k].lv >= 33, `깊은 곳 몬스터 ${k}`);
// 사막이 안 열려도 끝낼 수 있게: 세는 종류마다 늪에 사는 것이 있다 (숲은 Lv30 까지라 Lv40 학생이 되돌아가지 않는다)
const wild = new Set(SWAMP_MOBS.map((m) => m.kind));
for (const q of Object.values(LV40_QUESTS)) for (const st of q.steps) if (st.kinds) assert.ok(st.kinds.filter((k) => wild.has(k)).length >= (st.by === 'variety' ? st.n / st.per : 1), `늪만으로 할 수 있음: ${st.what}`);
// 세는 법마다 서버에 세는 곳이 있다
{
  const src = fs.readFileSync(new URL('./job2.js', import.meta.url), 'utf8');
  for (const by of BYS) assert.ok(src.includes(`job2Add(p, '${by}'`), `세는 곳이 없는 단계: ${by}`);
}

// ── 열리는 때 ──
assert.equal(lv40Open('knight', 39, ['knightStance']), null, 'Lv 39 는 아직');
assert.equal(lv40Open('knight', 40, []), null, 'Lv 35 스킬을 먼저');
assert.equal(lv40Open('knight', 40, ['knightStance']), 'taunt');
assert.equal(lv40Open('knight', 40, ['knightStance', 'taunt', 'steelArmor']), 'taunt', '스킬을 이미 알아도 열린다 (이야기와 경험치)');
assert.equal(lv40Open('knight', 45, ['knightStance'], ['taunt']), null, '끝냈으면 닫힘');
assert.equal(lv40Open('', 45, []), null);
assert.ok(trainQuests({ lv: 40, job: 'warrior', j2: 'knight', sk: ['knightStance'] }).includes('taunt'));
assert.ok(!trainQuests({ lv: 40, job: 'warrior', j2: 'knight', sk: ['knightStance'], qd: ['taunt'] }).includes('taunt'));
assert.deepEqual(questList('taunt,nope,wish'), ['taunt', 'wish']);
assert.deepEqual(doneList('taunt,steelArmor,nope'), ['taunt'], '끝낸 목록은 퀘스트 id 만');

// ── 한 갈래씩 처음부터 끝까지 ──
const idOf = (list, ch, kind) => `${ch}${list.findIndex((m) => m.kind === kind)}`;
const DEEP = idOf(SWAMP_MOBS, 'n', 'geobuk'), SHALLOW = idOf(FOREST_MOBS, 's', 'dotori'), SAND = idOf(DESERT_MOBS, 'e', 'yeou');
const bossId = (kind) => [...FOREST_BOSSES, ...SWAMP_BOSSES].find((b) => b.kind === kind).id;
const fresh = (id, more = {}) => { const s = SKILLS[id]; return { xp: xpAt(40), job: JOB2[s.j2].base, j2: s.j2, sk: job2Active(s.j2), tq: id, qd: '', js: 0, jn: 0, jv: '', t: TOOLS.indexOf(JOB2[s.j2].tool), own: JOB2[s.j2].tool, ...more }; };
const kill = (p, id, more = {}) => job2Kill(p, { id, dealt: 100, taken: 0, top: 0, topDealt: 100, killer: true, dist: 3, t0: 1000, now: 2000, mine: true, crowd: 0, ail: 0, buff: false, back: false, crit: 0, dodge: 0, ...more });
// 그 단계를 한 번 쌓는 일 (돌려줌: 마친 단계 번호 또는 0) · wrong: 쌓이면 안 되는 일
const once = (p, st, t) => {
  const idFor = (k) => (FOREST_MOBS.some((m) => m.kind === k) ? idOf(FOREST_MOBS, 's', k) : SWAMP_MOBS.some((m) => m.kind === k) ? idOf(SWAMP_MOBS, 'n', k) : idOf(DESERT_MOBS, 'e', k));
  switch (st.by) {
    case 'taken': return kill(p, DEEP, { taken: 500, top: 500 });
    case 'crowd': return kill(p, DEEP, { crowd: st.min });
    case 'hit': return job2Hit(p, DEEP, 10);
    case 'heavy': return job2Hit(p, DEEP, monsterStats(SWAMP_MOBS[Number(DEEP.slice(1))].kind, SWAMP_MOBS[Number(DEEP.slice(1))].lv).hp * st.rate);
    case 'quiet': return kill(p, DEEP, { t0: 1000, now: 1000 + st.sec * 1000 });
    case 'brawl': return kill(p, DEEP, { taken: 10, top: 10 });
    case 'chain': return kill(p, DEEP, { now: 1000 + t * 1000 });
    case 'variety': return kill(p, idFor(st.kinds[Math.floor(t / st.per) % st.kinds.length]));
    case 'crit': return kill(p, DEEP, { crit: 4 });
    case 'dodge': return kill(p, DEEP, { dodge: 3 });
    case 'far': return kill(p, DEEP, { dist: st.min + 1 });
    case 'near': return kill(p, DEEP, { dist: st.max });
    case 'ailing': return kill(p, DEEP, { ail: AIL_BIT[st.ail] });
    case 'buffed': return kill(p, DEEP, { buff: true });
    case 'back': return kill(p, DEEP, { back: true });
    case 'multi': return job2Multi(p, st.min);
    case 'mp': return job2Mana(p, 120, SWAMP_MOBS[Number(DEEP.slice(1))].x, SWAMP_MOBS[Number(DEEP.slice(1))].z);
    case 'cheer': return job2Cheer(p, DEEP);
    case 'sung': return job2Sung(p, DEEP);
    case 'heal': return job2Heal(p, 400, SWAMP_MOBS[Number(DEEP.slice(1))].x, SWAMP_MOBS[Number(DEEP.slice(1))].z, true);
    case 'kinds': return kill(p, idFor(st.kinds[0]));
    default: throw new Error(`모르는 세는 법 ${st.by}`);
  }
};
const fill = (p, st) => { for (let t = 0; t < 20000; t++) { const done = once(p, st, t); if (done) return done; } throw new Error(`안 끝남: ${st.what} (${p.jn} / ${st.n})`); };
for (const [id, q] of Object.entries(LV40_QUESTS)) {
  const name = SKILLS[id].name, p = fresh(id), xp0 = p.xp;
  // 안 받았으면 단계가 없다
  assert.equal(job2Step({ ...p, tq: '' }), null, `${name}: 훈련소에서 받아야`);
  assert.equal(job2Step(p), q.steps[0]);
  // 1 찾아가기
  assert.equal(job2Cat(p), q.cat);
  assert.equal(kill(p, DEEP), 0, `${name}: 1단계는 사냥으로 안 넘어감`);
  assert.equal(job2Talk(p), 1);
  assert.equal(p.js, 2);
  assert.equal(job2Cat(p), null);
  // 2 패시브다운 솜씨: 얕은 곳 몬스터는 안 세고, 마치면 패시브를 배운다
  const jn0 = p.jn;
  kill(p, SHALLOW, { taken: 500, top: 500, crowd: 9, ail: 15, buff: true, back: true, crit: 9, dodge: 9, dist: 30 });
  job2Hit(p, SHALLOW, 99999); job2Cheer(p, SHALLOW); job2Sung(p, SHALLOW);
  assert.equal(p.jn, jn0, `${name}: 얕은 곳 몬스터는 안 셈`);
  assert.equal(fill(p, q.steps[1]), 2);
  assert.ok(p.sk.split(',').includes(q.passive) && !p.sk.split(',').includes(id), `${name}: 2단계 끝에 패시브만`);
  assert.equal(p.xp - xp0, 1500);
  // 3 액티브의 씨앗
  assert.equal(fill(p, q.steps[2]), 3);
  // 4 필드보스: 다른 보스는 안 세고, 싸우다 쓰러졌으면 안 세고, 용병이 끝내도(killer 아님) 함께 싸웠으면 센다
  const other = q.steps[3].mon === 'dukkeobi' ? 'manyeon' : 'dukkeobi';
  assert.equal(kill(p, bossId(other)), 0, `${name}: 다른 보스`);
  job2Died(p, 1500);
  assert.equal(kill(p, bossId(q.steps[3].mon), { t0: 1000, now: 2000 }), 0, `${name}: 싸우다 쓰러짐`);
  assert.equal(kill(p, bossId(q.steps[3].mon), { t0: 3000, now: 4000, killer: false, mine: true }), 4, `${name}: 용병이 끝내도 셈`);
  // 5 보여 주기: 말을 걸면 액티브를 배우고, 그 스킬을 써야 끝난다
  assert.equal(job2Cat(p), q.cat);
  assert.equal(job2Show(p, id), 0, `${name}: 말을 걸기 전에는 써도 안 넘어감`);
  assert.equal(job2Talk(p), 0);
  assert.ok(p.sk.split(',').includes(id) && p.jn === 1, `${name}: 말을 걸면 액티브를 배움`);
  assert.equal(job2Cat(p), null);
  assert.equal(job2Show(p, q.passive), 0, `${name}: 다른 스킬`);
  assert.equal(job2Show(p, id), 5);
  assert.deepEqual([p.js, p.jn, p.qd], [0, 0, id]);
  assert.equal(p.xp - xp0, xpNeed(40), `${name}: 경험치 합계`);
  assert.equal(job2Step(p), null, `${name}: 끝나면 단계 없음`);
  assert.ok(!trainQuests({ lv: levelOf(p.xp).lv, job: p.job, j2: p.j2, sk: p.sk.split(','), qd: doneList(p.qd) }).includes(id));
  // 이미 스킬을 아는 학생도 끝까지 하면 경험치를 받고, 스킬은 한 번만 적힌다
  const k = fresh(id, { sk: [job2Active(p.j2), id, q.passive].join(',') }), kx = k.xp;
  while (job2Step(k)) assert.ok(job2Next(k) > 0);
  assert.equal(k.xp - kx, xpNeed(40));
  assert.deepEqual(k.sk.split(',').sort(), [job2Active(p.j2), id, q.passive].sort());
  assert.equal(k.qd, id);
}
// 사막 어귀 몬스터도 센다 · 이어서 잡기는 끊기면 처음부터 · 종류마다 per 까지만
{
  const p = fresh('quickLoad', { js: 2 });
  assert.equal(kill(p, SAND, { crit: 5 }), 0);
  assert.equal(p.jn, 5, '사막여우의 치명타도 셈');
  const c = fresh('multiShot', { js: 2 });
  kill(c, DEEP, { now: 1000 }); kill(c, DEEP, { now: 5000 });
  assert.equal(c.jn, 2);
  kill(c, DEEP, { now: 5000 + 9000 });
  assert.equal(c.jn, 1, '8초를 넘기면 처음부터');
  const v = fresh('multiShot', { js: 3 });
  for (let i = 0; i < 25; i++) kill(v, DEEP);
  assert.equal(v.jn, 10, '한 종류는 10마리까지만');
}
// 한 대로 크게: 모자라면 안 세고, 필드보스는 안 센다 · 쌍검이 아닌 무기로 맞힌 것은 안 센다
{
  const g = fresh('greatCrash', { js: 3 }), m = SWAMP_MOBS[Number(DEEP.slice(1))], hp = monsterStats(m.kind, m.lv).hp;
  job2Hit(g, DEEP, hp * 0.39); job2Hit(g, bossId('dukkeobi'), 99999);
  assert.equal(g.jn, 0);
  job2Hit(g, DEEP, hp * 0.4);
  assert.equal(g.jn, 1);
  const d = fresh('swiftness', { js: 2, t: TOOLS.indexOf('woodSword') });
  job2Hit(d, DEEP, 10);
  assert.equal(d.jn, 0, '쌍검을 들어야 셈');
}
// 직업을 바꾸면 하던 단계는 처음부터, 끝낸 것은 남는다 · 시험 서버 '모두 깨기'는 Lv 40 퀘스트까지
{
  const p = fresh('taunt', { js: 3, jn: 7, qd: 'swiftness', c: 999999 });
  assert.ok(!changeJob(p, 'dual').why);
  assert.deepEqual([p.js, p.jn, p.jv, p.qd], [0, 0, '', 'swiftness']);
  const t = { xp: xpAt(30), job: 'warrior', own: 'woodSword', sk: '', qk: 0, pk: 0, aq: 0, tut: 0, mq: 0, mt: 0, j2: '', jq: '', js: 0, jn: 0, jv: '', qd: '' };
  const done = questClearAll(t, () => {}, 'warrior');
  assert.equal(done[0], 'Lv 40', '모자라면 Lv 40 까지 올린다');
  const fid = job2Final(t.j2);
  assert.ok(t.qd === fid && t.sk.split(',').includes(fid) && t.sk.split(',').includes(LV40_QUESTS[fid].passive), 'Lv 40 스킬 둘과 끝냄 표시');
}
console.log(`Lv 40 스킬 퀘스트: ok (${Object.keys(LV40_QUESTS).length}갈래 · 세는 법 ${BYS.size}가지)`);
