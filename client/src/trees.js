// 나무 모양과 결: 마을·들판·깊은 숲·늪·던전이 함께 쓴다 (심는 자리·색은 village.js buildTrees · field.js treeSteps). 확인 화면: trees.html · 점검: trees.check.js · 설계: docs/나무_설계.md
// 가볍게 그리는 법은 구름(clouds.js)과 같다: 잎 하나하나는 삼각형이 아니라 작은 그림 한 장에 '면이 향한 쪽·밝기·윤곽'으로 담아 둔다.
// 잎은 두 겹이다: 속을 채우는 성긴 '심지'(짙은 그늘) + 그 겉에 둘러 늘 카메라를 보는 '잎가지 판'(삼각형 2개).
// 판의 윤곽이 잎 모양으로 오려져 있어 나무 가장자리까지 잎으로 보인다 (공 겉에 결만 입히면 윤곽이 공 그대로라 덩어리로 보였다)
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const { clamp, smoothstep } = THREE.MathUtils;
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── 결 그림 ──────────────────────────────────────────────
// 빨강·초록: 면이 기운 쪽 (0.5 가 그대로) · 파랑: 밝기 (0.5 가 그대로). 왼쪽 아래 귀퉁이는 비워 둔다: uv 가 (0, 0) 인 것(과일·마른 가지)은 결 없이 매끈하게
export const GRAIN = 256;
export function grainTexture(px) {
  for (const y of [0, 1, GRAIN - 2, GRAIN - 1]) for (const x of [0, 1, GRAIN - 2, GRAIN - 1]) px.set([128, 128, 128, 0], (y * GRAIN + x) * 4);
  const t = new THREE.DataTexture(px, GRAIN, GRAIN, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return t;
}
// 잎 그림 세 가지: 'leaf' 넓은 잎 · 'needle' 바늘잎 · 'strand' 늘어진 버들잎
// 먼저 그림 전체에 잎을 겹겹이 깔고(심지가 쓴다) 그 위에 잎가지 하나를 그린다. 투명도 칸은 잎가지 윤곽까지의 거리 (0.5 가 윤곽, 클수록 안쪽)라
// 멀어져 그림이 뭉개져도 가지가 야위지 않고, 외곽선은 문턱만 낮춰 같은 그림으로 두른다
const REACH = 14; // px: 투명도 칸이 나타내는 거리
function leafGrain(kind) {
  const px = new Uint8Array(GRAIN * GRAIN * 4).fill(128), rand = seeded(5), mask = new Uint8Array(GRAIN * GRAIN), C = GRAIN / 2;
  // 잎 하나: 자리 · 뻗는 쪽 · 길이의 반 · 너비의 반 · 밝기. 잎마다 기운 쪽이 달라 햇빛을 받는 잎과 그늘진 잎이 갈린다
  const blade = (cx, cy, a, L, W, lum, cut) => {
    const ca = Math.cos(a), sa = Math.sin(a), ta = rand() * 6.283, tilt = 0.25 + rand() * 0.3, nx = Math.cos(ta) * tilt, ny = Math.sin(ta) * tilt, B = Math.ceil(L) + 2;
    for (let y = -B; y <= B; y++) for (let x = -B; x <= B; x++) {
      const u = (x * ca + y * sa) / L, v = (-x * sa + y * ca) / W;
      const half = Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.45 * Math.max(0, u)); // 앞쪽이 갸름한 잎
      const e = Math.abs(u) < 1 ? half - Math.abs(v) : -1; // 가장자리에서 안으로
      const at = ((Math.round(cy + y) + GRAIN) % GRAIN) * GRAIN + ((Math.round(cx + x) + GRAIN) % GRAIN), o = at * 4;
      if (e > 0) {
        const fold = clamp(v * 4, -1, 1) * 0.12; // 가운데 잎맥을 따라 살짝 접힘
        px[o] = 128 + 127 * clamp(nx - sa * fold, -1, 1); px[o + 1] = 128 + 127 * clamp(ny + ca * fold, -1, 1);
        px[o + 2] = 255 * clamp(lum + u * 0.07 - (e * W < 1.3 ? 0.07 : 0), 0, 1);
        if (cut) mask[at] = 1;
      } else if (e * W > -2.5 && Math.abs(u) < 1.05) px[o + 2] *= 0.93; // 잎 밑 그늘
    }
  };
  if (kind === 'leaf') {
    for (let k = 0; k < 330; k++) blade(rand() * GRAIN, rand() * GRAIN, rand() * 6.283, 15 + rand() * 6, 8.5 + rand() * 3, 0.42 + (k / 330) * 0.08 + rand() * 0.1, false);
    // 가운데서 사방으로 뻗은 잎가지: 바깥 잎부터 안쪽 잎 순서로 겹친다. 갈래마다 길이가 달라 둥글지 않다
    for (const [R, n, lum] of [[97, 17, 0.43], [76, 15, 0.47], [52, 12, 0.52], [28, 7, 0.56], [5, 3, 0.6]]) for (let k = 0; k < n; k++) {
      const a = ((k + rand() * 0.7) / n) * 6.283, r = R * (0.86 + 0.16 * Math.sin(a * 3 + 1) + rand() * 0.1);
      blade(C + Math.cos(a) * r, C + Math.sin(a) * r, a + (rand() - 0.5) * 1.1, 18 + rand() * 6, 10 + rand() * 3, lum + rand() * 0.1, true);
    }
  } else if (kind === 'needle') {
    for (let k = 0; k < 900; k++) blade(rand() * GRAIN, rand() * GRAIN, -1.57 + (rand() - 0.5) * 1.3, 15 + rand() * 8, 2.6, 0.4 + rand() * 0.18, false);
    // 위에서 아래로 펼쳐지는 부챗살 가지 다섯, 가지마다 양쪽으로 바늘잎 (그림의 아래가 v 0)
    for (const [turn, len, lum] of [[-1.15, 104, 0.42], [1.15, 104, 0.43], [-0.6, 140, 0.46], [0.6, 138, 0.47], [0, 158, 0.52]]) {
      const a = -1.571 + turn, ca = Math.cos(a), sa = Math.sin(a);
      for (let d = 4; d < len; d += 5) for (const sd of [-1, 1]) {
        const L = (18 - 9 * (d / len)) * (0.85 + rand() * 0.3), b = a + sd * (0.62 + rand() * 0.25);
        blade(C + ca * d + Math.cos(b) * L * 0.8, 214 + sa * d + Math.sin(b) * L * 0.8, b, L, 3.1, lum + rand() * 0.12, true);
      }
      blade(C + ca * (len + 2), 214 + sa * (len + 2), a, 13, 3.4, lum + 0.1, true);
    }
  } else {
    for (let k = 0; k < 700; k++) blade(rand() * GRAIN, rand() * GRAIN, -1.57 + (rand() - 0.5) * 0.7, 13 + rand() * 6, 3.6, 0.4 + rand() * 0.18, false);
    // 가닥마다 길이가 다른 버들가지: 양쪽으로 갸름한 잎이 아래를 보고 달린다
    // 가운데 위에서 분수처럼 벌어졌다가 곧게 떨어진다
    for (const k of [0, 9, 1, 8, 2, 7, 3, 6, 4, 5]) {
      const wide = (k - 4.5) * 21 + (rand() - 0.5) * 8, side = Math.abs(k - 4.5) / 4.5, end = 14 + rand() * 60 + side * 34, top = 240 - side * 26, lum = 0.5 - side * 0.05 + rand() * 0.08;
      for (let y = top; y > end; y -= 8) for (const sd of [-1, 1]) {
        const u = (top - y) / (top - end), b = -1.571 + sd * (0.5 + rand() * 0.25) + Math.sign(wide) * Math.max(0, 0.6 - u * 2);
        blade(C + wide * (0.25 + 0.75 * Math.sqrt(Math.min(1, u * 2.2))) + sd * 4.5, y - 6, b, 13 - 4 * u, 4.4 - 1.2 * u, lum + rand() * 0.12, true);
      }
    }
  }
  // 윤곽까지의 거리를 두 번 훑어 어림한다
  const far = (want) => {
    const d = new Float32Array(GRAIN * GRAIN).fill(99), N = GRAIN;
    for (let i = 0; i < d.length; i++) if (mask[i] === want) d[i] = 0;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; d[i] = Math.min(d[i], d[i - 1] + 1, d[i - N] + 1, d[i - N - 1] + 1.41, d[i - N + 1] + 1.41); }
    for (let y = N - 2; y > 0; y--) for (let x = N - 2; x > 0; x--) { const i = y * N + x; d[i] = Math.min(d[i], d[i + 1] + 1, d[i + N] + 1, d[i + N + 1] + 1.41, d[i + N - 1] + 1.41); }
    return d;
  };
  const out = far(1), inn = far(0);
  for (let i = 0; i < mask.length; i++) px[i * 4 + 3] = 255 * clamp(0.5 + (inn[i] - out[i]) / (2 * REACH), 0, 1);
  return grainTexture(px);
}
// 나무껍질: 크기와 모양이 제각각인 길쭉한 껍질 조각과 그 사이 갈라진 틈 (파랑: 조각은 밝고 틈은 어둡다) · 자작나무의 검은 가로 무늬 (투명도 칸, 흰 줄기에만 그린다)
// 줄을 맞춰 물결치게 하면 얼룩말 무늬로 보인다: 조각은 흩뿌린 점에서 가장 가까운 자리끼리 나누고(보로노이), 틈은 굵어졌다 가늘어졌다 군데군데 끊긴다
function barkGrain() {
  const px = new Uint8Array(GRAIN * GRAIN * 4), high = new Float32Array(GRAIN * GRAIN), lum = new Float32Array(GRAIN * GRAIN), rand = seeded(9), COL = 10, ROW = 3, W = GRAIN / COL, H = GRAIN / ROW;
  const wrap = (v, n) => ((v % n) + n) % n;
  const noise = (nx, ny) => { // 이음매 없는 부드러운 얼룩 (-1~1), 가로 nx 칸 · 세로 ny 칸
    const t = Float32Array.from({ length: nx * ny }, () => rand() * 2 - 1), ease = (k) => k * k * (3 - 2 * k);
    return (x, y) => {
      const u = (x / GRAIN) * nx, v = (y / GRAIN) * ny, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j);
      const l = wrap(i, nx), r = wrap(i + 1, nx), d = wrap(j, ny) * nx, e = wrap(j + 1, ny) * nx;
      return (t[d + l] * (1 - a) + t[d + r] * a) * (1 - b) + (t[e + l] * (1 - a) + t[e + r] * a) * b;
    };
  };
  const bend = noise(6, 5), fray = noise(26, 16), sway = noise(5, 6), gape = noise(9, 7), tone = noise(5, 3), fiber = noise(80, 9), fine = noise(30, 5), some = noise(9, 6);
  const seeds = Array.from({ length: COL * ROW }, (_, k) => [(k % COL) + 0.5 + (rand() - 0.5) * 0.7, Math.floor(k / COL) + (k % 2 ? 0.25 : 0.75) + (rand() - 0.5) * 0.6, rand() * 2 - 1]); // [가로 칸, 세로 칸, 밝기]
  const dx = new Float32Array(9), dy = new Float32Array(9); // 둘레 아홉 조각까지의 거리 (점마다 새로 만들지 않고 돌려 쓴다)
  for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) {
    const bent = bend(x, y) * 3, X = (x + bent + fray(x, y) * 1.8) / W, Y = (y + sway(x, y) * 12 + fray(y, x) * 2) / H, i = Math.floor(X), j = Math.floor(Y); // 크게 휘면 이웃한 틈이 나란히 물결친다
    let best = 0, tint = 0, d = 99;
    for (let o = 0; o < 9; o++) {
      const p = i + (o % 3) - 1, q = j + Math.floor(o / 3) - 1, c = seeds[wrap(q, ROW) * COL + wrap(p, COL)];
      dx[o] = Math.floor(p / COL) * COL + c[0] - X; dy[o] = Math.floor(q / ROW) * ROW + c[1] - Y;
      const far = dx[o] * dx[o] + dy[o] * dy[o];
      if (far < d) { d = far; best = o; tint = c[2]; }
    }
    const wide = 2.3 + 2.2 * gape(x, y), open = smoothstep(wide, 0.5, 1.8); // 좁아진 틈은 아예 아문다
    let crack = 0, swell = 1; // 틈의 깊이 · 조각 가운데로 갈수록 봉긋한 정도
    for (let o = 0; o < 9; o++) {
      if (o === best) continue;
      const ex = dx[o] - dx[best], ey = dy[o] - dy[best], l = Math.sqrt((ex / W) ** 2 + (ey / H) ** 2), gap = ((dx[o] + dx[best]) * ex + (dy[o] + dy[best]) * ey) / (2 * l); // px: 이웃 조각과의 경계까지
      if (gap > 10) continue;
      const up = 0.1 + 0.9 * smoothstep(Math.abs(ex / W) / l, 0.45, 0.9); // 세로로 난 경계만 깊게 갈라진다: 가로 틈까지 깊으면 돌담으로 보인다
      crack = Math.max(crack, (1 - smoothstep(gap, wide * 0.3, wide + 1.8)) * up * open);
      swell = Math.min(swell, 1 - up * (1 - smoothstep(gap, 0, 10)));
    }
    const slit = (1 - smoothstep(Math.abs(fine(x + bent, y)), 0.04, 0.17)) * smoothstep(some(x, y), -0.1, 0.35) * smoothstep(swell, 0.2, 0.7); // 조각 위의 가는 실금
    const k = y * GRAIN + x;
    high[k] = swell * 0.55 + 0.45 * (1 - crack) - slit * 0.18;
    lum[k] = 142 + tint * 9 + tone(x, y) * 9 + fiber(x, y) * 8 + swell * 9 - 78 * crack - 34 * slit;
  }
  for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) { // 면 방향은 조각의 높낮이에서 바로 얻는다
    const at = (p, q) => high[wrap(y + q, GRAIN) * GRAIN + wrap(x + p, GRAIN)];
    px.set([clamp(128 - (at(1, 0) - at(-1, 0)) * 130, 0, 255), clamp(128 - (at(0, 1) - at(0, -1)) * 130, 0, 255), lum[y * GRAIN + x], 0], (y * GRAIN + x) * 4);
  }
  for (let k = 0; k < 34; k++) { // 자작나무: 가는 숨구멍 줄이 많고, 사이사이 굵게 터진 자국
    const big = k % 6 === 0, cx = rand() * GRAIN, cy = ((k + rand() * 0.8) / 34) * GRAIN, L = big ? 20 + rand() * 16 : 5 + rand() * 15, T = big ? 5.5 + rand() * 3 : 1.3 + rand() * 0.8, tilt = (rand() - 0.5) * 0.12, peak = (rand() - 0.5) * 0.8;
    for (let y = -14; y <= 14; y++) for (let x = -Math.ceil(L); x <= L; x++) {
      const t = x / L, e = (1 - Math.abs(t) ** 1.5) * (big ? 0.45 + 0.55 * Math.exp(-(((t - peak) * 3) ** 2)) : 1) - Math.abs(y - tilt * x + fray(cx + x * 1.5, cy) * (big ? 1.4 : 0.5)) / T;
      if (e <= 0) continue;
      const o = (wrap(Math.round(cy + y), GRAIN) * GRAIN + wrap(Math.round(cx + x), GRAIN)) * 4 + 3;
      px[o] = Math.max(px[o], (big ? 255 : 185) * Math.min(1, e * 2.5));
    }
  }
  return grainTexture(px);
}
const made = {};
export const grainOf = (kind) => (made[kind] ??= { value: kind === 'bark' ? barkGrain() : leafGrain(kind) });

// 잎가지 판: 네 꼭짓점이 모두 판 가운데에 있고, 셰이더가 카메라를 보는 네모로 펼친다. uv 에 다 담는다
// uv.x = 20 + 돌린 정도(0~15, 열여섯 방향) + 그림 가로 · uv.y = 너비(5cm 단위) + 그림 세로. 20 아래는 보통 면(심지·과일·가지)
// cardOff: 판 가운데에서 화면 가로·세로로 벗어난 만큼 (m, 나무 안 크기)
export const CARD_GLSL = `
vec2 cardOff = vec2(0.0);
float cardSize = 1.0;
if (uv.x > 19.5) {
  cardSize = floor(uv.y) * 0.05;
  float cT = floor(uv.x - 20.0) * 0.3927 + sin(uTime * 1.7 + position.x * 5.0 + position.z * 7.0) * 0.045; // 가지마다 따로 살랑
  vec2 cC = (fract(uv) - 0.5) * cardSize;
  cardOff = vec2(cos(cT) * cC.x - sin(cT) * cC.y, sin(cT) * cC.x + cos(cT) * cC.y);
  mat3 cM = mat3(modelMatrix);
#ifdef USE_INSTANCING
  cM = cM * mat3(instanceMatrix);
#endif
  // 나무 뒤편을 보는 가지는 접는다 (앞쪽 잎에 가려 칠해 봐야 안 보인다). 외곽선은 거꾸로 정면을 보는 판도 접는다 (윤곽에 안 걸린다)
  vec4 cP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  cP = instanceMatrix * cP;
#endif
  float cF = dot(normalize(mat3(viewMatrix) * cM * normal), normalize(-(viewMatrix * modelMatrix * cP).xyz));
  cardOff *= smoothstep(-0.65, -0.45, cF);
#ifdef CARD_LINE
  if (cF > CARD_LINE) cardOff = vec2(0.0);
#endif
  transformed += transpose(cM) * (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * cardOff.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * cardOff.y) / length(cM[0]);
}`;
export const LINE_REACH = (GRAIN / (2 * REACH)).toFixed(2); // 외곽선 두께(판 너비에 견준 값)를 투명도 칸의 문턱으로
// 도형이 쓰는 잎 그림 (잎가지 판이 없으면 undefined)
export const leafKind = (g) => g.userData.leaf ?? g.userData.from?.userData.leaf;

// 툰 재질에 결을 입힌다 (그림 한 번 읽기뿐). kind: 'leaf'·'needle'·'strand' 잎 · 'bark' 줄기
// 면 방향을 살짝 틀어 두면 툰 명암의 경계가 잎 모양을 따라 들쭉날쭉해진다
export function grained(mat, kind) {
  const bark = kind === 'bark', base = mat.onBeforeCompile, key = `${mat.customProgramCacheKey()}-${bark ? 'bark' : 'leaf'}`; // 잎은 그림만 다르고 셰이더는 하나
  if (!bark) { // 오려 낸 잎 가장자리도 매끈하게. 화면의 투명도 칸은 그대로 둔다 (안 그러면 가장자리로 뒤 종이가 비쳐 하얀 테가 생긴다)
    mat.alphaToCoverage = true;
    Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  }
  mat.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.uniforms.uGrain = grainOf(kind);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGrain;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvGrain = uv;');
    if (!bark) shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
${CARD_GLSL}
vNormal = normalize(vNormal + vec3(cardOff / cardSize * 1.1, 0.0)); // 가지마다 봉긋하게
vColor.rgb *= 1.0 + cardOff.y / cardSize * 0.5; // 가지 위쪽은 볕, 아래쪽은 그늘`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGrain;\nuniform sampler2D uGrain;')
      .replace('#include <color_fragment>', `#include <color_fragment>
vec4 grain = texture2D(uGrain, vGrain);
float grainLum = grain.b - 0.502;
${bark ? `if (vGrain.x > 19.5) { // 잘린 면: 나이테와 가운데에서 갈라진 금 (uv 20~21 · 0~1, 가운데가 심)
  vec2 rq = vGrain - vec2(20.5, 0.5);
  float ra = atan(rq.y, rq.x), rd = length(rq) * (1.0 + 0.05 * sin(ra * 2.0 + 0.7) + 0.03 * sin(ra * 5.0)) * 17.0;
  float ring = smoothstep(0.62, 0.95, abs(fract(rd + 0.25 * sin(floor(rd) * 2.3)) * 2.0 - 1.0)) * (1.0 - smoothstep(0.25, 0.7, fwidth(rd)));
  float split = (1.0 - smoothstep(0.01, 0.03, abs(sin(ra * 1.5 + 0.9)) * length(rq))) * smoothstep(0.03, 0.12, length(rq)) * (1.0 - smoothstep(0.2, 0.38, length(rq)));
  diffuseColor.rgb *= 1.0 - vec3(0.2, 0.3, 0.4) * max(ring * 0.75, split);
  grain = vec4(0.502, 0.502, 0.502, 0.0);
  grainLum = 0.0;
}
diffuseColor.rgb *= 1.0 + grainLum * mix(1.5, 0.12, smoothstep(0.3, 0.5, diffuseColor.b)); // 흰 줄기(자작나무)는 매끈하게
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.06, 0.055), grain.a * smoothstep(0.3, 0.5, diffuseColor.b));`
    : `if (vGrain.x > 19.5) {
  diffuseColor.a = clamp((grain.a - 0.5) / max(fwidth(grain.a), 0.002) + 0.5, 0.0, 1.0);
  if (diffuseColor.a < 0.05) discard;
}
diffuseColor.rgb *= 1.0 + grainLum * vec3(1.7, 1.4, 1.0);` // 밝은 잎은 노란 기, 그늘진 잎은 푸른 기
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal + vec3((grain.rg - 0.502) * ${bark ? 'mix(0.9, 0.12, smoothstep(0.3, 0.5, diffuseColor.b))' : '1.1'}, 0.0));`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// 잎가지 판을 모아 도형으로: list = [{ p 가운데, n 면 방향, c 색, size 너비(m), turn 돌린 정도(0~15) }]
function leafCards(list) {
  const pos = [], nor = [], col = [], uv = [], index = [], E = 0.004;
  list.forEach(({ p, n, c, size, turn = 0 }, k) => {
    const wide = Math.round(size / 0.05);
    for (const [u, v] of [[E, E], [1 - E, E], [1 - E, 1 - E], [E, 1 - E]]) { pos.push(...p); nor.push(...n); col.push(...c); uv.push(20 + turn + u, wide + v); }
    index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  for (const [name, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  return g.setIndex(index);
}
// 심지와 잎가지 판을 한 도형으로 (심지를 먼저 그려, 나무 뒤쪽 가지는 깊이 검사에서 바로 걸러진다)
export function leafy(core, cards, kind) {
  const g = mergeGeometries([core, leafCards(cards)].map((o) => { for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) o.deleteAttribute(k); return o; }));
  g.userData.leaf = kind;
  g.computeBoundingSphere(); g.boundingSphere.radius += Math.max(0, ...cards.map((c) => c.size * 0.6)); // 판은 셰이더가 펼치므로 그만큼 넉넉히
  return g;
}

// ── 잎 덩이 ──────────────────────────────────────────────
// 나무 둘레를 위에서 펼친 결 자리: 꼭대기에서 겉을 따라 잰 거리만큼 바깥으로 (이음매가 없고 꼭대기에 결이 몰리지 않는다)
const LEAF_TILE = 2.1; // m: 결 그림 한 장이 덮는 너비 (잎 하나가 약 0.3m)
function wrapUv(g, cy, tile = LEAF_TILE) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - cy, z = p.getZ(i), flat = Math.hypot(x, z), R = Math.hypot(flat, y);
    const k = flat > 1e-5 ? (Math.atan2(flat, y) * Math.max(R, 0.7)) / flat / tile : 0;
    uv[i * 2] = x * k + 0.5; uv[i * 2 + 1] = z * k + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
// 위에서 그대로 내려다본 결 자리: 가파른 면에서는 결이 아래로 길게 늘어나 바늘잎·늘어진 가지가 된다
function dropUv(g, tile) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / tile + 0.5; uv[i * 2 + 1] = p.getZ(i) / tile + 0.5; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
// 높이에 따른 빛깔: 아래는 푸른 그늘, 위는 노란 햇빛 (밝기만 바꾸면 밋밋했다). ao: 덩이 사이 골이 어두운 정도 (0~1)
function light(c, i, k, ao, lo = 0.6, hi = 1.08) {
  const v = (lo + (hi - lo) * k * k * (3 - 2 * k)) * ao;
  c[i * 3] = v * (0.93 + 0.1 * k); c[i * 3 + 1] = v; c[i * 3 + 2] = v * (1.12 - 0.2 * k);
}

// 둥근 활엽수 (참나무·단풍나무): 옆으로 넓게 벌어진 머리 + 크고 작은 잎 덩이 [x, y, z, 반지름]
// 큰 것부터 적는다: 멀리 있는 나무는 앞의 몇 개만 그린다 (ROUND_FAR)
export const ROUND_BLOBS = [
  [0, 2.02, 0, 0.9], [0.72, 1.72, 0.2, 0.6], [-0.68, 1.76, -0.16, 0.62], [0.08, 1.66, 0.74, 0.56],
  [-0.14, 1.7, -0.72, 0.56], [0.32, 2.6, -0.14, 0.55], [-0.42, 2.5, 0.28, 0.5],
  [0.66, 2.24, -0.42, 0.4], [-0.58, 1.5, 0.56, 0.36], [0.62, 1.44, -0.5, 0.34],
];
// 키 큰 달걀꼴 나무 (자작나무): 위로 갈수록 좁아지는 성긴 덩이
export const OVAL_BLOBS = [
  [0, 1.78, 0, 0.6], [0.02, 2.5, 0, 0.58], [0.34, 2.1, 0.2, 0.46], [-0.34, 2.2, -0.16, 0.46],
  [0.1, 2.98, -0.06, 0.46], [-0.06, 3.34, 0.05, 0.32], [0.08, 1.62, -0.42, 0.38], [-0.24, 2.72, 0.26, 0.34], [-0.14, 1.52, 0.42, 0.32],
];
// seg: 거리별 모양을 고른다 (부르는 곳이 쓰던 말 그대로): 기본 가까이 · FAR_SEG 멀리 · VERY_FAR_SEG 아주 멀리
export const FAR_SEG = [8, 6];
export const VERY_FAR_SEG = [6, 4]; // LOD_FAR 보다 먼 나무
// 거리별: 심지 줄임 · 판 너비(m) · 판 사이(m) · 그릴 덩이 수
const LEAFY = [[0.76, 0.88, 0.4, 99], [0.8, 1.12, 0.6, 7], [0.9, 1.5, 1.05, 6]];
// 덩이에 다섯째 값을 주면 위아래로 납작하게 (낙우송)
export function roundCanopy(seed = 7, BLOBS = ROUND_BLOBS, top = 3.1, seg = [12, 8]) {
  const stage = seg[0] >= 10 ? 0 : seg[0] >= 8 ? 1 : 2, [shrink, wide, gap, most] = LEAFY[stage];
  const rand = seeded(seed), cy = 1.9, list = BLOBS.slice(0, most), v = new THREE.Vector3(), o = new THREE.Vector3();
  const sunny = (y) => clamp((y - 1.0) / (top - 1.0), 0, 1);
  const inside = (x, y, z, bi, k) => list.some(([a, b, c, r, f = 1], j) => j !== bi && Math.hypot(x - a, (y - b) / f, z - c) < r * k);
  const face = (x, y, z, flat) => { v.y /= flat; return v.normalize().lerp(o.set(x, (y - cy) * 1.1, z).normalize(), 0.4).normalize().toArray(); }; // 덩이마다 둥글되 나무 전체의 밝은 쪽·그늘진 쪽도 읽히게
  // 심지: 정이십면체 (큰 덩이만 한 번 나눈다). 잎 사이로 살짝 보이는 짙은 그늘
  const core = list.map(([x, y, z, r, flat = 1], bi) => {
    const ico = new THREE.IcosahedronGeometry(1, stage === 0 && r >= 0.55 ? 1 : 0).deleteAttribute('uv').deleteAttribute('normal');
    const g = mergeVertices(ico.rotateX(rand() * 6.28).rotateY(rand() * 6.28)), p = g.attributes.position, n = p.count;
    const nor = new Float32Array(n * 3), col = new Float32Array(n * 3), deep = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(p, i);
      const px = x + v.x * r * shrink, py = y + v.y * r * shrink * flat, pz = z + v.z * r * shrink;
      if (inside(px, py, pz, bi, shrink * 0.95)) deep[i] = 1;
      p.setXYZ(i, px, py, pz);
      nor.set(face(px, py, pz, flat), i * 3);
      light(col, i, sunny(py), 0.74);
    }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // 다른 덩이 속에 세 꼭짓점이 다 묻힌 면은 안 보이니 뺀다
    const ix = g.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) if (!(deep[ix[t]] && deep[ix[t + 1]] && deep[ix[t + 2]])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    return g.setIndex(keep);
  });
  // 잎가지 판: 덩이 겉에 고르게. 다른 덩이 속이나 밑바닥, 이미 가까이 놓인 판이 있는 자리는 건너뛴다
  const cards = [], c = new Float32Array(3);
  list.forEach(([x, y, z, r, flat = 1], bi) => {
    const N = Math.ceil((4 * Math.PI * r * r) / (gap * gap) * 1.7), turn = rand() * 6.28;
    for (let k = 0; k < N; k++) {
      const ny = 1 - (2 * k + 1) / N, rr = Math.sqrt(1 - ny * ny), a = turn + k * 2.39996;
      const px = x + Math.cos(a) * rr * r * 0.9, py = y + ny * r * 0.9 * flat, pz = z + Math.sin(a) * rr * r * 0.9;
      if (ny < -0.72 || inside(px, py, pz, bi, 0.78) || cards.some(({ p: [a1, b1, c1] }) => Math.hypot(px - a1, py - b1, pz - c1) < gap * 0.82)) continue;
      v.set(Math.cos(a) * rr, ny, Math.sin(a) * rr);
      let near = 1; // 이웃 덩이와 맞닿은 골일수록 그늘지게
      list.forEach(([a1, b1, c1, r1, f1 = 1], j) => { if (j !== bi) near = Math.min(near, Math.hypot(px - a1, (py - b1) / f1, pz - c1) - r1 * 0.9); });
      light(c, 0, sunny(py), (0.76 + 0.24 * smoothstep(near, 0, 0.34)) * (0.94 + rand() * 0.24));
      const warm = (rand() - 0.5) * 0.14; // 가지마다 조금씩 다른 초록
      cards.push({ p: [px, py, pz], n: face(px, py, pz, flat), c: [c[0] * (1 + warm), c[1], c[2] * (1 - warm)], size: wide * (0.82 + rand() * 0.36) * Math.min(1, 0.55 + r * 0.7), turn: Math.floor(rand() * 16) });
    }
  });
  return leafy(wrapUv(mergeGeometries(core), cy), cards, 'leaf');
}
export const ovalCanopy = (seg) => roundCanopy(19, OVAL_BLOBS, 3.6, seg);

// ── 풀숲 (낮은 덤불) ──────────────────────────────────────
// 나무와 같은 두 겹이지만 땅에서 바로 자란다: 밑동은 넓고 어둡게 땅에 붙고, 위로는 새순이 들쭉날쭉 솟는다 (윤곽이 둥글면 공 덩어리로 보인다)
// 부딪힘 원(반지름 0.6 · 높이 0.85, shared/world.js)과 맞춘 크기 [x, y, z, 반지름]
const BUSH_BLOBS = [[0.02, 0.4, -0.02, 0.35], [0.38, 0.22, 0.14, 0.27], [-0.36, 0.28, -0.08, 0.3], [0.02, 0.2, 0.37, 0.26], [0.08, 0.27, -0.36, 0.26]];
// 거리별: 판 너비(m) · 판 사이(m) · 새순 수
const BUSHY = [[0.4, 0.235, 8], [0.54, 0.34, 3], [0.74, 0.46, 0]];
export const BUSH_GREEN = 0x6fae4c;
export function bushCanopy(stage = 0, seed = 23) {
  const [wide, gap, shoots] = BUSHY[stage], rand = seeded(seed), v = new THREE.Vector3(), c = new Float32Array(3), cards = [];
  const sunny = (y) => clamp((y - 0.02) / 0.78, 0, 1);
  const inside = (x, y, z, bi, k) => BUSH_BLOBS.some(([a, b, d, r], j) => j !== bi && Math.hypot(x - a, y - b, z - d) < r * k);
  const core = (stage ? BUSH_BLOBS.slice(0, 3) : BUSH_BLOBS).map(([x, y, z, r]) => { // 심지: 잎 사이로 보이는 그늘. 밑면은 땅에 묻는다
    const g = mergeVertices(new THREE.IcosahedronGeometry(r * [0.84, 0.72, 0.66][stage], 0).deleteAttribute('uv').deleteAttribute('normal')).rotateY(rand() * 6.28), p = g.attributes.position;
    const nor = new Float32Array(p.count * 3), col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      p.setXYZ(i, x + v.x, Math.max(-0.04, y + v.y), z + v.z);
      light(col, i, sunny(y + v.y), 0.66, 0.5);
      v.normalize().toArray(nor, i * 3);
    }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const put = (x, y, z, n, size, lum) => {
    light(c, 0, sunny(y), lum * (0.92 + rand() * 0.22), 0.5, 1.12);
    const warm = (rand() - 0.5) * 0.18;
    cards.push({ p: [x, y, z], n, c: [c[0] * (1 + warm), c[1], c[2] * (1 - warm)], size: size * (0.84 + rand() * 0.34), turn: Math.floor(rand() * 16) });
  };
  BUSH_BLOBS.forEach(([x, y, z, r], bi) => {
    const N = Math.ceil((4 * Math.PI * r * r) / (gap * gap) * 1.9), turn = rand() * 6.28;
    for (let k = 0; k < N; k++) {
      const ny = 1 - (2 * k + 1) / N, rr = Math.sqrt(1 - ny * ny), a = turn + k * 2.39996;
      const px = x + Math.cos(a) * rr * r * 0.92, py = y + ny * r * 0.92, pz = z + Math.sin(a) * rr * r * 0.92;
      if (py < 0.07 || inside(px, py, pz, bi, 0.8) || cards.some(({ p: [a1, b1, c1] }) => Math.hypot(px - a1, py - b1, pz - c1) < gap * 0.84)) continue;
      v.set(px, Math.max(0, py - 0.14) * 1.1, pz).normalize(); // 풀숲 가운데에서 바깥으로: 아래쪽 뒤편 판이 옆을 봐야 셰이더가 접는다 (위로 기울이면 안 접혀 가려진 잎까지 칠했다)
      put(px, Math.max(py, 0.13), pz, v.toArray(), wide * (py < 0.2 ? 0.66 : 1), 1); // 땅에 닿는 잎은 작게: 크면 땅에 일자로 잘려 보인다
    }
  });
  for (let k = 0; k < shoots; k++) { // 새순: 꼭대기와 어깨에서 삐죽
    const a = k * 2.4 + rand(), d = 0.06 + 0.5 * Math.sqrt(k / shoots);
    put(Math.cos(a) * d, 0.86 - d * d * 1.5 + rand() * 0.12, Math.sin(a) * d, [0, 1, 0], wide * (0.5 + rand() * 0.25), 1.06);
  }
  return leafy(wrapUv(mergeGeometries(core), 0.3, 1), cards, 'leaf');
}

// ── 바늘잎나무 (소나무·전나무) ──────────────────────────────
// 가지 층: 가지 끝은 길고 처지고 사이는 안으로 깊이 들어간다. 가지마다 길이가 조금씩 달라 손으로 다듬은 듯하다
// 층 위쪽은 윗층에 가려 안 보이므로 아예 만들지 않는다 (맨 위층만 뾰족한 끝까지)
// 가까이와 멀리는 층마다 가지 끝과 비탈에 바늘잎 가지 판을 둘러 윤곽이 바늘잎으로 보이게 한다 (아주 멀리는 층만)
// M: 거리별 모양 (부르는 곳이 쓰던 말 그대로): 기본 가까이 · 21 멀리 · 12 아주 멀리
const PINE = [[0.92, 1.05, 1.12], [1.5, 1.0, 0.94], [2.08, 0.94, 0.75], [2.62, 0.86, 0.55], [3.1, 0.82, 0.35]]; // [밑 높이, 층 높이, 반지름]
export function pineCanopy(seed = 11, M = 24) {
  const rand = seeded(seed), stage = M >= 24 ? 0 : M > 12 ? 1 : 2;
  const arms = [7, 5, 5][stage], tiers = stage === 2 ? [PINE[0], [1.75, 1.2, 0.84], [2.75, 1.17, 0.5]] : PINE;
  const pos = [], col = [], index = [], below = [], n = arms * 2;
  tiers.forEach(([yb, h, R], ti) => {
    const last = ti === tiers.length - 1, turn = rand() * 6.28, base = pos.length / 3;
    const put = (x, y, z, v) => { pos.push(x, y, z); const k = clamp((y - 0.8) / 3.1, 0, 1), s = v * (0.72 + 0.36 * k); col.push(s * (0.92 + 0.1 * k), s, s * (1.08 - 0.12 * k)); };
    const slim = stage === 2 ? 1 : 0.84, len = Array.from({ length: arms }, () => (0.93 + rand() * 0.14) * slim); // 가지 판 안쪽으로
    const up = tiers[ti + 1], t = last ? 0.5 : 1 - (up[0] + up[1] * 0.1 + 0.08 - yb) / h; // 윗층 가지 사이로 틈이 보이지 않을 만큼만 올린다
    for (let k = 0; k < n; k++) { // 안쪽 고리: 윗층 밑에 숨는다
      const a = turn + (k / n) * Math.PI * 2;
      put(Math.cos(a) * R * t, yb + h * (1 - t), Math.sin(a) * R * t, last ? 0.98 : 0.7); // 윗층 그늘
    }
    for (let k = 0; k < n; k++) { // 바깥 고리: 짝수는 가지 끝, 홀수는 가지 사이
      const a = turn + (k / n) * Math.PI * 2, tip = k % 2 === 0, r = R * (tip ? len[k / 2] * 1.06 : 0.76 * slim);
      put(Math.cos(a) * r, yb + (tip ? -0.13 * h : 0.1 * h), Math.sin(a) * r, tip ? 1.14 : 0.86);
    }
    put(0, yb + h * 0.3, 0, 0.42); // 밑면 가운데 (짙은 그늘)
    const under = base + n * 2;
    for (let k = 0; k < n; k++) {
      const q = (k + 1) % n, a0 = base + k, a1 = base + q, b0 = base + n + k, b1 = base + n + q;
      if (k % 2) index.push(a0, a1, b0, a1, b1, b0); else index.push(a0, a1, b1, a0, b1, b0); // 가지 등이 솟게 대각선을 맞춘다
      below.push(under, b0, b1);
    }
    if (last) { put(0, yb + h, 0, 1.12); const top = base + n * 2 + 1; for (let k = 0; k < n; k++) index.push(top, base + ((k + 1) % n), base + k); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // 면 방향은 윗면만으로 구한다: 아랫면까지 섞으면 가지 끝이 옆을 보게 되어 햇빛도 눈(seasonLeaves)도 안 받는다
  g.setIndex(index);
  g.computeVertexNormals();
  for (const v of new Set(below)) if (!index.includes(v)) g.attributes.normal.setXYZ(v, 0, -1, 0);
  const nor = g.attributes.normal, v = new THREE.Vector3();
  tiers.forEach((_, ti) => { for (let k = 0; k < n; k++) { const i = ti * (n * 2 + 1) + k; v.fromBufferAttribute(nor, i); v.y *= 0.35; v.normalize().toArray(nor.array, i * 3); } }); // 윗층 밑으로 들어가는 쪽은 옆을 보게: 눈은 가지 끝에만 얹힌다
  g.setIndex([...index, ...below]);
  dropUv(g, 1.5);
  if (stage === 2) return g;
  for (let i = 0; i < g.attributes.color.array.length; i++) g.attributes.color.array[i] *= 0.8; // 가지 판 사이로 보이는 속은 그늘
  const cards = [], size = stage ? 0.95 : 0.74;
  tiers.forEach(([yb, h, R], ti) => {
    const rings = stage ? [[0.92, 0.1, 8]] : [[0.97, 0.02, 11], [0.66, 0.36, 7]]; // [축에서, 높이, 판 수]
    for (const [out, up, n0] of rings) {
      const n = Math.max(4, Math.round(n0 * (0.45 + R * 0.5))), turn0 = rand() * 6.28;
      for (let k = 0; k < n; k++) {
        const a = turn0 + ((k + rand() * 0.5) / n) * 6.283, r = R * out * (0.9 + rand() * 0.16), y = yb + up * h + (rand() - 0.5) * 0.12;
        const l = clamp((y - 0.8) / 3.1, 0, 1), s = (0.78 + 0.34 * l) * (0.92 + rand() * 0.2);
        v.set(Math.cos(a), 0.75, Math.sin(a)).normalize();
        cards.push({ p: [Math.cos(a) * r, y, Math.sin(a) * r], n: v.toArray(), c: [s * (0.94 + 0.08 * l), s, s * (1.06 - 0.1 * l)], size: size * (0.62 + R * 0.36) * (0.9 + rand() * 0.2), turn: [15, 0, 0, 1][Math.floor(rand() * 4)] });
      }
    }
  });
  cards.push({ p: [0, 3.72, 0], n: [0, 1, 0], c: [1.08, 1.1, 1], size: 0.5 }); // 꼭대기
  return leafy(g, cards, 'needle');
}

// ── 늪 나무 ──────────────────────────────────────────────
// 버드나무: 둥근 머리에서 늘어진 잎 커튼 한 겹. 안팎 두 면으로 닫혀 밑에서 올려다봐도 뚫리지 않는다
// 가닥 느낌은 세로로 길게 늘어난 결과 길이가 제각각인 밑단이 낸다 (뾰족한 가닥을 따로 달면 고드름, 밑단이 고르면 자루처럼 보였다)
// 밑단 쪽(y 2.3 아래, 축에서 0.55m 밖)은 hangToon 이 그네처럼 흔든다
export function willowCanopy(seg = [10, 6]) {
  const stage = seg[0] >= 10 ? 0 : 1, M = stage ? 10 : 18, rand = seeded(41);
  // 속 커튼은 잎가지 판보다 짧고 좁다: 밑단의 들쭉날쭉한 가닥은 판이 낸다
  const prof = stage ? [[0.5, 2.85], [0.88, 2.4], [0.98, 1.9], [0.94, 1.5], [0.8, 1.75], [0.6, 2.25]]
    : [[0.42, 2.95], [0.76, 2.62], [0.94, 2.25], [1.0, 1.8], [0.96, 1.45], [0.82, 1.7], [0.64, 2.25]];
  const hemAt = stage ? 3 : 4, pos = [0, 3.05, 0], col = [], index = [], c0 = new Float32Array(3);
  light(c0, 0, 1, 1, 0.62, 1.1); col.push(...c0);
  prof.forEach(([r, y], ri) => {
    for (let k = 0; k < M; k++) {
      const a = (k / M) * Math.PI * 2, low = 1 - smoothstep(y, 1.0, 3.0);
      const fold = Math.sin(a * 7 + 0.6) * 0.55 + Math.sin(a * 4 + 2.1) * 0.45; // 가닥 묶음: 솟은 곳은 길고 밝게, 골은 짧고 어둡게
      const hem = ri >= hemAt && ri <= hemAt + 1 ? fold * 0.26 + Math.sin(a * 3 - 0.4) * 0.12 : 0;
      const rr = r * (1 + fold * 0.085 * low + Math.sin(a * 3 + 1) * 0.03);
      pos.push(Math.cos(a) * rr, y - hem, Math.sin(a) * rr);
      light(c0, 0, clamp((y - 1.0) / 2.2, 0, 1), ri > hemAt ? 0.6 : 1 + fold * 0.13 * low, 0.66, 1.1);
      col.push(...c0);
    }
  });
  const at = (ri, k) => 1 + ri * M + (k % M);
  for (let k = 0; k < M; k++) {
    index.push(0, at(0, k + 1), at(0, k));
    for (let ri = 0; ri < prof.length - 1; ri++) index.push(at(ri, k), at(ri, k + 1), at(ri + 1, k), at(ri, k + 1), at(ri + 1, k + 1), at(ri + 1, k));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  for (let i = 0; i < g.attributes.color.array.length; i++) g.attributes.color.array[i] *= 0.84;
  const cards = [];
  for (const [r, y, n, size] of stage ? [[0.35, 2.85, 3, 1.3], [0.98, 2.3, 7, 1.35], [1.1, 1.45, 8, 1.35]] : [[0.2, 3.0, 3, 0.9], [0.62, 2.78, 8, 1.0], [0.98, 2.4, 12, 1.05], [1.12, 1.85, 13, 1.1], [1.12, 1.35, 14, 1.15]]) {
    const turn = rand() * 6.28;
    for (let k = 0; k < n; k++) {
      const a = turn + ((k + rand() * 0.6) / n) * 6.283, rr = r * (0.94 + rand() * 0.1), yy = y + (rand() - 0.5) * 0.3;
      light(c0, 0, clamp((yy - 0.9) / 2.1, 0, 1), 0.94 + rand() * 0.18, 0.7, 1.1);
      const m = new THREE.Vector3(Math.cos(a), y > 2.4 ? 1 : 0.35, Math.sin(a)).normalize();
      cards.push({ p: [Math.cos(a) * rr, yy, Math.sin(a) * rr], n: m.toArray(), c: [...c0], size: size * (0.9 + rand() * 0.25) });
    }
  }
  return leafy(dropUv(g, 1.25), cards, 'strand');
}
// 늪 고사목: 잎 없이 앙상한 마른 가지 (가지 색은 tintOf 의 잿빛을 곱한다 · 초록이 아니라 봄꽃·단풍으로 안 바뀐다)
export function deadCanopy(sides = 5) {
  const parts = [], UP = new THREE.Vector3(0, 1, 0);
  const branch = (x0, y0, z0, x1, y1, z1, r, end = 0.55) => {
    const v = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), len = v.length();
    const g = new THREE.CylinderGeometry(r * end, r, len, sides, 1, true).translate(0, len / 2, 0); // 끝을 막지 않는다: 밑은 줄기에 박히고 끝은 가늘어 안 보인다
    parts.push(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.normalize())).translate(x0, y0, z0));
  };
  branch(0, 1.3, 0, 0.05, 2.6, -0.05, 0.13, 0.3); // 줄기 끝 (가지가 갈라지는 기둥)
  for (const [a, y, out, up] of [[0.3, 1.6, 0.9, 0.7], [2.4, 1.85, 0.8, 0.8], [4.3, 1.7, 0.85, 0.55], [1.4, 2.25, 0.6, 0.6], [3.5, 2.35, 0.55, 0.7]]) {
    const x = Math.cos(a) * out, z = Math.sin(a) * out;
    branch(0, y, 0, x, y + up, z, 0.075, 0.5);
    branch(x, y + up, z, x * 1.35 + Math.cos(a + 1) * 0.2, y + up + 0.3, z * 1.35 + Math.sin(a + 1) * 0.2, 0.038, 0.2); // 잔가지
    branch(x * 0.6, y + up * 0.6, z * 0.6, x * 0.75 + Math.cos(a - 1.1) * 0.3, y + up + 0.15, z * 0.75 + Math.sin(a - 1.1) * 0.3, 0.032, 0.2);
  }
  const g = mergeGeometries(parts), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill(0.8 + 0.2 * smoothstep(p.getY(i), 1.2, 3.0), i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.attributes.uv.array.fill(0); // 잎 결 없이
  return g;
}

// ── 줄기 ────────────────────────────────────────────────
// 밑동에서 뿌리로 이어지는 한 덩이. 뿌리는 길이와 굽은 쪽이 저마다 다르고, 땅에 가까울수록 길게 뻗다가 땅속으로 스민다
// 둘레 칸은 뿌리마다 넷: 골 · 왼 어깨 · 등 · 오른 어깨 (뿌리 위쪽은 골과 등만)
// roots: [방향, 뻗는 길이(m), 굽음(rad)] · rings: [높이, 골 반지름, 뿌리가 뻗는 정도 0~1, x 치우침, z 치우침] 아래부터
// lean: 처음 몇 고리까지 뿌리 네 칸을 쓸지 · half: 뿌리 너비의 반(m) · cut: 위가 잘린 그루터기 · cap: 쓰러지면 보이는 밑면 · tile: 껍질 그림이 둘레를 도는 횟수 · long: 그림 한 장의 길이(m)
const ROOTS = [[0.25, 0.56, 0.4], [1.5, 0.34, -0.3], [2.65, 0.5, 0.35], [4.0, 0.3, 0.35], [5.15, 0.46, -0.4]];
function rooted(rings, { roots = ROOTS, lean = 4, half = 0.075, cut = false, cap = false, shade = 1.5, tile = 1, long = 1.3, bark = [1, 1, 1], wood = [1, 1, 1] } = {}) {
  const pos = [], col = [], uv = [], index = [], n = roots.length, rows = [], TAU = Math.PI * 2;
  const put = (x, y, z, v, c, a, b) => { pos.push(x, y, z); col.push(c[0] * v, c[1] * v, c[2] * v); uv.push(a, b); return pos.length / 3 - 1; };
  const run = new Float32Array(n * 4 + 1).fill(0.13); // 칸마다 밑에서부터 겉을 따라 온 길이: 껍질 무늬가 뿌리를 따라 흐른다
  const soil = [0.8, 0.74, 0.66];
  rings.forEach(([y, r, gain, sx = 0, sz = 0], ri) => {
    const row = [], full = ri < lean, step = new Float32Array(n * 4 + 1);
    for (let k = 0; k <= n * 4; k++) {
      if (!full && k % 2) { row.push(-1); continue; }
      const m = Math.floor(k / 4) % n, part = k % 4, [a0, reach, bend] = roots[m], turn = k === n * 4 ? TAU : 0;
      const prev = roots[(m + n - 1) % n][0] - (m ? 0 : TAU), ridge = r + reach * gain;
      let a = a0 + bend * gain * gain, rr = ridge;
      if (!part) { a = (a0 + prev) / 2; rr = r * (1 - gain * 0.12); } // 골
      else if (part !== 2) { const w = Math.min((half * (0.75 + reach) * (1.25 - gain * 0.35)) / ridge, (a0 - prev) * 0.3); a += part === 1 ? -w : w; rr = r + reach * gain * 0.86; } // 어깨
      a += turn;
      const x = Math.cos(a) * rr + sx, z = Math.sin(a) * rr + sz, low = 1 - smoothstep(y, -0.02, 0.16); // 땅에 닿는 곳은 흙빛
      const v = (part === 2 ? 1 + 0.08 * gain : part ? 0.97 : 1 - 0.42 * gain) * (0.9 + 0.1 * smoothstep(y, 0, 0.6)) * (cut ? 1 : 1 - 0.3 * smoothstep(y, shade - 0.55, shade));
      if (ri) { const q = rows[ri - 1][k] * 3; run[k] += step[k] = Math.hypot(x - pos[q], y - pos[q + 1], z - pos[q + 2]) / long; }
      row.push(put(x, y, z, v, bark.map((c, i) => c * (1 + (soil[i] - 1) * low)), (k / (n * 4)) * tile, run[k]));
    }
    if (!full) for (let k = 1; k < n * 4; k += 2) run[k] += (step[k - 1] + step[k + 1]) / 2; // 어깨 칸이 없는 고리도 길이는 이어 잰다
    rows.push(row);
  });
  for (let i = 0; i < rows.length - 1; i++) {
    const A = rows[i], B = rows[i + 1];
    for (let k = 0; k < n * 4; k += 2) {
      if (A[k + 1] < 0) index.push(A[k], B[k], A[k + 2], A[k + 2], B[k], B[k + 2]);
      else if (B[k + 1] < 0) index.push(A[k], B[k], A[k + 1], A[k + 1], B[k], B[k + 2], A[k + 1], B[k + 2], A[k + 2]);
      else for (const q of [k, k + 1]) index.push(A[q], B[q], A[q + 1], A[q + 1], B[q], B[q + 1]);
    }
  }
  rows.forEach((row) => row.forEach((v, k) => { if (v >= 0) uv[v * 2 + 1] -= run[k]; })); // 줄기 위쪽 높이를 맞춘다: 안 맞추면 자작나무 가로 무늬가 꺾인다
  const face = (row, y, k, size, up) => { // 잘린 면: 가운데 점에서 부채꼴 (나이테는 셰이더가 그린다)
    const ids = row.filter((v) => v >= 0), far = Math.max(...ids.map((v) => Math.hypot(pos[v * 3], pos[v * 3 + 2]))), c = put(0, y, 0, 1, wood, 20.5, 0.5);
    const edge = ids.map((v) => { const x = pos[v * 3] * k, z = pos[v * 3 + 2] * k; return put(x, pos[v * 3 + 1] + (up ? 0.012 * size : 0), z, 0.96, wood, 20.5 + (x / far) * 0.49, 0.5 + (z / far) * 0.49); });
    for (let q = 0; q < edge.length - 1; q++) index.push(c, edge[up ? q + 1 : q], edge[up ? q : q + 1]);
    return edge;
  };
  if (cap) face(rows[0], rings[0][0], 1, 1, false);
  if (cut) { // 껍질 테두리가 살짝 남고 그 안이 잘린 면
    const top = rows.at(-1), edge = face(top, rings.at(-1)[0] + 0.012, 0.86, 1, true), ids = top.filter((v) => v >= 0);
    const rim = ids.map((v, q) => put(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], 0.72, bark, 0, 0)), inn = edge.map((v) => put(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], 0.8, bark, 0, 0));
    for (let q = 0; q < ids.length - 1; q++) index.push(rim[q], inn[q], rim[q + 1], rim[q + 1], inn[q], inn[q + 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const row of rows) { const p = row[0], q = row[n * 4]; a.fromBufferAttribute(N, p).add(b.fromBufferAttribute(N, q)).normalize(); N.setXYZ(p, a.x, a.y, a.z); N.setXYZ(q, a.x, a.y, a.z); } // 이음매
  return g;
}
// far: 멀리 있는 칸에 쓸 거친 모양 (swapLod) · 2 는 잎에 거의 가려 기둥만
const post = (rings) => { // 뿌리 없는 기둥
  const g = new THREE.CylinderGeometry(rings[1][1], rings[0][1], rings[1][0] - rings[0][0], 5, 1, true).translate(0, (rings[0][0] + rings[1][0]) / 2, 0), p = g.attributes.position;
  return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => Array(3).fill(p.getY(i) > 0.7 ? 0.7 : 0.9)).flat(), 3));
};
export function trunkGeometry(far = false) {
  if (far === 2) return post([[0, 0.28], [1.45, 0.15]]);
  if (far) return rooted([[-0.12, 0.235, 0.8], [0.15, 0.215, 0.24], [1.5, 0.15, 0]], { lean: 0 });
  return rooted([[-0.13, 0.235, 1], [0.045, 0.226, 0.62], [0.13, 0.212, 0.3], [0.34, 0.188, 0.08], [1.6, 0.15, 0]], { cap: true });
}
// 늪 나무 줄기: 밑동이 치마처럼 넓게 퍼지고(물에 선 나무) 뿌리 끝에서 무릎뿌리(물 위로 다시 솟은 뿌리)가 돋은 굽은 줄기 · far: 먼 나무용 거친 것
const WET_ROOTS = [[0.4, 0.66, 0.35], [1.55, 0.42, -0.25], [2.9, 0.6, 0.35], [4.05, 0.38, -0.35], [5.3, 0.55, 0.3]];
export function swampTrunk(far = false) {
  if (far) return rooted([[-0.12, 0.3, 0.8], [0.26, 0.23, 0.28], [2.1, 0.12, 0]], { roots: WET_ROOTS, lean: 0, shade: 2.3 });
  const body = rooted([[-0.13, 0.3, 1], [0.06, 0.285, 0.66], [0.2, 0.25, 0.36], [0.5, 0.2, 0.13, 0.02], [1.15, 0.155, 0.02, 0.055, 0.02], [2.1, 0.11, 0]], { roots: WET_ROOTS, half: 0.095, cap: true, shade: 2.3 });
  const knees = [[0, 1.0, 0.3], [2, 0.93, 0.2], [4, 0.95, 0.25]].map(([k, d, h], i) => { // 뿌리 끝을 따라 크고 작게, 바깥으로 살짝 기운 혹
    const a = WET_ROOTS[k][0] + WET_ROOTS[k][2] + (i % 2) * 0.16, r = 0.03 + h * 0.16, g = new THREE.LatheGeometry([[r * 2.1, -0.03], [r, h * 0.3], [r * 0.6, h * 0.85], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)), 5);
    g.rotateZ(-0.22).rotateY(-a).translate(Math.cos(a) * d, 0, Math.sin(a) * d);
    const p = g.attributes.position, U = g.attributes.uv.array;
    for (let q = 0; q < U.length; q++) U[q] = U[q] * 0.3 + 0.1;
    return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, q) => { const v = 0.78 + 0.3 * smoothstep(p.getY(q), 0, h); return [v, v * 0.98, v * 0.95]; }).flat(), 3));
  });
  return mergeGeometries([body, ...knees]);
}
// 그루터기: 나무를 베고 남은 밑동. bark·wood: 껍질과 속살 색 (꼭짓점에 칠한다) · top: 높이 · wide: 굵기
const rgb = (c) => new THREE.Color(c).toArray();
export function stumpGeometry(bark = 0xc0905c, { top = 0.3, wide = 1, wood = 0xf0d29c } = {}) {
  const rings = [[-0.13, 0.25, 1], [0.045, 0.243, 0.62], [0.13, 0.234, 0.3], [top, 0.222, 0.08]].map(([y, r, g]) => [y, r * wide, g]);
  return rooted(rings, { cut: true, bark: rgb(bark), wood: rgb(wood) });
}
// 아주 굵은 고목 (깊은 숲): oldTrunk 반지름 r · 높이 h 줄기, bigStump 그 그루터기 (고목 마당 던전)
const oldRoots = (r, k = 1) => [[0.3, 1.5, 0.25], [1.15, 0.9, -0.2], [2.0, 1.35, 0.2], [2.95, 1.05, -0.25], [3.85, 1.5, 0.2], [4.75, 0.85, 0.2], [5.55, 1.25, -0.2]].map(([a, d, b]) => [a, d * r * k, b]);
export function oldTrunk(r, h) {
  return rooted([[-0.2, r, 1], [0.3, r * 0.97, 0.64], [0.75, r * 0.93, 0.34], [1.9, r * 0.86, 0.1], [h * 0.55, r * 0.8, 0.03], [h, r * 0.76, 0]], { roots: oldRoots(r), half: 0.3 * r, tile: 3, long: 2.3 * r, shade: h + 1 });
}
export function bigStump(r, h) {
  return rooted([[-0.15, r, 1], [0.18, r * 0.97, 0.6], [0.45, r * 0.94, 0.3], [h, r * 0.86, 0.06]], { roots: oldRoots(r, 0.85 / r), half: 0.3 * r, tile: 3, long: 2.3 * r, cut: true, bark: rgb(0x7a5636), wood: rgb(0xe0ba80) });
}
export const BIRCH_BARK = 0xf0ebe0; // 자작나무 흰 줄기 (검은 가로 무늬는 결 그림이 그린다)

// 같은 모양이라도 나무마다 홀쭉하거나 펑퍼짐하게 [가로, 세로] 배율 (그리는 값은 그대로). 자리로 정해 모두의 화면에서 같다
export function treeStretch({ x, z }) {
  const f = (v) => v - Math.floor(v);
  return [0.93 + 0.14 * f(x * 0.731 + z * 0.317), 0.9 + 0.22 * f(x * 0.419 - z * 0.853)];
}
