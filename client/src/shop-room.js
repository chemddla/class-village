// 상점 안 (화면): 아늑한 마을 잡화점. 상점이 사고파는 것들로 꾸민다 (과일·꽃·곤충·물고기·화석·버섯을 사 주고 꽃씨를 판다)
// 꿀빛 나무 바닥 · 크림 벽에 나무 허리벽 · 옆 벽 창. 왼쪽 벽 층층 꽃 양동이 · 뒤 벽 나무 선반 (곤충 병 · 화석 · 버섯 바구니·꿀단지) · 오른쪽 뒤 얼음 깐 생선 상자
// 가운데 과일 바구니 탁자 · 꽃씨 봉투 진열대 · 버섯 통 · 오른쪽 앞 무인 계산대 (나무 계산대 위 화면·바코드 읽개·바구니 놓는 판 · 위에 '셀프' 간판)
// 계산대 뒤는 나중에 상점 사람(NPC)이 설 자리라 비워 둔다 (의자 · 벽 선반 · 칠판 값표). 문 옆 엮은 바구니. 자리·막힘은 shared/house.js SHOP_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHOP_ROOM, SHOP_IN_COUNTER } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, r2 = r, seg = 12) => paint(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), color);
const cap = (r, x, y, z, color) => paint(new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z), color); // 버섯 갓
const WALL_H = 2.5;
// 색: 크림 벽 · 꿀빛 나무 · 짙은 나무 · 테라코타와 세이지를 조금. 물건 색은 칸마다 한 가지
const CREAM = 0xf6ecd8, HONEY = 0xd2a26a, HONEY_D = 0xb5844f, DARK = 0x8a5d3c, TERRA = 0xc8714a, SAGE = 0x8fa58e, TIN = 0xa9b0b6, BASKET = 0xc49a5e;
const FLOWER_C = [0xff7aa8, 0xffd84a, 0xffffff, 0xb48cff, 0xff8a5a, 0xf2a7c3];

const flower = (parts, x, y, z, c, s = 1) => { // 줄기 + 꽃송이 (가운데 노란 점)
  parts.push(box(0.012, 0.22 * s, 0.012, x, y + 0.11 * s, z, 0x5f9e4a), ball(0.05 * s, x, y + 0.24 * s, z, c), ball(0.02 * s, x, y + 0.27 * s, z + 0.03 * s, 0xf2c14e));
};
const basket = (parts, x, y, z, w, d, h = 0.14) => { // 엮은 바구니 (몸 + 짙은 테)
  parts.push(box(w, h, d, x, y + h / 2, z, BASKET), box(w + 0.03, 0.03, d + 0.03, x, y + h, z, 0x9a7444));
};
const fish = (parts, x, y, z, c, rot = 0) => { // 누운 물고기 (몸 + 꼬리 + 눈)
  const g = [paint(new THREE.IcosahedronGeometry(0.1, 1).scale(1.6, 0.5, 0.7), c), paint(new THREE.ConeGeometry(0.06, 0.1, 4).rotateZ(Math.PI / 2).translate(-0.2, 0, 0), c), ball(0.015, 0.1, 0.03, 0.04, 0x222222)];
  for (const k of g) parts.push(k.rotateY(rot).translate(x, y, z));
};
// 판자 상자 + 사과 여섯 (과일 탁자 아래 단)
function crateBox(parts, x, y, z) {
  parts.push(box(0.8, 0.22, 0.6, x, y + 0.11, z, HONEY_D), box(0.82, 0.03, 0.62, x, y + 0.2, z, DARK));
  for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) parts.push(ball(0.07, x - 0.22 + a * 0.22, y + 0.27, z - 0.12 + b * 0.24, 0xd9443a));
}

function shopGeometry() {
  const { x: ox, z: oz, w: W, d: D } = SHOP_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게: 끝이 보이면 하늘과 경계가 생긴다)
  // 바닥: 꿀빛 나무 판자 (가로로 깐다) · 문 앞 엮은 깔개
  for (let k = 0; k < D / 0.4; k++) parts.push(box(W, 0.1, 0.38, ox, 0.05, B + 0.2 + k * 0.4, k % 2 ? 0xcf9f68 : 0xc59360));
  parts.push(box(1.6, 0.03, 1.0, ox, 0.11, F - 0.6, TERRA), box(1.4, 0.035, 0.8, ox, 0.115, F - 0.6, 0xe0a07a));
  // 벽: 크림 벽 + 나무 허리벽(0.9m) · 위쪽 짙은 나무 들보 · 앞 벽은 낮게 (카메라가 안을 보게), 가운데 1.3m 는 문
  const wall = (len, x, z, side, h) => {
    const wh = Math.min(0.9, h);
    const g = [box(len, h, 0.18, 0, 0.1 + h / 2, 0, CREAM), box(len + 0.01, wh, 0.2, 0, 0.1 + wh / 2, 0, HONEY)];
    for (let s = -len / 2 + 0.2; s < len / 2; s += 0.4) g.push(box(0.03, wh - 0.1, 0.21, s, 0.1 + wh / 2, 0, HONEY_D)); // 판자 줄
    g.push(box(len + 0.03, 0.07, 0.24, 0, 0.1 + wh, 0, DARK));
    if (h > 2) g.push(box(len + 0.02, 0.12, 0.24, 0, 2.38, 0, DARK));
    for (const k of g) parts.push((side ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.18, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.3) / 2;
  wall(side, L + side / 2, F, false, 0.55);
  wall(side, R - side / 2, F, false, 0.55);
  // 왼쪽 벽 창 둘 (꽃 진열대 위): 창틀 + 하늘빛 유리 + 십자 창살
  for (const z of [-311.6, -309.2]) {
    const wx = L + 0.11;
    parts.push(box(0.05, 0.75, 0.95, wx, 1.75, z, DARK), box(0.04, 0.63, 0.83, wx + 0.015, 1.75, z, 0xcfe6ee), box(0.04, 0.63, 0.04, wx + 0.03, 1.75, z, DARK), box(0.04, 0.04, 0.83, wx + 0.03, 1.75, z, DARK));
  }

  // ── 왼쪽 벽: 층층 꽃 진열대 (세 단 나무 계단 위 양철 양동이 · 양동이마다 한 가지 꽃) · 창 사이 매단 마른 꽃다발 ──
  const tiers = [[L + 0.3, 0.75], [L + 0.62, 0.5], [L + 0.94, 0.25]];
  tiers.forEach(([tx, th], t) => {
    parts.push(box(0.32, th, 4.0, tx, th / 2 + 0.1, -310.5, t % 2 ? HONEY : HONEY_D));
    for (let k = 0; k < 4; k++) {
      const bz = -312.0 + k * 1.0 + (t % 2) * 0.12, c = FLOWER_C[(k * 3 + t * 2) % FLOWER_C.length], by = th + 0.1;
      parts.push(cyl(0.11, 0.22, tx, by + 0.11, bz, TIN, 0.13), cyl(0.135, 0.03, tx, by + 0.22, bz, 0x8a9096));
      for (const [dx, dz] of [[0, 0], [0.05, 0.06], [-0.05, 0.05], [0.04, -0.06], [-0.05, -0.05]]) flower(parts, tx + dx, by + 0.18, bz + dz, c);
    }
  });
  for (const z of [-312.6, -310.4, -308.3]) {
    parts.push(box(0.04, 0.05, 0.12, L + 0.14, 2.2, z, 0x9a7444));
    for (const dz of [-0.04, 0, 0.04]) parts.push(box(0.012, 0.25, 0.012, L + 0.16, 2.05, z + dz, 0x8a8a4a), ball(0.035, L + 0.16, 1.92, z + dz, 0xd9b48a));
  }

  // ── 뒤 벽: 나무 선반장 세 칸 (왼쪽 곤충 병 · 가운데 화석 · 오른쪽 버섯 바구니·꿀단지) · 칸 위 그림 간판 ──
  const sx0 = -61, sw = 7.2, sz = B + 0.33, bay = sw / 3;
  parts.push(box(sw, 0.1, 0.5, sx0, 0.15, sz, DARK), box(sw, 2.0, 0.04, sx0, 1.1, B + 0.1, HONEY_D));
  for (let i = 0; i <= 3; i++) parts.push(box(0.08, 2.0, 0.5, sx0 - sw / 2 + i * bay, 1.1, sz, DARK));
  const shelfY = [0.62, 1.12, 1.62];
  for (const y of [0.2, ...shelfY, 2.1]) parts.push(box(sw, 0.05, 0.5, sx0, y, sz, HONEY));
  for (let b = 0; b < 3; b++) {
    const bx = sx0 - sw / 2 + (b + 0.5) * bay;
    shelfY.forEach((y, r) => {
      const n = b === 1 ? 3 : 5;
      for (let k = 0; k < n; k++) {
        const x = bx - bay / 2 + (b === 1 ? 0.45 + k * 0.75 : 0.28 + k * 0.46), z = sz + 0.04, y0 = y + 0.025;
        if (b === 0) { // 곤충 병: 유리병 + 나무 뚜껑 + 잎 + 곤충 한 마리
          const c = [0x4a8fc8, 0xe8584a, 0xf2c14e, 0x6fae6a, 0x9a6c9a][(k + r * 2) % 5];
          parts.push(cyl(0.085, 0.2, x, y0 + 0.1, z, 0xdcecef, 0.085, 10), cyl(0.09, 0.04, x, y0 + 0.22, z, DARK, 0.09, 10));
          parts.push(box(0.1, 0.01, 0.04, x, y0 + 0.06, z + 0.03, 0x6fae6a), ball(0.03, x, y0 + 0.1, z + 0.06, c), box(0.1, 0.008, 0.02, x, y0 + 0.11, z + 0.07, 0xffffff));
        } else if (b === 1) { // 화석: 세운 돌판 + 크림색 소라 화석 · 앞 이름표
          parts.push(box(0.38, 0.3, 0.08, x, y0 + 0.15, z - 0.05, [0xb8b0a2, 0xa39d92, 0xc4baa8][(k + r) % 3]));
          parts.push(paint(new THREE.TorusGeometry(0.07, 0.025, 6, 12).translate(x, y0 + 0.16, z), 0xeadcb8), ball(0.025, x, y0 + 0.16, z + 0.01, 0xeadcb8));
          parts.push(box(0.14, 0.05, 0.01, x, y0 + 0.03, z + 0.2, 0xfffaf0));
        } else if (r === 1) { // 꿀단지
          parts.push(cyl(0.08, 0.16, x, y0 + 0.08, z, 0xe8a83a, 0.07, 10), cyl(0.085, 0.03, x, y0 + 0.17, z, 0xfffaf0, 0.085, 10));
        } else { // 버섯 바구니
          const c = r === 0 ? 0xc84a3a : 0x9a6c44;
          basket(parts, x, y0, z, 0.34, 0.3, 0.1);
          for (const dx of [-0.08, 0.08]) parts.push(cyl(0.02, 0.06, x + dx, y0 + 0.13, z, 0xf6ecd8, 0.02, 6), cap(0.06, x + dx, y0 + 0.15, z, c));
        }
      }
    });
    parts.push(box(0.9, 0.3, 0.04, bx, 2.28, B + 0.13, HONEY_D)); // 칸 위 그림 간판 (곤충 · 화석 · 버섯)
    if (b === 0) parts.push(ball(0.07, bx, 2.28, B + 0.17, 0x6fae6a), box(0.28, 0.02, 0.02, bx, 2.3, B + 0.17, 0x3a3a3a));
    else if (b === 1) parts.push(paint(new THREE.TorusGeometry(0.08, 0.03, 6, 12).translate(bx, 2.28, B + 0.17), 0xeadcb8));
    else parts.push(cap(0.1, bx, 2.24, B + 0.17, 0xc84a3a), box(0.04, 0.08, 0.02, bx, 2.2, B + 0.17, 0xf6ecd8));
  }

  // ── 오른쪽 뒤: 얼음 깐 생선 상자 (나무 상자 + 얼음 + 생선 셋) · 위 물고기 간판 ──
  const fx = -55.4, fz = -313.4;
  parts.push(box(1.1, 0.6, 0.62, fx, 0.4, fz, DARK), box(1.0, 0.06, 0.52, fx, 0.72, fz, 0xe8f4f8));
  for (const k of [0.3, 0.6]) parts.push(box(1.12, 0.03, 0.64, fx, 0.1 + k, fz, HONEY_D));
  fish(parts, fx - 0.3, 0.78, fz - 0.05, 0x8fb3c4, 0.3); fish(parts, fx + 0.02, 0.78, fz + 0.08, 0xd9dde0, -0.2); fish(parts, fx + 0.33, 0.78, fz - 0.06, 0xe89a6a, 0.4);
  parts.push(box(1.0, 0.3, 0.04, fx, 1.6, B + 0.12, HONEY_D));
  fish(parts, fx, 1.6, B + 0.16, 0x6fa3c4, 0);

  // ── 가운데 왼쪽: 과일 탁자 (바구니 넷, 바구니마다 한 가지 과일 · 아래 단 사과 상자) ──
  const tx = -62.0, tz = -310.2;
  parts.push(box(1.2, 0.06, 2.2, tx, 0.75, tz, HONEY), box(1.1, 0.05, 2.1, tx, 0.25, tz, HONEY_D));
  for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(box(0.08, 0.75, 0.08, tx + a * 0.55, 0.39, tz + b * 1.05, DARK));
  for (const [dx, dz, c] of [[-0.28, -0.5, 0xd9443a], [0.28, -0.5, 0xf5922a], [-0.28, 0.5, 0xc8d64a], [0.28, 0.5, 0x7d4f9a]]) { // 사과 · 귤 · 배 · 포도
    basket(parts, tx + dx, 0.78, tz + dz, 0.46, 0.8);
    const r = c === 0x7d4f9a ? 0.06 : 0.08;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 4; b++) parts.push(ball(r, tx + dx - 0.1 + a * 0.2, 0.98, tz + dz - 0.27 + b * 0.18, c));
    parts.push(ball(r, tx + dx, 1.1, tz + dz, c), box(0.16, 0.12, 0.02, tx + dx + 0.15, 1.02, tz + dz + 0.41, 0xfffaf0)); // 위 하나 · 값 쪽지
  }
  for (const dz of [-0.5, 0.5]) crateBox(parts, tx, 0.28, tz + dz);

  // ── 가운데 오른쪽: 꽃씨 봉투 진열대 (나무 판 양쪽에 봉투 줄줄이 · 위 새싹 간판) · 앞 버섯 통 ──
  const rx = -59.2, rz = -310.8;
  parts.push(box(0.12, 1.5, 1.3, rx, 0.85, rz, HONEY_D), box(0.7, 0.1, 1.4, rx, 0.15, rz, DARK));
  for (const s of [-1, 1]) for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const y = 0.5 + r * 0.28, z = rz - 0.52 + c * 0.21, col = FLOWER_C[(r * 2 + c + (s > 0 ? 1 : 0)) % FLOWER_C.length];
    parts.push(box(0.02, 0.2, 0.15, rx + s * 0.075, y, z, 0xf6ecd8), box(0.021, 0.07, 0.11, rx + s * 0.078, y + 0.03, z, col === 0xffffff ? 0xe9dcc0 : col), box(0.021, 0.03, 0.15, rx + s * 0.078, y - 0.08, z, SAGE));
  }
  parts.push(box(0.1, 0.32, 0.7, rx, 1.78, rz, HONEY_D));
  for (const s of [-1, 1]) parts.push(box(0.02, 0.12, 0.02, rx + s * 0.06, 1.75, rz, 0x5f9e4a), ball(0.05, rx + s * 0.06, 1.8, rz - 0.06, 0x6fae6a), ball(0.05, rx + s * 0.06, 1.8, rz + 0.06, 0x6fae6a));
  const mz = -309.2;
  parts.push(cyl(0.26, 0.55, rx, 0.28, mz, HONEY_D, 0.24, 14));
  for (const y of [0.12, 0.45]) parts.push(cyl(0.265, 0.04, rx, y, mz, DARK, 0.265, 14));
  for (const [dx, dz, c] of [[0, 0, 0xc84a3a], [0.12, 0.08, 0x9a6c44], [-0.12, 0.06, 0xc84a3a], [0.05, -0.13, 0xe9dcc0], [-0.1, -0.1, 0x9a6c44]]) parts.push(cyl(0.025, 0.08, rx + dx, 0.6, mz + dz, 0xf6ecd8, 0.025, 6), cap(0.075, rx + dx, 0.63, mz + dz, c));

  // ── 오른쪽 앞: 무인 계산대 (나무 계산대 위 손님 쪽(-x)을 보는 화면 · 바코드 읽개 · 바구니 놓는 판 · 카드 꽂는 곳) ──
  const { x: kx, z: kz, w: kw, d: kd } = SHOP_IN_COUNTER;
  parts.push(box(kw, 0.85, kd, kx, 0.47, kz, HONEY), box(kw + 0.12, 0.06, kd + 0.12, kx, 0.92, kz, DARK));
  for (let i = 0; i < 3; i++) parts.push(box(0.02, 0.55, 0.55, kx - kw / 2 - 0.01, 0.47, kz - 0.7 + i * 0.7, HONEY_D)); // 앞 판 셋
  // 화면: 기둥 + 비스듬한 크림 테 + 밝은 화면 (버튼 셋)
  parts.push(box(0.08, 0.3, 0.08, kx + 0.12, 1.1, kz - 0.35, 0x6b6f75));
  const scr = [box(0.06, 0.42, 0.56, 0, 0, 0, 0xf4efe4), box(0.02, 0.34, 0.48, -0.035, 0, 0, 0x9fd0c4)];
  for (let i = 0; i < 3; i++) scr.push(box(0.01, 0.06, 0.12, -0.05, -0.08, -0.15 + i * 0.15, [0x6fae6a, 0xf2c14e, 0xe8584a][i]));
  scr.push(box(0.01, 0.04, 0.3, -0.05, 0.08, 0, 0xffffff)); // 화면 글씨 자리
  for (const g of scr) parts.push(g.rotateZ(-0.3).translate(kx + 0.1, 1.45, kz - 0.35));
  parts.push(box(0.2, 0.06, 0.24, kx - 0.1, 0.98, kz - 0.35, 0x3a3d42), box(0.12, 0.01, 0.16, kx - 0.1, 1.015, kz - 0.35, 0xe8584a)); // 바코드 읽개 (빨간 불빛)
  parts.push(box(0.1, 0.12, 0.08, kx + 0.05, 1.01, kz + 0.05, 0x3a3d42), box(0.01, 0.02, 0.06, kx, 1.05, kz + 0.05, 0x6fb3d9)); // 카드 꽂는 곳
  parts.push(box(0.5, 0.03, 0.7, kx, 0.97, kz + 0.6, 0xe9e4da), box(0.52, 0.08, 0.02, kx, 1.0, kz + 0.96, DARK), box(0.52, 0.08, 0.02, kx, 1.0, kz + 0.24, DARK)); // 바구니 놓는 판
  basket(parts, kx, 0.98, kz + 0.6, 0.36, 0.3, 0.14); // 손님이 놓고 간 장바구니
  parts.push(ball(0.06, kx - 0.06, 1.18, kz + 0.55, 0xd9443a), ball(0.06, kx + 0.07, 1.18, kz + 0.66, 0xf5922a));
  // 위 '셀프' 간판: 줄 둘 + 세이지 판 + 손 그림 (흰 동그라미 + 손가락)
  for (const s of [-1, 1]) parts.push(box(0.012, 0.35, 0.012, kx, 2.33, kz + s * 0.45, 0x8a9096));
  parts.push(box(0.04, 0.32, 1.1, kx, 2.05, kz, SAGE), box(0.01, 0.06, 0.5, kx - 0.025, 2.05, kz + 0.2, 0xffffff));
  parts.push(paint(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 14).rotateZ(Math.PI / 2).translate(kx - 0.025, 2.05, kz - 0.3), 0xffffff), box(0.012, 0.1, 0.03, kx - 0.032, 2.07, kz - 0.3, SAGE));
  // 계산대 뒤 (상점 고양이 둘이 앉는 자리 · shared/cats.js CAT_POSTS.shop): 둥근 나무 의자 둘 (자리 윗면 0.65m) · 오른쪽 벽 선반 · 칠판 값표
  for (const dz of [-0.2, 0.65]) {
    parts.push(cyl(0.18, 0.06, kx + 1.0, 0.62, kz + dz, HONEY_D, 0.18, 14));
    for (const a of [0, 2.1, 4.2]) parts.push(box(0.04, 0.6, 0.04, kx + 1.0 + Math.cos(a) * 0.12, 0.3, kz + dz + Math.sin(a) * 0.12, DARK));
  }
  const wx = R - 0.32;
  for (const [y, kind] of [[1.0, 0], [1.4, 1]]) {
    parts.push(box(0.36, 0.04, 2.2, wx, y, kz, HONEY_D));
    for (let k = 0; k < 7; k++) {
      const z = kz - 0.9 + k * 0.3;
      if (kind) parts.push(box(0.2, 0.18, 0.22, wx, y + 0.11, z, [0xe9dcc0, 0xd9c19b][k % 2]), box(0.21, 0.05, 0.1, wx, y + 0.13, z, FLOWER_C[k % FLOWER_C.length]));
      else parts.push(cyl(0.07, 0.16, wx, y + 0.1, z, 0xdcecef, 0.07, 10), cyl(0.075, 0.03, wx, y + 0.19, z, DARK, 0.075, 10), ball(0.035, wx, y + 0.08, z, [0xe8a83a, 0xc84a3a, 0x6fae6a][k % 3]));
    }
  }
  parts.push(box(0.04, 0.7, 1.4, R - 0.12, 1.95, kz, DARK), box(0.03, 0.6, 1.3, R - 0.14, 1.95, kz, 0x2f3d34)); // 칠판
  for (let i = 0; i < 4; i++) parts.push(box(0.01, 0.03, 0.5 + (i % 2) * 0.3, R - 0.16, 2.15 - i * 0.13, kz - 0.25 + (i % 2) * 0.1, 0xf0ece0)); // 분필 글씨 줄
  parts.push(ball(0.04, R - 0.16, 2.15, kz + 0.45, 0xff7aa8), ball(0.04, R - 0.16, 1.89, kz + 0.45, 0xd9443a)); // 분필 그림 (꽃 · 사과)

  // ── 천장에서 늘어뜨린 따뜻한 등 (과일 탁자 위) ──
  parts.push(box(0.01, 0.4, 0.01, tx, 2.3, tz, 0x3a3a3a), cyl(0.06, 0.14, tx, 2.05, tz, 0x6b4a2e, 0.2, 14), ball(0.06, tx, 1.96, tz, 0xffe6a8));

  // ── 문 옆: 엮은 장바구니 셋 (겹쳐 쌓음) · 왼쪽 앞 구석 큰 화분 ──
  for (let i = 0; i < 3; i++) basket(parts, -63.6, 0.1 + i * 0.12, -306.6, 0.44, 0.32, 0.18);
  parts.push(paint(new THREE.TorusGeometry(0.15, 0.015, 6, 12, Math.PI).translate(-63.6, 0.56, -306.6), 0x9a7444));
  parts.push(cyl(0.2, 0.4, -65.0, 0.3, -306.5, TERRA, 0.24, 14), cyl(0.21, 0.04, -65.0, 0.5, -306.5, 0x7a5236, 0.21, 14));
  parts.push(ball(0.34, -65.0, 0.85, -306.5, 0x6fb35a), ball(0.22, -64.86, 1.12, -306.56, 0x7fc456), ball(0.18, -65.12, 1.05, -306.42, 0x8fd16a));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createShopView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(shopGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}
