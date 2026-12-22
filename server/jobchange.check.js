// node server/jobchange.check.js
import assert from 'node:assert';
import { JOBS, JOB2, toCm, knowsSkill, canWield } from '../shared/world.js';
import { ownList } from '../shared/shop.js';
import { DECOR_BENCH } from '../shared/decor.js';
import { jobChangeOptions, JOB_CHANGE_PRICE } from '../shared/jobchange.js';
import { changeJob, setupJobChange } from './jobchange.js';

const make = (o) => ({ name: '시험', job: '', j2: '', jq: '', js: 0, jn: 0, pk: 0, aq: 0, dg: 0, c: 0, xp: 0, own: 'club', sk: 'strike', up: '', en: '', x: 0, z: 0, ...o });
assert.deepEqual(JOB_CHANGE_PRICE, { 1: 10000, 2: 100000 });

// 전직 전에는 못 바꿈
assert.ok(changeJob(make({ c: 999999 }), 'mage').why);

// 1차: 10,000원 · 나무 무기 · 진행 중인 2차 퀘스트는 처음부터 · 전에 쓰던 무기와 스킬은 남음
const a = make({ job: 'warrior', c: 10000, own: 'club,woodSword', sk: 'strike,whirl', jq: 'knight', js: 2, jn: 5, pk: 9, aq: 30 });
assert.ok(changeJob({ ...a, c: 9999 }, 'mage').why.includes('1원 더'));
assert.ok(changeJob({ ...a }, 'warrior').why && changeJob({ ...a }, 'flame').why && changeJob({ ...a }, 'toString').why && changeJob({ ...a }, '').why);
assert.deepEqual(changeJob(a, 'mage'), { tools: ['staff'], fresh: ['staff'], price: 10000 });
assert.deepEqual([a.job, a.j2, a.jq, a.js, a.jn, a.pk, a.aq, a.c], ['mage', '', '', 0, 0, 0, 0, 0]);
assert.deepEqual(ownList(a.own).sort(), ['club', 'staff', 'woodSword'].sort());
assert.ok(!knowsSkill('whirl', a.sk.split(','), 'mage', 40), '다른 직업 스킬은 못 씀');
assert.ok(knowsSkill('strike', a.sk.split(','), 'mage', 40));
a.c = 10000;
assert.deepEqual(changeJob(a, 'warrior').fresh, [], '이미 있는 무기는 또 주지 않음');
assert.ok(knowsSkill('whirl', a.sk.split(','), 'warrior', 40), '돌아오면 배운 스킬이 그대로');

// 2차: 100,000원 · 계열을 넘어 바꿈 · 새 2차 무기와 그 계열 나무 무기 · 준비 중인 직업은 못 고름
const b = make({ job: 'warrior', j2: 'knight', c: 250000, own: 'woodSword,knightSword', pk: 3, aq: 2 });
assert.ok(changeJob({ ...b, c: 99999 }, 'flame').why);
assert.ok(changeJob({ ...b }, 'mage').why, '2차 뒤에는 1차 직업으로 못 돌아감');
for (const k of Object.keys(JOB2).filter((x) => JOB2[x].soon)) assert.ok(changeJob({ ...b }, k).why);
assert.equal(changeJob(b, 'dual').price, 100000);
assert.deepEqual([b.job, b.j2, b.pk, b.aq], ['warrior', 'dual', 3, 2], '같은 계열이면 1차 스킬 퀘스트는 그대로');
assert.deepEqual(changeJob(b, 'flame').tools, [JOB2.flame.tool, 'staff']);
assert.deepEqual([b.job, b.j2, b.c], ['mage', 'flame', 50000]);
assert.ok(ownList(b.own).includes('knightSword') && !canWield('knightSword', b.job, b.j2));
for (const k of jobChangeOptions('mage', 'flame')) {
  const q = make({ job: 'mage', j2: 'flame', c: 100000 });
  const r = changeJob(q, k);
  assert.ok(r.tools.every((t) => canWield(t, q.job, q.j2) && ownList(q.own).includes(t)), k);
}
assert.equal(jobChangeOptions('warrior').length, Object.keys(JOBS).length - 2);

// 창구: 멀면 안 되고, 가까우면 바뀌고, 연달아 누른 것은 한 번만
const on = {}, sent = [];
const p = make({ job: 'warrior', c: 90000 });
const room = { state: { players: new Map([['s', p]]) }, village: { built: { townhall: 1 } }, onMessage: (t, f) => { on[t] = f; } };
setupJobChange(room);
const client = { sessionId: 's', send: (t, m) => sent.push([t, m]) };
on.jobChange(client, 'mage');
assert.equal(sent.at(-1)[0], 'shopNo');
assert.equal(p.job, 'warrior');
await new Promise((r) => setTimeout(r, 650));
p.x = toCm(DECOR_BENCH.x); p.z = toCm(DECOR_BENCH.z + 0.9);
on.jobChange(client, 'mage');
on.jobChange(client, 'thief');
assert.deepEqual([p.job, p.c], ['mage', 80000]);
assert.deepEqual(sent.at(-1), ['jobChanged', ['mage', 'staff', ['staff'], 10000]]);
console.log('jobchange ok');
