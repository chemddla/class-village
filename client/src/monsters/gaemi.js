// 모래시계 개미귀신: 모래시계 굴의 보스 (Lv45, shared/dungeon.js DUNGEONS[3] · 싸움은 forestboss.js · 기믹은 pitgimmick.js)
// 개미지옥 한가운데 모래에 반쯤 묻힌 통통한 벌레: 커다란 집게턱 둘 · 뽀송뽀송한 모래빛 몸 · 등에 짊어진 나무 모래시계(정말 뒤집힘)
// 쓰러지면 허물을 벗고 날개 넷 달린 명주잠자리가 되어 날아간다 (개미귀신은 명주잠자리의 애벌레)
// 동작 이름·닿는 때(hit)는 forestboss.js 가 같은 표에서 읽는다
import * as THREE from 'three';
import { createCritter, taperTube, PI, seg, smooth, lerp, outBack } from './forestkit.js';
import { createHourglass } from '../hourglass.js';

export const GAEMI_MOTIONS = {
  sleep: { label: '잠 (모래 속)', loop: true },
  wake: { label: '깨어남', dur: 1.8 },
  idle: { label: '대기', loop: true },
  bite: { label: '집게턱 콱', dur: 1.2, hit: 0.55 },
  splat: { label: '모래 끼얹기', dur: 1.6, hit: 0.75 },
  flip: { label: '모래시계 뒤집기', dur: 6.8, from: 1.5, to: 6.5 }, // from ~ to 동안 모래가 흐름
  howl: { label: '전갈 부르기', dur: 2.0, hit: 1.1 },
  phase: { label: '분노', dur: 1.6 },
  down: { label: '밀려나와 버둥 (무너짐)', loop: true },
  die: { label: '명주잠자리가 됨', dur: 4.2 },
};

export function createGaemi({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '모래시계 개미귀신', motions: GAEMI_MOTIONS, top: 0.15, fxParent, onDone, outlineScale, lift: 0 });
  const { core, add, mat, hooks } = C;
  const SKIN = mat('#dcb27a', 0.8), DARK = mat('#b9854e', 0.8), BELLY = mat('#f6dfb4', 0.85), JAW = mat('#7c4a2c', 0.4), TIP = mat('#e9c48e', 0.4), HAIR = mat('#8f6238', 0.8), SAND = mat('#e7c688', 0.95);
  const WOOD = mat('#a5673c', 0.7), GOLD = mat('#f0c558', 0.3), GRAIN = mat('#ffbe2e', 0.8);
  const GLASS = new THREE.MeshStandardMaterial({ color: '#dff4ff', roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false });
  const WING = new THREE.MeshBasicMaterial({ color: '#e2f6ff', transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
  const sph = (x, y, z, w = 24, h = 16) => new THREE.SphereGeometry(1, w, h).scale(x, y, z);

  // 둘레에 쌓인 모래 (늘 땅에)
  const mound = add(new THREE.LatheGeometry([[0.116, -0.002], [0.1, 0.01], [0.084, 0.019], [0.07, 0.016], [0.05, 0.006], [0.0001, 0.003]].map((v) => new THREE.Vector2(...v)), 40), SAND, core, '모래 둔덕', 0);
  { const p = mound.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) * (1 + 0.28 * Math.sin(a * 5 + 1) + 0.18 * Math.sin(a * 9))); } mound.geometry.computeVertexNormals(); }

  const bug = new THREE.Group();
  core.add(bug);
  // 통통한 몸: 마디 셋이 뒤로 갈수록 작아짐
  for (const [y, z, x, h, d, m] of [[0.03, -0.004, 0.056, 0.042, 0.046, SKIN], [0.027, -0.04, 0.047, 0.036, 0.036, DARK], [0.022, -0.068, 0.033, 0.026, 0.028, SKIN]]) add(sph(x, h, d), m, bug, '몸').position.set(0, y, z);
  add(sph(0.046, 0.03, 0.05), BELLY, bug, '배', 0).position.set(0, 0.014, 0.006);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { // 옆구리 털
    const m = add(new THREE.ConeGeometry(0.0042, 0.021, 7).translate(0, 0.0105, 0), HAIR, bug, '털', 0.001);
    m.position.set(s * (0.05 - i * 0.004), 0.042 - i * 0.002, 0.016 - i * 0.024); m.rotation.set(-0.25 * i, 0, -s * 0.95);
  }
  // 앞발 둘 (모래를 짚음)
  const paws = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.046, 0.024, 0.026);
    bug.add(g);
    add(new THREE.CapsuleGeometry(0.0085, 0.022, 5, 12).rotateX(PI / 2).translate(0, 0, 0.018), DARK, g, '앞발');
    add(sph(0.0115, 0.008, 0.012, 16, 10), TIP, g, '앞발 끝').position.z = 0.037;
    return { g, s };
  });
  // 머리 · 집게턱
  const head = new THREE.Group();
  head.position.set(0, 0.046, 0.04);
  bug.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.044, 0.031, 0.032] };
  add(sph(...HEAD.r, 32, 22), SKIN, head, '머리');
  C.makeFace(HEAD, { eye: 0.029, gap: 0.0195, y: 0.0085, mouthY: -0.0095, mouthW: 0.017, blush: [0.03, -0.003, 0.0135] });
  for (const s of [-1, 1]) { const f = add(new THREE.CapsuleGeometry(0.0028, 0.018, 4, 8).translate(0, 0.012, 0), DARK, head, '더듬이', 0.001); f.position.set(s * 0.018, 0.026, 0.008); f.rotation.set(0.35, 0, -s * 0.5); add(sph(0.0052, 0.0052, 0.0052, 12, 8), TIP, f, '더듬이 끝', 0.001).position.y = 0.025; }
  const c0 = new THREE.Color('#7c4a2c'), c1 = new THREE.Color('#e9c48e');
  const JAWS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 });
  const jaws = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.031, -0.012, 0.016);
    head.add(g);
    add(taperTube([[0, 0, 0], [s * 0.024, 0.002, 0.02], [s * 0.026, 0.006, 0.05], [s * 0.004, 0.009, 0.076], [-s * 0.018, 0.009, 0.082]], (t) => 0.0105 * (1 - t) ** 0.6 + 0.0012, (c, t) => c.copy(c0).lerp(c1, seg(t, 0.55, 1)), { n: 36, cap: true }), JAWS, g, '집게턱');
    for (const [x, z, k] of [[0.018, 0.038, 1], [0.016, 0.057, 0.8]]) { const m = add(new THREE.ConeGeometry(0.0052 * k, 0.02 * k, 9).translate(0, 0.009 * k, 0), TIP, g, '턱 이', 0.001); m.position.set(s * x, 0.005, z); m.rotation.z = s * PI / 2; }
    return { g, s };
  });
  // 등의 모래시계 (멜빵 띠 · 받침)
  const pack = new THREE.Group();
  pack.position.set(0, 0.063, -0.03);
  bug.add(pack);
  const HM = { wood: WOOD, gold: GOLD, glass: GLASS, sand: GRAIN };
  const hour = createHourglass((geo, key, parent, nm) => { const m = add(geo, HM[key], parent, nm, key === 'wood' ? 0.02 : key === 'gold' && nm === '기둥' ? 0.014 : 0); if (key === 'glass') m.castShadow = false; return m; });
  hour.group.scale.setScalar(0.092);
  pack.add(hour.group);
  add(new THREE.CylinderGeometry(0.03, 0.036, 0.012, 20).translate(0, -0.003, 0), WOOD, pack, '받침');
  add(new THREE.TorusGeometry(0.049, 0.0042, 10, 44).scale(1.115, 0.85, 1.3), WOOD, bug, '멜빵', 0.0014).position.set(0, 0.03, -0.014);

  // 명주잠자리 (쓰러진 뒤)
  const fly = new THREE.Group();
  fly.visible = false;
  core.add(fly);
  add(new THREE.CapsuleGeometry(0.0085, 0.075, 6, 14).rotateX(PI / 2).translate(0, 0, -0.03), mat('#9fd8c8', 0.5), fly, '명주잠자리 몸');
  add(sph(0.021, 0.019, 0.019), mat('#c9efe2', 0.5), fly, '명주잠자리 머리').position.set(0, 0.006, 0.026);
  const INKM = mat('#3a2318', 0.5), ROSE = mat('#ff9fa8', 0.8);
  for (const s of [-1, 1]) {
    const smile = add(new THREE.TorusGeometry(0.0042, 0.0012, 6, 12, PI), INKM, fly, '눈', 0); smile.position.set(s * 0.009, 0.008, 0.0432); smile.rotation.y = s * 0.42;
    add(sph(0.0034, 0.0022, 0.0015, 10, 8), ROSE, fly, '볼', 0).position.set(s * 0.014, 0.002, 0.041);
  }
  const wings = [-1, 1].flatMap((s) => [[0.004, 0.095, 0.02, 0], [-0.016, 0.08, 0.018, 1]].map(([z, len, w, k]) => {
    const g = new THREE.Group();
    g.position.set(s * 0.005, 0.01, z);
    fly.add(g);
    const m = add(new THREE.CircleGeometry(1, 28).scale(len / 2, w, 1).rotateX(-PI / 2).translate(s * len / 2, 0, 0), WING, g, '날개', 0); m.castShadow = false; m.userData.glow = true; // 아래에서 봐도 어두워지지 않게
    m.rotation.y = s * (k ? 0.3 : -0.12);
    return { g, s, k };
  }));

  hooks.lie = 0;
  hooks.topY = 0.17;
  hooks.markZ = 0.03;
  hooks.angerX = -0.05;
  hooks.sweatAt = [0.036, 0.08, 0.05];
  hooks.dust = 'sand';
  hooks.breath = 1.8;
  const bit = new THREE.IcosahedronGeometry(0.006, 0), grain = new THREE.SphereGeometry(0.005, 10, 8);
  const sandUp = (n, r = 0.075, up = 0.09) => { for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2; C.drift(grain, SAND, C.at(core, Math.sin(a) * r, 0.02, Math.cos(a) * r), { life: 0.6 + Math.random() * 0.4, size: 0.6 + Math.random() * 0.8, v: new THREE.Vector3(Math.sin(a) * 0.05, up * (0.6 + Math.random()), Math.cos(a) * 0.05) }); } };
  hooks.hitFx = () => C.chips(bit, [SAND, SKIN], core, 0.05, 5);
  hooks.dieFx = () => {};

  // P 에 더하는 것: sink 모래에 묻힌 정도 (0 반쯤 ~ 1 쏙, - 밀려나옴) · jaw 집게턱 벌림 · lunge 앞으로 · hx·hy 머리 · paw 앞발 · over 뒤집힘 · fly 명주잠자리 · bug 애벌레 크기
  let sandIn = false, fill = 0.1, turnK = 0;
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { sink: 0, jaw: 0.25, lunge: 0, hx: 0, hy: 0, paw: 0, over: 0, fly: 0, bug: 1 });
    turnK = 0;
    if (state !== 'flip') fill += (0.1 - fill) * Math.min(1, dt * 0.4);
    if (state === 'idle') { const c = t % 3.2; P.jaw = 0.25 + 0.3 * Math.sin(PI * seg(c, 0.4, 0.7)) + 0.3 * Math.sin(PI * seg(c, 0.8, 1.1)); P.hy = 0.22 * Math.sin(PI * 2 * seg(c, 1.4, 3.0)); P.y = 0.002 * Math.sin(t * 1.8); return false; }
    if (state === 'sleep') { P.sink = 0.95; P.jaw = 0.55 + 0.08 * Math.sin(t * 1.5); P.eyes = 'closed'; return true; }
    if (state === 'wake') { // 모래가 부글부글 → 불쑥 솟아 집게를 딱딱
      P.x = Math.sin(u * 50) * 0.002 * (1 - seg(u, 0.6, 0.8));
      P.sink = 0.95 * (1 - outBack(seg(u, 0.6, 0.95)));
      P.jaw = 0.4 + 0.5 * smooth(seg(u, 0.9, 1.1)) - 0.8 * Math.sin(PI * seg(u, 1.15, 1.3)) * 0.9 - 0.7 * Math.sin(PI * seg(u, 1.4, 1.55));
      P.eyes = 'angry';
      if (once('a', 0.2)) sandUp(6); if (once('b', 0.65)) sandUp(16, 0.08, 0.16);
      return true;
    }
    if (state === 'bite') { // 턱을 쩍 벌리고 뒤로 → 앞으로 콱
      const w = smooth(seg(u, 0, 0.38)) * (1 - seg(u, 0.44, 0.55)), h = smooth(seg(u, 0.42, 0.55)) * (1 - smooth(seg(u, 0.8, 1.15)));
      P.lunge = 0.045 * h - 0.02 * w; P.jaw = 0.25 + 0.75 * w - 0.35 * h; P.hx = -0.3 * w + 0.15 * h; P.sink = 0.25 * w - 0.25 * h;
      P.eyes = 'angry'; P.mouth = w > 0.3 ? 'wide' : 'grit';
      return true;
    }
    if (state === 'splat') { // 머리로 모래를 푹 떠서 휙 끼얹음
      const w = smooth(seg(u, 0, 0.5)) * (1 - seg(u, 0.6, 0.75)), h = Math.sin(PI * seg(u, 0.6, 1.2));
      P.hx = 0.5 * w - 0.65 * h; P.sink = 0.35 * w; P.paw = h; P.jaw = 0.25 + 0.5 * h; P.eyes = 'angry'; P.mouth = 'grit';
      if (once('f', 0.7)) sandUp(12, 0.05, 0.2);
      return true;
    }
    if (state === 'flip') { // 몸을 낮춰 등의 모래시계를 빙글 (안으로: 반 바퀴 · 밖으로: 한 바퀴) → 모래가 흐르는 동안 끙차끙차
      const { from, to } = GAEMI_MOTIONS.flip, low = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, to - 0.2, to + 0.2))), on = seg(u, from, from + 0.3) * (1 - seg(u, to - 0.2, to));
      turnK = smooth(seg(u, 0.35, 1.25));
      fill = lerp(fill, sandIn ? 0.95 - 0.6 * seg(u, from, to) : 0.05, u < from ? Math.min(1, dt * 6) : 1);
      P.sink = 0.05 * low; P.hx = -0.12 * low; P.rz = 0.03 * on * Math.sin(u * 9); P.paw = 0.5 * on * (0.5 + 0.5 * Math.sin(u * 9)); P.jaw = 0.2 + 0.25 * on * (0.5 + 0.5 * Math.sin(u * 9));
      P.eyes = u < from ? 'angry' : 'squint'; P.mouth = 'grit';
      return true;
    }
    if (state === 'howl') { // 턱을 딱딱딱 부딪혀 부름
      const h = smooth(seg(u, 0.1, 0.35)) * (1 - smooth(seg(u, 1.6, 1.95)));
      P.sink = -0.2 * h; P.hx = -0.3 * h; P.jaw = 0.25 + h * (0.35 + 0.45 * Math.sin(u * 26)); P.mouth = 'wide'; P.eyes = 'angry';
      if (once('f', 1.0)) sandUp(10);
      return true;
    }
    if (state === 'phase') {
      P.x = Math.sin(u * 55) * 0.003 * (1 - seg(u, 1.2, 1.5)); P.red = Math.sin(PI * seg(u, 0.1, 1.5)); P.sink = -0.25 * P.red; P.jaw = 0.4 + 0.5 * Math.abs(Math.sin(u * 8));
      P.eyes = 'angry'; P.mouth = 'grit'; P.anger = P.red;
      if (once('f', 0.3)) sandUp(12, 0.08, 0.14);
      return true;
    }
    if (state === 'down') { // 모래에서 밀려나와 발라당: 배를 보이고 버둥버둥 → 6.6초쯤 다시 파고듦
      const f = outBack(seg(u, 0, 0.45)) * (1 - smooth(seg(u, 6.5, 6.95)));
      P.over = f; P.sink = -0.35 * f; P.paw = f * Math.sin(u * 13); P.jaw = 1.05 + 0.2 * Math.sin(u * 9) * f; P.x = 0.006 * f * Math.sin(u * 5);
      P.y = 0.04 * Math.sin(PI * seg(u, 0, 0.4));
      P.eyes = 'dizzy'; P.mouth = 'wavy';
      if (once('f', 0.03)) sandUp(20, 0.08, 0.2);
      return true;
    }
    if (state === 'hit') { // 움찔 (둘레 모래는 그대로 두고 몸만)
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0; P.sink = 0.45 * Math.exp(-5 * u) * Math.cos(u * 18); P.hx = -0.45 * Math.exp(-5 * u); P.jaw = 0.25 + 0.5 * Math.exp(-4 * u);
      P.eyes = u < 0.6 ? 'squint' : 'open'; P.mouth = u < 0.5 ? 'o' : 'frown';
      return true;
    }
    if (state === 'die') { // 비틀 → 모래 속으로 쏙 → 반짝이며 명주잠자리가 날아오름
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      P.rz = 0.14 * Math.sin(u * 14) * (1 - seg(u, 0.5, 1.0)); P.sink = 1.7 * smooth(seg(u, 0.45, 1.15)); P.jaw = 0.5;
      P.eyes = 'dead'; P.mouth = 'wavy'; P.limp = 1;
      P.bug = 1 - seg(u, 1.05, 1.15);
      if (once('a', 0.6)) sandUp(10); if (once('b', 1.35)) sandUp(22, 0.04, 0.2);
      P.fly = u < 1.35 ? 0 : outBack(seg(u, 1.35, 1.75));
      P.up = u;
      if (u > 3.7) P.fly *= 1 - smooth(seg(u, 3.7, 4.15));
      return true;
    }
    return false;
  };
  hooks.apply = (P, { u, t }) => {
    mound.position.y = -P.y; // 놀라 폴짝할 때도 모래는 땅에 그대로
    bug.visible = P.bug > 0.02;
    bug.scale.setScalar(Math.max(0.02, P.bug ?? 1));
    // 밀려나옴: 모래시계를 깔고 뒤로 발라당 (얼굴과 배가 위로 보임)
    bug.rotation.x = -1.05 * P.over;
    bug.position.set(0, -0.016 - 0.075 * P.sink, P.lunge + 0.01 * P.over);
    head.rotation.set(P.hx + 0.3 * P.over, P.hy, 0);
    for (const { g, s } of jaws) g.rotation.set(0, s * (P.jaw * 0.75 - 0.12), 0);
    for (const { g, s } of paws) g.rotation.set(0.25 - 0.8 * Math.max(0, P.paw) + 0.3 * Math.min(0, P.paw), s * 0.45, 0);
    hour.set(fill, fill > 0.08, turnK > 0 && turnK < 1 ? turnK * PI * (sandIn ? 1 : 2) : 0);
    if (P.sink > 0.6 || P.over > 0.3) { P.anger = 0; P.sweat = false; }
    fly.visible = P.fly > 0.02;
    if (fly.visible) {
      const k = Math.max(0, u - 1.4);
      fly.scale.setScalar(1.5 * P.fly);
      fly.position.set(0.05 * Math.sin(k * 2.2), 0.05 + 0.055 * k + 0.02 * k * k, 0.03 * Math.sin(k * 1.5));
      fly.rotation.set(-0.35, 0.5 * Math.sin(k * 1.6), 0.15 * Math.sin(k * 2.2));
      for (const { g, s, k: b } of wings) g.rotation.z = s * (0.25 + 0.6 * Math.sin(t * 26 + b * 0.9));
    }
  };
  // forestboss.js 가 부름: 이번 뒤집기가 안으로인지 (위에 모래가 많음)
  C.api.setSand = (v) => { sandIn = !!v; };
  return C.api;
}
