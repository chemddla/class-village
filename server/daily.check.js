// 일일 퀘스트 검사: node server/daily.check.js
import assert from 'node:assert/strict';
import { rollDaily, cleanDaily, dailyDay, DAILY_N, fitDaily } from '../shared/daily.js';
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
// 그날 레벨이 오르면: 덜 한 퀘스트는 지금 레벨에 맞게 커지고, 다 한 것·받은 것은 그대로
{
  const dq = rollDaily(1, [], Math.random, dailyDay());
  const [a, b, c] = dq.q;
  b.h = b.n; // 다 함 (보상만 남음)
  c.h = c.n; c.ok = 1; // 받음
  const before = [b.xp, c.xp, b.n, c.n];
  a.h = 1;
  assert.ok(fitDaily(dq, 30));
  assert.equal(a.l, 30);
  assert.equal(a.xp, rollDaily(30, []).q[0].xp, '덜 한 것은 Lv30 보상');
  assert.ok(a.n > rollDaily(1, []).q.find((q) => q.k === a.k).n, '목표도 커짐');
  assert.equal(a.h, 1, '한 만큼은 그대로');
  if (a.k === 'mon') assert.equal(a.lo, 25);
  assert.deepEqual([b.xp, c.xp, b.n, c.n], before, '다 한 것·받은 것은 그대로');
  assert.ok(!fitDaily(dq, 30), '같은 레벨이면 다시 안 바꿈');
  assert.ok(!fitDaily(dq, 20), '레벨이 낮아지면(그럴 일은 없지만) 안 줄임');
  assert.equal(cleanDaily(dq).q[0].l, 30, '맞춘 레벨도 저장');
  // 서버: 레벨이 오른 뒤 퀘스트를 열면 맞춰져 있다
  const p2 = { xp: 0, own: '' };
  const who2 = { dq: rollDaily(1, [], Math.random, dailyDay()) };
  p2.xp = 50 * 20 * 19; // Lv20
  const { dailyOf } = await import('./daily.js');
  assert.ok(dailyOf(who2, p2).q.every((q) => q.l === 20));
}
console.log('daily ok');
