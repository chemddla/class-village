// 큰 사슴벌레: 깊은 숲 반딧불 숲속(Lv34~)에 사는 반들반들한 사슴벌레. 단단한 등딱지와 머리 앞의 커다란 집게 둘, 다리 여섯
// 특기: 앞을 번쩍 들고 집게를 딱딱딱 · 공격: 집게를 벌리고 덤벼 집은 뒤 고개를 휙 쳐들어 던짐 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp, keys } from './forestkit.js';

export const SASEUM_MOTIONS = {
  walk: { label: '걷기 (사각사각)', loop: true },
  clack: { label: '집게 딱딱딱', dur: 2.2 },
  attack: { label: '공격 (집어 던지기)', dur: 1.5 },
  skill: { label: '스킬 (집어 던지기)', dur: 2.1 }, // 0.8초에 콱 집음 (monskill.js SKILL_HIT)
};

const TOP = 0.075;

export function createSaseum({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '큰 사슴벌레', motions: SASEUM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SHELL = mat('#4a2a1a', 0.28);
  const SHELL2 = mat('#3a2014', 0.35);
  const JAW = mat('#7a4222', 0.35);
  const LEG = mat('#2e1a10', 0.5);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 등딱지(뒤) · 앞가슴 방패 · 머리 (집게·얼굴)
  add(sph(1, 24, 16).scale(0.036, 0.023, 0.048).translate(0, 0.03, -0.022), SHELL, core, '등딱지');
  add(new THREE.BoxGeometry(0.0015, 0.004, 0.08).translate(0, 0.0535, -0.022), SHELL2, core, '등줄').userData.noOutline = true;
  add(sph(1, 20, 14).scale(0.032, 0.019, 0.02).translate(0, 0.032, 0.026), SHELL2, core, '앞가슴');
  const head = new THREE.Group(); // 고개 (집어 던질 때 휙)
  head.position.set(0, 0.03, 0.04);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.002, 0.012], r: [0.026, 0.015, 0.016] };
  add(sph(1, 20, 14).scale(...HEAD.r).translate(...HEAD.c), SHELL, head, '머리');
  C.makeFace(HEAD, { eye: 0.02, gap: 0.0125, y: 0.006, sclera: 0.85, mouthY: -0.006, mouthW: 0.009, blush: [0.019, -0.001, 0.008] });
  // 집게: 머리 앞 양쪽에서 휘어 나온 뿔 (안쪽 톱니 하나)
  const jaws = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.012, 0.004, 0.022);
    g.scale.setScalar(1.5); // 큰 사슴벌레답게 큼직한 집게
    head.add(g);
    const curve = new THREE.CatmullRomCurve3([ // 앞·바깥으로 뻗다가 끝이 안쪽으로 휨
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.01, 0.002, 0.012), new THREE.Vector3(s * 0.012, 0.004, 0.026), new THREE.Vector3(s * 0.004, 0.005, 0.036),
    ]);
    add(new THREE.TubeGeometry(curve, 16, 0.0036, 8), JAW, g, '집게');
    const tip = add(sph(0.0036, 8, 6), JAW, g, '집게끝');
    tip.position.copy(curve.getPoint(1));
    const tooth = add(new THREE.ConeGeometry(0.0028, 0.008, 6), JAW, g, '톱니');
    tooth.position.set(s * 0.008, 0.003, 0.022);
    tooth.rotation.z = s * PI / 2;
    return { g, s };
  });
  // 다리 여섯: 몸 옆에서 바깥·아래로 (세 개씩 번갈아 사각사각)
  const legs = [];
  for (const s of [-1, 1]) [0.022, -0.004, -0.03].forEach((z, i) => {
    const g = new THREE.Group();
    g.position.set(s * 0.026, 0.026, z);
    core.add(g);
    add(new THREE.CylinderGeometry(0.0022, 0.0018, 0.022, 6).translate(0, -0.011, 0), LEG, g, '다리', 0.0012);
    g.rotation.set((1 - i) * 0.35, 0, s * 0.9);
    legs.push({ g, s, i, base: (1 - i) * 0.35 });
  });

  hooks.lie = 0.03;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.05, 0.02];
  const bit = new THREE.SphereGeometry(1, 6, 5).scale(0.004, 0.002, 0.004);
  hooks.hitFx = () => C.chips(bit, [SHELL, SHELL2], core, 0.04, 4);
  hooks.dieFx = () => C.chips(bit, [SHELL, JAW], core, 0.03, 7);
  const clackFx = () => C.puffs(head, 0.004, 2, { size: 0.45, spread: 0.02, rise: 0.04 });

  hooks.pose = (P, { state, u, t, once }) => {
    P.jaw = 0.25; P.hx = 0; P.step = 0; // 집게 벌림 · 고개 · 걸음
    if (state === 'idle') {
      // 집게를 천천히 벌렸다 오므림, 더듬듯 고개 끄덕
      P.jaw = 0.25 + 0.15 * Math.sin(t * 1.4);
      P.hx = Math.sin(t * 0.9) * 0.06;
      return false;
    }
    if (state === 'walk') {
      // 다리 여섯으로 사각사각 (세 개씩 번갈아), 몸이 살짝 좌우로
      P.step = u * 4;
      P.rz = Math.sin(u * 4 * PI) * 0.03;
      P.y = Math.abs(Math.sin(u * 4 * PI)) * 0.002;
      return true;
    }
    if (state === 'clack') {
      // 앞을 번쩍 들고 집게를 딱딱딱 → 내려와서 뿌듯
      const lift = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 1.6, 1.9)));
      P.rx = -0.4 * lift;
      P.y = 0.006 * lift;
      P.jaw = 0.25 + 0.5 * lift;
      for (const [a, k] of [[0.5, 'c1'], [0.85, 'c2'], [1.2, 'c3']]) {
        if (u > a && u < a + 0.2) P.jaw = lerp(0.75, -0.15, Math.sin(seg(u, a, a + 0.2) * PI));
        if (once(k, a + 0.1)) clackFx();
      }
      if (u > 0.3 && u < 1.6) { P.eyes = 'happy'; P.mouth = 'grit'; }
      if (u >= 1.9) { const w = wobble(u - 1.9, 6, 20); P.sy *= 1 - 0.06 * w; }
      return true;
    }
    if (state === 'attack') {
      // 집게를 활짝 → 앞으로 덤벼 콱 집기(0.47초에 닿음) → 고개를 휙 쳐들어 던지기 → 제자리
      const open = smooth(seg(u, 0, 0.3));
      const lunge = seg(u, 0.3, 0.47);
      const toss = smooth(seg(u, 0.5, 0.75)) * (1 - smooth(seg(u, 0.85, 1.2)));
      const back = smooth(seg(u, 0.6, 1.1));
      P.jaw = u < 0.47 ? 0.25 + 0.65 * open : -0.15 + 0.4 * smooth(seg(u, 0.9, 1.2));
      P.z = lerp(0.05 * lunge * lunge, 0, back);
      P.rx = -0.15 * open * (1 - lunge);
      P.hx = -0.7 * toss;
      P.eyes = 'angry';
      P.mouth = 'grit';
      if (once('pinch', 0.47)) clackFx();
      return true;
    }
    if (state === 'skill') {
      // 집어 던지기: 앞을 번쩍 들고 집게를 쫙 벌려 부들부들 → 0.8초에 앞으로 덤벼 콱 → 고개를 치켜든 채 몸을 휙 돌려 옆으로 내던짐 → 제자리로 딱딱
      const HIT = 0.8;
      const rear = smooth(seg(u, 0, 0.45)) * (1 - smooth(seg(u, 0.62, HIT)));
      const open = smooth(seg(u, 0, 0.5));
      P.rx = -0.38 * rear;
      P.y = 0.006 * rear;
      P.jaw = 0.25 + 0.85 * open + Math.sin(u * 45) * 0.06 * smooth(seg(u, 0.35, 0.5));
      if (u >= 0.62) { const l = seg(u, 0.62, HIT); P.z = 0.055 * l * l; P.rx = lerp(-0.38, 0.12, l); P.jaw = lerp(P.jaw, -0.15, smooth(seg(u, HIT - 0.07, HIT))); } // 덤비며 콱 다묾
      if (u >= HIT) {
        const lift = smooth(seg(u, HIT, HIT + 0.2)) * (1 - smooth(seg(u, 1.35, 1.7)));
        const back = smooth(seg(u, HIT + 0.1, 1.5));
        P.z = lerp(0.055, 0, back);
        P.rx = lerp(0.12, 0, smooth(seg(u, HIT, HIT + 0.2)));
        P.hx = -0.75 * lift;
        P.ry = keys(u, [[HIT + 0.1, 0], [1.08, -0.35], [1.22, 0.75], [1.75, 0]]); // 반대로 감았다가 휙
        P.jaw = lerp(-0.15, lerp(0.7, 0.25, smooth(seg(u, 1.3, 1.8))), smooth(seg(u, 1.17, 1.25))); // 휙 돌리는 끝에서 탁 놓음
      }
      P.eyes = u < 1.5 ? 'angry' : 'happy';
      P.mouth = 'grit';
      if (once('pinch', HIT)) clackFx();
      if (once('toss', 1.2)) C.puffs(head, 0.004, 3, { size: 0.6, spread: 0.02, rise: 0.04 });
      return true;
    }
    if (state === 'hit') P.jaw = 0.6 * Math.exp(-5 * u);
    if (state === 'angry') P.jaw = 0.3 + 0.4 * Math.abs(Math.sin(u * 14)) * (u < 0.85 ? 1 : 0);
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.x = P.hx;
    for (const { g, s } of jaws) g.rotation.y = -s * P.jaw;
    for (const { g, s, i, base } of legs) {
      const ph = P.step * PI + ((i + (s > 0 ? 1 : 0)) % 2) * PI;
      g.rotation.x = base + (P.step ? Math.sin(ph) * 0.35 : 0);
      g.rotation.z = s * (0.9 + (P.step ? Math.max(0, Math.cos(ph)) * 0.25 : 0) + 0.5 * P.limp);
    }
  };

  return C.api;
}
