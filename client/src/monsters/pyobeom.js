// 형광펜 눈표범: 눈꽃 설산 눈보라 봉우리(Lv58)의 날렵한 눈표범. 옅은 회백색 털에 점무늬가 형광펜 자국이다
// (형광 노랑·분홍·연두의 둥글납작한 얼룩과 짧은 줄이 섞여 있다)
// 굵고 긴 꼬리는 형광펜 자루: 끝에 검은 띠가 둘리고, 그 뒤로 비스듬히 잘린 형광 노랑 펜촉이 달렸다
// 둥근 귀(끝은 짙은 회색) · 옅은 하늘색 눈 · 넓적한 흰 발. 눈밭이 밝아서 몸·머리 테두리를 조금 굵게 했다
// 특기: 앞발을 뻗고 엉덩이를 들어 기지개 (꼬리 살랑) · 공격: 앞발 할퀴기 (0.47초에 닿음)
// 스킬 '밑줄 쫙': 0~1.0초 낮게 웅크리고 꼬리 펜촉으로 땅에 줄을 긋듯 크게 휘두름 → 1.0~1.5초 쭉 뻗어 달려드는 자세 → 1.5~2.7초 엎드려 헉헉
//   실제로 앞으로 옮기는 것(도중에 방향이 한 번 꺾임)은 바깥 코드가 한다
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, lerp, clamp01, loft, furGeo } from './forestkit.js';
import { canvasTexture } from '../villager/textures.js';

export const PYOBEOM_MOTIONS = {
  walk: { label: '걷기 (사뿐사뿐)', loop: true },
  stretch: { label: '기지개 쭉', dur: 2.6 },
  attack: { label: '공격 (앞발 할퀴기)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (밑줄 쫙: 1.0초에 덮침 · 1.5초부터 헉헉)', dur: 2.7 }, // 0~1.0초 예고, 1.0~1.5초 달려드는 자세, 그 뒤 엎드려 헉헉
};

const TOP = 0.09; // 머리 꼭대기 높이 (귀 끝쯤)
const GO = 1.0; // 스킬: 달려드는 순간
const LAND = 1.5; // 스킬: 달려들기가 끝나고 엎드리는 때
const K = {
  body: '#e2e6ea', light: '#fbfcfd', shade: '#c3cad3', dark: '#4a4f5a', ink: '#26262e', nose: '#3a2a2e', ear: '#f2b6b0', tongue: '#f08a9a',
  yellow: '#f5f03a', pink: '#ff7ab8', green: '#8ff05a', eye: '#a9defc',
};
const BY = 0.042; // 서 있을 때 몸통 가운데 높이 (등 꼭대기는 0.06 쯤)
const JY = -0.004; // 다리 뿌리 높이 (몸통 가운데 기준)
const LEGL = 0.0325, PAWH = 0.0058; // 다리 뿌리에서 발목까지 길이 · 발목에서 발바닥까지
const SEG = 0.02; // 꼬리 마디 길이
const ss = THREE.MathUtils.smoothstep; // ss(값, 시작, 끝)
// 몸통 단면 (몸통 가운데 기준, 엉덩이 끝 → 목). 엉덩이와 가슴이 도톰하고 허리는 살짝 잘록
const ST = [
  { z: -0.058, w: 0.006, ht: 0.006, hb: 0.006, y: 0.002 },
  { z: -0.05, w: 0.0165, ht: 0.015, hb: 0.014, y: 0.001 },
  { z: -0.034, w: 0.0205, ht: 0.018, hb: 0.016, y: 0.001 },
  { z: -0.008, w: 0.018, ht: 0.016, hb: 0.014, y: 0 },
  { z: 0.022, w: 0.0205, ht: 0.018, hb: 0.017, y: 0 },
  { z: 0.042, w: 0.017, ht: 0.016, hb: 0.014, y: 0.003 },
  { z: 0.052, w: 0.008, ht: 0.008, hb: 0.007, y: 0.006 },
];
const SUB = 6, RS = 32, RN = (ST.length - 1) * SUB + 1; // 몸통: 단면 사이 나눔 · 둘레 칸 수 · 고리 수
// 몸통의 형광펜 자국: [길이 자리(0 엉덩이 ~ 1 목), 둘레 자리(0 오른 옆 · 0.25 등 · 0.5 왼 옆), 색(0 노랑 1 분홍 2 연두), 모양(0 얼룩 1 짧은 줄), 돌림]
const SPOTS = [
  [0.22, 0.25, 0, 0, 0.3], [0.24, 0.1, 1, 1, 0.6], [0.24, 0.4, 2, 0, -0.4], [0.27, 0.0, 2, 0, 0.2], [0.27, 0.5, 0, 1, -0.7],
  [0.33, 0.19, 1, 0, 0.9], [0.34, 0.32, 0, 1, 0.5], [0.36, 0.06, 0, 0, -0.3], [0.36, 0.45, 1, 0, 0.4],
  [0.42, 0.26, 2, 1, -0.5], [0.44, 0.13, 1, 0, 0.2], [0.44, 0.39, 2, 0, 0.8], [0.46, 0.99, 1, 1, 0.9], [0.46, 0.51, 2, 1, -0.9],
  [0.52, 0.21, 0, 0, 0.1], [0.53, 0.33, 1, 1, 0.7], [0.55, 0.08, 2, 0, -0.6], [0.55, 0.44, 0, 0, 0.5],
  [0.61, 0.27, 1, 0, -0.2], [0.62, 0.15, 0, 1, 0.4], [0.63, 0.38, 2, 1, -0.8], [0.65, 0.02, 0, 0, 0.6], [0.65, 0.48, 1, 0, 0.3],
  [0.7, 0.24, 2, 0, 0.5],
];

// 옅은 하늘색 눈동자 (까만 눈 그림 뒤에 깔아 둘레가 하늘색으로 보이게)
const irisTex = () => canvasTexture('pyobeomIris', 64, 64, (g, w, h) => {
  g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, PI * 2);
  g.fillStyle = K.eye; g.fill();
  g.lineWidth = 4; g.strokeStyle = 'rgba(40,60,90,0.75)'; g.stroke();
});

export function createPyobeom({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '형광펜 눈표범', motions: PYOBEOM_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.001 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const FUR = mat(K.body, 0.9), LIGHT = mat(K.light, 0.95), INNER = mat(K.ear, 0.9), NOSE = mat(K.nose, 0.3), INK = mat(K.ink, 0.5), TONGUE = mat(K.tongue, 0.5);
  const PEN = [mat(K.yellow, 0.55), mat(K.pink, 0.55), mat(K.green, 0.55)]; // 형광펜 세 색
  const SNOW = mat('#ffffff', 1);
  const cB = new THREE.Color(K.body), cL = new THREE.Color(K.light), cS = new THREE.Color(K.shade), cD = new THREE.Color(K.dark);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 자리마다 색을 칠한 모양
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  // 여러 모양을 한 덩이로 (형광펜 자국을 색마다 하나로 묶는다)
  const merge = (list) => {
    const pos = [], nor = [], idx = [];
    let base = 0;
    for (const g of list) {
      for (const v of g.attributes.position.array) pos.push(v);
      for (const v of g.attributes.normal.array) nor.push(v);
      for (const i of g.index.array) idx.push(i + base);
      base += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setIndex(idx);
    return out;
  };
  // 형광펜 자국 붙이기: items = [{ p 겉면 자리, n 겉면 방향, color 0~2, kind 0 얼룩 / 1 짧은 줄, rot 돌림, k 크기 }]
  // 겉면에 반쯤 묻힌 납작한 덩이라서 몸 모양을 따라 붙어 보인다. 줄의 긴 쪽은 along(기본: 앞뒤) 방향
  const Z_AXIS = new THREE.Vector3(0, 0, 1), Y_AXIS = new THREE.Vector3(0, 1, 0);
  const marks = (parent, items, along = Z_AXIS) => {
    const by = [[], [], []], M = new THREE.Matrix4();
    for (const { p, n, color, kind, rot = 0, k = 1 } of items) {
      const zt = along.clone().addScaledVector(n, -along.dot(n));
      if (zt.lengthSq() < 1e-6) zt.copy(Y_AXIS).addScaledVector(n, -n.y);
      zt.normalize();
      const xt = new THREE.Vector3().crossVectors(n, zt);
      const g = sph(1, 12, 8);
      if (kind) g.scale(0.0024 * k, 0.0016, 0.0074 * k); else g.scale(0.0062 * k, 0.0016, 0.0046 * k);
      by[color].push(g.rotateY(rot).applyMatrix4(M.makeBasis(xt, n, zt).setPosition(p)));
    }
    by.forEach((list, i) => {
      if (!list.length) return;
      const m = add(merge(list), PEN[i], parent, '형광펜 자국', 0);
      m.userData.noOutline = true;
      m.castShadow = false;
    });
  };

  // ── 몸통 (숙이고 들림): 매끈한 한 덩어리. 등은 살짝 짙게, 배는 희게 ──
  const trunk = new THREE.Group();
  trunk.name = '몸통';
  core.add(trunk);
  const bodyGeo = loft(ST, (c, sy) => c.copy(cB).lerp(cS, 0.5 * ss(sy, 0.55, 1)).lerp(cL, 1 - ss(sy, -0.75, -0.25)), { sub: SUB, seg: RS });
  add(bodyGeo, PAINT, trunk, '몸', 0.0024);
  {
    const P = bodyGeo.attributes.position, Nn = bodyGeo.attributes.normal;
    marks(trunk, SPOTS.map(([zf, af, color, kind, rot]) => {
      const v = Math.round(zf * (RN - 1)) * RS + (Math.round(af * RS) % RS);
      const p = new THREE.Vector3().fromBufferAttribute(P, v), n = new THREE.Vector3().fromBufferAttribute(Nn, v).normalize();
      if (n.x * p.x + n.y * p.y < 0) n.negate(); // 늘 바깥쪽을 보게
      return { p, n, color, kind, rot };
    }));
  }

  // ── 다리 넷: 굵직한 다리에 넓적한 흰 발. 뿌리는 몸통 속에 숨고, 몸이 낮아지면 앞으로 접혀 발바닥이 늘 땅에 닿는다 (apply) ──
  const legGeo = paint(new THREE.CapsuleGeometry(0.0072, 0.024, 4, 12).translate(0, -0.016, 0), (c, x, y) => c.copy(cB).lerp(cL, ss(-y, 0.02, 0.031)));
  const pawGeo = sph(1, 16, 12).scale(0.0105, 0.0058, 0.0125).translate(0, 0, 0.003);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([side, f]) => {
    const g = new THREE.Group();
    core.add(g);
    add(legGeo, PAINT, g, '다리', 0.0018);
    const paw = new THREE.Group(); // 다리가 기울어도 발바닥은 땅과 나란히
    paw.position.y = -LEGL;
    g.add(paw);
    add(pawGeo, LIGHT, paw, '발', 0.002);
    return { g, paw, side, front: f > 0, x: side * (f > 0 ? 0.0155 : 0.016), z: f > 0 ? 0.03 : -0.034 };
  });

  // ── 머리: 넓적하고 둥근 얼굴 · 흰 주둥이 · 짙은 코 · 끝이 짙은 둥근 귀 · 옅은 하늘색 눈 ──
  const head = new THREE.Group();
  head.position.set(0, 0.012, 0.047);
  trunk.add(head);
  const HEAD = { parent: head, c: [0, 0.006, 0.008], r: [0.026, 0.0225, 0.024] };
  add(paint(sph(1, 36, 26).scale(...HEAD.r), (c, x, y, z) => c.copy(cB).lerp(cS, 0.45 * ss(y, 0.012, 0.022)).lerp(cL, ss(-y, 0.002, 0.014) * ss(z, -0.004, 0.01))).translate(...HEAD.c),
    PAINT, head, '머리', 0.0024); // 정수리는 살짝 짙게, 볼 아래와 턱은 희게
  const MUZ = { parent: head, c: [0, -0.0015, 0.0275], r: [0.012, 0.009, 0.011] };
  add(sph(1, 20, 14).scale(...MUZ.r).translate(...MUZ.c), LIGHT, head, '주둥이', 0.0014);
  const nose = add(sph(1, 14, 10).scale(0.0042, 0.0032, 0.003), NOSE, head, '코', 0);
  nose.userData.noRed = true;
  nose.position.set(0, 0.0034, 0.0372);
  const EYE = { eye: 0.02, gap: 0.0145, y: 0.0115 };
  const irises = [-1, 1].map((s) => { // 하늘색 눈동자: 눈 그림보다 겉면에 더 가깝게 붙여 그 뒤에 깔린다
    const m = add(new THREE.PlaneGeometry(0.0118, 0.0118), new THREE.MeshStandardMaterial({ map: irisTex(), transparent: true, depthWrite: false,
      roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }), head, '눈동자');
    const { p, n } = C.onShape(HEAD, s * EYE.gap, EYE.y, 0.0003);
    m.position.copy(p);
    m.quaternion.setFromUnitVectors(Z_AXIS, n);
    m.castShadow = false;
    m.renderOrder = 0.5;
    return m;
  });
  C.makeFace(HEAD, { ...EYE, mouthShape: MUZ, mouthY: -0.0045, mouthW: 0.0095, blush: [0.0205, 0.003, 0.0105] });
  marks(head, [[0, 0.0238, 0, 0], [-0.0115, 0.0222, 1, 0], [0.0115, 0.0222, 2, 0]].map(([x, y, color, kind]) => ({ ...C.onShape(HEAD, x, y, 0), color, kind, k: 0.72, rot: x * 40 })), Y_AXIS); // 이마의 작은 자국 셋
  const earGeo = paint(sph(1, 20, 14).scale(0.0088, 0.0088, 0.0038), (c, x, y) => c.copy(cB).lerp(cD, ss(y, 0.002, 0.0065))); // 귀 끝은 짙은 회색
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0178, 0.0262, 0.004);
    head.add(g);
    const e = new THREE.Group();
    e.rotation.set(0.05, s * 0.3, -s * 0.45);
    g.add(e);
    add(earGeo, PAINT, e, '귀', 0.0018);
    add(sph(1, 14, 10).scale(0.0052, 0.0052, 0.0018).translate(0, -0.0012, 0.0028), INNER, e, '귀속', 0);
    return { g, s };
  });
  const tongue = add(sph(1, 12, 8).scale(0.0034, 0.0013, 0.0052), TONGUE, head, '혀', 0.001); // 헉헉댈 때만 내민다
  tongue.rotation.x = 0.5;
  tongue.visible = false;
  tongue.userData.noBatch = true;
  const clawAt = new THREE.Object3D(); // 할퀴는 자리 (머리 앞 아래)
  clawAt.position.set(0.008, -0.02, 0.04);
  head.add(clawAt);

  // ── 꼬리: 형광펜 자루처럼 굵고 긴 꼬리 (마디 넷이 이어져 휜다). 끝 마디에 검은 띠, 그 뒤로 비스듬히 잘린 형광 노랑 펜촉 ──
  const tailG = new THREE.Group();
  tailG.position.set(0, 0.006, -0.052);
  trunk.add(tailG);
  const TR = 0.0088; // 꼬리 굵기 (반지름)
  const capZ = (len) => new THREE.CapsuleGeometry(TR, len, 4, 14).rotateX(PI / 2).translate(0, 0, -len / 2);
  const joints = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ'; // 먼저 위아래로 기울인 뒤 옆으로 돌림 (옆으로 휘둘러도 펜촉 높이가 그대로라 땅에 줄을 긋는 것처럼 보인다)
    if (i) g.position.z = -SEG;
    (i ? joints[i - 1] : tailG).add(g);
    joints.push(g);
    add(capZ(i < 3 ? SEG : 0.012), FUR, g, '꼬리', 0.002);
    if (i < 3) { // 꼬리 위의 형광펜 줄: 꼬리를 가로질러
      const b = [0.35, -0.5, 0.2][i];
      marks(g, [{ p: new THREE.Vector3(Math.sin(b) * TR, Math.cos(b) * TR, -SEG / 2), n: new THREE.Vector3(Math.sin(b), Math.cos(b), 0), color: [1, 2, 0][i], kind: 1, rot: PI / 2 + 0.25, k: 0.85 }]);
    }
  }
  const tipG = joints[3];
  add(new THREE.CylinderGeometry(0.0097, 0.0097, 0.011, 18).rotateX(PI / 2).translate(0, 0, -0.0165), INK, tipG, '펜 검은 띠', 0.0016);
  {
    // 펜촉: 끝으로 갈수록 가늘고, 끝면이 비스듬히 잘려 아랫날이 더 길다
    const g = new THREE.CylinderGeometry(0.0056, 0.0079, 0.016, 16, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) - (p.getZ(i) / 0.0056) * 0.004);
    g.computeVertexNormals();
    add(g.rotateX(-PI / 2).translate(0, 0, -0.029), PEN[0], tipG, '펜촉', 0.0016);
  }
  const nibAt = new THREE.Object3D(); // 펜촉 끝 (줄 긋는 자리)
  nibAt.position.set(0, -0.004, -0.04);
  tipG.add(nibAt);

  hooks.lie = 0.024;
  hooks.back = 0.04;
  hooks.topY = 0.095;
  hooks.bangX = 0;
  hooks.markZ = 0.055;
  hooks.angerX = -0.04;
  hooks.sweatAt = [0.03, 0.078, 0.07];
  hooks.dust = 'snow';
  hooks.breath = 2.6;
  const fur = furGeo(0.0078);
  const flake = new THREE.IcosahedronGeometry(0.0046, 0); // 눈 알갱이
  const fleck = sph(1, 8, 6).scale(0.0042, 0.0016, 0.0042); // 형광펜 잉크 조각
  hooks.hitFx = () => C.chips(fur, [FUR, LIGHT, FUR], core, 0.045, 5);
  hooks.dieFx = () => { C.chips(fur, [FUR, LIGHT], core, 0.045, 6); C.chips(fleck, PEN, core, 0.05, 6, 0.3, false); };
  // 눈 한 줌: obj 의 (y, z) 자리에서 dir 쪽(1 바라보는 쪽 · -1 그 반대)으로 부채꼴
  const snow = (obj, y, z, dir, n, speed) => {
    const at = C.at(obj, 0, y, z), f = C.forward();
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.2, s = Math.sin(a), c = Math.cos(a) * dir;
      C.fall(flake, SNOW, at.clone(), new THREE.Vector3(f.x * c + f.z * s, 0, f.z * c - f.x * s).multiplyScalar(speed * (0.6 + Math.random() * 0.6)).setY(0.2 + Math.random() * 0.3), { outline: false, life: 0.8 });
    }
  };
  // 펜촉이 땅을 긋는 자리에서 형광 노랑 잉크가 톡
  const ink = () => C.fall(fleck, PEN[0], C.at(nibAt, 0, 0, 0), new THREE.Vector3((Math.random() - 0.5) * 0.12, 0.1 + Math.random() * 0.1, (Math.random() - 0.5) * 0.12), { outline: false, life: 0.6, spin: 6 });

  // P 에 더하는 것: pitch 몸통 숙임 (+ 는 앞이 낮아짐) · by 몸통 높이 · hx·hy·hz 머리 (끄덕·돌림·갸웃) · step 걸음 박자 · gait 걷는 정도
  //   ffree·hfree 앞·뒷다리를 땅에서 뗌 (0 이면 발바닥이 땅을 따라감) · fa·ha 뗀 다리의 각 (- 는 앞으로) · fk·hk 다리 더 젖힘 · paw 오른 앞발만 더
  //   tx 꼬리 밑동 들기 (- 는 처짐) · tc 마디마다 위로 말림 · tw 꼬리 옆으로 휘두름 · tip 꼬리 끝만 살랑 · earBack 귀 젖힘 · pant 헉헉 (혀)
  let ph = 0;
  const G = C.walker(0.105);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { pitch: 0, by: 0, hx: 0, hy: 0, hz: 0, step: ph, gait: 0, ffree: 0, hfree: 0, fa: -0.3, ha: 0.3, fk: 0, hk: 0, paw: 0,
      tx: -0.45, tc: 0.3, tw: 0.18 * Math.sin(t * 1.7), tip: 0.12 * Math.sin(t * 2.6 + 1), earBack: 0, pant: 0 });
    if (state === 'idle') { // 꼬리를 느긋하게 흔들며 가끔 귀를 쫑긋, 두리번, 갸웃
      const c = t % 6.4;
      P.earBack = 0.6 * Math.sin(PI * seg(c, 0.6, 0.85));
      P.hy = 0.4 * Math.sin(PI * 2 * seg(c, 2.5, 4.6));
      P.hz = 0.15 * Math.sin(PI * seg(c, 4.9, 5.8));
      return false;
    }
    if (state === 'walk') { // 사뿐사뿐: 엇갈린 두 발씩 번갈아 내딛고, 꼬리는 균형을 잡으며 좌우로
      ph += dt * 3.6 * G.rate;
      const a = G.amp, s = Math.sin(ph * PI);
      P.step = ph;
      P.gait = a;
      P.y = 0.0015 * Math.abs(s) * a;
      P.ry = 0.04 * s * a;
      P.hy = -0.04 * s * a;
      P.hx = 0.03 * Math.sin(ph * PI * 2);
      P.tx = -0.35;
      P.tw = 0.28 * Math.sin(ph * PI - 0.8) * a;
      P.tip = 0.15 * Math.sin(ph * PI - 2);
      return true;
    }
    if (state === 'stretch') { // 앞발을 쭉 뻗고 가슴을 낮추며 엉덩이를 듦, 하품, 꼬리는 높이 들어 살랑 → 일어나서 방긋
      const down = smooth(seg(u, 0.15, 0.7)) * (1 - smooth(seg(u, 1.75, 2.2)));
      P.pitch = 0.5 * down;
      P.by = -0.009 * down;
      P.z = -0.008 * down;
      P.hx = 0.12 * down;
      P.tx = -0.45 + 0.35 * down;
      P.tw = lerp(P.tw, 0.5 * Math.sin(u * 7), down);
      P.tip = lerp(P.tip, 0.3 * Math.sin(u * 7 - 1), down);
      P.earBack = 0.4 * down;
      P.blink = 1;
      if (down > 0.4) P.eyes = 'closed';
      if (u > 0.75 && u < 1.5) P.mouth = 'o'; // 하품
      if (u > 2.2) { P.eyes = 'happy'; P.mouth = 'cat'; }
      P.sy *= 1 - 0.05 * bounce(u - 2.2, 6, 18);
      return true;
    }
    if (state === 'attack') { // 앞몸을 들고 오른 앞발을 치켜듦 → 앞으로 덮치며 할큄 (0.47초) → 물러남
      const wind = smooth(seg(u, 0, 0.28)) * (1 - seg(u, 0.3, 0.44)), hit = smooth(seg(u, 0.36, 0.47)) * (1 - smooth(seg(u, 0.62, 1.0)));
      P.pitch = -0.38 * wind + 0.12 * hit;
      P.by = 0.008 * wind - 0.003 * hit;
      P.z = -0.01 * wind + 0.038 * hit;
      P.y = 0.006 * Math.sin(PI * seg(u, 0.3, 0.5));
      P.ffree = wind;
      P.fa = -0.35;
      P.paw = -1.3 * wind + 0.3 * hit;
      P.hx = -0.1 * wind + 0.12 * hit;
      P.tx = -0.45 + 0.35 * (wind + hit);
      P.earBack = wind + hit;
      P.eyes = 'angry';
      P.mouth = u > 0.4 && u < 0.75 ? 'grit' : 'frown';
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      if (once('claw', 0.47)) { C.chips(flake, [SNOW], clawAt, 0, 3, 0.14, false); C.chips(fleck, PEN, clawAt, 0, 2, 0.14, false); }
      return true;
    }
    if (state === 'skill') {
      // 밑줄 쫙: 낮게 웅크려 엉덩이를 씰룩이며 꼬리 펜촉으로 땅에 줄을 긋듯 크게 휘두름 (0~1.0초)
      //   → 네 다리를 앞뒤로 쭉 뻗고 달려드는 자세 (1.0~1.5초) → 배를 깔고 엎드려 혀를 내밀고 헉헉 (1.5~2.7초, 끝에 일어남)
      const crouch = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, GO - 0.05, GO + 0.06)));
      const leap = smooth(seg(u, GO - 0.03, GO + 0.08)) * (1 - smooth(seg(u, LAND - 0.08, LAND + 0.06)));
      const lie = smooth(seg(u, LAND - 0.04, LAND + 0.12)) * (1 - smooth(seg(u, 2.35, 2.65)));
      const pant = smooth(seg(u, LAND + 0.08, LAND + 0.2)) * (1 - smooth(seg(u, 2.3, 2.45)));
      const sweep = smooth(seg(u, 0.15, 0.35)) * crouch;
      P.by = -0.016 * crouch - 0.005 * leap - 0.024 * lie;
      P.pitch = 0.1 * crouch - 0.08 * leap;
      P.y = 0.008 * Math.sin(PI * seg(u, GO, LAND));
      P.ry = Math.sin(u * 24) * 0.05 * crouch * seg(u, 0.45, 0.7); // 엉덩이 씰룩
      P.ffree = P.hfree = leap;
      P.fa = -1.3;
      P.ha = 1.25;
      P.tx = -0.45 - 0.11 * crouch + 0.5 * leap + 0.2 * lie; // 웅크릴 때는 펜촉이 땅에 닿게 내리고, 달려들 때는 뒤로 곧게
      P.tc = 0.3 - 0.22 * crouch - 0.28 * leap - 0.25 * lie;
      P.tw = 0.95 * Math.sin(u * 15) * sweep + 0.1 * Math.sin(u * 3) * lie;
      P.tip = 0.1 * Math.sin(u * 15 - 1) * sweep;
      P.hx = 0.1 * crouch - 0.15 * leap + 0.08 * Math.sin(u * 17) * pant;
      P.earBack = 0.5 * crouch + leap;
      P.pant = pant;
      P.sweat = pant > 0.5;
      P.sy *= (1 + 0.04 * Math.sin(u * 17) * pant) * (1 - 0.1 * bounce(u - LAND, 8, 22));
      P.blink = 1;
      if (u < LAND - 0.04) { P.eyes = 'angry'; P.mouth = u < GO ? 'frown' : 'grit'; } else if (pant > 0.3) { P.eyes = 'closed'; P.mouth = 'o'; }
      if (sweep > 0.8 && once(`ink${Math.floor(u / 0.09)}`, 0)) ink();
      if (once('go', GO)) { snow(core, 0.004, -0.03, -1, 8, 0.4); C.dust(core, 0, 5); }
      if (leap > 0.5 && once(`run${Math.floor(u / 0.07)}`, 0)) snow(core, 0.004, -0.03, -1, 1, 0.22);
      if (once('land', LAND)) { C.dust(core, 0, 6); snow(core, 0.004, 0.05, 1, 4, 0.2); }
      return true;
    }
    if (state === 'notice') { P.tx = -0.1; P.tip = 0.3 * Math.sin(u * 14); } // 꼬리를 번쩍
    if (state === 'angry') { // 몸을 낮추고 귀를 젖힌 채 꼬리를 탁탁
      const k = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1)));
      P.pitch = 0.1 * k;
      P.by = -0.004 * k;
      P.earBack = k;
      P.tw = lerp(P.tw, 0.7 * Math.sin(u * 28), k);
      P.tx = -0.45 + 0.2 * k;
    }
    if (state === 'hit') P.earBack = Math.exp(-4 * u);
    return false;
  };

  const TW = [0.5, 0.3, 0.3, 0.3]; // 꼬리 마디마다 옆으로 도는 몫
  hooks.apply = (P) => {
    // 몸통: 가운데를 축으로 숙이거나 듦
    const p = P.pitch, sp = Math.sin(p), cp = Math.cos(p), ty = BY + P.by;
    trunk.position.set(0, ty, 0);
    trunk.rotation.x = p;
    // 다리: 뿌리는 몸통을 따라가고, 땅에 닿은 발은 뿌리 높이에 맞춰 앞으로 접힌다 (몸이 낮으면 많이 접혀 앞으로 뻗음). 발바닥은 늘 땅 높이에 맞춤
    for (const L of legs) {
      const free = Math.max(L.front ? P.ffree : P.hfree, P.limp);
      const jy = ty + JY * cp - L.z * sp, jz = JY * sp + L.z * cp;
      const auto = -Math.acos(clamp01((jy - PAWH) / LEGL));
      const w = P.step * PI + (L.front === (L.side < 0) ? 0 : PI); // 엇갈린 두 발이 같은 박자
      const loose = lerp(L.front ? P.fa : P.ha, L.front ? -0.5 : 0.5, P.limp);
      const a = lerp(auto, loose, free) + 0.45 * Math.sin(w) * P.gait + (L.front ? P.fk + (L.side > 0 ? P.paw : 0) : P.hk);
      const sole = jy - LEGL * Math.cos(a) - PAWH; // 이대로 두면 발바닥이 땅에서 뜨는 높이
      L.g.position.set(L.x, jy - Math.max(-0.012, Math.min(0.012, sole)) * (1 - free) + Math.max(0, -Math.cos(w)) * 0.005 * P.gait, jz);
      L.g.rotation.set(a, 0, -L.side * 0.3 * P.limp);
      L.paw.rotation.x = -a * (1 - 0.75 * free);
    }
    // 머리: 몸통이 숙여져도 얼굴은 거의 앞을 봄
    head.rotation.set(P.hx - 0.85 * p, P.hy, P.hz - 0.2 * P.limp);
    for (const { g, s } of ears) g.rotation.set(-0.25 * P.perk + 0.5 * P.earBack, 0, -s * (0.4 * P.limp + 0.3 * P.earBack));
    const open = P.eyes === 'open' && P.blink >= 0.5; // 눈을 뜨고 있을 때만 하늘색 눈동자가 보임
    for (const m of irises) { m.visible = open; m.scale.setScalar(P.eyeS > 1.15 ? 1.25 : 1); }
    tongue.visible = P.pant > 0.5;
    tongue.position.set(0, -0.0088 - 0.0006 * Math.sin(P.pant * 40), 0.0345);
    hooks.sweatAt[1] = 0.078 + P.by;
    // 꼬리: 밑동에서 들고 내리고, 마디마다 조금씩 말리며 옆으로 휨
    joints.forEach((g, i) => {
      g.rotation.x = (i ? P.tc : P.tx) - (i ? 0.1 : 0.15) * P.limp;
      g.rotation.y = P.tw * TW[i] + (i >= 2 ? P.tip : 0);
    });
  };
  return C.api;
}
