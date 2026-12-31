// 상점·작업대와 돈 (서버·화면 같이 씀)
// - 상점 건물 계산대 (사람 없이): 채집·낚시·곤충·화석처럼 '모은 것'과 몬스터 부산물·도구·무기(toolSell)를 팔아 C(돈)를 받고, C로 꽃씨를 산다
// - 작업장 터의 작업대 (사람 없이 물건만): 벌목·채광으로 얻은 목재·돌과 몬스터 부산물로 몽둥이와 생활 도구를 만든다. Lv10 에 직업 무기를 만들면 그 직업으로 전직 (그 뒤로 다른 직업 무기는 못 만듦)
// - 흔한 목재·돌은 팔 수 없다: 건물을 짓고(공동 건설) 도구를 만드는 데 쓴다
// 처음 들어온 학생은 아무 장비도 없이 시작해 튜토리얼(client/src/shop.js)을 따라 하나씩 해 본다
import {
  TOOLS, FISH_BY_ID, BUG_BY_ID, WOOD_BY_ID, STONE_BY_ID, FOSSIL_BY_ID, RELIC_BY_ID, FLOWER_BY_ID, MUSH_BY_ID, SEED_BY_ID, SEEDS, FRUIT_NAMES, SHOP_COUNTER,
  JOBS, JOB_LEVEL, BAG_MAX, MONSTERS, STONE_UP, TOOL_DURABILITY, JOB2, JOB2_LEVEL, FRUIT_HEAL,
} from './world.js';
import { MATS, countMat, petOf, BUILDINGS } from './ages.js';
import { LOOT_BY_ID } from './loot.js';
import { houseItem } from './house.js';
import { ARMORS, ARMOR_TIERS, ARMOR_SLOTS, armorText } from './armor.js';
import { eul, iga } from './josa.js';

export { SHOP_COUNTER };
export const MONEY = '원'; // 돈의 단위
export const MONEY_MAX = 9_999_999;
export const SHOP_REACH = 2.6; // 상점 계산대·작업대와 이만큼(m) 안이면 F로 창을 연다
export const FRUIT_PRICE = 15; // 과일 하나 파는 값
export const FLOWER_PRICE = 10; // 꺾은 꽃 하나 파는 값

// 몬스터 부산물 파는 값: 그 몬스터 레벨이 높을수록 비싸다 (10 + 레벨 × 2, 5원 단위: Lv1 10원 · Lv20 50원 · Lv50 110원), 보스 것은 3배
const LOOT_BOSS_PRICE = 3;
const lootPrice = (l) => Math.round((10 + MONSTERS[l.mon ?? l.from].lv * 2) / 5) * 5 * (l.boss ? LOOT_BOSS_PRICE : 1);

// 파는 값: 물건 id → C (팔 수 없는 것은 0). 흔한 목재·돌은 건축·제작 재료라 팔지 않는다. 꽃씨는 산 값의 반
// 보통·희귀 목재(단단한 원목·고목·숲 원목·숲 고목)·황금 나무와 광물(반짝이는 돌·철광석·금광석)은 판다 (2026-12-17: 쓰는 곳보다 많이 나와 남으므로). '모두 팔기'에는 안 든다 (sellAllSkip)
export function sellPrice(id) {
  if (WOOD_BY_ID[id]) return WOOD_BY_ID[id].rarity === 'common' ? 0 : WOOD_BY_ID[id].price;
  if (STONE_BY_ID[id]) return STONE_BY_ID[id].rarity === 'common' ? 0 : STONE_BY_ID[id].price; // 흔한 돌멩이·부싯돌·숲 돌은 안 판다
  if (LOOT_BY_ID[id]) return lootPrice(LOOT_BY_ID[id]); // 몬스터 부산물 (상점 Lv1부터, '모두 팔기'에는 안 든다)
  const it = FISH_BY_ID[id] ?? BUG_BY_ID[id] ?? FOSSIL_BY_ID[id] ?? RELIC_BY_ID[id] ?? MUSH_BY_ID[id]; // 숲 버섯도 판다 (꽃처럼 상점 Lv1)
  if (it?.price) return it.price;
  if (FRUIT_NAMES[id]) return FRUIT_PRICE;
  if (FLOWER_BY_ID[id]) return FLOWER_BY_ID[id].price ?? FLOWER_PRICE; // 희귀한 색일수록 비싸다
  if (SEED_BY_ID[id]) return Math.floor(SEED_BY_ID[id].price / 2);
  const hi = houseItem(id); // 가구 공방에서 만든 집 부품·가구: 공방 레벨 × 5 + 만들 때 낸 돈 (눈사람 굿즈는 안 판다)
  if (hi?.def.sell) return hi.def.sell; // 인형뽑기 인형 (shared/gacha.js · 희귀할수록 비싸다)
  if (hi && !hi.def.gift) return hi.def.lv * 5 + (hi.def.price ?? 0);
  return 0;
}
// 상점 레벨(shared/ages.js 상점 Lv1~5)마다 사 주는 것이 하나씩 늘어난다: Lv1 과일·꽃·몬스터 부산물 · Lv2 곤충 · Lv3 물고기 · Lv4 꽃씨 사고팔기 · Lv5 화석
export const BUY_LEVEL = 4; // 꽃씨 사기가 열리는 상점 레벨
// 'Lv2가' · 'Lv3이' (숫자를 읽는 소리에 맞는 조사: 일·삼 → 이, 이·사·오 → 가)
// 재료가 모자랄 때: 창에서는 재료 이름이 빨갛게/버튼이 꺼져 보이니 이 문구는 숨긴다 (서버 알림으로만)
export const LACK = '재료가 모자라요';
export const lvGa = (n) => iga(`Lv${n}`);
export function sellLevel(id) {
  if (FRUIT_NAMES[id] || FLOWER_BY_ID[id] || MUSH_BY_ID[id]) return 1;
  if (BUG_BY_ID[id]) return 2;
  if (FISH_BY_ID[id]) return 3;
  if (SEED_BY_ID[id]) return BUY_LEVEL;
  if (FOSSIL_BY_ID[id] || RELIC_BY_ID[id]) return 5;
  return 1;
}
// '모두 팔기'에서 빼는 것: 집 부품·가구 · 목재 · 광물 · 몬스터 부산물 (모아 둔 재료를 한 번에 날리지 않게, 줄마다 따로 판다)
export const sellAllSkip = (id) => !!(houseItem(id) || WOOD_BY_ID[id] || STONE_BY_ID[id] || LOOT_BY_ID[id]);
// 팔 수 없는 까닭 (팔 수 있으면 ''): shopLv = 상점 건물 레벨
export const cannotSell = (id, shopLv) => (shopLv < sellLevel(id) ? `상점이 ${lvGa(sellLevel(id))} 되면 팔 수 있어요` : '');
// 가방 물건 이름
export const itemName = (id) => (id === 'woodnet' ? '나무 그물' : POTION_BY_ID[id] ? POTION_BY_ID[id].name : petOf(id) ? `${MONSTERS[petOf(id).kind].name} Lv${petOf(id).lv}` : null) ?? FISH_BY_ID[id]?.name ?? BUG_BY_ID[id]?.name ?? WOOD_BY_ID[id]?.name ?? STONE_BY_ID[id]?.name
  ?? FOSSIL_BY_ID[id]?.name ?? RELIC_BY_ID[id]?.name ?? LOOT_BY_ID[id]?.name ?? FLOWER_BY_ID[id]?.name ?? MUSH_BY_ID[id]?.name ?? SEED_BY_ID[id]?.name ?? FRUIT_NAMES[id] ?? houseItem(id)?.name ?? id;

// 상점에서 사는 것: 꽃씨뿐 (도구는 팔지 않는다. 도구·무기는 모두 작업장 터의 작업대에서 만든다)
// 꽃씨는 빨강·노랑·하양만 판다 (다른 색은 대각선으로 심어 교배해서 얻는다)
export const GOODS = SEEDS.filter((sd) => sd.shop).map((sd) => ({ id: sd.id, item: sd.id, name: sd.name, price: sd.price, note: '구덩이에 심어요. 물뿌리개로 하루에 한 번 물을 주면 자라요' }));
export const GOOD_BY_ID = Object.fromEntries(GOODS.map((g) => [g.id, g]));

// 작업대에서 만드는 것: 재료는 shared/ages.js 의 묶음 ('목재' = 흔한 목재 아무거나, '참나무 목재' = 참나무만). 도끼·곡괭이는 처음 흔든 나무가 무엇이든 만들게 아무 목재
// job: 이 직업으로 전직(Lv10)해야 만들 수 있는 무기 (없으면 누구나)
// price: 상점이 Lv1 로 선 뒤(팔아서 돈을 벌 수 있게 된 뒤)부터 만들 때 함께 내는 돈 (원, makePrice). 처음부터 만드는 도끼·곡괭이는 늘 공짜
// lv: 작업장 건물 레벨이 이만큼 되어야 만든다 (작업대는 작업장 Lv1 부터 있다). Lv1 도끼·곡괭이·몽둥이·직업 무기·화살 (2026-12-14: 공사가 늦은 반도 Lv10 에 전직할 수 있게 Lv3 → Lv1) · Lv2 삽 · Lv3 잠자리채·곰 무기 (2026-12-15 Lv5 → Lv3) · Lv4 낚싯대 · Lv5 큰 배낭
export const RECIPES = [
  { id: 'club', tool: 'club', name: '나무 몽둥이', lv: 1, price: 30, cost: { oak: 4, graystone: 2 }, note: '누구나 쓸 수 있는 무기예요. 손에 들고 Z를 눌러 몬스터를 때려요' },
  { id: 'axe', tool: 'axe', name: '나무 도끼', lv: 1, cost: { wood: 3 }, note: '나무를 찍으면 목재와 원목이 나와요. 재료 목재는 나무를 X로 흔들면 떨어져요' },
  { id: 'pickaxe', tool: 'pickaxe', name: '나무 곡괭이', lv: 1, cost: { wood: 4 }, note: '바위를 찍으면 돌멩이가 나와요' },
  { id: 'slingshot', tool: 'slingshot', name: '나무 새총', lv: 1, price: 20, cost: { branch: 2, wood: 1 }, note: '선물 풍선을 쏘아 떨어뜨려요. 손에 들고 G를 꾹 눌러 겨누고 떼면 쏴요' },
  { id: 'can', tool: 'can', name: '나무 물뿌리개', lv: 1, price: 20, cost: { wood: 3, stone: 2 }, note: '심은 꽃에 하루에 한 번 물을 줘요. 그러면 꽃이 한 단계씩 자라요' },
  // 나무 그물: 가방에 드는 1회용 (stock). 체력이 절반 아래인 몬스터에게 던지면 잡을 수 있다 (shared/ages.js catchChance) → 사육장에 풀어 준다
  { id: 'woodnet', stock: 'woodnet', name: '나무 그물', lv: 1, price: 10, cost: { pine: 2, branch: 3, fluff: 1 }, note: '한 번 쓰면 없어져요. 체력이 절반 아래인 몬스터 가까이에서 써요. 가방(I)에서 눌러 던져요' },
  { id: 'shovel', tool: 'shovel', name: '나무 삽', lv: 2, price: 30, cost: { oak: 4, redstone: 1 }, note: '땅을 팔 수 있어요' },
  { id: 'net', tool: 'net', name: '나무 잠자리채', lv: 3, price: 40, cost: { pine: 2, fluff: 3 }, note: '곤충을 잡는 채예요. 날개콩 솜털로 그물을 짜요' },
  { id: 'rod', tool: 'rod', name: '나무 낚싯대', lv: 4, price: 50, cost: { birch: 3, spring: 2 }, note: '물고기를 낚아요. 볼펜 용수철로 줄 감개를 달아요' },
  // 직업 무기 = 전직 퀘스트 (Lv10): 만들면 그 직업으로 전직한다. 부산물은 Lv8~12 들판 몬스터 것으로 열여섯 마리쯤 잡아야 모인다 (부산물 확률 50%: 8개에 평균 16마리)
// 직업 무기마다 들판 전용 재료가 든다: 목검·단검은 부싯돌, 활·지팡이는 단풍나무 목재
  { id: 'woodSword', tool: 'woodSword', name: '나무 한손검', lv: 1, price: 150, cost: { oak: 12, hardwood: 4, flint: 8, eraser: 8 }, job: 'warrior', note: '만들면 전사가 돼요. 부싯돌은 들판 푸른 바위, 지우개 조각은 반쪽이에게서 나와요' },
  { id: 'bow', tool: 'bow', name: '나무 활', lv: 1, price: 150, cost: { maple: 10, branch: 12, feather: 8, whisker: 6 }, job: 'archer', note: '만들면 궁수가 돼요. 단풍나무는 들판, 깃털은 구구, 털뭉치는 하악냥에게서 나와요' },
  { id: 'staff', tool: 'staff', name: '나무 지팡이', lv: 1, price: 150, cost: { peachwood: 6, maple: 6, hardwood: 4, shinystone: 2, crayon: 8 }, job: 'mage', note: '만들면 마법사가 돼요. 단풍나무는 들판, 크레파스 가루는 끄레용에게서 나와요' },
  { id: 'bolts', item: 'bolts', n: 100, needs: 'crossbow', name: '석궁 볼트 100개', lv: 3, price: 30, cost: { foak: 5, quill: 1 }, note: '석궁으로 쏘는 짧고 굵은 볼트예요. 볼트통에는 999개까지 들어가요' },
  { id: 'arrows', item: 'arrows', n: 100, needs: 'bow', name: '화살 100개', lv: 1, price: 10, cost: { branch: 5, feather: 2 }, note: '활로 쏘는 화살이에요. 화살통에는 999개까지 들어가요' },
  { id: 'dagger', tool: 'dagger', name: '나무 단검', lv: 1, price: 150, cost: { birch: 8, flint: 6, redstone: 4, lead: 8 }, job: 'thief', note: '만들면 도적이 돼요. 부싯돌은 들판 푸른 바위, 연필심 조각은 몽당연필에게서 나와요' },
  { id: 'woodCross', tool: 'woodCross', name: '나무 십자가', lv: 1, price: 150, cost: { peachwood: 8, maple: 6, shinystone: 3, feather: 8 }, job: 'healer', note: '만들면 힐러가 돼요. 단풍나무는 들판, 깃털은 구구·짹짹이·까치에게서 나와요' },
  // 돌 도구·돌 무기 (up: 돌로 바꾸는 종류, shared/world.js STONE_UP): 나무 것보다 한 단계 좋다. 학생 레벨 Lv10 에 돌 생활 도구, Lv20 에 제 직업의 곰 무기 (작업장 Lv3, 애기곰 털·발톱으로 · 곰 방어구와 같은 등급)
  // 돌 생활 도구는 나무 것이 없어도 바로 만든다 (만들면 그 도구를 갖게 된다). 돌 무기는 그 직업만 (forJob)
  { id: 'stoneAxe', up: 'axe', name: '돌 도끼', lv: 1, price: 100, cost: { oak: 6, darkstone: 8, flint: 4, fluff: 3 }, note: '나무 도끼보다 튼튼하고(100번), 좋은 목재가 더 잘 나와요. 부싯돌은 들판의 푸른 바위에서 캐요' },
  { id: 'stonePickaxe', up: 'pickaxe', name: '돌 곡괭이', lv: 1, price: 100, cost: { pine: 6, graystone: 8, flint: 4, fluff: 3 }, note: '나무 곡괭이보다 튼튼하고(100번), 반짝이는 돌이 두 배 잘 나와요' },
  { id: 'stoneShovel', up: 'shovel', name: '돌 삽', lv: 2, price: 100, cost: { birch: 6, redstone: 8, flint: 3, fluff: 3 }, note: '나무 삽보다 튼튼해요(100번). 밑동을 파면 좋은 목재가 더 잘 나와요' },
  { id: 'stoneSword', up: 'woodSword', forJob: 'warrior', name: '곰발톱 한손검', lv: 3, price: 400, cost: { hardwood: 6, bearclaw: 2, bearfur: 4, eraser: 10 }, note: '한손검 날에 애기곰의 발톱을 박고 곰털로 감았어요. 공격력이 +12 올라요' },
  { id: 'stoneBow', up: 'bow', forJob: 'archer', name: '곰발톱 활', lv: 3, price: 400, cost: { maple: 10, bearclaw: 2, bearfur: 4, feather: 10 }, note: '활 끝에 곰발톱을 묶고 곰발톱 화살촉을 써요. 공격력이 +12 올라요' },
  { id: 'stoneStaff', up: 'staff', forJob: 'mage', name: '곰발톱 지팡이', lv: 3, price: 400, cost: { peachwood: 8, bearclaw: 2, bearfur: 4, crayon: 10 }, note: '지팡이 끝을 곰발톱으로 감싸고 곰털로 묶었어요. 공격력이 +12 올라요' },
  { id: 'stoneDagger', up: 'dagger', forJob: 'thief', name: '곰발톱 단검', lv: 3, price: 400, cost: { birch: 8, bearclaw: 2, bearfur: 4, lead: 10 }, note: '단검 날에 애기곰의 발톱을 박았어요. 공격력이 +12 올라요' },
  { id: 'stoneCross', up: 'woodCross', forJob: 'healer', name: '곰발톱 십자가', lv: 3, price: 400, cost: { peachwood: 8, bearclaw: 2, bearfur: 4, fluff: 10 }, note: '십자가의 세 끝에 애기곰의 발톱을 끼우고 곰털을 둘렀어요. 공격력이 +12 올라서 힐과 축복도 더 세져요' },
  // 2차 전직 무기 = 2차 전직 퀘스트 3단계 (j2: 그 갈래. JOB2[j2].tool 을 만든다): 그 갈래의 1·2단계를 마쳐야 만들고, 만들면 그 2차 직업이 정해진다 (server/shop.js make → job2Finish)
  // 재료는 깊은 숲·안개 늪 것을 섞는다: 2단계에서 잡는 두 몬스터(숲 하나·늪 하나)의 부산물이 들고, 2단계를 하며 대부분 모인다 (부산물 50%: 23~27마리에 11~14개)
  // 작업장 레벨 조건은 두지 않는다 (lv 1: 반 공사가 늦어도 기다리지 않게). 2차 직업이 된 뒤 무기가 다 닳아 부서지면 같은 제작법으로 다시 만든다
  { id: 'knightSword', tool: 'knightSword', j2: 'knight', name: '나무 검방패', lv: 1, price: 1500, cost: { foak: 12, mossstone: 10, quill: 5, snailshell: 5, paint: 2 }, note: '만들면 기사가 돼요. 물감 덩어리는 물감통 대장이 떨어뜨려요' },
  { id: 'twinSword', tool: 'twinSword', j2: 'dual', name: '나무 쌍검', lv: 1, price: 1500, cost: { foak: 10, mudstone: 8, squirrel: 5, strider: 5 }, note: '만들면 쌍검사가 돼요. 가벼운 검 두 자루예요' },
  // 2026-12-14: 2차 전직 무기는 Lv30 에 갈 수 있는 곳 재료로만 (조개돌·거북 등딱지는 Lv33~ 안개 수렁에서만 나와 전직이 늦어졌다 → 진흙 돌·우렁이 껍데기. 늑대 털(Lv35)·사슴벌레 집게(Lv34) → 다람쥐 꼬리털·소금쟁이 다리) · 볼트는 고슴도치 가시 없이
  { id: 'greatSword', tool: 'greatSword', j2: 'great', name: '나무 대검', lv: 1, price: 1500, cost: { foak: 12, fhard: 3, mossstone: 12, quill: 5, snailshell: 2 }, note: '만들면 대검사가 돼요. 두 손으로 드는 커다란 대검이에요' },
  { id: 'longBow', tool: 'longBow', j2: 'long', name: '나무 장궁', lv: 1, price: 1500, cost: { willow: 12, fir: 6, owl: 5, heron: 5 }, note: '만들면 궁사가 돼요. 멀리 쏘는 커다란 장궁이에요' },
  { id: 'huntBow', tool: 'huntBow', j2: 'hunt', name: '나무 사냥활', lv: 1, price: 1500, cost: { foak: 10, squirrel: 6, heron: 4, reed: 5 }, note: '만들면 사냥꾼이 돼요. 사냥활에 쇠 덫을 넣은 허리 키트가 함께 와요' },
  { id: 'crossbow', tool: 'crossbow', j2: 'cross', name: '나무 석궁', lv: 1, price: 1500, cost: { foak: 12, mudstone: 8, snailshell: 5, strider: 3 }, note: '만들면 석궁수가 돼요. 가까이서 빠르게 쏘는 석궁이에요' },
  { id: 'flameStaff', tool: 'flameStaff', j2: 'flame', name: '나무 스태프', lv: 1, price: 1500, cost: { deadwood: 10, foak: 4, mossstone: 6, spore: 5, glue: 5 }, note: '만들면 화염술사가 돼요. 끝에 불이 잘 붙는 스태프예요' },
  { id: 'frostBook', tool: 'frostBook', j2: 'frost', name: '나무 마법책', lv: 1, price: 1500, cost: { fir: 10, mudstone: 8, frogegg: 5, snakescale: 5 }, note: '만들면 빙결술사가 돼요. 책장이 차가운 마법책이에요' },
  { id: 'stormBand', tool: 'stormBand', j2: 'storm', name: '나무 팔찌', lv: 1, price: 1500, cost: { willow: 8, mudstone: 6, strider: 5, ink: 5 }, note: '만들면 전격술사가 돼요. 두 손목에 차는 팔찌 한 쌍이에요' },
  { id: 'windDagger', tool: 'windDagger', j2: 'rogue', name: '나무 단도', lv: 1, price: 1500, cost: { fir: 8, mossstone: 6, squirrel: 5, strider: 5 }, note: '만들면 로그가 돼요. 바람처럼 휘두르는 가벼운 단도예요' },
  { id: 'shuriken', tool: 'shuriken', j2: 'ninja', name: '나무 표창', lv: 1, price: 1500, cost: { foak: 8, mudstone: 8, frogegg: 5, heron: 5 }, note: '만들면 닌자가 돼요. 가볍게 날아가는 표창이에요' },
  { id: 'woodKnife', tool: 'woodKnife', j2: 'assassin', name: '나무 나이프', lv: 1, price: 1500, cost: { deadwood: 8, mudstone: 6, owl: 5, snakescale: 5 }, note: '만들면 어쌔신이 돼요. 날카롭게 간 나이프예요' },
  { id: 'crossStaff', tool: 'crossStaff', j2: 'priest', name: '나무 십장', lv: 1, price: 1500, cost: { willow: 10, mossstone: 6, spore: 5, glue: 5 }, note: '만들면 사제가 돼요. 둥근 고리가 십자를 감싼 긴 지팡이예요' },
  { id: 'woodHarp', tool: 'woodHarp', j2: 'bard', name: '나무 하프', lv: 1, price: 1500, cost: { fir: 10, willow: 4, frogegg: 5, heron: 5 }, note: '만들면 음유시인이 돼요. 품에 안고 튕기는 작은 하프예요' },
  { id: 'woodMace', tool: 'woodMace', j2: 'exorcist', name: '나무 메이스', lv: 1, price: 1500, cost: { foak: 12, fhard: 2, mudstone: 6, owl: 5, ink: 5 }, note: '만들면 성전사가 돼요.' },
  // 안개 늪 재료로 다는 전기 손잡이 (up 'zap', shared/world.js ZAP_UP): 무기를 바꾸지 않고 내 무기 공격에 전기 속성을 입힌다 (숲 파이어볼의 불과 짝)
  { id: 'zapGrip', up: 'zap', name: '장어 가죽 전기 손잡이', lv: 7, minLv: 33, // 2026-12-15 25 → 33: 장어 가죽·조개돌이 안개 수렁(찌릿 장어 Lv33)에서만 나와 Lv25 에 열려도 못 만들었다 (방어구와 같은 규칙: 재료 몬스터 레벨에 맞춘다)
    price: 800, cost: { eelskin: 8, willow: 10, shellstone: 6, ink: 4 }, note: '장어 가죽 손잡이로 찌릿찌릿! 내 무기 공격이 전기 속성이 돼요. 물 몬스터에게 두 배, 땅 몬스터에게는 반만 들어가요' },
  { id: 'bag1', bag: 1, slots: 3, name: '천 가방 Lv1', lv: 1, minLv: 1, price: 30, cost: { wood: 6, fluff: 4 }, note: '만들면 바로 가방 칸이 3칸 늘어요' },
  { id: 'bag2', bag: 2, slots: 3, name: '튼튼한 천 가방 Lv2', lv: 2, minLv: 3, price: 80, cost: { pine: 8, fluff: 8, graystone: 4 }, note: '가방 칸이 3칸 더 늘어요' },
  { id: 'bag3', bag: 3, slots: 3, name: '가죽 가방 Lv3', lv: 3, minLv: 5, price: 150, cost: { pine: 10, hardwood: 3, spring: 6, redstone: 6 }, note: '가방 칸이 3칸 더 늘어요' },
  { id: 'bag4', bag: 4, slots: 3, name: '여행 가방 Lv4', lv: 4, minLv: 7, price: 300, cost: { oak: 12, hardwood: 6, feather: 10, whisker: 6 }, note: '가방 칸이 3칸 더 늘어요' },
  { id: 'bag5', bag: 5, slots: 5, name: '모험가 배낭 Lv5', lv: 5, minLv: 10, price: 500, cost: { peachwood: 12, oldwood: 2, eraser: 8, crayon: 8, shinystone: 3 }, note: '가방 칸이 5칸 더 늘어요' },
  // 들판 던전 보스 애기곰의 부산물로 만드는 가방: 털은 '쉬움'(Lv5)부터, 발톱은 '어려움'(Lv15)부터 나온다
  { id: 'bag6', bag: 6, slots: 5, name: '곰털 배낭 Lv6', lv: 5, minLv: 12, price: 800, cost: { bearfur: 6, hardwood: 6, peachwood: 10, spring: 8 }, note: '애기곰의 털로 짠 푹신한 배낭이에요. 가방 칸이 5칸 더 늘어요' },
  { id: 'bag7', bag: 7, slots: 5, name: '곰발톱 탐험 배낭 Lv7', lv: 5, minLv: 18, price: 1500, cost: { bearclaw: 3, bearfur: 10, oldwood: 2, whisker: 8 }, note: '애기곰의 발톱으로 단단히 여민 탐험 배낭이에요. 가방 칸이 5칸 더 늘어요' },  // 방어구 (shared/armor.js): 머리·몸·신발. 직업 구분 없이 누구나, 등급마다 내 레벨이 되어야 만든다. 만들면 그 부위가 비었거나 더 좋은 등급일 때 저절로 입는다
  ...ARMORS.map((a) => ({ id: a.id, armor: a.id, name: a.name, lv: 1, minLv: ARMOR_TIERS[a.tier].minLv, desert: a.tier === 'desert', price: a.price, cost: a.cost,
    note: `${ARMOR_SLOTS[a.slot].icon} ${ARMOR_SLOTS[a.slot].name} 방어구 · ${armorText(a)}. ${ARMOR_TIERS[a.tier].name} 세 부위를 모두 입으면 세트 효과: ${armorText(ARMOR_TIERS[a.tier].set)}` })),
].filter((r) => !r.tool || TOOLS.includes(r.tool));

// 약국 약제대에서 만드는 회복 물약 (가방에 드는 1회용 stock · pharm: 작업장이 아니라 약국 레벨로 열린다)
// 가방(I)에서 누르면 마셔서 hp·mp 만큼 찬다 (FULL = 가득). 마신 뒤 POTION_CD 동안은 다른 물약을 못 마신다
export const FULL = 9999;
export const POTION_CD = 3000;
export const POTIONS = [
  { id: 'potHp1', lv: 1, name: '작은 체력 물약', color: '#ff6b6b', hp: 60, price: 10, cost: { fruit: 2, flower: 1 } },
  { id: 'potMp1', lv: 2, name: '작은 마나 물약', color: '#6ba8ff', mp: 40, price: 15, cost: { flower: 2, fluff: 1 } },
  { id: 'potHp2', lv: 3, name: '체력 물약', color: '#e8384a', hp: 150, price: 30, cost: { fruit: 3, flower: 2, crayon: 1 } },
  { id: 'potMp2', lv: 4, name: '마나 물약', color: '#3d7fe8', mp: 100, price: 40, cost: { flower: 3, spring: 1, bug: 1 } },
  { id: 'potAll1', lv: 5, name: '활력 물약', color: '#b66bff', hp: 150, mp: 100, price: 60, cost: { fruit: 4, flower: 3, feather: 2 } },
  { id: 'potHp3', lv: 6, name: '도토리 체력 물약', color: '#c0392b', hp: 400, price: 80, cost: { acorn: 3, mush: 2 } },
  { id: 'potMp3', lv: 7, name: '버섯 마나 물약', color: '#2457c5', mp: 250, price: 100, cost: { mush: 3, spore: 1 } },
  { id: 'potAll2', lv: 8, name: '이끼 회복 물약', color: '#6f9a3a', hp: 400, mp: 250, price: 150, cost: { acorn: 3, mush: 3, moss: 2 } },
  { id: 'potFull', lv: 9, name: '빛버섯 큰 회복 물약', color: '#d8f060', hp: FULL, mp: FULL, price: 250, cost: { glowmush: 2, glow: 1, acorn: 3 } },
  { id: 'potGold', lv: 10, name: '황금 도토리 물약', color: '#e8b040', hp: FULL, mp: FULL, n: 3, price: 500, cost: { goldacorn: 1, glowmush: 3, acorn: 5 } },
].map((r) => ({ ...r, stock: r.id, pharm: true, n: r.n ?? 1,
  note: `마시면 ${[r.hp && `체력 ${r.hp >= FULL ? '가득' : `+${r.hp}`}`, r.mp && `마나 ${r.mp >= FULL ? '가득' : `+${r.mp}`}`].filter(Boolean).join(' · ')}${r.n > 1 ? ` · 한 번에 ${r.n}병` : ''}. 가방(I)에서 눌러 마셔요` }));
export const POTION_BY_ID = Object.fromEntries(POTIONS.map((r) => [r.id, r]));
// 약국 레벨마다 열리는 물약을 공사 창 안내에 적는다
POTIONS.forEach((r) => { const a = BUILDINGS.pharmacy.ages[Math.floor((r.lv - 1) / 5)]; (a.opens ??= []).push(`약제대: ${r.name} 만들기`); });
export const RECIPE_BY_ID = Object.fromEntries([...RECIPES, ...POTIONS].map((r) => [r.id, r]));
// 가방 칸: 물건 한 종류가 한 칸 (한 칸에 BAG_MAX 개까지). 처음 BAG_SLOTS 칸, 가방 Lv(bl) 마다 늘어난다. 도구는 칸을 쓰지 않는다
export const BAG_SLOTS = 20;
export const BAG_INF = 255; // 테스트 서버 /teacher 로 받는 끝없는 가방 (Player.bl 이 이 값이면 칸 제한 없음)
export const bagSlots = (bl = 0) => bl >= BAG_INF ? Infinity : BAG_SLOTS + RECIPES.reduce((s, r) => s + (r.bag && r.bag <= bl ? r.slots : 0), 0);
// 소모품 칸 (숫자 키 1~4)에 넣은 먹는 것은 가방 칸을 차지하지 않는다 (장비 창에 넣은 도구처럼)
// 열쇠 'pot:물약' · 'f:과일' · 'mush:연근' → 물건 id (먹을 수 없는 것이면 null)
export const useKeyId = (k) => {
  const m = /^(pot|f|mush):(.+)$/.exec(typeof k === 'string' ? k : '');
  if (!m) return null;
  const [, kind, id] = m;
  if (kind === 'pot') return POTION_BY_ID[id] ? id : null;
  return Object.hasOwn(FRUIT_HEAL, id) && (kind === 'mush') === !!MUSH_BY_ID[id] ? id : null;
};
const BAG_FREE = new WeakMap(); // 가방 → 소모품 칸에 넣은 물건 id 들
export const setBagFree = (bag, keys) => { BAG_FREE.set(bag, new Set((Array.isArray(keys) ? keys : []).map(useKeyId).filter(Boolean))); };
export const bagFree = (bag, id) => !!BAG_FREE.get(bag)?.has(id);
export const copyBagFree = (from, to) => { if (BAG_FREE.has(from)) BAG_FREE.set(to, BAG_FREE.get(from)); };
export const bagUsed = (bag) => { let n = 0; bag.forEach((v, id) => { if (v > 0 && !bagFree(bag, id)) n++; }); return n; };
// 그 물건을 더 넣을 수 있는 개수: 처음 넣는 종류인데 칸이 다 찼으면 0 (소모품 칸에 있는 것은 칸이 없어도 들어간다)
export function bagRoom(bag, id, bl = 0) {
  const have = bag.get(id) ?? 0;
  if (have <= 0 && !bagFree(bag, id) && bagUsed(bag) >= bagSlots(bl)) return 0;
  return Math.max(0, BAG_MAX - have);
}
// 가득 찬 까닭 (칸이 모자란지, 그 종류가 BAG_MAX 인지)
// 가방이 찼을 때 붙이는 안내: 마을 창고에 맡기거나 가방을 업그레이드
export const BAG_TIP = '광장 마을 창고에 맡기거나, 작업장에서 가방을 업그레이드해 봐요';
export const fullText = (bag, id, name = '이것') => `${(bag.get(id) ?? 0) > 0 ? `가방에 ${iga(name)} 가득 찼어요` : '가방 칸이 다 찼어요'}. ${BAG_TIP}`;
export const costText = (cost) => Object.entries(cost).map(([m, n]) => `${MATS[m].name} ${n}`).join(' · ');
// 만들 때 내는 돈: 상점(shopLv)이 아직 Lv1 이 아니면 0
export const makePrice = (r, shopLv = 0) => (shopLv >= 1 ? r.price ?? 0 : 0);
// 만들 수 없는 까닭 (만들 수 있으면 ''): { bag, own, lv: 학생 레벨, job, smith: 작업장 건물 레벨 0~5, shop: 상점 레벨, money: 가진 C }
// 작업장 Lv1(흔들어 모은 목재로 짓는다)에 도끼·곡괭이·몽둥이. 나머지는 반이 재료를 모아 작업장 레벨을 올려야 하나씩 열린다
// 2차 무기 제작법 (r.j2): 그 갈래 2차 전직 퀘스트의 무기 단계(마지막)에 와 있어야 만든다. 이미 그 2차 직업이면 (부서져서) 다시 만든다
export const job2MakeStep = (r, jq, js) => !!r.j2 && jq === r.j2 && JOB2[r.j2]?.steps[(js || 1) - 1]?.by === 'make';
export function cannotJob2Make(r, { job, lv, j2 = '', jq = '', js = 0 }) {
  const J = JOB2[r.j2];
  if (!J) return '없는 무기예요';
  if (j2) return j2 === r.j2 ? '' : `${J.name} 무기는 ${J.name}만 만들 수 있어요`;
  if (job !== J.base) return `${JOBS[J.base].name}의 2차 전직 무기예요`;
  if (lv < JOB2_LEVEL) return `Lv ${JOB2_LEVEL}에 2차 전직 퀘스트가 열려요`;
  if (jq !== r.j2) return `퀘스트 창(J)에서 ${J.name} 2차 전직 퀘스트를 골라야 만들 수 있어요`;
  if (!job2MakeStep(r, jq, js)) return `${J.name} 2차 전직 퀘스트 1·2단계를 먼저 마쳐요`;
  return '';
}
export const needSmith = (r) => `${r.pharm ? '약국이' : '작업장이'} ${lvGa(r.lv)} 되면 만들 수 있어요`;
// j2 · jq · js: 2차 직업 · 진행 중인 2차 전직 갈래 · 그 단계 (2차 무기 제작법만 본다, job2Recipe)
export function cannotMake(r, { bag, own, lv, job, smith = 0, shop = 0, money = 0, bl = 0, up = [], j2 = '', jq = '', js = 0, armors = [] }) {
  if (r.armor && armors.includes(r.armor)) return '이미 가지고 있어요';
  if (r.tool && own.includes(r.tool)) return up.includes(r.tool) ? `${eul(STONE_UP[r.tool].name)} 가지고 있어요` : '이미 가지고 있어요';
  if (r.up && up.includes(r.up)) return '이미 가지고 있어요';
  if (r.forJob && job !== r.forJob) return `${JOBS[r.forJob].name}만 만들 수 있어요`;
  if (r.bag && bl >= r.bag) return '이미 가지고 있어요';
  if (r.bag && bl < r.bag - 1) return `가방 Lv${r.bag - 1}부터 먼저 만들어요`; // 작업장 레벨보다 먼저 알려 준다
  if ((r.lv ?? 0) > smith) return needSmith(r);
  if (r.minLv && lv < r.minLv) return `내 레벨이 ${lvGa(r.minLv)} 되면 만들 수 있어요`;
  if (r.up && lv < (STONE_UP[r.up]?.lv ?? 0)) return `내 레벨이 ${lvGa(STONE_UP[r.up].lv)} 되면 만들 수 있어요`;
  if (r.needs && !own.includes(r.needs)) return r.needs === 'crossbow' ? '나무 석궁이 있어야 만들 수 있어요' : '나무 활이 있어야 만들 수 있어요. 활을 먼저 만들어요';
  if (r.job && lv < JOB_LEVEL) return `내 레벨이 Lv ${JOB_LEVEL}이 되면 만들 수 있어요. 만들면 ${iga(JOBS[r.job].name)} 돼요`;
  if (r.job && job && job !== r.job) return '직업을 이미 골랐어요. 다른 직업 무기는 만들 수 없어요';
  if (r.j2) { const why = cannotJob2Make(r, { job, lv, j2, jq, js }); if (why) return why; }
  for (const [m, n] of Object.entries(r.cost)) if (countMat(bag, m) < n) return LACK;
  if (money < makePrice(r, shop)) return `돈이 모자라요. ${makePrice(r, shop) - money}${MONEY} 더 모아 봐요`;
  return '';
}
// 작업대에서 닳은 도구·무기 고치기 (내구도는 화면이 세고, 남은 횟수 left 도 화면이 알려 준다): 그 도구를 만든 제작법(돌로 바꿨으면 돌 제작법)의 재료·값의 반에
// 닳은 비율(쓴 횟수 / 새것 횟수)을 곱한다 (올림: 조금만 닳았으면 재료 1개씩). 2차 무기도 제작법(JOB2 무기)으로 고친다. 제작법이 없는 것·새것·다 닳아 부서진 것은 고칠 수 없다
export const maxDuraOf = (tool, up = []) => (up.includes(tool) && STONE_UP[tool]?.dura) || TOOL_DURABILITY[tool];
export function repairRecipe(tool, up = [], left = 0) {
  const r = RECIPES.find((x) => (up.includes(tool) ? x.up : x.tool) === tool);
  const max = maxDuraOf(tool, up);
  if (!r || !Number.isInteger(left) || left <= 0 || left >= max) return null;
  const k = (max - left) / max / 2;
  return { name: up.includes(tool) ? STONE_UP[tool].name : r.name, price: Math.ceil((r.price ?? 0) * k), cost: Object.fromEntries(Object.entries(r.cost).map(([m, n]) => [m, Math.ceil(n * k)])) };
}
export function cannotRepair(tool, left, { bag, own, shop = 0, money = 0, up = [] }) {
  const r = own.includes(tool) && repairRecipe(tool, up, left);
  if (!r) return '고칠 수 없어요';
  for (const [m, n] of Object.entries(r.cost)) if (countMat(bag, m) < n) return LACK;
  if (money < makePrice(r, shop)) return `돈이 모자라요. ${makePrice(r, shop) - money}${MONEY} 더 모아 봐요`;
  return '';
}

// 가진 도구 목록: 서버 Player.own 은 쉼표로 이은 도구 이름 ('axe,net')
// 상점에 도구·무기 팔기 (2026-12-18): 만든 제작법(돌·곰발톱으로 바꿨으면 그 제작법) 값의 반, 공짜로 만든 것(도끼·곡괭이)도 5원
// 팔면 부서진 것처럼 가진 것·돌 바꿈·강화가 사라진다 (server/shop.js sellTool). 제작법이 없는 것은 null
export function toolSell(tool, up = []) {
  const r = RECIPES.find((x) => (up.includes(tool) ? x.up : x.tool) === tool);
  if (!r) return null;
  return { name: up.includes(tool) ? STONE_UP[tool].name : r.name, price: Math.max(5, Math.floor((r.price ?? 0) / 2)) };
}
export const ownList = (s) => String(s ?? '').split(',').filter((t) => TOOLS.includes(t) && t !== 'none');
export const ownText = (list) => [...new Set(list)].filter((t) => TOOLS.includes(t) && t !== 'none').join(',');
