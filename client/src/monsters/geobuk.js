// 바위 거북: 안개 늪 안개 수렁(Lv34~)의 등딱지가 이끼 낀 바위인 거북. 울퉁불퉁 잿빛 바위 등, 그 위에 이끼·풀 한 포기, 짧고 굵은 네 다리
// 느릿느릿 쿵쿵. 특기: 머리·다리를 쏙 넣고 바위인 척 (가끔 실눈으로 빼꼼) · 공격: 쏙 숨은 채 앞으로 쿵 들이받기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, bounce, lerp } from './forestkit.js';

export const GEOBUK_MOTIONS = {
  walk: { label: '걷기 (쿵쿵)', loop: true },
  rock: { label: '바위인 척', dur: 3.2 },
  attack: { label: '공격 (쿵 들이받기)', dur: 1.5 },
  skill: { label: '스킬 (바위 구르기)', dur: 2.6 }, // 닿는 순간 1.0초 (monskill.js SKILL_HIT) → 0.65초 데굴데굴 → 멈춰서 머리·다리 꺼냄
};

const TOP = 0.11;
const MID = 0.035; // 몸 가운데 높이 (바위 구르기 때 여기를 축으로 구른다)
const HALF = 0.063; // 등딱지 앞뒤 반지름 (구를 때 바닥에 묻히지 않게 이만큼 띄움)
const HEAD = { c: [0, 0, 0.006], r: [0.018, 0.016, 0.02] };

// 바위 등딱지: 반구를 울퉁불퉁하게 (꼭짓점을 자리마다 정해진 만큼 밀고 당김)
function shellGeometry() {
  const g = new THREE.SphereGeometry(0.056, 20, 12, 0, PI * 2, 0, PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.08 * Math.sin(x * 140 + z * 60) * Math.cos(z * 120 - y * 50) + 0.05 * Math.sin((x + y) * 210);
    p.setXYZ(i, x * k, y * k * 0.8, z * k * 1.12);
  }
  g.computeVertexNormals();
  return g;
}

export function createGeobuk({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '바위 거북', motions: GEOBUK_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const ROCK = mat('#8a8a82', 0.95);
  const MOSS = mat('#6e9a4a', 0.9);
  const SKIN = mat('#9aa87a', 0.75);
  const RIM = mat('#6a6a62', 0.9);
  const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);

  const shell = new THREE.Group();
  shell.position.y = 0.02;
  core.add(shell);
  add(shellGeometry(), ROCK, shell, '바위 등');
  add(new THREE.CylinderGeometry(0.06, 0.058, 0.012, 22).scale(1, 1, 1.12), RIM, shell, '등 테두리');
  for (const [x, z, r] of [[0.012, -0.01, 0.018], [-0.02, 0.014, 0.012], [0.024, 0.024, 0.009]]) { // 이끼 덩이
    const m = add(sph(r, 12, 8).scale(1, 0.35, 1), MOSS, shell, '이끼');
    m.position.set(x, 0.043 - Math.hypot(x, z) * 0.25, z);
  }
  for (const a of [-0.3, 0, 0.35]) { // 풀 한 포기
    const b = add(new THREE.ConeGeometry(0.003, 0.03, 4).translate(0, 0.015, 0), MOSS, shell, '풀', 0.0008);
    b.position.set(0.012, 0.045, -0.01);
    b.rotation.set(a * 0.5, 0, a);
  }
  // 머리 (목째 쏙 들어감)
  const neck = new THREE.Group();
  neck.position.set(0, 0.024, 0.056);
  core.add(neck);
  add(new THREE.CylinderGeometry(0.011, 0.013, 0.026, 12).rotateX(PI / 2).translate(0, 0, -0.004), SKIN, neck, '목');
  const head = new THREE.Group();
  head.position.set(0, 0.008, 0.016);
  neck.add(head);
  add(sph(1, 18, 14).scale(...HEAD.r).translate(...HEAD.c), SKIN, head, '머리');
  C.makeFace({ parent: head, ...HEAD }, { eye: 0.013, gap: 0.0085, y: 0.004, mouthY: -0.006, mouthW: 0.01, blush: [0.012, -0.001, 0.008] });
  // 다리 넷 (짧고 굵게) · 꼬리
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.044, 0.016, sz * 0.036);
    core.add(g);
    add(sph(1, 12, 10).scale(0.014, 0.016, 0.016).translate(0, -0.004, 0), SKIN, g, '다리');
    g.userData.home = g.position.clone();
    g.userData.s = [sx, sz];
    return g;
  });
  const tail = add(new THREE.ConeGeometry(0.006, 0.018, 8).rotateX(-PI / 2), SKIN, core, '꼬리');
  tail.position.set(0, 0.02, -0.066);

  hooks.lie = 0.045;
  hooks.topY = TOP;
  hooks.sweatAt = [0.04, 0.08, 0.04];
  hooks.breath = 1.6;
  const pebble = new THREE.DodecahedronGeometry(0.006);
  hooks.hitFx = () => C.chips(pebble, [ROCK], shell, 0.03, 4, 0.3);
  hooks.dieFx = () => C.chips(pebble, [ROCK, MOSS], shell, 0.03, 8, 0.3);

  hooks.pose = (P, { state, u, t, once }) => {
    P.hide = 0; P.step = 0; P.peek = 0; P.head = 0; // 쏙 숨은 정도 · 걸음 · 빼꼼 · 머리 내밀기
    if (state === 'idle') { P.head = 0.15 * Math.sin(t * 0.8); return false; }
    if (state === 'walk') {
      P.step = u * 1.1;
      P.rz = Math.sin(P.step * PI * 2) * 0.03;
      P.head = 0.2 + 0.1 * Math.sin(P.step * PI * 2);
      return true;
    }
    if (state === 'rock') {
      // 쏙 → 바위처럼 가만 → 실눈으로 빼꼼 두리번 → 다시 쏙 → 쑥 나옴
      P.hide = smooth(seg(u, 0.05, 0.35)) * (1 - smooth(seg(u, 2.6, 3.0)));
      if (u > 1.2 && u < 2.2) { P.peek = Math.sin(seg(u, 1.2, 2.2) * PI); P.eyes = 'squint'; P.ry = 0.25 * Math.sin((u - 1.2) * 6) * P.peek; }
      return true;
    }
    if (state === 'attack') {
      const hide = smooth(seg(u, 0, 0.25));
      const go = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.2));
      P.hide = hide * (1 - smooth(seg(u, 0.9, 1.2)));
      P.z = lerp(-0.012 * hide, 0.07, go * go) * (1 - back);
      P.rx = 0.12 * Math.sin(go * PI);
      if (once('thud', 0.47)) C.puffs(core, 0.0, 5, { size: 0.9, spread: 0.03, rise: 0.03 });
      if (u >= 0.47 && u < 0.8) { const w = wobble(u - 0.47, 7, 22); P.sy = 1 - 0.15 * w; P.sxz = 1 + 0.08 * w; }
      if (u > 1.2) { P.eyes = 'angry'; P.mouth = 'grit'; }
      return true;
    }
    if (state === 'skill') {
      // 바위 구르기: 머리·다리를 쏙 넣음 → 제자리에서 들썩들썩 힘 모으기 (뒤로 살짝 젖힘) → 1.0초에 앞으로 데굴데굴 두 바퀴 (흙먼지) → 멈춰 휘청 → 머리·다리 꺼냄
      // 앞으로 나아가는 건 게임 쪽이 몬스터 자리를 옮긴다 (여기서는 제자리에서 구르기만)
      const HIT = 1.0, ROLL = 0.65;
      P.hide = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, HIT + ROLL + 0.45, HIT + ROLL + 0.85)));
      const charge = smooth(seg(u, 0.3, 0.5)) * (u < HIT ? 1 : 0);
      const wind = smooth(seg(u, 0.3, HIT - 0.1)) * (1 - smooth(seg(u, HIT - 0.05, HIT + 0.08)));
      P.y = Math.abs(Math.sin(u * 22)) * 0.004 * charge; // 쿵쿵 들썩
      P.rz = Math.sin(u * 37) * 0.03 * charge;
      const r = seg(u, HIT, HIT + ROLL);
      const roll = PI * 4 * (1 - (1 - r) * (1 - r)); // 닿는 순간 가장 빠르게 굴러 나가 점점 느려짐
      P.rx = -0.18 * wind + (r < 1 ? roll : 0);
      if (u >= HIT + ROLL) P.rx = 0.12 * bounce(u - HIT - ROLL, 5, 18); // 멈추며 앞뒤로 휘청
      if (r > 0 && r < 1) {
        // 구르는 축을 몸 가운데로: 바닥 기준 기울기를 가운데 기준으로 옮기고, 등딱지 끝이 땅에 묻히지 않게 띄움
        const s = Math.sin(roll), c = Math.cos(roll);
        P.y += MID * (1 - c) + (HALF - MID) * Math.abs(s);
        P.z += -MID * s;
      }
      if (once('roll', HIT)) C.puffs(core, 0.0, 6, { size: 1, spread: 0.04, rise: 0.03 });
      for (const k of [0.2, 0.4]) if (once('dust' + k, HIT + k)) C.puffs(core, 0.0, 3, { size: 0.7, spread: 0.03, rise: 0.02 });
      if (once('stop', HIT + ROLL)) C.chips(pebble, [ROCK], shell, 0.0, 3, 0.25);
      if (u < HIT + ROLL) P.eyes = 'angry';
      else if (u < HIT + ROLL + 0.7) { P.eyes = 'dizzy'; P.mouth = 'wavy'; }
      return true;
    }
    if (state === 'hit') P.hide = 0.6 * Math.exp(-3 * u);
    return false;
  };

  hooks.apply = (P) => {
    const out = 1 - P.hide + 0.35 * P.peek;
    neck.position.z = lerp(0.03, 0.056 + 0.01 * P.head, Math.min(1, out));
    neck.scale.setScalar(Math.max(0.05, Math.min(1, out)));
    neck.rotation.z = 0.5 * P.limp;
    for (const g of legs) {
      const [sx, sz] = g.userData.s;
      const k = P.step ? Math.sin(P.step * PI * 2 + (sx * sz > 0 ? 0 : PI)) : 0;
      g.position.set(g.userData.home.x * (1 - 0.3 * P.hide), g.userData.home.y + Math.max(0, k) * 0.006, g.userData.home.z + k * 0.006);
      g.scale.setScalar(Math.max(0.05, 1 - P.hide));
    }
    tail.scale.setScalar(Math.max(0.05, 1 - P.hide));
    tail.rotation.y = 0.4 * Math.sin(P.step * PI * 2);
  };

  return C.api;
}
