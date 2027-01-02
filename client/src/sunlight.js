// 거울 · 그림자 · 햇빛: 모래 피라미드의 방 기믹(dungeon-traps.js)과 파라오 고양이의 한낮의 해(monsters/sungimmick.js)가 같이 쓴다
import * as THREE from 'three';
import { toon, noSnow, addOutline, curveDrop, paint } from './materials.js';
import { mergeSkinned, surfaced, wear } from './surface.js';
import { groundMark, shape } from './monsters/groundmark.js';

const PI = Math.PI;
// 기둥(x, z, 반지름 r) 뒤로 a 쪽으로 len m 뻗은 그림자 안인지
export function inShade(p, x, z, r, a, len) {
  const dx = p.x - x, dz = p.z - z, f = dx * Math.sin(a) + dz * Math.cos(a), s = Math.abs(dx * Math.cos(a) - dz * Math.sin(a));
  return f > 0 && f < r + len + 0.2 && s < r + 0.3;
}
// 바닥의 또렷한 그림자 n 개: show([{ x, z, r, a }], len, 짙기, 내가 든 번호)
export function createShades(parent, n) {
  const [l, ix] = shape('lane'), mk = (color) => { const m = groundMark(l, ix, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.mesh.renderOrder = 3; parent.add(m.mesh); return m; };
  const list = Array.from({ length: n }, () => ({ rim: mk('#8fd0ff'), dark: mk('#25305e') }));
  for (const { dark } of list) dark.mesh.renderOrder = 4; // 테 위에 어두운 면
  return {
    show(spots, len, k = 1, mine = -1) {
      list.forEach(({ rim, dark }, i) => {
        const s = spots[i], on = !!s && k > 0.01;
        rim.mesh.visible = dark.mesh.visible = on;
        if (!on) return;
        const L = (s.r + len) * Math.min(1, k * 1.2);
        rim.place(s.x, s.z, s.a, s.r + 0.38, L + 0.18); rim.fit(0.075); rim.mesh.material.opacity = (i === mine ? 1 : 0.75) * k; rim.mesh.material.color.set(i === mine ? '#7be08a' : '#8fd0ff');
        dark.place(s.x, s.z, s.a, s.r + 0.2, L); dark.fit(0.09); dark.mesh.material.opacity = 0.85 * k;
      });
    },
    hide() { for (const { rim, dark } of list) rim.mesh.visible = dark.mesh.visible = false; },
    dispose() { for (const { rim, dark } of list) for (const m of [rim, dark]) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); } },
  };
}
// 번쩍: 바닥이 하얗게 빛났다 사라짐. start() 뒤 tick(dt, x, z, R)
export function createFlash(parent) {
  const [l, ix] = shape('disc'), m = groundMark(l, ix, new THREE.MeshBasicMaterial({ color: '#fffbe0', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  m.mesh.renderOrder = 2; // 그림자보다 아래: 번쩍일 때도 그림자 안은 어둡게 남아 안전한 곳이 보임
  parent.add(m.mesh);
  let t = 9;
  return {
    start() { t = 0; },
    tick(dt, x, z, R) {
      t += dt;
      m.mesh.visible = t < 0.7;
      if (!m.mesh.visible) return;
      m.place(x, z, 0, R); m.fit(0.12);
      m.mesh.material.opacity = 0.95 * (1 - t / 0.7) ** 1.5;
    },
    dispose() { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); },
  };
}
// 빛줄기 하나: 두 점을 잇는 반투명 원기둥 (y 는 땅에서 잰 높이)
export function createBeam(parent, color = '#ffe58a', r = 0.16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  m.visible = false; m.frustumCulled = false; m.renderOrder = 5;
  parent.add(m);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  return {
    show([x0, y0, z0], [x1, y1, z1], k = 1, w = 1) {
      m.visible = k > 0.01;
      if (!m.visible) return;
      a.set(x0, y0 - curveDrop(x0, z0), z0); b.set(x1, y1 - curveDrop(x1, z1), z1);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      d.copy(b).sub(a);
      m.scale.set(r * w, d.length(), r * w);
      m.quaternion.setFromUnitVectors(Y, d.normalize());
      m.material.opacity = 0.42 * k;
    },
    hide() { m.visible = false; },
    dispose() { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); },
  };
}

// 서 있는 둥근 거울 (높이 size m, 바닥이 y=0): 돌 받침 + 두 기둥 + 금테 거울. 거울면은 rot 쪽(+z)을 봄
const M = {};
export function propMirror(size) {
  M.stone ??= surfaced(noSnow(toon(0xffffff, { vertexColors: true }))); M.gold ??= noSnow(toon(0xe8b23c)); M.blue ??= noSnow(toon(0x3f7fb8));
  const face = noSnow(toon(0xa9c4d4, { emissive: 0xffe9a0, emissiveIntensity: 0 }));
  const group = new THREE.Group(), plate = new THREE.Group();
  const put = (g, m, to, line = 0.018) => { const o = new THREE.Mesh(g, m); if (line) addOutline(o, line / size); o.frustumCulled = false; to.add(o); return o; };
  put(mergeSkinned([[0.26, 0.32, 0.12, 0.06, 0xb08654], [0.2, 0.24, 0.08, 0.16, 0xdcb987]].map(([a, b, h, y, c]) => wear(paint(new THREE.CylinderGeometry(a, b, h, 24).translate(0, y, 0), c), 'stone'))), M.stone, group); // 두 단 돌 받침
  group.add(plate);
  put(new THREE.CylinderGeometry(0.045, 0.055, 0.1, 12).translate(0, 0.24, 0), M.gold, plate);
  put(new THREE.TorusGeometry(0.33, 0.045, 10, 40).translate(0, 0.62, 0), M.gold, plate);
  put(new THREE.CylinderGeometry(0.32, 0.32, 0.035, 36).rotateX(PI / 2).translate(0, 0.62, -0.012), M.blue, plate, 0);
  put(new THREE.CylinderGeometry(0.305, 0.305, 0.02, 36).rotateX(PI / 2).translate(0, 0.62, 0.014), face, plate, 0);
  put(new THREE.ConeGeometry(0.07, 0.11, 12).translate(0, 1.0, 0), M.gold, plate); // 꼭대기 장식
  const shine = put(new THREE.CapsuleGeometry(0.02, 0.17, 4, 8).rotateZ(-0.7).translate(-0.09, 0.7, 0.026), noSnow(toon(0xffffff)), plate, 0);
  put(new THREE.CapsuleGeometry(0.013, 0.07, 4, 8).rotateZ(-0.7).translate(0.0, 0.67, 0.026), shine.material, plate, 0);
  group.scale.setScalar(size);
  return {
    group,
    turn(a) { plate.rotation.y = a - group.rotation.y; }, // 거울면이 보는 쪽 (월드 각)
    glow(k) { face.emissiveIntensity = 0.9 * k; },
    dispose() { group.removeFromParent(); group.traverse((o) => o.geometry?.dispose()); face.dispose(); shine.material.dispose(); },
  };
}
