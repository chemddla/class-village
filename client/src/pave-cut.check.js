// 바닥 돌 자르기 검사: node client/src/pave-cut.check.js
import assert from 'node:assert/strict';
import { clipRing, ringArea, cutOut } from './pave-cut.js';
import { DECOR_SPOTS, paveCovers } from '../../shared/decor.js';

const box = (x, z, w = 1, d = 1) => [[x - w / 2, z - d / 2], [x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2]];
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const cut = (ring, o, x, z) => ringArea(cutOut(ring, o, x, z, 0.71));

const whole = box(0, 0);
assert.equal(clipRing(whole, -5, 0, 1, 0), whole, '안 걸친 돌은 그대로');
near(ringArea(clipRing(whole, 0.25, 0, 1, 0)), 0.25);
near(ringArea(clipRing(whole, 0, 0, 1, 1)), 0.5);
assert.equal(clipRing(whole, 5, 0, 1, 0).length, 0, '다 잘리면 빈 배열');

const road = { area: { rects: [[0, 10, 0, 3]] } };
near(cut(box(5, 0), road, 5, 0), 0.5); // 옆 변에 반 걸침
near(cut(box(0, 1.5), road, 0, 1.5), 0.5); // 끝 변에 반 걸침
near(cut(box(5, -0.6), road, 5, -0.6), 1);
near(cut(box(5, 1.5), road, 5, 1.5), 0); // 통째로 안
const lane = { area: { path: [[0, 0], [10, 0], [20, 0]], w: 3 } };
near(cut(box(10, 1.5), lane, 10, 1.5), 0.5); // 토막이 이어지는 점에서도 옆 변만
near(cut(box(20, 0), lane, 20, 0), 0.5);
const plaza = { x: 0, z: 0, area: { r: 4 } };
near(cut(box(4, 0), plaza, 4, 0), 0.5);

// 길 가운데 선에 길이 0 인 토막이 없다 (있으면 방향이 없어 이음매가 비스듬해진다)
for (const s of DECOR_SPOTS) for (let i = 1; i < (s.area?.path?.length ?? 0); i++) assert.ok(Math.hypot(s.area.path[i][0] - s.area.path[i - 1][0], s.area.path[i][1] - s.area.path[i - 1][1]) > 0.01, `${s.id} 겹친 점`);
// 마을의 곧은 길·광장 어디에 걸쳐도, 자르고 남은 돌 가운데는 그 바닥 밖이다
for (const s of DECOR_SPOTS) if (s.cat === 'pave' && (s.area.r || s.area.path?.length === 2)) for (let i = 0; i < 60; i++) {
  const [px, pz] = s.area.r ? [s.x + Math.cos(i) * s.area.r, s.z + Math.sin(i) * s.area.r] : s.area.path[0].map((v, k) => v + ((s.area.path[1][k] - v) * i) / 59 + Math.sin(i * 7 + k) * 1.5);
  const ring = cutOut(box(px, pz, 0.6, 0.6), s, px, pz, 0.43);
  if (ringArea(ring) < 0.006) continue;
  assert.ok(!paveCovers(s, ring.reduce((a, q) => a + q[0], 0) / ring.length, ring.reduce((a, q) => a + q[1], 0) / ring.length, -0.03), `${s.id} 안에 돌이 남았다`);
}
console.log('pave-cut.check: ok');
