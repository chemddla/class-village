// 엄마곰: 깊은 숲 던전 '엄마곰의 굴'의 보스 (Lv30~45). 애기곰보다 훨씬 크고 느리지만 한 대가 아프다.
// 짙은 밤색 털 · 크림색 주둥이와 배 · 목에 빨간 체크 스카프 · 한쪽 귀에 노란 꽃
// 동작: 잠(엎드려 쿨쿨) · 깨어남 · 걷기(어슬렁) · 앞발 치기 · 앞발 내려찍기(일어섰다가 쾅) · 포효 · 도토리 비(땅을 쿵쿵 굴러 나무에서 떨어뜨림)
//   · 애기곰 부르기(굴 쪽을 보고 부름) · 분노
// 싸움(언제 무엇을 하는지·바닥 예고)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
// forestboss.js 와 함께 쓰는 동작 이름: bite(앞발 치기) · spray(앞발 내려찍기: 앞쪽 부채꼴) · splat(도토리 비) · roar(포효) · call(부르기)
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

// hit: 공격이 닿는 때 (초) — forestboss.js 가 같은 값을 쓴다
export const EOMGOM_MOTIONS = {
  sleep: { label: '잠 (엎드려 쿨쿨)', loop: true },
  wake: { label: '깨어남', dur: 2.4 },
  walk: { label: '걷기 (어슬렁)', loop: true },
  bite: { label: '앞발 치기', dur: 1.3, hit: 0.55 },
  spray: { label: '앞발 내려찍기', dur: 2.0, hit: 1.15 },
  roar: { label: '포효', dur: 2.0, hit: 0.8 },
  splat: { label: '도토리 비 (쿵쿵)', dur: 1.9, hit: 0.95 },
  call: { label: '애기곰 부르기', dur: 2.6, hit: 1.5 },
  phase: { label: '분노', dur: 1.8 },
  quake: { label: '땅울림 세 겹', dur: 3.0, hits: [1.15, 1.8, 2.45] }, // hits: 쾅 내려찍는 때 (forestboss.js 가 이때 안쪽부터 한 겹씩 울린다)
};

const TOP = 0.19;

export function createEomgom({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '엄마곰', motions: EOMGOM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const FUR = mat('#7a4a2b', 0.9);
  const FUR2 = mat('#6a3f24', 0.9); // 귀·발 (조금 짙게)
  const CREAM = mat('#ecd2a6', 0.9);
  const NOSE = mat('#2a1c16', 0.4);
  const PINK = mat('#d99a8a', 0.9);
  const SCARF = mat('#d8453a', 0.8);
  const CHECK = mat('#fff3e3', 0.8);
  const PETAL = mat('#ffd34d', 0.7);
  const CLAW = mat('#f4ecdc', 0.5);
  const sph = (r, w = 22, h = 16) => new THREE.SphereGeometry(r, w, h);

  // 몸통: 크고 둥근 몸 · 크림색 배
  add(sph(1, 26, 20).scale(0.05, 0.054, 0.045).translate(0, 0.056, 0), FUR, core, '몸');
  add(sph(1, 18, 14).scale(0.034, 0.038, 0.018).translate(0, 0.05, 0.031), CREAM, core, '배');
  // 뒷다리 (짧고 굵음)
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.027, 0.022, 0.006);
    core.add(g);
    add(sph(1, 14, 10).scale(0.016, 0.02, 0.017).translate(0, -0.005, 0), FUR, g, '다리');
    add(sph(1, 12, 8).scale(0.016, 0.008, 0.021).translate(0, -0.017, 0.008), FUR2, g, '발');
    return g;
  });

  // 머리
  const head = new THREE.Group();
  head.position.set(0, 0.103, 0.01);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.02, 0], r: [0.04, 0.036, 0.036] };
  add(sph(1, 24, 18).scale(...HEAD.r).translate(...HEAD.c), FUR, head, '머리');
  // 주둥이 (입을 벌릴 수 있게 아래턱 따로)
  const muzzle = add(sph(1, 16, 12).scale(0.019, 0.014, 0.014), CREAM, head, '주둥이');
  muzzle.position.set(0, 0.009, 0.03);
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.002, 0.026);
  head.add(jaw);
  add(sph(1, 14, 10).scale(0.014, 0.007, 0.011).translate(0, -0.004, 0.004), CREAM, jaw, '턱');
  const nose = add(sph(1, 12, 9).scale(0.0075, 0.0055, 0.006), NOSE, head, '코');
  nose.position.set(0, 0.015, 0.043);
  C.makeFace(HEAD, { eye: 0.022, gap: 0.016, y: 0.03, mouthY: -0.002, mouthW: 0.012, mouth: 'smile', blush: [0.026, 0.014, 0.012] });
  // 귀: 둥근 귀 (안쪽 분홍) · 오른귀에 노란 꽃
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.03, 0.046, -0.004);
    head.add(g);
    add(sph(1, 14, 10).scale(0.012, 0.012, 0.006), FUR2, g, '귀');
    add(sph(1, 12, 8).scale(0.007, 0.007, 0.003).translate(0, 0, 0.004), PINK, g, '귀안');
    return g;
  });
  const flower = new THREE.Group();
  flower.position.set(0.012, 0.006, 0.006);
  ears[1].add(flower);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; const p = add(sph(1, 8, 6).scale(0.0045, 0.0045, 0.0018), PETAL, flower, '꽃잎'); p.position.set(Math.sin(a) * 0.005, Math.cos(a) * 0.005, 0); }
  add(sph(0.003, 8, 6), SCARF, flower, '꽃술');

  // 목 스카프: 빨간 띠 + 흰 점 · 앞에 매듭
  add(new THREE.TorusGeometry(0.031, 0.0075, 10, 26).rotateX(PI / 2).scale(1, 1, 0.9).translate(0, 0.094, 0.004), SCARF, core, '스카프');
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    const d = add(sph(0.0028, 8, 6), CHECK, core, '스카프점');
    d.position.set(Math.sin(a) * 0.036, 0.095, Math.cos(a) * 0.033);
  }
  const knot = add(sph(1, 12, 9).scale(0.009, 0.0075, 0.006), SCARF, core, '매듭');
  knot.position.set(0.012, 0.088, 0.036);
  add(new THREE.ConeGeometry(0.008, 0.02, 8).rotateZ(0.4).translate(0.016, 0.077, 0.037), SCARF, core, '스카프끝');

  // 앞발: 어깨 묶음 > 팔 + 발 + 발톱
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.042, 0.078, 0.014);
    core.add(g);
    add(sph(1, 14, 10).scale(0.013, 0.026, 0.013).translate(0, -0.018, 0.004), FUR, g, '팔');
    add(sph(1, 12, 9).scale(0.013, 0.011, 0.013).translate(0, -0.038, 0.008), FUR2, g, '앞발');
    for (const k of [-1, 0, 1]) add(new THREE.ConeGeometry(0.0022, 0.008, 6).rotateX(PI / 2).translate(k * 0.005, -0.042, 0.022), CLAW, g, '발톱');
    return { g, s };
  });
  // 꼬리: 몽땅한 동그라미
  add(sph(0.012, 12, 9).translate(0, 0.03, -0.045), FUR, core, '꼬리');

  hooks.lie = 0.05;
  hooks.sweatAt = [0.04, 0.15, 0.025];
  hooks.bangX = 0.055;
  hooks.angerX = -0.055;
  hooks.topY = TOP;
  hooks.breath = 1.8;
  const furBit = sph(0.007, 8, 6);
  hooks.hitFx = () => C.chips(furBit, [FUR, CREAM], core, 0.07, 6);
  hooks.dieFx = () => C.chips(furBit, [FUR, CREAM, SCARF], core, 0.07, 10);
  const zzz = new THREE.SphereGeometry(0.007, 10, 8);
  const ZMAT = new THREE.MeshStandardMaterial({ color: '#dff3ff', roughness: 0.2, transparent: true, opacity: 0.8 });
  const dust = (n) => C.chips(furBit, [FUR2], core, 0.005, n, 0.35);

  hooks.pose = (P, { state, u, t, once }) => {
    P.hx = 0; P.hy = 0; P.hz = 0; P.jaw = 0;
    P.arm = [[0, 0], [0, 0]]; // 앞발 [앞으로 들기, 바깥으로 벌리기]
    P.leg = [0, 0]; P.ear = 0;
    if (state === 'idle') {
      // 느긋하게 숨 쉬며 가끔 두리번 · 배를 쓰다듬음
      const c = t % 8;
      P.hy = c > 4 && c < 5.6 ? 0.4 * Math.sin(seg(c, 4, 5.6) * PI * 2) : 0;
      P.hz = Math.sin(t * 0.7) * 0.05;
      if (c < 1.8) { const r = Math.sin(c * PI * 2); P.arm[0] = [0.7, -0.3 + 0.1 * r]; }
      return false;
    }
    if (state === 'sleep') {
      // 엎드려 앞발을 베고 쿨쿨 (등이 들썩)
      const br = Math.sin(t * 1.3);
      P.rx = 1.15; P.y = 0.012;
      P.sy = 1 + 0.025 * br;
      P.hx = -0.75; P.eyes = 'closed'; P.mouth = 'cat';
      P.arm = [[2.2, 0.15], [2.2, 0.15]];
      P.leg = [-1.2, -1.2];
      P.ear = -0.3;
      if (t % 2.2 < 0.02) C.drift(zzz, ZMAT, C.at(head, 0.02, 0.04, 0.03), { life: 1.8, size: 1 + Math.random() * 0.6, v: new THREE.Vector3(0.01, 0.06, 0) });
      return true;
    }
    if (state === 'wake') {
      // 엎드린 채(0~0.5) → 일어나 앉으며 눈을 비빔(0.5~1.4) → 일어서서 크게 으르렁(1.6~2.2)
      const up = smooth(seg(u, 0.4, 1.2));
      P.rx = 1.15 * (1 - up); P.y = 0.012 * (1 - up);
      P.hx = -0.75 * (1 - up);
      P.leg = [-1.2 * (1 - up), -1.2 * (1 - up)];
      const rub = u > 0.9 && u < 1.5 ? Math.sin(u * 30) * 0.15 : 0;
      P.arm = [[lerp(2.2, 1.9, up) * (1 - smooth(seg(u, 1.4, 1.6))) + rub, 0.15], [lerp(2.2, 1.9, up) * (1 - smooth(seg(u, 1.4, 1.6))) - rub, 0.15]];
      P.eyes = u < 1.5 ? 'closed' : 'angry';
      P.mouth = u < 1.5 ? 'cat' : 'o';
      if (u > 1.6) { const k = Math.sin(seg(u, 1.6, 2.3) * PI); P.jaw = k; P.hx = -0.3 * k; P.arm = [[-1.2 * k, 0.6 * k], [-1.2 * k, 0.6 * k]]; P.sy *= 1 + 0.05 * k; }
      return true;
    }
    if (state === 'walk') {
      // 어슬렁: 몸을 좌우로 흔들며 무겁게
      const ph = u * 1.6 * PI * 2;
      P.rz = Math.sin(ph) * 0.07;
      P.y = Math.abs(Math.sin(ph)) * 0.006;
      P.leg = [Math.sin(ph) * 0.5, -Math.sin(ph) * 0.5];
      P.arm = [[-Math.sin(ph) * 0.4 + 0.2, 0], [Math.sin(ph) * 0.4 + 0.2, 0]];
      P.hz = -Math.sin(ph) * 0.05;
      return true;
    }
    if (state === 'bite') {
      // 오른 앞발을 크게 뒤로(0~0.4) → 앞으로 후려침(0.55 에 닿음) → 제자리
      const back = smooth(seg(u, 0, 0.4));
      const sw = smooth(seg(u, 0.42, 0.6));
      const rest = smooth(seg(u, 0.8, 1.2));
      P.arm[1] = [lerp(-1.8 * back, 1.4, sw) * (1 - rest), lerp(0.6 * back, -0.5, sw) * (1 - rest)];
      P.ry = (-0.4 * back + 0.8 * sw) * (1 - rest);
      P.eyes = 'angry'; P.mouth = 'grit';
      return true;
    }
    if (state === 'spray') {
      // 뒷발로 일어서 두 앞발을 높이 듦(0.2~1.0, 그림자가 앞에 드리움) → 쾅 내려찍음(1.15) → 엎드린 채 잠깐 → 일어남
      const rise = smooth(seg(u, 0.15, 0.95));
      const slam = smooth(seg(u, 1.0, 1.15));
      const back = smooth(seg(u, 1.5, 1.95));
      P.rx = (-0.35 * rise + 1.15 * slam) * (1 - back);
      P.y = (0.03 * rise * (1 - slam)) + 0.01 * slam * (1 - back);
      P.sy *= 1 + 0.06 * rise * (1 - slam);
      const a = lerp(-2.8 * rise, 1.9, slam) * (1 - back);
      P.arm = [[a, 0.3 * rise], [a, 0.3 * rise]];
      P.leg = [-0.6 * slam * (1 - back), -0.6 * slam * (1 - back)];
      P.hx = (-0.3 * rise - 0.4 * slam) * (1 - back);
      P.eyes = 'angry'; P.mouth = rise > 0.5 && slam < 0.5 ? 'o' : 'grit';
      P.jaw = 0.6 * rise * (1 - slam);
      if (u > 1.15 && u < 1.5) { const w = wobble(u - 1.15, 6, 30); P.sxz *= 1 + 0.05 * w; }
      if (once('bang', 1.15)) dust(10);
      return true;
    }
    if (state === 'roar') {
      // 몸을 낮췄다가(0~0.6) 고개를 들고 크게 포효(0.8~1.6, 입을 크게 벌림)
      const low = smooth(seg(u, 0, 0.55)) * (1 - smooth(seg(u, 0.6, 0.8)));
      const roar = smooth(seg(u, 0.7, 0.85)) * (1 - smooth(seg(u, 1.6, 1.95)));
      P.sy *= 1 - 0.08 * low + 0.07 * roar;
      P.rx = 0.25 * low - 0.15 * roar;
      P.hx = 0.3 * low - 0.45 * roar + Math.sin(u * 50) * 0.02 * roar;
      P.jaw = roar;
      P.arm = [[-0.9 * roar + 0.6 * low, 0.8 * roar], [-0.9 * roar + 0.6 * low, 0.8 * roar]];
      P.eyes = roar > 0.3 ? 'closed' : 'angry';
      P.mouth = roar > 0.3 ? 'o' : 'grit';
      P.ear = -0.4 * roar;
      P.anger = roar;
      return true;
    }
    if (state === 'splat') {
      // 두 발로 땅을 쿵·쿵 구름(0.45·0.95) → 둘레 나무에서 도토리가 우수수
      const st = Math.sin(seg(u, 0.25, 0.5) * PI) + Math.sin(seg(u, 0.7, 0.95) * PI);
      P.y = 0.025 * st;
      P.rx = -0.12 * st;
      P.arm = [[-1.6 * Math.min(1, st), 0.5], [-1.6 * Math.min(1, st), 0.5]];
      P.leg = [0.4 * Math.sin(seg(u, 0.25, 0.5) * PI), 0.4 * Math.sin(seg(u, 0.7, 0.95) * PI)];
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5) || once('s2', 0.95)) dust(6);
      if (u > 0.95) { const w = wobble(u - 0.95, 5, 26); P.sy *= 1 - 0.08 * w; }
      return true;
    }
    if (state === 'call') {
      // 뒤(굴 쪽)를 돌아보며(0~0.8) 한 앞발을 입가에 대고 크게 부름(0.9~1.9) → 다시 돌아서 노려봄
      const turn = smooth(seg(u, 0, 0.7)) * (1 - smooth(seg(u, 2.0, 2.5)));
      const shout = Math.sin(seg(u, 0.9, 2.0) * PI);
      P.ry = 2.2 * turn;
      P.hx = -0.35 * shout;
      P.jaw = 0.8 * shout;
      P.arm[0] = [1.9 * shout, -0.4 * shout];
      P.arm[1] = [-1.2 * shout, 0.7 * shout];
      P.eyes = shout > 0.3 ? 'closed' : 'angry';
      P.mouth = shout > 0.3 ? 'o' : 'frown';
      return true;
    }
    if (state === 'quake') {
      // 뒷발로 우뚝 일어서 두 앞발을 높이(0.15~0.95) → 쾅(1.15) → 반쯤 일어나 → 쾅(1.8) → 크게 일어나 → 가장 세게 쾅(2.45) → 엎드렸다 일어남
      // h: 1 이면 일어서 앞발을 든 자세 · -1 이면 앞으로 엎어져 내려찍은 자세 (앞발 내려찍기 spray 와 같은 자세를 오간다)
      const KEYS = [[0, 0], [0.15, 0], [0.95, 1], [1.0, 1], [1.15, -1], [1.35, -1], [1.58, 0.65], [1.66, 0.65], [1.8, -1], [2.0, -1], [2.24, 1.1], [2.32, 1.1], [2.45, -1.15], [2.65, -1.15], [3.0, 0]];
      let h = 0;
      for (let i = 0; i < KEYS.length - 1; i++) {
        const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
        if (u >= t0 && u <= t1) { const k = t1 > t0 ? (u - t0) / (t1 - t0) : 1; h = lerp(a, b, a > b ? k * k : smooth(k)); break; } // 내려찍을 땐 점점 빠르게
      }
      if (u > KEYS[KEYS.length - 1][0]) h = 0;
      const rise = Math.max(0, h), slam = Math.max(0, -h);
      // 내려찍을 땐 앞발이 먼저 땅에 닿게: 몸은 덜 엎드리고(얼굴이 땅에 묻히지 않게) 앞발을 앞으로 더 뻗음 · 고개는 들어 앞을 노려봄
      P.rx = -0.35 * rise + 0.8 * slam;
      P.y = 0.03 * rise + 0.016 * slam;
      P.sy *= 1 + 0.06 * rise - 0.05 * slam;
      const a = -2.8 * rise + 2.25 * slam;
      P.arm = [[a, 0.3 * rise + 0.25 * slam], [a, 0.3 * rise + 0.25 * slam]];
      P.leg = [-0.45 * slam, -0.45 * slam];
      P.hx = -0.3 * rise - 0.55 * slam;
      P.jaw = 0.6 * rise;
      P.ear = -0.3 * slam;
      P.eyes = 'angry'; P.mouth = rise > 0.5 ? 'o' : 'grit';
      EOMGOM_MOTIONS.quake.hits.forEach((at, i) => {
        if (once(`q${i}`, at)) dust(6 + i * 3); // 갈수록 먼지가 크게
        if (u > at && u < at + 0.35) { const w = wobble(u - at, 6, 30); P.sxz *= 1 + (0.04 + 0.02 * i) * w; }
      });
      if (u > 2.45) P.anger = 1 - seg(u, 2.45, 3.0); // 마지막 쾅에 화가 가장 큼
      return true;
    }
    if (state === 'phase') {
      const st = Math.sin(seg(u, 0.1, 0.5) * PI) + Math.sin(seg(u, 0.6, 1.0) * PI);
      P.y = 0.02 * st; P.anger = 1; P.red = 0.6; P.jaw = 0.7;
      P.arm = [[-1.5, 0.6], [-1.5, 0.6]];
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5) || once('s2', 1.0)) dust(6);
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.arm = [[-1.0, 0.5], [-1.0, 0.5]]; P.jaw = 0.4; }
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx, P.hy, P.hz);
    jaw.rotation.x = 0.5 * P.jaw;
    ears.forEach((e) => { e.rotation.x = -P.ear - 0.2 * P.perk; });
    arms.forEach(({ g, s }, i) => {
      const [fwd, out] = P.arm[i];
      g.rotation.set(-fwd - 0.3 * P.limp, 0, s * (out + 0.5 * P.limp));
    });
    legs.forEach((g, i) => { g.rotation.x = P.leg[i]; });
  };

  return C.api;
}
