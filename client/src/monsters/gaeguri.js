// 개굴이: 깊은 숲 이끼 골짜기(Lv27~)에 사는 통통한 개구리. 머리 위로 툭 튀어나온 눈알 둘, 넓적한 입, 하얀 배
// 걸을 때 폴짝폴짝. 특기: 목주머니를 볼록볼록 개굴개굴 · 공격: 웅크렸다가 폴짝 뛰어 덮침 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, wobble, lerp, bounce } from './forestkit.js';

export const GAEGURI_MOTIONS = {
  walk: { label: '걷기 (폴짝)', loop: true },
  croak: { label: '개굴개굴', dur: 2.4 },
  attack: { label: '공격 (폴짝 덮치기)', dur: 1.4 },
  skill: { label: '스킬 (쭉 혓바닥)', dur: 1.7 }, // 0.9초에 혀가 나감 (monskill.js SKILL_HIT)
};

const TOP = 0.08;
const BODY = { c: [0, 0.03, 0], r: [0.046, 0.031, 0.042] };

export function createGaeguri({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '개굴이', motions: GAEGURI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const GREEN = mat('#6fbf4a', 0.55);
  const DARK = mat('#4f9a35', 0.6);
  const BELLY = mat('#f3efc8', 0.8);
  const SAC = mat('#f3efc8', 0.8); // 배와 같은 색·결 (부풀어도 한 덩이처럼)
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  const BODY_SHAPE = { parent: core, ...BODY };
  add(sph(1, 24, 16).scale(...BODY.r).translate(...BODY.c), GREEN, core, '몸');
  add(sph(1, 24, 16).scale(0.027, 0.0205, 0.014).translate(0, 0.0195, 0.031), BELLY, core, '배'); // 앞으로 살짝 내민 둥근 달걀꼴 (윗변이 납작하게 잘려 보이지 않게)
  for (const [x, z, r] of [[-0.02, -0.02, 0.006], [0.024, -0.012, 0.005], [-0.006, -0.03, 0.0045], [0.012, -0.03, 0.004]]) { // 등 무늬
    const o = add(sph(r, 10, 8).scale(1, 0.4, 1), DARK, core, '무늬', 0); // 등 무늬는 그림처럼 (윤곽선이 반달처럼 떠 보였다)
    o.position.set(x, BODY.c[1] + BODY.r[1] * Math.sqrt(Math.max(0, 1 - (x / BODY.r[0]) ** 2 - (z / BODY.r[2]) ** 2)) - 0.001, z);
  }
  // 눈알 둘: 머리 위로 툭 (눈 그림은 눈알 앞에)
  const bumps = [-1, 1].map((s) => {
    const o = add(sph(0.0145, 16, 12), GREEN, core, '눈알');
    o.position.set(s * 0.021, 0.054, 0.017);
    return o;
  });
  const eyeShapes = [-1, 1].map((s) => ({ parent: core, c: [s * 0.021, 0.054, 0.017], r: [0.0145, 0.0145, 0.0145] }));
  // 목주머니 (개굴개굴 할 때 볼록)
  const sac = add(sph(0.016, 16, 12).scale(1, 0.8, 0.8), SAC, core, '목주머니');
  sac.position.set(0, 0.017, 0.033);
  // 혀: 입속에 말려 있다가 스킬 때 쭉 (분홍 막대 + 동그란 끝)
  const TONGUE = mat('#ff7aa8', 0.45);
  const tongue = new THREE.Group();
  tongue.position.set(0, 0.04, 0.035);
  core.add(tongue);
  const tongueBar = add(new THREE.CylinderGeometry(0.0034, 0.0034, 1, 10, 1).rotateX(PI / 2).translate(0, 0, 0.5), TONGUE, tongue, '혀', 0.0008);
  const tongueTip = add(sph(0.0065, 14, 10).scale(1, 0.7, 1), TONGUE, tongue, '혀끝', 0.0009);
  tongue.visible = false;
  C.makeFace(BODY_SHAPE, { eye: 0.025, gap: 0.021, y: 0.057, eyeShapes, mouth: 'wide', mouthY: 0.0415, mouthW: 0.038, mouthH: 0.046, blush: [0.031, 0.046, 0.013] }); // 입은 하얀 배(꼭대기 0.04) 바로 위: 입꼬리 곡선 아래 끝이 배에 닿지 않을 만큼
  core.traverse((o) => { if (o.name === '입') o.material.roughness = 1; }); // 넓은 입은 평평한 판이라 빛이 번들거려 한쪽이 희뿌옇게 보였다 → 반짝임 없앰
  // 다리: 옆구리에 크게 접힌 뒷다리 (넓적다리가 둥글게 솟고, 앞쪽 무릎에서 정강이가 땅으로 내려옴) · 몸에서 앞발까지 내려오는 짧은 앞다리
  // limb: 두 점 a→b 를 잇는 둥근 막대 (굵기 ra → rb 로 가늘어짐)
  const limb = (a, b, ra, rb, m, parent, nm, outline) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const geo = mergeGeometries([
      new THREE.CylinderGeometry(rb, ra, len, 14, 1, true).translate(0, len / 2, 0),
      sph(ra, 14, 10),
      sph(rb, 14, 10).translate(0, len, 0),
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
    const N = 96, M = 24, n = pts.length - 1;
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
    const ends = [0, 1].map((t) => sph(radAt(t), 16, 12).translate(...curve.getPoint(t).toArray()));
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
  // 물갈퀴 발: 발뒤꿈치(0,0)에서 앞(+z)으로 발가락 셋이 부채꼴로 퍼진 납작한 판 (발가락 끝은 동그란 빨판)
  const webFoot = (len, wid, m, parent, nm) => {
    const sh = new THREE.Shape();
    const toes = [[-wid, len * 0.82], [0, len], [wid, len * 0.82]];
    sh.moveTo(-wid * 0.35, 0);
    sh.quadraticCurveTo(-wid * 0.55, len * 0.4, toes[0][0], toes[0][1]);
    sh.quadraticCurveTo(-wid * 0.3, len * 0.6, toes[1][0], toes[1][1]);
    sh.quadraticCurveTo(wid * 0.3, len * 0.6, toes[2][0], toes[2][1]);
    sh.quadraticCurveTo(wid * 0.55, len * 0.4, wid * 0.35, 0);
    sh.quadraticCurveTo(0, -len * 0.18, -wid * 0.35, 0);
    const T = 0.0012;
    const plate = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0012, bevelSegments: 3, curveSegments: 10 })
      .rotateX(PI / 2).translate(0, T + 0.0008, 0); // 판이 바닥(y=0) 위에 눕도록
    const pads = toes.map(([x, z]) => sph(0.0024, 10, 8).scale(1, 0.6, 1).translate(x, 0.0016, z));
    const geo = mergeGeometries([plate, ...pads].map((g) => { const q = g.index ? g.toNonIndexed() : g; if (q.getAttribute('uv')) q.deleteAttribute('uv'); return q; }));
    return add(geo, m, parent, nm, 0.0012);
  };
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.027, 0.014, -0.014);
    core.add(g);
    // 앉은 개구리 뒷다리 (ㄹ자로 접힘): 엉덩이(몸속, 뒤) → 옆구리를 따라 앞으로 가는 통통한 허벅지 → 앞쪽 무릎(옆으로 툭)
    // → 무릎에서 뒤로 접혀 허벅지 밑을 지나는 가는 정강이 → 뒤쪽 발목. 발은 발목에서 다시 앞으로 납작하게 뻗음
    // 뼈 셋(엉덩이·무릎·발목)을 넣어 뛸 때 뒤로 쭉 폈다가 앉으면 다시 접음
    const pts = [[s * -0.004, 0.008, -0.016], [s * 0.002, 0.007, -0.003], [s * 0.007, 0.006, 0.01], [s * 0.01, 0.003, 0.017], [s * 0.011, -0.004, 0.011], [s * 0.009, -0.008, 0.0], [s * 0.006, -0.009, -0.01]]; // 몸통에 딱 붙게
    const V3 = (a) => new THREE.Vector3(...a);
    const hip = new THREE.Bone(), knee = new THREE.Bone(), ankle = new THREE.Bone();
    hip.position.copy(V3(pts[0]));
    knee.position.copy(V3(pts[3]).sub(V3(pts[0])));
    ankle.position.copy(V3(pts[6]).sub(V3(pts[3])));
    hip.add(knee); knee.add(ankle); g.add(hip);
    const leg = sweep(pts, [0.012, 0.0135, 0.0095, 0.007, 0.006, 0.0053, 0.0047], GREEN, g, '뒷다리', 0.0009,
      (t) => smooth(seg(t, 0.42, 0.6))); // 허벅지는 엉덩이 뼈, 무릎 지나 정강이는 무릎 뼈를 따름 (무릎 둘레는 부드럽게 섞음)
    core.updateMatrixWorld(true);
    leg.bind(new THREE.Skeleton([hip, knee]));
    const foot = webFoot(0.028, 0.01, DARK, ankle, '뒷발'); // 발은 발목 뼈에 붙어 같이 움직임
    foot.position.copy(V3([s * 0.007, -0.013, -0.013]).sub(V3(pts[6])));
    foot.rotation.y = s * 0.15; // 발끝이 앞·바깥으로
    g.userData.bones = { hip, knee, ankle };
    return g;
  });
  for (const s of [-1, 1]) {
    // 앞다리: 배 옆 몸통에서 앞발까지 짧게 내려옴
    limb([s * 0.031, 0.021, 0.021], [s * 0.026, 0.005, 0.029], 0.0066, 0.005, GREEN, core, '앞다리', 0.0009); // 배 뒤 옆구리에서 바깥으로 보이게
    const f = webFoot(0.014, 0.0055, DARK, core, '앞발'); // 뒷발과 같은 물갈퀴 모양, 조금 작게
    f.position.set(s * 0.026, 0.0, 0.026);
    f.rotation.y = s * 0.3;
  }

  hooks.lie = 0.035;
  hooks.topY = TOP;
  hooks.sweatAt = [0.04, 0.05, 0.02];
  hooks.breath = 3.2;
  const drop = mat('#bfe8ff', 0.2);
  const dropGeo = sph(0.004, 8, 6);
  hooks.hitFx = () => C.chips(dropGeo, [drop], core, 0.04, 5); // 물방울
  hooks.dieFx = () => C.chips(dropGeo, [drop, GREEN], core, 0.04, 7);

  hooks.pose = (P, { state, u, t, once }) => {
    P.sac = 1; P.leg = 0; P.tongue = 0; // 뒷다리 쭉 편 정도 · 혀 길이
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
      P.y = air * 0.03;
      P.rx = -0.15 * air + (f > 0.6 ? 0.05 : 0);
      P.leg = 0.35 * air; // 콩콩 걷기는 다리를 살짝만 폄 (많이 펴면 펴지는 도중 무릎이 땅을 뚫음)
      const land = f >= 0.6 && f < 0.75 ? 1 - (f - 0.6) / 0.15 : 0;
      P.sy *= 1 - 0.15 * land + 0.08 * air;
      P.sxz *= 1 + 0.1 * land;
      return true;
    }
    if (state === 'croak') {
      // 목주머니를 볼록볼록 세 번 개굴! → 뿌듯
      for (const [a, b] of [[0.2, 0.7], [0.85, 1.35], [1.5, 2.0]]) {
        if (u > a && u < b) { const k = Math.sin(seg(u, a, b) * PI); P.sac = 1 + 1.1 * k; P.sy *= 1 + 0.04 * k; P.eyes = 'happy'; P.mouth = 'cat'; }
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
        P.leg = u < 0.47 ? 1 : 1 - seg(u, 0.47, 0.6);
        P.rx = u < 0.47 ? -0.2 * jump : 0;
      }
      if (u >= 0.47 && u < 0.75) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.22 * w; P.sxz = 1 + 0.14 * w; P.mouth = 'grit'; }
      if (once('splat', 0.47)) C.chips(dropGeo, [drop], core, 0.01, 6, 0.4);
      return true;
    }
    if (state === 'skill') {
      // 쭉 혓바닥: 목주머니에 숨을 가득 → 몸을 낮추고 노려봄 → 입을 벌리며 앞으로 쭉! 혀가 나갔다 쏙 (0.9초) → 꿀꺽, 입맛 다심
      const HIT = 0.9;
      const fill = smooth(seg(u, 0, 0.45)) * (1 - smooth(seg(u, 0.7, HIT)));
      P.sac = 1 + 1.0 * fill + 0.06 * Math.sin(u * 30) * fill;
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
    sac.scale.set(P.sac, P.sac * 0.8, P.sac * 0.8);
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
