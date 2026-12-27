// 사막여우: 모래바람 사막 어귀(Lv40~)의 모랫빛 꼬마 여우. 귀가 몸만 하고, 꼬리 끝은 짙은 밤색
// 걸을 때 총총, 가만히 있을 때 두 귀를 따로따로 쫑긋거려 소리를 듣는다. 특기: 앞발로 모래 파기 (엉덩이를 들고 꼬리 살랑)
// 공격: 폴짝 뛰어 콕 물기 (0.47초에 닿음) · 스킬: 뒤돌아 뒷발로 모래를 촥 (1.0초에 닿음, monskill.js SKILL_HIT)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, taperTube, furGeo } from './forestkit.js';

export const YEOU_MOTIONS = {
  walk: { label: '걷기 (총총)', loop: true },
  dig: { label: '모래 파기', dur: 2.6 },
  attack: { label: '공격 (폴짝 콕)', dur: 1.4 },
  skill: { label: '스킬 (모래 뿌리기)', dur: 2.2 }, // 닿는 순간 1.0초: 앞쪽 부채꼴로 모래
};

const TOP = 0.118; // 정수리와 귀 사이 (느낌표 자리는 귀 위로 topY 에서)
const HIP = 0.03; // 다리 축 높이
const K = { body: '#e9c07f', light: '#fff2d8', dark: '#7a5230', ear: '#f0b09a' };

export function createYeou({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '사막여우', motions: YEOU_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0022 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const LIGHT = mat(K.light, 0.95), BODY = mat(K.body, 0.9), NOSE = mat('#2a2222', 0.25), INNER = mat(K.ear, 0.9), SAND = mat('#ecd29a', 1);
  const cB = new THREE.Color(K.body), cL = new THREE.Color(K.light), cD = new THREE.Color(K.dark);
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 자리마다 색을 칠한 모양
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 몸통: 통통한 콩 모양, 배와 가슴은 크림빛
  const trunk = sph(1, 26, 18).scale(0.0235, 0.0225, 0.037);
  {
    const p = trunk.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); if (y > 0) p.setY(i, y * (1 + 0.35 * ss(z, 0, 0.03))); } // 앞쪽 위는 목으로
    trunk.computeVertexNormals();
  }
  add(paint(trunk, (c, x, y, z) => c.copy(cB).lerp(cL, Math.max(1 - ss(y, -0.012, -0.002), ss(z, 0.02, 0.034) * (1 - ss(y, 0.008, 0.02))))).translate(0, 0.041, -0.006), PAINT, core, '몸');

  // 다리 넷: 허벅지 + 무릎 아래 + 크림빛 발
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f], i) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0125, HIP, f > 0 ? 0.014 : -0.026);
    core.add(g);
    add(new THREE.CapsuleGeometry(f > 0 ? 0.0056 : 0.0072, 0.01, 4, 10).translate(0, -0.006, 0), BODY, g, '다리');
    const knee = new THREE.Group();
    knee.position.y = -0.013;
    g.add(knee);
    add(new THREE.CapsuleGeometry(0.0047, 0.009, 4, 10).translate(0, -0.006, 0), BODY, knee, '아랫다리');
    const paw = add(sph(1, 14, 10).scale(0.0072, 0.0052, 0.009).translate(0, 0, 0.0018), LIGHT, knee, '발');
    paw.position.y = -0.0118;
    return { g, knee, paw, front: f > 0, diag: (s > 0) === (f > 0) ? 0 : 1 };
  });

  // 머리: 옆으로 넓은 세모꼴 얼굴 · 볼은 크림빛 · 짧고 뾰족한 주둥이
  const head = new THREE.Group();
  head.position.set(0, 0.07, 0.03);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.008, 0], r: [0.0315, 0.0265, 0.0265] };
  const skull = sph(1, 36, 26).scale(...HEAD.r);
  {
    const p = skull.attributes.position;
    for (let i = 0; i < p.count; i++) { // 아래 볼은 옆으로 벌어지고 턱은 좁아지게
      const y = p.getY(i) / HEAD.r[1];
      const k = 1 + 0.1 * Math.exp(-(((y + 0.35) / 0.3) ** 2)) - 0.16 * ss(-y, 0.55, 1);
      p.setX(i, p.getX(i) * k);
    }
    skull.computeVertexNormals();
  }
  add(paint(skull, (c, x, y, z) => c.copy(cB).lerp(cL, ss(-y, 0.0005, 0.0085) * ss(z, -0.012, 0.004))).translate(...HEAD.c), PAINT, head, '머리');
  const MUZ = { parent: head, c: [0, -0.0035, 0.0235], r: [0.0118, 0.0088, 0.0165] };
  const muzzle = sph(1, 20, 14).scale(...MUZ.r);
  {
    const p = muzzle.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - 0.3 * ss(p.getZ(i), -0.004, 0.0165)));
    muzzle.computeVertexNormals();
  }
  add(paint(muzzle, (c, x, y, z) => c.copy(cL).lerp(cB, ss(y, 0.002, 0.0065) * (1 - 0.3 * ss(z, 0.004, 0.016)))).translate(...MUZ.c), PAINT, head, '주둥이');
  const nose = add(sph(1, 14, 10).scale(0.0046, 0.0036, 0.0036), NOSE, head, '코', 0);
  nose.userData.noRed = true;
  nose.position.set(0, 0.0005, 0.0392);
  const biteAt = new THREE.Object3D();
  biteAt.position.set(0, -0.006, 0.045);
  head.add(biteAt);
  C.makeFace(HEAD, { eye: 0.0235, gap: 0.0145, y: 0.0115, mouthShape: MUZ, mouthY: -0.0085, mouthW: 0.0105, blush: [0.0215, 0.001, 0.011] });

  // 귀: 몸만 한 귀. 접시처럼 앞으로 오목하고, 안쪽은 분홍빛에 크림 솜털
  const EH = 0.062, EW = 0.0215, CUP = 20; // 키 · 반너비 · 오목한 정도
  const earW = (v) => EW * (0.5 + 0.5 * Math.sin((PI / 2) * Math.min(1, v / 0.42))) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.38) / 0.62) ** 1.9)); // 높이마다 반너비
  // 귀 모양의 얇은 판: full 이면 둘레가 닫힌 귀, 아니면 앞면에 얹는 속털 (w·h 는 귀에 대한 비율, off 는 얹는 높이)
  const leaf = (full, w = 1, h = 1, off = 0) => {
    const N = 26, M = full ? 20 : 10, pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const v = Math.sin((i / N) * (PI / 2)), W = earW(v) * w, a = full ? (j / M) * PI * 2 : 0, x = full ? Math.cos(a) * W : (1 - (2 * j) / M) * W;
      const th = 0.0028 * Math.sqrt(Math.min(1, W / 0.006)); // 끝으로 갈수록 촘촘히 짚어 귀 끝이 둥글게
      pos.push(x, v * EH * h, (full ? Math.sin(a) * th : th + off) + CUP * x * x);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j; idx.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const shell = paint(leaf(true), (c, x, y) => c.copy(cB).lerp(cD, 0.55 * ss(y, EH * 0.72, EH))); // 귀 끝은 살짝 짙게
  const inner = leaf(false, 0.7, 0.84, 0.0007), tuft = leaf(false, 0.42, 0.34, 0.0013);
  const both = (m) => { m.side = THREE.DoubleSide; return m; };
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0165, 0.0265, -0.004);
    head.add(g);
    const e = new THREE.Group();
    e.rotation.set(0.06, s * 0.28, -s * 0.42);
    g.add(e);
    add(shell, PAINT, e, '귀');
    add(inner, both(INNER), e, '귀속', 0);
    add(tuft, LIGHT, e, '귀 솜털', 0);
    return { g, s };
  });

  // 꼬리: 엉덩이에서 뒤로 뻗어 올라간 복슬 꼬리, 끝은 짙은 밤색
  const tail = new THREE.Group();
  tail.position.set(0, 0.046, -0.038);
  core.add(tail);
  add(taperTube([[0, 0, 0.004], [0, 0.001, -0.014], [0, 0.006, -0.03], [0, 0.016, -0.043], [0, 0.028, -0.05]],
    (t) => (0.0058 + 0.0075 * Math.sin(PI * Math.min(1, t / 0.95) ** 1.1)) * (1 - Math.max(0, (t - 0.55) / 0.45) ** 1.9) ** 0.75 + 0.0009,
    (c, t) => c.copy(cB).lerp(cD, ss(t, 0.7, 0.82)), { n: 40, seg: 16, cap: true }), PAINT, tail, '꼬리');

  hooks.lie = 0.028;
  hooks.back = 0.012;
  hooks.topY = 0.15;
  hooks.bangX = 0;
  hooks.angerX = -0.05;
  hooks.sweatAt = [0.03, 0.09, 0.035];
  hooks.dust = 'sand';
  hooks.breath = 3;
  const fur = furGeo(0.0078);
  hooks.hitFx = () => C.chips(fur, [BODY, LIGHT], core, 0.05, 5);
  hooks.dieFx = () => C.chips(fur, [BODY, LIGHT, INNER], core, 0.05, 7);
  // 모래 한 줌: z 쪽(1 앞 · -1 뒤)으로 부채꼴
  const grain = new THREE.IcosahedronGeometry(0.0052, 0);
  const sand = (z, n, speed) => {
    const at = C.at(core, 0, 0.012, z * 0.03), f = C.forward();
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.1, s = Math.sin(a), c = Math.cos(a) * z;
      C.fall(grain, SAND, at.clone(), new THREE.Vector3(f.x * c + f.z * s, 0, f.z * c - f.x * s).multiplyScalar(speed * (0.6 + Math.random() * 0.6)).setY(0.25 + Math.random() * 0.3), { outline: false, life: 0.9 });
    }
  };

  // P 에 더하는 것: hx·hy 머리 · el·er 왼·오른 귀 젖힘 · tw·tx 꼬리 흔들기·들기 · step 걸음 박자 · gait 걷는 정도 · fk·hk 앞·뒷다리 젖힘 · fold 뒷무릎 접기 · turn 몸 돌리기
  let ph = 0;
  const G = C.walker(0.22);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hx: 0, hy: 0, el: 0, er: 0, tw: Math.sin(t * 2.6) * 0.18, tx: 0, step: ph, gait: 0, fk: 0, hk: 0, fold: 0, dig: 0 });
    if (state === 'idle') { // 두 귀를 따로따로 쫑긋, 가끔 두리번
      const c = t % 5.2;
      P.el = -0.35 * Math.sin(PI * seg(c, 0.6, 1.0));
      P.er = -0.35 * Math.sin(PI * seg(c, 1.2, 1.6)) - 0.2 * Math.sin(PI * seg(c, 1.6, 1.9));
      P.hy = 0.45 * Math.sin(PI * 2 * seg(c, 2.6, 4.6));
      return false;
    }
    if (state === 'walk') {
      ph += dt * 3.2 * G.rate;
      P.gait = G.amp;
      P.y = Math.abs(Math.sin(ph * PI * 2)) * 0.0022;
      P.hx = Math.sin(ph * PI * 4) * 0.03;
      P.el = P.er = 0.06 * Math.sin(ph * PI * 4);
      P.tx = 0.12;
      return true;
    }
    if (state === 'dig') { // 앞발로 번갈아 파헤침 → 코를 박고 킁킁 → 고개를 들고 뿌듯
      const g = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 1.7, 2.0)));
      P.rx = 0.3 * g;
      P.y = 0.004 * g;
      P.hx = 0.25 * g;
      P.dig = g * (u < 1.5 ? 1 : 0);
      P.fk = 0.55 * g;
      P.tx = 0.5 * g;
      P.tw = Math.sin(u * 16) * 0.35 * g;
      for (const [i, at] of [0.35, 0.6, 0.85, 1.1, 1.35].entries()) if (once(`d${i}`, at)) sand(-1, 3, 0.22);
      if (u > 1.9) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') { // 귀를 눕히고 웅크림 → 폴짝 뛰어 콕 (0.47초) → 물러남
      const low = smooth(seg(u, 0, 0.26)) * (1 - seg(u, 0.26, 0.34)), j = seg(u, 0.26, 0.47), back = smooth(seg(u, 0.62, 1.1));
      P.sy *= 1 - 0.16 * low;
      P.y = Math.sin(j * PI) * 0.026;
      P.z = 0.05 * smooth(j) * (1 - back);
      P.rx = -0.22 * Math.sin(j * PI) + 0.28 * smooth(seg(u, 0.4, 0.47)) * (1 - back);
      P.fk = -0.7 * Math.sin(PI * seg(u, 0.28, 0.6));
      P.hk = 0.6 * Math.sin(PI * seg(u, 0.26, 0.5));
      P.el = P.er = 0.5 * smooth(seg(u, 0, 0.2)) * (1 - back);
      P.eyes = 'angry';
      P.mouth = u > 0.4 && u < 0.75 ? 'grit' : 'frown';
      P.sy *= 1 - 0.12 * bounce(u - 0.47, 8, 24);
      if (once('bite', 0.47)) { C.dust(core, 0.004, 5, { size: 0.42, spread: 0.035 }); C.chips(grain, [SAND], biteAt, 0, 3, 0.14, false); } // 폴짝 내려앉으며 모래가 폴폴
      return true;
    }
    if (state === 'skill') { // 홱 뒤돌아 엉덩이를 들고 씰룩 → 1.0초에 뒷발로 모래를 촥촥 → 다시 돌아봄
      const HIT = 1.0;
      const turn = smooth(seg(u, 0.08, 0.42)) * (1 - smooth(seg(u, 1.55, 1.95)));
      P.ry = PI * turn;
      const aim = smooth(seg(u, 0.42, 0.62)) * (1 - smooth(seg(u, 1.4, 1.6)));
      P.rx = 0.2 * aim;
      P.x = Math.sin(u * 34) * 0.0022 * aim * (u < HIT ? 1 : 0);
      P.tx = 0.75 * aim;
      P.hx = -0.2 * aim;
      P.hy = 0.55 * aim; // 어깨 너머로 힐끔
      const kick = Math.sin(PI * seg(u, HIT - 0.1, HIT + 0.14)) + 0.8 * Math.sin(PI * seg(u, HIT + 0.16, HIT + 0.38));
      P.hk = 1.15 * kick;
      P.fold = 0.9 * aim * (1 - Math.min(1, kick)) * (u < HIT ? smooth(seg(u, 0.7, 0.9)) : 0);
      P.y += 0.012 * kick;
      P.el = P.er = 0.4 * aim;
      if (once('s1', HIT)) sand(1, 9, 0.62);
      if (once('s2', HIT + 0.2)) sand(1, 6, 0.5);
      if (u < 1.5) { P.eyes = 'angry'; P.mouth = 'cat'; } else { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.tx = 0.4; P.el = P.er = state === 'angry' ? 0.55 : -0.25; }
    return false;
  };
  hooks.apply = (P, { u }) => {
    head.rotation.set(P.hx - 0.7 * P.rx, P.hy, -0.2 * P.limp); // 몸이 기울어도 고개는 앞을 봄
    tail.rotation.set(P.tx - 0.5 * P.limp, P.tw, 0);
    for (const { g, s } of ears) { const a = s < 0 ? P.el : P.er; g.rotation.set(-a, 0, -s * 0.12 * Math.max(0, a) - 0.4 * P.limp); } // 누우면 두 귀 모두 위쪽으로 (아래 귀가 땅에 안 묻히게)
    for (const L of legs) {
      const p = (P.step + L.diag * 0.5) * PI * 2;
      const swing = Math.max(0, -Math.cos(p)); // 다리를 앞으로 옮기는 동안
      let a = Math.sin(p) * 0.5 * P.gait + (L.front ? P.fk : P.hk);
      if (P.dig && L.front) a += Math.sin(u * 25 + L.diag * PI) * 0.6 * P.dig;
      const fold = swing * 1.0 * P.gait + (L.front ? 0 : P.fold);
      L.g.rotation.x = a - (L.front ? 0 : 1) * 0.3 * P.fold;
      L.g.rotation.z = 0;
      L.knee.rotation.x = fold;
      L.paw.rotation.x = -(a + fold) * (1 - P.limp) * 0.8;
      L.g.position.y = HIP + 0.004 * swing * P.gait;
    }
  };
  return C.api;
}
