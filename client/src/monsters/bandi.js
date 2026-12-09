// 반딧불이: 깊은 숲 반딧불 숲속(Lv33~)에 사는 통통한 반딧불이. 늘 땅 위에 둥실 떠서 날갯짓하고, 꽁무니 등불이 은은히 빛난다
// 특기: 등불을 반짝반짝 켜며 빙그르르 · 공격: 뒤로 물러섰다가 찌릿! 하고 앞으로 들이받음 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js. 등불은 번쩍임(맞을 때 하얗게)에서 빼고 따로 밝기를 바꾼다
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, lerp } from './forestkit.js';

export const BANDI_MOTIONS = {
  walk: { label: '날기 (둥실)', loop: true },
  glow: { label: '반짝반짝 빙그르르', dur: 2.4 },
  attack: { label: '공격 (찌릿 들이받기)', dur: 1.4 },
};

const HOVER = 0.045; // 땅에서 떠 있는 높이
const TOP = HOVER + 0.06;

export function createBandi({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '반딧불이', motions: BANDI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const BLACK = mat('#2e2a33', 0.5);
  const RED = mat('#e0603e', 0.6);
  const BROWN = mat('#5a4636', 0.7);
  const WING = mat('#cfe3f2', 0.3);
  const LAMP = new THREE.MeshStandardMaterial({ color: '#e8ff7a', emissive: '#c8ff3a', emissiveIntensity: 0.6, roughness: 0.4 });
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 떠 있는 몸 (core 안의 fly): 머리(앞) · 빨간 앞가슴 · 꽁무니 쪽으로 처진 배 · 등불
  const fly = new THREE.Group();
  core.add(fly);
  const HEAD = { parent: fly, c: [0, 0.03, 0.022], r: [0.022, 0.02, 0.019] };
  add(sph(1, 20, 14).scale(...HEAD.r).translate(...HEAD.c), BLACK, fly, '머리');
  add(sph(1, 16, 12).scale(0.02, 0.012, 0.014).translate(0, 0.046, 0.012), RED, fly, '앞가슴');
  const abd = new THREE.Group();
  abd.position.set(0, 0.03, 0.002);
  abd.rotation.x = 0.35;
  fly.add(abd);
  add(sph(1, 18, 12).scale(0.02, 0.018, 0.026).translate(0, 0, -0.02), BROWN, abd, '배');
  for (const z of [-0.012, -0.024]) { // 배 마디 줄
    const ring = add(new THREE.TorusGeometry(0.0185, 0.0012, 6, 24), BLACK, abd, '마디');
    ring.position.z = z;
    ring.scale.set(1, 0.9, 1);
    ring.userData.noOutline = true;
  }
  const lamp = add(sph(1, 18, 12).scale(0.018, 0.016, 0.015).translate(0, 0, -0.044), LAMP, abd, '등불');
  lamp.userData.glow = true;
  // 날개 넷 (등 위에서 파닥)
  const wings = [-1, 1].flatMap((s) => [0, 1].map((k) => {
    const g = new THREE.Group();
    g.position.set(s * 0.008, 0.056, 0.006 - k * 0.012);
    fly.add(g);
    const w = add(sph(1, 12, 8).scale(0.022 - k * 0.004, 0.0018, 0.011), WING, g, '날개', 0.0012);
    w.position.set(s * (0.02 - k * 0.003), 0, -0.004);
    return { g, s, k };
  }));
  // 더듬이 둘
  for (const s of [-1, 1]) {
    const a = add(new THREE.CylinderGeometry(0.0011, 0.0011, 0.024, 5).translate(0, 0.012, 0), BLACK, fly, '더듬이', 0.0008);
    a.position.set(s * 0.008, 0.045, 0.034);
    a.rotation.set(0.7, 0, -s * 0.5);
  }
  // 다리 여섯 (짧게 대롱대롱)
  for (const s of [-1, 1]) for (const z of [0.022, 0.012, 0.002]) {
    const l = add(new THREE.CylinderGeometry(0.0013, 0.001, 0.016, 5).translate(0, -0.008, 0), BLACK, fly, '다리', 0.0008);
    l.position.set(s * 0.012, 0.022, z);
    l.rotation.z = s * 0.5;
  }
  C.makeFace(HEAD, { eye: 0.024, gap: 0.0095, y: 0.033, sclera: 0.85, mouthY: 0.02, mouthW: 0.009, blush: [0.015, 0.025, 0.008] });

  hooks.lie = 0.022;
  hooks.topY = TOP;
  hooks.sweatAt = [0.022, HOVER + 0.04, 0.02];
  const spark = new THREE.MeshStandardMaterial({ color: '#fff27a', emissive: '#ffe23a', emissiveIntensity: 1 });
  const sparkGeo = new THREE.OctahedronGeometry(0.0045);
  const glowGeo = new THREE.SphereGeometry(0.004, 6, 5);
  hooks.hitFx = () => C.chips(sparkGeo, [spark], fly, HOVER + 0.03, 4);
  hooks.dieFx = () => { for (let i = 0; i < 8; i++) C.drift(glowGeo, LAMP, C.at(abd, 0, 0, -0.044), { life: 1.6 + Math.random(), size: 1.2, v: new THREE.Vector3((Math.random() - 0.5) * 0.1, 0.06 + Math.random() * 0.05, (Math.random() - 0.5) * 0.1) }); };
  let flutter = 0;

  hooks.pose = (P, { state, u, t, dt, once }) => {
    P.hover = 1; P.lamp = 0.6 + 0.25 * Math.sin(t * 2.5); P.flap = 1; P.tail = 0;
    if (state === 'idle') {
      // 둥실둥실 떠서 꽁무니를 살랑, 등불이 숨 쉬듯 밝아졌다 어두워짐
      P.y = Math.sin(t * 2.2) * 0.006;
      P.tail = Math.sin(t * 1.6) * 0.15;
      P.rz = Math.sin(t * 1.3) * 0.06;
      return false;
    }
    if (state === 'walk') {
      // 앞으로 살짝 숙여 날아감
      P.y = Math.sin(u * 5) * 0.006;
      P.rx = 0.15;
      P.flap = 1.3;
      P.tail = Math.sin(u * 4) * 0.12;
      return true;
    }
    if (state === 'glow') {
      // 등불을 반짝반짝 세 번 켜며 빙그르르 한 바퀴 → 뿌듯
      P.ry = PI * 2 * smooth(seg(u, 0.2, 1.8));
      P.y = Math.sin(seg(u, 0.2, 1.8) * PI) * 0.02;
      for (const [a, b] of [[0.3, 0.7], [0.9, 1.3], [1.5, 1.9]]) if (u > a && u < b) P.lamp = 0.6 + 2.2 * Math.sin(seg(u, a, b) * PI);
      P.eyes = u > 0.3 && u < 2.0 ? 'happy' : 'open';
      P.mouth = 'cat';
      if (once('g1', 0.5) || once('g2', 1.1) || once('g3', 1.7)) C.drift(glowGeo, LAMP, C.at(abd, 0, 0, -0.044), { life: 1.8, size: 1.1 });
      return true;
    }
    if (state === 'attack') {
      // 뒤로 물러서며 등불을 모음 → 찌릿! 앞으로 들이받기(0.47초에 닿음) → 불꽃 튀고 제자리로
      const back = smooth(seg(u, 0, 0.3));
      const dash = seg(u, 0.3, 0.47);
      const ret = smooth(seg(u, 0.6, 1.1));
      P.z = lerp(-0.02 * back + 0.09 * dash * dash, 0, ret);
      P.rx = u < 0.47 ? -0.2 * back + 0.5 * dash : lerp(0.5, 0, smooth(seg(u, 0.47, 0.8)));
      P.lamp = 0.6 + 2.5 * back * (1 - ret);
      P.flap = 1.8;
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.red = 0;
      if (once('zap', 0.47)) C.chips(sparkGeo, [spark], fly, HOVER + 0.03, 8, 0.45);
      return true;
    }
    if (state === 'hit') P.lamp = 1.6 * Math.exp(-6 * u) + 0.3;
    if (state === 'die') { P.lamp = 0.6 * (1 - seg(u, 0.2, 1.0)); P.flap = 1 - seg(u, 0, 0.4); }
    return false;
  };

  hooks.apply = (P, { dt }) => {
    // 떠 있는 높이: 쓰러지면 땅으로 툭
    fly.position.y = HOVER * (1 - P.limp);
    abd.rotation.set(0.35 + 0.2 * P.limp, P.tail, 0);
    LAMP.emissiveIntensity = Math.max(0.05, P.lamp);
    flutter += dt * 38 * P.flap;
    for (const { g, s, k } of wings) {
      g.rotation.z = s * (0.25 + 0.5 * Math.sin(flutter + k * 0.8)) * Math.min(1, P.flap);
      g.rotation.y = s * 0.3;
    }
  };

  return C.api;
}
