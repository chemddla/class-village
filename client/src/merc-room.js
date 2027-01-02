// 고양이 용병 사무소 안 (화면): 바깥(mercs.js office)과 같은 통나무 벽 · 남색과 금색 · 붉은 방패
// 뒤 가운데: 단장 책상과 의자, 그 위 발바닥 방패와 깃발 둘 · 뒤 왼쪽: 의뢰판 · 뒤 오른쪽: 용병 모두의 얼굴 명패
// 왼쪽: 무기 걸이와 사냥터 지도 탁자 · 오른쪽: 벽난로와 차 탁자 (들른 용병이 쉬는 곳) · 앞 구석: 무기 통과 짐 상자. 자리·막힘은 shared/house.js MERC_*
import * as THREE from 'three';
import { mergeParts } from './weld.js';
import { MERC_ROOM, MERC_COUNTER } from '../../shared/house.js';
import { MERCS, GROUNDS } from '../../shared/mercs.js';
import { CAT_COATS } from './villager/animal-head.js';
import { MERC_COATS } from './villager/merc-wear.js';
import { paint, addOutline } from './materials.js';
import { floorToon } from './ground-tex.js';

const box = (w, h, d, x, y, z, color, rz = 0, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, rTop = r, seg = 14) => paint(new THREE.CylinderGeometry(rTop, r, h, seg).translate(x, y, z), color);
const rod = (r, len, axis, x, y, z, color, seg = 8) => paint(new THREE.CylinderGeometry(r, r, len, seg).rotateX(axis === 'z' ? Math.PI / 2 : 0).rotateZ(axis === 'x' ? Math.PI / 2 : 0).translate(x, y, z), color);
const ball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1) => paint(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z), color);
const FLOOR = 0.11, WALL_H = 2.7, LOG_R = 0.15;
const LOG = [0x8a6a50, 0x7d5f47], LOG_END = 0xd9b98a, OAK = [0xb98a5c, 0xb08254, 0xc29466, 0xa87a4e], WOOD = 0x9a6c44, WOOD_D = 0x5e4230;
const NAVY = 0x44598a, NAVY_D = 0x33446c, RED = 0xc8433c, GOLD = 0xe9b949, CREAM = 0xfff3dc, STEEL = 0xc7ced6, STEEL_D = 0x8d97a3, STONE = [0xa9a49b, 0x9a958c, 0xb8b3a9];

// 붉은 방패와 발바닥 (앞 +z · 바깥 간판과 같은 무늬)
function crest(parts, x, y, z, s) {
  const shield = (k, depth, dz, c) => { const p = new THREE.Shape(); p.moveTo(-0.42 * k, 0.42 * k); p.lineTo(0.42 * k, 0.42 * k); p.lineTo(0.42 * k, -0.05 * k); p.quadraticCurveTo(0.36 * k, -0.4 * k, 0, -0.56 * k); p.quadraticCurveTo(-0.36 * k, -0.4 * k, -0.42 * k, -0.05 * k); parts.push(paint(new THREE.ExtrudeGeometry(p, { depth, bevelEnabled: false }).translate(x, y, z + dz), c)); };
  shield(1.16 * s, 0.05, 0, GOLD); shield(s, 0.05, 0.03, RED);
  for (const [r, dx, dy] of [[0.15, 0, -0.12], [0.065, -0.19, 0.06], [0.07, -0.07, 0.17], [0.07, 0.07, 0.17], [0.065, 0.19, 0.06]]) parts.push(ball(r * s, x + dx * s, y + dy * s, z + 0.09, CREAM, 1, 0.9, 0.3));
}
// 세워 둔 검 (칼끝이 아래, 벽 쪽 x 로 기대지 않고 곧게) · w 칼날 폭
function sword(parts, x, y, z, len, w, grip = RED) {
  parts.push(box(0.04, len * 0.7, w, x, y + len * 0.37, z, STEEL), box(0.05, len * 0.62, w * 0.22, x, y + len * 0.37, z, STEEL_D), box(0.07, 0.06, w * 2.6, x, y + len * 0.74, z, GOLD), cyl(0.028, len * 0.2, x, y + len * 0.86, z, grip), ball(0.045, x, y + len * 0.98, z, GOLD));
}

function roomGeometry() {
  const { x: ox, z: oz, w: W, d: D } = MERC_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2a2420)]; // 방 밖은 어두운 바닥
  // 마루: 옆으로 긴 넓은 판자
  parts.push(box(W, 0.08, D, ox, 0.04, oz, WOOD_D));
  for (let i = 0; i < D / 0.5; i++) for (const [a, b] of i % 2 ? [[0, 3.4], [3.4, 9]] : [[0, 5.8], [5.8, 9]]) parts.push(box(b - a - 0.025, 0.03, 0.475, L + (a + b) / 2, 0.095, B + 0.25 + i * 0.5, OAK[(i * 3 + Math.round(a)) % 4]));
  // 통나무 벽: 뒤·양옆은 높게, 앞은 두 줄만 낮게 (가운데 1.2m 문)
  const rows = Math.round(WALL_H / (LOG_R * 2));
  for (let i = 0; i < rows; i++) {
    const y = LOG_R + i * LOG_R * 2, c = LOG[i % 2], over = i % 2 ? 0.2 : 0.05, side = 0.25 - over;
    parts.push(rod(LOG_R, W + over * 2, 'x', ox, y, B, c, 10));
    for (const x of [L, R]) parts.push(rod(LOG_R, D + side * 2, 'z', x, y, oz, c, 10));
    if (i < 2) for (const s of [-1, 1]) { const len = W / 2 + over - 0.6; parts.push(rod(LOG_R, len, 'x', ox + s * (0.6 + len / 2), y, F, c, 10), rod(LOG_R * 0.82, 0.02, 'x', ox + s * 0.59, y, F, LOG_END, 10)); }
  }
  for (const x of [L, R]) parts.push(box(0.36, 0.12, D + 0.5, x, WALL_H + 0.06, oz, WOOD_D));
  parts.push(box(W + 0.5, 0.12, 0.36, ox, WALL_H + 0.06, B, WOOD_D));
  for (const s of [-1, 1]) parts.push(box(0.14, 0.72, 0.34, ox + s * 0.62, 0.36, F, WOOD_D)); // 문설주
  // 문 앞 깔개 · 문에서 책상까지 남색 양탄자 (금 테 · 크림 발바닥)
  parts.push(box(1.1, 0.02, 0.5, ox, FLOOR + 0.01, F - 0.42, 0x8d6b4a));
  { const cz = oz + 0.55, w = 2.5, d = 3.2;
    parts.push(box(w, 0.016, d, ox, FLOOR + 0.006, cz, GOLD), box(w - 0.14, 0.016, d - 0.14, ox, FLOOR + 0.012, cz, NAVY_D), box(w - 0.36, 0.016, d - 0.36, ox, FLOOR + 0.018, cz, NAVY));
    for (const [r, dx, dz] of [[0.42, 0, 0.3], [0.18, -0.52, -0.18], [0.2, -0.2, -0.48], [0.2, 0.2, -0.48], [0.18, 0.52, -0.18]]) parts.push(cyl(r, 0.012, ox + dx, FLOOR + 0.03, cz + dz, CREAM, r, 24));
  }

  // ── 단장 책상: 참나무 몸 · 남색 천 · 앞의 작은 방패 · 펼친 명부, 도장, 촛불 ── 뒤에 높은 의자
  { const { x, z, w, d } = MERC_COUNTER, top = FLOOR + 0.78, f = z + d / 2;
    parts.push(box(w, top - FLOOR, d, x, (top + FLOOR) / 2, z, WOOD), box(w + 0.14, 0.08, d + 0.12, x, top + 0.04, z, WOOD_D));
    for (const s of [-1, 1]) parts.push(box(0.12, top - FLOOR, 0.04, x + s * (w / 2 - 0.06), (top + FLOOR) / 2, f + 0.01, WOOD_D), box(0.66, 0.5, 0.02, x + s * 0.74, FLOOR + 0.4, f + 0.01, 0xb2825a));
    parts.push(box(0.68, 0.02, d + 0.15, x, top + 0.09, z, NAVY), box(0.68, 0.6, 0.02, x, top - 0.2, f + 0.075, NAVY), box(0.68, 0.06, 0.025, x, top - 0.48, f + 0.075, GOLD));
    crest(parts, x, top - 0.16, f + 0.085, 0.42);
    const y = top + 0.1;
    for (const s of [-1, 1]) parts.push(box(0.27, 0.03, 0.36, x + s * 0.135, y + 0.02, z + 0.02, CREAM, s * 0.07), box(0.17, 0.006, 0.22, x + s * 0.135, y + 0.034, z + 0.02, 0xd9c6a2, s * 0.07));
    parts.push(cyl(0.05, 0.08, x - 0.5, y + 0.02, z - 0.08, NAVY_D), box(0.012, 0.26, 0.03, x - 0.47, y + 0.17, z - 0.08, 0xffffff, -0.3)); // 잉크병과 깃펜
    parts.push(cyl(0.09, 0.03, x + 0.62, y - 0.005, z - 0.12, GOLD), cyl(0.045, 0.2, x + 0.62, y + 0.1, z - 0.12, CREAM), ball(0.035, x + 0.62, y + 0.24, z - 0.12, 0xffa53a, 0.8, 1.6, 0.8)); // 촛불
    for (const [dx, dz, c] of [[-0.86, 0.02, RED], [-0.99, 0.02, 0x6f8a4a], [-0.925, 0.02, NAVY]]) parts.push(rod(0.055, 0.4, 'z', x + dx, y + (c === NAVY ? 0.13 : 0.035), z + dz, CREAM), rod(0.06, 0.06, 'z', x + dx, y + (c === NAVY ? 0.13 : 0.035), z + dz, c)); // 의뢰서 두루마리
    parts.push(cyl(0.06, 0.05, x + 0.94, y + 0.005, z + 0.08, WOOD_D), ball(0.05, x + 0.94, y + 0.07, z + 0.08, RED)); // 도장
    const cz = z - 0.98;
    parts.push(box(0.78, 0.4, 0.62, x, FLOOR + 0.2, cz, WOOD_D), box(0.7, 0.1, 0.56, x, FLOOR + 0.45, cz, RED), box(0.84, 1.2, 0.12, x, FLOOR + 0.62, cz - 0.3, WOOD_D), box(0.66, 0.72, 0.06, x, FLOOR + 0.82, cz - 0.23, RED));
    for (const s of [-1, 1]) parts.push(ball(0.075, x + s * 0.37, FLOOR + 1.27, cz - 0.3, GOLD), box(0.1, 0.08, 0.5, x + s * 0.38, FLOOR + 0.68, cz, WOOD_D));
  }
  // 책상 위 벽: 큰 방패 · 엇갈린 검 · 양쪽 붉은 깃발
  { const z = B + LOG_R + 0.03, y = 2.0;
    for (const s of [-1, 1]) {
      parts.push(box(0.1, 1.45, 0.03, ox, y, z + 0.01, STEEL, s * 0.95), box(0.32, 0.06, 0.05, ox - s * 0.45, y - 0.32, z + 0.02, GOLD, s * 0.95), box(0.07, 0.24, 0.05, ox - s * 0.57, y - 0.405, z + 0.02, WOOD_D, s * 0.95));
      const bx = ox + s * 1.12;
      parts.push(rod(0.03, 0.56, 'x', bx, 2.5, z + 0.03, WOOD_D), box(0.44, 0.95, 0.03, bx, 2.0, z + 0.03, RED), box(0.44, 0.07, 0.04, bx, 1.58, z + 0.03, GOLD));
      for (const k of [-1, 0, 1]) parts.push(cyl(0.035, 0.07, bx + k * 0.15, 1.5, z + 0.03, GOLD, 0.02, 8));
      for (const [r, dx, dy] of [[0.075, 0, -0.05], [0.032, -0.09, 0.05], [0.034, -0.032, 0.1], [0.034, 0.032, 0.1], [0.032, 0.09, 0.05]]) parts.push(ball(r, bx + dx, 2.08 + dy, z + 0.05, CREAM, 1, 0.9, 0.3));
    }
    crest(parts, ox, y + 0.03, z + 0.05, 0.86);
  }
  // ── 뒤 왼쪽 의뢰판: 지붕 달린 코르크 판 · 압정 꽂은 의뢰서 여섯 (몬스터 그림 · 별 등급) ──
  { const x = L + 1.85, z = B + LOG_R + 0.05, y = 1.5;
    parts.push(box(2.1, 1.12, 0.08, x, y, z, WOOD_D), box(1.92, 0.94, 0.04, x, y, z + 0.035, 0xd9b27c), box(2.3, 0.1, 0.24, x, y + 0.6, z + 0.06, NAVY));
    const MON = [0x9a6a3c, 0x8a90b0, 0x6f9a52, 0xb07ab8, 0x5a9aa0, 0xd0803c];
    MON.forEach((c, k) => {
      const X = x - 0.62 + (k % 3) * 0.62 + (k % 2) * 0.03, Y = y + (k < 3 ? 0.23 : -0.23), r = [-0.05, 0.04, -0.03, 0.05, -0.04, 0.03][k];
      parts.push(box(0.42, 0.4, 0.014, X, Y, z + 0.062, k === 4 ? 0xffe3a8 : CREAM, r), ball(0.024, X, Y + 0.17, z + 0.075, k % 2 ? NAVY : RED));
      parts.push(ball(0.09, X, Y + 0.04, z + 0.068, c, 1.1, 1, 0.2)); // 몬스터 얼굴
      for (const s of [-1, 1]) parts.push(ball(0.035, X + s * 0.065, Y + 0.12, z + 0.068, c, 1, 1.2, 0.3), ball(0.016, X + s * 0.035, Y + 0.05, z + 0.088, 0x3a2e28, 1, 1.2, 0.4));
      for (let j = 0; j <= k % 3; j++) parts.push(paint(new THREE.OctahedronGeometry(0.036).scale(1, 1, 0.3).translate(X + (j - (k % 3) / 2) * 0.09, Y - 0.11, z + 0.072), GOLD));
    });
  }
  // ── 뒤 오른쪽 용병 명패: 두 줄, 모두의 얼굴 (제 털 색 · 귀) ── 단장과 부단장은 윗줄 금테
  { const x = R - 1.55, z = B + LOG_R + 0.04, y = 1.72;
    parts.push(box(2.5, 1.36, 0.06, x, y, z, WOOD_D), box(2.36, 1.22, 0.03, x, y, z + 0.03, NAVY));
    const cols = Math.ceil(MERCS.length / 2), gap = 2.28 / cols, q = Math.min(1, gap / 0.57); // 한 줄에 다섯이면 조금 작게
    MERCS.forEach((m, k) => {
      const at = parts.length, X = x + (k % cols - (cols - 1) / 2) * gap, Y = y + (k < cols ? 0.3 : -0.3), c = CAT_COATS[MERC_COATS[m.id]], ink = 0x3a2e28;
      parts.push(rod(0.25, 0.03, 'z', X, Y, z + 0.055, k < 2 ? GOLD : WOOD, 24), rod(0.215, 0.03, 'z', X, Y, z + 0.066, CREAM, 24));
      for (const s of [-1, 1]) parts.push(paint(new THREE.ConeGeometry(0.06, 0.12, 4).rotateY(Math.PI / 4).scale(1, 1, 0.35).rotateZ(-s * 0.3).translate(X + s * 0.085, Y + 0.115, z + 0.09), m.id === 'captain' ? c.stripe : c.fur), ball(0.018, X + s * 0.055, Y + 0.005, z + 0.128, ink, 1, 1.25, 0.4));
      parts.push(ball(0.14, X, Y - 0.01, z + 0.085, c.fur, 1.08, 0.92, 0.3), ball(0.05, X, Y - 0.05, z + 0.118, c.white ?? CREAM, 1.3, 0.8, 0.3), ball(0.014, X, Y - 0.03, z + 0.135, 0xd98a86, 1.2, 0.8, 0.4), box(0.018, 0.06, 0.01, X, Y + 0.085, z + 0.122, c.stripe));
      if (q < 1) for (const g of parts.slice(at)) g.translate(-X, -Y, 0).scale(q, q, 1).translate(X, Y, 0);
    });
  }
  // ── 왼쪽 벽 무기 걸이: 큰 검 · 기사 검 · 쌍검 · 불꽃 스태프 · 둥근 방패 ──
  { const x = L + 0.38, z0 = oz - 0.6, len = 2.4;
    parts.push(box(0.5, 0.14, len, x, FLOOR + 0.07, z0, WOOD), box(0.09, 0.1, len, x - 0.12, FLOOR + 0.98, z0, WOOD_D));
    for (const s of [-1, 1]) parts.push(box(0.12, 1.15, 0.1, x - 0.12, FLOOR + 0.57, z0 + s * (len / 2 - 0.05), WOOD_D), ball(0.07, x - 0.12, FLOOR + 1.18, z0 + s * (len / 2 - 0.05), GOLD));
    const y = FLOOR + 0.14;
    sword(parts, x, y, z0 - 0.86, 1.65, 0.2, NAVY); sword(parts, x, y, z0 - 0.36, 1.25, 0.12); sword(parts, x, y, z0 + 0.02, 1.0, 0.09, 0x4a7a5a); sword(parts, x, y, z0 + 0.3, 1.0, 0.09, 0x4a7a5a);
    parts.push(cyl(0.03, 1.35, x, y + 0.68, z0 + 0.64, WOOD_D, 0.025), ball(0.06, x, y + 1.42, z0 + 0.64, 0xff8a2e, 1, 1.3, 1)); // 불꽃 스태프: 세 갈래 가지가 불씨를 감싼다
    for (const a of [0.4, 2.5, 4.6]) parts.push(paint(new THREE.CylinderGeometry(0.012, 0.018, 0.2, 6).translate(x + Math.cos(a) * 0.07, y + 1.42, z0 + 0.64 + Math.sin(a) * 0.07), WOOD_D));
    for (const [r, c, k] of [[0.3, WOOD_D, 0], [0.26, RED, 1], [0.1, GOLD, 2]]) parts.push(rod(r, 0.06, 'x', x + 0.02 + k * 0.02, y + 0.32, z0 + 0.96, c, 22));
  }
  // ── 사냥터 지도 탁자: 양피지 지도 (들판·숲·늪, 열리면 사막·설산) · 깃발 핀 · 나침반 · 두루마리 ──
  { const x = -26.9, z = oz + 0.4, top = FLOOR + 0.66;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.12, top - FLOOR, 0.12, x + sx * 0.7, (top + FLOOR) / 2, z + sz * 0.44, WOOD_D));
    parts.push(box(1.7, 0.09, 1.2, x, top + 0.02, z, WOOD), box(1.6, 0.06, 0.06, x, FLOOR + 0.2, z, WOOD_D));
    const y = top + 0.075;
    parts.push(box(1.36, 0.015, 0.92, x, y, z, 0xf3dfb0), rod(0.035, 0.96, 'z', x - 0.68, y + 0.02, z, 0xe2c78e), rod(0.035, 0.96, 'z', x + 0.68, y + 0.02, z, 0xe2c78e));
    [[-0.36, 0.12, 0.27, 0xa8c86a], [0.08, -0.14, 0.25, 0x5f8f4e], [0.42, 0.16, 0.2, 0x6fa8a0], ...(GROUNDS.desert ? [[0.47, -0.25, 0.16, 0xe6bd72]] : []), ...(GROUNDS.mount ? [[-0.27, -0.31, 0.13, 0xeef4fa]] : [])].forEach(([dx, dz, r, c], k) => {
      parts.push(paint(new THREE.CylinderGeometry(r, r, 0.012, 20).scale(1.05, 1, 0.85).translate(x + dx, y + 0.012, z + dz), c));
      parts.push(cyl(0.012, 0.24, x + dx, y + 0.13, z + dz, WOOD_D), box(0.13, 0.08, 0.012, x + dx + 0.07, y + 0.21, z + dz, [RED, NAVY, GOLD, RED, NAVY][k])); // 깃발 핀
    });
    for (const [dx, dz] of [[-0.02, -0.26], [0.16, -0.2], [0.05, -0.04]]) parts.push(cyl(0.05, 0.12, x + dx, y + 0.07, z + dz, 0x3f6e3c, 0.005, 7)); // 숲의 작은 나무
    parts.push(cyl(0.085, 0.04, x - 0.5, y + 0.03, z - 0.3, GOLD), cyl(0.065, 0.045, x - 0.5, y + 0.032, z - 0.3, CREAM), box(0.02, 0.012, 0.1, x - 0.5, y + 0.06, z - 0.3, RED, 0, 0.6)); // 나침반
  }
  // ── 오른쪽 벽 벽난로: 돌 쌓은 몸 · 장작불 · 나무 선반 위 잔과 화분 · 앞 양탄자와 방석 둘 ──
  { const x = R - 0.32, z = oz + 0.2, X = x - 0.36;
    parts.push(box(0.78, 0.12, 2.1, x - 0.02, FLOOR + 0.06, z, STONE[1]));
    for (let r = 0; r < 4; r++) for (const s of [-1, 1]) parts.push(box(0.62, 0.27, 0.48 + (r % 2) * 0.06, x, FLOOR + 0.26 + r * 0.28, z + s * (0.7 - (r % 2) * 0.03), STONE[(r + (s > 0 ? 1 : 0)) % 3]));
    parts.push(box(0.62, 0.3, 1.94, x, FLOOR + 1.37, z, STONE[0]), box(0.1, 1.1, 1.0, x + 0.2, FLOOR + 0.67, z, 0x332a26));
    for (const [dy, w, d] of [[1.98, 0.5, 1.2], [2.42, 0.46, 1.06]]) parts.push(box(w, 0.42, d, x + 0.06, dy, z, STONE[dy > 2 ? 2 : 1]));
    parts.push(box(0.8, 0.1, 2.2, x - 0.02, FLOOR + 1.57, z, WOOD_D));
    for (const [dx, dz, ry] of [[0, -0.1, 0.4], [-0.02, 0.12, -0.35]]) parts.push(paint(new THREE.CylinderGeometry(0.075, 0.075, 0.72, 8).rotateX(Math.PI / 2).rotateY(ry).translate(x - 0.06 + dx, FLOOR + 0.2, z + dz), WOOD_D));
    for (const [dz, h, r] of [[-0.2, 0.42, 0.13], [0.03, 0.62, 0.17], [0.24, 0.36, 0.12]]) parts.push(cyl(r, h, x - 0.02, FLOOR + 0.24 + h / 2, z + dz, 0xff8a2e, 0.01, 8), cyl(r * 0.6, h * 0.62, x - 0.1, FLOOR + 0.24 + h * 0.31, z + dz, 0xffd45a, 0.01, 8));
    const y = FLOOR + 1.62;
    parts.push(cyl(0.05, 0.05, X + 0.24, y + 0.025, z - 0.8, GOLD), cyl(0.06, 0.16, X + 0.24, y + 0.15, z - 0.8, GOLD, 0.11)); // 우승 잔
    parts.push(cyl(0.09, 0.14, X + 0.24, y + 0.07, z + 0.82, RED, 0.11), ball(0.13, X + 0.24, y + 0.23, z + 0.82, 0x6f9a4a), ball(0.09, X + 0.22, y + 0.33, z + 0.76, 0x86b45a)); // 화분
    parts.push(paint(new THREE.CylinderGeometry(0.85, 0.85, 0.016, 28).scale(0.9, 1, 1.15).translate(R - 1.85, FLOOR + 0.008, z), 0xb0584a), paint(new THREE.CylinderGeometry(0.7, 0.7, 0.016, 28).scale(0.9, 1, 1.15).translate(R - 1.85, FLOOR + 0.014, z), 0xe8c9a0));
    for (const [dz, c] of [[-0.95, NAVY], [0.62, 0x6f8a4a]]) parts.push(ball(0.3, R - 1.65, FLOOR + 0.09, z + dz, c, 1, 0.34, 1), ball(0.035, R - 1.65, FLOOR + 0.19, z + dz, GOLD));
  }
  // 차 탁자: 주전자 · 찻잔 둘 · 생선 접시
  { const x = -20.7, z = oz + 2.0, y = FLOOR + 0.5;
    parts.push(cyl(0.45, 0.07, x, y, z, WOOD, 0.45, 22), cyl(0.09, 0.44, x, FLOOR + 0.24, z, WOOD_D), cyl(0.26, 0.05, x, FLOOR + 0.03, z, WOOD_D));
    parts.push(ball(0.12, x + 0.12, y + 0.14, z - 0.14, NAVY, 1, 0.9, 1), ball(0.03, x + 0.12, y + 0.26, z - 0.14, GOLD), rod(0.025, 0.14, 'x', x - 0.02, y + 0.16, z - 0.14, NAVY));
    for (const [dx, dz] of [[-0.24, -0.08], [0.24, 0.14]]) parts.push(cyl(0.04, 0.08, x + dx, y + 0.075, z + dz, CREAM, 0.055), cyl(0.045, 0.01, x + dx, y + 0.112, z + dz, 0xb06a3a));
    parts.push(cyl(0.15, 0.02, x - 0.06, y + 0.045, z + 0.2, CREAM), ball(0.075, x - 0.07, y + 0.075, z + 0.2, 0x8fb4c8, 1.4, 0.45, 0.7), paint(new THREE.ConeGeometry(0.05, 0.08, 4).rotateZ(-Math.PI / 2).scale(1, 0.4, 1).translate(x + 0.055, y + 0.075, z + 0.2), 0x6f98ae));
  }
  // ── 앞 왼쪽 무기 통 · 앞 오른쪽 짐 상자 ──
  { const x = -27.9, z = oz + 3.1;
    parts.push(cyl(0.3, 0.62, x, FLOOR + 0.31, z, WOOD, 0.34), cyl(0.325, 0.05, x, FLOOR + 0.16, z, STEEL_D, 0.33), cyl(0.345, 0.05, x, FLOOR + 0.5, z, STEEL_D, 0.35), cyl(0.29, 0.02, x, FLOOR + 0.62, z, 0x4a3424));
    for (const [dx, dz, a, c] of [[-0.12, 0.05, 0.14, STEEL], [0.1, -0.08, -0.12, STEEL], [0.04, 0.13, -0.04, 0xd8ae78]]) parts.push(box(0.09, 0.6, 0.035, x + dx, FLOOR + 0.8, z + dz, c, a), box(0.26, 0.05, 0.06, x + dx - a * 0.3, FLOOR + 1.08, z + dz, GOLD, a), box(0.05, 0.18, 0.05, x + dx - a * 0.42, FLOOR + 1.19, z + dz, RED, a));
  }
  { const x = -20.0, z = oz + 3.25;
    parts.push(box(0.8, 0.46, 0.58, x, FLOOR + 0.23, z, WOOD), box(0.84, 0.12, 0.62, x, FLOOR + 0.5, z, WOOD_D), box(0.12, 0.16, 0.04, x, FLOOR + 0.44, z + 0.31, GOLD));
    for (const s of [-1, 1]) parts.push(box(0.07, 0.48, 0.61, x + s * 0.3, FLOOR + 0.24, z, WOOD_D));
    parts.push(rod(0.11, 0.62, 'x', x, FLOOR + 0.67, z, NAVY, 12), rod(0.115, 0.05, 'x', x - 0.18, FLOOR + 0.67, z, GOLD, 12), rod(0.115, 0.05, 'x', x + 0.18, FLOOR + 0.67, z, GOLD, 12)); // 돌돌 만 담요
  }
  // 옆 벽 창 (하늘빛 유리)
  for (const [x, z] of [[L + LOG_R, oz + 2.2], [R - LOG_R, oz - 2.2], [R - LOG_R, oz + 2.4]]) parts.push(box(0.07, 0.96, 1.06, x, 1.7, z, WOOD_D), box(0.09, 0.8, 0.9, x, 1.7, z, 0xbfe6f5), box(0.11, 0.8, 0.05, x, 1.7, z, WOOD_D), box(0.11, 0.05, 0.9, x, 1.7, z, WOOD_D), box(0.2, 0.07, 1.16, x, 1.2, z, WOOD));
  return mergeParts(parts);
}

export function createMercRoomView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(roomGeometry(), floorToon('woodX')), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}
