// 안개 늪 (Lv30~40 사냥터, 가명. 그 앞은 깊은 숲 Lv20~30 shared/forest.js): 깊은 숲 서쪽 너머. 걸어서는 못 가고 포탈로만 오간다 (docs/늪_사냥터_설계.md)
// 깊은 숲처럼 들판과 z 가 같아(inField 참) 들판 쪽으로 친다. 늪인지는 inSwamp 로 따로 본다 (숲과는 x SWAMP_SPLIT 로 나뉜다)
// 이 파일은 world.js 를 불러오지 않는다 (world.js 가 이 파일을 불러 막힌 곳 판정에 쓴다)
//
// 모양: 둘레가 물결치는 네모난 늪. 동쪽 가운데 포탈(입구)에서 서쪽으로 멀어질수록 깊고 레벨이 높다.
//   입구를 가운데로 한 두 겹 '깊은 물길'(못 들어감)이 구역을 나누고, 물길마다 나무 다리 둘로만 건넌다
//   갈대 어귀(입구 ~ 65m) → 버들 웅덩이(65 ~ 130m) → 안개 수렁(130m ~). 가장 깊은 서쪽 끝은 늪지기 둥지
//   땅 곳곳의 진흙물은 걸어 들어갈 수 있지만 느려진다 (SWAMP_MUD_SLOW, 길·다리 위는 마른 땅)
// 좌표: +x 동쪽, +z 남쪽

export const SWAMP = { x0: -560, x1: -360, z0: 141, z1: 324 }; // 걸을 수 있는 대략의 네모 (가장자리는 물결): 200 × 183m (깊은 숲과 비슷)
export const SWAMP_EDGE = 15; // 가장자리 바깥으로 이만큼 둘레를 그린다
export const SWAMP_MID = { x: (SWAMP.x0 + SWAMP.x1) / 2, z: (SWAMP.z0 + SWAMP.z1) / 2 };
export const SWAMP_SPLIT = -350; // 이보다 서쪽은 늪, 동쪽은 깊은 숲 (forest.js inForest 도 이 선에서 끊는다)
export const inSwamp = (x, z) => x < SWAMP_SPLIT && x > SWAMP.x0 - SWAMP_EDGE - 10 && z > SWAMP.z0 - 8;
export const SWAMP_MUD_SLOW = 0.75; // 늪 컨셉: 진흙물에서는 학생의 모든 빠르기(걷기·점프·공격·스킬 동작) 배수 (몬스터는 느려지지 않는다, client/src/main.js frame mudK)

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

// 가장자리까지 남은 거리 (m, 안쪽이 +). 네 변이 물결친다
export function swampEdge(x, z) {
  const wob = (t, k) => 2.4 * Math.sin(t * 0.071 + k) + 1.2 * Math.sin(t * 0.19 + 2 * k);
  return Math.min(x - SWAMP.x0 + wob(z, 5), SWAMP.x1 - x + wob(z, 2), z - SWAMP.z0 + wob(x, 7), SWAMP.z1 - z + wob(x, 1));
}

// 입구 포탈 (늪 → 들판): 동쪽 가운데, 늪 안쪽(서쪽)을 바라봄
export const SWAMP_ENTRY = { x: SWAMP.x1 - 10, z: Math.round(SWAMP_MID.z) };
export const SWAMP_ZONES = [
  { id: 'reed', name: '갈대 어귀', to: 65, lv: [30, 33] },
  { id: 'willow', name: '버들 웅덩이', to: 130, lv: [33, 37] },
  { id: 'fog', name: '안개 수렁', to: Infinity, lv: [37, 41] }, // 끝은 MON_TOP 에서 자른다 (깊은 숲 반딧불 숲속과 같다: 맨 위 레벨 사냥감을 늘림)
];
const MON_TOP = 40; // 늪 몬스터의 가장 높은 레벨 (world.js MON_MAX_LV 는 설산까지 60)
export const swampDepth = (x, z) => Math.hypot(x - SWAMP_ENTRY.x, z - SWAMP_ENTRY.z);
export const swampZone = (x, z) => { const d = swampDepth(x, z); return SWAMP_ZONES.findIndex((zn) => d < zn.to); };
// 입구에서 본 방향 θ: 0 = 서쪽(늪 안쪽) · 음수 = 북쪽 · 양수 = 남쪽
export const swampAngle = (x, z) => Math.atan2(z - SWAMP_ENTRY.z, SWAMP_ENTRY.x - x);
const at = (r, a) => ({ x: SWAMP_ENTRY.x - Math.cos(a) * r, z: SWAMP_ENTRY.z + Math.sin(a) * r });
// 깊은 물길 고리: 입구를 가운데로 반지름 r, 물 반폭 half. 나무 다리(bridges)로만 건넌다 (a 방향, w 다리 폭)
export const SWAMP_RINGS = [
  { r: 65, half: 2.8, bridges: [{ a: -0.45, w: 3.2 }, { a: 0.5, w: 3.2 }] },
  { r: 130, half: 3.2, bridges: [{ a: 0.08, w: 3.2 }, { a: -0.55, w: 3.2 }] },
];
const onBridge = (R, x, z, radius = 0) => R.bridges.some((b) => Math.abs(swampAngle(x, z) - b.a) * R.r < b.w / 2 - radius);
// 물길 위인지 (다리 위는 아님). 몸 반지름 radius 만큼 물가에서 떨어져야 걸을 수 있다
export function inSwampRing(x, z, radius = 0) {
  const d = swampDepth(x, z);
  for (const R of SWAMP_RINGS) if (Math.abs(d - R.r) < R.half + radius && !onBridge(R, x, z, radius * 0.5)) return R;
  return null;
}
// 가장 깊은 곳: 서쪽 끝 잉크 웅덩이 (필드보스 늪지기 만년필 자리). 가운데 NEST_WATER m 는 깊은 물 (못 들어감)
export const SWAMP_NEST = { x: SWAMP.x0 + 26, z: SWAMP_ENTRY.z, r: 15 };
export const NEST_WATER = 4.5;
// 버들 웅덩이 남쪽 연잎 못 (필드보스 왕두꺼비 자리, Lv35): 가운데 POND_WATER m 는 깊은 물. 북쪽 연꽃 정자(던전 입구)와 입구를 사이에 두고 마주 봄
export const SWAMP_POND = { ...at(100, 0.62), r: 12 };
SWAMP_POND.x = Math.round(SWAMP_POND.x); SWAMP_POND.z = Math.round(SWAMP_POND.z);
export const POND_WATER = 3.5;
// 필드보스 (깊은 숲 FOREST_BOSSES 와 같은 모양): 물가에서 입구 쪽을 바라보고 잔다. id 는 모두의 화면에서 같은 이름 (b0 철필통대장 · b1·b2 숲)
export const SWAMP_BOSS = { id: 'b3', kind: 'manyeon', lv: 40, x: SWAMP_NEST.x + NEST_WATER + 3, z: SWAMP_NEST.z, r: SWAMP_NEST.r, arena: 22, rot: Math.PI / 2 };
const faceEntry = (p) => Math.atan2(SWAMP_ENTRY.x - p.x, SWAMP_ENTRY.z - p.z);
const toadAt = { x: SWAMP_POND.x + (SWAMP_ENTRY.x - SWAMP_POND.x) / swampDepth(SWAMP_POND.x, SWAMP_POND.z) * (POND_WATER + 3), z: SWAMP_POND.z + (SWAMP_ENTRY.z - SWAMP_POND.z) / swampDepth(SWAMP_POND.x, SWAMP_POND.z) * (POND_WATER + 3) }; // 못의 입구 쪽 물가
export const SWAMP_TOAD = { id: 'b4', kind: 'dukkeobi', lv: 35, x: Math.round(toadAt.x * 10) / 10, z: Math.round(toadAt.z * 10) / 10, r: SWAMP_POND.r, arena: 20, rot: faceEntry(toadAt) };
export const SWAMP_BOSSES = [SWAMP_BOSS, SWAMP_TOAD];
// 보스 자리(둥지·연잎 못) 둘레 m 안인지: 나무·몬스터·채집 자리가 비켜 간다
export const nearSwampBoss = (x, z, m = 0) => Math.hypot(x - SWAMP_NEST.x, z - SWAMP_NEST.z) < SWAMP_NEST.r + m || Math.hypot(x - SWAMP_POND.x, z - SWAMP_POND.z) < SWAMP_POND.r + m;
// 던전 입구 공터 (두꺼비 왕의 연꽃궁, 아직 없음): 버들 웅덩이 북쪽 연꽃 정자
export const SWAMP_DG = { ...at(98, -0.68), r: 8 };
SWAMP_DG.x = Math.round(SWAMP_DG.x); SWAMP_DG.z = Math.round(SWAMP_DG.z);
SWAMP_DG.rot = Math.atan2(SWAMP_ENTRY.x - SWAMP_DG.x, SWAMP_ENTRY.z - SWAMP_DG.z);
// 흙길(마른 둑): 입구 → 첫 물길 다리 → 둘째 물길 다리 → 둥지
export const SWAMP_PATH = [
  SWAMP_ENTRY, at(30, -0.2), at(56, -0.4), at(65, -0.45), at(78, -0.4), at(100, -0.2), at(122, 0.04), at(130, 0.08), at(140, 0.08), at(162, 0.03), SWAMP_NEST,
];
export function swampPathDist(x, z) {
  let best = Infinity;
  for (let i = 1; i < SWAMP_PATH.length; i++) {
    const a = SWAMP_PATH[i - 1], b = SWAMP_PATH[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return best;
}
export const SWAMP_PATH_HALF = 1.5; // 흙길 반폭 (보이기만, 막지 않음 · 진흙물이 없음)

// 진흙물 얼룩 (0~1 물결 무늬가 문턱을 넘는 곳). 깊을수록 넓다. 길·입구·둥지·던전 공터는 마른 땅
const mudNoise = (x, z) => (Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11 - 0.7) + Math.sin((x - z) * 0.071) * 0.7 + Math.sin(x * 0.31 + z * 0.27) * 0.35) / 2.05 * 0.5 + 0.5;
export function swampMudAt(x, z) {
  if (!inSwamp(x, z) || swampPathDist(x, z) < SWAMP_PATH_HALF + 0.8) return false;
  if (swampDepth(x, z) < 14 || Math.hypot(x - SWAMP_DG.x, z - SWAMP_DG.z) < SWAMP_DG.r) return false;
  if (Math.hypot(x - SWAMP_NEST.x, z - SWAMP_NEST.z) < SWAMP_NEST.r && Math.hypot(x - SWAMP_NEST.x, z - SWAMP_NEST.z) > NEST_WATER + 1.5) return false; // 둥지는 싸움터라 마른 땅
  if (Math.hypot(x - SWAMP_POND.x, z - SWAMP_POND.z) < SWAMP_POND.r + 2 && Math.hypot(x - SWAMP_POND.x, z - SWAMP_POND.z) > POND_WATER + 1.5) return false; // 연잎 못 둘레도
  return mudNoise(x, z) > 0.64 - Math.min(1, swampDepth(x, z) / 200) * 0.1;
}

// 늪 지도: 깊은 웅덩이(못 들어감) · 버드나무·고사목 (부딪힘)
function generateSwamp(seed = 20261211) {
  const rand = seeded(seed);
  const clearOf = (x, z, m) => swampPathDist(x, z) > SWAMP_PATH_HALF + 2.5 + m
    && swampDepth(x, z) > 16 + m
    && !nearSwampBoss(x, z, m)
    && Math.hypot(x - SWAMP_DG.x, z - SWAMP_DG.z) > SWAMP_DG.r + m
    && SWAMP_RINGS.every((R) => Math.abs(swampDepth(x, z) - R.r) > R.half + 5 + m); // 물길 바로 옆은 비워 다리 앞이 막히지 않게
  const free = (x, z, r, list) => list.every((o) => (x - o.x) ** 2 + (z - o.z) ** 2 > (r + o.r) ** 2);
  const rnd = () => ({ x: SWAMP.x0 + rand() * (SWAMP.x1 - SWAMP.x0), z: SWAMP.z0 + rand() * (SWAMP.z1 - SWAMP.z0) });
  const pools = []; // { x, z, r } 깊은 웅덩이
  for (let i = 0; i < 4000 && pools.length < 16; i++) {
    const { x, z } = rnd();
    const r = 3 + rand() * 3;
    if (swampEdge(x, z) < r + 6 || !clearOf(x, z, r + 3) || !free(x, z, r + 10, pools)) continue;
    pools.push({ x, z, r });
  }
  // 나무: look 0 버드나무(늘어진 잎) · 1 고사목(잎 없음, 깊을수록 많음)
  const trees = [];
  for (let i = 0; i < 9000 && trees.length < 260; i++) {
    const { x, z } = rnd();
    const s = 0.95 + rand() * 0.6;
    const r = 0.5 * s;
    if (swampEdge(x, z) < 2 || !clearOf(x, z, r + 1) || !free(x, z, r + 1.5, pools) || !free(x, z, r + 3.6, trees)) continue;
    trees.push({ x, z, s, r, look: rand() < 0.15 + Math.min(1, swampDepth(x, z) / 200) * 0.45 ? 1 : 0 });
  }
  const colliders = trees.map(({ x, z, r }) => ({ x, z, r }));
  return { pools, trees, colliders };
}
export const SWAMP_MAP = generateSwamp();

// 부딪힘 원을 4m 칸에 나눠 둔다 (forest.js 와 같은 셈)
const CELL = 4;
const cellKey = (cx, cz) => cx * 4096 + cz;
const CELLS = new Map();
export function addSwampCollider(c) {
  const x0 = Math.floor((c.x - c.r - 1) / CELL), x1 = Math.floor((c.x + c.r + 1) / CELL);
  const z0 = Math.floor((c.z - c.r - 1) / CELL), z1 = Math.floor((c.z + c.r + 1) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const k = cellKey(cx, cz);
    if (!CELLS.has(k)) CELLS.set(k, []);
    CELLS.get(k).push(c);
  }
}
for (const c of SWAMP_MAP.colliders) addSwampCollider(c);
for (const p of SWAMP_MAP.pools) addSwampCollider({ x: p.x, z: p.z, r: p.r - 0.4 }); // 웅덩이 가장자리는 조금 밟을 수 있게
addSwampCollider({ x: SWAMP_NEST.x, z: SWAMP_NEST.z, r: NEST_WATER });
addSwampCollider({ x: SWAMP_POND.x, z: SWAMP_POND.z, r: POND_WATER });

export function swampBlocked(x, z, radius) {
  if (swampEdge(x, z) < radius || inSwampRing(x, z, radius * 0.3)) return true;
  for (const c of CELLS.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
    const rr = c.r + radius;
    if ((x - c.x) ** 2 + (z - c.z) ** 2 < rr * rr) return true;
  }
  return false;
}

// ── 늪 몬스터 자리 ── 깊은 숲 FOREST_MONSTERS 와 같은 모양: 자리마다 첫째는 반지름 r, 둘째는 안쪽 r/2 로 빙 돈다
// 구역마다 입구에서 멀수록 높은 레벨. 구역을 차례로 뽑아 뒤에 붙이므로 앞 구역 번호(n0 …)는 그대로다
// 기본 레벨은 world.js MONSTERS 와 같게 (swamp.check.js 가 맞춰 봄)
// kinds: [종류, 기본 레벨, 나오기 시작하는 곳]. 셋째 값은 구역 들머리 0 ~ 끝 1 (forest.js ZONE_KINDS 와 같다)
export const SWAMP_ZONE_KINDS = [
  { seed: 20261212, n: 22, kinds: [['somgeum', 30, 0], ['ureong', 31, 0.083], ['mulpul', 32, 0.25]] }, // 갈대 어귀
  { seed: 20261213, n: 24, kinds: [['gamul', 33, 0], ['waegari', 34, 0.071], ['meok', 35, 0.214]] }, // 버들 웅덩이
  { seed: 20261214, n: 22, kinds: [['jangeo', 37, 0], ['geobuk', 38, 0.05], ['geomi', 39, 0.15]], pairs: ['geomi'] }, // 안개 수렁 (거미는 늘 둘이 함께)
];
function placeSwampMonsters() {
  const spots = [];
  const base = Object.fromEntries(SWAMP_ZONE_KINDS.flatMap((z) => z.kinds.map(([k, b]) => [k, b])));
  SWAMP_ZONE_KINDS.forEach((ZK, zi) => {
    const rand = seeded(ZK.seed);
    const swarm = seeded(ZK.seed + 1000); // 무리 여부는 따로 뽑아 자리·종류는 전과 같다
    const z0 = spots.length;
    let plain = 0; // 무리가 없었을 때 이 구역 몬스터 수
    const zone = SWAMP_ZONES[zi];
    const from = zi ? SWAMP_RINGS[zi - 1].r + 8 : 20; // 앞 물길 너머부터 (어귀는 포탈 앞 20m 를 비운다)
    const to = Math.min(zone.to, 170) - 6;
    const ok = (x, z, r) => {
      if (swampEdge(x, z) < r + 3 || swampPathDist(x, z) < SWAMP_PATH_HALF + r + 1.5) return false;
      if (swampZone(x, z) !== zi || swampDepth(x, z) < 20) return false;
      if (SWAMP_RINGS.some((R) => Math.abs(swampDepth(x, z) - R.r) < R.half + r + 4)) return false; // 다리·물가에서 떨어지게
      if (Math.hypot(x - SWAMP_DG.x, z - SWAMP_DG.z) < SWAMP_DG.r + 10 || nearSwampBoss(x, z, 12)) return false;
      for (let a = 0; a < 16; a++) { // 도는 길 (반지름 r) 과 그 안쪽이 막히지 않게
        const px = x + Math.sin(a * Math.PI / 8) * r, pz = z + Math.cos(a * Math.PI / 8) * r;
        if (swampBlocked(px, pz, 0.6) || swampBlocked((x + px) / 2, (z + pz) / 2, 0.6)) return false;
      }
      return !swampBlocked(x, z, 0.6) && spots.every((s) => Math.hypot(x - s.x, z - s.z) > 11);
    };
    for (let i = 0, got = 0; i < 20000 && got < ZK.n; i++) {
      const d = from + rand() * (to - from);
      const { x, z } = at(d, (rand() - 0.5) * 0.95 * Math.PI);
      const r = 2 + rand() * 0.6;
      if (!ok(x, z, r)) continue;
      const t = Math.min(1, (d - from) / (to - from));
      const kinds = ZK.kinds.filter(([, , start]) => t >= start).map(([k]) => k);
      const kind = kinds[Math.floor(rand() * kinds.length)];
      const lv = Math.max(base[kind], Math.min(MON_TOP, Math.round(zone.lv[0] + t * (zone.lv[1] - zone.lv[0]))));
      const mobs = [{ kind, lv }];
      const pair = ZK.pairs?.includes(kind);
      if (pair || rand() < 0.6) {
        const pool = kinds.filter((k) => !ZK.pairs?.includes(k));
        const k2 = pair || rand() < 0.6 ? kind : pool[Math.floor(rand() * pool.length)];
        mobs.push({ kind: k2, lv: Math.max(base[k2], lv - (rand() < 0.5 ? 1 : 0)) });
      }
      plain += mobs.length;
      if (swarm() < 0.06) { // 무리 출몰: 열여섯 자리에 하나꼴로 같은 종류 5~8마리
        const n = 5 + Math.floor(swarm() * 4);
        while (mobs.length < n) mobs.push({ kind, lv: Math.max(base[kind], lv - (swarm() < 0.5 ? 1 : 0)) });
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
export const SWAMP_MONSTERS = placeSwampMonsters();
// 몬스터 한 마리씩 (번호는 'n' + 이 순서. 'm' 은 서버가 보스 졸개에 씀)
export const SWAMP_MOBS = SWAMP_MONSTERS.flatMap((s) => s.mobs.map((m, k) => ({ ...m, x: s.x, z: s.z, r: k ? s.r / 2 : s.r })));
