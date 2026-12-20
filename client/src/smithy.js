// 작업장 안 (화면): 나무 공방. 판자 바닥 · 아래는 돌, 위는 통나무 벽 · 뒤 벽 공구판 아래 큰 장인 작업대 (서랍·바이스·대패·망치)
// 왼쪽 뒤 돌 화덕(벌건 숯·불꽃) · 그루터기 위 모루 · 오른쪽 벽 목재 선반 · 톱질 받침 · 물통 · 나무 상자. 자리·막힘은 shared/house.js SMITHY_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SMITHY_ROOM, SMITHY_BENCH } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { makeFx } from './build.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, r2 = r, seg = 12) => paint(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z), color);
// 눕힌 원기둥: axis 'x' 좌우로 · 'z' 앞뒤로 (돌린 다음 옮긴다)
const rod = (r, len, axis, x, y, z, color, seg = 10) => paint(new THREE.CylinderGeometry(r, r, len, seg).rotateX(axis === 'z' ? Math.PI / 2 : 0).rotateZ(axis === 'x' ? Math.PI / 2 : 0).translate(x, y, z), color);
const ball = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), color);
const WALL_H = 2.4;
const HEARTH_FIRE = { type: 'fire', x: 56.45, y: 0.2, z: -312.2, s: 0.46 }; // 돌 화덕 아궁이 안 (숯 위)
const WOOD = 0x9a6a45, WOOD_D = 0x6e4a2e, WOOD_L = 0xc79a62, STONE = 0x9c958a, STONE_D = 0x7a746a, IRON = 0x5a5f69, IRON_L = 0x9aa3ad;

function smithyGeometry() {
  const { x: ox, z: oz, w: W, d: D } = SMITHY_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게: 끝이 보이면 하늘과 경계가 생긴다)
  // 바닥: 가로로 깐 판자 (두 가지 밤색, 이음매가 엇갈린다)
  for (let k = 0; k < D / 0.35; k++) {
    const z = B + 0.175 + k * 0.35, off = (k % 3) * 0.9;
    for (let x = L - off; x < R; x += 2.7) {
      const a = Math.max(L, x), b = Math.min(R, x + 2.7);
      if (b - a > 0.05) parts.push(box(b - a - 0.02, 0.1, 0.33, (a + b) / 2, 0.05, z, (k + Math.round(x)) % 2 ? 0xb4885a : 0xa57a4e));
    }
  }
  // 벽: 아래 0.7m 는 돌, 위는 가로 통나무 · 앞 벽은 낮게 (카메라가 안을 보게), 가운데 1.2m 는 문
  const wall = (len, x, z, side, h) => {
    const g = [box(len, Math.min(0.7, h), 0.22, 0, 0.1 + Math.min(0.7, h) / 2, 0, STONE)];
    for (let y = 0.8; y < h + 0.05; y += 0.24) g.push(box(len, 0.22, 0.2, 0, y, 0, Math.round(y / 0.24) % 2 ? 0x7d5536 : 0x8d6240));
    g.push(box(len + 0.02, 0.05, 0.24, 0, 0.8, 0, STONE_D)); // 돌과 통나무 사이 띠
    for (const k of g) parts.push((side ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.2) / 2;
  wall(side, L + side / 2, F, false, 0.5);
  wall(side, R - side / 2, F, false, 0.5);
  parts.push(box(1.2, 0.04, 0.6, ox, 0.12, F - 0.3, 0x8a4a3a), box(1.0, 0.045, 0.45, ox, 0.125, F - 0.3, 0xc9784a)); // 문 앞 깔개
  // 옆 벽 창 (나무 틀 + 하늘빛 유리 + 십자 살)
  for (const [x, z, s] of [[L, oz + 0.9, 1], [R, F - 1.4, -1]]) {
    const wx = x + s * 0.12;
    parts.push(box(0.06, 0.95, 1.05, wx, 1.6, z, WOOD_D), box(0.04, 0.8, 0.9, wx + s * 0.02, 1.6, z, 0xbfe3ef));
    parts.push(box(0.05, 0.8, 0.05, wx + s * 0.04, 1.6, z, WOOD_D), box(0.05, 0.05, 0.9, wx + s * 0.04, 1.6, z, WOOD_D), box(0.14, 0.06, 1.15, wx + s * 0.05, 1.1, z, WOOD));
  }

  // ── 장인 작업대 (뒤 벽 가운데): 두꺼운 상판 · 굵은 다리 · 아래 선반의 판자 · 앞 서랍 셋 · 오른쪽 끝 바이스 ──
  const { x: bx, z: bz, w: bw, d: bd } = SMITHY_BENCH;
  const top = 0.9, fz = bz + bd / 2;
  parts.push(box(bw, 0.12, bd, bx, top - 0.06, bz, 0xb98a55), box(bw + 0.04, 0.03, bd + 0.04, bx, top - 0.135, bz, WOOD_D)); // 상판 · 밑 테
  for (let i = 0; i < 6; i++) parts.push(box(0.012, 0.005, bd - 0.04, bx - bw / 2 + 0.2 + i * 0.4, top + 0.003, bz, 0xa57a4e)); // 상판 나뭇결 이음매
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.14, top - 0.15, 0.14, bx + sx * (bw / 2 - 0.12), (top - 0.15) / 2, bz + sz * (bd / 2 - 0.1), WOOD_D));
  parts.push(box(bw - 0.3, 0.05, bd - 0.25, bx, 0.22, bz, WOOD)); // 아래 선반
  for (let i = 0; i < 4; i++) parts.push(box(1.1, 0.05, 0.14, bx - 0.45, 0.27 + i * 0.05, bz - 0.15 + (i % 2) * 0.05, i % 2 ? 0xd6b07a : WOOD_L)); // 쌓인 판자
  parts.push(rod(0.09, 0.5, 'x', bx + 0.6, 0.34, bz, 0x8a5d3c)); // 통나무 토막
  for (const dx of [-0.72, 0, 0.72]) { // 앞 서랍 셋 + 손잡이
    parts.push(box(0.62, 0.15, 0.03, bx + dx, top - 0.24, fz + 0.005, 0xa97a48), box(0.12, 0.03, 0.03, bx + dx, top - 0.24, fz + 0.03, IRON));
  }
  // 바이스 (오른쪽 앞 끝): 쇠 턱 둘 + 나사 손잡이
  const vx = bx + bw / 2 - 0.2;
  parts.push(box(0.26, 0.14, 0.1, vx, top + 0.07, fz - 0.06, IRON), box(0.26, 0.14, 0.06, vx, top + 0.07, fz + 0.06, IRON_L));
  parts.push(rod(0.015, 0.26, 'z', vx, top + 0.05, fz + 0.16, IRON_L, 6), box(0.24, 0.025, 0.025, vx, top + 0.05, fz + 0.27, IRON_L));
  // 위에 놓인 것: 대패 · 나무 망치 · 자 · 만들던 나무 상자 · 못 통 · 작은 등
  parts.push(box(0.32, 0.07, 0.1, bx - 0.75, top + 0.035, bz + 0.15, 0xc28a4c), box(0.08, 0.06, 0.06, bx - 0.86, top + 0.1, bz + 0.15, 0x8a5a36), cyl(0.03, 0.05, bx - 0.66, top + 0.09, bz + 0.15, 0xd94c3c, 0.03, 8));
  parts.push(box(0.16, 0.1, 0.1, bx + 0.25, top + 0.05, bz + 0.22, 0x9a6a45), rod(0.02, 0.32, 'z', bx + 0.25, top + 0.04, bz + 0.05, 0x6e4a2e, 6));
  parts.push(box(0.55, 0.01, 0.05, bx - 0.15, top + 0.005, bz + 0.33, 0xf2d47a));
  { // 만들던 나무 상자
    const cx = bx + 0.02, cz = bz - 0.12, h = 0.18;
    parts.push(box(0.38, 0.03, 0.3, cx, top + 0.015, cz, WOOD_L)); // 바닥판
    for (const [sx, sz, w, d] of [[0, -0.135, 0.38, 0.03], [0, 0.135, 0.38, 0.03], [-0.175, 0, 0.03, 0.3], [0.175, 0, 0.03, 0.3]]) parts.push(box(w, h, d, cx + sx, top + h / 2, cz + sz, 0xd6b07a));
  }
  parts.push(cyl(0.06, 0.12, bx + 0.6, top + 0.06, bz - 0.2, 0x9aa3ad, 0.065, 10)); // 못 통
  for (const [dx, dz] of [[-0.02, 0], [0.02, 0.02], [0, -0.02]]) parts.push(box(0.01, 0.06, 0.01, bx + 0.6 + dx, top + 0.15, bz - 0.2 + dz, IRON));
  parts.push(cyl(0.07, 0.03, bx + 0.95, top + 0.015, bz - 0.25, IRON, 0.07, 10), cyl(0.012, 0.35, bx + 0.95, top + 0.2, bz - 0.25, IRON, 0.012, 6)); // 작은 등: 받침 · 기둥
  parts.push(cyl(0.1, 0.12, bx + 0.95, top + 0.38, bz - 0.17, 0x3f7f5a, 0.04, 10), ball(0.04, bx + 0.95, top + 0.32, bz - 0.15, 0xfff1b0));
  // 대팻밥 (상판 위·바닥에 동글게 말린 부스러기)
  for (const [x, y, z] of [[bx - 0.5, top + 0.01, bz + 0.3], [bx - 0.42, top + 0.01, bz + 0.25], [bx - 0.9, 0.11, fz + 0.3], [bx - 0.6, 0.11, fz + 0.45], [bx + 0.3, 0.11, fz + 0.35], [bx + 0.1, 0.11, fz + 0.6]]) {
    parts.push(paint(new THREE.TorusGeometry(0.035, 0.012, 4, 8).rotateX(Math.PI / 2).translate(x, y, z), 0xf0d49a));
  }
  // 공구판 (뒤 벽, 작업대 위): 구멍 뚫린 판 + 걸린 공구 (망치 · 톱 · 도끼 · 끌 셋 · 줄자 · 펜치)
  const pz = B + 0.13, py = 1.75;
  parts.push(box(2.6, 1.05, 0.04, bx, py, pz, 0xc9a06a), box(2.7, 0.06, 0.06, bx, py + 0.55, pz + 0.01, WOOD_D), box(2.7, 0.06, 0.06, bx, py - 0.55, pz + 0.01, WOOD_D));
  for (let i = 0; i < 12; i++) for (let k = 0; k < 4; k++) parts.push(box(0.025, 0.025, 0.01, bx - 1.15 + i * 0.21, py - 0.35 + k * 0.24, pz + 0.025, 0x8a6a40));
  const hz = pz + 0.05;
  parts.push(box(0.04, 0.4, 0.03, bx - 1.0, py - 0.05, hz, 0xb07a4a), box(0.18, 0.08, 0.07, bx - 1.0, py + 0.17, hz + 0.01, IRON)); // 망치
  parts.push(box(0.5, 0.16, 0.01, bx - 0.55, py + 0.1, hz, IRON_L), box(0.12, 0.13, 0.03, bx - 0.83, py + 0.12, hz, 0xc0533f)); // 톱: 날 · 손잡이
  for (let i = 0; i < 9; i++) parts.push(box(0.03, 0.03, 0.012, bx - 0.77 + i * 0.055, py + 0.01, hz, IRON_L)); // 톱니
  parts.push(box(0.04, 0.5, 0.03, bx + 0.05, py - 0.05, hz, 0x9a6a45), box(0.16, 0.14, 0.03, bx + 0.12, py + 0.15, hz + 0.005, IRON_L)); // 도끼
  for (let i = 0; i < 3; i++) parts.push(box(0.035, 0.18, 0.03, bx + 0.42 + i * 0.1, py + 0.08, hz, [0xd94c3c, 0x4a8fe8, 0xf2c14e][i]), box(0.02, 0.14, 0.015, bx + 0.42 + i * 0.1, py - 0.08, hz, IRON_L)); // 끌 셋
  parts.push(rod(0.08, 0.05, 'z', bx + 0.9, py + 0.15, hz, 0xf2c14e, 14)); // 줄자
  parts.push(box(0.03, 0.22, 0.02, bx + 0.86, py - 0.2, hz, 0xd94c3c), box(0.03, 0.22, 0.02, bx + 0.94, py - 0.2, hz, 0xd94c3c), box(0.07, 0.08, 0.025, bx + 0.9, py - 0.05, hz, IRON)); // 펜치
  // 공구판 위 작은 간판 (망치 그림)
  parts.push(box(0.7, 0.28, 0.05, bx, py + 0.82, pz + 0.01, WOOD), box(0.6, 0.2, 0.02, bx, py + 0.82, pz + 0.04, 0xf3e2c0), box(0.03, 0.15, 0.02, bx - 0.05, py + 0.8, pz + 0.06, WOOD_D), box(0.12, 0.05, 0.02, bx - 0.05, py + 0.88, pz + 0.06, IRON));

  // ── 왼쪽 뒤 돌 화덕: 돌 몸통 · 아궁이 숯과 불꽃 · 위로 좁아지는 돌 굴뚝 ──
  const hx = 56.45, hzc = -312.75;
  for (let y = 0; y < 3; y++) for (let k = 0; k < 4; k++) parts.push(box(0.36, 0.28, 1.2, hx - 0.55 + k * 0.37, 0.15 + y * 0.29, hzc - 0.02, (y + k) % 2 ? STONE : STONE_D));
  parts.push(box(1.56, 0.1, 1.34, hx, 1.0, hzc, STONE_D)); // 윗돌
  parts.push(box(0.7, 0.45, 0.04, hx, 0.42, hzc + 0.62, 0x2a1d18), box(0.9, 0.1, 0.12, hx, 0.7, hzc + 0.64, STONE_D)); // 아궁이 구멍 · 이맛돌
  for (const [dx, c] of [[-0.2, 0xff5a1e], [-0.05, 0xffa020], [0.1, 0xff7a2a], [0.22, 0xff5a1e]]) parts.push(box(0.14, 0.09, 0.08, hx + dx, 0.26, hzc + 0.6, c)); // 숯
  // 불꽃은 마을 모닥불과 같은 움직이는 불 (HEARTH_FIRE, createSmithyView 에서 따로 피운다)
  parts.push(paint(new THREE.CylinderGeometry(0.28, 0.6, 0.9, 4, 1).rotateY(Math.PI / 4).translate(hx, 1.5, hzc - 0.1), STONE)); // 굴뚝 (위로 좁아짐)
  parts.push(box(0.42, 0.5, 0.42, hx, 2.2, hzc - 0.1, STONE_D));
  parts.push(cyl(0.02, 0.55, hx + 0.6, 1.3, hzc + 0.55, IRON, 0.02, 6), box(0.1, 0.02, 0.22, hx + 0.6, 1.02, hzc + 0.65, IRON)); // 부지깽이 (기대 둔 쇠막대)
  // 그루터기 위 모루
  const ax = 57.4, az = -310.5;
  parts.push(cyl(0.27, 0.48, ax, 0.24, az, 0x8a5d3c, 0.25, 12), cyl(0.23, 0.03, ax, 0.49, az, 0xd9b98a, 0.23, 12));
  parts.push(box(0.22, 0.14, 0.18, ax, 0.57, az, 0x3e3e46), box(0.56, 0.14, 0.24, ax, 0.7, az, 0x4b4b55), paint(new THREE.ConeGeometry(0.1, 0.22, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4).translate(ax + 0.36, 0.7, az), 0x4b4b55));
  parts.push(box(0.05, 0.03, 0.3, ax - 0.1, 0.79, az + 0.02, 0xb07a4a), box(0.1, 0.07, 0.07, ax - 0.1, 0.81, az - 0.13, IRON)); // 모루 위 쇠망치

  // ── 오른쪽 벽 목재 선반: 기둥 넷 · 선반 셋 · 판자와 통나무 ──
  const rx = 64.05, rz = -311.8, rl = 2.8;
  for (const dz of [-rl / 2 + 0.05, -rl / 6, rl / 6, rl / 2 - 0.05]) parts.push(box(0.08, 1.9, 0.08, rx - 0.3, 0.95, rz + dz, WOOD_D), box(0.08, 1.9, 0.08, rx + 0.3, 0.95, rz + dz, WOOD_D));
  const woods = [0xd6b07a, 0xb98a55, 0x8f5f3a, 0xe0c08a, 0x7a5236];
  for (let s = 0; s < 3; s++) {
    const y = 0.3 + s * 0.62;
    parts.push(box(0.72, 0.05, rl, rx, y, rz, WOOD));
    if (s < 2) for (let i = 0; i < 5; i++) parts.push(box(0.6, 0.06, rl - 0.25, rx, y + 0.055 + i * 0.065, rz + (i % 2) * 0.05, woods[(i + s) % woods.length])); // 쌓인 판자
    else for (let i = 0; i < 4; i++) parts.push(rod(0.1, rl - 0.4, 'z', rx - 0.22 + i * 0.15, y + 0.13, rz, woods[i], 8)); // 맨 위는 통나무
  }
  // ── 톱질 받침: 벌어진 A 모양 다리 둘 + 가로대 · 위에 걸친 판자 (반쯤 켠 자리) · 판자에 꽂힌 톱 · 아래 톱밥 더미 ──
  const sx = 62.9, sz = -308.9;
  for (const dx of [-0.48, 0.48]) {
    for (const k of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.06, 0.66, 0.06).rotateX(k * 0.32).translate(sx + dx, 0.32, sz + k * 0.1), WOOD_D));
    parts.push(box(0.05, 0.05, 0.36, sx + dx, 0.22, sz, WOOD_D)); // 다리 사이 가로대
  }
  parts.push(box(1.2, 0.08, 0.1, sx, 0.64, sz, WOOD)); // 윗 들보
  parts.push(box(1.5, 0.05, 0.26, sx + 0.05, 0.705, sz, 0xe0c08a), box(0.02, 0.052, 0.12, sx + 0.35, 0.706, sz + 0.07, 0x8a6a40)); // 판자 · 켠 자국
  { const kx = sx + 0.35, kz = sz + 0.07; // 판자에 비스듬히 꽂힌 톱 (날 · 톱니 · 빨간 손잡이)
    parts.push(paint(new THREE.BoxGeometry(0.012, 0.16, 0.45).translate(0, 0.06, 0.18).rotateX(-0.5).translate(kx, 0.72, kz), IRON_L));
    parts.push(paint(new THREE.BoxGeometry(0.03, 0.13, 0.11).translate(0, 0.07, 0.43).rotateX(-0.5).translate(kx, 0.72, kz), 0xc0533f)); }
  parts.push(paint(new THREE.ConeGeometry(0.22, 0.08, 10).scale(1.3, 1, 1).translate(sx + 0.35, 0.14, sz + 0.05), 0xe8cc94)); // 톱밥 더미
  for (const [dx, dz] of [[0.1, 0.2], [0.6, -0.1], [-0.2, 0.15]]) parts.push(box(0.05, 0.006, 0.04, sx + dx, 0.103, sz + dz, 0xe8cc94));
  // ── 물통 (왼쪽 앞) · 나무 상자 둘 (오른쪽 앞) ──
  parts.push(cyl(0.27, 0.62, 56.05, 0.31, -307.35, 0x8a5d3c, 0.24, 14), cyl(0.28, 0.04, 56.05, 0.18, -307.35, IRON, 0.28, 14), cyl(0.28, 0.04, 56.05, 0.48, -307.35, IRON, 0.26, 14), cyl(0.22, 0.02, 56.05, 0.6, -307.35, 0x7fc4e0, 0.22, 14));
  for (const [x, y, z, s] of [[64.0, 0.3, -307.3, 0.6], [64.05, 0.82, -307.35, 0.42]]) {
    parts.push(box(s, s * 0.95, s, x, y, z, 0xc79a62));
    for (const d of [-1, 1]) parts.push(box(s + 0.01, 0.05, s + 0.01, x, y + d * s * 0.36, z, WOOD_D));
  }
  // 벽 등불 둘 (뒤 벽 양쪽): 쇠 받침 + 노란 불빛
  for (const x of [ox - 2.6, ox + 2.6]) parts.push(box(0.06, 0.25, 0.12, x, 1.95, B + 0.16, IRON), box(0.18, 0.24, 0.18, x, 1.86, B + 0.28, 0xffe7a0), box(0.22, 0.04, 0.22, x, 2.0, B + 0.28, IRON));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createSmithyView(scene) {
  let group = null;
  return {
    show(v) {
      if (v && !group) {
        const mesh = addOutline(new THREE.Mesh(smithyGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        group = new THREE.Group();
        group.add(mesh, makeFx([HEARTH_FIRE]));
        scene.add(group);
      }
      if (group) group.visible = !!v;
    },
  };
}
