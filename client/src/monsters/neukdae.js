// 숲 늑대: 깊은 숲 반딧불 숲속(Lv35~)에 둘씩 다니는 회색 꼬마 늑대. 몸·다리·걸음 뼈대는 사냥개(dog.js)를 바탕으로
// 사냥개와 다른 점: 회색 털에 등을 덮는 짙은 털(안장) · 길쭉한 주둥이 · 크고 뾰족한 귀 · 엉덩이에서 아래로 늘어진 복슬 꼬리(끝은 짙게)
// 걸을 때 총총. 특기: 앉아서 고개를 쳐들고 아우우~ · 공격: 몸을 낮췄다가 앞으로 덤벼 콱 물기 (0.47초에 닿음)
// 스킬: 짝 부르기 → 낮추기 → 0.8초부터 0.35초 쏜살같이 달림 → 1초 헥헥 (monskill.js SKILL_HIT)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LEG_R = 0.031; // 다리를 흔드는 축(다리 묶음 원점, 몸 속)에서 발까지 (사냥개보다 0.01 길게: 늑대는 다리가 더 김)
const UP = 0.01;
const SIT_TILT = 0.45, SIT_Y = 0.0; // 앉을 때 몸이 뒤로 기우는 정도 · 몸을 띄우는 높이 (다리가 길어 띄우면 앞발이 뜸) // 다리가 길어진 만큼 몸·머리·꼬리를 들어 올림

export const NEUKDAE_MOTIONS = {
  walk: { label: '걷기 (총총)', loop: true },
  howl: { label: '아우우~', dur: 2.6 },
  attack: { label: '공격 (덤벼 물기)', dur: 1.4 },
  skill: { label: '스킬 (둘이서 몰이)', dur: 2.5 }, // 0.8초부터 0.35초 쏜살같이 달림 → 1초 헥헥 (monskill.js SKILL_HIT)
};

// 털색: 몸 · 등 안장(짙은 회색) · 배·가슴·주둥이·발(밝은 회백색)
const K = { body: '#8f98a6', dark: '#5d6573', light: '#e9ecf1' };
const TOP = 0.142 + UP;

export function createNeukdae({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '숲 늑대', motions: NEUKDAE_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 }); // 발바닥이 땅에 딱 닿게
  const { body, core, add, mat, hooks } = C;
  const BODY = mat(K.body, 0.9);
  const DARK = mat(K.dark, 0.9);
  const LIGHT = mat(K.light, 0.95);
  const NOSE = mat('#24242a', 0.25);
  const INNER = mat('#e2a9a3', 0.9);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const sstep = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
  const cB = new THREE.Color(K.body), cD = new THREE.Color(K.dark), cL = new THREE.Color(K.light);

  // 몸통+목: 사냥개처럼 매끈한 한 덩어리 (조금 더 길고 날씬하게)
  // 무늬: 배·가슴·목 앞은 밝은 털, 등 가운데는 짙은 안장 (목덜미에서 엉덩이 앞까지)
  const BACK = -0.056, FRONT = 0.035, RMAX = 0.031, BY = 0.042 + UP;
  const prof = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    prof.push(new THREE.Vector2(RMAX * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * (0.9 + 0.12 * t), BACK + (FRONT - BACK) * t));
  }
  const bodyGeo = new THREE.LatheGeometry(prof, 48).rotateX(PI / 2).scale(0.82, 0.8, 1);
  {
    const p = bodyGeo.attributes.position, col = [], c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k);
      let y = p.getY(k);
      if (y < 0) y *= 1 - 0.36 * Math.exp(-(((z + 0.018) / 0.024) ** 2)); // 허리 배를 올려붙임 (사냥개보다 더 홀쭉)
      else y = y * (1 - 0.06 * Math.exp(-(((z + 0.012) / 0.03) ** 2))) + 0.5 * y * sstep(-0.012, 0.03, z); // 앞쪽 위는 목으로 솟음
      p.setY(k, y);
      const th = Math.atan2(Math.abs(x), -y); // 0 바로 아래 → π 바로 위
      const w = 0.6 + 1.4 * sstep(-0.03, 0.035, z);
      const m = (1 - sstep(w - 0.1, w + 0.1, th)) * sstep(-0.05, -0.032, z); // 밝은 배·가슴
      const d = sstep(2.0, 2.45, th) * sstep(-0.052, -0.036, z) * (1 - sstep(0.012, 0.03, z)); // 등 안장
      c.copy(cB).lerp(cL, m).lerp(cD, d * (1 - m));
      col.push(c.r, c.g, c.b);
    }
    bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    bodyGeo.translate(0, BY, 0);
    bodyGeo.computeVertexNormals();
  }
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 꼭짓점마다 털색을 칠한 재질
  add(bodyGeo, PAINT, core, '몸');

  // 다리 넷: 사냥개 다리 모양을 무릎(앞다리는 손목, 뒷다리는 뒤꿈치)에서 둘로 나눠, 걸을 때 아랫다리를 접었다 폄
  // (한 덩어리로 흔들면 막대기처럼 휘적거림) · 앞다리 앞·안쪽과 발목 아래는 밝은 털
  const YK = -0.013; // 무릎 높이 (다리 묶음 원점 기준)
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.0125, 0.028 + UP, sz > 0 ? 0.01 : -0.031);
    core.add(g);
    const lp = [[0.0001, -0.032], [0.0074, -0.03], [0.0077, -0.018], [0.0082, -0.004], [0.0082, 0.006], [0.007, 0.014], [0.0001, 0.018]];
    const radAt = (y) => { for (let k = 1; k < lp.length; k++) if (y <= lp[k][1]) { const [r0, y0_] = lp[k - 1], [r1, y1] = lp[k]; return lerp(r0, r1, (y - y0_) / (y1 - y0_)); } return 0; };
    const bend = (y) => {
      const u = THREE.MathUtils.clamp((0.016 - y) / 0.048, 0, 1);
      return sz > 0 ? [sx * 0.0022 * u * u, 0.0022 * u - 0.0012 * Math.sin(PI * u)] : [sx * 0.0022 * u * u, -0.0048 * Math.sin(PI * u * 0.85) + 0.002 * u];
    };
    const rk = radAt(YK);
    // 마디 끝은 둥글게 닫아 접혀도 틈이 보이지 않게 (둥근 끝끼리 겹침)
    const upperP = [[0.0001, YK - 0.0058], [rk * 0.72, YK - 0.0038], [rk, YK], ...lp.filter(([, y]) => y > YK)];
    const lowerP = [...lp.filter(([, y]) => y < YK), [rk, YK], [rk * 0.72, YK + 0.0038], [0.0001, YK + 0.0058]];
    const seg = (prof, keep) => {
      const geo = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 14);
      const pos = geo.attributes.position;
      const col = [], c = new THREE.Color();
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), rr = Math.hypot(x, z) || 1;
        const fwd = z / rr, inner = -sx * x / rr;
        let m = sz > 0 ? THREE.MathUtils.clamp(0.5 + 0.75 * fwd + 0.45 * inner, 0, 1) : THREE.MathUtils.clamp(0.1 + 0.7 * inner - 0.3 * fwd, 0, 1) * THREE.MathUtils.smoothstep(y, -0.004, 0.012);
        m = Math.max(m, THREE.MathUtils.smoothstep(-y, 0.016, 0.026)); // 양말
        c.copy(cB).lerp(cL, m);
        col.push(c.r, c.g, c.b);
        const [dx, dz] = bend(y); pos.setX(k, x + dx); pos.setZ(k, z + dz);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.computeVertexNormals();
      geo.userData.hullKeep = keep;
      return geo;
    };
    // 윤곽선: 몸에 박힌 윗동과 서로 겹치는 둥근 마디 끝은 부풀리지 않음
    add(seg(upperP, (x, y) => y < -0.003 && y > YK - 0.0004), PAINT, g, '다리');
    const [kx, kz] = bend(YK);
    const knee = new THREE.Group();
    knee.position.set(kx, YK, kz);
    g.add(knee);
    const lowerGeo = seg(lowerP, (x, y) => y < YK + 0.0004);
    lowerGeo.translate(-kx, -YK, -kz);
    add(lowerGeo, PAINT, knee, '아랫다리');
    const [px, pz] = bend(-0.03);
    const paw = add(sph(1, 14, 10).scale(0.0094, 0.007, 0.0114), LIGHT, knee, '발');
    paw.position.set(px - kx, -0.0306 - YK, pz + 0.0024 - kz);
    paw.rotation.y = sx * 0.15;
    return { g, i, knee, paw, y0: g.position.y, front: sz > 0, diag: (sx > 0) === (sz > 0) ? 0 : 1 };
  });

  // 머리: 사냥개보다 조금 작고 갸름한 머리 · 앞으로 길게 뻗은 주둥이(밝은 털) · 끝에 까만 코 · 크고 뾰족한 귀
  const head = new THREE.Group();
  head.position.set(0, 0.074 + UP, 0.036);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.012, 0], r: [0.035, 0.032, 0.032] };
  // 머리 모양: 동그란 공에서 정수리를 살짝 눌러 납작하게, 아래 볼은 옆으로 조금 넓혀 늑대처럼 각진 얼굴
  const headGeo = sph(1, 48, 36).scale(...HEAD.r); // 볼털 굴곡이 매끈하게 나오도록 촘촘히
  {
    const p = headGeo.attributes.position, col = [], c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      // 볼 갈기: 머리 모양 그대로 볼 뒤·아래를 바깥으로 복슬하게 부풀리고, 가장자리는 둥근 갈래 셋으로 (따로 붙인 조각 없이 머리에서 이어짐)
      const side = THREE.MathUtils.smoothstep(Math.abs(x) / HEAD.r[0], 0.45, 0.85);
      const dy = y + 0.007, dz = z + 0.004, dd = Math.hypot(dy, dz);
      const phi = Math.atan2(dy, -dz); // 0 뒤쪽 · 음수 아래쪽
      const lobes = 0.55 + 0.45 * Math.cos(3 * (phi + 0.55)); // 뒤·아래로 갈래 셋
      const zone = Math.exp(-((dd / 0.02) ** 2)) * THREE.MathUtils.smoothstep(-dz, -0.012, 0.004) * THREE.MathUtils.smoothstep(-dy, -0.014, 0.0); // 볼 뒤쪽 아래만
      const puff = 0.0088 * side * zone * lobes;
      // 얼굴 무늬: 아래 볼·턱·볼 갈기는 밝은 털(주둥이에서 이어짐), 이마 가운데에서 정수리 뒤로는 짙은 털
      const cheek = Math.max(THREE.MathUtils.smoothstep(-y, 0.001, 0.012) * THREE.MathUtils.smoothstep(z, -0.012, 0.012), Math.min(1, side * zone * 1.6));
      const brow = THREE.MathUtils.smoothstep(y, 0.012, 0.028) * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 0.008, 0.02)) * THREE.MathUtils.smoothstep(-z, -0.02, 0.0);
      c.copy(cB).lerp(cD, 0.75 * brow).lerp(cL, cheek);
      col.push(c.r, c.g, c.b);
      const top = Math.max(0, y / HEAD.r[1]), low = Math.max(0, -y / HEAD.r[1]);
      let X = x * (1 + 0.07 * Math.sin(PI * low) - 0.04 * top); // 볼은 넓게, 위는 좁게
      let Y = y * (1 - 0.1 * top * top); // 정수리 납작
      let Z = z - 0.003 * top * Math.max(0, z / HEAD.r[2]); // 이마 앞쪽을 살짝 눌러 주둥이로 내려가는 턱(이마 굴곡)
      if (puff > 0) { const n = Math.hypot(X, Y, Z) || 1; X *= 1 + (puff / n) * 1.1; Y *= 1 + (puff / n) * 0.6; Z *= 1 + (puff / n) * 0.8; }
      p.setXYZ(k, X, Y, Z);
    }
    headGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    headGeo.translate(...HEAD.c);
    headGeo.computeVertexNormals();
  }
  add(headGeo, PAINT, head, '머리');
  const biteAt = new THREE.Object3D(); // 무는 자리 (주둥이 끝 앞)
  biteAt.position.set(0, -0.012, 0.058);
  head.add(biteAt);
  // 주둥이: 코 쪽으로 갈수록 가늘어지고, 콧등은 몸과 같은 회색 · 아래(입·턱)는 밝은 털
  const MUZ = { parent: head, c: [0, -0.004, 0.03], r: [0.0138, 0.0108, 0.021] };
  const muzGeo = sph(1, 18, 14).scale(...MUZ.r);
  {
    const p = muzGeo.attributes.position, col = [], c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const f = THREE.MathUtils.smoothstep(z, -0.004, MUZ.r[2]); // 0 뿌리 → 1 코끝
      p.setX(k, x * (1 - 0.22 * f));
      p.setY(k, y * (1 - 0.15 * f) + (y > 0 ? -0.0015 * f : 0)); // 콧등은 코끝으로 갈수록 살짝 내려감
      c.copy(cL).lerp(cB, THREE.MathUtils.smoothstep(y, 0.001, 0.0065) * (1 - 0.35 * f)); // 콧등 회색 (코끝 쪽은 옅게)
      col.push(c.r, c.g, c.b);
    }
    muzGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    muzGeo.translate(...MUZ.c);
    muzGeo.computeVertexNormals();
  }
  add(muzGeo, PAINT, head, '주둥이');
  const nose = add(sph(1, 16, 12).scale(0.0056, 0.0042, 0.0044), NOSE, head, '코', 0);
  nose.position.set(0, -0.0002, 0.0505);
  nose.rotation.x = -0.25;
  // 귀: 사냥개 귀 모양을 더 길고 뾰족하게 (곧게 선 늑대 귀)
  const earShape = (w, h, round = false) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w, 0);
    sh.quadraticCurveTo(-w * 0.7, h * 0.6, -w * 0.08, h * 0.98);
    sh.quadraticCurveTo(0, h * 1.03, w * 0.08, h * 0.98);
    sh.quadraticCurveTo(w * 0.7, h * 0.6, w, 0);
    if (round) sh.quadraticCurveTo(0, -h * 0.32, -w, 0);
    else sh.lineTo(-w, 0);
    return sh;
  };
  const EAR_SINK = 0.013, EAR_CUP = 20;
  const earLow = (y) => THREE.MathUtils.smoothstep(0.008 - y, 0, 0.008 + EAR_SINK);
  const earGeo = new THREE.ExtrudeGeometry(earShape(0.015, 0.035 + EAR_SINK), { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0024, bevelSize: 0.002, bevelSegments: 3, curveSegments: 12, steps: 1 }).translate(0, -EAR_SINK, -0.0015);
  {
    const p = earGeo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k);
      const low = earLow(y);
      p.setX(k, p.getX(k) * (1 - 0.65 * low));
      if (p.getZ(k) < 0) p.setZ(k, p.getZ(k) + EAR_CUP * p.getX(k) ** 2 * (1 - low));
    }
    earGeo.computeVertexNormals();
    earGeo.userData.hullKeep = (x, y) => y > -0.005;
  }
  const innerGeo = new THREE.ShapeGeometry(earShape(0.0088, 0.032), 10).translate(0, -0.003, 0.0044);
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.019, 0.03, -0.001); // 옆에서 볼 때 머리 뒤 끝이 아니라 정수리 위에 서게
    head.add(g);
    const e = new THREE.Group();
    e.rotation.set(0.12, s * 0.22, -s * 0.22); // 사냥개보다 곧게 섬
    g.add(e);
    add(earGeo, DARK, e, '귀');
    add(innerGeo, INNER, e, '귀속', 0);
    return { g, s };
  });
  C.makeFace(HEAD, { eye: 0.029, gap: 0.0155, y: 0.016, mouthShape: MUZ, mouthY: -0.01, mouthW: 0.013, blush: [0.023, 0.005, 0.012] });

  // 꼬리: 엉덩이에서 뒤로 나와 아래로 늘어진 굵은 복슬 꼬리 · 가운데가 가장 굵고 끝으로 모아짐 · 끝은 짙은 털 (흔들기)
  const tail = new THREE.Group();
  tail.position.set(0, 0.054 + UP, -0.05);
  core.add(tail);
  const hang = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, -0.002, -0.01), V(0, -0.009, -0.019), V(0, -0.019, -0.025), V(0, -0.03, -0.027), V(0, -0.039, -0.025)]);
  const tailR = (t) => (0.008 + 0.0045 * Math.sin(PI * Math.min(t / 0.78, 1))) * (1 - THREE.MathUtils.smoothstep(t, 0.6, 1)) ** 0.55 + 0.0008;
  const TSEG = 40, TRAD = 14, tailGeo = new THREE.TubeGeometry(hang, TSEG, 0.01, TRAD);
  {
    const p = tailGeo.attributes.position, col = [], c = new THREE.Color(), q = new THREE.Vector3();
    for (let i = 0; i <= TSEG; i++) {
      const t = i / TSEG, ctr = hang.getPointAt(t), k = tailR(t) / 0.01;
      c.copy(cB).lerp(cD, THREE.MathUtils.smoothstep(t, 0.68, 0.9)); // 끝은 짙게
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
  hooks.dieFx = () => C.chips(fur, [BODY, LIGHT, DARK], core, 0.05, 7);
  const noteGeo = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const NOTE = mat('#cfd8ff', 0.6);

  // P 에 더하는 것: hx·hy 머리 · tw 꼬리 흔들기 · tx 꼬리 들기 · step 걸음 박자(바퀴) · gait 다리 흔드는 정도 · run 뛰는 걸음 섞기 · sit 앉음 · ear 귀 젖힘
  // 걸음 박자는 동작이 바뀌어도 이어지게 따로 센다 (사냥개와 같음)
  // 실제로 움직이는 빠르기를 알려 주면(setSpeed, 모델 단위/초) 그에 맞춰 걷는다: 느릴 땐 보폭을 줄여 천천히 · 빠를 땐 보폭을 넓혀 성큼성큼
  //   박자 위는 초당 3.4 걸음에서 막는다 (더 잦으면 다리가 떨리듯 보임). 모르면 시안 박자
  let stepPh = 0, speed = 0, hz = 0;
  const walkAmp = () => (speed > 0 ? THREE.MathUtils.clamp(0.26 + speed * 1.0, 0.26, 0.6) : 0.42);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    if (state === 'walk') {
      const want = speed > 0 ? THREE.MathUtils.clamp(speed / (4 * LEG_R * Math.sin(walkAmp())), 0.8, 3.4) : 3.4;
      hz = hz > 0 ? hz + (want - hz) * Math.min(1, dt * 8) : want; // 박자가 툭 바뀌지 않게 부드럽게
      stepPh += dt * hz;
    } else hz = 0;
    P.hx = 0; P.hy = 0; P.tw = Math.sin(t * 2.4) * 0.2; P.tx = 0; P.step = stepPh; P.gait = 0; P.run = 0; P.ramp = 0.62; P.wamp = walkAmp(); P.sit = 0; P.ear = 0;
    P.lf = 0; P.lh = 0; P.kf = 0; P.kh = 0; // 앞·뒷다리 더 젖히기(+ 뒤로) · 앞·뒷무릎 접기
    if (state === 'idle') {
      // 꼬리 살랑, 귀 쫑긋하며 두리번
      const c = t % 6;
      P.hy = c > 3 && c < 5 ? 0.5 * Math.sin(seg(c, 3, 5) * PI * 2) : 0;
      P.hx = Math.sin(t * 0.7) * 0.05;
      return false;
    }
    if (state === 'walk') {
      // 총총: 대각선 다리끼리 같이 (몸은 띄우지 않음: 디딘 발이 미끄러지지 않게), 머리가 끄덕
      P.gait = 1;
      P.hx = Math.sin(stepPh * PI * 2) * 0.04;
      P.tw = Math.sin(u * 7) * 0.3;
      P.tx = 0.15;
      return true;
    }
    if (state === 'howl') {
      // 엉덩이를 깔고 앉아 고개를 쳐들고 아우우~ (꼬리는 뒤로 바닥에) → 일어나 부르르
      P.sit = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, 2.0, 2.3)));
      P.y = SIT_Y * P.sit;
      const up = smooth(seg(u, 0.4, 0.7)) * (1 - smooth(seg(u, 1.8, 2.05)));
      P.hx = -1.25 * up; // 앉으면 고개를 앞으로 숙이는 몫(0.38)을 이기고 하늘을 봄
      P.ear = 0.45 * up; // 고개를 젖힌 만큼 귀는 앞으로 세워, 뒤로 막대처럼 뻗지 않게
      if (u > 0.7 && u < 1.8) { P.mouth = 'o'; P.eyes = 'closed'; P.hx += Math.sin(u * 30) * 0.02; }
      if (once('n1', 0.8) || once('n2', 1.2)) C.drift(noteGeo, NOTE, C.at(head, 0, 0.03, 0.03), { life: 1.4, size: 1, v: new THREE.Vector3(0, 0.08, 0) });
      if (u >= 2.2) { const w = wobble(u - 2.2, 5, 30); P.rz = 0.08 * w; P.sxz *= 1 + 0.04 * w; }
      P.tw *= 1 - P.sit;
      return true;
    }
    if (state === 'attack') {
      // 몸을 낮추고 노려봄 → 앞으로 덤벼 콱(0.47초에 닿음) → 고개를 흔들고 물러남
      const low = smooth(seg(u, 0, 0.3));
      const pounce = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.6, 1.1));
      P.sy *= 1 - 0.1 * low * (1 - pounce);
      P.rx = 0.1 * low * (1 - pounce) - 0.12 * pounce * (1 - back);
      P.z = lerp(0.06 * pounce * pounce, 0, back);
      P.y = Math.sin(pounce * PI) * 0.014;
      P.hx = 0.12 * low - 0.25 * pounce * (1 - back);
      P.hy = Math.sin(PI * seg(u, 0.47, 0.75)) * Math.sin((u - 0.47) * 40) * 0.2; // 0 에서 부드럽게 커졌다 잦아듦
      P.eyes = 'angry';
      P.mouth = u > 0.42 && u < 0.75 ? 'grit' : 'wide';
      P.tx = 0.35 * low;
      P.ear = -0.45 * low;
      P.tw = 0;
      // 다리: 웅크릴 땐 무릎을 살짝 굽혀 힘을 모으고 → 덤빌 땐 앞발을 앞으로 뻗고 뒷발은 뒤로 차 냄 → 물고 나면 제자리
      const reach = smooth(seg(u, 0.3, 0.42)) * (1 - smooth(seg(u, 0.5, 0.75)));
      P.lf = -0.6 * reach;
      P.lh = 0.6 * Math.sin(PI * seg(u, 0.3, 0.52));
      P.kf = 0.35 * low * (1 - pounce) + 0.5 * Math.sin(PI * seg(u, 0.3, 0.42));
      P.kh = 0.45 * low * (1 - pounce);
      if (once('bite', 0.47)) C.puffs(biteAt, 0, 3, { size: 0.4, spread: 0.008, rise: 0.02 }); // 콧등 앞, 무는 자리에서
      return true;
    }
    if (state === 'skill') {
      // 둘이서 몰이: 고개를 쳐들고 짧게 아우! (짝 부르기) → 몸을 바짝 낮춰 엉덩이를 씰룩 → 0.8초에 쏜살같이 달려듦(뛰기 걸음) → 멈춰 서서 헥헥
      const HIT = 0.8, RUN = 0.35, PANT = HIT + RUN;
      const call = smooth(seg(u, 0, 0.12)) * (1 - smooth(seg(u, 0.35, 0.48)));
      P.hx = -0.85 * call;
      if (u > 0.1 && u < 0.4) { P.mouth = 'o'; P.eyes = 'closed'; P.hx += Math.sin(u * 40) * 0.02 * Math.sin(seg(u, 0.1, 0.4) * PI); }
      if (once('call', 0.15)) C.drift(noteGeo, NOTE, C.at(head, 0, 0.03, 0.03), { life: 1.1, size: 1, v: new THREE.Vector3(0, 0.08, 0) });
      const low = smooth(seg(u, 0.4, 0.62)) * (1 - smooth(seg(u, HIT, HIT + 0.08)));
      const run = smooth(seg(u, HIT, HIT + 0.06)) * (1 - smooth(seg(u, PANT - 0.05, PANT + 0.1)));
      const pant = smooth(seg(u, PANT, PANT + 0.15)) * (1 - smooth(seg(u, PANT + 1.0, PANT + 1.3)));
      if (run > 0.01) stepPh += dt * 5; // 질주: 사냥개 뛰기 걸음 (앞발 둘·뒷발 둘)
      P.gait = run; P.run = 1; P.ramp = 0.8;
      const ph = stepPh * PI * 2;
      P.y = Math.max(0, Math.sin(ph - 0.5)) * 0.009 * run;
      P.sy *= (1 - 0.12 * low) * (1 + 0.045 * Math.sin(u * 26) * pant);
      P.sxz *= 1 + 0.05 * low;
      P.rx = 0.1 * low + Math.sin(ph + 0.6) * 0.08 * run;
      P.hx += 0.15 * low - 0.1 * run + 0.18 * pant + Math.sin(u * 26) * 0.03 * pant;
      P.tx = 0.3 * low + 0.6 * run;
      P.ear = -0.4 * Math.max(low, run);
      P.tw = P.tw * (1 - Math.max(low, run)) + Math.sin(u * 30) * 0.45 * low; // 엉덩이·꼬리 씰룩
      if (low > 0.3 || run > 0.3) { P.eyes = 'angry'; P.mouth = 'grit'; }
      if (pant > 0.3) { P.mouth = 'o'; P.eyes = 'closed'; P.sweat = true; } // 헥헥
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.tx = 0.45; P.ear = state === 'angry' ? -0.35 : 0.1; }
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx + 0.38 * P.sit, P.hy, 0); // 앉으면 몸이 뒤로 기우니 고개는 앞으로 숙여 앞을 본다
    core.rotation.x += -SIT_TILT * P.sit;
    if (!P.sit && !P.limp) body.position.y += 0.03 * Math.abs(Math.sin(P.rx)); // 몸을 기울이면 앞발·뒷발 한쪽이 땅에 파묻히니 그만큼 들어 올림
    // 꼬리: 늘어진 꼬리라 + 가 뒤로 들림 · 앉으면 뒤로 땅에 눕히고 · 쓰러지면 축 처짐
    tail.rotation.set(P.tx + 0.9 * P.sit - 0.2 * P.limp, 0, P.tw);
    for (const { g, s } of ears) g.rotation.set(P.ear, 0, s * (0.08 + 0.25 * P.limp));
    for (const { g, i, knee, paw, y0, front, diag } of legs) {
      let a = 0, lift = 0, kick = 0, fold = 0;
      if (P.gait > 0.001) {
        const ph = P.step * PI * 2 + lerp(diag * PI, (front ? 0 : PI * 0.75) + (i % 2) * 0.35, P.run);
        const amp = lerp(P.wamp ?? 0.42, P.ramp, P.run) * P.gait, up = lerp(0.0065, 0.011, P.run) * P.gait;
        // 디딘 동안(다리가 앞→뒤)은 곧게 펴서 땅을 밀고, 뒤에서 발을 떼면 아랫다리를 접어 발을 끌어올린 채 앞으로 가져와 내딛기 직전에 폄
        const back = front ? 0.12 : 0.22; // 뒷다리는 뒤로 더 차 냄
        a = Math.sin(ph) * amp + back * amp * Math.max(0, Math.sin(ph));
        const sw = (((ph - PI / 2) % (PI * 2)) + PI * 2) % (PI * 2) / PI; // 0~1 이면 다리를 앞으로 옮기는 중
        const swing = sw < 1 ? Math.sin(PI * Math.pow(sw, 0.75)) : 0; // 발을 뗀 직후 가장 많이 접힘
        fold = swing * lerp(front ? 1.15 : 0.9, front ? 1.9 : 1.5, P.run) * P.gait;
        lift = up * 0.45 * swing;
        kick = sw > 1.75 ? Math.sin(PI * (sw - 1.75) / 0.25) * P.gait : 0; // 땅을 밀고 떼기 직전 발끝을 세움
      }
      a += i < 2 ? P.lf : P.lh;
      // 땅에서 뛰어오르면(걷기 말고) 아랫다리를 접어 발을 끌어올림 (막대처럼 뻣뻣하게 뜨지 않게)
      const tuck = P.gait > 0.5 ? 0 : THREE.MathUtils.clamp(P.y / 0.02, 0, 1) * (1 - P.limp) * (1 - P.sit);
      fold += (i < 2 ? P.kf + 0.9 * tuck : P.kh + 0.6 * tuck);
      g.rotation.x = a + (i < 2 ? SIT_TILT * P.sit : -1.2 * P.sit); // 앞다리는 몸이 기운 만큼 되돌려 곧게 섬
      g.rotation.z = (i % 2 ? -1 : 1) * 0.4 * P.limp;
      // 접힌 만큼 다리가 짧아지니 묶음 높이 보정은 곧은 다리 기준으로만 (디딘 발이 땅에 붙게)
      g.position.y = y0 - LEG_R * (1 - Math.cos(a)) + lift;
      knee.rotation.x = fold; // + 면 발이 뒤로 접힘 (앞다리 손목·뒷다리 뒤꿈치 모두 발바닥이 뒤로 보이게)
      paw.rotation.x = -(a + fold) * (1 - P.limp) * (1 - 0.55 * Math.min(1, fold)) + 0.7 * kick; // 디딜 땐 발바닥이 땅과 평평, 들면 축 늘어짐
    }
  };

  C.api.setSpeed = (v) => { speed = v; };
  return C.api;
}
