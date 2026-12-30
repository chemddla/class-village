// 쌍검사(2차 전직)의 쌓이는 버프: 특성 '몰아치기'(피해) · Lv 40 패시브 '흐름'(공격 속도) + Lv 40 액티브 '신속' 숫자
// (docs/2차_전직_설계.md 2-3 · docs/Lv40_스킬_설계.md 3)
// 둘 다 같은 규칙이고 스택은 따로 센다: 쌍검으로 맞힐 때마다 나에게 한 스택(최대 max), gap 초 안에 또 맞히면 이어지고 끊기면 모두 사라진다.
// 한 번 베어 여럿이 맞아도 한 스택. 내 화면에서만 센다 (몬스터 피해는 친 학생 화면이 굴려 모두에게 전한다)
import { JOB2, SKILLS } from '../../shared/world.js';

// 쌓이는 버프 하나 (때는 모두 ms)
export function makeStack({ step, max, gap }) {
  let n = 0, at = -Infinity;
  const count = (now) => { if (now - at > gap * 1000) n = 0; return n; }; // 지금 스택 수
  return {
    count,
    k: (now) => count(now) * step, // 지금 스택만큼의 몫
    next: (now) => Math.min(max, count(now) + 1) * step, // 이번에 맞으면 될 몫 (아직 세지 않음: 맞은 것이 확인되면 hit)
    hit(now) { n = Math.min(max, count(now) + 1); at = now; },
    until: (now) => (count(now) ? at + gap * 1000 : 0), // 끝나는 때
    full: (now) => count(now) >= max,
    clear() { n = 0; at = -Infinity; },
  };
}
const RUSH = JOB2.dual.rush;
export const rush = makeStack(RUSH); // 몰아치기
export const flow = makeStack(SKILLS.flow.stack); // 흐름

// 몰아치기 배수 글씨: 피해 숫자 옆 위에 작게 (×1.12). 최대면 진한 색
export function rushText(k) {
  return { text: `×${k.toFixed(2)}`, color: k >= 1 + RUSH.max * RUSH.step - 1e-9 ? '#ff7a2e' : '#ffc070', size: 0.6 };
}
// 쌍검 기본 공격 빠르기 배수: 흐름과 신속은 더한다 (flowK: 흐름 몫 · swift: 신속이 켜져 있는지)
export const dualSwing = (flowK, swift) => 1 + flowK + (swift ? SKILLS.swiftness.aspd : 0);
