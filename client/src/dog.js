// 사냥개 (사냥꾼 2차 전직 특성): 진돗개. 쫑긋 선 세모 귀 · 여우처럼 갸름한 주둥이 · 등 위로 말린 굵은 꼬리 (뼈대는 숲 늑대 monsters/neukdae.js 처럼 forestkit)
// 털색 셋(COATS) 중 하나. 동작: 대기(꼬리 살랑) · 걷기 · 뛰기 · 앉기 · 물기 · 맞음 · 쓰러짐(누워 💤) · 일어나기
// 몸 묶음·얼굴·공통 동작은 forestkit.js. 움직임(어디로 갈지)은 hunt-dog.js
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LEG_R = 0.021; // 다리를 흔드는 축(다리 묶음 원점, 몸 속)에서 발까지 (발 자리 y -0.0206)
const KNEE_Y = -0.0085; // 무릎 높이 (다리 묶음 원점 기준)
const SIT_TILT = 0.45, SIT_Y = -0.0045; // 앉을 때 몸이 뒤로 기우는 정도 · 몸을 내리는 높이 (엉덩이가 땅에 닿을 만큼)
// 다리마다 걸음 순서 (반 바퀴 단위, 왼앞·오른앞·왼뒤·오른뒤): [걷기: 한 발씩 네 박자, 총총: 대각선 두 발씩, 달리기: 앞발 둘·뒷발 둘]
const STEP = [[1, 1, 0], [0, 0, 0.11], [1.5, 2, 2.75], [0.5, 1, 0.86]];
const LIE_Z = Math.PI / 2 - 0.08; // 옆으로 누운 각 (꼭 90도면 큰 머리가 땅에 묻힘)
const BELLY = 0.0255; // 배를 깔았을 때 몸통 가운데 높이
const PAW_H = 0.0072, PAW_L = 0.0114; // 발 높이·길이의 반
import { createCritter, PI, seg, smooth, wobble, lerp } from './monsters/forestkit.js';
import { TRICKS } from './dog-tricks.js';

export const DOG_MOTIONS = {
  walk: { label: '걷기', loop: true },
  run: { label: '뛰기', loop: true },
  sit: { label: '앉기 (꼬리 살랑)', loop: true },
  bite: { label: '물기', dur: 0.6 },
  down: { label: '쓰러짐 (잠듦)', loop: true },
  ...TRICKS, // 강아지 몸짓·공격 동작 (dog-tricks.js)
  up: { label: '일어나기', dur: 1.1 },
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
  // 다리 넷: 굵고 짧게 · 동그란 발 · 무릎(앞다리는 손목, 뒷다리는 뒤꿈치)에서 둘로 나눠 걸을 때 아랫다리를 접었다 폄 (늑대와 같은 꼴)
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
    const radAt = (y) => { for (let k = 1; k < lp.length; k++) if (y <= lp[k].y) return lerp(lp[k - 1].x, lp[k].x, (y - lp[k - 1].y) / (lp[k].y - lp[k - 1].y)); return 0; };
    const rk = radAt(KNEE_Y), v2 = (x, y) => new THREE.Vector2(x, y);
    // 마디 끝은 둥글게 닫아 접혀도 틈이 보이지 않게 (둥근 끝끼리 겹침)
    const upperP = [v2(0.0001, KNEE_Y - 0.0058), v2(rk * 0.72, KNEE_Y - 0.0038), v2(rk, KNEE_Y), ...lp.filter((p) => p.y > KNEE_Y)];
    const lowerP = [...lp.filter((p) => p.y < KNEE_Y), v2(rk, KNEE_Y), v2(rk * 0.72, KNEE_Y + 0.0038), v2(0.0001, KNEE_Y + 0.0058)];
    // 다리 색: 앞다리는 앞·안쪽이 가슴털에서 이어 내려오는 밝은 털, 네 다리 모두 발목 아래는 양말처럼 밝게 (몸 무늬와 툭 끊기지 않게 부드럽게 섞음)
    const part = (prof) => {
      const leg = new THREE.LatheGeometry(prof, 14);
      const pos = leg.attributes.position, col = [], c = new THREE.Color();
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
      return leg;
    };
    // 윤곽선: 몸에 들어가는 윗부분과 서로 겹치는 둥근 마디 끝은 부풀리지 않음 (몸·무릎과 만나는 곳에 고리 선이 안 생김)
    const upper = part(upperP);
    upper.userData.hullKeep = (x, y) => y < -0.003 && y > KNEE_Y - 0.0004;
    add(upper, PAINT, g, '다리');
    const [kx, kz] = bend(KNEE_Y);
    const knee = new THREE.Group();
    knee.position.set(kx, KNEE_Y, kz);
    g.add(knee);
    const lower = part(lowerP).translate(-kx, -KNEE_Y, -kz);
    lower.userData.hullKeep = (x, y) => y < 0.0004;
    add(lower, PAINT, knee, '아랫다리');
    const [px, pz] = bend(-0.02);
    const paw = add(sph(1, 14, 10).scale(0.0098, PAW_H, PAW_L), LIGHT, knee, '발');
    paw.position.set(px - kx, -0.0206 - KNEE_Y, pz + 0.0024 - kz);
    paw.rotation.y = sx * 0.15; // 발끝도 살짝 바깥을 본다
    return { g, i, knee, paw, x0: g.position.x, y0: g.position.y, z0: g.position.z, front: sz > 0 };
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
  // 혀: 헥헥댈 때만 주둥이 밑으로 늘어짐
  const tongue = add(sph(1, 12, 8).scale(0.0046, 0.0017, 0.0085).translate(0, 0, 0.006), mat('#ef8a93', 0.5), head, '혀', 0.001);
  tongue.position.set(0, -0.0125, 0.033);
  tongue.visible = false;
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

  hooks.lie = 0.0352;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.1, 0.03];
  const fur = sph(0.005, 8, 6);
  hooks.hitFx = () => C.chips(fur, [BODY, LIGHT], core, 0.06, 5);
  hooks.dieFx = () => {};
  const zGeo = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZZZ = mat('#cfd8ff', 0.6);

  // P 에 더하는 것: hx·hy·hz 머리 숙임·돌림·갸웃 (용수철로 느긋하게) · dx·dy·dz 같은 것을 바로 (걸음·물고 흔들기처럼 빠른 짓) · tw 꼬리 흔들기 · tx 꼬리 들기 · gait 다리 흔드는 정도 · trot·gal 걸음 섞기 (0·0 걷기 → 1·0 총총 → 1·1 달리기)
  //   amp 다리 흔드는 각 · air 네 발이 다 뜬 높이 (y 는 몸만 오르내리고 발은 땅에 그대로) · ext 몸 늘임(+)·움츠림(-) · lf·lh·kf·kh 앞뒷다리 더 젖히기·무릎 접기
  //   sit 앉음 · down 누움 · ear 귀 젖힘 · earL·earR 한쪽 귀만 털기
  // 걸음 박자는 동작이 바뀌어도 이어지게 따로 센다 (0 으로 되감으면 넘어가는 동안 다리가 몇 바퀴를 휘저음)
  // 실제로 움직이는 빠르기를 알려 주면(setSpeed, 모델 단위/초) 디딘 발이 땅에 붙어 밀리도록 박자를 맞춘다 (모르면 시안 박자)
  //   한 바퀴에 몸이 나아가는 거리 = 디딘 동안 발이 쓸고 지나가는 거리 × 2 = 4 · (흔드는 축~발 0.021 · sin(흔드는 각) + 엉덩이가 앞뒤로 미는 HIP)
  //   다리가 짧아 발을 땅에 딱 붙이려면 초당 7~9 걸음이 돼 다리가 떨리듯 보인다. 그래서 박자 위를 낮게 막고(걷기 3.4 · 총총 4.3 · 달리기 4.4),
  //   느릴 땐 보폭을 줄여 천천히 · 빠를 땐 보폭을 넓혀 성큼성큼. 총총·달리기는 네 발이 뜬 동안 나머지를 나아간다
  const { clamp } = THREE.MathUtils;
  const HIP = 0.004; // 걸을 때 다리 묶음이 앞뒤로 더 나가는 거리 (어깨·엉덩이가 미는 몫)
  const GALLOP = 0.72, GALLOP_OFF = 0.62; // 이보다 빠르면 총총걸음에서 달리기로 (모델 단위/초: 마을에서 초당 4.0m · 3.5m. 주인이 걸으면 총총, 뛰면 달림)
  let stepPh = 0, speed = null, hz = 0, gal = 0, galOn = false; // speed: null 이면 빠르기를 모름 (시안 화면)
  let turn = 0, turnS = 0, acc = 0, lastV = 0; // 도는 빠르기(라디안/초) · 부드럽게 한 것 · 앞으로 붙는 빠르기
  let look = null; // 바라볼 곳 [좌우, 위아래] (몸 기준 라디안). 없으면 제멋대로 두리번
  const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  // 용수철: 귀·꼬리가 몸보다 한 박자 늦게 따라와 출렁
  const spring = (w, z) => {
    let x = 0, v = 0;
    return (to, dt) => {
      for (let n = Math.ceil(dt / 0.012), h = dt / n; n > 0; n--) { v += ((to - x) * w * w - 2 * z * w * v) * h; x += v * h; }
      return x;
    };
  };
  const earSp = spring(26, 0.35), tailSwing = spring(30, 0.5), tailLift = spring(18, 0.45), headYaw = spring(13, 0.85), headPitch = spring(14, 0.8), headTilt = spring(12, 0.75);
  // 부르르 털기: 0 에서 시작해 커졌다 잦아듦. 머리가 먼저, 몸·꼬리가 뒤따라 비틀림 (r 0~1)
  const shake = (P, r) => {
    if (r <= 0 || r >= 1) return;
    const k = Math.sin(PI * Math.min(1, r * 1.15)) ** 2, a = r * PI * 2 * 5;
    P.dz += 0.34 * k * Math.sin(a);
    P.rz += 0.09 * k * Math.sin(a - 0.9);
    P.tw += 0.5 * k * Math.sin(a - 1.8);
    P.eyes = k > 0.25 ? 'closed' : P.eyes;
    P.ear -= 0.25 * k;
  };
  // 가만히 있을 때 하는 짓: 차례로 되풀이하지 않고 아무 때나 하나씩 (두리번 · 귀 털기 · 갸웃 · 킁킁 · 기지개 · 부르르)
  const DUR = { gaze: 1.8, ear: 0.35, tilt: 1.6, sniff: 1.7, stretch: 2.0, shake: 0.9 };
  const STAND = ['gaze', 'gaze', 'gaze', 'ear', 'ear', 'tilt', 'sniff', 'sniff', 'stretch', 'shake'], SEATED = ['gaze', 'gaze', 'ear', 'ear', 'tilt', 'tilt'];
  let act = null, actU = 0, rest = 1.2, side = 1, wag = 1, wagTo = 1, wagPh = 0;
  const fidget = (P, dt, seated) => {
    if (!act) {
      rest -= dt;
      if (rest <= 0) {
        const list = seated ? SEATED : STAND;
        act = list[Math.floor(Math.random() * list.length)];
        actU = 0; side = Math.random() < 0.5 ? -1 : 1; wagTo = 0.35 + Math.random() * 0.9;
      }
    } else actU += dt;
    if (!act) return;
    const r = actU / DUR[act], hold = smooth(seg(r, 0, 0.2)) * (1 - smooth(seg(r, 0.8, 1)));
    if (act === 'gaze') { P.hy = lerp(P.hy, side * 0.6, hold); P.hx = lerp(P.hx, -0.04, hold); }
    else if (act === 'ear') P[side < 0 ? 'earL' : 'earR'] = Math.sin(r * PI * 4) * Math.sin(r * PI) * 0.45;
    else if (act === 'tilt') { P.hz += side * 0.3 * hold; P.ear += 0.12 * hold; }
    else if (act === 'sniff') { // 킁킁: 고개를 땅으로 내리고 잘게 끄덕
      P.hx = lerp(P.hx, 0.5 + 0.035 * Math.sin(actU * 26), hold); P.hy = lerp(P.hy, side * 0.25 * Math.sin(r * PI * 2), hold);
      P.rx += 0.2 * hold; P.y -= 0.0055 * hold; P.lf = -0.3 * hold; P.ear -= 0.3 * hold; P.tx -= 0.03 * hold;
    } else if (act === 'stretch') { // 기지개: 앞발을 뻗고 가슴을 낮춰 엉덩이를 치켜듦
      P.rx += 0.36 * hold; P.y -= 0.0085 * hold; P.z -= 0.008 * hold; P.lf = -1.25 * hold; P.lh = -0.3 * hold; P.hx = lerp(P.hx, -0.5, hold); P.ear -= 0.2 * hold;
      P.tx -= 0.03 * hold; P.eyes = hold > 0.6 ? 'happy' : P.eyes;
    } else if (act === 'shake') shake(P, r);
    if (r >= 1) { act = null; rest = 0.8 + Math.random() * 2.8; }
  };
  let tired = 0, sneakK = 0, sneakV = 0; // 헥헥대는 정도 · 킁킁 걸음·옆걸음의 걸음 섞기
  const SIZE = { SIT_Y, BELLY, BY, LIE_Z, LIE: hooks.lie };
  const SOFT = { sit: 0.42, bite: 0.09, hit: 0.06 }; // 새 동작으로 섞어 넘어가는 시간 (초)
  hooks.blend = (from, to) => SOFT[to] ?? TRICKS[to]?.blend ?? (from === 'lie' || from === 'nap' || from === 'roll' ? 0.4 : from === 'sit' ? 0.32 : from === 'bite' ? 0.18 : 0.26);

  hooks.pose = (P, { state, u, t, dt, once }) => {
    const going = state === 'run' || state === 'walk', v = speed ?? (state === 'run' ? 0.85 : state === 'walk' ? 0.22 : 0);
    // 몸이 겪는 힘: 도는 빠르기 · 빨라지고 느려지는 정도
    turnS = ease(turnS, turn, 10, dt);
    acc = ease(acc, clamp((v - lastV) / Math.max(dt, 1e-3), -6, 6), 9, dt);
    lastV = v;
    // 걸음: 달리기로 넘어가는 빠르기에 틈을 두고(왔다 갔다 하지 않게) 부드럽게 섞음
    galOn = state === 'run' && v > (galOn ? GALLOP_OFF : GALLOP);
    gal = ease(gal, galOn ? 1 : 0, 7, dt);
    const spin = going || TRICKS[state] || state === 'bite' || state === 'down' || state === 'up' ? 0 : clamp((Math.abs(turnS) - 0.25) / 1.2, 0, 1); // 제자리에서 돌 때도 발을 옮겨 디딤 (팽이처럼 미끄러지지 않게)
    const walkAmp = clamp(0.26 + v * 1.5, 0.26, 0.6);
    P.amp = !going ? 0.24 : state === 'walk' ? walkAmp : lerp(clamp(0.5 + v * 0.35, 0.5, 0.74), clamp(0.52 + v * 0.26, 0.6, 0.82), gal);
    const sneak = (state === 'snoop' || state === 'guard') && v > 0.01; // 킁킁대며 걷기 · 으르렁대며 옆걸음
    sneakK = ease(sneakK, sneak ? 1 : 0, 10, dt); // 멈출 때 걸음이 뚝 끊기지 않게
    sneakV = ease(sneakV, v, 10, dt);
    if (state === 'snoop' || state === 'guard') P.amp = clamp(0.26 + sneakV * 1.5, 0.26, 0.6);
    const foot = Math.max(v, Math.abs(turnS) * 0.03); // 발이 땅을 미는 빠르기 (돌 때는 몸 반지름만큼)
    const fit = foot / (4 * (LEG_R * Math.sin(P.amp) + HIP));
    const want = state === 'walk' || sneak ? clamp(fit, 0.9, 3.4) : state === 'run' ? lerp(clamp(fit, 2.4, 4.3), clamp(2.5 + v * 1.6, 3.2, 4.4), gal) : spin > 0 ? clamp(fit, 1.6, 3) : 0;
    hz = want > 0 && hz < 0.3 ? want : ease(hz, want, want > 0 ? 8 : 5, dt); // 멈출 땐 박자가 잦아들며 발을 내려놓음
    stepPh += dt * hz;
    const ph = stepPh * PI * 2;

    P.hx = 0; P.hy = 0; P.hz = 0; P.dx = 0; P.dy = 0; P.dz = 0; P.tw = 0; P.tx = 0.06; P.gait = spin; P.trot = 0; P.gal = 0; P.air = 0; P.ext = 0; P.lf = 0; P.lh = 0; P.kf = 0; P.kh = 0;
    P.sit = 0; P.down = 0; P.ear = 0; P.earL = 0; P.earR = 0; P.hd = 0; P.tongue = 0;
    P.legA = [0, 0, 0, 0]; P.legZ = [0, 0, 0, 0]; P.legK = [0, 0, 0, 0]; P.legF = [0, 0, 0, 0]; P.legY = [0, 0, 0, 0]; P.legR = [0, 0, 0, 0]; // 다리 하나만 따로 (dog-tricks.js)
    // 달리고 나면 헥헥 (서거나 앉거나 엎드려 쉬는 동안 천천히 가라앉음)
    tired = clamp(tired + dt * (gal > 0.5 ? 0.3 : -0.11), 0, 1);
    // 꼬리: 신나는 정도가 천천히 오르내림 (늘 같은 박자로 흔들지 않게)
    wag = ease(wag, wagTo, 1.5, dt);
    wagPh += dt * (6 + 5 * wag);
    const wagS = Math.sin(wagPh);
    if (going && act) { act = null; rest = 1; }
    if (once('side', 0)) { side = Math.random() < 0.5 ? -1 : 1; act = null; rest = 0.6 + Math.random(); } // 동작이 바뀌면 하던 잔짓은 그만
    if (tired > 0.25 && (state === 'idle' || state === 'sit' || state === 'lie')) {
      const k = Math.min(1, (tired - 0.25) * 3);
      P.tongue = 1; P.dx += 0.035 * k * Math.sin(t * 27); P.sy *= 1 + 0.016 * k * Math.sin(t * 27 - 0.6);
    } else if (gal > 0.6 && tired > 0.6) P.tongue = 1;
    if (TRICKS[state]) {
      TRICKS[state].pose(P, { u, t, dt, once, side, wagS, look, sneakK, C, head, legs, nose, fidget, shake, K: SIZE, step: (n) => { stepPh += dt * n; }, zzz: () => C.drift(zGeo, ZZZ, C.at(head, 0, 0.04, 0), { life: 1.8, size: 1, v: new THREE.Vector3(0, 0.045, 0) }) });
      return true;
    }

    if (state === 'idle') {
      if (look) { P.hy = look[0]; P.hx = look[1]; }
      P.hx += Math.sin(t * 0.8) * 0.025;
      P.rz = Math.sin(t * 0.55) * 0.012; // 무게를 이쪽저쪽 발로
      P.tw = wagS * (0.14 + 0.26 * wag);
      fidget(P, dt, false);
      P.hy += clamp(turnS * 0.1, -0.35, 0.35);
      return false;
    }
    if (going) {
      P.gait = 1;
      P.trot = state === 'run' ? 1 : 0;
      P.gal = gal;
      const T = P.trot * (1 - gal), W = 1 - P.trot, c2 = Math.cos(ph * 2);
      // 걷기: 한 바퀴에 두 번 살짝 오르내리고 몸이 좌우로 흔들 · 총총: 두 번 가볍게 튀어 오름
      // 달리기: 뒷발로 박차 몸을 쭉 펴며 앞발로 딛고, 앞발을 밀어 낸 뒤 네 발을 모은 채 떠서 나아감
      const hop = Math.max(0, Math.sin(ph - 0.45)), quick = clamp(v / 1.1, 0.4, 1.1);
      P.y = -0.0009 * c2 * W - 0.0012 * c2 * T - 0.0024 * Math.max(0, Math.cos(ph)) * gal;
      P.air = 0.0032 * (0.5 - 0.5 * c2) * T + 0.0125 * quick * hop * gal;
      P.rx = 0.012 * Math.sin(ph * 2) * (1 - gal) + 0.125 * Math.cos(ph - 0.25) * gal;
      P.rz = 0.028 * Math.sin(ph) * W + 0.018 * Math.sin(ph) * T;
      P.ry = 0.045 * Math.cos(ph) * W + 0.03 * Math.cos(ph) * T;
      P.ext = 0.055 * Math.cos(ph + 1.15) * gal;
      // 머리는 몸이 흔들려도 앞을 보려 하고, 걸음에 맞춰 조금만 끄덕
      P.dx = 0.03 * Math.sin(ph * 2 - 0.8) * (1 - gal) - 0.085 * Math.cos(ph - 0.6) * gal - 0.05 * gal;
      P.dy = -0.6 * P.ry;
      P.dz = -0.7 * P.rz;
      P.tw = wagS * lerp(0.3, 0.1, gal);
      P.tx = lerp(0.08, 0.34 + 0.12 * Math.sin(ph - 1.2), gal);
      P.ear = -0.1 * T - (0.36 + 0.12 * Math.sin(ph - 0.9)) * gal;
      P.mouth = 'wide';
      // 도는 쪽을 먼저 보고 안쪽으로 기울임 · 출발할 땐 앞이 들리고 멈출 땐 앞으로 쏠림
      P.hy += clamp(turnS * 0.12, -0.5, 0.5);
      P.rz -= clamp(turnS * v * 0.09, -0.2, 0.2);
      P.rx += clamp(-acc * 0.022, -0.1, 0.1);
      return true;
    }
    if (state === 'sit') {
      // 엉덩이를 깔고 앉아 꼬리를 바닥에서 살랑 · 가끔 고개를 갸웃
      P.sit = 1;
      P.y = SIT_Y;
      P.tw = wagS * (0.22 + 0.34 * wag);
      P.hx = -0.1;
      if (look) { P.hy = look[0]; P.hx += look[1] * 0.8; }
      P.hx += Math.sin(t * 0.9) * 0.02;
      fidget(P, dt, true);
      P.mouth = 'wide';
      return true;
    }
    if (state === 'bite') {
      // 뒤로 살짝 물러앉으며 힘을 모음 → 뒷발로 차고 앞발을 뻗어 콱 (DOG_BITE_AT 에 닿음) → 물고 고개를 휘젓고 → 종종 물러남
      const low = smooth(seg(u, 0, 0.09)) * (1 - smooth(seg(u, 0.09, 0.16)));
      const lunge = smooth(seg(u, 0.08, DOG_BITE_AT));
      const back = smooth(seg(u, 0.36, 0.6));
      const fly = Math.sin(PI * seg(u, 0.09, DOG_BITE_AT + 0.03));
      const hold = lunge * (1 - back);
      const tug = Math.sin(PI * seg(u, DOG_BITE_AT, 0.44)), tw = Math.sin((u - DOG_BITE_AT) * 48);
      P.y = -0.006 * low - 0.003 * tug;
      P.air = 0.011 * fly;
      P.z = -0.012 * low + 0.04 * hold;
      P.rx = 0.1 * low - 0.15 * fly + 0.08 * tug;
      P.ext = 0.07 * fly - 0.04 * low;
      P.lf = -0.75 * fly + 0.15 * low - 0.25 * tug; // 물고 버틸 땐 앞발로 버팀
      P.lh = 0.7 * fly - 0.2 * low + 0.2 * tug;
      P.kf = 0.5 * Math.sin(PI * seg(u, 0.09, 0.17));
      P.dx = 0.16 * low + 0.06 * fly + 0.12 * tug; // 덤비는 동안에도 얼굴은 앞을 봄 (몸이 들리는 만큼 고개를 숙임)
      P.dy = tug * tw * 0.26;
      P.dz = tug * Math.sin((u - DOG_BITE_AT) * 48 - 0.7) * 0.2;
      P.rz = -tug * Math.sin((u - DOG_BITE_AT) * 48 - 1.4) * 0.04;
      P.gait = 0.8 * Math.sin(PI * seg(u, 0.36, 0.6)); // 물러날 때 발을 옮김 (땅에서 미끄러지지 않게)
      P.amp = 0.35;
      if (u > 0.36) stepPh -= dt * 3.4;
      P.eyes = 'angry';
      P.mouth = u > DOG_BITE_AT - 0.02 && u < 0.44 ? 'grit' : u > 0.1 && u < 0.3 ? 'o' : 'wide'; // 입을 벌리고 덤벼 콱 다묾
      P.tx = 0.12 + 0.25 * fly;
      P.tw = -P.dy * 0.8;
      P.ear = -0.28 * smooth(seg(u, 0, 0.09)) * (1 - back);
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
      P.rz = LIE_Z;
      P.y = hooks.lie - BY * Math.cos(LIE_Z);
      P.down = 1;
      P.eyes = 'dead';
      P.mouth = 'wavy';
      P.tw = 0;
      P.limp = 1;
      if (once('z' + Math.floor(u / 1.1), Math.floor(u / 1.1) * 1.1)) C.drift(zGeo, ZZZ, C.at(head, 0, 0.03, 0), { life: 1.6, size: 1, v: new THREE.Vector3(0, 0.05, 0) });
      return true;
    }
    if (state === 'up') {
      // 누운 채로 → 땅에 붙은 채 굴러 배를 깔고 엎드림 → 다리로 밀어 일어섬 → 부르르
      const k = smooth(seg(u, 0, 0.32)), rise = smooth(seg(u, 0.27, 0.56)), prone = smooth(seg(u, 0.04, 0.2)) * (1 - rise);
      P.rz = LIE_Z * (1 - k);
      P.y = lerp(lerp(hooks.lie, BELLY, k) - BY * Math.cos(P.rz), 0, rise); // 몸통 가운데가 늘 배 두께만큼 떠 있게 (공중에서 돌지 않게)
      P.limp = 1 - smooth(seg(u, 0.02, 0.16));
      P.lf = -1.25 * prone; P.lh = -1.1 * prone;
      P.rx = 0.1 * Math.sin(PI * seg(u, 0.27, 0.56)); // 엉덩이부터 들고 앞다리를 폄
      P.hx = -0.12 * prone;
      shake(P, seg(u, 0.5, 1.05)); // 부르르
      return true;
    }
    return false;
  };

  let lastY = 0, lick = 0;
  const { y: HEAD_Y, z: HEAD_Z } = head.position.clone();
  hooks.apply = (P, { dt }) => {
    const ph0 = stepPh * PI * 2;
    const limp = Math.min(1, P.limp + P.down), awake = 1 - limp;
    head.position.set(0, HEAD_Y - 0.024 * P.hd, HEAD_Z + 0.012 * P.hd); // hd: 엎드려 턱을 앞발에 내려놓음
    lick += ((P.tongue > 0.5 ? 1 : 0) - lick) * (1 - Math.exp(-dt * 10));
    tongue.visible = lick > 0.05;
    tongue.scale.setScalar(Math.max(0.01, lick));
    tongue.rotation.x = 0.75 + 0.12 * Math.sin(ph0 * 0.5 + lastY * 60);
    body.position.y += P.air;
    // 몸이 위아래로 움직이면 귀·꼬리가 거꾸로 늦게 따라옴
    const vy = clamp((body.position.y - lastY) / Math.max(dt, 1e-3), -0.3, 0.3) * awake;
    lastY = body.position.y;
    head.rotation.set(headPitch(P.hx, dt) + P.dx + 0.38 * P.sit, headYaw(P.hy, dt) + P.dy, headTilt(P.hz, dt) + P.dz); // 앉으면 몸이 뒤로 기우니 고개는 앞으로 숙여 앞을 본다
    core.rotation.x += -SIT_TILT * P.sit;
    core.scale.set(1 - 0.4 * P.ext, 1 - 0.4 * P.ext, 1 + P.ext); // 달릴 때 등을 폈다 움츠림
    head.scale.set(1 / core.scale.x, 1 / core.scale.y, 1 / core.scale.z); // 머리 크기는 그대로
    tail.rotation.set(-Math.max(-0.05, tailLift(P.tx - vy * 0.9, dt)) - 0.7 * P.limp - 1.12 * P.sit, 0, tailSwing(P.tw - clamp(turnS * 0.07, -0.3, 0.3) * awake, dt)); // + 는 꼬리가 앞(몸 쪽)으로 꺾여 몸을 뚫으니, 앉으면 뒤로 땅에 눕히고 쓰러지면 뒤로 축 처지게
    const flop = earSp(P.ear - vy * 0.9, dt);
    for (const { g, s } of ears) g.rotation.set(flop + (s < 0 ? P.earL : P.earR), 0, s * (0.15 + 0.2 * P.limp));
    // 다리: 엉덩이를 축으로 흔들되 무릎이 접혔다 펴진다. 디딘 발은 땅에 붙어 뒤로 밀리고, 뗀 발은 접어 올려 앞으로 가져와 내딛기 직전에 폄
    // rotation.x 가 + 면 발이 뒤로 → 각도가 줄어드는 동안(cos φ < 0)이 앞으로 내딛는 때
    const { x: rx, z: rz } = core.rotation, sinX = Math.sin(rx), cosX = Math.cos(rx), sinZ = Math.sin(rz), cosZ = Math.cos(rz);
    const upright = smooth(clamp(cosZ * 3 - 0.3, 0, 1)) * awake; // 옆으로 누운 동안에는 발을 땅에 맞추지 않음
    const part = lerp(0.1, 0.24, P.gal) * P.gait, lane = lerp(0.5, 1, Math.max(P.trot, P.gal)) * P.gait;
    for (const { g, i, knee, paw, x0, y0, z0, front } of legs) {
      let a = 0, fold = 0, kick = 0, swing = 0, hip = 0;
      if (P.gait > 0.001) {
        const [w, tr, ga] = STEP[i], ph = ph0 + PI * lerp(lerp(w, tr, P.trot), ga, P.gal);
        a = Math.sin(ph) * P.amp * P.gait * (1 + (front ? 0.08 : 0.2) * Math.max(0, Math.sin(ph))); // 뒷다리는 뒤로 더 차 냄
        hip = -Math.sin(ph) * HIP * (1 + 0.8 * P.gal) * P.gait;
        const sw = ((((ph - PI / 2) % (PI * 2)) + PI * 2) % (PI * 2)) / PI; // 0~1 이면 다리를 앞으로 옮기는 중
        swing = sw < 1 ? Math.sin(PI * Math.pow(sw, 0.75)) * P.gait : 0; // 발을 뗀 직후 가장 많이 접힘
        fold = swing * lerp(lerp(0.75, 1.0, P.trot), front ? 1.5 : 1.25, P.gal);
        kick = sw > 1.72 ? Math.sin((PI * (sw - 1.72)) / 0.28) * P.gait : 0; // 땅을 밀고 떼기 직전 발끝을 세움
      }
      a += front ? -part : part; // 앞다리는 조금 앞에서, 뒷다리는 조금 뒤에서 흔들어 발을 모을 때 서로 파고들지 않게
      a += (front ? P.lf : P.lh) * awake;
      a += P.legA[i];
      fold += (front ? P.kf : P.kh) * awake + P.legK[i];
      g.rotation.x = a + (front ? SIT_TILT : -0.68) * P.sit; // 앞다리는 몸이 기운 만큼 되돌려 곧게 섬 · 뒷다리는 땅에 거의 눕힘 (더 눕히면 땅에 묻힘)
      g.rotation.z = (i % 2 ? -1 : 1) * 0.4 * P.limp + P.legZ[i];
      g.position.z = z0 + hip * (front === hip > 0 ? 1 : 0.4) + P.legR[i];
      g.position.x = x0 * (1 + (front ? -0.12 : 0.3) * lane); // 뒷발은 앞발 바깥쪽으로 지나감
      knee.rotation.x = fold; // + 면 발이 뒤로 접힘
      const flat = -(rx + g.rotation.x + fold); // 발바닥이 땅과 나란해지는 각
      paw.rotation.x = lerp(flat * (1 - 0.6 * Math.min(1, fold)) + 0.75 * kick, 0.25 * P.legF[i], Math.max(limp, P.legF[i]));
      // 발 높이 맞추기: 몸이 기울고 오르내려도 디딘 발바닥은 땅에 딱 닿게 다리 묶음을 올리고 내린다 (짧은 다리라 조금만 어긋나도 묻히거나 떠 보임)
      const h = g.rotation.x, k = h + fold, p = paw.position;
      const fy = y0 + knee.position.y * Math.cos(h) - knee.position.z * Math.sin(h) + p.y * Math.cos(k) - p.z * Math.sin(k);
      const fz = g.position.z + knee.position.y * Math.sin(h) + knee.position.z * Math.cos(h) + p.y * Math.sin(k) + p.z * Math.cos(k);
      const sole = Math.hypot(PAW_H * Math.cos(rx + k + paw.rotation.x), PAW_L * Math.sin(rx + k + paw.rotation.x)); // 기운 발의 바닥까지 거리
      const x = g.position.x + knee.position.x + p.x;
      const now = body.position.y + ((x * sinZ + fy * cosZ) * core.scale.y * cosX - fz * core.scale.z * sinX) * body.scale.y;
      let need = sole + P.air + 0.004 * swing * (1 + P.gal) - now;
      if (need < 0) need *= 1 - Math.min(1, swing); // 들어 올린 발은 억지로 내리지 않음
      g.position.y = y0 + clamp(need / (core.scale.y * body.scale.y * cosX * cosZ || 1), -0.009, 0.013) * upright * (need > 0 ? 1 : 1 - P.legF[i]) + P.legY[i]; // 뗀 발도 땅속으로는 들어가지 않게
    }
  };

  C.api.setSpeed = (v) => { speed = v; };
  C.api.setTurn = (w) => { turn = w; }; // 도는 빠르기 (라디안/초, 왼쪽이 +)
  C.api.setLook = (yaw = null, pitch = 0) => { look = yaw === null ? null : [yaw, pitch]; }; // 서거나 앉아 있을 때 바라볼 쪽 (몸 기준, 왼쪽·아래가 +)
  return C.api;
}
