// mergeParts 가 mergeGeometries(toNonIndexed) 와 같은 삼각형·같은 외곽선 껍질을, weld·indexedNormals 가 three 의 것과 같은 값을 내는지. 실행: node client/src/weld.check.js
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeParts, weld, indexedNormals } from './weld.js';

const paint = (g, r) => g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(r), 3));
const make = (big) => [
  paint(new THREE.BoxGeometry(1, 2, 3).translate(4, 0, 0), 0.1),
  paint(new THREE.OctahedronGeometry(0.5), 0.2), // index 가 없는 도형
  paint(new THREE.SphereGeometry(1, big ? 300 : 8, big ? 300 : 6).translate(0, 5, 0), 0.3), // big: 꼭짓점이 65535 를 넘는 묶음
];
const soup = (g, name) => Array.from(g.toNonIndexed().attributes[name].array);
const warn = console.warn;
console.warn = () => {}; // toNonIndexed 를 두 번 부른다는 안내
for (const big of [false, true]) {
  const now = mergeParts(make(big));
  const old = mergeGeometries(make(big).map((g) => (g.index ? g.toNonIndexed() : g)));
  const soupOf = (name) => assert.deepEqual(soup(now, name), Array.from(old.attributes[name].array), `${name} ${big}`);
  for (const name of ['position', 'normal', 'color']) soupOf(name);
  assert.equal(now.index.array.constructor, big ? Uint32Array : Uint16Array);
  const hull = (g) => { const h = new THREE.BufferGeometry().setAttribute('position', g.attributes.position); if (g.index) h.setIndex(g.index); return weld(h); };
  const a = hull(now), b = hull(old);
  assert.deepEqual(Array.from(a.index.array), Array.from(b.index.array));
  assert.deepEqual(Array.from(a.attributes.position.array), Array.from(b.attributes.position.array));
}
console.warn = warn;
// 외곽선 껍질: 뾰족한 끝·이음새·상자 모서리·번호 없는 도형·뼈 무게(정수로 눌러 담은 것까지)
const bits = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('hex');
const skin = (g, W, norm) => { const n = g.attributes.position.count; return g
  .setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from({ length: n * 4 }, (_, i) => (i >> 5) % 7), 4))
  .setAttribute('skinWeight', new THREE.BufferAttribute(W.from({ length: n * 4 }, (_, i) => (norm ? 40 : 0.2) * ((i >> 4) % 5)), 4, norm)); };
for (const src of [
  new THREE.LatheGeometry([[0, 0], [0.4, 0.1], [0.5, 0.6], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 24), new THREE.SphereGeometry(0.3, 28, 20), new THREE.BoxGeometry(1, 2, 3),
  new THREE.ConeGeometry(0.2, 0.5, 9), new THREE.OctahedronGeometry(0.5, 2), skin(new THREE.SphereGeometry(0.1, 24, 18), Float32Array, false), skin(new THREE.CylinderGeometry(0.1, 0.2, 1), Uint8Array, true),
]) {
  src.deleteAttribute('normal'); src.deleteAttribute('uv');
  const a = weld(src), b = mergeVertices(src);
  assert.deepEqual(Array.from(a.index.array), Array.from(b.index.array), src.type);
  for (const k in b.attributes) assert.deepEqual(Array.from(a.attributes[k].array), Array.from(b.attributes[k].array), `${src.type} ${k}`);
  const c = a.clone(); // 셈이 비트까지 같아야 한다
  indexedNormals(a); c.computeVertexNormals();
  assert.equal(bits(a.attributes.normal.array), bits(c.attributes.normal.array), `${src.type} 법선`);
}
console.log('weld.check 통과');
