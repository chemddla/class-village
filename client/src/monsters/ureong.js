// 우렁이: 안개 늪 갈대 어귀(Lv21~)의 통통한 논우렁. 등에 굵은 관이 빙글빙글 감아 오른 올리브빛 고둥 껍데기, 앞으로 나온 말랑한 몸과 눈 달린 더듬이 둘
// 걸을 때 몸을 늘였다 줄였다 꿈틀꿈틀. 특기: 껍데기에 쏙 숨었다가 빼꼼 · 공격: 껍데기를 앞으로 휘둘러 쿵 박기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const UREONG_MOTIONS = {
  walk: { label: '걷기 (꿈틀꿈틀)', loop: true },
  hide: { label: '껍데기에 쏙', dur: 2.8 },
  attack: { label: '공격 (머리로 쿵)', dur: 1.5 },
  skill: { label: '스킬 (껍데기 숨기)', dur: 3.9 }, // 0.35초에 숨어 단단해짐 (monskill.js SKILL_HIT) · 3초 동안 버티고 빼꼼 나옴
};

const TOP = 0.12;
const HEAD = { c: [0, 0.022, 0.044], r: [0.014, 0.013, 0.012] }; // 몸 끝 머리 자리 (얼굴을 붙일 자리, 따로 공을 두지 않음)

// 껍데기: 진짜 고둥처럼 굵은 관이 꼭대기로 갈수록 가늘어지며 빙글빙글 감아 오른다 (아래 바퀴가 위 바퀴를 받쳐 이음매 골이 생김)
// θ=0 이 입구(앞쪽, 몸이 나오는 곳) · θ가 커질수록 위로 올라가며 작아진다. s(θ)=e^(−Kθ) 가 바퀴마다 줄어드는 비율
const TURNS = 3.2;
const K = 0.17; // 큰 바퀴가 껍데기 대부분, 꼭대기는 작게 // 한 바퀴마다 크기 ×0.53: 큰 바퀴 위로 작은 바퀴들이 계단처럼 또렷이 솟는다 (사과우렁이)
const RC = 0.019; // 감는 반지름: 관 굵기의 두 배쯤이라야 바퀴마다 골이 보이는 나선이 된다 // 감는 반지름 (입구 바퀴)
const RT = 0.031; // 관 굵기 (입구 바퀴)
const RISE = 0.06; // 꼭대기까지 위로 솟는 높이 // 꼭대기까지 오르는 높이
const Y0 = 0.021; // 입구 바퀴 가운데 높이 (바닥에 닿게)
const AP = new THREE.Vector3(-RC, 0.02, -0.008); // 입구는 몸 등 위 (껍데기 가운데가 몸 가운데 오게 왼쪽으로) // 관 끝 아래가 바닥에 닿는 높이 · 껍데기가 몸 가운데쯤 오게 입구는 오른쪽으로 // 껍데기 입구 가운데 (몸 기준): 몸통이 여기서 앞으로 흘러나온다
const coil = (th) => {
  const s = Math.exp(-K * th);
  return { s, c: new THREE.Vector3(RC * s * Math.cos(th), Y0 + RISE * (1 - s), -RC * s * Math.sin(th)), r: RT * s }; // 뒤(−z)로 감아 돌아 입구가 앞(+z)을 봄
};
// 관 겉면 한 점: 가운데에서 바깥(감는 방향의 반지름 쪽)·위로 φ만큼 돈 자리. 세로로 살짝 길쭉 (고둥 단면)
// 입구 가까이(θ<FLARE)는 단면을 앞으로 숙여서 입구가 앞·아래(몸 쪽)를 보게 한다 (진짜 고둥처럼)
const FLARE = 1.6, TILT = 0.7; // 꼭대기 올림각과 같게: 입구가 똑바로 아래를 본다 // 입구 면 숙임 (축을 옆으로 눕혀서 숙이지 않아도 입구가 정면을 봄)
const APERTURE = 0; // 구멍 없이 막음 (몸통이 밑을 받쳐서 가려짐) // 구멍 크기 (관 끝 단면에 대한 비율): 끝을 막은 면에 뚫는다
const END = 1, NARROW = 2.2; // 관 끝 굵기 (원래 굵기에 대한 비율) · 가늘어지는 구간: 윗면은 위 바퀴에 붙인 채 아래만 오므라듦
const onTube = (th, ph, grow = 1) => {
  const { c, r } = coil(th);
  const out = new THREE.Vector3(Math.cos(th), 0, -Math.sin(th));
  const fwd = new THREE.Vector3(Math.sin(th), 0, Math.cos(th)); // 입구 쪽 (θ 줄어드는 방향)
  const b = th < FLARE ? TILT * (1 - th / FLARE) ** 2 : 0;
  const up = new THREE.Vector3(0, Math.cos(b), 0).addScaledVector(fwd, Math.sin(b));
  const k = th < NARROW ? (1 - th / NARROW) ** 2 : 0;
  const g = grow * (1 - (1 - END) * k);
  c.y += (1 - END) * k * r * 1.12 * 0.9; // 가늘어진 만큼 위로 올려 윗면이 위 바퀴에서 떨어지지 않게
  return c.addScaledVector(out, Math.cos(ph) * r * g).addScaledVector(up, Math.sin(ph) * r * 1.45 * g);
};
// 입구 끝 깎기: 몸이 나오는 앞쪽(φ≈3π/2)은 관 끝을 뒤로 물려서, 껍데기가 몸 위로 얇게 튀어나오지 않고 그 자리는 몸이 보이게
const TRIM = 0; // 깎지 않음: 껍데기를 내려서 몸을 감싸게 함
const th0 = (ph) => { const d = Math.abs(((ph - PI * 1.5 + PI * 3) % (PI * 2)) - PI); return TRIM * smooth(1 - Math.min(1, d / 2.6)); }; // 넓게 깎아서 양옆 끝이 몸 밑으로 삐져나오지 않게
const apCenter = () => onTube(0, 0, 0); // 관 끝 단면 가운데 (가늘어지며 올라간 자리)
function shellGeometry() {
  const N = 150, M = 18, TH = TURNS * PI * 2;
  const pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= M; j++) { const ph = (j / M) * PI * 2, a0 = th0(ph), th = a0 + (i / N) * (TH - a0); const v = onTube(th, ph); pos.push(v.x, v.y, v.z); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + M + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  // 꼭대기 마개 (아주 작은 끝을 둥글게 막음)
  const end = coil(TH);
  const apex = new THREE.SphereGeometry(end.r * 1.15, 8, 6).translate(end.c.x, end.c.y, end.c.z);
  // 줄무늬: 관을 따라 감아 오르는 진한 띠 둘 (바깥 옆구리 · 위쪽 어깨)
  const bands = [-0.25, 0.55].map((ph) => {
    const line = [];
    for (let i = 0; i <= 120; i++) line.push(onTube(TRIM + 0.15 + (i / 120) * (TH - TRIM - 0.6), ph, 1.015)); // 깎인 앞쪽 허공에 줄이 뜨지 않게
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 200, 0.0011, 4);
  });
  // 입구: 관 끝(θ=0)을 막은 면 + 가운데 작은 구멍. 구멍 둘레에 도톰한 입술, 속은 어둡게 조금 안으로
  const n = 32, ctr = apCenter();
  const nrm = new THREE.Vector3(0, -Math.sin(TILT), Math.cos(TILT)); // 입구 면이 보는 쪽
  const outer = [], inner = [];
  const downA = new THREE.Vector3(0, -1, 0); // 입구 면의 아래쪽
  const ctrIn = ctr.clone().addScaledVector(downA, (1 - APERTURE) * RT * 1.12 * 0.85); // 구멍은 아래로 내려 바닥에 닿게 (윗벽이 두껍고 아랫벽은 얇게)
  for (let j = 0; j < n; j++) { const v = onTube(th0((j / n) * PI * 2), (j / n) * PI * 2); outer.push(v); inner.push(ctrIn.clone().lerp(v, APERTURE)); }
  const both = (pos, tris) => { // 앞뒤 두 장 (앞장은 입구 쪽 빛, 뒷장은 반대) → 면 방향 걱정 없이 고르게 밝다
    const P = [], N = [];
    for (const [sgn, order] of [[1, [0, 1, 2]], [-1, [0, 2, 1]]]) for (const t of tris) for (const o of order) {
      const v = pos[t[o]];
      P.push(v.x, v.y, v.z); N.push(nrm.x * sgn, nrm.y * sgn, nrm.z * sgn);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    return g;
  };
  const faceTris = [];
  for (let j = 0; j < n; j++) { const k = (j + 1) % n; faceTris.push([j, k, n + j], [k, n + k, n + j]); }
  const face = both([...outer, ...inner], faceTris);
  const lip = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(inner, true), 48, RT * 0.09, 6, true);
  const deep = ctrIn.clone().addScaledVector(nrm, -0.002);
  const holeTris = [];
  for (let j = 0; j < n; j++) holeTris.push([0, 1 + j, 1 + ((j + 1) % n)]);
  const hole = both([deep, ...inner.map((v) => v.clone().addScaledVector(nrm, -0.0015))], holeTris);
  // 입구 테두리: 얇게 말린 입술. 몸이 나오는 앞·아래 구간(φ≈CUT)은 비워 두고, 그 양끝은 점점 가늘어지며 부드럽게 끝난다
  const CUT = PI * 1.5; // 입구 단면에서 몸 앞쪽(+z)을 보는 자리
  const rimR = (ph) => {
    const d = Math.abs(((ph - CUT + PI * 3) % (PI * 2)) - PI); // CUT 에서 떨어진 각도
    return RT * 0.05 * smooth(seg(d, 0.8, 1.7)); // 끊긴 자리 양끝은 길게 가늘어지며 사라짐
  };
  const rim = (() => {
    const NR = 96, MR = 8, pos = [], idx = [];
    const at = (ph) => onTube(th0(ph), ph);
    for (let i = 0; i <= NR; i++) {
      const ph = (i / NR) * PI * 2, p0 = at(ph), t = at(ph + 0.01).sub(at(ph - 0.01)).normalize();
      const n1 = p0.clone().sub(ctr).normalize(), n2 = new THREE.Vector3().crossVectors(t, n1).normalize();
      const rr = rimR(ph);
      for (let j = 0; j <= MR; j++) { const a = (j / MR) * PI * 2; const v = p0.clone().addScaledVector(n1, Math.cos(a) * rr).addScaledVector(n2, Math.sin(a) * rr); pos.push(v.x, v.y, v.z); }
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < MR; j++) { const a = i * (MR + 1) + j, b = a + MR + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();
  return { body, apex, bands, face, lip, hole, rim };
}

// 굵기·납작함이 바뀌는 몸통: 곡선을 따라 타원 고리를 이어 붙인다 (w 가로 반지름 · h 세로 반지름, 0~1 위치마다)
function slugGeometry(curve, w, h, n, m) {
  const pos = [], idx = [], up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= n; i++) {
    const k = i / n, p = curve.getPointAt(k), t = curve.getTangentAt(k);
    const side = new THREE.Vector3().crossVectors(t, up).normalize();
    const vert = new THREE.Vector3().crossVectors(side, t).normalize();
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * PI * 2;
      const v = p.clone().addScaledVector(side, Math.cos(a) * w(k)).addScaledVector(vert, Math.sin(a) * h(k));
      pos.push(v.x, v.y, v.z);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = i * (m + 1) + j, b = a + m + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.getAttribute('normal'); // 양 끝 꼭짓점(한 점에 모이는 곳)은 면 방향이 엉켜 점처럼 보여서, 끝이 향하는 방향으로 바로잡음
  for (const [i, t] of [[0, curve.getTangentAt(0).negate()], [n, curve.getTangentAt(1)]]) for (let j = 0; j <= m; j++) N.setXYZ(i * (m + 1) + j, t.x, t.y, t.z);
  return g;
}

export function createUreong({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '우렁이', motions: UREONG_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SHELL = mat('#a99b5c', 0.5);
  const BAND = mat('#5e5530', 0.6);
  const LIP = mat('#cdbf86', 0.5); // 입구 입술 (밝은 크림빛)
  const SKIN = mat('#c8b69a', 0.85);
  const DARK = mat('#3a2a22', 0.5);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  const bodyPivot = new THREE.Group(); // 입구 가운데: 숨을 때 몸이 이 점으로 빨려 들어간다
  bodyPivot.position.copy(AP);
  core.add(bodyPivot);
  const body = new THREE.Group(); // 말랑한 몸 (늘였다 줄였다 · 숨으면 껍데기 속으로)
  body.position.copy(AP).negate();
  bodyPivot.add(body);
  // 몸: 꼬리 → 껍데기 밑 등 → 목 → 머리 끝까지 한 줄로 이어진 한 덩어리 (머리를 따로 붙이지 않아 이음매가 없다)
  // 껍데기 밑에서는 두툼하게 솟아 껍데기를 받치고, 앞으로 갈수록 가늘어지다 머리에서 다시 둥글게 부푼 뒤 끝이 닫힌다
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.004, -0.045), new THREE.Vector3(0, 0.006, -0.022), new THREE.Vector3(0, 0.007, 0.002),
    new THREE.Vector3(0, 0.008, 0.02), new THREE.Vector3(0, 0.013, 0.03), new THREE.Vector3(0, 0.019, 0.037), new THREE.Vector3(0, 0.022, 0.044), new THREE.Vector3(0, 0.022, 0.056)]); // 껍데기 밑에서는 낮게 깔려 있다가 껍데기를 벗어난 뒤에야 목이 솟는다 (껍데기 벽을 뚫고 나오지 않게)
  const prof = (k, pts) => { for (let i = 1; i < pts.length; i++) if (k <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], smooth(seg(k, pts[i - 1][0], pts[i][0]))); return pts.at(-1)[1]; };
  const capEnd = (k) => Math.sqrt(Math.max(0, 1 - (smooth(seg(k, 0.9, 1)) ** 2))) * Math.sqrt(Math.max(0, 1 - (1 - smooth(seg(k, 0, 0.06))) ** 2)); // 머리 끝·꼬리 끝을 둥글게 닫음
  // 둥근 얼굴을 몸과 한 덩어리로: 몸 끝에 공 모양 머리 굵기를 매끈하게 섞는다 (따로 공을 붙이면 이음매·외곽선이 턱처럼 보였음)
  const LEN = path.getLength();
  const smax = (a, b, r) => { const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (b - a)) / r)); return a + (b - a) * h + r * h * (1 - h); }; // 두 굵기를 둥글게 이어 주는 큰 값
  const headR = (k, r) => { const d = (k * LEN - (LEN - HEAD.r[2])) / HEAD.r[2]; return r * Math.sqrt(Math.max(0, 1 - d * d)); }; // 몸 끝 공 머리 단면
  const neckW = (k) => prof(k, [[0, 0.006], [0.18, 0.022], [0.4, 0.026], [0.6, 0.016], [0.74, 0.011], [0.86, 0.01], [1, 0.01]]) * capEnd(k);
  const neckH = (k) => prof(k, [[0, 0.003], [0.18, 0.008], [0.4, 0.011], [0.55, 0.014], [0.68, 0.012], [0.8, 0.011], [1, 0.01]]) * capEnd(k);
  const mix2 = (a, b) => Math.min(smax(a, b, 0.006), a + b); // 둘 다 0인 머리 끝에서는 0이 되어 끝이 완전히 닫힘 (구멍 안 남게)
  const bodyW = (k) => mix2(neckW(k), headR(k, HEAD.r[0]));
  const bodyH = (k) => mix2(neckH(k), headR(k, HEAD.r[1]));
  const bodyMesh = add(slugGeometry(path, bodyW, bodyH, 120, 24), SKIN, body, '몸', 0.0015);
  // 얼굴·더듬이는 몸 끝(머리 자리)에 바로 단다
  C.makeFace({ parent: body, ...HEAD }, { eye: 0.0115, gap: 0.0055, y: HEAD.c[1] + 0.0025, mouthY: HEAD.c[1] - 0.0048, mouthW: 0.0065, blush: [0.0085, HEAD.c[1] - 0.0028, 0.0068] });
  const horns = [-1, 1].map((s) => { // 가늘고 길게 휜 더듬이
    const g = new THREE.Group();
    g.position.set(s * 0.0055, HEAD.c[1] + 0.009, HEAD.c[2] - 0.002);
    body.add(g);
    add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(0, 0.02, 0.004), new THREE.Vector3(0, 0.03, 0.016)), 10, 0.0013, 6), SKIN, g, '더듬이', 0.0009);
    add(sph(0.0026, 10, 8).translate(0, 0.03, 0.016), DARK, g, '더듬이 끝', 0.0008); // 끝에 까만 동그라미
    g.rotation.set(0.2, 0, -s * 0.45);
    return g;
  });
  const shell = new THREE.Group(); // 껍데기: 입구 가운데를 축으로 (휘둘러도 몸통과 입구가 떨어지지 않게)
  shell.position.copy(AP);
  core.add(shell);
  const tip = new THREE.Group(); // 감는 축을 입구 쪽(오른쪽)·뒤로 기울임: 큰 바퀴가 아래 앞을 돌아 올라오며 입구로 이어진다
  { // 꼭대기는 뒤로 비스듬히 위(올림각 e), 입구는 감는 바퀴 맨 아래 (사과우렁이처럼 둥근 큰 바퀴가 몸 위에 얹힘)
    const e = TILT;
    tip.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, Math.sin(e), -Math.cos(e)), new THREE.Vector3(0, -Math.cos(e), -Math.sin(e))));
    // 입구 면 숙임(TILT)을 올림각과 같게 두면 입구가 똑바로 아래(몸 쪽)를 본다
  }
  { // 껍데기 자리: 가장 낮은 곳이 몸통 등에 닿고, 좌우 가운데·앞뒤는 몸 가운데보다 조금 뒤에 오게
    const pts = [...Array(48)].flatMap((_, i) => [...Array(12)].map((_, j) =>
      onTube((i / 48) * TURNS * PI * 2, (j / 12) * PI * 2).sub(apCenter()).applyQuaternion(tip.quaternion)));
    const mn = (k) => Math.min(...pts.map((v) => v[k])), mx = (k) => Math.max(...pts.map((v) => v[k]));
    tip.position.set(-AP.x - (mn('x') + mx('x')) / 2, -0.001 - AP.y - mn('y'), // 껍데기 밑면이 몸 등보다 낮게 내려앉아 몸에 푹 얹힘 (틈 없게)
      -0.014 - AP.z - (mn('z') + mx('z')) / 2);
  }
  shell.add(tip);
  const G = shellGeometry();
  const coilG = new THREE.Group();
  coilG.position.copy(apCenter()).negate(); // 입구 가운데가 축 자리에 오게
  tip.add(coilG);
  add(G.body, SHELL, coilG, '껍데기', 0.0015);
  add(G.apex, SHELL, coilG, '껍데기 끝', 0.0012);
  for (const g of G.bands) add(g, BAND, coilG, '껍데기 줄', 0);
  add(G.rim, LIP, coilG, '껍데기 입술', 0).userData.noOutline = true; // 가늘어지는 끝에 외곽선이 붙으면 검은 조각처럼 보여서 뺌

  hooks.lie = 0.035;
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.07, 0.02];
  hooks.breath = 2.4;
  const bit = new THREE.TetrahedronGeometry(0.005);
  hooks.hitFx = () => C.chips(bit, [SHELL], shell, 0.03, 4, 0.3);
  hooks.dieFx = () => C.chips(bit, [SHELL, BAND], shell, 0.03, 6, 0.3);

  hooks.pose = (P, { state, u, t, once }) => {
    P.out = 1; P.stretch = 0; P.horn = 0; P.swing = 0; P.nod = 0; // 몸이 나온 정도 · 몸 늘임(-1~1) · 더듬이 까딱 · 껍데기 기울임 · 더듬이 둘이 함께 앞뒤로
    P.sy = 1; P.sxz = 1; // 숨쉬기로 몸 전체가 커졌다 작아졌다 하지 않게
    if (state === 'idle') {
      P.horn = Math.sin(t * 2.4) * 0.5;
      P.nod = 0.06 * Math.sin(t * 1.3);
      return false;
    }
    if (state === 'walk') {
      // 달팽이 걸음: 몸을 앞으로 쭉 늘였다가 껍데기를 끌어당기며 줄임. 껍데기는 살짝 늦게 따라오며 까딱
      const f = (u * 0.9) % 1, w = Math.sin(f * PI * 2);
      P.stretch = w;
      P.swing = -0.05 * Math.sin(f * PI * 2 - 1.2);
      P.nod = 0.08 * Math.sin(f * PI * 2 + 0.8);
      P.horn = Math.sin(u * 4) * 0.4;
      return true;
    }
    if (state === 'hide') {
      // 쏙 숨음 → 껍데기만 바르르 → 빼꼼 더듬이 먼저 → 쭉 나옴
      P.out = 1 - smooth(seg(u, 0.05, 0.3)) + smooth(seg(u, 1.6, 2.3));
      if (u > 0.4 && u < 1.4) P.rz = Math.sin(u * 50) * 0.04 * Math.sin(seg(u, 0.4, 1.4) * PI);
      if (u > 1.6 && u < 2.0) P.horn = Math.sin((u - 1.6) * 30) * 0.6;
      if (u > 2.3) P.eyes = 'happy';
      return true;
    }
    if (state === 'attack') {
      // 몸을 움츠리며 머리를 뒤로 젖혔다가(0.27) 몸을 쭉 뻗어 머리로 쿵(0.47초에 닿음) → 부르르 → 제자리
      const pull = smooth(seg(u, 0, 0.27));
      const hit = smooth(seg(u, 0.27, 0.45));
      const back = smooth(seg(u, 0.8, 1.25));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.stretch = (u < 0.27 ? -0.8 * pull : lerp(-0.8, 1.6, hit)) * (1 - back);
      P.nod = (u < 0.27 ? -0.35 * pull : lerp(-0.35, 0.3, hit)) * (1 - back);
      P.swing = (u < 0.27 ? -0.08 * pull : lerp(-0.08, 0.1, hit)) * (1 - back);
      P.z = lerp(0, 0.012, hit) * (1 - back);
      if (once('thud', 0.47)) C.puffs(core, 0.0, 4, { size: 0.8, spread: 0.02, rise: 0.03 });
      if (u >= 0.47 && u < 0.8) P.rz = 0.05 * wobble(u - 0.47, 7, 30);
      return true;
    }
    if (state === 'skill') {
      // 껍데기 숨기: 더듬이 바짝 → 쏙 숨으며 껍데기를 땅에 꾹 붙임(0.35, 먼지) → 3초 동안 단단히 버팀(가끔 껍데기가 반짝·꿈쩍) → 더듬이 먼저 빼꼼 → 나옴
      const HIT = 0.35, END = HIT + 3;
      P.perk = 1 - smooth(seg(u, 0.1, HIT));
      P.out = 1 - smooth(seg(u, 0.12, HIT)) + smooth(seg(u, END, END + 0.5));
      if (u >= HIT && u < END) {
        const k = u - HIT;
        P.y = -0.002 * Math.exp(-6 * k); // 꾹 눌러앉음
        P.swing = 0.04 * Math.exp(-5 * k) * Math.sin(k * 30); // 내려앉는 반동
        const tap = (k % 1.0) < 0.25 ? Math.sin(((k % 1.0) / 0.25) * PI) : 0; // 1초마다 껍데기가 단단히 꿈쩍
        P.rz = 0.02 * tap * Math.sin(k * 40);
      }
      if (once('guard', HIT)) C.puffs(core, 0.0, 5, { size: 0.45, spread: 0.035, rise: 0.015 });
      if (u > END && u < END + 0.4) P.horn = Math.sin((u - END) * 30) * 0.6;
      if (u > END + 0.4) P.eyes = 'happy';
      return true;
    }
    if (state === 'hit') P.out = 1 - 0.5 * Math.exp(-4 * u);
    if (state === 'die') { P.out = 1 - 0.75 * smooth(seg(u, 0, 0.35)); P.horn = 0; } // 쓰러지기 전에 몸을 껍데기 속으로 움츠림 (옆으로 누운 몸이 길게 삐져나오지 않게)
    return false;
  };

  hooks.apply = (P) => {
    const o = Math.max(0.02, P.out), st = P.stretch;
    bodyPivot.scale.set(o * (1 - 0.04 * st), o * (1 - 0.06 * st), o * (1 + 0.1 * st)); // 숨을 때만 줄어듦 · 걸을 때 앞뒤로 늘었다 줄었다
    bodyPivot.position.set(AP.x, AP.y, AP.z - 0.012 * (1 - o)); // 숨으면 입구 속으로 쑥
    for (const [i, h] of horns.entries()) h.rotation.set(0.2 + P.nod + 0.25 * P.horn * (i ? 1 : -1), 0, (i ? -0.4 : 0.4) * (1 + 0.4 * P.perk)); // 왼쪽은 왼쪽으로, 오른쪽은 오른쪽으로 벌어진 V자
    shell.rotation.x = P.swing;
    shell.rotation.z = 0.5 * P.limp;
  };

  return C.api;
}
