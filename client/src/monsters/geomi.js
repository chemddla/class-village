// 테이프 거미: 안개 늪 안개 수렁(Lv35~)의 투명 테이프 거미(학용품). 몸통이 둥근 테이프 한 통 (반투명 테이프 고리 + 하늘색 가운데 심),
// 가운데 심에 얼굴, 둘레에 가늘고 마디 꺾인 다리 여덟. 늘 둘이 함께 다닌다
// 특기: 엉덩이에서 테이프를 쭉 뽑아 빙글 감기 · 공격: 앞다리 둘을 쳐들었다가 콱 내리찍기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble } from './forestkit.js';

export const GEOMI_MOTIONS = {
  walk: { label: '걷기 (사사삭)', loop: true },
  spin: { label: '테이프 칭칭', dur: 2.6 },
  attack: { label: '공격 (앞다리 콱)', dur: 1.4 },
};

const TOP = 0.11;
const MID = 0.05; // 테이프 통 가운데 높이
const HUB = { c: [0, 0, 0], r: [0.022, 0.022, 0.012] };

export function createGeomi({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '테이프 거미', motions: GEOMI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const TAPE = mat('#e8dcae', 0.2);
  const CORE = mat('#8ec9e8', 0.5);
  const LEG = mat('#4a4a58', 0.6);
  const SHEEN = new THREE.MeshStandardMaterial({ color: '#fff8e0', roughness: 0.1, transparent: true, opacity: 0.55 });

  // 테이프 통: 세워진 고리 (앞을 봄) + 가운데 심
  const roll = new THREE.Group();
  roll.position.y = MID;
  core.add(roll);
  add(new THREE.TorusGeometry(0.034, 0.014, 14, 30).scale(1, 1, 1.4), TAPE, roll, '테이프');
  const sheen = add(new THREE.TorusGeometry(0.0345, 0.0145, 10, 30, PI * 0.8).scale(1, 1, 1.45), SHEEN, roll, '반짝', 0);
  sheen.rotation.z = 0.5;
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.022, 24).rotateX(PI / 2), CORE, roll, '심');
  C.makeFace({ parent: roll, ...HUB }, { eye: 0.014, gap: 0.0085, y: 0.004, mouthY: -0.008, mouthW: 0.009, blush: [0.013, -0.003, 0.007] });
  // 뽑혀 나온 테이프 끝 (특기 때 길어짐)
  const strip = add(new THREE.PlaneGeometry(0.02, 1).translate(0, -0.5, 0), SHEEN, roll, '테이프 끝', 0);
  strip.material = SHEEN.clone();
  strip.material.side = THREE.DoubleSide;
  strip.position.set(0, -0.046, -0.01);
  // 다리 여덟: 통 옆에서 바깥·위로 올라갔다가 무릎에서 꺾여 땅을 짚음
  const legs = [];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.016, MID - 0.01, 0.018 - k * 0.012);
      hip.rotation.y = s * (PI / 2 - 0.55 + k * 0.37);
      core.add(hip);
      const thigh = new THREE.Group();
      hip.add(thigh);
      thigh.rotation.x = -0.75;
      add(new THREE.CylinderGeometry(0.0022, 0.0026, 0.05, 6).rotateX(PI / 2).translate(0, 0, 0.025), LEG, thigh, '다리', 0.001);
      const knee = new THREE.Group();
      knee.position.z = 0.05;
      thigh.add(knee);
      knee.rotation.x = 1.75;
      add(new THREE.CylinderGeometry(0.0016, 0.0022, 0.066, 6).rotateX(PI / 2).translate(0, 0, 0.033), LEG, knee, '다리', 0.001);
      legs.push({ hip, thigh, s, k, base: hip.rotation.y });
    }
  }

  hooks.lie = 0.04;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.09, 0.02];
  hooks.breath = 3.0;
  const bit = new THREE.PlaneGeometry(0.012, 0.005);
  hooks.hitFx = () => C.chips(bit, [TAPE], roll, 0, 4, 0.3);
  hooks.dieFx = () => C.chips(bit, [TAPE, CORE], roll, 0, 8, 0.3);

  hooks.pose = (P, { state, u, t, once }) => {
    P.step = 0; P.raise = 0; P.spin = 0; P.strip = 0.2; // 걸음 · 앞다리 쳐들기 · 통 돌리기 · 테이프 길이
    if (state === 'idle') { P.tap = Math.sin(t * 6) > 0.7 ? 1 : 0; return false; }
    if (state === 'walk') {
      P.step = u * 4;
      P.y = Math.abs(Math.sin(P.step * PI)) * 0.003;
      return true;
    }
    if (state === 'spin') {
      // 테이프를 쭉 뽑으며 통이 빙글빙글 → 끊고 뿌듯
      const g = seg(u, 0.2, 2.0);
      P.spin = PI * 4 * smooth(g);
      P.strip = 0.2 + 0.6 * Math.sin(g * PI);
      P.ry = 0.3 * Math.sin(g * PI * 4);
      if (once('cut', 2.0)) C.chips(bit, [TAPE], roll, -0.03, 3, 0.25);
      if (u > 2.0) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') {
      const up = smooth(seg(u, 0, 0.3));
      const down = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.75, 1.1));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.raise = (up * (1 - down) - 0.3 * smooth(down)) * (1 - back);
      P.rx = (-0.2 * up * (1 - down) + 0.15 * smooth(down)) * (1 - back);
      P.z = 0.02 * smooth(down) * (1 - back);
      if (once('stab', 0.47)) C.puffs(core, 0.0, 3, { size: 0.6, spread: 0.02, rise: 0.02 });
      if (u >= 0.47 && u < 0.7) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.12 * w; }
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    roll.rotation.z = P.spin;
    strip.scale.y = Math.max(0.01, P.strip * 0.08);
    for (const L of legs) {
      const phase = (L.k % 2 === 0) === (L.s > 0) ? 0 : PI;
      const lift = P.step ? Math.max(0, Math.sin(P.step * PI + phase)) : 0;
      const front = L.k === 0;
      L.thigh.rotation.x = -0.75 - 0.25 * lift - (front ? 1.1 * P.raise + 0.3 * (P.tap ?? 0) : 0) + 0.5 * P.limp;
      L.hip.rotation.y = L.base + L.s * 0.12 * (P.step ? Math.sin(P.step * PI + phase) : 0);
    }
  };

  return C.api;
}
