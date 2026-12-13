// 사냥개 (사냥꾼 2차 전직 특성): 진돗개. 쫑긋 선 세모 귀 · 여우처럼 갸름한 주둥이 · 등 위로 말린 굵은 꼬리 · 빨간 목걸이 (뼈대는 숲 늑대 monsters/neukdae.js 처럼 forestkit)
// 털색 셋(COATS) 중 하나. 동작: 대기(꼬리 살랑) · 걷기 · 뛰기 · 앉기 · 물기 · 맞음 · 쓰러짐(누워 💤) · 일어나기
// 몸 묶음·얼굴·공통 동작은 forestkit.js. 움직임(어디로 갈지)은 hunt-dog.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './monsters/forestkit.js';

export const DOG_MOTIONS = {
  walk: { label: '걷기', loop: true },
  run: { label: '뛰기', loop: true },
  sit: { label: '앉기 (꼬리 살랑)', loop: true },
  bite: { label: '물기', dur: 0.6 },
  down: { label: '쓰러짐 (💤)', loop: true },
  up: { label: '일어나기', dur: 0.8 },
};
export const DOG_BITE_AT = 0.22; // 물기 동작에서 이빨이 닿는 때 (초)

// 털색: 몸 · 짙은 곳(귀·등 얼룩) · 밝은 곳(주둥이·가슴·발)
export const COATS = [
  { name: '백구', body: '#f3eee3', dark: '#e3d7c1', light: '#ffffff' },
  { name: '황구', body: '#d49a56', dark: '#b9783a', light: '#f7e9cf' },
  { name: '흑구', body: '#36302e', dark: '#221d1c', light: '#d9a46a' },
];

const TOP = 0.13;

export function createDog({ coat = 0, fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '사냥개', motions: DOG_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const K = COATS[coat % COATS.length];
  const BODY = mat(K.body, 0.9);
  const DARK = mat(K.dark, 0.9);
  const LIGHT = mat(K.light, 0.95);
  const NOSE = mat('#2a2a30', 0.4);
  const INNER = mat('#e9b7a6', 0.9);
  const COLLAR = mat('#d0402f', 0.5);
  const TAG = new THREE.MeshStandardMaterial({ color: '#e8c050', roughness: 0.3, metalness: 0.6 });
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸통 (늑대보다 조금 짧고 단단하게) · 밝은 가슴털
  add(sph(1, 22, 16).scale(0.031, 0.029, 0.04).translate(0, 0.046, -0.006), BODY, core, '몸');
  add(sph(1, 16, 12).scale(0.021, 0.022, 0.012).translate(0, 0.044, 0.028), LIGHT, core, '가슴털');
  // 다리 넷
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.017, 0.034, sz * 0.022 - 0.006);
    core.add(g);
    add(new THREE.CylinderGeometry(0.0082, 0.007, 0.026, 10).translate(0, -0.015, 0), BODY, g, '다리');
    const paw = add(sph(1, 10, 8).scale(0.0092, 0.0055, 0.011), LIGHT, g, '발');
    paw.position.set(0, -0.03, 0.002);
    return { g, i, front: sz > 0, diag: (sx > 0) === (sz > 0) ? 0 : 1 };
  });
  // 목걸이 (빨간 띠 + 노란 이름표)
  const collar = add(new THREE.TorusGeometry(0.019, 0.0035, 6, 18), COLLAR, core, '목걸이');
  collar.position.set(0, 0.066, 0.024);
  collar.rotation.x = PI / 2 - 0.5;
  add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.0015, 10).rotateX(PI / 2), TAG, core, '이름표').position.set(0, 0.052, 0.042);
  // 머리: 동그란 머리 · 갸름한 주둥이 · 코 · 쫑긋 선 세모 귀 (안쪽은 분홍)
  const head = new THREE.Group();
  head.position.set(0, 0.08, 0.03);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.008, 0], r: [0.031, 0.028, 0.027] };
  add(sph(1, 22, 16).scale(...HEAD.r).translate(...HEAD.c), BODY, head, '머리');
  const MUZ = { parent: head, c: [0, -0.004, 0.025], r: [0.0135, 0.0098, 0.016] };
  add(sph(1, 16, 12).scale(...MUZ.r).translate(...MUZ.c), LIGHT, head, '주둥이');
  const nose = add(sph(1, 10, 8).scale(0.0062, 0.0045, 0.0045), NOSE, head, '코');
  nose.position.set(0, 0.001, 0.04);
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.016, 0.03, -0.004);
    head.add(g);
    add(new THREE.ConeGeometry(0.011, 0.026, 4).rotateY(PI / 4).scale(1, 1, 0.5).translate(0, 0.012, 0), BODY, g, '귀');
    add(new THREE.ConeGeometry(0.0065, 0.017, 4).rotateY(PI / 4).scale(1, 1, 0.3).translate(0, 0.01, 0.0035), INNER, g, '귀속');
    return { g, s };
  });
  C.makeFace(HEAD, { eye: 0.02, gap: 0.0125, y: 0.013, mouthShape: MUZ, mouthY: -0.007, mouthW: 0.012, blush: [0.021, 0.004, 0.01] });
  // 꼬리: 굵고 등 위로 둥글게 말린 진돗개 꼬리 (흔들기)
  const tail = new THREE.Group();
  tail.position.set(0, 0.058, -0.043);
  core.add(tail);
  [[0, 0, 0, 0.0095], [0, 0.012, -0.005, 0.0105], [0, 0.023, 0.001, 0.0105], [0, 0.027, 0.012, 0.0095], [0, 0.023, 0.021, 0.008]].forEach(([x, y, z, r], i) => {
    const o = add(sph(r, 10, 8), i === 4 ? LIGHT : BODY, tail, '꼬리');
    o.position.set(x, y, z);
  });

  hooks.lie = 0.03;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.1, 0.03];
  const fur = sph(0.005, 8, 6);
  hooks.hitFx = () => C.chips(fur, [BODY, LIGHT], core, 0.06, 5);
  hooks.dieFx = () => {};
  const zGeo = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZZZ = mat('#cfd8ff', 0.6);

  // P 에 더하는 것: hx·hy 머리 · tw 꼬리 흔들기 · tx 꼬리 들기 · step 걸음 · gallop 뛰는 걸음 · sit 앉음 · lie 누움 · ear 귀 쫑긋
  hooks.pose = (P, { state, u, t, once }) => {
    P.hx = 0; P.hy = 0; P.tw = Math.sin(t * 9) * 0.35; P.tx = 0.3; P.step = 0; P.gallop = 0; P.sit = 0; P.down = 0; P.ear = 0;
    if (state === 'idle') {
      const c = t % 5;
      P.hy = c > 2.5 && c < 4 ? 0.45 * Math.sin(seg(c, 2.5, 4) * PI * 2) : 0; // 두리번
      P.hx = Math.sin(t * 0.8) * 0.05;
      P.mouth = 'wide';
      return false;
    }
    if (state === 'walk') {
      P.step = u * 3.4;
      P.y = Math.abs(Math.sin(u * 3.4 * PI)) * 0.005;
      P.hx = Math.sin(u * 3.4 * PI * 2) * 0.04;
      P.tw = Math.sin(u * 12) * 0.45;
      P.mouth = 'wide';
      return true;
    }
    if (state === 'run') {
      // 뛰기: 앞발 둘·뒷발 둘이 함께 (깡충깡충), 몸이 앞뒤로 출렁
      P.gallop = u * 5.2;
      const ph = P.gallop * PI * 2;
      P.y = Math.max(0, Math.sin(ph)) * 0.014;
      P.rx = Math.sin(ph + 0.6) * 0.12;
      P.hx = -Math.sin(ph) * 0.08;
      P.tw = Math.sin(u * 16) * 0.3;
      P.tx = 0.1;
      P.ear = -0.5;
      P.mouth = 'wide';
      return true;
    }
    if (state === 'sit') {
      // 엉덩이를 깔고 앉아 꼬리를 바닥에서 살랑 · 가끔 고개를 갸웃
      P.sit = 1;
      P.y = 0.014;
      P.tw = Math.sin(t * 7) * 0.5;
      const c = t % 7;
      P.hy = c > 4 && c < 5.5 ? 0.25 * Math.sin(seg(c, 4, 5.5) * PI) : 0;
      P.hx = -0.1;
      P.mouth = 'wide';
      return true;
    }
    if (state === 'bite') {
      // 몸을 낮췄다가 앞으로 콱 (DOG_BITE_AT 에 닿음) → 고개를 흔들고 물러남
      const low = smooth(seg(u, 0, 0.12));
      const lunge = seg(u, 0.12, DOG_BITE_AT);
      const back = smooth(seg(u, 0.32, 0.6));
      P.sy *= 1 - 0.1 * low * (1 - lunge);
      P.rx = 0.1 * low * (1 - lunge) - 0.12 * lunge * (1 - back);
      P.z = lerp(0.05 * lunge * lunge, 0, back);
      P.y = Math.sin(lunge * PI) * 0.012;
      P.hx = 0.12 * low - 0.25 * lunge * (1 - back);
      P.hy = u > DOG_BITE_AT && u < 0.4 ? Math.sin(u * 45) * 0.22 : 0;
      P.eyes = 'angry';
      P.mouth = u > DOG_BITE_AT - 0.05 && u < 0.4 ? 'grit' : 'wide';
      P.tx = 0.5;
      P.ear = -0.4 * low;
      return true;
    }
    if (state === 'down') {
      // 옆으로 누워 어질어질 · 머리 위로 Z 가 둥실
      P.rz = PI / 2;
      P.y = hooks.lie;
      P.down = 1;
      P.eyes = 'dead';
      P.mouth = 'wavy';
      P.tw = 0;
      P.limp = 1;
      if (once('z' + Math.floor(u / 1.1), Math.floor(u / 1.1) * 1.1)) C.drift(zGeo, ZZZ, C.at(head, 0, 0.03, 0), { life: 1.6, size: 1, v: new THREE.Vector3(0, 0.05, 0) });
      return true;
    }
    if (state === 'up') {
      // 누운 채로 → 몸을 굴려 일어나 부르르
      const k = smooth(seg(u, 0, 0.4));
      P.rz = (PI / 2) * (1 - k);
      P.y = hooks.lie * (1 - k) + Math.sin(k * PI) * 0.01;
      P.limp = 1 - k;
      if (u > 0.45) { const w = wobble(u - 0.45, 5, 32); P.rz += 0.08 * w; P.sxz *= 1 + 0.05 * w; }
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx + 0.38 * P.sit, P.hy, 0); // 앉으면 몸이 뒤로 기우니 고개는 앞으로 숙여 앞을 본다
    core.rotation.x += -0.45 * P.sit;
    tail.rotation.set(-P.tx + 0.6 * P.limp + 0.9 * P.sit, 0, P.tw);
    for (const { g, s } of ears) g.rotation.set(P.ear, 0, s * (0.15 + 0.2 * P.limp));
    for (const { g, i, front, diag } of legs) {
      let sw = 0;
      if (P.step) sw = Math.sin(P.step * PI * 2 + diag * PI) * 0.6;
      if (P.gallop) sw = Math.sin(P.gallop * PI * 2 + (front ? 0 : PI * 0.9)) * 0.9;
      g.rotation.x = sw + (i < 2 ? 0.45 * P.sit : -1.2 * P.sit);
      g.rotation.z = (i % 2 ? -1 : 1) * 0.4 * P.limp;
    }
  };

  return C.api;
}
