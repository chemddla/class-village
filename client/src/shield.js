// 보호막: 체력보다 먼저 깎이는 덤 체력 (기사 방어태세부터, 다른 스킬·아이템도 give 로 얹는다)
// 준 곳(id)마다 따로 세고, 먼저 끝나는 것부터 깎는다. 같은 곳에서 다시 받으면 쌓이지 않고 시간이 새로 가며, 양은 남은 것과 새것 중 큰 쪽이 된다. 때는 performance.now() ms
export function createShield() {
  const parts = new Map(); // id → { n 남은 양, until 끝나는 때 }
  const live = (now) => [...parts.values()].filter((p) => p.n > 0 && p.until > now);
  return {
    give(id, n, sec, now = performance.now()) {
      const p = parts.get(id);
      parts.set(id, { n: p?.until > now ? Math.max(p.n, n) : n, until: now + sec * 1000 });
    },
    until: (id) => (parts.get(id)?.n > 0 ? parts.get(id).until : 0), // 그 보호막이 끝나는 때 (다 깎였으면 0)
    left: (now = performance.now()) => live(now).reduce((s, p) => s + p.n, 0),
    // 피해를 보호막으로 받아 내고, 체력에서 깎을 나머지를 돌려준다
    absorb(dmg, now = performance.now()) {
      for (const p of live(now).sort((a, b) => a.until - b.until)) {
        const d = Math.min(p.n, dmg);
        p.n -= d;
        dmg -= d;
      }
      return dmg;
    },
    clear() { parts.clear(); },
  };
}
