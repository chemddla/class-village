// 왕악어: 안개 늪 던전 '왕악어의 연꽃 늪' 보스 (난이도마다 Lv25·30·35·40). 학용품이 아닌 진짜 악어 모습
// 한 덩어리로 매끈하게 이어진 몸 (등 짙은 올리브 · 옆 연두 · 배 크림색 비늘 띠) · 등딱지 비늘 네 줄 → 꼬리에서 두 줄 볏 → 한 줄
// 넓은 U자 주둥이 (끝에 콧구멍 혹 · 위턱 이빨이 아래로 삐죽 · 아래턱 송곳니가 위로 솟은 악어 웃음 · 벌리면 분홍 혀와 입천장)
// 머리 위로 튀어나온 눈두덩에 큰 눈 · 머리에 연꽃 왕관 (꽃잎 두 겹·노란 꽃술) · 등에 작은 연잎 하나
// 옆으로 벌린 팔꿈치 다리 넷 (앞발 발가락 다섯 · 뒷발 넷 · 하얀 발톱) · 일곱 마디 꼬리가 점점 가늘어지며 땅으로
// 동작: 잠(배 깔고 엎드려 입을 살짝 벌림) · 깨어남 · 걷기(대각선 다리 · 몸과 꼬리가 S 자) · 물기 · 데굴데굴 돌진(죽음의 회전)
//   · 꼬리 휘두르기(빙글) · 분노(몸을 일으켜 쿵쿵 · 턱을 딱딱) · 쓰러짐(배를 드러내고 발랑 뒤집힘)
// 싸움(언제 무엇을 하는지·바닥 예고·맞았는지)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · dash 는 run 동안 앞으로 달린다 — forestboss.js 가 같은 값을 쓴다 (늑대 우두머리와 같은 짜임)
export const AKEO_MOTIONS = {
  sleep: { label: '잠 (배 깔고 엎드림)', loop: true },
  wake: { label: '깨어남', dur: 2.4 },
  walk: { label: '걷기', loop: true },
  bite: { label: '물기', dur: 1.2, hit: 0.47 },
  dash: { label: '데굴데굴 돌진', dur: 2.2, run: [1.0, 1.6] },
  tail: { label: '꼬리 휘두르기', dur: 1.6, hit: 0.9 },
  phase: { label: '분노', dur: 1.8 },
};

const TOP = 0.092;
const YC = 0.035; // 몸 가운데 높이 (구르기 축)
const TAIL_L = [0.03, 0.028, 0.026, 0.024, 0.022, 0.02, 0.018];

// ── 매끈한 몸 빚기: 앞뒤로 늘어선 단면(둥근 네모꼴) 사이를 부드럽게 이어 한 덩어리로 ──
// st: [{ z, w(반폭), ht(위 높이), hb(아래 깊이), y(단면 가운데) }] · paint(sy, z): 단면 위치(sy: 아래 -1 ~ 위 1)마다 색
const cr1 = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
const KEYS = ['z', 'w', 'ht', 'hb', 'y'];
function loft(st, paint, { sub = 5, n = 2.6, seg: S = 26 } = {}) {
  const rings = [];
  const g = (j) => st[Math.max(0, Math.min(st.length - 1, j))];
  for (let i = 0; i < st.length - 1; i++) {
    const last = i === st.length - 2;
    for (let k = 0; k < (last ? sub + 1 : sub); k++) {
      const r = {};
      for (const key of KEYS) r[key] = cr1(g(i - 1)[key], g(i)[key], g(i + 1)[key], g(i + 2)[key], k / sub);
      rings.push(r);
    }
  }
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (const r of rings) {
    for (let j = 0; j < S; j++) {
      const a = (j / S) * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const ex = Math.sign(ca) * Math.abs(ca) ** (2 / n), ey = Math.sign(sa) * Math.abs(sa) ** (2 / n);
      pos.push(r.w * ex, r.y + (ey > 0 ? r.ht : r.hb) * ey, r.z);
      paint(c, sa, r.z);
      col.push(c.r, c.g, c.b);
    }
  }
  const flip = rings[rings.length - 1].z < rings[0].z;
  const tri = (a, b, d) => (flip ? idx.push(a, d, b) : idx.push(a, b, d));
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < S; j++) {
      const a = i * S + j, b = i * S + ((j + 1) % S), d = a + S, e = b + S;
      tri(a, b, d);
      tri(b, e, d);
    }
  }
  for (const [ri, out] of [[0, -1], [rings.length - 1, 1]]) { // 두 끝 막기
    const r = rings[ri];
    const ci = pos.length / 3;
    pos.push(0, r.y + (r.ht - r.hb) * 0.3, r.z);
    paint(c, 0, r.z);
    col.push(c.r, c.g, c.b);
    for (let j = 0; j < S; j++) {
      const a = ri * S + j, b = ri * S + ((j + 1) % S);
      if (out > 0) tri(ci, a, b); else tri(ci, b, a);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
// z 자리의 단면 (단면 사이를 곧게 이어 어림)
function at(st, z) {
  const s = [...st].sort((p, q) => p.z - q.z);
  if (z <= s[0].z) return s[0];
  for (let i = 0; i < s.length - 1; i++) {
    if (z <= s[i + 1].z) {
      const t = (z - s[i].z) / (s[i + 1].z - s[i].z), r = {};
      for (const key of KEYS) r[key] = lerp(s[i][key], s[i + 1][key], t);
      return r;
    }
  }
  return s[s.length - 1];
}
const topAt = (r, x) => r.y + r.ht * Math.max(0, 1 - Math.min(1, Math.abs(x) / r.w) ** 2.6) ** (1 / 2.6);

// 몸통 · 머리(머리뼈+위턱) · 아래턱 단면
const TORSO = [
  { z: -0.082, w: 0.021, ht: 0.016, hb: 0.013, y: 0.032 },
  { z: -0.052, w: 0.033, ht: 0.021, hb: 0.018, y: 0.034 },
  { z: -0.012, w: 0.037, ht: 0.024, hb: 0.02, y: 0.035 },
  { z: 0.028, w: 0.033, ht: 0.022, hb: 0.018, y: 0.036 },
  { z: 0.056, w: 0.024, ht: 0.018, hb: 0.014, y: 0.037 },
  { z: 0.07, w: 0.019, ht: 0.015, hb: 0.012, y: 0.037 },
];
const HEAD_AT = [0, 0.038, 0.058];
const HEAD = [
  { z: -0.014, w: 0.02, ht: 0.016, hb: 0.01, y: 0.002 },
  { z: 0.008, w: 0.026, ht: 0.019, hb: 0.008, y: 0.003 },
  { z: 0.03, w: 0.024, ht: 0.013, hb: 0.0065, y: 0.0 },
  { z: 0.052, w: 0.019, ht: 0.0095, hb: 0.005, y: -0.002 },
  { z: 0.074, w: 0.0185, ht: 0.0088, hb: 0.005, y: -0.002 },
  { z: 0.089, w: 0.0155, ht: 0.008, hb: 0.005, y: -0.002 },
  { z: 0.097, w: 0.007, ht: 0.004, hb: 0.003, y: -0.002 },
];
const JAW_AT = [0, -0.006, 0.0];
const JAW = [
  { z: -0.008, w: 0.018, ht: 0.004, hb: 0.009, y: 0 },
  { z: 0.02, w: 0.021, ht: 0.003, hb: 0.008, y: -0.001 },
  { z: 0.046, w: 0.017, ht: 0.003, hb: 0.0055, y: -0.001 },
  { z: 0.07, w: 0.0162, ht: 0.003, hb: 0.0045, y: 0 },
  { z: 0.086, w: 0.0138, ht: 0.003, hb: 0.004, y: 0 },
  { z: 0.093, w: 0.007, ht: 0.002, hb: 0.003, y: 0 },
];

export function createAkeo({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '왕악어', motions: AKEO_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SKIN = mat('#ffffff', 0.62); // 빛깔은 꼭짓점마다 칠함
  SKIN.vertexColors = true;
  const SCUTE = mat('#2f5426', 0.75);
  const GREEN = mat('#557f3d', 0.68);
  const TOE = mat('#4a7236', 0.7);
  const CLAW = mat('#f3ecd8', 0.45);
  const TOOTH = mat('#ffffff', 0.35);
  const TONGUE = mat('#e2727c', 0.6);
  const PALATE = mat('#b9505c', 0.7);
  const NOSE = mat('#1f2a18', 0.8);
  const PETAL = mat('#f29bbd', 0.55);
  const PETAL2 = mat('#fcd3e3', 0.55);
  const POD = mat('#f2c84a', 0.45);
  const PAD = mat('#5d9a3a', 0.6);
  const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 빛깔: 등 짙은 올리브 → 옆 연두 → 배 크림 (배엔 비늘 띠)
  const TOPC = new THREE.Color('#3c6630'), SIDEC = new THREE.Color('#679a49'), BELLYC = new THREE.Color('#ece2ad'), BANDC = new THREE.Color('#d8cb8e');
  const skinPaint = (bands) => (c, sy, z) => {
    if (sy > 0.2) c.copy(SIDEC).lerp(TOPC, Math.min(1, (sy - 0.2) / 0.6));
    else if (sy > -0.3) c.copy(SIDEC);
    else {
      const k = Math.min(1, (-0.3 - sy) / 0.25);
      const belly = bands && ((z / 0.011) % 1 + 1) % 1 < 0.16 ? BANDC : BELLYC;
      c.copy(SIDEC).lerp(belly, k);
    }
  };

  // ── 몸통 · 등딱지 비늘 ──
  add(loft(TORSO, skinPaint(true)), SKIN, core, '몸');
  const SC = sph(1, 10, 8);
  for (let z = 0.05; z > -0.078; z -= 0.0115) {
    const r = at(TORSO, z);
    for (const x of [-0.0175, -0.0068, 0.0068, 0.0175]) {
      const big = Math.abs(x) < 0.01;
      const s = add(SC, SCUTE, core, '등 비늘', 0.0008);
      s.scale.set(big ? 0.0043 : 0.0035, big ? 0.0032 : 0.0026, big ? 0.0053 : 0.0044);
      s.position.set(x, topAt(r, x) - 0.0007, z);
      s.rotation.z = -Math.sign(x) * (big ? 0.15 : 0.42);
    }
  }
  // 등에 붙은 작은 연잎 (홈이 파인 동그란 잎 + 물방울)
  {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.absarc(0, 0, 1, 0.35, PI * 2 - 0.05, false);
    sh.lineTo(0, 0);
    const pad = add(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false, curveSegments: 20 }).rotateX(-PI / 2), PAD, core, '연잎', 0.0008);
    const r = at(TORSO, -0.03);
    pad.scale.setScalar(0.017);
    pad.position.set(0.012, topAt(r, 0.012) + 0.0035, -0.03);
    pad.rotation.set(0.05, 0.9, -0.28);
    const dw = add(sph(0.0028, 10, 8), mat('#cdeeff', 0.15), core, '물방울', 0.0006);
    dw.position.set(0.008, topAt(r, 0.012) + 0.0075, -0.032);
  }

  // ── 머리 (머리뼈+위턱) · 아래턱 ──
  const head = new THREE.Group();
  head.position.set(...HEAD_AT);
  core.add(head);
  add(loft(HEAD, skinPaint(false)), SKIN, head, '머리');
  const jawLow = new THREE.Group();
  jawLow.position.set(...JAW_AT);
  head.add(jawLow);
  add(loft(JAW, skinPaint(true)), SKIN, jawLow, '아래턱');
  add(sph(1, 16, 10).scale(0.0125, 0.0024, 0.034).translate(0, 0.0022, 0.042), TONGUE, jawLow, '혀', 0);
  add(sph(1, 16, 10).scale(0.0145, 0.002, 0.038).translate(0, -0.0058, 0.048), PALATE, head, '입천장', 0);
  // 위턱 이빨: 위턱 가장자리에서 아래로 (아래턱 바깥에 걸쳐 보임)
  const CONE = new THREE.ConeGeometry(1, 1, 6).rotateX(PI).translate(0, -0.5, 0);
  for (let i = 0; i < 7; i++) {
    const z = 0.022 + i * 0.0108, r = at(HEAD, z), big = i === 1 || i === 5;
    for (const s of [-1, 1]) {
      const t = add(CONE, TOOTH, head, '이빨', 0.0006);
      t.scale.set(big ? 0.0024 : 0.0019, big ? 0.0072 : 0.0055, big ? 0.0024 : 0.0019);
      t.position.set(s * (r.w - 0.0022), r.y - r.hb * 0.6, z);
      t.rotation.z = s * 0.12;
    }
  }
  // 아래턱 송곳니: 위턱 옆으로 솟아 다물어도 보임
  const UP = new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0);
  for (const [z, big] of [[0.03, 0], [0.051, 0], [0.068, 1], [0.084, 0]]) for (const s of [-1, 1]) {
    const t = add(UP, TOOTH, jawLow, '송곳니', 0.0006);
    t.scale.set(big ? 0.0027 : 0.0019, big ? 0.0095 : 0.006, big ? 0.0027 : 0.0019);
    t.position.set(s * (at(HEAD, z).w + 0.0003), 0.0015, z);
    t.rotation.z = -s * 0.16;
  }
  // 콧구멍 혹
  {
    const r = at(HEAD, 0.088);
    add(sph(1, 14, 10).scale(0.0082, 0.0045, 0.0072).translate(0, topAt(r, 0) - 0.0012, 0.088), GREEN, head, '콧등', 0.0008);
    for (const s of [-1, 1]) add(sph(0.0016, 8, 6).scale(1, 0.6, 1.2).translate(s * 0.003, topAt(r, 0) + 0.0028, 0.0895), NOSE, head, '콧구멍', 0);
  }
  // 눈두덩 (머리 위로 툭) · 큰 눈
  const EB = [0.0118, 0.0112, 0.0128]; // 눈두덩 반지름 (앞뒤로 조금 길쭉해 머리에 녹아듦)
  const bumps = [-1, 1].map((s) => {
    const o = add(sph(1, 28, 20).scale(...EB), GREEN, head, '눈두덩');
    o.position.set(s * 0.0128, 0.0195, 0.004);
    return o;
  });
  const eyeShapes = [-1, 1].map((s) => ({ parent: head, c: [s * 0.0128, 0.0195, 0.004], r: EB }));
  C.makeFace({ parent: head, c: [0, 0.003, 0.008], r: [0.026, 0.019, 0.032] }, {
    eye: 0.0148, gap: 0.0138, y: 0.021, sclera: 1.16, eyeShapes,
    mouthY: -0.003, mouthW: 0.001, blush: [0.021, 0.008, 0.011],
  });
  // 눈·흰자 판을 눈두덩 겉면을 따라 휘게 (납작한 판이면 옆에서 볼 때 판 끝이 눈두덩 밖으로 삐져나옴)
  for (const m of [...head.children]) {
    if (m.name !== '눈' && m.name !== '흰자') continue;
    const sh = eyeShapes[m.position.x < 0 ? 0 : 1];
    const w = m.geometry.parameters.width, x0 = Math.sign(m.position.x) * 0.0138;
    const push = m.name === '눈' ? 0.0009 : 0.0004;
    const g = new THREE.PlaneGeometry(w, w, 12, 12);
    const P = g.getAttribute('position');
    const inv = new THREE.Matrix4().compose(m.position, m.quaternion, new THREE.Vector3(1, 1, 1)).invert();
    const v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.copy(C.onShape(sh, x0 + P.getX(i), 0.021 + P.getY(i), push).p).applyMatrix4(inv);
      P.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    m.geometry.dispose();
    m.geometry = g;
  }

  // ── 연꽃 왕관: 겉꽃잎 여덟 · 속꽃잎 여섯 · 노란 꽃술 (꼭지에 점) ──
  const crown = new THREE.Group();
  crown.position.set(0, 0.022, -0.008);
  crown.scale.setScalar(1.55); // 멀리서도 왕관으로 보이게
  head.add(crown);
  const petalGeo = (len, wid) => {
    const g = sph(1, 12, 10).scale(wid, len, wid * 0.4).translate(0, len, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > len) p.setX(i, p.getX(i) * (1 - 0.65 * (y - len) / len)); }
    g.computeVertexNormals();
    return g;
  };
  const OUTER = petalGeo(0.0075, 0.0055), INNER = petalGeo(0.006, 0.0042);
  const petals = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const p = add(OUTER, PETAL, crown, '꽃잎', 0.0007);
    p.rotation.set(0, a, 0, 'YXZ');
    p.rotation.x = 0.75;
    petals.push(p);
  }
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * PI * 2;
    const p = add(INNER, PETAL2, crown, '속꽃잎', 0.0007);
    p.rotation.set(0.32, a, 0, 'YXZ');
    petals.push(p);
  }
  add(new THREE.CylinderGeometry(0.0042, 0.0032, 0.004, 14).translate(0, 0.004, 0), POD, crown, '꽃술', 0.0007);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    add(sph(0.0007, 6, 4).translate(Math.cos(a) * 0.0022, 0.0061, Math.sin(a) * 0.0022), mat('#b88a1e', 0.6), crown, '씨', 0);
  }

  // ── 꼬리: 일곱 마디 (점점 가늘고 낮게) · 앞 넷은 두 줄 볏, 뒤 셋은 한 줄 ──
  const tails = [];
  {
    let parent = core, w = 0.0215, ht = 0.0162, hb = 0.0132;
    const CREST = new THREE.ConeGeometry(1, 1, 4).translate(0, 0.5, 0);
    for (let i = 0; i < TAIL_L.length; i++) {
      const L = TAIL_L[i], k = (i + 1) / TAIL_L.length;
      const w2 = 0.0215 * (1 - 0.86 * k), ht2 = 0.0162 * (1 - 0.8 * k), hb2 = 0.0132 * (1 - 0.8 * k);
      const g = new THREE.Group();
      g.position.set(0, i ? 0 : 0.032, i ? -TAIL_L[i - 1] : -0.08);
      parent.add(g);
      const end = i === TAIL_L.length - 1;
      const st = [
        { z: 0.006, w: w * 0.8, ht: ht * 0.8, hb: hb * 0.8, y: 0 }, // 앞 마디 속으로 들어가는 꼭지
        { z: 0, w, ht, hb, y: 0 },
        { z: -L / 2, w: (w + w2) / 2, ht: (ht + ht2) / 2, hb: (hb + hb2) / 2, y: 0 },
        { z: -L, w: end ? 0.0012 : w2, ht: end ? 0.001 : ht2, hb: end ? 0.001 : hb2, y: 0 },
      ];
      if (!end) st.push({ z: -L - 0.005, w: w2 * 0.8, ht: ht2 * 0.8, hb: hb2 * 0.8, y: 0 }); // 뒤 마디 속으로
      add(loft(st, skinPaint(false), { sub: 3, seg: 22 }), SKIN, g, '꼬리', i ? 0.002 : 0.002);
      const rows = i < 4 ? [-0.0058 * (1 - i * 0.15), 0.0058 * (1 - i * 0.15)] : [0];
      for (const x of rows) for (const f of [0.3, 0.75]) {
        const c = add(CREST, SCUTE, g, '볏', 0.0007);
        const h = (i < 4 ? 0.0058 : 0.0068) * (1 - i * 0.09);
        c.scale.set(0.0028 * (1 - i * 0.07), h, 0.004 * (1 - i * 0.06));
        c.position.set(x, lerp(ht, ht2, f) - 0.001, -L * f);
      }
      tails.push(g);
      parent = g;
      w = w2; ht = ht2; hb = hb2;
    }
  }

  // ── 다리 넷: 어깨에서 옆으로 → 팔꿈치에서 아래로 → 넓적한 발 (앞발 발가락 다섯 · 뒷발 넷) ──
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const front = sz > 0, R1 = front ? 0.0074 : 0.0094, R2 = front ? 0.0066 : 0.0082;
    const sh = new THREE.Group();
    sh.position.set(sx * 0.025, 0.031, front ? 0.036 : -0.05);
    core.add(sh);
    add(new THREE.CapsuleGeometry(R1, 0.016, 6, 18).rotateZ(PI / 2).translate(sx * 0.012, 0, 0), GREEN, sh, '윗다리');
    if (!front) add(sph(1, 22, 16).scale(0.013, 0.0115, 0.0145).translate(sx * 0.006, 0.002, 0.002), GREEN, sh, '허벅지'); // 통통한 뒷다리 허벅지
    const el = new THREE.Group();
    el.position.set(sx * 0.024, 0, 0);
    sh.add(el);
    add(new THREE.CapsuleGeometry(R2, 0.009, 6, 18).translate(0, -0.0075, 0), GREEN, el, '아랫다리');
    const wr = new THREE.Group();
    wr.position.set(0, -0.015, 0);
    el.add(wr);
    add(sph(1, 22, 14).scale(front ? 0.0095 : 0.0112, 0.0042, front ? 0.0098 : 0.0112).translate(sx * 0.0015, -0.0022, 0.002), TOE, wr, '발');
    const n = front ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * (front ? 1.5 : 1.25) + sx * (front ? 0.12 : 0.2);
      const len = front ? 0.0055 : 0.007;
      const toe = new THREE.Group();
      toe.position.set(sx * 0.0015 + Math.sin(a) * 0.007, -0.0028, 0.006 + Math.cos(a) * 0.005);
      toe.rotation.y = a;
      wr.add(toe);
      add(new THREE.CapsuleGeometry(front ? 0.0021 : 0.0024, len, 4, 10).rotateX(PI / 2).translate(0, 0, len / 2), TOE, toe, '발가락', 0.0007);
      add(new THREE.ConeGeometry(0.0014, 0.0035, 5).rotateX(PI / 2).translate(0, -0.0006, len + 0.0028), CLAW, toe, '발톱', 0);
    }
    return { sh, el, wr, sx, front, diag: (sx > 0) === front ? 0 : 1 };
  });

  hooks.lie = 0.035;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.07, 0.07];
  hooks.bangX = 0;
  hooks.angerX = 0.03;
  hooks.breath = 1.4;
  // ── 물 효과 (보스답게 크게): 몸이 움직여도 제자리에 남도록 효과 묶음(C.fx)에 · 몸 크기 배율 K 를 곱해 게임 크기에서도 같은 비율 ──
  // 물방울(땅에 닿으면 작은 물결) · 물결 고리(충격파) · 물왕관(솟았다 무너지는 물기둥) · 젖은 자국 · 꼬리가 쓸고 가는 물벽 · 구를 때 몸을 감는 소용돌이 고리
  // · 물 때 번쩍이는 이빨 자국 · 쓰러질 때 흩날리는 연꽃잎 · 잠잘 때 콧방울
  const FX = C.fx;
  const fxK = () => C.at(C.root, 1, 0, 0).distanceTo(C.at(C.root, 0, 0, 0));
  const ground = () => C.at(C.root, 0, 0, 0).y;
  const fwd = () => { const f = C.at(C.body, 0, 0, 1).sub(C.at(C.body, 0, 0, 0)); f.y = 0; return f.normalize(); };
  const noLine = (o) => { o.userData.noOutline = true; o.castShadow = false; return o; };
  const foam = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const WATER = new THREE.MeshStandardMaterial({ color: '#9ad6f4', roughness: 0.08, transparent: true, opacity: 0.92, emissive: '#2a6d92', emissiveIntensity: 0.3 });
  const DROP = sph(1, 10, 8);
  const RING = new THREE.RingGeometry(0.8, 1, 40).rotateX(-PI / 2);
  const RING2 = new THREE.RingGeometry(0.93, 1, 40).rotateX(-PI / 2);
  // 물왕관: 위가 벌어진 통에 꼭대기를 뾰족뾰족하게 (왕관 모양으로 튀는 물) · 가운데 높이에서 바깥으로 살짝 부풂
  const CROWN = new THREE.CylinderGeometry(1.5, 1, 1, 32, 3, true).translate(0, 0.5, 0);
  {
    const q = CROWN.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const y = q.getY(i), a = Math.atan2(q.getX(i), q.getZ(i));
      const j = Math.round(((a + PI) / (PI * 2)) * 32) % 32;
      const tip = j % 2 === 0 ? 1 : 0.55 + 0.1 * Math.sin(j * 2.3); // 뾰족한 끝과 파인 곳
      const k = 1 + 0.12 * Math.sin(y * PI); // 가운데가 살짝 부풂
      q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k);
      q.setY(i, y * (y > 0.99 ? tip * (0.85 + 0.3 * ((j * 7) % 5) / 5) : 1));
    }
    CROWN.computeVertexNormals();
  }
  const CROWN_IN = CROWN.clone().scale(0.72, 0.7, 0.72); // 안쪽 낮은 겹
  const WET = new THREE.CircleGeometry(1, 20).rotateX(-PI / 2);
  { const q = WET.attributes.position; for (let i = 1; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + 0.18 * Math.sin(a * 3) + 0.1 * Math.sin(a * 7 + 1); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } }
  const SPIKE = new THREE.ConeGeometry(0.22, 1, 4).translate(0, 0.5, 0);
  const PETAL_FALL = sph(1, 10, 6).scale(1, 0.25, 0.6);
  const BUB = sph(0.0026, 12, 9);
  const BUBM = new THREE.MeshStandardMaterial({ color: '#dff4ff', roughness: 0.1, transparent: true, opacity: 0.7 });
  const UPV = new THREE.Vector3(0, 1, 0);
  const waters = [];
  let tailA = null, lastRy = 0; // 꼬리 휘두를 때 꼬리 끝이 지난 각 (물벽 조각을 이어 붙임) · 지난 장면의 몸 방향
  let seq = 0;
  const put = (o, q) => { FX.add(noLine(o)); o.renderOrder = 2; waters.push({ o, age: 0, ...q }); return o; };
  const lowY = () => { seq = (seq + 1) % 30; return ground() + (0.0008 + seq * 0.00003) * fxK(); };
  // 바닥 물결 고리 (from→to 몸 단위 반지름 · thin: 가는 고리 · delay: 늦게 시작)
  function ring(x, z, from, to, { life = 0.6, op = 0.7, thin = false, delay = 0, color = '#e9f8ff' } = {}) {
    const K = fxK(), m = foam(color, 0);
    const o = put(new THREE.Mesh(thin ? RING2 : RING, m), { kind: 'ring', life: life + delay, delay, from: from * K, to: to * K, op, mats: [m] });
    o.position.set(x, lowY(), z);
    o.scale.setScalar(from * K);
  }
  // 젖은 자국: 바닥이 잠깐 어둡게 젖었다 마름
  function wet(x, z, size, life = 2.2) {
    const K = fxK(), m = foam('#4a7f95', 0.22);
    const o = put(new THREE.Mesh(WET, m), { kind: 'wet', life, size: size * K, op: 0.22, mats: [m] });
    o.position.set(x, lowY(), z);
    o.rotation.y = Math.random() * PI * 2;
    o.scale.setScalar(size * K * 0.5);
  }
  // 물방울: 나는 쪽으로 살짝 길쭉 · 땅에 닿으면 작은 물결 고리
  function drop(pos, v, r = 0.0035) {
    const K = fxK();
    const o = put(new THREE.Mesh(DROP, WATER), { kind: 'drop', life: 2.5, v: v.multiplyScalar(K), r: r * K, rr: r });
    o.position.copy(pos);
    o.scale.setScalar(0.001);
  }
  // 물방울 n 개를 사방으로 (sp: 옆 빠르기 · up: 위 빠르기 · dir: 한쪽으로 몰기)
  function spray(pos, n, { sp = 0.35, up = 0.5, r = 0.0035, dir = null, spread = PI * 2 } = {}) {
    const base = dir ? Math.atan2(dir.x, dir.z) : 0;
    for (let i = 0; i < n; i++) {
      const a = base + (dir ? (Math.random() - 0.5) * spread : Math.random() * PI * 2), s = sp * (0.45 + Math.random() * 0.7);
      drop(pos.clone(), new THREE.Vector3(Math.sin(a) * s, up * (0.6 + Math.random() * 0.7), Math.cos(a) * s), r * (0.6 + Math.random() * 0.8));
    }
  }
  // 물왕관: 바닥에서 물이 왕관 모양으로 확 솟았다가 무너지며 퍼짐 (r: 반지름 · h: 높이, 몸 단위)
  function waterCrown(x, z, r, h, { life = 0.7, drops = 10 } = {}) {
    const K = fxK(), m = foam('#bfe9ff', 0.55), mr = foam('#f4fcff', 0.75);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(CROWN, m));
    g.add(new THREE.Mesh(CROWN_IN, mr));
    g.children.forEach(noLine);
    g.rotation.y = Math.random() * PI;
    const o = put(g, { kind: 'crown', life, r: r * K, h: h * K, mats: [m, mr], ops: [0.55, 0.75] });
    o.position.set(x, ground(), z);
    o.scale.set(r * K * 0.6, 0.001, r * K * 0.6);
    spray(new THREE.Vector3(x, ground() + h * K * 0.6, z), drops, { sp: r * 7, up: h * 9, r: 0.004 });
    ring(x, z, r * 0.8, r * 2.6, { life: life + 0.2, op: 0.65 });
    wet(x, z, r * 1.8);
  }
  // 꼬리가 쓸고 간 물벽 한 조각: 몸 둘레 a0→a1 (효과 좌표 각) 를 따라 세운 반투명 물 띠 · 솟았다 가라앉으며 옅어짐
  function curtain(c, rad, a0, a1, h) {
    const K = fxK(), m = foam('#eefaff', 0.62);
    const len = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    const geo = new THREE.CylinderGeometry(rad, rad * 1.08, 1, 6, 1, true, Math.min(a0, a0 + len), Math.abs(len) + 0.02).translate(0, 0.5, 0);
    const o = put(new THREE.Mesh(geo, m), { kind: 'curtain', life: 0.5, h: h * K, mats: [m], geo });
    o.position.set(c.x, ground(), c.z);
    o.scale.set(1, 0.001, 1);
    // 바닥에 남는 하얀 물거품 띠 (위에서 내려다봐도 꼬리가 쓸고 간 자리가 보이게)
    const mf = foam('#ffffff', 0.7);
    const fg = new THREE.RingGeometry(rad * 0.8, rad * 1.12, 4, 1, PI / 2 - Math.max(a0, a0 + len), Math.abs(len) + 0.03).rotateX(PI / 2);
    const f = put(new THREE.Mesh(fg, mf), { kind: 'arc', life: 0.7, mats: [mf], geo: fg });
    f.position.set(c.x, lowY(), c.z);
  }
  // 구를 때 몸을 감는 소용돌이 고리: 앞을 보는 세운 고리가 퍼지며 돌아감
  function swirl(pos, f, r0, r1, spin) {
    const K = fxK(), m = foam('#e4f7ff', 0.7);
    const geo = new THREE.RingGeometry(0.82, 1, 32, 1, 0, PI * 1.4);
    const o = put(new THREE.Mesh(geo, m), { kind: 'swirl', life: 0.4, from: r0 * K, to: r1 * K, mats: [m], geo, spin });
    o.position.copy(pos);
    o.rotation.set(0, Math.atan2(f.x, f.z), 0, 'YXZ');
    o.rotation.z = spin;
    o.scale.setScalar(r0 * K);
  }
  // 번쩍: 가시 여럿이 한 점에서 확 뻗었다 사라짐 (물기·맞기)
  function spark(pos, size = 0.03, n = 8, color = '#ffffff') {
    const K = fxK(), m = foam(color, 0.95);
    for (let i = 0; i < n; i++) {
      const o = put(new THREE.Mesh(SPIKE, m), { kind: 'spark', life: 0.22, size: size * K * (0.7 + Math.random() * 0.6), mats: i ? [] : [m] });
      o.position.copy(pos);
      o.quaternion.setFromUnitVectors(UPV, new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() - 0.5).normalize());
      o.scale.setScalar(0.001);
    }
  }
  // 흩날리는 연꽃잎: 천천히 하늘하늘 떨어짐
  function petalFall(pos, n) {
    const K = fxK();
    for (let i = 0; i < n; i++) {
      const o = put(new THREE.Mesh(PETAL_FALL, i % 3 ? PETAL : PETAL2), { kind: 'petal', life: 2.2 + Math.random(), v: new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.25 + Math.random() * 0.2, (Math.random() - 0.5) * 0.25).multiplyScalar(K), ph: Math.random() * 6, size: 0.01 * K });
      o.position.copy(pos);
      o.scale.setScalar(0.01 * K);
    }
  }
  function updateWater(dt) {
    const g0 = ground(), K = fxK();
    for (let i = waters.length - 1; i >= 0; i--) {
      const q = waters[i];
      q.age += dt;
      const r = q.age / q.life;
      if (r >= 1) { FX.remove(q.o); q.mats?.forEach((m) => m.dispose()); q.geo?.dispose(); waters.splice(i, 1); continue; }
      if (q.kind === 'drop') {
        q.v.y -= 1.7 * K * dt;
        q.o.position.addScaledVector(q.v, dt);
        q.o.quaternion.setFromUnitVectors(UPV, q.v.clone().normalize());
        const st = Math.min(1.6, 1 + q.v.length() * 1.6 / K), g = Math.min(1, q.age / 0.05);
        q.o.scale.set(q.r * g, q.r * g * st, q.r * g);
        if (q.o.position.y <= g0 && q.v.y < 0) { // 땅에 닿음 → 작은 물결
          ring(q.o.position.x, q.o.position.z, q.rr * 0.6, q.rr * 4, { life: 0.4, op: 0.55, thin: true });
          FX.remove(q.o);
          waters.splice(i, 1);
        }
      } else if (q.kind === 'ring') {
        const a = Math.max(0, q.age - q.delay) / (q.life - q.delay);
        const k = 1 - (1 - a) ** 2.2;
        q.o.scale.setScalar(q.age < q.delay ? q.from : q.from + (q.to - q.from) * k);
        q.mats[0].opacity = q.age < q.delay ? 0 : q.op * (1 - a) ** 1.3;
      } else if (q.kind === 'wet') {
        const k = 1 - (1 - Math.min(1, q.age / 0.15)) ** 3;
        q.o.scale.setScalar(q.size * (0.5 + 0.5 * k));
        q.mats[0].opacity = q.op * (r > 0.5 ? 1 - (r - 0.5) / 0.5 : 1);
      } else if (q.kind === 'crown') {
        const up = Math.min(1, r / 0.3), rise = 1 - (1 - up) ** 3; // 확 솟음
        const fallK = r > 0.3 ? (r - 0.3) / 0.7 : 0; // 무너짐
        q.o.scale.set(q.r * (0.6 + 0.5 * rise + 0.5 * fallK), Math.max(0.001, q.h * rise * (1 - fallK * fallK)), q.r * (0.6 + 0.5 * rise + 0.5 * fallK));
        q.mats.forEach((m, j) => { m.opacity = q.ops[j] * (1 - fallK ** 1.5); });
      } else if (q.kind === 'curtain') {
        const k = r < 0.06 ? 1 - (1 - r / 0.06) ** 2 : (1 - (r - 0.06) / 0.94) ** 1.5; // 꼬리가 지나는 순간 확 솟고 천천히 가라앉음
        q.o.scale.set(1 + 0.12 * r, Math.max(0.001, q.h * k), 1 + 0.12 * r);
        q.mats[0].opacity = 0.62 * (1 - r * r);
      } else if (q.kind === 'arc') {
        q.o.scale.setScalar(1 + 0.08 * r);
        q.mats[0].opacity = 0.7 * (1 - r) ** 1.5;
      } else if (q.kind === 'swirl') {
        const k = 1 - (1 - r) ** 2;
        q.o.scale.setScalar(q.from + (q.to - q.from) * k);
        q.o.rotation.z = q.spin + r * 3;
        q.mats[0].opacity = 0.7 * (1 - r);
      } else if (q.kind === 'spark') {
        const k = Math.sin(Math.min(1, r) * PI);
        q.o.scale.set(q.size * 0.5 * (1 - r), q.size * (0.4 + r), q.size * 0.5 * (1 - r));
        if (q.mats[0]) q.mats[0].opacity = 0.95 * k;
      } else if (q.kind === 'petal') {
        q.v.y = Math.max(q.v.y - 0.9 * K * dt, -0.05 * K);
        q.o.position.addScaledVector(q.v, dt);
        q.o.position.x += Math.sin(q.age * 5 + q.ph) * 0.02 * K * dt;
        q.o.rotation.set(Math.sin(q.age * 4 + q.ph) * 0.8, q.age * 2 + q.ph, Math.cos(q.age * 3 + q.ph) * 0.6);
        if (q.o.position.y < g0 + 0.002 * K) { q.o.position.y = g0 + 0.002 * K; q.v.set(0, 0, 0); }
        q.o.scale.setScalar(q.size * (r > 0.8 ? (1 - r) / 0.2 : 1));
      }
    }
  }
  // 자주 쓰는 묶음
  const footAt = (o) => { const p = C.at(o, 0, 0, 0); return p; };
  const splash = (obj, n, sp = 0.35, y = 0.01) => spray(C.at(obj, 0, y, 0), n, { sp, up: 0.5 });
  const quake = (p, big = 1) => { // 쿵: 큰 충격파 두 겹 + 물왕관
    ring(p.x, p.z, 0.04 * big, 0.42 * big, { life: 0.7, op: 0.75 });
    ring(p.x, p.z, 0.03 * big, 0.3 * big, { life: 0.7, op: 0.55, thin: true, delay: 0.12 });
    waterCrown(p.x, p.z, 0.035 * big, 0.06 * big, { drops: Math.round(12 * big) });
  };
  hooks.hitFx = () => { const p = C.at(core, 0, 0.04, 0.04); spark(p, 0.035, 7, '#dff6ff'); spray(p, 6, { sp: 0.3, up: 0.4 }); };
  hooks.dieFx = () => { const p = C.at(core, 0, 0, 0); p.y = ground(); quake(p, 1.2); petalFall(C.at(core, 0, 0.05, 0), 14); };

  hooks.pose = (P, { state, u, t, once }) => {
    // hx·hy: 고개 끄덕·돌리기 · jaw: 입 벌림 · tw: 꼬리 굽힘 · twA·twP: 꼬리 물결 크기·때 · step: 걸음 · down: 배를 땅에 붙임 · roll: 구르기
    // splay: 엎드려 다리를 옆·뒤로 늘어뜨림 · tuck: 구를 때 다리를 몸에 붙임
    P.hx = 0; P.hy = 0; P.jaw = 0; P.tw = 0; P.twA = 0.08; P.twP = t * 1.6; P.step = 0; P.down = 0; P.roll = 0; P.up = 0; P.splay = 0; P.tuck = 0; P.reach = 0;
    if (state === 'idle') {
      // 숨 쉬며 꼬리 끝이 살랑 · 가끔 쩍 하품 · 가끔 고개를 돌려 둘러봄
      const c = t % 8;
      if (c > 2 && c < 3.4) { const k = Math.sin(seg(c, 2, 3.4) * PI); P.jaw = 0.85 * k; P.hx = -0.12 * k; if (k > 0.5) P.eyes = 'closed'; }
      P.hy = c > 5 && c < 7 ? 0.35 * Math.sin(seg(c, 5, 7) * PI * 2) : 0;
      P.tw = 0.1 * Math.sin(t * 0.5);
      return false;
    }
    if (state === 'sleep') {
      // 배를 땅에 깔고 엎드려 입을 살짝 벌린 채 · 꼬리를 옆으로 둥글게 · z
      P.down = 1; P.splay = 1;
      P.jaw = 0.12 + 0.04 * Math.sin(t * 1.2);
      P.hx = 0.06;
      P.eyes = 'closed'; P.mouth = 'smile'; P.blink = 0;
      P.sy = 1 + 0.03 * Math.sin(t * 1.2);
      P.tw = 0.55; P.twA = 0.03;
      if (once(`b${Math.floor(t / 0.9)}`, 0) && Math.floor(t / 0.9) % 4 !== 3) C.drift(BUB, BUBM, C.at(head, (Math.random() - 0.5) * 0.006, 0.01, 0.09), { life: 1.6, size: 1.3 + Math.random() * 0.8, v: new THREE.Vector3(0, 0.035, 0) });
      if (once(`sr${Math.floor(t / 2.4)}`, 0)) { const p = C.at(head, 0, 0, 0.09); ring(p.x, p.z, 0.01, 0.06, { life: 1.4, op: 0.35, thin: true }); } // 숨결에 잔물결
      return true;
    }
    if (state === 'wake') {
      // 눈 번쩍(0.3) → 다리를 펴고 몸을 일으킴(0.4~1.0) → 고개를 들고 입을 쩍 (1.0~1.9) → 부르르 물을 털어냄(2.0)
      P.down = 1 - smooth(seg(u, 0.4, 1.0));
      P.splay = P.down;
      P.eyes = u < 0.3 ? 'closed' : 'angry';
      const up = smooth(seg(u, 1.0, 1.25)) * (1 - smooth(seg(u, 1.75, 1.95)));
      P.hx = -0.32 * up;
      P.jaw = up;
      P.tw = 0.55 * (1 - smooth(seg(u, 0.4, 1.2)));
      if (up > 0.5) P.mouth = 'o';
      if (once('roar', 1.15)) { const p = C.at(head, 0, 0, 0.06); for (let k = 0; k < 3; k++) ring(p.x, p.z, 0.03, 0.22 + k * 0.06, { life: 0.8, op: 0.5, thin: true, delay: k * 0.18 }); } // 포효: 물결이 퍼져 나감
      if (once('shake', 2.0)) { const c = C.at(core, 0, 0.03, 0); spray(c, 22, { sp: 0.55, up: 0.3, r: 0.003 }); ring(c.x, c.z, 0.06, 0.24, { life: 0.6, op: 0.55 }); wet(c.x, c.z, 0.07); } // 부르르: 사방으로 물을 털어냄
      if (u >= 2.0) { const w = wobble(u - 2.0, 5, 30); P.rz = 0.07 * w; P.hy = 0.25 * w; }
      return true;
    }
    if (state === 'walk') {
      // 엉금엉금: 대각선 다리끼리 · 몸은 좌우로 S 자 · 꼬리는 물결 · 고개는 몸과 반대로
      const ph = u * 1.8;
      P.step = ph;
      P.ry = Math.sin(ph * PI * 2) * 0.07;
      P.hy = -Math.sin(ph * PI * 2) * 0.1;
      P.twA = 0.18; P.twP = ph * PI * 2;
      P.y = 0.002 * Math.abs(Math.sin(ph * PI * 2));
      const stepN = Math.floor(ph * 2 + 0.25);
      if (once(`st${stepN}`, 0)) { // 발 디딜 때 잔물결
        const L = legs[stepN % 2 ? 0 : 1], L2 = legs[stepN % 2 ? 3 : 2];
        for (const l of [L, L2]) { const p = C.at(l.wr, 0, 0, 0); ring(p.x, p.z, 0.008, 0.04, { life: 0.5, op: 0.4, thin: true }); }
      }
      return true;
    }
    if (state === 'bite') {
      // 입을 쩍 벌리며 몸을 뒤로(0~0.3) → 앞으로 콱 덮쳐 다묾(0.47초에 닿음) → 고개를 흔들며 물러남
      const open = smooth(seg(u, 0, 0.3));
      const snap = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.6, 1.0));
      P.jaw = open * (1 - snap * snap);
      P.z = lerp(-0.012 * open, 0.05, snap * snap) * (1 - back);
      P.reach = P.z / 0.05; // 덮칠 때 앞발은 앞으로 뻗고 뒷발은 뒤로 버팀 (발이 미끄러져 보이지 않게)
      P.hx = -0.2 * open * (1 - snap) + 0.1 * snap * (1 - back);
      P.hy = u > 0.47 && u < 0.8 ? Math.sin(u * 40) * 0.22 : 0;
      P.down = 0.3 * open * (1 - snap);
      P.tw = -0.2 * open;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('bite', 0.47)) { // 콱: 주둥이 끝에서 번쩍 + 물왕관 + 물보라
        const p = C.at(head, 0, 0, 0.1);
        spark(p, 0.05, 10);
        p.y = ground();
        waterCrown(p.x, p.z, 0.03, 0.055, { drops: 10 });
        ring(p.x, p.z, 0.03, 0.2, { life: 0.5, op: 0.5, thin: true, delay: 0.08 });
      }
      return true;
    }
    if (state === 'dash') {
      // 납작 엎드려 꼬리를 탁탁 쳐 준비(0~1.0) → 죽음의 회전: 몸을 데굴데굴 굴리며 일직선(1.0~1.6) → 바로 서며 흙탕물 털기
      const crouch = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 0.95, 1.05)));
      const run = seg(u, 1.0, 1.6);
      const stop = smooth(seg(u, 1.6, 2.0));
      P.down = 0.6 * crouch;
      P.twA = crouch ? 0.45 : 0.1; P.twP = u * 16;
      P.roll = run > 0 && run < 1 ? smooth(run) * PI * 4 : 0; // 두 바퀴
      P.tuck = Math.sin(seg(u, 0.95, 1.7) * PI) ** 0.5; // 구르는 동안 다리를 몸에 착
      P.jaw = 0.5 * crouch + 0.3 * (run > 0 && run < 1 ? 1 : 0);
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('slap1', 0.38) || once('slap2', 0.78)) { const p = C.at(tails[TAIL_L.length - 2], 0, 0, 0); waterCrown(p.x, p.z, 0.02, 0.035, { life: 0.5, drops: 5 }); } // 꼬리로 물을 탁탁
      if (once('go', 1.0)) { const p = C.at(core, 0, 0, 0); p.y = ground(); quake(p, 0.9); }
      if (run > 0 && run < 1 && once(`sw${Math.floor(u * 18)}`, 0)) { // 구르는 동안: 몸을 감는 소용돌이 고리 · 양옆으로 물보라 · 지나간 자리가 젖음
        const f = fwd(), c = C.at(C.body, 0, YC, 0);
        swirl(c, f, 0.06, 0.12, u * 12);
        const g = c.clone(); g.y = ground();
        wet(g.x, g.z, 0.05, 1.8);
        const side = new THREE.Vector3(f.z, 0, -f.x);
        for (const sgn of [-1, 1]) spray(g.clone().addScaledVector(side, sgn * 0.035 * fxK()), 2, { sp: 0.3, up: 0.45, dir: side.clone().multiplyScalar(sgn), spread: 0.9 });
      }
      if (once('end', 1.6)) { const p = C.at(core, 0, 0, 0); p.y = ground(); quake(p, 1); }
      if (u >= 1.6) { P.rz = Math.sin(u * 40) * 0.05 * (1 - stop); P.hy = Math.sin(u * 30) * 0.2 * (1 - stop); }
      return true;
    }
    if (state === 'tail') {
      // 몸을 낮추고 꼬리를 뒤로 감았다(0~0.55) → 빙글 한 바퀴 돌며 긴 꼬리로 휙(0.9초에 닿음) → 노려봄
      const crouch = smooth(seg(u, 0, 0.5));
      const spin = smooth(seg(u, 0.55, 1.1));
      P.ry = -spin * PI * 2;
      P.down = 0.4 * crouch * (1 - spin);
      P.tw = -0.6 * crouch * (1 - spin) + 0.8 * Math.sin(spin * PI);
      P.twA = 0.05;
      P.step = u > 0.55 && u < 1.1 ? u * 5 : 0;
      P.hy = 0.3 * Math.sin(spin * PI);
      P.eyes = 'angry'; P.mouth = 'grit';
      if (u > 0.58 && u < 1.12) { // 꼬리 끝이 지나간 자리에 물벽이 솟음
        const c = C.at(core, 0, 0, 0), tip = C.at(tails[TAIL_L.length - 1], 0, 0, -TAIL_L[TAIL_L.length - 1]);
        // 부품 자리는 지난 장면 것이라 이번 장면에 더 돈 만큼(P.ry 차이) 더해 꼬리 끝에 딱 맞춤 (안 하면 물벽이 꼬리보다 한참 뒤처져 솟음)
        const a = Math.atan2(tip.x - c.x, tip.z - c.z) + (P.ry - lastRy), rad = Math.hypot(tip.x - c.x, tip.z - c.z);
        if (tailA != null && Math.abs(Math.sin(a - tailA)) > 0.001) curtain(c, rad * 1.04, tailA, a, 0.08 + 0.09 * Math.sin(seg(u, 0.58, 1.12) * PI));
        tailA = a;
        if (once(`tw${Math.floor(u * 25)}`, 0)) spray(tip, 2, { sp: 0.25, up: 0.35 });
      } else tailA = null;
      lastRy = P.ry;
      if (once('swoosh', 0.9)) { const tip = C.at(tails[TAIL_L.length - 1], 0, 0, 0); spray(tip, 10, { sp: 0.5, up: 0.45 }); }
      if (once('ring', 1.1)) { const c = C.at(core, 0, 0, 0); ring(c.x, c.z, 0.1, 0.32, { life: 0.6, op: 0.55 }); }
      return true;
    }
    if (state === 'phase') {
      // 앞을 번쩍 들어 올렸다 쿵(0.1~0.5) · 한 번 더(0.6~1.0) · 턱을 딱딱 · 왕관 꽃잎이 바르르
      const rear = Math.sin(seg(u, 0.1, 0.5) * PI) + Math.sin(seg(u, 0.6, 1.0) * PI);
      P.rx = -0.32 * rear;
      P.up = rear; // 앞다리를 듦
      P.y = 0.01 * rear;
      P.jaw = Math.abs(Math.sin(u * 11)) * (u < 1.2 ? 1 : 0);
      P.twA = 0.3; P.twP = u * 14;
      P.anger = 1; // 붉은 기운(P.red)은 안 씀: 초록 몸에 섞이면 누렇게 탁해짐
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5) || once('s2', 1.0)) { // 쿵: 가슴 아래로 충격파 · 두 앞발 자리에 물왕관 (머리를 가리지 않게 양옆으로)
        const big = u < 0.8 ? 1 : 1.3, p = C.at(core, 0, 0, 0.03);
        ring(p.x, p.z, 0.04 * big, 0.42 * big, { life: 0.7, op: 0.75 });
        ring(p.x, p.z, 0.03 * big, 0.3 * big, { life: 0.7, op: 0.55, thin: true, delay: 0.12 });
        for (const l of [legs[0], legs[1]]) { const f = C.at(l.wr, l.sx * 0.008, 0, 0); waterCrown(f.x, f.z, 0.022 * big, 0.05 * big, { drops: Math.round(7 * big) }); }
      }
      if (u > 1.0) { const w = wobble(u - 1.0, 4, 28); P.sxz *= 1 + 0.05 * w; P.sy *= 1 - 0.06 * w; }
      return true;
    }
    if (state === 'die') {
      // 번쩍 → 폴짝 뛰며 배를 드러내고 발랑 뒤집힘 → 네 다리를 허우적 → 펑
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const j = smooth(seg(u, 0.15, 0.6));
      P.rz = PI * j;
      P.y = Math.sin(seg(u, 0.15, 0.6) * PI) * 0.035 + 0.058 * j; // 뒤집히면 등이 땅에 닿게
      P.limp = j;
      P.jaw = 0.5 * j;
      P.tw = 0.3 * j; P.twA = 0.05;
      P.eyes = u < 0.3 ? 'squint' : 'dead'; P.mouth = 'wavy'; P.blink = 1;
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('land', 0.6)) { const p = C.at(core, 0, 0, 0); p.y = ground(); ring(p.x, p.z, 0.05, 0.28, { life: 0.7, op: 0.6 }); spray(C.at(core, 0, 0, 0), 10, { sp: 0.4, up: 0.35 }); } // 발랑 뒤집히며 철퍼덕
      if (once('puff', 1.4)) { C.puffs(core, 0.05, 7); hooks.dieFx(); }
      return true;
    }
    if (state === 'notice' || state === 'angry') P.jaw = 0.5;
    return false;
  };

  hooks.apply = (P, { t, dt = 0 }) => {
    updateWater(Math.min(0.05, dt));
    P.red = 0; // 화남(angry)·분노 때 공통 동작이 넣는 붉은 기운을 끔: 초록 몸에 섞이면 누렇게 탁해짐
    head.rotation.set(P.hx - 0.3 * P.jaw, P.hy, 0);
    jawLow.rotation.x = 0.62 * P.jaw;
    core.rotation.z += P.roll; // 구르기는 몸 가운데(높이 YC)를 축으로
    core.position.set(YC * Math.sin(P.roll), -0.012 * P.down + YC * (1 - Math.cos(P.roll)), 0);
    for (const [i, p] of petals.entries()) p.rotation.z = P.anger ? Math.sin(t * 40 + i) * 0.12 : 0;
    tails.forEach((g, i) => {
      g.rotation.y = P.tw * (0.3 + i * 0.08) + P.twA * Math.sin(P.twP - i * 0.75) * (0.5 + i * 0.25);
      g.rotation.x = -0.045 + 0.012 * P.down + 0.1 * P.limp + (i === 0 ? -Math.min(0, P.rx) : 0); // 앞을 들면 꼬리가 땅에 파묻히지 않게 엉덩이에서 꺾음
    });
    for (const { sh, el, wr, sx, front, diag } of legs) {
      const ph = P.step * PI * 2 + diag * PI;
      const sw = P.step ? Math.sin(ph) : 0;
      const lift = P.step ? Math.max(0, Math.cos(ph)) : 0;
      const rear = front ? P.up : 0;
      const wig = P.limp ? Math.sin(t * 14 + sx * 2 + (front ? 0 : 1.5)) * 0.35 * P.limp : 0; // 뒤집혀 허우적
      sh.rotation.order = 'YZX';
      const back = P.splay * (front ? 0.5 : 1.0) + P.tuck * 1.2; // 다리를 뒤로 돌림 (뒷다리는 꼬리 쪽으로 쭉)
      sh.rotation.y = -sx * (0.42 * sw + 0.3 * rear * (front ? 1 : 0)) + sx * back - sx * P.reach * (front ? 0.7 : -0.5);
      const droop = 0.45 * (1 - P.down) - 0.38 * lift - 0.6 * rear - 0.5 * P.limp - 0.1 * P.splay - 0.3 * P.tuck;
      sh.rotation.z = -sx * droop + wig;
      el.rotation.z = sx * (droop - 0.2 + 1.1 * P.splay - 1.3 * P.tuck) - 0.5 * sx * P.limp; // splay: 발을 옆으로 내놓음 · tuck: 아랫다리를 접어 몸에 붙임 // 아랫다리는 땅 쪽으로 살짝 바깥 비스듬히 (기둥처럼 곧지 않게 · 뒤집히면 하늘로)
      wr.rotation.z = -(sh.rotation.z - wig + el.rotation.z) * (1 - P.limp); // 발바닥은 땅에 납작
    }
    for (const b of bumps) b.scale.setScalar(1 + 0.15 * P.perk);
  };

  return C.api;
}
