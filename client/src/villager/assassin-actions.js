// 어쌔신(도적 2차) 동작: 나무 나이프 기본 공격 1~3타 (사시미칼처럼 바로 쥐고 쑤시듯 찌른다) · 미끄러지기 · 섀도 스텝
// 한 손 쥐기 키(key): 어깨→주먹 방향 · 그 길이(reach) · 칼날이 뻗는 쪽(도구 +Y, 바로 쥐니 칼날 방향 그대로) · 팔꿈치가 향하는 쪽
// 몸통 기준: x+ 왼쪽 · y+ 위 · z+ 앞. 나이프는 equipment.js woodKnife
import { ACTIONS, ARM_REST, POSE } from './actions.js';
import { JOB2, SKILLS } from '../../../shared/world.js';

const { kf, crouch, wideStance, sm, key, swordPath, swordLeftArm, SHOULDER_R } = POSE;

// 들고 있는 자세: 주먹은 오른 허리 앞, 칼끝은 앞을 겨눈다 (팔꿈치는 뒤 아래)
const HIT = 0.19; // 찔러 뻗은 길이: 팔 길이(REACH)보다 조금 짧게 두어 팔꿈치가 끝에서 확 펴지지 않게
const READY = key(0, [-0.15, -0.9, 0.35], 0.18, [0.05, -0.15, 1], [-0.3, -0.4, -1]);
// 칼날 방향(dir)은 게임에서 칼끝이 정면(수평)을 향하게 잰 값 (찌른 순간 ±5도 · 손목 꺾임 한계 근처라 값이 조금만 달라도 크게 튄다)
// 찌르기마다: 주먹을 허리 옆으로 바짝 당겼다가(칼끝은 앞 그대로) 팔을 곧게 내질러 칼끝으로 쑤신다. 칼은 팔을 따라 곧게
const KNIFE_STYLES = {
  // 1타: 배 높이로 짧고 빠르게 쑤신다
  stab1: { duration: 0.4, hitAt: 0.38,
    keys: [key(0.18, [-0.2, -0.85, -0.25], 0.16, [0, -0.22, 1], [-0.2, -0.3, -1]),
      key(0.38, [0.05, -0.4, 1], HIT, [0.05, -0.29, 1], [-0.6, -0.8, -0.1]),
      key(0.52, [0.02, -0.45, 1], 0.18, [0.05, -0.43, 1], [-0.5, -0.8, -0.2])],
    twist: [[0, 0], [0.18, -0.35], [0.38, 0.35], [0.6, 0.3]],
    lean: [[0, 0], [0.38, 0.22], [0.6, 0.18], [1, 0]], // 처음은 0: 평소 자세(또는 3타 끝)에서 몸이 튀지 않게
    sink: [[0, 0], [0.38, 0.35], [0.7, 0.3], [1, 0]] },
  // 2타: 1타로 뻗은 팔을 확 당겼다가 가슴 높이로 한 번 더 쑤신다 (허리를 더 튼다)
  stab2: { duration: 0.38, hitAt: 0.4, from: 'stab1',
    keys: [key(0.2, [-0.25, -0.7, -0.35], 0.15, [0, 0, 1], [-0.2, -0.2, -1]),
      key(0.4, [0.12, -0.15, 1], HIT, [0.08, -0.19, 1], [-0.7, -0.7, -0.1]),
      key(0.54, [0.1, -0.2, 1], 0.18, [0.08, -0.19, 1], [-0.6, -0.75, -0.2])],
    twist: [[0, 0.3], [0.2, -0.45], [0.4, 0.5], [0.6, 0.45]],
    lean: [[0, 0.18], [0.2, 0.08], [0.4, 0.25], [0.6, 0.2], [1, 0]],
    sink: [[0, 0.3], [0.2, 0.25], [0.4, 0.4], [0.7, 0.35], [1, 0]] },
  // 3타: 주먹을 갈비 옆까지 깊이 끌어당겨 몸을 낮췄다가, 앞발을 깊이 내딛으며 온몸으로 깊숙이 쑤셔 넣고 손목을 비틀어 후빈 뒤 뽑는다
  stab3: { duration: 0.62, hitAt: 0.45, from: 'stab2', wide: 1.2,
    keys: [key(0.28, [-0.35, -0.55, -0.75], 0.17, [0.02, 0.25, 1], [-0.15, -0.2, -1]),
      key(0.45, [0.08, -0.3, 1], HIT, [0.05, -0.22, 1], [-0.7, -0.7, -0.1]),
      key(0.6, [0.08, -0.32, 1], HIT, [0.05, -0.32, 1], [0.2, -1, 0]), // 손목을 비틀어 후빈다 (팔꿈치 쪽만 돌린다)
      key(0.72, [0.02, -0.45, 0.9], 0.17, [0.05, -0.32, 1], [-0.4, -0.8, -0.3])], // 뽑는다
    twist: [[0, 0.45], [0.28, -0.6], [0.45, 0.55], [0.72, 0.5]],
    lean: [[0, 0.2], [0.28, 0.12], [0.45, 0.42], [0.72, 0.35], [1, 0]],
    sink: [[0, 0.35], [0.28, 0.5], [0.45, 0.65], [0.72, 0.55], [1, 0]] },
};
const KNIFE_TILT = 0.3; // 손 안의 칼을 앞으로 기울여 쥐는 각 (라디안): 이것 없이는 손목이 꺾이는 한계에 걸려 칼끝이 20도쯤 위를 향한다
const REL = 0.72; // 이때부터 평소 자세로 돌아간다
function knifeStab(name) {
  const S = KNIFE_STYLES[name];
  const prev = S.from ? KNIFE_STYLES[S.from] : null;
  // 이어 치는 타는 앞 타의 끝 자세에서 시작하고, 끝에 평소 자세로 돌아오는 키를 붙인다
  const keys = [{ ...(prev ? prev.keys.at(-1) : READY), u: 0 }, ...S.keys, { ...READY, u: 0.95 }];
  const H = S.hitAt;
  // 몸의 키들: 이어 치는 타는 첫 값을 앞 타가 넘겨준 때(앞 타 끝 키)의 실제 값으로 바꿔, 넘어가는 순간 몸·왼팔이 튀지 않게 한다
  const pe = prev ? prev.keys.at(-1).u : 0;
  const pH = prev?.hitAt ?? 0;
  const pullK = (h) => [[0, 0], [h, 1], [REL, 0.5], [1, 0]];
  const wideK = (P0, h, w) => [[0, P0 ? 0.8 : 0], [h, w ?? 0.9], [REL, w ?? 0.9], [1, 0]];
  const from = (pts, prevPts) => (prev ? [[0, kf(pe, ...prevPts)], ...pts.slice(1)] : pts);
  const twistK = from(S.twist, prev?.twist), leanK = from(S.lean, prev?.lean), sinkK = from(S.sink, prev?.sink);
  const pullKs = from(pullK(H), pullK(pH));
  const wideKs = from(wideK(prev, H, S.wide), prev ? wideK(prev.from, pH, prev.wide) : null);
  return {
    duration: S.duration, hitAt: H, equip: 'woodKnife', rate: 70, trail: [H - 0.12, H + 0.04],
    fn(u, P, fx) {
      const back = sm(u, REL, 1);
      const tw = kf(u, ...twistK) * (1 - back);
      P['spine.ry'] = tw * 0.6;
      P['pelvis.ry'] = tw * 0.4;
      P['head.ry'] = -tw * 0.75; // 고개는 늘 앞을 본다
      crouch(P, kf(u, ...sinkK) * (1 - back));
      wideStance(P, kf(u, ...wideKs));
      const lean = kf(u, ...leanK) * (1 - back);
      P['spine.rx'] += lean;
      P['head.rx'] = -lean * 0.5;
      // 왼팔: 가슴 앞에 들어 균형을 잡고, 찌를 때마다 뒤로 당긴다
      const pull = kf(u, ...pullKs);
      swordLeftArm(P, 0.45 + pull * 0.2, -0.6 + pull * 0.45, -1.4 + pull * 0.3, prev ? back : Math.max(back, 1 - sm(u, 0, 0.2))); // 처음 타는 왼팔을 0.2 동안 들어 올린다
      // 오른팔 바탕은 평소 자세 (쥔 손을 놓으면 여기로 녹아든다)
      P['shoulderR.rz'] = -ARM_REST;
      P['shoulderR.rx'] = -0.1;
      P['elbowR.rx'] = -0.08;
      const g = swordPath(Math.min(u, 0.95), keys);
      // 쥐는 정도: 처음 타는 평소 들고 있던 손에서 서서히 쥐어 들어간다 (바로 1이면 첫 장면에 손이 휙 튄다)
      fx.oneHand = { arm: g.pos.map((x, n) => x - SHOULDER_R[n]), dir: g.dir, pole: g.pole, body: true, w: (prev ? 1 : sm(u, 0, 0.15)) * (1 - sm(u, 0.93, 1)) };
      const tilt = KNIFE_TILT * (prev ? 1 : sm(u, 0, 0.15)) * (1 - sm(u, REL, 0.95)); // 손 안의 칼을 앞으로 기울여 쥐어 손목을 덜 꺾고 칼끝을 정면으로 (처음 타는 들며 기울이고, 돌아오며 바로 쥔다)
      if (tilt) fx.oneHand.tilt = tilt;
      fx.trail = u > H - 0.12 && u < H + 0.04;
    },
  };
}
ACTIONS.knifeStab1 = knifeStab('stab1');
ACTIONS.knifeStab2 = knifeStab('stab2');
ACTIONS.knifeStab3 = knifeStab('stab3');

// ── 미끄러지기 (그림자 걸음 · 섀도 스텝의 앞부분) ──
// 몸을 낮게 숙이고 나이프를 허리 옆에 당겨 쥔 채(칼끝은 앞) 미끄러진다. 왼팔은 뒤로 흘린다
const SLIP_HOLD = key(0, [-0.3, -0.8, -0.5], 0.15, [0.02, 0.2, 1], [-0.15, -0.25, -1]);
function slipBody(P, k) { // k: 숙인 정도 (0~1)
  crouch(P, 0.55 * k);
  P['spine.rx'] += 0.4 * k;
  P['head.rx'] = -0.3 * k;
  wideStance(P, 0.6 * k);
  P['shoulderL.rz'] = ARM_REST * (1 - k) + 0.25 * k;
  P['shoulderL.rx'] = 0.7 * k;
  P['elbowL.rx'] = -0.08 - 0.3 * k;
}
const SLIP_T = JOB2.assassin.slip.time, SLIP_D = SLIP_T + 0.22;
ACTIONS.knifeSlip = {
  duration: SLIP_D, equip: 'woodKnife', rate: 70,
  fn(sec0, P, fx) {
    const sec = sec0 * SLIP_D;
    const k = kf(sec, [0, 0], [0.08, 1], [SLIP_T, 1], [SLIP_D, 0]);
    slipBody(P, k);
    P['shoulderR.rz'] = -ARM_REST; P['shoulderR.rx'] = -0.1; P['elbowR.rx'] = -0.08;
    const keys = [{ ...READY, u: 0 }, { ...SLIP_HOLD, u: 0.08 / SLIP_D }, { ...SLIP_HOLD, u: SLIP_T / SLIP_D }, { ...READY, u: 0.95 }];
    const u = sec0;
    const g = swordPath(Math.min(u, 0.95), keys);
    fx.oneHand = { arm: g.pos.map((x, n) => x - SHOULDER_R[n]), dir: g.dir, pole: g.pole, body: true, w: sm(sec, 0, 0.08) * (1 - sm(u, 0.93, 1)) }; // 달리던·뛰던 팔에서 서서히 쥔다
    fx.oneHand.tilt = KNIFE_TILT * k;
  },
};

// ── 섀도 스텝: 기본 찌르기와 다르게, 미끄러져 닿으며 칼을 오른쪽 옆으로 크게 빼 들었다가(칼끝은 앞 안쪽),
// 허리를 확 틀며 오른쪽에서 안쪽으로 깊숙이 찔러 넣고(1타), 손목을 비틀어 버틴 뒤, 오른쪽으로 확 뽑아낸다(2타) ──
const SH = SKILLS.assassinStep;
// 찌르면 박혀 멈칫하며 부르르 떨고(stuck), 손목을 비틀고, 뽑기 전에 힘을 주며 걸려 버티다가(tug) 확 뽑고, 뽑은 끝에서도 잠깐 멈춘다(after)
const SH_T = { wind: SH.time, stab: SH.time + 0.11, stuck: SH.time + 0.23, twist: SH.time + 0.33, tug: SH.time + 0.47, pull: SH.time + 0.52, after: SH.time + 0.6, end: SH.time + 1.05 }; // 초
const SH_KEYS = {
  wind: [[-0.9, -0.3, -0.15], 0.2, [0.4, -0.05, 0.92], [-0.15, -1, -0.35]], // 오른쪽 옆으로 빼 든다
  stab: [[0.22, -0.32, 1], HIT, [0.4, -0.22, 0.9], [-0.85, -0.55, 0]], // 오른쪽에서 안쪽으로 깊숙이
  stuck: [[0.23, -0.32, 1], HIT, [0.4, -0.22, 0.9], [-0.8, -0.6, 0]], // 박힌 채 멈칫
  twist: [[0.22, -0.34, 1], HIT, [0.4, -0.3, 0.9], [-0.2, -1, 0.25]], // 손목을 비틀어 후빈다
  tug: [[0.12, -0.33, 0.97], 0.2, [0.4, -0.26, 0.9], [-0.25, -1, 0.15]], // 걸려서 힘을 주며 조금만 당겨진다
  pull: [[-0.85, -0.2, 0.35], 0.2, [0.25, 0.1, 1], [-0.3, -1, -0.2]], // 오른쪽으로 확 뽑아낸다
  after: [[-0.88, -0.18, 0.3], 0.2, [0.22, 0.12, 1], [-0.3, -1, -0.2]], // 뽑은 끝에서 잠깐 멈춤
};
// 떨림 세기: 찌른 직후 세게 떨다 잦아들고, 버티는 동안 점점 세지다가 뽑는 순간 끝난다. 뽑은 끝에서도 짧게 한 번
const SH_SHAKE = (sec) => kf(sec, [SH_T.stab - 0.01, 0], [SH_T.stab + 0.015, 1], [SH_T.stuck, 0.15], [SH_T.twist, 0], [SH_T.twist + 0.02, 0.3], [SH_T.tug, 1], [SH_T.pull, 0])
  + kf(sec, [SH_T.pull, 0], [SH_T.pull + 0.015, 0.6], [SH_T.after, 0]);
ACTIONS.knifeShadow = (() => {
  const D = SH_T.end, U = (sec) => sec / D;
  const at = (name, ease) => key(U(SH_T[name]), ...SH_KEYS[name], ease);
  const keys = [{ ...READY, u: 0 }, { ...SLIP_HOLD, u: U(0.08) }, at('wind'), at('stab', 'in'), at('stuck'), at('twist'), at('tug'), at('pull', 'in'), at('after'), { ...READY, u: 0.95 }];
  return {
    duration: D, hitAt: [U(SH_T.stab), U(SH_T.pull)], equip: 'woodKnife', rate: 90, trail: [U(SH_T.wind), U(SH_T.stab + 0.03)],
    fn(u, P, fx) {
      const sec = u * D;
      slipBody(P, kf(sec, [0, 0], [0.08, 1], [SH_T.wind, 1], [SH_T.stab, 0.95], [SH_T.tug, 0.95], [SH_T.after, 0.8], [D * 0.8, 0])); // 낮게 숙인 채 찌르고 뽑는다
      const tw = kf(sec, [0, 0], [0.08, -0.3], [SH_T.wind, -0.85], [SH_T.stab, 0.75, 'in'], [SH_T.twist, 0.7], [SH_T.tug, 0.6], [SH_T.pull, -0.45, 'in'], [SH_T.after, -0.5], [D * 0.8, 0]); // 오른쪽으로 감았다가 확 풀며 찌르고, 뽑으며 다시 오른쪽으로
      P['spine.ry'] = tw * 0.6; P['pelvis.ry'] = tw * 0.4; P['head.ry'] = -tw * 0.75;
      P['spine.rx'] += kf(sec, [0, 0], [SH_T.wind, 0], [SH_T.stab, 0.3, 'in'], [SH_T.tug, 0.35], [SH_T.pull, 0.05], [D * 0.8, 0]); // 찌를 때 몸을 실어 더 숙이고, 버틸 때 더 웅크린다
      P['shoulderR.rz'] = -ARM_REST; P['shoulderR.rx'] = -0.1; P['elbowR.rx'] = -0.08;
      // 떨림: 몸은 그대로 두고, 손 안의 칼만 잘게 떤다 (박힌 칼이 부르르: 빠른 사인파 두 개를 섞어 기계적이지 않게)
      const q = SH_SHAKE(sec), jit = (Math.sin(sec * 110) * 0.6 + Math.sin(sec * 77 + 1.3) * 0.4) * q;
      const g = swordPath(Math.min(u, 0.95), keys);
      fx.oneHand = { arm: g.pos.map((x, n) => x - SHOULDER_R[n]), dir: g.dir, pole: g.pole, body: true, w: sm(sec, 0, 0.08) * (1 - sm(u, 0.93, 1)) }; // 하던 자세에서 서서히 쥔다
      fx.oneHand.tilt = KNIFE_TILT * (1 - sm(u, 0.8, 0.95)) * sm(u, 0, 0.1) + 0.12 * jit;
    },
  };
})();
