// 왕악어: 안개 늪 던전 '왕악어의 연꽃 늪' 보스 (난이도마다 Lv25·30·35·40). 등이 울퉁불퉁한 짙은 초록 악어, 머리에 분홍 연꽃 왕관
// 긴 주둥이(위아래 턱 · 하얀 이빨), 머리 위로 툭 튀어나온 눈, 길게 늘어진 꼬리, 짧고 굵은 네 다리
// 동작: 잠(배 깔고 엎드림) · 깨어남 · 걷기 · 물기 · 데굴데굴 돌진(몸을 굴리며 일직선) · 꼬리 휘두르기(빙글) · 화남
// 싸움(언제 무엇을 하는지·바닥 예고·맞았는지)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · dash 는 run 동안 앞으로 달린다 — forestboss.js 가 같은 값을 쓴다 (늑대 우두머리와 같은 짜임)
export const AKEO_MOTIONS = {
  sleep: { label: '잠 (배 깔고 엎드림)', loop: true },
  wake: { label: '깨어남', dur: 2.4 },
  walk: { label: '걷기', loop: true },
  bite: { label: '물기', dur: 1.2, hit: 0.47 },
  dash: { label: '데굴데굴 돌진', dur: 2.2, run: [1.0, 1.6] },
  tail: { label: '꼬리 휘두르기', dur: 1.6, hit: 0.9 },
  phase: { label: '분노', dur: 1.8 },
};

const TOP = 0.12;
const Y = 0.034; // 몸 가운데 높이
const HEAD = { c: [0, Y + 0.01, 0.05], r: [0.026, 0.022, 0.026] };
const TAIL_N = 5;

export function createAkeo({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '왕악어', motions: AKEO_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const GREEN = mat('#4f7a3a', 0.7);
  const DARK = mat('#3a5c2a', 0.75);
  const BELLY = mat('#d9d59a', 0.8);
  const TOOTH = mat('#ffffff', 0.4);
  const MOUTH = mat('#c9646a', 0.7);
  const PETAL = mat('#f4a6c4', 0.6);
  const PETAL2 = mat('#fbd2e2', 0.6);
  const GOLDC = mat('#f2c84a', 0.4);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸통: 납작하고 긴 타원 · 하얀 배 · 등줄기 돌기
  add(sph(1, 24, 16).scale(0.034, 0.022, 0.06).translate(0, Y, -0.01), GREEN, core, '몸');
  add(sph(1, 18, 12).scale(0.028, 0.012, 0.052).translate(0, Y - 0.011, -0.008), BELLY, core, '배');
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const b = add(new THREE.ConeGeometry(0.0045, 0.008, 5).translate(0, 0.004, 0), DARK, core, '돌기', 0.001);
    b.position.set(s * 0.008, Y + 0.02 - Math.abs(i - 2.5) * 0.0008, 0.03 - i * 0.014);
  }
  // 머리: 둥근 머리 + 앞으로 긴 위턱 · 아래턱 (입을 쩍)
  const head = new THREE.Group();
  head.position.set(0, 0, 0);
  core.add(head);
  add(sph(1, 20, 14).scale(...HEAD.r).translate(...HEAD.c), GREEN, head, '머리');
  const eyeBumps = [-1, 1].map((s) => {
    const o = add(sph(0.011, 14, 10), GREEN, head, '눈두덩');
    o.position.set(s * 0.013, Y + 0.028, 0.052);
    return o;
  });
  C.makeFace({ parent: head, ...HEAD }, { eye: 0.02, gap: 0.013, y: Y + 0.026, eyeShapes: [-1, 1].map((s) => ({ parent: head, c: [s * 0.013, Y + 0.028, 0.052], r: [0.011, 0.011, 0.011] })), mouthY: Y + 0.008, mouthW: 0.001, blush: [0.02, Y + 0.012, 0.01] });
  const jawTop = new THREE.Group(); // 위턱 (뒤쪽 경첩)
  jawTop.position.set(0, Y + 0.008, 0.064);
  head.add(jawTop);
  add(new THREE.BoxGeometry(0.03, 0.012, 0.052).translate(0, 0.003, 0.026), GREEN, jawTop, '위턱');
  add(sph(1, 12, 8).scale(0.015, 0.008, 0.008).translate(0, 0.006, 0.05), DARK, jawTop, '콧등');
  const jawLow = new THREE.Group(); // 아래턱
  jawLow.position.set(0, Y + 0.0, 0.064);
  head.add(jawLow);
  add(new THREE.BoxGeometry(0.028, 0.008, 0.05).translate(0, -0.004, 0.025), BELLY, jawLow, '아래턱');
  add(new THREE.BoxGeometry(0.022, 0.0015, 0.044).translate(0, 0.0005, 0.024), MOUTH, jawLow, '입속', 0);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { // 이빨: 위턱 가장자리에서 아래로 삐죽
    const t = add(new THREE.ConeGeometry(0.0022, 0.006, 4).rotateX(PI).translate(0, -0.003, 0), TOOTH, jawTop, '이빨', 0.0008);
    t.position.set(s * 0.013, -0.003, 0.008 + i * 0.01);
  }
  // 연꽃 왕관: 머리 위 꽃잎 여덟 + 노란 꽃술
  const crown = new THREE.Group();
  crown.position.set(0, Y + 0.03, 0.036);
  head.add(crown);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const p = add(sph(1, 10, 8).scale(0.005, 0.011, 0.003).translate(0, 0.009, 0), i % 2 ? PETAL2 : PETAL, crown, '꽃잎', 0.0008);
    p.position.set(Math.sin(a) * 0.006, 0, Math.cos(a) * 0.006);
    p.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
  }
  add(sph(0.004, 10, 8).translate(0, 0.006, 0), GOLDC, crown, '꽃술');
  // 꼬리: 마디 다섯 (점점 가늘게, 마디마다 좌우로 휘어 물결)
  const tails = [];
  let parent = core;
  for (let i = 0; i < TAIL_N; i++) {
    const g = new THREE.Group();
    g.position.set(0, i ? 0 : Y - 0.002, i ? -0.026 : -0.064);
    parent.add(g);
    const r = 0.018 * (1 - i / (TAIL_N + 0.5));
    add(sph(1, 14, 10).scale(r, r * 0.7, 0.016).translate(0, 0, -0.012), GREEN, g, '꼬리');
    const sp = add(new THREE.ConeGeometry(0.003, 0.006, 4).translate(0, 0.003, 0), DARK, g, '돌기', 0.0008);
    sp.position.set(0, r * 0.65, -0.012);
    tails.push(g);
    parent = g;
  }
  // 다리 넷: 짧고 굵게, 옆으로 벌림
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.028, Y - 0.006, sz > 0 ? 0.022 : -0.04);
    core.add(g);
    add(new THREE.CapsuleGeometry(0.0085, 0.016, 4, 10).translate(0, -0.012, 0), GREEN, g, '다리');
    const foot = add(sph(1, 12, 8).scale(0.012, 0.005, 0.014), DARK, g, '발');
    foot.position.set(sx * 0.005, -0.025, 0.005);
    g.rotation.z = sx * 0.5;
    return { g, sx, diag: (sx > 0) === (sz > 0) ? 0 : 1 };
  });

  hooks.lie = 0.04;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.08, 0.05];
  hooks.bangX = 0;
  hooks.angerX = 0.03;
  hooks.breath = 1.5;
  const drop = sph(0.005, 8, 6);
  const WATER = mat('#bfe8ff', 0.2);
  const ZZ = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZM = mat('#eef6ff', 0.6);
  const splash = (obj, n, sp = 0.35) => C.chips(drop, [WATER], obj, 0.01, n, sp);
  hooks.hitFx = () => splash(core, 5);
  hooks.dieFx = () => C.chips(drop, [WATER, PETAL, GREEN], core, 0.04, 12, 0.4);

  hooks.pose = (P, { state, u, t, once }) => {
    P.hx = 0; P.hy = 0; P.jaw = 0; P.tw = Math.sin(t * 1.2) * 0.12; P.step = 0; P.gallop = 0; P.down = 0; P.roll = 0;
    if (state === 'idle') {
      const c = t % 8;
      if (c > 2 && c < 3.2) P.jaw = 0.8 * Math.sin(seg(c, 2, 3.2) * PI); // 쩍 하품
      P.hy = c > 5 && c < 7 ? 0.3 * Math.sin(seg(c, 5, 7) * PI * 2) : 0;
      return false;
    }
    if (state === 'sleep') {
      P.down = 1;
      P.eyes = 'closed'; P.mouth = 'smile'; P.blink = 0;
      P.sy = 1 + 0.03 * Math.sin(t * 1.2);
      P.tw = 0.5;
      if (once(`z${Math.floor(t / 2.5)}`, 0)) C.drift(ZZ, ZM, C.at(head, 0, Y + 0.04, 0.05), { life: 2, size: 1.4, v: new THREE.Vector3(0.02, 0.05, 0) });
      return true;
    }
    if (state === 'wake') {
      P.down = 1 - smooth(seg(u, 0.4, 1.0));
      P.eyes = u < 0.3 ? 'closed' : 'angry';
      const up = smooth(seg(u, 1.0, 1.2)) * (1 - smooth(seg(u, 1.8, 2.0)));
      P.hx = -0.35 * up;
      P.jaw = up;
      if (up > 0.5) P.mouth = 'o';
      if (once('shake', 2.0)) splash(core, 8, 0.4);
      if (u >= 2.0) { const w = wobble(u - 2.0, 5, 30); P.rz = 0.08 * w; }
      return true;
    }
    if (state === 'walk') {
      // 엉금엉금: 대각선 다리끼리, 몸과 꼬리가 S 자로
      P.step = u * 1.8;
      P.ry = Math.sin(u * 1.8 * PI * 2) * 0.07;
      P.tw = Math.sin(u * 1.8 * PI * 2 + 1) * 0.3;
      P.hy = -Math.sin(u * 1.8 * PI * 2) * 0.08;
      return true;
    }
    if (state === 'bite') {
      // 입을 쩍 벌리며 뒤로(0~0.3) → 콱 덮쳐 다묾(0.47초에 닿음) → 고개를 흔들며 물러남
      const open = smooth(seg(u, 0, 0.3));
      const snap = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.6, 1.0));
      P.jaw = open * (1 - snap);
      P.z = lerp(-0.01 * open, 0.05, snap * snap) * (1 - back);
      P.hx = -0.25 * open * (1 - snap) + 0.1 * snap * (1 - back);
      P.hy = u > 0.47 && u < 0.8 ? Math.sin(u * 40) * 0.2 : 0;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('bite', 0.47)) splash(jawTop, 5, 0.4);
      return true;
    }
    if (state === 'dash') {
      // 납작 엎드려 꼬리를 쳐 준비(0~1.0) → 몸을 데굴데굴 굴리며 일직선(1.0~1.6) → 바로 서며 멈춤
      const crouch = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 0.95, 1.05)));
      const run = seg(u, 1.0, 1.6);
      const stop = smooth(seg(u, 1.6, 2.0));
      P.down = 0.5 * crouch;
      P.tw = crouch ? Math.sin(u * 16) * 0.5 : 0;
      P.roll = run > 0 && run < 1 ? run * PI * 4 : 0; // 두 바퀴 데굴
      P.jaw = 0.4 * crouch;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('go', 1.0)) splash(core, 6);
      if (u >= 1.6) P.rz = Math.sin(u * 40) * 0.05 * (1 - stop);
      return true;
    }
    if (state === 'tail') {
      // 웅크렸다(0~0.55) → 빙글 한 바퀴 돌며 긴 꼬리로 휙(0.9초에 닿음) → 노려봄
      const crouch = smooth(seg(u, 0, 0.5));
      const spin = smooth(seg(u, 0.55, 1.1));
      P.ry = -spin * PI * 2;
      P.sy *= 1 - 0.1 * crouch * (1 - spin);
      P.tw = -0.5 * crouch + 0.7 * Math.sin(spin * PI);
      P.step = u > 0.55 && u < 1.1 ? u * 5 : 0;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('swoosh', 0.9)) splash(tails[TAIL_N - 1], 8, 0.45);
      return true;
    }
    if (state === 'phase') {
      // 몸을 일으켜 쿵쿵(0.3·0.8) → 입을 쩍쩍 · 왕관 꽃잎이 바르르
      const rear = Math.sin(seg(u, 0.1, 0.5) * PI) + Math.sin(seg(u, 0.6, 1.0) * PI);
      P.rx = -0.3 * rear;
      P.y = 0.015 * rear;
      P.jaw = Math.abs(Math.sin(u * 10));
      P.anger = 1; P.red = 0.6;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5) || once('s2', 1.0)) splash(core, 8, 0.45);
      if (u > 1.0) { const w = wobble(u - 1.0, 4, 28); P.sxz *= 1 + 0.05 * w; P.sy *= 1 + 0.06 * w; }
      return true;
    }
    if (state === 'notice' || state === 'angry') P.jaw = 0.5;
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx, P.hy, 0);
    jawTop.rotation.x = -0.55 * P.jaw;
    jawLow.rotation.x = 0.25 * P.jaw;
    core.rotation.z += P.roll; // 구르기는 몸 가운데(높이 Y)를 축으로
    core.position.set(Y * Math.sin(P.roll), -0.012 * P.down + Y * (1 - Math.cos(P.roll)), 0);
    crown.rotation.z = P.anger ? Math.sin(P.jaw * 6) * 0.1 : 0;
    tails.forEach((g, i) => { g.rotation.y = P.tw * (0.5 + i * 0.2); g.rotation.x = 0.06 + 0.15 * P.limp; });
    for (const { g, sx, diag } of legs) {
      const sw = P.step ? Math.sin(P.step * PI * 2 + diag * PI) * 0.5 : 0;
      g.rotation.x = sw;
      g.rotation.z = sx * (0.5 + 0.9 * P.down + 0.5 * P.limp);
    }
    for (const b of eyeBumps) b.scale.setScalar(1 + 0.15 * P.perk);
  };

  return C.api;
}
