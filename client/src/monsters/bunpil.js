// 분필 딱따구리: 눈꽃 설산 자작나무 눈밭(Lv51)의 딱따구리. 머리 깃(볏)이 빨간 분필 토막, 부리가 하얀 분필 토막이다
// 통통하고 둥근 몸: 등은 짙은 남회색, 배와 얼굴은 크림색, 날개에 흰 점 줄. 두 발로 서고 짧은 꼬리깃으로 버틴다 (날지 않음)
// 특기: 바닥을 톡톡톡 쪼고 고개 갸웃 · 공격: 부리로 콕 (0.47초에 닿음)
// 스킬: 1.0초에 가루가 퍼짐 (고개를 젖혔다가 톡톡톡 세 번 쪼고 앞으로 하얀 분필 가루를 확 뿌림)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce } from './forestkit.js';

export const BUNPIL_MOTIONS = {
  walk: { label: '걷기 (총총)', loop: true },
  peck: { label: '바닥 쪼기', dur: 2.6 },
  attack: { label: '공격 (부리 콕)', dur: 1.4 },
  skill: { label: '스킬 (톡톡톡 가루)', dur: 2.0 }, // 닿는 순간 1.0초: 앞쪽 부채꼴로 분필 가루
};

const TOP = 0.098; // 정수리 (볏 끝은 0.115 쯤: 느낌표 자리는 topY 에서)
const K = { back: '#2f3a4c', cream: '#fbf1dc', white: '#fffdf6', red: '#e2483d', leg: '#e0a04a' };

export function createBunpil({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '분필 딱따구리', motions: BUNPIL_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0018 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const DARK = mat(K.back, 0.85), CREAM = mat(K.cream, 0.95), DOT = mat('#ffffff', 0.9), LEG = mat(K.leg, 0.6);
  const CHALK = mat(K.white, 1), CHALK_G = mat('#e6e9ee', 1), RED = mat(K.red, 0.95), RED_D = mat('#c2362f', 0.95);
  const cD = new THREE.Color(K.back), cL = new THREE.Color(K.cream);
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 자리마다 색을 칠한 모양
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 몸: 통통한 공. 등·옆구리는 짙은 남회색, 가슴과 배는 크림색
  const BODY_C = [0, 0.04, -0.002], BODY_R = [0.03, 0.03, 0.031];
  add(paint(sph(1, 30, 22).scale(...BODY_R), (c, x, y, z) => {
    const k = z / BODY_R[2] - 0.45 * (y / BODY_R[1]); // 앞쪽·아래쪽일수록 큼
    c.copy(cD).lerp(cL, ss(k, 0.15, 0.4));
  }).translate(...BODY_C), PAINT, core, '몸');

  // 머리 (숙이고 쳐들고 갸웃): 정수리·뒤통수는 짙고 얼굴은 크림색 → 까만 눈이 잘 보임
  const head = new THREE.Group();
  head.position.set(0, 0.066, 0.008);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.004, 0.004], r: [0.025, 0.023, 0.023] };
  add(paint(sph(1, 32, 22).scale(...HEAD.r), (c, x, y, z) => {
    const k = 0.9 * (y / HEAD.r[1]) - 0.9 * (z / HEAD.r[2]); // 위쪽·뒤쪽일수록 큼
    c.copy(cL).lerp(cD, ss(k, -0.2, 0.1));
  }).translate(...HEAD.c), PAINT, head, '머리');
  C.makeFace(HEAD, { eye: 0.017, gap: 0.0135, y: 0.009, mouthY: -0.0125, mouthW: 0.0008, blush: [0.0175, -0.001, 0.008] }); // 입은 부리에 가려 안 보임

  // 분필 토막: 옆면은 곧고 끝이 살짝 닳은 원기둥 (밑동 0 → 끝 len)
  const chalkPts = (r, len) => [[0.0001, 0], [r, 0], [r, len * 0.82], [r * 0.86, len * 0.96], [r * 0.5, len], [0.0001, len]].map(([a, b]) => new THREE.Vector2(a, b));
  // 부리: 하얀 분필 토막 (앞으로)
  const BEAK_Z = 0.021, BEAK_L = 0.0245;
  add(new THREE.LatheGeometry(chalkPts(0.0056, BEAK_L), 20).rotateX(PI / 2).translate(0, -0.001, BEAK_Z), CHALK, head, '분필 부리', 0.0016);
  add(new THREE.TorusGeometry(0.0058, 0.0013, 8, 20).translate(0, -0.001, BEAK_Z + 0.0045), DARK, head, '부리 테', 0.001); // 하얀 눈밭에서 부리 뿌리가 또렷하게
  const tipAt = new THREE.Object3D(); // 부리 끝: 가루가 나오는 자리
  tipAt.position.set(0, -0.001, BEAK_Z + BEAK_L);
  head.add(tipAt);
  // 볏: 빨간 분필 토막이 정수리에서 뒤로 비스듬히 (놀라거나 성나면 쫑긋 섬)
  const crest = new THREE.Group();
  crest.position.set(0, 0.022, -0.001);
  head.add(crest);
  add(new THREE.LatheGeometry(chalkPts(0.0068, 0.027), 20), RED, crest, '분필 볏', 0.0018);

  // 날개: 옆구리에 붙은 짙은 타원, 흰 점이 두 줄
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0265, 0.055, -0.004);
    core.add(g);
    add(sph(1, 20, 14).scale(0.0055, 0.02, 0.019).translate(0, -0.016, -0.004), DARK, g, '날개', 0.0016);
    for (let r = 0; r < 3; r++) for (const dz of [-1, 1]) {
      add(sph(1, 10, 8).scale(0.0016, 0.0026, 0.0026).translate(s * 0.0042, -0.009 - r * 0.0075, -0.004 + dz * (0.006 - r * 0.0008)), DOT, g, '흰 점', 0);
    }
    return { g, s };
  });

  // 꼬리깃: 짧고 빳빳한 깃 셋이 뒤 아래로 뻗어 땅을 짚고 버팀
  const tail = new THREE.Group();
  tail.position.set(0, 0.022, -0.027);
  core.add(tail);
  for (let i = -1; i <= 1; i++) {
    const len = 0.03 - Math.abs(i) * 0.004;
    const f = add(sph(1, 12, 8).scale(0.0055, 0.0022, len / 2).translate(0, 0, -len / 2), DARK, tail, '꼬리깃', 0.0014);
    f.rotation.set(0, i * 0.28, 0);
  }

  // 두 발: 짧은 다리 + 넓적한 발
  const HIP = 0.014;
  const feet = [-1, 1].map((s, i) => {
    const g = new THREE.Group();
    g.position.set(s * 0.012, HIP, 0.004);
    core.add(g);
    add(new THREE.CapsuleGeometry(0.0028, 0.006, 4, 10).translate(0, -0.004, 0), LEG, g, '다리', 0.0012);
    add(sph(1, 14, 10).scale(0.0064, 0.0035, 0.0098).translate(0, -0.0105, 0.004), LEG, g, '발', 0.0014);
    return { g, s, ph: i * PI };
  });

  hooks.lie = 0.03;
  hooks.back = 0.02;
  hooks.topY = 0.112; // 볏 끝 높이
  hooks.bangX = 0;
  hooks.markZ = 0.01;
  hooks.angerX = -0.04;
  hooks.sweatAt = [0.028, 0.08, 0.022];
  hooks.dust = 'snow';
  hooks.breath = 3.2;
  const feather = sph(1, 10, 6).scale(0.0075, 0.0012, 0.003); // 빠지는 깃털
  const bit = new THREE.DodecahedronGeometry(0.0032, 0); // 분필 조각
  hooks.hitFx = () => C.chips(feather, [DARK, CREAM], core, 0.045, 4);
  hooks.dieFx = () => { C.chips(feather, [DARK, CREAM], core, 0.04, 5); C.chips(bit, [CHALK, RED_D, CHALK_G], core, 0.06, 5); };
  // 부리 끝에서 앞쪽 부채꼴로 분필 조각 n 개 (fan: 부채꼴 너비, 라디안)
  const spray = (n, speed, up, fan) => {
    const f = C.forward(), o = C.at(tipAt, 0, 0, 0);
    for (let i = 0; i < n; i++) {
      const a = (n > 1 ? i / (n - 1) - 0.5 : 0) * fan + (Math.random() - 0.5) * 0.15, ca = Math.cos(a), sa = Math.sin(a);
      const v = speed * (0.7 + Math.random() * 0.5);
      C.fall(bit, i % 3 === 2 ? CHALK_G : CHALK, o, new THREE.Vector3((f.x * ca - f.z * sa) * v, up * (0.6 + Math.random() * 0.8), (f.z * ca + f.x * sa) * v), { life: 0.95, spin: 9 });
    }
  };
  const powder = (n, size = 0.5) => C.puffs(tipAt, 0, n, { size, spread: 0.01, rise: 0.03 }); // 폴폴 날리는 가루

  // P 에 더하는 것: hx 고개 숙임 (- 위) · hy 좌우 · hz 갸웃 · crest 볏 세움 · wing 날개 듦 · step 걸음 · gait 걸음 크기 · tw 꼬리
  // 바닥을 쫄 때: 몸을 앞으로 0.62, 고개를 0.85 숙이면 부리 끝이 땅에 닿는다
  let ph = 0;
  const G = C.walker(0.05);
  const tap = (u, at, w = 0.08) => Math.sin(PI * seg(u, at - w, at + w)); // at 초에 한 번 콕
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hx: 0, hy: 0, hz: 0, crest: 0, wing: 0, step: ph, gait: 0, tw: 0 });
    if (state === 'idle') { // 두리번거리다 고개를 갸웃, 가끔 볏을 까딱
      const c = t % 5;
      P.hy = 0.45 * Math.sin(PI * 2 * seg(c, 0.6, 2.4));
      P.hz = 0.28 * Math.sin(PI * seg(c, 2.9, 4.2));
      P.crest = 0.4 * Math.sin(PI * seg(c, 3.0, 3.5));
      return false;
    }
    if (state === 'walk') { // 두 발로 총총: 걸음마다 폴짝, 고개는 앞뒤로 까딱
      ph += dt * 4.4 * G.rate;
      P.step = ph;
      P.gait = G.amp;
      P.y = Math.abs(Math.sin(P.step * PI)) * 0.007 * G.amp;
      P.rz = Math.sin(P.step * PI) * 0.05 * G.amp;
      P.hx = 0.09 * Math.sin(P.step * PI * 2);
      P.wing = 0.12 * Math.abs(Math.sin(P.step * PI));
      P.tw = 0.12 * Math.sin(P.step * PI * 2);
      return true;
    }
    if (state === 'peck') { // 바닥을 살피고 → 톡톡톡 (0.75 · 1.0 · 1.25초) → 일어나 고개 갸웃 → 뿌듯
      const down = smooth(seg(u, 0.1, 0.5)) * (1 - smooth(seg(u, 1.4, 1.75)));
      const pk = tap(u, 0.75) + tap(u, 1.0) + tap(u, 1.25);
      P.rx = 0.42 * down + 0.2 * pk;
      P.hx = 0.5 * down + 0.35 * pk;
      P.hz = 0.2 * Math.sin(PI * seg(u, 0.2, 0.6)) + 0.32 * Math.sin(PI * seg(u, 1.75, 2.35));
      P.tw = -0.3 * down;
      P.sy *= 1 - 0.04 * pk;
      for (const [k, at] of [[0, 0.75], [1, 1.0], [2, 1.25]]) if (once(`p${k}`, at)) { spray(2, 0.12, 0.3, 2.4); powder(2, 0.35); }
      if (u > 1.8) P.eyes = 'happy';
      return true;
    }
    if (state === 'attack') { // 고개를 젖혔다가 부리로 콕 (0.47초)
      const wind = smooth(seg(u, 0, 0.3)) * (1 - seg(u, 0.3, 0.42)), hit = smooth(seg(u, 0.33, 0.47)) * (1 - smooth(seg(u, 0.62, 1.0)));
      P.hx = -0.5 * wind + 0.3 * hit;
      P.rx = -0.12 * wind + 0.18 * hit;
      P.z = -0.012 * wind + 0.04 * hit;
      P.y = 0.01 * Math.sin(PI * seg(u, 0.3, 0.52));
      P.crest = wind + 0.5 * hit;
      P.wing = 0.35 * hit;
      P.eyes = 'angry';
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      if (once('d', 0.47)) { spray(3, 0.18, 0.28, 1.2); powder(3, 0.4); }
      return true;
    }
    if (state === 'skill') { // 고개를 뒤로 젖힘 → 톡톡톡 (0.5 · 0.67 · 0.84초) → 1.0초에 고개를 휙 들며 가루를 확 → 콜록 → 뿌듯
      const HIT = 1.0;
      const back = smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, 0.3, 0.44)));
      const lean = smooth(seg(u, 0.3, 0.44)) * (1 - smooth(seg(u, 0.9, HIT)));
      const pk = tap(u, 0.5) + tap(u, 0.67) + tap(u, 0.84);
      const flick = Math.sin(PI * seg(u, 0.92, 1.3));
      const cough = u > 1.3 && u < 1.72 ? Math.abs(Math.sin((u - 1.3) * PI / 0.14)) : 0;
      P.rx = -0.14 * back + 0.4 * lean + 0.22 * pk - 0.1 * flick + 0.1 * cough;
      P.hx = -0.6 * back + 0.5 * lean + 0.35 * pk - 0.45 * flick + 0.22 * cough;
      P.z = -0.008 * back + 0.012 * flick;
      P.y = 0.006 * flick;
      P.crest = back + 0.8 * flick;
      P.wing = 0.25 * back + 0.5 * flick + 0.15 * cough;
      P.tw = -0.3 * lean;
      P.sy *= 1 - 0.04 * pk - 0.05 * cough;
      for (const [k, at] of [[0, 0.5], [1, 0.67], [2, 0.84]]) if (once(`t${k}`, at)) { spray(2, 0.1, 0.25, 2.4); powder(2, 0.35); }
      if (once('burst', HIT)) { spray(9, 0.5, 0.42, 1.5); powder(6, 0.75); }
      if (once('more', HIT + 0.12)) spray(5, 0.36, 0.32, 1.1);
      if (u < 1.3) P.eyes = 'angry';
      else if (u < 1.72) { P.eyes = 'squint'; P.mouth = 'o'; }
      else P.eyes = 'happy';
      return true;
    }
    if (state === 'notice') { P.hx = -0.15; P.crest = 1; P.wing = 0.3; }
    if (state === 'angry') { P.crest = 1; P.wing = 0.45 + 0.15 * Math.sin(u * 30); }
    if (state === 'hit') P.crest = 0.6 * Math.exp(-4 * u);
    return false;
  };
  hooks.apply = (P) => {
    head.rotation.set(P.hx, P.hy, P.hz - 0.2 * P.limp);
    crest.rotation.x = -0.45 + 0.4 * Math.min(1, P.crest) - 0.25 * P.limp;
    tail.rotation.set(-0.6 + 0.5 * P.limp, P.tw, 0); // 뒤 아래로 뻗어 땅을 짚음
    for (const w of wings) w.g.rotation.set(0.25, 0, w.s * (0.06 + 0.8 * P.wing + 0.35 * P.limp));
    for (const f of feet) {
      const a = Math.sin(P.step * PI + f.ph) * P.gait;
      f.g.rotation.x = -0.5 * a - P.rx * (1 - P.limp) + 0.5 * P.limp; // 몸이 숙거나 젖혀져도 발바닥은 땅에
      f.g.rotation.z = -f.s * 0.2 * P.limp;
      f.g.position.y = HIP + Math.max(0, Math.cos(P.step * PI + f.ph)) * 0.004 * P.gait; // 발은 앞으로 옮길 때 든다
    }
  };
  return C.api;
}
