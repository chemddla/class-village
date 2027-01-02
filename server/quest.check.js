// 강타 스킬 퀘스트 검사: node server/quest.check.js
import assert from 'node:assert/strict';
import { questKill, questHit, questSlots, questStrike, questRun, questMana, questDie, checkQuest, questClearAll, tutTo, mainTo, mainTold, setupShop, learnAll } from './shop.js';
import { levelOf, SKILL_QUESTS, STRIKE_QK, strikeStep, trainQuests as openQuests, skillQuestXp as questXp, PASSIVE_QUESTS, TUT_STEPS, TUT_REWARDS, MAIN_QUEST, MAIN_ALL, DESERT_CH, MOUNT_CH, MAIN_STEPS, mainFirst, skillOf, MQ_VER, MQ_INSERTS, mqMigrate, mainTalk, mainTalked, mainXp, toCm } from '../shared/world.js';
import { cannotMake, RECIPE_BY_ID } from '../shared/shop.js';
import { DESERT_READY, MOUNT_READY } from '../shared/dungeon.js';

const xpAt = (lv) => { let x = 0; while (levelOf(x).lv < lv) x += 10; return x; };
const q = SKILL_QUESTS.strike;
const p = { xp: xpAt(4), job: '', own: '', sk: '', qk: 0 };
p.own = 'club';
questHit(p, 'club');
assert.equal(p.qk, 0, 'Lv4 에는 퀘스트가 아직 안 열림');
p.xp = xpAt(5);
for (const t of ['none', 'axe', 'woodSword', undefined]) questHit(p, t);
questKill(p, 'haak', 5);
assert.equal(p.qk, 0, '몽둥이로 맞힌 것만 셈 (쓰러뜨린 수는 안 셈)');
assert.equal(q.n, 50);
for (let i = 0; i < q.n - 1; i++) questHit(p, 'club');
assert.deepEqual([p.qk, p.sk], [q.n - 1, ''], '한 번 모자람');
for (let i = 0; i < 4; i++) questHit(p, 'club');
assert.deepEqual([p.qk, p.sk], [STRIKE_QK.slot, 'strike'], '50번째에 바로 배우고 더 세지 않음');
// 배운 뒤: 단축키에 넣기 → 한 번 쓰기까지 해야 끝난다 (경험치는 그때 한 번)
{
  const xp = p.xp, on = () => openQuests({ lv: 5, sk: ['strike'], qk: p.qk }).includes('strike');
  assert.equal(xp, xpAt(5), '배울 때는 아직 경험치가 없음');
  questStrike(p);
  assert.equal(p.qk, STRIKE_QK.slot, '단축키에 넣기 전에는 써도 안 넘어감');
  questSlots(p, [null, 'whirl', null]);
  assert.equal(p.qk, STRIKE_QK.slot, '다른 스킬을 넣으면 안 넘어감');
  assert.ok(on(), '남은 단계가 있으면 하는 중');
  questSlots(p, [null, null, 'strike']);
  assert.equal(p.qk, STRIKE_QK.use);
  assert.ok(on());
  questStrike(p); questStrike(p); questSlots(p, ['strike']);
  assert.deepEqual([p.qk, p.xp - xp], [STRIKE_QK.done, questXp('strike')], '써 보면 끝나고 경험치는 한 번만');
  assert.ok(!on());
  const old = { xp: xpAt(8), sk: 'strike', qk: 20, job: '', own: 'club' };
  questSlots(old, ['strike']); questStrike(old); checkQuest(old);
  assert.deepEqual([old.qk, old.xp, strikeStep(old.qk, ['strike'])], [20, xpAt(8), 0], '단계가 생기기 전에 배운 학생은 이미 마친 것');
  const fresh = { xp: xpAt(8), sk: '', qk: 3, job: '', own: 'club' };
  questSlots(fresh, ['strike']); questStrike(fresh);
  assert.equal(fresh.qk, 3, '배우기 전에는 넣거나 써도 그대로');
}
// 직업 패시브 퀘스트: 전직하고 Lv 15에 열리고, 직업마다 효과에 맞는 것을 쌓는다 (강타는 전직하면 안 셈)
const w = { xp: xpAt(14), job: 'warrior', own: 'woodSword', sk: '', qk: 0, pk: 0 };
questKill(w, 'haak', 15, { taken: 100 });
assert.equal(w.pk, 0, 'Lv14 에는 아직 안 열림');
w.xp = xpAt(15);
questKill(w, 'haak', 12, { taken: 100 });
assert.equal(w.pk, 0, '레벨이 안 맞는 몬스터는 안 셈');
questKill(w, 'haak', 15, { dealt: 500, crit: 3 });
assert.equal(w.pk, 0, '전사는 받은 피해만 셈');
questRun(w, 100);
assert.equal(w.pk, 0, '전사는 달린 거리를 안 셈');
questKill(w, 'haak', 15, { taken: PASSIVE_QUESTS.ironSkin.n - 1 });
assert.equal(w.sk, '', '아직 하나 모자람');
questKill(w, 'banjjok', 18, { taken: 50 });
assert.equal(w.sk, 'ironSkin');
assert.equal(w.pk, 0, '배우면 다음 패시브를 위해 0부터');
// Lv 25 패시브 (전사 거인의 심장): 쓰러지지 않고 Lv 17~25 몬스터를 연달아. 쓰러지면 처음부터
questKill(w, 'kkakkak', 18);
assert.equal(w.pk, 0, 'Lv 25 전에는 안 열림');
w.xp = xpAt(25);
questKill(w, 'kkakkak', 16);
assert.equal(w.pk, 0, 'Lv 16 몬스터는 안 셈');
for (let i = 0; i < 5; i++) questKill(w, 'kkakkak', 18, { taken: 999 });
assert.equal(w.pk, 5, '한 마리에 하나');
questDie(w);
assert.equal(w.pk, 0, '쓰러지면 처음부터');
for (let i = 0; i < PASSIVE_QUESTS.giantHeart.n; i++) questKill(w, 'chul', 20);
assert.equal(w.sk, 'ironSkin,giantHeart');
assert.equal(w.qk, 0, '쓰러뜨린 수는 강타 퀘스트에 안 셈');
// 전직한 뒤에도 강타 퀘스트를 깰 수 있다: 몽둥이로 때려야 센다 (강타는 몽둥이로만)
const wq = { xp: xpAt(10), job: 'warrior', own: 'woodSword,club', sk: '', qk: 0, pk: 0 };
for (let i = 0; i < q.n; i++) questHit(wq, 'woodSword');
assert.equal(wq.qk, 0, '목검으로 때린 것은 안 셈');
for (let i = 0; i < q.n; i++) questHit(wq, 'club');
assert.equal(wq.sk, 'strike', '전직해도 몽둥이로 때리면 강타를 배움');
assert.deepEqual(Object.keys(skillOf('strike', 'archer').weapons), ['club'], '강타는 전직해도 몽둥이로만');
// 직업 강타: Lv 10 에 전직하면 저절로 배운다 (퀘스트 없음)
{
  const { JOB_STRIKE, knowsSkill, SKILLS: S } = await import('../shared/world.js');
  assert.deepEqual(Object.values(JOB_STRIKE).map((k) => S[k].name), ['강베기', '관통 화살', '명상', '올려베기', '힐']);
  assert.equal(SKILL_QUESTS.slash, undefined);
  assert.ok(knowsSkill('slash', [], 'warrior', 10));
  assert.ok(!knowsSkill('slash', [], 'archer', 10), '다른 직업 강타는 모름');
  assert.ok(!knowsSkill('meditate', [], '', 10), '전직 전에는 모름');
  assert.deepEqual(Object.keys(S.pierceShot.weapons), ['bow']);
}
const a = { xp: xpAt(15), job: 'archer', sk: '', pk: 0 };
questKill(a, 'haak', 16, { dealt: 900, taken: 300, crit: 4 });
assert.equal(a.pk, 4, '궁수는 치명타 횟수');
const g = { xp: xpAt(15), job: 'mage', sk: '', pk: 0 };
questKill(g, 'haak', 16, { dealt: 412.7, crit: 4 });
assert.equal(g.pk, 412, '마법사는 준 피해');
const t = { xp: xpAt(15), job: 'thief', sk: '', pk: 0 };
questKill(t, 'haak', 16, { dealt: 900, crit: 4 });
assert.equal(t.pk, 0, '도적은 사냥으로는 안 셈');
for (let i = 0; i < 10; i++) questRun(t, 0.35);
assert.equal(t.pk, 3, '조금씩 움직인 거리도 모아서 셈');
questRun(t, PASSIVE_QUESTS.windStep.n);
assert.equal(t.sk, 'windStep');
// Lv 25 패시브: 앞 패시브를 배워야 열림 · 궁수 치명타 피해 · 마법사 쓴 마나 · 도적 피한 횟수
const a2 = { xp: xpAt(25), job: 'archer', sk: '', pk: 0 };
questKill(a2, 'kkakkak', 18, { crit: 5, critDmg: 500 });
assert.equal(a2.pk, 5, 'Lv 25여도 매의 눈부터');
a2.sk = 'hawkEye'; a2.pk = 0;
questKill(a2, 'kkakkak', 18, { crit: 5, critDmg: 512.4, dealt: 2000 });
assert.equal(a2.pk, 512, '급소 저격은 치명타 피해');
const g2 = { xp: xpAt(25), job: 'mage', sk: 'manaSurge', pk: 0 };
questKill(g2, 'kkakkak', 18, { dealt: 900 });
assert.equal(g2.pk, 0, '마나의 샘은 사냥으로는 안 셈');
questMana(g2, 30); questMana(g2, 30);
assert.equal(g2.pk, 60, '쓴 마나');
questMana(g2, PASSIVE_QUESTS.manaWell.n);
assert.equal(g2.sk, 'manaSurge,manaWell');
questMana(g2, 30);
assert.equal(g2.pk, 0, '다 배우면 더 안 셈');
const t2 = { xp: xpAt(25), job: 'thief', sk: 'windStep', pk: 0 };
questRun(t2, 100);
assert.equal(t2.pk, 0, '그림자 몸놀림은 달리기로는 안 셈');
questKill(t2, 'haak', 19, { dodge: 3, dealt: 300 });
assert.equal(t2.pk, 3, '피한 횟수');
const t3 = { xp: xpAt(25), job: 'thief', sk: '', qk: 0, pk: 0, tut: TUT_STEPS };
questClearAll(t3, () => {});
assert.match(t3.sk, /^strike,windStep,shadowStep,gale,(haste,inertia,hack|starStorm,starMastery,clone|execute,temper,insight)$/, '/quest 는 열린 패시브를 차례대로 모두 + Lv 20 액티브 + Lv 35 2차 액티브 + Lv 40 스킬 둘');
const m = { xp: xpAt(15), job: '', own: 'club', sk: 'strike', qk: 20, pk: 0 };
questKill(m, 'haak', 15, { taken: 100 });
assert.equal(m.pk, 0, '모험가는 패시브 퀘스트가 없음');
// 전직 뒤: 몽둥이는 누구나 만들고, 다른 직업 무기는 못 만듦
const c = { bag: new Map(), own: [], lv: 10, job: 'archer', smith: 5 };
assert.doesNotMatch(cannotMake(RECIPE_BY_ID.club, c), /전직/);
assert.match(cannotMake(RECIPE_BY_ID.staff, c), /다른 직업/);
assert.match(cannotMake(RECIPE_BY_ID.staff, { ...c, job: '', lv: 9 }), /Lv 10/);
// 테스트 서버 /quest: 레벨이 모자라면 Lv 40 으로 올려서 퀘스트를 모두 깬다 (튜토리얼 · 강타 · 전직 · 패시브 둘 · 2차 전직 · Lv 35 스킬 · Lv 40 스킬 둘)
const become = (x) => (job) => { x.job = job; x.pk = 0; }; // 배운 강타는 직업 강타로 남는다
const qa = { xp: xpAt(5), job: '', own: '', sk: '', qk: 0, pk: 0, tut: 3 };
assert.deepEqual(questClearAll(qa, become(qa), 'warrior').slice(0, 7), ['Lv 40', '튜토리얼', '강타 스킬', '전직', '강철 피부 스킬', '거인의 심장 스킬', '회전베기 스킬'], 'Lv5: 레벨을 올려 모두');
assert.equal(qa.tut, TUT_STEPS, '튜토리얼 끝까지');
assert.match(qa.sk, /^strike,ironSkin,giantHeart,whirl,(knightStance,steelArmor,taunt|twinFlurry,flow,swiftness|greatSpin,tenacity,greatCrash)$/);
assert.deepEqual(questClearAll(qa, become(qa), 'warrior'), [], '다시 하면 깰 것이 없음');
const qb = { xp: xpAt(30), job: '', own: '', sk: '', qk: 0, pk: 0, tut: TUT_STEPS };
{ // 2차 직업은 고를 수 있는 것 중 아무거나 (궁수: 궁사·석궁수)
  const got = questClearAll(qb, become(qb), 'archer');
  assert.deepEqual(got.slice(0, 6), ['Lv 40', '강타 스킬', '전직', '매의 눈 스킬', '급소 저격 스킬', '연사 스킬'], '모험가: 강타 → 전직 → 패시브 → 액티브 → 2차 전직 → Lv 35 스킬 → Lv 40 스킬 둘');
  assert.ok(['궁사 2차 전직', '석궁수 2차 전직', '사냥꾼 2차 전직'].includes(got[6]) && got.length === 10 && got[7].endsWith(' 스킬') && got[8].includes(' · ') && got[9].startsWith('메인 퀘스트'), got.join(','));
}
assert.ok(levelOf(qb.xp).lv >= 30, '레벨이 넉넉하면 내리지 않음 (2차 전직 단계 경험치로 오를 수는 있음)');
assert.equal(qb.job, 'archer');
const qc = { xp: xpAt(12), job: 'thief', own: '', sk: '', qk: 0, pk: 0, tut: TUT_STEPS };
assert.deepEqual(questClearAll(qc, become(qc)).slice(0, 5), ['Lv 40', '강타 스킬', '바람 걸음 스킬', '그림자 몸놀림 스킬', '질풍베기 스킬'], '전직한 도적: 강타 → 패시브 둘 → 질풍베기 (올려베기는 전직하면 저절로)');
// 테스트 서버 전직 명령(/warrior · /knight …): 레벨과 상관없이 그 직업 스킬을 모두 배운다
{
  const { knowsSkill, SKILLS: S, JOB2: J2 } = await import('../shared/world.js');
  for (const [job, j2] of [...['warrior', 'archer', 'mage', 'thief', 'healer'].map((j) => [j, '']), ...Object.keys(J2).map((k) => [J2[k].base, k])]) {
    const x = { xp: 0, job, j2, own: '', sk: '', qk: 3, pk: 5, js: 1, jn: 4 };
    learnAll(x);
    const sk = x.sk.split(',');
    for (const k of Object.keys(S)) {
      const mine = (!S[k].job || S[k].job === job) && (!S[k].j2 || S[k].j2 === j2) && !S[k].later;
      assert.equal(sk.includes(k), mine, `${job}/${j2}: ${k}`);
      if (mine) assert.ok(knowsSkill(k, sk, job, 1, j2), `${k} 를 쓸 수 있음`);
    }
    assert.deepEqual([x.qk, x.pk, x.xp], [STRIKE_QK.done, 0, 0], '강타 퀘스트는 끝, 경험치는 없음');
    assert.deepEqual(learnAll(x), [], '다시 하면 배울 것이 없음');
    assert.equal(new Set(x.sk.split(',')).size, sk.length, '겹치지 않음');
  }
}
// Lv 20 직업 액티브 스킬 퀘스트 (2단계): 저절로 배우지 않고, 1단계 Lv 16~22 몬스터 → 2단계 필드보스
{
  const { ACTIVE_QUEST, FIELD_BOSS, knowsSkill } = await import('../shared/world.js');
  const [s1] = ACTIVE_QUEST.steps;
  assert.ok(!knowsSkill('whirl', [], 'warrior', 25), 'Lv 20 액티브는 더는 저절로 배우지 않음');
  assert.ok(knowsSkill('whirl', ['whirl'], 'warrior', 25));
  const w = { xp: xpAt(19), job: 'warrior', sk: 'strike', qk: 20, pk: 0, aq: 0 };
  questKill(w, 'haak', 18);
  assert.equal(w.aq, 0, 'Lv 19 에는 아직 안 열림');
  w.xp = xpAt(20);
  questKill(w, 'haak', 10);
  assert.equal(w.aq, 0, '레벨이 안 맞는 몬스터는 안 셈');
  questKill(w, FIELD_BOSS.kind, FIELD_BOSS.lv);
  assert.equal(w.aq, 1, '1단계에는 필드보스도 한 마리로 셈');
  assert.ok(!w.sk.includes('whirl'), '1단계 중에는 보스를 잡아도 못 배움');
  for (let i = 0; i < s1.n + 5; i++) questKill(w, 'haak', 18);
  assert.equal(w.aq, s1.n, '1단계는 n 에서 멈춤');
  assert.ok(!w.sk.includes('whirl'));
  questKill(w, 'haak', 18);
  assert.ok(!w.sk.includes('whirl'), '2단계는 보통 몬스터로는 안 됨');
  questKill(w, FIELD_BOSS.kind, FIELD_BOSS.lv);
  assert.ok(w.sk.split(',').includes('whirl'), '2단계 필드보스를 잡으면 배움');
  const a0 = { xp: xpAt(20), job: '', sk: '', qk: 0, pk: 0, aq: 0 };
  questKill(a0, 'haak', 18);
  assert.equal(a0.aq, 0, '모험가는 직업 스킬 퀘스트가 없음');
}
// 튜토리얼 (2026-12-13 개편): 기초 조작만, 모두 Lv1 에 끝까지 갈 수 있다
const tz = { xp: 0, tut: 0, job: '', sk: '', qk: 0, pk: 0 };
tutTo(tz, TUT_STEPS);
assert.equal(tz.tut, TUT_STEPS, 'Lv1 에서 튜토리얼 끝까지');
assert.ok(TUT_REWARDS.every(([, lv]) => lv === 1));
assert.ok(levelOf(tz.xp).lv <= 3, '튜토리얼 경험치만으로는 Lv3 을 넘지 않음');
// 메인 퀘스트: 장마다 열리는 레벨이 있고, Lv10 장은 전직 · Lv30 장은 2차 전직을 마쳐야 열린다
{
  assert.ok(MAIN_ALL.every((c, k) => !k || c.lv >= MAIN_ALL[k - 1].lv), '장 레벨은 차례대로 높아짐');
  assert.equal(MAIN_QUEST.length, !DESERT_READY ? DESERT_CH : MOUNT_READY ? MAIN_ALL.length : MOUNT_CH, '사막이 닫혀 있으면 14장부터, 설산이 닫혀 있으면 17장부터는 안 나온다');
  const ch10 = MAIN_QUEST.findIndex((c) => c.lv === 10);
  const ch30 = MAIN_QUEST.findIndex((c) => c.lv === 30);
  assert.equal(MAIN_QUEST[ch10].need, 'job');
  assert.equal(MAIN_QUEST[ch30].need, 'j2');
  const m = { xp: xpAt(1), job: '', j2: '', mq: 0, mt: 0 };
  const go = (p, n) => { const was = p.mq; while (mainTo(p, n) || (p.mq < n && mainTold(p))); return p.mq > was; }; // 고양이와 이야기도 하면서 n 단계까지
  assert.ok(!go(m, MAIN_STEPS.length), 'Lv1 에는 1장도 아직 안 열림');
  m.xp = xpAt(9);
  go(m, MAIN_STEPS.length);
  assert.equal(m.mq, mainFirst(ch10), 'Lv9 에서 4장 앞까지 (장 경험치로 레벨이 올라도 전직 없이는 멈춤)');
  m.xp = Math.max(m.xp, xpAt(12));
  go(m, MAIN_STEPS.length);
  assert.equal(m.mq, mainFirst(ch10), 'Lv10 이 넘어도 전직 전에는 4장이 안 열림');
  m.job = 'warrior';
  go(m, mainFirst(ch10) + 1);
  assert.equal(m.mq, mainFirst(ch10) + 1, '전직하면 4장이 열림 (화면이 보낸 데까지만)');
  m.xp = Math.max(m.xp, xpAt(35));
  go(m, MAIN_STEPS.length);
  assert.equal(m.mq, mainFirst(ch30), 'Lv35 여도 2차 전직 전에는 11장 앞에서 멈춤');
  m.j2 = 'knight';
  go(m, MAIN_STEPS.length);
  assert.equal(MAIN_STEPS[m.mq].lv, 40, '2차 전직하면 Lv35 장까지, Lv40 장 앞에서 멈춤');
  const before = m.xp;
  assert.ok(!go(m, m.mq), '같은 단계는 두 번 못 받음');
  assert.equal(m.xp, before);
  // 장 경험치는 다음 장 레벨까지 사냥 없이 닿을 만큼 크지 않음 (장 사이에 사냥이 든다)
  let x = 0;
  for (const [k, c] of MAIN_ALL.entries()) {
    x = Math.max(x, xpAt(c.lv)) + c.xp.reduce((a, b) => a + b, 0);
    const nx = MAIN_ALL[k + 1];
    if (nx) assert.ok(levelOf(x).lv < nx.lv, `${k + 1}장 경험치만으로 ${k + 2}장(Lv ${nx.lv})에 닿으면 안 됨`);
  }
  // 퀘스트로만 레벨이 오르지 않게: 한 장의 경험치는 다음 장까지 드는 경험치의 30% (사냥 경험치가 줄어든 9장부터는 40%) 를 넘지 않는다 (나머지는 사냥·생활·일일 퀘스트)
  const cum = (L) => { let t = 0; while (levelOf(t).lv < L) t += 10; return t; };
  // 13장만 다르다: 마지막 장일 때 정한 몫이 14장(Lv42)까지의 74% 다. 이미 받은 학생이 있어 줄이지 않았고, 사막은 열리자마자 가 볼 만해 사이가 짧아도 된다
  for (const [k, c] of MAIN_ALL.entries()) {
    const nx = MAIN_ALL[k + 1];
    if (!nx) continue;
    const share = c.xp.reduce((a, b) => a + b, 0) / (cum(nx.lv) - cum(c.lv));
    // 16장도 같다: 마지막 장일 때 정한 몫이 17장(Lv52)까지의 89% 다 (설산은 사막 던전 둘을 깨면 바로 가 볼 만하다)
    assert.ok(share <= (k === DESERT_CH - 1 ? 0.75 : k === MOUNT_CH - 1 ? 0.9 : c.lv >= 22 ? 0.4 : 0.3), `${k + 1}장 경험치가 다음 장까지의 ${Math.round(share * 100)}%`);
  }
  console.log(`메인 퀘스트 ${MAIN_QUEST.length}장 ${MAIN_STEPS.length}단계`);
}
// 고양이에게 받아야 넘어가고, 장의 마지막 단계 경험치는 알릴 때 받는다 (합계는 그대로 · 두 번 못 받음)
{
  const { CATS } = await import('../shared/cats.js');
  assert.ok(MAIN_ALL.every((c) => CATS.some((k) => k.coat === c.cat)), '부탁하는 고양이가 모두 있음');
  // 이야기 (client/src/talks.js): 장·단계 수가 같고, 고양이 말은 40자 안
  const { QUEST_TALKS } = await import('../client/src/talks.js');
  assert.deepEqual(QUEST_TALKS.map((t) => t.steps.length), MAIN_ALL.map((c) => c.xp.length), '단계 수만큼 (할 말이 없으면 빈 줄)');
  for (const t of QUEST_TALKS) for (const l of [t.take, t.wait, t.done]) assert.ok(l.length && l.every((s) => s.length <= 40), l.join(' / '));
  const end = mainFirst(1);
  const p = { xp: xpAt(1), job: '', j2: '', sk: '', qk: 0, mq: 0, mt: 0, tut: TUT_STEPS };
  assert.equal(mainTold(p), '', '레벨이 모자라면 못 받음');
  p.xp = xpAt(3);
  assert.ok(!mainTo(p, end), '안 받으면 단계가 안 넘어감');
  const xp0 = p.xp;
  // 서버 메시지: 그 고양이 가까이에서만 · 화면이 아는 이야기 수가 맞을 때만
  const on = {};
  const pos = CATS.map(() => null);
  const client = { sessionId: 'a', send() {} };
  setupShop({ onMessage: (k, f) => { on[k] = f; }, state: { players: new Map([['a', p]]) }, cats: { pos } });
  p.x = p.z = 0;
  on.questTalk(client, 0);
  assert.equal(p.mt, 0, '고양이 자리를 모르면 못 받음');
  const at = CATS.findIndex((c) => c.coat === MAIN_QUEST[0].cat);
  pos[at] = { x: 9, z: 0 };
  on.questTalk(client, 0);
  assert.equal(p.mt, 0, '멀면 못 받음');
  p.x = toCm(7);
  for (const bad of [1, '0', null, undefined, 0.5, -1]) on.questTalk(client, bad);
  assert.equal(p.mt, 0, '이상한 값은 안 받음');
  on.questTalk(client, 0);
  assert.equal(p.mt, 1);
  on.questTalk(client, 1);
  assert.equal(p.mt, 1, '다 하기 전에는 못 알림');
  mainTo(p, MAIN_STEPS.length);
  assert.equal(p.mq, end, '받은 장까지만');
  assert.equal(p.xp - xp0, mainXp(0, end) - MAIN_STEPS[end - 1].xp, '마지막 단계 몫은 아직');
  on.questTalk(client, 1);
  on.questTalk(client, 1);
  assert.equal(p.mt, 2);
  assert.equal(p.xp - xp0, mainXp(0, end), '알리면 합계가 같고 한 번만');
  // 끝까지 가도 합계는 그대로
  const top = MAIN_QUEST.at(-1).lv;
  const all = { xp: xpAt(top), job: 'warrior', j2: 'knight', mq: 0, mt: 0 };
  const x0 = all.xp;
  while (mainTo(all, MAIN_STEPS.length) || mainTold(all));
  assert.deepEqual([all.mq, all.mt, all.xp - x0], [MAIN_STEPS.length, MAIN_QUEST.length * 2, mainXp(0, MAIN_STEPS.length)]);
  assert.equal(mainTalk(all.mq, all.mt, top, 'warrior', 'knight').say, '');
  // mt 가 없던 저장
  assert.deepEqual([0, 1, end, end + 1, MAIN_STEPS.length, 200].map(mainTalked), [0, 1, 2, 3, MAIN_QUEST.length * 2, MAIN_QUEST.length * 2]);
  // 알린 장에 나중에 끼워 넣은 단계: 그 단계부터 하고, 경험치는 바로 다 받는다
  const old = { xp: xpAt(5), job: '', j2: '', mq: end - 1, mt: 2 };
  const y0 = old.xp;
  assert.deepEqual(mainTalk(old.mq, old.mt, 5, '', ''), { ch: 0, say: 'do' });
  mainTo(old, MAIN_STEPS.length);
  assert.deepEqual([old.mq, old.xp - y0], [end, MAIN_STEPS[end - 1].xp]);
}
// 말을 걸어야 넘어가는 단계 (questMeet): 그 고양이 곁에서만, 심부름이면 물건을 건네고, 화면이 'mq' 로 건너뛰지 못한다
{
  const { CATS } = await import('../shared/cats.js');
  const { itemName } = await import('../shared/shop.js');
  const { QUEST_TALKS } = await import('../client/src/talks.js');
  const kinds = { talk: 0, give: 0, find: 0, tell: 0 };
  for (const [k, c] of MAIN_ALL.entries()) {
    const T = QUEST_TALKS[k], name = (coat) => CATS.find((x) => x.coat === coat).name;
    assert.deepEqual(Object.keys(T.meet ?? {}), Object.keys(c.talk ?? {}), `${k + 1}장 대사가 단계마다 있음`);
    assert.ok(Object.keys(c.talk ?? {}).length, `${k + 1}장에도 고양이와 이야기하는 단계가 있다`);
    for (const [i, t] of Object.entries(c.talk)) {
      const M = T.meet[i], at = `${k + 1}장 ${Number(i) + 1}단계`;
      assert.ok(i < c.xp.length && CATS.some((x) => x.coat === t.cat), at);
      for (const l of [M.say, ...(M.lack ? [M.lack] : []), ...(M.miss ? [M.miss] : [])]) assert.ok(l.length && l.every((x) => x.length <= 40 && x.includes('냥')), `${at} ${l.join(' / ')}`);
      assert.ok(M.ask && !!M.lack === !!t.give && !!M.miss === !!t.find, `${at}: 심부름이면 lack · 찾기면 miss`);
      for (const [id, n] of Object.entries(t.give ?? {})) assert.ok(itemName(id) !== id && n >= 1 && n <= 5, `${at} ${id}`);
      if (t.find) assert.ok(![T.steps[i], ...M.miss].some((x) => x.includes(name(t.cat))), `${at}: 이름을 미리 말하지 않는다`);
      kinds[t.give ? 'give' : t.find ? 'find' : t.tell ? 'tell' : 'talk']++;
    }
  }
  console.log(`말 걸기 ${kinds.talk} · 심부름 ${kinds.give} · 고양이 찾기 ${kinds.find} · 보고 ${kinds.tell}`);
  const on = {}, pos = CATS.map(() => null), client = { sessionId: 'a', send() {} };
  const at = MAIN_STEPS.findIndex((s) => s.ch === 2 && s.talk?.give), give = MAIN_STEPS[at].talk.give, [id, n] = Object.entries(give)[0]; // 3장 페르에게 솜털
  const p = { xp: xpAt(7), job: '', j2: '', sk: '', qk: 0, mq: mainFirst(2), mt: 5, tut: TUT_STEPS, x: 0, z: 0, bag: new Map([[id, n - 1]]) };
  let saved = 0;
  setupShop({ onMessage: (k, f) => { on[k] = f; }, state: { players: new Map([['a', p]]) }, cats: { pos }, saveOf: () => { saved++; } });
  const put = (coat, x) => { pos[CATS.findIndex((c) => c.coat === coat)] = { x, z: 0 }; };
  on.mq(client, MAIN_STEPS.length);
  assert.equal(p.mq, mainFirst(2), '화면이 말 걸기 단계를 건너뛰지 못한다');
  put('persian', 0);
  on.questMeet(client, p.mq);
  assert.equal(p.mq, mainFirst(2), '다른 고양이 곁에서는 안 됨');
  put('gray', 9);
  on.questMeet(client, p.mq);
  assert.equal(p.mq, mainFirst(2), '멀면 안 됨');
  put('gray', 1);
  const xp = p.xp;
  p.mt = 4; on.questMeet(client, p.mq);
  assert.equal(p.mq, mainFirst(2), '안 받은 장이면 안 됨');
  p.mt = 5;
  for (const bad of [null, '15', p.mq + 1, -1, 0.5]) on.questMeet(client, bad);
  assert.equal(p.mq, mainFirst(2), '이상한 값은 안 받음');
  on.questMeet(client, p.mq); on.questMeet(client, mainFirst(2));
  assert.deepEqual([p.mq, p.xp - xp], [mainFirst(2) + 1, MAIN_STEPS[mainFirst(2)].xp], '한 번만 넘어가고 경험치도 한 번');
  // 사냥 단계 (questKill): 그 몬스터만 종류마다 센다 · 화면이 건너뛰지 못한다 · 넘어가면 센 수를 비운다
  const hunt = MAIN_STEPS[p.mq].hunt, at2 = p.mq, x2 = p.xp;
  on.mq(client, MAIN_STEPS.length);
  assert.equal(p.mq, at2, '화면이 사냥 단계를 건너뛰지 못한다');
  questKill(p, 'jjaek', 1);
  assert.equal(p.mk ?? '', '', '다른 몬스터는 안 센다');
  p.mt = 4; questKill(p, 'mongdang', 5); p.mt = 5;
  assert.equal(p.mk ?? '', '', '안 받은 장이면 안 센다');
  for (let i = 0; i < 9; i++) questKill(p, 'mongdang', 5);
  assert.deepEqual([p.mq, p.mk], [at2, `mongdang:${hunt.mongdang}`], '한 종류만 많이 잡아서는 안 넘어간다');
  for (let i = 0; i < hunt.banjjok; i++) questKill(p, 'banjjok', 5);
  assert.deepEqual([p.mq, p.mk, p.xp - x2], [at2 + 1, '', MAIN_STEPS[at2].xp], '종류마다 다 잡으면 넘어가고 경험치는 한 번');
  on.mq(client, MAIN_STEPS.length);
  assert.deepEqual([p.mq, MAIN_STEPS[p.mq].talk], [at2 + 2, { cat: 'abyssinian', tell: 1 }], '던전은 화면이 알려 넘어가고 보고 앞에서 멈춘다');
  put('abyssinian', 1); on.questMeet(client, p.mq);
  assert.equal(p.mq, at, '보고하면 다음 부탁으로');
  on.questMeet(client, at);
  assert.deepEqual([p.mq, p.bag.get(id)], [at, n - 1], '모자라면 안 넘어가고 물건도 그대로');
  p.bag.set(id, n + 2);
  on.questMeet(client, at); on.questMeet(client, at);
  assert.deepEqual([p.mq, p.bag.get(id), saved], [at + 1, 2, 1], '건넨 만큼만 한 번 빠지고 바로 저장');
  // 장의 마지막이 사냥이어도 (5장) 마지막 몫은 알릴 때 받는다
  const e = { ...p, xp: xpAt(12), job: 'warrior', mq: mainFirst(5) - 1, mt: 9 }, x0 = e.xp;
  for (const [kind, n] of Object.entries(MAIN_STEPS[e.mq]?.hunt ?? {})) for (let i = 0; i < n; i++) questKill(e, kind, 12);
  assert.deepEqual([e.mq, e.xp], [mainFirst(5), x0]);
  assert.equal(mainTold(e), 'done');
  assert.equal(e.xp - x0, MAIN_STEPS[mainFirst(5) - 1].xp);
}
// 사냥 단계: 사냥터에 사는 몬스터가 모두 한 번은 나오고, 그 장 레벨에 잡을 만하고, 던전·필드보스 뒤에는 장 끝이거나 고양이와 이야기한다
{
  const { MONSTERS, BOSS_KINDS, FIELD_MOBS, huntGot, huntText } = await import('../shared/world.js');
  const { FOREST_MOBS, FOREST_BOSSES } = await import('../shared/forest.js');
  const { SWAMP_MOBS, SWAMP_BOSSES } = await import('../shared/swamp.js');
  const { DESERT_MOBS, DESERT_BOSSES } = await import('../shared/desert.js');
  const { MOUNT_MOBS, MOUNT_BOSSES } = await import('../shared/mountain.js');
  const live = [...FIELD_MOBS, ...FOREST_MOBS, ...SWAMP_MOBS, ...DESERT_MOBS, ...MOUNT_MOBS], seen = new Set();
  let n = 0;
  for (const [k, c] of MAIN_ALL.entries()) for (const [i, h] of Object.entries(c.hunt ?? {})) {
    n++;
    assert.ok(i < c.xp.length && !c.talk?.[i], `${k + 1}장 ${Number(i) + 1}단계`);
    for (const [kind, m] of Object.entries(h)) {
      const spots = live.filter((x) => x.kind === kind);
      assert.ok(MONSTERS[kind] && !BOSS_KINDS.has(kind) && m >= 3 && m <= 8 && spots.length >= m, `${k + 1}장 ${kind}`);
      assert.ok(Math.min(...spots.map((x) => x.lv)) <= c.lv + 5, `${k + 1}장 ${kind} 이 너무 세지 않다`);
      seen.add(kind);
    }
  }
  assert.deepEqual([...new Set(live.map((x) => x.kind))].filter((x) => !seen.has(x)), [], '사냥터에 사는 몬스터는 모두 메인 퀘스트에서 한 번은 잡는다');
  assert.equal([...FOREST_BOSSES, ...SWAMP_BOSSES, ...DESERT_BOSSES, ...MOUNT_BOSSES].length, 10); // 필드보스를 더하면 shop.js 메인 퀘스트에도 넣는다
  assert.deepEqual(huntGot('mongdang:99,haak:3,banjjok:x,__proto__:1', { mongdang: 4, banjjok: 4 }), { mongdang: 4, banjjok: 0 });
  assert.equal(huntText({ mongdang: 4, banjjok: 0 }), 'mongdang:4');
  console.log(`사냥 단계 ${n} · 몬스터 ${seen.size}종`);
}
// 판 12·13 의 숫자는 그때 장 길이로 적혀 있다: 판 13 까지만 옮겨 보고, 판 14 는 아래에서 따로 본다
const LEN_13 = [10, 11, 6, 8, 5, 7, 7, 8, 11, 10, 8, 11, 11, 10, 9, 12], first13 = (ch) => LEN_13.slice(0, ch).reduce((a, b) => a + b, 0);
const to13 = (mq, ver) => mqMigrate(mq, ver, 13);
// 판 11 에서 장을 다 해 놓은 학생은 (고양이에게 알렸든 안 알렸든) 새 판에서도 그 장을 다 한 것으로, 하던 학생은 그 장 안으로 옮긴다
[7, 8, 2, 5, 3, 3, 3, 4, 5, 4, 3, 4, 4].reduce((at, n, k) => {
  assert.equal(to13(at + n, 11), first13(k + 1), `${k + 1}장을 다 함`);
  for (let d = 0; d < n; d++) { const m = to13(at + d, 11); assert.ok(m >= first13(k) && m < first13(k + 1) + (k === 9 && d === 3 ? 1 : 0), `${k + 1}장 ${d}단계까지 함`); } // 10장: 앞으로 간 방어구만 남았으면 다 한 것으로
  return at + n;
}, 0);
// 판 12 → 13: 덜 만나던 고양이 · 사냥 · 용병단 열세 단계 (5장 샴 · 6장 치즈 · 7장 턱시도·브숏·새 사냥 · 8장 들판 용병 · 9장 숲 용병·늪 용병 · 10장 벵갈 · 11장 스코 · 13장 먼치킨·은비·먹물 길 사냥)
{
  const at = (ch, i) => first13(ch) + i;
  assert.equal(to13(36, 12), at(4, 1), '5장 노르 차례였으면 샴부터');
  assert.equal(to13(37, 12), at(4, 3), '노르를 만났으면 샴은 지나간 것으로');
  assert.equal(to13(40, 12), at(5, 1), '6장 아숏 차례였으면 치즈부터');
  assert.equal(to13(47, 12), at(6, 2), '7장 스핑 차례였으면 턱시도 등불부터');
  assert.equal(to13(48, 12), at(6, 4), '목도리를 받았으면 브숏 도시락이 다음 차례');
  assert.equal(to13(53, 12), at(7, 4), '8장 필드보스 차례였으면 들판 용병부터');
  assert.equal(to13(57, 12), at(8, 1), '9장 숲 버섯 차례였으면 숲 용병부터');
  assert.equal(to13(63, 12), at(8, 8), '늪 풀 차례였으면 늪 용병부터');
  assert.equal(to13(70, 12), at(9, 5), '10장 가물치 사냥 차례였으면 벵갈부터');
  assert.equal(to13(80, 12), at(10, 6), '11장 엄마곰의 굴 차례였으면 스코부터');
  assert.equal(to13(94, 12), at(12, 2), '13장 늑대 사냥 차례였으면 먼치킨부터');
  assert.equal(to13(97, 12), at(12, 6), '늪 필드보스 차례였으면 부단장 은비부터');
  assert.equal(to13(98, 12), at(12, 9), '필드보스를 지났으면 은비와 먹물 길은 지나간 것으로');
  for (const [k, old] of [0, 10, 21, 27, 35, 39, 45, 49, 56, 65, 74, 81, 92, 100].entries()) assert.equal(to13(old, 12), first13(k), `판 13 ${k + 1}장 첫 자리`);
  // 사막 (닫혀 있어도 자리는 옮긴다): 장의 첫 자리는 그대로 첫 자리
  { const len = MAIN_ALL.map((c) => c.xp.length), first = (k) => len.slice(0, k).reduce((a, b) => a + b, 0);
    for (const [k, old] of [100, 108, 115, 125].entries()) assert.equal(to13(old, 12), first(13 + k), `판 13 ${14 + k}장 첫 자리`);
    assert.equal(to13(102, 12), first(13) + 2, '14장 어귀 사냥 차례였으면 사막 용병부터');
    assert.equal(to13(109, 12), first(14) + 2, '15장 메인쿤을 만났으면 치즈는 지나간 것으로'); }
  // 고양이 용병단에게 말을 거는 단계 (crew): 있는 용병이고, 누구에게 걸어도 대사가 있고, 말 걸기·사냥 단계와 겹치지 않는다
  const { MERC_ALL } = await import('../shared/mercs.js');
  const { QUEST_TALKS } = await import('../client/src/talks.js');
  let n = 0;
  for (const [k, c] of MAIN_ALL.entries()) {
    assert.deepEqual(Object.keys(QUEST_TALKS[k].crew ?? {}), Object.keys(c.crew ?? {}), `${k + 1}장 용병 대사가 단계마다 있음`);
    for (const [i, ids] of Object.entries(c.crew ?? {})) {
      const M = QUEST_TALKS[k].crew[i];
      assert.ok(i > 0 && i < c.xp.length - 1 && !c.talk?.[i] && !c.hunt?.[i] && M.ask, `${k + 1}장 ${Number(i) + 1}단계`);
      assert.deepEqual(Object.keys(M.say), ids);
      for (const id of ids) { assert.ok(MERC_ALL.some((m) => m.id === id), id); assert.ok(M.say[id].length && M.say[id].every((x) => x.length <= 40 && x.includes('냥')), M.say[id].join(' / ')); }
      n++;
    }
  }
  console.log(`용병단 단계 ${n}`);
}
// 판 13 → 14: 깊은 숲·안개 늪의 레벨대를 나누며 9~13장을 다시 짬. 장의 첫 자리는 그대로 첫 자리 · 하던 장 밖으로 나가지 않고, 더 한 학생이 덜 한 학생보다 뒤로 가지 않는다
{
  const to14 = (mq) => mqMigrate(mq, 13, 14);
  for (let ch = 0; ch <= LEN_13.length; ch++) assert.equal(to14(first13(ch)), mainFirst(ch), `판 14 ${ch + 1}장 첫 자리`);
  for (let ch = 0, was = 0; ch < LEN_13.length; ch++) for (let d = 0; d < LEN_13[ch]; d++) {
    const v = to14(first13(ch) + d);
    assert.ok(v >= was && v >= mainFirst(ch) && v < mainFirst(ch + 1), `판 14 ${ch + 1}장 ${d}단계까지 함 → ${v}`);
    was = v;
  }
  const at = (ch, i) => mainFirst(ch) + i, old = (ch, i) => to14(first13(ch) + i);
  assert.equal(old(8, 5), at(8, 5), '9장 노르에게 보고할 차례는 그대로');
  assert.equal(old(9, 2), at(9, 2), '10장 엄마곰의 굴 쉬움 차례는 그대로');
  assert.equal(old(10, 7), at(10, 4), '11장 엄마곰의 굴 보통 차례였으면 매우 어려움부터');
  assert.equal(old(11, 7), at(11, 5), '12장 왕두꺼비를 잡았으면 사바에게 보고부터');
  assert.equal(old(12, 8), at(12, 5), '13장 늪 필드보스 차례는 그대로');
  assert.equal(old(12, 10), at(12, 7), '마지막 던전 차례였으면 왕악어의 연꽃 늪부터');
}
// 생활 경험치: Lv1 은 XP 그대로, 레벨이 오르면 레벨업 경험치를 따라 커진다 (줍기는 덜)
{
  const { lifeXp, XP, gatherXp, gatherLv } = await import('../shared/world.js');
  // 채집 대상마다: 희귀할수록 · 높은 레벨 사냥터 것일수록 많이, 내 레벨이 대상보다 많이 높으면 거의 안 줌
  assert.equal(gatherXp('grab', 'oak', 1), XP.grab, 'Lv1 이 마을 나무 목재');
  assert.equal(gatherXp('grab', 'oak', 40), 1, 'Lv40 이 마을 나무를 캐도 레벨업은 못 함');
  assert.ok(gatherXp('bug', 'goldbeetle', 3) === 8 * gatherXp('bug', 'ladybug', 3), '전설 곤충은 흔한 곤충의 8배');
  assert.equal(gatherLv('kingstag'), 25);
  assert.ok(gatherXp('bug', 'ladybug', 15, true) > 10 * gatherXp('bug', 'ladybug', 15), '들판에서 잡으면 들판 레벨로');
  assert.ok(gatherXp('bug', 'katydid', 30) > 10 * gatherXp('bug', 'ladybug', 30), 'Lv30 에게 숲 곤충이 마을 곤충보다 훨씬 많이');
  assert.ok(gatherXp('fossil', 'trexskull', 5) > gatherXp('fossil', 'shellfossil', 5));
  assert.equal(lifeXp('bug', 1), XP.bug);
  assert.equal(lifeXp('bug', 20), XP.bug * 10);
  assert.equal(lifeXp('grab', 20), XP.grab * 5);
  assert.ok(lifeXp('fossil', 40) > lifeXp('fossil', 10));
}
// 메인 퀘스트에 단계를 끼워 넣은 판: 예전 저장 mq 를 새 차례로 옮긴다
{
  assert.equal(MQ_INSERTS.length, MQ_VER);
  // 판 11 까지의 숫자는 그때 차례로 적혀 있다: 판 11 까지만 옮겨 보고, 판 12 는 아래에서 따로 본다
  const to11 = (mq, ver = 0) => mqMigrate(mq, ver, 11);
  assert.equal(to11(0), 0);
  assert.equal(to11(2), 6, '1장을 막 끝냈으면 새로 넣은 1장 방어구 단계가 다음 차례');
  assert.equal(to11(3), 10, '2장에 들어갔으면 1장 방어구 단계는 지나간 것으로');
  const end13 = 55; // 끼워 넣기는 모두 13장까지일 때 한 일이라, 그때 다 마친 저장은 13장 끝으로 온다 (사막이 열리면 14장이 다음 차례)
  assert.equal(to11(27), end13, '다 마쳤으면 새 판에서도 13장까지 다 마침');
  assert.equal(mqMigrate(10, MQ_VER), 10, '이미 새 판이면 그대로');
  for (let m = 0; m <= 27; m++) assert.ok(to11(m) >= m && to11(m) <= end13);
  // 판 1 → 2: 8장 맨 앞(17)에 돌 무기 단계
  // (판 3 에서 4장에 한 단계가 더 들어가 그 앞을 지난 값은 1 씩 더 밀린다 · 판 4 에서 1·2장에 다섯 단계가 더 들어가 5 씩 더 밀린다)
  assert.equal(to11(17, 1), 31, '7장을 막 끝냈으면 돌 무기 단계가 다음 차례');
  assert.equal(to11(18, 1), 34, '필드보스를 깼으면 돌 무기 단계는 지나간 것으로');
  assert.equal(to11(32, 1), end13);
  // 판 2 → 3: 4장 돌 생활 도구 다음(9)에 제련소 강화 단계
  assert.equal(to11(9, 2), 19, '돌 생활 도구를 막 했으면 강화 단계가 다음 차례');
  assert.equal(to11(10, 2), 21, '가방 Lv5 로 넘어갔으면 강화 단계는 지나간 것으로');
  assert.equal(to11(33, 2), end13);
  // 판 3 → 4: 생활 세분화 (1장 네 단계 · 2장 낚싯대 · 9장 숲 버섯·안개 늪)
  assert.equal(to11(1, 3), 1, "'다른 생활'을 하던 중이면 꽃 꺾기부터");
  assert.equal(to11(2, 3), 6, "'다른 생활'을 했으면 새 생활 단계는 지나간 것으로, 방어구 차례");
  assert.equal(to11(3, 3), 7, '1장을 막 끝냈으면 2장 낚싯대가 다음 차례');
  assert.equal(to11(22, 3), 36, '깊은 숲에 들어갔으면 숲 버섯이 다음 차례');
  assert.equal(to11(23, 3), 40, '9장을 마쳤으면 새 9장 단계는 지나간 것으로');
  assert.equal(to11(34, 3), end13);
  // 판 4 → 5: 2장 오두막 짓기 앞(8)에 텐트 키트 받기 (판 5 에서 그 뒤를 지난 값은 1 씩 더 밀린다 · 위 숫자들도 그만큼)
  assert.equal(to11(8, 4), 8, '오두막 짓기 차례였으면 텐트 키트 받기부터 (이미 집이 있으면 바로 넘어간다)');
  assert.equal(to11(9, 4), 10, '오두막을 지었으면 키트 단계는 지나간 것으로');
  assert.equal(to11(41, 4), end13);
  // 판 5 → 6: 2장 가방 Lv3 앞(11)에 일반 집으로 넓히기 · 5장 끝(20)에 빚 갚고 집 넓히기 (위 숫자들도 지나간 만큼 밀린다)
  assert.equal(to11(11, 5), 11, '가방 Lv3 차례였으면 일반 집으로 넓히기부터 (이미 넓혔으면 바로 넘어간다)');
  assert.equal(to11(12, 5), 15, '2장을 마쳤으면 넓히기 단계는 지나간 것으로 (판 7 에서 넓히기는 4장으로 옮겨 하나 당겨진다)');
  assert.equal(to11(20, 5), 24, '5장을 막 끝냈으면 빚 갚고 집 넓히기가 다음 차례');
  assert.equal(to11(21, 5), 26, '6장에 들어갔으면 5장 집 단계는 지나간 것으로');
  assert.equal(to11(42, 5), end13);
  // 판 6 → 7: 2장 일반 집으로 넓히기(11)를 4장 맨 앞(14)으로
  assert.equal(to11(11, 6), 11, '넓히기 차례였으면 2장 가방 Lv3 가 다음 차례 (넓히기는 4장에서)');
  assert.equal(to11(12, 6), 11, '넓히고 가방 차례였으면 가방 Lv3 그대로');
  assert.equal(to11(14, 6), 16, '3장 가방 Lv4 차례였으면 그대로');
  assert.equal(to11(15, 6), 18, '4장에 들어갔으면 넓히기는 지나간 것으로');
  assert.equal(to11(44, 6), end13);
  // 판 7 → 8: 2장 가방 Lv3 앞(11)에 텐트 꾸미기 세 단계
  assert.equal(to11(11, 7), 11, '가방 Lv3 차례였으면 가구 만들기부터 (이미 했으면 바로 넘어간다)');
  assert.equal(to11(12, 7), 15, '2장을 마쳤으면 꾸미기 단계는 지나간 것으로');
  assert.equal(to11(44, 7), end13);
  // 판 8 → 9: 6·8·10·11·13장 가운데에 생활·마을 단계 다섯
  assert.equal(to11(26, 8), 26, '6장 어려움 던전 차례였으면 카페부터');
  assert.equal(to11(27, 8), 28, '6장을 마쳤으면 카페는 지나간 것으로');
  assert.equal(to11(30, 8), 32, '8장 필드보스 차례였으면 제련소 공사부터');
  assert.equal(to11(38, 8), 42, '10장 숲 방어구 차례였으면 물약부터');
  assert.equal(to11(40, 8), 45, '11장 엄마곰 차례였으면 숲 샘 낚시부터');
  assert.equal(to11(44, 8), 51, '12장을 막 끝냈으면 13장 마을 공사가 다음 차례');
  assert.equal(to11(47, 8), end13);
  // 판 9 → 10: 12장 맨 앞에 꽃씨 심기
  assert.equal(to11(45, 9), 47, '11장을 막 끝냈으면 꽃씨 심기부터');
  assert.equal(to11(46, 9), 49, '12장 던전을 깼으면 꽃씨 심기는 지나간 것으로');
  assert.equal(to11(52, 9), end13);
  // 판 10 → 11: 7장 용병단 의뢰 · 9장 숲 곤충
  assert.equal(to11(29, 10), 29, '7장 배낭을 막 만들었으면 용병단 의뢰부터');
  assert.equal(to11(30, 10), 31, '7장을 마쳤으면 의뢰는 지나간 것으로');
  assert.equal(to11(36, 10), 37, '숲 버섯을 땄으면 숲 곤충이 다음 차례');
  assert.equal(to11(37, 10), 39, '안개 늪에 들어갔으면 숲 곤충은 지나간 것으로');
  assert.equal(to11(53, 10), end13);
  // 판 11 → 12: 말 걸기·심부름을 넣고 가방·빚 단계를 빼고, 10장 방어구를 앞으로
  assert.equal(to13(0, 11), 0, '1장을 막 받았으면 턱시도부터');
  assert.equal(to13(1, 11), 2, '파티를 했으면 턱시도는 지나간 것으로');
  assert.equal(to13(2, 11), 3, '꽃을 꺾었으면 랙돌이 다음 차례');
  assert.equal(to13(14, 11), first13(1) + 9, '2장 가방 차례였으면 브숏에게 장작부터');
  assert.equal(to13(16, 11), first13(2) + 3, '3장 던전을 깼으면 아비에게 보고부터');
  assert.deepEqual([23, 24].map((m) => to13(m, 11)), [first13(4) + 1, first13(4) + 1], '5장 배낭·빚 차례였으면 노르부터');
  assert.equal(to13(42, 11), first13(9) + 8, '왕악어를 깼으면 스핑에게 보고부터 (앞으로 간 방어구는 지나간 것으로)');
  assert.equal(to13(43, 11), first13(10), '물약을 만들었으면 10장 끝: 알리러 간다');
  { let was = -1;
    for (let m = 0; m <= 55; m++) { const v = to13(m, 11); assert.ok(v >= was && v <= first13(DESERT_CH), `${m} → ${v} 되돌아가지 않는다`); was = v; } }
  // 장의 첫 자리는 새 판에서도 같은 장의 첫 자리 (알린 장·받은 장 mt 와 어긋나지 않게)
  { const old = [0, 7, 15, 17, 22, 25, 28, 31, 35, 40, 44, 47, 51, 55];
    for (const [k, at] of old.entries()) assert.equal(to13(at, 11), first13(k), `판 12 ${k + 1}장 첫 자리`); }
  { const old = [0, 7, 15, 17, 22, 25, 27, 29, 32, 36, 39, 41, 44, 47];
    for (const [k, at] of old.entries()) assert.equal(to13(at, 8), first13(k), `${k + 1}장 첫 자리`); }
}
// 레벨이 메인 퀘스트를 따라간다: 다음 장 레벨에 닿으면 그 장을 마칠 때까지 다른 경험치를 덜 준다 (xpPace)
{
  const { xpPace, pacedXp, XP_PACE } = await import('../shared/world.js');
  for (const [k, c] of MAIN_QUEST.entries()) {
    const nx = MAIN_QUEST[k + 1], at = mainFirst(k), last = mainFirst(k + 1) - 1;
    assert.equal(xpPace(at, c.lv), 1, `${k + 1}장 레벨이면 모두 받는다`);
    if (!nx) { assert.equal(xpPace(at, 60), 1, '마지막 장은 줄지 않는다'); continue; }
    assert.equal(xpPace(last, nx.lv - 1), 1);
    assert.deepEqual([0, 1, 2, 9].map((d) => xpPace(last, nx.lv + d)), [...XP_PACE, XP_PACE.at(-1)], `${k + 1}장에서 앞서간 만큼`);
    assert.equal(xpPace(last + 1, nx.lv), 1, '장을 마치면 다시 모두');
  }
  assert.equal(xpPace(MAIN_STEPS.length, 60), 1);
  // 안내에 적는 '몇 장까지 마치면' (paceFreeCh): 그 장을 마치면 모두 받고, 그 바로 앞 단계까지는 아직 덜 받는다
  const { paceFreeCh } = await import('../shared/world.js');
  for (let mq = 0; mq <= MAIN_STEPS.length; mq++) for (let lv = 1; lv < 50; lv++) {
    if (xpPace(mq, lv) === 1) continue;
    const next = MAIN_STEPS.findIndex((s) => s.ch === paceFreeCh(mq, lv));
    assert.ok(next > mq && xpPace(next, lv) === 1 && xpPace(next - 1, lv) < 1, `${mq}단계 Lv${lv}`);
  }
  assert.equal(pacedXp(1, { mq: 0, xp: xpAt(20) }), 1, '적어도 1');
  assert.equal(pacedXp(1000, { mq: 0, xp: xpAt(5) }), 500);
}
// 레벨이 오를수록 서브 퀘스트로: 사냥·채집 경험치는 줄고 서브 보상(레벨업 경험치의 몫)은 그대로 · 스킬 퀘스트도 경험치를 준다
{
  const { grindRate, GRIND_XP, huntXp, pacedXp, skillQuestXp, xpNeed, SKILLS } = await import('../shared/world.js');
  assert.deepEqual([1, 10, 25, 60].map(grindRate), [1, 1, GRIND_XP.min, GRIND_XP.min]);
  for (let L = 11; L <= 25; L++) assert.ok(grindRate(L) < grindRate(L - 1), `Lv${L} 은 한 레벨 아래보다 덜`);
  const e = { mq: 255, xp: xpAt(30) };
  assert.deepEqual([huntXp(1000, e), pacedXp(1000, e)], [400, 1000], '사냥은 줄고 서브 보상은 그대로');
  for (const id of Object.keys(SKILL_QUESTS)) assert.equal(skillQuestXp(id), SKILL_QUESTS[id].steps?.length === 5 ? xpNeed(40) : Math.round(xpNeed(SKILLS[id].lv) / 2)); // Lv 40 퀘스트(5단계)는 스킬 둘 몫
  const s = { xp: xpAt(6), qk: SKILL_QUESTS.strike.n, pk: 0, sk: '', job: '', own: 'club' };
  checkQuest(s); questSlots(s, ['strike']); questStrike(s); checkQuest(s); questStrike(s);
  assert.deepEqual([s.sk, s.xp - xpAt(6)], ['strike', skillQuestXp('strike')], '스킬 퀘스트 보상은 한 번만');
}
// 레벨업 경험치 (2026-12-20 Lv20~ 2배): Lv20 아래는 그대로, Lv24 부터 2배
{
  const { xpNeed, xpBase } = await import('../shared/world.js');
  for (let L = 1; L < 21; L++) assert.equal(xpNeed(L), xpBase(L), `Lv${L} 은 그대로`);
  assert.equal(xpNeed(24), 2 * xpBase(24), 'Lv24 부터 2배');
}
console.log('quest.check: ok');
// 훈련소: 직업·스킬 퀘스트는 받아야 쌓인다 · 훈련소가 없는 마을은 저절로 받아진다 (예전 그대로)
{
  const { trainQuests, questList } = await import('../shared/world.js');
  const { TRAIN_IN } = await import('../shared/house.js');
  const { setupJob2 } = await import('./job2.js');
  const { takeAllQuests } = await import('./shop.js');
  assert.deepEqual(trainQuests({ lv: 4 }), []);
  assert.deepEqual(trainQuests({ lv: 10 }), ['strike', 'job']);
  assert.deepEqual(trainQuests({ lv: 30, job: 'warrior', sk: ['strike'] }), ['ironSkin', 'whirl', 'job2']);
  assert.deepEqual(trainQuests({ lv: 30, job: 'warrior', j2: 'knight', sk: ['strike', 'ironSkin', 'whirl', 'giantHeart'] }), []);
  assert.deepEqual(trainQuests({ lv: 35, job: 'warrior', j2: 'knight', sk: ['strike', 'ironSkin', 'whirl', 'giantHeart'] }), ['knightStance'], 'Lv 35 2차 액티브도 훈련소에서 받는다');
  assert.deepEqual(questList('strike,job,nope,,job2'), ['strike', 'job', 'job2'], '모르는 id 는 뺀다');

  const on = {}, said = [], client = { sessionId: 'a', send: (...m) => said.push(m) };
  let tick = null;
  const me = { xp: xpAt(5), job: '', j2: '', jq: '', own: 'club', sk: '', tq: '', qk: 0, pk: 0, aq: 0, x: 0, z: 0 };
  const village = { built: {} };
  const room = { onMessage: (k, f) => { on[k] = f; }, state: { players: new Map([['a', me]]) }, village, clock: { setInterval: (f) => { tick = f; } } };
  setupShop(room);
  const shopTick = tick;
  setupJob2(room);
  const go = ([x, z]) => { me.x = toCm(x); me.z = toCm(z); };

  village.built.training = 1;
  shopTick();
  assert.equal(me.tq, '', '훈련소가 있으면 저절로 안 받아짐');
  questHit(me, 'club');
  assert.equal(me.qk, 0, '안 받은 퀘스트는 안 쌓임');
  on.questTake(client, 'strike');
  assert.equal(me.tq, '', '훈련소 밖에서는 못 받음');
  go(TRAIN_IN);
  for (const bad of ['job', 'ironSkin', 'nope', '', null, 3, ['strike'], '__proto__']) on.questTake(client, bad);
  assert.equal(me.tq, '', '아직 안 열린 것·이상한 값은 못 받음');
  on.questTake(client, 'strike'); on.questTake(client, 'strike');
  assert.equal(me.tq, 'strike', '두 번 받아도 하나');
  for (let i = 0; i < q.n; i++) questHit(me, 'club');
  assert.equal(me.sk, 'strike', '받으면 쌓이고 배운다');

  me.xp = xpAt(30); me.job = 'warrior';
  on.job2Pick(client, 'knight');
  assert.equal(me.jq, '', '2차 전직도 받아야 고른다');
  assert.match(said.at(-1)[1], /훈련소/);
  on.questTake(client, 'job2');
  go([0, 0]); on.job2Pick(client, 'knight');
  assert.equal(me.jq, '', '2차 직업은 훈련소 밖에서 못 고른다');
  assert.match(said.at(-1)[1], /훈련소 안/);
  go(TRAIN_IN); on.job2Pick(client, 'knight');
  assert.equal(me.jq, 'knight');
  questKill(me, 'haak', 15, { taken: 100 });
  assert.equal(me.pk, 0);

  village.built.training = 0;
  shopTick();
  assert.deepEqual(questList(me.tq), ['strike', 'job2', 'ironSkin', 'whirl'], '훈련소가 없으면 열린 것을 모두 받은 것으로');
  questKill(me, 'haak', 15, { taken: 100 });
  assert.equal(me.pk, 100, '예전처럼 저절로 쌓임');
  me.jq = ''; go([0, 0]); on.job2Pick(client, 'dual');
  assert.equal(me.jq, 'dual', '훈련소가 없는 마을은 어디서나 고른다');
  const old = { xp: xpAt(16), job: 'mage', j2: '', sk: 'strike', tq: '' };
  takeAllQuests(old);
  assert.equal(old.tq, 'manaSurge', '훈련소가 생기기 전 저장: 하던 퀘스트를 이어 준다');

  // 받은 뒤 끝까지: 전직 무기 만들기 · 직업 패시브 · Lv 20 액티브
  const { SMITHY_BENCH } = await import('../shared/house.js');
  const { ACTIVE_QUEST, FIELD_BOSS, WOODS, SKILL_QUESTS: Q } = await import('../shared/world.js');
  const { RECIPE_BY_ID } = await import('../shared/shop.js');
  village.built.training = 1; village.built.smithy = 1; village.built.shop = 1;
  const { MATS } = await import('../shared/ages.js');
  const { LOOT } = await import('../shared/loot.js');
  const cost = Object.entries(RECIPE_BY_ID.woodSword.cost).map(([m, n]) => [[...WOODS, ...Object.values(LOOT).flat()].find((w) => MATS[m].has(w.id))?.id ?? m, n]);
  const bench = async () => { go([SMITHY_BENCH.x, SMITHY_BENCH.z + 1]); await new Promise((r) => setTimeout(r, 220)); on.make(client, 'woodSword'); };
  Object.assign(me, { xp: xpAt(10), job: '', j2: '', jq: '', js: 0, own: 'club', sk: 'strike', tq: 'strike', qk: 0, pk: 0, aq: 0, c: 999, bl: 0, up: '', ao: '', bag: new Map(cost) });
  await bench();
  assert.equal(me.job, '', '전직 퀘스트를 안 받았으면 직업 무기를 못 만든다');
  assert.match(said.at(-1)[1], /훈련소/);
  assert.equal(me.bag.get(cost[0][0]), cost[0][1], '재료는 그대로');
  go(TRAIN_IN); on.questTake(client, 'job');
  await bench();
  assert.equal(me.job, 'warrior', `받으면 만들어 전직한다 (${said.at(-1)})`);
  me.xp = xpAt(20); go(TRAIN_IN);
  on.questTake(client, 'ironSkin'); on.questTake(client, 'whirl');
  questKill(me, 'haak', 15, { taken: Q.ironSkin.n });
  assert.ok(me.sk.includes('ironSkin'), '패시브를 배운다');
  for (let i = 0; i < ACTIVE_QUEST.steps[0].n; i++) questKill(me, 'haak', 18);
  assert.ok(!me.sk.includes('whirl'));
  questKill(me, FIELD_BOSS.kind, FIELD_BOSS.lv);
  assert.ok(me.sk.includes('whirl'), '액티브를 배운다');
  console.log('훈련소 퀘스트 받기 통과');
}
