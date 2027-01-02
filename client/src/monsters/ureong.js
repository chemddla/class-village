// 우렁이: 안개 늪 갈대 어귀(Lv31~)의 논우렁이. 진짜 우렁이 모습
// 껍데기: 둥글게 부푼 바퀴가 다섯 번 감아 오르며 뾰족한 원뿔 탑을 쌓는다 (큰 바퀴가 대부분 · 바퀴 사이 골이 깊음)
//   짙은 올리브 초록에 결을 따라 가는 성장선, 꼭대기는 닳아서 옅은 밤색. 입구는 아래를 보고, 숨으면 밤색 뚜껑(동심원 무늬)으로 닫는다
// 몸: 잿빛 밤색에 노란 깨알 점이 박힌 말랑한 발 (밑은 옅은 색) · 앞으로 내민 넓적한 주둥이 · 가늘게 끝이 뾰족한 긴 더듬이 둘
// 걸을 때 몸을 늘였다 줄였다 미끄러지며 지나간 자리에 반짝이는 점액 자국. 특기: 껍데기에 쏙 숨어 뚜껑을 닫았다가 빼꼼 · 공격: 머리로 쿵 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp, outBack } from './forestkit.js';
import { angerPulse } from './anger.js';

export const UREONG_MOTIONS = {
  walk: { label: '걷기 (꿈틀꿈틀)', loop: true },
  hide: { label: '껍데기에 쏙', dur: 2.8 },
  attack: { label: '공격 (머리로 쿵)', dur: 1.5 },
  skill: { label: '스킬 (껍데기 숨기)', dur: 3.9 }, // 0.35초에 숨어 단단해짐 (monskill.js SKILL_HIT) · 3초 동안 버티고 빼꼼 나옴
};

const TOP = 0.12;
const HEAD = { c: [0, 0.018, 0.05], r: [0.014, 0.011, 0.012] }; // 몸 끝 머리 자리 (얼굴을 붙일 자리)

// ── 껍데기: 꼭대기(원점)에서 아래로 내려오며 커지는 나선 관 (자기 닮음: 한 바퀴마다 크기 ×Q) ──
// 관 가운데 c(θ) = s·(R cosθ, −D, R sinθ), s = e^(−kθ) · θ=0 이 입구(가장 큰 바퀴), θ가 커질수록 꼭대기로
const U = 0.029; // 껍데기 크기 (몸 단위)
const R = 0.6, D = 2.0, Q = 0.54, TURNS = 5.2;
const KS = -Math.log(Q) / (PI * 2);
const R_OUT = 0.56, R_IN = 1.0, R_V = 0.66; // 관 단면: 바깥쪽 · 안쪽(축까지 채움) · 위아래 반지름
const FL = 0.7; // 입구 근처에서 관이 살짝 벌어지는 구간
const tubeAt = (th, ph, grow = 1) => {
  const s = Math.exp(-KS * th);
  const fl = 1 + 0.03 * (th < FL ? (1 - th / FL) ** 2 : 0);
  const rin = R_IN * lerp(0.7, 1, smooth(Math.min(1, th / PI))); // 입구 쪽 안벽은 덜 채워 입구를 좁게 (몸 폭 안에 들게)
  const cp = Math.cos(ph);
  const out = new THREE.Vector3(Math.cos(th), 0, Math.sin(th));
  return new THREE.Vector3(R * Math.cos(th), -D, R * Math.sin(th))
    .addScaledVector(out, cp * (cp > 0 ? R_OUT : rin) * fl * grow)
    .addScaledVector(new THREE.Vector3(0, 1, 0), Math.sin(ph) * R_V * fl * grow)
    .multiplyScalar(s * U);
};
const APC = tubeAt(0, 0, 0); // 입구 가운데
const AP_N = new THREE.Vector3(KS * R, -KS * D, -R).normalize(); // 입구가 보는 쪽 (관이 빠져나가는 쪽)

function shellGeometry() {
  const N = 190, M = 20, TH = TURNS * PI * 2;
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  const OLIVE = new THREE.Color('#556035'), DARKO = new THREE.Color('#3a4224'), WORN = new THREE.Color('#9a8460'), LIGHT = new THREE.Color('#7d8752');
  for (let i = 0; i <= N; i++) {
    const k = i / N, th = (0.6 * k + 0.4 * k * k) * TH; // 큰 바퀴는 촘촘히, 콩알만 한 꼭대기는 성기게
    for (let j = 0; j <= M; j++) {
      const ph = (j / M) * PI * 2;
      const v = tubeAt(th, ph);
      pos.push(v.x, v.y, v.z);
      // 바깥 옆구리는 밝은 올리브 · 위(골 쪽)로 갈수록 짙게 · 꼭대기 세 바퀴째부터 닳아 밤색 · 결을 따라 가는 성장선
      const sp = Math.sin(ph), cp = Math.cos(ph);
      c.copy(OLIVE).lerp(LIGHT, Math.max(0, cp) * 0.5 * (1 - Math.max(0, sp)));
      if (sp > 0.55) c.lerp(DARKO, (sp - 0.55) / 0.45 * 0.9); // 바퀴 사이 골
      if (sp < -0.6) c.lerp(DARKO, 0.35);
      const g = Math.sin(th * 23 + Math.sin(th * 3.1) * 2);
      if (g > 0.75) c.multiplyScalar(0.84);
      if (Math.abs(ph - 0.35) < 0.07 || Math.abs(ph + 0.25) < 0.05) c.multiplyScalar(0.86); // 희미한 나선 띠
      c.lerp(WORN, smooth(seg(th, PI * 4.2, PI * 6.5)));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + M + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  // 꼭대기 마개
  const sEnd = Math.exp(-KS * TH);
  const apex = new THREE.SphereGeometry(R_V * sEnd * U * 1.25, 10, 8).translate(R * sEnd * U, -D * sEnd * U, 0);
  // 입구 둘레 (속 판·뚜껑 크기를 맞출 때 씀)
  const ring = [];
  for (let j = 0; j < 40; j++) ring.push(tubeAt(0, (j / 40) * PI * 2));
  const inner = new THREE.CircleGeometry(1, 32);
  return { body, apex, inner, ring };
}

// 굵기가 바뀌는 관: 곡선을 따라 타원 고리를 이어 붙인다 (w 가로 · h 세로, 0~1 자리마다) · paint 가 있으면 꼭짓점 색
function slugGeometry(curve, w, h, n, m, paint = null) {
  const pos = [], col = [], idx = [], up = new THREE.Vector3(0, 1, 0);
  const c = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const k = i / n, p = curve.getPointAt(k), t = curve.getTangentAt(k);
    const side = new THREE.Vector3().crossVectors(t, Math.abs(t.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : up).normalize();
    const vert = new THREE.Vector3().crossVectors(side, t).normalize();
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * PI * 2;
      const v = p.clone().addScaledVector(side, Math.cos(a) * w(k)).addScaledVector(vert, Math.sin(a) * h(k));
      pos.push(v.x, v.y, v.z);
      if (paint) { paint(c, k, a, v); col.push(c.r, c.g, c.b); }
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = i * (m + 1) + j, b = a + m + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.getAttribute('normal'); // 양 끝(한 점에 모이는 곳)은 끝이 향하는 쪽으로
  for (const [i, t] of [[0, curve.getTangentAt(0).negate()], [n, curve.getTangentAt(1)]]) for (let j = 0; j <= m; j++) N.setXYZ(i * (m + 1) + j, t.x, t.y, t.z);
  return g;
}
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

export function createUreong({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '우렁이', motions: UREONG_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SHELL = mat('#ffffff', 0.45);
  SHELL.vertexColors = true;
  const SKIN = mat('#ffffff', 0.8);
  SKIN.vertexColors = true;
  const INSIDE = mat('#6a6156', 0.85); // 입구 속은 몸이 꽉 채운 빛깔 (숨었을 땐 뚜껑이 덮음)
  const OPER = mat('#7a5530', 0.5);
  const OPER_L = mat('#4e3520', 0.6);

  // ── 껍데기 자리: 입구는 아래(몸 등)를 보고 탑은 뒤로 비스듬히 솟음 ──
  const AP = new THREE.Vector3(0, 0.013, -0.008); // 몸 등 위 입구 가운데
  const shell = new THREE.Group(); // 입구 가운데를 축으로 (휘둘러도 몸과 입구가 떨어지지 않게)
  const SHELL_AT = new THREE.Vector3(0.0055, 0.002, 0.004); // 입구가 옆으로 비켜 있어 껍데기가 한쪽으로 쏠리므로, 껍데기 한가운데가 몸 위에 오게 옮김
  shell.position.copy(AP).add(SHELL_AT);
  core.add(shell);
  const orient = new THREE.Group();
  shell.add(orient);
  {
    const nW = new THREE.Vector3(0.12, -0.9, -0.42).normalize(); // 입구가 볼 쪽: 아래 조금 뒤 (탑이 45도로 솟으려면 입구는 축과 거의 직각이라)
    const aW = new THREE.Vector3(0.08, 0.72, -0.68); // 탑이 솟을 쪽: 뒤로 비스듬히 위
    const yL = new THREE.Vector3(0, 1, 0);
    const frame = (n, a) => { const e2 = a.clone().addScaledVector(n, -a.dot(n)).normalize(); return new THREE.Matrix4().makeBasis(n, e2, new THREE.Vector3().crossVectors(n, e2)); };
    const L = frame(AP_N.clone(), yL), W = frame(nW, aW.normalize());
    orient.quaternion.setFromRotationMatrix(W.multiply(L.transpose()));
  }
  const coilG = new THREE.Group();
  coilG.position.copy(APC).negate(); // 입구 가운데가 축 자리에 오게
  orient.add(coilG);
  const G = shellGeometry();
  add(G.body, SHELL, coilG, '껍데기', 0.0015);
  add(G.apex, SHELL, coilG, '껍데기 끝', 0.0012);
  // 입구 속 (어두움): 입구 둘레에 딱 맞는 타원 판을 조금 안쪽에
  const apU = new THREE.Vector3(0, 1, 0), apS = new THREE.Vector3().crossVectors(AP_N, apU).normalize(), apV = new THREE.Vector3().crossVectors(AP_N, apS).normalize(); // 오른손 축 (apS × apV = 입구 방향)
  const apW = Math.max(...G.ring.map((v) => Math.abs(v.clone().sub(APC).dot(apS)))), apH = Math.max(...G.ring.map((v) => Math.abs(v.clone().sub(APC).dot(apV))));
  const apBasis = new THREE.Matrix4().makeBasis(apS, apV, AP_N);
  // 입구를 채운 몸 살: 납작한 판이면 낮은 각도에서 날개처럼 보여서, 입구 밖으로 볼록 차오른 반구로
  const inside = add(new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, 0, PI / 2).rotateX(PI / 2), INSIDE, coilG, '껍데기 속', 0.001);
  inside.quaternion.setFromRotationMatrix(apBasis);
  inside.position.copy(APC).addScaledVector(AP_N, -0.0008);
  const INSIDE_D = Math.min(apW, apH) * 0.55;
  inside.scale.set(apW * 0.97, apH * 0.97, INSIDE_D);
  // 뚜껑: 숨으면 입구를 닫는 밤색 판 (동심원 결)
  const oper = new THREE.Group();
  oper.quaternion.setFromRotationMatrix(apBasis);
  oper.position.copy(APC).addScaledVector(AP_N, 0.0004);
  coilG.add(oper);
  add(new THREE.CircleGeometry(1, 32), OPER, oper, '뚜껑', 0.0008).scale.set(apW * 0.95, apH * 0.95, 1);
  for (const k of [0.32, 0.58, 0.8]) {
    const r = add(new THREE.RingGeometry(k - 0.035, k, 32).translate(0.12 * (1 - k), -0.1 * (1 - k), 0.0002), OPER_L, oper, '뚜껑 결', 0);
    r.userData.noOutline = true;
    r.scale.set(apW * 0.95, apH * 0.95, 1);
  }
  oper.visible = false;

  // ── 몸: 꼬리 → 껍데기 밑 → 목 → 넓적한 주둥이 머리까지 한 덩어리 ──
  const bodyPivot = new THREE.Group(); // 입구 가운데: 숨을 때 몸이 이 점으로 빨려 들어간다
  bodyPivot.position.copy(AP);
  core.add(bodyPivot);
  const body = new THREE.Group();
  body.position.copy(AP).negate();
  bodyPivot.add(body);
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.004, -0.05), new THREE.Vector3(0, 0.0055, -0.028), new THREE.Vector3(0, 0.007, -0.006),
    new THREE.Vector3(0, 0.0085, 0.014), new THREE.Vector3(0, 0.012, 0.03), new THREE.Vector3(0, 0.016, 0.042), new THREE.Vector3(0, 0.018, 0.05), new THREE.Vector3(0, 0.0175, 0.062)]);
  const prof = (k, pts) => { for (let i = 1; i < pts.length; i++) if (k <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], smooth(seg(k, pts[i - 1][0], pts[i][0]))); return pts.at(-1)[1]; };
  const capEnd = (k) => Math.sqrt(Math.max(0, 1 - (smooth(seg(k, 0.9, 1)) ** 2))) * Math.sqrt(Math.max(0, 1 - (1 - smooth(seg(k, 0, 0.07))) ** 2));
  const LEN = path.getLength();
  const smax = (a, b, r) => { const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (b - a)) / r)); return a + (b - a) * h + r * h * (1 - h); };
  const headR = (k, r) => { const d = (k * LEN - (LEN - HEAD.r[2])) / HEAD.r[2]; return r * Math.sqrt(Math.max(0, 1 - d * d)); };
  const neckW = (k) => prof(k, [[0, 0.005], [0.2, 0.021], [0.42, 0.027], [0.62, 0.017], [0.8, 0.012], [1, 0.012]]) * capEnd(k); // 껍데기 밑은 넓적한 발 (입구를 받침)
  const neckH = (k) => prof(k, [[0, 0.0025], [0.2, 0.0065], [0.45, 0.0085], [0.62, 0.011], [0.8, 0.01], [1, 0.009]]) * capEnd(k);
  const mix2 = (a, b) => Math.min(smax(a, b, 0.006), a + b);
  const bodyW = (k) => mix2(neckW(k), headR(k, HEAD.r[0]));
  const bodyH = (k) => mix2(neckH(k), headR(k, HEAD.r[1]));
  // 빛깔: 등 잿빛 밤색에 노란 깨알 점 · 옆구리 아래와 발바닥은 옅게 · 주둥이 앞은 살짝 밝게
  const TOPC = new THREE.Color('#6a6156'), SOLE = new THREE.Color('#b0a692'), DOT = new THREE.Color('#d8c27a'), SNOUT = new THREE.Color('#857b6c');
  add(slugGeometry(path, bodyW, bodyH, 80, 20, (c, k, a, v) => {
    const sa = Math.sin(a);
    c.copy(TOPC).lerp(SOLE, smooth(clamp01((-sa - 0.1) / 0.6)));
    if (k > 0.86) c.lerp(SNOUT, smooth(seg(k, 0.86, 0.95)) * 0.8);
    if (sa > -0.2 && hash(Math.round(v.x * 900), Math.round(v.y * 900), Math.round(v.z * 900)) > 0.92) c.lerp(DOT, 0.6);
  }), SKIN, body, '몸', 0.0015);
  C.makeFace({ parent: body, ...HEAD }, { eye: 0.0095, gap: 0.0058, y: HEAD.c[1] + 0.0025, sclera: 1.14, mouthY: HEAD.c[1] - 0.0045, mouthW: 0.006, blush: [0.0088, HEAD.c[1] - 0.0024, 0.0062] });
  // 더듬이: 머리 위 양옆에서 뻗어 끝으로 갈수록 가늘고 뾰족 (살짝 바깥으로 휨)
  const hornCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.011, 0.006), new THREE.Vector3(0.002, 0.022, 0.014), new THREE.Vector3(0.004, 0.03, 0.025)]);
  const hornR = (k) => lerp(0.0021, 0.0005, k) * Math.sqrt(Math.max(0, 1 - smooth(seg(k, 0.93, 1)) ** 2) * 0.9 + 0.1);
  const horns = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0062, HEAD.c[1] + 0.006, HEAD.c[2] - 0.001);
    body.add(g);
    const geo = slugGeometry(hornCurve, hornR, hornR, 12, 6, (c, k) => c.copy(TOPC).lerp(SNOUT, k * 0.6));
    if (s < 0) geo.scale(-1, 1, 1);
    if (s < 0) { const idx = geo.getIndex().array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } geo.computeVertexNormals(); }
    add(geo, SKIN, g, '더듬이', 0.0008);
    return g;
  });

  const headTip = new THREE.Group(); // 머리 앞 끝 (박치기 먼지 자리)
  headTip.position.set(0, 0, HEAD.c[2] + 0.014);
  body.add(headTip);

  hooks.lie = 0.035;
  hooks.topY = 0.07; // 느낌표는 껍데기 꼭대기 위에
  hooks.sweatAt = [0.03, 0.07, 0.02];
  hooks.breath = 2.4;
  const bit = new THREE.TetrahedronGeometry(0.0035);
  const BITM = mat('#556035', 0.5);
  hooks.hitFx = () => C.chips(bit, [BITM], shell, 0.03, 3, 0.25);
  hooks.dieFx = () => C.chips(bit, [BITM, OPER], shell, 0.03, 6, 0.3);

  // ── 점액 자국: 지나간 자리에 반짝이는 길쭉한 얼룩이 남았다 스르르 마름 (효과 묶음 C.fx 에 · 몸 크기 배율) ──
  const FX = C.fx;
  const fxK = () => C.at(C.root, 1, 0, 0).distanceTo(C.at(C.root, 0, 0, 0));
  const ground = () => C.at(C.root, 0, 0, 0).y;
  const SLIME = new THREE.CircleGeometry(1, 18).rotateX(-PI / 2);
  const slimes = [];
  let slN = 0;
  function slime(z, { w = 0.012, l = 0.02, life = 2.2, op = 0.4 } = {}) {
    const K = fxK(), p = C.at(core, 0, 0, z), f = C.forward();
    const m = new THREE.MeshBasicMaterial({ color: '#e6f2f2', transparent: true, opacity: 0, depthWrite: false });
    const o = new THREE.Mesh(SLIME, m);
    o.userData.noOutline = true;
    o.renderOrder = 1;
    slN = (slN + 1) % 20;
    o.position.set(p.x, ground() + (0.0006 + slN * 0.00003) * K, p.z);
    o.rotation.y = Math.atan2(f.x, f.z);
    o.scale.set(w * K, 1, l * K);
    FX.add(o);
    slimes.push({ o, m, age: 0, life, op });
  }
  function updateSlime(dt) {
    for (let i = slimes.length - 1; i >= 0; i--) {
      const q = slimes[i];
      q.age += dt;
      const r = q.age / q.life;
      if (r >= 1) { FX.remove(q.o); q.m.dispose(); slimes.splice(i, 1); continue; }
      q.m.opacity = q.op * Math.min(1, q.age / 0.15) * (1 - r) ** 1.5;
    }
  }

  hooks.pose = (P, { state, u, t, once }) => {
    P.out = 1; P.stretch = 0; P.horn = 0; P.swing = 0; P.nod = 0; P.lid = 0; P.lean = 0; P.hornLen = 1; P.rock = 0; // 몸이 나온 정도 · 몸 늘임(-1~1) · 더듬이 까딱 · 껍데기 기울임 · 더듬이 앞뒤 · 뚜껑 닫힘 · 머리 들기(−) · 더듬이 길이 · 껍데기 좌우 흔들
    P.sy = 1; P.sxz = 1; // 숨쉬기로 몸 전체가 커졌다 작아졌다 하지 않게
    if (state === 'idle') {
      // 더듬이를 번갈아 까딱 · 가끔 주둥이를 내밀어 두리번
      P.horn = Math.sin(t * 2.4) * 0.5;
      P.nod = 0.06 * Math.sin(t * 1.3);
      const c = t % 6;
      if (c > 3.5 && c < 5) { const k = Math.sin(seg(c, 3.5, 5) * PI); P.stretch = 0.35 * k; P.ry = 0.18 * k * Math.sin(seg(c, 3.5, 5) * PI * 2); }
      return true;
    }
    if (state === 'walk') {
      // 몸을 앞으로 쭉 늘였다가 껍데기를 끌어당기며 줄임. 껍데기는 살짝 늦게 따라오며 까딱 · 늘일 때마다 꼬리 뒤에 점액 자국
      const f = (u * 0.9) % 1, w = Math.sin(f * PI * 2);
      P.stretch = w;
      P.swing = -0.05 * Math.sin(f * PI * 2 - 1.2);
      P.nod = 0.08 * Math.sin(f * PI * 2 + 0.8);
      P.horn = Math.sin(u * 4) * 0.4;
      if (once(`sl${Math.floor(u * 0.9)}`, 0)) slime(-0.035);
      return true;
    }
    if (state === 'hide') {
      // 쏙 숨으며 뚜껑 닫힘 → 껍데기만 바르르 → 뚜껑 열리고 빼꼼 더듬이 먼저 → 쭉 나옴
      P.out = 1 - smooth(seg(u, 0.05, 0.3)) + smooth(seg(u, 1.6, 2.3));
      P.lid = smooth(seg(u, 0.2, 0.32)) * (1 - smooth(seg(u, 1.62, 1.76))); // 뚜껑은 몸이 나오기 시작할 때 열림 (빈 구멍이 보이지 않게)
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
      P.lean = (u < 0.27 ? -0.12 * pull : lerp(-0.12, 0.07, hit)) * (1 - back); // 머리를 쳐들었다가 내려찍음
      P.hornLen = 1 - 0.35 * pull * (1 - hit); // 힘줄 때 더듬이 움츠림
      if (once('thud', 0.47)) { C.puffs(headTip, 0.0, 4, { size: 0.6, spread: 0.015, rise: 0.025 }); slime(0.03, { w: 0.016, l: 0.02 }); }
      if (u >= 0.47 && u < 0.8) P.rz = 0.05 * wobble(u - 0.47, 7, 30);
      return true;
    }
    if (state === 'skill') {
      // 껍데기 숨기: 더듬이 바짝 → 쏙 숨으며 뚜껑 탁 닫고 껍데기를 땅에 꾹 붙임(0.35, 먼지) → 3초 동안 단단히 버팀 → 뚜껑 열고 더듬이 먼저 빼꼼 → 나옴
      const HIT = 0.35, END = HIT + 3;
      P.perk = 1 - smooth(seg(u, 0.1, HIT));
      P.out = 1 - smooth(seg(u, 0.12, HIT)) + smooth(seg(u, END, END + 0.5));
      P.lid = smooth(seg(u, 0.25, HIT)) * (1 - smooth(seg(u, END - 0.1, END)));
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
    if (state === 'notice') {
      // 깜짝: 더듬이가 쏙 움츠러들며 몸이 껍데기 쪽으로 움찔 → 껍데기가 들썩 → 더듬이를 쭉 세워 두리번
      const flinch = smooth(seg(u, 0, 0.1)) * (1 - smooth(seg(u, 0.25, 0.55)));
      P.out = 1 - 0.3 * flinch;
      P.hornLen = 1 - 0.6 * flinch + 0.15 * smooth(seg(u, 0.45, 0.65)) * (1 - seg(u, 1.0, 1.3));
      P.swing = -0.06 * flinch + 0.04 * Math.exp(-6 * Math.max(0, u - 0.1)) * Math.sin(Math.max(0, u - 0.1) * 28);
      P.lean = -0.08 * smooth(seg(u, 0.4, 0.6)) * (1 - seg(u, 1.0, 1.3)); // 머리 들고 쳐다봄
      P.horn = u > 0.6 && u < 1.2 ? 0.5 * Math.sin((u - 0.6) * 12) : 0;
      const surprise = u < 0.08 ? 0 : u < 1.0 ? 1 : 1 - seg(u, 1.0, 1.3);
      P.eyeS = 1 + 0.3 * surprise;
      P.blink = 1;
      P.mouth = surprise > 0.5 ? 'o' : P.mouth;
      P.bang = u < 0.1 ? 0 : u < 1.0 ? outBack(seg(u, 0.1, 0.28)) : 1 - seg(u, 1.0, 1.3);
      P.perk = surprise;
      return true;
    }
    if (state === 'angry') {
      // 더듬이를 앞으로 바짝 세우고 껍데기를 좌우로 덜컥덜컥 흔들며 발을 탁탁 구름 (폴짝 뛰지 않음)
      const crouch = smooth(seg(u, 0, 0.14)) * (1 - seg(u, 0.14, 0.22));
      const puff = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1)));
      const shake = smooth(seg(u, 0.16, 0.24)) * (1 - smooth(seg(u, 0.78, 0.88)));
      P.out = 1 - 0.2 * crouch;
      P.rock = Math.sin(u * 38) * 0.1 * shake;
      P.stretch = -0.4 * crouch + 0.3 * puff + 0.25 * Math.sin(u * 26) * shake;
      P.lean = -0.06 * puff;
      P.nod = -0.25 * puff;
      P.hornLen = 1 - 0.3 * crouch + 0.1 * puff;
      P.eyes = 'angry';
      P.blink = 1;
      P.mouth = 'grit';
      P.anger = angerPulse(u - 0.14, t);
      P.red = 0.18 * puff; // 껍데기가 누렇게 변하지 않을 만큼만
      P.perk = puff;
      if (once('stomp', 0.3)) C.puffs(core, 0.0, 3, { size: 0.5, spread: 0.03, rise: 0.012 });
      if (once('stomp2', 0.6)) C.puffs(core, 0.0, 3, { size: 0.5, spread: 0.03, rise: 0.012 });
      return true;
    }
    if (state === 'hit') {
      // 번쩍 → 몸을 껍데기 속으로 움찔 쏙 · 뒤로 살짝 밀림 · 껍데기 덜컹 → 조심스레 다시 나옴
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      const w = wobble(u, 6, 26);
      P.sy = 1 - 0.1 * w;
      P.sxz = 1 + 0.05 * w;
      P.out = 1 - 0.55 * Math.exp(-5 * u) * Math.min(1, u / 0.05);
      P.hornLen = 1 - 0.7 * Math.exp(-4 * u) * Math.min(1, u / 0.04);
      P.z = -0.012 * Math.sin(Math.min(1, u / 0.6) * PI);
      P.swing = -0.08 * Math.exp(-6 * u) * Math.sin(Math.min(1, u / 0.05) * PI / 2);
      P.rock = 0.06 * wobble(u, 5, 22) * Math.min(1, u / 0.03);
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
      return true;
    }
    if (state === 'die') {
      // 번쩍 → 몸을 껍데기 속으로 쏙 · 뚜껑 닫음 → 껍데기가 뛰지 않고 옆으로 데굴 넘어져 쿵 (살짝 되튐) → 어질어질 → 펑
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const w = wobble(u, 6, 26); P.sy = 1 - 0.12 * w; P.sxz = 1 + 0.06 * w;
      P.out = 1 - 0.97 * smooth(seg(u, 0, 0.3));
      P.lid = smooth(seg(u, 0.2, 0.32));
      P.hornLen = 1 - 0.8 * smooth(seg(u, 0, 0.2));
      const j = seg(u, 0.3, 0.62), after = Math.max(0, u - 0.62);
      P.rz = (PI / 2) * (j * j) - (u > 0.62 ? 0.12 * Math.sin(after * 18) * Math.exp(-6 * after) : 0);
      P.y = hooks.lie * smooth(j);
      if (once('thud', 0.62)) C.puffs(core, 0.0, 4, { size: 0.5, spread: 0.03, rise: 0.015 });
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.mouth = 'wavy';
      P.blink = 1;
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('puff', 1.4)) { C.puffs(core, 0.05, 7); hooks.dieFx(); }
      return true;
    }
    return false;
  };

  hooks.apply = (P, { dt = 0 }) => {
    updateSlime(Math.min(0.05, dt));
    const o = Math.max(0.02, P.out), st = P.stretch;
    bodyPivot.scale.set(o * (1 - 0.04 * st), o * (1 - 0.06 * st), o * (1 + 0.1 * st)); // 숨을 때만 줄어듦 · 걸을 때 앞뒤로 늘었다 줄었다
    bodyPivot.position.set(AP.x + SHELL_AT.x * (1 - o), AP.y, AP.z - 0.012 * (1 - o) + 0.0042 * st * o); // 숨으면 입구 속으로 쑥 · 늘일 때는 꼬리는 제자리, 머리만 앞으로
    bodyPivot.rotation.x = P.lean;
    bodyPivot.visible = P.out > 0.05;
    for (const [i, h] of horns.entries()) {
      h.rotation.set(0.15 + P.nod + 0.25 * P.horn * (i ? 1 : -1), 0, (i ? -0.32 : 0.32) * (1 + 0.4 * P.perk));
      h.scale.setScalar(Math.max(0.2, P.hornLen)); // 놀라면 더듬이가 쏙 움츠러듦
    }
    shell.position.copy(AP).add(SHELL_AT);
    shell.rotation.x = P.swing;
    shell.rotation.z = 0.5 * P.limp + P.rock;
    inside.scale.z = Math.max(0.0001, INSIDE_D * clamp01(P.out * 1.6 - 0.1)); // 숨으면 살도 쏙
    oper.visible = P.lid > 0.01;
    oper.scale.setScalar(Math.max(0.001, P.lid));
  };

  return C.api;
}
const clamp01 = (x) => Math.max(0, Math.min(1, x));
