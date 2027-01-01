// 전사 Lv 40 스킬의 땅 효과: 도발 고리(기사) · 파쇄참 충격파와 갈라진 땅(대검사)
// 모두 { obj, update(dt) → 살아 있나 } 라 arrows.addBurst 에 넣으면 알아서 돌고 치워진다. 둥근 지평선·언덕에는 groundmark.js 가 맞춘다
import * as THREE from 'three';
import { groundMark, shape, warnMat } from './monsters/groundmark.js';
import { FX } from './fx.js';

const { smoothstep } = THREE.MathUtils;
const out = (k) => 1 - (1 - Math.min(1, k)) ** 2;
const end = (g) => { for (const m of g.children) { m.geometry.dispose(); m.material.dispose(); } };

// 둥글게 퍼지는 고리들. waves: [{ at 나가는 때(초), color, opacity }] · grow 끝까지 퍼지는 초 · life 사라지는 초
function rings(x, y, z, radius, waves, grow, life, inner) {
  const g = new THREE.Group();
  g.position.y = y;
  const [loc, idx] = shape('ring', { inner });
  const list = waves.map((w) => { const m = groundMark(loc, idx, warnMat(0, w.color)); g.add(m.mesh); return { ...w, m }; });
  let t = 0;
  return {
    obj: g,
    update(dt) {
      t += dt;
      let on = false;
      for (const w of list) {
        const s = t - w.at;
        w.m.mesh.visible = s >= 0 && s < life;
        if (s < life) on = true;
        if (!w.m.mesh.visible) continue;
        w.m.place(x, z, 0, Math.max(0.1, radius * out(s / grow)));
        w.m.fit(0.07);
        w.m.mesh.material.opacity = w.opacity * (1 - smoothstep(s, grow * 0.6, life));
      }
      if (!on) end(g);
      return on;
    },
  };
}

// 도발: 붉은 고리가 도발이 닿는 넓이까지 한 번 퍼진다 (뒤따르는 옅은 고리 하나와 함께)
export const makeTauntRing = (x, y, z, radius) => rings(x, y, z, radius, [{ at: 0, color: '#ff5a3c', opacity: 0.75 }, { at: 0.09, color: '#ffb23c', opacity: 0.4 }], 0.45, 0.8, 0.9);
// 꼭짓점마다 색과 진하기를 따로 가진 땅 그림 (가장자리가 스르르 옅어진다). rgba 를 고친 뒤 mark.paint() 를 부른다
function softMark(loc, idx) {
  const m = groundMark(loc, idx, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const rgba = new Float32Array(loc.length * 4), attr = new THREE.BufferAttribute(rgba, 4);
  m.mesh.geometry.setAttribute('color', attr);
  m.mesh.visible = true;
  return { ...m, rgba, paint: () => { attr.needsUpdate = true; } };
}
const rnd = (a, b) => a + Math.random() * (b - a);

// 파쇄참 충격파: 땅을 훑고 나가는 흙먼지 물결. 앞머리는 얇고 밝게, 뒤로는 흙빛으로 길게 옅어진다. 둘레는 살짝 울퉁불퉁하고
// 처음엔 확 나갔다가 radius m 에서 느려지며 스러진다. 물결이 지나는 자리마다 먼지가 인다
const WAVE = { grow: 0.5, life: 0.75, seg: 96, head: '#fff3d8', tail: '#b0824f', dust: [[0.3, 8], [0.55, 12], [0.8, 14]] }; // dust: [넓이의 몇 배까지 갔을 때, 먼지 수]
// 물결 단면: [앞머리에서 뒤로 물러난 정도(0~1), 진하기, 앞머리 색이 섞인 정도]
const WAVE_ROWS = [[0, 0, 1], [0.16, 0.5, 0.9], [0.32, 0.5, 0.35], [0.6, 0.3, 0], [1, 0, 0]];
export function makeCrashRing(x, y, z, radius) {
  const N = WAVE.seg, R = WAVE_ROWS.length, loc = [], idx = [];
  for (let j = 0; j < R; j++) for (let i = 0; i <= N; i++) loc.push([0, 0]);
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, c = a + N + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const m = softMark(loc, idx), g = new THREE.Group();
  g.position.y = y;
  g.add(m.mesh);
  m.place(x, z, 0, 1);
  const p = [0, 1, 2, 3].map(() => rnd(0, Math.PI * 2)), head = new THREE.Color(WAVE.head), tail = new THREE.Color(WAVE.tail);
  const rough = [], thick = []; // 쪽마다 앞서고 뒤처지는 정도 · 짙고 옅은 정도
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    rough.push(Math.sin(a * 3 + p[0]) * 0.03 + Math.sin(a * 7 + p[1]) * 0.018);
    thick.push(0.78 + Math.sin(a * 4 + p[2]) * 0.14 + Math.sin(a * 9 + p[3]) * 0.08);
  }
  let t = 0, puffs = 0;
  return {
    obj: g,
    update(dt) {
      t += dt;
      if (t >= WAVE.life) { end(g); return false; }
      const k = 1 - (1 - Math.min(1, t / WAVE.grow)) ** 2.6, front = Math.max(0.15, radius * k);
      const wide = Math.min(front, 0.5 + 1.2 * k), fade = (1 - smoothstep(t, WAVE.grow * 0.25, WAVE.life)) * smoothstep(t, 0, 0.04);
      for (let j = 0; j < R; j++) {
        const [back, alpha, mix] = WAVE_ROWS[j];
        for (let i = 0; i <= N; i++) {
          const o = j * (N + 1) + i, a = (i / N) * Math.PI * 2, r = Math.max(0, front * (1 + rough[i] * k) - back * wide * thick[i]);
          loc[o][0] = Math.sin(a) * r; loc[o][1] = Math.cos(a) * r;
          m.rgba[o * 4] = tail.r + (head.r - tail.r) * mix; m.rgba[o * 4 + 1] = tail.g + (head.g - tail.g) * mix; m.rgba[o * 4 + 2] = tail.b + (head.b - tail.b) * mix;
          m.rgba[o * 4 + 3] = alpha * thick[i] * fade;
        }
      }
      m.paint();
      m.fit(0.07);
      while (puffs < WAVE.dust.length && k >= WAVE.dust[puffs][0]) { // 앞머리를 따라 낮게 이는 먼지
        const [, n] = WAVE.dust[puffs++], turn = rnd(0, Math.PI * 2);
        for (let i = 0; i < n; i++) {
          const a = turn + ((i + rnd(-0.35, 0.35)) / n) * Math.PI * 2, r = front * rnd(0.78, 1);
          FX.burst('soil', 1, x + Math.sin(a) * r, y + 0.08, z + Math.cos(a) * r, { floor: y, dir: [Math.sin(a), Math.cos(a)], spread: 0.4, power: rnd(0.6, 1.1) });
        }
      }
      return true;
    },
  };
}

// 파쇄참 갈라진 땅: 칼이 닿은 줄을 따라 먼저 쩍 갈라지고, 거기서 잔금이 바깥으로 뻗어 나간다. 잠깐 남았다가 가늘어지며 아문다
// rot: 보는 쪽 · long: 벤 줄 길이 · mid: 잔금이 퍼지는 가운데까지 거리 · radius: 충격파 넓이
const CRACK = { speed: 20, hold: 0.9, life: 1.9, deep: '#4a3423', lip: '#a97c4e' }; // speed: 금이 뻗는 빠르기 (m/초)
export function makeCrack(x, y, z, rot, long, mid, radius) {
  const bones = [], idx = []; // bones: 금의 마디 { x, z 가운데 · nx, nz 옆 방향 · half 반폭 · d 칼이 닿은 자리에서 금을 따라온 거리 }
  const branch = (sx, sz, a, len, w, n, d0, forks = 0) => {
    let px = sx, pz = sz, b = a, turn = 0;
    const base = bones.length;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      bones.push({ x: px, z: pz, nx: Math.cos(b), nz: -Math.sin(b), half: w * (1 - k) ** 0.9 * (i && i < n ? rnd(0.7, 1.25) : 1), d: d0 + len * k });
      if (i) { const o = (base + i) * 2; idx.push(o - 2, o - 1, o, o, o - 1, o + 1); }
      if (i === n) break;
      if (forks && i > 1 && i < n - 1 && Math.random() < 0.5) { forks--; branch(px, pz, b + rnd(0.5, 0.95) * (Math.random() < 0.5 ? -1 : 1), len * (1 - k) * rnd(0.4, 0.7), w * (1 - k) * 0.65, 3, d0 + len * k); } // 곁가지
      turn = -turn * 0.5 + rnd(-0.5, 0.5); // 한쪽으로 꺾이면 다음엔 되돌아와 크게 휘지 않는다
      b = a + turn;
      px += Math.sin(b) * len / n; pz += Math.cos(b) * len / n;
    }
  };
  branch(0, 0.15, 0, long * 1.05, 0.12, 10, 0);
  const n = 7, off = rnd(0, 1);
  for (let i = 0; i < n; i++) {
    const a = ((i + off + rnd(-0.3, 0.3)) / n) * Math.PI * 2, along = Math.cos(a) * 0.35; // 앞으로 가는 금은 벤 줄의 앞쪽에서, 뒤로 가는 금은 뒤쪽에서 갈라져 나온다 (한 점에서 다 뻗으면 별처럼 보인다)
    branch(0, mid + along, a, radius * rnd(0.26, 0.66), rnd(0.045, 0.085), 6, (mid + along) * 0.6, 1);
  }
  const g = new THREE.Group();
  g.position.y = y;
  // 아래: 들뜬 흙 테두리(넓고 옅게) · 위: 깊은 금
  const layers = [[CRACK.lip, 0.4, 1.9, 0.055], [CRACK.deep, 0.8, 1, 0.065]].map(([color, alpha, wide, lift], i) => {
    const loc = bones.flatMap(() => [[0, 0], [0, 0]]), m = softMark(loc, idx), c = new THREE.Color(color);
    for (let o = 0; o < loc.length; o++) { m.rgba[o * 4] = c.r; m.rgba[o * 4 + 1] = c.g; m.rgba[o * 4 + 2] = c.b; }
    m.mesh.renderOrder = 1 + i * 0.5; // 충격파(2)보다 아래에
    m.place(x, z, rot, 1);
    g.add(m.mesh);
    return { loc, m, alpha, wide, lift };
  });
  const far = Math.max(...bones.map((b) => b.d)) / CRACK.speed + 0.1; // 다 뻗은 때 (초)
  let t = 0, still = false;
  return {
    obj: g,
    update(dt) {
      t += dt;
      if (t >= CRACK.life) { end(g); return false; }
      if (t > far && t < CRACK.hold) { if (still) return true; still = true; } // 다 뻗고 아물기 전까지는 그대로라 다시 셈하지 않는다
      const heal = smoothstep(t, CRACK.hold, CRACK.life);
      for (const { loc, m, alpha, wide, lift } of layers) {
        bones.forEach((b, i) => {
          const s = Math.min(1, Math.max(0, (t * CRACK.speed - b.d) / (CRACK.speed * 0.06))), w = b.half * wide * s * (1 - heal * 0.75);
          loc[i * 2][0] = b.x + b.nx * w; loc[i * 2][1] = b.z + b.nz * w;
          loc[i * 2 + 1][0] = b.x - b.nx * w; loc[i * 2 + 1][1] = b.z - b.nz * w;
          m.rgba[i * 8 + 3] = m.rgba[i * 8 + 7] = alpha * s * (1 - heal);
        });
        m.paint();
        m.fit(lift);
      }
      return true;
    },
  };
}
