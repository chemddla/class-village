// 버섯 지우개: 깊은 숲 어귀(Lv22~)에 사는 버섯 모양 지우개. 하얀 지우개 몸통에 파란 종이 띠, 머리에는 하얀 점박이 빨간 버섯 갓
// 걸을 때 통통 튄다. 특기: 갓을 흔들어 포자를 퐁퐁 · 공격: 폴짝 뛰어 갓으로 쿵! 박고 포자가 확 퍼짐 (0.47초에 닿음)
// 맞으면 지우개 가루가 날린다. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const BEOSEOT_MOTIONS = {
  walk: { label: '걷기 (통통)', loop: true },
  spore: { label: '포자 퐁퐁', dur: 2.4 },
  attack: { label: '공격 (갓 박치기)', dur: 1.4 },
};

const TOP = 0.1;
const STEM = [0.056, 0.058, 0.048]; // 지우개 몸통 너비·높이·두께
const CAP_Y = 0.056; // 갓 밑면 높이

export function createBeoseot({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '버섯 지우개', motions: BEOSEOT_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const ERASER = mat('#f6f1e6', 0.95);
  const SLEEVE = mat('#3d7bd9', 0.6);
  const STRIPE = mat('#ffffff', 0.6);
  const CAP = mat('#e5544b', 0.55);
  const SPOT = mat('#fff8ee', 0.8);
  const GILL = mat('#f1dcbc', 0.95);
  const SPORE = new THREE.MeshStandardMaterial({ color: '#e9f59a', roughness: 1, emissive: '#55601a' });

  // 지우개 몸통 (모서리가 둥근 네모) + 아래쪽에 두른 종이 띠
  add(new RoundedBoxGeometry(...STEM, 4, 0.013).translate(0, STEM[1] / 2, 0), ERASER, core, '몸');
  add(new RoundedBoxGeometry(STEM[0] + 0.004, 0.021, STEM[2] + 0.004, 2, 0.004).translate(0, 0.0125, 0), SLEEVE, core, '종이띠');
  add(new THREE.BoxGeometry(STEM[0] + 0.0045, 0.003, STEM[2] + 0.0045).translate(0, 0.0125, 0), STRIPE, core, '띠줄', 0.001);
  // 얼굴: 평평한 앞면 (아주 큰 타원으로 겉면을 흉내)
  const BIG = 5;
  const FACE = { parent: core, c: [0, 0.04, STEM[2] / 2 - BIG], r: [BIG, BIG, BIG] };
  C.makeFace(FACE, { eye: 0.018, gap: 0.0125, y: 0.042, mouthY: 0.031, mouthW: 0.011, blush: [0.019, 0.034, 0.011] });

  // 갓 (출렁·기울기): 빨간 반구 + 하얀 점박이 + 밑의 주름
  const cap = new THREE.Group();
  cap.position.y = CAP_Y;
  core.add(cap);
  const CAP_R = 0.05, CAP_H = 0.72;
  add(new THREE.SphereGeometry(CAP_R, 26, 12, 0, PI * 2, 0, PI / 2).scale(1, CAP_H, 1), CAP, cap, '갓');
  add(new THREE.CylinderGeometry(CAP_R * 0.98, 0.026, 0.009, 26).translate(0, -0.0035, 0), GILL, cap, '갓주름');
  const spotGeo = new THREE.SphereGeometry(1, 12, 8);
  const spots = [[0.25, 0.3, 0.012], [0.55, 1.3, 0.01], [0.6, 2.4, 0.011], [0.62, 3.6, 0.0095], [0.58, 4.8, 0.0105], [0.95, 0.75, 0.008], [1.0, 1.95, 0.0085], [1.02, 3.0, 0.008], [0.98, 4.2, 0.0085], [1.0, 5.5, 0.008]];
  for (const [th, ph, r] of spots) { // th: 꼭대기에서 내려온 각 · ph: 둘레 각
    const n = new THREE.Vector3(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
    const p = new THREE.Vector3(n.x * CAP_R, n.y * CAP_R * CAP_H, n.z * CAP_R);
    const nn = new THREE.Vector3(n.x / CAP_R, n.y / (CAP_R * CAP_H), n.z / CAP_R).normalize();
    const o = add(spotGeo, SPOT, cap, '점', 0.0012);
    o.position.copy(p).addScaledVector(nn, -0.001);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nn);
    o.scale.set(r, r * 0.3, r);
  }

  hooks.lie = 0.03;
  hooks.topY = TOP;
  hooks.sweatAt = [0.032, 0.05, 0.02];
  hooks.bangX = 0.05;
  hooks.angerX = -0.05;
  const crumbGeo = new THREE.BoxGeometry(0.006, 0.004, 0.005);
  const sporeGeo = new THREE.SphereGeometry(0.0032, 6, 5);
  hooks.hitFx = () => C.chips(crumbGeo, [ERASER, ERASER, SLEEVE], core, 0.03, 5);
  hooks.dieFx = () => { C.chips(crumbGeo, [ERASER, CAP, SPOT], core, 0.05, 7); sporeBurst(10); };

  // 포자: 갓 가장자리 둘레에서 천천히 떠오름
  const sporeAt = (spread = 1) => {
    const a = Math.random() * PI * 2;
    return C.at(cap, Math.cos(a) * CAP_R * 0.9 * spread, 0.004 + Math.random() * 0.02, Math.sin(a) * CAP_R * 0.9 * spread);
  };
  const sporeOne = (v) => C.drift(sporeGeo, SPORE, sporeAt(), { life: 1.6 + Math.random() * 0.6, size: 0.8 + Math.random() * 0.6, v });
  function sporeBurst(n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2;
      sporeOne(new THREE.Vector3(Math.cos(a) * 0.12, 0.04 + Math.random() * 0.06, Math.sin(a) * 0.12));
    }
  }
  let sporeClock = 0;

  hooks.pose = (P, { state, u, t, dt, once }) => {
    P.cx = 0; P.cz = 0; P.cy = 0; P.cs = 1; // 갓 기울기·들썩·크기
    if (state === 'idle') {
      // 갓이 살랑살랑, 가끔 몸을 좌우로 갸웃
      P.cz = Math.sin(t * 1.6) * 0.05;
      P.cx = Math.sin(t * 1.1) * 0.03;
      const c = t % 7;
      if (c > 4 && c < 5.2) P.rz = Math.sin(seg(c, 4, 5.2) * PI * 2) * 0.08;
      return false;
    }
    if (state === 'walk') {
      // 통! 통! 크게 찌부러졌다 늘어나며 튀어 다님 (갓은 한 박자 늦게 출렁)
      const ph = u * 2.2;
      const f = ph % 1;
      const air = Math.sin(f * PI);
      P.y = air * 0.03;
      const land = f < 0.16 ? 1 - f / 0.16 : 0;
      P.sy *= 1 - 0.22 * land + 0.1 * air;
      P.sxz *= 1 + 0.12 * land - 0.03 * air;
      P.rx = 0.08 * air;
      P.cx = -0.15 * Math.sin((f - 0.15) * PI * 2);
      P.cy = -0.006 * land;
      return true;
    }
    if (state === 'spore') {
      // 웅크림 → 갓을 부르르 흔들어 포자를 퐁퐁 (눈 질끈) → 에취! 하고 통 튀어 마무리
      const crouch = smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, 1.6, 1.8)));
      P.sy *= 1 - 0.1 * crouch;
      P.sxz *= 1 + 0.05 * crouch;
      if (u > 0.3 && u < 1.6) {
        P.cz = Math.sin(u * 32) * 0.16;
        P.cx = Math.sin(u * 23) * 0.08;
        P.eyes = 'closed';
        P.mouth = 'cat';
        sporeClock += dt;
        if (sporeClock > 0.07) { sporeClock = 0; sporeOne(); }
      }
      if (u >= 1.8) {
        const w = wobble(u - 1.8, 6, 22);
        P.sy = 1 + 0.15 * w;
        P.sxz = 1 - 0.07 * w;
        P.y = Math.max(0, Math.sin(seg(u, 1.8, 2.1) * PI)) * 0.02;
        P.cy = 0.008 * Math.max(0, w);
        P.eyes = 'happy';
        P.mouth = 'o';
        if (once('achoo', 1.8)) sporeBurst(6);
      }
      return true;
    }
    if (state === 'attack') {
      // 웅크림 → 폴짝 앞으로 → 갓으로 쿵!(0.47초에 닿음) 포자가 확 → 다시 똑바로
      const crouch = smooth(seg(u, 0, 0.28));
      const jump = seg(u, 0.28, 0.47);
      const back = smooth(seg(u, 0.6, 1.0));
      P.sy *= 1 - 0.2 * crouch * (1 - jump);
      P.sxz *= 1 + 0.1 * crouch * (1 - jump);
      P.eyes = 'squint';
      P.mouth = 'grit';
      if (u >= 0.28) {
        P.y = Math.sin(jump * PI) * 0.035 * (1 - back);
        P.z = lerp(0.04 * jump, 0, back);
        P.rx = lerp(0.75 * jump * jump, 0, back);
        P.cx = lerp(0.25 * jump, 0, back);
      }
      if (u >= 0.47 && u < 0.6) { const w = wobble(u - 0.47, 8, 30); P.cs = 1 + 0.12 * w; P.cy = -0.006 * w; }
      if (once('slam', 0.47)) { sporeBurst(9); C.puffs(cap, 0.01, 4, { size: 0.9, spread: 0.03, rise: 0.02 }); }
      if (u > 0.6) { P.eyes = 'angry'; P.mouth = 'frown'; }
      return true;
    }
    if (state === 'hit') { P.cx = -0.3 * wobble(u, 5, 20); P.cy = 0.01 * Math.exp(-6 * u); }
    if (state === 'die') P.cx = -0.4 * smooth(seg(u, 0.15, 0.55));
    return false;
  };

  hooks.apply = (P) => {
    cap.rotation.set(P.cx, 0, P.cz);
    cap.position.y = CAP_Y + P.cy;
    cap.scale.set(P.cs, 1 / P.cs, P.cs);
  };

  return C.api;
}
