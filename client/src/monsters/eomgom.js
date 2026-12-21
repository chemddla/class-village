// 엄마곰: 깊은 숲 던전 '엄마곰의 굴'의 보스 (Lv30~45). 애기곰보다 훨씬 크고 느리지만 한 대가 아프다.
// 네 발로 걷는 큰 불곰: 어깨에 솟은 근육 혹 · 넓적한 이마에서 길게 뻗은 연갈색 주둥이 · 작고 둥근 귀 · 짙은 다리와 긴 앞발톱 · 몽땅한 꼬리
// 동작: 잠(엎드려 앞발에 턱을 괴고 쿨쿨) · 깨어남(일어나 고개를 털고 뒷발로 우뚝) · 걷기(어깨를 출렁이며 어슬렁) · 앞발 치기
//   · 앞발 내려찍기(뒷발로 일어섰다가 쾅) · 포효 · 도토리 비(앞발로 땅을 쿵쿵) · 애기곰 부르기(굴 쪽을 보고 부름) · 분노 · 땅울림 세 겹
// 싸움(언제 무엇을 하는지·바닥 예고)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
// forestboss.js 와 함께 쓰는 동작 이름: bite(앞발 치기) · spray(앞발 내려찍기: 앞쪽 부채꼴) · splat(도토리 비) · roar(포효) · call(부르기)
import * as THREE from 'three';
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

const H = 0.068; // 다리를 흔드는 축(어깨·엉덩이)의 높이 = 다리 길이
const YK = -0.034; // 무릎(앞다리는 손목 위, 뒷다리는 뒤꿈치 위) 높이 (다리 축 기준)
const FRONT_Z = 0.036, HIND_Z = -0.07; // 앞다리·뒷다리 자리
const TOP = 0.158;
// 털색: 몸(밤색) · 어깨 혹 끝(햇볕에 바랜 밝은 털) · 다리(짙은 밤색) · 주둥이(연갈색)
const K = { body: '#7a4a2b', tip: '#a4744b', dark: '#4a2b19', muzzle: '#c39a6e' };

export function createEomgom({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '엄마곰', motions: EOMGOM_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 }); // 발바닥이 땅에 딱 닿게
  const { body, core, add, mat, hooks } = C;
  const FUR = mat(K.body, 0.9);
  const DARK = mat(K.dark, 0.9);
  const MUZZ = mat(K.muzzle, 0.9);
  const NOSE = mat('#3a2b26', 0.55);
  const EAR_IN = mat('#3a2216', 0.9);
  const CLAW = mat('#d8c8a8', 0.55);
  const FANG = mat('#f3ecdc', 0.5);
  const MOUTH_IN = mat('#6e2f2c', 0.9);
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 꼭짓점마다 털색을 칠한 재질
  const sph = (r, w = 22, h = 16) => new THREE.SphereGeometry(r, w, h);
  const sstep = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
  const cB = new THREE.Color(K.body), cT = new THREE.Color(K.tip), cD = new THREE.Color(K.dark), cM = new THREE.Color(K.muzzle);
  const paint = (geo, colorAt) => {
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { colorAt(c, p.getX(i), p.getY(i), p.getZ(i)); col.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  };

  // ── 몸통: 공 하나를 윗선·아랫선·너비 곡선에 맞춰 빚음 (예전엔 곧은 원통이라 소시지에 다리를 꽂은 것 같았다)
  //   윗선: 엉덩이 → 살짝 꺼진 허리 → 높이 솟은 어깨 혹 → 목으로 내려감
  //   아랫선: 엉덩이 아래로 내려온 허벅지 → 처진 배 → 앞다리 사이로 깊이 내려온 가슴 → 목 아래로 올라감
  //   너비: 엉덩이(허벅지)와 어깨가 넓고 허리가 좁음
  const BACK = -0.108, FRONT = 0.094;
  const gs = (z, c, w) => Math.exp(-(((z - c) / w) ** 2));
  const yTop = (z) => 0.13 + 0.026 * gs(z, 0.022, 0.05) + 0.008 * gs(z, -0.07, 0.034) - 0.01 * sstep(0.05, 0.094, z); // 혹은 넓고 둥글게 (좁으면 낙타 혹처럼 뾰족했다)
  const yBot = (z) => 0.052 - 0.012 * gs(z, 0.036, 0.036) - 0.006 * gs(z, -0.018, 0.032) - 0.012 * gs(z, -0.074, 0.028) + 0.024 * sstep(0.058, 0.094, z); // 몸을 깊게 내려 다리가 짧고 묵직해 보이게
  const wid = (z) => 0.044 + 0.011 * gs(z, -0.066, 0.034) + 0.01 * gs(z, 0.03, 0.036) - 0.006 * sstep(0.06, 0.094, z); // 목도 굵게
  const bodyGeo = sph(1, 96, 64).rotateX(PI / 2); // 극이 앞뒤로 (끝이 둥글게)
  {
    const p = bodyGeo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const Z = lerp(BACK, FRONT, (z + 1) / 2);
      const top = yTop(Z), bot = yBot(Z), mid = (top + bot) / 2, half = (top - bot) / 2;
      const flatB = y < 0 ? 1 - 0.18 * (1 - Math.abs(x) / Math.max(1e-6, Math.sqrt(1 - z * z))) ** 2 : 1; // 배 아래는 조금 넓적하게
      p.setXYZ(k, x * wid(Z) * (y < 0 ? 1.04 : 1), mid + y * half * flatB, Z);
    }
  }
  add(paint(bodyGeo, (c, x, y, z) => {
    const hump = gs(z, 0.022, 0.04) * sstep(yTop(z) - 0.03, yTop(z) - 0.004, y); // 혹 꼭대기는 밝게 바랜 털
    const belly = sstep(yBot(z) + 0.022, yBot(z) + 0.002, y) * 0.5; // 배 아래는 짙게
    c.copy(cB).lerp(cT, 0.7 * hump).lerp(cD, belly);
  }), PAINT, core, '몸');

  // ── 다리 넷: 굵은 기둥 다리. 무릎에서 둘로 나눠 걸을 때 아랫다리를 접었다 폄 · 넓적한 발에 긴 앞발톱 ──
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const front = sz > 0;
    const g = new THREE.Group();
    g.position.set(sx * (front ? 0.033 : 0.033), H, front ? FRONT_Z : HIND_Z); // 앞발을 넓게 벌리고 섬
    core.add(g);
    // 다리 굵기 (반지름, 높이): 앞다리는 팔뚝이 굵은 기둥 · 뒷다리는 허벅지가 크고 아래로 가늘어짐
    const lp = front
      ? [[0.0001, -0.07], [0.0168, -0.066], [0.0172, -0.052], [0.0185, -0.034], [0.0215, -0.016], [0.0225, 0.002], [0.019, 0.016], [0.0001, 0.024]] // 굵은 팔뚝 (가늘면 긴 장대 다리 같았다)
      : [[0.0001, -0.07], [0.0155, -0.066], [0.016, -0.05], [0.0182, -0.034], [0.0235, -0.014], [0.026, 0.004], [0.021, 0.018], [0.0001, 0.026]];
    const radAt = (y) => { for (let k = 1; k < lp.length; k++) if (y <= lp[k][1]) { const [r0, y0] = lp[k - 1], [r1, y1] = lp[k]; return lerp(r0, r1, (y - y0) / (y1 - y0)); } return 0; };
    const rk = radAt(YK);
    const upperP = [[0.0001, YK - 0.007], [rk * 0.72, YK - 0.005], [rk, YK], ...lp.filter(([, y]) => y > YK)];
    const lowerP = [...lp.filter(([, y]) => y < YK), [rk, YK], [rk * 0.72, YK + 0.005], [0.0001, YK + 0.007]];
    const legColor = (c, x, y) => c.copy(cB).lerp(cD, sstep(-0.034, -0.06, y) * 0.85); // 발목 쪽만 짙게 (위부터 짙으면 바지를 입은 것 같았다) // 아래로 갈수록 짙은 밤색
    const segGeo = (pr, keep) => {
      const geo = paint(new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), 20), legColor);
      geo.userData.hullKeep = keep;
      return geo;
    };
    add(segGeo(upperP, (x, y) => y < -0.004 && y > YK - 0.0005), PAINT, g, '다리');
    const knee = new THREE.Group();
    knee.position.set(0, YK, 0);
    g.add(knee);
    const lowerGeo = segGeo(lowerP, (x, y) => y < YK + 0.0005);
    lowerGeo.translate(0, -YK, 0);
    add(lowerGeo, PAINT, knee, '아랫다리');
    // 발: 넓적하고 바닥이 평평 (뒷발은 발바닥 전체로 디뎌 앞뒤로 김) · 발가락 다섯이 앞쪽으로 도톰
    const PA = front ? 0.019 : 0.0172, PB = 0.0085, PC = front ? 0.0175 : 0.021;
    const pawGeo = sph(1, 28, 18).scale(PA, PB, PC);
    {
      const pp = pawGeo.attributes.position;
      for (let k = 0; k < pp.count; k++) {
        const x = pp.getX(k), y = pp.getY(k), z = pp.getZ(k);
        const t = x / PA, frontK = sstep(0.2, 0.8, z / PC) * (1 - sstep(0.8, 0.98, Math.abs(t)));
        const toe = Math.max(0, Math.cos(4 * PI * t * 1.12)) ** 1.5; // 발가락 다섯
        pp.setZ(k, z + 0.0016 * frontK * toe);
        pp.setY(k, Math.max(y, -PB * 0.55) + 0.0006 * frontK * toe * (y > 0 ? 1 : 0)); // 바닥을 평평하게 눌러 땅을 디딤
      }
    }
    const paw = add(paint(pawGeo, (c) => c.copy(cD)), PAINT, knee, '발');
    paw.position.set(0, -H - YK + PB * 0.55, front ? 0.004 : 0.008);
    // 발톱: 발가락 끝에서 앞으로 나와 아래로 굽음 (앞발톱은 길고 뒷발톱은 짧음)
    const CL = front ? 0.012 : 0.006;
    for (let j = 0; j < 5; j++) {
      const t = (j - 2) / 2.5, x = t * PA * 0.86;
      const zf = PC * Math.sqrt(Math.max(0, 1 - (x / PA) ** 2)) + 0.0012;
      const pts = [];
      for (let k = 0; k <= 6; k++) { const a = (k / 6) * 1.1; pts.push(new THREE.Vector3(x + t * 0.001 * (k / 6), -0.0012 - CL * 0.55 * (1 - Math.cos(a)), zf - 0.0025 + CL * 0.6 * Math.sin(a))); }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 10, 1, 7);
      const tp = geo.attributes.position, q = new THREE.Vector3();
      for (let a = 0; a <= 10; a++) {
        const tt = a / 10, ctr = curve.getPointAt(tt), r = (front ? 0.0019 : 0.0016) * (1 - tt) ** 0.8 + 0.0002;
        for (let b = 0; b <= 7; b++) { const v = a * 8 + b; q.fromBufferAttribute(tp, v).sub(ctr).multiplyScalar(r).add(ctr); tp.setXYZ(v, q.x, q.y, q.z); }
      }
      geo.computeVertexNormals();
      add(geo, CLAW, paw, '발톱', 0);
    }
    return { g, sx, front, knee, paw };
  });

  // ── 머리: 넓적한 이마 · 길고 굵은 주둥이(연갈색) · 큰 검은 코 · 작고 둥근 귀 ──
  const head = new THREE.Group();
  head.position.set(0, 0.124, 0.104);
  core.add(head);
  // 머리뼈: 위가 넓적하고 볼이 옆으로 두툼한 쐐기 (둥근 공이면 곰 인형처럼 보였다)
  const HEAD = { parent: head, c: [0, 0.006, -0.004], r: [0.038, 0.032, 0.036] };
  const headGeo = sph(1, 48, 36).scale(...HEAD.r);
  {
    const p = headGeo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const low = Math.max(0, -y / HEAD.r[1]), top = Math.max(0, y / HEAD.r[1]);
      const cheek = Math.exp(-(((z + 0.004) / 0.022) ** 2)) * Math.sin(PI * Math.min(1, low * 1.2)); // 볼이 옆으로 두툼
      p.setXYZ(k, x * (1 + 0.16 * cheek - 0.04 * top), y * (1 - 0.22 * top * top), z * (1 - 0.08 * top)); // 정수리는 납작하게
    }
    headGeo.translate(...HEAD.c);
  }
  add(paint(headGeo, (c, x, y, z) => {
    const muz = sstep(0.02, 0.032, z) * sstep(-0.004, -0.014, y); // 주둥이 아래 밑동만 연갈색
    c.copy(cB).lerp(cM, 0.8 * muz);
  }), PAINT, head, '머리');
  // 주둥이: 머리 앞쪽 거의 반 높이로 굵고 길게 앞으로 뻗음. 콧등은 이마에서 밤색으로 이어지고 옆·아래·끝이 연갈색
  //   (작은 주둥이를 둥근 머리 밑에 붙이면 옆에서 부리처럼 보였다)
  const MUZ = { parent: head, c: [0, -0.006, 0.03], r: [0.021, 0.0175, 0.032] };
  const muzGeo = sph(1, 40, 28).scale(...MUZ.r);
  {
    const p = muzGeo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = sstep(-0.012, MUZ.r[2], z);
      p.setXYZ(k, x * (1 - 0.26 * f), y * (1 - 0.2 * f) + (y > 0 ? 0.004 * (1 - f) - 0.002 * f : 0), z);
    }
    muzGeo.translate(...MUZ.c);
  }
  add(paint(muzGeo, (c, x, y, z) => {
    const bridge = sstep(0.0, 0.008, y) * (1 - Math.abs(x) / 0.02) * sstep(0.056, 0.04, z); // 콧등
    c.copy(cM).lerp(cB, THREE.MathUtils.clamp(bridge * 1.4, 0, 0.85));
  }), PAINT, head, '주둥이');
  // 코: 주둥이 끝 위에 얹힌 넓적한 콩 모양 (둥근 공을 앞에 붙이면 뚫린 구멍처럼 보였다)
  const noseGeo = sph(1, 28, 18).scale(0.0102, 0.006, 0.0066);
  { const p = noseGeo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k); p.setY(k, y + 0.0022 * (x / 0.0102) ** 2 * (y > 0 ? 0.4 : 1)); } noseGeo.computeVertexNormals(); }
  const nose = add(noseGeo, NOSE, head, '코');
  nose.position.set(0, 0.0025, 0.0595);
  nose.rotation.x = 0.35;
  // 아래턱: 입을 벌리면 내려감 · 벌린 입 속은 짙은 붉은색, 위아래 송곳니 (입을 다물면 숨김)
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.019, 0.016);
  head.add(jaw);
  add(sph(1, 24, 16).scale(0.0158, 0.0068, 0.03).translate(0, -0.002, 0.02), MUZZ, jaw, '아래턱');
  const mouthIn = add(sph(1, 16, 10).scale(0.012, 0.003, 0.026).translate(0, 0.0018, 0.02), MOUTH_IN, jaw, '입속', 0);
  const fangs = [];
  for (const s of [-1, 1]) {
    const up = add(new THREE.ConeGeometry(0.0024, 0.008, 8).rotateX(PI), FANG, head, '송곳니', 0);
    up.position.set(s * 0.0085, -0.021, 0.05);
    const dn = add(new THREE.ConeGeometry(0.0022, 0.007, 8), FANG, jaw, '송곳니', 0);
    dn.position.set(s * 0.008, 0.003, 0.038);
    fangs.push(up, dn);
  }
  // 귀: 작고 둥근 귀가 넓적한 정수리 양 끝에
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.03, 0.03, -0.014);
    g.rotation.z = -s * 0.45;
    head.add(g);
    add(sph(1, 20, 14).scale(0.009, 0.0085, 0.005), FUR, g, '귀');
    add(sph(1, 14, 10).scale(0.0052, 0.005, 0.002).translate(0, -0.0006, 0.004), EAR_IN, g, '귀속', 0);
    return g;
  });
  C.makeFace(HEAD, { eye: 0.017, gap: 0.0195, y: 0.012, mouthShape: MUZ, mouthY: -0.012, mouthW: 0.012, mouth: 'cat' });
  core.traverse((o) => { if (o.name === '눈') { o.material.roughness = 1; o.material.metalness = 0; } }); // 눈 그림이 번들거리면 한쪽 눈이 회색으로 흐려 보였다

  // 꼬리: 엉덩이 끝에 몽땅하게
  add(paint(sph(1, 16, 12).scale(0.009, 0.008, 0.008).translate(0, 0.118, -0.104), (c) => c.copy(cB)), PAINT, core, '꼬리');

  hooks.lie = 0.05;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.14, 0.1];
  hooks.bangX = 0.06;
  hooks.angerX = -0.06;
  hooks.breath = 1.6;
  const furBit = sph(0.0065, 8, 6);
  hooks.hitFx = () => C.chips(furBit, [FUR, DARK], core, 0.1, 6);
  hooks.dieFx = () => C.chips(furBit, [FUR, DARK, MUZZ], core, 0.09, 10);
  const zzz = new THREE.SphereGeometry(0.007, 10, 8);
  const ZMAT = new THREE.MeshStandardMaterial({ color: '#dff3ff', roughness: 0.2, transparent: true, opacity: 0.8 });

  // ── 공격 효과: 납작한 만화풍 (빛 안 받는 색 · 윤곽선 없음 · 제자리에 남아 사라짐) ──
  const fxs = [];
  const FK = () => (fxParent ? C.root.scale.x : 1); // 게임 속 크기 배율
  const GROUND = () => (fxParent ? C.root.position.y : 0);
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const CLOD = new THREE.DodecahedronGeometry(0.0048, 0); // 흙덩이
  const CLOD_M = [mat('#6b5442', 1), mat('#8a6d52', 1), mat('#4f6b3a', 1)];
  const SHOCK = new THREE.RingGeometry(0.8, 1, 48).rotateX(-PI / 2); // 땅 충격파 (반지름 1)
  const WAVE = new THREE.RingGeometry(0.82, 1, 40); // 포효 소리 고리 (앞을 향함)
  const SLASH = new THREE.PlaneGeometry(1, 1); // 발톱 자국 한 줄
  function spawn(geo, color, pos, life, upd, opacity = 1) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
    m.userData.noOutline = true; m.castShadow = false; m.renderOrder = 5;
    m.position.copy(pos);
    m.scale.setScalar(FK());
    C.fx.add(m);
    fxs.push({ m, life, upd, age: 0, op: opacity });
    return m;
  }
  function tickFx(dt) {
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i];
      f.age += dt;
      const r = f.age / f.life;
      if (r >= 1) { C.fx.remove(f.m); f.m.material.dispose(); fxs.splice(i, 1); continue; }
      f.upd(f.m, r, f);
    }
  }
  const fade = (f, r, from = 0.5) => { f.m.material.opacity = f.op * (r < from ? 1 : 1 - (r - from) / (1 - from)); };
  function shock(pos, R, life = 0.5) {
    const c = pos.clone(); c.y = GROUND() + 0.0012 * FK();
    spawn(SHOCK, '#fff6dc', c, life, (m, r, f) => { const e = 1 - (1 - r) ** 3; m.scale.setScalar(FK() * R * (0.2 + 0.8 * e)); f.m.material.opacity = f.op * (1 - r); }, 0.85);
  }
  function clods(pos, n, sp = 0.35) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, s = sp * (0.5 + Math.random() * 0.6);
      C.fall(CLOD, CLOD_M[i % 3], pos.clone().add(V3((Math.random() - 0.5) * 0.03, 0.002, (Math.random() - 0.5) * 0.03).multiplyScalar(FK())), V3(Math.cos(a) * s, 0.35 + Math.random() * 0.35, Math.sin(a) * s), { life: 0.9 + Math.random() * 0.4, spin: 14 });
    }
  }
  const frontPaws = () => legs.filter((l) => l.front).map((l) => C.at(l.paw, 0, 0, 0.01));
  function slam(size = 1) { // 앞발 쾅: 두 앞발 사이에서 충격파 · 흙덩이
    const [a, b] = frontPaws(), c = a.clone().add(b).multiplyScalar(0.5);
    shock(c, 0.12 * size);
    clods(c, Math.round(6 * size), 0.35 * size);
  }
  function roarWave() { // 입 앞에서 머리가 향한 쪽으로 퍼지는 소리 고리 (몸이 아니라 머리 방향: 뒤를 보고 부를 땐 뒤로)
    const c = C.at(head, 0, -0.004, 0.07), fw = C.at(head, 0, -0.004, 1.07).sub(c).normalize();
    const o = spawn(WAVE, '#ffffff', c, 0.55, (m, r, f) => {
      m.position.copy(c).addScaledVector(fw, 0.08 * r * FK());
      m.scale.setScalar(FK() * (0.02 + 0.07 * r));
      fade(f, r, 0.3);
    }, 0.7);
    o.quaternion.setFromUnitVectors(V3(0, 0, 1), fw);
  }
  function slashFx() { // 앞발 치기 '확': 비스듬한 발톱 자국 세 줄
    const c = C.at(legs[1].paw, -0.012, 0.02, 0.03), fw = C.forward(), yaw = Math.atan2(fw.x, fw.z); // 후려친 앞발 앞
    for (let k = -1; k <= 1; k++) {
      const o = spawn(SLASH, '#ffffff', c, 0.4, (m, r, f) => {
        const grow = Math.min(1, r / 0.15);
        m.scale.set(FK() * 0.006 * (1 - 0.5 * r), FK() * 0.075 * grow, FK());
        fade(f, r, 0.35);
      }, 0.9);
      o.rotation.set(0, yaw, 0.7);
      o.position.add(V3(Math.cos(yaw) * k * 0.014, 0, -Math.sin(yaw) * k * 0.014).multiplyScalar(FK()));
    }
  }

  // P 에 더하는 것: hx·hy 머리 · jaw 입 · ear 귀 젖힘 · step 걸음 박자 · gait 다리 흔드는 정도 · down 엎드림
  // lf·lh 앞·뒷다리 더 젖히기(+ 뒤로) · kf·kh 앞·뒷무릎 접기 · lfR·kfR·oR 오른 앞발만 더 (앞발 치기) · spread 앞발 벌리기
  // rx(몸 앞뒤 기울기)는 - 이면 뒷다리 축을 중심으로 일어서고, + 이면 앞다리 축을 중심으로 엎어진다 (발이 땅에 붙어 있게)
  // 실제로 움직이는 빠르기를 알려 주면(setSpeed, 모델 단위/초) 그에 맞춰 걷는다
  let stepPh = 0, speed = 0, hz = 0;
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
    P.hx = 0.75 * high * rise - 0.12 * hit; // 몸이 서도 얼굴은 앞을 봄
    P.lf = -0.7 * rise - 0.2 * hit; // 든 앞발은 앞·위로 쳐들고
    P.kf = 0.85 * rise; // 손목을 굽혀 발톱이 앞을 향함
    P.spread = 0.25 * rise;
    P.sy *= 1 - 0.05 * hit;
  };
  hooks.pose = (P, { state, u, t, dt, once }) => {
    tickFx(dt);
    if (state === 'walk') {
      const want = speed > 0 ? THREE.MathUtils.clamp(speed / (4 * H * Math.sin(walkAmp())), 0.5, 1.8) : 1.0;
      hz = hz > 0 ? hz + (want - hz) * Math.min(1, dt * 8) : want;
      stepPh += dt * hz;
    } else hz = 0;
    P.hx = 0; P.hy = 0; P.jaw = 0; P.ear = 0; P.step = stepPh; P.gait = 0; P.wamp = walkAmp(); P.down = 0;
    P.lf = 0; P.lh = 0; P.kf = 0; P.kh = 0; P.lfR = 0; P.kfR = 0; P.oR = 0; P.spread = 0;
    if (state === 'idle') {
      // 묵직하게 서서 숨 쉬며, 가끔 코를 땅에 대고 킁킁 → 고개를 들어 두리번
      const c = t % 9;
      const sniff = Math.sin(seg(c, 1, 3) * PI);
      P.hx = 0.08 + 0.35 * sniff + Math.sin(t * 0.7) * 0.03;
      P.hy = c > 4.5 && c < 7 ? 0.5 * Math.sin(seg(c, 4.5, 7) * PI * 2) : 0.15 * sniff * Math.sin(t * 9);
      return false;
    }
    if (state === 'sleep') {
      // 배를 깔고 엎드려 앞발 위에 턱을 괴고 쿨쿨 (등이 들썩)
      P.down = 1;
      P.hx = 0.32; P.hy = 0.25;
      P.sy = 1 + 0.03 * Math.sin(t * 1.3);
      P.eyes = 'closed'; P.mouth = 'cat'; P.blink = 0;
      P.ear = 0.3;
      if (once(`z${Math.floor(t / 2.2)}`, 0)) C.drift(zzz, ZMAT, C.at(head, 0, 0.04, 0.03), { life: 1.8, size: 1 + Math.random() * 0.6, v: new THREE.Vector3(0.01, 0.06, 0) });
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
      if (once('thud', 2.3)) slam(0.6);
      return true;
    }
    if (state === 'walk') {
      // 어슬렁: 같은 쪽 뒷발→앞발 순서로 내디딤 · 머리를 어깨보다 낮게 들고 좌우로 흔듦 · 디딜 때마다 어깨 혹이 출렁
      P.gait = 1;
      const ph = stepPh * PI * 2;
      P.y = (0.5 + 0.5 * Math.cos(ph * 2)) * 0.0025;
      P.rz = Math.sin(ph) * 0.03;
      P.hx = 0.12 + Math.cos(ph * 2) * 0.03;
      P.hy = Math.sin(ph) * 0.12;
      return true;
    }
    if (state === 'bite') {
      // 몸을 뒤로 빼며 오른 앞발을 높이 쳐듦(0~0.38) → 앞으로 비스듬히 후려침(0.55 에 닿음) → 내려놓음
      const wind = smooth(seg(u, 0, 0.38));
      const sw = smooth(seg(u, 0.42, 0.56));
      const on = 1 - smooth(seg(u, 0.8, 1.25));
      P.rx = (-0.5 * wind + 0.16 * sw) * on; // 앞을 반쯤 일으켜 무게를 뒤로 (앞발이 머리 위까지 올라가게)
      P.lf = -0.3 * wind * (1 - sw); P.kf = 0.5 * wind * (1 - sw); // 들린 왼 앞발은 가슴 앞에 살짝 굽힘
      P.ry = (0.2 * wind - 0.2 * sw) * on;
      P.z = (-0.008 * wind + 0.022 * sw) * on;
      P.lfR = lerp(-2.3 * wind, -0.35, sw) * on; // 앞발을 머리 높이 위로 쳐들고 손목을 굽혀 발톱이 앞을 향함 (옆으로 뻗으면 손을 흔드는 것 같았다)
      P.kfR = lerp(0.9 * wind, 0.05, sw) * on;
      P.oR = lerp(0.35 * wind, -0.25, sw) * on;
      P.hx = (0.1 * wind - 0.12 * sw) * on + 0.05;
      P.hy = (-0.2 * wind + 0.15 * sw) * on;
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
      P.sy *= 1 - 0.06 * low;
      P.rx = 0.06 * low - 0.16 * roar;
      P.hx = 0.4 * low + 0.08 * roar + Math.sin(u * 50) * 0.025 * roar; // 고개를 쳐들지 않고 앞으로 내밀어 상대를 향해
      P.neck = roar;
      P.hy = Math.sin(u * 23) * 0.06 * roar;
      P.jaw = 0.3 * low + roar;
      P.lf = -0.12 * roar; P.spread = 0.18 * roar; P.kh = 0.15 * low;
      P.ear = -0.6 * Math.max(low, roar);
      P.eyes = 'angry';
      P.mouth = roar > 0.3 ? 'o' : 'grit';
      P.anger = roar;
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
      if (once('s2', 0.95)) slam(0.9);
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
      P.rx = -0.12 * shout;
      P.jaw = shout;
      P.ear = -0.3 * shout;
      P.eyes = shout > 0.3 ? 'closed' : 'angry';
      P.mouth = shout > 0.3 ? 'o' : 'frown';
      if (once('c1', 1.2) || once('c2', 1.5)) roarWave();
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
      if (once('s2', 1.0)) slam(1.1);
      return true;
    }
    if (state === 'notice') { P.hx = -0.2; P.ear = 0.2; }
    if (state === 'angry') { P.hx = 0.2; P.jaw = 0.6; P.ear = -0.5; P.spread = 0.12; }
    return false;
  };

  hooks.apply = (P) => {
    // 몸 기울기를 다리 축에 맞춰: 일어설 땐 뒷다리 축, 엎어질 땐 앞다리 축을 중심으로 돈다 (디딘 발이 미끄러지지 않게)
    const th = core.rotation.x;
    P.red = Math.min(P.red, 0.15); // 화날 때 붉은 기운은 은은하게 (세면 털 전체가 주황색으로 물들었다)
    const zp = th < 0 ? HIND_Z : FRONT_Z;
    const cs = Math.cos(th), sn = Math.sin(th);
    core.position.set(0, H - (H * cs - zp * sn), zp - (H * sn + zp * cs));
    body.position.y -= 0.036 * P.down; // 엎드리면 배를 땅에 붙임
    head.rotation.set(P.hx + 0.1 * P.limp, P.hy, 0);
    jaw.rotation.x = 0.72 * P.jaw;
    head.position.z = 0.104 + 0.014 * (P.neck ?? 0); // 목을 앞으로 쭉 뺌 (포효)
    head.position.y = 0.124 - 0.038 * P.down; // 엎드리면 목을 내려 턱을 앞발 위에 괴게 (고개만 숙이면 머리가 앞발 위에 떠 있었다)
    const open = P.jaw > 0.15;
    for (const f of fangs) f.visible = open;
    mouthIn.visible = open; // 다물면 입속이 입술 아래로 붉게 삐져나왔다
    for (const e of ears) e.rotation.x = -P.ear;
    const rearK = smooth(seg(Math.abs(th), 0.1, 0.6)); // 많이 기울면 들린 쪽 다리는 땅을 놓음
    for (const { g, sx, front, knee, paw } of legs) {
      let a = 0, fold = 0, lift = 0;
      if (P.gait > 0.001) {
        // 같은 쪽 뒷발 → 앞발 순서 (왼 뒷발 0 · 왼 앞발 0.25 · 오른 뒷발 0.5 · 오른 앞발 0.75)
        const off = (front ? 0.25 : 0) + (sx > 0 ? 0.5 : 0);
        const ph = (P.step + off) * PI * 2;
        const amp = (P.wamp ?? 0.32) * P.gait;
        a = Math.sin(ph) * amp;
        const swing = Math.max(0, -Math.cos(ph)); // 발이 앞으로 나가는 동안 1
        fold = swing * (front ? 0.6 : 0.45) * P.gait; // 덜 접음 (많이 접으면 앞발이 말처럼 뒤로 꺾여 배 밑에 숨었다)
        lift = 0.008 * swing * P.gait;
      }
      // 디딘 다리는 몸이 기울어도 땅을 향해 곧게 (일어설 땐 뒷다리, 엎어질 땐 앞다리 · 조금 기울 땐 네 다리 다)
      const planted = (th < 0 && !front) || (th > 0 && front) ? 1 : 1 - rearK;
      const keep = planted * (1 - P.limp) * (1 - P.down);
      const walkDrop = P.gait > 0.001 ? H * (1 - Math.cos(a)) : 0; // 다리를 흔들어도 발이 땅에 붙게 축을 내림
      a += -th * keep;
      a += front ? P.lf : P.lh;
      fold += front ? P.kf : P.kh;
      let out = front ? P.spread : 0;
      if (front && sx > 0) { a += P.lfR; fold += P.kfR; out += P.oR; }
      // 엎드림: 앞다리는 앞으로 뻗어 턱을 괴고, 뒷다리는 허벅지를 앞으로 접어 배 옆에 붙이고 정강이는 뒤로 눕힘
      //   (뒷다리를 뒤로 곧게 뻗으면 막대기 두 개가 꽂힌 것 같았다)
      a += P.down * (front ? -1.25 : -0.95);
      fold += P.down * (front ? 0.15 : 2.45);
      g.rotation.x = a;
      // 쓰러짐: 네 다리 모두 땅 쪽으로 축 처지고 무릎이 살짝 굽음 (양쪽으로 벌리면 위쪽 다리가 하늘로 뻣뻣하게 솟았다)
      a += P.limp * (front ? 0.35 : -0.3);
      fold += P.limp * (front ? 0.55 : -0.45);
      g.rotation.z = sx * out - 0.9 * P.limp;
      g.position.y = H + lift - walkDrop;
      knee.rotation.x = fold;
      // 발바닥: 디딘 발은 땅과 나란히, 들린 발은 손목을 따라 굽음
      paw.rotation.x = -(a + fold + th) * Math.max(keep, P.down) * (1 - P.limp);
    }
  };

  C.api.setSpeed = (v) => { speed = v; };
  return C.api;
}
