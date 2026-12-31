// 고품질 마을 주민 캐릭터 (모두 코드로 생성: 회전체 + 변형 구 + 캔버스 텍스처)
// 키 약 1.0, 약 2.6등신. 정면은 +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  aoGradient, liveTexture, drawFace, drawEye, hairTexture, clothTexture, clothBump,
  plaidTexture, patternTexture, soleBump, shade, logoTexture, canvasTexture, FACE,
} from './textures.js';
import { ACTIONS, ARM_REST, createAnimator } from './actions.js';
import './great-actions.js'; // 대검사 대검 동작 (ACTIONS 에 더한다)
import './cross-actions.js'; // 석궁수 석궁 동작 (ACTIONS 에 더한다)
import './ninja-actions.js'; // 닌자 표창 던지기·닌자 뛰기 (ACTIONS 에 더한다)
import './staff-actions.js'; // 사제 십장 3타
import './mace-rush-actions.js'; // 성전사 응징의 돌격
import './mace-actions.js'; // 성전사 메이스 3타 · 심판의 일격
import './healer-actions.js'; // 힐러 십자가 내려찍기 (ACTIONS 에 더한다)
import './harp-actions.js'; // 음유시인 하프 안기·튕기기 (ACTIONS 에 더한다)
import './assassin-actions.js'; // 어쌔신 나이프 찌르기 (ACTIONS 에 더한다)
import './flame-actions.js'; // 화염술사 불꽃 폭발 (ACTIONS 에 더한다)
import './frost-actions.js'; // 빙결술사 아이스스톰 (ACTIONS 에 더한다)
import './storm-actions.js'; // 전격술사 방전 (ACTIONS 에 더한다)
import './hunt-actions.js'; // 사냥꾼 덫 설치 동작 (ACTIONS 에 더한다)
import './work-actions.js'; // 고양이 NPC 가 건물에서 일하는 동작 (ACTIONS 에 더한다)
import { makeTrap } from '../trap-model.js';
import { holdCharge } from '../boom-charge.js';
import { EQUIPMENT, attachEquipment, disposeEquipment, updateEquipment, straightenWrists, linkArms } from './equipment.js';
import { resolveArmCollision } from './collision.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// 후드 모자 껍질 캐시 (buildBody hooded): 모자 모양은 상의 겉면과 상수만으로 정해진다. 같은 몸·같은 옷이면 64×64 격자 펴기를 다시 하지 않는다
// (매번 하면 후드티·우비 한 명 만드는 데 다른 옷의 10배: 2026-12-14 측정 PC 170ms · 태블릿 약 0.8초)
const HOOD_SHELL = new Map();
const floatKey = (a) => { const u = new Uint32Array(a.buffer, a.byteOffset, a.length); let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); return `${a.length}:${h >>> 0}`; };

// ───────────── 머리 모양: 볼살이 아래로 처진 가로로 넓은 둥근 사각 구 ─────────────
export const HEAD_R = 0.2;

export function dir(phi, th, out = V()) {
  return out.set(Math.sin(th) * Math.sin(phi), Math.cos(th), Math.sin(th) * Math.cos(phi));
}

export function headShape(n, out = V()) {
  // 정면 윤곽은 참고 사진(짧은 머리 정면) 윤곽의 높이별 폭에 맞춘 값이다:
  // 가로·세로가 거의 같고, 정수리는 둥글게 차오르며, 볼 아래에서 턱까지 둥글게 모인다.
  // 얼굴 앞면은 넓고 평평하게(비스듬히 봐도 먼 쪽 눈이 윤곽 끝에 보이게), 뒤통수는 공처럼 둥글게
  const lower = Math.max(0, -n.y);
  const p = 2.8;
  const q = 2 + 1.2 * Math.min(1, Math.max(0, n.z) * 1.6); // 앞쪽만 깊이 방향 지수를 키워 얼굴을 평평하게
  const k = ((Math.abs(n.x) ** p + Math.abs(n.y) ** p) ** (q / p) + Math.abs(n.z) ** q) ** (1 / q);
  out.copy(n).divideScalar(k).lerp(n, 0.2);
  out.x *= 0.94;
  out.y *= 0.95;
  out.z *= 0.93;
  // 아래 볼살: 입~턱 높이의 얼굴 앞쪽이 앞으로 도톰하게 나와 턱이 둥글게 받쳐진다
  const jowl = gauss(n.y + 0.55, 0.38) * Math.max(0, n.z) * (1 - 0.5 * lower * lower);
  out.z *= 1 + 0.15 * jowl;
  return out.multiplyScalar(HEAD_R);
}

const surf = (phi, th, scale = 1) => headShape(dir(phi, th)).multiplyScalar(scale);

function surfNormal(phi, th, scale = 1) {
  const e = 0.002;
  const a = surf(phi + e, th, scale).sub(surf(phi - e, th, scale));
  const b = surf(phi, th + e, scale).sub(surf(phi, th - e, scale));
  return b.cross(a).normalize();
}

// 곡면 칸 수 배율: 마을처럼 멀리서 여럿이 보일 때는 낮춰 삼각형을 줄인다 (몸을 만들 때마다 createVillager 가 정한다)
let SEG = 1;

// 방위각·극각 격자로 곡면 만들기 (가장자리가 계단 없이 매끈함)
function shellGrid(nPhi, nT, thetaMax, point, { phiMin = -PI, phiMax = PI } = {}) {
  nPhi = Math.round(nPhi * SEG);
  nT = Math.max(2, Math.round(nT * SEG));
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= nPhi; i++) {
    const phi = phiMin + ((phiMax - phiMin) * i) / nPhi;
    const tm = thetaMax(phi);
    for (let j = 0; j <= nT; j++) {
      const t = j / nT;
      const p = point(phi, t * tm, t);
      pos.push(p.x, p.y, p.z);
      uv.push(i / nPhi, 1 - t);
    }
  }
  for (let i = 0; i < nPhi; i++) {
    for (let j = 0; j < nT; j++) {
      const a = i * (nT + 1) + j;
      const b = (i + 1) * (nT + 1) + j;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 얼굴 위에 딱 붙는 곡면 조각 (눈 등). 가운데가 살짝 볼록.
function facePatch(phiC, thC, dPhi, dTh, { lift = 0.0025, bulge = 0.006, flipU = false, n = 20 } = {}) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let a = 0; a <= n; a++) {
    for (let b = 0; b <= n; b++) {
      const s = a / n;
      const t = b / n;
      const phi = phiC + (s - 0.5) * 2 * dPhi;
      const th = thC + (t - 0.5) * 2 * dTh;
      const e = (1 - (2 * s - 1) ** 2) * (1 - (2 * t - 1) ** 2);
      const p = surf(phi, th).addScaledVector(surfNormal(phi, th), lift + bulge * e);
      pos.push(p.x, p.y, p.z);
      uv.push(flipU ? 1 - s : s, 1 - t);
    }
  }
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      const i0 = a * (n + 1) + b;
      const i1 = (a + 1) * (n + 1) + b;
      idx.push(i0, i0 + 1, i1, i1, i0 + 1, i1 + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 회전체 (위→아래 순서의 [반지름, 높이] 목록). 이음매는 뒤쪽, 정면은 u=0.5
function lathe(points, segs = 40, zScale = 1) {
  // 입력은 위→아래 순서. 바깥을 향하도록 아래→위로 뒤집는다 (텍스처 v도 위=위가 됨)
  const pts = [...points].reverse().map(([r, y]) => new THREE.Vector2(r, y));
  // 둘레는 최소 48칸: 소매·바짓단 같은 둥근 테두리에 각진 면이 보이지 않게
  const g = new THREE.LatheGeometry(pts, Math.round(Math.max(segs, 48) * SEG), PI, PI * 2);
  if (zScale !== 1) g.scale(1, 1, zScale);
  g.computeVertexNormals();
  return g;
}

function ellipsoid(rx, ry, rz, segs = 32) {
  const n = Math.round(Math.max(segs, 32) * SEG);
  return new THREE.SphereGeometry(1, n, Math.round(Math.max(24, n * 0.7 / SEG) * SEG)).scale(rx, ry, rz);
}

// ───────────── 재질 ─────────────
// 피부: 보송한 솜털 광(sheen)으로 혈색 있게
// 몸 모든 부위가 함께 쓰는 살색 바탕 (그늘은 조명·툰 명암이 맡는다)
const flatSkin = (skin) => aoGradient('skinFlat', skin, [[0, 1], [1, 1]]);
function skinMat(map) {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(0xffd5c2), sheenRoughness: 0.8,
  });
}
// 천(코튼): 거칠지만 결 방향으로 포근하게 번지는 sheen
function clothMat(map, bumpMap, { roughness = 0.85, bumpScale = 1.2 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    map, bumpMap, bumpScale, roughness, metalness: 0, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xffffff),
  });
  m.userData.soft = true; // 툰으로 바꿀 때 명암을 칸 없이 부드럽게 (toon.js softGradient)
  return m;
}

// 살 위에 옷을 그려 칠한다 (입체로 덧대지 않는 그림 옷): mask 는 조각 자기 좌표 p 로 shirt(옷 자리)·band(시보리 띠) 0~1 을 정하는 GLSL.
// 툰 재질로 바뀌어도 같은 칠이 옮겨 간다 (toon.js toonOf)
function paintWear(mat, mask, top, band) {
  mat.userData.paint = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWearTop = { value: new THREE.Color(top) };
    sh.uniforms.uWearBand = { value: new THREE.Color(band) };
    sh.vertexShader = 'varying vec3 vWearP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWearP = position;');
    sh.fragmentShader = 'uniform vec3 uWearTop; uniform vec3 uWearBand; varying vec3 vWearP;\n' + sh.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>
{ vec3 p = vWearP; float shirt = 1.0; float band = 0.0; ${mask}
 diffuseColor.rgb = mix(diffuseColor.rgb, mix(uWearTop, uWearBand, band), shirt); }`);
  };
  mat.customProgramCacheKey = () => `wear${mask}${top}${band}`;
  return mat;
}
// 그림 티 몸통: 목 밑동에서 앞으로 둥글게 파인 목둘레선, 그 바로 아래 시보리 띠
const WEAR_TORSO = `float fr = max(p.z, 0.0) / max(length(p.xz), 1e-4);
  float edge = 0.204 - 0.017 * fr * fr;
  shirt = 1.0 - smoothstep(edge - 0.0005, edge + 0.0005, p.y);
  band = smoothstep(edge - 0.0075, edge - 0.0065, p.y);`;
// 그림 티 팔: 반팔 끝까지 옷, 소매 끝에 시보리 띠
const WEAR_ARM = (len) => `shirt = smoothstep(${(-len - 0.0005).toFixed(4)}, ${(-len + 0.0005).toFixed(4)}, p.y);
  band = 1.0 - smoothstep(${(-len + 0.0055).toFixed(4)}, ${(-len + 0.0065).toFixed(4)}, p.y);`;

// 몸통 축(y축)에서 바깥으로 본 메시 겉면 반지름 지도: 삼각형마다 (각도, 높이) 격자에 래스터화해 가장 바깥 반지름을 남긴다.
// 각도 th 는 등 가운데(-z)가 0, +x 쪽이 +. (th, y) → 그 방향 겉면 반지름, 메시가 없는 자리는 null.
// 칸이 작을수록 매끈하다 (각도 0.01rad ≈ 0.8mm, 높이 1mm: 어깨 윗면처럼 눕은 곳은 높이가 조금만 달라도 반지름이 크게 바뀐다)
function radialSurface(geo, y0 = 0.06, y1 = 0.3, dth = 0.01, dy = 0.001, thMax = 3.1) {
  const W = Math.ceil((2 * thMax) / dth) + 1, H = Math.ceil((y1 - y0) / dy) + 1;
  const rs = new Float32Array(W * H).fill(-1);
  const p = geo.attributes.position, ix = geo.index;
  const n = ix ? ix.count : p.count;
  const pt = (k) => [Math.atan2(p.getX(k), -p.getZ(k)), p.getY(k), Math.hypot(p.getX(k), p.getZ(k))];
  for (let t = 0; t < n; t += 3) {
    const [[ax, ay, ar], [bx, by, br], [cx, cy, cr]] = [0, 1, 2].map((k) => pt(ix ? ix.getX(t + k) : t + k));
    if (Math.max(ax, bx, cx) - Math.min(ax, bx, cx) > 1) continue; // 앞쪽에서 각도가 ±π 로 넘어가는 삼각형
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(d) < 1e-14) continue;
    // 한 칸 넓혀 훑고, 삼각형 밖 칸은 가장 가까운 쪽으로 눌러 담는다: 목에서 어깨로 넘어가는 눕은 면은
    // (각도, 높이)로 펴면 높이 폭이 칸보다 얇아 어느 칸에도 안 걸리고 빠진다
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) + thMax) / dth)), i1 = Math.min(W - 1, Math.ceil((Math.max(ax, bx, cx) + thMax) / dth));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / dy)), j1 = Math.min(H - 1, Math.ceil((Math.max(ay, by, cy) - y0) / dy));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = -thMax + i * dth, y = y0 + j * dy;
      let u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d, w = 1 - u - v;
      if (Math.min(u, v, w) < -1e-6) { u = Math.max(u, 0); v = Math.max(v, 0); w = Math.max(w, 0); const sum = u + v + w; u /= sum; v /= sum; w /= sum; }
      const r = u * ar + v * br + w * cr;
      if (r > rs[j * W + i]) rs[j * W + i] = r;
    }
  }
  return (th, y) => {
    const fx = (th + thMax) / dth, fy = (y - y0) / dy, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return null;
    const q = [rs[j * W + i], rs[j * W + i + 1], rs[(j + 1) * W + i], rs[(j + 1) * W + i + 1]];
    if (q.some((r) => r < 0)) return null;
    const tx = fx - i, tyy = fy - j;
    return (q[0] * (1 - tx) + q[1] * tx) * (1 - tyy) + (q[2] * (1 - tx) + q[3] * tx) * tyy;
  };
}

function mesh(geo, mat, parent, name) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ───────────── 가슴 그림 (눈사람 굿즈 옷, look.print) ─────────────
// 상의 겉면을 따라 휜 얇은 조각에 그림을 붙인다 (상의 감과 상관없이 어느 옷 모양에나)
const PRINT_TH = 0.7; // 좌우 각도 반폭 (rad)
function chestPrint(shirt, torso) {
  const g = shirt.geometry.clone().rotateY(Math.PI); // 앞(+z)을 radialSurface 의 0 도(-z)로
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const y0 = min.y + (max.y - min.y) * 0.36, y1 = min.y + (max.y - min.y) * 0.8;
  const surf = radialSurface(g, min.y, max.y);
  g.dispose();
  const N = 16, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const th = -PRINT_TH + (2 * PRINT_TH * i) / N, y = y0 + ((y1 - y0) * j) / N;
    const r = (surf(th, y) ?? surf(0, y) ?? 0.1) + 0.003;
    pos.push(-Math.sin(th) * r, y, Math.cos(th) * r);
    uv.push(1 - i / N, j / N);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } // 바깥(앞)을 보는 면
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const tex = canvasTexture('print:snowman', 256, 256, drawSnowmanPrint);
  const m = mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), torso, '가슴그림');
  m.userData.noOutline = true;
  m.castShadow = false;
}
function drawSnowmanPrint(g, W, H) {
  const ring = (x, y, r) => { g.beginPath(); g.arc(W * x, H * y, W * r, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#3a4a6a'; g.stroke(); };
  const dot = (x, y, r, c) => { g.beginPath(); g.arc(W * x, H * y, W * r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); };
  ring(0.5, 0.69, 0.28);
  ring(0.5, 0.29, 0.2);
  g.fillStyle = '#e2574c'; // 목도리
  g.fillRect(W * 0.3, H * 0.44, W * 0.4, H * 0.08);
  g.fillRect(W * 0.56, H * 0.48, W * 0.09, H * 0.17);
  for (const s of [-1, 1]) dot(0.5 + s * 0.07, 0.25, 0.025, '#2b2b33'); // 숯 눈
  for (const y of [0.62, 0.75, 0.88]) dot(0.5, y, 0.025, '#2b2b33'); // 단추
  g.fillStyle = '#f08a3c'; // 당근 코
  g.beginPath(); g.moveTo(W * 0.5, H * 0.3); g.lineTo(W * 0.66, H * 0.33); g.lineTo(W * 0.5, H * 0.36); g.fill();
  for (const [x, y] of [[0.08, 0.1], [0.92, 0.14], [0.1, 0.55], [0.9, 0.6]]) dot(x, y, 0.03, '#ffffff'); // 눈송이
}

// ───────────── 머리카락 ─────────────
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// 머리 덮개가 얹히는 높이: 정수리는 두상의 약 1.15배로 풍성하게 (소두 효과)
const capScale = (th) => 1.09 + 0.075 * Math.max(0, Math.cos(th));

// 덮개 곡면: 뒤통수는 봉긋하게, 귀 위쪽은 안으로 눌러 붕 뜨지 않게 (press: 누르는 정도)
function capS(phi, th, press = 1) {
  const a = Math.abs(phi);
  const back = 0.055 * smooth(1.5, 2.9, a) * Math.exp(-(((th - 1.35) / 0.55) ** 2));
  const ear = 0.04 * press * Math.exp(-(((a - 1.57) / 0.5) ** 2)) * smooth(PI * 0.3, PI * 0.48, th);
  return capScale(th) + back - ear;
}
const SKIN_HUG = 1.012; // 머리끝이 내려앉는 높이 (피부 바로 위)

// 텍스처 세로 좌표를 극각으로: 덮개와 가닥의 엔젤링이 한 줄로 이어짐
const hairV = (th) => 1 - th / (PI * 0.8);
function thetaUV(g) {
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getY(i), p.getZ(i));
    uv.setY(i, hairV(Math.acos(THREE.MathUtils.clamp(p.getY(i) / r, -1, 1))));
  }
  return g;
}

// 헤어는 스타일마다 '통짜 곡면 한 장'. 덮개의 아래 경계선(극각 thetaMax(phi))을 수학 곡선으로 깎아
// 앞머리 모양 자체를 만든다. 가닥 조각을 덧대지 않으므로 이음새·겹침 그림자·외곽선 속 지저분한 선이 없다.
// front(phi): 이마 쪽 경계선, side/back: 옆·뒤 끝 (π 배수), press: 귀 위를 누르는 정도
const gauss = (x, w) => Math.exp(-((x / w) ** 2));
// 부드러운 최댓값: 여러 갈래 곡선을 이어 붙일 때 사이 골짜기만 살짝 둥글게 (k가 클수록 날카로움)
const smax = (k, ...xs) => Math.log(xs.reduce((s, x) => s + Math.exp(k * x), 0)) / k;
// 위로 파고드는 좁은 역V자 홈 (아래로 벌어지고 꼭짓점만 살짝 둥글게: 외곽선이 끝에 뭉치지 않게)
const notch = (phi, c, w, depth) => depth * Math.max(0, 1 - Math.hypot(phi - c, w * 0.15) / w);
// 아래로 뾰족하게 떨어지는 갈래: c에서 길이 tip, 양옆 기울기 slopeL/slopeR, soft만큼 끝을 둥글림
const spike = (phi, c, tip, slopeL, slopeR = slopeL, soft = 0) => {
  const d = Math.hypot(phi - c, soft) - soft;
  return tip - d * (phi < c ? slopeL : slopeR);
};

// side: 귀 위 옆머리 끝, burn: 구레나룻 끝, back: 뒷머리 끝 (모두 π 배수 극각. 귀는 0.50π~0.62π)
// nape: 목덜미 가운데로 더 내려오는 길이, wisp: 다발 끝이 맺히는 길이
// whorl: 머릿결이 퍼져 나오는 가마 [방위각, 극각(π 배수), 둘레 다발 수] (포니테일은 묶은 자리), relief: 다발 굴곡 깊이
// 일자 앞머리 (바가지·공주·버섯·똥머리·낮은 양갈래): 풀뱅 보브 단발과 같은 둥근 앞머리에 이마가 비치는 가는 틈 2개.
// 보브보다 살짝 짧게 올려 이마가 조금 보이게
const fullBang = (phi) => 0.425 + 0.035 * Math.min(1, phi * phi) - notch(phi, -0.22, 0.08, 0.06) - notch(phi, 0.33, 0.07, 0.05);
export const HAIRSTYLES = {
  side: {
    label: '시스루 댄디컷', whorl: [2.6, 0.1, 15], side: 0.485, burn: 0.6, back: 0.68, nape: 0.045, press: 1.6,
    flicks: [[-1.95, 0.16], [1.95, 0.16]],
    // 한쪽으로 쓸어내린 사선 앞머리: 캐릭터 왼쪽은 높고 오른쪽 눈썹 쪽으로 길어지며, 끝은 같은 방향으로 누운 가닥 4개
    front: (phi) => smax(70, 0.4 + 0.055 * smooth(0.8, -0.7, phi),
      spike(phi, -0.6, 0.482, 0.9, 0.3, 0.04), spike(phi, -0.22, 0.47, 0.9, 0.3, 0.04),
      spike(phi, 0.14, 0.455, 0.9, 0.3, 0.04), spike(phi, 0.48, 0.438, 0.9, 0.3, 0.04)),
    volume: (phi, th) => 0.035 * gauss(th - PI * 0.2, 0.35),
  },
  bob: {
    label: '풀뱅 보브 단발', whorl: [PI, 0.06, 17], side: 0.7, back: 0.7, press: 0.6, wisp: 0.006,
    // 얼굴을 감싸듯 양옆이 살짝 더 긴 둥근 앞머리에 이마가 비치는 가는 틈 2개
    front: (phi) => 0.44 + 0.035 * Math.min(1, phi * phi) - notch(phi, -0.22, 0.08, 0.06) - notch(phi, 0.33, 0.07, 0.05),
  },
  pony: {
    label: '커튼뱅 포니테일', whorl: [PI, 0.4, 22], relief: 0.016, side: 0.5, burn: 0.64, back: 0.6, nape: 0.05, press: 1,
    // 가운데 가르마에서 양옆으로 넘어가는 커튼뱅: 이마가 역V로 드러나고 그대로 귀 앞 잔머리(구레나룻)로 흘러내림
    front: (phi) => 0.28 + 0.165 * smooth(0, 0.85, Math.abs(phi - 0.06)) ** 0.8,
  },
  twin: {
    label: '양갈래 땋은 머리', whorl: [0.05, 0.08, 18], side: 0.56, burn: 0.62, back: 0.62, nape: 0.02, press: 1, extra: ['braids'],
    // 눈썹 위로 동그랗게 내려온 앞머리에 가운데로 갈라지는 얕은 틈
    front: (phi) => 0.425 + 0.03 * Math.min(1, phi * phi) - notch(phi, 0.04, 0.1, 0.05),
  },
  bun: {
    label: '동글 똥머리', whorl: [PI, 0.12, 22], relief: 0.018, side: 0.48, burn: 0.6, back: 0.58, nape: 0.02, press: 1.2, extra: ['bun'],
    // 앞머리까지 모두 정수리로 빗어 올려 이마가 드러나고, 귀 앞 잔머리만 살짝
    front: (phi) => 0.3 + 0.15 * smooth(0, 0.95, Math.abs(phi)) ** 0.8,
  },
  long: {
    label: '찰랑 긴 생머리', whorl: [0, 0.04, 20], side: 0.64, burn: 0.66, back: 0.7, press: 0.6, wisp: 0.006, extra: ['curtain'],
    // 가운데 가르마에서 양옆으로 흘러내리는 긴 옆머리, 이마에는 가는 시스루 앞머리
    front: (phi) => 0.41 + 0.045 * Math.min(1, phi * phi) - notch(phi, -0.3, 0.08, 0.05) - notch(phi, 0.32, 0.08, 0.05),
  },
  curly: {
    label: '뽀글 곱슬 단발', whorl: [PI, 0.05, 26], relief: 0.03, side: 0.64, back: 0.66, press: 0.5, wisp: 0.03, bell: true,
    // 끝이 동글동글 말린 곱슬 앞머리
    front: (phi) => 0.415 + 0.03 * Math.min(1, phi * phi) + 0.03 * Math.abs(Math.sin(phi * 6.5)) ** 0.6,
    // 머리 전체가 붕 뜨고 곱슬 덩어리마다 봉긋봉긋
    volume: (phi, th) => 0.04 * smooth(0, PI * 0.25, th) + 0.022 * (Math.sin(phi * 9) * Math.sin(th * 15)) ** 2,
  },
  twoblock: {
    label: '투블럭 댄디', whorl: [2.4, 0.12, 15], relief: 0.02, side: 0.4, burn: 0.42, back: 0.5, nape: 0, press: 1.3, flickOut: 0.05,
    flicks: [[-1.6, 0.35], [1.6, 0.35], [-2.3, 0.3], [2.3, 0.3]],
    extra: ['undercut'],
    // 이마를 덮는 무거운 앞머리, 끝은 한쪽으로 살짝 쏠린 가닥
    front: (phi) => smax(70, 0.39 + 0.02 * smooth(0.8, -0.7, phi),
      spike(phi, -0.5, 0.46, 0.7, 0.35, 0.05), spike(phi, -0.1, 0.455, 0.7, 0.35, 0.05), spike(phi, 0.3, 0.445, 0.7, 0.35, 0.05)),
    // 윗머리는 덮개처럼 두툼하게 (옆은 짧게 친 밑머리가 보인다)
    volume: (phi, th) => 0.05 * gauss(th - PI * 0.25, 0.32),
  },
  bowl: {
    label: '동글 바가지 머리', whorl: [PI, 0.02, 16], relief: 0.016, side: 0.49, back: 0.56, nape: 0.015, press: 0.5, wisp: 0.004,
    // 눈썹 위 일자 앞머리 (풀뱅 보브와 같은 모양)가 귀 위까지 이어진다
    front: (phi) => fullBang(phi),
    volume: (phi, th) => 0.035 * gauss(th - PI * 0.3, 0.45),
  },
  half: {
    label: '반묶음 긴머리', whorl: [PI, 0.33, 20], side: 0.6, burn: 0.66, back: 0.68, press: 0.7, wisp: 0.008, extra: ['curtain', 'halftail'],
    // 커튼뱅: 가운데가 갈라져 이마가 살짝 보이고 옆으로 흘러내림
    front: (phi) => 0.33 + 0.12 * smooth(0, 0.8, Math.abs(phi - 0.04)) ** 0.7,
  },
  spiky: {
    label: '삐침 머리', whorl: [2.2, 0.12, 14], relief: 0.032, side: 0.47, burn: 0.56, back: 0.6, nape: 0.03, press: 1.3, flickOut: 0.09,
    flicks: [[-2.5, 0.2], [-1.9, 0.18], [-1.3, 0.14], [1.3, 0.14], [1.9, 0.18], [2.5, 0.2]],
    // 아래로 뾰족뾰족한 앞머리 가닥
    front: (phi) => smax(80, 0.37, spike(phi, -0.7, 0.45, 1.1, 1.1, 0.02), spike(phi, -0.35, 0.47, 1.1, 1.1, 0.02),
      spike(phi, 0, 0.455, 1.1, 1.1, 0.02), spike(phi, 0.35, 0.47, 1.1, 1.1, 0.02), spike(phi, 0.7, 0.45, 1.1, 1.1, 0.02)),
    // 윗머리는 다발마다 뾰족하게 솟는다
    volume: (phi, th) => 0.035 * gauss(th - PI * 0.22, 0.3) + 0.035 * Math.max(0, Math.sin(phi * 5 + th * 6)) ** 4 * smooth(0.15, 0.6, th) * (1 - smooth(PI * 0.35, PI * 0.45, th)),
  },
  zigzag: {
    label: '톱니 앞머리 커트', whorl: [PI, 0.06, 16], relief: 0.02, side: 0.47, burn: 0.55, back: 0.58, nape: 0.02, press: 1, wisp: 0.004,
    // 눈썹 위에서 삐죽삐죽 고르게 잘린 톱니 앞머리 (이마 너비에만)
    front: (phi) => {
      const x = phi / 0.26 + 0.5;
      const tri = 1 - 2 * Math.abs(x - Math.floor(x) - 0.5); // 0~1 삼각파
      return 0.395 + 0.045 * tri ** 1.3 * (1 - smooth(0.75, 1.0, Math.abs(phi))) + 0.02 * Math.min(1, phi * phi);
    },
    volume: (phi, th) => 0.03 * gauss(th - PI * 0.25, 0.4),
  },
  hime: {
    label: '일자 공주 생머리', whorl: [PI, 0.03, 20], relief: 0.016, side: 0.66, burn: 0.66, back: 0.7, press: 0.6, wisp: 0.002,
    extra: ['curtain'], curtain: { flat: true, ph0: 0.95 },
    // 눈썹 위 일자 앞머리가 관자놀이에서 바로 꺾여 볼 옆으로 곧게 떨어진다
    front: (phi) => fullBang(phi) + 0.25 * smooth(0.72, 0.95, Math.abs(phi)),
  },
  pigtail: {
    label: '높이 묶은 양갈래', whorl: [0, 0.05, 18], relief: 0.018, side: 0.5, burn: 0.58, back: 0.56, nape: 0.01, press: 1, wisp: 0.004,
    extra: ['pigtails'],
    // 이마 위 짧은 톱니 앞머리 (옆·뒤는 위로 빗어 올려 묶었다)
    front: (phi) => {
      const x = phi / 0.3 + 0.5;
      const tri = 1 - 2 * Math.abs(x - Math.floor(x) - 0.5);
      return 0.37 + 0.04 * tri ** 1.2 * (1 - smooth(0.7, 0.95, Math.abs(phi))) + 0.03 * Math.min(1, phi * phi);
    },
  },
  wave: {
    label: '가르마 웨이브 단발', whorl: [0, 0.02, 20], relief: 0.024, side: 0.72, back: 0.72, press: 0.4, wisp: 0.012, bell: true,
    // 가운데 가르마에서 양옆으로 넘어가 볼 옆을 감싼다 (이마가 좁은 역V로 보인다)
    front: (phi) => 0.31 + 0.15 * smooth(0, 0.75, Math.abs(phi - 0.02)) ** 0.75,
    // 볼 옆부터 굵게 물결치며 풍성하게 퍼진다
    volume: (phi, th) => {
      const low = smooth(PI * 0.3, PI * 0.55, th) * smooth(0.7, 1.3, Math.abs(phi));
      return 0.06 * low + 0.045 * Math.sin(th * 11 - Math.abs(phi) * 1.5) * low + 0.02 * gauss(th - PI * 0.2, 0.3);
    },
  },
  calm: {
    label: '차분한 덮은 머리', whorl: [PI, 0.12, 16], relief: 0.014, side: 0.575, burn: 0.62, back: 0.65, nape: 0.035, press: 0.9, wisp: 0.008,
    // 이마를 부드럽게 덮고 한쪽(캐릭터 오른쪽)으로 살짝 흐르는 앞머리. 끝은 둥글고 고르게 (삐죽한 가닥 없이)
    front: (phi) => 0.45 + 0.025 * Math.min(1, phi * phi) - 0.02 * smooth(-0.4, 0.8, phi) + 0.008 * Math.sin(phi * 6 + 0.5),
    // 윗머리는 둥글게 살짝만
    volume: (phi, th) => 0.025 * gauss(th - PI * 0.25, 0.4),
  },
  longwave: {
    label: '옆가르마 긴 웨이브', whorl: [0.6, 0.1, 18], relief: 0.024, side: 0.66, burn: 0.68, back: 0.7, press: 0.5, wisp: 0.01,
    extra: ['curtain'], curtain: { wave: true, L: 0.36 },
    // 캐릭터 오른쪽 옆가르마: 가르마 쪽은 이마가 보이고, 반대쪽으로 비스듬히 넘어가 관자놀이를 덮는다
    front: (phi) => 0.33 + 0.13 * smooth(0.55, -0.7, phi) + 0.12 * smooth(0.6, 1.0, phi),
    // 볼 옆부터 굵게 물결치며 풍성하게
    volume: (phi, th) => {
      const low = smooth(PI * 0.35, PI * 0.6, th) * smooth(0.7, 1.3, Math.abs(phi));
      return 0.04 * low + 0.03 * Math.sin(th * 11) * low + 0.03 * gauss(phi - 0.6, 0.35) * gauss(th - PI * 0.18, 0.2);
    },
  },
  neat: {
    label: '단정한 옆가르마', whorl: [0.7, 0.15, 14], relief: 0.012, side: 0.46, burn: 0.53, back: 0.58, nape: 0.03, press: 1.5, wisp: 0.004,
    // 가르마(캐릭터 왼쪽)에서 매끈하게 빗어 넘겨, 반대쪽 이마를 비스듬히 둥글게 덮는다
    // 가르마 쪽 이마는 살짝만 보이게 (너무 깊게 파이지 않게)
    front: (phi) => (phi >= 0.55 ? 0.385 + 0.065 * smooth(0.55, 1.15, phi) : 0.385 + 0.06 * smooth(0.55, -0.3, phi) + 0.02 * smooth(-0.5, -1.0, phi)),
    // 가르마 반대쪽 윗머리만 살짝 봉긋 (넘긴 머리의 두께)
    volume: (phi, th) => 0.035 * gauss(phi + 0.2, 0.6) * gauss(th - PI * 0.24, 0.25),
  },
  mushroom: {
    label: '동글 버섯 단발', whorl: [PI, 0.03, 18], relief: 0.016, side: 0.68, back: 0.68, press: 0.3, wisp: 0.003, bell: true, curl: 0.075,
    // 눈썹 위 일자 앞머리 (풀뱅 보브와 같은 모양)
    front: (phi) => fullBang(phi),
    // 귀 높이에서 동그랗게 부풀어 버섯·항아리처럼 둥근 실루엣
    volume: (phi, th) => 0.035 * smooth(0, PI * 0.3, th) + 0.09 * gauss(th - PI * 0.47, 0.42) * smooth(0.6, 1.3, Math.abs(phi)),
  },
  lift: {
    label: '볼륨 넘긴 머리', whorl: [-0.5, 0.14, 15], relief: 0.02, side: 0.46, burn: 0.54, back: 0.6, nape: 0.03, press: 1.4, wisp: 0.006,
    // 앞머리를 위·옆으로 넘겨 이마가 살짝 보이고, 앞쪽 가장자리가 둥글게 들린다
    front: (phi) => 0.35 + 0.05 * smooth(0.1, 0.9, Math.abs(phi)) + 0.025 * smooth(0.5, -0.4, phi),
    // 이마 위 앞머리가 붕 떠서 볼륨
    volume: (phi, th) => 0.1 * gauss(th - PI * 0.2, 0.28) * gauss(phi + 0.1, 0.9) + 0.02 * gauss(th - PI * 0.32, 0.2) * gauss(phi, 0.6),
  },
  topbun: {
    label: '일자 앞머리 똥머리', whorl: [PI, 0.04, 22], relief: 0.016, side: 0.5, burn: 0.6, back: 0.56, nape: 0.01, press: 1.2, wisp: 0.003,
    extra: ['bun'], bun: { th: 0.05, R: 0.08 },
    // 눈썹 위 일자 앞머리 (옆·뒤는 정수리로 빗어 올렸다)
    front: (phi) => fullBang(phi) + 0.06 * smooth(0.75, 0.95, Math.abs(phi)),
  },
  lowtails: {
    label: '낮게 묶은 양갈래', whorl: [0, 0.04, 18], relief: 0.016, side: 0.6, burn: 0.64, back: 0.64, nape: 0.01, press: 0.8, wisp: 0.004,
    extra: ['lowtails'],
    // 일자 앞머리, 옆머리는 귀를 덮고 귀 아래에서 묶인다
    front: (phi) => fullBang(phi),
  },
  sidebuns: {
    label: '양쪽 쪽머리', whorl: [0, 0.05, 18], relief: 0.016, side: 0.5, burn: 0.58, back: 0.56, nape: 0.01, press: 1, wisp: 0.004,
    extra: ['sidebuns'],
    // 눈썹 위로 둥글게 내린 앞머리
    front: (phi) => 0.42 + 0.035 * Math.min(1, phi * phi) - 0.012 * Math.cos(phi * 4),
  },
  sidebob: {
    label: '옆가르마 단발', whorl: [0.55, 0.12, 18], relief: 0.016, side: 0.68, back: 0.66, press: 0.5, wisp: 0.004, bell: true, curl: 0.03,
    // 캐릭터 왼쪽 옆가르마: 가르마 쪽은 이마가 살짝만 보이고 (너무 깊게 파이지 않게), 앞머리가 반대쪽 눈썹 위까지 비스듬히 매끈하게 덮는다
    front: (phi) => 0.39 + 0.065 * smooth(0.7, -0.45, phi) + 0.05 * smooth(0.7, 1.05, phi),
    volume: (phi, th) => 0.02 * gauss(phi + 0.2, 0.7) * gauss(th - PI * 0.22, 0.25),
  },
  centerpart: {
    label: '가운데 가르마 댄디', whorl: [0, 0.02, 16], relief: 0.016, side: 0.5, burn: 0.57, back: 0.6, nape: 0.03, press: 1.3, wisp: 0.005,
    // 가운데 가르마에서 양쪽으로 둥글게 넘긴 앞머리 (이마 가운데가 역V로 살짝 보인다)
    front: (phi) => 0.43 + 0.02 * Math.min(1, phi * phi) - notch(phi, 0, 0.32, 0.085),
    // 가르마 양옆이 둥글게 부푼 볼륨
    volume: (phi, th) => 0.05 * gauss(Math.abs(phi) - 0.45, 0.35) * gauss(th - PI * 0.27, 0.22),
  },
  buzz: {
    label: '빡빡머리', whorl: [PI, 0.12, 30], relief: 0.003, side: 0.43, burn: 0.47, back: 0.63, nape: 0.02, press: 1, wisp: 0, skinMix: 0.08,
    // 아주 짧게 민 머리: 머리 모양 그대로 얇게 붙고 (덮개 높이를 피부 바로 위로), 이마선은 둥글게 드러난다. 색은 살이 비쳐 조금 옅게
    front: (phi) => 0.33 + 0.04 * Math.min(1, phi * phi),
    volume: (phi, th) => 1.03 - capS(phi, th, 1),
  },
  asperm: {
    label: '애즈펌', whorl: [PI, 0.1, 20], relief: 0.03, side: 0.52, burn: 0.58, back: 0.62, nape: 0.035, press: 1.1, wisp: 0.012,
    // 눈썹까지 내려온 웨이브 앞머리가 가운데에서 둥글게 살짝 갈라져 이마가 조금 보이고, 끝은 동글동글한 웨이브 덩어리
    front: (phi) => 0.45 + 0.02 * Math.min(1, phi * phi) - 0.04 * gauss(phi - 0.04, 0.2) - 0.016 * Math.abs(Math.sin(phi * 4.5 + 0.3)) ** 1.5,
    // 윗머리가 봉긋하게 부풀고 웨이브 덩어리가 굽이친다
    volume: (phi, th) => 0.055 * gauss(th - PI * 0.22, 0.3) + 0.014 * (Math.sin(phi * 7 + 0.4) * Math.sin(th * 11)) ** 2,
  },
  shaggy: {
    label: '덥수룩 볼륨펌', whorl: [PI, 0.1, 16], relief: 0.03, side: 0.58, burn: 0.6, back: 0.64, nape: 0.04, press: 0.2, wisp: 0.014,
    flicks: [[-1.75, 0.3], [1.75, 0.3]], flickOut: 0.05,
    // 눈썹을 살짝 덮는 앞머리가 뾰족한 가닥으로 갈라지고, 가닥 끝은 가운데 쪽으로 모인다 (가닥 사이로 이마가 조금 비친다)
    front: (phi) => smax(70, 0.4 + 0.02 * Math.min(1, phi * phi),
      spike(phi, -0.78, 0.462, 0.35, 0.8, 0.03), spike(phi, -0.46, 0.468, 0.35, 0.8, 0.03), spike(phi, -0.16, 0.472, 0.4, 0.8, 0.03),
      spike(phi, 0.16, 0.47, 0.8, 0.4, 0.03), spike(phi, 0.46, 0.466, 0.8, 0.35, 0.03), spike(phi, 0.78, 0.46, 0.8, 0.35, 0.03)),
    // 윗머리가 크게 부풀고, 옆머리도 귀 위에서 붕 떠서 머리 전체가 둥글고 덥수룩하게
    volume: (phi, th) => 0.1 * gauss(th - PI * 0.2, 0.36) + 0.05 * gauss(Math.abs(phi) - 1.5, 0.6) * gauss(th - PI * 0.38, 0.22),
  },
};

// 빡빡머리처럼 살이 비치는 머리는 머리색을 피부색 쪽으로 섞는다 (투톤이면 뿌리색 기준)
function skinMixed(o) {
  const k = HAIRSTYLES[o.hair]?.skinMix;
  if (!k) return o.hairColor;
  const c = new THREE.Color(String(o.hairColor).split('/')[0]).lerp(new THREE.Color(o.skin ?? '#ffd3b4'), k);
  return `#${c.getHexString()}`;
}

// hairSegs: 머리 곡면의 둘레 칸 수 (이마 경계선의 섬세함 ↔ 정점 수)
function buildHair(head, o, { hairSegs = 720 } = {}, hat = null) {
  const hair = new THREE.Group();
  hair.name = '헤어';
  head.add(hair);
  // 매끈한 파스텔 재질: 반사는 낮추고 결 방향 sheen만 은은하게
  const mat = new THREE.MeshPhysicalMaterial({
    map: hairTexture(skinMixed(o)), roughness: 0.62, specularIntensity: 0.35,
    sheen: 0.3, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide,
  });
  const style = HAIRSTYLES[o.hair] ? o.hair : 'side';
  const extra = HAIRSTYLES[style].extra ?? [];
  const S = HAIRSTYLES[style];
  // 머릿결: 가마(whorl)에서 사방으로 흘러내리는 굵은 다발. 다발 가운데는 도톰하고 다발 사이는 얕은 골이 진다
  // (줄무늬 텍스처가 아니라 곡면 자체의 굴곡이라 빛·툰 명암·외곽선이 결을 따라 생긴다)
  const [wPhi, wTh, nLock] = S.whorl ?? [PI, 0.1, 15];
  const relief = S.relief ?? 0.022;
  const W = dir(wPhi, PI * wTh);
  const E1 = V(1, 0, 0).addScaledVector(W, -W.x).normalize();
  const E2 = V().crossVectors(W, E1);
  const pt = V();
  const lock = (phi, th) => {
    dir(phi, th, pt);
    const az = Math.atan2(pt.dot(E2), pt.dot(E1));
    const w = az + 0.1 * Math.sin(az * 3 + 1.3) + 0.05 * Math.sin(az * 7 + 0.4); // 다발 굵기를 불규칙하게
    const far = Math.acos(THREE.MathUtils.clamp(pt.dot(W), -1, 1)); // 가마 근처는 매끈하게
    return (Math.abs(Math.sin((w * nLock) / 2)) ** 0.7 - 0.6) * smooth(0.12, 0.7, far);
  };
  // 아래 경계선 한 줄로 머리 모양이 정해진다: 앞머리 → 관자놀이 → 구레나룻 → 귀 위 → 귀 뒤 → 목덜미
  const thetaMax = (phi) => {
    const a = Math.abs(phi);
    const f = PI * S.front(phi);
    let h = f + (PI * S.side - f) * smooth(0.8, 1.25, a);
    // 구레나룻: 관자놀이에서 귀(phi=±π/2) 앞으로 흘러내리는 둥근 갈래. 얼굴 쪽은 완만하게, 귀 쪽은 귀 앞선을 따라 가파르게
    const d = a - 1.3;
    h += PI * Math.max(0, (S.burn ?? 0) - S.side) * Math.exp(-((Math.abs(d) / (d < 0 ? 0.2 : 0.085)) ** 1.6));
    // 귀 위를 지나 귀 뒤에서 목덜미 길이까지 내려가고, 목덜미 가운데로 살짝 모인다
    h += PI * (S.back - S.side) * smooth(1.72, 2.25, a) + PI * (S.nape ?? 0) * gauss(a - PI, 0.5);
    // 끝선도 다발마다 둥글게 맺힌다 (다발 가운데가 조금 더 길고 골은 짧게). 모양을 따로 그린 앞머리는 약하게
    return h + PI * (S.wisp ?? 0.012) * lock(phi, h) * (0.4 + 0.6 * smooth(0.7, 1.2, a)) + PI * 0.018 * flick(phi);
  };
  const height = (phi, th) => {
    const s = capS(phi, th, S.press) + (S.volume ? S.volume(phi, th) : 0) + relief * lock(phi, th);
    if (!hat) return s;
    // 모자를 쓰면 윗머리 볼륨이 모자 안쪽 높이까지 눌리고, 모자 끝선 밖에서 다시 살아난다
    const edge = hatLine(o, hat, phi);
    return Math.min(s, HATS[hat].fit(th) - 0.014 + 0.12 * smooth(edge - 0.04, edge + 0.22, th));
  };
  // 삐침: 귀 뒤에서 살짝 뻗치는 머리끝 [방위각, 반폭]. 끝을 둥글게 다듬은 낮은 봉우리라 뒤통수 밖으로 뿔처럼 튀어나오지 않는다
  // (뒷머리 아래쪽에는 두지 않는다: 뒤에서 보면 목덜미에 가시가 돋은 것처럼 보인다)
  const flick = (phi) => (S.flicks ?? []).reduce((m, [c, w]) => Math.max(m, smooth(0, 1, 1 - Math.abs(phi - c) / w)), 0);
  // 머리끝이 내려앉는 높이: 골은 피부에 닿고 다발 가운데는 도톰하게 떠서 끝에도 두께가 보인다
  const hug = (phi, th) => SKIN_HUG + relief * (0.6 + lock(phi, th));
  let g;
  if (style === 'bob' || S.bell) {
    // 종 모양: 옆·뒤는 아래로 갈수록 살짝 퍼졌다가(A라인) 턱선에서 안쪽으로 부드럽게 말림(C컬)
    g = shellGrid(hairSegs, Math.round(hairSegs / 11), thetaMax, (phi, _th, t) => {
      const tm = thetaMax(phi);
      const body = 0.86;
      const flare = (th) => 0.06 * smooth(PI * 0.35, tm, th) ** 1.5 * smooth(0.9, 1.5, Math.abs(phi));
      if (t <= body) {
        const th = (t / body) * tm;
        // 앞머리 쪽 끝은 이마로 내려앉음
        const s = height(phi, th) + flare(th);
        // 실제 경계선에서 일정한 폭만 이마로 내려앉음 (홈 가장자리도 이마에 얹히고, 위로 긴 주름은 없음)
        const tuck = smooth(tm - PI * 0.08, tm, th);
        return surf(phi, th, s + (hug(phi, th) - s) * tuck * (1 - smooth(0.9, 1.4, Math.abs(phi))));
      }
      // 안으로 말리는 C컬은 옆·뒤만 (이마 앞머리는 말리지 않고 그대로 이마에 얹힘)
      const a = ((t - body) / (1 - body)) * PI;
      const k = smooth(0.9, 1.4, Math.abs(phi));
      const s = height(phi, tm) + flare(tm);
      return surf(phi, tm + 0.03 * Math.sin(a) * k, s + (hug(phi, tm) - s) * (1 - k) - (S.curl ?? 0.035) * (1 - Math.cos(a)) * k);
    });
  } else {
    // 돔: 끝은 피부 쪽으로 부드럽게 내려앉아 앞머리 끝이 이마에 얹힌 듯
    g = shellGrid(hairSegs, Math.round(hairSegs / 15), thetaMax, (phi, th, t) => {
      const s = height(phi, th);
      const tm = thetaMax(phi);
      // 삐침 자리는 피부에 내려앉지 않고 끝으로 갈수록 바깥으로 들린다
      const out = (S.flickOut ?? 0.07) * flick(phi) * smooth(tm - PI * 0.09, tm, th);
      return surf(phi, th, s + (hug(phi, th) + out - s) * smooth(tm - PI * 0.1, tm, th) ** 1.3);
    });
  }
  // 머리 겉면 높이 (머리 소품이 얹히는 자리, buildHairAcc): 끝선 밖은 피부 바로 위
  hair.userData.outer = (phi, th) => {
    const tm = thetaMax(phi);
    if (th > tm) return SKIN_HUG;
    const s = height(phi, th);
    if (style === 'bob' || S.bell) return s + 0.06 * smooth(PI * 0.35, tm, th) ** 1.5 * smooth(0.9, 1.5, Math.abs(phi));
    return s + (hug(phi, th) - s) * smooth(tm - PI * 0.1, tm, th) ** 1.3;
  };
  // 머리 외곽선은 절반 두께: 단발 뒷머리 외곽선이 턱 아래 목선 쪽으로 비치지 않게
  mesh(thetaUV(g), mat, hair, '머리').userData.outlineWidth = BODY_LINE;
  if (style === 'pony') buildPonytail(hair, mat, o);
  if (extra.includes('halftail')) buildPonytail(hair, mat, o, PI * 0.31, 0.75);
  if (extra.includes('braids')) buildBraids(hair, mat, o);
  if (extra.includes('pigtails')) buildPigtails(hair, mat, o, hat);
  if (extra.includes('bun')) buildBun(hair, mat, o, hat, S.bun);
  if (extra.includes('lowtails')) buildLowTails(hair, mat, o);
  if (extra.includes('sidebuns')) for (const s of [-1, 1]) buildBun(hair, mat, o, hat, { phi: s * (hat ? 1.95 : 1.6), th: hat ? 0.58 : 0.3, R: 0.06, tuft: true });
  if (extra.includes('curtain')) buildCurtain(hair, mat, thetaMax, height, hairSegs, S.curtain, o.backpack);
  if (extra.includes('undercut')) buildUndercut(hair, mat, o, S.front, hairSegs);
  return hair;
}

// 모든 정점의 텍스처 세로 좌표를 하나로 (덧붙인 조각이 머리끝 색을 그대로 이어받게: 투톤이면 끝색)
function flatV(g, v) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, v);
  return g;
}
const TIP_V = 0.18; // 머리끝 쪽 텍스처 높이
const tieMat = (o) => new THREE.MeshPhysicalMaterial({ color: o.tie ?? '#ff6b8a', roughness: 0.6, sheen: 0.6, sheenRoughness: 0.6 });

// 양갈래 땋은 머리: 귀 뒤 아래에서 묶어 어깨 쪽으로 늘어지는 통통한 매듭 줄 + 끝 머리끈 + 꽁지
function buildBraids(hair, mat, o) {
  const tm = tieMat(o);
  for (const s of [-1, 1]) {
    const phi = s * 1.95;
    const th = PI * 0.6;
    const sc = capS(phi, th);
    const braid = new THREE.Group();
    braid.name = '땋은 머리';
    braid.position.copy(surf(phi, th, sc)).addScaledVector(surfNormal(phi, th, sc), -0.004);
    braid.rotation.z = s * 0.22; // 어깨 바깥으로 살짝 벌어짐
    braid.rotation.x = 0.12;
    hair.add(braid);
    const N = 6;
    let y = 0;
    for (let k = 0; k < N; k++) {
      const r = 0.036 - 0.0022 * k;
      const lobe = mesh(flatV(ellipsoid(r * 1.05, r * 0.95, r * 0.9, 24), TIP_V + 0.25 * (1 - k / N)), mat, braid, '매듭');
      lobe.position.set(0.006 * (k % 2 ? 1 : -1), y - r * 0.8, 0);
      lobe.rotation.z = (k % 2 ? 1 : -1) * 0.5; // 엇갈려 꼰 매듭
      lobe.userData.outlineWidth = BODY_LINE;
      y -= r * 1.45;
    }
    const tie = mesh(new THREE.TorusGeometry(0.017, 0.008, 12, 36).rotateX(PI / 2), tm, braid, '머리끈');
    tie.position.y = y - 0.004;
    const tuft = mesh(flatV(lathe([[0.016, 0], [0.024, -0.02], [0.02, -0.04], [0, -0.055]], 24), TIP_V), mat, braid, '꽁지');
    tuft.position.y = y - 0.006;
    tuft.userData.outlineWidth = BODY_LINE;
  }
}

// 높이 묶은 양갈래: 머리 위쪽 양옆에서 짧게 묶어 바깥으로 뻗은 두 꽁지. 모자를 쓰면 귀 뒤로 내려 묶는다
function buildPigtails(hair, mat, o, hat) {
  const tm = tieMat(o);
  for (const s of [-1, 1]) {
    const phi = s * (hat ? 1.95 : 1.75);
    const th = PI * (hat ? 0.55 : 0.3);
    const sc = capS(phi, th);
    const tail = new THREE.Group();
    tail.name = '양갈래';
    tail.position.copy(surf(phi, th, sc)).addScaledVector(surfNormal(phi, th, sc), 0.004);
    tail.rotation.z = s * (hat ? 0.5 : 1.15); // 꽁지가 바깥으로 뻗고 끝은 아래로 처진다
    tail.rotation.x = 0.15;
    hair.add(tail);
    const tie = mesh(new THREE.TorusGeometry(0.022, 0.011, 12, 40).rotateX(PI / 2), tm, tail, '머리끈');
    tie.position.y = -0.004;
    const L = 0.17;
    const g = lathe([[0.018, 0.002], [0.034, -0.025], [0.042, -0.06], [0.038, -0.1], [0.026, -0.14], [0.01, -0.162], [0, -L]], 40);
    const gp = g.attributes.position;
    for (let k = 0; k < gp.count; k++) {
      const y = -gp.getY(k) / L;
      gp.setX(k, gp.getX(k) - s * 0.05 * y * y); // 끝이 아래로 살짝 휘어 처진다
    }
    g.computeVertexNormals();
    mesh(flatV(g, 0.5), mat, tail, '꽁지').userData.outlineWidth = BODY_LINE;
  }
}

// 똥머리: 정수리 조금 뒤에 동그랗게 말아 올린 머리 (꼬인 결이 보이게). 모자를 쓰면 뒤통수 아래로 내려 묶는다
// phi·th(π 배수)·R: 자리·크기 (모자를 쓰면 th 를 뒤통수 아래로) · tuft: 쪽 아래로 짧은 꽁지가 삐져나온다
function buildBun(hair, mat, o, hat, { phi = PI, th: t0 = 0.14, R: r0 = 0.074, tuft = false } = {}) {
  const tied = phi === PI && hat; // 정수리 똥머리는 모자를 쓰면 뒤통수 아래로
  const th = PI * (tied ? 0.6 : t0);
  const sc = capS(phi, th);
  const R = tied ? 0.06 : r0;
  const bun = new THREE.Group();
  bun.name = '똥머리';
  const n = surfNormal(phi, th, sc);
  bun.position.copy(surf(phi, th, sc)).addScaledVector(n, R * 0.62);
  bun.lookAt(bun.position.clone().add(n));
  hair.add(bun);
  const g = ellipsoid(R, R, R * 0.92, 48);
  const p = g.attributes.position;
  const q = V();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const az = Math.atan2(q.y, q.x);
    const h = q.z / R; // 바깥쪽 꼭지 = 1
    const swirl = Math.abs(Math.sin(az * 3 + h * 5)) ** 0.7; // 소용돌이처럼 꼬인 다발
    q.multiplyScalar(1 + 0.07 * swirl * (1 - h * h * 0.5));
    p.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeVertexNormals();
  mesh(flatV(g, 0.55), mat, bun, '똥머리').userData.outlineWidth = BODY_LINE;
  const tie = mesh(new THREE.TorusGeometry(R * 0.72, 0.01, 12, 48), tieMat(o), bun, '머리끈');
  tie.position.z = -R * 0.5;
  if (tuft) {
    // 쪽 아래로 짧게 삐져나온 꽁지 (월드 아래쪽을 향하게)
    const t = mesh(flatV(lathe([[0.02, 0], [0.028, -0.02], [0.022, -0.045], [0, -0.07]], 24), TIP_V), mat, hair, '꽁지');
    t.position.copy(bun.position).add(V(0, -R * 0.85, 0)).addScaledVector(n, -R * 0.2);
    t.rotation.z = Math.sign(phi) * 0.5;
    t.userData.outlineWidth = BODY_LINE;
  }
}

// 낮게 묶은 양갈래: 귀 아래에서 묶어 동그랗고 짧은 꽁지 둘이 아래로 처진다
function buildLowTails(hair, mat, o) {
  const tm = tieMat(o);
  for (const s of [-1, 1]) {
    const phi = s * 1.85;
    const th = PI * 0.66;
    const sc = capS(phi, th);
    const tail = new THREE.Group();
    tail.name = '양갈래';
    tail.position.copy(surf(phi, th, sc)).addScaledVector(surfNormal(phi, th, sc), 0.004);
    tail.rotation.z = s * 0.3;
    hair.add(tail);
    const tie = mesh(new THREE.TorusGeometry(0.02, 0.01, 12, 40).rotateX(PI / 2), tm, tail, '머리끈');
    tie.position.y = -0.006;
    // 통통하게 부풀었다 둥글게 모이는 짧은 꽁지
    const g = lathe([[0.016, -0.004], [0.034, -0.025], [0.042, -0.05], [0.038, -0.08], [0.024, -0.1], [0.008, -0.112], [0, -0.115]], 40);
    mesh(flatV(g, TIP_V + 0.1), mat, tail, '꽁지').userData.outlineWidth = BODY_LINE;
  }
}

// 긴 생머리 자락: 덮개의 귀 뒤·뒷머리 끝선에서 등까지 곧게 내려온다. 끝은 다발마다 살짝 둥글게
// flat: 끝을 모두 같은 높이에서 일자로 (공주 머리) · ph0: 얼굴 옆 어디서부터 자락을 내릴지
// wave: 굵게 물결치며 내려온다 · L: 시작점에서 내려오는 길이
function buildCurtain(hair, mat, thetaMax, height, hairSegs, { flat = false, ph0 = 1.15, wave = false, L = 0.3 } = {}, bag = false) {
  const PH0 = ph0; // 귀 앞쪽 옆머리부터
  const nU = Math.round((hairSegs / 6) * SEG);
  const nV = Math.max(4, Math.round(14 * SEG));
  const pos = [];
  const uv = [];
  const idx = [];
  const si = [];
  const sw = [];
  const top = V();
  for (let i = 0; i <= nU; i++) {
    const u = PH0 + ((2 * PI - 2 * PH0) * i) / nU;
    const phi = u > PI ? u - 2 * PI : u;
    // 덮개 끝이 피부 쪽으로 말려 들어가기 조금 위에서 시작한다 (이음새가 덮개에 가려지게)
    const th0 = thetaMax(phi) - PI * 0.09;
    top.copy(surf(phi, th0, height(phi, th0) - 0.004));
    const back = smooth(PI * 0.62, PI * 0.95, Math.abs(phi)); // 0: 옆 · 1: 뒤
    // 끝선: 뒤가 조금 더 길고, 다발마다 둥글게
    const len = flat ? top.y + 0.36 : L * (0.82 + 0.18 * back) * (1 + 0.05 * Math.abs(Math.sin(phi * 9)) ** 0.5);
    const ox = Math.sin(phi);
    const oz = Math.cos(phi);
    for (let j = 0; j <= nV; j++) {
      const t = j / nV;
      // 아래로 곧게 내려가며 몸 쪽으로 조금씩 모인다 (머리가 어깨·등보다 넓다)
      const w = -0.035 * smooth(0, 1, t) + (wave ? 0.028 * Math.sin(t * PI * 3.2 + 0.4) * smooth(0, 0.15, t) + 0.02 * t : 0);
      pos.push(top.x + ox * w, top.y - len * t, top.z + oz * w);
      uv.push(i / nU, TIP_V * (1 - t));
      const k = smooth(0, 0.3, t) * (CURTAIN.side + (1 - CURTAIN.side) * smooth(PI * 0.4, PI * 0.75, Math.abs(phi)));
      si.push(0, 1, 0, 0);
      sw.push(1 - k, k, 0, 0);
    }
  }
  for (let i = 0; i < nU; i++) {
    for (let j = 0; j < nV; j++) {
      const a = i * (nV + 1) + j;
      const b = (i + 1) * (nV + 1) + j;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const m = new THREE.SkinnedMesh(g, mat);
  m.name = '긴 머리';
  m.castShadow = m.receiveShadow = true;
  m.userData.outlineWidth = BODY_LINE;
  hair.add(m);
  curtainBone(hair, m, bag);
}
// 긴 머리 자락 뼈: 고개가 등 쪽으로 젖혀진 만큼 자락을 목덜미에서 꺾어 등 위에 얹는다 (머리에만 붙어 있으면 앉거나 달릴 때 등·가방 속에 묻힌다)
// side: 귀 옆 자락이 따라가는 비율 · follow: 젖힌 각의 몇 배로 드는가 (등이 불룩해서 조금 더) · bag: 가방을 메면 늘 더 드는 각도
const CURTAIN = { y: -0.06, z: -0.12, side: 0.5, follow: 1.15, bag: 0.4 };
function curtainBone(hair, m, bag) {
  const b = new THREE.Object3D();
  b.name = '머리자락';
  b.position.set(0, CURTAIN.y, CURTAIN.z);
  hair.add(b);
  hair.updateWorldMatrix(true, true);
  m.bind(new THREE.Skeleton([hair, b]), m.matrixWorld); // 각도를 걸기 전에 묶는다 (가방 각도가 기본 자세로 굳지 않게)
  const head = hair.parent, down = V(), q = new THREE.Quaternion();
  b.updateMatrix = function updateCurtainBone() {
    down.set(0, -1, 0).applyQuaternion(q.copy(head.quaternion).invert()); // 머리에서 본 몸통 아래쪽
    const back = Math.atan2(-down.z, -down.y);
    this.rotation.x = Math.max(0, back * CURTAIN.follow + (bag ? CURTAIN.bag : 0)); // 고개를 숙이면 자락이 저절로 등에서 떨어지니 더 들지 않는다
    THREE.Object3D.prototype.updateMatrix.call(this);
  };
}

// 투블럭 밑머리: 옆·뒤를 짧게 쳐서 피부색이 살짝 비치는 얇은 층 (윗머리 덮개 아래로 드러난다)
function buildUndercut(hair, mat, o, front, hairSegs) {
  const [root] = String(o.hairColor).split('/');
  const c = new THREE.Color(root).lerp(new THREE.Color(o.skin ?? '#ffd3b4'), 0.45);
  const m = mat.clone();
  m.map = hairTexture(`#${c.getHexString()}`);
  const tm = (phi) => {
    const a = Math.abs(phi);
    // 귀 위로 둘러 가고, 귀 뒤에서 목덜미까지 내려간다 (앞쪽은 윗머리 속에 숨는다)
    const t = 0.42 + 0.06 * smooth(1.0, 1.4, a) - 0.02 * gauss(a - PI / 2, 0.25) + 0.12 * smooth(1.75, 2.3, a);
    // 이마 쪽은 앞머리 끝선보다 위에서 멈춘다 (이마를 드러낸 머리에서 밑머리 띠가 이마에 보이지 않게)
    return PI * Math.min(t, front(phi) - 0.02 + smooth(0.8, 1.25, a));
  };
  const g = shellGrid(Math.round(hairSegs / 4), 12, tm, (phi, th) => surf(phi, th, SKIN_HUG + 0.004));
  mesh(thetaUV(g), m, hair, '밑머리');
}

// 뒤통수 포니테일: 머리끈 1개 + 매끈한 꼬리 1개 (통통하게 내려오다 S자로 흐르며 끝이 뾰족하게 모임)
function buildPonytail(hair, mat, o, th = PI * 0.4, size = 1) {
  const sc = capS(PI, th);
  const tail = new THREE.Group();
  tail.name = '포니테일';
  tail.position.copy(surf(PI, th, sc)).addScaledVector(surfNormal(PI, th, sc), 0.006);
  tail.rotation.x = 0.2; // 뒤로 살짝 비스듬히 처짐
  tail.scale.setScalar(size);
  hair.add(tail);
  // 스크런치: 둘레를 따라 주름이 잡힌 도넛
  const R = 0.03;
  const tieGeo = new THREE.TorusGeometry(R, 0.013, 16, 72);
  const tp = tieGeo.attributes.position;
  const c = V();
  const p = V();
  for (let i = 0; i < tp.count; i++) {
    p.fromBufferAttribute(tp, i);
    const u = Math.atan2(p.y, p.x);
    c.set(Math.cos(u) * R, Math.sin(u) * R, 0);
    p.sub(c).multiplyScalar(1 + 0.22 * Math.sin(u * 14)).add(c);
    tp.setXYZ(i, p.x, p.y, p.z);
  }
  tieGeo.rotateX(PI / 2).computeVertexNormals();
  const tie = mesh(tieGeo, tieMat(o), tail, '머리끈');
  tie.position.y = 0.002;
  const L = 0.36;
  const g = lathe([[0.022, 0.004], [0.042, -0.03], [0.056, -0.09], [0.054, -0.16], [0.042, -0.23], [0.026, -0.29],
    [0.011, -0.335], [0, -L]], 48);
  // 아래로 갈수록 뒤로 휘고 옆으로 S자 물결
  const gp = g.attributes.position;
  for (let k = 0; k < gp.count; k++) {
    const y = -gp.getY(k);
    gp.setX(k, gp.getX(k) + 0.03 * Math.sin((2 * PI * y) / L) * (y / L));
    gp.setZ(k, gp.getZ(k) - 0.18 * y * y);
  }
  g.computeVertexNormals();
  mesh(g, mat, tail, '꼬리').userData.outlineWidth = BODY_LINE;
}

// ───────────── 얼굴 ─────────────
function buildHead(head, o, live) {
  const skin = skinMat(live.face, o.skin);
  const g = shellGrid(96, 64, () => PI, (phi, th) => surf(phi, th));
  // 머리 밑바닥(목이 붙는 둘레)에는 외곽선을 두르지 않는다: 그 껍질을 목이 뚫고 올라오면서 턱 바로 밑 목에 가는 줄이 그어진다.
  // 턱선 자체(옆에서 본 머리 윤곽)는 그보다 위라 그대로 남는다
  const gp = g.attributes.position;
  const noLine = new Float32Array(gp.count);
  for (let i = 0; i < gp.count; i++) {
    const th = Math.acos(THREE.MathUtils.clamp(gp.getY(i) / Math.hypot(gp.getX(i), gp.getY(i), gp.getZ(i)), -1, 1));
    noLine[i] = smooth(PI * 0.76, PI * 0.86, th);
  }
  g.setAttribute('noLine', new THREE.Float32BufferAttribute(noLine, 1));
  mesh(g, skin, head, '얼굴');

  // 눈: 세로로 긴 타원 텍스처를 곡면 조각에 입힘
  const eyes = new THREE.Group();
  eyes.name = '눈';
  head.add(eyes);
  // eyes[0]은 캐릭터의 오른쪽 눈(-x), 텍스처는 표정이 바뀔 때마다 다시 그려진다
  for (const [i, s] of [-1, 1].entries()) {
    const mat = new THREE.MeshStandardMaterial({
      map: live.eyes[i], transparent: true, roughness: 0.22, polygonOffset: true, polygonOffsetFactor: -2,
    });
    // 눈은 크고 동그랗게, 얼굴 폭의 절반쯤 벌어지게 (옆으로 돌아가는 만큼 가로 폭을 더 준다)
    const geo = facePatch(s * FACE.eyePhi, FACE.eyeTh, 0.3, 0.28, { flipU: s < 0, bulge: 0.008 });
    const m = mesh(geo, mat, eyes, '눈');
    m.castShadow = false;
  }
  // 눈 깜빡임용: 눈 높이를 기준점으로
  const eyeY = surf(0, FACE.eyeTh - PI * 0.005).y;
  eyes.position.y = eyeY;
  eyes.children.forEach((c) => c.position.y -= eyeY);

  // 코: 피부보다 진한 주황빛 조각이 도톰하게 튀어나옴 (그려 넣는 코는 얼굴 텍스처가 맡는다)
  const noseGeo = NOSE_STYLES[o.noseStyle] ? NOSE_STYLES[o.noseStyle].geo : NOSE_STYLES.classic.geo;
  if (noseGeo) {
    const nose = mesh(noseGeo(), new THREE.MeshPhysicalMaterial({
      color: shade(o.nose, 1), roughness: 0.45, sheen: 0.4, sheenColor: new THREE.Color('#ffd0b0'),
    }), head, '코');
    const np = surf(0, FACE.noseTh);
    nose.position.copy(np).addScaledVector(surfNormal(0, FACE.noseTh), 0.008);
    nose.castShadow = false; // 코 그림자가 어깨에 초승달처럼 떨어지는 것 방지
  }

  // 귀
  // (얼굴 재질을 그대로 쓰면 얼굴 그림 전체가 귀에도 작게 입혀져 볼 발그레와 입이 귀에 찍힌다: 그림 없는 살색 재질을 쓴다)
  const earSkin = skinMat(flatSkin(o.skin));
  for (const s of [-1, 1]) {
    // 귀는 눈 아래~코 높이, 머리 옆면에 붙어 옆으로 살짝 튀어나온다.
    // 참고 사진처럼 위쪽이 넓고 둥글며 아래(귓불)로 갈수록 좁아지는 달걀 꼴
    const earGeo = ellipsoid(0.03, 0.056, 0.034);
    const ep = earGeo.attributes.position;
    for (let i = 0; i < ep.count; i++) {
      const t = ep.getY(i) / 0.056; // 아래 -1 ~ 위 1
      const w = 1 + 0.22 * t;
      ep.setX(i, ep.getX(i) * w);
      ep.setZ(i, ep.getZ(i) * w);
    }
    earGeo.computeVertexNormals();
    const ear = mesh(earGeo, earSkin, head, '귀');
    ear.position.copy(surf(s * PI * 0.5, FACE.earTh)).multiplyScalar(0.99);
    ear.rotation.z = s * 0.15;
    ear.castShadow = false;
  }
}

// ───────────── 몸 ─────────────
// 비율: 다리는 이전의 75%, 몸통은 90% → 머리가 큰 약 2.5등신
const LEG = 0.2; // 엉덩이 관절 ~ 발목
const THIGH = 0.1; // 엉덩이 ~ 무릎
const TY = 0.9; // 몸통 세로 비율
const HIP_Y = 0.04 + LEG + 0.05; // 땅에서 엉덩이까지
const ty = (pts) => pts.map(([r, y]) => [r, y * TY]);
// 목: 옷 윗단(NECK_Y)을 내리고 머리(HEAD_Y)는 그 위로 띄워, 턱과 옷 사이에 피부색 목 기둥이 또렷이 보인다
// (옷이 턱까지 올라오면 목이 파묻혀 어깨가 승모근처럼 솟아 보인다)
export const NECK_Y = 0.218 * TY; // 상의 목둘레 높이
export const HEAD_Y = 0.245 * TY + 0.188; // 머리 중심 높이 (머리 아래쪽 반지름 약 0.19): 목은 아주 짧게, 턱 아래로 조금만 보인다

// 상의 단면 [반지름, 높이] (세로 TY배 전): 목둘레 → 밑단, 끝 세 점은 안쪽으로 접힌 밑단 두께.
// 맨몸 몸통(BODY)을 천 두께만큼만 띄워 그대로 따라간다: 어깨는 둥글게 넘어가고, 겨드랑이 아래로는 종처럼 벌어지지 않고
// 거의 곧게 내려가 밑단만 살짝 여유를 둔다. 옷을 입혀도 몸통 옆선이 다리 바깥선으로 이어지는 맨몸의 실루엣이 그대로 남는다.
// 어깨 끝(목 옆 평평한 윗면 → 옆구리)은 둥근 호(중심 0.073, 0.145)로 채운다: 좁게 꺾이면 팔을 들거나 몸을 틀어
// 소매가 비켜날 때 어깨가 상자 모서리처럼 드러난다
// 목 쪽 윗면은 맨몸 어깨선을 그대로 타고 목 밑동까지 올라간다: 어깨 위가 평평하게 남아 목둘레에 턱이 지지 않는다.
// 목 밑동 끝(SHIRT_RIM)에서 시보리 띠를 두르고, 그 안쪽은 목 속으로 살짝 접어 넣는다
const SHIRT_TOP = [
  // 목 밑동 끝은 목(반지름 약 0.04)에 바짝 붙인다: 떨어져 있으면 테두리가 목에서 들떠 솟아 보인다
  [0.0385, 0.221], [0.0425, 0.2305], [0.0475, 0.2265], [0.057, 0.2207], [0.063, 0.2185], [0.068, 0.2165], [0.073, 0.2145],
  [0.0793, 0.2121], [0.0853, 0.2052], [0.0903, 0.1941],
];
// 윗면 단면 점 사이를 몇 개로 나눌지 (약 2mm 간격). 오버핏으로 반지름이 바뀌어도 점 개수는 같게 둔다
const SHIRT_SEG = SHIRT_TOP.slice(1).map(([r1, y1], i) => Math.max(1, Math.ceil(Math.hypot(r1 - SHIRT_TOP[i][0], y1 - SHIRT_TOP[i][1]) / 0.002)));
const SHIRT_NEXT = [0.0942, 0.1797]; // 윗면 다음에 오는 몸판 첫 점 (어깨 곡선이 그쪽으로 매끈하게 이어지도록)
const SHIRT_RIM_RAW = 1; // SHIRT_TOP 에서 목 밑동 끝
const SHIRT_RIM = SHIRT_SEG[0]; // 촘촘한 윗면에서 목 밑동 끝(시보리 자리)
// 오버핏: 목둘레는 그대로 두고 어깨부터 바깥으로 넉넉하게 (buildBody 가 차림에 따라 정한다 · 0 = 몸에 맞게)
let overfit = 0;
const fitR = (r) => r + overfit * smooth(0.05, 0.078, r);
// 촘촘한 윗면 단면 (오버핏 반영)
const shirtTop = () => densify(SHIRT_TOP.map(([r, y]) => [fitR(r), y]), SHIRT_SEG, [fitR(SHIRT_NEXT[0]), SHIRT_NEXT[1]]);
// 촘촘하게: 단면 점 사이를 segs[i] 개로 나누되, 점을 곧은 선으로 잇지 않고 부드러운 곡선(캣멀롬)으로 잇는다.
// 곧게 이으면 점마다 꺾인 자리가 어깨·목둘레에 가로 줄(각)로 드러난다. next: 마지막 점 다음 점 (곡선 방향만 쓴다)
function densify(pts, segs, next) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 2] ?? pts[i - 1], p1 = pts[i - 1], p2 = pts[i], p3 = pts[i + 1] ?? next ?? pts[i];
    const m = segs[i - 1];
    for (let k = 1; k <= m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2
        + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  return out;
}
// 무늬(봉제선·명암) 자리는 점을 늘리기 전 단면(점 18개)의 순번대로 둔다: lathe 의 텍스처 세로 좌표가 점 순번을 따르므로
// 점을 늘린 만큼 밑단 봉제선이 가슴으로 밀려 올라간다 (SHIRT_UV_IDX: 점마다 옛 순번, 사이 점은 나눠 가진다)
const SHIRT_TOP_IDX = [0, 1, 1.33, 1.67, 2, 2.5, 3, 4, 5, 6];
const SHIRT_UV_IDX = [];
const SHIRT = [
  ...densify(SHIRT_TOP, SHIRT_SEG, SHIRT_NEXT), // (SHIRT_UV_IDX 는 아래에서 채운다)
  SHIRT_NEXT, [0.0967, 0.163], [0.0975, 0.145], [0.101, 0.125], [0.1045, 0.1], [0.1075, 0.065], [0.1095, 0.02], [0.1115, -0.02],
  [0.1125, -0.031], [0.1065, -0.032], [0.1015, -0.02],
];
{
  // 늘린 윗면 점마다 옛 순번: SHIRT_TOP 점 사이를 나눈 비율대로
  for (let i = 1; i < SHIRT_TOP.length; i++) {
    const m = SHIRT_SEG[i - 1];
    if (i === 1) SHIRT_UV_IDX.push(SHIRT_TOP_IDX[0]);
    for (let k = 1; k <= m; k++) SHIRT_UV_IDX.push(SHIRT_TOP_IDX[i - 1] + ((SHIRT_TOP_IDX[i] - SHIRT_TOP_IDX[i - 1]) * k) / m);
  }
  for (let k = 7; SHIRT_UV_IDX.length < SHIRT.length; k++) SHIRT_UV_IDX.push(k);
}
// 후드티 몸판: 모자를 몸판 면을 부풀려 만들므로(옷과 한 덩어리) 윗면 아래 등·어깨 단면을 여섯씩 나눠 촘촘하게
const SHIRT_DENSE_UV = [];
const SHIRT_DENSE = (() => {
  const a = SHIRT.length - 12, b = SHIRT.length - 4; // a: 윗면 마지막 점, b: 밑단 접힘 직전 점
  const segs = [1, ...Array(b - a).fill(6)];
  const out = densify(SHIRT.slice(a - 1, b + 1), segs, SHIRT[b + 1]);
  SHIRT_DENSE_UV.push(...SHIRT_UV_IDX.slice(0, a + 1));
  for (let i = a + 1; i <= b; i++) for (let k = 1; k <= 6; k++) SHIRT_DENSE_UV.push(SHIRT_UV_IDX[i - 1] + ((SHIRT_UV_IDX[i] - SHIRT_UV_IDX[i - 1]) * k) / 6);
  SHIRT_DENSE_UV.push(...SHIRT_UV_IDX.slice(b + 1));
  return [...SHIRT.slice(0, a - 1), ...out, ...SHIRT.slice(b + 1)];
})();
console.assert(SHIRT_DENSE.length === SHIRT_DENSE_UV.length, 'SHIRT_DENSE uv');
// lathe 의 텍스처 세로 좌표를 옛 순번(0~17)대로 다시 매긴다
function shirtUV(g, n, idx = SHIRT_UV_IDX) {
  const uv = g.attributes.uv;
  for (let v = 0; v < uv.count; v++) uv.setY(v, 1 - idx[n - 1 - (v % n)] / 17);
}
// 단면을 따라 잰 길이 (세로 배율 적용 뒤 [반지름, 높이] 목록)
function arcLens(prof) {
  const L = [0];
  for (let i = 1; i < prof.length; i++) L.push(L[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  return L;
}
// 단면 위 길이 t 자리의 점
function arcAt(prof, L, t) {
  for (let i = 1; i < prof.length; i++) {
    if (t <= L[i] || i === prof.length - 1) {
      const k = Math.min(1, Math.max(0, (t - L[i - 1]) / (L[i] - L[i - 1] || 1)));
      return [prof[i - 1][0] + (prof[i][0] - prof[i - 1][0]) * k, prof[i - 1][1] + (prof[i][1] - prof[i - 1][1]) * k];
    }
  }
  return prof[prof.length - 1];
}
// 앞 목둘레 파기: 회전체(lathe 로 만든 뒤, fitTorso 전)의 목 쪽 점을 앞으로 갈수록 상의 윗면 단면(top)을 따라 어깨·가슴 쪽으로
// 미끄러뜨린다. 옆·뒤는 목 밑동 그대로, 정면은 목 밑동에서 SCOOP_Y 높이까지 내려와 앞이 둥글게 파인 목둘레가 된다.
// prof: 이 회전체의 단면(위→아래), at: 각 단면 점의 top 위 길이(없으면 null = 움직이지 않음), off: top 에서 띄운 거리.
// 돌려주는 값: 정점마다 옮기기 전 top 위 길이 = 목둘레에서 얼마나 떨어졌나 (외곽선 규칙에 쓴다)
// 정면 목둘레 높이 (낮을수록 앞이 깊고 넓게 파인다). 지금은 앞도 뒤와 같은 높이로 둔다: 앞만 파면 옷이 목 앞으로
// 늘어난 듯 보이고 테두리가 앞에서 아래로 꺾인다 (목 밑동 높이보다 높게 두면 파지 않는다)
const SCOOP_Y = 1;
// path: 미끄러뜨릴 길 (기본은 윗면 단면. 몸판은 몸판 단면 전체를 주어, 정면에서 끝점에 점이 쌓여 가슴에 주름이 지지 않게 한다)
function scoopNeck(g, prof, at, zs, off = 0, path = ty(shirtTop())) {
  const top = path, L = arcLens(top);
  const rim = L[SHIRT_RIM];
  let front = rim;
  while (front < L[L.length - 1] && arcAt(top, L, front)[1] > SCOOP_Y) front += 0.0005;
  const D = front - rim; // 정면에서 미끄러지는 길이
  const p = g.attributes.position, n = prof.length, out = new Float32Array(p.count).fill(1e3);
  const fronts = new Float32Array(p.count), moved = new Float32Array(p.count).fill(-1);
  for (let v = 0; v < p.count; v++) {
    const t = at[n - 1 - (v % n)]; // lathe 는 단면을 아래→위로 뒤집어 돈다
    if (t === null) continue;
    const x = p.getX(v), z = p.getZ(v), r = Math.hypot(x, z / zs);
    const fr = r > 1e-6 ? Math.max(0, z / zs) / r : 0;
    // 목 끝(rim)보다 안쪽(목 속으로 접힌 자락)은 옮긴 목 끝에서 몸 안쪽으로 그 길이만큼 늘어뜨린다
    // (단면을 따라 그대로 밀면 접힌 자락이 겉면 위로 올라와 겹친다)
    const base = Math.max(t, rim), fold = base - t;
    const t2 = base + D * fr * fr * smooth(rim + D + 0.05, rim + D * 0.3, base);
    out[v] = t; // 목 끝에서 잰 자리 (판 뒤에도 목둘레 기준은 같다)
    fronts[v] = fr * fr;
    moved[v] = t2; // 옮긴 뒤 길 위 자리 (그림 좌표를 같이 옮길 때 쓴다)
    const offV = Array.isArray(off) ? off[n - 1 - (v % n)] : off; // 점마다 다르게 띄울 수 있다
    if ((t2 === base && !fold && !offV) || r < 1e-6) continue;
    // 새 자리: top 위 t2 에서 바깥(법선) 쪽으로 off - fold 만큼
    const [r0, y0] = arcAt(top, L, t2), [r1, y1] = arcAt(top, L, t2 + 0.001);
    const tl = Math.hypot(r1 - r0, y1 - y0) || 1, o = offV - fold;
    const nr = r0 + ((y0 - y1) / tl) * o, ny = y0 + ((r1 - r0) / tl) * o;
    const k = nr / r;
    p.setXYZ(v, x * k, ny, z * k);
  }
  g.computeVertexNormals();
  out.front = fronts; // 정점마다 얼마나 앞쪽인가 (0 옆·뒤 ~ 1 정면)
  out.moved = moved;
  out.pathL = L;
  return out;
}
// 몸 충돌 검사용 상의 단면: 둥글리기 전 모양 그대로 둔다 (두 손 쥐기·팔 밀어내기가 이 모양에 맞춰져 있다)
const SHIRT_FIT = [
  [0.042, 0.2], [0.049, 0.218], [0.063, 0.2175], [0.073, 0.2145], [0.081, 0.208], [0.087, 0.198], [0.091, 0.184],
  [0.094, 0.165], [0.0975, 0.145], [0.101, 0.125], [0.1045, 0.1], [0.1075, 0.065], [0.1095, 0.02], [0.1115, -0.02],
];
// 목 단면 (몸통 기준 높이): 머리 속에서 넓게 시작해 목둘레까지
// 목은 머리 폭의 5분의 1쯤으로 가늘게
const NECK = [[0.072, HEAD_Y - 0.13], [0.058, HEAD_Y - 0.158], [0.045, HEAD_Y - 0.178], [0.039, HEAD_Y - 0.2], [0.039, NECK_Y + 0.012]];
// 맨몸 몸통 단면: 어깨까지는 상의와 같고, 겨드랑이 아래로는 벌어지지 않고 곧게 내려가 골반·다리 바깥선으로 그대로 이어진다
const BODY = [
  [0.046, 0.2], [0.052, 0.218], [0.063, 0.2175], [0.073, 0.2145], [0.0793, 0.2121], [0.0853, 0.2052], [0.0903, 0.1941],
  [0.0925, 0.18],
  // 허리 아래(속옷 속에 숨는 곳)는 조금 안으로 넣는다: 속옷과 간격이 거의 없어 앞면을 눌러 다리로 이을 때 맨살이 비쳐 나온다
  [0.093, 0.165], [0.094, 0.145], [0.097, 0.125], [0.1, 0.1], [0.102, 0.065], [0.103, 0.02], [0.098, -0.03], [0.086, -0.05],
];
// 높이 y(세로 배율 적용 전)에서 셔츠 겉 반지름
function shirtRadius(y) {
  const side = SHIRT.slice(1, SHIRT.length - 2);
  for (let i = 1; i < side.length; i++) {
    const [r1, y1] = side[i];
    if (y >= y1) {
      const [r0, y0] = side[i - 1];
      return fitR(r0 + ((r1 - r0) * (y - y0)) / (y1 - y0)); // 오버핏이면 넉넉한 만큼
    }
  }
  return fitR(side[side.length - 1][0]);
}
// 어깨 관절: 목둘레 바로 아래, 몸통 곡면보다 안쪽에 둔다 → 소매 윗선이 넥라인에서 곧장 시작해
// 목 → 어깨 → 팔이 끊기지 않는 한 줄의 A자 경사로 떨어진다 (낮고 바깥이면 몸통 어깨 곡선과 소매 사이가 뚝 끊겨 보인다).
// 값을 바꾸면 두 손으로 도구를 쥐는 자세가 달라지므로 collision.check.js 를 꼭 돌릴 것 (조금만 달라도 통과·실패가 갈린다)
// 몸통·다리 굵기 배율 (단면 수치는 그대로 두고 다 만든 뒤 가로·앞뒤로 줄인다: slimBody)
export const BODY_K = 0.9;
export const LEG_K = 0.88;
export const SHOULDER = { x: 0.076 * BODY_K, y: 0.184 * TY };

// 소매·맨팔 윗부분: 어깨 관절을 중심으로 한 둥근 마감(어깨 살). 팔과 함께 돌기 때문에 팔을 어느 쪽으로 움직여도
// 몸통 어깨선과 팔이 둥글게 이어지고 따로 떨어져 보이지 않는다. 팔보다 조금 굵게 잡아 팔을 들 때 생기는
// 몸통 어깨선과 팔 윗면 사이의 오목한 꺾임을 둥글게 메운다
const CAP_R = 0.027;
// 둥근 반구 그대로 둔다: 마감이 팔 각도를 따라 기울어(shoulderBone) 몸통 어깨 호와 볼록하게만 이어진다.
// 납작하게 누르면 몸통 호가 급히 떨어진 뒤 마감이 다시 솟아 그 사이가 오목하게 꺼진다
const SHOULDER_CAP = [0, 20, 40, 60, 78, 90].map((d) => [CAP_R * Math.sin((d * PI) / 180), CAP_R * Math.cos((d * PI) / 180)]);
// 어깨 둥근 마감의 외곽선: 몸통과 맞닿는 쪽(몸 안쪽 반쪽)은 선을 긋지 않는다.
// 선이 남으면 팔을 들거나 몸을 틀 때 몸통 위에 소매 테두리가 그어져 어깨가 따로 붙은 공처럼 끊겨 보인다.
// (바깥쪽 꼭대기는 남긴다: 차렷 자세에서 어깨 윗선이 이 마감의 윤곽이다)
// s: 팔 방향(-1 오른팔, 1 왼팔). 반환값 0 = 선 그대로, 1 = 선 없음
const capLine = (s) => (x, y) => smooth(0.004, -0.012, x * s) * smooth(-0.05, -0.025, y);
// 반소매 어깨: 관절 안쪽 [SEAM_OUT, SEAM_IN] 구간에서 몸판 선 → 소매 선으로 맞바꾼다. 이 구간의 소매 어깨는 몸판 겉면에 딱 붙여 두어
// (blendSleeveNormals) 두 선이 같은 자리에 놓인다: 자리가 어긋나면 어깨선에 계단·겹줄이 생긴다
const SEAM_IN = 0.03, SEAM_OUT = 0.02;
const shortCapLine = (s) => (x, y) => smooth(-SEAM_OUT, -SEAM_IN, x * s) * smooth(-0.07, -0.045, y); // 몸판에 붙여 둔 높이(관절 아래 4cm)까지 안쪽 선을 지운다
// 반소매 어깨: 몸판 외곽선이 사라지는 만큼 소매 외곽선이 생겨 어깨 윤곽이 끊기거나 움푹 꺾이지 않게 같은 구간에서 맞바꾼다

// 셔츠 겉면을 따라가는 세로 단면 조각 (아래→위, off만큼 띄움): 로고·지퍼·주머니 같은 덧댐에 쓴다
function shirtProf(y0, y1, off = 0.002, n = 8) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const y = y1 + ((y0 - y1) * i) / n;
    pts.push([shirtRadius(y) + off, y * TY]);
  }
  return pts;
}
// 긴바지 차림의 상의는 아래로 갈수록 앞뒤 두께를 줄인다: 옆에서 보면 A라인 밑단이 가는 바지 앞뒤로 튜브처럼 떠 보이므로,
// 좌우 폭(정면 실루엣)은 그대로 두고 앞뒤만 바지 쪽으로 자연스럽게 떨어지게 한다. (buildBody 가 차림에 따라 켠다)
let hemTaper = 0;
const depthK = (y) => 1 - 0.3 * hemTaper * smooth(0.12, -0.03, y); // y: 몸통 기준 높이
// 옆에서 본 몸통 두께(앞뒤 반두께): 높이 y(몸통 기준), 그 높이의 회전체 반지름 r.
// 몸통은 앞뒤로 납작(0.78배)하지만, 위쪽은 목 굵기에서 시작해 가슴·등까지 완만하게 불어나는 물방울 꼴로 떨어진다.
// (어깨 높이까지 납작한 통 두께 그대로 올라가면 옆에서 볼 때 몸통이 상자처럼 머리 밑에 바로 붙어 보인다)
const NECK_TOP = 0.206; // 이보다 위(목)는 둥근 그대로
function sideDepth(y, r) {
  if (y >= NECK_TOP + 0.006) return r;
  const u = Math.max(0, Math.min(1, (NECK_TOP - y) / (NECK_TOP - 0.12)));
  const curve = 0.039 + 0.033 * (1 - (1 - u) ** 2); // 목 두께 → 가슴 두께, 위쪽일수록 빨리 불어나는 곡선
  const flat = 0.78 * r;
  const d = Math.min(r, flat + (curve - flat) * smooth(0.11, 0.2, y)) * depthK(y);
  // 둥근 목과 만나는 곳은 두께가 뚝 끊기지 않게 섞는다 (끊기면 목 밑에 주름·외곽선 꺾임이 생긴다)
  return d + (r - d) * smooth(NECK_TOP - 0.014, NECK_TOP + 0.006, y);
}
// 몸통에 붙는 조각(상의·밑단 띠·덧댐)의 앞뒤 두께를 같은 곡선으로 맞춘다. zs: 회전체를 만들 때 이미 곱한 앞뒤 비율
function fitTorso(g, zs = 0.78) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i) / zs;
    const r = Math.hypot(x, z);
    if (r > 1e-6) p.setZ(i, z * (sideDepth(p.getY(i), r) / r));
  }
  g.computeVertexNormals();
  return g;
}
// 셔츠 앞면에서 가로 x 지점의 앞뒤 위치
const shirtZ = (y, x) => {
  const r = shirtRadius(y);
  return Math.sqrt(Math.max(0, r * r - x * x)) * (sideDepth(y * TY, r) / r);
};

// 회전체의 한 부분(부채꼴)만 떼어 낸 덧댐 조각: 정면이 phi=0, 캐릭터 왼쪽(+x)이 +phi. 텍스처는 조각에 꽉 차게 입혀진다
function sector(pts, phiC, dPhi, zs, mat, parent, name) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 12, phiC - dPhi, dPhi * 2);
  if (zs !== 1) fitTorso(g.scale(1, 1, zs), zs); // 앞뒤로 납작한 조각은 몸통에 붙는 것뿐
  g.computeVertexNormals();
  const m = mesh(g, mat, parent, name);
  m.castShadow = false;
  m.userData.noOutline = true; // 옷 위에 붙은 무늬라 따로 외곽선을 두르지 않는다
  return m;
}
// 가슴 앞 한가운데 단추들 (셔츠·우비): ys = 몸통 기준 높이(세로 배율 전), 옷 겉면에 붙인다
function frontButtons(torso, ys, color, r) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
  for (const y of ys) {
    const b = mesh(ellipsoid(r, r, r * 0.45, 12), mat, torso, '단추');
    b.position.set(0, y * TY, shirtZ(y, 0) + r * 0.35);
    b.userData.noOutline = true;
  }
}
// 셔츠 깃: 목둘레를 한 바퀴 두르고 어깨 위로 접혀 내려온 두 장. 앞 끝은 가슴 아래·바깥으로 늘여 뾰족하게
function shirtCollar(torso, color) {
  const cm = clothMat(clothTexture('shirtCollar', color, { ao: [[0, 0.9], [0.4, 1], [1, 0.95]] }), clothBump('peter', []));
  cm.side = THREE.DoubleSide;
  // 목 → 바깥 (옷 윗면보다 4mm 위, 목 쪽은 세운 띠처럼 조금 솟는다)
  const prof = ty([[0.043, 0.2335], [0.05, 0.231], [0.058, 0.2245], [0.068, 0.2205], [0.0793, 0.2161], [0.0853, 0.2092], [0.091, 0.1975]])
    .map(([r, y]) => new THREE.Vector2(r, y)).reverse(); // LatheGeometry 는 바깥 점이 먼저
  const n = prof.length;
  for (const [start, len] of [[0.14, PI * 0.92], [PI * 2 - 0.14 - PI * 0.92, PI * 0.92]]) {
    const g = new THREE.LatheGeometry(prof, 40, start, len);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f = (1 - (i % n) / (n - 1)) ** 1.5; // 바깥 끝일수록 1
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), phi = Math.atan2(x, z), r = Math.hypot(x, z);
      const tip = smooth(0.8, 0.14, Math.abs(phi)) * f; // 앞 끝일수록 1
      if (tip <= 0) continue;
      const ny = y - 0.042 * tip, nphi = phi + Math.sign(phi) * 0.3 * tip;
      const nr = Math.max(r, shirtRadius(ny / TY) + 0.004);
      p.setXYZ(i, Math.sin(nphi) * nr, ny, Math.cos(nphi) * nr);
    }
    mesh(fitTorso(g.scale(1, 1, 0.8), 0.8), cm, torso, '셔츠깃').position.y = 0.002;
  }
}
// 다른 부위 속으로 들어가 이어지는 쪽 끝에는 외곽선을 두르지 않는다 (이음새마다 갈색 고리가 그어지지 않게)
// f(x, y, z) → 0(외곽선 그대로) ~ 1(없음)
function fadeLine(m, f) {
  const p = m.geometry.attributes.position;
  const a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = f(p.getX(i), p.getY(i), p.getZ(i));
  m.geometry.setAttribute('noLine', new THREE.Float32BufferAttribute(a, 1));
  return m;
}
const flatMat = (color, map = null) => new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : color, map, roughness: 0.8, side: THREE.DoubleSide });

// ───────────── 의상 ─────────────
// sleeve: 소매 길이, pants: 발목까지 오는 긴바지(하의 선택과 상관없이), inner: 반팔 안에 긴팔을 겹쳐 입음, accent: 기본 배색
export const OUTFITS = {
  tee: { label: '무지티', sleeve: 'short' },
  street: { label: '오버핏 반팔', sleeve: 'short', pants: true, accent: '#e2574c' },
  hoodie: { label: '로고 후드티', sleeve: 'long', pants: true, accent: '#e2574c' },
  track: { label: '트랙 집업', sleeve: 'long', pants: true, accent: '#ffffff' },
  layered: { label: '레이어드 긴팔', sleeve: 'short', inner: true, pants: true, accent: '#fffaf2' },
  // 옷가게 새 옷: 맨투맨(목·밑단·소맷부리 시보리) · 셔츠(뾰족한 깃 + 단추) · 원피스(같은 천 치마가 붙는다) · 우비(모자 + 긴 자락, 반짝이는 비닐)
  sweat: { label: '맨투맨', sleeve: 'long', pants: true },
  shirt: { label: '셔츠', sleeve: 'long', pants: true },
  dress: { label: '원피스', sleeve: 'short', dress: true, accent: '#ffffff' },
  raincoat: { label: '우비', sleeve: 'long', pants: true, coat: true },
  // 옷을 걷어 낸 맨몸 (점검용): 몸통·어깨·팔다리가 이어지는 모양을 옷 없이 본다. 속바지만 입힌 인형 몸
  base: { label: '기본 외형(맨몸)', sleeve: 'none', bare: true },
  // 맨몸 위에 티셔츠를 그려 칠한 시안: 옷을 덧대지 않아 몸 실루엣이 맨몸 그대로이고, 목 시보리·소매 끝도 그림이다
  paint: { label: '그림 티(시안)', sleeve: 'none', bare: true, paint: true },
};
// 모자: front/back = 모자 끝선의 극각(π 배수), fit = 머리에 얹히는 높이 배율
export const HATS = {
  // 머리를 푹 감싸게: 뒤·옆 끝선을 뒤통수 아래까지 내리고 정수리를 둥글게 올린다 (얕으면 머리 위에 얹힌 뚜껑처럼 보인다)
  beanie: { label: '니트 비니', front: 0.41, back: 0.6, fit: (th) => 1.19 + 0.11 * Math.max(0, Math.cos(th)) ** 1.5 },
  // 볼캡: 정수리가 동글게 부푼 크라운이 이마까지 폭 내려온다
  cap: { label: '스트릿 볼캡', front: 0.385, back: 0.6, fit: (th) => 1.17 + 0.07 * Math.max(0, Math.cos(th)) ** 1.5 },
};
// 고양이 탈: 얼굴만 동그랗게 내놓고 머리 전체를 폭 감싸는 도톰한 후드 + 큰 세모 귀.
// line: 끝선을 직접 정한다 — 이마 위에서 시작해 볼 옆으로 내려가 턱 아래·목덜미까지 감싼다
HATS.cat = {
  label: '고양이 탈', front: 0.37, back: 0.8, hood: true,
  fit: (th) => 1.22 + 0.06 * Math.max(0, Math.cos(th)) ** 1.5,
  line: (phi) => PI * (0.37 + 0.41 * smooth(0.5, 1.2, Math.abs(phi)) + 0.02 * smooth(1.6, 2.6, Math.abs(phi))),
};
// 몸통 모양을 옆모습으로 정하는 모자 (buildShapedHat): 머리를 fit 높이로 감싸는 안쪽 면 바깥에 몸통을 세우고 끝선에 챙을 단다.
// crown: top 정수리 위로 솟는 높이 · taper 윗판 반지름 / 끝선 반지름 · cx, cy 윗판 모서리 둥글기 · dent 윗판 가운데 앞뒤로 눌린 골 · tilt 한쪽으로 기울기(베레모)
//   bulge: 옆벽이 위쪽은 넓게 버티다 끝선 가까이에서 안으로 말린다 (클수록 둥글게 부푼다)
// brim: w 챙 폭 · droop 끝이 처지는 높이 · lift 앞 챙이 들리는 높이 (내려다보는 카메라에 얼굴을 가리지 않게) · wave 챙 물결 · frontCut 앞 챙을 줄이는 비율
// mat: 감 (straw 밀짚 · twill 면 · felt 펠트) · color 기본 색 · band 띠 색 (hatBand 가 없을 때) · bandH 띠 높이 · bow 띠 옆 리본 크기
const HAT_FIT = (th) => 1.16 + 0.06 * Math.max(0, Math.cos(th)) ** 1.5;
Object.assign(HATS, {
  straw: {
    label: '밀짚 챙모자', front: 0.36, back: 0.5, fit: HAT_FIT, mat: 'straw', color: '#e9cf8c', band: '#ffffff', bandH: 0.024, bow: 1,
    crown: { top: 0.012, taper: 0.9, cx: 0.07, cy: 0.06 }, brim: { w: 0.125, droop: 0.03, lift: 0.06, wave: 0.01, frontCut: 0.45 },
  },
  boater: {
    // 납작하고 넓은 몸통: 끝선을 조금 높여 몸통이 키 큰 실크해트처럼 보이지 않게
    label: '보터 햇', front: 0.33, back: 0.44, fit: HAT_FIT, mat: 'straw', color: '#efd79c', band: '#2b2b33', bandH: 0.028, bow: 0.6,
    crown: { top: 0.012, taper: 1.0, cx: 0.014, cy: 0.012 }, brim: { w: 0.085, droop: 0.004, lift: 0.012, wave: 0, frontCut: 0 },
  },
  bucket: {
    label: '버킷햇', front: 0.36, back: 0.5, fit: HAT_FIT, mat: 'twill', color: '#d9c19b',
    crown: { top: 0.016, taper: 0.86, cx: 0.05, cy: 0.035 }, brim: { w: 0.072, droop: 0.04, lift: 0.006, wave: 0, frontCut: 0.1 },
  },
  beret: {
    // 머리 위에 얹혀 옆으로 넘치는 납작하고 도톰한 원판: 옆벽이 아래에서 안쪽으로 둥글게 말려 들어간다 (bulge)
    label: '베레모', front: 0.31, back: 0.42, fit: HAT_FIT, mat: 'felt', color: '#c8443c',
    crown: { top: 0.006, taper: 1.17, cx: 0.1, cy: 0.05, tilt: 0.05, bulge: 2.2 },
  },
  floppy: {
    label: '플로피 펠트 햇', front: 0.36, back: 0.5, fit: HAT_FIT, mat: 'felt', color: '#5a3f2e', band: '#2b2b33', bandH: 0.02,
    crown: { top: 0.04, taper: 0.9, cx: 0.035, cy: 0.035, dent: 0.022 }, brim: { w: 0.12, droop: 0.035, lift: 0.055, wave: 0.006, frontCut: 0.45 },
  },
});

// 손목에서 끊김 없이 이어지는 동그란 손
function mittenGeometry() {
  // 엄지 없는 동그란 주먹: 손목에서 둥글게 부풀었다가 끝이 둥글게 닫힌다 (앞뒤로 누르지 않아 어느 쪽에서 봐도 동그랗다)
  return lathe([[0.012, 0.02], [0.02, 0.014], [0.024, 0.006], [0.028, -0.006], [0.036, -0.024], [0.0415, -0.044], [0.0405, -0.06], [0.034, -0.076], [0.022, -0.086], [0, -0.09]], 32);
}

// 도톰한 꽃: 두께 있는 꽃잎이 바깥쪽으로 살짝 들려 컵 모양을 이루고, 가운데 꽃술이 봉긋
function flower(petalCol, parent) {
  const g = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({ color: petalCol, roughness: 0.55 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    const pt = mesh(ellipsoid(0.017, 0.0085, 0.0125, 20), petalMat, g, '꽃잎');
    pt.position.set(Math.cos(a) * 0.015, 0.002, Math.sin(a) * 0.015);
    pt.rotation.y = -a;
    pt.rotateZ(0.38);
  }
  const c = mesh(ellipsoid(0.0095, 0.0085, 0.0095, 16), new THREE.MeshStandardMaterial({ color: '#ffd84a', roughness: 0.5 }), g, '꽃술');
  c.position.y = 0.007;
  parent.add(g);
  return g;
}

function buildFlowerCrown(head) {
  const crown = new THREE.Group();
  crown.name = '화관';
  head.add(crown);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#6fb85a', roughness: 0.7 });
  const budMat = new THREE.MeshStandardMaterial({ color: '#fff4f0', roughness: 0.5 });
  const cols = ['#ff7a7a', '#ffb36b', '#c79cf2', '#ff9ec4', '#ffb36b', '#ff7a7a'];
  const up = V(0, 1, 0);
  const n = cols.length;
  cols.forEach((c, i) => {
    const phi = -0.78 + (1.56 * i) / (n - 1);
    const th = PI * (0.16 + (i % 2) * 0.02);
    const sc = capScale(th) + 0.065; // 앞머리 가닥보다 위로
    const f = flower(c, crown);
    f.position.copy(surf(phi, th, sc));
    f.quaternion.setFromUnitVectors(up, surfNormal(phi, th, sc));
    f.scale.setScalar(1.6 + (i % 2) * 0.3);
    // 잎사귀 + 꽃 사이 작은 봉오리
    const lf = mesh(ellipsoid(0.026, 0.006, 0.012, 12), leafMat, crown, '잎');
    lf.position.copy(surf(phi + 0.14, th + 0.02, sc - 0.02));
    lf.quaternion.setFromUnitVectors(up, surfNormal(phi + 0.14, th, sc));
    lf.rotateY(0.7);
    if (i < n - 1) {
      const bud = mesh(ellipsoid(0.008, 0.008, 0.008, 12), budMat, crown, '봉오리');
      bud.position.copy(surf(phi + 0.78 / (n - 1), th + 0.03, sc - 0.01));
    }
  });
}

// 두 점을 잇는 막대
function rod(a, b, r, mat, parent, name) {
  const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 10), mat, parent, name);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

// 안경 모양 (o.glassesStyle): 없으면 둥근 안경 (glasses: true 만 있던 예전 안경과 똑같이)
// o.glassesColor = 테 색 · o.lensColor = 색 렌즈 (있으면 눈이 가려지는 선글라스 + 반짝 하이라이트)
// 렌즈 윤곽 (렌즈 판 위 x·y): a = 가로 반폭, yT = 안경다리가 붙는 높이, open = 위쪽만 테 (반무테)
export const GLASSES = {
  square: { a: 0.062, b: 0.047, n: 5, tube: 0.0058, yT: 0.016 }, // 네모 뿔테: 두툼한 테
  half: { a: 0.06, b: 0.044, n: 4, tube: 0.0052, yT: 0.016, open: true }, // 반무테: 위쪽만 테, 아래는 렌즈만
  thin: { a: 0.056, b: 0.048, n: 2, tube: 0.0026, yT: 0.012 }, // 얇은 금테: 가는 타원 테
  big: { a: 0.067, b: 0.067, n: 2, tube: 0.0056, yT: 0.012 }, // 동그란 큰 테
  heart: { a: 0.06, tube: 0.005, yT: 0.024, heart: true }, // 하트 테
};
// 윤곽 점: 초타원 (n=2 타원, 클수록 네모) · 하트 (위가 두 봉우리, 아래가 뾰족)
export function glassesOutline(st, N = 72) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * PI * 2;
    if (st.heart) {
      const k = st.a / 16;
      pts.push(new THREE.Vector2(16 * Math.sin(t) ** 3 * k, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) * k));
    } else {
      const c = Math.cos(t), s = Math.sin(t), e = 2 / st.n;
      pts.push(new THREE.Vector2(st.a * Math.sign(c) * Math.abs(c) ** e, st.b * Math.sign(s) * Math.abs(s) ** e));
    }
  }
  return pts;
}

// 안경: 눈 중심 앞에 테 + 렌즈, 코받침 다리, 머리 옆을 따라 귀로 가는 안경다리
function buildGlasses(head, o = {}) {
  const g = new THREE.Group();
  g.name = '안경';
  head.add(g);
  const style = o.glassesStyle === 'sport' || GLASSES[o.glassesStyle] ? o.glassesStyle : 'round';
  const thin = style === 'thin';
  const frame = new THREE.MeshStandardMaterial({ color: o.glassesColor ?? '#4a3426', roughness: thin ? 0.25 : 0.35, metalness: thin ? 0.7 : 0.4 });
  const tint = o.lensColor;
  // 선글라스 렌즈는 짙게 (눈이 거의 안 보이게), 맑은 렌즈는 옅게
  const lens = tint
    ? new THREE.MeshStandardMaterial({ color: tint, transparent: true, opacity: 0.93, roughness: 0.12, metalness: 0.15, depthWrite: false, side: THREE.DoubleSide })
    : new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false });
  const shine = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false });
  // 색 렌즈 위 하이라이트: 보는 쪽 왼쪽 위에 비스듬한 빛줄기 + 작은 점 (렌즈 판 기준 자리)
  const highlight = (parent, x, y) => {
    const m = mesh(mergeGeometries([new THREE.CircleGeometry(1, 20).scale(0.015, 0.0065, 1).rotateZ(0.6).translate(x, y, 0.0015),
      new THREE.CircleGeometry(0.0042, 12).translate(x + 0.019, y - 0.012, 0.0015)]), shine, parent, '렌즈빛');
    m.castShadow = false; m.renderOrder = 2;
  };
  const Z = V(0, 0, 1);
  const R = 0.054;
  const LK = 0.9; // 렌즈 판 크기 배율
  const inner = [];
  const eye = (s) => {
    const n = surfNormal(s * FACE.eyePhi, FACE.eyeTh);
    return { c: surf(s * FACE.eyePhi, FACE.eyeTh).addScaledVector(n, 0.032), q: new THREE.Quaternion().setFromUnitVectors(Z, n.clone().lerp(Z, 0.6).normalize()) };
  };
  // 안경다리: 테 바깥 끝에서 관자놀이를 지나 귀까지
  const temple = (s, outer) => {
    const mid = surf(s * 1.0, PI * 0.52, 1.07);
    rod(outer, mid, 0.0032, frame, g, '안경다리');
    rod(mid, surf(s * PI * 0.5, PI * 0.52, 1.05), 0.0032, frame, g, '안경다리');
  };
  if (style === 'sport') {
    // 스포츠 고글: 두 눈을 한 장으로 덮는 휜 렌즈 (세로 원통 조각). 양 끝은 좁아지고 아래 가운데는 코 자리만큼 파인다
    const { c } = eye(1);
    const zc = c.z - 0.2, r = Math.hypot(c.x, c.z + 0.012 - zc), T = Math.asin(Math.min(0.95, (c.x + 0.058) / r)), H = 0.1;
    const geo = new THREE.CylinderGeometry(r, r, H, 48, 8, true, -T, 2 * T);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.atan2(p.getX(i), p.getZ(i)) / T;
      let y = p.getY(i) * (1 - 0.32 * u * u) + 0.008 * u * u;
      if (y < 0) y *= 1 - 0.5 * Math.exp(-((u / 0.16) ** 2));
      p.setY(i, y);
    }
    geo.computeVertexNormals();
    const visor = new THREE.Group();
    visor.position.set(0, c.y + 0.004, zc);
    g.add(visor);
    const ln = mesh(geo, tint ? lens : new THREE.MeshStandardMaterial({ color: '#3a4250', transparent: true, opacity: 0.9, roughness: 0.12, depthWrite: false, side: THREE.DoubleSide }), visor, '렌즈');
    ln.castShadow = false;
    ln.renderOrder = 1; // 눈(반투명 그림)보다 나중에 그려 눈을 덮는다
    // 윗테: 렌즈 위 가장자리를 따라
    const top = [];
    for (let i = 0; i <= 24; i++) { const u = -1 + (i / 12); const a = u * T; top.push(V(r * Math.sin(a), (H / 2) * (1 - 0.32 * u * u) + 0.008 * u * u, r * Math.cos(a))); }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top), 48, 0.0042, 8, false), frame, visor, '안경테');
    // 하이라이트: 렌즈 곡면 바깥쪽에 붙여 (보는 쪽 왼쪽 눈 위)
    const hl = new THREE.Group();
    const ha = -Math.asin(c.x / r) - 0.05;
    hl.position.set(r * Math.sin(ha), 0, r * Math.cos(ha));
    hl.rotation.y = ha;
    visor.add(hl);
    highlight(hl, -0.012, 0.018);
    for (const s of [-1, 1]) temple(s, V(s * r * Math.sin(T), (H / 2) * 0.68 - 0.012, r * Math.cos(T)).add(visor.position));
    noLines(g);
    return;
  }
  const st = GLASSES[style];
  const outline = st ? glassesOutline(st) : null;
  for (const s of [-1, 1]) {
    const { c, q } = eye(s);
    const lensG = new THREE.Group(); // 렌즈 판: 눈 앞에 얼굴과 나란히
    lensG.position.copy(c);
    lensG.quaternion.copy(q);
    lensG.scale.setScalar(LK); // 렌즈를 조금 작게: 얼굴에 비해 커 보이면 그려 붙인 것 같다
    g.add(lensG);
    let a = R, yB = 0.012, yT = 0.01;
    if (st) {
      a = st.a; yT = st.yT; yB = st.heart ? 0.022 : 0.014;
      // 테: 윤곽을 따라 굵은 관 (반무테는 위쪽 절반만)
      const pts3 = outline.map((v) => V(v.x, v.y, 0));
      const path = st.open ? [...pts3.slice(-3), ...pts3.slice(0, outline.length / 2 + 4)] : pts3;
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path, !st.open), 96, st.tube * 0.75, 8, !st.open), frame, lensG, '안경테');
      const ln = mesh(new THREE.ShapeGeometry(new THREE.Shape(outline), 24), lens, lensG, '렌즈');
      ln.castShadow = false;
      if (tint) ln.renderOrder = 1; // 선글라스: 눈(반투명 그림)보다 나중에 그려 눈을 가린다 (맑은 렌즈는 예전 그대로)
    } else {
      mesh(new THREE.TorusGeometry(R, 0.0038, 12, 56), frame, lensG, '안경테');
      const ln = mesh(new THREE.CircleGeometry(R, 40), lens, lensG, '렌즈');
      ln.castShadow = false;
      if (tint) ln.renderOrder = 1;
    }
    if (tint) highlight(lensG, -0.02, st?.heart ? 0.02 : 0.018);
    inner.push(c.clone().add(V(-s * a * LK, yB * LK, 0).applyQuaternion(q)));
    temple(s, c.clone().add(V(s * a * LK, yT * LK, 0).applyQuaternion(q)));
  }
  rod(inner[0], inner[1], 0.0034, frame, g, '코다리');
  noLines(g);
}
// 안경에는 툰 외곽선을 긋지 않는다: 가는 테에 검은 선이 둘리면 펜으로 그려 붙인 것처럼 보인다
function noLines(g) { g.traverse((m) => { if (m.isMesh) m.userData.noOutline = true; }); }

// ───────────── 머리 소품 (o.hairAcc · o.hairAccColor, 옷가게 소품샵 shared/clothes.js) ─────────────
// pin: 한쪽 귀 위에 꽂는 핀 모양 (pair: 위아래로 두 개) · band: 머리 위를 넘어가는 머리띠 [반폭, 반두께] · ears: 머리띠 위 귀 · bow: 머리띠 옆 리본
export const HAIR_ACCS = {
  bar: { label: '일자 핀', pin: 'bar' }, bar2: { label: '일자 핀 한 쌍', pin: 'bar', pair: true },
  star: { label: '별 핀', pin: 'star' }, star2: { label: '별 핀 한 쌍', pin: 'star', pair: true },
  heart: { label: '하트 핀', pin: 'heart' }, heart2: { label: '하트 핀 한 쌍', pin: 'heart', pair: true },
  flower: { label: '꽃 핀', pin: 'flower' }, bow: { label: '큰 리본 핀', pin: 'bow' },
  band: { label: '머리띠', band: [0.0075, 0.0035] }, padband: { label: '도톰 머리띠', band: [0.0135, 0.009] },
  ribbonband: { label: '리본 머리띠', band: [0.0075, 0.0035], bow: true },
  catband: { label: '고양이 귀 머리띠', band: [0.0075, 0.0035], ears: 'cat' }, bunnyband: { label: '토끼 귀 머리띠', band: [0.0075, 0.0035], ears: 'bunny' },
};
const ACC_PINK = '#f6a5b5'; // 귀 안쪽
// 별 · 하트 윤곽 (판 위 x·y, 가운데가 원점)
function starShape(R, r) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = PI / 2 + (i * PI) / 5, k = i % 2 ? r : R; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
  return sh;
}
const heartShape = (a) => new THREE.Shape(glassesOutline({ heart: true, a }, 48));
// 도톰한 판: 뒷면이 z 0 (머리에 닿는 쪽), 앞으로 두께
const slab = (shape, depth = 0.005) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.0018, bevelSize: 0.0016, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, 0.0018);
// 리본: 양쪽 고리 + 가운데 매듭 + 아래로 늘어진 두 자락 (판 위 x·y, 앞이 +z)
function accBow(mat, parent) {
  for (const s of [-1, 1]) {
    const loop = mesh(ellipsoid(0.025, 0.016, 0.009, 20), mat, parent, '리본');
    loop.position.set(s * 0.021, 0.002, 0.009);
    loop.rotation.z = s * 0.28;
    const tail = mesh(new THREE.BoxGeometry(0.009, 0.026, 0.004), mat, parent, '리본자락');
    tail.position.set(s * 0.009, -0.017, 0.006);
    tail.rotation.z = s * 0.38;
  }
  mesh(ellipsoid(0.009, 0.011, 0.009, 14), mat, parent, '리본매듭').position.z = 0.012;
}
// 머리 위 한 점에 붙일 틀: 위치 + 방향 (z = 머리 바깥, y = 정수리 쪽, x = 방위각이 느는 쪽)
function accFrame(at, phi, th, lift = 0) {
  const e = 0.05;
  const dx = at(phi + e, th).sub(at(phi - e, th)).normalize();
  const up = at(phi, th - e).sub(at(phi, th + e));
  const n = V().crossVectors(dx, up).normalize();
  const y = V().crossVectors(n, dx);
  const g = new THREE.Group();
  g.position.copy(at(phi, th)).addScaledVector(n, lift);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dx, y, n));
  return g;
}
// ───────────── 우산 (o.umbrella · o.umbrellaColor · o.umbrellaAccent, 옷가게 소품샵 shared/clothes.js) ─────────────
// 비·눈이 오는 바깥에서 왼손으로 머리 위에 펼쳐 든다 (update 가 손 위치에 맞춰 세운다). 원점 = 손으로 쥐는 곳, 위가 +y
// ribs: 살 개수 · T: 덮개가 내려오는 각 (클수록 깊은 돔) · R: 덮개 반지름 · sag: 살 사이가 오목한 정도 · edge: 가장자리 모양
export const UMBRELLAS = {
  basic: { label: '장우산', ribs: 8 },
  stripe: { label: '줄무늬 우산', ribs: 8, panels: 'stripe' },
  rainbow: { label: '무지개 우산', ribs: 8, panels: 'rainbow' },
  dot: { label: '물방울 우산', ribs: 8, dots: true },
  frill: { label: '프릴 우산', ribs: 8, frill: true },
  clear: { label: '투명 비닐 우산', ribs: 8, T: 1.25, clear: true },
  lace: { label: '레이스 양산', ribs: 12, T: 0.85, R: 0.43, frill: true, sag: 0.02 },
  flower: { label: '꽃잎 우산', ribs: 6, edge: 'petal', top: 'flower' },
  star: { label: '별 우산', ribs: 5, edge: 'star', sag: 0.1 },
  frog: { label: '개구리 우산', ribs: 8, top: 'frog' },
  cat: { label: '고양이 우산', ribs: 8, top: 'cat' },
  bear: { label: '곰돌이 우산', ribs: 8, top: 'bear' },
};
const RAINBOW = ['#ef6a6a', '#f4a259', '#f6d55c', '#8fd16f', '#6cc3ef', '#6f8fe0', '#a98be0', '#f28ab8'];
export const UMB_SHAFT = 0.74; // 손에서 덮개 꼭대기까지
const UMB_ACTS = new Set(['idle', 'walk', 'run', 'crouch', 'crouchWalk']); // 우산을 펴 드는 동작 (그 밖의 동작은 접어 둔다)
const UMB_ARM = { 'shoulderL.rx': -0.2, 'shoulderL.ry': 0, 'shoulderL.rz': 1.5, 'elbowL.rx': -0.8, 'handL.rx': 0 }; // 왼팔을 옆으로 들어 귀 바깥에서 우산대를 쥔다 (가슴 앞에서 쥐면 대가 얼굴을 뚫고 지나간다)
const umbHand = V(), umbHead = V(), umbAxis = V(), UP = V(0, 1, 0);
// 손에 쥔 자리에서 위로 세운다: 대는 머리 옆(귀 바깥)을 지나고, 덮개는 머리 위를 덮게 안쪽으로 살짝 기울인다 (몸이 어떻게 움직여도 덮개는 위를 본다)
function placeUmbrella(rig, on) {
  const u = rig.umbrella;
  u.visible = on;
  if (!on) return;
  rig.leftSocket.updateWorldMatrix(true, false);
  rig.head.updateWorldMatrix(false, false);
  rig.root.worldToLocal(rig.leftSocket.getWorldPosition(umbHand));
  rig.root.worldToLocal(rig.head.getWorldPosition(umbHead));
  umbAxis.copy(umbHead).add(V(0.18, 0.8, 0)).sub(umbHand).normalize(); // 머리 가운데보다 왼쪽 위를 겨눈다
  if (umbAxis.y < 0.75) umbAxis.setY(0.75).normalize(); // 너무 눕지 않게
  u.position.copy(umbHand);
  u.quaternion.setFromUnitVectors(UP, umbAxis);
}
function buildUmbrella(root, o) {
  const U = UMBRELLAS[o.umbrella];
  const N = U.ribs, T = U.T ?? 1.05, R = U.R ?? 0.44, sag = U.sag ?? 0.05;
  const base = new THREE.Color(o.umbrellaColor ?? '#7ac8ff'), acc = new THREE.Color(o.umbrellaAccent ?? '#fffaf2');
  const g = new THREE.Group();
  g.name = '우산';
  // 덮개 위 한 점: k = 몇 번째 살 사이 (소수), v = 꼭대기 0 ~ 가장자리 1. 덮개 꼭대기가 원점 위 UMB_SHAFT
  const tMax = (k) => {
    const f = k - Math.floor(k); // 살 사이에서 어디쯤 (0·1 = 살)
    if (U.edge === 'petal') return T * (0.8 + 0.2 * Math.sin(PI * f) ** 0.6);
    if (U.edge === 'star') return T * (1.12 - 0.4 * Math.sin(PI * f) ** 0.8);
    return T * (1 - 0.06 * Math.sin(PI * f)); // 살 끝이 조금 더 내려온다 (가장자리가 물결)
  };
  const at = (k, v, out = V()) => {
    const a = (k / N) * PI * 2, f = k - Math.floor(k);
    const t = v * tMax(k), r = R * (1 - sag * Math.sin(PI * f) * v);
    return out.set(Math.sin(t) * Math.cos(a) * r, UMB_SHAFT - R * (1 - Math.cos(t)) * 0.95, Math.sin(t) * Math.sin(a) * r);
  };
  const panelColor = (i) => U.panels === 'rainbow' ? new THREE.Color(RAINBOW[i % RAINBOW.length]) : U.panels === 'stripe' && i % 2 ? acc : base;
  const pos = [], col = [], idx = [];
  const A = 10, B = 12;
  for (let i = 0; i < N; i++) {
    const c = panelColor(i), o0 = pos.length / 3;
    for (let b = 0; b <= B; b++) for (let a = 0; a <= A; a++) {
      const p = at(i + a / A, b / B);
      pos.push(p.x, p.y, p.z);
      col.push(c.r, c.g, c.b);
    }
    for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) {
      const q = o0 + b * (A + 1) + a;
      idx.push(q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const canopy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: U.clear ? 0.15 : 0.55, side: THREE.DoubleSide, transparent: !!U.clear, opacity: U.clear ? 0.42 : 1, depthWrite: !U.clear });
  const cm = mesh(geo, canopy, g, '우산덮개');
  if (U.clear) { cm.userData.noOutline = true; cm.castShadow = false; }
  const dark = new THREE.MeshStandardMaterial({ color: U.clear ? '#f4f6f8' : '#5a4a42', roughness: 0.5 });
  const accMat = new THREE.MeshStandardMaterial({ color: acc, roughness: 0.5 });
  // 살 끝 꼭지 · 투명 우산은 살이 비쳐 보인다
  for (let i = 0; i < N; i++) {
    mesh(new THREE.SphereGeometry(0.011, 8, 6), U.clear ? dark : accMat, g, '살끝').position.copy(at(i, 1));
    if (U.clear) {
      const pts = Array.from({ length: 9 }, (_, j) => at(i, j / 8).multiplyScalar(0.995).setY(at(i, j / 8).y - 0.003));
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0035, 5), dark, g, '우산살').userData.noOutline = true;
    }
  }
  // 물방울: 살 사이마다 큰 점 하나 + 가장자리 쪽 작은 점
  if (U.dots) {
    const dot = new THREE.MeshStandardMaterial({ color: acc, roughness: 0.55 });
    for (let i = 0; i < N; i++) for (const [k, v, r] of [[i + 0.5, 0.5, 0.034], [i, 0.82, 0.024], [i + 0.5, 0.92, 0.02]]) {
      const p = at(k, v), n = p.clone().sub(V(0, UMB_SHAFT - R * 0.95, 0)).normalize();
      const d = mesh(new THREE.CircleGeometry(r, 16), dot, g, '물방울');
      d.position.copy(p).addScaledVector(n, 0.003);
      d.lookAt(d.position.clone().add(n));
      d.userData.noOutline = true;
    }
  }
  // 프릴: 가장자리에 아래로 늘어진 주름 띠 (레이스 양산은 둥근 물결)
  if (U.frill) {
    const fp = [], fi = [], M = N * 16;
    for (let j = 0; j <= M; j++) {
      const k = (j / M) * N, p = at(k, 1), out = V(p.x, 0, p.z).normalize();
      const w = 0.012 * Math.sin(j * PI * 0.5);
      const drop = U.ribs > 8 ? 0.045 * (0.75 + 0.25 * Math.abs(Math.sin((j / M) * PI * N * 2))) : 0.04;
      fp.push(p.x, p.y, p.z, p.x + out.x * (0.02 + w), p.y - drop, p.z + out.z * (0.02 + w));
      if (j < M) fi.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 2, j * 2 + 1, j * 2 + 3);
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    fg.setIndex(fi);
    fg.computeVertexNormals();
    mesh(fg, new THREE.MeshStandardMaterial({ color: acc, roughness: 0.6, side: THREE.DoubleSide }), g, '프릴');
  }
  // 꼭대기 장식
  const topY = UMB_SHAFT;
  if (U.top === 'frog') {
    const skin = new THREE.MeshStandardMaterial({ color: base, roughness: 0.55 }), white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }), black = new THREE.MeshStandardMaterial({ color: '#2b2b33', roughness: 0.4 });
    for (const s of [-1, 1]) { // 꼭대기 앞쪽에 볼록한 두 눈
      const e = V(s * 0.1, topY - 0.015, 0.11);
      mesh(new THREE.SphereGeometry(0.06, 16, 12), skin, g, '개구리눈').position.copy(e);
      mesh(new THREE.SphereGeometry(0.042, 14, 10), white, g, '눈흰자').position.copy(e).add(V(0, 0.012, 0.03));
      mesh(new THREE.SphereGeometry(0.022, 10, 8), black, g, '눈동자').position.copy(e).add(V(0, 0.016, 0.066));
    }
  } else if (U.top === 'cat' || U.top === 'bear') {
    const ear = new THREE.MeshStandardMaterial({ color: base, roughness: 0.55 }), inner = new THREE.MeshStandardMaterial({ color: U.top === 'cat' ? '#f6a5b5' : acc, roughness: 0.55 });
    for (const s of [-1, 1]) {
      const p = V(s * 0.17, topY - 0.06, 0.02);
      if (U.top === 'cat') {
        const e = mesh(new THREE.ConeGeometry(0.06, 0.1, 4), ear, g, '귀');
        e.position.copy(p).add(V(0, 0.04, 0));
        e.rotation.set(0, PI / 4, s * -0.35);
        const ii = mesh(new THREE.ConeGeometry(0.035, 0.065, 4), inner, g, '귀안');
        ii.position.copy(e.position).add(V(0, -0.006, 0.024));
        ii.rotation.copy(e.rotation);
      } else {
        const e = mesh(new THREE.SphereGeometry(0.055, 16, 12), ear, g, '귀');
        e.position.copy(p).add(V(0, 0.03, 0));
        e.scale.set(1, 1, 0.6);
        const ii = mesh(new THREE.SphereGeometry(0.032, 12, 10), inner, g, '귀안');
        ii.position.copy(e.position).add(V(0, 0, 0.022));
        ii.scale.set(1, 1, 0.5);
      }
    }
  } else if (U.top === 'flower') {
    const pet = new THREE.MeshStandardMaterial({ color: acc, roughness: 0.5 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2, p = mesh(ellipsoid(0.03, 0.01, 0.018, 12), pet, g, '꽃잎');
      p.position.set(Math.cos(a) * 0.026, topY + 0.008, Math.sin(a) * 0.026);
      p.rotation.y = -a;
    }
    mesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshStandardMaterial({ color: '#f6d55c', roughness: 0.5 }), g, '꽃술').position.y = topY + 0.016;
  }
  // 꼭지 · 대 · 손잡이 (J 자로 굽은 손잡이)
  mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.05, 8), dark, g, '꼭지').position.y = topY + 0.02;
  const shaft = mesh(new THREE.CylinderGeometry(0.007, 0.007, UMB_SHAFT + 0.03, 8), dark, g, '우산대');
  shaft.position.y = (UMB_SHAFT - 0.03) / 2;
  const handleMat = new THREE.MeshStandardMaterial({ color: U.clear ? base : o.umbrellaHandle ?? '#9a6a44', roughness: 0.45 });
  const grip = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 10), handleMat, g, '손잡이');
  grip.position.y = -0.03;
  const hook = mesh(new THREE.TorusGeometry(0.026, 0.011, 8, 16, PI), handleMat, g, '손잡이고리');
  hook.position.set(0.026, -0.06, 0);
  hook.rotation.z = PI;
  root.add(g);
  return g;
}
function buildHairAcc(head, o, hair) {
  const A = HAIR_ACCS[o.hairAcc];
  const g = new THREE.Group();
  g.name = '머리 소품';
  head.add(g);
  const mat = new THREE.MeshStandardMaterial({ color: o.hairAccColor ?? '#f28aa0', roughness: 0.42 });
  const outer = hair?.userData.outer ?? (() => SKIN_HUG);
  // 머릿결 굴곡에 걸리지 않게 둘레 몇 점 가운데 가장 높은 겉면에 얹는다
  const top = (phi, th) => Math.max(outer(phi, th), outer(phi + 0.06, th), outer(phi - 0.06, th), outer(phi, th + 0.06), outer(phi, th - 0.06));
  const at = (phi, th) => surf(phi, th, top(phi, th));
  if (A.pin) {
    // 핀: 오른쪽(+x) 귀 위 관자놀이 쪽 머리에. 쌍은 비스듬히 위아래로 둘
    const spots = A.pair ? [[0.92, PI * 0.25], [1.12, PI * 0.33]] : A.pin === 'bow' ? [[1.0, PI * 0.23]] : [[1.0, PI * 0.29]]; // 큰 리본은 조금 더 위로
    for (const [phi, th] of spots) {
      const f = accFrame(at, phi, th, 0.001);
      g.add(f);
      if (A.pin === 'bar') {
        const m = mesh(new THREE.CapsuleGeometry(0.0055, 0.046, 4, 10).rotateZ(PI / 2).scale(1, 1, 0.55).translate(0, 0, 0.003), mat, f, '머리핀');
        m.rotation.z = 0.55; // 비스듬히 (앞쪽이 위로)
      } else if (A.pin === 'star') mesh(slab(starShape(0.025, 0.011)), mat, f, '머리핀').rotation.z = 0.2;
      else if (A.pin === 'heart') mesh(slab(heartShape(0.022)), mat, f, '머리핀').rotation.z = -0.25;
      else if (A.pin === 'flower') {
        const fl = flower(o.hairAccColor ?? '#f28aa0', f);
        fl.rotation.x = PI / 2; // 꽃잎이 머리 바깥(+z)을 보게
        fl.position.z = 0.006;
        fl.scale.setScalar(1.45);
      } else if (A.pin === 'bow') {
        f.scale.setScalar(1.75);
        f.rotateZ(-0.3);
        accBow(mat, f);
      }
    }
  }
  if (A.band) {
    // 머리띠: 정수리 조금 앞을 지나 양쪽 귀 위까지 이어지는 띠 (머리 겉면을 따라, 납작한 단면)
    const [w, h] = A.band;
    const al = 0.55; // 앞으로 기운 각도
    const tEnd = Math.acos(Math.cos(PI * 0.45) / Math.cos(al)); // 양 끝이 귀 위 높이에서 끝난다
    const N = 56;
    const pts = [], nrm = [], rs = [];
    const ang = [];
    for (let i = 0; i <= N; i++) {
      const t = -tEnd + (2 * tEnd * i) / N;
      const v = V(Math.sin(t), Math.cos(t) * Math.cos(al), Math.cos(t) * Math.sin(al));
      const th = Math.acos(v.y), phi = Math.atan2(v.x, v.z);
      ang.push([phi, th]);
      rs.push(top(phi, th));
    }
    // 높이를 이웃과 고르게 (굴곡 따라 띠가 울퉁불퉁하지 않게)
    const sm = rs.map((r, i) => Math.max(r, (rs[Math.max(0, i - 2)] + rs[Math.max(0, i - 1)] + r + rs[Math.min(N, i + 1)] + rs[Math.min(N, i + 2)]) / 5));
    ang.forEach(([phi, th], i) => {
      const n = surfNormal(phi, th, sm[i]);
      nrm.push(n);
      pts.push(surf(phi, th, sm[i]).addScaledVector(n, h + 0.0012));
    });
    const M = 14, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const T = pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      const B = V().crossVectors(T, nrm[i]).normalize();
      const u = Math.min(1, Math.min(i, N - i) / 2.5);
      const k = Math.sqrt(1 - (1 - u) ** 2); // 끝은 둥글게 닫힌다
      for (let j = 0; j < M; j++) {
        const a = (j / M) * PI * 2;
        pos.push(...pts[i].clone().addScaledVector(B, Math.cos(a) * w * Math.max(k, 0.02)).addScaledVector(nrm[i], Math.sin(a) * h * Math.max(k, 0.02)).toArray());
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + ((j + 1) % M), c = a + M, d = b + M;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    mesh(geo, mat, g, '머리띠').userData.outlineWidth = 0.003;
    // 띠 위 한 점의 틀 (y = 띠 바깥, x = 띠 방향, z = 앞쪽)
    const onBand = (f) => {
      const i = Math.round(f * N);
      const x = pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      const y = nrm[i].clone();
      const z = V().crossVectors(x, y);
      if (z.z < 0) { x.negate(); z.negate(); }
      const q = new THREE.Group();
      q.position.copy(pts[i]).addScaledVector(y, h * 0.6);
      q.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      g.add(q);
      return q;
    };
    if (A.ears) {
      const pink = new THREE.MeshStandardMaterial({ color: ACC_PINK, roughness: 0.6 });
      for (const s of [-1, 1]) {
        const q = onBand(0.5 + s * (A.ears === 'cat' ? 0.15 : 0.1));
        const tilt = (q.position.x > 0 ? -1 : 1) * (A.ears === 'cat' ? 0.25 : 0.12); // 바깥으로 살짝 벌어진다
        q.rotateZ(tilt);
        if (A.ears === 'cat') {
          mesh(new THREE.ConeGeometry(0.04, 0.066, 16).scale(1, 1, 0.42).translate(0, 0.028, 0), mat, q, '귀');
          mesh(new THREE.ConeGeometry(0.024, 0.042, 16).scale(1, 1, 0.3).translate(0, 0.022, 0.008), pink, q, '귀안');
        } else {
          mesh(ellipsoid(0.016, 0.052, 0.008, 18).translate(0, 0.046, 0), mat, q, '귀');
          mesh(ellipsoid(0.008, 0.038, 0.004, 14).translate(0, 0.046, 0.006), pink, q, '귀안');
        }
      }
    }
    if (A.bow) {
      const q = onBand(0.72);
      const b = new THREE.Group();
      b.rotation.x = -PI / 2; // 리본 앞면이 띠 바깥(y)을 보게
      b.scale.setScalar(1.5);
      q.add(b);
      accBow(mat, b);
    }
  }
  g.traverse((m) => { if (m.isMesh && m.userData.outlineWidth === undefined) m.userData.outlineWidth = 0.0025; });
}

// 등에 메는 백팩: 둥근 몸통 + 덮개 + 앞주머니 + 어깨끈
function buildBackpack(torso, color) {
  const g = new THREE.Group();
  g.name = '가방';
  torso.add(g);
  const main = clothMat(clothTexture('bag', color, { stitches: [0.12, 0.9], ao: [[0, 0.9], [0.2, 1], [0.85, 1], [1, 0.8]] }),
    clothBump('bag', [0.12, 0.9]));
  const dark = clothMat(clothTexture('bagDark', shade(color, 0.82), { stitches: [0.2, 0.8] }), clothBump('bagDark', [0.2, 0.8]));
  const zBack = -0.076; // 몸에 맞는 등판에 붙도록
  const body = mesh(new RoundedBoxGeometry(0.17, 0.16, 0.075, 4, 0.03), main, g, '가방몸통');
  body.position.set(0, 0.115, zBack - 0.042);
  const lid = mesh(new RoundedBoxGeometry(0.176, 0.06, 0.084, 4, 0.025), dark, g, '가방덮개');
  lid.position.set(0, 0.178, zBack - 0.044);
  const pocket = mesh(new RoundedBoxGeometry(0.11, 0.065, 0.03, 3, 0.012), dark, g, '가방주머니');
  pocket.position.set(0, 0.085, zBack - 0.085);
  // 어깨끈: 등에서 어깨 위를 넘어 가슴 앞으로 내려오는 반원
  for (const s of [-1, 1]) {
    const strap = mesh(new THREE.TorusGeometry(0.1, 0.0075, 8, 32, PI).rotateY(PI / 2).scale(1.5, 1, 0.98), dark, g, '어깨끈');
    strap.position.set(s * 0.058, 0.122, -0.002);
  }
}

// 꼬리 (look.tail, 레이드 보상 · shared/clothes.js TAILS): 엉덩이 뒤에 다는 꾸미기 꼬리
// trex: 손영민의 티라노 꼬리 — 레이드 보스(client/src/monsters/raidboss.js)와 같은 모양을 아이 몸에 맞게 줄였다
//   통통한 뿌리에서 가늘어지며 살짝 처졌다가 끝이 위로 들린다 · 옆으로 조금 납작 · 무늬 없이 한 색 (2026-12-18 점무늬 뺌)
//   뿌리는 엉덩이 속에 묻혀 이음매가 안 보인다 · 움직임(tailWave): 뿌리에서 끝으로 물결이 전해지며 휜다 (끝일수록 늦고 크게) · 걸으면 발걸음에 맞춰 통통
const TAILS = {
  trex: { color: '#6cbd3a', len: 0.3, root: 0.046, tip: 0.011 },
  trexGold: { color: '#f5c93e', len: 0.3, root: 0.046, tip: 0.011 }, // 노란 꼬리: 레이드 기여도 5위까지
  trexBlack: { color: '#33313b', len: 0.3, root: 0.046, tip: 0.011 }, // 검정 꼬리: 레이드 기여도 1등
};
function buildTail(hips, kind) {
  const T = TAILS[kind];
  const g = new THREE.Group();
  g.name = '꼬리';
  g.position.set(0, -0.025, -0.058); // 엉덩이 뒤 가운데 · 뿌리를 몸속 깊이 묻는다
  g.rotation.x = -0.32; // 아래로 비스듬히 뻗었다가 끝이 들린다
  hips.add(g);
  // R: 뿌리는 엉덩이 쪽으로 조금 퍼져 몸에 스며든다 · 끝은 √ 꼴로 굵기가 0까지 줄어 혹 없이 둥글게 닫힌다 · Y: 살짝 처졌다가 끝이 들린다
  const L = T.len, R = (u) => (T.root - T.tip) * (1 - u) ** 1.15 + T.tip * Math.sqrt(Math.max(0, 1 - u)) + T.root * 0.15 * (1 - THREE.MathUtils.smoothstep(u, 0, 0.18)), Y = (u) => -0.04 * u + 0.13 * u ** 3;
  const prof = [new THREE.Vector2(0.001, 0.03)];
  for (let i = 0; i <= 48; i++) { const u = 1 - (1 - i / 48) ** 1.5; prof.push(new THREE.Vector2(Math.max(0.0004, R(u)), -u * L)); } // 끝 쪽을 촘촘히 (둥근 끝이 각지지 않게)
  const geo = new THREE.LatheGeometry(prof.reverse(), 24).rotateX(PI / 2).scale(0.85, 1.05, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Y(Math.min(1, Math.max(0, -p.getZ(i) / L))));
  geo.computeVertexNormals();
  const body = mesh(geo, new THREE.MeshStandardMaterial({ color: T.color, roughness: 0.75 }), g, '꼬리몸');
  body.userData.outlineGeometry = geo; // 외곽선 껍질도 같은 꼴을 써서 꼬리와 함께 휜다
  fadeLine(body, (_x, _y, z) => 1 - THREE.MathUtils.smoothstep(-z / L, 0.12, 0.3)); // 뿌리 쪽은 외곽선을 거둔다 (몸과 만나는 곳에 테두리가 그어지지 않게)
  const base = Float32Array.from(p.array);
  // 물결: 옆으로 휘는 양 sx(u) · 위아래 sy(u). 뿌리(u=0)는 그대로, 끝으로 갈수록 크게 · 위상이 끝으로 갈수록 늦다 (채찍처럼 따라온다)
  // 휘어도 길이가 늘어 보이지 않게 휜 만큼 뒤로 조금 당긴다 (pull)
  const off = (u, ph, side, bob, out) => {
    const w = u ** 1.6;
    const sx = Math.sin(ph - u * 2.4) * side * w, sy = Math.sin(ph * 2 - u * 2) * bob * w;
    return out.set(sx, sy, (sx * sx + sy * sy) * 0.8 / L);
  };
  const o3 = new THREE.Vector3();
  g.userData.wave = (ph, side, bob) => {
    for (let i = 0; i < p.count; i++) {
      const z = base[i * 3 + 2], u = Math.min(1, Math.max(0, -z / L));
      off(u, ph, side, bob, o3);
      p.setXYZ(i, base[i * 3] + o3.x, base[i * 3 + 1] + o3.y, z + o3.z);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  return g;
}

// 팔이 파고들면 안 되는 몸 부피 (collision.js): 겉옷보다 조금 안쪽으로 잡아,
// 소매·팔꿈치가 옷에 살짝 스치는 기본 자세는 그대로 두고 눈에 띄게 박히는 것만 밀어낸다
const COLLIDER_INSET = 0.012;
const HEAD_COLLIDER = [0.19, 0.19, 0.19];
const slimProf = (pts) => pts.map(([r, y]) => [r * BODY_K, y]);
const inset = (pts, d = COLLIDER_INSET) => pts.map(([r, y]) => [Math.max(0.02, r - (typeof d === 'function' ? d(y) : d)), y]);
// 셔츠 아랫단·바지는 부드러운 천이라 더 깊이 허용: 내려 둔 손이 엉덩이 옆에 살짝 스쳐도 팔을 벌려 밀어내지 않게
const HEM_INSET = (y) => THREE.MathUtils.lerp(0.025, COLLIDER_INSET, THREE.MathUtils.smoothstep(y, 0.02 * TY, 0.1 * TY));
export function bodyColliders(o, hips, torso) {
  const list = [
    // 상의: 어깨 관절 바로 아래부터 밑단까지 (어깨 위는 팔이 붙는 곳이라 뺌)
    { joint: torso, zs: 0.78, prof: slimProf(inset(ty(SHIRT_FIT.slice(8, 14)), HEM_INSET)) },
    // 바지·치마 (골반 공간)
    o.bottom === 'skirt' || OUTFITS[o.outfit]?.dress || OUTFITS[o.outfit]?.coat // 원피스·우비 자락도 치마처럼
      ? { joint: hips, zs: 0.82, prof: slimProf(inset([[0.1, 0.015], [0.106, -0.012], [0.124, -0.055], [0.148, -0.108], [0.152, -0.118]], 0.03)) }
      : { joint: hips, zs: 0.8, prof: slimProf(inset([[0.105, 0.015], [0.108, -0.02], [0.108, -0.045], [0.1, -0.066]], 0.03)) },
  ];
  // 허리에 묶은 체크 셔츠는 부드러운 천이라 뺀다 (넣으면 차렷 자세의 손까지 밀려 팔이 벌어짐)
  return list;
}

// 관절 계층 (rig): root → pelvis → spine → head / shoulder → elbow → hand,  pelvis → hip → knee → foot
// R은 캐릭터의 오른쪽(-x), L은 왼쪽(+x)
const SIDE = { '-1': 'R', 1: 'L' };

// 조각내어 만든다: yield 마다 한 조각 (createVillager buildSteps). 한꺼번에 만들면 학생 기기에서 0.3~0.5초 멈춘다 (2026-12-10 서버 기록 [느린 단계] 만들기)
function* buildBody(root, o, live, detail) {
  const P = {}; // 움직일 관절들

  // 골반 (전체 기준점)
  const hips = new THREE.Group();
  hips.name = 'pelvis';
  hips.position.y = HIP_Y;
  root.add(hips);
  P.pelvis = hips;

  const outfit = OUTFITS[o.outfit] ? o.outfit : 'tee';
  const style = OUTFITS[outfit];
  // 원피스는 하의와 상관없이 같은 천 치마
  const bottom = style.bare && !style.paint ? 'bare' : style.dress ? 'skirt' : o.bottomSet ? o.bottom : style.pants ? 'pants' : o.bottom; // bottomSet: 옷가게에서 산 하의 (긴바지 옷이어도 그 하의)
  // 하의 모양 (옷가게 새 하의 · shared/clothes.js): 긴바지 jeans·ripped·slacks·jogger·skinny · 치마 tennis·long·check · 원피스 dress
  const PANTS_STYLES = ['jeans', 'ripped', 'slacks', 'jogger', 'skinny'], SKIRT_STYLES = ['tennis', 'long', 'check'];
  const bStyle = style.dress ? 'dress' : !o.bottomSet ? null
    : (bottom === 'pants' ? PANTS_STYLES : bottom === 'skirt' ? SKIRT_STYLES : []).includes(o.bottomStyle) ? o.bottomStyle : null;
  hemTaper = 0; // 상의가 몸에 맞아 앞뒤로 뜨지 않으므로 더는 줄이지 않는다
  overfit = outfit === 'street' ? 0.009 : 0; // 오버핏 반팔: 어깨·몸판을 9mm 넉넉하게
  const bottomCol = style.bare && !style.paint ? '#f4f1ea' : o.bottomColor;
  // 무늬 옷감 (o.pattern): 줄무늬·물방울·꽃무늬·옆줄. sy: 조각 모양에 맞춰 무늬를 세로로 늘리는 비율
  const pattern = ['stripe', 'dot', 'floral', 'line'].includes(o.pattern) && !style.bare ? o.pattern : null;
  const topTex = (key, sy, opts) => (pattern || style.coat
    ? patternTexture(pattern ?? 'plain', o.top, { accent: o.accent ?? '#ffffff', sy, gloss: !!style.coat })
    : clothTexture(key, o.top, opts));
  // 우비: 반짝이는 비닐 (툰 명암을 부드럽게 섞지 않고 또렷한 칸으로)
  const coatMat = (map) => { const m = clothMat(map, null, { roughness: 0.25 }); m.sheen = 0; m.clearcoat = 1; m.userData.soft = false; return m; };
  // 바지·치마
  if (bottom === 'skirt' && style.coat && bStyle !== 'long' && bStyle !== 'check') {
    // 우비 자락이 짧은 치마를 다 덮는다
  } else if (bottom === 'skirt' && bStyle) {
    // 새 치마: 원피스(조금 길게) · 테니스 치마(짧고 넓게 퍼지는 주름) · 롱치마(종아리 가운데까지, 걸을 때 다리가 뚫지 않게 밑단을 넓게)
    const prof = {
      dress: [[0.1, 0.015], [0.105, -0.012], [0.112, -0.03], [0.126, -0.06], [0.142, -0.095], [0.154, -0.125], [0.158, -0.135], [0.151, -0.132], [0.128, -0.08]],
      tennis: [[0.1, 0.015], [0.105, -0.012], [0.113, -0.03], [0.132, -0.06], [0.152, -0.09], [0.162, -0.105], [0.155, -0.103], [0.132, -0.065]],
      long: [[0.1, 0.015], [0.105, -0.012], [0.112, -0.03], [0.124, -0.06], [0.14, -0.1], [0.158, -0.15], [0.172, -0.195], [0.175, -0.205], [0.168, -0.202], [0.145, -0.15]],
    }[bStyle === 'check' ? 'long' : bStyle];
    const map = bStyle === 'dress' ? topTex('dressSkirt', 3, { ao: [[0, 0.8], [0.15, 1], [0.85, 1], [1, 0.85]] })
      : bStyle === 'tennis' ? patternTexture('pleat', bottomCol)
        : bStyle === 'check' ? plaidTexture(bottomCol, shade(bottomCol, 0.55), '#fffaf2')
          : clothTexture('skirtLong', bottomCol, { stitches: [0.9], ao: [[0, 0.8], [0.12, 1], [0.9, 1], [1, 0.85]] });
    const g = lathe(prof, 72, 0.8);
    if (bStyle === 'tennis') {
      // 주름: 둘레를 따라 톱니처럼 들쭉날쭉 (아래로 갈수록 깊게)
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = smooth(-0.02, -0.09, y);
        if (!k) continue;
        const f = ((Math.atan2(x, z / 0.8) / (PI * 2)) * 24 % 1 + 1) % 1;
        const s = 1 + 0.05 * k * (Math.abs(f * 2 - 1) - 0.5);
        p.setXYZ(i, x * s, y, z * s);
      }
      g.computeVertexNormals();
    }
    if (style.coat) {
      // 우비 자락 속: 롱치마 윗부분을 자락보다 안쪽으로 줄인다 (허리에서 치마가 우비를 뚫고 비치지 않게)
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = 1 - 0.1 * smooth(-0.155, -0.12, p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      g.computeVertexNormals();
    }
    mesh(g, clothMat(map, clothBump('skirt', [])), hips, '치마');
    if (bStyle === 'dress' && pattern === 'dot') {
      // 화려한 원피스: 밑단에 물결치는 프릴 (배색)
      const fg = lathe([[0.152, -0.118], [0.166, -0.142], [0.17, -0.152], [0.163, -0.15], [0.148, -0.128]], 96, 0.8);
      const p = fg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 1 + 0.04 * Math.sin(Math.atan2(x, z / 0.8) * 18) * smooth(-0.12, -0.15, y);
        p.setXYZ(i, x * w, y, z * w);
      }
      fg.computeVertexNormals();
      mesh(fg, clothMat(clothTexture('frill', o.accent ?? '#ffffff'), clothBump('frill', [])), hips, '치마');
    }
  } else if (bottom === 'skirt') {
    const skirtMat = clothMat(clothTexture('skirt', bottomCol, { stitches: [0.82], ao: [[0, 0.75], [0.15, 1], [0.85, 1], [1, 0.8]] }),
      clothBump('skirt', [0.82]));
    // 골반에 맞게 시작해 완만하게 퍼지는 A라인 치마 + 밑단 안쪽으로 접힌 두께
    // 허리는 상의 밑단(반지름 0.129)보다 확실히 좁게 넣어, 밑단이 치마 위를 덮고 경계가 또렷하게 (겹쳐서 번지지 않게)
    mesh(lathe([[0.1, 0.015], [0.105, -0.012], [0.111, -0.03], [0.124, -0.055], [0.138, -0.085], [0.148, -0.108], [0.152, -0.118], [0.145, -0.115], [0.124, -0.07]], 48, 0.8),
      skirtMat, hips, '치마');
  } else {
    const shortsMat = clothMat(clothTexture('shorts', bottomCol, { ao: [[0, 0.8], [0.2, 1], [1, 0.9]] }),
      clothBump('shorts', []));
    // 허리는 상의 밑단 안쪽으로 넣는다 (같은 반지름이면 앞뒤로 겹쳐 번져 보임)
    // 긴바지는 엉덩이가 바짓가랑이 바깥선(0.108)과 같은 폭으로 곧게 내려가 다리로 그대로 이어진다
    // (반바지처럼 아래로 벌어지면 상의 밑에 튜브를 낀 것처럼 불룩해 보인다)
    // 반바지·긴바지 허리는 맨몸 골반과 같은 꼴: 몸통과 같은 폭으로 곧게 내려가 다리 바깥선에 닿는다
    const waist = bottom === 'bare'
      ? [[0.1035, 0.012], [0.1045, -0.01], [0.1045, -0.04], [0.098, -0.062], [0.07, -0.08], [0, -0.086]]
      : [[0.104, 0.015], [0.1075, -0.012], [0.108, -0.045], [0.1, -0.066], [0.07, -0.082], [0, -0.088]];
    // 긴바지 허리는 다리와 같은 민무늬 천 (반바지용 봉제선·명암이 섞이면 허리만 따로 논다)
    const denim = ['jeans', 'ripped', 'skinny'].includes(bStyle);
    const waistMat = bottom === 'pants' ? clothMat(denim ? patternTexture('denimTop', bottomCol) : clothTexture('pantsTop', bottomCol), clothBump('pants')) : shortsMat;
    mesh(lathe(waist, 48, style.bare ? 0.8 : 0.76), waistMat, hips, '바지허리'); // 맨몸(그림 티 포함)은 몸통이 덜 납작해 허리도 앞뒤를 덜 누른다
  }

  // 속바지: 앉거나 뛰어 앞자락이 들릴 때 치마 속이 시커먼 구멍으로 들여다보이지 않게 막는다 (치마보다 조금 짙은 같은 색)
  if (bottom === 'skirt') {
    mesh(lathe([[0.099, 0], [0.103, -0.02], [0.103, -0.045], [0.098, -0.066], [0.07, -0.082], [0, -0.088]], 48, 0.76),
      clothMat(clothTexture('underShorts', shade(style.dress ? o.top : bottomCol, 0.8)), clothBump('pants')), hips, '바지허리').userData.noOutline = true;
  }

  // 치마·우비 속 허벅지 윗부분을 옷 색 천으로 한 겹 감싼다: 앉으면 허벅지가 몸통보다 굵어 옷 옆으로 나오는데, 살이나 바지 색이면 구멍처럼 보인다
  const thighMat = bottom === 'skirt' || style.coat ? clothMat(clothTexture('thighWrap', style.dress || style.coat ? o.top : bottomCol), clothBump('pants')) : null;
  const thighLen = Math.min(0.1, (style.coat ? 0.136 : hemDrop(hips)) - 0.05); // 밑단보다 1cm 위까지 (다리 관절은 골반 4cm 아래)

  // 다리: 허벅지 + 무릎 관절 + 종아리 (걷기에서 무릎을 굽힘)
  // 스타킹 (o.tights): 맨다리를 그 색으로 (살빛이 조금 비치게 섞는다). 긴바지 속에서는 안 보인다
  const legCol = o.tights && bottom !== 'pants' && bottom !== 'bare' ? `#${new THREE.Color(o.skin).lerp(new THREE.Color(o.tights), 0.82).getHexString()}` : o.skin;
  const legMat = skinMat(flatSkin(legCol));
  const shinMat = legMat;
  // 새 긴바지: 청바지(무릎이 바랜 능직) · 찢어진 청바지 · 슬랙스(가운데 주름선) · 트레이닝 바지(옆줄 + 발목 시보리) · 스키니진
  const pantsTex = bStyle === 'jeans' || bStyle === 'skinny' ? patternTexture('denim', bottomCol)
    : bStyle === 'ripped' ? patternTexture('ripped', bottomCol, { skin: o.skin })
      : bStyle === 'slacks' ? patternTexture('crease', bottomCol)
        : bStyle === 'jogger' ? patternTexture('jogger', bottomCol, { accent: new THREE.Color(bottomCol).getHSL({}).l > 0.6 ? '#2f3f6b' : '#f7f4ec' })
          : clothTexture('pants', bottomCol, { ao: [[0, 1], [0.9, 1], [1, 0.85]] });
  const pantsMat = bottom === 'pants' ? clothMat(pantsTex, clothBump('pants')) : null;
  // 장화·롱부츠: 무릎께까지 오는 목은 다리와 같이 무릎에서 휜다 (굳은 통이면 굽힐 때 종아리가 뚫고 나온다). 긴바지 속에서는 발목까지만
  const tallRain = o.shoes && o.shoeStyle === 'rain' && !pantsMat;
  const longBoots = o.shoes && o.shoeStyle === 'longboots' && !pantsMat;
  // 맨몸은 옷에 가려 어두워지는 데가 없으므로 허벅지 위쪽 그늘을 뺀다 (얼룩처럼 보인다)
  const bareLeg = style.bare ? shinMat : legMat;
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.058, -0.04, 0);
    hips.add(leg);
    if (bottom === 'shorts') {
      // 바짓단: 접어 올린 커프스 + 안쪽으로 파인 밑단
      const cuffMat = thighMat ?? clothMat( // 우비 속: 옆으로 비어져 나와도 우비로 보이게 (허벅지천과 같은 까닭)
        clothTexture('cuff', bottomCol, { ao: [[0, 0.85], [0.5, 1], [0.62, 1.12], [0.9, 1.08], [1, 0.6]] }),
        clothBump('cuff', []));
      // 굵은 허벅지를 감싸는 짧은 통: 골반 폭에서 곧게 내려와 무릎 위에서 끝난다 (넓게 벌어지는 나팔 모양이 아님)
      mesh(lathe([[0.0505, 0.035], [0.0515, 0], [0.0525, -0.04], [0.0532, -0.056], [0.0535, -0.062], [0.05, -0.0625], [0.0485, -0.052]], 32),
        cuffMat, leg, '바짓단').userData.noOutline = !!thighMat;
      // 바짓단 윗단을 메우는 구: 다리를 크게 들거나 쪼그리면 통 모양 바짓단이 허리 밖으로 돌아 나와 속이 비어 보인다
      mesh(ellipsoid(0.051, 0.051, 0.051, 20).translate(0, 0.006, 0), cuffMat, leg, '바지엉덩이').userData.noOutline = !!thighMat;
    }
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    leg.add(knee);
    const foot = new THREE.Group();
    foot.position.y = -(LEG - THIGH);
    knee.add(foot);
    if (pantsMat) {
      // 긴바지: 허벅지에서 발목까지 한 통. 무릎에서 조각을 잇지 않고 통째로 휘어, 굽혀도 꺾인 자국이 없다
      // 밑단은 발목(-0.2)보다 0.012 아래: 발목 공·발등 윗부분을 덮는다
      // 스키니진은 무릎 아래로 확 좁게 · 트레이닝 바지는 발목에서 오므린 시보리
      const legProf = bStyle === 'skinny'
        ? [[0.05, 0.035], [0.05, 0], [0.047, -0.05], [0.043, -0.1], [0.042, -0.14], [0.041, -0.172], [0.0405, -0.2], [0.0415, -0.211], [0.038, -0.212], [0.037, -0.205]]
        : bStyle === 'jogger'
          ? [[0.05, 0.035], [0.051, 0], [0.051, -0.05], [0.05, -0.1], [0.049, -0.14], [0.047, -0.172], [0.0425, -0.186], [0.0425, -0.2], [0.043, -0.209], [0.04, -0.21], [0.039, -0.203]]
          : [[0.05, 0.035], [0.05, 0], [0.049, -0.05], [0.048, -0.1], [0.047, -0.14], [0.046, -0.172], [0.047, -0.2], [0.048, -0.211], [0.044, -0.212], [0.043, -0.205]];
      limb(legProf, 32, pantsMat, leg, knee, '바지통', 0.04);
      // 엉덩이 관절은 같은 굵기의 구로 메운다: 쪼그려 앉아 허벅지가 크게 돌면 바지통 윗단이 허리 밖으로 나와 속이 뚫려 보인다
      mesh(ellipsoid(0.05, 0.05, 0.05, 20), pantsMat, leg, '바지엉덩이');
    } else {
      // 다리는 짧고 통통하게: 허벅지는 골반 폭을 그대로 받아 굵게 시작해 발목으로 갈수록 가늘어진다 → 몸통 옆선이
      // 다리 바깥선으로 곧장 이어지고, 두 다리 안쪽은 가랑이에서 ∧ 모양으로 갈라진다.
      // 허벅지~종아리는 한 통이라 무릎을 굽히면 통째로 부드럽게 휜다 (조각을 구로 이어 붙이면 굽힐 때 마디가 보인다)
      const legPts = [[0.045, 0.01], [0.0455, -0.03], [0.044, -0.075], [0.042, -0.1], [0.0415, -0.12], [0.039, -0.16], [0.037, -0.19], [0.036, -0.2]];
      // 맨발: 다리 통을 발끝까지 그대로 이어 한 덩어리로 만든다 (따로 붙인 발은 발목에 이음매·턱이 생긴다)
      if (!o.shoes) {
        // 발등이 시작되는 정강이 아래쪽은 단면을 촘촘히 (성기면 비탈이 마디마디 꺾여 보인다)
        legPts.splice(-2, 2, ...Array.from({ length: 10 }, (_, k) => { const y = -0.164 - k * 0.004; return [y > -0.19 ? 0.039 - (0.002 * (y + 0.16)) / -0.03 : 0.037 - (0.001 * (y + 0.19)) / -0.01, y]; }));
      }
      if (!o.shoes) legPts.push(...bareFootYs().filter((y) => y < 0).map((y) => [0.036, -LEG + y]), [0, -LEG + BARE_SOLE]); // 발목 위(정강이)는 원래 다리 점이 그대로 발등 비탈이 된다
      const legMesh = limb(legPts, 24, bareLeg, leg, knee, '다리', 0.04);
      if (!o.shoes) shapeBareFoot(legMesh, foot);
      mesh(ellipsoid(0.045, 0.045, 0.045, 16), bareLeg, leg, '다리뿌리');
    }
    if (thighMat) {
      const r = (pantsMat ? 0.05 : 0.0455) + 0.004;
      limb([[0, r], [r * 0.5, r * 0.87], [r * 0.87, r * 0.5], [r, 0], [r, -0.03], [r - 0.001, -0.06], [r - 0.002, -thighLen]], 24, thighMat, leg, knee, '허벅지천', 0.04).userData.noOutline = true;
    }
    // 발목: 발을 꺾어도 종아리(바짓부리)와 신발 사이가 비지 않게
    // (맨다리 맨발은 다리와 한 덩어리라 메울 틈이 없다: 공을 넣으면 그 테두리가 발등에 줄로 비친다)
    // 긴바지에 맨발이면 살색: 바지색 공이 밑단 아래로 나와 발등이 바지색으로 칠해져 보였다
    if (o.shoes || pantsMat) mesh(ellipsoid(0.035, 0.035, 0.035, 16), pantsMat && o.shoes ? pantsMat : shinMat, foot, '발목');
    P[`hip${SIDE[s]}`] = leg;
    P[`knee${SIDE[s]}`] = knee;
    P[`foot${SIDE[s]}`] = foot;
    // 신발을 안 신으면 맨발 (신발은 옷가게·옷장에서 따로 신는다). 맨다리는 위에서 다리와 한 덩어리로 만들었다
    if (longBoots) {
      // 무릎 바로 아래에서 발목 부츠 목까지 한 통 (윗단은 살짝 넓게 접힌 테두리)
      // (다리 조각이라 slimBody 가 LEG_K 로 가늘게 줄인다: 줄인 뒤에도 발목 부츠 목(0.0435)을 덮게 굵게 잡는다)
      const bm = new THREE.MeshStandardMaterial({ map: aoGradient('shoe2', o.shoes, [[0, 1], [0.7, 1], [1, 0.9]]), roughness: 0.35 });
      const shaftY = -THIGH - 0.012;
      limb([[0.052, shaftY], [0.056, shaftY - 0.004], [0.0555, shaftY - 0.014], [0.053, shaftY - 0.02], [0.0515, -0.15], [0.0505, -0.175], [0.0515, -0.19], [0.05, -0.197]], 40, bm, leg, knee, '롱부츠목', 0.04);
      limb(bootRim(0.0565, shaftY - 0.003), 32, new THREE.MeshStandardMaterial({ color: shade(o.shoes, 0.6), roughness: 0.5 }), leg, knee, '롱부츠테', 0.04);
    }
    if (tallRain) {
      const pat = rainPattern(o), r = 0.048 / LEG_K; // 발목 쪽 짧은 목(0.047)을 덮는 굵기
      const y = thighMat ? Math.min(-0.07, 0.012 - thighLen) : -0.07; // 치마 속에서는 허벅지천이 끝나는 데서 시작
      // 치마 속으로 들어가는 윗단은 다리에 붙인다 (굵으면 다리를 들 때 치마를 뚫는다)
      const shaft = limb([...(thighMat ? [[0.0475, y], [0.0475, y - 0.018], [r, y - 0.04]] : [[r, y]]), [r, -0.197]], 40, rainMat(o), leg, knee, '장화목', 0.04);
      const uv = shaft.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 + uv.getY(i) / 2); // 무늬 크기: 목에는 그림의 위쪽 절반만
      if (!thighMat) limb(bootRim(r, y), 32, new THREE.MeshStandardMaterial({ color: pat ? o.shoes : shade(o.shoes, 1.25), roughness: 0.2 }), leg, knee, '장화테', 0.04);
    }
    const shin = new THREE.Group(); // 발목 부츠의 목: 발이 아니라 정강이를 따른다 (발에 붙이면 발목을 꺾을 때 정강이가 뚫고 나온다)
    shin.position.copy(foot.position);
    shin.userData.shoe = true;
    knee.add(shin);
    if (o.shoes) buildShoe(foot, o, bottom === 'pants' || longBoots || tallRain, shin);
    else if (pantsMat) buildBareFoot(foot, legMat);
  }

  yield;
  // 몸통 (허리 기준)
  const torso = new THREE.Group();
  hips.add(torso);
  P.spine = torso;
  const top = o.top;
  const accent = o.accent ?? style.accent ?? '#ffffff';
  const hooded = outfit === 'hoodie' || outfit === 'raincoat'; // 등에 넘긴 모자 (우비도 후드티와 같은 모자)
  const shirtStitch = []; // 기본 티는 밑단 바느질 점 없이 민무늬
  const shirtMat = style.paint ? paintWear(skinMat(flatSkin(o.skin)), WEAR_TORSO, top, shade(top, 0.82))
    : style.bare ? skinMat(flatSkin(o.skin)) /* 팔·어깨와 같은 살색: 조각마다 명암이 다르면 어깨가 얼룩져 보인다 */
    : style.coat ? coatMat(topTex('', 0.6)) // 우비 비닐
    : pattern && pattern !== 'line' ? clothMat(topTex('', 0.6), clothBump(`shirt${shirtStitch.length}`, shirtStitch)) // 줄무늬·물방울·꽃무늬 (옆줄은 소매에만)
    : clothMat(
    clothTexture(`shirt${shirtStitch.length}`, top, { stitches: shirtStitch, ao: [[0, 0.62], [0.08, 0.95], [0.16, 1], [0.86, 1], [0.95, 0.9], [1, 0.7]] }),
    clothBump(`shirt${shirtStitch.length}`, shirtStitch),
  );
  // 물방울 상의 (세로 90%): 목 굵기에서 둥글게 벌어져 아래로 퍼짐, 목둘레·밑단은 안쪽으로 접힌 두께
  // 맨몸은 목까지 한 조각으로 잇는다: 목과 몸통을 따로 만들면 만나는 자리에 외곽선이 한 줄 그어진다
  const bodyProf = style.bare
    // 목에서 어깨로 넘어가는 곳은 외곽선 두께(1.2cm)보다 크게 둥글린다: 좁게 꺾이면 외곽선 껍질이 접혀 목에 줄이 생긴다
    ? [...[...NECK.slice(0, 3), [0.0395, 0.222], [0.041, 0.213], [0.045, 0.2055], [0.051, 0.1995], [0.06, 0.1962]].map(([r, y]) => [r, y / TY]), ...BODY.slice(3)]
    // 오버핏은 밑단을 3cm 길게 (배 아래로 갈수록 늘려 엉덩이를 덮는다)
    : (hooded ? SHIRT_DENSE : SHIRT).map(([r, y]) => [fitR(r), overfit ? y - 0.03 * smooth(0.07, -0.02, y) : y]);
  const bodyUV = hooded ? SHIRT_DENSE_UV : SHIRT_UV_IDX;
  // 목은 둥글고 몸통은 앞뒤로 납작하다: 목에서 가슴까지 납작한 정도가 부드럽게 바뀐다 (sideDepth)
  const bodyZs = style.bare ? 1 : 0.78;
  const bodyGeo = lathe(ty(bodyProf), hooded ? 200 : 56, bodyZs);
  if (!style.bare) shirtUV(bodyGeo, bodyProf.length, bodyUV);
  // 옷: 앞 목둘레를 둥글게 판다 (윗면 단면 점은 top 위 길이를, 나머지는 null)
  // 몸판 단면 전체를 따라 미끄러뜨린다: 윗면 끝까지만 길로 쓰면, 정면에서 그 끝을 넘는 점들이 한 자리에 쌓여
  // 어깨 높이 가슴에 가로 주름(외곽선이 비치는 줄)이 생긴다
  const shirtAt = style.bare ? null : scoopNeck(bodyGeo, ty(bodyProf), arcLens(ty(bodyProf)), bodyZs, 0, ty(bodyProf));
  if (shirtAt) {
    // 그림 좌표(세로)도 옮긴 자리를 따라간다: 모양만 아래로 미끄러뜨리면 목 쪽 명암 무늬가 가슴까지 늘어나 띠처럼 보인다
    const uv = bodyGeo.attributes.uv, L = shirtAt.pathL, n = bodyProf.length;
    for (let v = 0; v < uv.count; v++) {
      const t0 = shirtAt[v], tm = shirtAt.moved[v];
      if (tm < 0 || t0 < L[SHIRT_RIM]) continue; // 목 속으로 접힌 자락은 그대로
      // 목 끝 근처는 원래 자리의 무늬(목둘레 테두리 명암)를 그대로 데려가 앞 목둘레에도 테두리가 고르게 둘린다
      const t = tm - (tm - t0) * smooth(L[SHIRT_RIM] + 0.035, L[SHIRT_RIM] + 0.012, t0);
      let i = 1;
      while (i < n - 1 && L[i] < t) i++;
      const k = Math.min(1, Math.max(0, (t - L[i - 1]) / (L[i] - L[i - 1] || 1)));
      uv.setY(v, 1 - (bodyUV[i - 1] + (bodyUV[i] - bodyUV[i - 1]) * k) / 17);
    }
  }
  const shirtMesh = mesh(fitTorso(bodyGeo, bodyZs), shirtMat, torso, '상의');
  // 어깨 관절 둘레의 바깥쪽(어깨 끝·옆구리)은 몸통 외곽선을 긋지 않는다: 팔을 들거나 몸을 틀면 몸통 어깨 끝 옆선이
  // 소매 위로 비쳐 어깨와 몸통 사이에 세로 줄이 그어지고, 팔이 따로 끼운 것처럼 끊겨 보인다.
  // 목에서 관절까지의 어깨 윗선은 남긴다 (차렷 자세의 어깨 윤곽. 관절 바깥쪽 윤곽은 소매 마감이 그린다).
  // (아직 몸을 줄이기 전(slimBody) 좌표라 관절의 가로 자리는 BODY_K로 나눠 둔다)
  const jx = SHOULDER.x / BODY_K;
  // 아래로는 차렷 자세에서 소매가 덮는 높이(관절 아래 약 8cm)까지
  // (관절 조금 안쪽부터 지운다: 소매 어깨 마감 밑에 숨은 몸판 어깨선이 소매 위로 비쳐 어깨에 짧은 줄이 그어진다)
  const armSeam = (x, y, z) => smooth(0.085, 0.055, Math.hypot(Math.abs(x) - jx, y - SHOULDER.y, z))
    * (style.sleeve === 'short' ? smooth(jx - SEAM_IN, jx - SEAM_OUT, Math.abs(x)) : smooth(jx - 0.012, jx + 0.004, Math.abs(x)));
  // 이음새는 팔을 내리고 있을 때만 지운다: 팔을 들면 소매가 덮던 옆구리가 드러나므로 외곽선을 되살린다 (toon.js armSeam, followShoulders 의 seamHide)
  // 오른쪽(x<0)은 음수, 왼쪽은 양수로 담아 팔마다 따로 정한다
  // 맨몸 목 윗끝은 머리 속에서 외곽선 없이.
  // 옷 목둘레는 선 없이: 안으로 접힌 목 구멍 안쪽은 아예 지우고, 목둘레 테두리는 정면을 향한 곳만 지운다
  // (noLine 음수 · toon.js — 어깨 윤곽이 되는 옆쪽 선은 남는다). 목둘레에 굵은 선이 둘리면 튜브를 끼운 것처럼 보인다
  if (style.bare) fadeLine(shirtMesh, (x, y) => smooth(HEAD_Y - 0.186, HEAD_Y - 0.174, y));
  else {
    // 목 속으로 접힌 안쪽은 선 없이, 목둘레 끝에서 어깨 쪽으로는 선이 서서히 굵어진다
    // (보는 방향 따라 지우면 점마다 켜졌다 꺼져 어깨 외곽선이 톱니처럼 들쭉날쭉해진다)
    const rimT = arcLens(ty(shirtTop()))[SHIRT_RIM];
    // 앞쪽 목둘레 끝은 선을 아예 지운다 (시보리 띠가 없으니 목 밑에 가는 줄로 드러난다)
    // 앞뒤(옆 윤곽이 아닌 곳)는 목에서 어깨로 넘어가며 살짝 오목해져 외곽선 껍질이 가로 줄로 비치므로 조금 더 아래까지 지운다
    const sp0 = shirtMesh.geometry.attributes.position;
    const fb = (v) => { const x = sp0.getX(v), z = sp0.getZ(v); return smooth(0.25, 0.65, (z * z) / (x * x + z * z || 1)); };
    shirtMesh.geometry.setAttribute('noLine', new THREE.Float32BufferAttribute(Array.from(shirtAt, (t, v) => (t < rimT - 0.003 ? 1
      : Math.max(0.7 * smooth(rimT + 0.022, rimT, t), fb(v) * smooth(rimT + 0.075, rimT + 0.045, t),
        // 앞쪽 목둘레 바로 아래(앞과 옆 사이 비스듬한 곳)는 앞뒤 가중치가 낮아 선이 남아 가슴 위에 짧은 줄로 비친다 → 앞을 향한 곳은 조금 더 아래까지 지운다
        smooth(0.005, 0.025, sp0.getZ(v)) * smooth(rimT + 0.095, rimT + 0.065, t)))), 1));
    // 옷 속 맨몸: 앞이 파인 목둘레와 목 사이 틈으로 옷 안쪽(뒤판 외곽선 껍질)이 검게 비치지 않게 가슴 살로 메운다
    const skinIn = [[0.0395, 0.222], [0.041, 0.213], [0.045, 0.2055], [0.051, 0.1995], [0.06, 0.1962], [0.0703, 0.193], [0.08, 0.186], [0.086, 0.172], [0.088, 0.14]]
      .map(([r, y]) => [r - 0.003, y]);
    mesh(fitTorso(lathe(skinIn, 56, 1), 1), skinMat(flatSkin(o.skin)), torso, '속살').userData.noOutline = true;
  }
  const sp = shirtMesh.geometry.attributes.position;
  const seam = new Float32Array(sp.count);
  for (let i = 0; i < sp.count; i++) seam[i] = Math.sign(sp.getX(i)) * armSeam(sp.getX(i), sp.getY(i), sp.getZ(i));
  shirtMesh.geometry.setAttribute('armSeam', new THREE.Float32BufferAttribute(seam, 1));
  P.seamHide = shirtMesh.userData.seamHide = new THREE.Vector2(1, 1);
  if (shirtAt) { shirtMesh.userData.neckAt = shirtAt; shirtMesh.userData.profN = bodyProf.length; shirtMesh.userData.rimT = arcLens(ty(shirtTop()))[SHIRT_RIM]; }
  P.colliders = bodyColliders(o, hips, torso);
  if (o.print === 'snowman' && !style.bare && !style.paint) chestPrint(shirtMesh, torso);
  const ribMat = (key, color) => clothMat(clothTexture(key, color, { ao: [[0, 0.9], [0.5, 1], [1, 0.9]] }), clothBump(key), { bumpScale: 1.6 });
  const trim = ribMat('trim', shade(top, 0.9));

  yield;
  // 넥라인: 목을 감싸는 두툼한 시보리 고리 → 피부색 목과 옷의 경계가 또렷하다
  if (style.bare) {
    // 맨몸에는 넥라인 없음
  } else if (outfit === 'track') {
    // 트랙 재킷은 세운 깃
    mesh(lathe(ty([[0.05, 0.2], [0.057, 0.224], [0.0575, 0.244], [0.054, 0.248], [0.0505, 0.243], [0.05, 0.222]]), 56, 0.88), trim, torso, '세운깃');
  } else if (outfit === 'layered' || outfit === 'sweat') { // 맨투맨도 목에 시보리 띠
    // 시보리는 두툼한 고리 대신 옷 목둘레 위에 얇게 덧댄 띠 (레이어드만 배색 띠를 둔다. 나머지는 옷과 같은 색이라
    // 띠를 따로 얹으면 그 조각만 빛을 다르게 받아 목둘레가 얼룩진다) (외곽선 없이 무늬만): 고리는 튜브를 끼운 것처럼 보인다
    const w = outfit === 'hoodie' ? 0.03 : 0.026; // 목둘레에서 어깨·가슴 쪽으로 나오는 폭
    // 옷 윗면을 따라 살짝 띄운 띠: 목 밑동 끝에서 어깨 쪽으로 w 만큼 (앞은 옷과 같이 둥글게 파인다)
    const tp = ty(shirtTop()), L = arcLens(tp), rim = L[SHIRT_RIM];
    const bandT = Array.from({ length: 7 }, (_, k) => rim - 0.004 + ((w * 0.35 + 0.004) * k) / 6); // 위(목)→아래, 목 밑동에 좁게
    const band = bandT.map((t) => arcAt(tp, L, t));
    const bandGeo = lathe(band, 56, 0.78);
    // 띠 바깥 가장자리는 옷면에 딱 붙여 턱 없이 이어지게 (목 쪽만 살짝 도톰)
    scoopNeck(bandGeo, band, bandT, 0.78, bandT.map((_, k) => 0.0003 + 0.0009 * smooth(6, 2, k)));
    // 시보리는 옷과 똑같은 색 (골지 무늬·명암을 넣으면 띠만 진하게 떠 보인다)
    const plainNeck = clothMat(null, null);
    plainNeck.color.set(top);
    const neckMat = outfit === 'layered' ? ribMat('trimIn', accent) : outfit === 'sweat' ? trim : plainNeck;
    mesh(fitTorso(bandGeo), neckMat, torso, '넥시보리').userData.noOutline = true;

  }

  if (outfit === 'tee' || outfit === 'dress') { // 단정한 원피스도 같은 카라
    // 카라 (둥근 피터팬 칼라): 앞쪽 좌우 두 장, 어깨 곡선을 따라 내려옴
    if (o.collar) {
      const cm = clothMat(clothTexture('peter', o.collar, { stitches: [0.75], ao: [[0, 0.85], [0.3, 1], [1, 0.95]] }), clothBump('peter', [0.75]));
      cm.side = THREE.DoubleSide;
      const prof = ty([[0.053, 0.228], [0.063, 0.2275], [0.073, 0.2245], [0.081, 0.218], [0.087, 0.208], [0.09, 0.196]])
        .map(([r, y]) => new THREE.Vector2(r, y)).reverse();
      for (const [start, len] of [[0.05, PI * 0.5], [PI * 1.45, PI * 0.5]]) {
        const g = fitTorso(new THREE.LatheGeometry(prof, 24, start, len).scale(1, 1, 0.8), 0.8);
        const flap = mesh(g, cm, torso, '카라');
        flap.position.y = 0.002;
      }
    }
    // (가슴 주머니는 뺐다: 기본 티는 민무늬)
    // 허리에 묶은 체크무늬 셔츠: 매듭은 절반 크기, 소매는 아래로 자연스럽게 늘어뜨림
    if (o.plaid && outfit === 'tee') {
      const pm = clothMat(plaidTexture(...o.plaid), clothBump('plaid'), { bumpScale: 1.5 });
      mesh(lathe([[0.116, 0.03], [0.1195, 0.01], [0.1215, -0.015], [0.117, -0.025]], 56, 0.8), pm, torso, '묶은셔츠');
      const zf = 0.1215 * 0.8;
      const knot = mesh(ellipsoid(0.019, 0.014, 0.013), pm, torso, '매듭');
      knot.position.set(0, 0.004, zf + 0.008);
      for (const s of [-1, 1]) {
        const sl = mesh(lathe([[0.016, 0], [0.019, -0.04], [0.022, -0.09], [0.023, -0.11], [0, -0.115]], 20), pm, torso, '셔츠소매');
        sl.position.set(s * 0.01, 0.0, zf + 0.004);
        sl.rotation.set(0.14, 0, s * 0.16);
      }
      const back = mesh(new THREE.LatheGeometry(
        [[0.117, 0], [0.126, -0.05], [0.132, -0.095], [0.128, -0.105]].map(([r, y]) => new THREE.Vector2(r, y)), 24, PI * 0.6, PI * 0.8,
      ).scale(1, 1, 0.82), pm, torso, '셔츠자락');
      back.material = pm.clone();
      back.material.side = THREE.DoubleSide;
    }
  }
  // 밑단 시보리 (후드·재킷·맨투맨)
  if (outfit === 'hoodie' || outfit === 'track' || outfit === 'sweat') {
    mesh(fitTorso(lathe(ty([[0.1105, -0.01], [0.113, -0.014], [0.1138, -0.031], [0.1095, -0.034], [0.103, -0.02]]), 56, 0.78)), trim, torso, '밑단시보리');
  }
  if (hooded) {
    // 목 뒤로 넘긴 후드: 얼굴 구멍 테두리가 목 뒤에 도톰하게 말려 서 있고, 그 뒤로 모자 몸통이 둥글게 부풀어 등 위에 얹힌다.
    // 단면 [반지름, 높이]: 목둘레 → 테두리 안쪽 → 말린 테두리 꼭대기 → 테두리와 몸통 사이 살짝 들어간 곳 → 부푼 몸통 → 몸통 밑 → 등 쪽 안면
    // 등판 겉면의 z (x, y 자리에서 등 쪽 표면). 목 위로는 목둘레 높이의 반지름을 쓴다.
    // (fitTorso 를 거친 상의 겉면과 같은 자리. 후드에는 fitTorso 를 쓰지 않는다: 가슴 높이는 반지름과 상관없이
    //  몸판 두께로 눌려 모자가 등에 납작해지고, 목 높이는 눌리지 않아 위 모서리만 뒤로 튀어나온다)
    // 모자가 얹히는 몸 겉면을 하나의 매끈한 덩어리로 만든다: 상의 겉면 ∪ 쉬는 자세의 소매 윗부분(어깨 캡슐)을 부드럽게 합친다.
    // 모자는 이 덩어리에서 두께만큼 떠 있는 껍질(같은 거리의 면)이라 골·꺾임·건너뜀 없이 어깨 위를 타고 넘는다.
    // (실제 옷 메시를 그대로 따라가면 삼각형 면 잔물결에 선이 톱니처럼 갈라지고, 몸 중심에서 수평으로 재면 어깨 윗면을 못 따라간다)
    const hoodKey = floatKey(shirtMesh.geometry.attributes.position.array);
    // 상의 겉면 반지름 격자 (각도 × 높이). 빈 칸(목 위 등)은 아래 칸 값으로 채우고, 바깥으로만 펴 잔물결·좁은 골을 지운다
    // 뒤에서 읽기만 하므로 같은 상의면 캐시해 둔 것을 함께 쓴다 (HOOD_SHELL)
    const GT = 96, GY0 = 0.09, GDY = 0.003, GN = 61;
    let SG = HOOD_SHELL.get(`sg:${hoodKey}`);
    if (!SG) {
    const shirtR = radialSurface(shirtMesh.geometry);
    SG = new Float32Array((GT + 1) * GN);
    for (let t = 0; t <= GT; t++) {
      const th = -PI + (t / GT) * 2 * PI;
      let last = null;
      for (let q = 0; q < GN; q++) { const r = shirtR(th, GY0 + q * GDY); if (r != null) last = r; SG[t * GN + q] = last ?? -1; }
      for (let q = GN - 1, nx = 0.05; q >= 0; q--) { if (SG[t * GN + q] < 0) SG[t * GN + q] = nx; else nx = SG[t * GN + q]; }
    }
    {
      const S0 = SG.slice();
      for (let pass = 0; pass < 30; pass++) {
        const T = SG.slice();
        for (let t = 0; t <= GT; t++) for (let q = 0; q < GN; q++) {
          const l = (t + GT - 1) % GT, r = (t + 1) % GT, k = t * GN + q;
          const avg = (T[l * GN + q] + T[r * GN + q] + T[t * GN + Math.max(q - 1, 0)] + T[t * GN + Math.min(q + 1, GN - 1)]) / 4;
          SG[k] = Math.max(S0[k], (T[k] + avg) / 2);
        }
      }
    }
    HOOD_SHELL.set(`sg:${hoodKey}`, SG);
    } // !SG
    yield;
    const GG = new Float32Array(SG.length); // 높이 방향 기울기
    for (let t = 0; t <= GT; t++) for (let q = 0; q < GN; q++) GG[t * GN + q] = (SG[t * GN + Math.min(q + 1, GN - 1)] - SG[t * GN + Math.max(q - 1, 0)]) / (GDY * (q > 0 && q < GN - 1 ? 2 : 1));
    const grid = (A, th, y) => {
      const fx = ((((th + PI) / (2 * PI)) % 1) + 1) % 1 * GT, fy = Math.min(Math.max((y - GY0) / GDY, 0), GN - 1.001);
      const t = Math.min(Math.floor(fx), GT - 1), q = Math.floor(fy), a = fx - t, b = fy - q;
      return (A[t * GN + q] * (1 - a) + A[(t + 1) * GN + q] * a) * (1 - b) + (A[t * GN + q + 1] * (1 - a) + A[(t + 1) * GN + q + 1] * a) * b;
    };
    const surfR = (th, y) => grid(SG, th, y);
    // 쉬는 자세(옆 ARM_REST, 뒤로 0.1 · actions.js 대기 자세)의 소매 윗부분: 어깨 관절을 중심으로 한 캡슐(둥근 어깨 마감 + 위팔)
    const ARM_RC = CAP_R + 0.0005, ARM_LEN = 0.09;
    const arms = [-1, 1].map((s) => ({
      c: V(s * SHOULDER.x, SHOULDER.y, 0),
      d: V(0, -1, 0).applyAxisAngle(V(0, 0, 1), s * ARM_REST).applyAxisAngle(V(1, 0, 0), -0.1),
    }));
    const capsule = ({ c, d }, x, y, z) => {
      const px = x - c.x, py = y - c.y, pz = z - c.z, t = Math.min(Math.max(px * d.x + py * d.y + pz * d.z, 0), ARM_LEN);
      return Math.hypot(px - d.x * t, py - d.y * t, pz - d.z * t) - ARM_RC;
    };
    const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - (h * h * k) / 4; };
    // 몸 덩어리 겉면까지의 거리(밖 +). 상의는 반지름 차를 기울기로 나눠 면에 수직인 거리로 맞춘다
    const bodyD = (x, y, z) => {
      const th = Math.atan2(x, -z), S = grid(SG, th, y), g = grid(GG, th, y);
      const ds = (Math.hypot(x, z) - S) / Math.sqrt(1 + g * g);
      return smin(smin(ds, capsule(arms[0], x, y, z), 0.018), capsule(arms[1], x, y, z), 0.018);
    };
    // 점을 몸 덩어리에서 off 만큼 떨어진 면 위로 옮긴다 (거리의 기울기 방향으로)
    const onShell = (p, off, iters = 4) => {
      const e = 0.0004;
      for (let it = 0; it < iters; it++) {
        const d0 = bodyD(p[0], p[1], p[2]), d = d0 - off;
        const gx = (bodyD(p[0] + e, p[1], p[2]) - d0) / e, gy = (bodyD(p[0], p[1] + e, p[2]) - d0) / e, gz = (bodyD(p[0], p[1], p[2] + e) - d0) / e;
        const gg = gx * gx + gy * gy + gz * gz || 1;
        p[0] -= (gx * d) / gg; p[1] -= (gy * d) / gg; p[2] -= (gz * d) / gg;
      }
      return p;
    };
    const shellN = (x, y, z) => {
      const e = 0.0004;
      return V(bodyD(x + e, y, z) - bodyD(x - e, y, z), bodyD(x, y + e, z) - bodyD(x, y - e, z), bodyD(x, y, z + e) - bodyD(x, y, z - e)).normalize();
    };
    // 얼굴 구멍 테두리: 앞은 목둘레 높이, 뒤로 갈수록 목에서 떨어져 높이 솟아 목덜미를 가린다 (실제 후드를 뒤로 넘긴 모양)
    const RIM_R = (back) => 0.056 + 0.01 * Math.max(0, back), RIM_Y = (back) => 0.198 + 0.045 * Math.max(0, back) ** 2;
    // 모자 주머니: 테두리에서 시작해 등으로 내려오는 한 장의 곡면. 몸통을 도는 각도 th(등 가운데 0)로 짠다.
    // 윗변은 목 옆보다 조금 앞까지 테두리 심 위에 놓이고, 옆 가장자리는 어깨 윗면을 비스듬히 타고 등 아래로 내려간다.
    // 가장자리는 옷 겉면 바로 바깥에서 두께 0 → 목둘레·옷과 턱 없이 이어지고, 안쪽은 도톰한 모자 덩어리가 덮는다.
    const HB = 0.115, HD = 0.07; // 아래 끝 높이, 가장 부푼 두께
    const TH_TOP = PI - 0.45; // 윗변 끝 각도: 목 앞 끈 자리 옆까지 테두리를 따라 가늘게 이어진다
    // fitTorso 와 같은 변환을 한 점에 (테두리 심과 같은 자리를 얻기 위해)
    const fitPt = (x, y, z) => {
      const zz = z / 0.78, r = Math.hypot(x, zz);
      return r > 1e-6 ? zz * (sideDepth(y, r) / r) : z;
    };
    const rimTop = (th) => { // 테두리 심 위 점 (rimAt 과 같은 식)
      const phi = PI - th, back = Math.cos(th), r = RIM_R(back);
      const x = Math.sin(phi) * r, y = RIM_Y(back);
      return [x, y, fitPt(x, y, Math.cos(phi) * r * 0.8)];
    };
    // 옆 가장자리: 옆에서 보면 테두리 앞쪽 점 → 모자 아래 옆까지 곧은 사선.
    // 높이마다 앞뒤(z) 목표를 곧게 이어 두고, 옷 겉면에서 그 z 가 되는 각도를 찾는다 (어깨 윗면이 볼록해도 선이 휘지 않는다)
    const V_LOW = 0.75, TH_LOW = 0.65; // 사선이 끝나는 높이(v)와 그 자리 각도. 그 아래는 둥글게 모인다
    const edgeY0 = rimTop(TH_TOP)[1], edgeZ0 = rimTop(TH_TOP)[2];
    // 옷 겉면에서 수직으로 2.5mm 바깥의 반지름: 어깨 윗면처럼 눕은 곳은 반지름 방향으로 더 띄워야 같은 두께로 뜬다
    const offR = (th, Y) => {
      const g = (surfR(th, Y + 0.002) - surfR(th, Y - 0.002)) / 0.004;
      return surfR(th, Y) + 0.0025 * Math.sqrt(1 + Math.min(g * g, 36));
    };
    const edgeYAt = (v) => edgeY0 + (HB - edgeY0) * v;
    const edgeZ1 = -Math.cos(TH_LOW) * offR(TH_LOW, edgeYAt(V_LOW));
    const EDGE = Array.from({ length: 65 }, (_, k) => {
      const v = (k / 64) * V_LOW, Y = edgeYAt(v), zt = edgeZ0 + (edgeZ1 - edgeZ0) * (v / V_LOW);
      let lo = 0.3, hi = 3.0; // -cos(th)·R 는 th 가 클수록 앞으로 간다
      for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (-Math.cos(mid) * offR(mid, Y) < zt) lo = mid; else hi = mid; }
      return (lo + hi) / 2;
    });
    const spanDiag = (v) => {
      const f = (Math.min(v, V_LOW) / V_LOW) * 64, k = Math.min(Math.floor(f), 63);
      return EDGE[k] + (EDGE[k + 1] - EDGE[k]) * (f - k);
    };
    // 사선 → 아래 둥근 끝: 사선의 기울기를 그대로 이어받아 둥글게 모인다(꺾인 자리가 있으면 뒤에서 보면 모자 아래 양옆이 귀처럼 꺾인다)
    const V0 = V_LOW - 0.15, TH0 = spanDiag(V0), S0 = (spanDiag(V0) - spanDiag(V0 - 0.02)) / 0.02;
    const spanRaw = (v) => {
      if (v <= V0) return spanDiag(v);
      const u = Math.min((v - V0) / (1 - V0), 1);
      return Math.max(TH0 * Math.sqrt(Math.max(1 - u * u, 0)) + S0 * (1 - V0) * u * (1 - u) ** 2, 0);
    };
    const SPN = 256, SPAN = Array.from({ length: SPN + 1 }, (_, q) => spanRaw(q / SPN));
    const spanAt = (v) => {
      const f = Math.min(Math.max(v, 0), 1) * SPN, q = Math.min(Math.floor(f), SPN - 1);
      return SPAN[q] + (SPAN[q + 1] - SPAN[q]) * (f - q);
    };
    yield;
    const NU = 64, NV = 64, W = NU + 1;
    const hoodHit = HOOD_SHELL.get(hoodKey);
    let hpos = hoodHit ? hoodHit.hpos.slice() : [], idx = hoodHit ? hoodHit.idx : [], VJ = hoodHit?.VJ;
    if (!hoodHit) {
    // 줄마다 v: 옆 끝선을 따라 같은 간격이 되게 (그냥 고르게 나누면 둥근 아래 끝에서 점이 2cm 넘게 벌어져 끝이 각지게 꺾인다)
    VJ = (() => {
      const M = 1024, L = [0];
      let prev = null;
      for (let q = 0; q <= M; q++) {
        const v = q / M, th = spanAt(v), Y = edgeYAt(v), r = surfR(th, Y), pt = [Math.sin(th) * r, Y, -Math.cos(th) * r];
        if (prev) L.push(L[L.length - 1] + Math.hypot(pt[0] - prev[0], pt[1] - prev[1], pt[2] - prev[2]));
        prev = pt;
      }
      return Array.from({ length: NV + 1 }, (_, j) => {
        const t = (j / NV) * L[M];
        let q = 0;
        while (q < M - 1 && L[q + 1] < t) q++;
        return (q + (t - L[q]) / (L[q + 1] - L[q] || 1)) / M;
      });
    })();
    // 칸마다: 바닥층 높이(OFF), 부푼 두께(THK), 테두리 심 쪽으로 붙는 정도(1 - MIX), 테두리 심 점
    const OFF = new Float32Array(W * (NV + 1)), THK = new Float32Array(OFF.length), MIX = new Float32Array(OFF.length), TOP = [];
    const EDGE_OFF = 0.0003; // 맨 끝 줄: 옷 겉면 바로 위
    for (let j = 0; j <= NV; j++) {
      const v = VJ[j];
      for (let i = 0; i <= NU; i++) {
        const a = (i / NU) * 2 - 1, k = j * W + i;
        const [tx, tyy, tz] = rimTop(a * TH_TOP), th = a * spanAt(v), Y = tyy + (HB - tyy) * v;
        // 바닥층: 몸 덩어리 바로 위(끝은 0.3mm, 안쪽은 1.2mm). 부푼 두께 THK 는 나중에 매끈하게 편 바깥 방향으로 더한다
        // (몸에서 멀리 떨어진 거리면을 직접 따라가면 격자 오차가 커져 윤곽이 톱니처럼 깔쭉해진다)
        OFF[k] = EDGE_OFF + 0.0009 * smooth(0, 0.01, Math.min((1 - Math.abs(a)) * spanAt(v) * surfR(th, Y), (1 - v) * 0.12)); // 끝에서 1cm 안쪽으로 서서히
        MIX[k] = smooth(0, 0.15, v); // 맨 위는 테두리 심 자리 → 곧바로 모자 껍질로
        TOP.push([tx, tyy, tz]);
        const R = surfR(th, Y) + 0.003;
        hpos.push(...onShell([Math.sin(th) * R, Y, -Math.cos(th) * R], OFF[k]));
      }
    }
    // 바닥층 점 간격을 고르게 편 뒤 다시 바닥층 위로. 가장자리 열은 가장자리를 따라서만 편다.
    // 아래 둥근 끝의 가장자리는 펴지 않는다(끝 꼭짓점 쪽으로 당겨져 V 자로 뾰족해진다)
    yield;
    for (let pass = 0; pass < 8; pass++) {
      const T = hpos.slice();
      for (let j = 1; j < NV; j++) for (let i = 0; i <= NU; i++) {
        const k = j * W + i, edge = i === 0 || i === NU, nb = edge ? [k - W, k + W] : [k - W, k + W, k - 1, k + 1];
        const w = edge ? 0.5 * (1 - smooth(V_LOW - 0.15, V_LOW, VJ[j])) : 0.5;
        const q = onShell([0, 1, 2].map((c) => (1 - w) * T[k * 3 + c] + (w * nb.reduce((m, n) => m + T[n * 3 + c], 0)) / nb.length), OFF[k], 1);
        hpos[k * 3] = q[0]; hpos[k * 3 + 1] = q[1]; hpos[k * 3 + 2] = q[2];
      }
    }
    // 부푼 두께: 가운데 도톰 → 옆·아래 끝 0. 격자 좌표 공식 그대로 쓰면 칸 간격이 고르지 않은 어깨·아래 끝에서 혹이 지고
    // 윤곽이 물결친다: 실제 칸 길이로 고르게 편다(끝은 0 으로 묶고, 편 뒤 가장 두꺼운 곳을 원래 높이로 맞춘다)
    yield;
    {
      const n = hpos.length / 3, len2 = (a, b) => (hpos[a * 3] - hpos[b * 3]) ** 2 + (hpos[a * 3 + 1] - hpos[b * 3 + 1]) ** 2 + (hpos[a * 3 + 2] - hpos[b * 3 + 2]) ** 2 + 1e-10;
      const nbs = Array.from({ length: n }, (_, k) => {
        const i = k % W, j = (k - i) / W, out = [];
        if (i > 0) out.push(k - 1); if (i < NU) out.push(k + 1); if (j < NV) out.push(k + W);
        out.push(j > 0 ? k - W : k + W); // 맨 윗줄(테두리 쪽)은 끝이 아니다: 아래 줄을 거울처럼 쓴다
        return out.map((m) => [m, 1 / len2(k, m)]);
      });
      const t = new Float32Array(n);
      let max0 = 0;
      for (let k = 0; k < n; k++) {
        const i = k % W, j = (k - i) / W, a = (i / NU) * 2 - 1, v = VJ[j];
        t[k] = i === 0 || i === NU || j === NV ? 0 : (1 - a * a) * Math.sin(PI * v) ** 0.7;
        max0 = Math.max(max0, t[k]);
      }
      for (let it = 0; it < 60; it++) {
        for (let k = 0; k < n; k++) {
          const i = k % W, j = (k - i) / W;
          if (i === 0 || i === NU || j === NV) continue;
          let sw = 0, st = 0;
          for (const [m, w] of nbs[k]) { sw += w; st += w * t[m]; }
          t[k] = st / sw;
        }
      }
      let max1 = 0;
      for (let k = 0; k < n; k++) max1 = Math.max(max1, t[k]);
      // 끝에서 3cm 안쪽까지는 기울기 0 에서 천천히 솟는다: 옷면에서 턱 없이 부풀어 끝에 접힌 선(윤곽선 조각)이 생기지 않는다
      for (let k = 0; k < n; k++) {
        const i = k % W, j = (k - i) / W, a = (i / NU) * 2 - 1, v = VJ[j];
        const dEdge = Math.min((1 - Math.abs(a)) * spanAt(v) * Math.hypot(hpos[k * 3], hpos[k * 3 + 2]), (1 - v) * 0.12);
        // 어깨 위(등에서 옆·앞으로 돈 자리)는 얇게: 모자 덩어리는 등에 늘어지고, 어깨 위까지 두꺼우면 앞에서 어깨가 혹처럼 솟아 보인다
        const thB = Math.abs(Math.atan2(hpos[k * 3], -hpos[k * 3 + 2]));
        THK[k] = HD * (t[k] / max1) * max0 * smooth(0, 0.03, dEdge) * (1 - 0.95 * smooth(0.4, 1.9, thB));
      }
    }
    // 그 두께를 바닥층의 바깥 방향(격자 위에서 고르게 편)으로 쌓는다
    yield;
    {
      const n = hpos.length / 3;
      let N = Array.from({ length: n }, (_, k) => shellN(hpos[k * 3], hpos[k * 3 + 1], hpos[k * 3 + 2]));
      for (let pass = 0; pass < 40; pass++) {
        N = N.map((v0, k) => {
          const i = k % W, j = (k - i) / W, m = v0.clone();
          if (i > 0) m.add(N[k - 1]); if (i < NU) m.add(N[k + 1]); if (j > 0) m.add(N[k - W]); if (j < NV) m.add(N[k + W]);
          return m.normalize();
        });
      }
      for (let k = 0; k < n; k++) {
        // 위쪽은 조금 위로도 부풀린다: 목 뒤에서 모자가 솟아 테두리에 얹힌다 (그냥 바깥으로만 부풀면 위 끝이 벽처럼 서서 뒤에서 가로줄로 보인다)
        const v = VJ[Math.floor(k / W)];
        N[k].y += 0.15 * (1 - v); N[k].normalize();
        const [tx, tyy, tz] = TOP[k], m = MIX[k];
        const x = hpos[k * 3] + N[k].x * THK[k], y = hpos[k * 3 + 1] + N[k].y * THK[k], z = hpos[k * 3 + 2] + N[k].z * THK[k];
        hpos[k * 3] = tx + (x - tx) * m; hpos[k * 3 + 1] = tyy + (y - tyy) * m; hpos[k * 3 + 2] = tz + (z - tz) * m;
      }
    }
    // 다 쌓은 뒤 면 전체를 한 번 더 고르게 편다(줄지 않게 당기고 되밀기를 번갈아 · Taubin): 두께를 쌓은 방향이 칸마다 조금씩 달라
    // 남은 잔물결·혹을 지운다. 가장자리 열은 가장자리를 따라서만, 아래 둥근 끝은 그대로. 펴다 옷 속으로 들어간 점은 바닥층 위로 꺼낸다
    yield;
    for (let pass = 0; pass < 40; pass++) {
      const T = hpos.slice(), f = pass % 2 ? -0.53 : 0.5;
      for (let j = 1; j < NV; j++) for (let i = 0; i <= NU; i++) {
        const k = j * W + i;
        if (MIX[k] < 1) continue;
        const edge = i === 0 || i === NU, nb = edge ? [k - W, k + W] : [k - W, k + W, k - 1, k + 1];
        const w = f * (edge ? 1 - smooth(V_LOW - 0.15, V_LOW, VJ[j]) : 1);
        for (let c = 0; c < 3; c++) hpos[k * 3 + c] = T[k * 3 + c] + w * (nb.reduce((m, n) => m + T[n * 3 + c], 0) / nb.length - T[k * 3 + c]);
      }
    }
    for (let k = W; k < hpos.length / 3; k++) {
      if (MIX[k] < 1) continue;
      const x = hpos[k * 3], y = hpos[k * 3 + 1], z = hpos[k * 3 + 2];
      if (bodyD(x, y, z) >= OFF[k]) continue;
      const q = onShell([x, y, z], OFF[k]);
      hpos[k * 3] = q[0]; hpos[k * 3 + 1] = q[1]; hpos[k * 3 + 2] = q[2];
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const p = j * (NU + 1) + i, q = p + NU + 1;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
    HOOD_SHELL.set(hoodKey, { hpos: hpos.slice(), idx, VJ });
    } // !hoodHit
    yield;
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(hpos, 3));
    hg.setIndex(idx);
    hg.computeVertexNormals();
    // 모자를 따로 얹지 않고 상의 면을 그 자리까지 부풀린다: 옷과 한 장의 면이라 외곽선은 진짜 윤곽에만 생기고
    // 모자 끝에 선이 따로 뜨거나 옷 속으로 숨었다 삐져나오지 않는다. (위에서 짠 모자 곡면 hg 는 모양 틀로만 쓴다)
    // 상의 점마다 모자 격자 좌표(a: 좌우 -1~1, v: 위 0 → 아래 1)를 찾아 그 자리의 모자 곡면 점으로 옮긴다.
    // 격자 자리는 바닥층 식(th = a·span(v), Y = 테두리 높이 → HB)을 거꾸로 풀어 얻는다. 모자 곡면은 접힘이 없어 옮긴 면도 접히지 않는다.
    // 목 옆 윗면(목둘레 끝에서 3cm)은 높이를 테두리까지 끌어올려 센다: 모자 윗부분은 옷 윗면보다 높이 서서 목 뒤를 가린다
    yield;
    {
      const gp = hg.attributes.position;
      const tyyAt = (th) => rimTop(Math.min(Math.abs(th), TH_TOP) * Math.sign(th))[1];
      const jOf = (v) => { let j = 0; while (j < NV - 1 && VJ[j + 1] < v) j++; return j + Math.min(Math.max((v - VJ[j]) / (VJ[j + 1] - VJ[j] || 1), 0), 1); };
      // 격자 사이는 곡선(캣멀롬)으로 잇는다: 곧게 이으면 칸마다 살짝 꺾여 비스듬히 볼 때 윤곽선이 톱니로 갈라진다
      const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      const hoodAt = (fi, fj) => {
        const i = Math.min(Math.floor(fi), NU - 1), j = Math.min(Math.floor(fj), NV - 1), u = fi - i, w = fj - j, P = gp.array;
        const I = (d) => Math.min(Math.max(i + d, 0), NU), J = (d) => Math.min(Math.max(j + d, 0), NV);
        return [0, 1, 2].map((c) => {
          const row = (dj) => cr(...[-1, 0, 1, 2].map((di) => P[(J(dj) * W + I(di)) * 3 + c]), u);
          return cr(row(-1), row(0), row(1), row(2), w);
        });
      };
      const sg = shirtMesh.geometry, sp = sg.attributes.position, at = shirtMesh.userData.neckAt, rimT = shirtMesh.userData.rimT;
      const col = new Float32Array(sp.count * 3).fill(1), inHood = new Float32Array(sp.count), nl = sg.attributes.noLine;
      // 같은 자리 점(이음매)은 한 점으로: 옮긴 뒤 고르게 펼 때 이음매가 벌어지지 않게
      const rep = new Int32Array(sp.count), seen = new Map(), mW = new Float32Array(sp.count);
      for (let k = 0; k < sp.count; k++) {
        const key = `${Math.round(sp.getX(k) * 1e5)},${Math.round(sp.getY(k) * 1e5)},${Math.round(sp.getZ(k) * 1e5)}`;
        if (!seen.has(key)) seen.set(key, k);
        rep[k] = seen.get(key);
      }
      for (let k = 0; k < sp.count; k++) {
        if (at && at[k] < rimT) continue; // 목 속으로 접힌 자락
        const x = sp.getX(k), y = sp.getY(k), z = sp.getZ(k), th = Math.atan2(x, -z), tyy = tyyAt(th);
        const Yv = y + Math.max(tyy - y, 0) * (at ? smooth(rimT + 0.03, rimT, at[k]) : 0);
        let v = 0.5, a = 0;
        for (let it = 0; it < 12; it++) { v = (tyy - Yv) / (tyy - HB); a = th / Math.max(spanAt(Math.min(Math.max(v, 0), 1)), 1e-4); }
        if (Math.abs(a) >= 1 || v >= 1 || v < -0.5) continue;
        const q = hoodAt(((a + 1) / 2) * NU, jOf(Math.max(v, 0)));
        // 끝 바로 안쪽은 원래 자리와 섞는다 (모자 끝은 옷면 위 0.3mm 라 거의 같은 자리)
        const m = smooth(1, 0.8, Math.abs(a)) * smooth(1, 0.92, v); // 넓게 섞는다: 좁으면 끝 바로 안쪽에서 점이 크게 건너뛰어 아래 끝이 톱니로 접힌다
        const nx = x + (q[0] - x) * m, ny = y + (q[1] - y) * m, nz = z + (q[2] - z) * m;
        // 모자 끝까지의 거리(m): 색이 점 몇 개에 걸쳐 바뀌어야 점 간격대로 계단지지 않는다
        const dEdge = Math.min((1 - Math.abs(a)) * spanAt(Math.max(v, 0)) * Math.hypot(x, z), (1 - v) * 0.12);
        inHood[k] = smooth(0.001, 0.009, dEdge);
        sp.setXYZ(k, nx, ny, nz);
        mW[k] = m;
        // 목둘레용 선 흐림값은 모자 위에선 맞지 않는다(점마다 굵기가 달라 선 끝이 실처럼 갈라진다): 모자 자리는 온 선, 테두리 바로 밑만 지운다
        // (앞을 향한 목 옆은 원래 지우던 선을 그대로 지운다: 목둘레 밑 비탈에 짧은 선 부스러기가 비친다)
        if (nl) { const o0 = nl.getX(k); nl.setX(k, Math.max(o0 * (1 - m) + m * (1 - smooth(0.03, 0.08, v)), o0 * smooth(1.2, 1.7, Math.abs(th)))); }
      }
      // 옮긴 면 고르게 펴기(Taubin): 점마다 옮긴 거리가 커서 이웃 점끼리 엇갈리면 모자 아래 끝 윤곽이 톱니로 접힌다.
      // 옮긴 만큼(m)만 움직여 옷 나머지와 모자 끝 경계는 그대로 둔다
      {
        const nb = new Map();
        const idx = sg.index.array;
        for (let f = 0; f < idx.length; f += 3) for (let e = 0; e < 3; e++) {
          const p = rep[idx[f + e]], q = rep[idx[f + (e + 1) % 3]];
          if (p === q || !(mW[p] > 0 || mW[q] > 0)) continue;
          (nb.get(p) || nb.set(p, new Set()).get(p)).add(q);
          (nb.get(q) || nb.set(q, new Set()).get(q)).add(p);
        }
        const ids = [...nb.keys()].filter((k) => mW[k] > 0), P = sp.array, d = new Float32Array(ids.length * 3);
        for (let it = 0; it < 24; it++) {
          const lam = it % 2 ? -0.53 : 0.5;
          ids.forEach((k, n) => {
            const s = nb.get(k); let cx = 0, cy = 0, cz = 0;
            for (const q of s) { cx += P[q * 3]; cy += P[q * 3 + 1]; cz += P[q * 3 + 2]; }
            const w = lam * mW[k];
            d[n * 3] = (cx / s.size - P[k * 3]) * w; d[n * 3 + 1] = (cy / s.size - P[k * 3 + 1]) * w; d[n * 3 + 2] = (cz / s.size - P[k * 3 + 2]) * w;
          });
          ids.forEach((k, n) => { P[k * 3] += d[n * 3]; P[k * 3 + 1] += d[n * 3 + 1]; P[k * 3 + 2] += d[n * 3 + 2]; });
        }
        for (let k = 0; k < sp.count; k++) if (rep[k] !== k) sp.setXYZ(k, P[rep[k] * 3], P[rep[k] * 3 + 1], P[rep[k] * 3 + 2]);
      }
      // 모자 자리는 한 톤 어둡게: 옷 색에 곱해 예전 모자 색(shade 0.88)이 되는 비율을 점 색으로
      const tc = new THREE.Color(top), hc = new THREE.Color(shade(top, 0.88)), ratio = [hc.r / tc.r, hc.g / tc.g, hc.b / tc.b].map((r) => Math.min(isFinite(r) ? r : 1, 1));
      for (let k = 0; k < sp.count; k++) for (let c = 0; c < 3; c++) col[k * 3 + c] = 1 + (ratio[c] - 1) * inHood[k];
      sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      shirtMesh.material.vertexColors = true;
      shirtMesh.material.needsUpdate = true;
      sp.needsUpdate = true;
      if (nl) nl.needsUpdate = true;
      sg.computeVertexNormals();
      // 모자를 매끈하게 부풀리려고 촘촘히 짠 면이라, 다 만든 뒤 마을에서는 줄을 건너뛰며 그린다 (자리·면 방향은 그대로):
      // 상의 하나가 삼각형 1.3만이라 후드티·우비를 입으면 학생 한 명이 두 배로 무거웠다.
      // 접힌 목둘레와 밑단은 모든 줄을 남긴다: 건너뛰면 접힌 골을 외곽선이 가로질러 까만 줄이 생긴다
      if (SEG < 1) {
        const n = bodyProf.length, m = sp.count / n - 1, I = [], hem = SHIRT.length - 12 + 48; // hem: 촘촘히 나눈 구간(SHIRT_DENSE)이 끝나는 줄
        const cols = [...Array(m + 1).keys()].filter((i) => i % 2 === 0 || i === m);
        const rows = [...Array(n).keys()].filter((v) => { const i = n - 1 - v; return i <= SHIRT_RIM + 2 || i >= hem - 2 || (hem - i) % (i > hem - 48 ? 3 : 2) === 0; });
        for (let i = 1; i < cols.length; i++) for (let j = 1; j < rows.length; j++) {
          const a = cols[i - 1] * n, b = cols[i] * n, p = rows[j - 1], q = rows[j];
          I.push(a + p, b + p, a + q, b + q, a + q, b + p); // LatheGeometry 와 같은 차례
        }
        sg.setIndex(I);
      }
    }
    yield;
    const hoodMat = style.coat ? coatMat(patternTexture('plain', shade(top, 0.88), { gloss: true })) : clothMat(clothTexture('hood', shade(top, 0.88)), clothBump('hood'));
    const seamCol = new THREE.MeshStandardMaterial({ color: shade(top, 0.72), roughness: 0.8 });
    // 얼굴 구멍 테두리: 목둘레를 감싸며 뒤쪽에서 주머니 윗변과 겹치는 도톰한 띠
    // 목을 한 바퀴 도는 닫힌 고리: 앞에서 끊기면 끝이 바늘처럼 뾰족해진다. 앞쪽은 가는 목둘레 띠, 뒤로 갈수록 도톰하게
    const TN = 48, RN = 8;
    const rimAt = (u) => {
      const phi = PI + u * PI * 2, back = Math.cos(phi - PI);
      const r = RIM_R(back);
      return V(Math.sin(phi) * r, RIM_Y(back), Math.cos(phi) * r * 0.8);
    };
    const rimCurve = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => rimAt(i / 24)), true);
    const rg = new THREE.TubeGeometry(rimCurve, TN, 0.0085, RN, true);
    const rp = rg.attributes.position;
    for (let i = 0; i <= TN; i++) {
      const c = rimCurve.getPoint(i / TN);
      const k = 0.6 + 0.4 * smooth(-0.6, 0.6, Math.cos((i / TN) * PI * 2)); // 뒤(u=0) 도톰 → 앞 가늘게, 끊김 없이
      for (let j = 0; j <= RN; j++) {
        const v = i * (RN + 1) + j;
        rp.setXYZ(v, c.x + (rp.getX(v) - c.x) * k, c.y + (rp.getY(v) - c.y) * k, c.z + (rp.getZ(v) - c.z) * k);
      }
    }
    rg.computeVertexNormals();
    // 테두리 외곽선은 옷·모자와 비스듬히 겹치며 뾰족한 선을 남겨 뺀다 (윤곽은 모자·옷 외곽선이 그린다)
    mesh(fitTorso(rg), hoodMat, torso, '후드테두리').userData.noOutline = true;
    // 후드 정가운데 박음질 선
    // 곡면 정가운데 세로줄(a = 0)의 점들을 이어 긋는다
    const hp = hg.attributes.position, seamPts = [];
    // 줄마다 점을 면 바깥으로 조금 띄워 한 관으로 잇는다 (몇 줄 건너 곧은 막대로 이으면 둥근 면 속으로 파묻혀 선이 끊겨 보인다)
    const hnn = hg.attributes.normal;
    for (let j = 4; j <= NV - 8; j++) { const v = j * (NU + 1) + NU / 2; seamPts.push(V(hp.getX(v), hp.getY(v), hp.getZ(v)).addScaledVector(V(hnn.getX(v), hnn.getY(v), hnn.getZ(v)), 0.0008)); }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts), 48, 0.0012, 4, false), seamCol, torso, '후드솔기').userData.noOutline = true;
    if (outfit === 'hoodie') {
      // 앞가슴으로 내려오는 후드 끈 두 줄 (끝은 매듭)
      const cord = new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: 0.7 });
      for (const s of [-1, 1]) {
        const a = V(s * 0.02, 0.212 * TY, shirtZ(0.212, 0.02) + 0.004);
        const b = V(s * 0.025, 0.16 * TY, shirtZ(0.16, 0.025) + 0.0045);
        rod(a, b, 0.0034, cord, torso, '후드끈');
        mesh(ellipsoid(0.005, 0.007, 0.005, 12), cord, torso, '끈매듭').position.copy(b);
      }
      // 배 앞 캥거루 주머니 (가슴 로고는 뺐다)
      sector(shirtProf(0.07, 0.0, 0.0025), 0, 0.72, 0.78, flatMat(shade(top, 0.92)), torso, '앞주머니');
    } else {
      // 우비: 앞 똑딱단추 셋 + 엉덩이 아래로 내려오는 긴 자락 (치마처럼 다리를 따라 들린다 · bendWaist)
      frontButtons(torso, [0.17, 0.11, 0.05], shade(top, 0.7), 0.0065);
      mesh(lathe([[0.104, -0.02], [0.112, -0.034], [0.128, -0.06], [0.146, -0.095], [0.162, -0.128], [0.165, -0.136], [0.158, -0.134], [0.14, -0.1]], 72, 0.8),
        coatMat(topTex('', 3)), hips, '치마');
    }
  } else if (outfit === 'shirt') {
    // 셔츠: 앞 단추단 + 단추 넷 + 뾰족한 깃
    sector(shirtProf(0.216, -0.03, 0.0018, 14), 0, 0.045, 0.78, flatMat(shade(top, 0.94)), torso, '단추단');
    frontButtons(torso, [0.19, 0.14, 0.09, 0.04], '#f7f4ec', 0.005);
    shirtCollar(torso, o.collar ?? shade(top, 0.9)); // 깃은 한 톤 어둡게 (같은 색이면 몸판에 묻힌다)
  } else if (outfit === 'track') {
    // 회색 앞지퍼 줄 + 지퍼 손잡이 하나 (위 끝이 지퍼 자리에 걸려 아래로 늘어진다)
    sector(shirtProf(0.216, -0.03, 0.002, 14), 0, 0.032, 0.78, flatMat('#a3a3ab'), torso, '지퍼');
    const pull = mesh(new RoundedBoxGeometry(0.008, 0.016, 0.005, 2, 0.002), new THREE.MeshStandardMaterial({ color: '#d9d9de', roughness: 0.3, metalness: 0.6 }), torso, '지퍼손잡이');
    // 가슴 윗면 비탈을 따라 눕힌다: 곧게 세우면 위 끝이 뒤로 물러나는 옷면에서 앞으로 솟아 보인다
    const pTop = 0.222, pBot = pTop - 0.016 / TY, zT = shirtZ(pTop, 0), zB = shirtZ(pBot, 0);
    pull.position.set(0, ((pTop + pBot) / 2) * TY, (zT + zB) / 2 + 0.003);
    pull.rotation.x = Math.atan2(zT - zB, (pTop - pBot) * TY);
  } else if (outfit === 'layered') {
    // 반팔 밑단 아래로 비치는 이너 자락
    mesh(fitTorso(lathe(ty([[0.1095, -0.024], [0.1125, -0.04], [0.1125, -0.048], [0.1065, -0.05], [0.101, -0.04]]), 56, 0.78)), ribMat('trimIn', accent), torso, '이너자락');
  }

  // 목: 턱 아래로 또렷이 보이는 피부색 기둥. 위쪽은 머리 안으로 넓게 퍼지며 스며듦 (맨몸은 몸통과 한 조각이라 따로 만들지 않는다)
  if (!style.bare) {
    const neckMat = skinMat(flatSkin(o.skin));
    // 머리 속으로 들어가는 위쪽 끝, 옷 속으로 들어가는 아래쪽 끝은 외곽선 없이
    // (턱 밑·옷 목 구멍에 고리가 그어지지 않게: 목 껍질이 목 구멍보다 굵어 구멍 둘레에 가는 줄로 비친다)
    fadeLine(mesh(lathe([...NECK.slice(0, 4), [0.039, NECK_Y - 0.03]], 56), neckMat, torso, '목'), // 아래로 곧게 한 줄기로: 단면이 꺾이거나 되돌아가는 곳에 외곽선이 접혀 목에 가로줄이 생긴다
      (x, y) => {
        // 옷 목 끝(SHIRT_TOP 목 밑동, 목에 바짝 붙어 있다) 바로 위에서 선을 거둔다: 옷 속에 남으면 목 뒤에 각진 줄로 비친다
        const neckRim = SHIRT_TOP[SHIRT_RIM_RAW][1] * TY;
        const off = Math.max(smooth(HEAD_Y - 0.186, HEAD_Y - 0.174, y), smooth(neckRim + 0.008, neckRim, y));
        // 목이 턱 쪽으로 벌어지기 시작하는 오목한 곳: 외곽선이 접혀 목 앞에 가로줄이 생긴다 → 정면을 향한 곳만 지운다 (noLine 음수 · toon.js)
        return off > 0 ? off : y > HEAD_Y - 0.204 ? -1 : 0;
      });
  }

  yield;
  // 머리 (목 위)
  const head = new THREE.Group();
  head.position.y = HEAD_Y;
  torso.add(head);
  P.head = head;
  const hat = HATS[o.hat] ? o.hat : null;
  buildHead(head, o, live);
  yield;
  if (o.hair !== 'none') buildHair(head, o, detail, hat); // 'none': 옷가게 마네킹 (머리카락 없는 동그란 머리)
  if (hat) buildHat(head, o, hat);
  else if (o.crown) buildFlowerCrown(head);
  if (o.glasses) buildGlasses(head, o);
  if (!hat && HAIR_ACCS[o.hairAcc] && !(o.crown && HAIR_ACCS[o.hairAcc].band)) buildHairAcc(head, o, head.getObjectByName('헤어')); // 머리 소품: 모자를 쓰면 안 보인다 (머리띠는 화관과 겹쳐 화관만)
  if (o.backpack) buildBackpack(torso, o.bagColor ?? '#f0a848');
  P.tailAcc = TAILS[o.tail] ? buildTail(hips, o.tail) : null; // tailAcc: 고양이 주민 꼬리(animal-head.js rig.tail)와 이름이 겹치지 않게
  P.umbrella = UMBRELLAS[o.umbrella] ? buildUmbrella(root, o) : null; // 우산: 평소엔 숨기고, 비·눈이 오는 바깥에서만 편다 (update)
  P.eyes = head.getObjectByName('눈');
  P.colliders.push({ joint: head, ell: HEAD_COLLIDER });
  // 도구는 목·어깨 위쪽도 지나가면 안 된다 (팔은 거기 붙어 있으므로 팔 검사에는 넣지 않는다)
  P.toolColliders = [...P.colliders, {
    joint: torso, zs: 0.78,
    prof: [[0.05, HEAD_Y - 0.17], [0.05, NECK_Y], ...slimProf(inset(ty(SHIRT_FIT.slice(1, 9)), 0.006))],
  }];

  yield;
  // 팔: 어깨 → 팔꿈치 → 손
  const sleeveMat = clothMat(
    pattern && pattern !== 'line' ? topTex('', 0.8) : clothTexture('sleeveTop', top, { stitches: [], /* 소매 끝 바느질 점 없이 · 어깨 쪽은 몸판과 같은 밝기(어둡게 하면 어깨에 경계가 보인다) */ ao: [[0, 1], [0.8, 1], [0.9, 0.95], [1, 0.62]] }),
    outfit === 'tee' ? clothBump('sleeveTee', []) : clothBump('sleeve', [0.78]), // 기본 티 소매는 바느질 결도 없이
  );
  // 소매 안쪽 면도 그린다: 한 면만 그리면 소매 구멍으로 안을 들여다볼 때 안쪽 면이 비어 그 너머 외곽선 껍질(검정)이 보인다
  sleeveMat.side = THREE.DoubleSide;
  // 긴소매: 우비는 비닐, 무늬 옷은 무늬 (긴소매 통은 둘레에 비해 길어 무늬를 세로로 줄인다)
  const plainMat = style.coat ? coatMat(topTex('', 0.35)) : pattern ? clothMat(topTex('', 0.35), clothBump('plain')) : clothMat(clothTexture('plain', top), clothBump('plain'));
  const innerMat = style.inner ? clothMat(clothTexture('plain', accent), clothBump('plain')) : plainMat;
  const handMat = skinMat(flatSkin(o.skin));
  const armMat = style.paint ? paintWear(skinMat(flatSkin(o.skin)), WEAR_ARM(0.074), top, shade(top, 0.82)) : handMat;
  const capMat = style.paint ? paintWear(skinMat(flatSkin(o.skin)), '', top, top) : handMat;
  const long = style.sleeve === 'long' || style.inner; // 손목까지 덮는가
  const rE = style.inner ? 0.025 : 0.0268; // 긴소매의 팔꿈치 굵기 (이너는 겉 반팔 속으로 들어가게 더 가늘다)
  const sleeveLen = outfit === 'tee' ? 0.074 : outfit === 'street' ? 0.1 : 0.084; // 반팔 길이: 오버핏은 팔꿈치를 살짝 덮을 만큼 길게
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * SHOULDER.x, SHOULDER.y, 0);
    torso.add(arm);
    const elbow = new THREE.Group();
    elbow.position.y = -0.09;
    arm.add(elbow);
    // 소매: 팔과 같은 축·같은 기울기의 곧은 원뿔대. 어깨 위로 솟는 둥근 캡 없이 납작한 윗면은 몸통 곡면 속에 묻히고,
    // 어깨에서 소매 끝까지 일직선으로 떨어진다 (팔 관절에 붙어 있어 팔을 어떻게 움직여도 기울기가 같다)
    if (style.sleeve === 'short') {
      const len = sleeveLen;
      const big = outfit === 'street' ? 1.3 : 1; // 오버핏: 어깨 마감·소매통을 크게
      const r = (CAP_R + 0.05 * len) * big;
      const cap = SHOULDER_CAP.map(([a, b]) => [a * big, b * (big > 1 ? 0.85 : 1)]); // 오버핏은 옆으로만 넓히고 위로는 낮춰 어깨선을 따라 흘러내리게 (위로 키우면 어깨가 솟는다)
      // 소맷부리 안쪽으로 접혀 올라간 테두리는 외곽선 없이: 껍질이 팔 쪽으로 밀려 나와 소매 밑 팔에 줄로 비친다
      // 소맷부리 끝은 둥글게 말아 뭉툭하게 (각진 모서리는 가위로 자른 것처럼 보인다)
      const hem = [0, 30, 60, 90, 120, 150, 180].map((d) => { const a = (d * PI) / 180; return [r - 0.0022 + 0.0022 * Math.cos(a), -len + 0.0022 - 0.0028 * Math.sin(a)]; });
      fadeLine(mesh(lathe([...cap, [r, -len + 0.004], ...hem, [r - 0.005, -len + 0.007]], 48),
        sleeveMat, arm, '소매'), (x, y, z) => {
        if (y < -0.05 && Math.hypot(x, z) < r - 0.0035) return 1;
        // 소맷부리 밑 테두리: 정면을 향한 곳만 지운다 (noLine 음수 · toon.js). 위·아래에서 보면 소매 밑 팔에 굵은 줄로 비친다
        if (y < -len + 0.003) return -1;
        return shortCapLine(s)(x, y);
      });
    }
    if (long) {
      // 긴소매: 어깨에서 손목까지 한 통 (팔꿈치에서 통째로 휜다)
      const up = style.inner ? [[0.0215, -0.03], [rE, -0.09]] : [...SHOULDER_CAP, [rE, -0.09]];
      fadeLine(limb([...up, [rE + 0.0008, -0.13], [rE + 0.0008, -0.156], [rE - 0.0004, -0.1655], [0.0242, -0.165], [0.0236, -0.158]], 48, innerMat, arm, elbow, '긴소매'), capLine(s));
      if (!style.inner) {
        // 소맷부리 시보리
        mesh(lathe([[rE, -0.058], [rE + 0.0024, -0.062], [rE + 0.0024, -0.0765], [0.0242, -0.0775]], 48), trim, elbow, '소맷부리');
      }
    } else {
      // 윗팔~아래팔 한 통: 팔꿈치에서 통째로 휘고, 손목에서 손과 같은 굵기로 끝난다
      // 어깨 쪽(몸통 속)과 손목 쪽(손 속) 끝은 외곽선 없이 이어진다
      const armPts = [[0.0205, -0.034], [0.021, -0.06], [0.0215, -0.09], [0.0218, -0.11], [0.0225, -0.135], [0.0232, -0.155], [0.0238, -0.168]];
      const armMesh = limb(armPts, 24, armMat, arm, elbow, '팔');
      fadeLine(armMesh,
        (x, y) => {
          // 위: 반팔 속에 든 팔은 소매 끝 바로 위부터 외곽선 없이 (소매 구멍 안에서 팔 둘레 선이 고리처럼 비친다)
          const top = style.sleeve === 'short' ? smooth(-sleeveLen - 0.006, -sleeveLen + 0.004, y) : smooth(-0.05, -0.036, y);
          // 아래: 손 속에 드는 끝은 정면을 향한 곳만 지운다 (noLine 음수 · toon.js): 다 그리면 그 둘레가 손등에 가로줄로 비치고,
          // 다 지우면 손목 옆 윤곽 선이 끊긴다
          if (top > 0) return top;
          return -smooth(-0.112, -0.128, y);
        });
      // 맨몸: 소매 대신 같은 둥근 어깨를 피부로 (몸통과 맞닿는 안쪽은 외곽선 없이)
      if (style.bare) {
        const capGeo = lathe([...SHOULDER_CAP, [0.0222, -0.05]], 48);
        fadeLine(mesh(capGeo, capMat, arm, '어깨'), capLine(s));
      }
    }
    const hand = new THREE.Group();
    hand.position.y = -0.078;
    elbow.add(hand);
    // 손이 팔에서 나오는 손목 둘레: 외곽선을 '정면을 향한 곳만' 지운다 (noLine 음수 = 보는 방향 따라 · toon.js).
    // 다 지우면 손목 옆(윤곽) 선이 끊기고, 다 그리면 그 둘레 껍질이 팔 앞에 가로줄로 비친다
    fadeLine(mesh(mittenGeometry(), handMat, hand, '손'), (x, y, z) => (y > -0.03 && Math.hypot(x, z) < 0.0245 ? 1 : -smooth(-0.03, -0.006, y))); // 팔 굵기 안쪽(팔 속)은 아예 지운다 (손끝 쪽 가운데는 남긴다)
    // 손목: 도구를 쥐느라 손을 크게 꺾어도 아래팔과 손 사이가 벌어지지 않게
    mesh(ellipsoid(0.024, 0.024, 0.024, 16), handMat, hand, '손목').userData.noOutline = true; // 팔과 손 사이를 메우는 속 조각
    // 도구 소켓: 주먹 한가운데 (equipment.js 가 여기에 도구를 붙인다)
    hand.name = s < 0 ? 'RightHand' : 'LeftHand';
    const socket = new THREE.Group();
    socket.name = s < 0 ? 'rightSocket' : 'leftSocket';
    socket.position.set(0, -0.05, 0.004);
    hand.add(socket);
    P[s < 0 ? 'rightSocket' : 'leftSocket'] = socket;
    anchorShoulder(arm, torso);
    P[`shoulder${SIDE[s]}`] = arm;
    P[`elbow${SIDE[s]}`] = elbow;
    P[`hand${SIDE[s]}`] = hand;
  }
  if (bottom !== 'skirt' && !style.coat) tuckFront(hips, torso, 0.058, bottom === 'bare' ? 0.045 : 0.051);
  slimBody(hips, torso, P);
  bendWaist(root, hips, torso, P);
  yield;
  blendSleeveNormals(torso, P);
  evenNeckNormals(torso);
  bindLimbs(root);
  for (const j of Object.values(P)) if (j?.isObject3D) j.userData.rest = j.position.clone(); // colliders(배열)는 관절이 아님 (우산이 없으면 null)
  return P;
}

// ───────────── 몸통·다리 가늘게 ─────────────
// 다 만든 몸통·바지·다리 조각을 가로·앞뒤로 줄인다. 목둘레 위(목·넥라인)는 목 굵기 그대로 두고 그 아래로 서서히 줄여
// 목에서 어깨로 이어지는 선이 끊기지 않는다. 신발과 팔·머리는 건드리지 않는다.
// 반소매 어깨 마감이 몸판에서 솟아 나오는 자리는 면 방향이 뚝 꺾여, 어깨에 소매를 따로 끼운 듯한 경계선이 보인다.
// 몸판에 닿아 있는 소매 점은 가장 가까운 몸판 점의 면 방향을 빌려 와, 빛이 몸판과 같이 떨어져 한 장의 천처럼 이어지게 한다.
// 목둘레가 목으로 솟는 비탈은 면 방향이 크게 바뀌어, 목 한쪽만 진하게(또는 밝게) 얼룩진다.
// 목 끝에서 어깨 쪽 2.8cm 까지는 같은 세로줄에서 그 아래 점의 면 방향을 빌려 와 어깨 윗면과 같은 밝기로 고르게 한다.
function evenNeckNormals(torso) {
  const shirt = torso.children.find((c) => c.isMesh && c.name === '상의');
  const at = shirt?.userData.neckAt;
  if (!at) return;
  const n = shirt.userData.profN, rimT = shirt.userData.rimT, T = rimT + 0.028;
  const nm = shirt.geometry.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let v = 0; v < nm.count; v++) {
    const t = at[v];
    if (t >= T) continue; // 목 속으로 접힌 자락까지 같은 밝기로
    // 같은 세로줄(lathe 한 줄 = 연속한 n 개)에서 t 가 T 에 가장 가까운 점
    const base = v - (v % n);
    let bj = -1, bd = Infinity;
    for (let j = base; j < base + n; j++) { const d = Math.abs(at[j] - T); if (d < bd) { bd = d; bj = j; } }
    const w = smooth(T, rimT + 0.008, t);
    a.fromBufferAttribute(nm, v).lerp(b.fromBufferAttribute(nm, bj), w).normalize();
    nm.setXYZ(v, a.x, a.y, a.z);
  }
  nm.needsUpdate = true;
}
function blendSleeveNormals(torso, P) {
  const shirt = torso.children.find((c) => c.isMesh && c.name === '상의');
  if (!shirt) return;
  torso.updateMatrixWorld(true);
  const sp = shirt.geometry.attributes.position, sn = shirt.geometry.attributes.normal;
  const toTorso = new THREE.Matrix4(), toLocal = new THREE.Matrix3(), v = new THREE.Vector3(), nb = new THREE.Vector3(), n = new THREE.Vector3();
  const torsoInv = torso.matrixWorld.clone().invert();
  // 몸판 점 중 어깨 근처만 추려 둔다 (찾는 데 드는 시간을 줄인다)
  const near = [];
  for (let i = 0; i < sp.count; i++) if (sp.getY(i) > SHOULDER.y - 0.06 && Math.abs(sp.getX(i)) > 0.03) near.push(i);
  for (const s of ['R', 'L']) {
    const arm = P[`shoulder${s}`];
    const sleeve = arm?.children.find((c) => c.isMesh && c.name === '소매');
    if (!sleeve) continue;
    toTorso.multiplyMatrices(torsoInv, sleeve.matrixWorld);
    toLocal.getNormalMatrix(toTorso).invert(); // 몸통 기준 방향 → 소매 기준 방향
    const p = sleeve.geometry.attributes.position;
    // 모양부터 잇는다: 소매 어깨 마감(공 모양)이 몸판 어깨 비탈과 만나는 곳은 윤곽이 꺾여 소매를 따로 끼운 듯 끊긴다.
    // 몸판 속에 묻힌 점은 몸판 겉면까지 밀어내고, 겉면 가까이는 부드럽게 둥글려(부드러운 최댓값) 어깨 비탈이 그대로 소매로 흘러가게 한다
    const toArm = toTorso.clone().invert(), q = new THREE.Vector3(), qn = new THREE.Vector3();
    const K = 0.012, OFF = 0.0015;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(toTorso);
      const lift = smooth(SHOULDER.y - 0.04, SHOULDER.y - 0.012, v.y); // 겨드랑이 쪽은 건드리지 않는다
      if (lift <= 0) continue;
      let best = Infinity, bi = -1;
      for (const j of near) {
        const d = (sp.getX(j) - v.x) ** 2 + (sp.getY(j) - v.y) ** 2 + (sp.getZ(j) - v.z) ** 2;
        if (d < best) { best = d; bi = j; }
      }
      if (bi < 0) continue;
      q.fromBufferAttribute(sp, bi);
      qn.fromBufferAttribute(sn, bi).normalize();
      const d = v.clone().sub(q).dot(qn); // 몸판 겉면에서 바깥으로 얼마나 떨어졌나 (음수 = 몸판 속)
      const h = Math.max(K - Math.abs(d - OFF), 0) / K;
      let dm = Math.max(d, OFF) + h * h * K * 0.25; // 부드러운 최댓값(d, OFF): 만나는 곳을 K 폭으로 둥글린다
      // 목 쪽(관절 안쪽)으로 갈수록 소매가 몸판 겉면으로 잦아든다: 소매가 몸판보다 부풀어 있으면(오버핏) 몸판 윤곽이 끝나는 자리
      // 바깥에서 소매 윤곽이 따로 시작해 어깨선에 계단이 진다
      const inward = smooth(-0.008, -0.018, Math.abs(v.x) - SHOULDER.x); // (몸 기준 가로 자리: 몸판 선의 jx 보다 BODY_K 만큼 안쪽)
      dm = OFF + (dm - OFF) * (1 - inward);
      if (Math.abs(dm - d) < 1e-6) continue;
      v.addScaledVector(qn, (dm - d) * lift).applyMatrix4(toArm);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    sleeve.geometry.computeVertexNormals();
    const nm = sleeve.geometry.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < -0.04) continue; // 어깨 마감 근처만
      v.fromBufferAttribute(p, i).applyMatrix4(toTorso);
      let best = Infinity, bi = -1;
      for (const j of near) {
        const d = (sp.getX(j) - v.x) ** 2 + (sp.getY(j) - v.y) ** 2 + (sp.getZ(j) - v.z) ** 2;
        if (d < best) { best = d; bi = j; }
      }
      if (bi < 0) continue;
      const w = smooth(0.02, 0.004, Math.sqrt(best)); // 몸판에 가까울수록 몸판 방향을 많이
      if (w <= 0) continue;
      nb.fromBufferAttribute(sn, bi).applyMatrix3(toLocal).normalize();
      n.fromBufferAttribute(nm, i).lerp(nb, w).normalize();
      nm.setXYZ(i, n.x, n.y, n.z);
    }
    nm.needsUpdate = true;
    // 몸판에 붙은 소매 어깨의 앞·뒷면은 외곽선을 지운다: 몸판과 만나는 얕은 골에서 껍질이 짧은 줄로 비친다.
    // 위를 향한 면(정면에서 본 어깨 윤곽)은 남긴다
    const nlA = sleeve.geometry.attributes.noLine;
    if (nlA) {
      const nmT = new THREE.Matrix3().getNormalMatrix(toTorso);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(toTorso);
        const lift = smooth(SHOULDER.y - 0.06, SHOULDER.y - 0.03, v.y);
        if (lift <= 0 || nlA.getX(i) < 0) continue;
        n.fromBufferAttribute(nm, i).applyMatrix3(nmT).normalize();
        const k = lift * smooth(0.006, -0.01, Math.abs(v.x) - SHOULDER.x) * smooth(0.3, 0.6, Math.abs(n.z));
        nlA.setX(i, Math.max(nlA.getX(i), k));
      }
      nlA.needsUpdate = true;
    }
  }
}
function bakeScale(c, k) {
  c.updateMatrix();
  const g = c.geometry.applyMatrix4(c.matrix); // 놓인 자리·기울기를 정점에 넣고 부모 기준으로 줄인다
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = k(p.getY(i));
    p.setX(i, p.getX(i) * f);
    p.setZ(i, p.getZ(i) * f);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  c.position.set(0, 0, 0);
  c.rotation.set(0, 0, 0);
  c.scale.set(1, 1, 1);
}
// 아랫배 → 다리: 몸통·허리는 앞뒤로 다리보다 훨씬 두꺼워, 옆에서 보면 허리 밑에서 다리로 넘어갈 때 앞쪽이 턱처럼 튀어나온다.
// 배 아래부터 앞면(z>0)만 점점 눌러 허리 밑단에서는 다리 앞선과 같은 두께가 되게 한다 → 배에서 허벅지 앞으로 한 줄로 흘러내린다.
// 상의·밑단 띠·바지 허리를 같은 높이에서 같은 비율로 누르므로 겹친 순서(상의가 바지 허리를 덮음)는 그대로다.
// 치마는 A라인으로 퍼지는 모양이라 누르지 않는다 (상의만 누르면 치마 허리가 상의 밑단을 뚫고 나온다)
const TUCK_HI = 0.05; // 여기 위는 그대로
const TUCK_LO = -0.065; // 여기 아래는 다리 앞선 두께까지 눌린다
const TUCK_K = 0.58; // 맨 아래에서 앞쪽 두께 비율 (허리 앞 0.08 → 다리 앞 0.045 쯤)
// legR: 다리 뿌리(엉덩이 관절 구) 반지름. 눌린 앞면이 그보다 안으로 들어가면 다리 뿌리가 옷을 뚫고 비쳐 나오므로 그 앞선에서 멈춘다
function tuckFront(hips, torso, legX, legR) {
  const v = new THREE.Vector3();
  // 같은 (x, y) 자리의 모든 층(맨살·상의·바지 허리)을 같은 비율로 눌러야 겹친 순서가 그대로 남는다.
  // 그래서 "허리 앞면이 다리 앞선에서 멈추는" 비율을 허리 단면(반지름 0.1045, 앞뒤 0.8배) 기준으로 구해 아래 한계로 쓴다
  const minK = (x) => {
    const d = Math.abs(x) - legX;
    if (d * d >= legR * legR) return 0;
    const waist = 0.8 * Math.sqrt(Math.max(1e-6, 0.1045 * 0.1045 - x * x));
    return Math.min(1, (Math.sqrt(legR * legR - d * d) + 0.004) / waist);
  };
  for (const c of [...hips.children, ...torso.children]) {
    if (!c.isMesh) continue;
    c.updateMatrix();
    const inv = c.matrix.clone().invert();
    const p = c.geometry.attributes.position;
    let changed = false;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(c.matrix); // 몸통 기준 위치로 바꿔 높이를 잰다
      if (v.z <= 0 || v.y >= TUCK_HI) continue;
      v.z *= Math.max(1 - (1 - TUCK_K) * smooth(TUCK_HI, TUCK_LO, v.y), minK(v.x));
      v.applyMatrix4(inv);
      p.setXYZ(i, v.x, v.y, v.z);
      changed = true;
    }
    if (changed) {
      p.needsUpdate = true;
      c.geometry.computeVertexNormals();
    }
  }
}
function slimBody(hips, torso, P) {
  const kTorso = (y) => BODY_K + (1 - BODY_K) * smooth(NECK_Y - 0.025, NECK_Y, y);
  for (const c of torso.children) {
    if (c.isMesh) bakeScale(c, kTorso);
    else if (c.name === '가방') c.position.z += 0.076 * (1 - BODY_K); // 얇아진 등판에 붙도록
  }
  for (const c of hips.children) if (c.isMesh) bakeScale(c, () => BODY_K);
  for (const s of ['R', 'L']) {
    const leg = P[`hip${s}`];
    leg.position.x *= BODY_K; // 골반 폭을 따라 다리 사이도 좁힌다
    const foot = P[`foot${s}`];
    leg.traverse((c) => {
      if (!c.isMesh) return;
      for (let a = c.parent; a && a !== leg; a = a.parent) if (a === foot || a.userData.shoe) return; // 신발은 그대로
      // 맨발까지 이어진 다리: 발은 신발처럼 줄이지 않는다. 발목에서 서서히 풀어 굵기가 턱지지 않게
      if (c.userData.bareFoot) bakeScale(c, (y) => LEG_K + (1 - LEG_K) * smooth(-LEG + BARE_TOP, -LEG - 0.02, y));
      else bakeScale(c, () => LEG_K);
    });
  }
}

// ───────────── 팔다리 휘기 ─────────────
// 관절을 지나는 팔·다리를 한 통으로 만들고, 관절 위쪽은 윗마디·아래쪽은 아랫마디를 따르도록 그 둘레에서 섞는다.
// points: 윗마디(joint) 기준 [반지름, 높이] 위→아래, child: 아랫마디 관절, blend: 섞는 구간의 절반 길이
// 묶을 뼈는 부품마다 userData.limbBones 에 적어 두고 bindLimbs 가 제 몸 것만 찾아 묶는다. 여러 캐릭터를 조각내어 번갈아 만들 수 있어서(buildSteps),
// 모두가 함께 쓰는 목록에 모으면 먼저 끝난 캐릭터가 아직 자리가 안 잡힌 남의 다리까지 묶어 다리가 길게 늘어났다
function limb(points, segs, mat, joint, child, name, blend = 0.03) {
  // 휘려면 관절 둘레에 정점이 촘촘해야 한다: 긴 구간을 잘게 나눈다
  const dense = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [r0, y0] = points[i - 1];
    const [r1, y1] = points[i];
    const n = Math.max(1, Math.ceil(Math.abs(y1 - y0) / 0.008));
    for (let k = 1; k <= n; k++) dense.push([r0 + ((r1 - r0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  const g = lathe(dense, segs);
  const pos = g.attributes.position;
  const idx = new Uint16Array(pos.count * 4);
  const wt = new Float32Array(pos.count * 4);
  const yJ = child.position.y;
  for (let i = 0; i < pos.count; i++) {
    const k = smooth(yJ + blend, yJ - blend, pos.getY(i));
    idx[i * 4 + 1] = 1;
    wt[i * 4] = 1 - k;
    wt[i * 4 + 1] = k;
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  const m = new THREE.SkinnedMesh(g, mat);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  joint.add(m);
  m.userData.limbBones = [joint, child];
  return m;
}
// ───────────── 어깨 잇기 ─────────────
// 소매·어깨 윗부분의 둥근 마감은 어깨 관절을 감싼 반구라, 팔과 통째로 돌면 팔을 가슴 앞으로 크게 돌릴 때
// 그 둥근 면이 몸통 밖(등 쪽)으로 공처럼 드러난다. 관절 위쪽은 몸통을 따르고 아래로 내려갈수록 팔을 따르도록 섞어
// 둥근 마감은 늘 몸통 속에 머물고 소매가 몸통에서 팔로 부드럽게 늘어나며 이어지게 한다.
const ANCHOR_LO = -0.03; // 여기 아래(팔 관절 기준)는 팔 그대로
const ANCHOR_HI = 0.02; // 여기 위는 몸통 그대로
// 어깨 뼈 두 개: 자리는 팔 관절에 두고, 팔을 들어 수평(앞·가슴 쪽)에 가까워질수록 '몸 옆 방향'으로 납작하게 누른다.
// 관절이 몸통 옆 끝에 있어 팔을 앞으로 뻗으면 관절을 감싼 둥근 마감과 소매 통이 몸통 옆으로 1.5cm쯤 비어져 나와
// 공처럼 튀어나와 보인다. 누르는 방향은 팔이 뻗은 방향과 수직으로 잡아, 팔을 옆으로 벌릴 때 팔 길이가 줄지 않게 한다.
//  - 마감 뼈(spin 0): 팔과 함께 돌지 않고 몸통을 따른다 (관절 위 둥근 마감)
//  - 소매 뼈(spin 1): 팔과 함께 돈다 (어깨 쪽 소매 통·윗팔)
const CAP_SQUASH = 0.55; // 팔이 앞으로 수평일 때 옆으로 줄이는 몫
const ARM_DOWN = new THREE.Vector3();
const SQ_AXIS = new THREE.Vector3();
const SQ_M = new THREE.Matrix4();
const SQ_Q = new THREE.Quaternion();
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const CAP_TILT = 2.2; // 마감이 따라 기우는 최대 각 (만세처럼 머리 위로 든 팔까지)
function shoulderBone(arm, torso, spin, name) {
  const b = new THREE.Object3D();
  // 마감 뼈는 팔이 옆으로 벌어진 만큼(평소 A자 각도까지만) 같이 기운다: 꼿꼿이 서 있으면 마감 옆면이 수직으로 떨어지다
  // 아래 소매에서 바깥으로 다시 꺾여 어깨선이 울퉁불퉁해진다. 앞으로 뻗는 팔은 따라가지 않아 등 쪽으로 튀어나오지 않는다
  const side = Math.sign(arm.position.x);
  const REST_SQ = new THREE.Quaternion();
  b.name = name;
  b.updateMatrix = function updateShoulderBone() {
    ARM_DOWN.set(0, -1, 0).applyQuaternion(arm.quaternion);
    // 팔이 수평에 가까울수록, 그리고 옆이 아니라 앞·가슴 쪽을 향할수록 많이 누른다
    const lift = Math.min(1, Math.max(0, 1 + ARM_DOWN.y));
    const k = CAP_SQUASH * lift * lift * (3 - 2 * lift) * (1 - ARM_DOWN.x * ARM_DOWN.x);
    // 누르는 축: 몸 옆(x)에서 팔 방향 성분을 뺀 방향
    SQ_AXIS.set(1, 0, 0).addScaledVector(ARM_DOWN, -ARM_DOWN.x);
    const n2 = SQ_AXIS.lengthSq();
    // 정면에서 본 팔의 벌림 각 (앞뒤로 뻗을수록 정면 성분이 줄어 덜 기운다)
    const fan = Math.atan2(side * ARM_DOWN.x, -ARM_DOWN.y) * Math.hypot(ARM_DOWN.x, ARM_DOWN.y);
    REST_SQ.setFromAxisAngle(Z_AXIS, side * Math.max(0, Math.min(CAP_TILT, fan)));
    SQ_Q.slerpQuaternions(REST_SQ, arm.quaternion, spin);
    this.matrix.makeRotationFromQuaternion(SQ_Q);
    if (n2 > 1e-6 && k > 1e-4) {
      SQ_AXIS.divideScalar(Math.sqrt(n2));
      const { x, y, z } = SQ_AXIS;
      // 축 방향으로만 (1 - k)배: I - k·n·nᵀ
      SQ_M.set(1 - k * x * x, -k * x * y, -k * x * z, 0, -k * y * x, 1 - k * y * y, -k * y * z, 0, -k * z * x, -k * z * y, 1 - k * z * z, 0, 0, 0, 0, 1);
      this.matrix.premultiply(SQ_M);
    }
    this.matrix.setPosition(arm.position);
    this.matrixWorldNeedsUpdate = true;
  };
  torso.add(b);
  return b;
}
// 팔을 앞(가슴 쪽)으로 뻗을수록 어깨 관절을 안쪽으로 옮긴다 (사람도 팔을 앞으로 뻗으면 어깨가 몸 앞쪽으로 모인다).
// (앞뒤 자리는 동작이 정하는 값(shoulder.pz)이 있어 건드리지 않는다)
// 관절이 몸통 옆 끝에 그대로 있으면 앞으로 뻗은 팔이 몸통 옆에서 튀어나와, 뒤에서 볼 때 어깨에 공이 붙은 것처럼 보인다.
// 두 손으로 쥐는 동작은 팔 각도가 IK로 정해지므로 바로 앞 장의 팔 방향(rig.armDir)으로 정하고, 부드럽게 따라가게 한다
const SHOULDER_IN = 0.024; // 안쪽으로 옮기는 최대 거리
// amount: 동작이 정하는 배율 (fx.shoulderIn, 기본 1). 팔을 머리 위로 드는 동작은 0 으로 해 어깨가 몸통 속으로 들어가 보이지 않게
function followShoulders(rig, dt, amount = 1) {
  const a = 1 - Math.exp(-14 * dt);
  for (const s of ['R', 'L']) {
    const arm = rig[`shoulder${s}`];
    const rest = arm.userData.rest;
    if (!rest) continue;
    const d = rig.armDir?.[s] ?? new THREE.Vector3(0, -1, 0).applyQuaternion(arm.quaternion);
    const lift = Math.min(1, Math.max(0, 1 + d.y)); // 0: 내림 → 1: 수평 이상
    const fwd = Math.min(1, Math.max(0, d.z * 1.2)); // 앞을 향한 정도
    if (rig.seamHide) rig.seamHide[s === 'R' ? 'x' : 'y'] = 1 - smooth(0.3, 0.65, lift); // 팔을 들수록 어깨 이음새 외곽선을 되살린다
    const k = lift * lift * (3 - 2 * lift) * fwd * (typeof amount === 'number' ? amount : amount[s] ?? 1); // { R, L }: 팔마다 따로 (나무 쌍검: 쉬는 팔은 0)
    const st = (rig.shoulderShift ??= { R: 0, L: 0 });
    st[s] += (k - st[s]) * a;
    const side = s === 'R' ? -1 : 1;
    arm.position.x = rest.x - side * SHOULDER_IN * st[s];
  }
}
const SLEEVE_LO = -0.09; // 여기 아래(팔 관절 기준)는 소매 뼈의 영향을 받지 않는다
const SLEEVE_HI = -0.035; // 여기 위는 소매 뼈를 그대로 따른다
function anchorShoulder(arm, torso) {
  const cap = shoulderBone(arm, torso, 0, '어깨마감');
  const sleeve = shoulderBone(arm, torso, 1, '어깨소매');
  for (const c of [...arm.children]) {
    if (!c.isMesh) continue;
    const g = c.geometry;
    const pos = g.attributes.position;
    let top = -Infinity;
    for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
    if (top < SLEEVE_LO) continue; // 어깨에 닿지 않는 조각
    const capW = (i) => smooth(ANCHOR_LO, ANCHOR_HI, pos.getY(i));
    const sleeveW = (i) => (1 - capW(i)) * smooth(SLEEVE_LO, SLEEVE_HI, pos.getY(i));
    const bones = c.userData.limbBones;
    if (bones) {
      // 이미 팔꿈치에서 휘는 팔·긴소매: 세 번째·네 번째 뼈로 마감 뼈·소매 뼈를 더한다
      const idx = g.attributes.skinIndex;
      const wt = g.attributes.skinWeight;
      for (let i = 0; i < pos.count; i++) {
        const a = capW(i);
        const b = sleeveW(i);
        const rest = 1 - a - b;
        wt.setXYZW(i, wt.getX(i) * rest, wt.getY(i) * rest, a, b);
        idx.setXYZW(i, 0, 1, 2, 3);
      }
      bones.push(cap, sleeve);
      continue;
    }
    const idx = new Uint16Array(pos.count * 4);
    const wt = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const a = capW(i);
      const b = sleeveW(i);
      idx[i * 4 + 1] = 1;
      idx[i * 4 + 2] = 2;
      wt[i * 4] = 1 - a - b;
      wt[i * 4 + 1] = a;
      wt[i * 4 + 2] = b;
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
    const m = new THREE.SkinnedMesh(g, c.material);
    m.name = c.name;
    m.castShadow = c.castShadow;
    m.receiveShadow = c.receiveShadow;
    Object.assign(m.userData, c.userData);
    m.position.copy(c.position);
    m.quaternion.copy(c.quaternion);
    m.scale.copy(c.scale);
    arm.remove(c);
    arm.add(m);
    m.userData.limbBones = [arm, cap, sleeve];
  }
}

// 관절이 모두 제자리에 놓인 뒤(기본 자세) 한꺼번에 뼈에 묶는다
function bindLimbs(root) {
  root.updateWorldMatrix(true, true);
  root.traverse((m) => {
    const bones = m.userData.limbBones;
    if (!bones) return;
    delete m.userData.limbBones;
    m.bind(new THREE.Skeleton(bones), m.matrixWorld);
  });
}

// ───────────── 허리 휘기 ─────────────
// 몸통(상의와 거기 붙은 밑단 띠·지퍼·주머니 등)을 통째로 꺾지 않고, 밑단은 골반을 따르고 가슴 위는 상체를 따르도록
// 그 사이를 높이에 따라 섞는다 (뼈 두 개짜리 스키닝). 허리를 숙이거나 틀어도 배 쪽이 겹쳐 튀어나오거나 등 쪽이
// 벌어지지 않고 한 덩어리로 부드럽게 휜다.
const WAIST_LO = -0.035; // 여기 아래는 골반 그대로
const WAIST_HI = 0.135; // 여기 위는 상체 그대로 (어깨 관절보다 아래)
// 골반과 상체 사이에 "사이 뼈"를 여러 개 둔다: 각각 상체 회전의 1/6, 2/6, … 만큼만 돈다.
// 두 뼈만으로 섞으면 허리를 크게 틀 때(야구 스윙처럼 80도 넘게) 가운데 정점들이 두 회전의 평균 자리, 곧 안쪽으로 모여
// 허리가 비틀린 사탕 껍질처럼 홀쭉해진다. 사이 뼈가 적으면(가운데 하나) 굵기는 지켜도, 몸통 단면이 앞뒤로 납작해서
// 뼈와 뼈 사이 구간이 곧은 면으로 이어지고 구간 경계마다 옆선이 꺾여 각져 보인다.
// 뼈를 촘촘히 두면 한 구간에서 도는 각이 작아져 비틀림이 높이를 따라 고르게 퍼지고 옆선이 매끈하게 휜다
const WAIST_STEPS = 6; // 골반 → 상체 사이 구간 수
const REST_Q = new THREE.Quaternion();
function waistBone(hips, torso, f) {
  const b = new THREE.Object3D();
  b.name = '허리사이';
  b.updateMatrix = function updateWaistBone() {
    this.position.copy(torso.position);
    this.quaternion.slerpQuaternions(REST_Q, torso.quaternion, f);
    this.scale.set(1, 1, 1).lerp(torso.scale, f);
    THREE.Object3D.prototype.updateMatrix.call(this);
  };
  hips.add(b);
  return b;
}
// 치마 자락 뼈: 다리를 앞·뒤·옆으로 들면 그쪽 자락을 같이 들어 올린다 (골반에만 붙어 있으면 허벅지가 치마를 뚫는다)
// 자락은 엉덩이 관절보다 바깥에 있어 다리만큼 다 돌리면 뒤집혀 올라가므로 SKIRT_FOLLOW 만큼만 돈다
const SKIRT_FOLLOW = 0.7;
// 앞자락은 허리 앞(z)에서 꺾여 허벅지 위에 얹힌다: 몸 가운데를 축으로 돌면 앉을 때 밑단이 허리 위로 뒤집혀 치마 속이 보인다
// wide · len: 다리를 다 들면 허벅지를 옆까지 감싸게 이만큼 넓히고, 자락 길이는 무릎까지만 (그대로 두면 허벅지가 옆으로 뚫고 긴 치마는 앞으로 널빤지처럼 뻗는다)
const SKIRT_FRONT = { z: 0.075, follow: 0.83, wide: 0.35, len: 0.1 };
function skirtBone(hips, P, axis, pick, front, long) {
  const b = new THREE.Object3D();
  b.name = '치마자락';
  if (front) b.position.set(0, 0, front.z);
  else b.position.set(0, -0.04, 0); // 다리 관절 높이
  b.updateMatrix = function updateSkirtBone() {
    this.rotation.set(0, 0, 0);
    const turn = pick(P.hipL.rotation[axis], P.hipR.rotation[axis]);
    this.rotation[axis] = (front?.follow ?? SKIRT_FOLLOW) * turn;
    if (front) {
      const up = smooth(0.6, 1.4, -turn);
      this.scale.set(1 + front.wide * up, 1 - Math.max(0, 1 - front.len / long) * up, 1);
    }
    THREE.Object3D.prototype.updateMatrix.call(this);
  };
  hips.add(b);
  return b;
}
// 골반에서 치마 밑단까지 (치마가 없으면 0)
function hemDrop(hips) {
  return -Math.min(0, ...hips.children.filter((m) => m.name === '치마').map((m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox.min.y; }));
}
function bendWaist(root, hips, torso, P) {
  const bones = [hips];
  for (let i = 1; i < WAIST_STEPS; i++) bones.push(waistBone(hips, torso, i / WAIST_STEPS));
  bones.push(torso);
  // 앞(다리를 앞으로 = rx 음수) · 뒤 · 왼쪽(+x, hipL.rz 양수) · 오른쪽(-x, hipR.rz 음수)
  const hasSkirt = hips.children.some((m) => m.name === '치마');
  const long = hemDrop(hips);
  const skirtBones = hasSkirt ? [
    skirtBone(hips, P, 'x', (l, r) => Math.min(0, l, r), SKIRT_FRONT, long),
    skirtBone(hips, P, 'x', (l, r) => Math.max(0, l, r)),
    skirtBone(hips, P, 'z', (l) => Math.max(0, l)),
    skirtBone(hips, P, 'z', (_l, r) => Math.min(0, r)),
  ] : [];
  root.updateWorldMatrix(true, true);
  const skeleton = new THREE.Skeleton(bones);
  const skirtSkeleton = hasSkirt ? new THREE.Skeleton([...bones, ...skirtBones]) : null;
  // 바지 허리·치마도 상의와 똑같이 휘게 한다: 골반에만 붙여 두면 허리를 틀거나 숙일 때 상의 밑단만 따라 돌아
  // 그 속의 바지 허리가 상의를 뚫고 나온다 (같은 뼈·같은 비율로 휘면 둘 사이 간격이 그대로 유지된다)
  for (const c of hips.children.filter((m) => m.isMesh && (m.name === '바지허리' || m.name === '치마'))) torso.add(c);
  for (const c of [...torso.children]) {
    if (!c.isMesh) continue;
    if (c.name === '치마') c.material.side = THREE.DoubleSide; // 안쪽 면도 그린다: 안 그리면 들린 자락 속으로 바깥 윤곽선의 뒷면이 비쳐 시커멓다
    c.updateMatrix();
    const g = c.geometry.applyMatrix4(c.matrix); // 놓인 자리·기울기를 정점에 굽혀 넣고 몸통 기준으로 맞춘다
    g.computeBoundingBox();
    if (g.boundingBox.min.y >= WAIST_HI) { // 허리 위에만 있는 조각은 상체에 그대로 붙여 둔다
      g.applyMatrix4(c.matrix.clone().invert());
      continue;
    }
    const pos = g.attributes.position;
    const idx = new Uint16Array(pos.count * 4);
    const wt = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      // 0 골반 → … 사이 뼈들 … → 1 상체. 양 끝은 부드럽게 시작·마무리하고(smoothstep), 사이는 이웃한 두 뼈를 곧게 섞는다
      const k = smooth(WAIST_LO, WAIST_HI, pos.getY(i)) * WAIST_STEPS;
      const j = Math.min(WAIST_STEPS - 1, Math.floor(k));
      const w = k - j;
      idx[i * 4] = j;
      idx[i * 4 + 1] = j + 1;
      wt[i * 4] = 1 - w;
      wt[i * 4 + 1] = w;
      if (c.name === '치마') {
        // 밑으로 갈수록 자락 뼈를 따른다. 이웃한 두 자락의 몫은 합이 1 (앞자락은 넓게 잡아 허벅지 바깥쪽까지 덮는다)
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const d = smooth(-0.035, -0.115, y);
        if (d > 0) {
          const r = Math.hypot(x, z) || 1;
          const fb = z >= 0 ? 0 : 1, lr = x >= 0 ? 2 : 3, side = Math.abs(x / r) ** (z >= 0 ? 6 : 2);
          wt[i * 4] *= 1 - d; wt[i * 4 + 1] *= 1 - d;
          idx[i * 4 + 2] = bones.length + fb; wt[i * 4 + 2] = d * (1 - side);
          idx[i * 4 + 3] = bones.length + lr; wt[i * 4 + 3] = d * side;
        }
      }
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
    if (c.name === '치마') fadeLine(c, (x, y, z) => smooth(-0.09, -0.06, y) * smooth(0.02, 0.045, z)); // 앞자락이 접히는 곳: 윤곽선 뒷면이 자락 밑으로 시커멓게 비친다
    const m = new THREE.SkinnedMesh(g, c.material);
    m.name = c.name;
    m.castShadow = c.castShadow;
    m.receiveShadow = c.receiveShadow;
    Object.assign(m.userData, c.userData);
    torso.remove(c);
    torso.add(m);
    m.updateMatrixWorld(true);
    m.bind(c.name === '치마' ? skirtSkeleton : skeleton, m.matrixWorld);
  }
}

// ───────────── 모자 ─────────────
// 모자 끝선: 이마 위(front)에서 뒤통수(back)로 내려간다. 포니테일은 묶은 자리 위에서 끝난다
function hatLine(o, hat, phi) {
  const H = HATS[hat];
  if (H.line) return H.line(phi); // 후드: 묶은 머리도 그대로 감싼다
  const back = o.hair === 'pony' || o.hair === 'half' ? 0.33 : H.back;
  return PI * (H.front + (back - H.front) * smooth(1.0, 2.4, Math.abs(phi)));
}

// 고양이 탈 귀: 후드 위 양옆에 크고 도톰한 세모 귀 (끝은 살짝 둥글게, 안쪽은 연분홍)
function animalEars(g, hat, color, mat) {
  const up = V(0, 1, 0);
  const innerMat = new THREE.MeshStandardMaterial({ color: '#f9b8c6', roughness: 0.7 });
  for (const s of [-1, 1]) {
    const phi = s * 0.9, th = PI * 0.2, sc = HATS.cat.fit(th) - 0.02; // 두 귀 사이를 넉넉히 벌린다
    const n = surfNormal(phi, th, sc);
    const ear = mesh(new THREE.ConeGeometry(0.085, 0.14, 3, 1).rotateY(PI).scale(1, 1, 0.5), mat, g, '고양이귀');
    ear.position.copy(surf(phi, th, sc)).addScaledVector(n, 0.045);
    // 귀가 바깥으로 살짝 벌어지고 앞을 본다
    ear.quaternion.setFromUnitVectors(up, n.clone().lerp(up, 0.45).normalize());
    ear.rotateY(-s * 0.35);
    const inner = mesh(new THREE.ConeGeometry(0.055, 0.095, 3, 1).rotateY(PI).scale(1, 1, 0.3), innerMat, ear, '귀속');
    inner.position.set(0, -0.016, 0.02);
    inner.userData.noOutline = true;
  }
}

function buildHat(head, o, hat) {
  const g = new THREE.Group();
  g.name = '모자';
  head.add(g);
  const H = HATS[hat];
  const color = o.hatColor ?? '#2b2b33';
  const tm = (phi) => hatLine(o, hat, phi);
  if (H.hood) {
    // 후드 몸통: 끝선(얼굴 둘레)은 바깥으로 도톰하게 말린 테두리
    const knit = clothMat(clothTexture('knit', color), clothBump('knit'), { bumpScale: 2.2 });
    const fit = (phi, th) => H.fit(th) + 0.045 * smooth(tm(phi) - 0.3, tm(phi) - 0.08, th);
    mesh(shellGrid(110, 56, tm, (phi, th, t) => surf(phi, th, fit(phi, th) - 0.06 * smooth(0.97, 1, t))), knit, g, '후드');
    animalEars(g, hat, color, knit);
    return;
  }
  if (H.crown) { buildShapedHat(g, o, H, tm); return; }
  if (hat === 'beanie') {
    const knit = clothMat(clothTexture('knit', color), clothBump('knit'), { bumpScale: 2.2 });
    const CUFF = PI * 0.125; // 접어 올린 단의 폭
    // 머리를 푹 덮는 돔 + 아래쪽 접어 올린 두툼한 단
    const fit = (phi, th) => H.fit(th) + 0.03 * smooth(tm(phi) - CUFF - 0.025, tm(phi) - CUFF, th);
    mesh(shellGrid(96, 44, tm, (phi, th, t) => surf(phi, th, fit(phi, th) - 0.035 * smooth(0.965, 1, t))), knit, g, '비니');
    // 정수리 방울: 크림색 털실 공 (옷가게 진열 모양과 같게)
    const pom = mesh(ellipsoid(0.042, 0.04, 0.042, 20), clothMat(clothTexture('pom', '#fffaf2'), clothBump('knit'), { bumpScale: 3 }), g, '모자방울');
    pom.position.copy(surf(0, 0.001, H.fit(0) + 0.07));
    // 접은 단 앞면의 글자
    const t0 = tm(0) - CUFF + 0.03;
    const t1 = tm(0) - 0.04;
    const text = mesh(shellGrid(24, 6, () => 1, (phi, _th, t) => { const th = t0 + (t1 - t0) * t; return surf(phi, th, fit(phi, th) + 0.004); }, { phiMin: -0.5, phiMax: 0.5 }),
      flatMat(null, logoTexture('VILLAGE', color, '#ffffff', { w: 512, h: 160 })), g, '모자글자');
    text.userData.noOutline = true;
    text.castShadow = false;
  } else {
    const twill = clothMat(clothTexture('twill', color), clothBump('twill'));
    mesh(shellGrid(96, 40, tm, (phi, th, t) => surf(phi, th, H.fit(th) - 0.03 * smooth(0.965, 1, t))), twill, g, '볼캡');
    // 챙: 이마 끝선에서 앞으로 뻗는 얇은 반달 판 (윗면으로 나갔다가 아랫면으로 돌아오는 닫힌 모양)
    const W = 0.98;
    mesh(shellGrid(56, 14, () => 1, (phi, _th, t) => {
      const u = t < 0.5 ? t * 2 : 2 - t * 2;
      const L = 0.13 * Math.max(0, Math.cos((phi / W) * (PI / 2))) ** 0.55;
      const p = surf(phi, tm(phi), H.fit(tm(phi)) - 0.005);
      const f = V(Math.sin(phi) * 0.5, 0, Math.cos(phi)).normalize();
      return p.addScaledVector(f, L * u).add(V(0, -0.034 * u * u - (t < 0.5 ? 0 : 0.007), 0));
    }, { phiMin: -W, phiMax: W }), twill, g, '챙');
    // 꼭대기 단추
    mesh(ellipsoid(0.012, 0.006, 0.012, 16), twill, g, '모자단추').position.copy(surf(0, 0.001, H.fit(0)));
    // 앞면 사각 패치 로고
    const t0 = PI * 0.2;
    const t1 = PI * 0.325;
    const patch = mesh(shellGrid(20, 8, () => 1, (phi, _th, t) => { const th = t0 + (t1 - t0) * t; return surf(phi, th, H.fit(th) + 0.004); }, { phiMin: -0.3, phiMax: 0.3 }),
      flatMat(null, logoTexture('CV', '#ffffff', color, { w: 256, h: 176, border: true })), g, '모자패치');
    patch.userData.noOutline = true;
    patch.castShadow = false;
  }
}

// 밀짚 엮음: 가로 세 가닥 · 세로 세 가닥 칸이 번갈아 놓인 바구니 짜임 (u 는 둘레, v 는 위→아래)
function strawTexture(color) {
  return canvasTexture(`straw:${color}`, 512, 128, (g, W, H) => {
    g.fillStyle = color;
    g.fillRect(0, 0, W, H);
    const n = 48, m = 8, cw = W / n, ch = H / m;
    const lite = shade(color, 1.12), dark = shade(color, 0.72);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const x = i * cw, y = j * ch, across = (i + j) % 2 === 0;
      for (let k = 0; k < 3; k++) {
        g.fillStyle = k === 1 ? lite : color;
        if (across) g.fillRect(x, y + (k * ch) / 3, cw, ch / 3); else g.fillRect(x + (k * cw) / 3, y, cw / 3, ch);
        g.fillStyle = dark;
        if (across) g.fillRect(x, y + ((k + 1) * ch) / 3 - 0.6, cw, 0.6); else g.fillRect(x + ((k + 1) * cw) / 3 - 0.6, y, 0.6, ch);
      }
    }
  }, { res: 2 });
}

// 모자 띠 (리본): 띠 색 위아래 가장자리에 살짝 어두운 줄 (그로그랭 리본 결)
function bandTexture(color) {
  return canvasTexture(`hatband:${color}`, 64, 32, (g, W, H) => {
    g.fillStyle = color;
    g.fillRect(0, 0, W, H);
    g.fillStyle = shade(color, 0.8);
    g.fillRect(0, 0, W, 3);
    g.fillRect(0, H - 3, W, 3);
    for (let y = 5; y < H - 4; y += 3) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(0, y, W, 1); }
  });
}

// 모자 몸통이 머리(모자 안쪽 면 fit) 속으로 파고들지 않게 바깥으로 민다: 그 방향의 안쪽 면보다 gap 만큼 밖으로
function hatOutside(p, H, gap) {
  const n = p.clone().normalize();
  const R = headShape(n).length() * H.fit(Math.acos(THREE.MathUtils.clamp(n.y, -1, 1))) + gap;
  if (p.length() < R) p.setLength(R);
  return p;
}

// 옆모습으로 정한 모자 (밀짚 챙모자 · 보터 · 버킷 · 베레모 · 플로피): 몸통 + 띠 + 챙 + 리본·꼭지
function buildShapedHat(g, o, H, tm) {
  const C = H.crown, B = H.brim;
  const color = o.hatColor ?? H.color;
  const band = o.hatBand ?? H.band;
  const topY = surf(0, 0, H.fit(0)).y + C.top;
  // 방위각마다 끝선 자리(머리에 닿는 곳)와 옆모습 꺾이는 점들
  const edge = (phi) => {
    const th = tm(phi);
    const E = hatOutside(surf(phi, th, H.fit(th)), H, 0.002);
    const rE = Math.hypot(E.x, E.z);
    const Rt = rE * C.taper;
    const yw = topY - C.cy; // 옆벽 윗끝
    return { E, rE, ux: E.x / rE, uz: E.z / rE, Rt, yw, L1: Math.max(0, Rt - C.cx), L2: (PI / 4) * (C.cx + C.cy), L3: Math.hypot(rE - Rt, E.y - yw) };
  };
  // s: 0 꼭대기 가운데 → 1 끝선 (윗판 → 둥근 모서리 → 옆벽). out: 바깥으로 더 띄우기 (띠)
  const crownPoint = (phi, s, out = 0) => {
    const e = edge(phi);
    const d = s * (e.L1 + e.L2 + e.L3);
    let r, y;
    if (d < e.L1) { r = d; y = topY; } else if (d < e.L1 + e.L2) {
      const a = ((d - e.L1) / e.L2) * (PI / 2);
      r = e.L1 + C.cx * Math.sin(a);
      y = e.yw + C.cy * Math.cos(a);
    } else {
      const f = (d - e.L1 - e.L2) / Math.max(1e-6, e.L3);
      r = e.Rt + (e.rE - e.Rt) * f ** (C.bulge ?? 1);
      y = e.yw + (e.E.y - e.yw) * f;
    }
    // 플로피: 윗판 가운데가 앞뒤로 길게 눌린 골
    if (C.dent) y -= C.dent * Math.exp(-(((r * e.ux) / 0.045) ** 2)) * (1 - smooth(0.55, 1, r / e.Rt));
    const p = V(r * e.ux, y, r * e.uz);
    if (C.tilt) {
      // 베레모: 위쪽이 캐릭터 오른쪽(-x)으로 쏠리고 그쪽이 살짝 처진다
      const k = smooth(e.E.y, topY, y);
      p.x -= C.tilt * k;
      p.y -= 0.5 * C.tilt * k * Math.max(0, -p.x / e.Rt);
    }
    if (out) p.add(V(e.ux * out, 0, e.uz * out));
    return hatOutside(p, H, 0.003 + out);
  };
  // 감
  let mat;
  if (H.mat === 'straw') {
    const t = strawTexture(color);
    mat = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.6, roughness: 0.8 });
  } else if (H.mat === 'twill') {
    // 버킷햇: 띠 색이 있으면 체크무늬 (띠 색이 체크 선)
    mat = band ? clothMat(plaidTexture(color, shade(color, 0.78), band), clothBump('twill')) : clothMat(clothTexture('twill', color), clothBump('twill'));
  } else mat = clothMat(clothTexture('felt', color), clothBump('felt'), { bumpScale: 0.5, roughness: 0.95 });
  mesh(shellGrid(96, 40, () => 1, (phi, _th, t) => crownPoint(phi, t)), mat, g, '모자몸통');
  // 띠: 옆벽 아래쪽을 두르는 리본 (끝선 바로 위 → bandH 높이)
  const bandAt = (phi, h, out) => {
    const e = edge(phi);
    const s = 1 - (h / Math.max(1e-6, e.yw - e.E.y)) * (e.L3 / (e.L1 + e.L2 + e.L3));
    return crownPoint(phi, s, out);
  };
  if (band && H.bandH) {
    mesh(shellGrid(96, 6, () => 1, (phi, _th, t) => bandAt(phi, 0.004 + (1 - t) * H.bandH, 0.003)),
      new THREE.MeshStandardMaterial({ map: bandTexture(band), roughness: 0.55 }), g, '모자띠');
    if (H.bow) {
      // 띠 옆(캐릭터 왼쪽 뒤)에 납작한 나비 리본
      const phi = 1.95, p = bandAt(phi, 0.004 + H.bandH / 2, 0.006);
      const n = V(p.x, 0, p.z).normalize();
      const bow = new THREE.Group();
      bow.position.copy(p);
      bow.lookAt(p.clone().add(n));
      g.add(bow);
      const bm = new THREE.MeshStandardMaterial({ color: band, roughness: 0.55 });
      const s = H.bow;
      for (const sx of [-1, 1]) {
        const loop = mesh(ellipsoid(0.026 * s, 0.015 * s, 0.006, 20), bm, bow, '리본');
        loop.position.set(sx * 0.022 * s, 0.002, 0.002);
        loop.rotation.z = sx * 0.22;
      }
      mesh(ellipsoid(0.009 * s, 0.011 * s, 0.007, 16), bm, bow, '리본매듭').position.z = 0.004;
    }
  }
  if (C.tilt) {
    // 베레모: 끝선을 두르는 도톰한 말린 단 + 꼭대기 짧은 꼭지
    const dark = clothMat(clothTexture('felt', shade(color, 0.85)), clothBump('felt'), { bumpScale: 0.5, roughness: 0.95 });
    mesh(shellGrid(96, 8, () => 1, (phi, _th, t) => bandAt(phi, 0.002 + (1 - t) * 0.014, 0.004 * Math.sin(PI * t))), dark, g, '베레모단');
    const top = crownPoint(0, 0);
    const stem = mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.022, 12), mat, g, '꼭지');
    stem.position.copy(top).add(V(0, 0.009, 0));
    stem.rotation.z = 0.25;
    return;
  }
  // 챙: 끝선에서 바깥으로 뻗는 얇은 판 (윗면으로 나갔다가 아랫면으로 돌아오는 닫힌 모양).
  // 앞쪽은 살짝 들고 좁혀 내려다보는 카메라에서도 얼굴이 가려지지 않게
  const T = 0.006;
  // 버킷햇 챙은 둥글게 박은 박음질 줄 (체크무늬는 무늬 그대로)
  const brimMat = H.mat === 'twill' && !band
    ? clothMat(clothTexture('bucketBrim', color, { stitches: [0.6, 0.68, 0.76, 0.84] }), clothBump('bucketBrim', [0.6, 0.68, 0.76, 0.84])) : mat;
  mesh(shellGrid(120, 16, () => 1, (phi, _th, t) => {
    const u = t < 0.5 ? t * 2 : 2 - t * 2;
    const e = edge(phi);
    const front = Math.max(0, Math.cos(phi)) ** 2;
    const w = B.w * (1 - B.frontCut * front);
    const y = e.E.y - B.droop * u * u + B.lift * front * u * u + B.wave * Math.sin(phi * 3 + 0.6) * u * u - (t < 0.5 ? 0 : T);
    return V(e.E.x + e.ux * w * u, y, e.E.z + e.uz * w * u);
  }), brimMat, g, '챙');
}

// 맨발: 맨다리 통을 발끝까지 그대로 이어 한 덩어리로 만든다 (따로 붙인 발은 발목에 이음매·턱이 생긴다).
// 높이마다 단면(앞 길이·뒤 길이·반폭)을 정한다: 정강이 아래쪽부터 앞이 천천히 나와 완만한 발등이 되고,
// 바닥 가장자리는 둘레를 한 바퀴 같은 반지름으로 둥글게 깎아 옆에서 봐도 발끝이 둥글다. 바닥은 신발 밑창과 같은 높이(-0.0485)
// (높이는 발목 관절 기준)
const BARE_SOLE = -0.0485;
const BARE_FILLET = 0.01; // 바닥 둘레를 깎는 반지름
// 이 높이(정강이 아래쪽)부터 발등이 나오기 시작한다. 발목에서 급히 꺾이면 오목한 꺾임에서 외곽선 껍질이 접혀 발등에 가로줄로 비친다
const BARE_TOP = 0.012;
// base: 그 높이의 원래 굵기 (다리 통이면 다리 굵기 그대로에서 시작해 이음매가 없다)
function bareFootRing(y, base = 0.036, top = BARE_TOP) {
  const t = Math.min(1, Math.max(0, (top - y) / (top - (BARE_SOLE + BARE_FILLET))));
  const e = t * t * (3 - 2 * t);
  const s0 = Math.min(1, t / 0.8); // 발목에서 꺾이는 곳: 처음엔 살살 나오다 비탈로 이어져 각지지 않게
  const ef = (1 - Math.pow(1 - t, 1.8)) * s0 * s0 * (3 - 2 * s0); // 발 앞: 발목 바로 아래에서 낮게 시작해 완만한 비탈로 길게 나온다 (고르게 부풀면 신발처럼 두툼하다)
  const u = Math.min(1, Math.max(0, (BARE_SOLE + BARE_FILLET - y) / BARE_FILLET));
  const d = BARE_FILLET * (1 - Math.sqrt(1 - u * u)); // 바닥 둘레 둥근 깎기
  return { front: base + 0.043 * ef - d, back: base + 0.007 * e - d, half: base - 0.006 * e - d, wide: 0.012 * ef }; // half: 뒤꿈치·옆 반폭 · wide: 발 앞(발가락 뿌리)이 그만큼 더 넓다
}
// 발 단면을 놓을 높이들 (바닥 둘레 깎기는 촘촘하게)
function bareFootYs(top = BARE_TOP) {
  const ys = [];
  for (let y = top; y > BARE_SOLE + BARE_FILLET; y -= 0.004) ys.push(y);
  for (let k = 0; k <= 10; k++) ys.push(BARE_SOLE + BARE_FILLET * Math.cos((k / 10) * PI / 2));
  return ys;
}
// 정점을 발 단면 모양으로 옮긴다 (dy: 발목 관절 높이, top 아래만)
function bareFootShape(p, dy = 0, top = BARE_TOP) {
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) - dy;
    if (y > top) continue;
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
    if (r < 1e-6) continue; // 발바닥·윗단 한가운데
    const R = bareFootRing(y, r, top);
    let cx = x / r, cz = z / r;
    if (z > 0) {
      // 발 앞 단면은 둥근 네모 쪽으로: 길쭉한 타원 그대로면 위에서 볼 때 발끝이 뾰족하다 (발목 쪽은 둥근 그대로)
      const k = 2 / (2 + 1.6 * Math.min(1, Math.max(0, (R.front - R.half) / 0.03)));
      cx = Math.sign(cx) * Math.pow(Math.abs(cx), k);
      cz = Math.pow(cz, k);
    }
    // 실제 발처럼 뒤꿈치는 좁고 앞으로 갈수록 넓어진다 (옆(cz=0)에서 꺾임 없이 시작해 매끄럽게 넓어진다)
    const w = z > 0 ? cz * cz * (3 - 2 * cz) : 0;
    p.setX(i, cx * (R.half + R.wide * w));
    p.setZ(i, cz * (z > 0 ? R.front : R.back));
  }
}
// 맨다리 통에 이어 붙인 발: 발 모양으로 다듬고, 발목 둘레에서 무릎 뼈 → 발목 뼈로 섞어 발을 꺾어도 한 덩어리로 휜다
function shapeBareFoot(m, foot) {
  const g = m.geometry;
  const p = g.attributes.position;
  const dy = foot.position.y + foot.parent.position.y; // 다리(엉덩이 관절) 기준 발목 높이
  const r0 = Float32Array.from({ length: p.count }, (_, i) => Math.hypot(p.getX(i), p.getZ(i)));
  bareFootShape(p, dy);
  const idx = g.attributes.skinIndex;
  const wt = g.attributes.skinWeight;
  for (let i = 0; i < p.count; i++) {
    // 발목 아래는 발 뼈. 발목 위라도 앞으로 튀어나온 발등은 발 뼈를 따라야 발을 꺾을 때 발등이 정강이에 남아 접히지 않는다
    const out = Math.hypot(p.getX(i), p.getZ(i)) - r0[i];
    const f = Math.max(smooth(0.015, -0.015, p.getY(i) - dy), smooth(0.0, 0.012, out));
    wt.setXYZW(i, wt.getX(i) * (1 - f), wt.getY(i) * (1 - f), f, 0);
    idx.setXYZW(i, 0, 1, 2, 0);
  }
  g.computeVertexNormals();
  m.userData.limbBones.push(foot);
  m.userData.bareFoot = true;
}
// 긴바지 속 맨발: 다리는 바지 속이라 발만 따로 (윗단은 막아 외곽선 껍질 안쪽이 비치지 않게).
// 발등은 발목 높이에서 시작해 바짓단(발목 아래 0.012) 속으로 들어간다
function buildBareFoot(foot, mat) {
  const top = 0.0;
  const ys = [0.02, 0.01, ...bareFootYs(top)];
  const g = lathe([[0, ys[0]], ...ys.map((y) => [0.036 * LEG_K, y]), [0, BARE_SOLE]], 48);
  bareFootShape(g.attributes.position, 0, top);
  g.computeVertexNormals();
  mesh(g, mat, foot, '맨발');
}

// covered: 긴바지 밑단이 발목을 덮는가 (그러면 신발 발목 부분은 만들지 않는다)
// 신발 모양 (o.shoeStyle): 운동화가 기본. 옷가게에서 산 신발이 나머지를 쓴다 (shared/clothes.js)
export const SHOE_STYLES = {
  sneaker: { label: '운동화' }, boots: { label: '앵클 부츠' }, rain: { label: '장화' }, maryjane: { label: '메리제인 구두' }, sandals: { label: '샌들' },
  longboots: { label: '롱부츠' }, // 발은 앵클 부츠, 무릎 아래까지 오는 목은 buildBody 가 종아리에 붙인다
  // 구두: 로퍼(발등 가로 띠) · 옥스퍼드(앞코 덧댄 끈 구두, shoeAccent 가 있으면 투톤) · 발레 플랫(발등이 드러나는 낮은 구두 + 리본) · 첼시 부츠(옆 고무 밴드)
  loafer: { label: '로퍼' }, oxford: { label: '옥스퍼드 구두' }, flats: { label: '발레 플랫' }, chelsea: { label: '첼시 부츠' },
  // 슬리퍼: 삼선 슬리퍼(넓은 띠 + shoeAccent 세 줄) · 쪼리(엄지 사이 V 끈, shoeAccent = 끈 색) · 털 슬리퍼(shoePattern 'bunny'·'bear' 면 동물 얼굴)
  // 짧은 장화: 장화를 발목 높이로. 장화 둘 다 shoePattern 'dot'·'check'·'stripe' (shoeAccent = 무늬 색) · 'frog' (앞코에 개구리 눈)
  slide: { label: '삼선 슬리퍼' }, flipflop: { label: '쪼리' }, fluffy: { label: '털 슬리퍼' }, rainshort: { label: '짧은 장화' },
};
// 장화 무늬 그림 (한 칸을 장화 목·갑피에 여러 번 되풀이)
function shoePatternMap(pat, base, acc) {
  return canvasTexture(`shoepat:${pat}:${base}:${acc}`, 64, 64, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = acc;
    if (pat === 'dot') {
      for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { g.beginPath(); g.arc(x * w, y * h, w * 0.13, 0, PI * 2); g.fill(); }
    } else if (pat === 'stripe') g.fillRect(0, h * 0.5, w, h * 0.3);
    else { // 체크: 반투명 가로·세로 띠가 겹친 자리는 진하게
      g.globalAlpha = 0.55;
      g.fillRect(0, 0, w * 0.5, h);
      g.fillRect(0, 0, w, h * 0.5);
      g.globalAlpha = 1;
    }
  }, { repeat: pat === 'stripe' ? [1, 5] : pat === 'check' ? [8, 4] : [6, 3] });
}
const rainPattern = (o) => (['dot', 'check', 'stripe'].includes(o.shoePattern) ? o.shoePattern : null);
const rainMat = (o) => new THREE.MeshStandardMaterial({
  map: rainPattern(o) ? shoePatternMap(o.shoePattern, o.shoes, o.shoeAccent ?? '#ffffff') : aoGradient('shoe2', o.shoes, [[0, 1], [0.7, 1], [1, 0.9]]), roughness: 0.14,
});
// 부츠 윗단에 두르는 테 (limb 로 다리와 같이 휜다)
const bootRim = (r, y) => [[r - 0.002, y + 0.004], [r + 0.003, y + 0.003], [r + 0.0045, y], [r + 0.003, y - 0.003], [r - 0.002, y - 0.004]];

function buildShoe(foot, o, covered = false, shin = foot) {
  const style = SHOE_STYLES[o.shoeStyle] ? o.shoeStyle : 'sneaker';
  if (style !== 'sneaker') { buildOtherShoe(foot, o, style === 'longboots' ? 'boots' : style, covered, shin); return; }
  const upperMat = new THREE.MeshStandardMaterial({
    map: aoGradient('shoe2', o.shoes, [[0, 1], [0.7, 1], [1, 0.9]]), roughness: 0.3, // 발목 둘레를 어둡게 하지 않는다 (발목과 색이 이어지게)
  });
  const white = new THREE.MeshStandardMaterial({ color: '#f7f3ea', roughness: 0.4, bumpMap: soleBump(), bumpScale: 2 });
  // 스트릿 스니커즈 배색: 밑창 아래쪽(겉창)과 발목을 감싸는 도톰한 카라
  const point = o.shoeAccent ?? shade(o.shoes, 0.55);
  const soleMat = new THREE.MeshStandardMaterial({
    roughness: 0.45, map: canvasTexture(`sole:${point}`, 8, 64, (g, w, h) => {
      g.fillStyle = '#f7f3ea';
      g.fillRect(0, 0, w, h);
      g.fillStyle = point;
      g.fillRect(0, h * 0.6, w, h * 0.4);
    }),
  });
  // 고무 밑창
  // 갑피(타원)와 같은 윤곽을 가진 일체형 고무창: 단위 회전체를 가로·세로로 늘림
  const soleGeo = lathe([[0, 0.008], [0.86, 0.008], [0.97, 0.006], [1.0, 0.0], [0.97, -0.006], [0.86, -0.008], [0, -0.008]], 48);
  soleGeo.scale(0.0425, 1, 0.0675);
  soleGeo.computeVertexNormals();
  // 아래를 향한 법선은 옆으로 눕힌다: 외곽선 껍질이 땅 밑으로 내려가 바닥·발밑 그림자와 엇갈리며 잔선이 깨져 보이지 않게
  const sn = soleGeo.attributes.normal;
  for (let i = 0; i < sn.count; i++) {
    if (sn.getY(i) >= 0) continue;
    const h = Math.hypot(sn.getX(i), sn.getZ(i));
    if (h < 1e-3) sn.setXYZ(i, 0, 1, 0);
    else sn.setXYZ(i, sn.getX(i) / h, 0, sn.getZ(i) / h);
  }
  const sole = mesh(soleGeo, soleMat, foot, '밑창');
  sole.position.set(0, -0.04, 0.018);
  // 갑피 (발등)
  const upper = mesh(ellipsoid(0.041, 0.034, 0.065), upperMat, foot, '갑피');
  upper.position.set(0, -0.013, 0.018);
  // 앞코 (흰색)
  const toe = mesh(ellipsoid(0.033, 0.018, 0.026), white, foot, '앞코');
  toe.position.set(0, -0.021, 0.064);
  // 발목: 갑피와 같은 색·같은 재질로, 다리 굵기에서 시작해 아래로 갈수록 넓게 퍼지며 갑피 곡면 위로 완만하게 내려앉는다.
  // 색이 다른 띠나 곧게 선 통을 얹으면 신발 위에 고리를 낀 것처럼 선이 생기므로, 발등에서 발목까지 한 덩어리로 이어지게 한다
  if (!covered) {
  // 윗단은 도톰하게 말지 않고 다리 굵기에서 곧장 시작해 매끈하게 벌어진다 (말린 테두리는 발목에 울퉁불퉁한 고리처럼 보인다)
  // 발목 위로 올라오는 부분은 두지 않는다: 신발은 발등 높이에서 끝나고 그 위로는 바로 다리다 (로우탑)
  const ankleGeo = lathe([[0.0364, 0.016], [0.0385, 0.0145], [0.042, 0.011], [0.046, 0.007], [0.05, 0.003], [0.055, -0.003], [0.05, -0.012]], 32);
  // 아래로 퍼지는 자락은 좌우·뒤로는 좁혀 신발 폭(갑피 반폭 0.041)과 뒤꿈치를 넘지 않게 하고, 앞으로만 발등 쪽으로 길게 흐르게 둔다
  const ap = ankleGeo.attributes.position;
  for (let i = 0; i < ap.count; i++) {
    const k = smooth(0.042, 0.055, Math.hypot(ap.getX(i), ap.getZ(i)));
    ap.setX(i, ap.getX(i) * (1 - 0.27 * k));
    // 뒤쪽은 옆과 같이 좁혀 뒤꿈치를 곧게 감싼다 (뒤로도 퍼지면 뒤꿈치 밖으로 울퉁불퉁 튀어나온다). 앞쪽만 발등으로 흐른다
    ap.setZ(i, ap.getZ(i) * (ap.getZ(i) < 0 ? 1 - 0.27 * k : 1 + 0.15 * k));
  }
  ankleGeo.computeVertexNormals();
  const ankle = mesh(ankleGeo, new THREE.MeshStandardMaterial({ color: o.shoes, roughness: 0.3 }), foot, '발목카라');
  ankle.position.set(0, 0, -0.002);
  } // 긴바지를 입으면 바짓부리가 신발 위를 덮는다: 그 속에서 신발 발목이 비어져 나오면 밑단에 고리를 두른 것처럼 보인다
  // 신발 끈
  const laceMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 });
  for (let i = 0; i < 3; i++) {
    const lace = mesh(new THREE.CapsuleGeometry(0.0038, 0.028, 4, 8).rotateZ(PI / 2), laceMat, foot, '신발끈');
    const z = 0.026 + i * 0.013;
    const k = (z - 0.018) / 0.065;
    lace.position.set(0, -0.013 + 0.034 * Math.sqrt(1 - k * k) - 0.001, z);
    lace.rotation.x = -0.35 - i * 0.15;
  }
}

// 운동화가 아닌 신발: 운동화와 같은 고무창 윤곽 위에 갑피를 얹고, 모양마다 발목·끈·장식을 바꾼다
// covered: 긴바지 (바짓부리가 신발 위를 덮어 발목 위로 올라오는 부분은 만들지 않는다)
function buildOtherShoe(foot, o, style, covered, shin) {
  const dark = shade(o.shoes, 0.5);
  const rain = style === 'rain' || style === 'rainshort';
  const glossy = rain || style === 'maryjane';
  const dress = style === 'loafer' || style === 'oxford' || style === 'flats'; // 가죽 구두: 은은한 광
  const bare = style === 'sandals' || style === 'slide' || style === 'flipflop'; // 발등이 드러나는 신발 (갑피 = 맨발)
  // 무늬 장화: 장화 목·갑피에 무늬 그림 (무늬 색이 없으면 밝은 색)
  const pat = rain ? rainPattern(o) : null;
  const upperMat = rain ? rainMat(o) : new THREE.MeshStandardMaterial({
    map: aoGradient('shoe2', o.shoes, [[0, 1], [0.7, 1], [1, 0.9]]),
    roughness: glossy ? 0.14 : dress ? 0.26 : style === 'fluffy' ? 0.95 : 0.42,
  });
  // 갑피 높이 (반지름): 구두는 납작하게, 발레 플랫은 더 낮게, 털 슬리퍼는 도톰하게. 갑피 바닥 높이는 모두 같다
  const upH = style === 'maryjane' || style === 'loafer' ? 0.03 : style === 'oxford' ? 0.031 : style === 'flats' ? 0.025 : style === 'fluffy' ? 0.037 : 0.034;
  const plain = (c, r = 0.4) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  // 밑창: 운동화와 같은 윤곽 (샌들은 코르크빛으로 두툼하게, 구두는 얇게)
  const soleGeo = lathe([[0, 0.008], [0.86, 0.008], [0.97, 0.006], [1.0, 0.0], [0.97, -0.006], [0.86, -0.008], [0, -0.008]], 48);
  soleGeo.scale(0.0425, style === 'sandals' ? 1.4 : style === 'slide' ? 1.6 : style === 'flipflop' ? 1.0 : style === 'maryjane' ? 0.7 : style === 'flats' ? 0.6 : dress ? 0.8 : 1.1, 0.0675);
  soleGeo.computeVertexNormals();
  const sn = soleGeo.attributes.normal;
  for (let i = 0; i < sn.count; i++) {
    if (sn.getY(i) >= 0) continue;
    const h = Math.hypot(sn.getX(i), sn.getZ(i));
    if (h < 1e-3) sn.setXYZ(i, 0, 1, 0); else sn.setXYZ(i, sn.getX(i) / h, 0, sn.getZ(i) / h);
  }
  // 밑창 색: 샌들 코르크 · 슬리퍼는 신발 색 그대로(삼선은 조금 짙게) · 털 슬리퍼는 연하게
  const soleCol = style === 'sandals' ? '#d9b48a' : style === 'flipflop' ? o.shoes : style === 'slide' ? shade(o.shoes, 0.85) : style === 'fluffy' ? shade(o.shoes, 0.78) : dark;
  const sole = mesh(soleGeo, plain(soleCol, 0.5), foot, '밑창');
  sole.position.set(0, -0.04, 0.018);
  // 갑피: 샌들은 맨발(살색) · 구두는 조금 납작하게
  const upper = mesh(ellipsoid(0.041, upH, 0.065),
    bare ? plain(o.skin, 0.6) : upperMat, foot, '갑피');
  upper.position.set(0, bare || style === 'boots' || rain || style === 'chelsea' ? -0.013 : -0.047 + upH, 0.018);
  // 발등 위 z 자리의 갑피 윗면 높이
  const topAt = (z) => upper.position.y + upH * Math.sqrt(Math.max(0, 1 - ((z - 0.018) / 0.065) ** 2));
  // 발등을 가로지르는 끈 (반원 고리): z 자리 · 굵기
  // out: 갑피에서 더 띄우기 (넓은 띠 위에 얹는 줄)
  const strap = (z, r = 0.0055, mat = upperMat, out = 0) => {
    const k = (z - 0.018) / 0.065;
    const top = upH * Math.sqrt(Math.max(0, 1 - k * k));
    const g = new THREE.TorusGeometry(0.041 * Math.sqrt(Math.max(0.2, 1 - k * k)) + 0.002 + out, r, 6, 20, PI);
    g.scale(1, (top + 0.002 + out) / (0.041 * Math.sqrt(Math.max(0.2, 1 - k * k)) + 0.002 + out), 1);
    const m = mesh(g, mat, foot, '끈');
    m.position.set(0, upper.position.y, z);
    return m;
  };
  // 발목: 다리에서 신발로 매끈하게 (운동화 발목과 같은 꼴) · 색만 모양마다
  const ankle = (mat) => {
    const g = lathe([[0.0364, 0.016], [0.0385, 0.0145], [0.042, 0.011], [0.046, 0.007], [0.05, 0.003], [0.055, -0.003], [0.05, -0.012]], 32);
    const ap = g.attributes.position;
    for (let i = 0; i < ap.count; i++) {
      const k = smooth(0.042, 0.055, Math.hypot(ap.getX(i), ap.getZ(i)));
      ap.setX(i, ap.getX(i) * (1 - 0.27 * k));
      ap.setZ(i, ap.getZ(i) * (ap.getZ(i) < 0 ? 1 - 0.27 * k : 1 + 0.15 * k));
    }
    g.computeVertexNormals();
    mesh(g, mat, foot, '발목카라').position.set(0, 0, -0.002);
  };
  const skinAnkle = () => plain(o.tights ?? o.skin, 0.6); // 맨 발목 (스타킹을 신었으면 그 색)
  // 갑피 겉면 위 (x, z) 자리의 높이 (+ lift)
  const onUpper = (x, z, lift = 0) => upper.position.y + upH * Math.sqrt(Math.max(0, 1 - (x / 0.041) ** 2 - ((z - 0.018) / 0.065) ** 2)) + lift;
  if (style === 'boots' || rain || style === 'chelsea') {
    // 목: 발목에서 위로 통 (짧은 장화는 발목 위까지, 끝에 밝은 테두리) · 긴바지면 바짓부리 속이라 낮게만 · 긴 장화의 높은 목은 buildBody 가 다리에 붙인다
    const h = covered ? 0.02 : style === 'rainshort' ? 0.055 : 0.06;
    const r0 = rain ? 0.047 : 0.0435;
    mesh(lathe([[r0, 0.02], [r0 - 0.001, 0.01], [0.046, 0.004], [0.05, -0.006], [0.046, -0.014]], 32), upperMat, foot, '신발목');
    mesh(ellipsoid(r0, r0, r0, 24), upperMat, foot, '발목공'); // 발목을 꺾을 때 목과 발 사이로 살이 보이지 않게
    if (!covered) mesh(lathe([[r0 + 0.001, h], [r0 + 0.0005, h * 0.5], [0.0465, 0.004], [0.046, -0.004]], 32), upperMat, shin, '신발목');
    if (rain) {
      if (!covered) mesh(new THREE.TorusGeometry(r0, 0.004, 6, 28).rotateX(PI / 2).translate(0, h, 0), plain(pat ? o.shoes : shade(o.shoes, 1.25), 0.2), shin, '장화테');
      mesh(ellipsoid(0.034, 0.02, 0.026), plain(shade(o.shoes, 0.82), 0.14), foot, '앞코').position.set(0, -0.02, 0.064); // 둥근 앞코
      if (o.shoePattern === 'frog') {
        // 개구리 장화: 앞코 위에 볼록한 두 눈 (흰자 + 까만 눈동자) + 볼 두 점
        for (const sx of [-1, 1]) {
          const ex = sx * 0.014, ez = 0.05;
          const ey = onUpper(ex, ez, 0.006);
          mesh(ellipsoid(0.0105, 0.0105, 0.0095, 16), plain('#ffffff', 0.3), foot, '개구리눈').position.set(ex, ey, ez);
          mesh(ellipsoid(0.005, 0.0055, 0.003, 12), plain('#1e1e24', 0.2), foot, '눈동자').position.set(ex, ey + 0.001, ez + 0.0085);
          mesh(ellipsoid(0.0055, 0.0035, 0.002, 12), plain('#f28aa0', 0.6), foot, '볼').position.set(sx * 0.024, -0.018, 0.083);
        }
      }
    } else {
      mesh(ellipsoid(0.033, 0.019, 0.026), plain(shade(o.shoes, 0.8), 0.45), foot, '앞코').position.set(0, -0.02, 0.064);
      if (style === 'chelsea') {
        // 첼시 부츠: 발목 양옆의 검은 고무 밴드(아래가 좁은 세모꼴) + 뒤쪽 당김 고리
        if (!covered) {
          const gm = plain(shade(o.shoes, 0.35), 0.6);
          for (const sx of [-1, 1]) {
            const gs = mesh(new THREE.ConeGeometry(0.011, 0.04, 16).rotateZ(PI).scale(1, 1, 0.3).rotateY(PI / 2), gm, shin, '고무밴드');
            gs.position.set(sx * 0.0425, 0.03, -0.002);
          }
          const tab = mesh(new THREE.TorusGeometry(0.007, 0.0025, 6, 12, PI), plain(dark, 0.5), shin, '당김고리');
          tab.position.set(0, h - 0.002, -0.0435);
        }
      } else if (!covered) mesh(new THREE.TorusGeometry(0.044, 0.004, 6, 24).rotateX(PI / 2).translate(0, 0.03, 0), plain(dark, 0.5), shin, '부츠끈'); // 발목 띠
    }
  } else if (style === 'maryjane') {
    if (!covered) ankle(plain('#fffaf2', 0.7)); // 하얀 양말
    strap(0.03, 0.005);
    mesh(ellipsoid(0.007, 0.007, 0.005), plain('#f2c94c', 0.3), foot, '단추').position.set(0.04, -0.004, 0.03);
  } else if (style === 'loafer') {
    // 로퍼: 맨 발목 + 발등을 가로지르는 짙은 띠(새들) 와 가운데 동전 홈
    if (!covered) ankle(skinAnkle());
    // 띠는 발목(살색 카라)이 발등으로 흘러내린 자리보다 앞에 둔다: 뒤로 두면 카라 속에 묻힌다
    strap(0.046, 0.0075, plain(shade(o.shoes, 0.6), 0.3));
    mesh(ellipsoid(0.01, 0.0025, 0.004, 16), plain(shade(o.shoes, 0.35), 0.5), foot, '동전홈').position.set(0, topAt(0.046) + 0.0095, 0.046);
  } else if (style === 'oxford') {
    // 옥스퍼드: 짙은 양말 + 덧댄 앞코(투톤이면 배색) + 발등 끈 세 줄 + 뒤꿈치 덧댐
    const acc = o.shoeAccent ?? shade(o.shoes, 0.78);
    const accMat = plain(acc, 0.24);
    if (!covered) ankle(plain('#4a4d57', 0.8));
    mesh(ellipsoid(0.0345, 0.019, 0.027), accMat, foot, '앞코').position.set(0, -0.026, 0.064);
    const heel = mesh(new THREE.SphereGeometry(1, 32, 12, PI * 1.5 - 0.95, 1.9, PI * 0.42, PI * 0.5).scale(0.0418, upH * 1.02, 0.0658), accMat, foot, '뒤축');
    heel.position.copy(upper.position);
    const laceMat = plain(o.shoeAccent ? acc : shade(o.shoes, 0.55), 0.6);
    for (let i = 0; i < 3; i++) {
      const z = 0.036 + i * 0.01; // 발목 카라보다 앞 (발등)
      const lace = mesh(new THREE.CapsuleGeometry(0.0026, 0.018, 4, 8).rotateZ(PI / 2), laceMat, foot, '구두끈');
      lace.position.set(0, topAt(z) + 0.0012, z);
      lace.rotation.x = -0.3 - i * 0.12;
    }
  } else if (style === 'flats') {
    // 발레 플랫: 맨 발목 + 발등이 동그랗게 드러난 입구(살색) + 앞쪽 작은 리본
    if (!covered) ankle(skinAnkle());
    const top = mesh(ellipsoid(0.03, 0.02, 0.036), skinAnkle(), foot, '발등');
    top.position.set(0, upper.position.y + upH - 0.0165, 0.006);
    const bowMat = plain(o.shoeAccent ?? shade(o.shoes, 0.8), 0.35);
    const z = 0.047, y = topAt(z) + 0.002;
    for (const sx of [-1, 1]) {
      const loop = mesh(ellipsoid(0.009, 0.0045, 0.006, 16), bowMat, foot, '리본');
      loop.position.set(sx * 0.008, y, z);
      loop.rotation.set(-0.5, 0, sx * 0.25);
    }
    mesh(ellipsoid(0.0045, 0.004, 0.0045, 12), bowMat, foot, '리본매듭').position.set(0, y + 0.001, z);
  } else if (style === 'slide') {
    // 삼선 슬리퍼: 맨발 + 발등을 넓게 덮는 띠 하나 (앞코·뒤꿈치는 열림) + 띠 위 가로 세 줄
    if (!covered) ankle(skinAnkle());
    const band = strap(0.04, 0.0045);
    band.scale.z = 4.2;
    const lineMat = plain(o.shoeAccent ?? '#ffffff', 0.4);
    for (const dz of [-0.011, 0, 0.011]) strap(0.04 + dz, 0.0022, lineMat, 0.0038).scale.z = 1.4;
  } else if (style === 'flipflop') {
    // 쪼리: 맨발 + 엄지 사이 기둥에서 발등 양옆으로 내려가는 V 끈
    if (!covered) ankle(skinAnkle());
    const sm = plain(o.shoeAccent ?? shade(o.shoes, 0.7), 0.4);
    for (const sx of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const x = sx * 0.043 * Math.sin(t * PI * 0.5), z = 0.066 - 0.04 * t;
        pts.push(V(x, Math.max(-0.036, onUpper(x, z, 0.0025)), z));
      }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0038, 6, false), sm, foot, '쪼리끈');
    }
    mesh(ellipsoid(0.0055, 0.0045, 0.0055, 12), sm, foot, '끈매듭').position.set(0, onUpper(0, 0.066, 0.003), 0.066);
  } else if (style === 'fluffy') {
    // 털 슬리퍼: 앞이 막힌 도톰한 갑피 + 맨 발목 + 발 넣는 입구를 두른 보송한 털 테두리
    if (!covered) {
      ankle(skinAnkle());
      const fur = plain(o.shoeAccent ?? shade(o.shoes, 1.18), 0.95);
      const rim = mesh(new THREE.TorusGeometry(0.043, 0.0085, 8, 40).rotateX(PI / 2).scale(1, 1, 1.12), fur, foot, '털테두리');
      rim.position.set(0, 0.006, 0.004);
    }
    const face = o.shoePattern;
    if (face === 'bunny' || face === 'bear') {
      const eyeMat = plain('#2b2226', 0.3);
      for (const sx of [-1, 1]) {
        // 눈 (앞코 위)
        const ex = sx * 0.013, ez = 0.068;
        mesh(ellipsoid(0.0035, 0.0045, 0.0025, 12), eyeMat, foot, '슬리퍼눈').position.set(ex, onUpper(ex, ez, 0.0008), ez);
        if (face === 'bunny') {
          // 토끼: 뒤로 눕힌 긴 귀 (안쪽 분홍)
          const ear = new THREE.Group();
          ear.position.set(sx * 0.015, onUpper(sx * 0.015, 0.048, -0.002), 0.048);
          ear.rotation.set(-0.5, 0, -sx * 0.55); // 옆으로 벌려 긴바지 밑단에 가리지 않게
          foot.add(ear);
          mesh(ellipsoid(0.009, 0.026, 0.0045, 16), upperMat, ear, '토끼귀').position.y = 0.022;
          mesh(ellipsoid(0.005, 0.019, 0.002, 12), plain('#f6a5b5', 0.6), ear, '귀안').position.set(0, 0.022, 0.0035);
        } else {
          // 곰: 동그란 귀 두 개 (안쪽 짙게)
          const ex2 = sx * 0.026, ez2 = 0.042;
          const ear = mesh(ellipsoid(0.0105, 0.0105, 0.006, 16), upperMat, foot, '곰귀');
          ear.position.set(ex2, onUpper(ex2, ez2, 0.006), ez2);
          mesh(ellipsoid(0.006, 0.006, 0.002, 12), plain(shade(o.shoes, 0.7), 0.8), ear, '귀안').position.z = 0.0055;
        }
      }
      // 코: 토끼는 작은 분홍 코, 곰은 밝은 주둥이 위 까만 코
      if (face === 'bear') mesh(ellipsoid(0.013, 0.008, 0.008, 16), plain(shade(o.shoes, 1.35), 0.9), foot, '주둥이').position.set(0, onUpper(0, 0.078, -0.002), 0.078);
      mesh(ellipsoid(0.0045, 0.0032, 0.003, 12), plain(face === 'bear' ? '#2b2226' : '#f28aa0', 0.4), foot, '슬리퍼코').position.set(0, onUpper(0, 0.078, face === 'bear' ? 0.0055 : 0.001), face === 'bear' ? 0.084 : 0.079);
    }
  } else { // sandals
    if (!covered) ankle(plain(o.skin, 0.6)); // 맨 발목
    strap(0.05, 0.0065);
    strap(0.012, 0.0065);
  }
}

// ───────────── 만들기 + 표정 + 액션 ─────────────
// 프리셋은 모든 커스터마이징 키를 빠짐없이 가진다 (프리셋을 바꾸면 이전 선택이 남지 않도록)
export const PRESETS = {
  boy: {
    skin: '#ffd3b4', nose: '#ff8a62', noseStyle: 'classic', mouthStyle: 'classic', hair: 'side', hairColor: '#a65a2e', iris: '#6a4a33', lash: false, eyeStyle: 'basic',
    top: '#ffffff', bottom: 'shorts', bottomColor: '#3f5f8f', shoes: null, shoeStyle: null, // 신발 없음 = 맨발
    plaid: null, collar: null, crown: false, glasses: false, backpack: false, tail: null, // 허리에 묶는 체크셔츠는 기본에서 뺐다
    outfit: 'tee', hat: 'none', hatBand: null, shoeAccent: null,
    accent: null, print: null, pattern: null, bottomStyle: null, tights: null, shoePattern: null, glassesStyle: null, glassesColor: null, lensColor: null, hairAcc: null, hairAccColor: null, umbrella: null, umbrellaColor: null, umbrellaAccent: null, beardStyle: 'none', // 옷가게 옷 값 (없으면 기본 모습)
  },
  girl: {
    skin: '#ffd6b8', nose: '#ff8f6a', noseStyle: 'classic', mouthStyle: 'classic', hair: 'bob', hairColor: '#e4b660', iris: '#3d6fc4', lash: true, eyeStyle: 'basic',
    top: '#f28aa0', bottom: 'skirt', bottomColor: '#fff3dc', shoes: null, shoeStyle: null, plaid: null,
    collar: null, crown: true, glasses: false, backpack: false, tail: null, outfit: 'tee', hat: 'none', hatBand: null, shoeAccent: null,
    accent: null, print: null, pattern: null, bottomStyle: null, tights: null, shoePattern: null, glassesStyle: null, glassesColor: null, lensColor: null, hairAcc: null, hairAccColor: null, umbrella: null, umbrellaColor: null, umbrellaAccent: null, beardStyle: 'none',
  },
};

// 코 모양: geo가 있으면 도톰한 조각, 없으면 얼굴에 그려 넣는다 (textures.js DRAWN_NOSES)
export const NOSE_STYLES = {
  none: { label: '없음', hidden: true, geo: null }, // 옷가게 마네킹: 얼굴 없이 (그려 넣는 코도 없음)
  classic: { label: '콩 코', geo: () => ellipsoid(0.022, 0.012, 0.016) }, // 가로로 납작한 작은 타원
  bead: { label: '작은 구슬', geo: () => ellipsoid(0.013, 0.012, 0.013) },
  button: { label: '납작 단추', geo: () => ellipsoid(0.03, 0.013, 0.012) },
  big: { label: '동글 큰 코', geo: () => ellipsoid(0.028, 0.024, 0.024) },
  tri: {
    label: '세모 코',
    geo: () => {
      // 아래가 넓고 위가 뾰족한 세모: 얼굴 쪽으로 납작하게 눌러 붙인다
      const g = new THREE.ConeGeometry(0.019, 0.05, 32);
      g.scale(1, 1, 0.7);
      g.translate(0, 0.006, 0);
      return g;
    },
  },
  block: { label: '네모 코', geo: () => new RoundedBoxGeometry(0.044, 0.022, 0.02, 4, 0.008) },
  pointy: {
    label: '뾰족 코',
    geo: () => {
      const g = new THREE.ConeGeometry(0.015, 0.034, 32);
      g.rotateX(PI / 2); // 끝이 앞으로
      g.translate(0, 0, 0.01);
      return g;
    },
  },
  hook: { label: '선 코' },
};

// 표정 = 눈 두 개(캐릭터의 오른쪽, 왼쪽) + 입 + 볼터치 진하기
export const EXPRESSIONS = {
  smile: { label: '기본(미소)', eyes: ['open', 'open'], mouth: 'smile', blush: 1 },
  grin: { label: '활짝 웃음', eyes: ['happy', 'happy'], mouth: 'grin', blush: 1.35 },
  surprised: { label: '놀람', eyes: ['round', 'round'], mouth: 'o', blush: 0.8 },
  wink: { label: '윙크', eyes: ['closed', 'open'], mouth: 'smile', blush: 1.2 },
  angry: { label: '화남', eyes: ['angry', 'angry'], mouth: 'pout', blush: 1.15 },
  calm: { label: '명상', eyes: ['happy', 'happy'], mouth: 'smile', blush: 1.1, hidden: true }, // 지팡이 강타로 기를 모을 때 (액션 전용)
  ko: { label: '기절', eyes: ['closed', 'closed'], mouth: 'o', blush: 0.6, hidden: true }, // 액션 전용
  yum: { label: '냠냠', eyes: ['happy', 'happy'], mouth: 'grin', blush: 1.6, hidden: true }, // 카페에서 먹고 마실 때 (액션 전용)
  whistle: { label: '휘파람', eyes: ['open', 'open'], mouth: 'o', blush: 1.2, hidden: true }, // 사냥꾼 휘파람 (액션 전용)
  hurt: { label: '아파함', eyes: ['wince', 'wince'], mouth: 'wince', blush: 1.45, hidden: true }, // 맞았을 때 (액션 전용)
};

// 이 키가 바뀌면 얼굴·눈 텍스처를 다시 그린다
const FACE_KEYS = ['skin', 'nose', 'iris', 'lash', 'eyeStyle', 'noseStyle', 'mouthStyle', 'blushStyle', 'beardStyle', 'hairColor']; // hairColor: 수염 색

// texScale: 표정 텍스처 해상도 배율 (마을처럼 여러 명이 동시에 보일 때는 낮춰 메모리를 아낀다)
// hairSegs: 머리 곡면 해상도 (기본 720, 마을은 낮춤) · segScale: 몸 곡면 칸 수 배율 (마을은 0.5)
const BODY_LINE = 0.005; // 주민 몸 외곽선 굵기
export function createVillager(options = {}, { texScale = 1, hairSegs = 720, segScale = 1, lazy = false } = {}) { // lazy: 몸을 바로 만들지 않는다 (buildSteps 로 조각내어)
  const detail = { hairSegs };
  const o = { ...PRESETS.boy, ...options };
  const root = new THREE.Group();
  root.name = '주민';
  root.userData.rest = root.position.clone();
  // action·equipment는 읽기 전용으로 보고, 바꿀 때는 setAction / equip 을 쓴다
  const state = { action: 'idle', expression: 'smile', equipment: 'none', stone: new Set() }; // stone: 돌로 바꾼 도구·무기 종류 (shared/world.js STONE_UP)
  let baseExpression = null; // 액션이 표정을 잠깐 바꿨을 때 돌아갈 표정
  // 표정용 실시간 텍스처: 몸을 다시 만들어도 같은 텍스처를 계속 쓴다
  const E = 1024 * texScale;
  const live = { face: liveTexture(2 * E, E), eyes: [liveTexture(E, E), liveTexture(E, E)] };
  let rig = null;

  function redrawFace() {
    const e = EXPRESSIONS[state.expression] ?? EXPRESSIONS.smile;
    drawFace(live.face, o.skin, e, { mouthStyle: o.mouthStyle, noseStyle: o.noseStyle, noseColor: o.nose, blushStyle: o.blushStyle, beardStyle: o.beardStyle, beardColor: shade(String(o.hairColor ?? '#4a3426').split('/')[0], 0.9) });
    e.eyes.forEach((mode, i) => drawEye(live.eyes[i], { iris: o.iris, lash: o.lash, mode, style: o.eyeStyle }));
  }

  // 지오메트리만 버린다. 재질은 그냥 둔다: 버리면 셰이더 프로그램이 지워져 다시 만들 때 컴파일로 화면이 멈춘다 (equipment.js attachEquipment 참고)
  function clear() {
    disposeEquipment(rig); // 내려놓고 넣어 둔 도구까지
    for (const c of [...root.children]) {
      root.remove(c);
      c.traverse((x) => { if (x.isMesh) { x.geometry.dispose(); x.skeleton?.dispose(); } });
    }
  }

  // 몸을 조각내어 만든다 (next() 한 번에 한 조각). 다른 학생 몸은 장면마다 한 조각씩 (main.js buildPending), 그 밖에는 rebuild 가 한꺼번에
  // 새 몸은 따로(tmp) 만들고 다 된 뒤에 바꿔 끼운다: 만드는 동안 옛 몸이 그대로 서서 움직인다 (다른 학생 외형 바꾸기)
  function* buildSteps(face = false) {
    const tmp = new THREE.Group();
    const it = buildBody(tmp, o, live, detail);
    let r, fit = 0;
    for (;;) {
      SEG = segScale; overfit = fit; // 조각 사이에 다른 몸을 만들 수 있으니 조각마다 맞춘다
      r = it.next();
      fit = overfit;
      SEG = 1;
      if (r.done) break;
      yield;
    }
    clear();
    root.add(...tmp.children);
    rig = r.value;
    if (face) redrawFace(); // 얼굴 그림도 몸과 같은 때에
    // 외곽선 굵기를 몸 전체 고르게: 큰 부위(얼굴·몸통·다리)는 0.012, 팔은 0.0085 처럼 크기 따라 들쭉날쭉하던 것을 BODY_LINE 으로 맞춘다
    // (코·단추처럼 작은 부품은 크기에 맞춰 그보다 가늘게 · 따로 정한 부품은 그대로)
    root.traverse((m) => {
      if (!m.isMesh || m.userData.outlineWidth !== undefined) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const w = m.geometry.boundingSphere.radius * 0.12;
      m.userData.outlineWidth = w < 0.0035 ? w : BODY_LINE; // 손·귀·소맷부리·발목도 팔·몸과 같은 굵기 (다르면 이음매에서 선이 턱져 끊겨 보인다)
    });
    rig.root = root;
    attachEquipment(rig, state.equipment, state.stone.has(state.equipment));
  }
  function rebuild() { const it = buildSteps(); while (!it.next().done); }

  // 커스터마이징: 바뀐 값만 넘기면 된다. 예) set({ hair: 'pony', hairColor: '#3a2a22', glasses: true })
  function set(patch) { for (const _ of setSteps(patch)); }
  // 조각내어 바꾸기 (next() 한 번에 한 조각 · 마지막 조각에서 새 몸으로 바뀐다). 도중에 또 바꾸려면 하던 것을 버리고 새로 시작한다
  function setSteps(patch) {
    Object.assign(o, patch);
    return buildSteps(FACE_KEYS.some((k) => k in patch));
  }

  function setExpression(name) {
    baseExpression = null; // 직접 고른 표정이 우선
    state.expression = name;
    redrawFace();
    api.onChange?.();
  }

  // 돌로 바꾼 도구·무기 종류 목록: 지금 든 것이 바뀌었으면 돌 모양으로 다시 쥔다
  function setStone(list) {
    const next = new Set(list);
    if (next.size === state.stone.size && [...next].every((k) => state.stone.has(k))) return;
    state.stone = next;
    attachEquipment(rig, state.equipment, state.stone.has(state.equipment));
  }

  function equip(id) {
    state.equipment = EQUIPMENT[id] ? id : 'none';
    attachEquipment(rig, state.equipment, state.stone.has(state.equipment));
    api.onChange?.();
  }

  const player = createAnimator();

  // 액션 실행: 필요한 장비를 자동으로 쥐고, 표정이 있는 액션은 끝날 때 원래 표정으로 되돌린다
  // onHit(이름, 몇 번째 타격) · onComplete(이름) 는 일회성 액션에서 불린다
  // offset: 몇 초 지난 자리부터 이어서 재생 (공중 공격이 점프 높이를 그대로 이어받을 때)
  // 이 동작 이름으로 실제로 재생하는 동작 (나무 마법책: staffBolt → bookBolt)
  const playedAs = (name) => { const alt = EQUIPMENT[state.equipment]?.acts?.[name]; return alt && ACTIONS[alt] ? alt : name; };
  function setAction(name, onHit, onComplete, offset = 0) {
    const def = ACTIONS[name] ? ACTIONS[name] : (name = 'idle', ACTIONS.idle);
    if (def.equip && def.equip !== state.equipment && EQUIPMENT[state.equipment]?.as !== def.equip) equip(def.equip); // 기사 검(as: 목검)은 목검 동작을 해도 방패를 든 채로
    if (def.expression) {
      if (baseExpression === null) baseExpression = state.expression;
      state.expression = def.expression;
      redrawFace();
    } else if (baseExpression !== null) {
      state.expression = baseExpression;
      baseExpression = null;
      redrawFace();
    }
    state.action = name;
    // 장비가 바꿔 끼우는 동작 (나무 마법책: 지팡이 동작 → 책 동작). 부른 쪽(main.js)은 원래 이름으로 onHit·onComplete 를 받는다
    const alt = playedAs(name);
    if (alt !== name) player.play(alt, onHit && ((_n, ...a) => onHit(name, ...a)), onComplete && ((_n, ...a) => onComplete(name, ...a)), offset);
    else player.play(name, onHit, onComplete, offset);
    api.onChange?.();
  }
  player.onEnd = (_name, next) => { if (next) setAction(next); };

  let blinkT = 2 + Math.random() * 3;
  let trailOn = false; // 동작이 지금 휘두르는 궤적을 남기라고 했는가 (구간이 매번 달라지는 공중 공격용)
  let trailOnL = false; // 왼손 도구 궤적도 (쌍검 X 자: 두 칼을 함께 휘두른다)

  let wasTwo = false; // 앞 장면에 두 손 무기를 들고 있었나
  let wasGrip = false; // 앞 장면에 두 손으로 쥐고 있었나
  function update(t, dt = 1 / 60) {
    if (playedAs(state.action) !== player.action) setAction(state.action); // state.action 을 직접 바꾼 경우도 받아 줌 (장비가 바꿔 끼운 동작은 그 이름과 견준다: 다르다고 매 장면 다시 틀면 끊기고 쏘지 못한다)
    const eq = EQUIPMENT[state.equipment];
    const umbOn = !!rig.umbrella && !!state.umbrellaOpen && !eq?.left && !eq?.guard; // 우산: 왼손이 비어 있을 때만 (방패·활·책·두 손 무기는 안 든다)
    rig.umbrellaArmL = umbOn ? (name) => (UMB_ACTS.has(name) ? UMB_ARM : null) : null;
    const fx = player.update(rig, t, dt);
    trailOn = !!fx.trail;
    trailOnL = !!fx.trailL;
    followShoulders(rig, dt, fx.shoulderIn ?? EQUIPMENT[state.equipment]?.shoulderIn ?? 1); // 팔을 앞으로 뻗은 만큼 어깨를 안쪽으로 (두 손 쥐기 계산보다 먼저: 손은 옮긴 어깨에서 다시 뻗는다)
    updateEquipment(rig, root, fx, t, dt, state);
    // 덫 설치: 키트에서 꺼낸 덫을 오른손에 (반쯤 접힌 채)
    if (fx.trapHand && !rig.handTrap) {
      rig.handTrap = makeTrap(0.045);
      rig.handTrap.userData.set(0.75);
      rig.handTrap.position.set(0, -0.03, 0.01);
      rig.rightSocket.add(rig.handTrap);
    }
    if (rig.handTrap) rig.handTrap.visible = !!fx.trapHand;
    holdCharge(rig, fx); // 애로우붐: 손·화살의 폭약
    resolveArmCollision(rig, dt); // 팔이 몸·옷 속으로 들어가지 않게 (장비 IK까지 끝난 뒤)
    straightenWrists(rig); // 팔꿈치가 옮겨진 뒤에도 손목은 아래팔과 한 줄로
    const two = EQUIPMENT[state.equipment]?.twoHand != null;
    const swap = wasTwo && !two;
    const grab = two && wasTwo && rig.gripOn && !wasGrip; // 한 손에 들고 다니던 도끼·삽·낚싯대를 두 손으로 쥐기 시작한 순간 (안 섞으면 도구가 한 장면에 60도 돈다)
    const drop = two && !rig.gripOn && !!fx.armLink; // 두 손 동작을 끊고 놓는 순간 (안 섞으면 대검으로 찌르다 맞을 때 칼날이 한 장면에 65도 돈다)
    wasGrip = rig.gripOn;
    linkArms(rig, !two || grab || drop || !!rig.armLink, (two && !drop ? 0 : fx.armLink) || (swap || grab ? 0.12 : 0), dt, swap); // 두 손 무기는 쥔 자리째로 따로 섞는다 (gripEase) · 두 손 무기를 놓는 순간에도 섞는다 (왼손이 한 장면에 20cm 튀던 것)
    wasTwo = two;
    if (rig.umbrella) placeUmbrella(rig, umbOn && UMB_ACTS.has(player.action));
    if (rig.tailAcc) { // 꼬리 살랑: 서 있으면 느리게, 걸으면 발걸음처럼 크게
      const go = player.action === 'run' ? 1 : player.action === 'walk' || player.action === 'crouchWalk' ? 0.7 : 0;
      rig.tailAmp = (rig.tailAmp ?? 0) + (go - (rig.tailAmp ?? 0)) * Math.min(1, dt * 4);
      rig.tailPh = (rig.tailPh ?? 0) + dt * (2.2 + 7 * rig.tailAmp); // 서 있으면 느긋하게, 걸으면 발걸음 빠르기로
      rig.tailAcc.rotation.y = Math.sin(rig.tailPh) * (0.08 + 0.1 * rig.tailAmp); // 뿌리째 조금
      rig.tailAcc.userData.wave(rig.tailPh, 0.035 + 0.05 * rig.tailAmp, 0.006 + 0.016 * rig.tailAmp); // 나머지는 물결로 휜다
    }
    rig.armPrev = [rig.shoulderR, rig.elbowR, rig.handR].map((o) => o.quaternion.clone()); // 이 장면의 최종 오른팔 자세 (팔 붙잡기의 기준)
    for (const s of ['R', 'L']) (rig.armDir ??= {})[s] = new THREE.Vector3(0, -1, 0).applyQuaternion(rig[`shoulder${s}`].quaternion); // 다음 장의 어깨 위치에 쓴다
    // 간헐적 눈 깜빡임
    blinkT -= dt;
    let sy = 1;
    if (blinkT < 0.12) sy = Math.max(0.08, Math.abs(blinkT - 0.06) / 0.06);
    if (blinkT < 0) blinkT = 2.5 + Math.random() * 3;
    rig.eyes.scale.y = sy;
  }

  redrawFace();
  if (!lazy) rebuild();
  // onChange: 액션 종료·자동 장착 등 내부에서 상태가 바뀔 때 UI가 다시 그리도록 연결하는 자리
  // 완전히 치울 때: 몸과 이 캐릭터 전용 표정 텍스처까지 해제 (공유 캐시 텍스처는 남김)
  function dispose() {
    clear();
    live.face.dispose();
    live.eyes.forEach((t) => t.dispose());
    root.removeFromParent();
  }
  const api = { root, buildSteps, setSteps, get rig() { return rig; }, get progress() { return player.progress; }, set actSpeed(v) { player.speed = v; }, get trailOn() { return trailOn; }, get trailOnL() { return trailOnL; }, options: o, state, set, setExpression, setAction, equip, setStone, update, dispose, onChange: null };
  return api;
}
