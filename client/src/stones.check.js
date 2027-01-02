// 돌 모양 점검: node client/src/stones.check.js
// 삼각형 수가 정한 몫을 넘지 않는지 · 거리별 모양을 바꿔 끼울 수 있게 꼭짓점 속성이 같은지 · 뒤집힌 면이나 깨진 수가 없는지 · 크기가 부딪힘 원과 어긋나지 않는지
import assert from 'node:assert/strict';
import { rockBox, stoneGeometry, boulderGeometry, snowRock, pebble, mergeStones, trim, hasStone } from './stones.js';

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
// 삼각형마다 겉면이 바깥을 보는지: 가운데가 볼록 덩이 안에 있으니 한 면도 어긋나면 안 된다
function checkShape(g, name, center = [0, 0, 0]) {
  const p = g.attributes.position, at = (k) => (g.index ? g.index.getX(k) : k);
  for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), `${name}: ${k} 에 깨진 수`);
  for (let t = 0; t < tris(g) * 3; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { const v = at(t + k); return [p.getX(v), p.getY(v), p.getZ(v)]; });
    const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    assert.ok(n[0] * (a[0] - center[0]) + n[1] * (a[1] - center[1]) + n[2] * (a[2] - center[2]) > -1e-6, `${name}: 뒤집힌 면 ${t / 3}`);
  }
}
// 씨앗을 넉넉히 돌려 본다: [이름, 잘게 나눈 정도, 삼각형 몫, 가운데에서 가장 멀리] 자갈은 부딪힘이 없어 조금 더 길쭉해도 된다 (docs/돌_설계.md)
for (const [name, fine, limit, reach] of [['자갈', -1, 24, 1.9], ['먼 돌', 0, 36, 1.5], ['보통 돌', 1, 56, 1.5], ['가까운 큰 바위', 2, 80, 1.5]]) for (let seed = 0; seed < 200; seed++) for (const top of [0, 0.55, 0.8]) {
  const g = stoneGeometry(1, seed, top, fine), at = `${name} ${seed}번`;
  assert.ok(tris(g) <= limit && tris(g) >= 8, `${at} 삼각형 ${tris(g)}`);
  assert.ok(hasStone([g]), at);
  checkShape(g, at);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  for (const k of ['x', 'z']) assert.ok(min[k] >= -reach && max[k] <= reach && max[k] - min[k] > 1, `${at} 너비 ${min[k]} ~ ${max[k]}`);
}
checkShape(rockBox(1, 2, 3), '속 네모');
assert.ok(rockBox(1, 2, 3).attributes.uv.array.every((v) => v !== 0), '속 네모에도 돌결이 있다');
// 윗면을 낮게 자른 돌도 이만큼은 솟는다: 쌓아 올린 돌(대결장 석굴)이 뜨지 않게
for (let seed = 0; seed < 300; seed++) { const g = stoneGeometry(1, seed, 0.2); g.computeBoundingBox(); assert.ok(g.boundingBox.max.y > 0.4, `${seed}번 돌이 너무 납작하다 ${g.boundingBox.max.y}`); }
const names = ['color', 'normal', 'position', 'uv'];
const same = (g, name) => assert.deepEqual(Object.keys(g.attributes).sort(), names, `${name} 속성`);
for (const [name, near, far, limit] of [['캐는 바위', boulderGeometry(), boulderGeometry(true), [180, 80]], ...[2, 5, 9].map((s) => [`설산 바위 ${s}`, snowRock(s), snowRock(s, true), [90, 40]])]) {
  [near, far].forEach((g, i) => { same(g, name); assert.ok(tris(g) <= limit[i], `${name} ${i}단계 삼각형 ${tris(g)} > ${limit[i]}`); });
  assert.ok(tris(far) < tris(near), `${name}: 먼 모양이 가까운 모양보다 무겁다`);
}
assert.ok(tris(trim(stoneGeometry(1, 3))) < tris(stoneGeometry(1, 3)), '땅속 면을 뺀다');
assert.equal(tris(mergeStones([pebble(0.2), pebble(0.3)])), tris(pebble(0.2)) + tris(pebble(0.3)));
console.log('돌 모양 점검 통과');
