// 가차샵 안 (화면): 알록달록 오락실 같은 작은 가게. 분홍·노랑 체크 바닥 · 아래 라벤더 판벽, 위 크림 벽 (별 무늬) · 천장 아래 줄 전구
// 뒤 벽: 양쪽 인형뽑기 기계 둘 (분홍 · 하늘 · 유리 상자 안 인형 더미 · 집게 · 앞 조이스틱과 버튼 · 앞 왼쪽 경품 구멍 문)
//        가운데 경품 카운터 (뒤 선반에 인형 줄) · 위 '인형뽑기' 간판
// 왼쪽 벽 캡슐 뽑기 기계 셋 · 오른쪽 벽 인형 진열장. 자리·막힘은 shared/house.js GACHA_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeParts } from './weld.js';
import { GACHA_ROOM, GACHA_COUNTER, GACHA_MACHINES, GACHA_MACHINE_W, GACHA_MACHINE_D } from '../../shared/house.js';
import { DOLLS, clawLayout, CLAW_BOX, CHUTE } from '../../shared/gacha.js';
import { paint, addOutline } from './materials.js';
import { floorToon } from './ground-tex.js';
import { plushParts } from './plush.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, rTop = r, seg = 12) => paint(new THREE.CylinderGeometry(rTop, r, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color, seg = 8) => paint(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).translate(x, y, z), color);
const WALL_H = 2.4, FLOOR = 0.1;
const LAV = 0xb9a2e2, LAV_D = 0x8a70bd, CREAM = 0xfff6e6, PINK = 0xf6c1cf, PINK_D = 0xe99ab0, BUTTER = 0xffe9a0, SKY = 0xa8d8f0, SKY_D = 0x6fb4dc;
const STEEL = 0xd4dbe0, STEEL_D = 0x8a949c, DARK = 0x3a3442;
// 기계 몸 (앞 +z): 아래 받침 상자 높이 CAB · 유리 상자 높이 GLASS_H · 위 간판 상자
export const CAB = 0.85, GLASS_H = 0.95;
// 기계 안 (shared/gacha.js 좌표 x -0.5~0.5 · z -0.4~0.4) → 방 안 자리: 가로 SX 배 · 앞뒤 SZ 배
const SX = (GACHA_MACHINE_W - 0.2) / CLAW_BOX.w, SZ = (GACHA_MACHINE_D - 0.2) / CLAW_BOX.d;
const DOLL_K = 0.34; // 기계 안 인형 크기 (집에 놓는 인형의 0.34 배)

// 옮기고 돌린 인형 하나 (y: 바닥 높이 · ry: 도는 각도 · k: 크기)
export function plushAt(id, x, y, z, ry = 0, k = DOLL_K) {
  return (plushParts(id) ?? []).map((g) => g.scale(k, k, k).rotateY(ry).translate(x, y, z));
}
// 인형뽑기 기계 하나 (방 안 자리 mx, mz · 앞 +z): 받침 · 유리 기둥 · 위 간판 · 안 인형 더미 · 집게 (유리판은 따로 반투명)
function machine(parts, mx, mz, color, dark, i) {
  const W = GACHA_MACHINE_W, D = GACHA_MACHINE_D, y0 = FLOOR, top = y0 + CAB + GLASS_H;
  parts.push(box(W, CAB, D, mx, y0 + CAB / 2, mz, color), box(W + 0.04, 0.06, D + 0.04, mx, y0 + CAB, mz, dark));
  parts.push(box(W - 0.1, 0.04, D - 0.1, mx, y0 + CAB + 0.03, mz, 0xfff0f6)); // 안 바닥
  // 앞 조작판 (튀어나온 턱): 조이스틱 · 큰 버튼 · 동전 넣는 곳 · 경품 구멍 문
  const fz = mz + D / 2;
  parts.push(box(W - 0.2, 0.08, 0.22, mx, y0 + CAB - 0.08, fz + 0.1, dark));
  parts.push(cyl(0.025, 0.12, mx - 0.15, y0 + CAB - 0.0, fz + 0.12, STEEL_D, 0.025, 8), ball(0.05, mx - 0.15, y0 + CAB + 0.08, fz + 0.12, 0xe8584a));
  parts.push(cyl(0.06, 0.04, mx + 0.18, y0 + CAB - 0.03, fz + 0.12, 0xffd86b, 0.06, 14), cyl(0.045, 0.03, mx + 0.18, y0 + CAB, fz + 0.12, 0xffb020, 0.045, 14));
  parts.push(box(0.14, 0.2, 0.02, mx + 0.38, y0 + 0.5, fz + 0.01, STEEL), box(0.08, 0.02, 0.03, mx + 0.38, y0 + 0.55, fz + 0.02, DARK)); // 동전 넣는 곳
  const cx = mx + (CHUTE.x0 + CHUTE.x1) / 2 * SX;
  parts.push(box(0.34, 0.3, 0.02, cx, y0 + 0.28, fz + 0.01, DARK), box(0.3, 0.04, 0.03, cx, y0 + 0.42, fz + 0.02, STEEL)); // 경품 꺼내는 문
  for (let k = 0; k < 5; k++) parts.push(ball(0.035, mx - W / 2 + 0.15 + k * 0.25, y0 + 0.72, fz + 0.01, [0xffd86b, 0xffffff, 0x9fe8d0, 0xffffff, 0xffb0c8][k])); // 앞 반짝 전구
  // 유리 상자 테두리 기둥 · 위 간판 상자 · 간판 글자 대신 별
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.05, GLASS_H, 0.05, mx + sx * (W / 2 - 0.025), y0 + CAB + GLASS_H / 2, mz + sz * (D / 2 - 0.025), dark));
  parts.push(box(W + 0.06, 0.3, D + 0.06, mx, top + 0.15, mz, color), box(W - 0.2, 0.2, 0.02, mx, top + 0.15, fz + 0.035, 0xfff6fb));
  for (const k of [-1, 0, 1]) parts.push(paint(new THREE.OctahedronGeometry(0.06).scale(1, 1, 0.3).translate(mx + k * 0.3, top + 0.15, fz + 0.05), [0xffd86b, 0xf28aa0, 0x7ab8f0][k + 1]));
  // 안 경품 구멍 (앞 왼쪽 구석): 낮은 투명 벽 대신 은빛 테
  const x0 = mx + CHUTE.x0 * SX + 0.05, x1 = mx + CHUTE.x1 * SX, z0 = mz + CHUTE.z0 * SZ, z1 = mz + CHUTE.z1 * SZ - 0.05;
  parts.push(box(x1 - x0, 0.01, z1 - z0, (x0 + x1) / 2, y0 + CAB + 0.055, (z0 + z1) / 2, DARK));
  parts.push(box(0.03, 0.16, z1 - z0, x1, y0 + CAB + 0.11, (z0 + z1) / 2, STEEL), box(x1 - x0, 0.16, 0.03, (x0 + x1) / 2, y0 + CAB + 0.11, z0, STEEL));
  // 안 인형 더미 (늘 같은 배치) · 몇은 위에 겹쳐 올림
  let seed = 7 + i * 31;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lay = clawLayout(5, rand);
  lay.forEach(([id, x, z, ry], k) => parts.push(...plushAt(id, mx + x * SX, y0 + CAB + 0.05 + (k % 4 === 3 ? 0.08 : 0), mz + z * SZ, Math.PI + ry)));
  // 집게: 위 레일 · 움직이는 틀 · 줄 · 집게 몸 · 세 갈래 발
  const ry = top - 0.06;
  for (const sz of [-1, 1]) parts.push(box(W - 0.1, 0.03, 0.03, mx, ry, mz + sz * (D / 2 - 0.08), STEEL_D));
  const gx = mx + 0.12, gz = mz - 0.05;
  parts.push(box(0.04, 0.03, D - 0.16, gx, ry - 0.02, mz, STEEL_D), box(0.1, 0.06, 0.1, gx, ry - 0.05, gz, STEEL));
  parts.push(cyl(0.006, 0.3, gx, ry - 0.23, gz, DARK, 0.006, 5), cyl(0.05, 0.07, gx, ry - 0.41, gz, STEEL, 0.04, 10));
  for (let k = 0; k < 3; k++) parts.push(paint(new THREE.BoxGeometry(0.015, 0.14, 0.02).rotateZ(0.35).translate(0.03, -0.06, 0).rotateY((k * Math.PI * 2) / 3).translate(gx, ry - 0.45, gz), STEEL_D));
}

function gachaGeometry() {
  const { x: ox, z: oz, w: W, d: D } = GACHA_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const parts = [box(30, 0.1, 30, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥
  // 바닥: 분홍·크림 체크 타일 · 문 앞 별 깔개
  parts.push(box(W, 0.08, D, ox, 0.04, oz, PINK_D));
  const T = 0.5;
  for (let i = 0; i < W / T; i++) for (let k = 0; k < D / T; k++) parts.push(box(T - 0.02, 0.03, T - 0.02, L + T / 2 + i * T, 0.095, B + T / 2 + k * T, (i + k) % 2 ? PINK : CREAM));
  parts.push(paint(new THREE.CylinderGeometry(0.7, 0.7, 0.02, 5).translate(ox, 0.12, F - 0.6), BUTTER));
  // 벽: 아래 1m 라벤더 판벽 · 분홍 띠 · 위 크림 벽 (노랑 별 무늬) · 앞 벽은 낮게, 가운데 1.2m 문
  const wall = (len, x, z, sideways, h) => {
    const lo = Math.min(1.0, h);
    const g = [box(len, lo, 0.2, 0, 0.1 + lo / 2, 0, LAV)];
    for (let a = -len / 2 + 0.2; a < len / 2 - 0.05; a += 0.2) g.push(box(0.014, lo, 0.21, a, 0.1 + lo / 2, 0, LAV_D));
    g.push(box(len + 0.02, 0.08, 0.24, 0, 0.1 + lo, 0, PINK_D));
    if (h > lo) {
      g.push(box(len, h - lo, 0.18, 0, 0.1 + lo + (h - lo) / 2, 0, CREAM), box(len + 0.02, 0.08, 0.22, 0, 0.1 + h - 0.04, 0, LAV_D));
      for (let a = -len / 2 + 0.45; a < len / 2 - 0.2; a += 0.9) for (const [dy, c] of [[0.5, 0xffd86b], [1.0, 0xf6c1cf]]) g.push(paint(new THREE.OctahedronGeometry(0.06).scale(1, 1, 0.3).translate(a + (dy > 0.7 ? 0.45 : 0), 0.1 + lo + dy, 0.1), c));
    }
    for (const k of g) parts.push((sideways ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.2) / 2;
  wall(side, L + side / 2, F, false, 0.5);
  wall(side, R - side / 2, F, false, 0.5);

  // ── 인형뽑기 기계 둘 ──
  GACHA_MACHINES.forEach((m, i) => machine(parts, m.x, m.z, i ? SKY : PINK, i ? SKY_D : PINK_D, i));

  // ── 경품 카운터 (뒤 벽 가운데): 노랑 몸통 · 분홍 상판 · 뒤 선반 둘에 인형 줄 · 위 둥근 간판 ──
  { const { x: cx, z: cz, w: cw, d: cd } = GACHA_COUNTER, top = FLOOR + 0.9;
    parts.push(box(cw, top - FLOOR, cd, cx, FLOOR + (top - FLOOR) / 2, cz, BUTTER), box(cw + 0.08, 0.05, cd + 0.08, cx, top + 0.025, cz, PINK_D));
    for (let a = -cw / 2 + 0.2; a < cw / 2; a += 0.2) parts.push(box(0.1, 0.1, 0.01, cx + a, FLOOR + 0.45, cz + cd / 2 + 0.005, [0xf28aa0, 0x7ab8f0, 0x8fd16a][Math.round(a * 5 + 10) % 3])); // 앞 물방울 무늬
    parts.push(cyl(0.02, 0.16, cx + 0.5, top + 0.13, cz + 0.1, 0xd9b44a, 0.02, 6), ball(0.045, cx + 0.5, top + 0.24, cz + 0.1, 0xd9b44a)); // 종
    parts.push(box(0.3, 0.16, 0.24, cx - 0.45, top + 0.08, cz + 0.05, 0xfff6fb), ...[0xf28aa0, 0xffd86b, 0x7fd8b4].map((c, k) => ball(0.04, cx - 0.53 + k * 0.08, top + 0.19, cz + 0.05, c))); // 사탕 상자
    const sb = B + 0.18;
    for (const [y, k0] of [[1.35, 0], [1.8, 5]]) {
      parts.push(box(cw + 0.2, 0.04, 0.26, cx, y, sb + 0.05, LAV_D));
      for (let k = 0; k < 5; k++) parts.push(...plushAt(DOLLS[(k + k0) % DOLLS.length].id, cx - 0.64 + k * 0.32, y + 0.02, sb + 0.06, Math.PI, 0.42));
    }
    { const sy = 2.25; // 위 둥근 간판
      parts.push(paint(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 18).rotateX(Math.PI / 2).translate(cx, sy, B + 0.13), BUTTER), paint(new THREE.TorusGeometry(0.22, 0.025, 6, 20).translate(cx, sy, B + 0.15), PINK_D));
      parts.push(...plushAt('plushBunny', cx, sy - 0.12, B + 0.2, Math.PI, 0.38)); }
  }
  // ── 왼쪽 벽 캡슐 뽑기 기계 셋 (빨강·노랑·민트 받침 · 투명 공 안 캡슐) ──
  [0xe8584a, 0xffd86b, 0x7fd8b4].forEach((c, k) => {
    const x = L + 0.32, z = oz + 0.2 - 0.55 + k * 0.55;
    parts.push(box(0.38, 0.75, 0.38, x, FLOOR + 0.375, z, c), box(0.02, 0.06, 0.2, x + 0.2, FLOOR + 0.55, z, DARK), box(0.04, 0.1, 0.1, x + 0.2, FLOOR + 0.42, z, STEEL)); // 동전 구멍 · 돌리는 손잡이
    parts.push(ball(0.2, x, FLOOR + 0.97, z, 0xe8f4fa, 12));
    for (let j = 0; j < 6; j++) parts.push(ball(0.05, x + Math.cos(j * 1.1) * 0.09, FLOOR + 0.88 + (j % 3) * 0.06, z + Math.sin(j * 1.1) * 0.09, [0xf28aa0, 0xffd86b, 0x7ab8f0, 0x8fd16a, 0xb9a2e2, 0xffffff][j]));
    parts.push(cyl(0.09, 0.06, x, FLOOR + 1.18, z, c, 0.07, 12));
  });
  // ── 오른쪽 벽 인형 진열장: 세 칸 선반 · 칸마다 인형 ──
  { const x = R - 0.27, z = oz + 0.2, w = 1.6;
    parts.push(box(0.04, 1.7, w, x + 0.2, FLOOR + 0.85, z, LAV_D));
    for (const s of [-1, 1]) parts.push(box(0.44, 1.7, 0.05, x, FLOOR + 0.85, z + s * (w / 2 - 0.025), LAV));
    [0.05, 0.6, 1.15, 1.68].forEach((y, r) => {
      parts.push(box(0.44, 0.04, w, x, FLOOR + y, z, LAV));
      if (r < 3) for (let k = 0; k < 3; k++) parts.push(...plushAt(DOLLS[(r * 3 + k + 2) % DOLLS.length].id, x, FLOOR + y + 0.02, z - 0.5 + k * 0.5, -Math.PI / 2, 0.55));
    });
  }
  // 천장 아래 줄 전구 (뒤 벽 위 물결)
  for (let k = 0; k < 15; k++) { const x = L + 0.25 + k * ((W - 0.5) / 14), y = WALL_H - 0.05 - Math.abs(Math.sin((k / 14) * Math.PI * 3)) * 0.12; parts.push(ball(0.035, x, y, B + 0.14, [0xffe08a, 0xffb0c0, 0xa8e8d0, 0xb8d0ff][k % 4])); }
  // 앞 구석 작은 화분 둘
  for (const x of [L + 0.35, R - 0.35]) parts.push(cyl(0.13, 0.28, x, FLOOR + 0.14, F - 0.35, 0xc97a4f, 0.16, 10), ball(0.18, x, FLOOR + 0.42, F - 0.35, 0x5f9a3e));
  return mergeParts(parts);
}
// 기계 유리판 (반투명 · 따로): 앞·옆·뒤 네 판
function glassGeometry() {
  const out = [];
  for (const m of GACHA_MACHINES) {
    const W = GACHA_MACHINE_W - 0.05, D = GACHA_MACHINE_D - 0.05, y = FLOOR + CAB + GLASS_H / 2;
    out.push(new THREE.PlaneGeometry(W, GLASS_H).translate(m.x, y, m.z + D / 2), new THREE.PlaneGeometry(D, GLASS_H).rotateY(Math.PI / 2).translate(m.x - W / 2, y, m.z), new THREE.PlaneGeometry(D, GLASS_H).rotateY(-Math.PI / 2).translate(m.x + W / 2, y, m.z));
  }
  return mergeGeometries(out);
}

export function createGachaView(scene) {
  let group = null;
  return {
    show(v) {
      if (v && !group) {
        group = new THREE.Group();
        const mesh = addOutline(new THREE.Mesh(gachaGeometry(), floorToon('tile')), 0.02);
        mesh.frustumCulled = false;
        const glass = new THREE.Mesh(glassGeometry(), new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
        glass.frustumCulled = false;
        group.add(mesh, glass);
        scene.add(group);
      }
      if (group) group.visible = !!v;
    },
  };
}
