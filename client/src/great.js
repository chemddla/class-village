// 대검사(2차 전직) 나무 대검으로 싸우기: 무엇에 맞는지 · 얼마나 센지 · 특성 '묵직한 날' (shared/world.js JOB2.great · 설계 docs/2차_전직_설계.md 2-4)
// main.js 는 여기 함수를 부르기만 한다 (기사·쌍검사 것과 섞이지 않게 대검사 것은 이 파일에 모음)
import { ANIM, JOB2, JOB2_SKILLS, SKILLS, defCut } from '../../shared/world.js';
import { GREAT_SLASH, GREAT_SLASH2, GREAT_SLASH3, GREAT_STRIKE, GREAT_WHIRL } from './villager/great-actions.js';

const G = JOB2.great;
const GS = JOB2_SKILLS.great; // 대검을 들고 쓰는 스킬 모습 (radius·hits·power)
export const GREAT_TOOL = G.tool;
export { GREAT_WHIRL };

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
// 회전베기: 둘레 GS.whirl.radius m (목검은 SKILLS.whirl.radius)
export const inGreatWhirl = (ax, az, rot, bx, bz) => Math.hypot(bx - ax, bz - az) <= GS.whirl.radius;

// 동작 이름 → 대검 휘두르기 (대검 동작이 아니면 null). power: 무기 공격력(atkOf, 한 대 배수 2.1 이 이미 곱해짐)에 곱하는 값
// 스킬은 목검과 같은 기준이 되게 한 대 배수를 나눠 둔다 (기본 공격만 느린 만큼 한 대가 세다)
// 기본 공격 3타: 한 번 돌 때(2.35초쯤) 0.6 + 0.6 + 1.0 = 2.2 → 예전 한 번 내려베기(1.15초에 1)를 되풀이한 것과 비슷하고, 3타가 가장 세다
export const GREAT_COMBO_POWER = { greatSlash: 0.6, greatSlash2: 0.6, greatSlash3: 1 };
export function greatMelee(action) {
  if (GREAT_COMBO_POWER[action]) return { hits: inGreatSwing, power: GREAT_COMBO_POWER[action], kind: 'slash' };
  if (action === 'greatStrike') return { hits: inGreatSlam, power: SKILLS.strike.power / G.mult, kind: 'slam' };
  if (action === 'greatWhirl') return { hits: inGreatWhirl, power: GS.whirl.power / G.mult, kind: 'whirl' };
  return null;
}

// ── 특성: 묵직한 날 ──
// 방어력의 G.pierce 만큼 무시하고 벤다: 몬스터는 방어력만큼 줄인 피해를 받으므로(defCut), 그 차이만큼 미리 키워 보낸다
export const heavyMult = (def = 0) => defCut(def * (1 - G.pierce)) / defCut(def);
// 맞은 몬스터가 움찔해 공격이 늦어지는 시간(초). 몬스터 쪽 stagger(sec) 가 받는다 (없는 몬스터는 그냥 맞기만)
export const GREAT_FLINCH = G.flinch;

// ── main.js 표에 대검 동작을 더한다 ──
// ATTACKS: 하는 동안 방향키로 못 움직임 · STRIKE_STEP: 강베기 때 앞으로 나아감 · STRIKE_CHARGE: 기 모으기 빛줄기
// NEXT_SWING·COMBO_AT: 기본 공격 1타 → 2타 → 3타 (3타가 끝나도 누르고 있으면 다시 1타부터). 휘두른 끝 자세에 닿은 때(초)에 넘어간다
// STEP_SWINGS·HIT_DELAY: 세 타 모두 벨 때 보는 쪽으로 한 발 내딛는다 (타격 직전부터 직후까지)
export function addGreatTables({ ATTACKS, STRIKE_STEP, STRIKE_CHARGE, NEXT_SWING, COMBO_AT, STEP_SWINGS, HIT_DELAY }) {
  for (const [a, A] of [[ANIM.GREAT_SLASH, GREAT_SLASH], [ANIM.GREAT_SLASH2, GREAT_SLASH2], [ANIM.GREAT_SLASH3, GREAT_SLASH3]]) {
    STEP_SWINGS.add(a);
    HIT_DELAY[a] = A.dur * A.hit * 1000;
  }
  for (const a of [ANIM.GREAT_SLASH, ANIM.GREAT_SLASH2, ANIM.GREAT_SLASH3, ANIM.GREAT_STRIKE, ANIM.GREAT_WHIRL]) ATTACKS.add(a);
  NEXT_SWING[ANIM.GREAT_SLASH] = ANIM.GREAT_SLASH2;
  NEXT_SWING[ANIM.GREAT_SLASH2] = ANIM.GREAT_SLASH3;
  COMBO_AT[ANIM.GREAT_SLASH] = GREAT_SLASH.combo * GREAT_SLASH.dur;
  COMBO_AT[ANIM.GREAT_SLASH2] = GREAT_SLASH2.combo * GREAT_SLASH2.dur;
  const d = GREAT_STRIKE.dur;
  STRIKE_STEP[ANIM.GREAT_STRIKE] = [[GREAT_STRIKE.hold[1] * d, (GREAT_STRIKE.hit + 0.04) * d], 3.2]; // 내리찍으며 한 발 내딛는다 (0.5m쯤)
  // 머리 위에서 버티는 동안 칼끝(나무대검 안 y 0.75)으로 빛줄기가 모여든다
  STRIKE_CHARGE[ANIM.GREAT_STRIKE] = { at: GREAT_STRIKE.hold[0] * d, tip: '나무대검', off: [0, 0.75, 0], dur: (GREAT_STRIKE.hold[1] - GREAT_STRIKE.hold[0]) * d, rate: 140 };
}
