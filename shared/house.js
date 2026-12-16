// 우리 집 짓기 · 방꾸미기 규칙 (docs/우리집_짓기_설계.md). 서버 검사와 화면 미리보기가 같은 함수를 쓴다
// 집 = 가구 공방에서 만든 부품을 내 집 터의 1m 칸에 끼워 맞춘 것. 집 안은 바깥 모양과 따로인 네모 방 (집 레벨마다 커짐, 가구 칸 50cm)
//
// 좌표 (집 터 기준, 길에서 집을 바라본 쪽): x 0~5 왼쪽 → 오른쪽 · z 0~3 앞(마당 쪽) → 뒤. 마당 칸은 z -2 · -1
// 칸 가장자리 [x, z, 선]: 선 0 = 칸 (x, z) 의 앞 선 ((x, z-1) 과 (x, z) 사이) · 선 1 = 왼쪽 선 ((x-1, z) 와 (x, z) 사이)
//   → 뒤 선은 (x, z+1) 의 앞 선, 오른쪽 선은 (x+1, z) 의 왼쪽 선으로 적는다 (한 선은 한 가지로만)
// home = {
//   parts: [[물건 id, x, z, 선], ...]  바닥·마당 장식은 선 -1
//   roof: [물건 id, 쓴 조각 수] | null    trim: 물건 id | null (돌 주춧돌 테두리)
//   furn: [[물건 id, 가구 칸 x, 가구 칸 z, 방향 0~3, 넣은 물건 id?], ...]   door: 0 열림 · 1 주인이 집에 있을 때만 · 2 닫힘
//   lv: 집 레벨 1~5 (집 안 크기)
// }
import { WOOD_BY_ID, FOSSIL_BY_ID, BUG_BY_ID, FISH_BY_ID, HOUSE_LOTS, HOUSE_LOT, ROOMS_Z, PLOTS } from './world.js';
import { MATS, countMat } from './ages.js';
import { raceSlot } from './race.js';
import { duelSlot, inArena } from './duel.js';
import { dgSlot } from './dungeon.js';
import { inForest } from './forest.js';
import { inSwamp } from './swamp.js';
import { inRaid } from './raid.js';
import { lvGa, BAG_TIP, LACK } from './shop.js'; // shop.js 도 이 파일을 부르지만 둘 다 함수 안에서만 써서 괜찮다

export const COLS = 6;
export const ROWS = 4;
export const YARD = 2; // 마당 줄 수 (z -2, -1)
export const FURN_MAX = 40;
// 칸마다 열리는 가구 공방 레벨 (줄 = z 0 앞 → 3 뒤, 글자 = x 0 → 5). 넓어지는 칸은 늘 바깥쪽이라 지은 집이 깨지지 않는다
// Lv1 2×2 → Lv2 2×3 → Lv3 4×3 → Lv4 4×4 → Lv5 6×4
const AREA = ['544445', '531135', '531135', '532235'];
export const cellLv = (x, z) => Number(AREA[z]?.[x] ?? Infinity);
export const cellOpen = (x, z, lv) => cellLv(x, z) <= lv;

// 고른 나무: 부품·가구 재료의 'tree' 자리에 들어가고, 그 나무 색이 된다 (가방에는 'wall_oak' 처럼 나무마다)
export const TREES = ['oak', 'pine', 'birch', 'peachwood'];

// 집 부품. kind: floor 바닥 · wall 벽 · window 창문 벽 · door 문 · roof 지붕 조각 · trim 주춧돌 테두리 · deco 마당 장식
// lv: 가구 공방 레벨 · price: 상점이 선 뒤 만들 때 내는 돈 (shared/shop.js makePrice 와 같은 뜻, Lv1 부품은 공짜)
export const PARTS = [
  { id: 'floor', kind: 'floor', icon: '🟫', name: '바닥', lv: 1, cost: { tree: 2 } },
  { id: 'wall', kind: 'wall', icon: '🧱', name: '통나무 벽', lv: 1, cost: { tree: 3 } },
  { id: 'door', kind: 'door', icon: '🚪', name: '문', lv: 1, cost: { tree: 3, stone: 1 } },
  { id: 'roof_grass', kind: 'roof', icon: '🛖', name: '풀 지붕 조각', lv: 1, cost: { branch: 3 } },
  { id: 'window', kind: 'window', icon: '🪟', name: '창문 벽', lv: 2, price: 3, cost: { tree: 2, branch: 2 } },
  { id: 'roof_log', kind: 'roof', icon: '🏠', name: '통나무 지붕 조각', lv: 3, price: 2, cost: { tree: 2, branch: 1 } },
  { id: 'trim', kind: 'trim', icon: '🪨', name: '돌 주춧돌 테두리', lv: 3, price: 20, cost: { stone: 20 } },
  { id: 'fence', kind: 'deco', icon: '🚧', name: '울타리', lv: 4, price: 3, cost: { branch: 4 } },
  { id: 'flowerbox', kind: 'deco', icon: '🌼', name: '꽃상자', lv: 4, price: 5, cost: { flower: 3, wood: 2 } },
  { id: 'mailbox', kind: 'deco', icon: '📮', name: '우체통', lv: 4, price: 5, cost: { wood: 3, stone: 1 } },
  { id: 'nameplate', kind: 'deco', icon: '🪧', name: '문패', lv: 4, price: 3, cost: { wood: 2 } },
  { id: 'logwall', kind: 'wall', icon: '🪵', name: '원목 벽', lv: 5, price: 5, cost: { hardwood: 3 } },
  { id: 'olddoor', kind: 'door', icon: '🚪', name: '고목 문', lv: 5, price: 10, cost: { oldwood: 1 } },
];
// 가구. size: [가로, 세로] 가구 칸 (방향 1·3 이면 바뀜) · wall: 벽에 거는 것 · holds: 놓을 때 넣는 수집품 종류 · flat: 밟고 지나가는 것
export const FURNITURE = [
  { id: 'chair', icon: '🪑', name: '의자', lv: 1, size: [1, 1], cost: { tree: 3 } },
  { id: 'box', icon: '📦', name: '상자', lv: 1, size: [1, 1], cost: { tree: 4 } },
  { id: 'desk', icon: '🗄️', name: '책상', lv: 2, price: 10, size: [2, 1], cost: { tree: 5 } },
  { id: 'pot', icon: '🪴', name: '꽃 화분', lv: 2, price: 10, size: [1, 1], cost: { flower: 2, stone: 1 } },
  { id: 'basket', icon: '🧺', name: '과일 바구니', lv: 2, price: 10, size: [1, 1], cost: { branch: 3, fruit: 3 } },
  { id: 'bed', icon: '🛏️', name: '침대', lv: 3, price: 20, size: [2, 4], cost: { tree: 6, fluff: 3 } },
  { id: 'cushion', icon: '🟡', name: '깃털 방석', lv: 3, price: 10, size: [1, 1], cost: { feather: 4 }, flat: true },
  { id: 'hearth', icon: '🔥', name: '돌 화로', lv: 3, price: 20, size: [2, 2], cost: { stone: 8, branch: 2 } },
  { id: 'fossilcase', icon: '🦴', name: '화석 진열대', lv: 3, price: 20, size: [2, 1], cost: { tree: 4 }, holds: 'fossil' },
  { id: 'frame', icon: '🖼️', name: '그림 액자', lv: 4, price: 15, size: [1, 1], wall: true, cost: { branch: 2, crayon: 2 } },
  { id: 'wardrobe', icon: '🚪', name: '옷장', lv: 4, price: 30, size: [2, 1], cost: { tree: 8, eraser: 2 } },
  { id: 'bookshelf', icon: '📚', name: '책장', lv: 4, price: 30, size: [2, 1], cost: { tree: 8, lead: 2 } },
  { id: 'bugbox', icon: '🦋', name: '곤충 표본 상자', lv: 4, price: 20, size: [1, 1], wall: true, cost: { tree: 3 }, holds: 'bug' },
  { id: 'fishtank', icon: '🐠', name: '물고기 어항', lv: 5, price: 40, size: [2, 1], cost: { stone: 4, shinystone: 1 }, holds: 'fish' },
  { id: 'lamp', icon: '💡', name: '반짝이 조명', lv: 5, price: 30, size: [1, 1], cost: { shinystone: 2, spring: 2 } },
  { id: 'rocker', icon: '🪑', name: '흔들의자', lv: 5, price: 40, size: [2, 2], cost: { hardwood: 4, whisker: 3 } },
  // 들판 던전 보스 애기곰의 부산물로 만드는 가구 (털은 던전 '쉬움'부터, 발톱은 '어려움'부터 나온다)
  { id: 'teddy', icon: '🧸', name: '곰 인형', lv: 5, price: 40, size: [1, 1], cost: { bearfur: 2, fluff: 4 } },
  { id: 'bearrug', icon: '🐻', name: '곰털 깔개', lv: 5, price: 60, size: [2, 2], cost: { bearfur: 4, bearclaw: 1 }, flat: true },
  // 눈사람 굿즈 (shared/snow.js): 공방에서 만들지 않고 눈사람을 만들면 받는다 (gift)
  { id: 'snowframe', icon: '🖼️', name: '눈사람 액자', lv: 1, size: [1, 1], wall: true, cost: {}, gift: true },
  { id: 'snowdoll', icon: '⛄', name: '눈사람 인형', lv: 1, size: [1, 1], cost: {}, gift: true },
  { id: 'snowglobe', icon: '🔮', name: '눈사람 스노볼', lv: 1, size: [1, 1], cost: {}, gift: true },
];
export const HOLDS = { fossil: FOSSIL_BY_ID, bug: BUG_BY_ID, fish: FISH_BY_ID };

// 가방 물건 id → { def, tree, name, furn } (집 물건이 아니면 undefined)
export const HOUSE_ITEMS = {};
for (const [list, furn] of [[PARTS, false], [FURNITURE, true]]) {
  for (const def of list) {
    if ('tree' in def.cost) for (const tree of TREES) HOUSE_ITEMS[`${def.id}_${tree}`] = { def, tree, name: `${WOOD_BY_ID[tree].name.replace(' 목재', '')} ${def.name}`, furn };
    else HOUSE_ITEMS[def.id] = { def, tree: null, name: def.name, furn };
  }
}
export const houseItem = (id) => HOUSE_ITEMS[id];
// 만드는 재료 (MATS 묶음 → 개수): 'tree' 를 고른 나무로 바꾼다
export function craftCost(id) {
  const it = HOUSE_ITEMS[id];
  if (!it) return null;
  return Object.fromEntries(Object.entries(it.def.cost).map(([m, n]) => [m === 'tree' ? it.tree : m, n]));
}

// 만들 때 내는 돈: 상점이 Lv1 로 선 뒤부터 (shared/shop.js makePrice 와 같은 규칙 · 서로 부르면 돌고 돌아 따로 둔다)
export const craftPrice = (id, shop = 0) => (shop >= 1 ? HOUSE_ITEMS[id]?.def.price ?? 0 : 0);
export const CRAFT_MAX = 10; // 한 번에 만드는 개수 끝
// 만들 수 없는 까닭 ('' = 만들 수 있음): { bag, lv: 가구 공방 레벨, shop: 상점 레벨, money, have: 가방에 든 그 물건 수, bagMax }
export function cannotCraft(id, n, { bag, lv = 0, shop = 0, money = 0, have = 0, bagMax = 99 }) {
  const it = HOUSE_ITEMS[id];
  if (!it || it.def.gift) return '만들 수 없는 물건이에요';
  if (it.def.lv > lv) return `가구 공방이 ${lvGa(it.def.lv)} 되면 만들 수 있어요`;
  if (have + n > bagMax) return `가방이 꽉 찼어요. ${BAG_TIP}`;
  if (Object.entries(craftCost(id)).some(([m, k]) => countMat(bag, m) < k * n)) return LACK;
  if (money < craftPrice(id, shop) * n) return `돈이 모자라요. ${craftPrice(id, shop) * n} C가 있어야 해요`;
  return '';
}

// ── 집 터 ↔ 마을 좌표 ──
// 집 터 번호 1~30 (출석 번호). 오른쪽(r)·앞(f) 방향: 남쪽 길 집(문 s)은 앞이 +z, 북쪽 길 집(문 n)은 앞이 -z 이고 좌우도 뒤집힌다
export const lotOk = (lot) => Number.isInteger(lot) && lot >= 1 && lot <= HOUSE_LOTS.length;
const FRONT = HOUSE_LOT.d / 2 - YARD; // 집 터 가운데에서 짓는 자리 앞 선까지 (m)
function frame(lot) {
  const l = HOUSE_LOTS[lot - 1];
  const s = l.door === 's' ? 1 : -1;
  return { x: l.x, z: l.z, s };
}
// 집 터의 (u 오른쪽, v 앞) m → 마을 [x, z]
const toWorld = (lot, u, v) => { const f = frame(lot); return [f.x + f.s * u, f.z + f.s * v]; };
// 칸 (x, z) 가운데 · 선 [x, z, 선] 가운데와 방향 (along: 'r' 좌우로 뻗음 · 'f' 앞뒤로 뻗음)
export const cellAt = (lot, x, z) => toWorld(lot, x - COLS / 2 + 0.5, FRONT - z - 0.5);
export const edgeAt = (lot, x, z, s) => (s === 0 ? toWorld(lot, x - COLS / 2 + 0.5, FRONT - z) : toWorld(lot, x - COLS / 2, FRONT - z - 0.5));
// 집 터 둘레 reach m 안에 있나 (짓기 창 열기 · 서버 검사)
export function nearLot(lot, x, z, reach = 1) {
  const l = HOUSE_LOTS[lot - 1];
  return !!l && Math.abs(x - l.x) < HOUSE_LOT.w / 2 + reach && Math.abs(z - l.z) < HOUSE_LOT.d / 2 + reach;
}
// 지은 집이 막는 곳: 바닥 칸 네모 (homes: [집 터 번호, home] 목록)
export function houseSolid(x, z, homes, r = 0.3) {
  for (const [lot, h] of homes) {
    if (!h.parts.length || !nearLot(lot, x, z, 1 + r)) continue;
    for (const [, cx, cz] of floors(h)) {
      const [wx, wz] = cellAt(lot, cx, cz);
      if (Math.abs(x - wx) < 0.5 + r && Math.abs(z - wz) < 0.5 + r) return true;
    }
  }
  return false;
}

// ── 집 안 ── 섬 북쪽 바다 너머에 집 터 번호마다 방 하나 (6 × 5, 20m 간격). 방 가운데 = roomOrigin, 앞(문 쪽)이 +z
// 같은 방 안의 친구만 보인다 (서버 updateViews 의 mapKey)
const ROOM_GAP = 20;
export const inRooms = (x, z) => z < ROOMS_Z && !inArena(x, z); // 활쏘기 대결장은 집 방이 아니다
export const roomOrigin = (lot) => [(((lot - 1) % 6) - 2.5) * ROOM_GAP, -200 - Math.floor((lot - 1) / 6) * ROOM_GAP];
// 이 자리가 몇 번 집 안인지 (0 = 집 안이 아님 · SALON_LOT = 미용실 안 · CLOTHES_LOT = 옷가게 안 · SMITHY_LOT = 작업장 안 · HALL_LOT = 마을회관 안 · SHOP_LOT = 상점 안)
export function roomAt(x, z) {
  if (!inRooms(x, z)) return 0;
  if (Math.abs(x - SALON_ROOM.x) < 10 && Math.abs(z - SALON_ROOM.z) < 10) return SALON_LOT;
  if (Math.abs(x - CLOTHES_ROOM.x) < 12 && Math.abs(z - CLOTHES_ROOM.z) < 10) return CLOTHES_LOT;
  if (Math.abs(x - SMITHY_ROOM.x) < 12 && Math.abs(z - SMITHY_ROOM.z) < 10) return SMITHY_LOT;
  if (Math.abs(x - HALL_ROOM.x) < 12 && Math.abs(z - HALL_ROOM.z) < 10) return HALL_LOT;
  if (Math.abs(x - SHOP_ROOM.x) < 12 && Math.abs(z - SHOP_ROOM.z) < 10) return SHOP_LOT;
  const col = Math.round(x / ROOM_GAP + 2.5);
  const row = Math.round((-200 - z) / ROOM_GAP);
  return col >= 0 && col < 6 && row >= 0 && row < 5 ? row * 6 + col + 1 : 0;
}
// ── 미용실 안 ── 집 안들보다 더 북쪽에 방 하나 (마을 PLOTS 의 salon 이 Lv1 로 서면 들어간다). 앞(문 쪽)이 +z
// 의자는 오른쪽(+x) 벽 거울을 보고 앉는다 (기본 카메라에서 옆얼굴·머리가 보이게) · 그 벽에 거울 달린 긴 선반 (막힘)
export const SALON_LOT = 99;
export const SALON_ROOM = { x: 0, z: -310, w: 7, d: 6 }; // 자리는 cm 16비트(±327m) 안이어야 한다
export const SALON_CHAIRS = [[1.1, -311.4], [1.1, -309.4]]; // 오른쪽 벽 거울을 본다 (+x). 벽에서 떨어뜨려 카메라를 돌려도 벽에 가려 흐려지지 않게
export const SALON_SHELF = 0.6; // 오른쪽 벽 선반 깊이 (m)
export const SALON_IN = [0, SALON_ROOM.z + SALON_ROOM.d / 2 - 0.5]; // 미용실 안 문 앞
// 가게 바깥 문 앞: 터의 문 쪽(길 쪽) 가장자리 가운데에서 0.3m 바깥
function doorOut(id) {
  const p = PLOTS.find((q) => q.id === id);
  const [nx, nz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[p.door];
  return [p.x + nx * (p.w / 2 + 0.3), p.z + nz * (p.d / 2 + 0.3)];
}
export const SALON_OUT = doorOut('salon'); // 바깥 문 앞
// 공사 게시판 (무인): 기능 창구가 없는 가게 안에서 X 로 건물 업그레이드 창을 연다. 문 옆에 세워 둔 판 (막힘 반지름 BOARD_R)
export const BUILD_BOARDS = { salon: [-2.6, -307.9], clothes: [31.6, -306.9] };
export const BOARD_R = 0.3;
export const boardNear = (id, x, z, reach = 1.1) => !!BUILD_BOARDS[id] && Math.hypot(x - BUILD_BOARDS[id][0], z - BUILD_BOARDS[id][1]) < reach;
export const SALON_CHAIR_R = 0.35; // 의자가 막는 둘레 (m)
export const SALON_SIT = 0.9; // 의자에서 이만큼(m) 안이면 앉을 수 있다
export const salonChairNear = (x, z, reach = SALON_SIT) => SALON_CHAIRS.findIndex(([cx, cz]) => Math.hypot(x - cx, z - cz) < reach);
export function salonBlocked(x, z, r = 0.3) {
  const R = SALON_ROOM;
  if (R.x - x > R.w / 2 - r - 0.1 || x - R.x > R.w / 2 - SALON_SHELF - r || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  if (boardNear('salon', x, z, BOARD_R + r)) return true; // 공사 게시판
  return salonChairNear(x, z, SALON_CHAIR_R + r) >= 0; // 의자에 부딪힌다 (방향키를 꾹 밀면 앉는다 · 앉은 자리는 서버가 따로 봐준다)
}

// ── 옷가게 안 ── 미용실 옆 (마을 PLOTS 의 clothes 가 Lv1 로 서면 들어간다). 앞(문 쪽)이 +z
// 마네킹 10개가 그날 진열된 옷(shared/clothes.js clothesStock)을 입고 선다 · 오른쪽 뒤 구석은 커튼 친 피팅룸
export const CLOTHES_LOT = 98;
export const CLOTHES_ROOM = { x: 30, z: -310, w: 10, d: 8 };
// 진열 자리 [x, z, 바라보는 방향]: 그날 옷 10벌 가운데 앞의 5벌은 마네킹이 입고 (뒤 셋 · 가운데 둘, 앞 +z 를 봄),
// 나머지 5벌은 벽에 걸어 둔다 (왼쪽 벽 셋은 +x 를, 오른쪽 벽 둘은 -x 를 봄. 오른쪽 뒤는 피팅룸)
export const MANNEQUINS = [[26.6, -313, 0], [28.6, -313, 0], [30.6, -313, 0], [28.2, -310, 0], [30.8, -310, 0]];
export const WALL_SHOWS = [[25.22, -312.8, Math.PI / 2], [25.22, -310.9, Math.PI / 2], [25.22, -309, Math.PI / 2], [34.78, -309.8, -Math.PI / 2], [34.78, -307.9, -Math.PI / 2]];
export const DISPLAYS = [...MANNEQUINS, ...WALL_SHOWS];
export const MANNEQUIN_R = 0.3;
export const FITTING = { x0: 32.1, x1: 35, z0: -314, z1: -310.8 }; // 피팅룸 안 (왼쪽은 벽, 앞은 늘 닫힌 커튼: '이용할까요?' 에 예 하면 안으로)
export const FIT_AT = [(FITTING.x0 + FITTING.x1) / 2, FITTING.z1 - 0.5]; // 피팅룸 안에 서는 자리 (거울을 본다)
export const FIT_DOOR = [(FITTING.x0 + FITTING.x1) / 2, FITTING.z1 + 0.55]; // 커튼 앞 (여기 서면 이용할지 묻는다)
export const inFitting = (x, z) => x > FITTING.x0 + 0.1 && x < FITTING.x1 && z > FITTING.z0 && z < FITTING.z1 - 0.15;
export const CLOTHES_IN = [CLOTHES_ROOM.x, CLOTHES_ROOM.z + CLOTHES_ROOM.d / 2 - 0.5];
export const CLOTHES_OUT = doorOut('clothes');
// 가까운 진열 자리 번호 (DISPLAYS, 없으면 -1)
export const displayNear = (x, z, reach = 1.1) => {
  let best = -1, bd = reach;
  DISPLAYS.forEach(([mx, mz], i) => { const d = Math.hypot(x - mx, z - mz); if (d < bd) { bd = d; best = i; } });
  return best;
};
// 소품샵: 앞 왼쪽(문 왼편)의 유리 진열대. 안경·선글라스·머리 소품을 늘 판다 (shared/clothes.js ACC_ITEMS)
export const ACC_SHOP = { x: 27.3, z: -307.4, w: 1.5, d: 0.62 };
// 진열대 가장자리에서 reach(m) 안인가 (상자 둘레까지 거리)
export const accShopNear = (x, z, reach = 0.8) => Math.hypot(Math.max(0, Math.abs(x - ACC_SHOP.x) - ACC_SHOP.w / 2), Math.max(0, Math.abs(z - ACC_SHOP.z) - ACC_SHOP.d / 2)) < reach;
export function clothesBlocked(x, z, r = 0.3) {
  const R = CLOTHES_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  if (MANNEQUINS.some(([mx, mz]) => Math.hypot(x - mx, z - mz) < MANNEQUIN_R + r)) return true;
  if (accShopNear(x, z, r)) return true; // 소품샵 진열대
  if (boardNear('clothes', x, z, BOARD_R + r)) return true; // 공사 게시판
  return Math.abs(x - FITTING.x0) < 0.06 + r && z < FITTING.z1 - 0.05; // 피팅룸 왼쪽 칸막이
}
// ── 작업장 안 ── 옷가게 옆 (마을 PLOTS 의 smithy 가 Lv1 로 서면 들어간다). 앞(문 쪽)이 +z
// 나무 공방: 뒤 벽 가운데 큰 장인 작업대 (바깥 작업대와 같은 만들기 창) · 왼쪽 뒤 돌 화덕과 모루 · 오른쪽 벽 목재 선반 · 톱질 받침 · 물통
export const SMITHY_LOT = 97;
export const SMITHY_ROOM = { x: 60, z: -310, w: 9, d: 7 };
export const SMITHY_BENCH = { x: 60, z: -312.55, w: 2.4, d: 0.9, name: '장인 작업대' };
// 막힌 네모 [가운데 x, z, 폭, 깊이]
export const SMITHY_SOLIDS = [
  [SMITHY_BENCH.x, SMITHY_BENCH.z, SMITHY_BENCH.w, SMITHY_BENCH.d],
  [56.45, -312.75, 1.5, 1.3], // 왼쪽 뒤 돌 화덕
  [57.4, -310.5, 0.6, 0.6], // 그루터기 위 모루
  [64.05, -311.8, 0.8, 2.8], // 오른쪽 벽 목재 선반
  [62.9, -308.9, 1.3, 0.5], // 톱질 받침
  [56.05, -307.35, 0.6, 0.6], // 물통
];
export const SMITHY_IN = [SMITHY_ROOM.x, SMITHY_ROOM.z + SMITHY_ROOM.d / 2 - 0.5];
export const SMITHY_OUT = doorOut('smithy');
export function smithyBlocked(x, z, r = 0.3) {
  const R = SMITHY_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return SMITHY_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 마을회관 안 ── 미용실 서쪽 (마을 PLOTS 의 townhall 이 Lv1 로 서면 들어간다). 앞(문 쪽)이 +z
// 동네 주민센터: 뒤쪽 긴 민원 창구 셋 (창구 뒤 HALL_DESKS 는 나중에 마을 일을 맡을 사람이 설 자리) · 가운데 기다리는 의자 · 오른쪽 앞 소파 쉼터 · 게시판 · 번호표 기계
export const HALL_LOT = 96;
export const HALL_ROOM = { x: -30, z: -310, w: 11, d: 8 };
export const HALL_COUNTER = { x: -30, z: -312, w: 7, d: 0.7 }; // 창구 (앞 높은 판)
export const HALL_DESKS = [[-32.3, -313.1], [-30, -313.1], [-27.7, -313.1]]; // 창구 셋 뒤 (창구 1 · 2 · 3)
export const HALL_SOLIDS = [
  [HALL_COUNTER.x, HALL_COUNTER.z, HALL_COUNTER.w + 0.1, HALL_COUNTER.d + 0.1], // 창구
  [-30, -313.2, 11, 1.6], // 창구 뒤 (벽 끝까지 막아 돌아 들어갈 수 없다 · 정수기·뒤 화분도 여기)
  [-32.1, -309.5, 3.0, 0.6], // 기다리는 의자 줄
  [-25.35, -309.4, 0.8, 2.0], // 소파
  [-27.2, -309.4, 0.7, 0.7], // 둥근 탁자 (소파 앞을 지나다닐 틈을 둔다)
  [-35.0, -311.0, 0.5, 0.4], // 번호표 기계
  [-35.05, -306.45, 0.5, 0.5], [-24.95, -306.45, 0.5, 0.5], // 앞 구석 화분
];
// 앉는 자리 [x, z, 보는 방향]: 기다리는 의자 다섯 (창구 -z 를 봄) · 소파 둘 (-x 를 봄). X 를 누르거나 그쪽으로 방향키를 꾹 밀면 앉는다
export const HALL_SEATS = [...[0, 1, 2, 3, 4].map((i) => [-33.3 + i * 0.6, -309.5, Math.PI]), [-25.4, -309.9, -Math.PI / 2], [-25.4, -308.9, -Math.PI / 2]];
export const HALL_SIT = 0.9; // 자리 가운데에서 이만큼(m) 안이면 X 로 앉을 수 있다
// 앞(보는 쪽)에서 reach 안의 가장 가까운 자리 번호 (없으면 -1) · taken: 친구가 앉은 자리 번호
export function hallSeatNear(x, z, reach = HALL_SIT, taken = new Set(), front = true) {
  let best = -1, bd = reach;
  HALL_SEATS.forEach(([sx, sz, rot], i) => {
    const d = Math.hypot(x - sx, z - sz);
    if (taken.has(i) || d >= bd || (front && (x - sx) * Math.sin(rot) + (z - sz) * Math.cos(rot) < 0)) return;
    bd = d; best = i;
  });
  return best;
}
// 일어나면 서는 자리 (자리 앞 0.75m)
export const hallSeatOut = (i) => { const [sx, sz, rot] = HALL_SEATS[i]; return [sx + Math.sin(rot) * 0.75, sz + Math.cos(rot) * 0.75]; };
export const HALL_IN = [HALL_ROOM.x, HALL_ROOM.z + HALL_ROOM.d / 2 - 0.5];
export const HALL_OUT = doorOut('townhall');
export function hallBlocked(x, z, r = 0.3) {
  const R = HALL_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return HALL_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 상점 안 ── 마을회관 서쪽 (상점이 Lv1 로 서면 앞문으로 들어간다. 사고파는 계산대는 안에만 있다). 앞(문 쪽)이 +z
// 아늑한 마을 잡화점: 뒤 벽 선반 (곤충 병·화석·버섯) · 왼쪽 벽 층층 꽃 양동이 · 가운데 과일 탁자·꽃씨 진열대·버섯 통 · 오른쪽 뒤 생선 상자
// 오른쪽 앞 무인 계산대 (X 로 상점 창). 계산대 뒤는 나중에 상점 사람(NPC)이 설 자리
export const SHOP_LOT = 95;
export const SHOP_ROOM = { x: -60, z: -310, w: 11, d: 8 };
export const SHOP_IN_COUNTER = { x: -56.6, z: -308.4, w: 0.7, d: 2.2, name: '무인 계산대' }; // 손님은 왼쪽(-x)에서 쓴다
export const SHOP_SOLIDS = [
  [-61, -313.6, 7.2, 0.8], // 뒤 벽 선반장
  [-55.4, -313.4, 1.2, 0.7], // 생선 상자
  [-64.9, -310.5, 1.0, 4.1], // 왼쪽 벽 층층 꽃 진열대
  [-62.0, -310.2, 1.3, 2.3], // 과일 탁자
  [-59.2, -310.8, 0.75, 1.45], [-59.2, -309.2, 0.6, 0.6], // 꽃씨 진열대 · 버섯 통
  [SHOP_IN_COUNTER.x, SHOP_IN_COUNTER.z, SHOP_IN_COUNTER.w + 0.1, SHOP_IN_COUNTER.d + 0.1], // 계산대
  [-55.4, -308.4, 1.8, 2.6], // 계산대 뒤 (오른쪽 벽까지 막는다)
  [-63.6, -306.6, 0.5, 0.5], [-65.0, -306.5, 0.5, 0.5], // 장바구니 · 앞 구석 화분
];
export const SHOP_IN = [SHOP_ROOM.x, SHOP_ROOM.z + SHOP_ROOM.d / 2 - 0.5];
export const SHOP_OUT = doorOut('shop'); // 바깥 문 앞 (가운데 앞문)
export function shopBlocked(x, z, r = 0.3) {
  const R = SHOP_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return SHOP_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// 들어가는 가게 (미용실·옷가게·작업장·마을회관·상점): 마을 터 id → 방 번호 · 안 문 앞 · 바깥 문 앞 · 막힌 곳
// reach: 바깥 문 앞에서 '들어가기'가 뜨는 거리 (m, 없으면 2.4). 작업장은 문 옆에 작업대·표지판이 있어 짧게
export const VISITS = {
  salon: { lot: SALON_LOT, in: SALON_IN, out: SALON_OUT, blocked: salonBlocked, name: '미용실' },
  clothes: { lot: CLOTHES_LOT, in: CLOTHES_IN, out: CLOTHES_OUT, blocked: clothesBlocked, name: '옷가게' },
  smithy: { lot: SMITHY_LOT, in: SMITHY_IN, out: SMITHY_OUT, blocked: smithyBlocked, name: '작업장', reach: 1.3 },
  townhall: { lot: HALL_LOT, in: HALL_IN, out: HALL_OUT, blocked: hallBlocked, name: '마을회관', reach: 1.3 },
  shop: { lot: SHOP_LOT, in: SHOP_IN, out: SHOP_OUT, blocked: shopBlocked, name: '상점', reach: 1.8 },
};
// 집 안에서 이 가구(종류 id, 나무는 아무거나: 'wardrobe' → 'wardrobe_oak' 등) 가까이 있나 (가구가 차지한 칸 가운데 하나에서 reach 안): 옷장 열기
export function nearFurn(lot, h, id, x, z, reach = 1.2) {
  return h.furn.some((f) => houseItem(f[0])?.def.id === id && furnCells(f).some(([fx, fz]) => { const [wx, wz] = furnWorld(lot, h, fx, fz); return Math.hypot(x - wx, z - wz) < reach; }));
}
export const visitOf = (lot) => Object.keys(VISITS).find((k) => VISITS[k].lot === lot) ?? null;
// 어느 맵인지: 'f' 들판 · 'r번호' 집 안 · 'v' 마을 (보이는 친구·순간이동 판단)
export const mapKey = (x, z, inField) => (inField ? (dgSlot(x, z) >= 0 ? `g${dgSlot(x, z)}` : inForest(x, z) ? 'w' : inSwamp(x, z) ? 'm' : inRaid(x, z) ? 'a' : 'f') : raceSlot(x, z) >= 0 ? `k${raceSlot(x, z)}` : duelSlot(x, z) >= 0 ? `d${duelSlot(x, z)}` : roomAt(x, z) ? `r${roomAt(x, z)}` : 'v'); // k: 경주방 · d: 대결방 · g: 던전 칸 자리마다 따로 (던전과 들판·옆 칸 친구가 숲 너머 허공에 보이지 않게) · w: 깊은 숲 (들판 옆이라 따로) · m: 안개 늪

// 집 안 크기 (가구 칸 [가로, 세로], 한 칸 50cm): 집 레벨마다. Lv1 4 × 4m → Lv5 12 × 9m (20m 간격 안에 들어감)
export const ROOM_SIZE = [[8, 8], [12, 8], [16, 10], [20, 14], [24, 18]];
export const HOUSE_LV_MAX = ROOM_SIZE.length;
export const FC = 0.5; // 가구 칸 한 변 (m)
export const roomSize = (h) => ROOM_SIZE[(h.lv ?? 1) - 1] ?? ROOM_SIZE[0];
// 가구 칸 (0,0) = 앞(문 쪽) 왼쪽. 가구 칸 → 세상 좌표 (칸 가운데)
export function furnWorld(lot, h, fx, fz) {
  const [ox, oz] = roomOrigin(lot);
  const [W, D] = roomSize(h);
  return [ox + (fx + 0.5 - W / 2) * FC, oz + (D / 2 - fz - 0.5) * FC];
}
// 문은 앞 벽 가운데 (폭 1m = 가구 칸 둘). 그 안쪽 한 줄은 늘 비워 둔다
export const roomDoorCells = (h) => { const [W] = roomSize(h); return [[W / 2 - 1, 0], [W / 2, 0]]; };
// 집 안 문 앞 자리 (앞 벽에서 0.4m: 문 앞 한 줄 안)
export const roomDoorIn = (lot, h) => { const [ox, oz] = roomOrigin(lot); return [ox, oz + (roomSize(h)[1] / 2) * FC - 0.4]; };
// 집 안에서 막힌 곳: 네 벽 · 바닥에 놓인 가구 (방석처럼 납작한 것 빼고)
// 가구는 몸 가운데 둘레 FURN_PAD 만 본다: 문 앞 한 줄(50cm)은 늘 비어 있으니 집 안 문 앞 자리가 막히지 않는다
const FURN_PAD = 0.08;
export function roomBlocked(lot, h, x, z, r = 0.3) {
  const [ox, oz] = roomOrigin(lot);
  const [W, D] = roomSize(h);
  if (Math.abs(x - ox) > (W / 2) * FC - r - 0.1 || Math.abs(z - oz) > (D / 2) * FC - r - 0.1) return true;
  if (!h.furn.length) return false;
  const solid = new Set(h.furn.filter(([id]) => !furnDef(id).wall && !furnDef(id).flat).flatMap(furnCells).map(String));
  const cell = (px, pz) => `${Math.floor((px - ox) / FC + W / 2)},${Math.floor(D / 2 - (pz - oz) / FC)}`;
  return [[0, 0], [FURN_PAD, 0], [-FURN_PAD, 0], [0, FURN_PAD], [0, -FURN_PAD]].some(([dx, dz]) => solid.has(cell(x + dx, z + dz)));
}
// 문마다 드나드는 자리: { out: 바깥 문 앞 [x, z], in: 집 안 문 앞 [x, z] (문이 여럿이어도 집 안 문은 하나) }
export function doors(lot, h) {
  const out = [];
  for (const [id, x, z, s] of h.parts) {
    if (kindOf(id) !== 'door') continue;
    const outC = sides(x, z, s).find(([a, b]) => !floorAt(h, a, b));
    const [ex, ez] = edgeAt(lot, x, z, s);
    const [ox, oz] = cellAt(lot, ...outC);
    out.push({ out: [ex + (ox - ex) * 1.4, ez + (oz - ez) * 1.4], in: roomDoorIn(lot, h) });
  }
  return out;
}

// 집 레벨 올리기 (지금 Lv → +1): 재료(MATS 묶음)와 돈 (상점 Lv1 부터). 가구 공방 레벨까지만, 한 Lv 씩
export const HOUSE_UP = [
  { cost: { wood: 20, stone: 10 }, price: 30 }, // → Lv2
  { cost: { wood: 40, stone: 20, branch: 20 }, price: 60 }, // → Lv3
  { cost: { wood: 60, hardwood: 10, stone: 30, fluff: 10 }, price: 100 }, // → Lv4
  { cost: { wood: 80, hardwood: 20, oldwood: 2, stone: 40, flower: 20 }, price: 150 }, // → Lv5
];
export const houseUpPrice = (h, shop = 0) => (shop >= 1 ? HOUSE_UP[(h.lv ?? 1) - 1]?.price ?? 0 : 0);
// 못 올리는 까닭 ('' = 올릴 수 있음) · lv: 가구 공방 레벨
export function cannotUpHouse(h, { bag, lv = 0, shop = 0, money = 0 }) {
  const now = h.lv ?? 1;
  if (!hasDoor(h)) return '문 있는 집을 먼저 지어요';
  if (now >= HOUSE_LV_MAX) return '집이 가장 넓어요';
  if (lv <= now) return `가구 공방이 ${lvGa(now + 1)} 되면 집을 넓힐 수 있어요`;
  if (Object.entries(HOUSE_UP[now - 1].cost).some(([m, k]) => countMat(bag, m) < k)) return LACK;
  if (money < houseUpPrice(h, shop)) return '돈이 모자라요';
  return '';
}
// 레벨을 올리며 방이 사방으로 커진다: 바닥 가구는 세상 자리 그대로 (칸 번호만 민다), 벽 가구는 제 벽을 따라 나간다
export function upHouse(h) {
  const [W, D] = roomSize(h);
  h.lv = (h.lv ?? 1) + 1;
  const [W2, D2] = roomSize(h);
  const [dx, dz] = [(W2 - W) / 2, (D2 - D) / 2];
  for (const f of h.furn) {
    const wall = furnDef(f[0])?.wall;
    f[1] += wall && f[3] === 1 ? 0 : wall && f[3] === 3 ? 2 * dx : dx; // 왼쪽 벽은 x 0 그대로 · 오른쪽 벽은 끝까지
    f[2] += wall && f[3] === 0 ? 0 : wall && f[3] === 2 ? 2 * dz : dz; // 앞 벽은 z 0 그대로 · 뒤 벽은 끝까지
  }
}

export const newHome = () => ({ parts: [], roof: null, trim: null, furn: [], door: 0, lv: 1 });

// ── 바깥 ──
const kindOf = (id) => (HOUSE_ITEMS[id]?.furn ? null : HOUSE_ITEMS[id]?.def.kind);
const EDGE_KINDS = new Set(['wall', 'window', 'door']);
const floorAt = (h, x, z) => h.parts.some(([id, px, pz, s]) => s === -1 && px === x && pz === z && kindOf(id) === 'floor');
const partAt = (h, x, z, s) => h.parts.findIndex(([, px, pz, ps]) => px === x && pz === z && ps === s);
export const floors = (h) => h.parts.filter(([id, , , s]) => s === -1 && kindOf(id) === 'floor');
// 선의 양쪽 칸
const sides = (x, z, s) => (s === 0 ? [[x, z - 1], [x, z]] : [[x - 1, z], [x, z]]);
const edgeOk = (x, z, s) => (s === 0 ? x >= 0 && x < COLS && z >= 0 && z <= ROWS : x >= 0 && x <= COLS && z >= 0 && z < ROWS);
const floorSides = (h, x, z, s) => sides(x, z, s).filter(([a, b]) => floorAt(h, a, b)).length;
export const hasDoor = (h) => h.parts.some(([id]) => kindOf(id) === 'door');

// ── 우리 집 꾸미기 퀘스트: 첫 오두막(문 있는 집)을 지으면 열린다. 단계마다 처음 한 번 경험치 (저장: hq 비트) ──
// lv: 그 단계에 쓰는 것이 열리는 가구 공방 레벨 (안내용)
const furnBase = (f) => f[0].split('_')[0];
export const HOME_QUESTS = [
  { icon: '🌿', title: '지붕 올리기', lv: 1, text: '내 집 터 짓기 창에서 지붕 조각으로 지붕을 올려요', done: (h) => !!h.roof },
  { icon: '🪑', title: '가구 3개 놓기', lv: 1, text: '집 안에서 F → 꾸미기 창에서 가구를 놓아요', done: (h) => h.furn.length >= 3 },
  { icon: '🗄️', title: '책상과 의자', lv: 2, text: '책상과 의자를 함께 놓아요', done: (h) => ['desk', 'chair'].every((b) => h.furn.some((f) => furnBase(f) === b)) },
  { icon: '🛏️', title: '침대 놓기', lv: 3, text: '침대를 놓아 잠자리를 만들어요', done: (h) => h.furn.some((f) => furnBase(f) === 'bed') },
  { icon: '🦴', title: '수집 가구 채우기', lv: 3, text: '화석 진열대·곤충 표본·어항에 모은 것을 넣어요', done: (h) => h.furn.some((f) => f[4] != null) },
  { icon: '🌷', title: '마당 꾸미기', lv: 4, text: '마당에 울타리·꽃상자·우체통·문패를 놓아요', done: (h) => h.parts.some(([id]) => kindOf(id) === 'deco') },
  { icon: '✨', title: '가구 10개로 꾸미기', lv: 2, text: '방 안에 가구를 10개 놓아요', done: (h) => h.furn.length >= 10 },
];
export const HOME_QUEST_XP = 30;
export const homeQuestOpen = (h) => hasDoor(h);
// 새로 마친 단계 번호들 (hq: 이미 받은 비트)
export const homeQuestsNew = (h, hq = 0) => (homeQuestOpen(h) ? HOME_QUESTS.flatMap((q, i) => (!(hq & (1 << i)) && q.done(h) ? [i] : [])) : []);
// 바닥이 모두 한 덩어리인가
function joined(list) {
  if (list.length <= 1) return true;
  const key = ([x, z]) => `${x},${z}`;
  const left = new Set(list.map(key));
  const todo = [list[0]];
  left.delete(key(list[0]));
  while (todo.length) {
    const [x, z] = todo.pop();
    for (const n of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) if (left.delete(key(n))) todo.push(n);
  }
  return left.size === 0;
}
// 지붕 내리기 (바닥 모양이 바뀌면): 돌려줄 것 { 물건 id: 개수 }
function dropRoof(h, back) {
  if (h.roof) back[h.roof[0]] = (back[h.roof[0]] ?? 0) + h.roof[1];
  h.roof = null;
}

// 부품 하나 놓기: { err: 못 놓는 까닭 ('' = 놓음), back: 돌려줄 물건 } · lv: 가구 공방 레벨. 가방에서 빼는 건 부르는 쪽이
export function putPart(h, lv, id, x, z, s) {
  const back = {};
  const no = (err) => ({ err, back: {} });
  const kind = kindOf(id);
  if (!kind || kind === 'roof' || kind === 'trim') return no('이 부품은 집 터에 놓을 수 없어요');
  if (![x, z, s].every(Number.isInteger)) return no('여기에는 놓을 수 없어요. 다른 자리를 골라 봐요');
  if (kind === 'floor') {
    if (s !== -1 || x < 0 || x >= COLS || z < 0 || z >= ROWS) return no('짓는 자리 안에 놓아요');
    if (!cellOpen(x, z, lv)) return no(`가구 공방이 ${lvGa(cellLv(x, z))} 되면 넓어져요`);
    if (partAt(h, x, z, -1) >= 0) return no('이미 바닥이 있어요');
    if (floors(h).length && ![[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]].some(([a, b]) => floorAt(h, a, b))) return no('지은 바닥 옆에 이어 붙여요');
    if (h.parts.some(([pid, px, pz, ps]) => kindOf(pid) === 'door' && sides(px, pz, ps).some(([a, b]) => a === x && b === z))) return no('문 앞은 비워 둬요');
    dropRoof(h, back);
  } else if (kind === 'deco') {
    if (s !== -1 || x < 0 || x >= COLS || z < -YARD || z >= 0) return no('마당에 놓아요');
    if (partAt(h, x, z, -1) >= 0) return no('이미 장식이 있어요');
  } else {
    if ((s !== 0 && s !== 1) || !edgeOk(x, z, s)) return no('칸 가장자리에 끼워요');
    if (partAt(h, x, z, s) >= 0) return no('이미 끼운 부품이 있어요. 먼저 떼어요');
    const n = floorSides(h, x, z, s);
    if (!n) return no('바닥 가장자리에 끼워요');
    if (kind === 'door' && n !== 1) return no('문은 집 바깥쪽에 달아요');
  }
  h.parts.push([id, x, z, s]);
  return { err: '', back };
}

// 부품 떼기: { err, back } · back 에 뗀 부품과 함께 떨어진 것(바닥이 없어진 벽·지붕 조각)이 들어간다
export function takePart(h, x, z, s) {
  const i = partAt(h, x, z, s);
  if (i < 0) return { err: '뗄 부품이 없어요', back: {} };
  const [id] = h.parts[i];
  const kind = kindOf(id);
  if (kind === 'floor') {
    if (!joined(floors(h).filter(([, px, pz]) => px !== x || pz !== z).map(([, px, pz]) => [px, pz]))) return { err: '떼면 집이 둘로 나뉘어요', back: {} };
  }
  const back = { [id]: 1 };
  h.parts.splice(i, 1);
  if (kind === 'floor') {
    dropRoof(h, back);
    // 바닥이 하나도 안 남은 선의 벽·창문·문은 떨어진다
    h.parts = h.parts.filter(([pid, px, pz, ps]) => {
      if (!EDGE_KINDS.has(kindOf(pid)) || floorSides(h, px, pz, ps)) return true;
      back[pid] = (back[pid] ?? 0) + 1;
      return false;
    });
  }
  return { err: '', back };
}

// 지붕 올리기: 바닥 칸 수만큼 지붕 조각을 쓴다. have: 가방에 있는 그 조각 수 → { err, use: 쓸 개수, back }
export function putRoof(h, id, have) {
  const n = floors(h).length;
  if (kindOf(id) !== 'roof') return { err: '지붕 조각이 아니에요', use: 0, back: {} };
  if (!n) return { err: '바닥을 먼저 깔아요', use: 0, back: {} };
  if (have < n) return { err: `지붕 조각이 ${n}개 있어야 해요. 바닥 한 칸에 하나씩 덮어요`, use: 0, back: {} };
  const back = {};
  dropRoof(h, back);
  h.roof = [id, n];
  return { err: '', use: n, back };
}
export function takeRoof(h) {
  const back = {};
  if (!h.roof) return { err: '올린 지붕이 없어요', back };
  dropRoof(h, back);
  return { err: '', back };
}
// 돌 주춧돌 테두리 (한 번): 있으면 바꿔 끼우고 예전 것은 돌려준다
export function putTrim(h, id) {
  if (kindOf(id) !== 'trim') return { err: '주춧돌 테두리가 아니에요', back: {} };
  const back = h.trim ? { [h.trim]: 1 } : {};
  h.trim = id;
  return { err: '', back };
}

// ── 집 안 가구 (가구 칸: x 0 ~ 가로-1, z 0 ~ 세로-1, roomSize) ──
const furnDef = (id) => (HOUSE_ITEMS[id]?.furn ? HOUSE_ITEMS[id].def : null);
// 가구가 차지하는 가구 칸들
export function furnCells([id, fx, fz, rot]) {
  const d = furnDef(id);
  if (!d) return [];
  const [w, l] = rot % 2 ? [d.size[1], d.size[0]] : d.size;
  const out = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < l; j++) out.push([fx + i, fz + j]);
  return out;
}
// 벽에 거는 가구가 그 방향 벽(0 앞 · 1 왼쪽 · 2 뒤 · 3 오른쪽)에 붙어 있나. 앞 벽 문 자리에는 못 건다
function onWall(h, f) {
  const [W, D] = roomSize(h);
  const door = new Set(roomDoorCells(h).map(String));
  return furnCells(f).every(([fx, fz]) => [fz === 0 && !door.has(`${fx},${fz}`), fx === 0, fz === D - 1, fx === W - 1][f[3]]);
}

// 가구 놓기: held = 수집 가구에 넣을 물건 id (어항 → 물고기). 가방에서 가구·held 를 빼는 건 부르는 쪽이 → 못 놓는 까닭 ('' = 놓음)
export function putFurn(h, id, fx, fz, rot, held = null) {
  const d = furnDef(id);
  if (!d) return '가구가 아니에요';
  if (![fx, fz, rot].every(Number.isInteger) || rot < 0 || rot > 3) return '여기에는 놓을 수 없어요. 다른 자리를 골라 봐요';
  if (h.furn.length >= FURN_MAX) return `가구는 ${FURN_MAX}개까지 놓을 수 있어요`;
  if (d.holds ? !HOLDS[d.holds][held] : held != null) return d.holds ? `${d.name}에 넣을 것을 골라요` : '넣을 수 없어요';
  const f = [id, fx, fz, rot];
  if (held != null) f.push(held);
  const cells = furnCells(f);
  const [W, D] = roomSize(h);
  if (!cells.every(([cx, cz]) => cx >= 0 && cz >= 0 && cx < W && cz < D)) return '방 안에 놓아요';
  if (d.wall) {
    if (!onWall(h, f)) return '벽에 붙여 걸어요';
    if (h.furn.some((g) => furnDef(g[0]).wall && g[3] === rot && furnCells(g).some((c) => cells.some((k) => k.join() === c.join())))) return '이미 걸린 게 있어요';
  } else {
    const used = new Set(h.furn.filter((g) => !furnDef(g[0]).wall).flatMap(furnCells).map(String));
    if (cells.some((c) => used.has(String(c)))) return '다른 가구와 겹쳐요. 조금 옮겨 봐요';
    const door = new Set(roomDoorCells(h).map(String));
    if (cells.some((c) => door.has(String(c)))) return '문 앞은 비워 둬요';
  }
  h.furn.push(f);
  return '';
}
// 빈 자리를 찾아 놓기 (예전 저장을 새 방으로 옮길 때): 놓으면 true
function putFurnAnywhere(h, [id, , , rot, held]) {
  const [W, D] = roomSize(h);
  for (const r of [rot, 0, 1, 2, 3]) for (let fz = D - 1; fz >= 0; fz--) for (let fx = 0; fx < W; fx++) if (putFurn(h, id, fx, fz, r, held ?? null) === '') return true;
  return false;
}
// 가구 들기: 그 칸을 차지한 가구 (벽 가구가 먼저) → { err, back: 가구와 넣어 둔 물건 }
export function takeFurn(h, fx, fz) {
  const hit = (f) => furnCells(f).some(([cx, cz]) => cx === fx && cz === fz);
  let i = h.furn.findIndex((f) => furnDef(f[0]).wall && hit(f));
  if (i < 0) i = h.furn.findIndex(hit);
  if (i < 0) return { err: '들 가구가 없어요', back: {} };
  const [id, , , , held] = h.furn.splice(i, 1)[0];
  const back = { [id]: 1 };
  if (held != null) back[held] = 1;
  return { err: '', back };
}

// 저장해 둔 집을 다시 검사해서 되돌림: 규칙에 맞게 다시 쌓아 보고 안 맞는 것은 버린다 (모르는 값·고친 저장 파일)
export function cleanHome(raw) {
  const h = newHome();
  if (!raw || typeof raw !== 'object') return h;
  const parts = Array.isArray(raw.parts) ? raw.parts.filter((p) => Array.isArray(p) && kindOf(p[0])).slice(0, 200) : [];
  // 바닥은 이어 붙이는 순서가 저장 순서와 다를 수 있어 더 못 붙일 때까지 돈다
  let left = parts.filter((p) => kindOf(p[0]) === 'floor');
  for (let more = true; more;) {
    more = false;
    left = left.filter((p) => {
      if (putPart(h, 5, p[0], p[1], p[2], p[3]).err) return true;
      more = true;
      return false;
    });
  }
  for (const p of parts) if (kindOf(p[0]) !== 'floor') putPart(h, 5, p[0], p[1], p[2], p[3]);
  if (Array.isArray(raw.roof) && kindOf(raw.roof[0]) === 'roof' && raw.roof[1] === floors(h).length) h.roof = [raw.roof[0], raw.roof[1]];
  if (kindOf(raw.trim) === 'trim') h.trim = raw.trim;
  h.lv = Number.isInteger(raw.lv) && raw.lv >= 1 && raw.lv <= HOUSE_LV_MAX ? raw.lv : 1;
  // 예전 저장(lv 없음)은 집 안이 바닥 모양이었다: 그 자리에 안 맞는 가구는 빈 자리로 옮기고, 그래도 안 되면 spill 에 두어 주인 가방으로 돌려준다 (server/home.js)
  const old = raw.lv === undefined;
  const spill = Array.isArray(raw.spill) ? raw.spill.filter((f) => Array.isArray(f) && furnDef(f[0])) : [];
  for (const f of Array.isArray(raw.furn) ? raw.furn.slice(0, FURN_MAX) : []) {
    if (!Array.isArray(f) || !furnDef(f[0]) || putFurn(h, f[0], f[1], f[2], f[3], f[4] ?? null) === '') continue;
    if (old && !putFurnAnywhere(h, f)) spill.push(f);
  }
  if (spill.length) h.spill = spill.slice(0, FURN_MAX);
  h.door = [0, 1, 2].includes(raw.door) ? raw.door : 0;
  return h;
}

console.assert(PARTS.concat(FURNITURE).every((d) => Object.keys(d.cost).every((m) => m === 'tree' || MATS[m])), 'house: 모르는 재료');
