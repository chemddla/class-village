// 마을 창고: 반 모두가 함께 쓰는 공용 창고. 마을회관 앞 꾸미기 작업대에서 재료·돈을 내 개설하고 레벨을 올리면, 광장에 창고 상자가 생긴다.
// 아무나 내 가방의 물건을 넣고, 아무나 꺼내 간다. 칸: 물건 한 종류가 한 칸 (가방과 같은 규칙), 레벨마다 칸이 는다.
// 돈(C)도 맡긴다: 칸을 쓰지 않고 따로 쌓인다 (MONEY_MAX 까지)
// 마을 저장: v.store = { lv: 0~, items: { [물건 id]: 개수 }, c: 맡긴 돈 } (공유 창고: 반 친구 모두)
// 개인 창고: 같은 상자 안 나만 쓰는 칸. 학생 저장 ms = { items, c } (레벨은 마을 창고 레벨을 따른다)
import { MATS, countMat } from './ages.js';
import { OLD_WOOD } from './world.js';
import { lvGa, MONEY_MAX, LACK } from './shop.js';

export { STORE } from './world.js'; // 광장 상자 자리 (ages.js 의 부딪히기도 쓴다)
export const STORE_MAX = 999; // 한 칸에 넣을 수 있는 가장 많은 개수
// 레벨마다: slots 공유 창고 칸 수 · mine 개인 창고 칸 수 · cost 재료 묶음(MATS) → 개수 · price 돈 (상점 Lv1 뒤부터). 마을회관 레벨까지만 올린다
export const STORE_LV = [
  { slots: 40, mine: 20, price: 50, cost: { wood: 20, graystone: 10 } },
  { slots: 50, mine: 30, price: 100, cost: { pine: 20, oak: 10, darkstone: 8 } },
  { slots: 60, mine: 40, price: 200, cost: { oak: 25, redstone: 12, hardwood: 3 } },
  { slots: 70, mine: 50, price: 300, cost: { peachwood: 25, graystone: 20, spring: 5 } },
  { slots: 80, mine: 60, price: 500, cost: { hardwood: 10, darkstone: 20, shinystone: 1 } },
];
export const storeSlots = (lv, mine = false) => STORE_LV[Math.min(lv, STORE_LV.length) - 1]?.[mine ? 'mine' : 'slots'] ?? 0;
export const storePrice = (lv, shop = 0) => (shop >= 1 ? STORE_LV[lv - 1]?.price ?? 0 : 0); // lv: 올릴 레벨

// 저장된 창고를 다시 검사
export function cleanStore(s) {
  const lv = Math.max(0, Math.min(STORE_LV.length, Math.floor(Number(s?.lv)) || 0));
  const items = {};
  for (const [id0, n] of Object.entries(s?.items ?? {})) {
    const id = OLD_WOOD[id0] ?? id0; // 예전 나무 종류별 원목·고목은 합친 것으로
    const k = Math.min(STORE_MAX, Math.floor(Number(n)) || 0);
    if (k > 0 && id.length <= 40) items[id] = Math.min(STORE_MAX, (items[id] ?? 0) + k);
  }
  return { lv, items, c: Math.max(0, Math.min(MONEY_MAX, Math.floor(Number(s?.c)) || 0)) };
}

// 개설하거나 다음 레벨로 올릴 수 없는 까닭 ('' = 할 수 있음)
export function cannotStoreUp(store, { bag, hall = 0, shop = 0, money = 0 }) {
  const next = (store?.lv ?? 0) + 1;
  const k = STORE_LV[next - 1];
  if (!k) return '마을 창고를 끝까지 올렸어요';
  if (next > hall) return `마을회관이 ${lvGa(next)} 되면 ${next === 1 ? '열' : '올릴'} 수 있어요`;
  if (Object.entries(k.cost).some(([m, n]) => countMat(bag, m) < n)) return LACK;
  if (money < storePrice(next, shop)) return `돈이 모자라요. ${storePrice(next, shop)} C가 있어야 해요`;
  return '';
}

// 창고(box = { items })에 더 넣을 수 있는 개수: 처음 넣는 종류인데 칸(slots)이 다 찼으면 0
export function storeRoom(box, slots, id) {
  const have = Object.hasOwn(box.items, id) ? box.items[id] : 0;
  if (have <= 0 && Object.keys(box.items).length >= slots) return 0;
  return Math.max(0, STORE_MAX - have);
}
