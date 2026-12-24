// 훈련소 안 (화면): 햇볕 드는 나무 도장. 나무 마루 · 아래 판벽, 위 크림 회벽 · 벽 위 다섯 직업 깃발
// 뒤 가운데: 훈련 접수대 (종 · 두루마리) · 뒤 벽 퀘스트 판 (붙은 종이들) · 위 방패와 엇갈린 목검
// 뒤 왼쪽: 활쏘기 과녁 · 왼쪽 벽: 무기 걸이 (목검 · 활 · 지팡이 · 단검 · 힐러 지팡이) · 오른쪽: 짚 허수아비 둘 · 앞 구석: 짚단 · 목검 통
// 가운데 바닥: 둥근 대련 매트. 자리·막힘은 shared/house.js TRAIN_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TRAIN_ROOM, TRAIN_COUNTER, TRAIN_DUMMIES } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

const box = (w, h, d, x, y, z, color, rz = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, rTop = r, seg = 12) => paint(new THREE.CylinderGeometry(rTop, r, h, seg).translate(x, y, z), color);
const rod = (r, len, axis, x, y, z, color, seg = 8) => paint(new THREE.CylinderGeometry(r, r, len, seg).rotateX(axis === 'z' ? Math.PI / 2 : 0).rotateZ(axis === 'x' ? Math.PI / 2 : 0).translate(x, y, z), color);
const ball = (r, x, y, z, color, seg = 10) => paint(new THREE.SphereGeometry(r, seg, seg - 2).translate(x, y, z), color);
const disc = (r, h, x, y, z, color) => cyl(r, h, x, y, z, color, r, 32);
const WALL_H = 2.6, FLOOR = 0.11;
const PINE = [0xd9ab70, 0xd2a366, 0xe0b47c, 0xcc9c60], PLANK = 0xb9824c, PLANK_D = 0x8f6238, BEAM = 0x6b4630, CREAM = 0xfaf0da;
const RED = 0xc0493c, GOLD = 0xf0c050, PAPER = 0xfff8e6, STRAW = 0xe6c56a, STRAW_D = 0xc9a24a, STEEL = 0xaeb6c0, WOODEN = 0xe6bd86;
const JOB_FLAGS = [0xc0493c, 0x4a9a5a, 0x4a78c0, 0x7a58a8, 0xf0b8c4]; // 전사 · 궁수 · 마법사 · 도적 · 힐러

// 네 갈래 금별 문장 (방패 위 · 앞 +z)
const star = (r, x, y, z) => [[1, 0.34], [0.34, 1]].map(([a, b]) => paint(new THREE.OctahedronGeometry(r).scale(a, b, 0.16).translate(x, y, z), 0xffe7a0));
// 세워 둔 목검 (칼끝이 위)
function woodSword(parts, x, y, z, len = 0.95) {
  parts.push(box(0.05, len * 0.22, 0.05, x, y + len * 0.11, z, 0x5e3c24), box(0.05, 0.05, 0.24, x, y + len * 0.24, z, PLANK_D), box(0.035, len * 0.74, 0.09, x, y + len * 0.63, z, WOODEN));
}
// 짚 허수아비 (왼쪽 -x 를 본다): 받침 · 말뚝 · 밧줄 두른 짚 몸통 · 팔 · 자루 머리 · 배의 과녁
function dummy(parts, x, z) {
  parts.push(box(0.55, 0.08, 0.12, x, FLOOR + 0.04, z, BEAM), box(0.12, 0.08, 0.55, x, FLOOR + 0.04, z, BEAM), cyl(0.05, 1.1, x, FLOOR + 0.55, z, PLANK_D));
  parts.push(cyl(0.21, 0.72, x, FLOOR + 0.86, z, STRAW, 0.25), rod(0.05, 1.0, 'z', x, FLOOR + 1.04, z, PLANK_D));
  for (const y of [0.62, 0.86, 1.1]) parts.push(cyl(0.25, 0.045, x, FLOOR + y, z, STRAW_D, 0.255));
  for (const s of [-1, 1]) parts.push(rod(0.1, 0.24, 'z', x, FLOOR + 1.04, z + s * 0.38, STRAW), rod(0.105, 0.04, 'z', x, FLOOR + 1.04, z + s * 0.3, STRAW_D));
  parts.push(ball(0.19, x, FLOOR + 1.42, z, 0xead9b4), cyl(0.13, 0.05, x, FLOOR + 1.24, z, STRAW_D));
  for (const s of [-1, 1]) parts.push(box(0.02, 0.05, 0.04, x - 0.18, FLOOR + 1.45, z + s * 0.07, 0x4a3a2c));
  parts.push(box(0.02, 0.02, 0.12, x - 0.185, FLOOR + 1.36, z, 0x4a3a2c));
  [[0.15, RED], [0.1, PAPER], [0.05, RED]].forEach(([r, c], k) => parts.push(rod(r, 0.03, 'x', x - 0.235 - k * 0.008, FLOOR + 0.86, z, c, 18)));
}

function trainGeometry() {
  const { x: ox, z: oz, w: W, d: D } = TRAIN_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const { x: cx, z: cz, w: cw, d: cd } = TRAIN_COUNTER;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2a2420)]; // 방 밖은 어두운 바닥
  // 마루: 앞뒤로 긴 판자 (줄마다 이음매가 어긋난다)
  parts.push(box(W, 0.08, D, ox, 0.04, oz, PLANK_D));
  for (let i = 0; i < W / 0.4; i++) for (const [a, b] of i % 2 ? [[0, 3], [3, 8]] : [[0, 5], [5, 8]]) parts.push(box(0.385, 0.03, b - a - 0.02, L + 0.2 + i * 0.4, 0.095, B + (a + b) / 2, PINE[(i * 3 + a) % 4]));
  // 가운데 대련 매트: 붉은 둥근 판 · 크림 테 · 시작 줄 둘
  parts.push(disc(1.55, 0.02, ox, FLOOR + 0.005, oz + 0.7, 0x9a3a30), disc(1.47, 0.02, ox, FLOOR + 0.012, oz + 0.7, PAPER), disc(1.37, 0.02, ox, FLOOR + 0.019, oz + 0.7, RED));
  for (const s of [-1, 1]) parts.push(box(0.09, 0.01, 0.8, ox + s * 0.5, FLOOR + 0.032, oz + 0.7, PAPER));
  // 벽: 아래 1m 세로 판벽 · 띠 · 위 크림 회벽과 기둥 · 맨 위 들보 · 앞 벽은 낮게, 가운데 1.2m 문
  const wall = (len, x, z, sideways, h) => {
    const lo = Math.min(1.0, h), g = [box(len, lo, 0.2, 0, 0.1 + lo / 2, 0, PLANK)];
    for (let a = -len / 2 + 0.25; a < len / 2 - 0.05; a += 0.25) g.push(box(0.016, lo, 0.21, a, 0.1 + lo / 2, 0, PLANK_D));
    g.push(box(len + 0.02, 0.09, 0.25, 0, 0.1 + lo, 0, BEAM));
    if (h > lo) {
      g.push(box(len, h - lo, 0.18, 0, 0.1 + (h + lo) / 2, 0, CREAM), box(len + 0.04, 0.14, 0.26, 0, 0.1 + h - 0.07, 0, BEAM));
      for (const a of [-len / 2 + 0.12, len / 2 - 0.12]) g.push(box(0.16, h - lo, 0.23, a, 0.1 + (h + lo) / 2, 0, BEAM));
    }
    for (const k of g) parts.push((sideways ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.2) / 2;
  wall(side, L + side / 2, F, false, 0.5);
  wall(side, R - side / 2, F, false, 0.5);
  parts.push(box(1.1, 0.02, 0.55, ox, FLOOR + 0.01, F - 0.4, 0x6f8a4a), box(0.94, 0.02, 0.4, ox, FLOOR + 0.015, F - 0.4, 0x8aa65c)); // 문 앞 깔개

  // ── 훈련 접수대: 판자 몸 · 두꺼운 상판 · 앞에 방패 장식 · 위 종, 두루마리, 잉크병 ──
  { const top = FLOOR + 0.92, f = cz + cd / 2;
    parts.push(box(cw, top - FLOOR, cd, cx, (top + FLOOR) / 2, cz, PLANK), box(cw + 0.14, 0.08, cd + 0.12, cx, top + 0.04, cz, BEAM));
    for (let a = -cw / 2 + 0.26; a < cw / 2 - 0.1; a += 0.26) parts.push(box(0.016, top - FLOOR - 0.06, 0.01, cx + a, (top + FLOOR) / 2, f + 0.005, PLANK_D));
    parts.push(rod(0.3, 0.05, 'z', cx, FLOOR + 0.48, f + 0.02, GOLD, 20), rod(0.24, 0.05, 'z', cx, FLOOR + 0.48, f + 0.035, RED, 20), ...star(0.21, cx, FLOOR + 0.48, f + 0.06));
    const y = top + 0.08;
    parts.push(box(0.5, 0.012, 0.34, cx - 0.1, y + 0.006, cz + 0.05, PAPER), ...[0, 1, 2].map((k) => box(0.34, 0.004, 0.02, cx - 0.1, y + 0.014, cz - 0.03 + k * 0.07, 0x9a8468))); // 펼친 명단
    parts.push(cyl(0.05, 0.08, cx + 0.28, y + 0.04, cz - 0.05, 0x3a4660), box(0.012, 0.24, 0.03, cx + 0.3, y + 0.18, cz - 0.05, 0xffffff, -0.3)); // 잉크병과 깃펜
    parts.push(cyl(0.1, 0.03, cx + 0.72, y + 0.015, cz + 0.1, PLANK_D), paint(new THREE.SphereGeometry(0.085, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(cx + 0.72, y + 0.03, cz + 0.1), GOLD), ball(0.02, cx + 0.72, y + 0.125, cz + 0.1, GOLD, 6)); // 종
    for (const [dx, dz] of [[-0.85, -0.05], [-0.72, 0.08], [-0.98, 0.09]]) parts.push(rod(0.045, 0.36, 'z', cx + dx, y + 0.045, cz + dz, PAPER), rod(0.049, 0.05, 'z', cx + dx, y + 0.045, cz + dz, RED)); // 두루마리
  }
  // ── 뒤 벽 퀘스트 판: 나무 테 · 코르크 · 압정 꽂은 종이 여섯 (칼 · 별 · 줄글) · 위 방패와 목검 ──
  { const z = B + 0.13, y = 1.52;
    parts.push(box(2.5, 0.86, 0.06, cx, y, z, BEAM), box(2.34, 0.7, 0.03, cx, y, z + 0.03, 0xd9b27c));
    [[-0.92, 0.02, -0.05], [-0.53, -0.03, 0.04], [-0.14, 0.03, -0.02], [0.25, -0.02, 0.05], [0.64, 0.03, -0.04], [0.98, -0.02, 0.03]].forEach(([dx, dy, r], k) => {
      const X = cx + dx, Y = y + dy;
      parts.push(box(0.3, 0.44, 0.012, X, Y, z + 0.052, k % 3 === 1 ? 0xffedc2 : PAPER, r), ball(0.022, X, Y + 0.19, z + 0.066, [RED, 0x4a78c0, 0x4a9a5a][k % 3], 6));
      parts.push(box(0.15, 0.13, 0.008, X, Y + 0.07, z + 0.06, JOB_FLAGS[k % 5], r + Math.PI / 4 * (k % 2)));
      for (let j = 0; j < 3; j++) parts.push(box(0.2 - (j === 2 ? 0.07 : 0), 0.014, 0.006, X - (j === 2 ? 0.035 : 0), Y - 0.06 - j * 0.05, z + 0.06, 0xb09a7c, r));
    });
    const sy = 2.3;
    for (const s of [-1, 1]) parts.push(box(0.09, 1.0, 0.035, cx, sy, z + 0.05, WOODEN, s * 1.05), box(0.24, 0.05, 0.05, cx + s * 0.32, sy - 0.18, z + 0.05, PLANK_D, s * 1.05));
    parts.push(rod(0.27, 0.05, 'z', cx, sy, z + 0.08, GOLD, 20), rod(0.215, 0.05, 'z', cx, sy, z + 0.095, RED, 20), ...star(0.19, cx, sy, z + 0.12));
  }
  // 뒤 벽 직업 깃발 다섯 (퀘스트 판 양옆) : 가로대 · 천 · 뾰족한 끝 · 금 마름모
  [-3.05, -2.3, 2.0, 2.75, 3.5].forEach((dx, k) => {
    const x = cx + dx + (k > 1 ? 0.1 : -0.0), z = B + 0.13, y = 2.25;
    parts.push(rod(0.022, 0.56, 'x', x, y, z + 0.03, BEAM), box(0.44, 0.72, 0.025, x, y - 0.38, z + 0.03, JOB_FLAGS[k]));
    parts.push(paint(new THREE.CylinderGeometry(0.254, 0.254, 0.025, 3).rotateX(Math.PI / 2).scale(1, 0.6, 1).translate(x, y - 0.81, z + 0.03), JOB_FLAGS[k]));
    parts.push(paint(new THREE.OctahedronGeometry(0.12).scale(0.8, 1.2, 0.2).translate(x, y - 0.4, z + 0.045), GOLD));
  });
  // ── 뒤 왼쪽 과녁: 삼각 받침 · 짚 둥근 판 · 빨강·흰 동그라미 · 꽂힌 화살 둘 ──
  { const x = ox - 3.5, z = oz - 3.1, y = 1.05;
    for (const s of [-1, 1]) parts.push(box(0.08, 1.7, 0.08, x + s * 0.3, FLOOR + 0.82, z - 0.12, BEAM, s * 0.14));
    parts.push(box(0.9, 0.07, 0.1, x, FLOOR + 0.42, z - 0.02, BEAM));
    [[0.58, STRAW], [0.5, PAPER], [0.4, RED], [0.29, PAPER], [0.18, RED], [0.08, GOLD]].forEach(([r, c], k) => parts.push(rod(r, 0.14, 'z', x, y, z + 0.06 + k * 0.01, c, 24)));
    for (const [dx, dy] of [[0.06, 0.05], [-0.2, -0.16]]) { parts.push(rod(0.014, 0.5, 'z', x + dx, y + dy, z + 0.4, PLANK_D, 6), box(0.1, 0.02, 0.12, x + dx, y + dy, z + 0.6, PAPER), box(0.02, 0.1, 0.12, x + dx, y + dy, z + 0.6, RED)); }
  }
  // ── 왼쪽 벽 무기 걸이: 아래 받침 · 위 가로대 · 목검 · 활 · 불 지팡이 · 단검 · 힐러 지팡이 ──
  { const x = ox - 4.62, z0 = oz - 0.2, len = 2.8;
    parts.push(box(0.46, 0.14, len, x, FLOOR + 0.07, z0, PLANK_D), box(0.1, 0.09, len, x - 0.1, FLOOR + 1.02, z0, BEAM));
    for (const s of [-1, 1]) parts.push(box(0.12, 1.12, 0.1, x - 0.1, FLOOR + 0.56, z0 + s * (len / 2 - 0.05), BEAM));
    const y = FLOOR + 0.14, X = x + 0.04;
    woodSword(parts, X, y, z0 - 1.12, 1.15); woodSword(parts, X, y, z0 - 0.8, 1.05);
    parts.push(paint(new THREE.TorusGeometry(0.6, 0.032, 6, 18, Math.PI * 0.8).rotateZ(-Math.PI * 0.4).rotateY(Math.PI / 2).translate(X, y + 0.62, z0 - 0.02), 0x9a6038), box(0.012, 1.14, 0.012, X, y + 0.62, z0 - 0.2, PAPER)); // 활
    parts.push(cyl(0.03, 1.25, X, y + 0.62, z0 + 0.4, PLANK_D), ball(0.1, X, y + 1.3, z0 + 0.4, 0x5aa8f0), paint(new THREE.TorusGeometry(0.12, 0.022, 6, 14).rotateY(Math.PI / 2).translate(X, y + 1.3, z0 + 0.4), GOLD)); // 마법사 지팡이
    parts.push(box(0.03, 0.34, 0.07, X + 0.02, y + 0.85, z0 + 0.72, STEEL), box(0.05, 0.04, 0.18, X + 0.02, y + 0.66, z0 + 0.72, GOLD), box(0.045, 0.16, 0.045, X + 0.02, y + 0.57, z0 + 0.72, 0x5e3c24)); // 단검
    parts.push(cyl(0.028, 1.2, X, y + 0.6, z0 + 1.08, 0xf4ead4), box(0.05, 0.26, 0.08, X, y + 1.28, z0 + 1.08, 0xf5a8b8), box(0.05, 0.08, 0.26, X, y + 1.28, z0 + 1.08, 0xf5a8b8)); // 힐러 지팡이
  }
  for (const [x, z] of TRAIN_DUMMIES) {
    parts.push(disc(0.62, 0.015, x, FLOOR + 0.003, z, 0xe6cf9e)); // 흩어진 모래
    for (let k = 0; k < 6; k++) parts.push(paint(new THREE.BoxGeometry(0.22, 0.012, 0.02).rotateY(k * 1.3).translate(x + Math.cos(k * 2.1) * 0.5, FLOOR + 0.018, z + Math.sin(k * 2.1) * 0.5), STRAW)); // 떨어진 짚
    dummy(parts, x, z);
  }
  // ── 앞 오른쪽 짚단 둘 · 앞 왼쪽 목검 통 ──
  for (const [dy, w, dz] of [[0.24, 1.0, 0], [0.64, 0.72, 0.03]]) { parts.push(box(w, 0.42, 0.62, ox + 4.25, FLOOR + dy - 0.03, oz + 3.25 + dz, STRAW)); for (const s of [-1, 1]) parts.push(box(0.05, 0.435, 0.635, ox + 4.25 + s * w * 0.28, FLOOR + dy - 0.03, oz + 3.25 + dz, STRAW_D)); }
  parts.push(cyl(0.26, 0.6, ox - 4.3, FLOOR + 0.3, oz + 3.3, PLANK, 0.3, 14), cyl(0.285, 0.05, ox - 4.3, FLOOR + 0.16, oz + 3.3, STEEL, 0.29, 14), cyl(0.305, 0.05, ox - 4.3, FLOOR + 0.48, oz + 3.3, STEEL, 0.31, 14), cyl(0.25, 0.02, ox - 4.3, FLOOR + 0.6, oz + 3.3, 0x4a3424, 0.25, 14));
  for (const [dx, dz, l] of [[-0.1, 0.05, 0.9], [0.09, -0.08, 1.0], [0.07, 0.11, 0.82]]) woodSword(parts, ox - 4.3 + dx, FLOOR + 0.3, oz + 3.3 + dz, l);
  // 옆 벽 창 (햇살 드는 하늘빛 유리 · 나무 살)
  for (const [x, z] of [[L + 0.12, oz + 2.3], [R - 0.12, oz + 2.3], [R - 0.12, oz - 0.5]]) parts.push(box(0.05, 0.9, 1.0, x, 1.75, z, BEAM), box(0.07, 0.76, 0.86, x, 1.75, z, 0xbfe6f5), box(0.09, 0.76, 0.05, x, 1.75, z, BEAM), box(0.09, 0.05, 0.86, x, 1.75, z, BEAM));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createTrainView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(trainGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}
