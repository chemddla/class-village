// 파티 던전 입장 검사: node server/dungeon.check.js (저장은 임시 폴더에)
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'dungeon-check-'));
const { setupDungeon } = await import('./dungeon.js');
const { setupParty } = await import('./party.js');
const { DG_ASK_TIME, dgSlot, dgEntryLv } = await import('../shared/dungeon.js');
const { dgGateOf, toCm, fromCm, xpAt } = await import('../shared/world.js');

let now = Date.now();
Date.now = () => now;
// a(파티장)·b·c 가 한 파티로 포탈 앞에 서 있는 방 · d 는 파티가 없다
function world() {
  const on = {}, ticks = [], sent = [], players = new Map(), clients = [], g = dgGateOf(0);
  for (const sid of 'abcd') {
    players.set(sid, { name: sid, color: 0, x: toCm(g.x), z: toCm(g.z), r: 0, c: 100000, xp: xpAt(dgEntryLv(0, 0)), dc: 0 });
    clients.push({ sessionId: sid, send: (t, m) => sent.push([sid, t, m]) });
  }
  const room = { classCode: '', village: { built: {}, work: {} }, state: { players }, clients, who: new Map(), monFight: new Map(), onMessage: (t, f) => { on[t] = f; }, clock: { setInterval: (f, ms) => ticks.push([f, ms]) } };
  room.party = setupParty(room);
  room.dungeon = setupDungeon(room);
  const say = (sid, t, m) => on[t](clients.find((c) => c.sessionId === sid), m);
  say('a', 'partyCreate');
  for (const s of 'bc') { say('a', 'partyInvite', s); say(s, 'partyAnswer', ['a', true]); }
  return {
    room, players, say,
    did: (sid, t) => sent.filter((m) => m[0] === sid && m[1] === t).length,
    last: (sid, t) => sent.filter((m) => m[0] === sid && m[1] === t).at(-1)?.[2],
    slots: () => [...'abc'].map((s) => dgSlot(fromCm(players.get(s).x), fromCm(players.get(s).z))),
    step: (sec) => { now += sec * 1000; for (const [f, ms] of ticks) if (ms === 1000) f(); },
  };
}
const OUT = [-1, -1, -1];

// 파티원은 못 들어가고, 파티장이 고르면 모두 수락한 순간 한꺼번에 같은 칸으로
{
  const w = world();
  w.say('b', 'dgEnter', [0, 0]);
  assert.match(w.last('b', 'dgNo'), /파티장만/);
  w.say('a', 'dgEnter', [0, 0]);
  assert.deepEqual([w.did('a', 'dgAsk'), w.did('b', 'dgAsk'), w.did('c', 'dgAsk'), w.did('d', 'dgAsk')], [0, 1, 1, 0]);
  w.say('a', 'dgEnter', [0, 0]); assert.equal(w.did('b', 'dgAsk'), 1, '묻는 중에는 또 묻지 않는다');
  w.say('d', 'dgJoin', ['a', true]); w.say('a', 'dgJoin', ['a', true]); w.say('b', 'dgJoin', ['a', true]); w.say('b', 'dgJoin', ['a', true]);
  for (const bad of [null, undefined, [], [7], {}]) w.say('c', 'dgJoin', bad);
  assert.deepEqual(w.slots(), OUT, '한 명이라도 남았으면 아무도 안 들어간다');
  w.say('c', 'dgJoin', 'a'); // 새로 고치지 않은 화면의 수락
  assert.ok(w.slots()[0] >= 0 && new Set(w.slots()).size === 1, '한꺼번에 같은 칸');
  for (const s of 'abc') assert.equal(w.last(s, 'dg')[4], 3, '사람 수');
}
// 거절: 아무도 안 들어가고, 파티장이 다시 골라야 한다
{
  const w = world();
  w.say('a', 'dgEnter', [0, 0]); w.say('b', 'dgJoin', ['a', true]); w.say('c', 'dgJoin', ['a', false]);
  assert.match(w.last('a', 'dgNo'), /c님이 거절/);
  assert.equal(w.did('b', 'dgAskEnd'), 1, '다른 파티원 창도 닫힌다');
  w.say('c', 'dgJoin', ['a', true]); assert.deepEqual(w.slots(), OUT, '끝난 물음에는 답할 수 없다');
  w.say('a', 'dgEnter', [0, 0]); assert.equal(w.did('b', 'dgAsk'), 2, '다시 고르면 처음부터 묻는다');
  w.say('c', 'dgJoin', ['a', true]); assert.deepEqual(w.slots(), OUT, '지난번 수락은 세지 않는다');
  w.say('b', 'dgJoin', ['a', true]); assert.ok(w.slots()[0] >= 0);
}
// 시간이 지남 · 묻는 사이 파티가 바뀜 · 멀어짐
{
  const w = world();
  w.say('a', 'dgEnter', [0, 0]); w.say('b', 'dgJoin', ['a', true]); w.step(DG_ASK_TIME + 1);
  assert.match(w.last('a', 'dgNo'), /모두 수락하지/); assert.equal(w.did('c', 'dgAskEnd'), 1);
  w.say('a', 'dgEnter', [0, 0]); w.say('b', 'dgJoin', ['a', true]); w.players.get('b').x += toCm(40); w.say('c', 'dgJoin', ['a', true]);
  assert.match(w.last('a', 'dgNo'), /b님이 .*가까이에 없어요/); assert.deepEqual(w.slots(), OUT);
  w.say('a', 'dgEnter', [0, 0]); assert.equal(w.did('c', 'dgAsk'), 2, '멀리 있는 파티원이 있으면 묻지도 않는다');
  w.players.get('b').x -= toCm(40);
  w.say('a', 'dgEnter', [0, 0]); w.say('b', 'partyLeave'); w.say('c', 'dgJoin', ['a', true]); w.step(1);
  assert.match(w.last('a', 'dgNo'), /파티가 바뀌어서/); assert.deepEqual(w.slots(), OUT);
}
// 레벨이 모자란 파티원 · 혼자면 바로
{
  const w = world();
  w.players.get('c').xp = 0; w.say('a', 'dgEnter', [0, 0]);
  assert.match(w.last('a', 'dgNo'), /^c님: .*Lv/); assert.equal(w.did('b', 'dgAsk'), 0);
  w.say('d', 'dgEnter', [0, 0]); assert.equal(w.last('d', 'dg')[4], 1);
}
// 하던 판에 다시 들어가기: 스스로 나온 파티원 · 접속이 끊겨 번호가 바뀐 학생 · 나중에 온 파티원
{
  const w = world(), in0 = (s) => dgSlot(fromCm(w.players.get(s).x), fromCm(w.players.get(s).z));
  for (const s of 'abcd') w.room.who.set(s, { id: `id-${s}` });
  for (const s of 'abcd') w.players.get(s).xp = xpAt(dgEntryLv(0, 1));
  w.room.village.built.shop = 1;
  w.say('b', 'dgCan', 0); assert.equal(w.did('b', 'dgCan'), 0, '하는 판이 없으면 답이 없다');
  w.say('a', 'dgEnter', [1, 0]); for (const s of 'bc') w.say(s, 'dgJoin', ['a', true]);
  w.say('a', 'dgGo');
  const k = in0('a');
  w.say('b', 'dgLeave'); assert.equal(in0('b'), -1);
  const money = w.players.get('b').c;
  w.say('b', 'dgCan', 0); assert.deepEqual(w.last('b', 'dgCan'), [0, 1, 0, ['a', 'c']]);
  w.say('b', 'dgBack', 0); assert.equal(in0('b'), k); assert.equal(w.players.get('b').c, money, '낸 입장료는 다시 안 낸다');
  assert.equal(w.last('a', 'dg')[4], 3, '돌아온 것이면 사람 수 그대로');
  // c 가 완전히 끊겼다가 새 번호(d)로 돌아옴: 파티에서도 빠졌지만 저장 열쇠로 알아본다
  w.room.who.delete('c'); w.room.party.gone('c'); w.room.dungeon.gone('c'); w.players.delete('c');
  w.say('d', 'dgBack', 0); assert.equal(in0('d'), -1, '모르는 학생은 못 들어간다');
  w.room.who.set('d', { id: 'id-c' });
  w.say('d', 'dgBack', 0); assert.equal(in0('d'), k);
  for (const bad of [null, undefined, -1, 99, '0', {}]) { w.say('b', 'dgBack', bad); w.say('b', 'dgCan', bad); }
  // 깬 판에는 다시 못 들어간다
  w.say('b', 'dgLeave');
  const { DUNGEONS, dgMobId } = await import('../shared/dungeon.js');
  DUNGEONS[0].mobs.map((m, i) => [m.zone, i]).sort((x, y) => x[0] - y[0]).forEach(([, i]) => assert.ok(w.room.dungeon.kill(dgMobId(k, i), 'a')));
  w.say('b', 'dgBack', 0); assert.equal(in0('b'), -1); assert.match(w.last('b', 'dgNo'), /끝났어요/);
}
// 혼자 출발한 판에 나중에 파티가 된 친구: 레벨·입장료를 보고, 몬스터 체력도 사람 수만큼
{
  const w = world(), in0 = (s) => dgSlot(fromCm(w.players.get(s).x), fromCm(w.players.get(s).z));
  w.room.village.built.shop = 1;
  for (const s of 'ab') w.players.get(s).xp = xpAt(dgEntryLv(0, 1));
  w.say('b', 'partyLeave'); w.say('c', 'partyLeave');
  w.say('a', 'dgEnter', [1, 0]); w.say('a', 'dgGo');
  w.say('b', 'dgBack', 0); assert.equal(in0('b'), -1, '파티가 아니면 못 들어간다');
  for (const s of 'bc') { w.say(s, 'partyJoin', 'a'); w.say('a', 'partyReqAnswer', [s, true]); }
  w.say('c', 'dgBack', 0); assert.match(w.last('c', 'dgNo'), /Lv/); assert.equal(in0('c'), -1);
  const money = w.players.get('b').c;
  w.say('b', 'dgBack', 0); assert.equal(in0('b'), in0('a'));
  assert.ok(w.players.get('b').c < money, '처음이면 입장료를 낸다');
  assert.equal(w.last('a', 'dg')[4], 2);
}
// 보스를 깨고 탈출 포탈로 나가면 어느 난이도든 그 던전 들어가는 포탈 앞 (애기곰 매우 어려움도 깊은 숲이 아니라 들판) · 깊은 숲은 매우 어려움을 깨야 열린다
{
  const { DUNGEONS, DG_DIFFS, dgMobId, dgClearPortal, forestOpen } = await import('../shared/dungeon.js');
  const { portalArrive } = await import('../shared/world.js');
  const { inForest } = await import('../shared/forest.js');
  for (let d = 0; d < DG_DIFFS.length; d++) {
    const w = world(), p = w.players.get('d');
    p.xp = xpAt(dgEntryLv(0, d));
    w.say('d', 'dgEnter', [d, 0]); w.say('d', 'dgGo');
    const k = dgSlot(fromCm(p.x), fromCm(p.z)), out = dgClearPortal(k, 0);
    assert.ok(k >= 0, '들어감');
    p.x = toCm(out.x); p.z = toCm(out.z);
    w.say('d', 'dgPortal', 2); assert.equal(dgSlot(fromCm(p.x), fromCm(p.z)), k, '보스를 쓰러뜨리기 전에는 탈출 포탈이 없다');
    DUNGEONS[0].mobs.map((m, i) => [m.zone, i]).sort((x, y) => x[0] - y[0]).forEach(([, i]) => assert.ok(w.room.dungeon.kill(dgMobId(k, i), 'd')));
    assert.equal(forestOpen(p.dc), d === DG_DIFFS.length - 1, '깊은 숲은 매우 어려움을 깨야 열림');
    w.say('d', 'dgPortal', 2);
    const to = portalArrive(dgGateOf(0)), x = fromCm(p.x), z = fromCm(p.z);
    assert.ok(Math.hypot(x - to.x, z - to.z) < 3 && !inForest(x, z), `${DG_DIFFS[d].name}: 들판 던전 포탈 앞으로`);
  }
}
// 안개 늪은 엄마곰의 굴 매우 어려움을 깬 순간 열리고, 그 학생에게 알린다 (2027-01-02)
{
  const { DUNGEONS, DG_DIFFS, dgMobId, dgClearBit, swampOpen } = await import('../shared/dungeon.js');
  for (let d = 0; d < DG_DIFFS.length; d++) {
    const w = world(), p = w.players.get('d'), g = dgGateOf(1), hard = d === DG_DIFFS.length - 1;
    p.xp = xpAt(dgEntryLv(1, d)); p.dc = dgClearBit(0, DG_DIFFS.length - 1); p.x = toCm(g.x); p.z = toCm(g.z);
    w.say('d', 'dgEnter', [d, 1]); w.say('d', 'dgGo');
    const k = dgSlot(fromCm(p.x), fromCm(p.z));
    assert.ok(k >= 0, '엄마곰의 굴에 들어감');
    for (let n = 0; n < DUNGEONS[1].zones.length; n++) DUNGEONS[1].mobs.forEach((_, i) => w.room.dungeon.kill(dgMobId(k, i), 'd')); // 문이 열리는 대로 다 쓰러뜨린다
    assert.ok(p.dc & dgClearBit(1, d), '보스까지 쓰러뜨림');
    assert.equal(swampOpen(p.dc), hard, '안개 늪은 매우 어려움을 깨야 열림');
    assert.equal(/안개 늪으로 가는 길이 열렸어요/.test(w.last('d', 'dgMsg')), hard, '열린 순간에만 알린다');
  }
}
console.log('파티 던전 입장 검사 통과');
process.exit(0); // 저장 타이머가 남아 있다
