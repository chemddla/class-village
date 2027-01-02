// 자잘한 자연물의 모양과 결: 통나무 · 건초더미 · 버섯 · 연잎과 연꽃 · 들꽃 · 땅 위 물의 잔물결. 확인 화면: nature.html · 점검: nature.check.js · 설계: docs/자연물_설계.md
// 껍질·나이테·짚·잎맥·버섯 주름처럼 잔 것은 삼각형으로 빚지 않고 셰이더가 그린다 (trees.js 나무껍질과 같은 생각). 그래서 예전보다 자세한데 삼각형은 더 적다
// 꼭짓점마다 look = [종류 × 10 + 0.5 + 가로, 세로] 를 적어 두면 natured(…) 재질이 그 종류의 결을 그린다. look 이 없거나 0 이면 매끈하게 둔다
import * as THREE from 'three';
import { grainOf } from './trees.js';
import { waterTex } from './water.js';

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const TAU = Math.PI * 2;
export const LOOK = { bark: 1, cut: 2, straw: 3, roll: 4, pad: 5, cap: 6, gill: 7, rib: 8, frond: 9, spine: 10 };

// ── 모양 도우미 ───────────────────────────────────────────
// 꼭짓점과 면을 모아 도형으로. v(자리, 색, 결 종류, 가로, 세로) → 번호, f(a, b, c): 시계 반대 방향이 겉
function sheet() {
  const pos = [], col = [], look = [], idx = [], c = new THREE.Color();
  return {
    v(p, color, kind = 0, u = 0, w = 0, k = 1) {
      c.set(color); pos.push(...p); col.push(c.r * k, c.g * k, c.b * k); look.push(kind ? kind * 10 + 0.5 + u : 0, w);
      return pos.length / 3 - 1;
    },
    f: (...t) => idx.push(...t),
    done() {
      const g = new THREE.BufferGeometry();
      for (const [name, a, n] of [['position', pos, 3], ['color', col, 3], ['look', look, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    },
  };
}
// 여러 고리를 잇는 겉면. rings[k][i] 는 꼭짓점 번호 (i 는 0 ~ seg, 처음과 끝이 같은 자리라 결이 이어진다)
const skin = (s, rings) => { for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i + 1 < rings[k].length; i++) { const [a, b, c, d] = [rings[k][i], rings[k][i + 1], rings[k + 1][i + 1], rings[k + 1][i]]; s.f(a, b, c, a, c, d); } };
// 처음과 끝 꼭짓점이 같은 자리인 고리는 이음매에서 빛이 꺾이지 않게 방향을 합친다
function seamless(g) {
  const p = g.attributes.position, n = g.attributes.normal, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)},${Math.floor(g.attributes.look.getX(i) / 10)}`;
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key).push(i);
  }
  for (const list of seen.values()) {
    if (list.length < 2) continue;
    const v = new THREE.Vector3(); for (const i of list) v.add(new THREE.Vector3().fromBufferAttribute(n, i));
    if (v.lengthSq() < 1e-6) continue;
    v.normalize(); for (const i of list) n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
// 얇은 꽃잎·물 위의 잎은 저마다 어두워지지 않게 모두 하늘을 보는 빛으로 (k: 원래 방향을 남기는 정도)
function lift(g, k) {
  const n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) { v.set(n.getX(i) * k, 1, n.getZ(i) * k).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
// 결이 없는 조각(상자·공 …)을 결 있는 조각과 합칠 수 있게
export function plain(g) { g.deleteAttribute('uv'); g.setAttribute('look', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }

// ── 통나무 ───────────────────────────────────────────────
// 옆으로 누운 줄기 (가운데 x 0, 길이 2.2): 뿌리 쪽이 굵고 살짝 울퉁불퉁하다 + 부러진 곁가지 그루터기 + 옆구리에 돋은 버섯 두 장. 이끼는 재질이 하늘을 보는 쪽에 그린다
export function logGeometry() {
  const s = sheet(), N = 10, BARK = 0x9a6c48, WOOD = 0xe6c390, ends = [];
  const wob = (a, k) => 1 + 0.045 * Math.sin(a * 2 + k * 1.9) + 0.035 * Math.sin(a * 3 - k * 2.7);
  const rings = [[-1.1, 0.315], [-0.95, 0.292], [0.15, 0.272], [1.1, 0.262]].map(([x, r], k) => Array.from({ length: N + 1 }, (_, i) => {
    const a = (i / N) * TAU, q = r * wob(a, k);
    return s.v([x, 0.27 + Math.sin(a) * q, Math.cos(a) * q * 1.03], BARK, LOOK.bark, (i / N) * 2, x * 0.75 + 3, 0.84 + 0.2 * smoothstep(Math.sin(a), -1, 0.6));
  }));
  skin(s, [...rings].reverse());
  for (const [ring, x, k] of [[0, -1.1, -1], [3, 1.1, 1]]) { // 자른 면
    const r0 = [0.315, 0, 0, 0.262][ring], mid = s.v([x + k * 0.012, 0.27, 0], WOOD, LOOK.cut, 0.5, 0.5);
    const rim = Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * TAU, q = r0 * wob(a, ring); return s.v([x, 0.27 + Math.sin(a) * q, Math.cos(a) * q * 1.03], WOOD, LOOK.cut, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5); });
    for (let i = 0; i < N; i++) k > 0 ? s.f(mid, rim[i + 1], rim[i]) : s.f(mid, rim[i], rim[i + 1]);
    ends.push(mid);
  }
  { // 부러진 곁가지
    const M = 5, D = new THREE.Vector3(0.5, 0.72, 0.48).normalize(), U = new THREE.Vector3(1, 0, 0).cross(D).normalize(), V = D.clone().cross(U), at = (t, r, a) => new THREE.Vector3(0.38, 0.4, 0.13).addScaledVector(D, t).addScaledVector(U, Math.cos(a) * r).addScaledVector(V, Math.sin(a) * r).toArray();
    const R = [[0, 0.105], [0.27, 0.062]].map(([t, r]) => Array.from({ length: M + 1 }, (_, i) => s.v(at(t, r, (i / M) * TAU), BARK, LOOK.bark, 4 + i / M * 0.6, t, 0.95)));
    skin(s, R);
    const mid = s.v(at(0.27, 0, 0), WOOD, LOOK.cut, 0.5, 0.5), rim = Array.from({ length: M + 1 }, (_, i) => { const a = (i / M) * TAU; return s.v(at(0.27, 0.062, a), WOOD, LOOK.cut, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5); });
    for (let i = 0; i < M; i++) s.f(mid, rim[i], rim[i + 1]);
  }
  for (const [x, y, r] of [[-0.55, 0.3, 0.13], [-0.72, 0.2, 0.09]]) { // 옆구리에 돋은 반달 버섯
    const z = 0.26, top = s.v([x, y + r * 0.3, z - 0.03], 0xd9b98c, LOOK.cap, 0.5, 0.5), under = s.v([x, y - r * 0.2, z - 0.03], 0xf3e6cf, LOOK.gill, 0, 0);
    const rim = Array.from({ length: 5 }, (_, i) => { const a = (i / 4) * Math.PI, p = [x + Math.cos(a) * r, y, z - 0.03 + Math.sin(a) * r]; return [s.v(p, 0xc98d55, LOOK.cap, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5), s.v(p, 0xe8d6ba, LOOK.gill, i / 8, 1)]; });
    for (let i = 0; i < 4; i++) { s.f(top, rim[i + 1][0], rim[i][0]); s.f(under, rim[i][1], rim[i + 1][1]); }
  }
  return seamless(s.done());
}

// ── 건초더미 ─────────────────────────────────────────────
// 둥글게 만 건초 (굴림대 축이 x): 제 무게로 밑이 눌리고 모서리가 둥글다. 짚 가닥·노끈·말린 결은 재질이 그린다
export function hayGeometry() {
  const s = sheet(), N = 16, R = 0.6, HAY = 0xe2c06a;
  const at = (a, r) => { const y = 0.6 + Math.sin(a) * r, z = Math.cos(a) * r; return y < 0.06 ? [Math.max(-0.02, 0.06 - (0.06 - y) * 0.3), z * 1.12] : [y, z * (1 + 0.05 * (1 - y / 1.2))]; };
  const rings = [[-0.48, 0.53], [-0.4, R], [0.4, R], [0.48, 0.53]].map(([x, r]) => Array.from({ length: N + 1 }, (_, i) => {
    const a = (i / N) * TAU, [y, z] = at(a, r * (1 + 0.02 * Math.sin(a * 3 + 1)));
    return s.v([x, y, z], HAY, LOOK.straw, x + 0.6, (i / N) * 4, 0.72 + 0.34 * smoothstep(Math.sin(a), -0.9, 0.7));
  }));
  skin(s, [...rings].reverse());
  for (const k of [-1, 1]) {
    const mid = s.v([k * 0.455, 0.6, 0], 0xc9a252, LOOK.roll, 0.5, 0.5), ring = (x, r, u, c, m) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * TAU, [y, z] = at(a, r * (1 + 0.02 * Math.sin(a * 3 + 1))); return s.v([k * x, y, z], c, LOOK.roll, 0.5 + Math.cos(a) * u, 0.5 + Math.sin(a) * u, m); });
    const rim = ring(0.48, 0.53, 0.5, 0xd8b45e, 1);
    for (let i = 0; i < N; i++) k > 0 ? s.f(mid, rim[i + 1], rim[i]) : s.f(mid, rim[i], rim[i + 1]);
  }
  return seamless(s.done());
}

// ── 버섯 ─────────────────────────────────────────────────
// 버섯 하나: 밑이 통통한 줄기 + 가장자리가 말려 내려온 갓 + 갓 밑 주름. fine: 2 가까이 · 1 작은 것 · 0 멀리
// flat: 갓 높이(반지름 비율) · lean: 기운 쪽과 정도 · tint 들은 갓 꼭대기·가장자리 색
function shroom(s, { x = 0, z = 0, y = 0, h, r, cap, rim = cap, stem = 0xf3ead8, flat = 0.62, lean = [0, 0], fine = 1, thick = 0.3, dip = 0 }) {
  const N = [5, 6, 8][fine], M = [3, 4, 5][fine], [lx, lz] = lean, top = [x + lx * h, z + lz * h];
  const tilt = (px, py, pz) => [top[0] + px + lx * py * 0.5, y + h + py - (px * lx + pz * lz) * 0.9, top[1] + pz + lz * py * 0.5];
  const R = [[0, thick * 1.35, 0.78], [1, thick * 0.85, 1]].map(([t, w, k]) => Array.from({ length: M + 1 }, (_, i) => { const a = (i / M) * TAU; return s.v([x + lx * h * t + Math.cos(a) * r * w, y + h * t, z + lz * h * t - Math.sin(a) * r * w], stem, 0, 0, 0, k); }));
  skin(s, R);
  const ring = (q, py, c, kind, u) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * TAU; return s.v(tilt(Math.cos(a) * r * q, r * py, -Math.sin(a) * r * q), c, kind, ...(kind === LOOK.gill ? [i / N * 2, u] : [0.5 + Math.cos(a) * u, 0.5 + Math.sin(a) * u])); });
  const edge = ring(1, 0, rim, LOOK.cap, 0.5), peak = s.v(tilt(0, r * (flat - dip), 0), cap, LOOK.cap, 0.5, 0.5);
  let last = edge;
  if (fine) { last = ring(0.72, flat * 0.68, cap, LOOK.cap, 0.36); skin(s, [edge, last]); }
  for (let i = 0; i < N; i++) s.f(last[i], last[i + 1], peak);
  if (fine) { // 갓 밑 주름: 줄기 쪽으로 오목하다
    const lip = ring(0.98, -0.02, 0xe9dcc2, LOOK.gill, 1), hub = s.v(tilt(0, r * 0.14, 0), 0xa8977a, LOOK.gill, 0.5, 0);
    for (let i = 0; i < N; i++) s.f(lip[i + 1], lip[i], hub);
  }
}
// 버섯 무리 (장식): 큰 것 둘 · 작은 것 셋이 서로 기대어 벌어진다. 빨간 갓의 흰 점은 재질이 그린다. far: 1 멀리 · 2 아주 멀리
const CLUSTER = [
  { x: 0, z: 0, h: 0.2, r: 0.145, cap: 0xdd4632, rim: 0xc93a2a, lean: [0.05, 0.1] }, { x: 0.2, z: 0.1, h: 0.14, r: 0.11, cap: 0xe2513a, rim: 0xcf4430, lean: [0.28, 0.12] },
  { x: -0.15, z: 0.14, h: 0.1, r: 0.075, cap: 0xe05a40, lean: [-0.3, 0.2], flat: 0.9 }, { x: -0.38, z: -0.22, h: 0.11, r: 0.1, cap: 0xb07a4a, rim: 0x8f5f38, lean: [-0.1, -0.1], flat: 0.5 }, { x: 0.1, z: -0.2, h: 0.07, r: 0.055, cap: 0xe2513a, lean: [0.1, -0.3], flat: 1 },
];
export function mushroomCluster(far = 0) {
  const s = sheet();
  CLUSTER.slice(0, far > 1 ? 4 : 5).forEach((m, k) => shroom(s, { flat: 0.66, ...m, fine: far ? 0 : k < 2 ? 2 : 1 }));
  return seamless(s.done());
}
// 따는 버섯 하나 (shared/world.js MUSHROOMS): 느타리는 조개처럼 포개지고, 표고는 두툼하고 넓적하고, 빛버섯은 종 모양이고, 싸리버섯은 산호처럼 가지가 갈라진다
export function pickMushroom(id, color) {
  const s = sheet(), C = new THREE.Color(color), mix = (c, k) => C.clone().lerp(new THREE.Color(c), k);
  if (id === 'mush_coral') {
    // 통통한 밑동에서 끝이 둥근 가지가 소복이 돋는다 (가지 하나 25삼각형)
    const finger = (a, out, h, r) => {
      const at = (t) => [Math.cos(a) * out * (0.3 + 0.7 * t), 0.03 + h * t, Math.sin(a) * out * (0.3 + 0.7 * t)];
      const q = [[0, 0.85, 0.78], [0.6, 1.05, 0.96], [0.95, 0.74, 1.04]].map(([t, w, k]) => { const p = at(t); return Array.from({ length: 6 }, (_, i) => { const b = (i / 5) * TAU + a; return s.v([p[0] + Math.cos(b) * r * w, p[1], p[2] - Math.sin(b) * r * w], mix(0xfff2c8, t * 0.45), 0, 0, 0, k); }); });
      skin(s, q);
      const p = at(1), tip = s.v([p[0], p[1] + r * 0.22, p[2]], mix(0xfff2c8, 0.55), 0, 0, 0, 1.07);
      for (let i = 0; i < 5; i++) s.f(q[2][i], q[2][i + 1], tip);
    };
    skin(s, [[0, 0.05, 0.7], [0.055, 0.075, 0.82]].map(([y, r, k]) => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * TAU; return s.v([Math.cos(a) * r, y, -Math.sin(a) * r], mix(0xfff6e0, 0.5), 0, 0, 0, k); })));
    finger(0.4, 0.008, 0.125, 0.036);
    for (let k = 0; k < 5; k++) finger(k * 1.257 + 0.2, 0.075 + (k % 2) * 0.012, [0.1, 0.07, 0.11, 0.08, 0.095][k], 0.036 - (k % 2) * 0.004);
  } else if (id === 'mush_oyster') {
    for (const [a, h, r] of [[0.3, 0.13, 0.1], [2.1, 0.09, 0.085], [3.9, 0.16, 0.075], [5.2, 0.07, 0.065]]) shroom(s, { x: Math.cos(a) * 0.015, z: Math.sin(a) * 0.015, h, r, cap: mix(0x8d8272, 0.35), rim: mix(0xffffff, 0.3), lean: [Math.cos(a) * 0.42, Math.sin(a) * 0.42], flat: 0.3, dip: 0.14, thick: 0.2, fine: 2 });
  } else if (id === 'mush_glow') {
    for (const [x, z, h, r, l] of [[0, 0, 0.2, 0.085, [0.06, 0.05]], [0.085, 0.04, 0.13, 0.06, [0.35, 0.1]], [-0.07, 0.05, 0.1, 0.05, [-0.35, 0.2]]]) shroom(s, { x, z, h, r, cap: C, rim: mix(0xffffff, 0.55), stem: mix(0xffffff, 0.6), lean: l, flat: 0.95, thick: 0.18, fine: 2 });
  } else { // 표고
    for (const [x, z, h, r, l] of [[0, 0, 0.13, 0.115, [0.06, 0.08]], [0.11, 0.06, 0.08, 0.07, [0.35, 0.15]]]) shroom(s, { x, z, h, r, cap: mix(0x3a2012, 0.25), rim: mix(0xe0b98a, 0.35), lean: l, flat: 0.52, thick: 0.3, fine: 2 });
  }
  return seamless(s.done());
}
// 숲의 빛나는 버섯: 갓과 줄기를 따로 (갓은 빛 받지 않는 재질이라 밝기를 꼭짓점 색에 적는다)
export function glowCap() {
  const s = sheet(), N = 8, rings = [[0.155, 0.19, 1.15], [0.15, 0.235, 0.86], [0.09, 0.31, 0.72]].map(([r, y, k]) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * TAU; return s.v([Math.cos(a) * r, y, -Math.sin(a) * r], 0xffffff, 0, 0, 0, k); }));
  skin(s, rings);
  const tip = s.v([0, 0.335, 0], 0xffffff, 0, 0, 0, 0.78), hub = s.v([0, 0.225, 0], 0xffffff, 0, 0, 0, 1.3);
  for (let i = 0; i < N; i++) { s.f(rings[2][i], rings[2][i + 1], tip); s.f(rings[0][i + 1], rings[0][i], hub); }
  return s.done();
}

// ── 연잎과 연꽃 ───────────────────────────────────────────
// 물에 뜬 연잎 (반지름 1, 높이 0): 한쪽이 갈라지고 가장자리가 살짝 들리며 물결친다. 잎맥은 재질이 그린다
export function padGeometry(color = 0xffffff, seg = 14) {
  const s = sheet(), a0 = 0.16, mid = s.v([0.06, 0, 0], color, LOOK.pad, 0.53, 0.5);
  const rim = Array.from({ length: seg + 1 }, (_, i) => {
    const a = a0 + ((TAU - a0 * 2) * i) / seg, end = i === 0 || i === seg, r = end ? 0.93 : 1 + 0.03 * Math.sin(a * 5 + 1);
    return s.v([Math.cos(a) * r, 0.03 + 0.035 * Math.sin(a * 4 + 0.6), -Math.sin(a) * r], color, LOOK.pad, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  });
  for (let i = 0; i < seg; i++) s.f(mid, rim[i], rim[i + 1]);
  return lift(s.done(), 0.6);
}
// 연꽃 (지름 약 2r, 밑이 y 0): 뾰족하고 오목한 꽃잎이 겹겹이 벌어지고 가운데에 노란 꽃술. open: 벌어진 정도 (0 봉오리 ~ 1 활짝)
export function lotusGeometry(r = 1, color = 0xf4a6c4, open = 1) {
  const s = sheet(), base = new THREE.Color(color), pale = base.clone().lerp(new THREE.Color(0xffffff), 0.72), deep = base.clone().multiplyScalar(0.9);
  for (const [n, len, lift, off] of open > 0.5 ? [[8, 1, 0.38, 0], [6, 0.78, 0.85, 0.35]] : [[6, 0.72, 1.28, 0]]) for (let k = 0; k < n; k++) {
    const a = ((k + off) / n) * TAU, c = Math.cos(a), q = Math.sin(a), up = lift * (1 + ((k * 7) % 3) * 0.06), w = len * (n > 6 ? 0.25 : 0.27);
    const P = (t, side, y) => [(c * t - q * side) * r, y * r, (q * t + c * side) * r], L = Math.cos(up) * len, H = Math.sin(up) * len;
    const pts = [[P(0.05, 0, 0.02), pale], [P(L * 0.6, -w, H * 0.52 + 0.06), base], [P(L * 0.55, 0, H * 0.42), pale], [P(L * 0.6, w, H * 0.52 + 0.06), base], [P(L * (open > 0.5 ? 1 : 0.35), 0, H * 1.02 + 0.03), deep]];
    const V = pts.map(([p, col]) => s.v(p, col)), B = pts.map(([p, col]) => s.v(p, col, 0, 0, 0, 0.9));
    for (const t of [[0, 2, 1], [0, 3, 2], [1, 2, 4], [2, 3, 4]]) { s.f(...t.map((i) => V[i])); s.f(...[...t].reverse().map((i) => B[i])); }
  }
  if (open > 0.5) { // 꽃술
    const top = s.v([0, 0.3 * r, 0], 0xf6d860), rim = Array.from({ length: 7 }, (_, i) => s.v([Math.cos(i / 6 * TAU) * 0.17 * r, 0.24 * r, -Math.sin(i / 6 * TAU) * 0.17 * r], 0xe8a92c)), foot = Array.from({ length: 7 }, (_, i) => s.v([Math.cos(i / 6 * TAU) * 0.1 * r, 0.05 * r, -Math.sin(i / 6 * TAU) * 0.1 * r], 0xc98a24));
    for (let i = 0; i < 6; i++) s.f(rim[i], rim[i + 1], top);
    skin(s, [foot, rim]);
  }
  return lift(s.done(), 0.8);
}

// ── 들꽃 ─────────────────────────────────────────────────
// 꽃송이 (데이지 꼴): 끝이 둥근 꽃잎이 접시처럼 벌어지고 가운데가 노랗게 봉긋하다. 꽃잎은 하얗게 두고 송이마다 색을 곱한다. 얇은 판이라 양면 재질로 그린다
export function daisyHead(far = false, r = 0.085, y = 0.27) {
  const s = sheet(), n = far ? 5 : 8, w = (Math.PI / n) * (far ? 0.95 : 0.86), o = s.v([0, y, 0], 0xffe9a8, 0, 0, 0, 0.9);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + 0.2, len = r * (0.92 + ((k * 5) % 3) * 0.06), up = 0.022 + (k % 2) * 0.01, P = (b, t, h) => [Math.cos(a + b) * len * t, y + h, -Math.sin(a + b) * len * t];
    const L = s.v(P(-w, 0.74, up * 0.7), 0xffffff, 0, 0, 0, 0.96), T = s.v(P(0, 1, up), 0xffffff), R = s.v(P(w, 0.74, up * 0.7), 0xffffff, 0, 0, 0, 0.88);
    s.f(o, L, T, o, T, R);
  }
  const m = far ? 3 : 5, top = s.v([0, y + 0.03, 0], 0xffd24a), rim = Array.from({ length: m + 1 }, (_, i) => s.v([Math.cos(i / m * TAU) * r * 0.32, y + 0.008, -Math.sin(i / m * TAU) * r * 0.32], 0xe09a22));
  for (let i = 0; i < m; i++) s.f(rim[i], rim[i + 1], top);
  const g = lift(s.done(), 0.35);
  return g.rotateX(0.18);
}
// 꽃줄기: 가는 세모 줄기 + 밑동에서 벌어진 길쭉한 잎 (양면 재질)
export function daisyStem(far = false, h = 0.27) {
  const s = sheet(), G = 0x6aa84f, M = 3, R = [[0, 0.015, 0.8], [h, 0.009, 1.05]].map(([y, r, k]) => Array.from({ length: M + 1 }, (_, i) => s.v([Math.cos(i / M * TAU) * r, y, -Math.sin(i / M * TAU) * r + (y ? 0.008 : 0)], G, 0, 0, 0, k)));
  skin(s, R);
  for (const [a, len, y] of far ? [[0.6, 0.12, 0]] : [[0.6, 0.12, 0], [2.7, 0.1, 0], [4.5, 0.075, 0.09]]) {
    const c = Math.cos(a), q = Math.sin(a), P = (t, side, up) => s.v([c * t - q * side, y + up, q * t + c * side], 0x73b254, 0, 0, 0, 0.8 + t * 3), A = P(0.005, 0, 0), B = P(len * 0.55, -0.022, len * 0.62), D = P(len * 0.55, 0.022, len * 0.62), E = P(len, 0, len * 0.7);
    s.f(A, D, B, B, D, E);
  }
  return s.done();
}

// ── 선인장과 야자 줄기 ──────────────────────────────────────
// 길을 따라 굵기가 변하는 기둥 (path: [x, y, 굵기] 를 x-y 면에서 잇고 끝은 둥글게 오므린다). lk(둘레 0~1, 길이 m) → [종류, 가로, 세로]
function stalk(s, path, seg, color, lk, { z = 0, round = true, shade = (y) => 0.86 + y * 0.08 } = {}) {
  let len = 0;
  const rows = path.map(([x, y, r], k) => {
    const a = path[Math.max(0, k - 1)], b = path[Math.min(path.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; // 길에 수직인 쪽
    if (k) len += Math.hypot(x - path[k - 1][0], y - path[k - 1][1]);
    return Array.from({ length: seg + 1 }, (_, i) => { const t = (i / seg) * TAU, c = Math.cos(t) * r; return s.v([x + nx * c, y + ny * c, z - Math.sin(t) * r], color, ...lk(i / seg, len), shade(y)); });
  });
  skin(s, rows);
  if (!round) return;
  const e = path[path.length - 1], d = path[path.length - 2], l = Math.hypot(e[0] - d[0], e[1] - d[1]), tip = s.v([e[0] + ((e[0] - d[0]) / l) * e[2] * 0.35, e[1] + ((e[1] - d[1]) / l) * e[2] * 0.35, z], color, ...lk(0.5, len + e[2]), shade(e[1]) * 1.05);
  for (let i = 0; i < seg; i++) s.f(rows[rows.length - 1][i], rows[rows.length - 1][i + 1], tip);
}
// 선인장 꽃: 꽃잎 끝이 들쭉날쭉한 잔 + 오목한 속의 노란 꽃술 (속이 막힌 덩이라 외곽선을 둘러도 된다)
function cup(s, x, y, z, r, color, n = 10) {
  const c = new THREE.Color(color), ring = (q, h, col, k) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, m = q * (i % 2 ? 1 : k); return s.v([x + Math.cos(a) * r * m, y + r * h * (i % 2 ? 1 : 0.94), z - Math.sin(a) * r * m], col); });
  const lip = ring(1.1, 0.78, c, 0.74), eye = s.v([x, y + r * 0.42, z], 0xf8da6a);
  skin(s, [ring(0.42, -0.1, c.clone().multiplyScalar(0.7), 1), lip]);
  for (let i = 0; i < n; i++) s.f(lip[i], lip[i + 1], eye);
}
const ribs = (n) => (u, len) => [LOOK.rib, (u * n) / 2, len + 0.03]; // 골 n 개 (둘레에 딱 맞게 짝수)
// 팔 달린 선인장: 세로 골이 진 기둥 + 둥글게 휘어 올라간 팔 둘 · 꼭대기 분홍 꽃 (골과 가시는 재질이 그린다)
export function cactusGeometry(seg = 10) {
  const s = sheet(), near = seg > 7, arm = near ? 7 : 4, G = 0x5f9e57;
  stalk(s, near ? [[0, -0.1, 0.27], [0, 0.7, 0.31], [0, 1.6, 0.3], [0, 2.1, 0.26], [0, 2.28, 0.15]] : [[0, -0.1, 0.29], [0, 2, 0.28], [0, 2.26, 0.15]], seg, G, ribs(12));
  for (const [k, y, h, r] of [[1, 0.85, 0.95, 0.17], [-1, 1.15, 0.68, 0.155]]) {
    const top = y + 0.12 + h, path = [[k * 0.2, y, r * 0.8], [k * 0.5, y + 0.02, r], [k * 0.66, y + 0.16, r * 1.05], [k * 0.7, y + 0.42, r * 1.05], [k * 0.7, top - 0.12, r * 0.95], [k * 0.7, top, r * 0.55]];
    stalk(s, near ? path : [path[0], path[2], path[4], path[5]], arm, 0x68a85f, ribs(8));
  }
  for (const [x, y, z, r] of near ? [[0.06, 2.3, 0.03, 0.13], [-0.1, 2.24, 0.08, 0.09], [0.7, 1.9, 0.02, 0.08]] : [[0, 2.28, 0, 0.14]]) cup(s, x, y, z, r, 0xf08aa8);
  return seamless(s.done());
}
// 둥근 선인장: 골이 깊은 공 + 정수리에 둘러 핀 노란 꽃
export function barrelGeometry(seg = 12) {
  const s = sheet(), near = seg > 7;
  stalk(s, near ? [[0, -0.05, 0.42], [0, 0.18, 0.54], [0, 0.48, 0.55], [0, 0.74, 0.43], [0, 0.89, 0.2]] : [[0, -0.05, 0.45], [0, 0.4, 0.56], [0, 0.84, 0.28]], seg, 0x74ab62, ribs(16), { shade: (y) => 0.78 + y * 0.3 });
  for (let k = 0; k < (near ? 4 : 1); k++) cup(s, near ? Math.cos(k * 1.57) * 0.13 : 0, 0.88, near ? Math.sin(k * 1.57) * 0.13 : 0, near ? 0.09 : 0.16, 0xf6cf54);
  return seamless(s.done());
}
// 손바닥 선인장의 넓적한 마디 [x, y, z, 반지름, 기울기] 들: 점점이 가시 자리가 박혀 있다 · 마디마다 색이 조금 다르다
export function pearPads(list, colors = [0x6aa45c, 0x7fb56a], seg = 9) {
  const s = sheet();
  list.forEach(([x, y, z, r, a], k) => {
    const c = Math.cos(a), q = Math.sin(a), P = (u, v, w) => [x + (u * c - v * q) * r, y + (u * q + v * c) * r, z + w * r];
    const ring = (m, w, l) => Array.from({ length: seg + 1 }, (_, i) => { const t = (i / seg) * TAU, u = Math.cos(t) * 0.85 * m * (1 - 0.14 * Math.max(0, -Math.sin(t))), v = Math.sin(t) * 1.12 * m; return s.v(P(u, v, w), colors[k % colors.length], LOOK.spine, u * r + 1, v * r + 1, l * (0.88 + 0.16 * v)); });
    const front = ring(0.7, 0.26, 1.04), edge = ring(1, 0, 0.92), back = ring(0.7, -0.26, 1.04);
    skin(s, [edge, front]); skin(s, [back, edge]);
    for (const [R, w] of [[front, 0.31], [back, -0.31]]) { const mid = s.v(P(0, 0, w), colors[k % colors.length], LOOK.spine, 1, 1); for (let i = 0; i < seg; i++) w > 0 ? s.f(R[i], R[i + 1], mid) : s.f(R[i + 1], R[i], mid); }
  });
  return seamless(s.done());
}
// 야자나무 줄기 (bend(y): 그 높이에서 옆으로 휜 만큼): 밑동이 굵고 잎이 떨어진 자국이 층층이 둘러 있다
export function palmTrunk(bend, fine = true) {
  const s = sheet(), hs = fine ? [-0.1, 0.25, 1.2, 2.4, 3.5, 4.45] : [-0.1, 1.5, 4.45];
  stalk(s, hs.map((y) => [bend(Math.max(0, y)), y, 0.16 + 0.05 * Math.max(0, 1 - y / 4.4) + 0.1 * Math.max(0, 0.5 - y)]), fine ? 8 : 5, 0xb98a58, (u, len) => [LOOK.bark, len * 1.5, u * 1], { shade: (y) => 0.82 + y * 0.05 });
  return seamless(s.done());
}

// ── 결 ───────────────────────────────────────────────────
const NATURE_GLSL = `

float natHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 61.7); }
float natNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(natHash(i), natHash(i + vec2(1.0, 0.0)), f.x), mix(natHash(i + vec2(0.0, 1.0)), natHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// 너비 w 인 줄 (d: 줄 가운데까지의 거리, e: 화면 한 점의 너비). 점보다 가늘어지면 그만큼 옅어진다
float natLine(float d, float w, float e) { return (1.0 - smoothstep(w - e * 0.5, w + e, d)) * clamp(w / max(e, 1e-5) * 1.5, 0.0, 1.0); }
`;
const LOOK_GLSL = `
if (vLook.x > 9.5) {
  float natK = floor(vLook.x / 10.0);
  vec2 q = vec2(vLook.x - natK * 10.0 - 0.5, vLook.y);
  float e = max(length(lookDx), length(lookDy));
  if (natK < 1.5) { // 나무껍질 + 하늘을 보는 쪽의 이끼
    vec4 g = textureGrad(uBark, q, lookDx, lookDy);
    float l = g.b - 0.502, moss = smoothstep(0.35, 0.8, vObjSnowUp + (natNoise(q * 5.0) - 0.5) * 0.9 + l * 0.7) * smoothstep(0.38, 0.6, natNoise(q * 2.3 + 4.0));
    diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + l * 1.5), vec3(0.24, 0.36, 0.1) * (0.8 + 0.5 * natNoise(q * 34.0)), moss);
    lookTilt = vec3((g.rg - 0.502) * 0.9 * (1.0 - moss * 0.6), 0.0);
  } else if (natK < 2.5) { // 자른 면: 껍질 테 · 나이테 · 가운데에서 갈라진 금
    vec2 c = q - 0.5; float a = atan(c.y, c.x), r = length(c) * 2.0, d = r * (1.0 + 0.05 * sin(a * 2.0 + 0.7) + 0.03 * sin(a * 5.0)) * 8.0;
    float ring = smoothstep(0.55, 0.95, abs(fract(d + 0.25 * sin(floor(d) * 2.3)) * 2.0 - 1.0)) * (1.0 - smoothstep(0.25, 0.7, e * 16.0));
    float split = (1.0 - smoothstep(0.02, 0.05, abs(sin(a * 1.5 + 0.9)) * r)) * smoothstep(0.05, 0.2, r) * (1.0 - smoothstep(0.45, 0.8, r));
    diffuseColor.rgb *= 1.0 - vec3(0.2, 0.3, 0.4) * max(ring * 0.75, split);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.1, 0.05), smoothstep(0.88, 0.93, r));
  } else if (natK < 4.5) { // 짚: 가늘고 긴 얼룩 두 겹을 조금 어긋나게. 옆면은 노끈 · 마구리는 돌돌 말린 금
    float gap = 0.0, rope = 0.0; vec2 s = q * vec2(1.0, 0.94);
    if (natK < 3.5) { rope = natLine(abs(abs(q.x - 0.6) - 0.2), 0.016, e); gap = 0.5 * natLine(abs(abs(q.x - 0.6) - 0.2), 0.05, e); }
    else { vec2 c = (q - 0.5) * 1.1; float r = length(c), t = atan(c.y, c.x) / 6.2832, w = r * 11.0 - t; e *= 1.1;
      gap = (1.0 - smoothstep(0.0, 0.34, abs(fract(w + 0.35 * natNoise(c * 9.0)) - 0.5))) * 0.55 * (1.0 - smoothstep(0.2, 0.6, e * 11.0)); s = vec2(r, t * 6.2832 * max(floor(r * 8.0) / 8.0, 0.12)); }
    float a = natNoise(vec2(s.x * 74.0 + s.y * 7.0, s.y * 6.0)), b = natNoise(vec2(s.x * 52.0 - s.y * 9.0 + 17.0, s.y * 4.0 + 9.0)), k = 1.0 - smoothstep(0.004, 0.022, e);
    float straw = (max(a, b) - 0.62) * k;
    diffuseColor.rgb *= (1.0 + straw * vec3(1.0, 1.15, 1.5)) * (1.0 - gap) * (0.9 + 0.2 * natNoise(s * 5.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.2, 0.09) * (0.8 + 0.5 * step(0.5, fract(q.y * 26.0 + q.x * 30.0)) * k), rope);
  } else if (natK < 5.5) { // 연잎: 가운데에서 뻗어 끝에서 둘로 갈라지는 잎맥 · 햇빛에 바랜 얼룩 · 붉은 테
    vec2 c = q - 0.5; float r = length(c) * 2.0, t = atan(c.y, c.x) / 6.2832 * 15.0, n = natNoise(c * 9.0 + 3.0); e *= 2.0;
    float fork = abs(abs(fract(t) - 0.5) - 0.24 * smoothstep(0.5, 1.0, r)) * r * 0.42, vein = natLine(fork, 0.012 + 0.012 * (1.0 - r), e);
    diffuseColor.rgb *= (0.84 + 0.2 * smoothstep(1.0, 0.1, r) + 0.2 * (n - 0.5)) * mix(vec3(1.0), vec3(1.5, 1.28, 1.35), vein * 0.75);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.5, 0.78, 0.6), smoothstep(0.9, 1.0, r + (n - 0.5) * 0.12) * 0.8);
  } else if (natK < 6.5) { // 버섯 갓: 빨간 갓은 흰 점, 나머지는 가장자리로 뻗는 잔 줄과 갈라진 얼룩
    vec2 c = q - 0.5; float r = length(c) * 2.0, red = step(diffuseColor.g * 5.0, diffuseColor.r) * step(0.3, diffuseColor.r);
    vec2 cell = q * 4.2 + 0.3, id = floor(cell); float h = natHash(id + 7.0);
    float dotK = step(0.22, h) * (1.0 - smoothstep(-0.06, 0.06 + e * 4.2, length(fract(cell) - 0.5 - (vec2(natHash(id), natHash(id + 3.0)) - 0.5) * 0.45) - 0.12 - h * 0.17));
    float streak = natNoise(vec2(atan(c.y, c.x) * 11.0, r * 2.0)) - 0.5;
    diffuseColor.rgb *= 1.0 + (streak * 0.5 * r + 0.3 * (natNoise(q * 9.0) - 0.5)) * (1.0 - red * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.88, 0.78), dotK * red);
  } else if (natK < 7.5) { // 갓 밑 주름
    float w = abs(fract(q.x * 16.0) - 0.5) * 2.0;
    diffuseColor.rgb *= 0.74 + 0.2 * q.y + 0.22 * (w - 0.5) * (1.0 - smoothstep(0.2, 0.6, length(vec2(lookDx.x, lookDy.x)) * 16.0));
  } else if (natK < 8.5) { // 선인장: 골은 짙고 등은 밝다 + 등을 따라 돋은 가시 (가로 = 골 번호의 반, 세로 = m)
    q.x *= 2.0; float w = abs(fract(q.x) - 0.5) * 2.0; vec2 sp = vec2((fract(q.x) - 0.5) * 0.19, fract(q.y * 7.0 + floor(q.x) * 0.5) / 7.0 - 0.07);
    float ex = length(vec2(lookDx.y, lookDy.y)), a = atan(sp.y, sp.x), pr = length(sp);
    float prick = (1.0 - smoothstep(0.002, 0.005 + ex, abs(sin(a * 2.5 + 0.6)) * pr)) * (1.0 - smoothstep(0.022, 0.036, pr)) * 0.8 + (1.0 - smoothstep(0.006, 0.009 + ex, pr));
    diffuseColor.rgb *= (1.1 - 0.42 * w * w) * (0.94 + 0.14 * natNoise(vec2(q.x * 3.0, q.y * 5.0)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.86, 0.66), clamp(prick, 0.0, 1.0) * clamp(0.02 / max(ex, 0.001), 0.0, 1.0) * 0.85);
  } else if (natK < 9.5) { // 야자 잎: 가운데 줄기에서 비스듬히 뻗은 잔잎 (가로 = 줄기를 따라 0~1, 세로 = 줄기에서 옆으로 -1~1)
    float side = abs(q.y), t = q.x * 24.0 - side * 3.4, w = abs(fract(t) - 0.5) * 2.0, k = 1.0 - smoothstep(0.2, 0.6, fwidth(q.x) * 24.0);
    diffuseColor.rgb *= 1.0 + (0.34 * (0.45 - smoothstep(0.35, 0.95, w)) + 0.22 * (natHash(vec2(floor(t), step(0.0, q.y))) - 0.5)) * k * smoothstep(0.04, 0.16, side);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.52, 0.2), natLine(side, 0.05, fwidth(q.y)) * 0.8);
  } else { // 손바닥 선인장: 어긋나게 박힌 가시 자리 (m)
    vec2 c = q / 0.062; c.x += 0.5 * mod(floor(c.y), 2.0); c = (fract(c) - 0.5) * 0.062; float d = length(c), a = atan(c.y, c.x);
    float prick = (1.0 - smoothstep(0.004, 0.006 + e, d)) + (1.0 - smoothstep(0.0025, 0.005 + e, abs(sin(a * 1.5 + 0.9)) * d)) * (1.0 - smoothstep(0.012, 0.018, d));
    diffuseColor.rgb *= 0.93 + 0.16 * natNoise(q * 16.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.8, 0.52), clamp(prick, 0.0, 1.0) * clamp(0.006 / max(e, 0.001), 0.0, 1.0) * 0.8);
  }
}`;
// 툰 재질(toon)에 위의 결을 입힌다. 종류를 가르는 것은 셰이더 안이라 통나무·건초·돌을 한 번에 그린다
export function natured(mat) {
  const base = mat.onBeforeCompile, key = `${mat.customProgramCacheKey()}-nature`;
  mat.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.uniforms.uBark = grainOf('bark');
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 look;\nvarying vec2 vLook;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvLook = look;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vLook;\nuniform sampler2D uBark;\n${NATURE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec2 lookDx = dFdx(vLook), lookDy = dFdy(vLook);\nvec3 lookTilt = vec3(0.0);${LOOK_GLSL}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + lookTilt);');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// ── 물 ───────────────────────────────────────────────────
// 땅 색으로 그리는 물(늪 · 숲 샘 · 오아시스)에 잔물결을 넣는다 (village.js snowGround). 강·바다·호수는 water.js (잔물결 그림도 거기 것 한 장을 함께 쓴다). 쓰는 쪽이 rip(기운 쪽)과 wetK(물이면 1)를 정해 두면 하늘빛은 여기서 얹는다
export function rippleInto(shader) {
  shader.uniforms.uRipple = { value: waterTex() };
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', `uniform sampler2D uRipple; // uTime 을 선언한 뒤라야 한다 (materials.js CLOUD_GLSL)
vec3 rippled(vec3 c, vec2 p, vec2 dx, vec2 dy, out vec2 rip) {
  vec3 a = textureGrad(uRipple, p * 0.31 + uTime * vec2(0.011, 0.016), dx * 0.31, dy * 0.31).rgb, b = textureGrad(uRipple, p.yx * 0.47 - uTime * vec2(0.019, 0.008), dx.yx * 0.47, dy.yx * 0.47).rgb;
  rip = a.rg + b.gr - 1.004;
  return c * (1.0 + (rip.x + rip.y) * 0.16) + vec3(0.24, 0.27, 0.2) * min(a.b, b.b) * smoothstep(0.1, 0.34, c.r) * smoothstep(0.0, 0.06, c.b - c.r); // 얕은 곳은 붉은 기가 많다 · 누런 흙탕물에는 빛 그물이 없다
}
void main() {`)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
if (wetK > 0.0) {
  vec3 wn = normalize((viewMatrix * vec4(rip.x * 0.42, 1.0, rip.y * 0.42, 0.0)).xyz); // 잔물결로 흔들린 수면
  float wf = pow(1.0 - clamp(dot(wn, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 1.06, clamp(wf * 0.85, 0.0, 0.7) * wetK); // 비스듬히 비치는 하늘빛: 안개 색이 시간과 날씨를 따라간다
}
#endif
#include <fog_fragment>`);
}
