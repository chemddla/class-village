// 스킬 퀘스트·2차 전직 이야기 (client/src/skill-tales.js) 가 퀘스트 자료와 어긋나지 않는지
import assert from 'node:assert/strict';
import { SKILL_TALES, JOB2_TALES } from './skill-tales.js';
import { SKILLS, SKILL_QUESTS, ACTIVE_QUEST, JOB2, LV40_QUESTS } from '../../shared/world.js';
import { CATS } from '../../shared/cats.js';

const names = CATS.map((c) => c.name);
const catsIn = (text) => names.filter((n) => text.includes(n));
const LONG = 90; // 한 글이 이보다 길면 퀘스트 창에서 너무 길다
const texts = (t) => [t.take, ...(t.steps ?? []), t.done].filter((s) => s !== undefined);
const fine = (id, t) => {
  for (const s of texts(t)) {
    assert.ok(typeof s === 'string' && s.length > 0 && s.length <= LONG, `${id}: 글 길이 (${s?.length}) ${s}`);
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(s), `${id}: 이모지 없음`);
  }
  assert.match(t.take, /「[^」]*냥[^」]*」/, `${id}: 받을 때 고양이의 말이 있음`);
  assert.ok(catsIn(t.take).length, `${id}: 받을 때 글에 마을 고양이가 나옴`);
};
// 퀘스트가 있는 스킬마다 이야기가 있고 단계 수가 같다
const stepsOf = (id) => SKILL_QUESTS[id].steps?.length ?? (SKILL_QUESTS[id].active ? ACTIVE_QUEST.steps.length : id === 'strike' ? 3 : 1);
for (const id of Object.keys(SKILL_QUESTS)) {
  if (SKILL_QUESTS[id].lv40) continue; // Lv 40 패시브: 그 퀘스트(액티브 id)의 2단계에서 배운다 (이야기는 퀘스트에 하나)
  const t = SKILL_TALES[id];
  assert.ok(t?.take && t.done, `${id}: 받을 때·배웠을 때 글`);
  assert.equal(t.steps.length, stepsOf(id), `${id}: 이야기 단계 수`);
  fine(id, t);
}
for (const id of Object.keys(SKILL_TALES)) assert.ok(id === 'job2' || SKILL_QUESTS[id], `${id}: 없는 퀘스트의 이야기`);
fine('job2', SKILL_TALES.job2);
// 2차 전직: 갈래마다 이야기가 있고, 이끄는 고양이는 그 2차 무기를 든다
const guide = {};
for (const [id, j] of Object.entries(JOB2)) {
  const t = JOB2_TALES[id];
  assert.ok(t?.take && t.done, `${j.name}: 받을 때·마쳤을 때 글`);
  assert.equal(t.steps.length, j.steps.length, `${j.name}: 이야기 단계 수`);
  fine(j.name, t);
  const cat = CATS.find((c) => t.take.startsWith(c.name));
  assert.ok(cat, `${j.name}: 받을 때 글이 이끄는 고양이 이름으로 시작`);
  assert.equal(cat.job2, j.tool, `${j.name}: 이끄는 ${cat.name}의 2차 무기`);
  guide[id] = cat.name;
}
assert.equal(new Set(Object.values(guide)).size, Object.keys(JOB2).length, '갈래마다 다른 고양이가 이끈다');
for (const id of Object.keys(JOB2_TALES)) assert.ok(JOB2[id], `${id}: 없는 갈래의 이야기`);
// Lv 35 스킬은 그 갈래를 이끈 고양이가 이어서 나온다
let linked = 0;
for (const [id, s] of Object.entries(SKILLS)) {
  if (!s.j2 || !SKILL_QUESTS[id] || s.lv !== 35) continue;
  assert.ok(texts(SKILL_TALES[id]).some((x) => x.includes(guide[s.j2])), `${s.name}: ${guide[s.j2]}가 이어서 나옴`);
  linked++;
}
assert.equal(linked, Object.keys(JOB2).length, '갈래마다 Lv 35 스킬 이야기 하나');
// Lv 40 스킬 퀘스트: 갈래마다 하나, 그 고양이(자료의 cat · who)가 받을 때 글의 첫머리와 모든 단계를 이끈다 · 단계 이야기에 숫자를 되풀이하지 않는다
let led = 0;
for (const [id, q] of Object.entries(LV40_QUESTS)) {
  const t = SKILL_TALES[id], cat = CATS.find((x) => x.coat === q.cat);
  assert.equal(cat?.name, q.who, `${SKILLS[id].name}: 자료의 고양이 이름`);
  assert.equal(cat.name, guide[SKILLS[id].j2], `${SKILLS[id].name}: 2차 전직을 이끈 고양이가 잇는다`);
  assert.ok(t.take.startsWith(cat.name), `${SKILLS[id].name}: 받을 때 글이 ${cat.name}로 시작`);
  assert.ok([t.steps[0], t.steps[4]].every((x) => x.includes(cat.name)), `${SKILLS[id].name}: 찾아가기·보여 주기에 ${cat.name}`);
  for (const x of texts(t)) assert.ok(!/\d/.test(x), `${SKILLS[id].name}: 이야기에 숫자 없음 (${x})`);
  led++;
}
assert.equal(led, Object.keys(JOB2).length, '갈래마다 Lv 40 스킬 퀘스트 이야기 하나');
// 같은 직업의 Lv 20·25 이야기는 앞 단계 고양이나 스킬을 이어받는다 (받을 때 글에 고양이 둘, 또는 앞 스킬의 낱말)
const LINK = { whirl: '러블', volley: '사바', fireball: '나비', gale: '벵갈', bless: '스코', giantHeart: '치즈', deadlyShot: '고등어', manaWell: '불덩이', hospitality: '페르', shadowStep: '코숏' };
for (const [id, word] of Object.entries(LINK)) assert.ok(SKILL_TALES[id].take.includes(word), `${SKILLS[id].name}: 앞 단계(${word})를 이어받음`);
console.log(`스킬·전직 이야기 통과 (스킬 ${Object.keys(SKILL_QUESTS).length}개 · 갈래 ${Object.keys(JOB2).length}개)`);
