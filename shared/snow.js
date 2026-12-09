// 눈사람 만들기 (서버·화면이 같이 쓴다)
// 눈 오는 날 땅에 눈이 쌓이면 광장·건물 근처 아무 곳에 작은 눈덩이 두 개가 생긴다 → 찾아가서 G로 잡고 굴린다 → 굴린 만큼 커진다 → G로 내려놓으면 몸통 →
// 더 작은 눈덩이를 굴려 몸통 곁에서 G → 머리를 얹어 눈사람 완성! 몸통을 만든 친구와 머리를 얹은 친구가 눈사람 굿즈를 받는다.
// 눈이 그치면 눈사람은 하루(shared/weather.js DAY_LEN) 동안 천천히 녹아 사라진다.
import { inField, isBlocked, ROOMS_Z, PLAZA, PLOTS } from './world.js';
import { inDungeon } from './dungeon.js';

export const SNOW = {
  fill: 60, // 땅의 눈이 다 쌓이는 데 걸리는 초 (client/src/weather.js 땅 눈과 같은 빠르기)
  melt: 90, // 다 녹는 데 걸리는 초
  need: 0.5, // 눈이 오고 땅의 눈이 이만큼(0~1) 쌓여야 광장·건물 근처에 눈덩이가 생기고, 굴리면 커진다
  start: 30, // 땅에 생기는 눈덩이 지름 (cm)
  lying: 2, // 땅에 기다리는 눈덩이 수 (누가 가져가면 refill 초 뒤 다른 곳에 새로)
  refill: 20,
  grab: 1.6, // 눈덩이 가장자리에서 이만큼(m) 안에서 G로 잡는다
  pair: [2.5, 5], // 두 번째 눈덩이는 첫 눈덩이에서 이만큼(m) 떨어져 생긴다
  near: 35, // 광장에서 이만큼(m) 안의 건물 근처에만 생긴다 (마을이 넓어 너무 멀면 못 찾는다)
  grow: 4, // 1m 굴릴 때마다 커지는 지름 (cm)
  max: 110, // 가장 큰 눈덩이 (cm)
  body: 60, // 몸통이 되려면 이만큼 (cm)
  head: 30, // 머리가 되려면 이만큼 (cm), 몸통보다는 작아야 한다
  reach: 1, // 굴리던 눈덩이가 몸통에 이만큼(m) 가까우면 머리로 얹는다
  max_n: 30, // 마을에 서 있는 눈사람 (넘으면 오래된 것부터 사라진다)
};

// 땅에 쌓인 눈 (0~1)을 dt 초만큼 흘린다: 눈이 오면 쌓이고 그치면 녹는다
export const snowStep = (g, wx, dt) => Math.max(0, Math.min(1, g + (wx === 'snow' ? dt / SNOW.fill : -dt / SNOW.melt)));

// 눈사람을 만들 수 있는 땅: 마을 바깥 (집 안·들판·던전이 아닌 곳), 걸을 수 있는 곳
export const snowGround = (x, z) => z >= ROOMS_Z && !inField(x, z) && !inDungeon(x, z) && !isBlocked(x, z, 0.3);

// 눈덩이가 생길 자리 [x, z] (광장 둘레나 광장 가까운 건물 터 둘레, 걸을 수 있는 눈 땅) · 못 찾으면 null
// near [x, z] 를 주면 그 곁 SNOW.pair m 안에 (두 눈덩이가 가까이 있어야 몸통·머리를 굴리러 오가다 너무 커지지 않는다)
const okSpot = (x, z) => snowGround(x, z) && !isBlocked(x, z, 0.8) && !PLOTS.some((p) => Math.abs(x - p.x) < p.w / 2 + 0.6 && Math.abs(z - p.z) < p.d / 2 + 0.6);
const SPOTS = [{ x: PLAZA.x, z: PLAZA.z, r: PLAZA.r }, ...PLOTS.filter((p) => Math.hypot(p.x - PLAZA.x, p.z - PLAZA.z) < SNOW.near).map((p) => ({ x: p.x, z: p.z, r: Math.max(p.w, p.d) / 2 }))];
export function lyingSpot(rand = Math.random, near = null) {
  if (near) for (let i = 0; i < 40; i++) {
    const a = rand() * Math.PI * 2, d = SNOW.pair[0] + rand() * (SNOW.pair[1] - SNOW.pair[0]);
    const x = near[0] + Math.cos(a) * d, z = near[1] + Math.sin(a) * d;
    if (okSpot(x, z)) return [x, z];
  }
  for (let i = 0; i < 40; i++) {
    const c = SPOTS[Math.floor(rand() * SPOTS.length)];
    const a = rand() * Math.PI * 2, d = c.r + 1.5 + rand() * 3;
    const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
    if (okSpot(x, z)) return [x, z];
  }
  return null;
}

// 굴린 거리(m)만큼 커진 눈덩이 지름 (cm)
export const rollBall = (d, m) => Math.min(SNOW.max, d + m * SNOW.grow);

// 눈사람 굿즈: kind cloth = 옷장에서 입는 옷 (shared/clothes.js gift) · furn = 집에 놓는 가구 (shared/house.js gift)
export const SNOW_GOODS = [
  { id: 'snowframe', kind: 'furn', icon: '🖼️', name: '눈사람 액자' },
  { id: 'snowtee', kind: 'cloth', icon: '👕', name: '눈사람 티' },
  { id: 'snowdoll', kind: 'furn', icon: '⛄', name: '눈사람 인형' },
  { id: 'snowhood', kind: 'cloth', icon: '🧥', name: '눈사람 후드티' },
  { id: 'snowglobe', kind: 'furn', icon: '🔮', name: '눈사람 스노볼' },
  { id: 'snowst', kind: 'cloth', icon: '👕', name: '눈사람 오버핏 반팔' },
];
export const SNOW_GOOD_BY_ID = Object.fromEntries(SNOW_GOODS.map((g) => [g.id, g]));
// 몇 번째 눈사람에 꼭 주는 것 (나머지는 무작위)
export const SNOW_MILESTONE = { 1: 'snowframe', 3: 'snowhood', 5: 'snowglobe' };

// n 번째로 만든 눈사람의 선물 id. own: 이미 가진 옷 id 목록 (옷은 한 벌만 가지므로 가진 옷은 빼고, 가구는 몇 개라도)
export function snowGift(n, own = [], rand = Math.random) {
  const pool = SNOW_GOODS.filter((g) => g.kind === 'furn' || !own.includes(g.id));
  const m = SNOW_MILESTONE[n];
  if (m && pool.some((g) => g.id === m)) return m;
  // 아직 없는 옷이 있으면 옷이 조금 더 잘 나온다
  const w = pool.map((g) => (g.kind === 'cloth' ? 2 : 1));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((r -= w[i]) < 0) return pool[i].id;
  return pool[pool.length - 1].id;
}
