// 돌 모양과 결: 마을·들판·숲·늪·사막·설산·던전이 함께 쓴다. 확인 화면: stones.html · 점검: stones.check.js · 설계: docs/돌_설계.md
// 모양: 공을 평평한 면 열몇 개로 쪼갠 뒤, 몇몇 모서리를 좁은 면으로 한 번 더 깎아 닳은 바위처럼 만든다 (울퉁불퉁 민 다면체는 보석처럼 보였다)
// 결: 금·알갱이·이끼 얼룩은 그림 한 장에 담아 한 번만 읽는다 (trees.js 의 나무껍질과 같은 법). 삼각형은 늘지 않는다
// 재질 없이 모양만 있는 파일: 재질은 materials.js 의 toon 을 stony(…) 로 감싼다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRAIN, grainTexture, seeded } from './trees.js';

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const TILE = 1.7; // m: 결 그림 한 장이 덮는 너비

// ── 모양 ─────────────────────────────────────────────────
// 면(법선 n · 거리 d) 목록으로 둘러싼 덩이의 꼭짓점: 세 면이 만나는 점 가운데 다른 면 밖으로 나가지 않는 것
function corners(planes) {
  const out = planes.map(() => []), N = planes.length, x = new THREE.Vector3(), bc = new THREE.Vector3(), t = new THREE.Vector3();
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let c = b + 1; c < N; c++) {
    const A = planes[a], B = planes[b], C = planes[c], det = A.n.dot(bc.crossVectors(B.n, C.n));
    if (Math.abs(det) < 1e-5) continue;
    x.copy(bc).multiplyScalar(A.d).addScaledVector(t.crossVectors(C.n, A.n), B.d).addScaledVector(t.crossVectors(A.n, B.n), C.d).divideScalar(det);
    if (planes.some((q) => q.n.dot(x) > q.d + 1e-5)) continue;
    const p = x.clone();
    for (const k of [a, b, c]) if (!out[k].some((v) => v.distanceToSquared(p) < 1e-8)) out[k].push(p);
  }
  return out;
}
// 반지름 1 인 돌. fine: 2 가까이 보는 큰 바위 (모서리를 많이 깎음) · 1 보통 · 0 멀리·안 깎음 · -1 자갈과 아주 먼 것 (면을 줄임) · top: 이 높이에서 윗면을 자른다 (0 이면 그대로)
function carve(seed, top, fine) {
  const rand = seeded(seed * 7919 + 13), planes = [], n = fine < 0 ? 8 : 11;
  const turn = rand() * 6.28;
  for (let k = 0; k < n; k++) {
    const y = 1 - (2 * k + 1) / n, r = Math.sqrt(1 - y * y), a = turn + k * 2.39996;
    planes.push({ n: new THREE.Vector3(Math.cos(a) * r + (rand() - 0.5) * 0.55, y + (rand() - 0.5) * 0.45, Math.sin(a) * r + (rand() - 0.5) * 0.55).normalize(), d: 0.72 + rand() * 0.2, wear: 0 });
  }
  if (top) planes.push({ n: new THREE.Vector3((rand() - 0.5) * 0.3, 1, (rand() - 0.5) * 0.3).normalize(), d: top + 0.35 * (0.9 - top) * clamp((0.55 - top) / 0.25, 0, 1), wear: 0 }); // 아주 낮게 자르는 돌은 조금 덜 자른다: 쌓아 올린 돌(대결장 석굴)이 떠 보이지 않게
  let pts = corners(planes);
  if (fine > 0) { // 모서리 깎기: 긴 모서리부터
    const edges = [];
    for (let a = 0; a < planes.length; a++) for (let b = a + 1; b < planes.length; b++) {
      const both = pts[a].filter((p) => pts[b].some((q) => p.distanceToSquared(q) < 1e-8));
      if (both.length < 2 || planes[a].n.y + planes[b].n.y < -0.5) continue; // 땅에 묻히는 쪽은 그대로
      const fold = 1 - planes[a].n.dot(planes[b].n), len = both[0].distanceTo(both[1]);
      edges.push({ a, b, mid: both[0].clone().add(both[1]).multiplyScalar(0.5), score: len * fold * (0.6 + rand() * 0.8) });
    }
    edges.sort((p, q) => q.score - p.score);
    for (const e of edges.slice(0, fine === 2 ? 11 : 5)) {
      const m = planes[e.a].n.clone().lerp(planes[e.b].n, 0.35 + rand() * 0.3).normalize();
      planes.push({ n: m, d: m.dot(e.mid) - (0.025 + rand() * 0.06), wear: 1, from: planes[planes[e.a].n.y > planes[e.b].n.y ? e.a : e.b] }); // 결은 옆의 위쪽 면에서 이어 받는다
    }
    pts = corners(planes);
  }
  // 꼭짓점마다 둘레 면의 법선을 넓이만큼 섞어 둔다: 면은 평평하되 모서리는 부드럽게 넘어간다
  const key = (p) => `${Math.round(p.x * 1e3)},${Math.round(p.y * 1e3)},${Math.round(p.z * 1e3)}`, soft = new Map();
  const faces = planes.map((plane, k) => {
    const { n: nn, wear } = plane, lie = (plane.from ?? plane); // lie: 결을 펴는 바탕 면
    lie.u ??= rand(); lie.v ??= rand();
    const list = pts[k];
    if (list.length < 3) return null;
    const mid = list.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(list.length);
    const u = list[0].clone().sub(mid).normalize(), v = new THREE.Vector3().crossVectors(nn, u);
    const ring = list.map((p) => ({ p, a: Math.atan2(p.clone().sub(mid).dot(v), p.clone().sub(mid).dot(u)) })).sort((p, q) => p.a - q.a).map((o) => o.p);
    let area = 0;
    for (let i = 1; i + 1 < ring.length; i++) area += ring[i].clone().sub(ring[0]).cross(ring[i + 1].clone().sub(ring[0])).length() / 2;
    if (area < 1e-4) return null;
    for (const p of ring) { const s = soft.get(key(p)) ?? new THREE.Vector3(); s.addScaledVector(nn, area); soft.set(key(p), s); }
    return { nn, ring, wear, lie };
  }).filter(Boolean);
  const up = rand(), pos = [], nor = [], uv = [], wear = [], m = new THREE.Vector3(), ax = new THREE.Vector3(), ay = new THREE.Vector3();
  for (const f of faces) {
    // 결 자리: 위쪽 면들은 하늘에서 내려다본 자리 하나로 (이끼와 금이 면을 넘어 이어진다), 서 있는 면은 면을 따라 곧게 편다 (면마다 다른 자리라 되풀이되지 않는다)
    const L = f.lie, top = L.n.y > 0.5;
    if (top) { ax.set(1, 0, 0); ay.set(0, 0, -1); } else { ax.set(L.n.z, 0, -L.n.x).normalize(); ay.crossVectors(L.n, ax); }
    for (let i = 1; i + 1 < f.ring.length; i++) {
      for (const p of [f.ring[0], f.ring[i], f.ring[i + 1]]) {
        m.copy(soft.get(key(p))).normalize().lerp(f.nn, f.wear ? 0.35 : 0.62).normalize();
        pos.push(p.x, p.y, p.z); nor.push(m.x, m.y, m.z);
        uv.push(p.dot(ax) / TILE + (top ? up : L.u) + 2, p.dot(ay) / TILE + (top ? 0.3 : L.v) + 2);
      }
      wear.push(f.wear);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k));
  g.userData = { stone: true, wear };
  return g;
}
const carved = new Map();
// 돌 하나 (반지름 r, 가운데가 원점). seed: 돌마다 다른 모양 · top: 이 높이(반지름 비율)에서 윗면을 평평하게 (0 이면 그대로) · fine: 위 carve
export function stoneGeometry(r, seed = 0, top = 0.55, fine = 0) {
  const k = `${seed}:${top}:${fine}`;
  if (!carved.has(k)) carved.set(k, carve(seed, top, fine));
  const g = carved.get(k).clone(), uv = g.attributes.uv;
  if (r !== 1) { g.scale(r, r, r); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r, uv.getY(i) * r); }
  return g;
}

// 면마다 밝기를 조금씩 다르게 (이미 칠한 꼭짓점 색에 곱함): 위를 보는 면은 밝게, 땅에 닿는 쪽은 흙빛으로 어둡게, 깎인 모서리는 닳아서 밝게.
// 삼각형마다 꼭짓점이 따로인 도형에만. 돌이 아닌 도형(상자·기둥)에도 쓴다
export function shadeFacets(geo, seed = 0, soil = 1) { // soil: 밑동에 섞는 흙빛 (0 = 얼음 굴 · 눈밭의 푸른 돌: 섞으면 누레져서 이끼까지 앉는다)
  const col = geo.attributes.color, pos = geo.attributes.position, { stone, wear } = geo.userData;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), was = new THREE.Vector3();
  let lo = Infinity, hi = -Infinity, tone = 0, face = 0;
  if (stone) for (let i = 0; i < pos.count; i++) { lo = Math.min(lo, pos.getY(i)); hi = Math.max(hi, pos.getY(i)); }
  for (let f = 0; f + 2 < col.count; f += 3) {
    a.fromBufferAttribute(pos, f); b.fromBufferAttribute(pos, f + 1).sub(a); c.fromBufferAttribute(pos, f + 2).sub(a); n.crossVectors(b, c).normalize();
    if (!f || n.dot(was) < 0.9995) { const h = Math.sin(++face * 12.9898 + seed * 7.1) * 43758.5453; tone = (h - Math.floor(h) - 0.5) * 0.14; was.copy(n); } // 한 면을 이루는 삼각형들은 같은 밝기로
    const k = 0.9 + n.y * 0.12 + tone + (wear?.[f / 3] ? 0.13 : 0);
    for (let j = f; j < f + 3; j++) {
      const s = stone ? smoothstep((pos.getY(j) - lo) / (hi - lo || 1), 0.1, 0.62) : 1, q = k * lerp(0.66, 1, s);
      col.setXYZ(j, col.getX(j) * q * lerp(1 + 0.06 * soil, 1, s), col.getY(j) * q, col.getZ(j) * q * lerp(1 - 0.12 * soil, 1, s));
    }
  }
  return geo;
}
// 돌과 다른 소품을 한 도형으로: 돌이 아닌 조각은 결 자리를 (0, 0) 으로 비워 매끈하게 둔다 (stony 재질로 그린다)
export function mergeStones(parts) {
  return mergeGeometries(parts.map((g) => {
    if (g.index) g = g.toNonIndexed();
    if (!g.userData.stone) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return g;
  }));
}
export const hasStone = (parts) => parts.some((g) => g.userData.stone);

// ── 결 ───────────────────────────────────────────────────
// 빨강·초록: 면이 기운 쪽 · 파랑: 밝기 (알갱이·금) · 투명도: 이끼가 앉는 자리
function stoneGrain() {
  const N = GRAIN, px = new Uint8Array(N * N * 4), rand = seeded(31), h = new Float32Array(N * N), lum = new Float32Array(N * N), moss = new Float32Array(N * N);
  // 이음매 없는 값 잡음: 칸마다 정한 값을 부드럽게 잇는다
  const noise = (cells) => {
    const v = Float32Array.from({ length: cells * cells }, rand), s = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const u = (x / N) * cells, w = (y / N) * cells, i = Math.floor(u), j = Math.floor(w), fu = s(u - i), fw = s(w - j), at = (a, b) => v[(b % cells) * cells + (a % cells)];
      return lerp(lerp(at(i, j), at(i + 1, j), fu), lerp(at(i, j + 1), at(i + 1, j + 1), fu), fw) - 0.5;
    };
  };
  const big = noise(5), mid = noise(13), small = noise(34), fine = noise(90), wide = noise(4), blot = noise(9), lace = noise(40);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    h[i] = big(x, y) * 9 + mid(x, y) * 5.5 + small(x, y) * 2 + fine(x, y) * 0.7;
    lum[i] = big(x, y) * 0.2 + mid(x, y) * 0.16 + small(x, y) * 0.12 + fine(x, y) * 0.14;
    moss[i] = smoothstep(wide(x, y) * 0.9 + blot(x, y) * 0.8 + lace(x, y) * 0.34, 0.16, 0.3);
  }
  const dot = (cx, cy, r, fn) => { for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) { const d = Math.hypot(x, y) / r; if (d < 1) fn(((Math.round(cy + y) + N * 4) % N) * N + ((Math.round(cx + x) + N * 4) % N), d); } };
  for (let k = 0; k < 900; k++) { const v = rand() < 0.55 ? -0.2 : 0.2; dot(rand() * N, rand() * N, 0.8 + rand() * 1.3, (i, d) => { lum[i] += v * (1 - d * 0.6); }); } // 알갱이
  for (let k = 0; k < 46; k++) { const r = 3 + rand() * 6; dot(rand() * N, rand() * N, r, (i, d) => { h[i] -= (1 - d * d) * 1.5; lum[i] -= (1 - d) * 0.05; }); } // 얕게 떨어져 나간 자국
  const crack = (x, y, a, len, w) => { // 금: 꺾이며 나아가다 가끔 갈라진다
    for (let s = 0; s < len; s++) {
      const k = w * (1 - s / len) ** 0.5;
      dot(x, y, 0.9 + k, (i, d) => { lum[i] = Math.min(lum[i], lerp(-0.42, 0.02, d)); h[i] -= (1 - d) * 1.1; });
      x += Math.cos(a) * 1.1; y += Math.sin(a) * 1.1;
      if (rand() < 0.07) a += (rand() - 0.5) * 1.3;
      if (rand() < 0.016 && w > 1) crack(x, y, a + (rand() < 0.5 ? 1 : -1) * (0.5 + rand() * 0.6), len * 0.4, w * 0.6);
    }
  };
  for (const [len, w] of [[150, 1.7], [110, 1.2], [70, 0.7], [46, 0.4]]) crack(rand() * N, rand() * N, rand() * 6.28, len, w);
  let mean = 0; for (const v of lum) mean += v / lum.length; // 평균을 가운데로: 멀어져 그림이 뭉개져도 돌 색이 그대로다
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    px.set([clamp(128 - dx * 70, 0, 255), clamp(128 - dy * 70, 0, 255), clamp(128 + (lum[i] - mean) * 255, 0, 255), moss[i] * 255], i * 4);
  }
  return grainTexture(px);
}
let grain = null;
// 툰 재질(toon)에 돌결을 입힌다. 잿빛·풀빛 돌에만 이끼가 앉는다: 붉은 사암·푸른 얼음돌은 색으로 가려낸다 (지역마다 따로 적을 것이 없다)
// 눈처럼 아주 밝은 면은 결이 옅다
// snow: 늘 눈을 이고 있는 설산 바위. 하늘을 보는 쪽에 결을 따라 들쭉날쭉 쌓인다
export function stony(mat, { snow = false } = {}) {
  const base = mat.onBeforeCompile, key = `${mat.customProgramCacheKey()}-stone${snow ? '-snow' : ''}`;
  mat.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.uniforms.uGrain = (grain ??= { value: stoneGrain() });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGrain;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
vGrain = uv;
#ifdef USE_INSTANCING
if (uv.x != 0.0) vGrain = uv * length(instanceMatrix[0].xyz) + fract(instanceMatrix[3].xz * 0.37); // 큰 바위도 결의 크기는 같게 · 바위마다 다른 자리
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGrain;\nuniform sampler2D uGrain;')
      .replace('#include <color_fragment>', `#include <color_fragment>
vec4 grain = texture2D(uGrain, vGrain);
float grainK = 1.0 - 0.75 * smoothstep(0.72, 0.9, min(diffuseColor.r, diffuseColor.g));
float mossy = smoothstep(0.02, 0.12, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)); // 풀빛 돌(이끼 돌)일수록 이끼가 두껍다
float mossK = smoothstep(0.1 - mossy * 0.3, 0.75 - mossy * 0.35, vObjSnowUp) * max(grain.a * 0.8, mossy * 0.55 * smoothstep(0.42, 0.55, grain.b + grain.a * 0.3))
  * (1.0 - smoothstep(0.03, 0.1, diffuseColor.b - diffuseColor.r)) * (1.0 - smoothstep(0.14, 0.26, diffuseColor.r - diffuseColor.b)) * grainK;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.36, 0.13) * clamp(dot(diffuseColor.rgb, vec3(1.1)), 0.2, 1.0), mossK); // 어두운 굴에서는 이끼도 어둡게
diffuseColor.rgb *= 1.0 + (grain.b - 0.502) * 1.5 * grainK;${snow ? `
float snowK = smoothstep(0.56, 0.68, vObjSnowUp + (grain.b - 0.5) * 0.5 + (grain.a - 0.3) * 0.16);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 1.0) * (1.0 + (grain.b - 0.5) * 0.12), snowK);
grainK *= 1.0 - 0.7 * snowK;` : ''}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + vec3((grain.rg - 0.502) * 0.85 * grainK, 0.0));');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// ── 여러 곳이 함께 쓰는 덩이 ────────────────────────────────
// 땅속에 묻혀 안 보이는 면을 뺀다 (비탈에서 드러나지 않게 조금 아래까지는 남긴다)
export function trim(g, y0 = -0.1) {
  const names = Object.keys(g.attributes), y = g.attributes.position, keep = [];
  for (let f = 0; f < y.count; f += 3) if (Math.max(y.getY(f), y.getY(f + 1), y.getY(f + 2)) > y0) keep.push(f);
  const out = new THREE.BufferGeometry();
  for (const k of names) { const { array, itemSize: s } = g.attributes[k], a = new Float32Array(keep.length * 3 * s); keep.forEach((f, i) => a.set(array.subarray(f * s, (f + 3) * s), i * 3 * s)); out.setAttribute(k, new THREE.BufferAttribute(a, s)); }
  out.userData = { stone: true, wear: keep.map((f) => g.userData.wear?.[f / 3]) };
  return out;
}
// 바위벽 속을 채우는 네모 (틈으로 비칠 때 둘레 바위와 같은 결이 보이게).
export function rockBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), uv = g.attributes.uv, size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const f = Math.floor(i / 6); uv.setXY(i, uv.getX(i) * size[f][0] / TILE + 2 + f * 0.37, uv.getY(i) * size[f][1] / TILE + 2 + f * 0.21); }
  g.userData.stone = true;
  return g;
}
export const whiten = (g) => g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
// 캐는 바위 (마을·들판·숲·늪·사막·설산): 큰 덩이 + 기대어 선 작은 덩이 둘. 너비와 높이는 부딪힘·캐기 거리와 맞춘 값이다
export function boulderGeometry(far = false) {
  const list = [
    stoneGeometry(0.74, 4, 0.62, far ? 0 : 2).scale(1.1, 0.86, 0.95).translate(0, 0.3, 0),
    stoneGeometry(0.44, 7, 0.6, far ? 0 : 1).scale(1, 0.85, 1.05).rotateY(0.7).translate(0.52, 0.16, 0.3),
  ];
  if (!far) list.push(stoneGeometry(0.26, 13, 0.6).scale(1, 0.8, 1).rotateY(1.9).translate(-0.58, 0.07, -0.3));
  return mergeGeometries(list.map((g, k) => shadeFacets(whiten(trim(g)), k)));
}
// 캐는 바위의 색: 바탕(잿빛) × 나오는 돌멩이 종류의 tint. 설산 얼음돌은 바탕의 누런 기를 걷어 낸다 (안 그러면 크림색이 되고 이끼가 앉는다)
export const BOULDER = 0xc4beb2;
export const boulderTint = (out, stone) => { const [r, g, b] = stone.tint, k = stone.mount ? 1.3 : 1; return out.setRGB(r, g * (stone.mount ? 1.06 : 1), b * k); };
// 작은 돌 하나 (돌무더기·돌탑·길가 자갈): 크기마다 생김새가 다르다
export const pebble = (r, seed = Math.round(r * 1000) % 23) => stoneGeometry(r, seed, 0.7, -1);
// 설산 바위 (반지름 1 · 높이 1, 밑이 y 0). 위에 쌓인 눈은 재질이 그린다: stony(…, { snow: true })
export const snowRock = (seed, far = false) => shadeFacets(whiten(trim(stoneGeometry(1, seed, 0.8, far ? 0 : 2).scale(1.04, 0.7, 1.04).translate(0, 0.4, 0), -0.06)), seed);
