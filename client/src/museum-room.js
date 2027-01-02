// 박물관 안 (화면): 로비 + 해양관 · 곤충관 · 화석관. 방 자리·막힘·문은 shared/house.js MUSEUM_* · 기증 규칙은 shared/museum.js
// 로비: 대리석 체크 바닥 · 나무 징두리 · 왼쪽 벽 안내 데스크 (나비) · 붉은 융단 · 뒤 벽에 전시관 문 셋 (아치 · 색 테 · 위 이름판: 기증 수 · 잠김)
// 기증 단계(shared/museum.js museumStage)마다 꾸밈이 늘어난다: 1 걸개·바닥 문양 · 2 샹들리에·벽화 · 3 금빛 띠·붉은 줄 · 4 깃발 줄
// 해양관: 어두운 파란 방. 뒤 벽 바다 수조 · 왼쪽 벽 강 수조 · 가운데 계곡 · 늪 수조. 기증된 물고기가 헤엄치고, 수조 아래 이름판 (낸 학생)
// 곤충관: 온실. 가운데 유리 나비 정원 (나는 곤충이 날아다님) · 양쪽 벽 테라리움 (기어 다니는 곤충이 선반 위)
// 화석관: 모래빛 방. 뒤 벽 유리 진열장 (작은 화석 8) · 가운데 무대 (티라노 머리뼈 · 매머드 상아 · 트리케라톱스 뿔 · 공룡 알) · 조명 빛줄기
// 아직 기증 안 된 자리는 빈 받침과 '???' 이름판으로 남는다
import * as THREE from 'three';
import { mergeParts } from './weld.js';
import { MUSEUM_ROOMS, MUSEUM_DESK, OASIS_TANK } from '../../shared/house.js';
import { FISH, BUGS, FOSSILS } from '../../shared/world.js';
import { DESERT_READY } from '../../shared/dungeon.js';
import { WINGS, WING_KEYS, donatedCount, museumStage, MUSEUM_STAGES, toNextStage } from '../../shared/museum.js';
import { paint, addOutline, basic } from './materials.js';
import { floorToon } from './ground-tex.js';
import { bushMesh } from './props.js';
import { exhibitFish, exhibitBug, exhibitFossil } from './museum-models.js';
import { fillTextEmoji } from './emoji-icons.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (rBot, h, x, y, z, color, rTop = rBot, seg = 12) => paint(new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 8) => paint(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).scale(sx, sy, sz).translate(x, y, z), color);
const cone = (r, h, x, y, z, color, seg = 6) => paint(new THREE.ConeGeometry(r, h, seg).translate(x, y, z), color);
const solid = (parts, line = 0.02) => { const m = addOutline(new THREE.Mesh(mergeParts(parts), floorToon('tile')), line); m.frustumCulled = false; return m; };
const see = (color, opacity) => basic(color, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }); // basic: 땅이 휘는 만큼 같이 휜다 (그냥 MeshBasicMaterial 이면 위아래로 떠 보인다)
const GLASS = see(0xcfefff, 0.16);
// 풀숲 (마을·들판과 같은 잎, props.js): list = [[x, y, z, 크기, 색]]. 작게 심으니 중간 모양으로 넉넉하다
function bushes(list) {
  const mesh = bushMesh(list.length, 1), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V3(0, 1, 0), c = new THREE.Color();
  list.forEach(([x, y, z, s, color], i) => { mesh.setMatrixAt(i, m.compose(V3(x, y, z), q.setFromAxisAngle(Y, i * 2.4), V3(s, s, s))); mesh.setColorAt(i, c.set(color)); });
  for (const o of mesh.children) o.frustumCulled = false;
  return mesh;
}
// 작은 꽃: 꽃잎 다섯 + 노란 속. 손톱만 하니 가장 성긴 알로 (한 송이 삼각형 48개)
const bead = (r, x, y, z, color, sy, turn = 0) => paint(new THREE.SphereGeometry(r, 4, 2).scale(1, sy, 0.75).rotateY(-turn).translate(x, y, z), color); // turn: 꽃잎 끝이 바깥을 보게
const blossom = (x, y, z, color) => [...[0, 1, 2, 3, 4].map((k) => bead(0.052, x + Math.cos(k * 1.257) * 0.048, y, z + Math.sin(k * 1.257) * 0.048, color, 0.4, k * 1.257)), bead(0.03, x, y + 0.016, z, 0xffd24a, 0.8)];
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // 늘 같은 흩어짐
const edges = (R) => ({ L: R.x - R.w / 2, Rt: R.x + R.w / 2, B: R.z - R.d / 2, F: R.z + R.d / 2 });

// 방 껍데기: 바닥 (두 색 체크) · 뒤·왼쪽·오른쪽 벽 (아래 징두리 · 위 벽 · 몰딩) · 앞 벽은 낮게 (gap: 앞 벽 가운데 틈 너비)
function shell(parts, R, { floorA, floorB, tile = 0.6, low, high, trim, h = 2.6, gap = 0 }) {
  const { L, Rt, B, F } = edges(R);
  parts.push(box(400, 0.1, 400, R.x, -0.12, R.z, 0x23211f)); // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게)
  parts.push(box(R.w, 0.08, R.d, R.x, 0.04, R.z, floorB));
  for (let i = 0; i < R.w / tile - 0.01; i++) for (let k = 0; k < R.d / tile - 0.01; k++) parts.push(box(tile - 0.03, 0.03, tile - 0.03, L + tile / 2 + i * tile, 0.095, B + tile / 2 + k * tile, (i + k) % 2 ? floorA : floorB));
  const wall = (len, x, z, side, hh) => {
    const lo = Math.min(1.0, hh);
    const g = [box(len, lo, 0.2, 0, 0.1 + lo / 2, 0, low), box(len + 0.02, 0.06, 0.24, 0, 0.1 + lo, 0, trim)];
    if (hh > lo) g.push(box(len, hh - lo, 0.18, 0, 0.1 + lo + (hh - lo) / 2, 0, high), box(len + 0.02, 0.1, 0.24, 0, 0.1 + hh - 0.05, 0, trim));
    for (const k of g) parts.push((side ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(R.w + 0.2, R.x, B, false, h);
  wall(R.d, L, R.z, true, h);
  wall(R.d, Rt, R.z, true, h);
  if (gap) { const s = (R.w - gap) / 2; wall(s, L + s / 2, F, false, 0.5); wall(s, Rt - s / 2, F, false, 0.5); } else wall(R.w + 0.2, R.x, F, false, 0.5);
  return { L, Rt, B, F };
}
// 로비 뒤 벽 큰 문: 아치 문틀 (전시관 색) · 두 짝 문 (위 둥근 유리) · 문 위 상징 (물고기 · 나비 · 뼈) · 앞 깔개
function grandDoor(p, x, z, color, kind) {
  const C = new THREE.Color(color), D = C.clone().multiplyScalar(0.6).getHex();
  p.push(box(1.9, 2.2, 0.14, x, 1.2, z + 0.1, D), paint(new THREE.CircleGeometry(0.95, 20, 0, Math.PI).translate(x, 2.3, z + 0.17), D));
  p.push(box(1.5, 2.2, 0.16, x, 1.2, z + 0.12, 0x2a1a10));
  for (const s of [-1, 1]) {
    p.push(box(0.7, 2.2, 0.18, x + s * 0.37, 1.2, z + 0.13, color), box(0.5, 0.7, 0.19, x + s * 0.37, 0.65, z + 0.13, C.clone().multiplyScalar(0.8).getHex()));
    p.push(paint(new THREE.CircleGeometry(0.22, 14, 0, Math.PI).translate(x + s * 0.37, 1.65, z + 0.23), 0xcfeaf6), box(0.44, 0.5, 0.02, x + s * 0.37, 1.42, z + 0.225, 0xcfeaf6));
    p.push(box(0.05, 0.22, 0.06, x + s * 0.07, 1.15, z + 0.25, 0xe8c050));
  }
  for (let k = 0; k < 9; k++) { const a = Math.PI * (k / 8); p.push(box(0.16, 0.1, 0.06, x + Math.cos(a) * 0.98, 2.3 + Math.sin(a) * 0.98, z + 0.18, k === 4 ? 0xe8c050 : 0xf3ead8)); } // 아치 돌
  const ey = 2.78, ez = z + 0.22, gold = 0xe8c050;
  if (kind === 'fish') p.push(ball(0.12, x, ey, ez, gold, 1.5, 0.75, 0.3), paint(new THREE.ConeGeometry(0.1, 0.14, 3).rotateZ(Math.PI / 2).scale(1, 1, 0.3).translate(x - 0.24, ey, ez), gold));
  if (kind === 'bug') for (const s of [-1, 1]) p.push(ball(0.11, x + s * 0.1, ey + 0.04, ez, gold, 1, 0.8, 0.25), ball(0.07, x + s * 0.08, ey - 0.1, ez, gold, 1, 0.8, 0.25), box(0.03, 0.24, 0.04, x, ey, ez + 0.01, 0x7a5a20));
  if (kind === 'fossil') { p.push(box(0.36, 0.06, 0.05, x, ey, ez, gold)); for (const s of [-1, 1]) for (const t of [-1, 1]) p.push(ball(0.055, x + s * 0.19, ey + t * 0.04, ez, gold)); }
  p.push(paint(new THREE.CylinderGeometry(0.7, 0.7, 0.025, 20).scale(1, 1, 0.5).translate(x, 0.125, z + 0.75), color));
}
// 전시관 앞 벽 문 (로비로): 기둥 둘 · 위 들보 (이름판은 plate) · 바닥 깔개
function portal(p, R, color) {
  const F = R.z + R.d / 2;
  for (const s of [-1, 1]) p.push(box(0.26, 2.3, 0.3, R.x + s * 0.85, 1.25, F, 0xf3ead8), box(0.34, 0.12, 0.38, R.x + s * 0.85, 0.16, F, 0xd8d0c0), box(0.34, 0.12, 0.38, R.x + s * 0.85, 2.38, F, 0xd8d0c0));
  p.push(box(2.1, 0.3, 0.34, R.x, 2.55, F, color), box(2.2, 0.06, 0.38, R.x, 2.73, F, 0xe8c050));
  p.push(paint(new THREE.CylinderGeometry(0.6, 0.6, 0.025, 20).scale(1, 1, 0.5).translate(R.x, 0.125, F - 0.55), color));
}
// 화분 (큰 잎)
function plant(parts, x, z, s = 1) {
  parts.push(cyl(0.18 * s, 0.4 * s, x, 0.3 * s, z, 0xc98a5a, 0.22 * s), cyl(0.2 * s, 0.03, x, 0.5 * s, z, 0x5a3f2a));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; parts.push(ball(0.16 * s, x + Math.cos(a) * 0.14 * s, (0.75 + (i % 3) * 0.14) * s, z + Math.sin(a) * 0.14 * s, i % 2 ? 0x5fa443 : 0x79b85a, 1, 0.5, 0.8, 6)); }
}
// 긴 의자 (along: 'x' 또는 'z')
function bench(parts, x, z, len, along) {
  const g = [box(len, 0.08, 0.45, 0, 0.45, 0, 0xb07a48), box(len, 0.04, 0.45, 0, 0.4, 0, 0x8a5a36)];
  for (const s of [-1, 1]) g.push(box(0.08, 0.4, 0.4, s * (len / 2 - 0.12), 0.2, 0, 0x4a4a4a));
  for (const k of g) parts.push((along === 'z' ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
}

// 글자판 (캔버스): 제목 + 칸마다 [이름, 낸 학생] (없으면 ???). w × h m, cols 칸
function plate(title, cells, w, h, { cols = cells.length || 1, bg = '#f6efdf', fg = '#3a2a1a', dim = '#a99d8a', raw = false } = {}) {
  const px = Math.min(400, 2048 / w);
  const cw = Math.round(w * px), ch = Math.round(h * px);
  const cv = document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const paint = () => { // 제목 속 이모지는 색연필 그림 (그림이 다 되면 판을 다시 그린다)
  c.fillStyle = bg; c.fillRect(0, 0, cw, ch);
  c.strokeStyle = fg; c.lineWidth = Math.max(2, ch * 0.03); c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, cw - c.lineWidth, ch - c.lineWidth);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  let top = 0;
  if (title) { c.fillStyle = fg; c.font = `bold ${Math.round(ch * (cells.length ? 0.2 : 0.42))}px sans-serif`; top = cells.length ? ch * 0.24 : ch; fillTextEmoji(c, title, cw / 2, top / 2 + ch * 0.02, paint); }
  const rows = Math.ceil(cells.length / cols), rh = (ch - top) / Math.max(1, rows), cwid = cw / cols;
  cells.forEach(([name, who], i) => {
    const cx = (i % cols + 0.5) * cwid, cy = top + (Math.floor(i / cols) + 0.5) * rh;
    const big = Math.min(rh * 0.36, cwid / Math.max(4, name.length + 1));
    c.fillStyle = who || raw ? fg : dim; c.font = `bold ${Math.round(big)}px sans-serif`; c.fillText(who || raw ? name : '???', cx, cy - rh * 0.16);
    c.font = `${Math.round(big * 0.72)}px sans-serif`; c.fillText(raw ? who : who ? `기증 ${who}` : '아직 없어요', cx, cy + rh * 0.24);
  });
  tex.needsUpdate = true;
  };
  paint();
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(0xffffff, { map: tex })); // 이름판도 basic (학급 기부함 간판과 같은 까닭)
}
const place = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; return m; };
const cells = (list, got) => list.map((s) => [s.name, got?.[s.id] ?? '']);

// ── 방마다 고정된 그림 ──
function lobbyParts() {
  seed = 7;
  const R = MUSEUM_ROOMS[0], p = [];
  const { L, Rt, B, F } = shell(p, R, { floorA: 0xf2efe8, floorB: 0xd8d2c6, low: 0x8a5a36, high: 0xf3ead8, trim: 0xfffaf0, h: 3.3, gap: 1.4 });
  for (const [x, z] of [[L + 0.25, B + 0.25], [Rt - 0.25, B + 0.25], [L + 0.25, F - 0.25], [Rt - 0.25, F - 0.25]]) p.push(cyl(0.16, 3.3, x, 1.75, z, 0xf8f4ea, 0.14, 10), box(0.42, 0.14, 0.42, x, 0.17, z, 0xe0d8c8), box(0.42, 0.14, 0.42, x, 3.35, z, 0xe0d8c8)); // 네 구석 기둥
  // 붉은 융단: 입구에서 가운데까지 · 뒤 벽 앞 가로로 세 문을 잇는다
  p.push(box(1.3, 0.02, 5.4, R.x, 0.12, -180.0, 0xb0302e), box(1.1, 0.022, 5.2, R.x, 0.121, -180.0, 0xc8443e), box(7.2, 0.02, 1.1, R.x, 0.12, -183.4, 0xb0302e), box(7.0, 0.022, 0.9, R.x, 0.121, -183.4, 0xc8443e));
  grandDoor(p, -3, B, 0x2f6fb0, 'fish'); grandDoor(p, 0, B, 0x4f9a43, 'bug'); grandDoor(p, 3, B, 0xb88a4a, 'fossil');
  // 안내 데스크 (왼쪽 벽 곁, 앞판이 방 쪽 +x): 나무 앞판 · 초록 상판 · 기증 상자 · 방명록 · 종
  const { x: dx, z: dz, w: dw, d: dd } = MUSEUM_DESK;
  p.push(box(dw, 0.9, dd, dx, 0.55, dz, 0x8a5a36), box(dw + 0.08, 0.06, dd + 0.08, dx, 1.02, dz, 0x3f7a52), box(0.02, 0.6, dd - 0.2, dx + dw / 2 + 0.01, 0.6, dz, 0xa87a4c));
  p.push(box(0.28, 0.26, 0.36, dx, 1.18, dz - 0.55, 0xe6d3a8), box(0.04, 0.02, 0.2, dx, 1.315, dz - 0.55, 0x3a2a1a)); // 기증 상자 (틈)
  p.push(box(0.22, 0.03, 0.3, dx, 1.065, dz + 0.1, 0xf8f4ea), box(0.22, 0.032, 0.015, dx, 1.07, dz + 0.1, 0xb0302e)); // 방명록
  p.push(cone(0.06, 0.07, dx + 0.15, 1.1, dz + 0.6, 0xe8c050, 10), ball(0.015, dx + 0.15, 1.15, dz + 0.6, 0xe8c050));
  plant(p, L + 0.55, B + 0.55, 1.2); plant(p, Rt - 0.55, B + 0.55, 1.2);
  bench(p, 4.25, -181.0, 1.6, 'z');
  p.push(box(0.08, 1.3, 0.08, -3.2, 0.75, -178.1, 0x5a3a22), box(1.4, 0.9, 0.08, -3.2, 1.4, -178.15, 0x5a3a22)); // 안내판 기둥·판 (글자는 plate)
  return p;
}
function fishParts(water) {
  seed = 21;
  const R = MUSEUM_ROOMS[1], p = [];
  const { L, Rt, B, F } = shell(p, R, { floorA: 0x223857, floorB: 0x1b2d47, low: 0x23415f, high: 0x2f6390, trim: 0x8fc8e8, gap: 1.4 });
  portal(p, R, 0x2f6fb0);
  for (let i = 0; i < 9; i++) p.push(ball(0.12, L + 1 + i * 1.25, 2.3 + Math.sin(i) * 0.08, B + 0.12, 0x8fc8e8, 2.4, 0.3, 0.2, 6)); // 벽 물결 무늬
  // 수조: 받침장 · 모래 · 물 · 유리 · 윗 테두리 · 돌·해초·산호
  const tank = (x0, x1, z0, z1, top, waterColor, sand, deco) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    p.push(box(w, 0.5, d, cx, 0.3, cz, 0x2a3a52), box(w, 0.06, d, cx, 0.58, cz, sand));
    for (const s of [-1, 1]) p.push(box(w + 0.06, 0.08, 0.06, cx, top + 0.04, cz + s * d / 2, 0x1a2638), box(0.06, 0.08, d + 0.06, cx + s * w / 2, top + 0.04, cz, 0x1a2638)); // 윗 테두리 (뚫려 있어 위에서 들여다보인다)
    for (let i = 0; i < w * d * 3; i++) deco(x0 + 0.1 + rand() * (w - 0.2), z0 + 0.1 + rand() * (d - 0.2));
    const wm = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, top - 0.62, d - 0.04).translate(cx, (top + 0.62) / 2, cz), see(waterColor, 0.22));
    const gm = new THREE.Mesh(new THREE.BoxGeometry(w, top - 0.55, d).translate(cx, (top + 0.55) / 2, cz), GLASS);
    water.push(wm, gm);
  };
  const weed = (x, z, h = 0.5 + rand() * 0.6) => { for (let k = 0; k < 3; k++) p.push(paint(new THREE.ConeGeometry(0.04, h, 4).translate(x + k * 0.03, 0.6 + h / 2, z + k * 0.02), k % 2 ? 0x3f9a5a : 0x2f7a48)); };
  tank(-25.6, -14.4, -185.3, -183.9, 2.25, 0x2f8fd0, 0xe8d8a8, (x, z) => { const r = rand(); if (r < 0.35) weed(x, z); else if (r < 0.6) p.push(ball(0.08 + rand() * 0.06, x, 0.65, z, [0xff8a8a, 0xffb060, 0xf070b0][Math.floor(rand() * 3)], 1, 1.3, 1, 6)); else p.push(ball(0.12 + rand() * 0.1, x, 0.62, z, 0x6a7a8a, 1.3, 0.6, 1, 6)); });
  p.push(box(11.2, 1.6, 0.04, -20, 1.42, -185.28, 0x2c7cc0)); // 바다 수조 뒤판
  tank(-25.9, -24.5, -183.1, -178.1, 2.0, 0x4aa8c8, 0xb8a888, (x, z) => (rand() < 0.5 ? p.push(ball(0.07 + rand() * 0.05, x, 0.63, z, 0x8a8a7a, 1.3, 0.6, 1, 5)) : weed(x, z, 0.4)));
  tank(-22.75, -20.45, -180.85, -179.55, 1.6, 0x7ad0e0, 0xc8c0a8, (x, z) => (rand() < 0.6 ? p.push(ball(0.09, x, 0.64, z, 0x7a9a6a, 1.3, 0.7, 1, 6)) : weed(x, z, 0.35)));
  tank(-19.15, -16.85, -180.85, -179.55, 1.6, 0x6a9a4a, 0x5a4a32, (x, z) => weed(x, z, 0.6));
  for (let i = 0; i < 5; i++) p.push(paint(new THREE.CylinderGeometry(0.12, 0.12, 0.01, 10).translate(-18.9 + i * 0.5, 1.58, -180.6 + (i % 2) * 0.6), 0x5fa443)); // 늪 수련잎
  if (DESERT_READY) { // 오른쪽 벽 오아시스 수조: 모래와 갈대, 붉은 돌
    const T = OASIS_TANK;
    tank(T.x - T.w / 2, T.x + T.w / 2, T.z - T.d / 2, T.z + T.d / 2, 1.75, 0x5cc4b8, 0xecd59c, (x, z) => { const r = rand(); if (r < 0.4) weed(x, z, 0.45); else if (r < 0.75) p.push(ball(0.08 + rand() * 0.05, x, 0.63, z, r < 0.58 ? 0xc9744a : 0xd9bf86, 1.3, 0.6, 1, 5)); });
  }
  bench(p, -23.8, -177.4, 1.6, 'x');
  return p;
}
function bugParts(glass) {
  seed = 33;
  const R = MUSEUM_ROOMS[2], p = [];
  const { L, Rt, B } = shell(p, R, { floorA: 0xc9a06a, floorB: 0xb58d58, tile: 0.4, low: 0x7a5a3a, high: 0xdcefc8, trim: 0xffffff, gap: 1.4 });
  portal(p, R, 0x4f9a43);
  for (let x = L + 1; x < Rt; x += 1) p.push(box(0.05, 1.6, 0.2, x, 1.9, B + 0.02, 0xffffff)); // 온실 창살
  for (let z = B + 1; z < R.z + R.d / 2; z += 1) for (const x of [L, Rt]) p.push(box(0.2, 1.6, 0.05, x, 1.9, z, 0xffffff));
  // 가운데 나비 정원: 나무 화단 · 흙 · 덤불·꽃·작은 나무 · 유리 집
  const gx = 20, gz = -181.9, gw = 4.2, gd = 3.2, gh = 2.4;
  p.push(box(gw, 0.35, gd, gx, 0.27, gz, 0x8a5a36), box(gw - 0.2, 0.04, gd - 0.2, gx, 0.45, gz, 0x5a3f2a));
  const garden = [[gx, 1.2, gz, 0.72, 0x5f9f48]]; // 첫째는 작은 나무의 잎
  for (let i = 0; i < 13; i++) { // 네모난 화단 둘레를 따라 풀숲, 그 위에 꽃 두세 송이 (나비가 나는 y 0.95 보다 낮게)
    const a = (i / 13) * Math.PI * 2 + rand() * 0.25, d = (0.8 + rand() * 0.2) * (0.35 + 0.65 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))), s = 0.38 + rand() * 0.12;
    const x = gx + Math.cos(a) * (gw / 2 - 0.35) * d, z = gz + Math.sin(a) * (gd / 2 - 0.35) * d, color = [0xff8fb1, 0xffe08a, 0xffffff, 0xc4a3f0][i % 4];
    garden.push([x, 0.46, z, s, i % 2 ? 0x6fae4c : 0x7db85a]);
    for (let k = 0; k < 2 + (i % 2); k++) { const b = rand() * 6.28, r = (0.1 + rand() * 0.3) * s; p.push(...blossom(x + Math.cos(b) * r, 0.46 + s * 0.94 - r * 0.35, z + Math.sin(b) * r, color)); }
  }
  glass.push(bushes(garden));
  p.push(cyl(0.07, 1.0, gx, 0.95, gz, 0x7a5a3a, 0.05));
  for (const [x, z] of [[gx - gw / 2, gz - gd / 2], [gx + gw / 2, gz - gd / 2], [gx - gw / 2, gz + gd / 2], [gx + gw / 2, gz + gd / 2]]) p.push(box(0.06, gh - 0.45, 0.06, x, (gh + 0.45) / 2, z, 0xffffff));
  p.push(box(gw, 0.05, 0.06, gx, gh, gz - gd / 2, 0xffffff), box(gw, 0.05, 0.06, gx, gh, gz + gd / 2, 0xffffff), box(0.06, 0.05, gd, gx - gw / 2, gh, gz, 0xffffff), box(0.06, 0.05, gd, gx + gw / 2, gh, gz, 0xffffff));
  glass.push(new THREE.Mesh(new THREE.BoxGeometry(gw, gh - 0.45, gd).translate(gx, (gh + 0.45) / 2, gz), GLASS));
  const moss = []; // 테라리움의 작은 풀 포기
  // 양쪽 벽 테라리움: 받침장 · 유리 상자 · 통나무·낙엽·풀
  for (const [tx, s] of [[14.75, 1], [25.25, -1]]) {
    const tz = -181.2, tw = 1.3, td = 6.2;
    p.push(box(tw, 0.5, td, tx, 0.3, tz, 0x6a4a2a), box(tw - 0.1, 0.03, td - 0.1, tx, 0.565, tz, 0x7a5a32));
    for (const k of [-1, 1]) p.push(box(tw + 0.04, 0.06, 0.06, tx, 2.05, tz + k * td / 2, 0x4a3420), box(0.06, 0.06, td + 0.04, tx + k * tw / 2, 2.05, tz, 0x4a3420)); // 윗 테두리 (뚫림)
    for (let i = 0; i < 6; i++) { const z = tz - td / 2 + 0.5 + i; p.push(paint(new THREE.CylinderGeometry(0.07, 0.08, 0.7, 7).rotateZ(Math.PI / 2).rotateY(0.3 * (i % 2 ? 1 : -1)).translate(tx - s * 0.15, 0.65, z), 0x7a5a3a)); p.push(ball(0.08, tx + s * 0.2, 0.6, z + 0.4, 0xc8783a, 1.4, 0.2, 1, 5)); moss.push([tx - s * 0.35, 0.58, z + 0.5, 0.24, 0x6fae4c]); }
    glass.push(new THREE.Mesh(new THREE.BoxGeometry(tw, 1.5, td).translate(tx, 1.3, tz), GLASS));
  }
  glass.push(bushes(moss));
  return p;
}
function fossilRoomParts(glass) {
  seed = 45;
  const R = MUSEUM_ROOMS[3], p = [];
  const { L } = shell(p, R, { floorA: 0xd8c3a0, floorB: 0xc9b08a, low: 0x8a6a48, high: 0xe9dcc2, trim: 0xf8f0e0, gap: 1.4 });
  portal(p, R, 0xb88a4a);
  for (let i = 0; i < 5; i++) p.push(box(0.7, 0.06, 0.04, 36.5 + i * 2, 1.3 + (i % 2) * 0.4, -185.38, 0xbfa880)); // 벽 지층 띠
  p.push(box(11.8, 0.12, 0.04, 40, 1.15, -185.38, 0xb89a72), box(11.8, 0.08, 0.04, 40, 2.0, -185.38, 0xa08060));
  // 뒤 벽 진열장: 받침장 · 받침 8 · 유리 · 윗판
  p.push(box(10.4, 0.8, 1.0, 40, 0.5, -184.6, 0x6a4a2a));
  for (const k of [-1, 1]) p.push(box(10.5, 0.06, 0.06, 40, 1.8, -184.6 + k * 0.5, 0x4a3420), box(0.06, 0.06, 1.06, 40 + k * 5.2, 1.8, -184.6, 0x4a3420)); // 윗 테두리 (뚫림)
  for (let i = 0; i < 8; i++) p.push(box(0.5, 0.12, 0.5, 35.4 + i * 1.3, 0.96, -184.6, 0xf3ead6));
  glass.push(new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.85, 1.0).translate(40, 1.33, -184.6), GLASS));
  // 가운데 무대: 낮은 단 · 받침 넷 · 줄 기둥
  p.push(box(4.6, 0.3, 2.6, 40.6, 0.25, -181.4, 0x7a6a58), box(4.7, 0.05, 2.7, 40.6, 0.42, -181.4, 0x5a4a3a));
  for (const [x, z] of BIG_SPOTS) p.push(box(0.9, 0.35, 0.7, x, 0.62, z, 0xe9dcc2));
  for (const [x, z] of [[38.1, -179.9], [43.1, -179.9], [38.1, -182.9], [43.1, -182.9]]) p.push(cyl(0.04, 0.8, x, 0.5, z, 0xc8a040), ball(0.06, x, 0.92, z, 0xe8c050));
  bench(p, 45.3, -179.6, 1.6, 'z');
  plant(p, 45.4, -184.3, 1.0);
  return p;
}
const BIG = ['trexskull', 'mammothtusk', 'trikehorn', 'dinoegg']; // 무대 위 큰 화석
const BIG_SPOTS = [[40.6, -182.2], [39.2, -181.0], [42.0, -181.0], [40.6, -180.5]];
const SMALL = FOSSILS.filter((f) => !BIG.includes(f.id));

// 기증 단계마다 늘어나는 꾸밈 (막히지 않는 것만: 벽·천장·바닥 무늬). put(방 번호, 모양들)
function decorate(stage, put) {
  if (stage < 1) return;
  const lobby = [], wing = [[], [], []];
  const gold = 0xe2b84a;
  // 1: 로비 뒤 벽 문 사이 걸개 (해양·곤충·화석 색) · 바닥 가운데 금빛 나침반 문양 · 전시관 벽 그림
  for (const [x, c] of [[-1.5, 0x2f6fb0], [1.5, 0xb88a4a]]) lobby.push(box(0.55, 1.4, 0.03, x, 2.2, -184.88, c), box(0.62, 0.05, 0.05, x, 2.92, -184.86, gold), paint(new THREE.ConeGeometry(0.28, 0.22, 3).rotateZ(Math.PI).scale(1, 1, 0.1).translate(x, 1.4, -184.88), c), ball(0.1, x, 2.3, -184.85, 0xfaf4e4, 1, 1, 0.2));
  lobby.push(paint(new THREE.CylinderGeometry(0.75, 0.75, 0.02, 24).translate(0, 0.135, -181.3), 0xd8b060), paint(new THREE.CylinderGeometry(0.6, 0.6, 0.022, 24).translate(0, 0.137, -181.3), 0x2f4a6a));
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; lobby.push(paint(new THREE.ConeGeometry(0.1, k % 2 ? 0.35 : 0.55, 3).rotateX(Math.PI / 2).rotateY(-a + Math.PI / 2).scale(1, 0.1, 1).translate(Math.cos(a) * 0.22, 0.142, -181.3 + Math.sin(a) * 0.22), gold)); }
  wing[0].push(...[0, 1, 2, 3].map((i) => ball(0.25, -14.15, 1.4 + (i % 2) * 0.5, -184 + i * 1.6, [0x3a8ad0, 0xf08a5a, 0x5ac0a8, 0xf0d060][i], 0.15, 0.6, 1.4, 8))); // 오른쪽 벽 바다 그림 (물고기 무늬)
  for (let z = -184.8; z < -177; z += 0.7) for (const x of [14.12, 25.88]) wing[1].push(ball(0.12, x, 2.3 + Math.sin(z * 3) * 0.12, z, 0x5fa443, 0.4, 0.7, 1.2, 6), ball(0.05, x, 2.15 + Math.cos(z * 3) * 0.1, z + 0.25, [0xff8fb1, 0xffd24a, 0xffffff][Math.round(Math.abs(z * 10)) % 3])); // 온실 덩굴꽃
  for (let i = 0; i < 3; i++) wing[2].push(box(1.4, 0.9, 0.04, 36.4 + i * 3.6, 2.1, -185.37, 0x6a5038), box(1.25, 0.75, 0.045, 36.4 + i * 3.6, 2.1, -185.36, [0xd8c8a0, 0xc8d8c0, 0xd0c0d8][i])); // 화석관 벽 액자 (공룡 시대 그림)
  if (stage >= 2) { // 2: 샹들리에 (로비) · 매단 등 (전시관)
    const chand = (arr, x, y, z, r) => { arr.push(paint(new THREE.TorusGeometry(r, 0.03, 6, 20).rotateX(Math.PI / 2).translate(x, y, z), gold), box(0.015, 0.8, 0.015, x, y + 0.4, z, 0x8a7a5a)); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; arr.push(cyl(0.025, 0.12, x + Math.cos(a) * r, y + 0.07, z + Math.sin(a) * r, 0xfff8e8), ball(0.04, x + Math.cos(a) * r, y + 0.17, z + Math.sin(a) * r, 0xffe890)); } arr.push(ball(0.1, x, y - 0.05, z, gold)); };
    chand(lobby, 0, 2.6, -181.3, 0.5);
    [[-20, -180.5], [20, -179.0], [40.6, -179.3]].forEach(([x, z], k) => chand(wing[k], x, 2.4, z, 0.3));
  }
  if (stage >= 3) { // 3: 로비 금빛 벽 띠 · 융단 옆 붉은 줄 기둥
    const R = MUSEUM_ROOMS[0], { L, Rt, B } = edges(R);
    lobby.push(box(R.w, 0.05, 0.03, R.x, 1.12, B + 0.11, gold), box(0.03, 0.05, R.d, L + 0.11, 1.12, R.z, gold), box(0.03, 0.05, R.d, Rt - 0.11, 1.12, R.z, gold), box(R.w, 0.06, 0.03, R.x, 3.25, B + 0.11, gold));
    for (let z = -178.2; z > -183; z -= 1.5) for (const sx of [-0.85, 0.85]) lobby.push(cyl(0.035, 0.75, sx, 0.5, z, gold), ball(0.06, sx, 0.9, z, gold));
    for (let z = -178.2; z > -181.2; z -= 1.5) for (const sx of [-0.85, 0.85]) lobby.push(paint(new THREE.TorusGeometry(0.75, 0.025, 4, 10, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI).translate(sx, 0.85, z - 0.75), 0xb0302e));
  }
  if (stage >= 4) { // 4: 로비 위 깃발 줄
    for (let i = 0; i < 18; i++) { const x = -4.5 + i * 0.53, y = 3.0 - Math.sin((i / 17) * Math.PI) * 0.35; lobby.push(paint(new THREE.ConeGeometry(0.12, 0.25, 3).rotateZ(Math.PI).scale(1, 1, 0.1).translate(x, y - 0.12, -181.3), [0xd8453a, 0xf0c040, 0x3a8ad0, 0x5fa443][i % 4])); }
    lobby.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-4.8, 3.0, -181.3), V3(0, 2.65, -181.3), V3(4.8, 3.0, -181.3)]), 16, 0.01, 4), 0x8a7a5a));
  }
  put(0, lobby);
  wing.forEach((w, k) => w.length && put(k + 1, w));
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function createMuseumView(scene) {
  const wings = []; // 방마다 { group, live: 기증으로 바뀌는 묶음 }
  let movers = []; // 움직이는 것: { m, step(t) }
  let built = false, last = '', plates = [];
  const build = () => {
    built = true;
    const parts = [lobbyParts, fishParts, bugParts, fossilRoomParts];
    MUSEUM_ROOMS.forEach((R, k) => {
      const see = [];
      const group = new THREE.Group();
      group.add(solid(parts[k](see)));
      for (const m of see) { m.frustumCulled = false; if (!m.isInstancedMesh) m.renderOrder = 2; group.add(m); } // 유리는 맨 나중에 (여럿 그리기인 것은 곤충관의 풀숲)
      const live = new THREE.Group();
      group.add(live);
      group.visible = false;
      scene.add(group);
      wings.push({ group, live });
    });
  };
  // 기증 바뀜: 전시물·이름판을 다시 놓는다
  const fill = (museum, lv) => {
    for (const t of plates) { t.material.map.dispose(); t.material.dispose(); t.geometry.dispose(); }
    plates = [];
    movers = [];
    for (const w of wings) w.live.clear();
    const add = (k, m) => { wings[k].live.add(m); return m; };
    const sign = (k, m) => { plates.push(m); return add(k, m); };
    const m = museum ?? {};
    // 로비: 문 위 이름판 · 안내판
    const stage = museumStage(m);
    // 로비 뒤 벽 문 앞 세운 이름판 (문 앞 깔개 옆이라 카메라에서 바로 읽힌다) · 잠긴 관은 회색
    WING_KEYS.forEach((wk, k) => { const W = WINGS[wk], open = lv >= W.lv, x = (k - 1) * 3; sign(0, place(plate(open ? `${W.icon} ${W.name}` : `🔒 ${W.name}`, [[open ? `${donatedCount(m, wk)} / ${W.list.length}` : `박물관 Lv${W.lv}에 열려요`, ' ']], 1.5, 0.5, { raw: true, bg: open ? '#fffaf0' : '#d8d2c6', fg: open ? '#3a2a1a' : '#6a6258' }), x, 2.0, -184.62)); });
    const top = Object.entries([...WING_KEYS].reduce((a, wk) => { for (const who of Object.values(m[wk] ?? {})) a[who] = (a[who] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const next = toNextStage(m);
    sign(0, place(plate(`🏛️ ${MUSEUM_STAGES[stage].name}`, [[next ? `다음 단계까지 ${next}개` : '모두 기증했어요!', ' '], ...top.map(([who, n], i) => [`${['🥇', '🥈', '🥉'][i]} ${who}`, `${n}개 기증`])], 1.3, 0.8, { cols: 1, raw: true }), -3.2, 1.4, -178.1));
    WING_KEYS.forEach((wk, k) => sign(k + 1, place(plate('🏛️ 로비로', [], 1.8, 0.28, { bg: '#fffaf0' }), MUSEUM_ROOMS[k + 1].x, 2.55, MUSEUM_ROOMS[k + 1].z + MUSEUM_ROOMS[k + 1].d / 2 + 0.18)));
    decorate(stage, (k, parts) => add(k, solid(parts, 0.015)));
    // 해양관: 물고기는 사는 곳 수조로 · 수조 아래 이름판
    const tanks = {
      sea: { x0: -25.3, x1: -14.7, z0: -185.1, z1: -184.1, y0: 0.85, y1: 1.95, plate: [-20, 0.3, -183.88, 0, 10.8, 0.4, 8] },
      river: { x0: -25.7, x1: -24.7, z0: -182.8, z1: -178.4, y0: 0.8, y1: 1.75, plate: [-24.48, 0.3, -180.6, Math.PI / 2, 4.8, 0.42, 4] },
      creek: { x0: -22.55, x1: -20.65, z0: -180.65, z1: -179.75, y0: 0.8, y1: 1.4, plate: [-21.6, 0.3, -179.53, 0, 2.2, 0.42, 4] },
      swamp: { x0: -18.95, x1: -17.05, z0: -180.65, z1: -179.75, y0: 0.8, y1: 1.4, plate: [-18, 0.3, -179.53, 0, 2.2, 0.42, 4] },
      ...(DESERT_READY ? { oasis: { x0: OASIS_TANK.x - 0.5, x1: OASIS_TANK.x + 0.5, z0: OASIS_TANK.z - OASIS_TANK.d / 2 + 0.25, z1: OASIS_TANK.z + OASIS_TANK.d / 2 - 0.25, y0: 0.82, y1: 1.5, plate: [OASIS_TANK.x - OASIS_TANK.w / 2 - 0.02, 0.3, OASIS_TANK.z, -Math.PI / 2, 3.6, 0.42, 4] } } : {}),
    };
    for (const [where, T] of Object.entries(tanks)) {
      const list = FISH.filter((f) => f.where === where);
      const [px, py, pz, pr, pw, ph, pc] = T.plate;
      sign(1, place(plate('', cells(list, m.fish), pw, ph, { cols: pc, bg: '#e8f4fb', fg: '#16324f', dim: '#8aa0b4' }), px, py, pz, pr));
      list.forEach((f, i) => {
        if (!m.fish?.[f.id]) return;
        const mesh = add(1, exhibitFish(f));
        if (where === 'creek' || where === 'swamp') mesh.scale.multiplyScalar(0.8);
        const cx = (T.x0 + T.x1) / 2, cz = (T.z0 + T.z1) / 2, ax = (T.x1 - T.x0) / 2 - 0.25, az = (T.z1 - T.z0) / 2 - 0.15;
        const y = T.y0 + (i / list.length) * (T.y1 - T.y0), ph = i * 2.1, sp = 0.25 + (i % 3) * 0.08;
        const long = ax > az; // 긴 수조는 길게 오가고, 작은 수조는 빙빙
        movers.push({ m: mesh, step: (t) => {
          const u = ph + t * sp;
          let x, z, vx, vz;
          if (where === 'creek' || where === 'swamp') { x = cx + ax * Math.cos(u * 1.6); z = cz + az * Math.sin(u * 1.6); vx = -Math.sin(u * 1.6) * ax; vz = Math.cos(u * 1.6) * az; }
          else if (long) { x = cx + ax * Math.sin(u); z = cz + az * 0.7 * Math.sin(u * 2.3 + i); vx = ax * Math.cos(u); vz = az * 1.6 * Math.cos(u * 2.3 + i); }
          else { z = cz + az * Math.sin(u); x = cx + ax * 0.7 * Math.sin(u * 2.3 + i); vz = az * Math.cos(u); vx = ax * 1.6 * Math.cos(u * 2.3 + i); }
          mesh.position.set(x, y + Math.sin(u * 3) * 0.06, z);
          mesh.rotation.y = Math.atan2(-vz, vx) + Math.sin(t * 7 + ph) * 0.06;
          mesh.userData.tail.rotation.y = Math.sin(t * 7 + ph) * 0.45; // 꼬리 흔들기
        } });
      });
    }
    for (let i = 0; i < 14; i++) { // 바다 수조 물방울
      const b = add(1, new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), see(0xffffff, 0.55)));
      const x = -25 + (i * 0.77) % 10.4, z = -184.3 - (i % 3) * 0.3, ph = i * 0.37;
      movers.push({ m: b, step: (t) => b.position.set(x + Math.sin(t * 2 + i) * 0.03, 0.65 + ((t * 0.35 + ph) % 1) * 1.55, z) });
    }
    // 곤충관: 나는 곤충은 정원 안을 날고, 나머지는 테라리움 선반 위
    const fly = BUGS.filter((b) => ['butterfly', 'dragonfly', 'bee'].includes(b.model));
    const crawl = BUGS.filter((b) => !fly.includes(b));
    const half = Math.ceil(crawl.length / 2);
    sign(2, place(plate('🦋 나비 정원', cells(fly, m.bug), 4.1, 0.33, { cols: 7, bg: '#f2faea', fg: '#28461e' }), 20, 0.27, -180.29));
    sign(2, place(plate('🪵 테라리움', cells(crawl.slice(0, half), m.bug), 6.1, 0.46, { cols: 5, bg: '#f2faea', fg: '#28461e' }), 15.41, 0.3, -181.2, Math.PI / 2));
    sign(2, place(plate('🪵 테라리움', cells(crawl.slice(half), m.bug), 6.1, 0.46, { cols: 5, bg: '#f2faea', fg: '#28461e' }), 24.59, 0.3, -181.2, -Math.PI / 2));
    fly.forEach((b, i) => {
      if (!m.bug?.[b.id]) return;
      const g = add(2, exhibitBug(b));
      const ph = i * 1.7, sp = 0.35 + (i % 4) * 0.06, flap = b.model === 'butterfly' ? [9, 0.7] : [40, 0.35];
      movers.push({ m: g, step: (t) => {
        const u = ph + t * sp;
        const x = 20 + 1.6 * Math.sin(u), z = -181.9 + 1.15 * Math.sin(u * 1.37 + ph), vx = 1.6 * Math.cos(u), vz = 1.15 * 1.37 * Math.cos(u * 1.37 + ph);
        g.position.set(x, 1.4 + 0.45 * Math.sin(u * 0.8 + ph), z);
        g.rotation.y = Math.atan2(-vz, vx);
        for (const [pivot, side] of g.userData.wings) pivot.rotation.x = side * Math.sin(t * flap[0] + ph) * flap[1];
      } });
    });
    crawl.forEach((b, i) => {
      if (!m.bug?.[b.id]) return;
      const left = i < half, j = left ? i : i - half, n = left ? half : crawl.length - half;
      const g = add(2, exhibitBug(b));
      const x = (left ? 14.95 : 25.05) + (j % 2 ? 0.2 : -0.1) * (left ? 1 : -1), z = -184 + (j + 0.5) * (5.6 / n), y = 0.58;
      const ry = (left ? -Math.PI / 2 : Math.PI / 2) + (j % 3 - 1) * 0.6, ph = i * 1.3; // 머리가 방 쪽으로 (보이게)
      g.position.set(x, y, z);
      movers.push({ m: g, step: (t) => { g.rotation.y = ry + Math.sin(t * 0.6 + ph) * 0.25 * (Math.sin(t * 0.21 + ph) > 0.6 ? 1 : 0); } });
    });
    // 화석관: 진열장 작은 화석 · 무대 큰 화석 · 이름판
    sign(3, place(plate('', cells(SMALL, m.fossil), 10.2, 0.5, { cols: 8, bg: '#fbf4e4', fg: '#4a3420' }), 40, 0.5, -184.08));
    SMALL.forEach((f, i) => {
      if (!m.fossil?.[f.id]) return;
      const g = add(3, exhibitFossil(f));
      g.position.set(35.4 + i * 1.3, 1.02, -184.6);
      g.rotation.y = 0.25;
    });
    BIG.forEach((id, i) => {
      const f = FOSSILS.find((q) => q.id === id), [x, z] = BIG_SPOTS[i], who = m.fossil?.[id];
      sign(3, place(plate('', [[f.name, who ?? '']], 0.85, 0.3, { bg: '#fbf4e4', fg: '#4a3420' }), x, 0.62, z + 0.36));
      if (!who) return;
      const g = add(3, exhibitFossil(f));
      g.scale.setScalar(id === 'mammothtusk' ? 0.85 : 1.0);
      g.position.set(x, 0.8, z);
      g.rotation.y = id === 'mammothtusk' ? 0.3 : -0.2;
    });
    for (const [x, z] of BIG_SPOTS) add(3, place(new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.0, 16, 1, true).translate(0, -1.0, 0), see(0xfff2b0, 0.08)), x, 2.6, z)); // 조명 빛줄기
  };
  return {
    show(v, floor) {
      if (v && !built) { build(); fill(null, 0); }
      wings.forEach((w, k) => { w.group.visible = !!v && floor === k; });
    },
    // 기증·박물관 레벨이 바뀌면 다시 놓는다 (같으면 그대로)
    update(museum, lv) {
      const key = JSON.stringify([museum, lv]);
      if (key === last) return;
      last = key;
      if (!built) build();
      fill(museum, lv);
    },
    tick(t) { if (wings.some((w) => w.group.visible)) for (const k of movers) k.step(t); },
  };
}
