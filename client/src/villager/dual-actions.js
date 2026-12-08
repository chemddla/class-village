// 쌍검사(2차 전직) 동작: 양손에 쥔 검(equipment.js twinSword)으로 베기 (docs/2차_전직_설계.md 2-3 · 7장)
// actions.js 가 도우미를 넘겨 ACTIONS 에 더한다 (Object.assign(ACTIONS, dualActions(...))). 다른 2차 직업과 합치기 쉽게 한 파일에 모음.
// 기본 공격은 목검 1타(한 손 IK)를 오른손·왼손 번갈아 쓰고, 강베기·회전베기는 두 팔이 함께 움직여야 해서 두 팔 관절 각도(FK)로만 휘두른다.
// 부호 (actions.js 와 같음): 어깨 rx < 0 이면 팔이 앞·위로, 오른팔 rz < 0 · 왼팔 rz > 0 이면 옆으로 벌림 (반대면 몸 앞을 가로지름), 팔꿈치 rx < 0 이면 굽힘
// 칼은 주먹 속에서 들고 다닐 때 각도(carry) 그대로 아래팔 앞으로 뻗는다 (fx.carry)

// 좌우 뒤집기: 관절 값 이름의 R ↔ L 을 바꾸고, 몸 옆쪽으로 도는 값(ry · rz)과 옆으로 옮기는 값(px)은 부호를 뒤집는다
const FLIP = new Set(['ry', 'rz', 'px']);
function mirrorPose(P) {
  const out = {};
  for (const [k, v] of Object.entries(P)) {
    const [joint, prop] = k.split('.');
    const j = /[RL]$/.test(joint) ? joint.slice(0, -1) + (joint.endsWith('R') ? 'L' : 'R') : joint;
    out[`${j}.${prop}`] = FLIP.has(prop) ? -v : v;
  }
  return out;
}
// 한 손 쥐기 겨냥(몸 기준 방향들)을 좌우로: x(오른쪽 - · 왼쪽 +)만 뒤집는다
const flipX = (v) => v && [-v[0], v[1], v[2]];
const mirrorAim = (a) => ({ ...a, arm: flipX(a.arm), pos: flipX(a.pos), dir: flipX(a.dir), pole: flipX(a.pole), roll: flipX(a.roll) });

export function dualActions({ kf, crouch, wideStance, ARM_REST, WHIRL, TAU, ACTIONS }) {
  // 두 팔 자세 하나: [어깨 rx, 어깨 rz(오른팔 기준, 왼팔은 부호를 뒤집음), 팔꿈치 rx, 손 rx]
  // 손 rx: 주먹 속 칼이 몸 앞 면에서 도는 각도 (두 손 같은 값이면 좌우 대칭). -1.5 바깥 옆 · 0 위 · 1.5 몸 안쪽 옆 · 2.2 안쪽 아래
  const GUARD = [-0.9, -0.1, -1.0, 0]; // 다음 칼을 기다리며 가슴 앞에 V 자로 세워 듦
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
  // 기본 공격: 목검 기본 공격 1타(swordSlash1)를 오른손 → 왼손(좌우로 뒤집어) 번갈아 (main.js 가 TWIN1 ↔ TWIN2 로 잇는다)
  // 목검보다 조금 빠르게(SPEED) 휘두르고, 한 대 배수(JOB2.dual.mult)로 목검보다 살짝 센 정도에 맞춘다
  const SPEED = 0.8; // 목검 1타 길이에 곱함
  const base = ACTIONS.swordSlash1;
  // 쉬는 손: 목검 1타의 '팔을 벌려 균형 잡기' 대신, 칼을 든 채 가슴 앞에 세워 든다 (벌리면 칼이 옆으로 길게 삐져나온다)
  const rest = (P, s, u) => arm(P, s, u, [[0, GUARD], [0.85, GUARD], [1, REST]]);
  const twinSlash1 = {
    ...base, duration: base.duration * SPEED, equip: 'twinSword',
    fn(u, P, fx) {
      base.fn(u, P, fx);
      rest(P, 'L', u);
    },
  };
  const twinSlash2 = {
    ...base, duration: base.duration * SPEED, equip: 'twinSword', trailL: true,
    fn(u, P, fx) {
      const Q = mirrorPose(P);
      const f = {};
      base.fn(u, Q, f);
      Object.assign(P, mirrorPose(Q));
      for (const k in f) if (k !== 'oneHand') fx[k] = f[k];
      if (f.oneHand) fx.oneHandL = mirrorAim(f.oneHand); // 왼손으로 쥐고 휘두른다 (equipment.js oneHandGrip 'L')
      rest(P, 'R', u);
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
