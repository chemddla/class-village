// 마을 꾸미기 (설계: docs/마을_꾸미기_설계.md): 마을회관 앞 꾸미기 작업대에서 학생이 자기 재료·돈으로 꾸밈 하나를 만들면,
// 그 종류가 들어갈 수 있는 지도의 정해진 자리(DECOR_SPOTS) 가운데 아직 빈 첫 자리에 바로 생긴다.
// 같은 종류를 여러 번 만들면 다음 빈자리에 하나씩 더 생긴다. 모양은 만든 학생이 고른 그대로.
// 마을 저장: v.decor = { [자리 id]: [꾸밈 id, 만든 학생 이름] }
import { countMat } from './ages.js';
import { lvGa, LACK } from './shop.js';
import { DECOR_BENCH, PLAZA, WORLD, PLOTS, plotBody, CAFE_TERRACE, TOWN_LOTS, HOUSE_ZONES, plotSign, inLot, inPlaza, onRoad, ROADS, planRoadLv, townLotAt, isBlocked, waterAt, riverCenterZ, RIVER_HALF_WIDTH, lakeDist, PORTALS, VILLAGE_MOBS } from './world.js';
import { PLAN_ROADS, PLAN_SQUARES, roadPath, roadDist } from './town-plan.js';
import { PLAY_PORTAL } from './race.js';
import { RUSH_PORTAL } from './rush.js';
import { eul, iga } from './josa.js';

// 분류: 자리마다 받는 분류가 하나 (의자 자리에는 의자 종류만)
export const DECOR_CATS = {
  seat: '의자', lamp: '가로등', bed: '꽃상자·화단', sign: '이정표', rest: '쉼터', play: '놀이터', arch: '꽃 아치', scare: '허수아비', monument: '기념물', pave: '바닥', yard: '터 바닥',
};
// 꾸미기 창구 탭: 어울리는 분류끼리 (탭 안은 적힌 분류 차례 → 마을회관 레벨 차례)
export const DECOR_TABS = [
  { id: 'rest', icon: '🪑', name: '쉼터', cats: ['seat', 'rest'] },
  { id: 'light', icon: '🏮', name: '불빛', cats: ['lamp'] },
  { id: 'garden', icon: '🌼', name: '꽃·정원', cats: ['bed', 'arch', 'scare'] },
  { id: 'play', icon: '🎠', name: '놀이', cats: ['play'] },
  { id: 'mark', icon: '🚩', name: '기념·안내', cats: ['monument', 'sign'] },
  { id: 'road', icon: '🛣️', name: '도로 정비', cats: ['pave'] },
  { id: 'yard', ico: 'yard', name: '터 바닥', cats: ['yard'] }, // 학생이 어느 건물 터에 깔지 고른다 (docs/건물_터_바닥_설계.md) · 아이콘은 색연필 그림 (client/src/icons.js ICO.yard)
];

// 꾸밈 종류. lv: 마을회관 레벨 · cost: 재료 묶음(shared/ages.js MATS) → 개수 · price: 돈(원)
// r: 막는 둥근 둘레 반지름 (0 = 지나갈 수 있음) · seats: 앉는 자리 [앞(+z 쪽) 기준 x, z, 앉아서 보는 방향(자리 방향에 더함)]
// ride: 타는 것 ('swing' 그네 · 'seesaw' 시소, 앉으면 흔들리거나 오르내린다) · reach: 앉는 자리에서 이만큼 안이면 앉는다 (틀이 커서 멀리서도)
export const DECOR = [
  // 의자 (Lv1)
  { id: 'bench_log', cat: 'seat', icon: '🪵', name: '통나무 벤치', lv: 1, price: 20, r: 0.5, cost: { oak: 6, branch: 4 },
    seats: [[-0.45, 0.05, 0], [0.45, 0.05, 0]], desc: '반 가른 통나무와 그루터기 다리. 둘이 나란히 앉아요' },
  { id: 'stool_stump', cat: 'seat', icon: '🪑', name: '그루터기 의자 셋', lv: 1, price: 20, r: 0.75, cost: { wood: 6, graystone: 3 },
    seats: [[0, 0.55, Math.PI], [-0.48, -0.28, Math.PI / 3], [0.48, -0.28, -Math.PI / 3]], desc: '낮은 그루터기 셋을 동그랗게. 셋이 마주 앉아요' },
  { id: 'bench_back', cat: 'seat', icon: '🛋️', name: '등받이 벤치', lv: 2, price: 40, r: 0.55, cost: { oak: 8, pine: 4, darkstone: 3 },
    seats: [[-0.45, 0.05, 0], [0.45, 0.05, 0]], desc: '판 셋에 등받이와 팔걸이. 기대어 쉬어요' },
  { id: 'bench_flower', cat: 'seat', icon: '🌸', name: '꽃 벤치', lv: 3, price: 60, r: 0.8, cost: { peachwood: 8, flower: 8, redstone: 4 },
    seats: [[-0.45, 0.05, 0], [0.45, 0.05, 0]], desc: '등받이 벤치 양옆에 꽃상자' },
  // 꽃상자·화단 (Lv1)
  { id: 'flowerbox', cat: 'bed', icon: '🌼', name: '꽃상자', lv: 1, price: 15, r: 0.5, cost: { wood: 4, flower: 6 }, desc: '나무 상자에 꽃 한가득' },
  { id: 'planter_round', cat: 'bed', icon: '🪴', name: '둥근 돌 화단', lv: 2, price: 40, r: 0.75, cost: { graystone: 6, redstone: 4, flower: 6, fruit: 2 }, desc: '돌을 둘러 쌓은 화단에 작은 나무 한 그루' },
  // 이정표 (Lv1)
  { id: 'signpost', cat: 'sign', icon: '🪧', name: '이정표', lv: 1, price: 15, r: 0.25, cost: { pine: 5, branch: 4 }, desc: '기둥에 팻말 셋. 길 찾기를 도와요' },
  // 가로등 (Lv2)
  { id: 'lamp_torch', cat: 'lamp', icon: '🔥', name: '횃불 기둥', lv: 2, price: 25, r: 0.25, cost: { pine: 4, branch: 6, darkstone: 2 }, desc: '돌 받침 위 통나무 기둥 꼭대기에 흔들리는 불꽃' },
  { id: 'lamp_lantern', cat: 'lamp', icon: '🏮', name: '통나무 등불', lv: 2, price: 35, r: 0.25, cost: { pine: 5, oak: 3, crayon: 2 }, desc: '기둥 끝 가로대에 매단 종이 등' },
  { id: 'lamp_firefly', cat: 'lamp', icon: '✨', name: '반딧불 등불', lv: 4, price: 50, r: 0.25, cost: { oak: 4, bug: 2, fluff: 3 }, desc: '유리병 안에 곤충 불빛이 둥실' },
  { id: 'lamp_shiny', cat: 'lamp', icon: '💎', name: '반짝이 등불', lv: 5, price: 80, r: 0.3, cost: { graystone: 8, shinystone: 1, hardwood: 2 }, desc: '반짝이는 돌을 얹은 돌기둥. 빛이 천천히 숨 쉬어요' },
  // 쉼터 (Lv3)
  { id: 'well', cat: 'rest', icon: '🪣', name: '우물', lv: 3, price: 80, r: 0.95, cost: { graystone: 12, darkstone: 6, oak: 6, hardwood: 2 }, desc: '돌 둘레에 나무 지붕과 두레박' },
  { id: 'campfire', cat: 'rest', icon: '🏕️', name: '모닥불 자리', lv: 3, price: 60, r: 0.55, cost: { redstone: 8, wood: 8, branch: 8 },
    seats: [[0, 1.3, Math.PI], [0, -1.3, 0], [1.3, 0, -Math.PI / 2], [-1.3, 0, Math.PI / 2]], desc: '돌을 두른 모닥불. 넷이 둘러앉아요' },
  // 놀이터 (Lv4)
  { id: 'swing', cat: 'play', icon: '🎠', name: '통나무 그네', lv: 4, price: 70, r: 1.1, cost: { oak: 8, hardwood: 3, spring: 3 }, ride: 'swing', reach: 1.7,
    seats: [[-0.45, 0, 0], [0.45, 0, 0]], desc: '통나무 틀에 그네 둘. 앉으면 앞뒤로 흔들려요' },
  { id: 'seesaw', cat: 'play', icon: '⚖️', name: '시소', lv: 4, price: 60, r: 1.2, cost: { birch: 6, graystone: 4, eraser: 2 }, ride: 'seesaw', reach: 1.6,
    seats: [[-1.0, 0, Math.PI / 2], [1.0, 0, -Math.PI / 2]], desc: '가운데 돌 받침 위 긴 판. 둘이 양 끝에 앉으면 번갈아 오르내려요' },
  { id: 'scarecrow', cat: 'scare', icon: '🧑‍🌾', name: '허수아비', lv: 4, price: 40, r: 0.3, cost: { branch: 6, feather: 4, whisker: 1 }, desc: '과수원을 지키는 밀짚 허수아비' },
  { id: 'arch_flower', cat: 'arch', icon: '💐', name: '꽃 아치', lv: 4, price: 80, r: 0, cost: { birch: 8, flower: 12, branch: 6 }, desc: '길 위를 가로지르는 꽃 터널' },
  // 기념물 (Lv5)
  { id: 'sundial', cat: 'monument', icon: '🕰️', name: '해시계', lv: 5, price: 120, r: 0.7, cost: { graystone: 12, shinystone: 1, flint: 4 }, desc: '돌판 위 바늘 그림자가 지금 시각을 가리켜요' },
  { id: 'flagpole', cat: 'monument', icon: '🚩', name: '반 깃발대', lv: 5, price: 150, r: 0.35, cost: { pine: 10, hardwood: 3, crayon: 4, oldwood: 1 }, desc: '높은 기둥에 우리 반 깃발' },
  // 바닥 (광장·큰길에 깐다, 지나갈 수 있음): 자리 하나 = 광장 또는 큰길 한 토막 (DECOR_SPOTS 의 area)
  { id: 'pave_pebble', cat: 'pave', icon: '🪨', name: '자갈 바닥', lv: 1, price: 30, r: 0, cost: { graystone: 12, darkstone: 4 }, desc: '동글동글 자갈을 촘촘히. 광장부터 큰길 한 토막씩 차례로 깔려요' },
  { id: 'pave_stone', cat: 'pave', icon: '⬜', name: '돌판 바닥', lv: 2, price: 50, r: 0, cost: { graystone: 20, darkstone: 8 }, desc: '네모난 돌판을 반듯하게 깔아요. 광장부터 차례로' },
  { id: 'pave_brick', cat: 'pave', icon: '🧱', name: '벽돌 바닥', lv: 3, price: 70, r: 0, cost: { redstone: 20, graystone: 8, wood: 4 }, desc: '붉은 벽돌을 바구니 엮듯이. 광장부터 차례로' },
  // 터 바닥 (2026-12-20, docs/건물_터_바닥_설계.md): 건물이 선 터 둘레와 앞마당에 깐다. 어느 터에 깔지는 학생이 고르고, 바닥은 고르지 않는다:
  // 같은 터에 다시 내면 한 단계씩 올라간다 (YARD_STEPS 차례). 마지막 단계는 마을 어디서나 같은 무늬를 한 격자에 깔아 이웃 마당·동네와 이음매 없이 이어진다
  // (그림은 client/src/item-icons.js yardSvg)
  { id: 'yard_dirt', cat: 'yard', name: '흙 마당', lv: 1, price: 15, r: 0, cost: { graystone: 4, wood: 4 }, desc: '흙을 단단히 다져 작은 돌을 박았어요. 마당의 첫 단계' },
  { id: 'yard_pebble', cat: 'yard', name: '자갈 마당', lv: 2, price: 30, r: 0, cost: { graystone: 10, darkstone: 3 }, desc: '흙 위에 자갈을 촘촘히. 길의 자갈 바닥과 같은 돌' },
  { id: 'yard_stone', cat: 'yard', name: '건물 마당', lv: 3, price: 50, r: 0, cost: { graystone: 16, darkstone: 6 }, desc: '그 건물다운 바닥과 테두리를 깔아요. 상점은 체크 타일이에요' },
  { id: 'yard_town', cat: 'yard', name: '건물 마당 완성', lv: 4, price: 80, r: 0, cost: { graystone: 16, redstone: 8, darkstone: 6, wood: 4 }, desc: '마지막 단계. 문 앞 무늬와 건물다운 테두리 장식을 더해요' },
];
export const DECOR_BY_ID = Object.fromEntries(DECOR.map((d) => [d.id, d]));

export { DECOR_BENCH }; // 마을회관 안 꾸미기 창구 (자리는 shared/world.js)

// 꾸밈 자리: 같은 분류는 적힌 차례대로 채운다 (광장부터). rot: 꾸밈 앞이 보는 방향 (앞 = (sin rot, cos rot))
// 광장 가운데는 (0, 5), 반지름 13m. 큰길 어귀·들판·놀이터 포탈 둘레는 비웠다. 자리 점검: node shared/decor.check.js
// 주택 마을 길 토막 (shared/world.js ROADS 의 주택 마을 길·골목과 같은 값, 겹치지 않게 나눔): 동서 길 + 그 길 남쪽(다음 길까지)의 골목 토막
// 골목 x: 동쪽 -31.5 ~ -28.5 · 가운데 -62.5 ~ -59.5 · 서쪽 -93.5 ~ -90.5 · 동쪽 끝 -14.5 ~ -11.5 (3번 길 남쪽)
const alleys = (z0, z1, xs) => xs.map((x) => [x, x + 3, z0, z1]);
const HOUSING_PAVE = [
  [[-60, -28.5, 1.5, 4.5], [-31.5, -28.5, -5, 1.5], ...alleys(4.5, 17.5, [-31.5, -62.5])], // 1번 길 동쪽 + 동쪽 골목 머리 · 2번 길까지
  [[-108, -60, 1.5, 4.5], [-50, -48, -9, 1.5], ...alleys(4.5, 17.5, [-93.5])], // 1번 길 서쪽 + 서쪽 다리 터 골목
  [[-108, -28.5, 17.5, 20.5], ...alleys(20.5, 33.5, [-31.5, -62.5, -93.5])], // 2번 길
  [[-108, -11.5, 33.5, 36.5], ...alleys(36.5, 49.5, [-31.5, -62.5, -93.5, -14.5])], // 3번 길
  [[-108, -1.5, 49.5, 52.5], ...alleys(52.5, 65.5, [-31.5, -62.5, -93.5, -14.5])], // 4번 길 (남쪽 큰길까지)
  [[-108, -11.5, 65.5, 68.5], ...alleys(68.5, 81.5, [-31.5, -62.5, -93.5, -14.5])], // 5번 길
  [[-108, -11.5, 81.5, 84.5], ...alleys(84.5, 97.5, [-31.5, -62.5, -14.5])], // 6번 길
].map((rects, i) => ({ id: `fH${i + 1}`, cat: 'pave', x: (rects[0][0] + rects[0][1]) / 2, z: rects[0][2] + 1.5, rot: 0, area: { rects } }));
// 아직 건물이 없는 새 터 (카페·가차샵처럼 PLOTS 로 지은 터는 뺀다)
export const EMPTY_LOTS = TOWN_LOTS.filter((p) => !PLOTS.some((q) => q.planLot === p.id));
const C = [PLAZA.x, PLAZA.z]; // 광장 가운데 (2026-12-20 넓힘: (0, 5) 반지름 13m · 광장 자리는 예전 자리를 가운데에서 13/8 배로 벌림)
const face = (x, z, t = C) => Math.atan2(t[0] - x, t[1] - z);
const spot = (id, cat, x, z, rot = face(x, z), area = '') => ({ id, cat, x, z, rot, area });
export const LAMP_GAP = 8; // 가로등(횃불 포함)끼리 가장 가까운 거리 (m): 네거리·나란한 길에서 몰리지 않게
export const DECOR_SPOTS = [
  // ── 광장 ──
  spot('pS1', 'seat', 5.8, 1.6), spot('pS2', 'seat', -5.8, 1.6), spot('pS3', 'seat', 4.1, 11.2), spot('pS4', 'seat', -4.1, 11.2),
  spot('pB1', 'bed', 8.2, -4.6), spot('pB2', 'bed', -8.2, -4.6), spot('pB3', 'bed', 9.6, 11.6), spot('pB4', 'bed', -9.6, 11.6),
  spot('pL1', 'lamp', 4.1, -7.6), spot('pL2', 'lamp', -4.1, -7.6), spot('pL3', 'lamp', 12.6, 0.8), spot('pL4', 'lamp', -12.6, 0.8),
  spot('pL5', 'lamp', 12.6, 9.3), spot('pL6', 'lamp', -12.6, 9.3), spot('pL7', 'lamp', 4.1, 18.2), spot('pL8', 'lamp', -4.1, 18.2),
  spot('pC', 'rest', 0, 5, Math.PI),
  spot('pG1', 'sign', -6.8, -6.0, Math.PI),
  // ── 남쪽 큰길 (마을회관 → 부두) ──
  spot('hL1', 'lamp', 2.6, 22), spot('hS1', 'seat', 2.6, 27.0, -Math.PI / 2), spot('hM1', 'monument', -2.9, 45.0),
  spot('sL1', 'lamp', -2.5, 35), spot('sL2', 'lamp', 2.5, 47), spot('sS1', 'seat', -2.6, 41, Math.PI / 2), spot('sL3', 'lamp', -2.5, 59),
  spot('sS2', 'seat', 2.6, 57, -Math.PI / 2), spot('sL4', 'lamp', 2.5, 71), spot('sL5', 'lamp', -2.5, 83), spot('sL6', 'lamp', 2.5, 95), spot('sL7', 'lamp', -2.5, 107),
  // ── 북쪽 큰길 (다리 → 박물관) ──
  spot('nL1', 'lamp', 2.5, -18), spot('nL2', 'lamp', -2.5, -30), spot('nS1', 'seat', 2.6, -26, -Math.PI / 2), spot('nL3', 'lamp', 2.5, -42), spot('nL4', 'lamp', -2.5, -54),
  spot('nA1', 'arch', 0, -17.5, Math.PI),
  // ── 서쪽 큰길 (상점 → 주택 마을) ──
  spot('wL1', 'lamp', -14, 5.4), spot('wL2', 'lamp', -22, 0.6), spot('wL3', 'lamp', -27.3, 5.8), spot('wG1', 'sign', -26.5, 1.05, Math.PI / 2),
  spot('wA1', 'arch', -27.2, 3, -Math.PI / 2),
  // ── 동쪽 큰길 (작업장 → 과수원) ──
  spot('eL1', 'lamp', 23, 5.4), spot('eL2', 'lamp', 22, 0.6), spot('eL3', 'lamp', 33, 5.4), spot('eL4', 'lamp', 39.4, 0.6), spot('eL5', 'lamp', 55, 5.4),
  spot('eK1', 'scare', 46.5, 17, Math.PI / 2), spot('eK2', 'scare', 61, 24, 0), // 과수원 서쪽 (사육장 사이) · 남쪽 울타리 밖
  // ── 놀이터 (광장 남서쪽, 마을회관과 가구 공방 사이) ──
  spot('yP1', 'play', -7.5, 18.2, 0), spot('yP2', 'play', -11.5, 17.6, 0),
  // ── 바닥: 광장 → 큰길 가까운 토막 → 먼 토막. area: { r } 광장 동그라미 · { rects: [[x0, x1, z0, z1]] } 길 (shared/world.js ROADS 안) ──
  // 길 토막은 광장 테두리 안쪽(가운데에서 12m = 돌판 0.6m·벽돌 0.8m 칸의 배수)부터 시작: 광장을 깔면 그 어귀는 테두리를 끊고 길 바닥이 이어진다 (client/src/decor.js paveParts)
  spot('fP', 'pave', PLAZA.x, PLAZA.z, 0, { r: PLAZA.r }),
  spot('fS1', 'pave', 0, 24, 0, { rects: [[-1.5, 1.5, 17, 30]] }), // 남쪽 큰길
  spot('fW1', 'pave', -20, 3, 0, { rects: [[-28.5, -12, 1.5, 4.5]] }),
  spot('fE1', 'pave', 21, 3, 0, { rects: [[12, 30, 1.5, 4.5]] }),
  spot('fN1', 'pave', 0, -22, 0, { rects: [[-1.5, 1.5, -40, -7]] }), // 다리 밑 강은 비운다 (화면에서)
  spot('fS2', 'pave', 0, 50, 0, { rects: [[-1.5, 1.5, 30, 70]] }),
  spot('fE2', 'pave', 44, 3, 0, { rects: [[30, 58, 1.5, 4.5], [49, 51, -8.5, 1.5]] }),
  spot('fS3', 'pave', 0, 92, 0, { rects: [[-1.5, 1.5, 70, 114]] }),
  spot('fN2', 'pave', 0, -76, 0, { rects: [[-1.5, 1.5, -112, -40]] }),
  // 주택 마을 길 (2026-12-19, 도로 정비): 큰길 다음에 동쪽 → 서쪽, 북쪽 → 남쪽 차례. 길 하나(+ 그 길에서 남쪽으로 다음 길까지의 골목 토막)가 자리 하나
  ...HOUSING_PAVE,
];
// 도시계획 길·광장 (2026-12-20, shared/town-plan.js): 마을회관 레벨(lv)이 되어 그 길·광장이 열려야 꾸밈이 들어간다. 맨 뒤에 붙여 예전 자리 차례는 그대로
DECOR_SPOTS.push(...planSpots(DECOR_SPOTS));
// 터 바닥 자리 (2026-12-20): 건물 터마다 하나. 목록 차례는 광장에서 가까운 곳부터 (창구 목록 차례일 뿐, 학생이 고른다)
DECOR_SPOTS.push(...yardSpots());
// 동네 정비 자리 (2026-12-20): 터 바닥이 동네에 반 넘게 깔리면 그 동네 맨땅을 모두 깐다 (학생이 만드는 꾸밈이 아니라 저절로 · 저장하지 않음, 아래 withFill)
DECOR_SPOTS.push(...fillSpots());
// 도시계획 꾸밈 자리: 둥근 광장마다 가운데 꾸밈(광장 성격) + 의자 둘 + 바닥 · 길마다 가로등(약 14m 간격, 양쪽 번갈아) + 바닥 한 토막
// 자리는 나무·바위·건물 터·새 터·표지판·포탈·몬스터 길·다른 길을 피해 고른다 (점검: node shared/decor.check.js)
// 꺾은선 pts 를 거의 같은 길이 토막들로 자른다 (자른 곳은 두 토막이 같은 점을 나눠 가짐)
function roadPieces(pts, piece) {
  const seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  const total = seg.reduce((a, b) => a + b, 0), n = Math.max(1, Math.round(total / piece)), len = total / n;
  const out = [];
  let cur = [pts[0]], left = len;
  for (let i = 0; i < seg.length; i++) {
    let [ax, az] = pts[i], d = seg[i];
    const [bx, bz] = pts[i + 1];
    while (d > left + 1e-6 && out.length < n - 1) {
      const t = left / d, c = [ax + (bx - ax) * t, az + (bz - az) * t];
      if (left > 1e-6) cur.push(c); // 끊는 자리가 꺾이는 점과 같으면 같은 점을 두 번 넣지 않는다 (길이 0 토막은 방향이 없어 이음매가 비스듬해졌다)
      out.push(cur);
      cur = [c];
      [ax, az] = c;
      d -= left;
      left = len;
    }
    cur.push(pts[i + 1]);
    left -= d;
  }
  out.push(cur);
  return out;
}
// 터 바닥 넓이: 터(관리 건물은 그 건물)를 뒤·양옆 0.6m, 문 쪽은 길·광장 가장자리에 닿을 때까지(3m 까지) 넓힌 네모.
// 넓히다 길·광장·물·다른 터(사이 가운데 선까지)·포탈에 닿으면 거기서 멈춘다. 넓이 안 나무·바위 둘레는 화면에서 비운다 (나무가 마당 돌 사이로 자란다). 길·광장에 닿은 쪽은 0.1m 더 들어가 이음새가 겹친다 (높은 바닥이 덮는다)
// hole: 건물 몸통 (터 - 1.4m, client/src/build.js) · under: 그 가운데 칸을 안 놓을 네모들 (카페는 건물과 테라스 데크를 따로: 그 사이 틈에 풀이 비쳤다 · 데크는 가장자리 0.3m 만 밑에 깐다). plot: '건물이 섰나'를 볼 터 id
function yardSpots() {
  const YARD_PLOTS = ['shop', 'smithy', 'townhall', 'workshop', 'seed', 'pharmacy', 'forge', 'salon', 'clothes', 'museum', 'gallery', 'ranch', 'orchard', 'dock', 'lighthouse', 'cafe', 'gacha', 'training', 'mercs', 'magetower']; // (함수 안: 위에서 먼저 불린다)
  // 남의 터: 모든 터 (울타리 밭인 과수원·사육장 포함) + 관리 건물 + 새 터
  const rects = [...PLOTS.map((p) => ({ id: p.id, ...p })), ...PLOTS.filter((p) => p.hut).map((p) => ({ id: p.id, ...p.hut })), ...EMPTY_LOTS.map((p) => ({ id: `lot:${p.id}`, ...p }))];
  const gap = (r, x, z) => Math.hypot(Math.max(Math.abs(x - r.x) - r.w / 2, 0), Math.max(Math.abs(z - r.z) - r.d / 2, 0)); // 네모까지 거리
  const road = (x, z) => onRoad(x, z) || inPlaza(x, z) || planRoadLv(x, z) > 0;
  const inner = (r) => [r.x - r.w / 2 + 0.7, r.x + r.w / 2 - 0.7, r.z - r.d / 2 + 0.7, r.z + r.d / 2 - 0.7];
  const out = [], T = CAFE_TERRACE;
  for (const id of YARD_PLOTS) {
    const p = PLOTS.find((q) => q.id === id), b = p.hut ?? p, me = rects.find((r) => r.id === id && r.x === b.x);
    const other = (x, z) => {
      const mine = gap(me, x, z);
      return rects.some((r) => r !== me && r.id !== id && Math.abs(x - r.x) - r.w / 2 <= mine && Math.abs(z - r.z) - r.d / 2 <= mine && gap(r, x, z) <= mine); // 한쪽으로만 봐도 더 먼 터는 바로 거른다
    }; // 남의 터 쪽 (사이 가운데 선 너머)
    const stop = (x, z) => waterAt(x, z) || rects.some((r) => r !== me && r.id === id && gap(r, x, z) <= 0) // 제 울타리 밭은 그 안만 피한다 (관리 건물이 붙어 있다)
      || [...PORTALS, PLAY_PORTAL, RUSH_PORTAL].some((q) => Math.hypot(x - q.x, z - q.z) < 2.2);
    let [x0, x1, z0, z1] = [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2];
    // 한쪽 넓히기: side 'w' 'e' 'n' 's' · 그 쪽 가장자리를 따라 0.25m 마다 짚어 0.05m 씩 내민다
    const grow = (side) => {
      const front = side === p.door, max = front ? 3.3 : 0.6; // 앞은 3m 떨어진 길까지 (줄 맞춘 가게들이 큰길에서 3m)
      const pts = (t) => {
        const along = (a0, a1) => Array.from({ length: Math.max(2, Math.ceil((a1 - a0) / 0.25) + 1) }, (_, i) => a0 + ((a1 - a0) * i) / Math.max(1, Math.ceil((a1 - a0) / 0.25)));
        if (side === 'w') return along(z0, z1).map((z) => [x0 - t, z]);
        if (side === 'e') return along(z0, z1).map((z) => [x1 + t, z]);
        // (옆으로 넓힌 모서리는 이웃 터와 가운데 선에 붙거나 길에 들어가 있다: 건물 터에서 0.45m 안쪽까지만 짚는다)
        const ax0 = Math.max(x0 + 0.1, b.x - b.w / 2 - 0.45), ax1 = Math.min(x1 - 0.1, b.x + b.w / 2 + 0.45);
        if (side === 'n') return along(ax0, ax1).map((x) => [x, z0 - t]);
        return along(ax0, ax1).map((x) => [x, z1 + t]);
      };
      let t = 0, hitRoad = false, hitLot = false;
      while (t < max - 1e-6) {
        const q = pts(t + 0.05);
        if (q.some(([x, z]) => road(x, z))) { hitRoad = true; break; }
        if (q.some(([x, z]) => other(x, z))) { hitLot = true; break; }
        if (q.some(([x, z]) => stop(x, z))) break;
        t += 0.05;
      }
      if (hitRoad) t += 0.15; // 길·광장 안으로 조금 (높은 바닥이 덮어 빈틈이 없게)
      else if (hitLot) t += 0.05; // 이웃 터 바닥과 가운데 선에서 맞닿게 (사이에 풀 실금이 안 남게)
      else if (front && t >= max - 1e-6) t = Math.min(t, 0.6); // 3m 안에 길이 없으면 앞도 0.6m 만
      t = Math.round(t * 100) / 100;
      if (side === 'w') x0 -= t; else if (side === 'e') x1 += t; else if (side === 'n') z0 -= t; else z1 += t;
    };
    for (const side of ['w', 'e', 'n', 's']) grow(side); // 옆 먼저 넓히고, 앞뒤는 넓힌 너비 그대로
    const r2 = (v) => Math.round(v * 100) / 100;
    out.push({ id: `y${id}`, cat: 'yard', plot: id, x: b.x, z: b.z, rot: 0,
      area: { rects: [[r2(x0), r2(x1), r2(z0), r2(z1)]], hole: inner(b), under: [inner(plotBody(b)), ...(b.deck ? [[T.x0 - 0.5, T.x1 + 0.5, T.z0 - 0.5, T.z1 + 0.5]] : [])] } });
  }
  return out;
}
// 동네 = 터 바닥 둘레 7m 안과 광장 둘레 9m 안의 땅 가운데 길·광장·물·건물 몸통·새 터·집 짓는 구역·포탈·몬스터 자리를 뺀 곳을 이어진 덩이로 나눈 것 (길이 동네를 가른다)
// 넓이는 0.5m 칸 모음 { cells: Set<칸 번호>, step } · 칸 번호는 마을 전체 한 격자 (cellKey). yards: 그 동네에 든 터 바닥 자리
export function cellKey(x, z) { return (Math.floor(x / 0.5) + 4096) * 8192 + Math.floor(z / 0.5) + 4096; } // (function: 위에서 먼저 불린다)
function fillSpots() {
  const S = 0.5, D = 7, yards = DECOR_SPOTS.filter((o) => o.cat === 'yard');
  const inR = (q, x, z, m = 0) => Math.abs(x - q.x) < q.w / 2 + m && Math.abs(z - q.z) < q.d / 2 + m;
  const body = (q) => ({ x: q.x, z: q.z, w: q.w - 1.4, d: q.d - 1.4 });
  const walls = [...PLOTS.map((p) => (p.hut ? p : body(p))), ...PLOTS.filter((p) => p.hut).map((p) => body(p.hut)), ...EMPTY_LOTS]; // 울타리 밭은 통째로 · 건물은 몸통만
  const portals = [...PORTALS, PLAY_PORTAL, RUSH_PORTAL];
  const roads = ROADS.filter(([x0, x1, z0, z1]) => DECOR_SPOTS.some((o) => o.cat === 'pave' && paveCovers(o, (x0 + x1) / 2, (z0 + z1) / 2, 0.1))); // 길 바닥이 없는 짧은 길(마을회관 앞길)은 동네 정비가 덮는다
  const open = new Map(); // 칸 번호 → [칸 가운데 x, z]
  const P = PLAZA.r + 9, zones = [...yards.map((y) => y.area.rects[0]), [PLAZA.x - P + D, PLAZA.x + P - D, PLAZA.z - P + D, PLAZA.z + P - D]]; // 광장 둘레 모퉁이 땅도 (길과 광장 사이 세모난 풀)
  for (const [x0, x1, z0, z1] of zones) {
    for (let ix = Math.floor((x0 - D) / S); ix * S < x1 + D; ix++) for (let iz = Math.floor((z0 - D) / S); iz * S < z1 + D; iz++) {
      const x = (ix + 0.5) * S, z = (iz + 0.5) * S, k = cellKey(x, z);
      if (open.has(k)) continue;
      const shut = onRoad(x, z, 0, roads) || inPlaza(x, z) || planRoadLv(x, z) > 0 || Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH + 1 || waterAt(x, z) || lakeDist(x, z) < 1
        || walls.some((q) => inR(q, x, z)) || HOUSE_ZONES.some((q) => inR(q, x, z, 0.5)) || portals.some((q) => Math.hypot(x - q.x, z - q.z) < 2.5) || VILLAGE_MOBS.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + 1);
      open.set(k, shut ? null : [x, z]);
    }
  }
  const out = [], seen = new Set();
  for (const [k0, p0] of open) {
    if (!p0 || seen.has(k0)) continue;
    const cells = new Set([k0]), st = [k0];
    seen.add(k0);
    while (st.length) {
      const k = st.pop();
      for (const n of [k + 8192, k - 8192, k + 1, k - 1]) if (open.get(n) && !seen.has(n)) { seen.add(n); cells.add(n); st.push(n); }
    }
    const pts = [...cells].map((c) => open.get(c));
    const has = yards.filter((y) => { const [x0, x1, z0, z1] = y.area.rects[0]; return pts.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1); }).map((y) => y.id);
    if (!has.length || cells.size < 40) continue; // 터 바닥이 없는 자투리는 뺀다
    const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cz = pts.reduce((a, q) => a + q[1], 0) / pts.length;
    out.push({ id: `z${out.length + 1}`, cat: 'fill', x: Math.round(cx * 10) / 10, z: Math.round(cz * 10) / 10, rot: 0, area: { cells, step: S }, yards: has });
  }
  return out;
}
function planSpots(old) {
  const planAreas = new Map(), planArea = (q) => planAreas.get(q) ?? planAreas.set(q, { path: roadPath(q, q.ring ? 2 : 1000), w: q.w }).get(q);
  const out = [];
  const lampNear = (x, z) => [...old, ...out].some((o) => o.cat === 'lamp' && Math.hypot(x - o.x, z - o.z) < LAMP_GAP);
  const near = (x, z, d) => out.some((o) => o.cat !== 'pave' && Math.hypot(x - o.x, z - o.z) < d);
  const free = (x, z, r) => !onRoad(x, z, r + 0.3) && !inPlaza(x, z, r + 0.3) && !townLotAt(x, z, r + 0.3) && !inLot(x, z, r + 0.3)
    && !PLOTS.some((p) => [p, p.hut].some((q) => q && Math.abs(x - q.x) < q.w / 2 + r + 0.3 && Math.abs(z - q.z) < q.d / 2 + r + 0.3))
    && !PLOTS.some((p) => { const g = plotSign(p); return Math.hypot(x - g.x, z - g.z) < r + 1; })
    && !WORLD.colliders.some((c) => Math.hypot(x - c.x, z - c.z) < r + c.r + 0.4)
    && ![...PORTALS, PLAY_PORTAL, RUSH_PORTAL].some((q) => Math.hypot(x - q.x, z - q.z) < r + 2.4)
    && !VILLAGE_MOBS.some((m) => Math.hypot(x - m.x, z - m.z) < r + m.r + 1.7)
    && ![0, 1, 2, 3, 4, 5, 6, 7].some((a) => isBlocked(x + Math.sin(a * Math.PI / 4) * r, z + Math.cos(a * Math.PI / 4) * r, 0.05));
  // 가운데 꾸밈: 광장 성격 (꽃 광장 화단 · 분수 광장 우물·모닥불 · 공원·별 광장 기념물 · 놀이동산 광장 놀이터 · 다리 앞 이정표)
  const MID = { sq16: 'bed', sq32: 'rest', sq48: 'monument', sq64: 'play', star: 'monument', brW: 'sign', brE: 'sign' };
  const onPlanRoad = (x, z, m) => PLAN_ROADS.some((r) => roadDist(r, x, z) < r.w / 2 + m);
  for (const q of PLAN_SQUARES) {
    out.push({ id: `q${q.id}`, cat: MID[q.id], x: q.x, z: q.z, rot: 0, area: '', lv: q.lv, round: true }); // round: 둥근 광장 한가운데 섬 (길은 둘레로 돈다)
    if (q.r >= 4.5) { // 넓은 광장엔 의자 둘: 길이 지나가지 않는 쪽 가장자리에서 가운데를 본다
      let n = 0;
      for (let k = 0; k < 16 && n < 2; k++) {
        const a = (k * Math.PI) / 8 + Math.PI / 16, x = Math.round((q.x + Math.sin(a) * (q.r - 0.9)) * 10) / 10, z = Math.round((q.z + Math.cos(a) * (q.r - 0.9)) * 10) / 10;
        if (onPlanRoad(x, z, 1.3) || near(x, z, 2.6) || !free(x, z, 0.85)) continue;
        out.push({ id: `q${q.id}S${++n}`, cat: 'seat', x, z, rot: Math.atan2(q.x - x, q.z - z), area: '', lv: q.lv });
      }
    }
    out.push({ id: `fq${q.id}`, cat: 'pave', x: q.x, z: q.z, rot: 0, area: { r: q.r }, lv: q.lv });
  }
  for (const r of PLAN_ROADS) {
    const path = roadPath(r, 0.5);
    let n = 0, side = 1;
    for (let i = 12; i < path.length - 4; i += 28) { // 6m 부터 14m 마다
      const [x0, z0] = path[i - 1], [x1, z1] = path[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
      for (const [sd, along] of [[side, 0], [-side, 0], [side, 3], [-side, 3], [side, -3], [-side, -3]]) {
        const j = Math.max(0, Math.min(path.length - 1, i + along)), [px, pz] = path[j];
        const x = Math.round((px + nx * sd * (r.w / 2 + 0.9)) * 10) / 10, z = Math.round((pz + nz * sd * (r.w / 2 + 0.9)) * 10) / 10;
        if (planRoadLv(x, z, 0.4) || near(x, z, 1.2) || lampNear(x, z) || !free(x, z, 0.3)) continue;
        out.push({ id: `l${r.id}${++n}`, cat: 'lamp', x, z, rot: Math.atan2(px - x, pz - z), area: '', lv: r.lv });
        side = -sd;
        break;
      }
    }
    // 바닥: 길 가운데 선(path)과 너비 w (곧은 길·대각선·고리길 모두. client/src/decor.js 가 길 방향대로 칸을 놓는다)
    // 긴 길은 약 30m (같은 길이) 토막으로 나눠 하나 만들 때마다 한 토막씩 (길 앞에서부터 이어서): f<길 id> · f<길 id>-2 · -3 …
    // 끝이 다른 바닥(광장·길)에 닿거나 조금 못 미치면 (별 광장 갈래길은 가장자리에서 0.5m) 끝의 가운데와 양 모서리가 모두 그 안에 들 때까지 늘인다
    // (둥근 광장은 길 모서리 쪽이 더 멀어서 가운데만 닿으면 세모난 풀이 남는다). 겹친 곳은 이음새(paveJoin · client/src/decor.js)가 나눈다
    const full = roadPath(r, r.ring ? 2 : 1000), others = [...old, ...out].filter((o) => o.cat === 'pave');
    const touches = (x, z) => others.some((o) => paveCovers(o, x, z)) || PLAN_ROADS.some((q) => q !== r && inPath(planArea(q), x, z, 0)); // 길 끝은 네모 (칸이 네모로 끝나니까)
    for (const [e, f] of [[0, 1], [full.length - 1, full.length - 2]]) {
      const [ex, ez] = full[e], L = Math.hypot(ex - full[f][0], ez - full[f][1]), ux = (ex - full[f][0]) / L, uz = (ez - full[f][1]) / L, hw = (r.w / 2) * 0.95;
      const all = (m) => [0, 1, -1].every((sd) => touches(ex + ux * m - uz * sd * hw, ez + uz * m + ux * sd * hw));
      if (![0, 0.5, 1, 1.5, 2, 2.5].some((m) => touches(ex + ux * m, ez + uz * m))) continue; // 막다른 끝
      if (all(0)) continue;
      const steps = Array.from({ length: 16 }, (_, i) => (i + 1) * 0.25), add = steps.find(all);
      if (add) { full[e] = [ex + ux * (add + 0.3), ez + uz * (add + 0.3)]; continue; }
      // ㄱ자 (다른 길 끝과 꺾여 만남): 한쪽 모서리는 끝내 안 든다 → 만난 길의 건너편 가장자리까지 늘여 바깥 모서리 네모를 채운다
      const from = [0, ...steps].find((m) => touches(ex + ux * m, ez + uz * m));
      if (from === undefined) continue;
      let to = from;
      while (to < 4 && touches(ex + ux * (to + 0.25), ez + uz * (to + 0.25))) to += 0.25;
      full[e] = [ex + ux * (to + 0.25), ez + uz * (to + 0.25)];
    }
    const pieces = roadPieces(full, 30);
    pieces.forEach((pts, i) => {
      const mid = pts[Math.floor(pts.length / 2)];
      // before·after: 이웃 토막 쪽 한 점 (토막 끝이 꺾이는 점이면 client 가 양쪽을 각의 반까지 맞댄다)
      const area = { path: pts, w: r.w, before: pieces[i - 1]?.at(-2), after: pieces[i + 1]?.[1] };
      out.push({ id: i ? `f${r.id}-${i + 1}` : `f${r.id}`, cat: 'pave', x: mid[0], z: mid[1], rot: 0, area, lv: r.lv, road: r.id });
    });
    if (r.ring && pieces.length > 1 && Math.hypot(full[0][0] - full.at(-1)[0], full[0][1] - full.at(-1)[1]) < 0.01) { // 한 바퀴 도는 고리길: 맨 앞·맨 뒤 토막도 꺾인 각의 반에서 맞댄다
      const first = out.at(-pieces.length), last = out.at(-1);
      first.area.before = pieces.at(-1).at(-2);
      last.area.after = pieces[0][1];
    }
  }
  return out;
}
export const SPOT_BY_ID = Object.fromEntries(DECOR_SPOTS.map((s) => [s.id, s]));
// ── 바닥 이음새 (설계: docs/바닥_이음새_설계.md) ──
// 바닥 넓이 안인지 (m: 넓힘). 둥근 광장 r · 네모 길 rects · 도시계획 길 path(가운데 선)+w
// 도시계획 길은 양 끝을 네모로 자른다 (칸도 네모로 끝나니까) · 꺾이는 곳은 둥글게 채운다
function inPath(a, x, z, m) {
  const P = a.path, h = a.w / 2 + m, n = P.length - 1;
  for (let i = 1; i <= n; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L, t = (x - ax) * ux + (z - az) * uz;
    if (t >= (i === 1 ? -m : 0) && t <= (i === n ? L + m : L) && Math.abs((z - az) * ux - (x - ax) * uz) < h) return true;
  }
  for (let i = 1; i < n; i++) if (Math.hypot(x - P[i][0], z - P[i][1]) < h) return true;
  return false;
}
export function paveCovers(sp, x, z, m = 0) {
  const a = sp.area;
  if (a.r) return Math.hypot(x - sp.x, z - sp.z) < a.r + m;
  if (a.rects) return a.rects.some(([x0, x1, z0, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m);
  if (a.cells) { // 칸 모음: 넓히면 가운데·네 방향 가운데 하나라도 · 좁히면 모두
    const c = (px, pz) => a.cells.has(cellKey(px, pz));
    if (!m) return c(x, z);
    const q = [c(x, z), c(x + m, z), c(x - m, z), c(x, z + m), c(x, z - m)];
    return m > 0 ? q.some(Boolean) : q.every(Boolean);
  }
  return inPath(a, x, z, m);
}
// 바닥 가장자리 선: 이어진 점 줄 여러 개 [{ x, z, nx, nz: 바깥 방향, len: 한 점이 맡는 길이 }]. 같은 바닥 안쪽 선(골목과 길이 붙은 곳·꺾인 곳 안쪽)은 뺀다
// 테두리 돌(풀과 닿는 곳)과 이음 띠(다른 바닥과 닿는 곳)를 이 선 위에 놓는다 (client/src/decor.js)
export function paveOutline(sp, step = 0.5) {
  const a = sp.area, runs = [];
  const keep = (pts) => {
    let cur = [];
    for (const p of pts) {
      if (paveCovers(sp, p.x + p.nx * 0.1, p.z + p.nz * 0.1)) { if (cur.length) runs.push(cur); cur = []; } else cur.push(p);
    }
    if (cur.length) runs.push(cur);
  };
  const line = (ax, az, bx, bz, nx, nz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step));
    return Array.from({ length: n }, (_, i) => ({ x: ax + ((bx - ax) * (i + 0.5)) / n, z: az + ((bz - az) * (i + 0.5)) / n, nx, nz, len: L / n }));
  };
  if (a.r) {
    const n = Math.max(12, Math.round((2 * Math.PI * a.r) / step));
    const loop = Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * Math.PI * 2; return { x: sp.x + Math.cos(t) * a.r, z: sp.z + Math.sin(t) * a.r, nx: Math.cos(t), nz: Math.sin(t), len: (2 * Math.PI * a.r) / n }; });
    loop.loop = true;
    return [loop];
  }
  if (a.cells) { // 칸 모음: 바깥 칸과 맞닿은 칸 변을 줄마다 이어 곧은 선으로 (가로 변 → 세로 변)
    const S = a.step, keys = [...a.cells], ix = (k) => Math.floor(k / 8192) - 4096, iz = (k) => (k % 8192) - 4096, has = (i, j) => a.cells.has((i + 4096) * 8192 + j + 4096);
    const edges = (dirs) => {
      for (const [di, dj, horiz] of dirs) {
        const list = keys.filter((k) => !has(ix(k) + di, iz(k) + dj)).map((k) => [ix(k), iz(k)]).sort((p, q) => (horiz ? p[1] - q[1] || p[0] - q[0] : p[0] - q[0] || p[1] - q[1]));
        let run = [];
        const flush = () => { if (run.length) runs.push(run); run = []; };
        for (let n = 0; n < list.length; n++) {
          const [i, j] = list[n], prev = list[n - 1];
          if (prev && !(horiz ? prev[1] === j && prev[0] === i - 1 : prev[0] === i && prev[1] === j - 1)) flush();
          run.push({ x: horiz ? (i + 0.5) * S : (i + (di > 0 ? 1 : 0)) * S, z: horiz ? (j + (dj > 0 ? 1 : 0)) * S : (j + 0.5) * S, nx: di, nz: dj, len: S });
        }
        flush();
      }
    };
    edges([[0, -1, true], [0, 1, true], [-1, 0, false], [1, 0, false]]);
    return runs;
  }
  for (const [x0, x1, z0, z1] of a.rects ?? []) {
    keep(line(x0, z0, x1, z0, 0, -1)); keep(line(x1, z0, x1, z1, 1, 0)); keep(line(x1, z1, x0, z1, 0, 1)); keep(line(x0, z1, x0, z0, -1, 0));
  }
  if (a.path) {
    const P = a.path, h = a.w / 2, n = P.length - 1;
    const dir = (i) => { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az) || 1; return [(bx - ax) / L, (bz - az) / L]; };
    for (let i = 1; i <= n; i++) {
      const [ux, uz] = dir(i), [ax, az] = P[i - 1], [bx, bz] = P[i];
      for (const sd of [1, -1]) keep(line(ax - uz * h * sd, az + ux * h * sd, bx - uz * h * sd, bz + ux * h * sd, -uz * sd, ux * sd));
      if (i < n) { // 꺾인 곳 바깥 모서리: 둥글게
        const [vx, vz] = dir(i + 1);
        for (const sd of [1, -1]) {
          const t0 = Math.atan2(ux * sd, -uz * sd); let t1 = Math.atan2(vx * sd, -vz * sd);
          while (t1 - t0 > Math.PI) t1 -= Math.PI * 2;
          while (t1 - t0 < -Math.PI) t1 += Math.PI * 2;
          const k = Math.max(1, Math.round((Math.abs(t1 - t0) * h) / step));
          keep(Array.from({ length: k }, (_, j) => { const t = t0 + ((t1 - t0) * (j + 0.5)) / k; return { x: bx + Math.cos(t) * h, z: bz + Math.sin(t) * h, nx: Math.cos(t), nz: Math.sin(t), len: (Math.abs(t1 - t0) * h) / k }; }));
        }
      }
    }
    const [u0x, u0z] = dir(1), [unx, unz] = dir(n), [sx, sz] = P[0], [ex, ez] = P[n];
    keep(line(sx + u0z * h, sz - u0x * h, sx - u0z * h, sz + u0x * h, -u0x, -u0z)); // 끝 (길을 가로질러)
    keep(line(ex - unz * h, ez + unx * h, ex + unz * h, ez - unx * h, unx, unz));
  }
  return runs;
}
// 겹치는 바닥 이웃 (한 번만 셈): 가장자리를 0.5m 마다 짚어 서로의 넓이 안에 드는지
// overlap: 넓이가 겹침 (낮은 쪽이 높은 쪽 경계에서 끊긴다) · 아니면 맞닿기만 (끝과 끝이 붙은 길) · chain: 같은 도시계획 길의 앞뒤 토막
const edgePts = (sp) => {
  const a = sp.area, out = [];
  if (a.cells) return paveOutline(sp).flat().map((p) => [p.x - p.nx * 0.05, p.z - p.nz * 0.05]);
  if (a.r) for (let i = 0; i < 96; i++) out.push([sp.x + Math.cos(i / 15.28) * (a.r - 0.1), sp.z + Math.sin(i / 15.28) * (a.r - 0.1)]);
  for (const [x0, x1, z0, z1] of a.rects ?? []) for (let t = 0; t <= 1; t += 0.5 / Math.max(x1 - x0, z1 - z0, 1)) out.push([x0 + 0.05, z0 + (z1 - z0) * t], [x1 - 0.05, z0 + (z1 - z0) * t], [x0 + (x1 - x0) * t, z0 + 0.05], [x0 + (x1 - x0) * t, z1 - 0.05]);
  if (a.path) for (let i = 1; i < a.path.length; i++) {
    const [ax, az] = a.path[i - 1], [bx, bz] = a.path[i], L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let t = 0; t <= L; t += 0.5) for (const o of [-a.w / 2 + 0.05, 0, a.w / 2 - 0.05]) out.push([ax + ((bx - ax) * Math.max(0.05, Math.min(L - 0.05, t))) / L + nx * o, az + ((bz - az) * Math.max(0.05, Math.min(L - 0.05, t))) / L + nz * o]);
  }
  return out;
};
export const isFloor = (cat) => cat === 'pave' || cat === 'yard' || cat === 'fill'; // 바닥 꾸밈 (길·광장 바닥 + 터 바닥): 이음새를 함께 맞춘다
const PAVES = DECOR_SPOTS.filter((o) => isFloor(o.cat));
// 겹친 자리는 누구 몫인지: 큰 광장 → 둥근 광장 → 예전 길 → 도시계획 길 (넓은 길 먼저, 같으면 자리 차례) → 터 바닥 → 동네 정비 (늘 맨 아래)
const paveRank = (sp) => [sp.cat === 'fill' ? 5 : sp.cat === 'yard' ? 4 : sp.id === 'fP' ? 0 : sp.area.r ? 1 : sp.area.rects ? 2 : 3, -(sp.area.w ?? 0), PAVES.indexOf(sp)];
// 음수면 a 가 b 보다 높다 (겹친 곳이 a 몫)
export const outranks = (a, b) => { const A = paveRank(a), B = paveRank(b); return A[0] - B[0] || A[1] - B[1] || A[2] - B[2]; };
export const PAVE_NB = (() => {
  const box = (sp) => { const p = edgePts(sp), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return { p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; };
  const B = new Map(PAVES.map((o) => [o.id, box(o)])), near = Object.fromEntries(PAVES.map((o) => [o.id, []]));
  for (let i = 0; i < PAVES.length; i++) for (let j = i + 1; j < PAVES.length; j++) {
    const a = PAVES[i], b = PAVES[j], A = B.get(a.id), C = B.get(b.id);
    if (A.x0 > C.x1 + 1 || C.x0 > A.x1 + 1 || A.z0 > C.z1 + 1 || C.z0 > A.z1 + 1) continue;
    const hit = (m) => A.p.some(([x, z]) => paveCovers(b, x, z, m)) || C.p.some(([x, z]) => paveCovers(a, x, z, m));
    if (!hit(0.15)) continue;
    const chain = !!(a.road && a.road === b.road), overlap = !chain && hit(0);
    near[a.id].push({ id: b.id, chain, overlap });
    near[b.id].push({ id: a.id, chain, overlap });
  }
  return near;
})();
// 높이 층: 겹치는 이웃 가운데 높은 쪽이 늘 위에 (깜빡이지 않게, 낮은 쪽 칸이 경계 너머로 조금 들어가도 가려지게). 1 부터
export const PAVE_TIER = (() => {
  const tier = {};
  for (const s of [...PAVES].sort((a, b) => outranks(b, a))) tier[s.id] = 1 + Math.max(0, ...PAVE_NB[s.id].filter((n) => n.overlap && tier[n.id]).map((n) => tier[n.id]));
  return tier;
})();
// 이음새: 깔린 이웃과 그 바닥 종류 ('fS1:pave_stone,fW1:pave_brick'). 바뀌면 화면이 그 바닥을 다시 빚는다 (client/src/decor.js)
export function paveJoin(id, decor = {}) {
  if (!isFloor(SPOT_BY_ID[id]?.cat)) return '';
  return (PAVE_NB[id] ?? []).filter((n) => decor[n.id]).map((n) => `${n.id}:${decor[n.id][0]}`).sort().join(',');
}
export const spotsOf = (cat) => DECOR_SPOTS.filter((s) => s.cat === cat);
// 동네 정비: 동네 터 바닥의 반 넘게(터 하나뿐인 동네는 그 하나 · 많아도 두 곳: 터가 늘어도 깔려 있던 정비가 사라지지 않게)가 오른 단계까지 그 동네 맨땅도 깐다
// (동네 터 넷 가운데 둘이 3단계 이상·하나가 자갈이면 동네는 보도블록 · 3단계부터 동네는 늘 공용 보도블록 → 거리는 하나, 집 마당은 저마다)
// 저장된 꾸밈에 정비 자리를 더한 것을 돌려준다 (화면이 그릴 때만 쓴다: 저장·서버 규칙은 그대로)
export function withFill(decor = {}) {
  let out = decor;
  for (const f of DECOR_SPOTS) {
    if (f.cat !== 'fill') continue;
    const steps = f.yards.map((id) => yardStep(decor, id)).sort((a, b) => b - a), step = steps[Math.min(Math.ceil(steps.length / 2), 2) - 1];
    if (!step) continue;
    if (out === decor) out = { ...decor };
    out[f.id] = [YARD_STEPS[Math.min(step, 3) === 3 ? 3 : step - 1], '']; // 3단계부터 동네 빈 땅은 건물 무늬가 아니라 공용 보도블록 (거리는 하나로)
  }
  return out;
}

// 이 화면이 그릴 수 있는 꾸밈인가: 배포 직후 옛 화면에는 새 판 서버의 자리·종류가 온다. 모르는 것과 넓이 없는 자리(가로등·의자)의 바닥은 건너뛴다
// (2026-12 테스트판 기록: 바닥을 깔다 오류가 나 그 뒤의 꾸밈이 모두 안 보였다)
export const decorFits = (id, kind) => !!SPOT_BY_ID[id] && !!DECOR_BY_ID[kind] && (!isFloor(DECOR_BY_ID[kind].cat) || !!SPOT_BY_ID[id].area);
// 화면이 새로 만들 꾸밈: 자리 id → { kind, join, pop }. items: 지금 서 있는 것 · todo: 앞서 정했지만 아직 못 만든 것 · first: 처음 받은 마을
// pop(뿅 하고 커지기)은 종류가 바뀐 것만: 이음새만 바뀐 바닥과 처음 받은 마을은 그냥 선다. 기다리는 사이 소식이 또 와도 처음 정한 대로 둔다
export function decorTodo(decor, items, todo, first) {
  const out = new Map();
  for (const [id, [kind]] of Object.entries(decor)) {
    if (!decorFits(id, kind)) continue;
    const join = paveJoin(id, decor), it = items.get(id), was = todo.get(id);
    if (it?.kind === kind && it.join === join) continue;
    out.set(id, { kind, join, pop: was?.kind === kind ? was.pop : !first && it?.kind !== kind });
  }
  return out;
}
// 저장된 꾸밈을 다시 검사 (모르는 자리·종류·분류가 안 맞는 것은 버린다)
export function cleanDecor(d) {
  const out = {};
  if (!d || typeof d !== 'object') return out;
  for (const [id, e] of Object.entries(d)) {
    const s = SPOT_BY_ID[id];
    const k = Array.isArray(e) ? DECOR_BY_ID[e[0]] : null;
    if (s && k && k.cat === s.cat) out[id] = [k.id, String(e[1] ?? '').slice(0, 12)];
  }
  return out;
}
// 이 종류를 만들면 생길 자리 (빈자리가 없으면 null)
// hall: 마을회관 레벨 (도시계획 자리는 그 길·광장이 열린 뒤에만, spot.lv)
// built: 터 id → 그 건물 레벨 (터 바닥 자리는 건물이 Lv1 로 선 뒤에만, spot.plot). 안 넘기면 터 바닥 자리는 닫힘
export const spotOpen = (s, hall = Infinity, built = () => 0) => (s.lv ?? 0) <= hall && (!s.plot || built(s.plot) >= 1);
// 학생이 자리를 고르는 분류 (터 바닥): 빈 첫 자리에 저절로 생기지 않는다
export const PICK_CATS = new Set(['yard']);
// 터 바닥 단계 (1 부터): 흙 → 자갈 → 돌판 → 보도블록 마당 · 터의 지금 단계 (안 깔렸으면 0) · 다음에 깔 종류 (마지막이면 null)
export const YARD_STEPS = ['yard_dirt', 'yard_pebble', 'yard_stone', 'yard_town'];
export const yardStep = (decor, id) => YARD_STEPS.indexOf(decor?.[id]?.[0]) + 1;
export const yardNext = (decor, id) => YARD_STEPS[yardStep(decor, id)] ?? null;
// 건물마다 고유한 마당 (docs/건물_터_바닥_설계.md 11장): 1·2단계(흙·자갈)는 모든 터가 같고, 3단계부터 그 건물다운 바닥·테두리
// name: 3단계 이름 (4단계는 '… 완성') · c3 / c4: 3·4단계 재료 (값은 단계마다 같다) · 그림은 client/src/yard-themes.js
export const YARD_THEME = {
  shop: { name: '체크 타일 마당', c3: { graystone: 10, redstone: 6, wood: 4 }, c4: { graystone: 12, redstone: 8, wood: 6, flower: 3 } },
  smithy: { name: '점판암 마당', c3: { darkstone: 12, graystone: 6, ironore: 2 }, c4: { darkstone: 14, ironore: 4, wood: 6 } },
  townhall: { name: '화강 판석 마당', c3: { graystone: 18, darkstone: 4 }, c4: { graystone: 20, darkstone: 6, ironore: 3 } },
  workshop: { name: '나무 마루 마당', c3: { oak: 8, pine: 6 }, c4: { oak: 10, pine: 6, hardwood: 3 } },
  seed: { name: '꽃길 마당', c3: { graystone: 8, flower: 6, wood: 2 }, c4: { graystone: 6, flower: 10, wood: 4 } },
  pharmacy: { name: '육각 타일 마당', c3: { graystone: 12, birch: 4 }, c4: { graystone: 12, birch: 4, flower: 6 } },
  forge: { name: '내화 벽돌 마당', c3: { redstone: 14, darkstone: 4 }, c4: { redstone: 14, darkstone: 6, ironore: 3 } },
  salon: { name: '분홍 타일 마당', c3: { graystone: 10, redstone: 6, flower: 2 }, c4: { graystone: 10, redstone: 8, flower: 4 } },
  clothes: { name: '엮음 벽돌 마당', c3: { redstone: 10, darkstone: 6 }, c4: { redstone: 10, darkstone: 6, wood: 4, fluff: 2 } },
  museum: { name: '대리석 마당', c3: { graystone: 16, shinystone: 2 }, c4: { graystone: 18, shinystone: 3, fossil: 1 } },
  gallery: { name: '모자이크 마당', c3: { graystone: 8, redstone: 6, darkstone: 4 }, c4: { graystone: 8, redstone: 6, shinystone: 2, crayon: 2 } },
  ranch: { name: '짚 마당', c3: { wood: 8, stone: 8 }, c4: { wood: 10, stone: 6, fruit: 3 } },
  orchard: { name: '과수원 벽돌 마당', c3: { redstone: 12, peachwood: 4 }, c4: { redstone: 12, wood: 6, fruit: 4 } },
  dock: { name: '판자 부두 마당', c3: { pine: 10, wood: 4 }, c4: { pine: 10, wood: 6, ironore: 3 } },
  lighthouse: { name: '조개 자갈 마당', c3: { graystone: 14, flint: 4 }, c4: { graystone: 14, flint: 4, redstone: 4 } },
  cafe: { name: '민트 타일 마당', c3: { graystone: 12, birch: 4, flower: 2 }, c4: { graystone: 12, birch: 6, flower: 6 } },
  gacha: { name: '캡슐 타일 마당', c3: { graystone: 10, crayon: 4, flower: 2 }, c4: { graystone: 10, crayon: 6, fluff: 4 } },
  training: { name: '모래 훈련 마당', c3: { graystone: 8, redstone: 6, wood: 4 }, c4: { graystone: 8, redstone: 8, wood: 6, ironore: 2 } },
  magetower: { name: '별자리 돌 마당', c3: { darkstone: 10, graystone: 6, crayon: 2 }, c4: { darkstone: 12, graystone: 6, shinystone: 3, flower: 3 } },
  mercs: { name: '발바닥 돌 마당', c3: { darkstone: 10, graystone: 6, flower: 2 }, c4: { darkstone: 12, redstone: 4, wood: 4, ironore: 2 } },
};
const yardTheme = (spot) => (spot?.cat === 'yard' ? YARD_THEME[spot.plot] : null);
// 터 바닥 단계 이름 (터마다): 3단계 '육각 타일 마당' · 4단계 '육각 타일 마당 완성' · 그 밖은 꾸밈 이름
export function yardStepName(kind, spot) {
  const t = yardTheme(spot), st = YARD_STEPS.indexOf(kind) + 1;
  if (t && st === 3) return t.name;
  if (t && st === 4) return `${t.name} 완성`;
  return DECOR_BY_ID[kind]?.name ?? kind;
}
// 꾸밈 재료 (터 바닥 3·4단계는 터마다)
export function decorCost(kind, spot) {
  const t = yardTheme(spot), st = YARD_STEPS.indexOf(kind) + 1;
  return (t && st === 3 && t.c3) || (t && st === 4 && t.c4) || DECOR_BY_ID[kind]?.cost || {};
}
export const freeSpot = (decor, kind, hall = Infinity, built) => DECOR_SPOTS.find((s) => s.cat === DECOR_BY_ID[kind]?.cat && spotOpen(s, hall, built) && !decor?.[s.id]) ?? null;
export const spotCount = (decor, kind, hall = Infinity, built) => {
  const cat = DECOR_BY_ID[kind]?.cat;
  const all = spotsOf(cat).filter((s) => spotOpen(s, hall, built));
  return { used: all.filter((s) => decor?.[s.id]).length, all: all.length };
};
// 터 바닥 자리 이름 ('상점', '사육장 관리소' …) · 광장에서 본 방향 ('광장 동쪽')
export const yardName = (s) => { const p = PLOTS.find((q) => q.id === s?.plot); return p ? p.name.replace(/ 터$/, '').replace(/^공동 /, '') + (p.hut ? ' 관리소' : '') : ''; };
export function yardWhere(s) {
  const dx = s.x - PLAZA.x, dz = s.z - PLAZA.z, d = Math.hypot(dx, dz);
  if (d < PLAZA.r + 12) { const a = Math.atan2(dx, -dz); return `광장 ${['북', '북동', '동', '남동', '남', '남서', '서', '북서'][Math.round(a / (Math.PI / 4) + 8) % 8]}쪽`; }
  const a = Math.atan2(dx, -dz); return `마을 ${['북', '북동', '동', '남동', '남', '남서', '서', '북서'][Math.round(a / (Math.PI / 4) + 8) % 8]}쪽`;
}
// 만들 때 드는 돈: 상점이 Lv1 로 선 뒤부터 (집 가구와 같은 규칙)
export const decorPrice = (kind, shop = 0) => (shop >= 1 ? DECOR_BY_ID[kind]?.price ?? 0 : 0);
// 만들 수 없는 까닭 ('' = 만들 수 있음): { bag, hall: 마을회관 레벨, shop: 상점 레벨, money, decor: 마을 꾸밈, built: 터 id → 건물 레벨, spot: 고른 자리 id (터 바닥) }
export function cannotDecor(kind, { bag, hall = 0, shop = 0, money = 0, decor = {}, built, spot }) {
  const k = DECOR_BY_ID[kind];
  if (!k) return '만들 수 없는 꾸밈이에요';
  if (k.lv > hall) return `마을회관이 ${lvGa(k.lv)} 되면 만들 수 있어요`;
  if (PICK_CATS.has(k.cat)) { // 고른 자리를 다시 본다 (화면을 믿지 않는다)
    const s = SPOT_BY_ID[spot];
    if (!s) return '어느 터에 깔지 골라 주세요';
    if (s.cat !== k.cat) return '이 자리에는 깔 수 없어요';
    if (!spotOpen(s, hall, built)) return `${iga(yardName(s))} 지어지면 깔 수 있어요`;
    const next = yardNext(decor, s.id);
    if (!next) return `${yardName(s)} 앞마당은 벌써 마지막 단계예요`;
    if (kind !== next) return `${yardName(s)} 앞마당은 다음에 ${eul(yardStepName(next, s))} 깔 차례예요`; // 단계를 건너뛰거나 내려가지 않는다 (둘이 같이 올리면 뒤엣사람은 여기서)
  } else if (!freeSpot(decor, kind, hall, built)) return `${DECOR_CATS[k.cat]} 자리가 다 찼어요${DECOR_SPOTS.some((s) => s.cat === k.cat && !spotOpen(s, hall)) ? ' (마을회관 레벨이 오르면 새 길·광장에 자리가 생겨요)' : ''}`;
  if (Object.entries(decorCost(kind, SPOT_BY_ID[spot])).some(([m, n]) => countMat(bag, m) < n)) return LACK;
  if (money < decorPrice(kind, shop)) return `돈이 모자라요. ${decorPrice(kind, shop)}원이 있어야 해요`;
  return '';
}

// 꾸밈 앞 기준 자리 (dx 오른쪽, dz 앞) → 마을 좌표
export function spotPoint(s, dx, dz) {
  const c = Math.cos(s.rot), n = Math.sin(s.rot);
  return [s.x + dx * c + dz * n, s.z - dx * n + dz * c];
}
// 꾸밈에 부딪히는지
export function decorSolid(x, z, decor, radius = 0.3) {
  if (!decor) return false;
  for (const id in decor) {
    const s = SPOT_BY_ID[id];
    const k = DECOR_BY_ID[decor[id][0]];
    if (!s || !k?.r) continue;
    const dx = x - s.x, dz = z - s.z, r = k.r + radius;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}
// 앉을 수 있는 자리 모두: [{ key: '자리id:번호', x, z, rot, reach, out: 일어날 때 걸어 나가는 방향 }]
export function decorSeats(decor) {
  const out = [];
  for (const id in decor ?? {}) {
    const s = SPOT_BY_ID[id];
    const k = DECOR_BY_ID[decor[id][0]];
    if (!s || !k?.seats) continue;
    k.seats.forEach(([dx, dz, turn], i) => {
      const [x, z] = spotPoint(s, dx, dz);
      // 꾸밈 가운데에서 먼 자리(시소 끝·모닥불 둘레)는 바깥으로, 가까운 자리(벤치·그네)는 앞으로 일어난다
      const out2 = Math.hypot(dx, dz) > 0.6 ? Math.atan2(x - s.x, z - s.z) : s.rot + turn;
      out.push({ key: `${id}:${i}`, x, z, rot: s.rot + turn, reach: k.reach ?? DECOR_SIT, out: out2 });
    });
  }
  return out;
}
export const DECOR_SIT = 1.1; // 앉는 자리에서 이만큼(m) 안이면 X 로 앉는다

// ── 그네·시소 타기 (움직임은 화면에서만, 학생 자리는 앉은 자리 그대로라 서버는 모른다) ──
export const SWING = { top: 2.08, seat: 0.5, swing: 0.6, speed: 2.4 }; // 그네: 줄을 매단 높이 · 의자 높이 · 가장 크게 흔들리는 각(라디안) · 빠르기
export const SEESAW = { pivot: 0.5, end: 1.0, tilt: 0.24, speed: 1.9 }; // 시소: 받침 높이 · 가운데에서 앉는 자리까지 · 가장 크게 기우는 각 · 빠르기
// 그네 줄 각도 (앞으로 + ): amp 0~1 (탄 사람이 있으면 1 로 커진다), i 는 그네 번호 (둘이 엇갈리게)
export const swingAngle = (t, amp, i = 0) => SWING.swing * amp * Math.sin(t * SWING.speed + i * 1.7);
// 그네 의자가 앉은 자리에서 얼마나 옮겨졌나 → [위로, 앞으로] (m)
export function swingOffset(a) {
  const L = SWING.top - SWING.seat;
  return [L - L * Math.cos(a), L * Math.sin(a)];
}
// 시소 기울기 (+ 면 오른쪽 끝이 올라간다): left·right 에 앉은 사람이 있나
export function seesawTilt(t, left, right) {
  if (left && right) return SEESAW.tilt * Math.sin(t * SEESAW.speed);
  if (left) return SEESAW.tilt; // 왼쪽에만 앉으면 왼쪽이 내려간다
  if (right) return -SEESAW.tilt;
  return SEESAW.tilt * 0.66; // 아무도 없으면 한쪽이 바닥에 닿은 채로
}
// 시소 끝이 받침 높이에서 얼마나 오르내렸나 (side: -1 왼쪽 · 1 오른쪽)
export const seesawRise = (tilt, side) => side * SEESAW.end * Math.sin(tilt);
// 가장 가까운 앉는 자리 (taken: 친구가 앉은 자리 key 모음)
export function seatNear(x, z, decor, taken = new Set(), reach = DECOR_SIT) {
  let best = null, bd = Infinity;
  for (const s of decorSeats(decor)) {
    const d = Math.hypot(x - s.x, z - s.z);
    const r = reach === DECOR_SIT ? s.reach : reach; // 그네·시소는 틀이 커서 조금 멀리서도 앉는다
    if (d < Math.min(bd, r) && !taken.has(s.key)) { bd = d; best = s; }
  }
  return best;
}
