// 상점·작업대와 돈 (서버·화면 같이 씀)
// - 상점 건물 계산대 (사람 없이): 채집·낚시·곤충·화석처럼 '모은 것'을 팔아 C(돈)를 받고, C로 꽃씨를 산다 (도구는 팔지 않는다)
// - 작업장 터의 작업대 (사람 없이 물건만): 벌목·채광으로 얻은 목재·돌과 몬스터 부산물로 몽둥이와 생활 도구를 만든다. Lv10 에 직업 무기를 만들면 그 직업으로 전직 (그 뒤로 다른 직업 무기는 못 만듦)
// - 목재·돌은 팔 수 없다: 건물을 짓고(공동 건설) 도구를 만드는 데 쓴다
// 처음 들어온 학생은 아무 장비도 없이 시작해 튜토리얼(client/src/shop.js)을 따라 하나씩 해 본다
import {
  TOOLS, FISH_BY_ID, BUG_BY_ID, WOOD_BY_ID, STONE_BY_ID, FOSSIL_BY_ID, FLOWER_BY_ID, SEED_BY_ID, SEEDS, FRUIT_NAMES, SHOP_COUNTER, WORKBENCH,
  JOBS, JOB_LEVEL, BAG_MAX, MONSTERS, STONE_UP, CLAW_UP,
} from './world.js';
import { MATS, countMat, petOf } from './ages.js';
import { LOOT_BY_ID } from './loot.js';
import { houseItem } from './house.js';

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
  if (FLOWER_BY_ID[id]) return FLOWER_BY_ID[id].price ?? FLOWER_PRICE; // 희귀한 색일수록 비싸다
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
export const itemName = (id) => (id === 'woodnet' ? '나무 그물' : petOf(id) ? `${MONSTERS[petOf(id).kind].name} Lv${petOf(id).lv}` : null) ?? FISH_BY_ID[id]?.name ?? BUG_BY_ID[id]?.name ?? WOOD_BY_ID[id]?.name ?? STONE_BY_ID[id]?.name
  ?? FOSSIL_BY_ID[id]?.name ?? LOOT_BY_ID[id]?.name ?? FLOWER_BY_ID[id]?.name ?? SEED_BY_ID[id]?.name ?? FRUIT_NAMES[id] ?? houseItem(id)?.name ?? id;

// 상점에서 사는 것: 꽃씨뿐 (도구는 팔지 않는다. 도구·무기는 모두 작업장 터의 작업대에서 만든다)
// 꽃씨는 빨강·노랑·하양만 판다 (다른 색은 대각선으로 심어 교배해서 얻는다)
export const GOODS = SEEDS.filter((sd) => sd.shop).map((sd) => ({ id: sd.id, item: sd.id, name: sd.name, price: sd.price, note: '구덩이에 심어요. 물뿌리개로 하루에 한 번 물을 주면 자라요' }));
export const GOOD_BY_ID = Object.fromEntries(GOODS.map((g) => [g.id, g]));

// 작업대에서 만드는 것: 재료는 shared/ages.js 의 묶음 ('목재' = 흔한 목재 아무거나, '참나무 목재' = 참나무만). 도끼·곡괭이는 처음 흔든 나무가 무엇이든 만들게 아무 목재
// job: 이 직업으로 전직(Lv10)해야 만들 수 있는 무기 (없으면 누구나)
// price: 상점이 Lv1 로 선 뒤(팔아서 돈을 벌 수 있게 된 뒤)부터 만들 때 함께 내는 돈 (C, makePrice). 처음부터 만드는 도끼·곡괭이는 늘 공짜
// lv: 작업장 건물 레벨이 이만큼 되어야 만든다 (작업대는 작업장 Lv1 부터 있다). Lv1 도끼·곡괭이·몽둥이 · Lv2 삽 · Lv3 잠자리채 · Lv4 낚싯대 · Lv5 직업 무기·화살
export const RECIPES = [
  { id: 'club', tool: 'club', name: '나무 몽둥이', lv: 1, price: 30, cost: { oak: 4, graystone: 2 }, note: '누구나 쓸 수 있는 무기예요. 손에 들고 Z를 눌러 몬스터를 때려요' },
  { id: 'axe', tool: 'axe', name: '나무 도끼', lv: 1, cost: { wood: 3 }, note: '나무를 찍으면 목재와 원목이 나와요. 만들 때 쓰는 목재는 나무 앞에서 F를 눌러 흔들면 떨어져요' },
  { id: 'pickaxe', tool: 'pickaxe', name: '나무 곡괭이', lv: 1, cost: { wood: 4 }, note: '바위를 찍으면 돌멩이가 나와요' },
  { id: 'slingshot', tool: 'slingshot', name: '새총', lv: 1, price: 20, cost: { branch: 2, wood: 1 }, note: '하늘에 선물 풍선이 뜨면 G를 꾹 눌러 겨누고, 가운데 조준점에 풍선을 맞춰 떼면 쏴요. 떨어진 선물 상자를 주워 보세요' },
  { id: 'can', tool: 'can', name: '물뿌리개', lv: 1, price: 20, cost: { wood: 3, stone: 2 }, note: '심은 꽃에 하루에 한 번 물을 줘요. 그러면 꽃이 한 단계씩 자라요' },
  // 나무 그물: 가방에 드는 1회용 (stock). 체력이 절반 아래인 몬스터에게 던지면 잡을 수 있다 (shared/ages.js catchChance) → 사육장에 풀어 준다
  { id: 'woodnet', stock: 'woodnet', name: '나무 그물', lv: 1, price: 10, cost: { pine: 2, branch: 3, fluff: 1 }, note: '한 번 쓰면 없어지는 그물이에요. 몬스터 체력이 절반보다 적을 때 가까이 가요. 가방(I)에서 그물을 눌러 던져요' },
  { id: 'shovel', tool: 'shovel', name: '나무 삽', lv: 2, price: 30, cost: { birch: 4, redstone: 1 }, note: '땅을 팔 수 있어요' },
  { id: 'net', tool: 'net', name: '잠자리채', lv: 3, price: 40, cost: { pine: 2, fluff: 3 }, note: '곤충을 잡는 채예요. 날개콩 솜털로 그물을 짜요' },
  { id: 'rod', tool: 'rod', name: '나무 낚싯대', lv: 4, price: 50, cost: { birch: 3, spring: 2 }, note: '물고기를 낚아요. 볼펜 용수철로 줄 감개를 달아요' },
  // 직업 무기 = 전직 퀘스트 (Lv10): 만들면 그 직업으로 전직한다. 부산물은 Lv8~12 들판 몬스터 것으로 마흔 마리쯤 잡아야 모인다 (부산물 확률 20%: 8개에 평균 40마리)
// 직업 무기마다 들판 전용 재료가 든다: 목검·단검은 부싯돌, 활·지팡이는 단풍나무 목재
  { id: 'woodSword', tool: 'woodSword', name: '목검', lv: 5, price: 150, cost: { oak: 12, hardwood: 4, flint: 8, eraser: 8 }, job: 'warrior', note: '만들면 전사가 돼요. 부싯돌은 들판의 푸른 바위를 곡괭이로 캐요. 지우개 조각은 반쪽이를 잡으면 나와요' },
  { id: 'bow', tool: 'bow', name: '나무 활', lv: 5, price: 150, cost: { maple: 10, branch: 12, feather: 8, whisker: 6 }, job: 'archer', note: '만들면 궁수가 돼요. 단풍나무 목재는 들판의 빨간 단풍나무에서 나와요. 깃털은 구구, 고양이 털뭉치는 하악냥을 잡으면 나와요' },
  { id: 'staff', tool: 'staff', name: '나무 지팡이', lv: 5, price: 150, cost: { peachwood: 6, maple: 6, hardwood: 4, shinystone: 2, crayon: 8 }, job: 'mage', note: '만들면 마법사가 돼요. 단풍나무 목재는 들판의 빨간 단풍나무에서 나와요. 크레파스 가루는 끄레용을 잡으면 나와요' },
  { id: 'arrows', item: 'arrows', n: 10, needs: 'bow', name: '화살 10개', lv: 5, price: 10, cost: { branch: 3, feather: 1 }, note: '나무 활로 쏘는 화살이에요. 화살통에는 30개까지 들어가요' },
  { id: 'dagger', tool: 'dagger', name: '나무 단검', lv: 5, price: 150, cost: { birch: 8, flint: 6, redstone: 4, lead: 8 }, job: 'thief', note: '만들면 도적이 돼요. 부싯돌은 들판의 푸른 바위를 곡괭이로 캐요. 연필심 조각은 몽당연필을 잡으면 나와요' },
  // 돌 도구·돌 무기 (up: 돌로 바꾸는 종류, shared/world.js STONE_UP): 나무 것보다 한 단계 좋다. 학생 레벨 Lv10 에 돌 생활 도구, Lv15 에 제 직업의 돌 무기
  // 돌 생활 도구는 나무 것이 없어도 바로 만든다 (만들면 그 도구를 갖게 된다). 돌 무기는 그 직업만 (forJob)
  { id: 'stoneAxe', up: 'axe', name: '돌 도끼', lv: 1, price: 100, cost: { oak: 6, darkstone: 8, flint: 4, fluff: 3 }, note: '나무 도끼보다 튼튼하고(100번), 좋은 목재가 더 잘 나와요. 부싯돌은 들판의 푸른 바위에서 캐요' },
  { id: 'stonePickaxe', up: 'pickaxe', name: '돌 곡괭이', lv: 1, price: 100, cost: { pine: 6, graystone: 8, flint: 4, fluff: 3 }, note: '나무 곡괭이보다 튼튼하고(100번), 반짝이는 돌이 두 배 잘 나와요' },
  { id: 'stoneShovel', up: 'shovel', name: '돌 삽', lv: 2, price: 100, cost: { birch: 6, redstone: 8, flint: 3, fluff: 3 }, note: '나무 삽보다 튼튼해요(100번). 밑동을 파면 좋은 목재가 더 잘 나와요' },
  { id: 'stoneSword', up: 'woodSword', forJob: 'warrior', name: '돌검', lv: 5, price: 400, cost: { hardwood: 6, flint: 15, darkstone: 10, eraser: 10 }, note: '목검 날에 갈아 낸 돌을 붙였어요. 공격력이 1.25배가 돼요' },
  { id: 'stoneBow', up: 'bow', forJob: 'archer', name: '돌촉 활', lv: 5, price: 400, cost: { maple: 10, flint: 12, graystone: 8, feather: 10 }, note: '활 끝에 돌을 묶고 돌 화살촉을 써요. 공격력이 1.25배가 돼요' },
  { id: 'stoneStaff', up: 'staff', forJob: 'mage', name: '돌 지팡이', lv: 5, price: 400, cost: { peachwood: 8, shinystone: 6, flint: 8, crayon: 10 }, note: '지팡이 끝에 돌을 달았어요. 공격력이 1.25배가 돼요' },
  { id: 'stoneDagger', up: 'dagger', forJob: 'thief', name: '돌 단검', lv: 5, price: 400, cost: { birch: 8, flint: 15, redstone: 8, lead: 10 }, note: '단검 날에 갈아 낸 돌을 붙였어요. 공격력이 1.25배가 돼요' },
  // 곰발톱 무기 (claw: 곰발톱으로 바꾸는 종류, shared/world.js CLAW_UP): 돌 무기보다 한 단계 좋다. Lv20 에 제 직업의 돌 무기가 있으면
  // 애기곰의 발톱은 들판 던전 '어려움'(Lv15)부터 나온다 (shared/loot.js BEAR_CLAW)
  { id: 'clawSword', claw: 'woodSword', forJob: 'warrior', name: '곰발톱 검', lv: 5, price: 1000, cost: { bearclaw: 4, bearfur: 6, hardwood: 8, flint: 20 }, note: '돌검 날 끝에 애기곰의 발톱을 박고, 손잡이를 곰털로 감았어요. 공격력이 1.5배가 돼요' },
  { id: 'clawBow', claw: 'bow', forJob: 'archer', name: '곰발톱 활', lv: 5, price: 1000, cost: { bearclaw: 4, bearfur: 6, maple: 12, feather: 12 }, note: '활 끝에 애기곰의 발톱을 달고, 곰털로 활줄을 꼬았어요. 공격력이 1.5배가 돼요' },
  { id: 'clawStaff', claw: 'staff', forJob: 'mage', name: '곰발톱 지팡이', lv: 5, price: 1000, cost: { bearclaw: 4, bearfur: 6, peachwood: 10, shinystone: 6 }, note: '지팡이 머리를 애기곰의 발톱으로 감싸 쥐었어요. 공격력이 1.5배가 돼요' },
  { id: 'clawDagger', claw: 'dagger', forJob: 'thief', name: '곰발톱 단검', lv: 5, price: 1000, cost: { bearclaw: 4, bearfur: 6, birch: 10, lead: 12 }, note: '단검 날을 애기곰의 발톱처럼 휘게 갈았어요. 공격력이 1.5배가 돼요' },
  // 인벤토리 가방 (bag: 가방 Lv): 만들면 바로 가방 칸이 slots 만큼 늘고 Player.bl 이 그 Lv 가 된다. 한 Lv 씩 차례로, 높을수록 작업장·학생 레벨·재료가 올라간다
  { id: 'bag1', bag: 1, slots: 3, name: '천 가방 Lv1', lv: 1, minLv: 1, price: 30, cost: { wood: 6, fluff: 4 }, note: '만들면 바로 가방 칸이 3칸 늘어요' },
  { id: 'bag2', bag: 2, slots: 3, name: '튼튼한 천 가방 Lv2', lv: 2, minLv: 3, price: 80, cost: { birch: 8, fluff: 8, graystone: 4 }, note: '가방 칸이 3칸 더 늘어요' },
  { id: 'bag3', bag: 3, slots: 3, name: '가죽 가방 Lv3', lv: 3, minLv: 5, price: 150, cost: { pine: 10, hardwood: 3, spring: 6, redstone: 6 }, note: '가방 칸이 3칸 더 늘어요' },
  { id: 'bag4', bag: 4, slots: 3, name: '여행 가방 Lv4', lv: 4, minLv: 7, price: 300, cost: { oak: 12, hardwood: 6, feather: 10, whisker: 6 }, note: '가방 칸이 3칸 더 늘어요' },
  { id: 'bag5', bag: 5, slots: 5, name: '모험가 배낭 Lv5', lv: 5, minLv: 10, price: 500, cost: { peachwood: 12, oldwood: 2, eraser: 8, crayon: 8, shinystone: 3 }, note: '가방 칸이 5칸 더 늘어요' },
  // 들판 던전 보스 애기곰의 부산물로 만드는 가방: 털은 '쉬움'(Lv5)부터, 발톱은 '어려움'(Lv15)부터 나온다
  { id: 'bag6', bag: 6, slots: 5, name: '곰털 배낭 Lv6', lv: 5, minLv: 12, price: 800, cost: { bearfur: 6, hardwood: 6, peachwood: 10, spring: 8 }, note: '애기곰의 털로 짠 푹신한 배낭이에요. 가방 칸이 5칸 더 늘어요' },
  { id: 'bag7', bag: 7, slots: 5, name: '곰발톱 탐험 배낭 Lv7', lv: 5, minLv: 18, price: 1500, cost: { bearclaw: 3, bearfur: 10, oldwood: 2, whisker: 8 }, note: '애기곰의 발톱으로 단단히 여민 탐험 배낭이에요. 가방 칸이 5칸 더 늘어요' },
].filter((r) => !r.tool || TOOLS.includes(r.tool));
export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
// 가방 칸: 물건 한 종류가 한 칸 (한 칸에 BAG_MAX 개까지). 처음 BAG_SLOTS 칸, 가방 Lv(bl) 마다 늘어난다. 도구는 칸을 쓰지 않는다
export const BAG_SLOTS = 20;
export const BAG_INF = 255; // 테스트 서버 /teacher 로 받는 끝없는 가방 (Player.bl 이 이 값이면 칸 제한 없음)
export const bagSlots = (bl = 0) => bl >= BAG_INF ? Infinity : BAG_SLOTS + RECIPES.reduce((s, r) => s + (r.bag && r.bag <= bl ? r.slots : 0), 0);
export const bagUsed = (bag) => [...bag.values()].filter((n) => n > 0).length;
// 그 물건을 더 넣을 수 있는 개수: 처음 넣는 종류인데 칸이 다 찼으면 0
export function bagRoom(bag, id, bl = 0) {
  const have = bag.get(id) ?? 0;
  if (have <= 0 && bagUsed(bag) >= bagSlots(bl)) return 0;
  return Math.max(0, BAG_MAX - have);
}
// 가득 찬 까닭 (칸이 모자란지, 그 종류가 BAG_MAX 인지)
export const fullText = (bag, id, name = '이것') => ((bag.get(id) ?? 0) > 0 ? `가방에 ${name}이(가) 가득 찼어요` : '가방 칸이 다 찼어요. 작업장에서 가방을 만들면 칸이 늘어요');
// 이름 뒤에 받침에 맞는 '이/가' (목재가 · 돌멩이가 · 원목이)
const iga = (name) => { const c = name.charCodeAt(name.length - 1) - 0xac00; return `${name}${c >= 0 && c <= 11171 && c % 28 ? '이' : '가'}`; };
// 이름 뒤에 받침에 맞는 '을/를' (돌 삽을 · 돌 도끼를)
const eul = (name) => { const c = name.charCodeAt(name.length - 1) - 0xac00; return `${name}${c >= 0 && c <= 11171 && c % 28 ? '을' : '를'}`; };
// 이름 뒤에 받침에 맞는 '로/으로' (전사로 · 도적으로)
export const costText = (cost) => Object.entries(cost).map(([m, n]) => `${MATS[m].name} ${n}`).join(' · ');
// 만들 때 내는 돈: 상점(shopLv)이 아직 Lv1 이 아니면 0
export const makePrice = (r, shopLv = 0) => (shopLv >= 1 ? r.price ?? 0 : 0);
// 만들 수 없는 까닭 (만들 수 있으면 ''): { bag, own, lv: 학생 레벨, job, smith: 작업장 건물 레벨 0~5, shop: 상점 레벨, money: 가진 C }
// 작업장 Lv1(흔들어 모은 목재로 짓는다)에 도끼·곡괭이·몽둥이. 나머지는 반이 재료를 모아 작업장 레벨을 올려야 하나씩 열린다
export const needSmith = (r) => `작업장이 ${lvGa(r.lv)} 되면 만들 수 있어요`;
export function cannotMake(r, { bag, own, lv, job, smith = 0, shop = 0, money = 0, bl = 0, up = [], claw = [] }) {
  if (r.tool && own.includes(r.tool)) return up.includes(r.tool) ? `${eul(STONE_UP[r.tool].name)} 가지고 있어요` : '이미 가지고 있어요';
  if (r.up && up.includes(r.up)) return '이미 가지고 있어요';
  if (r.claw && claw.includes(r.claw)) return '이미 가지고 있어요';
  if (r.forJob && job !== r.forJob) return `${JOBS[r.forJob].name}만 만들 수 있어요`;
  if (r.bag && bl >= r.bag) return '이미 가지고 있어요';
  if (r.bag && bl < r.bag - 1) return `가방 Lv${r.bag - 1}부터 먼저 만들어요`; // 작업장 레벨보다 먼저 알려 준다
  if (r.id === 'club' && job) return '전직하면 몽둥이는 쓰지 않아요';
  if ((r.lv ?? 0) > smith) return needSmith(r);
  if (r.minLv && lv < r.minLv) return `내 레벨이 ${lvGa(r.minLv)} 되면 만들 수 있어요`;
  if (r.up && lv < STONE_UP[r.up].lv) return `내 레벨이 ${lvGa(STONE_UP[r.up].lv)} 되면 만들 수 있어요`;
  if (r.claw && lv < CLAW_UP[r.claw].lv) return `내 레벨이 ${lvGa(CLAW_UP[r.claw].lv)} 되면 만들 수 있어요`;
  if (r.claw && !up.includes(r.claw)) return `${eul(STONE_UP[r.claw].name)} 먼저 만들어야 해요`;
  if (r.needs && !own.includes(r.needs)) return '나무 활이 있어야 만들 수 있어요. 활을 먼저 만들어요';
  if (r.job && lv < JOB_LEVEL) return `내 레벨이 Lv ${JOB_LEVEL}이 되면 만들 수 있어요. 만들면 ${iga(JOBS[r.job].name)} 돼요`;
  if (r.job && job && job !== r.job) return '직업을 이미 골랐어요. 다른 직업 무기는 만들 수 없어요';
  for (const [m, n] of Object.entries(r.cost)) if (countMat(bag, m) < n) return `${iga(MATS[m].name)} ${n - countMat(bag, m)}개 더 있어야 해요`;
  if (money < makePrice(r, shop)) return `돈이 모자라요. ${makePrice(r, shop) - money} ${MONEY} 더 모아 봐요`;
  return '';
}

// 가진 도구 목록: 서버 Player.own 은 쉼표로 이은 도구 이름 ('axe,net')
export const ownList = (s) => String(s ?? '').split(',').filter((t) => TOOLS.includes(t) && t !== 'none');
export const ownText = (list) => [...new Set(list)].filter((t) => TOOLS.includes(t) && t !== 'none').join(',');
