// 눈꽃 설산 (Lv50~60 사냥터): 안개 늪 서쪽 너머 빈 땅. 걸어서는 못 가고 마을 사냥터 포탈로만 오간다 (docs/설산_사냥터_설계.md)
// 숲·늪·사막처럼 들판과 z 가 같아(inField 참) 들판 쪽으로 친다. 설산인지는 inMount 로 따로 본다
// 이 파일은 world.js 를 불러오지 않는다 (world.js 가 이 파일을 불러 막힌 곳·땅 높이에 쓴다). shared/snow.js 는 눈사람 만들기라 이름이 다르다
//
// 모양: 남쪽 끝 입구에서 북쪽 꼭대기로 올라가는 세 단. 기본 카메라가 남쪽에서 보므로 높은 곳이 늘 화면 위쪽에 있다
//   자작나무 눈밭(z 452 ~) → 절벽 → 거울 얼음 호수(z 300 ~ 452) → 절벽 → 눈보라 봉우리(~ z 300). 절벽 줄은 구불구불하다 (cliffZ)
//   단과 단 사이는 서쪽·동쪽 갈지자 비탈길로만 이어진다: 절벽은 막혀 있고 길이 지나는 곳만 트여 있다
//   길은 한 바퀴 돈다
//     서쪽: 입구 → 통나무 산장 → (큰사슴 빈터) → 온천 → 얼어붙은 폭포 → 얼음에 갇힌 큰 뼈 → 꼭대기 눈밭
//     동쪽: 입구 → 얼어붙은 물레방아 → 호숫가 낚시터 → 출렁다리 → 돌 대피소 → 얼음 문 → 꼭대기 눈밭
//     가운데: 호수를 가로지르는 얼음길 · 눈밭을 가로지르는 돌탑 길
// 높이는 화면에서만 쓴다 (mountHeight): 걷기·부딪힘은 평평한 땅 그대로 (마을 언덕·사막 언덕과 같다)
// 좌표: +x 동쪽, +z 남쪽

export const MOUNT = { x0: -1100, x1: -700, z0: 150, z1: 610 }; // 걸을 수 있는 대략의 네모 (가장자리는 물결): 400 × 460m
export const MOUNT_EDGE = 20; // 가장자리 바깥으로 이만큼 둘레를 그린다
export const MOUNT_MID = { x: (MOUNT.x0 + MOUNT.x1) / 2, z: (MOUNT.z0 + MOUNT.z1) / 2 };
// 땅 그림(한 변 500m)까지 덮는다. 동쪽 끝(-644)은 안개 늪 서쪽 끝(-585 쯤)과 59m 떨어진다
export const inMount = (x, z) => x > MOUNT.x0 - 64 && x < MOUNT.x1 + 56 && z > MOUNT.z0 - 14 && z < MOUNT.z1 + 50;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// 가장자리까지 남은 거리 (m, 안쪽이 +). 네 변이 크게 물결친다
export function mountEdge(x, z) {
  const wob = (t, k) => 4 * Math.sin(t * 0.035 + k) + 1.8 * Math.sin(t * 0.11 + 2 * k);
  return Math.min(x - MOUNT.x0 + wob(z, 3), MOUNT.x1 - x + wob(z, 6), z - MOUNT.z0 + wob(x, 2), MOUNT.z1 - z + wob(x, 4));
}

// 입구 포탈 (설산 → 마을): 남쪽 가운데, 산 쪽(북쪽)을 바라봄
export const MOUNT_ENTRY = { x: -900, z: 598 };
export const MOUNT_ZONES = [
  { id: 'birch', name: '자작나무 눈밭', lv: [50, 53] },
  { id: 'lake', name: '거울 얼음 호수', lv: [53, 57] },
  { id: 'peak', name: '눈보라 봉우리', lv: [57, 60] },
];
// 단을 가르는 절벽 줄 (k 0: 눈밭과 호수 사이 · 1: 호수와 봉우리 사이): 그 x 에서 절벽 가운데의 z
const CLIFF_Z = [452, 300];
export const cliffZ = (k, x) => CLIFF_Z[k] + 5 * Math.sin(x * 0.031 + k * 2) + 2.5 * Math.sin(x * 0.083 + 1 + k);
export const mountZone = (x, z) => (z > cliffZ(0, x) ? 0 : z > cliffZ(1, x) ? 1 : 2);

// ── 표지 ──
// 쉼터 셋 (사막의 오아시스 자리): 모닥불이 있고 몬스터가 오지 않는다. 이정표와 썰매가 놓일 자리 (아직 없음)
export const RESTS = [
  { id: 'r0', name: '통나무 산장', x: -950, z: 534, r: 12 },
  { id: 'r1', name: '온천', x: -1032, z: 404, r: 13 },
  { id: 'r2', name: '돌 대피소', x: -754, z: 236, r: 11 },
];
export const LODGE = { x: RESTS[0].x - 3, z: RESTS[0].z - 4 }; // 통나무집 (쉼터 북서쪽, 문은 남쪽)
export const SPRING = { x: RESTS[1].x - 2, z: RESTS[1].z - 1, water: 5 }; // 김 나는 온천 못 (들어갈 수 없음)
export const SPRING_CAVE = { x: SPRING.x, z: SPRING.z - 9, rot: 0 }; // 온천 뒤 굴 입구: 던전 '김 서린 온천 굴' 포탈 (shared/dungeon.js DUNGEONS[5]). 남쪽(온천 쪽)을 바라봄
export const SHELTER = { x: RESTS[2].x + 2, z: RESTS[2].z - 4 }; // 돌을 쌓은 대피소
// 거울 얼음 호수: 꽁꽁 얼어 걸어 다닌다 (미끄러짐은 아직 없음). 가운데 북쪽이 일각고래 싸움터가 될 자리
export const LAKE = { x: -870, z: 375, r: 46 };
export const LAKE_ARENA = 24; // 호수 한가운데 일각고래 싸움터 반지름 (몬스터를 두지 않는다)
// 얼음판 (호수): 달리기가 fast 배 빨라지지만 빠르기가 grip 초에 걸쳐 따라와서, 멈추거나 방향을 바꾸면 가던 쪽으로 밀린다. dash: 몬스터 돌진이 이만큼 멀리
export const MOUNT_ICE = { fast: 1.1, grip: 0.28, dash: 1.3 };
export const mountIceAt = (x, z) => inMount(x, z) && lakeIn(x, z) > 0.5;
export const lakeIn = (x, z) => LAKE.r - Math.hypot(x - LAKE.x, z - LAKE.z) + 2.2 * Math.sin(Math.atan2(z - LAKE.z, x - LAKE.x) * 5 + 1); // 호숫가까지 (m, 얼음 위가 +)
export const CLEARING = { x: -1052, z: 520, r: 20 }; // 자작나무 빈터 (필드보스 큰사슴 자리, 아직 없음)
export const SUMMIT = { x: -900, z: 186, r: 24 }; // 꼭대기 눈밭 (필드보스 눈꽃 매머드 자리: MOUNT_MAMMOTH)
export const SUMMIT_FLAG = { x: -894, z: 166 }; // 꼭대기 깃발 (눈밭 북쪽 끝)
export const MILL = { x: -800, z: 540, r: 8 }; // 얼어붙은 물레방아
export const TOWERS = { x: -900, z: 490, r: 8 }; // 눈 덮인 돌탑 무리
export const FISH_HUT = { x: -818, z: 396, r: 5 }; // 호숫가 얼음낚시 천막
export const FISH_HOLES = [{ x: -832, z: 388 }, { x: -842, z: 398 }, { x: -846, z: 380 }, { x: -872, z: 412 }, { x: -900, z: 402 }]; // 얼음낚시 구멍: 여기서만 낚시한다 (shared/world.js waterNear 'ice')
export const FISH_HOLE_R = 1.4; // 구멍 반지름 (m)
export const FALLS = { x: -1074, z: cliffZ(1, -1074) + 2, r: 7 }; // 얼어붙은 폭포: 서쪽 끝 절벽에 붙어 있다
export const BIG_BONES = { x: -1058, z: 250, r: 12, rot: 0.5 }; // 얼음에 갇힌 큰 뼈
export const ICE_GATE = { x: -738, z: 184, r: 7, rot: 0 }; // 둥지로 가는 얼음 문. 남쪽을 바라봄
export const NEST_GATE = { x: ICE_GATE.x, z: ICE_GATE.z + 3.2, rot: 0 }; // 얼음 문 앞: 던전 '바람 끝 둥지' 포탈 (shared/dungeon.js DUNGEONS[6])
// 얼음 골짜기: 동쪽 봉우리 어귀를 가로지르는 깊은 틈. 출렁다리로만 건넌다
export const CREVASSE = { x0: -836, x1: -712, z: 263, half: 3.4 };
export const BRIDGE = { x: -772, half: 2.6 }; // 다리 가운데 x 와 걸을 수 있는 반폭

// 다져진 눈길: 큰길 둘(서쪽·동쪽)과 가로지르는 길, 쉼터로 드는 샛길 (보이기만, 막지 않음). 길 둘레는 눈더미가 낮다
export const MOUNT_PATH_HALF = 2.8, TRAIL_HALF = 2;
const FORK = [-900, 572], W0 = [-1002, 504], E0 = [-806, 500], W_LAKE = [-1012, 390], E_LAKE = [-784, 392], E_TOP = [-766, 214];
export const MOUNT_PATHS = [
  { half: MOUNT_PATH_HALF, pts: [[-900, 606], FORK] }, // 입구
  { half: MOUNT_PATH_HALF, pts: [FORK, [-930, 560], [-958, 554], [-985, 528], W0, [-1000, 480], [-986, 468], [-1010, 458], [-988, 448], [-1006, 436], [-1004, 418], W_LAKE, [-1020, 366], [-1034, 340],
    [-1024, 318], [-1046, 306], [-1022, 294], [-1040, 282], [-1030, 262], [-1010, 236], [-975, 214], [-940, 198], [-914, 190]] }, // 서쪽
  { half: MOUNT_PATH_HALF, pts: [FORK, [-868, 560], [-838, 548], [-822, 524], E0, [-796, 480], [-804, 468], [-780, 458], [-802, 448], [-786, 436], [-792, 416], E_LAKE, [-776, 366], [-772, 338],
    [-784, 318], [-760, 306], [-782, 294], [-768, 282], [BRIDGE.x, 272], [BRIDGE.x, 254], [-772, 240], E_TOP, [-790, 194], [-830, 184], [-868, 182], [-886, 184]] }, // 동쪽
];
export const MOUNT_TRAILS = [
  { half: TRAIL_HALF, pts: [W0, [-950, 498], [-900, 504], [-850, 498], E0] }, // 눈밭을 가로질러 돌탑을 지남
  { half: TRAIL_HALF, pts: [W_LAKE, [-960, 384], [-916, 388], [-870, 394], [-824, 392], E_LAKE] }, // 호수를 가로지르는 얼음길
  { half: TRAIL_HALF, pts: [W0, [-1028, 512]] }, // 자작나무 빈터로
  { half: TRAIL_HALF, pts: [[-1004, 418], [-1018, 410]] }, // 온천으로
  { half: TRAIL_HALF, pts: [E_TOP, [-748, 198], [ICE_GATE.x - 1, ICE_GATE.z + 5]] }, // 얼음 문으로
];
const SEGS = [...MOUNT_PATHS, ...MOUNT_TRAILS].flatMap(({ half, pts: P }) => P.slice(1).map(([bx, bz], i) => {
  const [ax, az] = P[i], dx = bx - ax, dz = bz - az;
  return { ax, az, dx, dz, L2: dx * dx + dz * dz, add: MOUNT_PATH_HALF - half, x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
}));
// 가장 가까운 길 가운데까지 (m). 좁은 샛길은 그만큼 더 멀다고 쳐서, 어느 길이든 MOUNT_PATH_HALF 보다 가까우면 길 위다
export function mountPathDist(x, z) {
  let best = Infinity;
  for (const g of SEGS) {
    const m = best - g.add;
    if (x < g.x0 - m || x > g.x1 + m || z < g.z0 - m || z > g.z1 + m) continue;
    const t = Math.max(0, Math.min(1, ((x - g.ax) * g.dx + (z - g.az) * g.dz) / g.L2));
    const d = Math.sqrt((x - g.ax - g.dx * t) ** 2 + (z - g.az - g.dz * t) ** 2) + g.add;
    if (d < best) best = d;
  }
  return best;
}
// 길을 step 마다 짚는다: { x, z, nx, nz(가는 방향의 옆), at 걸어온 거리 }
function* along(pts, step) {
  let left = step / 2, at = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, L = Math.hypot(dx, dz);
    for (; left < L; left += step) yield { x: ax + dx * left / L, z: az + dz * left / L, nx: dz / L, nz: -dx / L, at: at + left };
    left -= L; at += L;
  }
}

// ── 절벽과 비탈길 ──
const RAMP = 5.4; // 길 가운데에서 이만큼까지는 절벽이 트여 있다
// 비탈길 위인 정도 0~1 (절벽 둘레에서만 뜻이 있다)
const rampK = (x, z) => 1 - smooth(RAMP, RAMP + 7, mountPathDist(x, z));
export const CLIFF_HALF = 2.2; // 절벽 줄에서 이만큼 안은 못 지나간다
export function cliffBlocked(x, z, radius = 0) {
  for (let k = 0; k < 2; k++) if (Math.abs(z - cliffZ(k, x)) < CLIFF_HALF + radius && mountPathDist(x, z) > RAMP - radius) return true;
  return false;
}
export const crevasseIn = (x, z) => (x > CREVASSE.x0 && x < CREVASSE.x1 ? CREVASSE.half * Math.min(1, (x - CREVASSE.x0) / 14, (CREVASSE.x1 - x) / 14) - Math.abs(z - CREVASSE.z) : -99); // 틈 가장자리까지 (m, 안이 +). 양 끝은 좁아진다
const onBridge = (x, radius) => Math.abs(x - BRIDGE.x) < BRIDGE.half - radius;

// 비워 두는 둥근 곳들 (나무·바위·눈더미가 비켜 간다)
const OPEN = [
  { ...MOUNT_ENTRY, r: 15 }, ...RESTS, { ...LAKE, r: LAKE.r + 3 }, CLEARING, SUMMIT, MILL, TOWERS, FISH_HUT, FALLS, BIG_BONES, ICE_GATE,
  { x: BRIDGE.x, z: CREVASSE.z, r: 9 },
];
// 비워 두는 곳 가장자리까지 (m, 안이면 음수). 15m 넘게 먼 곳은 모두 15 로 친다
export const openDist = (x, z) => {
  let d = 15;
  for (const o of OPEN) {
    const dx = x - o.x, dz = z - o.z, m = d + o.r;
    if (dx > m || -dx > m || dz > m || -dz > m) continue;
    d = Math.min(d, Math.sqrt(dx * dx + dz * dz) - o.r);
  }
  return d;
};

// ── 깊은 눈더미 ── 길 밖에 군데군데 있는 둥근 눈밭. 들어가면 학생만 느려진다 (MOUNT_DRIFT_SLOW · 몬스터는 그대로 · 다치지 않는다)
export const MOUNT_DRIFT_SLOW = 0.8;
export const FIRE_WARM = { r: 4, heal: 2 }; // 모닥불 곁 r m 안에서는 체력이 heal 배로 찬다
export const byFire = (x, z) => CAMPFIRES.some((f) => (x - f.x) ** 2 + (z - f.z) ** 2 < FIRE_WARM.r ** 2);
export const DRIFTS = (() => {
  const rand = seeded(20270103), out = [];
  for (let i = 0; i < 6000 && out.length < 30; i++) {
    const x = MOUNT.x0 + rand() * (MOUNT.x1 - MOUNT.x0), z = MOUNT.z0 + rand() * (MOUNT.z1 - MOUNT.z0), r = 4 + rand() * 2.5;
    if (mountEdge(x, z) < r + 4 || mountPathDist(x, z) < MOUNT_PATH_HALF + r + 1.5 || openDist(x, z) < r + 3 || lakeIn(x, z) > -r - 4 || crevasseIn(x, z) > -r - 6) continue;
    if (Math.abs(z - cliffZ(0, x)) < r + 9 || Math.abs(z - cliffZ(1, x)) < r + 9 || out.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + r + 14)) continue;
    out.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r: Math.round(r * 10) / 10 });
  }
  return out;
})();
// 눈더미 가장자리까지 (m, 안이 +). 눈더미 밖 멀리는 -9
export function driftIn(x, z) {
  let d = -9;
  for (const o of DRIFTS) { const dx = x - o.x, dz = z - o.z; if (dx > o.r + 3 || -dx > o.r + 3 || dz > o.r + 3 || -dz > o.r + 3) continue; d = Math.max(d, o.r - Math.sqrt(dx * dx + dz * dz)); }
  return d;
}
export const mountDriftAt = (x, z) => driftIn(x, z) > 0.4; // 가장자리 비탈을 조금 지나야 빠진다

// ── 땅 높이 (m) ── 단마다 조금씩 오르고, 절벽에서 껑충 오른다. 길이 지나는 곳은 절벽이 긴 비탈로 풀린다
// 눈밭 0 ~ 4 · 호수 단 10 ~ 12 · 봉우리 단 24 ~ 32. 길·쉼터·호수 둘레는 눈더미 없이 고르다
export const MOUNT_TOP = 46; // 가장 높은 곳보다 조금 넉넉히 (화면 밖 거르기 여유)
const TIER = [(z) => 4 * smooth(592, 468, z), (z) => 10 + 2 * smooth(440, 320, z), (z) => 24 + 8 * smooth(288, 176, z)];
// 둘레 산: 못 가는 바깥을 높여 세상 끝을 가린다. 북쪽이 가장 높고 남쪽은 낮다 (카메라가 그쪽에 있다)
function rim(x, z, e) {
  if (e > 0) return 0;
  const out = Math.min(x - MOUNT.x0, MOUNT.x1 - x, z - MOUNT.z0, MOUNT.z1 - z) + MOUNT_EDGE + 1; // 땅 그림 끝까지 남은 거리
  const south = smooth(MOUNT.z1 - 30, MOUNT.z1, z);
  return smooth(0, 10, -e) * smooth(0, 6, out) * (9 + 2.2 * Math.sin(x * 0.09 + 1) * Math.sin(z * 0.08)) * (1 - 0.7 * south);
}
export function mountHeight(x, z) {
  const e = mountEdge(x, z), path = mountPathDist(x, z), k = 1 - smooth(RAMP, RAMP + 7, path);
  const W = 3 + 15 * k; // 절벽이 풀리는 폭의 반: 길 위는 길게
  let h = TIER[0](z);
  h += (TIER[1](z) - h) * smooth(cliffZ(0, x) + W, cliffZ(0, x) - W, z);
  h += (TIER[2](z) - h) * smooth(cliffZ(1, x) + W, cliffZ(1, x) - W, z);
  const lake = smooth(-10, 0, lakeIn(x, z));
  h += (11 - h) * lake; // 호수는 수평
  const flat = Math.min(smooth(1.5, 12, path), smooth(0, 10, openDist(x, z))) * (1 - lake);
  h += flat * smooth(-8, 3, e) * (0.55 + 0.55 * Math.sin(x * 0.13 + Math.sin(z * 0.09) * 2) * Math.sin(z * 0.11 + 1.3) + 0.3 * Math.sin(x * 0.31 + z * 0.27)); // 바람에 쌓인 눈더미
  h += 0.55 * smooth(-2, 2.5, driftIn(x, z)); // 깊은 눈더미는 도톰하게 솟는다
  const crack = crevasseIn(x, z);
  if (crack > -3 && Math.abs(x - BRIDGE.x) > 3) h -= 7 * smooth(-1, CREVASSE.half * 0.7, crack) * smooth(3, 6.5, Math.abs(x - BRIDGE.x)); // 얼음 골짜기는 꺼진다 (다리 밑은 그대로)
  return h + rim(x, z, e);
}

// ── 설산 지도 ── 절벽 바위(장식: 막는 것은 cliffBlocked) · 자작나무 · 전나무 · 바위 · 얼음 기둥 · 눈 무더기·마른 가지(안 부딪힘) · 길 깃대 · 모닥불
// 모닥불: 쉼터 셋과 길가 여섯 곳
export const CAMPFIRES = [
  ...RESTS.map((r) => ({ x: r.x + 3.5, z: r.z + 3, rest: true })),
  { x: -871.5, z: 567 }, { x: -994.5, z: 492 }, { x: -803.5, z: 441 }, { x: -1023, z: 350 }, { x: -1004.5, z: 240 }, { x: -800, z: 198 },
];
function generateMount(seed = 20270101) {
  const rand = seeded(seed);
  const rnd = () => ({ x: MOUNT.x0 + rand() * (MOUNT.x1 - MOUNT.x0), z: MOUNT.z0 + rand() * (MOUNT.z1 - MOUNT.z0) });
  const solid = []; // 이미 놓은 것 { x, z, r }
  const near = new Map(); // 16m 칸 → 그 칸의 것들
  const nk = (x, z) => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  const free = (x, z, r, gap) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of near.get(nk(x + i * 16, z + j * 16)) ?? []) if ((x - o.x) ** 2 + (z - o.z) ** 2 < (r + o.r + gap) ** 2) return false;
    return true;
  };
  const keep = (o) => { const k = nk(o.x, o.z); if (!near.has(k)) near.set(k, []); near.get(k).push(o); };
  const put = (o) => { solid.push(o); keep(o); };
  for (const c of CAMPFIRES) keep({ x: c.x, z: c.z, r: 1.6 });
  const cliffNear = (x, z, m) => Math.abs(z - cliffZ(0, x)) < m || Math.abs(z - cliffZ(1, x)) < m;
  const clear = (x, z, m) => mountEdge(x, z) > m && mountPathDist(x, z) > MOUNT_PATH_HALF + 1.2 + m && openDist(x, z) > m && !cliffNear(x, z, CLIFF_HALF + 2 + m) && crevasseIn(x, z) < -1.5 - m;

  // 절벽 바위: 절벽 줄을 따라 이어 세운다. 비탈길이 지나는 곳은 비운다. up: 그 절벽이 오르는 높이 (m)
  const cliffs = [];
  for (let k = 0; k < 2; k++) for (let x = MOUNT.x0 - 14; x < MOUNT.x1 + 14; x += 3.1) {
    const z = cliffZ(k, x);
    if (mountPathDist(x, z) < RAMP + 3.5) continue;
    cliffs.push({ x, z: z + (rand() - 0.5) * 1.2, r: 2.7 + rand() * 1.1, h: 1.6 + rand() * 2.2, up: k ? 12 : 6, rot: rand() * 6.28, look: Math.floor(rand() * 3) });
  }
  // 바위: 봉우리에 많고 뾰족하다
  const rocks = [];
  for (let i = 0, made = 0; i < 8000 && made < 170; i++) {
    const { x, z } = rnd(), zone = mountZone(x, z);
    if (rand() > [0.35, 0.5, 1][zone]) continue;
    const tall = zone === 2 && rand() < 0.4;
    const r = tall ? 1.4 + rand() * 1.2 : 0.7 + rand() * 1.1;
    if (lakeIn(x, z) > -3 || !clear(x, z, r + 0.6) || !free(x, z, r, 3)) continue;
    const o = { x, z, r, h: tall ? 3.5 + rand() * 4 : r * (0.8 + rand() * 0.5), rot: rand() * 6.28, look: Math.floor(rand() * 3) };
    rocks.push(o); put(o); made++;
  }
  // 자작나무: 눈밭에 숲을 이루고, 호수 단에는 드문드문
  const birches = [];
  for (let i = 0; i < 16000 && birches.length < 330; i++) {
    const c = birches.length % 4 ? birches[birches.length - 1] : null; // 서넛씩 모여 선다
    const { x, z } = c ? { x: c.x + (rand() - 0.5) * 9, z: c.z + (rand() - 0.5) * 9 } : rnd();
    const zone = mountZone(x, z);
    if (zone === 2 || (zone === 1 && rand() > 0.12)) continue;
    const s = 0.85 + rand() * 0.5;
    if (lakeIn(x, z) > -3 || !clear(x, z, 0.8) || !free(x, z, 0.3, 2.3)) continue;
    const o = { x, z, s, r: 0.28 * s, rot: rand() * 6.28 };
    birches.push(o); put(o);
  }
  // 전나무: 호수 단 둘레에 많고, 눈밭과 봉우리에는 조금
  const firs = [];
  for (let i = 0; i < 12000 && firs.length < 190; i++) {
    const { x, z } = rnd(), zone = mountZone(x, z);
    if (rand() > [0.3, 1, 0.22][zone]) continue;
    const s = 0.85 + rand() * 0.6;
    if (lakeIn(x, z) > -3 || !clear(x, z, 1) || !free(x, z, 0.45, 2.8)) continue;
    const o = { x, z, s, r: 0.42 * s, rot: rand() * 6.28 };
    firs.push(o); put(o);
  }
  // 얼음 기둥: 호숫가와 봉우리에 무리 지어
  const spikes = [];
  for (let i = 0; i < 9000 && spikes.length < 70; i++) {
    const { x, z } = rnd(), zone = mountZone(x, z);
    if (zone === 0 || (zone === 1 && lakeIn(x, z) < -14)) continue;
    const s = 0.8 + rand() * 0.8;
    if (lakeIn(x, z) > -2 || !clear(x, z, 1) || !free(x, z, 0.6 * s, 2.6)) continue;
    const o = { x, z, s, r: 0.6 * s, rot: rand() * 6.28 };
    spikes.push(o); put(o);
  }
  // 길 깃대 (장식): 24m 마다 길 양옆을 번갈아. 눈보라 속에서 길을 놓치지 않게
  const flags = [];
  for (const t of [...MOUNT_PATHS, ...MOUNT_TRAILS.slice(0, 2)]) { let k = 0; for (const p of along(t.pts, 24)) { const s = k++ % 2 ? -1 : 1, x = p.x + p.nx * 3.8 * s, z = p.z + p.nz * 3.8 * s; if (lakeIn(x, z) < -1 && crevasseIn(x, z) < -2 && !cliffBlocked(x, z, 1) && free(x, z, 0.3, 0.8)) { flags.push({ x, z, rot: rand() * 0.6 - 0.3 }); keep({ x, z, r: 0.3 }); } } }
  // 눈 무더기 · 마른 가지 · 잔돌 (장식, 안 부딪힘): 길가와 길 밖에 드문드문. kind: mound 눈 무더기 · twig 마른 가지 · stones 눈 덮인 잔돌 · tuft 마른 풀
  const bits = [];
  const KIT = [['mound', 'mound', 'twig', 'twig', 'tuft', 'tuft', 'stones'], ['mound', 'mound', 'stones', 'stones', 'twig', 'tuft'], ['mound', 'stones', 'stones', 'stones', 'twig']];
  const bit = (x, z) => {
    if (mountEdge(x, z) < 2 || mountPathDist(x, z) < MOUNT_PATH_HALF + 0.8 || lakeIn(x, z) > -1 || cliffNear(x, z, CLIFF_HALF + 1.5) || crevasseIn(x, z) > -1.5 || !free(x, z, 0.3, 0.3) || RESTS.some((o) => Math.hypot(x - o.x, z - o.z) < o.r - 2)) return;
    const K = KIT[mountZone(x, z)];
    bits.push({ x, z, s: 0.8 + rand() * 0.6, rot: rand() * 6.28, kind: K[Math.floor(rand() * K.length)] });
    keep({ x, z, r: 0.3 });
  };
  for (const { pts } of [...MOUNT_PATHS, ...MOUNT_TRAILS]) for (const p of along(pts, 4.4)) for (const side of [1, -1]) if (rand() < 0.75) { const d = 3.8 + rand() * rand() * 7, a = (rand() - 0.5) * 3; bit(p.x + p.nx * side * d + p.nz * a, p.z + p.nz * side * d - p.nx * a); }
  for (let i = 0; i < 1100; i++) { const { x, z } = rnd(); bit(x, z); }
  const colliders = [
    ...solid.map(({ x, z, r }) => ({ x, z, r })),
    ...CAMPFIRES.map((c) => ({ x: c.x, z: c.z, r: 0.7 })),
    ...[[-2.6, 0], [0, 0], [2.6, 0]].map(([dx, dz]) => ({ x: LODGE.x + dx, z: LODGE.z + dz, r: 2.6 })), // 통나무집
    { x: SPRING.x, z: SPRING.z, r: SPRING.water - 0.4 }, // 온천 못 (물가는 조금 밟을 수 있게)
    { x: SHELTER.x, z: SHELTER.z, r: 3.1 },
    { x: MILL.x, z: MILL.z, r: 2.8 }, { x: MILL.x + 3.1, z: MILL.z, r: 1.6 }, // 물레방앗간과 바퀴
    ...[[0, 0, 1.1], [2.6, 1.2, 0.8], [-2.4, 1.6, 0.9], [1.2, -2.4, 0.7], [-1.6, -2, 0.6]].map(([dx, dz, r]) => ({ x: TOWERS.x + dx, z: TOWERS.z + dz, r })), // 돌탑
    { x: FISH_HUT.x, z: FISH_HUT.z, r: 1.7 },
    ...[-1, 0, 1].map((k) => ({ x: FALLS.x + k * 3.2, z: FALLS.z, r: 2.2 })), // 얼어붙은 폭포
    ...[-1, 1].map((k) => ({ x: BIG_BONES.x + Math.cos(BIG_BONES.rot) * 3.4 * k, z: BIG_BONES.z + Math.sin(BIG_BONES.rot) * 3.4 * k, r: 3 })), // 뼈를 가둔 얼음덩이
    ...[-1, 1].map((k) => ({ x: ICE_GATE.x + 3.4 * k, z: ICE_GATE.z, r: 1.5 })), // 얼음 문 기둥 (가운데는 나중에 던전 포탈)
    { x: ICE_GATE.x, z: ICE_GATE.z - 1.2, r: 2.4 },
    { ...SUMMIT_FLAG, r: 1.2 },
  ];
  return { cliffs, rocks, birches, firs, spikes, flags, bits, colliders };
}
export const MOUNT_MAP = generateMount();

// 부딪힘 원을 4m 칸에 나눠 둔다 (forest.js·swamp.js·desert.js 와 같은 셈)
const CELL = 4;
const cellKey = (cx, cz) => cx * 4096 + cz;
const CELLS = new Map();
export function addMountCollider(c) {
  const x0 = Math.floor((c.x - c.r - 1) / CELL), x1 = Math.floor((c.x + c.r + 1) / CELL);
  const z0 = Math.floor((c.z - c.r - 1) / CELL), z1 = Math.floor((c.z + c.r + 1) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const k = cellKey(cx, cz);
    if (!CELLS.has(k)) CELLS.set(k, []);
    CELLS.get(k).push(c);
  }
}
for (const c of MOUNT_MAP.colliders) addMountCollider(c);

export function mountBlocked(x, z, radius) {
  if (mountEdge(x, z) < radius) return true;
  if (cliffBlocked(x, z, radius)) return true;
  if (crevasseIn(x, z) > -radius && !onBridge(x, radius)) return true;
  for (const c of CELLS.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
    const rr = c.r + radius;
    if ((x - c.x) ** 2 + (z - c.z) ** 2 < rr * rr) return true;
  }
  return false;
}

// ── 이정표와 썰매 (사막 STOPS 와 같은 틀 · client/src/sled.js 가 그리고 server/oasis.js 가 받는다) ──
// sign 이면 가 본 쉼터와 입구 사이를 바로 오가고, sled 면 썰매를 빌려 탄다. 가 본 쉼터는 RESTS 차례의 비트로 저장한다 (쉼터에 걸어 들어서면 가 본 것)
export const MOUNT_STOPS = [
  { id: 'gate', name: '설산 입구', x: MOUNT_ENTRY.x + 6, z: MOUNT_ENTRY.z, sign: true },
  ...RESTS.map((r) => ({ id: r.id, name: r.name, x: r.x, z: r.z + 5, sign: true, sled: true })),
];
export const MSTOP_REACH = 2.8; // 이정표나 썰매에서 이만큼 안이면 쓸 수 있다 (m)
export const mstopSled = (s) => ({ x: s.x + 1.9, z: s.z }); // 이정표 오른쪽에 세워 둔다
export const mstopNear = (x, z, reach = MSTOP_REACH) => MOUNT_STOPS.findIndex((s) => Math.hypot(s.x - x, s.z - z) < reach || (s.sled && Math.hypot(mstopSled(s).x - x, mstopSled(s).z - z) < reach));
export const mstopBit = (k) => { const i = RESTS.findIndex((o) => o.id === MOUNT_STOPS[k]?.id); return i < 0 ? 0 : 1 << i; }; // 0: 늘 갈 수 있다 (입구)
export const mstopOpen = (k, seen) => !!MOUNT_STOPS[k] && (!mstopBit(k) || !!(seen & mstopBit(k)));
export const mstopArrive = (k) => ({ x: MOUNT_STOPS[k].x, z: MOUNT_STOPS[k].z + 1.7 }); // 이정표 앞 (남쪽)
for (const s of MOUNT_STOPS) { addMountCollider({ x: s.x, z: s.z, r: 0.25 }); if (s.sled) addMountCollider({ x: mstopSled(s).x, z: mstopSled(s).z, r: 0.5 }); }
// 썰매: 내리막은 달리기의 down 배 · 평평한 곳은 flat 배 · 오르막은 끌고 걸어서 up 배 (공격하거나 맞으면 내린다). slope: 이 기울기부터 내리막·오르막으로 친다
export const SLED = { down: 2, flat: 1.3, up: 0.57, slope: 0.05 };
// 지금 가는 쪽(dx, dz: 길이 1)의 기울기로 빠르기 배수를 정한다. 눈더미 같은 잔 굴곡에 흔들리지 않게 4m 앞뒤를 본다
export function sledSpeed(x, z, dx, dz) {
  const s = (mountHeight(x + dx * 4, z + dz * 4) - mountHeight(x - dx * 4, z - dz * 4)) / 8, k = Math.max(-1, Math.min(1, s / SLED.slope));
  return k < 0 ? SLED.flat + (SLED.down - SLED.flat) * -k : SLED.flat + (SLED.up - SLED.flat) * k;
}

// ── 필드보스 (docs/설산_사냥터_설계.md 4장) ── 번호는 b8 부터 (b5~b7 은 사막). 봉우리 보스는 아직 없다
// 실로폰 큰사슴: 자작나무 빈터 한가운데, 입구 쪽을 본다
export const MOUNT_ELK = { id: 'b8', kind: 'silo', lv: 52, x: CLEARING.x, z: CLEARING.z, arena: CLEARING.r, rot: Math.atan2(MOUNT_ENTRY.x - CLEARING.x, MOUNT_ENTRY.z - CLEARING.z) };
// 압정 일각고래: 호수 한가운데 큰 숨구멍
export const MOUNT_WHALE = { id: 'b9', kind: 'ilgak', lv: 56, x: LAKE.x, z: LAKE.z, arena: LAKE_ARENA, rot: Math.atan2(RESTS[1].x - LAKE.x, 452 - LAKE.z) };
// 꼭대기 눈밭 필드보스 눈꽃 매머드 (docs/설산_사냥터_설계.md 4-3): 얼음 덩어리 속에서 잔다. 올라오는 길(남쪽)을 보고 있다
export const MOUNT_MAMMOTH = { id: 'b10', kind: 'maemeo', lv: 60, x: SUMMIT.x, z: SUMMIT.z, arena: 20, rot: 0 }; // 싸움터 20m: 눈밭 북쪽 끝의 깃발(SUMMIT_FLAG, 21m)이 밖에 놓이게
export const MOUNT_BOSSES = [MOUNT_ELK, MOUNT_WHALE, MOUNT_MAMMOTH];

// ── 몬스터 자리 (docs/설산_사냥터_설계.md 3장) ──
// 구역마다 [종류, 기본 레벨, 마릿수]. 3~5마리 무리로, 열에 여섯은 길에서 보이는 곳에 (사막 placeDesertMonsters 와 같은 셈)
// 펭귄은 늘 셋씩. 봉우리 몬스터는 아직 없다 (5단계)
const MOUNT_ZONE_KINDS = [
  { seed: 20270102, kinds: [['tokki', 50, 24], ['bunpil', 51, 20], ['alpaka', 52, 20], ['dambi', 53, 16]] }, // 자작나무 눈밭
  { seed: 20270104, kinds: [['penggwin', 54, 30], ['bada', 55, 20], ['wonsung', 56, 22], ['durumi', 57, 18]] }, // 거울 얼음 호수
  { seed: 20270106, kinds: [['yakeu', 57, 24], ['pyobeom', 58, 20], ['agiyong', 59, 22], ['seorin', 60, 24]] }, // 눈보라 봉우리
];
function placeMountMonsters() {
  const herds = []; // { x, z, r, mobs: [{ kind, lv, x, z, r }] }
  MOUNT_ZONE_KINDS.forEach((ZK, zi) => {
    const rand = seeded(ZK.seed), zone = MOUNT_ZONES[zi];
    const depth = (x, z) => (zi ? cliffZ(zi - 1, x) : MOUNT_ENTRY.z) - z; // 그 단에 들어서서 북쪽으로 온 거리
    const north = (x) => (zi < 2 ? cliffZ(zi, x) : MOUNT.z0 + 14); // 이 단의 북쪽 끝 (봉우리는 산 가장자리)
    const span = (x) => (zi ? cliffZ(zi - 1, x) : MOUNT_ENTRY.z) - north(x);
    const lvAt = (x, z) => Math.min(zone.lv[1], zone.lv[0] + Math.floor(Math.max(0, (depth(x, z) - 24) / (span(x) - 34)) * (zone.lv[1] - zone.lv[0] + 1)));
    const clearRing = (x, z, r) => { // 빙 도는 길과 그 안이 비었는지
      if (mountBlocked(x, z, 0.6)) return false;
      for (let a = 0; a < 12; a++) { const s = Math.sin(a * Math.PI / 6), c = Math.cos(a * Math.PI / 6); if (mountBlocked(x + s * r, z + c * r, 0.6) || mountBlocked(x + s * r / 2, z + c * r / 2, 0.6)) return false; }
      return true;
    };
    for (const [kind, base, total] of [...ZK.kinds].sort((a, b) => b[1] - a[1])) for (let left = total, i = 0; left > 0 && i < 40000; i++) {
      const x = MOUNT.x0 + rand() * (MOUNT.x1 - MOUNT.x0), z = MOUNT.z0 + rand() * (MOUNT.z1 - MOUNT.z0);
      if (mountZone(x, z) !== zi || depth(x, z) < 26) continue; // 입구 앞은 비운다
      const lv = lvAt(x, z), path = mountPathDist(x, z), R = 6.2; // R: 무리가 차지하는 반지름
      const onIce = kind === 'penggwin'; // 펭귄은 호수 얼음 위에만 (길에서 멀어도 된다)
      if (onIce ? lakeIn(x, z) < 4.5 : lv < base || lv > base + 1 || path > (rand() < 0.6 ? 24 : 60)) continue;
      if (path < MOUNT_PATH_HALF + R) continue;
      if (mountEdge(x, z) < R + 3 || (!onIce && openDist(x, z) < R + 2) || Math.abs(z - north(x)) < R + 6 || herds.some((h) => Math.hypot(x - h.x, z - h.z) < (onIce ? 17 : 26))) continue;
      if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE_ARENA + 10) continue; // 호수 한가운데는 일각고래 싸움터 (4단계)
      if (Math.hypot(x - SUMMIT.x, z - SUMMIT.z) < SUMMIT.r + 12) continue; // 꼭대기 눈밭은 매머드 싸움터 (5단계)
      if (Math.hypot(x - CLEARING.x, z - CLEARING.z) < CLEARING.r + 12 || CAMPFIRES.some((f) => Math.hypot(x - f.x, z - f.z) < R + 5)) continue; // 큰사슴 빈터와 모닥불 곁은 비운다
      let n = kind === 'penggwin' ? 3 : Math.min(left, 3 + Math.floor(rand() * 3));
      if (kind !== 'penggwin' && left - n > 0 && left - n < 3) n = left <= 5 ? left : left - 3; // 한두 마리만 남지 않게
      const mobs = [], a0 = rand() * Math.PI * 2;
      for (let k = 0; k < n; k++) { // 가운데 하나와 둘레에 나머지 (셋이면 모두 둘레)
        const mid = k === 0 && n > 3, a = a0 + (k / (n > 3 ? n - 1 : n)) * Math.PI * 2, d = mid ? 0 : 4 + rand() * 0.8, r = 1.1 + rand() * 0.5;
        mobs.push({ kind, lv: Math.max(base, lv - (rand() < 0.3 ? 1 : 0)), x: Math.round((x + Math.cos(a) * d) * 10) / 10, z: Math.round((z + Math.sin(a) * d) * 10) / 10, r: Math.round(r * 10) / 10 });
      }
      if (!mobs.every((m) => clearRing(m.x, m.z, m.r))) continue;
      herds.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r: R, mobs });
      left -= n;
    }
  });
  return herds;
}
export const MOUNT_MONSTERS = placeMountMonsters();
// 메인 퀘스트에서 찾아가는 곳 (client/src/main.js mountSee · tutFlags snow_*): 이 둘레 안에 들어서면 찾은 것으로 친다
export const MOUNT_SPOTS = { mill: { x: MILL.x, z: MILL.z, r: MILL.r + 5 }, hut: { x: FISH_HUT.x, z: FISH_HUT.z, r: FISH_HUT.r + 5 }, bones: { x: BIG_BONES.x, z: BIG_BONES.z, r: BIG_BONES.r + 5 }, gate: { x: ICE_GATE.x, z: ICE_GATE.z + 6, r: ICE_GATE.r + 6 } };
export const MOUNT_MOBS = MOUNT_MONSTERS.flatMap((h) => h.mobs); // 몬스터 한 마리씩 (번호는 'i' + 이 순서)
