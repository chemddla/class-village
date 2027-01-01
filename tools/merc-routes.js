// 고양이 용병이 사냥터를 도는 길 만들기: node tools/merc-routes.js → shared/merc-routes.js
// 사냥터마다 전체를 한 바퀴 도는 길 하나. 몬스터 곁마다 서서 싸우고, 나무·바위·물·포탈 앞·보스 싸움터는 비켜 간다
// 닫혀 있는 사냥터(사막·설산: shared/dungeon.js DESERT_READY · MOUNT_READY)의 길도 미리 만들어 둔다
// 지도(나무·바위·몬스터 자리)가 바뀌어 server/mercs.check.js 가 길이 막혔다고 하면 다시 돌린다
import { writeFileSync } from 'node:fs';
import { MERC_ALL } from '../shared/mercs.js';
import { isBlocked, inField, PORTALS, DG_ENTRY_GATES, FIELD, FIELD_BOSS, FIELD_MOBS } from '../shared/world.js';
import { FOREST, FOREST_MOBS, FOREST_BOSSES, inForest } from '../shared/forest.js';
import { SWAMP, SWAMP_MOBS, SWAMP_BOSSES, inSwamp } from '../shared/swamp.js';
import { DESERT, DESERT_MOBS, DESERT_BOSSES, inDesert } from '../shared/desert.js';
import { MOUNT, MOUNT_MOBS, MOUNT_BOSSES, inMount } from '../shared/mountain.js';

const BODY = 0.6; // 이만큼(m) 여유를 두고 지나간다
const NEAR = 5; // 서는 자리에서 몬스터까지 (MERC_LEASH 7 안)
const GAP = { field: 24, forest: 27, swamp: 27, desert: 42, mount: 42 }; // 서는 자리 사이 (좁을수록 촘촘히, 한 바퀴는 길어진다)
const PASS = 28; // 싸우지 않고 걷기만 하는 길이 (칸 수, 한 칸 1~1.4m)
const GROUND = {
  field: { in: (x, z) => inField(x, z) && !inForest(x, z) && !inSwamp(x, z) && !inDesert(x, z), box: [FIELD.x - 90, FIELD.x + 90, FIELD.z - 90, FIELD.z + 90], mobs: FIELD_MOBS, bosses: [FIELD_BOSS] },
  forest: { in: inForest, box: [FOREST.x0 - 10, FOREST.x1 + 10, FOREST.z0 - 10, FOREST.z1 + 10], mobs: FOREST_MOBS, bosses: FOREST_BOSSES },
  swamp: { in: inSwamp, box: [SWAMP.x0 - 10, SWAMP.x1 + 10, SWAMP.z0 - 10, SWAMP.z1 + 10], mobs: SWAMP_MOBS, bosses: SWAMP_BOSSES },
  desert: { in: inDesert, box: [DESERT.x0 - 10, DESERT.x1 + 10, DESERT.z0 - 10, DESERT.z1 + 10], mobs: DESERT_MOBS, bosses: DESERT_BOSSES },
  mount: { in: inMount, box: [MOUNT.x0 - 10, MOUNT.x1 + 10, MOUNT.z0 - 10, MOUNT.z1 + 10], mobs: MOUNT_MOBS, bosses: MOUNT_BOSSES }, // 절벽은 비탈길로, 크레바스는 다리로만 건넌다 (isBlocked 가 막는다)
};
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

function route(g) {
  const { in: inside, box: [x0, x1, z0, z1], mobs, bosses } = GROUND[g];
  const open = (x, z) => inside(x, z) && !isBlocked(x, z, BODY) && PORTALS.every((p) => Math.hypot(p.x - x, p.z - z) > 6)
    && DG_ENTRY_GATES.every((p) => Math.hypot(p.x - x, p.z - z) > 5) && bosses.every((b) => Math.hypot(b.x - x, b.z - z) > b.arena + 2);
  const W = Math.ceil(x1 - x0) + 1, H = Math.ceil(z1 - z0) + 1, N = W * H, X = (k) => x0 + (k % W), Z = (k) => z0 + Math.floor(k / W);
  const free = Uint8Array.from({ length: N }, (_, k) => (open(X(k), Z(k)) ? 1 : 0));
  // 칸마다 갈 수 있는 이웃: 칸과 칸 사이도 본다 (늪의 둑처럼 1m 보다 얇은 벽이 있다)
  const ways = Array.from({ length: N }, (_, k) => {
    if (!free[k]) return [];
    const i = k % W, j = Math.floor(k / W);
    return DIRS.filter(([a, b]) => i + a >= 0 && i + a < W && j + b >= 0 && j + b < H && free[k + b * W + a] && (!a || !b || (free[k + a] && free[k + b * W]))
      && [0.2, 0.4, 0.6, 0.8].every((s) => !isBlocked(X(k) + a * s, Z(k) + b * s, BODY))).map(([a, b, c]) => [k + b * W + a, c]);
  });
  const links = (k, f) => { for (const [n, c] of ways[k]) f(n, c); };
  // 가장 넓게 이어진 땅만
  const seen = new Uint8Array(N);
  let land = [];
  for (let k = 0; k < N; k++) if (free[k] && !seen[k]) { const q = [k]; seen[k] = 1; for (let h = 0; h < q.length; h++) links(q[h], (n) => { if (!seen[n]) { seen[n] = 1; q.push(n); } }); if (q.length > land.length) land = q; }
  // 서는 자리: 용병들이 맡은 자리부터, 그다음은 이미 고른 곳에서 가장 먼 몬스터 곁
  const D = (k, x, z) => Math.hypot(X(k) - x, Z(k) - z), closest = (x, z) => land.reduce((b, k) => (D(k, x, z) < D(b, x, z) ? k : b));
  const spots = MERC_ALL.filter((m) => m.at?.[g]).map((m) => closest(...m.at[g]));
  const stand = land.filter((k) => mobs.some((m) => D(k, m.x, m.z) < NEAR));
  for (;;) {
    let best = -1, bd = GAP[g];
    for (const k of stand) { let d = Infinity; for (const s of spots) d = Math.min(d, D(k, X(s), Z(s))); if (d > bd) { bd = d; best = k; } }
    if (best < 0) break;
    spots.push(best);
  }
  // 자리에서 자리까지 걷는 거리 (다익스트라)
  const walks = spots.map((s) => {
    const far = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), heap = [[0, s]];
    far[s] = 0;
    while (heap.length) {
      const [d, k] = heap[0], last = heap.pop();
      if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; }
      if (d > far[k]) continue;
      links(k, (n, c) => { const e = far[k] + c; if (e < far[n] - 1e-3) { far[n] = e; from[n] = k; let i = heap.length; while (i && heap[(i - 1) >> 1][0] > e) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; } heap[i] = [e, n]; } });
    }
    return { far, from };
  });
  if (walks.some((w) => spots.some((s) => w.far[s] === Infinity))) throw new Error(`${g}: 이어지지 않은 자리`);
  const dist = (a, b) => walks[a].far[spots[b]], n = spots.length;
  // 한 바퀴 도는 차례: 가까운 곳부터 이은 뒤, 엇갈린 길을 뒤집고(2-opt) 한 곳씩 옮겨(or-opt) 짧게
  let tour = [0];
  while (tour.length < n) { const a = tour.at(-1); let b = -1; for (let k = 0; k < n; k++) if (!tour.includes(k) && (b < 0 || dist(a, k) < dist(a, b))) b = k; tour.push(b); }
  const long = (t) => t.reduce((s, a, k) => s + dist(a, t[(k + 1) % n]), 0);
  for (let better = true, now = long(tour); better;) {
    better = false;
    const take = (t) => { const l = long(t); if (l < now - 0.01) { tour = t; now = l; better = true; } };
    for (let i = 1; i < n; i++) for (let j = i + 1; j <= n; j++) take([...tour.slice(0, i), ...tour.slice(i, j).reverse(), ...tour.slice(j)]);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const t = tour.filter((_, k) => k !== i); t.splice(j, 0, tour[i]); take(t); }
  }
  // 칸을 따라간 길을 곧게 편다
  const clear = (a, b) => { const d = D(a, X(b), Z(b)); for (let s = 0; s <= d; s += 0.2) if (!open(X(a) + (X(b) - X(a)) * s / d, Z(a) + (Z(b) - Z(a)) * s / d)) return false; return true; };
  const out = [];
  tour.forEach((a, t) => {
    const b = tour[(t + 1) % n], cells = [];
    for (let k = spots[b]; k >= 0; k = walks[a].from[k]) cells.unshift(k);
    const stops = [0]; // 멀리 가는 길에는 지나는 몬스터 곁에서도 선다
    for (let i = 1; i < cells.length - PASS / 2; i++) if (i - stops.at(-1) >= PASS && mobs.some((m) => D(cells[i], m.x, m.z) < NEAR)) stops.push(i);
    stops.forEach((s, q) => {
      const end = stops[q + 1] ?? cells.length - 1;
      out.push([X(cells[s]), Z(cells[s]), 1]);
      for (let i = s; i < end;) { let j = i + 1; while (j < end && clear(cells[i], cells[j + 1])) j++; i = j; if (i < end) out.push([X(cells[i]), Z(cells[i])]); }
    });
  });
  const len = out.reduce((s, [x, z], k) => s + Math.hypot(x - out[(k + 1) % out.length][0], z - out[(k + 1) % out.length][1]), 0);
  const some = land.filter((_, k) => k % 10 === 0); // 얼마나 두루 도는지는 열에 한 칸만 봐도 안다
  const stands = out.filter((o) => o[2]).length, line = out.flatMap(([x, z], k) => { const [u, v] = out[(k + 1) % out.length], m = Math.ceil(Math.hypot(u - x, v - z) / 4); return Array.from({ length: m }, (_, i) => [x + (u - x) * i / m, z + (v - z) * i / m]); });
  console.log(`${g}: 서는 자리 ${stands} · 길이 ${Math.round(len)}m · 한 바퀴 ${((len / 1.5 + stands * 14) / 60).toFixed(1)}분 · 걸을 수 있는 땅의 ${Math.round(100 * some.filter((k) => line.some(([x, z]) => D(k, x, z) < 25)).length / some.length)}% 를 25m 안으로 지남`);
  return out;
}

const all = Object.fromEntries(Object.keys(GROUND).map((g) => [g, route(g)]));
writeFileSync(new URL('../shared/merc-routes.js', import.meta.url), `// 고양이 용병이 사냥터를 도는 길 [x, z, 1 이면 서서 싸우는 자리] · 끝에서 처음으로 이어진다
// 손으로 고치지 않는다: node tools/merc-routes.js 가 만든다 (지도가 바뀌어 server/mercs.check.js 가 막혔다고 하면 다시 돌린다)
export const MERC_ROUTES = {
${Object.entries(all).map(([g, r]) => `  ${g}: ${JSON.stringify(r)},`).join('\n')}
};
`);
