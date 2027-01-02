// 개굴이: 깊은 숲 이끼 골짜기(Lv24~)에 사는 참개구리. 앉은 개구리처럼 엉덩이는 낮고 머리 쪽이 들린 한 덩어리 몸 (forestkit loft)
// 등 진초록 → 옆 연두 → 배 크림 · 등줄기 돌기 두 줄 · 짙은 얼룩 · 눈 뒤 갈색 고막 · 콧구멍
// 머리 위로 툭 튀어나온 눈알 둘 · 넓적한 입 · 턱 밑 목주머니 · 옆구리에 크게 접힌 뒷다리(허벅지 줄무늬 · 물갈퀴 발가락 다섯) · 앞발 손가락 넷
// 걸을 때 폴짝폴짝. 특기: 목주머니를 볼록볼록 개굴개굴 · 공격: 웅크렸다가 폴짝 뛰어 덮침 (0.47초에 닿음) · 스킬: 쭉 혓바닥 (0.9초)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, wobble, lerp, bounce, loft, at } from './forestkit.js';

export const GAEGURI_MOTIONS = {
  walk: { label: '걷기 (폴짝)', loop: true },
  croak: { label: '개굴개굴', dur: 2.4 },
  attack: { label: '공격 (폴짝 덮치기)', dur: 1.4 },
  skill: { label: '스킬 (쭉 혓바닥)', dur: 1.7 }, // 0.9초에 혀가 나감 (monskill.js SKILL_HIT)
};

const TOP = 0.08;
// 앉은 참개구리 몸: 엉덩이는 땅에 낮게, 어깨·머리 쪽은 들리고 넓적한 머리가 주둥이로 둥글게 모임 (뒤 → 앞)
const BODY = [
  { z: -0.05, w: 0.012, ht: 0.007, hb: 0.006, y: 0.014 },
  { z: -0.04, w: 0.029, ht: 0.016, hb: 0.013, y: 0.02 },
  { z: -0.022, w: 0.04, ht: 0.023, hb: 0.022, y: 0.029 },
  { z: -0.002, w: 0.045, ht: 0.024, hb: 0.028, y: 0.035 },
  { z: 0.017, w: 0.044, ht: 0.021, hb: 0.027, y: 0.039 },
  { z: 0.033, w: 0.037, ht: 0.015, hb: 0.02, y: 0.04 },
  { z: 0.045, w: 0.025, ht: 0.0095, hb: 0.013, y: 0.039 },
  { z: 0.052, w: 0.01, ht: 0.004, hb: 0.005, y: 0.038 },
];
// 몸 겉면의 한 점: z 자리 단면에서 a 각도 (0 = 오른 옆 · π/2 = 꼭대기) · 바깥 방향도 함께
const surf = (z, a, n = 2.6) => {
  const r = at(BODY, z), ca = Math.cos(a), sa = Math.sin(a);
  const ex = Math.sign(ca) * Math.abs(ca) ** (2 / n), ey = Math.sign(sa) * Math.abs(sa) ** (2 / n);
  const h = ey > 0 ? r.ht : r.hb;
  return { p: new THREE.Vector3(r.w * ex, r.y + h * ey, z), nrm: new THREE.Vector3(ex / r.w, ey / h, 0).normalize() };
};
// 얼굴 그림을 붙일 머리 겉면 (주둥이 앞쪽을 감싸는 둥근 꼴)
const HEAD = { c: [0, 0.036, 0.016], r: [0.044, 0.025, 0.037] };

export function createGaeguri({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '개굴이', motions: GAEGURI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const GREEN = mat('#6fb84a', 0.55);
  const DARK = mat('#4e9437', 0.6);
  const SPOT = mat('#3f7a2c', 0.65);
  const RIDGE = mat('#a6d264', 0.55); // 등줄기 돌기 (둘레보다 조금만 밝게)
  const DRUM = mat('#a08350', 0.5); // 고막
  const NOSE = mat('#2c3a22', 0.8);
  const SAC = mat('#f3efc8', 0.8); // 배와 같은 색·결 (부풀어도 한 덩이처럼)
  const SKIN = mat('#ffffff', 0.55); // 빛깔은 꼭짓점마다
  SKIN.vertexColors = true;
  // 칸 수는 작게: 손톱만 한 부품까지 촘촘해 한 마리 삼각형이 2.8만 개로 학생의 몇 배였고, 숲에서 셋만 보여도 장면의 17%였다 (2026-12-29)
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸 빛깔: 등 진초록 → 옆 연두 → 배 크림 (등 가운데 줄은 꼭짓점 색으로는 번져 보여서 뺌)
  const TOPC = new THREE.Color('#5ea53d'), SIDEC = new THREE.Color('#86c957'), BELLYC = new THREE.Color('#f4efcc');
  const paint = (c, sy, z, sx) => {
    if (sy > 0.15) c.copy(SIDEC).lerp(TOPC, Math.min(1, (sy - 0.15) / 0.5));
    else if (sy > -0.25) c.copy(SIDEC);
    else c.copy(SIDEC).lerp(BELLYC, Math.min(1, (-0.25 - sy) / 0.25));
  };
  add(loft(BODY, paint, { sub: 3, seg: 24 }), SKIN, core, '몸');

  // 등줄기 융기 둘: 눈 뒤에서 엉덩이까지 등 가장자리를 따라 작은 돌기가 한 줄로 (매끈한 막대는 긁힌 자국처럼 보였다)
  const BUMP = sph(1, 7, 5);
  for (const s of [-1, 1]) {
    [0.006, -0.003, -0.012, -0.021, -0.03, -0.038].forEach((z, n) => {
      const { p, nrm } = surf(z, PI / 2 - s * (0.6 + 0.05 * n)); // 뒤로 갈수록 조금씩 옆으로
      const r = 0.0034 - 0.00025 * n;
      const o = add(BUMP, RIDGE, core, '등 돌기', 0.0005);
      o.scale.set(r * 0.8, r * 0.5, r * 1.25);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
      o.position.copy(p).addScaledVector(nrm, -r * 0.15);
    });
  }
  // 등 얼룩: 등과 옆구리에 짙은 길쭉한 점 (좌우 조금 엇갈리게)
  const SPOTG = sph(1, 10, 4);
  for (const [z, a, r] of [[-0.012, 1.15, 0.0062], [-0.03, 1.05, 0.0052], [0.004, 0.62, 0.0055], [-0.02, 0.48, 0.0068], [-0.036, 0.55, 0.0045], [0.012, 0.3, 0.0048], [-0.006, 0.18, 0.0058]]) {
    for (const s of [-1, 1]) {
      const zz = z + (s > 0 ? 0.003 : 0);
      const { p, nrm } = surf(zz, s > 0 ? a : PI - a);
      const o = add(SPOTG, SPOT, core, '얼룩', 0);
      o.scale.set(r * 0.85, r * 0.22, r * 1.35);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
      o.position.copy(p).addScaledVector(nrm, -r * 0.1);
    }
  }
  // 고막: 눈 뒤 옆머리에 둥근 갈색 판
  for (const s of [-1, 1]) {
    const { p, nrm } = surf(0.006, s > 0 ? 0.62 : PI - 0.62);
    const o = add(sph(1, 14, 5), DRUM, core, '고막', 0.0006);
    o.scale.set(0.0068, 0.0016, 0.0068);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
    o.position.copy(p);
  }
  // 콧구멍: 주둥이 끝 위에 작은 점 둘
  for (const s of [-1, 1]) {
    const { p, nrm } = surf(0.047, PI / 2 - s * 0.32);
    const o = add(sph(0.0016, 6, 4), NOSE, core, '콧구멍', 0);
    o.position.copy(p).addScaledVector(nrm, -0.0004);
  }
  // 눈알 둘: 머리 위 양옆으로 툭 (눈 그림은 눈알 앞에) · 눈두덩 아래에 둥근 받침
  const EYE_C = (s) => [s * 0.0225, 0.063, 0.02];
  const bumps = [-1, 1].map((s) => {
    const o = add(sph(0.0135, 16, 11), GREEN, core, '눈알');
    o.position.set(...EYE_C(s));
    return o;
  });
  const eyeShapes = [-1, 1].map((s) => ({ parent: core, c: EYE_C(s), r: [0.0135, 0.0135, 0.0135] }));
  // 목주머니 (개굴개굴 할 때 턱 밑이 볼록)
  const sac = add(sph(0.016, 14, 9).scale(1, 0.75, 0.8), SAC, core, '목주머니');
  sac.position.set(0, 0.026, 0.028); // 쉴 때는 턱 속에 묻히고 부풀면 아래·앞으로 볼록
  // 혀: 입속에 말려 있다가 스킬 때 쭉 (분홍 납작한 띠 + 끈끈한 동그란 끝)
  const TONGUE = mat('#ff7aa8', 0.45);
  const tongue = new THREE.Group();
  tongue.position.set(0, 0.033, 0.046);
  core.add(tongue);
  const tongueBar = add(new THREE.CylinderGeometry(0.0034, 0.0034, 1, 10, 1).scale(1.5, 1, 0.7).rotateX(PI / 2).translate(0, 0, 0.5), TONGUE, tongue, '혀', 0.0008);
  const tongueTip = add(sph(0.0075, 14, 10).scale(1.15, 0.75, 1), TONGUE, tongue, '혀끝', 0.0009);
  tongue.visible = false;
  C.makeFace({ parent: core, ...HEAD }, { eye: 0.024, gap: 0.0225, y: 0.064, eyeShapes, mouth: 'wide', mouthY: 0.038, mouthW: 0.054, mouthH: 0.04, blush: [0.03, 0.04, 0.012] });
  core.traverse((o) => { if (o.name === '입') o.material.roughness = 1; }); // 넓은 입은 평평한 판이라 빛이 번들거려 한쪽이 희뿌옇게 보였다 → 반짝임 없앰
  // limb: 두 점 a→b 를 잇는 둥근 막대 (굵기 ra → rb 로 가늘어짐)
  const limb = (a, b, ra, rb, m, parent, nm, outline) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const geo = mergeGeometries([
      new THREE.CylinderGeometry(rb, ra, len, 10, 1, true).translate(0, len / 2, 0),
      sph(ra, 10, 7),
      sph(rb, 10, 7).translate(0, len, 0),
    ].map((g) => g.toNonIndexed()));
    const o = add(geo, m, parent, nm, outline);
    o.position.copy(A);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return o;
  };
  // sweep: 점들을 부드러운 곡선으로 잇고, 점마다 정한 굵기로 부풀린 하나의 관 (이음매 없이 허벅지→무릎→정강이→발목)
  // skinW(t): 주면 0~1 = 두 번째 뼈(무릎)를 따르는 정도 → skinIndex·skinWeight 를 넣어 둠 (뼈로 접었다 폈다)
  const sweep = (pts, radii, m, parent, nm, outline, skinW = null) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
    const N = 36, M = 14, n = pts.length - 1;
    // 굵기도 점 사이를 매끈한 곡선으로 (점마다 멈칫하며 울퉁불퉁해지지 않게)
    const R = (i) => radii[Math.max(0, Math.min(n, i))];
    const radAt = (t) => {
      const f = Math.min(n - 1e-6, t * n), i = Math.floor(f), u = f - i;
      const p0 = R(i - 1), p1 = R(i), p2 = R(i + 1), p3 = R(i + 2);
      return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
    };
    const pos = [], idx = [];
    let T = curve.getTangent(0), Nv = new THREE.Vector3(0, 1, 0).cross(T).normalize();
    if (Nv.lengthSq() < 1e-6) Nv = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i <= N; i++) {
      const t = i / N, P0 = curve.getPoint(t), T2 = curve.getTangent(t);
      Nv.sub(T2.clone().multiplyScalar(Nv.dot(T2))).normalize(); // 앞 고리의 방향을 이어받아 비틀림 없이
      const B = new THREE.Vector3().crossVectors(T2, Nv);
      const r = radAt(t);
      for (let j = 0; j < M; j++) {
        const a = (j / M) * PI * 2;
        pos.push(P0.x + r * (Math.cos(a) * Nv.x + Math.sin(a) * B.x), P0.y + r * (Math.cos(a) * Nv.y + Math.sin(a) * B.y), P0.z + r * (Math.cos(a) * Nv.z + Math.sin(a) * B.z));
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a0 = i * M + j, a1 = i * M + ((j + 1) % M), b0 = a0 + M, b1 = a1 + M;
      idx.push(a0, a1, b0, a1, b1, b0); // 면이 바깥을 보도록 감는 방향
    }
    const tube = new THREE.BufferGeometry();
    tube.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tube.setIndex(idx);
    tube.computeVertexNormals();
    // 두 끝은 같은 굵기 공으로 둥글게 막음
    const ends = [0, 1].map((t) => sph(radAt(t), 14, 8).translate(...curve.getPoint(t).toArray()));
    if (skinW) {
      const setSkin = (g, wOf) => {
        const n2 = g.getAttribute('position').count, si = [], sw = [];
        for (let k = 0; k < n2; k++) { const w = wOf(k); si.push(0, 1, 0, 0); sw.push(1 - w, w, 0, 0); }
        g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      };
      setSkin(tube, (k) => skinW(Math.floor(k / M) / N));
      setSkin(ends[0], () => skinW(0));
      setSkin(ends[1], () => skinW(1));
    }
    // 관과 끝 공은 각자 매끈한 법선을 구한 뒤 합침 (합친 뒤 다시 구하면 면마다 각이 져 울퉁불퉁해 보였다)
    const geo = mergeGeometries([tube, ...ends].map((g) => { const q = g.index ? g.toNonIndexed() : g; if (q.getAttribute('uv')) q.deleteAttribute('uv'); return q; }));
    if (!skinW) return add(geo, m, parent, nm, outline);
    const o = new THREE.SkinnedMesh(geo, m);
    o.name = nm; o.castShadow = true; o.userData.outlineWidth = outline; o.frustumCulled = false;
    parent.add(o);
    return o;
  };
  // 물갈퀴 발: 발뒤꿈치(0,0)에서 앞(+z)으로 발가락 n 개가 부채꼴로 퍼진 납작한 판 (발가락 끝은 동그란 빨판)
  const webFoot = (len, wid, m, parent, nm, n = 3, pad = 0.0024) => {
    const sh = new THREE.Shape();
    const toes = Array.from({ length: n }, (_, i) => { const f = n > 1 ? i / (n - 1) * 2 - 1 : 0; return [f * wid, len * (1 - 0.2 * f * f)]; });
    sh.moveTo(-wid * 0.3, 0);
    sh.quadraticCurveTo(-wid * 0.55, len * 0.4, toes[0][0], toes[0][1]);
    for (let i = 1; i < n; i++) {
      const [x0, z0] = toes[i - 1], [x1, z1] = toes[i];
      sh.quadraticCurveTo((x0 + x1) / 2, Math.min(z0, z1) * 0.62, x1, z1); // 발가락 사이 물갈퀴가 오목하게
    }
    sh.quadraticCurveTo(wid * 0.55, len * 0.4, wid * 0.3, 0);
    sh.quadraticCurveTo(0, -len * 0.16, -wid * 0.3, 0);
    const T = 0.0012;
    const plate = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0011, bevelSegments: 1, curveSegments: 5 })
      .rotateX(PI / 2).translate(0, T + 0.0008, 0); // 판이 바닥(y=0) 위에 눕도록
    const pads = toes.map(([x, z]) => sph(pad, 7, 5).scale(1, 0.6, 1).translate(x, 0.0016, z));
    const geo = mergeGeometries([plate, ...pads].map((g) => { const q = g.index ? g.toNonIndexed() : g; if (q.getAttribute('uv')) q.deleteAttribute('uv'); return q; }));
    return add(geo, m, parent, nm, 0.0011);
  };
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.028, 0.014, -0.02);
    core.add(g);
    // 앉은 개구리 뒷다리 (ㄹ자로 접힘): 엉덩이(몸속, 뒤) → 옆구리를 따라 앞으로 가는 통통한 허벅지 → 앞쪽 무릎(옆으로 툭)
    // → 무릎에서 뒤로 접혀 허벅지 밑을 지나는 정강이 → 뒤쪽 발목. 발은 발목에서 다시 앞으로 길게 뻗음 (발가락 다섯)
    // 뼈 셋(엉덩이·무릎·발목)을 넣어 뛸 때 뒤로 쭉 폈다가 앉으면 다시 접음
    const pts = [[s * -0.002, 0.007, -0.014], [s * 0.006, 0.007, -0.002], [s * 0.013, 0.006, 0.012], [s * 0.017, 0.002, 0.021], [s * 0.019, -0.004, 0.013], [s * 0.018, -0.008, 0.0], [s * 0.015, -0.0085, -0.014]];
    const V3 = (a) => new THREE.Vector3(...a);
    const hip = new THREE.Bone(), knee = new THREE.Bone(), ankle = new THREE.Bone();
    hip.position.copy(V3(pts[0]));
    knee.position.copy(V3(pts[3]).sub(V3(pts[0])));
    ankle.position.copy(V3(pts[6]).sub(V3(pts[3])));
    hip.add(knee); knee.add(ankle); g.add(hip);
    const leg = sweep(pts, [0.0135, 0.015, 0.0115, 0.008, 0.0068, 0.006, 0.0054], GREEN, g, '뒷다리', 0.0009,
      (t) => smooth(seg(t, 0.42, 0.6))); // 허벅지는 엉덩이 뼈, 무릎 지나 정강이는 무릎 뼈를 따름 (무릎 둘레는 부드럽게 섞음)
    core.updateMatrixWorld(true);
    leg.bind(new THREE.Skeleton([hip, knee]));
    // 허벅지 줄무늬: 짙은 띠 둘 (참개구리 다리 무늬)
    for (const q of [[s * 0.003, 0.0205, -0.005], [s * 0.009, 0.0195, 0.005]]) {
      const b = add(sph(1, 8, 4), SPOT, hip, '다리 무늬', 0);
      b.scale.set(0.0055, 0.0015, 0.0022);
      b.position.copy(V3(q).sub(V3(pts[0])));
    }
    const foot = webFoot(0.034, 0.012, DARK, ankle, '뒷발', 5, 0.0022); // 발은 발목 뼈에 붙어 같이 움직임
    foot.position.copy(V3([s * 0.014, -0.0135, -0.017]).sub(V3(pts[6])));
    foot.rotation.y = s * 0.22; // 발끝이 앞·바깥으로
    g.userData.bones = { hip, knee, ankle };
    return g;
  });
  // 앞다리: 가슴 옆에서 팔꿈치를 살짝 바깥으로 꺾어 앞발로 (몸을 받쳐 듦) · 어깨를 축으로 묶어 뛸 때 앞발을 앞으로 내밂
  const arms = [-1, 1].map((s) => {
    const SH = [s * 0.034, 0.024, 0.018];
    const g = new THREE.Group();
    g.position.set(...SH);
    core.add(g);
    const rel = (q) => [q[0] - SH[0], q[1] - SH[1], q[2] - SH[2]];
    limb(rel(SH), rel([s * 0.045, 0.014, 0.025]), 0.0056, 0.0045, GREEN, g, '앞다리', 0.0009);
    limb(rel([s * 0.045, 0.014, 0.025]), rel([s * 0.036, 0.003, 0.033]), 0.0045, 0.0038, GREEN, g, '앞다리', 0.0009);
    const f = webFoot(0.016, 0.0072, DARK, g, '앞발', 4, 0.0019); // 손가락 넷, 안쪽으로 모음
    f.position.set(...rel([s * 0.036, 0.0, 0.03]));
    f.rotation.y = -s * 0.25;
    return g;
  });

  hooks.lie = 0.046;
  hooks.topY = TOP;
  hooks.sweatAt = [0.04, 0.05, 0.02];
  hooks.breath = 3.2;
  const drop = mat('#bfe8ff', 0.2);
  const dropGeo = sph(0.004, 8, 6);
  hooks.hitFx = () => C.chips(dropGeo, [drop], core, 0.04, 5); // 물방울
  hooks.dieFx = () => C.chips(dropGeo, [drop, GREEN], core, 0.04, 7);

  hooks.pose = (P, { state, u, t, once }) => {
    P.sac = 1; P.leg = 0; P.tongue = 0; P.arm = 0; // 뒷다리 쭉 편 정도 · 혀 길이 · 앞발 앞으로 내민 정도
    if (state === 'idle') {
      // 목이 할딱할딱, 가끔 눈을 끔뻑
      P.sac = 1 + 0.12 * Math.max(0, Math.sin(t * 6));
      const c = t % 5;
      if (c > 3.2 && c < 3.5) P.eyes = 'closed';
      return false;
    }
    if (state === 'walk') {
      // 폴짝폴짝: 뛰면 뒷다리가 쭉, 앞으로 숙였다 착지하며 찌부
      const ph = u * 1.9;
      const f = ph % 1;
      const air = f < 0.6 ? Math.sin((f / 0.6) * PI) : 0;
      const k = Math.min(1, f / 0.6); // 뛰어서 내려앉기까지 0 → 1
      P.y = f < 0.6 ? 0.034 * Math.sin(k * PI) ** 0.7 : 0; // 빨리 떠올라 뻗는 뒷다리가 땅을 뚫지 않게
      P.rx = lerp(-0.22, 0.16, k) * air; // 머리를 들고 뛰어올라 앞으로 숙이며 내려앉음
      // 뒷다리: 뛰자마자 뒤로 쭉 뻗고 (아래를 향한 채 머물면 일어선 것처럼 보였다) 내려앉기 전에 다시 접음
      P.leg = f < 0.6 ? 0.95 * smooth(seg(k, 0, 0.28)) * (1 - smooth(seg(k, 0.55, 0.88))) : 0;
      P.arm = 0.8 * Math.sin(k * PI) * k; // 내려앉을 때 앞발을 앞으로 내밀어 짚음
      const land = f >= 0.6 && f < 0.75 ? 1 - (f - 0.6) / 0.15 : 0;
      P.sy *= 1 - 0.15 * land + 0.08 * air;
      P.sxz *= 1 + 0.1 * land;
      return true;
    }
    if (state === 'angry') P.sac = 1 + 0.6 * Math.abs(Math.sin(u * PI * 2.2)) * smooth(seg(u, 0, 0.2)); // 화나면 목주머니를 부풀려 으름장 (나머지는 공통 동작)
    if (state === 'croak') {
      // 목주머니를 볼록볼록 세 번 개굴! → 뿌듯
      for (const [a, b] of [[0.2, 0.7], [0.85, 1.35], [1.5, 2.0]]) {
        if (u > a && u < b) { const k = Math.sin(seg(u, a, b) * PI); P.sac = 1 + 1.3 * k; P.sy *= 1 + 0.04 * k; P.eyes = 'happy'; P.mouth = 'cat'; }
      }
      P.rx = -0.08;
      return true;
    }
    if (state === 'attack') {
      // 웅크림 → 폴짝 앞으로 덮침(0.47초에 닿음) → 철퍼덕 → 제자리로 깡총
      const crouch = smooth(seg(u, 0, 0.27));
      const jump = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.15));
      P.sy *= 1 - 0.2 * crouch * (1 - jump);
      P.sxz *= 1 + 0.1 * crouch * (1 - jump);
      P.eyes = 'angry';
      P.mouth = 'o';
      if (u >= 0.27) {
        P.z = lerp(0.075 * smooth(jump), 0, back);
        P.y = Math.sin(jump * PI) * 0.045 + Math.sin(back * PI) * 0.02;
        P.leg = u < 0.38 ? smooth(seg(u, 0.27, 0.32)) : 1 - smooth(seg(u, 0.38, 0.46)); // 내려앉기 전에 접음 (펴진 채 앉으면 땅에 묻혔다)
        P.arm = smooth(seg(u, 0.27, 0.36)) * (1 - smooth(seg(u, 0.5, 0.7))) * 1.1; // 앞발을 앞으로 쭉 내밀어 덮침
        P.rx = u < 0.47 ? lerp(-0.22, 0.32, jump) * Math.sin(jump * PI) ** 0.5 : 0; // 머리를 들고 뛰어 머리부터 내리꽂음 (접히는 뒷다리가 위·뒤로 가서 일어선 것처럼 안 보이게)
      }
      if (u >= 0.47 && u < 0.75) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.22 * w; P.sxz = 1 + 0.14 * w; P.mouth = 'grit'; }
      if (once('splat', 0.47)) C.chips(dropGeo, [drop], core, 0.01, 6, 0.4);
      return true;
    }
    if (state === 'skill') {
      // 쭉 혓바닥: 목주머니에 숨을 가득 → 몸을 낮추고 노려봄 → 입을 벌리며 앞으로 쭉! 혀가 나갔다 쏙 (0.9초) → 꿀꺽, 입맛 다심
      const HIT = 0.9;
      const fill = smooth(seg(u, 0, 0.45)) * (1 - smooth(seg(u, 0.7, HIT)));
      P.sac = 1 + 1.3 * fill + 0.06 * Math.sin(u * 30) * fill;
      const crouch = smooth(seg(u, 0.15, 0.6)) * (1 - smooth(seg(u, 0.75, HIT)));
      P.sy *= 1 - 0.12 * crouch;
      P.sxz *= 1 + 0.06 * crouch;
      P.rx = -0.12 * fill + 0.18 * smooth(seg(u, 0.75, HIT)) * (1 - smooth(seg(u, 1.2, 1.45)));
      P.tongue = Math.sin(seg(u, HIT - 0.04, HIT + 0.3) * PI); // 쭉 나갔다 쏙
      P.eyes = u < 0.7 ? 'squint' : u < 1.25 ? 'angry' : 'happy';
      P.mouth = u < 0.75 ? 'wide' : u < 1.25 ? 'o' : 'cat';
      if (u >= 1.25) { const w = bounce(u - 1.25, 6, 24); P.sy *= 1 + 0.08 * w; P.sxz *= 1 - 0.04 * w; P.sac = 1 + 0.5 * Math.max(0, w); } // 꿀꺽
      return true;
    }
    return false;
  };

  hooks.apply = (P) => {
    const tl = P.tongue ?? 0; // 혀 길이: 몸 두 배쯤까지
    tongue.visible = tl > 0.01;
    if (tongue.visible) { const L = 0.004 + 0.17 * tl; tongueBar.scale.set(1, 1, L); tongueTip.position.z = L; }
    const q = P.sac - 0.55; // 가만히 있을 땐 턱 속에 거의 숨음 (앞에서 배가 두 겹으로 보이지 않게)
    sac.scale.set(q, q * 0.8, q * 0.8);
    P.red = 0; // 화남 때 공통 동작이 넣는 붉은 기운을 끔: 초록 몸에 섞이면 누렇게 탁해짐
    for (const a of arms) a.rotation.x = -1.1 * P.arm; // 어깨를 축으로 앞발을 앞으로
    const out = Math.max(0, q - 0.45); // 부풀수록 턱 앞·아래로 나와 풍선처럼 (배가 커진 것처럼 보이지 않게)
    sac.position.set(0, 0.026 - 0.005 * out, 0.028 + 0.01 * out);
    legs.forEach((g, i) => {
      const { hip, knee, ankle } = g.userData.bones; // 뛸 때 다리를 뒤로 쭉: 허벅지를 뒤아래로, 정강이를 펴고, 발끝은 아래로
      hip.rotation.x = 2.7 * P.leg; // 허벅지가 거의 뒤로 (땅을 뚫지 않게 아래보다 뒤)
      knee.rotation.x = -2.42 * P.leg;
      ankle.rotation.x = 1.9 * P.leg;
      g.rotation.z = (i ? -1 : 1) * 0.3 * P.limp;
    });
    for (const b of bumps) b.scale.setScalar(1 + 0.15 * P.perk);
  };

  return C.api;
}
