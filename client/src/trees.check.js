// 나무 모양 점검: node client/src/trees.check.js
// 삼각형 수가 정한 몫을 넘지 않는지 · 거리별 모양을 바꿔 끼울 수 있게 꼭짓점 속성이 같은지 · 뒤집힌 면이나 깨진 수가 없는지
import assert from 'node:assert/strict';
import { roundCanopy, bushCanopy, ovalCanopy, pineCanopy, willowCanopy, deadCanopy, trunkGeometry, swampTrunk, stumpGeometry, oldTrunk, bigStump, treeStretch, FAR_SEG, VERY_FAR_SEG } from './trees.js';

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
// [이름, 거리별 모양, 삼각형 몫] (몫은 다시 만들기 전 값보다 적게 잡았다: docs/나무_설계.md)
const KINDS = [
  ['둥근 나무', [roundCanopy(), roundCanopy(7, undefined, 3.1, FAR_SEG), roundCanopy(7, undefined, 3.1, VERY_FAR_SEG)], [650, 200, 140]],
  ['달걀꼴 나무', [ovalCanopy(), ovalCanopy(FAR_SEG), ovalCanopy(VERY_FAR_SEG)], [350, 170, 130]],
  ['바늘잎나무', [pineCanopy(), pineCanopy(11, 21), pineCanopy(11, 12)], [400, 230, 110]],
  ['버드나무', [willowCanopy(), willowCanopy([7, 5]), willowCanopy([5, 4])], [360, 160, 160]],
  ['풀숲', [bushCanopy(0), bushCanopy(1), bushCanopy(2)], [210, 105, 80]],
  ['고사목', [deadCanopy(), deadCanopy(4), deadCanopy(3)], [170, 130, 100]],
  ['줄기', [trunkGeometry(), trunkGeometry(true), trunkGeometry(2)], [175, 45, 10]],
  ['늪 나무 줄기', [swampTrunk(), swampTrunk(true)], [285, 45]],
  ['그루터기', [stumpGeometry()], [185]],
  ['고목 줄기', [oldTrunk(1.5, 9)], [240]],
  ['고목 그루터기', [bigStump(1.8, 1.1)], [255]],
];
for (const [name, lods, limit] of KINDS) lods.forEach((g, i) => {
  assert.ok(tris(g) <= limit[i], `${name} ${i}단계 삼각형 ${tris(g)} > ${limit[i]}`);
  if (i) assert.ok(tris(g) <= tris(lods[i - 1]), `${name}: 먼 모양이 가까운 모양보다 무겁다`);
  assert.deepEqual(Object.keys(g.attributes).sort(), ['color', 'normal', 'position', 'uv'], `${name} ${i}단계 속성`);
  for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), `${name} ${i}단계 ${k} 에 깨진 수`);
  // 겉면이 바깥을 보는지: 삼각형마다 (넓이 × 앞쪽) 과 나무 축에서 바깥쪽을 견주어 모두 더한다
  const p = g.attributes.position, at = (k) => (g.index ? g.index.getX(k) : k);
  let out = 0;
  for (let t = 0; t < tris(g) * 3; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { const v = at(t + k); return [p.getX(v), p.getY(v), p.getZ(v)]; });
    const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    out += (u[1] * w[2] - u[2] * w[1]) * (a[0] + b[0] + c[0]) + (u[0] * w[1] - u[1] * w[0]) * (a[2] + b[2] + c[2]);
  }
  assert.ok(out > 0, `${name} ${i}단계: 면이 뒤집혔다 (${out})`);
});
for (let i = 0; i < 500; i++) { // 몸집 배율은 부딪힘 원과 어긋나지 않게 좁은 사이에서만
  const [w, h] = treeStretch({ x: i * 13.37 - 3000, z: i * -7.7 });
  assert.ok(w >= 0.93 && w <= 1.07 && h >= 0.9 && h <= 1.12, `${w} ${h}`);
}
console.log('나무 모양 점검 통과');
