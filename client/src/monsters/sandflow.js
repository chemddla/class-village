// 흐르는 모래 그림: 안이나 밖으로 줄줄이 움직이는 모래 물결 고리 (모래시계 굴의 방 dungeon-traps.js · 개미귀신 뒤집기 forestboss.js)
import * as THREE from 'three';
import { groundMark, shape } from './groundmark.js';
import { curveDrop } from '../materials.js';
import { FX } from '../fx.js';

const N = 5;
export function createSandFlow(parent) {
  const [l, ix] = shape('ring', { inner: 0.9 });
  const rings = Array.from({ length: N }, () => { const m = groundMark(l, ix, new THREE.MeshBasicMaterial({ color: '#a8763f', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.mesh.renderOrder = 1; parent.add(m.mesh); return m; });
  let p = 0, fx = 0;
  return {
    // (x, z) 를 가운데로 반지름 R 안 · v: m/초 (+ 밖으로, - 안으로) · k: 세기 0~1
    show(x, z, R, v, dt, k = 1) {
      p = (((p + v * dt / R) % 1) + 1) % 1;
      rings.forEach((m, i) => {
        const u = (p + i / N) % 1;
        m.mesh.visible = k > 0.02;
        if (!m.mesh.visible) return;
        m.place(x, z, 0, R * (0.12 + 0.86 * u));
        m.fit(0.03);
        m.mesh.material.opacity = 0.42 * k * Math.sin(Math.PI * u) ** 0.7;
      });
      if (k > 0.3 && (fx -= dt) <= 0) { // 모래 알갱이가 흐르는 쪽으로 튐
        fx = 0.09;
        const a = Math.random() * Math.PI * 2, r = R * (0.25 + 0.7 * Math.sqrt(Math.random())), sx = x + Math.sin(a) * r, sz = z + Math.cos(a) * r, gy = -curveDrop(sx, sz), s = Math.sign(v);
        FX.burst('sand', 2, sx, gy + 0.05, sz, { floor: gy, power: 0.5, dir: [Math.sin(a) * s, Math.cos(a) * s], spread: 0.4 });
      }
    },
    hide() { for (const m of rings) m.mesh.visible = false; },
    dispose() { for (const m of rings) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); } },
  };
}
// 흐르는 모래에 끌리는 빠르기 [x, z] (m/초): 가운데에 바짝 붙으면(stop m) 더 안으로 안 끌림
export function flowPull(p, x, z, v, stop = 0.6) {
  const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
  if (d < 0.01 || (v < 0 && d < stop)) return [0, 0];
  return [(dx / d) * v, (dz / d) * v];
}
