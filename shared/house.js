// 우리 집 규칙 (docs/우리집_짓기_설계.md). 서버 검사와 화면 미리보기가 같은 함수를 쓴다
// 2026-12-18: 마을회관 창구에서 텐트 키트를 받아 집 짓는 구역 어디든 텐트를 친다 → 창구에서 대출로 일반 집 · Lv2~5 로 넓히고 빚을 갚는다
// 바깥 모양은 단계(lv 0 텐트 ~ 5)마다 정해져 있다 (stageParts: 예전 '부품 끼우기' 칸 규칙으로 만든 정해진 부품). 집 안은 바깥 모양과 따로인 네모 방 (단계마다 커짐, 가구 칸 50cm)
//
// 좌표 (집 터 기준, 길에서 집을 바라본 쪽): x 0~5 왼쪽 → 오른쪽 · z 0~3 앞(마당 쪽) → 뒤. 마당 칸은 z -2 · -1
// 칸 가장자리 [x, z, 선]: 선 0 = 칸 (x, z) 의 앞 선 ((x, z-1) 과 (x, z) 사이) · 선 1 = 왼쪽 선 ((x-1, z) 와 (x, z) 사이)
//   → 뒤 선은 (x, z+1) 의 앞 선, 오른쪽 선은 (x+1, z) 의 왼쪽 선으로 적는다 (한 선은 한 가지로만)
// home = {
//   parts: [[물건 id, x, z, 선], ...]  바닥·마당 장식은 선 -1
//   roof: [물건 id, 쓴 조각 수] | null    trim: 물건 id | null (돌 주춧돌 테두리)
//   furn: [[물건 id, 가구 칸 x, 가구 칸 z, 방향 0~3, 넣은 물건 id?], ...]   door: 0 열림 · 1 주인이 집에 있을 때만 · 2 닫힘
//   lv: 단계 0 텐트 · 1 일반 집 · 2~5 (바깥 모양·집 안 크기)   at: [x, z, 문 방향 's'|'n'] 마을에 친 자리 | null
//   kit: 텐트 키트를 들고 있다 (아직 안 친 것) · debt: 마을회관에 갚을 빚 (원)   parts·roof·trim 은 lv 로 정해진다 (저장해도 읽을 때 다시 만든다)
//   yard: [[마당 꾸밈 id, 칸 x, 칸 z, 방향 0~3], ...] 내 집 구역의 텐트 자리 밖 땅 (putYard)
// }
import { WOOD_BY_ID, FOSSIL_BY_ID, BUG_BY_ID, FISH_BY_ID, HOUSE_LOTS, HOUSE_LOT, HOUSE_ZONES, zoneAt, ROOMS_Z, PLOTS, plotBody, CAFE_TERRACE, CAFE_TABLE_R, CAFE_PAIR, CAFE_PAIR_X, xpNeed } from './world.js';
import { MATS, countMat, matItem, isMatItem, GROW, buildLevel } from './ages.js';
import { raceSlot } from './race.js';
import { duelSlot, inArena } from './duel.js';
import { dgSlot, DESERT_READY } from './dungeon.js';
import { inForest } from './forest.js';
import { inSwamp } from './swamp.js';
import { inRaid } from './raid.js';
import { rushSlot } from './rush.js';
import { abyssSlot } from './abyss.js';
import { inDesert } from './desert.js';
import { inMount } from './mountain.js';
import { lvGa, BAG_TIP, LACK } from './shop.js'; // shop.js 도 이 파일을 부르지만 둘 다 함수 안에서만 써서 괜찮다
import { DOLLS, dollSell } from './gacha.js';
import { iga, ro } from './josa.js';

export const COLS = 6;
export const ROWS = 4;
export const YARD = 2; // 마당 줄 수 (z -2, -1)
export const FURN_MAX = 60; // 방마다 (깔개 · 탁자 위 소품까지 세어서)
// 칸마다 열리는 가구 공방 레벨 (줄 = z 0 앞 → 3 뒤, 글자 = x 0 → 5). 넓어지는 칸은 늘 바깥쪽이라 지은 집이 깨지지 않는다
// Lv1 2×2 → Lv2 2×3 → Lv3 4×3 → Lv4 4×4 → Lv5 6×4
const AREA = ['544445', '531135', '531135', '532235'];
export const cellLv = (x, z) => Number(AREA[z]?.[x] ?? Infinity);
export const cellOpen = (x, z, lv) => cellLv(x, z) <= lv;

// 고른 나무: 부품·가구 재료의 'tree' 자리에 들어가고, 그 나무 색이 된다 (가방에는 'wall_oak' 처럼 나무마다)
// 마을(참·소·복숭아) · 들판(자작·단풍) · 깊은 숲(숲 참·전나무) · 안개 늪(버드·고사목)
export const TREES = ['oak', 'pine', 'peachwood', 'birch', 'maple', 'foak', 'fir', 'willow', 'deadwood'];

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
  { id: 'chair', icon: '🪑', name: '의자', lv: 1, size: [1, 1], cost: { tree: 3 }, table: 0.45, nudge: [0, -0.04] },
  { id: 'box', icon: '📦', name: '상자', lv: 1, size: [1, 1], cost: { tree: 4 }, table: 0.45 },
  { id: 'desk', icon: '🗄️', name: '책상', lv: 2, price: 10, size: [2, 1], cost: { tree: 5 }, table: 0.76 },
  { id: 'pot', icon: '🪴', name: '꽃 화분', lv: 2, price: 10, size: [1, 1], cost: { flower: 2, stone: 1 }, top: true },
  { id: 'basket', icon: '🧺', name: '과일 바구니', lv: 2, price: 10, size: [1, 1], cost: { branch: 3, fruit: 3 }, top: true },
  { id: 'bed', icon: '🛏️', name: '침대', lv: 3, price: 20, size: [2, 4], cost: { tree: 6, fluff: 3 }, table: 0.5 },
  { id: 'cushion', icon: '🟡', name: '깃털 방석', lv: 3, price: 10, size: [1, 1], cost: { feather: 4 }, flat: true, top: true },
  { id: 'hearth', icon: '🔥', name: '돌 화로', lv: 3, price: 20, size: [2, 2], cost: { stone: 8, branch: 2 } },
  { id: 'fossilcase', icon: '🦴', name: '화석 진열대', lv: 3, price: 20, size: [2, 1], cost: { tree: 4 }, holds: 'fossil' },
  { id: 'frame', icon: '🖼️', name: '그림 액자', lv: 4, price: 15, size: [1, 1], wall: true, cost: { branch: 2, crayon: 2 } },
  { id: 'wardrobe', icon: '🚪', name: '옷장', lv: 4, price: 30, size: [2, 1], cost: { tree: 8, eraser: 2 } },
  { id: 'bookshelf', icon: '📚', name: '책장', lv: 4, price: 30, size: [2, 1], cost: { tree: 8, lead: 2 } },
  { id: 'bugbox', icon: '🦋', name: '곤충 표본 상자', lv: 4, price: 20, size: [1, 1], wall: true, cost: { tree: 3 }, holds: 'bug' },
  { id: 'fishtank', icon: '🐠', name: '물고기 어항', lv: 5, price: 40, size: [2, 1], cost: { stone: 4, shinystone: 1 }, holds: 'fish' },
  { id: 'lamp', icon: '💡', name: '반짝이 조명', lv: 5, price: 30, size: [1, 1], cost: { shinystone: 2, spring: 2 } },
  { id: 'rocker', icon: '🪑', name: '흔들의자', lv: 5, price: 40, size: [2, 2], cost: { hardwood: 4, whisker: 3 } },
  // 칸막이 (2026-12-18): 집 안을 여러 방으로 나눈다. 사이를 비워 두면 문이 된다 (밟고 못 지나감)
  { id: 'partition', icon: '🧱', name: '칸막이 벽', lv: 2, price: 10, size: [2, 1], cost: { tree: 3 } },
  { id: 'partshort', icon: '🧱', name: '짧은 칸막이', lv: 2, price: 5, size: [1, 1], cost: { tree: 2 } },
  // 들판 던전 보스 애기곰의 부산물로 만드는 가구 (털은 던전 '쉬움'부터, 발톱은 '어려움'부터 나온다)
  { id: 'teddy', icon: '🧸', name: '곰 인형', lv: 5, price: 40, size: [1, 1], cost: { bearfur: 2, fluff: 4 }, top: true },
  { id: 'bearrug', icon: '🐻', name: '곰털 깔개', lv: 5, price: 60, size: [2, 2], cost: { bearfur: 4, bearclaw: 1 }, flat: true, rug: true },
  // 아기자기 가구 (2026-12-19): 마을 재료로 만드는 작은 살림살이
  { id: 'logstool', icon: '🪵', name: '그루터기 의자', lv: 1, size: [1, 1], cost: { tree: 2 }, table: 0.4 },
  { id: 'roundtable', icon: '🍵', name: '둥근 탁자', lv: 2, price: 10, size: [2, 2], cost: { tree: 5, flower: 1 }, table: 0.725 },
  { id: 'wallshelf', icon: '🗃️', name: '벽 선반', lv: 2, price: 10, size: [2, 1], wall: true, cost: { tree: 3, stone: 1 } },
  { id: 'planter', icon: '🌷', name: '꽃 화단 상자', lv: 2, price: 10, size: [2, 1], cost: { tree: 3, flower: 4 } },
  { id: 'drawers', icon: '🗄️', name: '서랍장', lv: 3, price: 20, size: [2, 1], cost: { tree: 6, stone: 2 }, table: 0.9 },
  { id: 'easel', icon: '🎨', name: '크레파스 이젤', lv: 3, price: 15, size: [1, 1], cost: { branch: 3, crayon: 3 } },
  { id: 'rug', icon: '🌈', name: '알록달록 깔개', lv: 3, price: 15, size: [2, 2], cost: { fluff: 3, crayon: 2 }, flat: true, rug: true },
  { id: 'fruittree', icon: '🌳', name: '화분 과일나무', lv: 3, price: 20, size: [1, 1], cost: { stone: 3, branch: 2, fruit: 2 } },
  { id: 'bugjar', icon: '🫙', name: '반딧불 병', lv: 4, price: 20, size: [1, 1], cost: { bug: 2, stone: 1 }, top: true },
  { id: 'clock', icon: '🕰️', name: '괘종시계', lv: 4, price: 30, size: [1, 1], cost: { tree: 6, spring: 2, shinystone: 1 } },
  { id: 'sofa', icon: '🛋️', name: '솜털 소파', lv: 4, price: 40, size: [4, 2], cost: { tree: 6, fluff: 6 }, table: 0.46, tableAt: [[-0.5, 0.5], [0.5, 0.5]], nudge: [0, 0.14] },
  // 창문 (벽에 거는 것, win: 낮은 앞 벽에는 못 단다): 반짝이는 돌을 갈아 유리로
  { id: 'winframe', icon: '🪟', name: '나무 창문', lv: 2, price: 10, size: [2, 1], wall: true, win: true, cost: { tree: 3, shinystone: 1 } },
  { id: 'winround', icon: '⭕', name: '동그란 창', lv: 3, price: 15, size: [1, 1], wall: true, win: true, cost: { tree: 2, shinystone: 1 } },
  { id: 'wincurtain', icon: '🎀', name: '커튼 창문', lv: 4, price: 25, size: [2, 1], wall: true, win: true, cost: { tree: 4, shinystone: 1, fluff: 2 } },
  // 눈사람 굿즈 (shared/snow.js): 공방에서 만들지 않고 눈사람을 만들면 받는다 (gift)
  { id: 'snowframe', icon: '🖼️', name: '눈사람 액자', lv: 1, size: [1, 1], wall: true, cost: {}, gift: true },
  { id: 'snowdoll', icon: '⛄', name: '눈사람 인형', lv: 1, size: [1, 1], cost: {}, gift: true, top: true },
  { id: 'snowglobe', icon: '🔮', name: '눈사람 스노볼', lv: 1, size: [1, 1], cost: {}, gift: true, top: true },
  // 인형뽑기 인형 (shared/gacha.js DOLLS): 공방에서 만들지 않고 가차샵 인형뽑기에서 뽑는다 (gift) · sell: 상점에서 받는 돈 (희귀할수록)
  ...DOLLS.map((d) => ({ id: d.id, icon: '🧸', name: d.name, lv: 1, size: [1, 1], cost: {}, gift: true, sell: dollSell(d.id), top: true })),
  // 마당 꾸밈 (2026-12-19, yard): 집 안이 아니라 내 집 구역의 텐트 자리 밖 땅에 놓는다 (putYard, 칸 1m). flat: 밟고 지나간다
  { id: 'yfence', icon: '🚧', name: '울타리', lv: 1, size: [1, 1], cost: { tree: 2 }, yard: true },
  { id: 'ystep', icon: '🪨', name: '디딤돌', lv: 1, size: [1, 1], cost: { stone: 2 }, yard: true, flat: true, path: true },
  { id: 'ywood', icon: '🪵', name: '장작더미', lv: 1, size: [1, 1], cost: { branch: 4 }, yard: true },
  { id: 'ygravel', icon: '⚪', name: '자갈 마당', lv: 2, price: 2, size: [1, 1], cost: { stone: 3 }, yard: true, flat: true, ground: true },
  { id: 'ydeck', icon: '🟫', name: '나무 마루', lv: 2, price: 2, size: [1, 1], cost: { tree: 2 }, yard: true, flat: true, ground: true },
  { id: 'yflower', icon: '🌷', name: '꽃밭', lv: 2, price: 5, size: [1, 1], cost: { flower: 3 }, yard: true, flat: true },
  { id: 'ypond', icon: '🐟', name: '연못', lv: 2, price: 20, size: [2, 2], cost: { stone: 8, flower: 2 }, yard: true },
  { id: 'ybench', icon: '🪑', name: '마당 벤치', lv: 3, price: 10, size: [2, 1], cost: { tree: 4 }, yard: true },
  { id: 'ygarden', icon: '🥕', name: '텃밭', lv: 3, price: 10, size: [2, 2], cost: { branch: 3, fruit: 3 }, yard: true, flat: true },
  { id: 'ytree', icon: '🌳', name: '마당 나무', lv: 3, price: 15, size: [1, 1], cost: { branch: 3, fruit: 2, stone: 1 }, yard: true },
  { id: 'ylamp', icon: '🏮', name: '마당 등불', lv: 4, price: 15, size: [1, 1], cost: { tree: 2, bug: 1 }, yard: true },
  // 벽지·바닥 (2026-12-19, skin): 방마다 하나씩 바른다 (putSkin). 'wall' 벽지 · 'floor' 바닥 타일. 바꾸면 전 것은 보관함으로
  { id: 'paper_cream', icon: '🟨', name: '크림 벽지', lv: 1, size: [1, 1], cost: { branch: 2, flower: 1 }, skin: 'wall' },
  { id: 'paper_stripe', icon: '🟩', name: '줄무늬 벽지', lv: 2, price: 10, size: [1, 1], cost: { branch: 2, crayon: 1 }, skin: 'wall' },
  { id: 'paper_dot', icon: '🩷', name: '물방울 벽지', lv: 2, price: 10, size: [1, 1], cost: { flower: 2, crayon: 1 }, skin: 'wall' },
  { id: 'paper_flower', icon: '🌸', name: '꽃무늬 벽지', lv: 3, price: 20, size: [1, 1], cost: { flower: 4, crayon: 1 }, skin: 'wall' },
  { id: 'paper_panel', icon: '🪵', name: '나무 판자 벽', lv: 4, price: 25, size: [1, 1], cost: { hardwood: 2, branch: 2 }, skin: 'wall' },
  { id: 'paper_star', icon: '🌌', name: '별밤 벽지', lv: 5, price: 40, size: [1, 1], cost: { crayon: 2, shinystone: 1 }, skin: 'wall' },
  { id: 'tile_check', icon: '🏁', name: '체크 타일', lv: 1, size: [1, 1], cost: { stone: 3 }, skin: 'floor' },
  { id: 'tile_stone', icon: '🪨', name: '돌판 바닥', lv: 2, price: 10, size: [1, 1], cost: { stone: 5 }, skin: 'floor' },
  { id: 'tile_mint', icon: '💠', name: '민트 타일', lv: 2, price: 10, size: [1, 1], cost: { stone: 3, crayon: 1 }, skin: 'floor' },
  { id: 'tile_parquet', icon: '🟫', name: '쪽모이 마루', lv: 3, price: 20, size: [1, 1], cost: { wood: 4, hardwood: 1 }, skin: 'floor' },
  { id: 'tile_carpet', icon: '🧶', name: '폭신 카펫', lv: 4, price: 25, size: [1, 1], cost: { fluff: 4, crayon: 1 }, skin: 'floor' },
  { id: 'tile_marble', icon: '🤍', name: '대리석 바닥', lv: 5, price: 40, size: [1, 1], cost: { stone: 6, shinystone: 1 }, skin: 'floor' },
  { id: 'ybigpond', icon: '🪷', name: '큰 연못', lv: 5, price: 40, size: [3, 3], cost: { stone: 16, flower: 4, shinystone: 1 }, yard: true },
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
  if (!it || it.def.gift || !it.furn) return '만들 수 없는 물건이에요'; // 집 부품은 이제 안 만든다 (집 모양은 단계로 정해짐)
  if (it.def.lv > lv) return `가구 공방이 ${lvGa(it.def.lv)} 되면 만들 수 있어요`;
  if (have + n > bagMax) return `가방이 꽉 찼어요. ${BAG_TIP}`;
  if (Object.entries(craftCost(id)).some(([m, k]) => countMat(bag, m) < k * n)) return LACK;
  if (money < craftPrice(id, shop) * n) return `돈이 모자라요. ${craftPrice(id, shop) * n}원이 있어야 해요`;
  return '';
}

// ── 집 자리 ↔ 마을 좌표 ──
// lot = 집 번호 1~30 (출석 번호 · 체험 학생은 빈 번호): 집 안 방 자리와 저장 열쇠일 뿐, 마을의 자리는 home.at (텐트를 친 곳)
// 집 자리 = HOUSE_LOT 크기 네모 (가운데 at). 오른쪽(r)·앞(f) 방향: 문 s 는 앞이 +z, 문 n 은 앞이 -z 이고 좌우도 뒤집힌다
export const lotOk = (lot) => Number.isInteger(lot) && lot >= 1 && lot <= HOUSE_LOTS.length;
const FRONT = HOUSE_LOT.d / 2 - YARD; // 집 자리 가운데에서 짓는 자리 앞 선까지 (m)
// 집 자리의 (u 오른쪽, v 앞) m → 마을 [x, z]
const toWorld = (at, u, v) => { const s = at[2] === 's' ? 1 : -1; return [at[0] + s * u, at[1] + s * v]; };
// 칸 (x, z) 가운데 · 선 [x, z, 선] 가운데
export const cellAt = (at, x, z) => toWorld(at, x - COLS / 2 + 0.5, FRONT - z - 0.5);
export const edgeAt = (at, x, z, s) => (s === 0 ? toWorld(at, x - COLS / 2 + 0.5, FRONT - z) : toWorld(at, x - COLS / 2, FRONT - z - 0.5));
// 집 자리 둘레 reach m 안에 있나 (at 이 없으면 false)
export const nearAt = (at, x, z, reach = 1) => !!at && Math.abs(x - at[0]) < HOUSE_LOT.w / 2 + reach && Math.abs(z - at[1]) < HOUSE_LOT.d / 2 + reach;
// 텐트를 칠 수 없는 까닭 ('' = 칠 수 있음): 집 자리 네모가 집 구역 하나 안에 다 들고, 그 구역에 다른 집(others: at 목록)이 없어야 (한 구역에 텐트 하나)
export function spotWhy(x, z, door, others = []) {
  if (![x, z].every(Number.isFinite) || !['s', 'n'].includes(door)) return '여기에는 칠 수 없어요';
  const { w, d } = HOUSE_LOT;
  const q = HOUSE_ZONES.find((k) => Math.abs(x - k.x) <= (k.w - w) / 2 + 0.01 && Math.abs(z - k.z) <= (k.d - d) / 2 + 0.01);
  if (!q) return '주택 마을의 집 구역 안에 쳐요 (길·골목은 비워 둬요)';
  if (others.some((a) => a && zoneAt(a[0], a[1]) === q)) return `${q.id}번 구역에는 벌써 친구 집이 있어요. 빈 구역을 찾아봐요`;
  return '';
}
// 서 있는 자리와 보는 방향(yaw: +z 가 0)에서 칠 자리: 바라보는 쪽(남·북)에 집 자리, 문은 나를 본다
// 0.25m 칸에 맞추고, 구역 안이면 구역 끝에 딱 붙인다 (길가에 서서 치면 길에 맞닿고, 한 띠에 두 줄이 등을 맞대고 들어간다)
export const snapSpot = (v) => Math.round(v * 4) / 4;
export function spotAhead(x, z, yaw) {
  const door = Math.cos(yaw) > 0 ? 'n' : 's'; // 남쪽(+z)을 보면 집이 남쪽에 서고 문은 북쪽(나)을 본다
  let cx = snapSpot(x), cz = snapSpot(z + (door === 'n' ? 1 : -1) * (HOUSE_LOT.d / 2 + 0.4));
  const q = HOUSE_ZONES.find((k) => Math.abs(cx - k.x) < k.w / 2 && Math.abs(cz - k.z) < k.d / 2);
  if (q) {
    const [mx, mz] = [(q.w - HOUSE_LOT.w) / 2, (q.d - HOUSE_LOT.d) / 2];
    cx = Math.max(q.x - mx, Math.min(q.x + mx, cx));
    cz = Math.max(q.z - mz, Math.min(q.z + mz, cz));
  }
  return [cx, cz, door];
}
// 지은 집이 막는 곳: 바닥 칸 네모 (homes: [집 번호, home] 목록 · 아직 안 친 집은 건너뛴다)
export function houseSolid(x, z, homes, r = 0.3) {
  for (const [, h] of homes) {
    if (!h.at) continue;
    if (nearAt(h.at, x, z, 1 + r)) {
      for (const [, cx, cz] of floors(h)) {
        const [wx, wz] = cellAt(h.at, cx, cz);
        if (Math.abs(x - wx) < 0.5 + r && Math.abs(z - wz) < 0.5 + r) return true;
      }
    }
    if (h.yard?.length && yardSolid(h, x, z, r)) return true;
  }
  return false;
}

// ── 마당 꾸밈 (2026-12-19) ── 내 집 구역(ZONE 14 × 13m)을 1m 칸으로: (0, 0) = 북서 모서리 칸, x 는 동쪽 · z 는 남쪽 (구역은 돌리지 않는다)
// 텐트 자리(HOUSE_LOT, 문 앞 마당 포함)에 걸친 칸에는 밟고 지나가는 것만 놓는다 (yardBlocked). 집을 접어 다른 구역에 다시 세우면 새 텐트 자리와 겹치는 것만 가방으로 (fitYard)
export const YARD_MAX = 60;
export const yardDef = (id) => (HOUSE_ITEMS[id]?.def.yard ? HOUSE_ITEMS[id].def : null);
export const homeZone = (h) => (h?.at ? zoneAt(h.at[0], h.at[1]) : undefined);
export const yardSize = (q) => [Math.round(q.w), Math.round(q.d)];
export const yardCellAt = (q, cx, cz) => [q.x - q.w / 2 + cx + 0.5, q.z - q.d / 2 + cz + 0.5];
// 칸이 텐트 자리에 걸치나
export const yardOnLot = (h, q, cx, cz) => { const [x, z] = yardCellAt(q, cx, cz); return Math.abs(x - h.at[0]) < HOUSE_LOT.w / 2 + 0.49 && Math.abs(z - h.at[1]) < HOUSE_LOT.d / 2 + 0.49; };
// 꾸밈 d 를 그 칸에 못 놓나: 몸이 부딪히는 것은 텐트 자리 전체를, 밟고 지나가는 것(flat)은 집이 선 바닥만 피한다 (길·꽃밭이 현관 앞까지 이어진다)
// 길(디딤돌·바닥)은 집 바닥에 반 칸까지 걸쳐도 된다: 집은 0.25m 칸에 서서 딱 맞추면 현관 앞이 빈다
export function yardBlocked(h, q, d, cx, cz) {
  if (!d?.flat) return yardOnLot(h, q, cx, cz);
  const [x, z] = yardCellAt(q, cx, cz), k = h.at[2] === 's' ? 1 : -1, pad = d.ground || d.path ? -0.01 : 0.49;
  const v = k * (z - h.at[1]);
  return Math.abs(x - h.at[0]) < COLS / 2 + pad && v < FRONT + pad && v > FRONT - ROWS - pad;
}
function yardSolid(h, x, z, r) {
  const q = homeZone(h);
  if (!q || Math.abs(x - q.x) > q.w / 2 + r || Math.abs(z - q.z) > q.d / 2 + r) return false;
  for (const f of h.yard) {
    if (yardDef(f[0])?.flat) continue;
    for (const [cx, cz] of furnCells(f)) {
      const [wx, wz] = yardCellAt(q, cx, cz);
      if (Math.abs(x - wx) < 0.5 + r && Math.abs(z - wz) < 0.5 + r) return true;
    }
  }
  return false;
}
// 마당 꾸밈 놓기 (가방에서 빼는 건 부르는 쪽이) → 못 놓는 까닭 ('' = 놓음)
export function putYard(h, id, cx, cz, rot) {
  const d = yardDef(id);
  if (!d) return '마당 꾸밈이 아니에요';
  const q = homeZone(h);
  if (!q) return '먼저 집 구역에 텐트를 쳐요';
  if (![cx, cz, rot].every(Number.isInteger) || rot < 0 || rot > 3) return '여기에는 놓을 수 없어요. 다른 자리를 골라 봐요';
  h.yard ??= [];
  if (h.yard.length >= YARD_MAX) return `마당 꾸밈은 ${YARD_MAX}개까지 놓을 수 있어요`;
  const f = [id, cx, cz, rot];
  const cells = furnCells(f);
  const [W, D] = yardSize(q);
  if (!cells.every(([x, z]) => x >= 0 && z >= 0 && x < W && z < D)) return '내 집 구역 안에 놓아요';
  if (cells.some(([x, z]) => yardBlocked(h, q, d, x, z))) return d.flat ? '집이 서 있는 자리예요' : '집과 집 앞은 비워 둬요. 디딤돌·자갈·마루·꽃밭은 놓을 수 있어요';
  const used = new Set(h.yard.filter((g) => !!yardDef(g[0])?.ground === !!d.ground).flatMap(furnCells).map(String)); // 바닥에 까는 것(ground)과 그 위에 놓는 것은 따로
  if (cells.some((c) => used.has(String(c)))) return d.ground ? '여기는 벌써 깔려 있어요' : '다른 꾸밈과 겹쳐요. 조금 옮겨 봐요';
  h.yard.push(f);
  return '';
}
// 마당 꾸밈 들기: [id, 칸 x, z, 방향] 그 꾸밈 → { err, back }
export function takeYard(h, from) {
  const i = (h.yard ?? []).findIndex((f) => sameFurn(f, from));
  if (i < 0) return { err: '들 꾸밈이 없어요', back: {} };
  const [id] = h.yard.splice(i, 1)[0];
  return { err: '', back: { [id]: 1 } };
}
// 마당 꾸밈 옮기기·돌리기 → 까닭 ('' = 옮김, 아니면 그대로)
export function moveYard(h, from, to) {
  const i = (h.yard ?? []).findIndex((f) => sameFurn(f, from));
  if (i < 0) return '옮길 꾸밈이 없어요';
  const [f] = h.yard.splice(i, 1);
  const err = putYard(h, f[0], to[0], to[1], to[2]);
  if (err) h.yard.splice(i, 0, f);
  return err;
}
// 그 칸에서 집히는 꾸밈 (위에 놓은 것 먼저)
export const yardAt = (h, cx, cz) => { const hit = (h.yard ?? []).filter((f) => inCells(f, cx, cz)); return hit.find((f) => !yardDef(f[0])?.ground) ?? hit[0] ?? null; };
// 꾸밈이 올라선 바닥 (마루·자갈) 높이 (m)
const GROUND_H = { ydeck: 0.06, ygravel: 0.03 };
export const yardBase = (h, f) => (yardDef(f[0])?.ground ? 0 : Math.max(0, ...furnCells(f).map(([x, z]) => GROUND_H[yardDef(h.yard.find((g) => g[1] === x && g[2] === z && yardDef(g[0])?.ground)?.[0])?.id] ?? 0)));
// 세운 자리에 맞춰 마당 꾸밈을 다시 놓아 보고, 안 맞는 것은 spill 로 (주인 가방으로 돌아간다). 아직 안 세웠으면 그대로 둔다
export function fitYard(h) {
  if (!h.at || !h.yard?.length) return;
  const old = h.yard;
  h.yard = [];
  for (const f of old) if (putYard(h, f[0], f[1], f[2], f[3]) !== '') (h.spill ??= []).push([f[0]]);
}

// ── 집 안 ── 섬 북쪽 바다 너머에 집 번호마다 칸 하나 (6 × 5 칸, 가로 28m · 세로 20m 간격). 앞(문 쪽)이 +z
// 칸 하나를 넷으로 나눠 방 넷 (층 번호 fl): 앞 왼쪽 0 = 1층 거실 (roomOrigin) · 앞 오른쪽 1 = 2층 (Lv6 부터, 계단)
// · 뒤 왼쪽 2 = 왼쪽 방 (Lv8 부터, 거실 왼쪽 벽 문) · 뒤 오른쪽 3 = 오른쪽 방 (Lv9 부터, 거실 오른쪽 벽 문). 오가는 길은 passages
// 같은 방 안의 친구만 보인다 (서버 updateViews 의 mapKey: 방마다 따로)
const ROOM_GAP = 20;
const ROOM_COL = 28; // |x| 가 대결장(x 86 너머)에 닿지 않게: 끝 칸 오른쪽 방 벽이 x 83
const FLOOR_DX = 7; // 칸 가운데에서 왼쪽·오른쪽 방 가운데까지 (가장 넓은 방 12m 가 칸 반쪽 14m 안에)
const FLOOR_DZ = 5; // 칸 가운데에서 앞·뒤 방 가운데까지 (가장 깊은 방 9m 가 칸 반쪽 10m 안에)
const cellX = (lot) => (((lot - 1) % 6) - 2.5) * ROOM_COL;
const cellZ = (lot) => -200 - Math.floor((lot - 1) / 6) * ROOM_GAP;
export const inRooms = (x, z) => z < ROOMS_Z && !inArena(x, z); // 활쏘기 대결장은 집 방이 아니다
// 안방 (fl 4, Lv10): 칸 안에 자리가 없어 가게 방들(z -310)보다 남쪽 빈 띠에 따로. 왼쪽(x -96 ~ -306) 집 1~15 · 오른쪽 16~30, 15m 간격
// (대결장은 z -301 까지 · 가게 방은 |x| 72 까지 · 자리는 cm 16비트 ±327m 안)
const ANNEX_Z = -315;
const annexX = (lot) => (lot <= 15 ? -1 : 1) * (96 + ((lot - 1) % 15) * 15);
const annexLot = (x, z) => { if (z > -303 || z < -327 || Math.abs(x) < 88) return 0; const i = Math.round((Math.abs(x) - 96) / 15); return i >= 0 && i < 15 ? (x < 0 ? 0 : 15) + i + 1 : 0; };
export const floorOrigin = (lot, fl = 0) => (fl === 4 ? [annexX(lot), ANNEX_Z] : [cellX(lot) + (fl % 2 ? FLOOR_DX : -FLOOR_DX), cellZ(lot) + (fl >= 2 ? -FLOOR_DZ : FLOOR_DZ)]);
export const roomOrigin = (lot) => floorOrigin(lot, 0);
export const upOrigin = (lot) => floorOrigin(lot, 1);
export const FLOOR_NAMES = ['1층', '2층', '왼쪽 방', '오른쪽 방', '안방'];
const roomFloorAt = (lot, x, z) => (lot === MUSEUM_LOT ? museumWing(x) : lot < 1 || lot > 30 ? 0 : annexLot(x, z) ? 4 : (x > cellX(lot) ? 1 : 0) + (z < cellZ(lot) ? 2 : 0));
// 이 자리가 집 안 몇 번 방인지 (0 = 1층 거실 · 집 밖도 0)
export const roomFloor = (x, z) => roomFloorAt(roomAt(x, z), x, z);
// 이 자리가 몇 번 집 안인지 (0 = 집 안이 아님 · SALON_LOT = 미용실 안 · CLOTHES_LOT = 옷가게 안 · SMITHY_LOT = 작업장 안 · HALL_LOT = 마을회관 안 · SHOP_LOT = 상점 안 · WORKSHOP_LOT = 가구 공방 안 · FLOWER_LOT = 꽃집 안 · MUSEUM_LOT = 박물관 안 · RANCH_LOT · ORCHARD_LOT = 사육장·과수원 관리소 안)
export function roomAt(x, z) {
  if (!inRooms(x, z)) return 0;
  if (Math.abs(x - GACHA_ROOM.x) < 4 && Math.abs(z - GACHA_ROOM.z) < 10) return GACHA_LOT; // 마을회관 방(x -18 까지)과 미용실(x -10 부터) 칸 사이 (둘보다 먼저)
  if (Math.abs(x - SALON_ROOM.x) < 10 && Math.abs(z - SALON_ROOM.z) < 10) return SALON_LOT;
  if (Math.abs(x - FLOWER_ROOM.x) < 4 && Math.abs(z - FLOWER_ROOM.z) < 10) return FLOWER_LOT; // 미용실(x 10 까지)과 옷가게(x 18 부터) 사이
  if (Math.abs(x - PHARM_ROOM.x) < 5 && Math.abs(z - PHARM_ROOM.z) < 10) return PHARM_LOT; // 옷가게(x 35 까지)와 작업장(x 55.5 부터) 사이 (둘보다 먼저: 칸 끝과 겹친다)
  if (Math.abs(x - CAFE_ROOM.x) < 5.5 && Math.abs(z - CAFE_ROOM.z) < 10) return CAFE_LOT; // 마을회관 방(x -35.5 까지)과 상점 방(x -54.5 부터) 사이 (둘보다 먼저: 칸 끝과 겹친다)
  if (Math.abs(x - FORGE_ROOM.x) < 5 && Math.abs(z - FORGE_ROOM.z) < 10) return FORGE_LOT; // 작업장 방(x 72 까지)과 안방 띠(|x| 86 부터) 사이 (가구 공방의 거울 자리)
  if (Math.abs(x - CLOTHES_ROOM.x) < 12 && Math.abs(z - CLOTHES_ROOM.z) < 10) return CLOTHES_LOT;
  if (Math.abs(x - SMITHY_ROOM.x) < 12 && Math.abs(z - SMITHY_ROOM.z) < 10) return SMITHY_LOT;
  if (Math.abs(x - HALL_ROOM.x) < 12 && Math.abs(z - HALL_ROOM.z) < 10) return HALL_LOT;
  if (Math.abs(x - WORKSHOP_ROOM.x) < 5 && Math.abs(z - WORKSHOP_ROOM.z) < 10) return WORKSHOP_LOT; // 상점 서쪽 (상점보다 먼저: 상점 칸 끝과 겹친다)
  if (Math.abs(x - SHOP_ROOM.x) < 12 && Math.abs(z - SHOP_ROOM.z) < 10) return SHOP_LOT;
  if (annexLot(x, z)) return annexLot(x, z);
  if (Math.abs(x - TRAIN_ROOM.x) < 10 && Math.abs(z - TRAIN_ROOM.z) < 4.8) return TRAIN_LOT; // 집 방들(z -290 까지)과 가게 방들(z -300 부터) 사이 빈 띠
  if (Math.abs(x - MERC_ROOM.x) < 10 && Math.abs(z - MERC_ROOM.z) < 4.8) return MERC_LOT; // 훈련소와 같은 띠 서쪽
  if (Math.abs(x - MAGIC_ROOM.x) < 10 && Math.abs(z - MAGIC_ROOM.z) < 4.8) return MAGIC_LOT; // 훈련소와 같은 띠 동쪽
  if (z > -189.4 && z < -171 && x > -32 && x < 52) return MUSEUM_LOT;
  if (z > -189.4 && z < -171 && Math.abs(x - RANCH_ROOM.x) < 10) return RANCH_LOT; // 박물관 띠 동쪽 끝 (대결장은 x 86 너머)
  if (z > -189.4 && z < -171 && Math.abs(x - GALLERY_ROOM.x) < 10) return GALLERY_LOT; // 박물관 띠 서쪽 끝, 과수원 관리소 바깥
  if (z > -189.4 && z < -171 && Math.abs(x - ORCHARD_ROOM.x) < 10) return ORCHARD_LOT; // 박물관 띠 서쪽 끝 // 박물관: 집 방들(z -190 부터)보다 북쪽 빈 띠
  const col = Math.round(x / ROOM_COL + 2.5);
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
  const p = plotBody(PLOTS.find((q) => q.id === id)); // 카페: 테라스 안쪽 건물 문 앞
  const [nx, nz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[p.door];
  return [p.x + nx * (p.w / 2 + 0.3), p.z + nz * (p.d / 2 + 0.3)];
}
// 지금 선 건물의 바깥 문 앞: 나무 시대 낮은 레벨은 집이 작아(GROW) 벽이 안쪽에 있으니 문 앞도 벽을 따라 들어온다 (다 크면 VISITS.out 과 같다)
export function visitDoor(id, v) {
  const q = PLOTS.find((t) => t.id === id), lv = buildLevel(v, id);
  if (q.hut) return hutDoor(q); // 과수원·사육장 관리 건물 (자라지 않는다)
  const p = plotBody(q); // 카페: 테라스를 뺀 건물 몫의 문 앞
  const k = lv > 0 ? GROW[Math.min(GROW.length, lv) - 1] : 1;
  const [nx, nz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[p.door];
  return [p.x + nx * (((p.w - 1.4) * k + 0.2) / 2 + 0.9), p.z + nz * (((p.d - 1.4) * k + 0.2) / 2 + 0.9)];
}
// 과수원·사육장 관리 건물(shared/world.js PLOTS 의 hut, 문은 북쪽)의 바깥 문 앞: 앞벽(깊이 d - 1.4 의 반)에서 0.9m 바깥
const hutDoor = (p) => [p.hut.x, p.hut.z - (p.hut.d - 1.4) / 2 - 0.9];
export const SALON_OUT = doorOut('salon'); // 바깥 문 앞
export const SALON_CHAIR_R = 0.35; // 의자가 막는 둘레 (m)
export const SALON_SIT = 0.9; // 의자에서 이만큼(m) 안이면 앉을 수 있다
export const salonChairNear = (x, z, reach = SALON_SIT) => SALON_CHAIRS.findIndex(([cx, cz]) => Math.hypot(x - cx, z - cz) < reach);
// 막힌 네모 [가운데 x, z, 폭, 깊이] (client/src/salon.js)
export const SALON_SOLIDS = [
  [-2.0, -312.25, 1.0, 1.5], // 왼쪽 뒤 샴푸대 (세면대 + 눕는 의자)
  [-0.55, -312.55, 0.55, 0.55], // 서서 쓰는 드라이어
  [1.2, -310.4, 0.36, 0.36], // 의자 사이 도구 수레
  [-3.18, -309.3, 0.4, 1.2], // 왼쪽 벽 기다리는 긴 의자
];
export function salonBlocked(x, z, r = 0.3) {
  const R = SALON_ROOM;
  if (R.x - x > R.w / 2 - r - 0.1 || x - R.x > R.w / 2 - SALON_SHELF - r || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  if (SALON_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r)) return true;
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
// 예전엔 창구 1 = 집 창구, 가운데 = 꾸미기 창구였다. 2026-12-20 창구 하나로 합침 (hallDeskNear · 탭 [마을 꾸미기 | 건물 업그레이드 | 집 창구]). (뒤에 마을회관 담당 고양이 먼치킨이 앉는다 · shared/cats.js · 자리를 비우면 창구 앞에서 X 로 무인): 텐트 키트 받기 · 집 넓히기(대출) · 빚 갚기 · 이사. 꾸미기 창구는 가운데
export const HOME_DESK = [HALL_DESKS[0][0], HALL_COUNTER.z + HALL_COUNTER.d / 2 + 0.5]; // 창구 1 앞 (손님이 서는 곳 · 뒤에 먼치킨이 앉는다)
export const homeDeskNear = (x, z, reach = 1.1) => roomAt(x, z) === HALL_LOT && Math.hypot(x - HOME_DESK[0], z - HOME_DESK[1]) < reach;
// 마을회관 창구는 하나로 합쳤다 (2026-12-20): 긴 창구 판 어디 앞에서든 한 창 [마을 꾸미기 | 건물 업그레이드 | 집 창구]. 창구 판 가장자리에서 reach m 안
export const hallDeskDist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - HALL_COUNTER.x) - HALL_COUNTER.w / 2), Math.max(0, Math.abs(z - HALL_COUNTER.z) - HALL_COUNTER.d / 2));
export const hallDeskNear = (x, z, reach = 1.2) => roomAt(x, z) === HALL_LOT && hallDeskDist(x, z) <= reach;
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
// ── 가구 공방 안 ── 상점 서쪽 (가구 공방이 Lv1 로 서면 북쪽 큰 문으로 들어간다. 가구를 만드는 공방 작업대는 안에만 있다). 앞(문 쪽)이 +z
// 가구 용품점: 뒤 벽 가운데 공방 작업대 (가구 공방 창) · 왼쪽 벽 벽지 견본 · 그 앞 바닥 타일 견본 단 · 진열 가구 (책장 · 괘종시계 · 소파 · 둥근 탁자와 의자)
export const WORKSHOP_LOT = 94;
export const WORKSHOP_ROOM = { x: -77, z: -310, w: 9, d: 7 }; // 상점 방(x -65.5 까지)과 안방 띠(|x| 86 부터) 사이
export const WORKSHOP_BENCH = { x: -77, z: -312.55, w: 2.4, d: 0.9, name: '공방 작업대' };
export const WORKSHOP_SOLIDS = [
  [WORKSHOP_BENCH.x, WORKSHOP_BENCH.z, WORKSHOP_BENCH.w, WORKSHOP_BENCH.d],
  [-80.4, -313.15, 1.1, 0.6], // 왼쪽 뒤 책장
  [-73.4, -313.2, 0.6, 0.6], // 오른쪽 뒤 괘종시계
  [-73.15, -310.4, 1.1, 2.1], // 오른쪽 벽 소파
  [-80.45, -310.6, 1.7, 2.5], // 왼쪽 바닥 타일 견본 단
  [-74.25, -307.6, 1.6, 1.0], // 오른쪽 앞 둥근 탁자와 의자
  [-81.0, -307.0, 0.5, 0.5], // 왼쪽 앞 화분
];
export const WORKSHOP_IN = [WORKSHOP_ROOM.x, WORKSHOP_ROOM.z + WORKSHOP_ROOM.d / 2 - 0.5];
export const WORKSHOP_OUT = doorOut('workshop');
export function workshopBlocked(x, z, r = 0.3) {
  const R = WORKSHOP_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return WORKSHOP_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 꽃집 안 ── 미용실과 옷가게 사이 (꽃집이 Lv1 로 서면 서쪽 문으로 들어간다. 계산대에서 꽃씨를 사고판다). 앞(문 쪽)이 +z
// 체크무늬 테라코타 바닥 · 아래 세이지 판자, 위 연분홍 벽 · 뒤 벽 가운데 계산대 (포장지·리본·만들던 꽃다발) · 뒤에 칠판과 화분 선반
// 왼쪽 벽 층층 꽃 양동이 단 · 오른쪽 벽 창 (꽃 상자) 아래 찻상 · 사다리 선반 · 가운데 둥근 진열 탁자 · 앞 오른쪽 큰 화분 (client/src/flower-room.js)
export const FLOWER_LOT = 93;
export const FLOWER_ROOM = { x: 14, z: -310, w: 7, d: 6 };
export const FLOWER_COUNTER = { x: 14, z: -312.3, w: 2.2, d: 0.7 };
export const FLOWER_SOLIDS = [
  [FLOWER_COUNTER.x, FLOWER_COUNTER.z, FLOWER_COUNTER.w, FLOWER_COUNTER.d],
  [11.0, -310.8, 0.95, 2.6], // 왼쪽 벽 층층 꽃 양동이 단
  [17.05, -311.9, 0.7, 1.3], // 오른쪽 뒤 사다리 선반
  [16.6, -309.4, 1.3, 1.3], // 오른쪽 창 아래 찻상과 의자
  [13.3, -309.9, 1.0, 1.0], // 가운데 둥근 진열 탁자
  [17.0, -307.5, 0.6, 0.6], // 앞 오른쪽 큰 화분
];
export const FLOWER_IN = [FLOWER_ROOM.x, FLOWER_ROOM.z + FLOWER_ROOM.d / 2 - 0.5];
export const FLOWER_OUT = doorOut('seed');
export function flowerBlocked(x, z, r = 0.3) {
  const R = FLOWER_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return FLOWER_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 약국 안 ── 옷가게와 작업장 방 사이 (약국이 Lv1 로 서면 북쪽 문으로 들어간다. 뒤 벽 계산대가 약제대: 회복 물약을 만든다). 앞(문 쪽)이 +z
// 흰·민트 타일 · 뒤 벽 유리 진열 계산대와 약 서랍장 (초록 십자 간판) · 왼쪽 벽 철제 진열대 · 오른쪽 벽 혈압계·대기 의자 · 가운데 물약 진열대 (client/src/pharm-room.js)
export const PHARM_LOT = 91;
export const PHARM_ROOM = { x: 45, z: -310, w: 8, d: 6 };
export const PHARM_COUNTER = { x: 45, z: -311.9, w: 3.0, d: 0.7 }; // 약제대 (shared/world.js PHARM_BENCH 와 같은 자리)
export const PHARM_SOLIDS = [
  [PHARM_COUNTER.x, PHARM_COUNTER.z, PHARM_COUNTER.w, PHARM_COUNTER.d],
  [41.38, -310.7, 0.56, 3.8], // 왼쪽 벽 철제 진열대 (아래 칸이 깊다)
  [48.45, -312.4, 0.65, 0.65], // 오른쪽 뒤 혈압계
  [48.45, -311.78, 0.4, 0.4], // 혈압계 앞 둥근 의자
  [48.55, -309.9, 0.6, 1.9], // 대기 의자 셋
  [48.55, -308.45, 0.45, 0.45], // 작은 탁자
  [48.5, -307.5, 0.5, 0.5], // 앞 오른쪽 큰 화분
  [44.0, -309.8, 1.1, 0.7], // 가운데 물약 진열대
];
export const PHARM_IN = [PHARM_ROOM.x, PHARM_ROOM.z + PHARM_ROOM.d / 2 - 0.5];
export const PHARM_OUT = doorOut('pharmacy');
export function pharmBlocked(x, z, r = 0.3) {
  const R = PHARM_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return PHARM_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 박물관 안 ── 로비 + 세 전시관 (해양관 Lv1 · 곤충관 Lv2 · 화석관 Lv3, shared/museum.js). 집 방들보다 북쪽 빈 띠(z -172 ~ -189)에 방 넷을 따로 놓고
// 로비 벽 문에서 X 로 전시관을 오간다 (집 계단처럼 '층': roomFloor 0 로비 · 1 해양관 · 2 곤충관 · 3 화석관). 앞(문 쪽)이 +z. 그림은 client/src/museum-room.js
// 로비: 왼쪽 벽 안내 데스크 (담당 고양이 나비 · 기증) · 뒤 벽에 전시관 문 셋 (왼쪽 해양관 · 가운데 곤충관 · 오른쪽 화석관, 카메라에서 바로 보인다)
// 전시관에서는 앞 벽 가운데 문으로 로비에 돌아온다
export const MUSEUM_LOT = 92;
export const MUSEUM_ROOMS = [
  { id: 'lobby', name: '로비', x: 0, z: -181, w: 10, d: 8 },
  { id: 'fish', name: '해양관', x: -20, z: -181, w: 12, d: 9 },
  { id: 'bug', name: '곤충관', x: 20, z: -181, w: 12, d: 9 },
  { id: 'fossil', name: '화석관', x: 40, z: -181, w: 12, d: 9 },
];
export const museumWing = (x) => (x < -10 ? 1 : x < 10 ? 0 : x < 30 ? 2 : 3);
// 방 사이 문: 이 방(from) 문 앞 at 에서 X → 건너편 방(to)의 land 에 선다
export const MUSEUM_DOORS = [];
[[-3, 1], [0, 2], [3, 3]].forEach(([x, to]) => {
  const R = MUSEUM_ROOMS[to], front = R.z + R.d / 2;
  MUSEUM_DOORS.push({ from: 0, at: [x, -184.3], to, land: [R.x, front - 0.9] }, { from: to, at: [R.x, front - 0.7], to: 0, land: [x, -184.1] });
});
export const museumDoorAt = (x, z, reach = 0.9) => MUSEUM_DOORS.find((d) => d.from === museumWing(x) && Math.hypot(x - d.at[0], z - d.at[1]) < reach) ?? null;
export const MUSEUM_DESK = { x: -3.6, z: -181.0, w: 0.7, d: 1.9, name: '안내 데스크' }; // 왼쪽 벽 곁, 나비는 데스크와 벽 사이
export const OASIS_TANK = { x: -14.8, z: -180.8, w: 1.4, d: 3.8 }; // 해양관 오른쪽 벽 오아시스 수조 (사막이 열려야 놓인다)
// 방마다 막힌 것 [x, z, w, d]
export const MUSEUM_SOLIDS = [
  [[MUSEUM_DESK.x, MUSEUM_DESK.z, MUSEUM_DESK.w, MUSEUM_DESK.d], [-4.45, -184.45, 0.6, 0.6], [4.45, -184.45, 0.6, 0.6], [4.25, -181.0, 0.5, 1.6], [-3.2, -178.1, 1.4, 0.9]], // 데스크 · 뒤 구석 화분 둘 · 오른쪽 벽 긴 의자 · 왼쪽 앞 안내판
  [[-20, -184.6, 11.2, 1.4], [-25.2, -180.6, 1.4, 5.0], [-21.6, -180.2, 2.3, 1.3], [-18.0, -180.2, 2.3, 1.3], [-23.8, -177.4, 1.6, 0.5],
    ...(DESERT_READY ? [[OASIS_TANK.x, OASIS_TANK.z, OASIS_TANK.w, OASIS_TANK.d]] : [])], // 뒤 벽 바다 수조 · 왼쪽 벽 강 수조 · 계곡 · 늪 수조 · 앞 왼쪽 긴 의자
  [[20, -181.9, 4.2, 3.2], [14.75, -181.2, 1.3, 6.2], [25.25, -181.2, 1.3, 6.2]], // 가운데 나비 정원 · 왼쪽 · 오른쪽 벽 테라리움
  [[40, -184.6, 10.4, 1.0], [40.6, -181.4, 4.6, 2.6], [45.3, -179.6, 0.5, 1.6]], // 뒤 벽 진열장 · 가운데 큰 화석 무대 · 오른쪽 긴 의자
];
export const MUSEUM_IN = [0, -181 + 4 - 0.5];
export const MUSEUM_OUT = doorOut('museum');
export function museumBlocked(x, z, r = 0.3) {
  const k = museumWing(x), R = MUSEUM_ROOMS[k];
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return MUSEUM_SOLIDS[k].some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 사육장·과수원 관리 건물 안 ── 박물관 띠(z -172 ~ -189)의 양 끝. 울타리 옆 관리 건물(shared/world.js PLOTS 의 hut)이 Lv1 로 서면 북쪽 문으로 들어간다. 앞(문 쪽)이 +z
// 사육장 관리소: 짚 깐 판자 바닥 · 뒤 벽 장부 계산대 (기르는 몬스터 목록 판 · 담당 고양이) · 왼쪽 벽 건초 더미와 사료 자루 · 오른쪽 벽 빗·양동이 선반과 물통 (client/src/barn-room.js)
//   안에서도 잡은 몬스터를 풀어 준다 (server/build.js release) · 장부 계산대에서 사육장을 키운다
// 과수원 관리소: 판자 바닥 · 뒤 벽 저울 계산대 · 왼쪽 벽 층층 과일 상자 · 오른쪽 벽 농기구 걸이와 물뿌리개 · 가운데 과일 고르는 탁자
export const RANCH_LOT = 90;
export const ORCHARD_LOT = 89;
export const RANCH_ROOM = { x: 66, z: -180, w: 8, d: 6 };
export const ORCHARD_ROOM = { x: -50, z: -180, w: 8, d: 6 };
export const RANCH_COUNTER = { x: 66, z: -181.9, w: 2.6, d: 0.7 };
export const ORCHARD_COUNTER = { x: -50, z: -181.9, w: 2.6, d: 0.7 };
export const RANCH_SOLIDS = [
  [RANCH_COUNTER.x, RANCH_COUNTER.z, RANCH_COUNTER.w, RANCH_COUNTER.d],
  [62.9, -181.8, 1.4, 1.8], // 왼쪽 뒤 건초 더미
  [62.8, -180.2, 0.8, 0.7], // 사료 자루
  [69.4, -181.2, 0.6, 2.8], // 오른쪽 벽 선반
  [69.2, -178.6, 0.8, 0.8], // 물통
];
export const ORCHARD_SOLIDS = [
  [ORCHARD_COUNTER.x, ORCHARD_COUNTER.z, ORCHARD_COUNTER.w, ORCHARD_COUNTER.d],
  [-53.3, -181.4, 0.9, 2.6], // 왼쪽 벽 층층 과일 상자
  [-46.6, -181.2, 0.5, 2.8], // 오른쪽 벽 농기구 걸이
  [-46.8, -178.6, 0.7, 0.7], // 물뿌리개·통
  [-49.4, -179.6, 1.2, 0.8], // 가운데 과일 고르는 탁자
];
const barnBlocked = (R, solids, id) => (x, z, r = 0.3) => {
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return solids.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
};
export const ranchBlocked = barnBlocked(RANCH_ROOM, RANCH_SOLIDS, 'ranch');
export const orchardBlocked = barnBlocked(ORCHARD_ROOM, ORCHARD_SOLIDS, 'orchard');
export const RANCH_IN = [RANCH_ROOM.x, RANCH_ROOM.z + RANCH_ROOM.d / 2 - 0.5];
export const ORCHARD_IN = [ORCHARD_ROOM.x, ORCHARD_ROOM.z + ORCHARD_ROOM.d / 2 - 0.5];
// ── 제련소 안 ── 작업장 방 동쪽 (제련소가 Lv1 로 서면 남쪽 문으로 들어간다. 뒤 벽 가운데 제련대: 닳은 무기·도구 고치기 · 강화). 앞(문 쪽)이 +z
// 나무 공방(작업장)과 달리 검은 돌·쇠: 어두운 판석 바닥 · 그을린 벽돌 벽 · 뒤 왼쪽 큰 용광로 · 뒤 가운데 제련대 (강화 모루 + 강화 단계 등 +1~+10)
// 왼쪽 벽 담금질 물통 · 오른쪽 뒤 숫돌 바퀴 · 오른쪽 벽 수리 걸이 (닳은 무기에 수리표) · 앞 구석 숯 더미와 광석 상자 (client/src/forge-room.js)
export const FORGE_LOT = 88;
export const FORGE_ROOM = { x: 77, z: -310, w: 9, d: 7 };
export const FORGE_COUNTER = { x: 77, z: -312.2, w: 2.6, d: 0.9 }; // 제련대 (shared/world.js FORGE_BENCH 와 같은 자리)
export const FORGE_SOLIDS = [
  [FORGE_COUNTER.x, FORGE_COUNTER.z, FORGE_COUNTER.w, FORGE_COUNTER.d],
  [73.6, -312.55, 2.0, 1.7], // 뒤 왼쪽 용광로
  [72.95, -309.8, 0.7, 1.7], // 왼쪽 벽 담금질 물통
  [80.6, -312.7, 1.0, 0.9], // 오른쪽 뒤 숫돌 바퀴
  [81.1, -310.1, 0.6, 2.0], // 오른쪽 벽 수리 걸이
  [80.85, -307.35, 0.9, 0.7], // 앞 오른쪽 광석 상자
  [73.15, -307.3, 0.7, 0.6], // 앞 왼쪽 숯 더미
];
export const FORGE_IN = [FORGE_ROOM.x, FORGE_ROOM.z + FORGE_ROOM.d / 2 - 0.5];
export const FORGE_OUT = doorOut('forge');
export function forgeBlocked(x, z, r = 0.3) {
  const R = FORGE_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return FORGE_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 카페 안 ── 마을회관 방 서쪽 (카페가 Lv1 로 서면 테라스 안쪽 문으로 들어간다). 앞(문 쪽)이 +z
// 아늑한 동네 카페: 뒤 벽 가운데 주문 계산대 (커피 머신 · 케이크 진열장 · 위 메뉴판) · 뒤 왼쪽 책장 · 뒤 오른쪽 큰 화분
// 가운데 길(문 → 계산대)을 사이에 두고 양쪽에 마주 앉는 2인 둥근 테이블 둘씩 (client/src/cafe-room.js)
export const CAFE_LOT = 86;
export const CAFE_ROOM = { x: -45, z: -310, w: 10, d: 7 };
export const CAFE_COUNTER = { x: -45, z: -312.6, w: 3.2, d: 0.8 }; // 주문 계산대 (shared/world.js CAFE_BENCH 근처 · 앞 가장자리 z -312.2)
export const CAFE_TABLES = [[-48, -310.4], [-48, -307.9], [-42, -310.4], [-42, -307.9]]; // 안 둥근 테이블 (막힘 CAFE_TABLE_R · 의자는 막지 않는다)
export const CAFE_SOLIDS = [
  [CAFE_COUNTER.x, -312.95, CAFE_COUNTER.w + 0.2, 1.3], // 계산대 + 뒤 벽까지 (돌아 들어가지 못하게)
  [-48.95, -313.2, 1.9, 0.6], // 뒤 왼쪽 책장
  [-40.65, -313.0, 0.6, 0.6], // 뒤 오른쪽 큰 화분
  ...CAFE_TABLES.map(([x, z]) => [x, z, CAFE_TABLE_R * 2, CAFE_TABLE_R * 2]),
];
// 앉는 자리 { x, z, rot: 보는 방향, t: 테이블 번호 (같은 t 끼리 수다), out: 테라스 자리 } : 안은 테이블을 사이에 두고 마주 봄 · 테라스는 길(-x) 쪽 테이블을 비스듬히 보고 나란히
// (테이블 가운데에서 0.75m: 앉으면 몸이 자리보다 0.1m 앞으로 나와도 테이블에 걸리지 않게)
export const CAFE_SEATS = [
  ...CAFE_TABLES.flatMap(([x, z], t) => [{ x: x - 0.75, z, rot: Math.PI / 2, t }, { x: x + 0.75, z, rot: -Math.PI / 2, t }]),
  ...CAFE_TERRACE.tables.flatMap(([x, z], i) => [-CAFE_PAIR, CAFE_PAIR].map((dz) => ({ x: x + CAFE_PAIR_X, z: z + dz, rot: Math.atan2(-CAFE_PAIR_X, -dz), t: CAFE_TABLES.length + i, out: true }))),
];
export const CAFE_SIT = 1.0; // 자리 가운데에서 이만큼(m) 안이면 X 로 앉을 수 있다
// reach 안의 가장 가까운 카페 자리 번호 (없으면 -1) · taken: 친구가 앉은 자리 번호 · outside: true 테라스만 · false 안만
export function cafeSeatNear(x, z, reach = CAFE_SIT, taken = new Set(), outside = null) {
  let best = -1, bd = reach;
  CAFE_SEATS.forEach((s, i) => {
    const d = Math.hypot(x - s.x, z - s.z);
    if (taken.has(i) || d >= bd || (outside !== null && !!s.out !== outside)) return;
    bd = d; best = i;
  });
  return best;
}
// 일어나면 서는 자리: 테이블 반대쪽(자리 뒤)으로 0.45m
export const cafeSeatOut = (i) => { const s = CAFE_SEATS[i]; return [s.x - Math.sin(s.rot) * 0.45, s.z - Math.cos(s.rot) * 0.45]; };
export const CAFE_IN = [CAFE_ROOM.x, CAFE_ROOM.z + CAFE_ROOM.d / 2 - 0.5];
export const CAFE_OUT = doorOut('cafe');
export function cafeBlocked(x, z, r = 0.3) {
  const R = CAFE_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return CAFE_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 가차샵 안 ── 마을회관 방(x -24.5 까지)과 미용실 방(x -3.5 부터) 사이 (가차샵이 Lv1 로 서면 동쪽 문으로 들어간다). 앞(문 쪽)이 +z
// 뒤 벽 양쪽에 인형뽑기 기계 둘 (GACHA_MACHINES · 앞에서 X 로 한 판) · 가운데 경품 카운터 (인형 목록 · 건물 업그레이드)
// 왼쪽 벽 캡슐 뽑기 기계 줄 · 오른쪽 벽 인형 진열장 (client/src/gacha-room.js)
export const GACHA_LOT = 85;
export const GACHA_ROOM = { x: -14, z: -310, w: 7, d: 6 };
export const GACHA_COUNTER = { x: -14, z: -312.55, w: 1.6, d: 0.7 }; // 경품 카운터 (shared/world.js GACHA_BENCH · 앞 가장자리 z -312.2)
export const GACHA_MACHINES = [{ x: -16.3, z: -312.4 }, { x: -11.7, z: -312.4 }]; // 인형뽑기 기계 가운데 (몸통 GACHA_MACHINE_W × D · 앞이 +z)
export const GACHA_MACHINE_W = 1.3, GACHA_MACHINE_D = 1.1;
export const GACHA_SOLIDS = [
  [GACHA_COUNTER.x, -312.75, GACHA_COUNTER.w + 0.2, 1.1], // 카운터 + 뒤 벽까지
  ...GACHA_MACHINES.map((m) => [m.x, m.z - 0.05, GACHA_MACHINE_W, GACHA_MACHINE_D + 0.1]),
  [-17.15, -310.2, 0.5, 1.6], // 왼쪽 벽 캡슐 뽑기 기계 줄
  [-10.85, -310.2, 0.5, 1.6], // 오른쪽 벽 인형 진열장
];
// 이 자리에서 X 로 할 수 있는 인형뽑기 기계 번호 (기계 앞 판에서 0.9m 안 · 기계 폭 안쪽) · 없으면 -1
export function clawMachineNear(x, z, reach = 0.9) {
  return GACHA_MACHINES.findIndex((m) => Math.abs(x - m.x) < GACHA_MACHINE_W / 2 + 0.1 && z > m.z && z - (m.z + GACHA_MACHINE_D / 2) < reach);
}
export const GACHA_IN = [GACHA_ROOM.x, GACHA_ROOM.z + GACHA_ROOM.d / 2 - 0.5];
export const GACHA_OUT = doorOut('gacha');
export function gachaBlocked(x, z, r = 0.3) {
  const R = GACHA_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return GACHA_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 훈련소 안 ── 집 방들(z -290 까지)과 가게 방들(z -300 부터) 사이 빈 띠 (훈련소가 Lv1 로 서면 남쪽 문으로 들어간다). 앞(문 쪽)이 +z
// 뒤 벽 가운데 훈련 접수대 (뒤 퀘스트 판) · 뒤 왼쪽 과녁 · 왼쪽 벽 무기 걸이 · 오른쪽 짚 허수아비 둘 · 앞 구석 짚단과 목검 통 · 가운데 둥근 대련 매트 (client/src/train-room.js)
export const TRAIN_LOT = 84;
export const TRAIN_ROOM = { x: 0, z: -295, w: 10, d: 8 };
export const TRAIN_COUNTER = { x: 0, z: -297.6, w: 2.6, d: 0.8 }; // 훈련 접수대 (shared/world.js TRAIN_BENCH 와 같은 자리)
export const TRAIN_DUMMIES = [[3.6, -296.6], [3.6, -294.4]]; // 짚 허수아비 (왼쪽을 본다)
export const TRAIN_SOLIDS = [
  [TRAIN_COUNTER.x, TRAIN_COUNTER.z, TRAIN_COUNTER.w, TRAIN_COUNTER.d],
  [-3.5, -298.2, 1.3, 1.0], // 뒤 왼쪽 과녁
  [-4.6, -295.2, 0.6, 2.8], // 왼쪽 벽 무기 걸이
  ...TRAIN_DUMMIES.map(([x, z]) => [x, z, 0.6, 0.6]),
  [4.25, -291.75, 1.1, 0.9], // 앞 오른쪽 짚단
  [-4.3, -291.7, 0.7, 0.7], // 앞 왼쪽 목검 통
];
export const TRAIN_IN = [TRAIN_ROOM.x, TRAIN_ROOM.z + TRAIN_ROOM.d / 2 - 0.5];
export const TRAIN_OUT = doorOut('training');
export function trainBlocked(x, z, r = 0.3) {
  const R = TRAIN_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return TRAIN_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// ── 고양이 용병 사무소 안 (shared/mercs.js · client/src/merc-room.js) ── 훈련소 서쪽 빈 띠. 앞(문 쪽)이 +z
export const MERC_LOT = 83;
export const MERC_ROOM = { x: -24, z: -295, w: 9, d: 7.5 };
export const MERC_COUNTER = { x: -24, z: -297.3, w: 2.4, d: 0.8 }; // 단장 책상
export const MERC_DESK = [-22.3, -296.9]; // 단장이 서 있는 자리 (책상 오른쪽 옆)
export const MERC_REPORT = [-23.1, -295.2]; // 들른 용병이 단장에게 보고하는 자리
export const MERC_RESTS = [[-21.3, -294.8, Math.PI / 2], [-25.6, -294.6, -Math.PI / 2], [-26.4, -297.0, Math.PI]]; // 보고 뒤 쉬는 자리와 보는 쪽: 벽난로 · 사냥터 지도 탁자 · 의뢰판
// 막힌 네모 [가운데 x, z, 폭, 깊이]
export const MERC_SOLIDS = [
  [MERC_COUNTER.x, MERC_COUNTER.z, MERC_COUNTER.w, MERC_COUNTER.d],
  [-24, -298.3, 0.9, 0.7], // 단장 의자
  [-28.15, -295.6, 0.6, 2.4], // 왼쪽 벽 무기 걸이
  [-26.9, -294.6, 1.7, 1.2], // 사냥터 지도 탁자
  [-19.85, -294.8, 0.75, 1.9], // 오른쪽 벽 벽난로
  [-20.7, -293.0, 0.9, 0.9], // 차 탁자
  [-27.9, -291.9, 0.8, 0.8], // 앞 왼쪽 무기 통
  [-20.0, -291.75, 0.8, 0.6], // 앞 오른쪽 상자
];
export const MERC_IN = [MERC_ROOM.x, MERC_ROOM.z + MERC_ROOM.d / 2 - 0.5];
export const MERC_OUT = doorOut('mercs');
export function mercBlocked(x, z, r = 0.3) {
  const R = MERC_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r || Math.abs(z - R.z) > R.d / 2 - r) return true;
  return MERC_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}

// ── 마법탑 안 (shared/magic.js · client/src/magic-room.js) ── 훈련소와 같은 띠 동쪽. 앞(문 쪽)이 +z
// 가운데 뒤쪽 부여대 (떠 있는 룬) · 뒤 벽 별 창과 책장 · 왼쪽 방어구 걸이와 약초 탁자 · 오른쪽 큰 솥 · 앞 구석 책 더미와 별 지구본
export const MAGIC_LOT = 82;
export const MAGIC_ROOM = { x: 24, z: -295, w: 9, d: 8 };
export const MAGIC_COUNTER = { x: 24, z: -296.4, w: 2.2, d: 0.9 }; // 부여대 (shared/world.js MAGIC_BENCH 와 같은 자리)
export const MAGIC_SOLIDS = [
  [MAGIC_COUNTER.x, MAGIC_COUNTER.z, MAGIC_COUNTER.w, MAGIC_COUNTER.d],
  [21.4, -298.6, 2.4, 0.6], // 뒤 왼쪽 책장
  [26.6, -298.6, 2.4, 0.6], // 뒤 오른쪽 책장
  [19.95, -295.4, 0.6, 2.4], // 왼쪽 벽 약초 탁자
  [27.4, -294.6, 1.2, 1.2], // 오른쪽 큰 솥
  [20.2, -291.8, 0.8, 0.8], // 앞 왼쪽 책 더미
  [27.8, -291.8, 0.8, 0.8], // 앞 오른쪽 별 지구본
];
export const MAGIC_IN = [MAGIC_ROOM.x, MAGIC_ROOM.z + MAGIC_ROOM.d / 2 - 0.5];
export const MAGIC_OUT = doorOut('magetower');
export function magicBlocked(x, z, r = 0.3) {
  const R = MAGIC_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return MAGIC_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}

// ── 미술관 안 ── 박물관 띠(z -172 ~ -189) 서쪽 끝, 과수원 관리소 바깥 (미술관이 Lv1 로 서면 서쪽 문으로 들어간다). 앞(문 쪽)이 +z
// 흰 벽 + 나무 징두리 · 뒤 벽과 양옆 벽에 두 줄로 액자 42개 (학생마다 한 장, shared/gallery.js hangOrder 차례로) · 가운데 이젤 (그리기 · 사진 올리기)
// 이젤 옆 물감 탁자 · 양옆 감상 의자 · 앞 구석 화분 (client/src/gallery-room.js)
export const GALLERY_LOT = 87;
export const GALLERY_ROOM = { x: -75, z: -180, w: 16, d: 10 };
export const GALLERY_EASEL = { x: -75, z: -180.4, w: 1.0, d: 0.7 };
export const GALLERY_STAR = { x: -77.4, z: -180.6, w: 1.7, d: 0.5 }; // 이젤 왼쪽 '이번 주 그림' 전시대
export const GALLERY_SOLIDS = [
  [GALLERY_EASEL.x, GALLERY_EASEL.z, GALLERY_EASEL.w, GALLERY_EASEL.d],
  [-73.7, -180.4, 0.8, 0.6], // 이젤 오른쪽 물감 탁자
  [GALLERY_STAR.x, GALLERY_STAR.z, GALLERY_STAR.w, GALLERY_STAR.d],
  [-79.5, -179.4, 1.7, 0.5], // 왼쪽 감상 의자
  [-70.5, -179.4, 1.7, 0.5], // 오른쪽 감상 의자
  [-82.4, -175.6, 0.6, 0.6], // 앞 왼쪽 화분
  [-67.6, -175.6, 0.6, 0.6], // 앞 오른쪽 화분
];
// 액자 자리 (그림 가운데, 벽에 붙음): face 'z' 뒤 벽 (+z 를 봄) · 'x+' 왼쪽 벽 (+x 를 봄) · 'x-' 오른쪽 벽. 거는 차례: 뒤 벽 아래 줄 → 위 줄 → 옆 벽 아래 줄 → 위 줄
export const GALLERY_FRAMES = [];
{
  const { x: ox, z: oz, w: W, d: D } = GALLERY_ROOM, B = oz - D / 2 + 0.12, L = ox - W / 2 + 0.12, R = ox + W / 2 - 0.12;
  for (const y of [1.0, 2.3]) for (let i = 0; i < 9; i++) GALLERY_FRAMES.push({ x: ox + (i - 4) * 1.6, y, z: B, face: 'z' });
  for (const y of [1.0, 2.3]) for (const [x, face] of [[L, 'x+'], [R, 'x-']]) for (let j = 0; j < 6; j++) GALLERY_FRAMES.push({ x, y, z: oz + (j - 2.5) * 1.5, face });
}
// 이 자리에서 보이는 가장 가까운 액자 (벽 앞 reach 안, 같은 자리 위아래 줄이면 아래 줄) · ok(액자 번호) 가 참인 것만 (그림이 걸린 것) · 없으면 -1
export function galleryFrameNear(x, z, reach = 2.6, ok = () => true) {
  let best = -1, bd = reach;
  GALLERY_FRAMES.forEach((f, i) => {
    const along = f.face === 'z' ? Math.abs(x - f.x) : Math.abs(z - f.z), out = f.face === 'z' ? z - f.z : Math.abs(x - f.x);
    if (along > 0.8 || out < 0 || !ok(i)) return;
    const d = out + along * 0.5 + (f.y > 1.5 ? 0.01 : 0);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}
export const GALLERY_IN = [GALLERY_ROOM.x, GALLERY_ROOM.z + GALLERY_ROOM.d / 2 - 0.5];
export const GALLERY_OUT = doorOut('gallery');
export function galleryBlocked(x, z, r = 0.3) {
  const R = GALLERY_ROOM;
  if (Math.abs(x - R.x) > R.w / 2 - r - 0.1 || Math.abs(z - R.z) > R.d / 2 - r - 0.1) return true;
  return GALLERY_SOLIDS.some(([sx, sz, w, d]) => Math.abs(x - sx) < w / 2 + r && Math.abs(z - sz) < d / 2 + r);
}
// 들어가는 가게 (미용실·옷가게·작업장·마을회관·상점·가구 공방·꽃집·박물관·약국·사육장·과수원·제련소·미술관·카페): 마을 터 id → 방 번호 · 안 문 앞 · 바깥 문 앞 · 막힌 곳
// reach: 바깥 문 앞에서 '들어가기'가 뜨는 거리 (m, 없으면 2.4). 작업장은 문 옆에 작업대·표지판이 있어 짧게
export const VISITS = {
  salon: { lot: SALON_LOT, in: SALON_IN, out: SALON_OUT, blocked: salonBlocked, name: '미용실' },
  clothes: { lot: CLOTHES_LOT, in: CLOTHES_IN, out: CLOTHES_OUT, blocked: clothesBlocked, name: '옷가게' },
  smithy: { lot: SMITHY_LOT, in: SMITHY_IN, out: SMITHY_OUT, blocked: smithyBlocked, name: '작업장', reach: 1.3 },
  townhall: { lot: HALL_LOT, in: HALL_IN, out: HALL_OUT, blocked: hallBlocked, name: '마을회관', reach: 1.3 },
  shop: { lot: SHOP_LOT, in: SHOP_IN, out: SHOP_OUT, blocked: shopBlocked, name: '상점', reach: 1.8 },
  workshop: { lot: WORKSHOP_LOT, in: WORKSHOP_IN, out: WORKSHOP_OUT, blocked: workshopBlocked, name: '가구 공방', reach: 1.8 },
  seed: { lot: FLOWER_LOT, in: FLOWER_IN, out: FLOWER_OUT, blocked: flowerBlocked, name: '꽃집' },
  museum: { lot: MUSEUM_LOT, in: MUSEUM_IN, out: MUSEUM_OUT, blocked: museumBlocked, name: '박물관' },
  pharmacy: { lot: PHARM_LOT, in: PHARM_IN, out: PHARM_OUT, blocked: pharmBlocked, name: '약국' },
  forge: { lot: FORGE_LOT, in: FORGE_IN, out: FORGE_OUT, blocked: forgeBlocked, name: '제련소' },
  gallery: { lot: GALLERY_LOT, in: GALLERY_IN, out: GALLERY_OUT, blocked: galleryBlocked, name: '미술관' },
  gacha: { lot: GACHA_LOT, in: GACHA_IN, out: GACHA_OUT, blocked: gachaBlocked, name: '가차샵' },
  training: { lot: TRAIN_LOT, in: TRAIN_IN, out: TRAIN_OUT, blocked: trainBlocked, name: '훈련소' },
  mercs: { lot: MERC_LOT, in: MERC_IN, out: MERC_OUT, blocked: mercBlocked, name: '용병 사무소', reach: 1.6 },
  magetower: { lot: MAGIC_LOT, in: MAGIC_IN, out: MAGIC_OUT, blocked: magicBlocked, name: '마법탑' },
  cafe: { lot: CAFE_LOT, in: CAFE_IN, out: CAFE_OUT, blocked: cafeBlocked, name: '카페', reach: 1.2 }, // 문 앞 테라스 의자에서 '앉기'가 먼저 나오게 문 앞 범위를 좁힌다
  ranch: { lot: RANCH_LOT, in: RANCH_IN, out: hutDoor(PLOTS.find((p) => p.id === 'ranch')), blocked: ranchBlocked, name: '사육장 관리소', reach: 1.6 },
  orchard: { lot: ORCHARD_LOT, in: ORCHARD_IN, out: hutDoor(PLOTS.find((p) => p.id === 'orchard')), blocked: orchardBlocked, name: '과수원 관리소', reach: 1.6 },
};
// 집 안에서 이 가구(종류 id, 나무는 아무거나: 'wardrobe' → 'wardrobe_oak' 등) 가까이 있나 (가구가 차지한 칸 가운데 하나에서 reach 안): 옷장 열기
export function nearFurn(lot, home, id, x, z, reach = 1.2) {
  const h = floorHome(home, roomFloorAt(lot, x, z));
  return h.furn.some((f) => houseItem(f[0])?.def.id === id && furnCells(f).some(([fx, fz]) => { const [wx, wz] = furnWorld(lot, h, fx, fz); return Math.hypot(x - wx, z - wz) < reach; }));
}
// 들어갈 수 있게 서 있나 (Lv1 부터)
export const visitOpen = (id, v) => !!VISITS[id] && buildLevel(v, id) >= 1;
export const visitOf = (lot) => Object.keys(VISITS).find((k) => VISITS[k].lot === lot) ?? null;
// 어느 맵인지: 'f' 들판 · 'r번호' 집 안 · 'v' 마을 (보이는 친구·순간이동 판단)
export const mapKey = (x, z, inField) => (inField ? (abyssSlot(x, z) >= 0 ? `y${abyssSlot(x, z)}` : rushSlot(x, z) >= 0 ? `u${rushSlot(x, z)}` : dgSlot(x, z) >= 0 ? `g${dgSlot(x, z)}` : inForest(x, z) ? 'w' : inSwamp(x, z) ? 'm' : inRaid(x, z) ? 'a' : inDesert(x, z) ? 'e' : inMount(x, z) ? 'i' : 'f') : raceSlot(x, z) >= 0 ? `k${raceSlot(x, z)}` : duelSlot(x, z) >= 0 ? `d${duelSlot(x, z)}` : roomAt(x, z) ? `r${roomAt(x, z)}${['', 'u', 'a', 'b', 'c'][roomFloor(x, z)]}` : 'v'); // k: 경주방 · d: 대결방 · g: 던전 칸 자리마다 따로 (던전과 들판·옆 칸 친구가 숲 너머 허공에 보이지 않게) · w: 깊은 숲 (들판 옆이라 따로) · m: 안개 늪 · e: 사막 · i: 눈꽃 설산

// 집 안 크기 (가구 칸 [가로, 세로], 한 칸 50cm): 단계마다. 텐트 6 × 6m · 일반 집 7 × 6m · Lv2 8 × 6m · Lv3 9 × 6m → Lv5 12 × 9m (칸 반쪽 안에 들어감)
// 2026-12-19: 텐트를 3 × 3m 에서 6 × 6m 로 넓히며 Lv1~3 도 텐트보다 좁지 않게 (넓히기에서 방이 줄면 안 된다)
// UP_SIZE: 2층 (Lv6 2층집 8 × 6m · Lv7 큰 2층집 12 × 9m). 1층은 Lv5 크기 그대로
// UP_SIZE: 2층 (Lv6 2층집 8 × 6m · Lv7 부터 12 × 9m) · SIDE_SIZE: 왼쪽 방 (Lv8 부터) · 오른쪽 방 (Lv9 부터)
// INNER_SIZE: 안방 (Lv10 부터 10 × 7m, 거실 정면(뒤 벽) 문)
export const ROOM_SIZE = [[12, 12], [14, 12], [16, 12], [18, 12], [20, 14], [24, 18], [24, 18], [24, 18], [24, 18], [24, 18], [24, 18]];
export const UP_SIZE = [null, null, null, null, null, null, [16, 12], [24, 18], [24, 18], [24, 18], [24, 18]];
const LEFT_SIZE = [null, null, null, null, null, null, null, null, [16, 12], [20, 14], [20, 14]];
const RIGHT_SIZE = [null, null, null, null, null, null, null, null, null, [20, 14], [20, 14]];
const INNER_SIZE = [null, null, null, null, null, null, null, null, null, null, [20, 14]];
const FLOOR_SIZE = [ROOM_SIZE, UP_SIZE, LEFT_SIZE, RIGHT_SIZE, INNER_SIZE];
export const HOUSE_LV_MAX = ROOM_SIZE.length - 1;
export const UP_LV = 6; // 2층이 생기는 단계
export const SIDE_LV = 8; // 옆방이 생기는 단계 (Lv8 왼쪽 방 · Lv9 오른쪽 방)
export const FC = 0.5; // 가구 칸 한 변 (m)
const FURN_KEY = ['furn', 'furn2', 'furn3', 'furn4', 'furn5'];
export const FLOORS = [0, 1, 2, 3, 4];
// 방 보기: 1층은 집 그대로, 다른 방은 가구 목록만 그 방 것(furn2 · furn3 · furn4)으로 바꾼 겉 (가구 규칙 함수들이 방을 몰라도 되게. 배열은 같은 것이라 고치면 집에 남는다)
export const floorHome = (h, fl) => (fl ? { ...h, furn: h[FURN_KEY[fl]] ?? (h[FURN_KEY[fl]] = []), floor: fl } : h);
export const roomSize = (h) => FLOOR_SIZE[h.floor ?? 0][h.lv ?? 1] ?? (h.floor ? [0, 0] : ROOM_SIZE[1]);
export const hasFloor = (h, fl) => !fl || roomSize({ lv: h.lv, floor: fl })[0] > 0;
const originOf = (lot, h) => floorOrigin(lot, h.floor ?? 0);
// 계단 (2층집부터, 1층·2층만): 뒤 왼쪽 구석 가구 칸 2 × 4 (막힘) · 그 앞 한 줄이 오르내리는 자리 (가구를 못 놓는다)
// 계단은 걸어 오른다 (2026-12-19): 1층 계단 칸은 밟을 수 있고 (오른쪽 난간은 막힘) 한 단 오를 때마다 높아진다 (stairY)
// 맨 위(뒤 벽 앞)에서 그대로 위로 밀면 2층 계단 옆 자리로 · 2층은 계단 구멍 뒤 1m 가 마루 높이 층계참 (밟을 수 있음), 앞 1m 는 뚫린 구멍 (막힘)
//   층계참에서 왼쪽(구멍 쪽)으로 밀면 1층 계단 위쪽으로 내려간다
export const STAIR_CELLS = 3, STAIR_W = STAIR_CELLS * 0.5; // 계단 폭 (가구 칸 3 = 1.5m)
export const STAIR_RISE = 2.4; // 계단 높이 = 방 벽 높이 (client/src/home.js ROOM_H)
const stairBox = (lot, h) => { const [ox, oz] = originOf(lot, h); const [W, D] = roomSize(h).map((n) => n * FC); return { left: ox - W / 2, back: oz - D / 2 }; };
// 1층 계단 위에 선 발 높이 (m) · 계단 밖은 0. 계단은 앞(back + 2)이 첫 단, 뒤 벽 쪽이 열 번째 단
export function stairY(lot, home, x, z) {
  if ((home.lv ?? 0) < UP_LV || roomFloorAt(lot, x, z) !== 0) return 0;
  const { left, back } = stairBox(lot, home);
  if (x < left || x > left + STAIR_W || z < back || z > back + 2) return 0;
  return Math.min(10, Math.floor((back + 2 - z) / 0.16) + 1) * (STAIR_RISE / 10); // 뒤 벽 0.4m 앞이 몸이 닿는 끝이라 그 1.6m 에 열 단을 나눈다 (맨 위에서 2.4m)
}
// 계단 칸 가운데 막힌 것: 1층은 없음 (밟고 오름) · 2층은 앞 두 줄 (뚫린 구멍)
const stairSolid = (h) => { if ((h.lv ?? 0) < UP_LV || (h.floor ?? 0) !== 1) return []; const D = roomSize(h)[1]; const out = []; for (let x = 0; x < STAIR_CELLS; x++) out.push([x, D - 4], [x, D - 3]); return out; };
export const stairCells = (h) => { if ((h.lv ?? 0) < UP_LV || (h.floor ?? 0) > 1) return []; const D = roomSize(h)[1]; const out = []; for (let z = D - 4; z < D; z++) for (let x = 0; x < STAIR_CELLS; x++) out.push([x, z]); return out; };
// 오가는 길: 방 v 의 [{ to: 가는 방, cells: 비워 둘 자리, wall: 문이 난 벽 칸, at: 서서 X 를 누르는 자리 칸 [fx, fz], kind: 'stairs' | 'door',
//   side: 문이 난 벽 (0 앞 · 1 왼쪽 · 2 뒤 · 3 오른쪽), dir: 그쪽으로 방향키를 밀면 건너간다 (세상 x, z) }]
export function passageCells(v) {
  const fl = v.floor ?? 0;
  if (!hasFloor(v, fl)) return [];
  const [W, D] = roomSize(v);
  const out = [];
  const m = D / 2;
  // 계단: at = 건너가는 자리 (1층은 계단 맨 위 · 2층은 층계참 구멍 쪽), land = 건너편에서 이리로 올 때 서는 자리 (1층은 계단 위쪽 몇 단 아래 · 2층은 층계참 오른쪽)
  // cells: 비워 둘 자리 (1층은 계단 아래 앞 한 줄 · 2층은 층계참 오른쪽 2 × 2)
  // zone: 이 네모(칸 가장자리 [fx0, fz0, fx1, fz1]) 안이면 건너간다 · 1층은 계단 맨 위 줄에서 위로 밀 때, 2층은 층계참 어디서든 걸어 들어가면 (anyDir)
  const mid = (STAIR_CELLS - 1) / 2, cols = [...Array(STAIR_CELLS).keys()];
  if (fl === 0 && (v.lv ?? 0) >= UP_LV) out.push({ to: 1, kind: 'stairs', cells: cols.map((x) => [x, D - 5]), wall: [], at: [mid, D - 1.6], land: [mid, D - 2.7], zone: [0, D - 1.1, STAIR_CELLS, D], dir: [0, -1] });
  if (fl === 1 && (v.lv ?? 0) >= UP_LV) out.push({ to: 0, kind: 'stairs', cells: [[STAIR_CELLS, D - 1], [STAIR_CELLS, D - 2], [STAIR_CELLS + 1, D - 1], [STAIR_CELLS + 1, D - 2]], wall: [], at: [mid, D - 1.6], land: [STAIR_CELLS + 0.5, D - 1.6], zone: [0, D - 2, STAIR_CELLS, D], dir: [-1, 0], anyDir: true });
  // 벽 문 (폭 1m, 벽 가운데): 벽에 붙은 두 줄을 비워 두고, 벽에서 50cm 안쪽에 서서 X (또는 벽 쪽으로 방향키)
  const door = (to, side) => {
    if (side === 1 || side === 3) {
      const [x, x2] = side === 1 ? [0, 1] : [W - 1, W - 2];
      out.push({ to, kind: 'door', side, cells: [[x, m - 1], [x, m], [x2, m - 1], [x2, m]], wall: [[x, m - 1], [x, m]], at: [(x + x2) / 2, m - 0.5], dir: [side === 1 ? -1 : 1, 0] });
    } else {
      const c = W / 2;
      const [z, z2] = side === 2 ? [D - 1, D - 2] : [0, 1];
      out.push({ to, kind: 'door', side, cells: [[c - 1, z], [c, z], [c - 1, z2], [c, z2]], wall: [[c - 1, z], [c, z]], at: [c - 0.5, (z + z2) / 2], dir: [0, side === 2 ? -1 : 1] });
    }
  };
  if (fl === 0 && hasFloor(v, 2)) door(2, 1); // 거실 왼쪽 벽 → 왼쪽 방
  if (fl === 0 && hasFloor(v, 3)) door(3, 3); // 거실 오른쪽 벽 → 오른쪽 방
  if (fl === 0 && hasFloor(v, 4)) door(4, 2); // 거실 정면(뒤 벽) → 안방
  if (fl === 2) door(0, 3); // 왼쪽 방은 오른쪽 벽 문으로 거실에
  if (fl === 3) door(0, 1);
  if (fl === 4) door(0, 0); // 안방은 앞 벽 문으로 거실에
  return out;
}
export const passageDoorCells = (v) => passageCells(v).flatMap((p) => p.wall); // 문이 난 벽 칸 (벽 가구 못 걸게)
const keepCells = (v) => [...stairCells(v), ...passageCells(v).flatMap((p) => p.cells)];
// 그 방에서 오가는 길 (세상 좌표): [{ to, kind, at: [x, z], name: 'X 뒤 글자' }]
const GO_NAME = (from, to) => (to === 1 ? '2층으로' : from === 1 ? '1층으로' : to === 2 ? '왼쪽 방으로' : to === 3 ? '오른쪽 방으로' : to === 4 ? '안방으로' : '거실로');
// reach: at 에서 이만큼 안이면 X · 방향키로 건너간다 (계단은 맨 위에 다 올라와서만)
export const passages = (lot, h, fl) => { const v = floorHome(h, fl); return passageCells(v).map((p) => {
  const zone = p.zone && (([ax, az], [bx, bz]) => [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)])(furnWorld(lot, v, p.zone[0] - 0.5, p.zone[1] - 0.5), furnWorld(lot, v, p.zone[2] - 0.5, p.zone[3] - 0.5));
  return { to: p.to, kind: p.kind, side: p.side, dir: p.dir, anyDir: !!p.anyDir, at: furnWorld(lot, v, ...p.at), land: furnWorld(lot, v, ...(p.land ?? p.at)), zone, reach: 0.9, name: GO_NAME(fl, p.to) };
}); };
// (x, z) 가 그 길을 건너가는 자리인가 (계단은 zone 네모 · 문은 at 에서 reach 안)
export const atPassage = (q, x, z) => (q.zone ? x >= q.zone[0] && x <= q.zone[2] && z >= q.zone[1] && z <= q.zone[3] : Math.hypot(q.at[0] - x, q.at[1] - z) < q.reach);
// 그 방 계단 앞 자리 (세상 좌표) · 없으면 null
export const stairsAt = (lot, h, fl) => passages(lot, h, fl).find((p) => p.kind === 'stairs')?.at ?? null;
// 가구 칸 (0,0) = 앞(문 쪽) 왼쪽. 가구 칸 → 세상 좌표 (칸 가운데)
export function furnWorld(lot, h, fx, fz) {
  const [ox, oz] = originOf(lot, h);
  const [W, D] = roomSize(h);
  return [ox + (fx + 0.5 - W / 2) * FC, oz + (D / 2 - fz - 0.5) * FC];
}
// 문은 1층 앞 벽 가운데 (폭 1m = 가구 칸 둘). 그 안쪽 한 줄은 늘 비워 둔다 (2층은 문이 없다)
export const roomDoorCells = (h) => { if (h.floor) return []; const [W] = roomSize(h); return [[W / 2 - 1, 0], [W / 2, 0]]; };
// 집 안 문 앞 자리 (앞 벽에서 0.4m: 문 앞 한 줄 안)
export const roomDoorIn = (lot, h) => { const [ox, oz] = roomOrigin(lot); return [ox, oz + (roomSize(h)[1] / 2) * FC - 0.4]; };
// 집 안에서 막힌 곳: 네 벽 · 바닥에 놓인 가구 (방석처럼 납작한 것 빼고)
// 가구는 몸 가운데 둘레 FURN_PAD 만 본다: 문 앞 한 줄(50cm)은 늘 비어 있으니 집 안 문 앞 자리가 막히지 않는다
const FURN_PAD = 0.08;
export function roomBlocked(lot, home, x, z, r = 0.3) {
  const fl = roomFloorAt(lot, x, z);
  if (!hasFloor(home, fl)) return true; // 그 방이 아직 없다
  const h = floorHome(home, fl);
  const [ox, oz] = originOf(lot, h);
  const [W, D] = roomSize(h);
  if (Math.abs(x - ox) > (W / 2) * FC - r - 0.1 || Math.abs(z - oz) > (D / 2) * FC - r - 0.1) return true;
  const stairs = stairSolid(h);
  if (fl === 0 && stairCells(h).length) { // 1층 계단 오른쪽 난간: 옆에서 계단으로 넘어 들어가지 못한다 (앞 아래에서만 오른다)
    const { left, back } = stairBox(lot, h);
    if (Math.abs(x - (left + STAIR_W)) < 0.2 && z > back && z < back + 1.9) return true;
  }
  if (!h.furn.length && !stairs.length) return false;
  const solid = new Set([...h.furn.filter(([id]) => !furnDef(id).wall && !furnDef(id).flat).flatMap(furnCells), ...stairs].map(String));
  const cell = (px, pz) => `${Math.floor((px - ox) / FC + W / 2)},${Math.floor(D / 2 - (pz - oz) / FC)}`;
  return [[0, 0], [FURN_PAD, 0], [-FURN_PAD, 0], [0, FURN_PAD], [0, -FURN_PAD]].some(([dx, dz]) => solid.has(cell(x + dx, z + dz)));
}
// 문마다 드나드는 자리: { out: 바깥 문 앞 [x, z], in: 집 안 문 앞 [x, z] (문이 여럿이어도 집 안 문은 하나) }
export function doors(lot, h) {
  const out = [];
  if (!h.at) return out;
  for (const [id, x, z, s] of h.parts) {
    if (kindOf(id) !== 'door') continue;
    const outC = sides(x, z, s).find(([a, b]) => !floorAt(h, a, b));
    const [ex, ez] = edgeAt(h.at, x, z, s);
    const [ox, oz] = cellAt(h.at, ...outC);
    out.push({ out: [ex + (ox - ex) * 1.4, ez + (oz - ez) * 1.4], in: roomDoorIn(lot, h) });
  }
  return out;
}

// ── 집 단계 ── 0 텐트 → 1 일반 집 → 2~5. 마을회관 창구에서 먼저 넓히고(그 단계의 대출금이 빚이 됨) 나중에 갚는다. 빚을 다 갚아야 다음 넓히기
// Lv6 2층집 (계단 · 2층 방) · Lv7 큰 2층집 (2층이 1층만큼). 방은 가구 공방의 칸막이로 나눈다
// Lv8 곁방 집 (거실 왼쪽 문으로 왼쪽 방) · Lv9 저택 (오른쪽 방도, 왼쪽 방도 넓게)
// Lv10 큰 저택 (거실 정면 문으로 안방)
export const STAGE_NAMES = ['텐트', '일반 집', '집 Lv2', '집 Lv3', '집 Lv4', '집 Lv5', '2층집', '큰 2층집', '곁방 집', '저택', '큰 저택'];
export const LOANS = [0, 5000, 12000, 30000, 60000, 120000, 240000, 400000, 600000, 900000, 1400000]; // 이 단계로 넓힐 때 지는 빚 (원) · 2026-12-18 처음보다 두 배쯤 · 2026-12-19 텐트→일반 집 2.5배, 그 위 두 배로 또 올림
export const HOUSE_NEED_LV = [0, 10, 12, 15, 18, 20, 25, 28, 30, 35, 40]; // 이 단계로 넓히려면 필요한 내 레벨 (2026-12-19: 텐트 시절을 겪도록 일반 집은 Lv10)
export const MOVE_PRICE = 500; // 이사: 집을 접어 텐트 키트로 다시 받는 값 (집 단계·가구는 그대로 따라간다)
// 넓히지 못하는 까닭 ('' = 넓힐 수 있음)
// plv: 내 레벨 (shared/world.js levelOf)
export function cannotUpHouse(h, plv) {
  if (!h.at) return '먼저 텐트를 쳐요';
  if (h.lv >= HOUSE_LV_MAX) return '집이 가장 넓어요';
  if (h.debt > 0) return `빚 ${h.debt.toLocaleString()}원을 다 갚아야 더 넓힐 수 있어요`;
  const need = HOUSE_NEED_LV[h.lv + 1];
  if (!(plv >= need)) return `${iga(`Lv ${need}`)} 되어야 ${ro(STAGE_NAMES[h.lv + 1])} 넓힐 수 있어요 (지금 Lv ${plv ?? 1})`;
  return '';
}
// 단계마다 정해진 바깥 모양: 예전 칸 규칙(cellLv)의 열린 칸에 바닥, 둘레에 벽 (Lv2 부터 창문), 앞 줄 x 2 에 문, 바닥 전체에 지붕
// Lv3 부터 통나무 지붕 · Lv4 부터 돌 주춧돌·꽃상자 · Lv5 원목 벽·고목 문. 텐트(0)는 일반 집과 같은 2 × 2 자리 (그림만 텐트, client/src/home.js)
export function stageParts(lv) {
  const L = Math.min(5, Math.max(1, lv)); // 2층집(6·7)도 바닥 모양은 Lv5 (2층은 그림만, client/src/home.js)
  const fl = [];
  for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) if (cellLv(x, z) <= L) fl.push([x, z]);
  const on = (x, z) => fl.some(([a, b]) => a === x && b === z);
  const zf = Math.min(...fl.map(([, z]) => z));
  const wall = L >= 5 ? 'logwall' : 'wall_oak';
  const win = (k) => (L >= 2 && k % 2 ? 'window_oak' : wall);
  const parts = fl.map(([x, z]) => ['floor_oak', x, z, -1]);
  for (const [x, z] of fl) {
    if (!on(x, z - 1)) parts.push([x === 2 && z === zf ? (L >= 5 ? 'olddoor' : 'door_oak') : win(x), x, z, 0]); // 앞
    if (!on(x, z + 1)) parts.push([wall, x, z + 1, 0]); // 뒤
    if (!on(x - 1, z)) parts.push([win(z), x, z, 1]); // 왼쪽
    if (!on(x + 1, z)) parts.push([win(z), x + 1, z, 1]); // 오른쪽
  }
  if (L >= 2) parts.push(['mailbox', 4, -1, -1]);
  if (L >= 4) parts.push(['flowerbox', 0, -1, -1], ['flowerbox', 5, -1, -1]);
  return { parts, roof: [L >= 3 ? 'roof_log_oak' : 'roof_grass', fl.length], trim: L >= 4 ? 'trim' : null };
}
// 레벨을 올리며 방이 사방으로 커진다: 바닥 가구는 세상 자리 그대로 (칸 번호만 민다), 벽 가구는 제 벽을 따라 나간다
// 넓히기: 단계 +1, 그 대출금이 빚, 바깥 모양도 새 단계로
// 계단 자리가 새로 생기면(2층집) 그 자리 가구는 빈 자리로 옮기고, 그래도 안 되면 h.spill (server/home.js 가 주인 가방으로)
export function upHouse(h) {
  const before = FLOORS.map((fl) => roomSize(floorHome(h, fl)));
  h.lv += 1;
  h.debt = LOANS[h.lv];
  Object.assign(h, stageParts(h.lv));
  for (const fl of FLOORS) {
    const v = floorHome(h, fl);
    const [W, D] = before[fl];
    const [W2, D2] = roomSize(v);
    const [dx, dz] = W ? [(W2 - W) / 2, (D2 - D) / 2] : [0, 0];
    for (const f of v.furn) {
      const wall = furnDef(f[0])?.wall;
      f[1] += wall && f[3] === 1 ? 0 : wall && f[3] === 3 ? 2 * dx : dx; // 왼쪽 벽은 x 0 그대로 · 오른쪽 벽은 끝까지
      f[2] += wall && f[3] === 0 ? 0 : wall && f[3] === 2 ? 2 * dz : dz; // 앞 벽은 z 0 그대로 · 뒤 벽은 끝까지
    }
    const moved = v.furn.filter((f) => { // 새 계단·문 자리 (벽 가구는 문 자리만 · 깔개는 계단만)
      const d = furnDef(f[0]), no = new Set((d?.wall ? passageDoorCells(v) : banned(v, d)).map(String));
      return furnCells(f).some((c) => no.has(String(c)));
    });
    for (const f of moved) {
      v.furn.splice(v.furn.indexOf(f), 1);
      if (!putFurnAnywhere(v, f)) (h.spill ??= []).push(f);
    }
  }
}

export const newHome = () => ({ parts: [], roof: null, trim: null, furn: [], furn2: [], furn3: [], furn4: [], furn5: [], yard: [], skin: [], box: {}, door: 0, lv: 0, at: null, kit: false, debt: 0 });

// ── 바깥 ──
const kindOf = (id) => (HOUSE_ITEMS[id]?.furn ? null : HOUSE_ITEMS[id]?.def.kind);
const floorAt = (h, x, z) => h.parts.some(([id, px, pz, s]) => s === -1 && px === x && pz === z && kindOf(id) === 'floor');
export const floors = (h) => h.parts.filter(([id, , , s]) => s === -1 && kindOf(id) === 'floor');
// 선의 양쪽 칸
const sides = (x, z, s) => (s === 0 ? [[x, z - 1], [x, z]] : [[x - 1, z], [x, z]]);
export const hasDoor = (h) => h.parts.some(([id]) => kindOf(id) === 'door');

// ── 우리 집 꾸미기 퀘스트: 텐트를 치면 열린다 (0·5 번은 2026-12-18 에 '지붕 올리기'·'마당 꾸미기' 를 바꾼 것. 받은 비트는 그대로). 단계마다 처음 한 번 경험치 (저장: hq 비트) ──
// lv: 그 단계에 쓰는 것이 열리는 가구 공방 레벨 (안내용)
const furnBase = (f) => f[0].split('_')[0];
export const HOME_QUESTS = [
  { icon: '🏠', title: '일반 집으로 넓히기', lv: 1, text: 'Lv 10이 되면 마을회관 창구에서 텐트를 일반 집으로 넓혀요', done: (h) => h.lv >= 1 },
  { icon: '🪑', title: '가구 3개 놓기', lv: 1, text: '집 안에서 X를 눌러 꾸미기를 켜고, 가구를 골라 방에 놓아요', done: (h) => h.furn.length >= 3 },
  { icon: '🗄️', title: '책상과 의자', lv: 2, text: '책상과 의자를 함께 놓아요', done: (h) => ['desk', 'chair'].every((b) => h.furn.some((f) => furnBase(f) === b)) },
  { icon: '🛏️', title: '침대 놓기', lv: 3, text: '침대를 놓아 잠자리를 만들어요', done: (h) => h.furn.some((f) => furnBase(f) === 'bed') },
  { icon: '🦴', title: '수집 가구 채우기', lv: 3, text: '화석 진열대·곤충 표본·어항에 모은 것을 넣어요', done: (h) => h.furn.some((f) => f[4] != null) },
  { icon: '🏡', title: '집 Lv3 까지 넓히기', big: true, lv: 1, text: '빚을 갚고 마을회관 창구에서 집을 Lv3 까지 넓혀요', done: (h) => h.lv >= 3 },
  { icon: '✨', title: '가구 10개로 꾸미기', lv: 2, text: '방 안에 가구를 10개 놓아요', done: (h) => h.furn.length >= 10 },
  // 2026-12-19 더함 (받은 비트는 차례대로라 뒤에만 붙인다): 빚 갚기 · 2층집 · 큰 저택
  { icon: '💰', title: '대출금 다 갚기', big: true, lv: 1, text: '마을회관 창구에서 집 빚을 모두 갚아요', done: (h) => h.lv >= 1 && !h.debt },
  { icon: '🪜', title: '2층집으로 넓히기', big: true, lv: 1, text: '집을 2층집까지 넓히고 계단을 걸어 올라 2층에 가 봐요', done: (h) => h.lv >= UP_LV },
  { icon: '🛋️', title: '2층 꾸미기', lv: 1, text: '2층에도 가구를 3개 놓아요', done: (h) => (h.furn2?.length ?? 0) >= 3 },
  { icon: '🏰', title: '큰 저택까지 넓히기', big: true, lv: 1, text: '옆방·안방이 있는 큰 저택(가장 넓은 집)까지 넓혀요', done: (h) => h.lv >= HOUSE_LV_MAX },
];
// 단계 보상: 그때 내 레벨 레벨업 경험치의 5% (big: 돈이 많이 드는 단계는 10%), 적어도 30 (2026-12-27: 모두 30 이라 Lv30 이면 0.5% 뿐이었다)
export const homeQuestXp = (i, lv) => Math.max(30, Math.round(xpNeed(lv) * (HOME_QUESTS[i].big ? 0.1 : 0.05)));
export const homeQuestOpen = (h) => !!h.at;
// 새로 마친 단계 번호들 (hq: 이미 받은 비트)
export const homeQuestsNew = (h, hq = 0) => (homeQuestOpen(h) ? HOME_QUESTS.flatMap((q, i) => (!(hq & (1 << i)) && q.done(h) ? [i] : [])) : []);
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

// ── 자리 층 (2027-01-02) ── 한 칸에 네 가지가 겹쳐 놓인다: 벽에 건 것 · 깔개(rug) · 바닥 가구 · 소품(top)
// 깔개는 깔개끼리만 안 겹치면 되고 그 위에 가구를 놓는다. 소품은 윗면이 있는 가구(table: 윗면 높이 m) 칸이면 그 위에 올라서고, 아니면 바닥에 선다
// 무엇 위에 있는지는 저장하지 않고 칸으로 안다 (standOn): 바닥에 소품이 있던 칸에 책상을 놓으면 소품이 책상 위로 올라가고, 책상을 치우면 바닥으로 내려온다
export const layerOf = (d) => (d.wall ? 'wall' : d.rug ? 'rug' : d.top ? 'top' : 'base');
// 한 번(90°) 돌리기: 가구 가운데에서 잰 칸 거리 (x 오른쪽 · z 뒤쪽)
const turn = ([x, z], n) => { let p = [x, z]; for (let i = 0; i < (n & 3); i++) p = [p[1], -p[0]]; return p; };
const midOf = (f) => { const c = furnCells(f); return [(c[0][0] + c.at(-1)[0]) / 2, (c[0][1] + c.at(-1)[1]) / 2]; };
// 가구 g 의 윗면에 그 칸(fx, fz)이 드나 (tableAt: 올릴 수 있는 칸만, 가구 가운데에서 잰 거리. 소파는 앉는 자리만)
function tableCell(g, fx, fz) {
  const d = furnDef(g[0]);
  if (!d?.table) return false;
  if (!d.tableAt) return true;
  const [mx, mz] = midOf(g);
  const [x, z] = turn([fx - mx, fz - mz], 4 - g[3]);
  return d.tableAt.some(([a, b]) => a === x && b === z);
}
const inCells = (f, fx, fz) => furnCells(f).some(([x, z]) => x === fx && z === fz);
// 소품 f 가 올라선 가구 → { on: 가구, y: 윗면 높이, x, z: 가운데로 살짝 당기는 거리 (m, 세상 쪽) } · 바닥이면 null
export function standOn(h, f) {
  if (!furnDef(f[0])?.top) return null;
  const on = h.furn.find((g) => tableCell(g, f[1], f[2]) && inCells(g, f[1], f[2]));
  if (!on) return null;
  const d = furnDef(on[0]);
  const [x, z] = turn(d.nudge ? [d.nudge[0], -d.nudge[1]] : [0, 0], on[3]);
  return { on, y: d.table, x, z: -z };
}
// 가구 g 위에 올라선 소품들
export const ridersOf = (h, g) => (furnDef(g[0])?.table ? h.furn.filter((f) => standOn(h, f)?.on === g) : []);
// 그 칸에서 집히는 것: 벽에 건 것 · 소품 · 가구 · 깔개 차례
export function furnAt(h, fx, fz) {
  const hit = h.furn.filter((f) => inCells(f, fx, fz));
  for (const k of ['wall', 'top', 'base', 'rug']) { const f = hit.find((g) => layerOf(furnDef(g[0])) === k); if (f) return f; }
  return null;
}
const sameFurn = (f, [id, a, b, rot]) => f[0] === id && f[1] === a && f[2] === b && f[3] === rot;
// 바닥에 놓는 것이 비워 둬야 하는 칸: 계단 · 문 앞. 깔개는 밟고 다니므로 계단만 피하면 된다 (현관 깔개)
const banned = (h, d) => (d.rug ? stairCells(h) : [...roomDoorCells(h), ...keepCells(h)]);

// 가구 놓기: held = 수집 가구에 넣을 물건 id (어항 → 물고기). 보관함·가방에서 가구·held 를 빼는 건 부르는 쪽이 → 못 놓는 까닭 ('' = 놓음)
export function putFurn(h, id, fx, fz, rot, held = null) {
  const d = furnDef(id);
  if (!d) return '가구가 아니에요';
  if (d.yard) return '마당 꾸밈은 집 밖 내 구역에 놓아요';
  if (d.skin) return '벽지·바닥은 놓지 않고 방에 발라요';
  if (![fx, fz, rot].every(Number.isInteger) || rot < 0 || rot > 3) return '여기에는 놓을 수 없어요. 다른 자리를 골라 봐요';
  if (h.furn.length >= FURN_MAX) return `가구는 방마다 ${FURN_MAX}개까지 놓을 수 있어요`;
  if (d.holds ? !HOLDS[d.holds][held] : held != null) return d.holds ? `${d.name}에 넣을 것을 골라요` : '넣을 수 없어요';
  const f = [id, fx, fz, rot];
  if (held != null) f.push(held);
  const cells = furnCells(f);
  const [W, D] = roomSize(h);
  if (!cells.every(([cx, cz]) => cx >= 0 && cz >= 0 && cx < W && cz < D)) return '방 안에 놓아요';
  const layer = layerOf(d);
  const over = (g) => furnCells(g).some((c) => cells.some((k) => k[0] === c[0] && k[1] === c[1]));
  if (layer === 'wall') {
    if (!onWall(h, f)) return '벽에 붙여 걸어요';
    if (d.win && rot === 0) return '창문은 앞 벽에 달 수 없어요 (앞 벽은 낮아요)';
    const door = new Set(passageDoorCells(h).map(String));
    if (cells.some((c) => door.has(String(c)))) return '문 자리에는 걸 수 없어요';
    if (h.furn.some((g) => furnDef(g[0]).wall && g[3] === rot && over(g))) return '이미 걸린 게 있어요';
  } else {
    const keep = new Set(banned(h, d).map(String));
    if (cells.some((c) => keep.has(String(c)))) return layer === 'rug' ? '계단에는 깔 수 없어요' : cells.some(([x, z]) => roomDoorCells(h).some(([a, b]) => a === x && b === z)) ? '문 앞은 비워 둬요' : '계단·문 앞은 비워 둬요';
    for (const g of h.furn) {
      const e = furnDef(g[0]), k = layerOf(e);
      if (k === 'wall' || (k === 'rug') !== (layer === 'rug') || !over(g)) continue;
      if (layer === 'rug') return '다른 깔개와 겹쳐요. 조금 옮겨 봐요';
      if (layer === 'top' && k === 'base' && tableCell(g, fx, fz)) continue; // 윗면 있는 가구 위
      if (layer === 'base' && k === 'top' && tableCell(f, g[1], g[2])) continue; // 바닥에 있던 소품이 새 가구 위로 올라간다
      return layer === 'top' && k === 'base' ? `${e.name} 위에는 올릴 수 없어요` : '다른 가구와 겹쳐요. 조금 옮겨 봐요';
    }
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
// 가구 f 를 to = [칸 x, z, 방향] 로 옮기면 놓일 것들: [옮긴 가구, 함께 간 소품 …] (되는 자리인지는 안 따진다. 끄는 동안 미리 보여 줄 때도 쓴다)
export function carried(h, f, to) {
  const g = [f[0], to[0], to[1], to[2], ...f.slice(4)];
  const [mx, mz] = midOf(f), [nx, nz] = midOf(g), n = g[3] - f[3] + 4;
  return [g, ...ridersOf(h, f).map((t) => { const [x, z] = turn([t[1] - mx, t[2] - mz], n); return [t[0], nx + x, nz + z, (t[3] + n) & 3]; })];
}
// 가구 옮기기·돌리기: from = 지금 [id, 칸 x, z, 방향] · to = [칸 x, z, 방향]. 위에 올린 소품도 함께 간다 → 까닭 ('' = 옮김, 아니면 그대로)
export function moveFurn(h, from, to) {
  const f = h.furn.find((g) => sameFurn(g, from));
  if (!f) return '옮길 가구가 없어요';
  const old = h.furn.slice(), ride = ridersOf(h, f), now = carried(h, f, to);
  h.furn.splice(0, Infinity, ...old.filter((g) => g !== f && !ride.includes(g)));
  let err = '';
  for (const [id, fx, fz, rot, held] of now) err ||= putFurn(h, id, fx, fz, rot, held ?? null);
  if (err) h.furn.splice(0, Infinity, ...old);
  return err;
}
// 가구 들기: [id, 칸 x, z, 방향] 그 가구 → { err, back: 가구와 넣어 둔 물건 }. 위에 있던 소품은 그 칸 바닥에 남는다
export function takeFurn(h, from) {
  const i = h.furn.findIndex((g) => sameFurn(g, from));
  if (i < 0) return { err: '들 가구가 없어요', back: {} };
  const [id, , , , held] = h.furn.splice(i, 1)[0];
  const back = { [id]: 1 };
  if (held != null) back[held] = 1;
  return { err: '', back };
}

// ── 가구 보관함 (2027-01-02) ── h.box { 물건 id: 개수 }: 치운 가구·마당 꾸밈·벽지·넣어 둔 수집품이 가방 대신 들어가는 곳 (칸 수 끝이 없다)
// 놓을 때는 보관함에서 먼저 꺼내고 없으면 가방에서 (server/home.js)
export const boxItem = (id) => !!HOUSE_ITEMS[id]?.furn || Object.values(HOLDS).some((o) => !!o[id]);
export const boxPut = (h, id, n = 1) => { h.box ??= {}; h.box[id] = Math.min(999, (h.box[id] ?? 0) + n); };
// 보관함에서 꺼내기 → 꺼낸 개수
export function boxTake(h, id, n = 1) {
  const k = Math.min(n, h.box?.[id] ?? 0);
  if (k > 0 && (h.box[id] -= k) <= 0) delete h.box[id];
  return k;
}

// ── 벽지·바닥 (방마다): h.skin[방 번호] = [벽지 id | null, 바닥 id | null] ──
const SKIN_AT = { wall: 0, floor: 1 };
export const skinDef = (id) => (HOUSE_ITEMS[id]?.def.skin ? HOUSE_ITEMS[id].def : null);
// 그 방에 바른 것: { wall: id | null, floor: id | null }
export const skinOf = (h, fl = 0) => { const s = h.skin?.[fl] ?? []; return { wall: s[0] ?? null, floor: s[1] ?? null }; };
// 바르기 → { err, use, back }: 같은 자리에 바른 전 것은 보관함으로
export function putSkin(h, fl, id) {
  const d = skinDef(id);
  if (!d) return { err: '벽지·바닥이 아니에요', back: {} };
  if (!FLOORS.includes(fl) || !hasFloor(h, fl)) return { err: '그 방이 없어요', back: {} };
  if (!h.lv) return { err: '텐트에는 못 발라요. 일반 집으로 넓히면 발라요', back: {} };
  const i = SKIN_AT[d.skin];
  const s = (h.skin ??= [])[fl] ?? (h.skin[fl] = [null, null]);
  if (s[i] === id) return { err: '벌써 발라 둔 거예요', back: {} };
  const back = s[i] ? { [s[i]]: 1 } : {};
  s[i] = id;
  return { err: '', use: { [id]: 1 }, back };
}
// 떼기 (kind: 'wall' | 'floor') → { err, back }
export function takeSkin(h, fl, kind) {
  const i = SKIN_AT[kind];
  const id = h.skin?.[fl]?.[i];
  if (i == null || !id) return { err: '뗄 것이 없어요', back: {} };
  h.skin[fl][i] = null;
  return { err: '', back: { [id]: 1 } };
}

// 저장해 둔 집을 다시 검사해서 되돌림: 규칙에 맞게 다시 쌓아 보고 안 맞는 것은 버린다 (모르는 값·고친 저장 파일)
// lot: 이 집 번호 (예전 저장의 집을 그 집 터 자리에 옮겨 세울 때)
// 예전에 집을 한 Lv 넓힐 때 낸 재료 (→ Lv2 … → Lv5, 2026-12-18 전 HOUSE_UP): 해체할 때 돌려준다
const OLD_HOUSE_UP = [{ wood: 20, stone: 10 }, { wood: 40, stone: 20, branch: 20 }, { wood: 60, hardwood: 10, stone: 30, fluff: 10 }, { wood: 80, hardwood: 20, oldwood: 2, stone: 40, flower: 20 }];
const OLD_HOUSE_UP_PRICE = [30, 60, 100, 150]; // 그때 낸 돈(원)
const OLD_UP_ITEMS = new Set(OLD_HOUSE_UP.flatMap((c) => Object.keys(c).map((m) => matItem(m)))); // 돌려줄 수 있는 물건 (fluff 처럼 MATS 에 없는 것도)
const count = (o, id, n = 1) => { o[id] = Math.min(999, (o[id] ?? 0) + n); };
export function cleanHome(raw, lot = 0) {
  const h = newHome();
  if (!raw || typeof raw !== 'object') return h;
  const lvOk = (n) => Number.isInteger(n) && n >= 0 && n <= HOUSE_LV_MAX;
  const refund = {};
  let refundC = Number.isInteger(raw.refundC) && raw.refundC > 0 ? Math.min(raw.refundC, 1e6) : 0; // 돌려줄 돈(원)
  if (raw.refund && typeof raw.refund === 'object') for (const [id, n] of Object.entries(raw.refund)) if ((HOUSE_ITEMS[id] || isMatItem(id) || OLD_UP_ITEMS.has(id)) && Number.isInteger(n) && n > 0) count(refund, id, n);
  if ('at' in raw) {
    h.lv = lvOk(raw.lv) ? raw.lv : 0;
    const at = Array.isArray(raw.at) ? raw.at : null;
    if (at && !spotWhy(at[0], at[1], at[2])) h.at = [at[0], at[1], at[2]];
    h.kit = !h.at && (!!raw.kit || !!at); // 자리가 망가졌으면 키트로 돌려준다
    h.debt = Number.isInteger(raw.debt) && raw.debt > 0 ? Math.min(raw.debt, LOANS[HOUSE_LV_MAX]) : 0;
  } else {
    // 예전 저장 (2026-12-18 전: 출석 번호 집 터에 부품을 끼워 지었다): 집은 해체한다 (2026-12-19). 텐트 키트부터 새로 (창구에서 받기)
    // 지을 때 든 재료·돈을 refund · refundC 로 주인에게 돌려준다 (server/home.js): 끼웠던 부품·지붕 조각·주춧돌을 만든 재료와 값 + 집을 넓힐 때 낸 재료와 값
    // shortcut: 만든 값은 상점이 선 뒤 값으로 친다 (그 전에 만들어 돈을 안 냈어도 돌려준다 — 언제 만들었는지 저장에 없다)
    const mats = (cost, n = 1) => { for (const [m, k] of Object.entries(cost ?? {})) count(refund, matItem(m), k * n); };
    const made = (id, n = 1) => { mats(craftCost(id), n); refundC += craftPrice(id, 1) * n; };
    const parts = Array.isArray(raw.parts) ? raw.parts.filter((p) => Array.isArray(p) && kindOf(p[0])).slice(0, 200) : [];
    for (const [id] of parts) made(id);
    if (Array.isArray(raw.roof) && kindOf(raw.roof[0]) === 'roof' && Number.isInteger(raw.roof[1]) && raw.roof[1] > 0) made(raw.roof[0], Math.min(COLS * ROWS, raw.roof[1]));
    if (kindOf(raw.trim) === 'trim') made(raw.trim);
    if (parts.some(([id]) => kindOf(id) === 'door')) for (let i = 1; i < Math.min(lvOk(raw.lv) ? raw.lv : 1, 1 + OLD_HOUSE_UP.length); i++) { mats(OLD_HOUSE_UP[i - 1]); refundC += OLD_HOUSE_UP_PRICE[i - 1]; } // Lv1 → 그 Lv 까지 넓힌 재료와 값
  }
  if (Object.keys(refund).length) h.refund = refund;
  if (refundC) h.refundC = refundC;
  if (h.at) Object.assign(h, stageParts(h.lv));
  // 자리에 안 맞는 가구 (예전 저장 · 방 크기가 바뀐 단계): 빈 자리로 옮기고, 그래도 안 되면 spill 에 두어 주인 가방으로 돌려준다 (server/home.js)
  const spill = Array.isArray(raw.spill) ? raw.spill.filter((f) => Array.isArray(f) && furnDef(f[0])) : [];
  for (const f of Array.isArray(raw.furn) ? raw.furn.slice(0, FURN_MAX) : []) {
    if (!Array.isArray(f) || !furnDef(f[0]) || putFurn(h, f[0], f[1], f[2], f[3], f[4] ?? null) === '') continue;
    if (!putFurnAnywhere(h, f)) spill.push(f);
  }
  for (const fl of FLOORS.slice(1)) {
    const v = floorHome(h, fl);
    for (const f of Array.isArray(raw[FURN_KEY[fl]]) ? raw[FURN_KEY[fl]].slice(0, FURN_MAX) : []) {
      if (!Array.isArray(f) || !furnDef(f[0])) continue;
      if (!hasFloor(h, fl) || putFurn(v, f[0], f[1], f[2], f[3], f[4] ?? null) !== '') spill.push(f); // 그 방이 없거나 자리가 안 맞으면 가방으로
    }
  }
  // 마당 꾸밈: 세운 집이면 그 구역에 다시 놓아 보고 (안 맞으면 spill), 접어 둔 집이면 모양만 검사해 그대로 둔다
  for (const f of Array.isArray(raw.yard) ? raw.yard.slice(0, YARD_MAX) : []) {
    if (!Array.isArray(f) || !yardDef(f[0]) || ![f[1], f[2], f[3]].every(Number.isInteger)) continue;
    if (!h.at) h.yard.push([f[0], f[1], f[2], f[3]]);
    else if (putYard(h, f[0], f[1], f[2], f[3]) !== '') spill.push([f[0]]);
  }
  if (Array.isArray(raw.skin)) FLOORS.forEach((fl) => {
    const s = raw.skin[fl];
    if (!Array.isArray(s)) return;
    const ok = (id, k) => (skinDef(id)?.skin === k ? id : null);
    const [w, f] = [ok(s[0], 'wall'), ok(s[1], 'floor')];
    if (!w && !f) return;
    if (hasFloor(h, fl)) h.skin[fl] = [w, f];
    else for (const id of [w, f]) if (id) spill.push([id]); // 그 방이 없으면 가방으로
  });
  if (spill.length) h.spill = spill.slice(0, FURN_MAX * FLOORS.length + YARD_MAX);
  if (raw.box && typeof raw.box === 'object') for (const [id, n] of Object.entries(raw.box)) if (boxItem(id) && Number.isInteger(n) && n > 0) boxPut(h, id, Math.min(n, 999));
  h.door = [0, 1, 2].includes(raw.door) ? raw.door : 0;
  return h;
}

console.assert(PARTS.concat(FURNITURE).every((d) => Object.keys(d.cost).every((m) => m === 'tree' || MATS[m])), 'house: 모르는 재료');
