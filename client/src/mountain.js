// 눈꽃 설산 (docs/설산_사냥터_설계.md): 안개 늪 서쪽 너머 Lv50~60 사냥터. 자리·길·표지·단 높이·부딪힘은 shared/mountain.js
// 여기서는 땅(눈 · 절벽 면 · 다진 눈길 · 얼음 호수 · 온천 물) · 절벽 바위 · 자작나무 · 전나무 · 얼음 기둥 · 표지(산장·물레방아·돌탑·온천·폭포·뼈·다리·대피소·얼음 문·꼭대기 깃발) · 모닥불 · 눈 발자국 · 포탈만 그린다
// 사막처럼 넓어서 게임을 켤 때 만들지 않고 처음 들어갈 때 만든다 (main.js showMount). 설산 안에 있을 때만 보인다
import * as THREE from 'three';
import { gatherCells } from './gather-cells.js';
import {
  MOUNT, MOUNT_EDGE, MOUNT_MID, MOUNT_MAP, MOUNT_PATH_HALF, RESTS, LODGE, SPRING, SHELTER, LAKE, MILL, TOWERS, FISH_HUT, FISH_HOLES, FISH_HOLE_R, FALLS, BIG_BONES, ICE_GATE, CREVASSE, BRIDGE, SUMMIT_FLAG, CAMPFIRES,
  mountEdge, mountPathDist, mountZone, cliffZ, lakeIn, crevasseIn, driftIn,
} from '../../shared/mountain.js';
import { PORTALS, terrainH, mountTerrainSteps } from '../../shared/world.js';
import { GLOWS, basic, toon, noSnow, swayToon, windToon, vertexColorToon, vertexColorToonMany, litToon, skinToon, stoneToon, stoneToonMany, addOutline, TREE_LINE, instancedCells, tiled, paint, cullMesh } from './materials.js';
import { mergeStones, hasStone, shadeFacets, pebble, snowRock, stony } from './stones.js';
import { mergeSkinned, wear, logGeometry, hewn, roofSlope } from './surface.js';
import { snowGround, edgeLayer } from './village.js';
import { grassTuft, bladed } from './grass.js';
import { makeFx } from './build.js';
import { buildPortal } from './portal.js';
import { buildMountStops } from './sled.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GATE = PORTALS.find((p) => p.mount); // 설산 → 마을 포탈
const smooth = THREE.MathUtils.smoothstep;
const C = (h) => new THREE.Color(h);
// 땅 색: 눈밭(따뜻한 흰 눈) → 호수 단(푸른 눈) → 봉우리(찬 눈). [볕 드는 쪽, 그늘진 골]
const SNOW = [C(0xf6f8fb), C(0xeaf2fb), C(0xe2ebf7)];
const SNOW_B = [C(0xe3ebf4), C(0xd5e3f2), C(0xccd9ec)];
const CLIFF = C(0x7f8ca3), CLIFF_B = C(0x5f6b84), LEE = C(0xb3c6e0), PATH = C(0xc9d6e6), ICE = C(0xb7e2f4), ICE_IN = C(0x86c9ea), HOT = C(0x6fd2c6), CRACK = C(0x3f6a9a), DRIFT = C(0xa9c3e6), FAR = C(0x97a5bb);
const noise = (x, z) => (Math.sin(x * 0.21) * Math.cos(z * 0.24) + Math.sin((x + z) * 0.11) * 0.6) * 0.5 + 0.5;
const zoneT = (x, z) => smooth(cliffZ(0, x) - z, -6, 6) + smooth(cliffZ(1, x) - z, -6, 6); // 0 눈밭 ~ 2 봉우리 (절벽에서 섞인다)
const mix3 = (list, t, out) => (t < 1 ? out.copy(list[0]).lerp(list[1], t) : out.copy(list[1]).lerp(list[2], t - 1));
const springIn = (x, z) => SPRING.water - Math.hypot(x - SPRING.x, z - SPRING.z);

// 땅: 눈은 꼭짓점 색으로 이미 하얗다. 날씨 눈(snowGround)은 그 위에 얇게만 덮여 길이 지워지지 않는다 ('mud' 틀)
// 로딩 막대: 만드는 시간 가운데 땅의 몫 · 그 가운데 높이 지도의 몫 · 땅 뒤의 조각 수 (2027-01-02 에 잰 것. 모양을 더 넣어 조금 달라져도 막대만 살짝 어긋난다)
const GROUND_PART = 0.8, GRID_PART = 0.35, PARTS = 34;
function* buildGround() {
  const grid = mountTerrainSteps();
  for (let r = grid.next(); !r.done; r = grid.next()) yield r.value * GRID_PART;
  const size = Math.max(MOUNT.x1 - MOUNT.x0, MOUNT.z1 - MOUNT.z0) + 2 * MOUNT_EDGE;
  const seg = Math.round(size / 2); // 높이 지도와 같은 2m 칸
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).translate(MOUNT_MID.x, 0, MOUNT_MID.z);
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), a = new THREE.Color(), n = new THREE.Vector3();
  const path = edgeLayer(geo, 'aPath'), water = edgeLayer(geo, 'aWater');
  for (let i = 0; i < pos.count; i++) {
    if (i % 3000 === 2999) yield GRID_PART + (i / pos.count) * (GROUND_PART - GRID_PART);
    const x = pos.getX(i), z = pos.getZ(i), t = zoneT(x, z);
    // 높이는 셰이더가 올리므로 땅 그림은 평평하다: 볕(법선)과 색으로 비탈을 드러낸다. 높이 지도에서 읽는다 (mountHeight 를 점마다 다섯 번 부르면 들어올 때 멈칫한다)
    const sx = (terrainH(x + 2, z) - terrainH(x - 2, z)) / 4, sz = (terrainH(x, z + 2) - terrainH(x, z - 2)) / 4, steep = Math.hypot(sx, sz);
    mix3(SNOW, t, c).lerp(mix3(SNOW_B, t, a), noise(x, z) * 0.75);
    n.set(-sx, 1, -sz).normalize(); nor.setXYZ(i, n.x, n.y, n.z);
    c.lerp(LEE, smooth(steep, 0.08, 0.4) * 0.55); // 눈더미 비탈은 푸른 그늘
    c.lerp(a.copy(CLIFF).lerp(CLIFF_B, noise(x * 3, z * 0.6)), smooth(steep, 0.55, 1.05) * 0.92); // 가파른 절벽 면은 바위가 드러난다
    const deep = driftIn(x, z);
    if (deep > -2) c.lerp(DRIFT, smooth(deep, -1.5, 1.5) * 0.6); // 깊은 눈더미: 푸르스름하게 가라앉은 빛
    const crack = crevasseIn(x, z);
    if (crack > -2) c.lerp(CRACK, smooth(crack, -1, 2) * 0.85); // 얼음 골짜기 속
    const out = -mountEdge(x, z); // 바깥 둘레 산
    if (out > 0) c.lerp(FAR, smooth(out, 2, 12) * 0.45);
    path(i, PATH, MOUNT_PATH_HALF - mountPathDist(x, z));
    const ice = lakeIn(x, z), hot = springIn(x, z);
    if (hot > ice) water(i, HOT, hot); else water(i, a.copy(ICE).lerp(ICE_IN, smooth(ice, 2, 26)), ice);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return tiled(geo, seg, snowGround(toon(0xffffff, { vertexColors: true }), 'mud'));
}

// ── 모양 틀 ──
const bare = (g) => { g.deleteAttribute('uv'); return g; };
const flat = (g) => (g.index ? g.toNonIndexed() : g);
// 돌(stones.js)이 섞였으면 면마다 밝기를 달리하고 결 자리를 남긴다 (userData.stone → skin 이 돌결 재질을 고른다)
const merge = (parts) => {
  const stone = hasStone(parts), m = stone ? mergeStones(parts.map((g, i) => (g.userData.stone ? shadeFacets(g, i) : flat(g)))) : mergeGeometries(parts.map((g) => flat(bare(g))));
  if (stone) m.userData.stone = true;
  m.computeBoundingSphere();
  return m;
};
const skin = (g, many = false) => (g.userData.stone ? (many ? stoneToonMany : stoneToon) : many ? vertexColorToonMany : vertexColorToon);
const box = (w, h, d, c) => paint(new THREE.BoxGeometry(w, h, d), c);
const WHITE = 0xf6faff, WOOD = 0x8a5c38, WOOD_D = 0x6b4630, STONE = 0x9aa2b0, STONE_D = 0x7b8494, ICE_C = 0xb9e3f6, ICE_L = 0xdaf2fc;
// 자작나무: 검은 무늬가 진 흰 줄기 · 잎이 진 가지 · 가지 끝에 얹힌 눈
function birchGeometry(seg = 7) {
  const parts = [paint(new THREE.CylinderGeometry(0.1, 0.17, 4.6, seg).translate(0, 2.3, 0), 0xf4efe4)];
  for (let i = 0; i < 6; i++) parts.push(box(0.2, 0.07, 0.04, 0x4a4038).translate(0, 0.5 + i * 0.62, 0.135 - i * 0.008).rotateY(i * 2.1));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.15, y = 2.5 + i * 0.36, len = 1.5 - i * 0.12, tilt = 0.75 + (i % 2) * 0.2;
    parts.push(paint(new THREE.CylinderGeometry(0.02, 0.05, len, 4).translate(0, len / 2, 0).rotateZ(-tilt).rotateY(a).translate(0, y, 0), 0xe6dece));
    parts.push(paint(new THREE.SphereGeometry(0.3, 6, 4).scale(1.1, 0.42, 0.9).translate(Math.sin(tilt) * len * 0.8, Math.cos(tilt) * len * 0.8 + 0.08, 0).rotateY(a).translate(0, y, 0), WHITE));
  }
  parts.push(paint(new THREE.SphereGeometry(0.34, 6, 4).scale(1, 0.5, 1).translate(0, 4.7, 0), WHITE));
  return merge(parts);
}
// 전나무: 층층이 가지 · 층마다 얹힌 눈
function firGeometry(seg = 9) {
  const parts = [paint(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 6).translate(0, 0.55, 0), 0x6b4a32)];
  for (let i = 0; i < 4; i++) {
    const r = 1.55 - i * 0.33, y = 1.55 + i * 0.95;
    parts.push(paint(new THREE.ConeGeometry(r, 1.55, seg).translate(0, y, 0), i % 2 ? 0x2f6b55 : 0x3a7a60));
    parts.push(paint(new THREE.ConeGeometry(r * 0.74, 1.0, seg).translate(0, y + 0.33, 0), WHITE));
  }
  return merge(parts);
}
// 얼음 기둥: 비스듬히 솟은 얼음 결정 셋
function spikeGeometry() {
  return merge([[0, 0, 0.42, 2.9, 0, ICE_C], [0.45, 0.1, 0.3, 1.9, 0.3, ICE_L], [-0.35, 0.3, 0.26, 1.5, -0.35, 0x9fd4ee], [0.1, -0.4, 0.2, 1.1, 0.2, ICE_L]]
    .map(([x, z, r, h, tilt, c]) => paint(new THREE.ConeGeometry(r, h, 5).translate(0, h / 2 - 0.1, 0).rotateZ(tilt).translate(x, 0, z), c)));
}
// 길 깃대: 돌무더기에 꽂은 막대와 주황 깃발 (앞뒤 두 겹). 눈보라 속에서도 보이게 짙은 색
function flagGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.045, 0.06, 2.9, 5).translate(0, 1.45, 0), WOOD_D), paint(new THREE.SphereGeometry(0.09, 6, 5).translate(0, 2.94, 0), 0xf0c14b)];
  for (const f of [1, -1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0.04, 2.8, 0, 0.04, 2.05, 0, 1.15, 2.4, 0], 3)); g.setIndex(f > 0 ? [0, 1, 2] : [0, 2, 1]); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); parts.push(paint(g, 0xf0763a)); }
  for (let i = 0; i < 5; i++) parts.push(paint(pebble(0.2 + (i % 2) * 0.06).translate(Math.cos(i * 1.26) * 0.24, 0.1, Math.sin(i * 1.26) * 0.24), i % 2 ? STONE : STONE_D));
  parts.push(paint(new THREE.SphereGeometry(0.3, 6, 4).scale(1, 0.35, 1).translate(0, 0.26, 0), WHITE));
  return merge(parts);
}
// 눈 위로 나온 마른 잔가지: 가는 줄기 넷이 꺾여 올라가며 곁가지를 하나씩 낸다 (곧은 고깔을 꽂으면 송곳처럼 보였다)
function twigGeometry() {
  const parts = [], UP = new THREE.Vector3(0, 1, 0);
  const stick = (a, b, r0, r1, c) => { // a 에서 b 로 가늘어지는 막대 (끝은 막지 않는다)
    const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), len = v.length();
    parts.push(paint(new THREE.CylinderGeometry(r1, r0, len, 3, 1, true).translate(0, len / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.normalize())).translate(...a), c));
  };
  for (const [a, h, out, c] of [[0.2, 0.74, 0.24, 0x86705c], [1.9, 0.52, 0.34, 0x6b5646], [3.4, 0.64, 0.28, 0x7a6350], [5.0, 0.42, 0.36, 0x6b5646]]) {
    const at = (t, y, da = 0) => [Math.cos(a + da) * out * t, h * y, Math.sin(a + da) * out * t], mid = at(0.42, 0.52);
    stick(at(0.05, -0.04), mid, 0.02, 0.014, c);
    stick(mid, at(1, 1, 0.3), 0.014, 0.004, c);
    stick(mid, at(1.15, 0.8, -0.65), 0.011, 0.003, c);
  }
  return merge(parts);
}
// 길가 잔것 (무릎 아래 크기라 외곽선 없이 가볍게)
const BIT_GEO = {
  mound: () => merge([paint(new THREE.SphereGeometry(0.62, 8, 5).scale(1.35, 0.4, 1).translate(0, 0.04, 0), 0xf3f8fe), paint(new THREE.SphereGeometry(0.36, 7, 4).scale(1.2, 0.42, 1).translate(0.55, 0.02, 0.2), 0xe9f1fa)]),
  twig: () => twigGeometry(),
  stones: () => merge([[0, 0, 0.26, 0], [0.44, 0.12, 0.17, 1], [-0.22, 0.36, 0.14, 2]].flatMap(([x, z, r, k]) => [paint(pebble(r).scale(1.15, 0.7, 1).rotateY(k * 1.3).translate(x, r * 0.35, z), k % 2 ? STONE : STONE_D), paint(new THREE.SphereGeometry(r * 0.8, 6, 4).scale(1.1, 0.35, 1).translate(x, r * 0.62, z), WHITE)])),
  tuft: (far) => grassTuft('snow', far), // 마른 풀 (grass.js)
};
// 하나씩 있는 큰 것: 자리에 맞춰 놓은 조각들을 한 메시로 (멀거나 화면 밖이면 cullMesh 가 뺀다)
function putOne(group, parts, tall, line = 0.04) {
  const geo = merge(parts), mesh = new THREE.Mesh(geo, skin(geo));
  if (line) addOutline(mesh, line);
  mesh.geometry.computeBoundingSphere();
  cullMesh(mesh, tall);
  group.add(mesh);
}
// 사람이 만든 것: 나뭇결·돌결·천 얼룩이 있는 겉면으로 (surface.js). mat: 밤에 창불이 켜지는 집은 litToon
function putBuilt(group, parts, tall, line = 0.04, mat = skinToon) {
  const mesh = new THREE.Mesh(mergeSkinned(parts.map((g, i) => (g.userData.stone ? shadeFacets(wear(g, 'stone'), i) : g))), mat);
  if (line) addOutline(mesh, line);
  mesh.geometry.computeBoundingSphere();
  cullMesh(mesh, tall);
  group.add(mesh);
}
const at = (parts, o, rot = 0) => parts.map((g) => g.rotateY(rot).translate(o.x, 0, o.z));
// 맞배지붕: 세모 벽 둘 · 너와를 인 비탈 둘 · 그 위에 얹힌 눈 (폭 w · 깊이 d · 처마 높이 y · 용마루까지 up). 눈은 처마보다 짧고 끝이 들쭉날쭉해 밑의 너와가 드러난다
function gable(w, d, y, up, wall, skin = 'wood') {
  const tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, up)]);
  const k = up / (w / 2), side = (g, s) => g.rotateY(s * Math.PI / 2), eave = w / 2 + 0.42; // roofSlope 는 z 쪽으로 오르는 비탈이라 옆으로 돌려 앉힌다
  return [wear(paint(new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }).translate(0, y, -d / 2), wall), skin),
    ...[-1, 1].flatMap((s) => [
      side(roofSlope(d + 0.8, [eave, y + up - eave * k + 0.06], [0, y + up + 0.06], WOOD_D, { thick: 0.16, skin: 'shake', moss: 0, seed: s + 2 }), s),
      side(wear(roofSlope(d + 0.62, [eave - 0.2, y + up - (eave - 0.2) * k + 0.27], [0, y + up + 0.27], WHITE, { thick: 0.28, rag: 0.13, sag: 0.05, moss: 0, dark: 0xc3d4ea, seed: s + 5 }), null), s),
    ]),
    wear(paint(new THREE.CylinderGeometry(0.24, 0.24, d + 0.6, 7).rotateX(Math.PI / 2).scale(1.25, 0.7, 1).translate(0, y + up + 0.3, 0), WHITE), null)]; // 용마루에 쌓인 눈
}
// 통나무 산장: 통나무 벽 · 눈 덮인 지붕 · 불 켜진 창 · 굴뚝 · 장작더미. 문은 남쪽
function lodgeParts() {
  const parts = [box(6.9, 2.6, 4.1, WOOD_D).translate(0, 1.3, 0), ...[[0, 2.06, 7.3, 0.35], [0, -2.06, 7.3, 0.35], [3.46, 0, 0.35, 4.3], [-3.46, 0, 0.35, 4.3]].map(([x, z, w, d]) => hewn(w, 0.2, d, STONE_D, x + z, 0.08).translate(x, 0, z))]; // 통나무 뒤를 막는 속 · 주춧돌
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { // 벽: 앞뒤와 옆 통나무가 반 층씩 엇갈려 모서리에서 서로 물린다
    const tone = [WOOD, 0x94653e, 0x80542f][(i + (s > 0 ? 1 : 0)) % 3], o = (k) => ({ seed: i * 5 + s + k, seg: 7, taper: 0.06, end: 0xd9ad76 });
    parts.push(logGeometry(0.2, 7.8, tone, o(1)).rotateZ(Math.PI / 2).translate(0, 0.36 + i * 0.36, s * 2.03));
    if (i < 6) parts.push(logGeometry(0.2, 5.0, tone, o(9)).rotateX(Math.PI / 2).translate(s * 3.43, 0.54 + i * 0.36, 0));
  }
  parts.push(...gable(7.2, 4.4, 2.6, 2.1, 0x7a5234));
  parts.push(wear(box(1.15, 1.95, 0.14, 0x6a4a32), 'plank').translate(1.1, 0.98, 2.24), ...[0.5, 1.5].map((y) => box(1.05, 0.1, 0.06, 0x4a3324).translate(1.1, y, 2.33)), ...[-1, 1].map((s) => box(0.12, 2.1, 0.24, WOOD_D).translate(1.1 + s * 0.62, 1.05, 2.22)), box(1.5, 0.14, 0.3, WOOD_D).translate(1.1, 2.06, 2.26), box(1.4, 0.13, 0.42, WHITE).translate(1.1, 2.18, 2.3)); // 널문 · 문틀 · 그 위의 눈
  for (const x of [-2.1, -0.6]) parts.push(box(1.05, 0.95, 0.1, 0xffd98a).translate(x, 1.55, 2.24), box(1.2, 0.09, 0.14, WOOD_D).translate(x, 1.55, 2.27), box(0.09, 1.0, 0.14, WOOD_D).translate(x, 1.55, 2.27));
  parts.push(wear(box(0.9, 1.9, 0.9, STONE), 'wall').translate(-2.3, 4.3, -0.9), hewn(1.06, 0.16, 1.06, STONE_D, 4, 0.06).translate(-2.3, 5.2, -0.9), box(0.98, 0.18, 0.98, WHITE).translate(-2.3, 5.43, -0.9));
  for (let i = 0; i < 7; i++) parts.push(logGeometry(0.16, 1.2, i % 2 ? 0x9a6a42 : WOOD, { seed: i, seg: 7 }).rotateX(Math.PI / 2).translate(4.3 + (i % 4) * 0.34 + (i > 3 ? 0.17 : 0), 0.17 + (i > 3 ? 0.3 : 0), 1.2));
  return at(parts, LODGE);
}
// 얼어붙은 물레방아: 돌집 · 고드름이 달린 큰 바퀴 (동쪽)
function millParts() {
  const parts = [wear(box(4.6, 2.8, 4.2, STONE), 'wall').translate(0, 1.4, 0), ...gable(4.6, 4.2, 2.8, 1.7, 0x8f96a3, 'wall'), wear(box(1.0, 1.8, 0.14, 0x6a4a32), 'plank').translate(-0.8, 0.9, 2.14), ...[0.5, 1.35].map((y) => box(0.9, 0.1, 0.06, 0x4a3324).translate(-0.8, y, 2.23)), hewn(1.5, 0.26, 0.34, STONE_D, 3, 0.08).translate(-0.8, 1.8, 2.12)]; // 막돌로 쌓은 집 · 널문 · 문 위 돌
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) for (let i = 0; i < 5; i++) parts.push(hewn(i % 2 ? 0.44 : 0.62, 0.56, i % 2 ? 0.62 : 0.44, i % 2 ? STONE_D : 0xa9b1bf, i + sx * 3 + sz * 7, 0.06).translate(sx * 2.12, i * 0.56, sz * 1.92)); // 모서리 돌: 긴 쪽이 번갈아 물린다
  const wheel = [paint(new THREE.TorusGeometry(2.1, 0.17, 6, 18), WOOD), paint(new THREE.TorusGeometry(1.5, 0.1, 5, 16), WOOD_D), paint(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 8).rotateX(Math.PI / 2), WOOD_D)];
  for (let i = 0; i < 4; i++) wheel.push(box(4.1, 0.13, 0.13, WOOD_D).rotateZ(i * Math.PI / 4));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; wheel.push(box(0.12, 0.5, 0.8, WOOD).rotateZ(a).translate(Math.cos(a + Math.PI / 2) * 2.1, Math.sin(a + Math.PI / 2) * 2.1, 0)); }
  for (let i = 0; i < 7; i++) wheel.push(paint(new THREE.ConeGeometry(0.09, 0.7 + (i % 3) * 0.3, 5).rotateX(Math.PI).translate(-1.5 + i * 0.5, -1.4 - Math.abs(i - 3) * -0.12 - 0.3, 0), ICE_L)); // 바퀴에 매달린 고드름
  parts.push(...wheel.map((g) => g.rotateY(Math.PI / 2).translate(2.95, 2.0, 0)));
  parts.push(paint(new THREE.SphereGeometry(2.2, 10, 5).scale(1, 0.18, 1.6).translate(3.4, 0.02, 0), ICE_C)); // 얼어붙은 물길
  return at(parts, MILL);
}
// 눈 덮인 돌탑 무리
function towerParts() {
  const parts = [];
  for (const [dx, dz, n, s] of [[0, 0, 7, 1], [2.6, 1.2, 5, 0.75], [-2.4, 1.6, 6, 0.85], [1.2, -2.4, 4, 0.7], [-1.6, -2, 3, 0.65]]) {
    let y = 0;
    for (let i = 0; i < n; i++) { const r = (0.62 - i * 0.07) * s, h = r * 0.62; parts.push(paint(pebble(r).scale(1.15, 0.55, 1).rotateY(i * 1.3).translate(dx + Math.sin(i * 2) * 0.04, y + h * 0.5, dz), i % 2 ? STONE : STONE_D)); y += h; }
    parts.push(paint(new THREE.SphereGeometry(0.3 * s, 7, 4).scale(1.1, 0.5, 1).translate(dx, y + 0.02, dz), WHITE));
  }
  return at(parts, TOWERS);
}
// 온천: 못을 두른 둥근 돌 · 나무 통과 걸상 (물은 땅 그림, 김은 makeFx)
function springParts() {
  const parts = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 0.2417; if (Math.sin(a * 2 + 0.6) > 0.82) continue; // 남동쪽은 터서 다가설 자리를 둔다
    const d = SPRING.water + 0.1 + Math.sin(i * 2.3) * 0.2, r = 0.42 + ((i * 0.37) % 1) * 0.3;
    parts.push(paint(pebble(r).scale(1.2, 0.72, 1).rotateY(i).translate(Math.cos(a) * d, r * 0.25, Math.sin(a) * d), [STONE, STONE_D, 0xb3bac6][i % 3]));
    if (i % 3 === 0) parts.push(paint(new THREE.SphereGeometry(r * 0.8, 6, 4).scale(1.1, 0.4, 1).translate(Math.cos(a) * d, r * 0.62, Math.sin(a) * d), WHITE));
  }
  parts.push(paint(new THREE.CylinderGeometry(0.42, 0.36, 0.6, 10).translate(6.4, 0.3, 2.2), WOOD), paint(new THREE.TorusGeometry(0.41, 0.03, 4, 12).rotateX(Math.PI / 2).translate(6.4, 0.5, 2.2), 0x4a3b2e));
  parts.push(box(1.7, 0.12, 0.5, WOOD).translate(6.2, 0.45, 4.2), ...[-0.7, 0.7].map((k) => box(0.12, 0.45, 0.45, WOOD_D).translate(6.2 + k, 0.22, 4.2)));
  return at(parts, SPRING);
}
// 돌 대피소: 돌을 둥글게 쌓은 집 · 눈 덮인 지붕 · 남쪽 문 · 문 옆 등불
function shelterParts() {
  const dome = paint(new THREE.SphereGeometry(3.1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1), STONE), uv = dome.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 18.7, uv.getY(i) * 4.9); // 둥근 벽을 펼친 길이(m)로: 막돌 줄눈이 둘레를 따라 이어진다 (18.7 = 그림 너비의 배수라 이음매가 없다)
  dome.userData.flat = true;
  const parts = [wear(dome, 'wall'), paint(new THREE.SphereGeometry(2.7, 12, 5, 0, Math.PI * 2, 0, Math.PI / 3.1).scale(1, 0.95, 1).translate(0, 0.42, 0), WHITE)];
  for (let i = 0; i < 14; i++) { const a = i * 0.449; parts.push(paint(pebble(0.5).scale(1.2, 0.7, 1).rotateY(i).translate(Math.cos(a) * 3.05, 0.25, Math.sin(a) * 3.05), i % 2 ? STONE_D : 0xb3bac6)); }
  parts.push(box(1.3, 1.9, 0.5, 0x3a3038).translate(0, 0.95, 2.86), hewn(2.1, 0.32, 0.78, STONE_D, 8, 0.07).translate(0, 1.96, 2.9), ...[-1, 1].flatMap((k) => [0, 1, 2].map((i) => hewn(i % 2 ? 0.3 : 0.38, 0.67, 0.72, i % 2 ? 0xa9b1bf : STONE_D, k * 5 + i, 0.07).translate(k * 0.82, i * 0.66, 2.9)))); // 문 양옆에 쌓은 돌
  parts.push(paint(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 5).translate(1.9, 0.85, 3.3), WOOD_D), box(0.34, 0.4, 0.34, 0xffd98a).translate(1.9, 1.85, 3.3), box(0.42, 0.08, 0.42, WOOD_D).translate(1.9, 2.08, 3.3));
  return at(parts, SHELTER);
}
// 팽팽하지 않은 천: 가운데 줄을 안으로 당겨 살짝 처지게
const slack = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) < 0.01) p.setXYZ(i, p.getX(i) * 0.88, p.getY(i), p.getZ(i) * 0.88); g.computeVertexNormals(); return g; };
// 얼음낚시 천막과 얼음 구멍
function fishParts() {
  const parts = [];
  for (let i = 0; i < 8; i++) parts.push(wear(paint(slack(new THREE.CylinderGeometry(0.06, 1.75, 2.5, 1, 2, true, i * Math.PI / 4, Math.PI / 4)).translate(0, 1.25, 0), i % 2 ? 0xd8604a : 0xf3e6cb), 'plaster'));
  parts.push(paint(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 5).translate(0, 2.8, 0), WOOD_D), paint(new THREE.SphereGeometry(0.12, 6, 5).translate(0, 3.25, 0), 0xf0c14b));
  const out = at(parts, FISH_HUT);
  for (const h of FISH_HOLES) out.push(paint(new THREE.TorusGeometry(FISH_HOLE_R + 0.06, 0.11, 4, 20).rotateX(Math.PI / 2).translate(h.x, 0.05, h.z), WHITE),
    paint(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 4).rotateZ(0.9).translate(h.x + FISH_HOLE_R + 0.2, 0.45, h.z + 0.2), WOOD_D)); // 구멍 하나하나가 낚시터 (shared/world.js waterNear 'ice')
  return out;
}
// 얼음 구멍 속의 물: 따로 그려 눈이 덮이지 않게 한다 (함께 그리면 윗면이라 하얗게 눈이 쌓여 구멍으로 안 보인다)
const holeWater = () => merge(FISH_HOLES.map((h) => paint(new THREE.CylinderGeometry(FISH_HOLE_R, FISH_HOLE_R, 0.04, 20).translate(h.x, 0.03, h.z), 0x2f5f86)));
// 얼어붙은 폭포: 절벽을 타고 내린 얼음 줄기와 밑에 얼어붙은 웅덩이
function fallsParts() {
  const parts = [];
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 1.05 + Math.sin(i * 2.1) * 0.25, h = 9.5 + Math.sin(i * 1.7) * 1.6; parts.push(paint(new THREE.CapsuleGeometry(0.55 + (i % 3) * 0.14, h, 3, 7).translate(x, h / 2, -1.2 + (i % 2) * 0.5), [ICE_C, ICE_L, 0x9fd4ee][i % 3])); }
  for (let i = 0; i < 7; i++) parts.push(paint(new THREE.ConeGeometry(0.22, 1.6 + (i % 3) * 0.6, 5).rotateX(Math.PI).translate((i - 3) * 1.3, 8.4 - (i % 2) * 1.5, -0.2), ICE_L));
  parts.push(paint(new THREE.SphereGeometry(4.6, 12, 5).scale(1.1, 0.16, 0.8).translate(0, 0.02, 1.2), ICE_C));
  return at(parts, FALLS);
}
// 얼음에 갇힌 큰 뼈: 투명해 보이는 푸른 얼음덩이 둘 사이로 갈비뼈가 솟아 있다
function bonesParts() {
  const parts = [], BONE = 0xf4ead2;
  for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
    const s = 1 - Math.abs(i - 2) * 0.13, R = 4 * s, arc = Math.PI * 0.46, g = new THREE.TorusGeometry(R, 0.4 * s, 6, 12, arc), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) { const a = Math.atan2(p.getY(v), p.getX(v)), r = Math.hypot(p.getX(v), p.getY(v)), f = 1 - 0.65 * Math.max(0, a / arc); p.setX(v, Math.cos(a) * (R + (r - R) * f)); p.setY(v, Math.sin(a) * (R + (r - R) * f) * 1.25); p.setZ(v, p.getZ(v) * f); }
    parts.push(paint(g.rotateY(k > 0 ? 0 : Math.PI).translate(0, -0.2, (i - 2) * 2.6), i % 2 ? BONE : 0xe9dcc0));
  }
  for (const k of [-1, 1]) parts.push(paint(new THREE.DodecahedronGeometry(3.2, 0).scale(1.15, 0.8, 1.5).rotateY(k * 0.6).translate(k * 3.4, 1.6, 0), k > 0 ? ICE_C : 0xa9daf2), paint(new THREE.SphereGeometry(2.4, 8, 4).scale(1.2, 0.3, 1.5).translate(k * 3.4, 4.05, 0), WHITE));
  return at(parts, BIG_BONES, -BIG_BONES.rot);
}
// 출렁다리: 얼음 골짜기를 건너는 널빤지 다리와 밧줄
function bridgeParts() {
  const parts = [], len = CREVASSE.half * 2 + 3;
  for (let d = -len / 2; d <= len / 2; d += 0.82) { const r = Math.abs(Math.sin(d * 7.7)); parts.push(box(BRIDGE.half * 2 - 0.6 + r * 0.24, 0.11, 0.68, Math.round(d * 3) % 2 ? WOOD : 0x9a6a42).rotateY((r - 0.5) * 0.05).translate((r - 0.5) * 0.08, 0.1, d)); } // 널마다 길이와 놓인 각이 조금씩 다르다
  for (const k of [-1, 1]) {
    for (const e of [-1, 1]) parts.push(logGeometry(0.13, 1.64, WOOD_D, { seed: k * 2 + e, seg: 7 }).translate(k * (BRIDGE.half - 0.2), 0.8, e * (len / 2 + 0.3)), paint(new THREE.SphereGeometry(0.2, 6, 4).scale(1, 0.5, 1).translate(k * (BRIDGE.half - 0.2), 1.64, e * (len / 2 + 0.3)), WHITE));
    for (const y of [0.75, 1.25]) parts.push(wear(box(0.06, 0.06, len + 0.6, 0xcbb383), null).translate(k * (BRIDGE.half - 0.2), y, 0));
    for (let d = -len / 2 + 1; d < len / 2; d += 1.64) parts.push(wear(box(0.04, 1.15, 0.04, 0xcbb383), null).translate(k * (BRIDGE.half - 0.2), 0.68, d));
  }
  return at(parts, { x: BRIDGE.x, z: CREVASSE.z });
}
// 얼음 문: 얼음 기둥 둘과 둥근 아치, 안쪽은 어두운 얼음 벽 (나중에 던전 포탈이 선다). 남쪽을 바라봄
function gateParts() {
  const parts = [paint(new THREE.TorusGeometry(3.4, 0.8, 6, 14, Math.PI).translate(0, 3.1, 0), ICE_C), box(5.4, 5.6, 0.5, 0x35507a).translate(0, 2.8, -1.1), paint(new THREE.CircleGeometry(2.6, 16, 0, Math.PI).translate(0, 3.1, -0.82), 0x4a6f9f), box(5.2, 3.1, 0.06, 0x4a6f9f).translate(0, 1.55, -0.82)];
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) parts.push(paint(new THREE.DodecahedronGeometry(1.05 - i * 0.05, 0).scale(1, 0.8, 1).rotateY(i * 1.3 + k).translate(k * 3.4, 0.5 + i * 0.85, 0), i % 2 ? ICE_L : ICE_C));
  for (let i = 0; i < 6; i++) parts.push(paint(new THREE.ConeGeometry(0.16, 0.9 + (i % 3) * 0.4, 5).rotateX(Math.PI).translate((i - 2.5) * 0.85, 5.3 - Math.abs(i - 2.5) * 0.35, 0.1), ICE_L));
  parts.push(paint(new THREE.SphereGeometry(2.8, 10, 4).scale(1.4, 0.28, 0.6).translate(0, 6.85, 0), WHITE));
  return at(parts, ICE_GATE, ICE_GATE.rot);
}
// 꼭대기 깃발: 높은 깃대 · 큰 깃발 · 땅으로 늘어뜨린 색색 깃발 줄 · 돌무더기
function summitParts() {
  const parts = [paint(new THREE.CylinderGeometry(0.09, 0.13, 7, 6).translate(0, 3.5, 0), WOOD_D), paint(new THREE.SphereGeometry(0.2, 8, 6).translate(0, 7.1, 0), 0xf0c14b)];
  for (const f of [1, -1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0.08, 6.8, 0, 0.08, 5.1, 0, 2.9, 5.95, 0], 3)); g.setIndex(f > 0 ? [0, 1, 2] : [0, 2, 1]); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); parts.push(paint(g, 0xe8453f)); }
  const TINT = [0x4f8fd8, 0xf6f6f0, 0xe8453f, 0x5fae5a, 0xf0c14b];
  for (const a of [0.6, 2.5, 4.4]) for (let i = 1; i < 10; i++) { const t = i / 10, d = t * 6.5, y = 6.4 * (1 - t) - Math.sin(t * Math.PI) * 0.9 + 0.3; parts.push(box(0.36, 0.42, 0.03, TINT[i % 5]).rotateY(-a).translate(Math.cos(a) * d, y, Math.sin(a) * d)); }
  for (let i = 0; i < 9; i++) parts.push(paint(pebble(0.42 + (i % 3) * 0.1).scale(1.1, 0.7, 1).translate(Math.cos(i * 0.7) * 0.75, 0.2, Math.sin(i * 0.7) * 0.75), i % 2 ? STONE : STONE_D));
  parts.push(paint(new THREE.SphereGeometry(0.9, 8, 4).scale(1.2, 0.3, 1.2).translate(0, 0.5, 0), WHITE));
  return at(parts, SUMMIT_FLAG);
}
// 모닥불 자리: 둘러 놓은 돌과 장작 (불꽃은 build.js 의 것)
function fireParts(f) {
  const parts = [];
  for (let i = 0; i < 9; i++) parts.push(paint(pebble(0.22).translate(Math.cos(i * 0.7) * 0.72, 0.1, Math.sin(i * 0.7) * 0.72), i % 2 ? STONE : STONE_D));
  for (let i = 0; i < 4; i++) parts.push(paint(new THREE.CylinderGeometry(0.09, 0.11, 1.0, 6).rotateZ(0.95).rotateY(i * 1.57).translate(Math.cos(i * 1.57) * 0.22, 0.3, -Math.sin(i * 1.57) * 0.22), 0x7a5236));
  if (f.rest) for (const a of [0.9, 2.6]) parts.push(paint(new THREE.CylinderGeometry(0.26, 0.26, 1.5, 8).rotateZ(Math.PI / 2).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 1.9, 0.26, Math.sin(a) * 1.9), WOOD)); // 쉼터에는 앉을 통나무
  return at(parts, f);
}

// ── 눈 발자국 ── 눈을 밟은 자리가 15초 남았다가 메워진다 (모두의 발자국을 한 묶음으로 돌려쓴다). 얼음·온천 물 위에는 안 남는다
function buildSteps(group, count) {
  const geo = merge([new THREE.CircleGeometry(0.11, 9).scale(1, 1.3, 1).translate(0, 0.06, 0), new THREE.CircleGeometry(0.08, 8).translate(0, -0.13, 0)].map((g) => paint(g.rotateX(-Math.PI / 2), 0xffffff)));
  const mesh = new THREE.InstancedMesh(geo, basic(0x6f8fbe, { transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), count);
  mesh.frustumCulled = false; mesh.renderOrder = 1;
  group.add(mesh);
  const LIFE = 15, prints = Array.from({ length: count }, () => ({ x: 0, z: 0, a: 0, at: -99 })), walk = new WeakMap();
  let head = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const step = (c, t, me) => {
    if (!c?.root?.parent || Math.abs(c.x - me.x) > 24 || Math.abs(c.z - me.z) > 24) return;
    let w = walk.get(c);
    if (!w) walk.set(c, w = { x: c.x, z: c.z, side: 1 });
    const dx = c.x - w.x, dz = c.z - w.z, d = Math.hypot(dx, dz);
    if (d < 0.55) return;
    const air = (c.villager?.root.position.y ?? 0) > 0.12;
    w.x = c.x; w.z = c.z;
    if (d > 3 || air || lakeIn(c.x, c.z) > -0.5 || springIn(c.x, c.z) > -1) return; // 순간이동 · 공중 · 얼음
    w.side = -w.side;
    const a = Math.atan2(dx, dz);
    Object.assign(prints[head], { x: c.x + Math.cos(a) * 0.12 * w.side, z: c.z - Math.sin(a) * 0.12 * w.side, a, at: t });
    head = (head + 1) % count;
  };
  return (t, me, others, fade) => {
    step(me, t, me);
    if (others) for (const o of others.values()) step(o.char, t, me);
    for (const [i, o] of prints.entries()) {
      const k = Math.min(1, Math.max(0, (LIFE * fade - (t - o.at)) / 2.5)); // 마지막 2.5초에 줄어든다 (눈보라 때는 빨리 지워진다)
      mesh.setMatrixAt(i, m.compose(p.set(k ? o.x : me.x, 0.03, k ? o.z : me.z), q.setFromAxisAngle(Y, o.a + Math.PI), s.setScalar(k)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// 눈보라: 4분마다 30초 (시계에 맞춰 모두 같은 때). 0 평소 ~ 1 한창. 멀리가 흐려지고 발자국이 빨리 지워질 뿐, 밀거나 느리게 하지 않는다
const STORM = { every: 240, len: 30 };
export const blizzard = (now = Date.now()) => { const t = (now / 1000) % STORM.every - (STORM.every - STORM.len); return t < 0 ? 0 : Math.min(1, t / 4, (STORM.len - t) / 4); };

// 넓어서 조금씩 만든다: 끝낸 만큼(0~1)을 내놓고, 마지막에 맵을 돌려준다 (main.js landReady)
export function* buildMount(scene, { low = false } = {}) {
  const group = new THREE.Group();
  group.visible = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const pose = (o, sx, sy = sx) => m.compose(p.set(o.x, 0, o.z), q.setFromAxisAngle(Y, o.rot), s.set(sx, sy, sx));
  // 같은 모양을 여럿 (칸마다 묶음: 멀면 거친 모양, 화면 밖이면 뺀다)
  const many = (list, geo, mat, scale, { tall, lo, line = 0.03, sway = false, tint, thin } = {}) => instancedCells(group, list, (n) => {
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    if (thin) thin(mesh); else addOutline(mesh, line, { sway });
    return mesh;
  }, (mesh, j, i) => { mesh.setMatrixAt(j, pose(list[i], ...scale(list[i]))); if (tint) mesh.setColorAt(j, tint(list[i])); }, { tall, lo });

  let done = 0;
  const part = () => GROUND_PART + (1 - GROUND_PART) * Math.min(1, ++done / PARTS);
  group.add(yield* buildGround());
  yield GROUND_PART;
  const { cliffs, rocks, birches, firs, spikes, flags, bits } = MOUNT_MAP;
  const rockMat = stony(toon(0x8d98ab, { vertexColors: true }), { snow: true });
  const shade = (o) => col.setScalar(0.92 + (o.rot % 1) * 0.12);
  for (let k = 0; k < 3; k++) {
    const near = snowRock([2, 5, 9][k]), far = snowRock([2, 5, 9][k], true);
    many(rocks.filter((o) => o.look === k), near, rockMat, (o) => [o.r, o.h], { tall: 10, lo: far, line: 0.012, tint: shade });
    yield part();
    many(cliffs.filter((o) => o.look === k), near, rockMat, (o) => [o.r, o.h * 1.8], { tall: 16, lo: far, line: 0.012, tint: shade }); // 절벽 줄: 땅이 이미 솟아 있어 바위는 턱만 덮는다
    yield part();
  }
  many(birches, birchGeometry(), vertexColorToonMany, (o) => [o.s], { tall: 6, lo: birchGeometry(4), line: TREE_LINE.trunk });
  yield part();
  many(firs, firGeometry(), vertexColorToonMany, (o) => [o.s * 0.8], { tall: 6, lo: firGeometry(6), line: TREE_LINE.trunk });
  yield part();
  many(spikes, spikeGeometry(), vertexColorToonMany, (o) => [o.s], { tall: 4 });
  many(flags, flagGeometry(), swayToon(0xffffff, { vertexColors: true }), () => [1], { tall: 4, thin: () => {} });
  yield part();
  const thinned = [], bitMat = toon(0xffffff, { vertexColors: true }), dry = () => windToon(0xffffff, { vertexColors: true, bury: false }), bitWind = dry(), bitGrass = bladed(noSnow(dry())); // 눈 위로 나온 잔가지·마른 풀 (풀잎은 면이 하늘을 봐서 눈을 칠하면 새하얘진다)
  for (const [kind, make] of Object.entries(BIT_GEO)) { many(bits.filter((o) => o.kind === kind), make(), kind === 'tuft' ? bitGrass : kind === 'twig' ? bitWind : kind === 'stones' ? stoneToonMany : bitMat, (o) => [o.s * (kind === 'mound' ? 1.3 : 1.15)], { tall: 1.5, lo: kind === 'tuft' ? make(true) : undefined, thin: (mesh) => thinned.push(mesh) }); yield part(); }
  const warm = litToon(); // 산장 창과 대피소 등불: 밤이 되면 켜진다 (lights)
  putBuilt(group, lodgeParts(), 8, 0.03, warm);
  yield part();
  putBuilt(group, millParts(), 8, 0.03);
  yield part();
  putOne(group, towerParts(), 5, 0.03);
  yield part();
  putOne(group, springParts(), 2, 0.025);
  yield part();
  putBuilt(group, shelterParts(), 6, 0.03, warm);
  yield part();
  putBuilt(group, fishParts(), 5, 0.03);
  group.add(cullMesh(new THREE.Mesh(holeWater(), noSnow(toon(0xffffff, { vertexColors: true })))));
  yield part();
  putOne(group, fallsParts(), 26, 0.05);
  yield part();
  putOne(group, bonesParts(), 9);
  yield part();
  putBuilt(group, bridgeParts(), 6, 0.025);
  yield part();
  putOne(group, gateParts(), 12, 0.05);
  yield part();
  putOne(group, summitParts(), 10, 0.03);
  for (const f of CAMPFIRES) { putBuilt(group, fireParts(f), 2, 0.02); yield part(); }
  // 불꽃: 모닥불(쉼터는 연기도) · 온천 김. 멀면 끄고, 밤에는 둘레를 밝힌다 (GLOWS → decor.js 가 가까운 등을 골라 셰이더에 넘긴다)
  const fires = CAMPFIRES.map((f) => {
    const fx = makeFx([{ type: 'fire', x: f.x, y: 0.25, z: f.z, s: f.rest ? 1.5 : 1.15 }, ...(f.rest && !low ? [{ type: 'smoke', x: f.x, y: 1.6, z: f.z, s: 0.8 }] : [])]);
    fx.visible = false;
    group.add(fx);
    return { ...f, fx, glow: { p: new THREE.Vector3(f.x, terrainH(f.x, f.z) + 0.85, f.z), r: f.rest ? 10 : 8, tint: [1, 0.68, 0.32], k: 0, at: 0 } };
  });
  const steam = makeFx((low ? [[0, 0]] : [[-1.8, -1], [1.6, 0.6], [0, 2.2]]).map(([dx, dz]) => ({ type: 'smoke', x: SPRING.x + dx, y: 0.5, z: SPRING.z + dz, s: 1.1 })));
  group.add(steam);
  const lights = (me, night) => {
    const now = performance.now();
    warm.userData.lit.value = Math.min(1, night);
    for (const f of fires) {
      const near = Math.hypot(f.x - me.x, f.z - me.z) < 42;
      f.fx.visible = near;
      f.glow.k = near ? Math.max(night, 0.25) * (0.85 + 0.08 * Math.sin(now * 0.011 + f.x)) : 0; // 낮에도 눈 위에 불빛이 조금 비친다
      if (f.glow.k > 0.02) { f.glow.at = now; GLOWS.add(f.glow); }
    }
    steam.visible = Math.hypot(SPRING.x - me.x, SPRING.z - me.z) < 48;
  };
  yield part();
  const steps = buildSteps(group, low ? 50 : 140);

  const portal = buildPortal(GATE);
  group.add(portal.group, portal.label);
  yield part();
  const stops = buildMountStops(group); // 쉼터 이정표 · 썰매
  scene.add(group);
  gatherCells(scene, group); // 칸마다 따로 그리지 않고 종류마다 한 번에
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  const setLow = () => { for (const mesh of thinned) mesh.count = Math.ceil(mesh.count / 2); thinned.length = 0; };
  if (low) setLow();
  const api = {
    group,
    labels: [portal.label, ...stops.labels],
    storm: 0, // 눈보라 0~1 (main.js 가 안개에 쓴다)
    update(t, me, night = 0, others) {
      if (!group.visible) return;
      portal.update(t);
      api.storm = blizzard();
      stops.update();
      if (me) { lights(me, night); steps(t, me, others, 1 - 0.7 * api.storm); }
    },
    setLow,
  };
  return api;
}
