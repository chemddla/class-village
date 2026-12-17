// 학급 기부함 자가 점검: node shared/donate.check.js
import assert from 'node:assert/strict';
import { DONATE, DONATE_GOAL, FEAST, cleanDonate, feastOn, feastXp, feastReady, startFeast, donateTop, cannotDonate } from './donate.js';
import { inBuilt } from './ages.js';
import { isBlocked } from './world.js';

// 저장 글 다시 검사: 틀린 값은 버림
assert.deepEqual(cleanDonate(null), { c: 0, until: 0, n: 0, by: {} });
assert.deepEqual(cleanDonate({ c: -5, by: { 가: 300, 나: 'x', '': 5 } }).by, { 가: 300 });

// 목표가 차면 잔치: 남은 돈은 다음 몫 · 잔치 중엔 또 열지 않음
const d = cleanDonate({ c: DONATE_GOAL + 700 });
assert.ok(feastReady(d, 1000));
startFeast(d, 1000);
assert.equal(d.c, 700);
assert.equal(d.n, 1);
assert.ok(feastOn(d, 1000 + FEAST.min * 60000 - 1) && !feastOn(d, 1000 + FEAST.min * 60000));
assert.equal(feastXp(d, 2000), FEAST.xp);
assert.equal(feastXp(d, d.until), 1);
d.c = DONATE_GOAL;
assert.ok(!feastReady(d, 2000), '잔치 중엔 다음 잔치를 기다린다');
assert.ok(feastReady(d, d.until), '끝나면 바로 다음');
assert.equal(startFeast(cleanDonate({ c: DONATE_GOAL }), 0, true).until, FEAST.testMin * 60000, '테스트 서버는 짧게');

// 순위 · 낼 수 있나
assert.deepEqual(donateTop({ by: { a: 1, b: 9, c: 5 } }, 2), [['b', 9], ['c', 5]]);
assert.equal(cannotDonate(100, 100), '');
assert.match(cannotDonate(101, 100), /많이/);
assert.match(cannotDonate(0, 100), /골라/);

// 기부함은 늘 막고, 둘레(광장)는 지나갈 수 있는 곳
assert.ok(inBuilt(DONATE.x, DONATE.z, {}), '기부함 자리는 막힘');
assert.ok(!isBlocked(DONATE.x, DONATE.z + 1.2) && !inBuilt(DONATE.x + Math.sin(DONATE.rot) * 1.2, DONATE.z + Math.cos(DONATE.rot) * 1.2, {}), '앞자리는 설 수 있음');
console.log('donate.check: 통과');
