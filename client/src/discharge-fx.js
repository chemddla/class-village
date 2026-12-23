// 방전 (전격술사 Lv 35, SKILLS.discharge) 그림: 물결마다 땅을 타고 사방으로 뻗는 번개 줄기 + 맞는 넓이까지 퍼지는 노란 고리
// 줄기는 zap.js 가 그리므로 여기서는 지나는 점만 정하고, 고리는 { obj, update(dt) → 살아 있나 } 라 arrows.addBurst 에 넣는다
import * as THREE from 'three';
import { curveDrop } from './materials.js';

const LIFE = 340, REACH = 190, STEP = 40; // ms: 줄기 한 물결이 사라질 때까지 · 끝까지 뻗는 때 · 뻗는 모양을 바꾸는 간격 (장면마다 새로 만들면 무겁다)
const RING_T = 0.42; // 초: 고리가 다 퍼져 사라질 때까지
const rnd = (a) => (Math.random() - 0.5) * 2 * a;

// 한 물결의 줄기들: 가운데에서 radius m 끝까지 구불구불 뻗는 길, 하나 건너 하나는 중간에 갈라진다. n 줄기 수
export function dischargeRays(radius, n) {
  const turn = Math.random() * Math.PI * 2;
  return Array.from({ length: n }, (_, i) => {
    let a = turn + ((i + rnd(0.28)) / n) * Math.PI * 2;
    const at = (d, b) => [Math.sin(b) * d, Math.cos(b) * d];
    const main = [at(0.16, a), at(0.5, a)];
    for (let d = 1.5; d < radius - 0.4; d += 1.15) main.push(at(d, a + rnd(0.4 / d + 0.05)));
    main.push(at(radius, a));
    if (i % 2) return { main, fork: null };
    const k = 3, [fx, fz] = main[k], d = Math.hypot(fx, fz), b = Math.atan2(fx, fz) + (Math.random() < 0.5 ? -1 : 1) * 0.3; // 갈라진 가지
    return { main, fork: { d, pts: [main[k], at(d + 0.9, b), at(Math.min(radius, d + 2), b + rnd(0.12))] } };
  });
}
// 길의 from ~ to m 부분만 (가운데에서 잰 거리)
function cut(path, from, to) {
  const out = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [p, q] = [path[i], path[i + 1]], a = Math.hypot(...p), b = Math.hypot(...q);
    if (b <= from || a >= to || b <= a) continue;
    const on = (d) => { const u = (d - a) / (b - a); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; };
    if (!out.length) out.push(a < from ? on(from) : p);
    out.push(b > to ? on(to) : q);
  }
  return out;
}
// 한 물결 그리기. age: 물결이 나간 뒤 ms · at: 가운데 { x, y 땅 높이, z } · zaps: zap.js
export function drawRays(zaps, key, rays, at, radius, age) {
  if (age < 0 || age >= LIFE) return;
  const s = Math.min(LIFE, (Math.floor(age / STEP) + 1) * STEP);
  const head = radius * (1 - (1 - Math.min(1, s / REACH)) ** 2);
  const tail = radius * 0.75 * Math.max(0, (s - REACH) / (LIFE - REACH)); // 다 뻗고 나면 가운데부터 걷힌다
  const alpha = age < REACH ? 1 : 1 - ((age - REACH) / (LIFE - REACH)) ** 1.5;
  const lay = (path) => path.map(([x, z]) => {
    const up = Math.max(0, 1 - Math.hypot(x, z) / 0.5) * 0.45; // 몸에서 나와 땅으로 내려온다
    return new THREE.Vector3(at.x + x, at.y - curveDrop(at.x + x, at.z + z) + 0.12 + up, at.z + z);
  });
  rays.forEach(({ main, fork }, i) => {
    const m = cut(main, tail, head);
    if (m.length > 1) zaps.set(`${key}_${i}`, lay(m), { w: 1.3, dots: false, alpha });
    const f = fork && head > fork.d ? cut(fork.pts, Math.max(tail, fork.d), head) : [];
    if (f.length > 1) zaps.set(`${key}_${i}f`, lay(f), { w: 0.75, dots: false, alpha });
  });
}

// 고리: 바깥 끝(= 맞는 넓이)은 또렷하고 안쪽으로 갈수록 투명하게 녹는다
const RING = (() => {
  const g = new THREE.RingGeometry(0.7, 1, 72, 4).rotateX(-Math.PI / 2), p = g.attributes.position;
  const c = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const u = (Math.hypot(p.getX(i), p.getZ(i)) - 0.7) / 0.3; c.set([1, 0.74 + 0.22 * u, 0.12 + 0.4 * u, Math.min(1, u) ** 2.6], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  return g;
})();
// 모으기 시작할 때 넣어 두면(투명하게: 셰이더 준비를 미리 끝낸다) started() 가 참이 된 때부터 hits 번, gap 초 간격으로 퍼진다. alive() 가 아니면 새로 나가지 않는다
export function makeDischargeRings(at, radius, hits, gap, started, alive) {
  const g = new THREE.Group();
  g.position.set(at.x, at.y - curveDrop(at.x, at.z) + 0.07, at.z);
  const rings = Array.from({ length: hits }, () => {
    const m = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    m.scale.setScalar(0.01);
    m.renderOrder = 2;
    g.add(m);
    return m;
  });
  let t = -1, stop = Infinity; // stop: 끊긴 때 (그 뒤 물결은 안 나간다)
  return {
    obj: g,
    update(dt) {
      if (t < 0) { if (started()) t = 0; } else t += dt;
      if (stop === Infinity && !alive()) stop = Math.max(0, t);
      let on = t < 0 && stop === Infinity;
      rings.forEach((m, i) => {
        const s = t - i * gap, u = s / RING_T;
        const show = t >= 0 && u >= 0 && u < 1 && i * gap <= stop;
        m.visible = t < 0 || show;
        if (t >= 0 && u < 1 && i * gap <= stop) on = true;
        if (!show) return;
        m.scale.setScalar(Math.max(0.05, radius * (1 - (1 - Math.min(1, u / 0.6)) ** 2)));
        m.material.opacity = 0.85 * (1 - THREE.MathUtils.smoothstep(u, 0.4, 1));
      });
      if (on) return true;
      rings.forEach((m) => m.material.dispose());
      return false;
    },
  };
}
