// 깊은 숲 (가명, docs/숲_사냥터_설계.md): 들판 옆 따로 있는 Lv20~30 사냥터. 자리·길·덤불·부딪힘은 shared/forest.js
// 여기서는 땅(구역마다 색) · 둘레 숲 · 덤불 덩이 · 띄엄띄엄 선 나무 · 풀 · 버섯 · 반딧불 숲속의 빛나는 버섯 · 포탈만 그린다
// 숲 안에 있을 때만 보인다 (main.js showForest)
// 도형 자료만 70MB 라 처음에는 포탈만 만들고, 들판에서 숲 포탈에 다가가거나 숲에 들어설 때 한 조각씩 나눠 만든다 (main.js forestBuild)
import { gatherCells } from './gather-cells.js';
import * as THREE from 'three';
import { FOREST, FOREST_EDGE, FOREST_MID, FOREST_MAP, FOREST_WALLS, forestEdge, forestDepth, forestPathDist, FOREST_PATH_HALF, FOREST_ENTRY, FOREST_POND, POND_R, FOREST_OLD_TREE, FOREST_SPRINGS, forestSpringAt } from '../../shared/forest.js';
import { PORTALS, FOREST_GATHER } from '../../shared/world.js';
import { toon, windToon, swayToon, basic, vertexColorToonMany, addOutline, TREE_LINE, instancedCells, tiled, gridGeometry, indexedNormals } from './materials.js';
import { grassTuft, grassTint, bladed } from './grass.js';
import { snowGround, edgeLayer, trailIn, seasonLeaves } from './village.js';
import { roundCanopy, oldTrunk, grained } from './trees.js';
import { treeSteps } from './field.js';
import { propParts, plantBushes, natureToonMany } from './props.js';
import { glowCap } from './nature.js';
import { buildPortal } from './portal.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 엄마곰의 굴 포탈 뒤 고목 (shared/forest.js FOREST_OLD_TREE): 아주 굵은 밑동 · 땅 위로 드러난 뿌리 · 크고 짙은 잎 (다른 나무와 같은 잎가지 판, trees.js)
function buildOldTree() {
  const { x, z, r } = FOREST_OLD_TREE;
  const body = addOutline(new THREE.Mesh(oldTrunk(r, 9).translate(x, 0, z), grained(toon(0x7a5636, { vertexColors: true }), 'bark')), TREE_LINE.trunk);
  const K = 3, blobs = [[0, 11, 0, 4.8], [2.8, 9.5, 1.2, 3.4], [-2.9, 9.8, -0.8, 3.5], [0.8, 9, -2.8, 3.2], [-1, 13.2, 0.6, 3.2]].map((b) => b.map((v) => v / K)); // 작게 만들어 키운다: 잎도 세 배 큰 고목 잎
  const leaves = new THREE.Mesh(roundCanopy(37, blobs, 16.4 / K), seasonLeaves(swayToon(0x4f8a50, { vertexColors: true })));
  leaves.position.set(x, 0, z); leaves.scale.setScalar(K);
  body.add(addOutline(leaves, TREE_LINE.leaf / K, { sway: true }));
  return body;
}
const GATE = PORTALS.find((p) => p.to === PORTALS.findIndex((q) => q.lock === 'forest')); // 숲 → 들판 포탈
const W1 = FOREST_WALLS[0].r, W2 = FOREST_WALLS[1].r;
// 땅 색: 어귀(햇빛 든 숲 바닥) → 이끼 골짜기(푸른 이끼) → 반딧불 숲속(어스름)
const FLOOR = [new THREE.Color(0x6e9a52), new THREE.Color(0x557f4c), new THREE.Color(0x3a5a46)]; // 들판보다 짙은 초록
const FLOOR_B = [new THREE.Color(0x628d48), new THREE.Color(0x4a7343), new THREE.Color(0x31503e)];
const OUTSIDE = new THREE.Color(0x3d6339); // 가장자리 밖 숲 바닥
const DIRT = [new THREE.Color(0xb89c70), new THREE.Color(0x9e8a66), new THREE.Color(0x7a6b55)];
const THICK = new THREE.Color(0x44683d); // 덤불 밑
const MUD = new THREE.Color(0x7d6a4c), WATER = new THREE.Color(0x4f9fc4), WATER_IN = new THREE.Color(0x3b7fae); // 웅덩이 둘레 진흙 · 얕은 물 · 가운데

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const noise = (x, z) => (Math.sin(x * 0.29) * Math.cos(z * 0.31) + Math.sin((x + z) * 0.17) * 0.6) * 0.5 + 0.5;
const smooth = THREE.MathUtils.smoothstep;
// 깊이 0~2 (구역 사이는 부드럽게): 어귀 0 · 골짜기 1 · 반딧불 2
const depthOf = (x, z) => { const d = forestDepth(x, z); return smooth(d, W1 - 6, W1 + 6) + smooth(d, W2 - 6, W2 + 6); };
const mix3 = (list, t, out) => (t < 1 ? out.copy(list[0]).lerp(list[1], t) : out.copy(list[1]).lerp(list[2], t - 1));
const floorMix = new THREE.Color();
const floorAt = (x, z, t, out) => mix3(FLOOR, t, out).lerp(mix3(FLOOR_B, t, floorMix), noise(x, z)); // 숲 바닥 색 (풀포기도 이 색에서 자란다)
// 샘과 웅덩이 물 위인지 (물가 반 걸음까지): 버섯·풀을 심지 않는다
const onWater = (x, z) => !!forestSpringAt(x, z, -0.6) || Math.hypot(x - FOREST_POND.x, z - FOREST_POND.z) < POND_R + 0.8;
const inThicket = (x, z, pad = 0) => FOREST_MAP.thickets.some((t) => (x - t.x) ** 2 + (z - t.z) ** 2 < (t.r + pad) ** 2);

function* buildGround(low) {
  const size = Math.max(FOREST.x1 - FOREST.x0, FOREST.z1 - FOREST.z0) + 2 * FOREST_EDGE + 6;
  const cell = low ? 1.6 : 1.25; // 들판(1m)보다 넓어서 칸을 조금 키운다: 꼭짓점 수가 들판과 비슷하게
  const seg = Math.round(size / cell);
  const geo = gridGeometry(size, seg).translate(FOREST_MID.x, 0, FOREST_MID.z);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color();
  const path = edgeLayer(geo, 'aPath'), water = edgeLayer(geo, 'aWater');
  for (let i = 0; i < pos.count; i++) {
    if (i % 1000 === 999) yield;
    const x = pos.getX(i), z = pos.getZ(i);
    const t = depthOf(x, z);
    floorAt(x, z, t, c);
    c.lerp(OUTSIDE, smooth(-forestEdge(x, z), -1.5, 3));
    if (inThicket(x, z, 1.2)) c.lerp(THICK, 0.7);
    let road = trailIn(FOREST_PATH_HALF, forestPathDist(x, z)), wet = -Infinity; // 길·물 가장자리에서 안으로 들어온 거리
    const deep = (d, n) => { wet = Math.max(wet, d); road = Math.min(road, -d - 0.9); if (wet === d) b.copy(WATER).lerp(WATER_IN, smooth(d, n, n + 2)); }; // 길은 물가 진흙에서 끝난다
    mix3(DIRT, t, a);
    const pd = Math.hypot(x - FOREST_POND.x, z - FOREST_POND.z) + (noise(x * 2, z * 2) - 0.5) * 1.2; // 물속 보스 자리: 이끼 골짜기 끝 웅덩이 (가장자리가 울퉁불퉁)
    c.lerp(MUD, smooth(POND_R + 1.6 - pd, 0, 1) * 0.8);
    deep(POND_R - pd, 2);
    for (const sp of FOREST_SPRINGS) { // 숲 샘 (계곡 물고기 낚시): 이끼 낀 둑 + 맑은 물
      const sd = Math.hypot(x - sp.x, z - sp.z) + (noise(x * 2 + 7, z * 2) - 0.5) * 0.8;
      if (sd > sp.water + 3) continue;
      c.lerp(MUD, smooth(sp.water + 1.2 - sd, 0, 1) * 0.6);
      deep(sp.water - sd, 1.6);
    }
    path(i, a, road);
    water(i, b, wet);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  yield;
  indexedNormals(geo);
  yield;
  return tiled(geo, seg, snowGround(toon(0xffffff, { vertexColors: true }), true));
}

// 장식 나무: 둘레를 빽빽이 두르는 숲 · 덤불 덩이를 채우는 나무 · 띄엄띄엄 선 큰 나무 (부딪힘은 shared/forest.js)
// 깊을수록 뾰족한 나무가 많고 잎이 어둡다
const TREE_CELL = 10; // m: 장식 나무 칸 크기 (들판은 20m). 고운 모양·외곽선을 칸째로 고르므로 빽빽한 숲은 칸이 작아야 가까운 나무만 곱게 그린다.
// 숲 어귀에서 잰 값 (장식 나무 · 베는 나무 · 덤불 칸 → 장면 삼각형 · 그리기 횟수, 2027-01-01): 20·30·20m 42만·171회 → 14·20·14m 31만·197회 → 10·15·10m 26만·241회 → 7·10·7m 23만·283회
const LINE_NEAR = 8; // m: 깊은 숲 나무 외곽선은 칸 가장자리가 이만큼 안일 때만 (들판은 LOD_NEAR 20m). 빽빽한 숲에서 외곽선이 장면 삼각형의 3분의 1이었다
function* buildTrees(group, low, from, live) {
  const rand = seeded(20261209);
  const list = [];
  const darkOf = (x, z) => 0.3 + depthOf(x, z) * 0.35; // 어귀부터 들판보다 짙게
  const add = (x, z, s) => {
    const dk = darkOf(x, z);
    list.push({ x, z, s, dark: dk, look: rand() < 0.3 + dk * 0.4 ? 1 : rand() < 0.5 ? 2 : 0 });
  };
  // 둘레: 네모 가장자리를 따라 몇 줄 (가장자리 밖)
  const step = low ? 3.4 : 2.3;
  const sides = [
    [FOREST.x0, FOREST.z0, 1, 0, FOREST.x1 - FOREST.x0, 0, -1], [FOREST.x0, FOREST.z1, 1, 0, FOREST.x1 - FOREST.x0, 0, 1],
    [FOREST.x0, FOREST.z0, 0, 1, FOREST.z1 - FOREST.z0, -1, 0], [FOREST.x1, FOREST.z0, 0, 1, FOREST.z1 - FOREST.z0, 1, 0],
  ];
  for (const [x0, z0, ux, uz, len, nx, nz] of sides) {
    for (let d = -10; d < len + 10; d += step) {
      for (const row of [1.5, 4.5, 8, 12]) {
        if (row > 2 && rand() < 0.3) continue;
        let x = x0 + ux * d + nx * row, z = z0 + uz * d + nz * row;
        // 물결치는 가장자리에 맞춰 바깥으로 밀어 낸다
        for (let k = 0; k < 6 && forestEdge(x, z) > -0.8; k++) { x += nx; z += nz; }
        add(x + (rand() - 0.5) * 1.4, z + (rand() - 0.5) * 1.4, 0.95 + rand() * 0.7 + row * 0.04);
      }
    }
  }
  // 덤불 덩이: 넓이에 맞춰 여러 그루 (안쪽에)
  for (const t of FOREST_MAP.thickets) {
    const n = Math.max(2, Math.round((Math.PI * t.r * t.r) / (low ? 9 : 6)));
    for (let k = 0; k < n; k++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * (t.r - 0.6);
      add(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, 0.8 + rand() * 0.55);
    }
  }
  for (const t of [...FOREST_MAP.trees, ...FOREST_GATHER.deco]) list.push({ x: t.x, z: t.z, s: t.s, dark: darkOf(t.x, t.z), look: t.look });
  for (const t of list) { t.s *= 1.3; t.h = 1.35; } // 깊은 숲 나무는 들판보다 크고 높게 (키 약 1.75배, 부딪힘 원은 그대로: 밑동만 조금 굵어짐)
  yield;
  return yield* treeSteps(group, list, { lineNear: LINE_NEAR, far: 32, from, live, cell: TREE_CELL });
}

// 덤불 밑동: 덩이마다 낮은 풀숲을 둘러 (나무 사이가 비어 보이지 않게)
const PROP_CELL = 10; // 20m 에서 다시 절반으로 (위 TREE_CELL 에서 잰 값). 40m 였을 때 화면 구석에 조금만 걸친 칸도 통째로 그려, 숲 한가운데 장면 삼각형의 3분의 1이 덤불·버섯이었다
function* buildUnder(group) {
  const rand = seeded(20261210);
  const props = [];
  for (const t of FOREST_MAP.thickets) {
    const n = Math.max(3, Math.round((Math.PI * 2 * t.r) / 2.4));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rand() * 0.3;
      props.push({ kind: 'bush', x: t.x + Math.cos(a) * (t.r - 0.4), z: t.z + Math.sin(a) * (t.r - 0.4), s: 0.9 + rand() * 0.5, rot: rand() * 6.28, r: 0, h: 0.85 });
    }
  }
  // 버섯 무리 (이끼 골짜기부터 많이)
  for (let i = 0; i < 4000 && props.length < 1400; i++) {
    if (i % 500 === 499) yield;
    const x = FOREST.x0 + rand() * (FOREST.x1 - FOREST.x0), z = FOREST.z0 + rand() * (FOREST.z1 - FOREST.z0);
    if (forestEdge(x, z) < 1 || forestPathDist(x, z) < 2 || inThicket(x, z, 0.5) || rand() > depthOf(x, z) * 0.5 + 0.15) continue;
    const one = { kind: 'mushroom', x, z, s: 0.8 + rand() * 0.5, rot: rand() * 6.28, r: 0, h: 0 };
    if (!onWater(x, z)) props.push(one);
  }
  // 한 모양을 여러 개로 그린다: 칸마다 한 덩어리로 구웠을 때는 먼 덤불·버섯도 고운 모양 그대로라 숲 한가운데 장면의 4분의 1이었다
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
  plantBushes(group, props.filter((p) => p.kind === 'bush'), { dark: 0.72, cell: PROP_CELL, near: 10, line: LINE_NEAR });
  yield;
  const list = props.filter((p) => p.kind === 'mushroom');
  const shape = (far) => mergeGeometries(propParts({ kind: 'mushroom', x: 0, z: 0, s: 1, rot: 0, far }));
  const geo = shape(0);
  instancedCells(group, list, (n) => addOutline(new THREE.InstancedMesh(geo, natureToonMany, n), 0.02), (mesh, j, i) => {
    const p = list[i];
    mesh.setMatrixAt(j, m.compose(v.set(p.x, 0, p.z), q.setFromAxisAngle(Y, p.rot), sc.setScalar(p.s)));
  }, { tall: 3, cell: PROP_CELL, lo: [shape(1), shape(2)], near: LINE_NEAR, far: 25, line: LINE_NEAR });
  yield;
}

// 풀숲 (어귀에 많고 깊을수록 드묾) · 반딧불 숲속의 빛나는 버섯과 떠 있는 반딧불
function* buildGlow(group, low, thin) {
  const rand = seeded(20261211);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const col = new THREE.Color();
  const tuftGeo = grassTuft('meadow', false, 8);
  const tufts = [];
  const want = low ? 2000 : 4000;
  for (let i = 0; tufts.length < want && i < 60000; i++) {
    if (i % 1000 === 999) yield;
    const x = FOREST.x0 + rand() * (FOREST.x1 - FOREST.x0), z = FOREST.z0 + rand() * (FOREST.z1 - FOREST.z0);
    const dk = depthOf(x, z) / 2;
    if (noise(x * 1.6, z * 1.6) < 0.45 + dk * 0.2 || forestEdge(x, z) < 0.5 || forestPathDist(x, z) < FOREST_PATH_HALF + 0.4 || inThicket(x, z, 0.3) || onWater(x, z)) continue;
    tufts.push({ x, z, s: 0.8 + rand() * 0.7, rot: rand() * 6.28, tall: 0.85 + rand() * 0.4, hue: rand(), light: 1.18 + rand() * 0.14 }); // light: 어두운 숲 바닥보다 조금 밝게
  }
  yield;
  const tuftMat = bladed(windToon(0xffffff, { vertexColors: true }));
  instancedCells(group, tufts, (n) => thin(new THREE.InstancedMesh(tuftGeo, tuftMat, n)), (mesh, j, i) => {
    const t = tufts[i];
    mesh.setMatrixAt(j, m.compose(p.set(t.x, 0, t.z), q.setFromEuler(e.set(0, t.rot, 0)), s.set(t.s, t.s * t.tall, t.s)));
    mesh.setColorAt(j, grassTint(floorAt(t.x, t.z, depthOf(t.x, t.z), col), t.hue).multiplyScalar(t.light));
  }, { tall: 0, lo: grassTuft('meadow', true, 8), near: 8 });
  yield;
  // 빛나는 버섯: 반딧불 숲속에만 (빛 받지 않는 재질이라 어두운 땅에서 환하게 보인다)
  const cap = glowCap(); // 가장자리와 갓 밑이 더 밝다
  const stem = new THREE.CylinderGeometry(0.03, 0.05, 0.23, 5, 1, true).translate(0, 0.115, 0);
  const shrooms = [];
  for (let i = 0; shrooms.length < (low ? 220 : 420) && i < 20000; i++) {
    if (i % 1000 === 999) yield;
    const x = FOREST.x0 + rand() * (FOREST.x1 - FOREST.x0), z = FOREST.z0 + rand() * (FOREST.z1 - FOREST.z0);
    if (forestDepth(x, z) < W2 + 4 || forestEdge(x, z) < 0.6 || inThicket(x, z, -0.2) || forestPathDist(x, z) < 1.6) continue;
    const c = shrooms.length % 5 ? shrooms[shrooms.length - 1] : null; // 다섯 개씩 무리
    shrooms.push(c ? { x: c.x + (rand() - 0.5) * 1.6, z: c.z + (rand() - 0.5) * 1.6, s: 0.6 + rand() * 0.8, h: c.h } : { x, z, s: 0.8 + rand() * 0.8, h: rand() < 0.6 ? 0.5 : 0.82 });
  }
  const pose = (o) => m.compose(p.set(o.x, 0, o.z), q.identity(), s.setScalar(o.s));
  const stemMat = toon(0xe8e0c8), capMat = basic(0xffffff, { vertexColors: true });
  for (let i = shrooms.length; i--;) if (onWater(shrooms[i].x, shrooms[i].z)) shrooms.splice(i, 1);
  instancedCells(group, shrooms, (n) => new THREE.InstancedMesh(stem, stemMat, n), (mesh, j, i) => mesh.setMatrixAt(j, pose(shrooms[i])), { tall: 0 });
  instancedCells(group, shrooms, (n) => new THREE.InstancedMesh(cap, capMat, n), (mesh, j, i) => {
    mesh.setMatrixAt(j, pose(shrooms[i]));
    mesh.setColorAt(j, col.setHSL(shrooms[i].h, 0.9, 0.66));
  }, { tall: 0 });
  yield;
  // 반딧불: 반딧불 숲속 허공에 떠 있는 작은 빛 (천천히 오르내린다)
  const flies = [];
  for (let i = 0; flies.length < (low ? 90 : 180) && i < 8000; i++) {
    const x = FOREST.x0 + rand() * (FOREST.x1 - FOREST.x0), z = FOREST.z0 + rand() * (FOREST.z1 - FOREST.z0);
    if (forestDepth(x, z) < W2 - 10 || forestEdge(x, z) < 1) continue;
    flies.push({ x, z, y: 0.6 + rand() * 1.8, ph: rand() * 6.28 });
  }
  const fly = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 4), basic(0xfff27a), flies.length);
  fly.frustumCulled = false;
  group.add(fly);
  return (t) => {
    flies.forEach((f, i) => fly.setMatrixAt(i, m.compose(p.set(f.x + Math.sin(t * 0.5 + f.ph) * 0.4, f.y + Math.sin(t * 0.9 + f.ph) * 0.25, f.z + Math.cos(t * 0.4 + f.ph) * 0.4), q.identity(), s.setScalar(0.8 + 0.5 * Math.sin(t * 3 + f.ph * 2)))));
    fly.instanceMatrix.needsUpdate = true;
  };
}

// 숲에만 있는 재질(반딧불 · 빛나는 버섯 갓과 줄기)의 견본: 숲은 늦게 만드므로 셰이더는 로딩 때 이것으로 미리 준비한다 (main.js warmJobs)
export function forestSamples() {
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(0.01, 0.01, 0.01);
  const cap = new THREE.InstancedMesh(glowCap().scale(0.01, 0.01, 0.01), basic(0xffffff, { vertexColors: true }), 1);
  cap.setColorAt(0, new THREE.Color());
  return g.add(new THREE.InstancedMesh(geo, basic(0xfff27a), 1), cap, new THREE.InstancedMesh(geo, toon(0xe8e0c8), 1));
}

export function buildForest(scene, { low = false } = {}) {
  const group = new THREE.Group();
  const thinned = [];
  const thin = () => { for (const mesh of thinned) mesh.count = Math.ceil(mesh.count / 2); thinned.length = 0; };
  let cullTrees = null, glow = null;
  let steps = null, ground = false, ready = false, made = 0; // 만드는 중 · 땅은 다 됐는지 · 모두 다 됐는지 · 끝낸 만큼 0~1 (로딩 막대)
  function* build(from) {
    group.add(yield* buildGround(low));
    ground = true;
    made = 0.3;
    yield;
    yield* buildTrees(group, low, from, (f) => { cullTrees = f; });
    group.add(buildOldTree());
    made = 0.7;
    yield;
    yield* buildUnder(group);
    made = 0.85;
    const full = !low; // 풀을 처음부터 반만 심었으면 더 줄이지 않는다
    glow = yield* buildGlow(group, low, (mesh) => { if (full) thinned.push(mesh); return mesh; });
    if (low) thin(); // 심는 도중에 가벼운 모드로 바뀌었으면
  }
  const next = () => { if (steps.next().done) { steps = null; ready = true; } };
  const portal = buildPortal(GATE);
  group.add(portal.group, portal.label);
  group.visible = false;
  scene.add(group);
  gatherCells(scene, group); // 칸마다 따로 그리지 않고 종류마다 한 번에
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  return {
    group,
    labels: [portal.label],
    entry: FOREST_ENTRY,
    get ready() { return ready; },
    get made() { return ready ? 1 : made; },
    get started() { return ready || !!steps; },
    // 한 장면에 ms 까지 이어서 만든다 (from: 가까운 곳부터 만들 자리). now: 숲에 들어섰다 → 땅은 이 장면에 다 (발밑이 비지 않게)
    build(ms, from = FOREST_ENTRY, now = false) {
      if (ready) return;
      steps ??= build({ x: from.x, z: from.z });
      const until = performance.now() + ms;
      do next(); while (!ready && ((now && !ground) || performance.now() < until));
    },
    update(t) { if (group.visible) { portal.update(t); cullTrees?.(); glow?.(t); } },
    setLow() { low = true; thin(); },
  };
}
