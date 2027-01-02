// 고양이 용병단 검사: node server/mercs.check.js
import assert from 'node:assert/strict';
import { MERC_ALL, MERCS, GROUNDS, MERC_ACTS, MERC_DAY, MERC_LEASH, AWAY_SLOTS, VICE_STAY, VISIT_SLOT, VISIT_STAY, mercAt, mercAway, mercGround, mercDay, mercWhy, mercQuest, mercCounts, mercActs, mercPick, mercStops, mercNext, mercSees, mercLv, cleanMerc, mercNo, MERC_SKILLS, mercSkillNo } from '../shared/mercs.js';
import { isBlocked, inField, PORTALS, FIELD_MOBS, FIELD_BOSS, MONSTERS, TOOLS, JOB2, TUT_STEPS, xpAt, toCm, xpNeed, WORLD, nearWater } from '../shared/world.js';
import { FOREST_MOBS, FOREST_BOSSES, inForest } from '../shared/forest.js';
import { SWAMP_MOBS, SWAMP_BOSSES, inSwamp } from '../shared/swamp.js';
import { inDesert, desertBlocked, DESERT_MOBS, DESERT_BOSSES } from '../shared/desert.js';
import { inMount, MOUNT_MOBS, MOUNT_BOSSES, mountZone } from '../shared/mountain.js';
import { DESERT_READY, MOUNT_READY } from '../shared/dungeon.js';
import { MERC_LOT, VISITS, roomAt } from '../shared/house.js';
import { MERC_ROUTES } from '../shared/merc-routes.js';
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
assert.equal(!!GROUNDS.desert, DESERT_READY); assert.equal(MERC_ALL.length, 12); assert.equal(MERCS.length, 8 + (DESERT_READY ? 2 : 0) + (MOUNT_READY ? 2 : 0));
// 설산도 열렸을 때만 · 사막보다 먼저 열리지 않는다 (먼저 열리면 설산 용병의 번호가 사막이 열릴 때 밀린다)
assert.equal(!!GROUNDS.mount, MOUNT_READY); assert.ok(DESERT_READY || !MOUNT_READY, '설산이 사막보다 먼저 열림');
assert.deepEqual(MERC_ALL.slice(-4).map((m) => m.id), ['desert1', 'desert2', 'mount1', 'mount2']);
assert.ok(MOUNT_MOBS.every((o, i) => GROUNDS.mount?.id.test(`i${i}`) ?? true) && !Object.values(GROUNDS).some((g) => g !== GROUNDS.mount && g.id.test('i3')), '설산 몬스터 번호는 i + 숫자');
assert.deepEqual(MERCS, MERC_ALL.slice(0, MERCS.length), '번호가 바뀌지 않는다');

// 자리: 순찰하는 내내 그 맵 안의 막히지 않은 곳 · 포탈·보스 싸움터 밖 · 둘레에 의뢰 몬스터가 산다
const MOBS = { field: FIELD_MOBS, forest: FOREST_MOBS, swamp: SWAMP_MOBS, desert: DESERT_MOBS, mount: MOUNT_MOBS };
const IN = { field: (x, z) => GROUNDS.field.in(x, z), forest: inForest, swamp: inSwamp, desert: inDesert, mount: inMount };
const ALL_BOSSES = [FIELD_BOSS, ...FOREST_BOSSES, ...SWAMP_BOSSES, ...DESERT_BOSSES, ...MOUNT_BOSSES];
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
    assert.ok(ALL_BOSSES.every((b) => Math.hypot(b.x - p.x, b.z - p.z) > b.arena), `${m.name} 보스 싸움터`);
  }
  for (const [g, [x, z]] of Object.entries(m.at ?? {})) {
    const near = MOBS[g].filter((o) => Math.hypot(o.x - x, o.z - z) < MERC_LEASH + 2);
    assert.ok(near.length, `${m.name} 둘레에 몬스터 없음`);
  }
});
// 도는 길: 사냥터 전체를 돌고(닫힌 사막·설산도), 내내 막히지 않은 곳만 · 서는 자리마다 몬스터가 있다. 여기서 걸리면 지도가 바뀐 것이니 node tools/merc-routes.js 로 길을 다시 만든다
const BOSSES = ALL_BOSSES;
assert.deepEqual(Object.keys(MERC_ROUTES), Object.keys(IN), '사냥터마다 길 하나 (닫힌 곳도)');
for (const [g, path] of Object.entries(MERC_ROUTES)) {
  const line = path.flatMap(([x, z], k) => { const [u, v] = path[(k + 1) % path.length], n = Math.ceil(Math.hypot(u - x, v - z) / 0.4); return Array.from({ length: n }, (_, i) => [x + (u - x) * i / n, z + (v - z) * i / n]); });
  for (const [x, z] of line) {
    assert.ok(IN[g](x, z) && !isBlocked(x, z, 0.4), `${g} 길이 막힘 ${x} ${z}`);
    assert.ok(PORTALS.every((q) => Math.hypot(q.x - x, q.z - z) > 4) && BOSSES.every((b) => Math.hypot(b.x - x, b.z - z) > b.arena), `${g} 길이 포탈·보스에 닿음 ${x} ${z}`);
  }
  for (const [x, z, stand] of path) if (stand) assert.ok(MOBS[g].some((o) => Math.hypot(o.x - x, o.z - z) < MERC_LEASH + 2), `${g} 서는 자리에 몬스터 없음 ${x} ${z}`);
  const calm = MOBS[g].filter((o) => BOSSES.every((b) => Math.hypot(b.x - o.x, b.z - o.z) > b.arena + 5)), met = calm.filter((o) => line.some(([x, z]) => Math.hypot(o.x - x, o.z - z) < 25));
  assert.ok(met.length > calm.length * (g === 'desert' || g === 'mount' ? 0.75 : 0.95), `${g} 몬스터 ${calm.length}마리 가운데 ${met.length}마리 곁만 지남`);
  for (const m of MERC_ALL) if (m.at?.[g]) assert.ok(line.some(([x, z]) => Math.hypot(m.at[g][0] - x, m.at[g][1] - z) < 5), `${m.name} 맡은 자리를 지나지 않음`);
}
// 설산 길: 세 단(눈밭·호수·봉우리)에 모두 서고, 절벽은 비탈길로만 넘는다 (막힌 곳을 안 지나는 것은 위에서 봤다)
{
  const stands = [0, 0, 0];
  for (const [x, z, stand] of MERC_ROUTES.mount) if (stand) stands[mountZone(x, z)]++;
  assert.ok(stands.every((n) => n >= 8), `설산 단마다 서는 자리 ${stands}`);
  const def = (id) => MERC_ALL.find((m) => m.id === id).at.mount;
  assert.deepEqual([mountZone(...def('mount1')), mountZone(...def('vice')), mountZone(...def('mount2'))], [0, 1, 2], '눈송이는 눈밭, 부단장은 호수, 고드름은 봉우리');
}
// 돌아다니기: 끊기지 않고 걷는다 · 한 사냥터에 있는 용병은 서로 떨어져 있다 · 한 시간이면 사냥터 끝에서 끝까지 다닌다
{
  let last = [];
  const span = MERCS.map(() => [Infinity, -Infinity]);
  for (let t = 0; t < 3600e3; t += 1000) {
    const at = MERCS.map((_, i) => mercAt(i, t));
    at.forEach((p, i) => {
      if (last[i]?.g === p.g) assert.ok(Math.hypot(p.x - last[i].x, p.z - last[i].z) < 1.6, `${MERCS[i].name} 순간이동`);
      if (p.g === MERCS[i].id.replace(/\d$/, '')) span[i] = [Math.min(span[i][0], p.x), Math.max(span[i][1], p.x)];
      if (p.g !== 'office') at.forEach((q, j) => { if (j > i && q.g === p.g) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 4, `${MERCS[i].name}·${MERCS[j].name} 겹침 ${t}`); });
    });
    last = at;
  }
  MERCS.forEach((m, i) => { if (m.rank === '용병') assert.ok(span[i][1] - span[i][0] > 100, `${m.name} ${span[i]}`); });
}
// 파견: 콩이만 빼고 모두 가끔 다른 사냥터로 · 사무소에 들른 뒤 이어서 AWAY_SLOTS 차례까지 · 한 사냥터의 둘이 함께 비우지 않는다 · 의뢰는 제 사냥터 것
{
  const n = MERCS.length - 1, seen = MERCS.map(() => new Set()), SLOTS = n * 60;
  let out = 0;
  for (let s = 0; s < SLOTS; s++) {
    const t = s * VISIT_SLOT + VISIT_STAY + 1000, away = MERCS.map((_, i) => mercAway(i, t));
    away.forEach((g, i) => {
      const p = mercAt(i, t), m = MERCS[i];
      assert.equal(!!p.away, !!g);
      if (!g) return;
      out++;
      seen[i].add(g);
      assert.ok(p.g === g && !m.at[g] && GROUNDS[g], m.name);
      assert.ok(m.at[mercGround(i, t)] && mercQuest(i, 40, [], t).g === mercGround(i, t), '파견 가서도 제 사냥터 의뢰');
      assert.ok(Array.from({ length: AWAY_SLOTS }, (_, k) => (((s - k) % n) + n) % n === i - 1).some(Boolean), '들른 뒤에만'); // 맨 처음 차례(s 0)의 앞 차례는 맨 끝 용병 것
      assert.equal(mercAt(i, t, false).g, g, '사무소가 없어도 간다');
    });
    for (const g of Object.keys(GROUNDS)) assert.ok(MERCS.some((m, i) => m.rank === '용병' && m.at[g] && !away[i]), `${g} 를 비움`);
  }
  MERCS.forEach((m, i) => assert.equal(seen[i].size, m.rank === '용병' && !m.stay ? Object.keys(GROUNDS).length - 1 : 0, `${m.name} 파견 간 곳`));
  assert.deepEqual(MERC_ALL.filter((m) => m.stay).map((m) => m.id), ['field1']);
  assert.ok(out > SLOTS * 0.3 && out < SLOTS * 1.2, `파견 ${out}/${SLOTS}`);
}
// 의뢰: 용병마다 다섯 가지 · 서로 다르다 · 싸우지 않는 일과 싸우는 일이 함께 · 일일 퀘스트가 세는 이름·도구 · 그 사냥터에서 할 수 있다
{
  for (const [k, a] of Object.entries(MERC_ACTS)) if (k !== 'see') assert.ok(DAILY[k] && DAILY[k].need === a.need, `${k} 이름·도구`);
  const SPOT = { chop: WORLD.trees, mine: WORLD.rocks, flower: WORLD.flowers };
  const wet = (g, [x, z]) => { for (let r = 0; r < (g === 'mount' ? 260 : 160); r += 2) for (let a = 0; a < 6.28; a += 0.1) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (IN[g](px, pz) && nearWater(px, pz, 1.6) && !isBlocked(px, pz, 0.4)) return true; } return false; };
  for (const m of MERC_ALL) {
    const { list } = m.q;
    assert.equal(list.length, 5, `${m.name} 다섯 가지`);
    assert.equal(new Set(list.map((d) => JSON.stringify(d))).size, 5, `${m.name} 겹치는 의뢰`);
    assert.ok(list.filter((d) => d.act && d.act !== 'dg').length >= 2 && list.some((d) => !d.act), `${m.name} 생활·사냥 섞임`);
    assert.ok(list.some((d) => !MERC_ACTS[d.act]?.need), `${m.name} 도구 없이 할 수 있는 것`);
    for (const d of list) {
      assert.ok(d.n > 0 && (!d.act || MERC_ACTS[d.act]) && (d.act === 'see') === !!d.stops, m.name);
      for (const [g, at] of Object.entries(m.at ?? {})) {
        if (SPOT[d.act]) assert.ok(SPOT[d.act].filter((o) => IN[g](o.x, o.z)).length >= 50, `${m.name} ${g} ${d.act} 자리`);
        if (d.act === 'fish') assert.ok(wet(g, at), `${m.name} ${g} 물가`);
        for (const k of d.kinds ?? []) assert.ok(MONSTERS[k] && MOBS[g].filter((o) => o.kind === k).length >= 5, `${m.name} ${k}`);
        if (!d.stops) continue;
        const stops = Array.isArray(d.stops) ? d.stops : d.stops[g];
        assert.equal(stops.length, d.n, `${m.name} ${g} 둘러볼 곳`);
        for (const s of stops) assert.ok(IN[g](s.x, s.z) && s.r >= 10 && Array.from({ length: 24 }, (_, k) => (k * Math.PI) / 12).some((a) => { const x = s.x + Math.cos(a) * (s.r - 1), z = s.z + Math.sin(a) * (s.r - 1); return IN[g](x, z) && !isBlocked(x, z, 0.4); }), `${s.name} 둘레에 설 곳`);
        for (const [k, s] of stops.entries()) if (k) assert.ok(Math.hypot(s.x - stops[k - 1].x, s.z - stops[k - 1].z) > s.r + stops[k - 1].r, `${m.name} ${s.name} 앞 자리와 겹침`);
        for (const [id, x, z] of MERC_ALL.filter((o) => o.id !== 'vice' && o.at).map((o) => [o.name, ...Object.values(o.at)[0]])) for (const s of stops) if (s.name.includes(id)) assert.ok(s.x === x && s.z === z, `${s.name} 자리`);
      }
    }
  }
  for (const g of ['forest', 'swamp']) assert.ok(WORLD.flowers.filter((o) => IN[g](o.x, o.z)).every((o) => o.m), `${g} 에서 꺾이는 것은 모두 버섯`);
  assert.ok(WORLD.flowers.filter((o) => IN.field(o.x, o.z)).every((o) => !o.m), '들판에서 꺾이는 것은 모두 꽃');
  assert.ok(WORLD.flowers.filter((o) => IN.mount(o.x, o.z)).every((o) => o.m === 'winter_berry'), '설산에서 꺾이는 것은 모두 겨울딸기');
  assert.deepEqual(['field', 'forest', 'mount'].map((g) => MERC_ACTS.flower.text(5, g)), ['꽃 5개 꺾기', '버섯 5개 따기', '겨울딸기 5개 따기']);
}
// 날마다 무작위로: 그날은 그대로 · 이틀 이어 같은 것이 없다 · 닷새면 다섯 가지가 모두 · 용병마다 차례가 다르다 · 도구가 없으면 할 수 있는 것만
{
  const ALL = ['axe', 'pickaxe', 'rod', 'net'], NOON = Date.parse('2026-12-28T03:00:00Z'), DAY = 86400e3;
  const runs = MERCS.map((m, i) => {
    if (m.id === 'vice') return ''; // 사냥터마다 따로 (아래)
    const run = Array.from({ length: 200 }, (_, d) => mercPick(i, ALL, NOON + d * DAY));
    assert.ok(run.every((k, d) => !d || k !== run[d - 1]), `${m.name} 이틀 이어 같은 의뢰`);
    for (let k = 0; k < 5; k++) assert.equal(run.filter((v) => v === k).length, 40, `${m.name} 고르게`);
    for (let h = -11; h <= 11; h++) assert.equal(mercPick(i, ALL, NOON + h * 3600e3), run[0], '그날은 그대로');
    for (let d = 0; d < 50; d++) assert.ok(!MERC_ACTS[m.q.list[mercPick(i, [], NOON + d * DAY)].act]?.need, `${m.name} 도구 없는 학생`);
    return run.join('');
  });
  assert.equal(new Set(runs).size, runs.length, '용병마다 다른 차례');
  const per = {};
  for (let t = NOON - 12 * 3600e3 + 1; t < NOON + 11 * 3600e3; t += VICE_STAY) (per[mercGround(1, t)] ??= new Set()).add(mercPick(1, ALL, t));
  assert.ok(Object.values(per).every((v) => v.size === 1), '부단장도 한 사냥터에서는 그날 그대로');
}
assert.equal(new Set(Object.keys(GROUNDS).map((_, k) => mercGround(1, k * VICE_STAY))).size, Object.keys(GROUNDS).length, '부단장은 모든 사냥터를 돈다');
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
    if (i) assert.ok(GROUNDS[mercQuest(i, 40, [], t).g], '들른 용병의 의뢰');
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
const force = (k) => { const q = who.mc.q, def = MERCS[mercNo(q.m)].q.list[k]; Object.assign(q, { k, n: def.n, h: 0 }); return q; }; // 받은 의뢰를 그 용병의 k 번째 것으로 (날짜와 상관없이 검사하게)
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
p.own = 'axe,pickaxe';
go(f1);
on.mercTake(client, f1);
assert.equal(who.mc.q.k, mercPick(f1, ['axe', 'pickaxe'], clock), '화면과 같은 의뢰');
const q = force(0);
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
force(0);
kill('dotori', 's3'); kill('haak', 'w3'); kill('haak', 'd3'); kill('haak', undefined); room.daily('s', 'chop');
assert.equal(who.mc.q.h, 0, '다른 곳 몬스터·생활은 안 셈');
kill('nalgae', 'f1'); assert.equal(who.mc.q.h, 0);
kill('kkakkak', 'f1'); assert.equal(who.mc.q.h, 1);
go(cap);
on.mercTake(client, cap);
assert.equal(who.mc.q.m, 'captain', '하던 의뢰를 바꾼다');
force(0); kill('haak', 'f1'); assert.equal(who.mc.q.h, 0); kill('chul', 'b0'); assert.equal(who.mc.q.h, 1);
// 단장의 다른 의뢰: 어디서 해도 센다 · 센 몬스터만
force(1); room.daily('s', 'dg'); assert.equal(who.mc.q.h, 1, '던전 보스');
force(2); room.daily('s', 'mon', 1, ['haak', 14, 'f1']); kill('haak', 'd3'); assert.equal(who.mc.q.h, 0, '약한 몬스터·던전 몬스터');
room.daily('s', 'mon', 1, ['haak', 15, 'f1']); room.daily('s', 'mon', 1, ['dotori', 22, 's3']); assert.equal(who.mc.q.h, 2);
force(3); p.x = 0; p.z = 0; room.daily('s', 'mine'); room.daily('s', 'chop'); assert.equal(who.mc.q.h, 1, '마을 바위도');
go(cap);
// 하루 몫 · 날이 바뀜 · 저장
assert.equal(mercWhy({ d: '', ok: ['a', 'b', 'c'].slice(0, MERC_DAY), q: null }, f1, 30, ['axe']), 'day');
for (const i of MERCS.keys()) assert.equal(mercWhy({ d: '', ok: [], q: null }, i, 60, []), '', '도구가 없어도 할 일이 있다');
assert.equal(mercWhy({ d: '', ok: [], q: null }, cap, 10, []), 'lv');
assert.deepEqual(mercDay({ d: '2000-01-01', ok: ['captain'], q }, '2000-01-02'), { d: '2000-01-02', ok: [], q }, '날이 바뀌어도 맡은 의뢰는 남는다');
assert.deepEqual(cleanMerc(structuredClone(who.mc)), who.mc);
for (const bad of [null, {}, { d: 1 }, { d: 'x', ok: 'y' }]) assert.deepEqual(cleanMerc(bad).ok, []);
assert.equal(cleanMerc({ d: 'x', ok: ['captain', 'captain', 'zz'], q: { m: 'field1', g: 'swamp' } }).q, null);
assert.equal(mercCounts({ ...mercQuest(cap, 30, [], 0), k: 0 }, 'chul', 'f0'), false);
// 용병이 때리기: 그 몬스터를 맡은 화면이 보낸 것만 · 학생이 싸우는 몬스터는 건드리지 않음 · 너무 잦으면 무시
on.mercHit(client, [f1, 'f1']); assert.equal(cast.length, 0);
room.monOwner.set('f1', { sid: 's' }); room.monOwner.set('s1', { sid: 's' });
on.mercHit(client, [f1, 's1']); assert.equal(cast.length, 0, '다른 사냥터 몬스터');
room.monFight.set('f1', { at: Date.now() }); on.mercHit(client, [f1, 'f1']); assert.equal(cast.length, 0, '학생이 싸우는 중');
room.monFight.clear(); on.mercHit(client, [f1, 'f1']); on.mercHit(client, [f1, 'f1']); assert.equal(cast.length, 1); assert.equal(cast[0][1][0], `merc:${f1}`, '누가 쳤는지 알려 몬스터가 그 용병에게 덤빈다');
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
// 이야기하는 동안 돌던 길을 멀리 가 버려도 그 자리에서 받을 수 있다 · 지나간 적 없는 곳에서는 안 된다
{
  clock = REAL - (REAL % CYCLE) + VISIT_SLOT * 6;
  who.mc = null; go(f1);
  const a = mercAt(f1, clock); clock += 4 * 60000; const b = mercAt(f1, clock);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 12, '멀리 감');
  on.mercTake(client, f1); assert.equal(who.mc.q?.m, 'field1');
  who.mc = null; clock += 15 * 60000; clock = clock - (clock % CYCLE) + VISIT_SLOT * 7; go(f1);
  // 먼 곳: 얼마 전 지나간 길에서도 떨어진 자리 (용병이 사냥터 전체를 돌아서, 그냥 150m 옆은 방금 지나온 길 위일 수 있다)
  const trail = Array.from({ length: 181 }, (_, k) => mercAt(f1, clock - k * 5000)), far = Array.from({ length: 36 }, (_, k) => [p.x + toCm(150 * Math.cos(k * Math.PI / 18)), p.z + toCm(150 * Math.sin(k * Math.PI / 18))]).find(([x, z]) => trail.every((q) => Math.hypot(toCm(q.x) - x, toCm(q.z) - z) > toCm(40)));
  assert.ok(far, '시험할 먼 자리'); [p.x, p.z] = far; on.mercTake(client, f1); assert.ok(!who.mc?.q, '먼 곳');
}
// 생활 의뢰: 모두 제 사냥터에서만 센다
for (const [i, m] of MERCS.entries()) for (const [k, d] of m.q.list.entries()) if (d.act && m.at) for (const g of Object.keys(m.at)) {
  const q2 = { ...mercQuest(i, 40, [], 0), k, g }, [x, z] = m.at[g];
  if (!GROUNDS[g]) continue;
  assert.ok(mercActs(q2, d.act, x, z) && !mercActs(q2, d.act, 0, 0) && !mercActs(q2, 'boss', x, z) && !mercCounts(q2, 'haak', 'f1', 19), m.name);
}
// 예전에 받아 둔 의뢰: 몇째인지(k) 없으면 첫째 것 · 한 만큼은 그대로, 목표만 새것으로 · 이상한 k 도 첫째 것
for (const k of [undefined, 9, -1, '1', 'length', null]) assert.deepEqual(cleanMerc({ d: 'x', ok: [], q: { m: 'forest2', k, g: 'forest', n: 8, h: 7, xp: 5, c: 5 } }).q, { m: 'forest2', k: 0, g: 'forest', n: 5, h: 5, xp: 5, c: 5 });
assert.equal(cleanMerc({ d: 'x', ok: [], q: { m: 'forest2', k: 4, g: 'forest', h: 7 } }).q.n, 25);
// 둘러보기: 정해진 차례로만, 서버가 잰 자리로 센다
const tour = (i, k) => {
  force(k);
  const q3 = who.mc.q, stops = mercStops(q3), at = (s) => { p.x = toCm(s.x); p.z = toCm(s.z); on.mercSee(client); };
  at(stops[1]); at(stops[2]); assert.equal(q3.h, 0, '차례가 아닌 곳');
  stops.forEach((s, n) => { assert.equal(mercNext(q3), s); at(s); at(s); assert.equal(q3.h, n + 1, s.name); });
  assert.ok(!mercNext(q3) && !mercSees(q3, stops[2].x, stops[2].z));
  assert.deepEqual(cleanMerc(structuredClone(who.mc)), who.mc);
};
for (const [i, m] of MERCS.entries()) for (const [k, d] of m.q.list.entries()) if (d.act === 'see' && !m.at.desert && !m.at.mount) { who.mc = null; p.xp = Math.max(p.xp, xpAt(m.q.lv)); go(i); on.mercTake(client, i); assert.equal(who.mc.q?.m, m.id); tour(i, k); }
for (const g of Object.keys(GROUNDS)) { // 부단장은 사냥터마다 다른 곳
  for (let t = 0; mercAt(1, clock).g !== g && t < 200; t++) clock += 60000;
  who.mc = null; p.xp = xpAt(52); go(1); on.mercTake(client, 1); assert.equal(who.mc.q.g, g); tour(1, 4);
}
// 사막 의뢰는 Lv 40부터 (부단장도)
{
  const def = MERC_ALL.find((m) => m.id === 'desert1'), i = mercNo(def.id);
  if (DESERT_READY) {
    who.mc = null; p.xp = xpAt(39); go(i);
    on.mercTake(client, i); assert.equal(who.mc.q, null, 'Lv 39 는 못 받음');
    p.xp = xpAt(42); on.mercTake(client, i);
    tour(i, 0);
    const slot = Object.keys(GROUNDS).map((_, k) => k * VICE_STAY).find((t) => mercGround(1, t) === 'desert');
    assert.equal(mercLv(1, slot), 40); assert.equal(mercLv(1, 0), 10);
    assert.equal(mercWhy({ d: '', ok: [], q: null }, 1, 20, [], slot), 'lv'); assert.equal(mercWhy({ d: '', ok: [], q: null }, 1, 20, [], 0), '');
  } else {
    assert.equal(cleanMerc({ d: 'x', ok: [def.id], q: { m: def.id, g: 'desert', n: 3, h: 1 } }).q, null, '닫힌 사막의 의뢰');
    assert.equal(cleanMerc({ d: 'x', ok: [], q: { m: 'vice', g: 'desert', n: 15, h: 1 } }).q, null, '닫힌 사막의 부단장 의뢰');
  }
}
// 설산 의뢰는 Lv 50부터 (부단장도) · 고드름은 Lv 55부터 · 설산 몬스터만 센다 · 닫혀 있으면 설산 의뢰도 용병도 없다
{
  const ids = ['mount1', 'mount2'], defs = ids.map((id) => MERC_ALL.find((m) => m.id === id));
  assert.deepEqual(defs.map((m) => [m.name, m.job, m.tool, m.q.lv]), [['눈송이', 'long', 'longBow', 50], ['고드름', 'exorcist', 'woodMace', 55]]);
  if (MOUNT_READY) {
    for (const [n, def] of defs.entries()) {
      const i = mercNo(def.id), see = def.q.list.findIndex((d) => d.act === 'see'), hunt = def.q.list.findIndex((d) => d.kinds);
      for (let t = 0; mercAt(i, clock).g !== 'mount' && t < 400; t++) clock += 60000; // 사무소·파견 간 동안은 빼고
      who.mc = null; p.xp = xpAt(def.q.lv - 1); go(i);
      on.mercTake(client, i); assert.equal(who.mc.q, null, `${def.name} Lv ${def.q.lv - 1} 은 못 받음`);
      p.xp = xpAt(def.q.lv + 2); on.mercTake(client, i); assert.equal(who.mc.q?.g, 'mount');
      assert.equal(who.mc.q.xp, Math.round(xpNeed(def.q.lv + 2) * 0.2), '설산 의뢰 보상은 Lv60 까지로 셈');
      tour(i, see);
      force(hunt); const kind = def.q.list[hunt].kinds[0];
      kill(kind, 'e3'); kill(kind, 'f3'); kill('haak', 'i3'); assert.equal(who.mc.q.h, 0, '다른 사냥터·다른 종류');
      kill(kind, 'i3'); assert.equal(who.mc.q.h, 1, '설산 몬스터');
      if (!n) { force(def.q.list.findIndex((d) => d.act === 'flower')); p.x = 0; p.z = 0; room.daily('s', 'flower'); assert.equal(who.mc.q.h, 0, '마을 꽃은 안 셈'); go(i); room.daily('s', 'flower'); assert.equal(who.mc.q.h, 1, '설산 겨울딸기'); }
    }
    const slot = Object.keys(GROUNDS).map((_, k) => k * VICE_STAY).find((t) => mercGround(1, t) === 'mount');
    assert.equal(mercLv(1, slot), 50);
    assert.equal(mercWhy({ d: '', ok: [], q: null }, 1, 45, [], slot), 'lv'); assert.equal(mercWhy({ d: '', ok: [], q: null }, 1, 50, [], slot), '');
  } else {
    for (const id of ids) assert.equal(mercNo(id), -1, '닫힌 설산의 용병');
    assert.equal(cleanMerc({ d: 'x', ok: ['mount1'], q: { m: 'mount1', g: 'mount', n: 3, h: 1 } }).q, null, '닫힌 설산의 의뢰');
    assert.deepEqual(cleanMerc({ d: 'x', ok: ['mount1', 'field1'], q: null }).ok, ['field1'], '닫힌 설산 용병은 마친 목록에서도 뺀다');
    assert.equal(cleanMerc({ d: 'x', ok: [], q: { m: 'vice', g: 'mount', n: 15, h: 1 } }).q, null, '닫힌 설산의 부단장 의뢰');
    assert.ok(MERCS.every((m, i) => [0, 1, 2, 3, 4, 5].every((k) => mercAt(i, k * VICE_STAY + VISIT_STAY + 1000).g !== 'mount')), '닫힌 설산에는 아무도 가지 않는다');
  }
}
// 설산 용병의 스킬: 눈송이는 모았다가 한 마리에게 세게, 고드름은 내려찍은 둘레 여럿에게
assert.ok(MERC_SKILLS.long.aim > 0 && MERC_SKILLS.long.max === 1 && MERC_SKILLS.long.power > MERC_SKILLS.frost.power && MERC_SKILLS.exorcist.max > MERC_SKILLS.knight.max && MERC_SKILLS.exorcist.r > MERC_SKILLS.knight.r);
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
    for (let t = 0; mercAt(i, clock).g !== id.slice(0, -1) && t < 200; t++) clock += 60000; // 사무소·파견 간 동안은 빼고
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
