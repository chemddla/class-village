// 대왕 다람쥐: 깊은 숲 던전 '도토리 굴'의 보스 (Lv25~40). 도토리 다람쥐보다 훨씬 크고 볼이 빵빵하다.
// 머리에 도토리 깍정이와 잎으로 엮은 왕관을 쓰고, 목에는 도토리 목걸이, 등 뒤로 줄무늬 복슬 꼬리.
// 동작: 잠(꼬리를 이불처럼 덮음) · 깨어남(기지개·하품) · 걷기(폴짝) · 할퀴기 · 도토리 던지기(볼에서 꺼내 휙)
//   · 데굴데굴 구르기(몸을 말아 굴러 옴) · 더미 속으로 쏙(숨기) · 튀어나오기(쾅) · 어질어질(들킴) · 분노
// 싸움(언제 무엇을 하는지·바닥 예고·숨는 더미)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
// forestboss.js 가 함께 쓰는 동작 이름: bite(작은 공격) · splat(던지기) · dash(구르기) 는 물감통 대장·늑대 우두머리와 같은 이름
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, outBack, wobble, lerp } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · dash 는 run 동안 앞으로 구른다 — forestboss.js 가 같은 값을 쓴다
export const DARAM_MOTIONS = {
  sleep: { label: '잠 (꼬리 이불)', loop: true },
  wake: { label: '깨어남 (기지개)', dur: 2.3 },
  walk: { label: '걷기 (폴짝폴짝)', loop: true },
  bite: { label: '할퀴기', dur: 1.1, hit: 0.45 },
  splat: { label: '도토리 던지기', dur: 1.6, hit: 0.75 },
  dash: { label: '데굴데굴 구르기', dur: 2.3, run: [0.9, 1.7] },
  burrow: { label: '더미 속으로 쏙', dur: 1.1 },
  hide: { label: '숨음', loop: true },
  pop: { label: '튀어나오기', dur: 1.4, hit: 0.35 },
  dizzy: { label: '어질어질 (들킴)', dur: 3.2 },
  phase: { label: '분노', dur: 1.8 },
};

const TOP = 0.17;

export function createDaram({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '대왕 다람쥐', motions: DARAM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const FUR = mat('#b5602c', 0.85);
  const FUR2 = mat('#cf7f42', 0.95); // 꼬리 (조금 밝게)
  const STRIPE = mat('#6a3a1f', 0.9); // 꼬리·등 줄무늬
  const BELLY = mat('#f7e6c8', 0.9);
  const DARK = mat('#5a3420', 0.8);
  const NUT = mat('#b9783e', 0.5);
  const CAP = mat('#7f5531', 0.95);
  const LEAF = mat('#6f9e3a', 0.8);
  const PINK = mat('#f0a0a0', 0.9);
  const CLAW = mat('#f6efe0', 0.5);
  const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);

  // 몸통: 배가 볼록한 동그란 몸 · 크림색 배 · 등에 짙은 줄 하나
  add(sph(1, 24, 18).scale(0.044, 0.046, 0.041).translate(0, 0.048, 0), FUR, core, '몸');
  add(sph(1, 18, 14).scale(0.031, 0.035, 0.016).translate(0, 0.045, 0.029), BELLY, core, '배');
  add(sph(1, 14, 10).scale(0.009, 0.03, 0.02).translate(0, 0.058, -0.031), STRIPE, core, '등줄');
  // 뒷발 (크고 납작)
  for (const s of [-1, 1]) add(sph(1, 12, 8).scale(0.015, 0.008, 0.021).translate(s * 0.023, 0.007, 0.018), DARK, core, '발');

  // 머리
  const head = new THREE.Group();
  head.position.set(0, 0.09, 0.008);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.02, 0], r: [0.039, 0.034, 0.034] };
  add(sph(1, 24, 18).scale(...HEAD.r).translate(...HEAD.c), FUR, head, '머리');
  // 볼주머니: 늘 빵빵 (도토리를 꺼내면 홀쭉해졌다가 다시 차오름)
  const cheeks = [-1, 1].map((s) => {
    const o = add(sph(1, 16, 12).scale(0.016, 0.0135, 0.0135), BELLY, head, '볼');
    o.position.set(s * 0.022, 0.007, 0.018);
    return o;
  });
  const nose = add(sph(0.005, 10, 8), DARK, head, '코');
  nose.position.copy(C.onShape(HEAD, 0, 0.014, 0.002).p);
  C.makeFace(HEAD, { eye: 0.026, gap: 0.0145, y: 0.026, mouthY: 0.006, mouthW: 0.014, mouth: 'tooth', blush: [0.024, 0.012, 0.012] });
  // 귀: 쫑긋 (끝에 털)
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.027, 0.043, -0.006);
    g.rotation.z = -s * 0.3;
    head.add(g);
    add(new THREE.ConeGeometry(0.0095, 0.022, 10).translate(0, 0.011, 0), FUR, g, '귀');
    add(new THREE.ConeGeometry(0.005, 0.013, 8).translate(0, 0.009, 0.003), PINK, g, '귀안');
    add(new THREE.ConeGeometry(0.0035, 0.012, 6).translate(0, 0.026, 0), DARK, g, '귀털');
    return g;
  });
  // 왕관: 잎을 둥글게 엮은 테 + 앞·옆에 도토리 셋 (깍정이가 위로)
  const crown = new THREE.Group();
  crown.position.set(0, 0.049, -0.002);
  crown.rotation.x = -0.12;
  head.add(crown);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    const leaf = add(sph(1, 8, 6).scale(0.0055, 0.0115, 0.0022), LEAF, crown, '왕관잎');
    leaf.position.set(Math.sin(a) * 0.017, 0.005, Math.cos(a) * 0.017);
    leaf.rotation.set(0, a, 0);
    leaf.rotateX(-0.35);
  }
  const nutGeo = sph(1, 14, 10).scale(0.008, 0.0095, 0.008);
  const capGeo = new THREE.SphereGeometry(0.0086, 14, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.7, 1).translate(0, 0.003, 0);
  const stemGeo = new THREE.CylinderGeometry(0.0012, 0.0016, 0.005, 6).translate(0, 0.009, 0);
  const makeNut = (parent, nm = '도토리') => {
    const g = new THREE.Group();
    parent.add(g);
    add(nutGeo, NUT, g, nm);
    add(capGeo, CAP, g, '깍정이');
    add(stemGeo, DARK, g, '꼭지');
    return g;
  };
  for (const a of [0, -0.9, 0.9]) {
    const n = makeNut(crown, '왕관도토리');
    n.position.set(Math.sin(a) * 0.016, 0.013 + (a ? 0 : 0.003), Math.cos(a) * 0.016);
    n.scale.setScalar(a ? 0.8 : 1);
  }
  // 도토리 목걸이: 목둘레에 작은 도토리 다섯
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.42;
    const n = makeNut(core, '목걸이');
    n.position.set(Math.sin(a) * 0.034, 0.081 - Math.abs(i - 2) * 0.003, Math.cos(a) * 0.03);
    n.scale.setScalar(0.62);
    n.rotation.x = 0.3;
  }
  // 앞발 (할퀴기·던지기에 따로 움직임): 어깨 묶음 > 앞발 + 발톱 셋
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.033, 0.066, 0.02);
    core.add(g);
    add(sph(1, 12, 9).scale(0.009, 0.019, 0.009).translate(0, -0.012, 0.004), FUR, g, '팔');
    const paw = add(sph(1, 12, 9).scale(0.0095, 0.0085, 0.0095).translate(0, -0.026, 0.008), DARK, g, '앞발');
    for (const k of [-1, 0, 1]) add(new THREE.ConeGeometry(0.0018, 0.007, 6).rotateX(PI / 2).translate(k * 0.004, -0.029, 0.018), CLAW, g, '발톱');
    return { g, s, paw };
  });
  // 손에 쥐는 도토리 (던지기): 볼에서 꺼내 앞발 위로
  const held = arms.map(({ g }) => { const n = makeNut(g, '쥔도토리'); n.position.set(0, -0.03, 0.012); n.visible = false; return n; });

  // 꼬리: 등 뒤로 크게 말려 올라간 복슬 꼬리 · 가운데 짙은 줄무늬
  const tail = new THREE.Group();
  tail.position.set(0, 0.03, -0.036);
  core.add(tail);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.02, -0.036), new THREE.Vector3(0, 0.068, -0.054),
    new THREE.Vector3(0, 0.116, -0.044), new THREE.Vector3(0, 0.14, -0.014), new THREE.Vector3(0, 0.13, 0.008),
  ]);
  for (let i = 0; i <= 11; i++) {
    const s = i / 11;
    const p = curve.getPoint(s);
    const r = 0.015 + 0.019 * Math.sin(PI * Math.min(1, s * 1.05)) + 0.005 * s;
    const o = add(sph(r, 14, 10), i > 9 ? BELLY : FUR2, tail, '꼬리');
    o.position.copy(p);
    if (i > 1 && i < 10 && i % 2 === 0) { // 줄무늬: 꼬리 뒤쪽 면에 짙은 띠
      const st = add(sph(r * 0.55, 10, 8).scale(1.4, 0.5, 1), STRIPE, tail, '꼬리줄');
      st.position.copy(p).add(new THREE.Vector3(0, 0, -r * 0.62));
    }
  }

  hooks.lie = 0.045;
  hooks.sweatAt = [0.035, 0.13, 0.022];
  hooks.bangX = 0.05;
  hooks.angerX = -0.05;
  hooks.topY = TOP;
  const furBit = sph(0.007, 8, 6);
  const nutBit = sph(0.004, 6, 5);
  hooks.hitFx = () => C.chips(furBit, [FUR, BELLY], core, 0.06, 6);
  hooks.dieFx = () => { C.chips(furBit, [FUR, FUR2, BELLY], core, 0.06, 8); C.chips(nutBit, [NUT, CAP], core, 0.05, 8, 0.4); };
  const nutBurst = (n, speed) => C.chips(nutBit, [NUT, CAP, LEAF], core, 0.04, n, speed); // 도토리 부스러기·잎이 튐
  const zzz = new THREE.SphereGeometry(0.006, 10, 8);
  const ZMAT = new THREE.MeshStandardMaterial({ color: '#dff3ff', roughness: 0.2, transparent: true, opacity: 0.8 });

  hooks.pose = (P, { state, u, t, once }) => {
    // 부품 기본 자세
    P.hx = 0; P.hy = 0; P.hz = 0; // 머리
    P.tx = Math.sin(t * 1.5) * 0.06; P.tz = Math.sin(t * 1.1) * 0.08; // 꼬리 살랑
    P.arm = [[0, 0], [0, 0]]; // 앞발 [앞으로 들기, 바깥으로 벌리기]
    P.hold = 0; P.cheek = 1.25; P.ear = 0; P.ball = 0;
    if (state === 'idle') {
      // 배를 통통 두드리며 두리번
      const c = t % 7;
      const look = c > 3.8 && c < 5.4 ? Math.sin(seg(c, 3.8, 5.4) * PI * 2) : 0;
      P.hy = 0.45 * look;
      P.hz = Math.sin(t * 0.8) * 0.07;
      if (c < 1.6) { const pat = Math.abs(Math.sin(c * PI * 2.5)); P.arm = [[0.5 + 0.4 * pat, 0.1], [0.5 + 0.4 * (1 - pat), 0.1]]; P.eyes = 'happy'; P.mouth = 'cat'; }
      P.sy *= 1 + 0.012 * Math.sin(t * 4);
      return false;
    }
    if (state === 'sleep') {
      // 웅크려 앉아 꼬리를 앞으로 덮고 쿨쿨 (숨 쉴 때 볼이 들썩, 방울이 뽀글)
      const br = Math.sin(t * 1.6);
      P.sy = 0.86 + 0.02 * br;
      P.sxz = 1.06 - 0.01 * br;
      P.hx = 0.45;
      P.eyes = 'closed'; P.mouth = 'cat';
      P.tx = 0.95; P.tz = 0.05 * br;
      P.arm = [[0.9, -0.2], [0.9, -0.2]];
      P.cheek = 1.3 + 0.06 * br;
      P.ear = -0.5;
      if (t % 1.8 < 0.02) C.drift(zzz, ZMAT, C.at(head, 0.02, 0.03, 0.03), { life: 1.6, size: 1 + Math.random() * 0.5, v: new THREE.Vector3(0.01, 0.06, 0) });
      return true;
    }
    if (state === 'wake') {
      // 잠든 채로(0~0.6) → 기지개 쭉(0.6~1.5, 하품) → 눈을 번쩍, 화난 얼굴로 쿵(1.8)
      const stretch = smooth(seg(u, 0.6, 1.0)) * (1 - smooth(seg(u, 1.4, 1.7)));
      const sleepy = 1 - smooth(seg(u, 0.3, 0.8));
      P.sy = lerp(1, 0.86, sleepy) * (1 + 0.1 * stretch);
      P.hx = 0.45 * sleepy - 0.3 * stretch;
      P.arm = [[-2.6 * stretch, 0.4 * stretch], [-2.6 * stretch, 0.4 * stretch]];
      P.tx = lerp(-0.2, 0.95, sleepy);
      P.eyes = u < 1.5 ? 'closed' : 'angry';
      P.mouth = stretch > 0.4 ? 'o' : u < 1.5 ? 'cat' : 'grit';
      if (u > 1.7) { P.y = Math.sin(seg(u, 1.7, 2.0) * PI) * 0.02; const w = wobble(u - 2.0, 6, 26); P.sy *= 1 - 0.1 * w; P.anger = 1; }
      return true;
    }
    if (state === 'walk') {
      // 폴짝폴짝: 크고 무거워 한 번에 크게 뛰고 쿵 내려앉음
      const f = (u * 2.2) % 1;
      const air = Math.sin(f * PI);
      P.y = air * 0.026;
      P.rx = 0.1 + 0.12 * air;
      const land = f < 0.16 ? 1 - f / 0.16 : 0;
      P.sy *= 1 - 0.14 * land + 0.06 * air;
      P.sxz *= 1 + 0.08 * land;
      P.tx = -0.35 * Math.sin((f - 0.2) * PI * 2);
      P.hx = -0.1 * air;
      P.arm = [[0.4 + 0.3 * air, 0], [0.4 + 0.3 * air, 0]];
      return true;
    }
    if (state === 'bite') {
      // 오른 앞발을 번쩍 들었다가(0~0.35) 앞으로 크게 할큄(0.45 에 닿음) → 제자리
      const up = smooth(seg(u, 0, 0.35));
      const sw = smooth(seg(u, 0.35, 0.52));
      const back = smooth(seg(u, 0.7, 1.05));
      P.arm[1] = [lerp(-2.4 * up, 1.2, sw) * (1 - back), lerp(0.5 * up, -0.4, sw) * (1 - back)];
      P.ry = (-0.35 * up + 0.7 * sw) * (1 - back);
      P.rx = 0.2 * sw * (1 - back);
      P.eyes = 'angry'; P.mouth = 'grit';
      P.tx = 0.3 * up;
      return true;
    }
    if (state === 'splat') {
      // 볼에서 도토리를 꺼내(0~0.45, 볼이 홀쭉) 두 손에 들고 뒤로 젖힘(0.45~0.7) → 휙 던짐(0.75) → 볼이 다시 빵빵
      const reach = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 0.35, 0.5)));
      const wind = smooth(seg(u, 0.45, 0.68));
      const fling = smooth(seg(u, 0.7, 0.82));
      const back = smooth(seg(u, 1.0, 1.4));
      P.cheek = lerp(1.25, 0.9, smooth(seg(u, 0.2, 0.45))) + 0.35 * smooth(seg(u, 1.0, 1.4));
      const a = -2.2 * reach + lerp(-2.6 * wind, 1.0, fling);
      P.arm = [[a * (1 - back), 0.25 * reach], [a * (1 - back), 0.25 * reach]];
      P.hold = u > 0.35 && u < 0.76 ? 1 : 0;
      P.rx = (-0.3 * wind + 0.5 * fling) * (1 - back);
      P.tx = 0.4 * wind - 0.5 * fling * (1 - back);
      P.eyes = u < 0.45 ? 'happy' : 'angry';
      P.mouth = u < 0.45 ? 'cat' : 'grit';
      return true;
    }
    if (state === 'dash') {
      // 몸을 동그랗게 말고(0~0.8) 데굴데굴 앞으로 구름(0.9~1.7) → 풀고 부르르
      const curl = smooth(seg(u, 0, 0.6)) * (1 - smooth(seg(u, 1.75, 2.05)));
      P.ball = curl;
      P.sy = 1 - 0.14 * curl;
      P.sxz = 1 + 0.05 * curl;
      P.hx = 0.9 * curl;
      P.arm = [[1.3 * curl, -0.2], [1.3 * curl, -0.2]];
      P.tx = 1.4 * curl;
      P.y = 0.012 * curl;
      if (u > 0.75 && u < 1.75) P.rx = (u - 0.75) * 22 * (1 - seg(u, 1.6, 1.75)) + (u > 1.6 ? Math.round(((1.6 - 0.75) * 22) / (PI * 2)) * PI * 2 * seg(u, 1.6, 1.75) : 0);
      else if (u >= 1.75) P.rx = 0;
      P.eyes = curl > 0.5 ? 'closed' : u > 1.9 ? 'dizzy' : 'angry';
      P.mouth = 'grit';
      if (u > 1.9) { const w = wobble(u - 1.9, 5, 30); P.rz = 0.1 * w; }
      return true;
    }
    if (state === 'burrow') {
      // 웅크렸다가(0~0.3) 폴짝 뛰어(0.3~0.65) 머리부터 더미 속으로 쏙(0.65~1.0)
      const crouch = smooth(seg(u, 0, 0.3)) * (1 - seg(u, 0.3, 0.4));
      const j = seg(u, 0.3, 0.65);
      const dive = smooth(seg(u, 0.6, 1.0));
      P.sy = 1 - 0.18 * crouch + 0.1 * Math.sin(j * PI);
      P.y = Math.sin(j * PI) * 0.06 * (1 - dive) - 0.12 * dive;
      P.rx = 1.2 * dive;
      P.arm = [[-2.5 * j, 0.2], [-2.5 * j, 0.2]];
      P.tx = 0.6 * j;
      P.show = 1 - smooth(seg(u, 0.85, 1.05));
      P.eyes = u < 0.3 ? 'angry' : 'happy';
      P.mouth = 'cat';
      if (once('dig', 0.8)) nutBurst(10, 0.5);
      return true;
    }
    if (state === 'hide') { P.show = 0; return true; }
    if (state === 'pop') {
      // 땅속에서 쾅 튀어나와(0~0.35) 두 팔을 번쩍 → 내려앉아 쿵(0.6), 볼을 부풀림
      const up = smooth(seg(u, 0, 0.3));
      const land = seg(u, 0.35, 0.6);
      P.show = outBack(seg(u, 0, 0.25), 2);
      P.y = lerp(-0.1, 0.07, up) * (1 - land) + (u > 0.6 ? 0 : 0);
      if (u > 0.35) P.y = Math.sin(land * PI * 0.5 + PI * 0.5) * 0.07;
      if (u > 0.6) { const w = wobble(u - 0.6, 5, 24); P.y = 0; P.sy = 1 - 0.18 * w; P.sxz = 1 + 0.1 * w; }
      P.arm = [[-2.8 * up * (1 - seg(u, 0.6, 1.0)), 0.6], [-2.8 * up * (1 - seg(u, 0.6, 1.0)), 0.6]];
      P.cheek = 1.25 + 0.3 * Math.sin(seg(u, 0.6, 1.3) * PI);
      P.eyes = 'angry'; P.mouth = 'grit';
      P.anger = u > 0.5 ? 1 : 0;
      if (once('burst', 0.05)) nutBurst(14, 0.6);
      return true;
    }
    if (state === 'dizzy') {
      // 들켜서 털썩 주저앉아 어질어질: 머리가 빙빙 · 눈이 뱅글
      const sit = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 2.8, 3.2)));
      P.sy = 1 - 0.12 * sit;
      P.y = 0;
      P.hz = Math.sin(u * 5) * 0.25 * sit;
      P.hx = Math.cos(u * 5) * 0.15 * sit;
      P.rz = Math.sin(u * 5 + 1) * 0.08 * sit;
      P.eyes = sit > 0.3 ? 'dizzy' : 'wide';
      P.mouth = 'wavy';
      P.arm = [[0.3, 0.6 * sit], [0.3, 0.6 * sit]];
      P.tx = -0.4 * sit;
      P.ear = -0.6 * sit;
      P.sweat = sit > 0.5;
      return true;
    }
    if (state === 'phase') {
      // 볼을 한껏 부풀리고 발을 쿵쿵(0.4·0.9) → 꼬리를 곤두세움
      const puff = smooth(seg(u, 0, 0.4));
      const st = Math.sin(seg(u, 0.2, 0.5) * PI) + Math.sin(seg(u, 0.7, 1.0) * PI);
      P.cheek = 1.25 + 0.55 * puff * (1 - smooth(seg(u, 1.4, 1.8)));
      P.y = 0.02 * st;
      P.sy *= 1 + 0.05 * puff;
      P.arm = [[-1.2 * puff, 0.7 * puff], [-1.2 * puff, 0.7 * puff]];
      P.tx = -0.5 * puff;
      P.anger = 1; P.red = 0.6;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5) || once('s2', 1.0)) nutBurst(6, 0.4);
      if (u > 1.0) { const w = wobble(u - 1.0, 4, 28); P.sxz *= 1 + 0.05 * w; }
      return true;
    }
    // 공통 동작 (발견·화남·맞음·쓰러짐·등장)
    if (state === 'notice' || state === 'angry') { P.tx = -0.3; P.arm = [[-1.0, 0.5], [-1.0, 0.5]]; }
    if (state === 'hit') P.tx = 0.3 * Math.exp(-4 * u);
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx, P.hy, P.hz);
    tail.rotation.set(P.tx + 0.5 * P.limp, 0, P.tz * (1 - P.limp));
    tail.scale.setScalar(1 + 0.12 * P.perk - 0.15 * P.ball);
    for (const c of cheeks) c.scale.setScalar(P.cheek);
    ears.forEach((e, i) => { e.rotation.x = -0.25 * P.ear * (i ? 1 : 0.6) - 0.2 * P.perk; });
    arms.forEach(({ g, s }, i) => {
      const [fwd, out] = P.arm[i];
      g.rotation.set(-fwd - 0.3 * P.limp, 0, s * (out + 0.5 * P.limp));
    });
    held.forEach((n) => { n.visible = P.hold > 0.5; });
  };

  return C.api;
}
