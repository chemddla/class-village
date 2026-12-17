// 일일 퀘스트 검사: node server/daily.check.js
import assert from 'node:assert/strict';
import { rollDaily, cleanDaily, dailyDay, DAILY_N, fitDaily } from '../shared/daily.js';
import { setupDaily } from './daily.js';
import { levelOf, TUT_STEPS } from '../shared/world.js';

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
const p = { xp: 0, own: '', c: 0, bl: 0, bag: new Map(), sk: '', job: '', qk: 0, pk: 0, tut: 0 };
const who = { dq: rollDaily(1, [], Math.random, dailyDay()) };
const client = { sessionId: 's', send: (t, m) => sent.push([t, m]) };
const room = { who: new Map([['s', who]]), state: { players: new Map([['s', p]]) }, clients: [client], onMessage: (t, f) => { handlers[t] = f; } };
setupDaily(room);
const i = who.dq.q.findIndex((q) => q.k === 'mon');
const q = who.dq.q[i];
// 튜토리얼을 마치기 전에는 세지도 보내지도 않는다
room.daily('s', 'mon', 1, ['haak', 5]);
handlers.daily(client);
assert.equal(q.h, 0, '튜토리얼 전에는 안 셈');
assert.equal(sent.length, 0, '튜토리얼 전에는 안 보냄');
p.tut = TUT_STEPS;
handlers.daily(client);
assert.equal(sent.at(-1)?.[0], 'daily', '튜토리얼을 마치면 보냄');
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
// 메인 퀘스트 진행도 (다 끝낸 장 수): 새 종류가 열리고 보상이 커진다
{
  const { DAILY, dailyBonus, dailyNext } = await import('../shared/daily.js');
  const { mainChDone, mainFirst, MAIN_QUEST, MAIN_STEPS } = await import('../shared/world.js');
  const { itemName } = await import('../shared/shop.js');
  assert.equal(mainChDone(0), 0);
  assert.equal(mainChDone(mainFirst(3)), 3, '3장까지 끝냄');
  assert.equal(mainChDone(mainFirst(3) - 1), 2, '3장 마지막 단계가 남음');
  assert.equal(mainChDone(MAIN_STEPS.length), MAIN_QUEST.length);
  const all = ['axe', 'pickaxe', 'rod', 'net'];
  const day = (lv, ch) => rollDaily(lv, all, Math.random, dailyDay(), ch);
  for (let t = 0; t < 200; t++) {
    assert.ok(day(9, 2).q.every((q) => !DAILY[q.k].ch), '3장 전에는 던전·필드보스 퀘스트가 없음');
    assert.equal(day(12, 3).q[0].k, 'dg', '3장을 끝내면 던전 퀘스트가 한 칸에 꼭');
    assert.ok(!day(12, 7).q.some((q) => q.k === 'boss'), '8장 전에는 필드보스 퀘스트가 없음');
    const d = day(40, 13);
    assert.equal(d.q.filter((q) => DAILY[q.k].ch).length, 1, '열린 것 가운데 하나만');
    assert.equal(new Set(d.q.map((q) => q.k)).size, DAILY_N, '겹치지 않음');
    assert.notEqual(itemName(d.q[0].it), d.q[0].it, `재료 이름이 있음: ${d.q[0].it}`);
    assert.equal(d.q[0].m, 4, '9장을 끝내면 숲·늪 재료 4개');
  }
  const xpOf = (lv, ch, k) => { for (;;) { const q = day(lv, ch).q.find((e) => e.k === k); if (q) return q; } };
  assert.ok(xpOf(20, 5, 'grab').xp > xpOf(20, 0, 'grab').xp, '끝낸 장이 많으면 보상이 큼');
  assert.equal(xpOf(20, 5, 'grab').xp, Math.round(20 * 100 * 0.3 * 1.15));
  assert.ok(xpOf(20, 5, 'dg').xp > xpOf(20, 5, 'grab').xp, '던전 퀘스트는 보상이 더 큼');
  assert.equal(dailyBonus(99), dailyBonus(MAIN_QUEST.length));
  assert.deepEqual(dailyNext(0), { k: 'dg', ch: 3 });
  assert.deepEqual(dailyNext(3), { k: 'boss', ch: 8 });
  assert.equal(dailyNext(8), null);
  // 그날 장을 끝내면 덜 한 퀘스트의 보상이 커진다 (레벨은 그대로여도)
  const dq = day(20, 0);
  const was = dq.q[0].xp;
  assert.ok(fitDaily(dq, 20, 4) && dq.q[0].xp > was && dq.q[0].p === 4);
  assert.ok(!fitDaily(dq, 20, 4));
  assert.equal(cleanDaily(dq).q[0].p, 4, '맞춘 장 수도 저장');
  // 서버: 던전 보스 · 필드보스를 센다 · 팝업을 본 것을 기억한다
  const p3 = { xp: 50 * 40 * 39, own: '', c: 0, bl: 0, bag: new Map(), sk: '', job: '', qk: 0, pk: 0, mq: MAIN_STEPS.length, tut: TUT_STEPS };
  const who3 = { dq: { d: dailyDay(), q: [{ ...xpOf(40, 13, 'dg') }, { ...xpOf(40, 13, 'boss') }, { ...xpOf(40, 13, 'mon') }] } };
  room.who.set('t', who3);
  room.state.players.set('t', p3);
  const c3 = { sessionId: 't', send() {} };
  room.clients.push(c3);
  const [dg, boss, mon] = who3.dq.q;
  room.daily('t', 'dg');
  assert.equal(dg.h, 1);
  room.daily('t', 'mon', 1, ['neukdae', 40, 'f12']);
  assert.deepEqual([boss.h, mon.h], [0, 1], '보통 몬스터는 필드보스로 안 셈');
  room.daily('t', 'mon', 1, ['udu', 40, 'b2']);
  assert.deepEqual([boss.h, mon.h], [1, 2], '필드보스는 둘 다 셈');
  assert.ok(!cleanDaily(who3.dq).s);
  handlers.dailySeen(c3);
  assert.equal(cleanDaily(who3.dq).s, 1, '팝업을 본 것을 저장');
}
console.log('daily ok');
