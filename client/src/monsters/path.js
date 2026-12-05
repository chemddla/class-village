// 몬스터 길찾기: 쫓는 길이 담·건물·나무에 막혔을 때 둘레를 칸(CELL m)으로 나눠 돌아가는 길을 찾는다 (A*)
// wall(x, z): 몬스터 몸이 (x, z)에 서면 막히는지 · 칸마다 한 번만 물어본다

const CELL = 0.5; // 칸 크기 (m)
const PAD = 8; // 시작·목표를 감싼 네모에서 이만큼(m) 더 넓게 살핀다 (담을 빙 돌아갈 만큼)
const MAX_SIDE = 90; // 한 변 칸 수 상한 (45m): 너무 먼 길은 찾지 않는다
const MAX_OPEN = 3000; // 이만큼 칸을 펼쳐도 못 찾으면 그때까지 목표에 가장 가까운 칸까지의 길
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

// (ax, az) → (bx, bz) 곧은 길이 막힌 데 없이 트였는지 (step m 마다 살펴봄)
export function lineClear(wall, ax, az, bx, bz, step = 0.25) {
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.ceil(d / step);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (wall(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
  }
  return true;
}

// (sx, sz) 에서 (tx, tz) 로부터 reach m 안까지 가는 길: 거쳐 갈 자리 [[x, z], ...] (곧게 갈 수 있는 자리는 건너뜀, reached: 목표까지 닿는지) 또는 null (길이 없음)
export function findPath(wall, sx, sz, tx, tz, reach = 0.5) {
  const x0 = Math.min(sx, tx) - PAD;
  const z0 = Math.min(sz, tz) - PAD;
  const W = Math.min(MAX_SIDE, Math.ceil((Math.max(sx, tx) + PAD - x0) / CELL) + 1);
  const H = Math.min(MAX_SIDE, Math.ceil((Math.max(sz, tz) + PAD - z0) / CELL) + 1);
  const cx = (i) => x0 + i * CELL;
  const cz = (j) => z0 + j * CELL;
  const N = W * H;
  const free = new Int8Array(N); // 0 아직 모름 · 1 트임 · -1 막힘
  const isFree = (k) => {
    if (!free[k]) free[k] = wall(cx(k % W), cz((k / W) | 0)) ? -1 : 1;
    return free[k] > 0;
  };
  const si = Math.max(0, Math.min(W - 1, Math.round((sx - x0) / CELL)));
  const sj = Math.max(0, Math.min(H - 1, Math.round((sz - z0) / CELL)));
  const start = sj * W + si;
  free[start] = 1; // 이미 조금 끼어 있어도 출발은 한다
  const g = new Float32Array(N).fill(Infinity);
  const from = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const hOf = (k) => Math.hypot(cx(k % W) - tx, cz((k / W) | 0) - tz);
  // 작은 이진 힙 (f 값이 작은 칸부터)
  const heap = [];
  const fs = [];
  const push = (k, f) => {
    let i = heap.length;
    heap.push(k); fs.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (fs[p] <= f) break;
      heap[i] = heap[p]; fs[i] = fs[p]; i = p;
    }
    heap[i] = k; fs[i] = f;
  };
  const pop = () => {
    const top = heap[0];
    const k = heap.pop(); const f = fs.pop();
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && fs[c + 1] < fs[c]) c++;
        if (fs[c] >= f) break;
        heap[i] = heap[c]; fs[i] = fs[c]; i = c;
      }
      heap[i] = k; fs[i] = f;
    }
    return top;
  };
  g[start] = 0;
  push(start, hOf(start));
  let best = start;
  let bestH = hOf(start);
  let goal = -1;
  let opened = 0;
  while (heap.length && opened < MAX_OPEN) {
    const k = pop();
    if (closed[k]) continue;
    closed[k] = 1;
    opened++;
    const h = hOf(k);
    if (h < bestH) { bestH = h; best = k; }
    if (h <= reach) { goal = k; break; }
    const i = k % W;
    const j = (k / W) | 0;
    for (const [di, dj, c] of DIRS) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
      const nk = nj * W + ni;
      if (closed[nk] || !isFree(nk)) continue;
      if (di && dj && (!isFree(j * W + ni) || !isFree(nj * W + i))) continue; // 모서리를 비스듬히 깎아 지나가지 않게
      const ng = g[k] + c * CELL;
      if (ng < g[nk]) { g[nk] = ng; from[nk] = k; push(nk, ng + hOf(nk)); }
    }
  }
  const end = goal >= 0 ? goal : best;
  if (end === start) return null;
  const cells = [];
  for (let k = end; k >= 0 && k !== start; k = from[k]) cells.push([cx(k % W), cz((k / W) | 0)]);
  cells.reverse();
  // 곧게 갈 수 있는 자리는 건너뛰어 지그재그로 걷지 않게
  const out = [];
  let ax = sx;
  let az = sz;
  let i = 0;
  while (i < cells.length) {
    let far = i;
    for (let k = Math.min(cells.length - 1, i + 16); k > i; k--) if (lineClear(wall, ax, az, cells[k][0], cells[k][1])) { far = k; break; }
    out.push(cells[far]);
    [ax, az] = cells[far];
    i = far + 1;
  }
  out.reached = goal >= 0; // false: 목표까지는 못 가고 가장 가까운 데까지
  return out;
}
