// 고양이 NPC 목록 (client/src/cat-npcs.js 가 그리고 움직이고, server/cats.js 가 모두에게 전하고 하는 일을 실제로 일으킨다)
// job2: 고양이 레벨이 CAT_JOB2_LV 를 넘으면 들고 사냥하는 2차 무기 (동작은 1차 무기 그대로)
//   2차 전직 이야기(client/src/skill-tales.js JOB2_TALES)에서 그 길을 이끄는 고양이는 그 무기를 든다 (skill-tales.check.js 가 지킨다)
// 털색(animal-head.js CAT_COATS) · 머리 위 이름 · 처음 서 있을 광장 둘레 각도 · 즐겨 하는 일(자주 고른다) · 직업 무기(들판에서만 꺼내 들고 사냥한다)
// · 성격(mood): 말투와 행동(걷는 빠르기·쉬는 시간·수다·화내는 정도 …)이 달라진다 (client/src/cat-npcs.js MOODS)
// · home: 맡은 건물 (PLOTS id, 아래 CAT_POSTS). 그 건물이 Lv1 로 서면 그 자리에서 일하고, 아직 없으면 예전처럼 광장을 돌아다닌다
export const CATS = [
  { coat: 'cheese', name: '치즈', angle: 0.3, likes: ['chop', 'shake'], weapon: 'club', job2: 'woodHarp', mood: 'lively', home: 'smithy' }, // 전사
  { coat: 'gray', name: '고등어', angle: 1.55, likes: ['fish', 'fish'], weapon: 'bow', job2: 'crossbow', mood: 'lazy', home: 'dock' }, // 궁수 · 고등어는 역시 낚시
  { coat: 'siamese', name: '샴', angle: 2.8, likes: ['gather', 'bug'], weapon: 'staff', job2: 'flameStaff', mood: 'prim', home: 'salon' }, // 마법사
  { coat: 'russian', name: '러블', angle: 4.05, likes: ['mine', 'hunt'], weapon: 'woodSword', job2: 'knightSword', mood: 'shy', home: 'forge' }, // 전사
  { coat: 'black', name: '턱시도', angle: 5.3, likes: ['bug', 'hunt'], weapon: 'dagger', job2: 'windDagger', mood: 'prank', home: 'shop' }, // 도적
  // 처음 자리는 앞 다섯 마리 사이사이
  { coat: 'ragdoll', name: '랙돌', angle: 0.925, likes: ['water', 'gather'], weapon: 'staff', job2: 'crossStaff', mood: 'kind', home: 'seed' }, // 마법사 · 순한 랙돌은 꽃 가꾸기
  { coat: 'british', name: '브숏', angle: 2.175, likes: ['shake', 'mine'], weapon: 'club', job2: 'greatSword', mood: 'foodie', home: 'cafe' }, // 전사 · 통통한 먹보라 카페 바리스타 (2026-12-20 상점 → 카페)
  { coat: 'american', name: '아숏', angle: 3.425, likes: ['chop', 'bug'], weapon: 'woodSword', job2: 'twinSword', mood: 'diligent', home: 'workshop' }, // 전사 · 부지런한 일꾼
  { coat: 'abyssinian', name: '아비', angle: 4.675, likes: ['bug', 'hunt'], weapon: 'bow', job2: 'huntBow', mood: 'brave', home: 'ranch' }, // 궁수 · 날쌘 사냥꾼
  { coat: 'norwegian', name: '노르', angle: 5.925, likes: ['fish', 'chop'], weapon: 'dagger', job2: 'woodKnife', mood: 'chatty', home: 'townhall' }, // 도적 · 숲 고양이는 물가·나무
  // size: 몸 크기 배율 (없으면 1)
  { coat: 'persian', name: '페르', angle: 0.6125, likes: ['water', 'shake'], weapon: 'staff', job2: 'frostBook', mood: 'calm', home: 'clothes' }, // 마법사 · 점잖은 페르시안은 꽃 물 주기·과일 따기
  { coat: 'mainecoon', name: '메인쿤', angle: 3.7375, likes: ['chop', 'mine'], weapon: 'club', job2: 'greatSword', mood: 'sturdy', home: 'training', size: 1.1 }, // 전사 · 덩치 큰 메인쿤은 훈련 대장 (2026-12-24 작업장 → 훈련소)
  { coat: 'sphynx', name: '스핑', angle: 1.2375, likes: ['shake', 'gather'], weapon: 'staff', job2: 'stormBand', mood: 'cozy', home: 'pharmacy' }, // 마법사 · 추위를 타서 따뜻한 것만 찾는다
  { coat: 'bengal', name: '벵갈', angle: 1.8625, likes: ['fish', 'hunt'], weapon: 'dagger', job2: 'windDagger', mood: 'sporty', home: 'lighthouse' }, // 도적 · 물을 좋아하는 운동꾼
  { coat: 'scottish', name: '스코', angle: 2.4875, likes: ['gather', 'water'], weapon: 'bow', job2: 'longBow', mood: 'cuddly', home: 'clothes' }, // 궁수 · 애교쟁이
  { coat: 'blackcat', name: '나비', angle: 3.1125, likes: ['bug', 'gather'], weapon: 'staff', job2: 'flameStaff', mood: 'mystic', home: 'museum' }, // 마법사 · 알쏭달쏭 신비로운 고양이
  { coat: 'munchkin', name: '먼치킨', angle: 4.3625, likes: ['mine', 'bug'], weapon: 'woodSword', job2: 'woodMace', mood: 'curious', home: 'townhall' }, // 전사 · 다리는 짧아도 궁금한 건 못 참는다
  { coat: 'savannah', name: '사바', angle: 4.9875, likes: ['hunt', 'chop'], weapon: 'bow', job2: 'huntBow', mood: 'proud', home: 'orchard', size: 1.05 }, // 궁수 · 높이 뛰기가 자랑
  { coat: 'korean', name: '코숏', angle: 5.6125, likes: ['walk', 'gather'], weapon: 'dagger', job2: 'shuriken', mood: 'newsy', home: 'board' }, // 도적 · 마을 소식을 다 아는 동네 고양이 (마을 게시판)
];

// 건물마다 담당 고양이가 일하는 자리 (2026-12-15, 1단계)
// spots: [x, z, 바라볼 x, 바라볼 z, 더 { via, open }?] 담당 고양이가 여럿이면 차례대로 한 자리씩 · open: 말을 걸면 여는 창 (client/src/main.js openShop 의 종류, 없으면 건물 키우기·이야기만)
// 자리마다 더: via 막힌 곳(계산대·창구 뒤) 자리면 [[걸어서 갈 수 있는 앞자리], [그다음 지나갈 점] …] (앞자리까지 걸어간 뒤 나머지는 막힘을 무시하고 들어간다 · 나올 때는 거꾸로)
//   open 그 자리만 여는 창이 다르면 (null = 기능 버튼 없음)
//   seat 의자에 앉는 자리면 그 의자 윗면 높이 (m): 고양이가 거기 걸터앉아 일한다 (자리 x, z 는 의자 가운데에서 바라보는 쪽으로 0.1m · 플레이어 앉기와 같은 셈)
// 방 안 자리면 고양이가 문(shared/house.js VISITS)으로 드나든다. 건물 안이 없는 건물은 건물 앞 작업대 옆에 선다
export const CAT_POSTS = {
  // 상점 안 무인 계산대 뒤 (shared/house.js SHOP_IN_COUNTER · 계산대 뒤 막힌 칸): 뒤쪽 빈자리에서 들어간다
  // 계산대 뒤 둥근 나무 의자 둘(client/src/shop-room.js · 자리 윗면 0.65m)에 앉는다 · 앞 의자로 가는 고양이는 오른쪽 벽 쪽으로 돌아 들어간다 (뒤 의자에 앉은 고양이를 지나지 않게)
  shop: { open: 'shop', spots: [[-55.7, -308.6, -57.5, -308.6, { via: [[-55.4, -310.45]], seat: 0.65 }], [-55.7, -307.75, -57.5, -307.75, { via: [[-55.4, -310.45], [-55.1, -309.6], [-55.1, -307.75]], seat: 0.65 }]] },
  smithy: { open: 'make', spots: [[62.1, -312.5, 60, -312.1]] }, // 작업장 안 장인 작업대 오른쪽 끝 (shared/house.js SMITHY_BENCH)
  workshop: { open: 'furn', spots: [[-74.9, -312.5, -77, -312.1]] }, // 가구 공방 안 공방 작업대 오른쪽 끝 (shared/house.js WORKSHOP_BENCH)
  pharmacy: { open: 'pharm', spots: [[47.0, -312.3, 45.6, -310.8]] }, // 약국 안 계산대(약제대) 오른쪽 끝 (shared/house.js PHARM_COUNTER) · 말을 걸면 물약 만들기
  cafe: { open: 'cafe', spots: [[-42.85, -312.55, -44, -310.9]] }, // 카페 안 주문 계산대 오른쪽 끝 (shared/house.js CAFE_COUNTER) · 말을 걸면 주문 창
  forge: { open: 'forge', spots: [[78.85, -312.55, 77.6, -311.3], [75.15, -312.55, 76.4, -311.3]] }, // 제련소 안 제련대 양끝 (shared/house.js FORGE_COUNTER)
  training: { open: 'train', spots: [[1.85, -297.9, 0.6, -296.4]] }, // 훈련소 안 훈련 접수대 오른쪽 끝 (shared/house.js TRAIN_COUNTER) · 말을 걸면 퀘스트 받기
  // 마을회관: 안 민원 창구 1·2 뒤 (shared/house.js HALL_DESKS · 창구 끝을 돌아 들어간다). 창은 창구 하나로 합쳐 긴 창구 어디 앞에서든 (shared/house.js hallDeskNear)
  // 창구 뒤 둥근 의자(HALL_DESKS · 자리 윗면 0.5m)에 앉는다
  // 담당 차례(CATS 순서)대로 자리: 첫째 노르 → 창구 2 (마을 꾸미기 탭으로 엶) · 둘째 먼치킨 → 창구 1 (집 창구 탭으로 엶: 집 상담: 텐트 키트 · 넓히기 · 이사 · shared/house.js HOME_DESK)
  townhall: { open: 'town', spots: [[-30, -313.0, -30, -311, { via: [[-34.6, -311.75], [-34.4, -312.9]], seat: 0.5 }], [-32.3, -313.0, -32.3, -311, { via: [[-34.6, -311.75], [-34.4, -312.9]], seat: 0.5, open: 'hall' }]] },
  seed: { open: 'flower', spots: [[15.6, -312.4, 14.6, -310.6]] }, // 꽃집 안 계산대 오른쪽 끝 (shared/house.js FLOWER_COUNTER) · 말을 걸면 꽃씨 사기
  board: { spots: [[-2.5, 15.7, -4.5, 14.5]] }, // 마을 게시판 옆
  museum: { open: 'museum', spots: [[-4.45, -181.0, 0, -181.0]] }, // 박물관 안 로비 왼쪽 벽 안내 데스크 뒤 (shared/house.js MUSEUM_DESK) · 말을 걸면 기증하기
  orchard: { spots: [[-48.4, -182.2, -49.8, -180.8]] }, // 과수원 관리소 안 저울 계산대 오른쪽 끝 (shared/house.js ORCHARD_COUNTER)
  ranch: { spots: [[67.6, -182.2, 66.2, -180.8]] }, // 사육장 관리소 안 장부 계산대 오른쪽 끝 (shared/house.js RANCH_COUNTER)
  dock: { spots: [[-1.4, 113.5, 0, 117]] },
  lighthouse: { spots: [[1.5, -112.2, 0, -116]] },
  salon: { spots: [[0.2, -310.4, 1.1, -310.4]] }, // 미용실 안: 두 의자 사이 (손님 머리를 만지는 자리)
  clothes: { spots: [[27.3, -308.2, 27.3, -306], [32.6, -307.6, 30, -307.6]] }, // 옷가게 안: 소품 진열대 뒤 · 피팅룸 앞
};
// 광장(마을 바깥)을 돌아다니는 고양이가 이보다 많아지지 않게 한다 (그리기 부담): 넘치면 집에 가서 낮잠 · 담당 건물이 있으면 일찍 일하러 간다
export const PLAZA_CATS = 8;

// 사냥·채집 세기: 학생 몫을 거의 빼앗지 않게 가끔만 (2026-12-07)
// netOdds: 잠자리채로 곤충을 잡을 확률 (못 잡으면 놀라 날아감)
export const CAT_HUNT = { netOdds: 0.35 };
// 고양이 능력치는 마을회관 레벨에 비례 (2026-12-15): 회관 Lv1 → 고양이 Lv4 … Lv10 → Lv40
// 제 레벨까지의 들판 몬스터만 사냥하고, 한 대 피해도 레벨에 비례 (회관 전에도 Lv1 · 피해 6 은 지킴)
export const catLevel = (hall) => Math.max(1, (hall | 0) * 4);
export const catDmg = (lv) => Math.max(6, lv * 2);
export const CAT_JOB2_LV = 30; // 이 레벨을 넘으면 2차 전직 (회관 Lv8 부터)
export const catWeapon = (def, lv) => (lv > CAT_JOB2_LV && def.job2) || def.weapon;
