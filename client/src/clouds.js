// 하늘 구름: 카메라를 보는 얇은 판에 구름을 그려, 바람(WIND)을 따라 천천히 흘려보낸다
// 실제 구름을 본뜬 8종류(KINDS)가 저마다 다른 높이에 뜬다. 어떤 구름이 얼마나 뜨는지는 날씨·시간·날짜가 정한다 (skyMix). 설계: docs/구름_설계.md · 확인 화면: clouds.html
// 구름 그림에는 색 대신 면이 향한 쪽·골·테두리까지 거리만 담아 두고, 색은 셰이더가 해·달 방향과 하루 시간 색으로 그때그때 칠한다
// (그래서 해가 동→서로 가면 밝은 쪽도 옮겨 가고, 노을에는 아래가 물들고, 해 둘레 구름은 테두리가 빛난다)
// 움직임 셋: 바람 따라 흐름 · 윤곽이 뭉게뭉게 피어오름 · 몇 분마다 스르르 흩어졌다가 다른 모양으로 다시 생겨남
// 구름마다 판 하나(삼각형 2개), 모두 한 번에 그린다. 땅·나무·건물보다 늘 뒤에 있어 가려진 곳은 칠하지 않는다
import * as THREE from 'three';

// 바람: 풀잎·나무가 휘는 쪽(materials.js WIND_GLSL 의 (1, 0.45))과 같은 쪽으로 · speed: 초당 m (하늘 높이에서) · gust: 바람이 세졌다 약해지는 정도
// shadow: 땅에 드리운 구름 그림자가 흐르는 빠르기 (materials.js cloudShade). 하늘만큼 빠르면 땅이 어지럽다
export const WIND = { x: 0.912, z: 0.41, speed: 2.4, gust: 0.35, shadow: 0.9 };
const windGust = (t) => 1 + WIND.gust * Math.sin(t * 0.07) * Math.sin(t * 0.023 + 1); // 천천히 세졌다 약해졌다

// grid: 한 줄에 놓는 수 (grid² 자리를 고르게 흩는다) · half: 카메라 둘레 하늘 네모의 반 너비 (m)
// sink: 멀수록 내려앉는 정도 (둥근 지평선처럼: 거리² 에 곱함). 땅이 둥글게 내려가 지평선이 눈높이보다 낮으므로 먼 구름은 눈높이 아래까지 걸린다
// far: 이 거리부터 흩어져 사라진다 (half 안) · life: 한 번 생겼다 흩어지기까지 (초) · fade: 피어나고 흩어지는 데 걸리는 시간 (초)
const CLOUD = { grid: 9, half: 540, sink: 0.00058, far: [440, 535], life: [240, 420], fade: [18, 45] };

// 구름 종류. y: 높이 · w: 판의 반 너비 (작은 것이 많고 큰 것은 드물게) · h: 너비에 대한 높이 · pace: 바람에 흐르는 빠르기 (높을수록 빠르다)
// flat: 하늘에 납작하게 펼쳐진 층 (멀수록 비스듬히 보여 얇아진다) · sheet: 0 덩이(밑면이 납작하고 그늘진다) ~ 1 잔 조각이 흩어진 판
// wisp: 1 이면 윤곽 없이 옅게 번지는 구름 · wob: 윤곽이 피어오르는 정도 · tone: 밝기 더하기(-는 어둡게) · alpha: 짙기 · near: 이보다 가까우면 안 보인다 (멀리 서 있는 큰 구름)
export const KINDS = {
  cumulus: { name: '뭉게구름', real: '적운', y: [74, 116], w: [38, 96], h: 0.5, pace: 1, wob: 1, tone: 0, alpha: 1 },
  tower: { name: '소나기구름', real: '적란운', y: [118, 138], w: [92, 122], h: 1, pace: 0.7, wob: 0.8, tone: -0.04, alpha: 1, near: [230, 300] },
  roll: { name: '두루마리구름', real: '층적운', y: [84, 112], w: [100, 160], h: 0.42, pace: 1, flat: 1, sheet: 0.55, wob: 0.9, tone: -0.08, alpha: 0.96 },
  layer: { name: '비층구름', real: '난층운', y: [66, 92], w: [180, 250], h: 0.34, pace: 0.9, flat: 1, wisp: 1, wob: 1, tone: -0.3, alpha: 0.9 },
  flock: { name: '양떼구름', real: '고적운', y: [140, 168], w: [105, 150], h: 0.5, pace: 1.2, flat: 1, sheet: 1, wob: 0.8, tone: 0.05, alpha: 0.95 },
  lens: { name: '렌즈구름', real: '렌즈고적운', y: [112, 132], w: [48, 78], h: 0.36, pace: 0.35, sheet: 1, wob: 0.25, tone: 0.05, alpha: 0.95 },
  scale: { name: '비늘구름', real: '권적운', y: [180, 205], w: [130, 190], h: 0.5, pace: 1.5, flat: 1, wisp: 1, wob: 0.35, tone: 0.1, alpha: 0.8 },
  feather: { name: '새털구름', real: '권운', y: [185, 215], w: [130, 220], h: 0.4, pace: 1.7, wisp: 1, wob: 1, tone: 0, alpha: 0.75 },
};

// ── 어떤 구름이 뜨나 ──
// 값은 하늘 자리(grid²) 가운데 그 구름이 차지하는 몫. 모자란 만큼은 빈 하늘
const SKIES = {
  // 맑은 날은 날마다 하나씩 돌아가며 (모두 같은 날짜를 받아 친구와 같은 하늘을 본다)
  fluffy: { name: '뭉게구름 하늘', cumulus: 0.62, feather: 0.06 },
  flock: { name: '양떼구름 하늘', flock: 0.32, cumulus: 0.2, feather: 0.03 },
  summer: { name: '한여름 하늘', cumulus: 0.42, tower: 0.11, feather: 0.03 },
  feather: { name: '새털구름 하늘', feather: 0.16, cumulus: 0.2, lens: 0.06 },
  scale: { name: '비늘구름 하늘', scale: 0.16, feather: 0.06, cumulus: 0.16 },
  // 날씨가 있는 날
  rain: { name: '비구름 하늘', layer: 0.3, tower: 0.1, roll: 0.16, cumulus: 0.24 },
  snow: { name: '눈구름 하늘', layer: 0.36, roll: 0.34 },
  petals: { name: '봄 하늘', cumulus: 0.46, feather: 0.1, flock: 0.05 },
  leaves: { name: '가을 하늘', scale: 0.12, flock: 0.1, feather: 0.1, cumulus: 0.12 }, // 높고 맑은 가을 하늘
};
const CLEAR = ['fluffy', 'flock', 'summer', 'feather', 'scale'];
export const skyId = (wx, day = 0) => (SKIES[wx] && !CLEAR.includes(wx) ? wx : CLEAR[(((day * 2 + Math.floor(day / 5)) % 5) + 5) % 5]);
const around = (t, a, w) => { const d = Math.abs(((t - a + 1.5) % 1) - 0.5); return Math.max(0, 1 - d / w); }; // 하루 자리 t 가 a 언저리인 정도 0~1
// 날씨 wx · 하루 자리 tod 0~1 · 지난 날 수 day → { 종류: 몫 }. 땅이 데워지는 한낮에는 솟는 구름이, 새벽·해질녘에는 낮게 깔린 구름과 높은 구름이 많다
export function skyMix(wx, tod, day, out = {}) {
  const id = skyId(wx, day), S = SKIES[id], noon = around(tod, 0.42, 0.3), calm = Math.max(around(tod, 0.05, 0.12), around(tod, 0.7, 0.12));
  const wet = id === 'rain' || id === 'snow';
  for (const k of Object.keys(KINDS)) {
    let v = S[k] ?? 0;
    if (!wet) {
      if (k === 'tower') v *= 0.45 + noon * 0.55;
      if (k === 'cumulus') v *= 1 - calm * 0.35;
      if (k === 'roll') v += calm * 0.1;
      if (k === 'flock' || k === 'scale' || k === 'feather') v *= 1 + calm * 0.3;
    }
    out[k] = v;
  }
  return out;
}
export const SKY_NAMES = Object.fromEntries(Object.entries(SKIES).map(([k, v]) => [k, v.name]));

const BAND = 0.16; // 테두리 안팎으로 거리를 재 두는 너비 (그림 한 칸 U = 1)
const U = 128; // 그림에서 길이 1 이 몇 점인지
const ATLAS = { w: 512, h: 1024 };
// 그림 자리: [종류, 칸 x, 칸 y, 칸 너비, 칸 높이] (칸 하나 = 256×128 점)
const CELLS = [
  ['cumulus', 0, 0, 1, 1], ['cumulus', 1, 0, 1, 1], ['cumulus', 0, 1, 1, 1], ['cumulus', 1, 1, 1, 1],
  ['tower', 0, 2, 1, 2], ['tower', 1, 2, 1, 2],
  ['roll', 0, 4, 1, 1], ['roll', 1, 4, 1, 1], ['flock', 0, 5, 1, 1], ['flock', 1, 5, 1, 1],
  ['feather', 0, 6, 1, 1], ['feather', 1, 6, 1, 1], ['scale', 0, 7, 1, 1], ['layer', 1, 7, 1, 0.5], ['lens', 1, 7.5, 1, 0.5],
];

const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const seq = (seed) => { let s = seed; return () => rnd((s += 1.37)); }; // 씨앗에서 이어지는 난수
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// ── 구름 그림 ──
// 뭉게구름을 이루는 공 [x, y, z, r] (x -1~1, y 0~1 위, z 앞쪽): 큰 덩이 몇 개 위에 작은 덩이, 그 위에 더 작은 덩이가 꽃양배추처럼 돋는다
function puffBalls(rand, tall) {
  const balls = [];
  const n = 5 + Math.floor(rand() * 2), W = 0.52 - tall * 0.06, peak = (rand() - 0.5) * 0.6; // peak: 가장 높이 솟은 곳 (가운데에서 조금 비켜)
  const grow = (x, y, z, r, depth) => {
    balls.push([x, y, z, r]);
    if (depth === 0) return;
    const m = depth === 2 ? 4 : 3, turn = rand();
    for (let i = 0; i < m; i++) {
      const a = Math.PI * (0.02 + 0.96 * (i + 0.15 + (rand() * 0.4 + turn * 0.3)) / m), out = 0.66 + rand() * 0.22;
      const rr = r * (depth === 2 ? 0.44 + rand() * 0.2 : 0.36 + rand() * 0.2), yy = y + Math.sin(a) * r * out;
      if (yy + rr > 0.9 || rr < 0.03) continue;
      grow(x + Math.cos(a) * r * out, yy, z + r * (rand() * 0.5 - 0.1), rr, depth - 1);
    }
  };
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1) - 0.5) * 2, hill = Math.exp(-(((u - peak) / 0.6) ** 2)); // 0~1: 솟은 곳에 가까운 정도
    const r = 0.125 + hill * (0.075 + tall * 0.04) + rand() * 0.045;
    const x = u * W + (rand() - 0.5) * 0.08;
    grow(x, 0.2 + r * 0.3, 0.04 + rand() * 0.08, r, 2);
    if (hill > 0.4) grow(x * 0.9 + (rand() - 0.5) * 0.1, 0.32 + hill * (0.06 + tall * 0.2), -0.06, r * (0.8 + rand() * 0.15), 2); // 뒤에서 솟은 덩이
  }
  return balls;
}
// 소나기구름: 굵은 기둥이 뭉게뭉게 솟는다. anvil 이면 꼭대기가 하늘 천장에 부딪혀 모루처럼 옆으로 퍼진다 (y 0~2)
function towerBalls(rand, anvil) {
  const balls = [];
  const lump = (x, y, z, r) => {
    balls.push([x, y, z, r]);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (-0.15 + 1.3 * (i + rand() * 0.8) / 5), rr = r * (0.34 + rand() * 0.22), out = r * (0.72 + rand() * 0.2);
      balls.push([x + Math.cos(a) * out, y + Math.sin(a) * out, z + r * (rand() * 0.35 - 0.05), rr]);
      if (i % 2) balls.push([x + Math.cos(a) * out * 1.12, y + Math.sin(a) * out * 1.12, z + r * rand() * 0.2, rr * 0.62]);
    }
  };
  for (let i = 0; i < 6; i++) lump((i / 5 - 0.5) * 1.3 + (rand() - 0.5) * 0.1, 0.32 + rand() * 0.08, rand() * 0.1, 0.17 + (1 - Math.abs(i / 5 - 0.5) * 2) * 0.12); // 넓은 밑동
  const top = anvil ? 1.4 : 1.5, sway = (rand() - 0.5) * 0.3;
  for (let i = 0; i < 5; i++) { // 기둥: 두툼하게 오르며 좌우로 고르지 않게 불거진다
    const u = i / 4, side = i % 2 ? 1 : -1, wide = (anvil ? 0.2 : 0.24) * (1 - u * (anvil ? 0.35 : 0.75));
    lump(sway * u + side * wide * (0.7 + rand() * 0.6), 0.55 + u * (top - 0.55), -0.02, 0.34 - u * (anvil ? 0.06 : 0.11) + rand() * 0.04);
    if (i < 4) lump(sway * u - side * wide * (1 + rand() * 0.7), 0.5 + u * (top - 0.6) + rand() * 0.1, 0.05, 0.25 - u * 0.06 + rand() * 0.04);
  }
  if (anvil) { // 모루: 기둥 끝이 나팔처럼 벌어지며 이어지고, 바람 쪽(오른쪽)으로 더 길게 끌린다
    for (let row = 0; row < 3; row++) {
      const n = 9 + row * 13, half = 0.36 + row * 0.22;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1) * 2 - 1, r = [0.2, 0.17, 0.14][row] * (1 - Math.abs(u) ** 1.7 * [0.25, 0.5, 0.74][row]) * (0.92 + rand() * 0.16); // 끝은 바늘처럼 가늘어진다
        balls.push([sway + 0.06 * row + u * half, 1.34 + row * 0.13 + Math.abs(u) * 0.05 + (rand() - 0.5) * 0.03 * (1 - Math.abs(u)), 0.06 + (1 - Math.abs(u)) * 0.08, r]);
      }
    }
  }
  return balls;
}
// 두루마리구름: 길쭉한 덩이가 몇 줄로 나란히 누워 있다
function rollBalls(rand) {
  const balls = [];
  for (let row = 0; row < 3; row++) {
    const y = 0.27 + row * 0.22, half = 0.78 - Math.abs(row - 1) * 0.14, off = (rand() - 0.5) * 0.16;
    for (let x = -half; x < half;) {
      const r = (0.09 + rand() * 0.06) * (1 - (Math.abs(x) / half) ** 3 * 0.5);
      balls.push([x + off, y + Math.sin(x * 4 + row * 2) * 0.03 + (rand() - 0.5) * 0.03, -row * 0.04, r]);
      for (let k = 0; k < 3; k++) balls.push([x + off + r * (rand() - 0.5) * 1.3, y + r * (0.35 + rand() * 0.4), -row * 0.04 + 0.02, r * (0.4 + rand() * 0.25)]); // 윗면이 몽글몽글
      x += r * (rand() < 0.14 ? 2.6 : 1.05); // 가끔 틈이 벌어진다
    }
  }
  return balls;
}
// 양떼구름: 작은 솜뭉치가 줄지어 모여 있다. 가장자리로 갈수록 작고 성기다
function flockBalls(rand) {
  const balls = [], rows = 8;
  for (let j = 0; j < rows; j++) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5 + (j % 2) * 0.5 + (rand() - 0.5) * 0.8) / n * 2 - 1, v = (j + 0.5 + (rand() - 0.5) * 0.7) / rows * 2 - 1;
      const edge = 1 - (u * u * 0.9 + v * v * 0.75) - rand() * 0.3;
      if (edge < 0) continue;
      const r = (0.026 + Math.min(0.55, edge) * 0.052) * (0.7 + rand() * 0.65), x = u * 0.88 + v * 0.08, y = 0.5 + v * 0.38 + u * 0.03; // 큰 뭉치와 작은 뭉치가 섞인다
      balls.push([x, y, 0, r]);
      for (let k = 0; k < 5; k++) { const a = rand() * Math.PI * 2, rr = r * (0.4 + rand() * 0.35); balls.push([x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 0.6, 0.01, rr]); } // 몽실몽실한 겉
    }
  }
  return balls;
}
// 그림 한 칸: R·G = 면이 향한 쪽(옆·위) · B = 골이 깊은 정도 · A = 테두리까지 거리 (0.5 가 테두리, 안쪽이 크다)
// floor·ceil: 납작하게 자르는 밑면·윗면 높이 (없으면 안 자른다)
function paintPuff(px, { ox, oy, w, h }, balls, { floor = null, ceil = null, S = 0.042 } = {}) {
  const K = 0.009, W = ATLAS.w;
  const near = new Float32Array(w * h), sum = new Float32Array(w * h), nx = new Float32Array(w * h), ny = new Float32Array(w * h);
  const minD = new Float32Array(w * h).fill(9), maxZ = new Float32Array(w * h).fill(-9);
  // 두 번 훑는다: 먼저 칸마다 가장 가까운 겉면·가장 앞선 덩이를 찾고, 그에 비해 너무 멀거나 뒤라 티가 안 나는 덩이는 섞지 않는다 (지수 계산이 무거워 만드는 시간이 절반 넘게 준다)
  for (const mix of [false, true]) {
    for (const [bx, by, bz, r] of balls) {
      const R = r + (r > 0.12 ? BAND : 0.045), R2 = R * R, X = (bx + 1) * U, Y = by * U; // 작은 덩이는 윤곽 언저리만 (먼 바깥은 큰 덩이가 채운다)
      const j1 = Math.min(h, Y + R * U);
      for (let j = Math.max(0, Math.floor(Y - R * U)); j < j1; j++) {
        const dy = (j + 0.5 - Y) / U, dy2 = dy * dy;
        if (dy2 >= R2) continue;
        const reach = Math.sqrt(R2 - dy2) * U, i1 = Math.min(w, X + reach - 0.5); // 이 줄에서 원 안에 드는 칸만
        for (let i = Math.max(0, Math.ceil(X - reach - 0.5)); i < i1; i++) {
          const dx = (i + 0.5 - X) / U, d2 = dx * dx + dy2;
          const p = j * w + i, d = Math.sqrt(d2);
          const z = d < r ? bz + Math.sqrt(r * r - d2) : bz - (d - r) * 3; // 앞으로 나온 만큼: 앞에 있는 덩이가 그 자리의 면을 정한다
          if (!mix) {
            if (d - r < minD[p]) minD[p] = d - r;
            if (z > maxZ[p]) maxZ[p] = z;
            continue;
          }
          if (minD[p] > -0.14 && d - r < minD[p] + K * 6) near[p] += Math.exp((r - d) / K * 0.5);
          if (z > maxZ[p] - S * 4) {
            const g = Math.exp((z - maxZ[p]) / S), inv = 1 / Math.max(r, d);
            sum[p] += g; nx[p] += g * dx * inv; ny[p] += g * dy * inv;
          }
        }
      }
    }
  }
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const p = j * w + i, o = ((oy + j) * W + ox + i) * 4, y = (j + 0.5) / U, x = (i + 0.5) / U - 1;
      let inside = near[p] > 0 ? Math.log(near[p]) * K * 2 : minD[p] < 0 ? BAND : -BAND; // 아주 깊은 속은 재지 않았다
      const wave = 0.012 * Math.sin(x * 9 + ox) + 0.01 * Math.sin(x * 23);
      if (floor !== null) inside = Math.min(inside, (y - floor - wave) * 0.9); // 밑면은 납작하게 (살짝 구불구불)
      if (ceil !== null) inside = Math.min(inside, (ceil + wave - y) * 0.9);
      const s = sum[p] || 1;
      px[o] = clamp01(nx[p] / s * 0.5 + 0.5) * 255;
      px[o + 1] = clamp01(ny[p] / s * 0.5 + 0.5) * 255;
      px[o + 2] = 0;
      px[o + 3] = clamp01(0.5 + inside / BAND * 0.5) * 255;
    }
  }
  // 골: 둘레보다 면이 급히 바뀌는(가운데로 모이는) 곳. 덩이와 덩이 사이가 살짝 그늘진다
  const at = (i, j, c) => px[((oy + Math.min(h - 1, Math.max(0, j))) * W + ox + Math.min(w - 1, Math.max(0, i))) * 4 + c];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const bend = at(i - 2, j, 0) - at(i + 2, j, 0) + at(i, j - 2, 1) - at(i, j + 2, 1); // + 면 오목
      px[((oy + j) * W + ox + i) * 4 + 2] = clamp01(bend / 150) * 255;
    }
  }
}
// 윤곽 없이 번지는 구름: 옅은 붓 자국을 겹쳐 짙기(A)만 그린다. marks: [x, y, 반 길이, 굵기, 휨, 짙기]
function paintSoft(px, { ox, oy, w, h }, marks) {
  const D = new Float32Array(w * h);
  for (const [mx, my, l, r, bend, k] of marks) {
    const i0 = Math.max(0, Math.floor((mx - l + 1) * U)), i1 = Math.min(w, (mx + l + 1) * U);
    for (let i = i0; i < i1; i++) {
      const u = ((i + 0.5) / U - 1 - mx) / l, fall = (1 - u * u) * (1 - u * u) * k, mid = my + bend * u * u * (u > 0 ? 1.7 : 0.3), th = r * (1.3 - u * 0.6);
      const j1 = Math.min(h, (mid + th * 2.4) * U);
      for (let j = Math.max(0, Math.floor((mid - th * 2.4) * U)); j < j1; j++) { const v = ((j + 0.5) / U - mid) / th; D[j * w + i] += fall * Math.exp(-v * v); }
    }
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = ((oy + j) * ATLAS.w + ox + i) * 4; const k = D[j * w + i]; px[o] = 128; px[o + 1] = 230; px[o + 2] = smooth(0.35, 2.2, k) * 255; px[o + 3] = clamp01(k) * 255; } // B: 두꺼운 곳은 빛이 덜 비쳐 어둡다
}
// 새털구름: 바람에 길게 빗긴 가느다란 결. 한쪽 끝이 말꼬리처럼 말려 올라간다
const featherMarks = (rand) => Array.from({ length: 34 }, (_, i) => { const l = 0.22 + rand() * 0.5, y = 0.2 + (i % 5) * 0.12 + rand() * 0.07; return [(rand() - 0.5) * (1.7 - l * 1.6), y, l, 0.006 + rand() * 0.015, 0.08 + rand() * 0.13, 0.24 + rand() * 0.38]; });
// 비늘구름: 물결처럼 줄지은 아주 작은 비늘
function scaleMarks(rand) {
  const out = [], rows = 17, n = 30;
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const u = (i + 0.5 + (rand() - 0.5) * 0.35) / n * 2 - 1, v = (j + 0.5) / rows * 2 - 1;
    const edge = 1 - (u * u + v * v * 0.8), patch = 0.5 + 0.5 * Math.sin(u * 4.3 + v * 2) * Math.sin(v * 3.1 - u * 1.7 + 1); // 군데군데 성기게
    if (edge < 0.05 || rand() > 0.6 + patch * 0.5) continue;
    out.push([u * 0.9 + v * 0.07, 0.5 + v * 0.39 + Math.sin(u * 6 + v) * 0.022 + (rand() - 0.5) * 0.007, 0.042 + rand() * 0.02, 0.011 + rand() * 0.004, -0.006, Math.min(1, edge * 1.8) * (0.35 + patch * 0.55)]);
  }
  return out;
}
// 비층구름: 하늘을 덮는 두꺼운 이불. 밑이 조금 너덜너덜하다 (y 0~0.5)
// 비층구름: 두께가 고르지 않은 넓은 장막. 덩어리 몇이 높이를 달리해 이어지고, 양 끝과 밑은 찢긴 자락으로 풀린다
const layerMarks = (rand) => [
  ...Array.from({ length: 30 }, (_, i) => { const c = i % 6, x = (c / 5 - 0.5) * 1.25; return [x + (rand() - 0.5) * 0.16, 0.26 + Math.sin(c * 2.4) * 0.05 + (rand() - 0.5) * 0.07, 0.16 + rand() * 0.2, 0.028 + rand() * 0.03, (rand() - 0.5) * 0.05, 0.42 * (1 - Math.abs(x) * 0.45)]; }),
  ...Array.from({ length: 30 }, () => { const x = (rand() - 0.5) * 1.6; return [x, 0.11 + rand() * 0.27, 0.08 + rand() * 0.12, 0.008 + rand() * 0.014, (rand() - 0.5) * 0.04, 0.22 + rand() * 0.2]; }),
];
// 렌즈구름: 매끈한 접시를 포개 놓은 모양 (y 0~0.5)
function paintLens(px, { ox, oy, w, h }) {
  const discs = [[0, 0.19, 0.82, 0.1], [0.05, 0.27, 0.58, 0.085], [0.02, 0.345, 0.32, 0.06]], K = 0.012;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + 0.5) / U - 1, y = (j + 0.5) / U, o = ((oy + j) * ATLAS.w + ox + i) * 4;
    let sum = 0, nx = 0, ny = 0;
    for (const [cx, cy, a, b] of discs) {
      const dx = (x - cx) / a, dy = (y - cy) / b, q = Math.sqrt(dx * dx + dy * dy), g = Math.exp(Math.max(-3, 1 - q) * b / K);
      sum += g; nx += g * dx * 0.6; ny += g * dy;
    }
    const m = Math.max(1, Math.hypot(nx / sum, ny / sum));
    px[o] = (nx / sum / m * 0.5 + 0.5) * 255; px[o + 1] = (ny / sum / m * 0.5 + 0.5) * 255; px[o + 2] = 0; px[o + 3] = clamp01(0.5 + Math.log(sum) * K / BAND) * 255;
  }
}
const dataTex = (px, w, h, repeat) => {
  const t = new THREE.DataTexture(px, w, h);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
};
// 칸에서 그림이 있는 네모 [왼, 아래, 오른, 위] 0~1: 판을 이만큼만 그려, 빈 둘레까지 칠하지 않는다 (느린 그래픽은 칠하는 넓이가 곧 부하다)
// min: 이보다 옅으면 셰이더에서 안 보이는 A 값. 얼룩이 윤곽을 밀어내는 만큼(0.045) 넉넉히
function trimOf(px, { ox, oy, w, h }, min) {
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (px[((oy + j) * ATLAS.w + ox + i) * 4 + 3] > min * 255) { x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); y0 = Math.min(y0, j); y1 = Math.max(y1, j + 1); }
  const m = 0.045 * U;
  return [Math.max(0, x0 - m) / w, Math.max(0, y0 - m) / h, Math.min(w, x1 + m) / w, Math.min(h, y1 + m) / h];
}
// 한 장에 모두 그린다. 돌려주는 rects: 종류마다 그림 자리 { cell: [u, v, 너비, 높이], trim } 들
function cloudAtlas() {
  const px = new Uint8Array(ATLAS.w * ATLAS.h * 4), rects = {};
  const seen = {};
  for (const [kind, cx, cy, cw, ch] of CELLS) {
    const cell = { ox: cx * 256, oy: cy * 128, w: cw * 256, h: ch * 128 }, n = (seen[kind] = (seen[kind] ?? -1) + 1);
    const rand = seq(CELLS.findIndex((c) => c[0] === kind) * 17 + n * 23 + 3);
    if (kind === 'cumulus') paintPuff(px, cell, puffBalls(rand, n / 3), { floor: 0.17 });
    else if (kind === 'tower') paintPuff(px, cell, towerBalls(rand, n === 0), { floor: 0.2, ceil: n === 0 ? 1.78 : null, S: 0.05 });
    else if (kind === 'roll') paintPuff(px, cell, rollBalls(rand), { S: 0.05 });
    else if (kind === 'flock') paintPuff(px, cell, flockBalls(rand), { S: 0.045 });
    else if (kind === 'lens') paintLens(px, cell);
    else paintSoft(px, cell, { feather: featherMarks, scale: scaleMarks, layer: layerMarks }[kind](rand));
    (rects[kind] ??= []).push({ cell: [cell.ox / ATLAS.w, cell.oy / ATLAS.h, cell.w / ATLAS.w, cell.h / ATLAS.h], trim: trimOf(px, cell, KINDS[kind].wisp ? 0.02 : 0.38) });
  }
  return { tex: dataTex(px, ATLAS.w, ATLAS.h, false), rects };
}
// 이어 붙는 얼룩 (R·G 따로): 윤곽을 흩트리고 피어오르게 한다
function noiseTex() {
  const N = 128, px = new Uint8Array(N * N * 4);
  const layer = (seed, cells) => {
    const v = Array.from({ length: cells * cells }, (_, i) => rnd(i + seed));
    return (x, y) => {
      const fx = x * cells, fy = y * cells, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
      const u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b), g = (p, q) => v[(q % cells) * cells + (p % cells)];
      return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w;
    };
  };
  const sets = [0, 1].map((c) => [[4, 0.5], [8, 0.27], [16, 0.15], [32, 0.08]].map(([n, k]) => [layer(c * 5000 + n * 40, n), k]));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) sets.forEach((set, c) => { px[(j * N + i) * 4 + c] = set.reduce((s, [f, k]) => s + f(i / N, j / N) * k, 0) * 255; });
  return dataTex(px, N, N, true);
}

// ── 셰이더 ──
const VERT = `
attribute vec3 iPos;   // 세상 자리 (구름 판 가운데)
attribute vec2 iSize;  // 판의 반 너비·반 높이
attribute vec3 iLook;  // 씨앗 · 살아 있는 정도 0~1 · 먼 곳에 묻힌 정도 0~1
attribute vec4 iCell;  // 그림 자리 (u, v, 너비, 높이)
attribute vec4 iTrim;  // 그 자리에서 그림이 있는 네모 (왼, 아래, 오른, 위)
attribute vec4 iKind;  // 좌우 뒤집기(±1) · wisp · sheet · wob (KINDS)
attribute vec2 iTone;  // 밝기 더하기 · 짙기
uniform vec3 uSunDir;
uniform vec2 uWind;
varying vec2 vUv;
varying vec3 vLook;
varying vec4 vCell;
varying vec4 vKind;
varying vec2 vTone;
varying vec3 vLight;
varying vec3 vRay;
void main() {
  // 판을 화면과 나란히 세운다: 화면 가장자리나 높은 곳에서도 밑면이 늘 반듯하다 (구름 쪽을 보게 세우면 가장자리로 갈수록 비스듬히 누웠다)
  vec3 fwd = normalize(iPos - cameraPosition);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec4 trim = iKind.x < 0.0 ? vec4(1.0 - iTrim.z, iTrim.y, 1.0 - iTrim.x, iTrim.w) : iTrim; // 뒤집은 구름은 네모도 뒤집는다
  vUv = mix(trim.xy, trim.zw, position.xy * 0.5 + 0.5);
  vec2 at = vUv * 2.0 - 1.0;
  vLook = iLook;
  vCell = iCell;
  vKind = iKind;
  vTone = iTone;
  // 빛이 오는 쪽을 판 기준으로 (옆 · 위 · 보는 이 쪽). 해가 낮아도 위가 밝게 하늘빛을 섞고, 해를 등진 구름도 너무 어둡지 않게
  vec3 sun = normalize(uSunDir + vec3(0.0, 0.75, 0.0));
  vLight = normalize(vec3(dot(sun, right), dot(sun, up) + 0.25, max(0.15, -dot(sun, fwd))));
  float lean = dot(vec3(uWind.x, 0.0, uWind.y), right) * at.y * 0.09 * iKind.w; // 바람에 윗부분이 앞서 나간다
  vec2 size = iSize * max(0.05, -dot(fwd, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]))); // 화면 가장자리에서 원근으로 부풀지 않게: 시점을 돌려도 크기가 그대로다
  vec3 wp = iPos + right * (at.x + lean) * size.x + up * at.y * size.y;
  vRay = wp - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  gl_Position.z = gl_Position.w * 0.99999; // 늘 맨 뒤에 (카메라가 그리는 끝보다 멀어도 잘리지 않는다)
}`;
const FRAG = `
uniform sampler2D uAtlas;
uniform sampler2D uNoise;
uniform float uTime;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uHaze;
uniform vec3 uSunCol;
uniform vec3 uSunDir;
uniform float uGlow;
uniform float uOver;
uniform float uVeil;
varying vec2 vUv;
varying vec3 vLook;
varying vec4 vCell;
varying vec4 vKind;
varying vec2 vTone;
varying vec3 vLight;
varying vec3 vRay;
void main() {
  float flip = vKind.x, wisp = vKind.y, sheet = vKind.z, wob = vKind.w;
  float tall = vCell.w * ${(ATLAS.h / U).toFixed(1)}; // 그림 높이 (너비는 늘 2)
  // 얼룩 둘: 큰 것은 천천히, 작은 것은 조금 빨리 위로 올라가며 윤곽을 밀어 뭉게뭉게 피어오르게 한다
  vec2 np = vec2(vUv.x * 2.0, vUv.y * tall) * 0.55 + vLook.x * vec2(3.7, 7.3);
  vec2 big = texture2D(uNoise, np + vec2(0.0, -uTime * 0.0045)).rg - 0.5;
  vec2 fine = texture2D(uNoise, np * 3.1 + vec2(uTime * 0.003, -uTime * 0.011)).rg - 0.5;
  float rise = mix(smoothstep(0.1, 0.6, vUv.y * tall), 1.0, sheet); // 밑면은 가만히, 위로 갈수록 크게
  vec2 push = (big * 0.06 + fine * 0.02) * mix(0.35, 1.0, rise) * wob / vec2(2.0, tall);
  vec2 uv = clamp(vUv + push, 0.012, 0.988);
  if (flip < 0.0) uv.x = 1.0 - uv.x;
  vec4 s = texture2D(uAtlas, vCell.xy + uv * vCell.zw);
  // 테두리: 흩어질수록 안쪽으로 파먹고, 밑면은 옅게 번진다
  float ragged = (big.x + fine.x * 1.3) * mix(1.0, wob, 0.7);
  float gone = 1.0 - vLook.y;
  float d = s.a - 0.5 + ragged * mix(0.10, 0.30, gone) - gone * 0.5;
  float soft = max(mix(0.38, 0.10, rise) * mix(1.0, 1.35, step(0.99, sheet)) + gone * 0.6, fwidth(d) * 1.5);
  float a = smoothstep(0.0, soft, d);
  float wispA = smoothstep(0.03, 0.85, s.a + ragged * 0.4 * smoothstep(0.0, 0.25, s.a) - gone * 0.8);
  a = mix(a, wispA, wisp) * vTone.y;
  a *= smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x) * smoothstep(1.0, 0.95, vUv.y) * smoothstep(0.0, 0.05, vUv.y);
  a *= (1.0 - uVeil) * smoothstep(0.0, 0.55, vLook.y);
  if (a < 0.004) discard;
  // 빛: 면이 해를 볼수록, 위에 있을수록 밝게. 두 단계로 갈라 색연필로 칠한 듯 부드러운 만화 그늘
  vec2 n = (s.rg * 2.0 - 1.0) * vec2(flip, 1.0) + (big + fine) * 0.25;
  vec3 N = normalize(vec3(n, sqrt(max(0.06, 1.0 - dot(n, n)))));
  float l = dot(N, vLight) * 0.62 + 0.02 + mix((vUv.y - 0.38) * 0.8, 0.16, sheet) - s.b * 0.24;
  float k = smoothstep(-0.30, 0.12, l) * 0.18 + smoothstep(0.12, 0.42, l) * 0.42 + smoothstep(0.42, 0.90, l) * 0.40; // 첫 단계: 그늘 속에서도 덩이가 은은히 보인다
  k = mix(k, 0.35 + k * 0.4, uOver * 0.7);
  k = mix(k, 0.9 + (big.x + fine.x) * 0.5 - s.b * 0.5, wisp);
  k = clamp(k + vTone.x, 0.0, 1.0);
  vec3 col = mix(uShade, uLit, k);
  col = mix(col, uHaze, (1.0 - rise) * 0.22 * (1.0 - wisp)); // 밑면에는 아래 하늘빛이 비친다
  // 해·달 둘레: 얇은 테두리로 빛이 새어 나온다 (두꺼운 비층구름은 해를 가린다)
  float toSun = max(0.0, dot(normalize(vRay), uSunDir));
  float thin = mix(1.0 - smoothstep(0.0, 0.42, d), 0.4, wisp);
  col += uSunCol * uGlow * (1.0 - s.b * 0.85 * wisp) * (pow(toSun, 60.0) * (0.25 + thin * 0.75) + pow(toSun, 10.0) * thin * 0.35);
  col = mix(col, uHaze, vLook.z);
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

export function createClouds(scene) {
  const N = CLOUD.grid ** 2, H = CLOUD.half;
  const { tex, rects } = cloudAtlas();
  const uniforms = {
    uAtlas: { value: tex }, uNoise: { value: noiseTex() }, uTime: { value: 0 }, uWind: { value: new THREE.Vector2(WIND.x, WIND.z) },
    uLit: { value: new THREE.Color(0xffffff) }, uShade: { value: new THREE.Color(0xa9c6ea) }, uHaze: { value: new THREE.Color(0xdcecf6) },
    uSunCol: { value: new THREE.Color(0xfff3dc) }, uSunDir: { value: new THREE.Vector3(0.3, 0.8, -0.5).normalize() },
    uGlow: { value: 0 }, uOver: { value: 0 }, uVeil: { value: 0 },
  };
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const attr = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const iPos = attr('iPos', 3), iSize = attr('iSize', 2), iLook = attr('iLook', 3), iCell = attr('iCell', 4), iTrim = attr('iTrim', 4), iKind = attr('iKind', 4), iTone = attr('iTone', 2);
  geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }));
  mesh.name = '구름';
  mesh.renderOrder = -10; // 해·달(-11) 다음, 다른 비치는 것보다 먼저
  mesh.frustumCulled = false; // 자리를 셰이더가 정한다
  scene.add(mesh);

  const clouds = Array.from({ length: N }, (_, i) => {
    const spot = (g, s) => ((g + 0.15 + rnd(i + s) * 0.7) / CLOUD.grid * 2 - 1) * H; // 바둑판 칸마다 하나씩 흩뜨려, 한쪽에 몰리지 않게
    return { i, x: spot(i % CLOUD.grid, 40), z: spot(Math.floor(i / CLOUD.grid), 50), n: 0, kind: undefined, age: 0, life: 0, px: 0, py: 0, pz: 0, d: 0 };
  });
  const order = [...clouds]; // 먼 것부터 그리는 차례
  const wrap = (v) => ((v + H) % (2 * H) + 2 * H) % (2 * H) - H; // 카메라 기준 -H ~ H 로
  let mix = null; // 지금 하늘에 떠야 할 구름 몫 (mood 가 채운다)
  let forced = null;
  // 0~1 자리 u 가 어느 구름 몫에 드는지 (모자라는 끝은 빈 하늘 null). 몫이 조금 바뀌면 경계에 있던 자리만 다른 구름으로 바뀐다
  const pick = (u) => { for (const k in mix) if ((u -= mix[k]) < 0) return k; return null; };
  // 자리 c 에 새 구름을 띄운다: 종류·모양·크기를 새로 뽑는다
  const spawn = (c) => {
    c.n++;
    const h = (k) => rnd(c.i * 7.13 + c.n * 3.71 + k);
    c.u = h(0);
    c.kind = pick(c.u);
    c.age = 0;
    c.life = 0;
    c.span = THREE.MathUtils.lerp(...CLOUD.life, h(1));
    c.fade = THREE.MathUtils.lerp(...CLOUD.fade, h(2));
    if (!c.kind) return;
    const K = KINDS[c.kind], cells = rects[c.kind];
    c.rect = cells[Math.floor(h(3) * cells.length)];
    c.flip = h(4) < 0.5 ? -1 : 1;
    c.w = K.w[0] + h(5) ** 1.5 * (K.w[1] - K.w[0]); // 작은 구름이 많고 큰 구름은 드물게
    c.h = c.w * K.h * (0.88 + h(6) * 0.24);
    c.y = THREE.MathUtils.lerp(...K.y, h(7));
    c.pace = K.pace * (0.85 + h(8) * 0.3); // 높이마다 바람이 달라 서로 앞서거니 뒤서거니
    c.seed = h(9);
  };
  let last = null;
  return {
    // 날씨·하루 시간 (client/src/weather.js): lit·shade 밝은 쪽·그늘 색 · haze 지평선 하늘색 · sunCol·sunDir 해(밤에는 달) · glow 테두리 빛 0~1 · over 흐림 0~1 · veil 물안개·모래 먼지에 가린 정도 0~1
    // wx·tod·day: 어떤 구름이 뜰지 (skyMix)
    mood({ lit, shade, haze, sunCol, sunDir, glow, over, veil, wx, tod, day }) {
      uniforms.uLit.value.copy(lit); uniforms.uShade.value.copy(shade); uniforms.uHaze.value.copy(haze); uniforms.uSunCol.value.copy(sunCol);
      if (sunDir.lengthSq() > 0) uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uGlow.value = glow; uniforms.uOver.value = over; uniforms.uVeil.value = veil;
      if (forced) mix = forced; else mix = skyMix(wx, tod, day, mix ?? {});
    },
    rects, // 종류마다 그림 자리 (확인 화면용)
    // 확인 화면(clouds.html)용: 정한 몫으로 하늘을 새로 채운다 (null 이면 날씨를 따른다)
    force(m) { forced = m; mix = m ? { ...m } : null; for (const c of clouds) c.kind = undefined; },
    // 매 장면: 바람에 밀려 흘러가고, 카메라 둘레 하늘 네모 안으로 감아 넣는다
    // show: false 면 (건물 안) 구름을 그리지 않는다. 시간은 흘려 두어 밖에 나왔을 때 구름이 한꺼번에 밀려가지 않게
    update(t, camera, show = true) {
      const dt = last === null ? 0 : Math.min(0.5, Math.max(0, t - last));
      last = t;
      mesh.visible = show && uniforms.uVeil.value < 0.99;
      if (!mesh.visible || !mix) return;
      uniforms.uTime.value = t;
      const v = WIND.speed * windGust(t) * dt, over = uniforms.uOver.value;
      const { x: cx, y: cy, z: cz } = camera.position;
      for (const c of order) {
        // 한살이: 피어나서 오래 떠 있다가 흩어진다. 날씨가 바뀌어 이 자리에 다른 구름이 떠야 하면 일찍 흩어진다
        if (c.kind === undefined) { spawn(c); c.age = rnd(c.i + 10) * c.span; c.life = 1; } // 처음 들어왔을 때는 이미 떠 있는 하늘
        c.age += dt;
        const leaving = c.age > c.span || pick(c.u) !== c.kind;
        c.life = clamp01(c.life + (leaving ? -dt : dt) / c.fade);
        if (leaving && (c.life <= 0 || !c.kind)) spawn(c);
        const pace = v * (c.kind ? c.pace : 1);
        c.x += WIND.x * pace;
        c.z += WIND.z * pace;
        const rx = wrap(c.x - cx), rz = wrap(c.z - cz);
        c.d = Math.hypot(rx, rz);
        c.px = cx + rx; c.pz = cz + rz;
      }
      order.sort((a, b) => b.d - a.d);
      let k = 0;
      for (const c of order) {
        if (!c.kind) continue;
        const K = KINDS[c.kind];
        c.py = c.y - c.d * c.d * CLOUD.sink;
        const alive = smooth(0, 1, c.life) * (1 - smooth(CLOUD.far[0], CLOUD.far[1], c.d))
          * (K.near ? smooth(K.near[0], K.near[1], c.d) : smooth(0.14, 0.34, c.d / Math.max(1, c.py))); // 바로 머리 위에서는 옆모습이 어색해 흩어 둔다
        if (alive < 0.01) continue;
        const grow = 0.88 + 0.16 * smooth(0, 1, c.age / c.span); // 떠 있는 동안 조금씩 부푼다
        const s = grow * (c.kind === 'cumulus' ? (1 + over * 0.35) * (0.62 + 0.38 * smooth(80, 280, c.d)) : 1);
        const el = (c.py - cy) / Math.hypot(c.d, c.py - cy); // 올려다보는 정도 (사인)
        const thin = K.flat ? 0.34 + 0.66 * smooth(0, 0.6, el) : 1; // 납작한 층은 멀수록 옆에서 보여 얇다
        iPos.setXYZ(k, c.px, c.py, c.pz);
        iSize.setXY(k, c.w * s, c.h * s * thin);
        iLook.setXYZ(k, c.seed, alive, smooth(170, CLOUD.far[1], c.d) * 0.42);
        iCell.setXYZW(k, ...c.rect.cell);
        iTrim.setXYZW(k, ...c.rect.trim);
        iKind.setXYZW(k, c.flip, K.wisp ?? 0, K.sheet ?? 0, K.wob);
        iTone.setXY(k, K.tone, K.alpha);
        k++;
      }
      geo.instanceCount = k;
      for (const a of [iPos, iSize, iLook, iCell, iTrim, iKind, iTone]) a.needsUpdate = true;
    },
  };
}
