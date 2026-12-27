// 고양이에게 말 걸기: 맡은 화면에 학생 자리도 보낸다 (멀리 있어 그 화면에 없는 학생이어도 고양이가 멈추게)
import assert from 'node:assert/strict';
import { setupCats } from './cats.js';
import { CATS } from '../shared/cats.js';

const on = {}, sent = [];
const client = (id) => ({ sessionId: id, userData: {}, send: (t, m) => sent.push([id, t, m]) });
const clients = [client('host'), client('far')];
clients.getById = (id) => clients.find((c) => c.sessionId === id);
const room = {
  classCode: 'cats-check', clients, state: { players: new Map([['host', { x: 0, z: 19000 }], ['far', { x: 150, z: 0 }]]), wx: '' },
  clock: { setInterval() {} }, onMessage: (t, f) => { on[t] = f; }, broadcast() {},
};
const cats = setupCats(room);
cats.join(clients[0]);
on.catSync(clients[0], CATS.map(() => [0, 0, 0, 0, 0, 0, 0]));
sent.length = 0;
on.catGreet(clients[1], [2, 'hold']);
assert.deepEqual(sent, [['host', 'catGreet', [2, 'far', 'hold', 150, 0]]]);
sent.length = 0;
on.catGreet(clients[1], [2, 'bye']);
assert.deepEqual(sent, [['host', 'catGreet', [2, 'far', 'bye', 150, 0]]]);
sent.length = 0;
room.state.players.get('far').x = 900; // 고양이에게서 멀면 받지 않는다
on.catGreet(clients[1], [2, 'hold']);
assert.equal(sent.length, 0);
console.log('cats.check: ok');
