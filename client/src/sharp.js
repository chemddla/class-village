// 넉넉히 빠른 기기만 화면을 더 촘촘히 그린다 (자동 화질 frame 이 0.5초마다 부른다)
// 1.25배면 칠할 점이 1.56배라 모든 기기에 켜지 않는다 (2026-12-22 수업: 태블릿 91%가 고화질로 평균 57fps)
export const SHARP = 1.25;
const FAST = 1 / 50; // 이보다 빠른 채 30초 이어지면 올리고, 올린 뒤 이보다 느린 채 3초 이어지면 되돌린다
export function sharpener() {
  let n = 0, was = false, lock = false; // lock: 한 번 벅찼던 탭에서는 다시 올리지 않는다 (오르내리며 깜빡이지 않게)
  // sec: 이 0.5초의 한 장면 평균 시간 (모르면 NaN) · on: 지금 올린 상태인지 → 1 올리기 · -1 되돌리기 · 0 그대로
  return (sec, on) => {
    if (on !== was) { was = on; n = 0; }
    n = (on ? sec > FAST : sec < FAST) ? n + 1 : 0;
    if (on && n >= 6) { lock = true; return -1; }
    return !on && !lock && n >= 60 ? 1 : 0;
  };
}
