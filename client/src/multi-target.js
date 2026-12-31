// 멀티샷이 다음에 갈 적을 고르는 규칙 (움직임은 multi-shot.js)
import { SKILLS } from '../../shared/world.js';

// 그 몬스터가 지금 있는 자리 (x, z 에서 가장 가까운 곳. 죽었거나 없으면 null). 닿는지 묻기만 하고 맞히지는 않는다
export function spotOf(mon, x, z) {
  let best = null, bd = Infinity;
  mon.tryHit(x, z, (mx, mz, ball) => {
    const d = Math.hypot(mx - x, mz - z);
    if (!ball && d < bd) { bd = d; best = { x: mx, z: mz, d }; }
    return false;
  });
  return best;
}
// 다음에 갈 적: { mon, x, z, d } (없으면 null). seen: 이미 맞은 적들 · last: 방금 맞은 적
export function nextTarget(mons, x, z, seen, last, near = SKILLS.multiShot.near) {
  let best = null, rank = 3;
  for (const mon of mons) {
    const at = spotOf(mon, x, z);
    if (!at || at.d > near) continue;
    const r = mon === last ? 2 : seen.has(mon) ? 1 : 0;
    if (r < rank || (r === rank && at.d < best.d)) { best = { mon, ...at }; rank = r; }
  }
  return best;
}
