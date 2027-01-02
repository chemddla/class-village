// 들판(가명): 숲으로 둘러싸인 넓게 트인 풀밭. 남쪽 포탈에서 흙길이 가운데로 이어지고,
// 서쪽에 작은 연못, 군데군데 키 큰 풀숲·바위·나무, 가운데 풀밭에서 날개콩들이 돌아다닌다.
// 들판 안 나무·바위·꺾는 꽃은 마을 목록(WORLD)에 붙어 village.js 가 그린다 (벌목·바위 깨기·과일·채집이 마을과 똑같이 됨).
// 여기서는 땅·연못·둘레 숲·풀숲·장식 꽃·지형지물(통나무·그루터기·덤불·건초더미·돌탑·바위 언덕·버섯)만 그린다
import * as THREE from 'three';
import { gatherCells } from './gather-cells.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FIELD, FIELD_MAP, FIELD_POND, FIELD_MONSTERS, PORTALS, fieldEdge } from '../../shared/world.js';
import { propMesh, plantBushes } from './props.js';
import { toon, windToon, swayToon, hangToon, reedToon, noSnow, paint, vertexColorToon, addOutline, TREE_LINE, curveDrop, CURVE, VIEW, TREE_TALL, instancedCells, tiled, swapLod, farLines, LOD_NEAR, LOD_FAR, LINES, cullMesh, farHidden } from './materials.js';
import { grained, treeStretch, BIRCH_BARK } from './trees.js';
import { grassTuft, grassTint, bladed } from './grass.js';
import { padGeometry, lotusGeometry, daisyHead, daisyStem, natured } from './nature.js';
import { roundCanopy, pineCanopy, ovalCanopy, trunkGeometry, FAR_SEG, VERY_FAR_SEG, reedClump, seasonLeaves, snowGround, edgeLayer } from './village.js';
import { poolSurface, poolMaterial } from './water.js';
import { buildPortal } from './portal.js';

const MEADOW_A = new THREE.Color(0xbfe08a); // 햇볕 드는 연두 풀밭 (마을보다 밝고 노르스름)
const MEADOW_B = new THREE.Color(0xa3d273);
const FOREST = new THREE.Color(0x6f9e5a); // 숲 바닥
const DIRT = new THREE.Color(0xdcc391); // 흙길
const BANK = new THREE.Color(0xd6c79a); // 연못가
const GATE = PORTALS[1];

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
const noise = (x, z) => (Math.sin(x * 0.31) * Math.cos(z * 0.27) + Math.sin((x - z) * 0.19) * 0.6) * 0.5 + 0.5;
const smooth = THREE.MathUtils.smoothstep;
// 들판 가운데에서 잰 거리와 가장자리까지 남은 거리 (숲 쪽은 음수)
const toEdge = (x, z) => fieldEdge(x, z) - Math.hypot(x - FIELD.x, z - FIELD.z);
const meadowAt = (x, z, c) => c.copy(MEADOW_A).lerp(MEADOW_B, noise(x, z)); // 풀밭 땅 색 (풀포기도 이 색에서 자란다)
// 흙길: 포탈에서 가운데 공터까지 살짝 굽이치는 길 + 가운데 둥근 공터
const pathX = (z) => FIELD.x + 0.9 * Math.sin((z - FIELD.z) * 0.25);
function dirt(x, z) {
  const along = z > FIELD.z - 1 && z < GATE.z + 1.5 ? 1.2 - Math.abs(x - pathX(z)) : -9;
  const clearing = 3.2 - Math.hypot(x - FIELD.x, z - FIELD.z);
  return Math.max(along, clearing); // 0보다 크면 흙
}

function buildGround() {
  const size = 2 * FIELD.r + 42; // 들판 + 둘레 숲까지
  const seg = Math.round(size / 1); // 1m 칸: 0.5m 와 눈으로 차이가 없고 태블릿 GPU 시간이 10% 준다 (땅이 들판에서 가장 비쌌음)
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).translate(FIELD.x, 0, FIELD.z);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const path = edgeLayer(geo, 'aPath');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    meadowAt(x, z, c);
    c.lerp(FOREST, smooth(-toEdge(x, z), -1.5, 3)); // 가장자리부터 숲 바닥색
    const dp = Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) - FIELD_POND.r;
    path(i, DIRT, Math.min(dirt(x, z), dp - 0.7));
    c.lerp(BANK, smooth(-dp, -1.1, -0.3));
    colors.set([c.r, c.g, c.b], i * 3);
    pos.setY(i, -0.4 * smooth(-dp, -0.6, 1.2)); // 연못 바닥은 오목하게
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return tiled(geo, seg, snowGround(toon(0xffffff, { vertexColors: true })));
}

function buildPond(group) {
  const p = FIELD_POND;
  const water = new THREE.Mesh(poolSurface(() => p.r), poolMaterial()); // water.js
  water.position.set(p.x, -0.07, p.z);
  group.add(water);
  // 연잎 몇 장과 물가 갈대
  const rand = seeded(77);
  const pads = [];
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * (p.r - 0.8);
    const r = 0.3 + rand() * 0.15, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    pads.push(padGeometry(i % 2 ? 0x6fb555 : 0x82c464).scale(r, r, r).rotateY(a * 5).translate(x, -0.05, z));
    if (i % 2) pads.push(lotusGeometry(0.17, i % 4 === 1 ? 0xf4a6c4 : 0xfbe3ea).translate(x + r * 0.5, -0.04, z + r * 0.5));
  }
  group.add(new THREE.Mesh(mergeGeometries(pads), natured(toon(0xffffff, { vertexColors: true }))));
  const reeds = [];
  for (let i = 0; i < 15; i++) {
    const a = rand() * Math.PI * 2;
    const d = p.r + 0.1 + rand() * 0.5;
    reedClump(rand, p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 0.6 + rand() * 0.5, reeds);
  }
  group.add(new THREE.Mesh(mergeGeometries(reeds.map((g) => g.toNonIndexed())), noSnow(reedToon(0xffffff, { vertexColors: true }))));
}

const TREE_CELL = 20;
// m: 들판 나무 외곽선은 칸 가장자리가 이만큼 안일 때만 (깊은 숲과 같다: forest.js LINE_NEAR). 20m(LOD_NEAR)일 때 들판 어귀에서 외곽선이 장면 삼각형의 19%였다 (2027-01-01)
const FIELD_LINE_NEAR = 8;
// m: 들판 둘레 장식 나무 칸 (기본 TREE_CELL 의 절반). 고운 모양·외곽선을 칸째로 고르므로 칸이 작아야 가까운 나무만 곱게 그린다 (깊은 숲과 같다: forest.js TREE_CELL)
// 잰 값 (장식 나무 · 베는 나무 · 지형지물 칸 20·30·40m → 10·15·20m, 2027-01-01): 보스 싸움터 장면 삼각형 43만 → 30만 (그리기 203 → 205회) · 어귀 36만 → 26만 (211 → 241회) · 동쪽 끝 46만 → 42만 (229 → 279회)
const FIELD_TREE_CELL = 10;
// 둥근 지평선 너머라 땅에 가려 안 보이는 먼 칸은 안 그린다 (보이는 거리 VIEW.reach 에 키만큼 더함, materials.js)
// 둘레 숲 나무는 키가 커서 멀리서도 꼭대기가 보인다(TREE_TALL) (포탈 앞에서 삼각형 310만 → 150만)
// 나무: 가장자리를 빽빽이 두르는 숲(장식, 어차피 못 들어감). 들판 안 나무는 village.js 가 그린다
function buildTrees(group, low) {
  const rand = seeded(20261124);
  const list = [];
  const ring = low ? 356 : 592; // 둘레 길이에 맞춰 (반지름 80)
  for (let i = 0; i < ring; i++) {
    const a = (i / ring) * Math.PI * 2 + rand() * 0.03;
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    const e = fieldEdge(FIELD.x + ux, FIELD.z + uz);
    for (const row of [0.6, 3.2, 6.5]) {
      if (row > 1 && rand() < 0.35) continue;
      const d = e + row + rand() * 1.6;
      const s = 0.95 + rand() * 0.7 + row * 0.06;
      list.push({ x: FIELD.x + ux * d, z: FIELD.z + uz * d, s, look: rand() < 0.45 ? 1 : rand() < 0.5 ? 2 : 0 });
    }
  }
  return instancedTrees(group, list, { lineNear: FIELD_LINE_NEAR, cell: FIELD_TREE_CELL });
}
// 장식 나무 목록 [{ x, z, s, look(0 둥근 · 1 뾰족 · 2 길쭉), dark?(0~1 잎을 어둡게), h?(키 배율) }] 을 칸으로 나눠 한꺼번에 그린다 (깊은 숲도 씀, forest.js)
// 돌려주는 것: 매 장면 부르는 함수 (지평선 너머 칸 빼기 · 먼 칸은 거친 모양)
// lineNear(m): 칸 가장자리가 이보다 멀면 외곽선을 뺀다 (깊은 숲은 나무가 빽빽해 더 가깝게: forest.js)
// far(m): 아주 거친 모양의 기준 (기본 LOD_FAR)
// 나머지 kit: 다른 나무 모양을 쓸 때 (안개 늪) { canopies, farCanopies, trunk: [가까운 줄기, 먼 줄기], hang, trunkColor(t), leafColor(k, t, h, col) }
export function instancedTrees(group, list, kit = {}) {
  const steps = treeSteps(group, list, kit);
  for (;;) { const r = steps.next(); if (r.done) return r.value; }
}
// 같은 일을 칸마다 나눠 한다 (yield 마다 한 조각): 깊은 숲은 처음 들어갈 때 장면마다 조금씩 만든다 (forest.js)
// kit.at { x, z }: 묶음(group)을 통째로 옮겨 쓰는 곳은 지금 옮긴 자리를 적어 둔다 (몬스터 러시 야영지: list 는 묶음 안 자리)
// kit.from { x, z }: 이 자리에서 가까운 칸부터 · kit.live(함수): 다 만들기 전에도 부를 '먼 칸 빼기' 함수를 먼저 알려 준다
export function* treeSteps(group, list, kit = {}) {
  const lineNear = kit.lineNear ?? LOD_NEAR;
  const cell = kit.cell ?? TREE_CELL; // 칸 크기 (m): 빽빽한 숲은 더 작게 (forest.js)
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const pose = (t) => {
    q.setFromAxisAngle(Y, (t.x * 13.7 + t.z) % 6.28);
    const [w, h] = treeStretch(t); // 나무마다 조금씩 다른 몸집
    return m.compose(p.set(t.x, 0, t.z), q, sc.set(t.s * w, t.s * h * (t.h ?? 1), t.s * w)); // t.h: 키만 더 늘림 (깊은 숲)
  };
  // 나무 수백 그루를 한 덩어리로 두면 화면 밖 나무까지 늘 다 그린다 (삼각형 150만 개): TREE_CELL(m) 칸으로 나눠 화면 밖 칸은 빠지게 한다
  const cells = new Map();
  for (const t of list) {
    const key = `${Math.floor(t.x / cell)},${Math.floor(t.z / cell)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t);
  }
  const trunkGeo = kit.trunk?.[0] ?? trunkGeometry();
  const farTrunk = kit.trunk ? [kit.trunk[1]] : [trunkGeometry(true), trunkGeometry(2)];
  const trunkMat = grained(toon(0xffffff, { vertexColors: true }), 'bark');
  const trunkColor = kit.trunkColor ?? ((t) => (t.look === 2 ? BIRCH_BARK : 0xb98a58)); // 키 큰 달걀꼴은 흰 줄기 자작나무
  // 날씨 따라 벚꽃·단풍·눈 (village.js SEASON). 잎 그림(넓은 잎·바늘잎·버들잎)마다 재질 하나
  // kit.hang: 늘어진 가지가 그네처럼 흔들리는 잎 번호들 (늪 버드나무·낙우송)
  const mats = new Map();
  const leafMat = (kind = 'leaf', hang = false) => {
    const key = `${kind}${hang}`;
    if (!mats.has(key)) mats.set(key, seasonLeaves((hang ? hangToon : swayToon)(0xffffff, { vertexColors: true }), kind));
    return mats.get(key);
  };
  const canopies = kit.canopies ?? [roundCanopy(), pineCanopy(), ovalCanopy()];
  // 멀리(LOD_NEAR) · 아주 멀리(LOD_FAR) 있는 칸의 거친 잎 (swapLod, 마을 나무와 같음). 뾰족한 나무는 갈래 수를 줄인다
  // (예전엔 뾰족한 나무만 거친 모양이 없어, 깊은 숲(뾰족한 나무가 많음) 한 장면 삼각형의 4분의 1이 이 잎이었다)
  const farCanopies = kit.farCanopies?.map((g) => [g]) ?? [
    [roundCanopy(7, undefined, 3.1, FAR_SEG), roundCanopy(7, undefined, 3.1, VERY_FAR_SEG)],
    [pineCanopy(11, 21), pineCanopy(11, 12)],
    [ovalCanopy(FAR_SEG), ovalCanopy(VERY_FAR_SEG)],
  ];
  yield;
  // 칸마다 '화면에 드는지' 볼 둘레 공: 나무는 그릴 때 둥근 지평선만큼 내려가므로(멀수록 많이, 십수 m까지) 공도 그만큼 아래로 늘려야
  // 멀리서 내려와 화면에 드는 나무가 빠지지 않는다. 내려가는 양은 내 자리에 따라 달라서 매 장면 다시 잡는다 (돌려주는 함수)
  const spheres = [];
  const cull = (mesh, lo) => {
    mesh.computeBoundingSphere();
    spheres.push({ mesh, s: mesh.boundingSphere, y: mesh.boundingSphere.center.y, r: mesh.boundingSphere.radius, lods: [mesh.geometry, ...lo] });
    if (mesh.children[0]) mesh.children[0].boundingSphere = mesh.boundingSphere; // 외곽선도 같은 공으로 (가벼운 모드는 외곽선 없음)
  };
  const view = () => {
    const { x: cx, y: cz } = CURVE.center;
    for (const { mesh, s, y, r, lods } of spheres) {
      const x = s.center.x + (kit.at?.x ?? 0), z = s.center.z + (kit.at?.z ?? 0);
      const drop = Math.max(curveDrop(x, z), curveDrop(x + r, z), curveDrop(x - r, z), curveDrop(x, z + r), curveDrop(x, z - r)) * 1.5; // 칸 안 가장 많이 내려가는 곳 (어림 + 여유)
      s.center.y = y - drop / 2;
      s.radius = r + drop / 2;
      const d = Math.hypot(x - cx, z - cz) - r;
      mesh.visible = d < VIEW.reach + TREE_TALL; // 둥근 지평선 아래로 넘어가 안 보이는 먼 칸은 뺀다
      if (mesh.visible) farHidden.delete(mesh); else farHidden.add(mesh); // 멀어서 숨은 것이지 없어진 것이 아니다 (ground-shadow.js)
      swapLod(mesh, lods, d > (kit.far ?? LOD_FAR) ? 2 : !LINES.on || d > LOD_NEAR ? 1 : 0); // 가벼운 모드: 가까운 칸도 거친 모양
      farLines(mesh, d > lineNear);
    }
  };
  kit.live?.(view);
  const order = [...cells.values()];
  if (kit.from) nearFirst(order, kit.from);
  for (const here of order) {
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, here.length);
    here.forEach((t, i) => { trunks.setMatrixAt(i, pose(t)); trunks.setColorAt(i, col.set(trunkColor(t)).multiplyScalar(1 - (t.dark ?? 0) * 0.35)); });
    group.add(addOutline(trunks, TREE_LINE.trunk));
    cull(trunks, farTrunk);
    canopies.forEach((geo, k) => {
      const mine = here.filter((t) => t.look === k);
      if (!mine.length) return;
      const hang = kit.hang?.includes(k);
      const mesh = new THREE.InstancedMesh(geo, leafMat(geo.userData.leaf, hang), mine.length);
      mine.forEach((t, j) => {
        mesh.setMatrixAt(j, pose(t));
        const h = ((t.x * 7.1) % 1 + 1) % 1;
        const dk = 1 - (t.dark ?? 0) * 0.45;
        if (kit.leafColor) kit.leafColor(k, t, h, col.setRGB(1, 1, 1));
        else if (k === 1) col.setHSL(0.38 + h * 0.05, 0.42, (0.32 + h * 0.06) * dk);
        else col.setHSL(0.2 + h * 0.1 + (t.dark ?? 0) * 0.08, 0.52, (0.45 + h * 0.08) * dk);
        mesh.setColorAt(j, col);
      });
      group.add(addOutline(mesh, TREE_LINE.leaf, { sway: hang ? 'hang' : true }));
      cull(mesh, farCanopies[k]);
    });
    yield;
  }
  return view;
}
// 칸 목록([{ x, z }, …] 의 목록)을 from 에서 가까운 차례로
export const nearFirst = (cells, { x, z }) => cells.sort((a, b) => (a[0].x - x) ** 2 + (a[0].z - z) ** 2 - (b[0].x - x) ** 2 - (b[0].z - z) ** 2);

// 지형지물: 종류마다 모양을 칠해 칸(PROP_CELL)마다 한 덩어리로 (마을 숲의 지형지물과 같이). 자리·크기·부딪힘은 shared/world.js generateField
// 칸으로 나눠야 화면 밖·지평선 너머 칸이 빠지고 먼 칸은 외곽선을 뺀다 (cullMesh): 한 덩어리일 때는 들판 어디서나 삼각형 6.6만 개 + 외곽선 6.6만 개를 다 그렸다
const PROP_CELL = 20; // 40m 에서 절반으로 (위 FIELD_TREE_CELL 에서 잰 값)
function buildProps(group) {
  const cells = new Map();
  plantBushes(group, FIELD_MAP.props.filter((p) => p.kind === 'bush'), { cell: PROP_CELL });
  for (const p of FIELD_MAP.props) {
    if (p.kind === 'bush') continue;
    const key = `${Math.floor(p.x / PROP_CELL)},${Math.floor(p.z / PROP_CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(p);
  }
  for (const list of cells.values()) group.add(cullMesh(addOutline(propMesh(list), 0.02), 3));
}

// 풀이 자랄 곳: 들판 안, 흙길·연못·바위·나무 밖
function grassy(x, z) {
  if (toEdge(x, z) < 0.5 || dirt(x, z) > -0.4) return false;
  if (Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) < FIELD_POND.r + 0.8) return false;
  // 제곱으로 견준다 (hypot 은 느리다: 풀 자리 후보 수만 개 × 부딪힘 수백 개)
  for (const o of FIELD_MAP.colliders) { const dx = x - o.x, dz = z - o.z, r = o.r + 0.2; if (dx * dx + dz * dz < r * r) return false; }
  return true;
}

// 키 큰 풀숲(휘어진 풀잎 다발, grass.js)과 들꽃. 풀숲은 무리 지어 자라 사이사이로 길이 난 것처럼 보인다
function buildMeadow(group, low, thin) {
  const rand = seeded(20261125);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const e = new THREE.Euler();
  const FAR = 8; // m: 칸 가장자리가 이보다 멀면 거친 풀·꽃 (한 뼘도 안 되는 것이 들판 삼각형의 3분의 1이었다)
  const tuftGeo = grassTuft('meadow');
  const tufts = [];
  const want = low ? 2285 : 4570; // 넓이에 맞춰 (반지름 80)
  for (let tries = 0; tufts.length < want && tries < 53000; tries++) {
    const x = FIELD.x + (rand() * 2 - 1) * FIELD.r;
    const z = FIELD.z + (rand() * 2 - 1) * FIELD.r;
    const thick = noise(x * 1.7, z * 1.7);
    if (thick < 0.5 || !grassy(x, z)) continue; // 무리 지어
    tufts.push({ x, z, s: 0.6 + 0.35 * smooth(thick, 0.5, 0.9) + rand() * 0.65 }); // 무리 가운데는 크고 가장자리로 갈수록 작게
  }
  const tuftMat = bladed(windToon(0xffffff, { vertexColors: true }));
  const col = new THREE.Color();
  for (const t of tufts) Object.assign(t, { rot: rand() * Math.PI * 2, tall: 0.85 + rand() * 0.4, hue: rand(), light: rand() }); // 칸 순서와 상관없이 늘 같은 모양
  instancedCells(group, tufts, (n) => thin(new THREE.InstancedMesh(tuftGeo, tuftMat, n)), (mesh, j, i) => {
    const t = tufts[i];
    mesh.setMatrixAt(j, m.compose(p.set(t.x, 0, t.z), q.setFromEuler(e.set(0, t.rot, 0)), s.set(t.s, t.s * t.tall, t.s)));
    mesh.setColorAt(j, grassTint(meadowAt(t.x, t.z, col), t.hue).multiplyScalar(0.94 + t.light * 0.1));
  }, { tall: 0, lo: grassTuft('meadow', true), near: FAR });

  // 들꽃: 노랑·하양·주홍 (마을보다 들판다운 색)
  const palette = [0xfff08a, 0xffffff, 0xffbe94, 0xffd35c].map((c) => new THREE.Color(c));
  const head = daisyHead(), stem = daisyStem();
  const flowers = [];
  for (let tries = 0; flowers.length < (low ? 1050 : 1925) && tries < 35000; tries++) {
    const x = FIELD.x + (rand() * 2 - 1) * FIELD.r;
    const z = FIELD.z + (rand() * 2 - 1) * FIELD.r;
    if (grassy(x, z)) flowers.push({ x, z, c: Math.floor(rand() * palette.length), s: 0.7 + rand() * 0.5 });
  }
  const petalMat = windToon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), stemMat = petalMat; // 얇은 꽃잎과 잎이라 양면. 줄기도 같은 셰이더
  const pose = (i) => m.compose(p.set(flowers[i].x, 0, flowers[i].z), q.setFromEuler(e.set(0, (flowers[i].x * 7.3 + flowers[i].z * 3.1) % 6.28, 0)), s.setScalar(flowers[i].s));
  instancedCells(group, flowers, (n) => thin(new THREE.InstancedMesh(stem, stemMat, n)), (mesh, j, i) => mesh.setMatrixAt(j, pose(i)), { tall: 0, lo: daisyStem(true), near: FAR });
  instancedCells(group, flowers, (n) => thin(new THREE.InstancedMesh(head, petalMat, n)), (mesh, j, i) => {
    mesh.setMatrixAt(j, pose(i));
    mesh.setColorAt(j, palette[flowers[i].c]);
  }, { tall: 0, lo: daisyHead(true), near: FAR });
}

export function buildField(scene, { low = false } = {}) {
  const group = new THREE.Group();
  const labels = [];
  group.add(buildGround());
  buildPond(group);
  const cullTrees = buildTrees(group, low);
  buildProps(group);
  // 게임 중에 가벼운 모드로 바꾸면(main.js) 풀·꽃을 반만 그린다: 칸마다 마구 뿌린 순서라 앞쪽 절반만 그려도 고르게 성기다
  // shortcut: 둘레 숲 나무 수는 처음 만들 때만 줄어든다 (새로 고치면 가벼운 채로 시작)
  const thinned = [];
  buildMeadow(group, low, (mesh) => { thinned.push(mesh); return mesh; });
  const portal = buildPortal(GATE);
  group.add(portal.group, portal.label);
  labels.push(portal.label);
  // 깊은 숲·안개 늪·사막으로 가는 포탈은 없앴다 (2027-01-01): 마을 사냥터 포탈에서 고른다
  group.visible = false;
  scene.add(group);
  gatherCells(scene, group); // 칸마다 따로 그리지 않고 종류마다 한 번에
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  return {
    group,
    labels,
    monsterSpots: FIELD_MONSTERS,
    update(t) { if (group.visible) { portal.update(t); cullTrees(); } },
    setLow() { for (const m of thinned) m.count = Math.ceil(m.count / 2); thinned.length = 0; },
  };
}
