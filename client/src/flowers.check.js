// 꽃(채집하는 꽃·심는 꽃) 모양 점검: node client/src/flowers.check.js
// 삼각형 수가 정한 몫을 넘지 않는지 · 거리별 모양을 바꿔 끼울 수 있는지(속성이 같은지) · 뿌리가 땅에 닿는지 · 뒤집힌 면이 없는지
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as F from './flowers.js';

const tris = (g) => g.index.count / 3;
const LIMIT = { dandelionLeaves: [190, 45], dandelionBlooms: [270, 40], dandelionPuffs: [520, 160], roseLeaves: [480, 170, 30], roseBlooms: [880, 240, 40], lotusPlant: [460, 310] }; // 장미가 가장 많이 심긴다
for (const [name, limit] of Object.entries(LIMIT)) {
  const lods = limit.map((_, k) => (name === 'lotusPlant' ? F.lotusPlant(0xf4a6c4, k) : F[name](k)));
  lods.forEach((g, k) => {
    assert.ok(tris(g) <= limit[k], `${name} ${k}단계 삼각형 ${tris(g)} > ${limit[k]}`);
    assert.deepEqual(Object.keys(g.attributes).sort(), Object.keys(lods[0].attributes).sort(), `${name}: 거리별 모양의 속성이 다르다`);
    for (const a in g.attributes) assert.ok(g.attributes[a].array.every(Number.isFinite), `${name} ${a} 에 깨진 수`);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    assert.ok(min.y > -0.06 && max.y < 0.55, `${name} 높이 ${min.y} ~ ${max.y}`);
    if (/Leaves|Plant/.test(name)) assert.ok(min.y < 0.035, `${name} 뿌리가 떠 있다 ${min.y}`);
  });
}
// 송이는 통째로 줄기 끝을 따라 흔들린다: 바람 받는 높이가 송이마다 하나 (대가 둘이라 두 값)
for (const k of [0, 1]) for (const g of [F.dandelionBlooms(k), F.dandelionPuffs(k)]) assert.equal(new Set(g.attributes.bend.array).size, 2);
// 장미·연꽃은 한쪽 면만 그리므로 꽃잎마다 위를 보는 면과 아래를 보는 면이 다 있어야 한다
for (const g of [...F.roseBloom().slice(0, 5), ...F.lotusBloom().slice(0, 8), ...F.cosmosBloom(0xffffff).slice(0, 8), ...F.pansyBloom(0xffffff).slice(0, 5).map((p) => p.rotateX(-Math.PI / 4))]) {
  const y = [], p = g.attributes.position, v = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < g.index.count; i += 3) { v.forEach((o, j) => o.fromBufferAttribute(p, g.index.getX(i + j))); y.push(new THREE.Triangle(...v).getNormal(new THREE.Vector3()).y); }
  assert.ok(y.some((n) => n > 0.2) && y.some((n) => n < -0.2), '꽃잎 한쪽 면이 비었다');
}
// 심는 꽃: 종류 × 자란 단계 × 가까이·멀리. 마을에 120포기까지 심으므로 몫을 작게 잡는다
const PLANTED = { tulip: [[65, 40], [240, 150], [660, 310]], cosmos: [[65, 40], [400, 170], [1060, 350]], pansy: [[65, 40], [370, 160], [1060, 370]], rose: [[65, 40], [590, 235], [1340, 390]] };
for (const [sp, stages] of Object.entries(PLANTED)) stages.forEach((limit, stage) => limit.forEach((max, far) => {
  const g = F.plantedFlower(sp, 0xff5a5a, stage, !!far), name = `${sp} ${stage}단계${far ? ' 멀리' : ''}`;
  assert.ok(tris(g) <= max, `${name} 삼각형 ${tris(g)} > ${max}`);
  assert.deepEqual(Object.keys(g.attributes).sort(), ['color', 'normal', 'position'], `${name}: 마을의 다른 조각과 합칠 수 없는 속성`);
  for (const a in g.attributes) assert.ok(g.attributes[a].array.every(Number.isFinite), `${name} ${a} 에 깨진 수`);
  g.computeBoundingBox();
  const { min, max: top } = g.boundingBox;
  assert.ok(min.y > -0.08 && min.y < 0.035 && top.y < 0.7, `${name} 높이 ${min.y} ~ ${top.y}`);
}));
console.log('꽃 모양 점검 통과');
