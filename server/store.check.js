// 마을 창고 서버 자가 점검: node server/store.check.js
// 가짜 방에서 마을회관 작업대로 개설 → 광장 창고에 넣기·꺼내기 · 칸이 다 찰 때 · 다시 읽기 (저장 파일은 남기지 않는다)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toCm } from '../shared/world.js';
import { DECOR_BENCH } from '../shared/decor.js';
import { STORE, STORE_LV } from '../shared/store.js';
import { setupBuild } from './build.js';
import * as classes from './classes.js';

const CODE = 'ZZ-STORE';
const file = path.join(classes.DATA_DIR, 'saves', `${CODE}.village.json`);
const handlers = {};
const sent = [];
const said = [];
const p = { name: '시험', x: 0, z: 0, xp: 0, c: 0, bl: 0, bag: new Map() };
const room = {
  classCode: CODE,
  state: { players: new Map([['s1', p]]), drops: new Map() },
  who: new Map([['s1', { id: 'a' }]]),
  onMessage: (t, fn) => { handlers[t] = fn; },
  broadcast: (t, m) => sent.push([t, m]),
  clock: { setInterval: () => {} },
};
fs.rmSync(file, { force: true });
const client = { sessionId: 's1', userData: {}, send: (t, m) => said.push([t, m]) };
const call = (t, m) => { client.userData.storeAt = 0; said.length = 0; handlers[t](client, m); return said.at(-1); };
const at = (o) => { p.x = toCm(o.x); p.z = toCm(o.z + 0.8); };

setupBuild(room, { all: false });
const v = room.village;
assert.deepEqual(v.store, { lv: 0, items: {}, c: 0 }, '처음에는 창고가 없다');
p.bag.set('oak', 30).set('stone', 12).set('apple', 5);

at(STORE);
assert.match(call('storePut', ['apple', 1])[1], /아직 마을 창고가 없어요/);
at(DECOR_BENCH);
assert.match(call('storeUp')[1], /마을회관이 Lv1이 되면 열/, '마을회관 전에는 못 엶');
v.work.townhall = { s: 1, got: {} }; // 마을회관 Lv1
call('storeUp');
assert.equal(v.store.lv, 1, '개설');
assert.equal(p.bag.get('oak'), 10);
assert.equal(p.bag.get('stone'), 2);
assert.match(call('storeUp')[1], /마을회관이 Lv2가 되면 올릴/, '마을회관 레벨까지만');

assert.match(call('storePut', ['apple', 1])[1], /가까이/, '창고 앞에서만');
at(STORE);
call('storePut', ['apple', 3]);
assert.equal(p.bag.get('apple'), 2);
assert.equal(v.store.items.apple, 3);
call('storePut', ['apple', 99]);
assert.ok(!p.bag.has('apple'), '가진 만큼만 넣고 다 넣으면 가방에서 빠짐');
assert.equal(v.store.items.apple, 5);
call('storeTake', ['apple', 2]);
assert.equal(p.bag.get('apple'), 2);
assert.equal(v.store.items.apple, 3);
call('storeTake', ['__proto__', 1]);
call('storeTake', ['pear', 1]);
assert.equal(p.bag.get('pear'), undefined, '없는 것은 못 꺼냄');

// 칸: Lv1 은 20 종류
for (let i = 1; i < STORE_LV[0].slots; i++) v.store.items[`x${i}`] = 1;
assert.match(call('storePut', ['oak', 1])[1], /칸이 다 찼어요/, '새 종류는 칸이 차면 못 넣음');
call('storePut', ['apple', 1]);
assert.equal(v.store.items.apple, 4, '이미 있는 종류는 넣음');
assert.ok(sent.some(([t]) => t === 'store'), '모두에게 알림');

// 돈: 가진 만큼만 넣고, 든 만큼만 꺼낸다 (칸은 안 씀)
p.c = 100;
call('storeCoin', 30);
assert.equal(p.c, 70);
assert.equal(v.store.c, 30);
call('storeCoin', 999);
assert.equal(p.c, 0, '가진 만큼만');
assert.equal(v.store.c, 100);
assert.match(call('storeCoin', 5)[1], /넣을 돈이 없어요/);
call('storeCoin', -40);
assert.equal(p.c, 40);
call('storeCoin', -999);
assert.equal(p.c, 100, '든 만큼만');
assert.equal(v.store.c, 0);
assert.match(call('storeCoin', -1)[1], /창고에 돈이 없어요/);
call('storeCoin', 'x');
call('storeCoin', 25);

// 개인 창고: 나만 보이고 (모두에게 알리지 않음), 공유 창고와 칸·돈이 따로. Lv1 은 개인 20칸 · 공유 40칸
assert.equal(STORE_LV[0].mine, 20);
assert.equal(STORE_LV[0].slots, 40);
sent.length = 0;
p.bag.set('pear', 3);
call('storePut', ['pear', 2, true]);
const ms = room.who.get('s1').ms;
assert.equal(ms.items.pear, 2, '개인 창고에 넣음');
assert.equal(v.store.items.pear, undefined, '공유 창고와 따로');
assert.equal(said.at(-1)[0], 'myStore', '나에게만 알림');
assert.ok(!sent.some(([t]) => t === 'store'), '모두에게는 안 알림');
call('storeTake', ['pear', 1, true]);
assert.equal(ms.items.pear, 1);
assert.equal(p.bag.get('pear'), 2);
for (let i = 1; i < STORE_LV[0].mine; i++) ms.items[`y${i}`] = 1;
assert.match(call('storePut', ['oak', 1, true])[1], /개인 창고 칸이 다 찼어요/, '개인 창고는 20칸');
const c0 = v.store.c;
call('storeCoin', [10, true]);
assert.equal(ms.c, 10, '개인 창고 돈');
assert.equal(v.store.c, c0, '공유 창고 돈은 그대로');
call('storeCoin', [-10, true]);
assert.equal(ms.c, 0);
assert.deepEqual(call('myStore'), ['myStore', ms]);

// 고양이가 바구니에서 창고에 넣는다: 창고 곁에서만 · 넣은 만큼 바구니에서 빠진다 · 뚜껑을 열라고 모두에게
{
  const bag = new Map([['apple', 3]]);
  assert.equal(room.catStash('cat:0', bag, STORE.x + 20, STORE.z), null, '멀면 못 넣는다');
  const before = v.store.items.apple ?? 0, c0 = v.store.c;
  sent.length = 0;
  const got = room.catStash('cat:0', bag, STORE.x, STORE.z + 1);
  assert.deepEqual(got.put, [['apple', 3]]);
  assert.equal(bag.size, 0);
  assert.equal(v.store.items.apple, before + 3);
  assert.equal(v.store.c, c0 + got.coin);
  assert.ok(got.coin >= 0 && got.coin <= 30);
  assert.ok(sent.some(([t, m]) => t === 'storeUse' && m[0] === 'cat:0' && m[1] === 1));
  v.store.c = c0;
  if (before) v.store.items.apple = before; else delete v.store.items.apple;
}

// 다시 읽어도 창고가 남는다
classes.storeVillage(CODE, v);
const room2 = { ...room, onMessage: () => {} };
setupBuild(room2, { all: false });
assert.equal(room2.village.store.lv, 1);
assert.equal(room2.village.store.items.apple, 4);
assert.equal(room2.village.store.c, 25, '맡긴 돈도 남는다');

fs.rmSync(file, { force: true });
classes.flush();
fs.rmSync(file, { force: true });
fs.rmSync(file.replace('.village.', '.board.'), { force: true }); // 마을 게시판 소식
console.log('store (서버) check: ok');
process.exit(0);
