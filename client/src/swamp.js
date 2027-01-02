// 안개 늪 (가명, docs/늪_사냥터_설계.md): 깊은 숲 서쪽 너머 Lv30~40 사냥터. 자리·물길·다리·진흙·부딪힘은 shared/swamp.js
// 여기서는 땅(구역마다 색 · 진흙물 · 깊은 물) · 둘레 나무 · 버드나무·고사목 · 나무 다리 · 갈대 · 안개 수렁의 도깨비불 · 포탈만 그린다
// 늪 안에 있을 때만 보인다 (main.js showSwamp)
import * as THREE from 'three';
import { gatherCells } from './gather-cells.js';
import { SWAMP, SWAMP_EDGE, SWAMP_MID, SWAMP_MAP, SWAMP_RINGS, SWAMP_ENTRY, SWAMP_NEST, NEST_WATER, SWAMP_POND, POND_WATER, swampEdge, swampDepth, swampPathDist, SWAMP_PATH_HALF, swampMudAt, inSwampRing } from '../../shared/swamp.js';
import { PORTALS } from '../../shared/world.js';
import { toon, noSnow, reedToon, basic, vertexColorToonMany, skinToon, addOutline, instancedCells, tiled, paint } from './materials.js';
import { mergeSkinned, logGeometry } from './surface.js';
import { snowGround, edgeLayer, trailIn, willowCanopy, deadCanopy, swampTrunk } from './village.js';
import { roundCanopy } from './trees.js';
import { grassTuft, bladed } from './grass.js';
import { padGeometry, lotusGeometry, natured } from './nature.js';
import { instancedTrees } from './field.js';
import { buildPortal } from './portal.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GATE = PORTALS[PORTALS.find((p) => p.name === '안개 늪').to]; // 늪 → 들판 포탈
const [W1, W2] = SWAMP_RINGS.map((R) => R.r);
// 땅 색: 갈대 어귀(누런 풀) → 버들 웅덩이(올리브) → 안개 수렁(잿빛 초록)
const FLOOR = [new THREE.Color(0x9aa865), new THREE.Color(0x7a8c58), new THREE.Color(0x5c6a56)];
const FLOOR_B = [new THREE.Color(0x8c9a58), new THREE.Color(0x6c7e4e), new THREE.Color(0x4f5c4c)];
const OUTSIDE = new THREE.Color(0x4a5a44);
const DIRT = new THREE.Color(0xa68e64);
export const MUD = new THREE.Color(0x6f6146);
const MUD_WET = new THREE.Color(0x5d6a52); // 진흙물 (가장자리 · 물기 많은 가운데)
export const DEEP = new THREE.Color(0x3f6f7a), DEEP_IN = new THREE.Color(0x2c5560); // 깊은 물 (물가 · 가운데)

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
const depthOf = (x, z) => { const d = swampDepth(x, z); return smooth(d, W1 - 6, W1 + 6) + smooth(d, W2 - 6, W2 + 6); };
const mix3 = (list, t, out) => (t < 1 ? out.copy(list[0]).lerp(list[1], t) : out.copy(list[1]).lerp(list[2], t - 1));
// 깊은 물까지 거리 (음수면 물속): 물길 · 웅덩이 · 둥지 가운데 · 연잎 못 가운데 (연잎·갈대가 저절로 둘레에 붙는다)
function waterDist(x, z) {
  let d = Infinity;
  const sd = swampDepth(x, z);
  for (const R of SWAMP_RINGS) if (inSwampRing(x, z, 2)) d = Math.min(d, Math.abs(sd - R.r) - R.half);
  for (const p of SWAMP_MAP.pools) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r);
  return Math.min(d, Math.hypot(x - SWAMP_NEST.x, z - SWAMP_NEST.z) - NEST_WATER, Math.hypot(x - SWAMP_POND.x, z - SWAMP_POND.z) - POND_WATER);
}

function buildGround(low) {
  const size = Math.max(SWAMP.x1 - SWAMP.x0, SWAMP.z1 - SWAMP.z0) + 2 * SWAMP_EDGE + 6;
  const cell = low ? 1.6 : 1.25;
  const seg = Math.round(size / cell);
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).translate(SWAMP_MID.x, 0, SWAMP_MID.z);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color();
  const path = edgeLayer(geo, 'aPath'), water = edgeLayer(geo, 'aWater');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const t = depthOf(x, z);
    mix3(FLOOR, t, a);
    mix3(FLOOR_B, t, b);
    c.copy(a).lerp(b, noise(x, z));
    c.lerp(OUTSIDE, smooth(-swampEdge(x, z), -1.5, 3));
    if (swampMudAt(x, z)) c.lerp(noise(x * 1.7, z * 1.7) > 0.5 ? MUD_WET : MUD, 0.85);
    const wd = waterDist(x, z) + (noise(x * 2, z * 2) - 0.5) * 0.6;
    c.lerp(MUD, smooth(1.4 - wd, 0, 1) * 0.6);
    path(i, DIRT, Math.min(trailIn(SWAMP_PATH_HALF, swampPathDist(x, z)), wd - 0.9)); // 길은 물가 진흙에서 끝난다
    water(i, a.copy(DEEP).lerp(DEEP_IN, smooth(-wd - 1.2, 0, 1.4)), -wd);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return tiled(geo, seg, snowGround(toon(0xffffff, { vertexColors: true }), true));
}

// 나무: 둘레를 두르는 숲 · 버드나무(길쭉한 잎) · 고사목(깊을수록 많음, 짙고 뾰족하게) (부딪힘은 shared/swamp.js)
function buildTrees(group, low) {
  const rand = seeded(20261212);
  const list = [];
  const step = low ? 3.4 : 2.4;
  const sides = [
    [SWAMP.x0, SWAMP.z0, 1, 0, SWAMP.x1 - SWAMP.x0, 0, -1], [SWAMP.x0, SWAMP.z1, 1, 0, SWAMP.x1 - SWAMP.x0, 0, 1],
    [SWAMP.x0, SWAMP.z0, 0, 1, SWAMP.z1 - SWAMP.z0, -1, 0], [SWAMP.x1, SWAMP.z0, 0, 1, SWAMP.z1 - SWAMP.z0, 1, 0],
  ];
  for (const [x0, z0, ux, uz, len, nx, nz] of sides) {
    for (let d = -10; d < len + 10; d += step) {
      for (const row of [1.5, 4.5, 8]) {
        if (row > 2 && rand() < 0.35) continue;
        let x = x0 + ux * d + nx * row, z = z0 + uz * d + nz * row;
        for (let k = 0; k < 6 && swampEdge(x, z) > -0.8; k++) { x += nx; z += nz; }
        list.push({ x: x + (rand() - 0.5) * 1.4, z: z + (rand() - 0.5) * 1.4, s: 1 + rand() * 0.6, dark: 0.45, look: rand() < 0.6 ? 2 : 0 });
      }
    }
  }
  // 늪 안: 버드나무(t.look 0) 자리는 버드나무와 낙우송을 반씩 · 고사목(t.look 1)은 잎 없는 마른 나무
  for (const t of SWAMP_MAP.trees) list.push({ x: t.x, z: t.z, s: t.s, dark: 0.3 + depthOf(t.x, t.z) * 0.3, look: t.look ? 1 : rand() < 0.5 ? 0 : 2 });
  return swampTrees(group, list);
}
// 늪 나무 묶음 (연꽃 늪 던전도 쓴다): look 0 버드나무 · 1 고사목 · 2 낙우송. 돌려주는 함수는 매 장면 불러 안 보이는 칸을 뺀다
export function swampTrees(group, list) {
  for (const t of list) { t.s *= 1.25; t.h = t.look === 2 ? 1.35 : 1.15; }
  return instancedTrees(group, list, {
    // 0 버드나무 (늘어진 잎 가닥) · 1 고사목 (앙상한 가지) · 2 낙우송 (위가 납작한 층층 잎 + 늘어진 이끼)
    canopies: [willowCanopy(), deadCanopy(), cypressCanopy()],
    farCanopies: [willowCanopy([6, 4]), deadCanopy(3), cypressCanopy([6, 4])],
    trunk: [swampTrunk(), swampTrunk(true)],
    hang: [0, 2], // 버드나무 가닥 · 낙우송 이끼는 그네처럼 흔들린다
    trunkColor: (t) => (t.look === 1 ? 0x8a8478 : t.look === 2 ? 0x7a6048 : 0x8a7050), // 줄기: 고사목은 잿빛 · 낙우송은 붉은 갈색 · 버드나무는 갈색
    leafColor: (k, t, h, col) => {
      const dk = 1 - t.dark * 0.45;
      if (k === 0) col.setHSL(0.19 + h * 0.05, 0.5, (0.47 + h * 0.08) * dk); // 버드나무: 누런 연두
      else if (k === 1) col.setHSL(0.08 + h * 0.03, 0.1, (0.55 + h * 0.08) * dk); // 고사목 가지: 잿빛
      else col.setHSL(0.24 + h * 0.06, 0.32, (0.36 + h * 0.06) * dk); // 낙우송: 칙칙한 올리브
    },
  });
}

// 낙우송 (늪에 서는 바늘잎 나무): 납작한 잎 덩이를 층층이 (넓은 판 하나씩이면 돌탑처럼 보였다) + 가지에서 늘어진 이끼 가닥 (이끼는 잎보다 밝은 잿빛 초록)
const CYPRESS_BLOBS = [ // [x, y, z, 반지름, 납작한 정도]
  [0, 2.3, 0, 0.82, 0.5], [0.72, 2.12, 0.2, 0.58, 0.55], [-0.66, 2.2, -0.26, 0.6, 0.55], [0.06, 2.08, -0.74, 0.52, 0.55], [-0.2, 2.14, 0.72, 0.54, 0.55],
  [0.22, 2.78, -0.12, 0.62, 0.55], [-0.3, 2.84, 0.16, 0.5, 0.55], [0.02, 3.24, 0.02, 0.42, 0.62],
];
export function cypressCanopy(seg = [10, 6]) {
  const parts = [roundCanopy(23, CYPRESS_BLOBS, 3.5, seg[0] >= 10 ? undefined : [6, 4])];
  const moss = () => [1.2, 1.15, 1.55]; // 올리브 잎 색을 곱하면 잿빛 초록 (푸른 쪽을 올려 누런 초록을 지운다)
  // 늘어진 이끼: 가지 밑에 매달린 납작한 수염 덩이 (위가 넓고 밑단이 들쭉날쭉 물결친다 · 가는 가닥 하나는 고드름처럼 보였다)
  const near = seg[0] >= 10;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.4, d = 0.6 + (k % 3) * 0.16, len = 0.38 + (k % 3) * 0.12, w = 0.2 + (k % 2) * 0.06;
    const prof = [[0, -len * 0.7], [w * 0.55, -len], [w * 0.95, -len * 0.62], [w, -len * 0.25], [w * 0.7, 0.04]].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(prof, near ? 7 : 4);
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = Math.min(1, -y / len); // 0 위 → 1 밑단
      p.setY(i, y - (0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 3 + k)) * len * 0.35 * u * u); // 들쭉날쭉 밑단
      c.set(moss().map((v) => v * (1 - u * 0.18)), i * 3); // 밑으로 갈수록 살짝 어둡게
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = mergeVertices(g);
    m.scale(1, 1, 0.55).rotateY(-a).translate(Math.cos(a) * d, 1.98, Math.sin(a) * d); // 납작한 쪽이 둘레를 따라 서게
    m.computeVertexNormals();
    m.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m.attributes.position.count * 2), 2)); // 이끼는 결 없이
    parts.push(m.toNonIndexed());
  }
  const g = mergeGeometries(parts.map((o) => (o.index ? o.toNonIndexed() : o)));
  g.userData.leaf = 'leaf'; // 합치면서 사라진 표시 (trees.js leafy)
  return g;
}

// 나무 다리: 물길을 건너는 널판 (다리마다 물길 너비 + 양쪽 1m) · 난간 기둥
function buildBridges() {
  const parts = [];
  const put = (geo, color) => parts.push(paint(geo, color));
  for (const R of SWAMP_RINGS) {
    for (const b of R.bridges) {
      const len = R.half * 2 + 2;
      const cx = SWAMP_ENTRY.x - Math.cos(b.a) * R.r, cz = SWAMP_ENTRY.z + Math.sin(b.a) * R.r;
      const rot = Math.atan2(-Math.cos(b.a), Math.sin(b.a)); // 다리 길이 방향 = 입구에서 바깥쪽
      for (let k = 0; k * 0.5 < len; k++) { // 널판 (다리 길이 방향으로 0.5m 마다)
        const along = -len / 2 + 0.25 + k * 0.5;
        const r = Math.abs(Math.sin(k * 12.9 + b.a * 7.3)), wide = b.w - 0.06 + r * 0.2; // 널마다 길이와 놓인 각이 조금씩 다르다
        put(new THREE.BoxGeometry(wide, 0.12, 0.45).rotateY(rot + (r - 0.5) * 0.05).translate(cx - Math.cos(b.a) * along, 0.14 + (k % 2) * 0.02, cz + Math.sin(b.a) * along), k % 3 ? 0x9a7348 : 0x8a6540);
      }
      for (const side of [-1, 1]) for (const end of [-1, 1]) { // 난간 기둥 넷
        const along = end * (len / 2 - 0.3), off = side * (b.w / 2 - 0.1);
        parts.push(logGeometry(0.1, 1.15, 0x6b4a2e, { seed: side * 3 + end + b.a, seg: 7, end: 0xc9a06c }).translate(cx - Math.cos(b.a) * along + Math.sin(b.a) * off, 0.55, cz + Math.sin(b.a) * along + Math.cos(b.a) * off));
      }
    }
  }
  return addOutline(new THREE.Mesh(mergeSkinned(parts), skinToon), 0.02);
}

// 갈대 포기들 [{ x, z, s, rot, hue, light }] · 연잎들 [{ x, z, s, rot, bloom: 꽃봉오리 }] (연꽃 늪 던전도 쓴다)
export function putReeds(group, reeds, thin = (mesh) => mesh) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const col = new THREE.Color();
  const reedGeo = grassTuft('reed'), reedMat = bladed(noSnow(reedToon(0xffffff, { vertexColors: true }))); // 잎 면이 하늘을 봐서 눈을 칠하면 통째로 하얘진다 · 키 큰 갈대: 풀잎 바람(windToon, 높이²)은 땅에 눕혀 버려서 통째로 살짝 기우는 바람으로
  instancedCells(group, reeds, (n) => thin(new THREE.InstancedMesh(reedGeo, reedMat, n)), (mesh, j, i) => {
    const t = reeds[i];
    mesh.setMatrixAt(j, m.compose(p.set(t.x, 0, t.z), q.setFromEuler(e.set(0, t.rot, 0)), s.setScalar(t.s)));
    mesh.setColorAt(j, col.setHSL(t.hue, 0.45, t.light));
  }, { tall: 0, lo: grassTuft('reed', true), near: 8 });
}
export function putPads(group, pads) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const padGeo = padGeometry(0x5f9a48).scale(0.5, 0.5, 0.5).translate(0, 0.03, 0), padMat = natured(toon(0xffffff, { vertexColors: true })); // 잎맥은 재질이 그린다
  instancedCells(group, pads, (n) => new THREE.InstancedMesh(padGeo, padMat, n), (mesh, j, i) => {
    const o = pads[i];
    mesh.setMatrixAt(j, m.compose(p.set(o.x, 0, o.z), q.setFromEuler(e.set(0, o.rot, 0)), s.setScalar(o.s)));
  }, { tall: 0 });
  // 연꽃: 셋에 둘은 활짝, 하나는 봉오리
  const flowers = pads.filter((o) => o.bloom);
  for (const open of [1, 0]) {
    const list = flowers.filter((_, i) => (i % 3 === 2 ? 0 : 1) === open), geo = lotusGeometry(0.26, 0xf2a0c0, open).translate(0, 0.05, 0);
    instancedCells(group, list, (n) => new THREE.InstancedMesh(geo, vertexColorToonMany, n), (mesh, j, i) => {
      const o = list[i];
      mesh.setMatrixAt(j, m.compose(p.set(o.x + Math.cos(o.rot) * o.s * 0.3, 0, o.z + Math.sin(o.rot) * o.s * 0.3), q.setFromEuler(e.set(0, o.rot * 3, 0)), s.setScalar(0.85 + (o.rot % 1) * 0.4)));
    }, { tall: 0 });
  }
}

// 갈대 (물가·진흙물 둘레에 많음, 어귀일수록 누렇게) · 연잎 (깊은 물 위) · 안개 수렁의 도깨비불 (푸르스름한 빛, 천천히 떠다님)
function buildReeds(group, low, thin) {
  const rand = seeded(20261213);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const reeds = [];
  for (let i = 0; reeds.length < (low ? 1600 : 3200) && i < 60000; i++) {
    const x = SWAMP.x0 + rand() * (SWAMP.x1 - SWAMP.x0), z = SWAMP.z0 + rand() * (SWAMP.z1 - SWAMP.z0);
    const wd = waterDist(x, z);
    if (swampEdge(x, z) < 0.5 || swampPathDist(x, z) < SWAMP_PATH_HALF + 0.4 || wd < 0.3 || swampDepth(x, z) < 12) continue;
    if (wd > 3 && !swampMudAt(x, z) && rand() > 0.12) continue; // 물가·진흙물 둘레에 몰린다
    const dk = depthOf(x, z) / 2;
    reeds.push({ x, z, s: 0.8 + rand() * 0.6, rot: rand() * 6.28, hue: 0.17 - dk * 0.04 + rand() * 0.04, light: 0.42 + rand() * 0.08 - dk * 0.1 });
  }
  putReeds(group, reeds, thin);
  // 연잎: 웅덩이·물길 위에 떠 있는 납작한 원 (반의반쯤은 분홍 꽃 봉오리)
  const pads = [];
  for (let i = 0; pads.length < (low ? 160 : 320) && i < 30000; i++) {
    const x = SWAMP.x0 + rand() * (SWAMP.x1 - SWAMP.x0), z = SWAMP.z0 + rand() * (SWAMP.z1 - SWAMP.z0);
    const wd = waterDist(x, z);
    if (wd > -0.6 || wd < -3) continue;
    pads.push({ x, z, s: 0.6 + rand() * 0.7, rot: rand() * 6.28, bloom: rand() < 0.25 });
  }
  putPads(group, pads);
  // 도깨비불: 안개 수렁 허공에 (빛 받지 않는 재질)
  const wisps = [];
  for (let i = 0; wisps.length < (low ? 50 : 100) && i < 8000; i++) {
    const x = SWAMP.x0 + rand() * (SWAMP.x1 - SWAMP.x0), z = SWAMP.z0 + rand() * (SWAMP.z1 - SWAMP.z0);
    if (swampDepth(x, z) < W2 - 6 || swampEdge(x, z) < 1) continue;
    wisps.push({ x, z, y: 0.8 + rand() * 1.6, ph: rand() * 6.28 });
  }
  const wisp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 4), basic(0x9fe8ff), wisps.length);
  wisp.frustumCulled = false;
  group.add(wisp);
  return (t) => {
    wisps.forEach((f, i) => wisp.setMatrixAt(i, m.compose(p.set(f.x + Math.sin(t * 0.3 + f.ph) * 0.8, f.y + Math.sin(t * 0.7 + f.ph) * 0.3, f.z + Math.cos(t * 0.25 + f.ph) * 0.8), q.identity(), s.setScalar(0.8 + 0.4 * Math.sin(t * 2 + f.ph)))));
    wisp.instanceMatrix.needsUpdate = true;
  };
}

export function buildSwamp(scene, { low = false } = {}) {
  const group = new THREE.Group();
  group.add(buildGround(low));
  const cullTrees = buildTrees(group, low);
  group.add(buildBridges());
  const thinned = [];
  const wisps = buildReeds(group, low, (mesh) => { thinned.push(mesh); return mesh; });
  const portal = buildPortal(GATE);
  group.add(portal.group, portal.label);
  group.visible = false;
  scene.add(group);
  gatherCells(scene, group); // 칸마다 따로 그리지 않고 종류마다 한 번에
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  return {
    group,
    labels: [portal.label],
    update(t) { if (group.visible) { portal.update(t); cullTrees(); wisps(t); } },
    setLow() { for (const mesh of thinned) mesh.count = Math.ceil(mesh.count / 2); thinned.length = 0; },
  };
}
