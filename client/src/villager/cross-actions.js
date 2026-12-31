// 석궁수(2차 전직) 나무 석궁 동작: 어깨에 대고 한 발 쏘기 · 크랭크 장전 · 스트림샷 · 벅샷
// 두 손으로 쥔다 (equipment.js CROSS_GRIP). 쥔 자리·석궁 방향을 몸통 기준으로 fx.grip 에 넣는다 (x 오른쪽(-)·왼쪽(+), y 위, z 앞)
// 언제 몇 발 쏘는지·볼트·탄창은 client/src/main.js, 숫자는 shared/world.js JOB2.cross · SKILLS.streamShot
import { ACTIONS, POSE } from './actions.js';
import { CROSS_AIM, CROSS_GUARD } from './equipment.js';
import { JOB2, SKILLS } from '../../../shared/world.js';

const { kf, mix, unit, twoHand, sm } = POSE;
const RATE = JOB2.cross.rate;
export const CROSS_HIT = 0.1; // 쏘기 동작에서 볼트가 나가는 때 (초): 허리에서 어깨로 다 올린 뒤 (이어 쏠 때는 이미 어깨에 있다)
const STREAM = SKILLS.streamShot;
// 스트림샷: raise 초 동안 석궁을 어깨로 올리며 자세를 잡고 → fire 초까지 기를 모은 뒤(main.js 빛줄기) → gap 초마다 한 발
export const STREAM_AT = { raise: 0.32, fire: 0.62 };
const STREAM_SHOTS = Array.from({ length: STREAM.hits }, (_, i) => STREAM_AT.fire + i * STREAM.gap);
const STREAM_DUR = STREAM_SHOTS.at(-1) + 0.3;

// 어깨에 대고 겨눈 자세 + 반동 (kick 0~1: 쏜 직후 개머리가 어깨로 밀려 들고 앞 끝이 들린다) · yaw 좌우로 돌려 겨누기(라디안, +는 왼쪽)
// lean: 몸을 앞으로 숙인 정도 (라디안). 숙인 만큼 석궁 앞 끝을 들어 겨눈 높이는 그대로
function aimPose(P, fx, kick = 0, yaw = 0, lean = 0) {
  twoHand(P, fx);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const d = CROSS_AIM.dir;
  const dir = unit([d[0] * c + d[2] * s, d[1] + 0.2 * kick + Math.tan(lean), -d[0] * s + d[2] * c]);
  fx.grip = { ...CROSS_AIM, pos: mix(CROSS_AIM.pos, [CROSS_AIM.pos[0], CROSS_AIM.pos[1] + 0.012, CROSS_AIM.pos[2] - 0.025], kick), dir };
  // 몸: 오른 어깨를 조금 뒤로 빼고(겨누는 쪽으로 옆구리), 볼에 개머리를 대듯 고개를 오른쪽으로 살짝 기울인다
  P['spine.ry'] = -0.25 + yaw * 0.6;
  P['head.ry'] = 0.25 - yaw * 0.6 + yaw;
  P['head.rz'] = -0.12;
  P['spine.rx'] = -0.05 * kick + lean;
  P['head.rx'] = -lean * 0.8; // 숙여도 앞을 본다
}

// 한 발 쏘기 (CROSS_SHOT · CROSS_SHOT2 번갈아): 어깨에 대고 → 쏜다 → 시위가 다시 걸리고 다음 볼트가 얹힌다 (누르고 있으면 rate 초마다 이어진다)
const crossShot = {
  duration: RATE, hitAt: CROSS_HIT / RATE, equip: 'crossbow', blendOut: 2, // 대기 자세로 미리 섞지 않는다 (마지막 발 뒤에는 관절이 저절로 부드럽게 따라간다)
  fn(u, P, fx, sec) {
    aimPose(P, fx, kf(sec, [0, 0], [CROSS_HIT, 0], [CROSS_HIT + 0.035, 1], [CROSS_HIT + 0.2, 0]));
    const fired = sec >= CROSS_HIT;
    fx.crossDraw = fired ? kf(sec, [CROSS_HIT, 0], [RATE * 0.55, 0], [RATE * 0.9, 1]) : 1;
    fx.crossBolt = !fired || sec > RATE * 0.9;
  },
};
ACTIONS.crossShot = crossShot;
ACTIONS.crossShot2 = { ...crossShot };
ACTIONS.crossLucky = { ...crossShot }; // 럭샷: 몸짓은 같고 볼트가 두 발 (main.js hitFx)
ACTIONS.crossLucky2 = { ...crossShot };

// 장전 (탄창을 다 쓰면): 석궁을 허리로 내려 앞 끝을 아래로 · 크랭크를 돌려 시위를 걸쇠까지 당기고 · 볼트를 얹는다
ACTIONS.crossReload = {
  duration: JOB2.cross.reload, equip: 'crossbow',
  fn(u, P, fx) {
    twoHand(P, fx);
    const low = kf(u, [0, 0], [0.24, 1], [0.72, 1], [1, 0]); // 내리기 · 돌리기 · 다시 어깨로 (끝을 넉넉히: 다음 발로 부드럽게)
    fx.grip = { pos: mix(CROSS_AIM.pos, [-0.02, 0.06, 0.1], low), dir: unit(mix(CROSS_AIM.dir, [0.2, -0.75, 0.6], low)), twist: CROSS_AIM.twist, reachL: CROSS_AIM.reachL, free: true };
    fx.crank = kf(u, [0.24, 0], [0.68, Math.PI * 4]);
    fx.crossDraw = kf(u, [0.24, 0], [0.68, 1]);
    fx.crossBolt = u > 0.7;
    P['spine.rx'] = 0.18 * low; // 내려다보며
    P['head.rx'] = 0.2 * low;
    P['spine.ry'] = -0.25 * (1 - low);
  },
};

// 퀵로딩 (Lv 40): 장전과 같은 몸짓을 아주 빠르게 하고 크랭크를 더 여러 바퀴 돌린다. 다 감은 때(hitAt) 버프가 켜진다 (quick-load.js)
ACTIONS.quickLoad = {
  duration: 0.55, hitAt: 0.68, equip: 'crossbow', rate: 34,
  fn(u, P, fx, sec) {
    ACTIONS.crossReload.fn(u, P, fx, sec);
    fx.crank *= 2;
    P['spine.rz'] = Math.sin(sec * 80) * 0.02 * kf(u, [0.2, 0], [0.3, 1], [0.62, 1], [0.7, 0]); // 힘껏 돌리느라 들썩
    const up = kf(u, [0.68, 0], [0.8, 1], [1, 0]); // 다 걸고 어깨로 척
    P['spine.rx'] -= 0.1 * up;
    P['root.sy'] = 0.03 * up;
  },
};

// 버티고 서서 겨누기 (스트림샷 · 벅샷): k 0 허리 앞(CROSS_GUARD) → 1 어깨(CROSS_AIM)
function bracePose(P, fx, k, kick, lean) {
  aimPose(P, fx, kick, 0, lean);
  const g = fx.grip;
  fx.grip = { ...g, pos: mix(CROSS_GUARD.pos, g.pos, k), dir: unit(mix(CROSS_GUARD.dir, g.dir, k)), reachL: mix([CROSS_GUARD.reachL], [g.reachL], k)[0] };
  for (const key of ['spine.ry', 'head.ry', 'head.rz']) P[key] *= k;
  // 다리: 왼발은 앞에 디뎌 무릎을 살짝 굽히고, 오른 다리는 뒤로 곧게 뻗는다 (발바닥은 땅과 나란히: foot = -(hip + knee))
  P['hipL.rx'] = -0.45 * k; P['kneeL.rx'] = 0.6 * k; P['footL.rx'] = -0.15 * k;
  P['hipR.rx'] = 0.35 * k; P['kneeR.rx'] = 0.05 * k; P['footR.rx'] = -0.4 * k;
  P['pelvis.py'] = -0.011 * k; // 두 다리 높이가 같아지게 (0.1·cos 합: 0.189)
}

// 스트림샷: STREAM_SHOTS 때마다 한 발 (반동은 작게, 빠르게 떨리듯) · 끝나면 시위가 다시 걸린다
ACTIONS.streamShot = {
  duration: STREAM_DUR, hitAt: STREAM_SHOTS.map((t) => t / STREAM_DUR), equip: 'crossbow',
  fn(u, P, fx, sec) {
    let since = Infinity;
    for (const t of STREAM_SHOTS) if (sec >= t) since = sec - t;
    const kick = since < 0.08 ? kf(since, [0, 1], [0.08, 0]) * 0.5 : 0;
    // 들기: 허리 앞(CROSS_GUARD)에서 어깨(CROSS_AIM)로 부드럽게 · 끝나면 다시 내린다
    const k = sm(kf(sec, [0, 0], [STREAM_AT.raise, 1], [STREAM_DUR - 0.22, 1], [STREAM_DUR, 0]), 0, 1);
    // 기 모으는 동안 살짝 떨린다
    const shake = sec > STREAM_AT.raise && sec < STREAM_AT.fire ? Math.sin(sec * 90) * 0.006 : 0;
    bracePose(P, fx, k, kick, 0.28 * k);
    fx.grip.pos[1] += shake;
    fx.crossDraw = since < 0.04 ? 0 : 1;
    fx.crossBolt = since >= 0.04;
  },
};

// 벅샷 (Lv 35 액티브): 석궁을 허리로 내려 볼트를 한 움큼 얹고(load) → 어깨에 대며 버티고 서서(raise) → 한 번에 쏜다(fire)
//   아홉 발의 반동이라 앞 끝이 크게 들리고 윗몸이 뒤로 젖혀졌다가 천천히 돌아온다
export const BUCK_AT = { load: 0.16, raise: 0.38, fire: 0.44, slide: 0.28 }; // slide: 쏜 뒤 뒤로 밀리는 동안 (움직이는 것은 main.js)
const BUCK_DUR = 1.0;
ACTIONS.buckshot = {
  duration: BUCK_DUR, hitAt: BUCK_AT.fire / BUCK_DUR, equip: 'crossbow', rate: 34, // 반동이 뭉개지지 않게 몸이 바짝 따라간다
  fn(u, P, fx, sec) {
    const { load, raise, fire } = BUCK_AT;
    const kick = kf(sec, [fire, 0], [fire + 0.045, 1], [fire + 0.12, 0.85], [fire + 0.34, 0]);
    const low = sm(kf(sec, [0, 0], [load, 1], [load + 0.04, 1], [raise, 0]), 0, 1);
    const k = sm(kf(sec, [load, 0], [raise, 1], [BUCK_DUR - 0.2, 1], [BUCK_DUR, 0]), 0, 1);
    bracePose(P, fx, k, 2.6 * kick, 0.3 * k - 0.4 * kick);
    P['head.rx'] -= 0.16 * kick; // 반동에 고개도 젖혀진다
    const g = fx.grip;
    fx.grip = { ...g, pos: mix([g.pos[0], g.pos[1] - 0.07 * kick, g.pos[2] + 0.05 * kick], [-0.02, 0.06, 0.12], low), // 반동: 들린 석궁이 볼을 뚫지 않게 가슴 앞으로 낮춘다
      dir: unit(mix(g.dir, [0.2, -0.6, 0.75], low)) };
    P['spine.rx'] += 0.2 * low; // 볼트를 얹는 동안 내려다본다
    P['head.rx'] += 0.2 * low;
    const fired = sec >= fire;
    fx.crossDraw = fired ? kf(sec, [fire + 0.3, 0], [BUCK_DUR - 0.1, 1]) : 1;
    fx.crossBolt = !fired || sec > BUCK_DUR - 0.1;
  },
};
