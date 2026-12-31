// 사냥꾼(2차 전직) 동작: 덫 설치 (SKILLS.setTrap) · 야성 해방 (SKILLS.dogCall, 맨 아래)
// 활은 왼손에 든 채, 오른손을 허리 오른쪽 사냥 키트로 가져가 덫을 꺼내고(fx.trapHand: 손에 덫이 보임) →
// 가슴 앞에서 덫을 한 번 벌려 보고 → 쪼그려 앉아 발 앞 땅에 내려놓고(TRAP_AT: 덫이 땅에 생김) → 톡 눌러 걸고 일어난다
// 덫이 땅에 생기는 자리·밟기·묶기는 client/src/traps.js · main.js
import { ACTIONS, POSE, ARM_REST } from './actions.js';
import { SKILLS } from '../../../shared/world.js';

const { bowPose, kf, crouch, wideStance } = POSE;
const DUR = 1.5;
export const TRAP_AT = 0.6; // 덫을 땅에 놓는 때 (동작 비율)

ACTIONS.setTrap = {
  duration: DUR, hitAt: TRAP_AT, equip: 'bow',
  fn(u, P, fx) {
    const K = (...k) => kf(u, ...k);
    fx.trapHand = u > 0.17 && u < TRAP_AT;
    // 다리: 서서 키트를 뒤지다가(0~0.32) → 쪼그려 앉아 놓고(0.46~0.72) → 일어남
    crouch(P, K([0, 0], [0.34, 0], [0.5, 1.25], [0.74, 1.2], [0.92, 0]));
    P['spine.rx'] += K([0, 0], [0.5, 0.1], [0.62, 0.14], [0.74, 0.08], [0.92, 0]);
    P['pelvis.pz'] = K([0.34, 0], [0.5, -0.035], [0.74, -0.03], [0.92, 0]);
    // 오른팔: 허리 키트(0.12~0.2: 덮개를 열고 꺼냄) → 가슴 앞으로 들어 덫을 봄(0.3~0.4) → 발 앞 땅으로 뻗어 놓음(0.55~0.6) → 톡톡 눌러 걸기 → 제자리
    P['shoulderR.rx'] = K([0, 0], [0.12, 0.2], [0.2, 0.22], [0.32, -0.55], [0.4, -0.55], [0.56, -0.85], [0.66, -0.8], [0.76, -0.7], [0.92, 0]);
    P['shoulderR.rz'] = K([0, 0], [0.12, 0.3], [0.2, 0.28], [0.32, 0.25], [0.56, 0.15], [0.76, 0.15], [1, 0]);
    P['elbowR.rx'] = K([0, 0], [0.12, -0.5], [0.2, -0.6], [0.32, -1.15], [0.4, -1.1], [0.56, -0.2], [0.66, -0.25], [0.76, -0.3], [0.92, 0]);
    P['handR.rx'] = K([0, 0], [0.1, 0.3], [0.16, -0.25], [0.22, 0.2], [0.32, -0.3], [0.42, -0.3], [0.56, 0.35], [0.62, 0.2], [0.72, 0], [1, 0])
      + Math.sin((u - 0.62) * 2 * Math.PI * 7) * 0.25 * K([0.61, 0], [0.63, 1], [0.7, 1], [0.72, 0]); // 톡톡 눌러 걸기
    // 왼팔(활): 앉을 때 무릎 위에 얹듯 앞으로
    P['shoulderL.rx'] = K([0, 0], [0.34, 0], [0.5, -0.5], [0.74, -0.45], [0.92, 0]);
    P['elbowL.rx'] = K([0.34, 0], [0.5, -0.45], [0.74, -0.4], [0.92, 0]);
    // 시선: 키트(오른쪽 아래) → 손 안의 덫 → 놓는 땅 → 앞
    P['head.ry'] = K([0, 0], [0.12, -0.45], [0.22, -0.4], [0.32, -0.1], [0.42, 0], [1, 0]);
    P['head.rx'] = K([0, 0], [0.12, 0.35], [0.22, 0.3], [0.32, 0.25], [0.42, 0.2], [0.56, 0.3], [0.72, 0.25], [0.9, 0], [1, 0]);
    P['spine.ry'] = K([0, 0], [0.12, -0.2], [0.22, -0.18], [0.36, 0], [1, 0]);
    // 다 걸고 일어나며 가볍게 통
    P['root.sy'] = K([0.88, 0], [0.92, -0.04], [0.97, 0.03], [1, 0]);
  },
};

// 애로우붐 (Lv 40): 허리 키트에서 폭약을 꺼내(fx.boomHand) → 활 앞으로 가져가 화살에 매달고 → 그대로 끝까지 당긴다(fx.boomTip). 다 당기면 저절로 놓는다 (main.js GATHER_SHOTS)
export const BOOM_T = { pick: 0.13, tie: 0.5, all: SKILLS.arrowBoom.gather };
ACTIONS.boomAim = {
  duration: BOOM_T.all, hold: true, equip: 'bow',
  fn(u, P, fx, sec) {
    const { pick, tie, all } = BOOM_T;
    bowPose(0.6 * Math.min(1, Math.max(0, (sec - tie + 0.12) / (all - tie))), P, fx);
    const K = (...k) => kf(sec, ...k);
    const w = K([tie - 0.06, 1], [tie + 0.14, 0]); // 매다는 몸짓에서 당기는 자세로 넘어가는 정도
    const mixIn = (key, v) => { P[key] = (P[key] ?? 0) * (1 - w) + v * w; };
    // 오른팔: 허리 키트(~pick) → 활 앞 화살 끝으로 뻗어 → 두 번 돌려 매듭
    const knot = Math.sin(Math.max(0, sec - 0.32) * Math.PI * 2 / 0.12) * K([0.3, 0], [0.34, 1], [tie - 0.04, 1], [tie, 0]);
    mixIn('shoulderR.rx', K([0, 0], [pick, 0.22], [0.3, -1.2], [tie, -1.25]));
    mixIn('shoulderR.rz', K([0, 0], [pick, 0.3], [0.3, 0.3], [tie, 0.28]) + 0.05 * knot);
    mixIn('elbowR.rx', K([0, 0], [pick, -0.55], [0.3, -0.55], [tie, -0.6]));
    mixIn('handR.rx', K([0, 0], [pick, -0.25], [0.3, 0]) + 0.35 * knot);
    // 왼팔: 활을 가슴 앞에 비스듬히 내밀어 받친다
    mixIn('shoulderL.rx', K([0, 0], [0.26, -1.05], [tie, -1.1]));
    mixIn('shoulderL.rz', K([0, ARM_REST], [0.26, 0.05]));
    mixIn('elbowL.rx', K([0, 0], [0.26, -0.55], [tie, -0.45]));
    mixIn('head.rx', K([0, 0], [pick, 0.32], [0.3, 0.26], [tie, 0.24]));
    mixIn('head.ry', K([0, 0], [pick, -0.4], [0.28, 0]));
    mixIn('spine.ry', K([0, 0], [pick, -0.2], [0.3, 0.05]));
    fx.boomTip = !!fx.arrow;
    fx.boomHand = sec > pick - 0.02 && !fx.arrow;
    const k = kf(sec, [all - 0.25, 0], [all, 1]); // 다 당길 무렵 살짝 떤다
    P['spine.rx'] = (P['spine.rx'] ?? 0) + Math.sin(sec * 61) * 0.005 * k;
  },
};
ACTIONS.boomShot = {
  duration: 0.55, hitAt: 0.01, equip: 'bow',
  fn(u, P, fx, sec) {
    bowPose(0.66 + 0.34 * u, P, fx);
    P['spine.rx'] = (P['spine.rx'] ?? 0) - kf(sec, [0, 0], [0.08, 0.13], [0.5, 0]); // 묵직한 화살이라 몸이 조금 더 밀린다
  },
};

// 야성 해방: 몸을 젖혀 숨을 들이켜며 오른손을 입에 대고 → 몸을 숙이며 휘파람을 불고(hitAt: 개가 커진다) → 한 걸음 내딛듯 팔을 앞으로 쭉 뻗어 "가라!"
ACTIONS.dogCall = {
  duration: 1, hitAt: 0.3, equip: 'bow', expression: 'whistle', rate: 24, rootRate: 40,
  fn(u, P, fx) {
    fx.shoulderIn = 0; // 팔을 입까지 든다 (actions.js eat 과 같게)
    fx.carry = true; // 활은 평소 드는 손목 그대로 (안 켜면 활이 가로로 눕는다)
    const mouth = kf(u, [0, 0], [0.18, 1, 'out'], [0.46, 1], [0.58, 0]);
    const point = kf(u, [0.46, 0], [0.6, 1.08, 'out'], [0.66, 1], [0.8, 1], [1, 0]);
    const breath = kf(u, [0.04, 0], [0.22, 1], [0.3, 0]); // 숨 들이켜기
    const blow = kf(u, [0.22, 0], [0.31, 1, 'out'], [0.44, 0.8], [0.54, 0]); // 불기
    crouch(P, 0.45 * blow + 0.3 * point);
    wideStance(P, 0.7 * kf(u, [0, 0], [0.22, 1], [0.82, 1], [1, 0]));
    P['root.py'] = kf(u, [0.46, 0], [0.54, 0.03], [0.62, 0]); // 뻗는 힘에 통
    P['shoulderR.rx'] = -1.95 * mouth - 1.78 * point;
    P['shoulderR.rz'] = -ARM_REST * (1 - mouth) + 0.1 * mouth - 0.15 * point;
    P['elbowR.rx'] = -0.35 * mouth - 0.05 * point;
    P['handR.rx'] = -0.3 * mouth;
    P['spine.rx'] += -0.2 * breath + 0.12 * blow + 0.1 * point;
    P['spine.ry'] = 0.35 * point; // 뻗는 팔 쪽 어깨를 내민다
    P['head.rx'] = -0.16 * breath + 0.06 * blow - 0.14 * point;
    P['head.ry'] = -0.35 * point;
    P['shoulderL.rx'] = 0.45 * point; // 활 든 팔은 뒤로
    P['shoulderL.rz'] = ARM_REST + 0.2 * point;
  },
};
