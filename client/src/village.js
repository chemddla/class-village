// 마을 풍경 만들기 (풀밭, 강, 다리, 나무, 바위, 꽃, 울타리, 건물 예정지)
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  WORLD, HALF, LAKES, lakeEdge, lakeDist, terrainH, PLOTS, plotSign, HOUSE_ZONES, inLot, roadIn, planRoadLv, planRoadIn, townLotAt, BRIDGE, PLAZA, PLAZA_PAVED, RIVER_HALF_WIDTH, riverCenterZ,
  islandN, shoreN, islandRadius, BEACH, FISH_BY_ID, FISH_APPROACH, LURE_HESITATE, NIBBLE_MS, shadowLen, rollFish, NOTICE,
  fruitOf, FIELD_POND, MUSHROOMS, inField, FRUIT_MAX, PORTALS, WOOD_BY_ID, LIFE_SPOTS, STONE_BY_ID, rockStone, DIG_HOLE, ROCKS_GONE, TREES_DOWN,
  FOSSIL_BY_ID, RELIC_BY_ID, FLOWER_BY_ID, SEED_BY_ID, FLOWER_COLORS, WILD_ROSE_COLORS, balloonAt, BUG_BY_ID, GIFT_TIERS, giftTier,
  inOrchard, MUSH_BY_ID, plantItem,
} from '../../shared/world.js';
import { LOOT_BY_ID, dgBoxDiff, dgBoxKind } from '../../shared/loot.js';
import { RUNE_BY_ID } from '../../shared/runes.js';
import { inForest, FOREST_SPRINGS } from '../../shared/forest.js';
import { SWAMP_MAP, inSwamp } from '../../shared/swamp.js';
import { inDesert, OASES } from '../../shared/desert.js';
import { VISITS } from '../../shared/house.js';
import { buildPortal } from './portal.js';
import { drawFossil } from './fossil-art.js';
import { tossedGeometry, tossedPet, slim, lowered, faceWarmer } from './ground-items.js';
import {
  LOD_NEAR, toon, windToon, swayToon, hangToon, reedToon, buryToon, noSnow, basic, paint, vertexColorToon, vertexColorToonMany, addOutline, TIME, CLOUD_SHADE, instancedCells, cullCells, cullMesh, tiled, gridGeometry, indexedNormals, curveDrop, TREE_TALL, CURVE, VIEW,
  LINES,
} from './materials.js';
import { propParts, stoneGeometry, shadeFacets } from './props.js';
import { makeLabel } from './label.js';
import { anisoAt } from './villager/textures.js';

const GRASS_A = new THREE.Color(0xa6d97f);
const GRASS_B = new THREE.Color(0x8fcb72);
const SAND = new THREE.Color(0xeedcae);
const BANK = new THREE.Color(0xd9c690);
const ROAD = new THREE.Color(0xdcc69a); // 흙길
const HILL = new THREE.Color(0xc2df8a); // 언덕 위로 갈수록 햇볕 받은 연둣빛
const ROCK = new THREE.Color(0xa59c8c); // 높은 산 비탈: 바위
const SNOWCAP = new THREE.Color(0xf4f6f8); // 산꼭대기 눈
const LAKE_BANK = new THREE.Color(0xc9b98a); // 호숫가 젖은 흙
const BEACH_SAND = new THREE.Color(0xf1dfae); // 바닷가 마른 모래
const WET_SAND = new THREE.Color(0xd2b986); // 파도에 젖은 모래
const LOT_IN = new THREE.Color(0xe0d6a4); // 새 건물 터 (도시계획): 안은 마른 풀빛
const LOT_EDGE = new THREE.Color(0xbfa574); // 터 테두리 흙선
const SEA_Y = -0.03; // 바닷물 높이 (강물 -0.06 보다 살짝 위라 강이 바다에 묻혀 끝난다)

// 간단한 값 잡음 (풀밭 색 얼룩용)
function noise(x, z) {
  const s = Math.sin(x * 0.35) * Math.cos(z * 0.29) + Math.sin((x + z) * 0.17) * 0.6;
  return s * 0.5 + 0.5;
}

let setTownHallFn = () => {};
// 마을회관 레벨이 바뀌면 부른다 (main.js): 그 레벨까지 열린 도시계획 길·새 터를 땅에 칠한다 (shared/town-plan.js)
export const setTownHall = (hall) => setTownHallFn(hall);

function buildGround() {
  const size = 2 * HALF + 60; // 섬 모서리(가운데에서 약 HALF + 55m)까지 덮게
  const seg = Math.round(size / 0.5); // 0.5m 간격
  const geo = gridGeometry(size, seg);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), pc = new THREE.Color();
  const heights = new Float32Array(pos.count);
  const path = edgeLayer(geo, 'aPath'); // 광장 모래·흙길·새 터
  const plan = []; // 계획 길·새 터 곁 [꼭짓점, 광장·지금 길 안쪽 거리, 물가까지 남은 거리] 셋씩
  // 꼭짓점이 36만 개라 들어올 때 이 반복이 가장 오래 걸렸다 (새로 고칠 때마다 멈춤): 결과는 그대로 두고 먼 호수·길은 건너뛴다
  // 호숫가 색·호수 바닥은 호숫가에서 1.1m 안쪽만 바뀐다 → 호수 둘레(가장 튀어나온 곳 r×1.19)에서 1.2m 넘게 먼 곳은 lakeDist 를 부르지 않는다
  const nearLake = (x, z) => LAKES.some((l) => (x - l.x) ** 2 + (z - l.z) ** 2 < (l.r * 1.19 + 1.2) ** 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    c.copy(GRASS_A).lerp(GRASS_B, noise(x, z));
    // 강가 모래: 강에서 멀어질수록 풀밭 색으로 부드럽게 (한 점씩 끊으면 격자 모양 계단이 생긴다)
    const dr = Math.abs(z - riverCenterZ(x));
    c.lerp(BANK, THREE.MathUtils.clamp((RIVER_HALF_WIDTH + 0.85 - dr) / 0.4, 0, 1));
    // 바닷가: 풀밭 → 마른 모래 → 젖은 모래 (해안선까지 거리에 따라 부드럽게)
    const toShore = shoreN(x, z) - islandN(x, z); // 해안선까지 (바다 쪽은 음수)
    c.lerp(BEACH_SAND, THREE.MathUtils.clamp((BEACH.grass + 1.2 - toShore) / 1.2, 0, 1));
    c.lerp(WET_SAND, THREE.MathUtils.clamp((BEACH.wet - toShore) / 0.6, 0, 1));
    // 언덕: 높을수록 밝은 연두 · 호숫가: 젖은 흙
    const h = (heights[i] = terrainH(x, z)); // 색은 줄이기 전 값으로 (예전과 똑같이)
    c.lerp(HILL, THREE.MathUtils.clamp(h / 5, 0, 1) * 0.55);
    if (h > 7) c.lerp(ROCK, THREE.MathUtils.smoothstep(h, 7, 11) * 0.8).lerp(SNOWCAP, THREE.MathUtils.smoothstep(h, 12.5, 14.5)); // 높은 산만 (언덕은 5.5m 까지라 그대로)
    const dl = nearLake(x, z) ? lakeDist(x, z) : Infinity;
    c.lerp(LAKE_BANK, THREE.MathUtils.smoothstep(-dl, -1.1, -0.3));
    // 광장·흙길은 색 대신 가장자리까지 거리로 (edgeLayer), 강가·바닷가 모래와 호숫가에서 끝난다
    const plaza = PLAZA.r - Math.hypot(x - PLAZA.x, z - PLAZA.z);
    const inside = Math.max(plaza, roadIn(x, z)), bank = Math.min(dr - RIVER_HALF_WIDTH - 0.65, toShore - BEACH.grass - 0.6, dl - 0.7);
    if (inside > -3) path(i, pc.copy(ROAD).lerp(SAND, THREE.MathUtils.smoothstep(plaza, -0.4, 0.4)), Math.min(inside, bank));
    // 도시계획 길·새 터: 마을회관 레벨이 되면 칠한다 (setTownHall)
    if (planRoadLv(x, z, 1.5) || townLotAt(x, z, 1.5)) plan.push(i, inside, bank);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    // 강바닥: 둑에서 가운데로 비스듬히 내려가게. 물(높이 -0.06)과 땅이 만나는 선이 격자가 아닌 강 모양을 따른다
    const riverY = -0.3 * THREE.MathUtils.clamp((RIVER_HALF_WIDTH + 0.3 - dr) / 1.2, 0, 1);
    // 바다 밑: 해안선 조금 안쪽부터 바다 쪽으로 완만하게 내려간다 (바닷물과 만나는 선이 곧 해안선)
    const seaY = -0.8 * THREE.MathUtils.clamp((0.5 - toShore) / 4, 0, 1);
    const lakeY = -0.45 * THREE.MathUtils.smoothstep(-dl, -0.6, 1.4); // 호수 바닥은 오목하게
    pos.setY(i, Math.min(riverY, seaY, lakeY));
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // 언덕 높이는 셰이더가 더한다(materials.js). 빛을 언덕 모양대로 받게 법선만 높이를 넣은 모양으로 구해 둔다
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + heights[i]);
  indexedNormals(geo);
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - heights[i]);
  const ground = tiled(geo, seg, snowGround(toon(0xffffff, { vertexColors: true })));
  // 마을회관 레벨 hall 까지 열린 계획 길(흙길)·새 터(마른 풀 + 테두리)를 칠한다 (땅 조각·먼 땅은 꼭짓점을 함께 쓴다)
  const built = new Set(PLOTS.map((p) => p.planLot)); // 건물 터가 된 새 터(카페·가차샵)는 빈 터로 칠하지 않는다
  let shown = -1;
  setTownHallFn = (hall) => {
    if (hall === shown) return;
    shown = hall;
    for (let k = 0; k < plan.length; k += 3) {
      const i = plan[k], x = pos.getX(i), z = pos.getZ(i), plaza = PLAZA.r - Math.hypot(x - PLAZA.x, z - PLAZA.z);
      const road = Math.max(plan[k + 1], planRoadIn(x, z, hall)), lot = townLotAt(x, z, 1.5);
      const inLot = lot && lot.lv <= hall && !built.has(lot.id) ? Math.min(lot.w / 2 - Math.abs(x - lot.x), lot.d / 2 - Math.abs(z - lot.z)) : -Infinity;
      if (inLot > road) c.fromArray(colors, i * 3).lerp(inLot < 0.4 ? LOT_EDGE : LOT_IN, inLot < 0.4 ? 0.8 : 0.45);
      else c.copy(ROAD).lerp(SAND, THREE.MathUtils.smoothstep(plaza, -0.4, 0.4));
      path(i, c, Math.min(Math.max(road, inLot), plan[k + 2]));
    }
    geo.attributes.aPath.needsUpdate = true;
  };
  return ground;
}

function buildBridge() {
  const zc = riverCenterZ(BRIDGE.x);
  const len = RIVER_HALF_WIDTH * 2 + 2.2;
  const w = BRIDGE.halfWidth * 2;
  const parts = [];
  // 발판 (나무 판자)
  const planks = 9;
  for (let i = 0; i < planks; i++) {
    const g = new THREE.BoxGeometry(w, 0.14, len / planks - 0.05);
    g.translate(BRIDGE.x, 0.1, zc - len / 2 + (i + 0.5) * (len / planks));
    parts.push(paint(g, i % 2 ? 0xc9965f : 0xbf8b55));
  }
  // 난간
  for (const side of [-1, 1]) {
    const rail = new THREE.BoxGeometry(0.12, 0.12, len);
    rail.translate(BRIDGE.x + side * (w / 2 - 0.06), 0.75, zc);
    parts.push(paint(rail, 0xa8764a));
    for (let i = 0; i < 4; i++) {
      const post = new THREE.BoxGeometry(0.16, 0.7, 0.16);
      post.translate(BRIDGE.x + side * (w / 2 - 0.06), 0.42, zc - len / 2 + 0.2 + (i * (len - 0.4)) / 3);
      parts.push(paint(post, 0xa8764a));
    }
  }
  return addOutline(new THREE.Mesh(mergeGeometries(parts), vertexColorToon), 0.025); // 마을 건물·새 다리와 같은 두께 윤곽선
}

// 시드 난수 (화면 장식용: 늘 같은 자리)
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

// 강 모양을 따라가는 띠. from→to: 강 가운데에서 떨어진 거리(v 0→1), u는 흐르는 방향 길이(m)
// rows: 폭 방향 칸 수, colorAt(v): 주면 폭 방향 위치에 따라 꼭짓점 색을 칠함
function riverStrip(from, to, y, uScale, rows = 1, colorAt = null) {
  const pts = [];
  const uv = [];
  const col = [];
  const idx = [];
  const n = 320;
  const R = rows + 1;
  const X = HALF + 18; // 섬 양쪽 바다 밑까지
  for (let i = 0; i <= n; i++) {
    const x = -X + (2 * X * i) / n;
    const zc = riverCenterZ(x);
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      pts.push(x, y, zc + from + (to - from) * v);
      uv.push(x / uScale, v);
      if (colorAt) { const c = colorAt(v); col.push(c.r, c.g, c.b); }
    }
    if (i < n) {
      for (let r = 0; r < rows; r++) {
        const a = i * R + r;
        idx.push(a, a + 1, a + R, a + 1, a + R + 1, a + R);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colorAt) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  if (geo.attributes.normal.getY(0) < 0) geo.attributes.normal.array.forEach((_, i, arr) => { if (i % 3 === 1) arr[i] = 1; });
  return geo;
}

// 물살 무늬: 투명 바탕에 흐르는 방향으로 가늘고 부드럽게 굽이치는 하얀 줄
function flowTexture(seed, count) {
  const W = 512;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const rand = seeded(seed);
  g.lineCap = 'round';
  g.filter = 'blur(0.8px)';
  for (let i = 0; i < count; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.25 + rand() * 0.45})`;
    g.lineWidth = 1.2 + rand() * 2.2;
    const y = 8 + rand() * (H - 16);
    const x = rand() * W;
    const len = 40 + rand() * 120;
    const amp = 2 + rand() * 4;
    for (const dx of [0, -W, W]) {
      g.beginPath();
      g.moveTo(x + dx, y);
      g.bezierCurveTo(x + dx + len * 0.33, y - amp, x + dx + len * 0.66, y + amp, x + dx + len, y);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisoAt(4); // 가벼운 모드면 더 낮게
  return tex;
}

// 강 속 돌과 연잎 (다리 근처는 비움)
// 마을이 넓어 강가 장식이 수백 개라 하나씩 그리면 그리기 횟수만 는다: 종류마다 칸(instancedCells)으로 묶어 지평선 너머 칸은 빠지게 한다
function buildRiverDecor(group) {
  const rand = seeded(23);
  const W = RIVER_HALF_WIDTH;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const NO_TURN = new THREE.Quaternion();
  // 모양·재질은 한 번만 만들어 칸마다 함께 쓴다
  const rockGeo = shadeFacets(paint(stoneGeometry(1, 3, 0.45), 0xffffff), 3); // 각진 돌 (물에 잠긴 아래는 안 보인다)
  const rockMat = toon(0xa9a59b, { vertexColors: true });
  const ringGeo = new THREE.RingGeometry(1.25, 1.55, 20).rotateX(-Math.PI / 2);
  const ringMat = basic(0xffffff, { transparent: true, opacity: 0.6, depthWrite: false });
  const padMats = [toon(0x86cf68), toon(0x6fbf5a)];
  const lotusGeo = new THREE.ConeGeometry(0.07, 0.08, 6);
  const lotusMat = toon(0xf6a8c8);
  const rocks = [];
  for (const [x, side] of [[-112, 1], [-97, -1], [-83, 1], [-68, -1], [-52, -1], [-41, 1], [-31, -1], [-21, 1], [-12, -1], [-6.5, 1], [7, -1], [15, 1], [23, -1], [33, 1], [44, -1], [54, 1], [69, -1], [84, 1], [98, -1], [113, 1]]) {
    const zc = riverCenterZ(x) + side * (W - 0.55 - rand() * 0.4);
    for (let k = 0; k < 2; k++) {
      const s = k ? 0.18 + rand() * 0.08 : 0.3 + rand() * 0.12;
      const rx = x + (k ? 0.4 + rand() * 0.2 : 0);
      const rz = zc + (k ? (rand() - 0.5) * 0.4 : 0);
      rocks.push({ x: rx, z: rz, s, rot: rand() * Math.PI, ph: rand() * 6 });
    }
  }
  // 돌 (외곽선 두께는 도형 단위라 돌 크기(약 0.3)로 나눠 예전 0.02m 와 맞춤)
  instancedCells(group, rocks, (n) => addOutline(new THREE.InstancedMesh(rockGeo, rockMat, n), 0.06), (mesh, j, i) => {
    const r = rocks[i];
    mesh.setMatrixAt(j, m.compose(p.set(r.x, -0.08, r.z), q.setFromAxisAngle(Y, r.rot), sc.set(r.s * 1.3, r.s * 0.7, r.s)));
  }, { tall: 1 });
  // 돌을 감도는 물거품 고리 (장면마다 숨 쉬듯 커졌다 작아짐)
  const ringPose = (r, t) => m.compose(p.set(r.x, -0.045, r.z), NO_TURN, sc.setScalar(r.s * (1 + Math.sin(t * 2.2 + r.ph) * 0.08)));
  const ringAt = instancedCells(group, rocks, (n) => new THREE.InstancedMesh(ringGeo, ringMat, n), (mesh, j, i) => mesh.setMatrixAt(j, ringPose(rocks[i], 0)), { tall: 1 });
  const placeRing = (i, t) => {
    const { mesh, j } = ringAt[i];
    mesh.setMatrixAt(j, ringPose(rocks[i], t));
    mesh.instanceMatrix.needsUpdate = true;
  };
  // 연잎: 물살이 느린 강가에 몇 장씩, 가끔 분홍 꽃
  const pads = [];
  const lotus = [];
  for (const [x, side] of [[-106, -1], [-89, 1], [-74, -1], [-60, 1], [-47, 1], [-36, -1], [-25, -1], [-16, 1], [-3.5, -1], [11, 1], [19, -1], [29, -1], [39, 1], [50, -1], [63, 1], [77, -1], [92, 1], [108, -1]]) {
    const n = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const px = x + (rand() - 0.5) * 2.2;
      const pz = riverCenterZ(px) + side * (W - 0.35 - rand() * 0.6);
      const r = 0.18 + rand() * 0.12;
      const rot = rand() * Math.PI * 2;
      if (rand() < 0.3) lotus.push({ x: px, z: pz });
      pads.push({ x: px, z: pz, r, rot, light: k % 2 === 0, ph: rand() * 6 });
    }
  }
  const padGeo = new THREE.CircleGeometry(1, 16, 0.3, Math.PI * 2 - 0.6).rotateX(-Math.PI / 2);
  const padLists = [pads.filter((o) => o.light), pads.filter((o) => !o.light)];
  const placePad = (o, mesh, j, t) => mesh.setMatrixAt(j, m.compose(p.set(o.x, -0.04 + Math.sin(t * 1.3 + o.ph) * 0.006, o.z), q.setFromAxisAngle(Y, o.rot), sc.setScalar(o.r)));
  const padAt = padLists.map((list, k) => instancedCells(group, list, (n) => new THREE.InstancedMesh(padGeo, padMats[k], n),
    (mesh, j, i) => placePad(list[i], mesh, j, 0), { tall: 1 }));
  instancedCells(group, lotus, (n) => new THREE.InstancedMesh(lotusGeo, lotusMat, n),
    (mesh, j, i) => mesh.setMatrixAt(j, m.compose(p.set(lotus[i].x, 0, lotus[i].z), NO_TURN, sc.setScalar(1))), { tall: 1 });
  return (t) => {
    // 안 보이는 칸(지평선 너머)은 건너뛴다
    rocks.forEach((_, i) => { if (ringAt[i].mesh.visible) placeRing(i, t); });
    padLists.forEach((list, k) => list.forEach((o, i) => {
      const { mesh, j } = padAt[k][i];
      if (!mesh.visible) return;
      placePad(o, mesh, j, t);
      mesh.instanceMatrix.needsUpdate = true;
    }));
  };
}

function buildRiver() {
  const w = RIVER_HALF_WIDTH + 0.15;
  const group = new THREE.Group();
  // 바닥 물: 강가는 얕은 청록, 가운데로 갈수록 깊은 파랑
  const SHALLOW = new THREE.Color(0x9fdcd6);
  const MID = new THREE.Color(0x63b8e0);
  const DEEP = new THREE.Color(0x3f93cc);
  const c = new THREE.Color();
  const depthColor = (v) => {
    const d = 1 - Math.abs(v * 2 - 1); // 0 강가 → 1 가운데
    return d < 0.45 ? c.copy(SHALLOW).lerp(MID, d / 0.45) : c.copy(MID).lerp(DEEP, (d - 0.45) / 0.55);
  };
  group.add(new THREE.Mesh(riverStrip(-w, w, -0.06, 7, 8, depthColor), noSnow(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }))));
  // 물살: 강 전체에 느린 줄 + 가운데에 더 빠른 줄 (가운데가 더 빨리 흐르는 것처럼)
  const flowMat = (tex, opacity) => basic(0xffffff, { map: tex, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const slow = flowTexture(7, 40);
  slow.repeat.set(1, 1.6);
  group.add(new THREE.Mesh(riverStrip(-w, w, -0.055, 9), flowMat(slow, 0.45)));
  const fast = flowTexture(9, 26);
  group.add(new THREE.Mesh(riverStrip(-w * 0.55, w * 0.55, -0.05, 6), flowMat(fast, 0.55)));
  // 윤슬 (glintMaterial): 물살을 따라 흐른다
  const glintMat = glintMaterial('river-glint', 1.3, w * 2 * 1.3, 0.08, 'band');
  group.add(new THREE.Mesh(riverStrip(-w, w, -0.045, 1), glintMat));
  const decor = buildRiverDecor(group);
  const update = (t) => {
    slow.offset.set(t * 0.05, Math.sin(t * 0.4) * 0.02);
    fast.offset.set(t * 0.11, Math.sin(t * 0.7 + 1) * 0.015);
    decor(t);
  };
  return { group, update };
}

// 높이에 따라 아래는 살짝 어둡고 위는 밝게 꼭짓점 색을 칠함 (잎 덩어리에 볼륨감)
function shadeByHeight(geo, y0, y1, lo = 0.72, hi = 1.0) {
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = THREE.MathUtils.clamp((pos.getY(i) - y0) / (y1 - y0), 0, 1);
    const v = lo + (hi - lo) * k * k * (3 - 2 * k);
    arr.set([v, v, v * 0.97], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// 이미 칠한 꼭짓점 색에 높이에 따른 밝기를 곱함 (아래는 그늘, 위는 햇빛)
function tintByHeight(geo, y0, y1, lo, hi) {
  const pos = geo.attributes.position;
  const c = geo.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const k = THREE.MathUtils.clamp((pos.getY(i) - y0) / (y1 - y0), 0, 1);
    const v = lo + (hi - lo) * k * k * (3 - 2 * k);
    c.setXYZ(i, c.getX(i) * v, c.getY(i) * v, c.getZ(i) * v);
  }
  return geo;
}

// 단순한 꼭짓점 목록으로 도형 만들기 (색 포함)
function meshFrom(verts, colors, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// 둥근 활엽수: 공 몇 개를 겹친 몽글몽글한 구름 덩어리 [x, y, z, 반지름]
const ROUND_BLOBS = [
  [0, 1.98, 0, 0.88], [0.66, 1.66, 0.16, 0.6], [-0.6, 1.7, -0.14, 0.62], [0.1, 1.62, 0.66, 0.58],
  [-0.12, 1.64, -0.64, 0.56], [0.34, 2.52, -0.12, 0.56], [-0.38, 2.44, 0.24, 0.5],
];
// 잎을 한 장씩 붙이면 작은 구멍·무늬가 빽빽해 보여서, 매끈한 공을 겹쳐 폭신한 덩어리로 만든다
// 위는 햇빛을 받아 밝고 아래는 그늘지게 꼭짓점 색을 칠함
// seg: 공 하나의 [가로, 세로] 칸 수 (멀리 있는 나무는 FAR_SEG 로 거칠게)
export const FAR_SEG = [8, 6];
export const VERY_FAR_SEG = [6, 4]; // LOD_FAR 보다 먼 나무
// 가까운 나무 기본 칸 수: [14, 10] → [12, 8] (2026-12-06: 마을 한 장면 삼각형 76만 개 중 가까운 나무 잎이 가장 컸다. 툰 명암·외곽선이라 차이가 거의 안 보인다)
export function roundCanopy(seed = 7, BLOBS = ROUND_BLOBS, top = 3.1, seg = [12, 8]) {
  const parts = BLOBS.map(([x, y, z, r], bi) => {
    const g = new THREE.SphereGeometry(r, ...seg).translate(x, y, z); // 잎 덩어리 7개 × 나무 수십 그루 × 외곽선: 칸 수가 곧 장면 무게 (번호(index)를 남겨 맞닿은 꼭짓점을 한 번만 계산)
    // 다른 공 속에 세 꼭짓점이 다 묻힌 면은 안 보이니 뺀다 (공은 볼록해 면 전체가 속에 있다 · 잎 삼각형의 3~4할). 0.9: 흔들림·외곽선 부풀림에도 안 비어져 나오게 넉넉히
    const p = g.attributes.position;
    const buried = (v) => BLOBS.some(([a, b, c, r2], j) => j !== bi && Math.hypot(p.getX(v) - a, p.getY(v) - b, p.getZ(v) - c) < r2 * 0.9);
    const ix = g.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) if (!(buried(ix[t]) && buried(ix[t + 1]) && buried(ix[t + 2]))) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    g.setIndex(keep);
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(1), 3));
    return g;
  });
  return tintByHeight(mergeGeometries(parts), 1.0, top, 0.72, 1.05);
}

// 키 큰 달걀꼴 나무: 공을 위로 쌓아 가늘고 길게
const OVAL_BLOBS = [
  [0, 1.75, 0, 0.62], [0.28, 2.05, 0.2, 0.5], [-0.3, 2.15, -0.16, 0.5], [0, 2.5, 0, 0.6],
  [0.12, 2.9, -0.06, 0.52], [-0.06, 3.18, 0.06, 0.4], [0.05, 1.55, -0.4, 0.42],
];
export const ovalCanopy = (seg) => roundCanopy(19, OVAL_BLOBS, 3.6, seg);

// 늪 버드나무: 작은 둥근 머리 + 둘레로 길게 늘어진 잎 가닥 (가닥은 세로로 늘인 공)
const vColor = (g) => { g.deleteAttribute('uv'); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
// 머리에서 치마처럼 늘어진 잎 커튼 한 겹 (안팎 두 면으로 닫힌 종 모양, 밑에서 올려다봐도 뚫리지 않는다)
// 둘레에 느슨한 세로 주름(골은 살짝 어둡게)과 물결치는 밑단: 뾰족한 가닥을 따로 달면 고드름처럼 보였다
// 밑단 쪽(y 2.3 아래, 축에서 0.55m 밖)은 hangToon 이 그네처럼 흔든다
export function willowCanopy(seg = [10, 6]) {
  // 옆모습은 곡선으로 이어 그린다 (점 몇 개를 직선으로 이으면 꺾인 면이 보였다) · 밑단은 둥글게 말려 안쪽 면으로 넘어간다
  const ctrl = [[0, 3.15], [0.6, 3.07], [1.0, 2.82], [1.2, 2.4], [1.26, 1.9], [1.22, 1.4], [1.17, 1.13], [1.1, 1.08], [1.06, 1.16], [1.06, 1.6], [1.02, 2.1], [0.85, 2.48], [0, 2.62]];
  const near = seg[0] >= 10;
  ctrl.reverse(); // three 의 회전체는 아래→위로 그린 옆모습이라야 겉면이 바깥을 본다 (거꾸로면 속만 보였다)
  const curve = new THREE.CatmullRomCurve3(ctrl.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const prof = curve.getPoints(near ? 20 : 10).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  prof[0].x = prof[prof.length - 1].x = 0;
  let g = vColor(new THREE.LatheGeometry(prof, near ? 30 : 14));
  const pos = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x);
    const low = 1 - THREE.MathUtils.smoothstep(y, 1.1, 3.0); // 0 머리 → 1 밑단 (천천히 바뀌어야 어깨에 주름 턱이 안 생긴다)
    const fold = Math.sin(a * 5) * 0.7 + Math.sin(a * 3 + 2.1) * 0.3; // 크고 느슨한 주름 (고르게 7겹이면 상자처럼 각졌다)
    const k = 1 + fold * 0.04 * low;
    const hem = (0.5 + 0.5 * Math.sin(a * 4 + 1.3)) * 0.22 + (0.5 + 0.5 * Math.sin(a * 2 - 0.4)) * 0.1; // 부드럽게 물결치는 밑단
    pos.setXYZ(i, x * k, y - hem * low * low, z * k);
    const v = 1 - (0.5 - 0.5 * fold) * 0.1 * low;
    c.setXYZ(i, v, v, v);
  }
  g.deleteAttribute('normal');
  g = mergeVertices(g); // 이음매·꼭대기 점을 하나로: 법선이 매끈하게 이어진다
  g.computeVertexNormals();
  return tintByHeight(g, 1.0, 3.2, 0.62, 1.08);
}
// 늪 나무 줄기: 밑동이 치마처럼 넓게 퍼지고(물에 선 나무) 둘레에 뿌리 혹(무릎뿌리)이 솟은 굽은 줄기 · far: 먼 나무용 거친 것
export function swampTrunk(far = false) {
  const sides = far ? 5 : 8;
  const pts = [[0.42, 0], [0.3, 0.12], [0.22, 0.35], [0.18, 0.8], [0.15, 1.4], [0.11, 2.1]].map(([r, y]) => new THREE.Vector2(r, y));
  const parts = [new THREE.LatheGeometry(pts, sides)];
  if (!far) for (let k = 0; k < 4; k++) { const a = k * 1.7 + 0.5; parts.push(new THREE.ConeGeometry(0.07, 0.28, 5).translate(Math.cos(a) * 0.62, 0.12, Math.sin(a) * 0.62)); } // 무릎뿌리
  const g = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p.index ? p.toNonIndexed() : p; }));
  g.computeVertexNormals();
  return g;
}
// 늪 고사목: 잎 없이 앙상한 마른 가지 (가지 색은 tintOf 의 잿빛을 곱한다 · 초록이 아니라 봄꽃·단풍으로 안 바뀐다)
export function deadCanopy(sides = 5) {
  const parts = [];
  const branch = (x0, y0, z0, x1, y1, z1, r) => {
    const v = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), len = v.length();
    const g = new THREE.CylinderGeometry(r * 0.55, r, len, sides).translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())).translate(x0, y0, z0);
    parts.push(vColor(g));
  };
  branch(0, 1.3, 0, 0.05, 2.6, -0.05, 0.12); // 줄기 끝 (가지가 갈라지는 기둥)
  for (const [a, y, out, up] of [[0.3, 1.6, 0.9, 0.7], [2.4, 1.85, 0.8, 0.8], [4.3, 1.7, 0.85, 0.55], [1.4, 2.25, 0.6, 0.6], [3.5, 2.35, 0.55, 0.7]]) {
    const x = Math.cos(a) * out, z = Math.sin(a) * out;
    branch(0, y, 0, x, y + up, z, 0.07);
    branch(x, y + up, z, x * 1.35 + Math.cos(a + 1) * 0.2, y + up + 0.3, z * 1.35 + Math.sin(a + 1) * 0.2, 0.035); // 잔가지
  }
  return tintByHeight(mergeGeometries(parts), 1.2, 3.0, 0.8, 1.0);
}

// 사막 야자나무: 살짝 휜 줄기 + 휘어 늘어진 잎 여덟 + 열매
// 줄기와 잎을 따로 낸다: 잎은 앞뒤 두 겹이라 외곽선을 두르면 뒷면이 온통 선 색으로 덮인다
export function palmGeometry(fine = true) {
  const parts = [], leaves = [], n = fine ? 5 : 3;
  const bend = (y) => 0.05 * y * y * 0.55;
  for (let i = 0; i < n; i++) {
    const h = 4.4 / n, y = i * h;
    parts.push(tint(new THREE.CylinderGeometry(0.17 - i * 0.012, 0.23 - i * 0.012, h * 1.05, fine ? 8 : 5).rotateZ(-0.055 * (y + h / 2)).translate(bend(y + h / 2), y + h / 2, 0), i % 2 ? 0xa87a4c : 0xb98a58));
  }
  const tx = bend(4.4);
  for (let k = 0; k < 8; k++) {
    const g = new THREE.PlaneGeometry(2.5, 0.72, fine ? 5 : 3, 2).rotateX(-Math.PI / 2).translate(1.25, 0, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 2.5, v = p.getZ(i);
      p.setZ(i, v * Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI * 0.94)); // 가운데가 넓고 끝이 뾰족한 잎
      p.setY(i, 0.55 * Math.sin(u * 2.2) - 1.5 * u * u * (k % 2 ? 1.15 : 0.8) - Math.abs(v) * 0.5); // 솟았다가 늘어짐 · 가운데 줄기가 솟은 지붕꼴
    }
    g.computeVertexNormals();
    const under = g.clone(); under.index.array.reverse(); under.computeVertexNormals(); // 밑에서도 보이게 뒷면
    for (const f of [g, under]) leaves.push(tint(f.rotateY((k / 8) * Math.PI * 2 + 0.2).translate(tx, 4.4, 0), k % 2 ? 0x5fa04c : 0x74b356));
  }
  for (let k = 0; k < 3; k++) parts.push(tint(new THREE.SphereGeometry(0.15, 6, 5).translate(tx + Math.cos(k * 2.1) * 0.24, 4.22, Math.sin(k * 2.1) * 0.24), 0x8a5a34));
  return [mergeGeometries(parts), mergeGeometries(leaves)];
}
// 사막 가시나무: 위로 갈수록 우산처럼 벌어진 마른 가지 + 하얀 가시 + 끝에 조금 남은 납작한 잎 뭉치 (색을 미리 칠해 둔다)
export function thornCanopy(far = 0) {
  const parts = [], UP = new THREE.Vector3(0, 1, 0), sides = far ? 3 : 5;
  const branch = (a, b, r, c) => {
    const v = new THREE.Vector3().subVectors(b, a), len = v.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, v.normalize());
    parts.push(tint(new THREE.CylinderGeometry(r * 0.55, r, len, sides).translate(0, len / 2, 0).applyQuaternion(q).translate(a.x, a.y, a.z), c));
    if (!far) for (let i = 1; i <= 3; i++) { // 가지마다 어긋나게 솟은 가시
      const p = a.clone().lerp(b, i / 3.6), side = new THREE.Vector3(Math.sin(i * 2.2 + a.y), 0.35, Math.cos(i * 2.2 + a.y)).normalize();
      parts.push(tint(new THREE.ConeGeometry(0.018, 0.17, 3).translate(0, 0.085, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, side)).translate(p.x, p.y, p.z), 0xf6ead0));
    }
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  branch(V(0, 1.3, 0), V(0.05, 1.85, 0), 0.13, 0x8a7458);
  for (let k = 0; k < 5; k++) {
    const a = k * 1.257 + 0.35, d = 0.95 + (k % 2) * 0.25, y = 2.45 + (k % 3) * 0.2;
    const mid = V(Math.cos(a) * d * 0.55, y - 0.35, Math.sin(a) * d * 0.55), tip = V(Math.cos(a) * d * 1.25, y + 0.1, Math.sin(a) * d * 1.25);
    branch(V(0.03, 1.55 + (k % 3) * 0.12, 0), mid, 0.075, 0x8a7458);
    branch(mid, tip, 0.045, 0x9a8468);
    branch(mid, V(Math.cos(a + 0.7) * d, y + 0.3, Math.sin(a + 0.7) * d), 0.035, 0x9a8468);
    if (k !== 2) parts.push(tint(new THREE.IcosahedronGeometry(0.42 + (k % 2) * 0.12, far ? 0 : 1).scale(1.25, 0.3, 1.05).translate(tip.x * 0.92, tip.y + 0.08, tip.z * 0.92), k % 2 ? 0x9aa04e : 0xb0ac5c, (c, x, yy) => c.multiplyScalar(0.86 + (yy - tip.y) * 0.9)));
  }
  return mergeGeometries(parts);
}

// 과일나무 잎: 조금 작고 낮게 퍼진 둥근 덩어리
const FRUIT_BLOBS = [
  [0, 1.85, 0, 0.8], [0.62, 1.6, 0.2, 0.56], [-0.6, 1.62, -0.1, 0.58], [0.1, 1.55, 0.62, 0.54],
  [-0.1, 1.58, -0.6, 0.52], [0.25, 2.3, 0.05, 0.5],
];

// ── 과일 모양 (매단 자리가 원점, 아래로 매달림). 잎 덩어리에 합치기 위해 색을 꼭짓점에 칠하고 uv 는 뺀다 ──
function tint(g, color, shadeBy = null) {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  const pos = g.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    c.set(color);
    if (shadeBy) shadeBy(c, pos.getX(i), pos.getY(i), pos.getZ(i));
    arr.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const stem = () => tint(new THREE.CylinderGeometry(0.012, 0.016, 0.07, 5).translate(0, -0.02, 0), 0x7a5232);
const smallLeaf = (x = 0.05) => tint(new THREE.SphereGeometry(0.045, 6, 4).scale(1.6, 0.35, 0.8).rotateZ(0.4).translate(x, -0.02, 0), 0x5aa83e);
// 귀여운 과일: 통통하고 둥글게
const FRUIT_MODELS = {
  apple: () => [
    tint(new THREE.SphereGeometry(0.15, 16, 12).scale(1.06, 0.92, 1.06).translate(0, -0.15, 0), 0xf0464a),
    stem(), smallLeaf(),
  ],
  peach: () => [
    tint(new THREE.SphereGeometry(0.15, 16, 12).translate(0, -0.16, 0), 0xffc89c,
      (c, x, y) => c.lerp(new THREE.Color(0xff8f9c), THREE.MathUtils.clamp((y + 0.16) * 4 + 0.35, 0, 0.75))),
    smallLeaf(0.05), smallLeaf(-0.05),
  ],
  orange: () => [
    tint(new THREE.SphereGeometry(0.15, 16, 12).translate(0, -0.16, 0), 0xffa12e),
    tint(new THREE.SphereGeometry(0.022, 6, 4).translate(0, -0.01, 0), 0x6a9a3a),
    smallLeaf(),
  ],
  // 도토리 (깊은 숲 참나무): 갈색 알 + 비늘 무늬 깍정이 모자 + 꼭지
  acorn: () => [
    tint(new THREE.SphereGeometry(0.1, 14, 10).scale(0.9, 1.15, 0.9).translate(0, -0.15, 0), 0xc8843a, (c, x, y) => c.lerp(new THREE.Color(0xf0c27a), Math.max(0, Math.min(0.5, -(y + 0.2) * 4)))),
    tint(new THREE.SphereGeometry(0.1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.02, 0.6, 1.02).translate(0, -0.075, 0), 0x6a4024, (c, x, y, z) => c.multiplyScalar(0.8 + 0.25 * Math.abs(Math.sin(x * 120) * Math.sin(z * 120)))),
    tint(new THREE.CylinderGeometry(0.01, 0.013, 0.05, 5).translate(0, -0.01, 0), 0x5a3420),
  ],
  pear: () => [
    tint(new THREE.SphereGeometry(0.14, 16, 12).translate(0, -0.22, 0), 0xdfe06e),
    tint(new THREE.SphereGeometry(0.095, 12, 9).translate(0, -0.11, 0), 0xdfe06e),
    stem(), smallLeaf(),
  ],
  // 체리 (들판): 빨간 알 둘이 ㅅ 자 꼭지에 나란히
  cherry: () => [
    ...[-1, 1].map((sx) => tint(new THREE.SphereGeometry(0.075, 12, 9).translate(sx * 0.07, -0.19, 0), 0xd8203a)),
    ...[-1, 1].map((sx) => tint(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 4).rotateZ(sx * 0.45).translate(sx * 0.035, -0.08, 0), 0x6a8a32)),
    smallLeaf(0.04),
  ],
  // 머루 (깊은 숲): 검보랏빛 작은 알이 아래로 갈수록 좁게 송이로
  grape: () => [
    ...[[0, -0.06, 0], [-0.06, -0.08, 0.03], [0.06, -0.08, -0.02], [0.02, -0.09, 0.06], [-0.03, -0.14, -0.03], [0.04, -0.15, 0.02], [-0.02, -0.15, 0.05], [0.005, -0.21, 0]]
      .map(([x, y, z]) => tint(new THREE.SphereGeometry(0.045, 8, 6).translate(x, y, z), 0x4a2a6a, (c, px, py) => c.lerp(new THREE.Color(0x8a6aaa), Math.max(0, Math.min(0.4, (py - y) * 8))))),
    tint(new THREE.CylinderGeometry(0.008, 0.01, 0.06, 4).translate(0, -0.01, 0), 0x6a5032),
    smallLeaf(0.06),
  ],
  // 블루베리 (안개 늪): 뽀얀 파란 알 셋 · 알마다 끝에 꽃받침 자국
  blueberry: () => [
    ...[[-0.05, -0.1, 0], [0.05, -0.11, 0.02], [0, -0.16, -0.02]].flatMap(([x, y, z]) => [
      tint(new THREE.SphereGeometry(0.055, 10, 8).translate(x, y, z), 0x4a6ab8, (c, px, py) => c.lerp(new THREE.Color(0x9ab0dc), Math.max(0, Math.min(0.45, (py - y) * 6)))),
      tint(new THREE.CylinderGeometry(0.018, 0.012, 0.012, 5).translate(x, y - 0.055, z), 0x2a3a6a),
    ]),
    stem(), smallLeaf(0.05),
  ],
};

// 과일나무 잎 + 과일: 잎은 꼭짓점 색에 초록을 미리 칠해 두고(과일 색이 물들지 않게), 옆·아래쪽 겉에 과일을 단다
// count: 매달 과일 수 (따 가면 줄어든 모양으로 바꿔 끼운다)
const fruitCanopyCache = new Map();
export function fruitCanopy(fruit, count = FRUIT_MAX) {
  const key = `${fruit}:${count}`;
  if (fruitCanopyCache.has(key)) return fruitCanopyCache.get(key);
  const leaves = roundCanopy(29, FRUIT_BLOBS, 2.8).toNonIndexed(); // 과일(번호 없는 모양)과 합치려면 같은 꼴이어야 함
  const col = leaves.attributes.color;
  const green = new THREE.Color().setHSL(0.27, 0.56, 0.47); // 다른 나무와 같은 방식(색 공간 변환)으로 만든 초록
  for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * green.r, col.getY(i) * green.g, col.getZ(i) * green.b);
  const parts = [leaves];
  const make = FRUIT_MODELS[fruit];
  if (make) {
    const rand = seeded(31);
    const spots = [];
    // 한 나무에 5개만, 서로 멀찍이: 잎 덩어리 옆·아래쪽 겉에 매달고 반짝임이 바깥을 보게 돌린다
    FRUIT_BLOBS.forEach(([x, y, z, r], bi) => {
      for (let i = 0; i < 40 && spots.length < FRUIT_MAX; i++) {
        const th = rand() * Math.PI * 2;
        const ny = -0.55 + rand() * 0.6;
        const rr = Math.sqrt(1 - ny * ny);
        const n = new THREE.Vector3(Math.cos(th) * rr, ny, Math.sin(th) * rr);
        const p = new THREE.Vector3(x, y, z).addScaledVector(n, r * 0.98);
        if (FRUIT_BLOBS.some(([x2, y2, z2, r2], j) => j !== bi && p.distanceTo(new THREE.Vector3(x2, y2, z2)) < r2 * 0.95)) continue;
        if (spots.some(({ p: q }) => q.distanceTo(p) < 0.8)) continue;
        spots.push({ p, n });
      }
    });
    for (const { p, n } of spots.slice(0, count)) {
      const face = Math.atan2(n.x, n.z);
      for (const g of make()) parts.push(g.scale(1.35, 1.35, 1.35).rotateY(face).translate(p.x, p.y, p.z));
    }
  }
  const g = mergeGeometries(parts);
  fruitCanopyCache.set(key, g);
  return g;
}

// 침엽수 한 층: 꼭대기에서 퍼져 내려와 가장자리가 뾰족뾰족 처진 치마 모양
// 중간 고리도 살짝 물결져서 가지가 겹친 듯 보이고, 아래는 짙은 밑면으로 막혀 있다
// M: 둘레 꼭짓점 수 (3의 배수: 갈래 × 3). 멀리 있는 나무는 갈래를 줄인다
function pineTier(yb, h, R, turn, bright, M = 33) {
  const verts = [0, yb + h, 0];
  const colors = [bright * 0.82, bright * 0.86, bright * 0.84];
  const ring = (t, scallop, droop, shade) => {
    for (let k = 0; k < M; k++) {
      const a = turn + (k / M) * Math.PI * 2;
      const tip = k % 3 === 0;
      const r = R * t * (tip ? 1 : 1 - scallop);
      verts.push(Math.cos(a) * r, yb + h * (1 - t) - (tip ? droop : 0), Math.sin(a) * r);
      const e = bright * shade * (tip ? 1.08 : 0.9);
      colors.push(e * 0.97, e, e);
    }
  };
  ring(0.55, 0.1, h * 0.05, 0.95);
  ring(1, 0.2, h * 0.16, 1.05);
  verts.push(0, yb + h * 0.28, 0);
  colors.push(0.45, 0.45, 0.45);
  const under = 1 + 2 * M;
  const index = [];
  for (let k = 0; k < M; k++) {
    const k1 = (k + 1) % M;
    const m0 = 1 + k, m1 = 1 + k1, r0 = 1 + M + k, r1 = 1 + M + k1;
    index.push(0, m1, m0, m0, m1, r1, m0, r1, r0, under, r0, r1);
  }
  return meshFrom(verts, colors, index);
}

export function pineCanopy(seed = 11, M = 24) { // 가까운 나무 갈래 수 33 → 24 (삼각형 약 4분의 1 덜기, roundCanopy 와 같은 까닭). 3의 배수여야 뾰족한 끝이 고르게 돈다
  const rand = seeded(seed);
  const tiers = [[0.95, 1.0, 1.08], [1.55, 0.95, 0.9], [2.12, 0.88, 0.72], [2.65, 0.8, 0.52], [3.12, 0.72, 0.32]];
  const g = mergeGeometries(tiers.map(([yb, h, R], i) => pineTier(yb, h, R, rand() * 6.28, 0.92 + i * 0.03, M)));
  return tintByHeight(g, 0.8, 3.9, 0.74, 1.08);
}

// far: 멀리 있는 칸에 쓸 거친 모양 (swapLod)
export function trunkGeometry(far = false) {
  // 아주 먼 나무(far === 2): 잎에 거의 가려 줄기만 (뿌리 없이 다섯 모)
  if (far === 2) return mergeGeometries([new THREE.CylinderGeometry(0.16, 0.25, 1.45, 5).translate(0, 0.72, 0)]);
  // 아래로 갈수록 굵어지는 줄기 + 땅을 움켜쥔 듯 퍼진 뿌리 다섯 갈래
  // 뿌리는 뾰족하지 않게, 길쭉한 공을 바깥으로 갈수록 낮게 눕혀 끝이 뭉툭하게 땅에 묻히도록
  const parts = [new THREE.CylinderGeometry(0.16, 0.25, 1.45, far ? 6 : 10).translate(0, 0.72, 0)];
  for (let i = 0; i < 5; i++) {
    parts.push(new THREE.SphereGeometry(0.1, far ? 4 : 6, far ? 3 : 4) // 들판에는 나무가 수백 그루라 뿌리 칸 수를 낮게 둔다
      .scale(2.1, 1.0, 1.15)
      .rotateZ(-0.38)
      .translate(0.25, 0.07, 0)
      .rotateY((i / 5) * Math.PI * 2 + 0.3));
  }
  return mergeGeometries(parts); // 번호(index)를 남겨 맞닿은 꼭짓점을 한 번만 계산 (나무 수백 그루)
}

// 보이는 나무 종류: 0 둥근 나무 · 1 침엽수 · 2 키 큰 달걀꼴 나무 (들판 자작나무 t.kind 7) · 3 과일나무 (들판 단풍나무 t.kind 2 는 둥근 나무 모양에 붉은 잎)
const FRUIT_TREE = new Set(WORLD.fruitTrees);
// 숲 채집 나무: kind 3 숲 참나무는 둥근 나무 · kind 4 전나무는 뾰족한 나무 모양 (색은 buildTrees tintOf 에서 숲빛으로)
// 4 늪 버드나무 (늘어진 잎) · 5 늪 고사목 (앙상한 가지) · 6 사막 야자나무 (줄기도 제 모양) · 7 사막 가시나무
const looksLike = (t, i) => (FRUIT_TREE.has(i) ? 3 : t.kind === 5 ? 4 : t.kind === 6 ? 5 : t.kind === 8 ? 6 : t.kind === 9 ? 7 : t.kind === 1 || t.kind === 4 ? 1 : t.kind === 2 || t.kind === 3 ? 0 : t.kind === 7 ? 2 : 0);

// 나무 위 앉을 자리: 마을 둥근 나무의 잎 덩어리(공 여러 개) 겉면 중에서 평평한 곳만 고른다 (나무 기준 좌표, 크기 1)
// 꼭대기 한가운데는 빼고(너무 눈에 띔), 기울기가 완만해 발을 딛기 좋은 둘레 자리들. 게임에서는 이 중 하나를 골라 날아가면 된다
const perchCache = new Map(); // 잎 덩어리 → 앉을 자리: 나무 모양은 몇 가지뿐인데 나무마다(2천 그루) 다시 구해 들어올 때 0.08초가 들었다
export function canopyPerches(blobs = ROUND_BLOBS) {
  if (perchCache.has(blobs)) return perchCache.get(blobs).slice(); // 받은 쪽이 줄을 세워도(sort) 원본은 그대로
  const height = (x, z) => {
    let h = -Infinity;
    for (const [bx, by, bz, r] of blobs) {
      const d2 = (x - bx) ** 2 + (z - bz) ** 2;
      if (d2 < r * r) h = Math.max(h, by + Math.sqrt(r * r - d2));
    }
    return h;
  };
  const out = [];
  const e = 0.03;
  for (const rr of [0.4, 0.55, 0.7, 0.85, 1.0, 1.1]) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const h = height(x, z);
      const slope = Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e);
      if (Number.isFinite(slope) && slope < 0.75) out.push({ p: new THREE.Vector3(x, h, z), slope });
    }
  }
  perchCache.set(blobs, out);
  return out.slice();
}

// 구구(비둘기)가 앉을 나무 자리 (월드 좌표, 땅 휘어짐 전): 둥근·달걀꼴 나무만, 나무마다 정해진 한 곳 (모두의 화면에서 같은 자리)
// k: 나무 모양 (0 둥근 · 1 뾰족 · 2 길쭉 · 3 과일) — 들판 나무는 마을 번호가 없어 직접 넘긴다
export function treePerch(t, i, k = looksLike(t, i)) {
  if (k !== 0 && k !== 2) return null; // 뾰족한 나무·과일나무는 앉을 데가 마땅치 않음
  const spots = canopyPerches(k ? OVAL_BLOBS : ROUND_BLOBS).filter((s) => s.slope < 0.5);
  if (!spots.length) return null;
  const { p } = spots[Math.floor((((t.x * 31.7 + t.z * 17.3) % 1) + 1) % 1 * spots.length)];
  const yaw = (t.x * 13.7 + t.z) % 6.28; // buildTrees 와 같은 방향으로 돌림
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: t.x + (p.x * c + p.z * s) * t.s, y: p.y * t.s, z: t.z + (-p.x * s + p.z * c) * t.s };
}
// 날씨 따라 나무 잎 모습 (client/src/weather.js 가 매 장면 채운다): mode 0 벚꽃(분홍) · 1 단풍(빨강~주황) · k 그 색으로 바뀐 정도 0~1 · snow 잎 위에 쌓인 눈 0~1
// 초록빛 잎만 바뀌고 과일·줄기 색은 그대로 (과일나무는 잎과 과일을 한 덩어리에 칠해 둔다)
export const SEASON = { mode: { value: 0 }, k: { value: 0 }, snow: { value: 0 }, ground: { value: 0 } };
// 땅 위에 가장자리를 또렷이 긋는 층 (흙길 aPath · 물 aWater): 꼭짓점마다 [색, 가장자리에서 안으로 들어온 거리(m, 바깥 음수)]를 넣으면
// snowGround 가 픽셀마다 가장자리를 긋는다. 꼭짓점 색만으로 칠하면 0.5~1.25m 칸 모양 톱니가 지거나 번졌다 (2026-12-22). 삼각형은 그대로
// 거리는 ±3m 를 뒤집어 0~1 로 담는다: 값이 없는 땅(레이드)은 WebGL 기본값 (0,0,0,1) = 3m 바깥이라 아무것도 안 그린다
export function edgeLayer(geo, name) {
  const a = new Uint8Array(geo.attributes.position.count * 4).fill(255);
  geo.setAttribute(name, new THREE.BufferAttribute(a, 4, true));
  return (i, c, d) => {
    a[i * 4] = c.r * 255; a[i * 4 + 1] = c.g * 255; a[i * 4 + 2] = c.b * 255;
    a[i * 4 + 3] = THREE.MathUtils.clamp((3 - d) / 6, 0, 1) * 255;
  };
}
// 숲길·늪길: 가장자리에서 안으로 들어온 거리. 제곱으로 바꿔 넣으면 칸(1.25m)마다 길 가장자리가 톱니처럼 들쭉날쭉해진다 (2026-12-24, 떨림 0.058m → 0.013m)
export const trailIn = (half, dist) => half - dist;
// 땅에 쌓이는 눈: 얼룩덜룩한 자리부터 하얘지다가 다 덮인다 (SEASON.ground 0~1)
// water: 물 층(aWater)도 그리는 땅인지 (숲·늪). 없는 땅은 그 계산을 아예 뺀다. 'mud' 면 aPath 가 진흙이라 눈이 얇게만 쌓인다 (연꽃 늪: 느려지는 곳이 보이게)
export function snowGround(mat, water = false) {
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.fragmentShader = '#define NO_OBJ_SNOW\n' + shader.fragmentShader; // 땅은 아래 얼룩 눈으로 따로 칠한다
    shader.uniforms.uGroundSnow = SEASON.ground;
    shader.uniforms.uSpeck = LINES.k; // 가벼운 모드에서는 잔돌을 안 그린다
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aPath;\nvarying vec4 vPath;\nvarying vec2 vSnowW;' + (water ? '\nattribute vec4 aWater;\nvarying vec4 vWater;' : ''))
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvPath = aPath;\nvSnowW = (modelMatrix * vec4(position, 1.0)).xz;' + (water ? '\nvWater = aWater;' : ''));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uGroundSnow;
uniform float uSpeck;
varying vec4 vPath;
${water ? 'varying vec4 vWater;' : ''}
varying vec2 vSnowW;
// 가장자리에서 먼 곳(화면의 대부분)은 바로 끝낸다: 땅이 화면을 거의 다 덮어 한 점의 값이 곧 태블릿 부하다
// d: 가장자리에서 안쪽으로 잰 거리(m) · aa: 한 화소의 d 폭 (미분은 갈라지기 전에 재야 한다)
// 손으로 그은 듯 살짝 구불거리는 가장자리 · 바깥은 조금 짙게, 안쪽 테두리는 rim 배
vec3 edgeLayer(vec3 base, vec3 color, float d, float aa, float rim) {
  if (d < -0.5 - aa) return base;
  if (d > 0.5 + aa) return color;
  d += 0.05 * (sin(vSnowW.x * 2.3 + sin(vSnowW.y * 1.7) * 1.5) + sin(vSnowW.y * 2.6 + sin(vSnowW.x * 1.4) * 1.5));
  base *= 1.0 - 0.16 * smoothstep(-0.3, 0.0, d);
  return mix(base, color * mix(rim, 1.0, smoothstep(0.08, 0.26, d)), smoothstep(-aa, aa, d));
}
// 땅에 흩어진 잔돌·풀 자국 (칸마다 하나, 셋에 하나꼴): px 는 한 화소의 칸 폭, 멀면 사라져 자글거리지 않는다
float speck(vec2 p, vec2 size, float px) {
  float aa = px / min(size.x, size.y);
  if (aa > 1.2) return 0.0;
  vec3 h = fract(floor(p).xyx * vec3(0.1031, 0.1030, 0.0973));
  h += dot(h, h.yzx + 33.33);
  h = fract((h.xxy + h.yzz) * h.zyx);
  if (h.z > 0.35) return 0.0;
  float d = length((fract(p) - 0.5 - (h.xy - 0.5) * 0.6) / (size * (0.6 + 0.7 * h.x)));
  return (1.0 - smoothstep(1.0 - aa, 1.0 + aa, d)) * (1.0 - smoothstep(0.4, 1.2, aa));
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float dPath = 3.0 - vPath.a * 6.0;
diffuseColor.rgb = edgeLayer(diffuseColor.rgb, vPath.rgb, dPath, max(fwidth(dPath), 0.015), 0.88);
vec2 worldPx = fwidth(vSnowW);
if (uSpeck > 0.0 && abs(dPath) > 0.3) // 길 가장자리 줄에는 안 놓는다
  diffuseColor.rgb *= 1.0 - 0.13 * (dPath > 0.0 ? speck(vSnowW * 1.1, vec2(0.12, 0.08), max(worldPx.x, worldPx.y)) : speck(vSnowW * 1.3, vec2(0.05, 0.13), max(worldPx.x, worldPx.y)));
${water ? 'float dWater = 3.0 - vWater.a * 6.0;\ndiffuseColor.rgb = edgeLayer(diffuseColor.rgb, vWater.rgb, dWater, max(fwidth(dWater), 0.015), 1.35);' : ''}
if (uGroundSnow > 0.0) {
  float n = 0.5 + 0.25 * sin(vSnowW.x * 0.9 + sin(vSnowW.y * 0.7) * 2.0) + 0.25 * sin(vSnowW.y * 1.1 + sin(vSnowW.x * 0.5) * 2.0);
  float cover = smoothstep(n - 0.2, n + 0.2, uGroundSnow * 1.4 - 0.2) * 0.85${water ? ' * (1.0 - smoothstep(-0.1, 0.1, dWater))' : ''}${water === 'mud' ? ' * (1.0 - 0.75 * smoothstep(-0.1, 0.1, dPath))' : ''}; // 물에는 안 쌓인다 (어디까지 땅인지 보이게)
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0) * (0.92 + n * 0.08), cover);
}`);
  };
  mat.customProgramCacheKey = () => (water ? `curved-toon-snow-water-${water}` : 'curved-toon-snow');
  return mat;
}
export function seasonLeaves(mat) {
  const base = mat.onBeforeCompile;
  const key = `${mat.customProgramCacheKey()}-season`; // 'curved-sway-season' · 'curved-hang-season' (늘어진 가지)
  mat.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.fragmentShader = '#define NO_OBJ_SNOW\n' + shader.fragmentShader; // 잎은 아래 나무 눈으로 따로 칠한다
    shader.uniforms.uSeasonMode = SEASON.mode;
    shader.uniforms.uSeasonK = SEASON.k;
    shader.uniforms.uSnowK = SEASON.snow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vSnowUp;\nvarying float vSeasonVar;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
vec3 snN = objectNormal;
vec3 snP = modelMatrix[3].xyz;
#ifdef USE_INSTANCING
snN = mat3(instanceMatrix) * snN;
snP += instanceMatrix[3].xyz;
#endif
vSnowUp = normalize(mat3(modelMatrix) * snN).y;
vSeasonVar = fract(snP.x * 0.37 + snP.z * 0.71);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSeasonMode;\nuniform float uSeasonK;\nuniform float uSnowK;\nvarying float vSnowUp;\nvarying float vSeasonVar;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 c0 = diffuseColor.rgb;
  float leafy = smoothstep(0.01, 0.06, c0.g - max(c0.r, c0.b)); // 초록이 가장 센 색만 잎으로 본다 (과일·줄기는 그대로)
  float lum = dot(c0, vec3(0.3, 0.59, 0.11));
  float lift = clamp(0.55 + lum * 2.2, 0.55, 1.1); // 잎 덩어리의 밝고 어두운 결은 남긴다
  vec3 pink = mix(vec3(0.92, 0.42, 0.56), vec3(1.0, 0.7, 0.8), vSeasonVar) * lift;
  vec3 fall = mix(vec3(0.72, 0.1, 0.04), vec3(0.95, 0.45, 0.05), vSeasonVar) * lift;
  diffuseColor.rgb = mix(c0, uSeasonMode < 0.5 ? pink : fall, leafy * uSeasonK);
  float up = smoothstep(0.25, 0.7, vSnowUp); // 위를 보는 면에만 눈
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), up * uSnowK * max(leafy, 0.35));
}`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
function buildTrees(group) {
  const kinds = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => WORLD.trees.map((t, i) => ({ t, i })).filter((o) => looksLike(o.t, o.i) === k));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const col = new THREE.Color();
  const Y = new THREE.Vector3(0, 1, 0);
  const base = []; // 나무 번호 → { pos, q, s, leaves(matrix): 잎 덩어리 자리 바꾸기 }

  WORLD.trees.forEach((t, i) => {
    q.setFromAxisAngle(Y, (t.x * 13.7 + t.z) % 6.28);
    base[i] = { pos: new THREE.Vector3(t.x, 0, t.z), q: q.clone(), s: t.s };
  });
  // 줄기·잎은 칸으로 나눠 화면에 드는 칸만 그린다 (마을이 넓어 한 덩어리로는 안 보이는 나무까지 다 그린다)
  // 들판·깊은 숲·안개 늪의 베는 나무는 외곽선을 가까운 칸(8m)만: 들판 보스 싸움터에서 나무 외곽선이 장면 삼각형의 16%였다 (2027-01-01, 둘레 장식 나무는 field.js FIELD_LINE_NEAR). 깊은 숲 어귀에서도 20%였다. 마을·사막은 그대로
  const FOREST_TREE_CELL = 15; // m: 깊은 숲·들판의 베는 나무 칸 크기 (그 밖은 30m, 들판에서 잰 값: field.js FIELD_TREE_CELL). 빽빽한 숲은 칸이 작아야 가까운 나무만 곱게 그린다 (잰 값: forest.js TREE_CELL). 안개 늪은 줄여도 그대로였다
  const treeCell = (x, z) => (inForest(x, z) || (inField(x, z) && !inSwamp(x, z) && !inDesert(x, z)) ? FOREST_TREE_CELL : 30);
  const treeLine = (x, z) => (inField(x, z) && !inDesert(x, z) ? 8 : LOD_NEAR); // inField: 마을 밖 (들판·깊은 숲·안개 늪)
  const trunkGeo = trunkGeometry();
  const trunkMat = toon(0xc0905c);
  const trunkTint = new THREE.Color();
  const trunkAt = []; // 나무 번호 → 줄기 { mesh, j }
  const plain = WORLD.trees.map((_, i) => i).filter((i) => WORLD.trees[i].kind !== 8); // 야자나무 줄기는 아래에서 따로
  const plainAt = instancedCells(group, plain.map((i) => WORLD.trees[i]), (n) => addOutline(new THREE.InstancedMesh(trunkGeo, trunkMat, n), 0.03),
    (mesh, j, n) => {
      const i = plain[n];
      mesh.setMatrixAt(j, m.compose(base[i].pos, base[i].q, s.setScalar(base[i].s)));
      const k = WORLD.trees[i].kind; // 늪 채집 나무 줄기는 칙칙하게 (줄기 색 0xc0905c 에 선형 색 공간에서 곱함 → 버드나무 0x7a6248 갈색 · 고사목 0x7a7670 잿빛)
      mesh.setColorAt(j, k === 5 ? trunkTint.setRGB(0.37, 0.44, 0.6) : k === 6 ? trunkTint.setRGB(0.37, 0.65, 1.5) : k === 9 ? trunkTint.setRGB(0.5, 0.66, 0.85) : trunkTint.setRGB(1, 1, 1));
    }, { tall: TREE_TALL, lo: [trunkGeometry(true), trunkGeometry(2)], line: treeLine, cell: treeCell });
  plain.forEach((i, n) => { trunkAt[i] = plainAt[n]; });
  // 야자나무: 휜 줄기와 잎이 한 몸이라 같은 재질로 함께 흔들린다. 잎은 앞뒤 두 겹이라 외곽선 없이
  {
    const list = kinds[6], mat = swayToon(0xffffff, { vertexColors: true }), near = palmGeometry(), lo = palmGeometry(false);
    const put = (mesh, j, n) => mesh.setMatrixAt(j, m.compose(base[list[n].i].pos, base[list[n].i].q, s.setScalar(list[n].t.s)));
    const stem = instancedCells(group, list.map((o) => o.t), (n) => addOutline(new THREE.InstancedMesh(near[0], mat, n), 0.03, { sway: true }), put, { tall: TREE_TALL, lo: lo[0] });
    const leaf = instancedCells(group, list.map((o) => o.t), (n) => new THREE.InstancedMesh(near[1], mat, n), put, { tall: TREE_TALL, lo: lo[1] });
    list.forEach(({ i }, n) => {
      trunkAt[i] = stem[n];
      base[i].leaves = (mm) => { leaf[n].mesh.setMatrixAt(leaf[n].j, mm); leaf[n].mesh.instanceMatrix.needsUpdate = true; };
    });
  }

  // 잎 색: 나무마다 조금씩 다른 초록 (연두 ~ 짙은 초록), 과일나무는 잎 색을 미리 칠해 두어 흰색, 단풍나무는 빨강 ~ 주황
  const tintOf = (k, h, h2, t) => {
    if (t?.kind === 2) return col.setHSL(0.02 + h * 0.06, 1, 0.47 + h2 * 0.06);
    if (t?.kind === 3) return col.setHSL(0.2 + h * 0.07, 0.55, 0.34 + h2 * 0.08); // 숲 참나무: 짙은 올리브빛 초록
    if (t?.kind === 4) return col.setHSL(0.45 + h * 0.04, 0.38, 0.25 + h2 * 0.05); // 전나무: 짙은 청록
    if (t?.kind === 5) return col.setHSL(0.2 + h * 0.05, 0.5, 0.45 + h2 * 0.08); // 늪 버드나무: 누런 연두
    if (t?.kind === 6) return col.setHSL(0.08 + h * 0.04, 0.14, 0.42 + h2 * 0.08); // 고사목: 잿빛 마른 가지
    if (t?.kind === 9) return col.setScalar(0.92 + h2 * 0.14); // 가시나무: 제 색 그대로 밝기만 조금씩
    if (k === 0) return col.setHSL(0.22 + h * 0.1, 0.5 + h2 * 0.15, 0.46 + h2 * 0.1);
    if (k === 1) return col.setHSL(0.4 + h * 0.04, 0.4, 0.33 + h2 * 0.06);
    if (k === 2) return col.setHSL(0.3 + h * 0.06, 0.48, 0.4 + h2 * 0.06);
    return col.setRGB(1, 1, 1);
  };
  const leafMat = seasonLeaves(swayToon(0xffffff, { vertexColors: true }));
  const fruitMat = seasonLeaves(swayToon(0xffffff, { vertexColors: true })); // 과일나무는 한 그루씩 그려서 따로 (materials.js vertexColorToonMany 와 같은 까닭)
  const thornMat = swayToon(0xffffff, { vertexColors: true }); // 사막 가시나무는 철 따라 물들지 않는다
  const hangMat = seasonLeaves(hangToon(0xffffff, { vertexColors: true })); // 4 버드나무: 늘어진 가닥이 그네처럼
  // 멀리(LOD_NEAR) · 아주 멀리(LOD_FAR) 쓸 거친 잎. 뾰족한 나무는 갈래 수를 줄인다
  const far = [
    [roundCanopy(7, ROUND_BLOBS, 3.1, FAR_SEG), roundCanopy(7, ROUND_BLOBS, 3.1, VERY_FAR_SEG)],
    [pineCanopy(11, 21), pineCanopy(11, 12)],
    [ovalCanopy(FAR_SEG), ovalCanopy(VERY_FAR_SEG)],
    null, // 3 과일나무는 아래에서 따로
    [willowCanopy([7, 5]), willowCanopy([5, 4])],
    [deadCanopy(4), deadCanopy(3)],
    null, // 6 야자나무는 위에서 따로
    [thornCanopy(1)],
  ];
  [roundCanopy(), pineCanopy(), ovalCanopy(), null, willowCanopy(), deadCanopy(), null, thornCanopy()].forEach((geo, k) => {
    const list = kinds[k];
    if (!geo || !list.length) return;
    instancedCells(group, list.map((o) => o.t), (n) => addOutline(new THREE.InstancedMesh(geo, k === 4 ? hangMat : k === 7 ? thornMat : leafMat, n), 0.025, { sway: k === 4 ? 'hang' : true }), (mesh, j, n) => {
      const { t, i } = list[n];
      const b = base[i];
      b.leaves = (mm) => { mesh.setMatrixAt(j, mm); mesh.instanceMatrix.needsUpdate = true; };
      mesh.setMatrixAt(j, m.compose(b.pos, b.q, s.setScalar(t.s)));
      const h = ((t.x * 7.1) % 1 + 1) % 1;
      const h2 = ((t.z * 3.7) % 1 + 1) % 1;
      mesh.setColorAt(j, tintOf(k, h, h2, t));
    }, { tall: TREE_TALL, lo: far[k], line: treeLine, cell: treeCell });
  });
  // 과일나무: 한 그루씩 따로 그려, 남은 과일 수에 맞는 모양으로 바꿔 끼운다 (잎 색은 미리 칠해 둠)
  const fruitMeshes = new Map(); // 나무 번호 → 잎+과일 덩어리
  for (const { t, i } of kinds[3]) {
    const b = base[i];
    const mesh = new THREE.Mesh(fruitCanopy(fruitOf(WORLD.fruitTrees.indexOf(i))), fruitMat);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.compose(b.pos, b.q, s.setScalar(t.s));
    b.leaves = (mm) => { mesh.matrix.copy(mm); mesh.matrixWorldNeedsUpdate = true; };
    group.add(addOutline(mesh, 0.025, { sway: true }), t.z, t.x);
    fruitMeshes.set(i, mesh);
  }

  // 흔들기: 맞은 쪽으로 휘청였다가 흔들흔들 (줄기는 덜)
  const active = new Map();
  const wq = new THREE.Quaternion();
  const set = (i, ang, ax) => {
    const b = base[i];
    wq.setFromAxisAngle(ax, ang * (WORLD.trees[i].kind === 8 ? 1 : 0.3)).multiply(b.q); // 야자나무는 휜 줄기 끝에 잎이 달려 있어 함께 흔들려야 떨어져 보이지 않는다
    const { mesh, j } = trunkAt[i];
    mesh.setMatrixAt(j, m.compose(b.pos, wq, s.setScalar(b.s)));
    mesh.instanceMatrix.needsUpdate = true;
    wq.setFromAxisAngle(ax, ang).multiply(b.q);
    b.leaves(m.compose(b.pos, wq, s.setScalar(b.s)));
  };

  // ── 쓰러지기: 삐걱 흔들리다(WOBBLE) → 점점 빨라지며 옆으로 넘어가 쿵(LAND, 살짝 튕김) → 잠시 누워 있다가 → 땅으로 스르르 사라짐 ──
  // 줄기·잎을 밑동(나무 기준점)을 축으로 함께 돌린다. 밑동은 따로 남겨 둔다
  const WOBBLE = 0.7;
  const LAND = WOBBLE + 0.9;
  const LIE = LAND + 1.4;
  const FALL_END = LIE + 0.6;
  const GROW_TIME = 0.9;
  const down = new Map(); // 나무 번호 → 쓰러지는 중/쓰러진 상태
  const growing = new Map(); // 나무 번호 → 다시 자라는 중 (흐른 초)
  const fq = new THREE.Quaternion();
  const pose = (i, q, scale) => {
    const b = base[i];
    const { mesh, j } = trunkAt[i];
    mesh.setMatrixAt(j, m.compose(b.pos, q, s.setScalar(b.s * scale)));
    mesh.instanceMatrix.needsUpdate = true;
    b.leaves(m.compose(b.pos, q, s.setScalar(b.s * scale)));
  };
  const fallPose = (i, f) => {
    const t = f.t;
    let ang = 0;
    if (t < WOBBLE) ang = Math.sin(t * 26) * 0.05 * (t / WOBBLE); // 삐걱삐걱 점점 크게
    else if (t < LAND) { const k = (t - WOBBLE) / (LAND - WOBBLE); ang = 1.5 * k * k; } // 점점 빨라지며 넘어감
    else ang = 1.5 - 0.1 * Math.abs(Math.sin((t - LAND) * 9)) * Math.exp(-(t - LAND) * 5); // 쿵 하고 살짝 튕김
    if (!f.landed && t >= LAND) {
      f.landed = true;
      const h = (WORLD.trees[i].kind === 8 ? 4.6 : 3.2) * base[i].s; // 대략 잎 덩어리 가운데까지의 높이
      f.onLand?.(base[i].pos.x + f.d.x * h, base[i].pos.z + f.d.z * h);
    }
    const scale = t < LIE ? 1 : Math.max(0, 1 - (t - LIE) / (FALL_END - LIE)); // 누워 있다가 스르르 작아져 사라짐
    fq.setFromAxisAngle(f.ax, ang).multiply(base[i].q);
    pose(i, fq, scale);
  };
  // 다시 자람: 밑동 위로 쑥 솟아 통통 (끝에 살짝 커졌다 돌아옴)
  const growPose = (i, t) => {
    const k = t / GROW_TIME;
    const c = 1.7;
    const back = 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
    pose(i, base[i].q, Math.max(0, back));
  };
  // 밑동: 줄기 아랫부분 + 뿌리, 잘린 윗면은 밝은 나이테
  const stumpGeo = (() => {
    const parts = [tint(new THREE.CylinderGeometry(0.22, 0.25, 0.3, 12).translate(0, 0.15, 0), 0xc0905c,
      (c, x, y) => c.multiplyScalar(0.85 + y * 0.6))];
    for (let k = 0; k < 5; k++) {
      parts.push(tint(new THREE.SphereGeometry(0.1, 6, 4).scale(2.1, 1, 1.15).rotateZ(-0.38).translate(0.25, 0.07, 0).rotateY((k / 5) * Math.PI * 2 + 0.3), 0xc0905c, (c) => c.multiplyScalar(0.85)));
    }
    parts.push(tint(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 16).translate(0, 0.303, 0), 0xf0d29c,
      (c, x, y, z) => c.multiplyScalar(0.88 + 0.12 * Math.cos(Math.hypot(x, z) * 95)))); // 나이테
    return mergeGeometries(parts);
  })();
  const stumpMat = toon(0xffffff, { vertexColors: true });
  const makeStump = (i) => {
    const b = base[i];
    const mesh = new THREE.Mesh(stumpGeo, stumpMat);
    mesh.position.copy(b.pos);
    mesh.quaternion.copy(b.q);
    mesh.scale.setScalar(b.s);
    mesh.geometry.computeBoundingSphere();
    addOutline(mesh, 0.03);
    group.add(mesh, b.pos.z, b.pos.x);
    return mesh;
  };
  return {
    // 과일나무 k(WORLD.fruitTrees 순서)에 남은 과일 수만큼만 매단다
    setFruitLeft(k, n) {
      const mesh = fruitMeshes.get(WORLD.fruitTrees[k]);
      const geo = fruitCanopy(fruitOf(k), Math.max(0, Math.min(FRUIT_MAX, n)));
      if (!mesh || mesh.geometry === geo) return;
      mesh.geometry = geo;
      mesh.clear(); // 외곽선도 새 모양에 맞춰 다시 두른다
      addOutline(mesh, 0.025, { sway: true });
    },
    shake(i, dx, dz, power = 1) { if (!down.has(i)) active.set(i, { t: 0, ax: new THREE.Vector3(dz, 0, -dx).normalize(), power }); },
    // 도끼로 다 베어 쓰러짐(on, a: 쓰러지는 방향 각) · 다시 자람(!on). fresh: 지금 막 일어난 일이면 움직임을 보여 준다
    // onLand(x, z): 쓰러진 나무 꼭대기가 땅에 닿는 순간 (먼지를 일으키려고)
    // 삽으로 밑동까지 파냄(on) · 다시 자람(나무가 다시 서면 setDown(false) 가 밑동을 함께 치운다)
    setStumpGone(i, on) {
      const f = down.get(i);
      if (f?.stump) f.stump.visible = !on;
    },
    setDown(i, on, a = 0, fresh = false, onLand = null) {
      const b = base[i];
      if (!b) return;
      active.delete(i);
      if (on) {
        if (down.has(i)) return;
        const d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
        const f = { t: fresh ? 0 : FALL_END, ax: new THREE.Vector3(d.z, 0, -d.x), d, onLand, landed: !fresh, stump: makeStump(i) };
        down.set(i, f);
        fallPose(i, f);
      } else {
        const f = down.get(i);
        if (!f) return;
        f.stump.parent?.remove(f.stump);
        down.delete(i);
        growing.set(i, fresh ? 0 : GROW_TIME);
        growPose(i, growing.get(i));
      }
    },
    update(dt) {
      for (const [i, a] of active) {
        a.t += dt;
        const done = a.t > 0.9;
        set(i, done ? 0 : 0.1 * a.power * Math.sin(a.t * 30) * Math.exp(-a.t * 6), a.ax);
        if (done) active.delete(i);
      }
      for (const [i, f] of down) {
        if (f.t >= FALL_END) continue;
        f.t = Math.min(FALL_END, f.t + dt);
        fallPose(i, f);
      }
      for (const [i, g] of growing) {
        const t = Math.min(GROW_TIME, g + dt);
        growing.set(i, t);
        growPose(i, t);
        if (t >= GROW_TIME) growing.delete(i);
      }
    },
  };
}

function buildRocks(group) {
  // 각진 바위: 면이 큰 다면체(20면)의 꼭짓점을 조금씩 울퉁불퉁 밀어 깎은 돌처럼, 큰 덩이 + 옆에 붙은 작은 덩이.
  // 면마다 법선을 따로 둬서(flat) 면이 또렷하게 꺾여 보인다. 윗면은 살짝 눌러 평평하게
  const geo = mergeGeometries([
    stoneGeometry(0.74, 1).scale(1.12, 0.78, 0.95).translate(0, 0.32, 0),
    stoneGeometry(0.44, 7).scale(1, 0.85, 1.05).rotateY(0.7).translate(0.52, 0.2, 0.3),
    stoneGeometry(0.26, 13).scale(1, 0.8, 1).rotateY(1.9).translate(-0.55, 0.1, -0.35),
  ]);
  shadeByHeight(geo, 0, 0.75, 0.8, 1.05);
  shadeFacets(geo); // 면마다 밝기를 조금씩 달리 해 깎인 면이 보이게
  const rockMat = toon(0xc4beb2, { vertexColors: true });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const tintCol = new THREE.Color();
  const put = (mesh, j, i, ox = 0, oz = 0) => {
    const r = WORLD.rocks[i];
    q.setFromAxisAngle(Y, r.rot);
    mesh.setMatrixAt(j, m.compose(pos.set(r.x + ox, 0, r.z + oz), q, sc.setScalar(r.s)));
    mesh.instanceMatrix.needsUpdate = true;
    if (!mesh.instanceColor || ox || oz) return; // 흔들 때는 색 그대로
    mesh.setColorAt(j, tintCol.setRGB(...rockStone(i).tint)); // 바위 종류마다 나오는 돌멩이 색
    mesh.instanceColor.needsUpdate = true;
  };
  // 칸으로 나눠 화면에 드는 칸만 그린다
  const at = instancedCells(group, WORLD.rocks, (n) => { const mesh = new THREE.InstancedMesh(geo, rockMat, n); mesh.setColorAt(0, new THREE.Color()); return addOutline(mesh); }, put, { tall: 2 });
  const place = (i, ox, oz) => put(at[i].mesh, at[i].j, i, ox, oz);
  const active = new Map();
  const gone = new Set();
  return {
    shake(i, dx, dz, power = 1) { if (!gone.has(i)) active.set(i, { t: 0, dx, dz, power }); },
    // 곡괭이로 깨뜨린 바위: 없앴다가(크기 0) 다시 생기면 되돌린다
    setGone(i, on) {
      if (on) gone.add(i); else gone.delete(i);
      active.delete(i);
      if (on) { at[i].mesh.setMatrixAt(at[i].j, m.makeScale(0, 0, 0)); at[i].mesh.instanceMatrix.needsUpdate = true; } else place(i);
    },
    update(dt) {
      for (const [i, a] of active) {
        a.t += dt;
        const done = a.t > 0.5;
        const w = done ? 0 : 0.07 * a.power * Math.sin(a.t * 70) * Math.exp(-a.t * 9);
        place(i, a.dx * w, a.dz * w);
        if (done) active.delete(i);
      }
    },
  };
}

// 바람에 살랑이는 들꽃 (줄기·꽃송이 InstancedMesh 2개로 한 번에 그림)
// 깊은 숲 버섯 (WORLD.flowers 뒤 m 을 단 자리, 맨손 G 로 딴다): 줄기 + 둥근 갓, 종류마다 색. 빛버섯은 스스로 빛나는 재질
// 딴 버섯은 크기 0 으로 숨겼다가 다시 나면 되돌린다 (setGone, 꽃과 같은 번호)
// 손바닥 선인장: 넓적한 몸 [x, y, z, 반지름, 기울기] · 그 끝의 열매 [x, y, z, 기울기]
const PEAR_PAD = [[0, 0.15, 0, 0.16, 0], [0.13, 0.35, 0.01, 0.12, -0.5], [-0.12, 0.36, -0.01, 0.125, 0.45]];
const PEAR_FRUIT = [[0.02, 0.35, 0.02, 0], [0.17, 0.51, 0.01, -0.5], [0.24, 0.44, 0.01, -0.9], [-0.14, 0.53, -0.01, 0.3], [-0.22, 0.46, -0.01, 0.8]];
// 버섯·늪 풀·선인장 열매 하나의 모양 (땅에 난 것 · 땅에 버린 것)
function mushGeometry(M) {
  if (M.plant === 'cattail') return mergeGeometries([0, 1, 2].flatMap((k) => { // 부들: 가는 줄기 셋 끝에 갈색 이삭
    const x = Math.cos(k * 2.1) * 0.05, z = Math.sin(k * 2.1) * 0.05, h = 0.42 + k * 0.08;
    return [tint(new THREE.CylinderGeometry(0.008, 0.012, h, 4).translate(x, h / 2, z), 0x7a9a4a), tint(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 6).translate(x, h - 0.05, z), M.cap)];
  }));
  if (M.plant === 'lotus') return mergeGeometries([ // 연꽃: 물가에 뜬 연잎 위 분홍 꽃잎
    tint(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 12).translate(0, 0.01, 0), 0x5f9a4a),
    ...[0, 1, 2, 3, 4, 5].map((k) => tint(new THREE.SphereGeometry(0.05, 6, 4).scale(0.7, 1.4, 0.35).translate(0, 0.07, 0.03).rotateX(-0.35).rotateY(k * 1.047), M.cap, (c, x, y) => c.lerp(new THREE.Color(0xffffff), Math.max(0, 0.12 - y) * 4))),
    tint(new THREE.SphereGeometry(0.025, 6, 4).translate(0, 0.07, 0), 0xf2c84a),
  ]);
  if (M.plant === 'cactus') return mergeGeometries(PEAR_FRUIT.map(([x, y, z, a]) => tint(new THREE.SphereGeometry(0.05, 7, 5).scale(0.85, 1.25, 0.85).rotateZ(a).translate(x, y, z), M.cap, (c, X, Y) => c.multiplyScalar(0.86 + (Y - y) * 3)))); // 선인장 열매: 아래 선인장 끝에 열린 것만
  if (M.plant === 'root') return mergeGeometries([ // 연근: 진흙에서 마디가 비죽 나온 뿌리 + 둥근 잎 하나
    ...[0, 1, 2].map((k) => tint(new THREE.SphereGeometry(0.045, 8, 6).scale(1.6, 0.9, 0.9).translate(-0.08 + k * 0.08, 0.025, 0), M.cap)),
    tint(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 4).translate(0.05, 0.15, 0), 0x6a8a3a),
    tint(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 10).rotateX(0.3).translate(0.05, 0.3, 0), 0x5f9a4a),
  ]);
  const coral = M.id === 'mush_coral';
  const parts = coral
    ? [0, 1, 2, 3, 4].map((k) => tint(new THREE.ConeGeometry(0.035, 0.2, 5).translate(Math.cos(k * 1.3) * 0.04, 0.1, Math.sin(k * 1.3) * 0.04), M.cap, (c, x, y) => c.multiplyScalar(0.8 + y * 1.6))) // 싸리버섯: 가지가 갈라진 산호 모양
    : [
      tint(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 7).translate(0, 0.07, 0), 0xf4ead6),
      tint(new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, M.id === 'mush_oyster' ? 0.45 : 0.7, 1).translate(0, 0.13, 0), M.cap, (c, x, y) => c.multiplyScalar(0.85 + (y - 0.13) * 3)),
    ];
  return mergeGeometries(parts);
}
function buildMushrooms(group) {
  const all = WORLD.flowers;
  const spots = all.map((f, i) => ({ f, i })).filter(({ f }) => f.m);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  // 손바닥 선인장 (열매를 따도 남는다): 열매와 같은 자리·방향·크기로 둔다
  const padGeo = mergeGeometries(PEAR_PAD.map(([x, y, z, r, a], i) => tint(new THREE.SphereGeometry(r, 10, 7).scale(0.85, 1.12, 0.34).rotateZ(a).translate(x, y, z), i % 2 ? 0x7fb56a : 0x6aa45c, (c, X, Y) => c.multiplyScalar(0.82 + Y * 0.5))));
  const glowMat = basic(0xffffff, { vertexColors: true });
  const mat = toon(0xffffff, { vertexColors: true });
  const at = [];
  for (const M of MUSHROOMS) {
    const list = spots.filter(({ f }) => f.m === M.id);
    if (!list.length) continue;
    const pose = (k) => {
      const { f } = list[k];
      q.setFromAxisAngle(Y, (f.x * 7.3 + f.z * 3.1) % 6.28);
      return m.compose(pos.set(f.x, 0, f.z), q, sc.setScalar(f.s * 1.6));
    };
    const geo = mushGeometry(M);
    if (M.plant === 'cactus') instancedCells(group, list.map((o) => o.f), (n) => addOutline(new THREE.InstancedMesh(padGeo, mat, n), 0.02), (mesh, j, k) => mesh.setMatrixAt(j, pose(k)), { tall: 0 });
    const slot = instancedCells(group, list.map((o) => o.f), (n) => { const mesh = new THREE.InstancedMesh(geo, M.glow ? glowMat : mat, n); return M.glow ? mesh : addOutline(mesh, 0.02); },
      (mesh, j, k) => mesh.setMatrixAt(j, pose(k)), { tall: 0, near: 8, far: 30, cell: 15 });
    list.forEach(({ i }, k) => { at[i] = [slot[k], () => pose(k)]; });
  }
  return {
    setGone(i, on) {
      if (!at[i]) return;
      const [{ mesh, j }, place] = at[i];
      mesh.setMatrixAt(j, on ? m.makeScale(0, 0, 0) : place());
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
function buildMeadow(group, { low = false } = {}) {
  const rand = seeded(20261119);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const e = new THREE.Euler();

  // 저절로 피는 꽃 (WORLD.flowers, 맨손 G로 꺾는다): c 0 은 민들레(들판), 1~4 는 장미(마을 · 광장 둘레 무리).
  // 민들레는 일곱에 하나가 하얀 솜털 씨앗이 된 민들레
  const all = WORLD.flowers;
  const flowers = all.filter((f) => f.c === 0 && !f.m); // 숲 버섯 자리(m)는 buildMushrooms 가 그린다
  const roses = all.filter((f) => f.c > 0);
  const puff = (i) => i % 7 === 3;
  const yellow = [0xffd23f, 0xffdc4f, 0xffc93a].map((c) => new THREE.Color(c));
  // 줄기(살짝 휜) + 땅에 납작 붙은 톱니 잎 다섯 장
  const stemGeometry = (far) => {
    const parts = [new THREE.CylinderGeometry(0.012, 0.018, 0.32, far ? 4 : 6).translate(0, 0.16, 0).rotateZ(0.08)];
    const leaves = far ? 3 : 5;
    for (let k = 0; k < leaves; k++) {
      const a = (k / leaves) * Math.PI * 2 + 0.4;
      // 톱니 잎: 길쭉한 잎에 작은 톱니 혹 둘 (민들레 잎의 들쭉날쭉한 가장자리)
      parts.push(new THREE.SphereGeometry(0.05, far ? 4 : 6, far ? 2 : 3).scale(2.4, 0.18, 0.55).translate(0.1, 0.012, 0).rotateY(a));
      if (!far) for (const t of [0.07, 0.13]) parts.push(new THREE.SphereGeometry(0.018, 4, 2).scale(1, 0.4, 1.4).translate(t, 0.014, 0.03).rotateY(a));
    }
    return mergeGeometries(parts);
  };
  // 꽃잎 한 장: 뿌리는 가늘고 끝으로 갈수록 넓어지다 끝이 톱니(민들레 꽃잎 끝의 잔 톱니)로 갈라진 납작한 잎.
  // 끝으로 갈수록 위로 살짝 휘고, 뿌리는 진한 주황 → 끝은 밝은 노랑 (인스턴스 노랑에 곱해진다)
  const petalGeometry = (len, w, teeth, curl) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, -w * 0.12);
    sh.lineTo(len * 0.8, -w * 0.5);
    for (let t = 0; t <= teeth * 2; t++) sh.lineTo(t % 2 ? len : len * 0.92, -w * 0.5 + (w * t) / (teeth * 2));
    sh.lineTo(len * 0.8, w * 0.5);
    sh.lineTo(0, w * 0.12);
    const g = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const base = new THREE.Color(0xf2a020);
    const tip = new THREE.Color(0xffffff);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / len;
      pos.setY(i, curl * len * u * u);
      c.copy(base).lerp(tip, Math.min(1, u * 1.25));
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  // 노란 꽃송이: 톱니 꽃잎 세 겹(바깥은 길고 눕고, 안쪽은 짧고 서고, 겹마다 엇갈려 꽃잎 사이가 보인다) + 오돌토돌한 가운데. 하늘을 보도록 살짝 기울임
  const headGeometry = (far) => {
    const parts = [];
    const rings = far ? [[0.085, 12, 0.2, 0, 0.026]] : [[0.088, 16, 0.12, 0, 0.022], [0.066, 13, 0.42, 0.01, 0.019], [0.042, 9, 0.85, 0.022, 0.016]];
    rings.forEach(([len, n, tilt, y, w], ri) => {
      for (let k = 0; k < n; k++) {
        const a = ((k + ri * 0.5) / n) * Math.PI * 2;
        const l = len * (0.9 + ((k * 7 + ri * 3) % 5) * 0.05); // 꽃잎 길이를 조금씩 달리해 가장자리가 들쭉날쭉
        parts.push(petalGeometry(l, w, far ? 1 : 2, 0.35).translate(0.008, 0, 0).rotateZ(tilt).translate(0, y, 0).rotateY(a));
      }
    });
    parts.push(paint(new THREE.SphereGeometry(0.022, far ? 6 : 8, far ? 3 : 5).scale(1, 0.6, 1).translate(0, far ? 0.012 : 0.026, 0), 0xf5ae30));
    if (!far) for (let k = 0; k < 8; k++) { // 가운데 오돌토돌한 작은 꽃 알갱이
      const a = k * 2.39996;
      const r = 0.006 + (k / 8) * 0.012;
      parts.push(paint(new THREE.SphereGeometry(0.006, 4, 3).translate(Math.cos(a) * r, 0.04 - r * 0.4, Math.sin(a) * r), 0xffc23a));
    }
    return mergeGeometries(parts).rotateX(0.3).translate(0, 0.33, 0);
  };
  // 하얀 솜털 씨앗 공: 가운데 작은 씨 + 사방으로 뻗은 가는 솜털 (반투명한 흰 공처럼 보인다)
  const puffGeometry = (far) => {
    const parts = [paint(new THREE.SphereGeometry(0.02, 6, 4), 0xd8cfa8)];
    const n = far ? 24 : 60;
    for (let k = 0; k < n; k++) {
      const yy = 1 - (2 * (k + 0.5)) / n;
      const rr = Math.sqrt(1 - yy * yy);
      const a = k * 2.39996;
      const dir = new THREE.Vector3(Math.cos(a) * rr, yy, Math.sin(a) * rr);
      parts.push(paint(new THREE.SphereGeometry(0.012, 4, 2).scale(1, 1, 0.5).translate(0, 0, 0).lookAt(dir).translate(dir.x * 0.07, dir.y * 0.07, dir.z * 0.07), 0xffffff));
    }
    return mergeGeometries(parts).translate(0, 0.38, 0);
  };
  const stemGeo = stemGeometry(false);
  const stemMat = windToon(0x5fa83c);
  const headMat = windToon(0xffffff, { vertexColors: true });
  const petalMat = windToon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }); // 납작한 꽃잎은 아래에서 봐도 보이게
  const turn = flowers.map(() => rand() * Math.PI * 2);
  const pose = (i) => m.compose(p.set(flowers[i].x, 0, flowers[i].z), q.setFromEuler(e.set(0, turn[i], 0)), s.setScalar(flowers[i].s * 1.3)); // 민들레도 조금 크게
  const stemAt = instancedCells(group, flowers, (n) => new THREE.InstancedMesh(stemGeo, stemMat, n), (mesh, j, i) => mesh.setMatrixAt(j, pose(i)), { tall: 0, lo: stemGeometry(true) });
  const heads = flowers.map((f, i) => i).filter((i) => !puff(i));
  const puffs = flowers.map((f, i) => i).filter(puff);
  const headAt = instancedCells(group, heads.map((i) => flowers[i]), (n) => new THREE.InstancedMesh(headGeometry(false), petalMat, n), (mesh, j, k) => {
    mesh.setMatrixAt(j, pose(heads[k]));
    mesh.setColorAt(j, yellow[heads[k] % yellow.length]);
  }, { tall: 0, lo: headGeometry(true) });
  const puffAt = instancedCells(group, puffs.map((i) => flowers[i]), (n) => new THREE.InstancedMesh(puffGeometry(false), headMat, n), (mesh, j, k) => {
    mesh.setMatrixAt(j, pose(puffs[k]));
    mesh.setColorAt(j, new THREE.Color(0xffffff));
  }, { tall: 0, lo: puffGeometry(true) });

  // 장미: 낮은 잎 덤불(초록) + 크기가 다른 꽃송이 세 개 (흰색으로 그려 두고 인스턴스 색으로 물들임)
  const roseBush = (seg) => { const parts = []; bushParts(parts, 'rose', 6, 0.075, 0.03, 0.055, seg); return mergeGeometries(parts).scale(1.5, 1.5, 1.5); };
  const roseHeads = (lod) => { const parts = []; for (const [x, y, z, k] of BLOOMS) bloomParts(parts, 'rose', new THREE.Color(0xffffff), x, y, z, k, 0, lod); return mergeGeometries(parts).scale(1.5, 1.5, 1.5); };
  const roseMat = buryToon(0xffffff, { vertexColors: true }); // 눈이 쌓이면 덤불째 묻힌다
  const rTurn = roses.map(() => rand() * Math.PI * 2);
  const rPose = (i) => m.compose(p.set(roses[i].x, 0, roses[i].z), q.setFromEuler(e.set(0, rTurn[i], 0)), s.setScalar(roses[i].s));
  const roseColor = [0, ...WILD_ROSE_COLORS.map((c) => new THREE.Color(FLOWER_COLORS[c].color))];
  const bushMat = buryToon(0xffffff, { vertexColors: true }); // 잎은 인스턴스 색 없이 (꽃송이와 재질을 나눠 둔다)
  const bushGeo = roseBush(), headsGeo = roseHeads(1); // 모든 칸이 함께 쓴다: 칸(111개)마다 새로 만들면 똑같은 모양이 메모리를 60MB 차지했다
  const bushAt = instancedCells(group, roses, (n) => addOutline(new THREE.InstancedMesh(bushGeo, bushMat, n), 0.012, { bury: true }), (mesh, j, i) => mesh.setMatrixAt(j, rPose(i)),
    { tall: 0, lo: [roseBush([6, 4]), roseBush([5, 3])], near: 5, far: 30, cell: 15, eye: true }); // 잎 덤불도 꽃송이와 같은 거리로 성기게 (덤불 540 삼각형이 광장에 80포기)
  const roseAt = instancedCells(group, roses, (n) => addOutline(new THREE.InstancedMesh(headsGeo, roseMat, n), 0.012, { bury: true }), (mesh, j, i) => {
    mesh.setMatrixAt(j, rPose(i));
    mesh.setColorAt(j, roseColor[roses[i].c]);
  }, { tall: 0, lo: [roseHeads(2), roseHeads(3)], near: 5, far: 30, cell: 15, eye: true }); // 손바닥만 한 꽃이라 바로 곁 칸만 곱게, 20m 밖은 봉오리만 (멀리 보이는 장미가 마을 삼각형의 1/7이었다)
  // eye: 거리는 카메라 눈에서 (보통 카메라가 15m 뒤라 곁의 장미도 손톱만 해, 가장 고운 모양이 광장 삼각형의 1/10 이었다. 당겨 보면 곱게). far 30: 내게서 20m 쯤
  // cell 15m: 30m 칸이면 광장 포탈 앞에 설 때 둘레 장미가 통째로 가장 고운 모양이라 외곽선까지 장면 삼각형의 1/3 (32만 개)이었다
  // 꽃 자리 단계 (서버 flowersGone 값): 0 활짝 핀 꽃 · 1 빈 자리(아무것도 없음) · 2 씨앗(흙 둔덕) · 3 풀(잎·줄기만, 조금 작게)
  // WORLD.flowers 번호 → { bloom: [칸 자리, 놓는 자리], leaf: [칸 자리, 놓는 자리], seed: 칸 자리 }
  const spot = [];
  const at = (f) => (spot[all.indexOf(f)] ??= {});
  heads.forEach((i, k) => { at(flowers[i]).bloom = [headAt[k], () => pose(i)]; });
  puffs.forEach((i, k) => { at(flowers[i]).bloom = [puffAt[k], () => pose(i)]; });
  flowers.forEach((f, i) => { at(f).leaf = [stemAt[i], () => pose(i)]; });
  roses.forEach((f, i) => { at(f).bloom = [roseAt[i], () => rPose(i)]; at(f).leaf = [bushAt[i], () => rPose(i)]; });
  // 씨앗: 작은 흙 둔덕에 씨 두 알 (처음엔 자리마다 놓아 둘레 공을 잡고 바로 숨긴다)
  const plain = [...flowers, ...roses];
  const seedGeo = mergeGeometries([
    paint(new THREE.SphereGeometry(0.1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1), 0x8a5a34),
    paint(new THREE.SphereGeometry(0.018, 5, 3).scale(1, 0.6, 1.4).translate(0.02, 0.035, 0.01), 0xe8d49a),
    paint(new THREE.SphereGeometry(0.018, 5, 3).scale(1.4, 0.6, 1).translate(-0.025, 0.03, -0.02), 0xe8d49a),
  ]);
  const sPose = (f) => m.compose(p.set(f.x, 0, f.z), q.identity(), s.setScalar(1));
  const seedAt = instancedCells(group, plain, (n) => new THREE.InstancedMesh(seedGeo, vertexColorToonMany, n), (mesh, j, i) => mesh.setMatrixAt(j, sPose(plain[i])), { tall: 0 });
  plain.forEach((f, i) => { at(f).seed = seedAt[i]; seedAt[i].mesh.setMatrixAt(seedAt[i].j, m.makeScale(0, 0, 0)); });
  const put = (sl, on, k = 1) => {
    if (!sl) return;
    const [{ mesh, j }, place] = sl;
    mesh.setMatrixAt(j, on ? (k === 1 ? place() : place().multiply(new THREE.Matrix4().makeScale(k, k, k))) : m.makeScale(0, 0, 0));
    mesh.instanceMatrix.needsUpdate = true;
  };
  return {
    setStage(i, g) {
      const o = spot[i];
      if (!o) return;
      put(o.bloom, g === 0);
      put(o.leaf, g === 0 || g === 3, g === 3 ? 0.75 : 1);
      if (o.seed) { o.seed.mesh.setMatrixAt(o.seed.j, g === 2 ? sPose(all[i]) : m.makeScale(0, 0, 0)); o.seed.mesh.instanceMatrix.needsUpdate = true; }
    },
  };
}


// 건물 터: 길 쪽 표지판 (이름표). 집 터 30칸: 번호 말뚝 (터 테두리는 그리지 않는다)
// 안이 있는 건물(shared/house.js VISITS)의 표지판은 따로 그려 plotSigns 에 둔다: Lv1 이 되면 치운다 (main.js)
function buildPlots(group, labels, plotLabels, plotSigns, zoneLabels) {
  const parts = [];
  for (const p of PLOTS) {
    const g = plotSign(p);
    const rot = g.ax ? 0 : Math.PI / 2; // 판이 길게 놓이는 방향
    const own = VISITS[p.id] || p.id === 'board' ? [] : parts; // 마을 게시판도: 서면 게시판 앞에서 바로 키운다
    own.push(paint(new THREE.BoxGeometry(0.12, 1.0, 0.12).translate(g.x, 0.5, g.z), 0xa8764a));
    own.push(paint(new THREE.BoxGeometry(1.1, 0.55, 0.08).rotateY(rot).translate(g.x + g.nx * 0.07, 1.0, g.z + g.nz * 0.07), 0xe8c48a));
    if (own !== parts) group.add(plotSigns[p.id] = addOutline(new THREE.Mesh(mergeGeometries(own), vertexColorToon), 0.02));
    const label = makeLabel(p.name, { bg: 'rgba(255,250,240,0.92)', size: 0.9 });
    label.userData.base = new THREE.Vector3(g.x, 1.85, g.z);
    labels.push(label);
    plotLabels[p.id] = label; // 다 지으면 '○○ 터' → 건물 이름으로 바꾼다 (main.js)
    group.add(label);
  }
  // 집 구역: 북서 모서리에 '⛺ N번 집 구역' 표지만 (말뚝은 없앰 2026-12-18 · 구역은 지도의 주황 칸) (마을회관 창구 텐트 키트로 구역 하나에 텐트 하나)
  for (const l of HOUSE_ZONES) {
    const label = makeLabel(`⛺ ${l.id}번 집 구역`, { bg: 'rgba(255,250,240,0.85)', size: 0.55 });
    label.userData.base = new THREE.Vector3(l.x - l.w / 2 + 0.15, 0.7, l.z - l.d / 2 + 0.15); // 북서 모서리 (가운데는 집이 덮는다)
    labels.push(label);
    zoneLabels[l.id] = label; // 집이 들어서면 숨긴다 (main.js setHome)
    group.add(label);
  }
  group.add(addOutline(new THREE.Mesh(mergeGeometries(parts), vertexColorToon), 0.02));
}

// 마을 광장: 둥글게 깐 돌바닥만 (분수·의자·가로등은 나중에 학생들이 짓는다)
function buildPlaza(group) {
  const { x: cx, z: cz } = PLAZA;
  const rand = seeded(42);
  const stone = [];
  const STONES = [0xd8cfc0, 0xcfc4b2, 0xe2dacb, 0xc6baa6];
  // 한가운데 둥근 돌판 (나중에 분수 같은 것을 지을 자리)
  stone.push(paint(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 24).translate(cx, 0.03, cz), 0xc6baa6));
  // 돌바닥: 가운데 돌판 둘레부터 바깥까지 동심원으로 돌을 깐다 (맨 바깥 줄은 진한 테두리)
  for (let r = 1.25; r < PLAZA.r; r += 0.52) {
    const edge = r + 0.52 >= PLAZA.r;
    const n = Math.floor((Math.PI * 2 * r) / 0.58);
    const off = rand() * Math.PI;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2;
      const g = new THREE.BoxGeometry(0.44, 0.05, (Math.PI * 2 * r) / n - 0.08)
        .rotateY(-a)
        .translate(cx + Math.cos(a) * r, 0.025, cz + Math.sin(a) * r);
      stone.push(paint(g, edge ? 0xb3a58e : STONES[Math.floor(rand() * STONES.length)]));
    }
  }
  group.add(new THREE.Mesh(mergeGeometries(stone), vertexColorToon));
}

// 물가 부들 한 포기: 칼처럼 넓적한 잎 몇 장이 벌어지고, 반쯤은 갈색 이삭 대가 솟음 (뿌리 y=0, out 에 도형을 담음)
export function reedClump(rand, x, z, h, out) {
  const n = 4 + Math.floor(rand() * 3);
  for (let k = 0; k < n; k++) {
    const lh = h * (0.5 + rand() * 0.5);
    out.push(paint(new THREE.ConeGeometry(0.065, lh, 3).scale(1, 1, 0.3).translate(0, lh / 2, 0)
      .rotateZ(0.1 + rand() * 0.35).rotateY(rand() * Math.PI * 2)
      .translate(x + (rand() - 0.5) * 0.12, 0, z + (rand() - 0.5) * 0.12), k % 2 ? 0x7da653 : 0x93bd5f));
  }
  if (rand() < 0.5) {
    const sh = h * 1.15;
    out.push(paint(new THREE.CylinderGeometry(0.01, 0.016, sh, 4).translate(x, sh / 2, z), 0x6f9446));
    out.push(paint(new THREE.CapsuleGeometry(0.045, 0.18, 2, 6).translate(x, sh - 0.08, z), 0x8a5a36));
    out.push(paint(new THREE.ConeGeometry(0.008, 0.1, 3).translate(x, sh + 0.09, z), 0x6f9446)); // 이삭 위 가는 끝
  }
}

// 숲속 호수: 물결치는 가장자리를 따른 물 + 연잎 + 물가 갈대 (들판 연못과 같은 모양)
function buildLakes(group) {
  const rand = seeded(91);
  const waterMat = noSnow(toon(0x7fcfe6, { transparent: true, opacity: 0.88 }));
  const pads = [];
  const reeds = [];
  for (const l of LAKES) {
    const shape = new THREE.Shape();
    const N = 48;
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2;
      const r = lakeEdge(l, a) + 0.15;
      // 평면 (x, y) → 땅 (x, -z) 로 눕히므로 y 에 -sin 을 넣어 z 방향이 맞게
      if (k === 0) shape.moveTo(Math.cos(a) * r, -Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, -Math.sin(a) * r);
    }
    const water = new THREE.Mesh(new THREE.ShapeGeometry(shape, 2).rotateX(-Math.PI / 2), waterMat);
    water.position.set(l.x, -0.07, l.z);
    group.add(water);
    const padN = Math.round(l.r * 1.2);
    for (let i = 0; i < padN; i++) {
      const a = rand() * Math.PI * 2;
      const d = (0.3 + rand() * 0.55) * lakeEdge(l, a);
      pads.push(paint(new THREE.CircleGeometry(0.3 + rand() * 0.18, 14, 0.3, Math.PI * 2 - 0.6).rotateX(-Math.PI / 2)
        .translate(l.x + Math.cos(a) * d, -0.05, l.z + Math.sin(a) * d), i % 2 ? 0x6fb555 : 0x82c464));
      if (i % 4 === 0) pads.push(paint(new THREE.SphereGeometry(0.09, 8, 5).scale(1, 0.6, 1).translate(l.x + Math.cos(a) * d, 0.0, l.z + Math.sin(a) * d), 0xffc2d6)); // 연꽃
    }
    const reedN = Math.round(l.r * 4);
    for (let i = 0; i < reedN; i++) {
      const a = rand() * Math.PI * 2;
      if (Math.sin(a * 2 + l.x) > 0.55) continue; // 갈대 없는 물가도 남겨 낚시 자리로
      const d = lakeEdge(l, a) + 0.05 + rand() * 0.5;
      reedClump(rand, l.x + Math.cos(a) * d, l.z + Math.sin(a) * d, 0.6 + rand() * 0.6, reeds);
    }
  }
  group.add(new THREE.Mesh(mergeGeometries(pads.map((g) => g.toNonIndexed())), vertexColorToon));
  group.add(new THREE.Mesh(mergeGeometries(reeds.map((g) => g.toNonIndexed())), reedToon(0xffffff, { vertexColors: true })));
}

// 숲 곳곳의 지형지물 (들판과 같은 모양): 40m 칸마다 한 덩어리로 묶어 화면 밖·지평선 너머 칸은 안 그린다
function buildProps(group) {
  const cells = new Map();
  for (const o of WORLD.props) {
    const key = `${Math.floor(o.x / 40)},${Math.floor(o.z / 40)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(o);
  }
  for (const list of cells.values()) {
    const mesh = addOutline(new THREE.Mesh(mergeGeometries(list.flatMap(propParts)), vertexColorToon), 0.02);
    group.add(cullMesh(mesh, 3));
  }
}

// ── 땅에 떨어진 과일: 나무에서 톡 떨어져 한 번 튀고, 주우면 쏙 작아지며 사라진다 ──
const groundFruitCache = new Map();
function groundFruit(fruit) {
  if (!groundFruitCache.has(fruit)) {
    const make = FRUIT_MODELS[fruit] ?? FRUIT_MODELS.peach;
    const g = mergeGeometries(make().map((p) => p.scale(1.35, 1.35, 1.35)));
    g.computeBoundingBox();
    g.translate(0, -g.boundingBox.min.y, 0); // 땅 위에 놓이게
    groundFruitCache.set(fruit, g);
  }
  return groundFruitCache.get(fruit);
}
// 땅에 떨어진 목재: 통나무(껍질 + 양 끝 자른 면 + 옹이) · 나뭇가지(잔가지와 잎 하나)
function woodParts(w) {
  if (w.shape === 'branch') {
    return [
      tint(new THREE.CylinderGeometry(0.018, 0.026, 0.44, 7).rotateZ(Math.PI / 2), w.bark),
      tint(new THREE.CylinderGeometry(0.009, 0.015, 0.17, 6).translate(0, 0.085, 0).rotateZ(-0.75).translate(0.06, 0, 0), w.bark),
      tint(new THREE.SphereGeometry(0.04, 8, 6).scale(1.7, 0.35, 1).rotateZ(-0.5).translate(0.2, 0.13, 0), 0x7fbf4f),
      tint(new THREE.CylinderGeometry(0.019, 0.019, 0.006, 7).rotateZ(Math.PI / 2).translate(-0.222, 0, 0), w.inner),
    ];
  }
  const R = 0.075;
  const L = 0.36;
  // 자작나무는 하얀 껍질에 짧은 검은 가로 무늬(껍질눈)와 군데군데 거뭇한 얼룩이 있다 (면마다 칠해 무늬 가장자리가 또렷하게).
  // 다른 나무는 세로 결만 살짝
  const birch = w.tree === 'birch';
  const bark = tint(new THREE.CylinderGeometry(R, R * 1.04, L, birch ? 24 : 12, birch ? 18 : 1).rotateZ(Math.PI / 2), w.bark,
    birch ? null : (c, x, y, z) => c.multiplyScalar(0.9 + 0.1 * Math.sin(x * 60 + Math.atan2(z, y) * 5)));
  if (birch) {
    const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const pos = bark.attributes.position;
    const col = bark.attributes.color;
    const base = new THREE.Color(w.bark);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 3) {
      const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
      const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      if (Math.hypot(y, z) < R * 0.5) continue; // 뚜껑 면은 그대로
      const ring = Math.floor((x + L / 2) / (L / 18)); // 길이 방향 18칸
      const seg = Math.floor(((Math.atan2(z, y) + Math.PI) / (Math.PI * 2)) * 24); // 둘레 24칸
      // 가로 무늬: 같은 줄(ring)에서 둘레로 2~4칸 이어진 짧은 띠
      const band = hash(ring, Math.floor(seg / 3)) < 0.28 && hash(ring, seg) < 0.85;
      c.copy(base);
      if (band) c.lerp(new THREE.Color(0x2b2622), 0.88);
      else if (hash(Math.floor(ring / 3), Math.floor(seg / 4) + 50) < 0.12) c.lerp(new THREE.Color(0x8c8478), 0.45); // 거뭇한 얼룩
      else c.multiplyScalar(0.95 + 0.05 * hash(ring + 9, seg + 3));
      for (let k = 0; k < 3; k++) col.setXYZ(i + k, c.r, c.g, c.b);
    }
  }
  return [
    bark,
    tint(new THREE.CylinderGeometry(R * 0.9, R * 0.9, 0.014, 12).rotateZ(Math.PI / 2).translate(L / 2 + 0.004, 0, 0), w.inner,
      (c, x, y, z) => c.multiplyScalar(0.86 + 0.14 * Math.cos(Math.hypot(y, z) * 110))), // 나이테
    tint(new THREE.CylinderGeometry(R * 0.9, R * 0.9, 0.014, 12).rotateZ(Math.PI / 2).translate(-L / 2 - 0.004, 0, 0), w.inner,
      (c, x, y, z) => c.multiplyScalar(0.86 + 0.14 * Math.cos(Math.hypot(y, z) * 110))),
    tint(new THREE.SphereGeometry(0.018, 6, 4).translate(0.05, R * 0.95, 0), w.bark, (c) => c.multiplyScalar(0.8)), // 옹이
  ];
}
// 땅에 떨어진 물건 모양: 과일 또는 목재 (땅 위에 놓이게)
const groundItemCache = new Map();
// ── 화석 모양: 화석마다 따로 (땅 위에 놓이게) ──
const fhash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
// 울퉁불퉁한 돌덩이(화석이 박힌 바탕돌): 꼭짓점을 조금씩 흔들고 바닥은 평평하게. 자리마다 같은 값으로 흔들어 틈이 안 생기게
function fossilRock(sx, sy, sz, color = 0x857766) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 0.82 + 0.3 * fhash(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50));
    pos.setXYZ(i, x * sx * k, Math.max(y * k, -0.35) * sy, z * sz * k);
  }
  g.computeVertexNormals();
  return tint(g, color, (c, x, y, z) => c.multiplyScalar(0.78 + 0.3 * (y / sy) + 0.12 * (fhash(x * 40, y * 40, z * 40) - 0.5)));
}
// 납작하고 모서리가 고르지 않은 돌판 (고사리·물고기 화석이 찍힌 판)
function fossilSlab(color = 0x9d927f) {
  const g = new THREE.CylinderGeometry(0.17, 0.185, 0.045, 11);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const k = 0.84 + 0.22 * fhash(Math.round(Math.atan2(z, x) * 10), 3, 7);
    pos.setXYZ(i, x * k * 1.15, pos.getY(i), z * k * 0.8);
  }
  g.computeVertexNormals();
  return tint(g, color, (c, x, y, z) => c.multiplyScalar((y > 0.02 ? 1 : 0.8) + 0.1 * (fhash(x * 30, 1, z * 30) - 0.5)));
}
// 길을 따라 굵기가 변하는 관 (뿔·상아·발톱·뼈 줄기): r(t, 중심점)은 길이 비율 t(0 시작~1 끝) 자리의 굵기
function taperTube(pts, r, color, shade, seg = 20, rad = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (rad + 1)) / seg;
    curve.getPointAt(t, c);
    v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(r(t, c)).add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return tint(g, color, shade);
}
const ball = (r, x, y, z, sx, sy, sz, color, shade) => tint(new THREE.SphereGeometry(r, 12, 8).scale(sx, sy, sz).translate(x, y, z), color, shade);
const DARK = 0x3b3026; // 뼈의 구멍·눈구멍 (깊어 보이게 아주 짙게)
const aged = (k = 1) => (c, x, y, z) => c.multiplyScalar(k * (0.84 + 0.16 * fhash(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90)))); // 오래된 뼈의 얼룩

const FOSSIL_MODEL = {
  // 가리비 조개: 바탕돌 위에 부채꼴 껍데기, 골(능선)이 경첩에서 퍼져 나간다
  shellfossil(C) {
    const p = [fossilRock(0.16, 0.06, 0.13)];
    const hinge = [0, 0.05, -0.07];
    p.push(tint(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 24, 1, false, -0.95, 1.9).translate(0, 0.052, 0).translate(0, 0, -0.07), C, (c) => c.multiplyScalar(0.85)));
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.17;
      const end = [Math.sin(a) * 0.115, 0.055, -0.07 + Math.cos(a) * 0.115];
      const mid = [Math.sin(a) * 0.06, 0.085 - Math.abs(i) * 0.003, -0.07 + Math.cos(a) * 0.06];
      p.push(taperTube([hinge, mid, end], (t) => 0.004 + 0.009 * t, C, aged(i % 2 ? 0.92 : 1), 8, 6));
    }
    for (const s of [-1, 1]) p.push(tint(new THREE.BoxGeometry(0.035, 0.016, 0.022).translate(s * 0.022, 0.058, -0.075), C, aged(0.9))); // 경첩 귀
    return p;
  },
  // 삼엽충: 머리 방패 + 마디가 많은 몸통(가운데 볼록한 줄) + 꼬리, 머리 양 끝에 뒤로 뻗은 가시
  trilobite(C) {
    const p = [fossilRock(0.17, 0.05, 0.14, 0x8f7d62)];
    p.push(ball(1, 0, 0.052, 0.07, 0.075, 0.03, 0.045, C, aged())); // 머리 방패
    p.push(ball(1, 0, 0.07, 0.075, 0.025, 0.022, 0.035, C, aged(1.08))); // 미간 혹
    for (const s of [-1, 1]) {
      p.push(ball(0.012, s * 0.036, 0.072, 0.075, 1, 0.8, 1.3, DARK)); // 눈
      p.push(taperTube([[s * 0.07, 0.05, 0.06], [s * 0.082, 0.045, 0.0], [s * 0.075, 0.042, -0.06]], (t) => 0.008 * (1 - t) + 0.001, C, aged(0.9), 8, 6));
    }
    p.push(ball(1, 0, 0.045, -0.035, 0.058, 0.02, 0.08, C, aged(0.8))); // 몸통 바탕 (마디 사이가 비지 않게)
    for (let i = 0; i < 9; i++) {
      const z = 0.03 - i * 0.014;
      const w = 0.062 - i * 0.0035;
      p.push(ball(1, 0, 0.05, z, w, 0.016, 0.0095, C, aged(i % 2 ? 0.9 : 1))); // 몸통 마디
    }
    p.push(ball(1, 0, 0.058, -0.03, 0.017, 0.016, 0.07, C, aged(1.08))); // 가운데 볼록한 줄
    p.push(ball(1, 0, 0.05, -0.105, 0.034, 0.016, 0.026, C, aged(0.95))); // 꼬리
    return p;
  },
  // 암모나이트: 점점 굵어지며 두 바퀴 반 감긴 껍데기, 둘레에 촘촘한 골. 바탕돌에 비스듬히 기대 선다
  ammonite(C) {
    const pts = [];
    const R = (th) => 0.011 * Math.exp(0.165 * th);
    const N = 15.5;
    for (let k = 0; k <= 60; k++) { const th = (k / 60) * N; pts.push([R(th) * Math.cos(th), R(th) * Math.sin(th), 0]); }
    const coil = taperTube(pts, (t, c) => 0.5 * Math.hypot(c.x, c.y) + 0.002, C, (c, x, y) => c.multiplyScalar(0.8 + 0.2 * Math.max(0, Math.cos(Math.atan2(y, x) * 16))), 90, 10);
    coil.scale(1, 1, 0.75);
    const end = pts[pts.length - 1];
    const mouth = ball(0.5 * R(N), end[0], end[1], 0, 0.5, 1, 0.75, 0x6e5a42); // 입구
    const g = [coil, mouth, ball(0.012, 0, 0, 0, 1, 1, 1.2, DARK)];
    for (const q of g) q.rotateX(-1.05).translate(0, 0.1, 0.01); // 위에서 내려다봐도 소용돌이가 보이게 뒤로 많이 눕힘
    return [fossilRock(0.17, 0.05, 0.13), ...g];
  },
  // 고사리: 돌판에 짙게 찍힌 잎. 가운데 줄기에서 작은 잎이 양쪽으로 나고 끝으로 갈수록 작아진다
  fernfossil() {
    const INK = 0x4a4134;
    const p = [fossilSlab()];
    const y = 0.0255; // 돌판 윗면(0.0225)에 거의 붙여 찍힌 무늬처럼
    p.push(taperTube([[-0.15, y, 0.015], [0, y, -0.005], [0.15, y, 0.02]], (t) => 0.006 * (1 - t) + 0.0025, INK, null, 12, 5));
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const x = -0.135 + t * 0.27;
      const z = 0.015 - Math.sin(t * Math.PI) * 0.02 + t * 0.005;
      const L = 0.075 * (1 - t * 0.75);
      for (const s of [-1, 1]) { // 잎은 끝(줄기 앞쪽)을 향해 비스듬히, 얇고 납작하게
        p.push(tint(new THREE.SphereGeometry(1, 8, 4).scale(0.0125, 0.0025, L / 2).translate(0, 0, s * L / 2).rotateY(-s * 0.6).translate(x, y, z), INK,
          (c) => c.multiplyScalar(0.95 + 0.1 * t)));
      }
    }
    for (const q of p.slice(1)) q.scale(0.85, 1, 0.85); // 잎이 돌판 밖으로 삐져나오지 않게
    return p;
  },
  // 물고기: 돌판 위 뼈대. 등뼈 + 위아래 갈비뼈 + 머리(눈구멍) + 부채꼴 꼬리
  fishfossil(C) {
    const BONE = 0xe9dcc0;
    const p = [fossilSlab(0x8c7f6b)];
    const y = 0.026;
    p.push(taperTube([[-0.1, y, 0], [0.05, y, 0.005], [0.12, y, 0]], (t) => 0.006 - t * 0.003, BONE, null, 12, 5));
    for (let i = 0; i < 9; i++) {
      const x = -0.08 + i * 0.022;
      const h = 0.05 * Math.sin(((i + 1.5) / 10.5) * Math.PI);
      for (const s of [-1, 1]) p.push(taperTube([[x, y, 0], [x - 0.008, y, s * h * 0.6], [x - 0.02, y, s * h]], () => 0.0028, BONE, null, 6, 4));
    }
    p.push(ball(1, -0.125, y, 0, 0.04, 0.009, 0.034, BONE)); // 머리
    p.push(ball(0.011, -0.13, y + 0.006, 0.008, 1, 0.5, 1, DARK)); // 눈구멍
    for (let i = -3; i <= 3; i++) p.push(taperTube([[0.12, y, 0], [0.17, y, i * 0.014]], (t) => 0.003 - t * 0.0015, BONE, null, 4, 4)); // 꼬리
    return p;
  },
  // 상어 이빨: 반들반들한 짙은 세모 이빨(톱니 가장자리) + 갈색 뿌리. 작은 돌에 기대 눕는다
  sharktooth() {
    const s = new THREE.Shape();
    s.moveTo(-0.065, 0);
    for (let i = 1; i <= 8; i++) { const t = i / 8; s.lineTo(-0.065 * (1 - t) + (i % 2 ? 0.003 : 0), 0.14 * t - t * t * 0.01); } // 톱니
    for (let i = 7; i >= 0; i--) { const t = i / 8; s.lineTo(0.065 * (1 - t) - (i % 2 ? 0.003 : 0), 0.14 * t - t * t * 0.01); }
    s.lineTo(0.07, -0.03);
    s.quadraticCurveTo(0.02, -0.03, 0, -0.012);
    s.quadraticCurveTo(-0.02, -0.03, -0.07, -0.03);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.006, bevelSegments: 2, curveSegments: 4 });
    const tooth = tint(g.translate(0, 0, -0.007), 0x5b5650, (c, x, y) => {
      if (y < 0.004) c.set(0x8a6a48); // 뿌리
      else c.multiplyScalar(0.8 + y * 2.6); // 끝으로 갈수록 밝게 (반들반들한 법랑질)
    });
    tooth.rotateX(-Math.PI / 2 + 0.16).translate(0, 0.03, 0.02);
    return [fossilRock(0.09, 0.04, 0.08), tooth];
  },
  // 호박: 반짝이는 주황 덩어리, 위쪽에 갇힌 작은 벌레(몸통 셋 + 날개)
  amber(C) {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const k = 0.9 + 0.14 * fhash(Math.round(pos.getX(i) * 50), Math.round(pos.getY(i) * 50), Math.round(pos.getZ(i) * 50));
      pos.setXYZ(i, pos.getX(i) * 0.11 * k, Math.max(pos.getY(i), -0.5) * 0.075 * k, pos.getZ(i) * 0.09 * k);
    }
    g.computeVertexNormals();
    const p = [tint(g, C, (c, x, y, z) => c.lerp(new THREE.Color(0xffd77a), Math.max(0, y * 6 - z * 3)).multiplyScalar(0.8 + y * 2))];
    const BUG = 0x5a3414; // 호박 속에 비쳐 보이는 벌레 (너무 까맣지 않게)
    for (const [x, r] of [[-0.024, 0.006], [-0.01, 0.007], [0.012, 0.009]]) p.push(ball(r, x, 0.066, 0.01, 1.5, 0.5, 0.9, BUG)); // 머리·가슴·배
    for (const s of [-1, 1]) p.push(ball(1, 0.012, 0.07, 0.01 + s * 0.012, 0.024, 0.0025, 0.007, 0xe8c58a).rotateY(s * 0.25)); // 날개 (뒤로 비스듬히)
    return p;
  },
  // 랩터 발톱: 낫처럼 휜 뾰족한 발톱 + 발가락뼈 마디. 옆으로 납작하다
  raptorclaw(C) {
    const claw = taperTube([[-0.07, 0.035, 0], [-0.02, 0.1, 0], [0.05, 0.11, 0], [0.1, 0.06, 0], [0.11, 0.025, 0]],
      (t) => 0.03 * Math.pow(1 - t, 0.85) + 0.0015, C, (c, x, y) => c.multiplyScalar(x > 0.06 ? 0.75 : 0.9 + 0.1 * fhash(x * 90, y * 90, 1)), 24, 10);
    claw.scale(1, 1, 0.65);
    return [fossilRock(0.12, 0.045, 0.09),
      claw,
      ball(0.032, -0.075, 0.04, 0, 1, 1, 0.8, C, aged(0.95)), // 관절
      taperTube([[-0.16, 0.04, 0.01], [-0.1, 0.045, 0.005]], () => 0.017, C, aged(0.9), 4, 8), // 발가락뼈
      ball(0.024, -0.165, 0.04, 0.01, 1, 1, 1, C, aged(0.88))];
  },
  // 매머드 상아: 길고 크게 휘어 오르는 상아, 나이테 같은 띠와 금, 뿌리 쪽은 거뭇하다
  mammothtusk(C) {
    const tusk = taperTube([[-0.22, 0.045, 0.02], [-0.05, 0.05, 0.05], [0.1, 0.08, 0.0], [0.19, 0.16, -0.07], [0.2, 0.25, -0.12]],
      (t) => 0.045 * (1 - 0.82 * t), C, (c, x, y, z) => {
        c.multiplyScalar(0.88 + 0.08 * Math.cos(x * 90 + z * 40) + 0.05 * (fhash(Math.round(x * 60), Math.round(y * 60), 2) - 0.5));
        if (x < -0.15) c.multiplyScalar(0.72); // 뿌리 쪽 흙물
      }, 30, 12);
    return [tusk, ball(0.044, -0.22, 0.045, 0.02, 0.4, 1, 1, 0x5a4634), ball(0.03, -0.226, 0.045, 0.02, 0.4, 1, 1, DARK)];
  },
  // 트리케라톱스 뿔: 머리뼈 조각에서 솟은 굵은 뿔, 세로 홈이 있다
  trikehorn(C) {
    const horn = taperTube([[0, 0.02, 0], [0.01, 0.12, 0.01], [0.04, 0.22, 0.03], [0.09, 0.29, 0.05]],
      (t) => 0.055 * Math.pow(1 - t, 0.9) + 0.003, C, (c, x, y, z) => c.multiplyScalar((0.86 + 0.12 * Math.cos(Math.atan2(z, x) * 9)) * (1.08 - y * 0.6)), 20, 14);
    const base = ball(1, -0.02, 0.04, 0, 0.13, 0.055, 0.1, C, aged(0.8)); // 머리뼈 조각
    const g = [horn, base];
    for (const q of g) q.rotateZ(-0.55);
    return [fossilRock(0.15, 0.05, 0.12), ...g];
  },
  // 공룡 알: 흙 둥지에 반쯤 묻힌 알 세 개, 오톨도톨한 껍질과 금
  dinoegg(C) {
    const p = [fossilRock(0.2, 0.065, 0.17, 0x8f7558)];
    const shell = (c, x, y, z) => {
      c.multiplyScalar(0.84 + 0.16 * fhash(Math.round(x * 140), Math.round(y * 140), Math.round(z * 140)));
      if (Math.abs(Math.sin(x * 70 + z * 45) + Math.cos(y * 60)) < 0.08) c.multiplyScalar(0.6); // 금
    };
    for (const [x, z, a, s] of [[-0.06, 0.03, 0.5, 1], [0.065, 0.035, -0.4, 0.95], [0, -0.06, 0.1, 1.05]]) {
      p.push(tint(new THREE.SphereGeometry(0.058 * s, 16, 12).scale(1, 1.38, 1).rotateZ(a).rotateX(0.3).translate(x, 0.07, z), C, shell));
    }
    return p;
  },
  // 티라노 머리뼈: 큰 머리통 + 긴 주둥이 + 아래턱, 눈구멍·옆구멍·콧구멍, 위아래 날카로운 이빨
  trexskull(C) {
    const B = aged();
    const p = [
      ball(1, -0.09, 0.12, 0, 0.1, 0.085, 0.075, C, B), // 머리통
      tint(new THREE.CylinderGeometry(0.04, 0.068, 0.26, 10).rotateZ(-Math.PI / 2).scale(1, 1.15, 1).translate(0.07, 0.1, 0), C, B), // 주둥이
      ball(1, 0.2, 0.1, 0, 0.03, 0.04, 0.038, C, B), // 주둥이 끝
      tint(new THREE.CylinderGeometry(0.024, 0.05, 0.31, 8).rotateZ(-Math.PI / 2 + 0.1).scale(1, 1, 1.25).translate(0.02, 0.035, 0), C, aged(0.88)), // 아래턱
      ball(1, -0.15, 0.06, 0, 0.04, 0.05, 0.06, C, aged(0.9)), // 턱 관절
    ];
    for (const s of [-1, 1]) {
      p.push(ball(0.028, -0.08, 0.155, s * 0.055, 1, 1.15, 0.6, DARK)); // 눈구멍
      p.push(ball(1, 0.02, 0.115, s * 0.052, 0.045, 0.022, 0.012, DARK)); // 옆구멍
      p.push(ball(0.01, 0.19, 0.12, s * 0.028, 1.6, 0.9, 0.7, DARK)); // 콧구멍
      p.push(ball(1, -0.06, 0.18, s * 0.04, 0.06, 0.012, 0.02, C, aged(1.05))); // 눈 위 뼈 턱
      for (let i = 0; i < 6; i++) { // 위 이빨
        const x = -0.03 + i * 0.038;
        p.push(tint(new THREE.ConeGeometry(0.009, 0.042 - i * 0.003, 6).rotateX(Math.PI).translate(x, 0.045, s * (0.042 - i * 0.003)), 0xf1e7cf, (c, X, y) => c.multiplyScalar(0.8 + (y - 0.02) * 4)));
      }
      for (let i = 0; i < 5; i++) { // 아래 이빨
        const x = -0.01 + i * 0.036;
        p.push(tint(new THREE.ConeGeometry(0.007, 0.026, 6).translate(x, 0.06 - i * 0.003, s * (0.036 - i * 0.003)), 0xf1e7cf));
      }
    }
    return p;
  },
};
function fossilParts(fo) {
  const C = fo.color;
  if (FOSSIL_MODEL[fo.id]) return FOSSIL_MODEL[fo.id](C);
  const rock = () => tint(new THREE.IcosahedronGeometry(0.13, 1).scale(1.25, 0.55, 1), 0x9c8466, (c, x, y) => c.multiplyScalar(0.82 + y * 1.6));
  switch (fo.shape) {
    case 'bone': { // 돌 위에 놓인 뼈: 가운데 막대 + 양 끝 혹 두 개씩
      const parts = [rock()];
      parts.push(tint(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8).rotateZ(Math.PI / 2).translate(0, 0.07, 0), C));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(tint(new THREE.SphereGeometry(0.042, 8, 6).translate(sx * 0.135, 0.07, sz * 0.03), C));
      return parts;
    }
    case 'shell': // 소용돌이 껍데기: 납작한 고리 두 겹 + 가운데
      return [rock().scale(1, 0.6, 1),
        tint(new THREE.TorusGeometry(0.08, 0.034, 8, 18).rotateX(-Math.PI / 2).translate(0, 0.075, 0), C, (c, x, y, z) => c.multiplyScalar(0.8 + 0.2 * Math.cos(Math.atan2(z, x) * 7))),
        tint(new THREE.TorusGeometry(0.038, 0.026, 6, 12).rotateX(-Math.PI / 2).translate(0, 0.1, 0), C, (c) => c.multiplyScalar(0.9)),
        tint(new THREE.SphereGeometry(0.022, 6, 4).translate(0, 0.115, 0), C, (c) => c.multiplyScalar(0.75))];
    case 'slab': { // 납작한 돌판에 새겨진 무늬 (잎맥·물고기 뼈)
      const parts = [tint(new THREE.BoxGeometry(0.3, 0.06, 0.22), 0xb5a58a, (c, x, y) => c.multiplyScalar(0.85 + y * 2))];
      parts.push(tint(new THREE.BoxGeometry(0.2, 0.012, 0.016).translate(0, 0.034, 0), C, (c) => c.multiplyScalar(0.7)));
      for (let i = -2; i <= 2; i++) parts.push(tint(new THREE.BoxGeometry(0.012, 0.012, 0.11).rotateY(0.5).translate(i * 0.035, 0.034, 0), C, (c) => c.multiplyScalar(0.7)));
      return parts;
    }
    case 'jar': { // 토기 조각: 입이 남은 반쪽 항아리에 검은 무늬 띠
      const wall = (r0, r1, h, y, c) => tint(new THREE.CylinderGeometry(r1, r0, h, 12, 1, true, 0, 3.7).translate(0, y, 0), c);
      const inner = (r0, r1, h, y) => { const g = new THREE.CylinderGeometry(r1, r0, h, 12, 1, true, 0, 3.7); g.index.array.reverse(); return tint(g.translate(0, y, 0), 0x8a4f30); };
      return [wall(0.07, 0.13, 0.1, 0.05, C), wall(0.13, 0.13, 0.04, 0.12, 0x5a3424), wall(0.13, 0.08, 0.07, 0.175, C), wall(0.08, 0.1, 0.03, 0.225, 0xe0a070),
        inner(0.066, 0.126, 0.1, 0.05), inner(0.126, 0.126, 0.04, 0.12), inner(0.126, 0.076, 0.07, 0.175), tint(new THREE.CylinderGeometry(0.07, 0.07, 0.012, 12).translate(0, 0.006, 0), C)];
    }
    case 'tablet': { // 글씨 새긴 석판 조각: 모서리가 깨진 돌판에 줄줄이 새긴 그림 글자
      const sh = new THREE.Shape([[-0.17, -0.12], [0.15, -0.12], [0.17, 0.03], [0.09, 0.07], [0.06, 0.14], [-0.17, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)));
      const parts = [tint(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2), C, (c, x, y) => c.multiplyScalar(0.84 + y * 3.2))];
      const mark = (g, x, z) => parts.push(tint(g.translate(x, 0.053, z), 0x7a5c34));
      for (const [x, z] of [[-0.12, -0.09], [-0.02, 0.0], [0.09, 0.07]]) mark(new THREE.TorusGeometry(0.02, 0.006, 4, 10).rotateX(Math.PI / 2), x, z); // 해
      for (const [x, z] of [[-0.04, -0.09], [-0.12, 0.0], [0.0, 0.08]]) mark(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 3), x, z); // 산
      for (const [x, z] of [[0.08, -0.01], [-0.11, 0.08], [0.02, -0.08]]) for (const k of [-0.012, 0.012]) mark(new THREE.BoxGeometry(0.045, 0.01, 0.008), x, z + k); // 물결
      return parts;
    }
    case 'mask': { // 황금 가면 조각: 눈 하나와 푸른 줄무늬 두건이 남은 반쪽 얼굴
      const parts = [tint(new THREE.SphereGeometry(0.13, 16, 12, 0, Math.PI * 1.15, 0, Math.PI).scale(0.85, 1.1, 0.5).rotateX(-Math.PI / 2 + 0.25).translate(0, 0.02, 0), C, (c, x, y) => c.multiplyScalar(0.82 + y * 2))];
      for (let k = 0; k < 4; k++) parts.push(tint(new THREE.BoxGeometry(0.05, 0.02, 0.035).translate(0.125 - k * 0.008, 0.03, -0.09 + k * 0.055), k % 2 ? C : 0x2f6fb0)); // 두건 줄무늬
      parts.push(tint(new THREE.SphereGeometry(0.022, 8, 5).scale(1.6, 0.6, 0.9).translate(0.045, 0.086, -0.02), 0xffffff), tint(new THREE.SphereGeometry(0.011, 6, 4).translate(0.045, 0.1, -0.02), 0x24343c));
      parts.push(tint(new THREE.BoxGeometry(0.075, 0.012, 0.014).translate(0.045, 0.092, -0.052), 0x2f6fb0), tint(new THREE.BoxGeometry(0.05, 0.01, 0.014).rotateY(0.15).translate(0.022, 0.083, 0.06), 0xa8752a)); // 눈썹 · 입
      return parts;
    }
    case 'amber': // 주황 덩어리 + 안의 작은 벌레
      return [tint(new THREE.IcosahedronGeometry(0.1, 1).scale(1.2, 0.8, 1), C, (c, x, y) => c.multiplyScalar(0.8 + y * 2.5)),
        tint(new THREE.SphereGeometry(0.025, 6, 4).scale(1.6, 0.6, 1).translate(0, 0.045, 0.02), 0x5a3a1c)];
    default: // 알: 돌 위에 반쯤 박힌 알 (금이 간 무늬)
      return [rock(), tint(new THREE.SphereGeometry(0.1, 14, 10).scale(0.82, 1, 0.82).translate(0, 0.1, 0), C,
        (c, x, y, z) => c.multiplyScalar(Math.abs(Math.sin(Math.atan2(z, x) * 5 + y * 30)) < 0.12 ? 0.75 : 1))];
  }
}
// 사막에서 유물을 파냈을 때 두 손에 드는 토기 조각 (character.js. 무엇이 나왔는지는 판 사람만 알아서 화석 돌처럼 한 가지로)
export const relicGeometry = () => mergeGeometries(fossilParts(RELIC_BY_ID.relic_jar)).translate(0, -0.07, 0).rotateY(-0.35);
// 선물 상자: 리본을 십자로 두르고 위에 나비 리본 (풍선에 매달려 오던 것과 같은 모양)
function giftParts(c = 0xff8fb1, rib = 0xfff1a8, k = 1) {
  const s = 0.11 * k;
  return [
    tint(new THREE.BoxGeometry(s * 2, s * 1.7, s * 2).translate(0, s * 0.85, 0), c, (cc, x, y) => cc.multiplyScalar(0.9 + y * 0.8 / k)),
    tint(new THREE.BoxGeometry(s * 2.18, s * 0.4, s * 2.18).translate(0, s * 1.7, 0), c, (cc) => cc.multiplyScalar(1.05)), // 뚜껑
    tint(new THREE.BoxGeometry(s * 0.42, s * 1.9, s * 2.22).translate(0, s * 0.95, 0), rib),
    tint(new THREE.BoxGeometry(s * 2.22, s * 1.9, s * 0.42).translate(0, s * 0.95, 0), rib),
    tint(new THREE.TorusGeometry(s * 0.35, s * 0.13, 6, 10).scale(1, 0.8, 0.6).rotateZ(0.6).translate(-s * 0.3, s * 2.05, 0), rib),
    tint(new THREE.TorusGeometry(s * 0.35, s * 0.13, 6, 10).scale(1, 0.8, 0.6).rotateZ(-0.6).translate(s * 0.3, s * 2.05, 0), rib),
  ];
}
// ── 몬스터 부산물이 땅에 떨어진 모양 ──
// 부산물마다 이름에 맞는 작은 모형. 한 번 만들어 같은 것끼리 함께 쓰고(groundItemCache), 재질 하나·면 수 적게 만든다
// 가는 막대(가닥)를 dir 쪽으로 뻗게: 원뿔을 눕혀 dir을 보게 한 뒤 from에서 시작
function spike(from, dir, r, h, color, shade, seg = 3) {
  const g = new THREE.ConeGeometry(r, h, seg).rotateX(Math.PI / 2);
  g.lookAt(dir);
  return tint(g.translate(from.x + dir.x * h / 2, from.y + dir.y * h / 2, from.z + dir.z * h / 2), color, shade);
}
// 몽실몽실한 뭉치 (솜털·털뭉치): 가운데 큰 방울 + 둘레·위에 작은 방울을 고르게 붙여 가장자리를 보송하게.
// clusters: [x, z, 크기, 둘레 방울 수, 무늬 씨앗] · whiten: 몸 색을 얼마나 밝게 · flat: 위아래 눌림 · stretch: 옆으로 늘림
function puffParts(C, { whiten = 0.1, flat = 1, stretch = 1, top = 0.15, clusters }) {
  const light = new THREE.Color(C).lerp(new THREE.Color(0xffffff), whiten);
  const p = [];
  const ball = (x, y, z, r, seed, core = false) => p.push(tint((core ? new THREE.IcosahedronGeometry(r, 1) : new THREE.SphereGeometry(r, 6, 4)) // 작은 방울은 면을 적게
    .scale(stretch, flat, 1).translate(x * stretch, y * flat, z), light, (c, X, Y) => {
    c.lerp(new THREE.Color(0xffffff), Math.min(top, Math.max(0, Y - 0.02) * 3)); // 위가 살짝 밝게 (몸 색이 바래지 않게) · top: 가장 밝게 하는 정도
    c.multiplyScalar(0.88 + 0.12 * fhash(seed, Math.round(X * 90), Math.round(Y * 90)));
  }));
  for (const [cx, cz, R, n, seed] of clusters) {
    ball(cx, R * 0.85, cz, R * 0.8, seed, true);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + seed, up = fhash(seed, i, 1);
      const d = R * (0.75 - up * 0.25);
      ball(cx + Math.cos(a) * d, R * (0.55 + up * 0.75), cz + Math.sin(a) * d, R * (0.42 + 0.14 * fhash(i, seed, 2)), seed * 10 + i);
    }
  }
  return p;
}
// 깃털: 납작한 깃 위로 가운데 깃대가 끝 가까이까지 지나가고, 뿌리 쪽엔 보송한 솜깃. shade(c, t, x): t는 뿌리 0 → 끝 1
function featherParts(len, w, color, shade) {
  const vane = new THREE.SphereGeometry(1, 12, 6).scale(w, 0.006, len / 2);
  const pos = vane.attributes.position;
  for (let i = 0; i < pos.count; i++) { // 끝은 가늘고 뿌리 쪽이 넓은 깃 모양, 살짝 휘게
    const t = pos.getZ(i) / len + 0.5;
    pos.setX(i, pos.getX(i) * (1.1 - 0.5 * t ** 2) + Math.sin(t * Math.PI) * w * 0.15);
  }
  vane.computeVertexNormals();
  vane.translate(0, 0.006, 0);
  const soft = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55);
  const p = [
    tint(vane, color, (c, x, y, z) => {
      const t = z / len + 0.5;
      c.multiplyScalar(0.9 + 0.12 * Math.sin(t * 60 + x * 40)); // 깃결
      shade?.(c, t, x);
    }),
    // 깃대: 뿌리(아래로 조금 삐져나온 대롱)에서 끝 가까이까지, 끝으로 갈수록 가늘게
    tint(new THREE.CylinderGeometry(0.0022, 0.005, len * 0.98, 5).rotateX(Math.PI / 2).translate(0, 0.009, -len * 0.08), new THREE.Color(color).lerp(new THREE.Color(0xf6f0e0), 0.7)),
  ];
  for (const [x, z, r] of [[-0.4, 0.8, 1], [0.45, 0.7, 0.9], [0, 0.6, 0.8]]) { // 뿌리 쪽 솜깃: 깃대 둘레의 보송한 덩이
    p.push(tint(new THREE.IcosahedronGeometry(w * 0.45 * r, 0).scale(1, 0.45, 1.3).translate(x * w, 0.01, -len * (0.5 - z * 0.12)), soft));
  }
  return p;
}
// 이미 칠한 색 위에 덧칠 (꼭짓점 자리로): 털 끝만 밝게, 밑만 짙게 같은 것
function reshade(g, fn) {
  const pos = g.attributes.position, col = g.attributes.color, c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    c.fromArray(col.array, i * 3);
    fn(c, pos.getX(i), pos.getY(i), pos.getZ(i));
    c.toArray(col.array, i * 3);
  }
  return g;
}
// 가루가 소복이 솟은 더미 하나 (크레파스 가루·버섯 포자·반딧불 빛가루): 꼭대기가 봉긋하고 옆이 완만하게 퍼지고, 가장자리는 고르지 않게
const moundTop = (d) => Math.max(0, 1 - d * d) ** 1.2; // 한가운데(0)에서 가장자리(1)로 갈 때 더미 높이
function moundGeo(C, x, z, r, h, seed, light = 0.25) {
  const g = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const X = pos.getX(i), Z = pos.getZ(i);
    const a = Math.atan2(Z, X);
    const k = 0.97 + 0.08 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2);
    pos.setXYZ(i, X * r * k + x, h * moundTop(Math.hypot(X, Z)), Z * r * k + z);
  }
  g.computeVertexNormals();
  return tint(g, C, (c, X, Y, Z) => {
    c.lerp(new THREE.Color(0xffffff), 0.1 + (Y / h) * light);
    c.multiplyScalar(0.88 + 0.18 * fhash(Math.round(X * 300), Math.round(Y * 300), Math.round(Z * 300))); // 알갱이 결
  });
}
// 애기곰 부산물 색: 게임 속 애기곰은 시안과 같은 색 보정(aegomLook)으로 밝은 크림빛 갈색이라, 나란히 놓았을 때 같은 빛깔로 보이게 맞춘 색
// (땅에 떨어진 물건 재질은 그늘이 짙고 색 보정이 없어 털(#d99a5b)·손바닥(#f6d9b4) 그대로 칠하면 한 톤 어둡고 붉어 보였다)
const BEAR_FUR_LIT = 0xe2ae62, BEAR_PALM_LIT = 0xfde9ca;
const LOOT_MODEL = {
  // 날개콩 솜털: 작은 솜방울이 여럿 뭉쳐 가장자리가 몽실몽실한 노란 솜뭉치 (날개콩 몸 색) + 곁에 떨어진 솜 부스러기
  loot_fluff(C) {
    return puffParts(C, { whiten: 0.12, clusters: [[0, 0, 0.075, 7, 1], [0.11, 0.06, 0.03, 2, 2], [-0.06, 0.1, 0.022, 1, 3]] });
  },
  // 구구 깃털: 구구 날개 색(#a5acb9)에 가운데 짙은 띠(날개 줄무늬 #3f3a44), 끝은 짙은 회색(날개 끝 #5d6470)
  loot_pigeon(C) {
    const sh = (c, t) => {
      if (t > 0.5 && t < 0.6) c.set(0x3f3a44);
      else if (t > 0.78) c.lerp(new THREE.Color(0x5d6470), Math.min(1, (t - 0.78) * 8));
    };
    return [...featherParts(0.32, 0.042, C, sh), ...featherParts(0.24, 0.034, C, sh).map((g) => g.rotateY(0.7).translate(0.05, 0.014, 0.02))];
  },
  // 짹짹이 깃털: 짹짹이 등 갈색(#9b6a42) 깃, 가운데 짙은 밤색 줄(#3b2618), 가장자리는 옅은 황갈색(#d1ab7c)
  loot_sparrow(C) {
    const sh = (c, t, x) => {
      const half = 0.036 * (1.1 - 0.5 * t ** 2);
      if (Math.abs(x) < 0.012) c.set(0x3b2618);
      else if (Math.abs(x) > half * 0.7) c.lerp(new THREE.Color(0xd1ab7c), 0.8);
    };
    return [...featherParts(0.28, 0.04, C, sh), ...featherParts(0.22, 0.032, C, sh).map((g) => g.rotateY(-0.8).translate(-0.04, 0.014, 0.03))];
  },
  // 까치 깃털: 깍깍이 꽁지깃처럼 뿌리 청록(#1d5560) → 파랑(#2a4a8a) → 보라(#3b2c6e), 끝은 검게(#15171d)
  loot_magpie(C) {
    const stops = [[0, 0x1d5560], [0.4, 0x2a4a8a], [0.82, 0x3b2c6e], [1, 0x15171d]].map(([t, h]) => [t, new THREE.Color(h)]);
    const sh = (c, t) => {
      t = Math.min(1, Math.max(0, t));
      let i = 0;
      while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
      const [t0, c0] = stops[i], [t1, c1] = stops[i + 1];
      const k = (c.r + c.g + c.b) / ((C >> 16 & 255) / 255 + (C >> 8 & 255) / 255 + (C & 255) / 255); // 깃결 밝기 무늬는 남긴다
      c.copy(c0).lerp(c1, (t - t0) / (t1 - t0)).multiplyScalar(k);
    };
    return featherParts(0.3, 0.04, C, sh);
  },
  // 연필심 조각: 몽당연필 심 색(#4a4a52) 가늘고 매끈한 흑연 심. 긴 것 하나는 깎은 끝이 뾰족하고, 나머지는 똑 부러진 토막. 곁에 깎은 나무 부스러기
  loot_lead(C) {
    const gl = (c, x, y) => c.lerp(new THREE.Color(0xc4c8d0), Math.min(0.55, Math.max(0, y - 0.012) * 70)); // 윗면 은빛 광택
    const rod = (L, r, a, x, z, point = false) => {
      const parts = [tint(new THREE.CylinderGeometry(r, r, L, 6).rotateZ(Math.PI / 2).translate(0, r, 0), C, gl)];
      if (point) parts.push(tint(new THREE.ConeGeometry(r, r * 4.5, 6).rotateZ(-Math.PI / 2).translate(L / 2 + r * 2.25, r, 0), C, gl));
      return parts.map((g) => g.rotateY(a).translate(x, 0, z));
    };
    return [
      ...rod(0.17, 0.011, 0.25, -0.01, 0, true),
      ...rod(0.085, 0.011, -0.7, 0.02, 0.07),
      ...rod(0.05, 0.011, 1.3, -0.08, -0.06),
      ...rod(0.03, 0.011, 2.4, 0.09, -0.05),
      ...[[-0.06, 0.08, 0.5, 1], [0.08, -0.08, 2.6, 0.8]].map(([x, z, a, k]) => // 깎은 나무 부스러기: 몽당연필 나무색(#f3d2a2), 바깥 테두리는 노란 칠(#ffd23f)
        tint(new THREE.CylinderGeometry(0.012 * k, 0.045 * k, 0.014 * k, 10, 1, false, 0, Math.PI * 1.6).rotateY(a).translate(x, 0.007 * k, z), 0xf3d2a2, (c, X, Y) => { if (Y < 0.004 * k) c.set(0xffd23f); })),
    ];
  },
  // 볼펜 용수철: 가는 쇠줄이 감긴 작은 나선, 옆으로 누워 한쪽이 살짝 들림 (위가 반짝)
  loot_spring(C) {
    const turns = 6, len = 0.22, r = 0.026;
    const curve = new (class extends THREE.Curve {
      getPoint(t, v = new THREE.Vector3()) {
        const a = t * Math.PI * 2 * turns;
        return v.set(t * len - len / 2, r + 0.006 + Math.sin(a) * r, Math.cos(a) * r);
      }
    })();
    return [tint(new THREE.TubeGeometry(curve, turns * 10, 0.0045, 4).rotateZ(0.12), C, (c, x, y) => c.lerp(new THREE.Color(0xffffff), Math.max(0, y - 0.035) * 14).multiplyScalar(0.7 + y * 5))];
  },
  // 크레파스 가루: 크레파스 몸 없이, 모래처럼 소복이 솟은 가루 더미 + 갈려 나온 알록달록한 부스러기 (한 색 더미만으로는 물웅덩이처럼 보였다)
  loot_crayon(C) {
    const mound = (x, z, r, h, seed) => moundGeo(C, x, z, r, h, seed);
    const bits = [ // [x, z, 방향, 크기, 색 (없으면 이 아이템 색)]
      [0.012, 0.012, 0.4, 0.9, 0xffd23f], [-0.034, 0.028, 1.8, 0.8, 0xf0564a], [0.042, 0.03, 2.7, 0.75], [0.03, -0.034, 1.2, 0.75, 0x58b957], [-0.042, -0.026, 0.7, 0.8],
      [0.09, 0.0, 2.1, 0.75, 0xf0564a], [-0.09, 0.03, 0.2, 0.65, 0xffd23f], [0.075, -0.062, 1.5, 0.65], [-0.02, 0.092, 2.5, 0.7, 0x58b957], [-0.082, -0.05, 1, 0.6, 0xf0564a],
    ].map(([x, z, a, k, c]) => tint(new THREE.BoxGeometry(0.03 * k, 0.012 * k, 0.016 * k).rotateZ(0.35).rotateY(a).translate(x, 0.06 * moundTop(Math.hypot(x, z) / 0.075) + 0.007 * k, z), c ?? C));
    return [mound(0, 0, 0.075, 0.06, 1), mound(0.09, 0.06, 0.03, 0.022, 2), mound(-0.075, 0.07, 0.024, 0.016, 3), ...bits];
  },
  // 지우개 조각: 지우개 몸 없이, 쓰고 남은 지우개 똥이 소복이 모인 작은 더미 (돌돌 말린 것·짧게 뭉친 것, 연필 자국에 군데군데 거뭇)
  loot_eraser(C) {
    const p = [];
    const shade = (i) => (c) => c.lerp(new THREE.Color(0x8a8580), 0.15 + 0.3 * fhash(i, 7, 3));
    const pieces = [ // [x, y, z, 방향, 크기, 말린 것인지]
      [0, 0.024, 0, 0.3, 1.2, 1], [-0.03, 0.02, 0.025, 1.7, 1, 0], [0.032, 0.018, -0.02, 2.6, 1, 0], [0.01, 0.036, 0.012, 1.1, 0.9, 0],
      [-0.035, 0.012, -0.03, 0.8, 1, 1], [0.045, 0.012, 0.035, 2, 0.9, 1], [-0.065, 0.009, 0.0, 2.9, 0.8, 0], [0.07, 0.009, -0.005, 0.5, 0.8, 0],
      [-0.02, 0.009, 0.065, 1.4, 0.7, 1], [0.1, 0.007, 0.06, 2.2, 0.6, 0], [-0.1, 0.007, -0.05, 0.2, 0.6, 1],
    ];
    pieces.forEach(([x, y, z, a, k, curl], i) => {
      const g = curl
        ? new THREE.TorusGeometry(0.012 * k, 0.007 * k, 4, 6, Math.PI * 1.5).rotateX(Math.PI / 2) // 돌돌 말린 것
        : new THREE.CapsuleGeometry(0.0075 * k, 0.028 * k, 2, 5).rotateZ(Math.PI / 2); // 짧게 뭉친 것
      p.push(tint(g.rotateY(a).rotateZ((i % 3 - 1) * 0.25).translate(x, y, z), C, shade(i)));
    });
    return p;
  },
  // 고양이 털뭉치: 날개콩 솜털처럼 작은 털 방울이 몽실몽실 뭉친 덩이. 하악냥 털 색(#cfc8c0), 빗질해 모은 듯 조금 납작하고 옆으로 길쭉,
  // 곁에 작은 털 뭉치 둘
  loot_whisker(C) {
    return puffParts(C, { whiten: 0.08, flat: 0.78, stretch: 1.25, clusters: [[0, 0, 0.07, 9, 4], [0.12, -0.05, 0.026, 2, 5], [-0.1, 0.07, 0.02, 1, 6]] });
  },
  // 애기곰의 털: 애기곰 털 색(#d99a5b) 털 방울이 몽실몽실 뭉친 큰 덩이 + 곁에 작은 뭉치 둘
  loot_bearfur(C) {
    return puffParts(BEAR_FUR_LIT, { whiten: 0, top: 0.03, flat: 0.8, stretch: 1.15, clusters: [[0, 0, 0.08, 10, 7], [0.13, 0.04, 0.03, 2, 8], [-0.11, -0.06, 0.026, 2, 9]] });
  },
  // 애기곰의 발톱: 애기곰 앞발(client/src/monsters/aegom.js)과 같은 꼴. 캐러멜색 털 공 앞발(#d99a5b) 하나가 뒤집혀 놓여
  // 털 없는 연한 살색 손바닥 동그라미(#f6d9b4)가 위를 보고, 발끝에서 밑동은 통통하고 끝은 뭉툭하게 휜 하얀 발톱(#fffaf0) 셋이 나란히 나옴
  loot_bearclaw() {
    const FUR = BEAR_FUR_LIT, PALM = BEAR_PALM_LIT, CLAW = 0xfffaf0;
    const R = 0.06, SY = 0.62; // 앞발 공 반지름 · 눕혀 놓아 위아래로 눌림
    const p = [tint(new THREE.SphereGeometry(R, 18, 12).scale(1, SY, 1.15), FUR)]; // 애기곰 털과 같은 색 그대로 (빛·그늘은 툰 재질이 넣음)
    // 손바닥: 앞발 공보다 살짝 큰 껍질 조각 (위쪽 동그라미, 발끝 반대쪽으로 조금 치우침)
    p.push(tint(new THREE.SphereGeometry(R * 1.015, 24, 6, 0, Math.PI * 2, 0, 0.62).scale(1, SY, 1.15).rotateX(-0.25), PALM));
    // 발톱: 애기곰 발톱과 같은 옆모습 (밑동 통통 · 끝 뭉툭 · 아래로 휨)
    const L = 0.024, CR = 0.0105; // 애기곰 앞발(반지름 0.046)에 발톱(길이 0.016 · 굵기 0.008)인 비율 그대로
    const pts = [];
    for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector2(CR * Math.pow(Math.max(0, 1 - u ** 1.6), 0.8), u * L)); }
    for (const k of [-1, 0, 1]) {
      const g = new THREE.LatheGeometry(pts, 10);
      const cp = g.attributes.position;
      for (let i = 0; i < cp.count; i++) { const u = Math.min(1, Math.max(0, cp.getY(i) / L)); cp.setZ(i, cp.getZ(i) + 0.01 * u * u); } // 끝이 아래로 휨 (눕히면 +z 가 아래)
      g.rotateX(Math.PI / 2).rotateY(k * 0.32).translate(k * R * 0.42, -0.002, R * 1.15 * 0.88 - Math.abs(k) * 0.006); // 발끝(+z)에서 앞으로 부채꼴
      p.push(tint(g, CLAW));
    }
    return p;
  },
  // 철필통 조각: 찢겨 나온 철필통 뚜껑. 철필통처럼 파랗게 칠한 양철(#3d8fe0, 찌그러진 자리 #5f7590), 가운데 크림색 그림 딱지(빨간 줄 + 노란 별),
  // 은빛 경첩(#c9ccd3), 반대쪽은 위로 꺾여 칠이 벗겨진 은빛 쇠가 톱니처럼 찢겼다. 곁에 빠진 나사
  loot_ironcase(C) {
    const DENT = 0x5f7590, BARE = 0xc9ccd3;
    const paint = (c, x, y, z) => {
      if (fhash(Math.round(x * 40), 3, Math.round(z * 40)) > 0.86) c.set(DENT); // 찌그러진 자리
      c.multiplyScalar(0.85 + y * 3);
    };
    const p = [
      tint(new THREE.BoxGeometry(0.22, 0.01, 0.14, 10, 1, 6).translate(0, 0.008, 0), C, paint), // 뚜껑 판
      tint(new THREE.BoxGeometry(0.13, 0.004, 0.075).translate(-0.01, 0.015, 0), 0xfffaf0), // 그림 딱지
      tint(new THREE.BoxGeometry(0.1, 0.002, 0.012).translate(-0.02, 0.018, -0.018), 0xe8443a), // 딱지의 빨간 글자 줄
      tint(new THREE.CylinderGeometry(0.014, 0.014, 0.002, 5).translate(0.035, 0.018, 0.016), 0xffd23f), // 노란 별
      ...[-0.07, 0.07].map((z) => tint(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6).rotateZ(Math.PI / 2).translate(0, 0.01, z), C, (c, x, y) => c.multiplyScalar(0.75 + y * 18))), // 말아 접은 테두리
      tint(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8).rotateX(Math.PI / 2).translate(-0.115, 0.012, 0), BARE, (c, x, y, z) => c.multiplyScalar(Math.abs(z) < 0.02 ? 0.75 : 1)), // 경첩
      tint(new THREE.BoxGeometry(0.01, 0.07, 0.14, 1, 3, 6).rotateZ(-0.35).translate(0.12, 0.035, 0), C, (c, x, y) => { if (y > 0.05) c.set(BARE); c.multiplyScalar(0.9); }), // 위로 꺾인 끝 (찢긴 위쪽은 칠이 벗겨짐)
    ];
    for (let i = 0; i < 5; i++) { // 찢긴 톱니 끝
      const z = -0.056 + i * 0.028;
      p.push(spike(new THREE.Vector3(0.132, 0.066, z), new THREE.Vector3(0.35, 1, (i - 2) * 0.12).normalize(), 0.012, 0.025 + 0.015 * fhash(i, 5, 5), 0xc9ccd3, (c) => c.multiplyScalar(0.9), 4));
    }
    for (const [x, z] of [[-0.09, -0.055], [-0.09, 0.055], [0.085, -0.055], [0.085, 0.055]]) { // 뚜껑 모서리 리벳
      p.push(tint(new THREE.SphereGeometry(0.007, 6, 4).scale(1, 0.6, 1).translate(x, 0.016, z), 0xc9ccd3));
    }
    // 빠진 나사: 납작한 머리 + 십자 홈 + 짧은 몸통
    const screw = [
      tint(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 8).translate(0, 0.006, 0), 0xc9ccd3, (c, x, y) => c.multiplyScalar(0.8 + y * 20)),
      tint(new THREE.BoxGeometry(0.028, 0.003, 0.005).translate(0, 0.013, 0), 0x3e444c),
      tint(new THREE.BoxGeometry(0.005, 0.003, 0.028).translate(0, 0.013, 0), 0x3e444c),
      tint(new THREE.CylinderGeometry(0.007, 0.004, 0.04, 6).rotateZ(Math.PI / 2).translate(0.03, 0.007, 0), 0xc9ccd3),
    ].map((g) => g.rotateY(0.8).translate(-0.06, 0, 0.115));
    return [...p, ...screw].map((g) => g.scale(0.9, 0.9, 0.9));
  },
  // ── 깊은 숲 부산물 ──
  // 다람쥐 꼬리털: 도토리 다람쥐 꼬리 색(#c8743a) 털 방울이 길쭉하게 이어진 꼬리 한 움큼, 끝은 크림빛(#f6e3c4)
  loot_squirrel(C) {
    const tip = new THREE.Color(0xf6e3c4);
    return puffParts(C, { whiten: 0.04, top: 0.08, flat: 0.75, stretch: 1.5, clusters: [[-0.05, 0, 0.065, 8, 11], [0.06, 0.02, 0.055, 6, 12], [0.15, 0.05, 0.04, 4, 13]] })
      .map((g) => reshade(g, (c, x) => { if (x > 0.15) c.lerp(tip, Math.min(0.8, (x - 0.15) * 10)); }));
  },
  // 고슴도치 가시: 밑동은 짙은 밤색(#5a3c2b), 끝은 크림빛(#f3dcc0)으로 뾰족한 가시 여럿이 흩어져 놓임
  loot_quill() {
    const p = [];
    [[0, 0, 0.2, 1], [0.03, 0.04, -0.35, 0.9], [-0.03, -0.04, 0.55, 0.85], [0.05, -0.06, 1.3, 0.7], [-0.06, 0.06, 2.4, 0.75], [0.07, 0.07, -1.2, 0.6]].forEach(([x, z, a, k]) => {
      const L = 0.2 * k, r = 0.007;
      p.push(...[
        tint(new THREE.CylinderGeometry(r, r * 1.1, L * 0.65, 5).rotateZ(Math.PI / 2).translate(-L * 0.175, r, 0), 0x5a3c2b),
        tint(new THREE.ConeGeometry(r, L * 0.35, 5).rotateZ(-Math.PI / 2).translate(L * 0.33, r, 0), 0xf3dcc0),
      ].map((g) => g.rotateY(a).translate(x, 0, z)));
    });
    return p;
  },
  // 버섯 포자 가루: 크림빛 포자(#f1dcbc)가 소복한 더미 + 곁에 떨어진 작은 빨간 갓 조각(#e5544b, 하얀 점)
  loot_spore(C) {
    const p = [moundGeo(0xf1dcbc, 0, 0, 0.075, 0.05, 21, 0.3), moundGeo(0xf1dcbc, 0.08, 0.06, 0.03, 0.018, 22, 0.3)];
    p.push(tint(new THREE.SphereGeometry(0.045, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(-0.085, 0, -0.05), C, (c, x, y) => c.multiplyScalar(0.85 + y * 5)));
    for (const [x, z] of [[-0.085, -0.05], [-0.07, -0.032], [-0.1, -0.035], [-0.075, -0.07]]) p.push(tint(new THREE.SphereGeometry(0.008, 6, 4).scale(1, 0.4, 1).translate(x, 0.027 - Math.hypot(x + 0.085, z + 0.05) * 0.5, z), 0xffffff));
    return p;
  },
  // 이끼 조각: 이끼 나무자 몸의 이끼(#6f9a3a · #8db84a)처럼 납작하고 보송한 초록 덩이 여럿
  loot_moss(C) {
    return puffParts(C, { whiten: 0.05, top: 0.25, flat: 0.5, stretch: 1.3, clusters: [[0, 0, 0.07, 9, 31], [0.09, 0.05, 0.04, 4, 32], [-0.08, 0.05, 0.035, 3, 33], [0.03, -0.08, 0.03, 3, 34]] });
  },
  // 말랑 개구리알: 연둣빛 말랑한 알(#d8f2c0) 여럿이 붙어 있고, 알마다 가운데 까만 점
  loot_frogegg() {
    const p = [];
    [[0, 0, 1], [0.045, 0.01, 0.9], [-0.04, 0.02, 0.95], [0.01, 0.045, 0.85], [0.02, -0.042, 0.9], [-0.03, -0.035, 0.8], [0.075, 0.045, 0.7], [-0.075, -0.01, 0.75]].forEach(([x, z, k], i) => {
      const r = 0.026 * k;
      p.push(tint(new THREE.SphereGeometry(r, 10, 7).scale(1, 0.85, 1).translate(x, r * 0.85, z), 0xd8f2c0, (c, X, Y) => c.lerp(new THREE.Color(0xffffff), Math.max(0, Y - r) * 8)));
      p.push(tint(new THREE.SphereGeometry(r * 0.32, 6, 4).scale(1, 0.4, 1).translate(x + r * 0.15, r * 1.66, z - r * 0.1), 0x23301c));
    });
    return p;
  },
  // 부엉이 깃털: 부엉이 날개 색(#8b6a4a) 깃에 크림빛 가로 띠(#ecdcbc)가 군데군데, 끝은 짙게(#5e4430)
  loot_owl(C) {
    const sh = (c, t) => {
      if (Math.sin(t * 22) > 0.55) c.lerp(new THREE.Color(0xecdcbc), 0.7);
      if (t > 0.85) c.lerp(new THREE.Color(0x5e4430), Math.min(1, (t - 0.85) * 8));
    };
    return [...featherParts(0.34, 0.05, C, sh), ...featherParts(0.26, 0.04, C, sh).map((g) => g.rotateY(0.6).translate(0.05, 0.014, 0.03))];
  },
  // 반딧불 빛가루: 반딧불이 꽁무니 빛(#e8ff7a)처럼 밝은 연두빛 가루 더미, 곁에 작은 더미 둘
  loot_glow(C) {
    return [moundGeo(C, 0, 0, 0.07, 0.05, 41, 0.5), moundGeo(C, 0.08, -0.05, 0.03, 0.02, 42, 0.5), moundGeo(C, -0.07, 0.06, 0.025, 0.015, 43, 0.5)];
  },
  // 사슴벌레 집게: 큰 사슴벌레 집게(#4a2a1a)처럼 안쪽으로 휜 큰 턱 둘, 안쪽에 작은 이빨, 위가 반짝
  loot_pincer(C) {
    const p = [];
    const shine = (c, x, y) => c.lerp(new THREE.Color(0x9a6a48), Math.min(0.5, Math.max(0, y - 0.014) * 40));
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([[0.025, 0.085], [0.085, 0.045], [0.1, -0.02], [0.07, -0.08], [0.018, -0.105]].map(([x, z]) => new THREE.Vector3(s * x, 0.016, z)));
      const jaw = new THREE.TubeGeometry(curve, 16, 0.016, 7);
      const pos = jaw.attributes.position, o = new THREE.Vector3(), v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) { // 밑동은 굵고 끝은 뾰족하게
        const t = Math.floor(i / 8) / 16;
        curve.getPointAt(t, o);
        v.fromBufferAttribute(pos, i).sub(o).multiplyScalar(Math.max(0.03, 1.1 * (1 - t ** 3))).add(o);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      p.push(
        tint(jaw, C, shine),
        tint(new THREE.SphereGeometry(0.0176, 8, 6).translate(s * 0.025, 0.016, 0.085), C, shine), // 뿌리 끝 막음
        tint(new THREE.ConeGeometry(0.011, 0.035, 6).rotateZ(s * Math.PI / 2).translate(s * 0.078, 0.016, 0.005), C, shine), // 안쪽 이빨
      );
    }
    return p;
  },
  // 늑대 털: 숲 늑대 털 색(#8f98a6) 털 방울이 몽실몽실 뭉친 덩이, 곁에 작은 뭉치 둘
  loot_wolf(C) {
    return puffParts(C, { whiten: 0.05, top: 0.12, flat: 0.8, stretch: 1.2, clusters: [[0, 0, 0.075, 9, 51], [0.12, 0.05, 0.03, 2, 52], [-0.1, -0.06, 0.025, 2, 53]] });
  },
  // ── 안개 늪 부산물 ──
  // 소금쟁이 다리: 가늘고 긴 다리 셋, 무릎에서 한 번 꺾이고 발목은 물에 닿던 곳이라 옅은 물빛
  loot_strider(C) {
    const leg = (x, z, a, k) => {
      const pts = [[-0.13, 0.006, 0], [-0.03, 0.05, 0.01], [0.09, 0.012, 0.03], [0.15, 0.006, 0.07]].map((v) => new THREE.Vector3(...v).multiplyScalar(k));
      const p = [];
      for (let i = 0; i < 3; i++) {
        const d = pts[i + 1].clone().sub(pts[i]), L = d.length(), r = (0.009 - i * 0.002) * k;
        const g = new THREE.CylinderGeometry(r * 0.8, r, L, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
        const m = pts[i].clone().add(pts[i + 1]).multiplyScalar(0.5);
        p.push(tint(g.translate(m.x, m.y, m.z), i === 2 ? 0x9cc4d4 : C, (c, X, Y) => c.multiplyScalar(0.9 + Y * 6)));
        if (i < 2) p.push(tint(new THREE.SphereGeometry(r * 1.35, 7, 5).translate(pts[i + 1].x, pts[i + 1].y, pts[i + 1].z), 0x8a6c50)); // 무릎 마디
      }
      return p.map((g) => g.rotateY(a).translate(x, 0, z));
    };
    return [...leg(0, 0, 0.2, 1), ...leg(0.01, 0.06, -0.5, 0.9), ...leg(-0.01, -0.05, 2.7, 0.8)];
  },
  // 우렁이 껍데기: 우렁이 등에 있던 것처럼 층층이 부푼 고둥이 옆으로 누움, 넓은 쪽에 어두운 입구와 크림빛 테두리
  loot_snailshell(C) {
    const pts = [new THREE.Vector2(0.001, 0)];
    let y = 0.004;
    for (const [r, h] of [[0.075, 0.075], [0.056, 0.042], [0.037, 0.03], [0.021, 0.022]]) {
      for (let i = 0; i <= 5; i++) pts.push(new THREE.Vector2(r * (0.72 + 0.28 * Math.sin((i / 5) * Math.PI)), y + (i / 5) * h));
      y += h;
    }
    pts.push(new THREE.Vector2(0.001, y + 0.012));
    const seam = [0.079, 0.121, 0.151];
    const shell = tint(new THREE.LatheGeometry(pts, 18), C, (c, X, Y) => {
      if (seam.some((t) => Math.abs(Y - t) < 0.004)) c.multiplyScalar(0.55); // 층 사이 골
      else c.lerp(new THREE.Color(0xc9c088), 0.12 + 0.18 * (Math.sin(Y * 260) > 0.3 ? 1 : 0)); // 자란 결
    });
    const rim = tint(new THREE.TorusGeometry(0.036, 0.009, 6, 16).scale(1, 1.25, 1).rotateX(Math.PI / 2 - 0.5).translate(0.035, 0.006, 0.04), 0xe9dfb8);
    const hole = tint(new THREE.SphereGeometry(0.036, 12, 6).scale(1, 0.25, 1.25).rotateX(-0.5).translate(0.035, 0.004, 0.04), 0x2e2a18);
    return [shell, rim, hole].map((g) => g.rotateZ(-1.35).rotateX(-0.5).translate(-0.07, 0.07, 0));
  },
  // 끈적 물풀: 물풀이 몸에서 흐른 말랑하고 반들반들한 물빛 풀 덩이에 초록 물풀 줄기가 붙음
  loot_glue(C) {
    const p = [[0, 0, 0.07, 0.6], [0.075, 0.03, 0.04, 0.45], [-0.065, 0.045, 0.034, 0.45], [0.02, -0.075, 0.028, 0.45]].map(([x, z, r, k]) =>
      tint(new THREE.SphereGeometry(r, 14, 9).scale(1, k, 1).translate(x, r * k * 0.8, z), C, (c, X, Y) => c.lerp(new THREE.Color(0xffffff), Math.min(0.75, Math.max(0, Y - r * k) * 22))));
    for (const [x, z, a, L] of [[-0.02, 0.01, 0.5, 0.15], [0.015, 0.02, -0.7, 0.12], [0.0, -0.02, 2.5, 0.13]]) { // 물풀 잎
      const g = new THREE.SphereGeometry(1, 8, 6).scale(L / 2, 0.006, 0.014).translate(L / 2, 0, 0);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + Math.sin((pos.getX(i) / L) * Math.PI) * 0.035);
      g.computeVertexNormals();
      p.push(tint(g.rotateY(a).translate(x, 0.045, z), 0x4f9a3c, (c, X, Y) => c.multiplyScalar(0.85 + Y * 3)));
    }
    return p;
  },
  // 가물치 비늘: 짙은 풀빛 비늘 여러 장이 겹쳐 흩어짐, 뿌리는 어둡고 둥근 끝은 옅게 반짝
  loot_snakescale(C) {
    return [[0, 0, 0.2, 1], [0.06, 0.03, 1.3, 0.9], [-0.055, 0.035, -0.6, 0.95], [0.025, -0.065, 2.6, 0.85], [-0.06, -0.05, 3.9, 0.75], [0.1, -0.03, 0.8, 0.65]].map(([x, z, a, k], n) => {
      const g = new THREE.SphereGeometry(1, 14, 6).scale(0.04 * k, 0.008, 0.05 * k);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const t = pos.getZ(i) / (0.05 * k); pos.setX(i, pos.getX(i) * (t < 0 ? 1 + t * 0.35 : 1)); pos.setY(i, pos.getY(i) + (1 - t * t) * 0.012); }
      g.computeVertexNormals();
      return tint(g, C, (c, X, Y, Z) => {
        const t = Z / (0.05 * k), d = Math.hypot(X / (0.04 * k), t);
        if (d > 0.75 && t > 0) c.lerp(new THREE.Color(0xc6d0a0), 0.7);
        else if (t < -0.35) c.multiplyScalar(0.6);
        else c.lerp(new THREE.Color(0x9fb27a), 0.25);
      }).rotateZ((n % 3 - 1) * 0.12).rotateY(a).translate(x, 0.006 + (n % 3) * 0.006, z);
    });
  },
  // 왜가리 깃털: 길고 날씬한 잿빛 깃, 가운데 흰 줄, 끝은 왜가리 머리깃처럼 까맣게
  loot_heron(C) {
    const sh = (c, t, x) => {
      if (t > 0.72) c.lerp(new THREE.Color(0x23262c), Math.min(1, (t - 0.72) * 7));
      else if (Math.abs(x) < 0.01) c.lerp(new THREE.Color(0xf4f2ea), 0.7);
    };
    return [...featherParts(0.4, 0.034, C, sh), ...featherParts(0.28, 0.028, 0xe9e8e2, sh).map((g) => g.rotateY(0.5).translate(0.05, 0.014, 0.0))];
  },
  // 먹물: 먹물이 반 넘게 찬 작은 유리병(나무 마개), 곁에 흘린 먹 방울
  loot_ink(C) {
    const pts = [[0.001, 0], [0.05, 0], [0.056, 0.01], [0.056, 0.035], [0.056, 0.06], [0.056, 0.066], [0.05, 0.088], [0.024, 0.1], [0.022, 0.118], [0.03, 0.121], [0.03, 0.13], [0.001, 0.13]].map((v) => new THREE.Vector2(...v));
    const p = [
      tint(new THREE.LatheGeometry(pts, 16), 0xd5e8ee, (c, X, Y) => { if (Y > 0.002 && Y < 0.062) c.set(C).lerp(new THREE.Color(0x4a5a80), Y > 0.055 ? 0.35 : 0.08); }),
      tint(new THREE.CylinderGeometry(0.02, 0.018, 0.03, 10).translate(0, 0.143, 0), 0xb98a55),
      tint(new THREE.BoxGeometry(0.01, 0.036, 0.004).rotateY(0.5).translate(0.028, 0.036, 0.05), 0xffffff), // 유리 반짝임
    ];
    for (const [x, z, r] of [[0.085, 0.045, 0.026], [0.115, 0.012, 0.013], [-0.05, 0.08, 0.017]]) p.push(tint(new THREE.SphereGeometry(r, 12, 6).scale(1, 0.25, 0.85).translate(x, r * 0.2, z), C, (c, X, Y) => c.lerp(new THREE.Color(0x6a7aa8), Math.max(0, Y - r * 0.3) * 60)));
    return p;
  },
  // 장어 가죽: 한쪽 끝이 말린 물결 가죽 띠. 찌릿 장어처럼 등에 노란 번개 줄, 옆단은 크림빛 배
  loot_eelskin(C) {
    const g = new THREE.BoxGeometry(0.3, 0.007, 0.1, 40, 1, 14);
    const cream = new THREE.Color(0xe6d6a0), bolt = new THREE.Color(0xffd23f);
    const pos = g.attributes.position;
    const flat = tint(g.clone(), C, (c, X, Y, Z) => { // 무늬는 펴진 채로 칠하고, 모양만 나중에 구부린다
      const zig = Math.abs(((X * 14 + 50) % 1) - 0.5) * 0.05 - 0.0125;
      if (Math.abs(Z) > 0.04) c.copy(cream);
      else if (Math.abs(Z - zig) < 0.008) c.copy(bolt);
      else c.multiplyScalar(0.95 + 0.1 * Math.sin(X * 90));
    });
    for (let i = 0; i < pos.count; i++) {
      const X = pos.getX(i), Y = pos.getY(i), Z = pos.getZ(i) * (1 - 0.35 * Math.max(0, -X / 0.15));
      if (X > 0.06) { const a = (X - 0.06) / 0.026, r = 0.026 - Y; pos.setXYZ(i, 0.06 + Math.sin(a) * r, 0.03 - Math.cos(a) * r, Z); } // 끝이 도르르 말림
      else pos.setXYZ(i, X, Y + 0.004 + 0.012 * (1 - Math.cos((X - 0.06) * 48)) / 2, Z);
    }
    g.computeVertexNormals();
    return [tint(g, C).setAttribute('color', flat.attributes.color)];
  },
  // 거북 등딱지: 바위 거북 등처럼 짙은 바탕에 각진 돌판이 솟은 둥근 딱지, 아래 테두리는 옅고 이끼가 조금
  loot_turtleshell(C) {
    const R = 0.1, H = 0.62;
    const p = [
      tint(new THREE.SphereGeometry(R, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, H, 1), 0x4a4740),
      tint(new THREE.CylinderGeometry(R * 1.08, R * 1.12, 0.014, 18).scale(1.1, 1, 1).translate(0, 0.007, 0), 0xb9b190),
    ];
    const plate = (th, a, r, n) => { // th: 꼭대기에서 내려온 각
      const g = tint(new THREE.CylinderGeometry(r * 0.8, r, 0.014, 6), C, (c, X, Y) => c.multiplyScalar(0.82 + 0.14 * fhash(n, 3, 1) + (Y > 0 ? 0.12 : -0.15)));
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)));
      p.push(g.applyQuaternion(q).translate(Math.sin(th) * Math.cos(a) * R, Math.cos(th) * R, Math.sin(th) * Math.sin(a) * R).scale(1.1, H, 1));
    };
    plate(0, 0, 0.038, 0);
    for (let i = 0; i < 6; i++) plate(0.68, (i * Math.PI) / 3 + 0.52, 0.036, i + 1);
    for (let i = 0; i < 10; i++) plate(1.24, (i * Math.PI) / 5, 0.029, i + 7);
    for (const [x, z, r] of [[-0.055, 0.04, 0.018], [-0.075, 0.02, 0.013], [0.05, -0.05, 0.015]]) p.push(tint(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.6, 1).translate(x, 0.05, z), 0x6f9a3a));
    return p;
  },
  // 테이프 실: 테이프 거미가 뽑은 누런 테이프가 헐겁게 감긴 타래, 한 가닥은 풀려 나옴
  loot_tape(C) {
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const a = i * 0.42, r = 0.058 + 0.014 * Math.sin(i * 0.9);
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0.014 + 0.03 * (0.5 + 0.5 * Math.sin(i * 0.37)), Math.sin(a) * r * 0.85));
    }
    const last = pts[90];
    pts.push(new THREE.Vector3(last.x + 0.05, 0.012, last.z + 0.03), new THREE.Vector3(last.x + 0.1, 0.02, last.z + 0.01), new THREE.Vector3(last.x + 0.14, 0.008, last.z + 0.04));
    return [tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.0075, 4), C, (c, X, Y) => c.lerp(new THREE.Color(0xffffff), Math.min(0.5, Y * 10)).multiplyScalar(0.72 + Math.min(0.28, Y * 7)))];
  },
  // 여우 귀털: 사막여우 귀 하나만 한 모랫빛 털 뭉치, 가운데는 분홍빛 귀속 · 밑동은 크림빛 솜털
  loot_foxear(C) {
    const p = [], pink = new THREE.Color(0xf0a894), cream = new THREE.Color(0xfff2d8);
    const g = new THREE.SphereGeometry(1, 20, 12), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { // 끝(+x)이 뾰족한 귀 모양 접시: 가운데가 오목
      const X = pos.getX(i), Y = pos.getY(i), Z = pos.getZ(i), w = 0.085 * (X > -0.2 ? Math.sqrt(Math.max(0, 1 - ((X + 0.2) / 1.2) ** 1.7)) / Math.sqrt(Math.max(0.05, 1 - X * X)) : 1);
      pos.setXYZ(i, X * 0.14, 0.022 + Y * 0.02 + (Y > 0 ? 0.03 * (Z * Z + 0.2 * X * X) - 0.012 : 0), Z * Math.min(w, 0.1));
    }
    g.computeVertexNormals();
    p.push(tint(g, C, (c, X, Y, Z) => { const e = Math.hypot((X + 0.01) / 0.105, Z / 0.056); if (Y > 0.018 && e < 1) c.lerp(pink, 0.85); else if (X > 0.1) c.multiplyScalar(0.75); }));
    for (let i = 0; i < 6; i++) p.push(spike(new THREE.Vector3(-0.1 + fhash(i, 1, 3) * 0.05, 0.022, (i - 2.5) * 0.02), new THREE.Vector3(1, 0.5 + fhash(i, 2, 3) * 0.6, (i - 2.5) * 0.18).normalize(), 0.021, 0.06 + fhash(i, 4, 3) * 0.03, 0xfff2d8, null, 7)); // 솜털
    for (let i = 0; i < 5; i++) p.push(spike(new THREE.Vector3(-0.11, 0.02, (i - 2) * 0.028), new THREE.Vector3(-1, 0.25 + fhash(i, 5, 3) * 0.4, (i - 2) * 0.28).normalize(), 0.022, 0.045 + fhash(i, 6, 3) * 0.02, C, null, 7)); // 밑동 털
    return p;
  },
  // 전갈 꼬리침: 마디 둘에 이어진 휜 침. 끝은 컴퍼스 바늘처럼 은빛
  loot_sting(C) {
    const p = [];
    for (const [x, y, r] of [[-0.1, 0.034, 0.036], [-0.04, 0.045, 0.041]]) p.push(tint(new THREE.SphereGeometry(r, 16, 10).scale(1.1, 0.95, 1).translate(x, y, 0), C, (c, X, Y) => c.multiplyScalar(0.7 + Y * 6)));
    p.push(tint(new THREE.TorusGeometry(0.027, 0.01, 8, 18).rotateY(Math.PI / 2).translate(-0.07, 0.042, 0), 0x8a4a22));
    p.push(tint(new THREE.CylinderGeometry(0.03, 0.03, 0.026, 18).rotateX(Math.PI / 2).translate(0.018, 0.056, 0), 0xe0574a), tint(new THREE.SphereGeometry(0.033, 16, 10).scale(1, 1, 0.8).translate(0.018, 0.056, 0), 0xcfd5de)); // 이음쇠와 나사
    const curve = new THREE.CatmullRomCurve3([[0.03, 0.062, 0], [0.075, 0.078, 0], [0.12, 0.068, 0], [0.155, 0.03, 0]].map((v) => new THREE.Vector3(...v)));
    const g = new THREE.TubeGeometry(curve, 24, 0.02, 10), pos = g.attributes.position, q = new THREE.Vector3();
    for (let i = 0; i <= 24; i++) { const ctr = curve.getPointAt(i / 24), k = Math.max(0.04, 1 - (i / 24) ** 1.3); for (let j = 0; j <= 10; j++) { const v = i * 11 + j; q.fromBufferAttribute(pos, v).sub(ctr).multiplyScalar(k).add(ctr); pos.setXYZ(v, q.x, q.y, q.z); } }
    g.computeVertexNormals();
    p.push(tint(g, 0xdde2ea, (c, X, Y) => c.multiplyScalar(0.8 + Y * 2.5)));
    return p;
  },
  // 선인장 가시: 색연필 가시 셋이 박힌 초록 선인장 조각
  loot_cactus(C) {
    const p = [tint(new THREE.SphereGeometry(1, 28, 14).scale(0.085, 0.045, 0.062).translate(0, 0.035, 0), C, (c, X, Y, Z) => c.multiplyScalar(0.82 + 0.28 * Math.cos(Math.atan2(Z, X) * 8) * Math.min(1, Math.hypot(X, Z) * 20) * 0.5 + Y * 2.5))];
    const pen = (dir, at, col) => {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
      for (const [g, c] of [[new THREE.CylinderGeometry(0.0135, 0.0135, 0.075, 6).translate(0, 0.037, 0), col], [new THREE.CylinderGeometry(0.005, 0.0135, 0.024, 6).translate(0, 0.087, 0), 0xf3d9a8], [new THREE.ConeGeometry(0.005, 0.013, 6).translate(0, 0.105, 0), col]]) p.push(tint(g.applyQuaternion(q).translate(...at), c));
    };
    pen([-0.75, 0.8, 0.25], [-0.03, 0.055, 0.008], 0xff6b5a);
    pen([0.1, 1, -0.3], [0.004, 0.066, -0.012], 0xffb53a);
    pen([0.85, 0.7, 0.3], [0.036, 0.055, 0.012], 0x4f9df0);
    return p;
  },
  // 땃쥐 물방울: 통통하고 맑은 물방울 하나와 작은 방울 둘, 하얀 반짝임
  loot_droplet(C) {
    const drop = (x, z, k, a) => {
      const pts = [];
      for (let i = 0; i <= 14; i++) { const u = i / 14, r = 0.052 * Math.sin(Math.PI * Math.min(1, u * 1.02) ** 0.62) * (1 - 0.25 * u); pts.push(new THREE.Vector2(Math.max(0.0004, r * k), u * 0.135 * k)); }
      const g = tint(new THREE.LatheGeometry(pts, 20), C, (c, X, Y) => c.lerp(new THREE.Color(0xe2f6ff), Math.min(0.6, (Y / (0.135 * k)) * 0.75)));
      const s = tint(new THREE.SphereGeometry(0.011 * k, 8, 6).scale(0.7, 1.3, 0.5).translate(0.018 * k, 0.062 * k, 0.036 * k), 0xffffff);
      return [g, s].map((q) => q.rotateZ(a).translate(x, 0, z));
    };
    return [...drop(0, 0, 1, 0.06), ...drop(0.078, 0.035, 0.5, -0.2), ...drop(-0.068, 0.045, 0.4, 0.25)];
  },
  // 도마뱀 목도리: 주름 접은 색종이 부채 하나 (여섯 색)
  loot_frill() {
    const P = [0xe0402e, 0xee8412, 0xeebf12, 0x3fa535, 0x2380cc, 0x8a4fcf], N = 24, p = [];
    const at = (i, r) => { const a = Math.PI * (0.06 + 0.88 * i / N); return [Math.cos(a) * r, 0.016 + (i % 2 ? 0.022 : 0) * (r / 0.15), 0.07 - Math.sin(a) * r]; };
    for (let i = 0; i < N; i++) { // 주름 한 면씩: 위·아래 두 겹이라 어느 쪽에서도 보임
      const [a, b, c, d] = [at(i, 0.018), at(i + 1, 0.018), at(i, 0.15), at(i + 1, 0.15)], up = [a, c, b, b, c, d], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([...up, ...[...up].reverse().map(([x, y, z]) => [x, y - 0.007, z])].flat(), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(24).fill(0), 2));
      g.computeVertexNormals();
      p.push(tint(g, P[(i >> 1) % 6], (c1) => c1.multiplyScalar(i % 2 ? 1.12 : 0.88)));
    }
    p.push(tint(new THREE.SphereGeometry(0.026, 14, 10).scale(1, 0.8, 1).translate(0, 0.022, 0.066), 0xdd9550));
    return p;
  },
  // 사포 비늘: 까끌까끌한 네모 비늘 세 장이 포개짐
  loot_sandpaper(C) {
    const plate = (x, y, z, a, k) => tint(new THREE.CylinderGeometry(0.066 * k, 0.074 * k, 0.018, 6, 1).scale(1, 1, 0.82).rotateY(a).translate(x, y, z), C, (c, X, Y, Z) => c.multiplyScalar(0.72 + Y * 8 + 0.16 * fhash(Math.round(X * 900), Math.round(Z * 900), 5)));
    const p = [plate(-0.045, 0.011, 0.015, 0.2, 1), plate(0.05, 0.026, 0.02, 0.7, 0.92), plate(0.005, 0.043, -0.03, 1.2, 0.86)];
    for (let i = 0; i < 26; i++) { const k = i % 3, [x, y, z, r] = [[-0.045, 0.021, 0.015, 0.05], [0.05, 0.036, 0.02, 0.046], [0.005, 0.053, -0.03, 0.043]][k], a = fhash(i, 1, 9) * 6.28, q = Math.sqrt(fhash(i, 2, 9)) * r; p.push(tint(new THREE.IcosahedronGeometry(0.0062, 0).translate(x + Math.cos(a) * q, y, z + Math.sin(a) * q * 0.8), i % 2 ? 0xf0cfa4 : 0x7d4527)); }
    return p;
  },
  // 독수리 깃털: 끝이 짙은 큰 깃 하나와 하얀 솜털
  loot_vulture(C) {
    const pts = [], N = 26, half = (t) => 0.036 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.05) ** 0.75) + 0.003;
    const g = new THREE.SphereGeometry(1, N, 10).rotateZ(Math.PI / 2), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const X = q.getX(i), t = (X + 1) / 2, r = Math.sqrt(Math.max(0.0001, 1 - X * X)); q.setXYZ(i, X * 0.15, 0.022 + 0.05 * (X * X) * 0.6 + q.getY(i) / r * 0.006 * Math.min(1, r * 2), q.getZ(i) / r * half(t) * Math.min(1, r * 2.2)); }
    g.computeVertexNormals();
    pts.push(tint(g, C, (c, X, Y, Z) => c.multiplyScalar(X > 0.05 ? 0.62 : Math.abs(Math.sin(X * 95 + Math.abs(Z) * 60)) > 0.8 ? 0.85 : 1.25)));
    pts.push(tint(new THREE.CylinderGeometry(0.0055, 0.008, 0.36, 8).rotateZ(Math.PI / 2).translate(-0.045, 0.036, 0), 0xf3e3c3));
    for (let i = 0; i < 7; i++) pts.push(tint(new THREE.SphereGeometry(0.021 + 0.006 * fhash(i, 1, 4), 10, 8).translate(-0.135 + 0.018 * (i % 4), 0.03 + 0.01 * (i % 2), (i - 3) * 0.013), 0xfbf5ea));
    return pts;
  },
  // 산양 뿔: 눈금 새긴 반원 각도기 뿔
  loot_goathorn(C) {
    const p = [], N = 30, S = 10, R = 0.088, pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { const k = i / N, a = k * Math.PI * 1.08, q = (j / S) * Math.PI * 2, w = 0.024 - 0.013 * k, r = R + Math.cos(q) * w; pos.push(Math.cos(a) * r, 0.026 + Math.sin(q) * (0.019 - 0.008 * k), 0.045 - Math.sin(a) * r); }
    for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const v = i * (S + 1) + j; idx.push(v, v + S + 1, v + 1, v + 1, v + S + 1, v + S + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); g.setIndex(idx); g.computeVertexNormals();
    p.push(tint(g, C, (c, X, Y) => c.multiplyScalar(0.75 + Y * 7)), tint(new THREE.CylinderGeometry(0.0085, 0.0085, R * 2, 10).rotateZ(Math.PI / 2).translate(0, 0.024, 0.045), C), tint(new THREE.SphereGeometry(0.017, 12, 8).translate(0, 0.026, 0.045), 0xe0a52e), tint(new THREE.SphereGeometry(0.027, 14, 10).scale(1, 0.8, 1).translate(R, 0.026, 0.047), 0xefe2cc));
    for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI, k = a / (Math.PI * 1.08), L = i % 3 ? 0.012 : 0.026, r = R + 0.022 - 0.013 * k - L / 2; p.push(tint(new THREE.BoxGeometry(L, 0.006, 0.0055).rotateY(a).translate(Math.cos(a) * r, 0.026 + 0.0185 - 0.008 * k, 0.045 - Math.sin(a) * r), 0x4a3626)); }
    return p;
  },
  // 돋보기 비늘: 금테 두른 돋보기 하나에 초록 비늘 손잡이
  loot_lens(C) {
    const p = [tint(new THREE.TorusGeometry(0.085, 0.014, 10, 34).rotateX(Math.PI / 2).translate(0, 0.024, -0.04), 0xf0b93a, (c, X, Y) => c.multiplyScalar(0.78 + Y * 9)), tint(new THREE.SphereGeometry(0.078, 26, 10).scale(1, 0.16, 1).translate(0, 0.024, -0.04), C, (c, X, Y, Z) => c.lerp(new THREE.Color(0xffffff), X + Z < -0.05 && X + Z > -0.085 ? 0.85 : 0.18))];
    for (let i = 0; i < 4; i++) p.push(tint(new THREE.SphereGeometry(0.027 - 0.002 * i, 14, 10).scale(1, 0.72, 0.9).translate(0, 0.022, 0.066 + i * 0.03), i % 2 ? 0x2b7468 : 0x3f9d8c));
    return p;
  },
  // 딱정벌레 껍질: 남빛 겉날개 두 장, 금빛 테와 점
  loot_scarab(C) {
    const p = [];
    for (const s of [-1, 1]) {
      const T = (g) => g.rotateY(-s * 0.2).translate(s * 0.05, 0.004, 0.01);
      p.push(tint(T(new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.054, 0.05, 0.105)), C, (c, X, Y) => c.multiplyScalar(0.75 + Y * 14)));
      p.push(tint(T(new THREE.TorusGeometry(1, 0.1, 8, 30).rotateX(Math.PI / 2).scale(0.054, 0.05, 0.105)), 0xf0b93a));
      for (const [z, y, r] of [[-0.035, 0.05, 0.011], [0.02, 0.052, 0.013]]) p.push(tint(T(new THREE.SphereGeometry(r, 10, 8).scale(1, 0.4, 1).translate(0, y, z)), 0xf0b93a));
    }
    p.push(tint(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.066, 0.04, 0.036).translate(0, 0.004, -0.108), 0x4a70b8));
    return p;
  },
  // 석상 조각: 검은 돌 조각 셋, 큰 조각에 금줄과 뾰족한 귀
  loot_statue(C) {
    const rock = (r, x, y, z, sy, k) => { const g = new THREE.IcosahedronGeometry(r, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const X = q.getX(i), Y = q.getY(i), Z = q.getZ(i), n = 0.84 + 0.3 * fhash(Math.round(X * 400) + k, Math.round(Y * 400), Math.round(Z * 400)); q.setXYZ(i, X * n, Math.max(-r * 0.7, Y * n) * sy, Z * n); } g.computeVertexNormals(); return g.translate(x, y, z); };
    return [
      tint(rock(0.075, -0.02, 0.05, 0, 0.95, 1), C, (c, X, Y) => c.lerp(new THREE.Color(0xf0b93a), Y > 0.045 && Y < 0.066 ? 0.95 : 0).multiplyScalar(0.8 + Y * 3.5)),
      tint(new THREE.ConeGeometry(0.03, 0.095, 5).rotateZ(-0.12).translate(-0.012, 0.145, -0.005), C, (c, X, Y) => c.multiplyScalar(0.7 + Y * 3)),
      tint(rock(0.04, 0.095, 0.028, 0.03, 0.9, 5), C, (c, X, Y) => c.multiplyScalar(0.95 + Y * 5)),
      tint(rock(0.027, 0.045, 0.02, 0.09, 0.9, 9), 0x9a9db0),
    ];
  },
  // 두루마리 천: 누운 휴지 통에서 종이가 풀려 물결침
  loot_wrap(C) {
    const strip = new THREE.BoxGeometry(0.13, 0.006, 0.17, 1, 1, 14), q = strip.attributes.position;
    for (let i = 0; i < q.count; i++) { const Z = q.getZ(i); q.setY(i, q.getY(i) + 0.012 + 0.01 * Math.sin((Z + 0.085) * 48)); q.setX(i, q.getX(i) + 0.012 * Math.sin(Z * 22)); }
    strip.computeVertexNormals();
    return [
      tint(new THREE.CylinderGeometry(0.066, 0.066, 0.13, 28).rotateZ(Math.PI / 2).translate(0, 0.066, -0.06), C, (c, X, Y, Z) => c.multiplyScalar(Math.abs(X) > 0.064 && Math.hypot(Y - 0.066, Z + 0.06) > 0.045 ? 0.86 : 0.9 + Y * 0.9)),
      tint(new THREE.CylinderGeometry(0.026, 0.026, 0.134, 18).rotateZ(Math.PI / 2).translate(0, 0.066, -0.06), 0xb98a5c),
      tint(new THREE.CylinderGeometry(0.018, 0.018, 0.137, 16).rotateZ(Math.PI / 2).translate(0, 0.066, -0.06), 0x5a3f2a),
      tint(strip.translate(0, 0, 0.065), C, (c, X, Y) => c.multiplyScalar(0.82 + Y * 9)),
    ];
  },
  // 수정테이프 바퀴 (설산 눈토끼): 하늘색 케이스 안에 하얀 테이프 릴, 풀린 테이프 한 가닥
  loot_tapewheel(C) {
    const up = (g) => g.rotateZ(Math.PI / 2).rotateY(0.5);
    return [
      tint(up(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 28)).translate(0, 0.087, 0), C, (c, X, Y) => c.multiplyScalar(0.8 + Y * 2.2)),
      tint(up(new THREE.CylinderGeometry(0.058, 0.058, 0.056, 24)).translate(0, 0.087, 0), 0xfdfdf8),
      tint(up(new THREE.CylinderGeometry(0.02, 0.02, 0.062, 14)).translate(0, 0.087, 0), 0x3f94c8),
      tint(new THREE.BoxGeometry(0.03, 0.004, 0.13).rotateY(0.5).translate(0.06, 0.004, 0.05), 0xffffff),
    ];
  },
  // 펭귄 실내화 (설산 펭귄): 흰 실내화 한 짝, 앞코에 파란 줄
  loot_slipper(C) {
    return [
      tint(new THREE.SphereGeometry(0.07, 18, 12).scale(0.8, 0.28, 1.45).translate(0, 0.02, 0), 0xdfe6ee), // 밑창
      tint(new THREE.SphereGeometry(0.062, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.85, 0.75, 0.95).translate(0, 0.03, 0.038), 0xffffff, (c, X, Y) => c.multiplyScalar(0.86 + Y * 2)), // 앞코
      tint(new THREE.TorusGeometry(0.052, 0.008, 6, 18, Math.PI).scale(0.85, 0.75, 1).rotateY(Math.PI).translate(0, 0.032, 0.04), C), // 파란 줄
      tint(new THREE.TorusGeometry(0.044, 0.01, 6, 18).rotateX(Math.PI / 2).scale(1, 1, 1.1).translate(0, 0.04, -0.045), 0xffffff), // 발 들어가는 테
    ];
  },
  // 말굽자석 엄니 (설산 바다코끼리): 누운 말굽자석. 한쪽 다리는 빨강, 한쪽은 파랑, 끝은 은색
  loot_magnet(C) {
    const leg = (x, color) => [tint(new THREE.BoxGeometry(0.04, 0.04, 0.1).translate(x, 0.022, 0.03), color), tint(new THREE.BoxGeometry(0.042, 0.042, 0.04).translate(x, 0.022, 0.1), 0xd5dbe2)];
    const bow = (from, color) => tint(new THREE.TorusGeometry(0.055, 0.02, 8, 12, Math.PI / 2).rotateX(Math.PI / 2).rotateY(from).translate(0, 0.022, -0.02), color);
    return [...leg(-0.055, C), ...leg(0.055, 0x3f7fe0), bow(Math.PI / 2, C), bow(0, 0x3f7fe0)];
  },
  // 온천 조약돌 (설산 원숭이): 따뜻한 빛깔의 둥글납작한 돌 둘, 위로 김 한 줄
  loot_hotstone(C) {
    return [
      tint(new THREE.SphereGeometry(0.075, 18, 12).scale(1.15, 0.5, 0.95).translate(-0.015, 0.036, 0), C, (c, X, Y) => c.multiplyScalar(0.8 + Y * 4)),
      tint(new THREE.SphereGeometry(0.045, 14, 10).scale(1.1, 0.55, 1).translate(0.07, 0.024, 0.055), 0xd9b79a),
      tint(new THREE.SphereGeometry(0.02, 8, 6).scale(1, 1.6, 1).translate(-0.02, 0.1, 0), 0xffffff),
      tint(new THREE.SphereGeometry(0.014, 8, 6).scale(1, 1.6, 1).translate(0.005, 0.135, 0.01), 0xffffff),
    ];
  },
  // 두루미 깃 (설산 두루미): 하얀 깃털 하나, 끝이 검다
  // 야크 털 (설산 대걸레 야크): 나무 자루 토막에 묶인 대걸레 가닥 한 줌
  loot_yakhair(C) {
    return [
      tint(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 8).rotateZ(Math.PI / 2).translate(0, 0.03, -0.07), 0x8a6238),
      ...[-0.05, -0.025, 0, 0.025, 0.05].map((x, i) => tint(new THREE.CylinderGeometry(0.012, 0.014, 0.17, 6).rotateX(Math.PI / 2).rotateY(x * 5).translate(x, 0.016, 0.02), i % 2 ? 0xc4bfb4 : C)),
    ];
  },
  // 눈표범 발바닥 털 (설산 형광펜 눈표범): 폭신한 흰 털뭉치에 형광펜 점 둘
  loot_pawfur(C) {
    return [
      tint(new THREE.SphereGeometry(0.075, 14, 10).scale(1.1, 0.6, 1).translate(0, 0.045, 0), 0xf3f1ec, (c, X, Y) => c.multiplyScalar(0.85 + Y * 3)),
      tint(new THREE.SphereGeometry(0.022, 8, 6).scale(1, 0.4, 1).translate(-0.03, 0.088, 0.01), C),
      tint(new THREE.SphereGeometry(0.018, 8, 6).scale(1, 0.4, 1).translate(0.035, 0.084, -0.02), 0xff7ab8),
    ];
  },
  // 접힌 날개 종이 (설산 종이접기 새끼용): 세모로 접힌 흰 종이, 안쪽은 빨간 색종이
  loot_foldwing(C) {
    const tri = (color, rot, y) => tint(new THREE.ConeGeometry(0.1, 0.16, 3).scale(1, 1, 0.08).rotateX(-Math.PI / 2 + 0.25).rotateY(rot).translate(0, y, 0), color);
    return [tri(0xffffff, 0.3, 0.03), tri(C, -0.5, 0.022)];
  },
  // 녹지 않는 눈 (설산 눈덩이 설인): 반짝이는 눈덩이와 작은 얼음 조각
  loot_eversnow(C) {
    return [
      tint(new THREE.SphereGeometry(0.085, 14, 10).translate(0, 0.08, 0), 0xffffff, (c, X, Y) => c.multiplyScalar(0.86 + Y * 0.9)),
      tint(new THREE.OctahedronGeometry(0.03).translate(0.09, 0.03, 0.04), C),
      tint(new THREE.OctahedronGeometry(0.02).translate(-0.08, 0.02, 0.06), C),
    ];
  },
  loot_cranefeather(C) {
    const lay = (g) => g.rotateY(0.5).translate(0, 0.012, 0);
    return [
      tint(lay(new THREE.SphereGeometry(0.1, 16, 8).scale(0.32, 0.06, 1).translate(0, 0, -0.01)), 0xfbfcfd),
      tint(lay(new THREE.SphereGeometry(0.05, 12, 8).scale(0.55, 0.14, 1).translate(0, 0.002, 0.065)), C),
      tint(lay(new THREE.CylinderGeometry(0.005, 0.007, 0.24, 6).rotateX(Math.PI / 2).translate(0, 0.008, -0.03)), 0xe9dcc0),
    ];
  },
  // 분필 토막 (설산 딱따구리): 빨간 분필 하나와 하얀 분필 하나가 엇갈려 누움, 가루 조금
  loot_chalk(C) {
    const stick = (color, x, z, rot, len) => tint(new THREE.CylinderGeometry(0.024, 0.027, len, 14).rotateZ(Math.PI / 2).rotateY(rot).translate(x, 0.027, z), color, (c, X, Y) => c.multiplyScalar(0.82 + Y * 6));
    return [stick(C, -0.01, -0.03, 0.35, 0.17), stick(0xfffdf6, 0.02, 0.045, -0.5, 0.13), tint(new THREE.SphereGeometry(0.03, 8, 5).scale(1.4, 0.18, 1).translate(-0.075, 0.004, 0.06), 0xf3eee4)];
  },
  // 털실 뭉치 (설산 알파카): 감긴 줄이 보이는 둥근 공, 풀린 실 한 가닥
  loot_yarn(C) {
    const band = (rx, ry) => tint(new THREE.TorusGeometry(0.083, 0.008, 6, 26).rotateX(rx).rotateY(ry).translate(0, 0.085, 0), 0xd98a5c);
    const tail = new THREE.TorusGeometry(0.05, 0.007, 6, 16, Math.PI * 1.1).rotateX(Math.PI / 2).translate(0.1, 0.008, 0.04);
    return [tint(new THREE.SphereGeometry(0.082, 22, 16).translate(0, 0.085, 0), C, (c, X, Y) => c.multiplyScalar(0.8 + Y * 2.3)), band(0.5, 0), band(1.25, 0.9), band(1.9, 2.1), tint(tail, 0xd98a5c)];
  },
  // 온도계 눈금 (설산 담비): 비스듬히 누운 유리 온도계, 빨간 알과 빨간 줄
  loot_thermo(C) {
    const lay = (g) => g.rotateZ(Math.PI / 2 - 0.22).rotateY(0.45).translate(0, 0.045, 0);
    return [
      tint(lay(new THREE.CylinderGeometry(0.02, 0.02, 0.17, 14).translate(0, 0.03, 0)), 0xe6f5fb),
      tint(lay(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 10).translate(0, 0, 0)), C),
      tint(lay(new THREE.SphereGeometry(0.038, 16, 12).translate(0, -0.075, 0)), C, (c, X, Y) => c.multiplyScalar(0.85 + Y * 3)),
      tint(lay(new THREE.SphereGeometry(0.02, 12, 8).translate(0, 0.115, 0)), 0xe6f5fb),
    ];
  },
  // 따뜻한 조약돌 (온천 굴 온천지기 원숭이): 김이 오르는 둥글납작한 돌
  loot_warmpebble(C) {
    return [
      tint(new THREE.SphereGeometry(0.1, 14, 10).scale(1.1, 0.55, 0.9).translate(0, 0.055, 0), C, (c, X, Y) => c.multiplyScalar(0.8 + Y * 3.5)),
      ...[-0.04, 0.01, 0.055].map((x, i) => tint(new THREE.SphereGeometry(0.018, 8, 6).scale(1, 1.8, 1).translate(x, 0.16 + 0.03 * (i % 2), 0), 0xffffff)),
    ];
  },
  // 일각 뿔 조각 (설산 압정 일각고래): 나선 무늬 은색 뿔 토막과 압정 머리 같은 빨간 원판
  // 매머드 털뭉치 (설산 눈꽃 매머드): 밤빛 털 뭉치 둘에 종이 눈꽃 하나
  loot_mammothfur(C) {
    const puff = (r, x, z) => tint(new THREE.SphereGeometry(r, 12, 9).scale(1.15, 0.75, 1).translate(x, r * 0.72, z), C, (c, X, Y) => c.multiplyScalar(0.8 + Y * 3));
    const flake = [0, 1, 2].map((i) => tint(new THREE.BoxGeometry(0.1, 0.006, 0.016).rotateY(i * Math.PI / 3).translate(0.03, 0.125, 0.02), 0xffffff));
    return [puff(0.085, 0, 0), puff(0.055, -0.09, 0.05), ...flake];
  },
  loot_tuskshard(C) {
    const lay = (g) => g.rotateZ(Math.PI / 2 - 0.12).rotateY(0.4).translate(0, 0.04, 0);
    return [
      tint(lay(new THREE.ConeGeometry(0.026, 0.2, 10).translate(0, 0.06, 0)), 0xd5dbe2, (c, X, Y) => c.multiplyScalar(0.85 + Y * 3)),
      ...[-0.01, 0.03, 0.07].map((y) => tint(lay(new THREE.TorusGeometry(0.02 - (y + 0.01) * 0.09, 0.004, 5, 12).rotateX(Math.PI / 2 + 0.35).translate(0, y, 0)), 0xa9b4c0)),
      tint(lay(new THREE.CylinderGeometry(0.06, 0.06, 0.022, 18).translate(0, -0.05, 0)), C, (c, X, Y) => c.multiplyScalar(0.85 + Y * 3)),
    ];
  },
  // 고드름 건반 (설산 실로폰 큰사슴): 길이가 다른 건반 셋이 나란히 누움 (빨강 · 노랑 · 파랑)
  loot_chimebar(C) {
    const bar = (color, z, len) => [
      tint(new THREE.CylinderGeometry(0.026, 0.03, len, 6).rotateZ(Math.PI / 2).translate(len / 2 - 0.1, 0.03, z), color, (c, X, Y) => c.multiplyScalar(0.82 + Y * 6)),
      tint(new THREE.ConeGeometry(0.026, 0.04, 6).rotateZ(-Math.PI / 2).translate(len - 0.08, 0.03, z), color),
    ];
    return [...bar(0xe8554d, -0.065, 0.2), ...bar(0xf2d24a, 0, 0.15), ...bar(C, 0.065, 0.11)];
  },
  // 나침반 바늘: 빨강·하양 큰 바늘, 가운데 금빛 축 · 놋쇠 테 조각 위에 비스듬히
  loot_needle(C) {
    const p = [tint(new THREE.TorusGeometry(0.075, 0.011, 8, 26, Math.PI * 1.2).rotateX(Math.PI / 2).translate(0, 0.012, 0), 0xd9a548, (c, X, Y) => c.multiplyScalar(0.8 + Y * 12))];
    for (const [s, col] of [[1, C], [-1, 0xf4f6fa]]) p.push(tint(new THREE.ConeGeometry(0.034, 0.15, 4).scale(1, 1, 0.4).rotateX(s * Math.PI / 2).translate(0, 0, s * 0.075).rotateX(-0.12).rotateY(0.5).translate(0, 0.045, 0), col, (c, X, Y) => c.multiplyScalar(0.82 + Y * 4)));
    p.push(tint(new THREE.SphereGeometry(0.024, 14, 10).scale(1, 0.8, 1).translate(0, 0.05, 0), 0xf4cf6a));
    return p;
  },
  // 줄자 마디: 돌돌 말린 줄자 한 토막 (끝이 풀려 나와 쇠고리가 달림)
  loot_tapelink(C) {
    const p = [], strip = (pts, w) => { // 띠: 옆에서 본 선(x, y)을 z 로 w 만큼 두껍게
      const pos = [], idx = [], n = pts.length, q = (i) => pts[Math.max(0, Math.min(n - 1, i))], T = 0.0045;
      pts.forEach(([x, y], i) => { const [ax, ay] = q(i - 1), [bx, by] = q(i + 1), l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * T, ny = (bx - ax) / l * T; for (const [s, z] of [[1, w], [1, -w], [-1, -w], [-1, w]]) pos.push(x + nx * s, y + ny * s, z); });
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); }
      idx.push(0, 1, 2, 0, 2, 3, (n - 1) * 4, (n - 1) * 4 + 2, (n - 1) * 4 + 1, (n - 1) * 4, (n - 1) * 4 + 3, (n - 1) * 4 + 2);
      const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setIndex(idx);
      const g = g0.toNonIndexed(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 2).fill(0), 2)); g.computeVertexNormals();
      return g;
    };
    const pts = [];
    for (let i = 0; i <= 54; i++) { const a = -Math.PI / 2 - (i / 54) * Math.PI * 4.4, r = 0.086 - 0.056 * (i / 54); pts.unshift([-0.03 + Math.cos(a) * r, 0.092 + Math.sin(a) * r]); }
    for (let i = 1; i <= 10; i++) pts.push([-0.03 + i * 0.0145, 0.006]);
    p.push(tint(strip(pts, 0.042), C));
    for (let i = 1; i <= 6; i++) p.push(tint(new THREE.BoxGeometry(i % 3 ? 0.005 : 0.008, 0.003, i % 3 ? 0.03 : 0.084).translate(-0.03 + i * 0.021, 0.0122, i % 3 ? 0.027 : 0), i % 3 ? 0x4a3626 : 0xd62828));
    p.push(tint(new THREE.BoxGeometry(0.02, 0.02, 0.05).translate(0.122, 0.011, 0), 0xc9d2dc), tint(new THREE.TorusGeometry(0.022, 0.0065, 8, 20).rotateX(Math.PI / 2).translate(0.15, 0.01, 0), 0xc9d2dc));
    p.push(tint(new THREE.SphereGeometry(0.02, 14, 10).scale(1, 1, 1.9).translate(-0.03, 0.092, 0), 0xe5383b));
    return p;
  },
  // 스핑크스 콧조각: 깨져 떨어진 큰 고양이 코 (콧구멍 둘), 옆에 부스러기와 파란 두건 조각
  loot_sphinxnose(C) {
    const sh = new THREE.Shape(); // 거꾸로 된 둥근 세모, 위쪽 한 귀퉁이가 깨짐
    sh.moveTo(0, -0.085); sh.quadraticCurveTo(0.05, -0.07, 0.105, 0.01); sh.quadraticCurveTo(0.125, 0.065, 0.07, 0.07); sh.lineTo(0.03, 0.062); sh.lineTo(0.005, 0.035); sh.lineTo(-0.02, 0.07); sh.lineTo(-0.07, 0.07); sh.quadraticCurveTo(-0.125, 0.065, -0.105, 0.01); sh.quadraticCurveTo(-0.05, -0.07, 0, -0.085);
    const lay = (g, y) => g.rotateX(-1.05).translate(0, y, 0); // 뒤로 기대어 앞이 보이게
    const p = [tint(lay(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.016, bevelThickness: 0.018, bevelSegments: 4, curveSegments: 10 }), 0.085), C, (c, X, Y) => c.multiplyScalar(0.8 + Y * 1.6))];
    for (const s of [-1, 1]) p.push(tint(lay(new THREE.SphereGeometry(1, 14, 10).scale(0.026, 0.012, 0.009).rotateZ(s * 0.5).translate(s * 0.047, 0.012, 0.067), 0.085), 0x7c5a38));
    for (const [x, z, r, c] of [[0.15, 0.03, 0.024, 0xf3dfb8], [-0.15, -0.02, 0.029, C], [0.12, -0.1, 0.02, 0x3f7fb8], [-0.12, 0.09, 0.017, 0xe8b23c]]) p.push(tint(new THREE.IcosahedronGeometry(r, 0).translate(x, r * 0.75, z), c));
    return p;
  },
  // 황금 수염: 끈 고리가 달린 짧은 가짜 수염. 파랑·금 줄무늬, 끝이 살짝 말려 앞으로
  loot_goldbeard(C) {
    const p = [], B = 0x2f6fb0, lean = (g) => g.rotateX(-0.95).translate(0, 0.045, 0.02);
    for (let i = 0; i < 6; i++) { // 위(뒤)로 갈수록 넓은 마디 여섯
      const y = i * 0.036, r = 0.036 + i * 0.0085;
      p.push(tint(lean(new THREE.CylinderGeometry(r + 0.006, r, 0.037, 20).scale(1, 1, 0.72).translate(0, y, 0)), i % 2 ? B : C));
    }
    p.push(tint(lean(new THREE.SphereGeometry(0.036, 16, 12).scale(1, 0.8, 0.8).translate(0, -0.02, 0.008)), C));
    p.push(tint(lean(new THREE.CylinderGeometry(0.094, 0.094, 0.022, 22).scale(1, 1, 0.72).translate(0, 0.21, 0)), 0xd2533f));
    for (const s of [-1, 1]) p.push(tint(lean(new THREE.TorusGeometry(0.052, 0.0085, 8, 22).translate(s * 0.098, 0.255, 0)), 0x8a5a36));
    return p;
  },
  // 시간의 모래: 나무 마개로 막은 둥근 유리병, 속에 금빛 모래
  loot_timesand(C) {
    const V = (l) => l.map(([r, y]) => new THREE.Vector2(r, y));
    return [
      tint(new THREE.LatheGeometry(V([[0.0001, 0.004], [0.05, 0.004], [0.086, 0.03], [0.095, 0.07], [0.09, 0.092], [0.0001, 0.104]]), 28), C, (c, X, Y) => c.multiplyScalar(0.82 + Y * 2.2)),
      tint(new THREE.LatheGeometry(V([[0.092, 0.09], [0.078, 0.125], [0.045, 0.15], [0.036, 0.166], [0.04, 0.176], [0.0001, 0.176]]), 28), 0xd6eef8, (c, X, Y) => c.multiplyScalar(0.85 + (Y - 0.09) * 2)),
      tint(new THREE.CylinderGeometry(0.034, 0.03, 0.04, 16).translate(0, 0.194, 0), 0xa5673c),
      tint(new THREE.TorusGeometry(0.041, 0.008, 8, 22).rotateX(Math.PI / 2).translate(0, 0.163, 0), 0xe5484a),
      ...[[0.12, 0.03, 0.013], [0.1, 0.075, 0.009], [-0.115, 0.05, 0.011]].map(([x, z, r]) => tint(new THREE.IcosahedronGeometry(r, 0).translate(x, r * 0.8, z), 0xffe08a)),
    ];
  },
  // 왕악어 이빨: 휘어진 크림빛 이빨 셋, 뿌리는 누렇게
  loot_crocfang() {
    const fang = (x, z, a, k) => {
      const pts = [];
      for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector2(Math.max(0.0005, 0.026 * k * (1 - u ** 1.5) * (u < 0.15 ? 0.75 + u * 1.7 : 1)), u * 0.15 * k)); }
      const g = new THREE.LatheGeometry(pts, 12);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const u = pos.getY(i) / (0.15 * k); pos.setX(i, pos.getX(i) + 0.035 * k * u * u); }
      g.computeVertexNormals();
      const body = tint(g, 0xfff6e0, (c, X, Y) => { const u = Y / (0.15 * k); if (u < 0.3) c.lerp(new THREE.Color(0xc79a58), 0.75 * (1 - u / 0.3)); });
      const root = tint(new THREE.SphereGeometry(0.02 * k, 10, 6).scale(1, 0.3, 1), 0x8a5a3a);
      return [body, root].map((q) => q.rotateX(Math.PI / 2).translate(0, 0.024 * k, -0.07 * k).rotateY(a).translate(x, 0, z));
    };
    return [...fang(0, 0, 0.3, 1), ...fang(0.075, 0.01, -0.35, 0.8), ...fang(-0.07, 0.02, 1.2, 0.7)];
  },
  // 왕두꺼비 혹: 왕두꺼비 등처럼 울퉁불퉁한 갈색 살덩이에 노란 혹이 봉긋봉긋
  loot_wart(C) {
    const p = [tint(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.15, 0.5, 0.9), C, (c, X, Y) => c.multiplyScalar(0.78 + Y * 5))];
    [[0, 0.046, 0, 0.036, 1], [0.062, 0.034, 0.02, 0.026, 1], [-0.055, 0.035, 0.022, 0.028, 1], [0.02, 0.034, -0.052, 0.024, 1], [-0.045, 0.03, -0.045, 0.018, 0], [0.02, 0.03, 0.06, 0.018, 0], [0.085, 0.018, -0.03, 0.017, 0], [-0.092, 0.014, -0.005, 0.016, 0]].forEach(([x, y, z, r, gold]) =>
      p.push(tint(new THREE.SphereGeometry(r, 10, 7).scale(1, 0.8, 1).translate(x, y, z), gold ? 0xe5a92c : 0xa8854e, (c, X, Y) => c.lerp(new THREE.Color(0xfff0b8), Math.min(0.5, Math.max(0, Y - y) * 22)))));
    return p;
  },
  // 금빛 펜촉: 늪지기 만년필의 뾰족한 금촉. 가운데 숨구멍에서 끝까지 갈라진 금, 끝에 묻은 남색 잉크
  loot_nib(C) {
    const L = 0.26, W = [[0, 0.036], [0.3, 0.04], [0.45, 0.056], [0.62, 0.05], [0.85, 0.02], [1, 0.003]]; // [뿌리 0 → 끝 1, 반너비]
    const half = (t) => { let i = 0; while (i < W.length - 2 && t > W[i + 1][0]) i++; const [a, x] = W[i], [b, y] = W[i + 1]; return x + (y - x) * (t - a) / (b - a); };
    const g = new THREE.BoxGeometry(1, 0.008, L, 12, 1, 24);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const w = half(pos.getZ(i) / L + 0.5), u = pos.getX(i) * 2;
      pos.setX(i, u * w);
      pos.setY(i, pos.getY(i) + 0.006 + (1 - u * u) * w * 0.55); // 지붕처럼 볼록
    }
    g.computeVertexNormals();
    const body = tint(g, C, (c, X, Y, Z) => {
      const t = Z / L + 0.5;
      if (t > 0.92) c.set(0x23306e);
      else if (t < 0.12) c.lerp(new THREE.Color(0xe9ecf0), 0.75);
      else c.lerp(new THREE.Color(0xfff4c0), Math.min(0.6, Math.max(0, Y - 0.02) * 30));
    });
    const slit = [];
    for (let i = 0; i < 18; i++) { const t = 0.48 + i * 0.025; slit.push(tint(new THREE.BoxGeometry(0.004, 0.004, L * 0.027).translate(0, 0.011 + half(t) * 0.55, (t - 0.5) * L), 0x4a3410)); }
    const hole = tint(new THREE.CylinderGeometry(0.011, 0.011, 0.004, 12).translate(0, 0.012 + half(0.46) * 0.55, -0.04 * L), 0x4a3410);
    return [body, ...slit, hole];
  },
  // 물감 덩어리: 물감통 대장이 뿌리던 물감(빨강·노랑·초록·파랑·보라)이 말랑하게 굳은 덩이 여럿, 반들반들
  loot_paint() {
    return [[0, 0, 0.07, 0x4f8de8], [0.08, 0.05, 0.05, 0xff5a5f], [-0.075, 0.05, 0.045, 0xffd23f], [0.06, -0.07, 0.04, 0x3dbb6a], [-0.06, -0.06, 0.04, 0xb06ee0]].map(([x, z, r, col], i) =>
      tint(new THREE.SphereGeometry(r, 12, 8).scale(1, 0.55, 1).translate(x, r * 0.5, z), col, (c, X, Y) => c.lerp(new THREE.Color(0xffffff), Math.min(0.45, Math.max(0, Y - r * 0.6) * 14))));
  },
  // 우두머리 갈기: 늑대 우두머리 갈기 색(#5d6676 · 짙은 #3c424e) 털이 길쭉하고 크게 뭉친 덩이
  loot_mane(C) {
    return puffParts(C, { whiten: 0, top: 0.1, flat: 0.75, stretch: 1.4, clusters: [[0, 0, 0.085, 11, 61], [0.12, 0.03, 0.05, 5, 62], [-0.12, -0.02, 0.045, 4, 63]] })
      .map((g) => reshade(g, (c, x, y) => { if (y < 0.03) c.lerp(new THREE.Color(0x3c424e), 0.5); }));
  },
  // 황금 도토리: 대왕 다람쥐가 아끼던 반짝이는 금빛 도토리 하나가 옆으로 누움 (밤색 깍정이 #6a3a1f · 꼭지)
  loot_goldacorn(C) {
    const body = tint(new THREE.SphereGeometry(0.06, 16, 12).scale(0.9, 0.9, 1.2), C, (c, x, y, z) => c.lerp(new THREE.Color(0xfff3b0), Math.min(0.55, Math.max(0, y) * 9)));
    const cap = tint(new THREE.SphereGeometry(0.064, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.045), 0x6a3a1f,
      (c, x, y, z) => c.multiplyScalar(0.8 + 0.25 * Math.abs(Math.sin(x * 160) * Math.sin(y * 160)))); // 깍정이 비늘 결
    const stem = tint(new THREE.CylinderGeometry(0.008, 0.01, 0.03, 6).rotateX(Math.PI / 2).translate(0, 0, -0.1), 0x5a3420);
    return [body, cap, stem].map((g) => g.translate(0, 0.054, 0));
  },
  // 엄마곰의 털: 엄마곰 털 색(#7a4a2b) 털 방울이 크게 뭉친 덩이 (애기곰 털보다 짙고 큼) + 곁에 작은 뭉치 둘
  loot_momfur(C) {
    return puffParts(C, { whiten: 0.06, top: 0.06, flat: 0.8, stretch: 1.15, clusters: [[0, 0, 0.09, 11, 71], [0.14, 0.04, 0.035, 2, 72], [-0.12, -0.07, 0.03, 2, 73]] });
  },
};
// 부산물이 땅에 놓였을 때 가로·앞뒤 중 긴 쪽 길이 (m): 그 몬스터 몸에서 떨어져 나온 것처럼 몸의 부분 크기에 맞추되,
// 땅에서 눈에 잘 띄고 줍기 쉽게 실제 비율보다 1.5배쯤 크게 (실제 비율로는 너무 작아 보였다)
// 몬스터 크기(가로 × 높이 × 깊이, m)는 게임 속 몸(시안 × SCALE × size)을 재어 둔 값 (2026-12)
const LOOT_LEN = {
  loot_fluff: 0.27, // 날개콩 0.69 × 0.74 × 0.7: 동그란 몸을 덮은 솜털 한 줌
  loot_pigeon: 0.38, // 구구 0.84 × 0.41 × 0.59: 날개깃 (몸길이의 1/3쯤)
  loot_sparrow: 0.18, // 짹짹이 0.32 × 0.17 × 0.27: 작은 참새 깃
  loot_magpie: 0.45, // 깍깍이 0.89 × 0.74 × 0.68: 긴 꽁지깃
  loot_lead: 0.34, // 몽당연필 0.43 × 0.69 × 0.43: 연필 끝에서 부러진 심 토막
  loot_spring: 0.34, // 똑딱이 0.19 × 0.83 × 0.2: 볼펜 몸통(굵기 0.19) 안에 들어가던 용수철
  loot_crayon: 0.26, // 끄레용 0.32 × 0.65 × 0.32: 크레파스 끝이 닳아 생긴 가루 한 줌
  loot_eraser: 0.26, // 반쪽이 0.53 × 0.32 × 0.3: 몸을 문지르다 나온 지우개 똥 한 줌
  loot_whisker: 0.22, // 하악냥 0.56 × 0.67 × 0.51: 빗질하다 모인 털뭉치
  loot_ironcase: 0.9, // 철필통(보스) 너비 약 2.4: 찢겨 나온 뚜껑 한 조각
  loot_bearfur: 0.4, // 애기곰(보스) 키 약 1.4: 털갈이한 털 한 움큼
  loot_bearclaw: 0.26, // 애기곰 앞발 굵기 약 0.15: 발톱 셋 달린 통통한 앞발
  // 깊은 숲 (몸이 들판 몬스터보다 조금 커서 부산물도 조금 크게)
  loot_squirrel: 0.32, loot_quill: 0.26, loot_spore: 0.26, loot_moss: 0.3, loot_frogegg: 0.22, loot_owl: 0.38,
  loot_glow: 0.24, loot_pincer: 0.34, loot_wolf: 0.3, loot_paint: 0.42, loot_mane: 0.5, loot_goldacorn: 0.3, loot_momfur: 0.55,
  // 안개 늪
  loot_strider: 0.34, loot_snailshell: 0.3, loot_glue: 0.28, loot_snakescale: 0.28, loot_heron: 0.42, loot_ink: 0.24,
  loot_eelskin: 0.38, loot_turtleshell: 0.36, loot_tape: 0.3, loot_crocfang: 0.36, loot_wart: 0.38, loot_nib: 0.42,
  // 모래바람 사막
  loot_foxear: 0.34, loot_sting: 0.36, loot_cactus: 0.3, loot_droplet: 0.28, loot_needle: 0.42, loot_tapelink: 0.42, loot_timesand: 0.4, loot_goldbeard: 0.4, loot_sphinxnose: 0.38,
  loot_frill: 0.36, loot_sandpaper: 0.34, loot_vulture: 0.4, loot_goathorn: 0.36, loot_lens: 0.4, loot_scarab: 0.34, loot_statue: 0.36, loot_wrap: 0.36,
  // 눈꽃 설산
  loot_yakhair: 0.38, loot_pawfur: 0.38, loot_foldwing: 0.38, loot_eversnow: 0.38, loot_slipper: 0.38, loot_magnet: 0.38, loot_hotstone: 0.38, loot_cranefeather: 0.4, loot_warmpebble: 0.4, loot_tuskshard: 0.4, loot_mammothfur: 0.4, loot_chimebar: 0.4, loot_tapewheel: 0.36, loot_chalk: 0.36, loot_yarn: 0.36, loot_thermo: 0.36,
};
// 애기곰 보상 상자: 나무 보물 상자 (둥근 뚜껑 · 금빛 띠 · 자물쇠), 난이도가 높을수록 띠·자물쇠 색이 화려함
const DG_BOX_LOOK = [[0x9c6b3c, 0xd8d0c0], [0x9c6b3c, 0xffd35a], [0x7d4a2a, 0xffd35a], [0x5c2f6b, 0xffd35a]];
// 깊은 숲 던전 상자: 이끼 낀 짙은 나무 (도토리 굴은 위에 도토리, 엄마곰의 굴은 위에 꽃 한 송이)
const DG_BOX_FOREST = [0x5e4a2a, 0x4f6a2c, 0x3f5a26, 0x2f4a3a];
function dgBoxParts(diff, kind = 0) {
  const [wood0, band] = DG_BOX_LOOK[diff] ?? DG_BOX_LOOK[0];
  const wood = kind ? DG_BOX_FOREST[diff] ?? DG_BOX_FOREST[0] : wood0;
  const W = 0.24, H = 0.16, D = 0.17;
  const p = [
    tint(new THREE.BoxGeometry(W * 2, H, D * 2).translate(0, H / 2, 0), wood, (c, x, y) => c.multiplyScalar(0.8 + y * 2)),
    tint(new THREE.CylinderGeometry(D, D, W * 2, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, H, 0), wood, (c) => c.multiplyScalar(1.08)), // 둥근 뚜껑
  ];
  for (const x of [-W * 0.62, W * 0.62]) { // 금빛 띠 둘 (몸통 + 뚜껑을 감쌈)
    p.push(tint(new THREE.BoxGeometry(0.05, H + 0.004, D * 2 + 0.012).translate(x, H / 2, 0), band));
    p.push(tint(new THREE.CylinderGeometry(D + 0.008, D + 0.008, 0.05, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, H, 0), band));
  }
  p.push(tint(new THREE.BoxGeometry(0.07, 0.08, 0.03).translate(0, H, D + 0.012), band)); // 자물쇠
  p.push(tint(new THREE.SphereGeometry(0.014, 6, 4).translate(0, H - 0.012, D + 0.03), 0x3a2418));
  if (kind === 1) { // 도토리 하나
    p.push(tint(new THREE.SphereGeometry(0.04, 10, 8).scale(1, 1.2, 1).translate(0, H + D + 0.03, 0), 0xc8843a));
    p.push(tint(new THREE.SphereGeometry(0.043, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0, H + D + 0.05, 0), 0x6a3a1f));
  } else if (kind === 2) { // 꽃 한 송이 (엄마곰 머리의 꽃)
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; p.push(tint(new THREE.SphereGeometry(0.025, 6, 4).scale(1, 0.4, 1).translate(Math.cos(a) * 0.03, H + D + 0.005, Math.sin(a) * 0.03), 0xff9ab0)); }
    p.push(tint(new THREE.SphereGeometry(0.018, 6, 4).translate(0, H + D + 0.012, 0), 0xffd35a));
  }
  return p;
}
// 모양을 모르는 물건 (새 물건을 넣고 모형을 빠뜨렸을 때만): 작은 보따리
const bundleParts = () => [
  tint(new THREE.SphereGeometry(0.13, 12, 9).scale(1, 0.8, 1).translate(0, 0.1, 0), 0xd8b98a),
  tint(new THREE.ConeGeometry(0.06, 0.09, 8).translate(0, 0.22, 0), 0xc9a26b), // 묶은 매듭
];
// 버린 꽃 한 송이: 줄기째 누워 있고 꽃은 하늘을 본다
function cutFlowerParts(fl) {
  const parts = [
    tint(new THREE.CylinderGeometry(0.011, 0.014, 0.36, 6).rotateZ(Math.PI / 2).translate(-0.1, 0.02, 0), 0x5fa83c),
    ...[[-0.14, 0.5], [-0.05, -0.6]].map(([x, a]) => tint(new THREE.SphereGeometry(0.07, 8, 5).scale(1.3, 0.2, 0.5).translate(0.07, 0, 0).rotateY(a + Math.PI / 2 * Math.sign(a)).translate(x, 0.025, 0), 0x6cb84a)),
  ];
  const head = [];
  if (fl.species === 'dandelion') { // 가는 꽃잎 세 겹
    for (const [n, len, tilt, y] of [[16, 0.1, 0.1, 0], [13, 0.075, 0.45, 0.012], [9, 0.05, 0.9, 0.024]]) for (let k = 0; k < n; k++) {
      head.push(tint(new THREE.SphereGeometry(0.5, 5, 4).scale(len, 0.012, 0.02).translate(len / 2, 0, 0).rotateZ(tilt).rotateY(((k + y * 40) / n) * Math.PI * 2).translate(0, y, 0), fl.color,
        (c, x, Y, z) => c.lerp(new THREE.Color(0xf2a020), Math.max(0, 0.6 - Math.hypot(x, z) * 8))));
    }
    head.push(tint(new THREE.SphereGeometry(0.022, 8, 5).translate(0, 0.03, 0), 0xf5ae30));
  } else {
    bloomParts(head, fl.species, new THREE.Color(fl.color), 0, 0, 0, { tulip: 2.4, cosmos: 2.6, pansy: 2.5 }[fl.species] ?? 2.5);
    const lay = { tulip: (g) => g.rotateZ(-1.35), cosmos: (g) => g.rotateX(-0.6), pansy: (g) => g.rotateX(-0.8) }[fl.species];
    if (lay) head.forEach(lay);
  }
  const low = Math.min(...head.map((g) => { g.computeBoundingBox(); return g.boundingBox.min.y; }));
  return [...parts, ...head.map((g) => g.translate(0.1, 0.005 - low, 0))];
}
// 꽃씨 봉투: 앞면(하늘을 봄)에 그 꽃이 그려진 종이 봉투 + 흘러나온 씨 몇 알
function seedPacketParts(sd) {
  const face = [];
  bloomParts(face, sd.species, new THREE.Color(sd.color), 0, 0, 0, { tulip: 1.25, cosmos: 1.3, pansy: 1.25 }[sd.species] ?? 1.3);
  const up = { tulip: (g) => g.rotateX(-Math.PI / 2).translate(0, 0, 0.06), cosmos: (g) => g.rotateX(-0.8), pansy: (g) => g.rotateX(-1) }[sd.species];
  if (up) face.forEach(up);
  const low = Math.min(...face.map((g) => { g.computeBoundingBox(); return g.boundingBox.min.y; }));
  return [
    tint(new THREE.BoxGeometry(0.26, 0.04, 0.34).translate(0, 0.02, 0), 0xf8efd8),
    tint(new THREE.BoxGeometry(0.266, 0.046, 0.06).translate(0, 0.02, -0.15), 0xc99a5c), // 접은 윗단
    tint(new THREE.CylinderGeometry(0.1, 0.1, 0.006, 20).translate(0, 0.042, 0.03), 0x9ccf7a), // 꽃 뒤 초록 동그라미 (하얀 꽃도 보이게)
    ...face.map((g) => g.scale(1, 0.6, 1).translate(0, 0.044 - low * 0.6, 0.03)),
    ...[[0.17, 0.02, 0.4], [0.2, -0.07, 1.6], [0.16, -0.14, 2.6]].map(([x, z, a]) => tint(new THREE.SphereGeometry(0.018, 7, 5).scale(1.5, 0.7, 0.9).rotateY(a).translate(x, 0.012, z), 0x8a6238)),
  ];
}
// 삽으로 캐낸 모종 ('심은것@단계'): 뿌리를 싼 자루째 비스듬히
function dugPlantParts(item, g) {
  const plant = plantGeometry(item, g, 0, 3, true).clone();
  if (!SEED_BY_ID[item]) plant.scale(0.55, 0.55, 0.55);
  return [
    tint(new THREE.SphereGeometry(0.13, 12, 9).scale(1, 0.85, 1).translate(0, 0.1, 0), 0xc9a878, (c, x, y, z) => c.multiplyScalar(0.92 + 0.08 * Math.sin(Math.atan2(z, x) * 9))),
    tint(new THREE.TorusGeometry(0.075, 0.012, 5, 14).rotateX(Math.PI / 2).translate(0, 0.19, 0), 0x8a5a34), // 묶은 끈
    tint(new THREE.CylinderGeometry(0.08, 0.07, 0.03, 12).translate(0, 0.205, 0), 0x6b4a30), // 흙
    plant.translate(0, 0.21, 0),
    ...(SEED_BY_ID[item] ? [] : FRUIT_MODELS[item]().map((p) => p.scale(0.5, 0.5, 0.5).translate(0.02, 0.19, 0.13))), // 어린 나무는 다 똑같이 생겨서, 어떤 과일인지 자루에 하나 달아 둔다
  ].map((p) => p.rotateZ(-0.32));
}
// 꽃·꽃씨·캐낸 모종·버섯이면 그 도형 (아니면 null)
function greenItem(f) {
  const { item, g } = plantItem(f);
  if (g > 0 && (SEED_BY_ID[item] || FRUIT_MODELS[item])) return mergeGeometries(dugPlantParts(item, g));
  if (FLOWER_BY_ID[item]) return mergeGeometries(cutFlowerParts(FLOWER_BY_ID[item]));
  if (SEED_BY_ID[item]) return mergeGeometries(seedPacketParts(SEED_BY_ID[item]));
  const M = MUSH_BY_ID[item];
  if (!M) return null;
  if (M.plant === 'cactus') { // 열매 둘만 나란히
    return mergeGeometries([[-0.07, 0, 0.3], [0.07, 0.04, -0.5]].flatMap(([x, z, a]) => [
      tint(new THREE.SphereGeometry(0.075, 12, 9).scale(0.85, 1.25, 0.85), M.cap, (c, X, Y) => c.multiplyScalar(0.9 + Y * 1.5)),
      tint(new THREE.CylinderGeometry(0.035, 0.03, 0.02, 9).translate(0, 0.09, 0), 0x9a3050),
      ...[0, 1, 2, 3, 4].map((k) => tint(new THREE.ConeGeometry(0.006, 0.03, 4).rotateX(Math.PI / 2).translate(0, (k % 3) * 0.04 - 0.04, 0.07).rotateY(k * 1.26), 0xf6ead0)), // 가시
    ].map((p) => p.rotateZ(a).translate(x, 0, z))));
  }
  const geo = mushGeometry(M).scale(1.7, 1.7, 1.7);
  return M.plant === 'cattail' ? geo.rotateZ(-1.45) : geo; // 부들은 꺾어 눕힌다
}
export function groundItem(f) {
  const bd = dgBoxDiff(f);
  if (bd >= 0) {
    if (!groundItemCache.has(f)) groundItemCache.set(f, mergeGeometries(dgBoxParts(bd, dgBoxKind(f)).map((g) => g.toNonIndexed())));
    return groundItemCache.get(f);
  }
  const tier = giftTier(f);
  if (tier >= 0) { // 선물 상자: 색이 등급 (GIFT_TIERS)
    const gt = GIFT_TIERS[tier];
    if (!groundItemCache.has(f)) groundItemCache.set(f, mergeGeometries(giftParts(gt.color, gt.rib, 1.2)));
    return groundItemCache.get(f);
  }
  const fo = FOSSIL_BY_ID[f] ?? RELIC_BY_ID[f];
  if (fo) {
    if (!groundItemCache.has(f)) {
      const g = mergeGeometries(fossilParts(fo));
      g.computeBoundingBox();
      g.translate(0, -g.boundingBox.min.y, 0);
      groundItemCache.set(f, g);
    }
    return groundItemCache.get(f);
  }
  const rn = RUNE_BY_ID[f];
  if (rn) { // 속성 룬: 그 속성 색 마름모 판이 누워 있고 가운데 하얀 수정이 박혀 있다 (가방 그림과 같은 모양)
    if (!groundItemCache.has(f)) {
      const slab = tint(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 4), rn.color, (c, x, y) => c.multiplyScalar(y > 0 ? 1.05 : 0.72));
      const rim = tint(new THREE.CylinderGeometry(0.105, 0.115, 0.02, 4).translate(0, 0.034, 0), rn.color, (c) => c.lerp(new THREE.Color(0xffffff), 0.35));
      const bits = [tint(new THREE.OctahedronGeometry(0.06).scale(1, 0.8, 1).translate(0, 0.06, 0), rn.gem ?? 0xffffff, (c, x, y) => c.multiplyScalar(y > 0.06 ? 1 : 0.9)), rim];
      const g = mergeGeometries([slab, ...bits].map((p) => { const q = p.index ? p.toNonIndexed() : p; q.deleteAttribute('uv'); return q; }));
      g.computeVertexNormals();
      g.computeBoundingBox();
      g.translate(0, -g.boundingBox.min.y, 0);
      groundItemCache.set(f, g);
    }
    return groundItemCache.get(f);
  }
  const lootId = f.split('@')[0];
  if (LOOT_MODEL[lootId] && LOOT_BY_ID[lootId]) {
    if (!groundItemCache.has(f)) {
      const g = mergeGeometries(LOOT_MODEL[lootId](LOOT_BY_ID[lootId].color));
      g.computeBoundingBox();
      const bb = g.boundingBox;
      const k = (LOOT_LEN[lootId] ?? 0.25) / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z); // 긴 쪽이 LOOT_LEN 이 되게
      g.scale(k, k, k);
      g.computeBoundingBox();
      g.translate(0, -g.boundingBox.min.y, 0);
      groundItemCache.set(f, g);
    }
    return groundItemCache.get(f);
  }
  const st = STONE_BY_ID[f];
  if (st) {
    // 돌멩이: 납작하고 각진 돌 두 개 (반짝이는 돌은 푸른빛)
    if (!groundItemCache.has(f)) {
      const parts = [
        shadeFacets(tint(stoneGeometry(0.1, 21, 0).scale(1.2, 0.7, 1), st.color, (c, x, y) => c.multiplyScalar(0.85 + y * 1.5)), 1),
        shadeFacets(tint(stoneGeometry(0.06, 22, 0).scale(1, 0.75, 1).translate(0.1, -0.02, 0.05), st.color, (c) => c.multiplyScalar(0.92)), 2),
      ];
      // 광석: 큰 돌 겉에 반짝이는 광석 알갱이가 군데군데 박혀 있다 (철 = 은빛, 금 = 노란빛)
      if (st.fleck) {
        for (const [x, y, z, r] of [[0.05, 0.05, 0.04, 0.026], [-0.06, 0.045, 0.02, 0.022], [0.0, 0.065, -0.05, 0.02], [-0.02, 0.03, 0.08, 0.018], [0.09, 0.02, -0.03, 0.016]]) {
          parts.push(shadeFacets(tint(stoneGeometry(r, 30 + Math.round(r * 1000), 0).translate(x, y, z), st.fleck, (c, X, Y) => c.multiplyScalar(0.9 + Y * 2)), 1));
        }
      }
      const g = mergeGeometries(parts);
      g.computeBoundingBox();
      g.translate(0, -g.boundingBox.min.y, 0);
      groundItemCache.set(f, g);
    }
    return groundItemCache.get(f);
  }
  const w = WOOD_BY_ID[f];
  if (!w && FRUIT_MODELS[f]) return groundFruit(f);
  if (!w) { // 그 밖에 학생이 버린 물건
    if (!groundItemCache.has(f)) {
      const g = slim(greenItem(f) ?? tossedGeometry(f) ?? mergeGeometries(bundleParts()), 3000);
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      g.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2); // 가운데가 떨어진 자리에 오게 (벽에 거는 가구는 원점에서 멀다)
      groundItemCache.set(f, g);
    }
    return groundItemCache.get(f);
  }
  if (!groundItemCache.has(f)) {
    const g = mergeGeometries(woodParts(w).map((p) => p.scale(1.3, 1.3, 1.3)));
    g.computeBoundingBox();
    g.translate(0, -g.boundingBox.min.y, 0);
    groundItemCache.set(f, g);
  }
  return groundItemCache.get(f);
}
// 외곽선 굵기: 부산물(작은 것이 많다)은 가늘게, 화석은 잎맥·마디 같은 잔무늬가 묻히지 않게 가늘게, 버린 물건도 꽃잎·날개·눈이 묻히지 않게 가늘게
function groundLine(f) {
  if (LOOT_BY_ID[f.split('@')[0]]) return 0.005;
  if (FOSSIL_BY_ID[f] || RELIC_BY_ID[f]) return 0.008;
  return STONE_BY_ID[f] || WOOD_BY_ID[f] || FRUIT_MODELS[f] || giftTier(f) >= 0 || dgBoxDiff(f) >= 0 ? 0.018 : 0.006;
}
const groundMat = toon(0xffffff, { vertexColors: true });
// 땅에 놓을 물건 하나 (외곽선까지)
export function groundMesh(f) {
  const mesh = tossedPet(f) ?? addOutline(new THREE.Mesh(lowered(groundItem(f)), groundMat), groundLine(f));
  for (const o of mesh.children) lowered(o.geometry);
  return mesh;
}
function buildDrops(group) {
  group.add(faceWarmer());
  const list = new Map(); // 번호 → { mesh, t, from, to, gone }
  const FALL = 0.55;
  return {
    // from: 떨어지기 시작하는 자리(나무 잎 높이·찍은 줄기), 없으면 이미 땅에 있던 것
    add(id, fruit, x, z, from = null) {
      const mesh = groundMesh(fruit);
      mesh.rotation.y = Math.random() * Math.PI * 2;
      mesh.position.set(x, 0, z);
      group.add(mesh);
      const line = mesh.children.find((o) => o.material.side === THREE.BackSide);
      list.set(id, { mesh, line, t: from ? 0 : FALL, from, to: new THREE.Vector3(x, 0, z), gone: -1 });
    },
    remove(id) {
      const d = list.get(id);
      if (d) d.gone = 0;
    },
    update(dt) {
      const { x: cx, y: cz } = CURVE.center;
      for (const [id, d] of list) {
        // 멀면 안 그리고, 조금 멀면 외곽선만 뺀다 (여럿이 사냥한 자리에는 떨어진 것이 수백 개 쌓인다)
        const dx = d.to.x - cx, dz = d.to.z - cz, far = dx * dx + dz * dz;
        d.mesh.visible = far < VIEW.reach * VIEW.reach;
        if (d.line) d.line.visible = far < LOD_NEAR * LOD_NEAR;
        if (d.gone >= 0) { // 주우면 쏙 작아짐
          d.gone += dt;
          const s = Math.max(0, 1 - d.gone / 0.18);
          d.mesh.scale.setScalar(s);
          d.mesh.position.y += dt * 1.5;
          if (s <= 0) { group.remove(d.mesh); list.delete(id); }
          continue;
        }
        if (d.t >= FALL) continue;
        d.t = Math.min(FALL, d.t + dt);
        const k = d.t / FALL;
        // 나무에서 땅까지 포물선으로 떨어진 뒤 마지막에 살짝 튄다
        d.mesh.position.lerpVectors(d.from, d.to, Math.min(1, k * 1.15));
        const fallY = d.from.y * (1 - Math.min(1, k * 1.15)) ** 2;
        const bounce = k > 0.87 ? Math.sin(((k - 0.87) / 0.13) * Math.PI) * 0.12 : 0;
        d.mesh.position.y = fallY + bounce;
        d.mesh.rotation.x = (1 - k) * 2.5;
      }
    },
  };
}

// ── 삽으로 판 구덩이: 땅 아래로 실제로 파인 것처럼 보이게 ──
// 땅은 평평한 판이라 그 아래를 그리면 땅에 가려진다. 그래서 구멍 자리를 먼저 '표시'(스텐실)해 두고,
// 그 자리에만 땅속 벽·바닥을 깊이 검사 없이 덧그린다 (구멍 앞에 선 캐릭터·물건은 표시가 안 되어 그대로 앞에 보인다).
// 둘레에는 불룩한 흙 테두리, 옆에는 퍼 올린 흙 무더기. 팔 때는 쑥 생겨나고, 덮으면 납작해지며 사라진다
const HOLE_COLORS = {
  grass: { top: 0x7a5535, deep: 0x2e1d12, rim: 0x8d6440, pile: 0x9a6f47 },
  sand: { top: 0xc8a46c, deep: 0x7a5c35, rim: 0xe3c98f, pile: 0xead39c },
};
const HOLE_DEPTH = 0.38;
const holeMats = (() => {
  const stencil = { stencilWrite: true, stencilRef: 1 };
  return {
    // 구멍 자리 표시: 색·깊이는 쓰지 않고 스텐실만 1로 (앞을 가린 것이 있으면 표시되지 않는다)
    mask: basic(0x000000, { ...stencil, colorWrite: false, depthWrite: false, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }),
    // 표시된 자리에만, 땅보다 아래여도 보이게 (깊이 검사 없이) 바닥 → 안쪽 벽 순서로
    bottom: toon(0xffffff, { ...stencil, vertexColors: true, depthFunc: THREE.AlwaysDepth, depthWrite: false, stencilFunc: THREE.EqualStencilFunc }),
    wall: toon(0xffffff, { ...stencil, vertexColors: true, depthFunc: THREE.AlwaysDepth, depthWrite: false, stencilFunc: THREE.EqualStencilFunc, side: THREE.BackSide }),
    top: toon(0xffffff, { vertexColors: true }),
  };
})();
function holeParts(kind, seed) {
  const C = HOLE_COLORS[kind] ?? HOLE_COLORS.grass;
  const R = DIG_HOLE.r;
  const O = R * 0.86; // 구멍 입구 반지름
  const rand = seeded(seed);
  const deep = new THREE.Color(C.deep);
  const mask = new THREE.CircleGeometry(O, 28).rotateX(-Math.PI / 2).translate(0, 0.03, 0);
  // 바닥: 가운데가 가장 어둡다
  const bottom = tint(new THREE.CircleGeometry(O * 0.9, 20).rotateX(-Math.PI / 2).translate(0, -HOLE_DEPTH, 0), C.deep,
    (c, x, y, z) => c.multiplyScalar(0.75 + 0.35 * Math.min(1, Math.hypot(x, z) / O)));
  // 안쪽 벽: 위는 밝은 흙, 아래로 갈수록 어둡게 (아래가 살짝 좁은 통)
  const wall = tint(new THREE.CylinderGeometry(O, O * 0.9, HOLE_DEPTH, 24, 4, true).translate(0, -HOLE_DEPTH / 2 + 0.03, 0), C.top,
    (c, x, y) => c.lerp(deep, Math.min(1, (0.03 - y) / HOLE_DEPTH) ** 0.8));
  // 둘레의 불룩한 흙 테두리 + 퍼 올린 흙 무더기
  const rim = tint(new THREE.TorusGeometry(R * 0.98, R * 0.15, 6, 26).rotateX(-Math.PI / 2).scale(1, 0.5, 1), C.rim,
    (c, x, y) => c.multiplyScalar(0.88 + y * 5));
  const pile = tint(new THREE.SphereGeometry(R * 0.6, 10, 6).scale(1.1, 0.55, 0.85)
    .translate(R * 1.5, 0.03, (rand() - 0.5) * R), C.pile, (c, x, y) => c.multiplyScalar(0.85 + y * 3));
  const crumb = tint(new THREE.SphereGeometry(R * 0.2, 6, 4).scale(1, 0.6, 1).translate(R * 1.25, 0.01, R * 0.75), C.pile);
  return { mask, bottom, wall, top: mergeGeometries([rim, pile, crumb]) };
}
// 심은 과일·꽃: 덮은 흙 자리 + 단계마다 모양 (0 새싹 · 1 자라는 중 · 2 다 자람). wet: 오늘 물을 준 꽃은 흙이 촉촉하게 짙다
// 꽃: 떡잎 새싹 → 잎이 달린 줄기 → 꽃잎이 활짝. 과일: 떡잎 → 어린 나무 → 그 과일이 열린 작은 과일나무
// ── 꽃송이 모양 (꽃 종류마다) ── base: 꽃 색 (THREE.Color), 꽃송이 하나를 (x, y, z) 자리에 k 배 크기로, turn 만큼 돌려서 parts 에 넣는다
// 마을 장미처럼 인스턴스 색으로 물들일 때는 base 를 흰색으로 주면 결·그늘이 회색으로 칠해진다
// 그늘(shade)은 꽃송이 하나 안의 좌표(가운데가 0)로 칠한다
const FLOWER_LEAF = 0x6cc04a;
const FLOWER_EYE = 0xffd23f;
// 둥근 꽃잎의 위쪽을 좁혀 끝을 뾰족하게 (amt: 꼭대기에서 줄어드는 비율)
function pinchTop(geo, amt) {
  geo.computeBoundingBox();
  const top = geo.boundingBox.max.y, pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const t = Math.max(0, pos.getY(i) / top); pos.setX(i, pos.getX(i) * (1 - amt * t * t)); }
  return geo;
}
// lod: 장미만. 0 = 심은 꽃(가장 곱게) · 1~3 = 마을 야생 장미의 가까이·멀리·아주 멀리 (칸 수를 줄이고, 2부터 소용돌이, 3은 꽃잎도 빼고 봉오리만 크게). 꽃송이 하나가 삼각형 3천 개라 마을 야생 장미만으로 장면의 대부분이었다
function bloomParts(parts, species, base, x, y, z, k, turn = 0, lod = 0) {
  const deep = base.clone().multiplyScalar(0.72);
  const green = new THREE.Color(0x7cb84a);
  const local = [];
  const put = (geo, shade) => local.push(tint(geo, 0xffffff, shade));
  if (species === 'tulip') {
    // 튤립: 길쭉한 꽃잎 여섯 장이 위로 서서 끝이 안으로 모인 달걀 컵 (바깥 셋·안쪽 셋 엇갈림). 밑은 짙고 위로 갈수록 밝다
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = i % 2 ? 0.016 : 0.022;
      put(pinchTop(new THREE.SphereGeometry(0.04, 12, 10).scale(0.8, 1.45, 0.34), 0.75).translate(0, 0.05, 0).rotateX(i % 2 ? -0.12 : 0.02).translate(0, 0, r).rotateY(a),
        (c, X, Y) => c.copy(base).multiplyScalar(0.8 + Math.min(1, Y / 0.1) * 0.35).lerp(green, Math.max(0, 1 - Y / 0.035) * 0.45)); // 밑동은 초록빛, 끝은 밝게
    }
  } else if (species === 'cosmos') {
    // 코스모스: 끝이 톱니처럼 세 갈래로 파인 넓적한 꽃잎 여덟 장이 납작하게 활짝 + 도톰한 노란 가운데
    const s = new THREE.Shape();
    s.moveTo(0.006, 0);
    s.quadraticCurveTo(0.024, -0.02, 0.054, -0.014);
    s.quadraticCurveTo(0.05, -0.009, 0.05, -0.005); s.quadraticCurveTo(0.057, -0.003, 0.057, 0); s.quadraticCurveTo(0.057, 0.003, 0.05, 0.005); s.quadraticCurveTo(0.05, 0.009, 0.054, 0.014);
    s.quadraticCurveTo(0.024, 0.02, 0.006, 0);
    const petal = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      put(petal.clone().rotateZ(0.22).rotateY((i / 8) * Math.PI * 2 + (i % 2) * 0.05), // 살짝 위로 들려 접시처럼 오목
        (c, X, Y, Z) => { const d = Math.hypot(X, Z); c.copy(base).multiplyScalar(0.9 + 0.15 * Math.min(1, d / 0.05)).lerp(deep, Math.max(0, 1 - Math.abs(d - 0.02) / 0.006) * 0.5); }); // 가운데 둘레에 짙은 테
    }
    put(new THREE.SphereGeometry(0.015, 10, 7).scale(1, 0.8, 1).translate(0, 0.008, 0), (c, X, Y) => c.set(FLOWER_EYE).multiplyScalar(0.75 + Y * 18));
    put(new THREE.SphereGeometry(0.007, 8, 6).translate(0, 0.019, 0), (c) => c.set(0xe0a020)); // 가운데 꽃술 봉긋
    for (const g of local) g.rotateX(Math.PI / 2 - 0.75); // 꽃 얼굴을 바깥쪽 위로 (옆에서 봐도 꽃잎이 보이게)
  } else if (species === 'pansy') {
    // 팬지: 얼굴 같은 꽃. 위 두 장(뒤) · 옆 두 장 · 아래 넓은 한 장(앞)이 겹쳐 앞을 보고, 가운데 짙은 얼룩 + 수염 줄 + 노란 눈
    const blot = base.clone().lerp(new THREE.Color(0x2a1838), 0.82);
    const hsl = base.getHSL({});
    const top = hsl.s < 0.2 ? base.clone().lerp(new THREE.Color(0x8a62c8), 0.55) : base.clone().offsetHSL(-0.02, 0.1, -0.12); // 위 두 장은 더 짙게 (하양 팬지는 보랏빛)
    const face = (c, X, Y) => { const d = Math.hypot(X, Y); c.copy(base).lerp(blot, THREE.MathUtils.smoothstep(0.024 - d, 0, 0.016)).multiplyScalar(1 + Math.max(0, d - 0.035) * 6); };
    for (const sx of [-1, 1]) put(new THREE.SphereGeometry(0.026, 12, 8).scale(1, 1.05, 0.26).translate(sx * 0.017, 0.026, -0.004), (c, X, Y) => c.copy(top).multiplyScalar(0.9 + Math.min(1, Y / 0.05) * 0.2));
    for (const sx of [-1, 1]) put(new THREE.SphereGeometry(0.021, 12, 8).scale(1.05, 0.95, 0.26).translate(sx * 0.026, 0.002, 0), face);
    put(new THREE.SphereGeometry(0.029, 12, 8).scale(1.1, 0.9, 0.26).translate(0, -0.02, 0.004), face);
    for (const a of [-0.5, 0, 0.5]) put(new THREE.BoxGeometry(0.0022, 0.016, 0.002).translate(0, -0.01, 0.012).rotateZ(a), (c) => c.set(0x1e1028)); // 수염 줄
    put(new THREE.SphereGeometry(0.006, 8, 6).translate(0, 0.002, 0.011), (c) => c.set(FLOWER_EYE));
    for (const g of local) g.rotateX(-0.55); // 얼굴을 살짝 하늘로
  } else {
    // 장미 (기본): 동그란 공 모양 봉오리를 둥근 꽃잎 두 겹이 꼭 끌어안고, 꼭대기에 짙은 소용돌이 (활짝 눕지 않아 연꽃과 다르다)
    const ring = (n, r, w, h, tilt, y, spin, dark) => {
      for (let i = 0; i < n; i++) {
        put(new THREE.SphereGeometry(1, ...[[12, 8], [8, 5], [4, 2]][lod]).scale(w, h, w * 0.3).rotateX(tilt).translate(0, y, r).rotateY((i / n) * Math.PI * 2 + spin),
          (c, X, Y) => c.copy(base).lerp(deep, dark).multiplyScalar(0.8 + Math.min(1, Y / 0.05) * 0.3));
      }
    };
    put(new THREE.SphereGeometry(lod === 3 ? 0.04 : 0.022, ...[[14, 10], [10, 7], [6, 4], [6, 4]][lod]).translate(0, 0.03, 0), (c, X, Y) => c.copy(base).lerp(deep, 0.25).multiplyScalar(0.85 + Math.min(1, Y / 0.05) * 0.2)); // 공 봉오리
    if (lod < 3) ring(6, 0.03, 0.03, 0.02, 0.95, 0.008, 0.5, 0); // 맨 바깥: 크게 벌어진 받침 꽃잎
    if (lod < 3) ring(5, 0.022, 0.03, 0.024, 0.45, 0.02, 0.2, 0.06); // 바깥 꽃잎: 공을 감싸고 위가 살짝 벌어짐 (꽃잎 끝이 공 꼭대기보다 낮다)
    if (lod < 3) ring(4, 0.016, 0.024, 0.02, 0.15, 0.03, 0.9, 0.12); // 안쪽 꽃잎
    for (const [r, a] of lod < 2 ? [[0.006, 0], [0.012, 2.1], [0.018, 4.2]] : []) { // 꼭대기 소용돌이
      put(new THREE.TorusGeometry(r, 0.0026, lod ? 3 : 4, lod ? 8 : 14, Math.PI * 1.5).rotateX(-Math.PI / 2).rotateY(a).translate(0, 0.055 - r * 0.35, 0), (c) => c.copy(deep).multiplyScalar(0.72));
    }
  }
  for (const g of local) parts.push(g.rotateY(turn).scale(k, k, k).translate(x, y, z));
}
// 한 포기에 크기가 다른 꽃송이 2~3개 (가장 큰 것이 가운데 조금 뒤, 작은 것들이 앞옆에 낮게)
const BLOOMS = [[0, 0.075, -0.015, 1.1], [0.075, 0.055, 0.045, 0.85], [-0.07, 0.05, 0.04, 0.75]]; // 장미: 덤불에 반쯤 묻혀 핀다
// 꽃 종류마다 꽃송이 자리 [x, y, z, 크기]: 장미는 덤불 위, 튤립·코스모스는 줄기 끝 (코스모스가 가장 높다), 팬지는 잎 위에 낮게
const BLOOM_SPOTS = {
  rose: BLOOMS,
  tulip: [[0, 0.2, 0, 1], [0.055, 0.165, 0.04, 0.85], [-0.05, 0.145, 0.035, 0.8]],
  cosmos: [[0, 0.27, -0.02, 1], [0.08, 0.215, 0.035, 0.85], [-0.07, 0.185, 0.05, 0.8], [0.015, 0.14, 0.085, 0.7]],
  pansy: [[0, 0.09, 0.045, 1.3], [0.072, 0.08, -0.025, 1.15], [-0.067, 0.075, -0.022, 1.15]],
};
const STALK = { tulip: 0.007, cosmos: 0.0045 }; // 줄기가 보이는 꽃 (굵기)
// 땅(0,0,0)에서 (x, y, z) 까지 곧게 뻗은 줄기
function stalkPart(parts, x, y, z, r) {
  const h = Math.hypot(x, y, z);
  const g = new THREE.CylinderGeometry(r * 0.8, r, h, 5).translate(0, h / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z).normalize()));
  parts.push(tint(g, 0x5fa83c));
}
// seg: 장미·팬지 잎 공의 [가로, 세로] 칸 수 (먼 장미 덤불은 성기게)
function bushParts(parts, species, n, r, y, size, seg = [9, 6]) {
  if (species === 'cosmos') { // 코스모스 잎: 실처럼 가는 잎이 밑동에서 사방으로
    for (let k = 0; k < 12; k++) stalkPart(parts, Math.cos(k * 2.4) * 0.06, 0.05 + (k % 3) * 0.02, Math.sin(k * 2.4) * 0.06, 0.004);
    return;
  }
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.4;
    if (species === 'tulip') { // 튤립 잎: 넓고 길쭉하게 위로 선 잎
      parts.push(tint(new THREE.SphereGeometry(size, 8, 6).scale(0.6, 2.4, 0.25).rotateX(0.3).translate(0, size * 1.8, r * 0.5).rotateY(a), FLOWER_LEAF,
        (c, X, Y) => c.multiplyScalar(0.8 + Y * 2.2)));
      continue;
    }
    parts.push(tint(new THREE.SphereGeometry(size, ...seg).scale(1.25, 0.42, 1).rotateZ(-0.3).translate(r, y, 0).rotateY(a), species === 'rose' ? 0x4f9a3a : FLOWER_LEAF, // 장미 잎은 짙은 초록
      (c, X, Y, Z) => c.multiplyScalar(0.78 + 0.3 * Math.min(1, Math.hypot(X, Z) / (r + size)) + Y * 0.8))); // 안쪽은 짙고 잎끝·위쪽이 밝게
  }
}

const plantGeoCache = new Map();
// bare: 과일나무 밑의 흙 자리를 빼고 (캐낸 모종)
export function plantGeometry(item, stage, wet = 0, n = 3, bare = false) {
  const key = `${item}:${stage}:${wet ? 1 : 0}:${n}${bare ? ':b' : ''}`;
  if (plantGeoCache.has(key)) return plantGeoCache.get(key);
  const LEAF = 0x6cc04a;
  const soil = tint(new THREE.CircleGeometry(0.3, 18).rotateX(-Math.PI / 2).translate(0, 0.012, 0), wet ? 0x4d3220 : 0x7a5536,
    (c, x, y, z) => c.multiplyScalar(0.85 + (0.15 * Math.hypot(x, z)) / 0.3));
  const mound = tint(new THREE.SphereGeometry(0.16, 10, 6).scale(1, 0.3, 1), wet ? 0x5a3a24 : 0x8a6040);
  const sprout = (h, s = 1) => [
    tint(new THREE.CylinderGeometry(0.008 * s, 0.01 * s, h, 5).translate(0, h / 2, 0), 0x5fa83c),
    tint(new THREE.SphereGeometry(0.035 * s, 6, 4).scale(1.6, 0.3, 0.9).rotateZ(0.35).translate(0.04 * s, h, 0), LEAF),
    tint(new THREE.SphereGeometry(0.035 * s, 6, 4).scale(1.6, 0.3, 0.9).rotateZ(-0.35).translate(-0.04 * s, h, 0), LEAF),
  ];
  const fl = FLOWER_BY_ID[item] ?? FLOWER_BY_ID[SEED_BY_ID[item]?.flower];
  // 꽃: 종류마다 포기 모양이 다르다 (BLOOM_SPOTS · bushParts · bloomParts): 장미 덤불 · 줄기 끝 튤립 · 키 큰 코스모스 · 낮은 팬지
  //   새싹: 떡잎 두 장 · 줄기: 잎 + 초록 봉오리 · 꽃: 잎 + 꽃송이
  // 과일나무는 덮은 흙 자리 + 떡잎 → 어린 나무 → 열매 (물 준 날은 흙이 짙다)
  const parts = fl || bare ? [] : [soil, mound];
  const sp = fl?.species ?? 'rose';
  if (stage === 0) parts.push(...sprout(fl ? 0.05 : 0.07));
  else if (fl) {
    const spots = BLOOM_SPOTS[sp] ?? BLOOMS;
    const low = sp === 'pansy' ? 0.7 : 1; // 팬지 잎은 낮게 깔려 꽃 얼굴을 가리지 않게
    bushParts(parts, sp, stage === 1 ? 5 : sp === 'tulip' ? 4 : 6, stage === 1 ? 0.06 : 0.075, (stage === 1 ? 0.035 : 0.03) * low, (stage === 1 ? 0.05 : 0.055) * low);
    const base = new THREE.Color(fl.color);
    for (const [x, y0, z, k] of spots) {
      const y = stage === 1 ? y0 * 0.85 : y0;
      if (STALK[sp]) stalkPart(parts, x, y, z, STALK[sp]);
      if (stage === 2) { bloomParts(parts, sp, base, x, y, z, k, sp === 'pansy' || sp === 'cosmos' ? Math.atan2(x, z) : 0); continue; }
      parts.push(tint(new THREE.SphereGeometry(0.03 * k, 10, 7).scale(1, sp === 'tulip' ? 1.6 : 1.2, 1).translate(x, y - 0.01, z), 0x8fd060, // 봉오리 (끝에 꽃 색이 살짝)
        (c, X, Y) => { if (Y > y + 0.01 * k) c.lerp(base, 0.45); }));
    }
  }
  if (!fl && stage > 0) { // 과일: 어린 나무 → 열매 맺은 나무
    const h = stage === 1 ? 0.35 : 0.65; // 줄기 높이
    const r = stage === 1 ? 0.13 : 0.26; // 잎 덩어리 크기
    parts.push(tint(new THREE.CylinderGeometry(0.018 * (stage + 0.5), 0.028 * (stage + 0.5), h, 6).translate(0, h / 2, 0), 0x8a5a34));
    parts.push(tint(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.85, 1).translate(0, h + r * 0.6, 0), 0x58b048,
      (c, x, y) => c.multiplyScalar(0.8 + (y - h) * 1.2)));
    if (stage === 2) {
      const fruit = mergeGeometries((FRUIT_MODELS[item] ?? FRUIT_MODELS.peach)().map((q) => q.scale(0.55, 0.55, 0.55)));
      for (let i = 0; i < Math.min(3, n); i++) { // 달린 열매 수만큼 (흔들어 떨어지면 줄었다가 다시 열린다)
        const a = (i / 3) * Math.PI * 2 + 0.4;
        parts.push(fruit.clone().translate(Math.cos(a) * r * 0.9, h + r * 0.45, Math.sin(a) * r * 0.9));
      }
    }
  }
  const g = mergeGeometries(parts);
  if (fl) g.scale(1.7, 1.7, 1.7); // 심은 꽃은 눈에 잘 띄게 크게 (민들레보다 크다)
  plantGeoCache.set(key, g);
  return g;
}
function buildPlants(group) {
  const mat = toon(0xffffff, { vertexColors: true });
  const list = new Map(); // 번호 → { mesh, item, pop, gone }
  const POP = 0.35;
  return {
    // fresh: 지금 막 심었으면 퐁 하고 솟는다
    add(id, x, z, item, stage, fresh, wet = 0, n = 3) {
      const mesh = new THREE.Mesh(plantGeometry(item, stage, wet, n), mat);
      const k = !(FLOWER_BY_ID[item] ?? SEED_BY_ID[item]) && inOrchard(x, z) ? 2.4 : 1; // 과수원 과일나무는 크게
      mesh.position.set(x, 0, z);
      mesh.rotation.y = (Number(id) * 2.399) % (Math.PI * 2);
      mesh.castShadow = !(FLOWER_BY_ID[item] ?? SEED_BY_ID[item]); // 꽃은 그림자를 드리우지 않는다 (둥근 꽃송이에 제 그림자 얼룩이 생겨서)
      addOutline(mesh, 0.012);
      group.add(mesh);
      mesh.scale.setScalar(k);
      list.set(id, { mesh, item, stage, wet, n, k, pop: fresh ? 0 : POP, gone: -1 });
    },
    // 자라면 모양을 바꾸고 다시 퐁
    grow(id, stage) {
      const p = list.get(id);
      if (!p || p.stage === stage) return;
      p.stage = stage;
      p.mesh.geometry = plantGeometry(p.item, stage, p.wet, p.n);
      p.mesh.clear(); // 외곽선도 새 모양으로
      addOutline(p.mesh, 0.012);
      p.pop = 0;
    },
    // 물을 준 날은 흙을 촉촉하게 (퐁 하지 않고 모양만)
    wet(id, wet) {
      const p = list.get(id);
      if (!p || p.wet === wet) return;
      p.wet = wet;
      p.mesh.geometry = plantGeometry(p.item, p.stage, wet, p.n);
      p.mesh.clear();
      addOutline(p.mesh, 0.012);
    },
    // 과일나무에 달린 열매 수가 바뀌면 (흔들어 떨어짐 · 다시 열림) 모양만
    fruit(id, n) {
      const p = list.get(id);
      if (!p || p.n === n) return;
      p.n = n;
      p.mesh.geometry = plantGeometry(p.item, p.stage, p.wet, n);
      p.mesh.clear();
      addOutline(p.mesh, 0.012);
    },
    remove(id) { const p = list.get(id); if (p) p.gone = 0; },
    clear() { for (const p of list.values()) group.remove(p.mesh); list.clear(); },
    update(dt) {
      for (const [id, p] of list) {
        if (p.gone >= 0) {
          p.gone += dt;
          const k = Math.max(0, 1 - p.gone / 0.3);
          p.mesh.scale.setScalar(k * p.k);
          if (k <= 0) { group.remove(p.mesh); list.delete(id); }
          continue;
        }
        if (p.pop < POP) {
          p.pop = Math.min(POP, p.pop + dt);
          const k = p.pop / POP;
          const b = Math.sin(k * Math.PI);
          p.mesh.scale.set((1 + b * 0.15) * p.k, (0.4 + 0.6 * k + b * 0.2) * p.k, (1 + b * 0.15) * p.k);
        }
      }
    },
  };
}
// 화석 자리: 땅이 비치는 투명한 갈색 암모나이트 소용돌이 자국 (캐서 들어 올리는 돌의 소용돌이와 같은 모양). 여기를 삽으로 파면 화석이 나온다
function fossilMarkGeometry() {
  return new THREE.PlaneGeometry(0.6, 0.6).rotateX(-Math.PI / 2).translate(0, 0.015, 0);
}
function fossilMarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  drawFossil(canvas.getContext('2d'), 256, { ground: true }); // 땅이 비치는 투명한 갈색
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisoAt(4);
  return map;
}
// ── 선물 풍선: 알록달록 풍선 세 개가 선물 상자를 매달고 하늘을 천천히 가로지른다 (자리는 shared/world.js balloonAt) ──
// 서버가 1초마다 알려 주는 지나온 정도(u)를 사이사이 부드럽게 이어 그린다. pop: 팡 터지면 풍선이 사라진다 (상자는 떨어지는 물건으로 따로)
const BALLOON_COLORS = [0xff7fa6, 0xffd54f, 0x7ec8ff, 0xb39dff, 0x8be0a4];
function balloonMesh(id, tier = 0) {
  const g = new THREE.Group();
  const mat = toon(0xffffff, { vertexColors: true });
  const parts = [];
  const c0 = Number(id) % BALLOON_COLORS.length;
  const top = 1.25; // 상자 위로 풍선이 떠 있는 높이 (m)
  // 세 풍선이 서로 겹치지 않게 벌려 둔다 (풍선 반지름 0.34m: 가운데끼리 0.75m 넘게 떨어짐)
  for (const [k, [x, y, z]] of [[0, [0, top + 0.4, 0]], [1, [-0.62, top - 0.05, 0.1]], [2, [0.62, top - 0.1, -0.1]]]) {
    const col = BALLOON_COLORS[(c0 + k) % BALLOON_COLORS.length];
    // 물방울 모양 풍선 + 왼쪽 위 반짝 + 아래 매듭
    parts.push(tint(new THREE.SphereGeometry(0.34, 16, 12).scale(1, 1.18, 1).translate(x, y, z), col,
      (c, X, Y, Z) => { c.multiplyScalar(0.85 + (Y - y) * 0.5); if (Math.hypot(X - x + 0.12, Y - y - 0.18, Z - z - 0.22) < 0.09) c.lerp(new THREE.Color(0xffffff), 0.7); }));
    parts.push(tint(new THREE.ConeGeometry(0.05, 0.07, 8).rotateX(Math.PI).translate(x, y - 0.42, z), col));
    // 끈: 매듭에서 상자 위까지
    const from = new THREE.Vector3(x, y - 0.45, z);
    const to = new THREE.Vector3(0, 0.25, 0);
    const len = from.distanceTo(to);
    const str = new THREE.CylinderGeometry(0.006, 0.006, len, 4).translate(0, len / 2, 0).rotateX(Math.PI / 2); // 끈이 +Z 를 따라 놓이게 한 뒤
    str.lookAt(from.clone().sub(to)); // 매듭 쪽으로 돌린다
    parts.push(tint(str.translate(to.x, to.y, to.z), 0xf5f0e6));
  }
  const gt = GIFT_TIERS[tier] ?? GIFT_TIERS[0];
  parts.push(...giftParts(gt.color, gt.rib, 1)); // 상자 색 = 등급 (땅에 떨어진 상자와 같은 색)
  const mesh = new THREE.Mesh(mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))), mat);
  addOutline(mesh, 0.02);
  g.add(mesh);
  return g;
}
function buildBalloons(group) {
  const list = new Map(); // 번호 → { g, path, u, shown, rate, at }
  let t = 0;
  return {
    add(id, path, u, tier = 0) {
      const g = balloonMesh(id, tier);
      group.add(g);
      list.set(id, { g, path, u, shown: u, rate: 0, at: t, gone: -1 });
    },
    // 서버가 알려 준 지나온 정도: 앞의 값과의 차이로 빠르기를 어림해 사이를 부드럽게 잇는다
    sync(id, u) {
      const b = list.get(id);
      if (!b) return;
      const dt = t - b.at;
      if (dt > 0.2) b.rate = Math.max(0, (u - b.u) / dt);
      b.u = u;
      b.at = t;
    },
    // 팡(pop) 이면 바로 없애고, 끝까지 가서 사라지면 위로 날아가며 작아진다
    remove(id, pop) {
      const b = list.get(id);
      if (!b) return;
      if (pop) { group.remove(b.g); list.delete(id); } else b.gone = 0;
    },
    // 지금 하늘의 풍선 자리 { id: { x, y, z } } (새총 겨누기·맞히기용)
    where(id) { const b = list.get(id); return b ? b.pos : null; },
    all() { return [...list].filter(([, b]) => b.gone < 0).map(([id, b]) => [id, b.pos]); },
    update(dt) {
      t += dt;
      for (const [id, b] of list) {
        const want = Math.min(1, b.u + b.rate * (t - b.at));
        b.shown += (want - b.shown) * Math.min(1, dt * 3);
        const p = balloonAt(b.path, b.shown, t);
        if (b.gone >= 0) {
          b.gone += dt;
          p.y += b.gone * 3;
          b.g.scale.setScalar(Math.max(0, 1 - b.gone / 1.5));
          if (b.gone > 1.5) { group.remove(b.g); list.delete(id); continue; }
        }
        b.pos = p;
        b.g.position.set(p.x, p.y - 1.4, p.z); // 상자가 아래, 풍선이 위 (balloonAt 은 풍선 높이)
        b.g.rotation.z = Math.sin(t * 1.1 + Number(id)) * 0.06;
        b.g.rotation.x = Math.sin(t * 0.9 + Number(id) * 2) * 0.05;
      }
    },
  };
}
// 새총 돌멩이: from 에서 맞힐 곳(target(): 움직이는 풍선이면 매번 새 자리)까지 살짝 휘며 날아가 닿으면 hit()
// from·target·step 의 자리는 모두 '화면에 그려진 자리'(둥근 지평선만큼 내려 그린 뒤)다. 돌멩이 재질도 셰이더가 멀수록
// 아래로 내려 그리므로, 그만큼(curveDrop) 미리 올려 두어야 조준한 선 그대로 날아가 보인다 (화살 arrows.js 와 같은 방식)
function buildShots(group) {
  const geo = new THREE.SphereGeometry(0.06, 8, 6);
  const mat = toon(0xb8a990);
  const list = [];
  const place = (m, p) => m.position.set(p.x, p.y + curveDrop(p.x, p.z), p.z);
  return {
    // step(앞 자리, 지금 자리): 날아가는 동안 매 장면 불러 true 면 그 자리에서 멈춘다 (겨눠 쏜 돌멩이가 풍선에 닿았는지 보기)
    // straight: 휘지 않고 곧게 날아간다 (조준선 그대로)
    shoot(from, target, hit, speed = 24, { step = null, straight = false } = {}) {
      const m = new THREE.Mesh(geo, mat);
      place(m, from);
      group.add(m);
      list.push({ m, from: from.clone(), pos: from.clone(), prev: from.clone(), target, hit, step, straight, t: 0, dur: Math.max(0.15, from.distanceTo(target()) / speed) });
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i];
        s.t += dt;
        const k = Math.min(1, s.t / s.dur);
        const to = s.target();
        s.prev.copy(s.pos);
        s.pos.lerpVectors(s.from, to, k);
        if (!s.straight) s.pos.y += Math.sin(k * Math.PI) * 0.6; // 살짝 휘어 날아감
        place(s.m, s.pos);
        if (s.step?.(s.prev, s.pos)) { group.remove(s.m); list.splice(i, 1); continue; }
        if (k >= 1) { group.remove(s.m); list.splice(i, 1); s.hit?.(to); }
      }
    },
  };
}
function buildFossilMarks(group) {
  const geo = fossilMarkGeometry();
  const mat = toon(0xffffff, { map: fossilMarkTexture(), transparent: true, depthWrite: false });
  const list = new Map();
  // 숨긴 견본 하나: 화석 자리는 서버가 알려 준 뒤에야 생겨, 없으면 로딩 화면의 셰이더 미리 준비(main.js warmStep)가 이 재질을 못 본다
  const sample = new THREE.Mesh(geo, mat);
  sample.visible = false;
  group.add(sample);
  return {
    add(id, x, z) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, 0, z);
      m.rotation.y = ((Number(id) * 0.9) % 1.2) - 0.6; // 조금씩 다른 방향으로 (그늘 방향이 크게 어긋나지 않을 만큼)
      group.add(m);
      list.set(id, m);
    },
    remove(id) { const m = list.get(id); if (m) { group.remove(m); list.delete(id); } },
    // 구덩이가 열려 있는 자리의 표시는 숨긴다 (구덩이를 덮으면 다시 보임). near(x, z): 그 자리에 구덩이가 있나
    hideUnder(near) { for (const m of list.values()) m.visible = !near(m.position.x, m.position.z); },
    clear() { for (const m of list.values()) group.remove(m); list.clear(); },
  };
}
function buildHoles(group) {
  const list = new Map(); // 번호 → { g, t, gone }
  const GROW = 0.25;
  const ball = new THREE.Sphere(new THREE.Vector3(), 2); // 구덩이 + 흙무더기 둘레 (여유 포함)
  // 숨긴 견본 하나: 구덩이는 서버가 알려 준 뒤에야 생겨, 없으면 로딩 화면의 셰이더 미리 준비(main.js warmStep)가 구덩이 재질을 못 본다
  // (2026-12-02 로컬 점검: 구덩이 입구 가림판·안쪽 벽이 처음 판 구덩이에서 셰이더를 새로 만듦)
  const sample = new THREE.Group();
  sample.visible = false;
  const sp = holeParts('grass', 1);
  for (const k of ['mask', 'bottom', 'wall', 'top']) sample.add(new THREE.Mesh(sp[k], holeMats[k]));
  group.add(sample);
  return {
    add(id, x, z, kind, fresh) {
      const parts = holeParts(kind, Number(id) * 31 + 7);
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = (Number(id) * 2.399) % (Math.PI * 2);
      // 그리는 순서: 땅·캐릭터(0) 다음에 표시(5) → 바닥(6) → 안쪽 벽(7)
      for (const [k, order] of [['mask', 5], ['bottom', 6], ['wall', 7], ['top', 0]]) {
        const m = new THREE.Mesh(parts[k], holeMats[k]);
        m.renderOrder = order;
        m.frustumCulled = false;
        g.add(m);
      }
      group.add(g);
      list.set(id, { g, t: fresh ? 0 : GROW, gone: -1 });
      g.scale.setScalar(fresh ? 0.3 : 1);
    },
    remove(id) { const h = list.get(id); if (h) h.gone = 0; },
    // frustum: 화면에 드는 구덩이만 그린다 (조각 4개씩이라 80개면 그리기 320번). 조각은 둥근 지평선만큼 내려 그려지므로 그 자리로 견준다
    update(dt, frustum) {
      for (const [id, h] of list) {
        const { x, z } = h.g.position;
        h.g.visible = !frustum || frustum.intersectsSphere(ball.set(ball.center.set(x, -curveDrop(x, z), z), 2));
        if (h.gone >= 0) {
          h.gone += dt;
          const k = Math.max(0, 1 - h.gone / 0.3);
          h.g.scale.set(k, k * k, k);
          if (k <= 0) {
            group.remove(h.g);
            for (const m of h.g.children) m.geometry.dispose();
            list.delete(id);
          }
          continue;
        }
        if (h.t < GROW) {
          h.t = Math.min(GROW, h.t + dt);
          const k = h.t / GROW;
          h.g.scale.setScalar(0.3 + 0.7 * k + Math.sin(k * Math.PI) * 0.12);
        }
      }
    },
  };
}

// ── 바다: 섬 둘레를 감싸는 고리 모양 물 + 밀려오는 파도 + 해안선의 하얀 물거품 ──
// 해안선을 따라 도는 띠 만들기: d0~d1 은 해안선에서 바다 쪽으로 잰 거리(m), rows 는 그 사이 줄 (거리 목록)
// colorAt(d) 를 주면 줄마다 꼭짓점 색, u 는 해안선을 따라 잰 길이(m)/uScale, v 는 d0→d1 이 0→1
// y: 높이 (숫자, 또는 d 에 따른 높이를 돌려주는 함수 — 모래 위로 올라오는 물거품은 땅 높이를 따라간다)
function shoreStrip(rows, y, uScale = 1, colorAt = null) {
  const yAt = typeof y === 'function' ? y : () => y;
  const N = 400;
  const pts = [];
  const uv = [];
  const col = [];
  const idx = [];
  const R = rows.length;
  let len = 0;
  let prev = null;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r0 = islandRadius(shoreN(c, s), c, s); // 해안선까지 실제 거리
    const p = [c * r0, s * r0];
    if (prev) len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    prev = p;
    for (const d of rows) {
      pts.push(c * (r0 + d), yAt(d), s * (r0 + d));
      uv.push(len / uScale, (d - rows[0]) / (rows[R - 1] - rows[0]));
      if (colorAt) { const k = colorAt(d); col.push(k.r, k.g, k.b); }
    }
    if (i < N) {
      for (let r = 0; r < R - 1; r++) {
        const a0 = i * R + r;
        idx.push(a0, a0 + R, a0 + 1, a0 + 1, a0 + R, a0 + R + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colorAt) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) g.attributes.normal.array.forEach((_, i, arr) => { if (i % 3 === 1) arr[i] = 1; });
  return g;
}

// 섬을 한 바퀴 두르는 띠들을 해안선을 따라 조각내서, 화면 밖·둥근 지평선 너머 조각은 안 그린다 (통째로 두면 바다가 안 보이는 광장에서도 늘 삼각형 3만).
// 꼭짓점은 함께 쓰고 삼각형만 나눈다. strips: [[띠, 재질]] — 한 번에 준 띠끼리는 둘레 공도 함께 써서, 투명한 것이 겹치는 차례가 늘 준 차례 그대로다
const SEA_PARTS = 16; // shoreStrip 의 N 을 나누어떨어지게
function addShore(group, strips) {
  const v = new THREE.Vector3();
  for (let k = 0; k < SEA_PARTS; k++) {
    const box = new THREE.Box3();
    const meshes = strips.map(([geo, mat]) => {
      const n = geo.index.count / SEA_PARTS, g = new THREE.BufferGeometry();
      for (const name in geo.attributes) g.setAttribute(name, geo.attributes[name]);
      g.setIndex(new THREE.BufferAttribute(geo.index.array.slice(k * n, (k + 1) * n), 1));
      for (const i of g.index.array) box.expandByPoint(v.fromBufferAttribute(geo.attributes.position, i));
      return new THREE.Mesh(g, mat);
    });
    for (const mesh of meshes) group.add(cullMesh(mesh, 3, box.getBoundingSphere(new THREE.Sphere())));
  }
}

// ── 파도·물거품은 그림을 밀어 움직이는 대신 화면 셰이더로 그린다 ──
// 해안선을 따라(u, m) 구간마다 파도 박자가 달라서, 온 바닷가가 한꺼번에 똑같이 움직이지 않는다
const SEA_GLSL = `
uniform float uTime;
float seaHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float seaNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(seaHash(i), seaHash(i + vec2(1.0, 0.0)), f.x), mix(seaHash(i + vec2(0.0, 1.0)), seaHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// 이 자리 파도의 박자 (0→1 이 한 번): 0 에서 파도가 바닷가에 닿아 물거품이 모래 위로 올라오기 시작한다
float seaPhase(float u) {
  return fract(uTime * 0.11 + seaNoise(vec2(u * 0.06, 0.0)) * 3.0 + seaNoise(vec2(u * 0.17, 5.0)) * 0.6);
}`;
const WHITE_1PX = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
WHITE_1PX.needsUpdate = true;
// 둥근 지평선이 적용된 기본 재질에, 색·투명도를 직접 계산하는 조각을 끼워 넣는다 (vMapUv: x=해안선 따라 m, y=띠 안쪽→바깥 0→1)
function seaShader(key, body) {
  const m = basic(0xffffff, { map: WHITE_1PX, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const curve = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    curve(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${SEA_GLSL}`)
      .replace('#include <map_fragment>', body);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

// 윤슬: 햇빛이 물 위에서 반짝이는 작은 별빛. 하나씩 깜빡인다 (그림 없이 셰이더로, 물 한 곳에 그리기 1번)
// sx·sy: 도형 uv 한 칸에 별빛 칸이 몇 개 들어가나 (별빛 칸 하나가 약 0.8m 가 되게) · flow: 물살 따라 흐르는 빠르기
// fade: 가장자리에서 옅어지는 꼴 ('band' 띠의 양쪽 가 · 'shore' 바닷가에서 먼바다로 · 'disc' 둥근 못의 둘레)
// 밝기는 햇빛을 따라간다 (CLOUD_SHADE: 맑은 낮 1 · 흐린 날·밤 0 에 가깝게): 마을 update 가 장면마다 맞춘다
const GLINTS = [];
export function glintMaterial(key, sx, sy, flow = 0, fade = 'band') {
  const edge = fade === 'disc' ? '1.0 - smoothstep(0.36, 0.47, length(vMapUv - 0.5))'
    : fade === 'shore' ? 'smoothstep(0.0, 0.12, vMapUv.y) * (1.0 - smoothstep(0.55, 1.0, vMapUv.y))'
      : 'smoothstep(0.0, 0.18, vMapUv.y) * smoothstep(1.0, 0.82, vMapUv.y)';
  const m = seaShader(key, `
    vec2 gp = vec2(vMapUv.x * ${sx.toFixed(2)} - uTime * ${flow.toFixed(2)}, vMapUv.y * ${sy.toFixed(2)});
    vec2 gi = floor(gp);
    float gh = seaHash(gi);
    vec2 gq = fract(gp) - 0.5 - (vec2(seaHash(gi + 1.7), seaHash(gi + 3.1)) - 0.5) * 0.5;
    float gOn = smoothstep(0.1, 0.9, sin(uTime * (1.6 + gh * 2.4) + gh * 40.0)) * step(0.45, seaHash(gi + 7.3));
    float gStar = (1.0 - smoothstep(0.0, 0.01, abs(gq.x * gq.y))) * smoothstep(0.34, 0.04, length(gq)) + smoothstep(0.13, 0.05, length(gq));
    float gEdge = ${edge};
    diffuseColor = vec4(1.0, 0.98, 0.9, clamp(gStar, 0.0, 1.0) * gOn * gEdge * diffuseColor.a);
  `);
  GLINTS.push(m);
  return m;
}

function buildSea(group) {
  // 바닷물: 해안선 가까이는 맑은 청록, 멀어질수록 짙은 파랑. 해안선 조금 안쪽(모래 밑)에서 시작해 수평선까지
  const SHALLOW = new THREE.Color(0x7fd8d0);
  const MID = new THREE.Color(0x4fb3dd);
  const DEEP = new THREE.Color(0x2f7fc4);
  const c = new THREE.Color();
  const seaColor = (d) => (d < 8 ? c.copy(SHALLOW).lerp(MID, THREE.MathUtils.clamp(d / 8, 0, 1)) : c.copy(MID).lerp(DEEP, THREE.MathUtils.clamp((d - 8) / 22, 0, 1)));
  addShore(group, [[shoreStrip([-2, 0, 2, 4, 7, 11, 18, 30, 60, 120, 220], SEA_Y, 6, seaColor), noSnow(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }))]]);
  // 물결 반짝임: 강과 같은 물살 무늬를 바다 위에 옅게 겹쳐 천천히 일렁이게
  const glint = flowTexture(13, 30);
  glint.repeat.set(1, 3);
  const shine = [shoreStrip([0, 6, 14, 30], SEA_Y + 0.005, 9), basic(0xffffff, {
    map: glint, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide,
  })];
  // 밀려오는 파도: 먼바다에서 부드러운 물마루가 생겨 바닷가로 다가올수록 느려지고 하얗게 부서지다가,
  // 바닷가에 닿는 순간(박자 0) 물거품이 모래 위로 올라온다. 물마루는 군데군데 끊겨 있다
  const W0 = 0.5;
  const W1 = 14;
  const waves = [shoreStrip([W0, 1, 1.6, 2.4, 3.4, 4.6, 6, 7.6, 9.4, 11.5, W1], SEA_Y + 0.008, 1), seaShader('sea-waves', `
    float u = vMapUv.x;
    float d = mix(${W0.toFixed(1)}, ${W1.toFixed(1)}, vMapUv.y);
    float c = seaPhase(u);
    float a = 0.0;
    for (int k = 0; k < 2; k++) {
      float ck = fract(c + float(k) * 0.5);
      float D = 0.8 + 12.0 * pow(1.0 - ck, 1.5); // 바닷가에 가까울수록 느려짐
      float band = exp(-pow((d - D) / (0.28 + 0.25 * (1.0 - ck)), 2.0));
      float broken = smoothstep(0.3, 0.7, seaNoise(vec2(u * 0.7, float(k) * 7.0 + floor(uTime * 0.11 + float(k) * 0.5) * 3.0)));
      float white = smoothstep(9.0, 2.0, D); // 다가올수록 하얗게 부서짐
      a += band * (0.18 + 0.55 * white) * mix(0.35, 1.0, broken);
    }
    a *= smoothstep(0.5, 1.4, d) * (1.0 - smoothstep(9.0, 13.5, d));
    diffuseColor = vec4(vec3(1.0), clamp(a, 0.0, 0.9) * diffuseColor.a);
  `)];
  // 해안선 물거품: 파도가 닿으면 모래 위로 빠르게 올라왔다가 천천히 빠져나간다.
  // 앞 가장자리는 레이스처럼 들쭉날쭉하고, 그 뒤로 얇은 물막이 모래를 덮어 젖은 듯 반짝인다
  // (모래 위로 올라오므로 띠 높이는 땅 높이를 따라간다: 땅은 해안선 0.5m 안쪽부터 바다 쪽으로 내려감)
  const S0 = -2.6;
  const S1 = 2.0;
  const groundAt = (d) => -0.8 * THREE.MathUtils.clamp((0.5 + d) / 4, 0, 1);
  const surfRows = [];
  for (let d = S0; d <= S1 + 1e-6; d += 0.3) surfRows.push(+d.toFixed(2));
  const surf = [shoreStrip(surfRows, (d) => Math.max(groundAt(d) + 0.025, SEA_Y + 0.012), 1), seaShader('sea-surf', `
    float u = vMapUv.x;
    float d = mix(${S0.toFixed(1)}, ${S1.toFixed(1)}, vMapUv.y);
    float c = seaPhase(u);
    float up = smoothstep(0.0, 0.28, c); // 빠르게 올라옴
    float down = smoothstep(0.28, 1.0, c); // 천천히 빠짐
    float reach = -1.2 - 0.9 * seaNoise(vec2(u * 0.05, floor(uTime * 0.11) * 1.7)); // 파도마다 올라오는 높이가 다름
    float front = mix(mix(0.7, reach, up), 0.7, down);
    front += (seaNoise(vec2(u * 1.4, uTime * 0.25)) - 0.5) * 0.4; // 들쭉날쭉한 앞 가장자리
    float lace = seaNoise(vec2(u * 7.0, d * 5.0 + uTime * 0.6));
    float edge = smoothstep(front - 0.04, front + 0.1, d);
    float body = 1.0 - smoothstep(front + 0.2, front + 0.75 + lace * 0.5, d);
    float strength = mix(1.0, 0.3, down); // 빠질 때는 거품이 흩어져 옅어짐
    float foam = edge * body * (0.45 + 0.55 * lace) * strength;
    float sheet = edge * (1.0 - smoothstep(0.4, ${S1.toFixed(1)}, d)) * 0.3; // 물막 (바다 쪽으로 갈수록 바다와 섞임)
    vec3 col = mix(vec3(0.6, 0.87, 0.85), vec3(1.0), clamp(foam * 1.6, 0.0, 1.0));
    float a = clamp(foam + sheet, 0.0, 0.92) * (1.0 - smoothstep(1.4, ${S1.toFixed(1)}, d));
    diffuseColor = vec4(col, a * diffuseColor.a);
  `)];
  // 윤슬: 바닷가 가까운 물 위 (12m 까지)
  const stars = [shoreStrip([0.3, 5, 12], SEA_Y + 0.006, 1), glintMaterial('sea-glint', 0.9, 10.5, 0, 'shore')];
  addShore(group, [shine, waves, surf, stars]);
  return (t) => {
    glint.offset.set(t * 0.02, t * 0.015);
  };
}

// ── 물고기 ──
// 잡은 물고기 모양: 통통한 몸 + 꼬리 + 지느러미 + 눈 (몸길이는 물고기 크기에 따라 0.35~0.9m)
const fishModelCache = new Map();
export function fishModel(fish) {
  if (!fishModelCache.has(fish.id)) {
    const body = new THREE.Color(fish.color);
    const belly = body.clone().lerp(new THREE.Color(0xffffff), 0.55);
    const fin = body.clone().multiplyScalar(0.8);
    const parts = [
      paint(new THREE.SphereGeometry(0.5, 16, 12).scale(1, 0.46, 0.3), 0xffffff),
      paint(new THREE.ConeGeometry(0.2, 0.3, 4).scale(1, 1, 0.25).rotateZ(Math.PI / 2).translate(-0.6, 0, 0), fin.getHex()),
      paint(new THREE.ConeGeometry(0.12, 0.22, 4).scale(1, 1, 0.25).translate(0.02, 0.27, 0), fin.getHex()),
    ];
    // 위는 몸 색, 배는 밝게
    const g0 = parts[0];
    const pos = g0.attributes.position;
    const col = g0.attributes.color;
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      c.copy(belly).lerp(body, THREE.MathUtils.clamp(pos.getY(i) / 0.12 + 0.6, 0, 1));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    for (const z of [0.13, -0.13]) {
      parts.push(paint(new THREE.SphereGeometry(0.06, 8, 6).translate(0.3, 0.05, z), 0xffffff));
      parts.push(paint(new THREE.SphereGeometry(0.035, 8, 6).translate(0.32, 0.05, z * 1.18), 0x2b2b2b));
    }
    const len = 0.35 + fish.size * 0.25;
    const g = mergeGeometries(parts.map((p) => p.toNonIndexed())).scale(len, len, len);
    fishModelCache.set(fish.id, g);
  }
  const mesh = new THREE.Mesh(fishModelCache.get(fish.id), vertexColorToon);
  addOutline(mesh, 0.012);
  return mesh;
}

// 물고기 그림자 윤곽 (위에서 본 모양, 몸길이 1, 머리가 +x): 둥근 머리 → 꼬리 쪽으로 가늘어지는 몸 → 갈라진 꼬리지느러미 + 가슴지느러미
function fishShadowShape() {
  const sh = new THREE.Shape();
  sh.moveTo(0.5, 0);
  sh.bezierCurveTo(0.5, 0.11, 0.33, 0.175, 0.12, 0.175);
  sh.bezierCurveTo(-0.08, 0.17, -0.22, 0.09, -0.31, 0.045);
  sh.lineTo(-0.5, 0.18); // 꼬리 위 갈래
  sh.quadraticCurveTo(-0.43, 0.0, -0.5, -0.18); // 꼬리 가운데 오목
  sh.lineTo(-0.31, -0.045);
  sh.bezierCurveTo(-0.22, -0.09, -0.08, -0.17, 0.12, -0.175);
  sh.bezierCurveTo(0.33, -0.175, 0.5, -0.11, 0.5, 0);
  const fins = [1, -1].map((side) => {
    const f = new THREE.Shape();
    f.moveTo(0.22, 0.15 * side);
    f.quadraticCurveTo(0.12, 0.3 * side, 0.02, 0.27 * side);
    f.quadraticCurveTo(0.1, 0.2 * side, 0.12, 0.15 * side);
    return f;
  });
  // 평면(x, y) → 땅 위(x, z)
  return new THREE.ShapeGeometry([sh, ...fins], 10).rotateX(-Math.PI / 2);
}

// 물속을 지나가는 물고기 그림자: 강에서는 물살을 따라 오가고, 바다에서는 바닷가와 나란히 헤엄친다 (학생마다 따로)
// 휙 나아갔다가 미끄러지듯 쉬기를 되풀이하고, 헤엄칠 때는 몸 뒤쪽과 꼬리가 좌우로 살랑인다.
// 그림자 크기는 그 물에 사는 물고기 크기를 희귀도 비율대로 따른다 (큰 그림자는 드물다).
// 찌가 입 앞에 떨어지면 알아채고 다가온다: notice 로 찾고, take 로 잠시 빼서 찌로 데려가고(buildLure), release 로 다른 곳에서 다시 나타난다
function buildFishShadows(group) {
  const rand = seeded(61);
  const base = fishShadowShape();
  const inner = basic(0x123246, { transparent: true, opacity: 0.32, depthWrite: false });
  const outer = basic(0x123246, { transparent: true, opacity: 0.1, depthWrite: false }); // 물에 번진 듯한 가장자리
  const fish = [];
  const make = (kind, y, pond = null) => { // pond: 고인 물 { x, z, r } (들판 연못·숲속 호수)
    const parts = [[inner, 1], [outer, 1.18]].map(([mat, k]) => {
      const m = new THREE.Mesh(base.clone(), mat);
      m.userData.k = k;
      m.position.y = y - (k > 1 ? 0.001 : 0);
      group.add(m);
      return m;
    });
    const f = { kind, pond, parts, base: base.attributes.position.array.slice(), ph: rand() * 6, wag: 0, x: 0, z: 0, hx: 1, hz: 0, away: 0 };
    spawn(f);
    return f;
  };
  // 새로 나타나기: 크기를 정하고 물속 아무 데나 둔다
  function spawn(f) {
    f.len = shadowLen(rollFish(f.kind, rand).size) * (0.92 + rand() * 0.16);
    for (const m of f.parts) m.scale.setScalar(f.len * m.userData.k);
    if (f.pond) {
      f.a = rand() * Math.PI * 2;
      f.d = 0.8 + rand() * (f.pond.r - 1.4); // 연못 가운데에서 떨어진 거리
      f.v = (rand() < 0.5 ? -1 : 1) * (0.2 + rand() * 0.25);
    } else if (f.kind === 'river') {
      f.rx = (rand() * 2 - 1) * (HALF + 2);
      f.off = (rand() * 2 - 1) * 1.1;
      f.v = (rand() < 0.5 ? -1 : 1) * (0.22 + rand() * 0.3); // 느긋하게 (m/초)
    } else {
      f.a = rand() * Math.PI * 2;
      // 대부분 바닷가에서 살짝 떨어진 곳(1.6~3.4m: 모래사장에서 던진 찌가 입 앞에 오기 좋은 거리), 열에 하나는 먼바다
      f.d = rand() < 0.1 ? 5 + rand() * 4 : 1.6 + rand() * 1.8;
      f.v = (rand() < 0.5 ? -1 : 1) * (0.25 + rand() * 0.35);
    }
  }
  for (let i = 0; i < 72; i++) fish.push(make('river', -0.045)); // 강 1m 에 0.3마리: 찌를 던지고 보통 10초 안팎이면 온다 (36마리일 때는 20초쯤)
  for (let i = 0; i < 140; i++) fish.push(make('sea', SEA_Y + 0.003)); // 섬 둘레가 길어서 넉넉히
  for (let i = 0; i < 7; i++) fish.push(make('river', -0.06, FIELD_POND)); // 들판 연못 (민물고기, 물 높이 -0.07 바로 위)
  for (const l of LAKES) for (let i = 0; i < Math.round(l.r * 0.9); i++) fish.push(make('river', -0.06, { x: l.x, z: l.z, r: l.r * 0.85 })); // 숲속 호수 (민물고기)
  for (const sp of FOREST_SPRINGS) for (let i = 0; i < 5; i++) fish.push(make('creek', 0.012, { x: sp.x, z: sp.z, r: sp.water })); // 깊은 숲 샘 (계곡 물고기, 물은 땅에 칠한 색이라 땅 바로 위)
  for (const p of SWAMP_MAP.pools) for (let i = 0; i < 4; i++) fish.push(make('swamp', 0.012, { x: p.x, z: p.z, r: p.r * 0.85 })); // 안개 늪 웅덩이 (늪 물고기, 숲 샘처럼 땅에 칠한 물)
  for (const o of OASES) for (let i = 0; i < 14; i++) fish.push(make('oasis', 0.03, { x: o.x, z: o.z, r: o.water * 0.88 })); // 사막 오아시스 (넓어서 6마리일 때는 입질까지 40초쯤 걸렸다)
  const showFish = (f, on) => { for (const m of f.parts) m.visible = on; };
  return {
    // 찌(bx, bz)를 입 앞에 둔 물고기 (입에서 NOTICE.dist 안, 헤엄치는 방향에서 NOTICE.angle 안) 중 가장 가까운 것
    notice(where, bx, bz) {
      const cos = Math.cos((NOTICE.angle * Math.PI) / 180);
      let best = null;
      let bestD = NOTICE.dist;
      for (const f of fish) {
        if (f.kind !== where || f.taken || f.away > 0) continue;
        const mx = f.x + f.hx * f.len * 0.5;
        const mz = f.z + f.hz * f.len * 0.5;
        const vx = bx - mx;
        const vz = bz - mz;
        const d = Math.hypot(vx, vz);
        if (d < bestD && (vx * f.hx + vz * f.hz) / (d || 1) > cos) { bestD = d; best = f; }
      }
      return best && { fish: best, x: best.x, z: best.z, hx: best.hx, hz: best.hz, len: best.len };
    },
    take(f) { f.taken = true; showFish(f, false); },
    // 낚시가 끝나면 그 물고기는 잠시 뒤 다른 곳에서 다시 나타난다
    release(f) { f.taken = false; f.away = 4; spawn(f); showFish(f, false); },
    update(dt, t) {
      const { x: cx, y: cz } = CURVE.center;
      for (const f of fish) {
        if (f.taken) continue;
        if ((f.x - cx) ** 2 + (f.z - cz) ** 2 > FISH_FAR * FISH_FAR) { // 안 보이는 먼 물고기는 멈춰 둔다 (맵 전체 물고기를 매 장면 움직이던 것)
          // 숨기기도 해야 한다: 처음부터 멀었거나 멀어진 물고기가 보이는 채로 남아, 들판에 가 있어도 마을 물고기 370조각을 화면마다 검사·그렸다
          if (f.parts[0].visible) showFish(f, false);
          continue;
        }
        if (f.away > 0) { f.away -= dt; if (f.away <= 0) showFish(f, true); continue; }
        // 휙 → 스르르: 빠르기가 박자에 맞춰 오르내린다
        const burst = 0.45 + 0.8 * Math.max(0, Math.sin(t * 1.1 + f.ph)) ** 2;
        const step = f.v * burst * dt;
        f.wag += dt * (3 + 6 * burst);
        if (f.pond) {
          // 연못: 가운데를 빙빙 돌며, 거리가 천천히 들쭉날쭉
          const r = f.d + Math.sin(t * 0.3 + f.ph) * 0.4;
          f.a += step / r;
          f.x = f.pond.x + Math.cos(f.a) * r;
          f.z = f.pond.z + Math.sin(f.a) * r;
          f.hx = -Math.sin(f.a) * Math.sign(f.v);
          f.hz = Math.cos(f.a) * Math.sign(f.v);
        } else if (f.kind === 'river') {
          // 물살 따라 오가다가 강 끝(바다)에 가까워지면 돌아선다
          f.rx += step;
          if (Math.abs(f.rx) > HALF + 2) { f.v = -f.v; f.rx = Math.sign(f.rx) * (HALF + 2); }
          f.x = f.rx;
          f.z = riverCenterZ(f.x) + f.off + Math.sin(t * 0.4 + f.ph) * 0.5;
          const hz = Math.cos(t * 0.4 + f.ph) * 0.2 * Math.sign(f.v);
          const h = Math.hypot(1, hz);
          f.hx = Math.sign(f.v) / h;
          f.hz = hz / h;
        } else {
          // 바다 물고기: 머리를 모래사장(섬 안쪽) 쪽으로 두고, 바닷가로 천천히 다가왔다 물러났다 한다.
          // 바닷가를 따라서는 조금씩만 옮겨 가고, 머리 방향은 좌우로 살짝(±20°)씩 흔들린다
          const c = Math.cos(f.a);
          const sn = Math.sin(f.a);
          const r = islandRadius(shoreN(c, sn), c, sn) + Math.max(1.2, f.d + Math.sin(t * 0.25 + f.ph) * 0.6); // 바닷가에서 1.2m 안으로는 오지 않음
          f.a += (step * 0.25) / r;
          f.x = Math.cos(f.a) * r;
          f.z = Math.sin(f.a) * r;
          const yaw = Math.sin(t * 0.2 + f.ph * 2) * 0.35;
          f.hx = -c * Math.cos(yaw) + sn * Math.sin(yaw);
          f.hz = -sn * Math.cos(yaw) - c * Math.sin(yaw);
        }
        // 보이는 거리(둥근 지평선) 밖이면 숨기고 몸 휘기 계산도 건너뛴다: 마을이 넓어 물고기 대부분이 멀리 있다
        const near = Math.hypot(f.x - CURVE.center.x, f.z - CURVE.center.y) < VIEW.reach + 4;
        if (f.parts[0].visible !== near) showFish(f, near);
        if (!near) continue;
        // 몸 휘기: 머리는 거의 그대로, 뒤로 갈수록 크게 좌우로 (꼬리 끝이 가장 많이)
        const amp = 0.05 + 0.07 * burst;
        for (const m of f.parts) {
          const pos = m.geometry.attributes.position;
          const arr = pos.array;
          for (let i = 0; i < arr.length; i += 3) {
            const bx = f.base[i];
            const back = Math.max(0, 0.2 - bx);
            arr[i + 2] = f.base[i + 2] + Math.sin(f.wag - bx * 5) * amp * back * back * 2.2;
          }
          pos.needsUpdate = true;
          m.position.x = f.x;
          m.position.z = f.z;
          m.rotation.y = -Math.atan2(f.hz, f.hx) + Math.sin(f.wag) * 0.06;
        }
      }
    },
  };
}

// 찌로 다가오는 물고기: 그림자가 헤엄쳐 와서 찌 앞에 멈추고, 정해진 때마다 입으로 찌를 톡톡 건드리다가 덥석 문다
// start 로 흐름(던진 때부터 ms)을 받아 스스로 움직이고, end('caught'·'flee') 로 끝낸다
function buildLure(group) {
  const base = fishShadowShape();
  const basePos = base.attributes.position.array.slice();
  const mats = [basic(0x123246, { transparent: true, opacity: 0.38, depthWrite: false }), basic(0x123246, { transparent: true, opacity: 0.13, depthWrite: false })];
  const parts = mats.map((mat, i) => {
    const m = new THREE.Mesh(base.clone(), mat);
    m.userData.k = i ? 1.18 : 1;
    m.visible = false;
    group.add(m);
    return m;
  });
  let L = null;
  const bump = (x, w) => Math.exp(-((x / w) ** 2));
  const show = (on) => { for (const m of parts) m.visible = on; };
  return {
    // bx,bz: 찌 자리 · dx,dz: 캐릭터에서 찌 쪽 방향 · y: 물 높이 · len: 몸길이(m) · t0: 던진 때(performance.now)
    // from: 찌를 알아챈 물고기 { x, z, hx, hz } — 그 자리에서 찌 쪽으로 돌아 헤엄쳐 온다
    // 알아챈 순간 시작 (톡톡·덥석 때는 서버가 정해 setTimeline 으로 나중에 들어온다)
    start({ bx, bz, y, len, from, t0 }) {
      const sx = from.x;
      const sz = from.z;
      let hx = bx - sx;
      let hz = bz - sz;
      const h = Math.hypot(hx, hz) || 1;
      hx /= h;
      hz /= h;
      const gap = len * 0.5 + 0.1; // 몸 가운데에서 입까지
      // 알아챈 뒤 멈칫: 원래 가던 쪽으로 조금 미끄러지며 속도를 줄인다 (그 끝에서 찌 쪽으로 헤엄쳐 옴)
      const gx = sx + from.hx * 0.25;
      const gz = sz + from.hz * 0.25;
      let ax = bx - gx;
      let az = bz - gz;
      const ah = Math.hypot(ax, az) || 1;
      ax /= ah;
      az /= ah;
      L = { bx, bz, hx: ax, hz: az, fhx: from.hx, fhz: from.hz, sx, sz, gx, gz, rx: bx - ax * (gap + 0.16), rz: bz - az * (gap + 0.16), y, len, t0, nibbles: [], bite: Infinity, wag: 0, flee: 0, fade: 1, px: sx, pz: sz };
      for (const m of parts) { m.scale.setScalar(len * m.userData.k); m.position.y = y - (m.userData.k > 1 ? 0.001 : 0); m.material.opacity = m.userData.k > 1 ? 0.13 : 0.38; }
      show(false);
    },
    end(kind) {
      if (!L) return;
      if (kind === 'caught') { L = null; show(false); } else L.flee = performance.now();
    },
    // 서버가 정한 톡톡·덥석 때 (performance.now 기준 ms)
    setTimeline(nibbles, bite) { if (L) { L.nibbles = nibbles; L.bite = bite; } },
    update(dt) {
      if (!L) return;
      const now = performance.now();
      const tau = now - L.t0;
      show(true);
      let x;
      let z;
      let amp = 0.06;
      if (L.flee) {
        // 놀라서 휙 도망가며 흐려진다
        const f = (now - L.flee) / 1000;
        L.px -= L.hx * 5 * dt;
        L.pz -= L.hz * 5 * dt;
        x = L.px;
        z = L.pz;
        amp = 0.14;
        L.fade = Math.max(0, 1 - f / 0.7);
        if (L.fade <= 0) { L = null; show(false); return; }
      } else {
        // 1) 멈칫: 가던 쪽으로 미끄러지며 느려지고 찌 쪽으로 돈다 → 2) 천천히 헤엄쳐 와서 찌 앞에 멈춘다
        // → 3) 톡톡 때마다 입을 찌에 천천히 댔다 떼고 → 4) 덥석 물면 앞으로 쑥
        const h = Math.min(1, tau / HESITATE_MS);
        const he = 1 - (1 - h) * (1 - h); // 처음엔 미끄러지다 멈춤
        const a = Math.max(0, Math.min(1, (tau - HESITATE_MS) / (FISH_APPROACH_MS - HESITATE_MS)));
        const e = a * a * (3 - 2 * a);
        const now0 = now;
        let push = 0;
        for (const t of L.nibbles) push = Math.max(push, 0.16 * bump(now0 - t, NIBBLE_MS));
        if (now0 >= L.bite) push = 0.16 + 0.06 * Math.min(1, (now0 - L.bite) / 160);
        const idle = a >= 1 && now0 < L.bite ? Math.sin(tau / 520) * 0.03 : 0;
        const ox = L.sx + (L.gx - L.sx) * he;
        const oz = L.sz + (L.gz - L.sz) * he;
        x = ox + (L.rx - ox) * e + L.hx * (push + idle);
        z = oz + (L.rz - oz) * e + L.hz * (push + idle);
        L.px = x;
        L.pz = z;
        amp = tau < HESITATE_MS ? 0.05 : a < 1 ? 0.08 : now0 >= L.bite ? 0.16 : 0.035 + push * 0.3;
      }
      L.wag += dt * (5 + amp * 60);
      for (const m of parts) {
        const pos = m.geometry.attributes.position;
        const arr = pos.array;
        for (let i = 0; i < arr.length; i += 3) {
          const bx = basePos[i];
          const back = Math.max(0, 0.2 - bx);
          arr[i + 2] = basePos[i + 2] + Math.sin(L.wag - bx * 5) * amp * back * back * 2.2;
        }
        pos.needsUpdate = true;
        m.position.x = x;
        m.position.z = z;
        // 처음엔 헤엄치던 방향 → 멈칫하는 동안 찌 쪽으로 천천히 돌아선다
        const tk = Math.min(1, tau / HESITATE_MS);
        const turn = L.flee ? 1 : tk * tk * (3 - 2 * tk);
        const tx = L.fhx + (L.hx - L.fhx) * turn;
        const tz = L.fhz + (L.hz - L.fhz) * turn;
        m.rotation.y = -Math.atan2(tz, tx);
        m.material.opacity = (m.userData.k > 1 ? 0.13 : 0.38) * L.fade;
      }
    },
  };
}
const FISH_APPROACH_MS = FISH_APPROACH * 1000;
const HESITATE_MS = LURE_HESITATE * 1000;

// ── 곤충 ──
// 모양: 몸·머리·다리는 하나로 합치고, 날개는 따로 두어 펄럭인다. 길이 약 0.1~0.2m (보이게 조금 크게)
const bugModelCache = new Map();
function bugParts(b) {
  const C = new THREE.Color(b.color);
  const C2 = new THREE.Color(b.color2);
  const body = [];
  const wings = []; // [geometry, color, opacity, 왼쪽(-1)·오른쪽(1)]
  const add = (g, c) => body.push(tint(g, c.getHex ? c.getHex() : c));
  const leg = (x, z, side, len = 0.045) => add(new THREE.CylinderGeometry(0.004, 0.004, len, 4).rotateZ(side * 1.1).translate(x, -0.012, z * side), 0x2b2b2b);
  switch (b.model) {
    case 'butterfly':
      add(new THREE.CapsuleGeometry(0.009, 0.07, 4, 8).rotateZ(Math.PI / 2), 0x2b2b2b);
      add(new THREE.SphereGeometry(0.012, 8, 6).translate(0.045, 0, 0), 0x2b2b2b);
      for (const side of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.0012, 0.0012, 0.04, 3).rotateX(side * 0.5).rotateZ(-0.6).translate(0.06, 0.016, side * 0.01), 0x2b2b2b);
        wings.push([new THREE.CircleGeometry(0.055, 14).scale(1, 0.85, 1).rotateX(-Math.PI / 2).translate(0.012, 0, 0.05), C, 1, side]);
        wings.push([new THREE.CircleGeometry(0.04, 12).scale(1.1, 0.8, 1).rotateX(-Math.PI / 2).translate(-0.03, 0, 0.038), C2, 1, side]);
      }
      break;
    case 'dragonfly':
      add(new THREE.CylinderGeometry(0.006, 0.004, 0.14, 6).rotateZ(Math.PI / 2).translate(-0.05, 0, 0), b.color);
      add(new THREE.SphereGeometry(0.012, 8, 6).scale(1.3, 1, 1).translate(0.03, 0, 0), b.color);
      add(new THREE.SphereGeometry(0.013, 8, 6).translate(0.05, 0.004, 0), 0x2b2b2b);
      for (const side of [-1, 1]) {
        wings.push([new THREE.CircleGeometry(0.05, 10).scale(0.32, 1, 1).rotateX(-Math.PI / 2).rotateY(-0.25).translate(0.02, 0.006, 0.05), C2, 0.55, side]);
        wings.push([new THREE.CircleGeometry(0.045, 10).scale(0.32, 1, 1).rotateX(-Math.PI / 2).rotateY(0.25).translate(-0.005, 0.006, 0.045), C2, 0.55, side]);
      }
      break;
    case 'bee':
      for (let k = 0; k < 4; k++) add(new THREE.SphereGeometry(0.02 - k * 0.002, 10, 8).scale(0.7, 1, 1).translate(-k * 0.014, 0, 0), k % 2 ? b.color2 : b.color);
      add(new THREE.SphereGeometry(0.013, 8, 6).translate(0.022, 0.002, 0), 0x2b2b2b);
      for (const side of [-1, 1]) wings.push([new THREE.CircleGeometry(0.022, 10).scale(1.3, 0.7, 1).rotateX(-Math.PI / 2).translate(-0.005, 0.02, 0.022), new THREE.Color(0xf4fbff), 0.6, side]);
      break;
    case 'hopper':
      add(new THREE.CapsuleGeometry(0.011, 0.06, 4, 8).rotateZ(Math.PI / 2).translate(-0.005, 0.012, 0), b.color);
      add(new THREE.SphereGeometry(0.013, 8, 6).scale(1.1, 1.2, 1).translate(0.042, 0.016, 0), b.color);
      for (const side of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.004, 0.003, 0.06, 4).rotateZ(-0.9).rotateX(side * 0.25).translate(-0.02, 0.022, side * 0.016), b.color2);
        add(new THREE.CylinderGeometry(0.0025, 0.002, 0.055, 4).rotateZ(0.9).rotateX(side * 0.25).translate(-0.035, 0.0, side * 0.02), b.color2);
        leg(0.025, 0.014, side, 0.03);
      }
      break;
    case 'cicada':
      add(new THREE.SphereGeometry(0.022, 10, 8).scale(1.6, 0.8, 1).translate(-0.01, 0, 0), b.color);
      add(new THREE.SphereGeometry(0.016, 8, 6).scale(0.7, 0.8, 1.4).translate(0.03, 0.002, 0), b.color);
      for (const side of [-1, 1]) {
        add(new THREE.SphereGeometry(0.006, 6, 4).translate(0.034, 0.008, side * 0.018), 0xcfe8d8);
        wings.push([new THREE.CircleGeometry(0.048, 10).scale(1, 0.42, 1).rotateX(-Math.PI / 2).rotateY(side * 0.25).translate(-0.03, 0.016, side * 0.015), C2, 0.55, side]);
      }
      break;
    case 'rhino':
    case 'stag':
    case 'ladybug':
    case 'goldbeetle': {
      const long = b.model === 'rhino' ? 1.35 : b.model === 'stag' ? 1.25 : 1;
      add(new THREE.SphereGeometry(0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(long, 0.75, 0.9), b.color);
      add(new THREE.SphereGeometry(0.014, 8, 6).scale(1, 0.8, 1).translate(0.035 * long, 0.004, 0), b.model === 'ladybug' ? 0x1d1d1d : b.color2);
      add(new THREE.CylinderGeometry(0.0012, 0.0012, 0.06 * long, 4).rotateZ(Math.PI / 2).translate(0, 0.018, 0), 0x1d1d1d); // 딱지날개 가운데 줄
      if (b.model === 'ladybug') {
        for (const [x, z] of [[0.008, 0.012], [-0.012, 0.014], [0.008, -0.012], [-0.012, -0.014], [-0.002, 0]]) add(new THREE.CircleGeometry(0.0055, 8).rotateX(-Math.PI / 2).translate(x, 0.0225, z), 0x1d1d1d);
      }
      if (b.model === 'rhino') add(new THREE.CylinderGeometry(0.002, 0.006, 0.05, 6).rotateZ(-0.9).translate(0.065, 0.025, 0), b.color2); // 뿔
      if (b.model === 'stag') for (const side of [-1, 1]) add(new THREE.TorusGeometry(0.02, 0.0035, 5, 10, Math.PI * 0.8).rotateX(-Math.PI / 2).rotateY(side * 0.6).translate(0.055, 0.004, side * 0.012), b.color2); // 큰턱
      for (const side of [-1, 1]) for (const x of [0.018, 0, -0.018]) leg(x * long, 0.022, side);
      break;
    }
  }
  return { body, wings };
}
// 곤충 하나 (THREE.Group): 몸 + 펄럭이는 날개 (userData.wings: [mesh, 쪽]). 머리가 +x
// 같은 종류 곤충은 몸·날개 모양과 재질을 함께 쓴다: 들어올 때 곤충 150마리를 한 장면에 만들면서 마리마다 날개 모양을 복사하고
// 재질을 새로 만들었다 (마을 전체 상태 처리 중 곤충 몫이 빠른 PC에서 10ms, 느린 기기 0.2초쯤). 곤충은 버릴 때 모양·재질을 지우지 않아 함께 써도 된다
export function bugModel(b) {
  if (!bugModelCache.has(b.id)) {
    const { body, wings } = bugParts(b);
    bugModelCache.set(b.id, {
      body: mergeGeometries(body.map((g) => (g.index ? g.toNonIndexed() : g))),
      bodyMat: b.model === 'goldbeetle' ? toon(0xffffff, { vertexColors: true, emissive: 0x3a2a00 }) : vertexColorToon,
      wings: wings.map(([geo, color, opacity, side]) => [geo.clone().scale(1, 1, side),
        basic(color.getHex(), { transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity >= 1 }), side]),
    });
  }
  const { body, bodyMat, wings } = bugModelCache.get(b.id);
  const g = new THREE.Group();
  const scale = 1.25 * b.size;
  const bm = new THREE.Mesh(body, bodyMat);
  addOutline(bm, 0.004);
  g.add(bm);
  g.userData.wings = wings.map(([geo, mat, side]) => {
    const pivot = new THREE.Group(); // 몸 가운데 축을 따라 펄럭임
    const m = new THREE.Mesh(geo, mat);
    pivot.add(m);
    g.add(pivot);
    return [pivot, side];
  });
  g.scale.setScalar(scale);
  return g;
}

// 마을의 곤충들: 서버가 보내는 자리로 부드럽게 따라가고, 날 때는 날개를 펄럭인다.
// 나무에 붙은 곤충은 줄기에 배를 대고 머리를 위로. 놀라 날아갈 때(flee)는 위로 휙 날아가며 사라진다
const FISH_FAR = 70; // m: 보는 자리에서 이보다 먼 물고기는 움직이지 않는다 (보이는 거리 밖)
const BUG_FAR = 30; // m: 보는 자리에서 이보다 먼 곤충은 숨긴다
function buildBugs(group) {
  const list = new Map(); // 번호 → { m, b, x, y, z, tx, ty, tz, r, fly, tree, gone }
  // 곤충마다 숨긴 견본 하나: 곤충은 서버가 알려 준 뒤에야 생겨, 없으면 로딩 화면의 셰이더 미리 준비(main.js warmStep)가 날개 재질을 못 본다
  // (2026-12-01 로컬 점검: 꿀벌 반투명 날개가 들어온 뒤에 셰이더를 새로 만듦)
  const samples = new THREE.Group();
  samples.visible = false;
  for (const b of Object.values(BUG_BY_ID)) samples.add(bugModel(b));
  group.add(samples);
  return {
    add(id, b, x, y, z, r, fly) {
      const m = bugModel(b);
      m.position.set(x, y, z);
      group.add(m);
      list.set(id, { m, b, x, y, z, tx: x, ty: y, tz: z, r, fly, gone: 0, ph: Math.random() * 6 });
    },
    set(id, x, y, z, r, fly) {
      const e = list.get(id);
      if (!e) return;
      Object.assign(e, { tx: x, ty: y, tz: z, r, fly });
    },
    // reason: 'fled'·'left' 이면 위로 날아가며 사라지고, 그 밖(잡힘)은 바로 없앤다
    // 잠자리채에 막 걸린 곤충은 서버가 잡았다고 알려 오기 전까지 잠깐 숨겨 둔다 (놓쳤으면 다시 보인다)
    hide(id, on = true) {
      const e = list.get(id);
      if (e) e.hidden = on;
    },
    remove(id, reason) {
      const e = list.get(id);
      if (!e) return;
      if (reason === 'fled' || reason === 'left') e.gone = 0.001;
      else { group.remove(e.m); list.delete(id); }
    },
    update(dt, t) {
      const k = 1 - Math.exp(-10 * dt);
      for (const [id, e] of list) {
        if (e.gone) {
          e.gone += dt;
          e.ty += dt * 2.5;
          e.tx += Math.sin(e.r) * dt * 2;
          e.tz += Math.cos(e.r) * dt * 2;
          e.m.scale.setScalar(1.25 * e.b.size * Math.max(0, 1 - e.gone / 1.2));
          if (e.gone > 1.2) { group.remove(e.m); list.delete(id); continue; }
        }
        e.x += (e.tx - e.x) * k;
        e.y += (e.ty - e.y) * k;
        e.z += (e.tz - e.z) * k;
        // 멀리 있는 곤충은 안 그린다: 손가락만 한데 한 마리에 그리기가 5~6번(몸·외곽선·날개)이고, 맵 전체에 100마리쯤 흩어져 있다
        e.m.visible = !e.hidden && (e.x - CURVE.center.x) ** 2 + (e.z - CURVE.center.y) ** 2 < BUG_FAR * BUG_FAR;
        if (!e.m.visible) continue;
        const flying = e.fly || e.gone;
        const bob = flying && e.b.move === 'fly' ? Math.sin(t * 9 + e.ph) * 0.02 : 0;
        e.m.position.set(e.x, e.y + bob, e.z);
        const tree = e.b.move === 'tree' && !e.gone;
        // 머리(+x)가 바라보는 쪽(r: z 기준 각)을 보게. 나무에 붙으면 배를 줄기에 대고(바깥을 보며) 머리를 위로
        e.m.rotation.set(0, e.r - Math.PI / 2, tree ? Math.PI / 2 : 0, 'YXZ');
        if (tree) e.m.rotation.y = e.r + Math.PI / 2;
        // 날개: 날 때는 빠르게 펄럭, 앉아 있을 때는 천천히 접었다 폈다 (잠자리·매미는 늘 펼침)
        const speed = e.b.model === 'bee' ? 60 : e.b.model === 'dragonfly' ? 40 : flying ? 16 : 1.5;
        const amp = e.b.model === 'dragonfly' || e.b.model === 'cicada' ? (flying ? 0.35 : 0) : flying ? 0.9 : 0.25;
        for (const [pivot, side] of e.m.userData.wings) pivot.rotation.x = side * (Math.sin(t * speed + e.ph) * amp + (e.b.model === 'butterfly' && !flying ? 0.6 : 0));
      }
    },
  };
}

export function buildVillage(scene, { low = false } = {}) {
  const group = new THREE.Group();
  const labels = []; // 둥근 지평선에 맞춰 매 장면 위치를 고칠 이름표
  group.add(buildGround());
  const river = buildRiver();
  group.add(river.group);
  group.add(buildBridge());
  // 들판 나무·바위·꽃도 여기서 그린다(번호가 마을 목록에 이어 붙어 있음): 들판 쪽 칸은 들판에 있을 때만 보이는 fieldPart 에 넣는다
  const fieldPart = new THREE.Group();
  fieldPart.visible = false;
  scene.add(fieldPart);
  fieldPart.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  // 깊은 숲 채집 나무·바위(들판 다음에 붙음)는 숲에 있을 때만 보이는 forestPart 에
  const forestPart = new THREE.Group();
  forestPart.visible = false;
  scene.add(forestPart);
  forestPart.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  // 안개 늪 채집 나무·바위·풀(숲 다음에 붙음)은 늪에 있을 때만 보이는 swampPart 에
  const swampPart = new THREE.Group();
  swampPart.visible = false;
  scene.add(swampPart);
  swampPart.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  // 사막 채집 나무·바위·선인장 열매(맨 뒤에 붙음)는 사막에 있을 때만 보이는 desertPart 에
  const desertPart = new THREE.Group();
  desertPart.visible = false;
  scene.add(desertPart);
  desertPart.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  const into = { add: (m, z = m.boundingSphere.center.z, x = m.boundingSphere.center.x) => (inDesert(x, z) ? desertPart : inSwamp(x, z) ? swampPart : inForest(x, z) ? forestPart : inField(0, z) ? fieldPart : group).add(m) };
  // 구덩이·떨어진 물건·곤충·물고기·찌는 마을·들판 어디서나 보인다
  const live = new THREE.Group();
  scene.add(live);
  live.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  const trees = buildTrees(into);
  const rocks = buildRocks(into);
  const holes = buildHoles(live);
  const plants = buildPlants(live);
  const fossilMarks = buildFossilMarks(live);
  const balloons = buildBalloons(live);
  const shots = buildShots(live);
  const meadow = buildMeadow(into, { low });
  const mushrooms = buildMushrooms(into);
  const plotLabels = {}; // 건물 터 id → 이름표
  const plotSigns = {}; // 안이 있는 건물 터 id → 표지판
  const zoneLabels = {}; // 집 구역 번호 → 푯말
  buildPlots(group, labels, plotLabels, plotSigns, zoneLabels);
  if (PLAZA_PAVED) buildPlaza(group);
  buildLakes(group);
  buildProps(group);
  const sea = buildSea(group);
  const fishShadows = buildFishShadows(live);
  const lure = buildLure(live);
  const bugs = buildBugs(live);
  const drops = buildDrops(live);
  const portal = buildPortal(PORTALS[0]); // 광장 → 들판
  group.add(portal.group, portal.label);
  labels.push(portal.label);
  scene.add(group);
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)

  // 가장 가까운 나무·바위 번호 (reach 안에 없으면 -1)
  const nearest = (list, x, z, reach, skip = null) => {
    let best = -1;
    let bestD = reach;
    list.forEach((o, i) => {
      if (skip?.has(i)) return;
      const d = Math.hypot(o.x - x, o.z - z) - o.r;
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  };

  return {
    group,
    fieldPart,
    forestPart,
    swampPart,
    desertPart,
    labels,
    plotLabels,
    zoneLabels,
    plotSigns,
    size: HALF,
    nearTree: (x, z, reach = 1) => nearest(WORLD.trees, x, z, reach, TREES_DOWN), // 밑동만 남은 나무는 빼고
    nearRock: (x, z, reach = 1) => nearest(WORLD.rocks, x, z, reach, ROCKS_GONE), // 깨뜨린 바위는 빼고
    shakeTree: trees.shake,
    setTreeDown: trees.setDown, // 도끼로 다 베어 쓰러진 나무 (밑동만 남음) · 다시 자람
    setStumpGone: trees.setStumpGone, // 삽으로 밑동까지 파낸 나무
    setFruitLeft: trees.setFruitLeft,
    lure, // 낚시 찌로 다가오는 물고기
    bugs, // 마을의 곤충 (서버 상태를 따라 그림)
    fishShadows, // 돌아다니는 물고기 (찌를 알아채는지 보기)
    // 땅에 떨어진 과일·목재 (k: 떨어진 과일나무 번호, fall: 지금 막 떨어지는 중이면 true,
    // tree: 목재를 찍은 나무 번호 + 1 · 광장 체험용 나무는 -(번호+1)). 과일은 잎 높이에서, 목재는 찍은 줄기에서 툭 튀어나온다
    addDrop(id, item, x, z, k, fall, tree = 0, out = null) {
      let from = null;
      if (fall && out) from = new THREE.Vector3(...out); // 구덩이에서 툭 튀어나옴 (화석)
      else if (fall && tree) {
        const t = tree > 0 ? WORLD.trees[tree - 1] : { ...LIFE_SPOTS[-tree - 1], r: 0.25, s: 0.85 };
        if (t) {
          const d = Math.hypot(x - t.x, z - t.z) || 1;
          from = new THREE.Vector3(t.x + ((x - t.x) / d) * t.r, 0.9 * (t.s ?? 1), t.z + ((z - t.z) / d) * t.r);
        }
      } else if (fall && k >= 0) {
        const t = WORLD.trees[WORLD.fruitTrees[k]];
        if (t) from = new THREE.Vector3(t.x + (x - t.x) * 0.35, 1.9 * t.s, t.z + (z - t.z) * 0.35);
      }
      drops.add(id, item, x, z, from);
    },
    removeDrop: drops.remove,
    shakeRock: rocks.shake,
    setRockGone: rocks.setGone,
    setFlowerStage: (i, g) => { meadow.setStage(i, g); mushrooms.setGone(i, g > 0); }, // 꽃 자리 단계 (0 핀 꽃 · 1 빈 자리 · 2 씨앗 · 3 풀) · 딴 버섯
    holes, // 삽으로 판 구덩이 (서버 상태를 따라 그림)
    plants, // 구덩이에 심은 과일·꽃 (서버 상태를 따라 그림)
    fossilMarks, // 화석 자리 (땅의 금)
    balloons, // 하늘의 선물 풍선
    shots, // 새총 돌멩이
    // 매 장면: 시간(풀잎·구름·물결), 강물 흐름, 맞은 나무·바위 흔들림
    update(dt, t, frustum) {
      TIME.value = t;
      for (const m of GLINTS) m.opacity = CLOUD_SHADE.value * 0.9; // 윤슬 밝기
      cullCells();
      if (group.visible) { // 마을 땅에 붙은 것(강·바다·포탈)은 마을에 있을 때만 (들판·던전에서도 매 장면 돌았다)
        river.update(t);
        sea(t);
        portal.update(t);
      }
      fishShadows.update(dt, t);
      balloons.update(dt);
      shots.update(dt);
      lure.update(dt);
      bugs.update(dt, t);
      drops.update(dt);
      trees.update(dt);
      rocks.update(dt);
      holes.update(dt, frustum);
      plants.update(dt);
    },
  };
}
