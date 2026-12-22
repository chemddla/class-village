// 왕두꺼비: 안개 늪 버들 웅덩이 남쪽 연잎 못의 필드보스 (Lv30, shared/swamp.js SWAMP_TOAD · 싸움은 forestboss.js · docs/늪_사냥터_설계.md 5-3)
// 숲의 개굴이(참개구리)와 겹치지 않게: 날씬하게 앉은 초록 개구리 대신 넓적하고 납작하게 엎드린 흙갈색 두꺼비 (forestkit loft)
// 등 흙갈색 → 옆 누런 갈색 → 배 크림 · 등과 옆구리에 오돌토돌 혹 · 눈 뒤 콩팥 모양 귀샘(독샘) 둘 · 이마에 금빛 혹 셋이 왕관처럼 ·
// 턱 밑 울음주머니 · 짧고 굵은 다리 (뒷다리는 옆구리에 접힘, 발가락 끝 동그란 굳은살)
// 걸음은 폴짝이 아니라 엉금엉금 (대각선 다리끼리). 멀리 다가갈 땐 낮고 길게 한 번 폴짝(hop)
// 동작 이름·닿는 때(hit)는 forestboss.js 가 같은 표에서 읽는다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createMudFx } from './mudfx.js';
import { createCritter, PI, seg, smooth, wobble, lerp, bounce, keys, loft, at } from './forestkit.js';

export const DUKKEOBI_MOTIONS = {
  sleep: { label: '잠 (연잎 옆에 납작)', loop: true },
  wake: { label: '깨어남', dur: 2.2 },
  idle: { label: '대기 (턱밑 벌렁)', loop: true },
  walk: { label: '걷기 (엉금엉금)', loop: true },
  hop: { label: '폴짝 다가가기', dur: 1.3, jump: [0.35, 0.9] }, // jump 동안 forestboss.js 가 몸을 앞으로 옮김
  bite: { label: '꿀꺽', dur: 1.1, hit: 0.45 },
  // 혀 낚아채기: hit 때 혀가 끝까지 나가 닿고, 맞은 학생은 back 까지 끌려옴 (forestboss.js 가 같은 값을 읽음)
  tongue: { label: '혀 낚아채기', dur: 1.5, hit: 0.75, back: 1.02 },
  tongueRage: { label: '혀 두 갈래 (화남)', dur: 1.9, hits: [0.75, 1.15], back: 0.27, yaw: 0.3 }, // 왼쪽(-yaw) → 오른쪽(+yaw)
  flop: { label: '부풀어 내려찍기', dur: 2.4, jump: [0.9, 1.5], hit: 1.5 }, // 0~0.8 부풂 → jump 동안 학생 자리로 날아가 hit 에 쿵
  ooze: { label: '귀샘 독', dur: 2.6, hit: 1.0 }, // hit 에 독 안개가 퍼짐
  howl: { label: '개굴 합창', dur: 2.6, hit: 1.6 }, // 개굴이를 부름 (forestboss.js howlHp)
  phase: { label: '분노', dur: 1.8 },
  die: { label: '쓰러짐 (바람 빠짐)', dur: 2.4 },
};
export const TONGUE_REACH = 0.47; // 혀가 쭉 나갔을 때 길이 (몸 단위, 입에서부터). forestboss.js size 3 이면 약 7.2m

const TOP = 0.072;
// 엎드린 두꺼비 몸: 납작하고 넓적, 엉덩이는 둥글고 머리는 뭉툭 (뒤 → 앞). 앞쪽이 아주 조금만 들림
const BODY = [
  { z: -0.056, w: 0.014, ht: 0.008, hb: 0.006, y: 0.017 },
  { z: -0.046, w: 0.036, ht: 0.019, hb: 0.012, y: 0.021 },
  { z: -0.028, w: 0.053, ht: 0.027, hb: 0.02, y: 0.026 },
  { z: -0.006, w: 0.058, ht: 0.029, hb: 0.024, y: 0.03 },
  { z: 0.016, w: 0.055, ht: 0.025, hb: 0.024, y: 0.032 },
  { z: 0.034, w: 0.047, ht: 0.018, hb: 0.02, y: 0.033 },
  { z: 0.048, w: 0.033, ht: 0.011, hb: 0.011, y: 0.032 },
  { z: 0.057, w: 0.014, ht: 0.005, hb: 0.005, y: 0.031 },
];
const surf = (z, a, n = 2.6) => {
  const r = at(BODY, z), ca = Math.cos(a), sa = Math.sin(a);
  const ex = Math.sign(ca) * Math.abs(ca) ** (2 / n), ey = Math.sign(sa) * Math.abs(sa) ** (2 / n);
  const h = ey > 0 ? r.ht : r.hb;
  return { p: new THREE.Vector3(r.w * ex, r.y + h * ey, z), nrm: new THREE.Vector3(ex / r.w, ey / h, 0).normalize() };
};
const HEAD = { c: [0, 0.033, 0.02], r: [0.05, 0.026, 0.04] };
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function createDukkeobi({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '왕두꺼비', motions: DUKKEOBI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const BROWN = mat('#9c7a48', 0.7);
  const FOOT = mat('#7e5f37', 0.75);
  const WART = mat('#6e5230', 0.8); // 짙은 혹
  const WART2 = mat('#b89566', 0.75); // 밝은 혹
  const GLAND = mat('#b48d55', 0.6); // 귀샘 (독을 짤 때 하얗게)
  const GOLD = mat('#f0bb3c', 0.35); // 이마의 금빛 혹
  const NOSE = mat('#3a2a1a', 0.8);
  const SAC = mat('#efdcb8', 0.3); // 팽팽하게 늘어난 살갗이라 반들반들 (거칠면 하얀 접시처럼 보였다)
  const SKIN = mat('#ffffff', 0.72);
  SKIN.vertexColors = true;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const GLAND_C = new THREE.Color('#b48d55'), POISON_C = new THREE.Color('#f3f1de'), GOLD_C = new THREE.Color('#f0bb3c'), RAGE_C = new THREE.Color('#ff6b3d'), SHINE_C = new THREE.Color('#fffbe6');

  // 몸 빛깔: 등 흙갈색 → 옆 누런 갈색 → 배 크림 (등에는 짙고 옅은 얼룩을 꼭짓점 색으로 살짝)
  const TOPC = new THREE.Color('#7b5b33'), SIDEC = new THREE.Color('#a8875a'), BELLYC = new THREE.Color('#efe3c2'), MOT = new THREE.Color('#5e4426');
  const paint = (c, sy, z, sx) => {
    if (sy > 0.1) c.copy(SIDEC).lerp(TOPC, Math.min(1, (sy - 0.1) / 0.5));
    else if (sy > -0.3) c.copy(SIDEC);
    else c.copy(SIDEC).lerp(BELLYC, Math.min(1, (-0.3 - sy) / 0.25));
    if (sy > 0) c.lerp(MOT, 0.35 * Math.max(0, Math.sin(z * 260 + sx * 5) * Math.sin(sx * 9 - z * 120)) * sy);
  };
  add(loft(BODY, paint, { sub: 5, seg: 36 }), SKIN, core, '몸');

  // 오돌토돌 혹: 등과 옆구리에 크고 작은 혹을 흩뿌림 (짙은 것·밝은 것 섞어서, 눈·귀샘 자리는 비움)
  const BUMP = sph(1, 10, 8);
  const rand = seeded(20261221);
  for (let i = 0, n = 0; n < 46 && i < 400; i++) {
    const z = -0.048 + rand() * 0.078, a = 0.18 + rand() * (PI - 0.36);
    if (z > 0.0 && Math.abs(a - PI / 2) < 0.75) continue; // 머리 위 (눈·귀샘·금빛 혹 자리)
    const { p, nrm } = surf(z, a);
    const r = 0.0022 + rand() * 0.0026;
    const o = add(BUMP, rand() < 0.65 ? WART : WART2, core, '혹', 0.0004);
    o.scale.set(r, r * 0.7, r);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
    o.position.copy(p).addScaledVector(nrm, -r * 0.2);
    n++;
  }
  // 귀샘: 눈 뒤에서 어깨 쪽으로 길쭉하게 불룩한 콩팥 모양 둘 (독을 짤 때 부풀며 하얀 독이 송골송골)
  const glands = [-1, 1].map((s) => {
    const { p, nrm } = surf(0.004, PI / 2 - s * 0.62);
    const o = add(sph(1, 18, 12), GLAND, core, '귀샘', 0.0007);
    o.userData.base = new THREE.Vector3(0.0095, 0.0074, 0.019); // 납작하면 등에 붙인 딱지처럼 보였다
    o.scale.copy(o.userData.base);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
    o.rotateY(s * 0.25); // 앞은 안쪽, 뒤는 바깥으로 살짝 벌어짐
    o.position.copy(p).addScaledVector(nrm, -0.002);
    return o;
  });
  // 이마의 금빛 혹 셋 (가운데가 크고 높음) — 물건을 씌우지 않은 두꺼비 왕의 표시
  const crown = [[-0.2, 0.0054, 0.011], [0, 0.0071, 0.015], [0.2, 0.0054, 0.011]].map(([da, r, z]) => { // 두 눈 사이 정수리 (얼굴 앞이면 볼의 점처럼 보였다)
    const { p, nrm } = surf(z, PI / 2 + da);
    const o = add(sph(1, 14, 10), GOLD, core, '금빛 혹', 0.0006);
    o.scale.set(r, r * 0.95, r);
    o.position.copy(p).addScaledVector(nrm, r * 0.35);
    return o;
  });
  // 콧구멍
  for (const s of [-1, 1]) {
    const { p, nrm } = surf(0.052, PI / 2 - s * 0.35);
    const o = add(sph(0.0017, 8, 6), NOSE, core, '콧구멍', 0);
    o.position.copy(p).addScaledVector(nrm, -0.0004);
  }
  // 눈알 둘: 머리 위 양옆으로 툭 (눈 그림은 눈알 앞에)
  const EYE_C = (s) => [s * 0.03, 0.051, 0.029]; // 높게 솟으면 뒤·옆에서 곰 귀처럼 보여서 머리에 반쯤 묻고 옆으로
  const bumps = [-1, 1].map((s) => {
    const o = add(sph(0.0102, 18, 14), BROWN, core, '눈알');
    o.position.set(...EYE_C(s));
    return o;
  });
  const eyeShapes = [-1, 1].map((s) => ({ parent: core, c: EYE_C(s), r: [0.0102, 0.0102, 0.0102] }));
  // 울음주머니 (턱 밑): 쉴 땐 턱 속에 숨고, 개굴 합창·꿀꺽 할 때 공처럼
  const sac = add(sph(0.018, 16, 12).scale(1, 0.75, 0.8), SAC, core, '울음주머니');
  // 혀: 입속에 말려 있다가 쭉 (분홍 띠 + 끈끈한 동그란 끝). 길이는 TONGUE_REACH 까지
  const TONGUE = mat('#ff7aa0', 0.45);
  const tongue = new THREE.Group();
  tongue.position.set(0, 0.03, 0.054);
  core.add(tongue);
  const tongueBar = add(new THREE.CylinderGeometry(0.0042, 0.0042, 1, 10, 1).scale(1.5, 1, 0.7).rotateX(PI / 2).translate(0, 0, 0.5), TONGUE, tongue, '혀', 0.0008);
  const tongueTip = add(sph(0.0095, 14, 10).scale(1.2, 0.75, 1), TONGUE, tongue, '혀끝', 0.0009);
  tongue.visible = false;
  C.makeFace({ parent: core, ...HEAD }, { eye: 0.019, gap: 0.038, y: 0.052, eyeShapes, /* 눈알 가운데보다 바깥: 옆에서도 눈이 보이게 */ mouth: 'wide', mouthY: 0.03, mouthW: 0.07, mouthH: 0.045, blush: [0.034, 0.034, 0.02] });
  core.traverse((o) => { if (o.name === '입') o.material.roughness = 1; });

  const limb = (a, b, ra, rb, m, parent, nm, outline) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const geo = mergeGeometries([
      new THREE.CylinderGeometry(rb, ra, len, 14, 1, true).translate(0, len / 2, 0),
      sph(ra, 14, 10), sph(rb, 14, 10).translate(0, len, 0),
    ].map((g) => g.toNonIndexed()));
    const o = add(geo, m, parent, nm, outline);
    o.position.copy(A);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return o;
  };
  // 짧고 통통한 발: 발가락 n 개가 부채꼴, 끝에 동그란 굳은살 (두꺼비는 물갈퀴가 작다)
  const foot = (len, wid, parent, nm, n) => {
    const parts = [sph(1, 12, 8).scale(wid * 0.75, wid * 0.32, len * 0.45).translate(0, wid * 0.25, len * 0.3)];
    for (let i = 0; i < n; i++) {
      const f = n > 1 ? i / (n - 1) * 2 - 1 : 0, a = f * 0.75;
      const L = len * (0.75 - 0.15 * f * f);
      parts.push(new THREE.CylinderGeometry(wid * 0.16, wid * 0.2, L, 8).rotateX(PI / 2).translate(0, wid * 0.2, L / 2).rotateY(a).translate(0, 0, len * 0.3));
      parts.push(sph(wid * 0.22, 8, 6).scale(1, 0.7, 1).translate(Math.sin(a) * (L + len * 0.3), wid * 0.16, Math.cos(a) * L + len * 0.3));
    }
    return add(mergeGeometries(parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; if (q.getAttribute('uv')) q.deleteAttribute('uv'); return q; })), FOOT, parent, nm, 0.001);
  };
  // 뒷다리: 옆구리에 접힌 굵은 허벅지 → 무릎(앞) → 정강이(뒤로 접힘) → 발. 엉덩이·무릎 두 마디를 돌려 뛸 때 뒤로 쭉 폄
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.043, 0.012, -0.026); // 옆구리 밖으로 (배 밑에 숨으면 옆에서 다리가 안 보였다)
    core.add(g);
    const hip = new THREE.Group(); g.add(hip);
    limb([0, 0.004, -0.004], [s * 0.017, 0.002, 0.016], 0.0175, 0.0125, BROWN, hip, '허벅지', 0.001);
    const knee = new THREE.Group(); knee.position.set(s * 0.017, 0.002, 0.016); hip.add(knee);
    limb([0, 0, 0], [s * 0.006, -0.008, -0.02], 0.0105, 0.008, BROWN, knee, '정강이', 0.001);
    const ankle = new THREE.Group(); ankle.position.set(s * 0.006, -0.008, -0.02); knee.add(ankle);
    const f = foot(0.026, 0.016, ankle, '뒷발', 5);
    f.position.set(0, -0.0045, -0.004);
    f.rotation.y = s * 0.6; // 발가락이 바깥 뒤로 벌어짐
    for (const q of [[s * 0.004, 0.017, 0.002], [s * 0.009, 0.015, 0.011]]) { // 허벅지 위 혹
      const b = add(BUMP, WART, hip, '혹', 0.0004); b.scale.set(0.003, 0.002, 0.003); b.position.set(...q);
    }
    g.userData.bones = { hip, knee, ankle };
    return g;
  });
  // 앞다리: 가슴 옆에서 팔꿈치를 바깥으로 벌려 굵은 앞발로 땅을 짚음
  const arms = [-1, 1].map((s) => {
    const SH = [s * 0.04, 0.024, 0.026];
    const g = new THREE.Group();
    g.position.set(...SH);
    core.add(g);
    const rel = (q) => [q[0] - SH[0], q[1] - SH[1], q[2] - SH[2]];
    limb(rel(SH), rel([s * 0.06, 0.014, 0.03]), 0.0094, 0.0078, BROWN, g, '앞다리', 0.001); // 가늘고 곧으면 막대 다리처럼 보여서 굵고 팔꿈치를 밖으로
    limb(rel([s * 0.06, 0.014, 0.03]), rel([s * 0.052, 0.003, 0.036]), 0.0078, 0.0068, BROWN, g, '앞다리', 0.001);
    const f = foot(0.013, 0.011, g, '앞발', 4);
    f.position.set(...rel([s * 0.052, -0.002, 0.033]));
    f.rotation.y = -s * 0.3;
    return g;
  });

  hooks.lie = 0.03;
  hooks.topY = TOP;
  hooks.sweatAt = [0.045, 0.05, 0.026];
  hooks.breath = 2.2;
  hooks.bangX = 0.05; hooks.angerX = -0.05;
  const MILK = mat('#f6f4e4', 0.5);
  const milkGeo = sph(0.0026, 8, 6);
  const POISON_MIST = new THREE.MeshStandardMaterial({ color: '#a9cf5c', roughness: 1, transparent: true, opacity: 0.7 }); // 독빛 연두 (희면 흙먼지처럼 보였다)
  const mud = createMudFx(C, { scale: 1.3 }); // 질척한 진흙 덩이가 날아가 땅에 철퍽 자국으로 퍼졌다 스며듦 · 흙탕물 고리
  hooks.hitFx = () => mud.splash(core, 0.01, 5, 0.25, 0.8, 0, 0.3, 0.05);
  hooks.dieFx = () => { mud.splash(core, 0.01, 9, 0.35, 1, 0, 0.3, 0.055); mud.mudRing(core, 1.3); };
  const glandAt = (i) => C.at(glands[i], (Math.random() - 0.5) * 0.8, 1.1, (Math.random() - 0.5) * 0.8); // 귀샘 겉 (귀샘 단위)

  hooks.pose = (P, { state, u, t, once }) => {
    mud.step(t);
    P.sac = 1; P.leg = 0; P.tongue = 0; P.tyaw = 0; P.arm = [0, 0]; P.lift = [0, 0]; P.legSw = [0, 0]; P.legUp = [0, 0]; P.gland = 0; P.crownRed = 0; P.shine = 0; P.puff = 0;
    if (state === 'sleep') {
      // 배를 땅에 붙이고 납작 엎드려(앞발은 몸 쪽으로 당김) 눈을 감고, 숨 쉴 때마다 몸이 천천히 부풀었다 꺼짐
      const br = Math.sin(t * 1.3);
      P.sy = 0.9 + 0.035 * br;
      P.sxz = 1.05 - 0.015 * br;
      P.y = -0.006;
      P.rx = 0.04; // 턱을 땅에 괴듯 살짝 숙임
      P.arm = [-0.3, -0.3];
      P.eyes = 'closed'; P.blink = 0; P.mouth = 'wide';
      return true;
    }
    if (state === 'wake') {
      // 오른눈부터 끔뻑(0.35) → 왼눈(0.6) → 몸을 크게 부풀려 기지개(0.8~1.5) · 금빛 혹 번쩍(1.2) → 푸우 바람 빼며 앞발로 땅을 꾹(1.6~)
      P.eyes = u < 0.6 ? 'closed' : 'open';
      P.blink = 1;
      const stretch = smooth(seg(u, 0.8, 1.2)) * (1 - smooth(seg(u, 1.45, 1.75)));
      P.puff = 0.3 * stretch;
      P.y = 0.008 * stretch;
      P.rx = -0.12 * stretch;
      P.arm = [0.4 * stretch, 0.4 * stretch];
      P.mouth = stretch > 0.4 ? 'o' : 'wide'; // 하품 (울음주머니는 내밀지 않음: 하품하는 입 밑에 하얀 공이 붙어 이빨처럼 보였다)
      P.shine = Math.max(0, 1 - Math.abs(u - 1.25) / 0.2); // 금빛 혹이 번쩍 (큰 노란 조각이 날리던 것 대신 혹이 하얗게 빛남)
      if (once('shine', 1.2)) C.chips(milkGeo, [GOLD], crown[1], 0.3, 3, 0.1);
      if (u > 1.75) { const w = wobble(u - 1.75, 6, 26); P.sy *= 1 - 0.08 * w; P.sxz *= 1 + 0.05 * w; P.eyes = 'angry'; }
      return true;
    }
    if (state === 'idle') {
      // 턱밑 벌렁벌렁 · 느린 끔뻑 · 가끔 앞발로 땅을 꾹
      P.sac = 1 + 0.18 * Math.max(0, Math.sin(t * 5));
      const c = t % 6;
      if (c > 4.1 && c < 4.5) P.eyes = 'closed';
      if (c > 2 && c < 2.8) { const k = Math.sin(seg(c, 2, 2.8) * PI); P.arm = [0.3 * k, 0]; P.lift = [0.004 * k, 0]; P.rz = 0.02 * k; }
      return true;
    }
    if (state === 'walk') {
      // 엉금엉금: 왼앞·오른뒤 / 오른앞·왼뒤 대각선 다리끼리 번갈아 내딛고, 몸은 다리 따라 살짝 비틀림. 배는 땅에서 살짝만 뜸
      const ph = u * 1.5 * PI * 2, s = Math.sin(ph), c = Math.cos(ph);
      P.arm = [0.28 * s, -0.28 * s]; // 크게 뻗으면 옆에서 개처럼 앞다리를 쭉 내미는 것 같았다
      P.lift = [0.006 * Math.max(0, c), 0.006 * Math.max(0, -c)];
      P.legSw = [-0.3 * s, 0.3 * s];
      P.legUp = [0.005 * Math.max(0, -c), 0.005 * Math.max(0, c)]; // 뒷다리도 대각선 앞다리와 함께 살짝 들었다 놓음 (옆에서 뒷다리가 가만있어 보였다)
      P.ry = 0.06 * s;
      P.rz = 0.035 * c;
      P.y = 0.0015 * Math.abs(c);
      P.sac = 1 + 0.1 * Math.max(0, Math.sin(t * 5));
      return true;
    }
    if (state === 'hop') {
      // 엉덩이를 들썩 웅크림(0~0.35) → 뒷다리로 밀어 낮고 길게 폴짝 (뒷다리 쭉, 앞발은 앞으로) → 배로 철퍽 (0.9) → 출렁
      const M = DUKKEOBI_MOTIONS.hop, [j0, j1] = M.jump;
      const crouch = smooth(seg(u, 0, j0)) * (1 - seg(u, j0, j0 + 0.08));
      const j = seg(u, j0, j1);
      P.sy *= 1 - 0.14 * crouch; P.sxz *= 1 + 0.07 * crouch;
      P.rx = 0.12 * crouch;
      if (u >= j0 && u < j1) {
        P.y = 0.05 * Math.sin(j * PI);
        P.rx = lerp(-0.25, 0.22, j) * Math.sin(j * PI) ** 0.6;
        P.leg = smooth(seg(j, 0, 0.25)) * (1 - smooth(seg(j, 0.6, 0.92)));
        P.arm = [0.9 * Math.sin(j * PI) ** 0.5, 0.9 * Math.sin(j * PI) ** 0.5];
      }
      if (u >= j1) { const w = wobble(u - j1, 7, 24); P.sy = 1 - 0.2 * w; P.sxz = 1 + 0.12 * w; }
      if (once('land', j1)) { mud.splash(core, 0.006, 8, 0.4, 0.9, 0.02, 0.3, 0.05); mud.mudRing(core, 1.2); } // 배로 철퍽: 진흙이 튀고 흙탕물 고리
      P.eyes = 'angry';
      return true;
    }
    if (state === 'bite') {
      // 몸을 웅크리며 입을 쩍(0~0.35) → 앞으로 몸을 내밀며 덥석 (0.45) → 꿀꺽, 턱밑이 불룩 → 제자리
      const M = DUKKEOBI_MOTIONS.bite;
      const crouch = smooth(seg(u, 0, 0.32)) * (1 - seg(u, 0.32, 0.4));
      const lunge = smooth(seg(u, 0.32, M.hit)) * (1 - smooth(seg(u, 0.7, 1.0)));
      P.sy *= 1 - 0.1 * crouch; P.sxz *= 1 + 0.05 * crouch;
      P.z = 0.03 * lunge;
      P.rx = 0.18 * lunge - 0.15 * crouch;
      P.arm = [0.25 * lunge, 0.25 * lunge];
      P.mouth = u < M.hit ? 'o' : u < 0.7 ? 'sulk' : 'wide';
      P.eyes = u < 0.75 ? 'angry' : 'happy';
      if (u > 0.55) { const w = bounce(u - 0.55, 5, 20); P.sy *= 1 + 0.07 * w; P.rx -= 0.06 * Math.max(0, w); } // 꿀꺽: 고개를 살짝 들며 몸이 출렁 (울음주머니를 내밀면 턱밑에 하얀 공이 붙은 것 같았다)
      return true;
    }
    if (state === 'tongue' || state === 'tongueRage') {
      // 몸을 낮추고 눈을 가늘게 노림 (턱밑에 숨을 모음) → 입을 쩍 벌리며 혀가 쭉 (hit) → 휙 감겨 들어옴 (back) → 꿀꺽
      const M = DUKKEOBI_MOTIONS[state];
      const hits = M.hits ?? [M.hit];
      const aim = smooth(seg(u, 0, 0.55));
      let shoot = 0, yaw = 0;
      hits.forEach((h, i) => {
        const back = M.hits ? h + M.back : M.back;
        const k = u < h ? smooth(seg(u, h - 0.07, h)) : 1 - smooth(seg(u, back - 0.18, back));
        if (k > shoot) { shoot = k; yaw = M.hits ? (i ? 1 : -1) * M.yaw : 0; }
      });
      const last = (M.hits ? hits[hits.length - 1] + M.back : M.back);
      const ready = aim * (1 - smooth(seg(u, last, last + 0.2)));
      P.sy *= 1 - 0.1 * ready; P.sxz *= 1 + 0.05 * ready;
      P.rx = 0.08 * ready + 0.06 * shoot;
      P.ry = 0.5 * yaw * shoot + (M.hits ? keys(u, [[0.4, 0], [0.65, -M.yaw * 0.5], [0.95, -M.yaw * 0.5], [1.05, M.yaw * 0.5], [last, M.yaw * 0.5], [last + 0.25, 0]]) * (1 - shoot) : 0);
      P.tongue = shoot; P.tyaw = yaw * 0.5; // 몸이 반쯤, 혀가 반쯤 돈다
      
      P.eyes = u < hits[0] - 0.1 ? 'squint' : u < last ? 'angry' : 'happy';
      P.mouth = shoot > 0.05 ? 'o' : u < hits[0] ? 'wide' : 'wide';
      if (u > last) { const w = bounce(u - last, 6, 22); P.sy *= 1 + 0.07 * w; P.rx -= 0.06 * Math.max(0, w); } // 꿀꺽 (물기와 같게)
      return true;
    }
    if (state === 'flop') {
      // 몸이 풍선처럼 부풀며(0~0.8) 혹이 팽팽 · 웅크림(0.7~0.9) → 높이 솟음, 다리를 쫙 (jump) → 배로 쿵 (hit) → 찌부 출렁, 바람이 빠지며 진흙이 튐
      const M = DUKKEOBI_MOTIONS.flop, [j0, j1] = M.jump;
      const puff = smooth(seg(u, 0, 0.75)) * (1 - smooth(seg(u, j1 + 0.1, j1 + 0.6)));
      P.puff = 0.55 * puff;
      const crouch = smooth(seg(u, 0.7, j0)) * (u < j0 ? 1 : 0);
      P.sy *= 1 - 0.18 * crouch; P.sxz *= 1 + 0.06 * crouch;
      
      P.eyes = u < 0.75 ? 'wide' : 'angry';
      P.mouth = u < j1 ? 'sulk' : 'o';
      if (u >= j0 && u < j1) {
        const j = seg(u, j0, j1);
        P.y = 0.14 * Math.sin(j * PI) ** 0.85;
        P.rx = lerp(-0.35, 0.3, j) * Math.sin(j * PI) ** 0.5; // 머리를 들고 솟았다 앞으로 숙이며 내려옴
        P.leg = smooth(seg(j, 0, 0.2)) * (1 - smooth(seg(j, 0.65, 0.95)));
        const spread = Math.sin(j * PI);
        P.arm = [0.8 * spread, 0.8 * spread];
        P.legSw = [0.3 * spread, -0.3 * spread];
      }
      if (u >= j1) { const w = wobble(u - j1, 5, 24); P.sy = 1 - 0.3 * w; P.sxz = 1 + 0.2 * w; }
      if (once('land', j1)) { mud.splash(core, 0.004, 16, 0.6, 1.2, 0, 0.35, 0.065); mud.mudRing(core, 2.2); } // 쿵: 진흙이 사방으로 철퍽 튀고 흙탕물 고리 (뭉게 연기는 얼굴을 덮었다)
      if (once('land2', j1 + 0.22)) mud.mudRing(core, 1.6);
      return true;
    }
    if (state === 'ooze') {
      // 등을 동그랗게 말고 머리를 숙임(0~0.5) → 귀샘이 부풀며 하얀 독이 송골송골(0.3~0.9) → 부르르 떨며 독 안개가 퍼짐(hit) → 천천히 폄
      const M = DUKKEOBI_MOTIONS.ooze;
      const hunch = smooth(seg(u, 0, 0.5)) * (1 - smooth(seg(u, 1.9, 2.5)));
      P.rx = 0.16 * hunch;
      P.sy *= 1 + 0.06 * hunch; P.sxz *= 1 - 0.02 * hunch;
      P.gland = smooth(seg(u, 0.3, 0.9)) * (1 - smooth(seg(u, 1.8, 2.5)));
      const shiver = smooth(seg(u, 0.85, 1.0)) * (1 - smooth(seg(u, 1.5, 1.8)));
      P.rz = Math.sin(u * 60) * 0.03 * shiver;
      P.x = Math.sin(u * 75) * 0.0015 * shiver;
      P.eyes = u < 0.85 ? 'squint' : u < 1.8 ? 'angry' : 'open';
      P.mouth = 'sulk';
      if (u > 0.45 && u < 1.7 && once(`d${Math.floor(u * 10)}`, 0)) { // 귀샘에서 하얀 독 방울이 솟아 흘러내림
        for (const i of [0, 1]) C.drift(milkGeo, MILK, glandAt(i), { life: 0.9, size: 1.2, v: new THREE.Vector3(0, -0.01, 0) });
      }
      if (once('mist', M.hit)) C.puffs(core, 0.006, 14, { size: 0.6, m: POISON_MIST, spread: 0.085, rise: 0.008 }); // 몸 둘레 땅으로 낮게 (몸을 덮지 않게)
      return true;
    }
    if (state === 'howl') {
      // 개굴 합창: 울음주머니를 공처럼 부풀렸다 줄였다 세 번 (점점 크게, 몸도 함께 들썩) · 눈을 감고 뿌듯
      for (const [a, b, k0] of [[0.25, 0.8, 1.4], [0.95, 1.5, 1.7], [1.6, 2.25, 2.1]]) {
        if (u > a && u < b) { const k = Math.sin(seg(u, a, b) * PI); P.sac = 1 + k0 * k; P.sy *= 1 + 0.05 * k; P.y = 0.003 * k; P.eyes = 'closed'; P.mouth = 'wide'; }
      }
      P.rx = -0.1 * smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, 2.3, 2.6)));
      for (const [k, h] of [[0, 0.55], [1, 1.22], [2, 1.92]]) if (once(`c${k}`, h)) C.puffs(sac, 0, 3 + k, { size: 0.3, spread: 0.03, rise: 0.05 });
      return true;
    }
    if (state === 'phase') {
      // 분노: 몸을 크게 부풀리고 앞발로 땅을 쿵쿵 두 번 · 금빛 혹이 붉게 달아오름
      const puff = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 1.4, 1.8)));
      P.puff = 0.35 * puff;
      P.crownRed = smooth(seg(u, 0.2, 0.8));
      P.eyes = 'angry'; P.mouth = 'sulk'; // 울음주머니는 내밀지 않음 (반쯤 부푼 채 있으면 턱밑 하얀 혹처럼 보였다)
      for (const [i, a] of [[0, 0.5], [1, 0.9]]) {
        const k = Math.sin(seg(u, a - 0.2, a) * PI / 2) * (u < a + 0.05 ? 1 : 0);
        P.arm[i] = 0.7 * k; P.lift[i] = 0.012 * k;
        if (once(`st${i}`, a)) mud.splash(arms[i], -0.02, 5, 0.22, 0.7, 0.01); // 앞발로 쿵: 발밑 진흙이 철퍽
      }
      if (u > 0.5) { const w = wobble(u - 0.5, 4, 30); P.sy *= 1 - 0.05 * w; }
      P.anger = puff;
      return true;
    }
    if (state === 'hit') {
      // 맞음: 무거운 두꺼비라 뒤로 벌렁 젖히지 않고, 몸이 찌부 움츠러들었다 출렁 · 고개만 살짝 뒤로 · 눈 질끈
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 22);
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.sy *= 1 - 0.12 * w; P.sxz *= 1 + 0.06 * w;
      P.rx = -0.1 * Math.exp(-6 * u);
      P.rz = 0.04 * w;
      P.z = -0.006 * Math.sin(Math.min(1, u / 0.45) * PI);
      P.arm = [0.25 * Math.max(0, w), 0.25 * Math.max(0, w)];
      P.eyes = u < 0.45 ? 'squint' : 'angry';
      P.mouth = 'sulk'; P.blink = 1;
      return true;
    }
    if (state === 'die') {
      // 움찔 → 부푼 몸에서 피식 바람이 빠지며 납작하게 퍼짐 (다리도 옆으로 늘어짐) → 펑
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const inflate = smooth(seg(u, 0.05, 0.3)) * (1 - smooth(seg(u, 0.3, 0.9)));
      const flat = smooth(seg(u, 0.35, 1.0));
      P.puff = 0.25 * inflate;
      P.sy *= 1 - 0.42 * flat;
      P.sxz *= 1 + 0.2 * flat;
      P.rz = Math.sin(u * 40) * 0.04 * (1 - flat) * (u > 0.3 ? 1 : 0);
      P.legSw = [0.5 * flat, -0.5 * flat];
      P.arm = [-0.3 * flat, -0.3 * flat];
      P.eyes = u < 0.35 ? 'squint' : 'dead';
      P.mouth = 'wavy'; P.blink = 1;
      if (u > 0.35 && u < 1.0 && once(`air${Math.floor(u * 8)}`, 0)) C.puffs(core, 0.04, 2, { size: 0.25, spread: 0.035, rise: 0.12 }); // 피식피식: 작게 빨리 흩어짐 (크게 피우면 등에 하얀 공 두 개가 얹힌 것 같았다)
      if (u > 1.6) P.show = u < 1.75 ? 1 + 0.1 * seg(u, 1.6, 1.75) : 1.1 * (1 - smooth(seg(u, 1.75, 1.9)));
      if (once('puff', 1.75)) { C.poof(core, 0.03); hooks.dieFx(); }
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    if (P.mouth === 'grit' || P.mouth === 'frown') P.mouth = 'sulk';
    if (P.mouth === 'o') P.mouth = 'gape'; // 동그란 작은 입 대신 넓적한 입을 쩍 // 함께 쓰는 화남·움찔 자세의 입도 넓적한 뿌루퉁 입으로
    const pf = P.puff ?? 0;
    if (pf) { C.body.scale.x *= 1 + pf; C.body.scale.z *= 1 + 0.6 * pf; C.body.scale.y *= 1 + 0.8 * pf; } // 풍선처럼 부풂 (옆으로 가장 크게)
    const tl = P.tongue ?? 0;
    tongue.visible = tl > 0.01;
    if (tongue.visible) { const L = 0.004 + TONGUE_REACH * tl; tongueBar.scale.set(1, 1, L); tongueTip.position.z = L; }
    tongue.rotation.set(-P.rx, P.tyaw ?? 0, 0); // 몸이 숙여져도 혀는 땅과 나란히 (비스듬히 내려가면 멀리서 땅에 꽂혔다)
    const q = Math.max(0.02, P.sac - 0.95); // 쉴 땐 턱 속에 숨음 (앞에서 이빨처럼 보이지 않게)
    sac.visible = q > 0.3; // 크게 부풀 때만 (쉴 때 숨쉬며 살짝 나오면 턱밑에 작은 하얀 웃음 자국처럼 보였다)
    sac.scale.set(q, q * 0.8, q * 0.85);
    const out = Math.max(0, q - 0.35);
    sac.position.set(0, 0.017 - 0.005 * out, 0.04 + 0.01 * out);
    arms.forEach((a, i) => { a.rotation.x = -1.0 * P.arm[i]; a.position.y = 0.024 + P.lift[i]; });
    legs.forEach((g, i) => {
      const { hip, knee, ankle } = g.userData.bones;
      hip.rotation.x = 2.2 * P.leg; // 뛸 때 허벅지를 뒤로
      knee.rotation.x = -1.6 * P.leg;
      ankle.rotation.x = 1.2 * P.leg;
      g.rotation.y = P.legSw[i];
      g.position.y = 0.012 + (P.legUp?.[i] ?? 0);
      g.rotation.z = (i ? -1 : 1) * 0.3 * P.limp;
    });
    const gl = P.gland ?? 0;
    for (const o of glands) o.scale.copy(o.userData.base).multiplyScalar(1 + 0.5 * gl);
    GLAND.color.copy(GLAND_C).lerp(POISON_C, 0.9 * gl);
    GOLD.color.copy(GOLD_C).lerp(RAGE_C, P.crownRed ?? 0).lerp(SHINE_C, 0.8 * (P.shine ?? 0));
    GOLD.emissive.copy(SHINE_C).multiplyScalar(0.45 * (P.shine ?? 0));
    for (const b of bumps) b.scale.setScalar(1 + 0.15 * P.perk);
  };

  return C.api;
}
