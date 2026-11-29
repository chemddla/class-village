// 상점과 돈 (서버·화면 같이 씀): 상점 터의 상인에게 가방의 물건을 팔아 C(돈)를 받고, C로 생활 도구·무기·꽃씨를 산다.
// 처음 들어온 학생은 아무 장비도 없이 시작한다 → 맨손으로 과일나무를 흔들고 꽃을 꺾어 상인에게 팔고, 그 돈으로 나무 도끼부터 산다 (튜토리얼)
import {
  TOOLS, FISH_BY_ID, BUG_BY_ID, WOOD_BY_ID, STONE_BY_ID, FOSSIL_BY_ID, FLOWER_BY_ID, SEED_BY_ID, SEEDS, FRUIT_NAMES, MERCHANT,
} from './world.js';

export { MERCHANT };
export const MONEY = 'C'; // 돈의 단위
export const MONEY_MAX = 9_999_999;
export const SHOP_REACH = 2.6; // 상인과 이만큼(m) 안이면 F로 상점 창을 연다
export const FRUIT_PRICE = 15; // 과일 하나 파는 값
export const FLOWER_PRICE = 10; // 꺾은 꽃 하나 파는 값

// 파는 값: 물건 id → C (팔 수 없는 것은 0). 꽃씨는 산 값의 반
export function sellPrice(id) {
  const it = FISH_BY_ID[id] ?? BUG_BY_ID[id] ?? WOOD_BY_ID[id] ?? STONE_BY_ID[id] ?? FOSSIL_BY_ID[id];
  if (it?.price) return it.price;
  if (FRUIT_NAMES[id]) return FRUIT_PRICE;
  if (FLOWER_BY_ID[id]) return FLOWER_PRICE;
  if (SEED_BY_ID[id]) return Math.floor(SEED_BY_ID[id].price / 2);
  return 0;
}
// 가방 물건 이름
export const itemName = (id) => FISH_BY_ID[id]?.name ?? BUG_BY_ID[id]?.name ?? WOOD_BY_ID[id]?.name ?? STONE_BY_ID[id]?.name
  ?? FOSSIL_BY_ID[id]?.name ?? FLOWER_BY_ID[id]?.name ?? SEED_BY_ID[id]?.name ?? FRUIT_NAMES[id] ?? id;

// 사는 것: 도구(tool, 하나만 가질 수 있다 · 부서지면 다시 산다)와 꽃씨(item, 여러 개)
// TOOLS 에 없는 도구는 저절로 빠진다
export const GOODS = [
  { id: 'axe', tool: 'axe', name: '나무 도끼', price: 100, note: '나무를 찍어 목재를 얻어요' },
  { id: 'net', tool: 'net', name: '잠자리채', price: 60, note: '곤충을 잡아요' },
  { id: 'rod', tool: 'rod', name: '나무 낚싯대', price: 60, note: '물가에서 물고기를 낚아요' },
  { id: 'shovel', tool: 'shovel', name: '나무 삽', price: 60, note: '땅을 파요 (구덩이·화석)' },
  { id: 'pickaxe', tool: 'pickaxe', name: '나무 곡괭이', price: 70, note: '바위를 찍어 돌을 캐요' },
  { id: 'club', tool: 'club', name: '나무 몽둥이', price: 80, note: '누구나 쓰는 무기' },
  { id: 'woodSword', tool: 'woodSword', name: '목검', price: 150, note: '전사 무기' },
  { id: 'dagger', tool: 'dagger', name: '나무 단검', price: 150, note: '도적 무기' },
  { id: 'bow', tool: 'bow', name: '나무 활', price: 200, note: '궁수 무기' },
  { id: 'staff', tool: 'staff', name: '나무 지팡이', price: 200, note: '마법사 무기' },
  ...SEEDS.map((s) => ({ id: s.id, item: s.id, name: s.name, price: s.price, note: '구덩이에 심으면 꽃이 자라요' })),
].filter((g) => !g.tool || TOOLS.includes(g.tool));
export const GOOD_BY_ID = Object.fromEntries(GOODS.map((g) => [g.id, g]));
export const LIFE_GOODS = ['axe', 'net', 'rod', 'shovel', 'pickaxe']; // 생활 도구 (튜토리얼에서 '생활에 필요한 물건')

// 가진 도구 목록: 서버 Player.own 은 쉼표로 이은 도구 이름 ('axe,net')
export const ownList = (s) => String(s ?? '').split(',').filter((t) => TOOLS.includes(t) && t !== 'none');
export const ownText = (list) => [...new Set(list)].filter((t) => TOOLS.includes(t) && t !== 'none').join(',');

// 튜토리얼 단계: 가방·돈·도구를 보고 정한다 (따로 저장하지 않는다 → 이미 도구가 있는 학생은 저절로 끝)
// 0 흔들기·채집하기 → 1 상인에게 팔기 → 2 도구 사기 → 3 사 온 도구 써 보기 → 4 끝
export function tutorialStep({ bag, money, own, used }) {
  if (own.some((t) => LIFE_GOODS.includes(t))) return used ? 4 : 3;
  if (money > 0) return 2;
  for (const [id, n] of bag) if (n > 0 && sellPrice(id) > 0) return 1;
  return 0;
}
