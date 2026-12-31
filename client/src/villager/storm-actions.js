// 전격술사(2차 전직) 동작: 기본 공격 전격 · 체인 라이트닝 · 방전
// 방전 (SKILLS.discharge, Lv 35):
// 무릎을 굽히고 두 팔을 가슴 앞에 엇갈려 움츠리며 전기를 모은다(부르르) → 팔다리를 활짝 펴며 터뜨린다(fire). 물결이 나갈 때마다 몸이 움찔한다 → 팔을 내린다
import { SKILLS } from '../../../shared/world.js';
import { ACTIONS, POSE, ARM_REST, CHAIN_T } from './actions.js';

const { kf, crouch, wideStance, sm, SIDES } = POSE;
export const DISCHARGE_T = { set: 0.22, charge: 0.7, fire: 0.85, end: 1.6 }; // 초: 움츠림 · 다 모음 · 첫 물결 · 끝

ACTIONS.bandDischarge = {
  duration: DISCHARGE_T.end, hitAt: DISCHARGE_T.fire / DISCHARGE_T.end, equip: 'staff', rate: 60, rootRate: 40,
  fn(u, P, fx, sec) {
    const { set, charge, fire, end } = DISCHARGE_T, { hits, gap } = SKILLS.discharge;
    const K = (...k) => kf(sec, ...k);
    const last = fire + gap * (hits - 1);
    const curl = K([0, 0], [set, 0.85, 'out'], [charge, 1], [fire - 0.02, 0, 'in']); // 움츠린 정도
    const open = K([charge + 0.02, 0], [fire, 1, 'out'], [last + 0.14, 1], [end, 0]); // 활짝 편 정도
    const full = sm(sec, set * 0.5, charge) * (sec < charge ? 1 : 0); // 모은 만큼
    let kick = 0; // 물결마다 움찔
    for (let i = 0; i < hits; i++) { const s = sec - fire - gap * i; if (s >= 0 && s < gap) kick = 1 - s / gap; }
    const buzz = Math.sin(sec * 90) * 0.03 + Math.sin(sec * 57) * 0.02;
    const shake = buzz * (full + 0.8 * open);
    fx.shoulderIn = 0;
    crouch(P, 0.95 * curl + 0.22 * open * (0.4 + 0.6 * kick));
    wideStance(P, 0.35 * curl + open);
    P['root.py'] = K([charge + 0.02, 0], [fire, 0.05, 'out'], [fire + 0.12, 0, 'in']); // 터지는 힘에 살짝 떠오른다
    // 두 팔: 가슴 앞에 엇갈림 → 옆으로 활짝, 손바닥을 편다
    for (const [s, m] of [['R', 1], ['L', -1]]) {
      P[`shoulder${s}.rx`] = (-0.95 + (m > 0 ? 0 : -0.12)) * curl - 0.35 * open + shake;
      P[`shoulder${s}.rz`] = m * (-ARM_REST + (ARM_REST + 0.42) * curl - (1.0 + 0.16 * kick) * open) + shake * 0.6;
      P[`elbow${s}.rx`] = -1.5 * curl - 0.12 * open;
      P[`hand${s}.rx`] = -0.2 * curl - 0.45 * open;
    }
    P['spine.rx'] = (P['spine.rx'] ?? 0) + 0.3 * curl - (0.16 + 0.07 * kick) * open + shake * 0.3;
    P['head.rx'] = 0.3 * curl - 0.14 * open; // 모을 땐 고개를 숙이고, 터뜨리며 든다
    fx.glow = 0;
    fx.charge = sec < fire ? 0.3 + 1.4 * full : (1.3 + 0.5 * kick) * open; // 팔찌 사이 전기
  },
};

// ── 전격 · 체인 라이트닝 ── 팔만 뻗지 않고 발을 내디디며 허리를 돌려 온몸으로 쏜다. 자세 몇 개를 정해 두고 그 사이를 잇는다
// hip 골반 · yaw 허리가 도는 각 (+: 오른 어깨가 앞으로) · lean 숙임 · R/L 팔 [앞(-)뒤, 벌림, 팔꿈치, 손목] · legR/legL [허벅지, 무릎]
// 몸을 튼 만큼(hip + yaw) 팔의 벌림을 거꾸로 주면 팔이 정면을 가리킨다
const rest = { hip: 0, yaw: 0, lean: 0, pz: 0, R: [0, -ARM_REST, 0, 0], L: [0, ARM_REST, 0, 0], legR: [0, 0], legL: [0, 0] };
const POSES = {
  rest,
  // 전격: 오른손을 허리 뒤로 당기고 왼손으로 겨눈다 → 오른발을 내디디며 옆으로 선 채 오른손을 찌르듯 뻗고, 왼팔은 뒤로 펼쳐 균형을 잡는다
  draw: { hip: -0.2, yaw: -0.5, lean: 0.12, pz: -0.02, R: [0.35, -0.4, -1.6, 0], L: [-1.2, 0.5, -0.3, -0.4], legR: [-0.45, 0.8], legL: [-0.3, 0.7] },
  zap: { hip: 0.3, yaw: 0.42, lean: 0.1, pz: 0.05, R: [-1.5, -0.66, -0.06, -0.75], L: [0.8, 1.05, -0.65, 0.3], legR: [-0.85, 0.85], legL: [0.55, 0.05] },
  // 체인 라이트닝: 두 손을 앞에서 맞댄다 → 전기를 오른 허리 옆으로 끌어당기며 깊이 웅크린다 → 왼발을 크게 내디디며 두 손바닥을 함께 밀어 쏜다 → 뿜는 힘을 버틴다
  join: { hip: 0, yaw: 0, lean: 0.02, pz: 0, R: [-1.25, 0.2, -0.9, -0.3], L: [-1.25, -0.2, -0.9, -0.3], legR: [-0.2, 0.4], legL: [-0.2, 0.4] },
  pull: { hip: -0.3, yaw: -0.5, lean: 0.2, pz: -0.03, R: [0.15, -0.3, -1.5, -0.3], L: [-0.75, -0.5, -1.2, -0.3], legR: [-0.6, 1.15], legL: [-0.65, 1.1] },
  push: { hip: 0.1, yaw: 0.14, lean: 0.26, pz: 0.08, R: [-1.65, -0.12, -0.04, -0.8], L: [-1.6, -0.36, -0.04, -0.8], legR: [0.62, 0.05], legL: [-0.9, 0.9] },
  brace: { hip: 0.08, yaw: 0.12, lean: 0.04, pz: 0.03, R: [-1.45, -0.1, -0.22, -0.8], L: [-1.4, -0.34, -0.3, -0.8], legR: [0.5, 0.1], legL: [-0.78, 0.86] },
};
const lerp = (a, b, w) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * w) : a + (b - a) * w);
// keys: [때(초), 자세 이름, 빠르기] 를 차례로 잇는다
function strike(P, sec, keys) {
  let i = 1;
  while (i < keys.length - 1 && sec > keys[i][0]) i++;
  const [t0, from] = keys[i - 1], [t1, to, ease] = keys[i], w = kf(sec, [t0, 0], [t1, 1, ease]);
  const a = POSES[from], b = POSES[to], o = {};
  for (const k in rest) o[k] = lerp(a[k], b[k], w);
  let low = 0;
  for (const s of SIDES) {
    const [rx, rz, el, hand] = o[s], [hip, knee] = o[`leg${s}`];
    P[`shoulder${s}.rx`] = rx; P[`shoulder${s}.rz`] = rz; P[`elbow${s}.rx`] = el; P[`hand${s}.rx`] = hand;
    P[`hip${s}.rx`] = hip; P[`knee${s}.rx`] = knee; P[`foot${s}.rx`] = -(hip + knee); // 발바닥은 늘 땅과 나란히
    low = Math.max(low, 0.1 * Math.cos(hip) + 0.1 * Math.cos(hip + knee));
  }
  P['pelvis.py'] = low - 0.2;
  P['pelvis.pz'] = o.pz;
  P['pelvis.ry'] = o.hip;
  P['spine.ry'] = o.yaw;
  P['spine.rx'] = o.lean;
  P['head.ry'] = -(o.hip + o.yaw) * 0.9; // 몸을 틀어도 눈은 쏠 곳을 본다
  P['head.rx'] = -o.lean * 0.7;
}
const buzzAt = (sec) => Math.sin(sec * 90) * 0.03 + Math.sin(sec * 57) * 0.02; // 전기에 부르르

export const ZAP_OUT = 0.15; // 초: 전격의 손을 다 뻗는 때 (이때부터 번개가 나간다)
ACTIONS.bandZap = {
  duration: 0.3, hold: true, equip: 'staff', rate: 60,
  fn(u, P, fx, sec) {
    strike(P, sec, [[0, 'rest'], [0.07, 'draw', 'out'], [ZAP_OUT, 'zap', 'out']]);
    const on = sm(sec, ZAP_OUT - 0.04, ZAP_OUT + 0.05), buzz = buzzAt(sec) * on;
    const kick = on * Math.max(0, 1 - ((sec - ZAP_OUT + 0.4) % 0.4) / 0.22); // 뿜는 힘이 0.4초마다 어깨를 툭 밀어낸다
    P['shoulderR.rx'] += buzz - 0.07 * kick;
    P['elbowR.rx'] -= 0.28 * kick;
    P['spine.ry'] -= 0.1 * kick;
    P['spine.rx'] += buzz * 0.3 - 0.06 * kick;
    P['shoulderL.rz'] += buzz * 0.6 + 0.12 * kick;
    fx.shoulderIn = 0;
    fx.glow = 0;
    fx.charge = 0.6 + (0.6 + 0.4 * Math.sin(sec * 31)) * on;
  },
};
ACTIONS.bandChain = {
  duration: CHAIN_T.end, hitAt: CHAIN_T.fire / CHAIN_T.end, equip: 'staff', rate: 60,
  fn(u, P, fx, sec) {
    const { charge, fire, flow, end } = CHAIN_T;
    strike(P, sec, [[0, 'rest'], [0.24, 'join', 'out'], [0.62, 'pull'], [charge, 'pull'], [fire, 'push', 'in2'], [fire + 0.16, 'push'], [fire + 0.4, 'brace'], [fire + flow, 'brace'], [end, 'rest']]);
    const full = sm(sec, 0.1, charge), on = sec < charge ? full : 1 - sm(sec, fire + flow, end), buzz = buzzAt(sec) * on;
    P['shoulderR.rx'] += buzz;
    P['shoulderL.rx'] += buzz * (sec < charge ? -1 : 0.7);
    P['spine.rx'] += buzz * 0.3;
    fx.shoulderIn = 0;
    fx.glow = 0;
    fx.charge = sec < fire ? (0.3 + 1.3 * full) * (1 + 0.15 * Math.sin(sec * 37)) : (1.2 + 0.4 * Math.sin(sec * 31)) * on;
  },
};

// 테슬라볼 (Lv 40, SKILLS.teslaBall): 두 손을 가슴 앞에 모아 사이에 전기를 뭉치고(부르르) → 앞으로 밀어 띄운다 (fire: 구체가 뜸, client/src/tesla-ball.js) → 팔을 거둔다
export const TESLA_T = { set: 0.2, charge: 0.6, fire: 0.8, end: 1.15 }; // 초: 손을 모음 · 다 뭉침 · 띄움 · 끝

ACTIONS.bandTesla = {
  duration: TESLA_T.end, hitAt: TESLA_T.fire / TESLA_T.end, equip: 'staff', rate: 60, rootRate: 40,
  fn(u, P, fx, sec) {
    const { set, charge, fire, end } = TESLA_T;
    const K = (...k) => kf(sec, ...k);
    const cup = K([0, 0], [set, 1, 'out'], [charge, 1], [fire, 0, 'in']); // 가슴 앞에 모은 정도
    const push = K([charge, 0], [fire, 1, 'out'], [fire + 0.12, 1], [end, 0]); // 앞으로 민 정도
    const full = sm(sec, set, charge) * (sec < charge ? 1 : 0); // 뭉친 만큼
    const shake = (Math.sin(sec * 90) * 0.03 + Math.sin(sec * 57) * 0.02) * full;
    fx.shoulderIn = 0;
    crouch(P, 0.35 * cup + 0.15 * push);
    wideStance(P, 0.5 * K([0, 0], [set, 1], [fire + 0.1, 1], [end, 0]));
    for (const [s, m] of [['R', 1], ['L', -1]]) {
      P[`shoulder${s}.rx`] = -0.85 * cup - 1.35 * push + shake;
      P[`shoulder${s}.rz`] = m * (-ARM_REST + (ARM_REST + 0.3) * cup + (ARM_REST + 0.12) * push) + shake * 0.5;
      P[`elbow${s}.rx`] = -1.35 * cup - 0.15 * push;
      P[`hand${s}.rx`] = -0.25 * cup - 0.6 * push; // 밀 때는 손바닥이 앞을 보게
    }
    P['spine.rx'] = (P['spine.rx'] ?? 0) + 0.18 * cup - 0.1 * push + shake * 0.3;
    P['head.rx'] = 0.22 * cup - 0.12 * push; // 손 사이를 내려다보다가 떠오르는 구체를 본다
    fx.glow = 0;
    fx.charge = sec < fire ? 0.3 + 1.3 * full : 0; // 팔찌 사이 전기 (띄우는 순간 구체로 옮겨 간다)
  },
};
