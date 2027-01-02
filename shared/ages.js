// 마을 건물 레벨 Lv1~10. 학생들이 자라는 만큼 건축 재료와 건물 모습이 좋아진다 (docs/마을_건설_설계.md 2장 · docs/숲_사냥터_설계.md 7-2)
// Lv1~5 '나무 시대' 모습 = 들판 사냥터 (Lv1~20) 재료: 나무·돌을 캔 그대로 쓴다. 건물은 통나무로 짓는다.
// Lv6~10 '돌 시대' 모습 = 깊은 숲 사냥터 (Lv20~30) 재료만 쓴다: 숲 목재·숲 돌을 작업장에서 다듬은 판자·돌블록 · 숲 몬스터 부산물 …
// 시대를 넘기는 문은 따로 없다: Lv5 를 다 지으면 바로 Lv6 공사로 이어진다 (재료가 숲에서만 나오므로 숲을 연 학생이 가져와야 나아간다)
import { PLAN_BRIDGES } from './town-plan.js';
import { WOODS, WOOD_BY_ID, STONES, STONE_BY_ID, FLOWER_BY_ID, FRUITS, FOREST_FRUIT, FISH_BY_ID, BUG_BY_ID, FOSSIL_BY_ID, RELIC_BY_ID, MUSH_BY_ID, PLOTS, plotSign, plotBody, cafeTerraceSolid, penFences, STORE, DONATE, BRIDGE, riverCenterZ, RIVER_HALF_WIDTH, MONSTERS, MON_MAX_LV } from './world.js';
import { LOOT } from './loot.js';
import { eul } from './josa.js';

// 시대 = 건물 모습 묶음 (레벨 다섯 개씩). field: 그 재료가 나오는 사냥터 · lv: 사냥터 몬스터 레벨
export const AGES = [
  { n: 1, id: 'wood', name: '나무 시대', field: 'field', lv: [1, 20], look: '통나무 벽 · 나뭇가지·풀 지붕 · 돌 주춧돌' },
  { n: 2, id: 'stone', name: '돌 시대', field: 'forest', lv: [20, 40], look: '판자 벽 · 돌블록 기초와 굴뚝 · 나무 기와 지붕' },
];
export const ageOf = (n) => AGES[n - 1];

// 건축 재료 묶음: 재료 목록에는 낱개 id 대신 이 묶음을 쓴다 ('목재 300' = 흔한 목재 아무거나 300, '참나무 목재 30' = 참나무 목재만).
// 한 재료 목록에 묶음(목재)과 그 안의 낱개 종류(참나무 목재)를 함께 넣지 않는다 (같은 물건을 두 번 센다)
// age: 1 = 마을·들판 재료 (Lv1~5 공사) · 2 = 깊은 숲 재료 (Lv6~10 공사). has(id): 가방의 물건 id 가 이 묶음에 들어가는지
// 들판 전용 단풍나무 목재는 '목재'에 안 들어간다 (단풍나무에서 나온 단단한 원목·고목은 마을 것과 같은 물건이다)
// 깊은 숲 목재(숲 참나무·전나무, forest)는 '목재'·'단단한 원목'·'고목' 어디에도 안 들어간다: 시설 Lv6~10 에 종류 이름으로만 쓴다
const FOREST_LOOT = new Set(['dotori', 'gosum', 'beoseot', 'ikki', 'gaeguri', 'bueong', 'bandi', 'saseum', 'neukdae', 'mulgam', 'udu', 'daram', 'eomgom', 'somgeum', 'ureong', 'mulpul', 'gamul', 'waegari', 'meok', 'jangeo', 'geobuk', 'geomi', 'manyeon', 'dukkeobi', 'akeo', 'yeou', 'jeongal', 'seonin', 'ttat', 'domabaem', 'sapo', 'doksuri', 'sanyang', 'kobeura', 'soettong', 'jakal', 'mira', 'sphinx', 'sorage', 'julja', 'gaemi', 'parao']); // 깊은 숲·안개 늪 몬스터·보스 (부산물이 age 2)
const wood = (rarity) => (id) => WOOD_BY_ID[id]?.rarity === rarity && id !== 'branch' && !WOOD_BY_ID[id].forest && !WOOD_BY_ID[id].desert && !WOOD_BY_ID[id].mount && !(rarity === 'common' && WOOD_BY_ID[id].field);
export const MATS = {
  branch: { name: '나뭇가지', age: 1, has: (id) => id === 'branch' },
  wood: { name: '목재', age: 1, has: wood('common') }, // 참나무·소나무·복숭아나무 목재 (자작나무·단풍나무는 들판 전용이라 빠짐)
  hardwood: { name: '단단한 원목', age: 1, has: wood('uncommon') },
  oldwood: { name: '고목', age: 1, has: wood('rare') },
  goldwood: { name: '황금 나무', age: 1, has: (id) => id === 'goldwood' },
  // 나무 종류마다 (참나무 oak · 소나무 pine · 복숭아나무 peachwood · 들판 전용 단풍나무 maple·자작나무 birch): 건물·도구마다 다른 나무를 쓴다 (들판 것은 Lv2 공사부터, 30개까지)
  ...Object.fromEntries(WOODS.filter((w) => w.rarity === 'common' && w.tree).map((w) => [w.id, { name: w.name, age: w.desert || w.mount ? 3 : w.forest ? 2 : 1, has: (id) => id === w.id }])), // 숲 참나무 foak · 전나무 fir 는 2
  stone: { name: '돌멩이', age: 1, has: (id) => STONE_BY_ID[id]?.rarity === 'common' && !STONE_BY_ID[id].field && !STONE_BY_ID[id].forest && !STONE_BY_ID[id].desert && !STONE_BY_ID[id].mount }, // 회색·붉은·검은 돌멩이 아무거나 (들판 부싯돌·숲 돌은 빼고)
  // 돌멩이 종류마다 (graystone · redstone · darkstone · 들판 전용 부싯돌 flint). 회색 돌멩이의 물건 id 는 예전 그대로 'stone'
  ...Object.fromEntries(STONES.filter((t) => t.rarity === 'common').map((t) => [t.id === 'stone' ? 'graystone' : t.id, { name: t.name, age: t.desert || t.mount ? 3 : t.forest ? 2 : 1, has: (id) => id === t.id }])), // 이끼 돌 mossstone · 푸른 빛돌 glowstone 은 2
  shinystone: { name: '반짝이는 돌', age: 1, has: (id) => id === 'shinystone' },
  // 곡괭이로 바위를 찍으면 가끔 나오는 광석 (shared/world.js ORE_ODDS): 제련소에서 무기·방어구를 강화하는 재료 (shared/forge.js)
  ironore: { name: '철광석', age: 1, has: (id) => id === 'ironore' },
  goldore: { name: '금광석', age: 1, has: (id) => id === 'goldore' },
  flower: { name: '꽃', age: 1, has: (id) => !!FLOWER_BY_ID[id] },
  fruit: { name: '과일', age: 1, has: (id) => FRUITS.includes(id) },
  // 낚시·곤충 채집·화석 캐기로 얻는 것 (아무 종류나). 도구가 작업장 레벨 따라 열리므로 그 뒤 레벨 공사에만 쓴다 (MAT_FROM)
  fish: { name: '물고기', age: 1, has: (id) => ['river', 'sea'].includes(FISH_BY_ID[id]?.where) }, // 숲 샘 계곡·늪·오아시스 물고기는 빼고
  bug: { name: '곤충', age: 1, has: (id) => !!BUG_BY_ID[id] && !BUG_BY_ID[id].forest && !BUG_BY_ID[id].desert && !BUG_BY_ID[id].mount }, // 숲·사막·설산 곤충은 빼고
  fossil: { name: '화석', age: 1, has: (id) => !!FOSSIL_BY_ID[id] },
  // 몬스터 부산물 (shared/loot.js): 깃털 세 가지는 '깃털' 하나로, 나머지는 몬스터마다 하나씩
  feather: { name: '깃털', age: 1, has: (id) => LOOT.some((l) => l.mat === 'feather' && l.id === id) },
  ...Object.fromEntries(LOOT.filter((l) => l.mat !== 'feather').map((l) => [l.mat, { name: l.name, age: FOREST_LOOT.has(l.mon) ? 2 : 1, has: (id) => id === l.id }])),
  // ── 깊은 숲 재료 (age 2): Lv6~10 공사에만 쓴다 ──
  fwood: { name: '숲 목재', age: 2, has: (id) => WOOD_BY_ID[id]?.forest && WOOD_BY_ID[id].rarity === 'common' }, // 숲 참나무·전나무 목재 (판자를 다듬는 재료)
  fhard: { name: '단단한 숲 원목', age: 2, has: (id) => WOOD_BY_ID[id]?.forest && WOOD_BY_ID[id].rarity === 'uncommon' },
  fold: { name: '숲 고목', age: 2, has: (id) => WOOD_BY_ID[id]?.forest && WOOD_BY_ID[id].rarity === 'rare' },
  fstone: { name: '숲 돌', age: 2, has: (id) => !!STONE_BY_ID[id]?.forest }, // 이끼 돌·푸른 빛돌 (돌블록을 다듬는 재료)
  acorn: { name: '도토리', age: 2, has: (id) => id === FOREST_FRUIT },
  mush: { name: '버섯', age: 2, has: (id) => !!MUSH_BY_ID[id] && !MUSH_BY_ID[id].glow && !MUSH_BY_ID[id].swamp && !MUSH_BY_ID[id].desert && !MUSH_BY_ID[id].mount }, // 느타리·표고·싸리버섯
  reed: { name: '늪 풀', age: 2, has: (id) => !!MUSH_BY_ID[id]?.swamp }, // 부들·연꽃·연근 (안개 늪 Lv30~): 상점·마을회관·가구 공방 Lv10 공사. 늪은 숲을 다 지나야 열리므로 그 앞 공사에는 쓰지 않는다 (2027-01-02, 전에는 Lv7·8)
  glowmush: { name: '빛버섯', age: 2, has: (id) => !!MUSH_BY_ID[id]?.glow }, // 반딧불 숲속에만
  fbug: { name: '숲 곤충', age: 2, has: (id) => !!BUG_BY_ID[id]?.forest },
  cfish: { name: '계곡·늪 물고기', age: 2, has: (id) => FISH_BY_ID[id]?.where === 'creek' || FISH_BY_ID[id]?.where === 'swamp' },
  // 작업장에서 다듬는다 (숲 목재 3 → 판자 1, 숲 돌 3 → 돌블록 1). 마을 나무·돌로는 못 만든다 (그러면 숲에 안 가도 되므로)
  plank: { name: '판자', age: 2, has: (id) => id === 'plank', from: { fwood: 3 } },
  stoneblock: { name: '돌블록', age: 2, has: (id) => id === 'stoneblock', from: { fstone: 3 } },
  // ── 모래바람 사막 재료 (age 3: 아직 쓰는 건물이 없다. AGES 에 셋째 시대가 생기면 거기서 쓴다) ──
  dwood: { name: '사막 목재', age: 3, has: (id) => !!WOOD_BY_ID[id]?.desert && WOOD_BY_ID[id].rarity === 'common' }, // 야자나무·가시나무 목재
  dhard: { name: '단단한 사막 원목', age: 3, has: (id) => id === 'dhard' },
  dold: { name: '사막 고목', age: 3, has: (id) => id === 'dold' },
  dstone: { name: '사막 돌', age: 3, has: (id) => !!STONE_BY_ID[id]?.desert }, // 사암·노을 돌
  cactus: { name: '선인장 열매', age: 3, has: (id) => id === 'cactus_fruit' }, // 선인장 가시(몬스터 부산물)는 spine
  relic: { name: '유물 조각', age: 3, has: (id) => !!RELIC_BY_ID[id]?.desert },
  dbug: { name: '사막 곤충', age: 3, has: (id) => !!BUG_BY_ID[id]?.desert },
  ofish: { name: '오아시스 물고기', age: 3, has: (id) => FISH_BY_ID[id]?.where === 'oasis' },
  // ── 눈꽃 설산 재료 (age 3: 사막 재료와 같은 시대. 방어구 '설산' 등급이 쓴다) ──
  mwood: { name: '설산 목재', age: 3, has: (id) => !!WOOD_BY_ID[id]?.mount && WOOD_BY_ID[id].rarity === 'common' }, // 눈 자작나무·눈잣나무 목재
  mhard: { name: '단단한 설산 원목', age: 3, has: (id) => id === 'mhard' },
  mold: { name: '설산 고목', age: 3, has: (id) => id === 'mold' },
  mstone: { name: '얼음돌', age: 3, has: (id) => !!STONE_BY_ID[id]?.mount }, // 흰 얼음돌·푸른 얼음돌
  berry: { name: '겨울딸기', age: 3, has: (id) => id === 'winter_berry' },
  icefind: { name: '얼음 속 보물', age: 3, has: (id) => !!RELIC_BY_ID[id]?.mount },
  mbug: { name: '설산 곤충', age: 3, has: (id) => !!BUG_BY_ID[id]?.mount },
  ifish: { name: '얼음 구멍 물고기', age: 3, has: (id) => FISH_BY_ID[id]?.where === 'ice' },
  // 돈 (가방이 아니라 Player.c 에서 낸다): 상점이 서면 공사 단계마다 함께 낸다 (siteStep)
  coin: { name: '돈', age: 1, has: () => false },
};
// 작업장에서 다듬어 만드는 물건 (가방에 들어간다)
export const CRAFTED = [
  { id: 'plank', name: '판자', color: 0xd9a86c, icon: '🟫' },
  { id: 'stoneblock', name: '돌블록', color: 0xb8b2a6, icon: '🧱' },
];
export const CRAFT_BY_ID = Object.fromEntries(CRAFTED.map((c) => [c.id, c]));
// 낱개 물건 id → 묶음 이름 (없으면 null)
export const matOf = (id) => Object.keys(MATS).find((k) => MATS[k].has(id)) ?? null;
console.assert([...FOREST_LOOT].every((k) => MONSTERS[k] && LOOT.some((l) => l.mon === k)), 'ages: 깊은 숲 부산물');
console.assert(WOOD_BY_ID.oak && WOOD_BY_ID.pine && WOOD_BY_ID.birch && WOOD_BY_ID.peachwood && WOOD_BY_ID.maple && STONE_BY_ID.flint && STONE_BY_ID.stone && STONE_BY_ID.redstone && STONE_BY_ID.darkstone && STONE_BY_ID.shinystone, 'ages: 재료 id 가 world.js 와 맞아야 함');

// 마을 건물 공사. 단계(= 레벨)마다 [묶음, 양]을 다 채우면 한 레벨 오른다.
// ages[0] 나무 시대 Lv1~5 · ages[1] 돌 시대 Lv6~10 (steps 5개씩). 레벨이 오를 때마다 opens 의 기능이 하나씩 열린다
//   (Lv1 부터 건물이 서고, Lv10 이면 완성. 다리는 Lv5 가 끝). '(준비 중)' 은 아직 게임에 없는 기능이다
// 키는 shared/world.js PLOTS 의 id. 양은 30명 기준 첫 값 (한 수업에 한 단계쯤), 해 보고 맞춘다
export const WOOD_LEVELS = 5; // 나무 시대 건물 레벨 끝 (시대마다 레벨 수)
export const MAX_LEVEL = 10; // 건물 레벨 끝
// 시대마다 단계 이름: 나무 시대 Lv1~5 · 돌 시대 Lv6~10
export const stepNames = (age, id) => BUILDINGS[id].ages[age - 1].steps.map((_, i) => `Lv${(age - 1) * WOOD_LEVELS + i + 1}`);
// 이 건물이 레벨마다 여는 것 (Lv1 부터 차례로, 다리는 다섯 개)
export const opensOf = (id) => BUILDINGS[id].ages.flatMap((a) => a.opens ?? []);
// 나무 시대 레벨 공사에 이 재료를 처음 쓸 수 있는 단계 번호 (0 = Lv1 공사). 작업장 Lv n 이 n 번째 도구를 열고,
// 마을회관 Lv n+1 공사는 작업장 Lv n 이 먼저라서, 단계 s 공사 때는 작업장이 늘 Lv s 이상이다:
// 삽(작업장 Lv2) → 화석 · 잠자리채(Lv3) → 곤충 · 낚싯대(Lv4) → 물고기. 몬스터 부산물은 몬스터 레벨이 오르는 순서
// 다리는 마을회관을 기다리지 않으므로 여기 든 재료를 안 쓴다. 표에 없는 재료(나무·돌·꽃·과일·솜털·깃털)는 처음부터
// 들판 전용 재료(단풍나무 목재 maple · 자작나무 목재 birch · 부싯돌 flint)는 들판에 가야 얻으므로 Lv2 공사부터 쓴다
export const MAT_FROM = { maple: 1, birch: 1, flint: 1, lead: 1, spring: 1, crayon: 1, fossil: 2, eraser: 2, bug: 3, whisker: 3, fish: 4, ironcase: 4 };
// 돌 시대(Lv6~10) 공사에 이 숲 재료를 처음 쓸 수 있는 단계 번호 (0 = Lv6 공사): 레벨이 오를수록 깊은 구역 재료가 나온다
// Lv6 숲 어귀 (숲 참나무·이끼 돌·도토리·버섯·다람쥐·고슴도치·버섯 지우개) → Lv7~8 이끼 골짜기 (전나무·이끼 나무자·개굴이·부엉이·샘 물고기, Lv8 물감통 대장)
// → Lv9~10 반딧불 숲속 (푸른 빛돌·빛버섯·고목·반딧불이·사슴벌레·늑대, Lv10 우두머리 늑대·던전 보스 둘)
export const FOREST_FROM = { fir: 1, moss: 1, frogegg: 1, owl: 1, cfish: 1, paint: 2, glowstone: 3, glowmush: 3, fold: 3, glow: 3, pincer: 3, wolf: 3, mane: 4, goldacorn: 4, momfur: 4 };
// 레벨마다 드는 양이 늘고(Lv1 ≈ 10~90 → Lv5 ≈ 150~380), 레벨이 오를수록 낚시·채집·화석·사냥 재료가 섞인다
const BRIDGE_WOOD = { look: '통나무 다리', steps: [{ oak: 40 }, { oak: 40, pine: 40, darkstone: 30 }, { hardwood: 30, branch: 50, graystone: 50, fluff: 15 }, { oak: 100, darkstone: 40, graystone: 40, feather: 20 }, { wood: 100, hardwood: 40, oldwood: 4, flower: 60, fruit: 30 }],
  opens: ['강 건너기 (다리가 생겨요)', '난간 · 다리 위에서 낚시 (준비 중)', '다리 등불 (준비 중)', '쉼터 의자 (준비 중)', '꽃 장식 · 기념 표지판 (준비 중)'] };
export const BUILDINGS = {
  bridgeW: { name: '서쪽 다리', ages: [BRIDGE_WOOD] }, // 다리는 Lv5 가 끝
  bridgeE: { name: '동쪽 다리', ages: [BRIDGE_WOOD] }, // 다리는 Lv5 가 끝
  shop: { name: '상점', ages: [
    { look: '통나무 가판대 + 천막', steps: [{ pine: 30, graystone: 10 }, { pine: 50, birch: 30, branch: 30, fruit: 15, flower: 15 }, { pine: 50, oak: 50, graystone: 30, redstone: 30, fluff: 20, crayon: 10 }, { birch: 30, peachwood: 110, maple: 25, hardwood: 20, spring: 15, fossil: 5, bug: 15 }, { wood: 120, oldwood: 5, graystone: 40, redstone: 40, fluff: 30, fossil: 8, bug: 15, fish: 20 }],
      opens: ['계산대: 과일·꽃·몬스터 부산물 팔기', '곤충 팔기', '물고기 팔기', '꽃씨 사기', '화석 팔기'] },
    { look: '판자 가게 (진열창)', steps: [{ plank: 50, foak: 30, acorn: 20, mush: 20 }, { plank: 60, stoneblock: 30, fir: 30, fbug: 10, spore: 15, squirrel: 10 }, { plank: 80, stoneblock: 40, cfish: 15, frogegg: 15, fhard: 15 }, { plank: 90, stoneblock: 60, glowstone: 30, glowmush: 20, glow: 15 }, { plank: 120, stoneblock: 80, fold: 5, wolf: 20, paint: 2, goldacorn: 2, reed: 15 }],
      opens: ['숲 곤충·계곡 물고기 팔기 (준비 중)', '진열창 (준비 중)', '숲 씨앗 사기 (준비 중)', '빛나는 물건 팔기 (준비 중)', '특별 할인 날 (준비 중)'] },
  ] },
  smithy: { name: '작업장', ages: [
    { look: '돌 화덕 + 통나무 지붕 작업장', steps: [{ wood: 30 }, { oak: 35, pine: 35, darkstone: 30, redstone: 30, lead: 10 }, { darkstone: 60, redstone: 60, flint: 20, hardwood: 15, fluff: 15, spring: 15, fossil: 3 }, { oak: 90, birch: 30, graystone: 40, darkstone: 40, spring: 20, eraser: 15, bug: 10 }, { stone: 100, flint: 40, maple: 30, shinystone: 15, hardwood: 30, oldwood: 4, lead: 20, eraser: 25, whisker: 15, fossil: 6, fish: 15 }],
      opens: ['작업대: 나무 도끼·곡괭이·몽둥이 · 직업 무기(Lv10에 직업 고르기)·화살 만들기', '나무 삽 만들기', '나무 잠자리채 · 곰 무기 만들기(전직한 뒤 Lv20)', '나무 낚싯대 만들기', '모험가 배낭 · 곰 배낭 만들기'] },
    { look: '돌블록 굴뚝 작업장', steps: [{ stoneblock: 50, mossstone: 30, foak: 30, quill: 20 }, { stoneblock: 60, plank: 40, fhard: 20, moss: 20 }, { stoneblock: 80, plank: 50, fir: 40, owl: 15, paint: 2 }, { stoneblock: 100, glowstone: 40, pincer: 20, fold: 4 }, { stoneblock: 120, plank: 80, wolf: 25, glow: 20, mane: 3 }],
      opens: ['숲 나무 도구 (준비 중)', '돌 도구 (준비 중)', '높은 등급 무기 (준비 중)', '빛나는 화살 (준비 중)', '전설 무기 (준비 중)'] },
  ] },
  townhall: { name: '마을회관', ages: [
    { look: '큰 통나무집 (종탑)', steps: [{ oak: 30, pine: 30, graystone: 30 }, { oak: 90, birch: 30, graystone: 40, redstone: 40, fluff: 15 }, { oak: 70, pine: 50, birch: 30, peachwood: 50, maple: 30, hardwood: 30, lead: 20, fossil: 5 }, { graystone: 70, redstone: 70, darkstone: 70, flint: 40, hardwood: 30, feather: 40, eraser: 20, bug: 15 }, { wood: 150, oldwood: 8, shinystone: 15, flower: 60, fruit: 40, feather: 40, whisker: 20, fossil: 8, fish: 20 }],
      opens: ['꾸미기 창구: 통나무 벤치·그루터기 의자·꽃상자·이정표', '가로등(횃불·통나무 등불) · 등받이 벤치 · 둥근 돌 화단', '우물 · 모닥불 자리 · 꽃 벤치', '그네 · 시소 · 허수아비 · 꽃 아치 · 반딧불 등불', '해시계 · 반 깃발대 · 반짝이 등불'] }, // 꾸밈은 shared/decor.js
    { look: '판자 벽 + 돌 기초 회관 (종탑)', steps: [{ plank: 60, stoneblock: 40, foak: 40, acorn: 30, squirrel: 15, quill: 15 }, { plank: 80, stoneblock: 60, fir: 40, moss: 20, mush: 30, fhard: 20, spore: 15 }, { plank: 100, stoneblock: 80, owl: 30, frogegg: 20, cfish: 15, paint: 3 }, { plank: 120, stoneblock: 100, glowstone: 40, glow: 25, pincer: 15, fold: 5 }, { plank: 150, stoneblock: 120, glowmush: 30, wolf: 25, mane: 3, goldacorn: 3, momfur: 3, reed: 20 }],
      opens: ['돌 꾸밈 (준비 중)', '종탑 종 (준비 중)', '분수 (준비 중)', '빛나는 꾸밈 (준비 중)', '마을 축제 (준비 중)'] },
  ] },
  workshop: { name: '가구 공방', ages: [
    { look: '통나무 오두막 공방', steps: [{ pine: 60 }, { birch: 30, pine: 50, branch: 30, lead: 10 }, { birch: 30, peachwood: 70, maple: 20, hardwood: 20, spring: 15, fossil: 3 }, { oak: 50, peachwood: 50, maple: 40, spring: 15, crayon: 15, eraser: 20, bug: 10 }, { wood: 120, hardwood: 30, oldwood: 6, eraser: 20, whisker: 10, fish: 10 }],
      // 우리 집 (shared/house.js): 공방 레벨마다 짓는 자리가 넓어지고 부품·가구가 열린다 (docs/우리집_짓기_설계.md 6장)
      opens: ['집 터 받기 · 첫 오두막 · 의자', '창문 · 책상 · 꽃 화분 · 집 넓히기', '침대 · 화석 진열대 · 통나무 지붕 · 집 넓히기', '옷장 · 곤충 표본 · 마당 꾸미기 · 집 넓히기', '어항 · 반짝이 조명 · 원목 벽 · 곰 인형 · 곰털 깔개 · 집 다 넓히기'] },
    { look: '판자 공방 (큰 작업대)', steps: [{ plank: 50, foak: 40, acorn: 15, squirrel: 15 }, { plank: 70, fir: 40, fhard: 15, mush: 20 }, { plank: 80, stoneblock: 30, moss: 25, frogegg: 15, fbug: 10, spore: 15 }, { plank: 100, stoneblock: 40, fold: 4, glow: 20, glowmush: 15 }, { plank: 130, stoneblock: 50, wolf: 20, pincer: 15, momfur: 2, reed: 15 }],
      opens: ['숲 나무 가구 (준비 중)', '이층 집 (준비 중)', '돌 벽난로 (준비 중)', '빛나는 조명 (준비 중)', '엄마곰 인형 (준비 중)'] },
  ] },
  board: { name: '마을 게시판', ages: [
    { look: '통나무 기둥 게시판', steps: [{ pine: 10 }, { pine: 20, branch: 20, lead: 10 }, { birch: 30, graystone: 15, lead: 15, crayon: 10 }, { oak: 40, graystone: 30, crayon: 15, bug: 5 }, { branch: 40, feather: 20, lead: 20, crayon: 20, fossil: 3 }],
      opens: ['선생님 공지 · 마을 소식', '반 목표 (준비 중)', '반 투표 (준비 중)', '칭찬 쪽지 (준비 중)', '이번 주 기록판 (준비 중)'] /* 공지·소식은 shared/board.js */ },
    { look: '지붕 달린 판자 게시판', steps: [{ plank: 15, foak: 10 }, { plank: 20, fir: 15, owl: 5 }, { plank: 25, stoneblock: 10, moss: 10, owl: 10 }, { plank: 30, stoneblock: 15, glow: 10, glowmush: 5 }, { plank: 40, stoneblock: 20, wolf: 10, paint: 1 }],
      opens: ['깊은 숲 기록판 (준비 중)', '반 목표 두 개 한꺼번에 (준비 중)', '사진 붙이기 (준비 중)', '밤에 빛나는 게시판 (준비 중)', '명예의 전당 (준비 중)'] },
  ] },
  seed: { name: '꽃집', ages: [
    { look: '통나무 꽃 수레', steps: [{ peachwood: 20, flower: 10 }, { birch: 30, branch: 25, flower: 20, fluff: 10 }, { peachwood: 30, birch: 30, flower: 30, fruit: 10, crayon: 15 }, { redstone: 40, maple: 20, flower: 40, crayon: 20, bug: 20 }, { shinystone: 5, flower: 80, fruit: 30, crayon: 25, bug: 15 }],
      opens: ['꽃씨 팔기 (꽃집 안 계산대 · 랙돌)', '꽃 사 주기 (준비 중)', '꽃다발 만들기 (준비 중)', '화분 만들기 (준비 중)', '희귀한 꽃씨 (준비 중)'] },
    { look: '판자 꽃집 (유리 온실)', steps: [{ plank: 30, mush: 20, acorn: 15 }, { plank: 40, stoneblock: 15, mush: 30, spore: 15 }, { plank: 50, stoneblock: 20, moss: 20, fbug: 15, frogegg: 10 }, { plank: 60, stoneblock: 30, glowmush: 30, glow: 15 }, { plank: 70, stoneblock: 40, glowmush: 30, fbug: 20, goldacorn: 2 }],
      opens: ['버섯 화분 (준비 중)', '온실 (준비 중)', '이끼 정원 (준비 중)', '빛버섯 화분 (준비 중)', '황금 꽃씨 (준비 중)'] },
  ] },
  orchard: { name: '공동 과수원', ages: [
    { look: '나뭇가지 울타리 과수원', steps: [{ branch: 30 }, { peachwood: 40, branch: 30, fruit: 10 }, { peachwood: 40, oak: 40, fruit: 25, fluff: 10 }, { graystone: 30, redstone: 30, fruit: 40, bug: 15 }, { hardwood: 20, fruit: 60, flower: 30, feather: 10, bug: 10 }],
      opens: ['과일나무 1그루 (준비 중)', '함께 물 주기 (준비 중)', '과일나무 더 (준비 중)', '다른 과일 (준비 중)', '황금 과일 (준비 중)'] },
    { look: '돌담 과수원 + 물레방아', steps: [{ plank: 30, acorn: 30, foak: 20 }, { plank: 40, stoneblock: 20, acorn: 40, squirrel: 15 }, { stoneblock: 40, cfish: 10, frogegg: 15, moss: 15 }, { plank: 50, stoneblock: 40, fbug: 15, glowstone: 20 }, { plank: 60, stoneblock: 50, acorn: 60, goldacorn: 3 }],
      opens: ['도토리나무 (준비 중)', '물레방아 (준비 중)', '연못 (준비 중)', '반딧불 과수원 (준비 중)', '황금 도토리나무 (준비 중)'] },
  ] },
  museum: { name: '박물관', ages: [
    { look: '통나무 전시 오두막', steps: [{ oak: 50, graystone: 30 }, { oak: 70, birch: 30, graystone: 30, darkstone: 30, feather: 15 }, { birch: 30, pine: 90, hardwood: 20, lead: 10, crayon: 10, fossil: 8 }, { shinystone: 10, darkstone: 40, redstone: 40, flint: 30, eraser: 15, fossil: 10, bug: 20 }, { oldwood: 4, shinystone: 10, whisker: 10, fossil: 12, bug: 15, fish: 25, ironcase: 3 }],
      opens: ['물고기 기증 · 해양관 (박물관 안 나비)', '곤충 기증 · 곤충관', '화석 기증 · 화석관', '몬스터 부산물 전시 (준비 중)', '보스 전시관 (준비 중)'] },
    { look: '돌블록 박물관 (기둥 입구)', steps: [{ stoneblock: 60, mossstone: 30, squirrel: 10, quill: 10, spore: 10 }, { stoneblock: 80, plank: 30, moss: 15, frogegg: 15, fbug: 10 }, { stoneblock: 100, plank: 40, owl: 15, cfish: 20, paint: 3 }, { stoneblock: 120, glowstone: 40, glow: 15, pincer: 15, fbug: 15 }, { stoneblock: 150, wolf: 15, mane: 3, goldacorn: 3, momfur: 3 }],
      opens: ['숲 몬스터 전시 (준비 중)', '숲 곤충 전시 (준비 중)', '계곡 물고기 수조 (준비 중)', '반딧불 전시실 (준비 중)', '숲 보스 전시관 (준비 중)'] },
  ] },
  salon: { name: '미용실', ages: [
    { look: '통나무 미용실 (큰 거울)', steps: [{ oak: 30, graystone: 15 }, { birch: 30, peachwood: 40, flower: 20, fluff: 10 }, { peachwood: 40, pine: 40, redstone: 30, flower: 30, crayon: 10 }, { birch: 30, oak: 20, maple: 20, shinystone: 5, flower: 40, feather: 15, bug: 10 }, { wood: 100, hardwood: 20, shinystone: 10, flower: 60, feather: 20, fish: 10 }],
      opens: ['미용실 의자: 머리 모양·머리색 · 눈·코·입 바꾸기', '의자 둘 (준비 중)', '머리 장식 (준비 중)', '새 머리 모양 (준비 중)', '반짝 염색 (준비 중)'] },
    { look: '판자 미용실 (회전 간판)', steps: [{ plank: 40, foak: 20, mush: 15, squirrel: 10 }, { plank: 50, stoneblock: 20, fir: 30, spore: 15 }, { plank: 60, stoneblock: 30, owl: 20, frogegg: 10 }, { plank: 70, stoneblock: 40, glowstone: 20, glow: 20, glowmush: 10 }, { plank: 90, stoneblock: 50, wolf: 20, mane: 2 }],
      opens: ['숲 머리 장식 (준비 중)', '새 머리 모양 (준비 중)', '깃털 장식 (준비 중)', '빛나는 염색 (준비 중)', '늑대 갈기 머리 (준비 중)'] },
  ] },
  clothes: { name: '옷가게', ages: [
    { look: '통나무 옷가게 (진열창)', steps: [{ pine: 30, graystone: 15, fluff: 5 }, { pine: 40, birch: 30, fluff: 15, flower: 15 }, { birch: 30, peachwood: 50, redstone: 30, fluff: 20, crayon: 10 }, { oak: 50, maple: 20, shinystone: 5, fluff: 25, feather: 15, bug: 10 }, { wood: 100, hardwood: 20, shinystone: 10, fluff: 40, feather: 25, fish: 10 }],
      opens: ['옷 진열 · 피팅룸 · 옷 사기 (집 옷장에 모아요)', '진열대 더 (준비 중)', '옷 맞춤 색 (준비 중)', '특별한 옷 (준비 중)', '패션쇼 (준비 중)'] },
    { look: '판자 옷가게 (큰 쇼윈도)', steps: [{ plank: 40, foak: 20, squirrel: 15 }, { plank: 50, stoneblock: 20, fir: 30, quill: 15, owl: 10 }, { plank: 60, stoneblock: 30, owl: 20, moss: 15 }, { plank: 70, stoneblock: 40, glow: 20, pincer: 10, fold: 3 }, { plank: 90, stoneblock: 50, wolf: 30, momfur: 3 }],
      opens: ['숲 옷 (준비 중)', '깃털 모자 (준비 중)', '이끼 망토 (준비 중)', '빛나는 옷 (준비 중)', '곰털 외투 (준비 중)'] },
  ] },
  // 약국: 과일·꽃·버섯·몬스터 재료로 회복 물약을 만든다 (shared/shop.js POTIONS · 레벨마다 물약이 하나씩 열린다)
  pharmacy: { name: '약국', ages: [
    { look: '통나무 약초 오두막 (물약 간판)', steps: [{ peachwood: 25, graystone: 10, fruit: 5 }, { birch: 30, peachwood: 40, flower: 20, fluff: 10 }, { pine: 50, birch: 30, redstone: 30, fruit: 20, crayon: 10 }, { oak: 50, maple: 20, shinystone: 5, flower: 40, spring: 15, bug: 10 }, { wood: 100, hardwood: 20, shinystone: 10, fruit: 40, flower: 40, fish: 10 }],
      opens: null }, // 아래에서 POTIONS 로 채운다 (shared/shop.js)
    { look: '판자 약국 (유리 약장)', steps: [{ plank: 40, foak: 20, acorn: 20, mush: 15 }, { plank: 50, stoneblock: 20, mush: 30, spore: 15 }, { plank: 60, stoneblock: 30, moss: 20, frogegg: 15 }, { plank: 70, stoneblock: 40, glowmush: 20, glow: 15 }, { plank: 90, stoneblock: 50, glowmush: 30, goldacorn: 2 }],
      opens: null },
  ] },
  // 제련소: 닳은 무기·도구 고치기 · 무기·방어구 강화 (shared/forge.js · 레벨마다 강화 한도가 +2 씩 오른다)
  forge: { name: '제련소', ages: [
    { look: '돌 용광로 + 통나무 지붕 제련소', steps: [{ graystone: 30, darkstone: 20, pine: 20 }, { darkstone: 40, redstone: 40, oak: 30, ironore: 5 }, { graystone: 50, darkstone: 50, hardwood: 15, flint: 20, ironore: 10, spring: 10 }, { darkstone: 70, redstone: 50, hardwood: 25, ironore: 15, goldore: 3, eraser: 15 }, { stone: 120, oldwood: 4, shinystone: 15, ironore: 20, goldore: 6, whisker: 15 }],
      opens: ['제련대: 닳은 무기·도구 고치기 · 무기·방어구 강화 +2까지', '강화 +4까지', '강화 +6까지', '강화 +8까지', '강화 +10까지'] }, // 한도는 shared/forge.js enhCap
    { look: '돌블록 큰 용광로 제련소', steps: [{ stoneblock: 50, mossstone: 30, foak: 20, quill: 10 }, { stoneblock: 60, plank: 30, fhard: 15, moss: 10 }, { stoneblock: 80, plank: 40, fir: 30, owl: 10 }, { stoneblock: 100, glowstone: 30, pincer: 15, fold: 3 }, { stoneblock: 120, plank: 60, wolf: 20, mane: 2 }],
      opens: ['강화 한도 그대로 · 숲 재료 강화 (준비 중)', '보호 주문서 (준비 중)', '빛나는 강화 (준비 중)', '세트 강화 (준비 중)', '전설 강화 (준비 중)'] },
  ] },
  // 미술관: 박물관 바로 북쪽. 안 이젤에서 학생마다 그림 한 장 (직접 그리기 · 사진 올리기)을 벽 액자에 건다 (shared/gallery.js · server/gallery.js)
  gallery: { name: '미술관', ages: [
    { look: '크림색 통나무 미술관 (팔레트 간판)', steps: [{ pine: 40, graystone: 20, flower: 10 }, { birch: 40, peachwood: 40, flower: 20, crayon: 10 }, { pine: 60, birch: 30, redstone: 30, crayon: 15, feather: 10 }, { oak: 50, maple: 30, shinystone: 5, flower: 40, crayon: 20, eraser: 10 }, { wood: 100, hardwood: 20, shinystone: 10, flower: 60, crayon: 25, bug: 15 }],
      opens: ['이젤: 내 그림 그리기 · 사진 올리기 → 벽 액자에 걸기', '액자 장식 (준비 중)', '이달의 그림 (준비 중)', '작가 이름표 (준비 중)', '특별 전시 (준비 중)'] },
    { look: '흰 돌 미술관 (큰 유리창)', steps: [{ plank: 40, stoneblock: 30, foak: 20, quill: 10 }, { plank: 50, stoneblock: 40, fir: 30, spore: 15 }, { plank: 60, stoneblock: 50, owl: 20, moss: 15, paint: 2 }, { plank: 70, stoneblock: 60, glowstone: 20, glow: 20, fbug: 10 }, { plank: 90, stoneblock: 80, wolf: 20, goldacorn: 3, paint: 3 }],
      opens: ['숲 그림 전시 (준비 중)', '조각 전시 (준비 중)', '빛 전시실 (준비 중)', '그림 대회 (준비 중)', '명작 전시관 (준비 중)'] },
  ] },
  // 카페: 계산대에서 음료·디저트를 주문해 테이블·테라스에 앉아 쉰다 · 책 읽기 · 같은 테이블 수다 (shared/cafe.js · 레벨마다 메뉴가 는다)
  cafe: { name: '카페', ages: [
    { look: '민트빛 통나무 카페 (줄무늬 차양 · 테라스)', steps: [{ oak: 30, graystone: 15, fruit: 5 }, { birch: 30, peachwood: 40, flower: 20, fruit: 10 }, { pine: 50, birch: 30, redstone: 30, fruit: 20, fluff: 10 }, { oak: 50, maple: 20, shinystone: 5, flower: 40, fruit: 30, crayon: 10 }, { wood: 100, hardwood: 20, shinystone: 10, fruit: 40, flower: 40, fish: 10 }],
      opens: ['주문 계산대: 코코아 · 딸기 우유 · 쿠키 · 테이블·테라스에 앉아 쉬기 · 책 읽기 · 수다', '레모네이드 · 블루베리 머핀', '과일 스무디 · 치즈케이크', '버블티 · 와플', '딸기 파르페'] }, // 메뉴는 shared/cafe.js CAFE_MENU
    { look: '판자 카페 (큰 유리창)', steps: [{ plank: 40, foak: 20, acorn: 20 }, { plank: 50, stoneblock: 20, fir: 30, mush: 15 }, { plank: 60, stoneblock: 30, owl: 15, frogegg: 10 }, { plank: 70, stoneblock: 40, glowstone: 20, glow: 15 }, { plank: 90, stoneblock: 50, wolf: 20, goldacorn: 2 }],
      opens: ['숲 열매 차 (준비 중)', '도토리 케이크 (준비 중)', '2층 다락 자리 (준비 중)', '반딧불 테라스 (준비 중)', '황금 도토리 파이 (준비 중)'] },
  ] },
  // 가차샵: 안의 인형뽑기 기계에서 한 판 10원으로 인형을 뽑는다 (shared/gacha.js · 레벨마다 기계에 드는 인형이 는다)
  gacha: { name: '가차샵', ages: [
    { look: '분홍·노랑 통나무 가차샵 (큰 진열 창 · 집게 간판)', steps: [{ pine: 30, graystone: 15, flower: 5 }, { peachwood: 40, birch: 20, flower: 15, fluff: 5 }, { oak: 40, pine: 30, redstone: 20, crayon: 10, fluff: 10 }, { birch: 40, maple: 20, shinystone: 5, crayon: 15, spring: 10 }, { wood: 100, hardwood: 20, shinystone: 10, spring: 15, fluff: 20 }],
      opens: ['인형뽑기 기계: 토끼 · 병아리 · 개구리 · 판다 인형', '고양이 · 펭귄 인형', '아기 돼지 · 공룡 인형', '고래 인형', '유니콘 인형'] }, // 인형은 shared/gacha.js DOLLS
    { look: '판자 가차샵 (네온 간판)', steps: [{ plank: 40, foak: 20, acorn: 20 }, { plank: 50, stoneblock: 20, fir: 30, mush: 15 }, { plank: 60, stoneblock: 30, owl: 15, frogegg: 10 }, { plank: 70, stoneblock: 40, glowstone: 20, glow: 15 }, { plank: 90, stoneblock: 50, wolf: 20, goldacorn: 2 }],
      opens: ['숲 동물 인형 (준비 중)', '캡슐 뽑기 (준비 중)', '큰 인형 기계 (준비 중)', '빛나는 인형 (준비 중)', '황금 인형 (준비 중)'] },
  ] },
  // 훈련소: 직업·스킬 퀘스트를 받는 곳 (shared/world.js trainQuests · 화면 client/src/train.js)
  training: { name: '훈련소', ages: [
    { look: '통나무 훈련소 (짚 허수아비 · 방패 간판)', steps: [{ oak: 30, graystone: 15, fluff: 5 }, { pine: 40, birch: 20, graystone: 20, fluff: 10 }, { oak: 50, hardwood: 15, redstone: 30, flint: 10, spring: 10 }, { pine: 60, hardwood: 20, darkstone: 40, ironore: 10, crayon: 10 }, { wood: 100, hardwood: 25, shinystone: 10, ironore: 15, fluff: 20 }],
      opens: ['훈련 접수대: 1차 · 2차 직업 고르기 · 스킬 퀘스트 받기', '허수아비 치기 (준비 중)', '활쏘기 과녁 (준비 중)', '대련장 (준비 중)', '오늘의 훈련 (준비 중)'] },
    { look: '돌블록 훈련소 (깃발 망루)', steps: [{ stoneblock: 40, plank: 30, foak: 20 }, { stoneblock: 50, plank: 40, fir: 30, quill: 10 }, { stoneblock: 60, plank: 50, owl: 15, moss: 15 }, { stoneblock: 80, plank: 60, glowstone: 20, pincer: 10 }, { stoneblock: 100, plank: 70, wolf: 20, mane: 2 }],
      opens: ['숲 훈련 (준비 중)', '늪 훈련 (준비 중)', '모의 던전 (준비 중)', '마을 대련 대회 (준비 중)', '훈련 대장 칭호 (준비 중)'] },
  ] },
  // 용병 사무소: 레벨마다 사냥터에서 함께 싸울 고양이 용병이 하나씩 열리고, 용병이 더 자주 찾아온다 (shared/mercs.js MERC_JOIN · server/mercteam.js)
  mercs: { name: '용병 사무소', ages: [
    { look: '통나무 용병 사무소 (남색 지붕 · 방패 간판)', steps: [{ pine: 30, graystone: 15, fluff: 5 }, { oak: 40, birch: 20, graystone: 20, lead: 10 }, { pine: 50, hardwood: 15, redstone: 30, flint: 10, spring: 10 }, { oak: 60, hardwood: 20, darkstone: 40, ironore: 10, eraser: 10 }, { wood: 100, hardwood: 25, shinystone: 10, ironore: 15, whisker: 15 }],
      opens: ['함께 싸울 용병: 콩이 (들판) · 용병 명부', '함께 싸울 용병: 번개 (들판)', '함께 싸울 용병: 밤톨 (깊은 숲)', '함께 싸울 용병: 달래 (깊은 숲)', '함께 싸울 용병: 물결 (안개 늪)'] },
    { look: '돌블록 용병 사무소 (큰 깃발)', steps: [{ stoneblock: 40, plank: 30, foak: 20, quill: 10 }, { stoneblock: 50, plank: 40, fir: 30, owl: 10 }, { stoneblock: 60, plank: 50, moss: 15, paint: 2 }, { stoneblock: 80, plank: 60, glowstone: 20, pincer: 10 }, { stoneblock: 100, plank: 70, wolf: 20, mane: 2 }],
      opens: ['함께 싸울 용병: 먹구름 (안개 늪)', '함께 싸울 용병: 부단장 은비 (들판·숲·늪)', '함께 싸울 용병: 단장 백호 (들판·숲·늪)', '함께 싸우는 시간 10분 → 15분', '한 파티에 용병 둘까지'] },
  ] },
  // 마법탑: 레벨마다 무기에 부여할 수 있는 속성·방어구 내성이 늘어난다 (shared/magic.js MAGIC_OPEN · RESIST_PCT)
  magetower: { name: '마법탑', ages: [
    { look: '통나무 마법탑 (고깔지붕 · 떠 있는 수정)', steps: [{ pine: 30, graystone: 20, flower: 10 }, { birch: 40, graystone: 30, crayon: 10 }, { peachwood: 40, hardwood: 15, redstone: 30, flower: 20 }, { maple: 30, hardwood: 20, darkstone: 40, eraser: 10, bug: 8 }, { wood: 100, hardwood: 25, shinystone: 15, fossil: 3, spring: 15 }],
      opens: ['부여대: 무기에 불·전기 속성 · 방어구에 노말·불·전기 내성 · 속성 강화 +1까지', '물 속성 · 물 내성', '풀 속성 · 풀 내성 · 속성 강화 +2까지', '땅 속성 · 땅 내성', '방어구 내성 6% → 8% · 속성 강화 +3까지'] },
    { look: '돌블록 마법탑 (빛나는 별 고리)', steps: [{ stoneblock: 40, plank: 30, foak: 20, spore: 10 }, { stoneblock: 50, plank: 40, fir: 30, owl: 10 }, { stoneblock: 60, plank: 50, moss: 15, paint: 2 }, { stoneblock: 80, plank: 60, glowstone: 30, glow: 15 }, { stoneblock: 100, plank: 70, glowmush: 20, glowstone: 30, momfur: 2 }],
      opens: ['얼음 속성', '어둠 속성 · 어둠 내성 · 속성 강화 +4까지', '빛 속성 · 빛 내성 · 방어구 내성 8% → 10%', '용 속성 · 속성 강화 +5까지', '방어구 내성 10% → 12% · 부여하는 돈 절반'] },
  ] },
  ranch: { name: '사육장', ages: [
    { look: '통나무 울타리 사육장', steps: [{ oak: 30, branch: 30 }, { oak: 40, pine: 40, graystone: 30, fluff: 15 }, { birch: 30, pine: 70, maple: 20, hardwood: 20, fruit: 20, crayon: 10 }, { oak: 60, peachwood: 60, redstone: 40, flower: 30, spring: 15, bug: 10 }, { wood: 120, hardwood: 30, oldwood: 4, fruit: 40, whisker: 15, fossil: 5, fish: 15 }],
      opens: null }, // 아래 RANCH 에서 채운다 (Lv1~5)
    { look: '돌담 사육장 + 여물통', steps: [{ plank: 40, stoneblock: 20, acorn: 20, squirrel: 10 }, { plank: 50, stoneblock: 30, mush: 20, spore: 15 }, { plank: 60, stoneblock: 40, moss: 15, frogegg: 15, cfish: 10 }, { plank: 80, stoneblock: 50, owl: 15, glow: 15, glowmush: 15 }, { plank: 100, stoneblock: 60, pincer: 15, wolf: 15, goldacorn: 2 }],
      opens: null }, // 아래 RANCH 에서 채운다 (Lv6~8 깊은 숲 · Lv9~10 안개 늪 몬스터)
  ] },
  dock: { name: '부두', ages: [
    { look: '통나무 뗏목 부두', steps: [{ pine: 30 }, { pine: 35, oak: 35, hardwood: 10, spring: 5 }, { hardwood: 30, branch: 40, darkstone: 30, flint: 15, fossil: 3 }, { oak: 50, birch: 30, branch: 40, spring: 15, bug: 10 }, { wood: 80, hardwood: 30, oldwood: 3, spring: 15, fish: 40 }],
      opens: ['바다 쪽 낚시 자리 (준비 중)', '큰 물고기 (준비 중)', '뗏목 (준비 중)', '낚시 대회 (준비 중)', '전설의 물고기 (준비 중)'] },
    { look: '판자 부두 + 낚시 오두막', steps: [{ plank: 50, foak: 30 }, { plank: 60, fir: 40, fhard: 15, frogegg: 10 }, { plank: 80, stoneblock: 30, cfish: 25, moss: 15 }, { plank: 100, stoneblock: 40, glowstone: 20, fold: 4, cfish: 15 }, { plank: 130, stoneblock: 50, cfish: 30, paint: 3 }],
      opens: ['낚시 오두막 (준비 중)', '계곡 물고기 낚시 자리 (준비 중)', '배 (준비 중)', '밤낚시 등불 (준비 중)', '숲 낚시 대회 (준비 중)'] },
  ] },
  lighthouse: { name: '등대', ages: [
    { look: '나무 망루 봉화대', steps: [{ pine: 60 }, { pine: 50, oak: 50, maple: 30, redstone: 40, fluff: 10 }, { hardwood: 40, graystone: 40, darkstone: 40, crayon: 15, fossil: 4 }, { redstone: 50, graystone: 40, darkstone: 40, flint: 40, shinystone: 10, eraser: 15, bug: 10 }, { wood: 100, oldwood: 6, shinystone: 20, whisker: 15, fish: 20, ironcase: 3 }],
      opens: ['망루에서 멀리 보기 (준비 중)', '봉화 (준비 중)', '밤 불빛 (준비 중)', '반 깃발 (준비 중)', '반 전체 기념 칭호 (준비 중)'] },
    { look: '돌블록 등대', steps: [{ stoneblock: 80, mossstone: 30 }, { stoneblock: 100, plank: 40, fir: 40, owl: 10 }, { stoneblock: 120, plank: 50, frogegg: 15, paint: 2 }, { stoneblock: 150, glowstone: 60, glow: 25 }, { stoneblock: 180, glowstone: 40, glowmush: 30, mane: 3, momfur: 2 }],
      opens: ['돌 등대 (준비 중)', '멀리 보는 망원경 (준비 중)', '숲까지 비추는 불빛 (준비 중)', '빛돌 등불 (준비 중)', '반 전체 기념 칭호 2 (준비 중)'] },
  ] },
};

// ── 사육장: 작업대에서 만든 나무 그물(1회용)을 체력이 적은 몬스터에게 던져 잡고, 사육장에 풀어 기른다 (풀어 놓은 몬스터는 울타리 밖으로 못 나간다) ──
// 사육장 레벨마다 기를 수 있는 수(max)가 늘고 몬스터 종류(kinds, 앞 레벨 것에 더해)가 열린다. 몬스터 기본 레벨 순서
export const RANCH = [
  { max: 3, kinds: ['nalgae', 'gugu', 'jjaek'] },
  { max: 5, kinds: ['mongdang', 'ttok'] },
  { max: 7, kinds: ['kkreyong'] },
  { max: 9, kinds: ['banjjok', 'kkakkak'] },
  { max: 12, kinds: ['haak'] },
  // Lv6~8: 깊은 숲 · Lv9~10: 안개 늪 몬스터 (보스는 못 잡는다)
  { max: 14, kinds: ['dotori', 'gosum', 'beoseot'] },
  { max: 16, kinds: ['ikki', 'gaeguri', 'bueong'] },
  { max: 18, kinds: ['bandi', 'saseum', 'neukdae'] },
  { max: 20, kinds: ['somgeum', 'ureong', 'mulpul', 'gamul'] },
  { max: 22, kinds: ['waegari', 'meok', 'jangeo', 'geobuk', 'geomi'] },
];
console.assert(RANCH.length === MAX_LEVEL && RANCH.every((r) => r.kinds.every((k) => MONSTERS[k])), 'ages: 사육장 레벨·몬스터 종류');
export const ranchMax = (lv) => (lv >= 1 ? RANCH[Math.min(lv, RANCH.length) - 1].max : 0);
export const ranchKinds = (lv) => RANCH.slice(0, Math.max(0, lv)).flatMap((r) => r.kinds);
RANCH.forEach((r, i) => { const a = BUILDINGS.ranch.ages[Math.floor(i / WOOD_LEVELS)]; (a.opens ??= []).push(`몬스터 ${r.max}마리 · ${r.kinds.map((k) => MONSTERS[k].name).join('·')}${i ? ' 더' : ''}`); });
// 가방에 든 잡은 몬스터: 'pet:종류:레벨' (같은 종류·레벨끼리 쌓인다) → { kind, lv } (아니면 null)
export const petKey = (kind, lv) => `pet:${kind}:${lv}`;
export function petOf(key) {
  const [p, kind, l] = String(key).split(':');
  const lv = Number(l);
  return p === 'pet' && ranchKinds(RANCH.length).includes(kind) && Number.isInteger(lv) && lv >= 1 && lv <= MON_MAX_LV ? { kind, lv } : null;
}
// 나무 그물로 잡을 확률: 체력이 NET_HP(절반) 넘게 남았으면 못 잡고, 적게 남을수록 잘 잡힌다 (절반 30% → 거의 0 이면 95%)
// 몬스터가 내 레벨보다 높으면 한 레벨마다 0.75배
export const NET_HP = 0.5;
export function catchChance(hpRatio, monLv, myLv) {
  if (!(hpRatio >= 0) || hpRatio > NET_HP) return 0;
  const base = Math.min(0.95, 0.3 + 0.7 * (1 - hpRatio / NET_HP));
  return base * 0.75 ** Math.max(0, monLv - myLv);
}
// 사육장 안 n 번째 몬스터의 자리 (처음 12마리는 4 × 3 칸, 그 뒤 10마리는 그 사이사이) · 울타리 안인지 (반지름 r 인 몸이)
const RANCH_PLOT = PLOTS.find((p) => p.id === 'ranch');
export const ranchSpot = (i) => (i < 12 ? { x: RANCH_PLOT.x - 3.6 + (i % 4) * 2.4, z: RANCH_PLOT.z - 2.4 + Math.floor(i / 4) * 2.4 }
  : { x: RANCH_PLOT.x - 3.6 + ((i - 12) % 5) * 1.8, z: RANCH_PLOT.z + (i < 17 ? -1.2 : 1.2) });
export const inRanch = (x, z, r = 0, margin = 0) => Math.abs(x - RANCH_PLOT.x) < RANCH_PLOT.w / 2 - 0.4 - r + margin && Math.abs(z - RANCH_PLOT.z) < RANCH_PLOT.d / 2 - 0.4 - r + margin;
// 사육장 몬스터는 가끔 자기 부산물(shared/loot.js)을 울타리 안 땅에 떨어뜨린다 (누구나 주울 수 있음)
// every 초마다 한 마리씩 chance 로 굴린다 (평균 한 마리에 4분쯤 하나) · 땅에는 기르는 마리 수까지만 쌓이고 life 초 뒤 사라진다
export const RANCH_DROP = { every: 30, chance: 1 / 8, life: 600 };
// 떨어진 물건(Drop)의 k 로 '사육장 n 번째 몬스터가 떨어뜨림'을 알린다 (과일나무 번호 0 이상 · 그 밖의 물건 -1 과 겹치지 않게)
export const ranchDropK = (i) => -2 - i;
export const ranchDropOf = (k) => (k <= -2 ? -2 - k : -1);

// ── 무엇이 열려 있나 ──
export const BUILD_REACH = 3.5; // 공사 표지판에서 이만큼(m) 안이어야 재료를 낼 수 있다
// 새 마을: 아무것도 안 지음. open: 선생님이 연 공사 (학급 마을은 다리 둘부터, 체험 마을은 모두)
// 늘 열려 있는 공사 (선생님이 닫을 수 없다): 마을회관 (이게 서야 다른 건물을 짓는다) · 상점 (사람 상인 없이 반이 지은 상점 계산대에서 사고판다) · 작업장 (지어야 도끼·곡괭이 말고 다른 것도 만든다)
export const ALWAYS_OPEN = ['townhall', 'shop', 'smithy', 'salon', 'clothes', 'pharmacy', 'forge', 'gallery', 'cafe', 'gacha', 'training', 'mercs', 'magetower']; // 미용실·옷가게·약국·제련소·미술관·카페·가차샵·훈련소·용병 사무소·마법탑도 처음부터 지을 수 있다
export function newVillage(all = false) {
  return { built: {}, open: all ? Object.keys(BUILDINGS) : [...ALWAYS_OPEN, 'bridgeW', 'bridgeE'], work: {}, thanks: {}, ranch: [] };
}
// 저장해 둔 마을을 다시 검사해서 되돌림 (모르는 값은 버린다)
export function cleanVillage(v, all = false) {
  const out = newVillage(all);
  if (!v || typeof v !== 'object') return out;
  const n = (x, max) => Math.max(0, Math.min(max, Math.floor(Number(x)) || 0));
  // 사육장에 풀어 놓은 몬스터 [[종류, 레벨, 풀어 준 학생 이름], …]
  if (Array.isArray(v.ranch)) out.ranch = v.ranch.filter((e) => Array.isArray(e) && petOf(petKey(e[0], e[1]))).slice(0, RANCH.at(-1).max).map(([k, lv, who]) => [k, lv, String(who ?? '').slice(0, 12)]);
  if (Array.isArray(v.open)) out.open = [...new Set([...ALWAYS_OPEN, ...v.open.filter((id) => BUILDINGS[id])])];
  for (const id of Object.keys(BUILDINGS)) {
    const a = n(v.built?.[id], BUILDINGS[id].ages.length);
    if (a) out.built[id] = a;
    const w = v.work?.[id];
    if (w && typeof w === 'object' && a < BUILDINGS[id].ages.length) {
      const got = {};
      for (const [m, k] of Object.entries(w.got ?? {})) if (MATS[m] && n(k, 1e6)) got[m] = n(k, 1e6);
      out.work[id] = { s: n(w.s, BUILDINGS[id].ages[a].steps.length - 1), got };
    }
    const t = v.thanks?.[id];
    if (t && typeof t === 'object') {
      out.thanks[id] = {};
      for (const [who, k] of Object.entries(t)) if (who.length <= 12 && n(k, 1e6)) out.thanks[id][who] = n(k, 1e6);
    }
  }
  return out;
}
// 지금 짓고 있는 단계: { age: 짓는 시대, s: 단계 번호, need: { 묶음: 필요한 양 }, got: { 묶음: 모인 양 } } (지을 게 없으면 null)
// 상점이 Lv1 로 서면(팔아서 돈을 벌 수 있으면) 공사 단계마다 돈도 낸다: 그 단계 재료 1개에 BUILD_COIN C
// 상점보다 먼저 열리는 건물(마을회관·상점·작업장·다리)의 첫 Lv1 은 늘 공짜, 레벨 올리기와 나중에 여는 건물은 돈이 든다
export const BUILD_COIN = 2;
const FREE_LV1 = ['townhall', 'shop', 'smithy', 'bridgeW', 'bridgeE'];
const needsCoin = (v, id, age, s) => buildLevel(v, 'shop') >= 1 && !(age === 1 && s === 0 && FREE_LV1.includes(id));
export function siteStep(v, id) {
  const b = BUILDINGS[id];
  const age = builtAge(v, id) + 1;
  if (!b || age > b.ages.length) return null;
  const w = v.work?.[id] ?? { s: 0, got: {} };
  const step = b.ages[age - 1].steps[w.s];
  const need = needsCoin(v, id, age, w.s) ? { ...step, coin: BUILD_COIN * Object.values(step).reduce((s, n) => s + n, 0) } : step;
  return { age, s: w.s, need, got: w.got };
}
// 가방(Map 또는 [id, 개수] 목록)에서 이 묶음에 드는 물건을 가장 많은 것부터 n 개까지 고른다: [[물건 id, 개수], …]
// 재료 묶음(MATS 열쇠)을 돌려줄 때 넣는 물건 하나: 그 묶음에 드는 첫 나무·돌·꽃·과일 (목재 → 참나무 등) · 따로 없으면 열쇠 그대로 (fluff 등)
const MAT_ITEM_IDS = [...WOODS.map((w) => w.id), ...STONES.map((t) => t.id), ...Object.keys(FLOWER_BY_ID), ...FRUITS];
export const matItem = (mat) => MAT_ITEM_IDS.find((id) => MATS[mat]?.has(id)) ?? mat;
export const isMatItem = (id) => Object.values(MATS).some((m) => m.has(id));
export function pickMat(bag, mat, n) {
  const list = [...bag].filter(([id, k]) => k > 0 && MATS[mat]?.has(id)).sort((a, b) => b[1] - a[1]);
  const out = [];
  for (const [id, k] of list) {
    if (n <= 0) break;
    const t = Math.min(k, n);
    out.push([id, t]);
    n -= t;
  }
  return out;
}
// 재료 묶음 {재료: 개수} 를 mult 배만큼 가방에서 뺀다 (많이 가진 것부터) → 뺀 개수
export function takeMats(bag, cost, mult = 1) {
  let used = 0;
  for (const [mat, k] of Object.entries(cost)) {
    for (const [item, t] of pickMat(bag, mat, k * mult)) {
      const left = (bag.get(item) ?? 0) - t;
      if (left > 0) bag.set(item, left); else bag.delete(item);
      used += t;
    }
  }
  return used;
}
export const countMat = (bag, mat) => pickMat(bag, mat, Infinity).reduce((s, [, k]) => s + k, 0);
export const signOf = (id) => plotSign(PLOTS.find((p) => p.id === id));

// ── 다 지은 건물이 길을 막는 곳 · 새 다리 ──
// 다리: 터(강 남쪽 둑의 표지판 자리) x 에서 강을 건너는 다리 (가운데 다리 BRIDGE 와 같은 폭)
export const BRIDGE_PLOTS = ['bridgeW', 'bridgeE'];
export const bridgeX = (id) => PLOTS.find((p) => p.id === id).x;
// 새 다리 모두: 건물 id 가 레벨 lv 가 되면 x 에 놓인다. 해안 다리(PLAN_BRIDGES)는 마을회관 레벨이 되면 해안길과 함께 놓인다 (짓는 터 없음)
export const NEW_BRIDGES = [...BRIDGE_PLOTS.map((id) => ({ id, lv: 1, x: bridgeX(id) })), ...PLAN_BRIDGES.map((b) => ({ id: 'townhall', lv: b.lv, x: b.x }))];
export function onNewBridge(x, z, built, radius = 0.3) {
  for (const { id, lv, x: bx } of NEW_BRIDGES) {
    if (!(built?.[id] >= lv)) continue;
    if (Math.abs(x - bx) < BRIDGE.halfWidth - radius * 0.5 && Math.abs(z - riverCenterZ(bx)) < RIVER_HALF_WIDTH + 1.5) return true;
  }
  return false;
}
// 나무 시대 레벨마다 집 크기 (터 안쪽 너비에 대한 비율, Lv1~5). 그리기(client/src/build.js)와 부딪히기(inBuilt)가 같이 쓴다
export const GROW = [0.62, 0.72, 0.82, 0.91, 1];
// 건물이 막는 네모 (터보다 조금 안쪽, 레벨이 낮으면 집이 작은 만큼 작게). 과수원·부두·게시판·다리는 막지 않는다 (울타리·발판·얇은 판)
const OPEN_PLOTS = new Set(['orchard', 'ranch', 'dock', 'board', ...BRIDGE_PLOTS]); // 과수원·사육장 터 안은 걸어 다닌다 (울타리·관리 건물은 아래에서 따로 막는다)
export function inBuilt(x, z, built, radius = 0.3) {
  for (const p of PLOTS) {
    if (OPEN_PLOTS.has(p.id) || !(built?.[p.id] > 0)) continue;
    const k = GROW[Math.min(GROW.length, built[p.id]) - 1];
    const b = plotBody(p); // 카페는 터 앞 테라스를 뺀 건물 몫만
    const hw = ((b.w - 1.4) * k + 0.2) / 2 + radius;
    const hd = ((b.d - 1.4) * k + 0.2) / 2 + radius;
    if (Math.abs(x - b.x) < hw && Math.abs(z - b.z) < hd) return true;
  }
  if (built?.cafe > 0 && cafeTerraceSolid(x, z, radius)) return true; // 카페 테라스 테이블·난간
  // 과수원·사육장: 관리 건물 (자라지 않고 늘 같은 크기) · 울타리 선 (앞 문 틈으로만 드나든다)
  for (const p of PLOTS) {
    if (!p.hut || !(built?.[p.id] > 0)) continue;
    const h = p.hut;
    if (Math.abs(x - h.x) < (h.w - 1.2) / 2 + radius && Math.abs(z - h.z) < (h.d - 1.2) / 2 + radius) return true;
    for (const [x0, z0, x1, z1] of penFences(p)) if (x > Math.min(x0, x1) - 0.15 - radius && x < Math.max(x0, x1) + 0.15 + radius && z > Math.min(z0, z1) - 0.15 - radius && z < Math.max(z0, z1) + 0.15 + radius) return true;
  }
  // 마을 창고 상자 (손잡이까지 1.6 × 0.94, STORE.rot 만큼 돈 네모로 막는다: 둥글게 막으면 양 끝으로 파고들었다)
  if (built?.store > 0) {
    const dx = x - STORE.x, dz = z - STORE.z, c = Math.cos(STORE.rot), s = Math.sin(STORE.rot);
    if (Math.abs(dx * c - dz * s) < 0.8 + radius && Math.abs(dx * s + dz * c) < 0.47 + radius) return true;
  }
  // 학급 기부함 (늘 서 있다, shared/donate.js): 0.7 × 0.5 받침, DONATE.rot 만큼 돈 네모
  {
    const dx = x - DONATE.x, dz = z - DONATE.z, c = Math.cos(DONATE.rot), s = Math.sin(DONATE.rot);
    if (Math.abs(dx * c - dz * s) < 0.35 + radius && Math.abs(dx * s + dz * c) < 0.25 + radius) return true;
  }
  return false;
}
// v: 마을 상태 { built: { [건물 id]: 다 지은 시대 수 (0 = 아직, 1 = Lv5 까지, 2 = Lv10 까지) }, work: { [건물 id]: { s: 짓는 시대 안에서 다 채운 레벨 수, got } } }
export const builtAge = (v, id) => v.built?.[id] ?? 0;
// 건물 레벨 0~10 (0 = 빈 터): 다 지은 시대의 레벨 수 + 짓는 시대에서 다 채운 레벨 수
export function buildLevel(v, id) {
  if (!BUILDINGS[id] || !v) return 0;
  const done = builtAge(v, id);
  const lv = BUILDINGS[id].ages.slice(0, done).reduce((s, a) => s + a.steps.length, 0);
  return done >= BUILDINGS[id].ages.length ? lv : lv + (v.work?.[id]?.s ?? 0);
}
// 건물이 서 있는지 (Lv1 부터): { [건물 id]: 레벨 1~10 }. 다리 건너기·건물에 부딪히기에 쓴다 (onNewBridge · inBuilt 의 built 자리에 넣는다)
export function standing(v) {
  const out = {};
  for (const id of Object.keys(BUILDINGS)) if (buildLevel(v, id) >= 1) out[id] = buildLevel(v, id);
  if (v?.store?.lv > 0) out.store = v.store.lv; // 광장 마을 창고 상자 (inBuilt 가 막는다)
  return out;
}
// 마을회관을 다음 레벨로 올리려면 주요 건물(HALL_NEEDS)이 먼저 지금 마을회관 레벨까지 올라와 있어야 한다 (Lv1 은 바로)
export const HALL_NEEDS = ['shop', 'smithy'];
// 아직 덜 올라온 주요 건물 id 목록 (비었으면 올릴 수 있음)
export function hallWait(v) {
  const lv = buildLevel(v, 'townhall');
  if (lv < 1 || lv >= MAX_LEVEL) return [];
  return HALL_NEEDS.filter((id) => buildLevel(v, id) < lv);
}
// 못 짓는 까닭 (canBuild 가 false 일 때): 마을회관이면 주요 건물을, 다른 건물이면 마을회관을 먼저
export function waitText(v, id) {
  const w = id === 'townhall' ? hallWait(v) : [];
  return w.length ? `${eul(w.map((b) => BUILDINGS[b].name).join('·'))} 먼저 Lv${buildLevel(v, 'townhall')}까지 올려요. 그래야 마을회관을 올릴 수 있어요`
    : '마을회관을 먼저 올려야 해요. 다른 건물은 마을회관 레벨까지만 올라가요';
}
// 이 건물의 다음 레벨 공사를 할 수 있나: 다른 건물은 마을회관 레벨까지만 올린다 (마을회관 Lv3 이어야 Lv3 … Lv10 까지 같다)
// 다리는 길이라서 상관없다 · 작업장 Lv1 은 처음부터 (흔들어 모은 목재로 지어야 도끼·곡괭이를 만들어 마을회관 재료를 모은다)
export function canBuild(v, id) {
  const b = BUILDINGS[id];
  if (!b || builtAge(v, id) >= b.ages.length) return false;
  const lv = buildLevel(v, id);
  if (id === 'townhall') return !hallWait(v).length;
  if (BRIDGE_PLOTS.includes(id) || (id === 'smithy' && lv === 0)) return true;
  return lv + 1 <= buildLevel(v, 'townhall');
}
