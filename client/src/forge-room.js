// 제련소 안 (화면): 쇠를 고치고 강화하는 대장간. 나무 공방(작업장 smithy.js)과 달리 검은 돌과 쇠, 불빛과 강화 빛
// 바닥: 어두운 판석 · 벽: 아래 그을린 벽돌, 쇠 띠, 위 거무스름한 회벽
// 뒤 왼쪽: 벽돌 용광로 (반구 머리 · 모닥불 불꽃 아궁이 · 오른쪽 판 위 쇳물 도가니 · 왼쪽 판 위 풀무 · 벽 위로 솟는 굴뚝)
// 뒤 가운데: 제련대 (돌 받침 + 쇠 상판 · 큰 모루 위에 빛나는 칼 · 왼쪽 수리 도구 · 오른쪽 광석 쟁반) · 위 벽 강화 단계 등 +1~+10 · 망치 엠블럼
// 오른쪽 뒤: 숫돌 바퀴 (물받이 · 손잡이) · 오른쪽 벽: 수리 걸이 (이 빠진 칼 · 도끼 · 곡괭이 · 금 간 방패, 빨간·노란 수리표)
// 왼쪽 벽: 담금질 물통 (김 · 담근 칼) · 앞 구석: 숯 더미와 자루 · 광석 상자 (철광석 · 금광석) · 벽 등불. 자리·막힘은 shared/house.js FORGE_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FORGE_ROOM, FORGE_COUNTER } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { makeFx } from './build.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (rBot, h, x, y, z, color, rTop = rBot, seg = 12) => paint(new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y, z), color);
const rod = (r, len, axis, x, y, z, color, seg = 8) => paint(new THREE.CylinderGeometry(r, r, len, seg).rotateX(axis === 'z' ? Math.PI / 2 : 0).rotateZ(axis === 'x' ? Math.PI / 2 : 0).translate(x, y, z), color);
const ball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 8) => paint(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).scale(sx, sy, sz).translate(x, y, z), color);
const rock = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.75, 1).rotateY(x * 7 + z * 3).translate(x, y, z), color);
const WALL_H = 2.4;
const BRICK = 0x7a4434, BRICK_D = 0x5e3226, MORTAR = 0x3a2a24, PLASTER = 0x8a817a, BEAM = 0x3e2a1e;
const IRON = 0x4b4b55, IRON_D = 0x33333b, STEEL = 0x9aa2ac, STONE = 0x6a6460, STONE_D = 0x4e4946, WOOD = 0x8a5a36, WOOD_D = 0x5e3c24;
const MAGIC = 0x5ad0ff, GOLD = 0xffc94a;
const LV = [0xffffff, 0xc8f0c8, 0x7ee07e, 0x5ad0ff, 0x4a8cff, 0x9a6bff, 0xd05aff, 0xffc94a, 0xff8a2a, 0xff3a3a]; // 강화 단계 등 색 (+1 → +10)
const FURNACE_FIRE = { type: 'fire', x: 73.6, y: 0.16, z: -311.65, s: 0.42 }; // 용광로 아궁이 안 (아래 숯 위)
const QUENCH_STEAM = { type: 'smoke', x: 73.0, y: 0.66, z: -309.4, s: 0.2 }; // 담금질 물통에서 피어오르는 김 (칼 담근 자리)
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // 늘 같은 흩어짐

// 칼 (눕힘: 날이 +x 로) · 손잡이 끝이 x · edge 는 날 가장자리 빛 (없으면 그냥 쇠)
function sword(parts, x, y, z, len = 0.7, edge = null, notch = false) {
  const bl = len * 0.72;
  parts.push(box(len * 0.2, 0.03, 0.035, x + len * 0.1, y, z, 0x5a3a22), box(0.03, 0.04, 0.16, x + len * 0.21, y, z, GOLD));
  parts.push(box(bl, 0.02, 0.07, x + len * 0.22 + bl / 2, y, z, STEEL));
  if (edge) for (const s of [-1, 1]) parts.push(box(bl, 0.022, 0.012, x + len * 0.22 + bl / 2, y, z + s * 0.037, edge));
  if (notch) for (let i = 0; i < 3; i++) parts.push(box(0.03, 0.024, 0.02, x + len * 0.35 + i * bl * 0.25, y, z + 0.03, IRON_D)); // 이 빠진 자리
}
// 벽 등불: 쇠 받침 + 유리 속 불빛 (벽 면에서 방 안쪽으로 · sideways 면 옆 벽, dir 은 방 안쪽이 +x 면 1, -x 면 -1)
function lantern(parts, x, y, z, sideways, dir = 1) {
  const o = (dx, dz) => (sideways ? [x + dz * dir, z + dx] : [x + dx, z + dz]);
  const [ax, az] = o(0, 0.08), [lx, lz] = o(0, 0.2);
  parts.push(box(sideways ? 0.16 : 0.04, 0.04, sideways ? 0.04 : 0.16, ax, y + 0.18, az, IRON_D));
  parts.push(box(0.16, 0.03, 0.16, lx, y - 0.12, lz, IRON_D), box(0.16, 0.03, 0.16, lx, y + 0.12, lz, IRON_D), paint(new THREE.ConeGeometry(0.12, 0.1, 4).rotateY(Math.PI / 4).translate(lx, y + 0.18, lz), IRON_D));
  parts.push(box(0.12, 0.2, 0.12, lx, y, lz, 0xffe7a0), box(0.06, 0.1, 0.06, lx, y - 0.02, lz, 0xffb040));
}

function forgeGeometry() {
  seed = 11;
  const { x: ox, z: oz, w: W, d: D } = FORGE_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const { x: cx, z: cz, w: cw, d: cd } = FORGE_COUNTER;
  const front = cz + cd / 2, wz = B + 0.1;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x221e1c)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게: 끝이 보이면 하늘과 경계가 생긴다)
  // 바닥: 어두운 판석 (줄마다 반 칸 어긋남) · 줄눈
  parts.push(box(W, 0.08, D, ox, 0.04, oz, 0x2e2b29));
  for (let k = 0; k < D / 0.6; k++) for (let i = -1; i < W / 0.6 + 1; i++) {
    const x0 = Math.max(L, L + i * 0.6 + (k % 2) * 0.3), x1 = Math.min(R, L + i * 0.6 + (k % 2) * 0.3 + 0.6);
    if (x1 - x0 < 0.05) continue;
    parts.push(box(x1 - x0 - 0.03, 0.03, 0.57, (x0 + x1) / 2, 0.095, B + 0.3 + k * 0.6, [0x4a4744, 0x55514d, 0x5e5955, 0x504b47][Math.floor(rand() * 4)]));
  }
  // 벽: 아래 1.0m 그을린 벽돌 (어긋쌓기) · 쇠 띠 · 위 회벽 · 맨 위 검은 들보 · 앞 벽은 낮게, 가운데 1.2m 문
  const wall = (len, x, z, sideways, h) => {
    const lo = Math.min(1.0, h);
    const g = [box(len, lo, 0.2, 0, 0.1 + lo / 2, 0, MORTAR)];
    for (let r = 0; r * 0.125 < lo - 0.01; r++) for (let a = -len / 2 - (r % 2) * 0.13; a < len / 2; a += 0.26) {
      const a0 = Math.max(-len / 2, a), a1 = Math.min(len / 2, a + 0.26);
      if (a1 - a0 > 0.03) g.push(box(a1 - a0 - 0.02, 0.105, 0.21, (a0 + a1) / 2, 0.1 + r * 0.125 + 0.0625, 0, (r + Math.round(a * 4)) % 3 ? BRICK : BRICK_D));
    }
    g.push(box(len + 0.02, 0.07, 0.24, 0, 0.1 + lo, 0, IRON_D));
    for (let a = -len / 2 + 0.3; a < len / 2; a += 0.6) g.push(ball(0.018, a, 0.1 + lo, 0.12, STEEL, 1, 1, 1, 5)); // 쇠 띠 징
    if (h > lo) g.push(box(len, h - lo, 0.18, 0, 0.1 + lo + (h - lo) / 2, 0, PLASTER), box(len + 0.04, 0.12, 0.24, 0, 0.1 + h - 0.06, 0, BEAM));
    for (const k of g) parts.push((sideways ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.2) / 2;
  wall(side, L + side / 2, F, false, 0.5);
  wall(side, R - side / 2, F, false, 0.5);
  // 바닥 그을음 (용광로 앞 · 제련대 앞, 납작한 얼룩) · 숫돌 앞 쇳가루
  for (const [x, z, r] of [[73.9, -311.3, 0.42], [74.4, -311.0, 0.22], [77.2, -311.3, 0.34]]) parts.push(paint(new THREE.CircleGeometry(r, 9).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8).translate(x, 0.112, z), 0x46423f));
  for (let i = 0; i < 14; i++) parts.push(box(0.035, 0.006, 0.012, 80.0 + rand() * 0.9, 0.114, -312.05 + rand() * 0.5, rand() < 0.5 ? STEEL : 0x7a7a84).rotateY(0));
  // 그을음 (용광로 위 회벽) · 문 앞 가죽 깔개
  parts.push(box(1.6, 0.9, 0.01, 73.6, 1.7, wz + 0.005, 0x4a4340), box(1.0, 0.5, 0.012, 73.6, 2.0, wz + 0.007, 0x3a3432));
  parts.push(box(1.1, 0.02, 0.6, ox, 0.12, F - 0.45, 0x6a3e26), box(0.96, 0.004, 0.46, ox, 0.132, F - 0.45, 0x8a5634));

  // ── 뒤 왼쪽 용광로: 벽돌 몸 + 둥근 머리 + 굴뚝 · 앞 아궁이(불) · 위 쇳물 도가니 · 오른쪽 풀무 ──
  { const fx = 73.6, fz = -312.55, fw = 1.9, fd = 1.6, fh = 1.1, ff = fz + fd / 2;
    parts.push(box(fw, fh, fd, fx, 0.1 + fh / 2, fz, BRICK), box(fw + 0.08, 0.1, fd + 0.08, fx, 0.15, fz, STONE_D), box(fw + 0.06, 0.08, fd + 0.06, fx, 0.1 + fh, fz, STONE));
    for (let r = 1; r < 8; r++) parts.push(box(fw + 0.005, 0.012, fd + 0.005, fx, 0.1 + r * 0.135, fz, MORTAR));
    // 둥근 머리: 반구 (가로 dx · 높이 dy · 앞뒤 dz 반지름) + 벽돌 줄눈 고리 둘 + 꼭대기 쇠 테
    const hy = 0.1 + fh + 0.04, dx = 0.68, dy = 0.62, dz = 0.66, hz = fz - 0.06;
    parts.push(paint(new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(dx, dy, dz).translate(fx, hy, hz), BRICK_D));
    for (const k of [0.35, 0.68]) { const r = Math.sqrt(1 - k * k); parts.push(paint(new THREE.TorusGeometry(1, 0.018, 4, 24).rotateX(Math.PI / 2).scale(dx * r, 1, dz * r).translate(fx, hy + dy * k, hz), MORTAR)); }
    // 굴뚝: 머리 뒤쪽에서 솟아 벽 위로 (쇠 띠 둘 · 쇠 뚜껑)
    const cy0 = hy + 0.25, cy1 = WALL_H + 0.3, chz = fz - 0.42;
    parts.push(box(0.5, cy1 - cy0, 0.46, fx, (cy0 + cy1) / 2, chz, BRICK), box(0.6, 0.1, 0.56, fx, cy1 + 0.05, chz, IRON_D));
    for (const y of [cy0 + 0.5, cy1 - 0.35]) parts.push(box(0.52, 0.05, 0.48, fx, y, chz, IRON_D));
    // 아궁이: 아치 테 + 안쪽 불 (어두운 속 → 빨강 → 주황 → 노랑) + 앞 숯받이
    parts.push(paint(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(fx, 0.55, ff + 0.03), STONE_D), box(0.76, 0.45, 0.06, fx, 0.33, ff + 0.03, STONE_D));
    parts.push(paint(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(fx, 0.52, ff + 0.045), 0x2a1810), box(0.6, 0.42, 0.04, fx, 0.31, ff + 0.045, 0x2a1810));
    // 불꽃은 마을 모닥불과 같은 움직이는 불 (FURNACE_FIRE, createForgeView 에서 따로 피운다)
    for (let i = 0; i < 6; i++) parts.push(rock(0.06, fx - 0.25 + i * 0.1, 0.16, ff + 0.08, i % 2 ? 0xff6a2a : 0x3a2a22));
    parts.push(box(0.8, 0.05, 0.25, fx, 0.13, ff + 0.18, IRON_D));
    // 도가니: 오른쪽 앞 판 위 (쇠 그릇 + 귀때 + 쇳물 + 반짝)
    { const x = fx + 0.8, z = ff - 0.22, y = 0.1 + fh + 0.04;
      parts.push(cyl(0.1, 0.18, x, y + 0.09, z, IRON_D, 0.13, 12), cyl(0.135, 0.03, x, y + 0.18, z, IRON, 0.135, 12), cyl(0.115, 0.01, x, y + 0.19, z, 0xffa030, 0.115, 12));
      parts.push(paint(new THREE.ConeGeometry(0.04, 0.08, 4).rotateZ(Math.PI / 2).translate(x - 0.15, y + 0.18, z), IRON), ball(0.04, x - 0.02, y + 0.2, z + 0.02, 0xfff0a0, 1, 0.35, 1)); }
    // 풀무: 왼쪽 앞 판 위에 눕혀 쇠 주둥이를 머리 쪽(뒤)으로 · 위아래 나무 판 + 주름 가죽 + 손잡이 둘
    { const x = fx - 0.8, y = 0.1 + fh + 0.05, z0 = ff - 0.05;
      const len = 0.5, zc = z0 - len / 2;
      parts.push(box(0.24, 0.02, len, x, y + 0.01, zc, WOOD), paint(new THREE.BoxGeometry(0.24, 0.02, len).translate(0, 0, len / 2).rotateX(-0.28).translate(x, y + 0.03, z0 - len), WOOD));
      parts.push(paint(new THREE.CylinderGeometry(0.02, 0.11, len - 0.04, 4, 1).rotateY(Math.PI / 4).rotateX(-Math.PI / 2).scale(1.3, 0.6, 1).translate(x, y + 0.07, zc + 0.02), 0x8a5432));
      for (const k of [0.3, 0.6]) parts.push(box(0.2 * (0.4 + k), 0.012, 0.012, x, y + 0.04 + 0.06 * k, z0 - len + len * k, 0x5e3620));
      parts.push(paint(new THREE.ConeGeometry(0.035, 0.18, 8).rotateX(-Math.PI / 2).translate(x, y + 0.04, z0 - len - 0.08), IRON_D));
      for (const sx of [-0.07, 0.07]) parts.push(rod(0.015, 0.14, 'z', x + sx, y + 0.03, z0 + 0.06, WOOD_D, 6)); }
  }
  // 용광로와 제련대 사이 벽: 공구 걸이 (집게 · 망치 둘)
  { const tx = 75.2, y = 1.55;
    parts.push(box(0.6, 0.06, 0.04, tx, y + 0.3, wz + 0.02, WOOD_D));
    parts.push(box(0.025, 0.5, 0.025, tx - 0.18, y, wz + 0.05, IRON), box(0.025, 0.5, 0.025, tx - 0.13, y, wz + 0.05, IRON), box(0.08, 0.06, 0.03, tx - 0.155, y - 0.27, wz + 0.05, IRON_D)); // 집게
    for (const [dx, h] of [[0.05, 0.45], [0.2, 0.38]]) parts.push(box(0.03, h, 0.03, tx + dx, y + 0.25 - h / 2, wz + 0.05, WOOD), box(0.12, 0.07, 0.07, tx + dx, y + 0.27 - h, wz + 0.05, IRON_D)); }

  // ── 제련대 (뒤 벽 가운데): 돌 받침 · 쇠 테 · 쇠 상판 · 앞면 금빛 모루 엠블럼 ──
  const top = 0.9, ty = top + 0.06;
  parts.push(box(cw, top - 0.1, cd, cx, 0.1 + (top - 0.1) / 2, cz, STONE), box(cw + 0.06, 0.08, cd + 0.06, cx, 0.14, cz, STONE_D));
  for (let r = 1; r < 4; r++) parts.push(box(cw + 0.004, 0.012, cd + 0.004, cx, 0.1 + r * 0.2, cz, STONE_D));
  for (const s of [-1, 1]) parts.push(box(0.06, top - 0.1, cd + 0.02, cx + s * (cw / 2 - 0.03), 0.1 + (top - 0.1) / 2, cz, IRON_D));
  parts.push(box(cw + 0.1, 0.06, cd + 0.1, cx, top + 0.03, cz, IRON), box(cw + 0.12, 0.02, cd + 0.12, cx, top + 0.005, cz, IRON_D));
  { const ey = 0.55, ez = front + 0.012; // 엠블럼: 둥근 쇠판 + 금빛 모루 + 파란 별
    parts.push(rod(0.2, 0.02, 'z', cx, ey, ez, IRON_D, 20), rod(0.17, 0.025, 'z', cx, ey, ez + 0.004, 0x2a2a32, 20));
    parts.push(box(0.2, 0.05, 0.01, cx, ey + 0.03, ez + 0.02, GOLD), box(0.08, 0.06, 0.01, cx, ey - 0.02, ez + 0.02, GOLD), box(0.16, 0.025, 0.01, cx, ey - 0.06, ez + 0.02, GOLD));
    parts.push(paint(new THREE.ConeGeometry(0.04, 0.02, 4).rotateX(Math.PI / 2).translate(cx + 0.09, ey + 0.1, ez + 0.02), MAGIC)); }
  // 큰 모루 (가운데): 받침 · 허리 · 몸 · 뿔 · 위에 강화 중인 칼 (파란 날빛) · 둘레 반짝 · 위로 뜬 빛 고리
  { const ax = cx, az = cz + 0.02;
    parts.push(box(0.36, 0.1, 0.28, ax, ty + 0.05, az, IRON_D), box(0.2, 0.14, 0.16, ax, ty + 0.17, az, IRON_D), box(0.56, 0.12, 0.24, ax - 0.03, ty + 0.3, az, 0x3a3a44), box(0.5, 0.02, 0.22, ax - 0.03, ty + 0.37, az, 0x6a6a74));
    parts.push(paint(new THREE.ConeGeometry(0.07, 0.26, 10).rotateZ(-Math.PI / 2).scale(1, 0.85, 1.2).translate(ax + 0.38, ty + 0.31, az), 0x3a3a44), box(0.08, 0.08, 0.2, ax - 0.33, ty + 0.32, az, 0x3a3a44)); // 뿔 · 뒤꿈치
    sword(parts, ax - 0.3, ty + 0.395, az + 0.02, 0.56, MAGIC);
    [[-0.05, 0.08, GOLD], [0.08, 0.13, MAGIC], [0.18, 0.06, GOLD], [0.26, 0.11, 0xffffff]].forEach(([dx, dy, c]) => parts.push(paint(new THREE.OctahedronGeometry(0.018).scale(1, 1.6, 1).translate(ax + dx, ty + 0.4 + dy, az + 0.06), c))); }
  // 왼쪽 위: 수리 도구 (숫돌 막대 · 기름통 · 망치 · 집게 · 쇠줄)
  { const x = cx - 0.95, z = cz;
    parts.push(box(0.22, 0.05, 0.07, x - 0.1, ty + 0.025, z + 0.2, 0x8a8a96), box(0.2, 0.01, 0.06, x - 0.1, ty + 0.055, z + 0.2, 0xa8a8b4)); // 숫돌 막대
    parts.push(cyl(0.06, 0.14, x + 0.15, ty + 0.07, z - 0.18, 0xb03a2a, 0.06, 10), cyl(0.02, 0.1, x + 0.15, ty + 0.18, z - 0.18, IRON_D, 0.012, 6), paint(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 5).rotateZ(-1.0).translate(x + 0.2, ty + 0.21, z - 0.18), IRON_D)); // 기름통
    parts.push(paint(new THREE.BoxGeometry(0.34, 0.03, 0.035).rotateY(0.4).translate(x - 0.05, ty + 0.02, z - 0.05), WOOD), paint(new THREE.BoxGeometry(0.06, 0.06, 0.12).rotateY(0.4).translate(x - 0.2, ty + 0.035, z + 0.02), IRON_D)); // 망치
    parts.push(paint(new THREE.BoxGeometry(0.36, 0.02, 0.02).rotateY(-0.15).translate(x + 0.08, ty + 0.012, z + 0.12), IRON), paint(new THREE.BoxGeometry(0.36, 0.02, 0.02).rotateY(-0.05).translate(x + 0.08, ty + 0.012, z + 0.15), IRON)); } // 집게
  // 오른쪽 위: 광석 쟁반 (철광석 · 금광석 · 파란 강화석) · 작은 저울
  { const x = cx + 0.85, z = cz + 0.05;
    parts.push(box(0.42, 0.03, 0.3, x, ty + 0.015, z, WOOD_D), box(0.42, 0.05, 0.02, x, ty + 0.035, z + 0.15, WOOD), box(0.42, 0.05, 0.02, x, ty + 0.035, z - 0.15, WOOD));
    [[-0.12, -0.06, 0x8a5a48], [0, -0.07, 0x8a5a48], [0.12, -0.05, 0x9a6a50], [-0.1, 0.07, 0xb8a070], [0.05, 0.08, 0xd8b040]].forEach(([dx, dz, c]) => parts.push(rock(0.055, x + dx, ty + 0.07, z + dz, c)));
    parts.push(ball(0.02, x + 0.07, ty + 0.12, z + 0.08, 0xffe060), paint(new THREE.OctahedronGeometry(0.05).scale(0.7, 1.3, 0.7).translate(x + 0.15, ty + 0.1, z + 0.06), MAGIC));
    const sx = x + 0.1, sz = cz - 0.28; // 저울
    parts.push(cyl(0.05, 0.02, sx, ty + 0.01, sz, GOLD), rod(0.01, 0.2, 'y', sx, ty + 0.11, sz, GOLD, 5), rod(0.008, 0.26, 'x', sx, ty + 0.21, sz, GOLD, 5));
    for (const s of [-1, 1]) parts.push(cyl(0.05, 0.012, sx + s * 0.12, ty + 0.15, sz, GOLD, 0.05, 10)); }

  // ── 뒤 벽: 강화 단계 등 (+1~+10) · 위 엠블럼 (엇갈린 망치 + 별) · 양옆 등불 ──
  { const y = 1.6, bw = 2.4;
    parts.push(box(bw + 0.1, 0.42, 0.04, cx, y, wz + 0.02, IRON_D), box(bw, 0.34, 0.05, cx, y, wz + 0.03, 0x1e1e24));
    for (let i = 0; i < 10; i++) {
      const x = cx - bw / 2 + 0.12 + (i * (bw - 0.24)) / 9, h = 0.1 + i * 0.012;
      parts.push(rod(0.07, 0.03, 'z', x, y + 0.02, wz + 0.06, IRON, 12), rod(0.055, 0.035, 'z', x, y + 0.02, wz + 0.065, LV[i], 12));
      parts.push(box(0.06, 0.02 + h * 0.3, 0.01, x, y - 0.13, wz + 0.06, LV[i])); // 아래 작은 막대: 높을수록 길다
    }
    const ey = 2.05;
    for (const s of [-1, 1]) {
      parts.push(paint(new THREE.BoxGeometry(0.04, 0.46, 0.03).rotateZ(s * 0.7).translate(cx, ey, wz + 0.05), WOOD));
      parts.push(paint(new THREE.BoxGeometry(0.16, 0.08, 0.05).translate(0, 0.21, 0).rotateZ(s * 0.7).translate(cx, ey, wz + 0.06), STEEL));
    }
    parts.push(paint(new THREE.OctahedronGeometry(0.08).scale(1, 1.3, 0.4).translate(cx, ey + 0.05, wz + 0.09), GOLD));
    lantern(parts, cx - 1.6, 1.75, wz, false);
    lantern(parts, cx + 1.6, 1.75, wz, false); }
  // 오른쪽 위 벽 선반: 강화를 마친 무기 셋 (빛나는 날)
  { const x = 79.55, y = 1.15;
    parts.push(box(0.9, 0.04, 0.22, x, y, wz + 0.11, WOOD_D), ...[-1, 1].map((s) => box(0.04, 0.14, 0.18, x + s * 0.38, y - 0.08, wz + 0.09, IRON_D)));
    [[0x7ee07e, -0.25], [0x9a6bff, 0], [GOLD, 0.25]].forEach(([c, dx]) => { // 세운 단검 + 빛 보석
      parts.push(box(0.05, 0.26, 0.015, x + dx, y + 0.17, wz + 0.04, STEEL), box(0.012, 0.26, 0.017, x + dx - 0.026, y + 0.17, wz + 0.04, c), box(0.012, 0.26, 0.017, x + dx + 0.026, y + 0.17, wz + 0.04, c));
      parts.push(box(0.14, 0.025, 0.04, x + dx, y + 0.04, wz + 0.05, GOLD), ball(0.022, x + dx, y + 0.04, wz + 0.075, c, 1, 1, 1, 6));
    }); }

  // ── 오른쪽 뒤 숫돌 바퀴 (바퀴가 앞을 본다): 나무 틀 · 돌 바퀴 · 손잡이 · 아래 물받이 ──
  { const gx = 80.6, gz = -312.7;
    parts.push(box(0.9, 0.1, 0.8, gx, 0.15, gz, WOOD_D));
    for (const s of [-1, 1]) parts.push(box(0.08, 0.75, 0.08, gx + s * 0.36, 0.55, gz, WOOD));
    parts.push(box(0.5, 0.16, 0.36, gx, 0.28, gz, WOOD), box(0.42, 0.02, 0.28, gx, 0.35, gz, 0x4a7aa8)); // 바퀴 밑 물받이 + 물
    parts.push(paint(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 22).rotateX(Math.PI / 2).translate(gx, 0.68, gz), 0xa8a49a), paint(new THREE.CylinderGeometry(0.1, 0.1, 0.15, 12).rotateX(Math.PI / 2).translate(gx, 0.68, gz), 0x8a8680));
    parts.push(rod(0.025, 0.9, 'x', gx, 0.68, gz, IRON_D, 6), box(0.04, 0.28, 0.05, gx + 0.45, 0.56, gz, IRON_D), rod(0.035, 0.2, 'z', gx + 0.45, 0.44, gz + 0.1, 0xb03a2a, 8)); } // 축 · 손잡이

  // ── 오른쪽 벽 수리 걸이: 나무 판 · 쇠 못 · 이 빠진 칼 · 도끼 · 곡괭이 · 금 간 방패 · 수리표 ──
  { const rw = R - 0.1, rz = -310.1, len = 2.0;
    parts.push(box(0.05, 1.3, len, rw - 0.025, 1.25, rz, WOOD_D), box(0.06, 0.08, len + 0.06, rw - 0.03, 1.92, rz, BEAM));
    parts.push(box(0.5, 0.05, len, rw - 0.25, 0.42, rz, WOOD), box(0.46, 0.03, len - 0.1, rw - 0.25, 0.16, rz, WOOD_D)); // 아래 받침 (막힘 폭) · 아래 칸
    for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(box(0.05, 0.32, 0.05, rw - 0.25 + a * 0.2, 0.26, rz + b * (len / 2 - 0.06), WOOD_D));
    parts.push(box(0.36, 0.18, 0.5, rw - 0.25, 0.265, rz + 0.45, WOOD), box(0.37, 0.03, 0.51, rw - 0.25, 0.34, rz + 0.45, WOOD_D)); // 아래 칸 상자
    const tag = (y, z, c) => parts.push(box(0.01, 0.1, 0.07, rw - 0.12, y, z, c), rod(0.004, 0.06, 'y', rw - 0.11, y + 0.07, z, 0xe8e0c8, 4));
    // 이 빠진 칼 (세움)
    { const z = rz - 0.7;
      parts.push(box(0.03, 0.5, 0.07, rw - 0.07, 1.25, z, STEEL), box(0.04, 0.03, 0.18, rw - 0.07, 0.98, z, GOLD), box(0.035, 0.16, 0.035, rw - 0.07, 0.88, z, 0x5a3a22));
      for (let i = 0; i < 3; i++) parts.push(box(0.032, 0.03, 0.02, rw - 0.07, 1.1 + i * 0.13, z + 0.03, IRON_D));
      tag(0.95, z + 0.12, 0xe8384a); }
    // 도끼
    { const z = rz - 0.2;
      parts.push(box(0.035, 0.6, 0.035, rw - 0.07, 1.2, z, WOOD), box(0.04, 0.16, 0.2, rw - 0.07, 1.44, z + 0.1, 0x7a7a84), box(0.042, 0.04, 0.05, rw - 0.07, 1.47, z + 0.18, IRON_D));
      tag(1.05, z + 0.08, 0xffc94a); }
    // 곡괭이
    { const z = rz + 0.3;
      parts.push(box(0.035, 0.6, 0.035, rw - 0.07, 1.2, z, WOOD), paint(new THREE.TorusGeometry(0.2, 0.025, 5, 12, Math.PI * 0.8).rotateZ(Math.PI * 0.1).rotateY(Math.PI / 2).translate(rw - 0.07, 1.35, z), 0x7a7a84));
      tag(1.05, z + 0.08, 0xe8384a); }
    // 금 간 둥근 방패
    { const z = rz + 0.78;
      parts.push(rod(0.2, 0.05, 'x', rw - 0.07, 1.3, z, WOOD, 16), rod(0.21, 0.04, 'x', rw - 0.06, 1.3, z, IRON_D, 16), rod(0.06, 0.06, 'x', rw - 0.1, 1.3, z, STEEL, 10));
      parts.push(paint(new THREE.BoxGeometry(0.01, 0.2, 0.015).rotateX(0.5).translate(rw - 0.1, 1.26, z - 0.08), 0x2a1a10));
      tag(1.05, z - 0.05, 0xffc94a); }
    // 받침 위: 수리 기다리는 상자 (부러진 날 · 무딘 도끼날)
    sword(parts, rw - 0.4, 0.46, rz - 0.4, 0.5, null, true);
    parts.push(box(0.12, 0.05, 0.16, rw - 0.25, 0.455, rz + 0.25, 0x7a7a84), box(0.3, 0.02, 0.03, rw - 0.3, 0.44, rz + 0.6, 0x5a3a22));
    lantern(parts, rw, 1.9, -308.3, true, -1); }

  // ── 왼쪽 벽 담금질 물통: 돌 통 · 물 · 김 · 담근 칼 · 걸쳐 둔 집게 ──
  { const qx = 72.95, qz = -309.8, qw = 0.7, qd = 1.7;
    parts.push(box(qw, 0.5, qd, qx, 0.35, qz, STONE), box(qw - 0.14, 0.02, qd - 0.14, qx, 0.62, qz, 0x3a6a98));
    for (const s of [-1, 1]) parts.push(box(0.1, 0.1, qd + 0.04, qx + s * (qw / 2 - 0.03), 0.65, qz, STONE_D), box(qw + 0.04, 0.1, 0.1, qx, 0.65, qz + s * (qd / 2 - 0.03), STONE_D)); // 테두리 (물이 보이게 가운데는 비움)
    for (let i = 0; i < 3; i++) parts.push(box(qw + 0.005, 0.012, qd + 0.005, qx, 0.22 + i * 0.14, qz, STONE_D));
    for (const z of [qz - qd / 2 + 0.12, qz, qz + qd / 2 - 0.12]) parts.push(box(qw + 0.03, 0.55, 0.05, qx, 0.375, z, IRON_D)); // 쇠 띠
    parts.push(box(qw - 0.2, 0.004, 0.3, qx, 0.632, qz + 0.4, 0x6a9ac8)); // 칼 담근 자리 물결
    parts.push(paint(new THREE.BoxGeometry(0.06, 0.6, 0.015).rotateX(0.5).translate(qx + 0.05, 0.75, qz + 0.45), STEEL), paint(new THREE.BoxGeometry(0.05, 0.14, 0.03).rotateX(0.5).translate(qx + 0.05, 1.05, qz + 0.6), 0x5a3a22));
    parts.push(paint(new THREE.BoxGeometry(0.5, 0.02, 0.02).rotateY(0.3).translate(qx + 0.1, 0.71, qz - 0.55), IRON));
    lantern(parts, L + 0.1, 1.85, -309.8, true); }

  // ── 앞 왼쪽 숯 더미 + 숯 자루 · 삽 ──
  { const x = 73.15, z = -307.3;
    parts.push(paint(new THREE.ConeGeometry(0.32, 0.35, 9).translate(x - 0.05, 0.27, z + 0.02), 0x262224));
    for (let i = 0; i < 10; i++) parts.push(rock(0.045 + rand() * 0.03, x - 0.3 + rand() * 0.5, 0.14 + rand() * 0.12, z - 0.2 + rand() * 0.4, rand() < 0.15 ? 0xff6a2a : 0x2e2a2c));
    parts.push(ball(0.2, x + 0.2, 0.32, z - 0.12, 0xb08a5a, 0.9, 1.2, 0.9, 8), cyl(0.07, 0.06, x + 0.2, 0.58, z - 0.12, 0x9a7448, 0.04, 8)); // 자루
    parts.push(paint(new THREE.BoxGeometry(0.03, 0.8, 0.03).rotateX(-0.25).translate(x - 0.25, 0.5, z - 0.2), WOOD), paint(new THREE.BoxGeometry(0.18, 0.2, 0.02).rotateX(-0.25).translate(x - 0.25, 0.16, z - 0.1), IRON)); }
  // ── 앞 오른쪽 광석 상자 둘: 철광석 (붉은 갈색) · 금광석 (금빛 알갱이) ──
  { const z = -307.35;
    for (const [x, ore, nug] of [[80.62, 0x8a5a48, null], [81.1, 0x9a9488, 0xffd040]]) {
      parts.push(box(0.44, 0.38, 0.62, x, 0.29, z, WOOD), box(0.46, 0.04, 0.64, x, 0.48, z, WOOD_D), box(0.45, 0.04, 0.63, x, 0.2, z, WOOD_D));
      for (let i = 0; i < 8; i++) { const rx = x - 0.13 + rand() * 0.26, rz = z - 0.22 + rand() * 0.44, r = 0.06 + rand() * 0.04, y = 0.5 + r * 0.5 + (Math.abs(rx - x) < 0.08 && Math.abs(rz - z) < 0.12 ? 0.05 : 0); parts.push(rock(r, rx, y, rz, ore)); if (nug && i % 2 === 0) parts.push(ball(0.022, rx + 0.02, y + r * 0.6, rz + 0.02, nug, 1, 1, 1, 5)); }
    } }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createForgeView(scene) {
  let group = null;
  return {
    show(v) {
      if (v && !group) {
        const mesh = addOutline(new THREE.Mesh(forgeGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        group = new THREE.Group();
        group.add(mesh, makeFx([FURNACE_FIRE, QUENCH_STEAM]));
        scene.add(group);
      }
      if (group) group.visible = !!v;
    },
  };
}
