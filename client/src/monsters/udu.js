// 늑대 우두머리: 깊은 숲 가장 깊은 공터의 필드보스 (Lv40). 숲 늑대보다 훨씬 크고 짙은 잿빛, 목에 하얀 갈기, 왼눈 위에 흉터
// 동작: 잠(웅크려 꼬리로 코를 덮음) · 깨어남(일어나 짧게 울부짖음) · 걷기 · 물기 · 달려들기(일직선) · 울부짖기(늑대 부르기) · 꼬리 휘감기(빙글) · 화남
// 싸움(언제 무엇을 하는지·바닥 예고·맞았는지)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · dash 는 run 동안 앞으로 달린다 — forestboss.js 가 같은 값을 쓴다
export const UDU_MOTIONS = {
  sleep: { label: '잠 (웅크림)', loop: true },
  wake: { label: '깨어남', dur: 2.4 },
  walk: { label: '걷기', loop: true },
  bite: { label: '물기', dur: 1.2, hit: 0.47 },
  dash: { label: '달려들기', dur: 2.2, run: [1.0, 1.6] },
  howl: { label: '울부짖기 (늑대 부르기)', dur: 2.6, hit: 1.2 },
  tail: { label: '꼬리 휘감기', dur: 1.6, hit: 0.9 },
  phase: { label: '분노', dur: 1.8 },
};

const TOP = 0.15;

export function createUdu({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '늑대 우두머리', motions: UDU_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const FUR = mat('#5d6676', 0.9);
  const DARK = mat('#3c424e', 0.9);
  const MANE = mat('#e3e0d6', 0.95);
  const NOSE = mat('#1f1f24', 0.4);
  const PINK = mat('#d98f96', 0.9);
  const SCAR = mat('#c9737d', 0.8);
  const CLAW = mat('#f3efe4', 0.5);
  const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);

  // 몸통 (앞이 높고 넓은 어깨) · 등줄기 짙은 털
  add(sph(1, 24, 18).scale(0.034, 0.03, 0.05).translate(0, 0.05, -0.008), FUR, core, '몸');
  add(sph(1, 18, 12).scale(0.026, 0.012, 0.042).translate(0, 0.075, -0.012), DARK, core, '등털');
  // 갈기: 목둘레에 복슬한 하얀 털 뭉치
  for (let i = 0; i < 9; i++) { // 머리 뒤·옆으로 둘러 얼굴을 가리지 않게
    const a = -PI * 0.75 + (i / 8) * PI * 1.5;
    const o = add(sph(1, 12, 9).scale(0.012, 0.014, 0.011), MANE, core, '갈기');
    o.position.set(Math.sin(a) * 0.03, 0.074 + Math.cos(a) * 0.012, 0.014);
  }
  add(sph(1, 16, 12).scale(0.02, 0.022, 0.012).translate(0, 0.046, 0.036), MANE, core, '가슴털');
  // 다리 넷 (앞다리가 굵음) · 발톱
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.019, 0.04, sz * 0.03 - 0.008);
    core.add(g);
    const w = i < 2 ? 0.0095 : 0.0085;
    add(new THREE.CylinderGeometry(w, w * 0.85, 0.032, 12).translate(0, -0.018, 0), FUR, g, '다리');
    const paw = add(sph(1, 12, 9).scale(0.011, 0.0065, 0.013), DARK, g, '발');
    paw.position.set(0, -0.036, 0.003);
    for (const c of [-1, 0, 1]) {
      const cl = add(new THREE.ConeGeometry(0.0018, 0.006, 6).rotateX(PI / 2), CLAW, g, '발톱');
      cl.position.set(c * 0.004, -0.038, 0.016);
    }
    return { g, i, diag: (sx > 0) === (sz > 0) ? 0 : 1, front: i < 2 };
  });
  // 머리: 숲 늑대보다 길고 각진 주둥이 · 뾰족 귀 · 흉터
  const head = new THREE.Group();
  head.position.set(0, 0.088, 0.04);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.008, 0], r: [0.032, 0.028, 0.028] };
  add(sph(1, 22, 16).scale(...HEAD.r).translate(...HEAD.c), FUR, head, '머리');
  const MUZ = { parent: head, c: [0, -0.004, 0.03], r: [0.015, 0.011, 0.02] };
  add(sph(1, 16, 12).scale(...MUZ.r).translate(...MUZ.c), MANE, head, '주둥이');
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.01, 0.018);
  head.add(jaw);
  add(sph(1, 14, 10).scale(0.012, 0.006, 0.016).translate(0, -0.002, 0.012), MANE, jaw, '아래턱');
  add(new THREE.ConeGeometry(0.0025, 0.007, 6).rotateX(PI).translate(-0.007, 0.004, 0.022), CLAW, jaw, '송곳니');
  add(new THREE.ConeGeometry(0.0025, 0.007, 6).rotateX(PI).translate(0.007, 0.004, 0.022), CLAW, jaw, '송곳니');
  const nose = add(sph(1, 10, 8).scale(0.0065, 0.0045, 0.0045), NOSE, head, '코');
  nose.position.set(0, 0.003, 0.049);
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(s * 0.018, 0.031, -0.006);
    g.rotation.set(-0.15, 0, -s * 0.25);
    head.add(g);
    add(new THREE.ConeGeometry(0.011, 0.03, 4).rotateY(PI / 4).scale(1, 1, 0.55).translate(0, 0.014, 0), FUR, g, '귀');
    add(new THREE.ConeGeometry(0.006, 0.018, 4).rotateY(PI / 4).scale(1, 1, 0.4).translate(0, 0.01, 0.003), PINK, g, '귀안');
  }
  C.makeFace(HEAD, { eye: 0.021, gap: 0.0135, y: 0.016, sclera: 0.85, mouthShape: MUZ, mouthY: -0.01, mouthW: 0.013, mouth: 'grit' });
  // 왼눈(화면 오른쪽) 위로 비스듬한 흉터 세 줄
  for (let k = 0; k < 3; k++) {
    const s = add(new THREE.BoxGeometry(0.0016, 0.016, 0.0016), SCAR, head, '흉터');
    const { p, n } = C.onShape(HEAD, 0.009 + k * 0.004, 0.03, 0.0009); // 눈썹 자리 (눈보다 위)
    s.position.copy(p);
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    s.rotateZ(-0.5);
    s.scale.y = 0.6;
  }
  // 꼬리: 크고 복슬, 끝은 하얗게 (휘감을 때 옆으로 길게 뻗음)
  const tail = new THREE.Group();
  tail.position.set(0, 0.062, -0.056);
  core.add(tail);
  [[0, 0, 0, 0.013], [0, 0.006, -0.015, 0.016], [0, 0.014, -0.03, 0.017], [0, 0.024, -0.042, 0.015], [0, 0.034, -0.05, 0.011]].forEach(([x, y, z, r], i) => {
    const o = add(sph(r, 12, 9), i === 4 ? MANE : i === 3 ? FUR : DARK, tail, '꼬리');
    o.position.set(x, y, z);
  });

  hooks.lie = 0.034;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.12, 0.04];
  hooks.bangX = 0.05;
  hooks.angerX = -0.05;
  const fur = sph(0.005, 8, 6);
  hooks.hitFx = () => C.chips(fur, [FUR, MANE], core, 0.07, 6);
  hooks.dieFx = () => C.chips(fur, [FUR, MANE, DARK], core, 0.06, 10);
  const noteGeo = new THREE.TorusGeometry(0.007, 0.002, 6, 12);
  const NOTE = mat('#cfd8ff', 0.6);
  const ZZ = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZM = mat('#eef6ff', 0.6);
  const dust = sph(0.006, 8, 6);
  const DUST = mat('#d8ccb0', 1);
  const kick = (n) => C.puffs(core, 0.005, n, { size: 0.9, spread: 0.04, rise: 0.02 });

  // 앉기·눕기 공통: P.sit (엉덩이를 깔고 앉음) · P.lie (배를 깔고 엎드림)
  hooks.pose = (P, { state, u, t, once }) => {
    P.hx = 0; P.hy = 0; P.tw = Math.sin(t * 2) * 0.2; P.tx = 0; P.tyw = 0; P.step = 0; P.gallop = 0; P.sit = 0; P.down = 0; P.jaw = 0;
    if (state === 'idle') {
      // 어깨를 세우고 천천히 두리번 · 꼬리가 느릿
      const c = t % 7;
      P.hy = c > 4 && c < 6 ? 0.45 * Math.sin(seg(c, 4, 6) * PI * 2) : 0;
      P.hx = Math.sin(t * 0.6) * 0.05;
      return false;
    }
    if (state === 'sleep') {
      // 배를 깔고 엎드려 머리를 앞발에 얹음 · 꼬리로 코를 덮고 숨쉬기 · z
      P.down = 1;
      P.y = -0.022;
      P.hx = 0.35; P.hy = 0.5;
      P.tyw = 1.2;
      P.eyes = 'closed'; P.mouth = 'smile'; P.blink = 0;
      P.sy = 1 + 0.03 * Math.sin(t * 1.4);
      if (once(`z${Math.floor(t / 2.5)}`, 0)) C.drift(ZZ, ZM, C.at(head, 0, 0.04, 0.02), { life: 2, size: 1.4, v: new THREE.Vector3(0.02, 0.05, 0) });
      return true;
    }
    if (state === 'wake') {
      // 번쩍 눈을 뜨고(0.3) 일어나(0.4~1.0) 고개를 쳐들고 짧게 아우~(1.1~1.9) → 부르르
      P.down = 1 - smooth(seg(u, 0.4, 1.0));
      P.y = -0.022 * P.down;
      P.hx = lerp(0.35, 0, smooth(seg(u, 0.4, 1.0)));
      P.hy = lerp(0.5, 0, smooth(seg(u, 0.3, 0.8)));
      P.tyw = 1.2 * P.down;
      P.eyes = u < 0.3 ? 'closed' : 'angry';
      const up = smooth(seg(u, 1.0, 1.2)) * (1 - smooth(seg(u, 1.8, 2.0)));
      P.hx -= 0.9 * up;
      P.jaw = up;
      if (up > 0.5) { P.mouth = 'o'; P.eyes = 'closed'; }
      if (once('n', 1.2)) C.drift(noteGeo, NOTE, C.at(head, 0, 0.04, 0.03), { life: 1.4, size: 1.3, v: new THREE.Vector3(0, 0.08, 0) });
      if (u >= 2.0) { const w = wobble(u - 2.0, 5, 30); P.rz = 0.08 * w; P.sxz *= 1 + 0.04 * w; }
      return true;
    }
    if (state === 'walk') {
      // 성큼성큼: 대각선 다리끼리, 머리를 낮게
      P.step = u * 2.4;
      P.y = Math.abs(Math.sin(u * 2.4 * PI)) * 0.005;
      P.hx = 0.1 + Math.sin(u * 2.4 * PI * 2) * 0.04;
      P.tw = Math.sin(u * 5) * 0.3;
      return true;
    }
    if (state === 'bite') {
      // 몸을 낮추고 으르렁 → 덤벼 콱(0.47초에 닿음) → 고개를 흔들며 물러남
      const low = smooth(seg(u, 0, 0.3));
      const pounce = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.6, 1.0));
      P.sy *= 1 - 0.1 * low * (1 - pounce);
      P.rx = 0.1 * low * (1 - pounce) - 0.1 * pounce * (1 - back);
      P.z = lerp(0.06 * pounce * pounce, 0, back);
      P.y = Math.sin(pounce * PI) * 0.015;
      P.hx = 0.15 * low - 0.25 * pounce * (1 - back);
      P.hy = u > 0.47 && u < 0.75 ? Math.sin(u * 40) * 0.2 : 0;
      P.jaw = low * (1 - pounce) + (u > 0.47 ? 0 : 0);
      P.eyes = 'angry'; P.mouth = 'grit';
      P.tx = 0.4 * low; P.tw = 0;
      if (once('bite', 0.47)) C.puffs(head, 0, 3, { size: 0.6, spread: 0.02, rise: 0.03 });
      return true;
    }
    if (state === 'dash') {
      // 앞발로 땅을 긁으며 몸을 한껏 낮춤(0~1.0) → 쏜살같이 달림(1.0~1.6) → 미끄러지며 멈춤(1.6~2.2)
      const crouch = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 0.95, 1.05)));
      const run = u >= 1.0 && u < 1.6 ? 1 : 0;
      const skid = seg(u, 1.6, 2.2);
      P.sy *= 1 - 0.14 * crouch;
      P.rx = 0.12 * crouch + (u >= 1.6 ? -0.12 * (1 - skid) : 0);
      P.hx = 0.25 * crouch + 0.2 * run;
      P.step = crouch ? Math.sin(u * 14) * 0.08 : 0;
      P.gallop = run ? u * 7 : 0;
      P.y = run ? Math.abs(Math.sin(u * 7 * PI)) * 0.012 : 0;
      P.tx = 0.6 * (crouch + run);
      P.eyes = 'angry'; P.mouth = 'grit'; P.jaw = run;
      if (once('scrape1', 0.3) || once('scrape2', 0.7)) kick(3);
      if (once('go', 1.0)) kick(6);
      if (u >= 1.6 && u < 2.0 && once(`sk${Math.floor(u * 10)}`, u)) C.fall(dust, DUST, C.at(core, 0, 0.004, 0.03), new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.15, (Math.random() - 0.5) * 0.2), { life: 0.8, outline: false });
      return true;
    }
    if (state === 'howl') {
      // 앉아서 고개를 한껏 쳐들고 아우우우~ (1.2초에 늑대를 부름) → 일어나 부르르
      P.sit = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, 2.0, 2.3)));
      P.y = 0.014 * P.sit;
      const up = smooth(seg(u, 0.4, 0.7)) * (1 - smooth(seg(u, 1.8, 2.05)));
      P.hx = -1.0 * up;
      P.jaw = up;
      if (u > 0.7 && u < 1.8) { P.mouth = 'o'; P.eyes = 'closed'; P.hx += Math.sin(u * 30) * 0.02; }
      if (once('n1', 0.8) || once('n2', 1.1) || once('n3', 1.4)) C.drift(noteGeo, NOTE, C.at(head, 0, 0.04, 0.03), { life: 1.6, size: 1.3, v: new THREE.Vector3((Math.random() - 0.5) * 0.04, 0.09, 0) });
      if (u >= 2.2) { const w = wobble(u - 2.2, 5, 30); P.rz = 0.08 * w; P.sxz *= 1 + 0.04 * w; }
      P.tw *= 1 - P.sit;
      return true;
    }
    if (state === 'tail') {
      // 몸을 웅크렸다가(0~0.55) 빙글 한 바퀴 돌며 꼬리를 길게 휘두름(0.55~1.05, 0.9초에 닿음) → 멈춰 노려봄
      const crouch = smooth(seg(u, 0, 0.5));
      const spin = smooth(seg(u, 0.55, 1.1));
      P.ry = -spin * PI * 2;
      P.sy *= 1 - 0.1 * crouch * (1 - spin);
      P.tyw = 0;
      P.tx = -1.1 * Math.sin(spin * PI) - 0.2 * crouch;
      P.tw = 1.0 * Math.sin(spin * PI);
      P.step = u > 0.55 && u < 1.1 ? u * 5 : 0;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('swoosh', 0.9)) kick(8);
      return true;
    }
    if (state === 'phase') {
      // 앞발을 들어 땅을 쾅쾅(0.3·0.8) → 갈기를 곤두세우고 으르렁
      const rear = Math.sin(seg(u, 0.1, 0.5) * PI) + Math.sin(seg(u, 0.6, 1.0) * PI);
      P.rx = -0.35 * rear;
      P.y = 0.02 * rear;
      P.hx = -0.3 * rear;
      P.jaw = 1;
      P.anger = 1; P.red = 0.6;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5) || once('s2', 1.0)) kick(8);
      if (u > 1.0) { const w = wobble(u - 1.0, 4, 28); P.sxz *= 1 + 0.05 * w; P.sy *= 1 + 0.06 * w; }
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.tx = 0.5; P.jaw = 0.5; }
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx - 0.2 * P.sit, P.hy, 0);
    jaw.rotation.x = 0.35 * P.jaw;
    core.rotation.x += -0.45 * P.sit;
    tail.rotation.set(-P.tx + 0.6 * P.limp + 0.8 * P.sit, P.tyw, P.tw);
    for (const { g, i, diag, front } of legs) {
      let sw = P.step ? Math.sin(P.step * PI * 2 + diag * PI) * 0.55 : 0;
      if (P.gallop) sw = Math.sin(P.gallop * PI * 2 + (front ? 0 : PI * 0.8)) * 0.9; // 달릴 때: 앞다리끼리 · 뒷다리끼리
      g.rotation.x = sw + (front ? 0.45 * P.sit - 1.3 * P.down : -1.2 * P.sit + 1.3 * P.down);
      g.rotation.z = (i % 2 ? -1 : 1) * 0.4 * P.limp;
    }
  };

  return C.api;
}
