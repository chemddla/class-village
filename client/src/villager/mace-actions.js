// 성전사 메이스 동작 (한 손): 기본 공격 3타 · 심판의 일격. 무거운 쇠망치처럼 크게 치켜들어 잠깐 버텼다가 온몸으로 휘두른다
// 방향은 몸 기준: x+ 왼쪽 · y+ 위 · z+ 앞 (healer-actions.js 와 같은 한 손 쥐기 키)
import * as THREE from 'three';
import { ACTIONS, ARM_REST, POSE } from './actions.js';
import { READY, CARRY, SLAM_UP, SLAM_SPIN, swingCross, flipSlam, pray } from './healer-actions.js';

const { kf, mix, unit, crouch, wideStance, legs, sm, key, swordLeftArm } = POSE;

// 초: 다 치켜든 때 up · 버틴 때 hold · 맞는 때 hit · 넘긴 끝 end · 다음 타로 넘어가는 때 next · 길이 dur · power: 한 대 세기 (배)
// 게임에서는 이 박자의 0.85배로 느리게 친다 (character.js MACE_RATE): 세 타 2.16초에 5배 = 나무 십자가 초당 세기의 0.85배. 맞아도 끊기지 않는 값
export const MACE = [
  { up: 0.22, hold: 0.29, hit: 0.38, end: 0.48, next: 0.56, dur: 0.95, power: 1.45 },
  { up: 0.21, hold: 0.28, hit: 0.38, end: 0.48, next: 0.56, dur: 0.95, power: 1.45 },
  { up: 0.27, hold: 0.36, hit: 0.46, end: 0.52, next: 0.72, dur: 1.15, power: 2.1 },
];
// [팔 방향, 뻗은 길이, 메이스 방향, 팔꿈치 쪽]
// 땅 찍기: 무거워서 살짝 튀었다가 땅에 도로 얹혀 있다 (십자가처럼 가볍게 튕겨 떠 있지 않게)
const DOWN = [[-0.02, -1, 0.6], 0.2165, [0, -0.78, 0.7], [-0.8, -0.5, -0.2]];
const BOUNCE = [[-0.02, -0.96, 0.66], 0.213, [0, -0.66, 0.78], [-0.8, -0.5, -0.2]];
const AFTER = [[0.07, BOUNCE], [0.15, DOWN]];
const LAND_AT = [[-0.02, -1, 0.62], 0.2165, [0, -0.72, 0.76], [-0.8, -0.5, -0.2]]; // 3타: 몸을 더 깊이 숙이므로 메이스를 조금 덜 기울인다
// 세 타는 한 줄로 이어진 길 하나다 (초: 1타 0 · 2타 AT[1] · 3타 AT[2] 부터). 키 사이를 곡선으로 이어 빠르기가 끊기지 않고, 다음 타는 앞 타의 길을 그대로 이어 간다.
// 골반 → 허리 → 팔 → 메이스 머리 순서로 조금씩 늦게 따라와, 온몸이 한꺼번에 멈추는 때가 없다
const AT = [0, MACE[0].next, MACE[0].next + MACE[1].next];
// 키 [초, 값 또는 [값들]] 을 지나는 부드러운 곡선. still: 가장 큰·작은 키에서 넘치지 않게 잠깐 멎는다 (몸·발), 아니면 둥글게 지나간다 (팔·메이스 방향). thud: 이 초의 키에서는 달려온 빠르기 그대로 부딪쳐 딱 멎는다 (땅 찍기: 땅속으로 더 내려가지 않게)
function track(keys, still = true, thud = -1) {
  const T = keys.map((k) => k[0]), Y = keys.map((k) => [].concat(k[1])), n = T.length;
  const D = Y.map((y, i) => y.map((_, c) => {
    if (i === 0 || i === n - 1) return 0;
    const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], a = (y[c] - Y[i - 1][c]) / h0, b = (Y[i + 1][c] - y[c]) / h1;
    if (still) return a * b <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
    return (a * h1 + b * h0) / (h0 + h1);
  }));
  const In = D.map((d, i) => (T[i] === thud ? d.map((_, c) => (Y[i][c] - Y[i - 1][c]) / (T[i] - T[i - 1])) : d)), Out = D.map((d, i) => (T[i] === thud ? d.map(() => 0) : d));
  return (t) => {
    if (t <= T[0]) return Y[0];
    if (t >= T[n - 1]) return Y[n - 1];
    let i = 0;
    while (t > T[i + 1]) i += 1;
    const h = T[i + 1] - T[i], s = (t - T[i]) / h, s2 = s * s, s3 = s2 * s;
    return Y[i].map((y, c) => (2 * s3 - 3 * s2 + 1) * y + (s3 - 2 * s2 + s) * h * Out[i][c] + (3 * s2 - 2 * s3) * Y[i + 1][c] + (s3 - s2) * h * In[i + 1][c]);
  };
}
// 팔: [초, 팔 방향, 뻗은 길이, 메이스 방향, 팔꿈치 쪽]. REST 는 평소 들고 다니는 자세와 같아 쥐고 놓을 때 튀지 않는다
const REST = [[-0.56, -0.77, 0.3], 0.2155, [-0.08, 0.985, 0.15], [-0.12, -0.27, -0.95]];
const ARM = [
  [0, ...REST],
  // 1타: 오른쪽 어깨 뒤에서 왼쪽 아래로 비스듬히 내려친다
  [0.1, [-0.8, -0.1, 0.4], 0.207, [-0.35, 0.9, 0.1], [-0.65, -0.55, -0.5]],
  [0.21, [-0.72, 0.64, -0.18], 0.205, [-0.3, 0.72, -0.62], [-1, -0.25, 0.1]],
  [0.285, [-0.67, 0.72, -0.28], 0.205, [-0.18, 0.62, -0.77], [-1, -0.25, 0.1]],
  [0.338, [-0.5, 0.42, 0.72], 0.21, [-0.45, 0.85, 0.15], [-1, -0.4, 0]],
  [0.38, [0.02, -0.25, 1], 0.2165, [0.12, -0.02, 1], [-0.9, -0.5, -0.1]],
  [0.43, [0.42, -0.52, 0.75], 0.212, [0.65, -0.38, 0.66], [-0.75, -0.65, -0.1]],
  [0.5, [0.62, -0.55, 0.58], 0.206, [0.93, -0.32, 0.2], [-0.7, -0.7, -0.1]],
  // 2타: 그대로 왼쪽 뒤로 돌려 감았다가 오른쪽으로 크게 후려친다
  [0.66, [0.76, -0.34, 0.55], 0.202, [0.98, 0.02, -0.15], [-0.55, -0.85, 0]],
  [0.79, [0.82, -0.04, 0.52], 0.2, [0.86, 0.32, -0.4], [-0.4, -1, 0.1]],
  [0.85, [0.8, 0, 0.56], 0.202, [0.84, 0.34, -0.42], [-0.4, -1, 0.1]],
  [0.9, [0.5, -0.1, 0.86], 0.21, [0.88, 0.16, 0.45], [-0.45, -1, 0.05]],
  [0.94, [-0.05, -0.2, 1], 0.2165, [0.12, 0, 1], [-0.5, -1, 0]],
  [0.99, [-0.66, -0.14, 0.74], 0.214, [-0.6, 0.06, 0.8], [-0.45, -1, -0.15]],
  [1.07, [-0.96, -0.02, 0.25], 0.21, [-0.97, 0.12, -0.15], [-0.4, -1, -0.3]],
  // 3타: 오른쪽 뒤로 크게 돌려 머리 위까지 치켜들었다가 땅을 쿵
  [1.2, [-0.95, 0.2, -0.02], 0.206, [-0.78, 0.35, -0.52], [-0.7, -0.75, -0.2]],
  [1.34, [-0.8, 0.68, -0.02], 0.205, [-0.55, 0.65, -0.6], [-1, -0.35, 0.05]],
  [1.455, [-0.68, 0.88, -0.04], 0.205, [-0.38, 0.7, -0.76], [-1, -0.25, 0.1]],
  [1.526, [-0.45, 0.45, 0.78], 0.21, [-0.35, 0.88, 0.3], [-1, -0.4, 0]],
  [1.58, ...LAND_AT], [1.65, ...BOUNCE], [1.74, ...LAND_AT], [1.86, ...LAND_AT],
  [2.03, [-0.32, -0.88, 0.5], 0.213, [-0.04, 0.25, 0.97], [-0.5, -0.4, -0.65]],
  [2.2, ...REST], [2.27, ...REST],
].map(([t, ...v]) => [t, v.flatMap((x) => (Array.isArray(x) ? unit(x) : x))]);
const armAt = track(ARM, false, 1.58), REST_ARM = ARM[0][1];
// 3타에 이어 치는 1타: 땅을 찍은 자세에서 오른쪽 바깥으로 돌려 치켜든다 (LOOP: 3타가 1타로 넘어가는 때)
const LOOP = AT[2] + MACE[2].next;
const armLoop = track([[0, armAt(LOOP)], [0.11, [...unit([-0.75, -0.3, 0.7]), 0.207, ...unit([-0.45, 0.3, 0.84]), ...unit([-0.9, -0.5, -0.1])]], ...ARM.filter((k) => k[0] > 0.2)], false);
// 몸 (골반이 먼저, 허리가 뒤따른다). 비틀기는 왼쪽 +
const BODY = {
  hip: track([[0, 0], [0.19, -0.78], [0.27, -0.84], [0.35, -0.1], [0.42, 0.55], [0.52, 0.66], [0.8, 0.88], [0.91, 0.1], [0.98, -0.62], [1.08, -0.78], [1.3, -0.66], [1.46, -0.5], [1.56, 0.12], [1.66, 0.28], [1.86, 0.26], [2.2, 0]]),
  spine: track([[0, 0], [0.22, -0.82], [0.295, -0.92], [0.38, -0.05], [0.46, 0.7], [0.57, 0.78], [0.83, 0.9], [0.94, 0], [1.02, -0.8], [1.13, -0.9], [1.33, -0.62], [1.49, -0.5], [1.58, 0.1], [1.7, 0.22], [1.88, 0.2], [2.24, 0]]),
  lean: track([[0, 0], [0.2, -0.16], [0.29, -0.24], [0.38, 0.32], [0.47, 0.5], [0.62, 0.34], [0.84, 0.12], [0.94, 0.32], [1.02, 0.36], [1.22, 0], [1.4, -0.34], [1.49, -0.42], [1.58, 0.64], [1.66, 0.62], [1.76, 0.7], [1.88, 0.67], [2.24, 0]]),
  side: track([[0, 0], [0.26, 0.16], [0.42, -0.14], [0.6, -0.1], [0.84, -0.2], [0.96, 0.1], [1.06, 0.2], [1.3, 0.1], [1.5, 0.08], [1.6, 0], [2.27, 0]]), // 옆으로 기울기 (오른쪽 +)
  x: track([[0, 0], [0.24, -0.05], [0.4, 0.034], [0.6, 0.042], [0.82, 0.054], [0.96, -0.034], [1.1, -0.05], [1.44, -0.04], [1.58, 0.014], [1.88, 0.012], [2.24, 0]]), // 몸무게를 옮겨 싣는 자리
  z: track([[0, 0], [0.24, -0.038], [0.4, 0.03], [0.56, 0.03], [0.8, -0.012], [0.96, 0.03], [1.12, 0.022], [1.44, -0.028], [1.6, 0.026], [1.88, 0.022], [2.24, 0]]),
  y: track([[0, 0], [0.13, -0.045], [0.27, -0.022], [0.39, -0.074], [0.5, -0.066], [0.68, -0.05], [0.83, -0.068], [0.95, -0.05], [1.05, -0.062], [1.18, -0.062], [1.44, -0.006], [1.6, -0.084], [1.7, -0.074], [1.88, -0.074], [2.24, 0]]),
  hop: track([[0, 0], [1.36, 0], [1.48, 0.045], [1.57, 0], [2.27, 0]]), // 3타: 치켜들며 살짝 뛰어올라 온몸으로 떨어진다
};
// 빈 왼팔: 메이스와 반대로 [벌리기, 앞뒤(앞 -), 팔꿈치]
const LEFT = track([[0, [ARM_REST, 0, -0.08]], [0.23, [0.85, -1.15, -0.45]], [0.29, [0.88, -1.2, -0.42]], [0.4, [0.95, 0.35, -0.95]], [0.52, [0.9, 0.55, -0.9]], [0.82, [0.75, 0.35, -1.05]], [0.95, [1.05, -0.5, -0.5]], [1.08, [1.1, -0.75, -0.35]],
  [1.3, [0.95, -1.1, -0.4]], [1.48, [0.92, -1.3, -0.35]], [1.6, [1.05, 0.45, -0.75]], [1.88, [0.95, 0.4, -0.7]], [2.24, [ARM_REST, 0, -0.08]]]);
// 발 [옆, 앞, 들린 높이, 발끝 방향(왼쪽 +), 뒤꿈치 들기]. 1타 왼발 · 2타 오른발 · 3타 왼발을 내디디고, 디딘 발은 몸이 나아가는 만큼(main.js SWING_STEP) 뒤로 남아 발끝으로 돌며 뒤꿈치가 들린다
const STAND = [0.052, 0, 0, 0, 0], STAND_R = [-0.052, 0, 0, 0, 0];
const FOOT = {
  L: track([[0, STAND], [0.06, [0.057, 0.005, 0.01, 0, 0.1]], [0.22, [0.075, 0.05, 0.085, -0.12, 0.25]], [0.29, [0.084, 0.07, 0.08, -0.1, 0.1]], [0.375, [0.107, 0.1, 0, 0.12, 0]], [0.44, [0.107, 0.085, 0, 0.25, 0]], [0.74, [0.103, 0.075, 0, 0.35, 0]],
    [0.86, [0.098, 0.0, 0, 0.1, 0.12]], [0.94, [0.093, -0.055, 0, -0.35, 0.45]], [1.0, [0.093, -0.08, 0, -0.55, 0.6]], [1.14, [0.093, -0.08, 0, -0.55, 0.55]], [1.28, [0.080, 0.0, 0.055, -0.3, 0.4]], [1.44, [0.075, 0.06, 0.1, -0.1, 0.2]], [1.5, [0.084, 0.075, 0.085, 0, 0.1]],
    [1.575, [0.116, 0.1, 0, 0.15, 0]], [1.64, [0.116, 0.085, 0, 0.15, 0]], [1.95, [0.112, 0.078, 0, 0.15, 0]], [2.08, [0.080, 0.035, 0.018, 0.06, 0.12]], [2.22, STAND]]),
  R: track([[0, STAND_R], [0.1, [-0.080, -0.02, 0.012, -0.35, 0]], [0.18, [-0.098, -0.03, 0, -0.7, 0]], [0.29, [-0.098, -0.045, 0, -0.65, 0.05]], [0.38, [-0.093, -0.075, 0, -0.1, 0.45]], [0.45, [-0.089, -0.085, 0, 0.2, 0.62]], [0.6, [-0.084, -0.085, 0, 0.25, 0.6]],
    [0.72, [-0.075, -0.03, 0.045, 0.2, 0.4]], [0.84, [-0.080, 0.05, 0.06, 0.1, 0.15]], [0.93, [-0.103, 0.1, 0, -0.15, 0]], [1.0, [-0.103, 0.085, 0, -0.4, 0]], [1.36, [-0.098, 0.065, 0, -0.45, 0]], [1.46, [-0.093, 0.02, 0, -0.35, 0.35]], [1.56, [-0.093, -0.055, 0, -0.1, 0.5]], [1.64, [-0.093, -0.08, 0, 0, 0.62]],
    [1.88, [-0.093, -0.08, 0, 0, 0.58]], [2.0, [-0.075, -0.045, 0.014, -0.03, 0.3]], [2.14, STAND_R]]),
};
// 발을 디딘 자리에 두고 골반이 그 위에서 돌고 옮겨 가게 다리를 굽힌다 (허벅지·종아리 0.1 씩, 발목 높이 0.05, 발볼은 발목 앞 0.045). 두 발이 닿지 않으면 골반을 낮춘다
const LEG = 0.1, REACH_LEG = 0.197, ANKLE = 0.05, BALL = 0.045, PELVIS_Y = 0.29, HIP = [0.0522, -0.04];
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), f = new THREE.Vector3(), s = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler();
function plantFeet(P, feet) {
  const ry = P['pelvis.ry'], px = P['pelvis.px'], pz = P['pelvis.pz'], c = Math.cos(ry), n = Math.sin(ry);
  let py = P['pelvis.py'];
  const legs = Object.entries(feet).map(([side, [x, z, up, yaw, heel]]) => {
    const hx = side === 'L' ? HIP[0] : -HIP[0], fwd = BALL - BALL * Math.cos(heel) + ANKLE * Math.sin(heel); // 발볼을 디디고 뒤꿈치를 들면 발목이 앞 위로
    const dx = x + Math.sin(yaw) * fwd - px - c * hx, dz = z + Math.cos(yaw) * fwd - pz + n * hx, y = ANKLE * Math.cos(heel) + BALL * Math.sin(heel) + up;
    py = Math.min(py, y + Math.sqrt(Math.max(0, REACH_LEG ** 2 - dx * dx - dz * dz)) - HIP[1] - PELVIS_Y);
    return { side, dx, dz, y, yaw: yaw - ry, heel };
  });
  P['pelvis.py'] = py;
  for (const L of legs) {
    v.set(L.dx * c - L.dz * n, L.y - (PELVIS_Y + py + HIP[1]), L.dx * n + L.dz * c); // 골반이 보는 쪽 기준: 엉덩이 → 발목
    const len = Math.min(REACH_LEG, v.length()), half = Math.acos(len / (2 * LEG));
    v.normalize().negate();
    f.set(Math.sin(L.yaw), 0, Math.cos(L.yaw)).addScaledVector(v, -f.dot(v)).normalize(); // 무릎은 발끝 쪽으로 굽는다
    q.setFromRotationMatrix(m.makeBasis(s.crossVectors(v, f), v, f)).multiply(q2.setFromAxisAngle(X, -half));
    e.setFromQuaternion(q);
    P[`hip${L.side}.rx`] = e.x; P[`hip${L.side}.ry`] = e.y; P[`hip${L.side}.rz`] = e.z;
    P[`knee${L.side}.rx`] = half * 2;
    q.multiply(q2.setFromAxisAngle(X, half * 2)).invert().multiply(q2.setFromAxisAngle(Y, L.yaw)).multiply(q2.setFromAxisAngle(X, L.heel));
    e.setFromQuaternion(q);
    P[`foot${L.side}.rx`] = e.x; P[`foot${L.side}.ry`] = e.y; P[`foot${L.side}.rz`] = e.z;
  }
}
MACE.forEach((T, i) => {
  const last = i === 2, coast = 0.16;
  ACTIONS[`maceSwing${i + 1}`] = {
    duration: T.dur, hitAt: T.hit / T.dur, equip: 'woodCross', rate: 55, rootRate: 55, trail: [T.hold / T.dur, T.end / T.dur],
    fn(u, P, fx, _sec, _off, from) {
      const loop = !i && from === 'maceSwing3';
      const sec = u * T.dur, over = Math.min(coast, Math.max(0, sec - T.next)), since = sec - T.hit;
      // 1·2타에서 손을 떼면: 다음 타로 가던 길을 스르르 늦추며 평소 자세로 녹아든다
      const t = AT[i] + (last ? sec : Math.min(sec, T.next) + over - over * over / (2 * coast)), back = last ? 0 : sm(sec, T.next, T.dur * 0.94), on = 1 - back;
      const jolt = since > 0 ? Math.sin(since * 60) * Math.exp(-since * 14) * (last ? 0.07 : 0.03) : 0; // 묵직하게 맞은 울림
      const left = loop ? 1 - sm(sec, 0, 0.2) : 0; // 3타에서 이어 온 1타: 3타 끝 자세가 치켜드는 동안 스르르 풀린다
      const at = (path) => (left ? path(t).map((x, n) => x + (path(LOOP)[n] - path(0)[n]) * left) : path(t));
      const b = {};
      for (const k in BODY) b[k] = at(BODY[k])[0] * on;
      P['pelvis.ry'] = b.hip; P['pelvis.px'] = b.x; P['pelvis.py'] = b.y; P['pelvis.pz'] = b.z; P['root.py'] = b.hop;
      P['spine.ry'] = b.spine; P['spine.rx'] = b.lean + jolt; P['spine.rz'] = b.side;
      P['head.ry'] = -(b.hip + b.spine) * 0.78; P['head.rx'] = -b.lean * 0.5; P['head.rz'] = -b.side * 0.6; // 몸을 틀어도 눈은 앞을
      const step = 0.02 * Math.sin(Math.PI * back); // 제자리로 돌아올 때 발을 살짝 들어 옮긴다
      plantFeet(P, { L: mix(STAND, at(FOOT.L), on).map((x, n) => (n === 2 ? x + step : x)), R: mix(STAND_R, at(FOOT.R), on) });
      const [rz, rx, elbow] = at(LEFT);
      swordLeftArm(P, rz, rx, elbow, back);
      P['shoulderR.rz'] = -ARM_REST; P['shoulderR.rx'] = -0.1; P['elbowR.rx'] = -0.08; // 손을 놓으면 돌아갈 평소 자세
      const a = mix(REST_ARM, (loop ? armLoop : armAt)(t), on);
      // 평소 쥔 각도(equipment.js carry)에서 서서히 세워 쥐었다가 서서히 되돌린다: 한 번에 바꾸면 메이스가 툭 튄다
      const grip = (loop ? 1 : sm(t, 0.02, 0.2)) * (1 - sm(t, 1.86, 2.2)) * on;
      fx.carry = true;
      fx.oneHand = { arm: unit(a.slice(0, 3)).map((x) => x * a[3]), dir: unit(a.slice(4, 7)), pole: unit(a.slice(7, 10)), body: true, tilt: 0.9 * grip,
        w: (i || loop ? 1 : sm(sec, 0, 0.1)) * (1 - sm(sec, T.dur * 0.9, T.dur)) };
      fx.trail = sec > T.hold && sec < T.end;
    },
  };
});

ACTIONS.maceFlip = flipSlam(DOWN, AFTER); // 더블 점프 공격 (equipment.js acts)
// 성령 축복 (성전사 Lv 40): 웅크렸다가 메이스를 하늘로 곧게 치켜들고 왼 주먹을 가슴 앞에 쥔다. 다 든 순간(hitAt) 빛이 내려와 메이스가 커진다 (main.js startHoly)
ACTIONS.maceHoly = pray({ sec: 1.05, gather: 0.24, raise: 0.46, hold: 0.8, arm: [-0.35, 1, 0.12], tilt: [-0.05, 1, 0.05], bend: 0.85, left: [0.1, 0.4, -1.55], open: 0.8, hop: 0.06, turn: 0, rest: REST[2] });

// 심판의 일격 (성전사): 웅크렸다가 앞으로 뛰어오르며 메이스를 머리 뒤로 젖히고, 내려앉는 순간 땅을 쾅 찍는다 (나아가는 것은 main.js MACE_LEAP)
export const MACE_LEAP = [0.12, 0.62]; // 발이 떠 있는 동안 (초)
ACTIONS.maceSlam = {
  duration: 1.15, equip: 'woodCross', rate: 40, rootRate: 60, hitAt: (MACE_LEAP[1] + 0.02) / 1.15,
  fn(u, P, fx, sec) {
    const [T0, TL] = MACE_LEAP, s = Math.min(1, Math.max(0, (sec - T0) / (TL - T0))), air = 4 * s * (1 - s), k = sm(air, 0, 0.35);
    crouch(P, kf(sec, [0, 0], [0.08, 0.75, 'out'], [0.15, 0]));
    P['root.py'] = air * 0.62;
    P['hipL.rx'] -= 0.75 * k; P['kneeL.rx'] += 1.1 * k; P['hipR.rx'] += 0.3 * k; P['kneeR.rx'] += 0.95 * k; // 왼무릎은 앞으로, 오른발은 뒤로
    P['footL.rx'] += 0.3 * k; P['footR.rx'] += 0.35 * k;
    const keys = [READY, key(0.24, ...SLAM_UP, 'out'), key(TL - 0.12, ...SLAM_UP), key(TL + 0.02, ...DOWN, 'in'),
      ...AFTER.map(([s, pose]) => key(TL + s, ...pose, 'out')), key(TL + 0.3, ...DOWN), key(TL + 0.5, ...CARRY)];
    const back = kf(sec, [TL + 0.3, 0], [1.12, 1]);
    swingCross(P, fx, keys, sec, sm(sec, 0, 0.1) * (1 - sm(sec, TL + 0.42, 1.15)), SLAM_SPIN * sm(sec, 0, 0.15) * (1 - back));
    fx.trail = sec > TL - 0.13 && sec < TL + 0.05;
    const since = sec - TL - 0.02, jolt = since > 0 ? Math.sin(since * 60) * Math.exp(-since * 14) : 0; // 땅을 찍은 울림
    const tw = kf(sec, [0, 0], [0.26, -0.5], [TL - 0.12, -0.5], [TL + 0.02, 0.2, 'in'], [TL + 0.3, 0.2], [1.15, 0]);
    P['pelvis.ry'] = tw * 0.4; P['spine.ry'] = tw * 0.6; P['head.ry'] = -tw * 0.9;
    P['spine.rx'] += kf(sec, [0.1, 0], [0.3, -0.3], [TL - 0.12, -0.3], [TL, 0.2, 'in']); // 활처럼 젖혔다가 접는다
    const g = kf(sec, [TL - 0.08, 0], [TL + 0.04, 1], [TL + 0.3, 1], [1.15, 0]); // 내려앉아 깊이 굽혀 버텼다가 일어난다
    if (g > 0) {
      legs(P, g, [-0.25, 1.25], [-1.05, 1.45], 0);
      P['spine.rx'] = P['spine.rx'] * (1 - g) + (0.98 + jolt * 0.06) * g;
      wideStance(P, 0.7 * g);
    }
    P['head.rx'] = -0.5 * P['spine.rx'];
    swordLeftArm(P, kf(sec, [0, 0.4], [0.26, 0.9], [TL + 0.02, 1.0], [TL + 0.3, 0.9]), kf(sec, [0, -0.3], [0.26, -1.1], [TL - 0.1, -1.1], [TL + 0.02, 0.45, 'in'], [TL + 0.3, 0.4]),
      kf(sec, [0, -0.5], [0.26, -0.5], [TL + 0.02, -0.6, 'in'], [TL + 0.3, -0.6]), back);
  },
};
