// 고양이에게 말 걸기: 맡은 화면에 학생 자리도 보낸다 (멀리 있어 그 화면에 없는 학생이어도 고양이가 멈추게)
import assert from 'node:assert/strict';
import { setupCats } from './cats.js';
import { CATS } from '../shared/cats.js';

const on = {}, sent = [], ticks = [];
const client = (id) => ({ sessionId: id, userData: {}, send: (t, m) => sent.push([id, t, m]) });
const clients = [client('host'), client('far')];
clients.getById = (id) => clients.find((c) => c.sessionId === id);
const room = {
  classCode: 'cats-check', clients, state: { players: new Map([['host', { x: 0, z: 19000 }], ['far', { x: 150, z: 0 }]]), wx: '' },
  clock: { setInterval: (f) => ticks.push(f) }, onMessage: (t, f) => { on[t] = f; }, broadcast() {},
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
// 고양이 곁에 있는데 맡은 화면에 안 보이는 학생만 자리를 알린다
const near = () => { sent.length = 0; ticks[1](); return sent; };
room.shown = new Map([['host', new Set()]]);
assert.deepEqual(near(), [], '고양이에서 멀면 안 알린다');
room.state.players.get('far').x = 150;
assert.deepEqual(near(), [['host', 'catNear', [['far', 150, 0]]]]);
room.shown.get('host').add('far');
assert.deepEqual(near(), [['host', 'catNear', []]], '보이게 되면 빈 목록 한 번');
assert.deepEqual(near(), []);
// 맡은 학생이 바뀌면 이야기 중인 학생을 새로 맡은 화면에 바로 알린다
room.state.players.get('far').x = 150;
clients.push(client('next'));
room.state.players.set('next', { x: 0, z: 0 });
clients[1].userData = {};
on.catGreet(clients[1], [2, 'hold']);
cats.away('far', true);
sent.length = 0;
cats.away('host', true);
assert.equal(cats.host, 'next');
assert.deepEqual(sent.filter(([, t]) => t !== 'catSync'), [['host', 'catHost', 0], ['next', 'catHost', 1], ['next', 'catGreet', [2, 'far', 'hold', 150, 0]]]);
on.catGreet(clients[1], [2, 'bye']); // 이야기가 끝났으면 알리지 않는다
sent.length = 0;
cats.away('host', false);
cats.away('next', true);
assert.equal(cats.host, 'host');
assert.equal(sent.some(([, t]) => t === 'catGreet'), false);
// 혼자 있던 학생이 끊겼다 돌아오면 다시 맡긴다
clients.splice(1);
cats.gone('far'); cats.gone('next');
sent.length = 0;
cats.back('host');
ticks[0]();
assert.equal(cats.host, 'host');
assert.ok(sent.some(([sid, t, m]) => sid === 'host' && t === 'catHost' && m === 1), '다시 맡았다고 알린다');
console.log('cats.check: ok');
