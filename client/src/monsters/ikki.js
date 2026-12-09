// 이끼 나무자: 깊은 숲 이끼 골짜기(Lv26~)에 사는 오래된 나무 자. 눈금 위로 이끼가 소복이 끼었고, 한쪽 끝으로 서서 콩콩 뛴다
// 특기: 앞으로 쿵 누워 땅을 재 보고(끙끙) 다시 벌떡 · 공격: 몸을 뒤로 젖혔다가 앞으로 휙 내리침 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const IKKI_MOTIONS = {
  walk: { label: '걷기 (콩콩)', loop: true },
  measure: { label: '땅 재 보기', dur: 2.4 },
  attack: { label: '공격 (휙 내리치기)', dur: 1.5 },
};

const W = 0.036, H = 0.15, D = 0.011; // 자 너비·길이·두께
const TOP = H;

export function createIkki({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '이끼 나무자', motions: IKKI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const WOOD = mat('#e0b878', 0.85);
  const INKM = mat('#5a3e26', 0.7);
  const MOSS = mat('#6f9a3a', 1);
  const MOSS2 = mat('#8db84a', 1);
  const FOOT = mat('#b98a50', 0.9);

  add(new RoundedBoxGeometry(W, H, D, 3, 0.004).translate(0, H / 2 + 0.006, 0), WOOD, core, '몸');
  // 눈금: 왼쪽 가장자리를 따라 (5칸마다 길게) · 앞뒤 둘 다
  const ticks = [];
  for (let i = 1; i < 15; i++) {
    const len = i % 5 ? 0.006 : 0.011;
    for (const s of [1, -1]) ticks.push(new THREE.BoxGeometry(len, 0.0012, 0.0008).translate(-W / 2 + len / 2 + 0.002, 0.006 + i * 0.0098, s * (D / 2 + 0.0003)));
  }
  add(mergeGeometries(ticks), INKM, core, '눈금').userData.noOutline = true;
  // 이끼: 꼭대기에 소복이, 몸 곳곳에 몽글몽글
  const mossBits = [[0, H + 0.006, 0, 0.012], [-0.012, H + 0.003, 0.002, 0.009], [0.013, H + 0.002, -0.002, 0.0095], [0.006, H + 0.012, 0.001, 0.008],
    [0.016, 0.1, D / 2, 0.007], [0.014, 0.09, D / 2 + 0.001, 0.005], [-0.015, 0.04, -D / 2, 0.008], [0.01, 0.03, D / 2, 0.006], [-0.006, 0.12, -D / 2, 0.007]];
  mossBits.forEach(([x, y, z, r], i) => {
    const o = add(new THREE.SphereGeometry(r, 12, 9).scale(1, 0.75, 1), i % 2 ? MOSS2 : MOSS, core, '이끼');
    o.position.set(x, y, z);
  });
  const sprout = new THREE.Group(); // 꼭대기 새싹 (흔들흔들)
  sprout.position.set(0.004, H + 0.014, 0);
  core.add(sprout);
  add(new THREE.CylinderGeometry(0.0012, 0.0015, 0.014, 6).translate(0, 0.007, 0), MOSS, sprout, '새싹줄기');
  for (const s of [-1, 1]) {
    const leaf = add(new THREE.SphereGeometry(1, 10, 6).scale(0.007, 0.0025, 0.004), MOSS2, sprout, '새싹잎');
    leaf.position.set(s * 0.006, 0.014, 0);
    leaf.rotation.z = s * 0.4;
  }
  for (const s of [-1, 1]) { // 짧은 다리 둘
    const f = add(new THREE.SphereGeometry(1, 10, 8).scale(0.008, 0.006, 0.009), FOOT, core, '발');
    f.position.set(s * 0.011, 0.005, 0.002);
  }
  // 얼굴: 앞면 위쪽 (평평한 면이라 아주 큰 타원으로 흉내)
  const BIG = 5;
  const FACE = { parent: core, c: [0.004, 0.11, D / 2 - BIG], r: [BIG, BIG, BIG] };
  C.makeFace(FACE, { eye: 0.017, gap: 0.009, y: 0.112, mouthY: 0.099, mouthW: 0.011, blush: [0.0135, 0.103, 0.009] });

  hooks.lie = W / 2;
  hooks.topY = TOP + 0.02;
  hooks.sweatAt = [0.02, 0.12, 0.008];
  const chip = new THREE.BoxGeometry(0.006, 0.003, 0.004);
  const mossBit = new THREE.SphereGeometry(0.004, 6, 5);
  hooks.hitFx = () => { C.chips(mossBit, [MOSS, MOSS2], core, 0.12, 4); C.chips(chip, [WOOD], core, 0.08, 2); };
  hooks.dieFx = () => { C.chips(mossBit, [MOSS, MOSS2], core, 0.08, 6); C.chips(chip, [WOOD], core, 0.06, 4); };
  const thud = (y) => C.puffs(core, y, 4, { size: 0.9, spread: 0.03, rise: 0.02 });

  hooks.pose = (P, { state, u, t, once }) => {
    P.sp = Math.sin(t * 2.2) * 0.2; // 새싹 흔들
    if (state === 'idle') {
      // 꼿꼿이 서서 흔들흔들, 가끔 기지개처럼 쭉
      P.rz = Math.sin(t * 1.1) * 0.05;
      const c = t % 7;
      if (c > 5 && c < 6) { const k = Math.sin(seg(c, 5, 6) * PI); P.sy *= 1 + 0.06 * k; P.sxz *= 1 - 0.03 * k; P.eyes = 'closed'; P.mouth = 'o'; }
      return false;
    }
    if (state === 'walk') {
      // 아래 끝으로 콩콩: 뛸 때마다 좌우로 번갈아 기울어짐
      const ph = u * 2.4;
      const f = ph % 1;
      const side = Math.floor(ph) % 2 ? 1 : -1;
      const air = Math.sin(f * PI);
      P.y = air * 0.016;
      P.rz = side * 0.1 * air;
      P.rx = 0.06;
      const land = f < 0.15 ? 1 - f / 0.15 : 0;
      P.sy *= 1 - 0.08 * land + 0.05 * air;
      P.sp += side * 0.3 * air;
      return true;
    }
    if (state === 'measure') {
      // 앞으로 쿵 누움 → 엎드린 채 끙끙 (눈금으로 재는 중) → 벌떡 → 흔들흔들 뿌듯
      const down = smooth(seg(u, 0.1, 0.5));
      const up = smooth(seg(u, 1.6, 1.95));
      P.rx = (PI / 2) * (down - up) * 0.97;
      P.y = D / 2 * Math.sin(P.rx);
      if (once('thud', 0.5)) thud(0.02);
      if (u > 0.5 && u < 1.6) { P.eyes = 'squint'; P.mouth = 'wavy'; P.sweat = true; P.rz = Math.sin(u * 20) * 0.03; P.sp = Math.sin(u * 14) * 0.5; }
      if (u >= 1.95) { const w = wobble(u - 1.95, 6, 20); P.rz = 0.12 * w; P.eyes = 'happy'; P.mouth = 'smile'; }
      return true;
    }
    if (state === 'attack') {
      // 뒤로 젖혀 힘 모으기 → 앞으로 휙(0.47초에 끝이 땅에 닿음) → 쿵 흙먼지 → 다시 일어섬
      const wind = smooth(seg(u, 0, 0.32));
      const whack = seg(u, 0.32, 0.47);
      const back = smooth(seg(u, 0.75, 1.2));
      P.rx = -0.35 * wind;
      P.eyes = 'angry';
      P.mouth = 'grit';
      if (u >= 0.32) P.rx = lerp(-0.35, 1.3, whack * whack);
      if (u >= 0.47) P.rx = lerp(1.3 + 0.08 * wobble(u - 0.47, 9, 30), 0, back);
      P.y = Math.max(0, D / 2 * Math.sin(P.rx));
      if (once('thud', 0.47)) { const f = C.forward(); for (let i = 0; i < 5; i++) thudAt(f); }
      P.sp = -0.6 * wind + 0.8 * (u > 0.47 && u < 0.9 ? 1 : 0);
      return true;
    }
    return false;
  };
  // 내리친 끝자리 흙먼지
  const dust = mat('#d8c7a4', 1);
  const dustGeo = new THREE.SphereGeometry(0.006, 6, 5);
  function thudAt(f) {
    const p = C.at(core, 0, 0.01, 0).addScaledVector(f, H * 0.9 * (fxParent ? C.root.scale.x : 1));
    C.fall(dustGeo, dust, p, new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.3 + Math.random() * 0.2, (Math.random() - 0.5) * 0.3), { life: 0.8 });
  }

  hooks.apply = (P) => {
    sprout.rotation.z = P.sp;
  };

  return C.api;
}
