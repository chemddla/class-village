// 파티 버프 전하기 검사: node server/party.check.js
import assert from 'node:assert/strict';
import { SKILLS } from '../shared/world.js';
import { setupParty } from './party.js';

const handlers = {}, sent = [];
const ids = ['a', 'b', 'c'];
const room = {
  clients: ids.map((sessionId) => ({ sessionId, send: (k, m) => sent.push([sessionId, k, m]) })),
  state: { players: new Map(ids.map((s) => [s, { name: s, color: 0, x: 0, z: 0 }])) },
  onMessage: (k, f) => { handlers[k] = f; }, clock: { setInterval() {} },
};
setupParty(room);
const say = (sid, k, m) => { sent.length = 0; handlers[k]({ sessionId: sid }, m); return sent.filter((e) => e[1] === 'partyBuff'); };

assert.deepEqual(say('a', 'partyBuff', [['bless', 1000]]), [], '파티가 없으면 아무에게도');
say('a', 'partyCreate'); say('a', 'partyInvite', 'b'); say('b', 'partyAnswer', ['a', true]);
assert.deepEqual(say('a', 'partyBuff', [['bless', 1000], ['tune', 0]]), [['b', 'partyBuff', ['a', [['bless', 1000], ['tune', 0]]]]], '같은 파티 친구에게만 (나와 남은 빼고)');
assert.deepEqual(say('a', 'partyBuff', []), [['b', 'partyBuff', ['a', []]]], '다 꺼진 것도 알린다');
assert.deepEqual(say('a', 'partyBuff', [['bless', 1e9], ['bless', -5], ['heal', 9], ['constructor', 9], ['<b>', 9], null, 3, ['tune', 'x']])[0][2][1], [['bless', SKILLS.bless.dur * 1000], ['tune', 0]], '모르는 이름·이상한 값은 버린다');
for (const v of [null, 'x', 3, {}]) assert.deepEqual(say('a', 'partyBuff', v), []);
console.log('파티 버프 검사 통과');
