// 대검사(2차 전직) 나무 대검으로 싸우기: 무엇에 맞는지 · 얼마나 센지 · 특성 '묵직한 날' (shared/world.js JOB2.great · 설계 docs/2차_전직_설계.md 2-4)
// main.js 는 여기 함수를 부르기만 한다 (기사·쌍검사 것과 섞이지 않게 대검사 것은 이 파일에 모음)
import { ANIM, JOB2, SKILLS, defCut } from '../../shared/world.js';
import { GREAT_SLASH, GREAT_SLASH2, GREAT_SLASH3, GREAT_SLASH3C, GREAT_STRIKE, GREAT_WHIRL, GREAT_AIR, GREAT_DASH, GREAT_THRUST, greatWhirlStop } from './villager/great-actions.js';

const G = JOB2.great;
export const GREAT_TOOL = G.tool;
export { GREAT_WHIRL, GREAT_AIR, GREAT_DASH, GREAT_THRUST, greatWhirlStop };

// ── 맞는 자리 ──
// 기본 공격(1·2·3타 모두): 앞쪽 넓은 부채꼴 · 2.0m 안 · 좌우 80°쯤 (몽둥이·목검은 1.4m · 57°) → 둘레 여러 마리가 함께 맞는다
export const GREAT_SWING = { reach: 2.0, half: 1.4 };
export function inGreatSwing(ax, az, rot, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  if (Math.hypot(dx, dz) > GREAT_SWING.reach) return false;
  const d = Math.atan2(dx, dz) - rot;
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < GREAT_SWING.half;
}
// 강베기(땅 내리찍기): 앞으로 1.1m 간 자리를 가운데로 둥글게 1.5m 안 (발 앞부터 2.6m 앞까지, 옆으로도 넓게)
export const GREAT_SLAM = { ahead: 1.1, radius: 1.5 };
export function inGreatSlam(ax, az, rot, bx, bz) {
  const cx = ax + Math.sin(rot) * GREAT_SLAM.ahead;
  const cz = az + Math.cos(rot) * GREAT_SLAM.ahead;
  return Math.hypot(bx - cx, bz - cz) <= GREAT_SLAM.radius;
}

// 대검 찌르기(2차 액티브): 찌른 자리에서 앞으로 SKILLS.greatThrust.reach m · 좌우 width m 안 (뒤로는 0.3m 까지: 뛰어들며 지나친 것)
export function inGreatThrust(ax, az, rot, bx, bz) {
  const T = SKILLS.greatThrust;
  const dx = bx - ax;
  const dz = bz - az;
  const ahead = dx * Math.sin(rot) + dz * Math.cos(rot);
  const side = dx * Math.cos(rot) - dz * Math.sin(rot);
  return ahead > -0.3 && ahead < T.reach && Math.abs(side) < T.width;
}

// 대회전(Lv 35 액티브): 둘레 SKILLS.greatSpin.radius m 안이면 어느 쪽이든
const inGreatWhirl = (ax, az, _rot, bx, bz) => Math.hypot(bx - ax, bz - az) <= SKILLS.greatSpin.radius;

// 동작 이름 → 대검 휘두르기 (대검 동작이 아니면 null). power: 무기 공격력(atkOf, 한 대 배수 2.1 이 이미 곱해짐)에 곱하는 값
// 스킬은 목검과 같은 기준이 되게 한 대 배수를 나눠 둔다 (기본 공격만 느린 만큼 한 대가 세다)
// 기본 공격 3타: 한 번 돌 때(2.35초쯤) 0.6 + 0.6 + 1.0 = 2.2 → 예전 한 번 내려베기(1.15초에 1)를 되풀이한 것과 비슷하고, 3타가 가장 세다
// 기 모은 3타는 0.8초 더 걸리는 대신 1.8 (같은 시간에 3타를 되풀이한 것보다 조금 세게: 붙잡고 버틴 값)
export const GREAT_COMBO_POWER = { greatSlash: 0.6, greatSlash2: 0.6, greatSlash3: 1, greatSlash3C: 1.8 };
// 대시·점프 공격은 1타보다 조금 세게 앞 부채꼴을, 더블 점프 내려찍기는 3타만큼 세게 강베기처럼 앞 땅 둘레를
export const GREAT_MOVE_POWER = { greatDash: 0.7, greatAir: 0.7, greatSlam: 1 };
export function greatMelee(action) {
  if (GREAT_COMBO_POWER[action]) return { hits: inGreatSwing, power: GREAT_COMBO_POWER[action], kind: 'slash' };
  if (action === 'greatDash' || action === 'greatAir') return { hits: inGreatSwing, power: GREAT_MOVE_POWER[action], kind: 'slash' };
  if (action === 'greatSlam') return { hits: inGreatSlam, power: GREAT_MOVE_POWER.greatSlam, kind: 'slam' };
  if (action === 'greatThrust') return { hits: inGreatThrust, power: SKILLS.greatThrust.power / G.mult, kind: 'thrust' };
  if (action === 'greatWhirl') return { hits: inGreatWhirl, power: SKILLS.greatSpin.power / G.mult, kind: 'whirl' };
  if (action === 'greatStrike') return { hits: inGreatSlam, power: SKILLS.slash.power / G.mult, kind: 'slam' };
  return null;
}

// ── 특성: 묵직한 날 ──
// 방어력의 G.pierce 만큼 무시하고 벤다: 몬스터는 방어력만큼 줄인 피해를 받으므로(defCut), 그 차이만큼 미리 키워 보낸다
export const heavyMult = (def = 0) => defCut(def * (1 - G.pierce)) / defCut(def);
// 맞은 몬스터가 움찔해 공격이 늦어지는 시간(초). 몬스터 쪽 stagger(sec) 가 받는다 (없는 몬스터는 그냥 맞기만)
export const GREAT_FLINCH = G.flinch;

// ── main.js 표에 대검 동작을 더한다 ──
// ATTACKS: 하는 동안 방향키로 못 움직임 · STRIKE_STEP: 강베기 때 앞으로 나아감 · STRIKE_CHARGE: 기 모으기 빛줄기
// NEXT_SWING·COMBO_AT: 기본 공격 1타(또는 대시 공격) → 2타 → 3타 (3타가 끝나도 누르고 있으면 다시 1타부터). 휘두른 끝 자세에 닿은 때(초)에 넘어간다
// STEP_SWINGS·HIT_DELAY: 세 타 모두 벨 때 보는 쪽으로 한 발 내딛는다 (타격 직전부터 직후까지)
export function addGreatTables({ ATTACKS, STRIKE_STEP, STRIKE_CHARGE, NEXT_SWING, COMBO_AT, STEP_SWINGS, HIT_DELAY }) {
  for (const [a, A] of [[ANIM.GREAT_SLASH, GREAT_SLASH], [ANIM.GREAT_SLASH2, GREAT_SLASH2], [ANIM.GREAT_SLASH3, GREAT_SLASH3], [ANIM.GREAT_SLASH3C, GREAT_SLASH3C]]) {
    STEP_SWINGS.add(a);
    HIT_DELAY[a] = A.dur * A.hit * 1000;
  }
  for (const a of [ANIM.GREAT_SLASH, ANIM.GREAT_SLASH2, ANIM.GREAT_SLASH3, ANIM.GREAT_SLASH3C, ANIM.GREAT_STRIKE, ANIM.GREAT_WHIRL, ANIM.GREAT_WHIRL_END, ANIM.GREAT_DASH, ANIM.GREAT_AIR, ANIM.GREAT_SLAM]) ATTACKS.add(a);
  NEXT_SWING[ANIM.GREAT_SLASH] = ANIM.GREAT_SLASH2;
  NEXT_SWING[ANIM.GREAT_SLASH2] = ANIM.GREAT_SLASH3;
  COMBO_AT[ANIM.GREAT_SLASH] = GREAT_SLASH.combo * GREAT_SLASH.dur;
  COMBO_AT[ANIM.GREAT_SLASH2] = GREAT_SLASH2.combo * GREAT_SLASH2.dur;
  // 대시 공격은 1타와 같은 올려베기라, 누르고 있으면 벤 끝(왼쪽 위) 자세에서 2타로 이어진다
  NEXT_SWING[ANIM.GREAT_DASH] = ANIM.GREAT_SLASH2;
  COMBO_AT[ANIM.GREAT_DASH] = GREAT_DASH.combo * GREAT_DASH.dur;
  const d = GREAT_STRIKE.dur;
  STRIKE_STEP[ANIM.GREAT_STRIKE] = [[GREAT_STRIKE.hold[1] * d, (GREAT_STRIKE.hit + 0.04) * d], 3.2]; // 내리찍으며 한 발 내딛는다 (0.5m쯤)
  // 대검 찌르기: 기를 다 모은 때부터 찔러 뻗은 채 버티는 동안까지 앞으로 2.4m쯤 밀고 나간다 · 모으는 동안 칼끝으로 빛줄기가 모여든다
  const t = GREAT_THRUST.dur;
  ATTACKS.add(ANIM.GREAT_THRUST);
  const tw = [GREAT_THRUST.hold[1] * t - 0.03, 0.72 * t];
  STRIKE_STEP[ANIM.GREAT_THRUST] = [tw, (GREAT_THRUST.lunge * Math.PI) / (2 * (tw[1] - tw[0]))];
  STRIKE_CHARGE[ANIM.GREAT_THRUST] = { at: GREAT_THRUST.hold[0] * t + 0.05, tip: '나무대검', off: [0, 0.75, 0], dur: (GREAT_THRUST.hold[1] - GREAT_THRUST.hold[0]) * t - 0.15, rate: 160 };
  // 기 모은 3타: 몸을 더 틀어 버티는 동안 칼끝으로 모여든다 (이어받은 3타가 흐른 시간부터 잰 때)
  const c = GREAT_SLASH3C.dur;
  // 기 모은 3타: 다 감은 때부터 벤 직후까지 앞으로 크게 뛰어들며 벤다 (1m쯤 · sin 한 봉우리 넓이 = 최고 빠르기 × 길이 × 2/π)
  STRIKE_STEP[ANIM.GREAT_SLASH3C] = [[GREAT_SLASH3C.hold[1] * c - 0.04, (GREAT_SLASH3C.hit + 0.06) * c], 5];
  STRIKE_CHARGE[ANIM.GREAT_SLASH3C] = { at: GREAT_SLASH3C.hold[0] * c, tip: '나무대검', off: [0, 0.75, 0], dur: (GREAT_SLASH3C.hold[1] - GREAT_SLASH3C.hold[0]) * c - 0.1, rate: 140 };
  // 머리 위에서 버티는 동안 칼끝(나무대검 안 y 0.75)으로 빛줄기가 모여든다
  STRIKE_CHARGE[ANIM.GREAT_STRIKE] = { at: GREAT_STRIKE.hold[0] * d, tip: '나무대검', off: [0, 0.75, 0], dur: (GREAT_STRIKE.hold[1] - GREAT_STRIKE.hold[0]) * d, rate: 140 };
}

// 기 모은 3타로 넘어가기: 3타를 하다가 칼을 다 들어 올린 때(el 초)에 공격을 아직 누르고 있으면 이어받는다 (main.js updateMe)
// 넘어갈 동작 번호를 돌려준다 (아니면 null). 3타를 들어 올리는 데까지는 두 동작이 똑같아 끊기지 않는다
// held: 공격 키를 떼지 않고 계속 누른 시간(초). 3타를 시작할 때부터 쭉 누르고 있어야 한다 (연타하다 마침 그 순간 눌려 있던 것은 아니다)
export function greatChargeAt(act, el, held) {
  return act === ANIM.GREAT_SLASH3 && el >= GREAT_SLASH3C.raise && el < GREAT_SLASH3C.raise + 0.1 && held >= el ? ANIM.GREAT_SLASH3C : null;
}
// 기 모으기 취소: 기 모은 3타에서 다 감기(베기 시작) 전에 키를 떼면 기본 3타로, 칼을 다 들어 올린 자리(raise)부터 내려벤다.
// 돌아갈 3타의 흐른 시간(초)을 돌려준다 (아니면 null)
export function greatReleaseAt(act, el) {
  return act === ANIM.GREAT_SLASH3C && el < GREAT_SLASH3C.hold[1] * GREAT_SLASH3C.dur - 0.05 ? GREAT_SLASH3C.raise : null;
}
// 대검 찌르기: 기를 모으는 동안(다 모으기 전)은 방향키로 찌를 쪽을 천천히 맞출 수 있다 (el: 흐른 초)
export const greatThrustAim = (act, el) => act === ANIM.GREAT_THRUST && el < GREAT_THRUST.hold[1] * GREAT_THRUST.dur;
