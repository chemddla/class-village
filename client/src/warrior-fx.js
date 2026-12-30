// 전사 Lv 40 스킬의 땅 효과: 도발 고리(기사) · 파쇄참 충격파와 갈라진 땅(대검사)
// 모두 { obj, update(dt) → 살아 있나 } 라 arrows.addBurst 에 넣으면 알아서 돌고 치워진다. 둥근 지평선·언덕에는 groundmark.js 가 맞춘다
import * as THREE from 'three';
import { groundMark, shape, warnMat } from './monsters/groundmark.js';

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
// 파쇄참 충격파: 흙빛 고리 하나가 radius m 까지 빠르게 퍼진다
export const makeCrashRing = (x, y, z, radius) => rings(x, y, z, radius, [{ at: 0, color: '#fff0cf', opacity: 0.8 }, { at: 0.05, color: '#c99a62', opacity: 0.5 }], 0.3, 0.55, 0.72);

// 파쇄참 갈라진 땅: 칼이 내려온 줄(앞으로 길게)과 둘레로 뻗은 들쭉날쭉한 금. 잠깐 남았다가 옅어진다
// from: 칼이 닿기 시작한 자리 · rot: 보는 쪽 · long: 벤 줄 길이 · mid: 줄기가 퍼지는 가운데까지 거리 · radius: 충격파 넓이
export function makeCrack(x, y, z, rot, long, mid, radius) {
  const loc = [], idx = [];
  // 한 줄기: 가운데가 굵고 끝이 뾰족한 꺾은선
  const branch = (sx, sz, a, len, w, n) => {
    let px = sx, pz = sz, b = a;
    const base = loc.length;
    for (let i = 0; i <= n; i++) {
      const k = i / n, half = w * (1 - k) ** 0.8 * (i ? 0.75 + Math.random() * 0.5 : 1);
      loc.push([px + Math.cos(b) * half, pz - Math.sin(b) * half], [px - Math.cos(b) * half, pz + Math.sin(b) * half]);
      if (i) { const o = base + i * 2; idx.push(o - 2, o - 1, o, o, o - 1, o + 1); }
      b = a + (Math.random() - 0.5) * 1.1;
      px += Math.sin(b) * len / n; pz += Math.cos(b) * len / n;
    }
  };
  branch(0, -0.1, 0, long, 0.13, 9);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5 + (Math.random() - 0.5) * 0.5) / 8) * Math.PI * 2;
    branch(0, mid, a, radius * (0.45 + Math.random() * 0.25), 0.085, 6);
  }
  const m = groundMark(loc, idx, warnMat(0.75, '#4a3423')), g = new THREE.Group();
  g.position.y = y;
  g.add(m.mesh);
  m.mesh.visible = true;
  m.place(x, z, rot, 1);
  m.fit(0.06);
  let t = 0;
  return {
    obj: g,
    update(dt) {
      t += dt;
      m.mesh.material.opacity = 0.75 * (1 - smoothstep(t, 0.9, 1.8));
      if (t < 1.8) return true;
      end(g);
      return false;
    },
  };
}
