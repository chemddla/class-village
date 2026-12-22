// SVG 경로 하나 → 길이 len 과 s 자리의 점 at(s). 브라우저의 getPointAtLength 는 부를 때마다 경로를 처음부터 다시 재서,
// 아이콘 37개를 그리는 데 2.7초가 걸렸다 (창을 처음 열 때 멈춤, 2026-12-22). 한 번만 잘게 펴 두고 찾아 쓴다
const STEP = 0.1; // 곡선을 펴는 간격 (24×24 칸 기준)
export function trace(d) {
  const tok = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  const X = [], Y = [], S = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, prev = '';
  const num = () => Number(tok[i++]);
  const line = (u, v) => {
    const n = X.length;
    S.push(n ? S[n - 1] + Math.hypot(u - X[n - 1], v - Y[n - 1]) : 0);
    X.push(u); Y.push(v); x = u; y = v;
  };
  const curve = (size, f) => { const n = Math.max(4, Math.ceil(size / STEP)); for (let k = 1; k <= n; k++) line(...f(k / n)); };
  const cubic = (x1, y1, x2, y2, x3, y3) => {
    const x0 = x, y0 = y;
    curve(Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2), (t) => {
      const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
      return [a * x0 + b * x1 + c * x2 + e * x3, a * y0 + b * y1 + c * y2 + e * y3];
    });
  };
  const arc = (rx, ry, deg, large, sweep, x2, y2) => { // 끝점 꼴 → 중심 꼴 (SVG 표준 부록 B.2.4)
    if (x === x2 && y === y2) return;
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (!rx || !ry) { line(x2, y2); return; }
    const ph = deg * Math.PI / 180, co = Math.cos(ph), si = Math.sin(ph), hx = (x - x2) / 2, hy = (y - y2) / 2;
    const px = co * hx + si * hy, py = co * hy - si * hx;
    const grow = Math.sqrt(Math.max(1, (px / rx) ** 2 + (py / ry) ** 2));
    rx *= grow; ry *= grow;
    const q = (rx * py) ** 2 + (ry * px) ** 2;
    const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - q) / q));
    const ux = k * rx * py / ry, uy = -k * ry * px / rx;
    const mx = co * ux - si * uy + (x + x2) / 2, my = si * ux + co * uy + (y + y2) / 2;
    const a0 = Math.atan2((py - uy) / ry, (px - ux) / rx);
    let da = Math.atan2((-py - uy) / ry, (-px - ux) / rx) - a0;
    if (sweep && da < 0) da += 2 * Math.PI; else if (!sweep && da > 0) da -= 2 * Math.PI;
    curve(Math.abs(da) * Math.max(rx, ry), (t) => {
      const a = a0 + da * t, u = rx * Math.cos(a), v = ry * Math.sin(a);
      return [mx + co * u - si * v, my + si * u + co * v];
    });
  };
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const c = cmd.toLowerCase(), ox = cmd === c ? x : 0, oy = cmd === c ? y : 0;
    if (c === 'm') { line(ox + num(), oy + num()); sx = x; sy = y; }
    else if (c === 'l') line(ox + num(), oy + num());
    else if (c === 'h') line(ox + num(), y);
    else if (c === 'v') line(x, oy + num());
    else if (c === 'a') arc(num(), num(), num(), num(), num(), ox + num(), oy + num());
    else if (c === 'c' || c === 's') {
      const x1 = c === 'c' ? ox + num() : /[cs]/.test(prev) ? 2 * x - cx : x, y1 = c === 'c' ? oy + num() : /[cs]/.test(prev) ? 2 * y - cy : y;
      cx = ox + num(); cy = oy + num();
      cubic(x1, y1, cx, cy, ox + num(), oy + num());
    } else if (c === 'q' || c === 't') {
      cx = c === 'q' ? ox + num() : /[qt]/.test(prev) ? 2 * x - cx : x; cy = c === 'q' ? oy + num() : /[qt]/.test(prev) ? 2 * y - cy : y;
      const x3 = ox + num(), y3 = oy + num();
      cubic(x + (cx - x) * 2 / 3, y + (cy - y) * 2 / 3, x3 + (cx - x3) * 2 / 3, y3 + (cy - y3) * 2 / 3, x3, y3);
    } else if (c === 'z') { line(sx, sy); prev = 'z'; if (!/[a-zA-Z]/.test(tok[i] ?? 'z')) break; continue; }
    else throw new Error(`모르는 경로 명령: ${cmd}`);
    prev = c;
  }
  const len = S.at(-1);
  return {
    len,
    at(s) {
      let lo = 0, hi = S.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
      const w = S[hi] - S[lo], t = w ? Math.min(1, Math.max(0, (s - S[lo]) / w)) : 0;
      return { x: X[lo] + (X[hi] - X[lo]) * t, y: Y[lo] + (Y[hi] - Y[lo]) * t };
    },
  };
}
