// 늪지기 만년필: 안개 늪 서쪽 끝 잉크 웅덩이의 필드보스 (Lv40). 짙은 남색 펜대가 몸통, 앞은 금빛 펜촉이 주둥이, 뒤는 뚜껑이 꼬리인 커다란 만년필 (학용품)
// 펜대에 금빛 띠·클립, 짧고 뭉툭한 잉크빛 다리 넷. 악어처럼 낮게 엎드려 다닌다
// 동작: 잠(잉크에 배를 깔고 엎드림) · 깨어남 · 걷기 · 콕 찌르기(펜촉) · 줄 긋기 돌진(일직선) · 잉크 퐁퐁(먹물 벼루 부르기) · 빙글 휘두르기(꼬리 뚜껑) · 화남
// 싸움(언제 무엇을 하는지·바닥 예고·맞았는지)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · dash 는 run 동안 앞으로 달린다 — forestboss.js 가 같은 값을 쓴다 (늑대 우두머리 UDU_MOTIONS 와 같은 짜임)
export const MANYEON_MOTIONS = {
  sleep: { label: '잠 (잉크에 엎드림)', loop: true },
  wake: { label: '깨어남', dur: 2.4 },
  walk: { label: '걷기', loop: true },
  bite: { label: '콕 찌르기', dur: 1.2, hit: 0.47 },
  dash: { label: '줄 긋기 돌진', dur: 2.2, run: [1.0, 1.6] },
  howl: { label: '잉크 퐁퐁 (먹물 벼루 부르기)', dur: 2.6, hit: 1.2 },
  tail: { label: '빙글 휘두르기', dur: 1.6, hit: 0.9 },
  phase: { label: '분노', dur: 1.8 },
};

const TOP = 0.11;
const Y = 0.042; // 펜대 가운데 높이
const R = 0.027; // 펜대 반지름
const HEAD = { c: [0, Y + 0.004, 0.05], r: [0.031, 0.03, 0.03] };

export function createManyeon({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '늪지기 만년필', motions: MANYEON_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const NAVY = mat('#26326a', 0.35);
  const GRIP = mat('#1b1d2a', 0.5);
  const GOLD = mat('#e2b84a', 0.3);
  const INKM = mat('#2a3f9a', 0.2);
  const cyl = (r0, r1, len) => new THREE.CylinderGeometry(r0, r1, len, 20).rotateX(PI / 2);

  // 몸통: 펜대 (z −0.075 ~ 0.03) · 금빛 띠 둘 · 위에 클립
  add(cyl(R, R, 0.105).translate(0, Y, -0.022), NAVY, core, '펜대');
  for (const z of [0.022, -0.06]) add(cyl(R + 0.0012, R + 0.0012, 0.006).translate(0, Y, z), GOLD, core, '금띠', 0.001);
  add(new THREE.BoxGeometry(0.006, 0.004, 0.07).translate(0, Y + R + 0.002, -0.03), GOLD, core, '클립', 0.001);
  // 머리: 펜대 앞의 둥근 손잡이 (얼굴) · 그 앞에 금빛 펜촉 주둥이 (위아래로 벌어짐)
  const head = new THREE.Group();
  head.position.set(0, 0, 0);
  core.add(head);
  add(new THREE.SphereGeometry(1, 22, 16).scale(...HEAD.r).translate(...HEAD.c), GRIP, head, '머리');
  C.makeFace({ parent: head, ...HEAD }, { eye: 0.024, gap: 0.0135, y: Y + 0.017, mouthY: Y + 0.0, mouthW: 0.012, blush: [0.022, Y + 0.006, 0.012], sclera: 1.12 });
  const nib = new THREE.Group(); // 펜촉: 윗판 · 아랫판 (찌를 때 앞으로 쭉, 짖듯 벌어짐)
  nib.position.set(0, Y - 0.008, 0.074);
  head.add(nib);
  const nibShape = new THREE.ConeGeometry(0.016, 0.05, 4).rotateX(PI / 2).rotateZ(PI / 4).scale(1, 0.32, 1).translate(0, 0, 0.025);
  const upper = add(nibShape.clone().translate(0, 0.0025, 0), GOLD, nib, '펜촉', 0.0012);
  const lower = add(nibShape.clone().translate(0, -0.0025, 0), GOLD, nib, '펜촉', 0.0012);
  const slit = add(new THREE.BoxGeometry(0.0012, 0.0035, 0.03).translate(0, 0, 0.026), GRIP, upper, '펜촉 틈', 0);
  slit.position.y = 0.0025;
  // 꼬리: 뒤에 끼운 뚜껑 (빙글 휘두를 때 크게 휙)
  const tail = new THREE.Group();
  tail.position.set(0, Y, -0.075);
  core.add(tail);
  add(cyl(R + 0.003, R + 0.002, 0.05).translate(0, 0, -0.025), NAVY, tail, '뚜껑');
  add(cyl(R + 0.0035, R + 0.0035, 0.007).translate(0, 0, -0.012), GOLD, tail, '뚜껑 띠', 0.001);
  add(new THREE.SphereGeometry(R + 0.002, 16, 10, 0, PI * 2, 0, PI / 2).rotateX(-PI / 2).scale(1, 1, 0.45).translate(0, 0, -0.05), GOLD, tail, '뚜껑 끝');
  // 다리 넷: 짧고 뭉툭한 잉크빛 (악어처럼 옆으로 벌림)
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const g = new THREE.Group();
    g.position.set(sx * (R - 0.004), Y - 0.012, sz > 0 ? 0.012 : -0.058);
    core.add(g);
    add(new THREE.CapsuleGeometry(0.008, 0.018, 4, 10).translate(0, -0.012, 0), INKM, g, '다리');
    const foot = add(new THREE.SphereGeometry(1, 12, 8).scale(0.011, 0.006, 0.014), INKM, g, '발');
    foot.position.set(sx * 0.004, -0.026, 0.004);
    g.rotation.z = sx * 0.45;
    return { g, i, sx, diag: (sx > 0) === (sz > 0) ? 0 : 1 };
  });

  hooks.lie = 0.04;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.09, 0.05];
  hooks.bangX = 0;
  hooks.angerX = 0.03;
  hooks.breath = 1.6;
  const drop = new THREE.SphereGeometry(0.005, 8, 6);
  const INKDROP = mat('#1c2a7a', 0.15);
  const ZZ = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZM = mat('#eef6ff', 0.6);
  const splash = (obj, n, sp = 0.35) => C.chips(drop, [INKDROP], obj, 0.01, n, sp);
  hooks.hitFx = () => splash(core, 5);
  hooks.dieFx = () => C.chips(drop, [INKDROP, GOLD, NAVY], core, 0.04, 12, 0.4);

  hooks.pose = (P, { state, u, t, once }) => {
    P.hx = 0; P.hy = 0; P.tw = Math.sin(t * 1.5) * 0.12; P.tx = 0; P.step = 0; P.gallop = 0; P.down = 0; P.jaw = 0; P.jab = 0;
    if (state === 'idle') {
      const c = t % 7;
      P.hy = c > 4 && c < 6 ? 0.35 * Math.sin(seg(c, 4, 6) * PI * 2) : 0;
      if (c > 1 && c < 1.4) P.jaw = Math.sin(seg(c, 1, 1.4) * PI) * 0.6; // 펜촉을 딱
      return false;
    }
    if (state === 'sleep') {
      // 배를 깔고 납작 · 펜촉을 땅에 대고 꾸벅 · z
      P.down = 1;
      P.y = -0.01;
      P.hx = 0.18;
      P.eyes = 'closed'; P.mouth = 'smile'; P.blink = 0;
      P.sy = 1 + 0.03 * Math.sin(t * 1.4);
      if (once(`z${Math.floor(t / 2.5)}`, 0)) C.drift(ZZ, ZM, C.at(head, 0, Y + 0.04, 0.05), { life: 2, size: 1.4, v: new THREE.Vector3(0.02, 0.05, 0) });
      return true;
    }
    if (state === 'wake') {
      // 번쩍(0.3) → 다리를 펴고 일어나(0.4~1.0) → 펜촉을 쳐들어 딱딱딱(1.1~1.9) → 부르르 잉크를 털어냄
      P.down = 1 - smooth(seg(u, 0.4, 1.0));
      P.y = -0.01 * P.down;
      P.hx = lerp(0.18, 0, smooth(seg(u, 0.4, 1.0)));
      P.eyes = u < 0.3 ? 'closed' : 'angry';
      const up = smooth(seg(u, 1.0, 1.2)) * (1 - smooth(seg(u, 1.8, 2.0)));
      P.hx -= 0.5 * up;
      P.jaw = up * Math.abs(Math.sin(u * 18));
      if (once('shake', 2.0)) splash(core, 8, 0.4);
      if (u >= 2.0) { const w = wobble(u - 2.0, 5, 30); P.rz = 0.1 * w; }
      return true;
    }
    if (state === 'walk') {
      // 엉금엉금: 대각선 다리끼리, 몸통과 꼬리가 좌우로 S 자
      P.step = u * 2;
      P.ry = Math.sin(u * 2 * PI * 2) * 0.06;
      P.tw = Math.sin(u * 2 * PI * 2 + 1) * 0.35;
      P.hy = -Math.sin(u * 2 * PI * 2) * 0.08;
      return true;
    }
    if (state === 'bite') {
      // 몸을 뒤로 당겼다 → 펜촉을 앞으로 쭉 콕(0.47초에 닿음) → 잉크 튀고 물러남
      const pull = smooth(seg(u, 0, 0.3));
      const go = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.6, 1.0));
      P.z = lerp(-0.015 * pull, 0.05, go * go) * (1 - back);
      P.jab = (-0.3 * pull * (1 - go) + go) * (1 - back);
      P.hx = 0.12 * go * (1 - back);
      P.jaw = pull * (1 - go);
      P.eyes = 'angry'; P.mouth = 'grit';
      P.tw = 0.3 * pull;
      if (once('bite', 0.47)) splash(nib, 5, 0.4);
      return true;
    }
    if (state === 'dash') {
      // 납작 엎드려 펜촉을 땅에 댐(0~1.0) → 쭉 줄을 그으며 미끄러짐(1.0~1.6) → 멈춤
      const crouch = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 0.95, 1.05)));
      const run = u >= 1.0 && u < 1.6 ? 1 : 0;
      const skid = seg(u, 1.6, 2.2);
      P.down = 0.6 * crouch + 0.8 * run;
      P.hx = 0.25 * (crouch + run) * (1 - skid);
      P.step = crouch ? Math.sin(u * 14) * 0.08 : 0;
      P.gallop = run ? u * 6 : 0;
      P.tw = run ? Math.sin(u * 30) * 0.2 : 0;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('go', 1.0)) splash(core, 6);
      if (u >= 1.6 && u < 2.0) P.rz = Math.sin(u * 40) * 0.03 * (1 - skid);
      return true;
    }
    if (state === 'howl') {
      // 꼬리를 땅에 짚고 몸을 일으켜(0~0.4) 펜촉을 하늘로 → 잉크를 퐁퐁퐁 뿜음(1.2초에 부름) → 내려옴
      const rise = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 2.0, 2.4)));
      P.rx = -0.55 * rise;
      P.y = 0.02 * rise;
      P.hx = -0.3 * rise;
      P.jaw = rise * (u > 0.7 && u < 1.8 ? Math.abs(Math.sin(u * 14)) : 0.3);
      if (u > 0.7 && u < 1.8) { P.mouth = 'o'; P.eyes = 'closed'; }
      for (const [i, at] of [0.9, 1.2, 1.5].entries()) if (once(`ink${i}`, at)) C.drift(drop, INKDROP, C.at(nib, 0, 0, 0.05), { life: 1.4, size: 2.2, v: new THREE.Vector3((i - 1) * 0.04, 0.12, 0.02) });
      if (u >= 2.3) { const w = wobble(u - 2.3, 5, 30); P.sy *= 1 + 0.04 * w; }
      return true;
    }
    if (state === 'tail') {
      // 웅크렸다(0~0.55) → 빙글 한 바퀴 돌며 뚜껑 꼬리를 길게 휘두름(0.9초에 닿음) → 노려봄
      const crouch = smooth(seg(u, 0, 0.5));
      const spin = smooth(seg(u, 0.55, 1.1));
      P.ry = -spin * PI * 2;
      P.sy *= 1 - 0.1 * crouch * (1 - spin);
      P.tw = -0.4 * crouch + 0.9 * Math.sin(spin * PI);
      P.tx = 0.2 * Math.sin(spin * PI);
      P.step = u > 0.55 && u < 1.1 ? u * 5 : 0;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('swoosh', 0.9)) splash(tail, 8, 0.45);
      return true;
    }
    if (state === 'phase') {
      // 앞을 들어 쿵쿵(0.3·0.8) → 펜촉을 딱딱 부딪히며 잉크를 뚝뚝
      const rear = Math.sin(seg(u, 0.1, 0.5) * PI) + Math.sin(seg(u, 0.6, 1.0) * PI);
      P.rx = -0.3 * rear;
      P.y = 0.015 * rear;
      P.jaw = Math.abs(Math.sin(u * 20));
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
    nib.position.z = 0.074 + 0.02 * P.jab;
    upper.rotation.x = -0.35 * P.jaw;
    lower.rotation.x = 0.35 * P.jaw;
    tail.rotation.set(P.tx + 0.4 * P.limp, P.tw, 0);
    core.position.y = -0.016 * P.down;
    for (const { g, i, sx, diag } of legs) {
      let sw = P.step ? Math.sin(P.step * PI * 2 + diag * PI) * 0.5 : 0;
      if (P.gallop) sw = Math.sin(P.gallop * PI * 2 + diag * PI) * 0.8;
      g.rotation.x = sw;
      g.rotation.z = sx * (0.45 + 0.9 * P.down + 0.5 * P.limp);
    }
  };

  return C.api;
}
