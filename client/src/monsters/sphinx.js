// 수수께끼 스핑크스: 모래바람 사막 잠든 유적, 석상 광장의 필드보스 (Lv50, shared/desert.js DESERT_SPHINX · 싸움은 forestboss.js · 수수께끼는 bossgimmick.js)
// 모래돌로 깎은 큰 고양이: 파랑·금 줄무늬 두건 · 돌 날개 · 네모난 턱수염 · 조금 깨진 코. 앞발을 쭉 뻗고 엎드려 있다가 싸울 때 일어선다
// 수수께끼를 맞히면 돌이 하나씩 떨어진다 (setBroken: 1 날개 끝 · 2 수염 · 4 코)
// 동작 이름·닿는 때(hit)는 forestboss.js 가 같은 표에서 읽는다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, lerp, outBack, bounce, taperTube, stripeMat, stripeUV } from './forestkit.js';

export const SPHINX_MOTIONS = {
  sleep: { label: '잠 (앞발에 턱을 괴고)', loop: true },
  wake: { label: '깨어남', dur: 2.2 },
  idle: { label: '대기', loop: true },
  walk: { label: '걷기 (쿵 쿵)', loop: true },
  bite: { label: '앞발 톡', dur: 1.3, hit: 0.55 },
  spray: { label: '앞발 쿵', dur: 2.0, hit: 1.15 },
  roar: { label: '모래 하품', dur: 2.4, hit: 1.2 },
  splat: { label: '돌 깃털 비', dur: 2.0, hit: 0.95 },
  quake: { label: '땅울림 세 겹', dur: 3.0, hits: [1.15, 1.8, 2.45] },
  phase: { label: '분노', dur: 1.8 },
  shell: { label: '수수께끼 (기믹)', loop: true },
  burst: { label: '땡! (기믹 실패)', dur: 1.6 },
  down: { label: '와르르 (무너짐)', loop: true },
};
const TOP = 0.2, RISE = 0.044, LEG = 0.074; // RISE: 일어서면 몸이 올라가는 높이 · LEG: 앞다리 길이

export function createSphinx({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '수수께끼 스핑크스', motions: SPHINX_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0014 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, vertexColors: true });
  const STONE = mat('#dcb987', 0.95), DARK = mat('#b48b5a', 0.95), PALE = mat('#f3dfb8', 0.95), GOLD = mat('#e8b23c', 0.45), BLUE = mat('#3f7fb8', 0.7), ROSE = mat('#c98a6a', 0.9), INK = mat('#7c5a38', 1);
  const cS = new THREE.Color('#dcb987'), cD = new THREE.Color('#b48b5a'), cP = new THREE.Color('#f3dfb8'), STRIPE = stripeMat([['#3f7fb8', 1], ['#efbe4c', 1]], 0.95);
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 22, h = 16) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  // 돌 결: 층층이 옅은 띠
  const strata = (c, x, y, z) => c.copy(cS).lerp(cP, 0.35 * ss(-y, 0.0, 0.03)).lerp(cD, 0.28 * Math.max(0, Math.sin(y * 330 + Math.sin(z * 40) * 1.2 + x * 20)) ** 3);

  const trunk = new THREE.Group();
  core.add(trunk);
  // 몸통 · 가슴 · 엉덩이
  add(paint(sph(1, 40, 28).scale(0.044, 0.036, 0.082), strata).translate(0, 0.04, -0.03), PAINT, trunk, '몸');
  add(paint(sph(1, 32, 24).scale(0.0385, 0.049, 0.033), strata).translate(0, 0.066, 0.032), PAINT, trunk, '가슴');
  for (const s of [-1, 1]) add(paint(sph(1, 28, 20).scale(0.022, 0.034, 0.036), strata).translate(s * 0.035, 0.034, -0.068), PAINT, trunk, '넓적다리');
  // 뒷발
  const hind = [-1, 1].map((s) => {
    const g = new THREE.Group();
    trunk.add(g);
    add(new THREE.CapsuleGeometry(0.0125, 0.03, 5, 14).translate(0, 0.022, -0.012), STONE, g, '뒷다리');
    add(sph(1, 18, 12).scale(0.015, 0.0105, 0.021).translate(0, 0.0005, 0.003), STONE, g, '뒷발');
    return { g, s };
  });
  // 앞다리: 엎드리면 앞으로 뻗고, 서면 아래로
  const front = [-1, 1].map((s) => {
    const g = new THREE.Group();
    trunk.add(g);
    add(new THREE.CapsuleGeometry(0.0145, LEG - 0.02, 6, 16).translate(0, -LEG / 2 + 0.004, 0), STONE, g, '앞다리');
    add(new THREE.TorusGeometry(0.0152, 0.0034, 8, 24).rotateX(PI / 2).translate(0, -LEG + 0.024, 0), GOLD, g, '금고리', 0);
    const paw = new THREE.Group();
    paw.position.y = -LEG + 0.008;
    g.add(paw);
    add(sph(1, 20, 14).scale(0.019, 0.0125, 0.0225).translate(0, 0.002, 0.005), PALE, paw, '앞발');
    for (const q of [-1, 0, 1]) add(new THREE.CapsuleGeometry(0.0009, 0.007, 3, 6).rotateX(0.35).translate(q * 0.0072, 0.0035, 0.0258 - Math.abs(q) * 0.0022), INK, paw, '발가락 금', 0);
    return { g, s, paw };
  });
  // 꼬리: 옆으로 돌아 나온 긴 꼬리, 끝은 술
  const tail = new THREE.Group();
  tail.position.set(0, 0.03, -0.105);
  trunk.add(tail);
  add(taperTube([[0, 0, 0.004], [0.006, 0, -0.022], [0.03, 0.003, -0.036], [0.052, 0.01, -0.024], [0.058, 0.02, -0.004]], (t) => 0.0068 - 0.002 * t, (c, t) => c.copy(cS).lerp(cD, 0.3 * t), { n: 36, seg: 14 }), PAINT, tail, '꼬리');
  add(sph(1, 16, 12).scale(0.0105, 0.015, 0.0105).translate(0.058, 0.03, 0.001), DARK, tail, '꼬리 술');

  // 날개: 옆구리에 접은 돌 깃 다섯 장씩. 끝 토막(tips)은 첫 문제를 맞히면 떨어진다
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.034, 0.078, 0.022);
    trunk.add(g);
    const base = [], tips = [];
    for (let i = 0; i < 5; i++) {
      const a = 0.12 + i * 0.27, L = 0.078 - 0.006 * Math.abs(i - 1), put = (geo) => geo.rotateX(a).translate(s * (0.0055 + 0.0014 * (4 - i)), 0.004 - 0.004 * i, 0); // 뒤로 뻗어 위로 부채꼴
      base.push(put(sph(1, 14, 10).scale(0.0042, 0.0085, L * 0.33).translate(0, 0, -L * 0.3)));
      tips.push(put(sph(1, 14, 10).scale(0.0038, 0.0078, L * 0.29).translate(0, 0, -L * 0.76)));
    }
    add(mergeGeometries(base), PALE, g, '날개');
    add(sph(1, 18, 12).scale(0.0095, 0.0165, 0.0165).translate(s * 0.002, 0, 0.002), STONE, g, '날개 어깨');
    const tip = new THREE.Group();
    g.add(tip);
    add(mergeGeometries(tips), BLUE, tip, '날개 끝');
    return { g, s, tip };
  });

  // 머리: 넓적한 고양이 얼굴 + 줄무늬 두건 + 귀 + 턱수염
  const neck = new THREE.Group();
  neck.position.set(0, 0.1, 0.036);
  trunk.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 0.034, 0.012);
  neck.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0425, 0.0345, 0.0335] };
  add(paint(sph(1, 40, 28).scale(...HEAD.r), (c, x, y, z) => strata(c, x, y * 0.6 + 0.01, z).lerp(cP, 0.7 * ss(-y, 0.004, 0.014) * ss(z, 0.006, 0.02))), PAINT, head, '머리');
  // 두건: 머리를 덮는 껍질(앞은 트임)과 양옆으로 내려온 자락
  {
    const g = new THREE.SphereGeometry(1, 48, 40).scale(0.0475, 0.0405, 0.0405).translate(0, 0.0015, -0.0045), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // 얼굴 쪽은 머리 속으로 밀어 넣어 트인 것처럼
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), open = ss(z, 0.006, 0.013) * (1 - ss(y, 0.0165, 0.0215));
      p.setXYZ(i, x * (1 - 0.3 * open), y * (1 - 0.3 * open), z * (1 - 0.45 * open));
    }
    g.computeVertexNormals();
    add(stripeUV(g, (x, y, z) => (Math.atan2(Math.hypot(x, z + 0.01), y + 0.045) * 26) / (PI * 2)), STRIPE, head, '두건');
    add(new THREE.TorusGeometry(1, 0.07, 10, 64).rotateX(PI / 2).scale(0.0438, 0.045, 0.038).rotateX(-0.1).translate(0, 0.0165, -0.0035), GOLD, head, '두건 테', 0.0012);
  }
  const lap = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0415, -0.006, -0.002);
    head.add(g);
    add(stripeUV(new THREE.CylinderGeometry(0.0125, 0.0185, 0.054, 28, 4).scale(1, 1, 0.62).translate(s * 0.001, -0.024, 0), (x, y) => (y + 0.06) * 95), STRIPE, g, '두건 자락');
    return { g, s };
  });
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0265, 0.0335, -0.002);
    g.rotation.z = -s * 0.36;
    head.add(g);
    add(new THREE.ConeGeometry(0.0145, 0.03, 22).scale(1, 1, 0.55), STONE, g, '귀');
    add(new THREE.ConeGeometry(0.0085, 0.0195, 18).scale(1, 1, 0.3).translate(0, -0.002, 0.0066), ROSE, g, '귀속', 0);
    return { g, s };
  });
  const MUZ = { parent: head, c: [0, -0.0125, 0.0265], r: [0.0185, 0.0115, 0.0125] };
  add(sph(1, 24, 16).scale(...MUZ.r).translate(...MUZ.c), PALE, head, '주둥이');
  C.makeFace(HEAD, { eye: 0.031, gap: 0.0205, y: 0.0045, mouthShape: MUZ, mouthY: -0.0165, mouthW: 0.0175, blush: null });
  const nose = new THREE.Group(); // 코: 왼쪽이 조금 깨져 있다 · 셋째 문제를 맞히면 떨어짐
  nose.position.set(0, -0.0045, 0.0372);
  head.add(nose);
  add(new THREE.SphereGeometry(1, 16, 12).scale(0.0078, 0.0056, 0.0058), ROSE, nose, '코', 0.0014);
  add(new THREE.IcosahedronGeometry(0.0034, 0).translate(-0.0062, 0.0028, 0.0022), PALE, nose, '깨진 자리', 0);
  const scar = add(new THREE.IcosahedronGeometry(0.0062, 0).scale(1, 0.8, 0.5).translate(0, -0.0045, 0.0362), DARK, head, '코 떨어진 자리', 0);
  const beard = new THREE.Group(); // 턱수염: 가늘게 땋은 네모 수염
  beard.position.set(0, -0.026, 0.026);
  head.add(beard);
  add(stripeUV(new THREE.CylinderGeometry(0.0072, 0.0098, 0.034, 6, 2).translate(0, -0.014, 0), (x, y) => (y + 0.06) * 130), STRIPE, beard, '수염', 0.0016);
  const spots = { 1: wings.map((w) => w.tip), 2: [beard], 4: [nose] };

  hooks.lie = 0.0;
  hooks.back = 0.05;
  hooks.topY = 0.205;
  hooks.bangX = 0;
  hooks.angerX = -0.075;
  hooks.sweatAt = [0.05, 0.16, 0.06];
  hooks.dust = 'stone';
  hooks.breath = 2.6;
  const chip = new THREE.IcosahedronGeometry(0.0085, 0), slab = new THREE.CapsuleGeometry(0.0062, 0.022, 4, 8), yawn = sph(0.012, 14, 10);
  hooks.hitFx = () => C.chips(chip, [STONE, PALE, DARK], core, 0.1, 5);
  hooks.dieFx = () => C.chips(chip, [STONE, PALE, DARK, BLUE, GOLD], core, 0.1, 14);
  const dust = (from, n = 6, v = 0.3) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; C.fall(chip, i % 2 ? PALE : DARK, C.at(from, Math.cos(a) * 0.02, 0.004, Math.sin(a) * 0.02), new THREE.Vector3(Math.cos(a) * v, v * (0.7 + Math.random() * 0.6), Math.sin(a) * v), { life: 0.9, outline: false }); } };

  // P 에 더하는 것: up 선 정도 (0 엎드림 ~ 1 섬) · rear 앞몸 들기 · hx·hy·hz 머리 · nd 목 숙임 · lf·rf 앞다리 (+ 앞으로 들기) · step·gait 걸음 · wing 날개 펼침 · ear 귀 눕힘 · tw 꼬리
  let ph = 0, gaitV = 1, broken = 0, upK = 0;
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { up: 1, rear: 0, hx: 0, hy: 0, hz: 0, nd: 0, lf: 0, rf: 0, step: ph, gait: 0, wing: 0, ear: 0, tw: 0.2 * Math.sin(t * 1.6) });
    if (state === 'idle') { const c = t % 5; P.hy = 0.35 * Math.sin(PI * 2 * seg(c, 1.6, 3.8)); P.wing = 0.12 * Math.max(0, Math.sin(PI * 2 * seg(c, 4.2, 4.8))); return false; }
    if (state === 'walk') { ph += dt * 1.5 * gaitV; const w = Math.sin(ph * PI * 2); P.gait = 1; P.y = Math.abs(w) * 0.003; P.rz = 0.03 * w; P.hz = -0.03 * w; P.hx = 0.05; return true; }
    if (state === 'sleep') { P.up = 0; P.nd = 1; P.hx = 0.05 + 0.02 * Math.sin(t * 1.3); P.eyes = 'closed'; P.tw = 0.05 * Math.sin(t); P.sy *= 1 + 0.012 * Math.sin(t * 1.3); return true; }
    if (state === 'wake') { // 눈을 뜸 → 돌가루를 털며 일어섬 → 날개를 활짝
      const w = smooth(seg(u, 0.75, 1.35));
      P.up = w; P.nd = 1 - smooth(seg(u, 0.35, 0.8)); P.hz = Math.sin(u * 34) * 0.14 * smooth(seg(u, 0.45, 0.6)) * (1 - seg(u, 0.85, 1.0)); P.wing = Math.sin(PI * seg(u, 1.2, 2.1)); P.hx = -0.25 * Math.sin(PI * seg(u, 1.2, 2.1));
      P.eyes = u < 0.3 ? 'closed' : u < 1.1 ? 'open' : 'angry'; if (u > 1.25) P.mouth = 'gape';
      if (once('a', 0.5)) dust(head, 8); if (once('b', 1.3)) C.dust(core, 0.004, 12, { look: 'stone', size: 0.75, spread: 0.09, speed: 0.18 });
      return true;
    }
    if (state === 'bite') { // 오른 앞발을 들었다가 톡 (0.55초)
      const w = smooth(seg(u, 0.05, 0.38)) * (1 - seg(u, 0.42, 0.55)), h = smooth(seg(u, 0.42, 0.55)) * (1 - smooth(seg(u, 0.75, 1.2)));
      P.rf = 1.5 * w + 0.85 * h; P.rz = 0.07 * w; P.rear = 0.12 * w - 0.05 * h; P.hx = -0.1 * w + 0.2 * h; P.z = 0.02 * h; P.eyes = 'angry'; P.mouth = 'grit';
      return true;
    }
    if (state === 'spray') { // 앞몸을 번쩍 → 두 앞발로 쾅 (1.15초)
      const w = smooth(seg(u, 0.1, 0.8)) * (1 - seg(u, 1.0, 1.15)), h = seg(u, 1.0, 1.15) * (1 - smooth(seg(u, 1.45, 1.9)));
      P.rear = 0.62 * w - 0.08 * h; P.lf = P.rf = 1.1 * w + 0.3 * h; P.hx = 0.06 * w + 0.12 * h; P.wing = 0.6 * w; P.ear = w; P.eyes = 'angry'; P.mouth = w > 0.4 ? 'gape' : 'grit'; P.sy *= 1 - 0.12 * bounce(u - 1.15, 7, 24);
      if (once('q', 1.15)) { C.dust(front[0].paw, 0, 8, { look: 'stone', size: 0.7, spread: 0.04, speed: 0.2 }); C.dust(front[1].paw, 0, 8, { look: 'stone', size: 0.7, spread: 0.04, speed: 0.2 }); }
      return true;
    }
    if (state === 'roar') { // 숨을 들이켜고 → 하아아암 (1.2초부터 모래가 뿜어짐)
      const inh = smooth(seg(u, 0.1, 0.9)) * (1 - seg(u, 1.05, 1.2)), out = smooth(seg(u, 1.05, 1.25)) * (1 - smooth(seg(u, 1.9, 2.3)));
      P.hx = -0.42 * inh + 0.1 * out; P.rear = 0.14 * inh; P.nd = 0.12 * out; P.sxz *= 1 + 0.05 * inh; P.ear = out; P.eyes = u < 2 ? 'closed' : 'open'; P.mouth = u > 0.3 && u < 2.1 ? 'gape' : 'smile';
      for (let i = 0; i < 5; i++) if (once(`y${i}`, 1.15 + i * 0.12)) for (const s of [-1, 1]) C.drift(yawn, PALE, C.at(head, s * 0.009, -0.014, 0.046), { life: 0.75, size: 0.7 + 0.12 * i, v: C.forward().multiplyScalar(0.3).add(new THREE.Vector3(0, 0.02 + 0.02 * s, 0)) }); // 입에서 앞으로
      return true;
    }
    if (state === 'splat') { // 날개를 활짝 펴고 두 번 퍼덕 → 돌 깃털이 하늘로 (0.95초)
      const k = smooth(seg(u, 0.05, 0.35)) * (1 - smooth(seg(u, 1.5, 1.95))); P.wing = k * (0.75 + 0.35 * Math.sin(u * 13)); P.rear = 0.12 * k; P.hx = -0.3 * k; P.eyes = 'angry'; P.mouth = 'grit';
      if (once('f', 0.9)) for (const w of wings) for (let i = 0; i < 3; i++) C.fall(slab, i % 2 ? PALE : BLUE, C.at(w.g, w.s * 0.02, 0.02, -0.03 - i * 0.012), new THREE.Vector3(w.s * 0.12, 0.95 + 0.1 * i, -0.1), { life: 0.7 });
      return true;
    }
    if (state === 'quake') { // 오른발·왼발·두 발로 쿵 쿵 쾅
      const H = SPHINX_MOTIONS.quake.hits, lift = (at, d = 0.42) => smooth(seg(u, at - d, at - 0.12)) * (1 - seg(u, at - 0.12, at));
      const a = lift(H[0], 0.7), b = lift(H[1]), c = lift(H[2]); P.rf = 1.25 * (a + c); P.lf = 1.25 * (b + c); P.rear = 0.15 * (a + b) + 0.5 * c; P.rz = 0.06 * (a - b); P.hx = 0.15 * c; P.eyes = 'angry'; P.mouth = 'grit';
      H.forEach((at, i) => { P.sy *= 1 - 0.09 * bounce(u - at, 8, 24); if (once(`q${i}`, at)) C.dust(front[i === 1 ? 0 : 1].paw, 0, 8, { look: 'stone', size: 0.7, spread: 0.04, speed: 0.2 }); });
      return true;
    }
    if (state === 'phase') { const k = Math.sin(PI * seg(u, 0.1, 1.7)); P.x = Math.sin(u * 52) * 0.003 * (1 - seg(u, 1.3, 1.6)); P.red = P.anger = k; P.wing = k; P.rear = 0.2 * k; P.hx = -0.25 * k; P.ear = k; P.eyes = 'angry'; P.mouth = 'gape'; if (once('d', 0.4) || once('d2', 0.9)) dust(neck, 8, 0.4); return true; }
    if (state === 'shell') { // 수수께끼: 점잖게 엎드려 한 발을 들고 갸웃갸웃
      const k = smooth(seg(u, 0, 0.6)); P.up = 1 - k; P.rf = 0.55 * k + 0.12 * k * Math.sin(t * 3); P.hz = 0.16 * Math.sin(t * 1.5) * k; P.hx = -0.08 * k; P.wing = 0.35 * k; P.ear = -0.2 * k; P.eyes = Math.sin(t * 0.9) > 0.75 ? 'happy' : 'open'; P.mouth = 'cat';
      return true;
    }
    if (state === 'burst') { // 고개를 절레절레 → 흥
      const k = smooth(seg(u, 0.1, 0.3)) * (1 - smooth(seg(u, 1.0, 1.2))); P.up = smooth(seg(u, 1.0, 1.5)); P.hy = 0.5 * Math.sin(u * 13) * k; P.hx = 0.05; P.eyes = u < 1.1 ? 'closed' : 'angry'; P.mouth = u < 1.1 ? 'sulk' : 'smile';
      return true;
    }
    if (state === 'down') { // 돌이 떨어져 어질어질, 앞발을 뻗고 털썩
      const k = outBack(seg(u, 0, 0.35)); P.up = 1 - Math.min(1, k); P.nd = 0.55 * smooth(seg(u, 0.1, 0.5)); P.hz = 0.16 * Math.sin(t * 3.2); P.hy = 0.14 * Math.sin(t * 2.1); P.ear = 0.8; P.wing = 0.25 + 0.05 * Math.sin(t * 4); P.eyes = 'dizzy'; P.mouth = 'wavy'; P.sy *= 1 - 0.12 * bounce(u - 0.2, 6, 22);
      if (once('s', 0.2)) { C.dust(core, 0.004, 16, { look: 'stone', size: 0.85, spread: 0.1, speed: 0.22 }); dust(neck, 8, 0.4); }
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.wing = 0.6 * Math.sin(PI * seg(u, 0.1, 1)); P.ear = state === 'angry' ? 0.7 : 0; }
    return false;
  };
  hooks.apply = (P, { state, dt }) => {
    const lim = P.limp, want = P.up * (1 - lim);
    upK += (want - upK) * Math.min(1, dt * 14); // 끊겨도 뚝 튀지 않게
    if (state === 'die') core.rotation.set(0, 0, 0); // 돌이라 모로 눕지 않고 그대로 털썩
    const k = upK, rear = P.rear * (1 - lim);
    trunk.position.y = RISE * k;
    trunk.rotation.x = -rear * 0.55;
    trunk.position.z = -0.012 * rear; trunk.position.y += 0.02 * rear;
    for (const L of front) {
      const p = (P.step + (L.s > 0 ? 0 : 0.5)) * PI * 2, raise = L.s > 0 ? P.rf : P.lf;
      L.g.position.set(L.s * lerp(0.026, 0.0235, k), lerp(0.0155, 0.03, k), lerp(0.042, 0.04, k));
      const a = lerp(-PI / 2, 0, k) - raise * lerp(0.5, 1, k) + Math.sin(p) * 0.32 * P.gait + rear * 0.45;
      L.g.rotation.x = a;
      L.g.position.y += 0.012 * Math.max(0, -Math.cos(p)) * P.gait + 0.013 * Math.sin(PI * Math.min(1, Math.max(0, k))); // 엎드렸다 일어나는 동안 앞발이 땅에 안 박히게
      L.paw.rotation.x = -a * (raise > 0.05 ? 0.55 : 1);
    }
    for (const L of hind) {
      const p = (P.step + (L.s > 0 ? 0.5 : 0)) * PI * 2, up = Math.max(0, -Math.cos(p)) * P.gait;
      // 앞몸을 들어 몸통이 기울어도 뒷발은 땅에 그대로: 놓일 자리를 몸통 기준으로 되돌려 셈함
      const y = lerp(0.009, 0.0095, k) + 0.012 * up - trunk.position.y, z = lerp(-0.034, -0.066, k) + Math.sin(p) * -0.016 * P.gait - trunk.position.z, c = Math.cos(trunk.rotation.x), n = Math.sin(trunk.rotation.x);
      L.g.position.set(L.s * 0.0375, y * c + z * n, z * c - y * n);
      L.g.rotation.x = -trunk.rotation.x;
    }
    tail.rotation.set(-0.35 * k, P.tw, 0);
    neck.rotation.x = 0.62 * P.nd + 0.5 * lim + 0.3 * rear;
    neck.position.set(0, 0.1 - 0.03 * P.nd - 0.03 * lim, 0.036 + 0.016 * P.nd);
    head.position.y = 0.034 - 0.016 * P.nd;
    head.rotation.set(P.hx - 0.45 * P.nd, P.hy, P.hz + 0.25 * lim);
    for (const { g, s } of ears) g.rotation.set(-0.45 * Math.max(0, P.ear), 0, -s * (0.36 + 0.35 * P.ear));
    for (const { g, s } of lap) g.rotation.set(-0.4 * P.hx, 0, s * 0.08 - 0.5 * P.hz);
    for (const { g, s } of wings) g.rotation.set(0.25 * P.wing, -s * 1.05 * P.wing, s * 0.35 * P.wing);
    for (const w of wings) w.tip.visible = !(broken & 1);
    beard.visible = !(broken & 2); beard.rotation.x = -0.3 * P.hx - 0.55 * Math.max(0, rear); // 앞몸을 들 때 수염이 가슴에 묻히지 않게
    nose.visible = !(broken & 4); scar.visible = !!(broken & 4);
  };
  // forestboss.js 가 부름: 떨어진 돌 (비트) · 걷는 빠르기
  C.api.setBroken = (b) => {
    if (b === broken) return;
    for (const bit of [1, 2, 4]) if ((b & bit) && !(broken & bit) && C.api.root.parent) for (const at of spots[bit]) { // 툭 떨어져 구름
      const big = bit === 1 ? 4 : 2;
      for (let i = 0; i < big; i++) C.fall(bit === 4 ? chip : slab, bit === 4 ? ROSE : i % 2 ? GOLD : BLUE, C.at(at, 0, -0.004 * i, bit === 1 ? -0.05 : 0), new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.25 + 0.1 * i, bit === 1 ? -0.1 : 0.25), { life: 1.6 });
      C.dust(at, 0, 5, { look: 'stone', size: 0.45, spread: 0.02 });
    }
    broken = b;
  };
  C.api.setSpeed = (v) => { gaitV = Math.max(0.4, Math.min(2, v / 0.15)); };
  return C.api;
}
