// 선명도 올리고 내리기 검사: node client/src/sharp.check.js
import assert from 'node:assert';
import { sharpener } from './sharp.js';
const run = (f, sec, on, times) => { let r = 0; for (let i = 0; i < times && !r; i++) r = f(sec, on); return r; };
let f = sharpener();
assert.equal(run(f, 1 / 60, false, 59), 0, '30초가 되기 전에는 올리지 않는다');
assert.equal(f(1 / 60, false), 1, '30초 내내 빠르면 올린다');
assert.equal(run(f, 1 / 55, true, 500), 0, '올린 뒤에도 빠르면 그대로');
assert.equal(run(f, 1 / 40, true, 5), 0, '잠깐 느린 것은 봐준다');
f(1 / 60, true);
assert.equal(run(f, 1 / 40, true, 5), 0, '이어지지 않으면 다시 센다');
assert.equal(f(1 / 40, true), -1, '3초 이어서 느리면 되돌린다');
assert.equal(run(f, 1 / 90, false, 1000), 0, '되돌린 탭에서는 다시 올리지 않는다');
f = sharpener();
assert.equal(run(f, 1 / 30, false, 1000), 0, '30Hz 기기는 올리지 않는다');
run(f, 1 / 60, false, 59); f(NaN, false);
assert.equal(run(f, 1 / 60, false, 59), 0, '모르는 구간이 끼면 다시 센다');
console.log('sharp.check: ok');
