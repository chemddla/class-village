// 날아가는 화살 뒤로 이어지는 빛 띠 (멀티샷 · 럭샷 · 애로우붐): 지나온 자리를 짧게 이어 카메라를 보는 띠로 그린다. 뒤로 갈수록 가늘고 옅어진다
// arrows.addBurst 에 넣는다: { obj, update(dt) → 살아 있나 }
import * as THREE from 'three';
import { FX } from './fx.js';

const MAX = 28; // 띠 마디 수
let mat = null; // 색은 점마다 (모든 띠가 재질 하나를 나눠 쓴다)
const cam = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), here = new THREE.Vector3();

// at(out): 지금 자리를 out 에 넣고 true, 화살이 없어졌으면 false (남은 띠가 사라지고 끝) · width 굵기(m) · life 띠가 남는 초
export function makeTail(at, { color = '#bfeaff', width = 0.09, life = 0.14, opacity = 0.85 } = {}) {
  mat ??= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false });
  const c = new THREE.Color(color);
  const pos = new Float32Array(MAX * 6), col = new Float32Array(MAX * 8), idx = [];
  for (let i = 0; i < MAX - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, 0);
  const obj = new THREE.Mesh(geo, mat);
  obj.frustumCulled = false;
  obj.renderOrder = 2;
  const pts = []; // 새것부터 { x, y, z, age }
  let on = true;
  return {
    obj,
    update(dt) {
      for (const p of pts) p.age += dt;
      while (pts.length && pts.at(-1).age > life) pts.pop();
      on &&= !!at(here); // 화살이 없어지면 남은 띠만 사라진다
      if (on && (!pts.length || Math.hypot(pts[0].x - here.x, pts[0].y - here.y, pts[0].z - here.z) > 0.03)) {
        pts.unshift({ x: here.x, y: here.y, z: here.z, age: 0 });
        if (pts.length > MAX) pts.pop();
      }
      const n = pts.length;
      if (!n && !on) { geo.dispose(); return false; }
      geo.setDrawRange(0, Math.max(0, n - 1) * 6);
      for (let i = 0; i < n; i++) {
        const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], k = 1 - p.age / life;
        dir.set(a.x - b.x, a.y - b.y, a.z - b.z);
        cam.copy(FX.cam?.position ?? here).sub(here.set(p.x, p.y, p.z));
        side.crossVectors(dir, cam).normalize().multiplyScalar((width / 2) * k);
        pos.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], i * 6);
        const o = opacity * k;
        col.set([c.r, c.g, c.b, o, c.r, c.g, c.b, o], i * 8);
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      return true;
    },
  };
}
// 화살 하나를 따라가는 띠 (화살 깃 자리에서 시작)
export const arrowTail = (a, opt) => makeTail((out) => !a.gone && a.stuck < 0 && !!out.copy(a.mesh.position), opt);
