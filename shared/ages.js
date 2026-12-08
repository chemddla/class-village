// 마을 시대: 학생들이 자라는 만큼 건축 재료와 건물이 한 단계씩 좋아진다.
// 1시대 '나무 시대' = 들판 사냥터 (Lv1~20): 나무·돌을 캔 그대로만 쓴다 (다듬은 판자·돌블록 없음). 건물도 모두 나무로 짓는다.
// 들판 필드보스(철필통대장 Lv20)를 반이 잡고 + 마을회관(나무)이 다 지어지면 → 2시대가 열린다:
//   다음 사냥터가 열리고, 작업장에서 판자·돌블록을 다듬을 수 있고, 마을회관부터 2시대 건물로 올릴 수 있다.
//   마을회관이 2시대로 올라가면 다른 건물도 차례로 올릴 수 있다.
// (건설 기능 자체는 아직 없다: 이 파일은 그 기능이 따를 규칙과 첫 재료 양이다. docs/마을_건설_설계.md 2장)
import { WOODS, WOOD_BY_ID, STONES, STONE_BY_ID, FLOWER_BY_ID, FRUITS, FISH_BY_ID, BUG_BY_ID, FOSSIL_BY_ID, PLOTS, plotSign, SHOP_COUNTER, WORKBENCH, FURN_BENCH, DECOR_BENCH, BRIDGE, riverCenterZ, RIVER_HALF_WIDTH, MONSTERS, MON_MAX_LV } from './world.js';
import { LOOT } from './loot.js';

// 시대 목록. field: 그 시대의 사냥터 · lv: 사냥터 몬스터 레벨 · boss: 이 시대를 끝내려면 반이 잡아야 하는 보스
export const AGES = [
  { n: 1, id: 'wood', name: '나무 시대', field: 'field', lv: [1, 20], boss: 'chul', look: '통나무 벽 · 나뭇가지·풀 지붕 · 돌 주춧돌' },
  { n: 2, id: 'stone', name: '돌 시대', field: null, lv: [20, 40], boss: null, look: '판자 벽 · 돌블록 기초와 굴뚝 · 나무 기와 지붕' }, // 다음 사냥터는 아직 없음
];
export const AGE_MAX = AGES.length;
export const ageOf = (n) => AGES[n - 1];

// 건축 재료 묶음: 재료 목록에는 낱개 id 대신 이 묶음을 쓴다 ('목재 300' = 흔한 목재 아무거나 300, '참나무 목재 30' = 참나무 목재만).
// 한 재료 목록에 묶음(목재)과 그 안의 낱개 종류(참나무 목재)를 함께 넣지 않는다 (같은 물건을 두 번 센다)
// age: 이 시대부터 쓸 수 있다 · has(id): 가방의 물건 id 가 이 묶음에 들어가는지
// 들판 전용 단풍나무 목재는 '목재'에 안 들어간다 (단풍나무 단단한 원목·고목은 '단단한 원목'·'고목'에 들어간다)
// 깊은 숲 목재(숲 참나무·전나무, forest)는 '목재'·'단단한 원목'·'고목' 어디에도 안 들어간다: 시설 Lv6~10 에 종류 이름으로만 쓴다
const wood = (rarity) => (id) => WOOD_BY_ID[id]?.rarity === rarity && id !== 'branch' && !WOOD_BY_ID[id].forest && !(rarity === 'common' && WOOD_BY_ID[id].field);
export const MATS = {
  branch: { name: '나뭇가지', age: 1, has: (id) => id === 'branch' },
  wood: { name: '목재', age: 1, has: wood('common') }, // 참나무·소나무·자작나무·복숭아나무 목재
  hardwood: { name: '단단한 원목', age: 1, has: wood('uncommon') },
  oldwood: { name: '고목', age: 1, has: wood('rare') },
  goldwood: { name: '황금 나무', age: 1, has: (id) => id === 'goldwood' },
  // 나무 종류마다 (참나무 oak · 소나무 pine · 자작나무 birch · 복숭아나무 peachwood · 들판 전용 단풍나무 maple): 건물·도구마다 다른 나무를 쓴다
  ...Object.fromEntries(WOODS.filter((w) => w.rarity === 'common' && w.tree).map((w) => [w.id, { name: w.name, age: 1, has: (id) => id === w.id }])),
  stone: { name: '돌멩이', age: 1, has: (id) => STONE_BY_ID[id]?.rarity === 'common' && !STONE_BY_ID[id].field && !STONE_BY_ID[id].forest }, // 회색·붉은·검은 돌멩이 아무거나 (들판 부싯돌·숲 돌은 빼고)
  // 돌멩이 종류마다 (graystone · redstone · darkstone · 들판 전용 부싯돌 flint). 회색 돌멩이의 물건 id 는 예전 그대로 'stone'
  ...Object.fromEntries(STONES.filter((t) => t.rarity === 'common').map((t) => [t.id === 'stone' ? 'graystone' : t.id, { name: t.name, age: 1, has: (id) => id === t.id }])),
  shinystone: { name: '반짝이는 돌', age: 1, has: (id) => id === 'shinystone' },
  flower: { name: '꽃', age: 1, has: (id) => !!FLOWER_BY_ID[id] },
  fruit: { name: '과일', age: 1, has: (id) => FRUITS.includes(id) },
  // 낚시·곤충 채집·화석 캐기로 얻는 것 (아무 종류나). 도구가 작업장 레벨 따라 열리므로 그 뒤 레벨 공사에만 쓴다 (MAT_FROM)
  fish: { name: '물고기', age: 1, has: (id) => !!FISH_BY_ID[id] },
  bug: { name: '곤충', age: 1, has: (id) => !!BUG_BY_ID[id] },
  fossil: { name: '화석', age: 1, has: (id) => !!FOSSIL_BY_ID[id] },
  // 몬스터 부산물 (shared/loot.js): 깃털 세 가지는 '깃털' 하나로, 나머지는 몬스터마다 하나씩
  feather: { name: '깃털', age: 1, has: (id) => LOOT.some((l) => l.mat === 'feather' && l.id === id) },
  ...Object.fromEntries(LOOT.filter((l) => l.mat !== 'feather').map((l) => [l.mat, { name: l.name, age: 1, has: (id) => id === l.id }])),
  // 2시대: 작업장에서 다듬는다 (목재 3 → 판자 1, 돌멩이 3 → 돌블록 1). 1시대에는 만들 수도 쓸 수도 없다
  plank: { name: '판자', age: 2, has: (id) => id === 'plank', from: { wood: 3 } },
  stoneblock: { name: '돌블록', age: 2, has: (id) => id === 'stoneblock', from: { stone: 3 } },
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
console.assert(WOOD_BY_ID.oak && WOOD_BY_ID.pine && WOOD_BY_ID.birch && WOOD_BY_ID.peachwood && WOOD_BY_ID.maple && STONE_BY_ID.flint && STONE_BY_ID.stone && STONE_BY_ID.redstone && STONE_BY_ID.darkstone && STONE_BY_ID.shinystone, 'ages: 재료 id 가 world.js 와 맞아야 함');

// 마을 건물 시대별 공사. 단계마다 [묶음, 양]을 다 채우면 다음 단계로 오른다.
// 1시대(나무 시대): 건물 레벨 Lv1~5 (steps 5개). 레벨이 오를 때마다 opens 의 기능·만들 수 있는 도구가 하나씩 열린다
//   (Lv1 부터 건물이 서고, Lv5 면 나무 시대 건물 완성). '(준비 중)' 은 아직 게임에 없는 기능이다
// 2시대(돌 시대): 지금은 세 단계 (터 다지기 → 뼈대 → 완성)
// 키는 shared/world.js PLOTS 의 id. 양은 30명 기준 첫 값 (한 수업에 한 단계쯤), 해 보고 맞춘다
export const BUILD_STEPS = ['터 다지기', '뼈대', '완성']; // 2시대 공사 단계 이름
export const WOOD_LEVELS = 5; // 나무 시대 건물 레벨 끝
// 시대마다 단계 이름 (나무 시대는 레벨)
export const stepNames = (age, id) => (age === 1 ? BUILDINGS[id].ages[0].steps.map((_, i) => `Lv${i + 1}`) : BUILD_STEPS);
// 나무 시대 레벨 공사에 이 재료를 처음 쓸 수 있는 단계 번호 (0 = Lv1 공사). 작업장 Lv n 이 n 번째 도구를 열고,
// 마을회관 Lv n+1 공사는 작업장 Lv n 이 먼저라서, 단계 s 공사 때는 작업장이 늘 Lv s 이상이다:
// 삽(작업장 Lv2) → 화석 · 잠자리채(Lv3) → 곤충 · 낚싯대(Lv4) → 물고기. 몬스터 부산물은 몬스터 레벨이 오르는 순서
// 다리는 마을회관을 기다리지 않으므로 여기 든 재료를 안 쓴다. 표에 없는 재료(나무·돌·꽃·과일·솜털·깃털)는 처음부터
// 들판 전용 재료(단풍나무 목재 maple · 부싯돌 flint)는 들판에 가야 얻으므로 Lv2 공사부터 쓴다
export const MAT_FROM = { maple: 1, flint: 1, lead: 1, spring: 1, crayon: 1, fossil: 2, eraser: 2, bug: 3, whisker: 3, fish: 4, ironcase: 4 };
// 레벨마다 드는 양이 늘고(Lv1 ≈ 10~90 → Lv5 ≈ 150~380), 레벨이 오를수록 낚시·채집·화석·사냥 재료가 섞인다
const BRIDGE_WOOD = { look: '통나무 다리', steps: [{ oak: 40 }, { oak: 40, pine: 40, darkstone: 30 }, { hardwood: 30, branch: 50, graystone: 50, fluff: 15 }, { oak: 60, birch: 40, darkstone: 40, graystone: 40, feather: 20 }, { wood: 100, hardwood: 40, oldwood: 4, flower: 60, fruit: 30 }],
  opens: ['강 건너기 (다리가 생겨요)', '난간 · 다리 위에서 낚시 (준비 중)', '다리 등불 (준비 중)', '쉼터 의자 (준비 중)', '꽃 장식 · 기념 표지판 (준비 중)'] };
const BRIDGE_STONE = { look: '돌 받침 판자 다리', steps: [{ stoneblock: 40 }, { plank: 60 }, { plank: 30, hardwood: 20 }] };
export const BUILDINGS = {
  bridgeW: { name: '서쪽 다리', ages: [BRIDGE_WOOD, BRIDGE_STONE] },
  bridgeE: { name: '동쪽 다리', ages: [BRIDGE_WOOD, BRIDGE_STONE] },
  shop: { name: '상점', ages: [
    { look: '통나무 가판대 + 천막', steps: [{ pine: 30, graystone: 10 }, { pine: 40, birch: 40, branch: 30, fruit: 15, flower: 15 }, { pine: 50, oak: 50, graystone: 30, redstone: 30, fluff: 20, crayon: 10 }, { birch: 70, peachwood: 70, maple: 25, hardwood: 20, spring: 15, fossil: 5, bug: 15 }, { wood: 120, oldwood: 5, graystone: 40, redstone: 40, fluff: 30, fossil: 8, bug: 15, fish: 20 }],
      opens: ['계산대: 과일·꽃 팔기', '곤충 팔기', '물고기 팔기', '꽃씨 사기', '화석 팔기'] },
    { look: '판자 가게 (진열창)', steps: [{ stoneblock: 60 }, { plank: 120 }, { plank: 40, shinystone: 10, oldwood: 5 }] },
  ] },
  smithy: { name: '작업장', ages: [
    { look: '돌 화덕 + 통나무 지붕 작업장', steps: [{ wood: 30 }, { oak: 35, pine: 35, darkstone: 30, redstone: 30, lead: 10 }, { darkstone: 60, redstone: 60, flint: 20, hardwood: 15, fluff: 15, spring: 15, fossil: 3 }, { oak: 60, birch: 60, graystone: 40, darkstone: 40, spring: 20, eraser: 15, bug: 10 }, { stone: 100, flint: 40, maple: 30, shinystone: 15, hardwood: 30, oldwood: 4, lead: 20, eraser: 25, whisker: 15, fossil: 6, fish: 15 }],
      opens: ['작업대: 나무 도끼·곡괭이·몽둥이 만들기', '나무 삽 만들기', '잠자리채 만들기', '나무 낚싯대 만들기', '직업 무기(Lv10에 직업 고르기)·화살 만들기'] },
    { look: '돌블록 굴뚝 작업장', steps: [{ stoneblock: 80 }, { plank: 80 }, { stoneblock: 40, shinystone: 20 }] },
  ] },
  townhall: { name: '마을회관', ages: [
    { look: '큰 통나무집 (모닥불 마당)', steps: [{ oak: 30, pine: 30, graystone: 30 }, { oak: 60, birch: 60, graystone: 40, redstone: 40, fluff: 15 }, { oak: 50, pine: 50, birch: 50, peachwood: 50, maple: 30, hardwood: 30, lead: 20, fossil: 5 }, { graystone: 70, redstone: 70, darkstone: 70, flint: 40, hardwood: 30, feather: 40, eraser: 20, bug: 15 }, { wood: 150, oldwood: 8, shinystone: 15, flower: 60, fruit: 40, feather: 40, whisker: 20, fossil: 8, fish: 20 }],
      opens: ['꾸미기 작업대: 통나무 벤치·그루터기 의자·꽃상자·이정표', '가로등(횃불·통나무 등불) · 등받이 벤치 · 둥근 돌 화단', '우물 · 모닥불 자리 · 꽃 벤치', '그네 · 시소 · 허수아비 · 꽃 아치 · 반딧불 등불', '해시계 · 반 깃발대 · 반짝이 등불 · 다음 시대 열기 (들판 대장 몬스터도 잡아야 해요)'] }, // 꾸밈은 shared/decor.js
    { look: '판자 벽 + 돌 기초 회관 (종탑)', steps: [{ stoneblock: 100 }, { plank: 150 }, { shinystone: 15, oldwood: 5, flower: 30 }] },
  ] },
  workshop: { name: '가구 공방', ages: [
    { look: '통나무 오두막 공방', steps: [{ birch: 40, pine: 20 }, { birch: 40, pine: 40, branch: 30, lead: 10 }, { birch: 50, peachwood: 50, maple: 20, hardwood: 20, spring: 15, fossil: 3 }, { oak: 50, peachwood: 50, maple: 40, spring: 15, crayon: 15, eraser: 20, bug: 10 }, { wood: 120, hardwood: 30, oldwood: 6, eraser: 20, whisker: 10, fish: 10 }],
      // 우리 집 (shared/house.js): 공방 레벨마다 짓는 자리가 넓어지고 부품·가구가 열린다 (docs/우리집_짓기_설계.md 6장)
      opens: ['집 터 받기 · 첫 오두막 · 의자', '창문 · 책상 · 꽃 화분 · 집 넓히기', '침대 · 화석 진열대 · 통나무 지붕 · 집 넓히기', '옷장 · 곤충 표본 · 마당 꾸미기 · 집 넓히기', '어항 · 반짝이 조명 · 원목 벽 · 곰 인형 · 곰털 깔개 · 집 다 넓히기'] },
    { look: '판자 공방 (큰 작업대)', steps: [{ stoneblock: 40 }, { plank: 150 }, { oldwood: 10 }] },
  ] },
  board: { name: '마을 게시판', ages: [
    { look: '통나무 기둥 게시판', steps: [{ pine: 10 }, { pine: 20, branch: 20, lead: 10 }, { birch: 30, graystone: 15, lead: 15, crayon: 10 }, { oak: 40, graystone: 30, crayon: 15, bug: 5 }, { branch: 40, feather: 20, lead: 20, crayon: 20, fossil: 3 }],
      opens: ['선생님 공지 붙이기 (준비 중)', '오늘의 할 일 (준비 중)', '친구에게 쪽지 (준비 중)', '반 투표 (준비 중)', '이번 주 칭찬 친구 (준비 중)'] },
    { look: '지붕 달린 판자 게시판', steps: [{ stoneblock: 10 }, { plank: 20 }, { plank: 10 }] },
  ] },
  seed: { name: '꽃집', ages: [
    { look: '통나무 꽃 수레', steps: [{ peachwood: 20, flower: 10 }, { birch: 30, branch: 25, flower: 20, fluff: 10 }, { peachwood: 30, birch: 30, flower: 30, fruit: 10, crayon: 15 }, { redstone: 40, maple: 20, flower: 40, crayon: 20, bug: 20 }, { shinystone: 5, flower: 80, fruit: 30, crayon: 25, bug: 15 }],
      opens: ['꽃 사 주기 (준비 중)', '꽃씨 더 팔기 (준비 중)', '꽃다발 만들기 (준비 중)', '화분 만들기 (준비 중)', '희귀한 꽃씨 (준비 중)'] },
    { look: '판자 꽃집 (유리 온실)', steps: [{ stoneblock: 30 }, { plank: 60 }, { shinystone: 10, flower: 40 }] },
  ] },
  orchard: { name: '공동 과수원', ages: [
    { look: '나뭇가지 울타리 과수원', steps: [{ branch: 30 }, { peachwood: 40, branch: 30, fruit: 10 }, { peachwood: 40, oak: 40, fruit: 25, fluff: 10 }, { graystone: 30, redstone: 30, fruit: 40, bug: 15 }, { hardwood: 20, fruit: 60, flower: 30, feather: 10, bug: 10 }],
      opens: ['과일나무 1그루 (준비 중)', '함께 물 주기 (준비 중)', '과일나무 더 (준비 중)', '다른 과일 (준비 중)', '황금 과일 (준비 중)'] },
    { look: '돌담 과수원 + 물레방아', steps: [{ stoneblock: 60 }, { plank: 60 }, { fruit: 60 }] },
  ] },
  museum: { name: '박물관', ages: [
    { look: '통나무 전시 오두막', steps: [{ oak: 50, graystone: 30 }, { oak: 50, birch: 50, graystone: 30, darkstone: 30, feather: 15 }, { birch: 60, pine: 60, hardwood: 20, lead: 10, crayon: 10, fossil: 8 }, { shinystone: 10, darkstone: 40, redstone: 40, flint: 30, eraser: 15, fossil: 10, bug: 20 }, { oldwood: 4, shinystone: 10, whisker: 10, fossil: 12, bug: 15, fish: 25, ironcase: 3 }],
      opens: ['물고기 기증 (준비 중)', '곤충 기증 (준비 중)', '화석 기증 (준비 중)', '몬스터 부산물 전시 (준비 중)', '보스 전시관 (준비 중)'] },
    { look: '돌블록 박물관 (기둥 입구)', steps: [{ stoneblock: 200 }, { plank: 200 }, { shinystone: 20 }] },
  ] },
  salon: { name: '미용실', ages: [
    { look: '통나무 미용실 (큰 거울)', steps: [{ birch: 30, graystone: 15 }, { birch: 40, peachwood: 30, flower: 20, fluff: 10 }, { peachwood: 40, pine: 40, redstone: 30, flower: 30, crayon: 10 }, { birch: 50, maple: 20, shinystone: 5, flower: 40, feather: 15, bug: 10 }, { wood: 100, hardwood: 20, shinystone: 10, flower: 60, feather: 20, fish: 10 }],
      opens: ['미용실 의자: 머리 모양·머리색 · 눈·코·입 바꾸기', '의자 둘 (준비 중)', '머리 장식 (준비 중)', '새 머리 모양 (준비 중)', '반짝 염색 (준비 중)'] },
    { look: '판자 미용실 (회전 간판)', steps: [{ stoneblock: 40 }, { plank: 80 }, { shinystone: 15, flower: 40 }] },
  ] },
  clothes: { name: '옷가게', ages: [
    { look: '통나무 옷가게 (진열창)', steps: [{ pine: 30, graystone: 15, fluff: 5 }, { pine: 40, birch: 30, fluff: 15, flower: 15 }, { birch: 40, peachwood: 40, redstone: 30, fluff: 20, crayon: 10 }, { oak: 50, maple: 20, shinystone: 5, fluff: 25, feather: 15, bug: 10 }, { wood: 100, hardwood: 20, shinystone: 10, fluff: 40, feather: 25, fish: 10 }],
      opens: ['옷 진열 · 피팅룸 · 옷 사기 (집 옷장에 모아요)', '진열대 더 (준비 중)', '옷 맞춤 색 (준비 중)', '특별한 옷 (준비 중)', '패션쇼 (준비 중)'] },
    { look: '판자 옷가게 (큰 쇼윈도)', steps: [{ stoneblock: 40 }, { plank: 80 }, { shinystone: 15, fluff: 40 }] },
  ] },
  ranch: { name: '사육장', ages: [
    { look: '통나무 울타리 사육장', steps: [{ oak: 30, branch: 30 }, { oak: 40, pine: 40, graystone: 30, fluff: 15 }, { birch: 50, pine: 50, maple: 20, hardwood: 20, fruit: 20, crayon: 10 }, { oak: 60, peachwood: 60, redstone: 40, flower: 30, spring: 15, bug: 10 }, { wood: 120, hardwood: 30, oldwood: 4, fruit: 40, whisker: 15, fossil: 5, fish: 15 }],
      opens: null }, // 아래 RANCH 에서 채운다
    { look: '돌담 사육장 + 여물통', steps: [{ stoneblock: 60 }, { plank: 80 }, { fruit: 40, shinystone: 10 }] },
  ] },
  dock: { name: '부두', ages: [
    { look: '통나무 뗏목 부두', steps: [{ pine: 30 }, { pine: 35, oak: 35, hardwood: 10, spring: 5 }, { hardwood: 30, branch: 40, darkstone: 30, flint: 15, fossil: 3 }, { oak: 40, birch: 40, branch: 40, spring: 15, bug: 10 }, { wood: 80, hardwood: 30, oldwood: 3, spring: 15, fish: 40 }],
      opens: ['바다 쪽 낚시 자리 (준비 중)', '큰 물고기 (준비 중)', '뗏목 (준비 중)', '낚시 대회 (준비 중)', '전설의 물고기 (준비 중)'] },
    { look: '판자 부두 + 낚시 오두막', steps: [{ stoneblock: 40 }, { plank: 150 }, { hardwood: 40 }] },
  ] },
  lighthouse: { name: '등대', ages: [
    { look: '나무 망루 봉화대', steps: [{ pine: 60 }, { pine: 50, oak: 50, maple: 30, redstone: 40, fluff: 10 }, { hardwood: 40, graystone: 40, darkstone: 40, crayon: 15, fossil: 4 }, { redstone: 50, graystone: 40, darkstone: 40, flint: 40, shinystone: 10, eraser: 15, bug: 10 }, { wood: 100, oldwood: 6, shinystone: 20, whisker: 15, fish: 20, ironcase: 3 }],
      opens: ['망루에서 멀리 보기 (준비 중)', '봉화 (준비 중)', '밤 불빛 (준비 중)', '반 깃발 (준비 중)', '반 전체 기념 칭호 (준비 중)'] },
    { look: '돌블록 등대', steps: [{ stoneblock: 400 }, { shinystone: 60 }, { goldwood: 3, ironcase: 5 }] },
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
];
console.assert(RANCH.length === WOOD_LEVELS && RANCH.every((r) => r.kinds.every((k) => MONSTERS[k])), 'ages: 사육장 레벨·몬스터 종류');
export const ranchMax = (lv) => (lv >= 1 ? RANCH[Math.min(lv, RANCH.length) - 1].max : 0);
export const ranchKinds = (lv) => RANCH.slice(0, Math.max(0, lv)).flatMap((r) => r.kinds);
BUILDINGS.ranch.ages[0].opens = RANCH.map((r, i) => `몬스터 ${r.max}마리 · ${r.kinds.map((k) => MONSTERS[k].name).join('·')}${i ? ' 더' : ''}`);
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
// 사육장 안 n 번째 몬스터의 자리 (4 × 3 칸) · 울타리 안인지 (반지름 r 인 몸이)
const RANCH_PLOT = PLOTS.find((p) => p.id === 'ranch');
export const ranchSpot = (i) => ({ x: RANCH_PLOT.x - 3.6 + (i % 4) * 2.4, z: RANCH_PLOT.z - 2.4 + Math.floor(i / 4) % 3 * 2.4 });
export const inRanch = (x, z, r = 0, margin = 0) => Math.abs(x - RANCH_PLOT.x) < RANCH_PLOT.w / 2 - 0.4 - r + margin && Math.abs(z - RANCH_PLOT.z) < RANCH_PLOT.d / 2 - 0.4 - r + margin;
// 사육장 몬스터는 가끔 자기 부산물(shared/loot.js)을 울타리 안 땅에 떨어뜨린다 (누구나 주울 수 있음)
// every 초마다 한 마리씩 chance 로 굴린다 (평균 한 마리에 4분쯤 하나) · 땅에는 기르는 마리 수까지만 쌓이고 life 초 뒤 사라진다
export const RANCH_DROP = { every: 30, chance: 1 / 8, life: 600 };
// 떨어진 물건(Drop)의 k 로 '사육장 n 번째 몬스터가 떨어뜨림'을 알린다 (과일나무 번호 0 이상 · 그 밖의 물건 -1 과 겹치지 않게)
export const ranchDropK = (i) => -2 - i;
export const ranchDropOf = (k) => (k <= -2 ? -2 - k : -1);

// ── 무엇이 열려 있나 ──
export const BUILD_REACH = 3.5; // 공사 표지판에서 이만큼(m) 안이어야 재료를 낼 수 있다
// 새 마을: 1시대, 아무것도 안 지음. open: 선생님이 연 공사 (학급 마을은 다리 둘부터, 체험 마을은 모두)
// 늘 열려 있는 공사 (선생님이 닫을 수 없다): 마을회관 (이게 서야 다른 건물을 짓는다) · 상점 (사람 상인 없이 반이 지은 상점 계산대에서 사고판다) · 작업장 (지어야 도끼·곡괭이 말고 다른 것도 만든다)
export const ALWAYS_OPEN = ['townhall', 'shop', 'smithy', 'salon', 'clothes']; // 미용실·옷가게도 처음부터 지을 수 있다
export function newVillage(all = false) {
  return { age: 1, built: {}, bossDown: [], open: all ? Object.keys(BUILDINGS) : [...ALWAYS_OPEN, 'bridgeW', 'bridgeE'], work: {}, thanks: {}, ranch: [] };
}
// 저장해 둔 마을을 다시 검사해서 되돌림 (모르는 값은 버린다)
export function cleanVillage(v, all = false) {
  const out = newVillage(all);
  if (!v || typeof v !== 'object') return out;
  const n = (x, max) => Math.max(0, Math.min(max, Math.floor(Number(x)) || 0));
  out.age = Math.max(1, n(v.age, AGE_MAX));
  out.bossDown = Array.isArray(v.bossDown) ? [...new Set(v.bossDown.map((a) => n(a, AGE_MAX)).filter(Boolean))] : [];
  // 사육장에 풀어 놓은 몬스터 [[종류, 레벨, 풀어 준 학생 이름], …]
  if (Array.isArray(v.ranch)) out.ranch = v.ranch.filter((e) => Array.isArray(e) && petOf(petKey(e[0], e[1]))).slice(0, RANCH.at(-1).max).map(([k, lv, who]) => [k, lv, String(who ?? '').slice(0, 12)]);
  if (Array.isArray(v.open)) out.open = [...new Set([...ALWAYS_OPEN, ...v.open.filter((id) => BUILDINGS[id])])];
  for (const id of Object.keys(BUILDINGS)) {
    const a = n(v.built?.[id], BUILDINGS[id].ages.length);
    if (a) out.built[id] = a;
    const w = v.work?.[id];
    if (w && typeof w === 'object') {
      const got = {};
      for (const [m, k] of Object.entries(w.got ?? {})) if (MATS[m] && n(k, 1e6)) got[m] = n(k, 1e6);
      out.work[id] = { s: n(w.s, BUILD_STEPS.length - 1), got };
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
export const countMat = (bag, mat) => pickMat(bag, mat, Infinity).reduce((s, [, k]) => s + k, 0);
export const signOf = (id) => plotSign(PLOTS.find((p) => p.id === id));

// ── 다 지은 건물이 길을 막는 곳 · 새 다리 ──
// 다리: 터(강 남쪽 둑의 표지판 자리) x 에서 강을 건너는 다리 (가운데 다리 BRIDGE 와 같은 폭)
export const BRIDGE_PLOTS = ['bridgeW', 'bridgeE'];
export const bridgeX = (id) => PLOTS.find((p) => p.id === id).x;
export function onNewBridge(x, z, built, radius = 0.3) {
  for (const id of BRIDGE_PLOTS) {
    if (!(built?.[id] > 0)) continue;
    const bx = bridgeX(id);
    if (Math.abs(x - bx) < BRIDGE.halfWidth - radius * 0.5 && Math.abs(z - riverCenterZ(bx)) < RIVER_HALF_WIDTH + 1.5) return true;
  }
  return false;
}
// 나무 시대 레벨마다 집 크기 (터 안쪽 너비에 대한 비율, Lv1~5). 그리기(client/src/build.js)와 부딪히기(inBuilt)가 같이 쓴다
export const GROW = [0.62, 0.72, 0.82, 0.91, 1];
// 건물이 막는 네모 (터보다 조금 안쪽, 레벨이 낮으면 집이 작은 만큼 작게). 과수원·부두·게시판·다리는 막지 않는다 (울타리·발판·얇은 판)
const OPEN_PLOTS = new Set(['orchard', 'ranch', 'dock', 'board', ...BRIDGE_PLOTS]); // 사육장도 울타리라 학생은 드나든다 (몬스터만 못 나감)
export function inBuilt(x, z, built, radius = 0.3) {
  for (const p of PLOTS) {
    if (OPEN_PLOTS.has(p.id) || !(built?.[p.id] > 0)) continue;
    const k = GROW[Math.min(GROW.length, built[p.id]) - 1];
    const hw = ((p.w - 1.4) * k + 0.2) / 2 + radius;
    const hd = ((p.d - 1.4) * k + 0.2) / 2 + radius;
    if (Math.abs(x - p.x) < hw && Math.abs(z - p.z) < hd) return true;
  }
  // 상점 건물 앞 계산대 판 (터 바깥으로 나와 있다. client/src/build.js 상점 모양)
  if (built?.shop > 0 && Math.abs(x - SHOP_COUNTER.x) < 2.3 + radius && Math.abs(z - 0.6) < 0.3 + radius) return true;
  // 작업대 (작업장·가구 공방·마을회관이 Lv1 로 서면 건물 앞에 생긴다)
  for (const [id, b] of [['smithy', WORKBENCH], ['workshop', FURN_BENCH], ['townhall', DECOR_BENCH]]) if (built?.[id] > 0 && Math.abs(x - b.x) < 0.75 + radius && Math.abs(z - b.z) < 0.35 + radius) return true;
  return false;
}
// v: 마을 상태 { age: 지금 시대(1~), built: { [건물 id]: 다 지은 시대 수 (0 = 아직) }, bossDown: [잡은 시대 번호…] }
export const builtAge = (v, id) => v.built?.[id] ?? 0;
// 나무 시대 건물 레벨 0~5: 나무 시대 건물을 다 지었으면 5, 짓는 중이면 다 채운 레벨 수 (0 = 빈 터)
export function buildLevel(v, id) {
  if (!BUILDINGS[id] || !v) return 0;
  if (builtAge(v, id) >= 1) return BUILDINGS[id].ages[0].steps.length;
  return v.work?.[id]?.s ?? 0;
}
// 건물이 서 있는지 (Lv1 부터): { [건물 id]: 레벨 1~5 (다 지었으면 5) }. 다리 건너기·건물에 부딪히기에 쓴다 (onNewBridge · inBuilt 의 built 자리에 넣는다)
export function standing(v) {
  const out = {};
  for (const id of Object.keys(BUILDINGS)) if (buildLevel(v, id) >= 1) out[id] = buildLevel(v, id);
  return out;
}// 1시대 마을회관을 다음 레벨로 올리려면 주요 건물(HALL_NEEDS)이 먼저 지금 마을회관 레벨까지 올라와 있어야 한다 (Lv1 은 바로)
export const HALL_NEEDS = ['shop', 'smithy'];
// 아직 덜 올라온 주요 건물 id 목록 (비었으면 올릴 수 있음)
export function hallWait(v) {
  const lv = buildLevel(v, 'townhall');
  if (lv < 1 || builtAge(v, 'townhall') >= 1) return [];
  return HALL_NEEDS.filter((id) => buildLevel(v, id) < lv);
}
// 못 짓는 까닭 (canBuild 가 false 일 때, 시대 문제가 아니면): 마을회관이면 주요 건물을, 다른 건물이면 마을회관을 먼저
export function waitText(v, id) {
  const w = id === 'townhall' ? hallWait(v) : [];
  return w.length ? `${w.map((b) => BUILDINGS[b].name).join('·')}을(를) 먼저 Lv${buildLevel(v, 'townhall')}까지 올려요. 그래야 마을회관을 올릴 수 있어요`
    : '마을회관을 먼저 올려야 해요. 다른 건물은 마을회관 레벨까지만 올라가요';
}
// 이 건물의 다음 시대 공사를 시작할 수 있나: 지금 시대를 넘지 않고, 앞 시대가 다 지어져 있어야 한다.
// 2시대부터는 마을회관이 먼저 올라가야 다른 건물을 올릴 수 있다 (1시대는 선생님이 연 순서대로)
export function canBuild(v, id) {
  const next = builtAge(v, id) + 1;
  if (!BUILDINGS[id] || next > v.age || next > BUILDINGS[id].ages.length) return false;
  if (next >= 2 && id !== 'townhall' && builtAge(v, 'townhall') < next) return false;
  // 1시대: 다른 건물은 마을회관 레벨까지만 올린다 (마을회관 Lv1 이어야 Lv1, Lv3 이어야 Lv3 … · 다리는 길이라서 상관없다)
  // 작업장 Lv1 은 처음부터 (흔들어 모은 목재로 지어야 도끼·곡괭이를 만들어 마을회관 재료를 모은다)
  if (next === 1 && id !== 'townhall' && !BRIDGE_PLOTS.includes(id) && !(id === 'smithy' && buildLevel(v, id) === 0) && buildLevel(v, id) + 1 > buildLevel(v, 'townhall')) return false;
  if (next === 1 && id === 'townhall' && hallWait(v).length) return false;
  return true;
}
// 다음 시대로 넘어갈 수 있나: 이 시대 보스를 반이 잡았고, 마을회관이 이 시대 건물로 다 지어졌다
export function canAdvance(v) {
  const a = ageOf(v.age);
  if (!a || v.age >= AGE_MAX) return false;
  return (v.bossDown ?? []).includes(v.age) && builtAge(v, 'townhall') >= v.age;
}
// 지금 시대에 쓸 수 있는 재료 묶음인가 (가방에 넣거나 작업장에서 다듬을 때)
export const matOpen = (v, mat) => (MATS[mat]?.age ?? Infinity) <= v.age;
