// 숲 늑대: 깊은 숲 반딧불 숲속(Lv35~)에 둘씩 다니는 회색 꼬마 늑대. 뾰족한 귀, 길쭉한 주둥이, 복슬 꼬리
// 걸을 때 총총. 특기: 앉아서 고개를 쳐들고 아우우~ · 공격: 몸을 낮췄다가 앞으로 덤벼 콱 물기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const NEUKDAE_MOTIONS = {
  walk: { label: '걷기 (총총)', loop: true },
  howl: { label: '아우우~', dur: 2.6 },
  attack: { label: '공격 (덤벼 물기)', dur: 1.4 },
  skill: { label: '스킬 (둘이서 몰이)', dur: 2.5 }, // 0.8초부터 0.35초 쏜살같이 달림 → 1초 헥헥 (monskill.js SKILL_HIT)
};

const TOP = 0.135;

export function createNeukdae({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '숲 늑대', motions: NEUKDAE_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const GRAY = mat('#8f98a6', 0.9);
  const DARK = mat('#5f6774', 0.9);
  const LIGHT = mat('#e9ecf1', 0.95);
  const NOSE = mat('#2a2a30', 0.4);
  const PINK = mat('#e9a3a8', 0.9);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸통 (앞뒤로 길쭉) · 하얀 가슴털
  add(sph(1, 22, 16).scale(0.03, 0.028, 0.043).translate(0, 0.046, -0.006), GRAY, core, '몸');
  add(sph(1, 16, 12).scale(0.02, 0.022, 0.012).translate(0, 0.046, 0.03), LIGHT, core, '가슴털');
  // 다리 넷 (총총)
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.016, 0.034, sz * 0.024 - 0.006);
    core.add(g);
    add(new THREE.CylinderGeometry(0.0075, 0.0065, 0.026, 10).translate(0, -0.015, 0), GRAY, g, '다리');
    const paw = add(sph(1, 10, 8).scale(0.0085, 0.005, 0.01), LIGHT, g, '발');
    paw.position.set(0, -0.03, 0.002);
    return { g, i, diag: (sx > 0) === (sz > 0) ? 0 : 1 };
  });
  // 머리 (끄덕·쳐들기): 동그란 머리 · 주둥이 · 코 · 귀
  const head = new THREE.Group();
  head.position.set(0, 0.078, 0.03);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.008, 0], r: [0.03, 0.027, 0.027] };
  add(sph(1, 22, 16).scale(...HEAD.r).translate(...HEAD.c), GRAY, head, '머리');
  const MUZ = { parent: head, c: [0, -0.002, 0.026], r: [0.014, 0.011, 0.015] };
  add(sph(1, 16, 12).scale(...MUZ.r).translate(...MUZ.c), LIGHT, head, '주둥이');
  const nose = add(sph(1, 10, 8).scale(0.0055, 0.004, 0.004), NOSE, head, '코');
  nose.position.set(0, 0.004, 0.04);
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(s * 0.017, 0.03, -0.004);
    g.rotation.set(-0.1, 0, -s * 0.3);
    head.add(g);
    add(new THREE.ConeGeometry(0.0095, 0.024, 4).rotateY(PI / 4).scale(1, 1, 0.55).translate(0, 0.011, 0), GRAY, g, '귀');
    add(new THREE.ConeGeometry(0.005, 0.014, 4).rotateY(PI / 4).scale(1, 1, 0.4).translate(0, 0.008, 0.003), PINK, g, '귀안');
  }
  C.makeFace(HEAD, { eye: 0.02, gap: 0.0125, y: 0.015, mouthShape: MUZ, mouthY: -0.008, mouthW: 0.012, blush: [0.021, 0.004, 0.01] });
  // 꼬리: 엉덩이에서 위로 살짝 말린 복슬 꼬리 (끝은 하얗게)
  const tail = new THREE.Group();
  tail.position.set(0, 0.056, -0.045);
  core.add(tail);
  [[0, 0, 0, 0.011], [0, 0.008, -0.012, 0.013], [0, 0.02, -0.02, 0.013], [0, 0.034, -0.022, 0.011], [0, 0.045, -0.018, 0.008]].forEach(([x, y, z, r], i) => {
    const o = add(sph(r, 12, 9), i === 4 ? LIGHT : i === 3 ? GRAY : DARK, tail, '꼬리');
    o.position.set(x, y, z);
  });

  hooks.lie = 0.03;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.1, 0.03];
  const fur = sph(0.005, 8, 6);
  hooks.hitFx = () => C.chips(fur, [GRAY, LIGHT], core, 0.06, 5);
  hooks.dieFx = () => C.chips(fur, [GRAY, LIGHT, DARK], core, 0.05, 7);
  const noteGeo = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const NOTE = mat('#cfd8ff', 0.6);

  hooks.pose = (P, { state, u, t, once }) => {
    P.hx = 0; P.hy = 0; P.tw = Math.sin(t * 2.4) * 0.25; P.tx = 0; P.step = 0; P.sit = 0;
    if (state === 'idle') {
      // 꼬리 살랑, 귀 쫑긋하며 두리번
      const c = t % 6;
      P.hy = c > 3 && c < 5 ? 0.5 * Math.sin(seg(c, 3, 5) * PI * 2) : 0;
      P.hx = Math.sin(t * 0.7) * 0.05;
      return false;
    }
    if (state === 'walk') {
      // 총총: 대각선 다리끼리 같이, 머리·꼬리가 통통
      P.step = u * 3.6;
      P.y = Math.abs(Math.sin(u * 3.6 * PI)) * 0.006;
      P.hx = Math.sin(u * 3.6 * PI * 2) * 0.05;
      P.tw = Math.sin(u * 7) * 0.4;
      return true;
    }
    if (state === 'howl') {
      // 엉덩이를 깔고 앉아 고개를 쳐들고 아우우~ (꼬리는 바닥에) → 일어나 부르르
      P.sit = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, 2.0, 2.3)));
      P.y = 0.014 * P.sit; // 뒤로 기울면 엉덩이가 땅에 묻히지 않게
      const up = smooth(seg(u, 0.4, 0.7)) * (1 - smooth(seg(u, 1.8, 2.05)));
      P.hx = -0.9 * up;
      if (u > 0.7 && u < 1.8) { P.mouth = 'o'; P.eyes = 'closed'; P.hx += Math.sin(u * 30) * 0.02; }
      if (once('n1', 0.8) || once('n2', 1.2)) C.drift(noteGeo, NOTE, C.at(head, 0, 0.03, 0.02), { life: 1.4, size: 1, v: new THREE.Vector3(0, 0.08, 0) });
      if (u >= 2.2) { const w = wobble(u - 2.2, 5, 30); P.rz = 0.08 * w; P.sxz *= 1 + 0.04 * w; }
      P.tw *= 1 - P.sit;
      return true;
    }
    if (state === 'attack') {
      // 몸을 낮추고 노려봄 → 앞으로 덤벼 콱(0.47초에 닿음) → 고개를 흔들고 물러남
      const low = smooth(seg(u, 0, 0.3));
      const pounce = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.6, 1.1));
      P.sy *= 1 - 0.12 * low * (1 - pounce);
      P.rx = 0.12 * low * (1 - pounce) - 0.1 * pounce * (1 - back);
      P.z = lerp(0.07 * pounce * pounce, 0, back);
      P.y = Math.sin(pounce * PI) * 0.02;
      P.hx = 0.15 * low - 0.25 * pounce * (1 - back);
      P.hy = u > 0.47 && u < 0.75 ? Math.sin(u * 40) * 0.2 : 0;
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.tx = 0.4 * low;
      P.tw = 0;
      if (once('bite', 0.47)) C.puffs(head, 0, 2, { size: 0.5, spread: 0.02, rise: 0.03 });
      return true;
    }
    if (state === 'skill') {
      // 둘이서 몰이: 고개를 쳐들고 짧게 아우! (짝 부르기) → 몸을 바짝 낮춰 엉덩이를 씰룩 → 0.8초에 쏜살같이 달려듦 → 멈춰 서서 헥헥
      const HIT = 0.8, RUN = 0.35, PANT = HIT + RUN;
      const call = smooth(seg(u, 0, 0.12)) * (1 - smooth(seg(u, 0.35, 0.48)));
      P.hx = -0.85 * call;
      if (u > 0.1 && u < 0.4) { P.mouth = 'o'; P.eyes = 'closed'; P.hx += Math.sin(u * 40) * 0.02 * Math.sin(seg(u, 0.1, 0.4) * PI); }
      if (once('call', 0.15)) C.drift(noteGeo, NOTE, C.at(head, 0, 0.03, 0.02), { life: 1.1, size: 1, v: new THREE.Vector3(0, 0.08, 0) });
      // 낮추기 → 질주 → 헥헥을 서로 더해 이어 붙임 (한 자세에서 다음 자세로 툭 끊기지 않게)
      const low = smooth(seg(u, 0.4, 0.62)) * (1 - smooth(seg(u, HIT, HIT + 0.08)));
      const run = smooth(seg(u, HIT, HIT + 0.06)) * (1 - smooth(seg(u, PANT - 0.05, PANT + 0.1)));
      const pant = smooth(seg(u, PANT, PANT + 0.15)) * (1 - smooth(seg(u, PANT + 1.0, PANT + 1.3)));
      const gal = u >= HIT && u < PANT ? (u - HIT) / RUN : 0; // 질주 동안 다리 세 번 (끝에서 다리가 제자리)
      P.step = gal * 3;
      P.y = Math.abs(Math.sin(gal * 3 * PI)) * 0.012 * run;
      P.sy *= (1 - 0.13 * low) * (1 - 0.06 * run) * (1 + 0.045 * Math.sin(u * 26) * pant);
      P.sxz *= (1 + 0.05 * low) * (1 + 0.03 * run);
      P.rx = 0.12 * low + 0.08 * run;
      P.hx += 0.15 * low - 0.1 * run + 0.18 * pant + Math.sin(u * 26) * 0.03 * pant;
      P.tx = 0.3 * low + 0.7 * run - 0.25 * pant;
      P.tw = P.tw * (1 - Math.max(low, run)) + Math.sin(u * 30) * 0.5 * low; // 엉덩이·꼬리 씰룩
      if (low > 0.3 || run > 0.3) { P.eyes = 'angry'; P.mouth = 'grit'; }
      if (pant > 0.3) { P.mouth = 'o'; P.eyes = 'closed'; P.sweat = true; } // 헥헥: 고개를 떨구고 숨이 가쁨
      return true;
    }
    if (state === 'notice' || state === 'angry') P.tx = 0.5;
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx - 0.2 * P.sit, P.hy, 0);
    core.rotation.x += -0.45 * P.sit; // 앉으면 몸이 뒤로 기움 (엉덩이 쪽이 바닥)
    tail.rotation.set(-P.tx + 0.6 * P.limp + 0.8 * P.sit, 0, P.tw);
    for (const { g, i, diag } of legs) {
      const sw = P.step ? Math.sin(P.step * PI * 2 + diag * PI) * 0.6 : 0;
      g.rotation.x = sw + (i < 2 ? 0.45 * P.sit : -1.2 * P.sit);
      g.rotation.z = (i % 2 ? -1 : 1) * 0.4 * P.limp;
    }
  };

  return C.api;
}
