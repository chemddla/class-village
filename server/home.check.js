// 우리 집 서버 자가 점검: node server/home.check.js (가짜 방에서 공방 작업대 만들기)
import assert from 'node:assert/strict';
import { toCm, FURN_BENCH } from '../shared/world.js';
import { newVillage, BUILDINGS } from '../shared/ages.js';
import { setupHome } from './home.js';

const handlers = {};
const said = [];
const p = { x: 0, z: 0, c: 0, bag: new Map([['oak', 20], ['stone', 3]]) };
const room = { village: newVillage(), state: { players: new Map([['s1', p]]) }, onMessage: (t, fn) => { handlers[t] = fn; } };
const client = { sessionId: 's1', userData: {}, send: (t, m) => said.push([t, m]) };
const craft = (id, n) => { client.userData.homeAt = 0; handlers.homeCraft(client, [id, n]); return said.at(-1); };
setupHome(room);

assert.match(craft('wall_oak', 1)[1], /가까이/);
p.x = toCm(FURN_BENCH.x); p.z = toCm(FURN_BENCH.z);
assert.match(craft('wall_oak', 1)[1], /Lv1/); // 빈 터: 아직 못 만든다
room.village.work.workshop = { s: 1, got: {} }; // 공방 Lv1
assert.deepEqual(craft('wall_oak', 3), ['homeMade', ['wall_oak', 3, 0]]);
assert.equal(p.bag.get('oak'), 11);
assert.equal(p.bag.get('wall_oak'), 3);
assert.match(craft('wall_oak', 5)[1], /참나무 목재 4 더/);
assert.match(craft('window_oak', 1)[1], /Lv2/);
assert.deepEqual(craft('door_oak', 1), ['homeMade', ['door_oak', 1, 0]]);
assert.equal(p.bag.get('stone'), 2);
craft('nothing', 1); // 모르는 물건은 대답하지 않는다
assert.equal(said.at(-1)[1][0], 'door_oak');

// 상점이 서면 Lv2 부터 돈이 든다 (Lv1 부품은 공짜 그대로)
room.village.work.workshop = { s: 2, got: {} };
room.village.work.shop = { s: 1, got: {} };
p.bag.set('branch', 10);
assert.match(craft('window_oak', 1)[1], /돈이 모자라요/);
p.c = 10;
assert.deepEqual(craft('window_oak', 2), ['homeMade', ['window_oak', 2, 6]]);
assert.equal(p.c, 4);
assert.deepEqual(craft('floor_oak', 1), ['homeMade', ['floor_oak', 1, 0]]);
assert.ok(BUILDINGS.workshop);
console.log('home.check: ok');
