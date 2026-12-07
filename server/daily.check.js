// 일일 퀘스트 검사: node server/daily.check.js
import assert from 'node:assert/strict';
import { rollDaily, cleanDaily, dailyDay, DAILY_N } from '../shared/daily.js';
import { setupDaily } from './daily.js';
import { levelOf } from '../shared/world.js';

// 도구가 없으면 도구 없이 하는 것만 (줍기·꽃·몬스터)
const none = rollDaily(1, []);
assert.equal(none.q.length, DAILY_N);
assert.deepEqual(none.q.map((q) => q.k).sort(), ['flower', 'grab', 'mon']);
// 레벨이 높으면 목표·보상이 크다
const hi = rollDaily(25, ['axe', 'pickaxe', 'rod', 'net']);
assert.ok(hi.q[0].xp > none.q[0].xp && hi.q[0].c > none.q[0].c);
assert.equal(cleanDaily(hi).q.length, DAILY_N);
assert.equal(cleanDaily({ d: 'x', q: [] }), null);

// 방 흉내: 세고 · 다 하면 보상
const handlers = {};
const sent = [];
const p = { xp: 0, own: '', c: 0, bl: 0, bag: new Map(), sk: '', job: '', qk: 0, pk: 0 };
const who = { dq: rollDaily(1, [], Math.random, dailyDay()) };
const client = { sessionId: 's', send: (t, m) => sent.push([t, m]) };
const room = { who: new Map([['s', who]]), state: { players: new Map([['s', p]]) }, clients: [client], onMessage: (t, f) => { handlers[t] = f; } };
setupDaily(room);
const i = who.dq.q.findIndex((q) => q.k === 'mon');
const q = who.dq.q[i];
room.daily('s', 'mon', 1, ['haak', 0]);
handlers.dailyClaim(client, i);
assert.equal(q.ok, 0, '덜 하면 못 받음');
for (let k = 0; k < q.n + 2; k++) room.daily('s', 'mon', 1, ['haak', 5]);
assert.equal(q.h, q.n);
handlers.dailyClaim(client, i);
assert.equal(q.ok, 1);
assert.equal(p.xp, q.xp);
assert.equal(p.c, q.c);
assert.equal(p.bag.get(q.it), q.m);
handlers.dailyClaim(client, i);
assert.equal(p.xp, q.xp, '두 번 못 받음');
assert.ok(levelOf(p.xp).lv >= 1);
console.log('daily ok');
