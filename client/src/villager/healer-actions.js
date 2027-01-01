// 힐러 동작: 나무 십자가 기본 공격. 십자가를 망치처럼 쥐고, 공격 키를 누르고 있는 동안 쉬지 않고 뚝딱뚝딱 내려찍는다
// healPound1 = 첫 타 (들고 있던 자세에서) · healPound2 ↔ healPound3 = 이어 찍기 (찍고 튕긴 자세에서 바로 다시 치켜든다)
//   둘을 번갈아 쓰는 까닭: 같은 동작이 이어지면 친구 화면이 새로 친 줄 모른다. 찍는 자리도 좌우로 조금 달라 덜 기계 같다
// 방향은 몸 기준: x+ 왼쪽 · y+ 위 · z+ 앞 (assassin-actions.js 와 같은 한 손 쥐기 키)
import { ACTIONS, ARM_REST, POSE } from './actions.js';

const { kf, crouch, wideStance, legs, sm, key, swordPath, swordLeftArm, SHOULDER_R } = POSE;

export const READY = key(0, [-0.15, -0.9, 0.35], 0.18, [0.02, 0.75, 0.65], [-0.3, -0.4, -1]);
// 초: 다 치켜든 때 · 찍는 때 · 튕긴 때 · 다음 타로 넘어가는 때 · 끝 (첫 타는 드는 데 조금 더 걸린다)
const FIRST = { up: 0.17, hold: 0.21, hit: 0.3, bounce: 0.35, next: 0.41, end: 0.72 };
const LOOP = { up: 0.13, hold: 0.17, hit: 0.26, bounce: 0.31, next: 0.37, end: 0.68 };
const SPIN = Math.PI / 2;
export const POUND = { FIRST, LOOP };
const lift = (x) => [[-0.75 + x * 0.5, 0.8, 0.2], 0.205, [-0.55, 0.8, -0.6], [-1, -0.25, 0.1]]; // 머리 오른쪽 위로 치켜들어 십자가를 뒤로 젖힌다
const swing = [[-0.95, 0.1, 0.65], 0.205, [-0.6, 0.65, 0.45], [-1, -0.4, 0]]; // 다시 치켜들 때 거쳐 가는 자리: 귀를 스치지 않게 바깥으로 돈다
const down = (x) => [[x, -0.85, 0.8], 0.21, [x * 0.5, -0.55, 0.85], [-0.8, -0.5, -0.2]]; // 앞 아래로 내려찍는다
const rebound = (x) => [[x, -0.5, 0.95], 0.195, [x * 0.5, -0.05, 1], [-0.8, -0.5, -0.2]]; // 찍고 살짝 튕긴다

// x: 찍는 자리 (왼쪽 +) · from: 앞 타의 찍는 자리 (없으면 첫 타)
function pound(x, from = null) {
  const T = from == null ? FIRST : LOOP, D = T.end, U = (sec) => sec / D, link = from != null;
  const keys = [
    link ? key(0, ...rebound(from)) : READY,
    ...(link ? [key(U(T.up * 0.55), ...swing, 'out')] : []), key(U(T.up), ...lift(x), 'out2'), key(U(T.hold), ...lift(x)),
    key(U(T.hit), ...down(x), 'in2'), key(U(T.bounce), ...rebound(x), 'out2'), key(U(T.next), ...rebound(x)),
    { ...READY, u: 0.95 },
  ];
  const at = (a, up, hit, end) => [[0, a], [U(T.up), up], [U(T.hold), up], [U(T.hit), hit, 'in2'], [U(T.next), end], [1, 0]];
  const start = (end) => (link ? end : 0); // 이어 찍기는 앞 타가 넘겨준 몸 자세 그대로 시작한다
  const lean = at(start(0.3), -0.2, 0.5, 0.3), sink = at(start(0.5), 0, 0.85, 0.5), twist = at(start(0.16), -0.42, 0.3, 0.16);
  const knee = [[0, 0], [U(T.up), 1, 'out2'], [U(T.hold), 1], [U(T.hit), 0, 'in2'], [1, 0]]; // 치켜들 때 왼발을 들었다가 찍으며 함께 쿵 딛는다
  return {
    duration: D, hitAt: U(T.hit), equip: 'woodCross', rate: 70, trail: [U(T.hold), U(T.hit) + 0.03], // 자국 색은 다른 1차 무기와 같게
    fn(u, P, fx) {
      const sec = u * D, back = sm(u, U(T.next), 1);
      const jolt = sec > T.hit && sec < T.bounce + 0.04 ? Math.sin((sec - T.hit) * 90) * 0.03 * (1 - (sec - T.hit) / (T.bounce + 0.04 - T.hit)) : 0; // 찍은 순간 손에 오는 울림
      crouch(P, kf(u, ...sink));
      wideStance(P, link ? 0.7 * (1 - back) : 0.7 * sm(sec, 0, T.up) * (1 - back));
      const kn = kf(u, ...knee);
      P['hipL.rx'] -= 0.55 * kn; P['kneeL.rx'] += 0.75 * kn; P['footL.rx'] -= 0.1 * kn;
      const l = kf(u, ...lean), tw = kf(u, ...twist);
      P['spine.rx'] += l + jolt;
      P['spine.ry'] = tw * 0.65;
      P['pelvis.ry'] = tw * 0.35;
      P['head.rx'] = -l * 0.45; // 찍는 자리를 본다
      P['head.ry'] = -tw * 0.8;
      const down01 = kf(u, [0, link ? 0.6 : 0], [U(T.up), 0], [U(T.hold), 0], [U(T.hit), 1, 'in2'], [U(T.next), 0.6], [1, 0]); // 왼팔은 반대로: 치켜들 때 앞으로, 찍을 때 뒤로
      swordLeftArm(P, 0.6, -0.55 + down01 * 0.75, -0.95 + down01 * 0.3, link ? back : Math.max(back, 1 - sm(sec, 0, T.up)));
      P['shoulderR.rz'] = -ARM_REST; P['shoulderR.rx'] = -0.1; P['elbowR.rx'] = -0.08; // 손을 놓으면 돌아갈 평소 자세
      const g = swordPath(Math.min(u, 0.95), keys);
      fx.oneHand = { arm: g.pos.map((v, n) => v - SHOULDER_R[n]), dir: g.dir, pole: g.pole, body: true, w: (link ? 1 : sm(sec, 0, 0.1)) * (1 - sm(u, 0.88, 1)) };
      fx.carry = sec > T.next;
      fx.oneHand.spin = SPIN * (link ? 1 : sm(sec, 0, T.up)) * (1 - back); // 가로대 끝이 망치 머리처럼 아래를 찍게 십자가를 돌려 쥔다
      fx.trail = sec > T.hold && sec < T.hit + 0.02;
    },
  };
}
ACTIONS.healPound1 = pound(0.05);
ACTIONS.healPound2 = pound(0.2, 0.05);
ACTIONS.healPound3 = pound(0.05, 0.2);

// ── 점프 · 더블 점프 · 대시 공격 ── 길이와 맞는 때는 목검·몽둥이와 같다 (main.js HIT_DELAY)
// 셋 다 십자가를 망치처럼 돌려 쥐어 가로대 끝이 먼저 나간다. t: 키 시각, w: 쥔 정도, spin: 돌려 쥔 각도 (휘두르는 면이 달라 동작마다 다르다: 납작한 면으로 치지 않게)
export function swingCross(P, fx, keys, t, w, spin) {
  // 손을 놓으면 돌아갈 평소 자세. 쥔 만큼만 바꾼다: 점프·공중제비의 팔에서 한 번에 바꾸면 이어받는 순간 팔이 휙 돈다
  for (const [k, v] of [['shoulderR.rz', -ARM_REST], ['shoulderR.rx', -0.1], ['elbowR.rx', -0.08]]) P[k] = (P[k] ?? v) * (1 - w) + v * w;
  const g = swordPath(Math.min(t, keys.at(-1).u), keys);
  fx.oneHand = { arm: g.pos.map((v, n) => v - SHOULDER_R[n]), dir: g.dir, pole: g.pole, body: true, w, spin };
  fx.carry = t > keys.at(-2).u; // 돌아오기 시작하면 손목도 들고 다니는 각도로 (동작이 끝난 뒤 무기가 따로 한 번 더 움직이지 않게)
}
const AIR_SPIN = SPIN + 0.58, DASH_SPIN = 0;
export const SLAM_SPIN = SPIN - 1.02;
export const CARRY = [[-0.15, -0.9, 0.35], 0.19, [0.02, 0.75, 0.65], [-0.3, -0.5, -1]]; // 평소 들고 다니는 자세 가까이 (여기서 손을 놓는다)

// 점프 공격: 뛰어오른 높이를 이어받아, 공중에서 가슴을 펴며 십자가를 오른 어깨 뒤로 젖혔다가 몸을 접으며 왼쪽 앞 아래로 내려친다
const AIR_KEYS = [READY, key(0.17, [-0.95, -0.05, 0.55], 0.2, [-0.6, 0.75, 0.25], [-0.9, -0.5, -0.3]),
  key(0.32, [-0.8, 0.75, -0.05], 0.205, [-0.45, 0.6, -0.75], [-1, -0.25, 0.1], 'out'), key(0.36, [-0.8, 0.75, -0.05], 0.205, [-0.45, 0.6, -0.75], [-1, -0.25, 0.1]),
  key(0.5, [-0.05, -0.2, 1], 0.212, [0.1, 0.1, 1], [-0.9, -0.5, -0.1], 'in'), key(0.8, [0.3, -0.75, 0.75], 0.21, [0.35, -0.7, 0.6], [-0.8, -0.6, -0.2], 'out'),
  key(0.95, [0.3, -0.75, 0.75], 0.21, [0.35, -0.7, 0.6], [-0.8, -0.6, -0.2]), key(1.45, ...CARRY)];
ACTIONS.healAir = {
  duration: 0.95, equip: 'woodCross', rate: 40, rootRate: 120, hitAfter: 0.19, offset: 0.15,
  fn(u, P, fx, sec, sec0) {
    ACTIONS.jump.fn(u, P);
    const v = (sec - (sec0 || 0.15)) / 0.38; // 휘두르기 시작부터 (0.5 = 타격)
    if (v < 0) return;
    const back = kf(v, [0.95, 0], [1.5, 1]), fold = 1 - sm(u, 0.62, 0.76); // 착지가 가까워지면 점프 착지 자세로
    swingCross(P, fx, AIR_KEYS, v, sm(v, 0, 0.2) * (1 - sm(v, 1.35, 1.6)), AIR_SPIN * sm(v, 0, 0.3) * (1 - back));
    fx.trail = v > 0.36 && v < 0.75;
    const tw = kf(v, [0, 0], [0.3, -1.0], [0.36, -1.0], [0.5, 0.15, 'in'], [0.8, 0.75, 'out'], [0.95, 0.7], [1.6, 0]);
    P['pelvis.ry'] = tw * 0.4;
    P['spine.ry'] = tw * 0.6;
    P['spine.rz'] = kf(v, [0, 0], [0.3, -0.12], [0.55, 0.1], [1.3, 0]);
    const bend = kf(v, [0, 0], [0.32, -0.26], [0.36, -0.26], [0.5, 0.3, 'in'], [0.8, 0.5, 'out'], [1.5, 0]) * fold; // 활처럼 젖혔다가 접는다
    P['spine.rx'] += bend;
    P['head.rx'] -= bend * 0.55;
    P['head.ry'] = -tw * 0.8;
    // 다리: 젖힐 때 두 발을 뒤로 차올렸다가, 내려치며 무릎을 앞으로 당긴다
    const arch = kf(v, [0, 0], [0.32, 1], [0.36, 1], [0.52, 0, 'in']) * fold, tuck = kf(v, [0.36, 0], [0.55, 1, 'in'], [1.0, 1], [1.5, 0.4]) * fold;
    P['hipL.rx'] += 0.55 * arch - 0.55 * tuck; P['kneeL.rx'] += 0.35 * arch + 0.45 * tuck;
    P['hipR.rx'] += 1.0 * arch + 0.25 * tuck; P['kneeR.rx'] += 0.2 * arch + 0.15 * tuck;
    P['footL.rx'] += 0.2 * arch; P['footR.rx'] += 0.3 * arch;
    swordLeftArm(P, kf(v, [0, 0.6], [0.3, 0.9], [0.5, 1.0], [0.85, 0.7]), kf(v, [0, -0.3], [0.32, -1.3], [0.36, -1.3], [0.5, 0.1, 'in'], [0.85, 0.35]),
      kf(v, [0, -0.5], [0.3, -0.5], [0.5, -0.9, 'in'], [0.85, -0.7]), back); // 왼팔: 앞으로 뻗어 겨누었다가 뒤로 젖힌다
  },
};

// 더블 점프 공격: 공중제비를 돌며 십자가를 머리 옆 뒤로 치켜들고, 착지하는 순간 무릎을 깊이 굽히며 발 앞의 땅을 쾅 찍는다
export const SLAM_UP = [[-0.75, 0.85, 0.05], 0.205, [-0.5, 0.75, -0.7], [-1, -0.25, 0.1]];
const SLAM_DOWN = [[-0.02, -1, 0.55], 0.2165, [0, -0.93, 0.45], [-0.8, -0.5, -0.2]];
const SLAM_BACK = [[-0.02, -0.88, 0.78], 0.208, [0, -0.5, 0.9], [-0.8, -0.5, -0.2]]; // 찍고 살짝 튕긴다
// down: 찍는 자세 · after: 그 뒤 [찍고 나서 몇 초, 자세] (0.3초까지 버틴다)
export const flipSlam = (down, after) => ({
  duration: 1.15, equip: 'woodCross', rate: 40, rootRate: 18, hitAt: (0.74 * 0.85 + 0.02) / 1.15, offset: 0.2,
  fn(u, P, fx, sec, sec0) {
    const F = 0.85, TL = 0.74 * F; // 공중제비 길이 · 발이 땅에 닿는 때
    ACTIONS.flip.fn(Math.min(1, sec / F), P);
    const s0 = sec0 || 0.2;
    if (sec < s0) return;
    const top = Math.max(s0 + 0.06, TL - 0.16), hold = Math.max(top + 0.01, TL - 0.1); const grip = Math.min(s0 + 0.2, top); // 도는 동안 천천히 고쳐 쥔다 (빨리 쥐면 무기가 한 장면에 휙 돈다)
    const keys = [{ ...READY, u: s0 }, key(top, ...SLAM_UP), key(hold, ...SLAM_UP), key(TL + 0.02, ...down, 'in'),
      ...after.map(([s, pose]) => key(TL + s, ...pose, 'out')), key(TL + 0.3, ...after.at(-1)[1]), key(TL + 0.5, ...CARRY)];
    const back = kf(sec, [TL + 0.3, 0], [1.12, 1]);
    swingCross(P, fx, keys, sec, sm(sec, s0, grip) * (1 - sm(sec, TL + 0.42, 1.15)), SLAM_SPIN * sm(sec, s0, grip) * (1 - back));
    fx.trail = sec > hold && sec < TL + 0.05;
    const since = sec - TL - 0.02;
    const jolt = since > 0 ? Math.sin(since * 60) * Math.exp(-since * 14) : 0; // 땅을 찍은 울림
    const tw = kf(sec, [s0, 0], [top, -0.5], [hold, -0.5], [TL + 0.02, 0.2, 'in'], [TL + 0.3, 0.2], [1.15, 0]);
    P['pelvis.ry'] = tw * 0.4;
    P['spine.ry'] = tw * 0.6;
    P['head.ry'] = -tw * 0.9;
    const k = kf(sec, [TL - 0.08, 0], [TL + 0.04, 1], [TL + 0.3, 1], [1.15, 0]); // 왼발을 내딛고 깊이 굽혀 버텼다가 일어난다
    if (k > 0) {
      legs(P, k, [-0.25, 1.25], [-1.05, 1.45], kf(sec / F, [0.6, 0], [0.74, 0.3], [0.84, 0.42], [1, 0]));
      P['spine.rx'] = (P['spine.rx'] ?? 0) * (1 - k) + (0.98 + jolt * 0.06) * k;
      P['head.rx'] = -0.5 * P['spine.rx'];
      wideStance(P, 0.7 * k);
    }
    swordLeftArm(P, kf(sec, [s0, 0.5], [top, 0.8], [TL + 0.02, 1.0], [TL + 0.3, 0.9]), kf(sec, [s0, -0.6], [top, -1.0], [TL + 0.02, 0.45, 'in'], [TL + 0.3, 0.4]),
      kf(sec, [s0, -0.8], [top, -0.5], [TL + 0.02, -0.6, 'in'], [TL + 0.3, -0.6]), back);
  },
});
ACTIONS.healSlam = flipSlam(SLAM_DOWN, [[0.09, SLAM_BACK]]);

// 대시 공격: 달리던 기세로 뛰어들며 십자가를 오른쪽 뒤로 길게 당겼다가, 발을 크게 내딛으며 허리 높이에서 앞으로 휘둘러 치고 왼쪽 위로 넘긴다
const DASH_KEYS = [READY, key(0.14, [-0.85, -0.6, 0.1], 0.2, [-0.6, 0.35, 0.6], [-0.5, -0.4, -1]),
  key(0.28, [-0.95, -0.15, -0.5], 0.212, [-0.75, 0.3, -0.6], [-0.4, -1, -0.3], 'out'), key(0.33, [-0.95, -0.15, -0.5], 0.212, [-0.75, 0.3, -0.6], [-0.4, -1, -0.3]),
  key(0.48, [-0.05, -0.3, 1], 0.2165, [0.15, 0, 1], [-0.5, -1, 0], 'in'), key(0.66, [0.5, 0.05, 0.85], 0.205, [0.8, 0.4, 0.45], [-0.4, -1, 0.1], 'out'),
  key(0.76, [0.5, 0.05, 0.85], 0.205, [0.8, 0.4, 0.45], [-0.4, -1, 0.1]), key(0.97, ...CARRY)];
ACTIONS.healDash = {
  duration: 0.62, hitAt: 0.48, equip: 'woodCross', rate: 40, rootRate: 120, trail: [0.34, 0.64],
  fn(u, P, fx) {
    const back = kf(u, [0.76, 0], [1, 1]);
    swingCross(P, fx, DASH_KEYS, u, sm(u, 0, 0.12) * (1 - sm(u, 0.88, 1)), DASH_SPIN * sm(u, 0, 0.26) * (1 - back));
    // 오른발로 박차고 왼무릎을 끌어올렸다가, 치며 왼발을 크게 내딛는다 (목검 대시와 같은 발)
    legs(P, 1, [kf(u, [0, 0.3], [0.3, 0.55], [0.48, 0.3], [1, 0]), kf(u, [0, 0.5], [0.3, 0.9], [0.48, 1.1], [1, 0.1])],
      [kf(u, [0, -0.4], [0.3, -0.85], [0.48, -1.2], [1, -0.1]), kf(u, [0, 0.5], [0.3, 1.0], [0.48, 1.6], [1, 0.15])]);
    wideStance(P, 0.5 * kf(u, [0.32, 0], [0.5, 1, 'in'], [0.72, 1], [1, 0]));
    P['spine.rx'] = kf(u, [0, 0.15], [0.3, 0.12], [0.48, 0.38, 'in'], [0.66, 0.2], [0.76, 0.18], [1, 0]);
    P['head.rx'] = -0.55 * P['spine.rx'];
    const tw = kf(u, [0, 0], [0.28, -1.4], [0.33, -1.4], [0.48, 0.25, 'in'], [0.66, 1.05, 'out'], [0.76, 1.0], [1, 0]); // 허리를 감았다가 풀며 친다
    P['pelvis.ry'] = tw * 0.4;
    P['spine.ry'] = tw * 0.6;
    P['spine.rz'] = kf(u, [0, 0], [0.3, -0.12], [0.5, 0.1], [0.8, 0]);
    P['head.ry'] = -tw * 0.75;
    P['root.py'] = (P['root.py'] ?? 0) + kf(u, [0, 0], [0.26, 0.08], [0.46, 0]);
    swordLeftArm(P, kf(u, [0, 0.6], [0.3, 1.0], [0.48, 1.0], [0.66, 0.6]), kf(u, [0, -0.3], [0.3, -0.7], [0.48, 0.15, 'in'], [0.66, 0.4]),
      kf(u, [0, -0.5], [0.3, -0.8], [0.48, -0.9, 'in'], [0.66, -0.7]), back);
  },
};

// ── 스킬: 힐 · 축복 ── 치는 동작이 아니라 십자가를 들어 보이는 동작 (hitAt = 다 들어 올린 순간, main.js castHealer)
// 힐: 십자가를 가슴 앞에 모으며 살짝 웅크렸다가, 앞 위로 쭉 내밀어 잠깐 버틴다
// 축복: 더 깊이 웅크렸다가 두 팔을 머리 양옆 위로 번쩍 들고 가슴을 편다
// hop: 들어 올리며 폴짝 뜨는 높이 · turn: 십자가 든 어깨를 앞으로 내미는 만큼
// rest: 끝날 때 무기가 향하는 쪽 (들고 다니는 방향과 다르면 놓는 순간 무기가 까딱 넘어졌다 선다: 긴 지팡이)
export function pray({ sec, gather, raise, hold, arm, tilt, bend, left, open, hop, turn, rest: end }) {
  const U = (s) => s / sec;
  const near = [[0.28, -0.62, 0.85], 0.17, [0.05, 0.8, 0.75], [-0.8, -0.6, -0.1]]; // 가슴 앞 (곰발톱 끝이 턱에 닿지 않게 앞으로 눕힌다)
  const far = [arm, 0.205, tilt, [-0.9, -0.35, 0]];
  const keys = [READY, key(U(gather), ...near, 'out2'), key(U(raise), ...far, 'out2'), key(U(hold), ...far), { ...READY, u: 0.95, ...(end && { dir: end }) }];
  return {
    duration: sec, hitAt: U(raise), equip: 'woodCross',
    fn(u, P, fx) {
      const s = u * sec;
      const low = kf(u, [0, 0], [U(gather), 1, 'out'], [U(raise), 0, 'in']); // 모으며 웅크리기
      const up = kf(u, [U(gather), 0], [U(raise), 1, 'out2'], [U(hold), 1], [1, 0]); // 들어 올리기
      const air = kf(u, [U(gather + 0.04), 0], [U(raise), 1, 'out2'], [U(raise + 0.13), 0, 'in2']); // 폴짝
      const land = kf(u, [U(raise + 0.1), 0], [U(raise + 0.16), 1], [U(raise + 0.32), 0]); // 내려앉으며 살짝 굽힘
      const sway = up * Math.sin(Math.max(0, s - raise) * 9) * 0.04; // 든 채로 살랑
      crouch(P, bend * low + 0.3 * open * land);
      P['pelvis.py'] += hop * air;
      for (const k of ['R', 'L']) { P[`hip${k}.rx`] -= 0.25 * air * open; P[`knee${k}.rx`] += 0.7 * air * open; P[`foot${k}.rx`] += 0.35 * air; } // 뜬 동안 발끝이 처진다
      wideStance(P, 0.3 * open * up);
      P['spine.rx'] = 0.3 * low - 0.16 * open * up;
      P['spine.ry'] = turn * (up - 0.4 * low); P['pelvis.ry'] = turn * 0.4 * up; P['spine.rz'] = sway;
      P['head.ry'] = -turn * up;
      P['head.rx'] = 0.24 * low - 0.26 * open * up; // 모을 때는 숙이고, 들 때는 십자가를 올려다본다
      const L = { 'shoulderL.rx': [-0.75, left[0]], 'shoulderL.rz': [-0.15, left[1]], 'elbowL.rx': [-1.5, left[2]] }; // 왼손: 십자가에 모았다가 [들었을 때] 자리로
      const rest = { 'shoulderL.rx': 0, 'shoulderL.rz': ARM_REST, 'elbowL.rx': -0.08 };
      const g01 = kf(u, [0, 0], [U(gather), 1, 'out'], [U(raise), 0]);
      for (const k in L) P[k] = rest[k] + (L[k][0] - rest[k]) * g01 + (L[k][1] - rest[k]) * up;
      P['shoulderR.rz'] = -ARM_REST; P['shoulderR.rx'] = -0.1; P['elbowR.rx'] = -0.08;
      const g = swordPath(Math.min(u, 0.95), keys);
      fx.oneHand = { arm: g.pos.map((v, n) => v - SHOULDER_R[n]), dir: g.dir, pole: g.pole, body: true, w: sm(s, 0, 0.1) * (1 - sm(u, 0.88, 1)) };
      fx.carry = u > 0.86; // 팔이 다 내려온 뒤에 (든 채로 바꾸면 손목이 꺾이며 무기가 번쩍 섰다 눕는다)
    },
  };
}
const STAFF_REST = [-0.3, 0.9, 0.3]; // 십장을 들고 다니는 방향
ACTIONS.healCast = pray({ sec: 0.95, gather: 0.22, raise: 0.42, hold: 0.68, arm: [-0.8, 0.7, 0.8], tilt: [-0.3, 1, 0.3], bend: 0.6, left: [0.35, 1.15, -0.25], open: 0.6, hop: 0.03, turn: 0.32 });
ACTIONS.blessCast = pray({ sec: 1.25, gather: 0.3, raise: 0.56, hold: 0.95, arm: [-0.85, 1, 0.5], tilt: [-0.45, 1, 0.3], bend: 0.95, left: [-2.6, 0.85, -0.05], open: 1, hop: 0.085, turn: 0 });
// 보호 (사제): 지팡이를 몸 앞에 곧게 세워 들고, 왼손을 앞으로 내밀어 막아서듯 버틴다
ACTIONS.protectCast = pray({ sec: 1.1, gather: 0.25, raise: 0.48, hold: 0.8, arm: [-0.45, 0.2, 1], tilt: [-0.1, 1, 0.1], bend: 0.7, left: [-1.35, 0.35, -0.2], open: 0.5, hop: 0.04, turn: 0, rest: STAFF_REST });
// 다수 회복 (사제): 깊이 웅크렸다가 지팡이를 머리 위로 번쩍 들고 왼팔도 활짝 편다
ACTIONS.healAllCast = pray({ sec: 1.15, gather: 0.27, raise: 0.5, hold: 0.85, arm: [-0.85, 0.9, 0.6], tilt: [-0.4, 1, 0.3], bend: 0.9, left: [-2.2, 1.15, -0.05], open: 1, hop: 0.07, turn: 0, rest: STAFF_REST });
// 축원 (사제 Lv 40): 깊이 웅크렸다가 십장을 머리 위로 곧게 세워 높이 들고, 왼손도 십장 곁으로 높이 올린다 (두 손으로 받쳐 올리듯). 다른 시전보다 길게 버틴다
ACTIONS.wishCast = pray({ sec: 1.35, gather: 0.32, raise: 0.62, hold: 1.05, arm: [-0.4, 1, 0.35], tilt: [-0.05, 1, 0.1], bend: 1, left: [-2.75, 0.4, -0.12], open: 1, hop: 0.09, turn: 0, rest: STAFF_REST });
