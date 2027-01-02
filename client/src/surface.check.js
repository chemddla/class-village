// 시설물 겉면 점검: node client/src/surface.check.js
// 색마다 알맞은 결이 골라지는지 · 결 자리(uv)가 제 그림 칸을 벗어나지 않는지 · 나뭇결이 긴 쪽을 따라 흐르는지 · 새 부품의 면이 바깥을 보는지 · 삼각형이 정한 몫을 넘지 않는지
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SKINS, skinOf, mergeSkinned, wear, logGeometry, hewn, roofSlope } from './surface.js';

const NAMES = Object.keys(SKINS);
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const paint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [k.r, k.g, k.b][i % 3]), 3)); return g; };
const kindOf = (g, i) => NAMES[Math.floor(g.attributes.uv.getX(i) / 64) - 1] ?? null;

// 1) 색으로 고르기
for (const [hex, skin] of [[0x9a6a45, 'wood'], [0xe3b87f, 'wood'], [0xb3ada2, 'stone'], [0xcdae68, 'thatch'], [0x5a5550, null], [0x6fb44f, null], [0xcfe6ee, null], [0xffffff, null], [0xe0503a, null]]) assert.equal(skinOf(hex), skin, `색 ${hex.toString(16)}`);

// 2) 합친 도형: 부품마다 제 결 · 결 자리는 종류 번호 × 64 안에 · 세모마다 한 가지 결만 (섞이면 그림이 찢어진다)
const all = mergeSkinned([
  paint(new THREE.BoxGeometry(3, 0.3, 0.4).translate(40, 1, -60), 0x9a6a45), wear(paint(new THREE.BoxGeometry(1, 2, 0.1), 0xffffff), 'plank'), paint(new THREE.CylinderGeometry(0.2, 0.2, 2, 8), 0x9a6a45),
  paint(new THREE.IcosahedronGeometry(0.5, 0), 0xb3ada2), paint(new THREE.SphereGeometry(0.3, 6, 5), 0x6fb44f), wear(paint(new THREE.CylinderGeometry(1, 1, 30, 12, 1, true), 0xb3ada2), 'wall'),
  logGeometry(0.2, 3, 0x9a6a45, { seed: 2 }), hewn(1, 0.3, 0.5, 0xb3ada2, 3), roofSlope(9, [3, 2], [0, 4], 0xcdae68, { skin: 'thatch' }),
]);
assert.deepEqual(Object.keys(all.attributes).sort(), ['color', 'normal', 'position', 'uv']);
assert.equal(all.index, null, '번호 없는 삼각형이어야 짓는 모습(build.js)이 한 면씩 나타난다');
for (const k in all.attributes) assert.ok(all.attributes[k].array.every(Number.isFinite), `${k} 에 깨진 수`);
const seen = new Set();
for (let i = 0; i < all.attributes.position.count; i += 3) {
  const a = kindOf(all, i);
  seen.add(a);
  assert.ok(a === kindOf(all, i + 1) && a === kindOf(all, i + 2), `세모 ${i / 3}: 결이 섞였다`);
  for (let k = i; k < i + 3; k++) { const u = all.attributes.uv.getX(k); assert.ok(u >= 0 && u < (NAMES.length + 1) * 64, `결 자리 ${u}`); }
}
for (const k of ['wood', 'plank', 'stone', 'wall', 'thatch', 'end', null]) assert.ok(seen.has(k), `${k} 결이 안 쓰였다`);

// 3) 나뭇결은 긴 쪽: 3m 각목의 가장 긴 모서리를 따라 u 가 변한다
for (const size of [[3, 0.2, 0.3], [0.2, 3, 0.3], [0.3, 0.2, 3]]) {
  const g = mergeSkinned([paint(new THREE.BoxGeometry(...size), 0x9a6a45)]), p = g.attributes.position, uv = g.attributes.uv, axis = size.indexOf(3);
  for (let i = 0; i < p.count; i += 3) for (const [a, b] of [[i, i + 1], [i + 1, i + 2]]) {
    const d = [0, 1, 2].map((k) => Math.abs(p.array[a * 3 + k] - p.array[b * 3 + k]));
    if (d[axis] > 2.9 && d.filter((v) => v > 0.01).length === 1) assert.ok(Math.abs(uv.getX(a) - uv.getX(b)) > 2 && Math.abs(uv.getY(a) - uv.getY(b)) < 0.01, `각목 ${size}: 나뭇결이 짧은 쪽으로 흐른다`);
  }
}

// 3-2) 먼 지역(사막·설산: x 와 z 가 수백 m 차이)에 놓은 도형도 가까이 놓은 것과 결이 같다 (한 줄로 뭉개지지 않는다)
{
  const at = (x, z) => mergeSkinned([wear(paint(new THREE.SphereGeometry(2, 10, 8).translate(x, 0, z), 0xb3ada2), 'stone')]).attributes.uv;
  const near = at(0, 0), far = at(986, 378), span = (uv, i) => Math.hypot(uv.getX(i) - uv.getX(i + 1), uv.getY(i) - uv.getY(i + 1));
  for (let i = 0; i < near.count; i += 3) assert.ok(Math.abs(span(near, i) - span(far, i)) < 0.01, `먼 곳에서 결이 뭉개진다: 세모 ${i / 3}`);
}

// 4) 겉면이 바깥을 보는지 (세모마다 도형 가운데에서 바깥쪽을 본다: 모두 볼록한 모양이라 하나도 안쪽을 보면 안 된다) · 삼각형 몫
for (const [name, g, limit] of [
  ['통나무', logGeometry(0.2, 3, 0x9a6a45), 32], ['다듬은 돌', hewn(1, 0.3, 0.5, 0xb3ada2), 12],
  ['앞 비탈', roofSlope(6, [3, 2], [0, 4], 0x8a5a36, { sag: 0, rag: 0 }), 84], ['뒤 비탈', roofSlope(6, [-3, 2], [0, 4], 0x8a5a36, { sag: 0, rag: 0 }), 84],
]) {
  const p = g.attributes.position, v = [0, 1, 2].map(() => new THREE.Vector3()), mid = new THREE.Box3().setFromBufferAttribute(p).getCenter(new THREE.Vector3());
  for (let t = 0; t < tris(g) * 3; t += 3) {
    v.forEach((q, k) => q.fromBufferAttribute(p, g.index ? g.index.getX(t + k) : t + k).sub(mid));
    const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
    assert.ok(n.dot(v[0]) > -1e-9, `${name}: 세모 ${t / 3} 이 안쪽을 본다`);
  }
  assert.ok(tris(g) <= limit, `${name}: 삼각형 ${tris(g)} > ${limit}`);
}
// 지붕 양 끝은 들리기만 한다: 가운데보다 내려가면 벽 위 통나무가 지붕을 뚫고 나온다
{
  const ridge = (x) => { const g = roofSlope(8, [3, 2], [0, 4], 0x8a5a36, { rag: 0, sag: 0.1 }), p = g.attributes.position; let y = -9; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x) < 0.5) y = Math.max(y, p.getY(i)); return y; };
  assert.ok(ridge(4) > ridge(0), '지붕 끝이 들리지 않는다');
}
console.log('시설물 겉면 점검 통과');
