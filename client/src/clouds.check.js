// 구름 섞기 점검: node client/src/clouds.check.js
import assert from 'node:assert/strict';
import { KINDS, SKY_NAMES, skyId, skyMix } from './clouds.js';

const seen = new Set();
for (const wx of ['clear', 'rain', 'snow', 'petals', 'leaves']) for (let day = 0; day < 10; day++) for (let tod = 0; tod < 1; tod += 0.01) {
  const m = skyMix(wx, tod, day), sum = Object.values(m).reduce((a, b) => a + b, 0);
  assert.ok(sum > 0.2 && sum <= 1, `${wx} ${day} ${tod}: 몫의 합 ${sum}`); // 1 을 넘으면 뒤쪽 종류가 아예 안 뜬다
  for (const [k, v] of Object.entries(m)) { assert.ok(KINDS[k] && v >= 0, k); if (v > 0) seen.add(k); }
}
assert.deepEqual([...seen].sort(), Object.keys(KINDS).sort(), '한 번도 안 뜨는 구름이 있다');
for (let d = 0; d < 60; d++) assert.notEqual(skyId('clear', d), skyId('clear', d + 1), `${d}일과 다음 날 하늘이 같다`);
assert.equal(new Set(Array.from({ length: 5 }, (_, d) => skyId('clear', d))).size, 5); // 닷새면 모두 한 번씩
assert.ok(SKY_NAMES[skyId('모르는 날씨', -3)]);
assert.ok(skyMix('clear', 0.42, 1).tower > skyMix('clear', 0.95, 1).tower); // 소나기구름은 한낮에 많다
console.log('구름 섞기 점검 통과');
