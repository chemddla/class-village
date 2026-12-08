// 쌍검사(2차 전직) 동작: 양손에 쥔 검(equipment.js twinSword)으로 베기 (docs/2차_전직_설계.md 2-3 · 7장)
// actions.js 가 도우미를 넘겨 ACTIONS 에 더한다 (Object.assign(ACTIONS, dualActions(...))). 다른 2차 직업과 합치기 쉽게 한 파일에 모음.
// 목검 동작처럼 손 자리를 IK 로 맞추지 않고, 두 팔 관절 각도(FK)로만 휘두른다: 두 손이 함께 움직여야 해서 한 손 IK(fx.oneHand)를 쓰지 않는다.
// 부호 (actions.js 와 같음): 어깨 rx < 0 이면 팔이 앞·위로, 오른팔 rz < 0 · 왼팔 rz > 0 이면 옆으로 벌림 (반대면 몸 앞을 가로지름), 팔꿈치 rx < 0 이면 굽힘
// 칼은 주먹 속에서 들고 다닐 때 각도(carry) 그대로 아래팔 앞으로 뻗는다 (fx.carry)

export function dualActions({ kf, crouch, wideStance, ARM_REST, WHIRL, TAU, ACTIONS }) {
  // 두 팔 자세 하나: [어깨 rx, 어깨 rz(오른팔 기준, 왼팔은 부호를 뒤집음), 팔꿈치 rx, 손 rx]
  // 손 rx: 주먹 속 칼이 몸 앞 면에서 도는 각도 (두 손 같은 값이면 좌우 대칭). -1.5 바깥 옆 · 0 위 · 1.5 몸 안쪽 옆 · 2.2 안쪽 아래
  const UP = [-2.0, -0.9, -0.6, -1.0]; // 칼을 바깥 어깨 위로 치켜듦 (칼끝은 바깥 위)
  const CUT = [-1.3, 0.35, -0.1, 1.6]; // 사선으로 내리벤 순간: 팔을 쭉 펴 몸 앞을 가로지르고 칼은 안쪽 옆으로 눕는다
  const FOLLOW = [-0.9, 0.55, -0.2, 2.2]; // 관성으로 안쪽 아래까지
  const GUARD = [-0.9, -0.1, -1.0, 0]; // 다음 칼을 기다리며 가슴 앞에 V 자로 세워 듦
  const LOW = [-0.8, 0.6, -0.5, 2.3]; // 올려 베기 전: 칼을 안쪽 아래로 내려 둠
  const OUT = [-1.6, -1.05, -0.1, -1.2]; // 바깥 위로 크게 올려 벤 끝
  const REST = [0, -ARM_REST, -0.08, 0];
  // keys: [[u, 자세, 빠르기], …] → 그 팔 관절 값 (왼팔은 rz 부호를 뒤집는다)
  function arm(P, s, u, keys) {
    const k = s === 'L' ? -1 : 1;
    P[`shoulder${s}.rx`] = kf(u, ...keys.map(([t, p, e]) => [t, p[0], e]));
    P[`shoulder${s}.rz`] = kf(u, ...keys.map(([t, p, e]) => [t, p[1] * k, e]));
    P[`elbow${s}.rx`] = kf(u, ...keys.map(([t, p, e]) => [t, p[2], e]));
    P[`hand${s}.rx`] = kf(u, ...keys.map(([t, p, e]) => [t, p[3], e]));
  }
  // 허리 틀기 (+: 왼 어깨가 뒤로 → 오른손이 앞으로 나감)
  function twist(P, tw) {
    P['spine.ry'] = tw * 0.6;
    P['pelvis.ry'] = tw * 0.4;
    P['head.ry'] = -tw * 0.75; // 몸을 틀어도 눈은 앞을
  }
  // 기본 공격 한 동작 = 오른손 한 번 + 왼손 한 번. 0.55초 동안 0.15·0.31초에 벤다 (main.js 가 0.36초에 다음 동작으로 이음)
  // → 두 동작(네 번 베기)이 목검 두 번 휘두르는 시간(0.72초)과 같다
  const HITS = [0.27, 0.56];
  const D = 0.55;
  // 1: 오른손 사선 내리베기 → 이어서 왼손 사선 내리베기 (두 칼이 번갈아 X 를 그림)
  const twinSlash1 = {
    duration: D, hitAt: HITS, equip: 'twinSword', rate: 60, trail: [0.16, 0.34],
    fn(u, P, fx) {
      fx.carry = true;
      arm(P, 'R', u, [[0, GUARD], [0.14, UP], [0.27, CUT, 'in'], [0.36, FOLLOW, 'out'], [0.62, GUARD], [0.85, GUARD], [1, REST]]);
      arm(P, 'L', u, [[0, GUARD], [0.2, GUARD], [0.42, UP], [0.56, CUT, 'in'], [0.66, FOLLOW, 'out'], [0.85, GUARD], [1, REST]]);
      twist(P, kf(u, [0, 0], [0.14, -0.35], [0.27, 0.35, 'in'], [0.42, 0.4], [0.56, -0.35, 'in'], [0.8, -0.15], [1, 0]));
      crouch(P, kf(u, [0, 0.2], [0.27, 0.35], [0.56, 0.35], [1, 0]));
      wideStance(P, kf(u, [0, 0.6], [0.2, 0.9], [0.8, 0.9], [1, 0]));
      P['spine.rx'] += kf(u, [0, 0.05], [0.27, 0.18], [0.42, 0.05], [0.56, 0.18], [1, 0]);
    },
  };
  // 2: 오른손 바깥 위로 올려 베기 → 왼손 바깥 위로 올려 베기 (1 에서 내려 둔 칼을 되받아 올림)
  const twinSlash2 = {
    duration: D, hitAt: HITS, equip: 'twinSword', rate: 60, trail: [0.16, 0.34],
    fn(u, P, fx) {
      fx.carry = true;
      arm(P, 'R', u, [[0, FOLLOW], [0.12, LOW], [0.27, OUT, 'in'], [0.36, OUT], [0.62, GUARD], [0.85, GUARD], [1, REST]]);
      arm(P, 'L', u, [[0, GUARD], [0.18, GUARD], [0.4, LOW], [0.56, OUT, 'in'], [0.66, OUT], [0.85, GUARD], [1, REST]]);
      twist(P, kf(u, [0, -0.2], [0.14, 0.4], [0.27, -0.4, 'in'], [0.42, -0.45], [0.56, 0.4, 'in'], [0.8, 0.15], [1, 0]));
      crouch(P, kf(u, [0, 0.3], [0.27, 0.4], [0.56, 0.4], [1, 0]));
      wideStance(P, kf(u, [0, 0.9], [0.8, 0.9], [1, 0]));
      P['spine.rx'] += kf(u, [0, 0.1], [0.56, 0.12], [1, 0]);
    },
  };
  // 강베기: 두 칼을 머리 위로 엇갈려 들고 기를 모았다가(0.24~0.42 떨림) 앞으로 뛰어들며 X 자로 내리벤다 (오른손 → 왼손 바로 뒤, 두 번)
  const STRIKE_HIT = [0.5, 0.57];
  const twinStrike = {
    duration: 1.0, hitAt: STRIKE_HIT, equip: 'twinSword', rate: 36, trail: [0.44, 0.62],
    fn(u, P, fx) {
      fx.carry = true;
      const HIGH = [-2.7, -0.4, -0.4, -0.3]; // 머리 위로 높이 (칼끝은 위)
      const X = [-1.1, 0.6, -0.1, 2.0]; // 반대쪽 아래로 크게 벤 끝 (두 팔·두 칼이 몸 앞에서 X 로 엇갈림)
      const shake = Math.sin(u * 95) * 0.04 * kf(u, [0.2, 0], [0.26, 1], [0.4, 1], [0.44, 0]);
      arm(P, 'R', u, [[0, GUARD], [0.24, HIGH], [0.42, HIGH], [STRIKE_HIT[0], X, 'in'], [0.7, X], [1, REST]]);
      arm(P, 'L', u, [[0, GUARD], [0.24, HIGH], [0.42, HIGH], [0.47, HIGH], [STRIKE_HIT[1], X, 'in'], [0.75, X], [1, REST]]);
      P['shoulderR.rx'] += shake;
      P['shoulderL.rx'] -= shake;
      twist(P, kf(u, [0, 0], [0.42, -0.1], [STRIKE_HIT[0], 0.25], [STRIKE_HIT[1], -0.2], [0.8, 0], [1, 0]));
      crouch(P, kf(u, [0, 0.15], [0.24, 0.35], [0.42, 0.25], [STRIKE_HIT[1], 0.75, 'in'], [0.8, 0.65], [1, 0]));
      wideStance(P, kf(u, [0, 0.5], [0.4, 1], [0.85, 1], [1, 0]));
      P['spine.rx'] += kf(u, [0, 0], [0.24, -0.2], [0.42, -0.22], [STRIKE_HIT[1], 0.45, 'in'], [0.8, 0.35], [1, 0]);
      P['head.rx'] = kf(u, [0, 0], [0.24, 0.15], [STRIKE_HIT[1], -0.3], [1, 0]);
    },
  };
  // 회전베기: 두 팔을 양옆으로 쭉 벌리고 팽이처럼 세 바퀴 (목검 회전베기와 같은 길이·같은 바퀴 수), 도는 동안 여덟 번 벤다
  const WHIRL_HITS = Array.from({ length: 8 }, (_, i) => WHIRL.spin[0] + (WHIRL.spin[1] - WHIRL.spin[0]) * ((i + 0.5) / 8));
  const twinWhirl = {
    duration: WHIRL.dur, hitAt: WHIRL_HITS, equip: 'twinSword', rate: 36, rootRate: 40,
    fn(u, P, fx) {
      fx.carry = true;
      const [s0, s1] = WHIRL.spin;
      const w = Math.min(1, Math.max(0, (u - s0) / (s1 - s0)));
      P['root.ry'] = WHIRL.turns * TAU * (w - 0.25 * Math.sin(TAU * w) / TAU);
      fx.trail = u > s0 + 0.02 && u < s1;
      const WIDE = [-0.3, -1.45, -0.05, 1.5]; // 두 팔을 어깨높이 옆으로 쭉, 칼도 바깥으로 수평
      const HUG = [-1.1, 0.55, -1.0, 1.6]; // 돌기 전에 두 칼을 가슴 앞으로 엇갈려 감음
      arm(P, 'R', u, [[0, GUARD], [s0, HUG], [s0 + 0.08, WIDE, 'out'], [s1, WIDE], [s1 + 0.08, GUARD], [1, REST]]);
      arm(P, 'L', u, [[0, GUARD], [s0, HUG], [s0 + 0.08, WIDE, 'out'], [s1, WIDE], [s1 + 0.08, GUARD], [1, REST]]);
      crouch(P, kf(u, [0, 0.1], [s0, 0.5], [s0 + 0.08, 0.3], [s1, 0.3], [s1 + 0.05, 0.6], [0.9, 0.5], [1, 0]));
      wideStance(P, kf(u, [0, 0], [s0, 0.9], [s1 + 0.05, 1], [1, 0]));
      P['spine.rx'] += kf(u, [0, 0], [s0, 0.3], [s0 + 0.08, 0.05], [s1, 0.05], [s1 + 0.05, 0.4], [0.9, 0.35], [1, 0]);
      P['head.rx'] = -0.5 * P['spine.rx'];
    },
  };
  // 점프·더블 점프·대시 공격: 목검 것을 오른손으로 그대로 (왼손 칼은 균형을 잡는 팔에 들린 채)
  const keep = (name) => ({ ...ACTIONS[name], equip: 'twinSword' });
  return { twinSlash1, twinSlash2, twinStrike, twinWhirl, twinAir: keep('swordAir'), twinSlam: keep('swordSlam'), twinDash: keep('swordDash') };
}
