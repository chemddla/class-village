// 스포이트 땃쥐: 모래바람 사막 어귀 끝(Lv43~)의 땃쥐. 긴 코가 스포이트(과학실)다 — 주황 고무 꼭지에서 유리관이 뻗고 파란 물이 찰랑
// 잿빛 물방울 몸, 작은 발 넷, 가는 꼬리. 물을 빨면 볼이 파랗게 부풂. 걸을 때 쪼르르
// 특기: 코를 바닥에 박고 물을 쭉 빨아들임 · 공격: 코끝으로 콕콕 (0.47초에 닿음) · 스킬: 고개를 쳐들고 물방울을 톡·톡·톡 (1.0초부터 0.55초마다)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, taperTube, loft, furGeo } from './forestkit.js';
import { MON_SKILLS } from '../../../shared/monskill.js';

export const TTAT_MOTIONS = {
  walk: { label: '걷기 (쪼르르)', loop: true },
  sip: { label: '물 빨아들이기', dur: 2.6 },
  attack: { label: '공격 (코끝 콕)', dur: 1.4 },
  skill: { label: '스킬 (똑 똑 똑)', dur: 2.9 }, // 쏘는 순간 0.35 · 0.9 · 1.45초 → 하나마다 0.65초 뒤 떨어짐 (첫 방울이 닿는 순간 1.0초)
};

const TOP = 0.098;

export function createTtat({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '스포이트 땃쥐', motions: TTAT_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0018 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const FUR = mat('#8f8398', 0.9), LIGHT = mat('#f4ecf2', 0.95), PINK = mat('#f3b3b8', 0.85), RUBBER = mat('#f08a3c', 0.55), WATER = mat('#4fb4ee', 0.25), CHEEK = mat('#8ed3f5', 0.6);
  const GLASS = new THREE.MeshStandardMaterial({ color: '#e4f6ff', roughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false });
  const TIP = mat('#bfe4f2', 0.2);
  const SHINE = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 });
  const cF = new THREE.Color('#8f8398'), cL = new THREE.Color('#f4ecf2'), cP = new THREE.Color('#f3b3b8');
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸: 엉덩이가 통통하고 머리 쪽으로 이어지는 물방울 한 덩어리, 배는 밝은 털
  add(loft([
    { z: -0.047, w: 0.004, ht: 0.004, hb: 0.004, y: 0.03 }, { z: -0.041, w: 0.019, ht: 0.018, hb: 0.016, y: 0.03 }, { z: -0.026, w: 0.03, ht: 0.03, hb: 0.022, y: 0.031 },
    { z: -0.004, w: 0.031, ht: 0.033, hb: 0.0225, y: 0.032 }, { z: 0.016, w: 0.028, ht: 0.031, hb: 0.02, y: 0.036 }, { z: 0.026, w: 0.02, ht: 0.022, hb: 0.016, y: 0.04 },
  ], (c, sy) => c.copy(cF).lerp(cL, 1 - ss(sy, -0.62, -0.32)), { n: 2.1 }), PAINT, core, '몸');

  // 머리 (숙이고 쳐듦): 둥근 얼굴 + 귀 + 볼 + 스포이트 코
  const head = new THREE.Group();
  head.position.set(0, 0.05, 0.022);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.004, 0.006], r: [0.0285, 0.0265, 0.026] };
  {
    const g = sph(1, 32, 22).scale(...HEAD.r), p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { c.copy(cF).lerp(cL, ss(-p.getY(i), 0.004, 0.012)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    add(g.translate(...HEAD.c), PAINT, head, '머리');
  }
  C.makeFace(HEAD, { eye: 0.0195, gap: 0.0165, y: 0.0125, mouthY: -0.0135, mouthW: 0.0085, blush: null });
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.019, 0.025, -0.002);
    e.rotation.set(0.1, s * 0.35, -s * 0.45);
    head.add(e);
    add(sph(1, 20, 14).scale(0.0105, 0.0115, 0.0036), FUR, e, '귀');
    add(sph(1, 16, 10).scale(0.0074, 0.0084, 0.002).translate(0, -0.0003, 0.0028), PINK, e, '귀속', 0);
  }
  const cheeks = [-1, 1].map((s) => { const m = add(sph(0.0088, 18, 12), CHEEK, head, '볼', 0.0014); m.position.set(s * 0.0215, -0.0065, 0.0165); return m; });

  // 스포이트 코: 고무 꼭지(누르면 오므라듦) → 유리관 → 뾰족한 유리 끝. 파란 물이 관 안에서 오르내림
  const spout = new THREE.Group();
  spout.position.set(0, -0.0005, 0.03);
  spout.rotation.x = 0.1;
  head.add(spout);
  const bulb = new THREE.Group();
  spout.add(bulb);
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 20).rotateX(PI / 2);
  add(lathe([[0.0001, -0.007], [0.0075, -0.006], [0.0104, -0.0005], [0.0098, 0.005], [0.0072, 0.0085], [0.0068, 0.0105]]), RUBBER, bulb, '고무 꼭지');
  add(new THREE.TorusGeometry(0.0074, 0.0019, 8, 20).translate(0, 0, 0.0108), RUBBER, spout, '고무 테', 0.0012);
  const water = add(lathe([[0.0001, 0], [0.0039, 0], [0.0039, 0.024], [0.0014, 0.034], [0.0001, 0.034]]), WATER, spout, '물', 0);
  water.position.z = 0.0115;
  const glass = add(lathe([[0.0056, 0.011], [0.0056, 0.0355], [0.003, 0.0445]]), GLASS, spout, '유리관', 0);
  add(lathe([[0.0001, 0.0425], [0.0034, 0.043], [0.0026, 0.0475], [0.0022, 0.052], [0.0001, 0.0528]]), TIP, spout, '유리 끝', 0.0012); // 맑은 유리만으로는 모래에 묻혀 코끝이 안 보인다
  glass.renderOrder = 3;
  glass.castShadow = false;
  for (const z of [0.018, 0.0245, 0.031]) add(new THREE.TorusGeometry(0.0057, 0.00055, 6, 18).translate(0, 0, z), LIGHT, spout, '눈금', 0); // 스포이트 눈금
  const gleam = add(new THREE.BoxGeometry(0.0012, 0.0004, 0.02).translate(0.002, 0.0054, 0.023), SHINE, spout, '반짝', 0);
  gleam.renderOrder = 4;
  const tipAt = new THREE.Object3D();
  tipAt.position.z = 0.053;
  spout.add(tipAt);
  const dropGeo = sph(1, 14, 10).scale(0.0052, 0.0052, 0.0052);
  const hang = add(dropGeo, WATER, tipAt, '맺힌 방울', 0.001);

  // 발 넷 · 꼬리
  const feet = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
    const g = new THREE.Group();
    g.position.set(s * (f > 0 ? 0.0165 : 0.02), 0.012, f > 0 ? 0.014 : -0.022);
    core.add(g);
    add(sph(1, 14, 10).scale(0.0068, 0.0082, 0.0068), FUR, g, '다리', 0.0014);
    add(sph(1, 14, 10).scale(0.0066, 0.0044, 0.0102).translate(0, -0.0078, 0.0036), PINK, g, '발', 0.0014);
    return { g, y: 0.012, ph: (s > 0) === (f > 0) ? 0 : PI };
  });
  const tail = new THREE.Group();
  tail.position.set(0, 0.026, -0.044);
  core.add(tail);
  add(taperTube([[0, 0, 0.004], [0.002, -0.004, -0.012], [0, -0.009, -0.027], [-0.004, -0.006, -0.042], [0, 0.004, -0.054]], (t) => 0.0036 * (1 - 0.72 * t), (c) => c.copy(cP), { n: 22, seg: 10, cap: true }), PAINT, tail, '꼬리', 0.0014);

  hooks.lie = 0.03;
  hooks.back = 0.012;
  hooks.topY = 0.1;
  hooks.bangX = 0;
  hooks.markZ = 0.02;
  hooks.angerX = -0.04;
  hooks.sweatAt = [0.03, 0.075, 0.03];
  hooks.dust = 'sand';
  hooks.breath = 3.6;
  const fur = furGeo(0.0072);
  hooks.hitFx = () => C.chips(fur, [FUR, LIGHT], core, 0.045, 4);
  hooks.dieFx = () => { C.chips(fur, [FUR, LIGHT], core, 0.04, 5); C.chips(dropGeo, [WATER], core, 0.05, 5); };
  const drip = (speed, up) => {
    const f = C.forward();
    C.fall(dropGeo, WATER, C.at(tipAt, 0, 0, 0), new THREE.Vector3(f.x * speed, up, f.z * speed), { outline: false, life: 0.9, spin: 0 });
  };

  // P 에 더하는 것: hx 고개 (- 위) · hy · full 관에 찬 물 (0~1) · squeeze 꼭지 누름 · cheek 볼 부풂 · drop 코끝에 맺힌 방울 · step 걸음 · tw 꼬리
  const E = MON_SKILLS.ttat.every;
  let ph = 0;
  const G = C.walker(0.05);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hx: 0, hy: 0, full: 0.55 + 0.06 * Math.sin(t * 2.2), squeeze: 0, cheek: 0.72, drop: 0, step: ph, gait: 0, tw: 0.2 * Math.sin(t * 2) });
    if (state === 'idle') { // 코를 킁킁, 코끝에 방울이 맺혔다 똑
      const c = t % 4;
      P.hx = 0.06 * Math.sin(t * 9) * Math.sin(PI * seg(c, 0.4, 1.4));
      P.hy = 0.4 * Math.sin(PI * 2 * seg(c, 1.6, 3.2));
      P.drop = smooth(seg(c, 2.4, 3.5)) * (1 - seg(c, 3.6, 3.68));
      return false;
    }
    if (state === 'walk') {
      ph += dt * 5 * G.rate;
      P.step = ph;
      P.gait = G.amp;
      P.y = Math.abs(Math.sin(P.step * PI)) * 0.0025;
      P.rz = Math.sin(P.step * PI) * 0.035;
      P.hx = 0.04 * Math.sin(P.step * PI * 2);
      P.tw = 0.35 * Math.sin(u * 9);
      return true;
    }
    if (state === 'sip') { // 코끝을 바닥에 대고 꼭지를 눌렀다 놓아 쭉 → 볼이 부풀고 뿌듯
      const d = smooth(seg(u, 0.1, 0.45)) * (1 - smooth(seg(u, 1.6, 1.95)));
      P.hx = 0.5 * d;
      P.rx = 0.1 * d;
      P.squeeze = 0.5 * Math.sin(PI * seg(u, 0.45, 0.75));
      const s = smooth(seg(u, 0.7, 1.5)), out = smooth(seg(u, 2.1, 2.5));
      P.full = 0.3 + 0.7 * s - 0.45 * s * out;
      P.cheek = 0.72 + 0.75 * s * (1 - out);
      if (u > 1.9) { P.eyes = 'happy'; P.hx = -0.12 * Math.sin(PI * seg(u, 1.9, 2.5)); }
      return true;
    }
    if (state === 'attack') { // 고개를 젖혔다가 코끝으로 콕 (0.47초)
      const wind = smooth(seg(u, 0, 0.3)) * (1 - seg(u, 0.3, 0.42)), hit = smooth(seg(u, 0.33, 0.47)) * (1 - smooth(seg(u, 0.62, 1.0)));
      P.hx = -0.5 * wind + 0.18 * hit;
      P.z = -0.012 * wind + 0.045 * hit;
      P.y = 0.01 * Math.sin(PI * seg(u, 0.3, 0.52));
      P.squeeze = 0.35 * hit;
      P.eyes = 'angry';
      P.mouth = 'frown';
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      if (once('d', 0.47)) for (let i = 0; i < 3; i++) drip(0.16 + 0.05 * i, 0.12 + 0.05 * i);
      return true;
    }
    if (state === 'skill') { // 볼을 빵빵하게 부풀리며 고개를 쳐듦 → 꼭지를 꾹꾹꾹 눌러 물방울을 하늘로 셋 → 휴
      const up = smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, 0.35 + 2 * E + 0.35, 0.35 + 2 * E + 0.7)));
      const puff = [0, 1, 2].reduce((a, k) => a + Math.sin(PI * seg(u, 0.27 + k * E, 0.47 + k * E)), 0);
      P.hx = -0.75 * up - 0.12 * puff;
      P.rx = -0.1 * up;
      P.squeeze = 0.55 * puff;
      const n = [0, 1, 2].filter((k) => u >= 0.35 + k * E).length;
      P.full = 1 - 0.28 * [0, 1, 2].reduce((a, k) => a + seg(u, 0.33 + k * E, 0.45 + k * E), 0);
      P.cheek = 0.72 + (0.75 - 0.25 * n) * up;
      P.sy *= 1 - 0.07 * puff;
      for (const k of [0, 1, 2]) if (once(`s${k}`, 0.35 + k * E)) drip(0.42, 1.0);
      P.eyes = u < 1.9 ? 'angry' : 'closed';
      P.mouth = u < 1.9 ? 'frown' : 'o';
      return true;
    }
    if (state === 'notice') P.hx = -0.2;
    return false;
  };
  hooks.apply = (P) => {
    head.rotation.set(P.hx, P.hy, 0);
    bulb.scale.set(1 - 0.35 * P.squeeze, 1 - 0.35 * P.squeeze, 1 + 0.1 * P.squeeze);
    water.scale.z = Math.max(0.05, P.full);
    water.position.z = 0.0115 + 0.034 * (1 - P.full); // 물은 관 끝쪽에 모임
    for (const m of cheeks) m.scale.setScalar(P.cheek);
    hang.scale.setScalar(Math.max(0.001, P.drop));
    hang.position.y = -0.004 * P.drop;
    tail.rotation.set(0.35 * P.limp, P.tw, 0);
    for (const f of feet) {
      const a = Math.sin(P.step * PI + f.ph) * P.gait;
      f.g.rotation.x = 0.55 * a + 0.5 * P.limp;
      f.g.position.y = f.y + Math.max(0, -Math.cos(P.step * PI + f.ph)) * 0.004 * P.gait; // 발은 앞으로 옮길 때 든다
    }
  };
  return C.api;
}
