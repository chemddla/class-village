// 개굴이: 깊은 숲 이끼 골짜기(Lv27~)에 사는 통통한 개구리. 머리 위로 툭 튀어나온 눈알 둘, 넓적한 입, 하얀 배
// 걸을 때 폴짝폴짝. 특기: 목주머니를 볼록볼록 개굴개굴 · 공격: 웅크렸다가 폴짝 뛰어 덮침 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const GAEGURI_MOTIONS = {
  walk: { label: '걷기 (폴짝)', loop: true },
  croak: { label: '개굴개굴', dur: 2.4 },
  attack: { label: '공격 (폴짝 덮치기)', dur: 1.4 },
};

const TOP = 0.08;
const BODY = { c: [0, 0.03, 0], r: [0.046, 0.031, 0.042] };

export function createGaeguri({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '개굴이', motions: GAEGURI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const GREEN = mat('#6fbf4a', 0.55);
  const DARK = mat('#4f9a35', 0.6);
  const BELLY = mat('#f3efc8', 0.8);
  const SAC = mat('#f6e7a0', 0.5);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  const BODY_SHAPE = { parent: core, ...BODY };
  add(sph(1, 24, 16).scale(...BODY.r).translate(...BODY.c), GREEN, core, '몸');
  add(sph(1, 16, 12).scale(0.032, 0.02, 0.02).translate(0, 0.02, 0.026), BELLY, core, '배');
  for (const [x, z, r] of [[-0.02, -0.02, 0.006], [0.024, -0.012, 0.005], [-0.006, -0.03, 0.0045], [0.012, -0.03, 0.004]]) { // 등 무늬
    const o = add(sph(r, 10, 8).scale(1, 0.4, 1), DARK, core, '무늬');
    o.position.set(x, BODY.c[1] + BODY.r[1] * Math.sqrt(Math.max(0, 1 - (x / BODY.r[0]) ** 2 - (z / BODY.r[2]) ** 2)) - 0.001, z);
  }
  // 눈알 둘: 머리 위로 툭 (눈 그림은 눈알 앞에)
  const bumps = [-1, 1].map((s) => {
    const o = add(sph(0.0145, 16, 12), GREEN, core, '눈알');
    o.position.set(s * 0.021, 0.054, 0.017);
    return o;
  });
  const eyeShapes = [-1, 1].map((s) => ({ parent: core, c: [s * 0.021, 0.054, 0.017], r: [0.0145, 0.0145, 0.0145] }));
  // 목주머니 (개굴개굴 할 때 볼록)
  const sac = add(sph(0.016, 16, 12).scale(1, 0.8, 0.8), SAC, core, '목주머니');
  sac.position.set(0, 0.017, 0.033);
  C.makeFace(BODY_SHAPE, { eye: 0.025, gap: 0.021, y: 0.057, eyeShapes, mouth: 'wide', mouthY: 0.033, mouthW: 0.05, mouthH: 0.05, blush: [0.03, 0.036, 0.013] });
  // 다리: 큼직한 뒷다리 (접혀 있다가 뛸 때 쭉) · 앞다리
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.034, 0.014, -0.014);
    core.add(g);
    add(sph(1, 14, 10).scale(0.016, 0.011, 0.022), GREEN, g, '넓적다리');
    const foot = add(sph(1, 12, 8).scale(0.012, 0.004, 0.017), DARK, g, '뒷발');
    foot.position.set(s * 0.006, -0.011, 0.012);
    return g;
  });
  for (const s of [-1, 1]) {
    const f = add(sph(1, 10, 8).scale(0.008, 0.006, 0.011), DARK, core, '앞발');
    f.position.set(s * 0.02, 0.004, 0.032);
  }

  hooks.lie = 0.035;
  hooks.topY = TOP;
  hooks.sweatAt = [0.04, 0.05, 0.02];
  hooks.breath = 3.2;
  const drop = mat('#bfe8ff', 0.2);
  const dropGeo = sph(0.004, 8, 6);
  hooks.hitFx = () => C.chips(dropGeo, [drop], core, 0.04, 5); // 물방울
  hooks.dieFx = () => C.chips(dropGeo, [drop, GREEN], core, 0.04, 7);

  hooks.pose = (P, { state, u, t, once }) => {
    P.sac = 1; P.leg = 0; // 뒷다리 쭉 편 정도
    if (state === 'idle') {
      // 목이 할딱할딱, 가끔 눈을 끔뻑
      P.sac = 1 + 0.12 * Math.max(0, Math.sin(t * 6));
      const c = t % 5;
      if (c > 3.2 && c < 3.5) P.eyes = 'closed';
      return false;
    }
    if (state === 'walk') {
      // 폴짝폴짝: 뛰면 뒷다리가 쭉, 앞으로 숙였다 착지하며 찌부
      const ph = u * 1.9;
      const f = ph % 1;
      const air = f < 0.6 ? Math.sin((f / 0.6) * PI) : 0;
      P.y = air * 0.03;
      P.rx = -0.15 * air + (f > 0.6 ? 0.05 : 0);
      P.leg = air;
      const land = f >= 0.6 && f < 0.75 ? 1 - (f - 0.6) / 0.15 : 0;
      P.sy *= 1 - 0.15 * land + 0.08 * air;
      P.sxz *= 1 + 0.1 * land;
      return true;
    }
    if (state === 'croak') {
      // 목주머니를 볼록볼록 세 번 개굴! → 뿌듯
      for (const [a, b] of [[0.2, 0.7], [0.85, 1.35], [1.5, 2.0]]) {
        if (u > a && u < b) { const k = Math.sin(seg(u, a, b) * PI); P.sac = 1 + 1.1 * k; P.sy *= 1 + 0.04 * k; P.eyes = 'happy'; P.mouth = 'cat'; }
      }
      P.rx = -0.08;
      return true;
    }
    if (state === 'attack') {
      // 웅크림 → 폴짝 앞으로 덮침(0.47초에 닿음) → 철퍼덕 → 제자리로 깡총
      const crouch = smooth(seg(u, 0, 0.27));
      const jump = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.15));
      P.sy *= 1 - 0.2 * crouch * (1 - jump);
      P.sxz *= 1 + 0.1 * crouch * (1 - jump);
      P.eyes = 'angry';
      P.mouth = 'o';
      if (u >= 0.27) {
        P.z = lerp(0.075 * smooth(jump), 0, back);
        P.y = Math.sin(jump * PI) * 0.045 + Math.sin(back * PI) * 0.02;
        P.leg = u < 0.47 ? 1 : 1 - seg(u, 0.47, 0.6);
        P.rx = u < 0.47 ? -0.2 * jump : 0;
      }
      if (u >= 0.47 && u < 0.75) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.22 * w; P.sxz = 1 + 0.14 * w; P.mouth = 'grit'; }
      if (once('splat', 0.47)) C.chips(dropGeo, [drop], core, 0.01, 6, 0.4);
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    sac.scale.set(P.sac, P.sac * 0.8, P.sac * 0.8);
    legs.forEach((g, i) => {
      g.rotation.x = -0.9 * P.leg;
      g.position.z = -0.014 - 0.012 * P.leg;
      g.rotation.z = (i ? -1 : 1) * 0.3 * P.limp;
    });
    for (const b of bumps) b.scale.setScalar(1 + 0.15 * P.perk);
  };

  return C.api;
}
