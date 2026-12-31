// 마을 공동 건설 (화면): 건물 터마다 공사 단계·시대에 맞는 모습을 그리고, 공사 표지판 앞에서 재료를 내는 창을 연다.
// 서버가 보내는 'village' 상태를 그대로 따른다 (규칙은 shared/ages.js, 서버는 server/build.js)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLAN_BRIDGES } from '../../shared/town-plan.js';
import { PLOTS, riverCenterZ, RIVER_HALF_WIDTH, BRIDGE, MONSTERS, XP, SIGNS_GONE, GATE_W, plotBody, CAFE_TERRACE, CAFE_PAIR, CAFE_PAIR_X, CAFE_DECK } from '../../shared/world.js';
import {
  ageOf, BUILDINGS, stepNames, buildLevel, MATS, CRAFTED, BUILD_REACH, siteStep, countMat, signOf, builtAge, canBuild, bridgeX, BRIDGE_PLOTS, waitText, GROW, ranchMax, ranchKinds, opensOf, WOOD_LEVELS,
} from '../../shared/ages.js';
import { paint, litToon, addOutline, toon, basic, TIME } from './materials.js';
import { HOURS, openAt } from '../../shared/weather.js';
import { museumStage } from '../../shared/museum.js';
import { rng } from './villager/textures.js';
import { cafeChair, cafeTable } from './cafe-furniture.js';

// ── 모양 ──
const C = {
  log: 0x9a6a45, logDark: 0x7d5434, logEnd: 0xe3b87f, thatch: 0xd9b35a, thatchDark: 0xc49a45, dirt: 0xc9a77a,
  stone: 0xb3ada2, stoneDark: 0x948d82, plank: 0xd9a86c, plankDark: 0xc08c52, tile: 0x9a4f3c, tileDark: 0x7e3e2f,
  window: 0x9fd3e6, water: 0x9ed4e8, door: 0x6b4630, fire: 0xffa23a, leaf: 0x7fbf5a, cloth: 0xe86f5a, cloth2: 0xfff1d6, rope: 0xcdb48a,
};
const box = (w, h, d, x, y, z, color, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, { rx = 0, rz = 0, ry = 0, seg = 8, r2 = r } = {}) =>
  paint(new THREE.CylinderGeometry(r2, r, h, seg).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), color);
const ball = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), color);
const cone = (r, h, x, y, z, color, seg = 8) => paint(new THREE.ConeGeometry(r, h, seg).translate(x, y, z), color);

// 터의 '앞'(문 쪽)을 +z 로 두었을 때의 회전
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
// dw·dh: 문 너비·높이 · a·b: 번갈아 쌓는 통나무 색 · y0: 이 높이부터 쌓는다 (아래는 돌벽 등)
// 모서리는 통나무가 서로 엇갈려 밖으로 삐져나오고, 삐져나온 끝마다 밝은 나이테 면이 보인다. 문은 나무 문틀 + 판자 문 + 돌 디딤돌
function logWalls(parts, W, D, H, { door = true, dw = 1.1, dh = 1.7, a = C.logDark, b = C.log, y0 = 0 } = {}) {
  const r = 0.14, over = 0.22;
  const rows = Math.round((H - y0) / (r * 2));
  for (let i = 0; i < rows; i++) {
    const y = y0 + r + i * r * 2;
    const c = i % 2 ? b : a;
    const side = i % 2 ? 0 : over; // 줄마다 옆벽·앞뒤벽이 번갈아 더 삐져나온다 (엇갈려 짠 모서리)
    const fb = i % 2 ? over : 0.06;
    parts.push(cyl(r, D + side * 2, -W / 2, y, 0, c, { rx: Math.PI / 2 }), cyl(r, D + side * 2, W / 2, y, 0, c, { rx: Math.PI / 2 }));
    parts.push(cyl(r, W + fb * 2, 0, y, -D / 2, c, { rz: Math.PI / 2 }));
    if (!door || y > dh) parts.push(cyl(r, W + fb * 2, 0, y, D / 2, c, { rz: Math.PI / 2 }));
    else for (const s of [-1, 1]) { const len = W / 2 + fb - dw / 2; parts.push(cyl(r, len, s * (dw / 2 + len / 2), y, D / 2, c, { rz: Math.PI / 2 })); }
    // 삐져나온 통나무 끝의 나이테 면
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (side) parts.push(cyl(r * 0.8, 0.03, sx * W / 2, y, sz * (D / 2 + side), C.logEnd, { rx: Math.PI / 2 }));
      else parts.push(cyl(r * 0.8, 0.03, sx * (W / 2 + fb), y, sz * D / 2, C.logEnd, { rz: Math.PI / 2 }));
    }
  }
  if (door) {
    plankDoor(parts, 0, 0, D / 2 - 0.02, dw - 0.1, dh + 0.05);
    for (const s of [-1, 1]) parts.push(box(0.14, dh + 0.1, 0.16, s * (dw / 2 + 0.02), (dh + 0.1) / 2, D / 2 + 0.06, C.logDark)); // 문틀 기둥
    parts.push(box(dw + 0.4, 0.16, 0.2, 0, dh + 0.12, D / 2 + 0.06, C.logDark)); // 문 위 들보
    if (y0 === 0) parts.push(box(dw + 0.3, 0.1, 0.55, 0, 0.05, D / 2 + 0.32, 0xa39d92), box(dw - 0.1, 0.1, 0.35, 0.05, 0.12, D / 2 + 0.22, C.stone)); // 디딤돌 두 장
  }
}
// 판자 문: 세로 판자 몇 장 + 가로 띠 둘 + 손잡이 (x, y: 아래 가운데, z: 앞면)
function plankDoor(parts, x, y, z, w, h) {
  const n = Math.max(3, Math.round(w / 0.26));
  for (let k = 0; k < n; k++) parts.push(box(w / n - 0.02, h, 0.05, x - w / 2 + (k + 0.5) * (w / n), y + h / 2, z, k % 2 ? C.door : 0x7a5238));
  for (const f of [0.22, 0.75]) parts.push(box(w - 0.04, 0.12, 0.04, x, y + h * f, z + 0.04, 0x4e3322));
  parts.push(ball(0.05, x + w * 0.32, y + h * 0.48, z + 0.08, 0x2e2a28));
}
// 돌 기초: 낮은 바닥 + 둘레에 크기·색이 조금씩 다른 돌을 줄지어 박는다 (앞 가운데 dw 너비는 디딤돌 자리라 비운다)
const STONE_TONES = [C.stone, C.stoneDark, 0xa39d92, 0xbdb7ab];
// 울퉁불퉁한 돌 하나: 각진 다면체의 꼭짓점을 제각각 조금씩 밀고 당겨 납작하게 눌러 놓는다 (seed 마다 생김새가 다르다)
// 같은 자리의 꼭짓점은 같은 만큼 움직여 면이 벌어지지 않는다. 바닥이 y 에 닿는다
function rock(x, y, z, r, color, seed = 0) {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.attributes.position;
  const hash = (a, b, c) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719 + seed * 4.123) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const k = 0.82 + hash(Math.round(vx * 100), Math.round(vy * 100), Math.round(vz * 100)) * 0.3;
    p.setXYZ(i, vx * k, Math.max(vy * k, -0.55), vz * k); // 아래는 평평하게 잘라 땅에 앉힌다
  }
  g.computeVertexNormals();
  g.scale(r * (1.0 + (seed % 3) * 0.07), r * 0.9, r * (0.95 + (seed % 2) * 0.08)).rotateY(seed * 1.7).translate(x, y + r * 0.9 * 0.55, z);
  return paint(g, color);
}
// 모닥불 돌 테두리: 크고 작은 울퉁불퉁한 돌을 빙 둘러 놓고 사이사이에 자갈 (cx, cz 가운데, R 반지름)
function fireRing(parts, cx, cz, R = 0.6) {
  const n = 9;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.2, rr = R + ((k * 7) % 3) * 0.03;
    parts.push(rock(cx + Math.sin(a) * rr, 0, cz + Math.cos(a) * rr, 0.15 + ((k * 5) % 3) * 0.035, STONE_TONES[(k * 3) % STONE_TONES.length], k + 1));
    const b = a + Math.PI / n; // 사이 자갈
    if (k % 2 === 0) parts.push(rock(cx + Math.sin(b) * (R + 0.12), 0, cz + Math.cos(b) * (R + 0.12), 0.07, STONE_TONES[(k + 1) % STONE_TONES.length], k + 20));
  }
  parts.push(paint(new THREE.CircleGeometry(R - 0.08, 16).rotateX(-Math.PI / 2).translate(cx, 0.012, cz), 0x4a3a30)); // 그을린 바닥
}
export { fireRing, flower, rock, leafCluster, FLOWERS }; // 마을 꾸밈(client/src/decor.js)도 같은 모양을 쓴다
function stoneBase(parts, W, D, dw = 0) {
  parts.push(box(W, 0.1, D, 0, 0.05, 0, 0x8f887d));
  let k = 0;
  const edge = (x0, z0, x1, z1, skip) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(2, Math.round(len / 0.55));
    const ry = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < n; i++, k++) {
      const t = (i + 0.5) / n;
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (skip && Math.abs(x) < skip) continue;
      const w = (len / n) * (0.82 + 0.12 * ((k * 7) % 3) / 2), h = 0.2 + 0.04 * ((k * 5) % 3);
      parts.push(box(0.32, h, w, x, h / 2, z, STONE_TONES[(k * 3) % STONE_TONES.length], ry));
    }
  };
  edge(-W / 2, -D / 2, W / 2, -D / 2); edge(-W / 2, D / 2, W / 2, D / 2, dw ? dw / 2 + 0.15 : 0);
  edge(-W / 2, -D / 2, -W / 2, D / 2); edge(W / 2, -D / 2, W / 2, D / 2);
}
// 돌을 쌓아 올린 기둥·굴뚝 (줄마다 조금씩 다른 크기·색)
function stoneStack(parts, x, z, w, h, y = 0) {
  const n = Math.max(2, Math.round(h / 0.3));
  for (let i = 0; i < n; i++) {
    const j = ((i * 3) % 4) * 0.03;
    parts.push(box(w + j, h / n - 0.02, w + 0.06 - j, x + (i % 2 ? 0.02 : -0.02), y + (i + 0.5) * (h / n), z, STONE_TONES[i % STONE_TONES.length]));
  }
}
// 비탈진 지붕 판 위에 가로줄 (초가의 짚 묶음 층 · 너와·돌판의 줄): 판 가운데 선 (z0,y0)→(z1,y1), 판 두께 위로 lift 만큼 띄운다
function slopeLines(parts, W, z0, y0, z1, y1, color, { step = 0.42, lift = 0.09, alt } = {}) {
  const dz = z1 - z0, dy = y1 - y0, len = Math.hypot(dz, dy);
  let nz = -dy / len, ny = dz / len;
  if (ny < 0) { nz = -nz; ny = -ny; }
  const th = Math.atan2(-dy, dz);
  for (let t = step * 0.5, k = 0; t < len - 0.05; t += step, k++) {
    const z = z0 + (dz * t) / len + nz * lift, y = y0 + (dy * t) / len + ny * lift;
    parts.push(paint(new THREE.BoxGeometry(W, 0.06, 0.13).rotateX(th).translate(0, y, z), alt && k % 2 ? alt : color));
  }
}
// 나무 창: 유리 + 통나무 창틀 + 십자 창살 + 양옆으로 열린 판자 덧문
function woodWindow(parts, x, y, z, { shutters = true } = {}) {
  parts.push(box(0.8, 0.7, 0.04, x, y, z, C.window));
  parts.push(box(1.0, 0.12, 0.14, x, y + 0.41, z + 0.03, C.logDark), box(1.0, 0.12, 0.16, x, y - 0.41, z + 0.04, C.logDark));
  for (const s of [-1, 1]) parts.push(box(0.1, 0.75, 0.12, x + s * 0.45, y, z + 0.03, C.logDark));
  parts.push(box(0.05, 0.7, 0.06, x, y, z + 0.03, 0x4e3322), box(0.8, 0.05, 0.06, x, y, z + 0.03, 0x4e3322));
  if (shutters) for (const s of [-1, 1]) {
    parts.push(box(0.4, 0.74, 0.04, x + s * 0.68, y, z + 0.08, C.plankDark, s * -0.35));
    parts.push(box(0.36, 0.06, 0.05, x + s * 0.68, y + 0.2, z + 0.1, 0x8c5a36, s * -0.35), box(0.36, 0.06, 0.05, x + s * 0.68, y - 0.2, z + 0.1, 0x8c5a36, s * -0.35));
  }
}
// 판자 벽 + 돌블록 기초 (돌 시대)
function plankWalls(parts, W, D, H, { door = true, dw = 1.0, dh = 1.8, windows = true, wall = C.plank, line = C.plankDark } = {}) {
  parts.push(box(W + 0.3, 0.45, D + 0.3, 0, 0.22, 0, C.stone));
  for (let x = -W / 2 + 0.4; x < W / 2; x += 0.8) parts.push(box(0.36, 0.2, 0.04, x, 0.25, D / 2 + 0.16, C.stoneDark));
  parts.push(box(W, H - 0.45, D, 0, 0.45 + (H - 0.45) / 2, 0, wall));
  for (let x = -W / 2 + 0.25; x < W / 2; x += 0.5) parts.push(box(0.04, H - 0.5, 0.02, x, 0.45 + (H - 0.45) / 2, D / 2 + 0.01, line));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.2, H, 0.2, sx * W / 2, H / 2, sz * D / 2, C.logDark));
  if (door) plankDoor(parts, 0, 0.45, D / 2 + 0.03, dw, dh);
  if (windows) for (const s of [-1, 1]) if (W > 4) parts.push(box(0.8, 0.7, 0.06, s * W / 3.2, 0.45 + 1.15, D / 2 + 0.03, C.window));
}
// 돌벽 (돌을 쌓은 줄무늬): 작업장 아래쪽 · 돌 시대 작업장·박물관
function stoneWalls(parts, W, D, H, { door = true, dw = 1.1, dh = 1.8, color = C.stone, dark = C.stoneDark, panel = true } = {}) {
  const t = 0.3;
  parts.push(box(t, H, D, -W / 2 + t / 2, H / 2, 0, color), box(t, H, D, W / 2 - t / 2, H / 2, 0, color), box(W, H, t, 0, H / 2, -D / 2 + t / 2, color));
  if (door) {
    const side = (W - dw) / 2;
    for (const s of [-1, 1]) parts.push(box(side, H, t, s * (dw / 2 + side / 2), H / 2, D / 2 - t / 2, color));
    if (H > dh) parts.push(box(dw, H - dh, t, 0, dh + (H - dh) / 2, D / 2 - t / 2, color));
    if (panel) parts.push(box(dw - 0.1, dh, 0.05, 0, dh / 2, D / 2 - t + 0.05, C.door));
  } else parts.push(box(W, H, t, 0, H / 2, D / 2 - t / 2, color));
  // 돌 줄눈: 앞벽·옆벽에 가로줄, 줄마다 엇갈린 세로 금
  for (let y = 0.4, row = 0; y < H; y += 0.42, row++) {
    for (const s of [-1, 1]) {
      if (!door || y > dh) { if (s < 0) parts.push(box(W + 0.02, 0.04, 0.02, 0, y, D / 2 + 0.01, dark)); }
      else parts.push(box((W - dw) / 2, 0.04, 0.02, s * (dw / 2 + (W - dw) / 4), y, D / 2 + 0.01, dark));
      parts.push(box(0.02, 0.04, D + 0.02, s * (W / 2 + 0.01), y, 0, dark));
    }
    for (let x = -W / 2 + (row % 2 ? 0.35 : 0.7); x < W / 2 - 0.1; x += 0.7) if (!door || Math.abs(x) > dw / 2 || y > dh) parts.push(box(0.04, 0.38, 0.02, x, y - 0.21, D / 2 + 0.01, dark));
  }
}
// 모양 몇 개를 한꺼번에 옮기거나 돌린다
function moved(list, { dx = 0, dz = 0, ry = 0 } = {}) {
  for (const g of list) g.rotateY(ry).translate(dx, 0, dz);
  return list;
}
// 외지붕: 뒤가 높고 앞으로 기울어진 판 한 장 (stripes: 줄무늬 색들, 앞으로 over 만큼 처마가 나온다)
function shedRoof(parts, W, D, H, rise, stripes, fill, over = 0.5, { lines, alt } = {}) {
  const s = rise / D;
  const zb = -D / 2 - 0.3, zf = D / 2 + over;
  const yb = H + rise + 0.3 * s, yf = H - over * s;
  const len = Math.hypot(zf - zb, yb - yf);
  const a = Math.atan2(yb - yf, zf - zb);
  const n = stripes.length > 1 ? Math.max(4, Math.round((W + 0.6) / 0.7)) : 1;
  for (let k = 0; k < n; k++) parts.push(paint(new THREE.BoxGeometry((W + 0.6) / n, 0.14, len).rotateX(a).translate(-(W + 0.6) / 2 + (k + 0.5) * ((W + 0.6) / n), (yb + yf) / 2 + 0.07, (zb + zf) / 2), stripes[k % stripes.length]));
  if (lines) slopeLines(parts, W + 0.62, zf, yf + 0.07, zb, yb + 0.07, lines, { alt, step: 0.34 });
  const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(-D / 2, rise)]);
  for (const sx of [-1, 1]) parts.push(paint(new THREE.ExtrudeGeometry(tri, { depth: 0.08, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(sx * W / 2 + 0.04, H, 0), fill));
  parts.push(box(W, rise, 0.1, 0, H + rise / 2, -D / 2 + 0.05, fill));
}
// 모임지붕 한 층의 네 비탈에 짚 결: 비탈을 따라 흘러내린 짧은 줄을 짙고 옅게 흩는다. 한쪽만 보이는 납작한 판이라 외곽선이 안 붙는다
// W·D: 지붕 너비·깊이 · lo·hi: 층 아래·위 끝 [반지름(hipRoof 의 R 기준), 높이]
function thatchStrokes(parts, W, D, [r0, y0], [r1, y1], colors, seed) {
  const rand = rng(20261222 + seed);
  for (let side = 0; side < 4; side++) {
    const A = (side % 2 ? D : W) * Math.SQRT1_2, B = (side % 2 ? W : D) * Math.SQRT1_2; // 비탈의 옆 너비 · 앞으로 나온 거리
    const tilt = Math.atan2((r0 - r1) * B, y1 - y0), slope = Math.hypot((r0 - r1) * B, y1 - y0);
    const n = Math.round((r0 * A * 2) / 0.32);
    for (let j = 0; j < n; j++) {
      const len = Math.min(0.2 + rand() * 0.3, slope * 0.6), t = (len / 2 + 0.1 + rand() * Math.max(0, slope - len - 0.15)) / slope, r = r0 + (r1 - r0) * t;
      const x = (((j + 0.2 + rand() * 0.6) / n) * 2 - 1) * 0.94 * r * A;
      const g = new THREE.PlaneGeometry(0.035 + rand() * 0.03, len).rotateX(-tilt).translate(x, y0 + (y1 - y0) * t + 0.02 * Math.sin(tilt), r * B + 0.02 * Math.cos(tilt)).rotateY((side * Math.PI) / 2);
      parts.push(paint(g, colors[rand() < 0.62 ? 0 : 1]));
    }
  }
}
// 모임지붕: 네 쪽이 다 기운 피라미드 지붕 (마을회관)
// layers > 1 이면 짚을 겹겹이 얹은 것처럼 층마다 살짝 튀어나온 턱이 생긴다 (색은 층마다 번갈아)
function hipRoof(parts, W, D, H, rise, color, trim, { layers = 1, alt = color } = {}) {
  if (layers <= 1) {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, rise, 4).rotateY(Math.PI / 4).scale(W + 0.8, 1, D + 0.8).translate(0, H + rise / 2, 0);
    parts.push(paint(g, color), box(W + 0.9, 0.12, D + 0.9, 0, H + 0.02, 0, trim));
    return;
  }
  const R = Math.SQRT1_2;
  for (let k = 0; k < layers; k++) {
    const f0 = k / layers, f1 = (k + 1) / layers, h = rise / layers;
    const lip = 0.05 * (layers - k) / layers; // 층 아래 끝이 바로 아래층 위로 덮여 튀어나온다
    const g = new THREE.CylinderGeometry(R * (1 - f1) * (1 + 0.06), R * (1 - f0) + lip, h + 0.04, 4, 1).rotateY(Math.PI / 4).scale(W + 0.8, 1, D + 0.8).translate(0, H + rise * f0 + h / 2, 0);
    parts.push(paint(g, k % 2 ? alt : color));
    thatchStrokes(parts, W + 0.8, D + 0.8, [R * (1 - f0) + lip, H + rise * f0 - 0.02], [R * (1 - f1) * 1.06, H + rise * f1 + 0.02], [trim, 0xe6c673], k);
    // 층 아래 끝의 짙은 짚 띠 (겹친 자리가 보이게)
    const rb = R * (1 - f0) + lip + 0.012;
    parts.push(paint(new THREE.CylinderGeometry(rb - 0.012, rb, 0.12, 4, 1).rotateY(Math.PI / 4).scale(W + 0.8, 1, D + 0.8).translate(0, H + rise * f0 + 0.05, 0), trim));
  }
  parts.push(box(W + 0.9, 0.12, D + 0.9, 0, H + 0.02, 0, trim));
}
// 꺾인 지붕 (헛간 지붕): 아래는 가파르고 위는 완만하게, 옆에서 보면 오각형 (가구 공방)
// lines: 너와 줄 색 (alt 와 번갈아) · fillLine: 박공(오각형 벽)의 세로 판자 줄 색
function gambrelRoof(parts, W, D, H, rise, color, dark, fill, { lines, alt, fillLine } = {}) {
  const kz = D * 0.3, ky = rise * 0.62; // 꺾이는 곳
  const pts = [[D / 2 + 0.35, -0.2], [kz, ky], [0, rise]];
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const [z0, y0] = pts[i], [z1, y1] = pts[i + 1];
    const len = Math.hypot(z0 - z1, y1 - y0) + 0.1;
    const g = new THREE.BoxGeometry(W + 0.5, 0.15, len).rotateX(s * Math.atan2(y1 - y0, z0 - z1)).translate(0, H + (y0 + y1) / 2, (s * (z0 + z1)) / 2);
    parts.push(paint(g, i ? color : dark));
    if (lines) slopeLines(parts, W + 0.52, s * z0, H + y0, s * z1, H + y1, lines, { alt, step: 0.32, lift: 0.085 });
  }
  if (lines) parts.push(cyl(0.1, W + 0.6, 0, H + rise + 0.04, 0, dark, { rz: Math.PI / 2 })); // 용마루
  const pent = new THREE.Shape([[-D / 2, 0], [D / 2, 0], [kz, ky], [0, rise * 0.95], [-kz, ky]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const s of [-1, 1]) parts.push(paint(new THREE.ExtrudeGeometry(pent, { depth: 0.08, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * W / 2 - 0.04, H, 0), fill));
  if (fillLine) gableBoards(parts, W, D, H, (z) => (Math.abs(z) < kz ? ky + (rise * 0.95 - ky) * (1 - Math.abs(z) / kz) : ky * (D / 2 - Math.abs(z)) / (D / 2 - kz)), fillLine);
}
// 박공 벽(지붕 아래 세모·오각형 벽)의 세로 판자 줄: 양 옆(±W/2) 바깥에 붙인다. hAt(z): 그 자리의 벽 높이
function gableBoards(parts, W, D, H, hAt, color) {
  for (let z = -D / 2 + 0.3; z < D / 2 - 0.2; z += 0.34) {
    const h = hAt(z) - 0.08;
    if (h > 0.12) for (const s of [-1, 1]) parts.push(box(0.03, h, 0.04, s * (W / 2 + 0.05), H + h / 2, z, color));
  }
}
// 맞배지붕: 앞뒤로 기운 두 판 + 양 옆 삼각 벽 (fill)
// lines: 지붕 판 위 가로줄 색 (alt 와 번갈아 · 초가는 짚 층, 너와·돌판은 줄) · ridge: 용마루 통나무 색 · fillLine: 박공 세로 판자 줄 색
function gableRoof(parts, W, D, H, rise, color, dark, fill, { lines, alt, ridge, fillLine, step = 0.4 } = {}) {
  const half = D / 2 + 0.4;
  const len = Math.hypot(half, rise);
  const a = Math.atan2(rise, half);
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(W + 0.6, 0.16, len).rotateX(s * a).translate(0, H + rise / 2, (s * half) / 2);
    parts.push(paint(g, s > 0 ? color : dark));
    if (lines) slopeLines(parts, W + 0.62, s * half, H, 0, H + rise, lines, { alt, step });
  }
  if (ridge) parts.push(cyl(0.12, W + 0.75, 0, H + rise + 0.07, 0, ridge, { rz: Math.PI / 2 }));
  const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, rise * 0.92)]);
  for (const s of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(tri, { depth: 0.08, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * W / 2 - 0.04, H, 0);
    parts.push(paint(g, fill));
  }
  if (fillLine) gableBoards(parts, W, D, H, (z) => rise * 0.92 * (1 - Math.abs(z) / (D / 2)), fillLine);
}

// 박물관 앞 세 단 대리석 계단 윗면 높이 (m, 아니면 0): 캐릭터가 계단을 밟고 올라서게 (main.js bridgeY). 모양은 building 의 museum 계단과 같은 수
export function museumStepY(x, z, v) {
  const p = PLOTS.find((q) => q.id === 'museum'), lv = v ? buildLevel(v, 'museum') : 0;
  if (!p || lv < 1) return 0;
  const turned = p.door === 'e' || p.door === 'w', W = turned ? p.d : p.w, D = turned ? p.w : p.d;
  const age = lv > WOOD_LEVELS ? 2 : 1, k = age === 1 ? GROW[Math.min(lv, WOOD_LEVELS) - 1] : 1;
  const grow = [0.8, 0.87, 0.94, 1, 1][museumStage(v.museum)];
  const W2 = (W - 1.4) * k * grow, D2 = (D - 1.4) * k * grow;
  const r = faceRot(p.door), dx = x - p.x, dz = z - p.z;
  const lx = dx * Math.cos(r) - dz * Math.sin(r), lz = dx * Math.sin(r) + dz * Math.cos(r);
  for (let s = 2; s >= 0; s--) if (Math.abs(lx) < (W2 + 1.2 - s * 0.3) / 2 && Math.abs(lz - (0.75 - s * 0.1)) < (D2 + 2.6 - s * 0.4) / 2) return 0.16 * (s + 1);
  return 0;
}

// 레벨 꾸밈: 등불 기둥 (통나무 기둥 + 불빛)
// 돌 받침 위 통나무 기둥 + 나무틀 등롱(네 기둥 사이로 따뜻한 불빛) + 뾰족한 나무 뚜껑
function lantern(parts, x, z, h = 1.5) {
  parts.push(box(0.22, 0.14, 0.22, x, 0.07, z, C.stone), cyl(0.055, h, x, h / 2, z, C.logDark));
  parts.push(box(0.28, 0.05, 0.28, x, h + 0.01, z, 0x4e3322), box(0.19, 0.24, 0.19, x, h + 0.15, z, 0xffd27a));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.035, 0.28, 0.035, x + sx * 0.11, h + 0.15, z + sz * 0.11, 0x4e3322));
  parts.push(paint(new THREE.ConeGeometry(0.23, 0.17, 4).rotateY(Math.PI / 4).translate(x, h + 0.38, z), 0x4e3322));
}
// ── 움직이는 불꽃·연기 ──
// 건물은 한 덩어리로 굳힌 모양이라, 불·연기 자리만 building() 이 그리는 동안 모아 두었다가 (터 기준 좌표)
// 따로 만든 작은 물체들을 매 화면 시간(TIME)에 맞춰 일렁이고 피어오르게 한다 (makeFx)
let FX = null;
let MUSEUM_STAGE = 0;
export const setMuseumStage = (k) => { MUSEUM_STAGE = k; }; // 건물 시안 화면용 // 박물관 기증 단계 (shared/museum.js museumStage): 겉모습이 커진다 · update 가 박물관 터를 그리기 전에 넣는다
const fx = (type, x, y, z, s = 1) => FX?.push({ type, x, y, z, s });
// 연기 한 뭉치: 크고 작은 구름 셋을 겹친 몽글몽글한 덩어리
const PUFF = mergeGeometries([new THREE.IcosahedronGeometry(0.5, 1), new THREE.IcosahedronGeometry(0.36, 1).translate(0.34, -0.08, 0.1), new THREE.IcosahedronGeometry(0.32, 1).translate(-0.3, -0.05, -0.12)]);
const fireMats = new Map();
const fireMat = (c) => fireMats.get(c) ?? fireMats.set(c, basic(c)).get(c);
// 불꽃 그림 모양: 아래는 둥글고 끝이 셋으로 갈라진 그림책 불꽃 (w: 반너비, h: 높이, wob: 꿈틀거림 정도)
function flamePath(w, h, wob) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(w * 0.9, 0, w * 1.05, h * 0.3, w * 0.7, h * 0.55);
  s.quadraticCurveTo(w * 0.6 + wob, h * 0.7, w * 0.45, h * 0.62);
  s.quadraticCurveTo(w * 0.38 - wob, h * 0.82, w * 0.12, h * (1 + wob * 0.3));
  s.quadraticCurveTo(w * 0.05, h * 0.75, -w * 0.1, h * 0.7);
  s.quadraticCurveTo(-w * 0.3 + wob, h * 0.86, -w * 0.5, h * 0.78);
  s.quadraticCurveTo(-w * 0.55, h * 0.6, -w * 0.75, h * 0.5);
  s.bezierCurveTo(-w * 1.05, h * 0.25, -w * 0.85, 0, 0, 0);
  return s;
}
// 불 세 겹 (주황 바깥 · 노란 속 · 하얀 심): [반너비, 높이, 색, 두께(앞뒤로 부푼 정도), 앞으로 내민 거리]
const FIRE_LAYERS = [[0.46, 1.0, 0xff6a1e, 0.2, 0], [0.32, 0.76, 0xffc83a, 0.12, 0.12], [0.16, 0.42, 0xfff2b0, 0.07, 0.2]];
// 꿈틀거리는 모양 넷 × 세 겹: 불꽃 그림을 쿠션처럼 볼록하게 부풀린 입체 (모든 불이 함께 쓴다)
const FIRE_FRAMES = [0.04, -0.05, 0.02, -0.02].map((wob) => FIRE_LAYERS.map(([w, h, , th]) => {
  const g = new THREE.ExtrudeGeometry(flamePath(w, h, wob), { depth: 0.02, bevelEnabled: true, bevelThickness: th, bevelSize: Math.min(0.04, th * 0.4), bevelSegments: 4, curveSegments: 12 });
  return g.translate(0, 0, -0.01);
}));
const FIRE_FPS = 12; // 손으로 그린 만화처럼 1초에 12장씩 끊어 움직인다
// 불 (불 시안의 L): 그림책 불꽃 세 겹을 각각 볼록한 입체로 만들어 앞쪽으로 겹쳐 쌓은 것.
// 늘 카메라 쪽으로 돌아서서 어느 쪽에서 봐도 주황·노랑·하양이 겹친 불꽃 그림으로 보이고, 위에서 봐도 두툼하다.
// 1초 12장으로 끊어 모양 넷을 번갈아 바꾸며 꿈틀거린다
function makeFire(s) {
  const g = new THREE.Group();
  const card = new THREE.Group();
  g.add(card);
  const ms = FIRE_LAYERS.map(([, , c, , dz], i) => {
    const m = new THREE.Mesh(FIRE_FRAMES[0][i], fireMat(c));
    m.position.z = dz;
    card.add(m);
    return m;
  });
  const at = new THREE.Vector3();
  // 맨 바깥 겹이 그려질 때마다 (보이는 동안만) 카메라 쪽으로 돌리고 모양을 바꾼다
  ms[0].onBeforeRender = (renderer, scene, camera) => {
    const t = Math.floor(TIME.value * FIRE_FPS) / FIRE_FPS;
    card.getWorldPosition(at);
    card.rotation.y = Math.atan2(camera.position.x - at.x, camera.position.z - at.z);
    const f = Math.floor((t * FIRE_FPS) / 1.5) % FIRE_FRAMES.length;
    ms.forEach((m, i) => { m.geometry = FIRE_FRAMES[f][i]; });
    card.scale.set(s * (1.1 + 0.05 * Math.sin(t * 9)), s * (1 + 0.07 * Math.sin(t * 7 + 1)), s);
  };
  return g;
}
// 연기: 몽글몽글한 뭉치가 하나씩 솟아 커지며 바람 쪽으로 흘러가고 점점 옅어진다 (뭉치마다 재질을 따로 둬 투명도가 제각각)
function makeSmoke(s) {
  const g = new THREE.Group();
  const n = 6, period = 3.6;
  for (let i = 0; i < n; i++) {
    const mat = toon(i % 2 ? 0xe4e4ea : 0xf2f2f4, { transparent: true, depthWrite: false, opacity: 0 });
    const m = new THREE.Mesh(PUFF, mat);
    m.onBeforeRender = () => {
      const p = (TIME.value / period + i / n) % 1;
      m.position.set((p * 0.8 + Math.sin(TIME.value * 0.8 + i) * 0.08) * s, p * 2.6 * s, p * 0.3 * s);
      m.scale.setScalar(s * (0.28 + p * 0.7));
      m.rotation.set(0, p * 2 + i, p * 0.6);
      mat.opacity = Math.min(1, p / 0.12) * Math.pow(1 - p, 1.3) * 0.92;
    };
    g.add(m);
  }
  return g;
}
// 모아 둔 자리마다 불·연기를 만들어 한 묶음으로 (지울 때 연기 재질도 버린다)
export function makeFx(list) {
  const g = new THREE.Group();
  for (const f of list) {
    const o = f.type === 'fire' ? makeFire(f.s) : makeSmoke(f.s);
    o.position.set(f.x, f.y, f.z);
    g.add(o);
  }
  g.userData.dispose = () => g.traverse((o) => { if (o.isMesh && o.geometry === PUFF) o.material.dispose(); });
  return g;
}
// 잎 한 장: 길쭉하고 납작한 잎을 밑동(x,y,z)에서 ry 방향으로 뻗어 tilt 만큼 숙인다 (len: 잎 길이)
const LEAF_TONES = [0x5fae46, 0x7fbf5a, 0x4f9a3a];
function leaf(parts, x, y, z, len, ry, tilt, color) {
  parts.push(paint(new THREE.IcosahedronGeometry(1, 0).scale(len * 0.5, 0.025, len * 0.2).translate(len * 0.45, 0, 0).rotateZ(tilt).rotateY(ry).translate(x, y, z), color));
}
// 잎 뭉치: 잎 일곱 장을 빙 둘러 펼친다 (덩굴 시렁 위)
function leafCluster(parts, x, y, z, s, seed = 0) {
  for (let i = 0; i < 7; i++) leaf(parts, x, y + (i % 2) * 0.03, z, s * (0.8 + ((i + seed) % 3) * 0.12), (i / 7) * Math.PI * 2 + seed, i % 2 ? 0.35 : -0.15, LEAF_TONES[(i + seed) % 3]);
}
// 기둥을 감고 올라가는 덩굴: 가는 줄기 + 줄기 따라 양쪽으로 번갈아 난 잎 (side: 바깥쪽 방향 ±1)
function vine(parts, x, z, h, side) {
  parts.push(cyl(0.025, h, x, h / 2, z, 0x4f8a35));
  for (let y = 0.25, k = 0; y < h; y += 0.24, k++) leaf(parts, x, y, z, 0.24, (k % 2 ? 0.5 : -0.5) + (side > 0 ? 0 : Math.PI), -0.45, LEAF_TONES[k % 3]);
}
// 과일 한 알 (x, y, z: 놓인 자리 · 바닥이 y)
//   apple 위가 살짝 파인 빨간 사과 + 꼭지 + 잎 · orange 귤 + 초록 꼭지 · pear 아래가 불룩한 배 + 꼭지 · grape 포도송이 · banana 바나나 세 개 묶음
// 게임 카메라 거리에서도 알아보게 실제보다 조금 크게 (FRUIT_SIZE 배)
const FRUIT_SIZE = 1.3;
function fruit(parts, x, y, z, kind, k = 0) {
  const t = [];
  fruitShape(t, 0, 0, 0, kind, k);
  for (const g of t) parts.push(g.scale(FRUIT_SIZE, FRUIT_SIZE, FRUIT_SIZE).translate(x, y, z));
}
function fruitShape(parts, x, y, z, kind, k) {
  if (kind === 'apple') {
    const c = [0xd9443a, 0xe8574a, 0xc73a35][k % 3];
    parts.push(paint(new THREE.IcosahedronGeometry(0.09, 1).scale(1, 0.85, 1).translate(x, y + 0.075, z), c), ball(0.035, x, y + 0.14, z, c === 0xc73a35 ? 0xa82f2c : 0xb8352f));
    parts.push(cyl(0.01, 0.06, x, y + 0.17, z, 0x6b4a2e), paint(new THREE.IcosahedronGeometry(1, 0).scale(0.045, 0.01, 0.02).translate(0.04, 0, 0).rotateY(k).translate(x, y + 0.18, z), 0x5fae46));
  } else if (kind === 'orange') {
    parts.push(paint(new THREE.IcosahedronGeometry(0.085, 1).translate(x, y + 0.08, z), [0xf5922a, 0xf7a23a][k % 2]), box(0.035, 0.012, 0.035, x, y + 0.166, z, 0x4f8a35));
  } else if (kind === 'pear') {
    parts.push(ball(0.085, x, y + 0.08, z, 0xc8d64a), ball(0.055, x, y + 0.17, z, 0xc8d64a), cyl(0.01, 0.06, x, y + 0.24, z, 0x6b4a2e));
  } else if (kind === 'grape') {
    for (const [dx, dy, dz] of [[0, 0.17, 0], [-0.05, 0.13, 0.02], [0.05, 0.13, -0.01], [0, 0.13, 0.05], [-0.03, 0.08, 0], [0.03, 0.08, 0.03], [0, 0.04, 0.01]]) parts.push(paint(new THREE.IcosahedronGeometry(0.038, 1).translate(x + dx, y + dy, z + dz), 0x7a4fb0));
    parts.push(cyl(0.01, 0.06, x, y + 0.22, z, 0x5a7a2e));
  } else if (kind === 'banana') {
    for (let i = -1; i <= 1; i++) parts.push(paint(new THREE.TorusGeometry(0.15, 0.032, 6, 10, Math.PI * 0.6).rotateZ(Math.PI * 1.2).scale(1, 0.8, 1).rotateY(i * 0.35).translate(x, y + 0.16, z + i * 0.05), 0xf5d23a));
    parts.push(box(0.04, 0.05, 0.12, x - 0.12, y + 0.05, z, 0x6b5a2e));
  }
}
// 판자 상자: 몸통 + 앞·옆 가로 판자 줄 + 모서리 각목 (x, z: 가운데, y: 바닥 높이)
function crate(parts, x, y, z, w, h, d, wood = true) {
  parts.push(box(w, h, d, x, y + h / 2, z, wood ? C.plank : C.plankDark));
  for (const f of [0.33, 0.66]) parts.push(box(w + 0.02, 0.03, d + 0.02, x, y + h * f, z, 0x9c6b40));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.06, h + 0.02, 0.06, x + sx * (w / 2 - 0.02), y + h / 2, z + sz * (d / 2 - 0.02), C.logDark));
}
// 나무 통: 가운데가 불룩한 통 + 짙은 테 셋 (top: 뚜껑 색, 물통이면 물빛)
function barrel(parts, x, y, z, r, h, top = C.plankDark) {
  parts.push(cyl(r, h / 2, x, y + h / 4, z, C.plank, { r2: r * 1.12, seg: 12 }), cyl(r * 1.12, h / 2, x, y + (h * 3) / 4, z, C.plank, { r2: r, seg: 12 }));
  for (const f of [0.12, 0.5, 0.88]) parts.push(cyl(r * (f === 0.5 ? 1.14 : 1.03), 0.05, x, y + h * f, z, 0x4e3322, { seg: 12 }));
  parts.push(cyl(r * 0.95, 0.02, x, y + h + 0.005, z, top, { seg: 12 }));
}
// 꽃상자 (통나무 상자 + 꽃 몇 송이)
const FLOWERS = [0xff7aa8, 0xffd84a, 0xb48cff, 0xff8a5a, 0x7ac8ff];
// 꽃 한 송이: 납작한 꽃잎 다섯 장을 빙 둘러 놓고 가운데에 꽃술 (위·비스듬히 보면 꽃 모양), stem 이 있으면 줄기와 잎 두 장
// 앞쪽(+z)으로 살짝 기울여 정면에서도 꽃잎이 보이게 한다
function flower(parts, x, y, z, color, s = 0.1, stem = 0) {
  if (stem) {
    parts.push(cyl(s * 0.12, stem, x, y + stem / 2, z, 0x4f9a3a));
    for (const d of [-1, 1]) parts.push(paint(new THREE.IcosahedronGeometry(s * 0.5, 0).scale(1.6, 0.35, 0.8).rotateZ(d * 0.5).translate(x + d * s * 0.55, y + stem * 0.45, z), 0x5fae46));
    y += stem;
  }
  const one = [];
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    one.push(paint(new THREE.IcosahedronGeometry(s * 0.55, 0).scale(1, 0.38, 1).translate(Math.cos(a) * s * 0.72, 0, Math.sin(a) * s * 0.72), color));
  }
  one.push(paint(new THREE.IcosahedronGeometry(s * 0.4, 0).scale(1, 0.7, 1).translate(0, s * 0.12, 0), color === 0xffd84a ? 0xff9a3a : 0xffe066));
  for (const g of one) g.rotateX(0.45).translate(x, y, z);
  parts.push(...one);
}
function flowerBox(parts, x, y, z, w = 0.8) {
  parts.push(box(w, 0.2, 0.25, x, y, z, C.logDark), box(w - 0.06, 0.05, 0.2, x, y + 0.11, z, 0x5fae46));
  const n = Math.max(2, Math.round(w / 0.27));
  for (let k = 0; k < n; k++) flower(parts, x - w / 2 + 0.14 + k * ((w - 0.28) / (n - 1)), y + 0.16, z, FLOWERS[k % FLOWERS.length], 0.12);
}

// 시대별 건물 (일반 건물 · 특별한 모양)
// lv: 나무 시대 건물 레벨 1~5 (레벨마다 모습이 자란다. 돌 시대 건물은 5로 본다)
//   일반 건물: Lv1 부터 작은 통나무집 + 풀 지붕 + 문. 레벨마다 집이 커지고 꾸밈이 붙는다
//   (Lv2 건물마다의 특징 · Lv3 창문 + 특징이 커짐 · Lv4 꽃상자·문 옆 등불 · Lv5 터를 꽉 채움. 상점~박물관은 깃발 없음)
// 울타리: 앞 가운데에 gap(m) 만큼 드나드는 틈 (0 이면 빙 둘러 막음). 나무 시대는 말뚝(+ Lv2 부터 가로대), 돌 시대는 돌담
// gap: 앞(+z) 드나드는 틈의 반 너비 · gx: 틈 가운데 x (shared/world.js penFences 와 같은 자리)
function fence(parts, W, D, age, lv, gap, gx = 0) {
  const rail = age === 1 ? C.log : C.stone;
  const ring = [[-W / 2, -D / 2, W / 2, -D / 2], [W / 2, -D / 2, W / 2, D / 2], [-W / 2, -D / 2, -W / 2, D / 2], ...(gap ? [[-W / 2, D / 2, gx - gap, D / 2], [gx + gap, D / 2, W / 2, D / 2]] : [[-W / 2, D / 2, W / 2, D / 2]])];
  for (const [x0, z0, x1, z1] of ring) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ry = Math.atan2(x1 - x0, z1 - z0);
    // 가로대·돌담은 말뚝 사이(약 1.5m)마다 끊어 그린다: 한 토막으로 길게 그리면 꼭짓점이 두 끝에만 있어
    // 셰이더가 땅을 둥글게 내릴 때(둥근 지평선) 가운데가 휘지 못하고 땅속에 묻힌다 (과수원 36m 가로 울타리)
    const n = Math.max(1, Math.round(len / 1.5));
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      const mx = x0 + (x1 - x0) * (k + 0.5) / n, mz = z0 + (z1 - z0) * (k + 0.5) / n; // 다음 말뚝까지 토막의 가운데
      if (age === 1) { // 나무 시대: 끝이 뾰족한 통나무 말뚝 + Lv2 부터 가로대 둘 (말뚝마다 밧줄로 묶음)
        parts.push(cyl(0.08, 0.95, x, 0.475, z, C.logDark, { seg: 7 }), paint(new THREE.ConeGeometry(0.08, 0.18, 7).translate(x, 1.04, z), C.log));
        if (lv >= 2) for (const y of [0.38, 0.72]) {
          parts.push(cyl(0.095, 0.06, x, y, z, C.rope, { seg: 7 }));
          if (k < n) parts.push(cyl(0.055, len / n, mx, y, mz, rail, { rx: Math.PI / 2, ry }));
        }
      } else if (k < n) parts.push(box(0.4, 0.7, len / n + 0.02, mx, 0.35, mz, rail, ry)); // 돌 시대: 돌담 (토막 사이 틈이 안 보이게 조금 겹침)
    }
  }
}
// 기댄 사다리: 밑동 (x, z) 에서 ry 쪽을 보며 tilt 만큼 기울어진 통나무 사다리 (h: 길이)
function ladder(parts, x, z, h, tilt, ry = 0) {
  const t = [];
  for (const s of [-1, 1]) t.push(cyl(0.045, h, s * 0.22, h / 2, 0, C.log));
  for (let y = 0.3; y < h - 0.1; y += 0.34) t.push(box(0.44, 0.05, 0.06, 0, y, 0, C.logDark));
  for (const g of t) parts.push(g.rotateZ(tilt).rotateY(ry).translate(x, 0, z));
}
// 통나무 의자: 누운 통나무 + 그루터기 다리 둘 (along: 길이 방향 'x' 또는 'z')
// 가게 앞 의자 (0,0 가운데 · 앞이 +z): 네 다리 · 앉는 판 · 방석 · 등받이 살 셋
function shopChair(wood, cushion) {
  const c = wood ? 0xb5773f : 0xe9dcc4, d = wood ? C.logDark : 0x9a8a74, l = [];
  for (const e of [-1, 1]) for (const f of [-1, 1]) l.push(box(0.05, 0.44, 0.05, e * 0.18, 0.22, f * 0.18, d));
  l.push(box(0.46, 0.06, 0.46, 0, 0.46, 0, c), box(0.38, 0.05, 0.38, 0, 0.51, 0.01, cushion));
  for (const e of [-1, 1]) l.push(box(0.05, 0.52, 0.05, e * 0.2, 0.74, -0.2, d));
  l.push(box(0.46, 0.08, 0.05, 0, 0.98, -0.2, c));
  for (const e of [-0.1, 0, 0.1]) l.push(box(0.035, 0.42, 0.03, e, 0.72, -0.2, c));
  return l;
}
function logBench(parts, x, z, len = 1.4, along = 'x') {
  const rot = along === 'x' ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 };
  parts.push(cyl(0.15, len, x, 0.4, z, C.log, rot));
  for (const e of [-1, 1]) {
    const dx = along === 'x' ? e * (len / 2 - 0.25) : 0, dz = along === 'x' ? 0 : e * (len / 2 - 0.25);
    parts.push(cyl(0.12, 0.26, x + dx, 0.13, z + dz, C.logDark, { seg: 8 }));
    parts.push(cyl(0.12, 0.03, x + (along === 'x' ? e * len / 2 : 0), 0.4, z + (along === 'x' ? 0 : e * len / 2), C.logEnd, rot));
  }
}
// 카페 테라스 (shared/world.js CAFE_TERRACE · 실제 자리 좌표로 바로 그린다): 나무 데크 · 길 쪽 테이블을 비스듬히 보고 나란히 앉는 2인 테이블 + 의자 둘 (모양은 cafe-furniture.js)
// Lv2 줄무늬 파라솔 · Lv3 길가 낮은 난간 위 꽃상자 · 돌 시대는 흰 테이블·의자. 난간·테이블은 막고 의자는 앉는 자리 (shared/house.js CAFE_SEATS)
function cafeTerrace(lv, stone) {
  const T = CAFE_TERRACE, parts = [];
  const W = T.x1 - T.x0, D = T.z1 - T.z0, cx = (T.x0 + T.x1) / 2, cz = (T.z0 + T.z1) / 2;
  parts.push(box(W, 0.06, D, cx, 0.03, cz, stone ? 0xd8c4a6 : C.plankDark));
  for (let k = 0; k * 0.3 < D - 0.1; k++) parts.push(box(W - 0.06, 0.02, 0.26, cx, 0.07, T.z0 + 0.15 + k * 0.3, k % 2 ? C.plank : 0xe0b27a)); // 데크 판자
  for (const [ax, az, bx, bz] of T.rails) { // 난간: 기둥 + 가로대
    const len = Math.hypot(bx - ax, bz - az), along = Math.abs(bx - ax) > Math.abs(bz - az);
    const n = Math.max(2, Math.round(len / 0.7) + 1);
    for (let k = 0; k < n; k++) parts.push(box(0.08, 0.62, 0.08, ax + ((bx - ax) * k) / (n - 1), 0.33, az + ((bz - az) * k) / (n - 1), stone ? 0xfaf6ee : C.logDark));
    parts.push(box(along ? len + 0.1 : 0.1, 0.07, along ? 0.1 : len + 0.1, (ax + bx) / 2, 0.64, (az + bz) / 2, stone ? 0xfaf6ee : C.log));
    if (lv >= 3 && !along && len > 1.2) flowerBox(parts, (ax + bx) / 2, 0.74, (az + bz) / 2 + 0, 0.25);
  }
  const top = stone ? 0xffffff : 0xe8c89a, leg = stone ? 0x9aa3ad : C.logDark;
  T.tables.forEach(([tx, tz], i) => {
    const cloth = i % 2 ? 0x9fd8c4 : 0xf6c1cf, sit = [-CAFE_PAIR, CAFE_PAIR].map((dz) => Math.atan2(CAFE_PAIR_X, dz)); // 테이블에서 두 자리를 보는 방향
    for (const g of cafeTable({ top, rim: stone ? 0xe9dcc4 : 0xb5773f, leg, seats: sit.map((a) => [a, cloth]), flower: FLOWERS[i % FLOWERS.length], vase: [-0.22, 0] })) parts.push(g.translate(tx, CAFE_DECK, tz));
    sit.forEach((a, k) => { for (const g of cafeChair(stone ? { wood: 0xfaf3e6, dark: leg, cushion: cloth } : { dark: leg, cushion: cloth })) parts.push(g.rotateY(a + Math.PI).translate(tx + CAFE_PAIR_X, CAFE_DECK, tz + (k ? CAFE_PAIR : -CAFE_PAIR))); }); // 테이블을 비스듬히 마주 보고 앉는다
    if (lv >= 2) { // 파라솔: 테이블 가운데 기둥 + 줄무늬 갓 (의자 위까지 그늘)
      parts.push(cyl(0.03, 2.1, tx, 1.05, tz, 0xf4f0e6));
      for (let k = 0; k < 8; k++) parts.push(paint(new THREE.ConeGeometry(1.05, 0.42, 8, 1, true, (k * Math.PI) / 4, Math.PI / 4).translate(tx, 2.2, tz), k % 2 ? 0xffffff : i % 2 ? 0x6cc4a4 : 0xf28aa0));
      parts.push(ball(0.05, tx, 2.43, tz, 0xf4f0e6));
    }
  });
  for (const zz of [T.z0 + 0.3, T.z1 - 0.3]) { parts.push(cyl(0.16, 0.34, T.x1 - 0.3, 0.17, zz, 0xc97a4f, { r2: 0.2, seg: 10 }), ball(0.24, T.x1 - 0.3, 0.5, zz, 0x5f9a3e)); } // 건물 쪽 모서리 화분
  return parts;
}
function building(id, age, W, D, lv = 5) {
  if (age >= 2) lv = 5;
  const parts = [];
  const k = age === 1 ? GROW[lv - 1] : 1;
  const bw = (W - 1.4) * k;
  const bd = (D - 1.4) * k;
  const big = id === 'townhall';
  const H = (big ? 2.9 : 2.4) * (age === 1 ? 0.85 + 0.15 * k : 1);
  if (id === 'board') { // Lv1 돌 받침 위 통나무 기둥 둘 + 판자를 이어 댄 판 · Lv2 나무 못으로 붙인 종이 · Lv3 너와 지붕 · Lv4 꽃상자 · Lv5 등불·통나무 의자
    if (age >= 2) {
      for (const s of [-1, 1]) parts.push(cyl(0.1, 1.9, s * 1.0, 0.95, 0, C.plankDark));
      parts.push(box(2.2, 1.0, 0.1, 0, 1.35, 0.05, C.plank), box(0.5, 0.35, 0.02, -0.5, 1.4, 0.11, C.cloth2), box(0.45, 0.5, 0.02, 0.35, 1.3, 0.11, 0xfff8c8));
      gableRoof(parts, 2.4, 0.5, 1.95, 0.35, C.tile, C.tileDark, C.plankDark);
      for (const s of [-1, 1]) flowerBox(parts, s * 1.0, 0.1, 0.35, 0.5);
      return parts;
    }
    for (const s of [-1, 1]) parts.push(box(0.34, 0.18, 0.34, s * 1.05, 0.09, 0, C.stone), cyl(0.1, 2.0, s * 1.05, 1.0, 0, C.log), cyl(0.085, 0.03, s * 1.05, 2.01, 0, C.logEnd));
    for (let i = 0; i < 4; i++) parts.push(box(2.0, 0.24, 0.08, 0, 0.99 + i * 0.25, 0.06, i % 2 ? C.plank : 0xe0b47c)); // 판자 넷
    for (const y of [0.84, 1.9]) parts.push(box(2.3, 0.09, 0.13, 0, y, 0.07, C.logDark)); // 위아래 테
    if (lv >= 2) { // 종이 세 장 + 빨강·파랑·노랑 나무 못
      [[-0.5, 1.48, 0.5, 0.36, C.cloth2, 0xd9443a], [0.38, 1.32, 0.44, 0.52, 0xfff8c8, 0x4a7fd1], [-0.48, 1.06, 0.36, 0.28, 0xd8f0c0, 0xe8c04a]].forEach(([x, y, w, h, c, pin]) => {
        parts.push(box(w, h, 0.02, x, y, 0.115, c), ball(0.035, x, y + h / 2 - 0.06, 0.13, pin));
        for (let j = 1; j <= 2; j++) parts.push(box(w * 0.6, 0.02, 0.01, x, y + h / 2 - 0.06 - j * 0.09, 0.127, 0x9c8a70)); // 글씨 줄
      });
    }
    if (lv >= 3) gableRoof(parts, 2.5, 0.6, 2.0, 0.4, 0x9a6a45, 0x8a5d3c, C.logDark, { lines: 0x7d5434, ridge: C.logDark, step: 0.2 });
    if (lv >= 4) for (const s of [-1, 1]) flowerBox(parts, s * 1.05, 0.1, 0.35, 0.5);
    if (lv >= 5) { lantern(parts, 1.5, 0.25, 1.3); logBench(parts, 0, 1.05, 1.3); }
    return parts;
  }
  const gate = PLOTS.find((q) => q.id === id)?.gate; // 울타리 앞 문 자리 (터 가운데에서 x, 북쪽 문이라 터 기준으로는 거꾸로)
  const gx = gate == null ? 0 : -gate, gap = GATE_W / 2;
  if (id === 'ranch') { // 울타리(늘 가로대, 몬스터가 못 나감) + 관리소 쪽 사립문(안으로 열어 둠) · Lv2 판자 여물통 · Lv3 묶은 건초 더미·문 위 간판 · Lv4 짚 지붕 쉼터 · Lv5 꽃상자·물통·사료 자루
    fence(parts, W, D, age, 5, gap, gx);
    const wood = age === 1;
    const pz = D / 2, px = gap + 0.1; // 문기둥: 틈 양쪽
    for (const s of [-1, 1]) parts.push(box(0.36, 0.16, 0.36, gx + s * px, 0.08, pz, C.stone), cyl(0.12, 1.7, gx + s * px, 0.85, pz, wood ? C.log : C.stoneDark), cyl(0.1, 0.03, gx + s * px, 1.71, pz, C.logEnd));
    parts.push(cyl(0.08, px * 2 + 0.3, gx, 1.58, pz, C.logDark, { rz: Math.PI / 2 }));
    { // 판자 문 (위아래 가로대): 왼쪽 기둥에 매달려 안으로 활짝 열려 있다
      const g = [], gw = gap * 2 - 0.1;
      for (let i = 0; i < 5; i++) g.push(box(gw / 5 - 0.02, 0.85, 0.05, -gw / 2 + (i + 0.5) * (gw / 5), 0.55, 0, i % 2 ? C.plank : 0xe0b47c));
      for (const y of [0.3, 0.8]) g.push(box(gw, 0.08, 0.04, 0, y, 0.04, C.logDark));
      parts.push(...moved(moved(g, { dx: gw / 2 }), { ry: Math.PI / 2 * 0.92, dx: gx - px + 0.05, dz: pz - 0.05 }));
    }
    if (wood && lv >= 3) { // 문 위 간판: 밧줄에 매단 판자 + 발바닥 무늬
      for (const s of [-1, 1]) parts.push(cyl(0.012, 0.2, gx + s * 0.3, 1.45, pz + 0.03, C.rope));
      parts.push(box(0.8, 0.32, 0.05, gx, 1.22, pz + 0.03, C.plank), ball(0.07, gx, 1.18, pz + 0.07, 0x6b4a2e));
      for (const dx of [-0.08, 0, 0.08]) parts.push(ball(0.03, gx + dx, 1.29 - Math.abs(dx) * 0.4, pz + 0.07, 0x6b4a2e));
    }
    const tx = W / 2 - 1.4, tz = -D / 2 + 0.8;
    if (!wood) parts.push(box(1.6, 0.35, 0.5, tx, 0.18, tz, C.stone), box(1.4, 0.05, 0.35, tx, 0.34, tz, C.water));
    else if (lv >= 2) { // 판자 여물통: 다리 위 판자 통 + 물
      parts.push(box(1.6, 0.32, 0.5, tx, 0.36, tz, C.plankDark), box(1.46, 0.04, 0.36, tx, 0.5, tz, C.water));
      for (const f of [-1, 1]) parts.push(box(0.12, 0.22, 0.56, tx + f * 0.65, 0.11, tz, C.logDark));
      parts.push(box(1.62, 0.03, 0.02, tx, 0.36, tz + 0.26, 0x9c6b40));
    }
    const hx = -W / 2 + 1.4, hz = -D / 2 + 1;
    if (!wood || lv >= 3) { // 묶은 건초 더미 (짚 끈 둘) + 흩어진 짚
      for (const [dx, dy] of [[-0.43, 0], [0.43, 0], [0, 1]]) {
        parts.push(box(0.82, 0.44, 0.52, hx + dx, 0.22 + dy * 0.44, hz, C.thatch));
        for (const e of [-0.22, 0.22]) parts.push(box(0.03, 0.46, 0.54, hx + dx + e, 0.22 + dy * 0.44, hz, C.thatchDark));
      }
      for (let i = 0; i < 5; i++) parts.push(box(0.4, 0.02, 0.04, hx - 0.6 + i * 0.3, 0.01, hz + 0.45 + (i % 2) * 0.1, C.thatch, i * 0.7));
    }
    if (!wood || lv >= 4) { // 짚 지붕 쉼터: 돌 받침 위 기둥 넷 + 뒤 판자 벽 + 바닥에 깐 짚
      const sz = -D / 2 + 1.2;
      for (const sx of [-1, 1]) for (const s2 of [-1, 1]) parts.push(cyl(0.08, 1.65, sx * 0.95, 0.825, sz + s2 * 0.62, C.log), box(0.26, 0.14, 0.26, sx * 0.95, 0.07, sz + s2 * 0.62, C.stone));
      const t = [];
      if (wood) gableRoof(t, 2.4, 1.6, 1.62, 0.6, C.thatch, C.thatchDark, C.thatch, { lines: C.thatchDark, ridge: C.thatchDark, step: 0.28 });
      else gableRoof(t, 2.4, 1.6, 1.62, 0.6, C.tile, C.tileDark, C.plank);
      parts.push(...moved(t, { dz: sz }));
      for (let i = 0; i < 7; i++) parts.push(box(0.27, 1.5, 0.06, -0.81 + i * 0.27, 0.8, sz - 0.66, i % 2 ? C.plank : 0xe0b47c));
      parts.push(box(1.7, 0.05, 1.0, 0, 0.03, sz + 0.05, C.thatch));
    }
    if (wood && lv >= 5) {
      flowerBox(parts, -2.2, 0.1, D / 2 - 0.4, 1.2);
      barrel(parts, tx + 1.1, 0, tz + 0.2, 0.26, 0.6, C.water);
      for (const [dx, dz] of [[0, 0], [0.38, 0.12]]) parts.push(paint(new THREE.IcosahedronGeometry(0.24, 1).scale(1, 1.25, 0.85).translate(tx - 1.2 + dx, 0.28, tz + 0.2 + dz), 0xd9c08a), cyl(0.06, 0.08, tx - 1.2 + dx, 0.6, tz + 0.2 + dz, C.rope)); // 사료 자루
    }
    return parts;
  }
  if (id === 'orchard') {
    // 울타리 (앞 가운데는 드나드는 틈). 과일나무는 학생들이 울타리 안 땅에 삽으로 심어 키운다 (shared/world.js inOrchard · 심은 것은 village.js plants)
    fence(parts, W, D, age, lv, gap, gx);
    // 나무 시대: Lv2 디딤돌 길 → Lv3 기댄 사다리 → Lv4 사과 바구니 → Lv5 꽃상자·통나무 의자 (모두 문 둘레에)
    if (age === 1) {
      for (const s of [-1, 1]) parts.push(cyl(0.11, 1.5, gx + s * (gap + 0.05), 0.75, D / 2, C.log), cyl(0.09, 0.03, gx + s * (gap + 0.05), 1.51, D / 2, C.logEnd)); // 드나드는 곳 문기둥
      parts.push(cyl(0.07, gap * 2 + 0.4, gx, 1.45, D / 2, C.logDark, { rz: Math.PI / 2 })); // 문 위 가로대
      if (lv >= 2) for (let i = 0; i < 5; i++) parts.push(box(0.55 - (i % 2) * 0.1, 0.06, 0.4, gx + (i % 2 ? 0.12 : -0.1), 0.03, D / 2 - 0.5 - i * 0.75, STONE_TONES[i % STONE_TONES.length], i * 0.4)); // 디딤돌 길
      if (lv >= 3) ladder(parts, gx + 1.9, D / 2 - 0.5, 2.1, 0.38); // 울타리에 기댄 사다리 (문 옆)
      if (lv >= 4) { // 사과 바구니 (나무 아래)
        const [bx, bz] = [gx - 2.2, D / 2 - 2.2];
        parts.push(cyl(0.22, 0.2, bx, 0.1, bz, 0xa77c4a, { r2: 0.28, seg: 10 }), cyl(0.285, 0.04, bx, 0.2, bz, 0x8a6236, { seg: 10 }));
        for (let i = 0; i < 4; i++) fruit(parts, bx + Math.cos(i * 1.6) * 0.11, 0.2 + (i === 3 ? 0.06 : 0), bz + Math.sin(i * 1.6) * 0.11, 'apple', i);
      }
      if (lv >= 5) { flowerBox(parts, gx - 3, 0.1, D / 2 - 0.5, 1.6); logBench(parts, gx - 4, 4.2, 1.4); } // 꽃상자·의자는 드나드는 길 옆으로
    }
    if (age >= 2) { // 물레방아 (뒤쪽 모서리)
      parts.push(cyl(1.0, 0.25, W / 2 - 1.3, 1.1, -D / 2 + 1.3, C.plankDark, { rz: Math.PI / 2, seg: 12 }));
      parts.push(cyl(0.2, 0.5, W / 2 - 1.3, 1.1, -D / 2 + 1.3, C.logDark, { rz: Math.PI / 2 }));
    }
    return parts;
  }
  if (id === 'dock') {
    // 부두 터는 문이 북쪽이라 앞(+z) = 길, 뒤(-z) = 바다. 나무 시대는 레벨마다 바다 쪽으로 길어진다
    const deck = age === 1 ? C.log : C.plank;
    const len = (D + 6) * (age >= 2 ? 1 : [0.35, 0.55, 0.75, 1, 1][lv - 1]);
    const end = D / 2 - len; // 바다 쪽 끝
    for (let x = -W / 2 + 0.3; x <= W / 2 - 0.3; x += age === 1 ? 0.32 : 0.5) {
      if (age === 1) parts.push(cyl(0.15, len, x, 0.3, -len / 2 + D / 2, deck, { rx: Math.PI / 2 }), cyl(0.12, 0.03, x, 0.3, end - 0.005, C.logEnd, { rx: Math.PI / 2 }));
      else parts.push(box(0.46, 0.12, len, x, 0.42, -len / 2 + D / 2, x % 1 ? C.plank : C.plankDark));
    }
    for (let z = D / 2 - 0.5; z > end; z -= 2.5) {
      if (age === 1) parts.push(cyl(0.1, W - 0.2, 0, 0.1, z, C.logDark, { rz: Math.PI / 2 })); // 발판 밑 가로 들보
      for (const s of [-1, 1]) {
        parts.push(cyl(0.16, 1.6, s * (W / 2 - 0.2), 0.1, z, C.logDark));
        if (age === 1) parts.push(cyl(0.14, 0.03, s * (W / 2 - 0.2), 0.91, z, C.logEnd), cyl(0.175, 0.08, s * (W / 2 - 0.2), 0.68, z, C.rope)); // 말뚝 머리 · 감은 밧줄
      }
    }
    if (age === 1) {
      const y0 = 0.45; // 발판 윗면
      if (lv >= 2) for (let i = 0; i < 2; i++) parts.push(paint(new THREE.TorusGeometry(0.2 - i * 0.04, 0.045, 6, 14).rotateX(Math.PI / 2).translate(-W / 2 + 0.75, y0 + 0.04 + i * 0.07, end + 1.1), C.rope)); // 감아 둔 밧줄
      if (lv >= 3) { crate(parts, W / 2 - 0.75, y0, D / 2 - 1.3, 0.6, 0.45, 0.55); barrel(parts, W / 2 - 0.75, y0, D / 2 - 2.1, 0.26, 0.6); }
      if (lv >= 4) for (const s of [-1, 1]) lantern(parts, s * (W / 2 - 0.2), end + 0.4, 1.2); // 끝에 등불
      if (lv >= 5) { // 생선 말리는 대 (기둥 둘 + 가로대 + 매단 생선 셋) · 통나무 의자
        const fx0 = -W / 2 + 0.7;
        for (const z of [D / 2 - 1.0, D / 2 - 2.6]) parts.push(cyl(0.06, 1.4, fx0, y0 + 0.7, z, C.logDark));
        parts.push(cyl(0.045, 1.8, fx0, y0 + 1.38, D / 2 - 1.8, C.log, { rx: Math.PI / 2 }));
        for (let i = 0; i < 3; i++) {
          const z = D / 2 - 1.35 - i * 0.45;
          parts.push(cyl(0.01, 0.18, fx0, y0 + 1.27, z, C.rope));
          parts.push(paint(new THREE.IcosahedronGeometry(0.1, 1).scale(0.45, 1.7, 1).translate(fx0, y0 + 1.0, z), [0x8fb3c9, 0xb9a07a, 0x9fc0a8][i]));
          parts.push(paint(new THREE.ConeGeometry(0.08, 0.13, 4).rotateX(Math.PI).scale(0.4, 1, 1).translate(fx0, y0 + 0.78, z), [0x7fa3b9, 0xa9906a, 0x8fb098][i]));
        }
        logBench(parts, W / 2 - 0.8, D / 2 - 3.4, 1.2, 'z');
      }
    }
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
    if (age === 1) { // 나무 망루 봉화대: 레벨마다 높아진다 · Lv2 엑스 자 버팀목 · Lv3 돌 봉화 · Lv4 아래 등불·발판 난간 · Lv5 장작더미·물통
      const top = [2.4, 3, 3.6, 4.1, 4.5][lv - 1];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.5, 0.3, 0.5, sx * 1.4, 0.15, sz * 1.4, C.stone), cyl(0.16, top, sx * 1.4, top / 2, sz * 1.4, C.log));
      for (const y of [1.5, 3].filter((h) => h < top)) for (const s of [-1, 1]) { parts.push(cyl(0.08, 2.8, 0, y, s * 1.4, C.logDark, { rz: Math.PI / 2 })); parts.push(cyl(0.08, 2.8, s * 1.4, y, 0, C.logDark, { rx: Math.PI / 2 })); }
      if (lv >= 2) { // 엑스 자 버팀목 (뒤·양옆, 앞은 사다리 자리)
        const h = 1.2, a = Math.atan2(h, 2.8), l = Math.hypot(h, 2.8);
        for (const d of [-1, 1]) {
          parts.push(paint(new THREE.BoxGeometry(l, 0.08, 0.08).rotateZ(d * a).translate(0, 0.3 + h / 2, -1.4), C.logDark));
          for (const s of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(l, 0.08, 0.08).rotateZ(d * a).rotateY(Math.PI / 2).translate(s * 1.4, 0.3 + h / 2, 0), C.logDark));
        }
      }
      parts.push(box(3.5, 0.14, 3.5, 0, top - 0.12, 0, C.logDark)); // 발판 밑 테
      for (let i = 0; i < 7; i++) parts.push(box(3.4 / 7 - 0.02, 0.12, 3.4, -1.7 + (i + 0.5) * (3.4 / 7), top, 0, i % 2 ? C.plank : 0xe0b47c)); // 발판 판자
      for (const s of [-1, 1]) parts.push(cyl(0.05, top + 0.5, s * 0.32, (top + 0.5) / 2, 1.6, C.log)); // 사다리 기둥
      for (let y = 0.4; y < top; y += 0.45) parts.push(box(0.64, 0.06, 0.1, 0, y, 1.6, C.logDark)); // 사다리 가로대
      if (lv >= 3) { // 돌 봉화: 돌을 둘러 쌓은 화로 + 장작 + 불
        parts.push(cyl(0.62, 0.5, 0, top + 0.31, 0, C.stone, { r2: 0.75, seg: 10 }), cyl(0.78, 0.1, 0, top + 0.58, 0, C.stoneDark, { seg: 10 }));
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; parts.push(box(0.26, 0.18, 0.12, Math.cos(a) * 0.68, top + 0.25 + (i % 2) * 0.2, Math.sin(a) * 0.68, STONE_TONES[i % STONE_TONES.length], -a + Math.PI / 2)); }
        for (let i = 0; i < 3; i++) parts.push(cyl(0.06, 0.8, 0, top + 0.62, 0, C.logDark, { rz: Math.PI / 2, ry: (i * Math.PI) / 3 }));
        fx('fire', 0, top + 0.6, 0, 1.0);
      }
      if (lv >= 4) {
        for (const s of [-1, 1]) lantern(parts, s * 2.0, 1.9, 1.2);
        // 발판 난간 (앞 가운데 사다리 자리는 비움)
        for (const [x, z] of [[-1.6, -1.6], [0, -1.6], [1.6, -1.6], [-1.6, 0], [1.6, 0], [-1.6, 1.6], [1.6, 1.6], [-0.55, 1.6], [0.55, 1.6]]) parts.push(cyl(0.05, 0.75, x, top + 0.43, z, C.logDark));
        parts.push(cyl(0.045, 3.2, 0, top + 0.8, -1.6, C.log, { rz: Math.PI / 2 }));
        for (const s of [-1, 1]) parts.push(cyl(0.045, 3.2, s * 1.6, top + 0.8, 0, C.log, { rx: Math.PI / 2 }), cyl(0.045, 1.05, s * 1.075, top + 0.8, 1.6, C.log, { rz: Math.PI / 2 }));
      }
      if (lv >= 5) { // 발판 위 장작더미 · 물통
        for (let r = 0; r < 2; r++) for (let i = 0; i < 3 - r; i++) parts.push(cyl(0.1, 0.7, -1.15 + (i + r * 0.5) * 0.22, top + 0.16 + r * 0.18, -1.1, i % 2 ? C.log : 0x8a5d3c, { rx: Math.PI / 2 }));
        barrel(parts, 1.1, top + 0.06, -1.1, 0.22, 0.5, C.water);
      }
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
  // 일반 건물: 건물마다 지붕 모양·벽 재료·색이 다르다 (나무 시대는 레벨마다 자라고 꾸밈이 붙는다, 돌 시대는 판자·돌·기와로)
  // 나무 시대는 나무와 돌이 주 재료: 엇갈려 짠 통나무 벽 · 돌 기초 · 판자 문과 문틀 · 짚·너와·돌판 지붕의 줄 · 덧문 달린 나무 창
  //   상점: 밝은 자작나무 통나무 + 앞으로 기운 너와 외지붕 · 가운데 문 · 양옆 진열 창(과일·꽃 화분) · 문 위 간판 · Lv2 꽃 양동이·판자 과일 상자 · Lv3 나무 통·동전 간판
  //   작업장: 아래는 돌벽, 위는 짙은 통나무 + 잿빛 돌판 지붕 + 돌을 쌓은 큰 굴뚝(Lv2 부터 연기) · Lv2 돌 화덕·장작더미 · Lv3 그루터기 위 모루·풀무·물통
  //   마을회관: 높은 벽 + 짚을 세 겹 얹은 모임지붕 + 넓은 문 · Lv2 문 위 작은 지붕 · Lv3 종 달린 작은 탑
  //   꽃집: 복숭아빛 통나무 오두막 + 이끼 지붕(Lv2 부터 꽃이 핌) + 옆에 덩굴 시렁 꽃밭(돌 시대는 유리 온실) · 흙 화분
  //   가구 공방(가구 용품점): 앞이 오각형인 너와 헛간 지붕 + 둥근 창 + 두 짝 유리문·줄무늬 차양 · 의자·서랍장·탁자 간판 · 가게 앞 의자 · Lv2 둥근 탁자·의자 · Lv3 서랍장·화분
  //   박물관: 세 단 대리석 계단 + 홈 파인 이오니아 기둥 줄(나무 시대 레벨마다 늘어남) + 트리글리프 들보 + 세모 박공 금빛 월계관 부조 · 기증 단계마다 커지고 걸개·둥근 지붕·깃발·금빛
  const front = bd / 2;
  const stone = age >= 2;
  const f2 = stone || lv >= 2;
  const f3 = stone || lv >= 3;
  let wins = bw > 3.2 ? [-bw / 3.2, bw / 3.2] : []; // 앞벽 창문 자리 (나무 시대 Lv3 부터)
  let shut = true; // 창 덧문
  let lamps = [-0.85, 0.85], lampZ = front + 0.45; // 문 옆 등불 (나무 시대 Lv4 부터)
  let doorX = 0;
  const wood = !stone;
  if (id === 'shop') {
    const rise = Math.min(1.5, bd * 0.32);
    if (stone) plankWalls(parts, bw, bd, H, { wall: 0xe6c48e, line: 0xc9a46c });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: 0xbf9f76, b: 0xd9c19b }); }
    if (stone) shedRoof(parts, bw, bd, H, rise, [C.tile], C.plank, 0.45, { lines: C.tileDark });
    else shedRoof(parts, bw, bd, H, rise, [0x9a6a45], 0xbf9f76, 0.45, { lines: 0x7d5434, alt: 0x8a5d3c });
    // 앞: 가운데 문 (안으로 들어간다, shared/house.js SHOP_ROOM) · 양옆 큰 진열 창 (왼쪽 과일 · 오른쪽 꽃 화분) · 문 위 상점 간판 (동전 · 사과 · 꽃)
    const z = front + (stone ? 0.03 : 0.17), ww = Math.min(1.2, bw / 2 - 0.95);
    for (const s of [-1, 1]) {
      const wx = s * (0.75 + ww / 2);
      parts.push(box(ww + 0.18, 1.08, 0.08, wx, 1.22, z, stone ? 0xfdf6e8 : C.logDark), box(ww, 0.92, 0.04, wx, 1.24, z + 0.03, 0xd3e9f0)); // 창틀 · 유리
      parts.push(box(0.04, 0.92, 0.05, wx, 1.24, z + 0.05, stone ? 0xfdf6e8 : C.logDark), box(ww, 0.04, 0.05, wx, 1.45, z + 0.05, stone ? 0xfdf6e8 : C.logDark)); // 창살
      parts.push(box(ww + 0.3, 0.07, 0.34, wx, 0.72, z + 0.16, C.plank), box(ww + 0.3, 0.05, 0.05, wx, 0.66, z + 0.31, C.plankDark)); // 진열 턱
      if (s < 0) { // 과일 (아래 줄 넷 + 위 둘)
        for (let k = 0; k < 4; k++) fruit(parts, wx - ww / 2 + 0.17 + k * ((ww - 0.34) / 3), 0.76, z + 0.18, k % 2 ? 'orange' : 'apple', k);
        fruit(parts, wx - 0.12, 0.9, z + 0.14, 'apple', 1); fruit(parts, wx + 0.12, 0.9, z + 0.14, 'grape');
      } else for (let k = 0; k < 3; k++) { // 작은 꽃 화분 셋
        const fx = wx - ww / 2 + 0.2 + k * ((ww - 0.4) / 2);
        parts.push(cyl(0.08, 0.14, fx, 0.83, z + 0.17, 0xc8714a, { r2: 0.1, seg: 10 }));
        flower(parts, fx, 0.92, z + 0.17, FLOWERS[(k + 1) % FLOWERS.length], 0.14);
      }
      if (f2) { // 진열 창 앞 꽃 양동이 (팔려고 꽂아 둔 꽃)
        parts.push(cyl(0.16, 0.32, wx, 0.16, front + 0.55, 0x9aa3ad, { r2: 0.19, seg: 12 }), cyl(0.18, 0.03, wx, 0.31, front + 0.55, 0x7d858e, { seg: 12 }));
        for (let k = 0; k < 4; k++) flower(parts, wx + Math.cos(k * 1.7) * 0.08, 0.42 + (k % 2) * 0.08, front + 0.55 + Math.sin(k * 1.7) * 0.08, FLOWERS[(k + (s > 0 ? 2 : 0)) % FLOWERS.length], 0.13);
      }
    }
    { // 문 위 상점 간판: 테 두른 판 + 금빛 동전 · 빨간 사과 · 분홍 꽃 (누가 봐도 물건을 사고파는 곳)
      const sy = Math.min(H - 0.22, 2.12), sz = z + 0.05;
      parts.push(box(1.7, 0.44, 0.08, 0, sy, sz, stone ? 0xfffaf0 : C.plank), box(1.82, 0.06, 0.1, 0, sy + 0.23, sz, C.logDark), box(1.82, 0.06, 0.1, 0, sy - 0.23, sz, C.logDark));
      parts.push(cyl(0.16, 0.04, -0.5, sy, sz + 0.06, 0xf2c94c, { rx: Math.PI / 2, seg: 14 }), cyl(0.09, 0.05, -0.5, sy, sz + 0.07, 0xd9a92e, { rx: Math.PI / 2, seg: 10 }));
      fruit(parts, 0, sy - 0.12, sz + 0.08, 'apple');
      flower(parts, 0.5, sy - 0.05, sz + 0.07, FLOWERS[0], 0.2);
    }
    wins = [];
    if (f2) { // 판자 과일 상자 (건물 왼쪽 옆)
      const x = -bw / 2 - 0.55;
      crate(parts, x, 0, front - 0.45, 0.7, 0.45, 0.6, wood); crate(parts, x, 0, front - 1.15, 0.7, 0.45, 0.6, wood); crate(parts, x, 0.45, front - 0.8, 0.66, 0.4, 0.56, wood);
      for (let k = 0; k < 3; k++) fruit(parts, x - 0.2 + k * 0.2, 0.52, front - 0.27, 'apple', k); // 앞 상자: 사과
      fruit(parts, x - 0.12, 0.9, front - 0.85, 'banana'); fruit(parts, x + 0.14, 0.9, front - 0.75, 'pear'); fruit(parts, x + 0.14, 0.9, front - 0.95, 'pear', 1); // 위 상자: 바나나·배
    }
    if (f3) { // 나무 통 (오른쪽 옆) · 매단 동전 간판 (오른쪽 앞 모서리)
      barrel(parts, bw / 2 + 0.5, 0, front - 0.6, 0.3, 0.75);
      parts.push(cyl(0.05, 1.3, bw / 2 + 0.55, H - 0.15, front + 0.1, C.logDark, { rz: Math.PI / 2 }));
      for (const s of [-1, 1]) parts.push(cyl(0.015, 0.25, bw / 2 + 0.75 + s * 0.3, H - 0.27, front + 0.1, C.rope));
      parts.push(box(0.85, 0.55, 0.07, bw / 2 + 0.75, H - 0.65, front + 0.1, C.plank), box(0.95, 0.07, 0.08, bw / 2 + 0.75, H - 0.36, front + 0.1, C.logDark), box(0.95, 0.07, 0.08, bw / 2 + 0.75, H - 0.94, front + 0.1, C.logDark));
      parts.push(cyl(0.18, 0.04, bw / 2 + 0.75, H - 0.65, front + 0.16, 0xf2c94c, { rx: Math.PI / 2, seg: 12 }), cyl(0.1, 0.05, bw / 2 + 0.75, H - 0.65, front + 0.17, 0xd9a92e, { rx: Math.PI / 2, seg: 10 }));
    }
  } else if (id === 'clothes') { // 옷가게: 크림색 벽 + 분홍 박공지붕 · 앞을 가로지르는 줄무늬 차양 · 문 양옆 큰 쇼윈도(옷 입은 마네킹) · 티셔츠 간판 · 문 옆 옷걸이대
    //   Lv2 쇼윈도 밑 꽃상자 · 간판에 옷걸이 · Lv3 반대편 옷걸이대 하나 더 · 문 앞 매트
    const rise = Math.min(1.6, bw * 0.36);
    const PINK = 0xf28aa0, PINK2 = 0xd9637d, CREAM = 0xfdf3e3, WHITE = 0xfffaf2;
    if (stone) plankWalls(parts, bw, bd, H, { wall: 0xfdf0e4, line: 0xecd6c4, windows: false });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: 0xefdcc0, b: CREAM }); }
    const t = [];
    gableRoof(t, bd, bw, H, rise, stone ? 0xe58aa0 : PINK, stone ? 0xcf6f87 : PINK2, stone ? 0xfdf0e4 : CREAM, wood ? { lines: PINK2, alt: 0xf6a5b6, ridge: 0xb94e69, fillLine: 0xe9cfb0, step: 0.36 } : {});
    parts.push(...moved(t, { ry: Math.PI / 2 }));
    // 마네킹 하나 (x, z: 받침 자리 · top: 윗옷 색 · low: 아래 색 · skirt: 치마면 true · hat: 모자 색)
    const mannequin = (x, z, top, low, skirt, hat) => {
      parts.push(cyl(0.16, 0.04, x, 0.32, z, 0x8a8f98, { seg: 12 }), cyl(0.02, 0.4, x, 0.52, z, 0x8a8f98));
      if (skirt) parts.push(cyl(0.2, 0.3, x, 0.82, z, low, { r2: 0.1, seg: 12 }));
      else for (const s2 of [-1, 1]) parts.push(box(0.09, 0.32, 0.11, x + s2 * 0.055, 0.83, z, low));
      parts.push(box(0.3, 0.34, 0.16, x, 1.14, z, top)); // 몸통 (윗옷)
      for (const s2 of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.09, 0.2, 0.13).rotateZ(s2 * 0.35).translate(x + s2 * 0.19, 1.2, z), top)); // 소매
      parts.push(cyl(0.035, 0.06, x, 1.33, z, 0xf4efe6), ball(0.1, x, 1.44, z, 0xf4efe6));
      if (hat) parts.push(cyl(0.11, 0.06, x, 1.52, z, hat, { seg: 12 }), cyl(0.15, 0.015, x, 1.5, z, hat, { seg: 12 }));
    };
    // 문 양옆 큰 쇼윈도: 하얀 틀 + 밝은 유리 + 안쪽 마네킹 · 유리 아래 받침
    const ww = Math.min(1.5, bw / 2 - 0.9), wx = 0.75 + ww / 2;
    [[-wx, 0xe2574c, 0x2f3f6b, false, 0xf2d04b], [wx, 0x7ac8ff, 0xf28aa0, true, null]].forEach(([x, top, low, skirt, hat]) => {
      parts.push(box(ww + 0.16, 1.5, 0.08, x, 1.05, front + 0.04, WHITE)); // 틀
      parts.push(box(ww, 1.3, 0.04, x, 1.07, front + 0.1, 0xcfeaf3)); // 유리
      parts.push(box(ww + 0.2, 0.1, 0.22, x, 0.27, front + 0.12, PINK2)); // 아래 턱
      mannequin(x, front + 0.12, top, low, skirt, hat);
      parts.push(box(0.05, 1.3, 0.02, x - ww * 0.18, 1.07, front + 0.125, 0xffffff)); // 유리 반짝 줄
    });
    // 앞을 가로지르는 줄무늬 차양 (쇼윈도·문 위)
    const aw = bw - 0.3, n = Math.max(8, Math.round(aw / 0.36)), ay = 1.95;
    for (let k = 0; k < n; k++) {
      const x = -aw / 2 + (k + 0.5) * (aw / n);
      const col = k % 2 ? WHITE : PINK;
      parts.push(paint(new THREE.BoxGeometry(aw / n, 0.05, 0.7).rotateX(0.42).translate(x, ay, front + 0.36), col));
    }
    // 티셔츠 간판 (지붕 밑 박공벽): 둥근 판 + 티셔츠 모양
    const sy = H + 0.35, sz = front + 0.08;
    parts.push(cyl(0.42, 0.06, 0, sy, sz, WHITE, { rx: Math.PI / 2, seg: 20 }), cyl(0.46, 0.04, 0, sy, sz - 0.01, PINK2, { rx: Math.PI / 2, seg: 20 }));
    parts.push(box(0.3, 0.32, 0.03, 0, sy - 0.03, sz + 0.04, 0x7ac8ff));
    for (const s2 of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.14, 0.12, 0.03).rotateZ(s2 * 0.6).translate(s2 * 0.19, sy + 0.08, sz + 0.04), 0x7ac8ff));
    parts.push(cyl(0.05, 0.03, 0, sy + 0.13, sz + 0.05, 0xfffaf2, { rx: Math.PI / 2, seg: 10 })); // 목둘레
    // 문 옆 옷걸이대: 기둥 둘 + 봉 + 걸린 옷 (옆으로 놓여 길을 막지 않게 벽에 붙임)
    const rack = (x0, cols) => {
      const z0 = front + 0.55;
      for (const dx of [-0.42, 0.42]) parts.push(cyl(0.025, 1.4, x0 + dx, 0.7, z0, 0xb8bcc4), cyl(0.09, 0.03, x0 + dx, 0.02, z0, 0x8a8f98, { seg: 10 }));
      parts.push(paint(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 8).rotateZ(Math.PI / 2).translate(x0, 1.38, z0), 0xb8bcc4));
      cols.forEach((c, k) => {
        const x = x0 - 0.28 + k * 0.28;
        parts.push(paint(new THREE.TorusGeometry(0.03, 0.008, 4, 8, Math.PI).translate(x, 1.4, z0), 0x8a8f98));
        parts.push(box(0.24, 0.36, 0.05, x, 1.15, z0, c), box(0.08, 0.14, 0.05, x - 0.15, 1.24, z0, c), box(0.08, 0.14, 0.05, x + 0.15, 1.24, z0, c));
      });
    };
    rack(bw / 2 + 0.55, [0xf2d04b, 0x9bd66f, 0xf28aa0]);
    if (f2) { // 쇼윈도 밑 꽃상자 · 간판 위 옷걸이
      for (const x of [-wx, wx]) flowerBox(parts, x, 0.12, front + 0.32, ww);
      parts.push(paint(new THREE.TorusGeometry(0.06, 0.015, 6, 10, Math.PI * 1.5).translate(0, sy + 0.55, sz + 0.03), 0x8a8f98));
      for (const s2 of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.34, 0.025, 0.02).rotateZ(s2 * 0.45).translate(s2 * 0.15, sy + 0.42, sz + 0.03), 0x8a8f98));
    }
    if (f3) { // 반대편에도 옷걸이대 · 문 앞 분홍 매트
      rack(-bw / 2 - 0.55, [0xc7b6f2, 0x7ac8ff, 0xe2574c]);
      parts.push(box(1.0, 0.02, 0.5, 0, 0.01, front + 0.45, PINK));
    }
    wins = []; lamps = [-0.85, 0.85]; lampZ = front + 0.75;
  } else if (id === 'pharmacy') { // 약국: 연두 통나무 벽 + 짙은 초록 박공지붕 · 문 옆 약초 다발 · Lv2 물약 병 간판 · Lv3 문 양옆 약초 화분·물약 선반
    const rise = Math.min(1.6, bw * 0.36);
    if (stone) plankWalls(parts, bw, bd, H, { wall: 0xdcefd2, line: 0xb9d6a8 });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: 0x9fbf7a, b: 0xb8d494 }); }
    const t = [];
    gableRoof(t, bd, bw, H, rise, stone ? 0x4f8a5a : 0x4a7a3a, stone ? 0x3f7549 : 0x3d672f, stone ? 0xdcefd2 : 0xb8d494, wood ? { lines: 0x3d672f, alt: 0x5a8a48, ridge: 0x2f5224, fillLine: 0x8fae6a, step: 0.36 } : {});
    parts.push(...moved(t, { ry: Math.PI / 2 }));
    // 문 오른쪽 벽에 거꾸로 매단 약초 다발 셋
    [0x6fae4a, 0x9a7ad0, 0xd9b84a].forEach((c, k) => {
      const x = 1.0 + k * 0.28;
      parts.push(cyl(0.012, 0.25, x, H - 0.45, front + 0.06, C.logDark), paint(new THREE.ConeGeometry(0.09, 0.3, 7).rotateX(Math.PI).translate(x, H - 0.72, front + 0.08), c));
    });
    if (f2) { // 문 위 간판: 판자 + 둥근 물약 병 (목 · 코르크 · 빨간 물약)
      const y = H + 0.3, z = front + 0.1;
      parts.push(box(1.0, 0.5, 0.06, 0, y, z, C.plank), box(1.1, 0.06, 0.08, 0, y + 0.26, z + 0.01, C.logDark), box(1.1, 0.06, 0.08, 0, y - 0.26, z + 0.01, C.logDark));
      parts.push(ball(0.15, 0, y - 0.05, z + 0.07, 0xe8384a), cyl(0.05, 0.12, 0, y + 0.14, z + 0.07, 0xcfeaf3), cyl(0.055, 0.06, 0, y + 0.22, z + 0.07, 0xa8784a));
    }
    if (f3) for (const sx of [-1, 1]) { // 문 양옆: 약초 화분 + 작은 물약 병 둘
      const x = sx * 1.55;
      parts.push(cyl(0.15, 0.3, x, 0.15, front + 0.45, 0xc97a4f, { r2: 0.2, seg: 10 }), ball(0.2, x, 0.42, front + 0.45, 0x5f9a3e));
      [0x6ba8ff, 0xb66bff].forEach((c, k) => parts.push(ball(0.07, x + sx * 0.32, 0.08, front + 0.3 + k * 0.2, c)));
    }
    wins = []; lamps = [-0.85];
  } else if (id === 'cafe') { // 카페: 민트·크림 통나무 벽 + 코코아빛 박공지붕 · 앞을 가로지르는 민트·흰 줄무늬 차양 · 문 양옆 큰 유리창 (안에 케이크) · 김 나는 커피잔 간판
    //   Lv2 문 옆 칠판 메뉴판 · Lv3 창 아래 꽃상자 · 앞(길 쪽) 테라스는 터의 데크 몫이라 cafeTerrace 가 따로 그린다
    const rise = Math.min(1.5, bw * 0.34);
    const MINT_W = 0xbfe6d6, MINT_D = 0x8fcdb6, CREAM = 0xfff4e2, COCOA = 0x8a5a44, COCOA_D = 0x6e4535;
    if (stone) plankWalls(parts, bw, bd, H, { wall: 0xe4f4ec, line: 0xc4e2d4, windows: false });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: MINT_D, b: MINT_W }); }
    const t = [];
    gableRoof(t, bd, bw, H, rise, stone ? 0x9a6a55 : COCOA, stone ? 0x83574a : COCOA_D, stone ? 0xe4f4ec : MINT_W, wood ? { lines: COCOA_D, alt: 0xa06a52, ridge: 0x553428, fillLine: 0xa6d8c4, step: 0.36 } : {});
    parts.push(...moved(t, { ry: Math.PI / 2 }));
    const z = front + (stone ? 0.03 : 0.17), ww = Math.min(1.1, bw / 2 - 0.9);
    for (const sx of [-1, 1]) { // 문 양옆 큰 유리창 + 창 안 케이크 접시
      const wx = sx * (0.72 + ww / 2);
      parts.push(box(ww + 0.16, 1.0, 0.08, wx, 1.2, z, CREAM), box(ww, 0.86, 0.04, wx, 1.22, z + 0.03, 0xd3e9f0));
      parts.push(box(0.04, 0.86, 0.05, wx, 1.22, z + 0.05, CREAM), box(ww + 0.26, 0.06, 0.3, wx, 0.72, z + 0.14, C.plank));
      parts.push(cyl(0.12, 0.03, wx - 0.15, 0.95, z - 0.04, 0xffffff, { seg: 12 }), cyl(0.09, 0.12, wx - 0.15, 1.02, z - 0.04, sx < 0 ? 0xf6c1cf : 0xf8e3a6, { seg: 12 }), ball(0.03, wx - 0.15, 1.11, z - 0.04, 0xe8384a));
      parts.push(cyl(0.05, 0.1, wx + 0.18, 0.98, z - 0.04, 0xffffff, { seg: 10 }));
    }
    { // 앞을 가로지르는 줄무늬 차양 (민트·흰 줄 · 앞 끝 물결 장식)
      const aw = bw + 0.3, ay = Math.min(H - 0.15, 2.05), n = 8;
      for (let k = 0; k < n; k++) {
        const x = -aw / 2 + (k + 0.5) * (aw / n);
        parts.push(paint(new THREE.BoxGeometry(aw / n, 0.04, 0.8).rotateX(0.38).translate(x, ay, z + 0.38), k % 2 ? 0xffffff : 0x6cc4a4));
        parts.push(paint(new THREE.CylinderGeometry(aw / n / 2, aw / n / 2, 0.03, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(x, ay - 0.15, z + 0.76), k % 2 ? 0xffffff : 0x6cc4a4));
      }
    }
    { // 문 위 간판: 둥근 판 + 김 나는 커피잔 (잔 · 손잡이 · 받침 · 김)
      const sy = H + 0.28, sz = front + 0.12;
      parts.push(cyl(0.36, 0.06, 0, sy, sz, CREAM, { rx: Math.PI / 2, seg: 18 }), cyl(0.4, 0.04, 0, sy, sz - 0.02, COCOA_D, { rx: Math.PI / 2, seg: 18 }));
      parts.push(cyl(0.13, 0.18, 0, sy - 0.05, sz + 0.07, 0xffffff, { r2: 0.15, seg: 12 }), cyl(0.12, 0.02, 0, sy + 0.045, sz + 0.07, 0x8a5a3c, { seg: 12 }));
      parts.push(paint(new THREE.TorusGeometry(0.05, 0.018, 6, 10).translate(0.16, sy - 0.04, sz + 0.07), 0xffffff), cyl(0.2, 0.02, 0, sy - 0.15, sz + 0.07, 0xffffff, { seg: 14 }));
    }
    fx('smoke', 0, H + 0.62, front + 0.25, 0.25); // 간판 잔 위로 피어오르는 김
    if (f2) { // 문 옆 칠판 메뉴판 (A 모양 받침)
      const x = bw / 2 - 0.35, mz = front + 0.55;
      for (const k of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.5, 0.7, 0.04).rotateX(k * 0.22).translate(x, 0.36, mz + k * 0.08), C.logDark), paint(new THREE.BoxGeometry(0.4, 0.55, 0.02).rotateX(k * 0.22).translate(x, 0.38, mz + k * 0.1), 0x2f3b36));
      parts.push(box(0.28, 0.025, 0.01, x, 0.52, mz + 0.115, 0xffffff), box(0.2, 0.02, 0.01, x - 0.03, 0.44, mz + 0.115, 0xf6c1cf), box(0.24, 0.02, 0.01, x, 0.36, mz + 0.113, 0xf7e27a));
    }
    wins = []; lamps = [-0.85];
  } else if (id === 'gacha') { // 가차샵: 분홍·노랑 통나무 벽 + 라벤더 박공지붕 · 문 양옆 큰 진열 창 (안에 쌓인 인형) · 문 위 둥근 집게 간판
    //   Lv2 문 옆 캡슐 뽑기 기계 · Lv3 창 아래 꽃상자 · Lv4 처마 밑 알록달록 깃발 줄
    const rise = Math.min(1.5, bw * 0.34);
    const PINK_W = 0xf6c1cf, PINK_D = 0xe99ab0, LAV = 0xa98fd8, LAV_D = 0x8a70bd, BUTTER = 0xfff1b8;
    if (stone) plankWalls(parts, bw, bd, H, { wall: 0xfde6ee, line: 0xf0c4d4, windows: false });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: PINK_D, b: PINK_W }); }
    const t = [];
    gableRoof(t, bd, bw, H, rise, LAV, LAV_D, stone ? 0xfde6ee : BUTTER, wood ? { lines: LAV_D, alt: 0xb9a2e2, ridge: 0x6e58a0, fillLine: 0xf2d98a, step: 0.36 } : {});
    parts.push(...moved(t, { ry: Math.PI / 2 }));
    const z = front + (stone ? 0.03 : 0.17), ww = Math.min(1.1, bw / 2 - 0.9);
    const DOLL_C = [0xfbf3f4, 0xffe066, 0x8fd16a, 0xf7b267, 0xf8b4c4, 0x7ab8f0];
    for (const sx of [-1, 1]) { // 문 양옆 큰 진열 창: 노랑 테 · 유리 · 안에 쌓인 인형 (머리 공 · 귀) · 창턱
      const wx = sx * (0.72 + ww / 2);
      parts.push(box(ww + 0.16, 1.0, 0.08, wx, 1.2, z, 0xffd86b), box(ww, 0.86, 0.04, wx, 1.22, z + 0.03, 0xe4f2f8));
      parts.push(box(ww + 0.26, 0.06, 0.3, wx, 0.72, z + 0.14, C.plank));
      for (let k = 0; k < 4; k++) { // 창 안 인형 더미 (아래 셋 · 위 하나)
        const dx = k < 3 ? (k - 1) * ww * 0.3 : 0, dy = k < 3 ? 0.95 : 1.17, c = DOLL_C[(k + (sx > 0 ? 3 : 0)) % DOLL_C.length];
        parts.push(ball(0.11, wx + dx, dy, z - 0.06, c), ball(0.035, wx + dx - 0.07, dy + 0.1, z - 0.06, c), ball(0.035, wx + dx + 0.07, dy + 0.1, z - 0.06, c));
      }
    }
    { // 문 위 둥근 간판: 노란 판 · 분홍 테 · 집게 (줄 · 몸통 · 세 갈래 발) · 집게 아래 분홍 인형 공
      const sy = H + 0.3, sz = front + 0.12;
      parts.push(cyl(0.42, 0.06, 0, sy, sz, BUTTER, { rx: Math.PI / 2, seg: 20 }), cyl(0.46, 0.04, 0, sy, sz - 0.02, PINK_D, { rx: Math.PI / 2, seg: 20 }));
      parts.push(box(0.025, 0.18, 0.02, 0, sy + 0.24, sz + 0.06, 0x9aa3ad), box(0.16, 0.08, 0.04, 0, sy + 0.13, sz + 0.07, 0xc0c8d0));
      for (const k of [-1, 0, 1]) parts.push(paint(new THREE.BoxGeometry(0.03, 0.17, 0.02).rotateZ(k * 0.45).translate(k * 0.05, sy + 0.02, sz + 0.07), 0x9aa3ad));
      parts.push(ball(0.09, 0, sy - 0.14, sz + 0.06, 0xf28aa0), ball(0.03, -0.06, sy - 0.07, sz + 0.06, 0xf28aa0), ball(0.03, 0.06, sy - 0.07, sz + 0.06, 0xf28aa0));
    }
    if (f2) { // 문 옆 캡슐 뽑기 기계: 빨간 받침 · 투명 공 안 알록달록 캡슐 · 은빛 손잡이
      const x = bw / 2 - 0.35, mz = front + 0.5;
      parts.push(box(0.42, 0.55, 0.38, x, 0.28, mz, 0xe8584a), box(0.3, 0.06, 0.02, x, 0.42, mz + 0.2, 0x3a3a3a), cyl(0.06, 0.04, x, 0.3, mz + 0.2, 0xc0c8d0, { rx: Math.PI / 2, seg: 10 }));
      parts.push(ball(0.24, x, 0.78, mz, 0xe4f2f8));
      [[0xf28aa0, -0.08, 0.7], [0xffd86b, 0.08, 0.72], [0x7ab8f0, 0, 0.84], [0x8fd16a, -0.1, 0.86], [0xb9a2e2, 0.1, 0.88]].forEach(([c, dx, y]) => parts.push(ball(0.06, x + dx, y, mz + 0.1, c)));
      parts.push(cyl(0.1, 0.05, x, 1.03, mz, 0xe8584a, { seg: 12 }));
    }
    if (f3) for (const sx of [-1, 1]) flowerBox(parts, sx * (0.72 + ww / 2), 0.52, z + 0.22, ww + 0.1); // 창 아래 꽃상자
    if (lv >= 4 || stone) { // 처마 밑 깃발 줄: 분홍·노랑·민트·하늘 세모 깃발
      const n = 9, y = H - 0.05;
      for (let k = 0; k < n; k++) {
        const x = -bw / 2 + 0.2 + (k + 0.5) * ((bw - 0.4) / n), sag = Math.sin(((k + 0.5) / n) * Math.PI) * 0.14;
        parts.push(paint(new THREE.ConeGeometry(0.08, 0.18, 3).rotateX(Math.PI).translate(x, y - sag - 0.09, front + 0.22), [0xf28aa0, 0xffd86b, 0x7fd8b4, 0x7ab8f0][k % 4]));
      }
      parts.push(box(bw - 0.4, 0.012, 0.012, 0, y - 0.07, front + 0.22, 0xffffff));
    }
    wins = []; lamps = [-0.85];
  } else if (id === 'salon') { // 미용실: 분홍 통나무 벽 + 박공지붕 · 문 옆 빙글 기둥 (빨강·흰색·파랑 줄) · Lv2 가위 간판 · Lv3 창 · Lv4 등불·꽃상자
    const rise = Math.min(1.6, bw * 0.36);
    if (stone) plankWalls(parts, bw, bd, H, { wall: 0xf4d0d8, line: 0xe2aebb });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: 0xd99aa5, b: 0xeab3bc }); }
    const t = [];
    gableRoof(t, bd, bw, H, rise, stone ? 0x7c9ccf : 0x9a6a8a, stone ? 0x6886bb : 0x83577a, stone ? 0xf4d0d8 : 0xeab3bc, wood ? { lines: 0x83577a, alt: 0xab7b9b, ridge: 0x6a4462, fillLine: 0xd18f9c, step: 0.36 } : {});
    parts.push(...moved(t, { ry: Math.PI / 2 }));
    // 문 옆 빙글 기둥: 받침 + 줄무늬 통 + 둥근 머리
    const px = 1.05, pz = front + 0.25;
    parts.push(cyl(0.13, 0.12, px, 0.06, pz, 0x9aa3ad, { seg: 12 }), ball(0.12, px, 1.66, pz, 0xf2f2f2));
    for (let k = 0; k < 9; k++) parts.push(cyl(0.085, 0.16, px, 0.2 + k * 0.16, pz, [0xe0434f, 0xffffff, 0x3f7fd9][k % 3], { seg: 12 }));
    if (f2) { // 문 위 가위 간판: 판자 + 가위 (손잡이 고리 둘 + 엇갈린 날)
      const y = H + 0.25, z = front + 0.1;
      parts.push(box(1.1, 0.42, 0.06, 0, y, z, C.plank), box(1.2, 0.06, 0.08, 0, y + 0.22, z + 0.01, C.logDark), box(1.2, 0.06, 0.08, 0, y - 0.22, z + 0.01, C.logDark));
      for (const s of [-1, 1]) {
        parts.push(paint(new THREE.TorusGeometry(0.07, 0.02, 6, 12).translate(-0.28, y + s * 0.07, z + 0.05), 0xd9505f));
        parts.push(paint(new THREE.BoxGeometry(0.42, 0.035, 0.02).rotateZ(-s * 0.18).translate(0.0, y - s * 0.0, z + 0.05), 0xb8bcc4));
      }
    }
    if (f3) for (const s of [-1, 1]) { // 문 양옆 꽃 화분
      const x = s * 1.6;
      if (Math.abs(x - px) < 0.4) continue;
      parts.push(cyl(0.15, 0.3, x, 0.15, front + 0.45, 0xc97a4f, { r2: 0.2, seg: 10 }));
      flower(parts, x, 0.32, front + 0.45, FLOWERS[s > 0 ? 1 : 3], 0.22, 0.25);
    }
    lamps = [-0.85]; // 오른쪽은 빙글 기둥 자리
  } else if (id === 'smithy') {
    const rise = Math.min(1.6, bd * 0.36);
    if (stone) stoneWalls(parts, bw, bd, H, { color: 0x9c958a, dark: 0x7a746a });
    else {
      stoneWalls(parts, bw + 0.3, bd + 0.3, 1.0, { dh: 2, panel: false });
      logWalls(parts, bw, bd, H, { a: 0x5e3f28, b: 0x74503a, y0: 1.0 });
      parts.push(box(1.4, 0.1, 0.55, 0, 0.05, front + 0.45, 0xa39d92), box(1.0, 0.1, 0.35, 0.05, 0.12, front + 0.35, C.stone)); // 디딤돌
    }
    gableRoof(parts, bw, bd, H, rise, 0x6f6a75, 0x5a5560, stone ? 0x9c958a : 0x5e3f28, wood ? { lines: 0x5d5864, alt: 0x7d7884, ridge: 0x4e4a55, fillLine: 0x4a3020, step: 0.32 } : {});
    // 돌을 쌓은 큰 굴뚝 (늘) · 연기 (Lv2 부터)
    const cx = bw / 2 - 0.8, cz = -bd / 4, ch = H + rise + 0.9;
    stoneStack(parts, cx, cz, 0.85, ch);
    parts.push(box(1.05, 0.2, 1.05, cx, ch + 0.05, cz, C.stoneDark), box(0.5, 0.05, 0.5, cx, ch + 0.16, cz, 0x2e2a28));
    if (f2) fx('smoke', cx, ch + 0.25, cz, 1); // 굴뚝 연기
    if (f2) { // 돌 화덕 (왼쪽 · 오른쪽 앞에는 작업대): 돌을 쌓은 몸통 + 아궁이에 벌건 숯 (위 불꽃은 없앰)
      const x = -bw / 2 + 0.4, z = front + 0.8;
      stoneStack(parts, x, z, 1.0, 0.85);
      parts.push(box(1.12, 0.12, 1.12, x, 0.91, z, C.stoneDark));
      parts.push(box(0.55, 0.42, 0.05, x, 0.33, z + 0.52, 0x3a2a22), box(0.7, 0.1, 0.1, x, 0.6, z + 0.53, C.stoneDark)); // 아궁이 구멍 + 이맛돌
      for (const [dx, c] of [[-0.15, 0xff5a1e], [0, 0xffa020], [0.15, 0xff7a2a]]) parts.push(box(0.14, 0.1, 0.06, x + dx, 0.2, z + 0.53, c)); // 숯
      // 장작더미 (왼쪽 옆벽에 기대어)
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) {
        const zz = -bd / 2 + 0.5 + (k + r * 0.5) * 0.28;
        parts.push(cyl(0.12, 0.7, -bw / 2 - 0.5, 0.13 + r * 0.22, zz, k % 2 ? C.log : 0x8a5d3c, { rz: Math.PI / 2 }));
        parts.push(cyl(0.1, 0.03, -bw / 2 - 0.86, 0.13 + r * 0.22, zz, C.logEnd, { rz: Math.PI / 2 }));
      }
    }
    if (f3) { // 그루터기 위 모루 · 가죽 풀무 · 담금 물통
      const x = -bw / 2 + 1.6, z = front + 0.9;
      parts.push(cyl(0.25, 0.42, x, 0.21, z, C.log, { seg: 10 }), cyl(0.21, 0.03, x, 0.43, z, C.logEnd, { seg: 10 }));
      parts.push(box(0.24, 0.12, 0.2, x, 0.5, z, 0x3e3e46), box(0.7, 0.16, 0.3, x, 0.63, z, 0x4b4b55));
      parts.push(paint(new THREE.ConeGeometry(0.12, 0.32, 6).rotateZ(Math.PI / 2).translate(x + 0.5, 0.63, z), 0x4b4b55));
      parts.push(box(0.06, 0.04, 0.5, x - 0.1, 0.73, z + 0.05, C.logDark), box(0.14, 0.1, 0.1, x - 0.1, 0.76, z - 0.2, 0x3e3e46)); // 망치
      const bx = -bw / 2 + 0.4, bz = front + 1.5;
      parts.push(paint(new THREE.CylinderGeometry(0.06, 0.24, 0.55, 6).rotateX(Math.PI / 2).scale(1, 0.4, 1).translate(bx + 0.62, 0.42, bz - 0.55), 0x7a4a2a)); // 풀무 (가죽)
      parts.push(cyl(0.025, 0.4, bx + 0.62, 0.42, bz - 0.15, C.logDark, { rx: Math.PI / 2 }));
      barrel(parts, -bw / 2 - 0.5, 0, front - 0.25, 0.28, 0.65, C.water);
    }
  } else if (id === 'forge') { // 제련소: 아래 돌벽 + 위 통나무 · 붉은 돌판 박공지붕 · 옆에 돌을 쌓은 용광로(벌건 아궁이 · 연기) · Lv2 문 위 모루 간판 · Lv3 광석 수레·담금 물통
    const rise = Math.min(1.5, bd * 0.34);
    if (stone) stoneWalls(parts, bw, bd, H, { color: 0x8f8a86, dark: 0x6f6a66 });
    else {
      stoneWalls(parts, bw + 0.3, bd + 0.3, 1.1, { dh: 2, panel: false });
      logWalls(parts, bw, bd, H, { a: 0x6a4630, b: 0x80573c, y0: 1.1 });
    }
    gableRoof(parts, bw, bd, H, rise, 0x8a4a3e, 0x733c32, stone ? 0x8f8a86 : 0x6a4630, wood ? { lines: 0x6a362d, alt: 0x9a5a4c, ridge: 0x5a2e26, fillLine: 0x4a3020, step: 0.32 } : {});
    // 용광로 (앞 오른쪽 구석, 집 안쪽에 묻혀 앞벽으로 아궁이가 보인다): 아래가 넓은 돌 더미 + 지붕을 뚫는 굴뚝 · 벌건 아궁이 · 연기
    const fw = Math.min(1.3, bw / 2 - 0.6), fx0 = bw / 2 - fw / 2 - 0.05, fz = front - fw / 2 + 0.08, fh = H + rise + 0.7;
    stoneStack(parts, fx0, fz, fw, 1.3);
    stoneStack(parts, fx0, fz - 0.2, 0.7, fh);
    parts.push(box(0.9, 0.18, 0.9, fx0, fh + 0.05, fz - 0.2, C.stoneDark), box(0.42, 0.05, 0.42, fx0, fh + 0.15, fz - 0.2, 0x2e2a28));
    const mz = fz + fw / 2 + 0.01;
    parts.push(box(fw * 0.5, 0.5, 0.05, fx0, 0.42, mz, 0x3a2a22), box(fw * 0.65, 0.1, 0.1, fx0, 0.72, mz + 0.01, C.stoneDark)); // 아궁이 + 이맛돌
    for (const [dx, c] of [[-0.15, 0xff5a1e], [0, 0xffc040], [0.15, 0xff7a2a]]) parts.push(box(0.13, 0.12, 0.06, fx0 + dx * fw, 0.24, mz + 0.01, c)); // 녹는 쇳물빛
    fx('smoke', fx0, fh + 0.25, fz, 1);
    if (f2) { // 문 위 간판: 판자 + 모루 + 망치
      const y = H + 0.28, z = front + 0.1;
      parts.push(box(1.1, 0.46, 0.06, 0, y, z, C.plank), box(1.2, 0.06, 0.08, 0, y + 0.24, z + 0.01, C.logDark), box(1.2, 0.06, 0.08, 0, y - 0.24, z + 0.01, C.logDark));
      parts.push(box(0.42, 0.1, 0.04, -0.1, y + 0.02, z + 0.06, 0x4b4b55), box(0.16, 0.12, 0.04, -0.1, y - 0.1, z + 0.06, 0x3e3e46));
      parts.push(paint(new THREE.BoxGeometry(0.04, 0.32, 0.03).rotateZ(-0.6).translate(0.26, y, z + 0.06), C.logDark), paint(new THREE.BoxGeometry(0.16, 0.08, 0.05).rotateZ(-0.6).translate(0.35, y + 0.12, z + 0.07), 0x6a6a74));
    }
    if (f3) { // 왼쪽 앞: 광석을 담은 나무 수레 + 담금 물통
      const x = -bw / 2 + 0.6, z = front + 0.8;
      crate(parts, x, 0.32, z, 0.8, 0.4, 0.55);
      for (const s2 of [-1, 1]) parts.push(cyl(0.17, 0.06, x + s2 * 0.3, 0.17, z + 0.3, C.logDark, { rx: Math.PI / 2, seg: 10 }));
      [[-0.2, 0, 0x8a6a58], [0.05, 0.1, 0x8f8a80], [0.22, -0.05, 0x8a6a58]].forEach(([dx, dz, c], k) => parts.push(rock(x + dx, 0.6, z + dz, 0.13, c, k + 1)));
      parts.push(ball(0.05, x + 0.05, 0.72, z + 0.1, 0xffd23f)); // 금빛 반짝
      barrel(parts, -bw / 2 - 0.45, 0, front - 0.3, 0.28, 0.65, C.water);
    }
    lamps = [-0.85];
  } else if (id === 'training') { // 훈련소: 황토 통나무 + 붉은 박공지붕 · 문 위 방패와 엇갈린 목검 · 문 양옆 긴 깃발 · 앞 오른쪽 짚 허수아비 · Lv2 무기 걸이 · Lv3 활쏘기 과녁 · Lv4 지붕 깃발
    const rise = Math.min(1.6, bd * 0.36);
    const RED = 0xb8483c, RED_D = 0x96372e, GOLD = 0xf0c050, STRAW = 0xe6c56a, STRAW_D = 0xc9a24a;
    if (stone) stoneWalls(parts, bw, bd, H, { color: 0xd9ccb4, dark: 0xb8a98e });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: 0xa8703e, b: 0xc08850 }); }
    gableRoof(parts, bw, bd, H, rise, RED, RED_D, stone ? 0xd9ccb4 : 0xc08850, wood ? { lines: RED_D, alt: 0xc65a4c, ridge: 0x7a2c24, fillLine: 0xa8703e, step: 0.36 } : {});
    const z = front + (stone ? 0.05 : 0.18);
    for (const s of [-1, 1]) { // 문 양옆 긴 깃발: 가로대 · 천 · 뾰족한 끝 · 금색 마름모
      const x = s * Math.min(1.15, bw / 2 - 0.45), c = s < 0 ? 0x3f6fb0 : 0x3f8a5a, y = Math.min(H - 0.2, 1.95);
      parts.push(cyl(0.025, 0.56, x, y, z + 0.03, C.logDark, { rz: Math.PI / 2 }), box(0.42, 0.8, 0.03, x, y - 0.42, z + 0.03, c));
      parts.push(paint(new THREE.CylinderGeometry(0.242, 0.242, 0.03, 3).rotateX(Math.PI / 2).scale(1, 0.6, 1).translate(x, y - 0.88, z + 0.03), c));
      parts.push(paint(new THREE.OctahedronGeometry(0.13).scale(0.8, 1.2, 0.2).translate(x, y - 0.42, z + 0.05), GOLD));
    }
    { // 문 위 방패: 금테 두른 붉은 둥근 방패 + 뒤에 엇갈린 목검 둘
      const y = H + 0.3, sz = front + 0.62; // 처마 끝보다 앞 (지붕에 묻히지 않게)
      for (const s of [-1, 1]) {
        parts.push(paint(new THREE.BoxGeometry(0.1, 1.2, 0.04).rotateZ(s * 0.85).translate(0, y, sz - 0.03), 0xe0b47c));
        parts.push(paint(new THREE.BoxGeometry(0.28, 0.07, 0.06).rotateZ(s * 0.85).translate(s * 0.31, y - 0.27, sz - 0.03), C.logDark));
      }
      parts.push(cyl(0.38, 0.06, 0, y, sz, GOLD, { rx: Math.PI / 2, seg: 20 }), cyl(0.31, 0.06, 0, y, sz + 0.02, RED, { rx: Math.PI / 2, seg: 20 }));
      for (const [a, b] of [[1, 0.34], [0.34, 1]]) parts.push(paint(new THREE.OctahedronGeometry(0.28).scale(a, b, 0.16).translate(0, y, sz + 0.05), 0xffe7a0)); // 네 갈래 금별
    }
    { // 앞 오른쪽 짚 허수아비: 말뚝 · 짚 몸통(밧줄 둘) · 팔 · 자루 머리
      const x = bw / 2 - 0.15, dz = front + 0.85;
      parts.push(cyl(0.05, 1.0, x, 0.5, dz, C.logDark), cyl(0.045, 0.95, x, 0.98, dz, C.log, { rz: Math.PI / 2 }));
      parts.push(cyl(0.2, 0.62, x, 0.82, dz, STRAW, { r2: 0.23, seg: 10 }), cyl(0.225, 0.05, x, 0.68, dz, C.rope, { seg: 10 }), cyl(0.235, 0.05, x, 0.98, dz, C.rope, { seg: 10 }));
      for (const s of [-1, 1]) parts.push(cyl(0.09, 0.2, x + s * 0.36, 0.98, dz, STRAW, { rz: Math.PI / 2 }));
      parts.push(ball(0.17, x, 1.3, dz, 0xead9b4), cyl(0.12, 0.04, x, 1.14, dz, STRAW_D, { seg: 10 }));
      for (const s of [-1, 1]) parts.push(box(0.035, 0.05, 0.02, x + s * 0.06, 1.33, dz + 0.155, 0x4a3a2c));
      parts.push(cyl(0.11, 0.02, x, 0.83, dz + 0.215, RED, { rx: Math.PI / 2, seg: 12 }), cyl(0.05, 0.03, x, 0.83, dz + 0.22, 0xfff1d6, { rx: Math.PI / 2, seg: 10 }));
    }
    if (f2) { // 왼쪽 벽 앞 무기 걸이: 가로대 둘 + 목검 · 창 · 몽둥이
      const x = -bw / 2 + 0.25, rz = front + 0.5;
      for (const s of [-1, 1]) parts.push(cyl(0.045, 1.0, x + s * 0.45, 0.5, rz, C.logDark));
      for (const y of [0.35, 0.85]) parts.push(box(0.98, 0.06, 0.07, x, y, rz, C.log));
      parts.push(box(0.08, 0.95, 0.04, x - 0.25, 0.62, rz + 0.06, 0xe0b47c), box(0.22, 0.05, 0.05, x - 0.25, 0.3, rz + 0.06, C.logDark));
      parts.push(cyl(0.022, 1.35, x, 0.72, rz + 0.06, 0xb98a58), cone(0.05, 0.18, x, 1.48, rz + 0.06, 0xaeb6c0, 6));
      parts.push(cyl(0.04, 0.85, x + 0.25, 0.55, rz + 0.06, 0x9a6a45, { r2: 0.08 }));
    }
    if (f3) { // 왼쪽 옆 활쏘기 과녁: 받침 다리 + 빨강·흰 동그라미 + 꽂힌 화살
      const x = -bw / 2 - 0.5, tz = front - 0.5;
      for (const s of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.06, 1.2, 0.06).rotateZ(s * 0.16).translate(x + s * 0.2, 0.58, tz - 0.06), C.logDark));
      [[0.42, STRAW], [0.36, 0xfff8ea], [0.28, RED], [0.19, 0xfff8ea], [0.1, RED]].forEach(([r, c], k) => parts.push(cyl(r, 0.08, x, 0.95, tz + k * 0.012, c, { rx: Math.PI / 2, seg: 18 })));
      parts.push(cyl(0.012, 0.4, x + 0.05, 0.98, tz + 0.25, C.log, { rx: Math.PI / 2 }), box(0.08, 0.08, 0.06, x + 0.05, 0.98, tz + 0.43, 0xfff1d6));
    }
    if (lv >= 4 || stone) for (const s of [-1, 1]) { // 지붕 용마루 양끝 깃발
      const x = s * (bw / 2 - 0.25), y = H + rise;
      parts.push(cyl(0.025, 0.9, x, y + 0.4, 0, C.logDark), box(0.42, 0.24, 0.02, x + 0.22, y + 0.7, 0, s < 0 ? GOLD : 0x3f6fb0), ball(0.04, x, y + 0.87, 0, GOLD));
    }
    wins = []; lamps = [-0.72];
  } else if (id === 'mercs') { // 용병 사무소: 짙은 통나무 + 남색 박공지붕(박공이 앞을 봄) · 문 위 방패 발바닥 간판 · 양옆 붉은 깃발 · Lv2 무기 통 · Lv3 창·의뢰 게시판 · Lv4 지붕 깃발 · Lv5 훈련용 검과 짐 상자
    //   돌 시대: 잿빛 돌벽 + 더 큰 깃발
    const NAVY = 0x44598a, NAVY_D = 0x35476f, RED = 0xc8433c, GOLD = 0xe9b949, STEEL = 0xc7ced6;
    const rise = Math.min(1.35, bw * 0.4), z = front + (stone ? 0.05 : 0.17);
    if (stone) stoneWalls(parts, bw, bd, H, { color: 0xc9ccd4, dark: 0xa4a9b6 });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: 0x6f5440, b: 0x8a6a50 }); }
    const roof = [];
    gableRoof(roof, bd, bw, H, rise, NAVY, NAVY_D, stone ? 0xc9ccd4 : 0xe9d3a6, wood ? { lines: NAVY_D, alt: 0x4f659a, ridge: 0x2c3a5c, fillLine: 0xd0b27e, step: 0.36 } : {});
    parts.push(...moved(roof, { ry: Math.PI / 2 }));
    { // 방패 간판: 금테 · 붉은 방패 · 크림색 발바닥
      const s = Math.min(1, bw / 4.1 + 0.12), y = H + 0.42 * s, sz = front + 0.42;
      const shield = (k, dz, c) => { const p = new THREE.Shape(); p.moveTo(-0.42 * k, 0.42 * k); p.lineTo(0.42 * k, 0.42 * k); p.lineTo(0.42 * k, -0.05 * k); p.quadraticCurveTo(0.36 * k, -0.4 * k, 0, -0.56 * k); p.quadraticCurveTo(-0.36 * k, -0.4 * k, -0.42 * k, -0.05 * k); return paint(new THREE.ExtrudeGeometry(p, { depth: 0.06, bevelEnabled: false }).translate(0, y, sz + dz), c); };
      parts.push(shield(1.14 * s, 0, GOLD), shield(s, 0.03, RED));
      for (const [r, x, dy] of [[0.15, 0, -0.12], [0.065, -0.19, 0.06], [0.07, -0.07, 0.17], [0.07, 0.07, 0.17], [0.065, 0.19, 0.06]]) parts.push(paint(new THREE.IcosahedronGeometry(r * s, 1).scale(1, 0.9, 0.35).translate(x * s, y + dy * s, sz + 0.1), 0xfff3dc));
    }
    for (const s of [-1, 1]) { // 양쪽 깃대와 붉은 깃발 (돌 시대에는 더 길게)
      const x = s * (bw / 2 + 0.12), fz = front + 0.35, h = stone ? 3.3 : H + 0.3, len = stone ? 1.3 : 0.8, w = 0.4;
      parts.push(cyl(0.035, h, x, h / 2, fz, 0x5a4030), ball(0.07, x, h + 0.04, fz, GOLD), box(w + 0.1, 0.05, 0.05, x - s * 0.2, h - 0.18, fz, 0x5a4030));
      parts.push(box(w, len, 0.03, x - s * 0.22, h - 0.2 - len / 2, fz, RED), box(w, 0.07, 0.04, x - s * 0.22, h - 0.2 - len, fz, GOLD));
    }
    if (f2) { // 문 오른쪽 무기 통: 꽂힌 검 셋
      const x = Math.min(0.98, bw / 2 - 0.35), bz = z + 0.35;
      barrel(parts, x, 0, bz, 0.2, 0.5);
      for (const [dx, a, c] of [[-0.08, 0.16, STEEL], [0.02, -0.05, 0xb9a07a], [0.1, -0.22, STEEL]]) parts.push(paint(new THREE.BoxGeometry(0.05, 0.6, 0.02).rotateZ(a).translate(x + dx, 0.78, bz), c), paint(new THREE.BoxGeometry(0.16, 0.035, 0.05).rotateZ(a).translate(x + dx * 1.6, 0.98, bz), GOLD));
    }
    if (f3) { // 문 왼쪽 앞 의뢰 게시판: 말뚝 둘 · 판 · 종이 셋
      const x = -bw / 2 - 0.1, bz = front + 1.0;
      for (const s of [-1, 1]) parts.push(cyl(0.05, 1.25, x + s * 0.42, 0.62, bz, C.logDark));
      parts.push(box(0.98, 0.62, 0.06, x, 0.88, bz, C.plank), box(1.08, 0.08, 0.14, x, 1.24, bz, NAVY));
      for (const [dx, dy, w, h] of [[-0.28, 0.02, 0.24, 0.32], [0.03, 0.06, 0.22, 0.26], [0.31, -0.03, 0.22, 0.34]]) parts.push(box(w, h, 0.02, x + dx, 0.88 + dy, bz + 0.04, 0xfff8e6), ball(0.025, x + dx, 0.88 + dy + h / 2 - 0.05, bz + 0.055, RED));
    }
    if (lv >= 4 || stone) { // 지붕 앞 용마루 깃발
      const y = H + rise, fz = bd / 2 - 0.1;
      parts.push(cyl(0.03, 1.1, 0, y + 0.5, fz, C.logDark), box(0.6, 0.34, 0.02, 0.32, y + 0.84, fz, RED), box(0.16, 0.16, 0.03, 0.3, y + 0.84, fz, 0xfff3dc), ball(0.05, 0, y + 1.07, fz, GOLD));
    }
    if (lv >= 5) { // 오른쪽 옆 짐 상자 둘 + 기대 세운 둥근 방패
      const x = bw / 2 + 0.5, bz = front - 0.7;
      for (const [y, s, a] of [[0.25, 0.5, 0], [0.68, 0.36, 0.3]]) parts.push(paint(new THREE.BoxGeometry(s, s, s).rotateY(a).translate(x, y, bz), C.plank), paint(new THREE.BoxGeometry(s + 0.03, 0.06, s + 0.03).rotateY(a).translate(x, y + s / 2 - 0.05, bz), C.logDark));
      parts.push(cyl(0.27, 0.05, x, 0.28, bz + 0.34, NAVY, { rx: Math.PI / 2 - 0.2, seg: 16 }), cyl(0.09, 0.07, x, 0.29, bz + 0.36, GOLD, { rx: Math.PI / 2 - 0.2, seg: 12 }));
    }
    wins = []; lamps = [-0.75];
  } else if (id === 'magetower') { // 마법탑: 통나무 아래층 + 가운데로 솟은 팔각 탑 · 보라 고깔지붕과 금별 · 둥근 노란 창 · 문 위 수정 간판
    //   Lv2 문 양옆 별 깃발 · Lv3 둘레에 떠 있는 룬 돌 · Lv4 옆의 작은 탑 · Lv5 탑을 도는 금빛 고리 · 돌 시대: 푸른 돌벽 + 더 높은 탑 + 고리 둘
    const VIO = 0x7a55b8, VIO_D = 0x5e3f96, GOLD = 0xf0c050, GLOW = 0xffe08a, CRY = 0x9be0ff, WALL = stone ? 0xaeb4d2 : 0xb98a62, WALL_D = stone ? 0x8d94b8 : 0x966a48;
    if (stone) stoneWalls(parts, bw, bd, H, { color: 0xb4bad6, dark: 0x8d94b8 });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: 0x7a5a78, b: 0x8f6c8a }); }
    hipRoof(parts, bw, bd, H, 1.7, VIO, VIO_D);
    const tr = Math.min(1.35, bw * 0.29), th = (stone ? 3.6 : 2.7) * (age === 1 ? 0.75 + 0.25 * k : 1), y0 = H + 0.75, y1 = y0 + th;
    const spire = (x, z, r, a, b, tip) => { // 팔각 탑: 몸통 · 띠 · 처마 · 고깔지붕(두 겹) · 금별
      parts.push(cyl(r, b - a, x, (a + b) / 2, z, WALL, { r2: r * 0.94, seg: 8 }));
      for (let i = 1; i < (b - a) / 0.5; i++) parts.push(cyl(r * (1.012 - 0.06 * (i * 0.5) / (b - a)), 0.045, x, a + i * 0.5, z, WALL_D, { seg: 8 }));
      parts.push(cyl(r * 1.16, 0.16, x, b, z, stone ? 0x8d94b8 : C.logDark, { r2: r * 1.2, seg: 8 }), cyl(r * 1.42, tip * 0.3, x, b + 0.08 + tip * 0.15, z, VIO_D, { r2: r * 0.94, seg: 8 }), cone(r * 1.02, tip * 0.76, x, b + 0.08 + tip * 0.66, z, VIO, 8));
      parts.push(cyl(r * 0.62, 0.06, x, b + 0.08 + tip * 0.6, z, GOLD, { r2: r * 0.57, seg: 8 }));
      const y = b + tip * 1.06 + 0.2, s = r * 0.24;
      for (const [p, q] of [[1, 0.34], [0.34, 1]]) parts.push(paint(new THREE.OctahedronGeometry(s).scale(p, q, 0.34).translate(x, y, z), GOLD));
    };
    const round = (x, y, z, r) => parts.push(cyl(r + 0.07, 0.08, x, y, z, GOLD, { rx: Math.PI / 2, seg: 18 }), cyl(r, 0.08, x, y, z + 0.02, GLOW, { rx: Math.PI / 2, seg: 18 }), box(0.04, r * 2, 0.04, x, y, z + 0.06, VIO_D), box(r * 2, 0.04, 0.04, x, y, z + 0.06, VIO_D));
    const tip = stone ? 2.5 : 2.0;
    spire(0, -0.1, tr, y0 - 0.6, y1, tip);
    round(0, y1 - 0.75, -0.1 + tr * 0.92, tr * 0.27);
    if (stone) round(0, y1 - 2.0, -0.1 + tr * 0.94, tr * 0.22);
    { // 문 위 수정 간판: 금 받침 · 큰 하늘빛 수정 · 양옆 작은 수정
      const y = H + 0.34, z = front + 0.5;
      parts.push(cyl(0.3, 0.09, 0, y - 0.3, z, GOLD, { r2: 0.36, seg: 12 }));
      for (const [dx, r, dy, a] of [[0, 0.21, 0.12, 0], [-0.22, 0.12, -0.02, 0.35], [0.22, 0.12, -0.02, -0.35]]) parts.push(paint(new THREE.OctahedronGeometry(r).scale(1, 1.75, 1).rotateZ(a).translate(dx, y + dy, z), dx ? 0xc8a8ff : CRY));
    }
    if (f2) for (const s of [-1, 1]) { // 문 양옆 별 깃발
      const x = s * Math.min(1.25, bw / 2 - 0.45), z = front + (stone ? 0.08 : 0.2), y = Math.min(H - 0.2, 2.0);
      parts.push(cyl(0.028, 0.62, x, y, z + 0.03, GOLD, { rz: Math.PI / 2 }), box(0.48, 0.95, 0.03, x, y - 0.5, z + 0.03, VIO), box(0.48, 0.07, 0.04, x, y - 0.95, z + 0.03, GOLD));
      for (const [p, q] of [[1, 0.34], [0.34, 1]]) parts.push(paint(new THREE.OctahedronGeometry(0.17).scale(p, q, 0.16).translate(x, y - 0.46, z + 0.05), GLOW));
    }
    if (f3) [0xff7a3c, 0x4fb0ff, 0x6fcf5a, 0xffe14a, 0xb07aff, 0x9be8ff].forEach((c, i) => { // 둘레에 떠 있는 룬 돌
      const a = (i * Math.PI) / 3 + 0.3, r = tr + 0.85;
      parts.push(paint(new THREE.OctahedronGeometry(0.14).scale(1, 1.6, 1).rotateZ(0.2).translate(Math.cos(a) * r, y0 + th * 0.72 + (i % 2) * 0.3, -0.1 + Math.sin(a) * r), c));
    });
    if (lv >= 4 || stone) { // 오른쪽 뒤 작은 탑
      const r = tr * 0.5, x = bw / 2 - r - 0.1, z = -bd / 2 + r + 0.25;
      spire(x, z, r, H - 0.3, H + th * 0.45, tip * 0.6);
      round(x, H + th * 0.45 - 0.4, z + r * 0.93, r * 0.32);
    }
    if (lv >= 5) for (let i = 0; i < (stone ? 2 : 1); i++) { // 탑을 비스듬히 도는 금빛 고리
      const R = tr * 1.5 + i * 0.22, y = y0 + th * 0.3 + i * th * 0.32;
      parts.push(paint(new THREE.TorusGeometry(R, 0.045, 6, 36).rotateX(Math.PI / 2).rotateZ(i ? -0.2 : 0.22).translate(0, y, -0.1), GOLD));
      for (const s of [-1, 1]) parts.push(ball(0.12, s * R * 0.975, y + s * (i ? -0.2 : 0.22) * R, -0.1, s < 0 ? CRY : 0xffa0d0));
    }
    wins = []; lamps = [-0.75];
  } else if (id === 'gallery') { // 미술관: 크림색 통나무 + 하늘빛 박공지붕 · 문 양옆 금테 큰 그림 둘 (해·언덕 / 꽃) · 문 위 팔레트 간판 · Lv2 문 옆 이젤 · Lv3 처마 색 깃발 줄 · 물감 통
    //   돌 시대: 흰 돌벽 + 잿빛 기와 (그림·간판은 그대로)
    const rise = Math.min(1.5, bd * 0.34);
    if (stone) stoneWalls(parts, bw, bd, H, { color: 0xf2efe8, dark: 0xd8d2c6, dw: 1.3 });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.3); logWalls(parts, bw, bd, H, { a: 0xe2d2b2, b: 0xf3e8d2, dw: 1.3 }); }
    gableRoof(parts, bw, bd, H, rise, stone ? 0x8a8f98 : 0x5a9ab8, stone ? 0x6e737c : 0x47809c, stone ? 0xf2efe8 : 0xf3e8d2, wood ? { lines: 0x3f7088, alt: 0x6aaac6, ridge: 0x355e72, fillLine: 0xd8c8a8, step: 0.34 } : {});
    const z = front + (stone ? 0.04 : 0.18), ww = Math.min(1.4, bw / 2 - 1.15), wh = ww * 0.72, wy = 1.35;
    for (const s of [-1, 1]) { // 문 양옆 금테 그림
      const x = s * (0.85 + ww / 2);
      parts.push(box(ww + 0.18, wh + 0.18, 0.06, x, wy, z, 0xe0b24a), box(ww, wh, 0.03, x, wy, z + 0.035, 0xfbf8f0));
      const on = (w, h, dx, dy, c) => parts.push(box(w, h, 0.01, x + dx, wy + dy, z + 0.055, c));
      if (s < 0) { // 해 · 하늘 · 언덕 · 집
        on(ww - 0.06, wh * 0.55, 0, wh * 0.2, 0xa8d8f0); on(ww - 0.06, wh * 0.38, 0, -wh * 0.27, 0x8ccf7a);
        parts.push(cyl(0.11, 0.02, x + ww * 0.25, wy + wh * 0.24, z + 0.06, 0xffc84a, { rx: Math.PI / 2, seg: 14 }));
        on(0.24, 0.16, -ww * 0.18, -wh * 0.06, 0xe8846a); on(0.18, 0.08, -ww * 0.18, wh * 0.06, 0xc0503a);
      } else { // 노란 바탕에 꽃 셋 (빨강·파랑·분홍)
        on(ww - 0.06, wh - 0.06, 0, 0, 0xfbe7a0);
        [[-0.3, 0xe84a4a], [0, 0x4a8ae8], [0.3, 0xf29ac0]].forEach(([dx, c]) => {
          on(0.03, wh * 0.4, dx * ww, -wh * 0.18, 0x4a9a4a);
          parts.push(cyl(0.1, 0.02, x + dx * ww, wy + wh * 0.06, z + 0.06, c, { rx: Math.PI / 2, seg: 10 }), cyl(0.04, 0.025, x + dx * ww, wy + wh * 0.06, z + 0.065, 0xffd23f, { rx: Math.PI / 2, seg: 8 }));
        });
      }
    }
    { // 문 위 팔레트 간판: 나무 팔레트 + 엄지 구멍 + 물감 방울 + 붓
      const y = Math.min(H - 0.25, 2.15), sz = z + 0.06;
      parts.push(paint(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 20).rotateX(Math.PI / 2).scale(1.5, 1, 1).translate(0, y, sz), 0xd8b080), cyl(0.06, 0.06, -0.3, y - 0.08, sz + 0.01, C.logDark, { rx: Math.PI / 2, seg: 10 }));
      [[-0.15, 0.12, 0xe84a4a], [0.05, 0.16, 0xf0c040], [0.24, 0.1, 0x4a8ae8], [0.3, -0.08, 0x5ab85a], [0.08, -0.12, 0xc08ad0]].forEach(([dx, dy, c]) => parts.push(cyl(0.055, 0.03, dx, y + dy, sz + 0.035, c, { rx: Math.PI / 2, seg: 10 })));
      parts.push(paint(new THREE.BoxGeometry(0.62, 0.035, 0.03).rotateZ(0.5).translate(0.05, y - 0.02, sz + 0.06), C.logDark), cone(0.03, 0.1, 0.32, y + 0.13, sz + 0.06, 0xe84a4a, 6));
    }
    if (f2) { // 문 왼쪽 앞 이젤 (다리 셋 · 받침 · 그리다 만 그림)
      const x = -bw / 2 + 0.45, ez = front + 0.75;
      for (const s of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.05, 1.5, 0.05).rotateZ(s * 0.13).translate(x + s * 0.22, 0.75, ez), C.logDark));
      parts.push(paint(new THREE.BoxGeometry(0.05, 1.45, 0.05).rotateX(0.4).translate(x, 0.72, ez - 0.28), C.logDark), box(0.6, 0.05, 0.1, x, 0.62, ez + 0.03, C.logDark));
      parts.push(box(0.62, 0.48, 0.03, x, 0.98, ez + 0.02, 0xfbf8f0), box(0.56, 0.2, 0.01, x, 0.88, ez + 0.04, 0x8ccf7a), box(0.56, 0.24, 0.01, x, 1.08, ez + 0.04, 0xa8d8f0));
      parts.push(cyl(0.06, 0.01, x + 0.16, 1.12, ez + 0.05, 0xffc84a, { rx: Math.PI / 2, seg: 10 }));
    }
    if (f3) { // 처마 따라 색 깃발 줄 · 오른쪽 옆 물감 통 셋
      const fy = H + 0.02, n = Math.floor(bw / 0.45);
      for (let i = 0; i < n; i++) parts.push(paint(new THREE.ConeGeometry(0.13, 0.26, 3).rotateZ(Math.PI).scale(1, 1, 0.12).translate(-bw / 2 + 0.25 + i * ((bw - 0.5) / (n - 1)), fy - 0.15 - Math.sin((i / (n - 1)) * Math.PI) * 0.08, front + 0.24), [0xe84a4a, 0xf0c040, 0x5ab85a, 0x4a8ae8, 0xc08ad0][i % 5]));
      [[0, 0xe84a4a], [0.38, 0x4a8ae8], [0.19, 0xf0c040]].forEach(([dz, c], k) => {
        const x = bw / 2 + 0.4 + (k === 2 ? 0.1 : 0), y = k === 2 ? 0.36 : 0;
        parts.push(cyl(0.17, 0.34, x, y + 0.17, front - 0.4 - dz, 0xd8d8dc, { seg: 12 }), cyl(0.15, 0.02, x, y + 0.35, front - 0.4 - dz, c, { seg: 12 }));
      });
    }
    wins = [];
    lamps = [-(0.85 + ww + 0.45), 0.85 + ww + 0.45];
  } else if (id === 'townhall') {
    const rise = Math.min(2.6, bd * 0.42);
    if (stone) plankWalls(parts, bw, bd, H, { dw: 1.8, dh: 2.0, wall: 0xe8d2a8, line: 0xcdb085 });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.9); logWalls(parts, bw, bd, H, { dw: 1.9, dh: 2.0 }); }
    if (stone) hipRoof(parts, bw, bd, H, rise, C.tile, C.tileDark);
    else hipRoof(parts, bw, bd, H, rise, C.thatch, C.thatchDark, { layers: 3, alt: 0xcca84f });
    lamps = [-1.4, 1.4];
    if (f2) { // 문 위 작은 맞배지붕 + 돌 받침 위 통나무 기둥 둘
      const hp = Math.min(H - 0.15, 2.35);
      for (const s of [-1, 1]) parts.push(cyl(0.11, hp, s * 1.15, hp / 2, front + 1.05, stone ? C.plankDark : C.log), box(0.3, 0.16, 0.3, s * 1.15, 0.08, front + 1.05, C.stone));
      const t = [];
      gableRoof(t, 1.2, 2.4, hp, 0.7, stone ? C.tile : C.thatch, stone ? C.tileDark : C.thatchDark, stone ? C.plank : C.logEnd, wood ? { lines: C.thatchDark, ridge: C.thatchDark, fillLine: 0xc9a46c, step: 0.3 } : {});
      parts.push(...moved(t, { ry: Math.PI / 2, dz: front + 0.6 }));
    }
    if (!stone) {
      if (f3) { // 종 달린 작은 탑 (지붕 꼭대기): 통나무 기둥 넷 + 구리 종 + 짚 뚜껑
        const y = H + rise * 0.72;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl(0.07, 1.0, sx * 0.45, y + 0.5, sz * 0.45, C.logDark));
        parts.push(box(1.2, 0.12, 1.2, 0, y + 0.06, 0, C.logDark), box(1.1, 0.08, 0.12, 0, y + 0.95, 0, C.logDark));
        parts.push(cyl(0.27, 0.34, 0, y + 0.66, 0, 0xc8913a, { r2: 0.1, seg: 12 })); // 종: 아래로 벌어진 모양
        parts.push(ball(0.09, 0, y + 0.85, 0, 0xc8913a), ball(0.06, 0, y + 0.46, 0, 0x5a4a3a), cyl(0.28, 0.04, 0, y + 0.5, 0, 0xa8742a, { seg: 12 }));
        parts.push(paint(new THREE.ConeGeometry(Math.SQRT1_2, 0.7, 4).rotateY(Math.PI / 4).scale(1.4, 1, 1.4).translate(0, y + 1.35, 0), C.thatchDark));
      }
    } else { // 돌 시대: 종탑
      const ty = H + rise * 0.6;
      parts.push(box(1.3, 1.6, 1.3, 0, ty + 0.4, 0, C.plank), box(0.5, 0.5, 0.5, 0, ty + 0.6, 0.4, 0xe8c04a));
      parts.push(paint(new THREE.ConeGeometry(1.1, 1.0, 4).rotateY(Math.PI / 4).translate(0, ty + 1.7, 0), C.tile));
    }
  } else if (id === 'seed') {
    const gw = bw * 0.42, hw = bw - gw, hx = -bw / 2 + hw / 2, gx = bw / 2 - gw / 2;
    const hH = H * 0.95, rise = Math.min(1.8, bd * 0.42);
    if (wood) stoneBase(parts, bw + 0.5, bd + 0.5, 0);
    const t = [];
    if (stone) plankWalls(t, hw, bd, hH, { windows: false, wall: 0xf2c2cc, line: 0xe0a6b4 });
    else logWalls(t, hw, bd, hH, { a: 0xc98a6a, b: 0xdba283 });
    gableRoof(t, hw, bd, hH, rise, stone ? 0x6fae5a : 0x8cc46a, stone ? 0x5c9a4a : 0x76ab58, stone ? 0xf2c2cc : 0xdba283, wood ? { lines: 0x6d9e4f, alt: 0x9ccf78, ridge: 0x5c8a42, fillLine: 0xb87a5c, step: 0.36 } : {});
    if (f2) { // 이끼 지붕 위에 핀 꽃
      const n = lv >= 4 || stone ? 7 : 4;
      for (let k = 0; k < n; k++) {
        const z = bd * (0.12 + 0.2 * (k % 2));
        const y = hH + rise * (1 - z / (bd / 2 + 0.4)) + 0.16;
        flower(t, -hw / 2 + 0.3 + k * ((hw - 0.6) / (n - 1)), y, z, FLOWERS[k % FLOWERS.length], 0.17);
      }
    }
    parts.push(...moved(t, { dx: hx }));
    const gh = hH * 0.85, gd = bd * 0.8, gwi = gw - 0.15;
    if (stone) { // 돌 시대: 유리 온실 (오른쪽)
      const fr = C.plankDark;
      parts.push(box(gwi, gh, gd, gx, gh / 2, 0, 0xbfe6ef));
      for (const x of [-gwi / 2, 0, gwi / 2]) for (const z of [-gd / 2, gd / 2]) parts.push(cyl(0.05, gh, gx + x, gh / 2, z + Math.sign(z) * 0.02, fr));
      for (const z of [-gd / 2, gd / 2]) parts.push(box(gwi + 0.1, 0.08, 0.08, gx, gh, z, fr), box(gwi + 0.1, 0.08, 0.08, gx, gh * 0.5, z + Math.sign(z) * 0.02, fr));
      const g2 = [];
      gableRoof(g2, gwi, gd, gh, 0.7, 0xa8dbe8, 0x95cfe0, 0xbfe6ef);
      parts.push(...moved(g2, { dx: gx }));
    } else { // 나무 시대: 통나무 덩굴 시렁 + 판자 꽃밭 (오른쪽)
      const ph = gh + 0.25;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl(0.08, ph, gx + sx * gwi / 2, ph / 2, sz * gd / 2, C.log), box(0.2, 0.12, 0.2, gx + sx * gwi / 2, 0.06, sz * gd / 2, C.stone));
      for (const sx of [-1, 1]) parts.push(box(0.12, 0.14, gd + 0.5, gx + sx * gwi / 2, ph, 0, C.logDark));
      for (let z = -gd / 2 - 0.1; z <= gd / 2 + 0.15; z += 0.36) parts.push(box(gwi + 0.4, 0.07, 0.09, gx, ph + 0.1, z, C.log));
      // 덩굴: 시렁 위 잎 뭉치 + 앞 기둥을 감고 내려오는 잎 (Lv2 부터 더 무성하고 Lv3 에 꽃)
      const leaves = f2 ? 14 : 6;
      for (let k = 0; k < leaves; k++) leafCluster(parts, gx - gwi / 2 + 0.15 + ((k * 0.37) % 1) * (gwi - 0.3), ph + 0.15, -gd / 2 + 0.15 + ((k * 0.61) % 1) * (gd - 0.3), 0.44 + (k % 3) * 0.06, k);
      for (const sx of [-1, 1]) vine(parts, gx + sx * (gwi / 2 + 0.09), gd / 2 + 0.02, f2 ? ph : ph * 0.55, sx); // 앞 기둥을 감고 올라가는 덩굴
      if (f2) for (let k = 0; k < 3; k++) { // 시렁 앞에서 늘어진 덩굴 줄기
        const x = gx - gwi / 3 + k * (gwi / 3), len = 0.5 + (k % 2) * 0.3;
        parts.push(cyl(0.02, len, x, ph - len / 2 + 0.05, gd / 2 + 0.2, 0x4f8a35));
        for (let j = 0; j < 3; j++) leaf(parts, x, ph - 0.05 - j * (len / 3), gd / 2 + 0.2, 0.2, (j % 2 ? 1 : -1) * 1.2 + Math.PI / 2, -0.5, LEAF_TONES[(k + j) % 3]);
      }
      if (f3) for (let k = 0; k < 5; k++) flower(parts, gx - gwi / 2 + 0.2 + ((k * 0.53) % 1) * (gwi - 0.4), ph + 0.38, -gd / 2 + 0.3 + ((k * 0.29) % 1) * (gd - 0.6), FLOWERS[(k + 2) % FLOWERS.length], 0.13);
      // 판자 꽃밭 (흙 + 줄기 달린 꽃)
      const bw2 = gwi - 0.25, bd2 = gd * 0.75;
      parts.push(box(bw2, 0.3, bd2, gx, 0.15, 0, C.plankDark), box(bw2 - 0.08, 0.04, bd2 - 0.08, gx, 0.31, 0, 0x7a5236));
      for (let x = -bw2 / 2 + 0.25; x < bw2 / 2; x += 0.4) parts.push(box(0.03, 0.28, 0.02, gx + x, 0.15, bd2 / 2 + 0.01, 0x9c6b40));
      const fl = f3 ? 6 : f2 ? 4 : 2;
      for (let k = 0; k < fl; k++) flower(parts, gx - bw2 / 2 + 0.25 + (k % 3) * ((bw2 - 0.5) / 2), 0.32, (k < 3 ? -1 : 1) * bd2 * 0.22, FLOWERS[k % FLOWERS.length], 0.15, 0.25);
    }
    doorX = hx; wins = [];
    // 흙 화분: 나무 시대는 Lv1 1개 · Lv2 2개 · Lv3 3개 · Lv4 4개 · Lv5 5개
    const pots = stone ? 5 : lv;
    for (let k = 0; k < pots; k++) {
      const x = -bw / 2 + 0.6 + k * ((bw - 1.2) / 4);
      if (Math.abs(x - hx) < 0.6) continue; // 문 앞은 비운다
      parts.push(cyl(0.17, 0.34, x, 0.17, front + 0.6, 0xc97a4f, { r2: 0.23, seg: 10 }), cyl(0.25, 0.06, x, 0.34, front + 0.6, 0xb2683f, { seg: 10 }), cyl(0.2, 0.02, x, 0.37, front + 0.6, 0x7a5236, { seg: 10 }));
      flower(parts, x, 0.37, front + 0.6, FLOWERS[k], 0.24, 0.3);
    }
  } else if (id === 'workshop') {
    const rise = Math.min(2.2, bw * 0.42);
    const dh = 1.95;
    if (stone) plankWalls(parts, bw, bd, H, { dw: 1.8, dh, wall: 0xc98f5e, line: 0xa8703f });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.9); logWalls(parts, bw, bd, H, { dw: 1.9, dh }); }
    // 큰 문: 두 짝 유리문 (가운데 맞닿는 줄 · 짝마다 위쪽 유리창 · 놋쇠 손잡이)
    const zf = front + (stone ? 0.1 : 0.06), dy0 = stone ? 0.45 : 0;
    const frame = 0x4e3322;
    parts.push(box(0.06, dh, 0.05, 0, dy0 + dh / 2, zf + 0.01, frame));
    for (const s of [-1, 1]) {
      const gx = s * 0.45, gy = dy0 + dh * 0.7;
      parts.push(box(0.62, 0.66, 0.05, gx, gy, zf + 0.02, frame), box(0.52, 0.56, 0.04, gx, gy, zf + 0.04, C.window));
      parts.push(box(0.03, 0.56, 0.05, gx, gy, zf + 0.06, frame), box(0.52, 0.03, 0.05, gx, gy, zf + 0.06, frame));
      parts.push(ball(0.05, s * 0.13, dy0 + dh * 0.45, zf + 0.07, 0xd9a92e));
    }
    // 문 위 줄무늬 차양 (빨강·크림 번갈아 + 앞 끝 물결 술)
    {
      const aw = 2.5, ad = 0.65, ta = 0.38, n = 6;
      const ay = Math.min(H - 0.06, dy0 + dh + 0.42), cz = zf + 0.05 + (ad / 2) * Math.cos(ta), cy = ay - (ad / 2) * Math.sin(ta);
      for (let k2 = 0; k2 < n; k2++) parts.push(paint(new THREE.BoxGeometry(aw / n, 0.04, ad).rotateX(ta).translate(-aw / 2 + (k2 + 0.5) * (aw / n), cy, cz), k2 % 2 ? C.cloth2 : C.cloth));
      const ez = zf + 0.05 + ad * Math.cos(ta), ey = ay - ad * Math.sin(ta);
      for (let k2 = 0; k2 < n; k2++) parts.push(paint(new THREE.CylinderGeometry(aw / n / 2, aw / n / 2, 0.04, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).translate(-aw / 2 + (k2 + 0.5) * (aw / n), ey, ez), k2 % 2 ? C.cloth2 : C.cloth));
    }
    // 앞이 오각형인 헛간 지붕 (용마루가 앞뒤로)
    const t = [];
    gambrelRoof(t, bd, bw, H, rise, stone ? C.tile : 0xa8683e, stone ? C.tileDark : 0x8c5430, stone ? C.plank : C.plankDark, wood ? { lines: 0x8c5430, alt: 0x9a6040, fillLine: 0x9a6a3c } : {});
    parts.push(...moved(t, { ry: Math.PI / 2 }));
    // 앞 박공의 둥근 창 (통나무 테 + 십자 창살)
    const wy = H + rise * 0.55;
    parts.push(cyl(0.42, 0.08, 0, wy, front + 0.06, C.logDark, { rx: Math.PI / 2, seg: 14 }), cyl(0.31, 0.06, 0, wy, front + 0.1, C.window, { rx: Math.PI / 2, seg: 14 }));
    parts.push(box(0.05, 0.62, 0.04, 0, wy, front + 0.13, frame), box(0.62, 0.05, 0.04, 0, wy, front + 0.13, frame));
    { // 가구 간판 (Lv1 부터, 박공 아래): 테 두른 판 + 의자 · 서랍장 · 탁자 그림
      const sy = H + 0.28, sz = front + 0.1, ink = 0x5a3a24;
      parts.push(box(1.5, 0.42, 0.06, 0, sy, sz, stone ? 0xfffaf0 : C.plank), box(1.6, 0.06, 0.08, 0, sy + 0.21, sz + 0.01, C.logDark), box(1.6, 0.06, 0.08, 0, sy - 0.21, sz + 0.01, C.logDark));
      const iz = sz + 0.04;
      // 의자 (등받이는 왼쪽)
      parts.push(box(0.05, 0.28, 0.03, -0.6, sy + 0.01, iz, ink), box(0.22, 0.04, 0.03, -0.5, sy - 0.04, iz, ink), box(0.04, 0.12, 0.03, -0.41, sy - 0.11, iz, ink));
      // 서랍장 (서랍 둘 + 손잡이)
      parts.push(box(0.26, 0.28, 0.03, 0, sy, iz, 0xc0804a));
      for (const dy of [-0.065, 0.065]) parts.push(box(0.2, 0.02, 0.03, 0, sy + dy + 0.06, iz + 0.01, ink), ball(0.022, 0, sy + dy, iz + 0.02, 0xd9a92e));
      // 탁자
      parts.push(box(0.32, 0.04, 0.03, 0.5, sy + 0.05, iz, ink), box(0.04, 0.2, 0.03, 0.4, sy - 0.06, iz, ink), box(0.04, 0.2, 0.03, 0.6, sy - 0.06, iz, ink));
    }
    // 가게 앞에 내놓은 가구: Lv1 방석 의자 · Lv2 둥근 탁자 + 의자 하나 더 · Lv3 왼쪽 옆 서랍장 + 화분
    const ox = Math.min(bw / 2 - 0.7, 2.1), oz = front + 0.75;
    parts.push(...moved(shopChair(wood, 0xd8574a), { dx: ox + 0.45, dz: oz, ry: -0.5 }));
    if (f2) {
      parts.push(cyl(0.34, 0.05, ox - 0.25, 0.62, oz + 0.05, C.plank, { seg: 16 }), cyl(0.05, 0.58, ox - 0.25, 0.31, oz + 0.05, C.logDark), cyl(0.22, 0.04, ox - 0.25, 0.03, oz + 0.05, C.logDark, { seg: 12 }));
      parts.push(cyl(0.05, 0.12, ox - 0.25, 0.7, oz + 0.05, 0xf3efe6, { seg: 10 }));
      flower(parts, ox - 0.25, 0.76, oz + 0.05, FLOWERS[1], 0.12);
      parts.push(...moved(shopChair(wood, 0x6f9fd8), { dx: -ox - 0.2, dz: oz, ry: 0.5 }));
    }
    if (f3) { // 서랍장 (왼쪽 옆벽 앞) + 위에 화분
      const cx = -bw / 2 - 0.5, cz = front - 0.7;
      parts.push(box(0.8, 0.9, 0.5, cx, 0.47, cz, 0xb5773f), box(0.86, 0.05, 0.56, cx, 0.94, cz, C.logDark));
      for (let r = 0; r < 3; r++) parts.push(box(0.7, 0.24, 0.02, cx, 0.2 + r * 0.28, cz + 0.26, 0x8c5430), ball(0.035, cx, 0.2 + r * 0.28, cz + 0.28, 0xd9a92e));
      for (const e of [-1, 1]) for (const d of [-1, 1]) parts.push(box(0.06, 0.06, 0.06, cx + e * 0.34, 0.03, cz + d * 0.2, C.logDark));
      parts.push(cyl(0.11, 0.18, cx, 1.06, cz, 0xc97a4f, { r2: 0.14, seg: 10 }));
      leafCluster(parts, cx, 1.22, cz, 0.22, 3);
    }
    lamps = [-1.4, 1.4]; lampZ = front + 0.3; shut = false;
    wins = bw > 3.2 ? [-(bw / 2 - 0.75), bw / 2 - 0.75] : [];
  } else if (id === 'museum') {
    // 고풍스러운 신전 모양 박물관: 세 단 대리석 계단 · 홈 파인 이오니아 기둥 줄 · 세 겹 들보 (트리글리프 띠) · 세모 박공에 금빛 월계관 부조
    // 기증 단계(MUSEUM_STAGE, shared/museum.js)마다 커진다: 0 작게 · 1 전시 걸개·청동 등 · 2 둥근 지붕 · 3 깃발·천구의 조각 · 4 금빛 둥근 지붕·붉은 융단
    const S = MUSEUM_STAGE, grow = [0.8, 0.87, 0.94, 1, 1][S];
    const W2 = bw * grow, D2 = bd * grow, fz = D2 / 2;
    const Hc = H * (0.95 + 0.06 * S), rise = Math.min(1.15, W2 * 0.2), y0 = 0.48;
    const MARB = stone ? 0xf4f0e6 : 0xeadcc0, SHADE = stone ? 0xd9d2c2 : 0xcdbb98, GOLD = 0xe2b84a, ROOF = stone ? 0x7f95a6 : 0x9a6a45, ROOF_D = stone ? 0x667b8c : 0x7d5434;
    // 세 단 계단 (앞으로 나온다)
    for (let k = 0; k < 3; k++) parts.push(box(W2 + 1.2 - k * 0.3, 0.16, D2 + 2.6 - k * 0.4, 0, 0.08 + k * 0.16, 0.75 - k * 0.1, k % 2 ? SHADE : MARB));
    if (S >= 4) { // 붉은 융단: 계단 디딤판·챌판을 따라 얇게 덮는다 (계단 앞 끝 fz+1.45 · 1.75 · 2.05, 높이 0.48 · 0.32 · 0.16)
      const RED = 0xb0302e, t = 0.015;
      parts.push(box(1.3, t, 1.45, 0, 0.48 + t / 2, fz + 0.725, RED));
      for (let k = 0; k < 3; k++) {
        const edge = fz + 1.45 + k * 0.3, y = 0.48 - k * 0.16;
        parts.push(box(1.3, 0.16 + t, t, 0, y - 0.08 + t / 2, edge + t / 2, RED)); // 챌판
        if (k < 2) parts.push(box(1.3, t, 0.3, 0, y - 0.16 + t / 2, edge + 0.15, RED)); // 아래 디딤판
      }
      parts.push(box(1.3, t, 0.35, 0, t / 2 + 0.002, fz + 2.05 + 0.175, RED)); // 땅에 닿는 끝
    }
    // 벽 (계단 위) · 옆벽 붙임기둥 · 옆벽 아치 창
    const w = [];
    stoneWalls(w, W2, D2, Hc, { dw: 1.3, dh: 2.0, color: MARB, dark: SHADE });
    for (const g of w) parts.push(g.translate(0, y0, 0));
    for (const sx of [-1, 1]) {
      for (let z = -D2 / 2 + 0.4; z <= D2 / 2 - 0.3; z += (D2 - 0.7) / 3) parts.push(box(0.12, Hc, 0.3, sx * (W2 / 2 + 0.05), y0 + Hc / 2, z, MARB));
      for (const z of [-D2 / 6 - 0.15, D2 / 6 + 0.15]) {
        parts.push(box(0.04, 1.3, 0.62, sx * (W2 / 2 + 0.02), y0 + 1.45, z, 0x5a7c98), paint(new THREE.CylinderGeometry(0.31, 0.31, 0.04, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(sx * (W2 / 2 + 0.02), y0 + 2.1, z), 0x5a7c98));
        parts.push(box(0.06, 0.08, 0.76, sx * (W2 / 2 + 0.04), y0 + 0.78, z, SHADE), box(0.05, 1.3, 0.04, sx * (W2 / 2 + 0.04), y0 + 1.45, z, MARB));
      }
    }
    // 앞 기둥 줄 (나무 시대 Lv1 둘 · Lv2·3 넷 · Lv4 여섯 · 돌 시대 여섯): 받침 · 홈 파인 몸 · 소용돌이 머리
    const n = stone ? 6 : [2, 4, 4, 6, 6][lv - 1], cz = fz + 1.0;
    for (let i = 0; i < n; i++) {
      const x = -W2 / 2 + 0.3 + (i * (W2 - 0.6)) / (n - 1);
      parts.push(box(0.5, 0.1, 0.5, x, y0 + 0.05, cz, SHADE), cyl(0.24, 0.1, x, y0 + 0.15, cz, MARB, { seg: 16 }), cyl(0.2, Hc - 0.4, x, y0 + 0.2 + (Hc - 0.4) / 2, cz, MARB, { seg: 16, r2: 0.17 }));
      for (let f = 0; f < 8; f++) { const a = (f / 8) * Math.PI * 2; parts.push(box(0.025, Hc - 0.5, 0.025, x + Math.cos(a) * 0.185, y0 + 0.2 + (Hc - 0.4) / 2, cz + Math.sin(a) * 0.185, SHADE)); }
      parts.push(box(0.56, 0.1, 0.42, x, y0 + Hc - 0.15, cz, MARB));
      for (const s of [-1, 1]) parts.push(paint(new THREE.TorusGeometry(0.07, 0.03, 6, 12).translate(x + s * 0.24, y0 + Hc - 0.22, cz + 0.2), S >= 3 ? GOLD : MARB));
      parts.push(box(0.6, 0.06, 0.6, x, y0 + Hc - 0.07, cz, SHADE));
    }
    // 들보: 아래 띠 · 트리글리프 띠 (세로 홈 · 사이 둥근 무늬) · 위 처마
    const top = y0 + Hc + 0.55;
    parts.push(box(W2 + 0.3, 0.55, D2 + 0.3, 0, y0 + Hc + 0.275, 0, MARB), box(W2 + 0.4, 0.08, D2 + 0.4, 0, y0 + Hc + 0.04, 0, SHADE), box(W2 + 0.5, 0.1, D2 + 0.5, 0, top - 0.05, 0, SHADE)); // 벽 위 한 바퀴 띠 (옆·뒤 지붕 밑 틈 메움)
    parts.push(box(W2 + 0.6, 0.18, 2.1, 0, y0 + Hc + 0.09, fz + 0.15, MARB), box(W2 + 0.64, 0.22, 2.14, 0, y0 + Hc + 0.29, fz + 0.15, S >= 4 ? 0xf0e2b8 : MARB), box(W2 + 0.8, 0.1, 2.3, 0, y0 + Hc + 0.47, fz + 0.15, SHADE));
    for (let x = -W2 / 2 - 0.1; x <= W2 / 2 + 0.1; x += 0.5) {
      parts.push(box(0.14, 0.18, 0.03, x, y0 + Hc + 0.29, fz + 1.23, SHADE));
      if (x + 0.25 < W2 / 2 + 0.2) parts.push(paint(new THREE.CircleGeometry(0.05, 10).translate(x + 0.25, y0 + Hc + 0.29, fz + 1.225), S >= 3 ? GOLD : SHADE));
    }
    // 박공 지붕 (앞뒤 세모) · 금빛 월계관 부조 (가운데 암모나이트 문장)
    const t = [];
    gableRoof(t, D2 + 1.4, W2, top, rise, ROOF, ROOF_D, MARB, stone ? { lines: ROOF_D, step: 0.32 } : { lines: C.plankDark, alt: 0xb98a55, ridge: C.logDark, step: 0.34 });
    parts.push(...moved(t, { ry: Math.PI / 2, dz: 0.7 }));
    {
      const ry = top + rise * 0.36, rz = fz + 1.47, R = Math.min(0.32, rise * 0.34);
      for (let k = 0; k < 14; k++) { // 월계관: 잎이 둘레를 따라 두 줄
        const a = Math.PI * 0.62 + (k / 13) * Math.PI * 1.76;
        for (const d of [-0.04, 0.04]) parts.push(paint(new THREE.SphereGeometry(0.06, 6, 4).scale(1.7, 0.6, 0.4).rotateZ(a + Math.PI / 2 + d * 8).translate(Math.cos(a) * (R + d), ry + Math.sin(a) * (R + d) * 0.85, rz), GOLD));
      }
      parts.push(paint(new THREE.TorusGeometry(R * 0.42, R * 0.13, 6, 16).translate(0, ry, rz), GOLD), paint(new THREE.TorusGeometry(R * 0.2, R * 0.08, 6, 12).translate(0, ry, rz + 0.01), GOLD), ball(R * 0.08, 0, ry, rz + 0.02, GOLD));
      for (const s of [-1, 1]) parts.push(paint(new THREE.TorusGeometry(0.06, 0.02, 4, 8, Math.PI).rotateZ(s > 0 ? -0.3 : Math.PI + 0.3).translate(s * 0.08, ry - R * 0.95, rz), GOLD)); // 리본
      if (S >= 3) { // 박공 꼭대기·양 끝 금빛 장식 (아크로테리온)
        parts.push(cone(0.14, 0.4, 0, top + rise + 0.25, rz - 0.05, GOLD));
        for (const s of [-1, 1]) parts.push(cone(0.1, 0.3, s * (W2 / 2 + 0.35), top + 0.2, rz - 0.05, GOLD));
      }
    }
    // 문 위 글자판 자리 (금빛 테) · 문 양옆 청동 등
    parts.push(box(1.7, 0.32, 0.05, 0, y0 + 2.28, fz + 0.02, S >= 1 ? 0x2f3e5a : SHADE), box(1.8, 0.04, 0.06, 0, y0 + 2.45, fz + 0.03, GOLD), box(1.8, 0.04, 0.06, 0, y0 + 2.11, fz + 0.03, GOLD));
    for (let k = 0; k < 5; k++) parts.push(box(0.16, 0.12, 0.03, -0.5 + k * 0.25, y0 + 2.28, fz + 0.05, GOLD)); // 글자 대신 금빛 무늬
    if (S >= 1) {
      for (const [x, c] of [[-W2 / 2 + 0.75, 0x2f6fb0], [-1.25, 0x4f9a43], [1.25, 0xc89a4a], [W2 / 2 - 0.75, 0x7a4fb0]]) { // 전시 걸개 (해양 · 곤충 · 화석 · 특별전)
        if (Math.abs(x) > W2 / 2 - 0.4) continue;
        parts.push(box(0.5, 1.3, 0.03, x, y0 + 1.55, fz + 0.03, c), box(0.58, 0.05, 0.05, x, y0 + 2.22, fz + 0.04, GOLD), box(0.3, 0.3, 0.035, x, y0 + 1.7, fz + 0.045, 0xfaf4e4));
        parts.push(paint(new THREE.ConeGeometry(0.25, 0.2, 3).rotateZ(Math.PI).scale(1, 1, 0.1).translate(x, y0 + 0.82, fz + 0.03), c));
      }
      for (const s of [-1, 1]) { const x = s * (W2 / 2 + 0.3), z = fz + 2.05; parts.push(box(0.26, 0.2, 0.26, x, 0.58, z, SHADE), cyl(0.05, 1.3, x, 1.33, z, 0x5a4a32), box(0.22, 0.28, 0.22, x, 2.1, z, 0xffe8a8), cone(0.18, 0.16, x, 2.32, z, 0x5a4a32, 4)); }
    }
    if (S >= 2) { // 둥근 지붕: 원통 받침 (작은 창) · 반구 (금빛 갈빗대) · 꼭대기 작은 탑
      const R = Math.min(W2, D2) * 0.24, dz = -0.3, by = top + rise * 0.55;
      const domeC = S >= 4 ? GOLD : stone ? 0x86b8a8 : 0xb87a4a;
      parts.push(cyl(R * 1.05, 0.75, 0, by + 0.375, dz, MARB, { seg: 20 }), cyl(R * 1.12, 0.08, 0, by + 0.79, dz, SHADE, { seg: 20 }));
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; parts.push(box(0.12, 0.35, 0.03, Math.cos(a) * R * 1.06, by + 0.4, dz + Math.sin(a) * R * 1.06, 0x5a7c98, -a + Math.PI / 2)); }
      parts.push(paint(new THREE.SphereGeometry(R, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, by + 0.83, dz), domeC));
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; parts.push(paint(new THREE.TorusGeometry(R * 1.005, 0.025, 4, 12, Math.PI / 2).rotateY(-a).translate(0, by + 0.83, dz), S >= 4 ? 0xfff0b0 : GOLD)); }
      parts.push(cyl(0.16, 0.35, 0, by + 0.83 + R + 0.15, dz, MARB, { seg: 10 }), cone(0.2, 0.25, 0, by + 0.83 + R + 0.45, dz, domeC, 10), ball(0.08, 0, by + 0.83 + R + 0.64, dz, GOLD));
    }
    if (S >= 3) {
      for (const s of [-1, 1]) { // 지붕 양 끝 깃대·깃발
        const x = s * (W2 / 2 - 0.2), z = -D2 / 2 + 0.3, fy = top + 0.3;
        parts.push(cyl(0.035, 1.6, x, fy + 0.8, z, 0xd8d0c0), ball(0.06, x, fy + 1.62, z, GOLD), box(0.7, 0.42, 0.02, x + s * 0.36, fy + 1.3, z, s > 0 ? 0x2f6fb0 : 0xb0302e), box(0.12, 0.12, 0.025, x + s * 0.36, fy + 1.3, z, GOLD));
      }
      for (const s of [-1, 1]) { // 계단 양옆 받침돌 위 금빛 천구의
        const x = s * (W2 / 2 + 0.45), z = fz + 1.2, py = 0.48 + 0.7;
        parts.push(box(0.5, 0.7, 0.5, x, 0.48 + 0.35, z, MARB), box(0.58, 0.08, 0.58, x, py, z, SHADE), cyl(0.05, 0.15, x, py + 0.1, z, GOLD));
        for (const [rx, rz] of [[0, 0], [Math.PI / 2, 0], [0.5, 0.9]]) parts.push(paint(new THREE.TorusGeometry(0.2, 0.018, 4, 18).rotateX(rx).rotateZ(rz).translate(x, py + 0.38, z), GOLD));
        parts.push(ball(0.07, x, py + 0.38, z, 0x4f7fb0));
      }
    }
    wins = []; lamps = [-(W2 / 2 + 0.35), W2 / 2 + 0.35]; lampZ = fz + 1.6;
  }
  if (!stone) {
    if (lv >= 3) for (const x of wins) { // 나무 창 (통나무 창틀 · 십자 창살 · 덧문) · Lv4 창 아래 꽃상자
      woodWindow(parts, x, 1.35, front + 0.15, { shutters: shut });
      if (lv >= 4) flowerBox(parts, x, 0.78, front + 0.34);
    }
    if (lv >= 4) for (const x of lamps) lantern(parts, doorX + x, lampZ); // 문 옆 등불
  }
  return parts;
}

// 사육장·과수원 관리 건물 (울타리 옆, shared/world.js PLOTS 의 hut): 앞(+z) 가운데 문으로 들어간다 (shared/house.js RANCH_ROOM·ORCHARD_ROOM)
// 크기는 늘 같고 레벨마다 꾸밈이 는다. 사육장: 빨간 헛간 (꺾인 지붕 · 위 건초 다락 문과 도르래 들보) · 문 옆 건초 · Lv2 발바닥 간판 · Lv3 창 · Lv4 등불 · Lv5 우유통·꽃상자
//   과수원: 연두빛 통나무 오두막 (주황 박공지붕) · 문 옆 과일 상자 · Lv2 사과 간판 · Lv3 창 · Lv4 등불 · Lv5 사다리·바구니. 돌 시대는 판자 벽 + 기와
function hutParts(id, age, lv, W, D) {
  if (age >= 2) lv = 5;
  const parts = [], stone = age >= 2, wood = !stone;
  const bw = W - 1.4, bd = D - 1.4, H = 2.4, front = bd / 2;
  const t = [];
  if (id === 'ranch') {
    const RED = stone ? 0xc0473a : 0xa8503a, RED_D = stone ? 0xa03a30 : 0x8c4330, TRIM = 0xf4ead8;
    if (stone) plankWalls(parts, bw, bd, H, { wall: RED, line: RED_D, windows: false, door: false });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.4); logWalls(parts, bw, bd, H, { a: RED_D, b: RED, door: false }); }
    gambrelRoof(t, bd, bw, H, 1.7, stone ? C.tile : 0x6b4a32, stone ? C.tileDark : 0x5a3d28, RED, wood ? { lines: 0x5a3d28, alt: 0x7a5538, fillLine: RED_D } : {});
    parts.push(...moved(t, { ry: Math.PI / 2 }));
    // 큰 헛간 문: 흰 테 + 빨간 판 (두 짝)
    const dw = 1.5, dh = 1.9, z = front + 0.16;
    parts.push(box(dw + 0.2, dh + 0.12, 0.06, 0, 0.1 + dh / 2, z, TRIM), box(dw, dh, 0.07, 0, 0.1 + dh / 2, z + 0.02, RED_D), box(0.06, dh, 0.08, 0, 0.1 + dh / 2, z + 0.04, TRIM));
    // 위 건초 다락 문 (박공 벽) + 도르래 들보와 밧줄
    const ly = H + 0.75;
    parts.push(box(0.7, 0.6, 0.06, 0, ly, front + 0.1, TRIM), box(0.58, 0.48, 0.07, 0, ly, front + 0.12, 0x4e3322));
    parts.push(box(0.12, 0.12, 0.9, 0, H + 1.35, front + 0.4, C.logDark), cyl(0.07, 0.05, 0, H + 1.27, front + 0.78, C.stoneDark, { rx: Math.PI / 2, seg: 10 }), cyl(0.012, 0.9, 0, H + 0.85, front + 0.8, C.rope));
    // 문 왼쪽 건초 더미 (둘 + 위 하나) · 오른쪽 쇠스랑
    for (const [dx, dy] of [[-0.4, 0], [0.4, 0], [0, 1]]) {
      const x = -bw / 2 + 0.45 + dx * 0.9, y = 0.2 + dy * 0.38;
      parts.push(box(0.7, 0.38, 0.45, x, y, front + 0.55, C.thatch), box(0.03, 0.4, 0.47, x - 0.18, y, front + 0.55, C.thatchDark), box(0.03, 0.4, 0.47, x + 0.18, y, front + 0.55, C.thatchDark));
    }
    parts.push(cyl(0.025, 1.5, bw / 2 - 0.45, 0.8, front + 0.3, C.logDark, { rz: 0.12 }));
    for (const k of [-1, 0, 1]) parts.push(cyl(0.012, 0.28, bw / 2 - 0.36 + k * 0.06, 1.62, front + 0.3, C.stoneDark, { rz: 0.12 }));
    if (lv >= 2) { // 문 위 간판: 판자 + 발바닥
      const y = 0.1 + dh + 0.32, sz = front + 0.2;
      parts.push(box(1.0, 0.36, 0.06, 0, y, sz, C.plank), box(1.08, 0.05, 0.08, 0, y + 0.19, sz + 0.01, C.logDark), box(1.08, 0.05, 0.08, 0, y - 0.19, sz + 0.01, C.logDark));
      parts.push(ball(0.08, 0, y - 0.04, sz + 0.05, 0x6b4a2e));
      for (const dx of [-0.1, 0, 0.1]) parts.push(ball(0.035, dx, y + 0.08 - Math.abs(dx) * 0.4, sz + 0.05, 0x6b4a2e));
    }
    if (lv >= 3) for (const s of [-1, 1]) woodWindow(parts, s * (bw / 2 - 0.75), 1.4, front + 0.15, { shutters: wood }); // 문 양옆 창 (건초 위로)
    if (lv >= 5) { // 문 오른쪽 우유통 둘 · 창 아래 꽃상자
      for (const k of [0, 1]) { const x = bw / 2 - 0.25 - k * 0.38; parts.push(cyl(0.15, 0.5, x, 0.25, front + 0.75, 0xc9d1d8, { r2: 0.12, seg: 12 }), cyl(0.09, 0.08, x, 0.54, front + 0.75, 0x9aa3ad, { seg: 10 })); }
      flowerBox(parts, bw / 2 - 0.75, 0.78, front + 0.34, 0.8);
    }
  } else {
    const WALL_A = 0xa8b87a, WALL_B = 0xbfcd92, ROOF = stone ? C.tile : 0xd9823a, ROOF_D = stone ? C.tileDark : 0xbf6a2c;
    if (stone) plankWalls(parts, bw, bd, H, { wall: 0xe8dcb4, line: 0xcbbd92, windows: false });
    else { stoneBase(parts, bw + 0.5, bd + 0.5, 1.1); logWalls(parts, bw, bd, H, { a: WALL_A, b: WALL_B }); }
    gableRoof(t, bd, bw, H, 1.3, ROOF, ROOF_D, stone ? 0xe8dcb4 : WALL_B, wood ? { lines: ROOF_D, alt: 0xe8944a, ridge: 0x8a4a20, fillLine: WALL_A, step: 0.34 } : {});
    parts.push(...moved(t, { ry: Math.PI / 2 }));
    // 문 양옆 과일 상자 (사과 · 배)
    for (const s of [-1, 1]) {
      const x = s * 1.25;
      crate(parts, x, 0, front + 0.55, 0.6, 0.38, 0.45);
      for (let k = 0; k < 4; k++) fruit(parts, x - 0.18 + (k % 2) * 0.36 * (k > 1 ? 0.6 : 1) + (k > 1 ? 0.07 : 0), 0.44 + (k > 1 ? 0.07 : 0), front + 0.5 + (k % 2) * 0.1, s < 0 ? 'apple' : 'pear', k);
    }
    if (lv >= 2) { // 문 위 간판: 둥근 판 + 큰 사과와 잎
      const y = Math.min(H + 0.35, 2.75), sz = front + 0.12;
      parts.push(cyl(0.38, 0.06, 0, y, sz, C.plank, { rx: Math.PI / 2, seg: 18 }), cyl(0.42, 0.04, 0, y, sz - 0.02, C.logDark, { rx: Math.PI / 2, seg: 18 }));
      parts.push(ball(0.2, 0, y - 0.03, sz + 0.1, 0xd9443a), cyl(0.02, 0.1, 0, y + 0.2, sz + 0.1, C.logDark), paint(new THREE.SphereGeometry(0.08, 6, 4).scale(1.4, 0.5, 0.8).translate(0.09, y + 0.22, sz + 0.1), C.leaf));
    }
    if (lv >= 3) for (const s of [-1, 1]) woodWindow(parts, s * (bw / 2 - 0.75), 1.45, front + 0.15, { shutters: wood });
    if (lv >= 5) { ladder(parts, bw / 2 + 0.35, 0.3, 2.2, 0.3, Math.PI / 2); parts.push(cyl(0.2, 0.22, -bw / 2 - 0.15, 0.11, front - 0.2, 0xa77c4a, { r2: 0.25, seg: 10 })); }
  }
  if (wood && lv >= 4) for (const x of [-0.95, 0.95]) lantern(parts, x * (id === 'ranch' ? 1 : 1.95), front + 0.5);
  return parts;
}

// 공사 중인 모습: 터 다지기 (흙바닥) · 뼈대 (기둥과 들보) · 이미 지은 건물을 올리는 중이면 비계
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
  return parts;
}

// 새 다리: 강 남쪽 둑의 터 x 에서 강을 건넌다 (가운데 다리와 같은 폭)
// lv: 나무 시대 다리 레벨 (Lv1 발판·다리 · Lv2 난간 · Lv3 난간 기둥 · Lv4 양 끝 등불 · Lv5 꽃상자)
function bridge(x, age, step, built, lv = 5) {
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
    for (let k = 0; k * 0.3 < len; k++) {
      const z = zc - len / 2 + 0.15 + k * 0.3;
      parts.push(cyl(0.15, w, x, 0.12, z, k % 2 ? C.log : C.logDark, { rz: Math.PI / 2 }));
      for (const s of [-1, 1]) parts.push(cyl(0.12, 0.03, x + s * (w / 2 + 0.005), 0.12, z, C.logEnd, { rz: Math.PI / 2 })); // 발판 통나무 끝 나이테
    }
    if (lv >= 2) for (const s of [-1, 1]) { // 난간 통나무 + 양 끝 나이테
      parts.push(cyl(0.07, len, x + s * (w / 2 - 0.08), 0.7, zc, C.log, { rx: Math.PI / 2 }));
      for (const e of [-1, 1]) parts.push(cyl(0.06, 0.03, x + s * (w / 2 - 0.08), 0.7, zc + e * (len / 2 + 0.01), C.logEnd, { rx: Math.PI / 2 }));
    }
    if (lv >= 3) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = zc - len / 2 + 0.3 + k * ((len - 0.6) / 3); parts.push(cyl(0.07, 0.65, x + s * (w / 2 - 0.08), 0.4, z, C.logDark), cyl(0.085, 0.06, x + s * (w / 2 - 0.08), 0.7, z, C.rope)); } // 난간 기둥 · 묶은 밧줄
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
// 건물 레벨로 보여 준다: Lv0 빈 터(재료를 내기 시작하면 흙바닥) · Lv1~5 통나무 건물 (레벨마다 자람, 올리는 중이면 옆에 재료 더미)
// · Lv6~10 판자·돌블록 건물 (Lv5 → Lv6 을 올리는 중이면 통나무 건물 둘레에 비계, Lv6 부터는 재료가 들어오는 동안 비계)
function siteParts(p, v) {
  const done = builtAge(v, p.id);
  const lv = buildLevel(v, p.id);
  const st = siteStep(v, p.id);
  const started = st && v.open.includes(p.id) && Object.keys(st.got).length > 0; // 이번 단계에 재료가 들어오는 중
  if (BRIDGE_PLOTS.includes(p.id)) return bridge(p.x, st?.age ?? done, !done && !lv && started ? 2 : 0, done || (lv >= 1 ? 1 : 0), lv || 5); // 다리는 Lv1 부터 건넌다
  const plain = ['board', 'orchard', 'ranch', 'dock', 'lighthouse'].includes(p.id); // 뼈대 없이 바로 서는 것
  FX = [];
  const parts = placed(plotBody(p), (W, D) => { // 카페: 앞 테라스 몫을 뺀 자리에 건물
    const shown = lv > WOOD_LEVELS ? 2 : lv >= 1 ? 1 : 0; // Lv1 부터 건물이 제 모습으로 선다 (레벨에 따라 building 이 키우고 꾸민다)
    const parts = shown ? building(p.id, shown, W, D, Math.min(lv, WOOD_LEVELS)) : [];
    if (done >= 1 && st && st.age >= 2 && started) parts.push(...construction(st.age, st.s >= 2 ? 2 : 1, W, D, true)); // 돌 시대 레벨을 올리는 중: 비계
    else if (!shown && started && !plain) parts.push(...construction(1, 1, W, D, false)); // Lv0 에서 재료가 들어오는 중: 흙바닥
    return parts;
  });
  if (p.deck && lv >= 1) parts.push(...cafeTerrace(Math.min(lv, WOOD_LEVELS), lv > WOOD_LEVELS));
  if (p.hut && lv >= 1) parts.push(...placed({ ...p.hut, door: p.door }, (W, D) => hutParts(p.id, lv > WOOD_LEVELS ? 2 : 1, Math.min(lv, WOOD_LEVELS), W, D))); // 울타리 옆 관리 건물
  // 불·연기 자리도 건물과 똑같이 돌리고 옮긴다 (placed)
  const r = faceRot(p.door), c = Math.cos(r), sn = Math.sin(r), b = plotBody(p);
  parts.fx = FX.map((f) => ({ ...f, x: b.x + f.x * c + f.z * sn, z: b.z - f.x * sn + f.z * c }));
  FX = null;
  return parts;
}

// 아래 둘(bridgeSketch·buildingWithFx)은 건물 시안 화면(client/buildings.html)이 쓴다
export { logWalls, gableRoof, moved, woodWindow, barrel }; // 용병 사무소(mercs.js)도 같은 통나무집 부품을 쓴다
// 시안 화면용: 다리 모양을 (0, 0) 가운데로 옮겨서 (강 위 실제 자리가 아니라)
export function bridgeSketch(id, lv) {
  const x = bridgeX(id), zc = riverCenterZ(x);
  return bridge(x, 1, 0, 1, lv).map((g) => g.translate(-x, 0, -zc));
}
// 시안 화면용: 건물 모양과 불·연기 자리 (터 기준 좌표)를 함께
export function buildingWithFx(id, age, W, D, lv) {
  FX = [];
  const parts = building(id, age, W, D, lv);
  const list = FX;
  FX = null;
  return { parts, fx: list };
}

export function createBuildSites(scene) {
  const group = new THREE.Group();
  scene.add(group);
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  const meshes = new Map(); // 건물 id → { key, mesh }
  const mats = new Map(); // 건물 id → 밤에 창 불이 켜지는 재질 (불 세기는 setLights 가 정한다)
  const matOf = (id) => { if (!mats.has(id)) mats.set(id, litToon()); return mats.get(id); };
  return {
    // 매 장면: 어두운 정도(dark 0~1)와 하루 자리(tod)로 건물마다 창 불을 켜고 끈다 (영업시간 HOURS 밖이면 꺼짐, 스르르)
    setLights(tod, dark, dt) {
      for (const [id, m] of mats) {
        const want = HOURS[id] && openAt(HOURS[id], tod) ? dark : 0;
        const lit = m.userData.lit;
        lit.value += Math.max(-dt * 0.8, Math.min(dt * 0.8, want - lit.value));
      }
    },
    // 서버 상태가 바뀌면: 모습이 달라진 터만 다시 만든다
    update(v) {
      for (const p of PLOTS) {
        const st = siteStep(v, p.id);
        const key = `${builtAge(v, p.id)}|${buildLevel(v, p.id)}|${st?.age}|${st?.s}|${v.open.includes(p.id)}|${st ? Object.keys(st.got).length > 0 : 0}|${p.id === 'museum' ? museumStage(v.museum) : 0}`;
        if (p.id === 'museum') MUSEUM_STAGE = museumStage(v.museum);
        const old = meshes.get(p.id);
        if (old?.key === key) continue;
        if (old?.mesh) { group.remove(old.mesh); old.mesh.geometry.dispose(); }
        if (old?.fx) { group.remove(old.fx); old.fx.userData.dispose(); }
        const parts = siteParts(p, v);
        let mesh = null;
        if (parts.length) {
          const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
          mesh = addOutline(new THREE.Mesh(geo, matOf(p.id)), 0.025);
          group.add(mesh);
        }
        const fxg = parts.fx?.length ? makeFx(parts.fx) : null; // 움직이는 불·연기
        if (fxg) group.add(fxg);
        if (mesh) mesh.geometry.computeBoundingBox();
        const top = mesh ? mesh.geometry.boundingBox.max.y : null; // 이름표 높이: 건물 꼭대기
        meshes.set(p.id, { key, mesh, fx: fxg, top, perches: mesh ? roofPerches(p, mesh) : [] });
      }
      for (const b of PLAN_BRIDGES) { // 짓는 터 없이 길과 함께 놓이는 다리 (해안 다리)
        const up = buildLevel(v, 'townhall') >= b.lv;
        if (up && !meshes.has(b.id)) {
          const mesh = addOutline(new THREE.Mesh(mergeGeometries(bridge(b.x, 2, 0, 2).map((g) => (g.index ? g.toNonIndexed() : g))), matOf(b.id)), 0.025);
          group.add(mesh);
          meshes.set(b.id, { mesh, top: null, perches: [] });
        }
        if (meshes.has(b.id)) meshes.get(b.id).mesh.visible = up;
      }
      perchList = [...meshes.values()].flatMap((m) => m.perches);
    },
    // 새(구구·짹짹이·깍깍이)가 날아가 앉을 만한 건물 지붕 꼭대기 언저리 [{ x, y, z }] (땅이 둥글게 내려가는 건 부르는 쪽에서 뺀다)
    perches: () => perchList,
    top: (id) => meshes.get(id)?.top ?? null, // 건물 꼭대기 높이 (건물이 없으면 null)
  };
}
let perchList = [];
// 건물 지붕 위 앉을 자리: 터 위를 고르게 위에서 아래로 쏘아 가장 높은 곳부터, 서로 1.5m 넘게 떨어진 자리를 3군데까지
// 공사 중인 낮은 비계·울타리는 빼려고 1.6m 보다 높은 곳만 · 건물 모양이 바뀔 때(레벨·시대)만 다시 잰다
// (three.js Raycaster 로 36번 쏘면 쏠 때마다 삼각형을 다 훑어, 다 지은 마을에서 0.26초였다: 삼각형을 한 번만 훑으며 그 밑에 드는 자리의 가장 높은 면을 적는다)
const PERCH_MIN_Y = 1.6;
function roofPerches(p, mesh) {
  const N = 6, P = mesh.geometry.attributes.position.array; // 번호 없는 삼각형 (createBuildSites update)
  const x0 = p.x + (0.5 / N - 0.5) * p.w, z0 = p.z + (0.5 / N - 0.5) * p.d, dx = p.w / N, dz = p.d / N;
  const top = new Float64Array(N * N).fill(-Infinity), flat = new Float64Array(N * N);
  for (let t = 0; t < P.length; t += 9) {
    const ax = P[t], ay = P[t + 1], az = P[t + 2], ux = P[t + 3] - ax, uy = P[t + 4] - ay, uz = P[t + 5] - az, wx = P[t + 6] - ax, wy = P[t + 7] - ay, wz = P[t + 8] - az;
    const ny = uz * wx - ux * wz;
    if (!(ny > 0)) continue; // 위에서 보이는 면만
    const i1 = Math.min(N - 1, Math.floor((ax + Math.max(0, ux, wx) - x0) / dx)), j1 = Math.min(N - 1, Math.floor((az + Math.max(0, uz, wz) - z0) / dz));
    for (let i = Math.max(0, Math.ceil((ax + Math.min(0, ux, wx) - x0) / dx)); i <= i1; i++) for (let j = Math.max(0, Math.ceil((az + Math.min(0, uz, wz) - z0) / dz)); j <= j1; j++) {
      const qx = x0 + i * dx - ax, qz = z0 + j * dz - az, u = (qz * wx - qx * wz) / ny, w = (uz * qx - ux * qz) / ny;
      if (u < 0 || w < 0 || u + w > 1) continue;
      const y = Math.round((ay + u * uy + w * wy) * 1e5) / 1e5, k = i * N + j; // 반올림: 평평한 지붕에서 높이가 같은 자리끼리 차례가 흔들리지 않게
      if (y > top[k]) { top[k] = y; flat[k] = ny / Math.hypot(uy * wz - uz * wy, ny, ux * wy - uy * wx); }
    }
  }
  const hits = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (top[i * N + j] > PERCH_MIN_Y && flat[i * N + j] > 0.35) hits.push({ x: x0 + i * dx, y: top[i * N + j], z: z0 + j * dz }); // 벽처럼 선 면은 빼고
  hits.sort((a, b) => b.y - a.y);
  const out = [];
  for (const h of hits) if (out.length < 3 && out.every((o) => Math.hypot(o.x - h.x, o.z - h.z) > 1.5)) out.push(h);
  return out;
}

// ── 공사 창 ──
// 가방(bag: Map 물건 id → 개수)에서 묶음마다 몇 개 있는지 세어, 낼 수 있는 버튼을 보여 준다
// 레벨마다 열리는 것 다섯 줄 (✔ 열림 · ▶ 다음 레벨에 열림). '(준비 중)' 은 레벨이 되어도 아직 게임에 없으니 ✔ 를 붙이지 않고 흐리게 둔다 (게시판 창도 같이 쓴다)
export const isSoon = (t) => t.includes('(준비 중)');
export const goalRows = (opens, from, lv) => opens.slice(from, from + WOOD_LEVELS).map((t, j) => {
  const i = from + j, ok = i < lv && !isSoon(t);
  return `<li class="${ok ? 'ok' : isSoon(t) ? 'soon' : ''}">${ok ? '✔' : i === lv ? '▶' : '○'} Lv${i + 1} ${t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</li>`;
}).join('');
export function renderBuildPanel(el, { v, id, bag, money = 0, send }) {
  const b = BUILDINGS[id];
  const done = builtAge(v, id);
  const st = siteStep(v, id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lv = buildLevel(v, id);
  let h = `<h3>${b.name} <small>${!st ? `Lv${lv} 완성` : lv ? `Lv${lv}` : '빈 터'}</small></h3>`;
  // 레벨마다 열리는 것 (✔ 열림 · ▶ 다음 레벨에 열림). 지금 시대 다섯 개만 (Lv6 부터는 Lv6~10)
  const opens = opensOf(id);
  const from = lv >= WOOD_LEVELS && opens.length > WOOD_LEVELS ? WOOD_LEVELS : 0;
  if (opens.length) h += `<ul class="build-goal">${goalRows(opens, from, lv)}</ul>`;
  if (done) h += `<p class="inv-help">지금 모습: ${esc(b.ages[lv > WOOD_LEVELS ? 1 : 0].look)}</p>`;
  if (!st) h += `<p class="build-note">다 지었어요! Lv${lv}이 가장 높은 레벨이에요.</p>`;
  else if (!v.open.includes(id)) h += '<p class="build-note">아직 시작할 수 없는 공사예요.<br>선생님이 열어 주시면 지을 수 있어요.</p>';
  else if (!canBuild(v, id)) {
    h += `<p class="build-note">다음은 Lv${lv + 1} ${esc(b.ages[st.age - 1].look)}.<br>${esc(waitText(v, id))}</p>`;
  } else {
    h += `<p class="build-step">${st.age >= 2 ? `${ageOf(st.age).name} ` : ''}<b>${esc(b.ages[st.age - 1].look)}</b></p><div class="build-steps">`
      + stepNames(st.age, id).map((n, i) => `<span class="${i < st.s ? 'done' : i === st.s ? 'now' : ''}">${i < st.s ? '✔ ' : ''}${n}</span>`).join('') + '</div>';
    for (const [m, need] of Object.entries(st.need)) {
      const got = Math.min(need, st.got[m] ?? 0);
      const coin = m === 'coin'; // 돈은 가방이 아니라 가진 C 에서 낸다
      const have = coin ? money : countMat(bag, m);
      const full = got >= need;
      h += `<div class="build-mat${full ? ' full' : ''}"><div class="nm">${coin ? '돈' : MATS[m].name} <small>${got} / ${need}${coin ? '원' : ''}</small> <span class="have">${coin ? `가진 돈 ${have}원` : `가방 ${have}`}</span></div>`
        + `<div class="bar"><i style="width:${(got / need) * 100}%"></i></div>`
        + (full ? '' : `<div class="btns">${(coin ? [10, 100] : [1, 10]).map((n) => `<button type="button" data-m="${m}" data-n="${n}" ${have ? '' : 'disabled'}>${n}${coin ? '원' : '개'}</button>`).join('')}`
          + `<button type="button" data-m="${m}" data-n="999" ${have ? '' : 'disabled'}>전부</button></div>`)
        + '</div>';
    }
    h += '<p class="inv-help">재료 1개를 낼 때마다 경험치 ' + XP.give + '!<br>' + (st.age >= 2 ? 'Lv6부터는 깊은 숲 재료만 써요.<br>판자·돌블록은 작업장에서 다듬어요.' : st.need.wood ? '\'목재\'는 어떤 나무에서 얻은 것이든 괜찮아요.' : '이름에 적힌 나무·돌만 낼 수 있어요.<br>참나무는 잎이 둥근 나무, 소나무는 뾰족한 나무예요.')
      + (st.need.coin ? '<br>공사에는 돈도 들어요.<br>모은 물건을 상점에 팔아 벌어요.' : '') + '</p>';
  }
  // 작업장: 깊은 숲 재료 다듬기 (작업장 Lv1 부터, 숲 목재·숲 돌이 있으면)
  if (id === 'smithy' && lv >= 1) {
    h += '<h4>숲 재료 다듬기</h4>';
    for (const c of CRAFTED) {
      const [[src, per]] = Object.entries(MATS[c.id].from);
      const have = countMat(bag, src);
      h += `<div class="build-mat"><div class="nm">${MATS[src].name} ${per} → ${c.name} 1 <span class="have">가방 ${MATS[src].name} ${have} · ${c.name} ${bag.get(c.id) ?? 0}</span></div>`
        + `<div class="btns">${[1, 10].map((n) => `<button type="button" data-c="${c.id}" data-n="${n}" ${have >= per ? '' : 'disabled'}>${n}개</button>`).join('')}</div>`
        + '</div>';
    }
    h += '<p class="inv-help">숲 목재(숲 참나무·전나무)와 숲 돌(이끼 돌·푸른 빛돌)은<br>깊은 숲에서 베고 캐서 얻어요.</p>';
  }
  // 사육장: 지금 기르는 몬스터
  if (id === 'ranch') {
    const pets = v.ranch ?? [];
    h += `<h4>기르는 몬스터 ${pets.length} / ${ranchMax(lv)}</h4>`
      + (pets.length ? `<p class="build-thanks">${pets.map(([k, l, who]) => `${esc(MONSTERS[k]?.name ?? k)} Lv${l} <small>${esc(who)}</small>`).join(' · ')}</p>` : '')
      + `<p class="inv-help"><b>나무 그물</b>(작업대)을 던져 몬스터를 잡아요.<br>체력이 절반 아래일 때 던져요.<br>체력이 적고 레벨이 낮을수록 잘 잡혀요.<br>`
      + (lv ? `잡은 몬스터는 울타리 옆이나 관리소 안에서<br>가방(I)의 몬스터를 눌러 풀어 줘요.<br>기를 수 있는 몬스터: ${ranchKinds(lv).map((k) => MONSTERS[k].name).join('·')}` : '사육장이 Lv1 이 되면 잡은 몬스터를 풀어 줄 수 있어요') + '</p>';
  }
  const thanks = Object.entries(v.thanks?.[id] ?? {}).sort((x, y) => y[1] - x[1]).slice(0, 5);
  if (thanks.length) h += `<h4>고마운 친구들</h4><p class="build-thanks">${thanks.map(([n, k]) => `${esc(n)} <small>${k}</small>`).join(' · ')}</p>`;
  el.innerHTML = h;
  for (const btn of el.querySelectorAll('button[data-m]')) btn.onclick = () => send('give', [id, btn.dataset.m, Number(btn.dataset.n)]);
  for (const btn of el.querySelectorAll('button[data-c]')) btn.onclick = () => send('craft', [btn.dataset.c, Number(btn.dataset.n)]);
}

// 가장 가까운 공사 표지판 (BUILD_REACH 안): 건물 id 또는 null
export function nearSite(x, z) {
  let best = null;
  let bd = BUILD_REACH;
  for (const p of PLOTS) {
    if (SIGNS_GONE.has(p.id)) continue; // 치운 표지판: 건물 안에서 키운다
    const g = signOf(p.id);
    const d = Math.hypot(x - g.x, z - g.z);
    if (d < bd) { bd = d; best = p.id; }
  }
  return best;
}

// ── 우리반 진행상황 (오른쪽 위): 건물마다 지금 단계와 이번 단계 재료가 얼마나 모였는지 ──
// 다 지은 건물은 맨 아래에 이름만 접어 둔다 (지금 도울 수 있는 공사가 먼저 보이게)
let doneOpen = false; // 펼쳐 두었나 (소식이 와서 다시 그려도 그대로)
export function renderProgress(el, v) {
  const done = [];
  const rows = Object.entries(BUILDINGS).map(([id, b]) => {
    const lv = buildLevel(v, id);
    const st = siteStep(v, id);
    if (!st) { done.push(`<span>${b.name} Lv${lv}</span>`); return ''; }
    const state = lv ? `Lv${lv}` : '빈 터';
    let need = 0;
    let got = 0;
    for (const [m, n] of Object.entries(st.need ?? {})) { if (m === 'coin') continue; need += n; got += Math.min(n, st.got[m] ?? 0); }
    const note = !v.open.includes(id) ? '아직 못 지어요' : `${stepNames(st.age, id)[st.s]} 재료 ${got}/${need}`;
    const pct = need ? (got / need) * 100 : 0;
    return `<li><div class="nm"><b>${b.name}</b> <small>${state}</small><span>${note}</span></div><div class="bar"><i style="width:${pct}%"></i></div></li>`;
  });
  const left = rows.join('');
  el.innerHTML = (left ? `<ul>${left}</ul>` : '<p class="inv-help">지금은 할 공사가 없어요. 모두 다 지었어요!</p>')
    + (done.length ? `<details class="done-fold"${doneOpen ? ' open' : ''}><summary>다 지은 건물 ${done.length}</summary><div class="chips have">${done.join('')}</div></details>` : '');
  const d = el.querySelector('.done-fold');
  if (d) d.ontoggle = () => { doneOpen = d.open; };
}
