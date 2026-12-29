// 마을 꾸미기 서버 자가 점검: node server/decor.check.js
// 가짜 방에서 꾸미기 작업대 만들기 → 빈자리에 차례로 생기기 · 재료·돈 빠지기 · 못 만드는 경우를 해 본다 (저장 파일은 남기지 않는다)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toCm } from '../shared/world.js';
import { DECOR_BENCH, DECOR_BY_ID, spotsOf } from '../shared/decor.js';
import { setupBuild } from './build.js';
import * as classes from './classes.js';

const CODE = 'ZZ-DECOR';
const file = path.join(classes.DATA_DIR, 'saves', `${CODE}.village.json`);
const handlers = {};
const sent = [];
const said = [];
const p = { name: '시험', x: 0, z: 0, xp: 0, c: 0, bag: new Map() };
const room = {
  classCode: CODE,
  state: { players: new Map([['s1', p]]), drops: new Map() },
  onMessage: (t, fn) => { handlers[t] = fn; },
  broadcast: (t, m) => sent.push([t, m]),
  clock: { setInterval: () => {} },
};
fs.rmSync(file, { force: true }); // 지난 점검이 남긴 저장
const client = { sessionId: 's1', userData: {}, send: (t, m) => said.push([t, m]) };
const make = (k) => { client.userData.decorAt = 0; said.length = 0; handlers.decorMake(client, k); return said.at(-1); };

setupBuild(room, { all: false });
const v = room.village;
assert.deepEqual(v.decor, {}, '처음에는 꾸밈이 없다');
p.bag.set('oak', 30).set('branch', 30);
p.x = toCm(DECOR_BENCH.x); p.z = toCm(DECOR_BENCH.z + 0.8);

assert.match(make('bench_log')[1], /마을회관이 Lv1이 되면/, '마을회관 전에는 못 만듦');
v.work.townhall = { s: 1, got: {} }; // 마을회관 Lv1
assert.equal(make('bench_log')[0], 'decorMade', '상점이 없으면 돈 없이 만듦');
assert.deepEqual(v.decor, { pS1: ['bench_log', '시험'] }, '광장 첫 의자 자리에 생김');
assert.equal(p.bag.get('oak'), 24);
assert.equal(p.bag.get('branch'), 26);
assert.equal(p.xp, 20, '재료 1개당 경험치 2');
assert.deepEqual(sent.at(-1), ['village', v]);

v.work.shop = { s: 1, got: {} }; // 상점 Lv1: 이제 돈도 든다
assert.match(make('bench_log')[1], /돈이 모자라요/);
p.c = 100;
assert.deepEqual(make('bench_log'), ['decorMade', ['bench_log', 'pS2', DECOR_BY_ID.bench_log.price]], '같은 꾸밈을 또 만들면 다음 빈자리에');
assert.equal(p.c, 100 - DECOR_BY_ID.bench_log.price);
assert.ok(sent.some(([t, m]) => t === 'decorNew' && m[1] === 'pS2' && m[2] === '시험'));

assert.match(make('lamp_torch')[1], /마을회관이 Lv2가/, '가로등은 마을회관 Lv2 부터');
assert.match(make('flowerbox')[1], /재료가 모자라요/);
p.x = toCm(0); p.z = toCm(0);
assert.match(make('bench_log')[1], /더 가까이/, '작업대에서 멀면 못 만듦');
p.x = toCm(DECOR_BENCH.x); p.z = toCm(DECOR_BENCH.z + 0.8);

// 자리가 다 차면 더 못 만듦
for (const s of spotsOf('seat')) v.decor[s.id] ??= ['bench_log', '가'];
assert.match(make('bench_log')[1], /의자 자리가 다 찼어요/);

// 저장해 둔 마을을 다시 읽어도 꾸밈이 남는다 (모르는 자리는 버림)
classes.storeVillage(CODE, { ...v, decor: { ...v.decor, zz: ['well', ''] } });
const room2 = { ...room, onMessage: () => {} };
setupBuild(room2, { all: false });
assert.equal(Object.keys(room2.village.decor).length, spotsOf('seat').length);
assert.deepEqual(room2.village.decor.pS1, ['bench_log', '시험']);

fs.rmSync(file, { force: true });
classes.flush();
fs.rmSync(file, { force: true });
fs.rmSync(file.replace('.village.', '.board.'), { force: true }); // 마을 게시판 소식
console.log('decor (서버) check: ok');
process.exit(0);
