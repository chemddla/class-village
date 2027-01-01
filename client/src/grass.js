// 바닥 풀 모양: 들판·깊은 숲·늪·던전·설산·사막·대결장이 함께 쓴다 (심는 자리는 저마다의 파일). 확인 화면: grass.html · 점검: grass.check.js
// 고깔을 꽂으면 송곳처럼 서서 땅에서 튀어나와 보였다. 그래서 잎 하나를 얇은 띠로 만들어 바깥으로 휘고, 길이·너비·휜 정도를 저마다 다르게 한다
// 땅과 이어지게 하는 법 둘: ① 잎 면이 모두 하늘 쪽을 본다 (땅과 같은 밝기로 빛을 받는다) ② 색은 그 자리 땅 색에 곱한다 (뿌리는 땅 색에 가깝고 끝으로 갈수록 풀빛)
import * as THREE from 'three';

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
const rgb = (...list) => list.map((c) => new THREE.Color(c).toArray());

// n: 잎 수 · h: [짧은 잎, 긴 잎] 길이(m) · w: 잎 너비(m) · lean: 밑에서부터 기운 정도 · curl: 끝으로 갈수록 휘어 눕는 정도 · r: 뿌리가 퍼진 반지름
// tint: [뿌리, 가운데, 끝] 색. 풀빛 셋(MEADOW)은 땅 색에 곱하는 값이라 인스턴스 색으로 땅 색을 준다
const GREEN = [[0.8, 0.88, 0.74], [0.66, 0.86, 0.5], [0.98, 1.1, 0.72]];
export const GRASS = {
  meadow: { n: 8, h: [0.2, 0.54], w: 0.07, lean: 0.22, curl: 0.55, r: 0.09, tint: GREEN }, // 들판·숲·대결장 (수천 포기라 잎 수가 곧 부하다: 10장이면 예전 고깔 풀보다 삼각형이 15% 많았다)
  low: { n: 7, h: [0.14, 0.32], w: 0.05, lean: 0.3, curl: 0.6, r: 0.07, tint: GREEN }, // 던전 빈터의 낮은 풀
  reed: { n: 8, h: [0.75, 1.5], w: 0.085, lean: 0.06, curl: 0.26, r: 0.12, tint: [[0.62, 0.66, 0.55], [0.86, 0.9, 0.76], [1.2, 1.16, 0.95]] }, // 늪 갈대
  snow: { n: 10, h: [0.26, 0.66], w: 0.05, lean: 0.24, curl: 0.5, r: 0.09, tint: rgb(0xa39a86, 0xbcab78, 0xe6dab0) }, // 설산: 눈 위로 나온 마른 풀
  sand: { n: 10, h: [0.24, 0.62], w: 0.05, lean: 0.28, curl: 0.55, r: 0.09, tint: rgb(0xb59c62, 0xa3a654, 0xd6cb7c) }, // 사막: 뿌리는 모래빛
};

// 잎 하나를 out 에 담는다. b: { a 뻗는 쪽, h 길이, w 너비, lean, curl, r 뿌리 자리, turn 잎 면이 돌아간 정도, lum 밝기 } · far: 마디를 줄인 성긴 잎
// out.at: 포기 자리 [x, z] · both: 뒷면도 만든다 (한 면만 그리는 재질에 합칠 때)
const sheet = () => ({ pos: [], nor: [], col: [], uv: [], index: [], at: [0, 0] });
function addBlade(out, b, tint, far = false, both = false) {
  const ca = Math.cos(b.a), sa = Math.sin(b.a), wa = b.a + Math.PI / 2 + b.turn, v0 = out.pos.length / 3, n = new THREE.Vector3(ca * 0.3, 1, sa * 0.3).normalize();
  const put = (t, side) => { // t: 뿌리 0 ~ 끝 1 · side: 잎 너비 쪽 (-1 · 0 · 1)
    const d = b.r + b.h * (b.lean * t + b.curl * t * t), half = (b.w / 2) * side * (t > 0.6 ? 0.68 : 1);
    out.pos.push(out.at[0] + ca * d + Math.cos(wa) * half, b.h * (t - b.curl * 0.3 * t * t * t), out.at[1] + sa * d + Math.sin(wa) * half);
    out.nor.push(n.x, n.y, n.z);
    const [p, q, k] = t < 0.45 ? [tint[0], tint[1], t / 0.45] : [tint[1], tint[2], (t - 0.45) / 0.55];
    out.col.push(...p.map((v, i) => (v + (q[i] - v) * k) * (1 + (b.lum - 1) * t)));
    out.uv.push(0.5 + side * 0.5, t);
  };
  put(0, 0);
  for (const t of far ? [0.48] : [0.34, 0.72]) { put(t, -1); put(t, 1); }
  put(1, 0);
  const tri = far ? [0, 1, 2, 1, 3, 2] : [0, 1, 2, 1, 3, 2, 3, 4, 2, 3, 5, 4];
  for (let k = 0; k < tri.length; k += 3) {
    out.index.push(v0 + tri[k], v0 + tri[k + 1], v0 + tri[k + 2]);
    if (both) out.index.push(v0 + tri[k], v0 + tri[k + 2], v0 + tri[k + 1]);
  }
}
function toGeometry(out) {
  const g = new THREE.BufferGeometry();
  for (const [k, v, n] of [['position', out.pos, 3], ['normal', out.nor, 3], ['color', out.col, 3], ['uv', out.uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  return g.setIndex(out.index);
}

// 풀 한 포기 (뿌리 y=0). far: 멀리 있는 칸에 쓸 성긴 모양 — 같은 잎에서 짧은 것을 빼고 마디를 줄인 것이라 바뀌어도 윤곽이 이어진다
export function grassTuft(kind = 'meadow', far = false, seed = 3) {
  const K = GRASS[kind], rand = seeded(seed), out = sheet();
  const blades = Array.from({ length: K.n }, (_, i) => {
    const long = 1 - ((i * 0.618) % 1); // 긴 잎과 짧은 잎이 둘레에 고루 섞이게
    return {
      a: (i / K.n) * Math.PI * 2 + (rand() - 0.5) * 0.7, h: K.h[0] + (K.h[1] - K.h[0]) * long, long,
      w: K.w * (0.8 + rand() * 0.4) * (far ? 1.25 : 1), // 멀리서는 잎이 준 만큼 넓게
      lean: K.lean * (1.5 - long) * (0.7 + rand() * 0.6), curl: K.curl * (0.6 + rand() * 0.8), // 긴 잎은 가운데에 곧게, 짧은 잎은 가에 눕는다
      r: K.r * (1.2 - long) * (0.6 + rand() * 0.8), turn: (rand() - 0.5) * 1.7, lum: 0.92 + rand() * 0.16,
    };
  });
  for (const b of far ? [...blades].sort((a, b) => b.long - a.long).slice(0, Math.ceil(K.n * 0.65)) : blades) addBlade(out, b, K.tint, far);
  return toGeometry(out);
}

// 한 덩어리로 합치는 곳(물가 부들 · 텐트 안 풀)에 쓸 잎 한 장: 앞뒤 면이 다 있어 아무 툰 재질에나 합친다
// x, z: 뿌리 자리 · a: 뻗는 쪽 · h: 길이 · w: 너비 · lean: 기운 정도 · color: 가운데 색
export function grassBlade({ x = 0, z = 0, a = 0, h, w = 0.06, lean = 0.2, curl = 0.35, turn = 0.4, color }) {
  const out = sheet(), c = new THREE.Color(color);
  out.at = [x, z];
  addBlade(out, { a, h, w, lean, curl, r: 0, turn, lum: 1 }, [0.78, 0.95, 1.18].map((k) => [c.r * k, c.g * k, c.b * k]), false, true);
  return toGeometry(out);
}

// 풀 재질: 부르는 곳이 만든 툰 재질(windToon·reedToon, vertexColors)을 얇은 잎에 맞춘다
// 띠는 앞뒤가 다 보여야 하는데 three 는 뒷면의 빛 방향을 뒤집어 땅 쪽을 보게 한다 → 그대로 하늘을 보게 되돌린다. 가운데 잎맥을 따라 한쪽 면만 살짝 그늘지게
export function bladed(mat) {
  const base = mat.onBeforeCompile, key = `${mat.customProgramCacheKey()}-blade`;
  mat.side = THREE.DoubleSide;
  mat.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vBlade;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvBlade = uv.x;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBlade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.12 * smoothstep(0.42, 0.58, vBlade);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// 땅 색 c 를 그 포기의 색으로: 포기마다 조금씩 노랗거나 푸르고 밝기가 다르다 (k: 0~1 아무 수)
export function grassTint(c, k) {
  const v = 0.9 + 0.16 * ((k * 7.13) % 1);
  return c.setRGB(c.r * v * (0.88 + 0.2 * k), c.g * v, c.b * v * (1.06 - 0.22 * k));
}
