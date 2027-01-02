// 마법탑 안 (화면): 짙은 푸른 돌벽과 별 깔린 바닥. 가운데 뒤 부여대 위에 룬이 떠 있고, 뒤 벽 둥근 별 창 양옆에 책장
// 왼쪽 벽: 약초 탁자 (병 · 사발 · 양피지) · 오른쪽: 보글거리는 큰 솥 · 앞 구석: 책 더미와 별 지구본 · 천장 아래 떠 있는 촛불들
// 자리·막힘은 shared/house.js MAGIC_*
import * as THREE from 'three';
import { mergeParts } from './weld.js';
import { MAGIC_ROOM, MAGIC_COUNTER, MAGIC_SOLIDS } from '../../shared/house.js';
import { RUNES } from '../../shared/runes.js';
import { paint, addOutline } from './materials.js';
import { floorToon } from './ground-tex.js';

const box = (w, h, d, x, y, z, color, rz = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, rTop = r, seg = 12) => paint(new THREE.CylinderGeometry(rTop, r, h, seg).translate(x, y, z), color);
const rod = (r, len, axis, x, y, z, color, seg = 8) => paint(new THREE.CylinderGeometry(r, r, len, seg).rotateX(axis === 'z' ? Math.PI / 2 : 0).rotateZ(axis === 'x' ? Math.PI / 2 : 0).translate(x, y, z), color);
const ball = (r, x, y, z, color, seg = 10) => paint(new THREE.SphereGeometry(r, seg, seg - 2).translate(x, y, z), color);
const disc = (r, h, x, y, z, color, seg = 32) => cyl(r, h, x, y, z, color, r, seg);
const ring = (r, t, x, y, z, color, rx = Math.PI / 2, rz = 0) => paint(new THREE.TorusGeometry(r, t, 8, 36).rotateX(rx).rotateZ(rz).translate(x, y, z), color);
const gem = (r, x, y, z, color, sy = 1.6) => paint(new THREE.OctahedronGeometry(r).scale(1, sy, 1).translate(x, y, z), color);
const WALL_H = 2.6, FLOOR = 0.11;
const STONE = [0x59608a, 0x535a82, 0x626a96, 0x4d5479], GROUT = 0x3b4164, WALL = 0x6d74a3, WALL_D = 0x575e8b, BEAM = 0x3a3254, TRIM = 0xd9b24e;
const WOOD = 0x7a5138, WOOD_D = 0x5a3a2a, PAPER = 0xfff4da, CLOTH = 0x6a4aa8, CLOTH_D = 0x4e3486, GLASS = 0x8fd8ff;
const BOOKS = [0xb8483c, 0x3f6fb0, 0x3f8a5a, 0xd9a03c, 0x8a5ab0, 0xc87a9a, 0x4a4a68];

// 바닥에 눕힌 별 (끝 n 개)
function star(r, x, y, z, color, n = 5, inner = 0.45, up = false) {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n + Math.PI / 2, k = i % 2 ? r * inner : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false });
  return paint((up ? g : g.rotateX(-Math.PI / 2)).translate(x, y, z), color);
}
// 책 한 줄 (x 를 따라 · 앞 +z)
function bookRow(parts, x0, x1, y, z, seed) {
  let x = x0, i = seed;
  while (x < x1 - 0.05) {
    const w = 0.055 + ((i * 7) % 4) * 0.014, h = 0.25 + ((i * 5) % 4) * 0.025, lean = i % 9 === 4 ? 0.16 : 0;
    if (i % 11 !== 7) parts.push(box(w, h, 0.24, x + w / 2 + (lean ? 0.03 : 0), y + h / 2, z, BOOKS[i % BOOKS.length], lean), box(w + 0.004, 0.025, 0.245, x + w / 2 + (lean ? 0.03 : 0), y + h * 0.72, z, TRIM, lean));
    x += w + (lean ? 0.08 : 0.008);
    i++;
  }
}
function shelf(parts, x, z, w, d, seed) {
  const H = 2.2, y0 = FLOOR;
  parts.push(box(w, H, 0.05, x, y0 + H / 2, z - d / 2 + 0.03, WOOD_D));
  for (const s of [-1, 1]) parts.push(box(0.08, H, d, x + s * (w / 2 - 0.04), y0 + H / 2, z, WOOD));
  for (let k = 0; k <= 4; k++) parts.push(box(w, 0.06, d, x, y0 + 0.05 + k * 0.52, z, WOOD));
  parts.push(box(w + 0.12, 0.1, d + 0.08, x, y0 + H + 0.02, z, WOOD_D), gem(0.09, x, y0 + H + 0.2, z, GLASS));
  for (let k = 0; k < 4; k++) bookRow(parts, x - w / 2 + 0.12, x + w / 2 - (k === 1 ? 0.75 : 0.12), y0 + 0.08 + k * 0.52, z + 0.02, seed + k * 3);
  parts.push(ball(0.13, x + w / 2 - 0.4, y0 + 0.08 + 0.52 + 0.19, z + 0.04, 0xb79cff), cyl(0.09, 0.07, x + w / 2 - 0.4, y0 + 0.08 + 0.52 + 0.035, z + 0.04, TRIM, 0.06)); // 수정 구슬
}

function magicGeometry() {
  const { x: ox, z: oz, w: W, d: D } = MAGIC_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const { x: cx, z: cz, w: cw, d: cd } = MAGIC_COUNTER;
  const [, sL, sR, herb, pot, pile, globe] = MAGIC_SOLIDS;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x1c1a2c)]; // 방 밖은 어두운 바닥
  // 바닥: 네모난 돌 (줄마다 어긋남)
  parts.push(box(W, 0.08, D, ox, 0.04, oz, GROUT));
  for (let r = 0; r < D / 0.8; r++) for (let c = -1; c < W / 1 + 1; c++) {
    const x0 = Math.max(L, L + c + (r % 2) * 0.5), x1 = Math.min(R, L + c + 1 + (r % 2) * 0.5);
    if (x1 - x0 > 0.06) parts.push(box(x1 - x0 - 0.035, 0.03, 0.765, (x0 + x1) / 2, 0.095, B + r * 0.8 + 0.4, STONE[(r * 5 + c * 3 + 40) % 4]));
  }
  // 가운데 별 깔개: 보라 둥근 천 · 금테 · 큰 별과 둘레 작은 별
  { const z = oz + 0.75, y = FLOOR;
    parts.push(disc(1.7, 0.02, ox, y + 0.006, z, TRIM), disc(1.62, 0.02, ox, y + 0.013, z, CLOTH), disc(1.28, 0.02, ox, y + 0.02, z, TRIM), disc(1.23, 0.02, ox, y + 0.027, z, CLOTH_D));
    parts.push(star(1.05, ox, y + 0.036, z, 0xffe08a, 8, 0.42), disc(0.24, 0.02, ox, y + 0.046, z, CLOTH), star(0.17, ox, y + 0.056, z, 0xffffff));
    for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; parts.push(star(0.09, ox + Math.cos(a) * 1.45, y + 0.024, z + Math.sin(a) * 1.45, k % 3 ? 0xd8c8ff : 0xffe08a, 4, 0.35)); }
  }
  // 벽: 큰 돌벽 · 아래 짙은 띠 · 금빛 줄 · 앞 벽은 낮게, 가운데 1.2m 문
  const wall = (len, x, z, sideways, h) => {
    const g = [box(len, h, 0.2, 0, 0.1 + h / 2, 0, WALL)], rows = Math.floor(h / 0.42);
    for (let r = 0; r < rows; r++) for (let a = -len / 2 + 0.45 + (r % 2) * 0.45; a < len / 2 - 0.2; a += 0.9) if ((r * 3 + Math.round(a * 2)) % 3 === 0) g.push(box(0.82, 0.36, 0.23, Math.min(a, len / 2 - 0.45), 0.1 + r * 0.42 + 0.21, 0, (r + Math.round(a)) % 2 ? WALL_D : 0x7a82b2));
    g.push(box(len + 0.02, 0.2, 0.27, 0, 0.2, 0, BEAM), box(len + 0.04, 0.12, 0.28, 0, 0.1 + h - 0.06, 0, BEAM));
    if (h > 1) g.push(box(len + 0.01, 0.045, 0.25, 0, 0.1 + h - 0.2, 0, TRIM));
    for (const k of g) parts.push((sideways ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.2) / 2;
  wall(side, L + side / 2, F, false, 0.5);
  wall(side, R - side / 2, F, false, 0.5);
  parts.push(box(1.1, 0.02, 0.55, ox, FLOOR + 0.01, F - 0.4, TRIM), box(0.98, 0.02, 0.43, ox, FLOOR + 0.016, F - 0.4, CLOTH)); // 문 앞 깔개
  // 뒤 벽 둥근 별 창: 밤하늘 유리 · 금테 · 초승달과 별
  { const y = 1.75, z = B + 0.12;
    parts.push(rod(0.72, 0.06, 'z', ox, y, z, TRIM, 36), rod(0.63, 0.06, 'z', ox, y, z + 0.015, 0x26356e, 36));
    parts.push(rod(0.27, 0.03, 'z', ox - 0.16, y + 0.12, z + 0.04, 0xffe9a0, 24), rod(0.24, 0.03, 'z', ox - 0.05, y + 0.18, z + 0.05, 0x26356e, 24));
    for (const [dx, dy, r] of [[0.28, 0.24, 0.1], [0.36, -0.12, 0.07], [0.05, -0.32, 0.09], [-0.36, -0.2, 0.06], [-0.4, 0.28, 0.05]]) parts.push(star(r, ox + dx, y + dy, z + 0.05, 0xffffff, 4, 0.35, true));
    parts.push(box(0.05, 1.28, 0.05, ox, y, z + 0.045, TRIM), box(1.28, 0.05, 0.05, ox, y, z + 0.045, TRIM));
  }
  shelf(parts, sL[0], sL[1], sL[2], sL[3], 2);
  shelf(parts, sR[0], sR[1], sR[2], sR[3], 5);
  // ── 부여대: 돌 받침 · 보라 천을 덮은 상판 · 가운데 룬 판 · 위에 떠 있는 룬들 (속성마다 하나) ──
  { const top = FLOOR + 0.9, y = top + 0.08, f = cz + cd / 2;
    parts.push(box(cw - 0.2, top - FLOOR, cd - 0.16, cx, (top + FLOOR) / 2, cz, WALL_D), box(cw, 0.12, cd, cx, FLOOR + 0.06, cz, BEAM), box(cw + 0.08, 0.09, cd + 0.08, cx, top + 0.035, cz, BEAM));
    parts.push(box(0.9, 0.012, cd + 0.1, cx, y + 0.004, cz, CLOTH), box(0.9, 0.5, 0.02, cx, top - 0.19, f + 0.05, CLOTH), box(0.9, 0.05, 0.026, cx, top - 0.42, f + 0.05, TRIM), star(0.17, cx, top - 0.17, f + 0.06, 0xffe08a, 8, 0.42, true));
    for (const s of [-1, 1]) parts.push(gem(0.1, cx + s * 0.76, FLOOR + 0.5, f - 0.06, GLASS));
    parts.push(disc(0.3, 0.05, cx, y + 0.03, cz, TRIM), disc(0.25, 0.05, cx, y + 0.04, cz, 0x2e2850), star(0.2, cx, y + 0.066, cz, 0xd8c8ff, 6, 0.55));
    RUNES.forEach((r, k) => { // 떠 있는 룬 돌: 둥근 원을 그리며
      const a = (k * Math.PI * 2) / RUNES.length, x = cx + Math.cos(a) * 0.62, z = cz + Math.sin(a) * 0.3, h = y + 0.52 + (k % 2) * 0.1;
      parts.push(gem(0.085, x, h, z, r.color, 1.45));
    });
    parts.push(gem(0.16, cx, y + 0.5, cz, 0xe9dcff, 1.7));
    parts.push(box(0.36, 0.05, 0.26, cx - 0.78, y + 0.02, cz + 0.08, 0x8a3a4a), box(0.33, 0.03, 0.24, cx - 0.78, y + 0.055, cz + 0.08, PAPER)); // 펼친 주문책
    parts.push(cyl(0.045, 0.14, cx + 0.86, y + 0.07, cz - 0.12, PAPER), gem(0.03, cx + 0.86, y + 0.18, cz - 0.12, 0xffb84a), cyl(0.045, 0.1, cx + 0.72, y + 0.05, cz + 0.16, 0x6cd0a8)); // 초와 물약병
  }
  // ── 왼쪽 약초 탁자 ──
  { const [x, z, w, d] = herb, top = FLOOR + 0.82;
    for (const s of [-1, 1]) parts.push(box(w * 0.8, top - FLOOR, 0.1, x, (top + FLOOR) / 2, z + s * (d / 2 - 0.12), WOOD_D));
    parts.push(box(w, 0.08, d, x, top, z, WOOD), box(w * 0.7, 0.05, d - 0.3, x, FLOOR + 0.25, z, WOOD));
    const y = top + 0.04;
    [[-0.9, 0x6cd0a8], [-0.66, 0xf08a9a], [-0.42, 0x8fb8ff]].forEach(([dz, c], k) => parts.push(ball(0.1, x - 0.05, y + 0.1, z + dz, c), cyl(0.035, 0.14, x - 0.05, y + 0.22, z + dz, c), cyl(0.045, 0.04, x - 0.05, y + 0.3 + (k % 2) * 0.01, z + dz, 0xb98a58)));
    parts.push(cyl(0.1, 0.12, x + 0.02, y + 0.06, z + 0.02, 0xc9c2b8, 0.15), rod(0.025, 0.26, 'x', x + 0.06, y + 0.17, z + 0.03, 0xe6dfd2)); // 막자사발
    parts.push(box(0.34, 0.012, 0.44, x, y + 0.006, z + 0.56, PAPER), rod(0.035, 0.42, 'x', x, y + 0.03, z + 0.86, PAPER), ...[0, 1, 2].map((k) => box(0.22, 0.004, 0.02, x, y + 0.014, z + 0.46 + k * 0.09, 0x9a8468)));
    for (let k = 0; k < 5; k++) { const zz = z - 0.9 + k * 0.45; parts.push(rod(0.012, 0.16, 'z', x - 0.18, 1.78, zz, WOOD_D), ...[0, 1, 2].map((j) => ball(0.07, x - 0.18 + (j - 1) * 0.03, 1.62 - j * 0.09, zz, [0x7fbf5a, 0xa884d8, 0xe8a0b8][k % 3], 7))); } // 말리는 약초
    parts.push(rod(0.025, d, 'z', x - 0.18, 1.86, z, WOOD));
  }
  // ── 오른쪽 큰 솥: 돌 받침 · 장작불 · 초록 물약과 거품 ──
  { const [x, z] = pot;
    parts.push(disc(0.58, 0.06, x, FLOOR + 0.03, z, WALL_D, 20));
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.4; parts.push(rod(0.05, 0.5, 'x', 0, 0, 0, WOOD_D).rotateY(a).translate(x + Math.cos(a) * 0.12, FLOOR + 0.1, z - Math.sin(a) * 0.12)); }
    for (let k = 0; k < 5; k++) { const a = k * 1.256; parts.push(paint(new THREE.ConeGeometry(0.09, 0.26, 6).translate(x + Math.cos(a) * 0.17, FLOOR + 0.24, z + Math.sin(a) * 0.17), k % 2 ? 0xff8a2a : 0xffc84a)); }
    const y = FLOOR + 0.62;
    parts.push(paint(new THREE.SphereGeometry(0.46, 18, 12, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.72).translate(x, y, z), 0x34304a), ring(0.36, 0.055, x, y + 0.29, z, 0x4a4566), disc(0.34, 0.02, x, y + 0.27, z, 0x7be0a0, 20));
    for (const [dx, dz, r] of [[0.1, 0.06, 0.09], [-0.12, -0.05, 0.07], [0, -0.16, 0.05], [-0.06, 0.15, 0.06]]) parts.push(ball(r, x + dx, y + 0.29, z + dz, 0xb6f5c8));
    for (const [dy, dx, r] of [[0.62, 0.05, 0.06], [0.82, -0.08, 0.045], [1.0, 0.03, 0.03]]) parts.push(ball(r, x + dx, y + dy, z, 0xb6f5c8));
    parts.push(rod(0.025, 0.8, 'x', 0, 0, 0, 0xb98a58).rotateZ(1.1).translate(x + 0.18, y + 0.52, z)); // 젓는 막대
  }
  // ── 앞 왼쪽 책 더미 · 앞 오른쪽 별 지구본 ──
  { const [x, z] = pile;
    [[0.62, 0.46, 0.1], [0.56, 0.42, -0.25], [0.5, 0.4, 0.3], [0.44, 0.34, -0.1]].forEach(([w, d, a], k) => { const y = FLOOR + 0.07 + k * 0.13;
      parts.push(paint(new THREE.BoxGeometry(w, 0.115, d).rotateY(a).translate(x, y, z), BOOKS[(k * 2) % 7]), paint(new THREE.BoxGeometry(w - 0.03, 0.08, d + 0.012).rotateY(a).translate(x + 0.02, y, z), PAPER)); });
    parts.push(paint(new THREE.ConeGeometry(0.2, 0.46, 14).rotateZ(-0.12).translate(x, FLOOR + 0.8, z), CLOTH), disc(0.32, 0.03, x, FLOOR + 0.58, z, CLOTH_D, 20), cyl(0.205, 0.05, x, FLOOR + 0.62, z, TRIM, 0.19)); // 마법사 모자
  }
  { const [x, z] = globe;
    parts.push(cyl(0.26, 0.06, x, FLOOR + 0.03, z, WOOD_D, 0.22, 16), cyl(0.05, 0.42, x, FLOOR + 0.26, z, WOOD));
    parts.push(ball(0.28, x, FLOOR + 0.82, z, 0x32417e, 16), ring(0.38, 0.022, x, FLOOR + 0.82, z, TRIM, Math.PI / 2 - 0.35), ring(0.36, 0.02, x, FLOOR + 0.82, z, TRIM, 0.2));
    for (const [a, b] of [[1.2, 0.3], [1.9, -0.2], [1.5, 0.7], [0.8, -0.1], [2.3, 0.4]]) parts.push(ball(0.03, x + Math.cos(a) * Math.cos(b) * 0.28, FLOOR + 0.82 + Math.sin(b) * 0.28, z + Math.sin(a) * Math.cos(b) * 0.28, 0xffe9a0, 6));
  }
  // 떠 있는 촛불
  for (const [dx, dz, h] of [[-2.9, 0.6, 2.0], [-1.9, -1.6, 2.3], [2.2, -1.4, 2.25], [2.9, 1.4, 2.05], [-3.3, 2.4, 2.2], [3.5, -2.2, 2.35]]) parts.push(cyl(0.05, 0.2, ox + dx, h, oz + dz, PAPER), gem(0.04, ox + dx, h + 0.16, oz + dz, 0xffb84a, 1.9));
  // 옆 벽 별 깃발
  for (const [x, z] of [[R - 0.13, oz + 1.6], [R - 0.13, oz - 2.2], [L + 0.13, oz + 1.9]]) parts.push(box(0.03, 0.95, 0.6, x, 1.6, z, CLOTH), box(0.045, 0.06, 0.66, x, 2.09, z, TRIM), box(0.04, 0.05, 0.6, x, 1.13, z, TRIM), star(0.2, 0, 0, 0, 0xffe08a, 5, 0.45, true).rotateY(Math.PI / 2).translate(x + (x > ox ? -0.03 : 0.015), 1.62, z));
  return mergeParts(parts);
}

export function createMagicView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(magicGeometry(), floorToon('stone')), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}
