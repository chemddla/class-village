// 소금쟁이: 안개 늪 갈대 어귀(Lv20~)의 물 위를 걷는 벌레. 가늘고 긴 몸, 큰 눈, 옆으로 쫙 벌린 긴 다리 여섯 (발끝마다 물 위 동그란 자국)
// 걸을 때 긴 가운뎃다리로 노 젓듯 쭉쭉 미끄러진다. 특기: 제자리에서 빙그르르 미끄럼 · 공격: 뒤로 웅크렸다 쭉 미끄러져 박치기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const SOMGEUM_MOTIONS = {
  walk: { label: '걷기 (쭉쭉 미끄럼)', loop: true },
  skate: { label: '빙그르르 미끄럼', dur: 2.6 },
  attack: { label: '공격 (쭉 미끄러져 박치기)', dur: 1.4 },
};

const TOP = 0.06;
const H = 0.026; // 몸 높이 (다리로 물 위에 떠 있음)
const HEAD = { c: [0, H + 0.006, 0.03], r: [0.016, 0.015, 0.016] };

export function createSomgeum({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '소금쟁이', motions: SOMGEUM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const BODY = mat('#5a4636', 0.6);
  const BELLY = mat('#c9b79a', 0.8);
  const LEG = mat('#3e3028', 0.6);
  const RING = mat('#bfe6f2', 0.2);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸: 앞뒤로 긴 타원 둘 (가슴·배) + 머리
  add(sph(1, 18, 12).scale(0.013, 0.01, 0.03).translate(0, H, -0.012), BODY, core, '배');
  add(sph(1, 16, 12).scale(0.012, 0.006, 0.022).translate(0, H - 0.005, -0.01), BELLY, core, '배 밑');
  add(sph(1, 16, 12).scale(0.014, 0.011, 0.018).translate(0, H + 0.002, 0.012), BODY, core, '가슴');
  add(sph(1, 20, 14).scale(...HEAD.r).translate(...HEAD.c), BODY, core, '머리');
  const HEAD_SHAPE = { parent: core, ...HEAD };
  C.makeFace(HEAD_SHAPE, { eye: 0.017, gap: 0.0085, y: H + 0.01, mouthY: H + 0.0, mouthW: 0.008, blush: [0.011, H + 0.002, 0.008], sclera: 1.15 });
  for (const s of [-1, 1]) { // 더듬이
    const a = add(new THREE.CylinderGeometry(0.0012, 0.0015, 0.026, 5).translate(0, 0.013, 0), LEG, core, '더듬이', 0.001);
    a.position.set(s * 0.006, H + 0.016, 0.04);
    a.rotation.set(0.9, 0, -s * 0.4);
  }
  // 다리 여섯: 앞다리 짧게 · 가운뎃다리 아주 길게(노) · 뒷다리 길게. 다리마다 무릎에서 꺾여 발끝이 물에 닿는다
  const LEGS = [[0.012, 0.024, 0.5, 0.032], [0.0, -0.002, 1.25, 0.075], [-0.012, -0.02, 2.4, 0.065]]; // [붙는 z, -, 벌린 각, 길이]
  const legs = [];
  for (const [z0, , ang, len] of LEGS) {
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.01, H, z0);
      hip.rotation.y = s * ang;
      core.add(hip);
      const up = len * 0.35;
      const thigh = add(new THREE.CylinderGeometry(0.0016, 0.0019, up, 5).rotateX(PI / 2).translate(0, 0, up / 2), LEG, hip, '다리', 0.001);
      thigh.rotation.x = -0.7; // 위로 들려 무릎이 몸보다 높다
      const knee = new THREE.Group();
      knee.position.set(0, Math.sin(0.7) * up, Math.cos(0.7) * up);
      hip.add(knee);
      const lo = len * 0.65;
      const shin = add(new THREE.CylinderGeometry(0.0012, 0.0016, lo, 5).rotateX(PI / 2).translate(0, 0, lo / 2), LEG, knee, '다리', 0.001);
      const drop = Math.asin(Math.min(1, (H + Math.sin(0.7) * up) / lo));
      shin.rotation.x = drop;
      const foot = add(new THREE.TorusGeometry(0.006, 0.0012, 5, 14).rotateX(PI / 2), RING, hip, '물자국', 0);
      const reach = Math.cos(0.7) * up + Math.cos(drop) * lo;
      foot.position.set(0, -H + 0.0015, reach);
      legs.push({ hip, s, base: s * ang, foot, mid: ang > 1 && ang < 2 });
    }
  }

  hooks.lie = 0.02;
  hooks.topY = TOP;
  hooks.sweatAt = [0.02, 0.05, 0.03];
  hooks.breath = 3;
  const drop = mat('#bfe8ff', 0.2);
  const dropGeo = sph(0.003, 8, 6);
  hooks.hitFx = () => C.chips(dropGeo, [drop], core, 0.01, 5); // 물방울
  hooks.dieFx = () => C.chips(dropGeo, [drop, BODY], core, 0.02, 7);

  hooks.pose = (P, { state, u, t, once }) => {
    P.row = 0; P.ring = 1; // 가운뎃다리 노 젓기 (−1 앞 · 1 뒤) · 물자국 크기
    if (state === 'idle') {
      // 다리를 살짝 들썩, 물자국이 퍼졌다 줄었다
      P.ring = 1 + 0.25 * Math.sin(t * 2.2);
      P.y = 0.0015 * Math.sin(t * 2.2);
      return false;
    }
    if (state === 'walk') {
      // 쭉 젓고(빠르게 뒤로) 미끄러지는 동안 천천히 다시 앞으로
      const f = (u * 1.4) % 1;
      P.row = f < 0.25 ? lerp(-1, 1, smooth(f / 0.25)) : lerp(1, -1, (f - 0.25) / 0.75);
      P.z = f < 0.25 ? 0.004 * smooth(f / 0.25) : 0.004;
      P.ring = 1 + 0.6 * (f < 0.3 ? f / 0.3 : 1 - (f - 0.3) / 0.7);
      P.rx = -0.05 * (f < 0.25 ? 1 : 0);
      return true;
    }
    if (state === 'skate') {
      // 쭉 저어 제자리에서 빙그르르 두 바퀴 → 멈추며 뿌듯
      const r = seg(u, 0.2, 2.0);
      P.ry = PI * 4 * smooth(r);
      P.row = Math.sin(r * PI * 8);
      P.ring = 1 + 0.8 * Math.sin(r * PI);
      if (u > 2.0) { const w = wobble(u - 2.0, 6, 18); P.rz = 0.15 * w; P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') {
      // 뒤로 웅크림 → 쭉 미끄러져 박치기(0.47초에 닿음) → 튕겨 돌아옴
      const crouch = smooth(seg(u, 0, 0.27));
      const go = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.7, 1.1));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.z = lerp(lerp(-0.012 * crouch, 0.08, go * go), 0, back);
      P.row = u < 0.27 ? -crouch : u < 0.47 ? 1 : lerp(1, 0, back);
      P.rx = -0.12 * crouch * (1 - go) + 0.1 * Math.sin(go * PI);
      P.ring = 1 + 1.2 * go * (1 - back);
      if (once('bump', 0.47)) C.chips(dropGeo, [drop], core, 0.005, 7, 0.4);
      if (u >= 0.47 && u < 0.7) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.18 * w; P.sxz = 1 + 0.1 * w; }
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    for (const L of legs) {
      L.hip.rotation.y = L.base + (L.mid ? L.s * 0.45 * P.row : 0);
      L.hip.rotation.z = L.s * 0.6 * P.limp;
      L.foot.scale.setScalar(P.ring * (1 - 0.8 * P.limp));
    }
  };

  return C.api;
}
