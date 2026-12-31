// 플레어 (화염술사 Lv 40): 불꽃을 적에게 고루 나눈다. 그림과 떨어진 계산만 (점검 스크립트도 쓴다)
// mons: [{ mon, x, z }] · (x, z) 에서 range m 안의 적을 가까운 차례로 돌아가며 count 개 맡긴다 → 불꽃마다 맡은 적 (적이 없으면 빈 목록)
// 셋이면 3·3·2, 하나면 모두 그 적에게
export function shareTargets(mons, x, z, range, count) {
  const near = mons.map((t) => ({ t, d: Math.hypot(t.x - x, t.z - z) })).filter((o) => o.d <= range).sort((a, b) => a.d - b.d);
  return near.length ? Array.from({ length: count }, (_, i) => near[i % near.length].t) : [];
}
// (x, z) 에서 range m 안의 가장 가까운 적 (없으면 null) · skip: 빼고 찾을 적
export function nearestTarget(mons, x, z, range, skip = null) {
  let best = null, bd = range;
  for (const t of mons) { const d = Math.hypot(t.x - x, t.z - z); if (t.mon !== skip && d <= bd) { best = t; bd = d; } }
  return best;
}
