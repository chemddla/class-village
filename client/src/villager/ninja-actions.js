// 닌자(도적 2차) 동작: 닌자 뛰기 · 표창 던지기 1~3타 · 왼손 단도 대시 · 트리플 점프 · 공중 던지기 · 내리꽂기
// 표창이 날아가는 것·주머니 수는 client/src/main.js, 숫자는 shared/world.js JOB2.ninja
// 관절: shoulder.rx 가 - 면 팔이 앞으로, + 면 뒤로 · shoulderR.rz 가 - 면 오른팔이 바깥(오른쪽)으로 (왼팔은 부호 반대)
import { ACTIONS, POSE } from './actions.js';
import { JOB2, SKILLS } from '../../../shared/world.js';

const { kf, crouch, wideStance, sm, legs, SIDES } = POSE;
const PI = Math.PI;

// 걸음 (actions.js stride 와 같은 식): 디딘 발이 늘 땅에 닿게 골반 높이를 맞춘다
function stride(P, ph, swing, bend, lift) {
  let low = 0;
  SIDES.forEach((s, i) => {
    const p = ph + i * PI;
    const hip = -Math.sin(p) * swing;
    const knee = bend + Math.max(0, Math.cos(p)) * lift;
    P[`hip${s}.rx`] = hip;
    P[`knee${s}.rx`] = knee;
    P[`foot${s}.rx`] = -(hip + knee) * 0.65;
    low = Math.max(low, 0.1 * Math.cos(hip) + 0.1 * Math.cos(hip + knee));
  });
  P['pelvis.py'] = low - 0.2;
}

// 닌자 뛰기: 상체를 앞으로 푹 숙이고 두 팔을 뒤로 쭉 뻗은 채, 무릎을 높이 차며 낮게 내달린다 (표창을 들고 달릴 때 EQUIPMENT.shuriken.acts)
ACTIONS.ninjaRun = function ninjaRun(t, P) {
  const ph = t * 15;
  const sw = Math.sin(ph);
  stride(P, ph, 0.95, 0.35, 1.15);
  P['shoulderR.rx'] = 0.9 + sw * 0.05; // 숙인 몸(spine.rx)과 더해 팔이 뒤로 거의 수평
  P['shoulderL.rx'] = 0.9 - sw * 0.05;
  P['shoulderR.rz'] = -0.22;
  P['shoulderL.rz'] = 0.22;
  P['elbowR.rx'] = P['elbowL.rx'] = -0.05;
  P['root.py'] = Math.abs(sw) * 0.025;
  P['pelvis.ry'] = sw * 0.08;
  P['spine.rx'] = 0.62; // 푹 숙인다
  P['spine.ry'] = -sw * 0.06;
  P['head.rx'] = -0.5; // 숙여도 앞을 본다
  P['root.sy'] = -Math.cos(ph * 2) * 0.025;
};

// ── 표창 던지기 1~3타 (모두 표창을 쥔 오른손으로) ──
// 가슴을 펴고 몸통을 크게 비틀어 던진다. 왼팔은 바깥으로 쭉 뻗어 과녁을 겨눴다가, 던지는 순간 뒤로 힘껏 젖혀 반동을 준다
// 자세(관절 값 묶음)를 [u, 자세, 섞기] 로 이어 그린다. 앞 타의 끝 자세(END1·END2)가 다음 타의 첫 자세라,
// 누르고 있어 이어 던지면 팔이 멈칫하거나 튀지 않고 그대로 다음 동작으로 흘러간다. 3타 끝은 REST 로 돌아온다
// 관절: shoulderR.rx -면 앞·위로 · shoulderR.rz -면 바깥(오른쪽)으로, +면 몸 앞을 가로질러 왼쪽으로
//       shoulderL.rx -면 앞·위로, +면 뒤로 · shoulderL.rz +면 바깥(왼쪽)으로 · cr 웅크림(crouch) · ws 다리 벌림(wideStance)
const REST = { srx: -0.4, srz: -0.2, er: -0.9, hrz: 0, hrx: 0, sx: 0.1, sy: 0, lrx: -0.2, lrz: 0.25, le: -0.4, cr: 0.15, ws: 0.4, st: 0 };
const pose = (o) => ({ ...REST, ...o });
// st: 왼발을 앞으로 내딛는 정도 (뿌리는 순간 크게 내딛어 체중을 싣는다)
// 1타 (허리에서 손등으로 채기): 표창을 왼 허리 앞으로 감으며 왼팔로 겨눴다가 → 앞발을 내딛으며 앞으로 쭉 뻗어 평평하게 뿌리고 → 오른쪽 바깥으로 흘린다
const COIL1 = pose({ srx: -0.6, srz: 0.75, er: -1.3, hrz: 0.7, sy: 0.8, sx: 0.2, lrx: -1.2, lrz: 0.5, le: -0.1, cr: 0.35, ws: 0.6 });
const REL1 = pose({ srx: -1.6, srz: -0.25, er: -0.05, hrz: -0.6, sy: -0.4, sx: 0.35, lrx: 0.6, lrz: 1.0, le: -0.2, cr: 0.4, ws: 0.6, st: 1 });
const END1 = pose({ srx: -1.3, srz: -0.95, er: -0.15, hrz: -0.3, sy: -0.55, sx: 0.3, lrx: 0.6, lrz: 0.9, le: -0.3, cr: 0.38, ws: 0.6, st: 0.9 });
// 2타 (옆으로 후려 뿌리기): 흘린 손을 오른쪽 뒤로 크게 끌어당기며 왼팔로 겨눴다가 → 몸통을 확 틀며 옆으로 후려 뿌려 → 왼쪽 앞에서 멈춘다
const COCK2 = pose({ srx: -0.3, srz: -1.5, er: -0.9, hrz: 0.8, sy: -1.0, sx: 0.2, lrx: -1.4, lrz: 0.4, le: -0.1, cr: 0.4, ws: 0.6, st: 0.3 });
const REL2 = pose({ srx: -1.6, srz: 0.3, er: -0.05, hrz: -0.4, sy: 0.6, sx: 0.38, lrx: 0.6, lrz: 1.0, le: -0.2, cr: 0.45, ws: 0.6, st: 1 });
const END2 = pose({ srx: -1.25, srz: 0.95, er: -0.35, hrz: -0.2, sy: 0.8, sx: 0.35, lrx: 0.7, lrz: 0.85, le: -0.3, cr: 0.42, ws: 0.6, st: 0.9 });
// 3타 (머리 위에서 세게): 왼팔을 앞으로 쭉 뻗어 겨누고 표창을 머리 뒤로 크게 젖혔다가 → 앞발을 깊이 내딛으며 내리꽂듯 힘껏 → 왼팔은 뒤로 젖힌다
const WIND3 = pose({ srx: -3.0, srz: -0.3, er: -2.2, hrx: -0.6, sy: -0.8, sx: -0.25, lrx: -1.7, lrz: 0.4, le: -0.05, cr: 0.3, ws: 0.7, st: 0.2 });
const REL3 = pose({ srx: -1.75, srz: 0.05, er: -0.05, hrx: 0.7, sy: 0.4, sx: 0.7, lrx: 0.8, lrz: 1.0, le: -0.2, cr: 0.55, ws: 0.7, st: 1.3 });
const END3 = pose({ srx: -0.8, srz: 0.15, er: -0.2, hrx: 0.3, sy: 0.35, sx: 0.55, lrx: 0.6, lrz: 0.8, le: -0.3, cr: 0.5, ws: 0.7, st: 1.1 });

const JOINTS = { srx: 'shoulderR.rx', srz: 'shoulderR.rz', er: 'elbowR.rx', hrz: 'handR.rz', hrx: 'handR.rx', sx: 'spine.rx', sy: 'spine.ry', lrx: 'shoulderL.rx', lrz: 'shoulderL.rz', le: 'elbowL.rx' };
// 자세 하나를 그대로 놓는다 (다리는 웅크림·벌림, 고개는 몸을 틀고 숙여도 앞을 본다)
function setPose(P, at) {
  for (const [k, j] of Object.entries(JOINTS)) P[j] = at(k);
  crouch(P, at('cr'));
  P['spine.rx'] = at('sx'); // crouch 가 정한 숙임 대신 자세 값으로
  wideStance(P, at('ws'));
  P['footL.ry'] = -0.35 * at('ws'); // 앞발(왼발) 끝을 안쪽으로 살짝: 몸을 비스듬히 세운다
  // 왼발을 앞으로 내딛고 오른발은 뒤로 버틴다 (발바닥은 땅과 나란히)
  const st = at('st');
  P['hipL.rx'] -= 0.65 * st; P['kneeL.rx'] += 0.35 * st;
  P['hipR.rx'] += 0.4 * st; P['kneeR.rx'] += 0.25 * st;
  for (const s of SIDES) P[`foot${s}.rx`] = -(P[`hip${s}.rx`] + P[`knee${s}.rx`]);
  P['pelvis.py'] -= 0.035 * st;
  P['head.ry'] = -P['spine.ry'] * 0.8;
  P['head.rx'] = -P['spine.rx'] * 0.75;
}
// keys: [u, 자세, 섞기?] … 를 이어 관절마다 kf 로 그린다
function throwPose(u, P, keys) {
  setPose(P, (k) => kf(u, ...keys.map(([t, p, e]) => (e ? [t, p[k], e] : [t, p[k]]))));
}

const HIT1 = 0.42, HIT2 = 0.45, HIT3 = 0.48;
ACTIONS.starThrow1 = {
  duration: 0.34, hitAt: HIT1, equip: 'shuriken',
  fn: (u, P) => throwPose(u, P, [[0, REST], [HIT1 * 0.6, COIL1, 'out'], [HIT1, REL1, 'in2'], [HIT1 + 0.25, END1, 'out'], [1, END1]]),
};
ACTIONS.starThrow2 = {
  duration: 0.34, hitAt: HIT2, equip: 'shuriken',
  fn: (u, P) => throwPose(u, P, [[0, END1], [HIT2 * 0.62, COCK2, 'out'], [HIT2, REL2, 'in2'], [HIT2 + 0.25, END2, 'out'], [1, END2]]),
};
// 3타: 더 크게 감고 더 빠르게 뿌린다 (표창도 빠르고 세게: JOB2.ninja.throws[2])
ACTIONS.starThrow3 = {
  duration: 0.46, hitAt: HIT3, equip: 'shuriken',
  fn: (u, P) => throwPose(u, P, [[0, END2], [HIT3 * 0.7, WIND3, 'out'], [HIT3, REL3, 'in'], [HIT3 + 0.18, END3, 'out'], [0.82, END3], [1, REST, 'in']]),
};

// ── 표창 난무 (Lv 35 액티브, SKILLS.starStorm): 두 손 가득 표창을 쥐고 오른손·왼손을 번갈아 빠르게 튕겨 파바바바박 뿌린다 ──
// 손을 튕기는 동안 표창이 한 장씩 제각각 다른 때 · 뒤죽박죽 방향으로 튀어나간다. 한 손이 뿌리는 동안 다른 손은 반대쪽 가슴 앞으로 감아 다음 것을 준비한다
// first: 처음 튕기는 때 · gap: 다음 튕기기까지 · burst: 마지막으로 튕기는 때 · last: 마지막 표창까지 다 떠난 때 · dur: 전체 길이 (초)
const WAVES = SKILLS.starStorm.waves;
export const STAR_STORM_T = { first: 0.14, gap: 0.08, burst: 0.14 + 0.08 * (WAVES - 1), last: 0.14 + 0.08 * WAVES + 0.02, dur: 0.14 + 0.08 * (WAVES - 1) + 0.3 };
const stormAt = (turn) => STAR_STORM_T.first + STAR_STORM_T.gap * turn; // turn 번째로 튕기는 때 (짝수 오른손 · 홀수 왼손)
export const stormCount = SKILLS.starStorm.hits / WAVES; // 한 번 튕기는 동안 떠나는 장수
// 표창이 날아갈 방향을 뒤섞은 차례 (정면에서 벗어난 각, 라디안 · + 가 왼쪽). 모두 합치면 부채꼴을 고르게 채워 새는 틈이 없고,
// 잇달아 떠나는 두 장은 옆으로 훑는 것처럼 보이지 않게 늘 STORM_APART 칸 넘게 떨어진 쪽으로 간다
const STORM_APART = 5;
export function stormAngles(random = Math.random) {
  const { hits, arc } = SKILLS.starStorm;
  for (;;) {
    const left = Array.from({ length: hits }, (_, k) => k), order = [];
    while (left.length) {
      const ok = left.filter((k) => !order.length || Math.abs(k - order.at(-1)) >= STORM_APART);
      if (!ok.length) break; // 막판에 이웃만 남았다: 처음부터 다시 섞는다
      const k = ok[Math.floor(random() * ok.length)];
      left.splice(left.indexOf(k), 1);
      order.push(k);
    }
    if (!left.length) return order.map((k) => (k / (hits - 1) - 0.5) * arc);
  }
}
// 감은 팔: 손을 반대쪽 가슴 앞에 · 튕긴 팔: 바깥으로 크게 채며 쭉 (게임 시점은 뒤에서 내려다봐서, 앞으로만 뻗으면 머리에 가려 안 보인다)
const BACK_R = { srx: -1.0, srz: 0.7, er: -1.1, hrz: 0.4 }, BACK_L = { lrx: -0.8, lrz: -0.7, le: -1.1 };
const FLICK_R = { srx: -1.4, srz: -1.05, er: -0.05, hrz: -0.4 }, FLICK_L = { lrx: -1.4, lrz: 1.05, le: -0.05 };
const LOADED = pose({ ...BACK_R, ...BACK_L, sy: 0.35, sx: 0.25, cr: 0.75, ws: 0.9, st: 0.3 });
const STORM_R = pose({ ...FLICK_R, ...BACK_L, sy: -0.45, sx: 0.4, cr: 0.55, ws: 0.9, st: 0.9 }); // 채는 쪽으로 몸통을 함께 튼다
const STORM_L = pose({ ...BACK_R, ...FLICK_L, sy: 0.45, sx: 0.4, cr: 0.55, ws: 0.9, st: 0.9 });
const STORM_KEYS = [[0, REST], [stormAt(0) - 0.05, LOADED, 'out'], [stormAt(0) - 0.035, LOADED]];
for (let k = 0; k < WAVES; k++) STORM_KEYS.push([stormAt(k) - 0.005, k % 2 ? STORM_L : STORM_R, 'out'], [stormAt(k) + 0.02, k % 2 ? STORM_L : STORM_R]);
STORM_KEYS.push([STAR_STORM_T.burst + 0.12, WAVES % 2 ? STORM_R : STORM_L], [STAR_STORM_T.dur, REST]);
ACTIONS.starStorm = {
  duration: STAR_STORM_T.dur, hitAt: Array.from({ length: WAVES }, (_, k) => stormAt(k) / STAR_STORM_T.dur), equip: 'starFans', rate: 60, // 짧게 튕기는 팔이 뭉개지지 않게 바짝 따라간다
  fn(u, P, fx) {
    const t = u * STAR_STORM_T.dur;
    throwPose(t, P, STORM_KEYS);
    // 손에 쥔 표창: 튕기면 그 손이 비었다가 당기면서 다시 쥐고, 그 손이 마지막으로 뿌린 뒤에는 빈손이다
    const held = (hand) => { for (let k = hand; k < WAVES; k += 2) if (t >= stormAt(k) && (k + 2 >= WAVES || t < stormAt(k) + 0.06)) return 0; return 3; };
    if (fx) { fx.fanR = held(0); fx.fanL = held(1); }
  },
};

// ── 왼손 단도 (오른손은 표창을 던지니까 단도는 왼손으로) ──
// 단검 동작(오른손)을 좌우로 뒤집어 왼손으로 쥐고 벤다. 쥐는 동안 장비는 'ninjaSet' (오른손 표창 + 왼손 단도, 허리에는 빈 칼집)
// 좌우 뒤집기: 관절 이름의 R ↔ L 을 바꾸고, 옆으로 도는 값(ry · rz)과 옆으로 옮기는 값(px)은 부호를 뒤집는다 (dual-actions.js 와 같음)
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
const flipX = (v) => v && [-v[0], v[1], v[2]];
const mirrorAim = (a) => a && ({ ...a, arm: flipX(a.arm), pos: flipX(a.pos), dir: flipX(a.dir), pole: flipX(a.pole), roll: flipX(a.roll) });
// 오른손 단검 동작 base 를 왼손으로: 쥐기(oneHand)는 왼손 쥐기로, 휘두른 자국도 왼손에서 (팔 내리기·붙잡기는 오른팔 전용이라 버리고, 쥔 손을 놓으면 저절로 내려온다)
function leftHanded(base, extra) {
  return {
    ...base, equip: 'ninjaSet', trail: undefined, trailLeft: base.trail,
    fn(u, P, fx, ...rest) {
      const Q = mirrorPose(P);
      const f = {};
      base.fn(u, Q, f, ...rest);
      Object.assign(P, mirrorPose(Q));
      if (f.oneHand) fx.oneHandL = mirrorAim(f.oneHand);
      if (f.trail) fx.trailL = true;
      extra?.(u, P, fx, ...rest);
    },
  };
}
// 대시 공격: 허리의 단도를 왼손으로 뽑아 질풍베기 그대로 짧게 내달리며 벤다 (내달리는 거리·맞는 길은 client/src/main.js, JOB2.ninja.dash)
ACTIONS.ninjaDash = leftHanded(ACTIONS.daggerGale);

// 은신 (닌자 2차 액티브): 살짝 웅크리며 두 손을 가슴 앞에 모아 인을 맺고(오른손 두 손가락을 세움) 고개를 숙인다 → 연기가 터지며 몸이 흐려진다 (hitAt)
export const STEALTH_AT = 0.42;
ACTIONS.ninjaStealth = {
  duration: 0.7, hitAt: STEALTH_AT / 0.7, equip: 'shuriken',
  fn(u, P) {
    const t = u * 0.7;
    const k = kf(t, [0, 0], [0.18, 1, 'out'], [0.55, 1], [0.7, 0]); // 인을 맺은 자세
    const low = kf(t, [0, 0], [0.2, 1], [STEALTH_AT, 1], [0.7, 0]);
    crouch(P, 0.35 * low);
    P['spine.rx'] = 0.18 * low;
    P['head.rx'] = 0.25 * k; // 눈을 내리깔고
    // 합장: 아래팔은 가슴 앞에 수평으로 두고, 손목을 세워 가운데서 두 손바닥을 맞붙인다 (손끝은 위로 · 게임에서 보고 고른 값)
    for (const [S, m] of [['R', 1], ['L', -1]]) {
      P[`shoulder${S}.rx`] = 0; P[`shoulder${S}.rz`] = -1.5 * m * k; P[`shoulder${S}.ry`] = 1.2 * m * k; P[`elbow${S}.rx`] = -1.6 * k;
      P[`hand${S}.rz`] = -1.4 * m * k;
    }
  },
};

// 분신 (닌자 Lv 40): 선 채로 두 손을 얼굴 앞에 모아 인을 맺는다 (은신보다 높이, 덜 웅크린다) → 연기가 터지며 등 뒤에 분신이 선다 (hitAt)
export const CLONE_AT = 0.34;
ACTIONS.ninjaClone = {
  duration: 0.6, hitAt: CLONE_AT / 0.6, equip: 'shuriken',
  fn(u, P) {
    const t = u * 0.6;
    const k = kf(t, [0, 0], [0.15, 1, 'out'], [0.45, 1], [0.6, 0]); // 인을 맺은 자세
    crouch(P, 0.15 * k);
    P['spine.rx'] = 0.06 * k;
    P['head.rx'] = 0.1 * k;
    for (const [S, m] of [['R', 1], ['L', -1]]) {
      P[`shoulder${S}.rx`] = -0.55 * k; P[`shoulder${S}.rz`] = -1.5 * m * k; P[`shoulder${S}.ry`] = 1.2 * m * k; P[`elbow${S}.rx`] = -1.75 * k;
      P[`hand${S}.rz`] = -1.4 * m * k;
    }
  },
};

// 회피 대시 (Space, 구르기 대신): 몸을 낮게 숙이고 두 팔을 뒤로 뻗은 닌자 뛰기 한 걸음 자세로 순식간에 미끄러져 나간다 → 바로 선다
// (나아가는 거리·시간은 client/src/main.js, JOB2.ninja.step)
ACTIONS.ninjaStep = {
  duration: 0.3, rootRate: 120,
  fn(u, P) {
    ACTIONS.ninjaRun(0.1, P); // 닌자 뛰기에서 앞발을 크게 내디딘 한 장면
    P['root.py'] = 0;
    P['root.sy'] = 0;
    P['spine.rx'] += 0.15 * (1 - sm(u, 0.5, 1)); // 내달리는 동안 더 낮게
  },
};

// ── 트리플 점프: 점프 → (공중에서 한 번 더 도약) → (공중제비) ──
// 2단 도약: 공중에서 무릎을 가슴까지 끌어당기며 한 번 더 솟구친다 (회전 없음). 공중제비처럼 0.5m 높이에서 이어받아 0.82m 까지
export const NINJA_JUMP = { dur: 0.85, from: 0.5, rise: 0.32, peak: 0.24 };
const J2V = 2 * NINJA_JUMP.rise / NINJA_JUMP.peak, J2G = J2V / NINJA_JUMP.peak;
NINJA_JUMP.land = (J2V + Math.sqrt(J2V * J2V + 2 * J2G * NINJA_JUMP.from)) / J2G; // 발이 땅에 닿는 때 (약 0.67초)
export const ninjaJumpHeight = (t) => Math.max(0, NINJA_JUMP.from + J2V * t - J2G * t * t / 2);
ACTIONS.ninjaJump2 = {
  duration: NINJA_JUMP.dur, rootRate: 30, // 몸 높이를 조금 느긋하게 따라간다: 점프 높이(0.3~0.5)에서 2단 도약 시작 높이(0.5)로 넘어올 때 툭 튀지 않게
  fn(u, P) {
    const t = u * NINJA_JUMP.dur, TL = NINJA_JUMP.land;
    crouch(P, kf(t, [TL - 0.08, 0], [TL, 0.35], [TL + 0.08, 0.45], [NINJA_JUMP.dur, 0]));
    P['root.py'] = t < TL ? ninjaJumpHeight(t) : 0;
    P['root.sy'] = kf(t, [0, 0.06], [0.1, 0], [0.2, 0]);
    // 무릎을 가슴까지 끌어당기고 팔을 몸에 붙였다가 → 팔을 양옆으로 펴고 다리를 내려 착지
    const tuck = sm(t, 0, 0.08) * (1 - sm(t, 0.34, 0.5));
    for (const s of SIDES) { P[`hip${s}.rx`] -= 1.5 * tuck; P[`knee${s}.rx`] += 2.0 * tuck; P[`foot${s}.rx`] += 0.4 * tuck; }
    const open = sm(t, 0.34, 0.48) * (1 - sm(t, TL - 0.05, TL + 0.15));
    P['shoulderR.rx'] = P['shoulderL.rx'] = -0.55 * tuck + 0.2 * open;
    P['shoulderR.rz'] = 0.3 * tuck - 1.1 * open - 0.12;
    P['shoulderL.rz'] = -P['shoulderR.rz'];
    P['elbowR.rx'] = P['elbowL.rx'] = -1.9 * tuck - 0.15 * open - 0.1;
    P['spine.rx'] = (P['spine.rx'] ?? 0) + 0.3 * tuck;
    P['head.rx'] = -0.5 * (P['spine.rx'] ?? 0);
  },
};
// 3단: 공중제비 (보통 더블 점프 공중제비를 2단 도약 높이에서): 1m 까지 솟으며 한 바퀴
const flipLift = (u) => kf(u, [0, 0.25], [0.26, 0.2], [0.74, 0]);
ACTIONS.ninjaFlip = {
  duration: 0.85,
  fn(u, P) {
    ACTIONS.flip.fn(u, P);
    P['root.py'] += flipLift(u);
  },
};
// 트리플 점프 공격: 공중제비 도중에 누르면 거의 멈추지 않고(raise) 방향키 쪽 아래로 순식간에(time) 대각선으로 내려가며,
// 대시 공격처럼 왼손 단도로 옆으로 크게 베고 착지한다. 몸은 앞으로 기울인 채 곧은 대각선을 따라 내려간다
// 팔과 상체는 대시 베기(daggerDash)를 내려가는 시간에 맞춰 늘려 쓴다 (빼기 → 베기 → 풀기). 내려가는 길·맞는 길은 client/src/main.js
const ND = JOB2.ninja.dive;
export const NINJA_DIVE = { raise: ND.raise, time: ND.time, back: 0.5 }; // back: 착지한 뒤 일어서는 데 걸리는 시간 (초)
// 대시 베기를 끝낸 오른팔 (왼손으로 뒤집기 전): 쥐기(IK)가 풀어 놓은 관절 값을 게임에서 재어 둔 것
const SLASH_END = { 'shoulderR.rx': 0.412, 'shoulderR.ry': 0.498, 'shoulderR.rz': -2.187, 'elbowR.rx': -2.57, 'elbowR.ry': 0, 'elbowR.rz': 0, 'handR.rx': 0.069, 'handR.ry': -0.239, 'handR.rz': -0.015 }; // 수평 베기 · 팔을 조금 낮춘 뒤 다시 잼
const diveSlash = {
  duration: 1.3, equip: 'ninjaSet', rate: 32, rootRate: 45, hitAfter: ND.raise + ND.time + 0.02, offset: 0.2,
  fn(u, P, fx, sec, sec0) {
    const F = 0.85; // 공중제비 길이
    const s0 = sec0 || 0.2, TD = s0 + ND.raise, TL = TD + ND.time;
    ACTIONS.ninjaFlip.fn(Math.min(1, sec / F), P);
    if (sec < s0) return;
    const P0 = {};
    ACTIONS.ninjaFlip.fn(Math.min(1, s0 / F), P0);
    const Pf = { ...P }; // 지금 시각의 공중제비 자세: 누른 직후 잠깐 여기서 섞어 넘어간다 (팔다리가 한 장면에 튀지 않게)
    const ang0 = P0['root.rx'];
    const base0 = P0['root.py'] - (0.45 - 0.45 * Math.cos(ang0)); // 발 기준 높이
    for (const k in P) P[k] = 0;
    // 몸: 남은 공중제비를 재빨리 마저 돌아 앞으로 기울인 채 곧게 내려가고, 착지하며 세운다
    // 남은 공중제비는 착지할 때까지 이어서 마저 돈다: 누른 순간 돌던 빠르기 그대로 이어받아 점점 빨라졌다가 앞으로 푹 기운 채 멈춘다
    // (처음부터 확 빠르게 돌리면 한 장면에 90° 가까이 튄다)
    const P1 = {};
    ACTIONS.ninjaFlip.fn(Math.min(1, (s0 + 0.01) / F), P1);
    const v0 = Math.max(0, (P1['root.rx'] - ang0) / 0.01); // 누른 순간 공중제비가 돌던 빠르기 (초당)
    const TU = TD + ND.time * 0.5; // 이때까지 공중제비를 다 돌아 몸을 바로 세운다: 거꾸로 선 채 베면 칼이 위쪽을 벤다
    const T = TU - s0, x = Math.min(1, (sec - s0) / T), A1 = PI * 2 + 0.6;
    const pitch = sec < TU
      ? (2 * x ** 3 - 3 * x ** 2 + 1) * ang0 + (x ** 3 - 2 * x ** 2 + x) * v0 * T + (-2 * x ** 3 + 3 * x ** 2) * A1
      : kf(sec, [TL, A1], [TL + 0.14, PI * 2, 'out']); // TU~TL 은 앞으로 푹 기운 채 그대로 // 앞으로 푹 기울여 날아들 듯
    const w = Math.min(1, Math.max(0, (sec - TD) / ND.time));
    const lift = sec < TD ? base0 : base0 * (1 - w) ** 2; // 처음에 빠르게 내리꽂고 땅에 닿을 때는 잦아든다 (땅에서 몸이 툭 멈추지 않게)
    P['root.rx'] = pitch;
    P['root.py'] = lift + 0.45 - 0.45 * Math.cos(pitch);
    P['root.pz'] = -0.45 * Math.sin(pitch);
    // 팔·상체: 대시 베기 시각(0.87초 동작 안) 빼기 0.15→0.27 · 베기 0.27→0.504 · 착지 뒤 풀기 0.504→0.87 (NINJA_DIVE.back 초)
    // 베기는 몸을 바로 세운 뒤(TU)부터 착지 직후까지 수평으로 벤다
    const TC = TL + 0.03, wc = Math.min(1, Math.max(0, (sec - TU) / (TC - TU)));
    const sd = sec < TU ? 0.15 + 0.12 * sm(sec, s0, TU) : sec < TC ? 0.27 + 0.234 * wc : Math.min(0.87, 0.504 + 0.366 * (sec - TC) / (NINJA_DIVE.back - 0.03));
    const D = {}, f = {};
    ACTIONS.daggerDash.fn(sd / 0.87, D, f);
    for (const k in D) if (!/^(root|hip|knee|foot|pelvis\.p)/.test(k)) P[k] = D[k];
    // 단도 든 팔: 놓는 동안은 벤 끝에서 쥐기(IK)가 만든 팔 자세 그대로(게임에서 잰 관절 값)를 팔 자세로 준다 →
    // 쥔 자리와 팔 자세가 같아 놓아도 팔꿈치가 반대쪽으로 뒤집히지 않는다. 다 놓은 뒤에 관절 각도로 천천히 풀린다
    if (sec >= TC) {
      const r = sm(sec, TC + 0.11, TL + NINJA_DIVE.back);
      for (const k in SLASH_END) P[k] = SLASH_END[k] + ((D[k] ?? 0) - SLASH_END[k]) * r;
    }
    // 베는 내내 상체를 앞으로 숙인다: 내려가는 동안 깊게, 착지한 뒤에도 숙인 채 버텼다가 일어난다
    P['spine.rx'] = sec < TL ? 0.9 : Math.max(P['spine.rx'] ?? 0, 0.85 * (1 - sm(sec, TL + 0.05, TL + NINJA_DIVE.back)));
    // 고개: 옆으로 돌지 않고 정면(나아가는 쪽)을 본 채 아래로 숙인다 → 몸통을 비튼 만큼 고개는 되돌리고, 숙인 몸을 따라 조금 더 숙인다
    P['spine.ry'] = (P['spine.ry'] ?? 0) * 0.7;
    P['pelvis.ry'] = (P['pelvis.ry'] ?? 0) * 0.7;
    P['head.ry'] = -(P['spine.ry'] + P['pelvis.ry']);
    P['head.rx'] = 0.15 * Math.min(1, P['spine.rx'] / 0.85); // 몸을 깊이 숙여 고개는 조금만 더
    P['head.rz'] = 0;
    // 단도 쥐기: 착지 뒤에도 벤 끝 자리를 계속 쥔 채 일어서는 동안 천천히 놓는다 (갑자기 놓으면 왼팔이 한 장면에 튄다)
    const fa = {};
    ACTIONS.daggerDash.fn(Math.min(sd, 0.5) / 0.87, {}, fa);
    // 수평 베기: 대시 베기처럼 팔을 몸 안쪽(반대쪽 어깨 뒤)으로 감아 들이며 가로로 벤다. 높이만 어깨보다 조금 낮게
    if (fa.oneHand) {
      const o = fa.oneHand;
      o.arm = [o.arm[0], o.arm[1] - 0.07, o.arm[2]];
    }
    if (fa.oneHand) fx.oneHand = { ...fa.oneHand, w: sm(sec, s0, s0 + 0.06) * (1 - sm(sec, TC + 0.01, TC + 0.11)) };
    fx.trail = sd > 0.26 && sd < 0.52;
    // 다리: 내려가는 동안 뒤로 굽혀 늘어뜨리고 → 착지하면 오른발을 앞에 두고 낮게 웅크려 버텼다가 일어난다
    // 공중: 오른다리는 뒤로 쭉 뻗고 왼무릎은 앞으로 당겨, 앞으로 날아들며 베는 모양 → 착지 자세로 짧게 섞어 넘긴다
    const A = { 'hipR.rx': 0.55, 'kneeR.rx': 0.5, 'footR.rx': 0.4, 'hipL.rx': -0.7, 'kneeL.rx': 1.5, 'footL.rx': 0.2 };
    const L = {};
    const k = kf(sec, [TL, 1], [TL + 0.1, 1], [TL + NINJA_DIVE.back, 0]);
    legs(L, k, [-0.85, 1.2], [0.3, 1.2], 0.3 * k);
    wideStance(L, 0.8 * k);
    const land = sm(sec, TL - 0.04, TL + 0.04);
    for (const j of new Set([...Object.keys(A), ...Object.keys(L)])) P[j] = (A[j] ?? 0) + ((L[j] ?? 0) - (A[j] ?? 0)) * land;
    // 누른 직후 0.08초: 공중제비 자세에서 섞어 넘어간다 (몸 위치·회전은 위에서 이미 이어진다)
    const b = sm(sec, s0, s0 + 0.08);
    if (b < 1) for (const j of new Set([...Object.keys(P), ...Object.keys(Pf)])) if (!j.startsWith('root.')) P[j] = (Pf[j] ?? 0) + ((P[j] ?? 0) - (Pf[j] ?? 0)) * b;
  },
};
ACTIONS.ninjaDive = leftHanded(diveSlash);

// ── 점프·2단 도약 공격: 공중에서 앞 아래로 표창을 내리꽂듯 던진다 (점프 높이는 그대로 이어받는다) ──
// sec0: 이어받아 시작한 때. 거기서부터 팔을 머리 위로 감았다가(0.07초) 앞 아래로 뿌리고(0.13초) 천천히 푼다
export const STAR_AIR_HIT = 0.13;
function airThrow(P, tau) {
  const w = kf(tau, [0, 0], [0.05, 1], [0.32, 1], [0.55, 0]);
  if (w <= 0) return;
  const k = (a, b, c) => kf(tau, [0, a], [0.07, b, 'out'], [STAR_AIR_HIT, c, 'in2'], [0.3, c]);
  const set = (j, v) => { P[j] = (P[j] ?? 0) + (v - (P[j] ?? 0)) * w; };
  set('shoulderR.rx', k(-0.6, -2.8, -0.75));
  set('shoulderR.rz', k(-0.3, -0.25, 0.1));
  set('elbowR.rx', k(-1.2, -2.2, -0.1));
  set('handR.rx', k(0, -0.6, 0.8));
  set('spine.rx', k(0.1, -0.15, 0.5));
  set('shoulderL.rx', k(-0.6, -1.2, 0.4)); // 왼팔: 앞으로 겨눴다가 던질 때 뒤로 젖힌다
  set('shoulderL.rz', k(0.4, 0.5, 0.9));
  set('elbowL.rx', k(-0.4, -0.2, -0.3));
  P['head.rx'] = -0.3 * (P['spine.rx'] ?? 0);
}
ACTIONS.starAir = {
  duration: 0.95, equip: 'shuriken', rootRate: 120, hitAfter: STAR_AIR_HIT, offset: 0.15,
  fn(u, P, fx, sec, sec0) { ACTIONS.jump.fn(u, P); airThrow(P, sec - (sec0 || 0.15)); },
};
ACTIONS.starAir2 = {
  duration: NINJA_JUMP.dur, equip: 'shuriken', rootRate: 120, hitAfter: STAR_AIR_HIT, offset: 0.1,
  fn(u, P, fx, sec, sec0) { ACTIONS.ninjaJump2.fn(u, P); airThrow(P, sec - (sec0 || 0.1)); },
};
