// 지도 아이콘: 건물마다 그림 · 겹치지 않게 놓을 자리 (그리기는 minimap.js, 검사는 map-marks.check.js)
export const PLOT_ICON = { board: '📋', shop: '🏪', workshop: '🪑', smithy: '🔨', seed: '🌷', townhall: '🏛️', orchard: '🍎', ranch: '🐄', museum: '🦴',
  bridgeW: '🌉', bridgeE: '🌉', dock: '⚓', lighthouse: '🗼', salon: '💇', clothes: '👕', pharmacy: '🧪', forge: '⚒️', gallery: '🖼️', cafe: '🍵', gacha: '🧸', training: '🎯', mercs: '🐾', magetower: '🔮' };
// 겹친 아이콘은 서로 조금씩 밀어 떼어 놓는다 (나란한 가게는 6m 밖에 안 떨어져 있다). at: [지도 위 x, y] 목록, gap: 아이콘 지름
export function spreadMarks(at, gap) {
  const p = at.map(([x, y]) => [x, y]);
  for (let n = 0; n < 60; n++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      let dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1];
      const d = Math.hypot(dx, dy);
      if (d >= gap - 0.01) continue;
      if (d < 1e-6) dx = 1; // 똑같은 자리면 옆으로
      const k = (gap - d) / 2 / (d < 1e-6 ? 1 : d);
      p[i][0] -= dx * k; p[i][1] -= dy * k; p[j][0] += dx * k; p[j][1] += dy * k;
      moved = true;
    }
    if (!moved) break;
  }
  return p;
}
// 이름 자리: 아이콘 밑 → 오른쪽 → 왼쪽 → 위 가운데 다른 아이콘·이름과 안 겹치고 지도 안인 첫 자리 (없으면 null = 이름을 숨긴다. 확대하면 보인다). 옆자리는 이웃 아이콘의 이름처럼 읽히지 않게 더 띄운다. at: 화면 자리, w: 이름 너비, half: 지도 반 너비
export function placeNames(at, w, px, half) {
  const r = px * 0.68, h = px * 0.36, boxes = at.map(([x, y]) => [x - r, x + r, y - r, y + r]);
  return at.map(([x, y], i) => {
    const hw = w[i] / 2, side = r + px * 0.14 + hw, tries = [[0, px * 1.1], [side, 0], [-side, 0], [0, -px * 1.1]];
    const box = ([dx, dy], m = 0) => [x + dx - hw - m, x + dx + hw + m, y + dy - h, y + dy + h];
    const t = tries.find((q) => { const b = box(q, q[0] ? px * 0.4 : 0); return b[0] > -half && b[1] < half && b[2] > -half && b[3] < half && !boxes.some((o, k) => k !== i && b[0] < o[1] && b[1] > o[0] && b[2] < o[3] && b[3] > o[2]); }) ?? null;
    if (t) boxes.push(box(t));
    return t;
  });
}
