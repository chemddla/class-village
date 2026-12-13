// 물풀이: 안개 늪 갈대 어귀(Lv22~)의 물풀 통(학용품)이자 물풀(수초). 반투명한 하늘빛 통, 노란 뚜껑과 주황 주둥이, 뚜껑 둘레에 물풀 잎이 너풀
// 걸을 때 통통 뒤뚱 튄다. 특기: 몸을 꾹 눌러 풀 방울을 퐁퐁 · 공격: 주둥이를 앞으로 기울여 끈적 풀을 찍 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const MULPUL_MOTIONS = {
  walk: { label: '걷기 (통통)', loop: true },
  squeeze: { label: '꾹 눌러 풀 방울', dur: 2.4 },
  attack: { label: '공격 (끈적 풀 찍)', dur: 1.4 },
  skill: { label: '스킬 (끈적 풀)', dur: 2.6 }, // 닿는 순간 1.1초 (monskill.js SKILL_HIT)
};

const TOP = 0.12;
const BOTTLE = { c: [0, 0.036, 0], r: [0.027, 0.034, 0.027] }; // 얼굴을 붙이는 통 겉 (둥근 원통에 가깝게)

export function createMulpul({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '물풀이', motions: MULPUL_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const TUBE = mat('#bfe3ef', 0.25);
  const GLUE = mat('#eef7e8', 0.2);
  const LABEL = mat('#4f9fd4', 0.6);
  const CAP = mat('#f2c84a', 0.45);
  const TIP = mat('#f08a3a', 0.45);
  const WEED = mat('#5fae4a', 0.6);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  add(new THREE.CylinderGeometry(0.026, 0.028, 0.064, 22).translate(0, 0.034, 0), TUBE, core, '통');
  add(new THREE.SphereGeometry(0.026, 20, 10, 0, PI * 2, 0, PI / 2).scale(1, 0.6, 1).translate(0, 0.066, 0), TUBE, core, '통 어깨');
  add(new THREE.CylinderGeometry(0.0285, 0.0285, 0.022, 22, 1, true).translate(0, 0.022, 0), LABEL, core, '띠지', 0.001);
  C.makeFace({ parent: core, ...BOTTLE }, { eye: 0.018, gap: 0.01, y: 0.05, mouthY: 0.038, mouthW: 0.011, blush: [0.016, 0.042, 0.01] });
  const head = new THREE.Group(); // 뚜껑 + 주둥이 (공격 때 앞으로 기울임)
  head.position.set(0, 0.08, 0);
  core.add(head);
  add(new THREE.CylinderGeometry(0.016, 0.018, 0.016, 18).translate(0, 0.006, 0), CAP, head, '뚜껑');
  add(new THREE.ConeGeometry(0.007, 0.022, 12).translate(0, 0.025, 0), TIP, head, '주둥이');
  const leaves = []; // 물풀 잎: 뚜껑 둘레에서 늘어진 띠 여섯
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * 0.018, 0.004, Math.sin(a) * 0.018);
    g.rotation.y = -a + PI / 2;
    head.add(g);
    const tilt = new THREE.Group(); // 바깥으로 늘어지는 기울기 (g 안에서 돌아 늘 바깥쪽으로)
    g.add(tilt);
    const len = 0.03 + (i % 2) * 0.012;
    add(new THREE.BoxGeometry(0.008, len, 0.0015).translate(0, len / 2, 0), WEED, tilt, '물풀 잎', 0.001);
    leaves.push(tilt);
  }
  // 스킬 때 주둥이 끝에 맺히는 끈적 풀 덩어리 (주둥이에 붙은 채 커짐)
  const gob = add(sph(0.011, 14, 10), GLUE, head, '풀 덩어리', 0.0008);
  gob.position.set(0, 0.038, 0);
  gob.visible = false;

  hooks.lie = 0.028;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.07, 0.02];
  hooks.breath = 2.6;
  const blob = sph(0.006, 10, 8);
  hooks.hitFx = () => C.chips(blob, [GLUE], core, 0.06, 5);
  hooks.dieFx = () => C.chips(blob, [GLUE, WEED], core, 0.05, 8);

  hooks.pose = (P, { state, u, t, once }) => {
    P.tilt = 0; P.sway = Math.sin(t * 1.8); P.gob = 0; // 머리(뚜껑) 앞으로 기울임 · 잎 너풀 · 주둥이 끝 풀 덩어리 크기
    if (state === 'idle') return false;
    if (state === 'walk') {
      const f = (u * 2.2) % 1;
      P.y = Math.abs(Math.sin(f * PI)) * 0.012;
      P.rz = Math.sin(u * 2.2 * PI) * 0.12;
      P.sway = Math.sin(u * 9);
      if (f < 0.12) { P.sy *= 1 - 0.08; P.sxz *= 1.05; }
      return true;
    }
    if (state === 'squeeze') {
      // 꾹 · 꾹 · 꾹 눌릴 때마다 주둥이에서 풀 방울 퐁
      for (const [a, b] of [[0.2, 0.6], [0.8, 1.2], [1.4, 1.8]]) {
        if (u > a && u < b) { const k = Math.sin(seg(u, a, b) * PI); P.sy *= 1 - 0.18 * k; P.sxz *= 1 + 0.1 * k; P.eyes = 'squint'; P.mouth = 'o'; }
      }
      for (const [i, at] of [0.4, 1.0, 1.6].entries()) if (once(`drop${i}`, at)) C.drift(blob, GLUE, C.at(head, 0, 0.03, 0), { life: 1.2, size: 1.2, v: new THREE.Vector3((i - 1) * 0.02, 0.06, 0.01) });
      if (u > 1.9) P.eyes = 'happy';
      return true;
    }
    if (state === 'attack') {
      // 뒤로 젖혔다 → 주둥이를 앞으로 확 숙이며 찍(0.47초에 닿음) → 바르르 → 제자리
      const lean = smooth(seg(u, 0, 0.27));
      const shot = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.1));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.rx = (-0.25 * lean + 0.6 * smooth(shot)) * (1 - back);
      P.tilt = 0.5 * smooth(shot) * (1 - back);
      P.sy *= 1 - 0.12 * smooth(shot) * (1 - back);
      if (once('shot', 0.47)) C.chips(blob, [GLUE], head, 0.03, 6, 0.45);
      if (u >= 0.47 && u < 0.75) P.rz = Math.sin(u * 60) * 0.05;
      return true;
    }
    if (state === 'skill') {
      // 끈적 풀: 몸을 뒤로 젖히며 주둥이 끝에 풀 덩어리를 부풀려 모음 (바르르) → 닿는 순간(1.1초) 앞으로 휙 숙이며 덩어리를 던짐
      // → 앞뒤로 출렁이며 제자리
      const HIT = 1.1;
      const lean = smooth(seg(u, 0, 0.7));
      const fling = smooth(seg(u, HIT - 0.12, HIT)); // 닿기 직전에 휙 숙이기 시작해 닿는 순간 다 숙임
      const back = smooth(seg(u, HIT + 0.2, HIT + 0.6));
      const sh = smooth(seg(u, 0.6, 0.8)) * (u < HIT - 0.12 ? 1 : 0);
      P.eyes = u < HIT ? 'squint' : 'angry';
      P.mouth = u < HIT ? 'o' : 'grit';
      P.rx = lerp(-0.28 * lean, 0.5, fling) * (1 - back) + 0.12 * wobble(Math.max(0, u - HIT - 0.4), 5, 12) * (u > HIT + 0.4 ? 1 : 0);
      P.tilt = lerp(-0.25 * lean, 0.55, fling) * (1 - back);
      P.rz = Math.sin(u * 52) * 0.03 * sh;
      P.sway += 1.5 * fling * (1 - back); // 던질 때 잎이 휙
      P.gob = u < HIT ? smooth(seg(u, 0.15, HIT - 0.15)) * (1 + 0.06 * Math.sin(u * 30) * sh) : 0;
      if (once('throw', HIT)) {
        const f = C.forward();
        C.fall(blob, GLUE, C.at(head, 0, 0.04, 0), f.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, 0.3, 0)), { life: 1.0 });
        C.fall(blob, GLUE, C.at(head, 0, 0.04, 0), f.clone().multiplyScalar(0.42).add(new THREE.Vector3(0, 0.36, 0)), { life: 1.0 });
        C.chips(blob, [GLUE, WEED], head, 0.035, 5, 0.25); // 풀 조각
      }
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.x = P.tilt;
    gob.visible = P.gob > 0.02;
    gob.scale.setScalar(Math.max(0.001, P.gob));
    leaves.forEach((g, i) => { g.rotation.x = 0.6 + 0.25 * Math.sin(P.sway + i) + 0.6 * P.limp; });
  };

  return C.api;
}
