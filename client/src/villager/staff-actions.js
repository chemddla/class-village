// 사제 십장(나무 십자 지팡이) 기본 공격 3타: 두 손으로 쥐고 오른쪽 → 왼쪽으로 후려치고, 왼쪽 → 오른쪽으로 되받아치고, 머리 위로 들어 앞으로 내려찍는다
// 두 손이 쥔 자리와 지팡이 방향은 몸통 기준 (x 오른쪽(-)·왼쪽(+), y 위, z 앞). 다음 타는 앞 타가 멈춘 자세(R_END·L_END)에서 시작해 끊기지 않는다
import { ACTIONS, POSE } from './actions.js';

const { kf, sm, gripPath, crouch, wideStance, twoHand, legs } = POSE;
const READY = [[-0.09, 0.06, 0.13], [-0.35, 0.85, 0.4]]; // 세워 든 자세: 여기서 쥐고, 여기서 왼손을 놓는다
const FRONT = [[0, 0.12, 0.18], [0, 0.12, 1]]; // 옆으로 후려칠 때 맞는 순간
const L_END = [[0.08, 0.12, 0.13], [0.9, 0.25, 0.3]];
const R_END = [[-0.1, 0.13, 0.11], [-0.92, 0.3, 0.1]];
const UP = [[-0.1, 0.29, 0.13], [-0.4, 0.88, -0.1]]; // 머리 오른쪽 위로 치켜든다
const DOWN = [[0.01, 0.13, 0.2], [0.08, -0.03, 1]];
const D_END = [[0.01, 0.14, 0.2], [0.08, 0.25, 0.97]]; // 찍고 멈춘 자세: 숙인 몸을 따라 더 내려가므로 방향은 조금 든다 (안 들면 머리가 땅에 묻힌다)
const AIR_END = [[0.01, 0.07, 0.19], [0.08, -0.5, 0.86]]; // 점프: 공중이라 앞 아래까지 내려친다
const SLAM_HIT = [[0.01, 0.13, 0.2], [0.05, 0.1, 1]];
const SLAM_END = [[0.01, 0.14, 0.2], [0.05, 0.33, 0.95]];

// 초: 다 감은 때 up · 버틴 때 hold · 맞는 때 hit · 넘긴 끝 end · 다음 타로 넘어가는 때 next (3타는 여기까지 버틴다) · 길이 dur
export const STAFF = [
  { up: 0.16, hold: 0.19, hit: 0.29, end: 0.38, next: 0.42, dur: 0.78 },
  { up: 0.1, hold: 0.12, hit: 0.23, end: 0.32, next: 0.36, dur: 0.72 },
  { up: 0.19, hold: 0.23, hit: 0.34, end: 0.4, next: 0.48, dur: 0.8 },
];
// 몸 자세 [감았을 때, 맞는 때, 넘긴 끝]: tw 허리 비틀기(왼쪽 +) · lean 숙이기 · low 무릎
const SWINGS = [
  { from: READY, wind: [[-0.12, 0.12, 0.09], [-0.85, 0.42, -0.2]], hit: FRONT, to: L_END, tw: [-1, 0.2, 1], lean: [-0.05, 0.2, 0.15], low: [0.35, 0.5, 0.4] },
  { from: L_END, wind: [[0.09, 0.13, 0.12], [0.95, 0.28, 0.1]], hit: FRONT, to: R_END, tw: [1.2, -0.1, -1.1], lean: [0.05, 0.22, 0.15], low: [0.35, 0.5, 0.4] },
  { from: R_END, wind: UP, hit: DOWN, to: D_END, tw: [-0.5, 0.15, 0.2], lean: [-0.25, 0.4, 0.45], low: [0, 0.6, 0.75] },
];
SWINGS.forEach((S, i) => {
  const T = STAFF[i], U = (sec) => sec / T.dur, prev = SWINGS[i - 1];
  // 앞 타의 끝값 → 감기 → 때리기 → 넘기기 → 버티기 → 평소
  const at = (k) => [[0, prev ? prev[k][2] : 0], [U(T.up), S[k][0], 'out2'], [U(T.hold), S[k][0]], [U(T.hit), S[k][1], 'in2'], [U(T.end), S[k][2], 'out2'], [U(T.next), S[k][2]], [1, 0]];
  const tw = at('tw'), lean = at('lean'), low = at('low');
  const last = i === 2;
  ACTIONS[`staffSwing${i + 1}`] = {
    duration: T.dur, hitAt: U(T.hit), equip: 'crossStaff', rate: 40, trail: [U(T.hold), U(T.end)],
    fn(u, P, fx) {
      const sec = u * T.dur;
      twoHand(P, fx, u < 0.86);
      fx.grip = gripPath(u, [0, ...S.from], [U(T.up), ...S.wind, 'out2'], [U(T.hold), ...S.wind], [U(T.hit), ...S.hit, 'in2'],
        [U(T.end), ...S.to, 'out2'], [U(T.next), ...S.to], [0.86, ...READY], [1, ...READY]);
      fx.trail = sec > T.hold && sec < T.end;
      crouch(P, kf(u, ...low));
      wideStance(P, kf(u, [0, prev ? 1 : 0], [U(T.up), 1], [U(T.next), 1], [1, 0]));
      const t = kf(u, ...tw), l = kf(u, ...lean);
      P['pelvis.ry'] = t * 0.4;
      P['spine.ry'] = t * 0.6;
      P['spine.rx'] += l;
      P['head.ry'] = -t * 0.8; // 눈은 앞을
      P['head.rx'] = -l * 0.5;
      if (last) { // 치켜들 때 왼발을 들었다가 찍으며 함께 쿵 딛는다
        const k = kf(u, [0, 0], [U(T.up), 1, 'out2'], [U(T.hold), 1], [U(T.hit), 0, 'in2'], [1, 0]);
        P['hipL.rx'] -= 0.55 * k; P['kneeL.rx'] += 0.75 * k; P['footL.rx'] -= 0.1 * k;
      }
    },
  };
});

// 점프 · 더블 점프 · 대시 공격: 나무 십자가의 healAir·healSlam·healDash 대신 쓴다 (equipment.js acts). 길이와 맞는 때는 십자가와 같다 (main.js HIT_DELAY)
// 점프: 가슴을 펴며 두 손으로 머리 위로 치켜들었다가, 몸을 접으며 앞으로 곧게 내려친다
ACTIONS.staffAir = {
  duration: 0.95, equip: 'crossStaff', rate: 40, rootRate: 120, hitAfter: 0.19, offset: 0.15,
  fn(u, P, fx, sec, sec0) {
    ACTIONS.jump.fn(u, P);
    const s0 = sec0 || 0.15, h = s0 + 0.19, r = Math.min(h + 0.42, 0.93); // 누른 때 · 맞는 때 · 평소 자세로 돌아온 때
    const up = s0 + 0.11, hold = s0 + 0.13, end = h + 0.07, stay = Math.min(h + 0.2, r - 0.12);
    twoHand(P, fx, sec < r - 0.04);
    fx.grip = gripPath(sec, [0, ...READY], [s0, ...READY], [up, ...UP, 'out2'], [hold, ...UP], [h, ...DOWN, 'in2'], [end, ...AIR_END, 'out2'], [stay, ...AIR_END], [r - 0.04, ...READY], [1, ...READY]);
    fx.trail = sec > hold && sec < end;
    const fold = 1 - sm(u, 0.62, 0.76); // 착지가 가까워지면 점프 착지 자세로
    const tw = kf(sec, [s0, 0], [up, -0.5], [hold, -0.5], [h, 0.1, 'in2'], [stay, 0.15], [r, 0]);
    P['pelvis.ry'] = tw * 0.4;
    P['spine.ry'] = tw * 0.6;
    P['head.ry'] = -tw * 0.8;
    const bend = kf(sec, [s0, 0], [up, -0.28], [hold, -0.28], [h, 0.3, 'in2'], [end, 0.4, 'out2'], [stay, 0.4], [r, 0]) * fold;
    P['spine.rx'] += bend;
    P['head.rx'] -= bend * 0.55;
    // 다리: 치켜들 때 두 발을 뒤로 차올렸다가, 내려치며 무릎을 앞으로 당긴다
    const arch = kf(sec, [s0, 0], [up, 1], [hold, 1], [h, 0, 'in2']) * fold, tuck = kf(sec, [hold, 0], [h, 1, 'in2'], [stay, 1], [r, 0]) * fold;
    P['hipL.rx'] += 0.55 * arch - 0.45 * tuck; P['kneeL.rx'] += 0.35 * arch + 0.4 * tuck;
    P['hipR.rx'] += 0.9 * arch - 0.1 * tuck; P['kneeR.rx'] += 0.2 * arch + 0.3 * tuck;
  },
};

// 더블 점프: 공중제비를 돌며 가슴 앞에 모아 쥐고, 다 돌면 머리 위로 치켜들었다가 착지하는 순간 발 앞의 땅을 쾅 찍는다
const TUCKED = [[-0.05, 0.1, 0.15], [-0.75, 0.6, 0.3]];
ACTIONS.staffSlam = {
  duration: 1.15, equip: 'crossStaff', rate: 40, rootRate: 18, hitAt: (0.74 * 0.85 + 0.02) / 1.15, offset: 0.2,
  fn(u, P, fx, sec, sec0) {
    const F = 0.85, TL = 0.74 * F, h = TL + 0.02; // 공중제비 길이 · 발이 땅에 닿는 때 · 찍는 때
    ACTIONS.flip.fn(Math.min(1, sec / F), P);
    const s0 = Math.min(sec0 || 0.2, TL - 0.25), top = TL - 0.12, hold = TL - 0.08, stay = TL + 0.3;
    twoHand(P, fx, sec < 1.02);
    fx.grip = gripPath(sec, [0, ...READY], [s0, ...READY], [s0 + 0.08, ...TUCKED], [top, ...UP, 'out2'], [hold, ...UP], [h, ...SLAM_HIT, 'in2'], [h + 0.07, ...SLAM_END, 'out2'], [stay, ...SLAM_END], [1.02, ...READY], [1.15, ...READY]);
    fx.trail = sec > hold && sec < h + 0.04;
    const tw = kf(sec, [s0, 0], [top, -0.4], [hold, -0.4], [h, 0.1, 'in2'], [stay, 0.1], [1.15, 0]);
    P['pelvis.ry'] = tw * 0.4;
    P['spine.ry'] = tw * 0.6;
    P['head.ry'] = -tw * 0.8;
    const jolt = sec > h ? Math.sin((sec - h) * 60) * Math.exp(-(sec - h) * 14) : 0; // 땅을 찍은 울림
    const k = kf(sec, [TL - 0.08, 0], [TL + 0.04, 1], [stay, 1], [1.15, 0]); // 왼발을 내딛고 깊이 굽혀 버텼다가 일어난다
    if (k > 0) {
      legs(P, k, [-0.25, 1.25], [-1.05, 1.45], kf(sec / F, [0.6, 0], [0.74, 0.3], [0.84, 0.42], [1, 0]));
      P['spine.rx'] = (P['spine.rx'] ?? 0) * (1 - k) + (0.6 + jolt * 0.06) * k;
      P['head.rx'] = -0.5 * P['spine.rx'];
      wideStance(P, 0.7 * k);
    }
  },
};

// 대시: 달리던 기세로 뛰어들며 오른쪽 뒤로 감았다가, 왼발을 크게 내딛으며 왼쪽으로 후려친다 (1타를 더 크게)
ACTIONS.staffDash = {
  duration: 0.62, hitAt: 0.48, equip: 'crossStaff', rate: 40, rootRate: 120, trail: [0.33, 0.64],
  fn(u, P, fx) {
    const S = SWINGS[0];
    twoHand(P, fx, u < 0.92);
    fx.grip = gripPath(u, [0, ...READY], [0.26, ...S.wind, 'out2'], [0.33, ...S.wind], [0.48, ...S.hit, 'in2'], [0.64, ...L_END, 'out2'], [0.74, ...L_END], [0.92, ...READY], [1, ...READY]);
    // 오른발로 박차고 왼무릎을 끌어올렸다가, 치며 왼발을 크게 내딛는다 (십자가 대시와 같은 발)
    legs(P, 1, [kf(u, [0, 0.3], [0.3, 0.55], [0.48, 0.3], [1, 0]), kf(u, [0, 0.5], [0.3, 0.9], [0.48, 1.1], [1, 0.1])],
      [kf(u, [0, -0.4], [0.3, -0.85], [0.48, -1.2], [1, -0.1]), kf(u, [0, 0.5], [0.3, 1.0], [0.48, 1.6], [1, 0.15])]);
    wideStance(P, 0.5 * kf(u, [0.32, 0], [0.5, 1, 'in'], [0.72, 1], [1, 0]));
    P['spine.rx'] = kf(u, [0, 0.15], [0.3, 0.1], [0.48, 0.32, 'in2'], [0.64, 0.2], [0.74, 0.18], [1, 0]);
    P['head.rx'] = -0.55 * P['spine.rx'];
    const tw = kf(u, [0, 0], [0.26, -1.2], [0.33, -1.2], [0.48, 0.2, 'in2'], [0.64, 1.1, 'out2'], [0.74, 1.05], [1, 0]);
    P['pelvis.ry'] = tw * 0.4;
    P['spine.ry'] = tw * 0.6;
    P['head.ry'] = -tw * 0.8;
    P['root.py'] = (P['root.py'] ?? 0) + kf(u, [0, 0], [0.26, 0.08], [0.46, 0]);
  },
};
