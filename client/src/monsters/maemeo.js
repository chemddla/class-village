// 눈꽃 매머드: 눈꽃 설산 꼭대기 눈밭의 필드보스 (Lv60). 크고 둥글둥글한 털북숭이 매머드
// 털은 짙은 밤갈색, 등과 머리 위에 눈이 소복이 쌓였다. 굽은 큰 엄니 둘 사이에 여섯 갈래 눈 결정이 떠서 천천히 돈다
// 몸 옆과 배 밑의 털 끝마다 종이로 오린 하얀 눈꽃이 매달려 걸을 때 흔들린다. 긴 코 · 작은 귀 · 순한 눈
// 잠잘 때는 각진 하늘색 얼음 덩어리 속에 웅크려 있고, 깨어나면 얼음이 와장창 깨진다
// 동작 이름·닿는 때(hit·hits·spin)는 forestboss.js 가 같은 표에서 읽는다
// 몸 묶음·얼굴·공통 동작(발견·화남·맞음·쓰러짐·등장)은 forestkit.js. 짜임은 실로폰 큰사슴(silo.js)을 따랐다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, wobble, lerp, loft, taperTube, furGeo, at as stationAt, topAt } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · hits: 쿵 내려찍는 때 · spin: 눈사태를 부르기 시작하는 때
export const MAEMEO_MOTIONS = {
  sleep: { label: '잠 (얼음 덩어리 속에서 쿨쿨)', loop: true },
  wake: { label: '깨어남', dur: 2.2 },
  idle: { label: '대기', loop: true },
  walk: { label: '걷기 (쿵쿵)', loop: true },
  bite: { label: '코로 툭', dur: 1.3, hit: 0.55 },
  spray: { label: '엄니 쓸기', dur: 1.9, hit: 0.95 },
  stroke: { label: '코 내려치기', dur: 2.2, hit: 1.1 },
  roar: { label: '눈보라 숨', dur: 2.4, hit: 1.2 },
  tide: { label: '눈사태 부르기', dur: 3.4, spin: 0.4, hit: 2.4 },
  quake: { label: '쿵쿵 땅울림', dur: 3.0, hits: [1.15, 1.8, 2.45] },
  phase: { label: '분노', dur: 1.6 },
  shell: { label: '눈 결정 그리기 (기믹)', loop: true },
  burst: { label: '얼음 가시 (기믹 실패)', dur: 2.0, hit: 1.2 },
  down: { label: '털의 얼음이 부서짐 (무너짐)', loop: true },
};

const H = 0.075; // 다리를 흔드는 축(어깨·엉덩이)의 높이 = 다리 길이
const U = 0.036, LW = 0.039; // 윗다리(축~무릎) · 아랫다리(무릎~발바닥) 길이
const FRONT_Z = 0.046, HIND_Z = -0.064, LEG_X = 0.04; // 앞다리·뒷다리 자리
const NECK = [0, 0.13, 0.06]; // 목이 도는 축 (어깨 앞)
const HEAD_IN_NECK = [0, 0.028, 0.045]; // 목 축에서 머리 가운데까지
const HEAD_Y = NECK[1] + HEAD_IN_NECK[1], HEAD_Z = NECK[2] + HEAD_IN_NECK[2]; // 머리 자리 (0.158, 0.105)
const TOP = 0.215; // 머리 꼭대기 (쌓인 눈까지)
const DROP = 0.05; // 다리를 접고 앉을 때 몸이 내려가는 만큼
const SEG = 0.021, TRUNK_N = 5; // 코 한 마디 길이 · 마디 수 (코 길이 0.105)
const CRYSTAL = [0, -0.03, 0.094], CRYSTAL_R = 0.034; // 엄니 사이 눈 결정 자리(머리 기준) · 반지름 (지름이 머리만 함)
// 색: 몸(짙은 밤갈색) · 등(조금 밝은 털) · 배(더 짙음) · 코 · 엄니(아이보리) · 눈 · 종이 눈꽃 · 얼음 · 눈 결정(바탕·빛·화났을 때 빛)
const K = { body: '#6b4a3a', tip: '#86614c', dark: '#4a3128', trunk: '#7a5645', ivory: '#f6ecd2', snow: '#f6fbff', paper: '#ffffff',
  ice: '#a9defa', chip: '#c9ecfb', crystal: '#c4eaff', glow: '#58c4ff', hot: '#ff5a4a', foot: '#3a2822', nail: '#eadfc6' };

// 코 자세: 마디마다 앞으로 들어 올린 각 (0 이면 앞 마디와 곧게, + 는 앞·위로 말림, - 는 몸 쪽으로 말림). 첫 값은 머리 아래 방향에서 잰다
const T_REST = [0.45, -0.1, -0.15, 0.2, 0.5]; // 늘어뜨리고 끝만 살짝 앞으로
const T_UP = [1.5, 0.6, 0.4, -0.2, -0.5]; // 치켜들고 나팔 (S자)
const T_HIGH = [1.9, 0.5, 0.3, 0.1, 0]; // 하늘 높이 곧게
const T_SLAM = [1.1, 0.1, 0, 0, -0.1]; // 앞 바닥을 내려침
const T_FWD = [1.35, 0.15, 0.05, 0, -0.1]; // 앞으로 쭉
const T_WIND = [0.2, -0.3, -0.5, -0.6, -0.6]; // 몸 쪽으로 감아 당김
const T_TUCK = [0.9, -0.5, -0.9, -0.9, -0.8]; // 동그랗게 말아 올림 (엄니를 쓸 때 걸리지 않게)
const T_SUCK = [1.2, 0.3, -0.3, -0.8, -0.9]; // 숨을 들이쉬며 입 쪽으로 말아 쥠
const T_LAY = [0.6, 0.1, 0.1, 0.3, 0.5]; // 앉았을 때 바닥에 길게 뉨
const T_SPRINKLE = [1.0, 0.25, 0.1, -0.15, -0.35]; // 앞으로 들고 코끝만 아래로 (눈가루 뿌리기)
const mixA = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// 여섯 갈래 눈꽃 모양 판 (종이 눈꽃·눈 결정이 함께 씀). 갈래마다 작은 곁가지가 하나씩 달렸다. R: 반지름 · depth: 두께
function flakeGeo(R, depth) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, va = a - PI / 6;
    pts.push([Math.cos(va) * 0.3 * R, Math.sin(va) * 0.3 * R]); // 갈래 사이 골
    for (const [d, n] of [[0.46, -0.13], [0.66, -0.34], [0.74, -0.13], [1, -0.1], [1, 0.1], [0.74, 0.13], [0.66, 0.34], [0.46, 0.13]]) pts.push([(dx * d + nx * n) * R, (dy * d + ny * n) * R]);
  }
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -depth / 2);
}

export function createMaemeo({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '눈꽃 매머드', motions: MAEMEO_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 }); // 발바닥이 땅에 딱 닿게
  const { root, body, core, add, mat, hooks } = C;
  const FUR = mat(K.body, 0.9), TIP = mat(K.tip, 0.9), DARK = mat(K.dark, 0.9), TRUNK = mat(K.trunk, 0.85), TRUNK_END = mat('#c79482', 0.7);
  const IVORY = mat(K.ivory, 0.45), SNOW = mat(K.snow, 0.95), PAPER = mat(K.paper, 0.95), FOOT = mat(K.foot, 0.6), NAIL = mat(K.nail, 0.5), EAR_IN = mat('#c98f7c', 0.9);
  const ICE_CHIP = mat(K.chip, 0.2);
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 꼭짓점마다 털색을 칠한 재질
  const cB = new THREE.Color(K.body), cT = new THREE.Color(K.tip), cD = new THREE.Color(K.dark);
  const ss = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
  const clamp = THREE.MathUtils.clamp;
  const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
  const calm = (m) => { m.userData.noRed = true; return m; }; // 화나도 붉어지지 않는 부품 (눈·엄니·종이)

  // ── 몸통: 앞뒤로 늘어선 단면을 이어 빚음. 넓고 둥근 몸에 어깨 혹이 가장 높다 (등 꼭대기 0.173) ──
  const ST = [
    { z: -0.105, w: 0.016, ht: 0.016, hb: 0.016, y: 0.108 },
    { z: -0.094, w: 0.048, ht: 0.036, hb: 0.036, y: 0.108 },
    { z: -0.062, w: 0.064, ht: 0.044, hb: 0.043, y: 0.11 },
    { z: -0.018, w: 0.068, ht: 0.048, hb: 0.045, y: 0.114 },
    { z: 0.03, w: 0.068, ht: 0.055, hb: 0.045, y: 0.118 }, // 어깨 혹
    { z: 0.064, w: 0.058, ht: 0.048, hb: 0.042, y: 0.118 },
    { z: 0.084, w: 0.038, ht: 0.034, hb: 0.032, y: 0.118 },
    { z: 0.094, w: 0.014, ht: 0.014, hb: 0.014, y: 0.118 },
  ];
  add(loft(ST, (c, sy) => c.copy(cB).lerp(cT, 0.45 * ss(sy, 0.45, 1)).lerp(cD, 0.55 * ss(-sy, 0.35, 0.95))), PAINT, core, '몸', 0.0024); // 등은 조금 밝고 배는 짙음
  // 등에 소복이 쌓인 눈: 어깨 혹 · 등 · 엉덩이 위에 눈 덩이 셋
  {
    const lumps = [[0.03, 0.042, 0.011, 0.03], [-0.02, 0.038, 0.009, 0.028], [-0.064, 0.034, 0.0085, 0.024]];
    calm(add(mergeGeometries(lumps.map(([z, a, b, c]) => sph(1, 18, 10).scale(a, b, c).translate(0, topAt(stationAt(ST, z), 0) - 0.002, z))), SNOW, core, '등에 쌓인 눈', 0.0016));
  }
  // 꼬리: 짧은 줄기 끝에 털 뭉치
  const tail = new THREE.Group();
  tail.position.set(0, 0.125, -0.1);
  core.add(tail);
  add(taperTube([[0, 0, 0.004], [0, -0.015, -0.008], [0, -0.03, -0.01]], (t) => lerp(0.0062, 0.004, t), (c) => c.copy(cD), { n: 10, seg: 10, cap: true }), PAINT, tail, '꼬리', 0.0016);
  add(sph(1, 12, 10).scale(0.0075, 0.011, 0.0075).translate(0, -0.038, -0.01), DARK, tail, '꼬리털', 0.0016);

  // ── 다리 넷: 굵은 기둥 다리. 발은 짙고 앞쪽에 발톱 셋 ──
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const front = sz > 0;
    const g = new THREE.Group();
    g.position.set(sx * LEG_X, H, front ? FRONT_Z : HIND_Z);
    core.add(g);
    add(new THREE.CapsuleGeometry(front ? 0.02 : 0.021, 0.014, 5, 16).translate(0, -0.014, 0), FUR, g, '다리');
    const knee = new THREE.Group();
    knee.position.y = -U;
    g.add(knee);
    add(sph(0.0188, 16, 12), FUR, knee, '무릎', 0.0016);
    add(new THREE.CylinderGeometry(0.018, 0.019, 0.032, 16).translate(0, -0.016, 0), FUR, knee, '아랫다리');
    const foot = new THREE.Group(); // 발: 디딜 때 땅과 나란히 돌린다
    foot.position.y = -LW + 0.005;
    knee.add(foot);
    add(new THREE.CylinderGeometry(0.0195, 0.0215, 0.01, 16), FOOT, foot, '발', 0.0016);
    calm(add(mergeGeometries([-1, 0, 1].map((i) => sph(1, 10, 8).scale(0.0052, 0.0042, 0.0034).translate(i * 0.0105, -0.0008, 0.0195 - Math.abs(i) * 0.003))), NAIL, foot, '발톱', 0.001));
    return { g, knee, foot, sx, front };
  });

  // ── 목 + 머리: 목 축(neck)을 돌려 고개를 숙이고 든다. 머리는 위로 봉긋한 둥근 덩이 ──
  const neck = new THREE.Group();
  neck.position.set(...NECK);
  core.add(neck);
  add(taperTube([[0, -0.02, -0.03], [0, 0, 0.01], [0, 0.022, 0.035]], (t) => lerp(0.05, 0.04, t), (c, t) => c.copy(cB).lerp(cD, 0.25 * t), { n: 14, seg: 16, cap: true }), PAINT, neck, '목');
  const head = new THREE.Group();
  head.position.set(...HEAD_IN_NECK);
  neck.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.044, 0.046, 0.042] };
  add(sph(1, 34, 26).scale(...HEAD.r), FUR, head, '머리', 0.0024);
  const CHIN = { parent: head, c: [0, -0.03, 0.016], r: [0.024, 0.017, 0.024] }; // 코 밑의 아랫입술 (입은 코를 들면 보인다)
  add(sph(1, 22, 16).scale(...CHIN.r).translate(...CHIN.c), FUR, head, '턱');
  add(sph(1, 20, 14).scale(0.02, 0.02, 0.018).translate(0, -0.006, 0.03), FUR, head, '코 밑동', 0.0016);
  calm(add(sph(1, 20, 10).scale(0.031, 0.0105, 0.029).translate(0, 0.043, -0.004), SNOW, head, '머리에 쌓인 눈', 0.0016));
  C.makeFace(HEAD, { eye: 0.03, gap: 0.026, y: 0.013, sclera: 0.62, mouthShape: CHIN, mouthY: -0.036, mouthW: 0.014, blush: [0.034, -0.003, 0.012] }); // 털이 짙어 눈 뒤에 흰자를 댐
  // 귀: 머리 옆 뒤쪽에 붙은 작은 부채꼴 (P.ear 로 펄럭)
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.04, 0.012, -0.004);
    head.add(g);
    add(sph(1, 16, 12).scale(0.0055, 0.02, 0.016).translate(s * 0.002, -0.004, -0.013), FUR, g, '귀', 0.0016);
    calm(add(sph(1, 12, 8).scale(0.002, 0.013, 0.0105).translate(s * 0.0062, -0.004, -0.013), EAR_IN, g, '귀속', 0));
    return { g, s };
  });
  // 엄니: 입가에서 앞·아래·바깥으로 나갔다가 끝이 위·안으로 크게 굽는다. 두 엄니 사이가 넓어 눈 결정이 그 사이에 뜬다
  for (const s of [-1, 1]) {
    calm(add(taperTube([[s * 0.02, -0.026, 0.026], [s * 0.04, -0.052, 0.06], [s * 0.056, -0.05, 0.098], [s * 0.05, -0.024, 0.122], [s * 0.038, -0.002, 0.124]],
      (t) => lerp(0.0088, 0.0032, t), (c) => c.set(K.ivory), { n: 26, seg: 12, cap: true }), PAINT, head, '엄니', 0.002));
  }

  // ── 긴 코: 마디 다섯을 차례로 이어 붙여 말고 편다. 끝(tipG)에서 눈가루가 나온다 ──
  const trunk = [];
  let tipG = null;
  {
    const R = [0.0145, 0.013, 0.0115, 0.01, 0.0088, 0.0078];
    let parent = head;
    for (let i = 0; i < TRUNK_N; i++) {
      const g = new THREE.Group();
      if (i === 0) g.position.set(0, -0.012, 0.034); else g.position.y = -SEG;
      parent.add(g);
      add(mergeGeometries([sph(R[i], 14, 10), new THREE.CylinderGeometry(R[i], R[i + 1], SEG, 14).translate(0, -SEG / 2, 0)]), TRUNK, g, '코', 0.0016);
      trunk.push(g);
      parent = g;
    }
    tipG = new THREE.Group();
    tipG.position.y = -SEG;
    parent.add(tipG);
    add(sph(R[TRUNK_N], 14, 10), TRUNK, tipG, '코끝', 0.0016);
    calm(add(sph(1, 12, 8).scale(0.0058, 0.0028, 0.0058).translate(0, -0.0062, 0), TRUNK_END, tipG, '콧구멍', 0));
  }

  // ── 엄니 사이 눈 결정: 옅은 하늘색으로 빛나며 천천히 돈다. 빛은 여기서 직접 넣는다 ──
  const crystalG = new THREE.Group();
  crystalG.position.set(...CRYSTAL);
  head.add(crystalG);
  const crystalSpin = new THREE.Group();
  crystalG.add(crystalSpin);
  const CRYSTAL_MAT = new THREE.MeshStandardMaterial({ color: K.crystal, roughness: 0.2, emissive: K.glow, emissiveIntensity: 1 });
  const crystalParts = [
    add(flakeGeo(CRYSTAL_R, 0.0055), CRYSTAL_MAT, crystalSpin, '눈 결정', 0.0018),
    add(new THREE.OctahedronGeometry(0.0095, 0).scale(1, 1, 1.25), CRYSTAL_MAT, crystalSpin, '눈 결정 심', 0.0014), // 옆에서도 보이게 가운데에 도톰한 심
  ];
  for (const m of crystalParts) {
    m.userData.glow = true; // 스스로 빛남: 공통 번쩍임이 이 빛을 덮어쓰지 않게
    m.userData.noBatch = true; // 빛이 따로 바뀌므로 다른 부품과 묶지 않음
  }
  const cGlow = new THREE.Color(K.glow), cHot = new THREE.Color(K.hot), cDim = new THREE.Color('#7f99a8'), tint = new THREE.Color();
  let crystalA = 0, boost = 0; // 눈 결정이 돈 각 · 바깥에서 더한 밝기 (setCrystal)

  // ── 털 끝의 종이 눈꽃: 몸 옆 다섯씩 + 배 밑 셋. 털 자락(pivot)을 축으로 흔들린다 ──
  const flakes = [];
  {
    const R = 0.011, sideGeo = flakeGeo(R, 0.0014).rotateY(PI / 2), bellyGeo = flakeGeo(R, 0.0014);
    const tuftGeo = (len) => new THREE.CylinderGeometry(0.011, 0.0028, len, 9).translate(0, -len / 2 + 0.005, 0);
    const make = (x, y, z, s, len, i) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, z);
      core.add(pivot);
      add(tuftGeo(len), TIP, pivot, '털 자락', 0.0016);
      const m = calm(add(s ? sideGeo : bellyGeo, PAPER, pivot, '종이 눈꽃', 0.0012));
      m.position.y = -(len - 0.005 + R * 0.85);
      flakes.push({ pivot, m, s, ph: i * 1.7 + (s > 0 ? 0.9 : 0), flip: i % 2 ? -1 : 1 });
    };
    [-0.076, -0.045, -0.012, 0.022, 0.054].forEach((z, i) => {
      const r = stationAt(ST, z);
      for (const s of [-1, 1]) make(s * (r.w - 0.005), r.y - 0.45 * r.hb, z, s, 0.03 - (i % 2) * 0.005, i);
    });
    [-0.034, -0.002, 0.03].forEach((z, i) => { const r = stationAt(ST, z); make(0, r.y - r.hb + 0.004, z, 0, 0.018, i + 5); });
  }
  let jolt = 0, joltAge = 9; // 눈꽃이 한꺼번에 찰랑이는 세기 · 지난 시간
  const kick = (a) => { jolt = a; joltAge = 0; };

  // ── 얼음 덩어리: 잠잘 때 몸을 감싼 각진 반투명 덩어리. 몸이 숨 쉬어도 그대로 있도록 몸 묶음 밖(root)에 둔다 ──
  const iceGeo = new THREE.IcosahedronGeometry(1, 1);
  {
    const p = iceGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { // 자리마다 들쭉날쭉하게 밀고 당겨 각진 덩어리로, 바닥은 평평하게
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.14 * Math.sin(x * 12.9 + y * 7.3 + z * 5.1);
      p.setXYZ(i, x * k, Math.max(-0.55, y * k), z * k);
    }
  }
  const ICE = new THREE.MeshStandardMaterial({ color: K.ice, roughness: 0.15, transparent: true, opacity: 0.5, depthWrite: false, flatShading: true, emissive: '#3f8fc0', emissiveIntensity: 0.25 });
  const ice = add(iceGeo, ICE, root, '얼음 덩어리', 0);
  ice.userData.noOutline = true;
  ice.position.set(0, 0.063, 0.03);
  ice.renderOrder = 2;
  ice.visible = false;
  // 금: 얼음 모서리 가운데 일부만 하얀 선으로 (깨어날 때 차츰 또렷해짐)
  const CRACK = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
  {
    const e = new THREE.EdgesGeometry(iceGeo, 1).attributes.position, pos = [];
    for (let i = 0; i < e.count; i += 2) if ((i / 2) % 5 < 2) pos.push(e.getX(i), e.getY(i), e.getZ(i), e.getX(i + 1), e.getY(i + 1), e.getZ(i + 1));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const lines = new THREE.LineSegments(g, CRACK);
    lines.name = '얼음 금';
    lines.scale.setScalar(1.004);
    lines.renderOrder = 3;
    ice.add(lines);
  }
  const ICE_SIZE = [0.115, 0.115, 0.185];

  hooks.lie = 0.068;
  hooks.back = 0; // 젖혀질 때는 뒷다리 축을 중심으로 서므로 따로 들지 않아도 됨
  hooks.topY = TOP;
  hooks.sweatAt = [0.05, 0.19, 0.12];
  hooks.bangX = 0.08;
  hooks.angerX = -0.08;
  hooks.markZ = HEAD_Z;
  hooks.breath = 1.4;
  hooks.dust = 'snow';
  const tuft = furGeo(0.0095), snowBit = new THREE.IcosahedronGeometry(0.0056, 0), shard = new THREE.TetrahedronGeometry(0.013, 0).scale(0.7, 1.3, 0.7), paperBit = flakeGeo(0.008, 0.0012);
  const snowChips = (obj, y, n, speed = 0.25) => C.chips(snowBit, [SNOW], obj, y, n, speed, false);
  const iceChips = (obj, y, n, speed = 0.3) => C.chips(shard, [ICE_CHIP], obj, y, n, speed);
  // 눈가루: 자리 obj 에서 천천히 날리는 눈 알갱이 n 개 (vy: 위로 솟는 빠르기 · out: 옆으로 퍼지는 빠르기)
  const powder = (obj, n, vy, out, life = 1) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, r = out * (0.4 + Math.random() * 0.8);
      C.drift(snowBit, SNOW, C.at(obj, 0, 0, 0), { life: life * (0.8 + Math.random() * 0.4), size: 0.7 + Math.random() * 0.5, v: new THREE.Vector3(Math.cos(a) * r, vy * (0.7 + Math.random() * 0.6), Math.sin(a) * r) });
    }
  };
  hooks.hitFx = () => { C.chips(tuft, [FUR, DARK], core, 0.12, 5); snowChips(core, 0.17, 3); kick(0.5); };
  hooks.dieFx = () => { C.chips(tuft, [FUR, DARK, TIP], core, 0.1, 8); snowChips(core, 0.09, 8, 0.3); C.chips(paperBit, [PAPER], core, 0.1, 6, 0.28); };
  // 앞발로 쿵: 두 앞발 밑에서 눈가루가 퍼지고 털 끝 눈꽃이 찰랑
  function stomp(size = 1) {
    for (const L of legs) if (L.front) C.dust(L.foot, 0, Math.round(6 * size), { size: 0.65 * size, spread: 0.028 * size, speed: 0.16 * size });
    snowChips(legs[0].foot, 0.004, Math.round(2 * size));
    snowChips(legs[1].foot, 0.004, Math.round(2 * size));
    kick(0.45 * size);
  }
  // 한 발만 쿵 (i: 0 왼 앞발 · 1 오른 앞발)
  function stompOne(i, size = 0.7) {
    C.dust(legs[i].foot, 0, Math.round(5 * size), { size: 0.6 * size, spread: 0.024 * size, speed: 0.14 * size });
    kick(0.3 * size);
  }

  // P 에 더하는 것: neck 목 (+ 숙임 · - 쳐듦) · hx·hy·hz 머리 · step 걸음 박자 · gait 다리 흔드는 정도 · wamp 보폭 · down 다리 접고 앉음
  // sink 네 다리를 굽혀 몸을 낮춤 · plant 몸을 기울여도 네 발 다 땅에 (기울기 축을 반대쪽 다리로 옮김)
  // lf·lh 앞·뒷다리 젖히기(+ 뒤로) · kf·kh 앞·뒷무릎 접기 · pawL·pawR 왼·오른 앞발을 땅에서 들어 올림 (0~1)
  // ear 귀 (+ 펼침) · flick 오른 귀 파닥 · tail 꼬리 · tk 코 마디 각 다섯 · tky 코 좌우 흔들림 · fz 눈꽃 흔들림 · droop 눈꽃이 축 처짐
  // glow 눈 결정 밝기 · spin 눈 결정 도는 빠르기(rad/초) · hot 눈 결정이 붉어짐 · ice 얼음 덩어리 · crack 얼음의 금
  // rx(몸 앞뒤 기울기)는 - 이면 뒷다리 축을 중심으로 일어서고, + 이면 앞다리 축을 중심으로 숙인다 (발이 땅에 붙어 있게)
  let stepPh = 0, speed = 0, hz = 0, lastFoot = 0, sprinkleT = 0;
  const walkAmp = () => (speed > 0 ? clamp(0.18 + speed * 1.0, 0.18, 0.38) : 0.27);
  // 열쇠 시간표 → 그때의 값 (내려찍을 땐 점점 빠르게)
  const keyed = (KEYS, u) => {
    for (let i = 0; i < KEYS.length - 1; i++) {
      const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
      if (u >= t0 && u <= t1) { const k = t1 > t0 ? (u - t0) / (t1 - t0) : 1; return lerp(a, b, a > b ? k * k : smooth(k)); }
    }
    return KEYS[KEYS.length - 1][1];
  };
  // 앞발 들기 정도 h (1 높이 듦 · 0 네 발 · -1 앞발로 쿵) 에 맞춘 온몸 자세. 몸이 무거워 큰사슴보다 덜 선다
  const rearPose = (P, h, high = 0.65) => {
    const rise = Math.max(0, h), hit = Math.max(0, -h);
    P.rx = -0.72 * high * rise + 0.07 * hit;
    P.neck = 0.3 * high * rise + 0.2 * hit; // 몸이 서도 얼굴은 앞을 봄
    P.hx = 0.15 * high * rise;
    P.lf = -0.7 * rise - 0.15 * hit; // 든 앞발은 가슴 앞에 접고, 찍을 땐 앞으로 내디딤
    P.kf = 1.4 * rise;
    P.plant = Math.min(1, hit * 4); P.sink = 0.007 * hit; // 찍는 순간 앞다리가 눌리며 앞몸이 내려감
    P.sy *= 1 - 0.035 * hit;
  };
  hooks.pose = (P, { state, u, t, dt, once }) => {
    if (state === 'walk') {
      const want = speed > 0 ? clamp(speed / (4 * H * Math.tan(walkAmp())), 0.45, 1.6) : 0.85;
      hz = hz > 0 ? hz + (want - hz) * Math.min(1, dt * 8) : want;
      stepPh += dt * hz;
    } else hz = 0;
    if (state !== 'shell') sprinkleT = 0;
    Object.assign(P, { neck: 0, hx: 0, hy: 0, hz: 0, step: stepPh, gait: 0, wamp: walkAmp(), down: 0, sink: 0, plant: 0,
      lf: 0, lh: 0, kf: 0, kh: 0, pawL: 0, pawR: 0, ear: 0, flick: 0, tail: 0.2 * Math.sin(t * 2.2),
      tk: T_REST.map((v, i) => v + 0.04 * Math.sin(t * 1.1 + i * 0.7)), tky: 0.06 * Math.sin(t * 0.9), fz: 0.05 * Math.sin(t * 1.6), droop: 0,
      glow: 0.55 + 0.1 * Math.sin(t * 2), spin: 0.5, hot: 0, ice: 0, crack: 0 });
    if (state === 'idle') {
      // 듬직하게 서서 숨 쉬며 가끔 코를 들어 킁킁(2~4) → 두리번(4.5~6.5) → 귀를 파닥(7.2)
      const c = t % 9;
      const sniff = Math.sin(seg(c, 2, 4) * PI);
      const look = c > 4.5 && c < 6.5 ? Math.sin(seg(c, 4.5, 6.5) * PI * 2) : 0;
      P.rz = 0.008 * Math.sin(t * 1.2);
      P.hx = 0.03 * Math.sin(t * 0.8) - 0.05 * sniff;
      P.hy = 0.3 * look;
      P.tk = mixA(P.tk, T_SPRINKLE, 0.55 * sniff);
      P.tk[4] += 0.25 * Math.sin(c * 14) * sniff;
      P.tky += 0.15 * look;
      P.fz += 0.05 * look;
      P.flick = Math.sin(seg(c, 7.2, 7.7) * PI * 4) * (1 - seg(c, 7.2, 7.7));
      return false;
    }
    if (state === 'sleep') {
      // 얼음 덩어리 속에서 다리를 접고 웅크려 쿨쿨 (얼음은 가만히 있고 그 안에서 등만 들썩)
      P.down = 1;
      P.neck = 0.15; P.hx = -0.1; P.hy = 0.12;
      P.tk = T_LAY.slice(); P.tky = 0.25;
      P.sy = 1 + 0.025 * Math.sin(t * 1.2);
      P.eyes = 'closed'; P.blink = 0; P.mouth = 'cat';
      P.ear = -0.3; P.tail = 0;
      P.droop = 1; P.fz = 0;
      P.glow = 0.16 + 0.05 * Math.sin(t * 1.2); P.spin = 0.12;
      P.ice = 1;
      return true;
    }
    if (state === 'wake') {
      // 얼음에 금이 가며 덜덜(0~0.45) → 와장창 깨짐(0.45) → 일어나(0.5~1.2) 머리를 털고(1.2~1.55) → 코를 치켜들고 욺(1.55~2.15)
      const crack = seg(u, 0, 0.4);
      const up = smooth(seg(u, 0.5, 1.2));
      P.ice = u < 0.45 ? 1 : 0;
      P.crack = crack;
      P.x = u < 0.45 ? Math.sin(u * 64) * 0.0016 * crack : 0;
      P.down = 1 - up;
      P.neck = 0.15 * (1 - up); P.hx = -0.1 * (1 - up); P.hy = 0.12 * (1 - up);
      P.ear = -0.3 * (1 - up);
      P.droop = 1 - up;
      if (u < 0.45) { P.eyes = 'closed'; P.blink = 0; } else if (u < 0.75) P.eyeS = 1.3;
      const shake = Math.sin(seg(u, 1.2, 1.55) * PI);
      P.hy += Math.sin(u * 42) * 0.25 * shake;
      P.hz = Math.sin(u * 42 + 0.6) * 0.1 * shake;
      P.fz = Math.sin(u * 42) * 0.25 * shake;
      const raise = smooth(seg(u, 1.45, 1.75)) * (1 - smooth(seg(u, 2.0, 2.2)));
      const cry = Math.sin(seg(u, 1.6, 2.15) * PI);
      P.tk = mixA(mixA(T_LAY, T_REST, up), T_UP, raise);
      P.tky = 0.25 * (1 - up);
      P.neck -= 0.4 * cry; P.hx -= 0.2 * cry;
      if (cry > 0.3) { P.mouth = 'o'; P.eyes = 'angry'; }
      P.glow = lerp(0.2, 0.7, up) + 0.5 * cry; P.spin = lerp(0.12, 0.5, up) + 3 * cry;
      if (once('c1', 0.12) || once('c2', 0.28)) iceChips(core, 0.13, 2, 0.2);
      if (once('break', 0.45)) { iceChips(core, 0.1, 16, 0.42); snowChips(core, 0.12, 8, 0.35); C.dust(core, 0.004, 10, { size: 0.8, spread: 0.08, speed: 0.2 }); kick(0.7); }
      if (once('snow1', 1.25) || once('snow2', 1.42)) { snowChips(head, 0.04, 4); snowChips(core, 0.17, 3); }
      if (once('cry', 1.75)) { powder(tipG, 5, 0.12, 0.05); kick(0.35); }
      return true;
    }
    if (state === 'walk') {
      // 쿵쿵: 같은 쪽 뒷발 → 앞발 순서로 내디딤 · 코가 좌우로 흔들리고 털 끝 눈꽃이 찰랑
      P.gait = 1;
      const ph = stepPh * PI * 2, foot = Math.floor(stepPh * 2);
      if (foot !== lastFoot) { // 앞발을 디딜 때마다 발밑에 눈가루 · 눈꽃이 찰랑
        lastFoot = foot;
        C.dust(legs[foot % 2 ? 0 : 1].foot, 0, 3, { size: 0.5, spread: 0.016 });
        kick(0.16);
      }
      P.y = (0.5 + 0.5 * Math.cos(ph * 2)) * 0.003 - 0.003;
      P.rz = Math.sin(ph) * 0.03;
      P.hx = 0.05 + Math.cos(ph * 2) * 0.035;
      P.hy = Math.sin(ph) * 0.05;
      P.tky = Math.sin(ph - 0.6) * 0.2;
      P.tk[0] += Math.cos(ph * 2) * 0.07;
      P.tk[3] += Math.cos(ph * 2 - 0.8) * 0.1;
      P.fz = Math.sin(ph) * 0.22;
      P.ear = 0.15 * Math.sin(ph * 2);
      return true;
    }
    if (state === 'bite') {
      // 코를 몸 쪽으로 감아 옆으로 뺐다가(0~0.38) 앞으로 짧게 휘두름(0.55 에 닿음) → 제자리
      const wind = smooth(seg(u, 0, 0.38));
      const sw = seg(u, 0.42, 0.56) ** 1.6;
      const on = 1 - smooth(seg(u, 0.8, 1.25));
      P.tk = mixA(T_REST, mixA(mixA(T_REST, T_WIND, wind), T_FWD, sw), on);
      P.tky = lerp(-0.55 * wind, 0.35, sw) * on;
      P.neck = lerp(-0.12 * wind, 0.18, sw) * on;
      P.hy = lerp(-0.3 * wind, 0.2, sw) * on;
      P.z = lerp(-0.008 * wind, 0.018, sw) * on;
      P.rx = lerp(-0.03 * wind, 0.05, sw) * on; P.plant = 1;
      P.ear = 0.5 * on;
      P.eyes = 'angry';
      if (once('hit', MAEMEO_MOTIONS.bite.hit)) { snowChips(tipG, 0, 4, 0.3); C.dust(tipG, 0, 4, { size: 0.5, spread: 0.02 }); kick(0.4); }
      return true;
    }
    if (state === 'spray') {
      // 엄니 쓸기: 코를 말아 올리고 머리를 왼쪽으로 젖혀 낮춤(0~0.8 예고) → 0.95초에 엄니로 앞을 오른쪽까지 크게 쓸어 넘김 → 제자리
      const HIT = MAEMEO_MOTIONS.spray.hit;
      const wind = smooth(seg(u, 0, 0.7));
      const sw = seg(u, HIT - 0.13, HIT + 0.1) ** 1.5;
      const on = 1 - smooth(seg(u, 1.3, 1.85));
      const side = lerp(-wind, 1, sw) * on; // -1 왼쪽으로 젖힘 → 1 오른쪽으로 쓸어 넘김
      P.tk = mixA(T_REST, T_TUCK, Math.max(wind, sw) * on);
      P.hy = 0.8 * side;
      P.ry = 0.28 * side;
      P.hz = -0.22 * side;
      P.neck = (0.3 * wind - 0.12 * sw) * on;
      P.hx = 0.1 * wind * on;
      P.sink = 0.006 * wind * (1 - sw) * on;
      P.z = lerp(-0.01 * wind, 0.02, sw) * on;
      P.rz = -0.05 * side;
      P.ear = 0.6 * on;
      P.eyes = 'angry'; P.mouth = 'grit';
      P.glow = 0.6 + 0.5 * wind * on + 0.9 * Math.sin(seg(u, HIT - 0.1, HIT + 0.35) * PI); P.spin = 0.5 + 5 * wind * on;
      P.fz = -0.3 * side;
      if (once('hit', HIT)) { C.dust(crystalG, 0, 9, { size: 0.75, spread: 0.06, speed: 0.22 }); snowChips(crystalG, 0, 6, 0.38); kick(0.6); }
      return true;
    }
    if (state === 'stroke') {
      // 코 내려치기: 코를 하늘 높이 들어 올리며 몸을 젖힘(0~0.85 예고) → 1.1초에 앞 바닥을 쾅 → 잠깐 버티다 제자리
      const HIT = MAEMEO_MOTIONS.stroke.hit;
      const up = smooth(seg(u, 0, 0.8));
      const sl = seg(u, HIT - 0.13, HIT) ** 2;
      const on = 1 - smooth(seg(u, 1.55, 2.15));
      P.tk = mixA(T_REST, mixA(mixA(T_REST, T_HIGH, up), T_SLAM, sl), on);
      P.tk[4] += Math.sin(u * 30) * 0.12 * up * (1 - sl);
      P.neck = lerp(-0.4 * up, 0.45, sl) * on;
      P.hx = lerp(-0.15 * up, 0.08, sl) * on;
      P.rx = lerp(-0.14 * up, 0.08, sl) * on; P.plant = sl;
      P.sink = 0.008 * sl * on;
      P.z = lerp(-0.01 * up, 0.016, sl) * on;
      P.ear = 0.6 * on;
      P.eyes = 'angry'; P.mouth = up > 0.4 && sl < 0.5 ? 'o' : 'grit';
      P.glow = 0.6 + 0.4 * up * on;
      if (u > HIT && u < HIT + 0.4) { const w = wobble(u - HIT, 6, 30); P.sxz *= 1 + 0.04 * w; P.sy *= 1 - 0.04 * w; }
      if (once('hit', HIT)) {
        C.dust(tipG, 0, 10, { size: 0.85, spread: 0.045, speed: 0.24 });
        snowChips(tipG, 0, 7, 0.4);
        powder(tipG, 6, 0.16, 0.1, 0.9);
        kick(0.7);
      }
      return true;
    }
    if (state === 'roar') {
      // 눈보라 숨: 숨을 들이쉬며 몸이 부풀고 코를 말아 쥠(0~1.05 예고) → 1.2초에 코와 입으로 둘레에 눈보라를 뿜음(~1.9) → 제자리
      const HIT = MAEMEO_MOTIONS.roar.hit;
      const inh = smooth(seg(u, 0, 1.05));
      const out = smooth(seg(u, HIT - 0.12, HIT));
      const blow = out * (1 - smooth(seg(u, 1.85, 2.1)));
      const on = 1 - smooth(seg(u, 1.95, 2.35));
      P.sxz *= 1 + 0.09 * inh * (1 - out) - 0.03 * blow;
      P.sy *= 1 + 0.07 * inh * (1 - out) - 0.02 * blow;
      P.tk = mixA(T_REST, mixA(mixA(T_REST, T_SUCK, inh), T_FWD, out), on);
      P.tk[0] += 0.15 * blow;
      P.neck = lerp(-0.3 * inh, 0.05, out) * on;
      P.hx = lerp(-0.18 * inh, 0, out) * on + Math.sin(u * 50) * 0.02 * blow;
      P.hy = Math.sin((u - HIT) * 8) * 0.4 * blow; // 뿜으며 고개를 좌우로 돌려 둘레에 뿌림
      P.tky = Math.sin((u - HIT) * 8 - 0.5) * 0.35 * blow;
      P.z = lerp(-0.01 * inh, 0.012, out) * on;
      P.ear = lerp(-0.3 * inh, 0.7, out) * on;
      P.eyes = out > 0.2 && on > 0.5 ? 'angry' : P.eyes;
      if (inh > 0.3 && on > 0.3) P.mouth = 'o';
      P.glow = 0.6 + 0.6 * inh * on + 0.5 * blow; P.spin = 0.5 + 4 * inh * on;
      P.fz = Math.sin(u * 22) * 0.2 * blow;
      for (let i = 0; i < 6; i++) {
        if (once(`b${i}`, HIT + i * 0.12)) {
          C.puffs(tipG, 0, 5, { size: 1.5, spread: 0.03, rise: 0.03 });
          C.puffs(core, 0.07, 8, { size: 1.9, spread: 0.11, rise: 0.02 });
          powder(tipG, 4, 0.05, 0.28, 0.8);
          if (i % 2 === 0) C.dust(core, 0.004, 8, { size: 0.8, spread: 0.1, speed: 0.26 });
        }
      }
      if (once('kick', HIT)) kick(0.7);
      return true;
    }
    if (state === 'tide') {
      // 눈사태 부르기: 코를 치켜듦(~0.4) → 앞발을 번갈아 쿵쿵 구르며 코로 길게 나팔(0.4~2.4, 몸이 떨림) → 2.4초에 크게 한 번 쿵 → 제자리
      const { spin: S, hit: HIT } = MAEMEO_MOTIONS.tide;
      const up = smooth(seg(u, 0, S)) * (1 - smooth(seg(u, HIT + 0.3, 3.3)));
      const call = smooth(seg(u, S, S + 0.15)) * (1 - smooth(seg(u, HIT - 0.32, HIT - 0.2)));
      const h = keyed([[0, 0], [HIT - 0.3, 0], [HIT - 0.12, 0.8], [HIT - 0.07, 0.8], [HIT, -1.15], [HIT + 0.3, -1], [3.3, 0]], u);
      rearPose(P, h);
      P.neck -= 0.38 * up; P.hx -= 0.15 * up;
      P.tk = mixA(T_REST, T_UP, up);
      P.tk[3] += Math.sin(u * 44) * 0.07 * call; P.tk[4] += Math.sin(u * 44 + 1) * 0.1 * call; // 나팔을 부는 코끝이 떨림
      const q = (u - S) * 2.5 * PI * 2; // 1초에 두 번 반씩 번갈아 구름
      P.pawR = Math.max(0, Math.sin(q)) * call;
      P.pawL = Math.max(0, -Math.sin(q)) * call;
      P.x = Math.sin(u * 75) * 0.0012 * call;
      P.sxz *= 1 + 0.012 * Math.sin(u * 50) * call;
      P.rz = Math.sin(q) * 0.025 * call;
      P.ear = 0.7 * up;
      P.eyes = 'angry'; P.mouth = call > 0.3 || h > 0.3 ? 'o' : 'grit';
      P.glow = 0.6 + 0.8 * call + 1.2 * Math.sin(seg(u, HIT - 0.05, HIT + 0.5) * PI); P.spin = 0.5 + 5 * Math.max(call, up * 0.4);
      P.fz = Math.sin(u * 26) * 0.12 * call;
      for (let i = 0; i < 5; i++) {
        const tr = S + (i + 0.5) / 2.5, tl = S + (i + 1) / 2.5; // 오른발 · 왼발이 땅에 닿는 때
        if (tr < HIT - 0.25 && once(`r${i}`, tr)) stompOne(1);
        if (tl < HIT - 0.25 && once(`l${i}`, tl)) stompOne(0);
        if (once(`n${i}`, S + 0.1 + i * 0.36)) powder(tipG, 3, 0.14, 0.05, 0.8);
      }
      if (once('big', HIT)) { stomp(1.6); C.dust(core, 0.004, 12, { size: 1, spread: 0.1, speed: 0.3 }); snowChips(core, 0.1, 8, 0.4); }
      if (u > HIT && u < HIT + 0.4) { const w = wobble(u - HIT, 6, 30); P.sxz *= 1 + 0.06 * w; }
      return true;
    }
    if (state === 'quake') {
      // 앞발을 들었다(0.15~0.95) 쿵(1.15) → 반쯤 들었다 쿵(1.8) → 크게 들었다 가장 세게 쿵(2.45). 들 때마다 코도 치켜듦
      const h = keyed([[0, 0], [0.15, 0], [0.95, 1], [1.0, 1], [1.15, -1], [1.35, -1], [1.58, 0.65], [1.66, 0.65], [1.8, -1], [2.0, -1], [2.24, 1.1], [2.32, 1.1], [2.45, -1.15], [2.65, -1.15], [3.0, 0]], u);
      rearPose(P, h);
      P.tk = mixA(T_REST, T_UP, 0.8 * clamp(h, 0, 1));
      P.ear = 0.5 * Math.abs(clamp(h, -1, 1));
      P.eyes = 'angry'; P.mouth = h > 0.5 ? 'o' : 'grit';
      MAEMEO_MOTIONS.quake.hits.forEach((at, i) => {
        if (once(`q${i}`, at)) stomp(0.95 + 0.25 * i); // 갈수록 크게
        if (u > at && u < at + 0.35) { const w = wobble(u - at, 6, 30); P.sxz *= 1 + (0.035 + 0.012 * i) * w; }
      });
      if (u > 2.45) P.anger = 1 - seg(u, 2.45, 3.0);
      return true;
    }
    if (state === 'phase') {
      // 분노: 몸을 낮췄다가(0~0.3) 코를 치켜들고 길게 울부짖음(0.3~1.5) · 눈 결정이 붉고 세게 빛나며 빨리 돎
      const crouch = smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, 0.25, 0.45)));
      const cry = smooth(seg(u, 0.3, 0.5)) * (1 - smooth(seg(u, 1.25, 1.55)));
      P.sink = 0.009 * crouch;
      P.neck = 0.25 * crouch - 0.45 * cry;
      P.hx = -0.25 * cry + Math.sin(u * 48) * 0.025 * cry;
      P.hy = Math.sin(u * 21) * 0.06 * cry;
      P.rx = -0.1 * cry; P.plant = 1;
      P.tk = mixA(T_REST, T_UP, cry);
      P.tk[4] += Math.sin(u * 40) * 0.1 * cry;
      P.anger = cry; P.red = 0.6 * cry;
      P.ear = 0.8 * Math.max(crouch, cry);
      P.eyes = 'angry'; P.mouth = cry > 0.3 ? 'o' : 'grit';
      P.hot = Math.max(cry, smooth(seg(u, 0.1, 0.3)) * (1 - seg(u, 1.3, 1.6)));
      P.glow = 0.6 + 1.5 * P.hot + 0.3 * Math.sin(u * 24) * cry; P.spin = 0.5 + 9 * P.hot;
      P.fz = Math.sin(u * 30) * 0.16 * cry;
      if (once('c1', 0.5)) { kick(0.6); powder(tipG, 5, 0.15, 0.06); snowChips(core, 0.17, 4); }
      if (once('c2', 0.95)) kick(0.5);
      return true;
    }
    if (state === 'shell') {
      // 기믹: 코로 눈을 하늘에 뿜어 올린 뒤(0.1~1.0) 가만히 서서 코끝으로 눈가루를 솔솔 뿌림 · 눈 결정이 밝게 빛나며 빨리 돎
      const on = smooth(seg(u, 0, 0.35));
      const up = smooth(seg(u, 0.1, 0.45)) * (1 - smooth(seg(u, 0.8, 1.2)));
      const hold = smooth(seg(u, 0.9, 1.3));
      P.tk = mixA(mixA(T_REST, T_HIGH, up), T_SPRINKLE, hold);
      P.tk[3] += 0.12 * Math.sin(t * 2.4) * hold; P.tk[4] += 0.2 * Math.sin(t * 3.1 + 1) * hold; // 코끝을 살살 흔듦
      P.tky = 0.18 * Math.sin(t * 1.3) * hold;
      P.neck = -0.3 * up - 0.06 * hold;
      P.hx = -0.1 * up + 0.02 * Math.sin(t * 1.3) * hold;
      P.ear = 0.3 * on;
      P.glow = 0.6 + (0.8 + 0.25 * Math.sin(t * 5)) * on; P.spin = 0.5 + 4.5 * on;
      if (once('up', 0.5)) { powder(tipG, 10, 0.3, 0.06, 1.1); snowChips(tipG, 0, 4, 0.12); kick(0.3); }
      if (u > 1.25) {
        sprinkleT += dt;
        if (sprinkleT > 0.16) { sprinkleT = 0; powder(tipG, 1, -0.07, 0.025, 1); }
      }
      return true;
    }
    if (state === 'burst') {
      // 기믹 실패: 눈 결정이 쨍 깨지듯 번쩍(0.1~0.5) → 두 앞발을 들었다(~1.0) 1.2초에 쾅, 발밑에서 얼음 조각이 튐 → 제자리
      const h = keyed([[0, 0], [0.2, 0], [0.9, 1.15], [1.02, 1.15], [1.2, -1.15], [1.55, -1], [1.95, 0]], u);
      rearPose(P, h);
      const zap = Math.sin(seg(u, 0.08, 0.5) * PI);
      P.tk = mixA(T_REST, T_UP, 0.8 * clamp(h, 0, 1));
      P.ear = 0.6 * Math.abs(clamp(h, -1, 1));
      P.eyes = 'angry'; P.mouth = h > 0.5 ? 'o' : 'grit';
      P.hot = 0.6 * zap + 0.5 * Math.sin(seg(u, 1.15, 1.6) * PI);
      P.glow = 0.6 + 2 * zap * (0.7 + 0.3 * Math.sin(u * 70)) + 1.2 * Math.sin(seg(u, 1.15, 1.6) * PI);
      P.spin = 0.5 + 10 * zap;
      P.fz = Math.sin(u * 34) * 0.12 * Math.max(0, h);
      if (once('zap', 0.12)) { iceChips(crystalG, 0, 4, 0.22); kick(0.4); }
      if (once('bang', MAEMEO_MOTIONS.burst.hit)) { stomp(1.5); iceChips(legs[0].foot, 0.004, 5, 0.38); iceChips(legs[1].foot, 0.004, 5, 0.38); }
      if (u > 1.2 && u < 1.55) { const w = wobble(u - 1.2, 6, 30); P.sxz *= 1 + 0.055 * w; }
      return true;
    }
    if (state === 'down') {
      // 무너짐: 다리가 풀려 털썩 주저앉고 머리가 빙빙, 눈은 뱅글. 털의 눈꽃이 축 처지고 눈 결정이 흐려짐 → 5.5초쯤 다시 일어섬
      const f = smooth(seg(u, 0, 0.45)) * (1 - smooth(seg(u, 5.5, 5.95)));
      const a = u * 3;
      P.down = f;
      P.sy *= 1 - 0.1 * wobble(u - 0.42, 6, 22) * (u > 0.42 ? 1 : 0); // 털썩
      P.rz = 0.04 * Math.sin(u * 2.2) * f;
      P.neck = 0.1 * f + 0.06 * Math.cos(a) * f;
      P.hx = 0.05 * Math.cos(a) * f;
      P.hy = 0.35 * Math.sin(a) * f;
      P.hz = 0.2 * Math.sin(a + 1) * f;
      P.tk = mixA(P.tk, T_LAY, f);
      P.tky = 0.3 * Math.sin(a - 0.8) * f;
      P.ear = -0.45 * f;
      P.droop = f; P.fz *= 1 - f;
      P.glow = lerp(P.glow, 0.1 + 0.04 * Math.sin(u * 9), f); P.spin = lerp(0.5, 0.06, f);
      if (f > 0.4) { P.eyes = 'dizzy'; P.mouth = 'wavy'; P.blink = 1; }
      if (once('thud', 0.42)) { C.dust(core, 0.004, 10, { size: 0.75, spread: 0.07 }); iceChips(core, 0.1, 8, 0.32); snowChips(core, 0.12, 5, 0.3); kick(0.6); }
      return true;
    }
    if (state === 'notice') { P.neck = -0.15; P.ear = 0.7; P.tk = mixA(P.tk, T_SPRINKLE, 0.6); }
    if (state === 'angry') { P.neck = 0.15; P.hx = 0.08; P.ear = 0.8; P.sink = 0.004; P.tk = mixA(P.tk, T_UP, 0.5); P.fz = Math.sin(u * 40) * 0.1; P.glow = 1; P.spin = 3; }
    if (state === 'hit' || state === 'die') { P.tk = mixA(P.tk, T_WIND, 0.5); P.glow = 0.3; }
    return false;
  };

  hooks.apply = (P, { t, dt }) => {
    // 몸 기울기를 다리 축에 맞춰: 일어설 땐 뒷다리 축, 숙일 땐 앞다리 축을 중심으로 돈다 (디딘 발이 미끄러지지 않게)
    const th = core.rotation.x;
    P.red = Math.min(P.red, 0.2); // 짙은 털이 주황색으로 물들지 않게 붉은 기운은 은은하게
    const zp = th < 0 ? lerp(HIND_Z, FRONT_Z, P.plant) : lerp(FRONT_Z, HIND_Z, P.plant);
    const cs = Math.cos(th), sn = Math.sin(th);
    const lying = Math.max(P.down, P.limp);
    core.position.set(0, H - (H * cs - zp * sn) - (0.0012 + P.sink) * (1 - lying), zp - (H * sn + zp * cs)); // 0.0012: 서 있을 때도 무릎을 살짝 굽혀 둠
    body.position.y -= DROP * P.down; // 앉으면 배를 땅 가까이
    neck.rotation.x = P.neck + 0.1 * P.limp;
    head.rotation.set(P.hx, P.hy, P.hz);
    tail.rotation.set(0.1, 0, P.tail);
    for (const { g, s } of ears) g.rotation.y = -s * (0.45 + 0.6 * P.ear - 0.3 * P.limp + (s > 0 ? 0.5 * P.flick : 0));
    // 코: 마디마다 앞으로 든 각만큼 돌림 (첫 마디는 좌우로도 흔들림)
    trunk.forEach((g, i) => g.rotation.set(-P.tk[i], 0, i === 0 ? P.tky : 0));
    // 눈 결정: 밝기·빛깔·도는 빠르기. 흐릴 땐 잿빛, 화나면 붉게
    crystalA += dt * P.spin;
    const glow = clamp(P.glow + boost, 0, 3), hot = clamp(P.hot, 0, 1);
    crystalSpin.rotation.z = crystalA;
    crystalG.position.y = CRYSTAL[1] + 0.003 * Math.sin(t * 1.4);
    crystalG.rotation.y = 0.28 * Math.sin(t * 0.7); // 옆에서도 보이게 천천히 이쪽저쪽
    crystalG.scale.setScalar(1 + 0.1 * clamp(glow - 0.6, 0, 1.5));
    tint.copy(cDim).lerp(cGlow, clamp(glow * 1.8, 0, 1)).lerp(cHot, hot).multiplyScalar(0.12 + 0.62 * glow);
    for (const m of crystalParts) { // 만화 재질로 바뀐 뒤에도 지금 쓰는 재질에 바로 넣는다
      m.material.emissive.setRGB(tint.r + P.flash, tint.g + P.flash, tint.b + P.flash * 0.9);
      m.material.emissiveIntensity = 1;
    }
    // 털 끝 눈꽃: 걸음·몸짓에 따라 흔들리고, 앉으면 바닥에 펼쳐지며, 무너지면 축 처짐
    joltAge += dt;
    const swing = jolt * Math.exp(-2.6 * joltAge) * Math.sin(13 * joltAge);
    for (const f of flakes) {
      const own = (0.05 * Math.sin(t * 2.1 + f.ph) + swing * Math.cos(f.ph)) * (1 - 0.8 * P.droop);
      const hang = -0.8 * th * (1 - lying); // 몸이 기울어도 아래로 늘어짐
      if (f.s) f.pivot.rotation.set(P.fz * (0.8 + 0.4 * Math.sin(f.ph)) + own + hang, 0, f.s * (0.12 + 1.2 * lying + 0.5 * Math.abs(own)));
      else {
        f.pivot.rotation.set(hang + own + f.flip * 1.45 * lying, 0, P.fz * 0.6);
        f.pivot.scale.setScalar(1 - 0.5 * lying);
      }
      f.m.rotation.set(f.s ? 0 : 0.5 * P.droop * f.flip, f.s ? 0.7 * P.droop * Math.sin(f.ph) : 0, f.s ? 0.35 * P.droop * f.flip : 0);
      f.m.scale.y = 1 - 0.22 * P.droop;
    }
    // 얼음 덩어리: 잠잘 때만. 금이 갈수록 하얗게
    ice.visible = P.ice > 0.02 && P.show > 0.5;
    if (ice.visible) {
      const k = P.ice * (1 + 0.025 * P.crack);
      ice.scale.set(ICE_SIZE[0] * k, ICE_SIZE[1] * k, ICE_SIZE[2] * k);
      ice.position.x = P.x * 1.5;
      ICE.opacity = 0.5 * Math.min(1, P.ice) + 0.12 * P.crack;
      CRACK.opacity = clamp(P.crack * 1.3, 0, 1);
    }
    const rearK = smooth(seg(Math.abs(th), 0.1, 0.6)); // 많이 기울면 들린 쪽 다리는 땅을 놓음
    for (const { g, knee, foot, sx, front } of legs) {
      const s = front ? 1 : -1; // 앞무릎은 앞으로, 뒷무릎(뒤꿈치)은 뒤로 굽음
      let a = front ? P.lf : P.lh, fold = front ? P.kf : P.kh, lift = 0, stretch = 1;
      if (P.gait > 0.001) {
        // 같은 쪽 뒷발 → 앞발 순서 (왼 뒷발 0 · 왼 앞발 0.25 · 오른 뒷발 0.5 · 오른 앞발 0.75)
        const ph = (P.step + (front ? 0.25 : 0) + (sx > 0 ? 0.5 : 0)) * PI * 2;
        a += Math.sin(ph) * P.wamp * P.gait;
        lift = 0.01 * Math.max(0, -Math.cos(ph)) * P.gait; // 발이 앞으로 나가는 동안 들림
      }
      const paw = front ? clamp(sx > 0 ? P.pawR : P.pawL, 0, 1) : 0; // 한 발만 들어 구르기
      a -= 0.6 * paw; fold += 1.2 * paw;
      // 어깨·엉덩이 축의 땅 위 높이 (몸 기울기·좌우 흔들림·걸음의 들썩임까지)
      const X = sx * LEG_X, Z = front ? FRONT_Z : HIND_Z;
      const hip = core.position.y + (X * Math.sin(P.rz) + H * Math.cos(P.rz)) * cs - Z * sn + (P.gait > 0.001 ? P.y : 0) - DROP * P.down;
      // 디딘 다리: 발바닥이 땅에 닿게 무릎 각도를 셈함 (일어설 땐 뒷다리, 숙일 땐 앞다리 · 조금 기울 땐 네 다리 다)
      const planted = (th < 0 && !front) || (th > 0 && front) ? 1 : 1 - rearK;
      const keep = planted * (1 - lying) * (1 - clamp(paw * 4, 0, 1));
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
      foot.rotation.x = -(a + fold + th) * Math.min(1, keep) * (1 - P.limp); // 디딘 발은 땅과 나란히
    }
    // 화남·느낌표는 머리 위에 (일어서면 함께 올라가고, 앉거나 숙이면 내려감)
    const k = 1 - P.limp, headZ = core.position.z + HEAD_Y * sn + HEAD_Z * cs;
    hooks.topY = lerp(TOP, core.position.y + HEAD_Y * cs - HEAD_Z * sn + TOP - HEAD_Y - DROP * P.down - 0.04 * Math.max(0, P.neck), k) + 0.01;
    hooks.markZ = headZ * Math.cos(P.ry) * k;
    hooks.bangX = 0.08 + headZ * Math.sin(P.ry) * k;
    hooks.angerX = -0.08 + headZ * Math.sin(P.ry) * k;
  };

  // 바깥(forestboss.js·기믹)이 부름
  C.api.setSpeed = (v) => { speed = v; }; // 실제로 움직이는 빠르기 (모델 단위/초) 에 걸음 박자를 맞춤
  // setCrystal(k): 엄니 사이 눈 결정에 밝기를 더함 (0 보통 ~ 1 아주 밝게). 기믹 퍼즐이 풀려 가는 만큼 밝히고 싶을 때. 안 불러도 된다
  C.api.setCrystal = (k) => { boost = clamp(Number(k) || 0, 0, 1.5); };
  return C.api;
}
