// 압정 일각고래: 눈꽃 설산 얼음 호수 한가운데의 필드보스 (Lv56). 통통하고 귀여운 일각고래
// 이마에서 앞으로 비스듬히 솟은 긴 뿔은 은색 나선 무늬 쇠막대이고, 뿔 뿌리에 압정 머리처럼 둥글납작한 빨간 원판이 달려 있어 뿔 전체가 커다란 압정으로 보인다
// 얼음 위로는 윗몸만 나온다: 평소에는 얼음 구멍에서 몸 앞쪽 절반이 비스듬히 솟아 있고 꼬리 쪽은 땅(y=0) 아래에 잠겨 있다
// 몸 둘레 땅에는 깨진 얼음 구멍(짙은 남색 원판 + 삐죽한 얼음 조각)이 모델의 일부로 붙어 있다
// 눈밭·얼음이 밝아서 몸 위쪽은 청회색에 짙은 얼룩 점, 배는 크림색, 윤곽선은 조금 굵게
// 동작 이름·닿는 때(hit)·잠기는 때(sink)는 forestboss.js 가 같은 표에서 읽는다. 잠수(dive) 때 몸을 땅 밑으로 내리고 올리는 것은 바깥 코드가 한다 (여기서는 자세만)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, wobble, lerp, keys, loft, taperTube, at as stationAt } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · sink: 잠수할 때 물속으로 다 들어가는 때 (초)
export const ILGAK_MOTIONS = {
  sleep: { label: '잠 (머리만 내놓고 쿨쿨)', loop: true },
  wake: { label: '깨어남', dur: 2.2 },
  idle: { label: '대기', loop: true },
  walk: { label: '헤엄 (얼음을 가르며)', loop: true },
  bite: { label: '뿔 찌르기', dur: 1.3, hit: 0.55 },
  dive: { label: '얼음 밑 솟구치기', dur: 4.2, hit: 3.0, sink: 0.8 },
  splat: { label: '물 뿜기', dur: 2.2, hit: 1.2 },
  howl: { label: '펭귄 부르기', dur: 2.4, hit: 1.2 },
  phase: { label: '분노', dur: 1.6 },
  burst: { label: '물기둥 (기믹 실패)', dur: 2.0, hit: 1.2 },
  down: { label: '퍼덕퍼덕 (무너짐)', loop: true },
};

// 고래 몸은 제 좌표(몸 축 = z, 주둥이가 +z · 등이 +y)로 만들고, 묶음(whale)을 통째로 기울여 얼음 구멍에 꽂는다
const TILT = 0.87; // 평소 몸을 세운 각도 (땅에서 50도쯤)
const EM0 = -0.07; // 평소 수면(얼음 구멍)을 지나는 몸 자리 (몸 축 z). 작을수록 몸이 많이 나온다
const HEAD_Z = 0.05; // 머리 가운데 (몸 축 z)
const HR = [0.05, 0.048, 0.05]; // 머리 반지름
const HEAD_BOW = 0.45; // 머리를 몸보다 앞으로 숙여 둔 각도 (얼굴이 앞을 보게)
const STOCK_Z = -0.09; // 뒷몸(꼬리자루)이 굽는 자리
const HORN_AT = 0.8, HORN_UP = 0.35, HORN_LEN = 0.1, HORN_GAP = 0.008; // 뿔 뿌리 자리(이마 각도) · 뿔이 얼굴 앞쪽에서 위로 든 각도 · 길이 · 원판이 이마에서 뜬 만큼
const BLOW = [0, 0.0466, -0.0125]; // 숨구멍 자리 (머리 기준)
const HOLE_R = 0.075; // 얼음 구멍 반지름
const TOP = 0.15; // 얼음 위로 나온 머리 꼭대기쯤 (뿔 끝은 0.21쯤)
const LIE_Y = 0.052, LIE_Z = 0.03; // 옆으로 누웠을 때 몸 가운데 높이 · 앞으로 나온 만큼
// 색: 몸 위(청회색) · 등 가운데(조금 짙게) · 배(크림색) · 얼룩 점 · 지느러미 · 압정 머리(빨강) · 쇠 뿔 · 뿔의 나선 홈
const K = { body: '#6f8fb0', deep: '#587899', cream: '#f6ecd2', spot: '#46617f', fin: '#58779b', pin: '#e5484a', steel: '#dfe4ea', groove: '#8c97a6',
  hole: '#1f3358', rim: '#cfe6f5', ice: '#f4fbff', ice2: '#d5ebf8', water: '#bfe8ff' };

export function createIlgak({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '압정 일각고래', motions: ILGAK_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 });
  const { root, core, add, mat, hooks } = C;
  const SPOT = mat(K.spot, 0.85), FIN = mat(K.fin, 0.8), RED = mat(K.pin, 0.45), STEEL = mat(K.steel, 0.3), BLOWM = mat('#2f4360', 0.6);
  const WATER = mat(K.water, 0.2), ICE = mat(K.ice, 0.5), ICE2 = mat(K.ice2, 0.5);
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, vertexColors: true }); // 꼭짓점마다 색을 칠한 재질
  const cB = new THREE.Color(K.body), cD = new THREE.Color(K.deep), cC = new THREE.Color(K.cream);
  const ss = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
  const clamp = THREE.MathUtils.clamp;
  const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
  const UP = new THREE.Vector3(0, 1, 0);
  const LINE = 0.0024; // 몸 윤곽선 굵기 (밝은 눈밭에서 또렷하게)
  // 살갗 색: 위는 청회색(등 가운데는 조금 짙게), 아래는 크림색. sy: 아래 -1 ~ 위 1
  const skin = (c, sy) => c.copy(cB).lerp(cD, 0.35 * ss(sy, 0.45, 1)).lerp(cC, ss(-sy, 0.05, 0.32));
  const paintGeo = (g, fn) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { fn(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  // 정해진 난수 (만들 때마다 같은 모양)
  const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

  // ── 고래 묶음: 이것을 기울이고 올리고 내려 얼음 구멍에 꽂는다 ──
  const whale = new THREE.Group();
  whale.name = '고래';
  core.add(whale);

  // 앞몸: 통통한 몸통. 앞끝은 머리 공 속에, 뒤끝은 뒷몸 이음 공 속에 숨는다
  const ST = [
    { z: -0.1, w: 0.036, ht: 0.034, hb: 0.034, y: 0 },
    { z: -0.07, w: 0.046, ht: 0.043, hb: 0.044, y: 0 },
    { z: -0.03, w: 0.052, ht: 0.048, hb: 0.05, y: 0 },
    { z: 0.01, w: 0.052, ht: 0.048, hb: 0.05, y: 0 },
    { z: 0.045, w: 0.046, ht: 0.044, hb: 0.045, y: 0 },
    { z: 0.07, w: 0.03, ht: 0.03, hb: 0.03, y: 0 },
  ];
  add(loft(ST, (c, sy) => skin(c, sy)), PAINT, whale, '몸', LINE);
  // 얼룩 점: 납작한 짙은 점을 겉면에 살짝 묻어 붙임
  const spot = (parent, p, n, r) => {
    const m = add(sph(1, 10, 6).scale(r, r * 0.3, r), SPOT, parent, '얼룩 점', 0);
    m.userData.noOutline = true;
    m.castShadow = false;
    m.position.copy(p).addScaledVector(n, -r * 0.12);
    m.quaternion.setFromUnitVectors(UP, n);
  };
  // 몸통 겉면의 자리: z 자리 · a 둘레각 (PI/2 가 등 꼭대기, 0 과 PI 가 옆구리)
  const onBody = (z, a) => {
    const r = stationAt(ST, z), ca = Math.cos(a), sa = Math.sin(a);
    const ex = Math.sign(ca) * Math.abs(ca) ** (2 / 2.6), ey = Math.sign(sa) * Math.abs(sa) ** (2 / 2.6), h = sa > 0 ? r.ht : r.hb;
    return { p: new THREE.Vector3(r.w * ex, r.y + h * ey, z), n: new THREE.Vector3(Math.sign(ex) * Math.abs(ex) ** 1.6 / r.w, Math.sign(ey) * Math.abs(ey) ** 1.6 / h, 0).normalize() };
  };
  for (const [z, a, r] of [[-0.062, 1.2, 0.0062], [-0.05, 2.25, 0.0075], [-0.034, 0.45, 0.0058], [-0.022, 1.75, 0.0068], [-0.012, 2.75, 0.0055],
    [0.0, 0.95, 0.0075], [0.012, 2.2, 0.006], [0.02, 0.3, 0.005], [0.03, 1.5, 0.0058], [-0.045, 0.2, 0.0052], [-0.03, 2.9, 0.006]]) {
    const { p, n } = onBody(z, a);
    spot(whale, p, n, r);
  }

  // 가슴지느러미 둘: 옆구리 아래의 작고 납작한 지느러미
  const fins = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.046, -0.02, 0.004);
    whale.add(g);
    add(sph(1, 16, 10).scale(0.021, 0.0048, 0.0125).translate(s * 0.017, 0, -0.004), FIN, g, '가슴지느러미', 0.0018);
    return { g, s };
  });

  // 뒷몸(꼬리자루): 여기를 굽혀 꼬리를 친다. 이음매는 둥근 공으로 덮음
  const stock = new THREE.Group();
  stock.position.set(0, 0, STOCK_Z);
  whale.add(stock);
  const ST_T = [
    { z: -0.078, w: 0.008, ht: 0.008, hb: 0.008, y: 0.002 },
    { z: -0.07, w: 0.014, ht: 0.013, hb: 0.012, y: 0.002 },
    { z: -0.04, w: 0.026, ht: 0.024, hb: 0.023, y: 0.001 },
    { z: -0.01, w: 0.036, ht: 0.034, hb: 0.034, y: 0 },
    { z: 0.012, w: 0.036, ht: 0.034, hb: 0.034, y: 0 },
  ];
  add(loft(ST_T, (c, sy) => skin(c, sy)), PAINT, stock, '뒷몸', LINE);
  add(paintGeo(sph(1, 22, 16).scale(0.0375, 0.0355, 0.03), (c, x, y) => skin(c, y / 0.0355)), PAINT, stock, '뒷몸 이음', 0.0016);
  // 꼬리지느러미: 고래답게 옆으로 넓적한 두 갈래
  const fluke = new THREE.Group();
  fluke.position.set(0, 0.002, -0.074);
  stock.add(fluke);
  add(mergeGeometries([-1, 1].map((s) => sph(1, 16, 8).scale(0.023, 0.0042, 0.0135).rotateY(s * 0.5).translate(s * 0.017, 0, -0.008))), FIN, fluke, '꼬리지느러미', 0.0018);

  // ── 머리: 둥근 공. 몸보다 앞으로 숙여 두어 얼굴이 앞을 본다 ──
  const head = new THREE.Group();
  head.position.set(0, 0, HEAD_Z);
  whale.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: HR };
  add(paintGeo(sph(1, 36, 28).scale(...HR), (c, x, y) => skin(c, y / HR[1] + 0.08)), PAINT, head, '머리', LINE); // 눈 높이는 청회색, 입 언저리부터 크림색
  C.makeFace(HEAD, { eye: 0.03, gap: 0.026, y: 0.006, sclera: 0.62, mouthY: -0.017, mouthW: 0.016, blush: [0.036, -0.008, 0.013] }); // 몸이 짙어 눈 뒤에 흰자를 댐
  // 머리 겉면의 자리: 가운데에서 d 쪽
  const onHead = (dx, dy, dz) => {
    const d = new THREE.Vector3(dx, dy, dz).normalize();
    const p = new THREE.Vector3(d.x * HR[0], d.y * HR[1], d.z * HR[2]);
    return { p, n: new THREE.Vector3(p.x / HR[0] ** 2, p.y / HR[1] ** 2, p.z / HR[2] ** 2).normalize() };
  };
  for (const [dx, dy, dz, r] of [[0.75, 0.6, -0.3, 0.0068], [-0.7, 0.68, -0.15, 0.0075], [0.42, 0.85, -0.55, 0.0055], [-0.35, 0.8, -0.65, 0.0062],
    [0.9, 0.3, 0.05, 0.005], [-0.92, 0.32, -0.25, 0.0055], [0.05, 0.7, -0.75, 0.0065]]) {
    const { p, n } = onHead(dx, dy, dz);
    spot(head, p, n, r);
  }
  // 숨구멍: 머리 꼭대기 조금 뒤
  {
    const { p, n } = onHead(BLOW[0], BLOW[1], BLOW[2]);
    const m = add(sph(1, 12, 8).scale(0.0062, 0.0016, 0.0042), BLOWM, head, '숨구멍', 0);
    m.userData.noOutline = true;
    m.userData.noRed = true;
    m.castShadow = false;
    m.position.copy(p).addScaledVector(n, 0.0002);
    m.quaternion.setFromUnitVectors(UP, n);
  }

  // ── 압정 뿔: 이마에 박힌 커다란 압정. 빨간 둥글납작한 머리 + 은색 나선 무늬 쇠막대 (묶음의 +y 가 뿔이 뻗는 쪽) ──
  const horn = new THREE.Group();
  horn.position.set(0, HR[1] * Math.sin(HORN_AT), HR[2] * Math.cos(HORN_AT));
  horn.rotation.x = PI / 2 - HORN_UP;
  head.add(horn);
  {
    const R0 = 0.0064, R1 = 0.0022, Y0 = HORN_GAP + 0.003; // 쇠막대 뿌리·끝 굵기 · 원판 위에서 시작하는 높이
    const neck = add(new THREE.CylinderGeometry(0.0066, 0.0066, 0.016, 12).translate(0, HORN_GAP - 0.008, 0), STEEL, horn, '압정 목', 0.0014); // 이마에 박힌 짧은 목
    const disc = add(mergeGeometries([
      new THREE.CylinderGeometry(0.017, 0.0176, 0.004, 26).translate(0, HORN_GAP, 0),
      sph(1, 26, 10).scale(0.017, 0.0062, 0.017).translate(0, HORN_GAP + 0.002, 0),
    ]), RED, horn, '압정 머리', 0.002);
    const pin = add(mergeGeometries([
      new THREE.CylinderGeometry(R1, R0, HORN_LEN, 14).translate(0, Y0 + HORN_LEN / 2, 0),
      sph(R1, 14, 8).translate(0, Y0 + HORN_LEN, 0),
    ]), STEEL, horn, '쇠 뿔', 0.0018);
    // 나선 홈: 쇠막대를 감아 올라가는 가는 줄
    const pts = [];
    for (let i = 0; i <= 44; i++) {
      const k = i / 44, a = k * PI * 2 * 4.5, r = lerp(R0, R1, 0.04 + 0.9 * k) + 0.0002;
      pts.push([Math.cos(a) * r, Y0 + HORN_LEN * (0.04 + 0.9 * k), Math.sin(a) * r]);
    }
    const groove = add(taperTube(pts, (k) => lerp(0.0012, 0.0007, k), (c) => c.set(K.groove), { n: 110, seg: 6 }), PAINT, horn, '뿔 나선', 0);
    groove.userData.noOutline = true;
    groove.castShadow = false;
    for (const m of [neck, disc, pin, groove]) m.userData.noRed = true; // 화나도 쇠와 압정 머리는 제 색 그대로
  }

  // ── 깨진 얼음 구멍: 짙은 남색 물 + 밝은 얼음 테 + 둘레의 삐죽한 얼음 조각. 몸이 기울거나 찌부러져도 그대로 있게 root 에 바로 붙임 ──
  const hole = new THREE.Group();
  hole.name = '얼음 구멍';
  root.add(hole);
  {
    const flat = (geo, color, y, nm) => {
      const m = add(geo.rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), hole, nm, 0);
      m.userData.noOutline = true;
      m.castShadow = false;
      m.position.y = y;
      return m;
    };
    flat(new THREE.CircleGeometry(HOLE_R, 32), K.hole, 0.001, '구멍 물');
    // 깨진 가장자리: 안쪽은 구멍 둘레, 바깥쪽은 들쭉날쭉
    const rim = new THREE.RingGeometry(HOLE_R - 0.003, HOLE_R + 0.012, 36, 1), rp = rim.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const x = rp.getX(i), y = rp.getY(i), r = Math.hypot(x, y);
      if (r > HOLE_R + 0.005) { const j = Math.round((Math.atan2(y, x) / (PI * 2) + 1) * 36) % 36, k = (HOLE_R + 0.005 + 0.012 * rnd(j, 5)) / r; rp.setXY(i, x * k, y * k); }
    }
    flat(rim, K.rim, 0.0016, '구멍 테');
  }
  const SHARD_N = 9;
  const shards = Array.from({ length: SHARD_N }, (_, i) => {
    const a = (i / SHARD_N) * PI * 2 + (rnd(i, 1) - 0.5) * 0.35, rad = HOLE_R + 0.006 + 0.008 * rnd(i, 2);
    const h = 0.018 + 0.018 * rnd(i, 3), r = 0.009 + 0.006 * rnd(i, 4);
    const g = new THREE.Group(); // 구멍 둘레의 자리 (+z 가 바깥쪽)
    g.position.set(Math.sin(a) * rad, 0, Math.cos(a) * rad);
    g.rotation.y = a;
    hole.add(g);
    const geo = new THREE.ConeGeometry(r, h, 4).rotateY(rnd(i, 6) * PI).scale(1, 1, 0.55 + 0.4 * rnd(i, 7)).translate(0, h / 2 - 0.003, 0);
    const m = add(geo, i % 3 === 1 ? ICE2 : ICE, g, '얼음 조각', 0.0013);
    const lean = 0.3 + 0.45 * rnd(i, 8); // 바깥으로 기운 만큼
    m.rotation.set(lean, 0, (rnd(i, 9) - 0.5) * 0.5);
    return { g, m, lean, ph: rnd(i, 10) * 6, amp: 0, age: 9 };
  });
  // 얼음 조각 들썩: amp 만큼 튀었다 잦아듦
  const kick = (amp = 1) => { for (const s of shards) { s.amp = amp * (0.6 + Math.random() * 0.7); s.age = -Math.random() * 0.08; } };
  const kickOne = (amp = 0.6) => { const s = shards[Math.floor(Math.random() * shards.length)]; s.amp = amp; s.age = 0; };

  // ── 효과: 물방울(솟았다 떨어짐) · 얼음 부스러기 ──
  const DROP = sph(0.0042, 10, 8).scale(0.85, 1.25, 0.85), ICE_BIT = new THREE.IcosahedronGeometry(0.005, 0);
  // 숨구멍에서 물을 뿜음: n 방울 · power 세기 (1 이면 머리 위로 손 한 뼘쯤)
  const spout = (n, power = 1) => {
    const p = C.at(head, ...BLOW);
    for (let i = 0; i < n; i++) {
      C.fall(DROP, WATER, p.clone(), new THREE.Vector3((Math.random() - 0.5) * 0.24, 0.55 + Math.random() * 0.4, (Math.random() - 0.5) * 0.24).multiplyScalar(power), { life: 1.2, spin: 6, outline: false });
    }
  };
  const splash = (n, speed = 0.3) => C.chips(DROP, [WATER], core, 0.012, n, speed, false); // 구멍에서 사방으로 튀는 물방울
  const iceChips = (n, speed = 0.3) => C.chips(ICE_BIT, [ICE, ICE2], core, 0.012, n, speed, false); // 튀는 얼음 부스러기
  const snowDust = (n, size = 0.6) => C.dust(core, 0.004, n, { size, spread: HOLE_R + 0.01, speed: 0.14 });

  hooks.lie = 0;
  hooks.back = 0;
  hooks.topY = TOP;
  hooks.sweatAt = [0.045, 0.125, 0.085];
  hooks.bangX = 0.06;
  hooks.angerX = -0.06;
  hooks.markZ = 0.05;
  hooks.breath = 1.6;
  hooks.dust = 'snow';
  hooks.hitFx = () => { splash(5, 0.25); iceChips(3, 0.25); kick(0.5); };
  hooks.dieFx = () => { splash(12, 0.35); iceChips(8, 0.3); C.puffs(core, 0.02, 6, { size: 0.9, spread: 0.04 }); kick(1); };

  // P 에 더하는 것: tilt 몸을 세운 각도 (PI/2 면 곧추섬) · em 수면을 지나는 몸 자리 (작을수록 많이 나옴)
  // hx·hy·hz 머리 (+hx 숙임) · fin 가슴지느러미 들기 · tw 뒷몸을 등 쪽으로 굽힘 · twY 뒷몸을 옆으로 굽힘 · fl 꼬리지느러미
  // roll 몸 축 둘레로 돌기 · out 온몸이 얼음 위로 나와 옆으로 누움 (0~1) · ice 얼음 조각이 계속 들썩이는 정도
  let swim = 0, speed = 0, beat = 0, lastStroke = 0, lastSnore = 0;
  const HX_UP = HORN_UP - HEAD_BOW; // 몸을 곧추세웠을 때 뿔이 하늘을 곧게 가리키는 머리 각도
  hooks.pose = (P, { state, u, t, dt, once }) => {
    if (state === 'walk') {
      const want = speed > 0 ? clamp(0.6 + speed * 1.1, 0.6, 1.7) : 1.0; // 빨리 갈수록 넘실대는 박자도 빨라짐
      beat = beat > 0 ? beat + (want - beat) * Math.min(1, dt * 8) : want;
      swim += dt * beat;
    } else beat = 0;
    Object.assign(P, { tilt: TILT, em: EM0, hx: 0, hy: 0, hz: 0, roll: 0, out: 0, ice: 0, twY: 0,
      fin: 0.15 * Math.sin(t * 1.8), tw: 0.12 * Math.sin(t * 1.5), fl: 0.2 * Math.sin(t * 1.5 - 0.8) });
    if (state === 'idle') {
      // 윗몸이 물결에 맞춰 살랑 · 가끔 두리번(3.5~6) → 지느러미를 파닥(6.8)
      const c = t % 8;
      const look = c > 3.5 && c < 6 ? Math.sin(seg(c, 3.5, 6) * PI * 2) : 0;
      P.rz = 0.035 * Math.sin(t * 1.3);
      P.tilt = TILT + 0.03 * Math.sin(t * 0.9);
      P.em = EM0 + 0.005 * Math.sin(t * 1.6);
      P.hx = 0.03 * Math.sin(t * 0.8);
      P.hy = 0.35 * look;
      P.hz = -0.1 * look;
      P.fin += 0.7 * Math.sin(seg(c, 6.8, 7.3) * PI * 3) * (1 - seg(c, 6.8, 7.3));
      return false;
    }
    if (state === 'sleep') {
      // 더 낮게 잠겨 머리와 뿔만 내놓고 쿨쿨 · 숨구멍에서 가끔 작은 물방울
      P.tilt = 0.75;
      P.em = 0.002 + 0.004 * Math.sin(t * 1.3);
      P.hx = 0.1;
      P.rz = 0.02 * Math.sin(t * 0.65);
      P.eyes = 'closed'; P.blink = 0; P.mouth = 'cat';
      const n = Math.floor(u / 3.4);
      if (n !== lastSnore) { lastSnore = n; if (n > 0) spout(2, 0.45); }
      return true;
    }
    if (state === 'wake') {
      // 눈을 뜨고(0.35) 쑥 올라와(0.4~1.1) 머리를 부르르 털어 물을 떨구고(1.1~1.55) → 뿔을 들고 한 번 욺(1.6~2.15)
      const up = smooth(seg(u, 0.4, 1.1));
      P.tilt = lerp(0.75, TILT, up);
      P.em = lerp(0.002, EM0, up);
      P.hx = 0.1 * (1 - up);
      if (u < 0.35) { P.eyes = 'closed'; P.blink = 0; }
      const shake = Math.sin(seg(u, 1.1, 1.55) * PI);
      P.hy = Math.sin(u * 42) * 0.26 * shake;
      P.hz = Math.sin(u * 42 + 0.6) * 0.12 * shake;
      P.fin += 0.6 * shake;
      const cry = Math.sin(seg(u, 1.6, 2.15) * PI);
      P.tilt += 0.2 * cry; P.hx -= 0.3 * cry;
      if (cry > 0.3) { P.mouth = 'o'; P.eyes = 'angry'; }
      if (once('rise', 0.75)) { splash(5, 0.25); kick(0.6); }
      if (once('drip1', 1.15) || once('drip2', 1.35)) splash(3, 0.2);
      if (once('blow', 1.75)) spout(5, 0.8);
      return true;
    }
    if (state === 'walk') {
      // 헤엄: 윗몸을 앞으로 기울이고 좌우로 넘실 · 구멍 둘레 얼음 조각이 들썩
      const ph = swim * PI * 2, stroke = Math.floor(swim * 2);
      if (stroke !== lastStroke) { // 한 번 넘실댈 때마다 얼음이 튀고 눈가루가 인다
        lastStroke = stroke;
        kickOne(0.7);
        snowDust(2, 0.4);
        if (stroke % 2) splash(1, 0.2);
      }
      P.tilt = TILT - 0.27 + 0.05 * Math.sin(ph * 2);
      P.em = EM0 + 0.007 * Math.sin(ph * 2 + 1);
      P.rz = Math.sin(ph) * 0.13;
      P.ry = Math.sin(ph + 0.6) * 0.07;
      P.hy = -Math.sin(ph) * 0.1;
      P.hz = -Math.sin(ph) * 0.08;
      P.fin = 0.5 * Math.sin(ph * 2);
      P.tw = 0.3 * Math.sin(ph * 2 - 1);
      P.fl = 0.4 * Math.sin(ph * 2 - 1.8);
      P.ice = 1;
      return true;
    }
    if (state === 'bite') {
      // 몸을 뒤로 젖혔다가(0~0.4) 0.55초에 뿔을 앞으로 쭉 → 제자리
      const wind = smooth(seg(u, 0, 0.4));
      const sw = seg(u, 0.43, 0.55) ** 1.6;
      const on = 1 - smooth(seg(u, 0.8, 1.25));
      P.tilt = TILT + lerp(0.3 * wind, -0.37, sw) * on; // 찌를 땐 몸을 앞으로 눕힘
      P.em = EM0 + lerp(0.012 * wind, -0.03, sw) * on; // 몸이 앞으로 쑥 나옴
      P.hx = lerp(-0.2 * wind, 0.3, sw) * on; // 뿔이 곧게 앞을 가리키게
      P.z = lerp(-0.012 * wind, 0.016, sw) * on;
      P.fin = lerp(0.5 * wind, -0.6, sw) * on;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (u > 0.55 && u < 0.9) { const w = wobble(u - 0.55, 7, 30); P.hx += 0.06 * w; }
      if (once('hit', ILGAK_MOTIONS.bite.hit)) { splash(5, 0.3); iceChips(3, 0.25); kick(0.8); snowDust(3, 0.45); }
      return true;
    }
    if (state === 'dive') {
      // 고개를 숙이며 물속으로(0~sink) → 물속에서 뿔을 위로 곧추세워 둠 → hit 에 뿔을 하늘로 세운 채 솟구침(몸이 평소보다 높이) → 천천히 평소 자세로
      // 몸을 땅 밑으로 내리고 올리는 것은 바깥 코드가 한다 (forestboss.js sinkY: hit 뒤 0.3초에 걸쳐 올라옴)
      const M = ILGAK_MOTIONS.dive, h = M.hit;
      const nod = smooth(seg(u, 0, M.sink));
      const up = smooth(seg(u, M.sink, M.sink + 0.4));
      const back = smooth(seg(u, h + 0.55, M.dur - 0.05));
      P.tilt = lerp(lerp(lerp(TILT, 0.3, nod), PI / 2, up), TILT, back);
      P.em = lerp(lerp(lerp(EM0, 0.04, nod), -0.12, up), EM0, back);
      P.hx = lerp(lerp(0.5 * nod, HX_UP, up), 0, back);
      P.fin = lerp(-0.5 * nod, 0.8 * (1 - back), up);
      P.tw = 0.5 * Math.sin(u * 9) * nod * (1 - up);
      P.y = 0.025 * Math.sin(seg(u, h + 0.05, h + 0.75) * PI); // 솟구친 힘으로 조금 더 떴다 내려앉음
      if (u > h + 0.3 && u < h + 0.9) { const w = wobble(u - h - 0.3, 6, 24); P.sy = 1 + 0.07 * w; P.sxz = 1 - 0.04 * w; }
      if (u < h + 0.8) { P.eyes = 'angry'; P.mouth = u > h ? 'o' : 'grit'; }
      if (once('in', 0.1)) { splash(6, 0.25); kick(0.7); } // 바깥 코드가 몸을 아직 거의 안 내렸을 때 (늦으면 물방울이 땅 밑에서 나온다)
      if (once('out', h + 0.28)) { splash(14, 0.42); spout(5, 0.9); iceChips(7, 0.35); kick(1.3); snowDust(8, 0.65); }
      return true;
    }
    if (state === 'splat') {
      // 몸을 부풀렸다가(0.15~1.1, 부들부들) 1.2초에 숨구멍으로 물을 뿜음 → 홀쭉해졌다 제자리
      const puff = smooth(seg(u, 0.15, 1.0)) * (1 - smooth(seg(u, 1.14, 1.24)));
      const shot = u >= 1.2 ? wobble(u - 1.2, 5, 22) : 0;
      P.sxz = 1 + 0.13 * puff - 0.07 * shot;
      P.sy = 1 - 0.05 * puff + 0.1 * shot;
      P.tilt = TILT + 0.12 * puff;
      P.em = EM0 + 0.016 * puff - 0.016 * shot;
      P.hx = 0.12 * puff - 0.18 * Math.max(0, shot);
      P.x = Math.sin(u * 50) * 0.0015 * puff * seg(u, 0.6, 1.1);
      P.fin = 0.5 * puff - 0.6 * Math.max(0, shot);
      if (u < 1.2) { P.eyes = 'squint'; P.mouth = 'cat'; } else if (u < 1.75) { P.eyes = 'happy'; P.mouth = 'o'; }
      if (once('shot', ILGAK_MOTIONS.splat.hit)) { spout(14, 1.3); C.puffs(head, 0.055, 5, { size: 0.8, spread: 0.02, rise: 0.12 }); kick(0.6); }
      if (once('shot2', 1.34)) spout(6, 1.05);
      if (once('shot3', 1.5)) spout(4, 0.8);
      return true;
    }
    if (state === 'howl') {
      // 고개를 들고(0.15~0.55) 뿔을 좌우로 흔들며 울음 (1.2초에 부름) → 제자리
      const up = smooth(seg(u, 0.15, 0.55)) * (1 - smooth(seg(u, 1.9, 2.3)));
      const sway = Math.sin((u - 0.55) * PI * 3) * smooth(seg(u, 0.55, 0.8)) * (1 - smooth(seg(u, 1.8, 2.0)));
      P.tilt = TILT + 0.22 * up;
      P.em = EM0 - 0.012 * up;
      P.hx = -0.38 * up;
      P.hy = 0.3 * sway;
      P.hz = -0.15 * sway;
      P.rz = 0.12 * sway;
      P.fin = 0.7 * up;
      if (up > 0.5) { P.eyes = 'closed'; P.blink = 0; P.mouth = 'o'; }
      if (once('call', ILGAK_MOTIONS.howl.hit)) { spout(5, 0.8); C.puffs(head, 0.055, 5, { size: 0.7, spread: 0.02, rise: 0.1 }); kick(0.5); }
      return true;
    }
    if (state === 'phase') {
      // 뿔을 높이 들고 몸을 부르르(0.1~1.5) · 꼬리지느러미가 몸 뒤에서 잠깐 물 밖으로 나와(0.45~) 0.95초에 철썩
      const rise = smooth(seg(u, 0.1, 0.4)) * (1 - smooth(seg(u, 1.3, 1.58)));
      const flip = smooth(seg(u, 0.45, 0.7)) * (1 - smooth(seg(u, 1.1, 1.3)));
      P.tilt = TILT + 0.38 * rise;
      P.em = EM0 - 0.02 * rise;
      P.hx = -0.25 * rise + Math.sin(u * 46) * 0.03 * rise;
      P.rz = Math.sin(u * 52) * 0.04 * rise;
      P.x = Math.sin(u * 64) * 0.002 * rise;
      P.fin = 0.8 * rise + Math.sin(u * 40) * 0.2 * rise;
      P.tw = lerp(P.tw, keys(u, [[0.45, 1.2], [0.7, 2.15], [0.86, 2.2], [0.95, 1.45], [1.1, 1.6]]), flip); // 꼬리를 등 쪽으로 말아 올렸다 내려침
      P.fl = lerp(P.fl, -0.4, flip);
      P.anger = rise; P.red = 0.5 * rise;
      P.eyes = 'angry'; P.mouth = rise > 0.3 ? 'o' : 'grit';
      if (once('up', 0.6)) splash(4, 0.25);
      if (once('slap', 0.95)) { C.chips(DROP, [WATER], fluke, 0, 8, 0.3, false); iceChips(4, 0.3); kick(1); snowDust(4, 0.5); }
      return true;
    }
    if (state === 'burst') {
      // 기믹 실패: 깊이 숙였다(0.15~1.05) 1.2초에 크게 솟으며 철썩 → 제자리
      const low = keys(u, [[0, 0], [0.15, 0], [0.9, 1], [1.08, 1], [1.2, -1], [1.5, -0.8], [1.95, 0]]); // 1 깊이 숙임 · -1 크게 솟음
      const d = Math.max(0, low), r = Math.max(0, -low);
      P.tilt = TILT - 0.35 * d + 0.55 * r;
      P.em = EM0 + 0.1 * d - 0.055 * r;
      P.hx = 0.4 * d - 0.25 * r;
      P.fin = -0.5 * d + 0.9 * r;
      P.eyes = 'angry'; P.mouth = r > 0.5 ? 'o' : 'grit';
      if (u > 1.2 && u < 1.6) { const w = wobble(u - 1.2, 6, 28); P.sy = 1 + 0.08 * w; P.sxz = 1 - 0.04 * w; }
      if (once('bang', ILGAK_MOTIONS.burst.hit)) { splash(16, 0.45); spout(6, 1); iceChips(8, 0.38); kick(1.4); snowDust(9, 0.7); }
      return true;
    }
    if (state === 'down') {
      // 무너짐: 온몸이 얼음 위로 튀어나와(0~0.5) 옆으로 누워 꼬리를 퍼덕임 (꼬리까지 다 보임 · 뿔은 땅에 눕고 눈은 뱅글) → 5.5~5.95초에 다시 구멍으로
      const f = smooth(seg(u, 0, 0.5)) * (1 - smooth(seg(u, 5.5, 5.95)));
      const flap = Math.sin(u * 9.5);
      P.out = f;
      P.y = 0.05 * Math.sin(seg(u, 0, 0.5) * PI) + 0.005 * Math.abs(flap) * f; // 펄쩍 튀어나옴 · 퍼덕일 때마다 몸이 통통
      if (u > 0.45 && u < 0.9) P.sy = 1 - 0.1 * wobble(u - 0.45, 6, 22); // 철퍼덕
      P.twY = -(0.15 + 0.55 * Math.max(0, flap)) * f; // 누운 채 꼬리를 위로 들었다 철썩
      P.tw = 0.12 * Math.sin(u * 9.5 + 1) * f;
      P.fl = 0.5 * flap * f;
      P.hx = 0.1 * f;
      P.hy = (-0.35 + 0.07 * Math.sin(u * 3.1)) * f; // 뿔이 땅 쪽으로 처짐
      P.hz = 0.08 * Math.sin(u * 2.3) * f;
      P.fin = (0.5 + 0.5 * Math.sin(u * 13)) * f;
      P.roll = 0.05 * Math.sin(u * 2.2) * f;
      if (f > 0.4) { P.eyes = 'dizzy'; P.mouth = 'wavy'; P.blink = 1; }
      if (once('leap', 0.08)) { splash(10, 0.38); iceChips(5, 0.3); kick(1.2); }
      if (once('thud', 0.45)) { snowDust(8, 0.6); splash(4, 0.25); }
      if (once('back', 5.85)) { splash(8, 0.32); kick(0.9); }
      return true;
    }
    if (state === 'hit') {
      // 맞음: 번쩍하며 수면을 축으로 뒤로 움찔 (구멍 밖으로 밀려나지 않게 자리는 그대로)
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 26);
      P.sy = 1 - 0.2 * w;
      P.sxz = 1 + 0.12 * w;
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.rx = -0.3 * Math.exp(-5 * u);
      P.fin = 0.8 * Math.exp(-4 * u);
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
      return true;
    }
    if (state === 'die') {
      // 쓰러짐: 번쩍 → 어질어질 흔들리다 뿔을 세운 채 천천히 가라앉음 (뿔 끝이 마지막에 쏙) → 물보라
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      { const w = wobble(u, 6, 26); P.sy = 1 - 0.2 * w; P.sxz = 1 + 0.12 * w; }
      const down = smooth(seg(u, 0.35, 1.5));
      P.tilt = lerp(TILT, 1.35, down);
      P.em = lerp(EM0, 0.23, down);
      P.hx = -0.15 * down;
      P.rz = 0.09 * Math.sin(u * 5) * (1 - down);
      P.hy = 0.2 * Math.sin(u * 4) * (1 - down);
      P.fin = -0.5 * down;
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.mouth = 'wavy';
      P.blink = 1;
      if (u > 1.45) P.show = 1 - smooth(seg(u, 1.45, 1.7)); // 다 잠긴 뒤 구멍도 함께 사라짐
      if (once('glug', 0.9)) splash(4, 0.2);
      if (once('puff', 1.4)) hooks.dieFx();
      return true;
    }
    if (state === 'notice') { P.hx = -0.2; P.fin = 0.8; P.em = EM0 - 0.01; }
    if (state === 'angry') { P.tilt = TILT + 0.12; P.hx = -0.1; P.fin = 0.6 + 0.3 * Math.sin(u * 40); }
    return false;
  };

  const headAt = new THREE.Vector3();
  hooks.apply = (P, { t, dt }) => {
    P.red = Math.min(P.red, 0.5); // 크림색 배가 너무 붉어지지 않게
    // 몸 묶음: 수면을 지나는 자리(em)가 구멍 한가운데에 오도록 기울여 꽂는다. 누울 때(out)는 눕힌 채 얼음 위로
    const f = P.out, tilt = lerp(P.tilt, 0, f);
    whale.rotation.set(-tilt, 0, (PI / 2) * f + P.roll);
    whale.position.set(0, lerp(-P.em * Math.sin(P.tilt), LIE_Y, f), lerp(-P.em * Math.cos(P.tilt), LIE_Z, f));
    head.rotation.set(HEAD_BOW + P.hx, P.hy, P.hz);
    stock.rotation.set(P.tw, P.twY, 0);
    fluke.rotation.x = P.fl;
    for (const { g, s } of fins) g.rotation.set(0, s * 0.3, -s * (0.5 - 0.75 * P.fin)); // 평소엔 아래로 처지고, 들면 옆으로 펴짐
    // 얼음 구멍: 나타나고 사라질 때 몸과 함께 · 조각은 튀었다 잦아듦
    hole.scale.setScalar(Math.max(0, P.show));
    for (const s of shards) {
      s.age += dt;
      const hop = s.age > 0 ? s.amp * Math.exp(-5 * s.age) * Math.abs(Math.sin(14 * s.age)) : 0;
      const bob = P.ice * Math.abs(Math.sin(t * 7 + s.ph)) * 0.5;
      s.g.position.y = 0.007 * hop + 0.004 * bob;
      s.m.rotation.x = s.lean + 0.25 * hop + 0.12 * bob;
    }
    // 화남·느낌표는 머리 위에 (머리가 솟거나 잠기면 함께 움직임)
    head.updateWorldMatrix(true, false);
    root.worldToLocal(headAt.setFromMatrixPosition(head.matrixWorld));
    hooks.topY = Math.max(0.03, headAt.y + 0.06) - P.y; // 표시를 그릴 때 P.y 를 다시 더하므로 여기서 뺌
    hooks.markZ = headAt.z;
    hooks.bangX = 0.06 + headAt.x;
    hooks.angerX = -0.06 + headAt.x;
  };

  // 바깥(forestboss.js)이 부름
  C.api.setSpeed = (v) => { speed = v; }; // 실제로 움직이는 빠르기 (모델 단위/초) 에 넘실대는 박자를 맞춤
  return C.api;
}
