// 대검사(2차 전직) 나무 대검 동작: 기본 내려베기 · 강베기(내리찍기) · 회전베기(두 바퀴 수평)
// 모두 두 손으로 쥔다. 두 손이 쥔 자리와 칼 방향을 몸통 기준으로 정해 fx.grip 에 넣는다 (x 오른쪽(-)·왼쪽(+), y 위, z 앞).
// 시작과 끝은 평소 들고 다니는 자세(GREAT_GUARD: 오른 허리 옆에 쥐고 칼끝은 오른쪽 뒤 아래)라 동작이 끝나도 손이 튀지 않는다
// 무엇에 맞는지·얼마나 센지는 client/src/great.js
import { ACTIONS, POSE } from './actions.js';
import { GREAT_GUARD } from './equipment.js';

const { kf, gripPath, crouch, wideStance, twoHand } = POSE;
const TAU = Math.PI * 2;
const G = [GREAT_GUARD.pos, GREAT_GUARD.dir];
// 오른 어깨 위로 치켜든 자세: 칼은 어깨 너머 오른쪽 뒤로 (머리에 박히지 않게)
const RAISE = [[-0.1, 0.22, 0.06], [-0.55, 0.55, -0.62]];

// 허리 비틀기·숙이기·무릎 (몸통이 함께 돌아 칼도 함께 돈다)
function body(P, u, twist, lean, low, wide) {
  crouch(P, kf(u, ...low));
  wideStance(P, kf(u, ...wide));
  const tw = kf(u, ...twist);
  P['pelvis.ry'] = tw * 0.4;
  P['spine.ry'] = tw * 0.6;
  P['head.ry'] = -tw * 0.8; // 눈은 앞을
  const ln = kf(u, ...lean);
  P['spine.rx'] += ln;
  P['head.rx'] = -ln * 0.5;
}

// 기본 공격: 오른 어깨 위로 크게 치켜들었다가 앞으로 한 번 내려벤다 (목검 두 번 시간에 한 번)
export const GREAT_SLASH = { dur: 1.15, hit: 0.55 };
ACTIONS.greatSlash = {
  duration: GREAT_SLASH.dur, hitAt: GREAT_SLASH.hit, equip: 'greatSword', rate: 34, trail: [0.45, 0.68],
  fn(u, P, fx) {
    twoHand(P, fx);
    fx.grip = gripPath(u, [0, ...G], [0.36, ...RAISE], [0.44, RAISE[0], [-0.5, 0.6, -0.62]],
      [0.55, [-0.02, 0.14, 0.17], [-0.1, 0.12, 0.99], 'in'],
      [0.7, [0.0, 0.09, 0.16], [0.25, -0.3, 0.92], 'out'], [1, ...G]);
    fx.trail = u > 0.45 && u < 0.68;
    body(P, u, [[0, 0], [0.38, -0.7], [0.55, 0.2, 'in'], [0.75, 0.35], [1, 0]],
      [[0, 0], [0.38, -0.15], [0.55, 0.12, 'in'], [0.75, 0.15], [1, 0]],
      [[0, 0.1], [0.38, 0.15], [0.55, 0.4, 'in'], [0.75, 0.45], [1, 0.1]],
      [[0, 0], [0.3, 0.8], [0.8, 1], [1, 0]]);
  },
};

// 강베기 (대검): 대검을 머리 위로 들어 기를 모았다가(부르르) 땅을 내리찍는다
export const GREAT_STRIKE = { dur: 1.4, hit: 0.6, hold: [0.3, 0.48] };
ACTIONS.greatStrike = {
  duration: GREAT_STRIKE.dur, hitAt: GREAT_STRIKE.hit, equip: 'greatSword', rate: 34, trail: [0.5, 0.64],
  fn(u, P, fx) {
    twoHand(P, fx);
    const UP = [[-0.06, 0.25, 0.11], [-0.1, 0.95, -0.28]]; // 머리 위 (칼끝은 등 뒤로)
    const g = gripPath(u, [0, ...G], [0.3, ...UP], [0.48, ...UP],
      [0.6, [0.0, 0.09, 0.19], [0.02, 0.12, 0.99], 'in'],
      [0.74, [0.0, 0.075, 0.18], [0.02, -0.02, 1], 'out'], [1, ...G]);
    // 모으는 동안 칼끝이 잘게 떨린다
    const q = kf(u, [GREAT_STRIKE.hold[0] - 0.02, 0], [GREAT_STRIKE.hold[0] + 0.03, 1], [GREAT_STRIKE.hold[1], 1], [GREAT_STRIKE.hold[1] + 0.02, 0]);
    const tr = Math.sin(u * GREAT_STRIKE.dur * 90) * 0.04 * q;
    fx.grip = { pos: g.pos, dir: [g.dir[0] + tr, g.dir[1], g.dir[2] - tr * 0.5] };
    fx.trail = u > 0.5 && u < 0.64;
    body(P, u, [[0, 0], [0.3, -0.25], [0.6, 0.05, 'in'], [1, 0]],
      [[0, 0], [0.3, -0.12], [0.48, -0.15], [0.6, 0.5, 'in'], [0.8, 0.5], [1, 0]],
      [[0, 0.1], [0.3, 0.05], [0.48, 0.15], [0.6, 0.75, 'in'], [0.82, 0.7], [1, 0.1]],
      [[0, 0], [0.3, 0.6], [0.6, 1], [0.85, 1], [1, 0]]);
  },
};

// 회전베기 (대검): 오른쪽 뒤로 당겼다가 대검을 오른쪽 옆으로 수평으로 쭉 뻗고 두 바퀴 돈다. 도는 동안 hits 번 벤다
// (목검 회전베기는 세 바퀴 다섯 번: 대검은 무거워 두 바퀴 세 번, 대신 더 넓게)
export const GREAT_WHIRL = { dur: 1.9, spin: [0.18, 0.82], turns: 2 };
GREAT_WHIRL.hits = [1 / 6, 1 / 2, 5 / 6].map((w) => GREAT_WHIRL.spin[0] + (GREAT_WHIRL.spin[1] - GREAT_WHIRL.spin[0]) * w);
ACTIONS.greatWhirl = {
  duration: GREAT_WHIRL.dur, hitAt: GREAT_WHIRL.hits, equip: 'greatSword', rate: 36, rootRate: 40,
  fn(u, P, fx) {
    twoHand(P, fx);
    const [s0, s1] = GREAT_WHIRL.spin;
    const w = Math.min(1, Math.max(0, (u - s0) / (s1 - s0)));
    P['root.ry'] = GREAT_WHIRL.turns * TAU * (w - 0.25 * Math.sin(TAU * w) / TAU); // 처음과 끝은 조금 느리게, 늘 한쪽으로
    const PULL = [[-0.09, 0.12, 0.07], [-0.85, 0.12, -0.5]]; // 오른쪽 뒤로 당김
    const OUT = [[-0.07, 0.12, 0.13], [-0.93, 0.06, 0.36]]; // 오른쪽 옆으로 수평으로 쭉
    fx.grip = gripPath(u, [0, ...G], [s0, ...PULL], [s0 + 0.06, ...OUT, 'in'], [s1, ...OUT],
      [s1 + 0.06, [-0.01, 0.1, 0.16], [0.3, -0.2, 0.93], 'out'], [1, ...G]);
    fx.trail = u > s0 + 0.03 && u < s1;
    body(P, u, [[0, 0], [s0, -1.1], [s0 + 0.08, 0.3, 'in'], [s1, 0.3], [s1 + 0.06, 0.2], [1, 0]],
      [[0, 0], [s0, 0.15], [s0 + 0.08, 0.1], [s1, 0.1], [s1 + 0.06, 0.35], [0.92, 0.3], [1, 0]],
      [[0, 0.1], [s0, 0.45], [s0 + 0.08, 0.35], [s1, 0.35], [s1 + 0.06, 0.6], [0.92, 0.5], [1, 0.1]],
      [[0, 0], [s0, 0.9], [s1 + 0.05, 1], [1, 0]]);
    P['spine.rz'] = kf(u, [0, 0], [s0 + 0.08, 0.14], [s1, 0.14], [s1 + 0.06, 0]); // 칼 반대쪽으로 몸을 기울여 버틴다
  },
};
