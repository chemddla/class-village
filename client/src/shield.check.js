// 보호막 자가 점검: node client/src/shield.check.js
import assert from 'node:assert/strict';
import { createShield } from './shield.js';

const s = createShield();
assert.equal(s.absorb(10, 0), 10, '없으면 그대로 아프다');
s.give('a', 50, 20, 0);
s.give('b', 30, 5, 0);
assert.equal(s.left(0), 80);
assert.equal(s.absorb(40, 0), 0);
assert.equal(s.left(6000), 40, '먼저 끝나는 b 부터 깎이고, 나머지 10 은 a 에서');
assert.equal(s.absorb(100, 6000), 60, '남은 만큼은 체력에서');
s.give('a', 50, 20, 6000);
s.give('a', 50, 20, 7000);
assert.equal(s.left(7000), 50, '같은 곳에서 다시 받으면 쌓이지 않는다');
s.give('a', 20, 20, 7000);
assert.equal(s.left(7000), 50, '더 약한 것이 센 것을 덮지 않는다');
assert.equal(s.until('a'), 27000);
assert.equal(s.left(27000), 0, '시간이 지나면 사라진다');
s.absorb(50, 8000); assert.equal(s.until('a'), 0, '다 깎이면 끝');
console.log('shield.check: ok');
