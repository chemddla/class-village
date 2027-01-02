// 물: 강 · 바다 · 호수 · 연못. 설계: docs/물_설계.md · 점검: water.check.js
// 예전에는 바탕·물살·파도·물거품·윤슬을 반투명하게 네댓 겹 겹쳐 그렸다. 지금은 물 한 곳을 불투명한 면 한 장으로 그리고 모두 셰이더 안에서 섞는다
// (겹쳐 칠하는 일이 없어 가볍다. 바닷가 모래 위로 올라오는 물거품만 반투명한 띠 하나가 더 있다)
// 물빛은 깊이가 정한다: 얕으면 바닥의 모래·자갈과 그 위에 어른거리는 빛그물이 비치고, 깊으면 붉은빛부터 사라져 푸르러진다
// 물낯은 비스듬히 볼수록 하늘빛을 되비추고(하루 시간·날씨를 따라간다), 잔물결이 해를 향한 곳이 반짝인다 (윤슬)
import * as THREE from 'three';
import { HALF, BEACH, RIVER_HALF_WIDTH, riverCenterZ, shoreN, islandN, islandRadius } from '../../shared/world.js';
import { toon, noSnow, cullMesh, CLOUD_SHADE, LINES } from './materials.js';
import { groundTex } from './ground-tex.js';

export const SEA_Y = -0.03; // 바닷물 높이 (강물 -0.06 보다 살짝 위라 강이 바다에 묻혀 끝난다)
export const RIVER_Y = -0.06;
const WET = 0.35; // m: 바닷물과 모래가 만나는 선은 해안선에서 이만큼 안쪽 (village.js buildGround 의 바닥 기울기)
const RIVER_WET = RIVER_HALF_WIDTH + 0.06; // m: 강 가운데에서 물과 둑이 만나는 선까지

// ── 물결 그림 한 장 (256²) ──
//   R·G 잔물결의 기울기 (가로·세로) · B 바닥에 어른거리는 빛그물 · A 물거품 그물 (값이 곧 차례: A > 1 - k 인 곳이 꼭 k 만큼)
// 늪·숲 샘·오아시스 물(nature.js rippleInto)도 이 그림을 읽는다: 칸 배치를 바꾸면 그쪽도 함께 고친다
// 가로세로 이음매가 없고, 물마다 크기·빠르기를 달리해 두 번 겹쳐 읽어 되풀이되는 티를 지운다
const N = 256;
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 그물: 흩어 놓은 점들의 경계선 (가장 가까운 두 점까지 거리의 차이가 작은 곳). n: 한 변의 칸 수 · bx·by·k: 읽을 자리를 물결 기울기만큼 비튼다
function net(rand, n, sharp, bx, by, k) {
  const W = n + 4, qx = new Float32Array(W * W), qy = new Float32Array(W * W), out = new Float32Array(N * N); // 둘레에 두 칸씩 맞은편 점을 덧댄다
  const dots = Array.from({ length: n * n }, () => [0.1 + rand() * 0.8, 0.1 + rand() * 0.8]);
  for (let v = 0; v < W; v++) for (let u = 0; u < W; u++) { const p = dots[((v - 2 + n) % n) * n + ((u - 2 + n) % n)]; qx[v * W + u] = u + p[0]; qy[v * W + u] = v + p[1]; }
  for (let i = 0; i < out.length; i++) {
    const x = ((i & (N - 1)) / N + bx[i] * k) * n + 2, y = ((i >> 8) / N + by[i] * k) * n + 2, cx = Math.floor(x), cy = Math.floor(y);
    let a = 99, b = 99; // 거리의 제곱
    for (let v = cy - 1; v <= cy + 1; v++) for (let o = v * W + cx - 1, e = o + 3; o < e; o++) {
      const dx = qx[o] - x, dy = qy[o] - y, d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    out[i] = Math.exp((Math.sqrt(a) - Math.sqrt(b)) * sharp);
  }
  return out;
}
export function waterPixels() {
  const rand = seeded(20270102), sx = new Float32Array(N * N), sy = new Float32Array(N * N), px = new Uint8Array(N * N * 4);
  // 잔물결: 마루가 뾰족하고 골이 넓은 물결 여럿을 더한다. 물결 수가 정수라 이음매가 없고, 한 바퀴를 표로 만들어 두어 금방 끝난다
  for (let w = 0; w < 26; w++) {
    const a = rand() * 6.283, k = 2 + 13 * (w / 26) ** 1.3, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), len = Math.hypot(kx, ky), ph = rand() * 6.283;
    if (!len) continue;
    const row = Float32Array.from({ length: N }, (_, i) => { const t = (i / N) * 6.283185 + ph; return Math.exp(1.3 * (Math.sin(t) - 1)) * Math.cos(t) * len ** -0.25; });
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const v = row[(kx * x + ky * y) & (N - 1)]; sx[i] += (v * kx) / len; sy[i] += (v * ky) / len; }
  }
  let top = 0;
  for (let i = 0; i < sx.length; i++) top = Math.max(top, Math.abs(sx[i]), Math.abs(sy[i]));
  const bend = (n, sharp, k) => net(rand, n, sharp, sx, sy, k / top);
  const light = bend(6, 5.5, 0.045), big = bend(7, 4, 0.05), mid = bend(15, 3, 0.02);
  // 물거품은 값을 차례(0~1)로 바꾼다: 셰이더에서 문턱값이 곧 거품이 덮는 넓이가 된다
  const STEP = 4096, foam = new Uint16Array(N * N), rank = new Uint32Array(STEP + 1);
  for (let i = 0; i < foam.length; i++) { foam[i] = (big[i] * 0.6 + mid[i] * 0.4) * (STEP - 1); rank[foam[i] + 1]++; }
  for (let k = 0; k < STEP; k++) rank[k + 1] += rank[k];
  for (let i = 0; i < sx.length; i++) {
    px[i * 4] = 127.5 + (sx[i] / top) * 127; px[i * 4 + 1] = 127.5 + (sy[i] / top) * 127; px[i * 4 + 2] = light[i] * 255; px[i * 4 + 3] = (rank[foam[i]] / (N * N)) * 255;
  }
  return px;
}
let tex = null;
export function waterTex() {
  if (tex) return tex;
  tex = new THREE.DataTexture(waterPixels(), N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter; // 멀리서는 잔물결이 저절로 잦아들어 자글거리지 않는다
  tex.generateMipmaps = true;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

const GLINT = { value: 1 }; // 윤슬 밝기: 햇빛을 따라간다 (맑은 낮 1 · 흐린 날과 밤에는 옅게)
export const updateWater = () => { GLINT.value = CLOUD_SHADE.value; };

// 물 재질이 함께 쓰는 조각
// wDx·wDy: 한 화소가 덮는 땅. 갈라지는 길(if) 안에서도 그림을 제 크기로 읽게 미리 재 둔다 → 얕은 물에서만 바닥 그림을 읽을 수 있다
const WATER_GLSL = `
uniform sampler2D uWaterTex;
uniform sampler2D uGroundTex;
uniform float uGlint;
uniform float uCurve;
uniform vec2 uCurveCenter;
uniform float uFine;
uniform vec3 uDeep;
uniform vec3 uBed;
varying vec3 vW;
vec2 wDx, wDy;
vec2 wSlope = vec2(0.0);
float wFoam = 0.0;
float wThick = 1.0; // 거품의 두께 0~1: 얇은 곳은 푸르스름하게 비친다
vec2 rippleAt(vec2 q) { return texture2D(uWaterTex, q).rg * 2.0 - 1.0; }
vec4 waterRead(vec2 q, float k) { return textureGrad(uWaterTex, q * k, wDx * k, wDy * k); }
// 물속: p 땅 자리(m) · depth 깊이 · 얕으면 바닥의 모래·자갈과 빛그물, 깊으면 uDeep
vec3 waterBody(vec2 p, float depth) {
  vec3 pass = exp(-depth * vec3(2.3, 0.72, 0.62)); // 붉은빛부터 사라진다
  vec3 bed = uBed;
  if (depth < 1.6) {
    vec2 r = p + wSlope * (0.1 + depth * 0.5); // 물결에 바닥이 일렁여 보인다
    float net = min(waterRead(r + uTime * vec2(0.09, 0.05), 0.33).b, waterRead(vec2(r.y, -r.x) - uTime * vec2(0.06, 0.08), 0.27).b);
    if (uFine > 0.0) bed *= 1.0 + (textureGrad(uGroundTex, r * 0.3, wDx * 0.3, wDy * 0.3).g - 0.5) * 1.1;
    bed *= 0.84 + net * 1.3 * smoothstep(0.0, 0.3, depth) * (0.35 + 0.65 * uGlint);
  }
  return mix(uDeep, bed, pass);
}`;
// 빛을 다 칠한 뒤: 비스듬히 볼수록 하늘빛을 되비추고, 해를 향한 잔물결이 반짝인다
const WATER_LIGHT = `{
  vec3 wV = normalize(vViewPosition) * mat3(viewMatrix);
  vec2 wFar = (vCvWorld - uCurveCenter) * uCurve; // wFar: 둥근 지평선만큼 먼 물낯이 뒤로 기운다
  vec3 wN = normalize(vec3(wFar.x - wSlope.x, 1.0, wFar.y - wSlope.y));
#ifdef USE_FOG
  vec3 wSky = fogColor;
#else
  vec3 wSky = vec3(0.86, 0.93, 0.96);
#endif
  float wBack = 1.0 - clamp(dot(wN, wV), 0.0, 1.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, wSky * vec3(0.8, 0.93, 1.04), (0.06 + 0.85 * wBack * wBack * wBack) * (1.0 - wFoam));
#if NUM_DIR_LIGHTS > 0
  if (uGlint > 0.01) {
    // 해와 눈 사이 가운데를 위로 조금 세운다: 해를 등지고 보아도 윤슬이 조금은 보이게. 해를 마주 볼 때는 문턱을 높여 하얗게 뭉치지 않게 한다
    vec3 wH = normalize(directionalLights[0].direction * mat3(viewMatrix) + wV + vec3(0.0, 0.9, 0.0));
    vec2 wT = wSlope * 1.3 + (waterRead(vCvWorld + uTime * vec2(0.11, -0.07), 1.15).rg - 0.5) * 0.62; // 더 잘게 떨리는 물비늘
    float wS = max(dot(normalize(vec3(-wT.x, 1.0, -wT.y)), wH), 0.0);
    gl_FragColor.rgb += vec3(1.0, 0.97, 0.88) * (smoothstep(0.0, 0.008, wS - mix(0.981, 0.9965, smoothstep(0.93, 0.995, wH.y))) * 0.85 * uGlint * (1.0 - wFoam));
  }
#endif
}`;

// deep: 깊은 물빛 · bed: 바닥 빛 · body: wSlope(잔물결 기울기)·wFoam(물거품 0~1)을 정하고 vec3 water 를 채우는 셰이더 조각 · pre: body 가 쓰는 함수
const withW = (vs) => vs
  .replace('#include <common>', '#include <common>\nattribute vec3 aW;\nvarying vec3 vW;')
  .replace('#include <fog_vertex>', '#include <fog_vertex>\nvW = aW;');
function waterMaterial(key, deep, bed, body, pre = '') {
  const m = noSnow(toon(0xffffff));
  const base = m.onBeforeCompile, before = m.customProgramCacheKey();
  const own = { uDeep: { value: new THREE.Color(deep) }, uBed: { value: new THREE.Color(bed) } };
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    Object.assign(sh.uniforms, own, { uWaterTex: { value: waterTex() }, uGroundTex: { value: groundTex() }, uGlint: GLINT, uFine: LINES.k });
    sh.vertexShader = withW(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `${WATER_GLSL}\n${pre}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
wDx = dFdx(vCvWorld); wDy = dFdy(vCvWorld);
vec3 water;
${body}
diffuseColor.rgb = mix(water, mix(vec3(0.58, 0.76, 0.79), vec3(0.94, 0.97, 0.97), wThick), wFoam);`)
      .replace('float cloudK =', `${WATER_LIGHT}\nfloat cloudK =`);
  };
  m.customProgramCacheKey = () => `${before}-${key}`;
  return m;
}

// 꼭짓점 묶음 → 도형. aW: 물마다 뜻이 다른 세 수 (재질의 body 가 읽는다)
function flat(pts, aw, idx) {
  const g = new THREE.BufferGeometry(), up = new Float32Array(pts.length);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 3));
  g.setIndex(idx);
  return g;
}

// ── 강 ──
const FLOW = 0.55; // m/초: 물살
// 강어귀에서 강과 바다가 함께 쓰는 물빛
const SEA_DEEP = 0x2c86c0, SAND_BED = 0xdcc796;
// 강어귀에서 둑이 벌어지는 정도 (m). toShore: 바닷가까지 남은 거리. 땅(village.js buildGround)도 함께 벌어진다
// 걸을 수 있는 모래(BEACH.walk 1m 안쪽)에서는 벌어지지 않는다: 거기까지 벌리면 물 위에 서게 되고 물로 보이는데 낚시가 안 된다
export const mouthFlare = (toShore) => 2.6 * THREE.MathUtils.smoothstep(BEACH.walk - toShore, 0, 2.2);
// 강 모양을 따라가는 띠. aW = (흐르는 쪽 길이 m, 가운데에서 떨어진 거리 m, 바닷가까지 남은 거리 m)
export function riverGeometry() {
  const n = 320, X = HALF + 18, w = RIVER_HALF_WIDTH + 0.15, pts = [], aw = [], idx = []; // X: 섬 양쪽 바다 밑까지
  for (let i = 0; i <= n; i++) {
    const x = -X + (2 * X * i) / n, zc = riverCenterZ(x), toShore = shoreN(x, zc) - islandN(x, zc), wide = w + mouthFlare(toShore);
    for (const s of [-1, 1]) { pts.push(x, RIVER_Y, zc + s * wide); aw.push(x, s * w, THREE.MathUtils.clamp(toShore, -5, 30)); }
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  return flat(pts, aw, idx);
}
export function buildRiver(group) {
  const mat = waterMaterial('river', 0x3a9ac6, 0xd6c698, `
    vec2 q = vW.xy;
    float mid = 1.0 - abs(q.y) / ${RIVER_WET.toFixed(2)}; // 0 물가 → 1 가운데
    float run = uTime * ${FLOW.toFixed(2)};
    // 물살: 흐르는 쪽으로 길게 늘인 물결 둘이 서로 다른 빠르기로 미끄러진다
    float weave = 1.3 * sin(q.x * 0.23) + 0.6 * sin(q.x * 0.61 + 1.0); // 같은 무늬가 한 줄로 되풀이되지 않게 비틀어 읽는다
    vec2 s1 = rippleAt(vec2(q.x - run * 1.25, q.y * 2.1 + weave) * vec2(0.16, 0.19)), s2 = rippleAt(vec2(q.x - run * 0.8 + 3.0, q.y * 1.7 - weave * 0.8 + sin(uTime * 0.2) * 0.1) * vec2(0.37, 0.33));
    wSlope = (s1 * 0.2 + s2 * 0.16) * smoothstep(-0.1, 0.35, mid);
    float sea = smoothstep(5.0, -1.0, vW.z); // 바다에 다다르면 바닷물빛으로
    float depth = mix(1.35 * mid * (2.0 - mid) + s1.x * 0.12 * mid, 1.5, sea * 0.8);
    water = waterBody(vCvWorld - vec2(run * 0.1, 0.0), max(depth, 0.0));
    water = mix(water, ${glslColor(SEA_DEEP)}, sea * 0.25);
    // 물가에 찰랑이는 얇은 거품과, 물살에 실려 가는 거품 줄
    float bank = mid * ${RIVER_WET.toFixed(2)} + s2.y * 0.05;
    float lace = waterRead(vec2(q.x - run, q.y * 1.5), 0.21).a;
    wFoam = smoothstep(0.1, 0.02, bank) * 0.35 * smoothstep(0.35, 0.7, lace) + smoothstep(0.93, 0.99, lace) * smoothstep(0.25, 0.6, s1.y + 0.25) * 0.3 * smoothstep(0.1, 0.3, mid);
  `);
  group.add(new THREE.Mesh(riverGeometry(), mat));
}
function glslColor(hex) { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; }

// 강 속 돌 둘레의 물살: 돌 앞에서 갈라져 뒤로 흘러가며 흩어지는 거품. 돌 하나에 네모 한 장 (가로 -1.6~4.2, 세로 ±1.7: 돌 크기가 1)
export function wakeGeometry() {
  const at = [[-1.6, 1.7], [4.2, 1.7], [4.2, -1.7], [-1.6, -1.7]];
  return flat(at.flatMap(([x, z]) => [x, 0, z]), at.flatMap(([x, z]) => [x, z, 0]), [0, 1, 2, 0, 2, 3]);
}
export function wakeMaterial() {
  return foamMaterial('river-wake', `
    vec2 q = vW.xy;
    float r = length(q * vec2(0.8, 1.0)), back = max(q.x, 0.0);
    float line = abs(abs(q.y) - (0.95 + back * 0.16)); // 양옆으로 벌어지는 두 줄
    float wake = smoothstep(0.34 + back * 0.05, 0.0, line) * smoothstep(-0.5, 0.3, q.x) * smoothstep(4.0, 0.6, q.x);
    float brow = smoothstep(0.3, 0.0, abs(r - 1.05)) * smoothstep(0.4, -0.6, q.x); // 물살이 부딪는 앞쪽
    float calm = smoothstep(0.9, 0.0, abs(q.y)) * smoothstep(0.3, 0.9, q.x) * smoothstep(3.0, 0.9, q.x) * 0.5; // 돌 바로 뒤의 잔거품
    float lace = texture2D(uWaterTex, vec2(vCvWorld.x - uTime * ${FLOW.toFixed(2)}, vCvWorld.y) * 0.55).a;
    float k = max(max(wake, brow), calm);
    diffuseColor = vec4(${glslColor(0xf0f8fa)}, smoothstep(1.0 - k, 1.25 - k, lace) * min(k * 1.6, 0.85));
  `);
}

// 물 위·모래 위에 얹는 얇은 반투명 그림 (물거품): 색과 투명도를 직접 정하고 빛은 땅과 똑같이 받는다
function foamMaterial(key, body, pre = '') {
  const m = noSnow(toon(0xffffff, { transparent: true, depthWrite: false }));
  const base = m.onBeforeCompile, before = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uWaterTex = { value: waterTex() };
    sh.vertexShader = withW(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `uniform sampler2D uWaterTex;\nvarying vec3 vW;\n${pre}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
  };
  m.customProgramCacheKey = () => `${before}-${key}`;
  return m;
}

// ── 호수·연못 ──
// edge(각도): 가운데에서 물가까지 (m). aW = (물가에서 안으로 들어온 거리, 0, 0)
export function poolSurface(edge, seg = 48) {
  const pts = [], aw = [], idx = [], IN = [-0.15, 0.5, 1.5, 3.2];
  const rows = IN.length;
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2, r = edge(a), c = Math.cos(a), s = Math.sin(a);
    for (const d of IN) { const k = Math.max(r - d, r * 0.15); pts.push(c * k, 0, s * k); aw.push(r - k + 0.1, 0, 0); }
    const j = ((i + 1) % seg) * rows, b = i * rows;
    for (let k = 0; k < rows - 1; k++) idx.push(b + k, b + k + 1, j + k, j + k, b + k + 1, j + k + 1);
    idx.push(b + rows - 1, seg * rows, j + rows - 1);
  }
  const mid = Math.min(...Array.from({ length: seg }, (_, i) => edge((i / seg) * Math.PI * 2)));
  pts.push(0, 0, 0); aw.push(mid, 0, 0);
  return flat(pts, aw, idx);
}
let poolMat = null;
export const poolMaterial = () => poolMat ??= waterMaterial('pool', 0x3b93ae, 0xcbbb8c, `
    vec2 p = vCvWorld;
    // 고인 물: 바람이 쓸고 지나가는 곳만 잔물결이 인다
    vec2 s1 = rippleAt(p * 0.17 - uTime * vec2(0.021, 0.009)), s2 = rippleAt(vec2(p.y, -p.x) * 0.31 + uTime * vec2(0.017, 0.026));
    float wind = smoothstep(-0.25, 0.35, rippleAt(p * 0.021 - uTime * vec2(0.008, 0.004)).x);
    wSlope = (s1 * 0.11 + vec2(-s2.y, s2.x) * 0.09) * (0.35 + 0.65 * wind) * smoothstep(0.0, 0.6, vW.x);
    water = waterBody(p, max(vW.x, 0.0) * 0.5);
    wFoam = smoothstep(0.09, 0.02, vW.x + s1.x * 0.04) * 0.07;
  `);

// ── 바다 ──
// 해안선을 따라 도는 띠: rows 는 해안선에서 바다 쪽으로 잰 거리(m). y: 높이 (숫자 또는 거리 → 높이)
// aW = (해안선을 따라 잰 길이 m, 해안선에서 잰 거리 m, 0)
const SHORE_SEG = 400;
function shoreLine() {
  const out = [];
  let len = 0, prev = null;
  for (let i = 0; i <= SHORE_SEG; i++) {
    const a = ((i % SHORE_SEG) / SHORE_SEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = islandRadius(shoreN(c, s), c, s);
    if (prev) len += Math.hypot(c * r - prev[0], s * r - prev[1]);
    prev = [c * r, s * r];
    out.push({ c, s, r, len });
  }
  return out;
}
export function shoreGeometry(line, rows, y) {
  const yAt = typeof y === 'function' ? y : () => y, R = rows.length, pts = [], aw = [], idx = [];
  line.forEach(({ c, s, r, len }, i) => {
    for (const d of rows) { pts.push(c * (r + d), yAt(d), s * (r + d)); aw.push(len, d, 0); }
    if (i < SHORE_SEG) for (let k = 0; k < R - 1; k++) { const a = i * R + k; idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); }
  });
  return flat(pts, aw, idx);
}

// 섬을 한 바퀴 두르는 띠들을 해안선을 따라 조각내서, 화면 밖·둥근 지평선 너머 조각은 안 그린다 (통째로 두면 바다가 안 보이는 광장에서도 늘 다 그린다)
// 꼭짓점은 함께 쓰고 삼각형만 나눈다. strips: [[띠, 재질]] — 한 번에 준 띠끼리는 둘레 공도 함께 쓴다
const SEA_PARTS = 16; // SHORE_SEG 를 나누어떨어지게
function addShore(group, strips) {
  const v = new THREE.Vector3();
  for (let k = 0; k < SEA_PARTS; k++) {
    const box = new THREE.Box3();
    const meshes = strips.map(([geo, mat]) => {
      const n = geo.index.count / SEA_PARTS, g = new THREE.BufferGeometry();
      for (const name in geo.attributes) g.setAttribute(name, geo.attributes[name]);
      g.setIndex(new THREE.BufferAttribute(geo.index.array.slice(k * n, (k + 1) * n), 1));
      for (const i of g.index.array) box.expandByPoint(v.fromBufferAttribute(geo.attributes.position, i));
      return new THREE.Mesh(g, mat);
    });
    for (const mesh of meshes) group.add(cullMesh(mesh, 3, box.getBoundingSphere(new THREE.Sphere())));
  }
}

const WAVE_EVERY = 9; // 초: 파도가 밀려오는 사이
// 파도의 박자와 바닷가로 올라온 물의 앞 가장자리. 바닷물과 모래 위 물거품이 함께 써서 이음매 없이 이어진다
// len: 해안선 한 바퀴 (m). 굽이의 수가 정수라 한 바퀴 돌아 만나는 곳도 이어진다
const surfGlsl = (len) => {
  const turn = (m) => ((Math.PI * 2 * Math.round(len / m)) / len).toFixed(6);
  return `
// 이 자리 파도의 박자 (0→1 이 한 번): 0 에서 파도가 바닷가에 닿아 물이 모래 위로 올라오기 시작한다. 이웃한 바닷가는 조금씩 어긋난다
float surfTurn(float u) { return uTime * ${(1 / WAVE_EVERY).toFixed(4)} + 0.34 * sin(u * ${turn(120)} + 1.0) + 0.13 * sin(u * ${turn(47)}) + 0.05 * sin(u * ${turn(17)} + 2.0); }
// 물의 앞 가장자리 (해안선에서 잰 거리, 음수가 모래 쪽): 빠르게 올라왔다가 천천히 빠진다. 파도마다·자리마다 올라오는 높이가 다르다
float surfFront(float u, float c, float n) {
  float reach = 1.15 + 0.45 * sin(u * ${turn(23)} + n * 2.4) + 0.3 * sin(u * ${turn(9)} + n * 4.1);
  float ripple = 0.1 * sin(u * ${turn(2.6)} + n * 1.7) + 0.06 * sin(u * ${turn(1.1)} + n * 3.0);
  return ${(-WET + 0.15).toFixed(2)} - (reach + ripple) * smoothstep(0.0, 0.26, c) * (1.0 - smoothstep(0.26, 0.95, c));
}
// 물거품이 덮는 정도: 앞 가장자리는 짙은 한 줄, 그 뒤는 그물처럼 성기다가 흩어진다 · lace: 물거품 그물 그림
float surfFoam(float d, float front, float c, float lace) {
  float x = d - front, left = 1.0 - smoothstep(0.3, 1.0, c);
  float cover = smoothstep(0.3, 0.02, x) * (0.5 + 0.5 * left) + smoothstep(2.3, 0.1, x) * 0.62 * left;
  return smoothstep(0.0, 0.05, x) * smoothstep(1.0 - cover, 1.18 - cover, lace);
}`;
};
// 강어귀인 정도 0~1: 여기서는 모래가 아니라 강물과 만난다
const MOUTH_GLSL = `
float mouthAt(vec2 p) { return abs(p.x) < 110.0 || abs(p.y) > 22.0 ? 0.0 : smoothstep(5.2, 2.6, abs(p.y - (-11.0 + 1.4 * sin(p.x * 0.13) + 0.6 * sin(p.x * 0.31 + 1.2)))); }`;

export function buildSea(group) {
  const line = shoreLine(), surf = surfGlsl(line[SHORE_SEG].len);
  const sea = waterMaterial('sea', SEA_DEEP, SAND_BED, `
    vec2 p = vCvWorld, dir = normalize(p); // dir: 먼바다 쪽
    float u = vW.x, d = vW.y;
    // 너울 · 잔물결 둘
    vec2 s1 = rippleAt(p * 0.045 - uTime * vec2(0.008, 0.005)), s2 = rippleAt(vec2(p.y, -p.x) * 0.13 + uTime * vec2(0.016, 0.011)), s3 = rippleAt(p * 0.34 - uTime * vec2(0.024, 0.041));
    wSlope = s1 * 0.13 + vec2(-s2.y, s2.x) * 0.13 + s3 * 0.1;
    float depth = max(d + ${WET.toFixed(2)}, 0.0);
    depth = depth * 0.2 + depth * depth * 0.006;
    if (d < 15.0) {
      float mouth = mouthAt(p) * smoothstep(9.0, 2.0, d);
      if (mouth > 0.0 && d < -0.2 + s3.x * 0.5) discard; // 강 위에 얹힌 바다 끝: 아래 강물이 보인다
      depth = mix(depth, max(depth, 1.4), mouth);
      float t = surfTurn(u), bub = waterRead(p + wSlope, 0.36).a, lace = mix(bub, waterRead(vec2(p.y, -p.x) + wSlope, 0.17).a, 0.4);
      wThick = smoothstep(0.1, 0.75, bub);
      // 밀려오는 물마루 셋: 먼바다에서 솟아 바닷가로 올수록 느려지고 좁아지며, 얕은 데서 하얗게 부서져 뒤로 거품 그물을 남긴다
      for (int k = 0; k < 3; k++) {
        float tk = t + float(k) / 3.0, c = fract(tk), far = 1.0 - c, n = floor(tk);
        float D = 0.2 + 13.5 * far * sqrt(far) + 0.5 * sin(u * 0.21 + n * 2.0) * far;
        float x = d - D, w = 0.45 + 1.5 * far, grow = smoothstep(0.0, 0.3, c) * (1.0 - 0.6 * mouth);
        float face = x < 0.0 ? x / (w * 0.55) : x / w; // 앞은 가파르고 뒤는 느긋하다
        float hump = exp(-face * face) * grow;
        wSlope -= dir * face * hump * 0.42;
        depth -= hump * 0.25 * min(depth, 1.0); // 솟은 물마루로 빛이 비쳐 밝다
        float gap = smoothstep(-0.55, 0.25, sin(u * 0.16 + n * 2.1) + 0.6 * sin(u * 0.43 + n * 4.3)); // 물마루는 군데군데만 부서진다
        float burst = smoothstep(0.42, 0.72, c) * mix(0.25, 1.0, gap) * (1.0 - mouth);
        float cover = smoothstep(-0.25, 0.0, x + s3.y * 0.35) * smoothstep(0.7, 0.0, x) * 0.9 + step(0.0, x) * smoothstep(2.8, 0.2, x) * 0.5;
        cover *= burst;
        wFoam = max(wFoam, smoothstep(1.0 - cover, 1.16 - cover, lace) * min(cover * 2.0, 1.0));
      }
      float c0 = fract(t);
      wFoam = max(wFoam, surfFoam(d, surfFront(u, c0, floor(t)), c0, lace) * (1.0 - mouth) * smoothstep(2.4, 1.0, d));
      wFoam = max(wFoam, mouth * smoothstep(0.55, 0.0, d - s3.x * 0.5) * smoothstep(0.45, 0.8, lace) * 0.5); // 강물과 바닷물이 만나는 줄
      wFoam *= 0.92;
    } else wSlope *= 1.15;
    water = waterBody(p, depth);
  `, `${surf}\n${MOUTH_GLSL}`);
  addShore(group, [[shoreGeometry(line, [-1.2, 0, 2, 4, 7, 11, 18, 30, 60, 120, 220], SEA_Y), sea]]);

  // 모래 위로 올라온 물: 젖어 짙어진 모래 · 얇은 물막 · 앞 가장자리의 거품. 땅 높이를 따라간다 (해안선 0.5m 안쪽부터 바다 쪽으로 내려감)
  const S0 = -2.7, S1 = 0.3, groundAt = (d) => -0.8 * THREE.MathUtils.clamp((0.5 + d) / 4, 0, 1);
  const swash = foamMaterial('sea-swash', `
    float u = vW.x, d = vW.y, t = surfTurn(u), c = fract(t), front = surfFront(u, c, floor(t));
    float bub = texture2D(uWaterTex, vCvWorld * 0.36).a, lace = mix(bub, texture2D(uWaterTex, vec2(vCvWorld.y, -vCvWorld.x) * 0.17).a, 0.4);
    float foam = surfFoam(d, front, c, lace) * 0.92;
    float film = smoothstep(0.0, 0.06, d - front) * (0.3 + 0.35 * smoothstep(0.0, 1.2, d - front));
    float top = surfFront(u, 0.26, floor(t)); // 이번 파도가 가장 높이 올라온 곳: 거기까지 모래가 젖어 있다가 마른다
    float damp = smoothstep(0.0, 0.25, d - top) * smoothstep(0.1, 0.3, c) * (1.0 - 0.55 * smoothstep(0.4, 1.0, c)) * 0.3;
    vec3 col = mix(${glslColor(0x8a7347)}, ${glslColor(0x9fcfc4)}, film / max(film + damp, 0.001));
    float a = max(film, damp);
    diffuseColor = vec4(mix(col, mix(vec3(0.58, 0.76, 0.79), vec3(0.94, 0.97, 0.97), smoothstep(0.1, 0.75, bub)), foam), max(a, foam) * (1.0 - smoothstep(-0.1, ${S1.toFixed(1)}, d)) * (1.0 - mouthAt(vCvWorld)));
  `, `${surf}\n${MOUTH_GLSL}`);
  addShore(group, [[shoreGeometry(line, [S0, -1.5, -0.5, -0.2, S1], (d) => Math.max(groundAt(d) + 0.025, SEA_Y + 0.012)), swash]]);
}
