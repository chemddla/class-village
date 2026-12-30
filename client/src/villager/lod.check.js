// 먼 거리용 가벼운 모양 검사: node client/src/villager/lod.check.js
import assert from 'node:assert';
import * as THREE from 'three';
import { lodGeometry, shareArrays } from './toon.js';
const g = new THREE.SphereGeometry(1, 48, 32);
// 이음매(uv 가 갈리는 줄)에서 벌어진 틈: 자리로 견줘 짝이 없는 모서리
const open = (geo) => {
  const p = geo.attributes.position, ix = geo.index.array, e = new Map();
  const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4) + 0).join();
  for (let t = 0; t < ix.length; t += 3) {
    const k = [key(ix[t]), key(ix[t + 1]), key(ix[t + 2])];
    if (new Set(k).size < 3) continue;
    for (let j = 0; j < 3; j++) { const a = k[j], b = k[(j + 1) % 3], s = a < b ? 1 : -1, n = a < b ? `${a}|${b}` : `${b}|${a}`; e.set(n, (e.get(n) ?? 0) + s); }
  }
  return [...e.values()].filter(Boolean).length;
};
assert.equal(open(g), 0, '원래 공은 닫혀 있다');
const lo = lodGeometry(g);
assert(lo.index.count < g.index.count * 0.5, '가벼워진다');
assert.equal(open(lo), 0, '가벼운 공에도 틈이 없다');
// 외곽선: 뒤집힌 삼각형이 없다
const p = g.attributes.position, li = lodGeometry(g, 0.2, true, 1 / 5, true).index.array, v = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
for (let t = 0; t < li.length; t += 3) {
  const [a, b, c] = [v(li[t]), v(li[t + 1]), v(li[t + 2])];
  assert(b.clone().sub(a).cross(c.clone().sub(a)).dot(a.add(b).add(c)) > 0, '뒤집힌 외곽선 삼각형');
}
// 면 방향이 없는 꼭짓점은 대표로 뽑히지 않는다 (까만 얼룩)
const plane = new THREE.PlaneGeometry(1, 1, 20, 20).rotateY(-Math.PI / 2), n = plane.attributes.normal; // 방향이 0 이면 옆(-x) 면과 한 묶음이 된다
for (let i = 0; i < n.count; i++) if (i % 4) n.setXYZ(i, 0, 0, 0);
assert(lodGeometry(plane, 0.1, false, 1 / 5).index.array.every((i) => i % 4 === 0), '면 방향이 없는 꼭짓점이 대표가 됐다');
// 내용이 똑같은 배열은 함께 쓰고, 한 값이라도 다르면 제 것을 쓴다
const [s1, s2, s3] = [0, 0, 0].map(() => new THREE.SphereGeometry(1, 8, 6));
s3.attributes.position.setX(5, 9);
for (const x of [s1, s2, s3]) shareArrays(x);
assert(s1.attributes.position.array === s2.attributes.position.array && s1.index.array === s2.index.array && s1.attributes.position !== s2.attributes.position, '같으면 배열만 함께');
assert(s3.attributes.position.array !== s1.attributes.position.array && s3.attributes.position.getX(5) === 9 && s3.attributes.normal.array === s1.attributes.normal.array, '다른 배열은 제 것');
console.log('lod.check: ok', g.index.count / 3, '→', lo.index.count / 3);
