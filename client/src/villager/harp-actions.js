// 음유시인 하프 동작: 하프는 몸통에 붙어 있고(healer2-gear.js woodHarp) 두 팔을 하프 자리에 맞춘다
// 왼팔은 거의 모든 동작에서 하프를 감싸 안고(equipment.js woodHarp.armL), 오른손은 줄 위에 얹는다. 관절 각도는 손이 하프에 닿게 푼 값
import { ACTIONS, POSE } from './actions.js';

const { crouch, kf } = POSE;

const HARP_HAND = { 'shoulderR.rx': -0.28, 'shoulderR.ry': 1.12, 'shoulderR.rz': -0.5, 'elbowR.rx': -1.38, 'handR.rx': 0.05, 'handR.rz': 0.01 }; // 오른손: 줄 위
// 줄을 훑는다 (k -1 ~ 1: 안쪽 ~ 바깥쪽)
const sweep = (P, k) => { P['elbowR.rx'] += k * 0.13; P['shoulderR.ry'] += k * 0.1; P['handR.rx'] += k * 0.22; };

ACTIONS.harpIdle = function harpIdle(t, P, fx) {
  ACTIONS.idle(t, P, fx);
  Object.assign(P, HARP_HAND);
  const u = t % 3.2;
  if (u < 1.2) sweep(P, Math.sin((u / 1.2) * Math.PI * 2) * Math.sin((u / 1.2) * Math.PI)); // 3초마다 한 번 가볍게
};
// 걷기·달리기도 두 손으로 안은 채 (다리·몸통만 평소대로)
for (const [name, base] of [['harpWalk', 'walk'], ['harpRun', 'run']]) ACTIONS[name] = (t, P, fx) => { ACTIONS[base](t, P, fx); Object.assign(P, HARP_HAND); };

// 기본 공격 '울림': 몸을 틀며 줄을 바깥으로 크게 훑고 → 안쪽으로 되훑기를 번갈아 한다. 훑는 순간(hit) 음파가 앞으로 나간다 (arrows.js wave)
// 초: 당긴 때 up · 버틴 때 hold · 훑어 소리 나는 때 hit · 다음 타로 넘어가는 때 next · 끝 end
export const STRUM = { up: 0.18, hold: 0.22, hit: 0.33, next: 0.62, end: 0.95 };
function strum(from, side) { // from: 앞 타가 멈춘 손 자리 · side: 1 바깥으로 · -1 안쪽으로
  const T = STRUM;
  return {
    duration: T.end, hitAt: T.hit / T.end, equip: 'woodCross', rate: 35, blendOut: 1, // 스스로 하프를 안은 자세로 돌아온다 (맨손 대기 자세로 섞으면 끝날 때 손이 하프에서 떨어졌다 돌아온다)
    fn(u, P, fx) {
      const s = u * T.end, ease = (a, b) => { const k = Math.min(1, Math.max(0, (s - a) / (b - a))); return k * k * (3 - 2 * k); };
      ACTIONS.idle(0, P, fx);
      // 다리도 함께 친다: 줄을 당기며 한 발을 들었다가, 훑는 순간 쿵 딛으며 무릎을 굽힌다 (발은 번갈아)
      crouch(P, kf(s, [0, from ? 0.2 : 0], [T.up, 0.15], [T.hit, 0.5, 'in2'], [T.next, 0.2], [T.end, 0]));
      const lift = kf(s, [0, 0], [T.up, 1, 'out2'], [T.hold, 1], [T.hit, 0, 'in2']), leg = side > 0 ? 'L' : 'R';
      P[`hip${leg}.rx`] -= 0.7 * lift; P[`knee${leg}.rx`] += 0.95 * lift;
      Object.assign(P, HARP_HAND);
      const back = 1 - ease(T.next, T.end), pull = ease(0, T.up), hit = ease(T.hold, T.hit + 0.04);
      const far = side > 0 ? 1.8 : -1.3, near = side > 0 ? -1.5 : 2; // 훑은 끝 · 당긴 끝
      sweep(P, ((from * (1 - pull) + near * pull) * (1 - hit) + far * hit) * back);
      const push = hit * (1 - 0.6 * ease(T.hit + 0.05, T.next)); // 소리를 앞으로 밀어내듯 내밀었다가 돌아온다
      P['spine.rx'] = (P['spine.rx'] ?? 0) + (0.2 * push - 0.14 * pull * (1 - hit)) * back;
      P['spine.ry'] = (P['spine.ry'] ?? 0) + side * (0.36 * push - 0.26 * pull * (1 - hit) - (from ? 0.14 * (1 - pull) : 0)) * back; // 앞 타가 튼 몸에서 이어 받는다
      P['spine.rz'] = (P['spine.rz'] ?? 0) - side * 0.05 * push * back;
      P['head.ry'] = -P['spine.ry'] * 0.8;
      P['head.rx'] = (P['head.rx'] ?? 0) - 0.5 * P['spine.rx'];
    },
  };
}
ACTIONS.harpStrum1 = strum(0, 1);
ACTIONS.harpStrum2 = strum(1.8, -1);
ACTIONS.harpStrum3 = strum(-1.3, 1);

// 신속의 노래: 무릎을 낮춘 채 발끝을 번갈아 구르며 줄을 짧고 빠르게 네 번 훑고, 네 번째에 한 발 내디디며 오른팔을 앞으로 뻗는다 (hitAt: 노래가 퍼진다)
const SWIFT = { sec: 1.1, sweeps: [0.12, 0.28, 0.44, 0.6], hit: 0.6, end: 0.82 };
const REACH = { 'shoulderR.rx': -1.45, 'shoulderR.ry': 0.15, 'shoulderR.rz': -0.2, 'elbowR.rx': -0.25, 'handR.rx': -0.2, 'handR.rz': 0 }; // 앞으로 뻗은 오른팔
ACTIONS.harpSwift = {
  duration: SWIFT.sec, hitAt: SWIFT.hit / SWIFT.sec, equip: 'woodCross', rate: 35, blendOut: 1,
  fn(u, P, fx) {
    const s = u * SWIFT.sec, ease = (a, b) => { const k = Math.min(1, Math.max(0, (s - a) / (b - a))); return k * k * (3 - 2 * k); };
    ACTIONS.idle(0, P, fx);
    const back = 1 - ease(SWIFT.end, SWIFT.sec), go = ease(SWIFT.hit - 0.05, SWIFT.hit + 0.07) * back;
    crouch(P, kf(s, [0, 0], [0.1, 0.35], [0.5, 0.4], [SWIFT.hit, 0.6], [SWIFT.end, 0.4], [SWIFT.sec, 0]));
    // 발 구르기: 훑을 때마다 왼발 · 오른발 번갈아 들었다 딛고, 마지막에는 왼발을 앞으로
    SWIFT.sweeps.forEach((t, i) => {
      const leg = i % 2 ? 'L' : 'R', lift = ease(t - 0.12, t - 0.05) * (1 - ease(t - 0.05, t + 0.02));
      P[`hip${leg}.rx`] -= 0.55 * lift; P[`knee${leg}.rx`] += 0.8 * lift;
    });
    P['hipL.rx'] -= 0.42 * go; P['hipR.rx'] += 0.3 * go;
    Object.assign(P, HARP_HAND);
    let k = 0;
    for (const t of SWIFT.sweeps) k += (ease(t - 0.09, t - 0.03) * -1.1 + ease(t - 0.03, t + 0.04) * 2.6) * (1 - ease(t + 0.04, t + 0.08));
    sweep(P, k * back);
    for (const j in REACH) P[j] += (REACH[j] - P[j]) * go;
    const sway = Math.sin((s / 0.32) * Math.PI * 2) * 0.06 * ease(0, 0.1) * (1 - ease(0.5, SWIFT.hit));
    P['spine.rz'] = (P['spine.rz'] ?? 0) + sway;
    P['spine.rx'] = (P['spine.rx'] ?? 0) + (0.12 * ease(0, 0.12) + 0.08 * go) * back; // 낮게 숙인 채
    P['spine.ry'] = (P['spine.ry'] ?? 0) + 0.22 * go; // 뻗는 오른쪽 어깨가 앞으로
    P['head.ry'] = (P['head.ry'] ?? 0) - 0.18 * go;
    P['head.rx'] = (P['head.rx'] ?? 0) - 0.12 * back * ease(0, 0.12);
  },
};

// 치유의 노래 (Lv 40): 고개를 살짝 숙이고 몸을 좌우로 천천히 흔들며 줄을 길게 두 번 쓸어내린다. 두 번째에 노래가 퍼진다 (hitAt)
const HEAL = { sec: 1.5, sweeps: [0.36, 0.9], hit: 0.9, end: 1.22 };
ACTIONS.harpHeal = {
  duration: HEAL.sec, hitAt: HEAL.hit / HEAL.sec, equip: 'woodCross', rate: 35, blendOut: 1,
  fn(u, P, fx) {
    const s = u * HEAL.sec, ease = (a, b) => { const k = Math.min(1, Math.max(0, (s - a) / (b - a))); return k * k * (3 - 2 * k); };
    ACTIONS.idle(0, P, fx);
    const back = 1 - ease(HEAL.end, HEAL.sec), on = ease(0, 0.25) * back;
    const sway = Math.sin(s * 3.5) * on; // 좌우로 천천히 (한 번 쓸 때 한 번)
    crouch(P, (0.22 + 0.12 * sway * sway) * on);
    Object.assign(P, HARP_HAND);
    let k = 0;
    for (const t of HEAL.sweeps) k += (ease(t - 0.3, t - 0.13) * -1.2 + ease(t - 0.13, t + 0.15) * 2.8) * (1 - ease(t + 0.15, t + 0.3)); // 안쪽으로 당겼다가 → 바깥으로 길게
    sweep(P, k * back);
    P['spine.rz'] = (P['spine.rz'] ?? 0) + 0.09 * sway;
    P['pelvis.rz'] = (P['pelvis.rz'] ?? 0) - 0.03 * sway;
    P['spine.rx'] = (P['spine.rx'] ?? 0) + 0.07 * on;
    P['head.rx'] = (P['head.rx'] ?? 0) + 0.18 * on; // 눈을 감듯 숙인다
    P['head.rz'] = (P['head.rz'] ?? 0) + 0.12 * sway;
  },
};

// 용기의 노래: 몸을 낮췄다가 고개를 들고 일어서며 줄을 크게 세 번 훑는다. 세 번째에 노래가 퍼진다 (hitAt)
const SONG = { sec: 1.4, sweeps: [0.2, 0.5, 0.85], hit: 0.85, end: 1.15 };
ACTIONS.harpSong = {
  duration: SONG.sec, hitAt: SONG.hit / SONG.sec, equip: 'woodCross', rate: 35, blendOut: 1,
  fn(u, P, fx) {
    const s = u * SONG.sec, ease = (a, b) => { const k = Math.min(1, Math.max(0, (s - a) / (b - a))); return k * k * (3 - 2 * k); };
    ACTIONS.idle(0, P, fx);
    // 무릎으로 박자를 탄다: 훑을 때마다 굽혔다 펴고, 세 번째에 깊이 굽혔다가 폴짝 솟는다
    crouch(P, kf(s, [0, 0], [0.14, 0.4], [0.27, 0.12], [0.44, 0.45], [0.57, 0.15], [0.76, 0.8], [0.87, 0, 'out2'], [1.0, 0], [1.07, 0.35], [1.25, 0]));
    const air = kf(s, [0.8, 0], [0.9, 1, 'out2'], [1.02, 0, 'in2']);
    P['pelvis.py'] += 0.05 * air;
    P['footL.rx'] += 0.35 * air; P['footR.rx'] += 0.35 * air; // 뜬 동안 발끝이 처진다
    Object.assign(P, HARP_HAND);
    const back = 1 - ease(SONG.end, SONG.sec), up = ease(0.55, SONG.hit) * back;
    let k = 0;
    for (const t of SONG.sweeps) k += (ease(t - 0.17, t - 0.06) * -1.3 + ease(t - 0.06, t + 0.07) * 3.1) * (1 - ease(t + 0.07, t + 0.16)); // 안쪽으로 당겼다가 → 바깥으로
    sweep(P, k * back);
    const sway = Math.sin(s * 7) * 0.07 * ease(0, 0.2) * back;
    P['spine.rz'] = (P['spine.rz'] ?? 0) + sway;
    P['spine.rx'] = (P['spine.rx'] ?? 0) + 0.12 * ease(0, 0.2) * (1 - ease(0.55, SONG.hit)) - 0.12 * up; // 숙였다가 → 가슴을 편다
    P['head.rx'] = (P['head.rx'] ?? 0) - 0.28 * up; // 하늘을 보며 노래
    P['head.rz'] = (P['head.rz'] ?? 0) - sway;
  },
};
