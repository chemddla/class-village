// 털실 알파카: 눈꽃 설산 자작나무 눈밭(Lv52)의 알파카. 몸통이 커다란 털실 뭉치다 — 실이 감긴 결이 보이고, 목에는 풀린 실 한 가닥이 늘어져 있다
// 살구색 털실 몸(눈밭에서 잘 보이게), 크림색 얼굴과 짧고 통통한 다리 넷, 복슬복슬한 앞머리, 작은 귀 둘. 구역에서 가장 튼튼해 듬직하게 뚜벅뚜벅
// 특기: 고개를 숙여 눈 속 풀을 뜯고 우물우물 · 공격: 머리 박치기 (0.47초에 닿음) · 스킬: 볼을 부풀려 모으다가 털실 뭉치를 퉤 (스킬: 1.0초에 뱉음, 앞으로 곧게 8m)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, bounce, lerp, taperTube } from './forestkit.js';

export const ALPAKA_MOTIONS = {
  walk: { label: '걷기 (뚜벅뚜벅)', loop: true },
  chew: { label: '우물우물', dur: 2.8 },
  attack: { label: '공격 (머리 박치기)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (털실 퉤)', dur: 2.0 }, // 뱉는 순간 1.0초
};

const TOP = 0.125, HIP = 0.0235;
const BODY_C = [0, 0.052, -0.008], BODY_R = [0.04, 0.035, 0.044]; // 털실 뭉치 몸 (가운데 · 반지름)
const SPIT_AT = 1.0; // 털실을 뱉는 순간
const SPIT_SPEED = 4.5; // 뱉은 털실 빠르기 (몸 도안 단위/초): 마을 크기로 8m 를 0.25초쯤에

export function createAlpaka({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '털실 알파카', motions: ALPAKA_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0016 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, vertexColors: true });
  const YARN = mat('#f0b48a', 0.95), STRIPE = mat('#d98a5c', 0.95), CREAM = mat('#fff3df', 0.95), HOOF = mat('#8a5f48', 0.7), NOSE = mat('#9a6450', 0.5), INNER = mat('#f6c1b0', 0.9), SNOW = mat('#ffffff', 1);
  const cY = new THREE.Color('#f0b48a'), cD = new THREE.Color('#d98a5c');
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 몸통: 둥근 털실 뭉치 + 감긴 실 줄 (가로로 감긴 묶음과 비스듬히 감긴 묶음이 엇갈림)
  add(sph(1, 32, 22).scale(...BODY_R).translate(...BODY_C), YARN, core, '몸');
  {
    // [실이 감긴 축을 앞뒤로 기울임, 옆으로 기울임, 축을 따라 비낀 자리(-1~1)]
    const wraps = [[0.18, 0.12, -0.42], [0.18, 0.12, 0], [0.18, 0.12, 0.42], [1.25, 0.75, -0.3], [1.25, 0.75, 0.12], [1.25, 0.75, 0.5], [-1.0, -0.85, -0.2], [-1.0, -0.85, 0.28]];
    const parts = wraps.map(([ax, az, d]) => new THREE.TorusGeometry(Math.sqrt(1 - d * d) * 0.985, 0.05, 8, 44).rotateX(PI / 2).translate(0, d * 0.985, 0).rotateX(ax).rotateZ(az));
    add(mergeGeometries(parts).scale(...BODY_R).translate(...BODY_C), STRIPE, core, '감긴 실', 0);
  }
  // 다리 넷: 짧고 통통한 크림색 다리, 작은 발굽
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
    const g = new THREE.Group();
    g.position.set(s * 0.02, HIP, f > 0 ? 0.014 : -0.03);
    core.add(g);
    add(new THREE.CapsuleGeometry(0.0085, 0.01, 4, 12).translate(0, -0.009, 0), CREAM, g, '다리');
    add(sph(1, 14, 10).scale(0.0088, 0.0046, 0.0098).translate(0, -0.0189, 0.0015), HOOF, g, '발굽', 0.0014);
    return { g, front: f > 0, diag: (s > 0) === (f > 0) ? 0 : 1 };
  });
  // 꼬리: 작은 털실 방울
  const tail = new THREE.Group();
  tail.position.set(0, 0.062, -0.049);
  core.add(tail);
  add(sph(0.0095, 16, 12).translate(0, 0.001, -0.004), YARN, tail, '꼬리', 0.0016);
  add(new THREE.TorusGeometry(0.0093, 0.0013, 6, 20).rotateY(0.5).rotateX(0.5).translate(0, 0.001, -0.004), STRIPE, tail, '꼬리 실', 0);

  // 목 (숙이고 젖힘): 살구색 긴 목 · 밑동에 감긴 실과 풀려 늘어진 한 가닥
  const neck = new THREE.Group();
  neck.position.set(0, 0.064, 0.028);
  core.add(neck);
  add(taperTube([[0, -0.008, -0.006], [0, 0.012, 0.004], [0, 0.031, 0.011]], (t) => lerp(0.0148, 0.012, t), (c) => c.copy(cY), { n: 14, seg: 14 }), PAINT, neck, '목');
  add(new THREE.TorusGeometry(0.0138, 0.0023, 8, 24).rotateX(PI / 2 - 0.35).translate(0, 0.009, 0.003), STRIPE, neck, '목에 감긴 실', 0.0012);
  const strand = new THREE.Group(); // 늘 아래로 늘어지게 목이 숙인 만큼 되돌린다
  strand.position.set(0.0105, 0.008, 0.0115);
  neck.add(strand);
  add(taperTube([[0, 0.001, -0.002], [0.003, -0.008, 0.003], [0.0005, -0.017, 0.005], [0.004, -0.025, 0.0035], [0.0015, -0.0305, 0.007]], () => 0.002, (c) => c.copy(cD), { n: 22, seg: 8, cap: true }), PAINT, strand, '풀린 실', 0.0012);

  // 머리: 크림색 둥근 얼굴 · 주둥이 · 작은 귀 둘 · 복슬복슬한 앞머리 · 부푸는 볼
  const head = new THREE.Group();
  head.position.set(0, 0.033, 0.012);
  neck.add(head);
  const HEAD = { parent: head, c: [0, 0.003, 0], r: [0.02, 0.019, 0.019] };
  add(sph(1, 30, 22).scale(...HEAD.r).translate(...HEAD.c), CREAM, head, '머리');
  const MUZ = { parent: head, c: [0, -0.0055, 0.0125], r: [0.0122, 0.0095, 0.0135] };
  add(sph(1, 24, 16).scale(...MUZ.r).translate(...MUZ.c), CREAM, head, '주둥이');
  const nose = add(sph(1, 14, 10).scale(0.0046, 0.0028, 0.0024), NOSE, head, '코', 0);
  nose.position.set(0, -0.0018, 0.0256);
  nose.userData.noRed = true;
  C.makeFace(HEAD, { eye: 0.0175, gap: 0.0118, y: 0.0062, mouthShape: MUZ, mouthY: -0.0098, mouthW: 0.0092, blush: [0.0158, -0.001, 0.0085] });
  add(mergeGeometries([[0, 0.0195, 0.004, 0.0088], [-0.0075, 0.0178, 0.0025, 0.0076], [0.0075, 0.0178, 0.0025, 0.0076], [0, 0.0188, 0.0105, 0.0062], [0, 0.0178, -0.0045, 0.0082]]
    .map(([x, y, z, r]) => sph(r, 14, 10).translate(x, y, z))), YARN, head, '앞머리', 0.0016);
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0135, 0.0135, -0.004);
    head.add(g);
    add(sph(1, 16, 12).scale(0.0048, 0.0092, 0.0036).translate(0, 0.0075, 0), CREAM, g, '귀', 0.0014);
    add(sph(1, 12, 8).scale(0.0028, 0.0062, 0.0014).translate(0, 0.0072, 0.003), INNER, g, '귀속', 0);
    return { g, s };
  });
  const cheeks = [-1, 1].map((s) => { const m = add(sph(0.0085, 16, 12), CREAM, head, '볼', 0.0014); m.position.set(s * 0.0125, -0.0065, 0.0085); return m; });
  const mouthAt = new THREE.Object3D(); // 입 앞 (털실이 나가는 자리)
  mouthAt.position.set(0, -0.008, 0.03);
  head.add(mouthAt);

  hooks.lie = 0.036;
  hooks.back = 0.03;
  hooks.topY = 0.14;
  hooks.bangX = 0;
  hooks.markZ = 0.03;
  hooks.angerX = -0.05;
  hooks.sweatAt = [0.026, 0.105, 0.045];
  hooks.dust = 'snow';
  hooks.breath = 2.2;
  // 맞으면 빠지는 조각: 짧게 끊긴 실 가닥 (둥글게 말림)
  const thread = new THREE.TorusGeometry(0.0062, 0.0014, 6, 12, PI * 1.35);
  hooks.hitFx = () => C.chips(thread, [YARN, STRIPE], core, 0.055, 5);
  hooks.dieFx = () => C.chips(thread, [YARN, STRIPE, CREAM], core, 0.05, 9);
  // 뱉는 털실 뭉치: 줄무늬가 감긴 작은 공
  const ballGeo = paint(sph(0.0095, 16, 12), (c, x, y, z) => c.copy(Math.sin((y + 0.35 * x + 0.2 * z) * 900) > 0.25 ? cD : cY));
  const spit = () => {
    const f = C.forward();
    C.fall(ballGeo, PAINT, C.at(mouthAt, 0, 0, 0), new THREE.Vector3(f.x * SPIT_SPEED, 0.16, f.z * SPIT_SPEED), { life: 0.3, spin: 22 });
    C.puffs(mouthAt, 0, 3, { size: 0.35, spread: 0.008, rise: 0.02 });
  };
  const snowPuff = (obj, y, n, size = 0.4) => C.puffs(obj, y, n, { size, m: SNOW, spread: 0.014, rise: 0.025 }); // 눈가루

  // P 에 더하는 것: nx 목 (+ 숙임 · - 젖힘) · hx·hy·hz 머리 · step·gait 걸음 · fk·hk 앞·뒷다리 젖힘 · ear 귀 (들기 +) · sw 풀린 실 흔들림 · cheek 볼 부풂 · tw 꼬리
  let ph = 0;
  const G = C.walker(0.12);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { nx: 0.03 * Math.sin(t * 1.3), hx: 0, hy: 0, hz: 0, step: ph, gait: 0, fk: 0, hk: 0, ear: 0.06 * Math.sin(t * 2.1), sw: 0.12 * Math.sin(t * 1.7), cheek: 0.3, tw: 0.2 * Math.sin(t * 3) });
    if (state === 'idle') { // 귀를 쫑긋쫑긋, 가끔 고개를 돌려 둘러봄
      const c = t % 5.2;
      P.ear += 0.45 * Math.sin(PI * seg(c, 0.7, 0.9)) + 0.45 * Math.sin(PI * seg(c, 0.95, 1.15));
      P.hy = 0.45 * Math.sin(PI * 2 * seg(c, 2.4, 4.6));
      P.sw += 0.1 * Math.sin(PI * 2 * seg(c, 2.4, 4.6));
      return false;
    }
    if (state === 'walk') { // 뚜벅뚜벅: 몸이 좌우로 묵직하게 실리고 고개가 까딱
      ph += dt * 2.1 * G.rate;
      P.step = ph;
      P.gait = G.amp;
      P.y = Math.abs(Math.sin(ph * PI * 2)) * 0.003;
      P.rz = Math.sin(ph * PI * 2) * 0.035 * G.amp;
      P.nx = 0.07 * Math.sin(ph * PI * 4);
      P.sw = 0.3 * Math.sin(ph * PI * 4 - 0.8);
      P.tw = 0.3 * Math.sin(ph * PI * 4);
      return true;
    }
    if (state === 'chew') { // 고개를 숙여 눈 속 풀을 쑥쑥 뜯음 → 고개를 들고 우물우물 → 꿀꺽하고 흐뭇
      const down = smooth(seg(u, 0.1, 0.5)) * (1 - smooth(seg(u, 1.3, 1.7)));
      const tug = down * Math.max(0, Math.sin(seg(u, 0.5, 1.3) * PI * 6)); // 뜯기 세 번
      const munch = smooth(seg(u, 1.6, 1.8)) * (1 - smooth(seg(u, 2.35, 2.55)));
      P.nx = 1.25 * down - 0.14 * tug;
      P.hx = 0.45 * down + 0.05 * Math.sin(u * 16) * munch;
      P.rx = 0.12 * down;
      P.fk = -0.12 * down;
      P.hz = 0.1 * Math.sin(u * 8) * munch;
      P.sw = 0.5 * Math.sin(u * 13) * (0.5 * down + munch) + 0.12 * Math.sin(u * 5);
      P.cheek = 0.3 + 0.5 * munch + 0.08 * Math.sin(u * 16) * munch;
      P.ear = -0.25 * down;
      for (const [i, at] of [0.58, 0.85, 1.12].entries()) if (once(`t${i}`, at)) snowPuff(mouthAt, 0, 3, 0.32);
      if (munch > 0.3) P.mouth = Math.sin(u * 16) > 0 ? 'wavy' : 'cat';
      if (u > 1.6) P.eyes = 'happy';
      if (u > 2.5) P.sy *= 1 + 0.05 * bounce(u - 2.5, 7, 22); // 꿀꺽
      return true;
    }
    if (state === 'attack') { // 고개를 뒤로 젖혔다가 머리로 쿵 (0.47초)
      const w = smooth(seg(u, 0, 0.26)) * (1 - seg(u, 0.28, 0.42)), h = smooth(seg(u, 0.28, 0.47)) * (1 - smooth(seg(u, 0.65, 1.1)));
      P.z = -0.016 * w + 0.05 * h;
      P.rx = -0.12 * w + 0.08 * h;
      P.nx = -0.4 * w + 0.85 * h;
      P.hx = -0.15 * w + 0.35 * h;
      P.fk = -0.4 * w + 0.3 * h;
      P.hk = 0.25 * w - 0.3 * h;
      P.ear = -0.5 * (w + h);
      P.sw = 0.6 * bounce(u - 0.47, 4, 18) - 0.3 * w;
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      P.eyes = 'angry';
      P.mouth = 'grit';
      if (once('hit', 0.45)) snowPuff(core, 0.004, 6, 0.5);
      return true;
    }
    if (state === 'skill') { // 고개를 뒤로 젖히고 볼을 부풀리며 우물우물 모음 → 1.0초에 앞으로 퉤 → 딴 데를 보며 시치미
      const back = smooth(seg(u, 0.05, 0.35)) * (1 - seg(u, SPIT_AT - 0.12, SPIT_AT - 0.02));
      const go = smooth(seg(u, SPIT_AT - 0.1, SPIT_AT)) * (1 - smooth(seg(u, 1.15, 1.45)));
      const fill = smooth(seg(u, 0.15, 0.8)) * (1 - seg(u, SPIT_AT - 0.02, SPIT_AT + 0.05));
      const inno = smooth(seg(u, 1.35, 1.55)) * (1 - smooth(seg(u, 1.8, 2.0))); // 시치미
      P.nx = -0.5 * back + 0.4 * go;
      P.hx = -0.2 * back - 0.2 * go - 0.12 * inno; // 뱉을 때 얼굴은 앞을 봄
      P.hy = 0.6 * inno;
      P.hz = 0.07 * Math.sin(u * 26) * fill;
      P.rx = -0.08 * back + 0.06 * go;
      P.z = -0.012 * back + 0.022 * go;
      P.cheek = 0.3 + 1.05 * fill + 0.1 * Math.sin(u * 26) * fill;
      P.sy *= 1 + 0.05 * fill - 0.1 * bounce(u - SPIT_AT, 8, 24);
      P.sxz *= 1 + 0.03 * fill;
      P.ear = -0.5 * back + 0.5 * inno;
      P.sw = 0.25 * Math.sin(u * 26) * fill + 0.6 * bounce(u - SPIT_AT, 4, 18);
      if (once('spit', SPIT_AT)) spit();
      P.eyes = u < 1.3 ? 'angry' : 'happy';
      P.mouth = u < SPIT_AT - 0.05 ? (Math.sin(u * 26) > 0 ? 'wavy' : 'cat') : u < 1.3 ? 'o' : inno > 0.3 ? 'o' : 'smile'; // 시치미 뗄 땐 휘파람 입
      return true;
    }
    if (state === 'notice') { P.ear = 0.6; P.nx = -0.15; }
    if (state === 'angry') { P.ear = -0.6; P.nx = 0.25; P.hx = 0.1; P.sw = 0.4 * Math.sin(u * 40); }
    return false;
  };
  hooks.apply = (P) => {
    neck.rotation.x = P.nx - 0.4 * P.rx + 0.5 * P.limp;
    head.rotation.set(P.hx, P.hy, P.hz - 0.2 * P.limp);
    strand.rotation.set(-neck.rotation.x, 0, P.sw);
    tail.rotation.set(0.3, P.tw, 0);
    for (const m of cheeks) m.scale.setScalar(P.cheek);
    for (const { g, s } of ears) g.rotation.set(-0.1, 0, -s * (0.3 - P.ear * 0.6 + 0.6 * P.limp));
    for (const L of legs) {
      const p = (P.step + L.diag * 0.5) * PI * 2, swing = Math.max(0, -Math.cos(p));
      L.g.rotation.x = Math.sin(p) * 0.5 * P.gait + (L.front ? P.fk : P.hk) + 0.4 * P.limp;
      L.g.position.y = HIP + 0.0045 * swing * P.gait; // 발은 앞으로 옮길 때 든다
    }
  };
  return C.api;
}
