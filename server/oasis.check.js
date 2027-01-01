// 사막 이정표와 낙타 서버 점검: node server/oasis.check.js
import assert from 'node:assert/strict';
import { ANIM, toCm } from '../shared/world.js';
import { OASES, STOPS, stopArrive, stopCamel, DESERT_ENTRY } from '../shared/desert.js';
import { RESTS, MOUNT_STOPS, mstopArrive, mstopSled, MOUNT_ENTRY } from '../shared/mountain.js';
import { setupOasis, cleanOasis, cleanRests } from './oasis.js';

assert.deepEqual([undefined, -1, 'x', 5, 15, 2.5].map(cleanOasis), [0, 0, 0, 5, 7, 0]);

const on = {}, sent = [];
let tick;
const client = { sessionId: 'a', send: (t, m) => sent.push([t, m]) };
const p = { x: 0, z: 0, r: 0, a: 0 };
const w = {};
let hp = 100;
const room = {
  state: { players: new Map([['a', p]]) }, who: new Map([['a', w]]), clients: [client], last: new Map(),
  clock: { setInterval: (f) => { tick = f; } }, party: { hp: () => hp }, onMessage: (t, f) => { on[t] = f; },
};
const O = setupOasis(room);
const stand = (q) => { p.x = toCm(q.x); p.z = toCm(q.z); };
const go = (k) => { const was = [p.x, p.z]; on.oasisGo(client, k); return p.x !== was[0] || p.z !== was[1]; };
const no = (id) => STOPS.findIndex((s) => s.id === id);

// 들판(0, 0)에서는 아무것도 새기지 않고, 오아시스에 들어서면 한 번만 새긴다
tick(); assert.equal(w.oa, undefined);
stand({ x: OASES[0].x, z: OASES[0].z + 10 }); tick(); tick();
assert.deepEqual([w.oa, sent.filter(([t]) => t === 'oasis')], [1, [['oasis', [1, 0]]]]);
for (const o of OASES) { w.oa = 0; stand(stopArrive(no(o.id))); tick(); assert.equal(w.oa, 1 << OASES.indexOf(o), `${o.name} 이정표 앞도 가 본 것`); }
w.oa = 1;
// 이정표에서 멀면 못 간다 · 못 가 본 곳은 못 간다 · 없는 번호도 · 가 본 곳과 입구는 간다
stand({ x: 800, z: 380 }); assert.ok(!go(no('gate')));
stand(stopArrive(no('o0')));
for (const k of [no('o1'), no('o2'), no('camp'), no('o0'), -1, 99, '0', null]) assert.ok(!go(k), `못 감 ${k}`);
hp = 0; assert.ok(!go(no('gate')), '쓰러져 있으면 못 감'); hp = 100;
assert.ok(go(no('gate')) && Math.hypot(p.x / 100 - DESERT_ENTRY.x, p.z / 100 - DESERT_ENTRY.z) < 25, '입구로');
assert.ok(go(no('o0')), '다시 오아시스로');

// 낙타: 입구 이정표에는 없다 · 곁에서만 태워 준다 · 낙타 동작이 아니면 내린 것
const ride = () => { sent.length = 0; on.camel(client, 1); return sent.some(([t, m]) => t === 'camel' && m === 1); };
stand(stopArrive(no('gate'))); assert.ok(!ride());
stand({ x: 800, z: 380 }); assert.ok(!ride());
assert.equal(O.step('a', ANIM.CAMEL), 0, '빌리지 않고 낙타 동작만 보내도 빨라지지 않는다');
const c = stopCamel(STOPS[no('camp')]); stand({ x: c.x, z: c.z + 1.4 }); assert.ok(ride());
assert.ok(O.step('a', ANIM.IDLE) && O.step('a', ANIM.CAMEL), '막 탔을 때는 앞 동작이 와도 그대로');
const real = Date.now; Date.now = () => real() + 5000;
assert.ok(O.step('a', ANIM.CAMEL)); sent.length = 0;
assert.equal(O.step('a', ANIM.HURT), 0); assert.deepEqual(sent, [['camel', 0]]);
assert.equal(O.step('a', ANIM.CAMEL), 0);
assert.ok(ride()); on.camel(client, 0); assert.equal(O.step('a', ANIM.CAMEL), 0, '스스로 내림');
assert.ok(ride()); stand({ x: 0, z: 0 }); tick(); assert.equal(O.step('a', ANIM.CAMEL), 0, '사막을 나가면 내림');
Date.now = real;
// ── 설산 이정표와 썰매 ──
{
  assert.deepEqual([undefined, -1, 5, 15].map(cleanRests), [0, 0, 5, 7]);
  const real = Date.now;
  const goRest = (k) => { const was = [p.x, p.z]; on.restGo(client, k); return p.x !== was[0] || p.z !== was[1]; };
  const sled = () => { sent.length = 0; on.sled(client, 1); return sent.some(([t, m]) => t === 'sled' && m === 1); };
  sent.length = 0;
  stand({ x: RESTS[1].x, z: RESTS[1].z + 2 }); tick(); tick();
  assert.deepEqual([w.mr, sent.filter(([t]) => t === 'rest')], [2, [['rest', [2, 1]]]], '쉼터에 들어서면 한 번만 새긴다');
  stand(mstopArrive(2));
  for (const k of [1, 3, 2, -1, 99, null]) assert.ok(!goRest(k), `못 감 ${k}`); // 산장(1)은 아직 못 가 봄 · 대피소(3)도 · 지금 선 곳(2)
  assert.ok(goRest(0) && Math.hypot(p.x / 100 - MOUNT_ENTRY.x, p.z / 100 - MOUNT_ENTRY.z) < 12, '입구로');
  assert.ok(!sled(), '입구에는 썰매가 없다');
  assert.equal(O.step('a', ANIM.SLED), 0, '빌리지 않고 썰매 동작만 보내도 빨라지지 않는다');
  assert.ok(goRest(2), '가 본 온천으로');
  const s = mstopSled(MOUNT_STOPS[2]); stand({ x: s.x, z: s.z + 1.4 }); assert.ok(sled());
  assert.equal(O.step('a', ANIM.SLED), ANIM.SLED);
  Date.now = () => real() + 5000;
  sent.length = 0;
  assert.equal(O.step('a', ANIM.HURT), 0); assert.deepEqual(sent, [['sled', 0]], '맞으면 내림');
  assert.ok(sled()); stand({ x: 0, z: 0 }); tick(); assert.equal(O.step('a', ANIM.SLED), 0, '설산을 나가면 내림');
  Date.now = real;
}
console.log('oasis.check: ok — 이정표 · 낙타 · 설산 이정표 · 썰매');
