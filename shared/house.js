// 우리 집 짓기 · 방꾸미기 규칙 (docs/우리집_짓기_설계.md). 서버 검사와 화면 미리보기가 같은 함수를 쓴다
// 집 = 가구 공방에서 만든 부품을 내 집 터의 1m 칸에 끼워 맞춘 것. 집 안은 바닥 모양 그대로의 방 (바깥 1칸 = 안 2m = 가구 칸 4 × 4)
//
// 좌표 (집 터 기준, 길에서 집을 바라본 쪽): x 0~5 왼쪽 → 오른쪽 · z 0~3 앞(마당 쪽) → 뒤. 마당 칸은 z -2 · -1
// 칸 가장자리 [x, z, 선]: 선 0 = 칸 (x, z) 의 앞 선 ((x, z-1) 과 (x, z) 사이) · 선 1 = 왼쪽 선 ((x-1, z) 와 (x, z) 사이)
//   → 뒤 선은 (x, z+1) 의 앞 선, 오른쪽 선은 (x+1, z) 의 왼쪽 선으로 적는다 (한 선은 한 가지로만)
// home = {
//   parts: [[물건 id, x, z, 선], ...]  바닥·마당 장식은 선 -1
//   roof: [물건 id, 쓴 조각 수] | null    trim: 물건 id | null (돌 주춧돌 테두리)
//   furn: [[물건 id, 가구 칸 x, 가구 칸 z, 방향 0~3, 넣은 물건 id?], ...]   door: 0 열림 · 1 주인이 집에 있을 때만 · 2 닫힘
// }
import { WOOD_BY_ID, FOSSIL_BY_ID, BUG_BY_ID, FISH_BY_ID, HOUSE_LOTS, HOUSE_LOT, ROOMS_Z } from './world.js';
import { MATS, countMat } from './ages.js';
import { lvGa } from './shop.js'; // shop.js 도 이 파일을 부르지만 둘 다 함수 안에서만 써서 괜찮다

export const COLS = 6;
export const ROWS = 4;
export const YARD = 2; // 마당 줄 수 (z -2, -1)
export const CELL = 4; // 바깥 칸 하나 = 가구 칸 4 × 4 (집 안 50cm 칸)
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
  if (!it) return '만들 수 없는 물건이에요';
  if (it.def.lv > lv) return `가구 공방이 ${lvGa(it.def.lv)} 되면 만들 수 있어요`;
  if (have + n > bagMax) return '가방이 꽉 찼어요. 가방을 조금 비워 봐요';
  const lack = Object.entries(craftCost(id)).filter(([m, k]) => countMat(bag, m) < k * n).map(([m, k]) => `${MATS[m].name} ${k * n - countMat(bag, m)}`);
  if (lack.length) return `재료가 모자라요. ${lack.join(' · ')} 더 모아 봐요`;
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

// ── 집 안 ── 섬 북쪽 바다 너머에 집 터 번호마다 방 하나 (6 × 5, 20m 간격). 바깥 1m 칸 = 집 안 2m 칸, 앞(문 쪽)이 +z
// 같은 방 안의 친구만 보인다 (서버 updateViews 의 mapKey)
const ROOM_GAP = 20;
export const inRooms = (x, z) => z < ROOMS_Z;
export const roomOrigin = (lot) => [(((lot - 1) % 6) - 2.5) * ROOM_GAP, -200 - Math.floor((lot - 1) / 6) * ROOM_GAP];
// 이 자리가 몇 번 집 안인지 (0 = 집 안이 아님)
export function roomAt(x, z) {
  if (!inRooms(x, z)) return 0;
  const col = Math.round(x / ROOM_GAP + 2.5);
  const row = Math.round((-200 - z) / ROOM_GAP);
  return col >= 0 && col < 6 && row >= 0 && row < 5 ? row * 6 + col + 1 : 0;
}
// 어느 맵인지: 'f' 들판 · 'r번호' 집 안 · 'v' 마을 (보이는 친구·순간이동 판단)
export const mapKey = (x, z, inField) => (inField ? 'f' : roomAt(x, z) ? `r${roomAt(x, z)}` : 'v');
export const roomCell = (lot, x, z) => { const [ox, oz] = roomOrigin(lot); return [ox + (x - COLS / 2 + 0.5) * 2, oz - (z - ROWS / 2 + 0.5) * 2]; };
export function roomEdge(lot, x, z, s) {
  const [cx, cz] = roomCell(lot, x, z);
  return s === 0 ? [cx, cz + 1] : [cx - 1, cz];
}
// 집 안에서 막힌 곳: 바닥 밖 · 벽·창문·문 (문으로는 F 로 나간다) · 바닥에 놓인 가구 (방석처럼 납작한 것 빼고)
// 가구는 몸 가운데 둘레 FURN_PAD 만 본다: 문 앞 한 줄(50cm)은 늘 비어 있으니 집 안 문 앞 자리(벽에서 0.4m)가 막히지 않는다
const FURN_PAD = 0.08;
export function roomBlocked(lot, h, x, z, r = 0.3) {
  const [ox, oz] = roomOrigin(lot);
  const on = (px, pz) => floorAt(h, Math.floor((px - ox) / 2 + COLS / 2), Math.floor((oz - pz) / 2 + ROWS / 2));
  if (![[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dz]) => on(x + dx, z + dz))) return true;
  for (const [id, ex, ez, s] of h.parts) {
    if (!EDGE_KINDS.has(kindOf(id))) continue;
    const [wx, wz] = roomEdge(lot, ex, ez, s);
    const [a, b] = s === 0 ? [x - wx, z - wz] : [z - wz, x - wx]; // a: 벽을 따라 · b: 벽에서 떨어진 거리
    if (Math.abs(a) < 1 + r && Math.abs(b) < r + 0.1) return true;
  }
  if (!h.furn.length) return false;
  const solid = new Set(h.furn.filter(([id]) => !furnDef(id).wall && !furnDef(id).flat).flatMap(furnCells).map(String));
  const cell = (px, pz) => `${Math.floor(((px - ox) / 2 + COLS / 2) * CELL)},${Math.floor(((oz - pz) / 2 + ROWS / 2) * CELL)}`;
  return [[0, 0], [FURN_PAD, 0], [-FURN_PAD, 0], [0, FURN_PAD], [0, -FURN_PAD]].some(([dx, dz]) => solid.has(cell(x + dx, z + dz)));
}
// 문마다 드나드는 자리: { out: 바깥 문 앞 [x, z], in: 집 안 문 앞 [x, z] }
export function doors(lot, h) {
  const out = [];
  for (const [id, x, z, s] of h.parts) {
    if (kindOf(id) !== 'door') continue;
    const [inC, outC] = sides(x, z, s).sort(([a, b]) => (floorAt(h, a, b) ? -1 : 1));
    const [ex, ez] = edgeAt(lot, x, z, s);
    const [ox, oz] = cellAt(lot, ...outC);
    const [rx, rz] = roomEdge(lot, x, z, s);
    const [ix, iz] = roomCell(lot, ...inC);
    out.push({ out: [ex + (ox - ex) * 1.4, ez + (oz - ez) * 1.4], in: [rx + (ix - rx) * 0.4, rz + (iz - rz) * 0.4] }); // 집 안 문 앞: 벽에서 0.4m (문 앞 한 줄 안)
  }
  return out;
}

export const newHome = () => ({ parts: [], roof: null, trim: null, furn: [], door: 0 });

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
    if (kind === 'door' && furnInDoorway(h, x, z, s)) return no('문 앞 가구를 먼저 치워요');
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
    if (h.furn.some((f) => furnCells(f).some(([fx, fz]) => Math.floor(fx / CELL) === x && Math.floor(fz / CELL) === z))) return { err: '집 안 가구를 먼저 치워요', back: {} };
    if (!joined(floors(h).filter(([, px, pz]) => px !== x || pz !== z).map(([, px, pz]) => [px, pz]))) return { err: '떼면 집이 둘로 나뉘어요', back: {} };
  }
  if (EDGE_KINDS.has(kind) && h.furn.some((f) => wallOf(f)?.join() === [x, z, s].join())) return { err: '벽에 건 가구를 먼저 떼어요', back: {} };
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

// ── 집 안 (가구 칸: x 0 ~ COLS*CELL-1, z 0 ~ ROWS*CELL-1) ──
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
// 벽에 거는 가구가 걸린 선 [x, z, 선] (방향 0 앞 · 1 왼쪽 · 2 뒤 · 3 오른쪽 벽). 칸마다 같은 선이어야 한다
function wallOf(f) {
  if (!furnDef(f[0])?.wall) return null;
  const rot = f[3];
  const edges = furnCells(f).map(([fx, fz]) => {
    const bx = Math.floor(fx / CELL);
    const bz = Math.floor(fz / CELL);
    if (rot === 0 && fz % CELL === 0) return [bx, bz, 0];
    if (rot === 1 && fx % CELL === 0) return [bx, bz, 1];
    if (rot === 2 && fz % CELL === CELL - 1) return [bx, bz + 1, 0];
    if (rot === 3 && fx % CELL === CELL - 1) return [bx + 1, bz, 1];
    return null;
  });
  return edges.every((e) => e && e.join() === edges[0].join()) ? edges[0] : null;
}
// 문 안쪽 바로 앞 한 줄 (가구 칸 4개)
function doorway(h, x, z, s) {
  const [a, b] = sides(x, z, s).find(([cx, cz]) => floorAt(h, cx, cz)) ?? [];
  if (a === undefined) return [];
  const out = [];
  for (let k = 0; k < CELL; k++) {
    if (s === 0) out.push([a * CELL + k, b === z ? b * CELL : b * CELL + CELL - 1]);
    else out.push([a === x ? a * CELL : a * CELL + CELL - 1, b * CELL + k]);
  }
  return out;
}
const furnInDoorway = (h, x, z, s) => {
  const door = new Set(doorway(h, x, z, s).map(String));
  return h.furn.some((f) => !furnDef(f[0])?.wall && furnCells(f).some((c) => door.has(String(c))));
};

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
  if (!cells.every(([cx, cz]) => floorAt(h, Math.floor(cx / CELL), Math.floor(cz / CELL)) && cx >= 0 && cz >= 0)) return '방 바닥 위에 놓아요';
  if (d.wall) {
    const e = wallOf(f);
    const i = e ? partAt(h, ...e) : -1;
    if (i < 0 || kindOf(h.parts[i][0]) !== 'wall') return '벽에 걸어요. 창문과 문에는 걸 수 없어요';
    if (h.furn.some((g) => furnDef(g[0]).wall && g[3] === rot && furnCells(g).some((c) => cells.some((k) => k.join() === c.join())))) return '이미 걸린 게 있어요';
  } else {
    const used = new Set(h.furn.filter((g) => !furnDef(g[0]).wall).flatMap(furnCells).map(String));
    if (cells.some((c) => used.has(String(c)))) return '다른 가구와 겹쳐요. 조금 옮겨 봐요';
    const door = new Set(h.parts.filter(([pid]) => kindOf(pid) === 'door').flatMap(([, x, z, s]) => doorway(h, x, z, s)).map(String));
    if (cells.some((c) => door.has(String(c)))) return '문 앞은 비워 둬요';
  }
  h.furn.push(f);
  return '';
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
  for (const f of Array.isArray(raw.furn) ? raw.furn.slice(0, FURN_MAX) : []) if (Array.isArray(f)) putFurn(h, f[0], f[1], f[2], f[3], f[4] ?? null);
  h.door = [0, 1, 2].includes(raw.door) ? raw.door : 0;
  return h;
}

console.assert(PARTS.concat(FURNITURE).every((d) => Object.keys(d.cost).every((m) => m === 'tree' || MATS[m])), 'house: 모르는 재료');
