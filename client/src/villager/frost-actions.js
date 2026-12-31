// 빙결술사(2차 전직) 동작: 아이스스톰 (SKILLS.iceStorm, Lv 35)
// 왼손으로 책을 가슴 앞에 받친 채(equipment.js armL) 오른손을 머리 옆 위로 들어 바람을 젓듯 돌린다 (누르고 있는 동안 계속) → 떼면 손을 아래로 털며 끝낸다
import { SKILLS } from '../../../shared/world.js';
import { NEEDLE_T } from '../needle-time.js';
import { ACTIONS, POSE, ARM_REST } from './actions.js';

const { kf, crouch, wideStance, sm } = POSE;
const S = SKILLS.iceStorm;
const NEEDLE_GAP = SKILLS.iceNeedle.gap;
const HOLD = 60; // character.js LOOP_TIME 과 같게 (끝은 main.js 가 낸다: S.dur 초)
export const STORM_T = { raise: 0.3, end: 0.5, ticks: Math.floor(S.dur / S.gap + 1e-9) }; // 초: 팔을 다 든 때 · 끝내는 동작 길이 / 맞히는 횟수

// up: 팔을 든 정도 0~1 · a: 손이 도는 각 · down: 털어 내린 정도
function stormPose(P, fx, up, a, down = 0) {
  const c = Math.cos(a), s = Math.sin(a);
  fx.shoulderIn = 0;
  crouch(P, 0.22 * up + 0.4 * down);
  wideStance(P, 0.7 * Math.max(up, down));
  P['shoulderR.rx'] = (-0.45 + 0.5 * c) * up - 0.55 * down; // 큰 머리에 가리지 않게 옆으로 비스듬히 벌려 들고 크게 돌린다
  P['shoulderR.rz'] = -ARM_REST + (ARM_REST - 1.95 + 0.26 * s) * up - 0.35 * down;
  P['elbowR.rx'] = (-0.12 - 0.1 * c) * up - 0.15 * down;
  P['handR.rx'] = -0.2 * up + 0.3 * down;
  // 몸은 손을 따라 작게 원을 그린다
  P['spine.rx'] = (P['spine.rx'] ?? 0) + (-0.05 + 0.04 * c) * up + 0.22 * down;
  P['spine.rz'] = 0.05 * s * up;
  P['spine.ry'] = 0.1 * s * up - 0.16 * down;
  P['head.rx'] = -0.1 * up - 0.08 * down;
  fx.glow = 1.6 * up;
  fx.charge = up > 0.6 ? 0.9 + 0.15 * s : 0; // 손끝에 맺힌 결정
}
ACTIONS.iceStorm = {
  // 첫 번째(0.05초)는 폭풍을 피우는 때, 그 뒤가 맞히는 때 (main.js hitFx)
  duration: HOLD, hold: true, equip: 'frostBook', rate: 40, hitAt: [0.05, ...Array.from({ length: STORM_T.ticks }, (_, i) => (i + 1) * S.gap)].map((t) => t / HOLD),
  fn(_u, P, fx, sec) { stormPose(P, fx, sm(sec, 0, STORM_T.raise), sec * 6.5); },
};
ACTIONS.iceStormEnd = {
  duration: STORM_T.end, equip: 'frostBook', rate: 40,
  fn(u, P, fx) { stormPose(P, fx, kf(u, [0, 1], [0.3, 0, 'in'], [1, 0]), 0, kf(u, [0, 0], [0.32, 1, 'in'], [0.55, 1], [1, 0])); fx.charge = 0; },
};

// 아이스 니들 (Lv 40, SKILLS.iceNeedle): 책 쏘기 몸짓을 길게 — 손을 들어 가시를 하나씩 불러내고(머리 뒤에 맺힘, client/src/ice-needle.js) 다 모이면 앞으로 뻗어 일제히 날린다
ACTIONS.bookNeedle = {
  duration: NEEDLE_T.end, hitAt: NEEDLE_T.fire / NEEDLE_T.end, equip: 'frostBook',
  fn(u, P, fx) {
    const T = NEEDLE_T, t = u * T.end, aim = T.fire - 0.12; // aim: 뻗기 시작하는 때
    const b = t < T.start ? 0.28 * t / T.start
      : t < aim ? 0.28 + 0.3 * (t - T.start) / (aim - T.start)
        : t < T.fire ? 0.58 + 0.18 * (t - aim) / (T.fire - aim)
          : 0.76 + 0.24 * (t - T.fire) / (T.end - T.fire);
    ACTIONS.bookBolt.fn(b, P, fx);
    if (t > T.start && t < aim) { // 가시가 맺힐 때마다 손을 톡 튕긴다
      const beat = ((t - T.start) / NEEDLE_GAP) % 1, flick = Math.max(0, 1 - beat * 4);
      P['shoulderR.rx'] -= 0.5 + 0.12 * flick; // 손을 머리 높이로
      P['handR.rx'] -= 0.25 * flick;
      P['spine.rx'] -= 0.05;
      P['head.rx'] = -0.12;
    }
    fx.glow = t < T.fire ? 1.2 : fx.glow;
    fx.charge = t < T.fire ? 0.35 : 0;
  },
};
