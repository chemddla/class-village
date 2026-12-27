// 석상 자칼: 모래바람 사막 잠든 유적(Lv49~)의 검은 돌 자칼. 가만히 있을 때는 받침돌 위에 앉은 석상인 척한다. 늘 둘이 함께
// 받침에서 폴짝 내려와 또각또각. 특기: 앉은 채 돌가루를 톡톡 털고 다시 석상인 척 · 공격: 덤벼 물기 (0.47초에 닿음)
// 스킬: 눈이 번쩍 → 0.8초에 쏜살같이 달려듦 (0.35초) → 돌이 되어 숨 고르기 (직선은 monskill.js, 늑대와 같은 틀)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createCritter, PI, seg, smooth, bounce, lerp, taperTube } from './forestkit.js';

export const JAKAL_MOTIONS = {
  walk: { label: '걷기 (또각또각)', loop: true },
  dust: { label: '돌가루 털기', dur: 2.8 },
  attack: { label: '공격 (덤벼 물기)', dur: 1.4 },
  skill: { label: '스킬 (함께 깨어나기)', dur: 2.5 }, // 0.8초부터 0.35초 달려듦 → 1초 숨 고르기
};
const TOP = 0.15, HIPY = 0.042, HIPZ = -0.03, SIT = 0.78, BASE = 0.018; // SIT: 앉을 때 몸이 서는 각 · BASE: 받침돌 높이

export function createJakal({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '석상 자칼', motions: JAKAL_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0016 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, vertexColors: true });
  const STONE = mat('#474b5e', 0.5), PALE = mat('#9a9db0', 0.7), GOLD = mat('#f0b93a', 0.3), BLUE = mat('#3f8fc4', 0.4), SAND = mat('#e3c088', 0.95), SAND2 = mat('#c99d62', 0.95), INNER = mat('#f0b93a', 0.4), NOSE = mat('#20222c', 0.3);
  const cS = new THREE.Color('#474b5e'), cP = new THREE.Color('#9a9db0'), cG = new THREE.Color('#f0b93a');
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 받침돌 (가만히 있을 때만 땅에서 솟음)
  const plinth = new THREE.Group();
  C.root.add(plinth); // 덤비거나 맞아도 받침돌은 땅에 그대로
  add(new RoundedBoxGeometry(0.072, 0.016, 0.096, 3, 0.0026).translate(0, 0.003, -0.004), SAND, plinth, '받침');
  add(new RoundedBoxGeometry(0.06, 0.008, 0.084, 3, 0.0024).translate(0, 0.0145, -0.004), SAND2, plinth, '받침 위');
  add(new RoundedBoxGeometry(0.0732, 0.003, 0.0972, 2, 0.0012).translate(0, 0.0058, -0.004), GOLD, plinth, '받침 줄', 0);

  const all = new THREE.Group(); // 받침 위로 오르내리는 몸 전체
  core.add(all);
  const trunk = new THREE.Group(); // 엉덩이를 축으로 섰다 앉음
  trunk.position.set(0, HIPY, HIPZ);
  all.add(trunk);
  // 몸통: 날씬한 통 (엉덩이 0 → 가슴 앞), 허리와 가슴에 금줄
  add(taperTube([[0, 0.001, -0.019], [0, 0.004, 0.004], [0, 0.006, 0.03], [0, 0.009, 0.05], [0, 0.012, 0.06]], (t) => (0.0035 + 0.0165 * Math.sin(PI * Math.min(1, t * 0.8 + 0.16)) ** 0.7) * Math.sqrt(Math.max(0.0004, 1 - (1 - Math.min(1, t / 0.16)) ** 2)), (c, t) => c.copy(cS).lerp(cG, t > 0.44 && t < 0.5 ? 1 : 0), { n: 72, seg: 24 }), PAINT, trunk, '몸');
  // 다리
  const mkLeg = (s, front) => {
    const g = new THREE.Group();
    (front ? trunk : all).add(g);
    if (front) g.position.set(s * 0.0125, 0.003, 0.046); else g.position.set(s * 0.0145, HIPY, HIPZ + 0.002);
    add(new THREE.CapsuleGeometry(front ? 0.0064 : 0.0092, front ? 0.014 : 0.011, 4, 12).translate(0, front ? -0.01 : -0.006, 0), STONE, g, '다리');
    const knee = new THREE.Group();
    knee.position.y = front ? -0.021 : -0.019;
    g.add(knee);
    add(new THREE.CapsuleGeometry(0.0052, 0.013, 4, 10).translate(0, -0.0065, 0), STONE, knee, '아랫다리');
    add(new THREE.TorusGeometry(0.0056, 0.0019, 8, 16).rotateX(PI / 2).translate(0, -0.0085, 0), GOLD, knee, '금고리', 0);
    const paw = add(sph(1, 14, 10).scale(0.0076, 0.0052, 0.0105).translate(0, 0, 0.0025), STONE, knee, '발');
    paw.position.y = front ? -0.0205 : -0.0185;
    return { g, knee, paw, front, s, diag: (s > 0) === front ? 0 : 1 };
  };
  const legs = [mkLeg(-1, true), mkLeg(1, true), mkLeg(-1, false), mkLeg(1, false)];
  // 꼬리: 가늘고 길게 늘어짐, 끝은 금빛
  const tail = new THREE.Group();
  tail.position.set(0, 0.006, -0.011);
  trunk.add(tail);
  add(taperTube([[0, 0, 0.002], [0, -0.002, -0.012], [0, -0.012, -0.022], [0, -0.026, -0.026], [0, -0.036, -0.024]], (t) => 0.0032 + 0.0035 * Math.sin(PI * t ** 1.4) * (1 - 0.3 * t), (c, t) => c.copy(cS).lerp(cG, t > 0.8 ? 1 : 0), { n: 32, seg: 12, cap: true }), PAINT, tail, '꼬리', 0.0016);

  // 목: 넓은 금·파랑 목걸이 + 머리
  const neck = new THREE.Group();
  neck.position.set(0, 0.014, 0.053);
  trunk.add(neck);
  add(taperTube([[0, -0.01, -0.006], [0, 0.008, 0.001], [0, 0.026, 0.006]], (t) => lerp(0.0165, 0.0115, t), (c) => c.copy(cS), { n: 12, seg: 16 }), PAINT, neck, '목');
  add(new THREE.TorusGeometry(0.0158, 0.0046, 10, 28).rotateX(PI / 2 - 0.25).translate(0, 0.0035, 0.0005), GOLD, neck, '목걸이', 0.0014);
  add(new THREE.TorusGeometry(0.0145, 0.0036, 10, 28).rotateX(PI / 2 - 0.25).translate(0, 0.0105, 0.0025), BLUE, neck, '목걸이 파랑', 0.0012);
  const head = new THREE.Group();
  head.position.set(0, 0.038, 0.0095);
  neck.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0268, 0.0235, 0.0245] };
  add(paint(sph(1, 34, 24).scale(...HEAD.r), (c, x, y, z) => c.copy(cS).lerp(cP, 0.9 * ss(-y, -0.002, 0.007) * ss(z, -0.004, 0.012)).lerp(cG, Math.exp(-((x / 0.0042) ** 2)) * ss(y, 0.008, 0.0125))), PAINT, head, '머리');
  const MUZ = { parent: head, c: [0, -0.0075, 0.023], r: [0.0115, 0.0088, 0.0205] };
  { const g = sph(1, 22, 16).scale(...MUZ.r), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - 0.32 * ss(p.getZ(i), -0.004, 0.0205))); g.computeVertexNormals(); add(g.translate(...MUZ.c), PALE, head, '주둥이'); }
  const nose = add(sph(1, 14, 10).scale(0.005, 0.0038, 0.004), NOSE, head, '코', 0);
  nose.position.set(0, -0.0045, 0.0425);
  nose.userData.noRed = true; // 화나도 까만 코
  C.makeFace(HEAD, { eye: 0.0225, gap: 0.0145, y: 0.0045, sclera: 0.92, mouthShape: MUZ, mouthY: -0.0125, mouthW: 0.0105, blush: null });
  // 귀: 높고 뾰족, 속은 금빛
  const cone = (w, h, d) => { const sh = new THREE.Shape(); sh.moveTo(-w, 0); sh.quadraticCurveTo(-w * 0.95, h * 0.55, 0, h); sh.quadraticCurveTo(w * 0.95, h * 0.55, w, 0); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: 0.0018, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 10 }); };
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0155, 0.0155, -0.004);
    g.rotation.set(-0.04, s * 0.2, -s * 0.13);
    head.add(g);
    const e = new THREE.Group();
    g.add(e);
    add(cone(0.0092, 0.046, 0.003), STONE, e, '귀');
    add(new THREE.ShapeGeometry((() => { const q = new THREE.Shape(); q.moveTo(-0.0052, 0.006); q.quadraticCurveTo(-0.0048, 0.024, 0, 0.037); q.quadraticCurveTo(0.0048, 0.024, 0.0052, 0.006); q.closePath(); return q; })(), 8).translate(0, 0, 0.0052), INNER, e, '귀속', 0);
    return { e, s };
  });

  hooks.lie = 0.03;
  hooks.back = 0.06;
  hooks.topY = 0.185;
  hooks.bangX = 0;
  hooks.angerX = -0.055;
  hooks.sweatAt = [0.032, 0.115, 0.045];
  hooks.dust = 'stone';
  hooks.breath = 2;
  const chip = new THREE.IcosahedronGeometry(0.0056, 0);
  hooks.hitFx = () => C.chips(chip, [STONE, PALE], core, 0.06, 5);
  hooks.dieFx = () => C.chips(chip, [STONE, GOLD, PALE], core, 0.06, 9);

  // P 에 더하는 것: sit 앉은 정도 · hx·hy·hz 머리 · step·gait 걸음 · fk·hk 앞·뒷다리 · ear 귀 눕힘 · tw 꼬리 · base 받침돌
  let ph = 0, sitK = 1, baseK = 1;
  const G = C.walker(0.3);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    const calm = state === 'idle' || state === 'dust', still = calm;
    sitK += ((still ? 1 : 0) - sitK) * Math.min(1, dt * 9);
    baseK += ((still ? 1 : 0) - baseK) * Math.min(1, dt * 7);
    Object.assign(P, { sit: sitK, base: baseK, hx: 0, hy: 0, hz: 0, step: ph, gait: 0, fk: 0, hk: 0, ear: 0, tw: 0.12 * Math.sin(t * 2.2) });
    if (state === 'idle') { // 석상인 척: 거의 안 움직이다가 가끔 눈만 또르르
      P.sy = 1 + (P.sy - 1) * 0.25; P.sxz = 1 + (P.sxz - 1) * 0.25; P.tw = 0;
      const c = t % 7; P.hy = 0.35 * Math.sin(PI * 2 * seg(c, 4.6, 6.2)); P.ear = 0.35 * Math.sin(PI * seg(c, 3.6, 3.85));
      return false;
    }
    if (state === 'walk') { ph += dt * 2.9 * G.rate; P.gait = G.amp; P.y = Math.abs(Math.sin(ph * PI * 2)) * 0.0026; P.hx = 0.04 * Math.sin(ph * PI * 4); P.tw = 0.2 * Math.sin(ph * PI * 2); return true; }
    if (state === 'dust') { // 몸을 푸르르 → 귀를 탁탁 → 다시 꼿꼿
      const s = smooth(seg(u, 0.3, 0.5)) * (1 - smooth(seg(u, 1.4, 1.6)));
      P.rz = Math.sin(u * 42) * 0.045 * s; P.hz = -Math.sin(u * 42) * 0.2 * s; P.ear = 0.5 * s * Math.abs(Math.sin(u * 21)); P.eyes = u < 1.6 ? 'closed' : 'happy';
      for (const [i, a] of [0.45, 0.8, 1.15].entries()) if (once(`d${i}`, a)) { C.dust(head, 0, 4, { size: 0.45, spread: 0.022, speed: 0.07 }); C.fall(chip, PALE, C.at(head, 0, 0.02, 0), new THREE.Vector3((i - 1) * 0.2, 0.3, 0.08), { life: 0.8 }); }
      return true;
    }
    if (state === 'attack') { // 낮춤 → 덤벼 콱 (0.47초) → 물러남
      const low = smooth(seg(u, 0, 0.26)) * (1 - seg(u, 0.26, 0.34)), j = seg(u, 0.26, 0.47), back = smooth(seg(u, 0.62, 1.1));
      P.sy *= 1 - 0.13 * low; P.y = Math.sin(j * PI) * 0.024; P.z = 0.052 * smooth(j) * (1 - back); P.rx = -0.2 * Math.sin(j * PI) + 0.22 * smooth(seg(u, 0.4, 0.47)) * (1 - back);
      P.fk = -0.8 * Math.sin(PI * seg(u, 0.28, 0.6)); P.hk = 0.6 * Math.sin(PI * seg(u, 0.26, 0.5)); P.ear = 0.7 * smooth(seg(u, 0, 0.2)) * (1 - back);
      P.eyes = 'angry'; P.mouth = 'grit'; P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24); if (once('hit', 0.47)) C.dust(core, 0.004, 5, { look: 'sand', size: 0.42, spread: 0.04 });
      return true;
    }
    if (state === 'skill') { // 으르렁 낮춤 → 0.8~1.15초 쏜살 → 앉아서 석상처럼 숨 고르기
      const HIT = 0.8, low = smooth(seg(u, 0.05, 0.35)) * (1 - seg(u, HIT - 0.08, HIT)), run = smooth(seg(u, HIT - 0.06, HIT + 0.05)) * (1 - smooth(seg(u, 1.12, 1.3)));
      P.sy *= 1 - 0.17 * low; P.x = Math.sin(u * 46) * 0.002 * low; P.hx = -0.15 * low; P.ear = 0.8 * (low + run); P.rx = 0.05 * low - 0.08 * run;
      if (run > 0.1) { P.fk = Math.sin(u * 34) * 0.95 * run; P.hk = -Math.sin(u * 34 + 0.5) * 0.95 * run; P.y = 0.006 * run + Math.abs(Math.sin(u * 17)) * 0.009 * run; }
      const rest = smooth(seg(u, 1.35, 1.6)) * (1 - smooth(seg(u, 2.25, 2.5))); P.sit = Math.max(P.sit, rest); P.hx += 0.12 * Math.sin(u * 13) * rest;
      if (once('land', 1.15)) { C.dust(core, 0.004, 7, { look: 'sand', size: 0.65, spread: 0.045 }); C.chips(chip, [PALE], core, 0.01, 3, 0.2); }
      P.eyes = u < 1.25 ? 'angry' : 'closed'; P.mouth = u < 1.25 ? 'grit' : 'o';
      return true;
    }
    if (state === 'notice' || state === 'angry') P.ear = state === 'angry' ? 0.6 : -0.15;
    return false;
  };
  hooks.apply = (P) => {
    const S = P.sit * (1 - P.limp), b = P.base * (1 - P.limp);
    plinth.visible = b > 0.06;
    plinth.scale.setScalar(Math.max(0.001, P.show));
    plinth.position.y = 0.0025 - 0.0205 * (1 - b); // 납작해지지 않고 땅속으로 들어감
    all.position.y = BASE * b;
    trunk.position.y = HIPY - 0.019 * S;
    trunk.rotation.x = -SIT * S;
    neck.rotation.x = SIT * 0.62 * S;
    head.rotation.set(SIT * 0.38 * S + P.hx - 0.6 * P.rx, P.hy, P.hz - 0.15 * P.limp);
    tail.rotation.set(SIT * 0.35 * S + 0.75 * S * (1 - b) - 0.5 * P.limp, /* 받침돌 없이 앉으면 꼬리를 땅 위로 */ P.tw, 0);
    for (const { e, s } of ears) e.rotation.set(-0.7 * Math.max(0, P.ear), 0, -s * 0.5 * P.ear - 0.3 * P.limp);
    for (const L of legs) {
      const p = (P.step + L.diag * 0.5) * PI * 2, swing = Math.max(0, -Math.cos(p));
      const a = Math.sin(p) * 0.45 * P.gait + (L.front ? P.fk : P.hk), fold = swing * 0.9 * P.gait;
      if (L.front) { L.g.rotation.x = a + SIT * S; L.g.scale.y = 1 + 0.23 * S; L.knee.rotation.x = fold; L.paw.rotation.x = -(a + fold) * 0.8 * (1 - P.limp); }
      else { // 앉으면 넓적다리는 앞으로 눕고 정강이는 접혀 발이 앞에 놓임
        L.g.position.y = HIPY - 0.021 * S; L.g.rotation.x = a - 1.6 * S; L.g.rotation.z = L.s * 0.22 * S; L.knee.rotation.x = fold + 2.0 * S; L.paw.rotation.x = -(L.g.rotation.x + L.knee.rotation.x) * (1 - P.limp);
        L.g.position.z = HIPZ + 0.002 - 0.004 * S;
      }
    }
  };
  return C.api;
}
