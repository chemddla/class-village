// 약국 안 (화면): 깔끔한 동네 약국. 흰·연민트 타일 바닥 (문에서 계산대까지 초록 안내선) · 아래 민트 타일, 위 흰 벽 (초록 띠)
// 뒤 벽: 유리 진열창 계산대 (결제기 · 처방 봉투 · 막자사발 · 알약 쟁반 · 물약 받침 · 번호표 기계 · 종) · 그 뒤 나무 약 서랍장 위에 초록 십자 간판
//        왼쪽에 물약 유리 선반과 벽시계 · 오른쪽에 약병 선반과 거꾸로 매단 약초 다발
// 왼쪽 벽: 흰 철제 진열대 네 칸 (약 상자 · 물약 · 약병) · 위에 초록 머리판
// 오른쪽 벽: 뒤 구석 혈압계와 둥근 의자 · 위에 건강 포스터 · 대기 의자 셋 · 위에 번호 표시기 · 작은 탁자 (잡지) · 앞 구석 큰 화분
// 가운데: 층층 진열대 (물약 피라미드 · 특가 팻말) · 문 앞 십자 깔개. 자리·막힘은 shared/house.js PHARM_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PHARM_ROOM, PHARM_COUNTER } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (rBot, h, x, y, z, color, rTop = rBot, seg = 12) => paint(new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y, z), color);
const rod = (r, len, axis, x, y, z, color, seg = 8) => paint(new THREE.CylinderGeometry(r, r, len, seg).rotateX(axis === 'z' ? Math.PI / 2 : 0).rotateZ(axis === 'x' ? Math.PI / 2 : 0).translate(x, y, z), color);
const ball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 8) => paint(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).scale(sx, sy, sz).translate(x, y, z), color);
const WALL_H = 2.4;
const WHITE = 0xf7fbfa, MINT = 0xa6e0cd, MINT_D = 0x7cc9b0, GREEN = 0x22b866, STEEL = 0xd4dbe0, STEEL_D = 0x9aa6ae, GLASS = 0xcdeef5;
const WOOD = 0xc9955e, WOOD_D = 0x8a5a36, BRASS = 0xd9b44a, DARK = 0x3a4048;
const POTION = [0xe8384a, 0x4a8cff, 0xb66bff, 0x4ad08a, 0xffb84a, 0xff7ab0];
const BOXES = [0xffffff, 0xffe08a, 0xa8d8ff, 0xffc0c8, 0xc8f0d8, 0xe0d0ff, 0xffd0a0];
const ACCENT = [0x22b866, 0x4a8cff, 0xe8384a, 0xffa030, 0xb66bff];
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // 늘 같은 흩어짐
const pick = (a) => a[Math.floor(rand() * a.length)];

// 물약 병: 둥근 몸 + 유리 목 + 코르크 (밑이 y)
function potion(parts, x, y, z, c, s = 1) {
  parts.push(ball(0.05 * s, x, y + 0.05 * s, z, c, 1, 1, 1, 8), cyl(0.018 * s, 0.05 * s, x, y + 0.115 * s, z, GLASS, 0.018 * s, 6), cyl(0.021 * s, 0.022 * s, x, y + 0.15 * s, z, 0xa8784a, 0.019 * s, 6));
  parts.push(ball(0.014 * s, x - 0.02 * s, y + 0.07 * s, z + 0.035 * s, 0xffffff, 1, 1, 1, 5)); // 반짝
}
// 약병: 원통 + 색 뚜껑 + 앞 라벨 (+z)
function bottle(parts, x, y, z, cap, s = 1, body = 0xffffff) {
  parts.push(cyl(0.035 * s, 0.1 * s, x, y + 0.05 * s, z, body, 0.035 * s, 8), cyl(0.037 * s, 0.03 * s, x, y + 0.115 * s, z, cap, 0.037 * s, 8));
  parts.push(box(0.05 * s, 0.04 * s, 0.006, x, y + 0.05 * s, z + 0.035 * s, body === 0xffffff ? 0xe4f4ee : 0xf4ead8));
}
// 7칸 숫자 (번호 표시기): 판 위 한 글자. u 는 오른쪽, v 는 위로 놓는 자리를 돌려주는 put(u, v, w, h) 로 그린다
const DIGIT = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
function digit(put, n, w = 0.09, h = 0.16, t = 0.022) {
  const seg = { a: [0, h / 2, w, t], d: [0, -h / 2, w, t], g: [0, 0, w, t], b: [w / 2, h / 4, t, h / 2], c: [w / 2, -h / 4, t, h / 2], e: [-w / 2, -h / 4, t, h / 2], f: [-w / 2, h / 4, t, h / 2] };
  for (const k of DIGIT[n]) put(...seg[k]);
}

function pharmGeometry() {
  seed = 7;
  const { x: ox, z: oz, w: W, d: D } = PHARM_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const { x: cx, z: cz, w: cw, d: cd } = PHARM_COUNTER;
  const front = cz + cd / 2;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게: 끝이 보이면 하늘과 경계가 생긴다)
  // 바닥: 흰·연민트 큰 타일 (틈으로 회색 줄눈) · 문에서 계산대까지 초록 안내선과 화살표
  parts.push(box(W, 0.08, D, ox, 0.04, oz, 0xc4cccb));
  for (let i = 0; i < W / 0.5; i++) for (let k = 0; k < D / 0.5; k++) parts.push(box(0.48, 0.03, 0.48, L + 0.25 + i * 0.5, 0.095, B + 0.25 + k * 0.5, (i + k) % 2 ? 0xf6f9f8 : 0xe6f2ee));
  { const z0 = F - 0.9, z1 = front + 0.45, gx = ox + 0.7;
    parts.push(box(0.1, 0.006, z0 - z1, gx, 0.113, (z0 + z1) / 2, GREEN));
    parts.push(paint(new THREE.CircleGeometry(0.14, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(gx, 0.114, z1 - 0.05), GREEN)); }
  // 벽: 아래 1.1m 민트 타일 (가로·세로 줄눈) · 초록 띠 · 위 흰 벽 · 맨 위 몰딩 · 앞 벽은 낮게, 가운데 1.2m 문
  const wall = (len, x, z, sideways, h) => {
    const lo = Math.min(1.1, h);
    const g = [box(len, lo, 0.2, 0, 0.1 + lo / 2, 0, MINT)];
    for (let y = 0.3; y < lo - 0.05; y += 0.2) g.push(box(len, 0.012, 0.21, 0, 0.1 + y, 0, MINT_D));
    for (let a = -len / 2 + 0.2; a < len / 2 - 0.05; a += 0.2) g.push(box(0.012, lo, 0.21, a, 0.1 + lo / 2, 0, MINT_D));
    g.push(box(len + 0.02, 0.07, 0.24, 0, 0.1 + lo, 0, GREEN));
    if (h > lo) g.push(box(len, h - lo, 0.18, 0, 0.1 + lo + (h - lo) / 2, 0, WHITE), box(len + 0.02, 0.08, 0.22, 0, 0.1 + h - 0.04, 0, 0xdfe9e6));
    for (const k of g) parts.push((sideways ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.2) / 2;
  wall(side, L + side / 2, F, false, 0.5);
  wall(side, R - side / 2, F, false, 0.5);
  // 문 앞 깔개: 짙은 민트에 흰 십자
  parts.push(box(1.0, 0.02, 0.6, ox, 0.12, F - 0.45, MINT_D), box(0.3, 0.004, 0.09, ox, 0.132, F - 0.45, WHITE), box(0.09, 0.004, 0.3, ox, 0.132, F - 0.45, WHITE));

  // ── 계산대 (뒤 벽 가운데): 흰 몸통 · 민트 굽도리 · 앞면 유리 진열창 둘 (약 상자) · 가운데 초록 십자 ──
  const top = 0.95, ty = top + 0.05;
  parts.push(box(cw, top - 0.1, cd, cx, 0.1 + (top - 0.1) / 2, cz, WHITE), box(cw + 0.08, 0.05, cd + 0.08, cx, top + 0.025, cz, 0xe3ece9));
  parts.push(box(cw + 0.04, 0.08, cd + 0.04, cx, 0.14, cz, MINT_D));
  for (const s of [-1, 1]) {
    const px = cx + s * cw * 0.28, pw = cw * 0.36;
    parts.push(box(pw + 0.04, 0.56, 0.01, px, 0.6, front + 0.004, STEEL), box(pw, 0.5, 0.01, px, 0.6, front + 0.008, GLASS), box(pw, 0.012, 0.012, px, 0.6, front + 0.014, STEEL));
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) {
      const h = 0.1 + rand() * 0.08;
      parts.push(box(pw / 6.5, h, 0.008, px - pw / 2 + pw / 10 + (i * pw) / 5, 0.37 + r * 0.24 + h / 2, front + 0.016, pick(BOXES)));
    }
  }
  parts.push(box(0.3, 0.3, 0.01, cx, 0.6, front + 0.006, MINT), box(0.2, 0.065, 0.008, cx, 0.6, front + 0.013, GREEN), box(0.065, 0.2, 0.008, cx, 0.6, front + 0.014, GREEN));
  // 위: 번호표 기계 (왼쪽 끝) · 물약 받침 · 막자사발 · 알약 쟁반 · 종 · 처방 봉투 셋 · 결제기 (오른쪽 끝)
  { const x = cx - 1.3, z = cz + 0.1;
    parts.push(box(0.18, 0.24, 0.14, x, ty + 0.12, z, 0xe0484a), box(0.12, 0.05, 0.006, x, ty + 0.18, z + 0.073, DARK), box(0.07, 0.025, 0.008, x, ty + 0.18, z + 0.077, 0xff6a5a), box(0.06, 0.004, 0.06, x, ty + 0.09, z + 0.1, WHITE)); }
  { const x = cx - 0.78, z = cz - 0.08;
    parts.push(box(0.42, 0.03, 0.14, x, ty + 0.015, z, WOOD), box(0.42, 0.08, 0.02, x, ty + 0.05, z - 0.06, WOOD_D));
    for (let i = 0; i < 3; i++) potion(parts, x - 0.13 + i * 0.13, ty + 0.03, z, POTION[i], 1.05); }
  { const x = cx - 0.25, z = cz + 0.12; // 막자사발: 돌 사발 + 안 가루 + 비스듬한 막자
    parts.push(cyl(0.065, 0.09, x, ty + 0.045, z, 0xe8e4dc, 0.1, 14), cyl(0.085, 0.006, x, ty + 0.088, z, 0x8ab870, 0.085, 12));
    parts.push(paint(new THREE.CylinderGeometry(0.016, 0.022, 0.22, 6).rotateZ(-0.6).translate(x + 0.05, ty + 0.15, z), 0xd8d2c6)); }
  { const x = cx + 0.12, z = cz + 0.05; // 알약 쟁반 + 알약 · 캡슐
    parts.push(box(0.3, 0.015, 0.2, x, ty + 0.008, z, STEEL), box(0.3, 0.025, 0.01, x, ty + 0.012, z + 0.1, STEEL_D));
    for (let i = 0; i < 12; i++) parts.push(ball(0.013, x - 0.12 + rand() * 0.24, ty + 0.025, z - 0.08 + rand() * 0.16, pick([0xffffff, 0xffe08a, 0xff9aa8, 0xa8d8ff]), 1, 0.6, 1, 5));
    for (let i = 0; i < 3; i++) { const px = x - 0.08 + i * 0.07, pz = z - 0.05 + (i % 2) * 0.08; parts.push(ball(0.012, px - 0.012, ty + 0.028, pz, 0xe8384a, 1, 1, 1, 5), ball(0.012, px + 0.012, ty + 0.028, pz, WHITE, 1, 1, 1, 5)); } }
  parts.push(cyl(0.05, 0.015, cx + 0.4, ty + 0.008, cz + 0.2, BRASS), ball(0.04, cx + 0.4, ty + 0.05, cz + 0.2, 0xffd84a, 1, 0.9, 1, 8), ball(0.012, cx + 0.4, ty + 0.095, cz + 0.2, BRASS)); // 종
  for (let i = 0; i < 3; i++) { // 처방 봉투: 흰 종이 봉투 + 초록 띠 + 접은 윗단
    const x = cx + 0.62 + i * 0.13, z = cz - 0.1 + (i % 2) * 0.04, h = 0.2 + (i % 2) * 0.04;
    parts.push(box(0.12, h, 0.07, x, ty + h / 2, z, 0xfbfbf6), box(0.122, 0.03, 0.072, x, ty + h * 0.55, z, GREEN), box(0.12, 0.025, 0.05, x, ty + h + 0.012, z - 0.01, 0xe8e8e0));
  }
  { const x = cx + 1.15, z = cz; // 결제기: 받침 + 기울인 화면 + 카드 단말기
    parts.push(box(0.32, 0.06, 0.26, x, ty + 0.03, z, DARK), box(0.06, 0.12, 0.06, x, ty + 0.12, z - 0.05, DARK));
    parts.push(paint(new THREE.BoxGeometry(0.3, 0.2, 0.025).rotateX(-0.35).translate(x, ty + 0.25, z - 0.03), DARK), paint(new THREE.BoxGeometry(0.26, 0.16, 0.01).rotateX(-0.35).translate(x, ty + 0.25, z - 0.012), 0x8fdcf0));
    parts.push(box(0.08, 0.025, 0.13, x - 0.22, ty + 0.012, z + 0.15, 0x5a6068), box(0.06, 0.004, 0.05, x - 0.22, ty + 0.026, z + 0.12, 0x9fe0b0)); }

  // ── 뒤 벽 ──
  const wz = B + 0.1; // 뒤 벽 안쪽 면
  // 가운데: 나무 약 서랍장 (계산대 위로 서랍 5줄 × 8칸 · 놋 손잡이 · 흰 이름표) · 위 장식 띠
  { const sw = 3.0, sh = 1.75, sd = 0.3, sz = wz + sd / 2;
    parts.push(box(sw, sh, sd, cx, 0.1 + sh / 2, sz, WOOD_D), box(sw + 0.1, 0.06, sd + 0.05, cx, 0.1 + sh + 0.03, sz, 0x6e4528));
    const cols = 8, rows = 5, dw = sw / cols, y0 = 0.98, dh = (0.1 + sh - 0.04 - y0) / rows;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const x = cx - sw / 2 + dw / 2 + i * dw, y = y0 + dh / 2 + r * dh;
      parts.push(box(dw - 0.03, dh - 0.03, 0.02, x, y, wz + sd + 0.01, (i + r) % 3 ? WOOD : 0xd4a46c), box(0.1, 0.03, 0.004, x, y + 0.035, wz + sd + 0.022, 0xfaf4e4), ball(0.013, x, y - 0.02, wz + sd + 0.03, BRASS, 1, 1, 1, 6));
    } }
  // 서랍장 위 초록 십자 간판 (흰 판 · 연두 빛 테두리)
  { const y = 2.15;
    parts.push(box(0.52, 0.52, 0.02, cx, y, wz + 0.01, 0xc8f5d8), box(0.42, 0.42, 0.03, cx, y, wz + 0.03, WHITE));
    parts.push(box(0.34, 0.11, 0.02, cx, y, wz + 0.055, GREEN), box(0.11, 0.34, 0.021, cx, y, wz + 0.056, GREEN)); }
  // 왼쪽: 낮은 흰 수납장 + 물약 유리 선반 셋 (흰 틀 · 하늘빛 뒤판) · 위에 둥근 벽시계
  { const sx = (L + 0.65 + cx - cw / 2) / 2, sw = cx - cw / 2 - (L + 0.65) - 0.1;
    parts.push(box(sw, 0.8, 0.34, sx, 0.5, wz + 0.17, WHITE), box(sw + 0.04, 0.03, 0.36, sx, 0.915, wz + 0.18, 0xe3ece9));
    for (const s of [-1, 1]) parts.push(box(0.02, 0.7, 0.008, sx + (s * sw) / 4, 0.5, wz + 0.345, 0xdfe9e6), box(0.08, 0.02, 0.02, sx + (s * sw) / 4 - s * 0.08, 0.6, wz + 0.355, STEEL_D));
    parts.push(box(sw, 0.95, 0.03, sx, 1.55, wz + 0.015, GLASS));
    [1.12, 1.42, 1.72].forEach((y, k) => {
      parts.push(box(sw, 0.025, 0.22, sx, y, wz + 0.11, WHITE));
      const n = 6;
      for (let i = 0; i < n; i++) potion(parts, sx - sw / 2 + 0.13 + (i * (sw - 0.26)) / (n - 1), y + 0.012, wz + 0.11, POTION[(i + k * 2) % POTION.length], 0.9 + (i % 2) * 0.15);
    });
    for (const s of [-1, 1]) parts.push(box(0.03, 0.98, 0.24, sx + (s * sw) / 2, 1.55, wz + 0.12, WHITE));
    // 벽시계
    const kx = sx, ky = 2.2, kz = wz + 0.02;
    parts.push(rod(0.17, 0.04, 'z', kx, ky, kz, GREEN, 18), rod(0.15, 0.045, 'z', kx, ky, kz + 0.003, WHITE, 18));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; parts.push(box(0.012, i % 3 ? 0.018 : 0.03, 0.004, kx + Math.sin(a) * 0.125, ky + Math.cos(a) * 0.125, kz + 0.027, DARK).rotateZ(0)); }
    parts.push(paint(new THREE.BoxGeometry(0.014, 0.08, 0.004).translate(0, 0.04, 0).rotateZ(-0.9).translate(kx, ky, kz + 0.03), DARK), paint(new THREE.BoxGeometry(0.01, 0.11, 0.004).translate(0, 0.055, 0).rotateZ(1.6).translate(kx, ky, kz + 0.032), DARK), ball(0.012, kx, ky, kz + 0.034, 0xe8384a)); }
  // 오른쪽: 약병 선반 둘 · 위에 거꾸로 매단 약초 다발 (가로 막대)
  { const sx0 = cx + cw / 2 + 0.1, sx1 = R - 0.25, sx = (sx0 + sx1) / 2, sw = sx1 - sx0;
    [1.35, 1.68].forEach((y, k) => {
      parts.push(box(sw, 0.03, 0.22, sx, y, wz + 0.11, WOOD), ...[-1, 1].map((s) => box(0.03, 0.12, 0.18, sx + (s * (sw - 0.2)) / 2, y - 0.07, wz + 0.09, WOOD_D)));
      const n = 7;
      for (let i = 0; i < n; i++) bottle(parts, sx - sw / 2 + 0.1 + (i * (sw - 0.2)) / (n - 1), y + 0.015, wz + 0.12, pick(ACCENT), 0.9 + rand() * 0.3, (i + k) % 3 ? 0xffffff : 0xa0683c);
    });
    parts.push(rod(0.015, sw, 'x', sx, 2.3, wz + 0.2, WOOD_D, 6), ...[-1, 1].map((s) => box(0.03, 0.04, 0.2, sx + (s * sw) / 2, 2.3, wz + 0.1, WOOD_D)));
    [0x6fae4a, 0x9a7ad0, 0xd9b84a, 0x5f9a3e, 0xc06a8a].forEach((c, k) => {
      const x = sx - sw / 2 + 0.2 + (k * (sw - 0.4)) / 4;
      parts.push(rod(0.006, 0.06, 'y', x, 2.26, wz + 0.2, 0xd8c8a0, 4), box(0.05, 0.02, 0.05, x, 2.22, wz + 0.2, 0xd8c8a0));
      parts.push(paint(new THREE.ConeGeometry(0.07, 0.26, 7).rotateX(Math.PI).translate(x, 2.08, wz + 0.2), c));
      for (let i = 0; i < 3; i++) parts.push(ball(0.025, x + (i - 1) * 0.035, 1.97 - (i % 2) * 0.03, wz + 0.21, c, 1, 1.4, 1, 5));
    }); }

  // ── 왼쪽 벽: 흰 철제 진열대 (네 칸) · 민트 구멍판 뒤판 · 칸마다 노란 가격표 띠 · 위 초록 머리판 ──
  { const z0 = B + 0.4, z1 = F - 1.2, zc = (z0 + z1) / 2, len = z1 - z0;
    parts.push(box(0.03, 1.7, len, L + 0.115, 0.95, zc, 0xd8eee8));
    for (let a = z0 + 0.1; a < z1; a += 0.12) for (let y = 0.25; y < 1.75; y += 0.12) parts.push(box(0.004, 0.012, 0.012, L + 0.132, y, a, 0xb8d8ce));
    for (const z of [z0, zc, z1]) parts.push(box(0.56, 0.5, 0.04, L + 0.38, 0.35, z, STEEL), box(0.3, 1.3, 0.04, L + 0.25, 1.15, z, STEEL));
    [0.2, 0.6, 1.0, 1.4].forEach((y, k) => { // 아래 칸일수록 깊다 (위에서 내려다봐도 칸마다 물건이 보이게)
      const d = 0.56 - k * 0.1, sx = L + 0.1 + d / 2, fx = L + 0.1 + d; // 칸 가운데 · 앞 끝
      parts.push(box(d, 0.03, len, sx, y, zc, WHITE), box(0.012, 0.045, len, fx + 0.006, y - 0.005, zc, 0xffe27a));
      for (let z = z0 + 0.06; z < z1 - 0.1;) {
        const w = 0.12 + rand() * 0.1;
        if (k === 2) potion(parts, fx - 0.08, y + 0.015, z + w / 2, pick(POTION), 1.1);
        else if (k === 3) bottle(parts, fx - 0.06, y + 0.015, z + w / 2, pick(ACCENT), 1.1, rand() < 0.3 ? 0xa0683c : 0xffffff);
        else { const h = 0.13 + rand() * 0.14, bd = d - 0.08; parts.push(box(bd, h, w - 0.015, fx - 0.03 - bd / 2, y + 0.015 + h / 2, z + w / 2, pick(BOXES)), box(bd + 0.005, 0.03, w - 0.013, fx - 0.03 - bd / 2, y + 0.015 + h * 0.65, z + w / 2, pick(ACCENT))); }
        z += w;
      }
    });
    parts.push(box(0.3, 0.03, len, L + 0.25, 1.79, zc, STEEL), box(0.04, 0.22, 1.3, L + 0.38, 1.95, zc, GREEN));
    parts.push(box(0.01, 0.06, 0.16, L + 0.405, 1.95, zc, WHITE), box(0.01, 0.16, 0.06, L + 0.406, 1.95, zc, WHITE)); }

  // ── 오른쪽 벽 ──
  const rw = R - 0.1; // 오른쪽 벽 안쪽 면
  // 뒤 구석 혈압계: 흰 몸통 · 팔 넣는 통 (앞을 본다) · 기울인 화면 · 빨간 단추 · 앞에 둥근 의자
  { const bx = R - 0.55, bz = B + 0.6;
    parts.push(box(0.6, 0.75, 0.6, bx, 0.475, bz, WHITE), box(0.62, 0.05, 0.62, bx, 0.87, bz, MINT_D), box(0.5, 0.06, 0.02, bx, 0.6, bz + 0.305, GREEN));
    parts.push(rod(0.12, 0.38, 'z', bx, 1.02, bz + 0.05, STEEL, 14), rod(0.085, 0.385, 'z', bx, 1.02, bz + 0.05, DARK, 12));
    parts.push(paint(new THREE.BoxGeometry(0.34, 0.24, 0.05).rotateX(0.3).translate(bx, 1.2, bz - 0.2), WHITE), paint(new THREE.BoxGeometry(0.28, 0.16, 0.01).rotateX(0.3).translate(bx, 1.2, bz - 0.17), 0x8fdcf0), ball(0.025, bx + 0.2, 0.93, bz + 0.15, 0xe8384a));
    parts.push(cyl(0.18, 0.05, bx, 0.47, bz + 0.62, 0x5fb8e0, 0.18, 14), rod(0.025, 0.36, 'y', bx, 0.28, bz + 0.62, STEEL_D, 6), cyl(0.15, 0.03, bx, 0.115, bz + 0.62, STEEL_D, 0.15, 12)); }
  // 혈압계 위 건강 포스터: 흰 테 · 연민트 바탕 · 하트와 캡슐
  { const pz = B + 0.6, py = 1.75, px = rw - 0.015;
    parts.push(box(0.02, 0.6, 0.46, px, py, pz, WHITE), box(0.02, 0.52, 0.38, px - 0.006, py, pz, 0xe6f7f0));
    for (const s of [-1, 1]) parts.push(rod(0.045, 0.01, 'x', px - 0.02, py + 0.1, pz + s * 0.035, 0xe8384a, 10));
    parts.push(paint(new THREE.CircleGeometry(0.075, 3).rotateZ(-Math.PI / 2).scale(1, 0.8, 1).rotateY(-Math.PI / 2).translate(px - 0.02, py + 0.045, pz), 0xe8384a));
    parts.push(paint(new THREE.CapsuleGeometry(0.03, 0.06, 4, 8).rotateZ(Math.PI / 2).translate(px - 0.02, py - 0.12, pz), WHITE), rod(0.031, 0.045, 'z', px - 0.02, py - 0.12, pz + 0.03, 0x4a8cff, 8));
    for (let i = 0; i < 3; i++) parts.push(box(0.004, 0.012, 0.24 - i * 0.05, px - 0.018, py - 0.2 - i * 0.03, pz, 0x9ab8ae)); }
  // 대기 의자 셋 (하늘색 방석 · 등받이 · 한 줄 철제 다리) · 위에 번호 표시기 · 작은 탁자 (잡지)
  { const sx = R - 0.45, zs = [-310.5, -309.9, -309.3];
    for (const z of zs) {
      parts.push(box(0.42, 0.05, 0.44, sx, 0.47, z, 0x5fb8e0), paint(new THREE.BoxGeometry(0.05, 0.4, 0.42).rotateZ(-0.12).translate(rw - 0.08, 0.72, z), 0x5fb8e0));
    }
    parts.push(box(0.06, 0.06, 1.85, sx, 0.4, -309.9, STEEL_D), box(0.04, 0.3, 0.04, rw - 0.09, 0.55, -309.9, STEEL_D));
    for (const z of [-310.75, -309.05]) parts.push(box(0.05, 0.3, 0.05, sx, 0.25, z, STEEL_D), box(0.42, 0.03, 0.06, sx, 0.115, z, STEEL_D));
    // 번호 표시기: 검은 판 · 빨간 숫자 07 · 위 초록 띠
    const dx = rw - 0.02, dy = 1.85, dz = -309.9;
    parts.push(box(0.04, 0.32, 0.6, dx, dy, dz, DARK), box(0.045, 0.05, 0.6, dx, dy + 0.18, dz, GREEN));
    [0, 7].forEach((n, k) => digit((u, v, w, h) => parts.push(box(0.01, h, w, dx - 0.025, dy - 0.01 + v, dz - 0.09 + k * 0.18 + u, 0xff4a3a)), n));
    // 작은 탁자 (흰 둥근 상판 · 다리 하나) + 잡지 둘
    const tx = sx, tz = -308.45;
    parts.push(cyl(0.22, 0.03, tx, 0.52, tz, WHITE, 0.22, 16), rod(0.025, 0.4, 'y', tx, 0.31, tz, STEEL_D, 6), cyl(0.15, 0.02, tx, 0.115, tz, STEEL_D, 0.15, 12));
    parts.push(paint(new THREE.BoxGeometry(0.16, 0.012, 0.22).rotateY(0.3).translate(tx - 0.03, 0.542, tz), 0xffd0a0), paint(new THREE.BoxGeometry(0.16, 0.012, 0.22).rotateY(-0.2).translate(tx + 0.03, 0.555, tz + 0.02), 0xa8d8ff)); }
  // 앞 오른쪽 구석 큰 잎 화분
  { const px = R - 0.5, pz = F - 0.5;
    parts.push(cyl(0.16, 0.36, px, 0.28, pz, WHITE, 0.21, 14), cyl(0.22, 0.04, px, 0.46, pz, 0xe3ece9, 0.22, 14), cyl(0.19, 0.01, px, 0.475, pz, 0x6b4a30, 0.19, 12));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, r = 0.1 + (i % 3) * 0.05, h = 0.7 + (i % 4) * 0.16; parts.push(rod(0.012, h - 0.42, 'y', px + Math.cos(a) * r * 0.4, 0.46 + (h - 0.42) / 2, pz + Math.sin(a) * r * 0.4, 0x5f9e4a, 5), ball(0.14, px + Math.cos(a) * r, h, pz + Math.sin(a) * r, i % 2 ? 0x4f9a48 : 0x63b05a, 1, 0.22, 0.7, 8)); } }

  // ── 가운데: 층층 진열대 (흰 몸통 · 민트 굽도리) · 물약 피라미드 · 특가 팻말 ──
  { const ix = ox - 1.0, iz = oz + 0.2, h = 0.6;
    parts.push(box(1.1, h - 0.1, 0.7, ix, 0.1 + (h - 0.1) / 2, iz, WHITE), box(1.12, 0.07, 0.72, ix, 0.135, iz, MINT_D));
    parts.push(box(0.85, 0.12, 0.45, ix, h + 0.06, iz, WHITE), box(0.55, 0.12, 0.22, ix, h + 0.18, iz, WHITE));
    for (const s of [-1, 1]) parts.push(box(0.6, 0.06, 0.01, ix, 0.4, iz + s * 0.355, GREEN));
    for (let i = 0; i < 7; i++) { potion(parts, ix - 0.48 + i * 0.16, h, iz + 0.3, POTION[i % 3 === 0 ? 0 : i % 3], 1); potion(parts, ix - 0.48 + i * 0.16, h, iz - 0.3, POTION[(i + 1) % POTION.length], 1); }
    for (let i = 0; i < 5; i++) potion(parts, ix - 0.32 + i * 0.16, h + 0.12, iz + 0.15, i % 2 ? 0xff7ab0 : 0xe8384a, 1);
    for (let i = 0; i < 3; i++) potion(parts, ix - 0.18 + i * 0.18, h + 0.24, iz, [0x4a8cff, 0xe8384a, 0xb66bff][i], i === 1 ? 1.6 : 1.15);
    parts.push(rod(0.01, 0.4, 'y', ix + 0.45, h + 0.2, iz - 0.15, STEEL_D, 5), box(0.24, 0.14, 0.012, ix + 0.45, h + 0.45, iz - 0.15, 0xff5a5a), box(0.18, 0.025, 0.014, ix + 0.45, h + 0.47, iz - 0.15, WHITE), box(0.12, 0.02, 0.014, ix + 0.45, h + 0.42, iz - 0.15, 0xfff0a0)); }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createPharmView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(pharmGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}
