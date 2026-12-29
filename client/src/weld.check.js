// mergeParts 가 mergeGeometries(toNonIndexed) 와 같은 삼각형·같은 외곽선 껍질을 내는지. 실행: node client/src/weld.check.js
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeParts, weld } from './weld.js';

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
console.log('weld.check 통과');
