// 사막 (docs/사막_사냥터_설계.md): 레이드 싸움터 동쪽 너머 Lv40~50 사냥터. 자리·길·표지·언덕 높이·부딪힘은 shared/desert.js
// 여기서는 땅(구역마다 색 · 바람 물결 · 다진 길 · 오아시스 물) · 붉은 바위와 협곡 · 선인장 · 야자수 · 갈대 · 마른 덤불 · 유적(기둥·집터·신전·석상·피라미드) · 묻힌 배 · 큰 뼈 · 천막촌 · 굴러다니는 풀 뭉치 · 포탈만 그린다
// 아주 넓어서(꼭짓점 7만 개) 게임을 켤 때 만들지 않고 처음 들어갈 때 만든다 (main.js showDesert). 사막 안에 있을 때만 보인다
import * as THREE from 'three';
import { gatherCells } from './gather-cells.js';
import {
  DESERT, DESERT_EDGE, DESERT_MID, DESERT_MAP, DESERT_PATH_HALF, OASES, ARCHES, STATUE_PLAZA, PYRAMID, PYRAMID_DOOR, SMALL_PYRAMIDS, STATUES,
  BRAZIERS, bedDist, OBELISKS, SHIP, BONES, RIBS, SKULL, CAMP, TENTS, TEMPLE, BALANCED, zoneDepth, desertEdge, desertBlocked,
  desertPathDist, desertZone,
} from '../../shared/desert.js';
import { PORTALS, terrainH, desertTerrainSteps } from '../../shared/world.js';
import { GLOWS, basic, toon, swayToon, windToon, vertexColorToon, vertexColorToonMany, skinToon, stoneToon, stoneToonMany, addOutline, instancedCells, tiled, paint, cullMesh } from './materials.js';
import { mergeSkinned, surfaced, wear, hewn } from './surface.js';
import { mergeStones, hasStone, shadeFacets, pebble, stoneGeometry } from './stones.js';
import { snowGround, edgeLayer } from './village.js';
import { grassTuft, bladed, grassBlade } from './grass.js';
import { plain, cactusGeometry, barrelGeometry, pearPads, padGeometry, lotusGeometry } from './nature.js';
import { natureToon, natureToonMany } from './props.js';
import { makeFx } from './build.js';
import { FX } from './fx.js';
import { buildPortal } from './portal.js';
import { buildStops } from './oasis.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GATE = PORTALS[PORTALS.find((p) => p.name === '사막').to]; // 사막 → 들판 포탈
const smooth = THREE.MathUtils.smoothstep;
const C = (h) => new THREE.Color(h);
// 땅 색: 어귀(밝은 노랑 모래) → 골짜기(붉은 모래) → 유적(뽀얀 모래). [볕 드는 쪽, 물결 골]
const SAND = [C(0xf2d596), C(0xe3a873), C(0xead7a8)];
const SAND_B = [C(0xe4bd76), C(0xcf8d5c), C(0xd8bf8a)];
const CREST = C(0xfbe9bd), LEE = C(0xc99a62), PATH = C(0xd9b27c), WATER = C(0x4fb3b8), WATER_IN = C(0x2f8f9e), GRASS = C(0x9cc46a), SLAB = C(0xd9cba6), RIM_RED = C(0xa9583a), RIM_TOP = C(0xf0d9a4), BED = C(0xb9835a);
const noise = (x, z) => (Math.sin(x * 0.21) * Math.cos(z * 0.24) + Math.sin((x + z) * 0.11) * 0.6) * 0.5 + 0.5;
const zoneT = (x, z) => { const d = zoneDepth(x, z) + (noise(x * 0.5, z * 0.5) - 0.5) * 10; return smooth(d, 160, 182) + smooth(d, 330, 352); };
const mix3 = (list, t, out) => (t < 1 ? out.copy(list[0]).lerp(list[1], t) : out.copy(list[1]).lerp(list[2], t - 1));
const oasisAt = (x, z) => OASES.reduce((d, o) => Math.min(d, Math.hypot(x - o.x, z - o.z) - o.water), Infinity); // 물가까지 (음수면 물속)

// 땅 재질: 바람 물결(가벼운 모드에서는 뺀다)과, aSlab 이 큰 곳에 깔린 돌바닥 (돌마다 있고 없음이 달라 모래에 덮인 듯 끝난다)
function sandToon() {
  const mat = snowGround(toon(0xffffff, { vertexColors: true }), true);
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSlab;\nattribute float aBed;\nvarying float vSlab;\nvarying float vBed;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvSlab = aSlab;\nvBed = aBed;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSlab;\nvarying float vBed;').replace('#include <color_fragment>', `#include <color_fragment>
float sandPx = fwidth(vSnowW.x) + fwidth(vSnowW.y);
if (uSpeck > 0.0) {
  vec2 p = vSnowW;
  float k = smoothstep(-0.15, 0.6, sin(p.x * 0.11 + sin(p.y * 0.07) * 2.0) * sin(p.y * 0.09 + 1.3 + sin(p.x * 0.05))) * (1.0 - smoothstep(0.15, 0.7, sandPx)) * (1.0 - vSlab) * (1.0 - vBed);
  float ph = p.x * 2.3 + sin(p.y * 0.42 + p.x * 0.13) * 1.7 + sin(p.y * 1.1) * 0.35;
  diffuseColor.rgb *= 1.0 - 0.1 * k * smoothstep(0.4, 0.95, sin(ph)) + 0.05 * k * smoothstep(0.5, 1.0, sin(ph + 1.3));
}
if (vSlab > 0.05) {
  vec2 q = vSnowW / vec2(2.3, 1.7); q.x += 0.5 * mod(floor(q.y), 2.0);
  float h = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453);
  vec2 e = (0.5 - abs(fract(q) - 0.5)) * vec2(2.3, 1.7);
  float on = step(0.5 + (h - 0.5) * 0.7, vSlab), in_ = smoothstep(0.05, 0.05 + max(sandPx, 0.03), min(e.x, e.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.70, 0.50) * mix(0.74, 0.94 + 0.12 * h, in_), on * 0.85);
}
if (vBed > 0.05) { // 말라 갈라진 진흙: 칸마다 점 하나를 두고, 두 점에서 거리가 같은 곳이 금이다 (강바닥에서만 셈한다)
  vec2 q = vSnowW * 0.62, c0 = floor(q); float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = c0 + vec2(float(i), float(j)), h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    float d = length(c + 0.15 + 0.7 * h - q);
    if (d < d1) { d2 = d1; d1 = d; id = h.x; } else d2 = min(d2, d);
  }
  float crack = 1.0 - smoothstep(0.035, 0.035 + max(sandPx, 0.05), d2 - d1);
  diffuseColor.rgb *= mix(1.0, (0.95 + 0.1 * id) * (1.0 - 0.38 * crack), smoothstep(0.25, 0.6, vBed + (id - 0.5) * 0.3));
}`).replace('vec2 worldPx = fwidth(vSnowW);', `vec2 worldPx = fwidth(vSnowW);
if (dPath > 1.2) diffuseColor.rgb *= 1.0 - 0.09 * smoothstep(0.34, 0.12, abs(dPath - 1.75)) * smoothstep(-0.7, 0.3, sin(vSnowW.x * 0.8 + sin(vSnowW.y * 0.6) * 2.0)); // 수레가 다닌 자국 두 줄 (좁은 오솔길은 가운데 한 줄)`);
  };
  mat.customProgramCacheKey = () => 'curved-toon-desert-ground';
  return mat;
}
// 로딩 막대: 만드는 시간 가운데 땅의 몫 · 그 가운데 높이 지도의 몫 · 땅 뒤의 조각 수 (2027-01-02 에 잰 것. 모양을 더 넣어 조금 달라져도 막대만 살짝 어긋난다)
const GROUND_PART = 0.6, GRID_PART = 0.2, PARTS = 133;
function* buildGround() {
  const grid = desertTerrainSteps();
  for (let r = grid.next(); !r.done; r = grid.next()) yield r.value * GRID_PART;
  const size = Math.max(DESERT.x1 - DESERT.x0, DESERT.z1 - DESERT.z0) + 2 * DESERT_EDGE;
  const seg = Math.round(size / 2); // 언덕 높이 지도와 같은 2m 칸
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).translate(DESERT_MID.x, 0, DESERT_MID.z);
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), a = new THREE.Color(), n = new THREE.Vector3();
  const slab = new Uint8Array(pos.count);
  geo.setAttribute('aSlab', new THREE.BufferAttribute(slab, 1, true));
  const mud = new Uint8Array(pos.count);
  geo.setAttribute('aBed', new THREE.BufferAttribute(mud, 1, true));
  const path = edgeLayer(geo, 'aPath'), water = edgeLayer(geo, 'aWater');
  for (let i = 0; i < pos.count; i++) {
    if (i % 3000 === 2999) yield GRID_PART + (i / pos.count) * (GROUND_PART - GRID_PART);
    const x = pos.getX(i), z = pos.getZ(i);
    const t = zoneT(x, z);
    // 높이는 셰이더와 같은 높이 지도에서 읽는다 (desertHeight 를 점마다 세 번 부르면 들어올 때 멈칫한다). 비탈은 앞뒤 2m 의 차이로
    const h = terrainH(x, z), sx = (terrainH(x + 2, z) - terrainH(x - 2, z)) / 4, sz = (terrainH(x, z + 2) - terrainH(x, z - 2)) / 4;
    mix3(SAND, t, c).lerp(mix3(SAND_B, t, a), noise(x, z) * 0.7);
    // 높이는 셰이더가 올리므로 땅 그림은 평평하다: 볕(법선)과 색으로 비탈을 드러낸다
    n.set(-sx, 1, -sz).normalize(); nor.setXYZ(i, n.x, n.y, n.z);
    c.lerp(LEE, smooth(-sx, 0.04, 0.34) * 0.5); // 가파른 동쪽 비탈은 그늘
    c.lerp(CREST, smooth(h, 1.6, 4) * 0.55 * (1 - smooth(-sx, 0.02, 0.2))); // 마루는 밝게
    const bed = bedDist(x, z);
    mud[i] = (1 - smooth(bed, -3, 0.5)) * 255;
    c.lerp(BED, (1 - smooth(bed, -3, 1.5)) * 0.75); // 갈라진 강바닥
    const paved = Math.max( // 돌바닥: 석상 광장 · 신전 마당 · 피라미드 문 앞
      1 - smooth(Math.hypot(x - STATUE_PLAZA.x, z - STATUE_PLAZA.z), STATUE_PLAZA.r - 5, STATUE_PLAZA.r + 2),
      1 - smooth(Math.max(Math.abs(x - TEMPLE.x) - TEMPLE.hx, Math.abs(z - TEMPLE.z) - TEMPLE.hz), -1, 4),
      1 - smooth(Math.hypot(x - PYRAMID_DOOR.x, z - PYRAMID_DOOR.z), 4, 10));
    slab[i] = paved * 255;
    c.lerp(SLAB, paved * 0.5);
    const out = -desertEdge(x, z); // 바깥 모래 둑: 골짜기에서는 붉은 바위 비탈, 다른 곳은 마루가 밝은 모래
    if (out > 0) c.lerp(t > 0.5 && t < 1.5 ? RIM_RED : RIM_TOP, smooth(out, 0, 6) * (t > 0.5 && t < 1.5 ? 0.75 : 0.45));
    const w = oasisAt(x, z) + (noise(x * 2.3, z * 2.3) - 0.5) * 1.4;
    c.lerp(GRASS, 1 - smooth(w, 3, 8.5)); // 물가 풀밭
    path(i, PATH, DESERT_PATH_HALF - desertPathDist(x, z)); // 거리 그대로 (칸이 2m 라 village.js trailIn 의 제곱은 가장자리가 톱니처럼 깎인다. 길이 넓어 가운데는 안 끊긴다)
    water(i, a.copy(WATER).lerp(WATER_IN, smooth(-w, 1, 4)), -w);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return tiled(geo, seg, sandToon());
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
// 층층이 줄무늬 진 바위 (반지름 1 · 높이 1, 밑이 y 0): 둘레는 평평한 벽 몇 면으로 쪼개지고, 층마다 턱이 지며, 꼭대기는 납작하다. 면마다 점을 나눠 모서리가 또렷하다
const BANDS = [C(0xb05a3a), C(0xcf7a4e), C(0xe3a06e), C(0xbf6642), C(0xecb98c), C(0xc9724a)];
export function rockGeometry(seed, { sides = 13, bands = 6, taper = 0.3 } = {}) {
  const pos = [], col = [], uv = [], h = (k) => { const v = Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v); };
  const walls = Array.from({ length: 7 }, (_, k) => [((k + h(k) * 0.7) / 7) * Math.PI * 2, 0.86 + h(k + 20) * 0.16]); // 벽 [보는 쪽, 거리]
  const shape = (a) => Math.min(1.16, ...walls.map(([b, d]) => (Math.cos(a - b) > 0.2 ? d / Math.cos(a - b) : 9)));
  const turn = Array.from({ length: sides }, (_, k) => ((k + (h(k + 40) - 0.5) * 0.5) / sides) * Math.PI * 2);
  const ring = (r, y, n) => turn.map((a, k) => { const q = r * shape(a) * (1 + (h(k * 3.1) - 0.5) * 0.05 + (h(k * 3.1 + n * 7.7) - 0.5) * 0.04); return [Math.cos(a) * q, y, Math.sin(a) * q, (a * r) / 1.7 + 3, y * 1.1 + 3]; });
  const put = (p, c, k) => { pos.push(p[0], p[1], p[2]); col.push(c.r * k, c.g * k, c.b * k); uv.push(p[3], p[4]); };
  const join = (lo, hi, c, flat) => { for (let k = 0; k < sides; k++) { const n = (k + 1) % sides, tone = 0.93 + h(k * 1.7 + lo[0][1] * 9) * 0.13, wrap = (p) => (n || flat ? p : [p[0], p[1], p[2], p[3] + (Math.PI * 2) / 1.7, p[4]]); for (const p of [lo[k], hi[k], wrap(lo[n]), wrap(lo[n]), hi[k], wrap(hi[n])]) put(flat ? [p[0], p[1], p[2], p[0] / 1.7 + 3, p[2] / 1.7 + 3] : p, c, tone); } };
  const cuts = Array.from({ length: bands + 1 }, (_, i) => (i === 0 ? -0.04 : i === bands ? 1 : (i + 0.28 * Math.sin(i * 2.4 + seed)) / bands)); // 층 두께가 들쭉날쭉
  const R = (i) => (1.08 - taper * (i / (bands - 1))) * (0.96 + h(i + 60) * 0.08); // 층마다 조금씩 드나든다
  const light = new THREE.Color();
  for (let i = 0; i < bands; i++) {
    const c = BANDS[(i + Math.floor(seed)) % BANDS.length], top = ring(R(i) * 0.985, cuts[i + 1], i);
    join(ring(R(i) * 1.02, cuts[i], i), top, c);
    light.copy(c).lerp(RIM_TOP, 0.45); // 턱과 꼭대기는 볕을 받아 밝다
    if (i < bands - 1) join(top, ring(R(i + 1) * 1.02, cuts[i + 1], i + 1), light, true);
    else for (let k = 0; k < sides; k++) for (const p of [[0, 1.02, 0], top[(k + 1) % sides], top[k]]) put([p[0], p[1], p[2], p[0] / 1.7 + 3, p[2] / 1.7 + 3], light, 1);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, n] of [['position', pos, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  g.computeVertexNormals();
  return g;
}
// 마른 덤불: 가는 가지 다발
function shrubGeometry() {
  return merge(Array.from({ length: 7 }, (_, i) => paint(new THREE.ConeGeometry(0.03, 0.55 + (i % 3) * 0.16, 4, 1, true).translate(0, 0.3, 0).rotateZ(0.35 + (i % 2) * 0.3).rotateY(i * 0.9), i % 2 ? 0xa98a55 : 0xbf9f66)));
}
const STONE = 0xdcc79a, STONE_B = 0xcbb383, STONE_D = 0xb39a6c;
// 시설물 겉면 (surface.js): 사막은 돌도 모래도 누런 갈색이라 색만 보면 나무로 안다. 여기 적은 색은 적은 대로, 나머지는 색을 보고 고른다
const DRESS = new Map([...[STONE, STONE_B, STONE_D, 0xd3bd8c, 0xb9a88c, 0xa3937a].map((c) => [c, 'stone']), ...[0xe8836b, 0xfbeed2, 0x5fa8a0, 0xf6e7c4, 0xeab64f, 0xf1e6cc, 0xc87f52, 0xe0a070, 0xc9a24e, 0x5f8f9a].map((c) => [c, 'plaster']),
  ...[0xeccf92, 0xe2c994, 0x3b2f2a, 0x4a3b2e, 0x5a4032, 0xd99b34, 0x9c7f4e].map((c) => [c, null])]);
const hue = new THREE.Color();
const dressed = (parts) => mergeSkinned(parts.map((g, i) => {
  const c = g.attributes.color, hex = hue.setRGB(c.getX(0), c.getY(0), c.getZ(0)).getHex();
  if (g.userData.skin === undefined && DRESS.has(hex)) wear(g, DRESS.get(hex));
  return g.userData.stone ? shadeFacets(g, i) : g;
}));
const skinMany = surfaced(toon(0xffffff, { vertexColors: true })); // 같은 모양을 여럿 그리는 것 (기둥)

// 유적 기둥 (높이마다 잘라 둠): 받침 · 골 진 몸통 · 온전한 것은 연꽃 머리, 부러진 것은 비스듬한 윗면
function pillarGeometry(h, whole) {
  const parts = [paint(new THREE.BoxGeometry(1.7, 0.36, 1.7).translate(0, 0.18, 0), STONE_D)];
  const drum = whole ? 5 : Math.max(1, Math.round(h / 1.1)), dh = (h - 0.36 - (whole ? 0.9 : 0)) / drum;
  for (let i = 0; i < drum; i++) {
    const g = new THREE.CylinderGeometry(0.56, 0.6, dh * 0.97, 10).translate(0, 0.36 + dh * (i + 0.5), 0);
    if (!whole && i === drum - 1) { const p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) > h - dh * 0.3) p.setY(k, p.getY(k) - 0.45 - p.getX(k) * 0.6); }
    parts.push(paint(g, i % 2 ? STONE : STONE_B));
  }
  if (whole) parts.push(paint(new THREE.CylinderGeometry(0.98, 0.56, 0.6, 10).translate(0, h - 0.6, 0), STONE), paint(new THREE.BoxGeometry(1.7, 0.3, 1.7).translate(0, h - 0.15, 0), STONE_D));
  return dressed(parts);
}
// 하나씩 있는 큰 것: 자리에 맞춰 놓은 조각들을 한 메시로 (멀거나 화면 밖이면 cullMesh 가 뺀다)
function putOne(group, parts, tall, line = 0.05) {
  const geo = merge(parts), mesh = new THREE.Mesh(geo, skin(geo));
  if (line) addOutline(mesh, line);
  mesh.geometry.computeBoundingSphere();
  cullMesh(mesh, tall);
  group.add(mesh);
}
// 사람이 만든 것: 나뭇결·돌결·천 얼룩이 있는 겉면으로
function putBuilt(group, parts, tall, line = 0.05) {
  const mesh = new THREE.Mesh(dressed(parts), skinToon);
  if (line) addOutline(mesh, line);
  mesh.geometry.computeBoundingSphere();
  cullMesh(mesh, tall);
  group.add(mesh);
}
// 바위 아치: 두 기둥이 위에서 만나는 붉은 바위 문
function archParts(a) {
  const parts = [], n = 13, R = a.half, col = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI, x = -Math.cos(t) * R, y = Math.sin(t) * (R * 1.12);
    const r = a.r * (0.82 + 0.3 * Math.abs(Math.cos(t))) * (0.95 + 0.1 * Math.sin(i * 2.3));
    col.copy(BANDS[Math.floor(y / 1.3) % BANDS.length]);
    parts.push(paint(stoneGeometry(r * 1.06, Math.round(r * 97) % 19, 0, 1).scale(1, 0.92, 1).rotateY(i * 1.3).translate(x, y, Math.sin(i * 1.9) * 0.25), col));
  }
  return parts.map((g) => g.rotateY(a.rot).translate(a.x, 0, a.z));
}
// 반쯤 묻힌 석상: 줄무늬 두건을 쓴 큰 얼굴이 모래 위로 코까지 나와 있다 (앞 +z)
function statueParts(s) {
  const parts = [];
  const add = (g, c) => parts.push(paint(g, c));
  add(new THREE.SphereGeometry(1.5, 16, 12).scale(1, 1.25, 0.95).translate(0, 1.15, 0.15), STONE);
  for (let i = 0; i < 6; i++) { // 두건: 층층이 줄무늬, 아래로 벌어짐
    const y = 2.7 - i * 0.55, w = 1.35 + i * 0.27;
    add(new THREE.CylinderGeometry(w, w + 0.24, 0.55, 16, 1, false, Math.PI * 0.3, Math.PI * 1.4).scale(1, 1, 0.82).translate(0, y, -0.15), i % 2 ? 0xc9a24e : 0x5f8f9a);
    for (const k of [-1, 1]) add(new THREE.BoxGeometry(0.5, 0.55, 0.6).translate(k * (w * 0.92), y, 0.35), i % 2 ? 0xc9a24e : 0x5f8f9a);
  }
  add(new THREE.SphereGeometry(1.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 0.9).translate(0, 2.9, -0.1), 0xc9a24e);
  add(new THREE.BoxGeometry(2.5, 0.26, 0.4).translate(0, 2.32, 1.12), 0xc9a24e); // 이마 띠
  add(new THREE.ConeGeometry(0.2, 0.7, 6).translate(0, 2.8, 1.32), 0x5f8f9a); // 이마 장식
  for (const k of [-1, 1]) {
    add(new THREE.SphereGeometry(0.27, 10, 6).scale(1.35, 0.62, 0.4).translate(k * 0.58, 1.72, 1.43), 0xf3e8cc);
    add(new THREE.SphereGeometry(0.13, 8, 6).scale(1, 1, 0.5).translate(k * 0.56, 1.7, 1.54), 0x4a3b2e);
    add(new THREE.BoxGeometry(0.8, 0.09, 0.14).rotateZ(-k * 0.12).translate(k * 0.6, 2.0, 1.44), 0x4a3b2e);
  }
  add(new THREE.ConeGeometry(0.24, 0.95, 5).translate(0, 1.32, 1.6), STONE_B); // 코
  add(new THREE.BoxGeometry(0.75, 0.11, 0.16).translate(0, 0.62, 1.5), STONE_D); // 입
  add(new THREE.SphereGeometry(2.5, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.15, 0.2, 1).translate(0, -0.05, 0.1), 0xe2c994); // 둘레에 쌓인 모래
  return parts.map((g) => g.rotateX(-0.1).scale(s.s, s.s, s.s).rotateY(s.rot).translate(s.x, 0, s.z));
}
// 피라미드: 층계 + 황금 꼭대기 · 큰 것은 남쪽에 문
function pyramidParts({ x, z, half, h }, n, gate) {
  const parts = [];
  const add = (g, c) => parts.push(paint(g.translate(x, 0, z), c));
  for (let i = 0; i < n; i++) { const w = half * 2 * (1 - i / (n + 0.6)); add(wear(new THREE.BoxGeometry(w, h / n, w), 'ashlar').translate(0, (h / n) * (i + 0.5), 0), [STONE, STONE_B, 0xd3bd8c][i % 3]); }
  add(new THREE.ConeGeometry(half * 0.17, half * 0.18, 4).rotateY(Math.PI / 4).translate(0, h + half * 0.09, 0), gate ? 0xf0c14b : STONE_D);
  if (!gate) return parts;
  const door = -half; // 문: 튀어나온 문틀과 어두운 안쪽
  for (const k of [-1, 1]) add(new THREE.BoxGeometry(2.4, 5, 1.1).translate(door - 0.3, 2.5, k * 2.3), STONE_D);
  add(new THREE.BoxGeometry(2.8, 1.1, 6.6).translate(door - 0.3, 5.4, 0), STONE_D);
  add(new THREE.BoxGeometry(0.4, 4.9, 3.6).translate(door - 0.1, 2.45, 0), 0x3b2f2a);
  add(new THREE.SphereGeometry(0.55, 12, 8).scale(0.5, 1, 1).translate(door - 1.75, 5.4, 0), 0xf0c14b);
  return parts.map((g) => g.translate(-x, 0, -z).rotateY(Math.PI / 2).translate(x, 0, z)); // 서쪽으로 지은 문을 남쪽으로 돌린다
}

// 오벨리스크: 끝으로 갈수록 가늘어지는 네모 돌기둥 · 황금 끝 · 새긴 무늬
function obeliskParts(o) {
  const parts = [paint(new THREE.BoxGeometry(1.9, 0.5, 1.9).translate(0, 0.25, 0), STONE_D), paint(new THREE.CylinderGeometry(0.5, 0.82, 7.4, 4).rotateY(Math.PI / 4).translate(0, 4.2, 0), STONE), paint(new THREE.ConeGeometry(0.52, 0.9, 4).rotateY(Math.PI / 4).translate(0, 8.35, 0), 0xf0c14b)];
  for (let i = 0; i < 5; i++) for (const k of [0, 1, 2, 3]) parts.push(paint((i % 2 ? new THREE.BoxGeometry(0.42, 0.12, 0.06) : new THREE.OctahedronGeometry(0.17).scale(1, 1, 0.3)).translate(0, 1.7 + i * 1.15, 0.58 - (i + 1) * 0.036).rotateY(k * Math.PI / 2), 0x9c7f4e));
  return parts.map((g) => g.translate(o.x, 0, o.z));
}
// 균형 바위: 잘록한 돌기둥이 큰 공 바위를 이고 있다
function balancedParts(b) {
  const at = (r, y, sx, sy, c, k) => paint(stoneGeometry(r * 1.06, Math.round(r * 97) % 19, 0, 1).scale(sx, sy, sx).rotateY(k).translate(0, y, 0), c);
  return [at(1.5, 0.3, 1, 0.6, BANDS[0], 0), at(1.05, 1.4, 1, 0.8, BANDS[1], 1), at(0.72, 2.5, 1, 0.9, BANDS[2], 2), at(0.6, 3.4, 1, 0.8, BANDS[3], 3), at(1.9, 4.8, 1.12, 0.78, BANDS[1], 0.5), at(1.45, 5.65, 1.1, 0.55, BANDS[4], 1.5)]
    .map((g) => g.scale(b.s, b.s, b.s).translate(b.x, 0, b.z));
}
// 묻힌 배: 널빤지 배 몸통 · 갑판 · 부러진 돛대와 찢어진 돛 · 뱃머리 장식. 뱃머리(+x)가 들리고 옆으로 기울었다
// 몸통 널빤지는 안팎 두 겹이라 외곽선 없이 따로 낸다 (두르면 온통 선 색으로 덮인다)
function shipParts() {
  const parts = [], shell = [], L = SHIP.len / 2, N = 14, M = 8;
  const add = (g, c) => parts.push(paint(g, c));
  const wide = (t) => 2.7 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), t > 0 ? 2.2 : 4)), 0.62) + 0.06, top = (t) => 2.3 + 1.5 * t * t * (t > 0 ? 1.2 : 0.8);
  const at = (t, v, k) => { const a = (v - 0.5) * Math.PI, w = wide(t) * k; return [t * L, top(t) - (top(t) + 1.1) * Math.pow(Math.cos(a), 0.7) * k, Math.sin(a) * w]; };
  const WOODS = [0x9a6a42, 0xb07d4f, 0x8a5c38];
  for (let v = 0; v < M; v++) for (const [k, flip] of [[1, false], [0.93, true]]) { // 바깥 · 안쪽
    const p = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = (i / N) * 2 - 1; p.push(...at(t, v / M, k), ...at(t, (v + 1) / M, k)); }
    for (let i = 0; i < N; i++) { const a = i * 2, q = flip ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2]; idx.push(...q); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
    shell.push(paint(g, v === 1 || v === M - 2 ? 0xbd6248 : v === 0 || v === M - 1 ? 0xb07d4f : WOODS[v % 3])); // 둘째 널은 빛바랜 빨강
  }
  for (let i = 1; i < N; i++) { const t = (i / N) * 2 - 1; if (i === 5 || i === 9) continue; add(new THREE.BoxGeometry(L * 2 / N * 0.94, 0.12, wide(t) * 1.75).translate(t * L, top(t) - 0.75, 0), WOODS[i % 3]); } // 갑판 (두 군데 뚫림)
  add(new THREE.CylinderGeometry(0.2, 0.27, 5.6, 8).translate(0.2, 4, 0), 0x8a5c38);
  add(new THREE.CylinderGeometry(0.1, 0.12, 5, 6).rotateX(Math.PI / 2).rotateY(1.05).translate(0.2, 5.9, 0), 0x9a6a42); // 활대와 돛은 비스듬히 돌아가 남쪽에서 넓게 보인다
  for (const [z0, w, h] of [[-1.7, 1.2, 2.6], [-0.45, 1.1, 1.7], [0.75, 1.1, 2.9], [1.85, 0.9, 1.3]]) add(new THREE.BoxGeometry(0.07, h, w).rotateZ(0.12).translate(0.22, -0.1 - h / 2, z0).rotateY(1.05).translate(0.2, 5.9, 0), 0xf1e6cc);
  // 가장 긴 돛 자락에 고양이 발 그림: 코숏의 지도 구석에도 같은 것이 있다 (메인 퀘스트 14장). 앞뒤로 다 보이게 자락보다 조금 두껍다
  for (const [y, z, r] of [[-1.75, 0.75, 0.3], [-1.32, 0.4, 0.13], [-1.12, 0.63, 0.14], [-1.12, 0.89, 0.14], [-1.32, 1.12, 0.13]]) add(new THREE.CylinderGeometry(r, r, 0.12, 12).rotateZ(Math.PI / 2).translate(0, y + 1.55, 0).rotateZ(0.12).translate(0.22, -1.55, z).rotateY(1.05).translate(0.2, 5.9, 0), 0xbd6248); // 찢어진 돛 네 갈래
  add(new THREE.CylinderGeometry(0.09, 0.2, 2.8, 6).rotateZ(-1.15).translate(L + 0.7, top(1) + 0.35, 0), 0xb07d4f);
  add(new THREE.SphereGeometry(0.34, 8, 6).translate(L + 1.95, top(1) + 0.95, 0), 0xf0c14b);
  add(new THREE.TorusGeometry(0.75, 0.1, 5, 12).translate(-L * 0.72, 3.9, 0).rotateY(0), 0x7a4f30); // 키
  for (const g of [...parts, ...shell]) g.rotateX(0.2).rotateZ(0.13).rotateY(SHIP.rot).translate(SHIP.x, -0.35, SHIP.z);
  add(new THREE.SphereGeometry(4.2, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.5, 0.24, 0.85).rotateY(SHIP.rot).translate(SHIP.x - 5, -0.1, SHIP.z + 1.8), 0xeccf92); // 고물에 쌓인 모래
  return [parts, shell];
}
// 큰 뼈: 길 양옆에서 솟아 위에서 거의 만나는 갈비뼈 · 순한 얼굴의 머리뼈
const BONE = 0xf4ead2, BONE_D = 0xddcda8;
function bonesParts() {
  const parts = [];
  for (const [i, o] of RIBS.entries()) for (const k of [-1, 1]) {
    const R = BONES.half * o.s, arc = Math.PI * 0.46, g = new THREE.TorusGeometry(R, 0.46 * o.s, 7, 14, arc), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) { const a = Math.atan2(p.getY(v), p.getX(v)), r = Math.hypot(p.getX(v), p.getY(v)), f = 1 - 0.68 * Math.max(0, a / arc); p.setX(v, Math.cos(a) * (R + (r - R) * f)); p.setY(v, Math.sin(a) * (R + (r - R) * f) * 1.3); p.setZ(v, p.getZ(v) * f); } // 끝으로 갈수록 가늘게
    const tip = new THREE.SphereGeometry(0.46 * o.s * 0.34, 7, 5).translate(Math.cos(arc) * R, Math.sin(arc) * R * 1.3, 0); // 끝을 둥글게 막는다
    for (const f of [g, tip]) parts.push(paint(f.rotateY(k > 0 ? -Math.PI / 2 : Math.PI / 2).rotateY(-BONES.rot).translate(o.x, -0.15, o.z), i % 2 ? BONE : 0xeee1c2)); // 길을 가로지르는 쪽으로 세운다
  }
  const skull = [];
  const add = (g, c) => skull.push(paint(g, c));
  add(new THREE.SphereGeometry(1.9, 14, 10).scale(1.05, 0.86, 1).translate(0, 1.35, -0.3), BONE);
  add(new THREE.SphereGeometry(1.25, 12, 8).scale(1, 0.62, 1.25).translate(0, 0.72, 1.35), BONE);
  for (const k of [-1, 1]) { add(new THREE.SphereGeometry(0.52, 10, 8).scale(1, 1.15, 0.5).translate(k * 0.82, 1.6, 1.22), 0x5a4a3a); add(new THREE.SphereGeometry(0.13, 6, 5).translate(k * 0.3, 1.12, 2.62), 0x5a4a3a); add(new THREE.ConeGeometry(0.34, 1.5, 7).rotateZ(-k * 0.75).translate(k * 1.85, 2.55, -0.5), BONE_D); }
  for (let i = -2; i <= 2; i++) add(new THREE.ConeGeometry(0.15, 0.42, 5).rotateX(Math.PI).translate(i * 0.36, 0.22, 2.55 - Math.abs(i) * 0.13), 0xffffff);
  parts.push(...skull.map((g) => g.rotateY(0.45).translate(SKULL.x, 0, SKULL.z)));
  return parts;
}
// 천막촌: 줄무늬 천막 셋 · 양탄자 · 모닥불 자리 · 항아리와 짐 상자
const TENT_COLORS = [[0xe8836b, 0xfbeed2], [0x5fa8a0, 0xf6e7c4], [0xeab64f, 0xfbeed2]];
// 팽팽하지 않은 천: 가운데 줄을 안으로 당겨 지붕이 살짝 처지게
const slack = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) < 0.01) p.setXYZ(i, p.getX(i) * 0.86, p.getY(i), p.getZ(i) * 0.86); g.computeVertexNormals(); return g; };
function campParts() {
  const parts = [];
  const add = (g, c) => parts.push(paint(g, c));
  for (const t of TENTS) {
    const own = [], put = (g, c) => own.push(paint(g, c)), n = 10, [a, b] = TENT_COLORS[t.color], r = t.r;
    for (let i = 0; i < n; i++) {
      const w = (Math.PI * 2) / n;
      put(new THREE.CylinderGeometry(r * 0.98, r, 1.25, 1, 1, true, i * w, w).translate(0, 0.62, 0), i % 2 ? a : b);
      put(slack(new THREE.CylinderGeometry(0.06, r * 1.13, 1.9, 1, 2, true, i * w, w)).translate(0, 2.15, 0), i % 2 ? b : a);
      put(new THREE.CircleGeometry(0.33, 6, Math.PI, Math.PI).translate(0, 0, 0).rotateY((i + 0.5) * w).translate(Math.sin((i + 0.5) * w) * r * 1.09, 1.22, Math.cos((i + 0.5) * w) * r * 1.09), i % 2 ? b : a); // 처마 술
    }
    put(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 5).translate(0, 3.4, 0), 0x8a5c38);
    put(new THREE.SphereGeometry(0.15, 7, 5).translate(0, 3.9, 0), 0xf0c14b);
    put(new THREE.BoxGeometry(1.15, 1.25, 0.12).translate(0, 0.62, r * 0.97), 0x5a4032); // 어두운 문
    for (const k of [-1, 1]) put(new THREE.ConeGeometry(0.3, 1.3, 4).rotateZ(Math.PI).scale(1, 1, 0.3).translate(k * 0.62, 0.66, r * 1.02), a); // 걷어 묶은 문 자락
    parts.push(...own.map((g) => g.rotateY(t.rot).translate(t.x, 0, t.z)));
  }
  const { x, z } = CAMP;
  for (const [dx, dz, w, d, c, e] of [[-1, 3.4, 3.2, 2, 0xc9553f, 0xf0c14b], [3.6, -0.4, 2.1, 3, 0x4f8f96, 0xf6e7c4]]) { add(new THREE.BoxGeometry(w, 0.05, d).translate(x + dx, 0.02, z + dz), e); add(new THREE.BoxGeometry(w - 0.35, 0.06, d - 0.35).translate(x + dx, 0.025, z + dz), c); add(new THREE.BoxGeometry((w - 0.35) * 0.45, 0.07, (d - 0.35) * 0.45).rotateY(Math.PI / 4).translate(x + dx, 0.028, z + dz), e); }
  for (let i = 0; i < 9; i++) add(pebble(0.24).translate(x + Math.cos(i * 0.7) * 0.8, 0.1, z + Math.sin(i * 0.7) * 0.8), i % 2 ? 0xb9a88c : 0xa3937a);
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.1, 0.12, 1.1, 6).rotateZ(0.9).rotateY(i * 1.57).translate(x + Math.cos(i * 1.57) * 0.25, 0.3, z - Math.sin(i * 1.57) * 0.25), 0x7a5236);
  for (const [dx, dz, k] of [[-2.7, -5.2, 1], [-3.3, -4.6, 0.75], [7.6, -6, 1.1]]) { add(new THREE.SphereGeometry(0.42 * k, 10, 8).scale(1, 1.1, 1).translate(x + dx, 0.42 * k, z + dz), 0xc87f52); add(new THREE.CylinderGeometry(0.26 * k, 0.2 * k, 0.22 * k, 9).translate(x + dx, 0.95 * k, z + dz), 0xe0a070); }
  return parts;
}
// 신전 제단: 층계 둘 · 돌상 · 황금 해
function altarParts() {
  const { x } = TEMPLE, z = TEMPLE.z - 5;
  return [paint(new THREE.BoxGeometry(3.6, 0.4, 3), STONE_D).translate(0, 0.2, 0), paint(new THREE.BoxGeometry(2.8, 0.4, 2.2), STONE_B).translate(0, 0.6, 0), paint(new THREE.BoxGeometry(2, 0.7, 1.2), STONE).translate(0, 1.1, 0),
    paint(new THREE.CylinderGeometry(0.85, 0.85, 0.22, 18).rotateX(Math.PI / 2), 0xf0c14b).translate(0, 2.5, -0.2), paint(new THREE.TorusGeometry(1.05, 0.12, 6, 20), 0xd99b34).translate(0, 2.5, -0.2)].map((g) => g.translate(x, 0, z));
}
// 물 위 연잎과 꽃
function lilyParts(o) {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + o.x, d = o.water * (0.35 + 0.42 * ((i * 0.37) % 1)), r = 0.42 + (i % 3) * 0.12, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d;
    parts.push(padGeometry(i % 2 ? 0x6fae5c : 0x86c06c).scale(r, r, r).rotateY(a).translate(x, 0.05, z));
    if (i % 3 === 0) parts.push(lotusGeometry(0.3, i % 2 ? 0xfbe3ea : 0xf59ab5).translate(x - r * 0.3, 0.08, z + r * 0.2));
  }
  return parts;
}
// 물가 갈대: 잎 다섯 · 갈색 이삭 둘
function reedGeometry() {
  const parts = Array.from({ length: 6 }, (_, i) => grassBlade({ a: i * 1.3, h: 1.1 + (i % 3) * 0.28, w: 0.09, lean: 0.1 + (i % 2) * 0.14, curl: 0.32, color: i % 2 ? 0x7fb35a : 0x69a04c }));
  for (const k of [0, 1]) parts.push(...[new THREE.CylinderGeometry(0.014, 0.022, 1.7, 3, 1, true).translate(k * 0.18 - 0.1, 0.85, 0.08), new THREE.CapsuleGeometry(0.06, 0.28, 1, 6).translate(k * 0.18 - 0.1, 1.6 + k * 0.1, 0.08)].map((g, i) => paint(g, i ? 0x8a5a36 : 0x8aa858)));
  return merge(parts);
}
// 오솔길 깃대: 돌무더기에 꽂은 막대와 세모 깃발 (앞뒤 두 겹)
function flagGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.045, 0.06, 2.7, 5).translate(0, 1.35, 0), 0x9a6a42), paint(new THREE.SphereGeometry(0.09, 6, 5).translate(0, 2.74, 0), 0xf0c14b)];
  for (const f of [1, -1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0.04, 2.6, 0, 0.04, 1.85, 0, 1.15, 2.2, 0], 3)); g.setIndex(f > 0 ? [0, 1, 2] : [0, 2, 1]); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); /* 앞뒤가 똑같이 밝게 */ parts.push(paint(g, 0xe8644f)); }
  for (let i = 0; i < 5; i++) parts.push(paint(pebble(0.2 + (i % 2) * 0.06).translate(Math.cos(i * 1.26) * 0.24, 0.1, Math.sin(i * 1.26) * 0.24), i % 2 ? 0xcbb383 : 0xb39a6c));
  return merge(parts);
}
// 굴러다니는 풀 뭉치: 바람을 따라 동쪽으로 통통 굴러간다. 내 둘레에서만 돌려쓴다 (화면에만 있고 부딪히지 않는다)
function buildTumble(group, count) {
  const geo = merge(Array.from({ length: 7 }, (_, i) => paint(new THREE.TorusGeometry(0.36 + (i % 3) * 0.05, 0.022, 3, 11).rotateX(i * 0.9).rotateY(i * 1.7), i % 2 ? 0xb08d52 : 0xcaa766)));
  const mesh = new THREE.InstancedMesh(geo, vertexColorToonMany, count);
  mesh.frustumCulled = false;
  mesh.userData.noShadow = true; // 늘 굴러다녀서 땅에 굽지 않는다 (ground-shadow.js)
  group.add(mesh);
  const list = Array.from({ length: count }, (_, i) => ({ x: 1e6, z: 0, s: 0.75 + (i % 3) * 0.2, v: 2.2 + (i % 4) * 0.5, k: i * 1.7, wait: i * 1.5 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let last = 0;
  return (t, me) => {
    const dt = Math.min(0.1, t - last); last = t;
    for (const [i, o] of list.entries()) {
      if (Math.hypot(o.x - me.x, o.z - me.z) > 46) {
        o.wait -= dt;
        if (o.wait <= 0) { const x = me.x - 24 - Math.random() * 16, z = me.z + (Math.random() - 0.5) * 50; if (desertEdge(x, z) > 2 && !desertBlocked(x, z, 0.6)) { o.x = x; o.z = z; } o.wait = 1 + Math.random() * 4; }
      } else {
        const nx = o.x + o.v * dt, nz = o.z + Math.sin(t * 0.4 + o.k) * 0.7 * dt;
        if (desertEdge(nx, nz) < 0) o.x = 1e6; // 둘레에 닿으면 사라졌다가 다시
        else if (!desertBlocked(nx, nz, 0.5)) { o.x = nx; o.z = nz; } else o.z += (Math.sin(o.k) > 0 ? 1.6 : -1.6) * dt; // 막히면 옆으로 비켜 간다
      }
      const far = o.x > 1e5;
      m.compose(p.set(far ? me.x : o.x, 0.42 * o.s + Math.abs(Math.sin(t * 2.1 + o.k)) * 0.55, far ? me.z : o.z), q.setFromEuler(e.set(o.k, 0, -(o.x * 1.9) % 6.28)), s.setScalar(far ? 0 : o.s));
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// ── 길가 소품 ── (무릎 아래 크기라 외곽선 없이 가볍게. 부딪히는 것만 외곽선)
const BIT_GEO = {
  stones: () => merge([[0, 0, 0.24, 0], [0.42, 0.12, 0.16, 1], [-0.2, 0.36, 0.13, 2], [0.16, -0.36, 0.1, 3]].map(([x, z, r, k]) => paint(pebble(r).scale(1.15, 0.7, 1).rotateY(k * 1.3).translate(x, r * 0.35, z), [0xe9d3a4, 0xd4b98a, 0xf3e2bb, 0xc9ab7c][k]))),
  tuft: (far) => grassTuft('sand', far), // 마른 풀 (grass.js)
  bloom: (petal) => merge([
    ...Array.from({ length: 8 }, (_, i) => paint(new THREE.SphereGeometry(0.2, 5, 4).scale(1, 0.28, 0.42).translate(0.17, 0, 0).rotateZ(0.45).rotateY(i * 0.785).translate(0, 0.06, 0), i % 2 ? 0x7fae78 : 0x95c08a)),
    ...[[0, 0.36, 0], [0.2, 0.24, 0.1], [-0.16, 0.27, 0.12]].flatMap(([x, y, z]) => [paint(new THREE.CylinderGeometry(0.012, 0.016, y, 3).translate(x, y / 2, z), 0x7fae78), ...Array.from({ length: 5 }, (_, k) => paint(new THREE.SphereGeometry(0.07, 5, 4).scale(1.2, 0.5, 0.8).translate(0.08, 0, 0).rotateY(k * 1.257).translate(x, y, z), petal)), paint(new THREE.SphereGeometry(0.045, 5, 4).translate(x, y + 0.02, z), 0xf6cf54)]),
  ]),
  pear: () => { // 손바닥 선인장 (마디와 가시는 nature.js) + 붉은 열매
    const pads = [[0, 0.42, 0, 0.42, 0], [0.3, 0.95, 0.03, 0.31, -0.5], [-0.27, 0.98, -0.02, 0.33, 0.45], [-0.12, 1.45, 0, 0.23, 0.1], [0.52, 1.32, 0.02, 0.2, -0.6]];
    const fruit = pads.slice(1).flatMap(([x, y, z, r, a]) => [-0.45, 0.2].map((k) => plain(paint(new THREE.SphereGeometry(0.085, 6, 5).scale(0.9, 1.2, 0.9).translate(Math.sin(k) * r * 0.85, Math.cos(k) * r * 1.15, 0).rotateZ(a).translate(x, y, z), 0xe05a72))));
    return mergeGeometries([pearPads(pads, [0x639c57, 0x74ab62], 10), ...fruit]);
  },
  shell: () => merge(Array.from({ length: 7 }, (_, i) => paint(new THREE.ConeGeometry(0.075, 0.42, 5).rotateX(Math.PI).translate(0, 0.21, 0).rotateZ((i - 3) * 0.27).rotateX(-1.05).translate(0, 0.05, 0.1), i % 2 ? 0xffd9c8 : 0xf7a98f))),
  star: () => merge(Array.from({ length: 5 }, (_, i) => paint(new THREE.CapsuleGeometry(0.075, 0.2, 2, 6).rotateZ(Math.PI / 2).translate(0.15, 0.05, 0).rotateY(i * 1.257), 0xf08a5a)).concat(paint(new THREE.SphereGeometry(0.13, 8, 5).scale(1, 0.6, 1).translate(0, 0.06, 0), 0xf7a873))),
  bone: () => merge([[0.1, 0.4, 0], [0.12, 1.5, 0.25]].flatMap(([y, a, dz]) => [paint(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 6).rotateZ(Math.PI / 2), BONE), ...[-1, 1].flatMap((k) => [-1, 1].map((j) => paint(new THREE.SphereGeometry(0.07, 6, 5).translate(k * 0.27, 0, j * 0.05), BONE)))].map((g) => g.rotateY(a).translate(0, y * 0.8, dz)))),
  pot: () => merge([paint(new THREE.SphereGeometry(0.3, 10, 7).scale(1, 1.05, 1).rotateX(0.5).translate(0, 0.24, 0), 0xc87f52), paint(new THREE.CylinderGeometry(0.2, 0.15, 0.16, 9).translate(0, 0.33, 0).rotateX(0.5).translate(0, 0.24, 0), 0xe0a070), paint(new THREE.TorusGeometry(0.305, 0.022, 4, 14).rotateX(Math.PI / 2 + 0.5).translate(0, 0.25, 0), 0x5f8f9a), ...[0, 1, 2].map((i) => paint(new THREE.TetrahedronGeometry(0.11).scale(1, 0.5, 1).translate(0.42 + i * 0.13, 0.03, -0.1 + i * 0.16), 0xb9724a))]),
  drum: () => { const g = dressed([paint(new THREE.CylinderGeometry(0.55, 0.55, 1.15, 12).rotateZ(Math.PI / 2).translate(0, 0.46, 0), STONE), ...[-1, 1].map((k) => paint(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 12).rotateZ(Math.PI / 2).translate(k * 0.5, 0.46, 0), STONE_D)), paint(pebble(0.25).translate(0.2, 0.1, 0.72), STONE_B)]); g.userData.skinned = true; return g; },
  cairn: () => merge([[0.42, 0.16], [0.34, 0.42], [0.25, 0.65], [0.17, 0.84], [0.1, 0.97]].map(([r, y], i) => paint(pebble(r).scale(1.1, 0.5, 1).rotateY(i * 1.1).translate(Math.sin(i * 2) * 0.03, y, 0), [0xd4b98a, 0xe9d3a4, 0xc9ab7c, 0xf3e2bb, 0xd4b98a][i]))),
};
const BLOOMS = [0xff8fb0, 0xffb45a, 0xc79af0, 0xfff3c0]; // 꽃 색 (잎까지 물들지 않게 색마다 모양을 따로 둔다)
// 불 피운 돌그릇 (불꽃은 build.js 의 것)
function brazierParts(b) {
  return [paint(new THREE.CylinderGeometry(0.34, 0.5, 0.3, 8).translate(0, 0.15, 0), STONE_D), paint(new THREE.CylinderGeometry(0.2, 0.26, 0.75, 8).translate(0, 0.65, 0), STONE), paint(new THREE.CylinderGeometry(0.58, 0.3, 0.36, 12).translate(0, 1.18, 0), 0xd99b34), paint(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 12).translate(0, 1.36, 0), 0x4a3b2e)].map((g) => g.translate(b.x, 0, b.z));
}
// 도마뱀: 가만히 볕을 쬐다가 다가가면 쪼르르 달아난다. 내 둘레에서 돌려쓴다
function buildLizards(group, count) {
  const G = 0x8fae5a, geo = merge([
    paint(new THREE.SphereGeometry(0.12, 8, 6).scale(0.85, 0.6, 1.7).translate(0, 0.09, 0), G), paint(new THREE.SphereGeometry(0.1, 8, 6).scale(0.95, 0.75, 1.15).translate(0, 0.12, 0.25), 0xa3c069),
    paint(new THREE.ConeGeometry(0.065, 0.5, 6).rotateX(-Math.PI / 2).translate(0, 0.07, -0.4), 0x7a9a4c), paint(new THREE.SphereGeometry(0.09, 6, 4).scale(0.5, 0.4, 2).translate(0, 0.155, 0), 0xf0c14b),
    ...[-1, 1].flatMap((k) => [paint(new THREE.SphereGeometry(0.03, 5, 4).translate(k * 0.07, 0.17, 0.3), 0x3a2f26), ...[0.13, -0.12].map((z) => paint(new THREE.CapsuleGeometry(0.025, 0.13, 2, 4).rotateZ(Math.PI / 2 - k * 0.35).translate(k * 0.14, 0.05, z), G))]),
  ]);
  const mesh = new THREE.InstancedMesh(geo, vertexColorToonMany, count);
  mesh.frustumCulled = false;
  mesh.userData.noShadow = true;
  group.add(mesh);
  const list = Array.from({ length: count }, (_, i) => ({ x: 1e6, z: 0, a: i, run: 0 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  return (t, dt, me) => {
    for (const [i, o] of list.entries()) {
      const d = Math.hypot(o.x - me.x, o.z - me.z);
      if (d > 26) { const a = Math.random() * 6.28, r = 15 + Math.random() * 8, x = me.x + Math.cos(a) * r, z = me.z + Math.sin(a) * r; if (desertEdge(x, z) > 2 && !desertBlocked(x, z, 0.4)) { o.x = x; o.z = z; o.a = Math.random() * 6.28; o.run = 0; } }
      else if (d < 3.2 && o.run <= 0) { o.run = 1.1 + Math.random() * 0.6; o.a = Math.atan2(o.x - me.x, o.z - me.z) + (Math.random() - 0.5); }
      if (o.run > 0) {
        o.run -= dt;
        const nx = o.x + Math.sin(o.a) * 6.5 * dt, nz = o.z + Math.cos(o.a) * 6.5 * dt;
        if (desertBlocked(nx, nz, 0.3)) o.a += 1.3; else { o.x = nx; o.z = nz; }
      }
      const wag = o.run > 0 ? Math.sin(t * 34 + i) * 0.3 : Math.sin(t * 0.9 + i * 2) > 0.93 ? 0.25 : 0; // 달릴 땐 몸을 흔들고, 쉴 땐 가끔 고개만
      mesh.setMatrixAt(i, m.compose(p.set(o.x > 1e5 ? me.x : o.x, 0, o.x > 1e5 ? me.z : o.z), q.setFromAxisAngle(Y, o.a + wag), s.setScalar(o.x > 1e5 ? 0 : 1.25)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}
// 바람에 날리는 모래 줄기: 땅 위를 낮게 스쳐 동쪽으로 흐르는 옅은 띠
function buildWisps(group, count) {
  const geo = new THREE.PlaneGeometry(1, 0.13, 8, 1).rotateX(-Math.PI / 2), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) + 0.5; pos.setZ(i, pos.getZ(i) * Math.sin(Math.PI * u) + 0.05 * Math.sin(u * 5)); } // 양 끝이 뾰족하고 살짝 휜다
  const mesh = new THREE.InstancedMesh(geo, basic(0xfff3d6, { transparent: true, opacity: 0.42, depthWrite: false }), count);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  group.add(mesh);
  const list = Array.from({ length: count }, (_, i) => ({ x: 0, z: 0, at: -i * 0.37, life: 0, v: 5 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  return (t, dt, me) => {
    for (const [i, o] of list.entries()) {
      o.at += dt;
      if (o.at > o.life) { o.at = 0; o.life = 1.3 + Math.random() * 1.2; o.v = 4 + Math.random() * 3; o.x = me.x - 16 + Math.random() * 24; o.z = me.z - 13 + Math.random() * 22; }
      else if (o.at > 0) o.x += o.v * dt;
      const k = o.at > 0 ? Math.sin(Math.PI * Math.min(1, o.at / o.life)) : 0;
      mesh.setMatrixAt(i, m.compose(p.set(o.x, 0.1, o.z + Math.sin(o.x * 0.5 + i) * 0.25), q.setFromAxisAngle(Y, Math.sin(o.x * 0.5 + i) * 0.12), s.set(3.4 * k, 1, 0.4 + 0.6 * k)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// ── 숨은 볼거리 ── (자리는 shared/desert.js finds. 앞이 남쪽 = +z)
const box = (w, h, d, c) => paint(new THREE.BoxGeometry(w, h, d), c);
const FIND_GEO = {
  cart() { // 바퀴 하나가 빠져 기운 수레, 쏟아진 항아리
    const wheel = (x, y, z, flatOn) => [paint(new THREE.TorusGeometry(0.55, 0.08, 6, 16), 0x7a5234), ...[0, 1, 2].map((i) => paint(new THREE.BoxGeometry(1.05, 0.07, 0.06).rotateZ(i * 1.047), 0x9a6a42)), paint(new THREE.SphereGeometry(0.12, 6, 5), 0x6b4a30)].map((g) => (flatOn ? g.rotateX(-1.25) : g).translate(x, y, z));
    const body = [box(2.1, 0.12, 1.2, 0xb07d4f).translate(0, 0, 0), ...[-1, 1].flatMap((k) => [box(2.1, 0.2, 0.08, 0x9a6a42).translate(0, 0.2, k * 0.58), box(2.1, 0.16, 0.08, 0xb07d4f).translate(0, 0.42, k * 0.58), ...[-0.95, 0, 0.95].map((x) => box(0.1, 0.6, 0.1, 0x7a5234).translate(x, 0.25, k * 0.6))]), box(0.08, 0.45, 1.2, 0x9a6a42).translate(-1.02, 0.28, 0), box(1.4, 0.09, 0.09, 0x7a5234).translate(1.7, -0.05, 0.4), box(1.4, 0.09, 0.09, 0x7a5234).translate(1.7, -0.05, -0.4)].map((g) => g.rotateZ(-0.24).rotateX(0.1).translate(-0.1, 0.72, 0));
    return [...body, ...wheel(-0.55, 0.52, 0.76), ...wheel(-0.55, 0.52, -0.76), ...wheel(1.0, 0.14, 1.25, true), ...[[0.55, 0.5, 0xc87f52], [1.75, 0.95, 0xd99b6a]].map(([x, z, c]) => paint(new THREE.SphereGeometry(0.24, 9, 7).scale(1, 1.15, 1).rotateZ(1.2).translate(x, 0.2, z + 0.6), c))];
  },
  well: () => [ // 돌을 둥글게 쌓은 마른 우물, 두레박
    ...[0, 1, 2].flatMap((r) => Array.from({ length: 10 }, (_, i) => box(0.56, 0.3, 0.32, [STONE, STONE_B, STONE_D][(i + r) % 3]).translate(0, 0.15 + r * 0.3, 0.82).rotateY((i + (r % 2) / 2) * 0.628))),
    paint(new THREE.CylinderGeometry(0.72, 0.72, 0.04, 14).translate(0, 0.55, 0), 0x2f241c), ...[-1, 1].map((k) => box(0.13, 2.1, 0.13, 0x8a5c38).translate(k * 0.95, 1.05, 0)), box(2.3, 0.13, 0.13, 0x9a6a42).translate(0, 2.05, 0),
    paint(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 4).translate(0.1, 1.6, 0), 0xe0cfa0), paint(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 9).translate(0.1, 1.08, 0), 0xb07d4f), paint(new THREE.TorusGeometry(0.19, 0.025, 4, 12).rotateX(Math.PI / 2).translate(0.1, 1.15, 0), 0x6b4a30)],
  head: () => [ // 모래에 턱까지 묻혀 기운 왕의 머리
    paint(new THREE.SphereGeometry(1, 14, 10).scale(0.92, 1.15, 0.9), STONE), paint(new THREE.SphereGeometry(1.12, 14, 8, 0, Math.PI * 2, 0, 1.25).scale(1, 1.1, 1).translate(0, 0.12, -0.12), 0x5f8f9a), paint(new THREE.TorusGeometry(1.0, 0.1, 6, 20).rotateX(1.35).translate(0, 0.52, -0.02), 0xf0c14b),
    ...[-1, 1].flatMap((k) => [box(0.42, 1.7, 0.7, 0x5f8f9a).translate(k * 1.02, -0.3, -0.05), ...[0, 1, 2].map((i) => box(0.44, 0.13, 0.73, 0xf0c14b).translate(k * 1.02, 0.25 - i * 0.42, -0.04)), paint(new THREE.SphereGeometry(0.15, 8, 6).scale(1.5, 0.75, 0.5).translate(k * 0.36, 0.12, 0.84), 0x4a3b2e), box(0.46, 0.08, 0.1, STONE_D).translate(k * 0.36, 0.33, 0.84)]),
    paint(new THREE.ConeGeometry(0.16, 0.46, 4).translate(0, -0.06, 0.94), STONE_B), box(0.46, 0.09, 0.1, STONE_D).translate(0, -0.48, 0.8), paint(new THREE.CapsuleGeometry(0.08, 0.3, 3, 6).rotateX(-0.5).translate(0, 0.82, 0.88), 0xf0c14b),
  ].map((g) => g.rotateX(-0.22).rotateZ(0.2).translate(0, 0.72, 0)),
  chest: () => [ // 뚜껑이 열린 낡은 상자, 바닥에 남은 동전 몇 닢
    box(1.15, 0.12, 0.75, 0x8a5c38).translate(0, 0.08, 0), ...[-1, 1].flatMap((k) => [box(1.15, 0.55, 0.09, 0x9a6a42).translate(0, 0.32, k * 0.34), box(0.09, 0.55, 0.7, 0x9a6a42).translate(k * 0.54, 0.32, 0), box(0.12, 0.6, 0.8, 0xd99b34).translate(k * 0.36, 0.31, 0)]), box(1.0, 0.06, 0.58, 0xe6c98f).translate(0, 0.42, 0),
    paint(new THREE.CylinderGeometry(0.38, 0.38, 1.17, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-1.15).translate(0, 0.72, -0.5), 0xb07d4f), box(0.2, 0.22, 0.06, 0xf0c14b).translate(0, 0.42, 0.4),
    ...[[-0.25, 0.47, 0.05], [0.1, 0.47, -0.1], [0.3, 0.47, 0.12], [0.75, 0.04, 0.6], [0.4, 0.04, 0.8], [-0.6, 0.04, 0.72]].map(([x, y, z], i) => paint(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10).rotateX((i % 3) * 0.3).translate(x, y, z), 0xf6cf54))],
  nest: () => [ // 나뭇가지 둥지와 얼룩 알 셋
    ...Array.from({ length: 26 }, (_, i) => paint(new THREE.CylinderGeometry(0.05, 0.035, 1.3, 4).rotateZ(Math.PI / 2 + Math.sin(i * 3.1) * 0.22).translate(0, 0.14 + (i % 3) * 0.14, 1.08 + (i % 2) * 0.14).rotateY(i * 0.74), [0xb08d52, 0x9a7440, 0xcaa766][i % 3])), paint(new THREE.CylinderGeometry(1.05, 1.1, 0.12, 14).translate(0, 0.08, 0), 0xc9a565),
    ...[[-0.36, 0.1, 0.2, 0xf6ead0], [0.38, 0.16, -0.18, 0xe3efe0], [0.02, -0.46, 0.08, 0xf6ead0]].flatMap(([x, z, a, c]) => [paint(new THREE.SphereGeometry(0.36, 10, 8).scale(1, 1.35, 1), c), ...[[0.5, 0.4], [-0.7, 0.1], [0.1, -0.5], [1.5, 0.2]].map(([u, v]) => paint(new THREE.SphereGeometry(0.075, 6, 5).scale(1, 1, 0.4).translate(0, 0, 0.345 * Math.cos(v)).rotateY(u).translate(0, v * 0.45, 0), 0xc98f6a))].map((g) => g.rotateZ(a).translate(x, 0.55, z)))],
  swords: () => [ // 옛 싸움터: 모래에 꽂힌 칼 둘, 기댄 둥근 방패
    ...[[-0.45, 0, 0.16], [0.35, -0.2, -0.24]].flatMap(([x, z, a]) => [box(0.17, 1.15, 0.05, 0xc9d3d8).translate(0, 0.55, 0), box(0.55, 0.1, 0.12, 0xd99b34).translate(0, 1.14, 0), box(0.1, 0.34, 0.1, 0x7a4a3a).translate(0, 1.34, 0), paint(new THREE.SphereGeometry(0.09, 7, 5).translate(0, 1.55, 0), 0xf0c14b)].map((g) => g.rotateZ(a).translate(x, 0, z))),
    ...[paint(new THREE.CylinderGeometry(0.55, 0.55, 0.09, 16).rotateX(Math.PI / 2), 0xbf5a48), paint(new THREE.TorusGeometry(0.55, 0.06, 5, 20), 0xd99b34), paint(new THREE.SphereGeometry(0.17, 8, 6).scale(1, 1, 0.6).translate(0, 0, 0.05), 0xf0c14b)].map((g) => g.rotateX(-0.45).translate(0.02, 0.42, 0.45))],
};

// ── 발자국 ── 모래를 밟은 자리가 남았다가 스르르 메워진다 (모두의 발자국을 한 묶음으로 돌려쓴다). 달리면 모래가 폴폴 인다
const PAVED = [{ ...STATUE_PLAZA, r: STATUE_PLAZA.r - 2 }, { x: PYRAMID_DOOR.x, z: PYRAMID_DOOR.z, r: 7 }];
const onSand = (x, z) => oasisAt(x, z) > 3.5 && !PAVED.some((o) => Math.hypot(x - o.x, z - o.z) < o.r) && !(Math.abs(x - TEMPLE.x) < TEMPLE.hx + 1 && Math.abs(z - TEMPLE.z) < TEMPLE.hz + 1);
function buildSteps(group, count, puffs) {
  const geo = merge([new THREE.CircleGeometry(0.1, 9).scale(1, 1.25, 1).translate(0, 0.06, 0), new THREE.CircleGeometry(0.075, 8).translate(0, -0.12, 0)].map((g) => paint(g.rotateX(-Math.PI / 2), 0xffffff)));
  const mesh = new THREE.InstancedMesh(geo, basic(0x8a5a34, { transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), count);
  mesh.frustumCulled = false; mesh.renderOrder = 1;
  group.add(mesh);
  const LIFE = 9, prints = Array.from({ length: count }, () => ({ x: 0, z: 0, a: 0, at: -99 })), walk = new WeakMap();
  let head = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const step = (c, t, me) => {
    if (!c?.root?.parent || Math.abs(c.x - me.x) > 24 || Math.abs(c.z - me.z) > 24) return;
    let w = walk.get(c);
    if (!w) walk.set(c, w = { x: c.x, z: c.z, side: 1, at: t });
    const dx = c.x - w.x, dz = c.z - w.z, d = Math.hypot(dx, dz);
    if (d < 0.55) return;
    const fast = d / Math.max(0.01, t - w.at) > 5.2, air = (c.villager?.root.position.y ?? 0) > 0.12;
    w.x = c.x; w.z = c.z; w.at = t;
    if (d > 3 || air || !onSand(c.x, c.z)) return; // 순간이동 · 공중 · 돌바닥
    w.side = -w.side;
    const a = Math.atan2(dx, dz);
    Object.assign(prints[head], { x: c.x + Math.cos(a) * 0.12 * w.side, z: c.z - Math.sin(a) * 0.12 * w.side, a, at: t });
    head = (head + 1) % count;
    if (fast && puffs && w.side > 0) FX.burst('dust', 2, c.x, c.groundY + 0.05, c.z, { floor: c.groundY, power: 0.5, dir: [-Math.sin(a), -Math.cos(a)], spread: 0.8 });
  };
  return (t, me, others) => {
    step(me, t, me);
    if (others) for (const o of others.values()) step(o.char, t, me);
    for (const [i, o] of prints.entries()) {
      const k = Math.min(1, Math.max(0, (LIFE - (t - o.at)) / 2.5)); // 마지막 2.5초에 줄어든다
      mesh.setMatrixAt(i, m.compose(p.set(k ? o.x : me.x, 0.03, k ? o.z : me.z), q.setFromAxisAngle(Y, o.a + Math.PI), s.setScalar(k)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// ── 오아시스에 사는 것 ── 물비늘 · 나비 (물고기 그림자는 낚을 수 있는 것이라 village.js buildFishShadows, 야자수는 벨 수 있는 것이라 buildTrees). 가까운 오아시스 하나에서만 움직인다
function rimParts(o) { // 물가를 두른 둥근 돌 (군데군데 끊어 물에 다가설 자리를 둔다)
  const parts = [];
  for (let i = 0; i < 40; i++) {
    const a = i * 0.157; if (Math.sin(a * 3 + o.x) > 0.55) continue;
    const d = o.water + 0.15 + Math.sin(i * 2.3) * 0.22, r = 0.3 + ((i * 0.37) % 1) * 0.26;
    parts.push(paint(pebble(r).scale(1.2, 0.72, 1).rotateY(i).translate(o.x + Math.cos(a) * d, r * 0.25, o.z + Math.sin(a) * d), [0xd8c9a6, 0xbfae8a, 0xe9dcbc][i % 3]));
  }
  return parts;
}
function buildOasisLife(group, low) {
  const inst = (geo, mat, n, order = 0) => { const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.renderOrder = order; group.add(mesh); return mesh; };
  const white = (g) => paint(g, 0xffffff), GLINT = low ? 8 : 16, FLY = low ? 3 : 6;
  const glint = inst(merge([0, 1].map((k) => white(new THREE.CircleGeometry(0.2, 4).scale(1, 0.2, 1).rotateX(-Math.PI / 2).rotateY((k * Math.PI) / 2)))), basic(0xffffff, { transparent: true, opacity: 0.85, depthWrite: false }), GLINT, 2);
  const wing = merge([paint(new THREE.CircleGeometry(0.13, 8).scale(1, 0.85, 1).rotateX(-Math.PI / 2).translate(0.13, 0, -0.05), 0xffffff), paint(new THREE.CircleGeometry(0.09, 8).rotateX(-Math.PI / 2).translate(0.1, 0, 0.1), 0xffe3b0)]);
  const fly = inst(wing, toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), FLY * 2);
  fly.userData.noShadow = true;
  const FC = [0xff9ec0, 0xffc65c, 0x9fd0ff].map(C);
  for (let i = 0; i < FLY * 2; i++) fly.setColorAt(i, FC[(i >> 1) % 3]);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3();
  const set = (mesh, i, x, y, z, ry, rz, k) => mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromEuler(e.set(0, ry, rz)), s.setScalar(k)));
  return (t, me, night) => {
    const o = OASES.find((v) => Math.hypot(v.x - me.x, v.z - me.z) < v.r + 24);
    glint.visible = fly.visible = !!o;
    if (!o) return;
    for (let i = 0; i < GLINT; i++) {
      const c = t * 0.45 + i * 0.618, n = Math.floor(c), f = c - n, a = (n * 2.4 + i * 1.7) % 6.283, r = o.water * 0.88 * Math.sqrt((n * 0.37 + i * 0.29) % 1);
      set(glint, i, o.x + Math.cos(a) * r, 0.07, o.z + Math.sin(a) * r, 0.4, 0, Math.max(0, Math.sin(f * Math.PI * 2.2)) * (f < 0.46 ? 1.1 : 0));
    }
    for (let i = 0; i < FLY; i++) { // 밤에는 쉰다
      const a = t * 0.22 + i * 2.1, r = o.water + 3.2 + Math.sin(t * 0.5 + i * 2) * 1.8, x = o.x + Math.cos(a) * r + Math.sin(t * 1.7 + i) * 0.4, z = o.z + Math.sin(a) * r, y = 0.95 + Math.sin(t * 2.1 + i * 1.3) * 0.35, f = 0.25 + Math.abs(Math.sin(t * 11 + i)) * 1.05, k = night > 0.6 ? 0 : 1.25;
      set(fly, i * 2, x, y, z, -a + Math.PI, f, k); set(fly, i * 2 + 1, x, y, z, -a + Math.PI, Math.PI - f, k);
    }
    glint.instanceMatrix.needsUpdate = fly.instanceMatrix.needsUpdate = true;
  };
}

// 넓어서 조금씩 만든다: 끝낸 만큼(0~1)을 내놓고, 마지막에 맵을 돌려준다 (main.js landReady)
export function* buildDesert(scene, { low = false } = {}) {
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
  const { rocks, border, pillars, walls, cacti, shrubs, reeds, flags, bits, finds } = DESERT_MAP;
  // 골짜기 밖의 바위는 모래빛으로 물들인다 (붉은 줄무늬에 푸른 쪽을 올려 곱함)
  const rockMat = stoneToonMany;
  const rockTint = (o) => (desertZone(o.x, o.z) === 1 ? col.setRGB(1, 1, 1) : col.setRGB(1.15, 1.75, 2.3)).multiplyScalar(0.94 + (o.rot % 1) * 0.1);
  const cliffs = [...rocks, ...border];
  for (let k = 0; k < 3; k++) { many(cliffs.filter((o) => o.look === k), rockGeometry(k * 2.1 + 1), rockMat, (o) => [o.r, o.h], { tall: 14, lo: rockGeometry(k * 2.1 + 1, { sides: 8 }), line: 0.011, // 크기를 곱해 늘리므로 선은 얇게
    tint: rockTint }); yield part(); }
  many(cliffs.filter((o) => o.look === 3), rockGeometry(4.4, { sides: 22, bands: 9, taper: 0.2 }), rockMat, (o) => [o.r, o.h], { tall: 18, lo: rockGeometry(4.4, { sides: 12, bands: 9, taper: 0.2 }), line: 0.005, tint: rockTint });
  for (const [look, near, far] of [[0, cactusGeometry(), cactusGeometry(6)], [1, barrelGeometry(), barrelGeometry(6)]]) { many(cacti.filter((o) => o.look === look), near, natureToonMany, (o) => [o.s], { tall: 3, lo: far }); yield part(); }
  yield part();
  const heights = [...new Set(pillars.map((o) => (o.h > 5 ? o.h : Math.round(o.h * 2) / 2)))];
  for (const h of heights) { many(pillars.filter((o) => (o.h > 5 ? o.h : Math.round(o.h * 2) / 2) === h), pillarGeometry(h, h > 5), skinMany, () => [1], { tall: 8 }); yield part(); }
  const thinned = [];
  many(shrubs, shrubGeometry(), windToon(0xffffff, { vertexColors: true }), (o) => [o.s * 1.2], { tall: 0, thin: (mesh) => thinned.push(mesh) });
  yield part();
  // 무너진 벽: 벽마다 돌 덩이를 쌓아 끝으로 갈수록 낮게
  for (const w of walls) {
    const parts = [];
    for (let d = -w.len / 2, i = 0; d < w.len / 2 - 0.3; d += 1.15, i++) {
      const top = w.h * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + w.seed * 6)));
      for (let y = 0, r = 0; y < top; y += 0.7, r++) parts.push(hewn(1.12, 0.69, 1.02, [STONE, STONE_B, STONE_D][(i + r) % 3], i * 7 + r + w.seed, 0.1).translate(d + 0.55 + (r % 2 ? 0.12 : -0.05), y, 0));
    }
    putBuilt(group, parts.map((g) => g.rotateY(w.rot).translate(w.x, 0, w.z)), 3, 0.035);
    yield part();
  }
  for (const a of ARCHES) { putOne(group, archParts(a), 18, 0.06); yield part(); }
  for (const st of STATUES) { putBuilt(group, statueParts(st), 8, 0.04); yield part(); }
  putBuilt(group, pyramidParts(PYRAMID, 10, true), 40, 0.06);
  for (const o of SMALL_PYRAMIDS) { putBuilt(group, pyramidParts(o, 6, false), 14, 0.05); yield part(); }
  for (const o of OBELISKS) { putBuilt(group, obeliskParts(o), 11, 0.035); yield part(); }
  for (const o of BALANCED) { putOne(group, balancedParts(o), 9, 0.05); yield part(); }
  for (const o of OASES) { group.add(cullMesh(new THREE.Mesh(mergeGeometries(lilyParts(o)), natureToon), 1)); // 잎맥은 재질이 그린다 (nature.js)
    putOne(group, rimParts(o), 1, 0.02); yield part(); }
  for (const [kind, make] of Object.entries(FIND_GEO)) { many(finds.filter((o) => o.kind === kind), merge(make()), vertexColorToonMany, () => [1.15], { tall: 3, line: 0.025 }); yield part(); }
  yield part();
  const [ship, hull] = shipParts();
  putBuilt(group, ship, 11, 0.04);
  putBuilt(group, hull, 11, 0);
  yield part();
  putOne(group, bonesParts(), 9, 0.04);
  yield part();
  putBuilt(group, campParts(), 6, 0.03);
  putBuilt(group, altarParts(), 6, 0.035);
  yield part();
  many(reeds, reedGeometry(), swayToon(0xffffff, { vertexColors: true }), (o) => [o.s], { tall: 2, thin: () => {} });
  many(flags, flagGeometry(), swayToon(0xffffff, { vertexColors: true }), () => [1], { tall: 4, thin: () => {} });
  yield part();
  const RED = C(0xf3b591), PLAIN = C(0xffffff);
  const bitMat = toon(0xffffff, { vertexColors: true }), bitWind = windToon(0xffffff, { vertexColors: true }), bitGrass = bladed(windToon(0xffffff, { vertexColors: true }));
  const kinds = Object.entries(BIT_GEO).flatMap(([kind, make]) => (kind === 'bloom' ? BLOOMS.map((c, i) => [kind, () => make(c), i]) : [[kind, make, -1]]));
  for (const [kind, make, k] of kinds) {
    const list = bits.filter((o) => o.kind === kind && (k < 0 || Math.floor(o.rot * 10) % BLOOMS.length === k)), hard = kind === 'pear' || kind === 'drum' || kind === 'cairn', soft = kind === 'tuft' || kind === 'bloom';
    const geo = make();
    many(list, geo, kind === 'tuft' ? bitGrass : soft ? bitWind : geo.userData.skinned ? skinMany : geo.userData.stone ? stoneToonMany : geo.attributes.look ? natureToonMany : bitMat, (o) => [o.s * (kind === 'tuft' ? 1.45 : kind === 'bloom' ? 1.25 : 1)], {
      tall: 1.5, lo: kind === 'tuft' ? make(true) : undefined, line: 0.02, thin: hard ? undefined : (mesh) => { if (soft || kind === 'stones') thinned.push(mesh); }, // 가벼운 모드에서는 풀·꽃·잔돌을 반으로
      tint: kind === 'stones' || kind === 'cairn' ? (o) => (desertZone(o.x, o.z) === 1 ? RED : PLAIN) : undefined,
    });
    yield part();
  }
  for (const b of BRAZIERS) { putBuilt(group, brazierParts(b), 3, 0.02); yield part(); }
  // 불꽃: 모닥불(연기도)과 돌그릇. 멀면 끄고, 밤에는 둘레를 밝힌다 (GLOWS → decor.js 가 가까운 등을 골라 셰이더에 넘긴다)
  const fires = [{ x: CAMP.x, z: CAMP.z, y: 0.25, s: 1.5, r: 9, smoke: true }, ...BRAZIERS.map((b) => ({ ...b, y: 1.34, s: 0.95, r: 7 }))].map((f) => {
    const fx = makeFx([{ type: 'fire', x: f.x, y: f.y, z: f.z, s: f.s }, ...(f.smoke && !low ? [{ type: 'smoke', x: f.x, y: 1.6, z: f.z, s: 0.8 }] : [])]);
    fx.visible = false;
    group.add(fx);
    return { ...f, fx, glow: { p: new THREE.Vector3(f.x, f.y + 0.6, f.z), r: f.r, tint: [1, 0.68, 0.32], k: 0, at: 0 } };
  });
  const lights = (me, night) => {
    const now = performance.now();
    for (const f of fires) {
      const near = Math.hypot(f.x - me.x, f.z - me.z) < 42;
      f.fx.visible = near;
      f.glow.k = near ? night * (0.85 + 0.08 * Math.sin(now * 0.011 + f.x)) : 0;
      if (f.glow.k > 0.02) { f.glow.at = now; GLOWS.add(f.glow); }
    }
  };
  yield part();
  const tumble = buildTumble(group, low ? 3 : 7), lizards = buildLizards(group, low ? 3 : 6), wisps = buildWisps(group, low ? 5 : 12), steps = buildSteps(group, low ? 40 : 110, !low), oasisLife = buildOasisLife(group, low);
  let last = 0;

  const portal = buildPortal(GATE);
  group.add(portal.group, portal.label);
  yield part();
  const stops = buildStops(group); // 오아시스 이정표 · 낙타
  scene.add(group);
  gatherCells(scene, group); // 칸마다 따로 그리지 않고 종류마다 한 번에
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  const setLow = () => { for (const mesh of thinned) mesh.count = Math.ceil(mesh.count / 2); thinned.length = 0; };
  if (low) setLow();
  return {
    group,
    labels: [portal.label, ...stops.labels],
    update(t, me, night = 0, others) {
      if (!group.visible) return;
      portal.update(t);
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t;
      if (me) { stops.update(dt, me); tumble(t, me); lizards(t, dt, me); wisps(t, dt, me); lights(me, night); steps(t, me, others); oasisLife(t, me, night); }
    },
    setLow,
  };
}
