// 엄마곰: 깊은 숲 던전 '엄마곰의 굴'의 보스 (Lv30~45). 애기곰보다 훨씬 크고 느리지만 한 대가 아프다.
// 애기곰(aegom.js)과 한 식구로 보이는 얼굴: 넓고 동그란 머리 · 크림색 둥근 주둥이 · 살구색 귓속 · 발톱 셋. 털은 애기곰보다 짙은 밤색
// 네 발로 선 묵직한 몸: 목덜미를 두른 복슬한 갈기 · 굵고 짧은 다리 · 짙은 앞발과 큰 발톱 · 가슴의 크림색 반달 무늬(일어서면 드러남) · 귀 옆 분홍 꽃(보상 상자 위의 꽃)
// 동작: 잠(엎드려 앞발에 턱을 괴고 쿨쿨) · 깨어남(일어나 고개를 털고 뒷발로 우뚝) · 걷기(어깨를 출렁이며 어슬렁) · 앞발 치기
//   · 앞발 내려찍기(뒷발로 일어섰다가 쾅) · 포효 · 도토리 비(앞발로 땅을 쿵쿵) · 애기곰 부르기(굴 쪽을 보고 부름) · 분노 · 땅울림 세 겹
// 싸움(언제 무엇을 하는지·바닥 예고)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
// forestboss.js 와 함께 쓰는 동작 이름: bite(앞발 치기) · spray(앞발 내려찍기: 앞쪽 부채꼴) · splat(도토리 비) · roar(포효) · call(부르기)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { weld } from '../weld.js';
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

const H = 0.056; // 다리를 흔드는 축(어깨·엉덩이)의 높이 = 다리 길이
const YK = -0.027; // 무릎(앞다리는 손목 위, 뒷다리는 뒤꿈치 위) 높이 (다리 축 기준)
const FRONT_Z = 0.036, HIND_Z = -0.062; // 앞다리·뒷다리 자리
const HEAD_Y = 0.128, HEAD_Z = 0.1; // 머리 자리
const TOP = 0.185;
// 털색: 몸(밤색, 부산물 '엄마곰의 털'과 같은 색) · 갈기 끝(밝은 털) · 발(짙은 밤색) · 주둥이·반달 무늬(크림색)
const K = { body: '#7a4a2b', tip: '#a4744b', dark: '#4a2b19', cream: '#f0d8b0' };

// ground(x, z): 땅 높이 (둥근 지평선·언덕 위에서 발자국·먼지가 땅에 붙게). 안 주면 평평한 땅
export function createEomgom({ fxParent = null, onDone = null, outlineScale = 1, ground = null } = {}) {
  const C = createCritter({ name: '엄마곰', motions: EOMGOM_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 }); // 발바닥이 땅에 딱 닿게
  const { body, core, add, mat, hooks } = C;
  const FUR = mat(K.body, 0.9);
  const DARK = mat(K.dark, 0.9);
  const CREAM = mat(K.cream, 0.9);
  const NOSE = mat('#2e1d17', 0.5);
  const EAR_IN = mat('#e0a77c', 0.9);
  const CLAW = mat('#fff3dc', 0.55);
  const MOUTH_IN = mat('#6e2f2c', 0.9);
  const TONGUE = mat('#d9777a', 0.8);
  const PETAL = mat('#ff9ab0', 0.8);
  const PISTIL = mat('#ffd35a', 0.8);
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 꼭짓점마다 털색을 칠한 재질
  const sph = (r, w = 22, h = 16) => new THREE.SphereGeometry(r, w, h);
  const sstep = (a, b, x) => (a < b ? THREE.MathUtils.smoothstep(x, a, b) : 1 - THREE.MathUtils.smoothstep(x, b, a)); // a 에서 0, b 에서 1 (a 가 더 커도 됨)
  const gs = (z, c, w) => Math.exp(-(((z - c) / w) ** 2));
  const cB = new THREE.Color(K.body), cT = new THREE.Color(K.tip), cD = new THREE.Color(K.dark);
  // 꼭짓점을 옮기고(shape) 색을 칠함(colorAt). 공 이음새 꼭짓점을 합쳐 명암에 세로 금이 가지 않게
  const sculpt = (src, shape, colorAt, noLine = null) => {
    src.deleteAttribute('uv'); src.deleteAttribute('normal');
    const p0 = src.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p0.count; i++) { shape(v.fromBufferAttribute(p0, i)); p0.setXYZ(i, v.x, v.y, v.z); }
    const geo = weld(src), p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { colorAt(c, p.getX(i), p.getY(i), p.getZ(i)); col.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (noLine) geo.setAttribute('noLine', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => noLine(p.getY(i), p.getZ(i))), 1));
    geo.computeVertexNormals();
    return geo;
  };

  // ── 몸통: 공 하나를 윗선·아랫선·너비 곡선에 맞춰 빚음. 엉덩이가 둥글고 어깨가 높음 ──
  const BACK = -0.102, FRONT = 0.08;
  const yTop = (z) => 0.124 + 0.018 * gs(z, 0.02, 0.045) + 0.007 * gs(z, -0.058, 0.035);
  const yBot = (z) => 0.034 - 0.005 * gs(z, -0.012, 0.04) + 0.014 * sstep(0.05, FRONT, z);
  const wid = (z) => 0.055 + 0.011 * gs(z, -0.06, 0.038) + 0.007 * gs(z, 0.028, 0.036);
  add(sculpt(sph(1, 48, 34).rotateX(PI / 2), (v) => { // 극이 앞뒤로 (끝이 둥글게)
    const Z = lerp(BACK, FRONT, (v.z + 1) / 2), top = yTop(Z), bot = yBot(Z);
    v.set(v.x * wid(Z), (top + bot) / 2 + v.y * (top - bot) / 2, Z);
  }, (c, x, y, z) => {
    c.copy(cB).lerp(cT, 0.35 * sstep(yTop(z) - 0.03, yTop(z), y)).lerp(cD, 0.45 * sstep(yBot(z) + 0.022, yBot(z) + 0.004, y)); // 등은 햇볕에 바래고 배는 짙음
  }), PAINT, core, '몸');

  // 갈기: 목덜미에서 가슴까지 두른 털 목도리. 뒤쪽 가장자리가 뾰족뾰족한 털 갈래로 어깨를 덮음
  const RUFF = { parent: core, c: [0, 0.09, 0.046], r: [0.068, 0.061, 0.042] };
  const lock = (x, y) => (1 - Math.abs(Math.sin(Math.atan2(x, y) * 5.5))) ** 0.75; // 갈래 끝 1 · 사이 0
  add(sculpt(sph(1, 88, 26).rotateX(PI / 2), (v) => {
    if (v.z < 0) { const f = (1 - (-v.z) ** 5) ** 0.2 / Math.max(1e-4, Math.sqrt(1 - v.z * v.z)); if (v.z > -0.9999) { v.x *= f; v.y *= f; } } // 뒤쪽은 두툼하게 뻗다 끝에서 뚝 떨어짐 (얇게 스며들면 가장자리 선이 등에서 끊겼다)
    v.multiply(new THREE.Vector3(...RUFF.r));
    const back = sstep(0.006, -0.03, v.z), up = sstep(-0.045, -0.015, v.y), k = lock(v.x, v.y) * up; // 배 쪽은 갈래 없이 (앞다리 뒤로 털 조각이 삐져나왔다)
    v.z = v.z * (1 - 0.35 * back * (1 - up)) - 0.026 * back * k;
    v.x *= 1 + 0.08 * back * k; v.y *= 1 + 0.03 * back * k - (v.y > 0 ? 0.06 * back : 0.05 * back * (1 - up)); // 등에서는 낮게 (높으면 옆모습이 계단처럼 각졌다)
    v.set(v.x + RUFF.c[0], v.y + RUFF.c[1], v.z + RUFF.c[2]);
  }, (c, x, y, z) => c.copy(cB).lerp(cT, 0.6 * sstep(RUFF.c[2] - 0.006, RUFF.c[2] - 0.04, z))), PAINT, core, '갈기');
  // 가슴의 반달 무늬: 갈기 앞면을 따라 휜 크림색 띠 (가운데 굵고 양끝 가늘게, 아래 가장자리는 털처럼 삐죽)
  {
    const N = 48, M = 5, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * 2 - 1, x = 0.046 * u, yc = RUFF.c[1] - 0.036 + 0.03 * u * u;
      const up = 0.0075 * (1 - u * u) ** 0.6, dn = up * (1 + 0.45 * Math.abs(Math.cos(u * PI * 3.5)));
      for (let j = 0; j <= M; j++) {
        const y = lerp(yc + up, yc - dn, j / M), { p } = C.onShape(RUFF, x, y, 0.0009);
        pos.push(p.x, p.y, p.z);
        if (i < N && j < M) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = add(geo, CREAM, core, '반달무늬');
    m.userData.noOutline = true; m.castShadow = false;
  }

  // ── 다리 넷: 굵고 짧은 다리. 무릎에서 둘로 나눠 걸을 때 아랫다리를 접었다 폄 · 넓적한 발에 큰 발톱 셋 ──
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const front = sz > 0;
    const g = new THREE.Group();
    g.position.set(sx * (front ? 0.038 : 0.036), H, front ? FRONT_Z : HIND_Z);
    core.add(g);
    // 다리 굵기 (반지름, 높이) 를 매끈하게 이음: 앞다리는 굵은 기둥 · 뒷다리는 허벅지가 큼
    const curve = new THREE.CatmullRomCurve3((front
      ? [[0.0165, -0.056], [0.0208, -0.044], [0.0235, YK], [0.0262, -0.01], [0.0268, 0.006], [0.021, 0.021], [0.0001, 0.029]]
      : [[0.015, -0.056], [0.0188, -0.044], [0.0222, YK], [0.028, -0.01], [0.0292, 0.006], [0.022, 0.022], [0.0001, 0.03]]
    ).map(([r, y]) => new THREE.Vector3(r, y, 0)));
    const pts = curve.getPoints(18).map((q) => new THREE.Vector2(Math.max(0.0001, q.x), q.y));
    const kn = pts.reduce((a, b) => (Math.abs(b.y - YK) < Math.abs(a.y - YK) ? b : a)), rk = kn.x, yk = kn.y;
    const legColor = (y0) => (c, x, y) => c.copy(cB).lerp(cD, sstep(-0.026, -0.05, y + y0)); // 발목으로 내려갈수록 짙은 밤색
    // 무릎 속에 숨는 둥근 끝(cap)은 다리 결을 따라 조금 더 뻗은 뒤 오므리고 윤곽선을 지움 (다리 가운데에 가로 금이 가지 않게)
    const upper = [[0.0001, yk - rk * 0.6], [rk * 0.6, yk - rk * 0.45], [rk * 0.96, yk - 0.004]].map(([r, y]) => new THREE.Vector2(r, y)).concat(pts.filter((q) => q.y >= yk));
    const lower = [new THREE.Vector2(0.0001, -0.056)].concat(pts.filter((q) => q.y <= yk), [[rk * 1.02, yk + 0.004], [rk * 0.6, yk + rk * 0.45], [0.0001, yk + rk * 0.6]].map(([r, y]) => new THREE.Vector2(r, y)));
    add(sculpt(new THREE.LatheGeometry(upper, 22), () => {}, legColor(0), (y) => (y < yk - 0.001 ? 1 : 0)), PAINT, g, '다리');
    const knee = new THREE.Group();
    knee.position.set(0, YK, 0);
    g.add(knee);
    add(sculpt(new THREE.LatheGeometry(lower, 22).translate(0, -YK, 0), () => {}, legColor(YK), (y) => (y + YK > yk + 0.001 ? 1 : 0)), PAINT, knee, '아랫다리');
    // 발: 바닥이 평평하고 발가락 셋이 앞으로 도톰 (뒷발은 앞뒤로 김)
    const PA = front ? 0.0265 : 0.024, PB = 0.0135, PC = front ? 0.0265 : 0.028;
    const paw = add(sculpt(sph(1, 30, 16).scale(PA, PB, PC), (v) => {
      const t = v.x / PA, toe = Math.abs(Math.cos(1.5 * PI * t)) ** 0.7, f = sstep(0.1, 0.7, v.z / PC);
      v.z += 0.0045 * f * toe;
      v.y = Math.max(v.y, -PB * 0.55) + 0.0016 * f * toe * sstep(0, 0.004, v.y);
    }, (c) => c.copy(cD)), PAINT, knee, '발');
    const ankle = H + YK - PB * 0.55, toeZ = front ? 0.005 : 0.009; // 무릎에서 발목까지 · 발이 앞으로 나온 만큼
    paw.position.set(0, -ankle, toeZ);
    // 발톱: 발가락 끝에서 앞으로 나와 아래로 굽음 (앞발톱이 훨씬 큼)
    const CL = front ? 0.017 : 0.01, CR = front ? 0.0044 : 0.0034;
    add(mergeGeometries([-1, 0, 1].map((j) => {
      const x = j * PA * 0.6, zf = PC * Math.sqrt(1 - (x / PA) ** 2);
      const cv = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, k) => { const a = (k / 5) * 1.15; return new THREE.Vector3(x + j * 0.002 * (k / 5), 0.0015 - CL * 0.5 * (1 - Math.cos(a)), zf - 0.001 + CL * 0.8 * Math.sin(a)); }));
      const geo = new THREE.TubeGeometry(cv, 10, 1, 9), tp = geo.attributes.position, q = new THREE.Vector3();
      for (let a = 0; a <= 10; a++) {
        const tt = a / 10, ctr = cv.getPointAt(tt), r = CR * (1 - tt) ** 0.7 + 0.0002;
        for (let b = 0; b <= 9; b++) { const n = a * 10 + b; q.fromBufferAttribute(tp, n).sub(ctr).multiplyScalar(r).add(ctr); tp.setXYZ(n, q.x, q.y, q.z); }
      }
      geo.computeVertexNormals();
      return geo;
    })), CLAW, paw, '발톱', 0.0011);
    // 앞발바닥 살: 뒷발로 일어서면 보임 (애기곰과 같은 살구색)
    if (front) {
      const pads = [[0, -0.004, 0.0135, 0.0095], [-0.6, 0.0135, 0.0048, 0.0048], [0, 0.0165, 0.005, 0.005], [0.6, 0.0135, 0.0048, 0.0048]];
      add(mergeGeometries(pads.map(([t, z, a, b]) => sph(1, 14, 5).scale(a, 0.0008, b).translate(t * PA, -PB * 0.55 + 0.0005, z))), EAR_IN, paw, '발바닥살', 0);
    }
    return { g, sx, front, knee, paw, ankle, toeZ, sole: PB * 0.55 };
  });

  // ── 머리: 몸만큼 넓고 동그란 머리에 볼털이 삐죽 · 애기곰과 같은 둥근 주둥이 ──
  const head = new THREE.Group();
  head.position.set(0, HEAD_Y, HEAD_Z);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.004, 0], r: [0.053, 0.045, 0.044] };
  add(sculpt(sph(1, 48, 46).scale(...HEAD.r), (v) => {
    const side = sstep(0.62, 0.95, Math.abs(v.x) / HEAD.r[0]), low = Math.max(0, -v.y / HEAD.r[1]);
    const tuft = side * sstep(0.012, 0.002, v.y) * sstep(-0.036, -0.02, v.y) * (1 - Math.abs(Math.sin((v.y + 0.012) * 190))); // 볼털 갈래 (가운데가 가장 김)
    v.x *= 1 + 0.07 * Math.sin(PI * Math.min(1, low * 1.1)) + 0.17 * tuft; // 볼이 두툼
    v.y -= 0.005 * tuft;
    v.add(new THREE.Vector3(...HEAD.c));
  }, (c, x, y, z) => {
    const brow = gs(Math.abs(x), 0.0205, 0.0055) * gs(y, 0.0275, 0.0034) * sstep(0, 0.012, z); // 눈썹 자리의 밝은 점 둘 (순한 엄마 얼굴)
    c.copy(cB).lerp(cT, Math.max(0.95 * brow, 0.55 * sstep(0.05, 0.062, Math.abs(x))));
  }), PAINT, head, '머리');
  const MUZ = { parent: head, c: [0, -0.013, 0.033], r: [0.03, 0.021, 0.027] };
  add(sph(1, 30, 20).scale(...MUZ.r).translate(...MUZ.c), CREAM, head, '주둥이');
  const nose = add(sph(1, 24, 16).scale(0.0125, 0.0085, 0.008), NOSE, head, '코', 0.0008);
  nose.position.set(0, -0.0025, 0.0565);
  nose.rotation.x = -0.3;
  // 아래턱: 다물면 주둥이 밑에 숨고, 벌리면 내려가며 입속·혀·송곳니가 보임
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.023, 0.018);
  head.add(jaw);
  add(sph(1, 24, 16).scale(0.0215, 0.0085, 0.019).translate(0, -0.0015, 0.013), CREAM, jaw, '아래턱');
  const inside = [
    add(sph(1, 20, 12).scale(0.0185, 0.0095, 0.0165).translate(0, 0.0015, 0.012), MOUTH_IN, jaw, '입속', 0),
    add(sph(1, 16, 10).scale(0.011, 0.004, 0.0125).translate(0, 0.0085, 0.0155), TONGUE, jaw, '혀', 0),
  ];
  for (const s of [-1, 1]) {
    const f = add(new THREE.ConeGeometry(0.0036, 0.011, 10).rotateX(PI), CLAW, head, '송곳니', 0.0008);
    f.position.set(s * 0.0135, -0.031, 0.047);
    inside.push(f);
  }
  // 귀: 크고 동그란 귀 (살구색 귓속)
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.039, 0.038, -0.006);
    g.rotation.z = -s * 0.5;
    head.add(g);
    add(sph(1, 24, 18).scale(0.0175, 0.0175, 0.0095), FUR, g, '귀');
    add(sph(1, 20, 12).scale(0.0108, 0.0108, 0.004).translate(0, 0.0006, 0.0072), EAR_IN, g, '귀속', 0);
    return g;
  });
  // 정수리 털 세 가닥
  add(mergeGeometries([-1, 0, 1].map((j) => sph(1, 14, 12).scale(0.0055, j ? 0.011 : 0.014, 0.0055)
    .rotateZ(-j * 0.6).rotateX(0.45).translate(j * 0.0075, j ? 0.049 : 0.051, 0.008))), FUR, head, '정수리털');
  // 귀 옆 분홍 꽃 (보상 상자 위의 꽃과 같은 꽃)
  const flower = new THREE.Group();
  {
    const { p, n } = C.onShape(HEAD, 0.033, 0.035, 0.0045);
    n.lerp(new THREE.Vector3(0.2, 0.15, 1), 0.55).normalize(); // 정면에서도 꽃 모양이 보이게 앞으로 조금 돌림
    flower.position.copy(p);
    flower.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    head.add(flower);
    add(mergeGeometries([0, 1, 2, 3, 4].map((i) => { const a = i * PI * 0.4; return sph(1, 12, 7).scale(0.0068, 0.0068, 0.003).translate(Math.sin(a) * 0.0084, Math.cos(a) * 0.0084, 0); })), PETAL, flower, '꽃잎', 0.0012);
    add(sph(1, 14, 10).scale(0.0052, 0.0052, 0.004).translate(0, 0, 0.002), PISTIL, flower, '꽃술', 0.0008);
  }
  C.makeFace(HEAD, { eye: 0.035, gap: 0.0225, y: 0.0115, mouthShape: MUZ, mouthY: -0.0185, mouthW: 0.031, mouth: 'snout' });
  const lips = head.children.find((o) => o.name === '입');
  core.traverse((o) => { if (o.name === '눈') { o.material.roughness = 1; o.material.metalness = 0; } }); // 눈 그림이 번들거리면 한쪽 눈이 회색으로 흐려 보였다

  // 꼬리: 엉덩이 끝에 동그랗게
  //   위쪽 윤곽선은 지워 엉덩이에서 이어져 나온 털처럼 (선이 한 바퀴 돌면 뒤에서 단추 같았다)
  add(sculpt(sph(1, 24, 18).scale(0.0135, 0.0135, 0.0145), (v) => {
    const low = Math.max(0, -v.y / 0.0135);
    v.x *= 1 - 0.3 * low; v.y -= 0.005 * low * low; v.z -= 0.003 * low; // 아래로 갈수록 뾰족한 털 뭉치
    v.y += 0.098; v.z -= 0.101;
  }, (c, x, y) => c.copy(cB).lerp(cT, 0.6 * sstep(0.094, 0.082, y)), (y, z) => sstep(0.096, 0.104, y) * sstep(-0.107, -0.102, z)), PAINT, core, '꼬리');

  hooks.lie = 0.06;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.14, 0.1];
  hooks.bangX = 0.06;
  hooks.angerX = -0.06;
  hooks.breath = 1.6;
  const furBit = new THREE.ConeGeometry(0.0055, 0.018, 6).translate(0, 0.004, 0); // 끝이 뾰족한 털 뭉치
  hooks.hitFx = () => { C.chips(furBit, [FUR, DARK], core, 0.1, 5); scatter(LEAVES, C.at(core, 0, 0.12, 0.03), 2, 0.2); };
  hooks.dieFx = () => { C.chips(furBit, [FUR, DARK, CREAM], core, 0.09, 8); scatter([PETAL_GEO, ...LEAVES], C.at(core, 0, 0.08, 0), 12, 0.28); };
  const bubble = add(sph(0.011, 14, 10).translate(0, 0, 0.011), new THREE.MeshStandardMaterial({ color: '#c4e6ff', emissive: '#5f8fb0', emissiveIntensity: 0.5, roughness: 0.2, transparent: true, opacity: 0.75 }), head, '콧방울'); // 잘 때 숨 따라 부풂
  bubble.position.copy(nose.position).add(new THREE.Vector3(0.006, -0.002, 0.005));
  bubble.rotation.y = 0.5;
  bubble.castShadow = false; bubble.visible = false;

  // ── 공격 효과: 숲에 사는 엄마곰답게 — 땅에 찍히는 커다란 곰 발바닥 · 갈라진 흙 · 흙먼지 · 흩날리는 나뭇잎 · 귀 옆 꽃의 꽃잎 · 크림색 발톱 자국 ──
  // 납작한 그림(발바닥·금·고리·발톱)은 빛을 안 받고, 잎·먼지는 숲의 빛을 받는다 (어두운 굴에서 혼자 빛나지 않게)
  const fxs = [];
  const FK = () => (fxParent ? C.root.scale.x : 1); // 게임 속 크기 배율
  const GROUND = (x, z) => (fxParent ? ground?.(x, z) ?? C.root.position.y : 0);
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const INK = '#4a2b1a';
  // [도형, 색, z] 들을 차례로 겹쳐 칠한 납작한 그림 하나로
  const flat = (list, seg = 12) => mergeGeometries(list.map(([shape, color, z = 0]) => {
    const g = new THREE.ShapeGeometry(shape, seg).translate(0, 0, z), c = new THREE.Color(color), n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => c.toArray()[i % 3]), 3));
    return g;
  }));
  const oval = (x, y, rx, ry, rot = 0) => new THREE.Shape().absellipse(x, y, rx, ry, 0, PI * 2, false, rot);
  const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  // 가장자리가 들쭉날쭉한 고리: edge(각도) 0~1 만큼 바깥으로 튀어나옴
  const ring = (inner, outer, amp, edge, n = 168) => {
    const at = (rad, k) => Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2, q = rad + k * edge(a); return [Math.cos(a) * q, Math.sin(a) * q]; });
    const o = poly(at(outer, amp)); o.holes.push(poly(at(inner, amp * 0.5))); return o;
  };
  const scallop = (n) => (a) => Math.abs(Math.sin(a * n / 2));

  const CLOD = new THREE.DodecahedronGeometry(0.0048, 0); // 흙덩이
  const CLOD_M = [mat('#6b5442', 1), mat('#8a6d52', 1), mat('#4f6b3a', 1)];
  // 곰 발바닥 자국 (앞 = +z, 너비 약 1): 눌린 흙 둘레 + 짙은 발바닥 · 발가락 셋 · 발톱 셋
  const PRINT = (() => {
    const pads = [[0, -0.22, 0.4, 0.31, 0], [-0.36, 0.2, 0.13, 0.17, 0.35], [0, 0.31, 0.14, 0.18, 0], [0.36, 0.2, 0.13, 0.17, -0.35]];
    const claws = [[-0.46, 0.44, -0.24], [0, 0.56, 0], [0.46, 0.44, 0.24]].map(([x, y, dx]) => poly([[x - 0.05, y], [x + 0.05, y], [x + dx * 0.5, y + 0.2]]));
    return flat([...pads.map(([x, y, a, b, q]) => [oval(x, y, a + 0.06, b + 0.06, q), '#b08a5e']), ...pads.map((p) => [oval(...p), '#26160c']), ...claws.map((c) => [c, '#26160c'])]).rotateX(PI / 2);
  })();
  // 땅 갈라짐: 끝으로 갈수록 가늘어지는 꺾인 금 아홉 줄 (길이 1)
  const CRACK = flat(Array.from({ length: 9 }, (_, i) => {
    const a = ((i + rnd(-0.25, 0.25)) / 9) * PI * 2, L = i % 2 ? 0.72 : 1, l = [], q = [];
    for (let j = 0; j <= 5; j++) {
      const d = lerp(0.3, L, j / 5), side = (j % 2 ? 1 : -1) * 0.035 * (j < 5 ? 1 : 0), w = 0.026 * (1 - j / 5) + 0.001;
      const p = (o) => [Math.cos(a) * d - Math.sin(a) * o, Math.sin(a) * d + Math.cos(a) * o];
      l.push(p(side + w)); q.unshift(p(side - w));
    }
    return [poly([...l, ...q]), '#26160c'];
  })).rotateX(PI / 2);
  const SHOCK = flat([[ring(0.86, 0.93, 0.07, scallop(18)), '#f7e6c4']], 1).rotateX(PI / 2); // 몽글몽글한 땅 충격파 (반지름 1)
  // 포효: 입 둘레로 뻗치는 굵은 외침 줄 열둘 (길고 짧은 것 번갈아). 앞으로 벌어지는 깔때기꼴이라 옆에서도 보임
  const WAVE = mergeGeometries(Array.from({ length: 12 }, (_, i) => {
    const L = i % 2 ? 0.28 : 0.44, w = i % 2 ? 0.055 : 0.075, bar = (k, d) => poly([[0, 0.7 + d * 2], [w * k, 0.7 + L * 0.7], [0, 0.7 + L - d], [-w * k, 0.7 + L * 0.7]]);
    return flat([[bar(1.6, -0.03), INK], [bar(1, 0.02), '#ffd58c', 0.004], [bar(1, 0.02), '#ffd58c', -0.004]], 1).rotateX(0.5).rotateZ((i / 12) * PI * 2);
  }));
  // 부르기: 애기곰을 부르는 하트 고리
  const heart = (k) => new THREE.Shape().moveTo(0, -0.95 * k).bezierCurveTo(-0.5 * k, -0.55 * k, -1.1 * k, -0.05 * k, -0.95 * k, 0.45 * k).bezierCurveTo(-0.8 * k, 0.95 * k, -0.2 * k, 0.95 * k, 0, 0.5 * k)
    .bezierCurveTo(0.2 * k, 0.95 * k, 0.8 * k, 0.95 * k, 0.95 * k, 0.45 * k).bezierCurveTo(1.1 * k, -0.05 * k, 0.5 * k, -0.55 * k, 0, -0.95 * k);
  const heartRing = (a, b) => { const o = heart(b); o.holes.push(heart(a)); return o; };
  const HEART = flat([[heartRing(0.7, 1), INK], [heartRing(0.75, 0.95), '#ff9ab0', 0.002]]);
  // 발톱 자국: 위에서 아래로 긋는 휜 초승달 셋 (길이 1, 위 끝이 0) · 먹선 두른 크림색
  const CLAWS = (() => {
    const cut = (x, L, w, y0) => { const o = new THREE.Shape().moveTo(x, -y0); o.quadraticCurveTo(x + 0.2 + w, -y0 - L * 0.5, x, -y0 - L); o.quadraticCurveTo(x + 0.2 - w, -y0 - L * 0.5, x, -y0); return o; };
    const rows = [[-0.27, 0.8, 0.1], [0, 1, 0], [0.27, 0.8, 0.1]];
    return flat([...rows.map(([x, L, y]) => [cut(x, L, 0.13, y), INK]), ...rows.map(([x, L, y]) => [cut(x, L * 0.9, 0.075, y + L * 0.05), '#fff3dc', 0.002])]).translate(-0.1, 0, 0);
  })();
  // 나뭇잎 · 꽃잎 (길이 1): 앞뒤가 다 보이고 살짝 휨
  const blade = (L, w, top = 0) => new THREE.Shape().moveTo(0, -L / 2).quadraticCurveTo(w, -L * 0.1, 0, L / 2 - top).quadraticCurveTo(-w, -L * 0.1, 0, -L / 2);
  const curl = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.5 * p.getY(i) ** 2 + 0.6 * p.getX(i) ** 2); g.computeVertexNormals(); return g; };
  const LEAVES = [['#6f9a45', '#3f5e2a'], ['#a3a647', '#5f6428'], ['#dd9a3f', '#8a5523']].map(([c, d]) => curl(flat([[blade(1, 0.62), d], ...[1, -1].flatMap((z) => [[blade(0.84, 0.46), c, 0.012 * z], [poly([[-0.018, -0.4], [0.018, -0.4], [0, 0.34]]), d, 0.02 * z]])])));
  const PETAL_GEO = curl(flat([[oval(0, 0.05, 0.36, 0.45), '#ff9ab0'], ...[1, -1].map((z) => [oval(0, -0.2, 0.16, 0.2), '#ffd9e2', 0.012 * z])]));
  const LEAF_M = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true, side: THREE.DoubleSide });
  const DUST = mergeGeometries([[0, 0, 0, 0.012], [0.012, -0.002, 0.003, 0.009], [-0.011, -0.001, -0.003, 0.0095], [0.002, 0.006, -0.007, 0.008], [-0.001, 0.004, 0.009, 0.0085]].map(([x, y, z, q]) => sph(q, 8, 6).translate(x, y, z))); // 뭉게뭉게
  const DUST_M = mat('#dcc7a3', 1), STEAM_M = mat('#fff8ee', 1);

  // 모양마다 하나씩 숨겨 둠: 보스를 만들 때 셰이더·외곽선 껍질까지 함께 준비되고(싸우다 처음 쓸 때 멈칫하지 않게), 보스를 치울 때 함께 내려감
  const FLAT_M = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (const [m, ...geos] of [[FLAT_M, PRINT, CRACK, SHOCK, WAVE, HEART, CLAWS], [LEAF_M, ...LEAVES, PETAL_GEO], [DUST_M, DUST], [CLOD_M[0], CLOD], [FUR, furBit]]) {
    for (const g of geos) { const o = C.add(g, m, C.fx, '준비'); o.visible = false; if (m === LEAF_M) o.userData.noOutline = true; }
  }

  const track = (m, pos, life, upd, own = false, op = 1) => {
    m.castShadow = false;
    m.position.copy(pos);
    m.visible = false; // 크기가 정해지는 다음 장면부터 보임 (안 하면 한 장면 동안 거대한 판이 번쩍였다)
    fxs.push({ m, life, upd, age: 0, op, own });
    return m;
  };
  // 납작한 그림 하나 (점점 옅어지므로 재질을 따로 가짐)
  function spawn(geo, pos, life, upd, opacity = 1) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
    m.userData.noOutline = true; m.renderOrder = 5;
    C.fx.add(m);
    return track(m, pos, life, upd, true, opacity);
  }
  function tickFx(dt) {
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i];
      f.age += dt;
      const r = f.age / f.life;
      if (r >= 1) { C.fx.remove(f.m); if (f.own) f.m.material.dispose(); fxs.splice(i, 1); continue; }
      f.m.visible = r > 0; // age 를 - 로 두면 그만큼 늦게 나타남
      if (r > 0) f.upd(f.m, r, f, dt);
    }
  }
  const fade = (f, r, from = 0.5) => { f.m.material.opacity = f.op * (r < from ? 1 : 1 - (r - from) / (1 - from)); };
  const onGround = (pos, h) => { const c = pos.clone(); c.y = GROUND(c.x, c.z) + h * FK(); return c; };
  // 땅에 눕는 그림: 땅 기울기를 따라 눕힘 (평평하게 두면 큰 발자국의 한쪽이 땅에 묻힘). 둥근 지평선은 보는 사람을 따라 움직이므로 매 장면 맞춘다
  const UP = V3(0, 1, 0), slope = V3(), tilt = new THREE.Quaternion();
  function groundArt(geo, pos, h, yaw, life, upd, opacity) {
    const m = spawn(geo, pos, life, (o, r, f) => {
      upd(o, r, f);
      const { x, z } = o.position, e = 0.1 * FK();
      o.position.y = GROUND(x, z) + h * FK();
      slope.set(GROUND(x - e, z) - GROUND(x + e, z), 2 * e, GROUND(x, z - e) - GROUND(x, z + e)).normalize();
      o.quaternion.setFromAxisAngle(UP, yaw).premultiply(tilt.setFromUnitVectors(UP, slope));
    }, opacity);
    m.renderOrder = 1; // 빨간 예고(2) 아래: 피할 자리를 가리지 않게
    Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); // 땅과 겹쳐 깜빡이지 않게
  }
  function shock(pos, R, life = 0.5) {
    groundArt(SHOCK, pos, 0.0018, 0, life, (m, r, f) => { const e = 1 - (1 - r) ** 3; m.scale.setScalar(FK() * R * (0.25 + 0.75 * e)); f.m.material.opacity = f.op * (1 - r); }, 0.8);
  }
  function clods(pos, n, sp = 0.35) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, s = sp * (0.5 + Math.random() * 0.6);
      C.fall(CLOD, CLOD_M[i % 3], pos.clone().add(V3((Math.random() - 0.5) * 0.03, 0.002, (Math.random() - 0.5) * 0.03).multiplyScalar(FK())), V3(Math.cos(a) * s, 0.35 + Math.random() * 0.35, Math.sin(a) * s), { life: 0.9 + Math.random() * 0.4, spin: 14 });
    }
  }
  // 몽글 먼지 하나: dir 로 밀려 나가다 멈추며 사그라짐
  function puff(pos, dir, size, life, m = DUST_M) {
    const c = pos.clone();
    const o = C.add(DUST, m, C.fx, '먼지');
    o.rotation.y = Math.random() * 6;
    track(o, c, life, (o, r) => {
      o.position.copy(c).addScaledVector(dir, (1 - (1 - r) ** 3) * FK());
      if (m === DUST_M) o.position.y += GROUND(o.position.x, o.position.z) - GROUND(c.x, c.z); // 흙먼지는 땅을 따라
      o.scale.setScalar(FK() * size * Math.sin(Math.min(1, r * 1.15 + 0.12) * PI) + 1e-4);
    });
  }
  function dustRing(pos, n, R, size = 1) { // 땅을 따라 둘레로 밀려 나가는 흙먼지
    const c = onGround(pos, 0.005), off = Math.random() * PI;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * PI * 2, d = V3(Math.cos(a), 0, Math.sin(a));
      puff(c.clone().addScaledVector(d, 0.35 * R * FK()), d.multiplyScalar(0.65 * R * rnd(0.8, 1.15)).setY(0.012 * size), size * rnd(0.75, 1.25), rnd(0.5, 0.75));
    }
  }
  // 나뭇잎·꽃잎 하나: 튀어 올랐다가 살랑살랑 내려앉음. v: 처음 빠르기 (모델 단위/초)
  function flutter(geo, pos, v, { life = 2, size = 0.024, delay = 0 } = {}) {
    const ph = Math.random() * 6, spin = rnd(3, 6);
    const o = C.add(geo, LEAF_M, C.fx, '잎');
    o.userData.noOutline = true;
    o.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    track(o, pos, life, (m, r, f, dt) => {
      const drag = Math.exp(-2.6 * dt), low = GROUND(m.position.x, m.position.z) + 0.003 * FK();
      v.x *= drag; v.z *= drag; v.y = Math.max(v.y - 0.9 * dt, -0.09);
      if (m.position.y > low) {
        const sway = v.y < 0 ? 0.05 * Math.sin(f.age * 5 + ph) : 0;
        m.position.x += (v.x + sway) * FK() * dt; m.position.z += (v.z + sway * 0.6) * FK() * dt;
        m.position.y = Math.max(low, m.position.y + v.y * FK() * dt);
        m.rotation.x += spin * dt; m.rotation.z += spin * 0.5 * dt;
      } else m.rotation.x = -PI / 2; // 땅에 내려앉으면 납작하게
      m.scale.setScalar(FK() * size * Math.min(1, r * 12) * (r > 0.8 ? (1 - r) / 0.2 : 1) + 1e-4);
    });
    fxs[fxs.length - 1].age = -delay;
  }
  function scatter(geos, pos, n, sp, up = 0.3) { // 사방으로 흩날림
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, s = sp * rnd(0.5, 1.2);
      flutter(geos[i % geos.length], pos.clone(), V3(Math.cos(a) * s, up * rnd(0.6, 1.2), Math.sin(a) * s), { life: rnd(1.4, 2.2), size: rnd(0.02, 0.028) });
    }
  }
  const frontPaws = () => legs.filter((l) => l.front).map((l) => C.at(l.paw, 0, 0, 0.01));
  function slam(size = 1) { // 앞발 쾅: 앞에 커다란 곰 발바닥이 쿡 찍히고 · 충격파 · 흙먼지 · 흙덩이 · 나뭇잎 (세게 찍으면 땅이 갈라짐)
    const [a, b] = frontPaws(), c = a.clone().add(b).multiplyScalar(0.5), fw = C.forward(), yaw = Math.atan2(fw.x, fw.z);
    const at = c.clone().addScaledVector(fw, 0.075 * FK());
    const R = 0.15 * size;
    if (size >= 0.9) {
      groundArt(CRACK, at, 0.0012, Math.random() * 6, 1.1, (m, r, f) => { m.scale.setScalar(FK() * R * 1.15 * Math.min(1, 0.45 + r / 0.12)); fade(f, r, 0.55); }, 0.85);
    }
    if (size >= 0.7) groundArt(PRINT, at, 0.0015, yaw, 1.1, (m, r, f) => { m.scale.setScalar(FK() * R * (1 + 0.25 * Math.max(0, 1 - r / 0.08))); fade(f, r, 0.6); }, 0.9);
    shock(at, R * 1.35);
    dustRing(at, Math.round(7 * size + 2), R * 1.2, 0.8 + 0.4 * size);
    clods(c, Math.round(5 * size), 0.35 * size);
    scatter(LEAVES, at, Math.round(4 * size), 0.35 * size, 0.42);
  }
  // 입 앞에서 머리가 향한 쪽으로 퍼지는 소리 고리 (몸이 아니라 머리 방향: 뒤를 보고 부를 땐 뒤로)
  function voice(geo, r0, r1, far) {
    const c = C.at(head, 0, -0.012, 0.07), fw = C.at(head, 0, -0.012, 1.07).sub(c).normalize();
    const o = spawn(geo, c, 0.6, (m, r, f) => {
      const e = 1 - (1 - r) ** 2;
      m.position.copy(c).addScaledVector(fw, far * e * FK());
      m.scale.setScalar(FK() * lerp(r0, r1, e));
      fade(f, r, 0.35);
    }, 0.9);
    o.rotation.set(-Math.asin(fw.y), Math.atan2(fw.x, fw.z), 0, 'YXZ'); // 똑바로 선 채 그쪽을 봄 (하트가 눕지 않게)
    return { c, fw };
  }
  function roarWave() { // 포효: 뾰족한 고리 · 입김에 날려 가는 나뭇잎
    const { c, fw } = voice(WAVE, 0.06, 0.125, 0.02);
    for (let i = 0; i < 4; i++) flutter(LEAVES[i % 3], c.clone().add(V3(rnd(-0.03, 0.03), rnd(-0.02, 0.03), rnd(-0.03, 0.03)).multiplyScalar(FK())), fw.clone().multiplyScalar(rnd(0.5, 0.8)).add(V3(rnd(-0.2, 0.2), rnd(0.1, 0.25), rnd(-0.2, 0.2))), { life: rnd(1, 1.5) });
  }
  function callWave() { // 부르기: 하트 고리 · 꽃잎
    const { c, fw } = voice(HEART, 0.02, 0.06, 0.13);
    for (let i = 0; i < 3; i++) flutter(PETAL_GEO, c.clone(), fw.clone().multiplyScalar(rnd(0.3, 0.6)).add(V3(rnd(-0.15, 0.15), rnd(0.1, 0.25), rnd(-0.15, 0.15))), { life: rnd(1.2, 1.8), size: 0.016 });
  }
  function slashFx() { // 앞발 치기 '확': 오른쪽 위에서 왼쪽 아래로 긋는 발톱 자국 셋 · 베인 나뭇잎
    const fw = C.forward(), yaw = Math.atan2(fw.x, fw.z), side = V3(fw.z, 0, -fw.x), c = C.at(legs[1].paw, 0, 0, 0).addScaledVector(fw, 0.035 * FK()); // 후려친 앞발 앞
    const top = c.clone().addScaledVector(side, 0.05 * FK()); top.y += 0.06 * FK();
    spawn(CLAWS, top, 0.45, (m, r, f) => {
      m.scale.set(FK() * 0.13 * (1 - 0.35 * r), FK() * 0.15 * Math.min(1, 0.25 + r / 0.16), FK());
      fade(f, r, 0.45);
    }).rotation.set(0, yaw, -0.75);
    scatter(LEAVES, c, 4, 0.3);
  }
  function snort() { // 씩씩: 콧김 두 줄기
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
      const c = C.at(nose, s * 0.006, -0.004, 0.006), d = C.at(nose, s * (0.05 + 0.02 * i), -0.03, 0.06 + 0.02 * i).sub(c).divideScalar(FK());
      puff(c, d, 0.45 + 0.25 * i, 0.5 + 0.1 * i, STEAM_M);
    }
  }
  const treeLeaves = (n) => { // 땅이 울려 둘레 나무에서 잎이 우수수
    const c = C.at(core, 0, 0, 0);
    for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, d = rnd(0.1, 0.3); flutter(LEAVES[i % 3], onGround(c.clone().add(V3(Math.cos(a) * d, 0, Math.sin(a) * d).multiplyScalar(FK())), rnd(0.2, 0.32)), V3(0, -0.05, 0), { life: rnd(2, 3), delay: rnd(0, 0.5) }); }
  };

  // P 에 더하는 것: hx·hy 머리 · jaw 입 · ear 귀 젖힘 · step 걸음 박자 · gait 다리 흔드는 정도 · down 엎드림
  // dip 목을 내려 코를 땅으로 · flick 귀 파닥 · sink 네 다리를 굽혀 몸을 낮춤 · airR 오른 앞발을 땅에서 뗌 · reach 오른 어깨째 앞으로 뻗음 (팔이 짧아 머리에 가려짐)
  // plant 몸을 기울여도 네 발 다 땅에: 기울기 축을 반대쪽 다리로 옮겨, 낮아진 쪽 다리가 굽혀 버팀 (1 이면 완전히)
  // lf·lh 앞·뒷다리 더 젖히기(+ 뒤로) · kf·kh 앞·뒷무릎 접기 · lfR·kfR·oR 오른 앞발만 더 (앞발 치기) · spread 앞발 벌리기
  // rx(몸 앞뒤 기울기)는 - 이면 뒷다리 축을 중심으로 일어서고, + 이면 앞다리 축을 중심으로 엎어진다 (발이 땅에 붙어 있게)
  // 실제로 움직이는 빠르기를 알려 주면(setSpeed, 모델 단위/초) 그에 맞춰 걷는다
  let stepPh = 0, speed = 0, hz = 0, lastFoot = 0;
  const walkAmp = () => (speed > 0 ? THREE.MathUtils.clamp(0.22 + speed * 1.2, 0.22, 0.42) : 0.32);
  // 일어섬(1) ↔ 엎어져 쾅(-1) 사이를 오가는 열쇠 시간표 → 그때의 값 (내려찍을 땐 점점 빠르게)
  const keyed = (KEYS, u) => {
    for (let i = 0; i < KEYS.length - 1; i++) {
      const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
      if (u >= t0 && u <= t1) { const k = t1 > t0 ? (u - t0) / (t1 - t0) : 1; return lerp(a, b, a > b ? k * k : smooth(k)); }
    }
    return KEYS[KEYS.length - 1][1];
  };
  // 일어서기 정도 h (1 우뚝 · 0 네 발 · -1 앞발로 쾅) 에 맞춘 온몸 자세
  const rearPose = (P, h, high = 1) => {
    const rise = Math.max(0, h), hit = Math.max(0, -h);
    P.rx = -1.05 * high * rise + 0.1 * hit;
    P.hx = 0.75 * high * rise - 0.05 * hit; // 몸이 서도 얼굴은 앞을 봄
    P.lf = -1.05 * rise - 0.22 * hit; // 든 앞발은 얼굴 앞으로 쳐들고, 찍을 땐 앞으로 내디딤
    P.kf = 0.9 * rise; // 손목을 굽혀 발톱이 앞을 향함
    P.spread = 0.42 * rise + 0.12 * hit;
    P.plant = Math.min(1, hit * 4); P.sink = 0.007 * hit; // 찍는 순간 앞다리가 눌리며 앞몸이 푹 내려감
    P.sy *= 1 - 0.03 * hit;
  };
  hooks.pose = (P, { state, u, t, dt, once }) => {
    tickFx(dt);
    bubble.visible = state === 'sleep';
    if (state === 'walk') {
      const want = speed > 0 ? THREE.MathUtils.clamp(speed / (4 * (H - 0.0115) * Math.tan(walkAmp())), 0.5, 1.8) : 1.0;
      hz = hz > 0 ? hz + (want - hz) * Math.min(1, dt * 8) : want;
      stepPh += dt * hz;
    } else hz = 0;
    P.hx = 0; P.hy = 0; P.jaw = 0; P.ear = 0; P.step = stepPh; P.gait = 0; P.wamp = walkAmp(); P.down = 0;
    P.lf = 0; P.lh = 0; P.kf = 0; P.kh = 0; P.lfR = 0; P.kfR = 0; P.oR = 0; P.spread = 0; P.dip = 0; P.flick = 0; P.sink = 0; P.airR = 0; P.reach = 0; P.plant = 0;
    if (state === 'idle') {
      // 묵직하게 서서 숨 쉬며 무게를 이쪽저쪽 옮기고, 가끔 몸을 숙여 코를 땅에 대고 킁킁(1~3.4) → 고개를 들어 두리번(4.5~7) → 귀를 파닥(7.7)
      const c = t % 9;
      const sniff = smooth(seg(c, 1, 1.6)) * (1 - smooth(seg(c, 2.8, 3.4)));
      const look = c > 4.5 && c < 7 ? Math.sin(seg(c, 4.5, 7) * PI * 2) : 0;
      P.rz = 0.012 * Math.sin(t * PI * 2 / 4.5);
      P.rx = 0.08 * sniff; P.plant = Math.min(1, sniff * 4); // 앞다리를 굽혀 앞몸을 낮춤 (뒷발은 땅에)
      P.dip = sniff;
      P.hx = 0.06 + 0.3 * sniff + 0.045 * sniff * Math.sin(t * 13) + 0.03 * Math.sin(t * 0.7) - 0.06 * Math.abs(look);
      P.hy = 0.5 * look + 0.22 * sniff * Math.sin((c - 1) * 2.6);
      P.ry = 0.02 * look;
      P.ear = -0.12 * Math.abs(look);
      P.flick = Math.sin(seg(c, 7.7, 8.15) * PI * 4) * (1 - seg(c, 7.7, 8.15)); // 오른 귀 파닥
      return false;
    }
    if (state === 'sleep') {
      // 배를 깔고 엎드려 앞발 위에 턱을 괴고 쿨쿨 (등이 들썩)
      P.down = 1;
      P.hx = 0.32; P.hy = 0.25;
      P.sy = 1 + 0.03 * Math.sin(t * 1.3);
      P.eyes = 'closed'; P.mouth = 'cat'; P.blink = 0;
      P.ear = 0.3;
      bubble.scale.setScalar(0.75 + 0.45 * Math.sin(t * 1.3)); // 콧방울이 숨 따라 부풀었다 줄었다
      return true;
    }
    if (state === 'wake') {
      // 눈을 뜨고(0.35) 일어나(0.4~1.1) 고개를 부르르 털고(1.1~1.5) → 뒷발로 우뚝 서서 으르렁(1.5~2.3)
      const up = smooth(seg(u, 0.4, 1.1));
      P.down = 1 - up;
      P.hx = lerp(0.32, 0.05, up);
      P.hy = lerp(0.25, 0, up);
      P.ear = 0.3 * (1 - up);
      P.eyes = u < 0.35 ? 'closed' : 'open';
      const shake = Math.sin(seg(u, 1.1, 1.5) * PI);
      P.hy += Math.sin(u * 45) * 0.32 * shake;
      P.rz = Math.sin(u * 45 + 0.6) * 0.04 * shake;
      const r = Math.sin(seg(u, 1.5, 2.3) * PI);
      if (r > 0) { rearPose(P, r, 0.9); P.jaw = r; P.mouth = 'o'; P.eyes = 'angry'; P.ear = -0.4 * r; }
      if (once('leaf1', 1.15) || once('leaf2', 1.35)) scatter(LEAVES, C.at(core, 0, 0.13, 0), 4, 0.25, 0.25); // 자는 동안 쌓인 나뭇잎을 털어 냄
      if (once('thud', 2.3)) slam(0.6);
      return true;
    }
    if (state === 'walk') {
      // 어슬렁: 같은 쪽 뒷발→앞발 순서로 내디딤 · 머리를 어깨보다 낮게 들고 좌우로 흔듦 · 디딜 때마다 어깨 혹이 출렁
      P.gait = 1;
      const ph = stepPh * PI * 2, foot = Math.floor(stepPh * 2);
      if (foot !== lastFoot) { // 앞발을 디딜 때마다 발밑에 흙먼지 폴폴
        lastFoot = foot;
        const c = onGround(C.at(legs[foot % 2 ? 0 : 1].paw, 0, 0, 0), 0.004);
        for (const s of [-1, 1]) puff(c, V3(s * 0.034, 0.008, rnd(-0.02, 0.02)), 0.75, 0.55);
      }
      P.y = (0.5 + 0.5 * Math.cos(ph * 2)) * 0.0025 - 0.003; // 무릎을 조금 굽힌 채 어슬렁
      P.rz = Math.sin(ph) * 0.03;
      P.hx = 0.12 + Math.cos(ph * 2) * 0.03;
      P.hy = Math.sin(ph) * 0.12;
      return true;
    }
    if (state === 'bite') {
      // 몸을 뒤로 빼며 오른 앞발을 옆으로 높이 쳐듦(0~0.38) → 온몸을 앞으로 실어 비스듬히 후려침(0.55 에 닿음, 왼 앞발은 땅을 디딤) → 내려놓음
      const wind = smooth(seg(u, 0, 0.38));
      const sw = seg(u, 0.42, 0.56) ** 1.6;
      const on = 1 - smooth(seg(u, 0.8, 1.25));
      P.rx = lerp(-0.6 * wind, -0.16, sw) * on; // 들었던 앞몸을 내리꽂으며 침 (든 채로 치면 허공을 휘젓는 것 같았다)
      P.plant = sw;
      P.lf = -0.3 * wind * (1 - sw); P.kf = 0.5 * wind * (1 - sw); // 들린 왼 앞발은 가슴 앞에 살짝 굽힘
      P.ry = lerp(0.26 * wind, -0.45, sw) * on;
      P.z = lerp(-0.01 * wind, 0.022, sw) * on;
      P.airR = wind * on;
      P.reach = lerp(0.3 * wind, 1.2, sw) * on;
      P.lfR = lerp(-2.0 * wind, -1.2, sw) * on; // 앞발을 얼굴 옆까지 쳐들었다가 앞으로 뻗어 가로지름
      P.kfR = lerp(0.95 * wind, -0.05, sw) * on;
      P.oR = lerp(0.65 * wind, -0.25, sw) * on;
      P.hx = lerp(0.35 * wind, -0.08, sw) * on + 0.05;
      P.hy = lerp(-0.22 * wind, 0.42, sw) * on;
      P.jaw = 0.6 * wind * (1 - sw) + 0.4 * sw * on;
      P.ear = -0.5 * on;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('slash', 0.55)) slashFx();
      return true;
    }
    if (state === 'spray') {
      // 뒷발로 우뚝 일어서 두 앞발을 높이(0.15~0.85, 그림자가 앞에 드리움) → 앞으로 쾅 내려찍음(1.15) → 엎어진 채 잠깐 → 제자리
      const h = keyed([[0, 0], [0.15, 0], [0.85, 1], [0.95, 1], [1.15, -1], [1.5, -1], [1.95, 0]], u);
      rearPose(P, h);
      P.jaw = 0.8 * Math.max(0, h);
      P.ear = -0.4 * Math.abs(h);
      P.eyes = 'angry'; P.mouth = h > 0.5 ? 'o' : 'grit';
      if (once('bang', 1.15)) slam(1.2);
      if (u > 1.15 && u < 1.5) { const w = wobble(u - 1.15, 6, 30); P.sxz *= 1 + 0.04 * w; }
      return true;
    }
    if (state === 'roar') {
      // 머리를 낮게 숙였다가(0~0.6) 앞으로 쭉 내밀며 입을 크게 벌려 포효(0.7~1.6) · 앞발을 버티고 가슴을 듦
      const low = smooth(seg(u, 0, 0.55)) * (1 - smooth(seg(u, 0.6, 0.78)));
      const roar = smooth(seg(u, 0.68, 0.82)) * (1 - smooth(seg(u, 1.6, 1.95)));
      P.sink = 0.011 * low + 0.003 * roar; // 네 다리를 굽혀 낮게 웅크림
      P.rx = 0.03 * low - 0.13 * roar; P.plant = 1; // 앞발은 땅에 버티고 엉덩이를 낮춤
      P.hx = 0.4 * low + 0.08 * roar + Math.sin(u * 50) * 0.025 * roar; // 고개를 쳐들지 않고 앞으로 내밀어 상대를 향해
      P.neck = roar;
      P.hy = Math.sin(u * 23) * 0.06 * roar;
      P.jaw = 0.3 * low + roar;
      P.lf = -0.12 * roar; P.spread = 0.18 * roar;
      P.ear = -0.6 * Math.max(low, roar);
      P.eyes = 'angry';
      P.mouth = roar > 0.3 ? 'o' : 'grit';
      P.anger = roar;
      if (once('ring', 0.8)) shock(C.at(core, 0, 0, 0), 0.32, 0.6); // 소리에 땅이 울림
      if (once('w1', 0.8) || once('w2', 1.05) || once('w3', 1.3)) roarWave();
      return true;
    }
    if (state === 'splat') {
      // 앞을 반쯤 들었다가 두 앞발로 땅을 쿵(0.5) · 쿵(0.95) → 둘레 나무에서 도토리가 우수수
      const h = keyed([[0, 0], [0.18, 0], [0.42, 0.55], [0.5, -0.8], [0.6, -0.3], [0.84, 0.6], [0.95, -1], [1.3, -0.6], [1.85, 0]], u);
      rearPose(P, h, 0.7);
      P.eyes = 'angry'; P.mouth = 'grit';
      P.ear = -0.3 * Math.abs(h);
      if (once('s1', 0.5)) slam(0.7);
      if (once('s2', 0.95)) { slam(0.9); treeLeaves(12); }
      if (u > 0.95 && u < 1.4) { const w = wobble(u - 0.95, 5, 26); P.sy *= 1 - 0.05 * w; }
      return true;
    }
    if (state === 'call') {
      // 몸을 틀어 굴 쪽(뒤)을 돌아보며(0~0.8) 고개를 쳐들고 크게 부름(0.9~2.0) → 다시 돌아서 노려봄
      const turn = smooth(seg(u, 0, 0.7)) * (1 - smooth(seg(u, 2.0, 2.5)));
      const shout = Math.sin(seg(u, 0.9, 2.0) * PI);
      P.ry = 1.25 * turn;
      P.hy = 0.85 * turn;
      // 도는 동안 발을 종종 옮김 (제자리에서 미끄러지듯 돌지 않게)
      const turning = Math.sin(seg(u, 0, 0.75) * PI) + Math.sin(seg(u, 1.95, 2.55) * PI);
      if (turning > 0.05) { stepPh += dt * 1.6; P.gait = 0.55 * Math.min(1, turning); P.wamp = 0.26; }
      P.rz = -0.05 * turn;
      P.hx = -0.55 * shout;
      P.rx = -0.12 * shout; P.plant = 1;
      P.jaw = shout;
      P.ear = -0.3 * shout;
      P.eyes = shout > 0.3 ? 'closed' : 'angry';
      P.mouth = shout > 0.3 ? 'o' : 'frown';
      if (once('c1', 1.2) || once('c2', 1.5)) callWave();
      return true;
    }
    if (state === 'quake') {
      // 뒷발로 우뚝 일어서(0.15~0.95) → 쾅(1.15) → 반쯤 일어나 → 쾅(1.8) → 크게 일어나 → 가장 세게 쾅(2.45) → 엎어졌다 일어남
      const h = keyed([[0, 0], [0.15, 0], [0.95, 1], [1.0, 1], [1.15, -1], [1.35, -1], [1.58, 0.65], [1.66, 0.65], [1.8, -1], [2.0, -1], [2.24, 1.1], [2.32, 1.1], [2.45, -1.15], [2.65, -1.15], [3.0, 0]], u);
      rearPose(P, h);
      P.jaw = 0.7 * Math.max(0, h);
      P.ear = -0.4 * Math.abs(h);
      P.eyes = 'angry'; P.mouth = h > 0.5 ? 'o' : 'grit';
      EOMGOM_MOTIONS.quake.hits.forEach((at, i) => {
        if (once(`q${i}`, at)) slam(0.9 + 0.35 * i); // 갈수록 크게
        if (u > at && u < at + 0.35) { const w = wobble(u - at, 6, 30); P.sxz *= 1 + (0.03 + 0.015 * i) * w; }
      });
      if (u > 2.45) P.anger = 1 - seg(u, 2.45, 3.0);
      return true;
    }
    if (state === 'phase') {
      // 뒷발로 일어섰다 쾅(0.5) · 다시 일어섰다 쾅(1.0) → 입을 벌리고 씩씩
      const h = keyed([[0, 0], [0.08, 0], [0.38, 0.9], [0.5, -1], [0.6, -0.6], [0.86, 0.9], [1.0, -1], [1.25, -0.6], [1.7, 0]], u);
      rearPose(P, h);
      P.anger = 1; P.red = 0.6; P.jaw = 0.8;
      P.ear = -0.5;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5)) slam(0.9);
      if (once('s2', 1.0)) { slam(1.1); scatter([PETAL_GEO], C.at(head, 0.03, 0.05, 0), 5, 0.25); } // 귀 옆 꽃에서 꽃잎이 흩날림
      if (once('n1', 1.25) || once('n2', 1.55)) snort();
      return true;
    }
    if (state === 'notice') { P.hx = -0.2; P.ear = 0.2; }
    if (state === 'angry') { P.hx = 0.2; P.jaw = 0.6; P.ear = -0.5; P.spread = 0.12; P.sink = 0.004; }
    return false;
  };

  hooks.apply = (P) => {
    // 몸 기울기를 다리 축에 맞춰: 일어설 땐 뒷다리 축, 엎어질 땐 앞다리 축을 중심으로 돈다 (디딘 발이 미끄러지지 않게)
    const th = core.rotation.x;
    P.red = Math.min(P.red, 0.15); // 화날 때 붉은 기운은 은은하게 (세면 털 전체가 주황색으로 물들었다)
    const zp = th < 0 ? lerp(HIND_Z, FRONT_Z, P.plant) : lerp(FRONT_Z, HIND_Z, P.plant);
    const cs = Math.cos(th), sn = Math.sin(th);
    const lying = Math.max(P.down, P.limp);
    core.position.set(0, H - (H * cs - zp * sn) - (0.0012 + P.sink) * (1 - lying), zp - (H * sn + zp * cs)); // 0.0012: 서 있을 때도 무릎을 살짝 굽혀 둠 (다 펴면 조금만 움직여도 무릎이 툭 꺾임)
    body.position.y -= 0.036 * P.down; // 엎드리면 배를 땅에 붙임
    head.rotation.set(P.hx + 0.1 * P.limp, P.hy, 0);
    jaw.rotation.x = 0.95 * P.jaw;
    head.position.z = HEAD_Z + 0.014 * (P.neck ?? 0) + 0.006 * P.dip; // 목을 앞으로 쭉 뺌 (포효)
    head.position.y = HEAD_Y - 0.038 * P.down - 0.03 * P.dip; // 엎드리면 목을 내려 턱을 앞발 위에 괴게 (고개만 숙이면 머리가 앞발 위에 떠 있었다)
    const open = P.jaw > 0.15;
    for (const o of inside) o.visible = open; // 다물면 입속이 입술 아래로 붉게 삐져나왔다
    lips.visible = !open; // 입을 벌리면 그린 입 대신 턱·입속이 보임
    for (const e of ears) e.rotation.x = -P.ear;
    ears[0].rotation.z = 0.5 + 0.5 * P.flick;
    const rearK = smooth(seg(Math.abs(th), 0.1, 0.6)); // 많이 기울면 들린 쪽 다리는 땅을 놓음
    const up = -YK; // 허벅지(어깨~무릎) 길이
    for (const { g, sx, front, knee, paw, ankle, toeZ, sole } of legs) {
      let a = front ? P.lf : P.lh, fold = front ? P.kf : P.kh, out = front ? P.spread : 0, lift = 0;
      if (P.gait > 0.001) {
        // 같은 쪽 뒷발 → 앞발 순서 (왼 뒷발 0 · 왼 앞발 0.25 · 오른 뒷발 0.5 · 오른 앞발 0.75)
        const ph = (P.step + (front ? 0.25 : 0) + (sx > 0 ? 0.5 : 0)) * PI * 2;
        a += Math.sin(ph) * (P.wamp ?? 0.32) * P.gait;
        lift = 0.011 * Math.max(0, -Math.cos(ph)) * P.gait; // 발이 앞으로 나가는 동안 들림
      }
      const right = front && sx > 0;
      if (right) { a += P.lfR; fold += P.kfR; out += P.oR; }
      // 어깨·엉덩이 축의 땅 위 높이 (몸 기울기·좌우 흔들림·걸음의 들썩임까지)
      const X = sx * (front ? 0.038 : 0.036), Z = front ? FRONT_Z : HIND_Z;
      const hip = core.position.y + (X * Math.sin(P.rz) + H * Math.cos(P.rz)) * cs - Z * sn + (P.gait > 0.001 ? P.y : 0);
      // 디딘 다리: 발이 땅에 닿게 무릎 각도를 셈함 (일어설 땐 뒷다리, 엎어질 땐 앞다리 · 조금 기울 땐 네 다리 다)
      const planted = (th < 0 && !front) || (th > 0 && front) ? 1 : 1 - rearK;
      const keep = planted * (1 - lying) * (right ? 1 - P.airR : 1);
      let drop = 0;
      if (keep > 0.001) {
        const h = (hip - lift) / Math.cos(out) - sole, D = THREE.MathUtils.clamp(h / Math.cos(a), 0.015, up + ankle - 1e-5);
        const f = Math.acos(THREE.MathUtils.clamp((D * D - up * up - ankle * ankle) / (2 * up * ankle), -1, 1));
        const A = a - Math.atan2(ankle * Math.sin(f), up + ankle * Math.cos(f)) - th;
        drop = THREE.MathUtils.clamp(h - D * Math.cos(a), 0, 0.01) * keep; // 다리가 모자라면 축을 조금 내림
        a = lerp(a, A, keep);
        fold = lerp(fold, f, keep);
      }
      // 엎드림: 앞다리는 앞으로 뻗어 턱을 괴고, 뒷다리는 허벅지를 앞으로 접어 배 옆에 붙이고 정강이는 뒤로 눕힘
      //   (뒷다리를 뒤로 곧게 뻗으면 막대기 두 개가 꽂힌 것 같았다)
      a += P.down * (front ? -1.25 : -0.95);
      fold += P.down * (front ? 0.15 : 2.45);
      // 쓰러짐: 네 다리 모두 땅 쪽으로 축 처지고 무릎이 살짝 굽음. 밑에 깔린 다리는 땅에 나란히 눕힘 (땅속에 묻혔다)
      a += P.limp * (front ? -0.25 : 0.2);
      fold += P.limp * 0.5;
      g.rotation.x = a;
      g.rotation.z = sx * out - (sx > 0 ? 0.9 : 0.08) * P.limp;
      knee.rotation.x = fold;
      // 발바닥: 디딘 발은 땅과 나란히, 들린 발은 손목을 따라 굽음
      const flat = (a + fold + th) * Math.min(1, keep + P.down) * (1 - P.limp);
      paw.rotation.set(-flat, 0, -sx * out * keep); // 다리를 벌려도 발바닥은 평평하게
      paw.position.set(0, -ankle + toeZ * Math.sin(flat), toeZ * Math.cos(flat));
      // 엎드리거나 일어나는 중에 발이 땅에 묻히지 않게 다리 축을 올림
      const low = hip - 0.036 * P.down - up * Math.cos(a + th) - ankle * Math.cos(a + fold + th) - sole;
      const reach = right ? P.reach : 0;
      g.position.y = H - drop + Math.max(0, -low) * Math.min(1, P.down * 8) + 0.004 * reach;
      g.position.z = Z + 0.03 * reach;
      g.scale.y = 1 + 0.25 * reach;
    }
    // 화남·느낌표는 머리 위에 (일어서면 함께 올라감)
    const k = 1 - P.limp, hz = core.position.z + HEAD_Y * sn + HEAD_Z * cs;
    hooks.topY = lerp(TOP, core.position.y + HEAD_Y * cs - HEAD_Z * sn + TOP - HEAD_Y - 0.06 * P.down, k);
    hooks.markZ = hz * Math.cos(P.ry) * k;
    hooks.bangX = 0.06 + hz * Math.sin(P.ry) * k;
    hooks.angerX = -0.06 + hz * Math.sin(P.ry) * k;
  };

  C.api.setSpeed = (v) => { speed = v; };
  return C.api;
}
