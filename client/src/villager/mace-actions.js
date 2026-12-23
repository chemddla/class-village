// 퇴마사 메이스 동작 (한 손): 기본 공격 3타 · 심판의 일격. 무거운 쇠망치처럼 크게 치켜들어 잠깐 버텼다가 온몸으로 휘두른다
// 방향은 몸 기준: x+ 왼쪽 · y+ 위 · z+ 앞 (healer-actions.js 와 같은 한 손 쥐기 키)
import { ACTIONS, POSE } from './actions.js';
import { READY, CARRY, SLAM_UP, SLAM_SPIN, swingCross, flipSlam } from './healer-actions.js';

const { kf, crouch, wideStance, legs, sm, key, swordLeftArm } = POSE;

// 초: 다 치켜든 때 up · 버틴 때 hold · 맞는 때 hit · 넘긴 끝 end · 다음 타로 넘어가는 때 next · 길이 dur · power: 한 대 세기 (배)
// 게임에서는 이 박자의 0.85배로 느리게 친다 (character.js MACE_RATE): 세 타 2.16초에 5배 = 나무 십자가 초당 세기의 0.85배. 맞아도 끊기지 않는 값
export const MACE = [
  { up: 0.22, hold: 0.29, hit: 0.38, end: 0.48, next: 0.56, dur: 0.95, power: 1.45 },
  { up: 0.21, hold: 0.28, hit: 0.38, end: 0.48, next: 0.56, dur: 0.95, power: 1.45 },
  { up: 0.27, hold: 0.36, hit: 0.46, end: 0.52, next: 0.72, dur: 1.15, power: 2.1 },
];
// [팔 방향, 뻗은 길이, 메이스 방향, 팔꿈치 쪽]. 다음 타는 앞 타를 넘긴 끝(to)에서 이어진다
const END1 = [[0.5, -0.6, 0.75], 0.205, [0.75, -0.5, 0.5], [-0.7, -0.7, -0.1]];
const END2 = [[-0.95, -0.1, 0.35], 0.212, [-0.95, 0.15, -0.1], [-0.4, -1, -0.3]];
// 땅 찍기: 무거워서 살짝 튀었다가 땅에 도로 얹혀 있다 (십자가처럼 가볍게 튕겨 떠 있지 않게)
const DOWN = [[-0.02, -1, 0.6], 0.2165, [0, -0.78, 0.7], [-0.8, -0.5, -0.2]];
const BOUNCE = [[-0.02, -0.96, 0.66], 0.213, [0, -0.66, 0.78], [-0.8, -0.5, -0.2]];
const AFTER = [[0.07, BOUNCE], [0.15, DOWN]];
// 몸 [감았을 때, 맞는 때, 넘긴 끝]: tw 허리 비틀기(왼쪽 +) · lean 숙이기 · low 무릎 · step 치켜들 때 드는 왼발
const SWINGS = [
  // 1타: 오른쪽 어깨 뒤에서 왼쪽 아래로 비스듬히 내려친다
  { wind: [[-0.8, 0.75, 0], 0.205, [-0.5, 0.65, -0.75], [-1, -0.25, 0.1]], hit: [[0.02, -0.25, 1], 0.2165, [0.2, -0.1, 1], [-0.9, -0.5, -0.1]], to: END1, tw: [-1.05, 0.15, 0.85], lean: [-0.18, 0.32, 0.4], low: [0.15, 0.65, 0.6], step: 0.7 },
  // 2타: 왼쪽 허리로 감았다가 오른쪽으로 크게 후려친다
  { from: END1, wind: [[0.75, -0.05, 0.6], 0.2, [0.95, 0.3, -0.25], [-0.4, -1, 0.1]], hit: [[-0.05, -0.2, 1], 0.2165, [0.05, 0, 1], [-0.5, -1, 0]], to: END2, tw: [1.25, 0, -1.1], lean: [0.12, 0.25, 0.12], low: [0.5, 0.65, 0.5], step: 0.35 },
  // 3타: 머리 위로 치켜들어 까치발로 버텼다가 땅을 쿵
  { from: END2, wind: SLAM_UP, hit: DOWN, to: BOUNCE, rest: DOWN, tw: [-0.5, 0.2, 0.2], lean: [-0.34, 0.72, 0.68], low: [0, 1, 0.95], step: 1 },
];
SWINGS.forEach((S, i) => {
  const T = MACE[i], prev = SWINGS[i - 1], last = i === 2;
  const keys = [S.from ? key(0, ...S.from) : READY, ...(last ? [key(T.up * 0.5, [-0.95, 0.3, 0.45], 0.205, [-0.7, 0.7, 0.2], [-1, -0.4, 0], 'out')] : []),
    key(T.up, ...S.wind, 'out2'), key(T.hold, ...S.wind), key(T.hit, ...S.hit, 'in2'), key(T.end, ...S.to, 'out2'), ...(S.rest ? [key(T.end + 0.08, ...S.rest, 'in2')] : []), key(T.next, ...(S.rest ?? S.to)), key(T.dur * 0.94, ...CARRY)];
  const at = (k) => [[0, prev ? prev[k][2] : 0], [T.up, S[k][0], 'out2'], [T.hold, S[k][0]], [T.hit, S[k][1], 'in2'], [T.end, S[k][2], 'out2'], [T.next, S[k][2]], [T.dur, 0]];
  const tw = at('tw'), lean = at('lean'), low = at('low');
  ACTIONS[`maceSwing${i + 1}`] = {
    duration: T.dur, hitAt: T.hit / T.dur, equip: 'woodCross', rate: 55, trail: [T.hold / T.dur, T.end / T.dur],
    fn(u, P, fx) {
      const sec = u * T.dur, back = sm(sec, T.next, T.dur), since = sec - T.hit;
      const jolt = since > 0 ? Math.sin(since * 60) * Math.exp(-since * 14) * (last ? 0.07 : 0.03) : 0; // 묵직하게 맞은 울림
      crouch(P, kf(sec, ...low));
      wideStance(P, 0.8 * (prev ? 1 : sm(sec, 0, T.up)) * (1 - back));
      const k = kf(sec, [0, 0], [T.up, S.step, 'out2'], [T.hold, S.step], [T.hit, 0, 'in2'], [T.dur, 0]); // 치켜들 때 왼발을 들었다가 치며 쿵 딛는다
      P['hipL.rx'] -= 0.6 * k; P['kneeL.rx'] += 0.8 * k; P['footL.rx'] -= 0.1 * k;
      const t = kf(sec, ...tw), l = kf(sec, ...lean) + jolt;
      P['pelvis.ry'] = t * 0.4; P['spine.ry'] = t * 0.6; P['spine.rx'] += l;
      P['head.ry'] = -t * 0.8; P['head.rx'] = -l * 0.5;
      const d = kf(sec, [0, prev ? 0.7 : 0], [T.up, 0], [T.hold, 0], [T.hit, 1, 'in2'], [T.next, 0.8], [T.dur, 0]); // 빈 왼팔은 반대로: 앞으로 뻗어 겨누었다가 뒤로 젖힌다
      swordLeftArm(P, 0.75, -0.9 + d * 1.25, -0.6 - d * 0.2, prev ? back : Math.max(back, 1 - sm(sec, 0, T.up)));
      swingCross(P, fx, keys, sec, (prev ? 1 : sm(sec, 0, 0.12)) * (1 - sm(sec, T.dur * 0.86, T.dur)), 0);
      fx.trail = sec > T.hold && sec < T.end;
    },
  };
});

ACTIONS.maceFlip = flipSlam(DOWN, AFTER); // 더블 점프 공격 (equipment.js acts)

// 심판의 일격 (퇴마사): 웅크렸다가 앞으로 뛰어오르며 메이스를 머리 뒤로 젖히고, 내려앉는 순간 땅을 쾅 찍는다 (나아가는 것은 main.js MACE_LEAP)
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
