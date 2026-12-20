// 꽃집 안 (화면): 아기자기한 꽃 가게. 체크무늬 테라코타 바닥 · 아래 세이지 판자, 위 연분홍 벽 (흰 몰딩)
// 뒤 벽: 계산대 (포장지 두루마리 · 리본 실패 · 만들던 꽃다발 · 금전함 · 종) · 그 뒤 화분 선반과 꽃 그림 칠판 · 파스텔 깃발 줄과 꼬마전구 · 양쪽 구석 매단 화분
// 왼쪽 벽: 층층 단 위 꽃 양동이 (색마다) · 위에 눌러 말린 꽃 액자 둘 · 앞에 물뿌리개
// 오른쪽 벽: 창 (꽃 상자) 아래 찻상과 의자 둘 (찻주전자·잔) · 뒤 구석 사다리 선반 (다육이·작은 화분) · 앞 구석 큰 잎 화분
// 가운데: 둥근 진열 탁자 (큰 꽃병 + 작은 화분) · 바닥에 떨어진 꽃잎 · 문 앞 꽃 깔개. 자리·막힘은 shared/house.js FLOWER_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLOWER_ROOM, FLOWER_COUNTER } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (rBot, h, x, y, z, color, rTop = rBot, seg = 12) => paint(new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y, z), color);
const rod = (r, len, axis, x, y, z, color, seg = 8) => paint(new THREE.CylinderGeometry(r, r, len, seg).rotateX(axis === 'z' ? Math.PI / 2 : 0).rotateZ(axis === 'x' ? Math.PI / 2 : 0).translate(x, y, z), color);
const ball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 8) => paint(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).scale(sx, sy, sz).translate(x, y, z), color);
const WALL_H = 2.4;
const WOOD = 0xc79a62, WOOD_D = 0x8a5a36, SAGE = 0x9cc6a4, SAGE_D = 0x7fae8a, BLUSH = 0xfbe3e0, MOLD = 0xfffaf0;
const TERRA = 0xd98d64, TERRA_D = 0xb9714c, ZINC = 0xb8c4cc, ZINC_D = 0x95a3ad, KRAFT = 0xd8b48a, STEM = 0x5f9e4a, LEAF = 0x79b85a;
const BLOOMS = [0xff8fb1, 0xffd24a, 0xffffff, 0xc4a3f0, 0xf0605a, 0xffa65a, 0x8fb8ff, 0xffb8d0];
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // 늘 같은 흩어짐

// 꽃 한 다발: 밑 (x, y, z) 에서 줄기 n 개가 퍼져 올라가 끝에 꽃송이 (가운데 노란 점) · 잎 몇 장
function bunch(parts, x, y, z, color, n = 7, spread = 0.12, h = 0.28) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(), r = spread * (0.3 + rand() * 0.7), hh = h * (0.8 + rand() * 0.35);
    const tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r;
    const d = new THREE.Vector3(tx - x, hh, tz - z);
    parts.push(paint(new THREE.CylinderGeometry(0.008, 0.008, d.length(), 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((x + tx) / 2, y + hh / 2, (z + tz) / 2), STEM));
    const c = Array.isArray(color) ? color[i % color.length] : color;
    parts.push(ball(0.045 + rand() * 0.015, tx, y + hh, tz, c, 1, 0.7, 1, 7));
    if (c !== 0xffd24a) parts.push(ball(0.016, tx, y + hh + 0.025, tz, 0xffd24a, 1, 0.6, 1, 5));
  }
  for (let i = 0; i < 3; i++) { const a = rand() * Math.PI * 2; parts.push(ball(0.05, x + Math.cos(a) * 0.06, y + h * 0.45, z + Math.sin(a) * 0.06, LEAF, 1, 0.3, 0.55, 6)); }
}
// 화분: 테라코타 (아래가 좁다) · 테두리 · 흙 · 위에 식물 (kind: 'flower' 꽃 · 'succ' 다육이 · 'leaf' 둥근 잎)
function pot(parts, x, y, z, s = 1, kind = 'flower', color = BLOOMS[0], potColor = TERRA) {
  const r = 0.09 * s, h = 0.14 * s;
  parts.push(cyl(r * 0.75, h, x, y + h / 2, z, potColor, r), cyl(r * 1.08, 0.035 * s, x, y + h, z, potColor === TERRA ? TERRA_D : potColor, r * 1.08), cyl(r * 0.95, 0.01, x, y + h + 0.012, z, 0x6b4a30, r * 0.95));
  const top = y + h + 0.01;
  if (kind === 'flower') bunch(parts, x, top, z, color, 5, 0.06 * s, 0.16 * s);
  else if (kind === 'succ') { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push(paint(new THREE.ConeGeometry(0.025 * s, 0.07 * s, 5).rotateZ(Math.cos(a) * 0.6).rotateX(-Math.sin(a) * 0.6).translate(x + Math.cos(a) * 0.035 * s, top + 0.03 * s, z + Math.sin(a) * 0.035 * s), i % 2 ? 0x8cc7a0 : 0x6fb08a)); } parts.push(ball(0.03 * s, x, top + 0.03 * s, z, 0xa6d8b4, 1, 0.8, 1, 6)); }
  else for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; parts.push(ball(0.06 * s, x + Math.cos(a) * 0.05 * s, top + 0.07 * s + (i % 2) * 0.03 * s, z + Math.sin(a) * 0.05 * s, i % 2 ? LEAF : 0x5fa443, 1, 0.45, 1, 6)); }
}
// 꽃 양동이: 아연 통 (손잡이 귀) + 꽃 한 다발
function bucket(parts, x, y, z, color) {
  parts.push(cyl(0.085, 0.2, x, y + 0.1, z, ZINC, 0.1), cyl(0.104, 0.02, x, y + 0.2, z, ZINC_D, 0.104));
  for (const s of [-1, 1]) parts.push(box(0.02, 0.04, 0.015, x + s * 0.1, y + 0.16, z, ZINC_D));
  bunch(parts, x, y + 0.19, z, color, 9, 0.08, 0.26);
}

function flowerGeometry() {
  seed = 11;
  const { x: ox, z: oz, w: W, d: D } = FLOWER_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게: 끝이 보이면 하늘과 경계가 생긴다)
  // 바닥: 크림·테라코타 체크 타일 (틈으로 어두운 줄눈)
  parts.push(box(W, 0.08, D, ox, 0.04, oz, 0xc9b49a));
  for (let i = 0; i < W / 0.5; i++) for (let k = 0; k < D / 0.5; k++) parts.push(box(0.47, 0.03, 0.47, L + 0.25 + i * 0.5, 0.095, B + 0.25 + k * 0.5, (i + k) % 2 ? 0xf7ecd9 : 0xe8a882));
  // 벽: 아래 1m 세이지 판자 (세로 이음매 · 위 띠) · 위 연분홍 + 흰 작은 점 · 맨 위 흰 몰딩 · 앞 벽은 낮게, 가운데 1.2m 문
  const wall = (len, x, z, side, h, inSide) => {
    const lo = Math.min(1.0, h);
    const g = [box(len, lo, 0.2, 0, 0.1 + lo / 2, 0, SAGE)];
    for (let a = -len / 2 + 0.2; a < len / 2; a += 0.25) g.push(box(0.015, lo - 0.08, 0.215, a, 0.1 + lo / 2, 0, SAGE_D));
    g.push(box(len + 0.02, 0.06, 0.24, 0, 0.1 + lo, 0, MOLD));
    if (h > lo) {
      g.push(box(len, h - lo, 0.18, 0, 0.1 + lo + (h - lo) / 2, 0, BLUSH), box(len + 0.02, 0.08, 0.22, 0, 0.1 + h - 0.04, 0, MOLD));
      for (let a = -len / 2 + 0.2, row = 0; a < len / 2 - 0.1; a += 0.3, row++) for (let y = lo + 0.25 + (row % 2) * 0.15; y < h - 0.15; y += 0.3) g.push(paint(new THREE.CircleGeometry(0.022, 6).rotateY(inSide > 0 ? 0 : Math.PI).translate(a, 0.1 + y, inSide * 0.092), row % 3 ? 0xffffff : 0xf7b6c2));
    }
    for (const k of g) parts.push((side ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H, 1);
  wall(D, L, oz, true, WALL_H, 1);
  wall(D, R, oz, true, WALL_H, -1);
  const side = (W - 1.2) / 2;
  wall(side, L + side / 2, F, false, 0.5, -1);
  wall(side, R - side / 2, F, false, 0.5, -1);
  // 문 앞 둥근 깔개: 연두 바탕에 꽃 한 송이
  parts.push(paint(new THREE.CylinderGeometry(0.55, 0.55, 0.03, 20).scale(1, 1, 0.6).translate(ox, 0.125, F - 0.4), 0xcfe8b8));
  for (let a = 0; a < 5; a++) parts.push(paint(new THREE.CircleGeometry(0.08, 8).rotateX(-Math.PI / 2).translate(ox + Math.cos(a * 1.257) * 0.1, 0.142, F - 0.4 + Math.sin(a * 1.257) * 0.07), 0xff8fb1));
  parts.push(paint(new THREE.CircleGeometry(0.05, 8).rotateX(-Math.PI / 2).translate(ox, 0.143, F - 0.4), 0xffd24a));

  // ── 계산대 (뒤 벽 가운데): 세이지 앞판 (판자 셋) · 나무 상판 ──
  const { x: cx, z: cz, w: cw, d: cd } = FLOWER_COUNTER;
  const top = 0.95, front = cz + cd / 2;
  parts.push(box(cw, top - 0.1, cd, cx, 0.1 + (top - 0.1) / 2, cz, SAGE), box(cw + 0.08, 0.06, cd + 0.08, cx, top + 0.03, cz, WOOD));
  for (const t of [-1, 0, 1]) parts.push(box(cw / 3 - 0.1, top - 0.35, 0.02, cx + t * (cw / 3), 0.1 + (top - 0.1) / 2, front + 0.005, SAGE_D), box(cw / 3 - 0.16, top - 0.41, 0.02, cx + t * (cw / 3), 0.1 + (top - 0.1) / 2, front + 0.012, SAGE));
  parts.push(box(cw + 0.04, 0.08, cd + 0.04, cx, 0.14, cz, WOOD_D)); // 굽도리
  const ty = top + 0.06;
  // 위: 포장지 두루마리 둘 (크라프트 · 분홍) · 리본 실패 셋 · 만들던 꽃다발 (고깔 종이) · 금전함 · 종 · 작은 꽃병
  for (const [dz, c] of [[-0.12, KRAFT], [0.08, 0xf7c6d4]]) parts.push(rod(0.06, 0.5, 'x', cx - 0.75, ty + 0.06, cz + dz, c, 10), rod(0.02, 0.54, 'x', cx - 0.75, ty + 0.06, cz + dz, WOOD_D, 6));
  parts.push(box(0.4, 0.004, 0.3, cx - 0.42, ty + 0.002, cz + 0.12, 0xf7c6d4)); // 펼친 포장지
  [0xf0605a, 0xc4a3f0, 0x8fd0c0].forEach((c, i) => parts.push(cyl(0.045, 0.05, cx - 0.2 + i * 0.12, ty + 0.025, cz - 0.2, c, 0.045, 10), cyl(0.02, 0.055, cx - 0.2 + i * 0.12, ty + 0.028, cz - 0.2, MOLD, 0.02, 6)));
  { const bx = cx + 0.05, bz = cz + 0.08; // 꽃다발: 눕힌 고깔 종이 + 꽃
    parts.push(paint(new THREE.ConeGeometry(0.13, 0.42, 10, 1, true).rotateZ(Math.PI / 2 - 0.1).translate(bx, ty + 0.1, bz), KRAFT));
    for (let i = 0; i < 6; i++) parts.push(ball(0.05, bx - 0.2 + (i % 2) * 0.04, ty + 0.1 + ((i % 3) - 1) * 0.06, bz + (Math.floor(i / 3) - 0.5) * 0.07, BLOOMS[(i * 3) % BLOOMS.length], 1, 0.8, 1, 7));
    parts.push(box(0.04, 0.03, 0.1, bx + 0.02, ty + 0.1, bz, 0xf0605a)); }
  parts.push(box(0.3, 0.16, 0.22, cx + 0.55, ty + 0.08, cz - 0.05, 0xf4d9a8), box(0.26, 0.04, 0.12, cx + 0.55, ty + 0.18, cz - 0.1, 0xe0b878), box(0.1, 0.06, 0.02, cx + 0.55, ty + 0.12, cz + 0.06, 0x7a6248)); // 금전함
  parts.push(cyl(0.05, 0.015, cx + 0.88, ty + 0.008, cz + 0.12, 0xd9b44a), ball(0.04, cx + 0.88, ty + 0.05, cz + 0.12, 0xffd84a, 1, 0.9, 1, 8), ball(0.012, cx + 0.88, ty + 0.095, cz + 0.12, 0xd9b44a)); // 종
  parts.push(cyl(0.035, 0.14, cx + 0.3, ty + 0.07, cz + 0.18, 0xbfe3ef, 0.03, 10)); bunch(parts, cx + 0.3, ty + 0.13, cz + 0.18, [0xffb8d0, 0xffffff], 4, 0.04, 0.14); // 작은 꽃병
  // 뒤 벽: 화분 선반 두 줄 (계산대 위) · 가운데 꽃 그림 칠판 (나무 테 · 분필 꽃과 하트)
  for (const [y, n] of [[1.45, 6], [1.85, 5]]) {
    parts.push(box(2.3, 0.05, 0.25, cx, y, B + 0.22, WOOD), ...[-1, 1].map((s) => box(0.04, 0.14, 0.2, cx + s * 1.0, y - 0.09, B + 0.2, WOOD_D)));
    for (let i = 0; i < n; i++) { const x = cx - 1.0 + 0.1 + (i * 1.8) / (n - 1); if (Math.abs(x - cx) < 0.45 && y > 1.6) continue; pot(parts, x, y + 0.025, B + 0.22, 0.7, ['flower', 'succ', 'leaf'][i % 3], BLOOMS[(i * 2 + (y > 1.6 ? 1 : 0)) % BLOOMS.length], i % 2 ? TERRA : 0xf4efe6); }
  }
  { const by = 1.98, bz = B + 0.115; // 칠판 (위 줄 선반 가운데 빈 자리 위)
    parts.push(box(0.84, 0.54, 0.03, cx, by, bz, WOOD_D), box(0.74, 0.44, 0.02, cx, by, bz + 0.015, 0x3f5a48));
    for (let a = 0; a < 5; a++) parts.push(paint(new THREE.CircleGeometry(0.035, 6).translate(cx - 0.18 + Math.cos(a * 1.257) * 0.05, by + 0.05 + Math.sin(a * 1.257) * 0.05, bz + 0.027), 0xffffff));
    parts.push(paint(new THREE.CircleGeometry(0.025, 6).translate(cx - 0.18, by + 0.05, bz + 0.028), 0xffe680), box(0.012, 0.14, 0.004, cx - 0.18, by - 0.07, bz + 0.027, 0xd8f0d0));
    for (const s of [-1, 1]) parts.push(paint(new THREE.CircleGeometry(0.03, 8).translate(cx + 0.15 + s * 0.025, by + 0.04, bz + 0.027), 0xffb0c0));
    parts.push(paint(new THREE.CircleGeometry(0.04, 3).rotateZ(-Math.PI / 2).translate(cx + 0.15, by + 0.01, bz + 0.027), 0xffb0c0));
    for (let i = 0; i < 4; i++) parts.push(box(0.06, 0.008, 0.004, cx - 0.1 + i * 0.08, by - 0.14, bz + 0.027, 0xffffff)); }
  // 파스텔 깃발 줄과 꼬마전구: 뒤 벽 위를 가로질러 두 번 처진다
  const PASTEL = [0xffb8d0, 0xfff0a0, 0xb8e8d0, 0xc8c0f0, 0xffd0a8];
  const sagY = (t) => 2.3 - 0.18 * Math.sin(Math.PI * ((t * 2) % 1));
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, x = L + 0.2 + t * (W - 0.4), y = sagY(t);
    if (i < 24) { const x2 = L + 0.2 + ((i + 1) / 24) * (W - 0.4), y2 = sagY((i + 1) / 24); parts.push(box(Math.hypot(x2 - x, y2 - y), 0.01, 0.01, (x + x2) / 2, (y + y2) / 2, B + 0.14, 0xf2ead6).rotateZ(0)); }
    if (i % 2 === 1) parts.push(paint(new THREE.CircleGeometry(0.11, 3).rotateZ(-Math.PI / 2).scale(0.9, 1.3, 1).translate(x, y - 0.1, B + 0.15), PASTEL[(i >> 1) % PASTEL.length]));
    else parts.push(ball(0.03, x, y - 0.03, B + 0.16, 0xfff0b0, 1, 1.2, 1, 6));
  }
  // 뒤 양쪽 구석 매단 화분: 벽 받침 + 줄 셋 + 화분 + 늘어진 덩굴
  for (const s of [-1, 1]) {
    const hx = s < 0 ? L + 0.45 : R - 0.45, hz = B + 0.4, hy = 1.75;
    parts.push(box(0.05, 0.05, 0.42, hx, 2.15, B + 0.21, WOOD_D));
    for (const a of [0, 2.1, 4.2]) parts.push(rod(0.005, 0.32, 'y', hx + Math.cos(a) * 0.06, hy + 0.3, hz + Math.sin(a) * 0.06, 0xf2ead6, 4));
    parts.push(cyl(0.08, 0.13, hx, hy + 0.07, hz, 0xf4efe6, 0.1));
    for (let k = 0; k < 7; k++) { const a = rand() * Math.PI * 2; parts.push(ball(0.045, hx + Math.cos(a) * 0.08, hy + 0.12 - k * 0.07 * rand(), hz + Math.sin(a) * 0.08, k % 2 ? LEAF : 0x5fa443, 1, 0.6, 1, 6)); }
    for (const a of [0.5, 2.6, 4.4]) for (let k = 0; k < 5; k++) parts.push(ball(0.03, hx + Math.cos(a) * 0.1, hy - 0.02 - k * 0.09, hz + Math.sin(a) * 0.1, k % 2 ? LEAF : 0x6fae4a, 1, 0.7, 1, 5));
    if (s > 0) for (const a of [1.2, 3.5]) parts.push(ball(0.03, hx + Math.cos(a) * 0.09, hy + 0.14, hz + Math.sin(a) * 0.09, 0xff8fb1, 1, 0.7, 1, 6));
  }

  // ── 왼쪽 벽: 층층 단 셋 (벽 쪽이 높다) · 단마다 꽃 양동이 ──
  { const z0 = -310.8, len = 2.5;
    [[L + 0.75, 0.3], [L + 0.5, 0.6], [L + 0.25, 0.9]].forEach(([x, y], k) => {
      parts.push(box(0.28, 0.05, len, x, 0.1 + y, z0, WOOD), box(0.26, y, 0.05, x, 0.1 + y / 2, z0 - len / 2 + 0.05, WOOD_D), box(0.26, y, 0.05, x, 0.1 + y / 2, z0 + len / 2 - 0.05, WOOD_D));
      for (let i = 0; i < 4; i++) bucket(parts, x, 0.125 + y, z0 - len / 2 + 0.33 + i * 0.6, BLOOMS[(i + k * 3) % BLOOMS.length]);
    });
    // 위: 눌러 말린 꽃 액자 둘 (흰 테 · 크림 바탕 · 줄기와 꽃)
    for (const [z, c] of [[-311.4, 0xff8fb1], [-310.2, 0xc4a3f0]]) {
      const x = L + 0.11;
      parts.push(box(0.03, 0.5, 0.4, x, 1.75, z, MOLD), box(0.02, 0.42, 0.32, x + 0.012, 1.75, z, 0xfbf3e2), box(0.004, 0.22, 0.012, x + 0.024, 1.68, z, STEM));
      for (let a = 0; a < 5; a++) parts.push(paint(new THREE.CircleGeometry(0.03, 6).rotateY(Math.PI / 2).translate(x + 0.025, 1.83 + Math.sin(a * 1.257) * 0.04, z + Math.cos(a * 1.257) * 0.04), c));
      parts.push(paint(new THREE.CircleGeometry(0.05, 6).rotateY(Math.PI / 2).scale(1, 0.5, 1).translate(x + 0.025, 1.68, z + 0.04), LEAF));
    } }
  // 단 앞 물뿌리개 (민트) · 바닥에 떨어진 꽃잎
  { const wx = L + 1.25, wz = -309.25;
    parts.push(cyl(0.1, 0.18, wx, 0.19, wz, 0x8fd0c0, 0.09), cyl(0.06, 0.03, wx, 0.29, wz, 0x6fb0a0), paint(new THREE.TorusGeometry(0.07, 0.012, 4, 10, Math.PI).translate(wx, 0.28, wz), 0x6fb0a0));
    parts.push(paint(new THREE.CylinderGeometry(0.012, 0.02, 0.22, 6).rotateZ(-0.9).translate(wx + 0.17, 0.25, wz), 0x8fd0c0), cyl(0.028, 0.02, wx + 0.26, 0.31, wz, 0x6fb0a0)); }
  for (let i = 0; i < 26; i++) {
    const near = i < 14, x = near ? L + 1.15 + rand() * 0.6 : ox - 1 + rand() * 2, z = near ? -312 + rand() * 2.4 : -311.7 + rand() * 0.5;
    parts.push(paint(new THREE.CircleGeometry(0.025 + rand() * 0.015, 5).rotateX(-Math.PI / 2).scale(1, 1, 0.6).rotateY(rand() * 3).translate(x, 0.112, z), BLOOMS[Math.floor(rand() * BLOOMS.length)]));
  }

  // ── 오른쪽 벽: 창 (흰 틀 · 하늘빛 유리 · 십자 살 · 꽃 상자) ──
  { const wx = R - 0.1, z = -309.4;
    parts.push(box(0.06, 0.85, 1.25, wx, 1.7, z, MOLD), box(0.04, 0.72, 1.1, wx - 0.02, 1.7, z, 0xcfeefa));
    parts.push(box(0.05, 0.72, 0.05, wx - 0.04, 1.7, z, MOLD), box(0.05, 0.05, 1.1, wx - 0.04, 1.7, z, MOLD));
    parts.push(box(0.2, 0.16, 1.15, wx - 0.12, 1.2, z, 0xf0a0a8), box(0.22, 0.03, 1.19, wx - 0.12, 1.29, z, 0xe08890)); // 꽃 상자
    for (let i = 0; i < 6; i++) bunch(parts, wx - 0.12, 1.28, z - 0.48 + i * 0.19, BLOOMS[(i * 5 + 1) % BLOOMS.length], 3, 0.04, 0.15);
    for (const s of [-1, 1]) parts.push(box(0.04, 0.8, 0.12, wx - 0.05, 1.7, z + s * 0.72, 0xf7c6d4)); } // 커튼 묶음
  // 창 아래 찻상 (둥근 흰 상판 · 다리 하나) + 의자 둘 · 찻주전자 · 잔 둘 · 작은 꽃병
  { const tx = 16.6, tz = -309.4, th = 0.72;
    parts.push(cyl(0.38, 0.04, tx, th, tz, MOLD, 0.38, 18), cyl(0.04, th - 0.1, tx, 0.1 + (th - 0.1) / 2, tz, 0xd8d0c4, 0.04, 8), cyl(0.2, 0.03, tx, 0.115, tz, 0xd8d0c4, 0.2, 12));
    for (const dz of [-0.62, 0.62]) { // 의자: 둥근 방석 + 다리 넷 + 둥근 등받이
      const sz = tz + dz, back = dz < 0 ? -1 : 1;
      parts.push(cyl(0.17, 0.05, tx, 0.47, sz, 0xf7c6d4, 0.17, 12));
      for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) parts.push(rod(0.015, 0.36, 'y', tx + a * 0.11, 0.28, sz + b * 0.11, MOLD, 6));
      parts.push(paint(new THREE.TorusGeometry(0.14, 0.018, 5, 12, Math.PI).translate(tx, 0.5, sz + back * 0.15), MOLD), box(0.26, 0.15, 0.02, tx, 0.62, sz + back * 0.15, MOLD));
    }
    const y = th + 0.02;
    parts.push(ball(0.08, tx - 0.08, y + 0.07, tz - 0.05, 0xffffff, 1, 0.85, 1, 10), ball(0.03, tx - 0.08, y + 0.15, tz - 0.05, 0xff8fb1), paint(new THREE.CylinderGeometry(0.008, 0.016, 0.1, 5).rotateX(-0.8).translate(tx - 0.08, y + 0.08, tz + 0.05), 0xffffff), paint(new THREE.TorusGeometry(0.035, 0.01, 4, 8).rotateY(Math.PI / 2).translate(tx - 0.08, y + 0.08, tz - 0.14), 0xffffff)); // 찻주전자
    for (const [dx, dz] of [[0.14, 0.1], [0.12, -0.18]]) parts.push(cyl(0.032, 0.05, tx + dx, y + 0.025, tz + dz, 0xffffff, 0.038, 8), cyl(0.05, 0.008, tx + dx, y + 0.004, tz + dz, 0xffd0dc, 0.05, 10));
    parts.push(cyl(0.03, 0.1, tx + 0.02, y + 0.05, tz + 0.22, 0xbfe3ef, 0.025, 8)); bunch(parts, tx + 0.02, y + 0.09, tz + 0.22, [0xffd24a, 0xffffff], 3, 0.03, 0.1); }
  // 오른쪽 뒤 구석 사다리 선반: 비스듬한 다리 둘 + 판 셋 (아래가 깊다) · 다육이·작은 화분·꽃씨 봉투
  { const sx = 17.05, sz = -311.9;
    for (const dz of [-0.6, 0.6]) parts.push(paint(new THREE.BoxGeometry(0.04, 1.65, 0.04).rotateZ(-0.2).translate(sx - 0.08, 0.92, sz + dz), WOOD));
    [[0.4, 0.48], [0.85, 0.38], [1.3, 0.28]].forEach(([y, d], k) => {
      const x = R - 0.12 - d / 2;
      parts.push(box(d, 0.035, 1.22, x, y, sz, WOOD_D === 0 ? WOOD : 0xdab486));
      for (let i = 0; i < 3; i++) pot(parts, x, y + 0.02, sz - 0.4 + i * 0.4, 0.65, ['succ', 'flower', 'leaf'][(i + k) % 3], BLOOMS[(i + k * 2 + 3) % BLOOMS.length], (i + k) % 2 ? TERRA : 0xf4efe6);
    });
    for (let i = 0; i < 3; i++) parts.push(box(0.1, 0.13, 0.01, sx + 0.2, 0.2 + 0.07, sz - 0.4 + i * 0.25, [0xffe08a, 0xffb8d0, 0xb8e8d0][i]).rotateZ(0)); } // 꽃씨 봉투 (아래 판에 기대)
  // 앞 오른쪽 구석 큰 잎 화분 (둥근 흰 화분 · 큰 잎 여러 장)
  { const px = 17.0, pz = -307.5;
    parts.push(cyl(0.18, 0.4, px, 0.3, pz, 0xf4efe6, 0.24, 14), cyl(0.25, 0.04, px, 0.5, pz, 0xe8e0d2, 0.25, 14), cyl(0.22, 0.01, px, 0.515, pz, 0x6b4a30, 0.22, 12));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, r = 0.12 + (i % 3) * 0.06, h = 0.75 + (i % 4) * 0.18; parts.push(rod(0.012, h - 0.45, 'y', px + Math.cos(a) * r * 0.4, 0.5 + (h - 0.45) / 2, pz + Math.sin(a) * r * 0.4, STEM, 5), ball(0.16, px + Math.cos(a) * r, h, pz + Math.sin(a) * r, i % 2 ? 0x4f9a48 : 0x63b05a, 1, 0.22, 0.7, 8).rotateY(0)); } }
  // 가운데 둥근 진열 탁자: 나무 상판 + 다리 넷 + 아래 판 · 큰 꽃병 (가득 꽂은 꽃) · 작은 화분 넷 · 아래 판에 바구니
  { const tx = 13.3, tz = -309.9, th = 0.7;
    parts.push(cyl(0.5, 0.05, tx, th, tz, WOOD, 0.5, 20), cyl(0.52, 0.02, tx, th - 0.035, tz, WOOD_D, 0.52, 20), cyl(0.38, 0.03, tx, 0.3, tz, WOOD, 0.38, 16));
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; parts.push(rod(0.03, th - 0.1, 'y', tx + Math.cos(a) * 0.38, 0.1 + (th - 0.1) / 2, tz + Math.sin(a) * 0.38, WOOD_D, 6)); }
    const y = th + 0.025;
    parts.push(cyl(0.08, 0.3, tx, y + 0.15, tz, 0x9fd0e8, 0.06, 12), cyl(0.07, 0.03, tx, y + 0.31, tz, 0x7fb8d4, 0.07, 12));
    bunch(parts, tx, y + 0.3, tz, BLOOMS, 16, 0.2, 0.32);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; pot(parts, tx + Math.cos(a) * 0.33, y, tz + Math.sin(a) * 0.33, 0.6, i % 2 ? 'succ' : 'flower', BLOOMS[(i * 3 + 2) % BLOOMS.length], i % 2 ? 0xf4efe6 : TERRA); }
    parts.push(cyl(0.16, 0.14, tx + 0.05, 0.39, tz, 0xd0a060, 0.19, 12), paint(new THREE.TorusGeometry(0.13, 0.012, 4, 12, Math.PI).translate(tx + 0.05, 0.48, tz), 0xb08040)); // 바구니
    for (let i = 0; i < 4; i++) parts.push(ball(0.05, tx + 0.05 + (i - 1.5) * 0.06, 0.48, tz + (i % 2) * 0.05 - 0.02, [0xff8fb1, 0xffd24a, 0xffffff, 0xc4a3f0][i], 1, 0.8, 1, 6)); }
  // 문 옆 작은 나무 상자 둘 (꽃 화분 담아 둔 것) · 앞 왼쪽 벽 아래 빗자루는 대신 작은 고양이 방석
  { const bx = 12.2, bz = -307.55;
    parts.push(box(0.5, 0.26, 0.36, bx, 0.23, bz, WOOD), box(0.52, 0.03, 0.38, bx, 0.37, bz, WOOD_D));
    for (let i = 0; i < 3; i++) pot(parts, bx - 0.15 + i * 0.15, 0.385, bz, 0.55, 'flower', BLOOMS[(i * 2 + 4) % BLOOMS.length]); }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createFlowerView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(flowerGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}
