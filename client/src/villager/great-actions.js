// 대검사(2차 전직) 나무 대검 동작: 기본 공격 3타 · 강베기(내리찍기) · 대회전(누르는 동안 수평으로 돌기)
// 모두 두 손으로 쥔다. 두 손이 쥔 자리와 칼 방향을 몸통 기준으로 정해 fx.grip 에 넣는다 (x 오른쪽(-)·왼쪽(+), y 위, z 앞).
// 시작과 끝은 오른 허리 옆에 쥐고 칼끝은 오른쪽 뒤 아래 (평소 자세 GREAT_GUARD 는 발밑 기준이라 여기서는 몸통 기준으로 비슷한 자리를 따로 둔다)
// 무엇에 맞는지·얼마나 센지는 client/src/great.js
import * as THREE from 'three';
import { ACTIONS, POSE } from './actions.js';
import { GREAT_POSE } from './equipment.js';
import { SKILLS } from '../../../shared/world.js';

const { kf, mix, gripPath, crouch, wideStance, twoHand, legs, sm, BLEND_IN, BLEND_OUT } = POSE;
const TAU = Math.PI * 2;
const G = [[-0.07, 0, 0.06], [-0.48, -0.5, -0.72]];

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

// 기본 공격 3타 (공격 키를 누르고 있으면 이어진다 · main.js NEXT_SWING/COMBO_AT 은 great.js 가 채운다)
// 1타: 서 있는 자세(칼끝 오른쪽 아래)에서 그대로 왼쪽 위로 비스듬히 올려벤다 → 2타: 거기서 칼을 살짝 내려 왼쪽에서 오른쪽으로 크게 수평 베기
// → 3타: 대검을 머리 위로 높이 들었다가 강하게 내려벤다. 앞 타의 휘두른 끝(combo) 자세가 다음 타의 시작이라 끊기지 않는다
// (칼이 몸·머리에 박히면 밀어내는 처리가 칼을 뒤집으므로, 칼끝이 왼쪽 뒤·머리 뒤로 가는 자세는 피했다: 화면에서 재어 정한 그대로 나오는 값들)
const LOW_R = [[-0.1, 0.02, 0.1], [-0.8, -0.36, 0.1]]; // 올려베기 전 오른쪽 아래로 낮춤
const L_HIGH = [[0.06, 0.18, 0.12], [0.75, 0.55, 0.35]]; // 왼쪽 위로 올려벤 끝
const L_SIDE = [[0.08, 0.12, 0.13], [0.95, 0.15, 0.1]]; // 수평 베기 전 왼쪽 옆으로 눕힘
const R_SIDE = [[-0.1, 0.13, 0.11], [-0.95, 0.2, 0]]; // 오른쪽 옆으로 수평 베어 낸 끝
// 끝나고 돌아가는 자리: 평소 자세처럼 오른쪽 옆, 칼끝은 오른쪽 뒤 아래로 (더 뒤로 보내면 엉덩이에 걸려 칼이 뒤집힌다)
const REST_G = [[-0.11, 0.03, 0.09], [-0.86, -0.32, -0.3]];
// 평소 자세로 돌아가며 앞을 지나는 자리: 칼끝을 오른쪽 앞 살짝 아래로. 칼이 오른쪽 옆으로 수평하게 눕는 방향을 지나가면
// 왼손이 자루 둘레로 반 바퀴 휙 돈다 (equipment.js gripQuat: 왼팔이 오는 쪽과 칼이 나란해지는 곳, 몸통 기준 (-0.95, 0, 0.3) 쯤).
// 1타는 왼쪽 위에서 앞을 지나 돌아오므로 칼끝을 살짝 숙여 오른쪽 앞을 지나게 해 그 방향에서 떨어뜨린다 (숙인 만큼 두 손을 들어 땅을 긁지 않게)
const RET_FRONT = [[-0.06, 0.19, 0.16], [-0.55, -0.12, 0.82]];
// 3타: 오른 어깨 위로 칼을 비스듬히 치켜들었다가(칼끝 오른쪽 위 뒤) → 앞을 지나 → 왼쪽 아래로 한 줄 대각선으로 베어 낸다
// 세 방향(DIAG_UP · DIAG_MID · L_BACK)을 몸통 기준 한 평면(x + y ≈ 0: 오른쪽 위 ↔ 왼쪽 아래 대각선)에 두어 칼끝이 곧은 호를 그린다
const DIAG_UP = [[-0.17, 0.3, 0.13], [-0.65, 0.72, 0.2]]; // 두 손은 머리 오른쪽 위, 칼끝은 오른 어깨 너머 뒤 위로
const DIAG_MID = [[0.0, 0.18, 0.22], [0.3, -0.1, 0.95]]; // 앞을 지나는 순간 (맞는 때)
const L_BACK = [[0.09, 0.12, 0.13], [0.86, -0.2, 0.47]]; // 베어 낸 끝: 칼끝이 왼쪽 아래로 (몸을 왼쪽으로 틀고 숙인 채라 발밑 기준으로는 왼쪽 엉덩이 옆 아래)

// 쥔 자리·방향에 자루 둘레 비틀기를 더한다 (equipment.js twoHandGrip 의 aim.twist)
const edge = (u, keys, g) => ({ ...g, twist: kf(u, ...keys) });
// 장면마다 재어 얻은 비틀기 표는 키 사이를 곧은 선으로 잇는다 (kf 는 키 사이를 부드럽게 휘어 이어 잰 값과 어긋난다)
function lin(x, keys) {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [x1, y1] = keys[i];
    if (x <= x1) { const [x0, y0] = keys[i - 1]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  }
  return keys[keys.length - 1][1];
}
const edgeLin = (x, keys, g) => ({ ...g, twist: lin(x, keys) });
// 끝나 갈 때 팔꿈치 방향을 평소 자세(GREAT_GUARD.pole: 팔꿈치를 아래로 붙인다) 쪽으로 서서히 옮긴다 (k: 0 → 1).
// 두 손 쥐기의 기본 팔꿈치 방향(equipment.js GRIP_POLE: 옆으로 벌린다) 그대로 끝내면, 대기 자세로 넘어가는 순간 팔꿈치가 한 번에 툭 떨어져 팔이 꺾여 보인다
const POLE_SWING = { R: [-1, 0, 0.2], L: [0.12, -1, 0.2] };
const POLE_GUARD = { R: [-0.3, -1, -0.3], L: [0.5, -1, -0.3] };
const toGuardPole = (k) => ({ R: mix(POLE_SWING.R, POLE_GUARD.R, k), L: mix(POLE_SWING.L, POLE_GUARD.L, k) });
// 평소 자세에서 시작해(a 까지 팔꿈치를 벌림) 끝에 평소 자세로 돌아가는(b 부터 팔꿈치를 붙임) 동작의 팔꿈치 방향. a 0: 앞 타에서 이어받아 벌린 채 시작
// (정하지 않으면 시작하는 0.1초 사이에 팔꿈치가 확 들리고, 끝나면 칼이 다 멈춘 뒤에 팔만 혼자 0.3초 동안 다시 내려와 튀어 보인다)
const guardIO = (u, a, b) => toGuardPole(a > 0 ? kf(u, [0, 1], [a, 0], [b, 0], [1, 1]) : kf(u, [b, 0], [1, 1]));

// 끝에서 평소 자세로 돌아가는 길만 늘인다: 키는 keyed 초짜리로 재어 둔 그대로 두고, back(진행도)까지는 같은 빠르기로, 그 뒤는 늘인 시간에 걸쳐 재생한다.
// 칼을 크게 되가져와야 하는데 짧으면 칼과 팔이 한 장면에 수십 도씩 휙 돈다. 반환: 늘인 시간(dur), 진행도 바꾸기(at), 앞쪽 진행도를 새 시간에 맞추기(fix)
function stretchBack(keyed, back, dur) {
  const b = back * keyed;
  return {
    dur,
    at: (u) => { const sec = u * dur; return sec <= b ? sec / keyed : back + (1 - back) * (sec - b) / (dur - b); },
    fix: (u) => u * keyed / dur,
  };
}

// 1타 키는 0.85초짜리로 재어 두었다. 왼쪽 위로 올려벤 끝에서 오른쪽 뒤 아래 평소 자세로 돌아가는 길(0.8 → 1)만 0.17초에서 0.42초로 늘였다
const S1T = stretchBack(0.85, 0.8, 1.1);
// 1타 키 표: 2타는 1타가 넘겨주는 때(combo)의 값에서 그대로 시작한다 (값이 조금만 어긋나도 넘어가는 순간 몸이 따라잡느라 팔이 툭 튄다)
// 낮게 웅크려 오른쪽으로 감았다가, 몸을 펴 올리며 왼쪽으로 푼다
const S1 = {
  edge: [[0, 0], [0.18, 0.6], [0.3, 0.9], [0.34, 0.8], [0.4, 0.45], [0.44, 0.8], [0.5, 1.1], [0.8, 0.8], [1, 0]],
  tw: [[0, 0], [0.18, -1.3], [0.4, 0.3, 'in'], [0.58, 1.5, 'out'], [0.8, 1.35], [1, 0]],
  lean: [[0, 0], [0.18, 0.45], [0.4, 0.2, 'in'], [0.58, -0.3], [0.8, -0.2], [1, 0]],
  low: [[0, 0.1], [0.18, 0.75], [0.4, 0.5, 'in'], [0.58, 0.05], [0.8, 0.15], [1, 0.1]],
  wide: [[0, 0], [0.18, 1.4], [0.85, 1.4], [1, 0]],
  rz: [[0, 0], [0.18, 0.25], [0.4, 0, 'in'], [0.58, -0.28, 'out'], [0.8, -0.22], [1, 0]],
};
// 1타·대시 공격에서 고개를 원래보다 조금 더 숙이는 양 (라디안: 0.14 ≈ 8°)
const HEAD1 = [[0, 0], [0.18, 0.1], [0.4, 0.14], [0.8, 0.14], [1, 0]];
export const GREAT_SLASH = { dur: S1T.dur, hit: S1T.fix(0.4), combo: S1T.fix(0.7) };
ACTIONS.greatSlash = {
  duration: GREAT_SLASH.dur, hitAt: GREAT_SLASH.hit, equip: 'greatSword', rate: 34, trail: [S1T.fix(0.28), S1T.fix(0.58)],
  fn(t, P, fx) {
    const u = S1T.at(t);
    twoHand(P, fx);
    // twist: 칼을 자루 둘레로 비틀어 휘두르는 쪽으로 날이 앞서게 (면으로 치지 않게). 화면에서 날 끝이 움직이는 방향을 재어 맞춘 값
    fx.grip = edge(u, S1.edge, gripPath(u, [0, ...REST_G], [0.18, ...LOW_R], [0.4, [0, 0.12, 0.18], [0.05, 0.32, 1], 'in'],
      [0.58, ...L_HIGH, 'out'], [0.8, ...L_HIGH], [0.9, ...RET_FRONT], [1, ...REST_G]));
    fx.grip.pole = guardIO(u, 0.18, 0.8); // 돌아갈 때는 칼을 앞으로 내려 오른쪽 앞을 지나간다 (더 낮게 지나가면 땅을 판다)
    fx.trail = u > 0.28 && u < 0.58;
    // 낮게 웅크려 오른쪽으로 감았다가, 몸을 펴 올리며 왼쪽으로 푼다
    body(P, u, S1.tw, S1.lean, S1.low, S1.wide);
    P['spine.rz'] = kf(u, ...S1.rz); // 휘두르는 쪽으로 몸을 실어 기운다
    P['head.rx'] += kf(u, ...HEAD1); // 올려벨 때 고개가 너무 들리지 않게 조금 더 숙인다
  },
};

// 2타 키는 0.85초짜리로 재어 두었다. 오른쪽 옆으로 벤 끝에서 평소 자세로 돌아가는 길(0.8 → 1)만 0.17초에서 0.42초로 늘였다
const S2T = stretchBack(0.85, 0.8, 1.1);
export const GREAT_SLASH2 = { dur: S2T.dur, hit: S2T.fix(0.4), combo: S2T.fix(0.7) };
// 2타 키 표: 3타(·기 모은 3타)는 2타가 넘겨주는 때(combo)의 값에서 그대로 시작한다 (값이 어긋나면 넘어가는 순간 몸과 칼이 툭 튄다)
const C1 = (keys) => kf(0.7, ...keys); // 1타가 넘겨주는 때 (키 기준 진행도 0.7)
const S2 = {
  edge: [[0, C1(S1.edge)], [0.22, 0.6], [0.28, 1.2], [0.34, 0.6], [0.38, 0.3], [0.42, 0.15], [0.5, 0.2], [0.8, 0.2], [1, 0]],
  tw: [[0, C1(S1.tw)], [0.22, 1.75], [0.4, 0, 'in'], [0.58, -1.6, 'out'], [0.8, -1.45], [1, 0]],
  lean: [[0, C1(S1.lean)], [0.22, 0.25], [0.4, 0.5, 'in'], [0.58, 0.35], [1, 0]],
  low: [[0, C1(S1.low)], [0.22, 0.6], [0.4, 0.8, 'in'], [0.8, 0.6], [1, 0.1]],
  wide: [[0, C1(S1.wide)], [0.22, 1.5], [0.85, 1.5], [1, 0]],
  rz: [[0, C1(S1.rz)], [0.22, -0.25], [0.4, 0.05, 'in'], [0.58, 0.3, 'out'], [0.8, 0.25], [1, 0]],
};
ACTIONS.greatSlash2 = {
  duration: GREAT_SLASH2.dur, hitAt: GREAT_SLASH2.hit, equip: 'greatSword', rate: 34, trail: [S2T.fix(0.26), S2T.fix(0.58)],
  fn(t, P, fx) {
    const u = S2T.at(t);
    twoHand(P, fx);
    fx.grip = edge(u, S2.edge, gripPath(u, [0, ...L_HIGH], [0.22, ...L_SIDE],
      [0.4, [0, 0.14, 0.18], [0, 0.22, 1], 'in'], [0.58, ...R_SIDE, 'out'], [0.8, ...R_SIDE], [1, ...REST_G]));
    fx.grip.pole = guardIO(u, 0, 0.8);
    fx.trail = u > 0.26 && u < 0.58;
    body(P, u, S2.tw, S2.lean, S2.low, S2.wide);
    P['spine.rz'] = kf(u, ...S2.rz);
    // 1타(·대시 공격)에서 조금 더 숙여 넘겨준 고개를 감는 동안(→ 0.22) 풀어 준다 (넘어가는 순간 고개가 툭 들리지 않게)
    P['head.rx'] += C1(HEAD1) * kf(u, [0, 1], [0.22, 0]);
  },
};
// 3타가 시작하는 값 = 2타가 넘겨주는 때의 값 (몸 비틀기·숙임·낮추기·다리 벌림·옆 기울기·자루 비틀기)
const C2 = (keys) => kf(0.7, ...keys); // 2타가 넘겨주는 때 (키 기준 진행도 0.7)
const S3 = { tw: C2(S2.tw), lean: C2(S2.lean), low: C2(S2.low), wide: C2(S2.wide), rz: C2(S2.rz), edge: C2(S2.edge) };

// 3타 키는 1.2초짜리로 재어 두었다(아래 u 값). 벤 끝에서 평소 자세로 돌아가는 길(0.84 → 1)만 0.19초에서 0.49초로 늘였다:
// 칼을 왼쪽 뒤에서 앞을 지나 오른쪽 옆까지 크게 되가져와야 한다
const S3_KEYED = 1.2;
const S3T = stretchBack(S3_KEYED, 0.84, 1.5);
export const GREAT_SLASH3 = { dur: S3T.dur, hit: S3T.fix(0.55) };
ACTIONS.greatSlash3 = {
  resumeFrom: 'greatSlash3C', blendIn: 0.2, // 기를 모으다 떼면 이 동작으로 돌아온다 (칼을 들어 올린 자리부터): 뒤로 감던 자세에서 0.2초 동안 섞어 나온다
  duration: GREAT_SLASH3.dur, hitAt: GREAT_SLASH3.hit, equip: 'greatSword', rate: 34, trail: [S3T.fix(0.42), S3T.fix(0.7)],
  fn(t, P, fx) {
    const u = S3T.at(t);
    twoHand(P, fx);
    // free: 칼끝이 몸 뒤로 가는 자세라 밀어내기를 끈다 (밀어내기가 칼을 뒤집는다). 대신 길을 머리 바깥으로 잡았다
    fx.grip = { free: true, ...edge(u, [[0, S3.edge], [0.3, -0.5], [0.4, -0.8], [0.55, -0.4], [0.7, -0.35], [0.84, 0.2], [1, 0]],
      gripPath(u, [0, ...R_SIDE], [0.3, ...DIAG_UP], [0.4, ...DIAG_UP],
        [0.55, ...DIAG_MID, 'in2'], [0.7, ...L_BACK, 'out2'], [0.84, ...L_BACK],
        [0.91, [0.02, 0.16, 0.16], [0.2, 0.6, 0.75]], [1, ...REST_G])), pole: guardIO(u, 0, 0.84) }; // 돌아갈 때는 칼을 들어 앞을 지나간다
    fx.trail = u > 0.42 && u < 0.7;
    body(P, u, [[0, S3.tw], [0.3, -0.8], [0.4, -0.8], [0.55, 0, 'in2'], [0.7, 0.7, 'out2'], [0.86, 0.65], [1, 0]], // 오른쪽으로 감았다가 베는 칼을 따라 왼쪽으로 돈다
      [[0, S3.lean], [0.3, -0.35], [0.4, -0.4], [0.55, 0.2, 'in2'], [0.7, 0.45, 'out2'], [0.86, 0.4], [1, 0]], // 젖혔다가 숙여 체중을 싣는다
      [[0, S3.low], [0.3, 0], [0.4, 0], [0.55, 0.45, 'in2'], [0.7, 0.6, 'out2'], [0.86, 0.55], [1, 0.1]],
      [[0, S3.wide], [0.3, 0.8], [0.55, 1.6], [0.88, 1.5], [1, 0]]);
    P['spine.rz'] = kf(u, [0, S3.rz], [0.3, 0]); // 2타에서 실어 둔 옆 기울기를 들어 올리며 푼다
  },
};

// 기 모은 3타: 3타를 하다가 칼을 다 들어 올린 때(raise, 3타의 0.36초)에 아직 공격을 누르고 있으면 이 동작으로 이어받는다 (main.js)
// 들어 올리기까지는 3타와 똑같고 → 기를 모으면서(부르르, 갈수록 세게) 몽둥이 강타처럼 허리·골반을 오른쪽 뒤로 천천히 크게 틀고 어깨·팔을 뒤로 보내
// 칼을 몸 뒤를 지나 왼쪽 뒤까지 감아 간다 → 다 감자마자 몸을 왼쪽 끝까지 크게 틀고 상체를 깊이 숙이며 벤다. 감을 때 몸은 뒤로 젖히지 않는다 (트는 힘으로 감는다)
// hold: 기를 모으는 동안 [이때부터, 이때까지]. 다 들어 올린 바로 뒤부터 모으기 시작해, 모으는 내내 칼을 천천히 몸 뒤로 감아 간다
export const GREAT_SLASH3C = { dur: 2.0, hit: 0.6, hold: [0.2, 0.52] };
GREAT_SLASH3C.raise = 0.3 * S3_KEYED; // 3타가 칼을 다 들어 올린 때 (초)
// 기 모은 3타는 벨 때 몸을 깊이 숙이고 낮게 앉으므로, 3타(DIAG_MID·L_BACK)보다 칼끝을 들어 두어야 땅을 긁지 않는다
const MID_LOW = [[0.0, 0.21, 0.22], [0.35, 0.22, 0.91]]; // 앞을 지나는 순간
const L_FAR = [[0.04, 0.17, 0.2], [0.3, 0.14, 0.94]]; // 벤 끝: 몸통을 왼쪽으로 2.3 (130°쯤) 틀었으므로 몸통 기준 앞이 발밑 기준 왼쪽 뒤다
// 몸 뒤로 감은 자세: 몸통을 오른쪽으로 2.5 (145°쯤) 틀어 칼을 몸 뒤를 지나 발밑 기준 왼쪽 뒤 위까지 돌려 보낸다.
// 몸통이 그만큼 돌았으므로 몸통 기준으로는 오른쪽 위를 향하게 두면 된다 (두 손은 가슴 앞 = 발밑 기준 등 뒤)
const DIAG_WIND = [[-0.1, 0.22, 0.17], [-0.86, 0.5, 0.1]];
ACTIONS.greatSlash3C = {
  duration: GREAT_SLASH3C.dur, hitAt: GREAT_SLASH3C.hit, equip: 'greatSword', rate: 34, trail: [0.53, 0.68],
  fn(u, P, fx) {
    twoHand(P, fx);
    const R = GREAT_SLASH3C.raise / GREAT_SLASH3C.dur; // 3타에서 이어받는 때 (여기까지는 3타와 같은 키)
    const [h0, h1] = GREAT_SLASH3C.hold;
    // 다 들어 올린 뒤(R) 기를 모으면서 칼을 천천히 몸 뒤로 감아 간다(→ h1). 다 감자마자 벤다
    const g = edge(u, [[0, S3.edge], [R, -0.5], [h1, -0.8], [0.6, -0.4], [0.68, -0.35], [0.84, 0.2], [1, 0]],
      gripPath(u, [0, ...R_SIDE], [R, ...DIAG_UP], [h1, ...DIAG_WIND],
        [0.6, ...MID_LOW, 'in2'], [0.68, ...L_FAR, 'out2'], [0.84, ...L_FAR],
        [0.91, [0.02, 0.16, 0.16], [0.2, 0.6, 0.75]], [1, ...REST_G]));
    // 모으는 동안 칼끝이 잘게 떨린다 (강베기와 같게)
    const q = kf(u, [h0, 0], [h0 + 0.1, 1], [h1 - 0.01, 1], [h1, 0]); // 감아 갈수록 세게
    const tr = Math.sin(u * GREAT_SLASH3C.dur * 90) * 0.04 * q;
    fx.grip = { free: true, ...g, dir: [g.dir[0] + tr, g.dir[1], g.dir[2] - tr * 0.5], pole: guardIO(u, 0, 0.84) };
    fx.trail = u > 0.53 && u < 0.68;
    // 감는 동안 천천히 몸을 뒤로 튼다 → 베며 베는 쪽(왼쪽)으로 끝까지 크게 틀고, 상체를 깊이 숙이며 낮게 앉아 체중을 싣는다
    body(P, u, [[0, S3.tw], [R, -0.8], [h1, -2.55], [0.6, 0.3, 'in2'], [0.68, 2.3, 'out2'], [0.84, 2.2], [1, 0]],
      [[0, S3.lean], [R, -0.35], [h1, 0.08], [0.6, 0.4, 'in2'], [0.68, 0.9, 'out2'], [0.84, 0.85], [1, 0]],
      [[0, S3.low], [R, 0], [h1, 0.45], [0.6, 0.35, 'in2'], [0.68, 0.55, 'out2'], [0.84, 0.5], [1, 0.1]],
      [[0, S3.wide], [R, 0.8], [h1, 1.4], [0.6, 1.7], [0.86, 1.6], [1, 0]]);
    P['spine.rz'] = kf(u, [0, S3.rz], [R, 0], [h1, 0.22], [0.6, -0.1, 'in2'], [0.68, -0.3, 'out2'], [0.84, -0.25], [1, 0]); // 감을 때 오른쪽으로, 벨 때 왼쪽으로 몸을 싣는다
  },
};

// 강베기 (대검): 대검을 머리 위로 들어 기를 모았다가(부르르) 땅을 내리찍는다
export const GREAT_STRIKE = { dur: 1.4, hit: 0.6, hold: [0.3, 0.48] };
// 강베기 칼 길 (진행도 u): 허리 옆 → 머리 위로 들어 모으기 → 내리찍기 → 평소 자세. 파쇄참도 이 길을 제 박자로 따라간다
function strikeGrip(u, tr) {
  const UP = [[-0.06, 0.25, 0.11], [-0.1, 0.95, -0.28]]; // 머리 위 (칼끝은 등 뒤로)
  const g = gripPath(u, [0, ...G], [0.3, ...UP], [0.48, ...UP],
    [0.6, [0.0, 0.09, 0.19], [0.02, 0.12, 0.99], 'in'],
    [0.74, [0.0, 0.075, 0.18], [0.02, -0.02, 1], 'out'], [1, ...G]);
  // free: 허리 옆에서 머리 위로 들어 기를 모으는 동안과 평소 자세로 돌아가는 동안은 밀어내지 않는다 (칼이 엉덩이에 스치면 밀어내기가 칼을 휙 뒤집는다)
  return { free: u < 0.5 || u > 0.84, pos: g.pos, dir: [g.dir[0] + tr, g.dir[1], g.dir[2] - tr * 0.5], twist: kf(u, ...STRIKE_TWIST), pole: guardIO(u, 0.3, 0.74) }; // twist: 내리찍을 때 날이 앞서게
}
ACTIONS.greatStrike = {
  duration: GREAT_STRIKE.dur, hitAt: GREAT_STRIKE.hit, equip: 'greatSword', rate: 34, trail: [0.5, 0.64],
  fn(u, P, fx) {
    twoHand(P, fx);
    // 모으는 동안 칼끝이 잘게 떨린다
    const q = kf(u, [GREAT_STRIKE.hold[0] - 0.02, 0], [GREAT_STRIKE.hold[0] + 0.03, 1], [GREAT_STRIKE.hold[1], 1], [GREAT_STRIKE.hold[1] + 0.02, 0]);
    const tr = Math.sin(u * GREAT_STRIKE.dur * 90) * 0.04 * q;
    fx.grip = strikeGrip(u, tr);
    fx.trail = u > 0.5 && u < 0.64;
    body(P, u, [[0, 0], [0.3, -0.25], [0.6, 0.05, 'in'], [1, 0]],
      [[0, 0], [0.3, -0.12], [0.48, -0.15], [0.6, 0.5, 'in'], [0.8, 0.5], [1, 0]],
      [[0, 0.1], [0.3, 0.05], [0.48, 0.15], [0.6, 0.75, 'in'], [0.82, 0.7], [1, 0.1]],
      [[0, 0], [0.3, 0.6], [0.6, 1], [0.85, 1], [1, 0]]);
  },
};

// 대회전 (Lv 35 액티브 SKILLS.greatSpin): 오른쪽 뒤로 당겼다가 대검을 오른쪽 옆으로 수평으로 쭉 뻗고, 키를 누르고 있는 동안 계속 돈다
// spin[0](진행도) 까지 당기고, 그때부터 돈다. 자세는 아래 WHIRL_IN·WHIRL_OUT 표에 초로 적는다
// from: 돌기 시작하는 때(초) · turn: 첫 바퀴의 빠르기(초), 한 바퀴에 두 번 벤다. 돌수록 빨라진다 (아래 whirlSpeed)
export const GREAT_WHIRL = { dur: 1.9, spin: [0.18, 0.82], turn: SKILLS.greatSpin.gap * 2 };
GREAT_WHIRL.from = GREAT_WHIRL.spin[0] * GREAT_WHIRL.dur;
// 원심력: 돈 바퀴 수에 비례해 빨라지다가 fastTurns 바퀴에서 fast 배로 멈춘다. 흐른 시간만으로 정해져 친구 화면에서도 똑같이 돈다
const { fast: FAST, fastTurns: FAST_N } = SKILLS.greatSpin;
const FAST_K = (FAST - 1) / FAST_N, FAST_T = GREAT_WHIRL.turn * Math.log(FAST) / FAST_K; // 한 바퀴마다 빨라지는 정도 · 상한에 닿는 때(돌기 시작한 뒤 초)
export const whirlSpeed = (turns) => 1 + FAST_K * Math.min(FAST_N, Math.max(0, turns)); // turns 바퀴 돈 때의 빠르기 (처음의 몇 배)
// 동작을 시작한 뒤 sec 초에 몇 바퀴 돌았는지 ↔ turns 바퀴를 도는 때(초)
export function whirlTurns(sec) {
  const t = Math.max(0, sec - GREAT_WHIRL.from);
  return t < FAST_T ? (Math.exp(FAST_K * t / GREAT_WHIRL.turn) - 1) / FAST_K : FAST_N + (t - FAST_T) * FAST / GREAT_WHIRL.turn;
}
export const whirlTime = (turns) => GREAT_WHIRL.from + (turns < FAST_N ? GREAT_WHIRL.turn * Math.log(1 + FAST_K * turns) / FAST_K : FAST_T + (turns - FAST_N) * GREAT_WHIRL.turn / FAST);
const SPIN_MAX = 60; // 가장 오래 도는 시간(초): 그 전에 마나가 떨어진다 (character.js LOOP_TIME 과 같게)
// 해머던지기처럼 돈다: 허리를 오른쪽으로 튼 채 두 팔을 가슴 앞으로 곧게 뻗어 칼을 오른쪽 옆에 수평으로 두고, 온몸을 칼 반대쪽(왼쪽)으로 눕혀 버틴다.
// 온몸 기울기는 root.rz 로: 도는 회전(root.ry) 안쪽이라 돌아도 늘 칼 반대쪽으로 기운다
const W0 = GREAT_WHIRL.from, W1 = W0 + 0.24; // 돌기 시작 → 도는 힘에 두 팔이 다 펴지고 몸이 눕는 때
const WHIRL_END = 0.45; // 멈추는 동작의 길이(초)
const W_PULL = [[-0.09, 0.1, 0.07], [-0.85, 0.05, -0.5]]; // 오른쪽 뒤로 깊이 당김
const W_OUT = [[-0.1, 0.09, 0.205], [-0.75, -0.25, 0.6]]; // 두 팔을 함께 끝까지 뻗음: 두 어깨에서 두 주먹까지 똑같이 먼 자리 (허리를 튼 만큼 발밑 기준으로는 칼이 오른쪽 옆, 도는 쪽보다 살짝 뒤처진다)
// 때(초)마다의 값. hip·knee 는 [오른다리, 왼다리]: 칼 쪽 오른다리는 뻗어 버티고 왼다리는 굽혀 몸무게를 싣는다
const WHIRL_IN = {
  grip: [[0, ...G], [0.12, [-0.09, 0.05, 0.07], [-0.72, -0.24, -0.65]], [W0, ...W_PULL], [W1, ...W_OUT]],
  twist: [[0, 0], [W0, -0.2], [W1 - 0.02, -3.14]],
  pole: [[0, 1], [W0, 0]], // 팔꿈치: 0 옆으로 벌림 · 1 평소 자세처럼 아래로 붙임
  pelvis: [[0, 0], [W0, -0.45], [W1, -0.4]], spine: [[0, 0], [W0, -0.75], [W1, -0.45]], head: [[0, 0], [W0, 0.9], [W1, 0.8]],
  tilt: [[0, 0], [W0, 0.1], [W1, -0.33, 'in']], bend: [[0, 0], [W0, 0.2], [W1, 0]],
  hipR: [[0, -0.07], [W0, -0.5], [W1, -0.1]], kneeR: [[0, 0.12], [W0, 0.95], [W1, 0.12]],
  hipL: [[0, -0.07], [W0, -0.5], [W1, -0.85]], kneeL: [[0, 0.12], [W0, 0.95], [W1, 1.45]],
  wideR: [[0, 0], [W0, 0.23], [W1, 0.5]], wideL: [[0, 0], [W0, 0.23], [W1, 0.26]],
};
const last = (keys) => keys[keys.length - 1].slice(1);
const from = (k) => [0, last(WHIRL_IN[k])[0]];
const WHIRL_OUT = {
  // 칼 무게에 끌려 앞까지 쓸고 나가다 버티고, 평소 자세로 거둔다
  grip: [[0, ...W_OUT], [0.13, [-0.01, 0.1, 0.2], [0.25, -0.22, 0.94]], 
    [0.24, [-0.08, 0.12, 0.17], [-0.6, -0.35, 0.7]], [0.33, [-0.12, 0.05, 0.13], [-0.86, -0.4, -0.1]], [WHIRL_END, ...G]], // 오른쪽 앞·옆을 거쳐 거둔다 (곧장 거두면 왼팔이 가슴에 묻힌다)
  twist: [[0, -3.14], [0.13, -3.14], [WHIRL_END, 0]],
  pole: [[0.15, 0], [WHIRL_END, 1]],
  pelvis: [from('pelvis'), [0.13, 0.05], [WHIRL_END, 0]], spine: [from('spine'), [0.13, 0.15], [WHIRL_END, 0]], head: [from('head'), [0.13, -0.1], [WHIRL_END, 0]],
  tilt: [from('tilt'), [0.13, -0.05], [0.24, 0]], bend: [from('bend'), [0.13, 0.35], [WHIRL_END, 0]],
  hipR: [from('hipR'), [0.13, -0.5], [WHIRL_END, -0.07]], kneeR: [from('kneeR'), [0.13, 0.9], [WHIRL_END, 0.12]],
  hipL: [from('hipL'), [0.13, -0.6], [WHIRL_END, -0.07]], kneeL: [from('kneeL'), [0.13, 1.05], [WHIRL_END, 0.12]],
  wideR: [from('wideR'), [0.13, 0.26], [WHIRL_END, 0]], wideL: [from('wideL'), [0.13, 0.26], [WHIRL_END, 0]],
};
// 이 다리 자세와 온몸 기울기에서 발목이 땅에 선 높이보다 얼마나 위인지 (엉덩이 높이 0.2807 · 다리뼈 0.1 씩: villager.js 뼈대)
const _f = new THREE.Vector3(), _fe = new THREE.Euler();
function footUp(P, s) {
  const e = (j) => _fe.set(P[`${j}.rx`] ?? 0, P[`${j}.ry`] ?? 0, P[`${j}.rz`] ?? 0);
  _f.set(0, -0.1, 0).applyEuler(e(`knee${s}`));
  _f.y -= 0.1;
  _f.applyEuler(e(`hip${s}`));
  _f.x += s === 'R' ? -0.0522 : 0.0522; _f.y -= 0.04;
  _f.applyEuler(e('pelvis'));
  _f.y += 0.2807 + (P['pelvis.py'] ?? 0);
  return _f.applyEuler(_fe.set(0, 0, P['root.rz'] ?? 0)).y - 0.0407;
}
function whirlPose(P, fx, K, t, ext, ph = 0, more = 0) {
  twoHand(P, fx);
  const at = (k) => kf(t, ...K[k]);
  const g = gripPath(t, ...K.grip);
  // 팔꿈치를 끝까지 펴는 것은 뻗는 만큼만 서서히 (늘 켜 두면 당길 때·거둘 때 팔꿈치가 한 장면에 튄다)
  fx.grip = { ...g, twist: lin(t, K.twist), free: true, pole: toGuardPole(at('pole')), reach: 0.85 + 0.12 * ext, reachR: 0.196 + 0.026 * ext, reachL: 0.196 + 0.026 * ext };
  // 왼발을 축으로 돌고, 칼 쪽 오른발은 한 바퀴에 두 번(벨 때마다) 땅을 차며 딛는다
  const kick = Math.sin(ph) ** 2 * ext;
  legs(P, 1, [at('hipR'), at('kneeR')], [at('hipL'), at('kneeL')]);
  P['hipR.rx'] -= 0.2 * kick; P['kneeR.rx'] += 0.6 * kick;
  const tilt = at('tilt') - more - 0.05 * Math.sin(ph) * ext; // 한 바퀴에 한 번 너울거린다
  const wR = at('wideR'), wL = at('wideL');
  P['hipR.rz'] = -wR; P['footR.rz'] = wR - tilt; P['hipL.rz'] = wL; P['footL.rz'] = -wL - tilt;
  P['pelvis.ry'] = at('pelvis'); P['spine.ry'] = at('spine'); P['head.ry'] = at('head');
  P['spine.rx'] = at('bend'); P['head.rx'] = -at('bend') * 0.5;
  P['root.rz'] = tilt;
  P['root.py'] = -Math.min(footUp(P, 'R'), footUp(P, 'L')); // 온몸을 눕혀도 낮은 쪽 발이 땅에 꼭 닿게
}
ACTIONS.greatWhirl = {
  duration: SPIN_MAX, hold: true, equip: 'greatSword', rate: 36, rootRate: 40,
  hitAt: Array.from({ length: Math.floor(whirlTurns(SPIN_MAX) * 2) }, (_, i) => whirlTime((i + 0.5) / 2) / SPIN_MAX), // 반 바퀴마다 한 번
  fn(_u, P, fx, sec) {
    const n = whirlTurns(sec), ph = TAU * n;
    whirlPose(P, fx, WHIRL_IN, sec, kf(sec, [W0 + 0.03, 0], [W1, 1]), ph, 0.08 * (whirlSpeed(n) - 1) / (FAST - 1)); // 빨라질수록 더 눕는다
    P['root.ry'] = ph; // 늘 한쪽으로
    fx.trail = sec > W0 + 0.04;
  },
};
// 떼면 돌던 바퀴를 마저 돌고 (main.js 가 바퀴가 끝난 때 넘긴다: 정면을 보고 있어 끊기지 않는다) 버티며 멈춘다
ACTIONS.greatWhirlEnd = {
  duration: WHIRL_END, equip: 'greatSword', rate: 36, rootRate: 40, blendOut: 0.6,
  fn(u, P, fx, sec) { whirlPose(P, fx, WHIRL_OUT, sec, kf(sec, [0, 1], [0.13, 0])); fx.trail = sec < 0.1; },
};
// 키를 뗀 때(el 초)에 돌던 바퀴가 끝나는 때(초). 돌기 전에 떼도 한 바퀴는 돈다
export const greatWhirlStop = (el) => whirlTime(Math.max(1, Math.ceil(whirlTurns(el) - 1e-9)));

// ── 2차 액티브 시안: 기를 모아 앞을 강하게 찌르기 (이름 가안 '대검 찌르기') ──
// ① 준비: 오른 허리에 쥔 칼을 앞으로 가로질러 왼 허리로 가져오며 몸을 왼쪽으로 튼다 (칼끝은 정면으로 겨눈다)
// ② 기 모으기: 낮게 앉아 왼쪽 뒤로 더 당기며 부르르 (칼끝으로 빛이 모인다)
// ③ 찌르기: 오른발을 크게 내딛으며 허리를 펴고 어깨를 들며 두 팔을 쭉 뻗어, 몸 왼쪽 줄을 따라 정면으로 곧게 찌른다
//    (허리는 왼쪽으로 튼 채: 팔이 짧아 허리를 정면으로 풀면 손이 왼쪽 줄에 닿지 않는다. 앞으로 뛰어드는 것은 main.js)
// ④ 뻗은 채 잠깐 멈춤(충격파) → ⑤ 평소 자세로
export const GREAT_THRUST = { dur: 1.7, hit: 0.58, hold: [0.18, 0.5], lunge: 2.4 }; // lunge: 찌르며 앞으로 밀고 나가는 거리(m, main.js 가 움직인다)
// 쥔 자리·칼 방향을 발밑 기준(x 왼쪽+ · y 위 · z 앞, 자리는 가슴 기준점에서)으로 적고 쥐기에 foot 으로 넘긴다:
// 허리를 얼마나 틀고 숙이든, 몸통이 목표 자세를 늦게 따라가든 칼은 여기 적은 대로 정면을 향한다
// 찌르는 줄: 손은 몸 왼쪽에 두고, 기를 다 모은 자리에서 정면으로 곧게 뻗는다. 칼도 처음부터 정면으로 겨눠
// 칼끝이 칼날 방향으로만 나간다 (옆으로 쓸지 않는다). 손이 몸 왼쪽 바깥이라 허리를 틀어도 칼이 몸통·머리를 지나지 않는다
const F_DEEP_P = [0.15, -0.06, -0.06];
const F_OUT_P = [0.14, -0.02, 0.42];
const F_LINE = [0, F_OUT_P[1] - F_DEEP_P[1], F_OUT_P[2] - F_DEEP_P[2]]; // 칼 방향: 정면
const F_CROSS = [[0.05, 0.1, 0.2], [0, -0.15, 1]]; // 오른쪽에서 왼쪽으로 가로지르며 앞을 지나는 때 (칼끝은 앞 살짝 아래)
const F_DRAW = [[0.17, -0.04, 0.02], F_LINE]; // 왼 허리 옆으로 가져와 찌를 줄로 겨눈다
const F_DEEP = [F_DEEP_P, F_LINE]; // 기를 다 모은 때: 왼쪽 엉덩이 뒤까지 깊이 당긴다
const F_OUT = [F_OUT_P, F_LINE]; // 다 뻗은 찌르기
// 고개를 발밑 기준으로 정면을 보며 down 만큼 숙인다. 머리는 몸통 기준으로 도는데(XYZ), 몸통을 크게 틀면 머리를 앞으로 되돌린 뒤의
// 'head.rx' 는 숙이기가 아니라 갸웃하기가 된다: 골반·몸통이 돈 것을 거꾸로 돌려 머리 세 값을 한꺼번에 구한다
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _eu = new THREE.Euler();
function torsoQ(P) {
  _qa.setFromEuler(_eu.set(P['pelvis.rx'] ?? 0, P['pelvis.ry'] ?? 0, P['pelvis.rz'] ?? 0));
  return _qa.multiply(_qb.setFromEuler(_eu.set(P['spine.rx'] ?? 0, P['spine.ry'] ?? 0, P['spine.rz'] ?? 0)));
}
const _v = new THREE.Vector3();
// 몸통 기준 쥔 자리·방향 [pos, dir] 을 발밑 기준으로 (목표 자세에서 몸통이 돈 만큼)
// w: 대검 평소 자세 몸통(GREAT_POSE: 오른쪽으로 틀고 숙임)으로 섞인 정도. 동작 재생기가 시작할 때는 앞 자세(평소 자세)에서 섞어 나오고
// 끝자락(BLEND_OUT~1)은 평소 자세로 섞어 넣는데, 이 섞임은 fn 다음에 일어나 P 에 없다: 빼고 돌리면 처음·끝에 칼이 평소 자리에서 76cm 어긋난다
const TORSO_KEYS = ['pelvis.rx', 'pelvis.ry', 'pelvis.rz', 'spine.rx', 'spine.ry', 'spine.rz'];
const _pm = {};
function fromTorso(P, [pos, dir], w = 0) {
  for (const k of TORSO_KEYS) _pm[k] = (P[k] ?? 0) + ((GREAT_POSE[k] ?? 0) - (P[k] ?? 0)) * w;
  const q = torsoQ(_pm);
  return [_v.set(...pos).applyQuaternion(q).toArray(), _v.set(...dir).applyQuaternion(q).toArray()];
}
// a → c 를 b 근처로 지나는 곡선 (b 를 지나도록 조절점을 둔 2차 베지에)
function curve(a, b, c, t) {
  return a.map((_, i) => { const m = 2 * b[i] - (a[i] + c[i]) / 2; return (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * m + t * t * c[i]; });
}
function headDown(P, down) {
  torsoQ(P).invert().multiply(_qb.setFromEuler(_eu.set(down, 0, 0)));
  _eu.setFromQuaternion(_qa, 'XYZ');
  P['head.rx'] = _eu.x;
  P['head.ry'] = _eu.y;
  P['head.rz'] = _eu.z;
}
// 칼날을 세운 채로 두는 자루 비틀기: 손이 쥔 방향이 장면마다 달라, 날 폭이 늘 위아래로 서도록 장면마다 재어 얻은 값 (lin 으로 읽음)
// (날이 양쪽에 있는 칼이라 π 만큼 돈 것은 같은 모습)
const THRUST_TWIST = [[0, 0], [0.04, 0], [0.06, -0.3], [0.08, -0.7], [0.1, -1], [0.12, -1.35], [0.14, -1.35], [0.16, -1.5], [0.18, -1.6],
  [0.22, -1.65], [0.24, -1.7], [0.26, -1.85], [0.28, -1.9], [0.3, -2.1], [0.32, -2.35], [0.34, -2.5], [0.37, -2.85], [0.4, -3.2], [0.44, -3.35],
  [0.48, -3.45], [0.52, -3.3], [0.54, -2.65], [0.56, -1.9], [0.58, -1.6], [0.78, -1.55], [0.8, -1.5], [0.82, -1.35], [0.84, -1.1], [0.86, -0.85],
  [0.88, -0.6], [0.9, -0.35], [0.92, -0.1], [0.94, 0], [1, 0]]; // 처음·끝은 평소 자세(비틀기 0)로 이어진다 // 끝은 평소 자세(비틀기 0)로 이어지게 0 으로 모은다
const THRUST_LOW = [[0, 0.1], [0.18, 0.55], [0.5, 0.85], [0.58, 0.35], [0.76, 0.4], [1, 0.1]]; // 무릎 굽혀 낮추기 (body · 다리가 함께 쓴다)
ACTIONS.greatThrust = {
  duration: GREAT_THRUST.dur, hitAt: GREAT_THRUST.hit, equip: 'greatSword', rate: 34, trail: [0.52, 0.62],
  fn(u, P, fx, sec = u * GREAT_THRUST.dur) {
    twoHand(P, fx);
    const [h0, h1] = GREAT_THRUST.hold;
    // 왼쪽으로 감으며 낮게 → 찌르며 오른쪽으로 풀고 앞으로 숙인다
    body(P, u, [[0, 0], [h0, 1.3], [h1, 2.0], [0.58, 0.86, 'in2'], [0.76, 0.86], [1, 0]],
      [[0, 0], [h0, 0.45], [h1, 0.75], [0.58, 0.4, 'in2'], [0.76, 0.4], [1, 0]], // 모을 때 숙여 웅크리고, 찌를 때는 허리를 펴며 뻗는다
      THRUST_LOW,
      [[0, 0], [h0, 1.1], [h1, 1.1], [0.58, 0.4], [0.9, 0.4], [1, 0]]); // 다리 벌림: 기 모으는 동안은 그대로 (바뀌면 디딘 발이 미끄러진다)
    // 기를 모으는 동안은 골반을 그대로 두고 위 몸통만 더 튼다: 다리는 골반에 붙어 있어 골반이 돌면 디딘 두 발이 땅 위에서 함께 돈다
    const twAll = P['pelvis.ry'] + P['spine.ry'];
    P['pelvis.ry'] = kf(u, [0, 0], [h0, 0.52], [h1, 0.52], [0.58, 0.34, 'in2'], [0.76, 0.34], [1, 0]);
    P['spine.ry'] = twAll - P['pelvis.ry'];
    // 다리: 기를 모을 때는 오른발을 앞에 두고 왼발을 뒤로 빼 두 무릎을 굽혀 뒷발에 무게를 싣고(STANCE),
    // 찌를 때는 오른발을 크게 앞으로 내딛고 왼다리는 뒤로 쭉 뻗는다(LUNGE).
    // legs() 는 무릎 굽히기(crouch)를 새로 정하며 상체 숙임(spine.rx)도 덮어쓰므로, 숙임은 지켜 두었다가 되돌린다
    const lean = P['spine.rx'];
    const b = kf(u, [h1, 0], [0.58, 1, 'in2']);
    // 두 다리 높이(0.1·cos 엉덩이 + 0.1·cos(엉덩이+무릎))를 똑같이 0.15 로 맞춰 두 발이 함께 땅을 딛는다 (짧은 다리는 공중에 뜬다)
    const STANCE = [[-0.9, 1.4], [0.5, 0.4]];
    const LUNGE = [[-1.2, 1.4], [0.65, 0.35]]; // 두 다리 높이 0.134 로 같게
    const leg = (i, j) => STANCE[i][j] + (LUNGE[i][j] - STANCE[i][j]) * b;
    legs(P, kf(u, [0, 0], [h0, 1], [0.8, 1], [1, 0]), [leg(0, 0), leg(0, 1)], [leg(1, 0), leg(1, 1)], kf(u, ...THRUST_LOW));
    P['spine.rx'] = lean;
    P['spine.rz'] = kf(u, [0, 0], [h0, -0.12], [h1, -0.15], [0.58, 0]);
    // 찌를 때 두 어깨를 들어 올린다(칼을 쥔 오른어깨를 더): 어깨째 몸을 실어 역동적으로 찌른다
    // (어깨를 앞뒤로는 옮기지 않는다: 한쪽만 1cm 내밀어도 그 팔이 자루 쪽으로 다가가 도로 굽는다)
    const sh = kf(u, [h1, 0], [0.58, 1, 'in2'], [0.76, 1], [0.9, 0]);
    P['shoulderR.py'] = 0.045 * sh;
    P['shoulderL.py'] = 0.03 * sh;
    // 고개: 정면을 보며 턱을 당겨 숙인 채 노려본다 (body() 는 숙인 만큼 머리를 되들어 고개가 들려 보였다)
    headDown(P, kf(u, [0, 0], [h0, 0.4], [h1, 0.45], [0.58, 0.4], [0.76, 0.4], [1, 0]));
    // 몸 전체를 살짝 뒤로 뺐다가(활시위) 찌를 때 앞으로 쏟아진다 (나아가는 것은 main.js 가 따로).
    // 발도 몸과 함께 옮겨지므로 기를 모으는 동안 많이 빼면 디딘 두 발이 땅 위에서 미끄러진다: 3cm 만
    P['root.pz'] = (P['root.pz'] ?? 0) + kf(u, [0, 0], [h0, -0.02], [h1, -0.03], [0.58, 0.1, 'in2'], [0.76, 0.08], [1, 0]);
    // 칼: 발밑 기준 길로 쥔다. 처음·끝의 평소 자세(REST_G·RET_FRONT)는 몸통 기준 값이라 지금 몸통이 돈 만큼 돌려 발밑 기준으로
    const calm = Math.max(1 - sm(Math.min(1, sec / BLEND_IN), 0, 1), sm(u, BLEND_OUT, 1)); // 평소 자세로 섞인 정도 (시작·끝)
    const rest = fromTorso(P, REST_G, calm), ret = fromTorso(P, RET_FRONT, calm);
    const ext = kf(u, [h1 + 0.02, 0], [0.58, 1], [0.76, 1], [0.86, 0]); // 팔을 끝까지 펴는 정도 (손이 빠르게 나가는 동안 함께 펴지게: 손이 선 뒤에 펴면 팔꿈치만 따로 툭 펴진다)
    // 가로지르기·돌아가기는 가운데 키에서 멈추지 않고 한 번에 이어지게 (빨라지며 → 느려지며): 키마다 멈추면 두 토막으로 끊기고
    // 짧은 동안 남은 길을 가느라 칼끝이 찌르기보다 몇 배 빠르게 휙 돈다. 가운데 키의 때는 두 토막 길이에 맞춰 나눴다 (앞 토막이 길다)
    const g = gripPath(u, [0, ...rest], [h0 * 0.7, ...F_CROSS, 'in2'], [h0, ...F_DRAW, 'out2'], [h1, ...F_DEEP],
      [0.58, ...F_OUT, 'in2'], [0.76, ...F_OUT], [0.81, ...ret, 'in2'], [1, ...rest, 'out2']);
    // 손 자리는 칼 방향과 따로, 가운데 자리를 지나는 곡선 하나로 S자 빠르기로 잇는다: 칼 방향에 맞춘 키 때로 손 자리까지 나누면
    // 손이 앞 토막에서는 거의 안 가다가 가운데 키를 지나자마자 한 장면에 4~5cm 씩 가, 짧은 팔이 한 장면에 40° 넘게 휙 돈다
    if (u < h0) g.pos = curve(rest[0], F_CROSS[0], F_DRAW[0], sm(u, 0, h0));
    else if (u > 0.76) g.pos = curve(F_OUT[0], ret[0], rest[0], sm(u, 0.76, 1));
    const q = kf(u, [h0, 0], [h0 + 0.08, 1], [h1 - 0.02, 1], [h1 + 0.04, 0]); // 모을수록 세게 떨린다 (찌르기 시작까지 이어지며 잦아든다: 떨림이 먼저 끝나면 한 번 멈칫해 보인다)
    const tr = Math.sin(u * GREAT_THRUST.dur * 90) * 0.035 * q;
    fx.grip = { free: true, foot: true, pos: g.pos, dir: [g.dir[0] + tr, g.dir[1] + tr * 0.6, g.dir[2]],
      twist: lin(u, THRUST_TWIST), // 칼날을 세운 채로 모았다가 그대로 찌른다
      // 찌를 때만 팔꿈치를 끝까지 편다: 두 손 쥐기는 원래 손이 0.196 보다 멀면 가슴 쪽으로 당기고(reachR·reachL),
      // 팔 길이의 85% 부터 덜 펴(reach) 팔꿈치가 굽어 있다. 거의 다 편 팔은 손이 조금만 움직여도 팔꿈치가 크게 꺾이므로
      // 동작 내내 켜 두면 기를 모을 때·돌아갈 때 팔꿈치가 한 장면에 30~40° 튄다: 찌르는 동안에만 서서히 켜고 끈다
      pole: guardIO(u, h0, 0.76), reach: 0.85 + 0.14 * ext, reachR: 0.196 + 0.024 * ext, reachL: 0.196 + 0.024 * ext,
      // 왼손은 위에서 내려와 자루를 감싼다: 몸을 왼쪽으로 튼 채 칼을 정면으로 겨누면 기본 감싸는 방향과 칼이 나란해져 왼손이 휙 돈다
      sideL: [-0.3, -1, 0], sideLW: kf(u, [0, 0], [0.06, 1], [0.88, 1], [1, 0]) };
    fx.trail = u > 0.52 && u < 0.62;
  },
};

// 날이 앞서게 자루 둘레로 비트는 값: 칼끝이 움직이는 방향을 장면마다 재어, 날 면이 그 방향과 나란하도록 맞춘 값
// (날이 양쪽에 있는 칼이라 π 만큼 돈 것은 같은 모습: 더블 점프·회전베기가 -π 로 끝나도 평소 자세와 같다)
// DASH·STRIKE 는 u(0~1), AIR 는 누른 뒤 흐른 초, SLAM 은 동작 초
const AIR_TWIST = [[0, 0.04], [0.033, 0.2], [0.05, 0.21], [0.067, 0.03], [0.1, -1.86], [0.117, -1.89], [0.15, -1.58], [0.183, -1.17], [0.217, -0.51], [0.267, -0.51], [0.283, -0.8], [0.333, -1.08], [0.35, -1.11], [0.383, -1.05], [0.5, -1.05], [0.533, -0.98], [0.617, -0.95], [0.717, -1.08], [0.75, -0.98], [0.767, -0.85], [0.817, -0.2], [0.85, 0], [1, 0]];
const SLAM_TWIST = [[0, 0], [0.217, 0], [0.233, 0.44], [0.25, 0.5], [0.267, -0.37], [0.283, -0.88], [0.3, -1], [0.317, -0.94], [0.367, -0.41], [0.417, -0.02], [0.5, -0.02], [0.517, -0.22], [0.533, -0.83], [0.55, -1.29], [0.583, -0.96], [0.6, -0.85], [0.633, -0.74], [0.667, -0.44], [0.75, -0.55], [0.783, -0.09], [0.8, 0], [1.4, 0]];
// (잰 값은 장면마다 앞뒤로 흔들려 손목이 한 장면에 30~40도씩 휙휙 비틀렸다: 같은 흐름을 따라가되 고르게 편 값)
const STRIKE_TWIST = [[0, 0], [0.405, 0], [0.5, -1.65], [0.57, -1.75], [0.72, 0], [1, 0]]; // kf 로 읽는다 (키 사이를 부드럽게)

// ── 대검 대시·점프·더블 점프 공격 (마나를 쓰지 않는다 · 맞는 자리·세기는 client/src/great.js) ──
// 머리가 커서 칼을 머리 바로 위로 세우면 머리를 뚫는다: 치켜들 때는 오른 어깨 위로 비스듬히 넘긴다 (RAISE_R: 칼끝은 오른 어깨 너머 뒤로)
const RAISE_R = [[-0.21, 0.26, 0.12], [-0.85, 0.42, -0.32]];
// 내려벨 때는 머리 오른쪽 앞을 지나 앞으로 내려온다 (DOWN1 → DOWN2)
const DOWN1 = [[-0.17, 0.3, 0.2], [-0.5, 0.75, 0.45]];
const DOWN2 = [[-0.06, 0.27, 0.26], [-0.05, 0.7, 0.72]];

// 대시 공격: 달려가며 1타처럼 오른쪽 아래에서 왼쪽 위로 두 손으로 비스듬히 올려벤다 (칼 길·비틀기는 1타와 같고, 다리만 크게 뛰어든다)
// 앞으로 뛰어드는 것은 main.js 가 움직여 준다
// 키는 0.8초짜리로 재어 두었다. 왼쪽 위로 올려벤 끝에서 평소 자세로 돌아가는 길(0.8 → 1)만 0.16초에서 0.41초로 늘였다
// (짧으면 칼이 앞을 지나 아래로 한 번에 휙 돌아 튀어 보인다). keyed: 뛰어드는 거리는 키 길이로 잰다 (main.js)
const DT = stretchBack(0.8, 0.8, 1.05);
export const GREAT_DASH = { dur: DT.dur, hit: DT.fix(0.4), combo: DT.fix(0.7), keyed: 0.8 }; // combo: 누르고 있으면 여기(벤 끝 자세)서 2타로 (great.js)
ACTIONS.greatDash = {
  duration: GREAT_DASH.dur, hitAt: GREAT_DASH.hit, equip: 'greatSword', rate: 36, rootRate: 120, trail: [DT.fix(0.28), DT.fix(0.58)],
  fn(t, P, fx) {
    const u = DT.at(t);
    twoHand(P, fx);
    fx.grip = edge(u, [[0, 0], [0.18, 0.6], [0.3, 0.9], [0.34, 0.8], [0.4, 0.45], [0.44, 0.8], [0.5, 1.1], [0.8, 0.8], [1, 0]],
      gripPath(u, [0, ...REST_G], [0.18, ...LOW_R], [0.4, [0, 0.12, 0.18], [0.05, 0.32, 1], 'in'],
        [0.58, ...L_HIGH, 'out'], [0.8, ...L_HIGH], [0.9, [-0.05, 0.1, 0.15], [-0.6, 0.15, 0.78]], [1, ...REST_G]));
    fx.grip.pole = guardIO(u, 0.18, 0.8);
    fx.trail = u > 0.28 && u < 0.58;
    // 뛰어드는 다리: 오른발로 박차고 왼무릎을 끌어올렸다가, 벨 때 왼발을 크게 내딛고 무릎을 깊이 굽힌다
    const k = kf(u, [0.28, 0], [0.42, 1, 'in'], [0.84, 1], [1, 0]);
    legs(P, 1, [kf(u, [0, 0.3], [0.26, 0.6], [0.42, 0.35], [1, 0]), kf(u, [0, 0.5], [0.26, 0.95], [0.42, 1.2], [1, 0.1])],
      [kf(u, [0, -0.4], [0.26, -0.95], [0.42, -1.3], [1, -0.1]), kf(u, [0, 0.5], [0.26, 1.1], [0.42, 1.7], [1, 0.15])]);
    wideStance(P, 0.6 * k);
    // 낮게 숙여 오른쪽으로 감았다가, 몸을 펴 올리며 왼쪽으로 푼다 (1타와 같게)
    const tw = kf(u, [0, 0], [0.18, -1.3], [0.4, 0.3, 'in'], [0.58, 1.5, 'out'], [0.8, 1.35], [1, 0]);
    P['pelvis.ry'] = tw * 0.4;
    P['spine.ry'] = tw * 0.6;
    P['head.ry'] = -tw * 0.8;
    P['spine.rx'] = kf(u, [0, 0.15], [0.18, 0.55], [0.4, 0.2, 'in'], [0.58, -0.3], [0.8, -0.2], [1, 0]);
    P['head.rx'] = -0.5 * P['spine.rx'] + kf(u, ...HEAD1); // 1타처럼 조금 더 숙인다
    P['spine.rz'] = kf(u, [0, 0], [0.18, 0.25], [0.4, 0, 'in'], [0.58, -0.28, 'out'], [0.8, -0.22], [1, 0]);
    P['root.py'] = (P['root.py'] ?? 0) + kf(u, [0, 0], [0.22, 0.1], [0.42, 0]); // 박차고 뛰어든다
  },
};

// 점프 공격: 뛰어오른 높이를 그대로 이어받아(offset), 누른 순간(sec0)부터 칼을 오른 어깨 위로 넘겼다가 앞 아래로 곧게 내려벤다
export const GREAT_AIR = { dur: 1.2, after: 0.3, extra: 1.2 - 0.95 }; // extra: 점프(0.95초)보다 긴 만큼 (main.js 가 남은 시간에 더한다)
ACTIONS.greatAir = {
  duration: GREAT_AIR.dur, equip: 'greatSword', rate: 36, rootRate: 120, hitAfter: GREAT_AIR.after, offset: 0.15,
  fn(u, P, fx, sec, sec0) {
    ACTIONS.jump.fn(Math.min(1, sec / 0.95), P);
    twoHand(P, fx);
    const s0 = sec0 || 0.15;
    const h = s0 + GREAT_AIR.after; // 타격
    const r = Math.min(s0 + 0.85, GREAT_AIR.dur - 0.03); // 평소 자세로 돌아온 때
    const hold = Math.min(h + 0.25, r - 0.15);
    const t = sec - s0; // 누른 뒤 흐른 초 (비틀기 표는 이것으로)
    const g = edgeLin(t, AIR_TWIST,
      gripPath(sec, [0, ...REST_G], [s0, ...REST_G], [s0 + 0.16, ...RAISE_R], [h - 0.12, ...RAISE_R],
        [h - 0.07, ...DOWN1], [h - 0.03, ...DOWN2, 'in'],
        [h, [-0.01, 0.13, 0.21], [0.0, 0.1, 1]], // 앞으로 내려벤다
        [h + 0.1, [0.0, 0.05, 0.18], [0.02, -0.45, 0.9], 'out'], // 칼끝이 앞 아래까지 (땅에 박히지 않게 비스듬히)
        [hold, [0.0, 0.05, 0.18], [0.02, -0.45, 0.9]],
        [hold + (r - hold) * 0.5, [-0.05, 0.1, 0.15], [-0.6, 0.15, 0.78]], [r, ...REST_G])); // 돌아갈 때는 칼을 들어 앞을 지나간다 (낮게 지나가면 땅을 판다)
    // 벤 뒤 돌아가는 동안은 비틀기를 고르게 풀어 평소 자세로 돌아올 때(r) 0 이 되게 한다:
    // 늦게 누르면 표가 다 풀리기 전에 동작이 끝나, 대기 자세로 넘어가는 순간 칼이 한 번에 휙 돈다
    if (sec > hold) g.twist = lin(hold - s0, AIR_TWIST) * kf(sec, [hold, 1], [r, 0]);
    fx.grip = { free: true, ...g, pole: toGuardPole(kf(sec, [hold, 0], [r, 1])) };
    fx.trail = sec > h - 0.1 && sec < h + 0.1;
    // 치켜들 때 오른쪽으로 감았다가 내려벨 때 풀며 숙여 몸을 싣는다
    const tw = kf(sec, [s0, 0], [s0 + 0.16, -0.9], [h - 0.12, -0.9], [h, 0.1, 'in'], [hold, 0.1], [r, 0]);
    P['pelvis.ry'] = tw * 0.4;
    P['spine.ry'] = tw * 0.6;
    P['head.ry'] = -tw * 0.8;
    P['spine.rx'] += kf(sec, [s0, 0], [s0 + 0.16, -0.15], [h - 0.12, -0.15], [h, 0.35, 'in'], [hold, 0.3], [r, 0]);
    P['head.rx'] = -0.5 * P['spine.rx'];
  },
};

// 더블 점프 공격: 공중제비를 돌며 칼을 오른 어깨 위로 비스듬히 치켜들었다가, 착지하는 순간 오른쪽 위에서 왼쪽 아래로
// 대각선으로 크게 베어 내리고(3타와 같은 대각선 면), 무릎을 깊이 굽혀 버틴다
const SL_UP = [[-0.2, 0.29, 0.14], [-0.7, 0.68, 0.2]]; // 두 손은 머리 오른쪽 위, 칼끝은 오른 어깨 너머 위로
const SL_MID = [[-0.03, 0.17, 0.23], [0.2, -0.05, 0.98]]; // 앞을 지나는 순간 (맞는 때)
const SL_END = [[-0.04, 0.1, 0.2], [0.42, -0.28, 0.86]]; // 베어 낸 끝: 두 손은 몸 한가운데보다 살짝 오른쪽 가슴 앞, 칼끝은 앞 아래로. 몸통을 왼쪽으로 크게 틀어 발밑 기준으로 왼쪽 아래를 벤다 (손을 왼쪽으로 보내면 오른팔이 가슴을 가로질러 두 팔이 엇갈린다)
const SLAM_F = 0.85; // 공중제비 길이
const SLAM_TL = 0.74 * SLAM_F; // 발이 땅에 닿는 때
export const GREAT_SLAM = { dur: 1.4, land: SLAM_TL };
ACTIONS.greatSlam = {
  duration: GREAT_SLAM.dur, hitAt: (SLAM_TL + 0.02) / GREAT_SLAM.dur, equip: 'greatSword', rate: 36, rootRate: 18, offset: 0.2, trail: [(SLAM_TL - 0.1) / 1.4, (SLAM_TL + 0.12) / 1.4],
  fn(u, P, fx, sec, sec0) {
    const TL = SLAM_TL;
    ACTIONS.flip.fn(Math.min(1, sec / SLAM_F), P);
    twoHand(P, fx);
    const s0 = Math.min(sec0 || 0.2, TL - 0.25);
    // 비틀기 표는 0.2초에 누른 것으로 재었다. 표는 치켜들 때(0.217~0.417)와 내려벨 때(0.5~0.8) 두 덩어리이고 그 사이는 0 이다.
    // 치켜드는 덩어리는 누른 때부터 칼 길과 같은 초로, 내려베는 덩어리는 착지 때에 맞춘 초로 따로 읽어 더한다:
    // 한 시계로 늘이고 줄이면 손이 자루를 감싸는 방향이 뒤집히는 장면과 표가 어긋나 칼이 한 장면에 50° 넘게 비틀리고,
    // 늦게 눌러 치켜든 채 기다릴 틈이 없으면 표를 한 장면에 건너뛰어 또 비틀린다
    const RAISE_END = 0.45, STRIKE_FROM = TL - 0.15;
    const twist = lin(Math.min(0.2 + (sec - s0), RAISE_END), SLAM_TWIST) + lin(Math.max(sec, STRIKE_FROM), SLAM_TWIST) - lin(RAISE_END, SLAM_TWIST);
    fx.grip = { free: true, ...gripPath(sec, [0, ...G], [s0, ...G], [s0 + 0.08, [-0.15, 0.15, 0.1], [-0.95, 0.1, -0.3]], [s0 + 0.15, ...SL_UP], // 오른쪽 옆으로 돌려 올린다 (곧장 올리면 칼이 휙 뒤집힌다) [TL - 0.1, ...SL_UP],
        [TL + 0.02, ...SL_MID, 'in'], // 착지하며 대각선으로 베어 내린다
        [TL + 0.14, ...SL_END, 'out'], [TL + 0.45, ...SL_END],
        [TL + 0.6, [0.02, 0.16, 0.16], [0.2, 0.6, 0.75]], [TL + 0.68, [-0.1, 0.1, 0.12], [-0.9, 0.3, 0.3]], [GREAT_SLAM.dur, ...REST_G]), twist, pole: toGuardPole(kf(sec, [TL + 0.45, 0], [GREAT_SLAM.dur, 1])) }; // 끝은 다른 공격처럼 REST_G (G 로 끝내면 대기 자세로 넘어갈 때 칼이 튄다) // 돌아갈 때는 칼을 들어 앞을 지나 오른쪽 옆으로 내린다
    fx.trail = sec > TL - 0.1 && sec < TL + 0.14;
    // 치켜들 때 허리를 오른쪽으로 감았다가, 베는 칼을 따라 왼쪽으로 푼다
    const tw = kf(sec, [s0, 0], [s0 + 0.15, -0.7], [TL - 0.1, -0.7], [TL + 0.02, 0.2, 'in'], [TL + 0.14, 1.6, 'out'], [TL + 0.45, 1.5], [GREAT_SLAM.dur, 0]);
    P['pelvis.ry'] = tw * 0.4;
    P['spine.ry'] = tw * 0.6;
    P['head.ry'] = -tw * 0.8;
    // 벤 뒤: 두 무릎을 깊이 굽히고 상체를 숙여 버텼다가 일어난다
    const k = kf(sec, [TL - 0.08, 0], [TL + 0.04, 1], [TL + 0.45, 1], [GREAT_SLAM.dur, 0]);
    if (k > 0) {
      const land = kf(sec / SLAM_F, [0.6, 0], [0.74, 0.3], [0.84, 0.42], [1, 0]);
      legs(P, k, [-0.35, 1.3], [-1.0, 1.4], land);
      P['spine.rx'] = (P['spine.rx'] ?? 0) * (1 - k) + 0.5 * k;
      P['head.rx'] = -0.5 * P['spine.rx'];
      wideStance(P, 0.8 * k);
    }
  },
};

// ── 파쇄참 (Lv 40 액티브 SKILLS.greatCrash): 대검을 머리 위로 들고 기를 모았다가, 앞으로 뛰어올라 내려앉는 순간 땅을 세로로 내려 벤다 ──
// 초: up 다 든 때 · leap 발이 떠 있는 동안 (나아가는 것은 main.js) · hit 땅에 닿는 때 · stay 박힌 채 버티는 끝 · dur 길이
export const GREAT_CRASH = { up: 0.3, leap: [0.5, 1.08], hit: 1.1, stay: 1.42, dur: 1.8 };
// 파쇄참 칼 길 (진행도 v: 강베기와 같은 눈금 · 0.3 다 듦 · 0.48 베기 시작 · 0.6 땅에 닿음 · 0.74 박힌 채 · 1 평소 자세)
// 머리 위가 아니라 머리 오른쪽 옆으로 든다: 두 손은 오른 어깨 위, 칼끝은 오른 어깨 너머 뒤로 깊이 눕힌다 (머리 위로 곧게 들면 내려올 때 칼이 머리를 지난다)
// 거기서 오른 어깨 위를 넘어 앞 왼쪽 아래로, 곧은 세로가 아니라 살짝 비스듬한 한 줄로 내려 벤다
const CRASH_UP = [[-0.18, 0.24, 0.12], [-0.8, 0.6, -0.1]];
const CRASH_BACK = [[-0.18, 0.24, 0.12], [-0.85, 0.35, -0.45]]; // 뛰어오른 동안 칼끝을 등 뒤로 더 깊이 넘긴다 (몸을 활처럼 젖히며 끝까지 당긴 자세)
const CRASH_OVER = [[-0.18, 0.27, 0.18], [-0.4, 0.88, 0.28]]; // 오른 어깨 위를 넘는 순간: 칼이 머리 오른쪽 바깥으로 지나가게
const CRASH_HIT = [[0.02, 0.09, 0.19], [0, 0.1, 0.99]];
const CRASH_DOWN = [[0.03, 0.075, 0.18], [0.02, -0.04, 1]];
const CRASH_TWIST = [[0, 0], [0.3, 0], [0.48, -0.6], [0.545, -0.8], [0.565, -1], [0.6, -1.05], [0.64, -1.3], [0.74, -1.3], [0.9, 0], [1, 0]]; // 자루 둘레 비틀기: 내리벨 때 면이 아니라 날이 앞서게 (화면에서 재어 맞춘 값). 땅에 박힌 채 버티는 동안도 날을 세워 둔다 (풀면 칼이 면으로 눕는다)
// 허리 비틀기 (초): 오른쪽(-)으로 감았다가 왼쪽(+)으로 푼다
const CRASH_TW = [[0, 0], [GREAT_CRASH.up, -0.3], [GREAT_CRASH.leap[1] - 0.15, -0.4], [GREAT_CRASH.hit, 0.1, 'in'], [GREAT_CRASH.stay, 0.08], [GREAT_CRASH.dur, 0]];
function crashGrip(v, tr) {
  const g = gripPath(v, [0, ...G], [0.12, [-0.12, 0.12, 0.1], [-0.85, -0.1, -0.5]], [0.3, ...CRASH_UP], [0.48, ...CRASH_BACK], [0.54, ...CRASH_OVER, 'in'],
    [0.6, ...CRASH_HIT], [0.74, ...CRASH_DOWN, 'out'], [1, ...G]);
  // free: 칼끝이 몸 뒤로 가는 자세라 밀어내지 않는다 (밀어내기가 칼을 뒤집는다). 대신 길을 머리 바깥으로 잡았다
  return { free: true, pos: g.pos, dir: [g.dir[0] + tr, g.dir[1], g.dir[2] - tr * 0.5], twist: lin(v, CRASH_TWIST), pole: guardIO(v, 0.3, 0.74) };
}
ACTIONS.greatCrash = {
  duration: GREAT_CRASH.dur, hitAt: GREAT_CRASH.hit / GREAT_CRASH.dur, equip: 'greatSword', rate: 36, rootRate: 60, trail: [(GREAT_CRASH.leap[1] - 0.12) / GREAT_CRASH.dur, (GREAT_CRASH.hit + 0.05) / GREAT_CRASH.dur],
  fn(u, P, fx) {
    const { up, leap: [T0, TL], hit, stay, dur } = GREAT_CRASH, sec = u * dur;
    twoHand(P, fx);
    const s = Math.min(1, Math.max(0, (sec - T0) / (TL - T0))), air = 4 * s * (1 - s), k = sm(air, 0, 0.35);
    // 칼: 머리 오른쪽 옆으로 들어 칼끝을 뒤로 보낸 채 뛰어올랐다가, 내려앉기 직전부터 왼쪽 아래로 살짝 비스듬히 내리벤다
    const v = lin(sec, [[0, 0], [up, 0.3], [TL - 0.15, 0.48], [hit, 0.6], [hit + 0.12, 0.74], [stay, 0.74], [dur, 1]]);
    const q = kf(sec, [up - 0.05, 0], [up + 0.05, 0.6], [T0 - 0.03, 1.2], [T0 + 0.03, 0]); // 모을수록 세게 떨린다
    fx.grip = crashGrip(v, Math.sin(sec * 90) * 0.04 * q);
    // 들며 허리를 오른쪽으로 감았다가, 내리베며 왼쪽으로 풀어 칼에 몸을 싣는다
    const tw = kf(sec, ...CRASH_TW);
    P['pelvis.ry'] = tw * 0.4; P['spine.ry'] = tw * 0.6; P['head.ry'] = -tw * 0.8;
    P['spine.rz'] = kf(sec, [0, 0], [up, 0.1], [TL - 0.15, 0.14], [hit, -0.14, 'in'], [stay, -0.1], [dur, 0]);
    fx.trail = sec > TL - 0.12 && sec < hit + 0.05;
    legs(P, kf(sec, [0, 0], [up, 0.45], [T0 - 0.07, 1], [T0 + 0.05, 0, 'in']), [-0.85, 1.5], [-1.05, 1.5], 0.1); // 모으며 깊이 눌러 앉았다가 박차고 오른다
    wideStance(P, kf(sec, [0, 0], [up, 0.9], [T0, 0.9], [T0 + 0.1, 0.2], [dur, 0]));
    P['root.py'] = air * 0.85;
    P['root.rx'] = kf(sec, [T0, 0], [T0 + 0.18, -0.12], [TL - 0.16, -0.1], [TL - 0.06, 0.2, 'in'], [hit, 0]); // 오르며 몸을 뒤로 젖혔다가, 내리베며 앞으로 쏟아진다
    P['hipL.rx'] -= 1.0 * k; P['kneeL.rx'] += 1.3 * k; P['hipR.rx'] += 0.45 * k; P['kneeR.rx'] += 1.3 * k; // 왼무릎은 앞으로 끌어올리고 오른발은 뒤로
    P['footL.rx'] += 0.3 * k; P['footR.rx'] += 0.35 * k;
    const since = sec - hit, jolt = since > 0 ? Math.sin(since * 60) * Math.exp(-since * 12) : 0; // 땅을 찍은 울림
    P['spine.rx'] += kf(sec, [0, 0], [up, 0.04], [T0 - 0.07, 0.3], [T0 + 0.2, -0.48], [TL - 0.12, -0.55], [hit, 0.4, 'in'], [stay, 0.4], [dur, 0]); // 활처럼 젖혔다가 접는다
    const g = kf(sec, [TL - 0.2, 0], [TL - 0.02, 0.6, 'in'], [hit + 0.05, 1, 'out'], [stay, 1], [dur - 0.04, 0]); // 내려오며 두 발을 뻗어 딛고, 닿으면서 주저앉는다
    if (g > 0) { // 내려앉아 깊이 굽힌 채 버텼다가 일어난다
      const lean = P['spine.rx'], keep = ['hipL.rx', 'kneeL.rx', 'footL.rx', 'hipR.rx', 'kneeR.rx', 'footR.rx', 'pelvis.py'].map((n) => [n, P[n] ?? 0]);
      legs(P, g, [-0.3, 1.28], [-1.02, 1.42], 0);
      for (const [n, x] of keep) P[n] += x * (1 - g); // 공중에서 접은 다리에서 이어지게 (legs 는 하던 다리를 지운다)
      P['spine.rx'] = lean * (1 - g) + (0.72 + jolt * 0.1) * g;
      wideStance(P, 0.8 * g);
    }
    P['head.rx'] = -0.5 * P['spine.rx'];
  },
};
