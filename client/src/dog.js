// 사냥개 (사냥꾼 2차 전직 특성): 진돗개. 쫑긋 선 세모 귀 · 여우처럼 갸름한 주둥이 · 등 위로 말린 굵은 꼬리 (뼈대는 숲 늑대 monsters/neukdae.js 처럼 forestkit)
// 털색 셋(COATS) 중 하나. 동작: 대기(꼬리 살랑) · 걷기 · 뛰기 · 앉기 · 물기 · 맞음 · 쓰러짐(누워 💤) · 일어나기
// 몸 묶음·얼굴·공통 동작은 forestkit.js. 움직임(어디로 갈지)은 hunt-dog.js
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LEG_R = 0.021; // 다리를 흔드는 축(다리 묶음 원점, 몸 속)에서 발까지 (발 자리 y -0.0206)
import { createCritter, PI, seg, smooth, wobble, lerp } from './monsters/forestkit.js';

export const DOG_MOTIONS = {
  walk: { label: '걷기', loop: true },
  run: { label: '뛰기', loop: true },
  sit: { label: '앉기 (꼬리 살랑)', loop: true },
  bite: { label: '물기', dur: 0.6 },
  down: { label: '쓰러짐 (잠듦)', loop: true },
  up: { label: '일어나기', dur: 0.8 },
};
export const DOG_BITE_AT = 0.22; // 물기 동작에서 이빨이 닿는 때 (초)

// 털색: 몸 · 짙은 곳(귀·등 얼룩) · 밝은 곳(주둥이·가슴·발)
export const COATS = [
  { name: '백구', body: '#f3eee3', dark: '#e3d7c1', light: '#ffffff' },
  { name: '황구', body: '#d49a56', dark: '#b9783a', light: '#f7e9cf' },
  { name: '흑구', body: '#36302e', dark: '#221d1c', light: '#d9a46a' },
];

const TOP = 0.142;

export function createDog({ coat = 0, fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '사냥개', motions: DOG_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 }); // 발바닥이 땅에 딱 닿게 (공통 띄우기 없이)
  const { body, core, add, mat, hooks } = C;
  const K = COATS[coat % COATS.length];
  const BODY = mat(K.body, 0.9);
  const DARK = mat(K.dark, 0.9);
  const LIGHT = mat(K.light, 0.95);
  const NOSE = mat('#24242a', 0.25);
  const INNER = mat('#e9b7a6', 0.9);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸통+목: 매끈한 한 덩어리. 옆모습 단면을 돌려 만든 달걀꼴에서 배는 허리에서 살짝 올려붙이고,
  // 앞쪽 위는 머리 밑으로 끌어올려 목이 된다 (따로 붙인 목 덩어리 없이 이어지게)
  const BACK = -0.052, FRONT = 0.034, RMAX = 0.032, BY = 0.042;
  const prof = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    prof.push(new THREE.Vector2(RMAX * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * (0.9 + 0.12 * t), BACK + (FRONT - BACK) * t));
  }
  const sstep = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
  const bodyGeo = new THREE.LatheGeometry(prof, 48).rotateX(PI / 2).scale(0.84, 0.8, 1); // 옆으로 좁게 (정면에서 다리 밖으로 튀어나오지 않게)
  {
    const p = bodyGeo.attributes.position, col = [], cB = new THREE.Color(K.body), cL = new THREE.Color(K.light), c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k);
      let y = p.getY(k);
      if (y < 0) y *= 1 - 0.32 * Math.exp(-(((z + 0.016) / 0.022) ** 2)); // 허리 배를 올려붙임
      else y = y * (1 - 0.06 * Math.exp(-(((z + 0.012) / 0.03) ** 2))) + 0.5 * y * sstep(-0.012, 0.03, z); // 등선 살짝 · 앞쪽 위는 목으로 솟음
      p.setY(k, y);
      // 무늬: 배 아래에서 시작해 앞으로 갈수록 넓어지며 가슴·목 앞까지 하나로 이어지는 밝은 털 (엉덩이 쪽은 없음)
      const th = Math.atan2(Math.abs(x), -y); // 0 바로 아래 → π 바로 위
      const w = 0.55 + 1.5 * sstep(-0.03, 0.036, z); // 허용 각도: 배는 좁게, 가슴·목 앞은 넓게
      const m = (1 - sstep(w - 0.08, w + 0.08, th)) * sstep(-0.046, -0.03, z);
      c.copy(cB).lerp(cL, m);
      col.push(c.r, c.g, c.b);
    }
    bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    bodyGeo.translate(0, BY, 0);
    bodyGeo.computeVertexNormals();
  }
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 꼭짓점마다 털색을 칠한 재질 (몸·다리)
  const LEG_B = new THREE.Color(K.body), LEG_L = new THREE.Color(K.light);
  add(bodyGeo, PAINT, core, '몸');
  // 다리 넷: 굵고 짧게 · 동그란 발
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.0125, 0.028, sz > 0 ? 0.01 : -0.029);
    core.add(g);
    // 짧은 다리: 곧고 위 끝은 둥글게 좁아져 몸 속에 묻힌다 (위가 굵으면 걸을 때 다리를 내리는 순간 몸의 좁은 아랫부분 밖으로 삐져나옴)
    const lp = [[0.0001, -0.022], [0.0084, -0.02], [0.0086, -0.012], [0.0088, -0.004], [0.0086, 0.006], [0.0072, 0.014], [0.0001, 0.018]].map(([x, y]) => new THREE.Vector2(x, y));
    // 일자 막대가 아니라 자연스럽게 선 다리: 발끝은 살짝 바깥으로, 앞다리는 곧게 조금 앞으로, 뒷다리는 허벅지가 뒤로 빠졌다가 발목에서 앞으로 굽는다
    const bend = (y) => { // y: 다리 위(0.016) → 발(-0.022), 그 높이에서 옆(x)·앞뒤(z)로 얼마나 비킬지
      const u = THREE.MathUtils.clamp((0.016 - y) / 0.038, 0, 1); // 0 위 → 1 발
      return sz > 0 ? [sx * 0.0022 * u * u, 0.0022 * u - 0.0012 * Math.sin(PI * u)] : [sx * 0.0022 * u * u, -0.0048 * Math.sin(PI * u * 0.85) + 0.002 * u];
    };
    const leg = new THREE.LatheGeometry(lp, 14);
    const pos = leg.attributes.position;
    // 다리 색: 앞다리는 앞·안쪽이 가슴털에서 이어 내려오는 밝은 털, 네 다리 모두 발목 아래는 양말처럼 밝게 (몸 무늬와 툭 끊기지 않게 부드럽게 섞음)
    const col = [], c = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), rr = Math.hypot(x, z) || 1;
      const fwd = z / rr, inner = -sx * x / rr; // 이 꼭짓점이 앞을 보는 정도 · 몸 안쪽을 보는 정도
      let m = sz > 0 ? THREE.MathUtils.clamp(0.55 + 0.75 * fwd + 0.45 * inner, 0, 1) : THREE.MathUtils.clamp(0.1 + 0.7 * inner - 0.3 * fwd, 0, 1) * THREE.MathUtils.smoothstep(y, -0.004, 0.012);
      m = Math.max(m, THREE.MathUtils.smoothstep(-y, 0.006, 0.016)); // 양말
      c.copy(LEG_B).lerp(LEG_L, m);
      col.push(c.r, c.g, c.b);
      const [dx, dz] = bend(y); pos.setX(k, x + dx); pos.setZ(k, z + dz);
    }
    leg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    leg.computeVertexNormals();
    leg.userData.hullKeep = (x, y) => y < -0.003; // 몸에 들어가는 윗부분은 윤곽선을 부풀리지 않음 (다리를 흔들어도 몸과 만나는 곳에 고리 선이 안 생김)
    add(leg, PAINT, g, '다리');
    const [px, pz] = bend(-0.02);
    const paw = add(sph(1, 14, 10).scale(0.0098, 0.0072, 0.0114), LIGHT, g, '발');
    paw.position.set(px, -0.0206, pz + 0.0024);
    paw.rotation.y = sx * 0.15; // 발끝도 살짝 바깥을 본다
    return { g, i, paw, y0: g.position.y, front: sz > 0, diag: (sx > 0) === (sz > 0) ? 0 : 1 };
  });
  // 머리: 크고 동그란 머리 · 양 볼에 복슬한 털 · 짧고 둥근 주둥이 · 반짝이는 큰 코 · 크게 쫑긋 선 세모 귀 (안쪽은 분홍)
  const head = new THREE.Group();
  head.position.set(0, 0.074, 0.035);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.012, 0], r: [0.038, 0.034, 0.033] };
  add(sph(1, 24, 18).scale(...HEAD.r).translate(...HEAD.c), BODY, head, '머리');
  const MUZ = { parent: head, c: [0, -0.005, 0.025], r: [0.0162, 0.0118, 0.016] };
  add(sph(1, 16, 12).scale(...MUZ.r).translate(...MUZ.c), LIGHT, head, '주둥이');
  // 코: 주둥이 앞 윗면에 반쯤 묻힌 작은 둥근 세모 코 (주둥이 곡면 방향으로 눕힘)
  const nose = add(sph(1, 16, 12).scale(0.0058, 0.0042, 0.0044), NOSE, head, '코', 0); // 까만 코는 윤곽선 없이 (윤곽이 주둥이 위로 호처럼 비어져 나옴)
  nose.position.set(0, -0.0005, 0.04);
  nose.rotation.x = -0.25;
  // 귀: 두께 있는 둥근 세모 (모서리를 깎아 부드럽게) · 끝은 살짝 앞으로, 귓구멍은 바깥 앞을 본다 · 안쪽 분홍은 오목하게 안에
  const earShape = (w, h, round = false) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w, 0);
    sh.quadraticCurveTo(-w * 0.75, h * 0.6, -w * 0.12, h * 0.96);
    sh.quadraticCurveTo(0, h * 1.03, w * 0.12, h * 0.96);
    sh.quadraticCurveTo(w * 0.75, h * 0.6, w, 0);
    if (round) sh.quadraticCurveTo(0, -h * 0.32, -w, 0); // 귀속 분홍: 밑을 둥글게 (잘린 것처럼 보이지 않게)
    else sh.lineTo(-w, 0);
    return sh;
  };
  // 밑동은 머리 속 깊이까지 내려가 둥근 머리에 틈 없이 박힌다
  const EAR_SINK = 0.013, EAR_CUP = 20;
  const earLow = (y) => THREE.MathUtils.smoothstep(0.008 - y, 0, 0.008 + EAR_SINK); // 0 귀 중간 위 → 1 머리 속 맨 아래 (꺾임 없이 부드럽게)
  const earGeo = new THREE.ExtrudeGeometry(earShape(0.0165, 0.03 + EAR_SINK), { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0022, bevelSegments: 3, curveSegments: 12, steps: 1 }).translate(0, -EAR_SINK, -0.0015);
  {
    const p = earGeo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k);
      const low = earLow(y);
      p.setX(k, p.getX(k) * (1 - 0.65 * low)); // 머리 속 부분은 아래로 갈수록 좁게 (귀를 기울여도 옆머리로 비어져 나오지 않게)
      if (p.getZ(k) < 0) p.setZ(k, p.getZ(k) + EAR_CUP * p.getX(k) ** 2 * (1 - low)); // 뒷면만 가운데가 볼록 (앞면은 평평히 둬야 분홍 귀속이 가려지지 않음: 판 꼭짓점이 가장자리뿐이라 앞면을 휘면 가운데가 평평한 다리처럼 분홍을 덮음)
    }
    earGeo.computeVertexNormals();
    earGeo.userData.hullKeep = (x, y) => y > -0.005; // 머리에 박힌 밑동은 윤곽선을 부풀리지 않음 (귀 둘레 선 없이 머리에서 자라난 듯)
  }
  const innerGeo = new THREE.ShapeGeometry(earShape(0.0098, 0.028), 10).translate(0, -0.003, 0.0044); // 아래는 머리 속까지 내려가 머리 경계에서 자연스럽게 묻힘
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.021, 0.029, -0.004);
    head.add(g);
    const e = new THREE.Group();
    e.rotation.set(0.28, s * 0.28, -s * 0.4); // 끝은 앞으로 조금·바깥으로 벌어지게 (움직임 쪽 기본 기울기 0.15 를 이기고), 귓구멍은 바깥 앞
    g.add(e);
    add(earGeo, BODY, e, '귀');
    add(innerGeo, INNER, e, '귀속', 0);
    return { g, s };
  });
  C.makeFace(HEAD, { eye: 0.032, gap: 0.0165, y: 0.014, mouthShape: MUZ, mouthY: -0.011, mouthW: 0.014, blush: [0.025, 0.004, 0.012] });
  // 꼬리: 뒤쪽 위로 솟아 끝만 살짝 앞·한쪽으로 휘는 강아지 꼬리 · 밑동에서 가운데로 갈수록 복슬하게 굵어졌다가 끝으로 가늘어짐 · 끝은 밝은 털로 번짐 (흔들기)
  const tail = new THREE.Group();
  tail.position.set(0, 0.058, -0.044);
  core.add(tail);
  const curl = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 0.009, -0.009), V(0.001, 0.02, -0.014), V(0.002, 0.031, -0.013), V(0.004, 0.039, -0.007), V(0.006, 0.043, 0.001)]); // 엉덩이에서 뒤쪽 위로 솟아 끝만 살짝 앞으로 휨 (등 위로 넘어가 아래로 꺾이면 전갈 꼬리처럼 보임)
  const tailR = (t) => (0.0095 + 0.0033 * Math.sin(PI * Math.min(t / 0.8, 1))) * (1 - THREE.MathUtils.smoothstep(t, 0.62, 1)) ** 0.55 + 0.0006; // 가운데가 복슬, 끝은 붓끝처럼 모아짐
  const TSEG = 40, TRAD = 14, tailGeo = new THREE.TubeGeometry(curl, TSEG, 0.01, TRAD);
  {
    const p = tailGeo.attributes.position, col = [], c = new THREE.Color(), q = new THREE.Vector3();
    for (let i = 0; i <= TSEG; i++) {
      const t = i / TSEG, ctr = curl.getPointAt(t), k = tailR(t) / 0.01, m = THREE.MathUtils.smoothstep(t, 0.62, 0.9);
      c.copy(LEG_B).lerp(LEG_L, m);
      for (let j = 0; j <= TRAD; j++) {
        const v = i * (TRAD + 1) + j;
        q.fromBufferAttribute(p, v).sub(ctr).multiplyScalar(k).add(ctr);
        p.setXYZ(v, q.x, q.y, q.z);
        col.push(c.r, c.g, c.b);
      }
    }
    tailGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    tailGeo.computeVertexNormals();
  }
  add(tailGeo, PAINT, tail, '꼬리');
  add(sph(tailR(0), 12, 9), BODY, tail, '꼬리'); // 밑동 (엉덩이에 묻힘)

  hooks.lie = 0.0325;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.1, 0.03];
  const fur = sph(0.005, 8, 6);
  hooks.hitFx = () => C.chips(fur, [BODY, LIGHT], core, 0.06, 5);
  hooks.dieFx = () => {};
  const zGeo = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZZZ = mat('#cfd8ff', 0.6);

  // P 에 더하는 것: hx·hy 머리 · tw 꼬리 흔들기 · tx 꼬리 들기 · step 걸음 박자(바퀴) · gait 다리 흔드는 정도 · run 뛰는 걸음 섞기 · sit 앉음 · lie 누움 · ear 귀 쫑긋
  // 걸음 박자는 동작이 바뀌어도 이어지게 따로 센다 (0 으로 되감으면 넘어가는 동안 다리가 몇 바퀴를 휘저음)
  // 실제로 움직이는 빠르기를 알려 주면(setSpeed, 모델 단위/초) 디딘 발이 땅에 붙어 밀리도록 박자를 맞춘다 (모르면 시안 박자)
  //   한 바퀴에 몸이 나아가는 거리 = 디딘 동안 발이 쓸고 지나가는 거리 × 2 = 4 · 흔드는 축~발 0.021 · sin(흔드는 각)
  //   뛰기는 앞발·뒷발이 다 뜬 채 날아가는 거리까지 더해 한 바퀴가 더 길다 (× 1.7). 너무 잦으면 다리가 떨리듯 보여 박자 위를 막는다
  //   다리가 짧아 발을 땅에 딱 붙이려면 초당 7~9 걸음이 돼 다리가 떨리듯 보인다. 그래서 박자 위를 낮게 막고(걷기 3.6 · 뛰기 4.8),
  //   느릴 땐 보폭을 줄여 천천히 · 빠를 땐 보폭을 넓혀 성큼성큼. 뛰기는 박자를 빠르기에 따라 조금만 올리고 나머지는 떠서 나아간다
  let stepPh = 0, speed = 0, hz = 0;
  const clamp = THREE.MathUtils.clamp;
  //   빨리 갈수록 다리를 더 크게 뻗어 보폭을 넓힌다 (walkAmp·runAmp: 걷기·뛰기 흔드는 각)
  const walkAmp = () => (speed > 0 ? clamp(0.28 + speed * 1.6, 0.28, 0.6) : 0.42);
  const runAmp = () => (speed > 0 ? clamp(0.62 + (speed - 0.6) * 0.5, 0.62, 0.85) : 0.62);
  const hzOf = (gait) => {
    if (!(speed > 0)) return gait === 'run' ? 5.2 : 3.4; // 빠르기를 모름: 시안 박자
    if (gait === 'run') return clamp(3 + speed * 1.6, 3, 4.8);
    return clamp(speed / (4 * LEG_R * Math.sin(walkAmp())), 0.8, 3.6);
  };
  hooks.pose = (P, { state, u, t, dt, once }) => {
    const gait = state === 'run' || state === 'walk' ? state : null;
    if (gait) {
      const want = hzOf(gait);
      hz = hz > 0 ? hz + (want - hz) * Math.min(1, dt * 8) : want; // 박자가 툭 바뀌지 않게 부드럽게
      stepPh += dt * hz;
    } else hz = 0;
    P.hx = 0; P.hy = 0; P.tw = Math.sin(t * 9) * 0.35; P.tx = 0.06; P.step = stepPh; P.gait = 0; P.run = 0; P.ramp = 0.62; P.wamp = walkAmp(); P.sit = 0; P.down = 0; P.ear = 0;
    if (state === 'idle') {
      const c = t % 5;
      P.hy = c > 2.5 && c < 4 ? 0.45 * Math.sin(seg(c, 2.5, 4) * PI * 2) : 0; // 두리번
      P.hx = Math.sin(t * 0.8) * 0.05;
      P.mouth = 'smile';
      return false;
    }
    if (state === 'walk') {
      P.gait = 1;
      // 걷기는 몸을 띄우지 않는다 (몸이 뜨면 디딘 발까지 땅에서 떠 미끄러지듯 보임)
      P.hx = Math.sin(stepPh * PI * 2) * 0.04;
      P.tw = Math.sin(u * 12) * 0.45;
      P.mouth = 'wide';
      return true;
    }
    if (state === 'run') {
      // 뛰기: 앞발 둘·뒷발 둘이 함께 (깡충깡충), 몸이 앞뒤로 출렁
      P.gait = 1;
      P.run = 1;
      P.ramp = runAmp();
      const ph = stepPh * PI * 2;
      P.y = Math.max(0, Math.sin(ph - 0.5)) * (speed > 0 ? clamp(0.005 + speed * 0.005, 0.005, 0.01) : 0.007); // 디딜 때는 땅에 닿고, 박차고 나간 뒤에만 살짝 뜸 (빠를수록 더 멀리 뛰니 조금 더 높이)
      P.rx = Math.sin(ph + 0.6) * 0.08;
      P.hx = -Math.sin(ph) * 0.08;
      P.tw = Math.sin(u * 16) * 0.3;
      P.tx = 0;
      P.ear = -0.5;
      P.mouth = 'wide';
      return true;
    }
    if (state === 'sit') {
      // 엉덩이를 깔고 앉아 꼬리를 바닥에서 살랑 · 가끔 고개를 갸웃
      P.sit = 1;
      P.y = 0.0045; // 다리가 짧아 조금만 띄워도 앞발이 뜬다 (엉덩이가 땅에 닿을 만큼만)
      P.tw = Math.sin(t * 7) * 0.5;
      const c = t % 7;
      P.hy = c > 4 && c < 5.5 ? 0.25 * Math.sin(seg(c, 4, 5.5) * PI) : 0;
      P.hx = -0.1;
      P.mouth = 'wide';
      return true;
    }
    if (state === 'bite') {
      // 몸을 낮췄다가 앞으로 콱 (DOG_BITE_AT 에 닿음) → 고개를 흔들고 물러남
      const low = smooth(seg(u, 0, 0.09));
      const lunge = smooth(seg(u, 0.08, DOG_BITE_AT));
      const back = smooth(seg(u, 0.32, 0.6));
      P.sy *= 1 - 0.1 * low * (1 - lunge);
      P.rx = 0.1 * low * (1 - lunge) - 0.12 * lunge * (1 - back);
      P.z = lerp(0.05 * lunge * lunge, 0, back);
      P.y = Math.sin(lunge * PI) * 0.012;
      P.hx = 0.12 * low - 0.25 * lunge * (1 - back);
      P.hy = Math.sin(PI * seg(u, DOG_BITE_AT, 0.42)) * Math.sin((u - DOG_BITE_AT) * 45) * 0.22; // 흔들기는 0 에서 부드럽게 커졌다 잦아듦
      P.eyes = 'angry';
      P.mouth = u > DOG_BITE_AT - 0.05 && u < 0.4 ? 'grit' : 'wide';
      P.tx = 0.3;
      P.ear = -0.4 * low;
      return true;
    }
    if (state === 'hit') {
      // 맞음: 움찔 찌부 → 뒷발에 무게를 싣고 뒤로 젖힘 (공통 동작은 몸을 바닥 가운데 기준으로 젖혀 뒷발이 땅에 파묻힘)
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 26);
      P.sy = 1 - 0.18 * w;
      P.sxz = 1 + 0.1 * w;
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.z = -0.025 * Math.sin(Math.min(1, u / 0.7) * PI);
      P.rx = -0.3 * Math.exp(-5 * u) * smooth(seg(u, 0, 0.05));
      P.hx = -0.15 * Math.exp(-4 * u);
      P.ear = -0.6 * Math.exp(-3 * u);
      P.tx = 0.06 + 0.3 * Math.exp(-4 * u); // 꼬리는 뒤로 (− 면 몸 쪽으로 꺾여 몸을 뚫음)
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
      return true;
    }
    if (state === 'down') {
      // 옆으로 누워 어질어질 · 머리 위로 Z 가 둥실
      P.rz = PI / 2;
      P.y = hooks.lie;
      P.down = 1;
      P.eyes = 'dead';
      P.mouth = 'wavy';
      P.tw = 0;
      P.limp = 1;
      if (once('z' + Math.floor(u / 1.1), Math.floor(u / 1.1) * 1.1)) C.drift(zGeo, ZZZ, C.at(head, 0, 0.03, 0), { life: 1.6, size: 1, v: new THREE.Vector3(0, 0.05, 0) });
      return true;
    }
    if (state === 'up') {
      // 누운 채로 → 몸을 굴려 일어나 부르르
      const k = smooth(seg(u, 0, 0.5));
      P.rz = (PI / 2) * (1 - k);
      P.y = hooks.lie * (1 - k) + Math.sin(k * PI) * 0.01;
      P.limp = 1 - k;
      const w = Math.sin((u - 0.48) * 32) * Math.exp(-5 * Math.max(0, u - 0.48)) * seg(u, 0.48, 0.54); // 부르르: 0 에서 시작해 잦아듦 (한 번에 툭 기울지 않게)
      P.rz += 0.08 * w; P.sxz *= 1 + 0.05 * w;
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx + 0.38 * P.sit, P.hy, 0); // 앉으면 몸이 뒤로 기우니 고개는 앞으로 숙여 앞을 본다
    core.rotation.x += -0.45 * P.sit;
    if (!P.sit && !P.down && !P.limp) body.position.y += 0.03 * Math.abs(Math.sin(P.rx)); // 몸을 기울이면 바닥 가운데를 축으로 돌아 앞발·뒷발 한쪽이 땅에 파묻히니 그만큼 들어 올림
    tail.rotation.set(-P.tx - 0.7 * P.limp - 1.0 * P.sit, 0, P.tw); // + 는 꼬리가 앞(몸 쪽)으로 꺾여 몸을 뚫으니, 앉으면 뒤로 땅에 눕히고 쓰러지면 뒤로 축 처지게
    for (const { g, s } of ears) g.rotation.set(P.ear, 0, s * (0.15 + 0.2 * P.limp));
    // 걷기·뛰기 다리: 엉덩이를 축으로 흔들되, 디딘 발은 땅에 붙어 뒤로 밀리고(다리 높이를 내려 원호만큼 들리지 않게),
    // 앞으로 내딛는 발은 들어 올려 호를 그린다. 발바닥은 땅과 평평히, 차고 나갈 때만 발끝을 살짝 꺾음
    // rotation.x 가 + 면 발이 뒤로 → 각도가 줄어드는 동안(cos φ < 0)이 앞으로 내딛는 때
    for (const { g, i, paw, y0, front, diag } of legs) {
      let a = 0, lift = 0, kick = 0;
      if (P.gait > 0.001) {
        // 걷기는 대각선 두 발씩 번갈아, 뛰기는 앞발 둘·뒷발 둘이 함께 (조금씩 어긋나게) — 둘 사이도 섞어서 넘어감
        const ph = P.step * PI * 2 + lerp(diag * PI, (front ? 0 : PI * 0.75) + (i % 2) * 0.35, P.run);
        const amp = lerp(P.wamp ?? 0.42, P.ramp, P.run) * P.gait, up = lerp(0.0065, 0.011, P.run) * P.gait;
        a = Math.sin(ph) * amp;
        const swing = Math.max(0, -Math.cos(ph)); // 0 디딤 → 1 한창 내딛는 중
        lift = up * swing * swing;
        kick = Math.max(0, Math.sin(ph)) * Math.max(0, Math.cos(ph)) * 2 * P.gait; // 뒤로 다 밀고 떼는 순간 발끝을 꺾음
      }
      const L = LEG_R; // 흔들 때 원호만큼 발이 뜨는 것을 메우는 양 = 흔드는 축(다리 묶음 원점)~발 거리
      g.rotation.x = a + (i < 2 ? 0.45 * P.sit : -1.2 * P.sit);
      g.rotation.z = (i % 2 ? -1 : 1) * 0.4 * P.limp;
      g.position.y = y0 - L * (1 - Math.cos(a)) + lift + 0.006 * kick; // 발끝을 꺾을 때는 그만큼 들어 발끝이 땅에 묻히지 않게
      paw.rotation.x = -a * (1 - P.limp) + 0.9 * kick;
    }
  };

  C.api.setSpeed = (v) => { speed = v; };
  return C.api;
}
