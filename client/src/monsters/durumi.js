// 트라이앵글 두루미: 눈꽃 설산 얼음 호수의 두루미(단정학). 흰 몸, 검은 목과 검은 꽁지깃, 머리 꼭대기에 빨간 점,
// 길고 가는 회색 다리, 긴 부리. 목에 음악실 트라이앵글(은색 세모 쇠막대, 아래 한쪽 모서리가 살짝 열림)을 빨간 끈으로 걸고,
// 한쪽 날개(+x 쪽) 끝에 작은 쇠 채를 쥐고 있다. 트라이앵글은 가슴 앞에 늘 곧게 늘어져 걸을 때 살랑 흔들린다
// 눈밭·얼음이 하얗기 때문에 검은 목·검은 날개 끝·검은 꽁지·회색 다리로 윤곽을 잡는다
// 특기: 한 다리로 서서 부리로 깃을 다듬음 · 공격: 긴 부리로 콕 (0.47초에 닿음)
// 스킬 '챙—': 1.0초에 첫 울림, 1.6초에 둘째 울림 (채를 높이 들었다가 트라이앵글을 두 번 침)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, lerp, wobble, outBack, bounce } from './forestkit.js';
import { angerPulse } from './anger.js';

export const DURUMI_MOTIONS = {
  walk: { label: '걷기 (사뿐사뿐)', loop: true },
  preen: { label: '한 다리로 서서 깃 다듬기', dur: 2.6 },
  attack: { label: '공격 (부리 콕)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (챙— 1.0초 첫 울림 · 1.6초 둘째 울림)', dur: 2.2 }, // 1.0초·1.6초에 채가 트라이앵글에 닿음
};

const TOP = 0.232; // 머리 꼭대기 (빨간 점) 높이
const HIP = 0.094; // 다리 뿌리 높이 (발은 땅에)
const BODY_C = [0, 0.118, -0.004], BODY_R = [0.024, 0.025, 0.046]; // 몸통 가운데 · 반지름 (옆·위아래·앞뒤)
const TILT = -0.3; // 서 있을 때 몸 앞쪽이 들림
const NECK_BASE = [0, 0.01, 0.038]; // 몸(trunk) 기준 목 뿌리
const NECK_L = [0.025, 0.025, 0.02]; // 목 세 마디 길이
const NECK0 = [0.28, -0.22, 0.08]; // 평소 목 마디 기울기 (곧게 위가 0 · 앞으로 +): 살짝 S 자
const HEAD = { c: [0, 0.0015, 0.003], r: [0.0125, 0.0125, 0.016] };
const BEAK_L = 0.042;
const WING_L = 0.054; // 날개 길이 (어깨 → 끝)
const GRIP = 0.05; // 어깨에서 채를 쥔 자리까지
const STICK_L = 0.042; // 채 길이
const SHOULDER = [0.0215, 0.008, 0.02]; // 몸 기준 어깨 (+x 쪽, 반대쪽은 거울)
const ANCHOR = [0, 0.0065, 0.0525]; // 몸 기준 트라이앵글이 매달린 자리 (목 끈의 앞 아래)
// 트라이앵글 (매달린 자리 기준, 아래로 -y): 위 꼭짓점 · 아래 왼쪽 · 아래 오른쪽
const TRI_A = [0, -0.008, 0], TRI_B = [-0.022, -0.045, 0], TRI_C = [0.022, -0.045, 0];

const COL = { white: '#fbfbf6', shade: '#e3e8ec', black: '#23262d', red: '#e2362f', beak: '#c9a646', leg: '#5d646d', steel: '#b4c0cb', cord: '#d8433a' };
const c3 = (h) => new THREE.Color(h);
const ss = THREE.MathUtils.smoothstep; // ss(값, 시작, 끝)
const mix3 = (A, B, k) => A.map((v, i) => lerp(v, B[i], k));

export function createDurumi({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '트라이앵글 두루미', motions: DURUMI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, vertexColors: true });
  const SKIN = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, vertexColors: true }); // 휘는 목 전용
  SKIN.userData.paint = true; // 매 장면 모양이 바뀌므로 다른 부품과 한 덩이로 묶이지 않게
  const WHITE_M = mat(COL.white, 0.85), BLACK = mat(COL.black, 0.6), RED = mat(COL.red, 0.7);
  const BEAK = mat(COL.beak, 0.45), LEGM = mat(COL.leg, 0.6);
  const STEEL = mat(COL.steel, 0.25), CORD = mat(COL.cord, 0.8);
  const NOTE_A = mat('#8fd0f2', 0.3), NOTE_B = mat('#ffd76a', 0.3);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const X_AXIS = V(1, 0, 0);
  const cW = c3(COL.white), cS = c3(COL.shade), cK = c3(COL.black);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 자리마다 색을 칠한 모양
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  // 깃털 한 장: 밑동(0)에서 뒤(-z)로 뻗는 도톰한 잎 모양
  const featherGeo = (len, wid, th = 0.003) => sph(1, 12, 8).scale(wid / 2, th, len / 2).translate(0, 0, -len / 2);

  // ── 몸통: 하얀 달걀꼴, 배 아래만 아주 옅은 그늘색 ──
  const trunk = new THREE.Group();
  trunk.position.set(...BODY_C);
  core.add(trunk);
  add(paint(sph(1, 30, 22).scale(...BODY_R), (c, x, y) => c.copy(cW).lerp(cS, ss(-y / BODY_R[1], 0.35, 0.95))), PAINT, trunk, '몸');
  // 검은 꽁지깃: 뒤로 봉긋 솟았다가 아래로 늘어지는 검은 깃 다발 (두 겹)
  const tail = new THREE.Group();
  tail.position.set(0, 0.006, -0.036);
  trunk.add(tail);
  for (let i = -2; i <= 2; i++) {
    const f = add(featherGeo(0.036 - Math.abs(i) * 0.004, 0.014), BLACK, tail, '꽁지깃', 0.0012);
    f.position.set(i * 0.0042, -Math.abs(i) * 0.0012, 0);
    f.rotation.set(-0.38 - Math.abs(i) * 0.1, i * 0.2, 0);
  }
  for (let i = -1; i <= 1; i++) {
    const f = add(featherGeo(0.026 - Math.abs(i) * 0.003, 0.013), BLACK, tail, '꽁지깃', 0.0012);
    f.position.set(i * 0.0045, 0.004, 0.004);
    f.rotation.set(-0.02 - Math.abs(i) * 0.08, i * 0.24, 0);
  }

  // ── 목: 한 덩어리 관을 매 장면 마디 기울기에 맞춰 다시 휜다 (이음새 없음, 외곽선도 같은 모양) ──
  // 목 뿌리만 희고 그 위로는 검은 목, 뒷목 위쪽에는 뒤통수에서 내려오는 흰 줄
  const neckG = new THREE.Group(); // 목 뿌리 (깃을 다듬을 땐 이 묶음을 옆으로 돌려 목이 뒤로 넘어감)
  neckG.position.set(...NECK_BASE);
  trunk.add(neckG);
  const NR = 30, NA = 16;
  const neckGeo = new THREE.BufferGeometry();
  {
    const idx = [], col = new Float32Array((NR + 1) * NA * 3), c = new THREE.Color();
    for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
      const t = i / NR, f = Math.sin((j / NA) * PI * 2); // f: 1 앞 · -1 뒤
      const nape = ss(t, 0.5, 0.62) * ss(-f, 0.25, 0.55); // 뒷목의 흰 줄
      c.copy(cW).lerp(cK, ss(t, 0.1, 0.16) * (1 - nape));
      col.set([c.r, c.g, c.b], (i * NA + j) * 3);
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = i * NA + j, b = i * NA + ((j + 1) % NA);
      idx.push(a, a + NA, b, b, a + NA, b + NA); // 겉면이 바깥을 보게
    }
    neckGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NR + 1) * NA * 3), 3));
    neckGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    neckGeo.setIndex(idx);
  }
  const neck = add(neckGeo, SKIN, neckG, '목', 0.0013);
  neck.userData.outlineGeometry = neckGeo; // 외곽선도 같은 관을 써서 함께 휘게
  neck.userData.noBatch = true;
  neck.frustumCulled = false;

  // ── 머리: 흰 얼굴에 검은 턱·멱, 정수리에 빨간 점, 긴 부리 ──
  const head = new THREE.Group();
  neckG.add(head);
  add(paint(sph(1, 32, 24).scale(...HEAD.r).translate(...HEAD.c), (c, x, y, z) => {
    const ny = (y - HEAD.c[1]) / HEAD.r[1], nz = (z - HEAD.c[2]) / HEAD.r[2];
    c.copy(cW).lerp(cK, ss(-ny, 0.38, 0.55) * (1 - ss(-nz, 0.25, 0.6))); // 턱 아래 앞쪽만 검게 (뒤통수는 희게: 뒷목 흰 줄로 이어짐)
  }), PAINT, head, '머리');
  add(sph(1, 18, 12).scale(0.0088, 0.0042, 0.0098).translate(0, HEAD.c[1] + HEAD.r[1] - 0.0012, HEAD.c[2] - 0.0015), RED, head, '빨간 점', 0.001);
  add(new THREE.CylinderGeometry(0.0005, 0.0034, BEAK_L, 12).translate(0, BEAK_L / 2, 0).rotateX(PI / 2).scale(0.85, 1, 1).translate(0, -0.0015, 0.012), BEAK, head, '부리', 0.0011);
  const beakTip = new THREE.Object3D(); // 부리 끝: 콕 찌를 때 눈가루가 튀는 자리
  beakTip.position.set(0, -0.0015, 0.012 + BEAK_L);
  head.add(beakTip);
  C.makeFace({ parent: head, c: HEAD.c, r: HEAD.r.map((v) => v + 0.0006) }, { eye: 0.0115, gap: 0.0076, y: 0.0048, mouthY: -0.008, mouthW: 0.0008, blush: [0.0086, -0.0008, 0.0055] }); // 입은 부리에 가려 안 보임

  // ── 날개: 옆구리에 붙은 흰 잎 모양, 끝 쪽은 검은 깃. 어깨에서 돌려 들어 올린다 ──
  // 돌리는 순서: a 앞뒤로 들기 (0 뒤로 접힘 · 반 바퀴의 반이면 끝이 위 · 반 바퀴면 앞) → b 안팎으로 틀기 → c 옆으로 벌리기
  const wingGeo = paint(sph(1, 22, 16).scale(0.0046, 0.0165, WING_L / 2).translate(0, -0.004, -WING_L / 2 + 0.005),
    (c, x, y, z) => c.copy(cW).lerp(cK, ss(-z / WING_L, 0.62, 0.72))); // 뒤쪽 셋째 마디는 검은 깃
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    g.rotation.order = 'ZYX';
    trunk.add(g);
    add(wingGeo, PAINT, g, '날개', 0.0014);
    for (let i = 0; i < 3; i++) { // 날개 끝의 검은 깃 세 장 (펼치면 손가락처럼 보임)
      const f = add(featherGeo(0.02 - i * 0.002, 0.0085, 0.0018), BLACK, g, '날개깃', 0.001);
      f.position.set(0, 0.006 - i * 0.0085, -WING_L + 0.014);
      f.rotation.x = 0.16 - i * 0.16;
    }
    return { g, s };
  });
  // 채: +x 쪽 날개 끝에 쥔 가는 쇠막대 (끝에 작은 알). 손목(wrist)을 돌려 겨눈다
  const wrist = new THREE.Group();
  wrist.position.set(0, -0.004, -GRIP);
  wings[1].g.add(wrist);
  add(new THREE.CylinderGeometry(0.0015, 0.0015, STICK_L, 8).translate(0, STICK_L / 2 - 0.005, 0), STEEL, wrist, '채', 0.001);
  add(sph(0.0026, 10, 8).translate(0, STICK_L - 0.005, 0), STEEL, wrist, '채 끝', 0.001);
  add(sph(0.003, 10, 8).scale(1, 1.5, 1), CORD, wrist, '채 손잡이', 0.0008);

  // ── 트라이앵글: 목에 건 빨간 끈 + 가슴 앞에 늘어진 은색 세모 (아래 +x 쪽 모서리가 열려 있음) ──
  add(new THREE.TorusGeometry(0.0115, 0.0011, 8, 28).rotateX(-0.99).translate(0, 0.013, 0.04), CORD, trunk, '목 끈', 0.0008);
  const tri = new THREE.Group(); // 매달린 자리: 몸이 기울어도 늘 곧게 아래로 늘어지게 apply 에서 되돌린다
  tri.position.set(...ANCHOR);
  trunk.add(tri);
  const bar = (p, q, r, m, nm) => { // 두 점을 잇는 둥근 막대
    const a = V(...p), b = V(...q), d = b.clone().sub(a), len = d.length();
    const o = add(new THREE.CapsuleGeometry(r, len, 4, 10), m, tri, nm, 0.0011);
    o.position.copy(a).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return o;
  };
  bar([0, 0.001, 0], TRI_A, 0.0009, CORD, '끈').userData.outlineWidth = 0.0006;
  const BAR_R = 0.0027;
  bar(TRI_A, TRI_B, BAR_R, STEEL, '트라이앵글'); // 왼쪽 변
  bar(TRI_B, [TRI_C[0] - 0.008, TRI_C[1], 0], BAR_R, STEEL, '트라이앵글'); // 밑변 (오른쪽 끝이 모서리에 못 미쳐 열림)
  bar(TRI_A, [lerp(TRI_A[0], TRI_C[0], 0.93), lerp(TRI_A[1], TRI_C[1], 0.93), 0], BAR_R, STEEL, '트라이앵글'); // 오른쪽 변 (채가 닿는 쪽)
  const triMid = new THREE.Object3D(); // 세모 한가운데: 울림 조각이 퍼지는 자리
  triMid.position.set(0, (TRI_A[1] + TRI_B[1]) / 2 - 0.004, 0);
  tri.add(triMid);

  // 채가 닿는 자세를 미리 셈: 날개를 앞 아래 바깥으로 뻗고, 손목을 꺾어 채 끝이 오른쪽 변 가운데에 닿게
  const REST = [0.05, 0.16, 0]; // 접은 날개 [a, b, c]
  const STRIKE_DIR = V(0.4, -0.3, 0.866).normalize(); // 칠 때 날개 끝이 향하는 쪽 (몸 기준)
  const STRIKE = (() => {
    const a = PI + Math.asin(-STRIKE_DIR.y), q = -Math.cos(a);
    return [a, Math.asin(STRIKE_DIR.x / q), 0];
  })();
  const Q_REST = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, -0.5, -0.86).normalize()); // 접었을 때: 채가 날개 끝 아래 뒤로
  const Q_ALONG = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, 0, -1)); // 들었을 때: 날개 끝에서 곧게 이어짐
  const Q_STRIKE = (() => {
    const qw = new THREE.Quaternion().setFromEuler(new THREE.Euler(STRIKE[0], STRIKE[1], -STRIKE[2], 'ZYX'));
    const gripAt = V(0, -0.004, -GRIP).applyQuaternion(qw).add(V(...SHOULDER));
    const hitAt = V(lerp(TRI_A[0], TRI_C[0], 0.6) + BAR_R, lerp(TRI_A[1], TRI_C[1], 0.6), 0.001).applyAxisAngle(X_AXIS, -TILT).add(V(...ANCHOR)); // 오른쪽 변의 바깥 면 (몸 기준)
    const dir = hitAt.sub(gripAt).normalize().applyQuaternion(qw.clone().invert());
    return new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
  })();

  // ── 다리: 가늘고 긴 회색 다리 ──
  // 엉덩이(hip) → 흰 깃털 덮인 윗다리 → 정강이 → 뒤로 꺾이는 발목 마디(tars) → 발등뼈 → 발(foot): 앞 발가락 셋 + 뒤 하나
  const SHIN_L = 0.032, TARS_L = HIP - 0.012 - SHIN_L - 0.0012;
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.009, HIP, -0.002);
    core.add(hip);
    add(new THREE.CapsuleGeometry(0.0038, 0.014, 4, 10).translate(0, -0.007, 0), WHITE_M, hip, '넓적다리');
    add(new THREE.CylinderGeometry(0.0015, 0.0019, SHIN_L, 8).translate(0, -0.012 - SHIN_L / 2, 0), LEGM, hip, '정강이', 0.0008);
    const tars = new THREE.Group();
    tars.position.set(0, -0.012 - SHIN_L, 0);
    hip.add(tars);
    add(sph(0.0024, 10, 8), LEGM, tars, '발목', 0.0008);
    add(new THREE.CylinderGeometry(0.0016, 0.0015, TARS_L, 8).translate(0, -TARS_L / 2, 0), LEGM, tars, '발등뼈', 0.0008);
    const foot = new THREE.Group();
    foot.position.set(0, -TARS_L, 0);
    tars.add(foot);
    add(sph(0.0017, 8, 6), LEGM, foot, '발꿈치', 0.0005);
    const toes = [];
    for (const [yaw, len] of [[-0.5, 0.016], [0, 0.019], [0.5, 0.016], [PI, 0.008]]) {
      const tg = new THREE.Group();
      tg.rotation.y = yaw;
      tg.userData.yaw = yaw;
      tg.userData.back = yaw === PI;
      foot.add(tg);
      add(new THREE.CapsuleGeometry(0.0008, len, 3, 6).rotateX(PI / 2).translate(0, 0, len / 2), LEGM, tg, '발가락', 0.0005);
      toes.push(tg);
    }
    return { hip, tars, foot, toes };
  });

  hooks.lie = 0.04;
  hooks.topY = TOP;
  hooks.bangX = 0;
  hooks.markZ = 0.03;
  hooks.angerX = -0.04;
  hooks.sweatAt = [0.02, 0.205, 0.045];
  hooks.dust = 'snow';
  hooks.breath = 2.2;
  const chip = sph(1, 8, 6).scale(0.008, 0.0012, 0.003); // 빠지는 깃털
  const flake = sph(0.0034, 8, 6); // 눈 알갱이
  const glint = new THREE.OctahedronGeometry(0.0042, 0); // 울림 조각 (반짝이는 마름모)
  hooks.hitFx = () => C.chips(chip, [WHITE_M, BLACK], trunk, 0, 5, 0.3);
  hooks.dieFx = () => C.chips(chip, [WHITE_M, BLACK, RED], trunk, 0, 9, 0.3);
  // 챙—: 트라이앵글에서 사방으로 울림 조각이 고리처럼 퍼져 나감
  const chime = (n, speed, size) => {
    const o = C.at(triMid, 0, 0, 0), a0 = Math.random() * PI * 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * PI * 2;
      C.drift(glint, i % 2 ? NOTE_B : NOTE_A, o, { life: 0.75, size, v: V(Math.cos(a) * speed, 0.02 + Math.random() * 0.05, Math.sin(a) * speed) });
    }
  };

  // 쪼그림 c: 정강이를 앞으로·발목을 뒤로 같은 만큼 굽혀 발은 제자리, 몸만 내려감 (내려가는 높이)
  const crouchDrop = (c) => (HIP - 0.0012) * (1 - Math.cos(0.35 * c));
  // P 에 더하는 것: n 목 세 마디 기울기 (땅 기준, 곧게 위가 0 · 앞으로 +) · nyaw 목을 옆·뒤로 돌림 · hp 부리 숙임 (+ 아래) · hy 고개 돌림 · hz 갸웃
  //   lean 몸 숙임 · wB 채 쥔 날개 [a, b, c] · wF 빈 날개 · beat 채 겨눔 (0 접음 · 1 날개 끝에서 곧게 · 2 트라이앵글에 닿음)
  //   ring 트라이앵글 떨림 · swing 좌우 흔들림 · step 걸음 박자 · gait 걷는 정도 · oneLeg 외다리 · crouch 쪼그림
  let ph = 0;
  const G = C.walker(0.075);
  const UP = [1.8, 0, 0.3], WIDE = [1.35, 0, 1.05], UP2 = [2.2, 0, 0.7]; // 채를 높이 듦 · 반대쪽으로 크게 돌림 · 다시 치켜듦
  const setNeck = (P, d0, d1, d2) => { P.n = [NECK0[0] + d0, NECK0[1] + d1, NECK0[2] + d2]; };
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { n: [...NECK0], nyaw: 0, hp: 0.1, hy: 0, hz: 0, lean: 0, wB: [...REST], wF: [...REST], beat: 0,
      ring: 0, swing: Math.sin(t * 1.7) * 0.03, step: ph, gait: 0, oneLeg: 0, crouch: 0 });
    if (state === 'idle') {
      // 꼿꼿이 서서 고개만 갸웃, 가끔 목을 느긋하게 움츠렸다가 다시 폄
      const c = t % 10;
      const tuck = smooth(seg(c, 4, 5.2)) * (1 - smooth(seg(c, 7.5, 8.8)));
      setNeck(P, -0.2 * tuck, -0.45 * tuck, 0.4 * tuck);
      P.hz = Math.sin(t * 0.9) * 0.18;
      P.hy = 0.35 * Math.sin(PI * 2 * seg(c, 0.8, 3.2));
      return false;
    }
    if (state === 'walk') {
      // 긴 다리로 사뿐사뿐: 걸음마다 목을 앞뒤로 까딱, 트라이앵글이 살랑
      ph += dt * 1.5 * G.rate;
      P.step = ph;
      P.gait = G.amp;
      const b = Math.sin(ph * PI * 2) * G.amp;
      P.y = Math.abs(Math.sin(ph * PI)) * 0.004 * G.amp;
      setNeck(P, 0.12 * b, 0.1 * b, -0.04 * b);
      P.hp = 0.1 + 0.05 * b;
      P.swing = 0.1 * Math.sin(ph * PI) * G.amp;
      return true;
    }
    if (state === 'preen') {
      // 한 다리를 접어 올리고 → 목을 빈 날개 쪽 뒤로 넘겨 부리로 깃을 사각사각 → 고개를 들고 뿌듯
      const up = smooth(seg(u, 0.1, 0.5)) * (1 - smooth(seg(u, 2.15, 2.5)));
      const turn = smooth(seg(u, 0.35, 0.9)) * (1 - smooth(seg(u, 1.85, 2.3)));
      const nib = u > 0.95 && u < 1.85 ? Math.sin((u - 0.95) * PI * 2 / 0.3) : 0;
      P.oneLeg = up;
      P.nyaw = -2.6 * turn;
      P.n = mix3(NECK0, [0.45 + 0.05 * nib, 1.1, 1.7 + 0.08 * nib], turn);
      P.hp = lerp(0.1, 1.65 + 0.14 * nib, turn);
      P.wF = mix3(REST, [0.28, 0.1, 0.4], turn); // 다듬는 쪽 날개를 살짝 들어 줌
      P.sxz *= 1 + 0.03 * turn; // 깃을 살짝 부풀림
      P.swing = 0.05 * Math.sin(u * 4) * up;
      if (turn > 0.7) P.eyes = 'closed';
      else if (u > 2.1) P.eyes = 'happy';
      return true;
    }
    if (state === 'attack') {
      // 목을 S 자로 당겼다가 긴 부리로 콕 (0.47초) → 천천히 되돌림
      const pull = smooth(seg(u, 0, 0.3));
      const go = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.7, 1.15));
      const wind = pull * (1 - go), stab = smooth(go) * (1 - back);
      P.eyes = 'angry';
      P.n = mix3(mix3(NECK0, [-0.12, -0.8, 0.55], wind), [1.05, 1.08, 1.0], stab);
      P.hp = 0.1 + 0.15 * wind + 0.16 * stab;
      P.lean = -0.06 * wind + 0.2 * stab;
      P.z = -0.01 * wind + 0.014 * stab;
      P.crouch = 0.5 * wind;
      P.y = -crouchDrop(P.crouch);
      P.wF = mix3(REST, [0.3, 0.1, 0.35], stab);
      P.wB = mix3(REST, [0.3, 0.1, 0.35], stab);
      P.swing = -0.25 * bounce(u - 0.47, 4, 12);
      if (u >= 0.47 && u < 0.7) P.rz = Math.sin(u * 60) * 0.03;
      if (once('peck', 0.47)) C.chips(flake, [WHITE_M, NOTE_A], beakTip, 0, 3, 0.14);
      return true;
    }
    if (state === 'skill') {
      // 챙—: 0~1.0초 날개를 천천히 펴 올리며 채를 높이 듦 → 1.0초 첫 울림 → 1.0~1.6초 날개를 반대쪽으로 크게 돌림 → 1.6초 둘째 울림 (더 크게) → 날개를 접고 고개 까딱
      const H1 = 1.0, H2 = 1.6;
      const raise = smooth(seg(u, 0, 0.85));
      const fold = smooth(seg(u, 1.74, 2.12));
      const HOLD = [STRIKE[0] - 0.22, STRIKE[1], 0.1]; // 치고 나서 채가 살짝 튕겨 나온 자리
      if (u < 0.9) { P.wB = mix3(REST, UP, raise); P.wB[0] += 0.18 * smooth(seg(u, 0.78, 0.9)); P.beat = raise; } // 치기 바로 앞에 한 뼘 더 젖힘
      else if (u < H1) { const k = seg(u, 0.9, H1) ** 2; P.wB = mix3([UP[0] + 0.18, UP[1], UP[2]], STRIKE, k); P.beat = 1 + k; }
      else if (u < 1.32) { const k = smooth(seg(u, H1, 1.32)); P.wB = mix3(STRIKE, WIDE, k); P.beat = 2 - smooth(seg(u, H1, 1.12)); }
      else if (u < 1.5) { P.wB = mix3(WIDE, UP2, smooth(seg(u, 1.32, 1.5))); P.beat = 1; }
      else if (u < H2) { const k = seg(u, 1.5, H2) ** 2; P.wB = mix3(UP2, STRIKE, k); P.beat = 1 + k; }
      else { const k = smooth(seg(u, H2, 1.72)); P.wB = mix3(mix3(STRIKE, HOLD, k), REST, fold); P.beat = (2 - k) * (1 - fold); }
      // 빈 날개: 함께 우아하게 펴 올렸다가, 채 쥔 날개가 돌 때 반대로 더 높이 들고, 끝에 같이 접음
      const open2 = smooth(seg(u, H1, 1.4));
      P.wF = mix3(mix3(mix3(REST, [1.25, 0, 0.8], raise), [1.95, 0, 0.95], open2), REST, fold);
      // 몸: 채를 들 때 가슴을 펴고, 날개를 돌릴 때 반대쪽으로 살짝 기울었다가 돌아옴
      const sway = Math.sin(PI * seg(u, H1, 1.55));
      P.rz = 0.07 * sway;
      P.ry = -0.12 * sway;
      P.lean = -0.05 * raise * (1 - fold);
      P.y = 0.004 * raise * (1 - fold) - 0.004 * (bounce(u - H1, 7, 22) + 1.4 * bounce(u - H2, 7, 22));
      const k1 = u - H1, k2 = u - H2;
      // 고개: 채를 올려다봤다가, 칠 때마다 트라이앵글을 내려다보고, 끝에 까딱
      const look = raise * (1 - smooth(seg(u, 0.88, H1)));
      const nod = Math.sin(PI * seg(u, 1.82, 2.1));
      setNeck(P, -0.1 * look + 0.16 * nod, -0.12 * look + 0.14 * nod, 0.1 * look + 0.05 * nod);
      P.hp = 0.1 - 0.3 * look + 0.3 * (u >= 0.95 && u < 1.25 ? Math.sin(PI * seg(u, 0.95, 1.25)) : 0) + 0.35 * nod;
      P.hy = 0.3 * look;
      // 트라이앵글: 맞는 순간 부르르 떨며 채 반대쪽으로 밀렸다가 좌우로 흔들림 (둘째가 더 큼)
      P.ring = (k1 >= 0 ? Math.exp(-5 * k1) : 0) + (k2 >= 0 ? 1.6 * Math.exp(-4.5 * k2) : 0);
      P.swing = (k1 >= 0 && k2 < 0 ? -0.32 * Math.exp(-3 * k1) * Math.sin(11 * k1) : 0) + (k2 >= 0 ? -0.5 * Math.exp(-3 * k2) * Math.sin(11 * k2) : 0);
      if (once('chime1', H1)) chime(10, 0.22, 0.9);
      if (once('chime2', H2)) { chime(14, 0.32, 1.2); chime(8, 0.16, 0.8); }
      P.eyes = u < H1 ? 'angry' : u < 1.8 ? 'open' : 'happy';
      if (u >= H1 && u < 1.8) P.eyeS = 1.25;
      P.blink = 1;
      return true;
    }
    if (state === 'notice') {
      // 깜짝: 목을 꼿꼿이 쭉 뽑아 올리고 날개를 움찔, 고개를 홱 (키 큰 새라 폴짝 뛰지 않음)
      const up = outBack(seg(u, 0.05, 0.3)) * (1 - smooth(seg(u, 1.0, 1.3)));
      setNeck(P, -0.22 * up, 0.18 * up, -0.06 * up);
      P.hz = 0.22 * Math.sin(seg(u, 0.3, 0.9) * PI) * Math.sin(u * 7);
      P.wB = mix3(REST, [0.3, 0.1, 0.3], up);
      P.wF = mix3(REST, [0.3, 0.1, 0.3], up);
      P.sxz *= 1 + 0.04 * up;
      P.swing = 0.2 * bounce(u - 0.1, 4, 12);
      P.eyeS = 1 + 0.35 * up;
      P.blink = 1;
      P.bang = u < 0.08 ? 0 : u < 1.0 ? outBack(seg(u, 0.08, 0.28)) : 1 - seg(u, 1.0, 1.3);
      P.perk = up;
      return true;
    }
    if (state === 'angry') {
      // 성남: 목을 S 자로 당겨 부리를 겨누고, 두 날개를 반쯤 펴 어깨를 부풀리며 부르르 (트라이앵글도 잘그락)
      const on = smooth(seg(u, 0.08, 0.25)) * (1 - smooth(seg(u, 0.85, 1.1)));
      const flap = 0.12 * Math.sin(u * 18) * on;
      setNeck(P, -0.1 * on, -0.5 * on, 0.4 * on);
      P.hp = 0.1 + 0.12 * on;
      P.wB = mix3(REST, [0.95 + flap, 0, 0.75], on);
      P.wF = mix3(REST, [0.95 - flap, 0, 0.75], on);
      P.sxz *= 1 + 0.06 * on;
      P.rz = Math.sin(u * 40) * 0.015 * on;
      P.ring = 0.35 * on;
      P.swing = 0.12 * Math.sin(u * 20) * on;
      P.eyes = 'angry';
      P.blink = 1;
      P.anger = angerPulse(u - 0.12, t);
      P.red = 0.15 * on;
      P.perk = on;
      return true;
    }
    if (state === 'hit') {
      // 맞음: 몸은 꼿꼿이 둔 채 목을 움찔 뒤로 접고 부르르, 깃털이 날리고 트라이앵글이 출렁
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 26), e = Math.exp(-6 * u);
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      setNeck(P, -0.25 * e, -0.5 * e, 0.45 * e);
      P.hz = 0.2 * w;
      P.z = -0.012 * Math.sin(Math.min(1, u / 0.6) * PI);
      P.rx = -0.08 * e;
      P.sy *= 1 - 0.05 * w;
      P.wB = mix3(REST, [0.3, 0.1, 0.35], e);
      P.wF = mix3(REST, [0.3, 0.1, 0.35], e);
      P.ring = 0.5 * e;
      P.swing = 0.3 * Math.exp(-3 * u) * Math.sin(12 * u);
      P.eyes = u < 0.6 ? 'squint' : 'open';
      return true;
    }
    if (state === 'die') {
      // 쓰러짐: 비틀 → 긴 다리가 꺾이며 주저앉음 → 옆으로 쿵, 목이 힘없이 늘어짐 → 펑
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const sway = seg(u, 0, 0.35), sit = smooth(seg(u, 0.25, 0.5)), fall = smooth(seg(u, 0.45, 0.68));
      P.hz = 0.3 * Math.sin(sway * PI * 2) * (1 - fall);
      P.rz = 0.12 * Math.sin(sway * PI * 2) * (1 - sit) + (PI / 2) * fall;
      P.crouch = 1.6 * sit * (1 - fall);
      P.y = -crouchDrop(P.crouch) + hooks.lie * fall + 0.004 * Math.abs(wobble(u - 0.68, 7, 30));
      P.n = mix3(mix3(NECK0, [0.1, -0.6, 0.4], sit * (1 - fall)), [0.7, 1.0, 1.25], fall);
      P.hp = 0.1 + 0.5 * fall;
      const flop = 0.3 * Math.sin(seg(u, 0.4, 0.75) * PI); // 쓰러지며 날개가 힘없이 퍼덕
      P.wB = mix3(REST, [0.6, 0, 0.7], flop);
      P.wF = mix3(REST, [0.6, 0, 0.7], flop);
      P.ring = 0.6 * Math.exp(-5 * Math.abs(u - 0.68));
      P.swing = 0.25 * Math.sin(u * 9) * (1 - fall);
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.blink = 1;
      P.limp = fall;
      if (once('thud', 0.68)) C.chips(chip, [WHITE_M, BLACK], trunk, 0, 4, 0.18);
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('puff', 1.4)) { C.poof(core, 0.05); hooks.dieFx(); }
      return true;
    }
    return false;
  };

  // 목 휘기: 목 뿌리 기준 yz 평면에서 마디 셋을 이어 매끈한 곡선 → 둘레를 따라 관을 다시 그림
  const pts = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const _p = new THREE.Vector3(), _t = new THREE.Vector3();
  let neckKey = '';
  const bendNeck = (A) => {
    const key = A.map((a) => a.toFixed(4)).join();
    if (key === neckKey) return;
    neckKey = key;
    pts[1].set(0, 0, 0);
    pts[0].set(0, -0.012 * Math.cos(A[0]), -0.012 * Math.sin(A[0]));
    for (let i = 0; i < 3; i++) pts[i + 2].set(0, pts[i + 1].y + NECK_L[i] * Math.cos(A[i]), pts[i + 1].z + NECK_L[i] * Math.sin(A[i]));
    pts[5].set(0, pts[4].y + 0.009 * Math.cos(A[2]), pts[4].z + 0.009 * Math.sin(A[2]));
    curve.updateArcLengths();
    const pos = neckGeo.attributes.position;
    for (let i = 0; i <= NR; i++) {
      const k = i / NR;
      curve.getPointAt(k, _p);
      curve.getTangentAt(k, _t);
      const r = lerp(0.0088, 0.0058, smooth(Math.min(1, k * 1.15))) + 0.0014 * smooth(Math.max(0, (k - 0.85) / 0.15)); // 뿌리는 굵고 위는 가늘게, 머리 밑에서 살짝 넓어져 머리와 매끈하게 이어짐
      for (let j = 0; j < NA; j++) {
        const a = (j / NA) * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        pos.setXYZ(i * NA + j, ca * r, _p.y + sa * r * -_t.z, _p.z + sa * r * _t.y); // 옆(x) · 앞(관에 수직인 yz 방향)
      }
    }
    pos.needsUpdate = true;
    neckGeo.computeVertexNormals();
    neckGeo.computeBoundingSphere();
  };

  hooks.apply = (P, { t }) => {
    P.red = Math.min(P.red, 0.15); // 성나도 흰 몸이 분홍으로 물들지 않게
    const th = TILT + P.lean; // 지금 몸 기울기
    trunk.rotation.x = th;
    // 목·머리: 땅 기준으로 정한 기울기에서 몸 기울기만큼 되돌려, 몸을 숙여도 목 모양은 그대로
    bendNeck([P.n[0] - th, P.n[1] - th, P.n[2] - th]);
    neckG.rotation.y = P.nyaw;
    head.position.copy(pts[4]);
    head.rotation.set(P.hp - th, P.hy, P.hz - 0.25 * P.limp);
    // 날개
    for (const w of wings) {
      const W = w.s > 0 ? P.wB : P.wF;
      w.g.rotation.set(W[0] + 0.15 * P.limp, w.s * W[1], -w.s * (W[2] + 0.3 * P.limp));
    }
    // 채: 접음(0) → 날개 끝에서 곧게(1) → 트라이앵글에 닿음(2)
    const bt = Math.min(2, Math.max(0, P.beat));
    if (bt <= 1) wrist.quaternion.slerpQuaternions(Q_REST, Q_ALONG, smooth(bt));
    else wrist.quaternion.slerpQuaternions(Q_ALONG, Q_STRIKE, bt - 1);
    // 트라이앵글: 몸 기울기를 되돌려 늘 곧게 늘어지고, 맞으면 부르르 떨며 좌우로 흔들림
    const rg = P.ring;
    tri.rotation.set(-th, 0, P.swing + Math.sin(t * 150) * 0.05 * rg);
    tri.position.set(ANCHOR[0] + Math.sin(t * 173) * 0.0011 * rg, ANCHOR[1] + Math.cos(t * 131) * 0.0005 * rg, ANCHOR[2]);
    tail.rotation.x = 0.25 * P.limp + 0.06 * Math.sin(P.step * PI * 2) * P.gait;
    // 다리: 걸음 한 바퀴 = 디딤(발은 땅에 평평, 다리가 앞→뒤로 쓸림) → 들기(발목이 뒤로 접히며 발이 들리고 발가락이 오므라짐) → 앞으로 뻗어 내디딤
    legs.forEach(({ hip, tars, foot, toes }, i) => {
      let a = 0, ank = 0, curl = 0;
      if (P.gait > 0.01) {
        const c = (((P.step + i) / 2) % 1 + 1) % 1;
        if (c < 0.58) a = lerp(-0.31, 0.29, c / 0.58); // 디딤: 몸이 앞으로 나가며 다리가 뒤로
        else {
          const w = (c - 0.58) / 0.42, up = Math.sin(w * PI);
          a = lerp(0.29, -0.31, smooth(w)) - 0.25 * up; // 들어서 앞으로 (허벅지를 살짝 더 들어 올림)
          ank = 1.2 * Math.sin(Math.min(1, w * 1.25) * PI); // 발목이 뒤로 접혔다가 내디딜 땐 쭉 펴짐
          curl = up; // 들린 발은 발가락을 오므림
        }
        a *= P.gait; ank *= P.gait; curl *= P.gait;
      }
      const up = i === 1 ? P.oneLeg : 0; // 외다리: 정강이를 앞으로, 발목을 뒤로 접어 발을 배 밑 깃털 속에 넣음
      const lp = P.limp, cr = P.crouch;
      const stand = (1 - up) * (1 - lp);
      a += (Math.asin(THREE.MathUtils.clamp(P.z / (HIP - 0.0012), -0.6, 0.6)) - 0.35 * cr) * stand; // 몸이 앞뒤로 쏠려도 발은 땅에 그대로
      ank += 0.7 * cr * stand;
      a = a * stand - 0.55 * up - 0.5 * lp;
      ank = ank * stand + 2.55 * up + 1.5 * lp; // 쓰러지면 다리를 힘없이 오므림
      curl = Math.max(curl, up, lp);
      hip.rotation.x = a;
      hip.rotation.z = (i ? -1 : 1) * 0.15 * lp;
      tars.rotation.x = ank;
      // 발은 땅에 닿아 있는 동안 늘 평평하게 (위 마디들의 기울기를 되돌림), 들리면 발끝이 아래로 처짐
      const flat = -(a + ank);
      foot.rotation.x = lerp(flat, flat + 0.7, curl) * (1 - Math.max(up, lp)) + 0.6 * Math.max(up, lp);
      for (const tg of toes) tg.rotation.set(tg.userData.back ? -0.6 * curl : 0.9 * curl, tg.userData.yaw * (1 - 0.6 * curl), 0, 'YXZ'); // 오므릴 땐 앞발가락이 아래로 말리며 모임
    });
  };
  return C.api;
}
