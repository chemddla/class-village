// 고양이 이야기 검사: node server/tales.check.js
import assert from 'node:assert/strict';
import { TALES, TALE_BY_ID, taleXp, taleOf, taleSay, cleanTales, taleNew } from '../shared/tales.js';
import { CATS } from '../shared/cats.js';
import { DAILY } from '../shared/daily.js';
import { LOOT_BY_ID } from '../shared/loot.js';
import { MAIN_QUEST, MAIN_ALL, MONSTERS, FIELD_MOBS, FRUITS, TUT_STEPS, WORLD, isBlocked, mainFirst, xpAt, xpNeed, toCm } from '../shared/world.js';
import { FOREST_MOBS, inForest } from '../shared/forest.js';
import { SWAMP_MOBS, inSwamp } from '../shared/swamp.js';
import { DESERT_MOBS } from '../shared/desert.js';
import { MERC_ACTS } from '../shared/mercs.js';
import { TALE_TALKS, taleStepText, HOME_TALES, DAILY_TALES, dailyTale } from '../client/src/cat-tales.js';
import { HOME_QUESTS } from '../shared/house.js';
import { setupTales } from './tales.js';
import { setupDaily } from './daily.js';

// 자료: 메인에 안 나오는 고양이가 부탁하고, 열리는 레벨은 앞 장과 다음 장 사이, 할 일은 그 레벨이 갈 수 있는 곳에
const mobs = [...FIELD_MOBS, ...FOREST_MOBS, ...SWAMP_MOBS, ...DESERT_MOBS];
const main = new Set(MAIN_ALL.map((c) => c.cat)); // 아직 안 열린 사막 장까지
assert.equal(new Set(TALES.map((t) => t.id)).size, TALES.length);
assert.deepEqual(Object.keys(TALE_TALKS), TALES.map((t) => t.id), '대사가 모두 있음');
for (const t of TALES) {
  const L = TALE_TALKS[t.id];
  assert.ok(CATS.some((c) => c.coat === t.cat) && !main.has(t.cat), `${t.id} 고양이`);
  assert.ok(t.lv >= MAIN_QUEST[t.ch - 1].lv && t.lv < MAIN_QUEST[t.ch].lv, `${t.id} Lv${t.lv} 은 ${t.ch}장과 다음 장 사이`);
  assert.equal(L.steps.length, t.steps.length);
  assert.deepEqual(Object.keys(L.meet ?? {}).map(Number), t.steps.flatMap((st, k) => (st.meet ? [k] : [])), `${t.id} 만나는 단계 대사`);
  for (const l of [L.take, L.wait, L.done]) assert.ok(l.length && l.every((s) => s && s.length <= 40), l.join(' / '));
  for (const l of [...L.take, ...L.wait, ...L.done]) assert.ok(l.includes('냥') || l === '…', l);
  t.steps.forEach((st, k) => {
    assert.ok(taleStepText(st) && !taleStepText(st).includes('undefined'), taleStepText(st));
    const kinds = [...(st.kinds ?? []), ...Object.keys(st.give ?? {}).filter((id) => LOOT_BY_ID[id]).map((id) => LOOT_BY_ID[id].mon)];
    for (const kind of kinds) { const at = mobs.filter((m) => m.kind === kind); assert.ok(MONSTERS[kind] && at.length >= 6 && Math.min(...at.map((m) => m.lv)) <= t.lv + 2, `${t.id} ${kind}`); }
    if (st.give) { assert.equal(k, t.steps.length - 1, '가져다주기는 맨 끝'); assert.ok(Object.keys(st.give).every((id) => LOOT_BY_ID[id] || FRUITS.includes(id))); }
    if (st.act) assert.ok(DAILY[st.act] && MERC_ACTS[st.act]);
    if (st.meet) { // 찾아갈 고양이: 부탁한 고양이가 아닌 마을 고양이 · 거는 말과 대답이 있다
      const M = L.meet?.[k];
      assert.ok(CATS.some((c) => c.coat === st.meet) && st.meet !== t.cat, `${t.id} 만날 고양이`);
      assert.ok(M?.ask && M.say.length >= 3 && M.say.every((s) => s.length <= 40 && s.includes('냥')), `${t.id} ${k}단계 만나는 대사`);
    }
    if (st.go) { let ok = 0; for (let a = 0; a < 24; a++) ok += !isBlocked(st.go[0] + Math.cos(a) * (st.go[2] - 2), st.go[1] + Math.sin(a) * (st.go[2] - 2), 0.5); assert.ok(ok >= 6, `${st.at} 둘레에 설 수 있음`); }
  });
}
for (const t of TALES) for (const id of Object.keys(t.steps.at(-1).give ?? {})) if (FRUITS.includes(id)) assert.ok(WORLD.fruitKinds.filter((f) => f === id).length >= 8, `${id} 나무가 넉넉함`);
// 분량: 장 사이마다 이야기만으로는 다음 장에 닿지 않는다 (일일·용병단도 함께)
for (let ch = 6; ch < MAIN_QUEST.length; ch++) {
  const sum = TALES.filter((t) => t.ch === ch).reduce((a, t) => a + taleXp(t), 0), gap = xpAt(MAIN_QUEST[ch].lv) - xpAt(MAIN_QUEST[ch - 1].lv);
  assert.ok(sum <= gap * 0.35, `${ch}장 뒤 이야기 ${sum} / ${gap}`);
}

// 방 흉내
const on = {}, sent = [];
const pos = CATS.map((_, i) => ({ x: i * 20, z: 0 }));
const p = { xp: xpAt(15), mq: mainFirst(6), own: 'rod', c: 0, bl: 0, bag: new Map(), sk: '', job: '', qk: 0, pk: 0, tut: 0, x: 0, z: 0 };
const who = {};
let saves = 0;
const client = { sessionId: 's', send: (t, m) => sent.push([t, structuredClone(m)]) };
const room = { who: new Map([['s', who]]), state: { players: new Map([['s', p]]) }, clients: [client], onMessage: (t, f) => { on[t] = f; }, cats: { pos }, saveOf: () => saves++ };
setupDaily(room);
setupTales(room);
const no = (coat) => CATS.findIndex((c) => c.coat === coat);
const go = (x, z) => { p.x = toCm(x); p.z = toCm(z); };
const cat = (coat) => go(pos[no(coat)].x + 1, 0);
const talk = (id) => on.taleTalk(client, id);
on.tale(client);
assert.deepEqual(sent.pop(), ['tale', taleNew()], '튜토리얼 전에도 진행은 알려 준다');
cat('british');
talk('cake');
assert.ok(!who.tl?.q.cake, '튜토리얼 전에는 못 받음');
p.tut = TUT_STEPS;
for (const bad of ['nope', '__proto__', 3, null, undefined]) talk(bad);
go(900, 900); talk('cake'); assert.ok(!who.tl.q.cake, '멀면 못 받음');
cat('british'); p.mq = mainFirst(6) - 1; talk('cake'); assert.ok(!who.tl.q.cake, '앞 장을 마쳐야');
p.mq = mainFirst(6); p.xp = xpAt(15) - 1; talk('cake'); assert.ok(!who.tl.q.cake, '레벨이 되어야');
p.xp = xpAt(15);
assert.ok(room.taleWaits('s', no('british')) && !room.taleWaits('s', no('cheese')));
talk('cake'); talk('cake');
assert.deepEqual(who.tl.q.cake, [0, 0]);
talk('cake2'); assert.ok(!who.tl.q.cake2, '앞 이야기를 마쳐야 다음 이야기');
// 가져다주기: 모자라면 그대로, 다 모으면 그만큼만 나간다 · 보상은 한 번만
p.bag.set('loot_fluff', 7); p.bag.set('peach', 1);
talk('cake'); assert.equal(p.xp, xpAt(15), '모자라면 보상 없음');
p.bag.set('peach', 2);
talk('cake'); talk('cake');
assert.deepEqual([p.xp - xpAt(15), who.tl.ok, p.bag.get('loot_fluff'), p.bag.has('peach')], [Math.round(xpNeed(15) * 0.25), ['cake'], 2, false]);
assert.ok(sent.some(([t, m]) => t === 'taleGot' && m[0] === 'cake') && saves === 2);
// 생활: 어디서나 (고등어) · 정한 곳에서만 (브숏 둘째 이야기)
p.xp = xpAt(40); p.mq = 255;
cat('gray'); talk('rod');
for (let k = 0; k < 9; k++) room.daily('s', 'fish');
assert.deepEqual(who.tl.q.rod, [1, 0]);
talk('rod');
cat('british'); talk('cake2');
room.daily('s', 'fish'); assert.deepEqual(who.tl.q.cake2, [0, 0], '마을 물고기는 안 셈');
const F = WORLD.trees.find((o) => inForest(o.x, o.z)), M = WORLD.trees.find((o) => inSwamp(o.x, o.z));
go(F.x, F.z); room.daily('s', 'fish'); assert.deepEqual(who.tl.q.cake2, [0, 0]);
go(M.x, M.z); room.daily('s', 'fish'); assert.deepEqual(who.tl.q.cake2, [0, 1]);
// 가 보기 → 몬스터 (턱시도 둘째 이야기) · 여럿을 함께 센다
cat('black'); talk('keys');
room.daily('s', 'mon', 1, ['kkakkak', 4, 'v3']); room.daily('s', 'mon', 1, ['kkakkak', 4]);
assert.deepEqual(who.tl.q.keys, [0, 0], '마을 둘레의 Lv4 깍깍이는 안 셈');
for (let k = 0; k < 8; k++) { room.daily('s', 'mon', 1, ['ikki', 28, 's1']); room.daily('s', 'mon', 1, ['kkakkak', 17, 'f1']); }
talk('keys'); assert.ok(who.tl.ok.includes('keys'));
talk('keys2'); on.taleGo(client, 'keys2');
assert.deepEqual(who.tl.q.keys2, [0, 0], '마을에서는 안 됨');
room.daily('s', 'mon', 1, ['ikki', 28, 's1']); assert.deepEqual(who.tl.q.keys2, [0, 0], '가 보기 전에는 안 셈');
go(...TALE_BY_ID.keys2.steps[0].go); on.taleGo(client, 'nope'); on.taleGo(client, 'keys2');
assert.deepEqual(who.tl.q.keys2, [1, 0]);
for (let k = 0; k < 9; k++) room.daily('s', 'mon', 1, ['ikki', 28, 's1']);
assert.deepEqual(who.tl.q.keys2, [2, 0]);
cat('black'); talk('keys2');
assert.equal(taleOf(who.tl, 'black')?.id, 'keys3', '턱시도 셋째 이야기');
// 찾아가 말 걸기 (턱시도 셋째 이야기: 벵갈): 그 고양이 곁에서만 넘어가고, 그 전에는 다음 단계를 세지 않는다
talk('keys3');
assert.ok(room.taleWaits('s', no('bengal')), '찾아갈 고양이는 깨울 수 있다');
p.bag.set('loot_tape', 5); on.taleMeet(client, 'keys3'); talk('keys3');
assert.deepEqual(who.tl.q.keys3, [0, 0], '턱시도 곁에서는 안 넘어감');
for (const bad of ['nope', '__proto__', 3, null]) on.taleMeet(client, bad);
cat('bengal'); on.taleMeet(client, 'keys3'); on.taleMeet(client, 'keys3');
assert.deepEqual(who.tl.q.keys3, [1, 0]);
assert.ok(!who.tl.ok.includes('keys3'));
cat('black'); talk('keys3');
assert.ok(who.tl.ok.includes('keys3') && !p.bag.has('loot_tape'));
assert.equal(taleOf(who.tl, 'black'), undefined, '턱시도 이야기는 끝');
// 모두 끝까지 할 수 있다
p.xp = Math.max(p.xp, xpAt(50)); // 사막 부탁까지
for (const t of TALES) {
  if (who.tl.ok.includes(t.id)) continue;
  cat(t.cat); talk(t.id);
  for (const st of t.steps) {
    if (st.give) for (const [id, n] of Object.entries(st.give)) p.bag.set(id, n);
    if (st.go) { go(...st.go); on.taleGo(client, t.id); }
    if (st.meet) { cat(st.meet); on.taleMeet(client, t.id); }
    if (st.kinds) for (let k = 0; k < st.n; k++) room.daily('s', 'mon', 1, [st.kinds[0], 35, st.g === 'desert' ? 'e1' : 's1']);
    if (st.act) { const o = st.g === 'swamp' ? M : st.g === 'field' ? FIELD_MOBS[0] : F; go(o.x, o.z); for (let k = 0; k < st.n; k++) room.daily('s', st.act); }
  }
  cat(t.cat); talk(t.id);
  assert.ok(who.tl.ok.includes(t.id), t.id);
}
assert.deepEqual([who.tl.q, new Set(who.tl.ok).size], [{}, TALES.length]);
// 저장
assert.deepEqual(cleanTales(JSON.parse(JSON.stringify(who.tl))).ok.length, TALES.length);
for (const bad of [null, undefined, 3, 'x', [], { ok: 'cake', q: 4 }, { q: { nope: [1, 1] } }]) assert.deepEqual(cleanTales(bad), taleNew());
assert.deepEqual(cleanTales({ ok: ['cake', 'cake', 'x'], q: { cake: [0, 0], rod: [0, 99], keys2: [9, 5], nap: [1, 3], hat: 'x' } }), { ok: ['cake'], q: { rod: [0, 4], keys2: [2, 0], nap: [1, 3] } });
assert.equal(taleSay(taleNew(), TALES[0], { lv: 14, ch: 13, bag: new Map() }), '');
// 집 꾸미기 · 일일 퀘스트의 이야기: 단계·종류마다 빠짐없이
assert.equal(HOME_TALES.length, HOME_QUESTS.length);
for (const h of HOME_TALES) assert.ok(h.tale && h.done && !h.done.includes('「') === !h.done.includes('」'));
assert.deepEqual(Object.keys(DAILY_TALES).sort(), Object.keys(DAILY).sort());
for (const k of Object.keys(DAILY)) for (const d of ['2027-01-01', '2027-01-02']) assert.ok(dailyTale(k, d).includes('냥'), k);
assert.notEqual(dailyTale('fish', '2027-01-01'), dailyTale('fish', '2027-01-02'), '날마다 번갈아');
console.log(`고양이 이야기 통과 (${TALES.length}개 · 찾아가는 단계 ${TALES.flatMap((t) => t.steps).filter((s) => s.meet).length}개)`);
