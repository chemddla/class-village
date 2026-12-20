// 사육장·과수원 관리소 안 (화면): 울타리 옆 관리 건물에 들어오면 보인다. 자리·막힘은 shared/house.js RANCH_* · ORCHARD_*
// 둘 다 통나무 벽(가로 통나무 줄) · 판자 바닥 · 앞 벽은 낮게(카메라 쪽), 가운데 1.2m 문 · 문 옆 공사 게시판은 main.js 가 따로 세운다
// 사육장 관리소: 짚을 흩뿌린 바닥 · 뒤 벽 장부 계산대 (펼친 장부 · 깃펜 · 종 · 발바닥 도장) 와 위 '기르는 몬스터' 게시판 · 창으로 보이는 풀밭
//   왼쪽 뒤 건초 더미 · 사료 자루 · 오른쪽 벽 빗·솔·양동이 선반 · 물통 · 벽에 건 고삐 줄
// 과수원 관리소: 뒤 벽 저울 계산대 (접시 저울 · 사과 바구니 · 가격표) 와 위 과일 그림판 · 왼쪽 벽 층층 과일 상자 (사과 · 배 · 귤)
//   오른쪽 벽 농기구 걸이 (갈퀴 · 삽 · 가지치기 가위) · 물뿌리개와 통 · 가운데 과일 고르는 탁자 · 뒤 벽 위 말린 과일 줄
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RANCH_ROOM, RANCH_COUNTER, ORCHARD_ROOM, ORCHARD_COUNTER } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

const box = (w, h, d, x, y, z, color, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), color);
const cyl = (rBot, h, x, y, z, color, rTop = rBot, seg = 10) => paint(new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y, z), color);
const rod = (r, len, axis, x, y, z, color, seg = 8) => paint(new THREE.CylinderGeometry(r, r, len, seg).rotateX(axis === 'z' ? Math.PI / 2 : 0).rotateZ(axis === 'x' ? Math.PI / 2 : 0).translate(x, y, z), color);
const ball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 8) => paint(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).scale(sx, sy, sz).translate(x, y, z), color);
const WALL_H = 2.4;
const LOG = 0x9a6a45, LOG_D = 0x7d5434, LOG_END = 0xe3b87f, PLANK = 0xd9a86c, PLANK_D = 0xb98a52, THATCH = 0xd9b35a, THATCH_D = 0xc49a45;
const ROPE = 0xcdb48a, IRON = 0x8a9098, PAPER = 0xfff6e0, INK = 0x4e3322;
const APPLE = [0xd9443a, 0xe8574a, 0xc73a35], PEAR = 0xc8d64a, ORANGE = 0xf5922a, LEAF = 0x5fae46;
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // 늘 같은 흩어짐

// 방 껍데기: 판자 바닥 · 통나무 벽 셋 (가로 통나무 줄, 모서리 나이테) · 낮은 앞 벽 (가운데 문) · 문 앞 깔개
function shell(parts, R, rug) {
  const { x: ox, z: oz, w: W, d: D } = R;
  const L = ox - W / 2, Rx = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  parts.push(box(40, 0.1, 30, ox, -0.12, oz, 0x2e2a26)); // 방 밖은 어두운 바닥
  for (let i = 0; i < W / 0.4; i++) parts.push(box(0.38, 0.08, D, L + 0.2 + i * 0.4, 0.04, oz, i % 2 ? PLANK : 0xcf9c60)); // 판자 바닥 (세로 줄)
  const logs = (len, x, z, sideways, h) => {
    for (let y = 0.14; y < h; y += 0.27) {
      const g = rod(0.14, len, sideways ? 'z' : 'x', 0, 0.1 + y, 0, Math.round(y / 0.27) % 2 ? LOG : LOG_D, 8);
      parts.push(g.translate(x, 0, z));
    }
  };
  logs(W + 0.2, ox, B, false, WALL_H);
  logs(D, L, oz, true, WALL_H);
  logs(D, Rx, oz, true, WALL_H);
  for (const [x, z] of [[L, B], [Rx, B]]) for (let y = 0.14; y < WALL_H; y += 0.54) parts.push(cyl(0.12, 0.03, x, 0.1 + y, z + 0.12, LOG_END));
  const side = (W - 1.2) / 2;
  logs(side, L + side / 2, F, false, 0.5);
  logs(side, Rx - side / 2, F, false, 0.5);
  parts.push(box(1.1, 0.02, 0.65, ox, 0.09, F - 0.45, rug[0]), box(0.9, 0.022, 0.45, ox, 0.092, F - 0.45, rug[1])); // 문 앞 깔개
  return { L, Rx, B, F, ox, oz };
}
// 뒤 벽 창: 통나무 테 + 바깥 풀밭과 하늘 (그림) + 십자 창살
function backWindow(parts, x, y, z) {
  parts.push(box(1.0, 0.75, 0.04, x, y, z, 0x9fd3e6), box(1.0, 0.3, 0.045, x, y - 0.22, z + 0.005, 0x8cc65a));
  for (const s of [-1, 1]) parts.push(box(0.1, 0.85, 0.1, x + s * 0.52, y, z + 0.03, LOG_D), box(1.14, 0.1, 0.1, x, y + s * 0.42, z + 0.03, LOG_D));
  parts.push(box(0.04, 0.75, 0.06, x, y, z + 0.03, INK), box(1.0, 0.04, 0.06, x, y, z + 0.03, INK));
}
// 계산대: 판자 앞판 + 굵은 상판 (위 윗면 높이를 돌려준다)
function counter(parts, C, face, trim) {
  const { x: cx, z: cz, w: cw, d: cd } = C, top = 0.95;
  parts.push(box(cw, top - 0.1, cd, cx, 0.1 + (top - 0.1) / 2, cz, face), box(cw + 0.1, 0.07, cd + 0.1, cx, top + 0.035, cz, trim));
  for (let i = 0; i < 6; i++) parts.push(box(0.02, top - 0.2, 0.02, cx - cw / 2 + (i + 0.5) * (cw / 6), 0.1 + (top - 0.1) / 2, cz + cd / 2 + 0.005, PLANK_D));
  return top + 0.07;
}
// 건초 뭉치 (끈 둘)
function bale(parts, x, y, z, w = 0.7, h = 0.4, d = 0.45, ry = 0) {
  parts.push(box(w, h, d, x, y + h / 2, z, THATCH, ry));
  for (const e of [-0.22, 0.22]) parts.push(box(0.03, h + 0.02, d + 0.02, x + Math.cos(ry) * e * w, y + h / 2, z - Math.sin(ry) * e * w, THATCH_D, ry));
}
// 과일 하나 (밑이 y)
function fruit(parts, x, y, z, kind, k = 0) {
  if (kind === 'pear') parts.push(ball(0.07, x, y + 0.065, z, PEAR), ball(0.045, x, y + 0.14, z, PEAR));
  else if (kind === 'orange') parts.push(ball(0.07, x, y + 0.07, z, ORANGE));
  else parts.push(ball(0.075, x, y + 0.07, z, APPLE[k % 3], 1, 0.9, 1), rod(0.008, 0.05, 'y', x, y + 0.15, z, INK, 4));
}
// 판자 상자에 과일 가득 (x, z 가운데, y 바닥)
function fruitCrate(parts, x, y, z, w, d, kind) {
  parts.push(box(w, 0.26, d, x, y + 0.13, z, PLANK), box(w + 0.02, 0.03, d + 0.02, x, y + 0.2, z, PLANK_D), box(w + 0.02, 0.03, d + 0.02, x, y + 0.06, z, PLANK_D));
  const n = Math.max(2, Math.round(w / 0.15)), m = Math.max(2, Math.round(d / 0.15));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) fruit(parts, x - w / 2 + (i + 0.5) * (w / n), y + 0.2, z - d / 2 + (j + 0.5) * (d / m), kind, i + j);
}

function ranchGeometry() {
  seed = 11;
  const parts = [];
  const { L, Rx, B, F, ox } = shell(parts, RANCH_ROOM, [0xb0503a, 0xd9b35a]);
  // 바닥에 흩뿌린 짚
  for (let i = 0; i < 70; i++) parts.push(box(0.22, 0.01, 0.025, L + 0.3 + rand() * (Rx - L - 0.6), 0.09, B + 0.3 + rand() * (F - B - 0.9), THATCH, rand() * Math.PI));
  // ── 뒤 벽 장부 계산대: 펼친 장부와 깃펜 · 종 · 발바닥 도장과 인주 · 우유 병 ──
  const C = RANCH_COUNTER, ty = counter(parts, C, 0xa8503a, PLANK), cx = C.x, cz = C.z;
  parts.push(box(0.5, 0.03, 0.34, cx - 0.4, ty + 0.015, cz + 0.05, PAPER), box(0.012, 0.035, 0.34, cx - 0.4, ty + 0.02, cz + 0.05, 0x8a5a36)); // 장부
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) parts.push(box(0.17, 0.004, 0.012, cx - 0.4 + s * 0.12, ty + 0.032, cz - 0.07 + i * 0.05, 0xb8a888));
  parts.push(rod(0.006, 0.28, 'x', cx - 0.15, ty + 0.06, cz + 0.12, 0xfffaf0, 5).rotateZ(0.5).translate(0, 0, 0), ball(0.03, cx - 0.05, ty + 0.12, cz + 0.12, 0xfffaf0, 2.2, 0.6, 1, 6)); // 깃펜
  parts.push(cyl(0.05, 0.015, cx + 0.95, ty + 0.008, cz + 0.12, 0xd9b44a), ball(0.04, cx + 0.95, ty + 0.05, cz + 0.12, 0xffd84a), ball(0.012, cx + 0.95, ty + 0.095, cz + 0.12, 0xd9b44a)); // 종
  parts.push(cyl(0.05, 0.12, cx + 0.3, ty + 0.06, cz - 0.05, LOG_D), ball(0.06, cx + 0.3, ty + 0.14, cz - 0.05, 0x7a4a2e, 1, 0.6, 1), cyl(0.06, 0.02, cx + 0.55, ty + 0.01, cz - 0.05, 0xc0392b, 0.06, 12)); // 발바닥 도장 · 인주
  for (const k of [0, 1]) parts.push(cyl(0.045, 0.18, cx + 0.62 + k * 0.12, ty + 0.09, cz + 0.12, 0xfafafa, 0.04), cyl(0.03, 0.03, cx + 0.62 + k * 0.12, ty + 0.195, cz + 0.12, 0x4a8cff)); // 우유 병
  // 뒤 벽: 가운데 '기르는 몬스터' 게시판 (코르크 판 · 몬스터 그림 쪽지와 압정) · 양옆 창
  { const by = 1.75, bz = B + 0.16;
    parts.push(box(1.5, 0.85, 0.04, cx, by, bz, LOG_D), box(1.38, 0.73, 0.03, cx, by, bz + 0.015, 0xc89a62));
    const tones = [0xfff6e0, 0xe8f4ff, 0xfff0f4, 0xf0ffe8];
    for (let i = 0; i < 8; i++) {
      const x = cx - 0.5 + (i % 4) * 0.33, y = by + 0.17 - Math.floor(i / 4) * 0.34;
      parts.push(box(0.24, 0.26, 0.01, x, y, bz + 0.035, tones[i % 4]), ball(0.05, x, y - 0.02, bz + 0.042, [0xf2c4cf, 0x9fd3e6, 0xffd84a, 0xa8d8a0][(i * 3) % 4], 1, 1, 0.3), ball(0.018, x, y + 0.11, bz + 0.045, 0xd9443a));
    }
    for (const s of [-1, 1]) backWindow(parts, cx + s * 1.7, 1.55, B + 0.15); }
  // 위 들보에 건 고삐 줄과 종 달린 목줄
  for (const [x, c] of [[ox - 0.6, ROPE], [ox + 0.6, 0x8a4a2e]]) parts.push(paint(new THREE.TorusGeometry(0.16, 0.02, 5, 14).translate(x, 2.05, B + 0.2), c), ball(0.03, x, 1.88, B + 0.22, 0xd9b44a));
  // ── 왼쪽 뒤: 건초 더미 (아래 셋 · 위 둘 · 맨 위 하나) + 쇠스랑 · 앞에 사료 자루 둘 ──
  { const hx = 62.9, hz = -181.8;
    for (const [dx, dy, dz] of [[0, 0, -0.5], [0, 0, 0], [0, 0, 0.5], [0, 0.4, -0.25], [0, 0.4, 0.25], [0, 0.8, 0]]) bale(parts, hx + dx, 0.08 + dy, hz + dz, 1.2, 0.4, 0.48);
    parts.push(rod(0.022, 1.5, 'y', hx + 0.72, 0.85, hz + 0.8, LOG_D, 6));
    for (const k of [-1, 0, 1]) parts.push(rod(0.01, 0.25, 'y', hx + 0.72 + k * 0.05, 1.7, hz + 0.8, IRON, 4)); }
  for (const [dx, c] of [[-0.18, 0xd9c08a], [0.2, 0xe4d2a0]]) {
    const sx = 62.8 + dx, sz = -180.2;
    parts.push(ball(0.26, sx, 0.4, sz, c, 1, 1.35, 0.85, 10), cyl(0.07, 0.1, sx, 0.78, sz, ROPE), box(0.2, 0.14, 0.01, sx, 0.42, sz + 0.23, 0xc0392b));
  }
  // ── 오른쪽 벽: 선반 세 칸 (빗·솔 · 양동이 · 약통) · 앞에 물통 ──
  { const sx = Rx - 0.4, z0 = -181.2;
    for (const y of [0.5, 1.05, 1.6]) parts.push(box(0.5, 0.05, 2.6, sx, y, z0, PLANK));
    for (const z of [z0 - 1.25, z0 + 1.25]) parts.push(box(0.5, 1.6, 0.05, sx, 0.85, z, PLANK_D));
    for (let i = 0; i < 4; i++) { const z = z0 - 0.9 + i * 0.6; parts.push(cyl(0.12, 0.22, sx, 0.64, z, i % 2 ? IRON : 0x6b8aa8, 0.14), rod(0.008, 0.26, 'x', sx, 0.8, z, IRON, 4)); } // 양동이
    for (let i = 0; i < 5; i++) { const z = z0 - 1.0 + i * 0.5; parts.push(box(0.1, 0.05, 0.25, sx, 1.11, z, [0x8a5a36, 0xc89a62][i % 2]), box(0.08, 0.04, 0.22, sx, 1.155, z, 0x3a2a1e)); } // 솔
    for (let i = 0; i < 6; i++) { const z = z0 - 1.05 + i * 0.42; parts.push(cyl(0.06, 0.16, sx, 1.705, z, [0xfafafa, 0xa8d8ff, 0xffd0a0][i % 3], 0.06), cyl(0.065, 0.04, sx, 1.8, z, [0x22b866, 0xe8384a][i % 2])); } } // 약통
  { const wx = 69.2, wz = -178.6; // 나무 물통 (테 둘 · 물)
    parts.push(cyl(0.38, 0.55, wx, 0.375, wz, PLANK_D, 0.4, 14), cyl(0.405, 0.04, wx, 0.25, wz, IRON, 0.405, 14), cyl(0.405, 0.04, wx, 0.52, wz, IRON, 0.405, 14), cyl(0.35, 0.02, wx, 0.6, wz, 0x9ed4e8, 0.35, 14)); }
  // 앞 왼쪽 구석: 기댄 울타리 판자 몇 장 (고칠 것)
  for (let i = 0; i < 3; i++) parts.push(paint(new THREE.BoxGeometry(0.16, 1.1, 0.04).rotateX(-0.2).translate(L + 0.3 + i * 0.2, 0.62, F - 0.75), i % 2 ? PLANK : PLANK_D));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

function orchardGeometry() {
  seed = 23;
  const parts = [];
  const { L, Rx, B, F, ox } = shell(parts, ORCHARD_ROOM, [0x6f9a48, 0xe8d49a]);
  // ── 뒤 벽 저울 계산대: 접시 저울 · 사과 바구니 · 가격표 · 금전함 ──
  const C = ORCHARD_COUNTER, ty = counter(parts, C, 0x8fae6a, PLANK), cx = C.x, cz = C.z;
  { const sx = cx - 0.6, sz = cz; // 접시 저울: 받침 · 기둥 · 가로대 · 접시 둘 (한쪽에 사과)
    parts.push(box(0.3, 0.05, 0.18, sx, ty + 0.025, sz, IRON), rod(0.02, 0.3, 'y', sx, ty + 0.2, sz, IRON), rod(0.012, 0.44, 'x', sx, ty + 0.35, sz, 0xd9b44a));
    for (const s of [-1, 1]) parts.push(rod(0.004, 0.14, 'y', sx + s * 0.2, ty + 0.28, sz, IRON, 4), cyl(0.09, 0.02, sx + s * 0.2, ty + 0.2 + (s < 0 ? -0.02 : 0.02), sz, 0xd9b44a, 0.09, 12));
    fruit(parts, sx - 0.2, ty + 0.19, sz, 'apple'); }
  { const bx = cx + 0.1, bz = cz + 0.05; // 사과 바구니 (손잡이)
    parts.push(cyl(0.16, 0.18, bx, ty + 0.09, bz, 0xa77c4a, 0.2, 12), paint(new THREE.TorusGeometry(0.17, 0.015, 4, 12, Math.PI).translate(bx, ty + 0.18, bz), 0x8a6236));
    for (let i = 0; i < 6; i++) fruit(parts, bx + Math.cos(i * 1.05) * 0.1, ty + 0.15 + (i > 3 ? 0.04 : 0), bz + Math.sin(i * 1.05) * 0.1, 'apple', i); }
  parts.push(box(0.3, 0.16, 0.22, cx + 0.75, ty + 0.08, cz - 0.05, 0xf4d9a8), box(0.1, 0.06, 0.02, cx + 0.75, ty + 0.12, cz + 0.06, 0x7a6248)); // 금전함
  parts.push(rod(0.006, 0.2, 'y', cx + 0.45, ty + 0.1, cz + 0.2, LOG_D, 4), box(0.16, 0.1, 0.01, cx + 0.45, ty + 0.22, cz + 0.2, PAPER)); // 가격표
  // 뒤 벽: 가운데 과일 그림판 (나무 테 · 큰 사과·배·귤 그림) · 양옆 창 · 창 사이 말린 과일 줄
  { const by = 1.75, bz = B + 0.16;
    parts.push(box(1.4, 0.75, 0.04, cx, by, bz, LOG_D), box(1.28, 0.63, 0.03, cx, by, bz + 0.015, 0xfff3dc));
    [['apple', -0.4], ['pear', 0], ['orange', 0.4]].forEach(([k, dx]) => {
      const c = k === 'apple' ? APPLE[0] : k === 'pear' ? PEAR : ORANGE;
      parts.push(paint(new THREE.CircleGeometry(0.15, 14).translate(cx + dx, by - 0.05, bz + 0.032), c), paint(new THREE.CircleGeometry(0.05, 6).scale(1.6, 0.6, 1).translate(cx + dx + 0.08, by + 0.13, bz + 0.033), LEAF));
    });
    for (const s of [-1, 1]) backWindow(parts, cx + s * 1.7, 1.55, B + 0.15); }
  for (let i = 0; i <= 12; i++) { const t = i / 12, x = L + 0.4 + t * (Rx - L - 0.8), y = 2.25 - 0.15 * Math.sin(Math.PI * t); if (i % 2) parts.push(ball(0.04, x, y - 0.05, B + 0.25, i % 4 === 1 ? 0xd98a3a : 0xc0583a, 1, 0.5, 1, 6)); else parts.push(ball(0.012, x, y, B + 0.25, ROPE, 1, 1, 1, 4)); } // 말린 과일 줄
  // ── 왼쪽 벽: 층층 과일 상자 (아래 둘 · 가운데 둘 · 위 하나) ──
  { const x = L + 0.55, z0 = -181.4;
    const rows = [[0.08, [[-0.65, 'apple'], [0.65, 'pear']]], [0.36, [[-0.65, 'orange'], [0.65, 'apple']]], [0.64, [[0, 'pear']]]];
    for (const [y, list] of rows) for (const [dz, kind] of list) fruitCrate(parts, x, y, z0 + dz, 0.7, 1.15, kind); }
  // ── 오른쪽 벽: 농기구 걸이 (판 · 못 · 갈퀴 · 삽 · 가지치기 가위 · 감은 밧줄) ──
  { const wx = Rx - 0.14, z0 = -181.2;
    parts.push(box(0.04, 1.3, 2.6, wx, 1.25, z0, PLANK), box(0.05, 0.06, 2.7, wx, 1.92, z0, LOG_D));
    // 갈퀴
    parts.push(rod(0.02, 1.3, 'y', wx - 0.08, 1.15, z0 - 0.9, LOG_D, 6), box(0.03, 0.04, 0.4, wx - 0.08, 1.82, z0 - 0.9, IRON));
    for (let k = 0; k < 6; k++) parts.push(rod(0.006, 0.12, 'y', wx - 0.08, 1.76, z0 - 1.08 + k * 0.07, IRON, 4));
    // 삽
    parts.push(rod(0.02, 1.1, 'y', wx - 0.08, 1.2, z0 - 0.3, LOG_D, 6), box(0.03, 0.32, 0.22, wx - 0.08, 0.6, z0 - 0.3, IRON), box(0.04, 0.05, 0.16, wx - 0.08, 1.75, z0 - 0.3, LOG_D));
    // 가지치기 가위 (손잡이 둘 · 날)
    for (const s of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.03, 0.4, 0.03).rotateX(s * 0.18).translate(wx - 0.06, 1.25, z0 + 0.35 + s * 0.04), 0xd9443a));
    parts.push(box(0.025, 0.16, 0.05, wx - 0.06, 1.52, z0 + 0.35, IRON));
    parts.push(paint(new THREE.TorusGeometry(0.15, 0.035, 6, 14).rotateY(Math.PI / 2).translate(wx - 0.06, 1.35, z0 + 0.95), ROPE)); }
  { const gx = -46.8, gz = -178.6; // 물뿌리개 · 나무 통
    parts.push(cyl(0.22, 0.45, gx + 0.1, 0.32, gz - 0.1, PLANK_D, 0.24, 12), cyl(0.245, 0.03, gx + 0.1, 0.2, gz - 0.1, IRON, 0.245, 12), cyl(0.245, 0.03, gx + 0.1, 0.45, gz - 0.1, IRON, 0.245, 12));
    parts.push(cyl(0.12, 0.22, gx - 0.15, 0.2, gz + 0.15, 0x4f9a68, 0.11, 12), rod(0.015, 0.3, 'x', gx - 0.3, 0.3, gz + 0.15, 0x4f9a68, 5), paint(new THREE.TorusGeometry(0.08, 0.012, 4, 10, Math.PI).translate(gx - 0.15, 0.32, gz + 0.15), 0x3d7a52)); }
  // ── 가운데: 과일 고르는 탁자 (판자 상판 · 네 다리) · 사과 무더기와 빈 바구니 · 의자 ──
  { const tx = -49.4, tz = -179.6, top = 0.72;
    parts.push(box(1.2, 0.06, 0.8, tx, top, tz, PLANK));
    for (const e of [-1, 1]) for (const f of [-1, 1]) parts.push(box(0.07, top, 0.07, tx + e * 0.52, top / 2 + 0.05, tz + f * 0.33, LOG_D));
    for (let i = 0; i < 9; i++) fruit(parts, tx - 0.3 + (i % 3) * 0.14 + (i > 5 ? 0.07 : 0), top + 0.03 + (i > 5 ? 0.08 : 0), tz - 0.1 + Math.floor(i / 3) * 0.12 * (i > 5 ? 0 : 1), i % 4 === 3 ? 'pear' : 'apple', i);
    parts.push(cyl(0.14, 0.16, tx + 0.35, top + 0.11, tz + 0.05, 0xa77c4a, 0.18, 12)); }
  // 앞 오른쪽 구석: 어린 과일나무 화분
  { const px = Rx - 0.5, pz = F - 0.55;
    parts.push(cyl(0.18, 0.34, px, 0.27, pz, 0xc8714a, 0.22, 12), rod(0.03, 0.6, 'y', px, 0.7, pz, LOG_D, 6), ball(0.3, px, 1.15, pz, 0x6fae4a), ball(0.2, px + 0.15, 1.05, pz + 0.1, 0x5fa443));
    for (let i = 0; i < 4; i++) parts.push(ball(0.04, px + Math.cos(i * 1.6) * 0.26, 1.08 + (i % 2) * 0.1, pz + Math.sin(i * 1.6) * 0.26, APPLE[i % 3])); }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// 들어갔을 때만 만들어 보여 준다
function lazyRoom(scene, make) {
  let mesh = null;
  return (v) => {
    if (v && !mesh) {
      mesh = addOutline(new THREE.Mesh(make(), vertexColorToon), 0.02);
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
    if (mesh) mesh.visible = !!v;
  };
}
export function createBarnView(scene) {
  const ranch = lazyRoom(scene, ranchGeometry), orchard = lazyRoom(scene, orchardGeometry);
  return { show(which) { ranch(which === 'ranch'); orchard(which === 'orchard'); } };
}
