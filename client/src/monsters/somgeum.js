// 소금쟁이: 안개 늪 갈대 어귀(Lv20~)의 물 위를 걷는 벌레. 진짜 소금쟁이 모습
// 가늘고 긴 방추형 몸 (등은 짙은 흑갈색 · 가슴 양옆에 옅은 줄 · 배 밑은 물을 튕기는 은빛 털) · 머리 양옆에 툭 튀어나온 큰 눈 · 앞으로 뻗은 네 마디 더듬이
// 다리 여섯: 짧은 앞다리는 머리 앞에 모아 들고 · 아주 긴 가운뎃다리는 옆으로 쫙(노) · 긴 뒷다리는 뒤로 비스듬히(키)
//   무릎은 몸보다 높이 솟고, 정강이 끝 발목부터는 물 위에 납작 눕는다 (몸이 오르내려도 발은 물 위 제자리 · 두 마디 다리 맞추기)
//   발이 물에 닿은 자리마다 물이 오목 패인 자국 (표면장력)
// 걸을 때 가운뎃다리로 노 젓듯 쭉 밀고 미끄러진다 (저을 때마다 물결 고리). 특기: 제자리에서 빙그르르 미끄럼 · 공격: 웅크렸다 쭉 미끄러져 박치기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp, outBack } from './forestkit.js';
import { angerPulse } from './anger.js';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const softWob = (u, k, w) => (u < 0 ? 0 : Math.exp(-k * u) * Math.sin(w * u)); // 0에서 시작하는 출렁 (툭 튀지 않게)

export const SOMGEUM_MOTIONS = {
  walk: { label: '걷기 (쭉쭉 미끄럼)', loop: true },
  skate: { label: '빙그르르 미끄럼', dur: 2.6 },
  attack: { label: '공격 (쭉 미끄러져 박치기)', dur: 1.4 },
  skill: { label: '스킬 (물 미끄럼)', dur: 2.6 }, // 닿는 순간 1.0초 (monskill.js SKILL_HIT)
};

const TOP = 0.05;
const H = 0.021; // 엉덩이(다리 붙는 곳) 높이: 몸은 긴 다리로 물 위에 떠 있음

// ── 매끈한 몸 빚기: 앞뒤로 늘어선 단면(둥근 네모꼴)을 부드럽게 이어 한 덩어리로 ──
// st: [{ z, w(반폭), ht(위 높이), hb(아래 깊이), y }] · paint(c, sx, sy, z): 단면 둘레 자리(sx 옆 · sy 위아래, -1~1)마다 색
const cr1 = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
const KEYS = ['z', 'w', 'ht', 'hb', 'y'];
function loft(st, paint, { sub = 6, n = 2.3, seg: S = 24 } = {}) {
  const rings = [];
  const g = (j) => st[Math.max(0, Math.min(st.length - 1, j))];
  for (let i = 0; i < st.length - 1; i++) {
    for (let k = 0; k < (i === st.length - 2 ? sub + 1 : sub); k++) {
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
      paint(c, ca, sa, r.z);
      col.push(c.r, c.g, c.b);
    }
  }
  const flip = rings[rings.length - 1].z < rings[0].z;
  const tri = (a, b, d) => (flip ? idx.push(a, d, b) : idx.push(a, b, d));
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < S; j++) {
      const a = i * S + j, b = i * S + ((j + 1) % S);
      tri(a, b, a + S);
      tri(b, b + S, a + S);
    }
  }
  for (const [ri, out] of [[0, -1], [rings.length - 1, 1]]) { // 두 끝 막기
    const r = rings[ri], ci = pos.length / 3;
    pos.push(0, r.y, r.z);
    paint(c, 0, 0, r.z);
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

// 몸 단면 (뒤 배 끝 → 가슴 → 목 → 머리)
const BODY = [
  { z: -0.046, w: 0.0016, ht: 0.0016, hb: 0.0016, y: 0.024 },
  { z: -0.038, w: 0.0052, ht: 0.0045, hb: 0.0042, y: 0.0235 },
  { z: -0.022, w: 0.0072, ht: 0.0058, hb: 0.0055, y: 0.0228 },
  { z: -0.004, w: 0.0085, ht: 0.0068, hb: 0.006, y: 0.0225 },
  { z: 0.012, w: 0.0088, ht: 0.0075, hb: 0.006, y: 0.023 }, // 가슴 (다리가 붙는 곳)
  { z: 0.024, w: 0.0062, ht: 0.0058, hb: 0.0048, y: 0.0236 }, // 목
  { z: 0.032, w: 0.0072, ht: 0.0068, hb: 0.0052, y: 0.0245 }, // 머리
  { z: 0.042, w: 0.0056, ht: 0.0052, hb: 0.0045, y: 0.0245 },
  { z: 0.048, w: 0.0018, ht: 0.0018, hb: 0.0018, y: 0.0238 },
];
const EYE = { r: 0.0041, x: 0.0064, y: 0.0268, z: 0.036 }; // 머리 양옆에 툭 튀어나온 눈

// 다리: [이름, 엉덩이 자리 (x, z), 뻗는 방향(위에서 본 각, 0 = 앞 · 오른쪽 기준), 넓적다리 · 정강이 · 물 위에 눕는 발목 길이, 발이 물에 닿는 거리, 굵기]
const LEGS = [
  { name: '앞다리', x: 0.0055, z: 0.022, ang: 0.42, a: 0.011, b: 0.013, c: 0.004, d: 0.019, w: 1.1 },
  { name: '가운뎃다리', x: 0.007, z: 0.012, ang: 1.38, a: 0.031, b: 0.03, c: 0.036, d: 0.043, w: 0.8 },
  { name: '뒷다리', x: 0.0065, z: 0.006, ang: 2.55, a: 0.03, b: 0.027, c: 0.03, d: 0.041, w: 0.75 },
];

export function createSomgeum({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '소금쟁이', motions: SOMGEUM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SKIN = mat('#ffffff', 0.55);
  SKIN.vertexColors = true;
  const LEG = mat('#3b322c', 0.55);
  const EYEM = mat('#4a3a34', 0.4);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 빛깔: 등 짙은 흑갈색 · 가슴 양옆 옅은 황갈 줄 · 옆구리 회갈 · 배 밑 은빛 털
  const TOPC = new THREE.Color('#3d332d'), SIDEC = new THREE.Color('#6b5d51'), BELLYC = new THREE.Color('#d9dfe4'), STRIPE = new THREE.Color('#b59a6a');
  add(loft(BODY, (c, sx, sy, z) => {
    if (sy < -0.35) c.copy(SIDEC).lerp(BELLYC, Math.min(1, (-0.35 - sy) / 0.35));
    else if (sy > 0.15) c.copy(SIDEC).lerp(TOPC, Math.min(1, (sy - 0.15) / 0.45));
    else c.copy(SIDEC);
    if (z > -0.006 && z < 0.02 && sy > 0.3 && Math.abs(sx) > 0.55 && Math.abs(sx) < 0.72) c.lerp(STRIPE, 0.75); // 가슴 양옆 가는 줄
    if (z > 0.03 && z < 0.043 && sy > 0.75 && Math.abs(sx) < 0.2) c.lerp(STRIPE, 0.45); // 머리 위 작은 무늬
  }), SKIN, core, '몸');

  // 눈: 머리 양옆으로 툭 · 귀여운 큰 눈 그림을 눈알에 붙임
  const eyes = [-1, 1].map((s) => {
    const o = add(sph(EYE.r, 22, 16), EYEM, core, '눈알');
    o.position.set(s * EYE.x, EYE.y, EYE.z);
    return o;
  });
  const eyeShapes = [-1, 1].map((s) => ({ parent: core, c: [s * EYE.x, EYE.y, EYE.z], r: [EYE.r, EYE.r, EYE.r] }));
  C.makeFace({ parent: core, c: [0, 0.0245, 0.036], r: [0.0072, 0.0062, 0.012] }, {
    eye: 0.0068, gap: 0.0071, y: EYE.y + 0.0008, sclera: 1.12, eyeShapes,
    mouthY: 0.0228, mouthW: 0.004, blush: [0.0058, 0.023, 0.004],
  });
  // 눈 그림을 눈알 겉면을 따라 휘게 (납작한 판 끝이 눈알 밖으로 삐져나오지 않게)
  for (const m of [...core.children]) {
    if (m.name !== '눈' && m.name !== '흰자') continue;
    const sh = eyeShapes[m.position.x < 0 ? 0 : 1];
    const w = m.geometry.parameters.width, x0 = Math.sign(m.position.x) * 0.0071, push = m.name === '눈' ? 0.0006 : 0.0003;
    const g = new THREE.PlaneGeometry(w, w, 10, 10);
    const P = g.getAttribute('position');
    const inv = new THREE.Matrix4().compose(m.position, m.quaternion, new THREE.Vector3(1, 1, 1)).invert();
    const v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.copy(C.onShape(sh, x0 + P.getX(i), EYE.y + 0.0008 + P.getY(i), push).p).applyMatrix4(inv);
      P.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    m.geometry.dispose();
    m.geometry = g;
  }

  // 더듬이: 머리 앞에서 앞·옆으로 뻗는 네 마디 (마디마다 살짝 꺾임 · 끝은 조금 굵은 마디)
  const feelers = [-1, 1].map((s) => {
    const base = new THREE.Group();
    base.position.set(s * 0.0035, 0.0278, 0.045);
    core.add(base);
    const segs = [];
    let parent = base;
    for (const [len, r, bend, out] of [[0.007, 0.00075, 0.8, 0.22], [0.006, 0.0006, -0.35, 0.05], [0.005, 0.00055, -0.3, 0.05], [0.005, 0.0007, -0.2, 0.04]]) {
      const g = new THREE.Group();
      parent.add(g);
      g.rotation.set(-bend, s * out, 0, 'YXZ'); // 위·앞으로 솟았다가 끝이 앞으로 휨 (눈을 가리지 않게 옆으로 덜 벌림)
      add(new THREE.CapsuleGeometry(r, len, 3, 6).rotateX(PI / 2).translate(0, 0, len / 2), LEG, g, '더듬이', 0.0004);
      const next = new THREE.Group();
      next.position.z = len;
      g.add(next);
      segs.push(g);
      parent = next;
    }
    return segs;
  });
  // 주둥이(빨대 입): 머리 밑에서 가슴 쪽으로 접혀 있음
  add(new THREE.CapsuleGeometry(0.0009, 0.009, 3, 6).rotateX(PI / 2).rotateX(-0.35).translate(0, 0.0195, 0.04), LEG, core, '주둥이', 0.0004);

  // ── 다리 여섯: 엉덩이(옆으로 돎) → 넓적다리(위로 솟음) → 무릎 → 정강이(물로 내려감) → 발목(물 위에 납작) ──
  // 두 마디 다리 맞추기: 몸 높이가 바뀌어도 발이 물에 닿는 거리 d 를 지키도록 무릎 각을 매 장면 다시 계산한다
  const STICK = new THREE.CylinderGeometry(1, 1, 1, 7).rotateX(PI / 2).translate(0, 0, 0.5);
  const DIMPLE = new THREE.CircleGeometry(1, 20).rotateX(-PI / 2);
  const DIMPLE_RING = new THREE.RingGeometry(0.78, 1, 24).rotateX(-PI / 2);
  const DM = new THREE.MeshBasicMaterial({ color: '#5f7e8a', transparent: true, opacity: 0.28, depthWrite: false });
  const DR = new THREE.MeshBasicMaterial({ color: '#e8f8ff', transparent: true, opacity: 0.85, depthWrite: false });
  const legs = [];
  for (const L of LEGS) for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * L.x, H, L.z);
    core.add(hip);
    const fem = new THREE.Group(); hip.add(fem);
    const r1 = 0.0012 * L.w, r2 = 0.0009 * L.w, r3 = 0.0006 * L.w;
    const femM = add(STICK, LEG, fem, L.name, 0.0007);
    femM.scale.set(r1, r1, L.a);
    add(sph(r1 * 1.25, 8, 6), LEG, fem, '엉덩이', 0.0006);
    const knee = new THREE.Group(); knee.position.z = L.a; fem.add(knee);
    add(sph(r1 * 1.15, 8, 6), LEG, knee, '무릎', 0.0006);
    const tibM = add(STICK, LEG, knee, L.name, 0.0007);
    tibM.scale.set(r2, r2, L.b);
    const ank = new THREE.Group(); ank.position.z = L.b; knee.add(ank);
    const tarM = add(STICK, LEG, ank, L.name, 0.0006);
    tarM.scale.set(r3, r3, L.c);
    // 물 오목 자국: 물 위에 눕는 발목을 따라 길쭉한 그늘 + 하얀 테 (늘 물 높이에 있도록 엉덩이 기준으로 따로 둠)
    const dimple = new THREE.Group();
    hip.add(dimple);
    const dm = new THREE.Mesh(DIMPLE, DM); dm.userData.noOutline = true; dm.renderOrder = 1; dimple.add(dm);
    const dr = new THREE.Mesh(DIMPLE_RING, DR); dr.userData.noOutline = true; dr.renderOrder = 1; dimple.add(dr);
    dm.userData.pack = dr.userData.pack = true; // 여섯 발 것을 한 번에 그린다 (toon.js batchRigid)
    dr.renderOrder = 1.1; // 묶으면 그늘이 테 위에 그려질 수 있어 순서를 못 박는다
    legs.push({ ...L, s, hip, fem, knee, ank, dimple, front: L.name === '앞다리', mid: L.name === '가운뎃다리', rear: L.name === '뒷다리' });
  }

  hooks.lie = 0.012;
  hooks.topY = TOP;
  hooks.sweatAt = [0.012, 0.04, 0.03];
  hooks.bangX = 0;
  hooks.angerX = 0.02;
  hooks.breath = 3;

  // ── 물 효과: 물결 고리 · 물방울 (몸이 움직여도 제자리에 남도록 효과 묶음 C.fx 에 · 몸 크기 배율 K) ──
  const FX = C.fx;
  const fxK = () => C.at(C.root, 1, 0, 0).distanceTo(C.at(C.root, 0, 0, 0));
  const ground = () => C.at(C.root, 0, 0, 0).y;
  const RING = new THREE.RingGeometry(0.86, 1, 36).rotateX(-PI / 2);
  const DROPG = sph(1, 8, 6);
  const WATER = new THREE.MeshStandardMaterial({ color: '#a9dcf5', roughness: 0.1, transparent: true, opacity: 0.9, emissive: '#2a6d92', emissiveIntensity: 0.25 });
  const UPV = new THREE.Vector3(0, 1, 0);
  const waters = [];
  let seqN = 0;
  const put = (o, q) => { o.userData.noOutline = true; o.castShadow = false; o.renderOrder = 2; FX.add(o); waters.push({ o, age: 0, ...q }); return o; };
  // 물결 고리 (from→to 몸 단위 반지름)
  function ripple(x, z, from, to, { life = 0.7, op = 0.6, delay = 0 } = {}) {
    const K = fxK(), m = new THREE.MeshBasicMaterial({ color: '#eaf8ff', transparent: true, opacity: 0, depthWrite: false });
    seqN = (seqN + 1) % 30;
    const o = put(new THREE.Mesh(RING, m), { kind: 'ring', life: life + delay, delay, from: from * K, to: to * K, op, m });
    o.position.set(x, ground() + (0.0008 + seqN * 0.00003) * K, z);
    o.scale.setScalar(from * K);
  }
  // 물방울 n 개 (sp 옆 빠르기 · up 위 빠르기 · dir 이 있으면 그쪽으로 몰아)
  function spray(pos, n, { sp = 0.25, up = 0.35, r = 0.0022, dir = null, spread = PI * 2 } = {}) {
    const K = fxK(), base = dir ? Math.atan2(dir.x, dir.z) : 0;
    for (let i = 0; i < n; i++) {
      const a = base + (dir ? (Math.random() - 0.5) * spread : Math.random() * PI * 2), s = sp * (0.45 + Math.random() * 0.7);
      const o = put(new THREE.Mesh(DROPG, WATER), { kind: 'drop', life: 2, v: new THREE.Vector3(Math.sin(a) * s, up * (0.6 + Math.random() * 0.7), Math.cos(a) * s).multiplyScalar(K), r: r * K * (0.6 + Math.random() * 0.8) });
      o.position.copy(pos);
      o.scale.setScalar(0.0001);
    }
  }
  function updateWater(dt) {
    const g0 = ground(), K = fxK();
    for (let i = waters.length - 1; i >= 0; i--) {
      const q = waters[i];
      q.age += dt;
      const r = q.age / q.life;
      if (r >= 1) { FX.remove(q.o); q.m?.dispose(); waters.splice(i, 1); continue; }
      if (q.kind === 'drop') {
        q.v.y -= 1.6 * K * dt;
        q.o.position.addScaledVector(q.v, dt);
        q.o.quaternion.setFromUnitVectors(UPV, q.v.clone().normalize());
        const g = Math.min(1, q.age / 0.05), st = Math.min(1.5, 1 + q.v.length() * 1.5 / K);
        q.o.scale.set(q.r * g, q.r * g * st, q.r * g);
        if (q.o.position.y <= g0 && q.v.y < 0) { // 물에 떨어짐 → 작은 물결
          ripple(q.o.position.x, q.o.position.z, q.r / K * 0.8, q.r / K * 5, { life: 0.45, op: 0.5 });
          FX.remove(q.o);
          waters.splice(i, 1);
        }
      } else {
        const a = Math.max(0, q.age - q.delay) / (q.life - q.delay);
        q.o.scale.setScalar(q.age < q.delay ? q.from : q.from + (q.to - q.from) * (1 - (1 - a) ** 2.2));
        q.m.opacity = q.age < q.delay ? 0 : q.op * (1 - a) ** 1.3;
      }
    }
  }
  const footPos = (L) => C.at(L.dimple, 0, 0, 0);
  // 가운뎃다리 두 발에서 물결 (저을 때마다)
  const stroke = (big = 1) => {
    for (const L of legs) if (L.mid) { const p = footPos(L); ripple(p.x, p.z, 0.006, 0.045 * big, { life: 0.8, op: 0.55 }); }
  };
  const allRipple = (from, to, op = 0.55) => { const p = C.at(core, 0, 0, 0); ripple(p.x, p.z, from, to, { op }); };
  hooks.hitFx = () => { spray(C.at(core, 0, 0.025, 0.01), 6, { sp: 0.25, up: 0.35 }); allRipple(0.02, 0.09); };
  hooks.dieFx = () => { spray(C.at(core, 0, 0.02, 0), 10, { sp: 0.3, up: 0.4 }); allRipple(0.03, 0.14, 0.7); allRipple(0.02, 0.09, 0.4); };

  hooks.pose = (P, { state, u, t, once }) => {
    // row: 가운뎃다리 노 젓기 (−1 앞으로 뻗음 · 1 뒤로 밀어냄) · steer: 뒷다리 키 · grab: 앞다리 들어 올림 · splay: 다리 쫙 펴며 주저앉음 · dim: 물 자국 크기 · fz: 더듬이 까딱
    P.row = 0; P.steer = 0; P.grab = 0; P.splay = 0; P.dim = 1; P.fz = 0;
    P.fz = 0.15 * Math.sin(t * 3.1) * Math.max(0, Math.sin(t * 0.7)); // 더듬이가 가끔 까딱까딱
    if (state === 'idle') {
      // 물 위에 떠서 살짝 오르내림 · 가끔 앞다리로 더듬이를 쓱 닦음 · 가끔 가운뎃다리를 톡 저어 제자리에서 살짝 돎
      P.y = 0.0012 * Math.sin(t * 2.2);
      P.dim = 1 + 0.15 * Math.sin(t * 2.2);
      const c = t % 7;
      if (c > 2 && c < 3.2) { const k = Math.sin(seg(c, 2, 3.2) * PI); P.grab = k; P.fz = -0.5 * k + 0.25 * Math.sin(c * 18) * k; }
      if (c > 4.6 && c < 5.6) { const k = seg(c, 4.6, 5.6); P.row = Math.sin(k * PI); P.ry = 0.25 * smooth(k) - 0.25 * smooth(seg(c, 5.6, 6.6)); }
      else if (c >= 5.6) P.ry = 0.25 * (1 - smooth(seg(c, 5.6, 6.6)));
      if (c > 4.7 && once(`tap${Math.floor(t / 7)}`, 0)) stroke(0.5);
      return true;
    }
    if (state === 'walk') {
      // 쭉 젓고(빠르게 뒤로) 미끄러지는 동안 천천히 다시 앞으로 · 저을 때 몸이 앞으로 쑥, 물결 두 개
      const f = (u * 1.4) % 1;
      P.row = f < 0.22 ? lerp(-1, 1, smooth(f / 0.22)) : lerp(1, -1, smooth((f - 0.22) / 0.78));
      P.z = 0.005 * (f < 0.22 ? smooth(f / 0.22) : 1 - smooth((f - 0.22) / 0.78));
      P.y = 0.0025 * Math.sin(PI * Math.min(1, f / 0.3)); // 밀 때 몸이 살짝 떠오름
      P.rx = -0.06 * Math.sin(PI * Math.min(1, f / 0.35));
      P.steer = 0.15 * Math.sin(u * 2.1);
      P.dim = 1 + 0.5 * Math.sin(PI * Math.min(1, f / 0.3));
      if (once(`st${Math.floor(u * 1.4)}`, 0)) stroke();
      return true;
    }
    if (state === 'skate') {
      // 쭉 저어 제자리에서 빙그르르 두 바퀴 (다리 끝으로 물 위에 동그라미) → 멈추며 뿌듯
      const r = seg(u, 0.2, 2.0);
      P.ry = PI * 4 * smooth(r);
      P.row = Math.sin(r * PI * 8);
      P.steer = 0.4 * Math.sin(r * PI);
      P.dim = 1 + 0.6 * Math.sin(r * PI);
      P.rz = -0.07 * Math.sin(r * PI); // 도는 쪽으로 살짝 기울기
      P.y = -0.002 * Math.sin(r * PI);
      for (let i = 0; i < 6; i++) if (once(`sk${i}`, 0.3 + i * 0.28)) { const p = C.at(core, 0, 0, 0); ripple(p.x, p.z, 0.04, 0.13, { life: 0.9, op: 0.45 }); }
      if (u > 1.9) { P.rz = 0.12 * softWob(u - 1.9, 4, 14); P.eyes = 'happy'; P.mouth = 'cat'; P.grab = 0.5 * Math.sin(seg(u, 1.95, 2.5) * PI); } // 멈추며 살랑 · 앞다리 번쩍
      return true;
    }
    if (state === 'attack') {
      // 뒤로 웅크림(노를 앞으로 모음) → 노를 확 밀어 쭉 미끄러져 박치기(0.47초에 닿음, 앞다리로 덥석) → 튕겨 돌아옴
      const crouch = smooth(seg(u, 0, 0.27));
      const go = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.7, 1.1));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.z = lerp(lerp(-0.01 * crouch, 0.07, go * go), 0, back);
      P.y = -0.006 * crouch * (1 - go);
      P.row = u < 0.27 ? -crouch : lerp(lerp(-1, 1, smooth(seg(u, 0.27, 0.36))), 0, back);
      P.rx = 0.08 * crouch * (1 - go) - 0.1 * Math.sin(go * PI);
      P.grab = smooth(seg(u, 0.3, 0.45)) * (1 - smooth(seg(u, 0.55, 0.8))); // 앞다리를 들어 덥석
      P.dim = 1 + 1.0 * go * (1 - back);
      if (once('push', 0.27)) stroke(1.2);
      if (once('bump', 0.47)) { spray(C.at(core, 0, 0.02, 0.05), 7, { sp: 0.3, up: 0.35 }); const p = C.at(core, 0, 0, 0.05); ripple(p.x, p.z, 0.01, 0.07); }
      if (u >= 0.47) { const w = wobble(u - 0.47, 8, 26) * smooth(seg(u, 0.47, 0.5)); P.sy = 1 - 0.15 * w; P.sxz = 1 + 0.08 * w; } // 부딪혀 찌부
      return true;
    }
    if (state === 'skill') {
      // 물 미끄럼: 낮게 웅크리며 노를 앞으로 모아 부들부들 힘 모으기 → 닿는 순간(1.0초) 노를 확 뒤로 밀어 쭉 미끄러져 나감 (물보라 · V 자 물결)
      // → 미끄러짐 끝에 앞으로 멈칫 → 천천히 저어 제자리로
      const HIT = 1.0;
      const crouch = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, HIT, HIT + 0.12)));
      const sh = smooth(seg(u, 0.3, 0.5)) * (u < HIT ? 1 : 0);
      const glide = seg(u, HIT, HIT + 0.45);
      const g = 1 - (1 - glide) * (1 - glide);
      const home = smooth(seg(u, HIT + 0.9, HIT + 1.5));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.splay = 0.3 * crouch;
      P.y = -0.006 * crouch;
      P.z = lerp(-0.006 * crouch + 0.16 * g, 0, home);
      P.rz = Math.sin(u * 50) * 0.03 * sh;
      P.x = Math.sin(u * 63) * 0.0012 * sh;
      P.row = u < HIT ? -crouch : lerp(lerp(-1, 1, smooth(seg(u, HIT, HIT + 0.1))), 0, smooth(seg(u, HIT + 0.4, HIT + 0.8)));
      if (home > 0 && home < 1) P.row = 0.5 * Math.sin(home * PI * 4);
      P.rx = 0.08 * crouch - 0.08 * Math.sin(glide * PI) + 0.12 * softWob(u - HIT - 0.45, 6, 16);
      P.grab = 0.6 * Math.sin(glide * PI);
      P.dim = 1 + 0.4 * crouch + 1.2 * Math.sin(PI * glide) * (1 - home);
      if (u < HIT && once(`pw${Math.floor(u * 6)}`, 0.3)) { const p = C.at(core, 0, 0, 0); ripple(p.x, p.z, 0.02, 0.06, { life: 0.5, op: 0.35 }); } // 힘 모으는 잔물결
      if (once('go', HIT)) { stroke(1.6); spray(C.at(core, 0, 0.004, -0.01), 10, { sp: 0.35, up: 0.4 }); }
      if (glide > 0 && glide < 1 && once(`wk${Math.floor(u * 14)}`, 0)) { // 지나가며 양옆으로 V 자 물결
        for (const L of legs) if (L.mid) { const p = footPos(L); ripple(p.x, p.z, 0.006, 0.035, { life: 0.6, op: 0.45 }); }
      }
      if (u > HIT + 0.9) { P.eyes = 'open'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'die') {
      // 번쩍 → 찌부 → 다리를 쫙 펴며 물 위에 납작 주저앉음 → 어질어질 → 펑 (긴 다리가 땅을 뚫지 않게 옆으로 쓰러지지 않음)
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const w = wobble(u, 6, 26); P.sy = 1 - 0.2 * w; P.sxz = 1 + 0.12 * w;
      const j = smooth(seg(u, 0.15, 0.6));
      P.splay = j;
      P.y = -0.013 * j;
      P.rz = 0.1 * j + 0.05 * softWob(u - 0.6, 3, 9);
      P.dim = 1 + 0.5 * j;
      P.fz = -0.6 * j;
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.mouth = 'wavy';
      P.blink = 1;
      if (once('flop', 0.6)) allRipple(0.03, 0.12);
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('puff', 1.4)) { C.poof(core, 0.04); hooks.dieFx(); }
      return true;
    }
    if (state === 'notice') {
      // 물을 꾹 눌렀다(물 자국 깊게) → 퐁 낮게 튀어 오름 (앞다리는 들어 올림) → 내려앉으며 물결 · 출렁 · 더듬이 쫑긋
      const press = smooth(seg(u, 0, 0.12)) * (1 - seg(u, 0.12, 0.18));
      const j = seg(u, 0.14, 0.42);
      const land = u - 0.42;
      P.y = -0.004 * press + Math.sin(j * PI) * 0.011 - 0.003 * softWob(land, 6, 22);
      P.sy = 1 - 0.1 * press + 0.06 * Math.sin(j * PI) - 0.06 * softWob(land, 6, 22);
      P.sxz = 1 + 0.05 * press;
      P.splay = 0.2 * press + 0.12 * softWob(land, 6, 22);
      P.grab = 0.5 * Math.sin(j * PI);
      P.dim = 1 + 0.7 * press + 0.5 * Math.max(0, softWob(land, 6, 22));
      const surprise = u < 0.12 ? 0 : u < 1.0 ? 1 : 1 - seg(u, 1.0, 1.3);
      P.eyeS = 1 + 0.3 * surprise;
      P.blink = 1;
      P.mouth = surprise > 0.5 ? 'o' : P.mouth;
      P.bang = u < 0.12 ? 0 : u < 1.0 ? outBack(seg(u, 0.12, 0.3)) : 1 - seg(u, 1.0, 1.3);
      P.perk = surprise;
      P.fz = -0.4 * surprise;
      if (once('press', 0.1)) allRipple(0.02, 0.07, 0.4);
      if (once('land', 0.42)) { allRipple(0.03, 0.11, 0.55); stroke(0.6); }
      return true;
    }
    if (state === 'angry') {
      // 웅크려 노를 앞으로 모았다가 → 가운뎃다리로 물을 탁탁 내리치며 부들부들 (내리칠 때마다 물방울 · 물결) → 몸은 살짝만 붉어짐
      const crouch = smooth(seg(u, 0, 0.14)) * (1 - seg(u, 0.14, 0.22));
      const puff = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1)));
      const slap = smooth(seg(u, 0.16, 0.24)) * (1 - smooth(seg(u, 0.8, 0.9)));
      const ph = Math.max(0, u - 0.16) * 9; // 1초에 아홉 번 내리침의 반
      P.sy = 1 - 0.1 * crouch + 0.05 * puff;
      P.sxz = 1 + 0.05 * crouch + 0.03 * puff;
      P.y = -0.003 * crouch - 0.0025 * Math.abs(Math.sin(ph * PI)) * slap;
      P.rz = Math.sin(u * 55) * 0.035 * slap;
      P.row = -0.6 * crouch + slap * (0.15 + 0.55 * Math.sin(ph * PI));
      P.splay = 0.15 * slap;
      P.dim = 1 + 0.5 * crouch + 0.8 * slap * Math.abs(Math.sin(ph * PI));
      P.eyes = 'angry';
      P.blink = 1;
      P.mouth = 'grit';
      P.anger = angerPulse(u - 0.14, t);
      P.red = 0.18 * puff;
      P.perk = puff;
      P.fz = -0.3 * puff + 0.2 * Math.sin(u * 30) * slap;
      const k = Math.floor(ph);
      if (slap > 0.5 && once(`sl${k}`, 0)) {
        for (const L of legs) if (L.mid) { const p = footPos(L); ripple(p.x, p.z, 0.005, 0.03, { life: 0.5, op: 0.5 }); spray(p, 2, { sp: 0.12, up: 0.3, r: 0.0016 }); }
      }
      return true;
    }
    if (state === 'hit') {
      // 번쩍 → 맞은 쪽 반대로 물 위를 쭉 밀려남 (몸이 물에 꾹 눌렸다가 출렁) → 다리 쫙 폈다 모음
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 26);
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.sy = 1 - 0.14 * w;
      P.sxz = 1 + 0.07 * w;
      const push = 1 - (1 - Math.min(1, u / 0.35)) ** 2; // 쭉 밀려났다가
      P.z = -0.03 * push * (1 - smooth(seg(u, 0.45, 0.9))); // 천천히 저어 제자리로
      P.y = -0.005 * Math.exp(-7 * u) * (u < 0.02 ? u / 0.02 : 1);
      P.rx = -0.14 * Math.exp(-6 * u) * Math.sin(Math.min(1, u / 0.06) * PI / 2) + 0.05 * softWob(u - 0.15, 5, 16);
      P.splay = 0.35 * Math.exp(-5 * u) * Math.min(1, u / 0.04);
      P.dim = 1 + 0.8 * Math.exp(-5 * u);
      if (u > 0.45 && u < 0.9) P.row = Math.sin(seg(u, 0.45, 0.9) * PI * 2) * 0.7;
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
      P.fz = -0.5 * Math.exp(-4 * u);
      if (once('slide', 0.25)) stroke(0.5);
      return true;
    }
    return false;
  };

  hooks.apply = (P, { dt = 0 }) => {
    updateWater(Math.min(0.05, dt));
    // 물 자국은 물 위에 있을 때만: 몸이 뛰어오르거나 크게 기울면 스르르 사라졌다가 내려앉으면 다시 생긴다
    const onWater = (1 - smooth(clamp01((P.y - 0.006) / 0.012))) * (1 - smooth(clamp01((Math.abs(P.rx) + Math.abs(P.rz) - 0.2) / 0.25)));
    const sc = Math.max(0.3, P.sy * P.show);
    const lift = (P.y + 0.0025) / sc; // 몸이 물에서 뜬 만큼 (엉덩이 기준 땅 높이를 구할 때)
    for (const L of legs) {
      // 엉덩이: 위에서 본 방향 (가운뎃다리는 노 젓기 · 뒷다리는 키)
      const yaw = L.ang + (L.mid ? 0.5 * P.row : 0) + (L.rear ? P.steer : 0) + (L.front ? -0.25 * P.grab : 0);
      L.hip.rotation.y = L.s * yaw;
      // 두 마디 맞추기: 엉덩이에서 앞으로 d, 아래로 h 인 물 위 자리에 정강이 끝을 둔다
      const h = Math.max(0.003, H + lift - (L.front ? 0.0 : 0)), d = L.d * (1 + 0.35 * P.splay) + (L.mid ? 0.004 * P.row : 0);
      let pf, pt;
      if (L.front && P.grab > 0.01) { // 앞다리는 들어 올려 앞으로 내밈 (먹이를 덥석)
        pf = lerp(0, 0.9, P.grab); pt = lerp(0, -0.2, P.grab);
      }
      const dist = Math.hypot(d, h), tgt = -Math.atan2(h, d);
      const cosA = clamp01(((L.a * L.a + dist * dist - L.b * L.b) / (2 * L.a * dist) + 1) / 2) * 2 - 1;
      const kneeUp = tgt + Math.acos(cosA) * (1 - 0.6 * P.splay); // 무릎을 위로 (주저앉으면 무릎이 낮아짐)
      const kx = Math.cos(kneeUp) * L.a, ky = Math.sin(kneeUp) * L.a;
      const tibA = Math.atan2(-h - ky, d - kx);
      const fp = L.front && P.grab > 0.01 ? lerp(kneeUp, pf, P.grab) : kneeUp;
      const tp = L.front && P.grab > 0.01 ? lerp(tibA, pt, P.grab) : tibA;
      L.fem.rotation.x = -fp;
      L.knee.rotation.x = -(tp - fp);
      L.ank.rotation.x = tp; // 발목은 물과 나란히
      // 물 자국: 발목이 물 위에 눕는 자리 (정강이 끝 + 발목 반)
      const ex = Math.cos(fp) * L.a + Math.cos(tp) * L.b;
      L.dimple.position.set(0, -(H + lift) + 0.0004, ex + L.c * 0.5);
      const show = (L.front ? 1 - P.grab : 1) * onWater;
      L.dimple.scale.set(Math.max(0.0001, 0.0042 * P.dim * show), 1, Math.max(0.0001, (L.c * 0.62 + 0.002) * (0.8 + 0.2 * P.dim) * show));
      if (L.front) L.dimple.scale.set(Math.max(0.0001, 0.003 * P.dim * show), 1, Math.max(0.0001, 0.004 * P.dim * show));
    }
    feelers.forEach((segs, i) => { segs[0].rotation.x = -0.8 - P.fz * (i ? 1 : 0.8) - 0.3 * P.perk; });
    for (const e of eyes) e.scale.setScalar(1 + 0.12 * P.perk);
  };

  return C.api;
}
