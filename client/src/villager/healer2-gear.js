// 힐러 2차 무기 모형: 사제 고리 십자 지팡이 · 음유시인 세모 하프 · 퇴마사 네 날개 메이스와 방패 (고르고 남은 시안은 client/src/healer2-samples.js)
// 1차 나무 십자가(woodcross.js)와 한집안: 통나무 몸 + 은은한 초록 구슬 (메이스·방패는 구슬 없이 나무만). 나무색은 제작 재료 나무
// 도구 공간: 쥐는 곳이 원점, 손잡이→머리가 +Y, 앞뒤 면이 ±Z (equipment.js 와 같음)
import * as THREE from 'three';
import { glowMap } from './woodcross.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const wood = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
export const WILLOW = '#d3b27c', FIR = '#d79a55', OAK = '#8a5a36', PALE = '#f3e2bb'; // 버드나무 · 전나무 · 숲 참나무 · 속살(밝은 나무)
export const greenMat = () => new THREE.MeshStandardMaterial({ color: '#9be88f', roughness: 0.3, emissive: '#2f9a3c', emissiveIntensity: 0.5 });

export function part(geo, material, parent, name, [x, y, z] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  m.castShadow = true;
  m.position.set(x, y, z);
  m.userData.outlineWidth = 0.003;
  parent.add(m);
  return m;
}
// 모서리를 둥글린 다각형
export function roundPoly(pts, r) {
  const s = new THREE.Shape(), n = pts.length;
  pts.forEach((p, i) => {
    const cut = (q) => {
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), k = Math.min(r, L / 2) / L;
      return [p[0] + dx * k, p[1] + dy * k];
    };
    const a = cut(pts[(i + n - 1) % n]), b = cut(pts[(i + 1) % n]);
    if (i) s.lineTo(...a); else s.moveTo(...a);
    s.quadraticCurveTo(...p, ...b);
  });
  s.closePath();
  return s;
}
// 가운데가 원점인 십자 윤곽: w 가운데 반폭 → e 끝 반폭, up·arm·down 팔 길이
export const crossShape = ({ w, e = w, up, arm = up, down = up, r = 0.004 }) => roundPoly([
  [w, w], [e, up], [-e, up], [-w, w], [-arm, e], [-arm, -e], [-w, -w], [-e, -down], [e, -down], [w, -w], [arm, -e], [arm, e]], r);
// 윤곽을 두께 depth 로 뽑고 앞뒤 모서리를 둥글린다 (가운데가 z = 0)
export function slab(shape, depth, bevel = 0.0035) {
  return new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 16 }).translate(0, 0, -depth / 2 + bevel);
}
// 점들을 잇는 굽은 나무 (rad(0~1): 자리마다 굵기, 두 끝은 둥글게)
export function limb(g, M, pts, rad, name) {
  const curve = new THREE.CatmullRomCurve3(pts), N = 48, S = 12;
  const geo = new THREE.TubeGeometry(curve, N, 1, S), p = geo.attributes.position, c = V();
  for (let i = 0; i <= N; i++) {
    const r = rad(i / N);
    curve.getPointAt(i / N, c);
    for (let j = 0; j <= S; j++) { const k = i * (S + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
  }
  geo.computeVertexNormals();
  part(geo, M, g, name);
  part(new THREE.SphereGeometry(rad(0), 14, 10), M, g, `${name}끝`, pts[0].toArray());
  part(new THREE.SphereGeometry(rad(1), 14, 10), M, g, `${name}끝`, pts.at(-1).toArray());
  return curve;
}

// 앞뒤로 은은한 초록 빛무리 (숨 쉬듯). 빛(PointLight)은 달지 않는다: woodcross.js 와 같은 까닭
export function halo(g, [x, y], r, z) {
  const M = new THREE.MeshBasicMaterial({ color: '#62dc5a', map: glowMap(), transparent: true, depthWrite: false });
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), M);
    m.name = '빛무리';
    m.position.set(x, y, z * s);
    if (s < 0) m.rotation.y = PI;
    m.onBeforeRender = () => { M.opacity = 0.6 + Math.sin(performance.now() * 0.0018) * 0.2; };
    g.add(m);
  }
}
// 앞뒤로 살짝 튀어나온 초록 구슬 + 빛무리
export function bead(g, [x, y], r, z, glow = r * 2.9) {
  const M = greenMat();
  for (const s of [1, -1]) part(new THREE.SphereGeometry(r, 18, 12), M, g, '초록구슬', [x, y, z * s]);
  halo(g, [x, y], glow, z + r * 0.75);
}
// 손에 쥐는 틀: 도구 +Y 를 손의 +Z 로 (equipment.js grip 과 같음)
export function hold(g, size = 1) {
  g.scale.setScalar(size);
  const h = new THREE.Group();
  h.rotation.x = PI / 2;
  h.add(g);
  return h;
}

// ── 사제: 고리 십자 지팡이 (키만 한 곧은 지팡이, 화염술사의 비틀린 숯 가지와 멀리서도 구별되게) ──
export const FOOT = -0.24;
export const shaft = (g, M, top) => {
  part(new THREE.CylinderGeometry(0.0092, 0.0115, top - FOOT, 14), M, g, '지팡이대', [0, (top + FOOT) / 2, 0]);
  part(new THREE.SphereGeometry(0.0145, 16, 12).scale(1, 0.8, 1), M, g, '지팡이발', [0, FOOT, 0]);
};
// 둥근 고리 십자. 고리가 십자를 감싼다
export function ringStaff() {
  const g = new THREE.Group(), M = wood(WILLOW), CY = 0.375;
  shaft(g, M, CY - 0.05);
  const c = new THREE.Group();
  c.position.y = CY + 0.012;
  c.scale.setScalar(1.12);
  g.add(c);
  part(new THREE.TorusGeometry(0.057, 0.0088, 12, 48), wood(PALE), c, '고리');
  part(slab(crossShape({ w: 0.0095, e: 0.0165, up: 0.088, arm: 0.084, down: 0.075 }), 0.023), M, c, '십자');
  bead(c, [0, 0], 0.0145, 0.006);
  return hold(g);
}
// 게임에서 드는 것: 긴 지팡이 머리가 볼에 닿지 않게 바깥으로 기울여 든다
export function crossStaff() {
  const h = ringStaff();
  h.children[0].rotation.z = 0.17;
  return h;
}

// ── 음유시인: 세모 하프. 원점 = 밑동, 줄 면이 앞(+Z) ──
export function strings(g, list) {
  const M = new THREE.MeshBasicMaterial({ color: '#6fbf5c', transparent: true, opacity: 0.95 }); // 투명이라 외곽선이 안 붙는다 (가는 줄은 외곽선에 묻혀 까매진다)
  for (const [a, b] of list) {
    const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(0.0019, 0.0019, d.length(), 6), M);
    m.name = '줄';
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    g.add(m);
  }
}
// 세모 하프. 우리가 아는 하프 모양을 작게
export function triHarp() {
  const g = new THREE.Group(), M = wood(FIR), P = wood(PALE);
  limb(g, M, [V(-0.045, 0.006, 0), V(-0.062, 0.09, 0), V(-0.078, 0.19, 0)], (t) => 0.0185 - 0.006 * t, '울림통');
  limb(g, M, [V(-0.045, 0.006, 0), V(0.02, 0.012, 0), V(0.062, 0.055, 0), V(0.078, 0.13, 0), V(0.072, 0.215, 0)], (t) => 0.0125 - 0.003 * t, '기둥');
  limb(g, P, [V(-0.078, 0.19, 0), V(-0.045, 0.176, 0), V(0, 0.186, 0), V(0.04, 0.222, 0), V(0.072, 0.226, 0), V(0.086, 0.205, 0)], (t) => 0.0115 - 0.0025 * Math.abs(t - 0.4), '목');
  const top = [[-0.05, 0.178], [-0.03, 0.178], [-0.01, 0.183], [0.01, 0.194], [0.03, 0.212], [0.05, 0.224]];
  strings(g, top.map(([x, y], i) => [V(x, [0.03, 0.02, 0.018, 0.02, 0.03, 0.055][i], 0), V(x, y, 0)]));
  bead(g, [0.0755, 0.219], 0.0125, 0.007);
  return g;
}
// 게임에서 드는 것: 손이 아니라 몸통에 붙여 왼쪽 가슴에 기댄다 (몸통이 움직여도 하프와 두 손이 함께 간다. 두 팔 자세는 harp-actions.js)
export function woodHarp() {
  const h = new THREE.Group(), g = triHarp();
  h.name = '하프';
  g.position.set(0.05, -0.004, 0.108);
  g.rotation.set(0, -0.56, 0.06);
  g.scale.setScalar(0.98);
  h.add(g);
  return h;
}

// ── 퇴마사: 네 날개 메이스와 방패 (한 벌) ──
export const haft = (g, M, top) => {
  part(new THREE.CylinderGeometry(0.0135, 0.0115, top + 0.05, 14), M, g, '자루', [0, (top - 0.05) / 2, 0]);
  part(new THREE.SphereGeometry(0.0185, 18, 12).scale(1, 0.85, 1), M, g, '자루끝', [0, -0.056, 0]);
};
// 네 날개 메이스. 얇은 날개 넷만 두른 수수한 모양 (초록 구슬 없음)
export function flangeMace() {
  const g = new THREE.Group(), M = wood(OAK), P = wood('#e0b878'), CY = 0.165;
  haft(g, M, 0.12);
  part(new THREE.CylinderGeometry(0.0205, 0.0205, 0.125, 16), M, g, '속대', [0, CY - 0.005, 0]);
  part(new THREE.CylinderGeometry(0.0255, 0.0225, 0.014, 18), P, g, '받침', [0, CY - 0.071, 0]);
  const fin = slab(roundPoly([[0.01, -0.046], [0.027, -0.038], [0.052, -0.015], [0.052, 0.015], [0.027, 0.038], [0.01, 0.046]], 0.005), 0.0125, 0.003);
  for (let i = 0; i < 4; i++) part(fin, P, g, '날개', [0, CY, 0]).rotation.y = (i * PI) / 2;
  part(new THREE.SphereGeometry(0.0205, 20, 10, 0, PI * 2, 0, PI / 2).scale(1, 0.4, 1), M, g, '속대끝', [0, CY + 0.0575, 0]); // 꼭대기는 구슬 없이 둥글게만
  return hold(g, 1.12);
}
// 앞면(XY)으로 만든 g 를 방패 자리에 돌려 붙인다
export function onArm(g) {
  g.rotation.y = PI / 2;
  const h = new THREE.Group();
  h.name = '나무방패'; // equipment.js 가 이 이름으로 방패를 올리고 내린다
  h.position.set(0.072, 0.03, 0);
  h.add(g);
  return h;
}
// 네 날개: 메이스 머리와 같은 날개 넷이 십자로 벌어진 모양
export function flangeShield() {
  const g = new THREE.Group(), M = wood(OAK), P = wood('#e0b878');
  part(new THREE.CylinderGeometry(0.1, 0.1, 0.018, 40).rotateX(PI / 2), M, g, '방패판');
  part(new THREE.TorusGeometry(0.1, 0.009, 10, 48), P, g, '방패테');
  part(slab(crossShape({ w: 0.0125, e: 0.0225, up: 0.112, r: 0.006 }), 0.03, 0.005), P, g, '날개');
  return g;
}
export const maceShield = () => onArm(flangeShield());
