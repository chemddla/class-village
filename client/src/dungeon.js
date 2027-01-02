// 던전 (화면, 던전 셋이 칸을 함께 씀): 던전 칸의 땅·둘레 숲·가시덤불 문·구역 꾸밈·나가는 포탈, 들판의 들어가는 포탈, 화면 위 구역 안내 (규칙·맵은 shared/dungeon.js)
// 칸마다 모양이 같아서 들어가 본 칸만 그때 만들고, 지금 있는 칸만 보인다. 들판 포탈에 들어서면 난이도 고르기 창. 몬스터는 main.js 가 만든다 (createPlazaMonsters 공격형)
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dgGateOf } from '../../shared/world.js';
import { DG, DG_SLOTS, DG_PATH, DG_LONG, DG_DIFFS, DUNGEONS, DG_KIND, dgOf, dgReach, dgZoneAt, dgMobLv, dgLvRange, dgEntryLv, dgFee, dgExitPortal, dgClearPortal, DG_OPEN, inDen, dgMudDepth } from '../../shared/dungeon.js';
import { toon, noSnow, swayToon, paint, vertexColorToon, skinToon, stoneToon, addOutline, TREE_LINE, tiled, instancedCells } from './materials.js';
import { grained, treeStretch, bigStump, BIRCH_BARK } from './trees.js';
import { roundCanopy, pineCanopy, ovalCanopy, trunkGeometry, seasonLeaves, snowGround, edgeLayer, FAR_SEG } from './village.js';
import { stoneGeometry, shadeFacets, mergeStones, hasStone } from './stones.js';
import { buildDecor } from './dungeon-decor.js';
import { bushMesh } from './props.js';
import { mergeSkinned, logGeometry } from './surface.js';
import { buildPortal } from './portal.js';
import { swampTrees, putReeds, putPads, MUD, DEEP, DEEP_IN } from './swamp.js';
import { buildRocks, buildStoneGate, buildRockBlock, buildIcePillar, buildCaveDecor, chasmIn } from './dungeon-cave.js';
import { buildWalls, buildTombGate, buildPillar, buildTombDecor } from './dungeon-tomb.js';
import { createTraps } from './dungeon-traps.js';
import { ICO } from './icons.js';
import { eul, iga, ro } from '../../shared/josa.js';

// 던전마다 땅빛 (grassA·B 빈터 · forest 숲 바닥 · dirt 길목 흙길 · sun 해 드는 얼룩 · cave 보스방 앞마당 · tint 구역마다 조금씩) · 둘레 나무 잎빛 (autumn: 단풍 든 나무 비율)
const C = (list) => list.map((c) => new THREE.Color(c));
const LOOKS = {
  // 애기곰의 숲길: 입구 밝은 연두 · 숲길 짙은 풀 · 버섯 골짜기 보랏빛 그늘 · 개울가 푸른 풀 · 꿀나무 언덕 노란 풀
  aegom: { grassA: 0xa9d27a, grassB: 0x92c06a, forest: 0x587f48, dirt: 0xcdb07c, sun: 0xbcdc8a, cave: 0xa58f6c, tint: [0xb4dc84, 0x8fbf62, 0x93a88a, 0x86c48a, 0xbdd06c], autumn: 0 },
  // 엄마곰의 굴: 반딧불 숲속 (푸르스름한 그늘 · 달빛 얼룩) · 반딧불 골짜기는 청록 · 샛길은 더 어둡게 · 늑대 길은 짙은 풀 · 굴 앞은 어두운 흙
  // 왕악어의 연꽃 늪: 물빛 도는 풀 · 안개 섬은 잿빛 초록 (물·진흙 빛은 swamp.js 와 같이)
  akeo: { grassA: 0x9cbf86, grassB: 0x85ab76, forest: 0x3f5a3e, dirt: 0x8e7a5a, sun: 0xb3d4b0, cave: 0x6a5d45, tint: [0xa5c98e, 0xa9b86a, 0x8fbfa4, 0x86a87a, 0x7f8f7c, 0x86a87a, 0x86a87a, 0xb0cf9a], autumn: 0, dark: 0.15 },
  // 모래시계 굴: 모래 바닥 · 둘레는 어두운 바위 · 방마다 모래빛이 조금씩 (금 간 바닥은 잿빛, 모래폭포는 노랑, 낙석 방은 붉은 흙, 벼랑길은 바랜 돌)
  gaemi: { grassA: 0xe8cc90, grassB: 0xd9b877, forest: 0x7d5a3e, dirt: 0xc79f64, sun: 0xf3dda6, cave: 0xc79452, tint: [0xe8cc90, 0xc9b392, 0xf2d488, 0xd9a878, 0xe6c47c, 0xf2d488, 0xd2bc98, 0xdcb06a], autumn: 0 },
  // 모래 피라미드: 다듬은 사암 바닥 · 붉은 돌길 · 서쪽 무덤은 달빛(푸른 잿빛), 동쪽 무덤은 햇빛(노랑), 보물 방은 금빛
  parao: { grassA: 0xe9cf9c, grassB: 0xdcbd86, forest: 0x8a6842, dirt: 0xcf9f6a, sun: 0xf6e2b0, cave: 0xd9a24a, tint: [0xe9cf9c, 0xcdb084, 0xe6d2a8, 0xa9b4c8, 0xf6dc94, 0xf0cc6a, 0xe6bd78], autumn: 0 },
  // 김 서린 온천 굴: 눈 덮인 바닥 · 둘레는 푸른 잿빛 바위 · 얼음방은 하늘빛, 찬물 방은 푸름, 뜨거운 김 방은 살굿빛, 온천탕은 따뜻한 돌빛
  yeonyong: { grassA: 0xeaf1f7, grassB: 0xd9e6f0, forest: 0x74869c, dirt: 0xc2cfdb, sun: 0xf3f9fd, cave: 0x9db1c6, tint: [0xeaf1f7, 0xdfeaf3, 0xd2e6f4, 0xe6eef6, 0xc6e2f4, 0xd9e6f2, 0xcfe0f0], autumn: 0 }, // 바람 끝 둥지: 눈과 하늘빛
  oncheon: { grassA: 0xe6eef4, grassB: 0xd3e0ea, forest: 0x6f8096, dirt: 0xb9c6d2, sun: 0xeef6fb, cave: 0x8fa3b8, tint: [0xe6eef4, 0xdbe8f1, 0xc9e6f5, 0xb9d3ea, 0xf1d9cc, 0xe3dcd6, 0xe9d6c2], autumn: 0 },
  eomgom: { grassA: 0x86b48e, grassB: 0x6f9f80, forest: 0x35513f, dirt: 0xa08c68, sun: 0xa9d6b2, cave: 0x6e5a45, tint: [0x8fbf98, 0x7aae8c, 0x7cbaa8, 0x8a9e7a, 0x93a87a, 0x5f8468, 0x5f8468, 0x5f8468, 0x6f9172], autumn: 0, dark: 0.2 },
};
const lookOf = (D) => {
  const L = LOOKS[D.key] ?? LOOKS.aegom;
  return L.c ??= { grassA: new THREE.Color(L.grassA), grassB: new THREE.Color(L.grassB), forest: new THREE.Color(L.forest), dirt: new THREE.Color(L.dirt), sun: new THREE.Color(L.sun), cave: new THREE.Color(L.cave), tint: C(L.tint), autumn: L.autumn, dark: L.dark ?? 0 };
};
// 곰굴로 갈수록 숲이 짙어짐: 입구(dz 62)에서 곰굴(dz -70)까지 0 → 1
const deep = (lz) => THREE.MathUtils.clamp((62 - lz) / 132, 0, 1);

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
const smooth = THREE.MathUtils.smoothstep;
const noise = (x, z) => (Math.sin(x * 0.31) * Math.cos(z * 0.27) + Math.sin((x - z) * 0.19) * 0.6) * 0.5 + 0.5;
const jit = (x, z) => { const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return h - Math.floor(h) - 0.5; }; // 칸마다 다른 작은 흔들림 (-0.5 ~ 0.5)
const blot = (x, z) => (Math.sin(x * 0.11 + 1.7) * Math.sin(z * 0.13 - 0.4) + Math.sin(x * 0.23 - z * 0.17 + 2.1) * 0.5) / 1.5; // 큰 얼룩 (-1 ~ 1)

// 칸 가운데에서 잰 자리(lx, lz)가 빈터·길목 가장자리에서 얼마나 안쪽인지 (+ 안쪽, - 숲 쪽) · 길목 안인지
// bridges: 떠오르는 다리 자리도 길로 칠지 (땅을 칠할 때는 물)
export function openness(lx, lz, D = DUNGEONS[0], bridges = true) {
  let best = -99;
  let path = -99;
  for (const zn of D.zones) best = Math.max(best, zn.r - Math.hypot(lx - zn.dx, lz - zn.dz));
  for (const L of D.links) {
    if (!bridges && L.need) continue;
    const t = Math.max(0, Math.min(L.len, (lx - L.ax) * L.ux + (lz - L.az) * L.uz));
    const d = Math.hypot(lx - (L.ax + L.ux * t), lz - (L.az + L.uz * t));
    path = Math.max(path, L.half - d);
  }
  return { open: Math.max(best, path), path };
}

// 빈터 바닥 풀빛 (lx, lz: 칸 가운데에서 잰 자리). 풀포기도 이 색에서 자란다 (dungeon-decor.js)
function grassAt(D, x, z, lx, lz, c) {
  const { grassA, grassB, sun, tint } = lookOf(D), b = blot(x, z);
  c.copy(grassA).lerp(grassB, noise(x, z));
  if (b > 0) c.lerp(sun, b * 0.35); else c.lerp(grassB, -b * 0.4); // 해 드는 곳·그늘진 곳이 크게 얼룩지게
  c.offsetHSL(0, 0, jit(x, z) * 0.025); // 칸마다 아주 조금씩 달라 판판해 보이지 않게
  D.zones.forEach((zn, g) => { if (tint[g]) c.lerp(tint[g], smooth(zn.r + 1 - Math.hypot(lx - zn.dx, lz - zn.dz), 0, 4) * 0.5); });
  return c;
}

function buildGround(sx, D) {
  const W = 2 * DG.half + 30;
  const H = DG_LONG.z1 - DG_LONG.z0 + 30;
  const seg = Math.round(Math.max(W, H)); // 1m 칸 (정사각형: tiled 가 줄 단위로 자른다)
  const cz = (DG_LONG.z0 + DG_LONG.z1) / 2;
  const geo = new THREE.PlaneGeometry(seg, seg, seg, seg).rotateX(-Math.PI / 2).translate(sx, 0, cz);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const road = edgeLayer(geo, 'aPath'), pc = new THREE.Color();
  const water = D.water && edgeLayer(geo, 'aWater');
  const cave = D.zones.at(-1);
  const { forest: FOREST, dirt: DIRT, cave: CAVE } = lookOf(D);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const lx = x - sx;
    const lz = z - DG.z;
    const { open, path } = openness(lx, lz, D, !D.water);
    grassAt(D, x, z, lx, lz, c);
    if (water) { // 섬: 물가는 젖은 흙 · 진흙 땅 · 둘레는 모두 깊은 물
      c.lerp(MUD, smooth(1.4 - open, 0, 1) * 0.6);
      road(i, MUD, dgMudDepth(D, lx, lz));
      water(i, pc.copy(DEEP).lerp(DEEP_IN, smooth(-open - 1.2, 0, 1.4)), -open);
      colors.set([c.r, c.g, c.b], i * 3);
      continue;
    }
    const wob = Math.sin(x * 0.83 + z * 0.37) * 0.28 + Math.sin(z * 1.31 - x * 0.52 + 1.3) * 0.18; // 흙길 가장자리가 굽이굽이 (칸보다 굵은 물결이어야 계단처럼 안 보인다)
    if (D.rock) { // 굴: 길목은 다져진 흙길, 보스방은 가운데로 갈수록 짙어지는 깔때기 물결, 벼랑 아래는 어둠
      if (D.tomb) { // 피라미드: 곧은 돌길 · 큰 돌판 바닥 · 보스방은 가운데 둥근 금빛 무늬
        const d = Math.hypot(lx - cave.dx, lz - cave.dz);
        c.lerp(CAVE, smooth(cave.r - d, 0, 1) * (0.35 + 0.3 * Math.sin(d * 1.3)));
        c.multiplyScalar(((Math.floor(lx / 3) + Math.floor(lz / 3)) & 1) ? 1 : 0.94);
        road(i, DIRT, path - 0.9 - (open > path + 0.3 ? 9 : 0));
        c.lerp(FOREST, smooth(-open, -0.4, 1.2));
        colors.set([c.r, c.g, c.b], i * 3);
        continue;
      }
      const d = Math.hypot(lx - cave.dx, lz - cave.dz), pit = smooth(cave.r - d, 0, 2);
      if (pit) c.lerp(CAVE, pit * (0.25 + 0.75 * (1 - d / cave.r)) + pit * 0.1 * Math.sin(d * 2.1)).multiplyScalar(1 - 0.22 * pit * smooth(5 - d, 0, 5));
      road(i, pc.copy(DIRT), path + wob - (open > path + 0.3 ? 9 : 0));
      c.lerp(FOREST, smooth(-open, -0.6, 1.4)).multiplyScalar(1 - 0.8 * chasmIn(D, lx, lz));
      colors.set([c.r, c.g, c.b], i * 3);
      continue;
    }
    const yard = smooth(cave.r - 3 - Math.hypot(lx - cave.dx, lz - cave.dz), -2, 2) * 0.7;
    road(i, pc.copy(DIRT).lerp(CAVE, yard).multiplyScalar(1 - deep(lz) * 0.16), path + wob);
    c.lerp(CAVE, yard);
    c.lerp(FOREST, smooth(-open, -1, 2.5));
    c.multiplyScalar(1 - deep(lz) * 0.16);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = snowGround(toon(0xffffff, { vertexColors: true }), D.water && 'mud');
  if (D.rock) { const base = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { base(s, r); s.uniforms.uGroundSnow = { value: 0 }; }; } // 굴 속에는 눈이 안 쌓인다
  return tiled(geo, seg, mat);
}

// 둘레 숲: 빈터·길목 가장자리 바깥으로 빽빽하게 (안으로는 한 그루도 안 들어오게)
function buildTrees(group, sx, D) {
  const rand = seeded(20261205 + D.id);
  const list = [];
  const S = 2.3;
  for (let lz = DG_LONG.z0 - DG.z - 6; lz < DG_LONG.z1 - DG.z + 6; lz += S) {
    for (let lx = -DG.half - 6; lx < DG.half + 6; lx += S) {
      const x = lx + (rand() - 0.5) * S * 0.9;
      const z = lz + (rand() - 0.5) * S * 0.9;
      const o = -openness(x, z, D).open; // 가장자리 바깥으로 잰 거리
      const z1 = D.zones[1];
      const near1 = D.key === 'aegom' && Math.hypot(x - z1.dx, z - z1.dz) < z1.r + 3; // 숲길은 나무가 빈터 가까이까지
      if (o < (near1 ? 0.6 : 1.2) || o > 13) continue;
      if (D.den && inDen(x, z, -2.5)) continue; // 곰굴 굴 속과 그 둘레 바위 언덕
      if (o > 6 && rand() < 0.4) continue; // 먼 줄은 성기게
      list.push({ x: sx + x, z: DG.z + z, s: 1 + rand() * 0.6 + Math.min(o, 8) * 0.04, look: rand() < 0.45 ? 1 : rand() < 0.5 ? 2 : 0, rot: rand() * 6.28 });
    }
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const pose = (t) => { const [w, h] = treeStretch(t); return m.compose(p.set(t.x, 0, t.z), q.setFromAxisAngle(Y, t.rot), sc.set(t.s * w, t.s * h, t.s * w)); };
  const trunkMat = grained(toon(0xffffff, { vertexColors: true }), 'bark'), trunkGeo = trunkGeometry();
  instancedCells(group, list, (n) => addOutline(new THREE.InstancedMesh(trunkGeo, trunkMat, n), TREE_LINE.trunk), (mesh, j, i) => { mesh.setMatrixAt(j, pose(list[i])); mesh.setColorAt(j, col.set(list[i].look === 2 ? BIRCH_BARK : 0xa67a4c)); }, { tall: 8, cell: 15, lo: [trunkGeometry(true), trunkGeometry(2)] });
  const leafMat = seasonLeaves(swayToon(0xffffff, { vertexColors: true })); // 날씨 따라 벚꽃·단풍·눈 (들판·마을 나무와 같이)
  const pineMat = seasonLeaves(swayToon(0xffffff, { vertexColors: true }), 'needle');
  const { autumn, dark } = lookOf(D); // 단풍 든 참나무 비율 · 더 짙은 숲 (엄마곰의 굴)
  // 먼 칸은 거친 잎 (마을 나무와 같은 LOD: 둘레 숲 나무가 던전 장면 삼각형의 90%였다). 던전은 좁고 길어 칸을 15m 로 잘게 (30m 칸이면 보이는 칸이 거의 다 '가까운 칸')
  const far = [
    [roundCanopy(7, undefined, 3.1, FAR_SEG), roundCanopy(7, undefined, 3.1, [6, 4])],
    [pineCanopy(11, 21), pineCanopy(11, 12)],
    [ovalCanopy(FAR_SEG), ovalCanopy([6, 4])],
  ];
  [roundCanopy(), pineCanopy(), ovalCanopy()].forEach((geo, k) => {
    const mine = list.filter((t) => t.look === k);
    instancedCells(group, mine, (n) => addOutline(new THREE.InstancedMesh(geo, k === 1 ? pineMat : leafMat, n), TREE_LINE.leaf, { sway: true }), (mesh, j, i) => {
      const t = mine[i];
      mesh.setMatrixAt(j, pose(t));
      const h = ((t.x * 7.1) % 1 + 1) % 1;
      const dk = deep(t.z - DG.z) * 0.07; // 곰굴 쪽일수록 짙게
      if (k !== 1 && ((t.z * 3.7) % 1 + 1) % 1 < autumn) col.setHSL(0.06 + h * 0.07, 0.62, 0.45 + h * 0.06 - dk); // 단풍: 주황·노랑 참나무
      else if (k === 1) col.setHSL(0.37 + h * 0.05, 0.42, 0.27 + h * 0.06 - dk - dark); // 들판보다 조금 짙은 숲
      else col.setHSL(0.22 + h * 0.08 + dk * 0.6 + dark * 0.4, 0.5, 0.38 + h * 0.08 - dk - dark);
      mesh.setColorAt(j, col);
    }, { tall: 8, cell: 15, lo: far[k] });
  });
}

// 숲 던전 꾸밈 (보이기만, 막지 않음): 빈터 가장자리 숲 밑에 버섯(구역마다 갓 색 cap)·도토리 무더기·통나무
// 보스방 뒤: 바위 언덕의 어두운 굴 · glow: 반딧불 (떠다니는 빛 알갱이)
function buildForestDecor(group, sx, D, { cap, back, glow = false }) {
  const rand = seeded(7300 + D.id);
  const parts = [];
  const put = (geo, color) => { paint(geo, color); parts.push(geo.userData.stone ? shadeFacets(geo, parts.length) : geo); };
  D.zones.forEach((zn, g) => {
    if (!g) return;
    for (let i = 0; i < 7 + g; i++) {
      const a = rand() * Math.PI * 2;
      const r = zn.r + 0.4 + rand() * 1.4;
      const x = zn.dx + Math.sin(a) * r, z = zn.dz + Math.cos(a) * r;
      if (openness(x, z, D).open > -0.3) continue; // 길목 위는 비움
      const wx = sx + x, wz = DG.z + z;
      const pick = rand();
      if (pick < 0.4) { // 빨간 버섯 (흰 점)
        const h = 0.25 + rand() * 0.35;
        put(new THREE.CylinderGeometry(0.06, 0.08, h, 6).translate(wx, h / 2, wz), 0xf4ead2);
        put(new THREE.SphereGeometry(0.2 + h * 0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(wx, h, wz), cap[g - 1] ?? cap[0]);
      } else if (pick < 0.75) { // 도토리 무더기 (작게)
        for (let k = 0; k < 5; k++) {
          const ox = (rand() - 0.5) * 0.6, oz = (rand() - 0.5) * 0.6;
          put(new THREE.SphereGeometry(0.12, 8, 6).scale(1, 1.2, 1).translate(wx + ox, 0.13, wz + oz), 0xb9783e);
          put(new THREE.SphereGeometry(0.13, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(wx + ox, 0.18, wz + oz), 0x7f5531);
        }
      } else { // 쓰러진 통나무
        const len = 1.4 + rand();
        put(new THREE.CylinderGeometry(0.22, 0.25, len, 8).rotateZ(Math.PI / 2).rotateY(rand() * Math.PI).translate(wx, 0.22, wz), 0x8a6238);
      }
    }
  });
  const B = D.zones.at(-1);
  const bx = sx + B.dx, bz = DG.z + B.dz - B.r - 1.5;
  if (back === 'cave') { // 보스방 뒤(북쪽) 엄마곰의 굴: 이끼 낀 바위 언덕 + 가운데 어두운 굴 입구
    for (let k = 0; k < 11; k++) {
      const a = -1.3 + (k / 10) * 2.6, r = 2.2 + rand() * 1.6;
      put(stoneGeometry(r * 1.08, k + 3, 0, 2).scale(1, 0.75, 0.9).translate(bx + Math.sin(a) * 4.6, r * 0.5, bz - 1.5 + Math.cos(a) * 1.2 - Math.abs(a) * 0.8), k % 3 ? 0x7d7a6e : 0x6c8a5a);
    }
    put(stoneGeometry(3.7, 2, 0, 2).scale(1.3, 0.9, 0.9).translate(bx, 2.6, bz - 2.2), 0x75725f);
    put(new THREE.CircleGeometry(1.7, 18, 0, Math.PI).scale(1, 1.15, 1).translate(bx, 0.02, bz + 0.6), 0x1f1812); // 어두운 굴 입구 (반원)
    put(new THREE.PlaneGeometry(3.4, 0.4).rotateX(-Math.PI / 2).translate(bx, 0.03, bz + 0.6), 0x2b2119);
  }
  const mesh = addOutline(new THREE.Mesh(...(hasStone(parts) ? [mergeStones(parts), stoneToon] : [mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), vertexColorToon])), 0.02);
  group.add(mesh);
  if (glow) { // 반딧불: 빈터 위를 떠다니는 노란 빛 알갱이 (그림자·외곽선 없이 밝게)
    const pts = [];
    const hush = new Set(D.links.flatMap((L) => (D.ways.includes(L.b) ? [L.a, L.b] : []))); // 고목 마당과 샛길은 비워 둔다: 반딧불은 진짜 길에만 (buildClue)
    for (const zn of D.zones.filter((_, g) => !hush.has(g))) for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2, r = rand() * (zn.r + 3);
      pts.push(sx + zn.dx + Math.sin(a) * r, 0.6 + rand() * 2.4, DG.z + zn.dz + Math.cos(a) * r);
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const flies = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff27a, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false }));
    group.add(flies);
  }
}

// 늪 던전 둘레: 칸 가장자리를 두른 늪 나무 · 섬 북쪽 물가의 버드나무 · 물가 갈대 · 물 위 연잎 · 연꽃 섬 뒤 큰 연꽃 (모두 물 위라 부딪히지 않는다)
// 돌려주는 함수: 매 장면 불러 안 보이는 나무 칸을 뺀다
function buildLagoon(group, sx, D) {
  const rand = seeded(7300 + D.id);
  const out = (x, z) => Math.max(Math.abs(x) - 31, z - 75, -72 - z); // 칸 가장자리 바깥으로 잰 거리
  const X = () => (rand() * 2 - 1) * 33, Z = () => -74 + rand() * 151;
  const trees = [], reeds = [], pads = [];
  const S = 2.6;
  for (let gz = -82; gz < 86; gz += S) for (let gx = -40; gx < 41; gx += S) {
    const x = gx + (rand() - 0.5) * S * 0.8, z = gz + (rand() - 0.5) * S * 0.8, o = out(x, z);
    const water = -openness(x, z, D).open;
    if (o < 0 ? water < 0.8 || water > 2.4 || openness(x, z + 4, D).open < 0 || openness(x, z - 8, D).open > 0 || openness(x, z, D).path > -5 || rand() > 0.7 : o > 8 || (o > 4 && rand() < 0.4)) continue; // 섬 나무는 북쪽 물가에만, 길과 떨어져: 학생 남쪽에 서면 화면을 가린다
    trees.push({ x: sx + x, z: DG.z + z, s: 1 + rand() * 0.5, dark: 0.35, look: o < 0 ? (rand() < 0.75 ? 0 : 1) : rand() < 0.6 ? 2 : 0 });
  }
  for (let i = 0; reeds.length < 1100 && i < 30000; i++) {
    const x = X(), z = Z(), o = openness(x, z, D, false).open;
    if (!((o > -1.3 && o < -0.1) || Math.abs(out(x, z)) < 1.6) || openness(x, z, D).open > -0.1) continue;
    reeds.push({ x: sx + x, z: DG.z + z, s: 0.7 + rand() * 0.5, rot: rand() * 6.28, hue: 0.15 + rand() * 0.05, light: 0.4 + rand() * 0.08 });
  }
  for (let i = 0; pads.length < 300 && i < 4000; i++) {
    const x = X(), z = Z();
    if (openness(x, z, D).open > -1 || out(x, z) > -0.5) continue;
    pads.push({ x: sx + x, z: DG.z + z, s: 0.7 + rand() * 1.1, rot: rand() * 6.28, bloom: rand() < 0.3 });
  }
  putReeds(group, reeds);
  putPads(group, pads);
  // 연꽃 섬 뒤 양쪽 물 위의 큰 연꽃: 연잎 받침 · 꽃잎 두 겹 · 노란 꽃술
  const parts = [];
  const put = (geo, color) => parts.push(paint(geo, color));
  const B = D.zones.at(-1);
  for (const side of [-1, 1]) {
    const bx = sx + B.dx + side * (B.r + 1.9) * Math.SQRT1_2, bz = DG.z + B.dz - (B.r + 1.9) * Math.SQRT1_2;
    put(new THREE.CylinderGeometry(2.2, 2.4, 0.2, 24).translate(bx, 0.1, bz), 0x4f8a3e);
    for (const [n, r, h, tilt, col] of [[10, 1.1, 1.1, 0.55, 0xf4a6c4], [8, 0.7, 1.0, 0.3, 0xfbd2e2]]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r;
        put(new THREE.SphereGeometry(1, 10, 8).scale(0.38, h, 0.13).translate(0, h * 0.9, 0).rotateX(tilt).rotateY(a).translate(bx + Math.sin(a) * r * 0.5, 0.2, bz + Math.cos(a) * r * 0.5), col);
      }
    }
    put(new THREE.CylinderGeometry(0.5, 0.42, 0.25, 16).translate(bx, 0.35, bz), 0xf2c84a);
  }
  group.add(addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), vertexColorToon), 0.02));
  return swampTrees(group, trees);
}

// 떠오르는 다리 (늪 던전의 need 길목): 나무 널판, 보스 섬으로 가는 길은 큰 연잎. 닫혀 있는 동안에도 나무 다리는 양 끝 기둥이 서 있어 길이 날 곳을 알린다
function buildBridge(L, sx, lily, group) {
  const parts = [], posts = [];
  const len = L.t1 - L.t0 + 1.2;
  if (lily) for (let z = -len / 2 + 0.9, k = 0; z < len / 2; z += 1.5, k++) {
    const x = k % 2 ? 0.25 : -0.25;
    parts.push(paint(new THREE.CylinderGeometry(L.half + 0.1, L.half, 0.1, 18, 1, false, k * 2.4, Math.PI * 2 - 0.3).translate(x, 0.05 + (k % 2) * 0.03, z), k % 2 ? 0x6fae52 : 0x5f9a48));
    if (k % 3 === 1) parts.push(paint(new THREE.SphereGeometry(0.3, 8, 6).scale(1, 1.3, 1).translate((k % 2 ? 1 : -1) * (L.half + 0.35), 0.35, z), 0xf4a6c4)); // 길가 연꽃 봉오리
  } else {
    for (let z = -len / 2 + 0.25, k = 0; z < len / 2; z += 0.5, k++) { const r = Math.abs(Math.sin(k * 7.7)); parts.push(paint(new THREE.BoxGeometry(L.half * 2 - 0.12 + r * 0.24, 0.12, 0.45).rotateY((r - 0.5) * 0.06).translate((r - 0.5) * 0.1, 0.13 + (k % 2) * 0.02, z), k % 3 ? 0x9a7348 : 0x8a6540)); } // 널마다 길이와 놓인 각이 조금씩 다르다
    for (const x of [-1, 1]) for (const z of [-1, 1]) posts.push(logGeometry(0.12, 1.2, 0x7a5634, { seed: x * 2 + z, seg: 7 }).translate(x * (L.half + 0.1), 0.6, z * (len / 2 - 0.3)));
  }
  const place = (list) => {
    const m = addOutline(new THREE.Mesh(mergeSkinned(list), skinToon), 0.02);
    m.traverse((o) => { o.frustumCulled = false; }); // 길어서(41m) 둥근 지평선만큼 내려가면 둘레 공이 어긋난다
    m.position.set(sx + L.gx, 0, DG.z + L.gz);
    m.rotation.y = L.rot;
    group.add(m);
    return m;
  };
  if (posts.length) place(posts);
  return place(parts);
}

// 문 하나의 지금 모습: 가시덤불·고목은 열리면 땅속으로 꺼지고(rise 없음), 다리는 열리면 물속에서 떠오른다
function poseGate(g) {
  const u = g.open ? g.t : 0;
  g.m.visible = g.rise ? g.open : u < 1;
  g.m.position.y = g.rise ? -0.9 * (1 - u) ** 3 : -1.6 * u * u;
  g.m.scale.setScalar(g.rise ? 1 : 1 - 0.5 * u);
  g.m.rotation.z = g.rise ? 0 : Math.sin(u * 20) * 0.04 * (1 - u); // 처음엔 부르르 떨다가
}

// 가시덤불 문: 길목을 가로막은 짙은 풀숲(props.js 와 같은 잎) + 그 위로 휘어 넘어가는 가시덩굴. 열리면 땅속으로 스르르 꺼지며 작아진다
function buildGate(L, sx) {
  const parts = [], rand = seeded(31 + Math.round(L.gate * 10));
  const span = DG_PATH + 0.9, n = Math.round((span * 2) / 0.85) + 1, bush = bushMesh(n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const x = -span + (i / (n - 1)) * span * 2, z = (rand() - 0.5) * 0.3, s = 1.25 + rand() * 0.3;
    bush.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(Y, rand() * 6.28), new THREE.Vector3(s, s * 1.1, s)));
    bush.setColorAt(i, new THREE.Color(rand() < 0.5 ? 0x4b7d40 : 0x558a45)); // 들판 풀숲보다 짙게: 막힌 문인 줄 알게
  }
  for (let i = 0; i < 5; i++) { // 가시덩굴: 앞 땅에서 솟아 풀숲 위를 넘어 뒤로 떨어진다. 가시는 덩굴 바깥쪽으로
    const x = -span + ((i + 0.3 + rand() * 0.4) / 5) * span * 2, dx = (i % 2 ? 1 : -1) * (0.7 + rand() * 0.5), top = 1.5 + rand() * 0.3;
    const cane = new THREE.CatmullRomCurve3([[x - dx, -0.05, 0.85], [x - dx * 0.7, top * 0.68, 0.72], [x, top, 0], [x + dx * 0.7, top * 0.68, -0.72], [x + dx, -0.05, -0.85]].map((v) => new THREE.Vector3(...v)));
    parts.push(paint(new THREE.TubeGeometry(cane, 10, 0.04, 4), 0x7a5638));
    for (let k = 1; k < 9; k++) {
      const at = cane.getPointAt(k / 9), side = (k % 2 ? 1 : -1) * 0.8, out = new THREE.Vector3(side, at.y * 0.7, at.z * 1.2).normalize();
      parts.push(paint(new THREE.ConeGeometry(0.035, 0.17, 4, 1, true).translate(0, 0.1, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, out)).translate(at.x, at.y, at.z), 0xd9b98a));
    }
  }
  bush.computeBoundingSphere();
  for (const o of bush.children) o.boundingSphere = bush.boundingSphere;
  const g = new THREE.Group();
  g.add(bush, addOutline(new THREE.Mesh(mergeGeometries(parts.map((p) => p.toNonIndexed())), vertexColorToon), 0.015));
  g.position.set(sx + L.gx, 0, DG.z + L.gz);
  g.rotation.y = L.rot;
  return g;
}

// 가짜 샛길 끝을 막은 쓰러진 고목 (끝까지 안 열린다: 덤불 문과 달라 보이게)
function buildLog(L, sx) {
  const parts = [];
  const put = (geo, color) => parts.push(paint(geo, color));
  const span = 2 * DG_PATH + 3;
  parts.push(logGeometry(0.85, span, 0x74512f, { seed: 3, seg: 12, taper: 0.9, end: 0xc79a62 }).rotateZ(Math.PI / 2).translate(0, 0.8, 0)); // 양 끝은 부러진 단면
  for (let i = 0; i < 6; i++) { // 뽑힌 뿌리
    const a = (i / 6) * Math.PI * 2;
    put(new THREE.ConeGeometry(0.2, 1.5, 6).rotateX(a).translate(span / 2, 0.9 + Math.cos(a) * 0.9, Math.sin(a) * 0.9), 0x6a4a2c);
  }
  for (const [x, a] of [[-1.6, 0.5], [0.4, -0.4], [1.7, 0.7]]) put(new THREE.CylinderGeometry(0.1, 0.2, 1.4, 6).translate(0, 0.7, 0).rotateX(a).translate(x, 1.3, 0), 0x6a4a2c); // 부러진 가지
  for (const x of [-1.9, -0.4, 1.3]) put(new THREE.SphereGeometry(0.62, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.2, 0.45, 0.9).translate(x, 1.4, 0), 0x6f9a4e); // 이끼
  const m = addOutline(new THREE.Mesh(mergeSkinned(parts), skinToon), 0.025);
  m.position.set(sx + L.gx, 0, DG.z + L.gz);
  m.rotation.y = L.rot;
  return m;
}

// 고목 마당 가운데 큰 그루터기: 샛길 셋이 다 보이게 낮게 (잎이 있는 큰 나무를 세우면 위에서 보는 화면을 덮는다)
function buildStump(x, z, r) {
  const parts = [];
  const put = (geo, color) => parts.push(paint(geo, color));
  for (const a of [0.8, 2.9, 4.6]) put(new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.5, 0.8).translate(r * 0.72, 0.95, 0).rotateY(a), 0x6f9a4e); // 이끼
  const m = addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), vertexColorToon), 0.025);
  m.add(addOutline(new THREE.Mesh(bigStump(r, 1.1), grained(toon(0xffffff, { vertexColors: true }), 'bark')), TREE_LINE.trunk));
  m.position.set(x, 0, z);
  return m;
}

// 진짜 샛길 실마리: 고목 마당에서 그 샛길까지 줄지어 뜬 반딧불 · 땅에 찍힌 큰 곰 발자국. 판마다 진짜 길 것만 보인다
function buildClue(L, sx) {
  const g = new THREE.Group();
  const paws = [], pts = [];
  const rand = seeded(500 + L.b);
  let k = 0;
  for (let t = 4; t < L.len; t += 1.5) {
    const s = k++ % 2 ? 0.42 : -0.42;
    const x = sx + L.ax + L.ux * t + L.uz * s, z = DG.z + L.az + L.uz * t - L.ux * s;
    const paw = (r, lx, lz) => paws.push(new THREE.CircleGeometry(r, 12).rotateX(-Math.PI / 2).translate(lx, 0, lz).rotateY(L.rot).translate(x, 0.035, z));
    paw(0.27, 0, 0);
    for (const [lx, lz] of [[-0.27, 0.27], [-0.1, 0.4], [0.1, 0.4], [0.27, 0.27]]) paw(0.085, lx, lz);
  }
  g.add(new THREE.Mesh(mergeGeometries(paws), noSnow(toon(0x4a3826)))); // 눈 온 날에도 발자국은 보인다
  for (let t = 3; t < L.len + 2; t += 0.45) pts.push(sx + L.ax + L.ux * t + (rand() - 0.5) * 1.6, 0.9 + rand() * 1.1, DG.z + L.az + L.uz * t + (rand() - 0.5) * 1.6);
  const flies = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: 0xfff27a, size: 0.26, transparent: true, opacity: 0.95, depthWrite: false }));
  g.add(flies);
  g.visible = false;
  return { way: L.b, group: g, flies };
}

// 화면 위 가운데: 지금 구역 · 남은 몬스터
function makeHud() {
  const el = document.createElement('div');
  el.id = 'dgHud';
  el.className = 'hidden';
  document.body.appendChild(el);
  return el;
}

// 난이도 고르기 창: 던전 들어가는 포탈에 들어서면 뜬다. 내 레벨이 모자란 난이도는 잠겨 있다 (던전마다 입장 레벨이 다르다)
function makePicker(onPick, onBack, onClose) {
  const el = document.createElement('div');
  el.id = 'dgPick';
  el.className = 'hidden';
  el.innerHTML = `<button type="button" class="win-x dg-close" aria-label="창 닫기">${ICO.x}</button><h3></h3><p>난이도를 골라요.<br>구역의 몬스터를 모두 쓰러뜨려야 다음 길이 열려요</p><div class="dg-diffs"></div><button type="button" class="dg-close">그만두기</button>`;
  const list = el.querySelector('.dg-diffs');
  let kind = 0;
  const btns = DG_DIFFS.map((_, d) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.d = d;
    b.addEventListener('click', () => { if (!b.disabled) onPick(d, kind); });
    list.appendChild(b);
    return b;
  });
  // 파티 친구가 하고 있는 판으로 들어가기 (서버가 있다고 알려 줄 때만 맨 위에)
  const again = document.createElement('button');
  again.type = 'button';
  again.innerHTML = '<b>친구에게 가기</b><span></span>';
  again.addEventListener('click', () => onBack(kind));
  for (const b of el.querySelectorAll('.dg-close')) b.addEventListener('click', onClose);
  document.body.appendChild(el);
  return {
    // 서버 'dgCan': [던전 번호, 난이도, 입장료, 안에 있는 친구 이름들]
    again([k, d, fee, names]) {
      if (k !== kind || !DG_DIFFS[d]) return;
      again.querySelector('span').textContent = [`하던 ${DG_DIFFS[d].name} 던전`, names.join(', '), fee > 0 && `입장료 ${fee.toLocaleString()}원`].filter(Boolean).join(' · ');
      list.prepend(again);
    },
    open(myLv, k = 0, shopLv = 0, money = 0) {
      kind = k;
      again.remove();
      const DN = DUNGEONS[k];
      el.querySelector('h3').textContent = DN.name;
      btns.forEach((b, d) => {
        const D = DG_DIFFS[d];
        const need = dgEntryLv(k, d);
        const lv = dgLvRange(DN, d);
        const fee = dgFee(k, d, shopLv); // 입장료 (출발 전에 나가면 돌려받는다)
        b.disabled = myLv < need || money < fee;
        const feeText = fee > 0 ? ` · 입장료 ${fee.toLocaleString()}원` : ' · 입장료 없음';
        b.innerHTML = `<b>${D.name}</b><span>${myLv < need ? `Lv ${need}부터` : `입장 Lv ${need} · 몬스터 Lv ${lv[0]}~${lv[1]}${feeText}${money < fee ? ' (돈이 모자라요)' : ''}`}</span>`;
      });
      el.classList.remove('hidden');
    },
    close() { el.classList.add('hidden'); },
    get shown() { return !el.classList.contains('hidden'); },
  };
}

// 작은 창 하나 (div#id, 안에 html). 단추는 data-act 로 찾는다
export function makeBox(id, html, acts) {
  const el = document.createElement('div');
  el.id = id;
  el.className = 'dg-box hidden';
  el.innerHTML = acts.close ? `<button type="button" class="win-x" data-act="close" aria-label="창 닫기">${ICO.x}</button>${html}` : html; // 닫을 수 있는 창은 오른쪽 위 ✕
  for (const b of el.querySelectorAll('[data-act]')) b.addEventListener('click', () => acts[b.dataset.act]?.());
  document.body.appendChild(el);
  return el;
}

// 칸 하나에 펼친 던전 (땅·숲·꾸밈·가시덤불·나가는 포탈). 처음 들어가는 칸·던전만 그때, 장면마다 한 조각씩 만든다 (yield 마다 한 조각)
// 한꺼번에 만들면 들어서는 순간 0.3초 멈췄다 (2026-12-28 학생 기록)
// 꾸밈(dungeon-decor.js: 개울·곰굴·꿀나무 …)은 애기곰의 숲길 것이라 그 던전에만
function* buildSlot(group, k, kind) {
  const D = DUNGEONS[kind];
  const sx = DG_SLOTS[k];
  group.add(buildGround(sx, D));
  yield;
  const open = (lx, lz) => openness(lx, lz, D).open;
  const cull = D.water ? buildLagoon(group, sx, D) : D.rock ? (D.tomb ? buildWalls : buildRocks)(group, sx, D, open) : buildTrees(group, sx, D);
  if (D.rock) (D.tomb ? buildTombDecor : buildCaveDecor)(group, sx, D, open);
  yield;
  const traps = createTraps(group, sx, D);
  if (D.key === 'aegom') yield* buildDecor(group, sx, (lx, lz) => openness(lx, lz, D), (x, z, c) => grassAt(D, x, z, x - sx, z - DG.z, c));
  if (D.key === 'eomgom') buildForestDecor(group, sx, D, { cap: [0x7fe3e0, 0x7fe3e0, 0xa6f0c8, 0x7fe3e0, 0x9ad0ff], back: 'cave', glow: true });
  yield;
  const clues = D.links.filter((L) => D.ways.includes(L.b)).map((L) => buildClue(L, sx));
  for (const c of clues) group.add(c.group);
  for (const b of D.blocks ?? []) if (b.look !== 'glass' && b.look !== 'mirror') group.add((b.look === 'rock' ? buildRockBlock : b.look === 'ice' ? buildIcePillar : b.look === 'pillar' ? buildPillar : buildStump)(sx + b.dx, DG.z + b.dz, b.r)); // 큰 모래시계(glass)·거울(mirror)은 dungeon-traps.js 가
  yield;
  const gates = D.links.map((L) => {
    if (!L.need && !L.way) return null; // 문이 없는 길
    const m = D.water ? buildBridge(L, sx, L.b === D.bossZone, group) : L.way ? buildLog(L, sx) : D.rock ? (D.tomb ? buildTombGate : buildStoneGate)(L, sx, D) : buildGate(L, sx);
    group.add(m);
    return { m, open: false, t: 0, rise: !!D.water }; // 0번 문(입구 → 1구역)도 출발 전에는 닫혀 있다
  });
  yield;
  const exit = buildPortal(dgExitPortal(k, kind));
  group.add(exit.group, exit.label);
  // 탈출 포탈: 보스를 쓰러뜨리면 보스방에 솟아오름 (그 전엔 숨김)
  const clear = buildPortal(dgClearPortal(k, kind));
  clear.group.visible = clear.label.visible = false;
  group.add(clear.group, clear.label);
  return { kind, gates, clues, cull, traps, exit, clear, clearT: 0, labels: [exit.label, clear.label], fresh: true };
}

// onPick(난이도, 던전 번호) · onBack(던전 번호) 친구가 하던 판으로 · onGo() 출발 · onJoin(파티장 sid, 입장이면 true) 파티장의 물음에 답하기 · onLeave() 던전 나가기
// maps: 들어가는 포탈을 붙일 맵 { field, forest } (그 맵과 함께 보이고 숨는다)
export function createDungeon({ scene, maps, onPick, onBack, onGo, onJoin, onLeave }) {
  const slots = new Map(); // '칸:던전' → { group, steps: 만드는 중이면 buildSlot, 다 되면 null, …buildSlot 이 돌려준 것 }
  let slot = -1; // 지금 있는 칸 (밖이면 -1)
  let shown = null; // 지금 보이는 칸 그림 (다 만들어진 것만)
  let making = null; // 들어와서 만드는 중인 칸 그림
  let begun = false; // 이 장면에 땅을 만들었다: 나머지는 다음 장면부터
  const cur = () => shown;
  // 그 칸에 지금 펼친 던전(DG_KIND)의 그림을 보인다 (없으면 만든다)
  function showSlot() {
    for (const s of [shown, making]) if (s) s.group.visible = false;
    shown = making = null;
    if (slot < 0) return;
    const key = `${slot}:${DG_KIND[slot]}`;
    let s = slots.get(key);
    if (!s) {
      const group = new THREE.Group();
      scene.add(group);
      group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
      slots.set(key, s = { group, steps: buildSlot(group, slot, DG_KIND[slot]) });
      s.steps.next(); // 땅은 바로 (발밑이 비지 않게)
      begun = true;
    }
    s.group.visible = true;
    if (s.steps) making = s; else ready(s);
  }
  function ready(s) {
    shown = s;
    s.fresh = true; // 판이 바뀌었을 수 있다: 받는 판 상태대로 문을 바로 맞춘다
    s.traps?.reset();
  }
  // 만들던 칸을 이어서 만든다: 한 장면에 6ms 까지. 다 되면 그동안 받은 판 상태대로 문을 맞춘다
  function buildStep() {
    if (begun) { begun = false; return; }
    const s = making, until = performance.now() + 6;
    let r;
    do r = s.steps.next(); while (!r.done && performance.now() < until);
    if (!r.done) return;
    making = null;
    ready(Object.assign(s, r.value, { steps: null }));
    if (state?.[0] === slot) api.setState([slot, state[1], [...state[2]], ...state.slice(3)]);
  }
  // 던전마다 들어가는 포탈 (그 맵 그림에 붙임)
  const entries = [];
  const addEntry = (kind, map) => {
    const g = buildPortal(dgGateOf(kind));
    map.group.add(g.group, g.label);
    map.labels.push(g.label);
    entries.push(g);
  };
  DUNGEONS.forEach((D, kind) => { if (maps[D.gate.map]) addEntry(kind, maps[D.gate.map]); });

  const hud = makeHud();
  const picker = makePicker((d, kind) => { picker.close(); onPick(d, kind); }, (kind) => { picker.close(); onBack(kind); }, () => picker.close());
  // 출발 단추: 출발 전, 던전 안에 있는 동안 (함께 갈 친구를 기다렸다가 누른다)
  const go = makeBox('dgGo', '<button type="button" data-act="go">출발!</button><span></span>', { go: () => onGo() });
  const goSpan = go.querySelector('span');
  // 파티장이 들어가려 함: 입장·거절 (시간이 지나면 서버가 'dgAskEnd' 로 닫는다)
  let asker = null; // 물어본 파티장 sid
  const closeAsk = () => { askBox.classList.add('hidden'); asker = null; };
  const answer = (yes) => { if (asker) onJoin(asker, yes); closeAsk(); };
  const askBox = makeBox('dgAsk', '<p></p><div><button type="button" data-act="yes">입장</button><button type="button" data-act="no">거절</button></div>', { yes: () => answer(true), no: () => answer(false) });
  // ESC 메뉴: 던전 안에서만
  const menu = makeBox('dgMenu', `<h3></h3><p></p><button type="button" data-act="leave" class="dg-leave">던전 나가기</button><button type="button" data-act="close">계속하기</button>`, {
    leave: () => { menu.classList.add('hidden'); onLeave(); },
    close: () => menu.classList.add('hidden'),
  });
  // 태블릿에는 ESC 키가 없어서 화면에도 메뉴 단추 (안내 막대 오른쪽)
  const menuBtn = makeBox('dgMenuBtn', ('<button type="button" data-act="open" title="던전 메뉴 (ESC)">' + ei('☰') + ' 던전</button>'), { open: () => api.toggleMenu() });
  let state = null; // [칸, 열린 길목(비트), 쓰러뜨린 몬스터 차례 Set, 난이도, 사람 수, 출발했으면 1, 던전 번호]
  let hudText = '';
  let zone = 0; // 내가 있는 구역 (길목이면 마지막에 있던 구역)
  const zoneLeft = (DN, g, dead) => DN.zoneMobs[g].filter((i) => !dead.has(i)).length;
  // 진짜 샛길 구역: 길목 비트가 처음부터 알려 준다 (샛길이 없는 던전이면 undefined)
  const wayOf = (DN, open) => DN.links.find((L, i) => L.way && open >> i & 1)?.a;
  // 지금 할 일: 닿는 구역 가운데 아직 비우지 않은 곳. 문을 여는 데 안 드는 곳(샛길·둔덕)은 빼고, 보스는 따로
  function todo(DN, open, dead) {
    const near = dgReach(DN, open);
    const list = DN.zones.flatMap((zn, g) => (near.has(g) && DN.links.some((L) => L.need?.includes(g) && !(DN.rock && near.has(L.b))) && zoneLeft(DN, g, dead) ? [g] : []));
    if (!list.length) return `${DN.zones.at(-1).name} · 보스 <b>${DN.bossName}</b> Lv ${dgMobLv(DN, DN.boss, state[3])}`;
    const way = wayOf(DN, open);
    if (DN.ways.includes(zone) && zone !== way) return `길을 잃었어요 · ${ro(DN.zones[DN.links.find((L) => L.b === zone).a].name)} 돌아가요`;
    if (DN.links.some((L) => L.a === zone && DN.ways.includes(L.b))) return `${DN.zones[zone].name} · 길이 세 갈래예요. 둘레를 잘 살펴봐요`;
    if (list.length > 1) return `남은 몬스터 ${list.map((g) => `${DN.zones[g].name} <b>${zoneLeft(DN, g, dead)}</b>`).join(' · ')}`;
    const g = list[0];
    return `${DN.linear ? `${g}구역 · ` : ''}${DN.zones[g].name}&nbsp;&nbsp;남은 몬스터 <b>${zoneLeft(DN, g, dead)}</b> / ${DN.zoneMobs[g].length}`;
  }
  const mine = () => (state && state[0] === slot && state[3] >= 0 ? state : null);
  function renderHud() {
    const on = slot >= 0;
    const st = mine();
    let text = '';
    if (on && st) {
      const [, open, dead, d, n, started, kind] = st;
      const D = DG_DIFFS[d], DN = DUNGEONS[kind];
      const tag = `<i>${D.name}</i>`;
      if (!started) text = `${tag} ${DN.zones[0].name} · 함께 <b>${n}</b>명 · 출발하면 ${DN.linear ? '1구역 ' : ''}길이 열려요`;
      else if (dead.has(DN.boss)) text = `${tag} ${eul(DN.bossName)} 쓰러뜨렸어요! ${DN.zones.at(-1).name}에 열린 포탈로 나가요`;
      else text = `${tag} ${todo(DN, open, dead)}`;
    } else if (on) text = dgOf(slot).name;
    if (text !== hudText) { hudText = text; hud.innerHTML = text; }
    hud.classList.toggle('hidden', !on);
    menuBtn.classList.toggle('hidden', !on);
    go.classList.toggle('hidden', !(on && st && !st[5]));
    if (on && st && !st[5] && goSpan.textContent !== n2(st[4])) goSpan.textContent = n2(st[4]); // 바뀔 때만: 같은 글자라도 매 장면 쓰면 화면 배치를 다시 계산한다
    if (!on) menu.classList.add('hidden');
  }
  const n2 = (n) => (n > 1 ? `${n}명이 함께 가요` : '혼자 가요');

  const api = {
    get slot() { return slot; },
    // 나중에 만든 맵(사막)에도 그 맵의 던전 포탈을 붙인다
    attach(name, map) { DUNGEONS.forEach((D, kind) => { if (D.gate.map === name) addEntry(kind, map); }); },
    get cave() { return slot >= 0 && !!dgOf(slot).rock; }, // 굴 속: 비·눈이 안 온다
    get labels() { return cur()?.labels ?? []; },
    get diff() { return mine()?.[3] ?? -1; },
    get crowd() { return mine()?.[4] ?? 1; }, // 함께 들어간 사람 수
    get bossUp() { const D = slot >= 0 && dgOf(slot); return !!D && (!D.water || dgReach(D, DG_OPEN[slot]).has(D.bossZone)); }, // 보스가 나와 있는지: 늪 던전은 연잎 다리가 떠오를 때 솟아오른다
    get mist() { const D = slot >= 0 && dgOf(slot); return D && D.water ? D.zones[zone].mist ?? 1 : 0; }, // 물안개 짙기 (0 없음 · 1 바깥 늪만큼)
    get started() { return !!mine()?.[5]; },
    picker,
    // 문이 막 열림 (서버 'dgOpen'): 그 문 너머 구역으로 가자는 알림 글. 'dg' 보다 먼저 와서 DG_OPEN 은 아직 열리기 전
    openText(k, open) {
      const D = dgOf(k);
      const to = [...new Set(D.links.flatMap((L, i) => (L.need && (open & ~DG_OPEN[k]) >> i & 1 ? [L.b] : [])))];
      const g = to[0];
      if (!to.length) return '';
      if (g === 1) return `출발! ${D.linear ? '1구역 ' : ''}${ro(D.zones[1].name)} 가요`;
      const head = D.door ?? (D.water ? '다리가 떠올랐어요!' : '가시덤불이 걷혔어요!');
      if (to.length > 1) return `${head} ${to.map((i) => D.zones[i].name).join(' · ')}, 어느 쪽부터 갈까요?`;
      if (g === D.bossZone && D.water) return `연잎 다리가 떠올랐어요! ${D.zones[g].name}에서 ${iga(D.bossName)} 솟아올랐어요`;
      if (g === D.bossZone) return `${head} ${ro(D.zones[g].name)} 가는 길이 열렸어요`;
      return `${head} ${D.linear ? `${g}구역으로` : ro(D.zones[g].name)} 가요`;
    },
    // 서버가 알려 준 판 상태: [칸, 열린 길목(비트), [쓰러뜨린 몬스터 차례…], 난이도, 사람 수, 출발했으면 1, 던전 번호]. 문은 isBlocked 가 보는 DG_OPEN 에도 넣는다
    // 막 열린 문은 땅속으로 꺼지는 모습을 보여 준다 (그 칸에 처음 들어와 받은 것이면 바로 열린 채로)
    setState([k, open, dead, d, n, started, kind = 0]) {
      DG_OPEN[k] = open;
      const was = DG_KIND[k];
      DG_KIND[k] = kind;
      state = [k, open, new Set(dead), d, n, started, kind];
      if (k === slot && (was !== kind || !(shown ?? making))) showSlot(); // 이 칸에 다른 던전이 펼쳐짐: 그 던전 그림으로
      const s = k === slot ? shown : null;
      if (s) {
        const first = s.fresh;
        s.fresh = false;
        for (const c of s.clues) c.group.visible = c.way === wayOf(DUNGEONS[kind], open);
        s.gates.forEach((g, i) => {
          const o = !!(open >> i & 1);
          if (!g || o === g.open && !first) return;
          g.open = o;
          g.t = o && first ? 1 : 0;
          poseGate(g);
        });
        const won = state[2].has(DUNGEONS[kind].boss);
        if (won !== s.clear.group.visible) {
          s.clear.group.visible = s.clear.label.visible = won;
          s.clearT = won && !first ? 0 : 1; // 막 쓰러뜨렸으면 솟아오르는 모습, 이미 깬 판에 들어오면 그대로
          s.clear.group.scale.setScalar(s.clearT);
        }
      }
      renderHud();
      return state[2];
    },
    // 던전 칸 k 에 들어감 (-1: 나감)
    enter(k) {
      if (k < 0 && slot >= 0 && state?.[0] === slot) state = null; // 나가면 지난 판 상태를 버린다 (다시 들어올 때 옛 판이 잠깐 보이지 않게)
      slot = k;
      zone = 0;
      showSlot();
      if (k >= 0) {
        picker.close();
        closeAsk();
        if (state?.[0] === k) api.setState([k, state[1], [...state[2]], state[3], state[4], state[5], state[6]]); // 순간이동보다 판 상태가 먼저 왔으면
      }
      renderHud();
    },
    // 파티장이 들어가려 한다: 입장 / 거절
    ask(sid, name, d, kind = 0) {
      const D = DG_DIFFS[d], DN = DUNGEONS[kind] ?? DUNGEONS[0];
      asker = sid;
      picker.close();
      askBox.querySelector('p').textContent = `${name}님이 ${D?.name ?? ''} ${DN.name}에 들어가려고 해요. 함께 들어갈까요?`;
      askBox.classList.remove('hidden');
    },
    closeAsk,
    // ESC: 던전 안이면 메뉴를 열고 닫는다. 연 것이 있으면 true
    toggleMenu() {
      if (slot < 0) return false;
      const st = mine();
      menu.querySelector('h3').textContent = dgOf(slot).name;
      menu.querySelector('p').textContent = st ? `${DG_DIFFS[st[3]].name} · ${st[4] > 1 ? '친구가 남아 있으면 포탈에서 다시 들어올 수 있어요' : '나가면 이 판은 끝나요'}` : '';
      menu.classList.toggle('hidden');
      return true;
    },
    // 탈출 포탈 (보스를 쓰러뜨린 판에서만, 아니면 null)
    get clearPortal() { const st = mine(); return st && st[2].has(DUNGEONS[st[6]].boss) ? dgClearPortal(slot, st[6]) : null; },
    get menuOpen() { return !menu.classList.contains('hidden'); },
    iceAt(x, z) { return !!cur()?.traps?.iceAt(x, z); }, // 얼음 바닥 방의 미끄러운 자리 (dungeon-traps.js)
    // ctx: 방 기믹이 쓰는 것 (dungeon-traps.js update): 같은 칸 학생들 · 몬스터 · 내 캐릭터에게 하는 일
    update(t, dt, me, ctx = null) {
      for (const g of entries) g.update(t);
      if (making) buildStep();
      const s = cur();
      if (!s) return;
      if (me) { const g = dgZoneAt(me.x, me.z); if (g >= 0) zone = g; }
      renderHud(); // 내가 있는 구역에 따라 할 일이 바뀐다
      for (const c of s.clues) c.flies.position.y = Math.sin(t * 1.3) * 0.18; // 반딧불이 둥실
      s.cull?.();
      if (s.traps && ctx) {
        const st = mine(), DN = DUNGEONS[s.kind], near = st && dgReach(DN, st[1]);
        s.traps.update(dt, { ...ctx, me, here: me ? dgZoneAt(me.x, me.z) : -1, lv: dgLvRange(DN, Math.max(0, st?.[3] ?? 0))[0], live: (g) => !!st?.[5] && near.has(g) && zoneLeft(DN, g, st[2]) > 0, left: (g) => (st ? zoneLeft(DN, g, st[2]) : 1) });
      }
      s.exit.update(t);
      if (s.clear.group.visible) {
        s.clear.update(t);
        if (s.clearT < 1) { s.clearT = Math.min(1, s.clearT + dt / 0.8); const u = s.clearT; s.clear.group.scale.setScalar(1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2); } // 0.8초 동안 뿅 솟아오름
      }
      for (const g of s.gates) {
        if (!g?.open || g.t >= 1) continue;
        g.t = Math.min(1, g.t + dt / 1.2); // 1.2초 동안 꺼지거나 떠오름
        poseGate(g);
      }
    },
  };
  return api;
}
