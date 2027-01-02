// 깊은 숲 (Lv20~30 사냥터, 가명. 그 뒤는 안개 늪 Lv30~40 shared/swamp.js): 마을 섬 서쪽 바다 너머 들판 옆. 걸어서는 못 가고 포탈로만 오간다 (docs/숲_사냥터_설계.md)
// 들판처럼 같은 방·같은 좌표계 안이라 순간이동만 한다. z 가 들판(HALF + 14 보다 남쪽)과 같아 inField 도 참이다:
// 마을/들판 둘로 나누는 곳에서는 들판 쪽으로 친다 (던전과 같다). 숲인지는 inForest 로 따로 본다
// 이 파일은 world.js 를 불러오지 않는다 (world.js 가 이 파일을 불러 막힌 곳 판정에 쓴다)
//
// 모양: 둘레가 물결치는 네모난 숲. 남동쪽 끝 포탈(입구)에서 멀어질수록 깊고 레벨이 높다.
//   입구를 가운데로 한 두 겹 '덤불 벽'(덤불 원을 줄지어 둠)이 구역을 나누고, 벽마다 빈틈(목) 둘로만 지나간다
//   어귀(입구 ~ 80m) → 이끼 골짜기(80 ~ 150m) → 반딧불 숲속(150m ~). 가장 깊은 북서쪽 끝은 우두머리 공터
// 좌표: +x 동쪽, +z 남쪽

export const FOREST = { x0: -323, x1: -107, z0: 141, z1: 324 }; // 걸을 수 있는 대략의 네모 (가장자리는 물결): 216 × 183m. 덤불을 빼고 걸을 수 있는 넓이가 들판(반지름 80m)의 약 2배 (forest.check.js)
export const FOREST_EDGE = 15; // 가장자리 바깥으로 이만큼 숲 바닥·둘레 나무를 그린다 (동쪽은 들판 둘레 숲과 조금 겹치지만 한 번에 하나만 보인다)
export const FOREST_MID = { x: (FOREST.x0 + FOREST.x1) / 2, z: (FOREST.z0 + FOREST.z1) / 2 };
// 숲 땅인지 (그리는 둘레까지). 들판(x -101 ~ 101)·던전 칸(x 140 ~)과 겹치지 않는다
export const inForest = (x, z) => x < FOREST.x1 + 16 && x >= -350 && z > FOREST.z0 - 8; // 서쪽 -350(swamp.js SWAMP_SPLIT) 너머는 안개 늪 // 동쪽은 들판 걸을 수 있는 곳(약 x -87) 밖에서 끊는다 // 북쪽은 마을 바닷가(약 z 131) 밖에서 끊는다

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

// 가장자리까지 남은 거리 (m, 안쪽이 +). 네 변이 물결친다 (±3m 안팎)
export function forestEdge(x, z) {
  const wob = (t, k) => 2.2 * Math.sin(t * 0.083 + k) + 1.1 * Math.sin(t * 0.21 + 2 * k);
  return Math.min(x - FOREST.x0 + wob(z, 1), FOREST.x1 - x + wob(z, 4), z - FOREST.z0 + wob(x, 2), FOREST.z1 - z + wob(x, 3));
}

// 입구 포탈 (숲 → 들판): 남동쪽 끝, 숲 안쪽(북서)을 바라봄. 이름은 가는 곳
export const FOREST_ENTRY = { x: FOREST.x1 - 10, z: FOREST.z1 - 10 };
// 구역: 입구에서 잰 거리로 나눈다 (덤불 벽 반지름)
export const FOREST_ZONES = [
  { id: 'edge', name: '숲 어귀', to: 80, lv: [20, 23] },
  { id: 'moss', name: '이끼 골짜기', to: 150, lv: [23, 27] },
  { id: 'glow', name: '반딧불 숲속', to: Infinity, lv: [27, 31] }, // 끝은 MON_TOP 에서 자른다: 깊은 곳까지 몬스터가 드물어 조금 넘치게 잡아야 맨 위 레벨(Lv29~30) 사냥감이 넉넉하다
];
export const MON_TOP = 30; // 숲 몬스터의 가장 높은 레벨 (world.js MON_MAX_LV 는 설산까지 60)
export const forestDepth = (x, z) => Math.hypot(x - FOREST_ENTRY.x, z - FOREST_ENTRY.z);
export const forestZone = (x, z) => { const d = forestDepth(x, z); return FOREST_ZONES.findIndex((zn) => d < zn.to); };
// 입구에서 본 방향 (라디안, atan2(dz, dx)): 숲은 입구의 서쪽(π)~북쪽(-π/2) 사이에 펼쳐진다
const ang = (a) => ({ x: Math.cos(a), z: Math.sin(a) });
const at = (r, a) => ({ x: FOREST_ENTRY.x + ang(a).x * r, z: FOREST_ENTRY.z + ang(a).z * r });
// 덤불 벽의 빈틈(목): 벽마다 둘. a 는 방향, w 는 빈틈 너비(m)
export const FOREST_WALLS = [
  { r: 80, gaps: [{ a: -0.6 * Math.PI, w: 9 }, { a: -0.9 * Math.PI, w: 9 }] },
  { r: 150, gaps: [{ a: -0.72 * Math.PI, w: 9 }, { a: -0.55 * Math.PI, w: 8 }] },
];
// 가장 깊은 곳: 북서쪽 끝 공터 (필드보스 늑대 우두머리 자리)
export const FOREST_DEEP = { x: FOREST.x0 + 24, z: FOREST.z0 + 22, r: 14 };
// 이끼 골짜기 끝 개울가 웅덩이 (필드보스 물감통 대장 자리): 흙길에서 북쪽으로 비켜난 빈터. 가운데 POND_R m 는 얕은 물 (걸어 들어갈 수 있음)
export const FOREST_POND = { x: Math.round(FOREST_ENTRY.x + Math.cos(-0.56 * Math.PI) * 125), z: Math.round(FOREST_ENTRY.z + Math.sin(-0.56 * Math.PI) * 125), r: 12 };
export const POND_R = 5;
// 필드보스 둘 (들판 FIELD_BOSS 와 같은 모양): r 비워 둔 둘레 · arena 싸움터 반지름 (벗어나면 보스가 돌아감) · rot 처음 바라보는 쪽 (입구 쪽)
// id 는 모두의 화면에서 같은 이름 (b0 은 들판 철필통대장)
const faceEntry = (p) => Math.atan2(FOREST_ENTRY.x - p.x, FOREST_ENTRY.z - p.z);
export const FOREST_BOSSES = [
  { id: 'b1', kind: 'mulgam', lv: 25, x: FOREST_POND.x, z: FOREST_POND.z, r: FOREST_POND.r, arena: 22, rot: faceEntry(FOREST_POND) },
  { id: 'b2', kind: 'udu', lv: 30, x: FOREST_DEEP.x, z: FOREST_DEEP.z, r: FOREST_DEEP.r, arena: 24, rot: faceEntry(FOREST_DEEP) },
];
// 숲 던전 입구 공터 (shared/dungeon.js DUNGEONS 의 gate 가 쓴다): 포탈은 공터 가운데, 숲 입구 쪽을 바라봄 (나오면 그쪽으로 걸어 나감)
export const FOREST_DG = {
  // 엄마곰의 굴: 반딧불 숲속 서쪽 안쪽, 커다란 고목 밑 (고목은 포탈 뒤에 서서 막는다: FOREST_OLD_TREE)
  eomgom: { ...at(186, -0.9 * Math.PI), r: 9 },
};
for (const g of Object.values(FOREST_DG)) { g.x = Math.round(g.x); g.z = Math.round(g.z); g.rot = faceEntry(g); }
// 숲 샘 둘 (계곡 물고기 낚시 · 물잠자리): 이끼 골짜기 샘 · 반딧불 숲속 샘. 가운데 water m 가 얕은 물 (걸어 들어갈 수 있음), r 은 비워 둔 둘레
export const FOREST_SPRINGS = [
  { name: '이끼 샘', ...at(116, -0.84 * Math.PI), r: 8, water: 3.6 },
  { name: '반딧불 샘', ...at(185, -0.8 * Math.PI), r: 8, water: 3.6 },
];
for (const sp of FOREST_SPRINGS) { sp.x = Math.round(sp.x); sp.z = Math.round(sp.z); }
// 숲 샘 물 위인지 (가장자리 pad m 안쪽까지만)
export const forestSpringAt = (x, z, pad = 0) => FOREST_SPRINGS.find((sp) => Math.hypot(x - sp.x, z - sp.z) < sp.water - pad) ?? null;
// 엄마곰의 굴 포탈 뒤 고목 (밑동 반지름 r, 부딪힘)
export const FOREST_OLD_TREE = { x: FOREST_DG.eomgom.x - Math.sin(FOREST_DG.eomgom.rot) * 4, z: FOREST_DG.eomgom.z - Math.cos(FOREST_DG.eomgom.rot) * 4, r: 1.5 };
// 흙길: 입구 → 첫 벽 빈틈 → 둘째 벽 빈틈 → 가장 깊은 공터 (굽이치는 꺾은선)
export const FOREST_PATH = [
  FOREST_ENTRY, at(30, -0.7 * Math.PI), at(56, -0.63 * Math.PI), at(80, -0.6 * Math.PI), at(108, -0.66 * Math.PI),
  at(130, -0.7 * Math.PI), at(150, -0.72 * Math.PI), at(178, -0.74 * Math.PI), at(205, -0.76 * Math.PI), FOREST_DEEP,
];
// 점에서 흙길까지 거리 (m)
export function forestPathDist(x, z) {
  let best = Infinity;
  for (let i = 1; i < FOREST_PATH.length; i++) {
    const a = FOREST_PATH[i - 1], b = FOREST_PATH[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return best;
}
export const FOREST_PATH_HALF = 1.4; // 흙길 반폭 (보이기만, 막지 않음)
// 길목: 흙길 둘레 FOREST_LOST m 안과 입구 공터. 깊은 숲 컨셉 '길을 잃는 숲' — 길목을 벗어나면 미니맵이 안개에 가려 안 보인다 (client/src/minimap.js)
export const FOREST_LOST = 3;
export const onForestPath = (x, z) => forestPathDist(x, z) < FOREST_PATH_HALF + FOREST_LOST || Math.hypot(x - FOREST_ENTRY.x, z - FOREST_ENTRY.z) < 18;

// 숲 지도: 덤불(못 지나가는 빽빽한 나무 덩이) · 띄엄띄엄 선 나무 · 부딪힘 원
function generateForest(seed = 20261208) {
  const rand = seeded(seed);
  const thickets = []; // { x, z, r, wall } 덤불 덩이 (나무 여러 그루를 빽빽이 그린다)
  // 덤불 벽: 입구를 가운데로 둥글게, 숲 밖으로 나갈 때까지 (빈틈만 남긴다)
  for (const W of FOREST_WALLS) {
    const step = 4.2 / W.r; // 덤불 사이 4.2m (반지름 3m 덤불이 겹쳐 틈이 없다)
    for (let a = -0.3 * Math.PI; a > -1.2 * Math.PI; a -= step) {
      const p = at(W.r, a);
      if (forestEdge(p.x, p.z) < -4) continue;
      if (W.gaps.some((g) => Math.abs(a - g.a) * W.r < g.w / 2 + 3)) continue; // 빈틈 (덤불 반지름 3m 만큼 더 비움)
      thickets.push({ x: p.x + (rand() - 0.5) * 0.8, z: p.z + (rand() - 0.5) * 0.8, r: 2.9 + rand() * 0.6, wall: true });
    }
  }
  const clearOf = (x, z, m) => forestPathDist(x, z) > FOREST_PATH_HALF + 2.5 + m
    && Math.hypot(x - FOREST_ENTRY.x, z - FOREST_ENTRY.z) > 14 + m
    && Math.hypot(x - FOREST_DEEP.x, z - FOREST_DEEP.z) > FOREST_DEEP.r + m
    && Math.hypot(x - FOREST_POND.x, z - FOREST_POND.z) > FOREST_POND.r + m
    && Object.values(FOREST_DG).every((g) => Math.hypot(x - g.x, z - g.z) > g.r + m) // 던전 입구 공터
    && FOREST_SPRINGS.every((sp) => Math.hypot(x - sp.x, z - sp.z) > sp.r + m) // 샘
    && FOREST_WALLS.every((W) => Math.abs(forestDepth(x, z) - W.r) > 6 + m); // 벽 바로 옆은 비워 빈틈이 막히지 않게
  const free = (x, z, r, list) => list.every((o) => (x - o.x) ** 2 + (z - o.z) ** 2 > (r + o.r) ** 2);
  const rnd = () => ({ x: FOREST.x0 + rand() * (FOREST.x1 - FOREST.x0), z: FOREST.z0 + rand() * (FOREST.z1 - FOREST.z0) });
  // 구역 안 덤불 섬: 사이사이로 길이 여러 갈래 난다 (깊을수록 조금 더 빽빽)
  for (let i = 0, isles = 0; i < 4000 && isles < 24; i++) {
    const { x, z } = rnd();
    const r = 2.5 + rand() * 2.5;
    if (forestEdge(x, z) < r + 6 || !clearOf(x, z, r + 3) || !free(x, z, r + 9, thickets)) continue;
    if (rand() > 0.55 + 0.25 * Math.min(1, forestDepth(x, z) / 200)) continue;
    thickets.push({ x, z, r, wall: false });
    isles++;
  }
  // 띄엄띄엄 선 큰 나무 (부딪힘). look 0 둥근 · 1 뾰족 · 2 길쭉
  const trees = [];
  for (let i = 0; i < 9000 && trees.length < 340; i++) {
    const { x, z } = rnd();
    const s = 0.95 + rand() * 0.6;
    const r = 0.5 * s;
    if (forestEdge(x, z) < 2 || !clearOf(x, z, r + 1) || !free(x, z, r + 1.2, thickets) || !free(x, z, r + 3.2, trees)) continue;
    const deep = forestDepth(x, z) / 230;
    trees.push({ x, z, s, r, look: rand() < 0.3 + deep * 0.4 ? 1 : rand() < 0.5 ? 2 : 0 });
  }
  const colliders = [...thickets.map(({ x, z, r }) => ({ x, z, r })), ...trees.map(({ x, z, r }) => ({ x, z, r }))];
  return { thickets, trees, colliders };
}
export const FOREST_MAP = generateForest();

// 부딪힘 원을 4m 칸에 나눠 둔다 (걸을 때마다 다 훑지 않고 둘레 칸만 본다)
const CELL = 4;
const cellKey = (cx, cz) => cx * 4096 + cz;
const CELLS = new Map();
export function addForestCollider(c) {
  const x0 = Math.floor((c.x - c.r - 1) / CELL), x1 = Math.floor((c.x + c.r + 1) / CELL);
  const z0 = Math.floor((c.z - c.r - 1) / CELL), z1 = Math.floor((c.z + c.r + 1) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const k = cellKey(cx, cz);
    if (!CELLS.has(k)) CELLS.set(k, []);
    CELLS.get(k).push(c);
  }
}
for (const c of FOREST_MAP.colliders) addForestCollider(c);
addForestCollider(FOREST_OLD_TREE);

export function forestBlocked(x, z, radius) {
  if (forestEdge(x, z) < radius) return true;
  for (const c of CELLS.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
    const rr = c.r + radius;
    if ((x - c.x) ** 2 + (z - c.z) ** 2 < rr * rr) return true;
  }
  return false;
}

// ── 숲 몬스터 자리 ── 들판 FIELD_MONSTERS 와 같은 모양: 자리마다 첫째는 반지름 r, 둘째는 안쪽 r/2 로 빙 돈다
// 구역마다 입구에서 멀수록 높은 레벨 (구역 lv 범위)
// 자리는 정해진 씨앗으로 뽑아 늘 같다. 구역을 차례로 뽑아 뒤에 붙이므로 앞 구역 몬스터 번호(s0 …)는 그대로다
// 도는 길이 덤불·나무·흙길·포탈에 걸리지 않는지는 forest.check.js 가 본다
// 기본 레벨은 world.js MONSTERS 와 같게 (이 파일은 world.js 를 못 불러 따로 적음, forest.check.js 가 맞춰 봄)
// kinds: [종류, 기본 레벨, 나오기 시작하는 곳]. 셋째 값은 구역 들머리 0 ~ 끝 1. 레벨대를 바꿔도(2027-01-02: Lv20~40 → Lv20~30) 자리마다 나오는 종류가 그대로라 나무 번호가 안 바뀐다
const ZONE_KINDS = [
  { seed: 20261209, n: 22, kinds: [['dotori', 20, 0], ['gosum', 21, 0.083], ['beoseot', 22, 0.25]] }, // 숲 어귀
  { seed: 20261210, n: 22, kinds: [['ikki', 23, 0], ['gaeguri', 24, 0.071], ['bueong', 25, 0.214]] }, // 이끼 골짜기
  { seed: 20261211, n: 24, kinds: [['bandi', 27, 0], ['saseum', 28, 0.05], ['neukdae', 29, 0.15]], pairs: ['neukdae'] }, // 반딧불 숲속 (늑대는 늘 둘이 함께)
];
const MON_BASE = Object.fromEntries(ZONE_KINDS.flatMap((z) => z.kinds.map(([k, b]) => [k, b])));
const FOREST_FAR = 262; // 입구에서 가장 먼 몬스터 자리 (가장 깊은 공터 바로 앞)
function placeForestMonsters() {
  const spots = [];
  ZONE_KINDS.forEach((ZK, zi) => {
    const rand = seeded(ZK.seed);
    const swarm = seeded(ZK.seed + 1000); // 무리 여부는 따로 뽑아 자리·종류는 전과 같다
    const z0 = spots.length;
    let plain = 0; // 무리가 없었을 때 이 구역 몬스터 수
    const zone = FOREST_ZONES[zi];
    const from = zi ? FOREST_ZONES[zi - 1].to + 6 : 20; // 앞 구역 덤불 벽 바로 너머부터 (어귀는 포탈 앞 20m 를 비운다)
    const to = Math.min(zone.to, FOREST_FAR) - 6;
    const ok = (x, z, r) => {
      if (forestEdge(x, z) < r + 3 || forestPathDist(x, z) < FOREST_PATH_HALF + r + 1.5) return false;
      if (Math.hypot(x - FOREST_ENTRY.x, z - FOREST_ENTRY.z) < 20) return false; // 포탈 앞은 비운다 (나오자마자 맞지 않게)
      if (FOREST_BOSSES.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + 12)) return false; // 보스 자리 (가장 깊은 공터 · 웅덩이)
      if (Object.values(FOREST_DG).some((g) => Math.hypot(x - g.x, z - g.z) < g.r + 10)) return false; // 던전 입구 공터 (나오자마자 맞지 않게)
      if (FOREST_SPRINGS.some((sp) => Math.hypot(x - sp.x, z - sp.z) < sp.r + 4)) return false; // 샘 (낚시하다 맞지 않게)
      if (FOREST_WALLS.some((W) => Math.abs(forestDepth(x, z) - W.r) < r + 6)) return false;
      if (forestZone(x, z) !== zi) return false;
      for (let a = 0; a < 16; a++) { // 도는 길 (반지름 r) 과 그 안쪽이 막히지 않게
        const px = x + Math.sin(a * Math.PI / 8) * r, pz = z + Math.cos(a * Math.PI / 8) * r;
        if (forestBlocked(px, pz, 0.6) || forestBlocked((x + px) / 2, (z + pz) / 2, 0.6)) return false;
      }
      return !forestBlocked(x, z, 0.6) && spots.every((s) => Math.hypot(x - s.x, z - s.z) > 13);
    };
    for (let i = 0, got = 0; i < 20000 && got < ZK.n; i++) {
      const a = -0.3 * Math.PI - rand() * 0.9 * Math.PI;
      const d = from + rand() * (to - from);
      const x = FOREST_ENTRY.x + Math.cos(a) * d, z = FOREST_ENTRY.z + Math.sin(a) * d;
      const r = 2 + rand() * 0.6;
      if (!ok(x, z, r)) continue;
      const t = Math.min(1, (d - from) / (to - from));
      const kinds = ZK.kinds.filter(([, , start]) => t >= start).map(([k]) => k);
      const kind = kinds[Math.floor(rand() * kinds.length)];
      const lv = Math.max(MON_BASE[kind], Math.min(MON_TOP, Math.round(zone.lv[0] + t * (zone.lv[1] - zone.lv[0]))));
      const mobs = [{ kind, lv }];
      const pair = ZK.pairs?.includes(kind);
      if (pair || rand() < 0.6) {
        const pool = kinds.filter((k) => !ZK.pairs?.includes(k));
        const k2 = pair || rand() < 0.6 ? kind : pool[Math.floor(rand() * pool.length)];
        mobs.push({ kind: k2, lv: Math.max(MON_BASE[k2], lv - (rand() < 0.5 ? 1 : 0)) }); // 둘째는 한 레벨 낮을 때도 (기본 레벨 밑으로는 안 감)
      }
      plain += mobs.length;
      if (swarm() < 0.06) { // 무리 출몰: 열여섯 자리에 하나꼴로 같은 종류 5~8마리
        const n = 5 + Math.floor(swarm() * 4);
        while (mobs.length < n) mobs.push({ kind, lv: Math.max(MON_BASE[kind], lv - (swarm() < 0.5 ? 1 : 0)) });
      }
      spots.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r: Math.round(r * 10) / 10, mobs });
      got++;
    }
    // 무리로 늘어난 만큼 둘이 다니는 자리를 뒤에서부터 한 마리로 줄여 구역 몬스터 수는 전과 같다 (마리마다 그리므로 그래픽 부하가 늘지 않게)
    // 자리는 빼지 않는다: 나무가 몬스터 자리를 피해 놓여(world.js) 자리가 바뀌면 나무 번호가 바뀐다
    let total = spots.slice(z0).reduce((n, s) => n + s.mobs.length, 0);
    for (let i = spots.length - 1; i >= z0 && total > plain; i--) if (spots[i].mobs.length === 2 && !ZK.pairs?.includes(spots[i].mobs[0].kind)) { spots[i].mobs.pop(); total--; }
    for (let i = spots.length - 1; i >= z0 && total > plain; i--) { // 그래도 넘치면 (무리가 한 구역에 몰림) 뒤쪽 무리를 줄이거나 푼다
      const m = spots[i].mobs;
      if (m.length < 5) continue;
      const keep = m.length - (total - plain), to = keep >= 5 ? keep : ZK.pairs?.includes(m[0].kind) ? 2 : 1;
      total -= m.length - to;
      m.length = to;
    }
  });
  return spots;
}
export const FOREST_MONSTERS = placeForestMonsters();
// 몬스터 한 마리씩: 종류 · 레벨 · 도는 가운데 x,z · 반지름 r (몬스터 번호는 's' + 이 순서. 'w' 는 마을 몬스터가 씀)
export const FOREST_MOBS = FOREST_MONSTERS.flatMap((s) => s.mobs.map((m, k) => ({ ...m, x: s.x, z: s.z, r: k ? s.r / 2 : s.r })));
