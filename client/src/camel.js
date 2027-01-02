// 사막 낙타 (docs/사막_사냥터_설계.md 3장): 이정표 옆에 서 있는 낙타(oasis.js)와 학생이 타는 낙타(character.js)가 같은 몸을 쓴다
// 앞이 +z. 몸·머리·다리·꼬리 네 가지 모양을 한 번만 만들어 돌려쓴다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, vertexColorToon, addOutline, blobGeometry, basic, footShadow, footMask } from './materials.js';
import { addOutline as bodyOutline } from './villager/toon.js';

const FUR = 0xd9a766, DARK = 0xb57f45, LIGHT = 0xf3dcae, CLOTH = 0xc8433a, TRIM = 0xf6c94c, TEAL = 0x2f8f8a, INK = 0x3a2a20;
const ball = (r, sx, sy, sz, x, y, z, w = 18) => new THREE.SphereGeometry(r, w, Math.round(w * 0.7)).scale(sx, sy, sz).translate(x, y, z);
const merge = (parts) => mergeGeometries(parts.map(([g, c]) => paint(g.index ? g.toNonIndexed() : g, c)));
const HIP = 0.78, NECK = [0, 1.02, 0.56]; // 다리 축 높이 · 목이 몸에서 나오는 자리
export const LEGS = [[-0.21, 0.42, 0], [0.21, 0.42, Math.PI], [-0.21, -0.44, Math.PI], [0.21, -0.44, 0]]; // x, z, 걸음 엇갈림

function bodyParts() {
  const out = [
    [ball(0.5, 0.72, 0.72, 1.32, 0, 1.0, 0, 24), FUR],
    [ball(0.36, 0.72, 0.5, 1.2, 0, 0.8, 0.02, 18), LIGHT], // 배
    [ball(0.3, 0.85, 0.95, 1, 0, 1.36, -0.3, 18), FUR], // 혹
    [ball(0.14, 1, 0.75, 1, 0, 1.6, -0.3, 12), DARK], // 혹 위 털
    // 안장: 붉은 담요 · 노란 테 · 방석
    [ball(0.5, 0.76, 0.76, 0.56, 0, 1.01, 0.12, 22), CLOTH],
    [new THREE.TorusGeometry(0.375, 0.026, 6, 28).scale(0.99, 0.99, 1).translate(0, 1.01, 0.32), TRIM],
    [new THREE.TorusGeometry(0.385, 0.026, 6, 28).scale(0.98, 0.98, 1).translate(0, 1.01, -0.08), TRIM],
    [ball(0.2, 1.05, 0.42, 1.05, 0, 1.4, 0.13, 16), TEAL],
  ];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) out.push([ball(0.045, 0.8, 1.35, 0.8, s * 0.37, 0.84, 0.0 + k * 0.12, 8), k % 2 ? TEAL : TRIM]); // 담요 술
  return out;
}
// 목과 머리: 원점은 목이 나오는 자리 (걸을 때 여기를 축으로 끄덕인다)
function headParts() {
  const at = (x, y, z) => new THREE.Vector3(x, y, z);
  const neck = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0, -0.12, -0.12), at(0, -0.06, 0.2), at(0, 0.2, 0.37), at(0, 0.58, 0.36)]), 16, 0.135, 12);
  const out = [
    [neck, FUR],
    [ball(0.2, 0.95, 0.95, 1.05, 0, 0.68, 0.42, 20), FUR],
    [ball(0.14, 1, 0.8, 1.15, 0, 0.61, 0.62, 16), LIGHT], // 주둥이
    [ball(0.09, 1.1, 0.7, 0.9, 0, 0.87, 0.36, 10), DARK], // 앞머리
    [new THREE.TorusGeometry(0.145, 0.018, 6, 20).rotateX(0.12).translate(0, 0.62, 0.55), CLOTH], // 굴레
    [new THREE.TorusGeometry(0.15, 0.03, 6, 20).rotateX(Math.PI / 2 - 0.2).translate(0, 0.3, 0.38), CLOTH], // 목걸이와 방울
    [ball(0.055, 1, 1, 1, 0, 0.24, 0.55, 10), TRIM],
  ];
  for (const s of [-1, 1]) {
    out.push([ball(0.036, 0.6, 1.1, 0.9, s * 0.168, 0.73, 0.52, 10), INK]); // 눈
    out.push([ball(0.012, 1, 1, 1, s * 0.187, 0.75, 0.535, 6), 0xffffff]);
    out.push([ball(0.05, 0.55, 0.5, 1, s * 0.168, 0.782, 0.51, 10), DARK]); // 졸린 눈꺼풀
    out.push([ball(0.016, 1, 0.7, 1, s * 0.05, 0.65, 0.77, 6), DARK]); // 콧구멍
    out.push([ball(0.07, 0.5, 1, 0.75, s * 0.2, 0.83, 0.34, 10).rotateZ(-s * 0.12), DARK]); // 귀
    out.push([ball(0.04, 0.3, 0.5, 0.9, s * 0.178, 0.63, 0.53, 8), 0xf0a48a]); // 볼
  }
  out.push([new THREE.TorusGeometry(0.05, 0.009, 5, 12, Math.PI).rotateZ(Math.PI).rotateX(-0.2).translate(0, 0.575, 0.772), INK]); // 웃는 입
  return out;
}
const legParts = () => [
  [new THREE.CylinderGeometry(0.115, 0.075, 0.44, 10).translate(0, -0.14, 0), FUR],
  [ball(0.085, 1, 1, 1, 0, -0.38, 0.01, 10), DARK],
  [new THREE.CylinderGeometry(0.066, 0.062, 0.34, 10).translate(0, -0.54, 0), FUR],
  [ball(0.105, 1, 0.62, 1.2, 0, -0.71, 0.02, 12), LIGHT],
];
const tailParts = () => [
  [new THREE.CylinderGeometry(0.028, 0.02, 0.4, 8).translate(0, -0.2, 0), FUR],
  [ball(0.055, 1, 1.5, 1, 0, -0.42, 0, 8), DARK],
];
let GEO = null;
const SHADE = { transparent: true, opacity: 0.2, depthWrite: false };
const shadowMat = (ridden) => (ridden ? GEO.shade ??= footShadow(new THREE.MeshBasicMaterial({ color: 0x000000, ...SHADE })) : GEO.shadow ??= basic(0x000000, SHADE));

// 돌려주는 것: { group, step(빠르기, dt) 걸음을 옮긴다 · k 0~1 · ph 걸음 }
// ridden: 학생이 타는 낙타. 캐릭터 몸에 붙어 땅 높이만큼 통째로 올라가므로, 땅을 따라 스스로 휘는 재질(materials.js)을 쓰면 언덕에서 두 배로 떠오른다
export function makeCamel(ridden = false) {
  GEO ??= { body: merge(bodyParts()), head: merge(headParts()), leg: merge(legParts()), tail: merge(tailParts()) };
  const group = new THREE.Group(), core = new THREE.Group();
  if (ridden) GEO.fur ??= new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: vertexColorToon.gradientMap });
  const part = (geo, x, y, z) => { const m = new THREE.Mesh(geo, ridden ? GEO.fur : vertexColorToon); if (ridden) bodyOutline(m, 0.0075); else addOutline(m, 0.018); m.position.set(x, y, z); return m; };
  const body = part(GEO.body, 0, 0, 0), head = part(GEO.head, ...NECK), tail = part(GEO.tail, 0, 1.12, -0.62);
  const legs = LEGS.map(([x, z]) => part(GEO.leg, x, HIP, z));
  core.add(body, head, tail);
  const shadow = new THREE.Mesh(blobGeometry, shadowMat(ridden));
  if (ridden) footMask(shadow);
  shadow.scale.set(1.25, 1, 1.9);
  shadow.position.y = 0.025;
  group.add(core, ...legs, shadow);
  const it = {
    group, shadow, k: 0, ph: Math.random() * 6, t: Math.random() * 9,
    step(speed, dt) {
      it.t += dt;
      it.k += (Math.min(1, speed / 4) - it.k) * Math.min(1, dt * 8);
      it.ph = (it.ph + dt * (2.5 + speed * 1.25) * Math.min(1, it.k * 3)) % (Math.PI * 2);
      const { k, ph, t } = it;
      legs.forEach((l, i) => { const a = ph + LEGS[i][2]; l.rotation.x = Math.sin(a) * 0.62 * k; l.position.y = HIP + Math.max(0, Math.cos(a)) * 0.09 * k; });
      core.position.y = Math.sin(ph * 2) * 0.024 * k;
      core.rotation.z = Math.sin(ph) * 0.03 * k;
      head.rotation.x = Math.sin(ph * 2 + 0.8) * 0.09 * k + Math.sin(t * 0.9) * 0.03 * (1 - k);
      head.rotation.y = Math.sin(t * 0.37) * 0.22 * (1 - k); // 서 있을 때는 두리번
      tail.rotation.x = 0.25 + 0.5 * k;
      tail.rotation.z = Math.sin(t * 2.1) * 0.3;
    },
  };
  it.step(0, 0);
  return it;
}
