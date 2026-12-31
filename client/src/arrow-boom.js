// 애로우붐이 터지는 모습 (사냥꾼 Lv 40, SKILLS.arrowBoom): 노란 번쩍임 → 주황 불덩이 → 몽글몽글한 연기 + 땅을 따라 퍼지는 흙먼지 고리
// arrows.addBurst 에 넣는다. 피해는 main.js boomAt
import * as THREE from 'three';
import { FX } from './fx.js';

const BALL = new THREE.SphereGeometry(1, 20, 14), RING = new THREE.RingGeometry(0.76, 1, 44).rotateX(-Math.PI / 2);
const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
const SMOKE = ['#8d8580', '#a79f98', '#746c67'];
// at: 터진 자리 (화면에 그린 자리) · floor: 땅 높이 · radius: 다치는 넓이(m)
export function makeBoom(at, floor, radius) {
  const g = new THREE.Group();
  g.position.copy(at);
  const flash = new THREE.Mesh(BALL, mat('#fff6c8', 1)), fire = new THREE.Mesh(BALL, mat('#ff9a2e', 0.9)), ring = new THREE.Mesh(RING, mat('#e9d3a8', 0.75));
  ring.position.y = floor + 0.06 - at.y;
  g.add(ring, fire, flash);
  const puffs = Array.from({ length: 9 }, (_, i) => { // 둥근 연기 덩이
    const m = new THREE.Mesh(BALL, mat(SMOKE[i % 3], 0)), a = (i / 9) * Math.PI * 2 + Math.random() * 0.5, r = i ? 0.55 + Math.random() * 0.45 : 0;
    m.userData = { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.25 + Math.random() * 0.6, s: 0.4 + Math.random() * 0.25, at: 0.05 + Math.random() * 0.06 };
    g.add(m);
    return m;
  });
  FX.burst('flame', 20, at.x, at.y, at.z, { floor, spread: Math.PI, power: 1.5 });
  FX.burst('dust', 18, at.x, floor + 0.05, at.z, { floor, ring: true, power: 1.7 });
  FX.burst('spark', 14, at.x, at.y, at.z, { floor, power: 1.4 });
  let t = 0;
  const all = [flash, fire, ring, ...puffs];
  return {
    obj: g,
    update(dt) {
      t += dt;
      const f = Math.min(1, t / 0.16), b = Math.min(1, t / 0.34), o = 1 - (1 - b) ** 3;
      flash.scale.setScalar(0.25 + radius * 0.34 * f);
      flash.material.opacity = 1 - f;
      flash.visible = f < 1;
      fire.scale.setScalar(0.2 + radius * 0.36 * o);
      fire.material.color.setRGB(1, 0.6 - 0.35 * b, 0.18 - 0.12 * b);
      fire.material.opacity = 0.9 * (1 - b) ** 1.3;
      fire.visible = b < 1;
      ring.scale.setScalar(Math.max(0.05, radius * o));
      ring.material.opacity = 0.75 * (1 - Math.min(1, t / 0.45));
      for (const m of puffs) {
        const p = m.userData, k = Math.min(1, Math.max(0, t - p.at) / 0.75), e = 1 - (1 - k) ** 3;
        m.position.set(p.x * radius * 0.5 * e, p.y * radius * 0.42 * e + 0.35 * k, p.z * radius * 0.5 * e);
        m.scale.setScalar(Math.max(0.01, p.s * (0.35 + 0.9 * e)));
        m.material.opacity = k <= 0 ? 0 : 0.62 * (1 - k) ** 1.2;
      }
      if (t < 0.9) return true;
      for (const m of all) m.material.dispose();
      return false;
    },
  };
}
