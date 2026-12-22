// 늑대 우두머리: 깊은 숲 가장 깊은 공터의 필드보스 (Lv40). 몸·다리·걸음 뼈대는 숲 늑대(neukdae.js)를 바탕으로
// 숲 늑대와 다른 점: 짙은 잿빛 · 더 굵은 어깨·가슴 · 목둘레를 감싼 크림색 갈기 · 매서운 눈과 왼눈을 가로지르는 흉터 · 송곳니 · 끝이 하얀 큰 꼬리
// 동작: 잠(엎드려 꼬리로 코를 덮음) · 깨어남(일어나 짧게 울부짖음) · 걷기 · 물기 · 달려들기(일직선) · 울부짖기(늑대 부르기) · 꼬리 휘감기(빙글) · 분노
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

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LEG_R = 0.033; // 다리를 흔드는 축에서 발까지 (숲 늑대보다 조금 길고 굵음)
const UP = 0.012; // 숲 늑대 기본 높이에서 몸·머리·꼬리를 들어 올린 만큼
const SIT_TILT = 0.45;
// 털색: 몸(짙은 잿빛) · 등·귀·꼬리 끝 앞(더 짙음) · 갈기·배·주둥이·발(크림색)
const K = { body: '#5f6878', dark: '#3b414d', light: '#e6e1d4' };
const BIG = 1; // 모델 전체 배율 (게임 속 크기는 forestboss.js size 2.3 이 정함)
const TOP = (0.158 + UP) * BIG;

export function createUdu({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '늑대 우두머리', motions: UDU_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 }); // 발바닥이 땅에 딱 닿게
  const { body, core, add, mat, hooks } = C;
  const BODY = mat(K.body, 0.9);
  const DARK = mat(K.dark, 0.9);
  const LIGHT = mat(K.light, 0.95);
  const NOSE = mat('#1f1f24', 0.25);
  const INNER = mat('#c98f8f', 0.9);
  const SCAR = mat('#b8505c', 0.8);
  const CLAW = mat('#4a4342', 0.45); // 짙은 회갈색 발톱 (발 크림색·몸 잿빛과 어울리게)
  const FANG = mat('#f6f2e6', 0.5);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const sstep = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
  const cB = new THREE.Color(K.body), cD = new THREE.Color(K.dark), cL = new THREE.Color(K.light);
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 꼭짓점마다 털색을 칠한 재질

  // 몸통+목: 숲 늑대 몸을 어깨·가슴 쪽으로 더 굵게 (엉덩이보다 어깨가 높고 넓음) · 배는 크림색, 등은 짙은 안장
  const BACK = -0.072, FRONT = 0.038, RMAX = 0.043, BY = 0.044 + UP; // 숲 늑대보다 훨씬 길고 굵은 통 (머리·목에 밀리지 않게)
  const prof = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    prof.push(new THREE.Vector2(RMAX * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * (0.92 + 0.14 * t), BACK + (FRONT - BACK) * t)); // 엉덩이도 두툼하게
  }
  const bodyGeo = new THREE.LatheGeometry(prof, 48).rotateX(PI / 2).scale(0.96, 0.8, 1); // 옆으로 떡 벌어진 몸
  {
    const p = bodyGeo.attributes.position, col = [], c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k);
      let y = p.getY(k);
      if (y < 0) y *= 1 - 0.3 * Math.exp(-(((z + 0.026) / 0.028) ** 2)); // 허리 배를 올려붙임
      else y = y * (1 - 0.05 * Math.exp(-(((z + 0.014) / 0.03) ** 2))) + 0.5 * y * sstep(-0.012, 0.03, z); // 앞쪽 위는 목으로 솟음
      p.setY(k, y);
      const th = Math.atan2(Math.abs(x), -y);
      const w = 0.6 + 1.3 * sstep(-0.03, 0.035, z);
      const m = (1 - sstep(w - 0.1, w + 0.1, th)) * sstep(-0.062, -0.04, z); // 크림색 배·가슴
      const d = sstep(1.9, 2.4, th) * sstep(-0.068, -0.044, z) * (1 - sstep(0.014, 0.032, z)); // 등 안장
      c.copy(cB).lerp(cL, m).lerp(cD, d * (1 - m));
      col.push(c.r, c.g, c.b);
    }
    bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    bodyGeo.translate(0, BY, 0);
    bodyGeo.computeVertexNormals();
  }
  add(bodyGeo, PAINT, core, '몸');

  // 갈기: 목둘레를 두른 크림색 털 목도리. 아래·옆 가장자리는 복슬한 갈래가 아래로 늘어짐 (머리 뒤·몸 속은 묻힘)
  const maneGeo = sph(1, 40, 28).scale(0.039, 0.033, 0.027);
  {
    const p = maneGeo.attributes.position, col = [], c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      // 색: 목 앞·아래·옆은 크림색, 뒷목·위쪽은 몸 털색으로 이어짐 (뒤에서 보면 하얀 덩어리가 아니게)
      const m = sstep(-0.25, 0.35, z / 0.025 - 1.2 * (y / 0.031) - 0.15);
      c.copy(cB).lerp(cL, m);
      col.push(c.r, c.g, c.b);
      const az = Math.atan2(x, z); // 0 앞 · ±π/2 옆
      const low = sstep(0.004, -0.03, y); // 아래로 갈수록 1
      const lobe = Math.max(0, Math.cos(az * 4.5)) ** 2; // 갈래 (앞 가운데에 하나, 양옆으로)
      const r = 1 + (0.1 + 0.22 * lobe) * low * (1 - 0.6 * sstep(-0.6, -1.0, Math.cos(az)));
      p.setXYZ(k, x * r, y * (1 + 0.28 * lobe * low), z * r);
    }
    maneGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    maneGeo.translate(0, 0.062 + UP, 0.028);
    maneGeo.computeVertexNormals();
  }
  add(maneGeo, PAINT, core, '갈기');

  // 다리 넷: 숲 늑대 다리를 굵게 · 무릎(앞다리는 손목, 뒷다리는 뒤꿈치)에서 둘로 나눠 걸을 때 아랫다리를 접었다 폄
  const YK = -0.014;
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const g = new THREE.Group();
    g.position.set(sx * (sz > 0 ? 0.019 : 0.0185), 0.028 + UP, sz > 0 ? 0.008 : -0.044);
    core.add(g);
    const wk = sz > 0 ? 1.25 : 1.14; // 앞다리가 더 굵음 (숲 늑대보다 훨씬 굵은 다리)
    const lp = [[0.0001, -0.034], [0.0078, -0.032], [0.0081, -0.019], [0.0087, -0.004], [0.0088, 0.006], [0.0075, 0.014], [0.0001, 0.018]].map(([r, y]) => [r * wk, y]);
    const radAt = (y) => { for (let k = 1; k < lp.length; k++) if (y <= lp[k][1]) { const [r0, y0_] = lp[k - 1], [r1, y1] = lp[k]; return lerp(r0, r1, (y - y0_) / (y1 - y0_)); } return 0; };
    const bend = (y) => {
      const u = THREE.MathUtils.clamp((0.016 - y) / 0.05, 0, 1);
      return sz > 0 ? [sx * 0.0022 * u * u, 0.0022 * u - 0.0012 * Math.sin(PI * u)] : [sx * 0.0022 * u * u, -0.005 * Math.sin(PI * u * 0.85) + 0.002 * u];
    };
    const rk = radAt(YK);
    const upperP = [[0.0001, YK - 0.006], [rk * 0.72, YK - 0.004], [rk, YK], ...lp.filter(([, y]) => y > YK)];
    const lowerP = [...lp.filter(([, y]) => y < YK), [rk, YK], [rk * 0.72, YK + 0.004], [0.0001, YK + 0.006]];
    const segGeo = (pr, keep) => {
      const geo = new THREE.LatheGeometry(pr.map(([x, y]) => new THREE.Vector2(x, y)), 14);
      const pos = geo.attributes.position;
      const col = [], c = new THREE.Color();
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), rr = Math.hypot(x, z) || 1;
        const fwd = z / rr, inner = -sx * x / rr;
        let m = sz > 0 ? THREE.MathUtils.clamp(0.1 + 0.6 * fwd + 0.4 * inner, 0, 1) * 0.45 : THREE.MathUtils.clamp(0.1 + 0.6 * inner - 0.3 * fwd, 0, 1) * sstep(-0.004, 0.012, y) * 0.7;
        m = Math.max(m, sstep(0.019, 0.029, -y)); // 크림색 발목
        const d = sz > 0 ? 0 : sstep(0.2, 0.9, -fwd) * sstep(-0.01, 0.01, y) * 0.6; // 뒷다리 허벅지 뒤는 짙게
        c.copy(cB).lerp(cD, d).lerp(cL, m);
        col.push(c.r, c.g, c.b);
        const [dx, dz] = bend(y); pos.setX(k, x + dx); pos.setZ(k, z + dz);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.computeVertexNormals();
      geo.userData.hullKeep = keep;
      return geo;
    };
    add(segGeo(upperP, (x, y) => y < -0.003 && y > YK - 0.0004), PAINT, g, '다리');
    const [kx, kz] = bend(YK);
    const knee = new THREE.Group();
    knee.position.set(kx, YK, kz);
    g.add(knee);
    const lowerGeo = segGeo(lowerP, (x, y) => y < YK + 0.0004);
    lowerGeo.translate(-kx, -YK, -kz);
    add(lowerGeo, PAINT, knee, '아랫다리');
    const [px, pz] = bend(-0.032);
    // 발: 앞쪽에 도톰한 발가락 넷 (사이에 옅은 홈) · 발톱은 발가락 끝에서 나와 앞으로 굽어 땅을 짚음
    const PA = 0.0104 * wk, PB = 0.0074, PC = 0.0124; // 발 타원 반지름
    const TOES = [-0.6, -0.2, 0.2, 0.6]; // 발가락 자리 (발 너비 비율)
    const pawGeo = sph(1, 28, 18).scale(PA, PB, PC);
    const FL = 0.0052, flat = (y) => (y < 0 ? -FL * Math.tanh(-y * 0.9 / FL) : y); // 발바닥을 눌러 평평하게 (가장자리는 둥글게)
    const SOLE = PB - FL * Math.tanh(PB * 0.9 / FL); // 평평해져 올라간 만큼 발을 내려 땅에 붙임
    {
      const pp = pawGeo.attributes.position, col = [], c = new THREE.Color(), groove = cL.clone().lerp(cB, 0.45);
      for (let k = 0; k < pp.count; k++) {
        const x = pp.getX(k), y = pp.getY(k), z = pp.getZ(k);
        const t = x / PA, front = sstep(0.15, 0.75, z / PC) * sstep(-1.0, -0.2, -Math.abs(y / PB) - 0.1) * (1 - sstep(0.75, 0.95, Math.abs(t)));
        const wave = Math.cos(5 * PI * t + PI); // 발가락 가운데 1 · 사이 -1
        pp.setZ(k, z + 0.0018 * front * Math.max(0, wave) ** 1.5); // 발가락이 앞으로 도톰
        pp.setY(k, flat(y) + (y < 0 ? 0 : 0.0006 * front * Math.max(0, wave)));
        c.copy(cL).lerp(groove, front * sstep(0.2, 0.9, -wave) * 0.8); // 발가락 사이 홈은 옅게 짙음
        col.push(c.r, c.g, c.b);
      }
      pawGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      pawGeo.computeVertexNormals();
    }
    const paw = add(pawGeo, PAINT, knee, '발');
    paw.position.set(px - kx, -0.0326 - YK - SOLE, pz + 0.0026 - kz);
    paw.rotation.y = sx * 0.15;
    // 발톱: 발가락 앞면 가운데 높이에서 털 사이로 나와, 앞으로 휘며 내려가 끝이 발가락 바로 앞 땅 위에 멈춤
    const SOLE_Y = -FL * Math.tanh(PB * 0.9 / FL); // 발 기준 발바닥 높이
    for (const tt of TOES) {
      const x = tt * PA, edge = Math.abs(tt) > 0.4 ? 0.85 : 1; // 가장자리 발가락 발톱은 조금 작게
      const yb = -0.0024, bulge = 0.0018 * Math.max(0, Math.cos(5 * PI * tt + PI)) ** 1.5;
      const zf = PC * Math.sqrt(Math.max(0, 1 - (x / PA) ** 2 - (yb / PB) ** 2)) + bulge; // 발가락 앞면
      const z0 = zf - 0.0014, drop = yb - (SOLE_Y + 0.0004), A = 1.0, R = drop / (1 - Math.cos(A)); // 끝이 땅 바로 위
      const pts = [];
      for (let k = 0; k <= 8; k++) { const a = (k / 8) * A; pts.push(new THREE.Vector3(x + tt * 0.0008 * (k / 8), yb - R * (1 - Math.cos(a)), z0 + R * Math.sin(a))); }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 16, 1, 8);
      const pp = geo.attributes.position, q = new THREE.Vector3();
      for (let i = 0; i <= 16; i++) {
        const t = i / 16, ctr = curve.getPointAt(t), r = (0.0012 * wk * edge) * (1 - t) ** 0.8 + 0.00015; // 밑동 굵고 끝은 뾰족
        for (let j = 0; j <= 8; j++) { const v = i * 9 + j; q.fromBufferAttribute(pp, v).sub(ctr).multiplyScalar(r); q.x *= 0.8; q.add(ctr); pp.setXYZ(v, q.x, q.y, q.z); }
      }
      geo.computeVertexNormals();
      add(geo, CLAW, paw, '발톱', 0); // 작은 발톱엔 윤곽선 없음 (윤곽선 조각이 삐져나오지 않게)
    }
    return { g, i, knee, paw, y0: g.position.y, front: sz > 0, diag: (sx > 0) === (sz > 0) ? 0 : 1 };
  });

  // 머리: 숲 늑대 머리를 조금 더 넓고 각지게 (볼 갈기가 더 큼) · 이마에서 정수리는 짙은 털
  const head = new THREE.Group();
  head.position.set(0, 0.077 + UP, 0.04);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.012, 0], r: [0.036, 0.031, 0.032] };
  const headGeo = sph(1, 48, 36).scale(...HEAD.r);
  {
    const p = headGeo.attributes.position, col = [], c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const side = sstep(0.45, 0.85, Math.abs(x) / HEAD.r[0]);
      const dy = y + 0.007, dz = z + 0.004, dd = Math.hypot(dy, dz);
      const phi = Math.atan2(dy, -dz);
      const lobes = 0.55 + 0.45 * Math.cos(3 * (phi + 0.55));
      const zone = Math.exp(-((dd / 0.021) ** 2)) * sstep(-0.012, 0.004, -dz) * sstep(-0.014, 0.0, -dy);
      const puff = 0.0115 * side * zone * lobes; // 볼 갈기 (숲 늑대보다 큼)
      const cheek = Math.max(sstep(0.005, 0.016, -y) * sstep(-0.004, 0.016, z), Math.min(1, side * zone * 1.6));
      const brow = sstep(0.008, 0.026, y) * (1 - sstep(0.01, 0.024, Math.abs(x))) * sstep(-0.02, 0.0, -z);
      c.copy(cB).lerp(cD, 0.85 * brow).lerp(cL, cheek);
      col.push(c.r, c.g, c.b);
      const top = Math.max(0, y / HEAD.r[1]), low = Math.max(0, -y / HEAD.r[1]);
      let X = x * (1 + 0.09 * Math.sin(PI * low) - 0.05 * top); // 볼은 넓게, 위는 좁게
      let Y = y * (1 - 0.14 * top * top); // 정수리 더 납작
      let Z = z - 0.004 * top * Math.max(0, z / HEAD.r[2]); // 이마 굴곡
      if (puff > 0) { const n = Math.hypot(X, Y, Z) || 1; X *= 1 + (puff / n) * 1.1; Y *= 1 + (puff / n) * 0.6; Z *= 1 + (puff / n) * 0.8; }
      p.setXYZ(k, X, Y, Z);
    }
    headGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    headGeo.translate(...HEAD.c);
    headGeo.computeVertexNormals();
  }
  add(headGeo, PAINT, head, '머리');
  const biteAt = new THREE.Object3D(); // 무는 자리 (주둥이 끝 앞)
  biteAt.position.set(0, -0.013, 0.062);
  head.add(biteAt);
  // 주둥이: 숲 늑대보다 굵고 길게 · 콧등은 짙은 잿빛
  const MUZ = { parent: head, c: [0, -0.004, 0.032], r: [0.0152, 0.0118, 0.023] };
  const muzGeo = sph(1, 18, 14).scale(...MUZ.r);
  {
    const p = muzGeo.attributes.position, col = [], c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const f = sstep(-0.004, MUZ.r[2], z);
      p.setX(k, x * (1 - 0.2 * f));
      p.setY(k, y * (1 - 0.12 * f) + (y > 0 ? -0.0015 * f : 0));
      c.copy(cL).lerp(cB, sstep(0.001, 0.0065, y) * (1 - 0.3 * f));
      col.push(c.r, c.g, c.b);
    }
    muzGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    muzGeo.translate(...MUZ.c);
    muzGeo.computeVertexNormals();
  }
  add(muzGeo, PAINT, head, '주둥이');
  const nose = add(sph(1, 16, 12).scale(0.0062, 0.0046, 0.0048), NOSE, head, '코', 0);
  nose.position.set(0, -0.0002, 0.0548);
  nose.rotation.x = -0.25;
  // 송곳니: 윗입술 양끝에서 아래로 살짝 삐져나옴 (늘 보임)
  for (const s of [-1, 1]) {
    const f = add(new THREE.ConeGeometry(0.0026, 0.0085, 8).rotateX(PI), FANG, head, '송곳니', 0.0006);
    f.position.set(s * 0.0066, -0.0165, 0.045);
    f.rotation.z = s * 0.12;
  }
  // 아래턱: 입을 벌리면 내려감 (울부짖기·으르렁)
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.012, 0.02);
  head.add(jaw);
  add(sph(1, 14, 10).scale(0.0115, 0.0055, 0.017).translate(0, -0.002, 0.013), LIGHT, jaw, '아래턱');
  // 귀: 숲 늑대 귀를 조금 짧고 두껍게 · 왼귀 끝에 물린 홈 (싸움 자국)
  const earShape = (w, h, nick = false) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w, 0);
    sh.quadraticCurveTo(-w * 0.7, h * 0.6, -w * 0.08, h * 0.98);
    sh.quadraticCurveTo(0, h * 1.03, w * 0.08, h * 0.98);
    if (nick) { sh.lineTo(w * 0.34, h * 0.8); sh.lineTo(w * 0.22, h * 0.7); sh.lineTo(w * 0.5, h * 0.62); }
    sh.quadraticCurveTo(w * 0.75, h * 0.45, w, 0);
    sh.lineTo(-w, 0);
    return sh;
  };
  const EAR_SINK = 0.013, EAR_CUP = 20;
  const earLow = (y) => sstep(0, 0.008 + EAR_SINK, 0.008 - y);
  const makeEar = (nick) => {
    const geo = new THREE.ExtrudeGeometry(earShape(0.016, 0.031 + EAR_SINK, nick), { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0024, bevelSize: 0.002, bevelSegments: 3, curveSegments: 12, steps: 1 }).translate(0, -EAR_SINK, -0.0015);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const low = earLow(p.getY(k));
      p.setX(k, p.getX(k) * (1 - 0.65 * low));
      if (p.getZ(k) < 0) p.setZ(k, p.getZ(k) + EAR_CUP * p.getX(k) ** 2 * (1 - low));
    }
    geo.computeVertexNormals();
    geo.userData.hullKeep = (x, y) => y > -0.005;
    return geo;
  };
  const innerGeo = new THREE.ShapeGeometry(earShape(0.0092, 0.027), 10).translate(0, -0.003, 0.0044);
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0205, 0.028, -0.002);
    head.add(g);
    const e = new THREE.Group();
    e.rotation.set(0.08, s * 0.22, -s * 0.3); // 숲 늑대보다 옆으로 벌어짐
    g.add(e);
    add(makeEar(s > 0), DARK, e, '귀'); // 화면 오른쪽(왼귀) 바깥 가장자리에 홈
    add(innerGeo, INNER, e, '귀속', 0);
    return { g, s };
  });
  // 눈: 숲 늑대보다 조금 작게
  C.makeFace(HEAD, { eye: 0.025, gap: 0.0158, y: 0.015, mouthShape: MUZ, mouthY: -0.011, mouthW: 0.014, mouth: 'grit', blush: [0.024, 0.004, 0.0] });
  // 흉터: 왼눈(화면 오른쪽)을 비스듬히 가로지르는 긴 상처 한 줄 (눈썹 위 → 눈 → 볼). 머리 겉면을 따라 휘고 양끝은 가늘게
  {
    const warp = (x, y, z) => { // 머리 모양 다듬기와 같은 변형 (볼 갈기 부풀림은 뺌: 흉터 자리엔 없음)
      const top = Math.max(0, y / HEAD.r[1]), low = Math.max(0, -y / HEAD.r[1]);
      return new THREE.Vector3(x * (1 + 0.09 * Math.sin(PI * low) - 0.05 * top), y * (1 - 0.14 * top * top), z - 0.004 * top * Math.max(0, z / HEAD.r[2]));
    };
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = lerp(0.0095, 0.0235, t), y = lerp(0.031, 0.0005, t) + 0.0015 * Math.sin(PI * t); // 살짝 휜 사선
      const { p, n } = C.onShape(HEAD, x, y, 0);
      const q = warp(p.x - HEAD.c[0], p.y - HEAD.c[1], p.z - HEAD.c[2]).add(new THREE.Vector3(...HEAD.c));
      pts.push(q.addScaledVector(n, 0.0011)); // 눈 그림보다 살짝 위로
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const scarGeo = new THREE.TubeGeometry(curve, 36, 1, 8);
    {
      const pp = scarGeo.attributes.position, q = new THREE.Vector3();
      for (let i = 0; i <= 36; i++) {
        const t = i / 36, ctr = curve.getPointAt(t), r = 0.0016 * Math.sin(PI * Math.min(1, t * 1.15)) ** 0.5 + 0.00025; // 가운데 굵고 양끝 가늘게
        for (let j = 0; j <= 8; j++) { const v = i * 9 + j; q.fromBufferAttribute(pp, v).sub(ctr).multiplyScalar(r).add(ctr); pp.setXYZ(v, q.x, q.y, q.z); }
      }
      scarGeo.computeVertexNormals();
    }
    add(scarGeo, SCAR, head, '흉터', 0);
  }

  // 꼬리: 엉덩이에서 뒤로 나와 늘어진 크고 복슬한 꼬리 · 끝은 크림색
  const tail = new THREE.Group();
  tail.position.set(0, 0.058 + UP, -0.066);
  core.add(tail);
  const hang = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, -0.002, -0.011), V(0, -0.01, -0.021), V(0, -0.021, -0.028), V(0, -0.033, -0.03), V(0, -0.043, -0.027)]);
  const tailR = (t) => (0.009 + 0.0058 * Math.sin(PI * Math.min(t / 0.78, 1))) * (1 - sstep(0.6, 1, t)) ** 0.55 + 0.0009;
  const TSEG = 40, TRAD = 14, tailGeo = new THREE.TubeGeometry(hang, TSEG, 0.01, TRAD);
  {
    const p = tailGeo.attributes.position, col = [], c = new THREE.Color(), q = new THREE.Vector3();
    for (let i = 0; i <= TSEG; i++) {
      const t = i / TSEG, ctr = hang.getPointAt(t), k = tailR(t) / 0.01;
      c.copy(cB).lerp(cD, sstep(0.45, 0.65, t)).lerp(cL, sstep(0.78, 0.9, t)); // 짙어졌다가 끝은 크림색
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
  add(sph(tailR(0), 12, 9), BODY, tail, '꼬리');

  hooks.lie = 0.039 * BIG;
  hooks.eyeOf = (s, k) => (s > 0 && k !== 'dead' && k !== 'squint' ? 'closed' : k); // 흉터 난 왼눈(화면 오른쪽)은 늘 감고 있음
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.12, 0.04];
  hooks.bangX = 0.05 * BIG;
  hooks.angerX = -0.05 * BIG;
  const fur = sph(0.005, 8, 6);
  hooks.hitFx = () => C.chips(fur, [BODY, LIGHT], core, 0.07, 6);
  hooks.dieFx = () => C.chips(fur, [BODY, LIGHT, DARK], core, 0.06, 10);
  const noteGeo = new THREE.TorusGeometry(0.007, 0.002, 6, 12);
  const NOTE = mat('#cfd8ff', 0.6);
  const ZZ = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZM = mat('#eef6ff', 0.6);

  // ── 공격 효과: 몽글 연기 대신 납작한 만화풍 효과 (빛 안 받는 색 · 윤곽선 없음 · 제자리에 남아 사라짐) ──
  const fxs = [];
  const FK = () => (fxParent ? C.root.scale.x : 1); // 게임 속 크기 배율
  const GROUND = () => (fxParent ? C.root.position.y : 0);
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const CLOD = new THREE.DodecahedronGeometry(0.0042, 0); // 흙덩이
  const CLOD_M = [mat('#6b5442', 1), mat('#8a6d52', 1), mat('#4f6b3a', 1)]; // 흙 · 마른 흙 · 풀
  const SHOCK = new THREE.RingGeometry(0.8, 1, 40).rotateX(-PI / 2); // 땅 충격파 (반지름 1)
  const STREAK = new THREE.BoxGeometry(0.0016, 0.0016, 1).translate(0, 0, -0.5); // 속도선 (길이 1, 뒤로)
  const SPARK = new THREE.ConeGeometry(0.0022, 1, 4).translate(0, 0.5, 0); // 물 때 튀는 빛줄기 (길이 1)
  const TOOTH = new THREE.ConeGeometry(0.0034, 0.012, 3); // 이빨 자국 한 개
  const CRACK = new THREE.BoxGeometry(0.003, 0.0006, 1).translate(0, 0, 0.5); // 땅 갈라짐 (길이 1)
  const SWOOSH = new THREE.RingGeometry(0.75, 1, 40, 1, 0, PI * 0.9).rotateX(-PI / 2); // 꼬리 휘두른 궤적
  function spawn(geo, color, pos, life, upd, opacity = 1) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
    m.userData.noOutline = true; m.castShadow = false; m.renderOrder = 5;
    m.position.copy(pos);
    m.scale.setScalar(FK());
    C.fx.add(m);
    m.visible = false; // 크기가 정해지는 다음 장면부터 보임 (안 하면 한 장면 동안 거대한 판이 번쩍였다)
    fxs.push({ m, life, upd, age: 0, op: opacity });
    return m;
  }
  function tickFx(dt) {
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i];
      f.age += dt;
      const r = f.age / f.life;
      if (r >= 1) { C.fx.remove(f.m); f.m.material.dispose(); fxs.splice(i, 1); continue; }
      f.m.visible = true;
      f.upd(f.m, r, f);
    }
  }
  const fade = (f, r, from = 0.5) => { f.m.material.opacity = f.op * (r < from ? 1 : 1 - (r - from) / (1 - from)); };
  // 땅에 퍼지는 충격파 고리
  function shock(pos, R, life = 0.45, color = '#fff6dc') {
    const c = pos.clone(); c.y = GROUND() + 0.0012 * FK();
    spawn(SHOCK, color, c, life, (m, r, f) => { const e = 1 - (1 - r) ** 3; m.scale.setScalar(FK() * R * (0.25 + 0.75 * e)); f.m.material.opacity = f.op * (1 - r); }, 0.85);
  }
  // 흙덩이: dir 쪽(땅과 나란히)으로 튀어 오름
  function clods(pos, dir, n, sp = 0.35, up = 1) {
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.3, c = Math.cos(a), s = Math.sin(a);
      const v = V3(dir.x * c - dir.z * s, 0, dir.x * s + dir.z * c).multiplyScalar(sp * (0.5 + Math.random() * 0.6));
      v.y = (0.35 + Math.random() * 0.3) * up;
      C.fall(CLOD, CLOD_M[i % 3], pos.clone().add(V3((Math.random() - 0.5) * 0.02, 0.002, (Math.random() - 0.5) * 0.02).multiplyScalar(FK())), v, { life: 0.9 + Math.random() * 0.4, spin: 14 });
    }
  }
  // 물기 '콱': 위아래 이빨 자국이 맞물리고 빛줄기가 사방으로 튐
  function biteFx() {
    const c = C.at(biteAt, 0, 0, 0.026), fw = C.forward(); // 주둥이 앞 (물린 자리)
    const yaw = Math.atan2(fw.x, fw.z);
    for (const up of [1, -1]) for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const o = spawn(TOOTH, '#ffffff', c, 0.42, (m, r, f) => {
        const close = Math.min(1, r / 0.18), y0 = up * (0.022 - 0.016 * (1 - (1 - close) ** 2));
        m.position.copy(c).add(V3(Math.cos(yaw) * k * 0.0075, y0, -Math.sin(yaw) * k * 0.0075).multiplyScalar(FK()));
        m.scale.setScalar(FK() * (r < 0.18 ? 1 : 1 + 0.6 * (r - 0.18)));
        fade(f, r, 0.35);
      });
      o.rotation.set(up > 0 ? PI : 0, yaw, 0);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2 + Math.random() * 0.4;
      const d = V3(Math.cos(a) * Math.cos(yaw), Math.sin(a), -Math.cos(a) * Math.sin(yaw)).add(fw.clone().multiplyScalar(0.5)).normalize();
      const o = spawn(SPARK, i % 2 ? '#fff3b0' : '#ffffff', c, 0.3, (m, r, f) => {
        m.position.copy(c).addScaledVector(d, (0.012 + 0.03 * r) * FK());
        m.scale.set(FK() * (1 - r), FK() * 0.022 * Math.sin(PI * Math.min(1, r * 1.4)), FK() * (1 - r));
        fade(f, r, 0.4);
      });
      o.quaternion.setFromUnitVectors(V3(0, 1, 0), d);
    }
  }
  // 질주 속도선: 몸 옆으로 길게 뒤에 남음
  function streak() {
    const fw = C.forward(), side = V3(fw.z, 0, -fw.x);
    const c = C.at(core, 0, 0.025 + Math.random() * 0.06, -0.075).addScaledVector(side, (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.025) * FK()); // 몸 바깥 옆·뒤에만 (몸통에 겹치지 않게)
    const len = 0.05 + Math.random() * 0.05;
    const o = spawn(STREAK, '#ffffff', c, 0.26, (m, r, f) => { m.scale.set(FK(), FK(), FK() * len * (1 - 0.6 * r)); fade(f, r, 0.2); }, 0.9);
    o.rotation.y = Math.atan2(fw.x, fw.z);
  }
  // 땅 갈라짐: 짙은 금이 사방으로 쩍 뻗었다 사라짐
  function cracks(pos, n, L) {
    const c = pos.clone(); c.y = GROUND() + 0.0014 * FK();
    for (let i = 0; i < n; i++) {
      const len = L * (0.6 + Math.random() * 0.6);
      const o = spawn(CRACK, '#3a2c22', c, 0.9, (m, r, f) => { m.scale.set(FK(), FK(), FK() * len * Math.min(1, r / 0.12)); fade(f, r, 0.6); }, 0.85);
      o.rotation.y = (i / n) * PI * 2 + Math.random() * 0.5;
    }
  }
  // 꼬리 휘두른 궤적: 몸 둘레를 휙 감는 흰 초승달
  function swoosh() {
    const c = C.at(core, 0, 0.05, 0), fw = C.forward();
    const o = spawn(SWOOSH, '#ffffff', c, 0.35, (m, r, f) => {
      m.scale.setScalar(FK() * (0.11 + 0.03 * r));
      m.rotation.y = base - 2.2 * r; // 도는 쪽으로 따라 돎
      fade(f, r, 0.25);
    }, 0.75);
    const base = Math.atan2(fw.x, fw.z) + PI * 0.4;
    o.rotation.y = base;
  }
  const paws = () => legs.filter((l) => l.front).map((l) => C.at(l.paw, 0, 0, 0.01));

  // P 에 더하는 것: hx·hy 머리 · tw 꼬리 흔들기 · tx 꼬리 들기 · tyw 꼬리 옆으로 감기 · step 걸음 박자 · gait 다리 흔드는 정도 · run 뛰는 걸음 섞기
  // sit 앉음 · down 엎드림 · jaw 입 벌림 · ear 귀 젖힘 · lf·lh 앞·뒷다리 더 젖히기(+ 뒤로) · kf·kh 앞·뒷무릎 접기
  // 실제로 움직이는 빠르기를 알려 주면(setSpeed, 모델 단위/초) 그에 맞춰 걷는다: 느릴 땐 보폭을 줄여 천천히 · 빠를 땐 보폭을 넓혀 성큼성큼
  //   박자 위는 초당 2.6 걸음에서 막는다 (덩치 큰 우두머리는 묵직하게). 모르면 시안 박자
  let stepPh = 0, speed = 0, hz = 0;
  const walkAmp = () => (speed > 0 ? THREE.MathUtils.clamp(0.26 + speed * 1.4, 0.26, 0.55) : 0.36);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    tickFx(dt);
    if (state === 'walk') {
      const want = speed > 0 ? THREE.MathUtils.clamp(speed / (4 * LEG_R * Math.sin(walkAmp())), 0.7, 2.6) : 2.4;
      hz = hz > 0 ? hz + (want - hz) * Math.min(1, dt * 8) : want; // 박자가 툭 바뀌지 않게 부드럽게
      stepPh += dt * hz;
    } else hz = 0;
    P.hx = 0; P.hy = 0; P.tw = Math.sin(t * 2) * 0.15; P.tx = 0; P.tyw = 0; P.step = stepPh; P.gait = 0; P.run = 0; P.ramp = 0.7; P.wamp = walkAmp();
    P.sit = 0; P.down = 0; P.jaw = 0; P.ear = 0; P.lf = 0; P.lh = 0; P.kf = 0; P.kh = 0;
    if (state === 'idle') {
      // 어깨를 세우고 천천히 두리번 · 꼬리가 느릿 · 가끔 코를 킁킁
      const c = t % 7;
      P.hy = c > 4 && c < 6 ? 0.45 * Math.sin(seg(c, 4, 6) * PI * 2) : 0;
      P.hx = Math.sin(t * 0.6) * 0.05;
      P.eyes = 'angry'; // 우두머리는 늘 매서운 눈매
      return false;
    }
    if (state === 'sleep') {
      // 배를 깔고 엎드려 머리를 앞발에 얹음 · 꼬리로 코를 덮고 숨쉬기 · z
      P.down = 1;
      P.hx = 0.3; P.hy = 0.45;
      P.tyw = 1;
      P.eyes = 'closed'; P.mouth = 'smile'; P.blink = 0;
      P.sy = 1 + 0.03 * Math.sin(t * 1.4);
      P.ear = -0.3;
      if (once(`z${Math.floor(t / 2.5)}`, 0)) C.drift(ZZ, ZM, C.at(head, 0, 0.04, 0.02), { life: 2, size: 1.4, v: new THREE.Vector3(0.02, 0.05, 0) });
      return true;
    }
    if (state === 'wake') {
      // 번쩍 눈을 뜨고(0.3) 일어나(0.4~1.0) 고개를 쳐들고 짧게 아우~(1.1~1.9) → 부르르
      P.down = 1 - smooth(seg(u, 0.4, 1.0));
      P.hx = lerp(0.3, 0, smooth(seg(u, 0.4, 1.0)));
      P.hy = lerp(0.45, 0, smooth(seg(u, 0.3, 0.8)));
      P.tyw = P.down;
      P.ear = -0.3 * P.down;
      P.eyes = u < 0.3 ? 'closed' : 'angry';
      const up = smooth(seg(u, 1.0, 1.2)) * (1 - smooth(seg(u, 1.8, 2.0)));
      P.hx -= 0.9 * up;
      P.ear += 0.35 * up;
      P.jaw = up;
      if (up > 0.5) { P.mouth = 'o'; P.eyes = 'closed'; }
      if (once('n', 1.2)) C.drift(noteGeo, NOTE, C.at(head, 0, 0.04, 0.03), { life: 1.4, size: 1.3, v: new THREE.Vector3(0, 0.08, 0) });
      if (u >= 2.0) { const w = wobble(u - 2.0, 5, 30); P.rz = 0.08 * w; P.sxz *= 1 + 0.04 * w; }
      return true;
    }
    if (state === 'walk') {
      // 성큼성큼: 대각선 다리끼리, 머리를 낮게 들고 어깨가 출렁
      P.gait = 1;
      P.eyes = 'angry';
      P.hx = 0.1 + Math.sin(stepPh * PI * 4) * 0.03;
      // 발을 디딜 때마다 몸이 살짝 가라앉았다 떠오르고, 디딘 쪽으로 어깨가 기울어 무게가 실림
      P.y = (0.5 + 0.5 * Math.cos(stepPh * PI * 4)) * 0.0022 * BIG;
      P.rz = Math.sin(stepPh * PI * 2) * 0.035;
      P.tw = Math.sin(u * 5) * 0.25;
      P.tx = 0.1;
      return true;
    }
    if (state === 'bite') {
      // 몸을 낮추고 으르렁 → 덤벼 콱(0.47초에 닿음) → 고개를 흔들며 물러남
      const low = smooth(seg(u, 0, 0.3));
      const pounce = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.6, 1.0));
      P.sy *= 1 - 0.1 * low * (1 - pounce);
      P.rx = 0.1 * low * (1 - pounce) - 0.1 * pounce * (1 - back);
      P.z = lerp(0.06 * pounce * pounce, 0, back) * BIG;
      P.y = Math.sin(pounce * PI) * 0.015 * BIG;
      P.hx = 0.15 * low - 0.25 * pounce * (1 - back);
      P.hy = Math.sin(PI * seg(u, 0.47, 0.75)) * Math.sin((u - 0.47) * 40) * 0.2;
      P.jaw = low * (1 - pounce) + 0.8 * Math.sin(PI * seg(u, 0.36, 0.5));
      P.eyes = 'angry'; P.mouth = 'grit';
      P.tx = 0.4 * low; P.tw = 0;
      P.ear = -0.45 * low;
      const reach = smooth(seg(u, 0.3, 0.42)) * (1 - smooth(seg(u, 0.5, 0.75)));
      P.lf = -0.6 * reach;
      P.lh = 0.38 * Math.sin(PI * seg(u, 0.3, 0.52)); // 뒷발은 땅을 밀어 차되 수평으로 뻗지 않음
      P.kf = 0.35 * low * (1 - pounce) + 0.5 * Math.sin(PI * seg(u, 0.3, 0.42));
      P.kh = 0.45 * low * (1 - pounce);
      if (once('bite', 0.47)) biteFx();
      return true;
    }
    if (state === 'dash') {
      // 앞발로 땅을 긁으며 몸을 한껏 낮춤(0~1.0) → 쏜살같이 달림(1.0~1.6) → 미끄러지며 멈춤(1.6~2.2)
      const crouch = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 0.95, 1.05)));
      const run = smooth(seg(u, 0.98, 1.06)) * (1 - smooth(seg(u, 1.55, 1.68)));
      const skid = u >= 1.6 ? 1 - seg(u, 1.6, 2.2) : 0;
      if (run > 0.01) stepPh += dt * 4.5;
      P.gait = run; P.run = 1; P.ramp = 0.85;
      const ph = stepPh * PI * 2;
      P.y = Math.max(0, Math.sin(ph - 0.5)) * 0.012 * run * BIG;
      P.sy *= 1 - 0.14 * crouch;
      P.rx = 0.12 * crouch + Math.sin(ph + 0.6) * 0.08 * run - 0.12 * skid;
      P.hx = 0.25 * crouch + 0.15 * run;
      // 땅 긁기: 앞발 하나씩 번갈아 뒤로 긁음 · 미끄러질 땐 앞발을 앞으로 버팀
      const scrape = crouch * Math.max(0, Math.sin(u * 14));
      P.lf = 0.35 * scrape - 0.35 * skid;
      P.kf = 0.5 * scrape + 0.3 * crouch;
      P.kh = 0.4 * crouch;
      P.lh = 0.25 * skid;
      P.tx = 0.6 * Math.max(crouch, run);
      P.ear = -0.45 * Math.max(crouch, run);
      P.eyes = 'angry'; P.mouth = 'grit'; P.jaw = run;
      // 땅 긁기: 앞발 뒤로 흙덩이 · 출발: 뒷발에서 충격파와 흙덩이 · 질주: 속도선 · 멈춤: 앞발 앞으로 흙이 밀려 튐
      const back = C.forward().multiplyScalar(-1);
      if (once('scrape1', 0.3) || once('scrape2', 0.7)) for (const p of paws()) clods(p, back, 2, 0.3);
      if (once('go', 1.0)) { const hp = C.at(core, 0, 0, -0.05); shock(hp, 0.09); clods(hp, back, 6, 0.45); }
      if (run > 0.3 && once(`st${Math.floor(u * 30)}`, u)) streak();
      if (u >= 1.6 && u < 1.95 && once(`sk${Math.floor(u * 12)}`, u)) for (const p of paws()) clods(p, C.forward(), 1, 0.4, 0.45); // 낮게 밀려 튐
      return true;
    }
    if (state === 'howl') {
      // 앉아서 고개를 한껏 쳐들고 아우우우~ (1.2초에 늑대를 부름) → 일어나 부르르
      P.sit = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, 2.0, 2.3)));
      const up = smooth(seg(u, 0.4, 0.7)) * (1 - smooth(seg(u, 1.8, 2.05)));
      P.hx = -1.25 * up;
      P.ear = 0.8 * up; // 고개를 젖혀도 귀가 뒤로 눕지 않고 위로 쫑긋
      P.jaw = up;
      if (u > 0.7 && u < 1.8) { P.mouth = 'o'; P.eyes = 'closed'; P.hx += Math.sin(u * 30) * 0.02; }
      if (once('n1', 0.8) || once('n2', 1.1) || once('n3', 1.4)) C.drift(noteGeo, NOTE, C.at(head, 0, 0.04, 0.03), { life: 1.6, size: 1.3, v: new THREE.Vector3((Math.random() - 0.5) * 0.04, 0.09, 0) });
      if (u >= 2.2) { const w = wobble(u - 2.2, 5, 30); P.rz = 0.08 * w; P.sxz *= 1 + 0.04 * w; }
      P.tw *= 1 - P.sit;
      return true;
    }
    if (state === 'tail') {
      // 몸을 웅크렸다가(0~0.55) 빙글 한 바퀴 돌며 꼬리를 뒤로 쭉 뻗어 휘두름(0.55~1.05, 0.9초에 닿음) → 멈춰 노려봄
      const crouch = smooth(seg(u, 0, 0.5));
      const spin = smooth(seg(u, 0.55, 1.1));
      const out = Math.sin(spin * PI);
      P.ry = -spin * PI * 2;
      P.sy *= 1 - 0.1 * crouch * (1 - spin);
      P.tx = 1.35 * out + 0.2 * crouch * (1 - spin); // 꼬리를 뒤로 수평에 가깝게 뻗음
      P.tw = 0;
      P.tyw = -0.5 * out; // 돌아가는 반대쪽으로 휘어 끌림
      P.kf = 0.3 * crouch * (1 - out); P.kh = 0.4 * crouch * (1 - out);
      // 도는 동안 발을 종종 옮김
      if (u > 0.55 && u < 1.1) { stepPh += dt * 4; P.gait = 0.6 * out; }
      P.eyes = 'angry'; P.mouth = 'grit';
      P.ear = -0.4 * crouch;
      if (once('swoosh', 0.78)) swoosh();
      if (once('swoosh2', 0.9)) shock(C.at(core, 0, 0, 0), 0.12, 0.4);
      return true;
    }
    if (state === 'phase') {
      // 앞발을 들어 땅을 쾅쾅(0.5·1.0) → 갈기를 곤두세우고 으르렁
      const rear = Math.sin(seg(u, 0.1, 0.5) * PI) + Math.sin(seg(u, 0.6, 1.0) * PI);
      P.rx = -0.35 * rear;
      P.y = 0.01 * rear * BIG;
      P.hx = -0.3 * rear;
      P.lf = -0.5 * rear; P.kf = 0.9 * rear; // 들린 앞발은 앞으로 접어 올림
      P.lh = 0.3 * rear; // 뒷발은 버팀
      P.jaw = 1;
      P.ear = -0.45;
      P.anger = 1; P.red = 0.6;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5) || once('s2', 1.0)) { const c = C.at(core, 0, 0, 0.045); shock(c, 0.1); cracks(c, 6, 0.04); for (let i = 0; i < 6; i++) { const r = (i / 6) * PI * 2 + Math.random(); clods(c, V3(Math.cos(r), 0, Math.sin(r)), 1, 0.3, 0.65); } } // 쾅: 충격파 · 땅 갈라짐 · 흙덩이가 사방으로
      if (u > 1.0) { const w = wobble(u - 1.0, 4, 28); P.sxz *= 1 + 0.05 * w; P.sy *= 1 + 0.06 * w; }
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.tx = 0.5; P.jaw = 0.5; P.ear = state === 'angry' ? -0.35 : 0.1; }
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx + 0.38 * P.sit, P.hy, 0); // 앉으면 몸이 뒤로 기우니 고개는 앞으로 숙여 앞을 본다
    jaw.rotation.x = 0.4 * P.jaw;
    core.rotation.x += -SIT_TILT * P.sit;
    body.position.y -= 0.03 * BIG * P.down; // 엎드리면 배를 땅에 붙임
    if (!P.sit && !P.limp && !P.down) body.position.y += 0.03 * BIG * Math.abs(Math.sin(P.rx)); // 몸을 기울이면 발 한쪽이 파묻히니 들어 올림
    // 꼬리: + 가 뒤로 들림 · 앉으면 뒤로 땅에 눕힘 · 엎드리면 땅에 누워 옆으로 감김 · 쓰러지면 축 처짐
    tail.rotation.set(P.tx + 0.9 * P.sit + 1.1 * P.down - 0.2 * P.limp, P.tyw * 1.3, P.tw);
    for (const { g, s } of ears) g.rotation.set(P.ear, 0, s * (0.08 + 0.25 * P.limp));
    for (const { g, i, knee, paw, y0, front, diag } of legs) {
      let a = 0, lift = 0, kick = 0, fold = 0;
      if (P.gait > 0.001) {
        const ph = P.step * PI * 2 + lerp(diag * PI, (front ? 0 : PI * 0.75) + (i % 2) * 0.35, P.run);
        const amp = lerp(P.wamp ?? 0.36, P.ramp, P.run) * P.gait, up = lerp(0.009, 0.012, P.run) * P.gait;
        const back = front ? 0.12 : 0.22;
        a = Math.sin(ph) * amp + back * amp * Math.max(0, Math.sin(ph));
        const sw = (((ph - PI / 2) % (PI * 2)) + PI * 2) % (PI * 2) / PI;
        const swing = sw < 1 ? Math.sin(PI * Math.pow(sw, front ? 0.85 : 1.15)) : 0; // 뒷다리는 다리가 몸 밑으로 올 때 가장 많이 접음
        fold = swing * lerp(front ? 0.7 : 0.6, front ? 1.25 : 1.1, P.run) * P.gait; // 뒷다리는 덜 접어 아랫다리가 뒤로 눕지 않게
        lift = up * Math.sin(PI * Math.min(1, sw)) * (sw < 1 ? 1 : 0); // 발을 뗄 때 땅에서 분명히 떠오름
        if (!front) fold = Math.min(fold, Math.max(0.15, 0.85 - a)); // 뒷다리 아랫동이 뒤로 눕듯 끌리지 않게
        kick = sw > 1.75 ? Math.sin(PI * (sw - 1.75) / 0.25) * P.gait : 0;
      }
      a += front ? P.lf : P.lh;
      const tuck = P.gait > 0.5 ? 0 : THREE.MathUtils.clamp(P.y / (0.02 * BIG), 0, 1) * (1 - P.limp) * (1 - P.sit);
      fold += front ? P.kf + 0.9 * tuck : P.kh + 0.6 * tuck;
      // 엎드림: 앞다리는 가슴 밑으로 접어 넣어 발을 안으로 모으고, 뒷다리는 배 밑으로 접어 넣음
      a += P.down * (front ? -0.55 : 1.25);
      fold += P.down * (front ? 1.85 : -1.6);
      g.rotation.x = a + (front ? SIT_TILT * P.sit : -1.2 * P.sit);
      g.rotation.z = (i % 2 ? -1 : 1) * (0.4 * P.limp + (front ? -0.2 : 0.12) * P.down); // 엎드리면 앞발은 안쪽으로 모음
      g.position.y = y0 - LEG_R * (1 - Math.cos(a)) * (1 - P.down) + lift + 0.0135 * Math.sin(0.7 * Math.max(0, kick)); // 발끝을 세우면 뒤꿈치가 들려 발가락·발톱이 땅에 박히지 않게
      knee.rotation.x = fold;
      paw.rotation.x = -(a + fold) * (1 - P.limp) * (1 - P.down) * (1 - 0.55 * Math.min(1, Math.abs(fold))) + 0.7 * kick - (front ? 0.9 : 0) * P.down; // 접어 넣은 앞발은 발등이 아래로 가게 눕힘
    }
  };

  core.scale.setScalar(BIG);
  C.api.setSpeed = (v) => { speed = v; };
  return C.api;
}
