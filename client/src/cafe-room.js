// 카페 안 (화면): 아늑한 동네 카페. 꿀빛 나무 바닥 (청어뼈 무늬) · 아래 나무 판벽, 위 크림 벽 (민트 띠)
// 뒤 벽: 나무 주문 계산대 (커피 머신 · 케이크 유리 진열장 · 계산기 · 컵 탑 · 쿠키 병) · 위에 칠판 메뉴판과 줄 전구
//        왼쪽 뒤 구석 책장 (알록달록 책 · 작은 화분) · 오른쪽 뒤 구석 큰 화분
// 양옆 벽: 창 (화분 턱) · 벽시계 · 커피잔 그림 액자. 가운데 길을 사이에 두고 2인 둥근 테이블 넷 (마주 보는 쿠션 의자)
// 자리·막힘은 shared/house.js CAFE_* · 손님이 시킨 음료·디저트와 펼친 책은 client/src/cafe.js 가 테이블 위에 따로 놓는다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAFE_ROOM, CAFE_COUNTER, CAFE_TABLES, CAFE_SEATS } from '../../shared/house.js';
import { CAFE_TABLE_R } from '../../shared/world.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

const box = (w, h, d, x, y, z, color, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), color);
const cyl = (rBot, h, x, y, z, color, rTop = rBot, seg = 12) => paint(new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 8) => paint(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).scale(sx, sy, sz).translate(x, y, z), color);
const WALL_H = 2.4, FLOOR = 0.1;
const HONEY = 0xd9a86c, HONEY_L = 0xe6bb80, WOOD = 0xb07a4a, WOOD_D = 0x7a5034, CREAM = 0xfff4e2, MINT = 0x9fd8c4, MINT_D = 0x6cc4a4;
const STEEL = 0xd4dbe0, STEEL_D = 0x8a949c, GLASS = 0xd8eef4, BOARD = 0x2f3b36;
const BOOKS = [0xe8584a, 0x4a8cff, 0xf2c94c, 0x5fae46, 0xb66bff, 0xff8a5a, 0x2f6fb0, 0xf28aa0];
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // 늘 같은 흩어짐

// 쿠션 의자: 앞(+z)을 보는 의자를 rot 만큼 돌려 (x, z) 에 (자리 윗면 0.5m)
function chair(parts, x, z, rot, cushion) {
  const g = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.push(box(0.05, 0.42, 0.05, a * 0.18, FLOOR + 0.21, b * 0.18, WOOD_D));
  g.push(box(0.46, 0.06, 0.46, 0, FLOOR + 0.42, 0, WOOD), box(0.4, 0.06, 0.4, 0, FLOOR + 0.47, 0.01, cushion));
  for (const a of [-1, 1]) g.push(box(0.05, 0.5, 0.05, a * 0.2, FLOOR + 0.7, -0.21, WOOD_D));
  g.push(box(0.46, 0.22, 0.05, 0, FLOOR + 0.84, -0.21, WOOD), box(0.36, 0.14, 0.03, 0, FLOOR + 0.84, -0.18, cushion));
  for (const k of g) parts.push(k.rotateY(rot).translate(x, 0, z));
}
// 둥근 테이블: 상판 · 기둥 · 받침 · 작은 꽃병 · 냅킨 꽂이
function table(parts, x, z, i) {
  parts.push(cyl(CAFE_TABLE_R + 0.06, 0.05, x, FLOOR + 0.72, z, HONEY_L, CAFE_TABLE_R + 0.06, 18), cyl(CAFE_TABLE_R + 0.07, 0.02, x, FLOOR + 0.7, z, WOOD_D, CAFE_TABLE_R + 0.07, 18));
  parts.push(cyl(0.045, 0.68, x, FLOOR + 0.36, z, WOOD_D, 0.045, 8), cyl(0.22, 0.04, x, FLOOR + 0.02, z, WOOD_D, 0.18, 12));
  parts.push(cyl(0.035, 0.1, x, FLOOR + 0.8, z - 0.15, GLASS, 0.03, 8), ball(0.045, x, FLOOR + 0.88, z - 0.15, BOOKS[(i * 3) % BOOKS.length])); // 꽃병 (가운데 뒤쪽: 잔 자리를 비움)
  parts.push(box(0.08, 0.06, 0.05, x + 0.12, FLOOR + 0.78, z - 0.17, 0xffffff));
}

function cafeGeometry() {
  seed = 11;
  const { x: ox, z: oz, w: W, d: D } = CAFE_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const parts = [box(40, 0.1, 30, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥
  // 바닥: 꿀빛 나무 판자 (청어뼈처럼 엇갈려 · 줄마다 색이 조금씩) · 문 앞 동그란 깔개
  parts.push(box(W, 0.08, D, ox, 0.04, oz, WOOD_D));
  for (let i = 0; i < W / 0.25; i++) for (let k = 0; k < D / 1.2 + 1; k++) { // 긴 판자 (줄마다 이음매가 어긋남)
    const c = [HONEY, 0xdcac70, 0xd4a266][Math.floor(rand() * 3)], z0 = B + k * 1.2 - (i % 3) * 0.4, z1 = Math.min(F, z0 + 1.18);
    if (z1 > Math.max(B, z0) + 0.05) parts.push(box(0.235, 0.03, z1 - Math.max(B, z0), L + 0.125 + i * 0.25, 0.095, (Math.max(B, z0) + z1) / 2, c));
  }
  parts.push(paint(new THREE.CylinderGeometry(0.75, 0.75, 0.02, 24).scale(1, 1, 0.55).translate(ox, 0.12, F - 0.55), MINT_D), paint(new THREE.CylinderGeometry(0.6, 0.6, 0.022, 24).scale(1, 1, 0.55).translate(ox, 0.122, F - 0.55), CREAM));
  // 벽: 아래 1m 나무 판벽 (세로 판자 줄) · 민트 띠 · 위 크림 벽 · 맨 위 나무 몰딩 · 앞 벽은 낮게, 가운데 1.2m 문
  const wall = (len, x, z, sideways, h) => {
    const lo = Math.min(1.0, h);
    const g = [box(len, lo, 0.2, 0, 0.1 + lo / 2, 0, WOOD)];
    for (let a = -len / 2 + 0.15; a < len / 2 - 0.05; a += 0.15) g.push(box(0.012, lo, 0.21, a, 0.1 + lo / 2, 0, WOOD_D));
    g.push(box(len + 0.02, 0.08, 0.24, 0, 0.1 + lo, 0, MINT_D));
    if (h > lo) g.push(box(len, h - lo, 0.18, 0, 0.1 + lo + (h - lo) / 2, 0, CREAM), box(len + 0.02, 0.08, 0.22, 0, 0.1 + h - 0.04, 0, WOOD_D));
    for (const k of g) parts.push((sideways ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.2) / 2;
  wall(side, L + side / 2, F, false, 0.5);
  wall(side, R - side / 2, F, false, 0.5);

  // ── 주문 계산대 (뒤 벽 가운데): 나무 몸통 (앞 세로 판자 · 민트 굽도리) · 밝은 상판 ──
  const { x: cx, z: cz, w: cw, d: cd } = CAFE_COUNTER, top = FLOOR + 0.95, cf = cz + cd / 2;
  parts.push(box(cw, top - FLOOR, cd, cx, FLOOR + (top - FLOOR) / 2, cz, WOOD), box(cw + 0.1, 0.05, cd + 0.1, cx, top + 0.025, cz, HONEY_L), box(cw + 0.04, 0.1, cd + 0.04, cx, FLOOR + 0.05, cz, MINT_D));
  for (let a = -cw / 2 + 0.2; a < cw / 2; a += 0.2) parts.push(box(0.02, top - FLOOR - 0.15, 0.01, cx + a, FLOOR + (top - FLOOR) / 2, cf + 0.005, WOOD_D));
  const ty = top + 0.05;
  { // 커피 머신 (왼쪽): 은빛 몸통 · 위 컵 데우는 판 · 앞 손잡이 둘 · 압력계 · 받침 위 작은 잔 둘
    const mx = cx - 0.95, mz = cz - 0.12;
    parts.push(box(0.6, 0.42, 0.4, mx, ty + 0.21, mz, STEEL), box(0.62, 0.04, 0.42, mx, ty + 0.44, mz, STEEL_D), box(0.5, 0.06, 0.02, mx, ty + 0.3, mz + 0.21, 0xc0533f));
    for (const s of [-1, 1]) parts.push(box(0.05, 0.05, 0.1, mx + s * 0.15, ty + 0.18, mz + 0.24, BOARD), box(0.03, 0.03, 0.14, mx + s * 0.15, ty + 0.18, mz + 0.33, WOOD_D), cyl(0.04, 0.05, mx + s * 0.15, ty + 0.04, mz + 0.26, 0xffffff, 0.045, 10));
    parts.push(paint(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12).rotateX(Math.PI / 2).translate(mx, ty + 0.34, mz + 0.21), 0xffffff));
    for (let k = 0; k < 3; k++) parts.push(cyl(0.035, 0.06, mx - 0.18 + k * 0.12, ty + 0.48, mz, 0xffffff, 0.04, 8)); // 위에 엎어 둔 잔
  }
  { // 케이크 유리 진열장 (오른쪽): 나무 받침 · 유리 상자 · 안에 케이크 셋 (딸기 · 초코 · 치즈) · 위 둥근 쿠키 병
    const gx = cx + 0.85, gz = cz + 0.02;
    parts.push(box(0.9, 0.06, 0.5, gx, ty + 0.03, gz, WOOD_D), box(0.88, 0.42, 0.48, gx, ty + 0.27, gz, GLASS), box(0.9, 0.03, 0.5, gx, ty + 0.5, gz, WOOD_D));
    [[0xf6c1cf, 0xe8384a], [0x8a5a3c, 0xffffff], [0xf8e3a6, 0xf2c94c]].forEach(([c, d], k) => {
      const x = gx - 0.28 + k * 0.28;
      parts.push(cyl(0.1, 0.02, x, ty + 0.08, gz, 0xffffff, 0.1, 12), cyl(0.085, 0.12, x, ty + 0.15, gz, c, 0.085, 12), ball(0.025, x, ty + 0.23, gz, d));
    });
    parts.push(cyl(0.09, 0.18, gx - 0.25, ty + 0.62, gz, GLASS, 0.09, 12), cyl(0.07, 0.03, gx - 0.25, ty + 0.72, gz, WOOD_D, 0.07, 12));
    for (let k = 0; k < 3; k++) parts.push(cyl(0.05, 0.015, gx - 0.25, ty + 0.56 + k * 0.035, gz, 0xd9a35f, 0.05, 10));
  }
  parts.push(box(0.26, 0.12, 0.22, cx + 0.12, ty + 0.06, cz + 0.15, BOARD), box(0.2, 0.06, 0.02, cx + 0.12, ty + 0.12, cz + 0.27, 0x9fe0b0)); // 계산기
  for (let k = 0; k < 5; k++) parts.push(cyl(0.045, 0.08, cx - 0.35, ty + 0.04 + k * 0.07, cz + 0.12, k % 2 ? 0xffffff : 0xf4ead8, 0.05, 10)); // 종이컵 탑
  parts.push(cyl(0.02, 0.18, cx + 0.42, ty + 0.09, cz + 0.28, 0xd9b44a, 0.02, 6), ball(0.04, cx + 0.42, ty + 0.2, cz + 0.28, 0xd9b44a)); // 주문 종
  // 칠판 메뉴판 (계산대 위 뒤 벽): 나무 테 · 색 분필 줄 (음료 · 디저트 그림 자리)
  { const by = 1.85, bz = B + 0.12;
    parts.push(box(2.6, 0.9, 0.05, cx, by, bz, WOOD_D), box(2.45, 0.76, 0.03, cx, by, bz + 0.02, BOARD));
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) parts.push(box(0.5 + (k % 2) * 0.2, 0.03, 0.01, cx + s * 0.62 - 0.1, by + 0.22 - k * 0.15, bz + 0.04, [0xffffff, 0xf6c1cf, 0xf7e27a, 0x9fd8c4][k]));
    parts.push(cyl(0.06, 0.1, cx - 0.05, by + 0.12, bz + 0.05, 0xffffff, 0.07, 10), cyl(0.1, 0.01, cx + 0.05, by - 0.18, bz + 0.05, 0xf6c1cf, 0.1, 10)); // 분필로 그린 잔 · 케이크
    for (let k = 0; k < 9; k++) { // 메뉴판 위 줄 전구
      const x = cx - 1.3 + k * 0.325, y = by + 0.58 - Math.sin((k / 8) * Math.PI) * 0.12;
      parts.push(ball(0.035, x, y, bz + 0.06, [0xffe08a, 0xffb0c0, 0xa8e8d0][k % 3]));
    }
    parts.push(box(2.7, 0.01, 0.01, cx, by + 0.6, bz + 0.06, WOOD_D)); }

  // ── 왼쪽 뒤 구석 책장: 다섯 칸 · 칸마다 알록달록 책 (몇 권은 기울임) · 맨 위 작은 화분 ──
  { const bx = L + 1.05, bz = B + 0.3, bw = 1.8, bd = 0.5;
    parts.push(box(bw, 2.0, 0.04, bx, FLOOR + 1.0, bz - bd / 2 + 0.02, WOOD_D));
    for (const s of [-1, 1]) parts.push(box(0.05, 2.0, bd, bx + s * (bw / 2 - 0.025), FLOOR + 1.0, bz, WOOD));
    for (let k = 0; k < 5; k++) {
      const y = FLOOR + 0.05 + k * 0.42;
      parts.push(box(bw, 0.04, bd, bx, y, bz, WOOD));
      let x = bx - bw / 2 + 0.08;
      while (x < bx + bw / 2 - 0.15) {
        const w = 0.05 + rand() * 0.04, h = 0.24 + rand() * 0.1, c = BOOKS[Math.floor(rand() * BOOKS.length)];
        const lean = rand() < 0.1 ? 0.25 : 0;
        parts.push(paint(new THREE.BoxGeometry(w, h, 0.28).rotateZ(lean).translate(x + w / 2, y + 0.02 + h / 2, bz + 0.03), c));
        x += w + 0.008 + (lean ? 0.06 : 0);
      }
    }
    parts.push(box(bw, 0.05, bd, bx, FLOOR + 2.02, bz, WOOD), cyl(0.09, 0.14, bx + 0.5, FLOOR + 2.12, bz, 0xc97a4f, 0.11, 10), ball(0.14, bx + 0.5, FLOOR + 2.27, bz, 0x5f9a3e)); }
  // 오른쪽 뒤 구석 큰 화분 (넓은 잎)
  { const px = R - 0.35, pz = B + 0.5;
    parts.push(cyl(0.22, 0.45, px, FLOOR + 0.22, pz, 0xeee4d4, 0.26, 12), cyl(0.24, 0.03, px, FLOOR + 0.45, pz, 0x6e4a2e, 0.24, 12));
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; parts.push(paint(new THREE.SphereGeometry(0.2, 8, 6).scale(0.5, 1.4, 0.18).rotateZ(0.5).rotateY(a).translate(px + Math.cos(a) * 0.18, FLOOR + 0.9 + (k % 3) * 0.15, pz + Math.sin(a) * 0.18), k % 2 ? 0x5fae46 : 0x4f9a3a)); } }

  // ── 양옆 벽: 창 (화분 턱) · 왼쪽 벽시계 · 오른쪽 커피잔 그림 액자 ──
  for (const s of [-1, 1]) {
    const wx = s < 0 ? L + 0.1 : R - 0.1, wz = oz + 0.6;
    const g = [box(0.06, 0.9, 1.5, 0, 1.6, 0, CREAM), box(0.04, 0.78, 1.38, s * -0.01, 1.6, 0, 0xcfe8f2), box(0.05, 0.04, 1.38, s * -0.02, 1.6, 0, CREAM), box(0.05, 0.78, 0.04, s * -0.02, 1.6, 0, CREAM), box(0.22, 0.05, 1.6, s * -0.1, 1.13, 0, HONEY_L)];
    for (const k of g) parts.push(k.translate(wx, 0, wz));
    for (const dz of [-0.45, 0.45]) parts.push(cyl(0.06, 0.1, wx - s * 0.12, 1.2, wz + dz, 0xc97a4f, 0.07, 8), ball(0.08, wx - s * 0.12, 1.3, wz + dz, dz < 0 ? 0x5fae46 : 0xf28aa0));
  }
  { const x = L + 0.12, z = oz - 1.6; // 벽시계
    parts.push(paint(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20).rotateZ(Math.PI / 2).translate(x, 1.75, z), 0xffffff), paint(new THREE.TorusGeometry(0.2, 0.025, 6, 20).rotateY(Math.PI / 2).translate(x, 1.75, z), WOOD_D));
    parts.push(box(0.02, 0.13, 0.025, x + 0.03, 1.8, z, BOARD), box(0.02, 0.025, 0.1, x + 0.03, 1.75, z + 0.04, BOARD)); }
  { const x = R - 0.12, z = oz - 1.4; // 액자: 커피잔 그림
    parts.push(box(0.04, 0.5, 0.42, x, 1.7, z, WOOD_D), box(0.02, 0.42, 0.34, x - 0.02, 1.7, z, 0xfde3d6));
    parts.push(box(0.02, 0.12, 0.14, x - 0.03, 1.65, z, 0xffffff), box(0.02, 0.025, 0.2, x - 0.03, 1.58, z, 0xffffff), box(0.02, 0.06, 0.012, x - 0.03, 1.79, z - 0.03, 0xc0a090), box(0.02, 0.06, 0.012, x - 0.03, 1.8, z + 0.03, 0xc0a090)); }

  // ── 테이블 넷 + 마주 보는 의자 ──
  CAFE_TABLES.forEach(([x, z], i) => {
    table(parts, x, z, i);
  });
  CAFE_SEATS.forEach((s, i) => { if (!s.out) chair(parts, s.x, s.z, s.rot, [0xf6c1cf, MINT, 0xf7e27a, 0xcdbdf2][s.t % 4]); });
  // 앞 구석 작은 화분 둘
  for (const x of [L + 0.35, R - 0.35]) parts.push(cyl(0.13, 0.28, x, FLOOR + 0.14, F - 0.35, 0xc97a4f, 0.16, 10), ball(0.18, x, FLOOR + 0.42, F - 0.35, 0x5f9a3e));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createCafeView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(cafeGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}
