// 바닥 결: 짧은 풀·흙 알갱이·눈결을 그림 한 장에 담아 모든 땅에 입힌다 (village.js snowGround 가 쓴다)
// 삼각형은 하나도 늘지 않는다. 그림 한 장의 네 칸(RGBA)에 서로 다른 결을 담아 한 번만 읽는다:
//   R 짧은 풀 · G 흙과 잔돌 · B 눈결 · A 넓은 얼룩(풀이 짙고 옅은 자리)
// 칸마다 평균을 0.5 로 맞춘다: 멀리서는 작은 그림(밉맵)으로 바뀌며 저절로 옅어져 땅이 예전 색 그대로 보이고 자글거리지 않는다
// 어느 결을 입힐지는 그 자리 땅 색으로 고른다 (초록이면 풀, 푸른 흰빛이면 눈, 나머지는 흙) → 지역마다 따로 적을 것이 없다
import * as THREE from 'three';
import { toon } from './materials.js';

const N = 512; // 그림 한 변 (점)
const TILE = 4; // m: 그림 한 장이 덮는 땅 (한 점이 0.8cm)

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
const grey = (v) => { const k = Math.round(255 * Math.min(1, Math.max(0, v))); return `rgb(${k},${k},${k})`; };

// 회색 그림 한 칸을 그려 숫자로 돌려준다. put(x, y, r, 그리기): 가장자리에 걸치면 맞은편에도 그려 이음매가 없다
function layer(fill, draw) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = grey(fill);
  g.fillRect(0, 0, N, N);
  g.lineCap = 'round';
  draw(g, (x, y, r, fn) => {
    for (const ox of x < r ? [0, N] : x > N - r ? [0, -N] : [0]) for (const oy of y < r ? [0, N] : y > N - r ? [0, -N] : [0]) {
      g.save(); g.translate(x + ox, y + oy); fn(); g.restore();
    }
  });
  const px = g.getImageData(0, 0, N, N).data, out = new Float32Array(N * N);
  let sum = 0;
  for (let i = 0; i < out.length; i++) sum += out[i] = px[i * 4] / 255;
  const shift = 0.5 - sum / out.length; // 평균을 0.5 로
  for (let i = 0; i < out.length; i++) out[i] += shift;
  return out;
}

// 짧은 풀: 뿌리에서 부챗살로 퍼진 잎 서너 장씩. 먼저 심은 것은 어둡게(아래쪽), 나중 것은 밝게(위쪽) 그려 겹겹이 자란 것처럼 보인다
// 물감(그러데이션)은 밝기 24단계만 만들어 돌려쓴다 (잎마다 새로 만들 때보다 그림 넉 장 만드는 시간이 0.22초 → 0.15초, 처음 한 번만 든다)
const grassLayer = (rand) => layer(0.3, (g, put) => {
  const many = 3000, STEPS = 24;
  const inks = Array.from({ length: STEPS }, (_, k) => { const v = 0.3 + (0.48 * k) / (STEPS - 1), ink = g.createLinearGradient(0, 0, 1, 0); ink.addColorStop(0, grey(v - 0.14)); ink.addColorStop(1, grey(v + 0.16)); return ink; }); // 뿌리는 그늘, 끝은 볕
  for (let i = 0; i < many; i++) {
    const up = i / many, a0 = rand() * Math.PI * 2, n = 3 + Math.floor(rand() * 2);
    const blades = Array.from({ length: n }, (_, k) => ({ a: a0 + (k - (n - 1) / 2) * (0.45 + rand() * 0.3), h: 14 + rand() * 17, w: 1.7 + rand() * 0.9, bend: (rand() - 0.5) * 8, ink: inks[Math.round(((0.32 * up + rand() * 0.16) / 0.48) * (STEPS - 1))] }));
    put(rand() * N, rand() * N, 36, () => {
      for (const b of blades) { // 잎 길이를 1 로 늘여 놓고 그린다 (물감을 돌려쓰려고)
        const w = b.w * 0.6;
        g.save(); g.rotate(b.a); g.scale(b.h, 1); g.fillStyle = b.ink;
        g.beginPath(); g.moveTo(0, w); g.quadraticCurveTo(0.5, b.bend + w, 1, 0); g.quadraticCurveTo(0.5, b.bend - w, 0, -w); g.fill();
        g.restore();
      }
    });
  }
});

// 가장자리로 갈수록 옅어지는 동그란 얼룩 many 개 (밝은 것 반, 어두운 것 반). r: [작은, 큰] 반지름 · k: 진하기 · flat: 납작하게 눌러 비스듬히 눕힌다
function blots(g, put, rand, many, r, k, flat = 1) {
  const inks = [0, 255].map((v) => { const ink = g.createRadialGradient(0, 0, 0, 0, 0, 1); ink.addColorStop(0, `rgba(${v},${v},${v},${k})`); ink.addColorStop(1, `rgba(${v},${v},${v},0)`); return ink; });
  for (let i = 0; i < many; i++) {
    const size = r[0] + rand() * (r[1] - r[0]), ink = inks[i % 2], turn = flat < 1 ? 0.1 + rand() * 0.5 : 0;
    put(rand() * N, rand() * N, size, () => { g.rotate(turn); g.scale(size, size * flat); g.fillStyle = ink; g.fillRect(-1, -1, 2, 2); });
  }
}

// 흙: 옅은 얼룩 위에 고운 알갱이, 드문드문 그늘진 잔돌
const soilLayer = (rand) => layer(0.5, (g, put) => {
  blots(g, put, rand, 200, [14, 48], 0.09);
  const pebble = (r, v, shade, turn = rand() * 6.28, sq = 0.62 + rand() * 0.3) => put(rand() * N, rand() * N, r + 4, () => {
    g.rotate(turn);
    if (shade) { g.fillStyle = 'rgba(0,0,0,0.34)'; g.beginPath(); g.ellipse(0.8, 1.2, r * 1.12, r * sq * 1.15, 0, 0, 6.3); g.fill(); }
    g.fillStyle = grey(v); g.beginPath(); g.ellipse(0, 0, r, r * sq, 0, 0, 6.3); g.fill();
  });
  for (let i = 0; i < 2600; i++) pebble(0.7 + rand() * 1.1, 0.5 + (rand() - 0.5) * 0.36, false);
  for (let i = 0; i < 90; i++) pebble(2.2 + rand() * 3.4, 0.54 + rand() * 0.2, true);
});

// 눈: 바람에 쓸린 낮고 부드러운 물결
const snowLayer = (rand) => layer(0.5, (g, put) => blots(g, put, rand, 420, [16, 58], 0.16, 0.34));

// 넓은 얼룩: 그림보다 훨씬 크게 늘려 읽어, 같은 그림이 되풀이되는 티를 지운다
const patchLayer = (rand) => layer(0.5, (g, put) => blots(g, put, rand, 220, [22, 82], 0.3));

let tex = null;
// 처음 땅을 그릴 때 한 번만 만든다 (모든 지역이 같은 그림을 쓴다)
export function groundTex() {
  if (tex) return tex;
  const rand = seeded(20270102), px = new Uint8Array(N * N * 4);
  [grassLayer, soilLayer, snowLayer, patchLayer].forEach((make, k) => { const a = make(rand); for (let i = 0; i < a.length; i++) px[i * 4 + k] = Math.min(255, Math.max(0, a[i] * 255)); });
  tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 2; // 비스듬히 본 땅이 너무 일찍 뭉개지지 않을 만큼만
  tex.needsUpdate = true;
  return tex;
}

const GRASS_TINT = 'vec3(1.15, 0.95, 0.7)'; // 잎 끝은 노르스름, 뿌리는 푸르게
// groundTexel: 그 자리의 결 (-0.5~0.5) · greenOf: 풀밭인 정도 0~1
// groundDetail: base 그 자리 땅 색 · t 결 · p 땅 자리(m) · full 1 이면 넓은 얼룩까지, 0(가벼운 모드)이면 그림을 한 번만 읽는다
export const GROUND_GLSL = `
uniform sampler2D uGroundTex;
vec4 groundTexel(vec2 p) { return texture2D(uGroundTex, p * ${(1 / TILE).toFixed(4)}) - 0.5; }
float greenOf(vec3 c) { return smoothstep(0.04, 0.24, 1.0 - max(c.r, c.b) / max(c.g, 0.001)); }
vec3 groundDetail(vec3 base, vec4 t, vec2 p, float full) {
  float wide = full > 0.0 ? texture2D(uGroundTex, vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6) * 0.041).a - 0.5 : 0.0;
  float green = greenOf(base);
  float cold = smoothstep(0.0, 0.06, base.b - base.r);
  vec3 grass = (t.r * (1.0 + wide * 1.4)) * ${GRASS_TINT} + wide * vec3(0.34, 0.2, 0.1);
  vec3 bare = vec3(mix(t.g * 0.62, t.b * 0.3, cold) + wide * 0.12);
  return base * (1.0 + mix(bare, grass, green));
}`;

// 짧은 풀만 깔린 판 (대결장 풀밭): 꼭짓점 색에 풀 결만 입힌다. 어느 색이든 풀로 본다 · 그림은 한 번만 읽는다 (재질 하나를 나눠 쓴다)
let turf = null;
export function turfToon() {
  if (turf) return turf;
  turf = toon(0xffffff, { vertexColors: true });
  const base = turf.onBeforeCompile;
  turf.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.uniforms.uGroundTex = { value: groundTex() };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uGroundTex;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + (texture2D(uGroundTex, vCvWorld * ${(1 / TILE).toFixed(4)}).r - 0.5) * ${GRASS_TINT};`);
  };
  turf.customProgramCacheKey = () => 'curved-toon-turf';
  return turf;
}
