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
  // 기본 공격: 목검 기본 공격 1타(swordSlash1)를 오른손 → 왼손(좌우로 뒤집어) 번갈아, 이어서 3타 X자 (main.js 가 TWIN1 → TWIN2 → TWIN3 로 잇는다)
  // 목검보다 조금 빠르게(SPEED) 휘두르고, 한 대 배수(JOB2.dual.mult)로 목검보다 살짝 센 정도에 맞춘다
  const SPEED = 0.8; // 목검 1타 길이에 곱함
  const base = ACTIONS.swordSlash1;
  // 쉬는 손: 한 팔이 휘두르는 동안 다른 팔은 가슴 높이(중간)로 들고 칼끝을 바깥 위로 세워 기다린다
  // (가슴 앞에 세워 들면 칼이 얼굴을 뚫었다). 자기 차례가 오면 그때 머리 옆(HIGH)으로 올렸다 내리친다. 오른손 기준
  const READY_U = 0.33;
  const DOWN_U = 0.41; // 목검 1타가 내리베기 시작하는 키: 여기까지 든 칼을 목검 1타의 자세로 잇는다
  const MID_ARM = [-0.1, -0.06, 0.13]; // 어깨에서 주먹까지 (몸 기준): 명치 오른쪽 앞 (낮게 두었다가 자기 차례에 크게 올린다)
  const MID_DIR = [-0.55, 0.65, -0.5]; // 칼끝은 바깥·위·뒤로 (얼굴을 비켜 간다)
  let readyR = null;
  const ready = () => { if (!readyR) { const f = {}; base.fn(READY_U, {}, f); readyR = { ...f.oneHand, arm: MID_ARM, dir: MID_DIR }; } return readyR; };
  // 휘두르는 손: 쉬는 손과 같은 든 자세에서 출발해(가슴 앞으로 내렸다 다시 들면 손목이 거꾸로 꺾인다)
  // 쉬는 손보다 더 높이·뒤로 젖혔다가(HIGH) 내리베기 전에 목검 1타의 칼 방향으로 잇는다 → 두 팔이 똑같이 들려 있지 않고 내리칠 팔이 앞서 젖혀진다
  const HIGH_ARM = [-0.08, 0.13, 0.11]; // 어깨에서 주먹까지 (몸 기준): 머리 옆 높이, 어깨보다 앞 (뒤로 두면 팔이 머리 뒤로 넘어가 보인다)
  // 젖힐 때 허리를 더 감는다 (목검 1타의 감기는 앞 타에서 이어지며 늦게 따라와 거의 안 보인다). 내리베기 전에는 원래대로
  const windUp = (P, u) => {
    const e = kf(u, [0, 0], [0.22, -0.75], [0.38, 0, 'in']); // 내리베기 전에 다 푼다: 늦게 풀면 몸이 따라오느라 베는 순간에도 오른 어깨가 뒤에 남아 손이 등 쪽으로 넘어간다
    P['spine.ry'] = (P['spine.ry'] ?? 0) + e * 0.6;
    P['pelvis.ry'] = (P['pelvis.ry'] ?? 0) + e * 0.4;
    P['head.ry'] = (P['head.ry'] ?? 0) - e * 0.75;
  };
  const HIGH_DIR = [-0.25, 0.9, -0.3]; // 칼끝은 위로 세우고 뒤로는 조금만
  const mix = (a, b, w) => a.map((x, n) => x + (b[n] - x) * w);
  const ease = (w) => w * w * (3 - 2 * w);
  // 겨눔 두 개를 섞는다: 주먹 자리·칼 방향뿐 아니라 팔꿈치 방향(pole)·손목·비틀기까지 (빼먹으면 넘어가는 순간 손이 휙 돈다)
  const blendAim = (a, b, w) => { const o = { ...b }; for (const k in b) { const x = a[k], y = b[k]; if (Array.isArray(y) && Array.isArray(x)) o[k] = mix(x, y, w); else if (typeof y === 'number' && typeof x === 'number') o[k] = x + (y - x) * w; } return o; };
  // 3타(X자) 끝 자세 = 1타가 시작하는 자세: 오른손은 목검 2타 0.6 (오른쪽 아래로 벤 끝)
  const S2 = ACTIONS.swordSlash2;
  const s2Aim = (s) => { const f = {}; S2.fn(s, {}, f); return f.oneHand; };
  let x3EndR = null;
  const x3End = () => (x3EndR ??= s2Aim(0.6));
  const RISE = [[-0.3, -0.2, 0.9], [-0.2, 0.5, 0.8], [-0.3, 0.9, 0.2]]; // 앞 아래 → 앞 → 앞 위 → 위
  const path = (pts, w) => { const n = pts.length - 1, i = Math.min(n - 1, Math.floor(w * n)); return mix(pts[i], pts[i + 1], ease(w * n - i)); };
  const lead = (u, aim, start = null) => {
    const r = ready();
    // 다른 자리에서 시작하면 먼저 준비 자세 쪽으로 가며 든다 (칼 방향을 곧장 HIGH 로 섞으면 중간에 칼이 한 번 뒤집힌다)
    // 칼끝은 RISE 길을 따라 앞으로 눕혔다가 세워 올린다: 곧장 섞으면 칼이 팔과 한 줄이 되는 순간 주먹이 칼 둘레로 휙 뒤집힌다 (프레임마다 재 보고 고른 길)
    const from = start ? { ...blendAim(start, r, ease(Math.min(1, u / 0.08))), dir: u < 0.15 ? path([start.dir, ...RISE, r.dir], u / 0.15) : r.dir } : r;
    if (u < READY_U) { const w = ease(u / READY_U); return { ...blendAim(from, r, w), arm: mix(from.arm, HIGH_ARM, w), dir: mix(from.dir, HIGH_DIR, w), pole: mix(start ? start.pole : OUT_POLE, r.pole, w), fixPole: true }; } // 팔꿈치는 쉬던 방향(바깥)에서 휘두를 방향으로
    if (!aim || u >= DOWN_U) return aim;
    const w = (u - READY_U) / (DOWN_U - READY_U);
    return { ...blendAim(r, aim, w), arm: mix(HIGH_ARM, aim.arm, w), dir: mix(HIGH_DIR, aim.dir, w) };
  };
  // 쉬는 손: 앞 타에서 휘두른 끝 자리(몸 앞 아래)에서 출발해 다음 차례 전까지 준비 자세로 천천히 올라온다 (처음부터 중간에 들려 있지 않게)
  let swungR = null;
  const swung = () => { if (!swungR) { const f = {}; base.fn(0.64, {}, f); swungR = f.oneHand; } return swungR; }; // 0.64: 다음 타로 넘어가는 때 (main.js COMBO_AT 0.307초 ÷ 0.48초)
  // 다른 팔이 칼을 드는 동안은 아래에 두었다가, 내리치기 시작하면(0.3~) 맞받아 들어 올린다: 주먹이 먼저 오르고 칼은 앞으로 세우며 따라온다
  // (휘두르는 내내 일정하게 돌리면 주먹은 그대로인 채 칼만 옆으로 뻣뻣하게 돌아 어색했다)
  const REST_RISE = [[0.1, -0.1, 1], [-0.1, 0.6, 0.8], [-0.4, 0.9, 0.1]]; // 2타 쉬는 손: 1타에서 몸 앞을 가로질러 벤 끝 → 앞 → 앞 위 → 위
  // 쉬는 팔·들어 올리는 팔의 팔꿈치는 바깥(조금 아래·뒤)으로: 휘두르는 칼의 팔꿈치 방향(아래)을 섞어 쓰면
  // 손이 낮을 때 팔과 거의 한 줄이 되어 팔꿈치가 위·안쪽으로 뒤집혀 굽었다 (오른손 기준)
  const OUT_POLE = [-0.8, -0.5, -0.3];
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const rest = (u, from = swung(), rise = REST_RISE) => {
    const r = ready();
    const o = blendAim(from, r, ease(clamp01((u - 0.12) / 0.36))); // 주먹이 먼저 오른다 (손은 엉덩이에 둔 채 칼만 돌리면 손목이 거꾸로 꺾여 보였다)
    return { ...o, dir: path([from.dir, ...rise, r.dir], ease(clamp01((u - 0.2) / 0.36))), pole: mix(from.pole, OUT_POLE, ease(clamp01(u / 0.25))), fixPole: true }; // 휘두른 팔꿈치 방향에서 바깥으로 넘긴다
  };
  const twinSlash1 = {
    ...base, duration: base.duration * SPEED, equip: 'twinSword',
    fn(u, P, fx) {
      base.fn(u, P, fx);
      windUp(P, u);
      fx.oneHand = lead(u, fx.oneHand, x3End()); // 3타 끝(또는 가만히 선 자세)의 낮은 자리에서 들어 올린다
      fx.oneHandL = mirrorAim(rest(u, x3End(), RISE));
      // 어깨 당기기: 쉬는 팔은 끈다 (늘 앞·위에 있어 당기면 연타 내내 몸통에 묻힌다).
      // 휘두르는 팔은 목검 1타처럼 당긴다 (끄면 휘두른 손이 몸 앞을 지나지 못하고 어깨 뒤로 넘어간다)
      fx.shoulderIn = { R: 1, L: 0 };
    },
  };
  const twinSlash2 = {
    ...base, duration: base.duration * SPEED, equip: 'twinSword', trailL: true,
    fn(u, P, fx) {
      const Q = mirrorPose(P);
      const f = {};
      base.fn(u, Q, f);
      windUp(Q, u);
      Object.assign(P, mirrorPose(Q));
      for (const k in f) if (k !== 'oneHand') fx[k] = f[k];
      f.oneHand = lead(u, f.oneHand);
      if (f.oneHand) fx.oneHandL = mirrorAim(f.oneHand); // 왼손으로 쥐고 휘두른다 (equipment.js oneHandGrip 'L')
      fx.oneHand = rest(u);
      fx.shoulderIn = { R: 0, L: 1 };
    },
  };
  // 기본 공격 3타: 2타 뒤에 두 손목을 가슴 앞에서 엇갈려 칼을 X 자로 세워 들었다가, 엇갈림을 풀며 두 칼을 대각선으로 양옆 아래까지 베어 낸다
  // 오른칼이 먼저, 왼칼이 바로 뒤 (두 번 맞힘: X3_HITS). 다음은 다시 1타
  const X3_HIT = 0.46;
  // 오른손은 목검 2타의 대각선 베기를 그대로 탄다: 왼쪽 위(엇갈려 든 자리)에서 오른쪽 아래로. 왼손은 좌우로 뒤집어 같은 대각선을 반대로
  // 3타 u → 목검 2타 u: 0.3 까지 엇갈려 들고, 0.36 까지 버티고, 0.36~0.6 에 2타 0.3~0.6 을 (2타 맞히는 0.43 이 3타 0.46)
  const X3_BACK = 0.035; // 엇갈린 동안 왼손을 조금 뒤로 (두 주먹이 부딪치지 않게)
  const X3_LAG = 0.06; // 왼칼이 이만큼 늦게 따라 벤다 (오른칼 · 왼칼 두 번 맞힘)
  const X3_HITS = [X3_HIT, X3_HIT + X3_LAG];
  const x3Aim = (u, from = ready()) => {
    if (u < 0.3) return blendAim(from, s2Aim(0.3), ease(u / 0.3));
    if (u < 0.36) return s2Aim(0.3);
    if (u < 0.6) return s2Aim(0.3 + (u - 0.36) / 0.24 * 0.3);
    return x3End(); // 벤 끝에서 버틴다: 1타가 여기서 시작한다 (다시 들어 올리면 1타로 넘어갈 때 손이 휙 돈다)
  };
  const twinSlash3 = {
    duration: 0.6, hitAt: X3_HITS, equip: 'twinSword', rate: 36, trail: [0.38, 0.58],
    fn(u, P, fx) {
      xArms(fx, u, swung()); // 왼손은 2타에서 휘두른 끝 자리에서 출발
      crouch(P, kf(u, [0, 0.1], [0.3, 0.05], [0.36, 0.1], [X3_HIT, 0.6, 'in'], [0.8, 0.5], [1, 0])); // 들 때 펴졌다가 풀며 낮게
      wideStance(P, kf(u, [0, 0.3], [0.3, 0.8], [0.85, 1], [1, 0]));
      P['spine.rx'] += kf(u, [0, 0], [0.3, -0.2], [X3_HIT, 0.4, 'in'], [0.8, 0.3], [1, 0]); // 젖혔다가 숙이며 내리벤다
      P['head.rx'] = kf(u, [0, 0], [0.3, 0.12], [X3_HIT, -0.25], [1, 0]);
    },
  };
  // X 자 베기 두 팔: xu 는 3타 진행도 (0.3 엇갈려 듦 · 0.46 맞힘 · 0.6 벤 끝). fromL: 왼손이 출발하는 자리 (오른손 기준)
  // lift: 엇갈려 든 X 를 이만큼 더 높이 (m, 몸 기준) · low: 벤 끝을 이만큼 더 아래로 → 동작마다 크기를 다르게
  function xArms(fx, xu, fromL = ready(), lift = 0, low = 0) {
    const up = (a, xu) => { const y = lift * kf(xu, [0, 0], [0.3, 1], [0.36, 1], [X3_HIT, 0]) + low * kf(xu, [0.4, 0], [0.6, 1]); return y ? { ...a, arm: [a.arm[0], a.arm[1] + y, a.arm[2]] } : a; };
    fx.oneHand = up(x3Aim(xu), xu);
    const xl = Math.max(0, xu - X3_LAG);
    const L = mirrorAim(up(x3Aim(xl, fromL), xl));
    const back = X3_BACK * kf(xu, [0, 0], [0.3, 1], [0.38, 1], [0.46, 0]); // 엇갈린 동안만
    fx.oneHandL = { ...L, arm: [L.arm[0], L.arm[1], L.arm[2] - back] };
    fx.shoulderIn = kf(xu, [0, 0], [0.36, 0], [X3_HIT, 1], [0.8, 1], [1, 0]); // 들 때는 끄고(몸통에 묻히지 않게) 벨 때는 당긴다 (손이 몸 앞을 지나게)
  }
  // 점프·더블 점프·대시 공격: 몸(뛰기·공중제비·뛰어들기·다리)은 목검 것을 그대로 두고, 두 칼만 X 자로 엇갈려 들었다가 벤다
  // 목검의 가로 베기 허리 감기(ry)는 뺀다 (X 자는 정면으로 내리벤다). 맞히는 때는 목검 것과 같다 (main.js HIT_DELAY 그대로)
  // xu(def, u, sec, sec0): 그 동작의 시간을 X 자 진행도로 (null 이면 아직 휘두르지 않음 · 끝났으면 칼을 놓아 들고 다니는 자세로)
  // lean: 맞힐 때 더 숙이는 정도 · lift/low: xArms 크기
  // hits: 두 번 맞히는 때 (그 동작의 hitAt 또는 hitAfter 자리에 들어간다)
  const xMove = (name, xu, { lift, low, lean }, hits) => {
    const base = ACTIONS[name];
    return {
      ...base, equip: 'twinSword', ...hits,
      fn(u, P, fx, sec, sec0) {
        base.fn(u, P, fx, sec, sec0);
        const x = xu(u, sec, sec0);
        if (x == null) return;
        for (const k of ['pelvis.ry', 'spine.ry', 'spine.rz', 'head.ry']) P[k] = 0;
        fx.oneHand = fx.oneHandL = null;
        if (x > 1) return;
        xArms(fx, Math.min(x, 0.8), ready(), lift, low);
        P['spine.rx'] = (P['spine.rx'] ?? 0) + kf(x, [0, 0], [0.3, -0.15], [X3_HIT, lean, 'in'], [0.8, lean * 0.8], [1, 0]);
        P['head.rx'] = (P['head.rx'] ?? 0) - 0.5 * kf(x, [0, 0], [0.3, -0.15], [X3_HIT, lean, 'in'], [0.8, lean * 0.8], [1, 0]);
      },
    };
  };
  // 대시: 달려 들며 가슴 앞에서 엇갈렸다가 허리 앞으로 벤다 (작게 · 깊게 숙여 몸을 싣는다). 목검처럼 0.48 에 맞힘
  const twinDash = xMove('swordDash', (u) => (u > 0.9 ? 2 : u * X3_HIT / 0.48), { lift: 0, low: -0.02, lean: 0.3 }, { hitAt: [0.48, 0.48 + X3_LAG * 0.48 / X3_HIT] });
  // 점프: 공중에서 머리 위로 높이 엇갈렸다가 크게 벤다 (공중이라 덜 숙인다). 누른 뒤 0.19초에 맞힘
  const twinAir = xMove('swordAir', (u, sec, sec0) => { const v = (sec - (sec0 || 0.15)) / 0.38; return v < 0 ? null : v > 1.3 ? 2 : v * X3_HIT / 0.5; }, { lift: 0.06, low: 0, lean: 0.15 }, { hitAfter: [0.19, 0.19 + X3_LAG * 0.38 * 0.5 / X3_HIT] });
  // 더블 점프: 공중제비를 돌며 머리 위로 가장 높이 엇갈렸다가, 착지하며 가장 크게 · 낮게 내리벤다 (몸은 목검 내려베기처럼 깊이 숙인다)
  const SLAM_F = 0.85, SLAM_TL = 0.74 * SLAM_F, SLAM_HIT = SLAM_TL + 0.02;
  const twinSlam = xMove('swordSlam', (u, sec, sec0) => {
    const s0 = sec0 || 0.2;
    if (sec < s0) return null;
    if (sec > SLAM_TL + 0.6) return 2;
    return sec < SLAM_HIT ? X3_HIT * (sec - s0) / (SLAM_HIT - s0) : X3_HIT + (sec - SLAM_HIT) / 0.6;
  }, { lift: 0.09, low: -0.05, lean: 0.1 }, { hitAt: [SLAM_HIT / 1.15, (SLAM_HIT + X3_LAG * 0.6) / 1.15] });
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
  return { twinSlash1, twinSlash2, twinSlash3, twinStrike, twinWhirl, twinAir, twinSlam, twinDash };
}
