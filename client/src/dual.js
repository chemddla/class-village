// 쌍검사(2차 전직) 특성 '몰아치기' (docs/2차_전직_설계.md 2-3): 내 화면에서만 센다 (몬스터 피해는 친 학생 화면이 굴려 모두에게 전한다)
// 같은 몬스터를 쉬지 않고 맞히면 한 대마다 피해 +step, 최대 +max (step 3% · max 30% 이면 10번째 대부터 최대).
// 그 몬스터를 내가 gap 초 동안 못 맞히면 처음부터. 2차 무기(쌍둥이 검)로 칠 때만 붙는다
import { JOB2 } from '../../shared/world.js';

const RUSH = JOB2.dual.rush;
const streak = new WeakMap(); // 몬스터 → { n: 이어 맞힌 수, at: 마지막으로 맞힌 시각(초) }

// 이어 맞힌 수 n 대째의 피해 배수
export const rushMult = (n) => 1 + Math.min(RUSH.max, RUSH.step * Math.max(0, n));

// 몬스터를 친다 (now: 초): 이번 대가 몇 대째이고 피해 배수가 얼마인지 (아직 세지 않음: 맞은 것이 확인되면 rushKeep)
export function rushNext(mon, now) {
  const s = streak.get(mon);
  const n = s && now - s.at <= RUSH.gap ? s.n + 1 : 1;
  return { n, k: rushMult(n) };
}
// 맞혔다: 이어 맞힌 수를 남긴다
export function rushKeep(mon, n, now) {
  streak.set(mon, { n, at: now });
}
// 몬스터에 지금 쌓인 배수 (끊겼으면 1). 빗나가도 이어 친 것으로 보지 않는다
export function rushNow(mon, now) {
  const s = streak.get(mon);
  return s && now - s.at <= RUSH.gap ? rushMult(s.n) : 1;
}
// 몰아치기 배수 글씨: 피해 숫자 옆 위에 작게 (×1.12). 최대면 진한 색
export function rushText(k) {
  return { text: `×${k.toFixed(2)}`, color: k >= 1 + RUSH.max - 1e-9 ? '#ff7a2e' : '#ffc070', size: 0.6 };
}
