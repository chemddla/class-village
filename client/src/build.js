// 마을 공동 건설 (화면): 건물 터마다 공사 단계·시대에 맞는 모습을 그리고, 공사 표지판 앞에서 재료를 내는 창을 연다.
// 서버가 보내는 'village' 상태를 그대로 따른다 (규칙은 shared/ages.js, 서버는 server/build.js)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLOTS, riverCenterZ, RIVER_HALF_WIDTH, BRIDGE, MONSTERS } from '../../shared/world.js';
import {
  AGES, ageOf, BUILDINGS, stepNames, buildLevel, MATS, CRAFTED, BUILD_REACH, siteStep, countMat, signOf, builtAge, canBuild, canAdvance, matOpen, bridgeX, BRIDGE_PLOTS, waitText, GROW, ranchMax, ranchKinds,
} from '../../shared/ages.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

// ── 모양 ──
const C = {
  log: 0x9a6a45, logDark: 0x7d5434, logEnd: 0xe3b87f, thatch: 0xd9b35a, thatchDark: 0xc49a45, dirt: 0xc9a77a,
  stone: 0xb3ada2, stoneDark: 0x948d82, plank: 0xd9a86c, plankDark: 0xc08c52, tile: 0x9a4f3c, tileDark: 0x7e3e2f,
  window: 0x9fd3e6, door: 0x6b4630, fire: 0xffa23a, leaf: 0x7fbf5a, cloth: 0xe86f5a, cloth2: 0xfff1d6, rope: 0xcdb48a,
};
const box = (w, h, d, x, y, z, color, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, { rx = 0, rz = 0, ry = 0, seg = 8, r2 = r } = {}) =>
  paint(new THREE.CylinderGeometry(r2, r, h, seg).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), color);
const ball = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), color);

// 터의 '앞'(문 쪽) 방향 단위 벡터와, 앞을 +z 로 두었을 때의 회전
const FACE = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
const faceRot = (door) => ({ s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[door]);

// 앞이 +z 인 터 기준(가운데 0,0)으로 만든 모양을 실제 터 자리·방향으로 옮긴다. W·D: 앞에서 본 가로·깊이
function placed(p, make) {
  const turned = p.door === 'e' || p.door === 'w';
  const W = turned ? p.d : p.w;
  const D = turned ? p.w : p.d;
  const parts = make(W, D);
  for (const g of parts) g.rotateY(faceRot(p.door)).translate(p.x, 0, p.z);
  return parts;
}

// 나무 시대 벽: 통나무를 가로로 쌓는다 (앞벽 가운데는 문)
function logWalls(parts, W, D, H, door = true) {
  const r = 0.14;
  const rows = Math.round(H / (r * 2));
  for (let i = 0; i < rows; i++) {
    const y = r + i * r * 2;
    const c = i % 2 ? C.log : C.logDark;
    parts.push(cyl(r, D, -W / 2, y, 0, c, { rx: Math.PI / 2 }), cyl(r, D, W / 2, y, 0, c, { rx: Math.PI / 2 }));
    parts.push(cyl(r, W + 0.3, 0, y, -D / 2, c, { rz: Math.PI / 2 }));
    if (!door || y > 1.7) parts.push(cyl(r, W + 0.3, 0, y, D / 2, c, { rz: Math.PI / 2 }));
    else for (const s of [-1, 1]) parts.push(cyl(r, W / 2 - 0.55, s * (W / 4 + 0.28), y, D / 2, c, { rz: Math.PI / 2 }));
  }
  // 통나무 끝 (모서리에 둥근 자른 면)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl(0.15, 0.06, sx * (W / 2 + 0.15), H / 2, sz * D / 2, C.logEnd, { rz: Math.PI / 2, r2: 0.15 }));
  if (door) parts.push(box(1.0, 1.75, 0.05, 0, 0.88, D / 2 - 0.02, C.door));
}
// 판자 벽 + 돌블록 기초 (돌 시대)
function plankWalls(parts, W, D, H, door = true) {
  parts.push(box(W + 0.3, 0.45, D + 0.3, 0, 0.22, 0, C.stone));
  for (let x = -W / 2 + 0.4; x < W / 2; x += 0.8) parts.push(box(0.36, 0.2, 0.04, x, 0.25, D / 2 + 0.16, C.stoneDark));
  parts.push(box(W, H - 0.45, D, 0, 0.45 + (H - 0.45) / 2, 0, C.plank));
  for (let x = -W / 2 + 0.25; x < W / 2; x += 0.5) parts.push(box(0.04, H - 0.5, 0.02, x, 0.45 + (H - 0.45) / 2, D / 2 + 0.01, C.plankDark));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.2, H, 0.2, sx * W / 2, H / 2, sz * D / 2, C.logDark));
  if (door) parts.push(box(1.0, 1.8, 0.06, 0, 0.45 + 0.9, D / 2 + 0.03, C.door));
  for (const s of [-1, 1]) if (W > 4) parts.push(box(0.8, 0.7, 0.06, s * W / 3.2, 0.45 + 1.15, D / 2 + 0.03, C.window));
}
// 맞배지붕: 앞뒤로 기운 두 판 + 양 옆 삼각 벽 (fill)
function gableRoof(parts, W, D, H, rise, color, dark, fill) {
  const half = D / 2 + 0.4;
  const len = Math.hypot(half, rise);
  const a = Math.atan2(rise, half);
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(W + 0.6, 0.16, len).rotateX(s * a).translate(0, H + rise / 2, (s * half) / 2);
    parts.push(paint(g, s > 0 ? color : dark));
  }
  const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, rise * 0.92)]);
  for (const s of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(tri, { depth: 0.08, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * W / 2 - 0.04, H, 0);
    parts.push(paint(g, fill));
  }
}

// 레벨 5 꾸밈: 지붕 꼭대기 깃발 (x, z 자리, y 높이)
function flag(parts, x, y, z) {
  parts.push(cyl(0.04, 1.3, x, y + 0.65, z, C.logDark));
  parts.push(box(0.75, 0.45, 0.03, x + 0.4, y + 1.05, z, C.cloth), box(0.75, 0.08, 0.035, x + 0.4, y + 0.88, z, C.cloth2));
}
// 레벨 꾸밈: 등불 기둥 (통나무 기둥 + 불빛)
function lantern(parts, x, z, h = 1.5) {
  parts.push(cyl(0.05, h, x, h / 2, z, C.logDark), box(0.24, 0.24, 0.24, x, h + 0.1, z, C.logEnd), ball(0.1, x, h + 0.1, z, C.fire));
}
// 꽃상자 (통나무 상자 + 꽃 몇 송이)
const FLOWERS = [0xff7aa8, 0xffd84a, 0xb48cff, 0xff8a5a, 0x7ac8ff];
function flowerBox(parts, x, y, z, w = 0.8) {
  parts.push(box(w, 0.2, 0.25, x, y, z, C.logDark));
  for (let k = 0; k < 4; k++) parts.push(ball(0.08, x - w / 2 + 0.12 + k * ((w - 0.24) / 3), y + 0.16, z, FLOWERS[k % FLOWERS.length]));
}

// 시대별 건물 (일반 건물 · 특별한 모양)
// lv: 나무 시대 건물 레벨 1~5 (레벨마다 모습이 자란다. 돌 시대 건물은 5로 본다)
//   일반 건물: Lv1 부터 작은 통나무집 + 풀 지붕 + 문. 레벨마다 집이 커지고 꾸밈이 붙는다
//   (Lv2 건물마다의 특징 · Lv3 창문 + 특징이 커짐 · Lv4 꽃상자·문 옆 등불 · Lv5 깃발, 터를 꽉 채움)
// 울타리: 앞 가운데에 gap(m) 만큼 드나드는 틈 (0 이면 빙 둘러 막음). 나무 시대는 말뚝(+ Lv2 부터 가로대), 돌 시대는 돌담
function fence(parts, W, D, age, lv, gap) {
  const rail = age === 1 ? C.log : C.stone;
  const ring = [[-W / 2, -D / 2, W / 2, -D / 2], [W / 2, -D / 2, W / 2, D / 2], [-W / 2, -D / 2, -W / 2, D / 2], ...(gap ? [[-W / 2, D / 2, -gap, D / 2], [gap, D / 2, W / 2, D / 2]] : [[-W / 2, D / 2, W / 2, D / 2]])];
  for (const [x0, z0, x1, z1] of ring) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ry = Math.atan2(x1 - x0, z1 - z0);
    if (age === 1) {
      if (lv >= 2) for (const y of [0.35, 0.7]) parts.push(cyl(0.05, len, (x0 + x1) / 2, y, (z0 + z1) / 2, rail, { rx: Math.PI / 2, ry })); // 가로대는 Lv2 부터
      for (let k = 0; k <= Math.round(len / 1.5); k++) { const t = k / Math.round(len / 1.5); parts.push(cyl(0.07, 0.95, x0 + (x1 - x0) * t, 0.47, z0 + (z1 - z0) * t, C.logDark)); }
    } else parts.push(box(0.4, 0.7, len, (x0 + x1) / 2, 0.35, (z0 + z1) / 2, rail, ry));
  }
}
function building(id, age, W, D, lv = 5) {
  if (age >= 2) lv = 5;
  const parts = [];
  const k = age === 1 ? GROW[lv - 1] : 1;
  const bw = (W - 1.4) * k;
  const bd = (D - 1.4) * k;
  const big = id === 'townhall';
  const H = (big ? 2.9 : 2.4) * (age === 1 ? 0.85 + 0.15 * k : 1);
  if (id === 'board') { // Lv1 기둥 + 판 · Lv2 붙인 종이 · Lv3 풀 지붕 · Lv4 꽃상자 · Lv5 깃발
    const c = age === 1 ? C.log : C.plankDark;
    for (const s of [-1, 1]) parts.push(cyl(0.1, 1.9, s * 1.0, 0.95, 0, c));
    parts.push(box(2.2, 1.0, 0.1, 0, 1.35, 0.05, age === 1 ? C.logEnd : C.plank));
    if (lv >= 2) parts.push(box(0.5, 0.35, 0.02, -0.5, 1.4, 0.11, C.cloth2), box(0.45, 0.5, 0.02, 0.35, 1.3, 0.11, 0xfff8c8));
    if (age >= 2) gableRoof(parts, 2.4, 0.5, 1.95, 0.35, C.tile, C.tileDark, C.plankDark);
    else if (lv >= 3) gableRoof(parts, 2.4, 0.5, 1.95, 0.35, C.thatch, C.thatchDark, C.thatch);
    if (lv >= 4) for (const s of [-1, 1]) flowerBox(parts, s * 1.0, 0.1, 0.35, 0.5);
    if (age === 1 && lv >= 5) flag(parts, 1.1, 2.2, 0);
    return parts;
  }
  if (id === 'ranch') { // 울타리(늘 가로대, 몬스터가 못 나감) · Lv2 여물통 · Lv3 건초 더미 · Lv4 풀 지붕 쉼터 · Lv5 깃발·꽃상자
    fence(parts, W, D, age, 5, 0);
    if (age >= 2 || lv >= 2) parts.push(box(1.6, 0.35, 0.5, W / 2 - 1.4, 0.18, -D / 2 + 0.8, age === 1 ? C.logDark : C.stone), box(1.4, 0.05, 0.35, W / 2 - 1.4, 0.34, -D / 2 + 0.8, C.window));
    if (age >= 2 || lv >= 3) for (const [x, y] of [[-0.35, 0.3], [0.35, 0.3], [0, 0.75]]) parts.push(cyl(0.38, 0.7, -W / 2 + 1.4 + x, y, -D / 2 + 1, C.thatch, { rz: Math.PI / 2, seg: 10 }));
    if (age >= 2 || lv >= 4) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl(0.07, 1.6, sx * 0.9, 0.8, -D / 2 + 1.2 + sz * 0.6, C.logDark));
      parts.push(box(2.2, 0.12, 1.7, 0, 1.65, -D / 2 + 1.2, age === 1 ? C.thatch : C.tile));
    }
    if (age === 1 && lv >= 5) { flag(parts, W / 2 - 0.2, 1.0, D / 2); flowerBox(parts, -2.2, 0.1, D / 2 - 0.4, 1.2); }
    return parts;
  }
  if (id === 'orchard') {
    // 울타리 (앞 가운데는 드나드는 틈) + 어린 과일나무
    fence(parts, W, D, age, lv, 1.2);
    // 나무 시대: Lv1 어린 나무 1그루 → Lv2 2그루 → Lv3 3그루로 크게 → Lv4 열매 → Lv5 5그루 + 꽃상자
    const all = age === 1 ? [[-3, -2], [3, -2], [0, 1.5], [-5, 1], [5, 1]] : [[-5, -3], [0, -3], [5, -3], [-3, 1], [3, 1]];
    const trees = age === 1 ? all.slice(0, [1, 2, 3, 3, 5][lv - 1]) : all;
    for (const [x, z] of trees) {
      const k0 = age === 1 && lv <= 2 ? 0.6 : 1; // 어린 나무는 작게
      parts.push(cyl(0.12 * k0, 1.2 * k0, x, 0.6 * k0, z, C.logDark));
      parts.push(ball(0.9 * k0, x, 1.7 * k0, z, C.leaf));
      if (age >= 2 || lv >= 4) for (let k = 0; k < 4; k++) parts.push(ball(0.13, x + Math.sin(k * 1.7) * 0.7, 1.5 + (k % 2) * 0.4, z + Math.cos(k * 1.7) * 0.7, 0xff8a5a));
    }
    if (age === 1 && lv >= 5) flowerBox(parts, 0, 0.1, D / 2 - 0.6, 1.6);
    if (age >= 2) { // 물레방아 (뒤쪽 모서리)
      parts.push(cyl(1.0, 0.25, W / 2 - 1.3, 1.1, -D / 2 + 1.3, C.plankDark, { rz: Math.PI / 2, seg: 12 }));
      parts.push(cyl(0.2, 0.5, W / 2 - 1.3, 1.1, -D / 2 + 1.3, C.logDark, { rz: Math.PI / 2 }));
    }
    return parts;
  }
  if (id === 'dock') {
    // 바다 쪽(뒤, -z 는 길 쪽이 앞이므로 +z 가 길 → 바다는 -z ... 부두 터는 문이 북쪽이라 앞 = 길, 뒤 = 바다)
    const deck = age === 1 ? C.log : C.plank;
    const len = (D + 6) * (age >= 2 ? 1 : [0.35, 0.55, 0.75, 1, 1][lv - 1]); // 나무 시대는 레벨마다 바다 쪽으로 길어진다
    for (let x = -W / 2 + 0.3; x <= W / 2 - 0.3; x += age === 1 ? 0.32 : 0.5) {
      if (age === 1) parts.push(cyl(0.15, len, x, 0.3, -len / 2 + D / 2, deck, { rx: Math.PI / 2 }));
      else parts.push(box(0.46, 0.12, len, x, 0.42, -len / 2 + D / 2, x % 1 ? C.plank : C.plankDark));
    }
    for (const s of [-1, 1]) for (let z = D / 2 - 0.5; z > D / 2 - len; z -= 2.5) parts.push(cyl(0.16, 1.6, s * (W / 2 - 0.2), 0.1, z, C.logDark));
    if (age === 1 && lv >= 4) for (const s of [-1, 1]) lantern(parts, s * (W / 2 - 0.2), D / 2 - len + 0.4, 1.2); // 끝에 등불
    if (age === 1 && lv >= 5) flag(parts, -W / 2 + 0.2, 0.3, D / 2 - 0.4);
    if (age >= 2) { // 낚시 오두막
      parts.push(box(2.4, 2, 2.2, -W / 2 + 1.5, 1.45, D / 2 - 2, C.plank));
      parts.push(box(0.7, 1.4, 0.05, -W / 2 + 1.5, 1.15, D / 2 - 0.88, C.door));
      gableRoof(parts, 2.4, 2.2, 2.45, 0.8, C.tile, C.tileDark, C.plankDark);
      parts.at(-1).translate(-W / 2 + 1.5, 0, D / 2 - 2); parts.at(-2).translate(-W / 2 + 1.5, 0, D / 2 - 2);
      parts.at(-3).translate(-W / 2 + 1.5, 0, D / 2 - 2); parts.at(-4).translate(-W / 2 + 1.5, 0, D / 2 - 2);
    }
    return parts;
  }
  if (id === 'lighthouse') {
    if (age === 1) { // 나무 망루 봉화대: Lv1 부터 발판·사다리가 있는 망루, 레벨마다 높아지고 Lv3 봉화 · Lv4 아래 등불 · Lv5 깃발
      const top = [2.4, 3, 3.6, 4.1, 4.5][lv - 1];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl(0.16, top, sx * 1.4, top / 2, sz * 1.4, C.log));
      for (const y of [1.5, 3].filter((h) => h < top)) for (const s of [-1, 1]) { parts.push(cyl(0.08, 2.8, 0, y, s * 1.4, C.logDark, { rz: Math.PI / 2 })); parts.push(cyl(0.08, 2.8, s * 1.4, y, 0, C.logDark, { rx: Math.PI / 2 })); }
      parts.push(box(3.4, 0.2, 3.4, 0, top, 0, C.logEnd));
      for (let y = 0.4; y < top; y += 0.45) parts.push(box(0.6, 0.06, 0.12, 0, y, 1.55, C.logDark)); // 사다리
      if (lv >= 3) {
        parts.push(cyl(0.6, 0.5, 0, top + 0.35, 0, C.stone, { r2: 0.75, seg: 10 }));
        parts.push(ball(0.45, 0, top + 0.85, 0, C.fire));
      }
      if (lv >= 4) for (const s of [-1, 1]) lantern(parts, s * 2.0, 1.9, 1.2);
      if (lv >= 5) flag(parts, 1.5, top + 0.1, -1.5);
      return parts;
    }
    parts.push(cyl(1.9, 7, 0, 3.5, 0, 0xf3efe6, { r2: 1.4, seg: 16 }));
    for (const y of [1.8, 4.2]) parts.push(cyl(1.86 - y * 0.07, 0.6, 0, y, 0, 0xd8574a, { r2: 1.8 - y * 0.07, seg: 16 }));
    parts.push(cyl(1.7, 0.2, 0, 7.1, 0, C.stoneDark, { seg: 16 }));
    parts.push(cyl(0.9, 1.1, 0, 7.75, 0, C.window, { seg: 12 }));
    parts.push(paint(new THREE.ConeGeometry(1.15, 0.9, 12).translate(0, 8.75, 0), 0xd8574a));
    parts.push(box(0.9, 1.7, 0.08, 0, 0.85, 1.85, C.door));
    return parts;
  }
  // 일반 건물: 나무 시대는 통나무집 + 풀 지붕 (레벨마다 자란다), 돌 시대는 판자 벽 + 돌 기초 + 기와
  const front = bd / 2;
  const rise = age === 1 ? Math.min(2.2, bd * 0.45) : Math.min(2.0, bd * 0.4);
  if (age === 1) {
    parts.push(box(bw + 0.5, 0.18, bd + 0.5, 0, 0.09, 0, C.stoneDark)); // 돌 주춧돌 바닥
    logWalls(parts, bw, bd, H);
    gableRoof(parts, bw, bd, H, rise, C.thatch, C.thatchDark, C.thatch);
    if (lv >= 3 && bw > 3.2) for (const s of [-1, 1]) { // 창문 (통나무 창틀)
      parts.push(box(0.8, 0.7, 0.06, s * bw / 3.2, 1.35, front + 0.15, C.window));
      parts.push(box(0.95, 0.1, 0.1, s * bw / 3.2, 1.75, front + 0.17, C.logDark), box(0.95, 0.1, 0.1, s * bw / 3.2, 0.95, front + 0.17, C.logDark));
      if (lv >= 4) flowerBox(parts, s * bw / 3.2, 0.82, front + 0.32);
    }
    if (lv >= 4) for (const s of [-1, 1]) lantern(parts, s * 0.85, front + 0.45); // 문 옆 등불
    if (lv >= 5) flag(parts, 0, H + rise * 0.92, 0); // 지붕 꼭대기 깃발
  } else {
    plankWalls(parts, bw, bd, H);
    gableRoof(parts, bw, bd, H, Math.min(2.0, bd * 0.4), C.tile, C.tileDark, C.plank);
  }
  // 건물마다 한 가지씩 알아보기 쉬운 것 (나무 시대는 Lv2 부터, Lv3 에 더 커진다. 상점 계산대는 늘)
  const f3 = age >= 2 || lv >= 2;
  const f4 = age >= 2 || lv >= 3;
  if (id === 'shop') { // 계산대(늘) · Lv2 줄무늬 차양 · Lv3 간판
    // 계산대는 집 크기와 상관없이 늘 같은 자리 (SHOP_COUNTER: 사고파는 곳 · inBuilt 가 막는 판)
    parts.push(box((W - 1.4) * 0.7, 0.75, 0.6, 0, 0.4, (D - 1.4) / 2 + 0.8, age === 1 ? C.log : C.plankDark));
    if (f3) for (let k = 0; k < 6; k++) parts.push(box(bw / 6, 0.08, 1.1, -bw / 2 + (k + 0.5) * (bw / 6), 2.05, front + 0.5, k % 2 ? C.cloth : C.cloth2));
    if (f4) parts.push(box(1.6, 0.5, 0.08, 0, H + 0.1, front + 0.12, age === 1 ? C.logEnd : C.plank), box(1.2, 0.2, 0.09, 0, H + 0.1, front + 0.13, C.cloth));
  } else if (id === 'smithy') { // Lv2 화덕 · Lv3 굴뚝
    if (f3) parts.push(box(1.0, 1.0, 1.0, -bw / 2 + 0.4, 0.5, front + 0.8, C.stone), ball(0.25, -bw / 2 + 0.4, 1.05, front + 0.8, C.fire)); // 화덕은 왼쪽 (오른쪽 앞에는 작업대)
    if (f4) parts.push(box(0.7, 2.2, 0.7, bw / 2 - 0.8, H + 1.2, -bd / 4, age === 1 ? C.stone : C.stoneDark));
  } else if (id === 'townhall') { // 나무 시대는 Lv2 모닥불 마당 · Lv3 둘러앉는 통나무 의자, 돌 시대는 종탑
    if (age === 1) {
      if (f3) {
        for (let k = 0; k < 6; k++) parts.push(ball(0.16, Math.sin(k) * 0.55, 0.12, front + 1.0 + Math.cos(k) * 0.55, C.stone));
        parts.push(ball(0.3, 0, 0.3, front + 1.0, C.fire));
      }
      if (f4) for (const s of [-1, 1]) parts.push(cyl(0.18, 1.2, s * 1.4, 0.2, front + 1.0, C.log, { rx: Math.PI / 2 }));
    } else {
      const ty = H + Math.min(2.0, bd * 0.4);
      parts.push(box(1.3, 1.4, 1.3, 0, ty + 0.3, 0, C.plank), box(0.5, 0.5, 0.5, 0, ty + 0.4, 0.4, 0xe8c04a));
      parts.push(paint(new THREE.ConeGeometry(1.1, 1.0, 4).rotateY(Math.PI / 4).translate(0, ty + 1.5, 0), C.tile));
    }
  } else if (id === 'seed') { // 꽃 화분: 나무 시대는 Lv1 1개 · Lv2 2개 · Lv3 3개 · Lv4 4개 · Lv5 5개
    const pots = age >= 2 ? 5 : lv;
    for (let k = 0; k < pots; k++) {
      const x = -bw / 2 + 0.6 + k * ((bw - 1.2) / 4);
      parts.push(box(0.45, 0.35, 0.45, x, 0.18, front + 0.6, age === 1 ? C.log : C.tile), ball(0.22, x, 0.5, front + 0.6, [0xff7aa8, 0xffd84a, 0xb48cff, 0xff8a5a, 0x7ac8ff][k]));
    }
  } else if (id === 'workshop') { // Lv2 작업대 · Lv3 쌓인 통나무가 셋
    if (f3) parts.push(box(1.6, 0.8, 0.7, -bw / 2 + 1, 0.4, front + 0.7, age === 1 ? C.log : C.plankDark));
    for (let k = 0; k < (f4 ? 3 : f3 ? 1 : 0); k++) parts.push(cyl(0.16, 1.4, bw / 2 - 0.8, 0.16 + k * 0.3, front + 0.6, C.log, { rz: Math.PI / 2 }));
  } else if (id === 'museum') { // Lv2 입구 기둥 · Lv3 기둥 위 들보
    if (f3) for (const s of [-1, 1]) parts.push(cyl(0.2, H, s * 1.0, H / 2, front + 0.5, age === 1 ? C.log : 0xf3efe6, { seg: 10 }));
    if (f4) parts.push(box(2.6, 0.25, 1.0, 0, H, front + 0.4, age === 1 ? C.logDark : 0xf3efe6));
  }
  return parts;
}

// 공사 중인 모습: 터 다지기 (흙바닥 + 쌓인 재료) · 뼈대 (기둥과 들보) · 이미 지은 건물을 올리는 중이면 비계
function construction(age, step, W, D, over) {
  const parts = [];
  const bw = W - 1.4;
  const bd = D - 1.4;
  if (over) { // 이미 지은 건물 둘레에 비계 (단계가 오를수록 더 둘러싼다)
    const H = 3.6;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl(0.06, H, sx * (bw / 2 + 0.5), H / 2, sz * (bd / 2 + 0.5), C.plankDark));
    for (let k = 0; k < step * 2; k++) {
      const y = 1 + k * 0.9;
      parts.push(box(bw + 1.1, 0.06, 0.3, 0, y, bd / 2 + 0.5, C.plank), box(bw + 1.1, 0.06, 0.3, 0, y, -bd / 2 - 0.5, C.plank));
    }
    parts.push(...pile(age, bw / 2 + 0.6, bd / 2 + 1.2));
    return parts;
  }
  if (step >= 1) parts.push(box(bw + 0.6, 0.06, bd + 0.6, 0, 0.03, 0, C.dirt));
  if (step >= 1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.4, 0.22, 0.4, sx * bw / 2, 0.11, sz * bd / 2, C.stone));
  if (step >= 2) {
    const H = 2.4;
    const c = age === 1 ? C.log : C.plankDark;
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) parts.push(cyl(0.12, H, sx * bw / 2, H / 2, sz * bd / 2, c));
    for (const sz of [-1, 1]) parts.push(cyl(0.11, bw + 0.3, 0, H, sz * bd / 2, c, { rz: Math.PI / 2 }));
    for (const sx of [-1, 1]) parts.push(cyl(0.11, bd + 0.3, sx * bw / 2, H, 0, c, { rx: Math.PI / 2 }));
    parts.push(cyl(0.1, Math.hypot(bw / 2, 1.4) * 2, 0, H + 0.7, 0, c, { rz: Math.PI / 2 })); // 용마루
  }
  parts.push(...pile(age, -bw / 2 + 0.3, bd / 2 + 0.9));
  return parts;
}
// 쌓인 재료 (통나무 더미 · 판자 더미)
function pile(age, x, z) {
  const out = [];
  for (let k = 0; k < 3; k++) for (let j = 0; j < 3 - k; j++) {
    if (age === 1) out.push(cyl(0.15, 1.3, x + (j - (2 - k) / 2) * 0.32, 0.15 + k * 0.27, z, C.log, { rz: Math.PI / 2, rx: Math.PI / 2 }));
    else out.push(box(1.3, 0.08, 0.3, x, 0.04 + (k * 3 + j) * 0.09, z, (k + j) % 2 ? C.plank : C.plankDark));
  }
  return out;
}

// 새 다리: 강 남쪽 둑의 터 x 에서 강을 건넌다 (가운데 다리와 같은 폭)
// lv: 나무 시대 다리 레벨 (Lv1 발판·다리 · Lv2 난간 · Lv3 난간 기둥 · Lv4 양 끝 등불 · Lv5 꽃상자)
function bridge(id, age, step, built, lv = 5) {
  const x = bridgeX(id);
  const zc = riverCenterZ(x);
  const len = RIVER_HALF_WIDTH * 2 + 2.2;
  const w = BRIDGE.halfWidth * 2;
  const parts = [];
  const a = built ? built : age;
  const legs = (c) => { for (const s of [-1, 1]) for (let k = 0; k < 3; k++) parts.push(cyl(0.14, 1.2, x + s * (w / 2 - 0.1), -0.3, zc - len / 2 + 0.6 + k * ((len - 1.2) / 2), c)); };
  if (!built) { // 짓는 중: 다리 기둥만 (뼈대 단계부터)
    if (step >= 2) legs(age === 1 ? C.logDark : C.stone);
    return parts;
  }
  if (a === 1) {
    legs(C.logDark);
    for (let k = 0; k * 0.3 < len; k++) parts.push(cyl(0.15, w, x, 0.12, zc - len / 2 + 0.15 + k * 0.3, k % 2 ? C.log : C.logDark, { rz: Math.PI / 2 }));
    if (lv >= 2) for (const s of [-1, 1]) parts.push(cyl(0.07, len, x + s * (w / 2 - 0.08), 0.7, zc, C.log, { rx: Math.PI / 2 }));
    if (lv >= 3) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) parts.push(cyl(0.07, 0.65, x + s * (w / 2 - 0.08), 0.4, zc - len / 2 + 0.3 + k * ((len - 0.6) / 3), C.logDark));
    if (lv >= 4) for (const s of [-1, 1]) for (const e of [-1, 1]) lantern(parts, x + s * (w / 2 - 0.08), zc + e * (len / 2 - 0.15), 1.1);
    if (lv >= 5) for (const s of [-1, 1]) flowerBox(parts, x + s * (w / 2 - 0.08), 0.32, zc, 0.6);
  } else {
    for (const s of [-1, 1]) parts.push(box(0.7, 1.4, 0.7, x + s * (w / 2 - 0.2), -0.4, zc, C.stone));
    for (let k = 0; k < 9; k++) parts.push(box(w, 0.14, len / 9 - 0.05, x, 0.12, zc - len / 2 + (k + 0.5) * (len / 9), k % 2 ? C.plank : C.plankDark));
    for (const s of [-1, 1]) {
      parts.push(box(0.12, 0.12, len, x + s * (w / 2 - 0.06), 0.78, zc, C.plankDark));
      for (let k = 0; k < 4; k++) parts.push(box(0.16, 0.7, 0.16, x + s * (w / 2 - 0.06), 0.45, zc - len / 2 + 0.2 + (k * (len - 0.4)) / 3, C.plankDark));
    }
  }
  return parts;
}

// 터 하나의 모양 (지금 상태 그대로)
// 나무 시대는 건물 레벨로 보여 준다: Lv0 빈 터(재료를 내기 시작하면 흙바닥) · Lv1 뼈대 · Lv2~5 통나무 건물 (레벨을 올리는 중이면 옆에 재료 더미)
function siteParts(p, v) {
  const done = builtAge(v, p.id);
  const lv = buildLevel(v, p.id);
  const st = siteStep(v, p.id);
  const started = st && v.open.includes(p.id) && Object.keys(st.got).length > 0 && st.age <= v.age; // 이번 단계에 재료가 들어오는 중
  if (BRIDGE_PLOTS.includes(p.id)) return bridge(p.id, st?.age ?? done, !done && !lv && started ? 2 : 0, done || (lv >= 1 ? 1 : 0), lv || 5); // 다리는 Lv1 부터 건넌다
  const plain = ['board', 'orchard', 'ranch', 'dock', 'lighthouse'].includes(p.id); // 뼈대 없이 바로 서는 것
  return placed(p, (W, D) => {
    const shown = done || (lv >= 1 ? 1 : 0); // Lv1 부터 건물이 제 모습으로 선다 (레벨에 따라 building 이 키우고 꾸민다)
    const parts = shown ? building(p.id, shown, W, D, done ? 5 : lv) : [];
    if (done >= 1 && st && st.age >= 2 && v.open.includes(p.id) && (st.s > 0 || started)) parts.push(...construction(st.age, st.s, W, D, true)); // 돌 시대로 올리는 중: 비계
    else if (!shown && started && !plain) parts.push(...construction(1, 1, W, D, false)); // Lv0 에서 재료가 들어오는 중: 흙바닥
    else if (started) parts.push(...pile(st.age, -W / 2 + 0.8, D / 2 - 0.5)); // 레벨을 올리는 중: 재료 더미
    return parts;
  });
}

export function createBuildSites(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const meshes = new Map(); // 건물 id → { key, mesh }
  return {
    // 서버 상태가 바뀌면: 모습이 달라진 터만 다시 만든다
    update(v) {
      for (const p of PLOTS) {
        const st = siteStep(v, p.id);
        const key = `${builtAge(v, p.id)}|${buildLevel(v, p.id)}|${st?.age}|${st?.s}|${v.open.includes(p.id)}|${st ? Object.keys(st.got).length > 0 : 0}`;
        const old = meshes.get(p.id);
        if (old?.key === key) continue;
        if (old?.mesh) { group.remove(old.mesh); old.mesh.geometry.dispose(); }
        const parts = siteParts(p, v);
        let mesh = null;
        if (parts.length) {
          const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
          mesh = addOutline(new THREE.Mesh(geo, vertexColorToon), 0.025);
          group.add(mesh);
        }
        meshes.set(p.id, { key, mesh });
      }
    },
  };
}

// ── 공사 창 ──
// 가방(bag: Map 물건 id → 개수)에서 묶음마다 몇 개 있는지 세어, 낼 수 있는 버튼을 보여 준다
export function renderBuildPanel(el, { v, id, bag, money = 0, send }) {
  const b = BUILDINGS[id];
  const done = builtAge(v, id);
  const st = siteStep(v, id);
  const a = ageOf(v.age);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lv = buildLevel(v, id);
  let h = `<h3>🔨 ${b.name} <small>${done ? `${ageTag(done)}건물 완성` : lv ? `Lv${lv}` : '빈 터'}</small></h3>`;
  // 나무 시대: 레벨마다 열리는 것 (✔ 열림 · ▶ 다음 레벨에 열림)
  const opens = b.ages[0].opens ?? [];
  if (opens.length) h += `<ul class="build-goal">${opens.map((t, i) => `<li class="${i < lv ? 'ok' : ''}">${i < lv ? '✔' : i === lv ? '▶' : '○'} Lv${i + 1} ${esc(t)}</li>`).join('')}</ul>`;
  if (v.age >= 2) h += `<p class="build-age">지금은 <b>${a.name}</b> · ${esc(a.look)}</p>`;
  if (done) h += `<p class="inv-help">지금 모습: ${esc(b.ages[done - 1].look)}</p>`;
  if (!st) h += '<p class="build-note">다 지었어요! 🎉 지금은 더 올릴 수 있는 시대가 없어요.</p>';
  else if (!v.open.includes(id)) h += '<p class="build-note">이 공사는 아직 시작할 수 없어요. 선생님이 열어 주시면 지을 수 있어요.</p>';
  else if (!canBuild(v, id)) {
    h += `<p class="build-note">다음은 ${st.age >= 2 ? `<b>${ageOf(st.age).name}</b> ` : ''}${esc(b.ages[st.age - 1].look)}.<br>`
      + (st.age > v.age ? '다음 시대가 열리면 지을 수 있어요. 조금만 기다려요!' : esc(waitText(v, id))) + '</p>';
  } else {
    h += `<p class="build-step">${ageTag(st.age)}<b>${esc(b.ages[st.age - 1].look)}</b></p><div class="build-steps">`
      + stepNames(st.age, id).map((n, i) => `<span class="${i < st.s ? 'done' : i === st.s ? 'now' : ''}">${i < st.s ? '✔ ' : ''}${n}</span>`).join('') + '</div>';
    for (const [m, need] of Object.entries(st.need)) {
      const got = Math.min(need, st.got[m] ?? 0);
      const coin = m === 'coin'; // 돈은 가방이 아니라 가진 C 에서 낸다
      const have = coin ? money : countMat(bag, m);
      const full = got >= need;
      h += `<div class="build-mat${full ? ' full' : ''}"><div class="nm">${coin ? '💰 돈' : MATS[m].name} <small>${got} / ${need}${coin ? ' C' : ''}</small> <span class="have">${coin ? `가진 돈 ${have} C` : `가방 ${have}`}</span></div>`
        + `<div class="bar"><i style="width:${(got / need) * 100}%"></i></div>`
        + (full ? '' : `<div class="btns">${(coin ? [10, 100] : [1, 10]).map((n) => `<button type="button" data-m="${m}" data-n="${n}" ${have ? '' : 'disabled'}>${n}${coin ? ' C' : '개'}</button>`).join('')}`
          + `<button type="button" data-m="${m}" data-n="999" ${have ? '' : 'disabled'}>전부</button></div>`)
        + '</div>';
    }
    h += '<p class="inv-help">재료를 1개 낼 때마다 경험치 1을 받아요. \'목재\'는 어떤 나무에서 얻은 것이든 괜찮아요.'
      + (st.need.coin ? '<br>💰 상점이 생긴 뒤로는 공사에 돈도 필요해요. 모은 물건을 상점에 팔면 돈을 벌 수 있어요.' : '') + '</p>';
  }
  // 작업장: 다듬기 (2시대부터)
  if (id === 'smithy' && done) {
    h += '<h4>⚒️ 재료 다듬기</h4>';
    for (const c of CRAFTED) {
      const [[src, per]] = Object.entries(MATS[c.id].from);
      const open = matOpen(v, c.id);
      h += `<div class="build-mat"><div class="nm">${MATS[src].name} ${per} → ${c.name} 1 <span class="have">가방 ${MATS[src].name} ${countMat(bag, src)} · ${c.name} ${bag.get(c.id) ?? 0}</span></div>`
        + (open ? `<div class="btns">${[1, 10].map((n) => `<button type="button" data-c="${c.id}" data-n="${n}">${n}개</button>`).join('')}</div>` : `<p class="inv-help">${ageOf(MATS[c.id].age).name}가 열리면 만들 수 있어요. 조금만 기다려요!</p>`)
        + '</div>';
    }
  }
  // 사육장: 지금 기르는 몬스터
  if (id === 'ranch') {
    const pets = v.ranch ?? [];
    h += `<h4>🐾 기르는 몬스터 ${pets.length} / ${ranchMax(lv)}</h4>`
      + (pets.length ? `<p class="build-thanks">${pets.map(([k, l, who]) => `${esc(MONSTERS[k]?.name ?? k)} Lv${l} <small>${esc(who)}</small>`).join(' · ')}</p>` : '')
      + `<p class="inv-help">작업대에서 만든 <b>나무 그물</b>을 던져 몬스터를 잡아요. 몬스터 체력이 절반보다 적을 때 던져요.<br>체력이 적을수록, 나보다 레벨이 낮을수록 잘 잡혀요.<br>`
      + (lv ? `잡은 몬스터는 울타리 가까이에서 가방(I)을 열고 몬스터를 눌러 풀어 줘요. 지금 기를 수 있는 몬스터: ${ranchKinds(lv).map((k) => MONSTERS[k].name).join('·')}` : '사육장이 Lv1 이 되면 잡은 몬스터를 풀어 줄 수 있어요') + '</p>';
  }
  // 다음 시대 조건
  if (id === 'townhall' && v.age < AGES.length) {
    const boss = v.bossDown.includes(v.age);
    const hall = builtAge(v, 'townhall') >= v.age;
    h += `<h4>🌅 ${ageOf(v.age + 1).name}로 가려면</h4><ul class="build-goal">`
      + `<li class="${boss ? 'ok' : ''}">${boss ? '✔' : '○'} 들판의 대장 몬스터(필드보스) 철필통대장 쓰러뜨리기</li>`
      + `<li class="${hall ? 'ok' : ''}">${hall ? '✔' : '○'} 마을회관을 ${a.name} 건물로 완성하기</li></ul>`
      + (canAdvance(v) ? '<p class="build-note">곧 다음 시대가 열려요! 두근두근 ✨</p>' : '');
  }
  const thanks = Object.entries(v.thanks?.[id] ?? {}).sort((x, y) => y[1] - x[1]).slice(0, 5);
  if (thanks.length) h += `<h4>💛 고마운 친구들</h4><p class="build-thanks">${thanks.map(([n, k]) => `${esc(n)} <small>${k}</small>`).join(' · ')}</p>`;
  el.innerHTML = h;
  for (const btn of el.querySelectorAll('button[data-m]')) btn.onclick = () => send('give', [id, btn.dataset.m, Number(btn.dataset.n)]);
  for (const btn of el.querySelectorAll('button[data-c]')) btn.onclick = () => send('craft', [btn.dataset.c, Number(btn.dataset.n)]);
}

// 가장 가까운 공사 표지판 (BUILD_REACH 안): 건물 id 또는 null
export function nearSite(x, z) {
  let best = null;
  let bd = BUILD_REACH;
  for (const p of PLOTS) {
    const g = signOf(p.id);
    const d = Math.hypot(x - g.x, z - g.z);
    if (d < bd) { bd = d; best = p.id; }
  }
  return best;
}

// ── 우리반 진행상황 (오른쪽 위): 건물마다 지금 단계와 이번 단계 재료가 얼마나 모였는지 ──
// 학생 화면에는 첫 시대 이름('나무 시대')을 쓰지 않는다. 다음 시대부터만 이름을 붙인다
const ageTag = (n) => (n >= 2 ? `${ageOf(n).name} ` : '');
export function renderProgress(el, v) {
  const rows = Object.entries(BUILDINGS).map(([id, b]) => {
    const done = builtAge(v, id);
    const lv = buildLevel(v, id);
    const st = siteStep(v, id);
    const state = done ? `${ageTag(done)}완성` : lv ? `Lv${lv}` : '빈 터';
    let need = 0;
    let got = 0;
    for (const [m, n] of Object.entries(st?.need ?? {})) { if (m === 'coin') continue; need += n; got += Math.min(n, st.got[m] ?? 0); }
    const note = !st ? '다 지었어요 🎉' : !v.open.includes(id) ? '아직 못 지어요' : `${stepNames(st.age, id)[st.s]} 재료 ${got}/${need}`;
    const pct = st && need ? (got / need) * 100 : st ? 0 : 100;
    return `<li><div class="nm"><b>${b.name}</b> <small>${state}</small><span>${note}</span></div><div class="bar"><i style="width:${pct}%"></i></div></li>`;
  });
  el.innerHTML = `${v.age >= 2 ? `<p class="build-age">지금은 <b>${ageOf(v.age).name}</b></p>` : ''}<ul>${rows.join('')}</ul>`;
}
