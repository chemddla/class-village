// 시설물의 겉면: 나뭇결·판자·돌·돌담·짚·너와·기와·회벽을 건물·꾸밈·집에 입힌다. 확인 화면: buildings.html · decor.html · homes.html · 점검: surface.check.js · 설계: docs/시설물_설계.md
// 결은 작은 그림 여러 장을 한 묶음(텍스처 배열)에 담아 점마다 한 번만 읽는다. 예전에 줄눈·널줄·짚 가닥을 하나하나 도형으로 세우던 것을 대신해 삼각형이 오히려 준다
// 어느 결을 입힐지는 도형에 적은 것(userData.skin)이 먼저고, 없으면 색으로 고른다 (갈색은 나무, 잿빛은 돌, 나머지는 매끈하게) → 부품마다 따로 적을 것이 거의 없다
// 재질 없이 모양과 그림만 있는 파일: 재질은 materials.js 의 litToon · skinToon
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { anisoAt } from './villager/textures.js';

const { clamp, smoothstep } = THREE.MathUtils;
// 결의 종류: 그림 차례 · 그림 한 장이 덮는 크기 [u 쪽, v 쪽] (m)
// u 는 나뭇결이 흐르는 쪽(긴 쪽), v 는 그 옆. 벽·지붕 결(wall·ashlar·thatch·shake·tile)은 u 가 가로, v 가 위쪽
export const SKINS = {
  wood: [1.3, 0.65], plank: [1.5, 0.9], stone: [1.0, 1.0], wall: [1.7, 1.7], ashlar: [1.6, 1.28],
  thatch: [1.1, 1.1], shake: [1.6, 1.6], tile: [1.5, 1.5], plaster: [1.9, 1.9], end: [1, 1],
};
const NAMES = Object.keys(SKINS);
const CODE = 64; // uv 가로 = 종류 번호 × 64 + 결 자리. 0~63 이면 결 없음 (다른 재질로 그린 도형과 섞여도 탈이 없다)

// ── 색으로 결 고르기 ─────────────────────────────────────
// 갈색·잿빛이지만 나무·돌이 아닌 것, 색만으로는 헷갈리는 것
const BY_COLOR = new Map([
  ...[0xcdae68, 0xb39450, 0xc2a35e, 0xd9b35a, 0xc49a45, 0xe8c86a, 0xe6c56a, 0xc9a24a].map((c) => [c, 'thatch']), // 짚
  ...[0xc97a4f, 0xb2683f, 0xc8714a, 0xf4f0e6, 0xd9d2c2, 0xeadcc0, 0xcdbb98].map((c) => [c, 'plaster']), // 흙 화분 · 대리석
  ...[0xeee4d0, 0xfaf6ee].map((c) => [c, 'wood']), // 자작나무 · 흰 칠 난간
  ...[0xc8913a, 0xa8742a, 0xd9a92e, 0xa77c4a, 0x9aa3ad, 0x7d858e, 0x8a8f98, 0xb8bcc4, 0xd8d8dc, 0xc9d1d8, 0xc0c8d0, 0xaeb6c0, 0x3e3e46, 0x4b4b55, 0x6a6a74, 0x5a5550, // 쇠·구리·놋쇠
    0x2e2a28, 0x3a2a22, 0x4a3a30, 0x3a3430, 0x7a5236, 0x6b4a30, 0x7a4a2a, 0x6b4a2e, 0xd9c08a, 0xead9b4, 0xcdb48a].map((c) => [c, null]), // 숯·흙·가죽·자루·밧줄
]);
const hsl = { h: 0, s: 0, l: 0 }, tmp = new THREE.Color();
export function skinOf(hex) {
  if (BY_COLOR.has(hex)) return BY_COLOR.get(hex);
  tmp.setHex(hex).getHSL(hsl, THREE.SRGBColorSpace);
  const h = hsl.h * 360;
  if (h >= 13 && h <= 41 && hsl.s >= 0.17 && hsl.s <= 0.72 && hsl.l >= 0.14 && hsl.l <= 0.82) return 'wood';
  if (hsl.s < 0.17 && hsl.l > 0.3 && hsl.l < 0.84) return 'stone';
  return null;
}

// ── 결 자리 (uv) ─────────────────────────────────────────
const hash = (a, b, c = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };
// 도형이 제 자리에서 돌고 옮겨진 뒤라도, 상자·기둥은 처음 그림 자리(uv 0~1)에 처음 크기를 곱하면 나뭇결이 늘 긴 쪽을 따라 흐른다
// 돌려주는 값: 꼭짓점마다 [u(m), v(m)] 와 잘린 면인지
function metres(g, skin) {
  const n = g.attributes.position.count, uv = g.attributes.uv, P = g.parameters, out = new Float32Array(n * 2), cut = new Uint8Array(n);
  const flow = skin === 'wood' || skin === 'plank'; // 결이 긴 쪽을 따라가는 것
  if (g.userData.flat) { // 결 자리를 이미 m 로 적어 둔 도형 (roofSlope 등)
    for (let i = 0; i < n * 2; i++) out[i] = uv.array[i];
  } else if (uv && g.type === 'BoxGeometry' && n === 24) {
    const { width: w, height: h, depth: d } = P;
    [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([a, b], f) => {
      // 나무: 면의 두 변 가운데 상자에서 가장 긴 변 쪽으로 결이 흐른다 (plank 는 널을 세우므로 높이 쪽)
      const turn = skin === 'plank' ? f !== 2 && f !== 3 && !g.userData.lie : flow && b > a; // lie: 널을 눕혀 댄 것 (나무 상자)
      for (let i = f * 4; i < f * 4 + 4; i++) {
        const x = uv.getX(i) * a, y = uv.getY(i) * b;
        out[i * 2] = turn ? y : x; out[i * 2 + 1] = turn ? x : y;
      }
      if (flow && skin === 'wood' && Math.max(a, b) < Math.max(w, h, d) * 0.55 && Math.min(w, h, d) > 0.07) cut.fill(1, f * 4, f * 4 + 4); // 굵은 각목의 끝: 나이테
    });
  } else if (uv && (g.type === 'CylinderGeometry' || g.type === 'ConeGeometry')) {
    const r = Math.max(P.radiusBottom ?? P.radius, P.radiusTop ?? 0), h = P.height, body = (P.radialSegments + 1) * (P.heightSegments + 1), round = r * P.thetaLength;
    for (let i = 0; i < n; i++) {
      if (i < body) { const a = uv.getX(i) * round, y = uv.getY(i) * h; out[i * 2] = flow ? y : a; out[i * 2 + 1] = flow ? a : y; }
      else { out[i * 2] = uv.getX(i) * (flow ? 1 : r * 2); out[i * 2 + 1] = uv.getY(i) * (flow ? 1 : r * 2); if (flow && r > 0.045) cut[i] = 1; }
    }
  } else { // 나머지(돌덩이·세모 판 등): 면이 보는 쪽에서 곧게 비춘다
    const p = g.attributes.position, nn = g.attributes.normal, x0 = p.getX(0), y0 = p.getY(0), z0 = p.getZ(0); // 도형 안에서 잰 자리로: 먼 지역은 x 와 z 가 수백 m 차이 나서 그대로 쓰면 결 자리(0~63)를 넘는다
    for (let t = 0; t + 2 < n; t += 3) {
      let x = 0, y = 0, z = 0;
      for (let k = t; k < t + 3; k++) { x += nn.getX(k); y += nn.getY(k); z += nn.getZ(k); }
      x = Math.abs(x); y = Math.abs(y); z = Math.abs(z);
      for (let k = t; k < t + 3; k++) {
        const a = y > x && y > z ? p.getX(k) - x0 : x > z ? p.getZ(k) - z0 : p.getX(k) - x0, b = y > x && y > z ? p.getZ(k) - z0 : p.getY(k) - y0;
        out[k * 2] = skin === 'plank' ? b : a; out[k * 2 + 1] = skin === 'plank' ? a : b;
      }
    }
  }
  return { out, cut };
}

// 도형 하나에 결 자리를 적고 번호 없는 삼각형으로 푼다. tone: 부품마다 밝기를 조금씩 다르게 (같은 색 통나무·돌이 도장 찍은 듯 보이지 않게)
function skinned(g) {
  const data = g.userData, c = g.attributes.color, hex = tmp.setRGB(c.getX(0), c.getY(0), c.getZ(0)).getHex();
  const skin = data.skin !== undefined ? data.skin : skinOf(hex);
  const boxy = g.type === 'BoxGeometry' || g.type === 'CylinderGeometry' || g.type === 'ConeGeometry' || data.flat;
  if (!boxy && g.index) { g = g.toNonIndexed(); g.userData = data; }
  const n = g.attributes.position.count, uv = new Float32Array(n * 2);
  if (skin) {
    const { out, cut } = metres(g, skin), P = g.attributes.position, col = g.attributes.color;
    const sx = Math.round((P.getX(0) + P.getX(n - 1)) * 50), sy = Math.round((P.getY(0) + P.getY(n - 1)) * 50), sz = Math.round((P.getZ(0) + P.getZ(n - 1)) * 50);
    const fix = data.flat || skin === 'wall' || skin === 'ashlar'; // 벽·지붕은 이웃 판과 결이 이어지게 자리를 흩지 않는다
    const du = fix ? 0 : hash(sx, sy, sz), dv = fix ? 0 : hash(sz, sx, sy), tone = data.even || fix ? 1 : 0.92 + hash(sy, sz, sx) * 0.15;
    const [tu, tv] = SKINS[skin], k = (NAMES.indexOf(skin) + 1) * CODE, kEnd = (NAMES.indexOf('end') + 1) * CODE;
    let lo = Infinity;
    for (let i = 0; i < n; i++) if (!cut[i]) lo = Math.min(lo, out[i * 2] / tu);
    lo = Math.floor(lo + du) - 8; // 결 자리가 0~63 안에 들게 (그림은 1마다 되풀이되니 정수만큼 옮겨도 같다)
    for (let i = 0; i < n; i++) {
      if (cut[i]) { uv[i * 2] = kEnd + 8 + clamp(out[i * 2], 0, 1) * 0.98 + 0.01; uv[i * 2 + 1] = clamp(out[i * 2 + 1], 0, 1) * 0.98 + 0.01; }
      else { uv[i * 2] = k + Math.min(out[i * 2] / tu + du - lo, CODE - 1); uv[i * 2 + 1] = out[i * 2 + 1] / tv + dv; }
      if (tone !== 1) col.setXYZ(i, col.getX(i) * tone, col.getY(i) * tone, col.getZ(i) * tone);
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g.index ? g.toNonIndexed() : g;
}
// 색칠한 조각들을 한 도형으로: 조각마다 결을 골라 입힌다 (litToon·skinToon 으로 그린다)
export const mergeSkinned = (parts) => mergeGeometries(parts.map(skinned));
// 결을 정해 준다 (색으로 고르지 않고). null 이면 매끈하게
export const wear = (g, skin) => { g.userData.skin = skin; return g; };

// ── 자연스러운 부품 ──────────────────────────────────────
const setColor = (g, c, from = 0, to = g.attributes.position.count) => {
  tmp.set(c);
  const a = g.attributes.color ?? g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)).attributes.color;
  for (let i = from; i < to; i++) a.setXYZ(i, tmp.r, tmp.g, tmp.b);
  return g;
};
// 통나무: 밑동 쪽이 조금 굵고 저마다 굵기가 다르다. 양 끝은 밝은 나이테 (예전처럼 끝에 원판을 따로 붙이지 않는다). 가운데가 원점, 세로(y)로 선다
// seed: 통나무마다 다른 굵기 · end: 끝 색 · seg: 둘레 칸 수 · taper: 밑동이 굵은 정도 (0 이면 곧아서 다음 토막과 이어진다)
export function logGeometry(r, len, color, { seed = 0, end = 0xe3b87f, seg = 8, taper = 0.12 } = {}) {
  const k = 0.95 + hash(seed, 3) * 0.1, t = (hash(seed, 7) - 0.5) * taper;
  const g = new THREE.CylinderGeometry(r * k * (1 - t), r * k * (1 + t), len, seg), body = (seg + 1) * 2;
  g.rotateY(hash(seed, 11) * 0.7);
  return wear(setColor(setColor(g, color, 0, body), end, body), 'wood');
}
// 다듬은 돌 토막: 윗면이 조금 좁고 모서리마다 어긋나, 손으로 깎아 앉힌 것처럼 보인다. 삼각형은 상자와 같다 (바닥 가운데가 원점)
export function hewn(w, h, d, color, seed = 0, slack = 0.12) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const sx = Math.sign(p.getX(i)), sy = Math.sign(p.getY(i)), sz = Math.sign(p.getZ(i));
    const j = (k) => (hash(sx + seed * 3.1, sy * 2 + sz * 5, k) - 0.5) * slack, tuck = sy > 0 ? 1 - slack * 0.75 : 1;
    p.setXYZ(i, sx * (w / 2) * tuck * (1 + j(1)), sy * (h / 2) * (1 + j(2) * (sy > 0 ? 1 : 0)) + h / 2, sz * (d / 2) * tuck * (1 + j(3)));
  }
  g.computeVertexNormals();
  return wear(setColor(g, color), 'stone');
}
// 지붕 한 비탈: 처마 [z, y] 에서 용마루 [z, y] 로 오르는 두툼한 판 (x 쪽으로 너비 W). 처마 끝이 들쭉날쭉하고 양 끝이 아주 조금 들려, 자로 그은 판처럼 보이지 않는다
// thick: 두께 · skin: 'thatch'·'shake'·'tile' · rag: 처마가 들쭉날쭉한 정도 (m) · sag: 양 끝이 들리는 높이 (m, 가운데를 내리면 벽이 지붕을 뚫고 나온다) · moss: 처마 쪽에 앉는 이끼 0~1 · dark: 밑면 색
// trim: [처마 너비, 용마루 너비] 비율 (모임지붕처럼 위로 갈수록 좁아지는 것)
export function roofSlope(W, [z0, y0], [z1, y1], color, { thick = 0.16, skin = 'shake', rag = 0.04, sag = 0.04, moss = 0.25, dark = 0x4a3526, trim = [1, 1], seed = 0 } = {}) {
  const nx = clamp(Math.round(W / 0.75), 3, 14), ny = 3, L = Math.hypot(z1 - z0, y1 - y0), dz = (z1 - z0) / L, dy = (y1 - y0) / L;
  let nz = -dy, nY = dz; // 비탈에서 하늘 쪽으로 선 방향
  if (nY < 0) { nz = -nz; nY = -nY; }
  const pos = [], uv = [], col = [], idx = [], base = new THREE.Color(color), low = new THREE.Color(dark), green = new THREE.Color(0x77884a), c = new THREE.Color();
  const put = (x, z, y, u, v, tint) => { pos.push(x, y, z); uv.push(u, v); col.push(tint.r, tint.g, tint.b); return pos.length / 3 - 1; };
  const at = (i, j, lift) => { // i 가로 · j 세로 (0 처마) · lift 판 위로
    const f = i / nx, t = j / ny, half = (W / 2) * (trim[0] + (trim[1] - trim[0]) * t), x = (f * 2 - 1) * half;
    const out = j ? 0 : (hash(i, seed, 5) - 0.5) * 2 * rag, rise = trim[1] < 1 ? 0 : sag * (f * 2 - 1) ** 2, s = L * t - out;
    return [x, z0 + dz * s + nz * lift, y0 + dy * s + nY * lift + rise];
  };
  const face = (a, b, d, e) => idx.push(a, b, d, b, e, d); // a b (아래 왼·오) / d e (위 왼·오)
  const flip = dz > 0; // 뒤쪽 비탈은 도는 방향이 거꾸로
  const quad = (a, b, d, e) => (flip ? face(b, a, e, d) : face(a, b, d, e));
  const top = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const [x, z, y] = at(i, j, thick / 2), t = j / ny, m = moss * smoothstep(1 - t, 0.35, 1) * (0.3 + hash(i, j, seed + 9) * 0.9);
    c.copy(base).multiplyScalar(0.93 + hash(i, j, seed) * 0.12 + t * 0.03).lerp(green, clamp(m, 0, 0.5));
    top.push(put(x, z, y, x + W / 2 + seed * 0.37, L * t, c));
  }
  const T = (i, j) => top[j * (nx + 1) + i];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) quad(T(i, j), T(i + 1, j), T(i, j + 1), T(i + 1, j + 1));
  // 처마 앞 두께 · 양옆 두께 · 밑면
  c.copy(base).lerp(low, 0.45);
  const edge = [];
  for (let i = 0; i <= nx; i++) { const a = at(i, 0, thick / 2), b = at(i, 0, -thick / 2); edge.push(put(...a, a[0] + W / 2, 0.1, c), put(...b, b[0] + W / 2, 0, c)); }
  for (let i = 0; i < nx; i++) quad(edge[i * 2 + 1], edge[i * 2 + 3], edge[i * 2], edge[i * 2 + 2]);
  for (const i of [0, nx]) {
    const s = [];
    for (let j = 0; j <= ny; j++) { const a = at(i, j, thick / 2), b = at(i, j, -thick / 2); s.push(put(...a, (L * j) / ny, 0.1, c), put(...b, (L * j) / ny, 0, c)); }
    for (let j = 0; j < ny; j++) { if (i) quad(s[j * 2 + 1], s[j * 2 + 3], s[j * 2], s[j * 2 + 2]); else quad(s[j * 2 + 3], s[j * 2 + 1], s[j * 2 + 2], s[j * 2]); }
  }
  const under = [[0, 0], [nx, 0], [0, ny], [nx, ny]].map(([i, j]) => { const a = at(i, j, -thick / 2); return put(...a, a[0] + W / 2, (L * j) / ny, low); });
  quad(under[1], under[0], under[3], under[2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData = { skin, flat: true };
  return g;
}
// 비탈의 가로 끝을 바라보는 방향이 바뀌지 않게, roofSlope 는 늘 앞(+z)·뒤(-z) 처마만 만든다. 옆을 보는 지붕은 부르는 쪽에서 돌린다 (build.js moved)

// ── 그림 ────────────────────────────────────────────────
const N = 256;
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const grey = (v, a = 1) => { const k = Math.round(255 * clamp(v, 0, 1)); return `rgba(${k},${k},${k},${a})`; };
// 회색 그림 한 칸. put(x, y, r, 그리기): 가장자리에 걸치면 맞은편에도 그려 이음매가 없다. level: 평균을 가운데로 (멀리서 그림이 뭉개져도 제 색이 남는다)
function layer(fill, draw, level = true) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = grey(fill); g.fillRect(0, 0, N, N);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const put = (x, y, rx, ry, fn) => {
    for (const ox of [0, ...(x < rx ? [N] : []), ...(x > N - rx ? [-N] : [])]) for (const oy of [0, ...(y < ry ? [N] : []), ...(y > N - ry ? [-N] : [])]) { g.save(); g.translate(x + ox, y + oy); fn(g); g.restore(); }
  };
  draw(g, put);
  const px = g.getImageData(0, 0, N, N).data, out = new Float32Array(N * N);
  let sum = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) sum += out[(N - 1 - y) * N + x] = px[(y * N + x) * 4] / 255; // 그림 위쪽이 v 위쪽
  const shift = level ? 0.5 - sum / out.length : 0;
  for (let i = 0; i < out.length; i++) out[i] += shift;
  return out;
}
// 가장자리로 갈수록 옅어지는 얼룩
function blots(g, put, rand, many, lo, hi, k, sx = 1, sy = 1) {
  const inks = [0, 255].map((v) => { const ink = g.createRadialGradient(0, 0, 0, 0, 0, 1); ink.addColorStop(0, `rgba(${v},${v},${v},${k})`); ink.addColorStop(1, `rgba(${v},${v},${v},0)`); return ink; });
  for (let i = 0; i < many; i++) { const r = lo + rand() * (hi - lo), ink = inks[i % 2]; put(rand() * N, rand() * N, r * sx, r * sy, () => { g.scale(r * sx, r * sy); g.fillStyle = ink; g.fillRect(-1, -1, 2, 2); }); }
}
// 가로로 흐르는 나뭇결: 가는 줄 여럿 + 끝이 가늘어지는 금 + 옹이. band: 이 높이 안에서만 (판자 한 장)
function fibres(g, put, rand, y0, h, { lines = 90, cracks = 5, knots = 2 } = {}) {
  for (let i = 0; i < lines; i++) {
    const len = 30 + rand() * 120, y = y0 + rand() * h, w = 0.5 + rand() * 1.3, v = rand() < 0.6 ? 0 : 1, a = 0.06 + rand() * 0.15, b = (rand() - 0.5) * 5;
    put(rand() * N, y, len, 6, () => { g.strokeStyle = grey(v, a); g.lineWidth = w; g.beginPath(); g.moveTo(-len / 2, 0); g.bezierCurveTo(-len / 6, b, len / 6, -b, len / 2, b * 0.3); g.stroke(); });
  }
  for (let i = 0; i < cracks; i++) {
    const len = 30 + rand() * 80, y = y0 + h * (0.12 + rand() * 0.76), w = 1 + rand() * 1.3, b = (rand() - 0.5) * 4;
    put(rand() * N, y, len, 6, () => {
      g.fillStyle = grey(0, 0.5); g.beginPath(); g.moveTo(-len / 2, 0); g.quadraticCurveTo(0, b - w, len / 2, 0); g.quadraticCurveTo(0, b + w, -len / 2, 0); g.fill();
      g.strokeStyle = grey(1, 0.16); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-len / 2, 1.4); g.quadraticCurveTo(0, b + w + 1.4, len / 2, 1.4); g.stroke();
    });
  }
  for (let i = 0; i < knots; i++) {
    const r = Math.min(h * 0.2, 4 + rand() * 4), y = y0 + h * (0.3 + rand() * 0.4);
    put(rand() * N, y, r * 7, r * 3, () => {
      for (let k = 4; k >= 1; k--) { g.strokeStyle = grey(0, 0.1 + (4 - k) * 0.05); g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, r * (0.6 + k * 0.75), r * (0.4 + k * 0.3), 0, 0, 6.3); g.stroke(); }
      g.fillStyle = grey(0.18, 0.75); g.beginPath(); g.ellipse(0, 0, r, r * 0.7, 0.2, 0, 6.3); g.fill();
      g.fillStyle = grey(0.5, 0.35); g.beginPath(); g.ellipse(-r * 0.2, -r * 0.15, r * 0.45, r * 0.3, 0, 0, 6.3); g.fill();
    });
  }
}
const specks = (g, put, rand, many, k) => { for (let i = 0; i < many; i++) { const r = 0.5 + rand() * 1.1; g.fillStyle = grey(rand() < 0.55 ? 0 : 1, k * (0.5 + rand() * 0.5)); put(rand() * N, rand() * N, 2, 2, () => { g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill(); }); } };
// 돌 한 덩이: 모서리가 둥글고 어긋난 네모 + 왼쪽 위는 볕, 오른쪽 아래는 그늘
function block(g, rand, w, h, tone, soft) {
  const j = () => (rand() - 0.5) * soft, r = Math.min(w, h) * (0.12 + rand() * 0.16);
  const P = [[-w / 2 + j(), -h / 2 + j()], [w / 2 + j(), -h / 2 + j()], [w / 2 + j(), h / 2 + j()], [-w / 2 + j(), h / 2 + j()]];
  const path = () => { g.beginPath(); g.moveTo((P[3][0] + P[0][0]) / 2, (P[3][1] + P[0][1]) / 2); for (let k = 0; k < 4; k++) { const a = P[k], b = P[(k + 1) % 4]; g.arcTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r); g.lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.closePath(); };
  g.fillStyle = grey(tone); path(); g.fill();
  g.save(); path(); g.clip();
  g.lineWidth = 4.5; g.strokeStyle = grey(1, 0.24); g.beginPath(); g.moveTo(P[3][0], P[3][1]); g.lineTo(P[0][0], P[0][1]); g.lineTo(P[1][0], P[1][1]); g.stroke();
  g.strokeStyle = grey(0, 0.26); g.beginPath(); g.moveTo(P[1][0], P[1][1]); g.lineTo(P[2][0], P[2][1]); g.lineTo(P[3][0], P[3][1]); g.stroke();
  for (let k = 0; k < 7; k++) { g.fillStyle = grey(rand() < 0.5 ? 0 : 1, 0.07); g.beginPath(); g.ellipse((rand() - 0.5) * w, (rand() - 0.5) * h, 4 + rand() * w * 0.3, 3 + rand() * h * 0.3, rand() * 3, 0, 6.3); g.fill(); }
  g.restore();
}
// 한 줄을 들쭉날쭉한 너비로 나눈다 (합이 N)
const split = (rand, lo, hi) => { const out = []; let left = N; while (left > hi * 1.5) { const w = lo + rand() * (hi - lo); out.push(w); left -= w; } if (left > hi) out.push(left / 2, left / 2); else out.push(left); return out; };
const masonry = (rand, rows, lo, hi, gap, mortar, soft) => layer(mortar, (g, put) => {
  let y = 0;
  for (const h of rows) {
    let x = rand() * N;
    for (const w of split(rand, lo, hi)) { const tone = 0.44 + rand() * 0.2; const cx = (x + w / 2) % N, keep = rand(); put(cx, y + h / 2, w, h, () => block(g, rng(Math.round(keep * 1e6)), w - gap, h - gap, tone, soft)); x += w; }
    y += h;
  }
  specks(g, put, rand, 900, 0.13);
});
// 비탈을 덮는 겹: 아래 줄부터 그려 위 줄이 덮는다. 줄 끝 밑에는 그늘이 진다
const courses = (rand, rows, one) => layer(0.4, (g, put) => { for (let r = rows - 1; r >= 0; r--) one(g, put, (r + 1) * (N / rows), N / rows, r); });

const DRAW = {
  wood: (rand) => layer(0.5, (g, put) => { blots(g, put, rand, 50, 14, 50, 0.12, 2.2, 0.5); fibres(g, put, rand, 0, N, { lines: 300, cracks: 13, knots: 4 }); }),
  plank: (rand) => layer(0.5, (g, put) => {
    const n = 5, h = N / n;
    for (let k = 0; k < n; k++) {
      g.fillStyle = grey(0.44 + rand() * 0.14); g.fillRect(0, k * h, N, h + 1);
      fibres(g, put, rand, k * h + 4, h - 8, { lines: 46, cracks: 2, knots: 1 });
    }
    for (let k = 0; k < n; k++) { g.fillStyle = grey(0, 0.62); g.fillRect(0, k * h - 1.3, N, 2.8); g.fillStyle = grey(1, 0.2); g.fillRect(0, k * h + 1.5, N, 1.6); }
  }),
  stone: (rand) => layer(0.5, (g, put) => {
    blots(g, put, rand, 90, 10, 46, 0.13); specks(g, put, rand, 1300, 0.2);
    for (let i = 0; i < 26; i++) { const r = 2 + rand() * 5; put(rand() * N, rand() * N, r + 2, r + 2, () => { g.fillStyle = grey(0, 0.17); g.beginPath(); g.ellipse(0, 0, r, r * 0.7, 0.4, 0, 6.3); g.fill(); g.fillStyle = grey(1, 0.15); g.beginPath(); g.ellipse(r * 0.25, r * 0.3, r * 0.75, r * 0.45, 0.4, 0, 6.3); g.fill(); }); }
    for (let i = 0; i < 4; i++) { let a = rand() * 6.3, x = 0, y = 0; const pts = [[0, 0]]; for (let k = 0; k < 7; k++) { a += (rand() - 0.5) * 1.1; x += Math.cos(a) * 11; y += Math.sin(a) * 11; pts.push([x, y]); } put(rand() * N, rand() * N, 80, 80, () => { for (let k = 0; k < 7; k++) { g.strokeStyle = grey(0, 0.42); g.lineWidth = 1.7 * (1 - k / 8); g.beginPath(); g.moveTo(...pts[k]); g.lineTo(...pts[k + 1]); g.stroke(); } }); }
  }),
  wall: (rand) => masonry(rand, [44, 34, 50, 38, 48, 42], 34, 84, 5, 0.27, 7),
  ashlar: (rand) => masonry(rand, [64, 64, 64, 64], 80, 110, 2.4, 0.33, 1.2),
  thatch: (rand) => courses(rand, 3, (g, put, y, h) => {
    for (let x = 0; x < N; x += 2) put(x, y + 2, 4, h, () => { g.fillStyle = grey(0, 0.1); g.fillRect(-2, -2, 5, 9 + rand() * 7); }); // 아래 겹에 지는 그늘
    for (let i = 0; i < 420; i++) {
      const len = h * (0.75 + rand() * 0.6), end = y + (rand() - 0.5) * 13, lean = (rand() - 0.5) * 7, v = 0.32 + rand() * 0.36;
      put(rand() * N, end, 10, len, () => { const ink = g.createLinearGradient(0, -len, 0, 0); ink.addColorStop(0, grey(v - 0.12, 0)); ink.addColorStop(0.35, grey(v - 0.05, 0.9)); ink.addColorStop(1, grey(v + 0.12)); g.strokeStyle = ink; g.lineWidth = 1 + rand() * 1.3; g.beginPath(); g.moveTo(lean, -len); g.lineTo(0, 0); g.stroke(); });
    }
  }),
  shake: (rand) => courses(rand, 5, (g, put, y, h) => {
    let x = rand() * N;
    for (const w of split(rand, 20, 44)) {
      const end = (rand() - 0.5) * 7, tone = 0.4 + rand() * 0.22, lines = Array.from({ length: 6 }, () => [(rand() - 0.5) * w, rand() * 0.16, rand() < 0.65 ? 0 : 1]), tilt = (rand() - 0.5) * 3;
      put((x + w / 2) % N, y, w, h * 1.3, () => {
        g.fillStyle = grey(0, 0.3); g.fillRect(-w / 2, end, w, 6); g.fillStyle = grey(0, 0.18); g.fillRect(-w / 2, end + 5, w, 4);
        g.fillStyle = grey(tone); g.beginPath(); g.moveTo(-w / 2 + 0.8, -h * 1.15); g.lineTo(w / 2 - 0.8, -h * 1.15); g.lineTo(w / 2 - 0.8, end + tilt); g.lineTo(-w / 2 + 0.8, end - tilt); g.fill();
        for (const [lx, a, v] of lines) { g.strokeStyle = grey(v, a); g.lineWidth = 1; g.beginPath(); g.moveTo(lx, -h); g.lineTo(lx + 1, end - 1); g.stroke(); }
        g.fillStyle = grey(0, 0.5); g.fillRect(w / 2 - 1, -h, 1.8, h + end); // 널 사이 틈
        g.fillStyle = grey(1, 0.22); g.fillRect(-w / 2 + 1, end - 3 - Math.abs(tilt), w - 2, 2);
      });
      x += w;
    }
  }),
  tile: (rand) => courses(rand, 5, (g, put, y, h, r) => {
    const w = N / 8;
    for (let k = 0; k < 8; k++) {
      const tone = 0.42 + rand() * 0.16;
      put(((k + (r % 2) * 0.5 + 0.5) * w) % N, y - 7, w, h * 1.3, () => {
        const shape = (o) => { g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(w / 2, -h); g.lineTo(w / 2, -4 + o); g.quadraticCurveTo(w / 2, 9 + o, 0, 9 + o); g.quadraticCurveTo(-w / 2, 9 + o, -w / 2, -4 + o); g.fill(); };
        g.fillStyle = grey(0, 0.4); shape(5);
        const ink = g.createLinearGradient(-w / 2, 0, w / 2, 0); ink.addColorStop(0, grey(tone - 0.14)); ink.addColorStop(0.38, grey(tone + 0.13)); ink.addColorStop(1, grey(tone - 0.2));
        g.fillStyle = ink; shape(0);
      });
    }
    specks(g, put, rand, 160, 0.1);
  }),
  plaster: (rand) => layer(0.5, (g, put) => {
    blots(g, put, rand, 120, 16, 64, 0.055, 1.4, 0.8); specks(g, put, rand, 500, 0.07);
    for (let i = 0; i < 5; i++) { let a = rand() * 6.3, x = 0, y = 0; const s = []; for (let k = 0; k < 8; k++) { a += (rand() - 0.5) * 0.9; x += Math.cos(a) * 12; y += Math.sin(a) * 12; s.push([x, y]); } put(rand() * N, rand() * N, 100, 100, () => { g.strokeStyle = grey(0, 0.13); g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); for (const q of s) g.lineTo(...q); g.stroke(); }); }
  }),
  end: (rand) => layer(0.5, (g) => { // 잘린 면: 물결치는 나이테 · 가운데에서 갈라진 금 · 껍질 테
    g.translate(N / 2, N / 2);
    const wob = [rand() * 6, rand() * 6];
    const ring = (r) => { g.beginPath(); for (let k = 0; k <= 40; k++) { const a = (k / 40) * Math.PI * 2, q = r * (1 + Math.sin(a * 2 + wob[0]) * 0.05 + Math.sin(a * 3 + wob[1]) * 0.03); g.lineTo(Math.cos(a) * q + (1 - r / 128) * 6, Math.sin(a) * q); } };
    for (let r = 8; r < 118; r += 9 + rand() * 7) { ring(r); g.strokeStyle = grey(0, 0.2 + rand() * 0.16); g.lineWidth = 2 + rand() * 2.5; g.stroke(); }
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + rand(), l = 50 + rand() * 60; g.fillStyle = grey(0, 0.42); g.beginPath(); g.moveTo(6, 0); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(6 + Math.sin(a) * 4, -Math.cos(a) * 4); g.fill(); }
    ring(124); g.strokeStyle = grey(0.05, 0.75); g.lineWidth = 15; g.stroke();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }, false),
};
let tex = null;
// 처음 그릴 때 한 번만 만든다 (모든 시설물이 같은 묶음을 쓴다). 두 칸: R 밝기 · G 넓은 얼룩 (빛바램·이끼)
function skinTexture() {
  const px = new Uint8Array(N * N * 2 * NAMES.length);
  const rand = rng(77), stain = layer(0.5, (g, put) => { blots(g, put, rand, 70, 22, 78, 0.3); blots(g, put, rand, 120, 5, 20, 0.16); });
  NAMES.forEach((name, k) => {
    const lum = DRAW[name](rng(1000 + k * 37)), at = k * N * N * 2;
    for (let i = 0; i < N * N; i++) { px[at + i * 2] = clamp(lum[i], 0, 1) * 255; px[at + i * 2 + 1] = clamp(name === 'end' ? 0.5 : stain[i], 0, 1) * 255; }
  });
  const t = new THREE.DataArrayTexture(px, N, N, NAMES.length);
  t.format = THREE.RGFormat;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = anisoAt(4); t.needsUpdate = true; // 가벼운 모드면 더 낮게
  return t;
}
// 툰 재질(toon)에 시설물 결을 입힌다. 땅에 가까운 벽은 흙먼지로 어둡고, 잿빛 돌은 얼룩진 자리에 이끼가 낀다
// block: 상자 하나를 높이만 달리 늘여 여럿 놓는 벽(피라미드 던전)용. 옆면 결을 늘인 만큼 되풀이하고 세상 자리에 맞춰, 이웃한 돌끼리 줄눈이 이어진다
export function surfaced(mat, { block = false } = {}) {
  const base = mat.onBeforeCompile, key = `${mat.customProgramCacheKey()}-skin${block ? '-block' : ''}`;
  mat.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.uniforms.uSkin = (tex ??= { value: skinTexture() });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSkin;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
float skinK = floor(uv.x / ${CODE}.0);
vSkin = vec3(uv.x - skinK * ${CODE}.0, uv.y, skinK);${block ? `
#ifdef USE_INSTANCING
if (abs(normal.y) < 0.5) vSkin.xy = vec2((abs(normal.x) > 0.5 ? position.z + instanceMatrix[3].z : position.x + instanceMatrix[3].x) / ${SKINS.ashlar[0].toFixed(2)}, position.y * instanceMatrix[1].y / ${SKINS.ashlar[1].toFixed(2)});
else vSkin.xy += fract(instanceMatrix[3].xz * 0.37);
#endif` : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nvarying vec3 vSkin;\nuniform sampler2DArray uSkin;')
      .replace('#include <color_fragment>', `#include <color_fragment>
vec2 skin = texture(uSkin, vec3(vSkin.xy, max(vSkin.z - 1.0, 0.0))).rg - 0.5;
if (vSkin.z > 0.5) {
  float skinStone = step(2.5, vSkin.z) * step(vSkin.z, 4.5);
  float skinLight = smoothstep(0.55, 0.9, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))); // 아주 밝은 면은 결이 옅다
  float skinFar = min(1.0, smoothstep(1.5, 1.8, diffuseColor.r / max(diffuseColor.b, 0.01)) + smoothstep(1.05, 1.2, diffuseColor.b / max(diffuseColor.r, 0.01))) * skinStone; // 모래빛 돌(사막)·푸른 돌(설산): 이끼가 안 앉고 흙도 덜 튄다
  diffuseColor.rgb *= 1.0 + skin.r * (1.7 - 0.6 * skinLight);
  diffuseColor.rgb *= 1.0 + skin.g * mix(vec3(0.34, 0.24, 0.12), vec3(0.2), skinFar); // 얼룩: 모래빛·푸른 돌은 밝기만 (누런 얼룩이 푸르스름해 보인다)
  float skinLow = (1.0 - smoothstep(0.0, 0.85, vHoleY + skin.g * 0.9)) * (1.0 - max(vObjSnowUp, 0.0)); // 벽 밑동: 튄 흙
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.61, 0.5), skinLow * 0.75 * (1.0 - skinFar * 0.7));
  float skinMoss = skinStone * smoothstep(0.06, 0.24, skin.g + skinLow * 0.12 + max(vObjSnowUp, 0.0) * 0.06) * (1.0 - skinLight) * (1.0 - skinFar);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.27, 0.09) * (1.0 + skin.r), skinMoss * 0.5);
}`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
