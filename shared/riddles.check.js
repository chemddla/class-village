// 스핑크스 수수께끼 점검: node shared/riddles.check.js
import assert from 'node:assert/strict';
import { RIDDLES, RIDDLE_ORDERS } from './riddles.js';

assert.ok(RIDDLES.length >= 20 && RIDDLES.length <= 128, `문제 ${RIDDLES.length}개 (번호는 7비트로 전함)`);
assert.equal(new Set(RIDDLES.map((r) => r.q)).size, RIDDLES.length, '같은 문제 없음');
for (const { q, a, ok, why } of RIDDLES) {
  assert.ok(q.endsWith('?') && q.length <= 30, `물음 "${q}" (${q.length}자)`);
  assert.ok(a.length === 3 && new Set(a).size === 3 && a.every((t) => t && t.length <= 5), `"${q}" 답 셋이 서로 다르고 짧음: ${a}`);
  assert.ok(ok >= 0 && ok < 3 && a[ok], `"${q}" 정답이 답 안에 있음`);
  assert.ok(why && why.length <= 34, `"${q}" 까닭 (${why.length}자)`);
  assert.ok(!/\p{Extended_Pictographic}/u.test(q + a.join('') + why), `"${q}" 이모지 없음`);
}
assert.equal(new Set(RIDDLE_ORDERS.map(String)).size, 6);
for (const o of RIDDLE_ORDERS) assert.deepEqual([...o].sort(), [0, 1, 2], '차례마다 답이 하나씩');
console.log(`riddles.check: ok — 수수께끼 ${RIDDLES.length}개`);
