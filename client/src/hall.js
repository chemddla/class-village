// 마을회관 안 (화면): 딱딱하지 않은 동네 주민센터 (차분한 색). 밝은 나무 바닥 · 따뜻한 흰 벽에 참나무 판자 허리벽 · 위쪽 나무 몰딩
// 뒤쪽 둥근 모서리 참나무 민원 창구 셋 (남색 번호판 · 낮은 칸막이 · 창구 뒤 빈 의자 = 나중에 마을 일을 맡을 사람 자리 HALL_DESKS)
// 뒤 벽 마을 지도 액자 · 시계 · 번호 알림판 · 가운데 세이지색 기다리는 의자 · 문에서 창구까지 긴 깔개
// 왼쪽 벽 게시판(흰 공고문) · 번호표 기계 · 오른쪽 앞 세이지색 소파와 둥근 깔개·탁자 꽃병 · 정수기 · 구석 큰 화분. 자리·막힘은 shared/house.js HALL_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALL_ROOM, HALL_COUNTER, HALL_DESKS } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, r2 = r, seg = 16) => paint(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), color);
const disc = (r, x, y, z, color, seg = 20) => paint(new THREE.CylinderGeometry(r, r, 0.03, seg).rotateX(Math.PI / 2).translate(x, y, z), color); // 뒤 벽에 붙는 둥근 판 (앞 +z)
const WALL_H = 2.5;
// 색: 따뜻한 흰 벽 · 밝은 참나무 허리벽과 창구 · 차분한 세이지(초록 회색)와 남색을 조금. 원색·파스텔 무지개는 쓰지 않는다 (놀이방처럼 보이지 않게)
const CREAM = 0xf5efe4, MINT = 0xcfae82, MINT_D = 0xb38f63, WOOD = 0xa87a50, WOOD_D = 0x7d5a3c;
const SAGE = 0x8fa58e, NAVY = 0x4d5d73, BEIGE = 0xe3d5bd;

function hallGeometry() {
  const { x: ox, z: oz, w: W, d: D } = HALL_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게: 끝이 보이면 하늘과 경계가 생긴다)
  // 바닥: 밝은 나무 판자 (세로로 깐다)
  for (let i = 0; i < W / 0.4; i++) parts.push(box(0.38, 0.1, D, L + 0.2 + i * 0.4, 0.05, oz, i % 2 ? 0xe2c193 : 0xd8b585));
  // 문에서 창구까지 긴 깔개 (테두리 + 가운데 줄)
  parts.push(box(1.5, 0.03, D - 2.2, ox, 0.11, oz + 0.9, 0x5f6f62), box(1.3, 0.035, D - 2.4, ox, 0.115, oz + 0.9, 0x8a9a86));
  // 벽: 크림 벽 + 민트 판자 허리벽(1m) + 나무 띠 · 앞 벽은 낮게 (카메라가 안을 보게), 가운데 1.3m 는 문
  const wall = (len, x, z, side, h) => {
    const g = [box(len, h, 0.18, 0, 0.1 + h / 2, 0, CREAM)];
    const wh = Math.min(1.0, h);
    g.push(box(len + 0.01, wh, 0.2, 0, 0.1 + wh / 2, 0, MINT));
    for (let s = -len / 2 + 0.2; s < len / 2; s += 0.4) g.push(box(0.03, wh - 0.1, 0.21, s, 0.1 + wh / 2, 0, MINT_D)); // 판자 줄
    g.push(box(len + 0.03, 0.07, 0.24, 0, 0.1 + wh, 0, WOOD));
    for (const k of g) parts.push((side ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.18, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.3) / 2;
  wall(side, L + side / 2, F, false, 0.55);
  wall(side, R - side / 2, F, false, 0.55);
  parts.push(box(1.3, 0.04, 0.55, ox, 0.12, F - 0.3, 0x6b5a48), box(1.1, 0.045, 0.4, ox, 0.125, F - 0.3, 0x8c7a63)); // 문 앞 발판
  // 옆 벽 둥근 위 창 (나무 틀 + 하늘빛 유리)
  for (const [x, s] of [[L, 1], [R, -1]]) for (const z of [oz - 0.6, oz + 1.9]) {
    const wx = x + s * 0.11;
    parts.push(box(0.05, 0.8, 0.8, wx, 1.65, z, WOOD), box(0.04, 0.7, 0.7, wx + s * 0.015, 1.65, z, 0xcfeaf3));
    parts.push(paint(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(0).translate(wx, 2.05, z), WOOD));
    parts.push(paint(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(wx + s * 0.015, 2.05, z), 0xcfeaf3));
    parts.push(box(0.04, 0.7, 0.04, wx + s * 0.03, 1.65, z, WOOD), box(0.16, 0.05, 0.9, wx + s * 0.05, 1.24, z, WOOD));
  }
  // 위쪽 나무 몰딩 (뒤 벽·옆 벽)
  parts.push(box(W, 0.08, 0.08, ox, 2.42, B + 0.13, WOOD), box(0.08, 0.08, D, L + 0.13, 2.42, oz, WOOD), box(0.08, 0.08, D, R - 0.13, 2.42, oz, WOOD));

  // ── 민원 창구: 둥근 끝의 긴 나무 판 (앞은 민트 판, 위는 밝은 나무) · 창구 사이 낮은 유리 칸막이 · 번호 동그라미 ──
  const { x: cx, z: cz, w: cw, d: cd } = HALL_COUNTER, ch = 1.0, cf = cz + cd / 2;
  parts.push(box(cw - cd, ch - 0.1, cd, cx, (ch - 0.1) / 2 + 0.05, cz, MINT));
  for (const s of [-1, 1]) parts.push(cyl(cd / 2, ch - 0.1, cx + s * (cw - cd) / 2, (ch - 0.1) / 2 + 0.05, cz, MINT, cd / 2, 18));
  parts.push(box(cw - cd + 0.1, 0.07, cd + 0.12, cx, ch, cz + 0.03, WOOD));
  for (const s of [-1, 1]) parts.push(cyl(cd / 2 + 0.06, 0.07, cx + s * (cw - cd) / 2, ch, cz + 0.03, WOOD, cd / 2 + 0.06, 18));
  for (let i = 0; i < 12; i++) parts.push(box(0.03, ch - 0.25, 0.02, cx - cw / 2 + 0.7 + i * 0.5, ch / 2, cf + 0.005, MINT_D)); // 앞 판자 줄
  parts.push(box(cw - cd, 0.08, 0.03, cx, 0.12, cf + 0.01, WOOD_D)); // 아래 걸레받이
  HALL_DESKS.forEach(([dx], i) => {
    // 창구 번호: 창구 앞 위로 세운 둥근 판 (색 동그라미 + 흰 숫자 자리 점)
    parts.push(cyl(0.012, 0.35, dx, ch + 0.2, cz - 0.15, WOOD_D, 0.012, 6), paint(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20).rotateX(Math.PI / 2).translate(dx, ch + 0.5, cz - 0.15), NAVY));
    for (let k = 0; k <= i; k++) parts.push(ball(0.025, dx - i * 0.035 + k * 0.07, ch + 0.5, cz - 0.12, 0xffffff)); // 번호만큼 흰 점 (1 · 2 · 3)
    // 창구 위 작은 것: 서류 꽂이 · 도장 · 펜 꽂이 · 작은 화분
    parts.push(box(0.3, 0.02, 0.22, dx - 0.3, ch + 0.045, cz + 0.05, 0xffffff), box(0.28, 0.02, 0.2, dx - 0.29, ch + 0.06, cz + 0.06, 0xfdf3c8));
    parts.push(cyl(0.04, 0.08, dx + 0.32, ch + 0.07, cz + 0.08, 0x8a4a42, 0.035, 10), ball(0.035, dx + 0.32, ch + 0.13, cz + 0.08, 0x8a5a36));
    parts.push(cyl(0.045, 0.1, dx + 0.12, ch + 0.08, cz - 0.05, 0x6b6f75, 0.045, 10));
    for (const [px, c] of [[-0.015, NAVY], [0.015, 0x2e2e33]]) parts.push(box(0.012, 0.13, 0.012, dx + 0.12 + px, ch + 0.17, cz - 0.05, c));
    // 창구 뒤: 작은 책상 + 등받이 둥근 의자 (지금은 비어 있다)
    const [, bz] = HALL_DESKS[i];
    parts.push(cyl(0.2, 0.06, dx, 0.47, bz, NAVY, 0.2, 14), cyl(0.04, 0.4, dx, 0.24, bz, 0x9aa3ad, 0.04, 8), cyl(0.22, 0.04, dx, 0.06, bz, 0x9aa3ad, 0.22, 12));
    parts.push(box(0.4, 0.35, 0.06, dx, 0.7, bz - 0.2, NAVY));
    if (i < 2) parts.push(box(0.03, 0.55, 0.9, dx + 1.15, ch + 0.28, cz - 0.05, 0xdff3f7), box(0.04, 0.04, 0.92, dx + 1.15, ch + 0.56, cz - 0.05, WOOD)); // 창구 사이 낮은 유리 칸막이
  });
  // 창구 뒤 책상 판 (창구 뒤쪽 낮은 선반 · 서류 상자)
  parts.push(box(cw - 0.4, 0.05, 0.45, cx, 0.75, B + 0.45, WOOD), box(cw - 0.4, 0.7, 0.05, cx, 0.4, B + 0.25, WOOD_D));
  for (let i = 0; i < 7; i++) parts.push(box(0.3, 0.22, 0.3, cx - cw / 2 + 0.6 + i * 0.95, 0.89, B + 0.42, i % 2 ? 0xc9a77c : BEIGE)); // 서류 상자 (종이 상자 색)

  // ── 뒤 벽: 마을 지도 액자 (초록 섬 · 파란 강 · 집 점) · 둥근 시계 · 번호 알림판 ──
  const wz = B + 0.1;
  parts.push(box(2.3, 1.25, 0.05, ox, 1.85, wz, WOOD), box(2.1, 1.05, 0.03, ox, 1.85, wz + 0.03, 0xbfe3ef));
  parts.push(paint(new THREE.CylinderGeometry(0.48, 0.52, 0.02, 9).rotateX(Math.PI / 2).scale(1.7, 1, 1).translate(ox, 1.85, wz + 0.05), 0xa9bf8e)); // 섬
  parts.push(box(1.6, 0.07, 0.02, ox, 1.9, wz + 0.065, 0x8fb3c4), box(0.07, 0.5, 0.02, ox + 0.15, 1.75, wz + 0.066, 0x8fb3c4)); // 강
  for (const [x, y, c] of [[-0.55, 2.1, 0x8a5a44], [-0.2, 2.05, 0x8a5a44], [0.45, 2.08, 0x8a5a44], [-0.45, 1.65, 0x8a5a44], [0.5, 1.6, 0x8a5a44], [0.05, 1.62, 0xf5efe4]]) parts.push(box(0.09, 0.09, 0.02, ox + x, y, wz + 0.07, c));
  parts.push(paint(new THREE.ConeGeometry(0.06, 0.12, 4).rotateX(Math.PI / 2).translate(ox - 0.05, 1.95, wz + 0.08), 0xb5524a)); // 지금 여기 표시
  const kx = ox - 2.6; // 시계
  parts.push(disc(0.32, kx, 1.95, wz + 0.02, WOOD), disc(0.27, kx, 1.95, wz + 0.04, 0xfffaf2));
  parts.push(box(0.03, 0.17, 0.02, kx, 2.02, wz + 0.07, 0x5a4a6a), box(0.13, 0.03, 0.02, kx + 0.05, 1.95, wz + 0.07, 0x5a4a6a));
  const nx = ox + 2.6; // 번호 알림판 (짙은 판 + 노란 숫자 칸 셋)
  parts.push(box(0.9, 0.42, 0.06, nx, 1.95, wz + 0.02, 0x2f353d));
  for (let i = 0; i < 3; i++) parts.push(box(0.2, 0.26, 0.02, nx - 0.26 + i * 0.26, 1.95, wz + 0.06, 0xe8c46a));

  // ── 가운데 기다리는 의자: 둥근 등받이 의자 다섯 (창구를 본다) · 자리 윗면 0.37m = 앉는 동작의 엉덩이 높이 (shared/house.js HALL_SEATS) ──
  for (let i = 0; i < 5; i++) {
    const x = -33.3 + i * 0.6, z = -309.5, c = SAGE;
    parts.push(box(0.5, 0.09, 0.45, x, 0.325, z, c), box(0.5, 0.42, 0.08, x, 0.6, z + 0.2, c));
    parts.push(paint(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 0.81, z + 0.2), c));
  }
  parts.push(box(3.0, 0.05, 0.45, -32.1, 0.255, -309.5, 0x9aa3ad));
  for (const dx of [-1.3, 0, 1.3]) parts.push(box(0.06, 0.24, 0.06, -32.1 + dx, 0.12, -309.5, 0x9aa3ad));

  // ── 왼쪽 벽: 게시판 (코르크 판 + 색 쪽지와 압정) · 번호표 기계 ──
  const gx = L + 0.12, gz = oz + 0.9;
  parts.push(box(0.05, 0.95, 1.6, gx, 1.55, gz, WOOD), box(0.04, 0.85, 1.5, gx + 0.02, 1.55, gz, 0xd7a86e));
  [[-0.5, 1.75, 0], [-0.1, 1.68, 1], [0.35, 1.78, 2], [-0.35, 1.35, 3], [0.15, 1.32, 4], [0.52, 1.4, 1]].forEach(([dz, y, k]) => {
    parts.push(box(0.02, 0.26, 0.28, gx + 0.05, y, gz + dz, k % 2 ? 0xfbf8f0 : 0xece3cf), ball(0.025, gx + 0.07, y + 0.1, gz + dz, 0x8a4a42)); // 흰 종이 공고
  });
  parts.push(box(0.4, 1.0, 0.32, -35.0, 0.6, -311.0, 0xf2f2ee), box(0.42, 0.18, 0.34, -35.0, 1.17, -311.0, NAVY)); // 번호표 기계: 몸 · 머리
  parts.push(box(0.02, 0.15, 0.22, -34.79, 0.95, -311.0, 0x3a4350), box(0.03, 0.1, 0.1, -34.79, 0.72, -311.0, 0xb5524a), box(0.06, 0.02, 0.14, -34.76, 0.62, -311.0, 0xffffff));

  // ── 오른쪽 앞: 세이지색 소파 · 둥근 깔개 · 둥근 탁자 위 꽃병 ──
  const sx = -25.35, sz = -309.4;
  // 방석 윗면 0.37m (앉는 높이) · 탁자는 소파 앞을 지나다닐 틈을 두고 떨어뜨린다
  parts.push(box(0.75, 0.22, 1.9, sx, 0.16, sz, 0x6f7f6c), box(0.25, 0.55, 1.9, sx + 0.28, 0.55, sz, 0x6f7f6c));
  for (const s of [-1, 1]) parts.push(box(0.75, 0.42, 0.18, sx, 0.32, sz + s * 0.95, 0x5f6e5c));
  for (const s of [-1, 1]) parts.push(box(0.6, 0.12, 0.85, sx - 0.05, 0.31, sz + s * 0.44, 0x849582)); // 방석 둘
  parts.push(box(0.12, 0.3, 0.3, sx + 0.1, 0.55, sz - 0.4, BEIGE), box(0.12, 0.3, 0.3, sx + 0.1, 0.55, sz + 0.45, 0xc9b79a)); // 쿠션
  const tx = -27.2;
  parts.push(cyl(1.0, 0.02, tx + 0.3, 0.115, sz, 0xb8a98f, 1.0, 24), cyl(0.8, 0.025, tx + 0.3, 0.12, sz, 0xd8ccb4, 0.8, 24)); // 둥근 깔개
  parts.push(cyl(0.35, 0.05, tx, 0.5, sz, WOOD, 0.35, 18), cyl(0.05, 0.4, tx, 0.27, sz, WOOD_D, 0.05, 8), cyl(0.2, 0.04, tx, 0.1, sz, WOOD_D, 0.2, 12));
  parts.push(cyl(0.07, 0.18, tx, 0.62, sz, 0xe9e4da, 0.05, 10));
  for (const [dx, dz, c] of [[0, 0, 0xffffff], [0.07, 0.04, 0xf3e6c4], [-0.06, 0.05, 0xffffff], [0.02, -0.07, 0xe9dcc0]]) parts.push(cyl(0.008, 0.16, tx + dx, 0.78, sz + dz, 0x6fae6a, 0.008, 5), ball(0.045, tx + dx, 0.87, sz + dz, c));
  // 정수기 (오른쪽 뒤 구석): 흰 몸 · 파란 물통 · 컵
  parts.push(box(0.4, 0.95, 0.4, -25.05, 0.57, -313.45, 0xf4f4f0), cyl(0.15, 0.4, -25.05, 1.25, -313.45, 0xa9c4d0, 0.13, 14), box(0.06, 0.06, 0.05, -25.12, 0.85, -313.22, NAVY), box(0.06, 0.06, 0.05, -24.98, 0.85, -313.22, 0xb5524a));
  // 구석 큰 화분 넷 (앞 둘은 막힘 · 뒤 둘은 창구 끝)
  for (const [x, z, big] of [[-35.05, -306.45, 1], [-24.95, -306.45, 1], [-35.0, -313.4, 0]]) {
    parts.push(cyl(0.2, 0.4, x, 0.3, z, 0xd9d2c5, 0.24, 14), cyl(0.21, 0.04, x, 0.5, z, 0x7a5236, 0.21, 14));
    parts.push(ball(big ? 0.34 : 0.28, x, big ? 0.85 : 0.78, z, 0x6fb35a), ball(0.22, x + 0.14, big ? 1.12 : 1.0, z - 0.06, 0x7fc456), ball(0.18, x - 0.12, big ? 1.05 : 0.95, z + 0.08, 0x8fd16a));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createHallView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(hallGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}
