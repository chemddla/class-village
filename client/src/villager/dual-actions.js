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

// 돌진베기 때(초): cross 두 칼을 X 자로 다 든 때 · move 앞으로 내달리는 동안 (main.js) · cut 오른칼이 다 벤 때 (= 다 달린 때)
export const TWIN_RUSH = { cross: 0.1, move: [0.08, 0.4], cut: 0.4 };
// 연속 베기 때(초): hits 여덟 번 맞히는 때 · spin 비스듬히 한 바퀴 도는 동안 (5·6타: 오른칼 · 왼칼이 앞을 지나는 때) · move 조금씩 나아가는 동안 (main.js) · hop 돌며 살짝 떠오르는 높이(m)
export const TWIN_FLURRY = { dur: 1.7, hits: [0.16, 0.29, 0.42, 0.55, 0.75, 0.87, 1.17, 1.22], spin: [0.63, 0.99], move: [0.06, 0.75], hop: 0.18 };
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
  const HIGH_ARM = [-0.13, 0.09, 0.1]; // 어깨에서 주먹까지 (몸 기준): 머리 옆 높이, 어깨보다 앞 (뒤로 두면 팔이 머리 뒤로 넘어가 보인다)
  // 젖힐 때 허리를 더 감는다 (목검 1타의 감기는 앞 타에서 이어지며 늦게 따라와 거의 안 보인다). 내리베기 전에는 원래대로
  // 허리 비틀기는 목검보다 작게 (TWIST_K): 목검 1타 비틀기에 젖히기까지 더하면 허리가 오른쪽으로 90° 가까이 돌았다가 벨 때 한 번에 풀려,
  // 칼을 들고 기다리는 반대쪽 어깨가 몸 가운데까지 앞으로 쑥 나왔다가 뒤로 빠졌다 (짧은 칼을 빠르게 번갈아 휘두르는 쌍검에는 지나쳤다)
  const TWIST_K = 0.55;
  const windUp = (P, u) => {
    for (const k of ['spine.ry', 'pelvis.ry', 'head.ry']) if (P[k] != null) P[k] *= TWIST_K;
    const e = kf(u, [0, 0], [0.22, -0.2], [0.38, 0, 'in']); // 내리베기 전에 다 푼다: 늦게 풀면 몸이 따라오느라 베는 순간에도 오른 어깨가 뒤에 남아 손이 등 쪽으로 넘어간다
    P['spine.ry'] = (P['spine.ry'] ?? 0) + e * 0.6;
    P['pelvis.ry'] = (P['pelvis.ry'] ?? 0) + e * 0.4;
    P['head.ry'] = (P['head.ry'] ?? 0) - e * 0.75;
  };
  // 칼끝은 어깨 너머 바깥 뒤로 눕혀 든다: 위로 곧게 세우면 칼이 위로 뻗은 아래팔과 나란해져 손목이 80° 가까이 꺾였고,
  // 뒤로만 눕히면([-0.35, 0.55, -0.75]) 칼이 큰 단발머리 뒤쪽을 지났다 (머리·얼굴 실제 크기로 재어 1·2타마다 2~3장면)
  const HIGH_DIR = [-0.85, 0.4, -0.35]; // 바깥으로 눕혀 든다: 벨 때 대각선으로 비스듬히 베도록 (위로 세우면 거의 세로로 내리찍었다)
  const mix = (a, b, w) => a.map((x, n) => x + (b[n] - x) * w);
  const ease = (w) => w * w * (3 - 2 * w);
  // 주먹을 몸 앞으로: 목검 1타 벤 끝은 주먹 자리가 몸 앞을 가로지른 채 어깨 줄(z≈0)이라 몸통 속에 들어가, 팔 밀어내기(collision.js)가 팔을 앞·뒤로 번갈아 밀어
  // 팔이 등 뒤로 한 장면씩 튀었다(끊김). 주먹이 몸 앞을 가로지를 때만(x: 오른손 기준) z 를 FORE 아래로 못 내려가게 부드럽게 막는다 (옆으로 내린 손은 그대로)
  // 오른손 기준 값에 쓴다 (왼손은 mirrorAim 하기 전에)
  const FORE = 0.11;
  const fore = (a, span = 0.08) => { // span: 막기를 서서히 푸는 너비 (X 자 왼손처럼 빨리 지나가면 넓게 · 좁으면 한두 장면 만에 풀려 주먹이 뒤로 휙 빠졌다)
    if (!a?.arm) return a;
    const [x, y, z] = a.arm, k = 0.04;
    const w = ease(Math.min(1, Math.max(0, (x + 0.1) / span))); // 어깨 바로 앞(x -0.1)부터 몸 가운데 쪽(-0.02)으로 갈수록
    const zf = (z + FORE + Math.sqrt((z - FORE) ** 2 + k * k)) / 2;
    return { ...a, arm: [x, y, z + (zf - z) * w] };
  };
  // 겨눔 두 개를 섞는다: 주먹 자리·칼 방향뿐 아니라 팔꿈치 방향(pole)·손목·비틀기까지 (빼먹으면 넘어가는 순간 손이 휙 돈다)
  // 한쪽에만 있는 값도 섞는다 (tilt 는 없으면 0): b 에 없다고 버리면 동작이 바뀌는 순간 칼 기울기가 한 번에 바뀌어 손이 휙 돈다
  const AIM_ZERO = { tilt: 0 };
  // 주먹 자리(arm)는 팔꿈치 굽힘 각으로 섞는다: 곧게 뻗은 팔(3타 끝)에서 접힌 자리로 곧장 섞으면, 다 뻗은 근처에서는 거리가 조금만 줄어도
  // 팔꿈치가 확 굽어 두세 장면 만에 꺾여 보였다. 팔을 같은 길이 두 마디로 보고(REACH: 어깨 → 쥔 자리 최대 거리) 굽힘 각을 고르게 바꾼다
  const REACH = 0.22;
  const bendOf = (v) => 2 * Math.acos(Math.min(1, Math.hypot(...v) / REACH));
  // REACH 보다 긴 팔(다 뻗은 휘두른 끝)은 넘는 길이를 따로 섞는다: 굽힘 각으로만 섞으면 REACH 로 잘려, 섞기 시작하는 장면에 손이 한 번에 당겨졌다 (2타 → 3타 왼손)
  const over = (v) => Math.max(0, Math.hypot(...v) - REACH);
  // 팔 길이만 섞기 (굽힘 각으로 고르게: 곧게 펴지는 끝 무렵 팔꿈치가 한꺼번에 펴지지 않게)
  const mixLen = (lx, ly, w) => { const b = (l) => 2 * Math.acos(Math.min(1, l / REACH)), o = (l) => Math.max(0, l - REACH); return REACH * Math.cos((b(lx) + (b(ly) - b(lx)) * w) / 2) + o(lx) + (o(ly) - o(lx)) * w; };
  const mixArm = (x, y, w) => { const d = mix(x, y, w), l = Math.hypot(...d); if (l < 1e-6) return d; const r = REACH * Math.cos((bendOf(x) + (bendOf(y) - bendOf(x)) * w) / 2) + over(x) + (over(y) - over(x)) * w; return d.map((c) => c / l * r); };
  // 칼·팔꿈치 방향(dir · pole)은 각도로 고르게 돌린다: 곧장 섞으면 방향이 크게 바뀔 때 가운데에서 한꺼번에 휙 돈다
  const slerpArr = (x, y, w) => { const lx = Math.hypot(...x), ly = Math.hypot(...y); const a = x.map((c) => c / lx), b = y.map((c) => c / ly); const th = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))); if (th < 1e-3 || th > 3.1) return mix(x, y, w); const ka = Math.sin((1 - w) * th) / Math.sin(th), kb = Math.sin(w * th) / Math.sin(th); return a.map((c, n) => c * ka + b[n] * kb); };
  const blendAim = (a, b, w) => { const o = { ...a, ...b }; for (const k in o) { const x = a[k] ?? AIM_ZERO[k], y = b[k] ?? AIM_ZERO[k]; if (k === 'arm' && x && y) o[k] = mixArm(x, y, w); else if ((k === 'dir' || k === 'pole') && x && y) o[k] = slerpArr(x, y, w); else if (Array.isArray(y) && Array.isArray(x)) o[k] = mix(x, y, w); else if (typeof y === 'number' && typeof x === 'number') o[k] = x + (y - x) * w; } return o; };
  // 3타(X자) 끝 자세 = 1타가 시작하는 자세: 오른손은 목검 2타 0.6 (오른쪽 아래로 벤 끝)
  const S2 = ACTIONS.swordSlash2;
  const s2Aim = (s) => { const f = {}; S2.fn(s, {}, f); return f.oneHand; };
  let x3EndR = null;
  // 벤 끝: 쭉 편 팔을 바깥 아래로 내려 엉덩이 옆 뒤까지 휘둘러 보내고, 칼끝은 바깥 아래로 (목검 2타 0.6 자리는 팔꿈치를 33° 굽힌 채 멈춰
  // 베다 만 것처럼 작아 보였다). 팔꿈치는 목검 2타 끝처럼 뒤 아래로
  // 칼끝은 뒤로 눕히지 않는다: 다음 1타가 이 자세에서 칼을 앞으로 세우며 들어 올려, 뒤를 보던 칼이 한 장면에 80° 넘게 뒤집혔다
  // (칼이 아래로 뻗은 팔과 나란해져도 주먹이 칼 둘레로 휙 돈다)
  const X_END_ARM = [-0.17, -0.15, -0.05]; // 어깨에서 주먹까지: 바깥 옆으로 쭉 펴 엉덩이 옆 조금 뒤까지 휘둘러 보낸다 (X 의 아랫변을 길게)
  const X_END_DIR = [-0.896, -0.443, 0.053]; // 벤 끝 칼끝: 바깥으로 비스듬히 눕혀 (아래로 세우면 땅을 베고, 앞으로만 두면 X 가 짧았다)
  const x3End = () => (x3EndR ??= { ...s2Aim(0.6), arm: X_END_ARM, dir: X_END_DIR });
  const LIFT_MID = [-0.1, -0.02, 0.2]; // 3타 끝에서 들어 올릴 때 주먹이 지나는 쪽: 어깨 앞
  const RISE = [[-0.3, -0.2, 0.9], [-0.2, 0.5, 0.8], [-0.3, 0.9, 0.2]]; // 앞 아래 → 앞 → 앞 위 → 위
  const path = (pts, w) => { w = Math.min(1, Math.max(0, w)); const n = pts.length - 1, i = Math.min(n - 1, Math.floor(w * n)); return mix(pts[i], pts[i + 1], ease(w * n - i)); };
  const lead = (u, aim, start = null) => {
    const r = ready();
    // 다른 자리에서 시작하면 먼저 준비 자세 쪽으로 가며 든다 (칼 방향을 곧장 HIGH 로 섞으면 중간에 칼이 한 번 뒤집힌다)
    // 칼끝은 RISE 길을 따라 앞으로 눕혔다가 세워 올린다: 곧장 섞으면 칼이 팔과 한 줄이 되는 순간 주먹이 칼 둘레로 휙 뒤집힌다 (프레임마다 재 보고 고른 길)
    // 0.22 동안: 0.08 이면 3타 끝에 곧게 내린 팔이 두세 장면 만에 가슴 앞으로 접혀 팔꿈치가 꺾여 보였다
    // 다른 자리(3타 끝)에서 시작하면 그 자리에서 곧장 머리 옆(HIGH)까지 한 번에 고르게 든다: 준비 자세로 가는 섞기와 HIGH 로 가는 섞기를 겹치면
    // 처음엔 거의 안 움직이다가 가운데에서 한꺼번에 따라잡아, 곧게 내린 팔꿈치가 두세 장면 만에 50° 넘게 접혔다
    // 주먹 자리는 어깨 둘레로 앞을 지나 돌린다: 뒤 아래(3타 끝)와 머리 옆 앞(HIGH)은 거의 반대 방향이라 곧장 섞으면 가운데에서 어깨 가까이로 빨려 들었다가
    // 한두 장면 만에 위로 휙 넘어갔다 (팔꿈치 굽힘은 그대로 고르게)
    if (start && u < READY_U) { const w = ease(u / READY_U), l = Math.hypot(...mixArm(start.arm, HIGH_ARM, w)), d = slerpArr(slerpArr(start.arm, LIFT_MID, w), slerpArr(LIFT_MID, HIGH_ARM, w), w), ld = Math.hypot(...d);
      return { ...blendAim(start, r, w), arm: d.map((c) => c / ld * l), dir: path([start.dir, ...RISE, r.dir, HIGH_DIR], w), pole: slerpArr(start.pole, r.pole, w), fixPole: true }; } // 칼끝은 준비 자세(바깥 위)를 거쳐 뒤로 눕힌다: 곧장 HIGH 로 가면 칼이 머리를 지난다
    const from = r;
    if (u < READY_U) { const w = ease(u / READY_U); return { ...blendAim(from, r, w), arm: mixArm(from.arm, HIGH_ARM, w), dir: mix(from.dir, HIGH_DIR, w), pole: mix(start ? start.pole : OUT_POLE, r.pole, w), fixPole: true }; } // 팔꿈치는 쉬던 방향(바깥)에서 휘두를 방향으로
    if (!aim || u >= DOWN_U) return aim;
    const w = (u - READY_U) / (DOWN_U - READY_U);
    return { ...blendAim(r, aim, w), arm: mixArm(HIGH_ARM, aim.arm, w), dir: mix(HIGH_DIR, aim.dir, w) };
  };
  // 쉬는 손: 앞 타에서 휘두른 끝 자리(몸 앞 아래)에서 출발해 다음 차례 전까지 준비 자세로 천천히 올라온다 (처음부터 중간에 들려 있지 않게)
  let swungR = null;
  let swungRawR = null;
  const swungRaw = () => { if (!swungRawR) { const f = {}; base.fn(W1, {}, f); swungRawR = deep(f.oneHand); } return swungRawR; }; // 벤 끝 (warp: 다음 타로 넘어갈 때까지 버티는 자세) · fore 를 거치기 전 (xArms 가 fore 를 다시 거치므로 3타는 이것에서 출발)
  const swung = () => (swungR ??= fore(swungRaw())); // 휘두른 손이 다음 타로 넘어갈 때 실제로 있는 자리 (warp · fore 를 거친)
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

  // 1·2타 내리베기: 몸(허리·다리)은 목검 1타 W0~W1(든 자리 → 휘두른 끝 키)을 실제 W0~W2 동안 돌리고, 칼 든 팔은 따로 깔끔한 길로 벤다
  // W1: 목검 1타의 휘두른 끝 키(0.64, 베기 면 -22°)까지. 0.5(맞히는 자리 바로 뒤)에서 멈추면 베다가 중간에 끊긴 것처럼 보였다
  const W0 = READY_U, W1 = 0.64, W2 = 0.63;
  const leadB = (b) => { const f = {}; base.fn(b, {}, f); return lead(b, f.oneHand); };
  // 베는 팔의 길: 머리 옆에 든 자리(HIGH) → 휘두른 끝(목검 0.64 자리)을 한 번에, 주먹과 칼이 같은 빠르기(가운데가 가장 빠름)로 함께 간다.
  // 목검 길을 그대로 타면 가운데 키가 칼이 얼굴 앞을 스치지 않게 주먹·칼을 바깥으로 돌려 놓아 길이 흐물거렸고,
  // 주먹이 먼저 다 내려온 뒤 칼만 벤 끝에서 한 번에 휙 꺾여 끊겨 보였다.
  // 칼 방향은 머리 위(SLASH_TOP)를 지나 앞 아래로 돈다: 든 방향(어깨 너머 뒤)과 벤 끝(앞 아래)이 거의 반대라 곧장 돌리면 어디로 돌지 정해지지 않는다
  // 주먹은 몸 앞으로 살짝 부풀려(SLASH_BULGE) 가슴을 스치지 않게 둥글게 지난다
  const SLASH_TOP = [-0.55, 0.55, 0.65]; // 가운데에서 칼이 바깥 앞 위로 비스듬히 지난다 (머리 위로 세우면 베는 면이 세로가 된다)
  // 벤 끝을 더 깊이: 목검 1타 0.64 자리는 칼끝이 거의 앞(아래로 25°)이고 주먹이 배 앞에 멈춰, 베다가 아쉽게 끊긴 것처럼 보였다.
  // 주먹을 반대쪽 허벅지 앞까지 내리고 칼끝을 앞 아래(55°)로 내려 끝까지 벤다 (오른손 기준)
  const DEEP_ARM = [0.1, -0.24, 0.1];
  const DEEP_DIR = [0.6, -0.65, 0.45];
  const deep = (a) => (a ? { ...a, arm: DEEP_ARM, dir: DEEP_DIR } : a);
  const SLASH_BULGE = 0.05;
  let slashEnds = null;
  const slashAim = (t) => {
    slashEnds ??= [{ ...ready(), arm: HIGH_ARM, dir: HIGH_DIR }, deep(leadB(W1))];
    const [S, E] = slashEnds;
    const e = ease(clamp01(t));
    const o = blendAim(S, E, e);
    const d = slerpArr(slerpArr(S.dir, SLASH_TOP, e), slerpArr(SLASH_TOP, E.dir, e), e);
    // 주먹 자리는 어깨 둘레를 고른 각도로 돈다 (방향은 slerp, 길이는 곧게): 두 자리를 곧장 섞으면 가운데에서 어깨 가까이를 지나
    // 방향이 한꺼번에 바뀌어, 주먹이 한 장면에 27cm 휙 내려왔다
    const l = mixLen(Math.hypot(...S.arm), Math.hypot(...E.arm), e);
    const ad = slerpArr(S.arm, E.arm, e), la = Math.hypot(...ad);
    const k = SLASH_BULGE * Math.sin(Math.PI * e);
    return { ...o, dir: d, arm: [ad[0] / la * l, ad[1] / la * l, ad[2] / la * l + k], fixPole: true };
  };
  // 그 타의 진행도 u → 목검 진행도 (몸 자세용) · 베는 동안이면 팔은 slashAim
  const slashT = (u) => (u > W0 && u < W2 ? (u - W0) / (W2 - W0) : null);
  // 벤 끝(W2~)은 깊이 벤 자리에서 버티다가, 이어 누르지 않으면 NEXT_U 뒤 목검 손 놓기 길로 서서히 넘긴다
  const swingAim = (u, a) => { const t = slashT(u); if (t != null) return slashAim(t); if (u >= W2 && a) return blendAim(deep(a), a, ease(clamp01((u - NEXT_U) / (1 - NEXT_U)))); return a; };
  // 벤 끝(W2)부터 다음 타로 넘어가는 때(NEXT_U)까지는 벤 끝 자세에서 버틴다: 목검 1타를 이어 돌리면 그사이 손을 놓기 시작해(RELEASE)
  // 휘두른 팔이 평소 자세 쪽으로 한 장면에 20~30°씩 움직였다가, 다음 타가 벤 끝 자세에서 다시 시작하느라 도로 멈춰 끊겼다.
  // 이어 누르지 않으면 NEXT_U 뒤에 남은 목검 길(손 놓기)을 돌린다 (동작 재생기가 끝자락을 평소 자세로 섞는다)
  const NEXT_U = 0.8; // main.js COMBO_AT 0.307초 ÷ 0.384초
  // 몸 싣기: 목검 1타 몸만으로는 거의 꼿꼿이 선 채 팔만 휘둘러 어색했다. 내리칠 때 무릎을 굽혀 낮추고 상체를 앞으로 실었다가
  // 다음 타로 넘어가는 때(NEXT_U)에는 원래대로 (1타 ↔ 2타가 번갈아 이어져도 넘어가는 순간 몸이 튀지 않게 양끝은 0)
  const PUNCH = (u) => kf(u, [0, 0], [W0, -0.15], [W0 + (W2 - W0) * 0.55, 1, 'in'], [W2 + 0.04, 0.9], [NEXT_U, 0]);
  const TURN = (u) => kf(u, [0, 0], [W0, 0], [W0 + (W2 - W0) * 0.6, 0.85], [W2, 1], [NEXT_U, 0]);
  const punch = (P, u) => {
    const k = PUNCH(u);
    // 무릎 굽히기는 목검 몸 위에 더한다 (crouch 는 값을 덮어써 목검 자세를 지운다). 젖힐 때(음수)는 낮추지 않는다
    const e = 0.22 * Math.max(0, k), c0 = ((P['kneeR.rx'] ?? 0) + (P['kneeL.rx'] ?? 0)) / 2.4;
    const drop = (c) => 0.1 * Math.cos(0.7 * c) + 0.1 * Math.cos(0.5 * c);
    for (const sd of ['R', 'L']) {
      P[`hip${sd}.rx`] = (P[`hip${sd}.rx`] ?? 0) - 0.7 * e;
      P[`knee${sd}.rx`] = (P[`knee${sd}.rx`] ?? 0) + 1.2 * e;
      P[`foot${sd}.rx`] = (P[`foot${sd}.rx`] ?? 0) - 0.5 * e;
    }
    P['pelvis.py'] = (P['pelvis.py'] ?? 0) + drop(c0 + e) - drop(c0); // 굽힌 만큼 낮춰 발이 땅에 붙게
    P['spine.rx'] = (P['spine.rx'] ?? 0) + 0.14 * k + 0.2 * e;
    P['head.rx'] = (P['head.rx'] ?? 0) - 0.07 * k; // 숙여도 눈은 앞을
    // 몸 틀기: 내리베는 쪽으로 허리·어깨를 돌려 칼을 따라 보낸다 (팔만 몸 앞을 가로질러 반대쪽 허벅지까지 가면 어깨가 뒤에 남아 팔이 꺾여 보였다).
    // 머리는 반대로 돌려 눈은 앞을. 다음 타로 넘어가는 때(NEXT_U)에는 0 (1↔2타가 번갈아 이어져도 넘어가는 순간 몸이 튀지 않게)
    const t = TURN(u);
    P['spine.ry'] = (P['spine.ry'] ?? 0) + 0.32 * t;
    P['pelvis.ry'] = (P['pelvis.ry'] ?? 0) + 0.18 * t;
    P['head.ry'] = (P['head.ry'] ?? 0) - 0.38 * t;
  };
  const warp = (u) => (u <= W0 ? u : u < W2 ? W0 + (W1 - W0) * ease((u - W0) / (W2 - W0)) : u < NEXT_U ? W1 : W1 + (u - NEXT_U) * ((1 - W1) / (1 - NEXT_U)));
  const twinSlash1 = {
    ...base, duration: base.duration * SPEED, equip: 'twinSword', blendPrev: ['twinSlash3', 'twinDash', 'twinSlam', 'twinFlurry'], armLink: { twinFlurry: 0.15 }, // 대시·더블 점프 X자 끝에서도 이어진다 (main.js twinChain)
    fn(u, P, fx) {
      base.fn(warp(u), P, fx);
      windUp(P, u);
      punch(P, u);
      fx.oneHand = fore(swingAim(u, lead(warp(u), fx.oneHand, x3End()))); // 3타 끝(또는 가만히 선 자세)의 낮은 자리에서 들어 올린다
      fx.oneHandL = mirrorAim(rest(u, x3End(), RISE));
      // 어깨 당기기: 쉬는 팔은 끈다 (늘 앞·위에 있어 당기면 연타 내내 몸통에 묻힌다).
      // 휘두르는 팔은 목검 1타처럼 당긴다 (끄면 휘두른 손이 몸 앞을 지나지 못하고 어깨 뒤로 넘어간다)
      fx.shoulderIn = { R: 1, L: 0 };
    },
  };
  const twinSlash2 = {
    ...base, duration: base.duration * SPEED, equip: 'twinSword', trailL: true, blendPrev: 'twinSlash1',
    fn(u, P, fx) {
      const Q = mirrorPose(P);
      const f = {};
      base.fn(warp(u), Q, f);
      windUp(Q, u);
      punch(Q, u);
      Object.assign(P, mirrorPose(Q));
      for (const k in f) if (k !== 'oneHand') fx[k] = f[k];
      f.oneHand = swingAim(u, lead(warp(u), f.oneHand));
      if (f.oneHand) fx.oneHandL = mirrorAim(fore(f.oneHand)); // 왼손으로 쥐고 휘두른다 (equipment.js oneHandGrip 'L') // 왼손으로 쥐고 휘두른다 (equipment.js oneHandGrip 'L')
      fx.oneHand = rest(u);
      fx.shoulderIn = { R: 0, L: 1 };
    },
  };
  // 기본 공격 3타: 2타 뒤에 두 손목을 가슴 앞에서 엇갈려 칼을 X 자로 세워 들었다가, 엇갈림을 풀며 두 칼을 대각선으로 양옆 아래까지 베어 낸다
  // 오른칼이 먼저, 왼칼이 바로 뒤 (두 번 맞힘: X3_HITS). 다음은 다시 1타
  const X3_HIT = 0.46;
  // 오른손은 목검 2타의 대각선 베기를 그대로 탄다: 왼쪽 위(엇갈려 든 자리)에서 오른쪽 아래로. 왼손은 좌우로 뒤집어 같은 대각선을 반대로
  // 3타 u: 0.33 까지 엇갈려 들고, 곧장 0.33~0.59 에 2타 0.3~0.6 을 벤다
  const X3_BACK = 0.035; // 엇갈린 동안 왼손을 조금 뒤로 (두 주먹이 부딪치지 않게)
  const X3_LAG = 0.06; // 왼칼이 이만큼 늦게 따라 벤다 (오른칼 · 왼칼 두 번 맞힘)
  const X3_HITS = [X3_HIT, X3_HIT + X3_LAG];
  const X_OPEN = 0.022; // X 자 동안 어깨를 뒤로 빼는 거리 (m)
  // 베는 동안(X0~X1)은 목검 2타 0.3~0.6 을 빠르기 고르기로: 가운데(맞히는 때 X3_HIT)가 가장 빠르고 서서히 멈춘다
  const X0 = 0.33, X1 = 2 * X3_HIT - X0;
  const X_BULGE = 0.16; // 베는 동안 주먹을 몸 앞으로 내미는 거리 (가운데에서 가장 크게)
  const X_MID = [0.25, 0.05, 1]; // 베는 가운데: 칼끝이 앞을 지나 거의 수평 (든 쪽 반대편 → 앞 → 바깥 아래로 쓸어 내려 납작한 X 를 그린다)
  const X3_FWD = 0.7;
  // X 자 베기 빠르기: 처음부터 치고 나가 서서히 멈춘다. 고르게 빨라지면(ease) 엇갈린 X 를 든 채 네댓 장면 천천히 벌어지다가
  // 마지막 세 장면에 휙 베어, 든 자리에서 한 번 멈췄다 가는 것처럼 끊겨 보였다
  const xEase = (w) => { w = clamp01(w); return 0.65 * ease(w) + 0.35 * (1 - (1 - w) ** 2); }; // 뒤로 젖혀 모은 자리에서 출발이 너무 세면 첫 장면에 팔꿈치가 휙 튀었다
  // 엇갈려 든 자세: 팔꿈치를 바깥으로 굽혀 두 팔을 대각선 위로 들고(주먹은 얼굴 양옆 앞), 두 칼은 머리 앞 위에서 크게 엇갈린다.
  // 이렇게 굽혀 두었다가 베면서 쭉 펴 힘 있게 보인다. 오른손 기준 값 (x+ 가 반대쪽)
  // 머리가 크고 팔이 짧아, 주먹을 얼굴 앞에 모으면 X 가 작고 어색했고, 옆·뒤로 보내거나 칼을 안쪽으로 세우면 칼이 머리를 지났다 (여러 값을 재 보고 고름)
  const X_CROSS_ARM = [0.8, 0.35, 0.22]; // 어깨→주먹 방향: 주먹을 반대쪽 어깨 앞으로 깊이 당겨 두 손목을 엇갈린다
  const X_CROSS_LEN = 0.085; // 어깨→주먹 거리: 팔꿈치를 깊이 굽혀 주먹을 가슴 가까이 당긴다 (덜 굽히면 두 칼이 앞으로 뻗어 X 로 엇갈리지 않았다). 베며 쭉 펴 크게 벤다
  const X_CROSS_DIR = [0.62, 0.25, -0.75]; // 칼끝: 반대쪽 어깨 너머 뒤로 비스듬히 눕힌다
  const X_CROSS_POLE = [-0.55, -0.3, 0.75]; // 팔꿈치: 앞 (팔꿈치가 앞으로 나와야 아래팔이 뒤로 누워 칼이 손목을 꺾지 않고 뒤로 넘어간다)
  let xCrossR = null;
  const xCross = () => { if (!xCrossR) { const n = Math.hypot(...X_CROSS_ARM); xCrossR = { ...s2Aim(0.3), arm: X_CROSS_ARM.map((c) => c / n * X_CROSS_LEN), dir: X_CROSS_DIR, pole: X_CROSS_POLE }; } return xCrossR; };
  const X_SHRUG = 0.01; // 엇갈려 든 동안 두 어깨를 올리는 높이 (m)
  const X3_UP = [-0.35, 0.9, 0.3]; // 왼칼(오른손 기준 값): 엇갈려 들 때 칼끝을 앞 위로 세우며 돈다
  const x3Aim = (u, from = ready(), bump = [0, 0, X3_FWD]) => {
    // 엇갈려 드는 동안 칼끝을 앞으로 내밀며 돈다: 쉬던 칼(바깥 위 뒤)에서 X 자(반대쪽 위)로 곧장 돌리면 가운데에서 칼이 위·뒤로 서
    // 몸 가운데로 온 주먹 위로 머리를 뚫고 지나갔다
    // 엇갈린 자리에서 버티지 않고 곧장 벤다: 0.3 에 다 든 뒤 X0 까지 버티면 느려지는 끝·버팀·느린 출발이 겹쳐 손이 네댓 장면 멈춰 끊겨 보였다
    // bump: 가는 동안 칼끝을 이쪽으로 내민다. 오른칼(쉬던 바깥 위 뒤 → 반대쪽 위)은 앞으로 (위·뒤로 서면 머리를 뚫는다),
    // 왼칼(2타에서 벤 앞 아래 → 반대쪽 위)은 앞 위로 (앞으로만 내밀면 칼이 가슴 앞을 옆으로 눕혀 휘돌다가 위로 섰다)
    // 주먹 자리는 어깨 둘레로 고르게 돌린다 (길이는 굽힘 각으로): 아래로 벤 왼손(앞 아래)과 대각선 위로 든 자리는 방향이 크게 달라
    // 곧장 섞으면 가운데에서 어깨 가까이를 지나며 한 장면에 팔이 60° 가까이 휙 돌았다
    if (u < X0) { const w = ease(u / X0), X = xCross(), o = blendAim(from, X, w); const f = Math.sin(Math.PI * w); const l = Math.hypot(...o.arm), ad = slerpArr(from.arm, X.arm, w), la = Math.hypot(...ad); return { ...o, arm: ad.map((c) => c / la * l), dir: o.dir.map((c, n) => c + bump[n] * f) }; }
    // 팔꿈치 방향은 베는 내내 고르게 돌린다: 목검 2타 길은 벤 끝 무렵(0.51~0.57)에 한꺼번에 바뀌어, 손은 멈추는데 팔꿈치만 한 장면에 5cm 휙 돌았다
    // 베는 동안: 엇갈려 든 자리 → 벤 끝을 어깨 둘레로 고르게 돌며 (1·2타 slashAim 과 같은 방식), 팔꿈치는 내려 베는 내내 고르게 펴 벤 끝에서 다 편다
    // (앞 절반에 다 펴면 엇갈림을 풀자마자 팔이 곧게 뻗어 뻣뻣했다)
    // 칼은 앞(X_MID)을 지나며 돈다: 든 방향(반대쪽 위 뒤)과 벤 끝(바깥 앞 아래)이 거의 반대라 곧장 돌리면 어디로 돌지 정해지지 않는다
    if (u < X1) {
      const w = (u - X0) / (X1 - X0), e = xEase(w), S = xCross(), E = x3End();
      const l = mixLen(Math.hypot(...S.arm), Math.hypot(...E.arm), e);
      const ad = slerpArr(S.arm, E.arm, e), la = Math.hypot(...ad);
      const d = slerpArr(slerpArr(S.dir, X_MID, e), slerpArr(X_MID, E.dir, e), e);
      // 주먹은 몸 앞으로 부풀려 지난다 (X_BULGE): 반대쪽 어깨 앞(엇갈린 자리)에서 같은 쪽 엉덩이 옆(벤 끝)으로 곧장 돌리면 가슴 속을 지나
      // 팔 밀어내기(collision.js)가 주먹을 한 장면에 30cm 뒤로 튕겼다
      const k = X_BULGE * Math.sin(Math.PI * e);
      return { ...blendAim(S, E, e), arm: ad.map((c, n) => c / la * l + (n === 2 ? k : 0)), dir: d, pole: slerpArr(S.pole, E.pole, e) };
    }
    return x3End(); // 벤 끝에서 버틴다: 1타가 여기서 시작한다 (다시 들어 올리면 1타로 넘어갈 때 손이 휙 돈다)
  };
  const X3_LIFT = 0, X3_FWD_LIFT = 0.03; // 가슴 앞 X 라 더 들지 않는다
  const twinSlash3 = {
    duration: 0.6, hitAt: X3_HITS, equip: 'twinSword', rate: 36, blendPrev: 'twinSlash2', trail: [0.38, 0.58], trailLeft: [0.38 + X3_LAG, 0.58 + X3_LAG], // 왼칼은 X3_LAG 만큼 늦게 벤다
    fn(u, P, fx) {
      xArms(fx, u, swungRaw(), X3_LIFT, 0, restEnd(), X3_FWD_LIFT); // X 를 조금 높이 든다: 얼굴 앞에서만 엇갈리면 뒤에서 보는 학생 화면에서는 큰 머리에 가려, 팔이 사라진 채 멈춘 것처럼 보였다 // 왼손은 2타에서 휘두른 끝 자리, 오른손은 2타에서 쉬던 자리에서 출발
      // 어깨를 뒤로 빼 가슴을 편다: 두 팔을 몸 앞에서 엇갈렸다 벨 때 어깨가 앞·안으로 말려 웅크린 채 X 를 그리는 것처럼 보였다
      // (어깨 당기기 shoulderIn 도 X 자에서는 조금만 · 몸 가운데로 당기면 어깨가 더 말린다)
      const open = kf(u, [0, 0], [0.25, 1], [0.7, 1], [1, 0]);
      P['shoulderR.pz'] = P['shoulderL.pz'] = -X_OPEN * open;
      P['shoulderR.py'] = P['shoulderL.py'] = X_SHRUG * kf(u, [0, 0], [X0, 1], [X3_HIT, 0]);
      fx.shoulderIn *= 0.4;
      crouch(P, kf(u, [0, 0.1], [0.3, 0.2], [X0, 0.22], [X3_HIT, 0.55, 'in'], [0.8, 0.42], [1, 0])); // 뒤로 젖혀 웅크렸다가 튀어 나가며 낮게 // 들 때 펴졌다가 풀며 낮게
      wideStance(P, kf(u, [0, 0.3], [0.3, 0.8], [0.85, 1], [1, 0]));
      P['spine.rx'] += kf(u, [0, 0], [0.3, -0.3], [X0, -0.32], [X3_HIT, 0.3, 'in'], [0.8, 0.22], [1, 0]); // 살짝 젖혔다가 숙이며 벤다 (가슴 앞 X 라 크게 젖힐 까닭이 없다)
      P['head.rx'] = kf(u, [0, 0], [0.3, 0.12], [X0, 0.13], [X3_HIT, -0.28], [1, 0]); // 젖힌 만큼 고개는 숙여 눈은 앞을
    },
  };
  // X 자 베기 두 팔: xu 는 3타 진행도 (0.3 엇갈려 듦 · 0.46 맞힘 · 0.6 벤 끝). fromL: 왼손이 출발하는 자리 (오른손 기준)
  // lift: 엇갈려 든 X 를 이만큼 더 높이 (m, 몸 기준) · low: 벤 끝을 이만큼 더 아래로 → 동작마다 크기를 다르게
  // fromR: 오른손이 출발하는 자리. 팔꿈치는 정해 둔 쪽(fixPole)으로: 1·2타와 같은 방식이어야 넘어가는 순간 팔꿈치가 튀지 않는다
  let restEndR = null;
  const restEnd = () => (restEndR ??= rest(NEXT_U)); // 2타가 3타로 넘어가는 때 쉬던 오른손
  // fwd: 든 X 를 이만큼 앞으로도 내민다 (높이 든 만큼 칼이 얼굴 앞을 지나지 않게)
  function xArms(fx, xu, fromL = ready(), lift = 0, low = 0, fromR = ready(), fwd = 0, flat = 0) {
    const up = (a, xu) => { const k = kf(xu, [0, 0], [0.3, 1], [0.36, 1], [X3_HIT, 0]), y = lift * k + low * kf(xu, [0.4, 0], [0.6, 1]), z = fwd * k, f = flat * kf(xu, [X0, 0], [X1, 1]);
      return y || z || f ? { ...a, arm: [a.arm[0], a.arm[1] + y, a.arm[2] + z], dir: f ? [a.dir[0], a.dir[1] + f, a.dir[2]] : a.dir } : a; };
    // 베는 동안 팔 길이(어깨→주먹)는 든 자리 길이에서 벤 끝 길이로 한쪽으로만 바뀌게: 칼 길이 어깨 가까이를 지나고 들어 올린 만큼(lift)도 빠져
    // 길이가 줄었다 늘어, 빠른 점프 X 자에서는 팔꿈치가 두세 장면 만에 굽었다 펴지며 튀었다
    const reach = (a, xu) => {
      if (xu <= X0 || xu >= X1) return a;
      const l0 = Math.hypot(...up(xCross(), X0).arm), l1 = Math.hypot(...up(x3End(), X1).arm);
      const l = mixLen(l0, l1, xEase((xu - X0) / (X1 - X0))), n = Math.hypot(...a.arm); // 베는 내내 고르게 편다 (x3Aim 과 같게)
      return { ...a, arm: a.arm.map((c) => (c / n) * l) };
    };
    fx.oneHand = { ...reach(up(x3Aim(xu, fromR), xu), xu), fixPole: true };
    const xl = Math.max(0, xu - X3_LAG);
    // 뒤로 빼기는 길이 맞추기(reach) 전에: 뒤에 빼면 베는 도중 팔 길이가 벤 끝보다 길어졌다 줄어, 왼 팔꿈치가 끝 무렵 한꺼번에 펴졌다
    const back = X3_BACK * kf(xl, [0, 0], [X0, 1], [X1, 0]);
    const xa = up(x3Aim(xl, fromL, X3_UP), xl);
    const L = mirrorAim(fore(reach({ ...xa, arm: [xa.arm[0], xa.arm[1], xa.arm[2] - back] }, xl), 0.22)); // 엇갈린 동안 뒤로 뺐다가 왼칼이 베는 내내 고르게 푼다 (오른칼 시간으로 짧게 풀면 왼칼이 베기 시작할 때 앞으로 끌려 한두 장면 멈칫했다)
    // 날로 벤다 (3타와 같은 비틀기 · 대시·점프·돌진 X 자도). 눕힌 X(flat)는 칼이 도는 면이 달라 그만큼 더 비튼다 (재어 맞춤)
    const fl = (x) => 1.5 * flat * kf(x, [X0, 0], [X1, 1]);
    fx.oneHandL = { ...L, fixPole: true, spin: -X_SPIN_L(xl) + fl(xl) };
    fx.oneHand = { ...fx.oneHand, spin: X_SPIN_R(xu) - fl(xu) };
    fx.shoulderIn = kf(xu, [0, 0], [0.36, 0], [X3_HIT, 1], [0.8, 1], [1, 0]); // 들 때는 끄고(몸통에 묻히지 않게) 벨 때는 당긴다 (손이 몸 앞을 지나게)
  }
  // 점프·더블 점프·대시 공격: 몸(뛰기·공중제비·뛰어들기·다리)은 목검 것을 그대로 두고, 두 칼만 X 자로 엇갈려 들었다가 벤다
  // 목검의 가로 베기 허리 감기(ry)는 뺀다 (X 자는 정면으로 내리벤다). 맞히는 때는 목검 것과 같다 (main.js HIT_DELAY 그대로)
  // xu(def, u, sec, sec0): 그 동작의 시간을 X 자 진행도로 (null 이면 아직 휘두르지 않음 · 끝났으면 칼을 놓아 들고 다니는 자세로)
  // lean: 맞힐 때 더 숙이는 정도 · lift/low: xArms 크기
  // hits: 두 번 맞히는 때 (그 동작의 hitAt 또는 hitAfter 자리에 들어간다) · blendPrev 도 여기에
  const xMove = (name, xu, { lift, low, lean, flat = 0, fwd = 0 }, hits) => { // flat: 벤 끝 칼끝을 이만큼 들어 X 를 눕힌다 (달리며·내려앉으며 몸이 낮아 칼이 땅에 박혔다)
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
        xArms(fx, Math.min(x, 0.8), ready(), lift, low, ready(), fwd, flat);
        // 왼손은 서서히 쥔다: 목검 동작에는 왼손 겨눔이 없어 놀던 팔이 X 자를 시작하는 장면에 한 번에 붙잡혀 15cm 튀었다 (내려찍기·점프 공격)
        if (fx.oneHandL) fx.oneHandL = { ...fx.oneHandL, w: ease(clamp01(x / 0.12)) };
        fx.trailL = x > 0.38 + X3_LAG && x < 0.58 + X3_LAG; // 왼칼 궤적 (오른칼은 목검 동작의 trail 그대로)
        P['spine.rx'] = (P['spine.rx'] ?? 0) + kf(x, [0, 0], [0.3, -0.15], [X3_HIT, lean, 'in'], [0.8, lean * 0.8], [1, 0]);
        P['head.rx'] = (P['head.rx'] ?? 0) - 0.5 * kf(x, [0, 0], [0.3, -0.15], [X3_HIT, lean, 'in'], [0.8, lean * 0.8], [1, 0]);
      },
    };
  };
  // 대시: 달려 들며 가슴 앞에서 엇갈렸다가 허리 앞으로 벤다 (작게 · 깊게 숙여 몸을 싣는다). 목검처럼 0.48 에 맞힘
  // 끝내기: 두 번째로 맞힌 뒤(u1)부터 0.9 까지 X 자 진행도를 1 까지 마저 채운다. 0.9 에 진행도 0.86 쯤에서 곧장 '끝(2)' 으로 건너뛰면
  // 맞힐 때 더 숙였던 몸(spine.rx)·고개가 한 장면에 툭 펴졌다
  const finish = (f, u1) => (u) => (u > 0.9 ? 2 : u <= u1 ? f(u) : f(u1) + (1 - f(u1)) * (u - u1) / (0.9 - u1));
  const twinDash = xMove('swordDash', finish((u) => u * X3_HIT / 0.48, 0.5 + X3_LAG * 0.48 / X3_HIT), { lift: 0, low: 0.04, lean: 0.3, flat: 0.45 }, { hitAt: [0.48, 0.48 + X3_LAG * 0.48 / X3_HIT] });
  // 점프: 공중에서 머리 위로 높이 엇갈렸다가 크게 벤다 (공중이라 덜 숙인다). 누른 뒤 0.19초에 맞힘
  // 점프 공격 X 자는 목검 점프 공격(0.38초)보다 조금 길게 (0.48초): 0.38초에 엇갈려 들고 베기까지 다 하면 베는 데 여섯 장면뿐이라 손이 들쭉날쭉 튀다 뚝 멈췄다
  const AIR_T = 0.48;
  const twinAir = xMove('swordAir', (u, sec, sec0) => { const v = (sec - (sec0 || 0.15)) / AIR_T; return v < 0 ? null : v > 1.05 ? 2 : v * X3_HIT / 0.5; }, { lift: 0.06, low: 0.03, lean: 0.15, flat: 0.45 }, { hitAfter: [0.5 * AIR_T, 0.5 * AIR_T + X3_LAG * AIR_T * 0.5 / X3_HIT], blendPrev: 'jump' });
  // 더블 점프: 공중제비를 돌며 가슴 앞에서 엇갈렸다가 (0.09 로 높이 들면 두 손이 턱·입에 묻힌다), 착지하며 가장 크게 · 낮게 내리벤다 (몸은 목검 내려베기처럼 깊이 숙인다)
  const SLAM_F = 0.85, SLAM_TL = 0.74 * SLAM_F, SLAM_HIT = SLAM_TL + 0.02;
  const twinSlam = xMove('swordSlam', (u, sec, sec0) => {
    const s0 = sec0 || 0.2;
    if (sec < s0) return null;
    if (sec > SLAM_TL + 0.6) return 2;
    return sec < SLAM_HIT ? X3_HIT * (sec - s0) / (SLAM_HIT - s0) : X3_HIT + (sec - SLAM_HIT) / 0.6;
  }, { lift: 0, fwd: 0.05, low: 0.03, lean: 0.1, flat: 0.45 }, { hitAt: [SLAM_HIT / 1.15, (SLAM_HIT + X3_LAG * 0.6) / 1.15], blendPrev: 'flip' }); // blendPrev: 공중제비 자세에서 섞어 나온다 (팔 관절이 한 장면에 반쯤 바뀌어 손이 4cm 튀었다)
  // 돌진베기(2차 액티브): 몸은 목검 대시 공격(달려들기) 그대로. 두 칼을 머리 위로 재빨리 X 자로 엇갈려 든 뒤(TWIN_RUSH.cross 까지),
  // 내달리는 내내(TWIN_RUSH.move) 엇갈림을 풀며 양옆 아래로 베어 나간다. 다 달린 순간(TWIN_RUSH.cut) 오른칼 · 바로 뒤 왼칼이 지나온 길 전체를 맞힌다 (main.js)
  const D = ACTIONS.swordDash.duration;
  const { cross: C0, cut: C1 } = TWIN_RUSH;
  const LAG_S = X3_LAG * (C1 - C0) / (X1 - X0); // 왼칼이 늦는 시간(초)
  const twinGale = xMove('swordDash', finish((u) => {
    const t = u * D;
    return t < C0 ? X0 * t / C0 : X0 + (X1 - X0) * (t - C0) / (C1 - C0);
  }, (C1 + LAG_S) / D + 0.02), { lift: 0.07, low: 0.04, lean: 0.2, flat: 0.45 }, { hitAt: [C1 / D, (C1 + LAG_S) / D] });
  // 목검 대시 몸보다 낮게: 달리는 다리를 더 굽히고(LOW_LEG) 몸을 살짝 더 숙인다(LOW_LEAN). 달리는 걸음은 그대로 두고 그 위에 더한다
  const LOW_LEG = 0.35, LOW_LEAN = 0.12;
  const galeFn = twinGale.fn;
  twinGale.fn = function (u, P, fx, ...r) {
    galeFn.call(this, u, P, fx, ...r);
    const c = LOW_LEG * kf(u, [0, 0], [0.12, 1], [0.72, 1], [0.95, 0]);
    for (const sd of ['R', 'L']) {
      P[`hip${sd}.rx`] = (P[`hip${sd}.rx`] ?? 0) - 0.7 * c;
      P[`knee${sd}.rx`] = (P[`knee${sd}.rx`] ?? 0) + 1.2 * c;
      P[`foot${sd}.rx`] = (P[`foot${sd}.rx`] ?? 0) - 0.5 * c;
    }
    P['pelvis.py'] = (P['pelvis.py'] ?? 0) + 0.1 * Math.cos(0.7 * c) + 0.1 * Math.cos(0.5 * c) - 0.2; // 굽힌 만큼 낮춰 발이 땅에 붙게 (crouch 와 같은 셈)
    const lean = LOW_LEAN * c / LOW_LEG;
    P['spine.rx'] = (P['spine.rx'] ?? 0) + lean;
    P['head.rx'] = (P['head.rx'] ?? 0) - 0.6 * lean; // 숙여도 눈은 앞을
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
  // 연속 베기 (Lv 35 액티브): 앞을 여덟 번 (TWIN_FLURRY.hits) 베어 낸다
  //   오른칼 · 왼칼 번갈아 네 번 내려베기 → 양팔을 쭉 편 채 살짝 떠올라 가파르게 기울여 한 바퀴 돌며 오른쪽 아래에서 왼쪽 위로 올려베기 (두 칼이 차례로 앞을 지난다) → 치켜든 두 칼로 그대로 내려오며 X 자 베기
  // 칼 자세 하나: [어깨에서 주먹까지, 칼끝 방향] (몸 기준, 오른손 값. 왼손은 mirrorAim)
  const F = TWIN_FLURRY, [f1, f2, f3, f4, f5, f6, f7, f8] = F.hits, [s0, s1] = F.spin;
  const ABOVE = [[-0.15, 0.13, 0.11], [-0.35, 0.75, -0.55]]; // 머리 옆 위로 치켜듦
  const DOWN = [[0.06, -0.155, 0.17], [0.6, -0.6, 0.55]]; // 반대쪽 앞 아래로 내려벤 끝
  const AHEAD = [[-0.04, 0, 0.21], [0, 0.05, 1]]; // 베는 가운데: 팔을 앞으로 쭉
  const LIFT = [[-0.12, 0.02, 0.18], [-0.45, 0.65, 0.6]]; // 다시 들어 올릴 때 지나는 바깥 앞 위 (칼이 얼굴을 비켜 간다)
  // keys: [때, 자세, 지나는 자세] 사이를 어깨 둘레로 돈다
  const flurryAim = (t, keys) => {
    let n = 1;
    while (n < keys.length - 1 && t > keys[n][0]) n++;
    const [t0, A] = keys[n - 1], [t1, B, M] = keys[n];
    const e = ease(clamp01((t - t0) / (t1 - t0)));
    const turn = (k) => (M ? slerpArr(slerpArr(A[k], M[k], e), slerpArr(M[k], B[k], e), e) : slerpArr(A[k], B[k], e));
    const d = turn(0), l = mixLen(Math.hypot(...A[0]), Math.hypot(...B[0]), e) + (M ? 0.03 * Math.sin(Math.PI * e) : 0), ld = Math.hypot(...d);
    return { ...ready(), arm: d.map((c) => c / ld * l), dir: turn(1), pole: OUT_POLE, fixPole: true, wrist: 1, soft: 0.96 };
  };
  // 비스듬히 돌기: 도는 면을 TILT 만큼 기울인다 (오른쪽이 낮고 왼쪽이 높게). 양팔은 날개처럼 펴고, 그 면을 따라 돈 만큼 오르내린다
  // (박차기 전에는 거의 눕혀 둔다: 처음부터 세우면 웅크린 몸에서 오른칼 끝이 땅에 박힌다)
  const TILT = 1.05;
  const yaw = (t) => TAU * ease(clamp01((t - s0) / (s1 - s0)));
  const wing = (t, side) => { // side: 오른손 -1 · 왼손 1
    const e = TILT * kf(t, [s0, 0.1], [s0 + 0.13, 1]) * side * Math.cos(yaw(t)), c = Math.cos(e), y = Math.sin(e);
    return { ...ready(), arm: [-0.21 * c, 0.21 * y - 0.01, 0.04], dir: [-c, y, 0.12], pole: OUT_POLE, fixPole: true, wrist: 1, soft: 0.98 };
  };
  // 앞 타에서 다 벤 칼을 [in0, in1] 동안 날개로 펴고, 다 돌면 머리 위로 (ABOVE)
  const flurryArm = (t, keys, side, in0, in1) => {
    const w = ease(clamp01((t - in0) / (in1 - in0))) * (1 - ease(clamp01((t - s1 + 0.05) / 0.15)));
    return w > 0 ? blendAim(flurryAim(t, keys), wing(t, side), w) : flurryAim(t, keys);
  };
  const END = F.dur - 0.28; // 여기부터 칼을 놓고 평소 자세로
  const KEYS_R = [[0, LIFT], [f1 - 0.06, ABOVE], [f1 + 0.05, DOWN, AHEAD], [f3 - 0.06, ABOVE, LIFT], [f3 + 0.05, DOWN, AHEAD], [s1 - 0.1, DOWN], [s1 - 0.05, ABOVE, LIFT], [f7 - 0.06, ABOVE], [f7 + 0.05, DOWN, AHEAD], [F.dur, DOWN]];
  const KEYS_L = [[0, LIFT], [f2 - 0.06, ABOVE], [f2 + 0.05, DOWN, AHEAD], [f4 - 0.06, ABOVE, LIFT], [f4 + 0.05, DOWN, AHEAD], [s1 - 0.1, DOWN], [s1 - 0.05, ABOVE, LIFT], [f8 - 0.06, ABOVE], [f8 + 0.05, DOWN, AHEAD], [F.dur, DOWN]];
  // 네 번 내려베기: 베는 팔 쪽으로 허리를 감았다 던진다 (+ 오른 어깨 앞). 한 번 벤 끝이 다음 칼의 감기가 된다
  const swings = (a) => [f1, f2, f3, f4].flatMap((h, n) => { const k = n % 2 ? -a : a; return [[h - 0.05, -k], [h + 0.05, k, 'out']]; });
  // 날로 베기: 칼을 손 안에서 돌려 날이 나아가는 쪽을 앞서게 한다 (oneHandGrip spin). 장면마다 재어 맞춘 값 (자세나 때를 바꾸면 다시 잰다)
  // 세 줄은 벨 때마다 [맞히는 때부터 SPIN_AT 초], 가운데 줄은 도는 내내 [s0 부터 TURN_AT 초]
  const SPIN_AT = [-0.04, -0.02, 0, 0.015, 0.03, 0.045, 0.06], TURN_AT = [0.02, 0.05, 0.08, 0.11, 0.14, 0.17, 0.2, 0.23, 0.26, 0.29, 0.32];
  const SPIN_R = [[2.45, 2.49, 2.31, 2.68, 2.95, 3.11, 3.05], [2.07, 1.86, 2.33, 2.68, 2.99, 3.16, 3.08], [2.46, 1.7, 0.9, 1.31, 1.56, 1.51, 0.65, 0.76, 1.12, 1.24, 1.68], [1.93, 2.12, 2.71, 2.83, 2.84, 2.86, 2.85]];
  const SPIN_L = [[1.9, 1.86, 0.8, 0.47, 0.25, -0.05, 0.11], [1.5, 1.36, 0.82, 0.47, 0.19, 0.04, 0.13], [1.8, 1.76, 1.56, 0.62, 0.78, 1.15, 1.97, 1.26, 0.66, 0.38, -0.01], [7.55, 7.32, 6.74, 6.48, 6.25, 6.07, 6.15]];
  const spinKeys = (rows, from, end) => [...rows.flatMap((r, n) => r.map((a, i) => [from[n] + (n === 2 ? TURN_AT : SPIN_AT)[i], a])), [END, end]];
  const FSPIN_R = spinKeys(SPIN_R, [f1, f3, s0, f7], 0), FSPIN_L = spinKeys(SPIN_L, [f2, f4, s0, f8], TAU); // 왼칼은 도는 동안 손 안에서 한 바퀴 돌아 있다
  // hitAt 0.03초: 관절이 겨눈 자리를 조금 늦게 따라온다 (칼이 앞을 지나는 순간에 맞힌다)
  const twinFlurry = {
    duration: F.dur, hitAt: F.hits.map((t) => (t + 0.03) / F.dur), equip: 'twinSword', rate: 42, rootRate: 48,
    blendPrev: ['twinSlash1', 'twinSlash2', 'twinSlash3'], armLink: { twinSlash1: 0.1, twinSlash2: 0.1, twinSlash3: 0.1 }, // 기본 공격을 끊고 바로 쓴다 (main.js useSkill)
    fn(u, P, fx) {
      const t = u * F.dur;
      if (t < END) {
        const w = ease(clamp01(t / 0.07));
        fx.oneHand = { ...flurryArm(t, KEYS_R, -1, f3 + 0.05, s0 + 0.03), w, spin: kf(t, ...FSPIN_R) };
        fx.oneHandL = { ...mirrorAim(flurryArm(t, KEYS_L, 1, f4 + 0.05, s0 + 0.09)), w, spin: kf(t, ...FSPIN_L) };
      }
      fx.shoulderIn = 0.4;
      const tw = kf(t, [0, 0], ...swings(0.8), [s0 + 0.04, 0], [F.dur, 0]);
      twist(P, tw);
      const a = yaw(t);
      P['root.ry'] = a;
      P['root.py'] = F.hop * kf(t, [s0 - 0.03, 0], [s0 + 0.15, 1, 'out'], [s1, 0.9], [f7 + 0.02, 0, 'in']);
      const air = kf(t, [s0 - 0.03, 0], [s0 + 0.1, 1], [f7 - 0.05, 1], [f7 + 0.02, 0]);
      // 다리: 벨 때마다 눌러 앉으며 점점 낮아지고, 박차고 떠올라 돈 뒤, X 자로 벨 때 털썩 내려앉는다
      crouch(P, kf(t, [0, 0.3], [f1 - 0.05, 0.15], [f1 + 0.05, 0.8, 'out'], [f2 - 0.05, 0.4], [f2 + 0.05, 0.9, 'out'], [f3 - 0.05, 0.45], [f3 + 0.05, 1, 'out'], [f4 - 0.05, 0.5], [f4 + 0.05, 1.2, 'out'], [s0 - 0.02, 1.3], [s0 + 0.12, 0.35, 'out'], [f7 - 0.08, 0.7], [f7 + 0.03, 1.45, 'in'], [END, 1.2], [F.dur, 0]));
      wideStance(P, kf(t, [0, 0.4], [f1, 0.8], [f4, 1], [s0 + 0.1, 0.7], [s1, 0.7], [f7, 1.3], [END, 1.2], [F.dur, 0]));
      const step = kf(t, [0, 0], ...swings(0.5), [s0 + 0.08, 0.25], [s1, 0], [F.dur, 0]); // 내딛기 (+ 왼발 앞): 베는 팔 반대 발을 크게
      P['hipL.rx'] -= step; P['footL.rx'] += step;
      P['hipR.rx'] += step; P['footR.rx'] -= step;
      P['pelvis.py'] -= 0.1 * (1 - Math.cos(step));
      // 떠 있는 동안: 왼 무릎은 굽혀 끌어올리고, 박찬 오른 다리는 살짝 굽혀 뒤로 늘어뜨린다 (발끝은 아래로)
      const AIR = { 'hipL.rx': -1.15, 'kneeL.rx': 1.75, 'footL.rx': 0.35, 'hipL.rz': 0.1, 'footL.rz': 0, 'hipR.rx': 0.2, 'kneeR.rx': 0.5, 'footR.rx': 0.45, 'hipR.rz': -0.08, 'footR.rz': 0, 'pelvis.py': 0 };
      for (const k in AIR) P[k] += (AIR[k] - P[k]) * air;
      // 도는 동안 몸도 같은 면으로 눕힌다 (도는 몸에서 본 기울기라 돈 만큼 앞뒤 · 좌우가 바뀐다)
      const lean = 0.6 * kf(t, [s0 - 0.04, 0], [s0 + 0.07, 1], [s1 - 0.05, 1], [s1 + 0.05, 0]);
      P['spine.rz'] = 0.2 * tw + lean * Math.cos(a); // 벨 때는 베는 쪽으로
      // 벨 때마다 젖혔다 숙인다 → 돌며 일어선다 → 가슴을 활짝 젖혔다가 숙이며 내리벤다
      const bow = [f1, f2, f3, f4].flatMap((h) => [[h - 0.05, -0.12], [h + 0.05, 0.38, 'out']]);
      P['spine.rx'] += kf(t, [0, 0], ...bow, [s0 + 0.08, 0], [s1 - 0.04, 0], [f7 - 0.07, -0.45], [f7 + 0.03, 0.45, 'in'], [END, 0.3], [F.dur, 0]) - lean * Math.sin(a);
      P['head.rx'] = -0.7 * P['spine.rx'];
      P['head.rz'] = -0.6 * P['spine.rz'];
      const sweep = t > s0 + 0.04 && t < s1;
      const cut = (h) => h.some((x) => t > x - 0.05 && t < x + 0.07);
      fx.trail = sweep || cut([f1, f3, f7]);
      fx.trailL = sweep || cut([f2, f4, f8]);
    },
  };
  // 신속 (Lv 40 액티브): 두 칼을 얼굴 앞에서 X 자로 맞대 긋고(hitAt), 몸을 낮추며 양옆 아래로 털어 내린다
  const CROSSED = [[0.02, 0.05, 0.19], [0.5, 0.8, 0.32]], FLICK = [[-0.18, -0.12, 0.05], [-0.72, -0.5, 0.45]], OPEN = [[-0.16, 0.02, 0.15], [-0.75, 0.35, 0.6]];
  const LOWER = [[-0.11, -0.18, 0.06], [-0.16, 0.5, 0.85]]; // 평소 서 있는 손 자리
  const S_DUR = 0.8, S_CUT = 0.3, S_END = 0.52;
  const KEYS_S = [[0, LIFT], [0.18, CROSSED], [S_CUT - 0.05, CROSSED], [S_CUT + 0.1, FLICK, OPEN], [S_END, FLICK], [S_DUR, LOWER]];
  const twinSwift = {
    duration: S_DUR, hitAt: S_CUT / S_DUR, equip: 'twinSword', rate: 42,
    fn(u, P, fx) {
      const t = u * S_DUR;
      const w = kf(t, [0, 0], [0.08, 1], [S_END + 0.08, 1], [S_DUR, 0]), a = flurryAim(t, KEYS_S);
      if (w > 0) { fx.oneHand = { ...a, w }; fx.oneHandL = { ...mirrorAim(a), w }; }
      fx.shoulderIn = 0.4;
      crouch(P, kf(t, [0, 0], [0.18, 0.25], [S_CUT - 0.05, 0.1], [S_CUT + 0.09, 1, 'out'], [S_END, 0.8], [S_DUR, 0]));
      wideStance(P, kf(t, [0, 0], [0.18, 0.4], [S_CUT + 0.09, 1.1, 'out'], [S_END, 1], [S_DUR, 0]));
      P['spine.rx'] += kf(t, [0, 0], [0.18, -0.06], [S_CUT - 0.05, -0.14], [S_CUT + 0.09, 0.2, 'out'], [S_END, 0.16], [S_DUR, 0]);
      P['head.rx'] = -0.6 * P['spine.rx'];
      fx.trail = fx.trailL = t > S_CUT - 0.04 && t < S_CUT + 0.1;
    },
  };
  // 기본 공격 세 타는 손목을 덜 꺾는다 (한 손 쥐기 기본 한계 1.3 → TWIN_WRIST): 짧은 칼을 빠르게 번갈아 휘두르는 동안 칼을 겨눈 방향에 맞추느라
  // 손목이 70~80° 씩 꺾여 팔이 이상하게 꺾여 보였다. 넘치는 만큼은 칼이 주먹을 따라간다 (칼끝이 조금 덜 겨눠진다)
  const TWIN_WRIST = 0.8;
  const X_WRIST = (u) => kf(u, [0.1, TWIN_WRIST], [0.25, 0.1], [X0 + 0.02, 0.1], [0.45, TWIN_WRIST]); // 베는 내내 천천히 되돌린다 (맞히는 때 한꺼번에 되돌리면 손목이 한 장면에 휙 꺾였다) // 3타: 엇갈려 들며 손목을 펴고, 베며 다시 기본으로
  // 팔 펴기 한계(soft: 팔 길이의 이만큼부터 덜 편다 · 나무 쌍검 기본 0.85): X 자 베기는 벤 끝까지 0.98 로 풀어 두 팔을 쭉 뻗어 베어 내고,
  // 1타가 그 끝 자세에서 시작하므로 1타 처음에 기본값으로 천천히 되돌린다 (한 번에 바꾸면 곧게 편 팔이 한 장면 만에 굽는다)
  const SOFT = 0.85, SOFT_X = 0.98;
  const softOf = { twinSlash1: (u) => kf(u, [0, SOFT_X], [0.3, SOFT]), twinSlash2: () => SOFT, twinSlash3: (u) => kf(u, [X0, SOFT], [X1, SOFT_X]) };
  // 날로 베기: X 자로 베는 뒷부분에 칼이 옆으로 누워 면으로 쳤다. 베는 동안 칼을 손 안에서 칼 길이 축 둘레로 돌려(spin) 날이 나아가는 쪽을 향하게 한다
  // (장면마다 재어 얻은 값, 오른손 기준 · 왼손은 좌우로 뒤집혀 부호가 반대이고 X3_LAG 만큼 늦다). 벤 끝 자세에서 시작하는 1타 처음에 0 으로 되돌린다
  // 두 팔이 X 자를 다르게 지나 오른손·왼손 값이 다르다 (둘 다 오른손 기준 값으로 적었다)
  const X_SPIN_R = (x) => kf(x, [X0, 0], [0.39, 0.1], [0.43, -0.25], [0.47, -0.95], [0.5, -1.35], [0.53, -1.6], [0.56, -1.68], [0.6, -1.5]); // 날로 벤다: 칼이 움직이는 쪽으로 날(목검 +z)을 돌린다 (장면마다 재어 맞춤 · 0 이면 칼 면으로 쳤다) // 벤 끝 무렵 칼을 되돌리는 것은 서서히 (0.5→0.53 에 한꺼번에 돌리면 칼이 손 안에서 한 장면에 20° 휙 돌았다)
  const X_SPIN_L = (x) => kf(x, [0.25, 0], [0.36, 0.2], [0.4, 0.05], [0.44, -0.65], [0.47, -1.2], [0.5, -1.55], [0.55, -1.72], [0.58, -1.6], [0.63, -1.5]); // 왼칼도 날로 (장면마다 재어 맞춤)
  const spinOf = {
    twinSlash1: (u) => { const k = kf(u, [0, 1], [0.5, 0]); return [k * X_SPIN_R(1), -k * X_SPIN_L(1)]; },
    twinSlash2: () => [0, 0],
    twinSlash3: (u) => [X_SPIN_R(u), -X_SPIN_L(u - X3_LAG)],
  };
  for (const [name, d] of Object.entries({ twinSlash1, twinSlash2, twinSlash3 })) {
    const f = d.fn;
    d.fn = function (u, P, fx, ...r) {
      f.call(this, u, P, fx, ...r);
      const soft = softOf[name](u), softL = name === 'twinSlash3' ? softOf[name](u - X3_LAG) : soft; // 왼칼은 늦게 베니 펴기 한계도 늦게 푼다
      const [sR, sL] = spinOf[name](u);
      // 3타 엇갈려 든 동안은 손목을 거의 꺾지 않는다 (X_WRIST): 칼이 주먹을 따라 아래팔과 한 줄로 어깨 너머 뒤로 넘어간다
      const wR = name === 'twinSlash3' ? X_WRIST(u) : TWIN_WRIST, wL = name === 'twinSlash3' ? X_WRIST(u - X3_LAG) : TWIN_WRIST;
      if (fx.oneHand) fx.oneHand = { ...fx.oneHand, wrist: wR, soft, spin: sR };
      if (fx.oneHandL) fx.oneHandL = { ...fx.oneHandL, wrist: wL, soft: softL, spin: sL };
    };
  }
  return { twinSlash1, twinSlash2, twinSlash3, twinStrike, twinWhirl, twinAir, twinSlam, twinDash, twinGale, twinFlurry, twinSwift };
}
