// 파라오 고양이: 모래 피라미드의 보스 (Lv49, shared/dungeon.js DUNGEONS[4] · 싸움은 forestboss.js · 기믹은 sungimmick.js)
// 금빛 줄무늬 두건 · 끈으로 묶은 짧은 가짜 수염 · 넓은 목걸이를 한 고양이 왕. 나쁜 왕이 아니라 손님을 시험하는 왕: 지면 "합격이다" 하고 옥좌에 앉는다
// 둘레에 태양 방패(금빛 고리와 햇살)가 돌고, 무너지면 깨진다 (setShield)
// 동작 이름·닿는 때(hit · hits · at)는 forestboss.js 가 같은 표에서 읽는다
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, outBack, bounce, taperTube } from './forestkit.js';

export const PARAO_MOTIONS = {
  sleep: { label: '잠 (옥좌에서 꾸벅꾸벅)', loop: true },
  wake: { label: '깨어남', dur: 2.0 },
  idle: { label: '대기', loop: true },
  walk: { label: '걷기 (의젓하게)', loop: true },
  bite: { label: '지팡이 톡', dur: 1.2, hit: 0.55 },
  stroke: { label: '햇살 긋기 (세 갈래)', dur: 2.6, hits: [1.1, 1.55, 2.0] },
  strokeRage: { label: '햇살 긋기 (다섯 갈래)', dur: 3.1, hits: [1.0, 1.35, 1.7, 2.05, 2.4] },
  ball: { label: '황금 털실 공', dur: 1.9, at: 1.1 },
  sun: { label: '한낮의 해', dur: 3.5, at: 2.5 },
  sunRage: { label: '한낮의 해 (화남)', dur: 5.0, at: 4.0 },
  tap: { label: '거울 톡 되돌리기', dur: 1.3, at: 0.7 },
  howl: { label: '미라냥 부르기', dur: 2.0, hit: 1.1 },
  phase: { label: '분노', dur: 1.7 },
  down: { label: '눈부셔! (무너짐)', loop: true },
  die: { label: '합격이다', dur: 4.6 },
};

export function createParao({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '파라오 고양이', motions: PARAO_MOTIONS, top: 0.2, fxParent, onDone, outlineScale, lift: 0 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, vertexColors: true });
  const FUR = mat('#c98d55', 0.9), PALE = mat('#f7e3bf', 0.9), GOLD = mat('#f2b93a', 0.3), BLUE = mat('#2f6fb0', 0.6), RED = mat('#d2533f', 0.7), CLOTH = mat('#fff6e2', 0.9), ROSE = mat('#e08a86', 0.9), WOOD = mat('#8a5a36', 0.8);
  const cB = new THREE.Color('#2f6fb0'), cG = new THREE.Color('#f7c64a'), cR = new THREE.Color('#d2533f'), cW = new THREE.Color('#fff6e2');
  const ss = THREE.MathUtils.smoothstep, V = (l) => l.map(([r, y]) => new THREE.Vector2(r, y));
  const sph = (x, y, z, w = 24, h = 16) => new THREE.SphereGeometry(1, w, h).scale(x, y, z);
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 옥좌 (잘 때와 진 뒤에만 솟아 있음)
  const throne = new THREE.Group();
  core.add(throne);
  const box = (w, h, d, x, y, z, m, nm, o) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), m, throne, nm, o);
  box(0.13, 0.05, 0.1, 0, 0.025, -0.012, GOLD, '옥좌 자리'); box(0.114, 0.012, 0.09, 0, 0.055, -0.01, RED, '방석');
  box(0.13, 0.16, 0.022, 0, 0.1, -0.066, GOLD, '등받이'); box(0.1, 0.13, 0.008, 0, 0.1, -0.053, BLUE, '등판', 0);
  for (const s of [-1, 1]) { box(0.018, 0.034, 0.1, s * 0.068, 0.07, -0.014, BLUE, '팔걸이'); add(sph(0.014, 0.014, 0.014, 16, 12), GOLD, throne, '팔걸이 구슬').position.set(s * 0.068, 0.092, 0.03); }
  add(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 28).rotateX(PI / 2), GOLD, throne, '등받이 해').position.set(0, 0.196, -0.066);

  const trunk = new THREE.Group();
  core.add(trunk);
  // 다리와 발
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.019, 0.044, 0.002);
    trunk.add(g);
    add(new THREE.CapsuleGeometry(0.0125, 0.02, 5, 14).translate(0, -0.018, 0), FUR, g, '다리');
    add(new THREE.TorusGeometry(0.0138, 0.003, 8, 20).rotateX(PI / 2).translate(0, -0.027, 0), GOLD, g, '발찌', 0);
    add(sph(0.0165, 0.0105, 0.0215, 18, 12), PALE, g, '발').position.set(0, -0.0345, 0.007);
    return { g, s };
  });
  // 흰 천을 두른 통통한 몸 · 배 · 허리띠 · 앞 드리개
  const hips = new THREE.Group();
  hips.position.y = 0.036;
  trunk.add(hips);
  add(new THREE.LatheGeometry(V([[0.0001, 0.084], [0.018, 0.08], [0.032, 0.066], [0.041, 0.044], [0.0425, 0.024], [0.0001, 0.006]]).reverse(), 32), FUR, hips, '몸');
  add(sph(0.031, 0.03, 0.02), PALE, hips, '배', 0).position.set(0, 0.044, 0.0255);
  add(new THREE.LatheGeometry(V([[0.052, -0.012], [0.05, 0.004], [0.0455, 0.022], [0.042, 0.032]]), 36), new THREE.MeshStandardMaterial({ color: '#fff6e2', roughness: 0.9, side: THREE.DoubleSide }), hips, '치마');
  add(new THREE.TorusGeometry(0.0425, 0.0052, 10, 36).rotateX(PI / 2), GOLD, hips, '허리띠').position.y = 0.031;
  add(paint(new THREE.BoxGeometry(0.023, 0.046, 0.006, 1, 12, 1), (c, x, y) => c.copy([cB, cG, cR, cG][Math.floor((y + 0.03) * 150) & 3])), PAINT, hips, '앞 드리개', 0.0014).position.set(0, 0.008, 0.0515);
  // 넓은 목걸이
  add(paint(new THREE.LatheGeometry(V([[0.0445, 0.046], [0.041, 0.056], [0.034, 0.066], [0.024, 0.076], [0.016, 0.081]]), 40), (c, x, y) => c.copy(y < 0.05 ? cG : y < 0.058 ? cB : y < 0.068 ? cG : y < 0.077 ? cR : cG)), PAINT, hips, '목걸이', 0.0016);
  for (let i = -3; i <= 3; i++) add(sph(0.0048, 0.0062, 0.0042, 12, 10), i & 1 ? BLUE : RED, hips, '목걸이 구슬', 0.001).position.set(Math.sin(i * 0.36) * 0.0455, 0.043, Math.cos(i * 0.36) * 0.0455);
  // 꼬리
  const tail = new THREE.Group();
  tail.position.set(0, 0.022, -0.038);
  hips.add(tail);
  add(taperTube([[0, 0, 0.004], [0.004, -0.004, -0.02], [0.022, 0.004, -0.036], [0.036, 0.024, -0.034], [0.034, 0.044, -0.026]], (t) => 0.0068 - 0.0015 * t, (c, t) => c.set('#c98d55').lerp(cW, 0.7 * seg(t, 0.75, 0.85)), { n: 30, seg: 12 }), PAINT, tail, '꼬리');

  // 팔: 어깨에서 돎. 오른손(-x)에 지팡이
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.032, 0.062, 0.004);
    hips.add(g);
    add(new THREE.CapsuleGeometry(0.0098, 0.028, 5, 14).translate(0, -0.018, 0), FUR, g, '팔');
    add(new THREE.TorusGeometry(0.011, 0.0032, 8, 20).rotateX(PI / 2).translate(0, -0.027, 0), GOLD, g, '팔찌', 0);
    const hand = new THREE.Group();
    hand.position.y = -0.04;
    g.add(hand);
    add(sph(0.0125, 0.0115, 0.0125, 18, 12), PALE, hand, '손');
    return { g, s, hand };
  });
  const staff = new THREE.Group();
  arms[0].hand.add(staff);
  add(paint(new THREE.CylinderGeometry(0.0042, 0.0042, 0.15, 12, 30).translate(0, 0.012, 0), (c, x, y) => c.copy(Math.floor((y + 0.1) * 90) & 1 ? cB : cG)), PAINT, staff, '지팡이', 0.0016);
  add(taperTube([[0, 0.085, 0], [0, 0.112, 0.002], [0, 0.127, 0.018], [0, 0.116, 0.034], [0, 0.1, 0.03]], () => 0.0052, (c) => c.copy(cG), { n: 24, seg: 12 }), PAINT, staff, '지팡이 고리', 0.0016);
  const GEM = mat('#ffdf5a', 0.2);
  GEM.emissive = new THREE.Color('#ffb52e');
  const gem = add(sph(0.0105, 0.0105, 0.0105, 18, 14), GEM, staff, '지팡이 구슬');
  gem.position.set(0, 0.112, 0.018);

  // 머리: 넓적한 고양이 얼굴 · 줄무늬 두건 · 귀 · 가짜 수염
  const head = new THREE.Group();
  head.position.set(0, 0.106, 0.003);
  hips.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0435, 0.0355, 0.034] };
  add(sph(...HEAD.r, 40, 28), FUR, head, '머리');
  {
    const g = new THREE.SphereGeometry(1, 56, 44).scale(0.0495, 0.0425, 0.0415).translate(0, 0.0015, -0.0045), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // 얼굴 쪽은 머리 속으로 밀어 넣어 트인 것처럼 (sphinx.js 와 같은 방법)
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), open = ss(z, 0.006, 0.013) * (1 - ss(y, 0.0165, 0.0215));
      p.setXYZ(i, x * (1 - 0.3 * open), y * (1 - 0.3 * open), z * (1 - 0.45 * open));
    }
    g.computeVertexNormals();
    add(paint(g, (c, x, y, z) => c.copy(Math.sin(Math.atan2(Math.hypot(x, z + 0.01), y + 0.045) * 24) > -0.35 ? cG : cB)), PAINT, head, '두건');
    add(new THREE.TorusGeometry(1, 0.075, 8, 48, PI * 1.02).rotateX(PI / 2).scale(0.0445, 0.045, 0.0385).rotateX(-0.1).translate(0, 0.0165, -0.0035), RED, head, '두건 테', 0.0012);
  }
  // 이마의 해 장식
  add(new THREE.CylinderGeometry(0.0095, 0.0095, 0.005, 22).rotateX(PI / 2), GOLD, head, '이마 해').position.set(0, 0.026, 0.0385);
  add(sph(0.005, 0.005, 0.003, 14, 10), RED, head, '이마 보석', 0).position.set(0, 0.026, 0.0415);
  const lap = [-1, 1].map((s) => { // 어깨로 내려온 자락
    const g = new THREE.Group();
    g.position.set(s * 0.043, -0.006, -0.002);
    head.add(g);
    add(paint(new THREE.CylinderGeometry(0.0125, 0.0175, 0.046, 22, 26).scale(1, 1, 0.62).translate(s * 0.001, -0.02, 0), (c, x, y) => c.copy(Math.floor((y + 0.06) * 170) % 3 ? cG : cB)), PAINT, g, '두건 자락');
    return { g, s };
  });
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0275, 0.035, -0.002);
    head.add(g);
    add(new THREE.ConeGeometry(0.0155, 0.032, 22).scale(1, 1, 0.55), FUR, g, '귀');
    add(new THREE.ConeGeometry(0.009, 0.021, 18).scale(1, 1, 0.3).translate(0, -0.002, 0.007), ROSE, g, '귀속', 0);
    return { g, s };
  });
  const MUZ = { parent: head, c: [0, -0.0125, 0.027], r: [0.0185, 0.0115, 0.0125] };
  add(sph(...MUZ.r).translate(...MUZ.c), PALE, head, '주둥이');
  C.makeFace(HEAD, { eye: 0.031, gap: 0.0205, y: 0.004, mouthShape: MUZ, mouthY: -0.0165, mouthW: 0.0175, mouth: 'cat', blush: [0.031, -0.0085, 0.0135] });
  add(sph(0.0054, 0.0038, 0.004, 14, 10), ROSE, head, '코', 0.0012).position.set(0, -0.005, 0.0385);
  const beard = new THREE.Group(); // 끈으로 묶은 짧은 가짜 수염
  beard.position.set(0, -0.0265, 0.0265);
  head.add(beard);
  add(paint(new THREE.CylinderGeometry(0.0062, 0.0088, 0.021, 16, 12).translate(0, -0.009, 0), (c, x, y) => c.copy(Math.floor((y + 0.06) * 260) % 2 ? cB : cG)), PAINT, beard, '수염', 0.0016);

  // 태양 방패: 몸 둘레를 도는 금빛 고리 둘과 햇살
  const shield = new THREE.Group();
  shield.position.y = 0.09;
  core.add(shield);
  const SHINE = new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
  const glow = (g, to, nm) => { const m = add(g, SHINE, to, nm, 0); m.castShadow = false; m.userData.glow = true; return m; };
  const wheel = new THREE.Group();
  wheel.position.z = -0.062;
  shield.add(wheel);
  glow(new THREE.RingGeometry(0.084, 0.092, 48), wheel, '방패 고리');
  for (let i = 0; i < 12; i++) glow(new THREE.CircleGeometry(i & 1 ? 0.009 : 0.013, 3).rotateZ(PI / 2).translate(0, 0.107, 0).rotateZ((i / 12) * PI * 2), wheel, '햇살');
  const belt = glow(new THREE.TorusGeometry(0.088, 0.0022, 6, 56).rotateX(PI / 2), shield, '방패 띠');
  let shieldOn = true, sk = 1;

  hooks.lie = 0;
  hooks.topY = 0.225;
  hooks.bangX = 0;
  hooks.angerX = -0.06;
  hooks.sweatAt = [0.052, 0.165, 0.03];
  hooks.breath = 2.2;
  const bit = new THREE.IcosahedronGeometry(0.0065, 0), coin = new THREE.CylinderGeometry(0.0075, 0.0075, 0.002, 14), ray = new THREE.CircleGeometry(0.014, 3);
  hooks.hitFx = () => C.chips(bit, [GOLD, CLOTH, BLUE], core, 0.1, 5);
  hooks.dieFx = () => {};
  const coins = (n, y, v = 0.35) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; C.fall(coin, GOLD, C.at(core, Math.cos(a) * 0.03, y, Math.sin(a) * 0.03), new THREE.Vector3(Math.cos(a) * v, v * (0.9 + Math.random() * 0.5), Math.sin(a) * v), { life: 1.0 }); } };

  // P 에 더하는 것: sit 앉음 · thr 옥좌가 솟은 정도 · hx·hy·hz 머리 · bow 윗몸 숙임 · ra·rs 오른팔 앞으로·옆으로 · la·ls 왼팔 · st 지팡이 기울기 · step·gait 걸음 · ear 귀 눕힘 · tw 꼬리 · lit 지팡이 구슬 빛 · nap 두건 자락
  let ph = 0, gaitV = 1;
  const aim = (u, hits) => { // 줄마다 지팡이를 좌우로 휙휙: -1 ~ 1
    let v = -1;
    hits.forEach((h, i) => { v += (i & 1 ? -2 : 2) * smooth(seg(u, h - 0.2, h)); });
    return v;
  };
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { sit: 0, thr: 0, hx: 0, hy: 0, hz: 0, bow: 0, ra: 0.75, rs: 0.35, la: 0, ls: 0.25, st: 0, step: ph, gait: 0, ear: 0, tw: 0.3 * Math.sin(t * 1.7), lit: 0.15 });
    if (state === 'idle') { const c = t % 5.4; P.hy = 0.3 * Math.sin(PI * 2 * seg(c, 1.5, 3.6)); P.hx = -0.06; const tap = Math.sin(PI * seg(c, 4.3, 4.6)) + Math.sin(PI * seg(c, 4.7, 5.0)); P.ra += 0.18 * tap; return false; }
    if (state === 'walk') { ph += dt * 1.5 * gaitV; const w = Math.sin(ph * PI * 2); P.gait = 1; P.y = Math.abs(w) * 0.004; P.rz = 0.035 * w; P.hx = -0.1; P.la = 0.45 * w; P.ra = 0.8 + 0.15 * Math.max(0, w); return true; }
    if (state === 'sleep') { P.sit = P.thr = 1; const n = Math.max(0, Math.sin(t * 1.1)); P.hx = 0.12 + 0.28 * n; P.hz = 0.08 * Math.sin(t * 0.55); P.eyes = 'closed'; P.mouth = n > 0.6 ? 'o' : 'smile'; P.tw = 0.06 * Math.sin(t); P.ra = 0.6; P.rs = 0.6; return true; }
    if (state === 'wake') { // 번쩍 눈을 뜸 → 옥좌에서 벌떡 → 지팡이를 높이
      const w = smooth(seg(u, 0.55, 0.95)), up = smooth(seg(u, 0.95, 1.25)) * (1 - smooth(seg(u, 1.7, 2.0)));
      P.sit = 1 - w; P.thr = 1 - smooth(seg(u, 0.75, 1.15)); P.hx = 0.35 * (1 - seg(u, 0.15, 0.35)) - 0.2 * up; P.hz = 0.1 * Math.sin(u * 30) * seg(u, 0.3, 0.4) * (1 - seg(u, 0.5, 0.6)); P.y = 0.02 * Math.sin(PI * seg(u, 0.55, 0.95)); P.ra = 0.75 + 1.7 * up; P.la = 0.3 * up; P.ls = 0.25 + 0.6 * up; P.lit = up;
      P.eyes = u < 0.25 ? 'closed' : u < 0.7 ? 'wide' : 'open'; P.mouth = u > 1 ? 'grit' : 'o';
      if (once('p', 0.95)) C.puffs(core, 0.01, 7, { size: 0.7, spread: 0.07, rise: 0.03 }); if (once('c', 1.2)) coins(8, 0.1);
      return true;
    }
    if (state === 'bite') { // 지팡이를 들었다가 앞으로 톡
      const w = smooth(seg(u, 0.05, 0.4)) * (1 - seg(u, 0.44, 0.55)), h = smooth(seg(u, 0.44, 0.55)) * (1 - smooth(seg(u, 0.75, 1.1)));
      P.ra = 0.75 + 1.5 * w + 0.45 * h; P.st = -0.5 * w + 1.15 * h; P.bow = -0.1 * w + 0.22 * h; P.hx = -0.05 * h; P.z = 0.02 * h; P.lit = 0.2 + 0.8 * h; P.eyes = 'angry'; P.mouth = 'grit'; P.la = -0.4 * h;
      return true;
    }
    if (state === 'stroke' || state === 'strokeRage') { // 지팡이를 앞으로 내밀고 좌우로 휙휙 그음
      const H = PARAO_MOTIONS[state].hits, D = PARAO_MOTIONS[state].dur, up = smooth(seg(u, 0.05, H[0] - 0.3)) * (1 - smooth(seg(u, H.at(-1) + 0.2, D - 0.05))), v = aim(u, H);
      P.ra = 0.75 + 0.95 * up; P.rs = 0.35 * (1 - up) + 0.1; P.st = 0.95 * up; P.ry = 0.42 * v * up; P.hy = -0.25 * v * up; P.bow = 0.1 * up; P.la = -0.35 * up; P.ls = 0.55 * up + 0.2; P.lit = up; P.eyes = 'angry'; P.mouth = 'grit';
      H.forEach((h, i) => { P.sy *= 1 - 0.05 * bounce(u - h, 8, 24); if (once(`s${i}`, h)) C.chips(bit, [GEM, GOLD], staff, 0.11, 4); });
      return true;
    }
    if (state === 'ball') { // 두 손을 모아 공을 들어 올렸다가 앞발로 톡 굴림 (1.1초)
      const w = smooth(seg(u, 0.1, 0.7)) * (1 - seg(u, 0.98, 1.1)), h = seg(u, 0.98, 1.1) * (1 - smooth(seg(u, 1.35, 1.8)));
      P.la = 2.3 * w + 0.9 * h; P.ls = 0.1; P.bow = -0.14 * w + 0.3 * h; P.hx = -0.15 * w; P.z = 0.02 * h; P.ear = -0.2 * w; P.tw = 0.8 * Math.sin(u * 14) * w; P.eyes = w > 0.3 ? 'happy' : 'angry'; P.mouth = 'cat';
      return true;
    }
    if (state === 'sun' || state === 'sunRage') { // 지팡이를 하늘로: 구슬이 점점 밝아지다 번쩍
      const at = PARAO_MOTIONS[state].at, up = smooth(seg(u, 0.05, 0.5)) * (1 - smooth(seg(u, at + 0.35, at + 0.9)));
      P.ra = 0.75 + 2.15 * up; P.rs = 0.35 - 0.2 * up; P.st = 0.15 * up; P.la = 2.4 * up; P.ls = 0.25 + 0.35 * up; P.hx = -0.42 * up; P.bow = -0.1 * up; P.y = 0.004 * up * Math.abs(Math.sin(u * 5)); P.lit = 0.2 + 1.6 * seg(u, 0.3, at) * up; P.ear = 0.25 * up; P.eyes = u < at ? 'closed' : 'angry'; P.mouth = up > 0.3 ? 'gape' : 'cat';
      if (u > at) P.sy *= 1 - 0.08 * bounce(u - at, 7, 22);
      return true;
    }
    if (state === 'tap') { // 멀리 있는 거울을 향해 지팡이로 톡
      const w = smooth(seg(u, 0.1, 0.5)) * (1 - seg(u, 0.58, 0.7)), h = seg(u, 0.58, 0.7) * (1 - smooth(seg(u, 0.85, 1.25)));
      P.rs = 0.35 + 0.8 * w + 1.1 * h; P.ra = 0.75 + 0.8 * w; P.st = 0.3 * h; P.hy = -0.4 * (w + h); P.hz = 0.1 * h; P.lit = h; P.eyes = 'happy'; P.mouth = 'cat';
      return true;
    }
    if (state === 'howl') { // 지팡이 끝으로 바닥을 쿵 쿵
      const k = smooth(seg(u, 0.05, 0.3)) * (1 - smooth(seg(u, 1.7, 1.95))), b = Math.max(Math.sin(PI * seg(u, 0.3, 0.65)), Math.sin(PI * seg(u, 0.75, 1.1)));
      P.ra = 0.75 + 0.5 * b * k; P.la = 1.4 * k; P.ls = 0.5 * k + 0.2; P.hx = -0.2 * k; P.lit = b; P.mouth = 'gape'; P.eyes = 'angry';
      if (once('a', 0.65) || once('b', 1.1)) C.puffs(staff, -0.06, 4, { size: 0.6, spread: 0.03, rise: 0.02 });
      return true;
    }
    if (state === 'phase') { const k = Math.sin(PI * seg(u, 0.1, 1.6)); P.x = Math.sin(u * 52) * 0.003 * (1 - seg(u, 1.2, 1.5)); P.red = P.anger = k; P.ra = 0.75 + 1.2 * k; P.la = 1.2 * k; P.ls = 0.25 + 0.5 * k; P.hx = -0.2 * k; P.ear = 0.8 * k; P.lit = k; P.eyes = 'angry'; P.mouth = 'gape'; return true; }
    if (state === 'down') { // 되돌아온 햇빛에 눈부셔: 두 손으로 눈을 가리고 주저앉음
      const k = Math.min(1, outBack(seg(u, 0, 0.35)));
      P.sit = 0.9 * k; P.bow = 0.16 * k; P.hx = 0.18 * k; P.hz = 0.12 * Math.sin(t * 3.4) * k; P.la = 2.25 * k + 0.06 * Math.sin(t * 9); P.ls = 0.25 - 0.6 * k; P.ra = 0.75 + 0.2 * k; P.rs = 0.35 + 0.9 * k; P.st = -0.5 * k; P.ear = 0.9 * k; P.eyes = 'dizzy'; P.mouth = 'wavy'; P.lit = 0; P.sy *= 1 - 0.1 * bounce(u - 0.25, 6, 20);
      if (once('s', 0.02)) for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; C.fall(ray, GOLD, C.at(core, Math.sin(a) * 0.09, 0.09 + Math.cos(a) * 0.06, -0.02), new THREE.Vector3(Math.sin(a) * 0.4, 0.3 + Math.cos(a) * 0.25, (Math.random() - 0.5) * 0.3), { life: 1.0, outline: 0 }); }
      if (once('p', 0.25)) C.puffs(core, 0.01, 7, { size: 0.7, spread: 0.07, rise: 0.03 });
      return true;
    }
    if (state === 'die') { // 휘청 → 껄껄 → 옥좌가 솟아 앉으며 "합격이다" → 금화 반짝이며 사라짐
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const w = Math.sin(PI * seg(u, 0.05, 0.75)), s = smooth(seg(u, 0.95, 1.35)), n = seg(u, 1.6, 1.8) * (1 - seg(u, 3.2, 3.5));
      P.rz = 0.12 * Math.sin(u * 12) * w; P.bow = 0.2 * w; P.ear = w; P.sit = s; P.thr = outBack(seg(u, 0.75, 1.2)); P.y = 0.022 * Math.sin(PI * seg(u, 0.95, 1.35));
      P.la = 1.9 * n; P.ls = 0.25 + 0.15 * n * Math.sin(u * 7); P.hx = 0.14 * n * Math.abs(Math.sin(u * 4)) - 0.05; P.ra = 0.6; P.rs = 0.6; P.lit = 0.2 + 0.6 * n;
      P.eyes = u < 0.75 ? 'squint' : u < 1.3 ? 'open' : 'happy'; P.mouth = u < 0.75 ? 'wavy' : u > 1.6 && u < 2.6 && Math.sin(u * 14) > 0 ? 'o' : 'cat';
      if (once('p', 0.8)) C.puffs(core, 0.01, 8, { size: 0.7, spread: 0.08, rise: 0.03 }); if (once('c', 1.6)) coins(14, 0.16, 0.42); if (once('c2', 3.9)) coins(10, 0.08, 0.3);
      if (u > 3.9) P.show = 1 - smooth(seg(u, 3.9, 4.35));
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.ra = 0.75 + 0.7 * Math.sin(PI * seg(u, 0.1, 1)); P.ear = state === 'angry' ? 0.6 : 0; }
    return false;
  };
  hooks.apply = (P, { state, t, dt }) => {
    const sit = P.sit;
    throne.visible = P.thr > 0.02;
    throne.scale.set(1, Math.max(0.02, P.thr), 1);
    trunk.position.set(0, 0.026 * sit * P.thr - 0.026 * sit * (1 - P.thr), -0.004 * sit);
    for (const L of legs) {
      const p = (P.step + (L.s > 0 ? 0 : 0.5)) * PI * 2;
      L.g.rotation.x = -1.3 * sit + Math.sin(p) * 0.55 * P.gait;
      L.g.position.set(L.s * (0.019 + 0.004 * sit), 0.044 - 0.004 * sit + 0.008 * Math.max(0, Math.cos(p)) * P.gait, 0.002 + 0.02 * sit);
    }
    hips.rotation.x = P.bow;
    for (const a of arms) {
      const f = a.s < 0 ? P.ra : P.la, o = a.s < 0 ? P.rs : P.ls;
      a.g.rotation.set(-f, 0, a.s * o);
    }
    staff.rotation.set(P.ra + P.st + 0.0, 0, P.rs * (P.ra > 1.8 ? 0.4 : 1));
    GEM.emissiveIntensity = P.lit;
    gem.scale.setScalar(1 + 0.45 * P.lit);
    tail.rotation.set(0.15 * sit, P.tw, 0);
    head.rotation.set(P.hx - 0.5 * P.bow, P.hy, P.hz);
    for (const { g, s } of ears) g.rotation.set(-0.4 * Math.max(0, P.ear), 0, -s * (0.36 + 0.35 * P.ear));
    for (const { g, s } of lap) g.rotation.set(-0.4 * P.hx, 0, s * 0.08 - 0.5 * P.hz);
    beard.rotation.x = -0.4 * P.hx + 0.12 * Math.sin(t * 2.3);
    const want = shieldOn && !['sleep', 'die', 'down', 'gone'].includes(state) ? 1 : 0;
    sk += (want - sk) * Math.min(1, dt * (want ? 4 : 14));
    shield.visible = sk > 0.02;
    shield.scale.setScalar(Math.max(0.02, sk));
    wheel.rotation.z = t * 0.5;
    belt.rotation.set(0.16 * Math.sin(t * 1.3), 0, 0.16 * Math.cos(t * 1.3));
    SHINE.opacity = sk * (0.62 + 0.16 * Math.sin(t * 3));
  };
  // forestboss.js 가 부름: 태양 방패가 있는지 · 걷는 빠르기
  C.api.setShield = (v) => { shieldOn = !!v; };
  C.api.setSpeed = (v) => { gaitV = Math.max(0.6, Math.min(2, v / 0.09)); };
  return C.api;
}
