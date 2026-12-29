// 학생이 가방에서 땅에 버린 물건 모양 (village.js groundItem 이 부른다): 물건마다 다르게 보이게
// 물고기·곤충은 박물관 전시 모형, 가구·집 부품은 집 안 모형(home.js), 잡은 몬스터는 진짜 몸에 그물을 씌운 것을 작게 줄여 쓴다. 물약·판자·돌블록·접은 그물은 여기서 빚는다
// (꽃·꽃씨·버섯·캐낸 모종은 꽃 모형이 있는 village.js 에 있다)
import * as THREE from 'three';
import { FISH_BY_ID, BUG_BY_ID } from '../../shared/world.js';
import { houseItem } from '../../shared/house.js';
import { POTION_BY_ID } from '../../shared/shop.js';
import { petOf } from '../../shared/ages.js';
import { paint, toon, vertexColorToon, addOutline } from './materials.js';
import { mergeParts, weld } from './weld.js';
import { anisoAt } from './villager/textures.js';
import { flatFish, flatBug } from './museum-models.js';
import { houseItemParts } from './home.js';
import { netGeometry } from './net-throw.js';
import { monsterStill } from './monsters/plaza-monsters.js';

const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const cyl = (r2, r, h, x, y, z, c, seg = 14) => paint(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z), c);
const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1) => paint(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z), c);
// 둥근 병 옆모습 (반지름·높이 점들)을 한 바퀴 돌린 모양
const lathe = (pts, c) => paint(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 18), c);
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

// ── 물약: 체력 = 둥근 병 · 마나 = 길쭉한 병 · 둘 다 = 세모 병. 셀수록 크고, 재료가 이름에 든 물약은 그 재료를 마개에 얹는다 ──
const GLASS = 0xe6f4f6, CORK = 0xb98a58;
const FLASK = { // [물약이 찬 아래쪽, 빈 유리 위쪽, 병 입구 높이]
  round: [[[0, 0], [0.07, 0], [0.12, 0.04], [0.135, 0.1], [0.12, 0.16]], [[0.12, 0.16], [0.085, 0.2], [0.04, 0.225], [0.04, 0.29], [0.055, 0.3], [0.055, 0.315], [0, 0.315]], 0.315],
  tall: [[[0, 0], [0.075, 0], [0.085, 0.015], [0.085, 0.2]], [[0.085, 0.2], [0.085, 0.24], [0.04, 0.28], [0.04, 0.33], [0.055, 0.34], [0.055, 0.355], [0, 0.355]], 0.355],
  cone: [[[0, 0], [0.13, 0], [0.145, 0.02], [0.085, 0.16]], [[0.085, 0.16], [0.042, 0.25], [0.042, 0.31], [0.057, 0.32], [0.057, 0.335], [0, 0.335]], 0.335],
};
const acorn = (y, nut, cap) => [ball(0.045, 0, y + 0.04, 0, nut, 1, 1.2, 1), ball(0.05, 0, y + 0.075, 0, cap, 1, 0.55, 1), cyl(0.007, 0.009, 0.03, 0, y + 0.11, 0, cap, 5)];
const mushroom = (y, cap) => [cyl(0.018, 0.022, 0.05, 0, y + 0.025, 0, 0xf4ead6, 8), ball(0.055, 0, y + 0.05, 0, cap, 1, 0.65, 1)];
const POTION_TOP = {
  potHp3: (y) => acorn(y, 0xc8843a, 0x6a4024),
  potMp3: (y) => mushroom(y, 0x7a4a2c),
  potAll2: (y) => [[0, 0], [0.04, 0.02], [-0.035, 0.03], [0.005, -0.04]].map(([x, z]) => ball(0.04, x, y + 0.012, z, 0x7fae45, 1, 0.7, 1)), // 이끼
  potFull: (y) => mushroom(y, 0x5fd8e8), // 빛버섯
  potGold: (y) => acorn(y, 0xffd35a, 0xd89a20),
};
function potionParts(r) {
  const kind = r.hp && r.mp ? 'cone' : r.mp ? 'tall' : 'round';
  const [low, high, top] = FLASK[kind];
  const out = [lathe(low, r.color), lathe(high, mix(GLASS, r.color, 0.18)), cyl(0.034, 0.03, 0.05, 0, top + 0.015, 0, CORK, 10)];
  if (r.id === 'potGold') out.push(paint(new THREE.TorusGeometry(0.045, 0.012, 6, 16).rotateX(Math.PI / 2).translate(0, 0.27, 0), 0xffd35a)); // 금테
  out.push(...(POTION_TOP[r.id]?.(top + 0.04) ?? []));
  const k = 0.95 + r.lv * 0.045;
  return out.map((g) => g.scale(k, k, k));
}
// 판자: 어긋나게 포갠 널빤지 셋 · 돌블록: 다듬은 네모 돌 셋을 쌓은 것
const CRAFT_PARTS = {
  plank: () => [[0, 0.02, 0, 0.12, 0xd9a86c], [0.02, 0.02, 0.13, -0.05, 0xcf9a5c], [0, 0.06, 0.06, -0.28, 0xe2b67e]].flatMap(([x, y, z, a, c]) => [
    box(0.5, 0.038, 0.11, 0, 0, 0, c), box(0.4, 0.003, 0.008, 0.02, 0.02, 0.02, mix(c, 0x6a4326, 0.45)), box(0.3, 0.003, 0.008, -0.05, 0.02, -0.025, mix(c, 0x6a4326, 0.45)),
  ].map((g) => g.rotateY(a).translate(x, y, z))),
  stoneblock: () => [[-0.13, 0.07, 0, 0.05, 0xb8b2a6], [0.13, 0.07, 0.01, -0.08, 0xaaa498], [0, 0.21, 0, 0.2, 0xc4beb2]].flatMap(([x, y, z, a, c]) => [
    box(0.24, 0.12, 0.17, 0, 0, 0, c), box(0.21, 0.14, 0.14, 0, 0, 0, mix(c, 0xffffff, 0.18)), // 모서리를 다듬은 돌
  ].map((g) => g.rotateY(a).translate(x, y, z))),
};

// 긴 쪽 길이를 len(m)으로 맞춘다
function fit(g, len) {
  g.computeBoundingBox();
  const s = g.boundingBox.getSize(new THREE.Vector3());
  const k = len(Math.max(s.x, s.y, s.z));
  return g.scale(k, k, k);
}
// 버린 물건 id → 도형 하나 (위치·법선·색). 여기서 그리지 않는 것이면 null
export function tossedGeometry(id) {
  if (FISH_BY_ID[id]) return flatFish(FISH_BY_ID[id]);
  if (BUG_BY_ID[id]) return flatBug(BUG_BY_ID[id]);
  if (POTION_BY_ID[id]) return mergeParts(potionParts(POTION_BY_ID[id]));
  if (CRAFT_PARTS[id]) return mergeParts(CRAFT_PARTS[id]());
  if (id === 'woodnet') return netGeometry().scale(0.24, 0.1, 0.24); // 접어서 납작한 그물
  if (houseItem(id)) return fit(mergeParts(houseItemParts(id)), (m) => Math.min(0.75, 0.36 + m * 0.14) / m); // 큰 가구일수록 조금 크게
  return null;
}

// 땅에 놓인 작은 물건치고 너무 촘촘한 모양(활짝 핀 모종·봉제 인형·몬스터)은 삼각형을 max 개쯤으로 줄인다: 가까운 꼭짓점을 칸으로 묶어 한 자리로 모은다.
// 같은 자리 꼭짓점은 색·면 방향이 달라도 늘 함께 옮겨 틈이 안 벌어진다 (캐릭터용 lodGeometry 는 따로 묶어서, 색이 갈리는 곳마다 까만 금이 보였다).
// 칸 크기는 이어진 덩어리마다 그 넓이에 맞춘다: 큰 몸은 많이 줄고 작은 조각은 덜 준다. 줄기·가시처럼 원래 간단한 덩어리(삼각형 FEW 개까지)는 그대로 둔다 (줄이면 납작해져 꽃만 떠 보였다)
const FEW = 40;
export function slim(g, max) {
  const tris = (g.index?.count ?? g.attributes.position.count) / 3;
  if (tris <= max) return g;
  const w = weld(g), idx = w.index.array, P = w.attributes.position.array, n = w.attributes.position.count;
  // 같은 자리 꼭짓점 → 자리 번호 (spot)
  w.computeBoundingBox();
  const { min, max: top } = w.boundingBox, q = min.distanceTo(top) / 1e4, at = new Map(), spot = new Int32Array(n), first = [];
  const key = (i, c) => (Math.round((P[i * 3] - min.x) / c) * 16384 + Math.round((P[i * 3 + 1] - min.y) / c)) * 16384 + Math.round((P[i * 3 + 2] - min.z) / c);
  for (let i = 0; i < n; i++) {
    const k = key(i, q);
    if (!at.has(k)) { at.set(k, first.length); first.push(i); }
    spot[i] = at.get(k);
  }
  // 이어진 덩어리와 그 넓이
  const root = Int32Array.from(first, (_, i) => i);
  const find = (a) => { while (root[a] !== a) a = root[a] = root[root[a]]; return a; };
  for (let t = 0; t < idx.length; t += 3) { root[find(spot[idx[t]])] = find(spot[idx[t + 1]]); root[find(spot[idx[t + 1]])] = find(spot[idx[t + 2]]); }
  const area = new Float64Array(first.length), count = new Int32Array(first.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    a.fromArray(P, idx[t] * 3); b.fromArray(P, idx[t + 1] * 3).sub(a); c.fromArray(P, idx[t + 2] * 3).sub(a);
    const s = find(spot[idx[t]]);
    area[s] += b.cross(c).length() / 2;
    count[s]++;
  }
  const few = count.reduce((sum, n) => sum + (n <= FEW ? n : 0), 0) < max / 2 ? FEW : 0; // 간단한 덩어리만으로도 많으면(고슴도치 가시) 함께 줄인다
  const to = new Int32Array(first.length);
  const group = (k) => { // 칸 크기 = k × √넓이. 남는 삼각형 수를 돌려준다
    const cells = new Map();
    for (let s = 0; s < first.length; s++) {
      const r = find(s), id = (r % 2048) * 2 ** 42 + key(first[s], count[r] <= few ? q : Math.max(q, k * Math.sqrt(area[r]))); // 칸 번호는 2^42 보다 작다. 글자로 이으면 몇 배 느리다
      if (!cells.has(id)) cells.set(id, s);
      to[s] = cells.get(id);
    }
    let left = 0;
    for (let t = 0; t < idx.length; t += 3) { const x = to[spot[idx[t]]], y = to[spot[idx[t + 1]]], z = to[spot[idx[t + 2]]]; if (x !== y && y !== z && x !== z) left++; }
    return left;
  };
  let lo = 0.005, hi = 0.3;
  for (let k = 0; k < 7; k++) { const mid = Math.sqrt(lo * hi); if (group(mid) > max) lo = mid; else hi = mid; }
  group(hi);
  const out = [];
  for (let t = 0; t < idx.length; t += 3) { const x = to[spot[idx[t]]], y = to[spot[idx[t + 1]]], z = to[spot[idx[t + 2]]]; if (x !== y && y !== z && x !== z) out.push(idx[t], idx[t + 1], idx[t + 2]); }
  const src = P.slice();
  for (let i = 0; i < n; i++) { const f = first[to[spot[i]]] * 3; P[i * 3] = src[f]; P[i * 3 + 1] = src[f + 1]; P[i * 3 + 2] = src[f + 2]; }
  w.setIndex(out);
  w.boundingBox = null;
  return weld(w); // 안 쓰게 된 꼭짓점을 버린다
}

// 잡은 몬스터: 진짜 몸을 작게 줄여 그물을 씌운다. 종류마다 한 번만 만들어 모양·재질을 함께 쓴다 (몸+그물 한 메시 · 외곽선 · 얼굴 그림 한 메시)
const petCache = new Map();
const PET_TRIS = 4500;
function faceMaterial(sheet) {
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisoAt(4);
  return toon(0xffffff, { map, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
}
// 얼굴 재질의 셰이더를 마을에 들어올 때 미리 만들게 하는 숨은 조각 (없으면 잡은 몬스터를 처음 볼 때 만드느라 멈칫한다)
export function faceWarmer() {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 1;
  const g = new THREE.PlaneGeometry(0.01, 0.01);
  const m = new THREE.Mesh(paint(g, 0xffffff), faceMaterial(sheet));
  m.visible = false;
  return m;
}
function petModel(kind) {
  if (petCache.has(kind)) return petCache.get(kind);
  const { solid, face, sheet } = monsterStill(kind);
  solid.computeBoundingBox();
  const b = solid.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  // 그물(돔)이 몸에 꼭 맞게: 수염·발끝 같은 끄트머리(꼭짓점 5%)는 그물코 밖으로 비어져 나와도 된다 (다 덮으면 그물이 헐렁하고 뾰족해진다)
  const p = solid.attributes.position;
  const out = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) out[i] = Math.hypot(((p.getX(i) - c.x) / s.x) * 2, (p.getY(i) - b.min.y) / s.y, ((p.getZ(i) - c.z) / s.z) * 2);
  const a = Math.max(1.04, out.sort()[Math.floor(p.count * 0.95)]);
  const k = 0.5 / Math.max(s.x, s.y, s.z);
  for (const g of [solid, face]) g?.translate(-c.x, -b.min.y, -c.z).scale(k, k, k);
  const net = netGeometry().scale((s.x * k * a) / 2 + 0.015, s.y * k * a + 0.015, (s.z * k * a) / 2 + 0.015);
  const body = mergeParts([slim(solid, PET_TRIS), net]);
  const model = { body, face, mat: face && faceMaterial(sheet) };
  petCache.set(kind, model);
  return model;
}
export function tossedPet(key) {
  const pet = petOf(key);
  if (!pet) return null;
  const { body, face, mat } = petModel(pet.kind);
  const mesh = addOutline(new THREE.Mesh(lowered(body), vertexColorToon), 0.004);
  if (face) mesh.add(new THREE.Mesh(lowered(face), mat));
  return mesh;
}
// 화면 밖이면 안 그리는 판정용 둘레 공을 아래로 늘린다: 둥근 지평선은 셰이더가 내려 그려서, 그대로 두면 먼 물건이 화면 위쪽에서 먼저 사라진다 (35m 에서 약 6m 내려간다)
export function lowered(g) {
  if (!g.userData.lowered) {
    g.computeBoundingSphere();
    g.boundingSphere.center.y -= 3;
    g.boundingSphere.radius += 3.5;
    g.userData.lowered = true;
  }
  return g;
}
