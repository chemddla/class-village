// 상점·작업대와 돈 (서버·화면 같이 씀)
// - 상점 건물 계산대 (사람 없이): 채집·낚시·곤충·화석처럼 '모은 것'을 팔아 C(돈)를 받고, C로 꽃씨를 산다 (도구는 팔지 않는다)
// - 작업장 터의 작업대 (사람 없이 물건만): 벌목·채광으로 얻은 목재·돌과 몬스터 부산물로 몽둥이와 생활 도구를 만든다. Lv10 에 직업 무기를 만들면 그 직업으로 전직 (그 뒤로 다른 직업 무기는 못 만듦)
// - 목재·돌은 팔 수 없다: 건물을 짓고(공동 건설) 도구를 만드는 데 쓴다
// 처음 들어온 학생은 아무 장비도 없이 시작해 튜토리얼(client/src/shop.js)을 따라 하나씩 해 본다
import {
  TOOLS, FISH_BY_ID, BUG_BY_ID, WOOD_BY_ID, STONE_BY_ID, FOSSIL_BY_ID, FLOWER_BY_ID, SEED_BY_ID, SEEDS, FRUIT_NAMES, SHOP_COUNTER, WORKBENCH,
  JOBS, JOB_LEVEL,
} from './world.js';
import { MATS, countMat } from './ages.js';
import { LOOT_BY_ID } from './loot.js';

export { SHOP_COUNTER, WORKBENCH };
export const MONEY = 'C'; // 돈의 단위
export const MONEY_MAX = 9_999_999;
export const SHOP_REACH = 2.6; // 상점 계산대·작업대와 이만큼(m) 안이면 F로 창을 연다
export const FRUIT_PRICE = 15; // 과일 하나 파는 값
export const FLOWER_PRICE = 10; // 꺾은 꽃 하나 파는 값

// 파는 값: 물건 id → C (팔 수 없는 것은 0). 목재·돌은 건축·제작 재료라 팔지 않는다. 꽃씨는 산 값의 반
export function sellPrice(id) {
  if (WOOD_BY_ID[id] || STONE_BY_ID[id] || LOOT_BY_ID[id]) return 0; // 몬스터 부산물도 재료라 팔지 않는다
  const it = FISH_BY_ID[id] ?? BUG_BY_ID[id] ?? FOSSIL_BY_ID[id];
  if (it?.price) return it.price;
  if (FRUIT_NAMES[id]) return FRUIT_PRICE;
  if (FLOWER_BY_ID[id]) return FLOWER_PRICE;
  if (SEED_BY_ID[id]) return Math.floor(SEED_BY_ID[id].price / 2);
  return 0;
}
// 상점 레벨(shared/ages.js 상점 Lv1~5)마다 사 주는 것이 하나씩 늘어난다: Lv1 과일·꽃 · Lv2 곤충 · Lv3 물고기 · Lv4 꽃씨 사고팔기 · Lv5 화석
export const BUY_LEVEL = 4; // 꽃씨 사기가 열리는 상점 레벨
// 'Lv2가' · 'Lv3이' (숫자를 읽는 소리에 맞는 조사: 일·삼 → 이, 이·사·오 → 가)
export const lvGa = (n) => `Lv${n}${[2, 4, 5, 9].includes(n % 10) ? '가' : '이'}`;
export function sellLevel(id) {
  if (FRUIT_NAMES[id] || FLOWER_BY_ID[id]) return 1;
  if (BUG_BY_ID[id]) return 2;
  if (FISH_BY_ID[id]) return 3;
  if (SEED_BY_ID[id]) return BUY_LEVEL;
  if (FOSSIL_BY_ID[id]) return 5;
  return 1;
}
// 팔 수 없는 까닭 (팔 수 있으면 ''): shopLv = 상점 건물 레벨
export const cannotSell = (id, shopLv) => (shopLv < sellLevel(id) ? `상점이 ${lvGa(sellLevel(id))} 되면 팔 수 있어요` : '');
// 가방 물건 이름
export const itemName = (id) => FISH_BY_ID[id]?.name ?? BUG_BY_ID[id]?.name ?? WOOD_BY_ID[id]?.name ?? STONE_BY_ID[id]?.name
  ?? FOSSIL_BY_ID[id]?.name ?? LOOT_BY_ID[id]?.name ?? FLOWER_BY_ID[id]?.name ?? SEED_BY_ID[id]?.name ?? FRUIT_NAMES[id] ?? id;

// 상점에서 사는 것: 꽃씨뿐 (도구는 팔지 않는다. 도구·무기는 모두 작업장 터의 작업대에서 만든다)
export const GOODS = SEEDS.map((sd) => ({ id: sd.id, item: sd.id, name: sd.name, price: sd.price, note: '구덩이에 심으면 꽃이 자라요' }));
export const GOOD_BY_ID = Object.fromEntries(GOODS.map((g) => [g.id, g]));

// 작업대에서 만드는 것: 재료는 shared/ages.js 의 묶음 ('목재' = 흔한 목재 아무거나, '참나무 목재' = 참나무만). 도끼·곡괭이는 처음 흔든 나무가 무엇이든 만들게 아무 목재
// job: 이 직업으로 전직(Lv10)해야 만들 수 있는 무기 (없으면 누구나)
// price: 상점이 Lv1 로 선 뒤(팔아서 돈을 벌 수 있게 된 뒤)부터 만들 때 함께 내는 돈 (C, makePrice). 처음부터 만드는 도끼·곡괭이는 늘 공짜
// lv: 작업장 건물 레벨이 이만큼 되어야 만든다 (0 = 빈 터의 작업대에서도). Lv1 몽둥이 · Lv2 삽 · Lv3 잠자리채 · Lv4 낚싯대 · Lv5 직업 무기·화살
export const RECIPES = [
  { id: 'club', tool: 'club', name: '나무 몽둥이', lv: 1, price: 30, cost: { oak: 4, graystone: 2 }, note: '누구나 쓰는 무기. 들고 Z로 몬스터를 때려요' },
  { id: 'axe', tool: 'axe', name: '나무 도끼', lv: 0, cost: { wood: 3 }, note: '나무를 찍어 목재·원목을 얻어요. 목재는 나무를 F로 흔들면 떨어져요' },
  { id: 'pickaxe', tool: 'pickaxe', name: '나무 곡괭이', lv: 0, cost: { wood: 4 }, note: '바위를 찍어 돌멩이를 얻어요' },
  { id: 'shovel', tool: 'shovel', name: '나무 삽', lv: 2, price: 30, cost: { birch: 4, redstone: 1 }, note: '땅을 파요' },
  { id: 'net', tool: 'net', name: '잠자리채', lv: 3, price: 40, cost: { pine: 2, fluff: 3 }, note: '날개콩 솜털로 그물을 짜요' },
  { id: 'rod', tool: 'rod', name: '나무 낚싯대', lv: 4, price: 50, cost: { birch: 3, spring: 2 }, note: '볼펜 용수철로 릴을 달아요' },
  // 직업 무기 = 전직 퀘스트 (Lv10): 만들면 그 직업으로 전직한다. 부산물은 Lv8~12 들판 몬스터 것으로 열 마리 넘게 잡아야 모인다 (부산물 확률 60%)
  { id: 'woodSword', tool: 'woodSword', name: '목검', lv: 5, price: 150, cost: { oak: 12, hardwood: 4, darkstone: 6, eraser: 8 }, job: 'warrior', note: '만들면 전사로 전직해요 (반쪽이 지우개 조각)' },
  { id: 'bow', tool: 'bow', name: '나무 활', lv: 5, price: 150, cost: { pine: 10, branch: 12, feather: 8, whisker: 6 }, job: 'archer', note: '만들면 궁수로 전직해요 (구구 깃털 · 하악냥 수염)' },
  { id: 'staff', tool: 'staff', name: '나무 지팡이', lv: 5, price: 150, cost: { peachwood: 10, hardwood: 4, shinystone: 2, crayon: 8 }, job: 'mage', note: '만들면 마법사로 전직해요 (끄레용 크레파스 가루)' },
  { id: 'arrows', item: 'arrows', n: 10, needs: 'bow', name: '화살 10개', lv: 5, price: 10, cost: { branch: 3, feather: 1 }, note: '나무 활로 쏘는 화살. 화살통에는 30개까지 들어가요' },
  { id: 'dagger', tool: 'dagger', name: '나무 단검', lv: 5, price: 150, cost: { birch: 8, darkstone: 6, redstone: 4, lead: 8 }, job: 'thief', note: '만들면 도적으로 전직해요 (몽당연필 연필심)' },
].filter((r) => !r.tool || TOOLS.includes(r.tool));
export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
// 이름 뒤에 받침에 맞는 '이/가' (목재가 · 돌멩이가 · 원목이)
const iga = (name) => { const c = name.charCodeAt(name.length - 1) - 0xac00; return `${name}${c >= 0 && c <= 11171 && c % 28 ? '이' : '가'}`; };
// 이름 뒤에 받침에 맞는 '로/으로' (전사로 · 도적으로)
const ro = (name) => { const c = (name.charCodeAt(name.length - 1) - 0xac00) % 28; return `${name}${c > 0 && c !== 8 ? '으로' : '로'}`; };
export const costText = (cost) => Object.entries(cost).map(([m, n]) => `${MATS[m].name} ${n}`).join(' · ');
// 만들 때 내는 돈: 상점(shopLv)이 아직 Lv1 이 아니면 0
export const makePrice = (r, shopLv = 0) => (shopLv >= 1 ? r.price ?? 0 : 0);
// 만들 수 없는 까닭 (만들 수 있으면 ''): { bag, own, lv: 학생 레벨, job, smith: 작업장 건물 레벨 0~5, shop: 상점 레벨, money: 가진 C }
// 빈 터의 작업대에서는 나무 도끼·곡괭이(lv 0)만. 나머지는 반이 재료를 모아 작업장 레벨을 올려야 하나씩 열린다
export const needSmith = (r) => `작업장이 ${lvGa(r.lv)} 되면 만들 수 있어요`;
export function cannotMake(r, { bag, own, lv, job, smith = 0, shop = 0, money = 0 }) {
  if (r.tool && own.includes(r.tool)) return '이미 가지고 있어요';
  if (r.id === 'club' && job) return '전직하면 몽둥이는 쓰지 않아요';
  if ((r.lv ?? 0) > smith) return needSmith(r);
  if (r.needs && !own.includes(r.needs)) return '나무 활이 있어야 만들 수 있어요';
  if (r.job && lv < JOB_LEVEL) return `Lv ${JOB_LEVEL}에 전직 퀘스트가 열리면 만들 수 있어요 (만들면 ${ro(JOBS[r.job].name)} 전직)`;
  if (r.job && job && job !== r.job) return '전직한 뒤에는 다른 직업 무기를 만들 수 없어요';
  for (const [m, n] of Object.entries(r.cost)) if (countMat(bag, m) < n) return `${iga(MATS[m].name)} 모자라요`;
  if (money < makePrice(r, shop)) return `돈이 모자라요 (${makePrice(r, shop)} ${MONEY} 필요)`;
  return '';
}

// 가진 도구 목록: 서버 Player.own 은 쉼표로 이은 도구 이름 ('axe,net')
export const ownList = (s) => String(s ?? '').split(',').filter((t) => TOOLS.includes(t) && t !== 'none');
export const ownText = (list) => [...new Set(list)].filter((t) => TOOLS.includes(t) && t !== 'none').join(',');
