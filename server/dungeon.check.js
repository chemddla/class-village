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
console.log('파티 던전 입장 검사 통과');
process.exit(0); // 저장 타이머가 남아 있다
