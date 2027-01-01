// 바닥 풀 모양 점검: node client/src/grass.check.js
// 삼각형 수가 정한 몫을 넘지 않는지 · 거리별 모양을 바꿔 끼울 수 있는지 · 뿌리가 땅에 닿고 잎 면이 하늘을 보는지
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GRASS, grassTuft, grassBlade, grassTint } from './grass.js';

const tris = (g) => g.index.count / 3;
for (const kind of Object.keys(GRASS)) {
  const near = grassTuft(kind), far = grassTuft(kind, true);
  const [n, f] = kind === 'meadow' ? [32, 12] : [40, 14]; // 들판 풀은 수천 포기라 더 아낀다
  assert.ok(tris(near) <= n && tris(far) <= f, `${kind} 삼각형 ${tris(near)} · ${tris(far)}`);
  for (const g of [near, far]) {
    assert.deepEqual(Object.keys(g.attributes).sort(), ['color', 'normal', 'position', 'uv'], `${kind} 속성`);
    for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), `${kind} ${k} 에 깨진 수`);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox, tall = GRASS[kind].h[1];
    assert.ok(Math.abs(min.y) < 1e-6, `${kind} 뿌리 높이 ${min.y}`);
    assert.ok(max.y > tall * 0.7 && max.y <= tall, `${kind} 키 ${max.y}`);
    assert.ok(Math.max(-min.x, -min.z, max.x, max.z) < tall, `${kind}: 잎이 키보다 넓게 퍼졌다`);
    for (let i = 0; i < g.attributes.normal.count; i++) assert.ok(g.attributes.normal.getY(i) > 0.9, `${kind}: 잎 면이 하늘을 보지 않는다`);
  }
}
assert.equal(tris(grassBlade({ h: 1, color: 0x7da653 })), 8); // 앞뒤 네 장씩
for (let i = 0; i <= 10; i++) { // 포기 색은 땅 색에서 크게 벗어나지 않는다
  const g = new THREE.Color(0xb0da7e), c = grassTint(g.clone(), i / 10);
  for (const k of ['r', 'g', 'b']) assert.ok(c[k] / g[k] > 0.7 && c[k] / g[k] < 1.2, `${k} ${c[k] / g[k]}`);
}
console.log('바닥 풀 모양 점검 통과');
