// 지도 아이콘·이름 자리 검사: node client/src/map-marks.check.js
import assert from 'node:assert/strict';
import { PLOTS } from '../../shared/world.js';
import { PLOT_ICON, spreadMarks, placeNames } from './map-marks.js';

assert.deepEqual(PLOTS.filter((p) => !PLOT_ICON[p.id]).map((p) => p.name), [], '모든 건물에 지도 그림이 있다 (없으면 공사 중 그림이 나온다)');
for (const [s, px] of [[1.5, 14], [4, 22]]) { // 작은 지도 · 큰 지도 (지도 1m 의 픽셀 수, 아이콘 크기)
  const from = PLOTS.map((p) => [p.x * s, p.z * s]), at = spreadMarks(from, px * 1.4);
  for (let i = 0; i < at.length; i++) {
    assert.ok(Math.hypot(at[i][0] - from[i][0], at[i][1] - from[i][1]) < px * 1.6, `${PLOTS[i].name} 아이콘이 제자리에서 멀지 않다`);
    for (let j = i + 1; j < at.length; j++) assert.ok(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]) > px * 1.36, `${PLOTS[i].name} · ${PLOTS[j].name} 아이콘이 안 겹친다`);
  }
}
for (const s of [2, 4, 6]) { // 큰 지도 배율 1 · 2 · 3
  const at = spreadMarks(PLOTS.map((p) => [p.x * s, p.z * s]), 31), w = PLOTS.map((p) => p.name.replace(/ 터$/, '').length * 12.5), off = placeNames(at, w, 22, 1000);
  if (s > 2) assert.ok(off.every(Boolean), '조금만 가까이 보면 이름이 다 나온다');
  at.forEach(([x, y], i) => off[i] && at.forEach(([u, v], k) => {
    if (i !== k) assert.ok(Math.abs(x + off[i][0] - u) >= w[i] / 2 + 14.9 || Math.abs(y + off[i][1] - v) >= 7.9 + 14.9, `${PLOTS[i].name} 이름이 ${PLOTS[k].name} 아이콘을 안 가린다`);
  }));
}
assert.deepEqual(spreadMarks([[0, 0], [0, 0]], 10).map((p) => p[1]), [0, 0], '똑같은 자리도 옆으로 떼어 놓는다');
console.log('map-marks.check: ok');
