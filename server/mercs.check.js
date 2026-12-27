// 고양이 용병단 검사: node server/mercs.check.js
import assert from 'node:assert/strict';
import { MERC_ALL, MERCS, GROUNDS, MERC_ACTS, MERC_DAY, MERC_LEASH, VICE_STAY, VISIT_SLOT, VISIT_STAY, mercAt, mercGround, mercDay, mercWhy, mercQuest, mercCounts, mercActs, mercNext, mercSees, mercLv, cleanMerc, mercNo, MERC_SKILLS, mercSkillNo } from '../shared/mercs.js';
import { isBlocked, inField, PORTALS, FIELD_MOBS, FIELD_BOSS, MONSTERS, TOOLS, JOB2, TUT_STEPS, xpAt, toCm, xpNeed, WORLD } from '../shared/world.js';
import { FOREST_MOBS, FOREST_BOSSES, inForest } from '../shared/forest.js';
import { SWAMP_MOBS, SWAMP_BOSSES, inSwamp } from '../shared/swamp.js';
import { inDesert, desertBlocked, DESERT_MOBS, DESERT_BOSSES } from '../shared/desert.js';
import { DESERT_READY } from '../shared/dungeon.js';
import { MERC_LOT, VISITS, roomAt } from '../shared/house.js';
import { setupMercs } from './mercs.js';
import { setupDaily } from './daily.js';
import { catDmg } from '../shared/cats.js';
import { crossAtk, healAmount } from '../shared/healer.js';
import { DAILY } from '../shared/daily.js';

// 인원: 사냥터마다 둘 · 부단장 · 단장
for (const g of Object.keys(GROUNDS)) assert.equal(MERCS.filter((m) => m.rank === '용병' && m.at[g]).length, 2, `${g} 용병 둘`);
assert.equal(MERCS.length, Object.keys(GROUNDS).length * 2 + 2);
assert.ok(MERC_ALL.every((m) => TOOLS.includes(m.tool)));
assert.equal(new Set(MERC_ALL.map((m) => m.job)).size, MERC_ALL.length, '직업이 겹치지 않는다');
assert.equal(new Set(MERCS.map((m) => JOB2[m.job].base)).size, 5, '사막이 닫혀 있어도 다섯 갈래가 다 있다');

// 사막은 열렸을 때만
assert.equal(!!GROUNDS.desert, DESERT_READY); assert.equal(MERC_ALL.length, 10); assert.equal(MERCS.length, DESERT_READY ? 10 : 8);
assert.deepEqual(MERCS, MERC_ALL.slice(0, MERCS.length), '번호가 바뀌지 않는다');

// 자리: 순찰하는 내내 그 맵 안의 막히지 않은 곳 · 포탈·보스 싸움터 밖 · 둘레에 의뢰 몬스터가 산다
const MOBS = { field: FIELD_MOBS, forest: FOREST_MOBS, swamp: SWAMP_MOBS, desert: DESERT_MOBS };
const IN = { field: (x, z) => inField(x, z) && !inForest(x, z) && !inSwamp(x, z) && !inDesert(x, z), forest: inForest, swamp: inSwamp, desert: inDesert };
for (const g of Object.keys(IN)) for (const o of MOBS[g].slice(0, 5)) for (const k of Object.keys(GROUNDS)) assert.equal(GROUNDS[k].in(o.x, o.z), k === g, `${g} 자리를 ${k} 로 셈`);
MERCS.forEach((m, i) => {
  for (let t = 0; t < VISIT_SLOT * (MERCS.length - 1) * 3; t += 700) {
    const p = mercAt(i, t);
    if (p.g === 'office') { // 사무소 안: 들르는 길이 가구에 걸리지 않는다
      assert.ok(roomAt(p.x, p.z) === MERC_LOT && !VISITS.mercs.blocked(p.x, p.z, 0.3), `${m.name} 사무소에서 막힘 ${p.x} ${p.z}`);
      continue;
    }
    assert.ok(!isBlocked(p.x, p.z, 0.3), `${m.name} 막힌 자리 ${p.g} ${p.x} ${p.z}`);
    assert.ok(IN[p.g](p.x, p.z), `${m.name} ${p.g} 밖`);
    assert.ok(PORTALS.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 4), `${m.name} 포탈 앞`);
    assert.ok([FIELD_BOSS, ...FOREST_BOSSES, ...SWAMP_BOSSES, ...DESERT_BOSSES].every((b) => Math.hypot(b.x - p.x, b.z - p.z) > b.arena), `${m.name} 보스 싸움터`);
  }
  for (const [g, [x, z]] of Object.entries(m.at ?? {})) {
    const near = MOBS[g].filter((o) => Math.hypot(o.x - x, o.z - z) < MERC_LEASH + 2);
    assert.ok(near.some((o) => !m.q.kinds || m.q.kinds.includes(o.kind)), `${m.name} 둘레에 몬스터 없음`);
  }
  for (const k of m.q.kinds ?? []) assert.ok(MONSTERS[k] && MOBS[Object.keys(m.at)[0]].filter((o) => o.kind === k).length >= 5, `${m.name} ${k}`);
});
// 의뢰 종류: 절반은 싸우지 않는 일 · 일일 퀘스트가 세는 이름 · 도구도 같다 · 그 사냥터에서 할 수 있다
{
  const life = MERCS.filter((m) => m.q.act);
  assert.equal(life.length, MERCS.length / 2, '절반은 생활 의뢰');
  assert.equal(new Set(life.map((m) => m.q.act)).size, life.length, '생활 의뢰는 서로 다른 일');
  for (const [k, a] of Object.entries(MERC_ACTS)) if (k !== 'see') assert.ok(DAILY[k] && DAILY[k].need === a.need, `${k} 이름·도구`);
  const SPOT = { chop: WORLD.trees, mine: WORLD.rocks, flower: WORLD.flowers };
  for (const m of life) for (const g of Object.keys(m.at)) if (SPOT[m.q.act]) assert.ok(SPOT[m.q.act].filter((o) => GROUNDS[g].in(o.x, o.z)).length >= 50, `${m.name} ${g} 자리`);
  assert.ok(WORLD.flowers.filter((o) => GROUNDS.forest.in(o.x, o.z)).every((o) => o.m), '깊은 숲에서 꺾이는 것은 모두 버섯');
}
assert.equal(new Set([0, 1, 2, 3].map((k) => mercGround(1, k * VICE_STAY))).size, Object.keys(GROUNDS).length, '부단장은 모든 사냥터를 돈다');
// 사무소 들르기: 단장은 늘 있고, 나머지는 차례가 한 바퀴 돌 때마다 한 번 4분만 · 둘이 겹치지 않는다 · 끊기지 않고 걸어 들어왔다 나간다 · 들른 동안에도 의뢰는 제 사냥터 것
{
  const time = MERCS.map(() => 0);
  let last = null;
  for (let t = 0; t < VISIT_SLOT * (MERCS.length - 1); t += 1000) {
    const inside = MERCS.map((_, i) => i).filter((i) => mercAt(i, t).g === 'office');
    assert.ok(inside[0] === 0 && inside.length <= 2, `한꺼번에 ${inside.length - 1}마리`);
    for (const i of inside) time[i]++;
    const i = inside[1], p = i && mercAt(i, t);
    if (i && last?.i === i) assert.ok(Math.hypot(p.x - last.p.x, p.z - last.p.z) < 1.6, '사무소에서 순간이동');
    if (i) assert.ok(GROUNDS[mercQuest(i, 40, t).g], '들른 용병의 의뢰');
    last = i ? { i, p } : null;
  }
  assert.ok(time.slice(1).every((s) => s === VISIT_STAY / 1000), `들른 시간 ${time}`);
}

// 방 흉내 (시계는 콩이·번개가 사냥터에 있는 때로 멈춰 둔다)
const REAL = Date.now(), CYCLE = VISIT_SLOT * (MERCS.length - 1);
let clock = REAL - (REAL % CYCLE) + VISIT_SLOT * 6;
Date.now = () => clock;
const on = {}, sent = [], cast = [];
const p = { xp: xpAt(30), mq: 255, own: '', c: 0, bl: 0, bag: new Map(), sk: '', job: '', qk: 0, pk: 0, tut: 0, x: 0, z: 0 };
const who = {};
let tick = null, hpNow = 100;
const client = { sessionId: 's', send: (t, m) => sent.push([t, structuredClone(m)]) };
const room = { village: { built: {}, work: { mercs: { s: 1, got: {} } } }, who: new Map([['s', who]]), state: { players: new Map([['s', p]]) }, clients: [client], onMessage: (t, f) => { on[t] = f; }, broadcast: (t, m) => cast.push([t, m]), monOwner: new Map(), monFight: new Map(), clock: { setInterval: (f) => { tick = f; } }, party: { hp: () => hpNow } };
setupDaily(room);
setupMercs(room);
const go = (i) => { const a = mercAt(i, Date.now()); p.x = toCm(a.x); p.z = toCm(a.z); };
const f1 = mercNo('field1'), f2 = mercNo('field2'), cap = 0;
go(f1);
on.mercTake(client, f1);
assert.ok(!who.mc?.q, '튜토리얼 전에는 못 받음');
p.tut = TUT_STEPS;
p.x = toCm(9999);
on.mercTake(client, f1);
assert.equal(who.mc.q, null, '멀면 못 받음');

for (const bad of [-1, 99, '2', null, undefined, 1.5]) on.mercTake(client, bad);
go(f1);
on.mercTake(client, f1);
assert.equal(who.mc.q, null, '도끼가 없으면 못 받음');
p.own = 'axe,pickaxe';
on.mercTake(client, f1);
const q = who.mc.q;
assert.equal(q.xp, Math.round(xpNeed(20) * 0.2), '들판 의뢰 보상은 Lv20 까지로 셈');
const kill = (kind, id) => room.daily('s', 'mon', 1, [kind, 10, id]);
kill('haak', 'f3'); room.daily('s', 'mine'); room.daily('s', 'fish');
assert.equal(q.h, 0, '장작 의뢰에 사냥·다른 생활은 안 셈');
const here = p.x; p.x = 0; p.z = 0; room.daily('s', 'chop'); assert.equal(q.h, 0, '마을 나무는 안 셈'); // 마을 가운데
go(f1); assert.equal(p.x, here);
on.mercDone(client, f1);
assert.equal(p.xp, xpAt(30), '덜 하면 보상 없음');
for (let k = 0; k < q.n + 3; k++) room.daily('s', 'chop');
assert.equal(q.h, q.n);
on.mercTake(client, f2);
assert.equal(who.mc.q, q, '다 한 의뢰는 먼저 알려야 한다');
go(cap); // 받은 용병이 아니어도 된다
on.mercDone(client, cap);
on.mercDone(client, cap);
assert.deepEqual([p.xp - xpAt(30), p.c, who.mc.q, who.mc.ok], [q.xp, q.c, null, ['field1']], '보상은 한 번만');
go(f1);
on.mercTake(client, f1);
assert.equal(who.mc.q, null, '같은 용병은 하루 한 번');
// 정해진 종류 · 필드보스 · 바꾸기
go(f2);
on.mercTake(client, f2);
kill('dotori', 's3'); kill('haak', 'w3'); kill('haak', 'd3'); kill('haak', undefined); room.daily('s', 'chop');
assert.equal(who.mc.q.h, 0, '다른 곳 몬스터·생활은 안 셈');
kill('nalgae', 'f1'); assert.equal(who.mc.q.h, 0);
kill('kkakkak', 'f1'); assert.equal(who.mc.q.h, 1);
go(cap);
on.mercTake(client, cap);
assert.equal(who.mc.q.m, 'captain', '하던 의뢰를 바꾼다');
kill('chul', 'b0'); assert.equal(who.mc.q.h, 1);
// 하루 몫 · 날이 바뀜 · 저장
assert.equal(mercWhy({ d: '', ok: ['a', 'b', 'c'].slice(0, MERC_DAY), q: null }, f1, 30, ['axe']), 'day');
assert.equal(mercWhy({ d: '', ok: [], q: null }, mercNo('swamp1'), 30, ['axe']), 'tool');
assert.equal(mercWhy({ d: '', ok: [], q: null }, cap, 10, []), 'lv');
assert.deepEqual(mercDay({ d: '2000-01-01', ok: ['captain'], q }, '2000-01-02'), { d: '2000-01-02', ok: [], q }, '날이 바뀌어도 맡은 의뢰는 남는다');
assert.deepEqual(cleanMerc(structuredClone(who.mc)), who.mc);
for (const bad of [null, {}, { d: 1 }, { d: 'x', ok: 'y' }]) assert.deepEqual(cleanMerc(bad).ok, []);
assert.equal(cleanMerc({ d: 'x', ok: ['captain', 'captain', 'zz'], q: { m: 'field1', g: 'swamp' } }).q, null);
assert.equal(mercCounts(mercQuest(cap, 30, 0), 'chul', 'f0'), false);
// 용병이 때리기: 그 몬스터를 맡은 화면이 보낸 것만 · 학생이 싸우는 몬스터는 건드리지 않음 · 너무 잦으면 무시
on.mercHit(client, [f1, 'f1']); assert.equal(cast.length, 0);
room.monOwner.set('f1', { sid: 's' }); room.monOwner.set('s1', { sid: 's' });
on.mercHit(client, [f1, 's1']); assert.equal(cast.length, 0, '다른 사냥터 몬스터');
room.monFight.set('f1', { at: Date.now() }); on.mercHit(client, [f1, 'f1']); assert.equal(cast.length, 0, '학생이 싸우는 중');
room.monFight.clear(); on.mercHit(client, [f1, 'f1']); on.mercHit(client, [f1, 'f1']); assert.equal(cast.length, 1);
for (const bad of [null, [], [99, 'f1'], [f1, 5], [cap, 'f1']]) on.mercHit(client, bad);
assert.equal(cast.length, 1);
// 이야기하는 사이 콩이가 사무소로 떠나도 하던 말은 끝낼 수 있다 · 사무소에 있는 동안은 사냥터 몬스터를 못 친다
clock = REAL - (REAL % CYCLE) + CYCLE + VISIT_SLOT - 5000; // 콩이 차례 5초 전
go(f1);
clock += 10000;
assert.equal(mercAt(f1, clock).g, 'office');
who.mc = null;
on.mercTake(client, f1);
assert.equal(who.mc.q?.m, 'field1', '조금 전 자리에서 의뢰 받기');
on.mercHit(client, [f1, 'f1']); assert.equal(cast.length, 1, '사무소에서 사냥터 몬스터를 침'); // 사무소가 아직 없으면 들르지 않고 사냥터에 있는다
assert.equal(mercAt(f1, clock, false).g, 'field');
// 생활 의뢰: 모두 제 사냥터에서만 센다
for (const [i, m] of MERCS.entries()) if (m.q.act) for (const g of Object.keys(m.at)) {
  const q2 = mercQuest(i, 40, 0), [x, z] = m.at[g];
  assert.ok(mercActs(q2, m.q.act, x, z) && !mercActs(q2, m.q.act, 0, 0) && !mercActs(q2, 'grab', x, z) && !mercCounts(q2, 'haak', 'f1'), m.name);
}
// 바꾸기 전(사냥)에 받아 둔 의뢰: 한 만큼은 그대로, 목표만 새것으로
assert.deepEqual(cleanMerc({ d: 'x', ok: [], q: { m: 'forest2', g: 'forest', n: 8, h: 7, xp: 5, c: 5 } }).q, { m: 'forest2', g: 'forest', n: 5, h: 5, xp: 5, c: 5 });
// 둘러보기 (노을): 정해진 차례로만, 서버가 잰 자리로 센다 · 사막 의뢰는 Lv 40부터 (부단장도)
{
  const def = MERC_ALL.find((m) => m.q.act === 'see'), i = mercNo(def.id);
  assert.ok(def.q.stops.length === def.q.n && def.q.stops.every((s) => inDesert(s.x, s.z) && s.r >= 10));
  for (const s of def.q.stops) assert.ok(Array.from({ length: 24 }, (_, k) => (k * Math.PI) / 12).some((a) => !desertBlocked(s.x + Math.cos(a) * (s.r - 1), s.z + Math.sin(a) * (s.r - 1), 0.4)), `${s.name} 둘레에 설 곳`);
  if (DESERT_READY) {
    who.mc = null; p.xp = xpAt(39); go(i);
    on.mercTake(client, i); assert.equal(who.mc.q, null, 'Lv 39 는 못 받음');
    p.xp = xpAt(42); on.mercTake(client, i);
    const q3 = who.mc.q, at = (s) => { p.x = toCm(s.x); p.z = toCm(s.z); on.mercSee(client); };
    at(def.q.stops[1]); at(def.q.stops[2]); assert.equal(q3.h, 0, '차례가 아닌 곳');
    def.q.stops.forEach((s, k) => { assert.equal(mercNext(q3), s); at(s); at(s); assert.equal(q3.h, k + 1, s.name); });
    assert.ok(!mercNext(q3) && !mercSees(q3, def.q.stops[2].x, def.q.stops[2].z));
    assert.deepEqual(cleanMerc(structuredClone(who.mc)), who.mc);
    const slot = [0, 1, 2, 3].map((k) => k * VICE_STAY).find((t) => mercGround(1, t) === 'desert');
    assert.equal(mercLv(1, slot), 40); assert.equal(mercLv(1, 0), 10);
    assert.equal(mercWhy({ d: '', ok: [], q: null }, 1, 20, [], slot), 'lv'); assert.equal(mercWhy({ d: '', ok: [], q: null }, 1, 20, [], 0), '');
  } else {
    assert.equal(cleanMerc({ d: 'x', ok: [def.id], q: { m: def.id, g: 'desert', n: 3, h: 1 } }).q, null, '닫힌 사막의 의뢰');
    assert.equal(cleanMerc({ d: 'x', ok: [], q: { m: 'vice', g: 'desert', n: 15, h: 1 } }).q, null, '닫힌 사막의 부단장 의뢰');
  }
}
// 직업 스킬: 모두 하나씩 · 한 차례에 한 몬스터가 같은 피해를 두 번 받지 않고 · max 마리까지 · 지난 차례 것은 안 됨
for (const m of MERC_ALL) {
  const S = MERC_SKILLS[m.job];
  assert.ok(S && (S.at ? S.power > 0 && S.max >= 1 && S.at.every((t, k) => !k || t > S.at[k - 1]) && S.at.at(-1) * 1000 < S.every : S.show || S.range), m.name);
}
assert.ok(MERC_SKILLS.priest.heal < healAmount(crossAtk(30), 'healAll'), '달래는 학생 사제보다 약하게');
{
  clock = REAL - (REAL % CYCLE) + VISIT_SLOT * 6;
  const S = MERC_SKILLS.ninja, no = mercSkillNo(f1, clock), ids = Array.from({ length: S.max + 1 }, (_, k) => `f${k + 1}`);
  for (const id of ids) room.monOwner.set(id, { sid: 's' });
  cast.length = 0;
  const hit = (id, n, k) => { const was = cast.length; on.mercHit(client, [f1, id, n, k]); return cast.length > was; };
  assert.ok(hit('f1', no, 0) && !hit('f1', no, 0) && hit('f1', no, 1), '같은 피해는 한 번');
  assert.equal(cast[0][1][4], Math.round(catDmg(MERCS[f1].lv) * S.power * 10));
  assert.deepEqual(ids.map((id) => hit(id, no, 2)), ids.map((_, k) => k < S.max), 'max 마리까지');
  for (const [n, k] of [[no + 1, 0], [no - 2, 0], [no, 9], [no, -1], [no, '0'], ['x', 0], [null, 0]]) assert.ok(!hit('f1', n, k), `${n}:${k}`);
  room.monFight.set('f2', { at: clock }); clock += S.every; assert.ok(!hit('f2', no + 1, 0) || clock - room.monFight.get('f2').at >= 8000); room.monFight.clear();
  assert.ok(hit('f1', mercSkillNo(f1, clock), 0), '다음 차례');
  assert.ok(!hit('f1', no, 1), '새 차례를 시작했으면 앞 차례 것은 안 됨');
  // 밤톨의 덫은 묶고, 물결의 아이스 애로우는 얼린다
  for (const [id, mon, at, key] of [['forest1', 's3', 11, 'bind'], ['swamp1', 'n3', 9, 'freeze']]) {
    const i = mercNo(id), D = MERC_SKILLS[MERCS[i].job];
    for (let t = 0; mercAt(i, clock).g === 'office' && t < 100; t++) clock += 60000;
    room.monOwner.set(mon, { sid: 's' }); cast.length = 0;
    on.mercHit(client, [i, mon, mercSkillNo(i, clock), D.at.length - 1]);
    assert.equal(cast[0]?.[1][at], D[key] * 10, id);
  }
}
// 달래의 회복: 다친 학생에게만 · 멀거나 쓰러졌으면 안 줌 · 한 차례에 한 번
{
  const i = mercNo('forest2'), aids = () => { cast.length = 0; tick(); return cast.filter(([t, m]) => t === 'mercCare' && m[0] === i).length; };
  const stand = () => { do clock += 1000; while (mercAt(i, clock).walk || mercAt(i, clock).g === 'office' || mercSkillNo(i, clock) === last); go(i); last = mercSkillNo(i, clock); };
  let last = -1;
  stand(); hpNow = 100; assert.equal(aids(), 0, '안 다쳤으면 쓰지 않는다');
  hpNow = 0; assert.equal(aids(), 0, '쓰러진 학생');
  hpNow = 50; p.x += 1200; assert.equal(aids(), 0, '10m 밖');
  go(i); assert.equal(aids(), 1); assert.deepEqual(cast.find(([t, m]) => m[0] === i)[1], [i, ['s']]); assert.equal(aids(), 0, '한 차례에 한 번');
  stand(); assert.equal(aids(), 1, '다음 차례');
  clock += 0; while (mercAt(i, clock).g !== 'office') clock += 1000;
  go(i); assert.equal(aids(), 0, '사무소에 들른 동안');
}
console.log('mercs ok');
