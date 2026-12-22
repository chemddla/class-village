// 힐러 동작: 나무 십자가 기본 공격. 십자가를 망치처럼 쥐고, 공격 키를 누르고 있는 동안 쉬지 않고 뚝딱뚝딱 내려찍는다
// healPound1 = 첫 타 (들고 있던 자세에서) · healPound2 ↔ healPound3 = 이어 찍기 (찍고 튕긴 자세에서 바로 다시 치켜든다)
//   둘을 번갈아 쓰는 까닭: 같은 동작이 이어지면 친구 화면이 새로 친 줄 모른다. 찍는 자리도 좌우로 조금 달라 덜 기계 같다
// 방향은 몸 기준: x+ 왼쪽 · y+ 위 · z+ 앞 (assassin-actions.js 와 같은 한 손 쥐기 키)
import { ACTIONS, ARM_REST, POSE } from './actions.js';

const { kf, crouch, wideStance, sm, key, swordPath, swordLeftArm, SHOULDER_R } = POSE;

const READY = key(0, [-0.15, -0.9, 0.35], 0.18, [0.02, 0.75, 0.65], [-0.3, -0.4, -1]);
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
      fx.oneHand.spin = SPIN * (link ? 1 : sm(sec, 0, T.up)) * (1 - back); // 가로대 끝이 망치 머리처럼 아래를 찍게 십자가를 돌려 쥔다
      fx.trail = sec > T.hold && sec < T.hit + 0.02;
    },
  };
}
ACTIONS.healPound1 = pound(0.05);
ACTIONS.healPound2 = pound(0.2, 0.05);
ACTIONS.healPound3 = pound(0.05, 0.2);

// ── 스킬: 힐 · 축복 ── 치는 동작이 아니라 십자가를 들어 보이는 동작 (hitAt = 다 들어 올린 순간, main.js castHealer)
// 힐: 십자가를 가슴 앞에 모으며 살짝 웅크렸다가, 앞 위로 쭉 내밀어 잠깐 버틴다
// 축복: 더 깊이 웅크렸다가 두 팔을 머리 양옆 위로 번쩍 들고 가슴을 편다
// hop: 들어 올리며 폴짝 뜨는 높이 · turn: 십자가 든 어깨를 앞으로 내미는 만큼
function pray({ sec, gather, raise, hold, arm, tilt, bend, left, open, hop, turn }) {
  const U = (s) => s / sec;
  const near = [[0.28, -0.62, 0.85], 0.17, [0.05, 0.8, 0.75], [-0.8, -0.6, -0.1]]; // 가슴 앞 (곰발톱 끝이 턱에 닿지 않게 앞으로 눕힌다)
  const far = [arm, 0.205, tilt, [-0.9, -0.35, 0]];
  const keys = [READY, key(U(gather), ...near, 'out2'), key(U(raise), ...far, 'out2'), key(U(hold), ...far), { ...READY, u: 0.95 }];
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
    },
  };
}
ACTIONS.healCast = pray({ sec: 0.95, gather: 0.22, raise: 0.42, hold: 0.68, arm: [-0.8, 0.7, 0.8], tilt: [-0.3, 1, 0.3], bend: 0.6, left: [0.35, 1.15, -0.25], open: 0.6, hop: 0.03, turn: 0.32 });
ACTIONS.blessCast = pray({ sec: 1.25, gather: 0.3, raise: 0.56, hold: 0.95, arm: [-0.85, 1, 0.5], tilt: [-0.45, 1, 0.3], bend: 0.95, left: [-2.6, 0.85, -0.05], open: 1, hop: 0.085, turn: 0 });
