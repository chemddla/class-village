// 경로 길이·점 계산 검사: node client/src/path-trace.check.js
import assert from 'node:assert';
import { trace } from './path-trace.js';
const near = (a, b, e = 0.01) => assert(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const at = (d, k, x, y) => { const t = trace(d), p = t.at(t.len * k); near(p.x, x); near(p.y, y); };
near(trace('M0 0h3v4').len, 7);
near(trace('M1 1L4 5').len, 5);
near(trace('M0 0h4v3z').len, 12);
near(trace('M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0Z').len, 20 * Math.PI);
at('M2 12a10 10 0 1 0 20 0', 0.5, 12, 22); // sweep 0: 아래로 돈다
at('M2 12a10 10 0 0 1 20 0', 0.5, 12, 2);
at('M0 0C0 4 8 4 8 0', 0.5, 4, 3);
at('M0 0Q4 8 8 0', 0.5, 4, 4);
at('M0 0C0 2 4 2 4 0S8 -2 8 0', 0.5, 4, 0); // s: 앞 곡선의 손잡이를 뒤집어 잇는다
at('M0 0q2 4 4 0t4 0', 0.75, 6, -2);
near(trace('M0 0a1 1 0 0 1 10 0').len, 5 * Math.PI); // 반지름이 모자라면 키운다
console.log('path-trace.check: ok');
