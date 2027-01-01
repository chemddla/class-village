// 실로폰 큰사슴: 눈꽃 설산 자작나무 빈터의 필드보스 (Lv52). 어깨가 높고 엉덩이가 낮은 듬직한 큰사슴
// 넓적한 손바닥 뿔 두 짝 사이에 가로 막대를 걸고, 거기에 길이가 다른 고드름 건반 다섯 개(도·레·미·솔·라)를 실로폰처럼 매달았다
// 길수록 낮은 소리: 도가 가장 길고 라가 가장 짧다. 앞에서 마주 보면 왼쪽(-x)부터 도 → 라
// 눈밭에서 잘 보이게 몸은 짙은 밤갈색 · 다리 아래쪽과 주둥이는 크림색 · 목 아래 턱수염 · 등과 뿔 위에 눈이 조금 쌓임
// 동작 이름·닿는 때(hit·run·hits)는 forestboss.js 가 같은 표에서 읽는다. 기믹(건반 울리기)은 바깥에서 setChime 으로 건반을 밝힌다
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, wobble, lerp, loft, taperTube, furGeo, at as stationAt, topAt } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · run: 달리는 동안 (바깥 코드가 앞으로 옮김) · hits: 쿵 내려찍는 때
export const SILO_MOTIONS = {
  sleep: { label: '잠 (다리 접고 쿨쿨)', loop: true },
  wake: { label: '깨어남', dur: 2.2 },
  idle: { label: '대기', loop: true },
  walk: { label: '걷기 (뚜벅뚜벅)', loop: true },
  bite: { label: '뿔로 툭', dur: 1.3, hit: 0.55 },
  dash: { label: '뿔 들이받기', dur: 2.5, run: [1.0, 1.75] },
  quake: { label: '울림 고리', dur: 3.0, hits: [1.15, 1.8, 2.45] },
  phase: { label: '분노', dur: 1.6 },
  shell: { label: '건반 울리기 (기믹)', loop: true },
  burst: { label: '쿵 울림 (기믹 실패)', dur: 2.0, hit: 1.2 },
  down: { label: '어질어질 (무너짐)', loop: true },
};
// 건반 다섯 개: 왼쪽부터 도·레·미·솔·라. len 은 가장 긴 것을 1 로 한 길이 비율
export const SILO_NOTES = [
  { name: '도', color: '#e8554d', len: 1 },
  { name: '레', color: '#f29b3a', len: 0.86 },
  { name: '미', color: '#f2d24a', len: 0.72 },
  { name: '솔', color: '#5fbf6a', len: 0.58 },
  { name: '라', color: '#4f9fe8', len: 0.46 },
];

const H = 0.07; // 다리를 흔드는 축(어깨·엉덩이)의 높이 = 다리 길이
const U = 0.034, LW = 0.036; // 윗다리(축~무릎) · 아랫다리(무릎~발굽 바닥) 길이
const FRONT_Z = 0.04, HIND_Z = -0.058, LEG_X = 0.028; // 앞다리·뒷다리 자리
const NECK = [0, 0.118, 0.05]; // 목이 도는 축 (어깨 앞)
const HEAD_IN_NECK = [0, 0.03, 0.046]; // 목 축에서 머리 가운데까지
const HEAD_Y = NECK[1] + HEAD_IN_NECK[1], HEAD_Z = NECK[2] + HEAD_IN_NECK[2]; // 머리 자리 (0.148, 0.096)
const TOP = 0.19; // 머리 꼭대기쯤 (뿔·막대 끝은 0.213쯤)
const DROP = 0.05; // 다리를 접고 앉을 때 몸이 내려가는 만큼
const BAR_Y = 0.062, BAR_Z = 0.02, KEY_GAP = 0.024, KEY_LEN = 0.034; // 가로 막대 자리(머리 기준) · 건반 사이 · 가장 긴 건반 길이
// 털색: 몸(짙은 밤갈색) · 등(조금 밝은 털) · 배·발굽(더 짙음) · 다리 아래쪽·주둥이(크림색)
const K = { body: '#4b3226', tip: '#6e4a33', dark: '#35221a', cream: '#ecd9b4', horn: '#dcbc8c', wood: '#8a5a3a', snow: '#f6fbff' };

export function createSilo({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '실로폰 큰사슴', motions: SILO_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 }); // 발굽이 땅에 딱 닿게
  const { body, core, add, mat, hooks } = C;
  const FUR = mat(K.body, 0.9), DARK = mat(K.dark, 0.9), CREAM = mat(K.cream, 0.9), HOOF = mat('#2e211c', 0.55), NOSE = mat('#2a1c18', 0.5);
  const HORN = mat(K.horn, 0.6), WOOD = mat(K.wood, 0.7), SNOW = mat(K.snow, 0.95), EAR_IN = mat('#d99a7c', 0.9);
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 꼭짓점마다 털색을 칠한 재질
  const cB = new THREE.Color(K.body), cT = new THREE.Color(K.tip), cD = new THREE.Color(K.dark);
  const ss = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
  const clamp = THREE.MathUtils.clamp;
  const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);

  // ── 몸통: 앞뒤로 늘어선 단면을 이어 빚음. 어깨 혹이 높고 엉덩이가 낮다 ──
  const ST = [
    { z: -0.098, w: 0.012, ht: 0.012, hb: 0.012, y: 0.098 },
    { z: -0.088, w: 0.034, ht: 0.028, hb: 0.028, y: 0.097 },
    { z: -0.06, w: 0.044, ht: 0.034, hb: 0.034, y: 0.096 },
    { z: -0.02, w: 0.045, ht: 0.036, hb: 0.033, y: 0.098 },
    { z: 0.025, w: 0.047, ht: 0.046, hb: 0.036, y: 0.102 }, // 어깨 혹
    { z: 0.055, w: 0.04, ht: 0.04, hb: 0.034, y: 0.102 },
    { z: 0.072, w: 0.026, ht: 0.028, hb: 0.026, y: 0.103 },
    { z: 0.08, w: 0.01, ht: 0.012, hb: 0.01, y: 0.104 },
  ];
  add(loft(ST, (c, sy) => c.copy(cB).lerp(cT, 0.45 * ss(sy, 0.45, 1)).lerp(cD, 0.55 * ss(-sy, 0.35, 0.95))), PAINT, core, '몸'); // 등은 조금 밝고 배는 짙음
  // 등에 쌓인 눈: 어깨 혹 · 등 · 엉덩이 위에 납작한 눈 덩이 셋
  {
    const lumps = [[0.02, 0.024, 0.007, 0.022], [-0.022, 0.02, 0.0055, 0.019], [-0.058, 0.022, 0.006, 0.019]];
    const snow = add(mergeGeometries(lumps.map(([z, a, b, c]) => sph(1, 18, 10).scale(a, b, c).translate(0, topAt(stationAt(ST, z), 0) - 0.0012, z))), SNOW, core, '등에 쌓인 눈', 0.0014);
    snow.userData.noRed = true;
  }
  // 꼬리: 엉덩이 끝에 짧고 동그랗게
  const tail = new THREE.Group();
  tail.position.set(0, 0.107, -0.094);
  core.add(tail);
  add(sph(1, 14, 10).scale(0.009, 0.0085, 0.012).translate(0, 0, -0.006), DARK, tail, '꼬리', 0.0016);

  // ── 다리 넷: 길쭉한 다리. 윗다리는 몸과 같은 털, 무릎 아래는 크림색, 발굽은 짙게 ──
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const front = sz > 0;
    const g = new THREE.Group();
    g.position.set(sx * LEG_X, H, front ? FRONT_Z : HIND_Z);
    core.add(g);
    add(new THREE.CapsuleGeometry(front ? 0.012 : 0.0135, 0.026, 5, 14).translate(0, -0.015, 0), FUR, g, '다리');
    const knee = new THREE.Group();
    knee.position.y = -U;
    g.add(knee);
    add(sph(0.0102, 14, 10), FUR, knee, '무릎', 0.0014);
    add(new THREE.CylinderGeometry(0.0088, 0.0076, 0.03, 14).translate(0, -0.013, 0), CREAM, knee, '아랫다리');
    const hoof = add(new THREE.CylinderGeometry(0.0084, 0.0102, 0.009, 14), HOOF, knee, '발굽', 0.0014);
    hoof.position.y = -LW + 0.0045;
    return { g, knee, hoof, sx, front };
  });

  // ── 목 + 머리: 목 축(neck)을 돌려 고개를 숙이고 든다. 머리에는 큼직한 크림색 주둥이 ──
  const neck = new THREE.Group();
  neck.position.set(...NECK);
  core.add(neck);
  add(taperTube([[0, -0.016, -0.016], [0, 0.008, 0.018], [0, 0.026, 0.04]], (t) => lerp(0.031, 0.024, t), (c, t) => c.copy(cB).lerp(cD, 0.3 * t), { n: 14, seg: 14, cap: true }), PAINT, neck, '목');
  const head = new THREE.Group();
  head.position.set(...HEAD_IN_NECK);
  neck.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.034, 0.032, 0.036] };
  add(sph(1, 34, 26).scale(...HEAD.r), FUR, head, '머리');
  const MUZ = { parent: head, c: [0, -0.013, 0.03], r: [0.024, 0.02, 0.03] };
  add(sph(1, 28, 20).scale(...MUZ.r).translate(...MUZ.c), CREAM, head, '주둥이');
  for (const s of [-1, 1]) { // 콧구멍 둘
    const n = add(sph(1, 12, 8).scale(0.004, 0.003, 0.002), NOSE, head, '콧구멍', 0);
    n.position.copy(C.onShape(MUZ, s * 0.008, -0.006, 0.0002).p);
    n.userData.noRed = true;
  }
  C.makeFace(HEAD, { eye: 0.03, gap: 0.0185, y: 0.011, sclera: 0.62, mouthShape: MUZ, mouthY: -0.024, mouthW: 0.016, blush: [0.027, -0.003, 0.012] }); // 털이 짙어 눈 뒤에 흰자를 댐
  // 턱수염(목주름): 턱 아래로 늘어진 물방울꼴 털
  const bell = new THREE.Group();
  bell.position.set(0, -0.028, 0.004);
  head.add(bell);
  add(taperTube([[0, 0.005, 0], [0, -0.008, 0.001], [0, -0.021, 0.003]], (t) => 0.0088 * (1 - t) ** 0.6 + 0.0012, (c) => c.copy(cD), { n: 12, seg: 10, cap: true }), PAINT, bell, '턱수염', 0.0016);
  // 귀: 뿔 아래에서 옆으로 뻗은 나뭇잎꼴
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.027, 0.012, -0.01);
    g.rotation.y = s * 0.4;
    head.add(g);
    add(sph(1, 18, 12).scale(0.015, 0.006, 0.009).translate(s * 0.012, 0, 0), FUR, g, '귀', 0.0016);
    add(sph(1, 12, 8).scale(0.0095, 0.003, 0.005).translate(s * 0.012, -0.0012, 0.0046), EAR_IN, g, '귀속', 0);
    return { g, s };
  });

  // ── 뿔: 머리 위에서 옆으로 뻗은 넓적한 손바닥 + 가장자리의 손가락 가지 다섯. 앞가지는 앞으로 나와 가로 막대를 받친다 ──
  const UP = new THREE.Vector3(0, 1, 0);
  for (const s of [-1, 1]) {
    const TILT = s * 0.45, CEN = [s * 0.05, 0.046, -0.016]; // 손바닥을 바깥쪽이 들리게 기울임
    const parts = [sph(1, 22, 12).scale(0.026, 0.0055, 0.018)];
    for (const q of [0.95, 0.4, -0.15, -0.7, -1.25]) { // 앞(+) → 바깥 → 뒤(-) 가장자리를 따라 가지 다섯
      const dir = new THREE.Vector3(s * Math.cos(q), 0.55, Math.sin(q)).normalize();
      const cone = new THREE.CylinderGeometry(0.0014, 0.0044, 0.014, 9).translate(0, 0.005, 0);
      cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
      parts.push(cone.translate(s * 0.022 * Math.cos(q), 0, 0.0155 * Math.sin(q)));
      parts.push(sph(0.0022, 8, 6).translate(s * 0.022 * Math.cos(q) + dir.x * 0.012, dir.y * 0.012, 0.0155 * Math.sin(q) + dir.z * 0.012)); // 가지 끝을 둥글게
    }
    add(mergeGeometries(parts).rotateZ(TILT).translate(...CEN), HORN, head, '손바닥 뿔', 0.0016);
    add(taperTube([[s * 0.014, 0.022, -0.012], [s * 0.024, 0.032, -0.014], [s * 0.036, 0.04, -0.016]], () => 0.0062, (c) => c.set(K.horn), { n: 10, seg: 10 }), PAINT, head, '뿔 밑동', 0.0016);
    add(taperTube([[s * 0.03, 0.036, -0.014], [s * 0.048, 0.05, 0.004], [s * 0.06, BAR_Y - 0.002, BAR_Z - 0.002]], (t) => lerp(0.0052, 0.0034, t), (c) => c.set(K.horn), { n: 12, seg: 10, cap: true }), PAINT, head, '뿔 앞가지', 0.0016);
    const snow = add(sph(1, 16, 8).scale(0.016, 0.0036, 0.011).translate(-s * 0.002, 0.0048, -0.001).rotateZ(TILT).translate(...CEN), SNOW, head, '뿔에 쌓인 눈', 0.0012);
    snow.userData.noRed = true;
  }
  // 가로 막대: 두 뿔의 앞가지에 걸친 나무 막대 (양 끝에 둥근 마개)
  add(mergeGeometries([
    new THREE.CylinderGeometry(0.003, 0.003, 0.128, 10).rotateZ(PI / 2),
    ...[-1, 1].map((s) => sph(0.0048, 12, 8).translate(s * 0.064, 0, 0)),
  ]).translate(0, BAR_Y, BAR_Z), WOOD, head, '건반 막대', 0.0014);

  // ── 고드름 건반 다섯: 위는 실로폰 건반처럼 납작하고 아래 끝은 고드름처럼 뾰족. 저마다 제 색 재질 (밝힐 때 하나씩 빛나게) ──
  const keyGeo = (len) => {
    const g = new THREE.CapsuleGeometry(1, 2, 6, 16), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (2 - p.getY(i)) / 4, w = t < 0.62 ? 1 : 1 - 0.8 * ((t - 0.62) / 0.38) ** 1.4; // t: 위 0 → 아래 1
      p.setXYZ(i, p.getX(i) * 0.0075 * w, -t * len, p.getZ(i) * 0.0034 * w);
    }
    g.computeVertexNormals();
    return g;
  };
  const WHITE = new THREE.Color('#ffffff'), tint = new THREE.Color();
  const keys = SILO_NOTES.map((n, i) => {
    const pivot = new THREE.Group(); // 막대에 매달린 자리: 여기를 축으로 좌우로 찰랑
    pivot.position.set((i - 2) * KEY_GAP, BAR_Y - 0.003, BAR_Z);
    head.add(pivot);
    add(new THREE.CylinderGeometry(0.0011, 0.0011, 0.006, 6).translate(0, -0.002, 0), WOOD, pivot, '건반 끈', 0.0008);
    const col = new THREE.Color(n.color);
    const m = add(keyGeo(KEY_LEN * n.len), new THREE.MeshStandardMaterial({ color: n.color, roughness: 0.25, emissive: n.color, emissiveIntensity: 1 }), pivot, `건반 ${n.name}`, 0.0014);
    m.position.y = -0.004;
    m.userData.glow = true; // 스스로 빛남: 공통 번쩍임이 이 빛을 덮어쓰지 않게 (여기서 직접 넣는다)
    m.userData.noBatch = true; // 건반마다 빛이 달라 다른 부품과 묶지 않음
    return { pivot, m, col, glow: 0, amp: 0, age: 9, ph: i * 1.3 };
  });
  // 건반 흔들기: amp 만큼 찰랑였다 잦아듦
  const ring = (i, amp, delay = 0) => { const k = keys[i]; if (!k) return; k.amp = amp; k.age = -delay; };
  const ringAll = (amp) => keys.forEach((k, i) => ring(i, amp * (0.7 + Math.random() * 0.6), i * 0.035));

  hooks.lie = 0.05;
  hooks.back = 0; // 젖혀질 때는 뒷다리 축을 중심으로 서므로 따로 들지 않아도 됨
  hooks.topY = TOP;
  hooks.sweatAt = [0.04, 0.16, 0.1];
  hooks.bangX = 0.07;
  hooks.angerX = -0.07;
  hooks.markZ = HEAD_Z;
  hooks.breath = 1.6;
  hooks.dust = 'snow';
  const tuft = furGeo(0.0085), snowBit = new THREE.IcosahedronGeometry(0.0052, 0);
  const snowChips = (obj, y, n, speed = 0.25) => C.chips(snowBit, [SNOW], obj, y, n, speed, false);
  hooks.hitFx = () => { C.chips(tuft, [FUR, DARK], core, 0.1, 5); snowChips(core, 0.13, 3); ringAll(0.3); };
  hooks.dieFx = () => { C.chips(tuft, [FUR, DARK, CREAM], core, 0.09, 8); snowChips(core, 0.08, 8, 0.3); };
  // 앞발로 쿵: 두 앞발굽 밑에서 눈가루가 퍼지고 건반이 찰랑
  function stomp(size = 1) {
    for (const L of legs) if (L.front) C.dust(L.hoof, 0, Math.round(5 * size), { size: 0.55 * size, spread: 0.02 * size, speed: 0.15 * size });
    snowChips(legs[0].hoof, 0.004, Math.round(2 * size));
    snowChips(legs[1].hoof, 0.004, Math.round(2 * size));
    ringAll(0.45 * size);
  }

  // P 에 더하는 것: neck 목 (+ 숙임 · - 쳐듦) · hx·hy·hz 머리 · step 걸음 박자 · gait 다리 흔드는 정도 · wamp 보폭 · down 다리 접고 앉음
  // sink 네 다리를 굽혀 몸을 낮춤 · plant 몸을 기울여도 네 발 다 땅에 (기울기 축을 반대쪽 다리로 옮김)
  // lf·lh 앞·뒷다리 젖히기(+ 뒤로) · kf·kh 앞·뒷무릎 접기 · lfR·kfR 오른 앞발만 더 · airR 오른 앞발을 땅에서 뗌 (땅 긁기)
  // ear 귀 (+ 들기) · flick 오른 귀 파닥 · kz 건반 모두 좌우로 흔들림 · bell 턱수염 흔들림 · tail 꼬리
  // rx(몸 앞뒤 기울기)는 - 이면 뒷다리 축을 중심으로 일어서고, + 이면 앞다리 축을 중심으로 숙인다 (발이 땅에 붙어 있게)
  let stepPh = 0, speed = 0, hz = 0, lastFoot = 0;
  const walkAmp = () => (speed > 0 ? clamp(0.2 + speed * 1.0, 0.2, 0.42) : 0.3);
  // 열쇠 시간표 → 그때의 값 (내려찍을 땐 점점 빠르게)
  const keyed = (KEYS, u) => {
    for (let i = 0; i < KEYS.length - 1; i++) {
      const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
      if (u >= t0 && u <= t1) { const k = t1 > t0 ? (u - t0) / (t1 - t0) : 1; return lerp(a, b, a > b ? k * k : smooth(k)); }
    }
    return KEYS[KEYS.length - 1][1];
  };
  // 앞발 들기 정도 h (1 높이 듦 · 0 네 발 · -1 앞발로 쿵) 에 맞춘 온몸 자세
  const rearPose = (P, h, high = 1) => {
    const rise = Math.max(0, h), hit = Math.max(0, -h);
    P.rx = -0.72 * high * rise + 0.07 * hit;
    P.neck = 0.35 * high * rise + 0.25 * hit; // 몸이 서도 얼굴은 앞을 봄
    P.hx = 0.2 * high * rise;
    P.lf = -0.75 * rise - 0.15 * hit; // 든 앞발은 가슴 앞에 접고, 찍을 땐 앞으로 내디딤
    P.kf = 1.5 * rise;
    P.plant = Math.min(1, hit * 4); P.sink = 0.006 * hit; // 찍는 순간 앞다리가 눌리며 앞몸이 내려감
    P.sy *= 1 - 0.03 * hit;
  };
  hooks.pose = (P, { state, u, t, dt, once }) => {
    if (state === 'walk') {
      const want = speed > 0 ? clamp(speed / (4 * H * Math.tan(walkAmp())), 0.5, 1.8) : 1.0;
      hz = hz > 0 ? hz + (want - hz) * Math.min(1, dt * 8) : want;
      stepPh += dt * hz;
    } else hz = 0;
    Object.assign(P, { neck: 0, hx: 0, hy: 0, hz: 0, step: stepPh, gait: 0, wamp: walkAmp(), down: 0, sink: 0, plant: 0,
      lf: 0, lh: 0, kf: 0, kh: 0, lfR: 0, kfR: 0, airR: 0, ear: 0, flick: 0,
      kz: 0.03 * Math.sin(t * 1.7), bell: 0.08 * Math.sin(t * 1.9), tail: 0.2 * Math.sin(t * 2.6) });
    if (state === 'idle') {
      // 듬직하게 서서 숨 쉬며 가끔 두리번(3.5~6) → 귀를 파닥(6.8)
      const c = t % 8;
      const look = c > 3.5 && c < 6 ? Math.sin(seg(c, 3.5, 6) * PI * 2) : 0;
      P.rz = 0.01 * Math.sin(t * 1.4);
      P.hx = 0.03 * Math.sin(t * 0.8) - 0.04 * Math.abs(look);
      P.hy = 0.4 * look;
      P.kz += 0.05 * look;
      P.flick = Math.sin(seg(c, 6.8, 7.25) * PI * 4) * (1 - seg(c, 6.8, 7.25));
      return false;
    }
    if (state === 'sleep') {
      // 다리를 접고 앉아 고개를 떨구고 쿨쿨 (등이 들썩)
      P.down = 1;
      P.neck = 0.85; P.hx = -0.45; P.hy = 0.18;
      P.sy = 1 + 0.03 * Math.sin(t * 1.3);
      P.eyes = 'closed'; P.blink = 0; P.mouth = 'cat';
      P.ear = -0.3;
      return true;
    }
    if (state === 'wake') {
      // 눈을 뜨고(0.35) 일어나(0.4~1.1) 고개를 부르르 털어 눈을 떨구고(1.1~1.55) → 고개를 들고 한 번 욺(1.6~2.15)
      const up = smooth(seg(u, 0.4, 1.1));
      P.down = 1 - up;
      P.neck = 0.85 * (1 - up); P.hx = -0.45 * (1 - up); P.hy = 0.18 * (1 - up);
      P.ear = -0.3 * (1 - up);
      if (u < 0.35) { P.eyes = 'closed'; P.blink = 0; }
      const shake = Math.sin(seg(u, 1.1, 1.55) * PI);
      P.hy += Math.sin(u * 42) * 0.3 * shake;
      P.hz = Math.sin(u * 42 + 0.6) * 0.12 * shake;
      P.kz += Math.sin(u * 42) * 0.28 * shake;
      const cry = Math.sin(seg(u, 1.6, 2.15) * PI);
      P.neck -= 0.45 * cry; P.hx -= 0.35 * cry;
      if (cry > 0.3) { P.mouth = 'o'; P.eyes = 'angry'; }
      if (once('snow1', 1.15) || once('snow2', 1.35)) { snowChips(head, 0.04, 4); snowChips(core, 0.14, 3); }
      if (once('ring', 1.7)) ringAll(0.35);
      return true;
    }
    if (state === 'walk') {
      // 뚜벅뚜벅: 같은 쪽 뒷발 → 앞발 순서로 내디딤 · 고개를 끄덕이고 건반이 살짝 흔들림
      P.gait = 1;
      const ph = stepPh * PI * 2, foot = Math.floor(stepPh * 2);
      if (foot !== lastFoot) { // 앞발을 디딜 때마다 발밑에 눈가루 · 건반 하나가 찰랑
        lastFoot = foot;
        C.dust(legs[foot % 2 ? 0 : 1].hoof, 0, 2, { size: 0.38, spread: 0.01 });
        ring(Math.floor(Math.random() * keys.length), 0.14);
      }
      P.y = (0.5 + 0.5 * Math.cos(ph * 2)) * 0.003 - 0.003;
      P.rz = Math.sin(ph) * 0.025;
      P.hx = 0.06 + Math.cos(ph * 2) * 0.04;
      P.hy = Math.sin(ph) * 0.06;
      P.kz = Math.sin(ph) * 0.1;
      P.bell = Math.sin(ph) * 0.22;
      return true;
    }
    if (state === 'bite') {
      // 고개를 들어 뒤로 뺐다가(0~0.38) 숙이며 앞을 뿔로 툭(0.55 에 닿음) → 제자리
      const wind = smooth(seg(u, 0, 0.38));
      const sw = seg(u, 0.42, 0.56) ** 1.6;
      const on = 1 - smooth(seg(u, 0.8, 1.25));
      P.neck = lerp(-0.3 * wind, 0.8, sw) * on;
      P.hx = lerp(-0.15 * wind, 0.45, sw) * on;
      P.z = lerp(-0.012 * wind, 0.03, sw) * on;
      P.rx = lerp(-0.05 * wind, 0.07, sw) * on; P.plant = 1;
      P.ear = -0.5 * on;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('hit', SILO_MOTIONS.bite.hit)) { ringAll(0.55); C.dust(legs[0].hoof, 0, 3, { size: 0.45, spread: 0.02 }); C.dust(legs[1].hoof, 0, 3, { size: 0.45, spread: 0.02 }); }
      return true;
    }
    if (state === 'dash') {
      // 고개를 숙이고 오른 앞발로 땅을 세 번 긁음(0.2~0.9) → run 동안 달림 → 다리를 버티고 미끄러지며 멈춤
      const [a, b] = SILO_MOTIONS.dash.run;
      const low = smooth(seg(u, 0.1, 0.45)) * (1 - smooth(seg(u, b + 0.15, b + 0.6)));
      const pawOn = smooth(seg(u, 0.18, 0.28)) * (1 - smooth(seg(u, a - 0.2, a - 0.08)));
      const q = (seg(u, 0.25, a - 0.12) * 3) % 1; // 긁기 한 번 (0 앞으로 뻗음 → 1 뒤로 긁음)
      const run = smooth(seg(u, a - 0.08, a)) * (1 - smooth(seg(u, b, b + 0.12)));
      const skid = smooth(seg(u, b, b + 0.12)) * (1 - smooth(seg(u, b + 0.35, 2.4)));
      P.neck = 0.75 * low; P.hx = 0.4 * low;
      P.airR = pawOn; P.lfR = lerp(-0.6, 0.15, smooth(q)) * pawOn; P.kfR = (0.2 + 0.45 * q) * pawOn;
      stepPh += dt * 3.2 * run;
      P.step = stepPh; P.gait = run; P.wamp = 0.5;
      P.sink = 0.006 * run;
      P.y = Math.abs(Math.sin(stepPh * PI * 2)) * 0.006 * run;
      P.rx = 0.06 * low * (1 - skid) - 0.1 * skid; P.plant = 1;
      P.lf = -0.3 * skid; P.lh = -0.25 * skid; // 네 다리를 앞으로 버팀
      P.ear = -0.5 * low;
      P.kz = Math.sin(u * 26) * 0.14 * run;
      if (u < b + 0.45) { P.eyes = 'angry'; P.mouth = 'grit'; }
      for (let i = 0; i < 3; i++) if (once(`p${i}`, 0.25 + (i + 0.6) * (a - 0.37) / 3)) C.dust(legs[1].hoof, 0, 4, { size: 0.42, spread: 0.012 });
      for (let i = 0; i < 5; i++) if (once(`r${i}`, a + i * 0.15)) C.dust(core, 0.004, 3, { size: 0.55, spread: 0.04 });
      if (once('skid', b + 0.05)) { C.dust(core, 0.004, 8, { size: 0.7, spread: 0.05, speed: 0.18 }); ringAll(0.5); }
      return true;
    }
    if (state === 'quake') {
      // 앞발을 높이 들었다(0.15~0.95) 쿵(1.15) → 반쯤 들었다 쿵(1.8) → 크게 들었다 가장 세게 쿵(2.45). 찍을 때마다 건반이 찰랑
      const h = keyed([[0, 0], [0.15, 0], [0.95, 1], [1.0, 1], [1.15, -1], [1.35, -1], [1.58, 0.65], [1.66, 0.65], [1.8, -1], [2.0, -1], [2.24, 1.1], [2.32, 1.1], [2.45, -1.15], [2.65, -1.15], [3.0, 0]], u);
      rearPose(P, h);
      P.ear = -0.4 * Math.abs(h);
      P.eyes = 'angry'; P.mouth = h > 0.5 ? 'o' : 'grit';
      SILO_MOTIONS.quake.hits.forEach((at, i) => {
        if (once(`q${i}`, at)) stomp(0.9 + 0.25 * i); // 갈수록 크게
        if (u > at && u < at + 0.35) { const w = wobble(u - at, 6, 30); P.sxz *= 1 + (0.03 + 0.012 * i) * w; }
      });
      if (u > 2.45) P.anger = 1 - seg(u, 2.45, 3.0);
      return true;
    }
    if (state === 'phase') {
      // 몸을 낮췄다가(0~0.3) 고개를 쳐들고 길게 울부짖음(0.3~1.5) · 건반이 덜덜 떨림
      const crouch = smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, 0.25, 0.45)));
      const cry = smooth(seg(u, 0.3, 0.5)) * (1 - smooth(seg(u, 1.25, 1.55)));
      P.sink = 0.008 * crouch;
      P.neck = 0.3 * crouch - 0.55 * cry;
      P.hx = -0.45 * cry + Math.sin(u * 48) * 0.03 * cry;
      P.hy = Math.sin(u * 21) * 0.06 * cry;
      P.rx = -0.1 * cry; P.plant = 1;
      P.anger = cry; P.red = 0.6 * cry;
      P.ear = -0.5;
      P.eyes = 'angry'; P.mouth = cry > 0.3 ? 'o' : 'grit';
      P.kz = Math.sin(u * 30) * 0.16 * cry;
      if (once('c1', 0.5)) ringAll(0.6);
      if (once('c2', 0.95)) ringAll(0.5);
      return true;
    }
    if (state === 'shell') {
      // 기믹: 제자리에 서서 고개를 살짝 들고 건반을 보여 줌 · 무릎으로 박자를 탐
      const on = smooth(seg(u, 0, 0.35)), beat = Math.sin(t * PI * 2 * 1.6);
      P.neck = -0.22 * on;
      P.hx = -0.08 * on + 0.025 * beat * on;
      P.sink = 0.005 * on * (0.5 + 0.5 * beat);
      P.kz = 0.05 * Math.sin(t * PI * 1.6) * on;
      P.ear = 0.25 * on;
      if (once('ring', 0.3)) ringAll(0.3);
      return true;
    }
    if (state === 'burst') {
      // 기믹 실패: 두 앞발을 높이 들었다(0.15~1.0) 1.2초에 쿵 → 제자리
      const h = keyed([[0, 0], [0.15, 0], [0.9, 1.15], [1.02, 1.15], [1.2, -1.15], [1.55, -1], [1.95, 0]], u);
      rearPose(P, h);
      P.ear = -0.4 * Math.abs(h);
      P.eyes = 'angry'; P.mouth = h > 0.5 ? 'o' : 'grit';
      P.kz = Math.sin(u * 34) * 0.12 * Math.max(0, h);
      if (once('bang', SILO_MOTIONS.burst.hit)) stomp(1.4);
      if (u > 1.2 && u < 1.55) { const w = wobble(u - 1.2, 6, 30); P.sxz *= 1 + 0.05 * w; }
      return true;
    }
    if (state === 'down') {
      // 무너짐: 다리가 풀려 털썩 주저앉고 머리가 빙빙, 눈은 뱅글 → 5.5초쯤 다시 일어섬
      const f = smooth(seg(u, 0, 0.45)) * (1 - smooth(seg(u, 5.5, 5.95)));
      const a = u * 3.2;
      P.down = f;
      P.sy *= 1 - 0.1 * wobble(u - 0.42, 6, 22) * (u > 0.42 ? 1 : 0); // 털썩
      P.rz = 0.05 * Math.sin(u * 2.2) * f;
      P.neck = 0.3 * f + 0.12 * Math.cos(a) * f;
      P.hx = 0.12 * Math.cos(a) * f;
      P.hy = 0.4 * Math.sin(a) * f;
      P.hz = 0.25 * Math.sin(a + 1) * f;
      P.kz = 0.22 * Math.sin(a) * f;
      P.bell = 0.3 * Math.sin(a) * f;
      P.ear = -0.45 * f;
      if (f > 0.4) { P.eyes = 'dizzy'; P.mouth = 'wavy'; P.blink = 1; }
      if (once('thud', 0.42)) { C.dust(core, 0.004, 8, { size: 0.6, spread: 0.05 }); ringAll(0.6); }
      return true;
    }
    if (state === 'notice') { P.neck = -0.2; P.ear = 0.5; }
    if (state === 'angry') { P.neck = 0.25; P.hx = 0.15; P.ear = -0.5; P.sink = 0.004; P.kz = Math.sin(u * 40) * 0.1; }
    return false;
  };

  let chime = -1; // 밝힌 건반 (0~4 · -1 은 없음)
  hooks.apply = (P, { t, dt }) => {
    // 몸 기울기를 다리 축에 맞춰: 일어설 땐 뒷다리 축, 숙일 땐 앞다리 축을 중심으로 돈다 (디딘 발이 미끄러지지 않게)
    const th = core.rotation.x;
    P.red = Math.min(P.red, 0.2); // 짙은 털이 주황색으로 물들지 않게 붉은 기운은 은은하게
    const zp = th < 0 ? lerp(HIND_Z, FRONT_Z, P.plant) : lerp(FRONT_Z, HIND_Z, P.plant);
    const cs = Math.cos(th), sn = Math.sin(th);
    const lying = Math.max(P.down, P.limp);
    core.position.set(0, H - (H * cs - zp * sn) - (0.0012 + P.sink) * (1 - lying), zp - (H * sn + zp * cs)); // 0.0012: 서 있을 때도 무릎을 살짝 굽혀 둠
    body.position.y -= DROP * P.down; // 앉으면 배를 땅 가까이
    neck.rotation.x = P.neck + 0.15 * P.limp;
    head.rotation.set(P.hx, P.hy, P.hz);
    const pitch = P.neck + P.hx; // 머리가 숙은 만큼 매달린 것들은 조금 뒤로 처짐
    bell.rotation.set(clamp(-0.5 * pitch, -0.5, 0.5), 0, P.bell);
    tail.rotation.set(0.3, P.tail, 0);
    for (const { g, s } of ears) g.rotation.z = s * (0.15 + 0.6 * P.ear - 0.5 * P.limp + (s > 0 ? 0.5 * P.flick : 0));
    // 건반: 밝힌 것은 환하게 빛나며 커지고 찰랑 · 나머지는 은은하게
    keys.forEach((k, i) => {
      k.age += dt;
      k.glow += ((i === chime ? 1 : 0) - k.glow) * Math.min(1, dt * 10);
      const swing = k.age > 0 ? k.amp * Math.exp(-2.6 * k.age) * Math.sin(13 * k.age) : 0;
      k.pivot.rotation.set(clamp(-0.35 * pitch, -0.3, 0.3), 0, P.kz + swing + 0.07 * k.glow * Math.sin(t * 7 + k.ph));
      k.pivot.scale.setScalar(1 + 0.25 * k.glow);
      const m = k.m.material; // 만화 재질로 바뀐 뒤에도 지금 쓰는 재질에 바로 넣는다
      tint.copy(k.col).lerp(WHITE, 0.3 * k.glow).multiplyScalar(0.1 + 0.9 * k.glow);
      m.emissive.setRGB(tint.r + P.flash, tint.g + P.flash, tint.b + P.flash * 0.9);
      m.emissiveIntensity = 1;
    });
    const rearK = smooth(seg(Math.abs(th), 0.1, 0.6)); // 많이 기울면 들린 쪽 다리는 땅을 놓음
    for (const { g, knee, hoof, sx, front } of legs) {
      const s = front ? 1 : -1; // 앞무릎은 앞으로, 뒷무릎(뒤꿈치)은 뒤로 굽음
      let a = front ? P.lf : P.lh, fold = front ? P.kf : P.kh, lift = 0, stretch = 1;
      if (P.gait > 0.001) {
        // 같은 쪽 뒷발 → 앞발 순서 (왼 뒷발 0 · 왼 앞발 0.25 · 오른 뒷발 0.5 · 오른 앞발 0.75)
        const ph = (P.step + (front ? 0.25 : 0) + (sx > 0 ? 0.5 : 0)) * PI * 2;
        a += Math.sin(ph) * P.wamp * P.gait;
        lift = 0.012 * Math.max(0, -Math.cos(ph)) * P.gait; // 발이 앞으로 나가는 동안 들림
      }
      const right = front && sx > 0;
      if (right) { a += P.lfR; fold += P.kfR; }
      // 어깨·엉덩이 축의 땅 위 높이 (몸 기울기·좌우 흔들림·걸음의 들썩임까지)
      const X = sx * LEG_X, Z = front ? FRONT_Z : HIND_Z;
      const hip = core.position.y + (X * Math.sin(P.rz) + H * Math.cos(P.rz)) * cs - Z * sn + (P.gait > 0.001 ? P.y : 0) - DROP * P.down;
      // 디딘 다리: 발굽이 땅에 닿게 무릎 각도를 셈함 (일어설 땐 뒷다리, 숙일 땐 앞다리 · 조금 기울 땐 네 다리 다)
      const planted = (th < 0 && !front) || (th > 0 && front) ? 1 : 1 - rearK;
      const keep = planted * (1 - lying) * (right ? 1 - P.airR : 1);
      if (keep > 0.001) {
        const h = hip - lift, need = h / Math.cos(clamp(a, -1.2, 1.2));
        const D = clamp(need, 0.02, U + LW - 1e-5);
        const f = Math.acos(clamp((D * D - U * U - LW * LW) / (2 * U * LW), -1, 1));
        const A = a - s * Math.atan2(LW * Math.sin(f), U + LW * Math.cos(f)) - th;
        stretch = 1 + clamp(need / (U + LW) - 1, 0, 0.28) * keep; // 다리가 모자라면 조금 늘여 땅에 닿게
        a = lerp(a, A, keep);
        fold = lerp(fold, s * f, keep);
      }
      // 앉음: 윗다리를 앞으로 눕히고 아랫다리는 뒤로 접어 배 옆에 붙임
      a += P.down * -1.35;
      fold += P.down * 2.9;
      // 쓰러짐: 네 다리가 축 처지고 무릎이 살짝 굽음. 밑에 깔린 다리는 땅에 나란히 눕힘
      a += P.limp * (front ? -0.25 : 0.2);
      fold += P.limp * 0.5 * s;
      g.rotation.x = a;
      g.rotation.z = -(sx > 0 ? 0.9 : 0.08) * P.limp;
      g.scale.y = stretch;
      knee.rotation.x = fold;
      hoof.rotation.x = -(a + fold + th) * Math.min(1, keep) * (1 - P.limp); // 디딘 발굽은 땅과 나란히
    }
    // 화남·느낌표는 머리 위에 (일어서면 함께 올라가고, 앉거나 숙이면 내려감)
    const k = 1 - P.limp, headZ = core.position.z + HEAD_Y * sn + HEAD_Z * cs;
    hooks.topY = lerp(TOP, core.position.y + HEAD_Y * cs - HEAD_Z * sn + TOP - HEAD_Y - DROP * P.down - 0.04 * Math.max(0, P.neck), k) + 0.02; // 0.02: 뿔과 건반 막대 위로
    hooks.markZ = headZ * Math.cos(P.ry) * k;
    hooks.bangX = 0.07 + headZ * Math.sin(P.ry) * k;
    hooks.angerX = -0.07 + headZ * Math.sin(P.ry) * k;
  };

  // 바깥(forestboss.js·기믹)이 부름
  // setChime(i): 건반 하나(0 도 ~ 4 라)를 환하게 밝히고 찰랑 흔듦. -1 이면 모두 보통. 같은 값으로 매 장면 불러도 됨 (바뀔 때만 새로 흔듦)
  C.api.setChime = (i) => {
    const n = Number.isInteger(i) && i >= 0 && i < keys.length ? i : -1;
    if (n === chime) return;
    chime = n;
    if (n >= 0) ring(n, 0.5);
  };
  C.api.setSpeed = (v) => { speed = v; }; // 실제로 움직이는 빠르기 (모델 단위/초) 에 걸음 박자를 맞춤
  return C.api;
}
