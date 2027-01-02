// 자연물 모양 점검: node client/src/nature.check.js
// 삼각형 수가 정한 몫을 넘지 않는지 · 깨진 수가 없는지 · 면이 뒤집히지 않았는지 · 거리별 모양을 바꿔 끼울 수 있는지(속성이 같은지) · 먼 모양이 더 가벼운지
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as N from './nature.js';

const tris = (g) => g.index.count / 3;
// 이름: [만들기, 삼각형 몫, 속이 찬 덩이면 바깥을 보는 면의 비율]
const SHAPES = {
  통나무: [() => N.logGeometry(), 125, 0.9],
  건초더미: [() => N.hayGeometry(), 160, 0.9],
  '버섯 무리': [() => N.mushroomCluster(0), 200],
  '버섯 무리 멀리': [() => N.mushroomCluster(1), 60],
  '버섯 무리 아주 멀리': [() => N.mushroomCluster(2), 48],
  느타리: [() => N.pickMushroom('mush_oyster', 0xc9bca6), 170],
  표고: [() => N.pickMushroom('mush_shiitake', 0x7a4a2c), 90],
  싸리버섯: [() => N.pickMushroom('mush_coral', 0xf2c25a), 165],
  빛버섯: [() => N.pickMushroom('mush_glow', 0x6fe0e8), 130],
  '숲 빛버섯 갓': [() => N.glowCap(), 50],
  연잎: [() => N.padGeometry(), 14],
  연꽃: [() => N.lotusGeometry(0.2), 130],
  '연꽃 봉오리': [() => N.lotusGeometry(0.2, 0xf4a6c4, 0), 50],
  '들꽃 머리': [() => N.daisyHead(), 24],
  '들꽃 줄기': [() => N.daisyStem(), 12],
  선인장: [() => N.cactusGeometry(), 340],
  '선인장 멀리': [() => N.cactusGeometry(6), 220],
  '둥근 선인장': [() => N.barrelGeometry(), 230],
  '둥근 선인장 멀리': [() => N.barrelGeometry(6), 130],
};
const made = {};
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), mid = new THREE.Vector3(), n = new THREE.Vector3(), vn = new THREE.Vector3();
for (const [name, [make, limit, out]] of Object.entries(SHAPES)) {
  const g = (made[name] = make()), p = g.attributes.position, nor = g.attributes.normal;
  assert.ok(tris(g) <= limit, `${name} 삼각형 ${tris(g)} > ${limit}`);
  for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), `${name} ${k} 에 깨진 수`);
  assert.ok(g.attributes.look && g.attributes.color && nor, `${name}: 무늬·색·법선 가운데 빠진 것이 있다`);
  g.computeBoundingBox();
  // 무늬 종류(look 의 십의 자리)는 삼각형 안에서 같아야 한다: 가로 자리가 9 를 넘거나 0 아래로 내려가면 엉뚱한 무늬가 번진다
  const kind = (i) => Math.floor(g.attributes.look.getX(i) / 10);
  for (let i = 0; i < g.index.count; i += 3) assert.ok(new Set([0, 1, 2].map((k) => kind(g.index.getX(i + k)))).size === 1, `${name}: 삼각형 하나에 무늬가 섞였다`);
  const mid0 = g.boundingBox.getCenter(new THREE.Vector3());
  let outward = 0, flat = 0, agree = 0;
  for (let i = 0; i < g.index.count; i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => g.index.getX(i + k));
    a.fromBufferAttribute(p, x); b.fromBufferAttribute(p, y); c.fromBufferAttribute(p, z);
    mid.copy(a).add(b).add(c).divideScalar(3);
    n.copy(b).sub(a).cross(c.sub(a));
    if (n.length() < 1e-9) { flat++; continue; }
    if (n.dot(mid.sub(mid0)) > 0) outward++;
    vn.fromBufferAttribute(nor, x).add(a.fromBufferAttribute(nor, y)).add(a.fromBufferAttribute(nor, z));
    if (n.dot(vn) > 0) agree++;
  }
  assert.ok(flat <= tris(g) * 0.02, `${name}: 넓이 없는 삼각형이 ${flat}개`);
  if (out) assert.ok(outward >= tris(g) * out, `${name}: 뒤집힌 면이 많다 (${outward}/${tris(g)})`);
  if (!/들꽃|연꽃|연잎/.test(name)) assert.ok(agree >= tris(g) * 0.95, `${name}: 법선과 면의 방향이 다르다 (${agree}/${tris(g)})`);
}
// 거리별 모양: 같은 메시에 갈아 끼우므로 속성이 같아야 한다
for (const [near, ...far] of [['버섯 무리', '버섯 무리 멀리', '버섯 무리 아주 멀리'], ['선인장', '선인장 멀리'], ['둥근 선인장', '둥근 선인장 멀리']]) {
  let last = made[near];
  for (const k of far) {
    assert.deepEqual(Object.keys(made[k].attributes).sort(), Object.keys(last.attributes).sort(), `${k}: 속성이 다르다`);
    assert.ok(tris(made[k]) < tris(last), `${k}: 가까운 모양보다 가볍지 않다`);
    last = made[k];
  }
}
for (const f of [N.daisyHead, N.daisyStem]) assert.ok(tris(f(true)) < tris(f()), '들꽃: 먼 모양이 가볍지 않다');
assert.ok(tris(N.palmTrunk((y) => y * 0.1, false)) < tris(N.palmTrunk((y) => y * 0.1)), '야자 줄기: 먼 모양이 가볍지 않다');
for (const f of [true, false]) { // 줄기 높이가 무늬의 가로 자리다
  const l = N.palmTrunk((y) => y * 0.1, f).attributes.look;
  for (let i = 0; i < l.count; i++) assert.equal(Math.floor(l.getX(i) / 10), N.LOOK.bark, '야자 줄기: 무늬 자리가 넘친다');
}
console.log(`자연물 모양 점검 통과: ${Object.entries(made).map(([k, g]) => `${k} ${tris(g)}`).join(' · ')}`);
