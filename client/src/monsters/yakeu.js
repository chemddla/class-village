// 대걸레 야크: 눈꽃 설산 눈보라 봉우리(Lv57)의 묵직한 야크. 온몸의 긴 털이 대걸레 가닥이다 — 회백색 굵은 실 가닥이 등 가르마에서 몸 옆으로 넘어가 땅에 닿을 듯 늘어지고, 끝은 젖어서 짙은 회색
// 몸 속살과 얼굴은 짙은 밤색, 굽은 뿔 둘, 뿔 사이 머리 위에 물이 찰랑이는 파란 양동이(손잡이 달림). 순하고 무던한 눈
// 특기: 몸을 좌우로 흔들어 털로 바닥을 쓱쓱 닦고 흐뭇해함 · 공격: 뿔로 들이받기 (0.47초에 닿음)
// 스킬 '쓱싹 밀기': 0~1.1초 고개를 숙이고 앞발로 땅을 긁으며 양동이 물이 출렁 (예고) → 1.1~1.7초 털을 바닥에 붙이고 쭉 밀며 달리는 자세 (실제 이동은 바깥 코드가 한다) → 1.7초부터 멈춰 서서 헉헉
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, bounce, lerp, taperTube } from './forestkit.js';

export const YAKEU_MOTIONS = {
  walk: { label: '걷기 (묵직하게 터벅터벅)', loop: true },
  mop: { label: '바닥 쓱쓱 닦기', dur: 3.0 },
  attack: { label: '공격 (뿔로 들이받기)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (쓱싹 밀기: 1.1초에 달려 나감 · 1.7초부터 헉헉)', dur: 2.8 }, // 0~1.1초 예고 → 1.1~1.7초 밀며 달림 → 1.7~2.8초 헉헉
};

const TOP = 0.105; // 양동이까지 넣은 꼭대기 높이
const HIP = 0.032; // 다리가 달린 높이
const RUSH_AT = 1.1, PANT_AT = 1.7; // 스킬: 달려 나가는 순간 · 멈춰서 헉헉대기 시작하는 순간
const BZ = -0.012; // 몸 가운데의 앞뒤 자리
const K = { hide: '#5a3a2a', muzzle: '#d8b692', hoof: '#2e211c', nose: '#2e211c', mop: '#dedbd0', mop2: '#cbc8bc', wet: '#7d8189', horn: '#f1e6cc', hornTip: '#6a5a4a',
  bucket: '#3f86e0', rim: '#2f66b8', water: '#9fdcf5', handle: '#c9d0d8', snow: '#ffffff' };
const ss = THREE.MathUtils.smoothstep; // ss(값, 시작, 끝)

export function createYakeu({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '대걸레 야크', motions: YAKEU_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0016 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, vertexColors: true });
  const HIDE = mat(K.hide, 0.85), MUZZLE = mat(K.muzzle, 0.9), HOOF = mat(K.hoof, 0.6), NOSE = mat(K.nose, 0.4);
  const MOP = mat(K.mop, 0.95), WET = mat(K.wet, 0.9), SNOW = mat(K.snow, 1);
  const BUCKET = mat(K.bucket, 0.45), RIM = mat(K.rim, 0.45), WATER = mat(K.water, 0.2), HANDLE = mat(K.handle, 0.35);
  const cM = new THREE.Color(K.mop), cM2 = new THREE.Color(K.mop2), cW = new THREE.Color(K.wet), cH = new THREE.Color(K.horn), cHT = new THREE.Color(K.hornTip);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 대걸레 가닥 하나: 굵은 실 한 줄. 끝으로 갈수록 살짝 뭉툭하고, wetFrom 부터 젖은 짙은 회색으로 바뀐다
  const strandGeo = (pts, r, tone, wetFrom = 0.68) => taperTube(pts, (t) => r * (1 + 0.14 * ss(t, 0.6, 1)),
    (c, t) => c.copy(tone).lerp(cW, ss(t, wetFrom, wetFrom + 0.2)), { n: 12, seg: 8, cap: true });

  // ── 몸: 밤색 속살 + 등을 덮은 대걸레 머리(가닥 사이 틈을 메움) + 어깨 혹 ──
  add(sph(1, 30, 20).scale(0.035, 0.025, 0.052).translate(0, 0.05, BZ), HIDE, core, '몸');
  add(sph(1, 30, 18).scale(0.038, 0.021, 0.05).translate(0, 0.056, BZ), MOP, core, '등 털');
  add(sph(1, 22, 14).scale(0.03, 0.017, 0.024).translate(0, 0.064, 0.01), MOP, core, '어깨 혹', 0.0016);

  // 옆 가닥: 등 가르마에서 시작해 몸 옆으로 넘어가 땅 가까이까지 늘어진다. 한쪽에 아홉 가닥, 앞·뒤 두 묶음으로 나눠 따로 흔든다
  const FRINGE_Y = 0.072; // 가닥 묶음이 흔들리는 축 높이 (등 위)
  const sidePts = (s, i) => {
    const z = -0.053 + i * 0.0104;
    const w = Math.sqrt(1 - ((z - BZ) / 0.056) ** 2); // 몸은 앞뒤 끝으로 갈수록 좁다
    const hump = 0.006 * Math.exp(-(((z - 0.01) / 0.02) ** 2)); // 어깨 혹 위로 넘어가는 만큼
    const jit = Math.sin(i * 2.4 + (s > 0 ? 1.3 : 0)); // 가닥마다 길이·끝 자리가 조금씩 다르게
    const x = 0.041 * w;
    return [
      [s * 0.0045, 0.056 + 0.021 * w + 0.003 + hump, z],
      [s * x * 0.62, 0.0565 + 0.024 * w * 0.8 + hump * 0.9, z],
      [s * (x * 0.96 + 0.002), 0.056 + 0.024 * w * 0.28 + hump * 0.4, z],
      [s * (x + 0.0045), 0.04, z + 0.001 * jit],
      [s * (x + 0.0055), 0.022, z + 0.002 * jit],
      [s * (x + 0.0045), 0.0065 + 0.0015 * (jit + 1), z + 0.003 * jit],
    ];
  };
  const fringes = [];
  for (const s of [-1, 1]) {
    for (const [front, list] of [[false, [0, 1, 2, 3, 4]], [true, [5, 6, 7, 8]]]) {
      const zc = front ? 0.014 : -0.032;
      const g = new THREE.Group();
      g.position.set(0, FRINGE_Y, zc);
      core.add(g);
      add(mergeGeometries(list.map((i) => strandGeo(sidePts(s, i), 0.0048, i % 2 ? cM2 : cM))).translate(0, -FRINGE_Y, -zc), PAINT, g, '대걸레 가닥', 0.0018);
      fringes.push({ g, s, front });
    }
  }
  // 가슴 가닥: 목 밑에서 앞다리 사이로 늘어짐 (앞다리가 보이게 조금 짧다)
  const chest = new THREE.Group();
  chest.position.set(0, 0.046, 0.032);
  core.add(chest);
  add(mergeGeometries([-0.014, 0, 0.014].map((x, i) => strandGeo([[x, 0, 0.002], [x, -0.01, 0.011], [x, -0.022, 0.013], [x * 1.1, -0.033 + 0.002 * (i % 2), 0.011]], 0.0046, i % 2 ? cM2 : cM, 0.6))), PAINT, chest, '가슴 가닥', 0.0018);
  // 꼬리: 대걸레 술 세 가닥
  const tail = new THREE.Group();
  tail.position.set(0, 0.066, -0.06);
  core.add(tail);
  add(mergeGeometries([-0.008, 0, 0.008].map((x, i) => strandGeo([[x * 0.3, 0.002, 0.004], [x, -0.012, -0.007], [x, -0.03, -0.009], [x * 1.15, -0.047 + 0.003 * (i % 2), -0.007]], 0.0046, i % 2 ? cM : cM2, 0.62))), PAINT, tail, '꼬리 가닥', 0.0018);

  // 다리 넷: 굵고 짧은 밤색 다리, 짙은 발굽 (거의 털에 가려 발굽만 보인다)
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
    const g = new THREE.Group();
    g.position.set(s * 0.02, HIP, f > 0 ? 0.02 : -0.04);
    core.add(g);
    add(new THREE.CapsuleGeometry(0.0095, 0.014, 4, 12).translate(0, -0.013, 0), HIDE, g, '다리');
    add(sph(1, 14, 10).scale(0.0105, 0.0055, 0.0115).translate(0, -0.0265, 0.0015), HOOF, g, '발굽', 0.0014);
    return { g, s, front: f > 0, diag: (s > 0) === (f > 0) ? 0 : 1 };
  });

  // ── 머리 (어깨보다 낮게 달림): 밤색 얼굴 · 밝은 주둥이 · 귀 · 굽은 뿔 둘 · 이마 가닥 · 양동이 ──
  const head = new THREE.Group();
  head.position.set(0, 0.056, 0.04);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0, 0.004], r: [0.024, 0.022, 0.021] };
  add(sph(1, 30, 22).scale(...HEAD.r).translate(...HEAD.c), HIDE, head, '머리');
  const MUZ = { parent: head, c: [0, -0.008, 0.017], r: [0.0145, 0.0105, 0.0125] };
  add(sph(1, 24, 16).scale(...MUZ.r).translate(...MUZ.c), MUZZLE, head, '주둥이', 0.0016);
  for (const s of [-1, 1]) { // 콧구멍 둘
    const n = add(sph(1, 10, 8).scale(0.0019, 0.0024, 0.0012), NOSE, head, '콧구멍', 0);
    n.position.copy(C.onShape(MUZ, s * 0.0048, -0.0042, 0).p);
    n.userData.noRed = true;
  }
  C.makeFace(HEAD, { eye: 0.017, gap: 0.0125, y: 0.005, sclera: 0.62, mouthShape: MUZ, mouthY: -0.0125, mouthW: 0.0095, blush: [0.0185, -0.003, 0.008] });
  // 이마 가닥: 양동이 밑으로 삐져나온 짧은 앞머리 (눈은 가리지 않는다)
  add(mergeGeometries([-0.009, 0, 0.009].map((x, i) => strandGeo([0.0205, 0.018, 0.0148].map((y) => C.onShape(HEAD, x, y, 0.0022).p.toArray()), 0.0034, i % 2 ? cM2 : cM, 0.7))), PAINT, head, '이마 가닥', 0.0014);
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.021, 0.004, -0.001);
    head.add(g);
    add(sph(1, 14, 10).scale(0.008, 0.0042, 0.0036).translate(s * 0.007, 0, 0), HIDE, g, '귀', 0.0014);
    return { g, s };
  });
  for (const s of [-1, 1]) { // 뿔: 옆으로 나와 위·앞으로 굽음. 밑동은 크림색, 끝은 짙게
    add(taperTube([[s * 0.014, 0.013, -0.001], [s * 0.027, 0.017, 0], [s * 0.036, 0.026, 0.003], [s * 0.036, 0.038, 0.007], [s * 0.031, 0.046, 0.009]],
      (t) => lerp(0.0052, 0.0014, t), (c, t) => c.copy(cH).lerp(cHT, ss(t, 0.6, 0.95)), { n: 18, seg: 10, cap: true }), PAINT, head, '뿔', 0.0016);
  }
  // 양동이: 뿔 사이 머리 위에 얹힘. 물은 따로 기울어 출렁이고, 손잡이는 뒤로 넘겨져 달랑거린다
  const bucket = new THREE.Group();
  bucket.position.set(0, 0.019, 0);
  head.add(bucket);
  const BUCKET_H = 0.021;
  add(new THREE.CylinderGeometry(0.0145, 0.0115, BUCKET_H, 22).translate(0, BUCKET_H / 2, 0), BUCKET, bucket, '양동이');
  add(new THREE.TorusGeometry(0.0145, 0.0014, 8, 26).rotateX(PI / 2).translate(0, BUCKET_H, 0), RIM, bucket, '양동이 테', 0.0012);
  const water = add(new THREE.CylinderGeometry(0.0128, 0.0128, 0.0014, 22), WATER, bucket, '물', 0);
  water.position.set(0, BUCKET_H + 0.0004, 0);
  water.userData.noRed = true;
  const handle = new THREE.Group();
  handle.position.set(0, BUCKET_H, 0);
  bucket.add(handle);
  add(new THREE.TorusGeometry(0.0152, 0.0011, 6, 22, PI), HANDLE, handle, '손잡이', 0.001);
  const waterAt = new THREE.Object3D(); // 물 위 (물방울이 튀는 자리)
  waterAt.position.set(0, BUCKET_H + 0.003, 0);
  bucket.add(waterAt);
  const mouthAt = new THREE.Object3D(); // 입 앞 (입김이 나오는 자리)
  mouthAt.position.set(0, -0.012, 0.032);
  head.add(mouthAt);
  // 눈가루가 이는 자리: 몸 양옆 바닥 · 오른 앞발 밑 · 몸 뒤 바닥 · 뿔 앞
  const mark = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); core.add(o); return o; };
  const sideAt = { [-1]: mark(-0.047, 0.005, BZ), 1: mark(0.047, 0.005, BZ) };
  const pawAt = mark(0.02, 0.004, 0.03), rearAt = mark(0, 0.005, -0.06), frontAt = mark(0, 0.04, 0.075);

  hooks.lie = 0.042;
  hooks.back = 0.06; // 몸이 길어 뒤로 젖혀지면 엉덩이가 땅에 박히므로 넉넉히
  hooks.topY = 0.112;
  hooks.bangX = 0;
  hooks.markZ = 0.04;
  hooks.angerX = -0.055;
  hooks.sweatAt = [0.03, 0.074, 0.058];
  hooks.dust = 'snow';
  hooks.breath = 1.8;
  // 맞으면 빠지는 조각: 끊어진 대걸레 가닥과 튀는 물방울 · 쓰러질 때는 양동이 물이 쏟아짐
  const bitGeo = new THREE.CapsuleGeometry(0.0022, 0.009, 3, 8), dropGeo = sph(1, 10, 8).scale(0.0024, 0.0032, 0.0024);
  const drops = (n, speed = 0.13) => C.chips(dropGeo, [WATER], waterAt, 0, n, speed, false);
  const snowPuff = (obj, y, n, size = 0.4) => C.puffs(obj, y, n, { size, m: SNOW, spread: 0.014, rise: 0.025 }); // 눈가루·입김
  hooks.hitFx = () => { C.chips(bitGeo, [MOP, WET], core, 0.05, 5); drops(2); };
  hooks.dieFx = () => { C.chips(bitGeo, [MOP, WET, MOP], core, 0.045, 9); drops(6, 0.2); };

  // P 에 더하는 것: hx·hy·hz 머리 (hx + 숙임 · - 듦) · step·gait 걸음 · fk·hk 앞·뒷다리 젖힘 · paw 오른 앞발 (- 앞으로 뻗음 · + 뒤로 끎) · pl 오른 앞발 들기
  //   sway 털이 옆으로 쓸림 (+x 쪽) · flare 털이 양옆으로 벌어짐 · sweep 털이 뒤로 쓸림 · tx·tw 꼬리 뒤로 뻗기·흔들기 · ear 귀 (들기 +)
  //   wx·wz 양동이 물 기울기 (출렁) · bk 양동이 앞뒤 기울기 · hd 손잡이 달랑
  let ph = 0;
  const G = C.walker(0.14);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hx: 0.02 * Math.sin(t * 1.2), hy: 0, hz: 0, step: ph, gait: 0, fk: 0, hk: 0, paw: 0, pl: 0,
      sway: 0.02 * Math.sin(t * 1.5), flare: 0.015 * Math.sin(t * hooks.breath), sweep: 0, tx: 0, tw: 0.15 * Math.sin(t * 2.2), ear: 0.05 * Math.sin(t * 2.1),
      wx: 0.03 * Math.sin(t * 2.3), wz: 0.03 * Math.sin(t * 1.9), bk: 0, hd: 0.05 * Math.sin(t * 2.6) });
    if (state === 'idle') { // 무던하게 서서 가끔 둘러보고, 귀를 까딱, 꼬리를 살랑
      const c = t % 6;
      P.hy = 0.35 * Math.sin(PI * 2 * seg(c, 2.8, 5.2));
      P.wz += 0.08 * Math.sin(PI * 2 * seg(c, 2.8, 5.2));
      P.ear += 0.4 * Math.sin(PI * seg(c, 0.6, 0.8)) + 0.4 * Math.sin(PI * seg(c, 0.9, 1.1));
      P.tw += 0.35 * Math.sin(PI * 4 * seg(c, 1.4, 2.4));
      return false;
    }
    if (state === 'walk') { // 터벅터벅: 몸이 좌우로 묵직하게 실리고, 털은 한 박자 늦게 따라 쓸리며 물이 찰랑
      ph += dt * 1.7 * G.rate;
      const c = ph * PI * 2, a = G.amp;
      P.step = ph;
      P.gait = a;
      P.y = Math.abs(Math.sin(c)) * 0.0025;
      P.rz = Math.sin(c) * 0.03 * a;
      P.hx = 0.06 + 0.05 * Math.sin(c * 2);
      P.sway = 0.1 * Math.sin(c - 0.6) * a;
      P.flare = 0.03 * Math.abs(Math.sin(c));
      P.sweep = 0.06 * a;
      P.tw = 0.3 * Math.sin(c);
      P.wx = 0.1 * Math.sin(c * 2 + 1) * a;
      P.wz = 0.08 * Math.sin(c + 0.5) * a;
      P.hd = 0.2 * Math.sin(c * 2);
      return true;
    }
    if (state === 'mop') { // 몸을 낮추고 좌우로 쓱쓱 (털이 바닥을 쓸며 눈가루) → 멈추고 고개를 들어 흐뭇
      const down = smooth(seg(u, 0.1, 0.45)) * (1 - smooth(seg(u, 2.0, 2.3)));
      const c = (u - 0.45) * PI * 2 * 1.6, rub = down * Math.sin(c);
      const glad = smooth(seg(u, 2.2, 2.4)) * (1 - smooth(seg(u, 2.8, 3.0)));
      P.sy *= 1 - 0.13 * down + 0.05 * bounce(u - 2.35, 6, 20);
      P.sxz *= 1 + 0.05 * down;
      P.x = 0.009 * rub;
      P.rz = 0.13 * rub;
      P.ry = 0.08 * rub;
      P.y = 0.008 * Math.sin(PI * seg(u, 2.35, 2.6));
      P.sway = -0.2 * down * Math.cos(c); // 끌리는 털은 몸이 가는 반대쪽으로 쓸린다
      P.flare = 0.1 * down;
      P.hx = 0.25 * down - 0.14 * glad;
      P.hz = -0.1 * rub;
      P.wz = 0.2 * rub;
      P.wx = 0.1 * down;
      P.hd = 0.3 * rub;
      P.tw = 0.5 * rub + 0.5 * glad * Math.sin(u * 22);
      P.ear = -0.2 * down + 0.5 * glad;
      for (const [i, at] of [0.61, 0.92, 1.23, 1.54, 1.86].entries()) if (once(`r${i}`, at)) snowPuff(sideAt[i % 2 ? -1 : 1], 0, 3, 0.38);
      if (down > 0.3) P.mouth = 'cat';
      if (u > 2.25) P.eyes = 'happy';
      P.blink = 1;
      return true;
    }
    if (state === 'attack') { // 고개를 숙여 뿔을 겨누고 뒤로 살짝 → 쿵 들이받고 (0.47초) 고개를 치켜올림
      const w = smooth(seg(u, 0, 0.26)) * (1 - seg(u, 0.28, 0.42)), h = smooth(seg(u, 0.28, 0.47)) * (1 - smooth(seg(u, 0.65, 1.1)));
      const low = smooth(seg(u, 0.28, 0.42)) * (1 - smooth(seg(u, 0.44, 0.54))); // 숙인 채 달려듦
      const toss = smooth(seg(u, 0.44, 0.54)) * (1 - smooth(seg(u, 0.75, 1.15))); // 닿은 뒤 치켜올림
      const b = bounce(u - 0.47, 4, 18);
      P.z = -0.016 * w + 0.05 * h;
      P.rx = -0.06 * w + 0.1 * h;
      P.hx = 0.55 * w + 0.5 * low - 0.45 * toss;
      P.fk = -0.35 * w + 0.3 * h;
      P.hk = 0.2 * w - 0.3 * h;
      P.sweep = -0.15 * w + 0.35 * h;
      P.flare = 0.12 * Math.abs(b);
      P.wx = -0.15 * w + 0.3 * bounce(u - 0.47, 3, 16);
      P.hd = 0.5 * b;
      P.tx = 0.5 * h;
      P.ear = -0.5 * (w + h);
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.blink = 1;
      if (once('hit', 0.45)) { snowPuff(frontAt, 0, 5, 0.45); drops(3); }
      return true;
    }
    if (state === 'skill') {
      // 쓱싹 밀기: 고개를 숙이고 오른 앞발로 땅을 세 번 긁으며 물이 점점 크게 출렁 (예고)
      //   → 1.1초에 몸을 낮추고 털을 바닥에 붙인 채 쭉 밀며 달림 (털이 뒤로 쓸림) → 1.7초에 멈춰 서서 헉헉
      const tele = smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, RUSH_AT - 0.08, RUSH_AT + 0.02)));
      const rush = smooth(seg(u, RUSH_AT - 0.05, RUSH_AT + 0.08)) * (1 - smooth(seg(u, PANT_AT - 0.05, PANT_AT + 0.12)));
      const pant = smooth(seg(u, PANT_AT + 0.1, PANT_AT + 0.3)) * (1 - smooth(seg(u, 2.55, 2.8)));
      const huff = Math.sin((u - PANT_AT) * PI * 2 * 3.2); // 헉헉 박자
      const stop = u - PANT_AT;
      // 땅 긁기: 0.25초마다 한 번 (발을 앞으로 뻗어 짚고 뒤로 끌었다가, 들어서 다시 앞으로)
      const fr = u > 0.25 && u < 1.0 ? ((u - 0.25) / 0.25) % 1 : 0;
      const drag = fr < 0.65 ? fr / 0.65 : 1 - (fr - 0.65) / 0.35;
      const grow = seg(u, 0.1, 1.0); // 물 출렁임이 점점 세게
      P.paw = tele * (-0.55 + 0.85 * smooth(drag));
      P.pl = tele * (fr > 0.65 ? Math.sin(PI * (fr - 0.65) / 0.35) : 0);
      P.hx = 0.5 * tele + 0.6 * rush + 0.3 * pant + 0.05 * pant * huff;
      P.z = -0.012 * tele + 0.012 * rush + 0.01 * bounce(stop, 5, 12);
      P.rx = 0.05 * tele + 0.12 * rush;
      P.hk = 0.12 * tele;
      P.sy *= 1 - 0.05 * tele - 0.2 * rush + 0.05 * pant * huff;
      P.sxz *= 1 + 0.05 * rush - 0.02 * pant * huff;
      P.sweep = 0.65 * rush + 0.06 * Math.sin(u * 40) * rush - 0.35 * bounce(stop, 4, 14);
      P.flare = 0.06 * tele + 0.1 * rush + 0.05 * pant * Math.max(0, huff);
      P.tx = 1.0 * rush;
      P.tw = 0.4 * Math.sin(u * 18) * tele;
      P.ear = -0.5 * tele - 0.6 * rush - 0.3 * pant;
      P.wx = tele * (0.1 + 0.28 * grow * Math.sin(u * 13)) - 0.3 * rush + 0.35 * bounce(stop, 3, 13);
      P.wz = 0.2 * tele * grow * Math.sin(u * 11 + 1);
      P.bk = -0.15 * rush;
      P.hd = 0.3 * tele * grow * Math.sin(u * 13 + 1) - 0.4 * rush + 0.5 * bounce(stop, 4, 15);
      if (u >= RUSH_AT - 0.05 && u < PANT_AT + 0.1) ph += dt * 4.2; // 달리는 발
      P.step = ph;
      P.gait = rush;
      P.y = Math.abs(Math.sin(ph * PI * 2)) * 0.002 * rush;
      for (const [i, at] of [0.33, 0.58, 0.83].entries()) if (once(`scrape${i}`, at)) C.dust(pawAt, 0, 3, { size: 0.4, spread: 0.01, speed: 0.1 });
      for (const [i, at] of [0.62, 0.9].entries()) if (once(`drop${i}`, at)) drops(2, 0.1);
      if (once('go', RUSH_AT)) { C.dust(rearAt, 0, 7, { size: 0.7, spread: 0.03, speed: 0.16 }); drops(3); }
      for (const [i, at] of [1.2, 1.3, 1.4, 1.5, 1.6].entries()) if (once(`trail${i}`, at)) C.dust(rearAt, 0, 4, { size: 0.55, spread: 0.035, speed: 0.09 }); // 밀고 간 자리에 눈가루
      if (once('stop', PANT_AT)) { C.dust(pawAt, 0, 5, { size: 0.55, spread: 0.03, speed: 0.14 }); drops(3, 0.16); }
      for (const [i, at] of [1.98, 2.3].entries()) if (once(`huff${i}`, at)) snowPuff(mouthAt, 0, 3, 0.36); // 입김
      P.blink = 1;
      P.eyes = u < PANT_AT ? 'angry' : pant > 0.3 ? 'closed' : 'open';
      P.mouth = u < PANT_AT ? 'grit' : pant > 0.3 ? 'o' : P.mouth;
      P.sweat = pant > 0.4;
      return true;
    }
    if (state === 'notice') { P.ear = 0.6; P.hx = -0.18; P.wx = 0.25 * bounce(u - 0.12, 3, 14); P.hd = 0.4 * bounce(u - 0.12, 4, 15); P.tx = 0.3; }
    if (state === 'angry') { // 고개를 숙여 뿔을 겨누고 털을 부풀림, 물이 잘게 출렁
      const k = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1)));
      P.hx = 0.28 * k;
      P.ear = -0.6 * k;
      P.flare = 0.12 * k;
      P.wx = 0.18 * k * Math.sin(u * 30);
      P.wz = 0.14 * k * Math.sin(u * 26 + 1);
      P.hd = 0.3 * k * Math.sin(u * 28);
      P.tw = 0.5 * k * Math.sin(u * 24);
    }
    if (state === 'hit') { const k = Math.exp(-5 * u); P.flare = 0.25 * k; P.hx = -0.15 * k; P.wx = 0.35 * bounce(u, 3, 15); P.hd = 0.6 * bounce(u, 4, 16); P.ear = -0.5 * k; }
    return false;
  };

  hooks.apply = (P) => {
    const limp = P.limp;
    head.rotation.set(P.hx + 0.35 * limp, P.hy, P.hz - 0.2 * limp);
    // 양동이는 머리가 숙여도 반쯤만 따라 기울고, 물은 될 수 있으면 평평하게 있으려 한다
    bucket.rotation.set(-0.5 * head.rotation.x + P.bk, 0, -0.5 * head.rotation.z + 0.35 * limp);
    const tilt = head.rotation.x + bucket.rotation.x;
    water.rotation.set(Math.max(-0.4, Math.min(0.4, P.wx - 0.6 * tilt)), 0, Math.max(-0.4, Math.min(0.4, P.wz)));
    handle.rotation.x = -1.15 + P.hd;
    tail.rotation.set(0.1 + P.tx, 0, P.tw);
    for (const { g, s } of ears) g.rotation.z = s * (-0.35 + 0.5 * P.ear - 0.5 * limp);
    for (const F of fringes) { const k = F.front ? 0.85 : 1; F.g.rotation.set(P.sweep * k, 0, F.s * P.flare + P.sway * k); }
    chest.rotation.set(0.3 * P.sweep - P.flare, 0, 0.6 * P.sway);
    for (const L of legs) {
      const p = (P.step + L.diag * 0.5) * PI * 2, swing = Math.max(0, -Math.cos(p));
      const mine = L.front && L.s > 0; // 땅을 긁는 오른 앞발
      L.g.rotation.x = Math.sin(p) * 0.45 * P.gait + (L.front ? P.fk : P.hk) + (mine ? P.paw : 0) + 0.4 * limp;
      L.g.position.y = HIP + 0.0045 * swing * P.gait + (mine ? 0.006 * P.pl : 0); // 발은 앞으로 옮길 때 든다
    }
  };
  return C.api;
}
