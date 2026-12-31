// 마을 도시 계획 (2026-12-20 설계 · 게임에 넣음: shared/world.js 가 길·터·광장을 여기서 읽는다): 광장을 가운데 둔 계획도시 · 마을회관 레벨마다 길과 건물 터가 늘어난다
// 설계 문서: docs/마을_도시계획_설계.md · 시안 화면: client/town.html · 점검: node shared/town-plan.check.js
// 좌표는 마을과 같다 (+x 동쪽, +z 남쪽, 광장 가운데 (0, 3))
//
// 틀 (워싱턴·바르셀로나 같은 '격자 + 대각선 + 둥근 광장' 계획도시):
// · 강 남쪽: 주택 마을의 동서 길(z 3·19·35·51·67·83)을 남쪽 큰길 건너 동쪽까지 그대로 잇고, 16m 마다 남북 길(x 16·32·48·64·80·96) → 한 덩어리 격자
//   광장에서 남동쪽으로 45° 대각선 대로 하나가 격자를 비스듬히 가르고, 격자 교차점(16,19)·(32,35)·(48,51)·(64,67)을 지나며 그곳마다 둥근 광장
// · 강 북쪽: 별 광장(0,-49)에서 곧은 길 여섯 갈래 (북쪽 큰길 위아래 · 서쪽·동쪽 다리 · 북서·북동 언덕) + 별 광장을 두르는 고리길 두 겹
// · 남쪽 큰길 = 마을의 중심 축 (북쪽 별 광장 → 다리 → 광장 → 부두)
//
// 길: pts 를 잇는 곧은 길 (ring 은 원). w: 너비 m (큰길 3 · 길 2.6)
// 터: use 는 짓기 좋은 것 (추천) · door: 길이 있는 쪽 (world.js PLOTS 와 같은 뜻) · snap: 그 길에 문 쪽 가장자리를 1m 띄워 붙인다 (적은 좌표는 어림값)
// MOVES: 지금 건물을 옮길 자리 (필수 건물은 광장 둘레, 어울리는 것끼리 모이게)

export const PLAN_LEVELS = [
  { lv: 1, name: '광장 중심가', note: '지금 건물을 성격별로 다시 놓는다: 광장 둘레 필수 건물 · 남쪽 큰길 첫 골목은 가게 거리 · 동쪽은 농장 거리 · 강 북쪽 박물관은 별 광장 앞으로' },
  { lv: 2, name: '분수 거리', note: '광장에서 남동쪽 대각선 대로가 열리고 분수 광장까지 · 격자 첫 두 줄 (가게 블록)' },
  { lv: 3, name: '공원·학교', note: '대각선 대로가 공원 광장까지 · 중앙 공원 · 학교와 운동장 (한 울타리) · 동쪽 끝 밭과 풍차' },
  { lv: 4, name: '별 광장 문화 지구', note: '강 북쪽 별 광장과 고리길 · 서쪽·동쪽 다리로 가는 대각선 길 · 과학관 · 도서관 · 공연장 · 미술관' },
  { lv: 5, name: '호숫가', note: '동쪽 숲 호수를 도는 호숫가길 · 서쪽 숲 호수 길 · 캠핑장 · 보트 · 낚시터' },
  { lv: 6, name: '항구 거리', note: '격자 남쪽 두 줄 (z 83 · 99) · 부두 앞 수산 시장 · 해수욕장 · 가게 블록' },
  { lv: 7, name: '놀이동산', note: '대각선 대로 끝 놀이동산 광장 · 놀이동산 (블록 넷을 합친 터) · 호텔' },
  { lv: 8, name: '별빛 언덕', note: '별 광장 바깥 고리길 · 북서쪽 언덕 길 · 천문대 · 마법 탑 · 연못 정원' },
  { lv: 9, name: '숲속 동물원', note: '북동쪽 언덕 길 · 동물원 · 수목원' },
  { lv: 10, name: '동쪽 해안', note: '등대에서 섬 동쪽 바닷가를 돌아 놀이동산까지 해안길 · 등대 공원 · 해안 리조트' },
];

const STAR = { x: 0, z: -48 }; // 별 광장 가운데 (북쪽 큰길 장식 자리 사이)
const W_BR = [-49, -18], E_BR = [50, -18]; // 서쪽·동쪽 다리 앞 광장 (다리 북쪽 끝 바로 위)
const deg = (to) => (Math.atan2(to[1] - STAR.z, to[0] - STAR.x) * 180) / Math.PI;
// 별 광장 가장자리에서 to 까지 곧은 길
const arm = (id, name, lv, to, w = 3) => { const a = (deg(to) * Math.PI) / 180; return { id, name, lv, w, pts: [[STAR.x + Math.cos(a) * 6, STAR.z + Math.sin(a) * 6], to] }; };
// 격자 길은 주택 마을 길과 같은 너비 3m · 블록 안은 13 × 13m
const row = (id, name, lv, z, x0, x1) => ({ id, name, lv, w: 3, pts: [[x0, z], [x1, z]] });
const col = (id, name, lv, x, z0, z1) => ({ id, name, lv, w: 3, pts: [[x, z0], [x, z1]] });

export const PLAN_ROADS = [
  // ── Lv1: 동쪽 큰길을 농장 거리 끝까지 늘인다 (사육장·과수원을 옮기므로) · 약국 옆 골목 ──
  { id: 'eastX', name: '동쪽 큰길 (늘임)', lv: 1, w: 3, pts: [[57, 3], [97.5, 3]] }, // 과수원 앞을 지나 밭까지
  // ── Lv2: 대각선 대로 첫 토막 · 2·3번 길 (x 0~48) ──
  { id: 'diag1', name: '분수 대로', lv: 2, w: 3, pts: [[10.14, 13.14], [32, 35]] },
  // 2번 길은 꽃 광장까지만: 그 동쪽 z 4.5 ~ 21.5 는 사육장·과수원 (농장 거리, 2026-12-20 과수원 작업 자리 그대로)
  row('r19a', '2번 길 (동쪽)', 2, 19, 1.5, 17.5), row('r35a', '3번 길 (동쪽)', 2, 35, 1.5, 32), // 분수 광장까지 (그 동쪽은 Lv3)
  col('c16a', '16번 골목', 2, 16, 19, 35),
  // ── Lv3: 대각선 대로 → 공원 광장 · 4번 길 · 운동장·밭 둘레 ──
  { id: 'diag2', name: '공원 대로', lv: 3, w: 3, pts: [[32, 35], [48, 51]] },
  row('r51a', '4번 길 (동쪽)', 3, 51, 1.5, 97.5), // 학교·운동장 사이엔 길을 안 낸다 (한 울타리 학교 터)
  row('r35b', '3번 길 (학교 앞)', 3, 35, 32, 48), col('c16c', '16번 골목', 3, 16, 35, 51), col('c48b', '48번 골목', 3, 48, 35, 51), col('c96a', '96번 골목', 3, 96, 4.5, 51),
  // ── Lv4: 별 광장 고리길 · 다리로 가는 대각선 길 ──
  { id: 'ring1', name: '별 고리길', lv: 4, w: 3, ring: { ...STAR, r: 25.5 } },
  arm('armW', '서쪽 다리길', 4, W_BR), arm('armE', '동쪽 다리길', 4, E_BR),
  // ── Lv5: 호숫가 ──
  { id: 'lake', name: '호숫가길', lv: 5, w: 2.6, ring: { x: 66, z: -31, r: 16 } },
  { id: 'lakeIn', name: '호숫가 들목', lv: 5, w: 2.6, pts: [E_BR, [53.5, -22]] },
  { id: 'westWood', name: '서쪽 호수길', lv: 5, w: 2.6, pts: [W_BR, [-57, -21], [-77, -21], [-80, -27]] },
  // ── Lv6: 격자 남쪽 (5·6·7번 길) ──
  col('c16d', '16번 골목', 6, 16, 51, 99), row('r67a', '5번 길 (동쪽)', 6, 67, 1.5, 16), row('r83a', '6번 길 (동쪽)', 6, 83, 1.5, 64), row('r99', '바닷가 7번 길', 6, 99, 1.5, 64),
  col('c32b', '32번 골목', 6, 32, 83, 99), col('c48c', '48번 골목', 6, 48, 51, 99), col('c64b', '64번 골목', 6, 64, 83, 99),
  // ── Lv7: 대각선 대로 끝 → 놀이동산 광장 · 놀이동산 둘레 ──
  { id: 'diag3', name: '놀이동산 대로', lv: 7, w: 3, pts: [[48, 51], [64, 67]] },
  row('r67b', '5번 길 (놀이동산 앞)', 7, 67, 48, 97.5), col('c64c', '64번 골목', 7, 64, 51, 67), col('c80b', '80번 골목', 7, 80, 51, 67), col('c96b', '96번 골목', 7, 96, 51, 99), row('r99b', '바닷가 7번 길 (동쪽)', 7, 99, 64, 97.5),
  // ── Lv8: 바깥 고리길 (서쪽 다리길 → 북쪽 → 동쪽 다리길 반원) · 북서쪽 언덕 ──
  { id: 'ring2', name: '바깥 고리길', lv: 8, w: 3, ring: { ...STAR, r: 52, from: deg(W_BR), to: deg(E_BR) + 360 } },
  // 천문대 산(16m)은 곧게 오르지 않고 기슭에서 지그재그로 (꼭대기 동쪽 어깨에 천문대)
  { ...arm('armNW', '별빛 언덕길', 8, [-47, -70], 2.6), pts: [arm('', '', 0, [-47, -70]).pts[0], [-47, -70], [-55, -88], [-60, -73], [-64, -86]] },
  // ── Lv9: 북동쪽 언덕 ──
  arm('armNE', '숲속 언덕길', 9, [62, -80], 2.6),
  // ── Lv10: 해안길 ──
  { id: 'coast', name: '동쪽 해안길', lv: 10, w: 2.2, pts: [[1.5, -111], [30, -113], [62, -108], [92, -96], [108, -70], [113, -35], [114, 0], [112, 40], [107, 75], [97.5, 99]] },
];

export const PLAN_SQUARES = [
  { id: 'sq16', name: '꽃 광장', lv: 2, x: 16, z: 19, r: 4 },
  { id: 'sq32', name: '분수 광장', lv: 2, x: 32, z: 35, r: 4.5 },
  { id: 'sq48', name: '공원 광장', lv: 3, x: 48, z: 51, r: 4.5 },
  { id: 'sq64', name: '놀이동산 광장', lv: 7, x: 64, z: 67, r: 4.5 },
  { id: 'brW', name: '서쪽 다리 앞 광장', lv: 4, x: W_BR[0], z: W_BR[1], r: 3.5 }, { id: 'brE', name: '동쪽 다리 앞 광장', lv: 4, x: E_BR[0], z: E_BR[1], r: 3.5 },
  { id: 'star', name: '별 광장', lv: 4, x: STAR.x, z: STAR.z, r: 5.5 }, // 가운데 기념탑·시계탑
];

// 광장 넓히기: 반지름 8 → 13m, 가운데를 남쪽으로 2m (강에서 띄움 · 가운데 다리가 광장으로 바로 내려온다)
// 광장 장식 자리(의자·화단·가로등·창고·기부함)는 넓힌 광장에 맞춰 바깥으로 벌린다 (점검에서 광장 안 장식 자리는 뺀다)
export const PLAZA_PLAN = { x: 0, z: 5, r: 13 };

export const PLAN_BRIDGES = [{ id: 'coastBr', name: '해안 다리', lv: 10, x: 113.5 }];

// 지금 있는 길 중 없앨 것 (옛 마을회관 앞 짧은 길)
export const DROP_ROADS = [[-3, -1.5, 22.5, 24.5]];
// 건물과 함께 옮길 장식 자리 (과수원 허수아비 · 마을회관 옆 놀이터) · 새 길 모퉁이에 걸려 조금 비킬 자리
export const MOVE_DECOR = ['yP1', 'yP2', 'sS2', 'nA1']; // sS2: 4번 길 모퉁이 의자 · nA1: 다리 북쪽 아치 (별 고리길이 지나므로 고리길 안쪽으로)

// ── 지금 건물 옮기기 (Lv1) ── 필수 건물(상점·작업장·마을회관·가구 공방·약국·제련소·게시판)은 광장 바로 둘레
// 강변 줄(동·서 큰길 북쪽): 게시판·상점 | 작업장·제련소 (그대로) · 광장 남서 블록: 마을회관·가구 공방 (주택 마을 쪽: 집 창구·집 짓기)
// 광장 남동 블록: 약국 (작업장·제련소 건너편, 만드는 건물 거리) · 남쪽 큰길 첫 블록: 꽃집·미용실·옷가게 (가게 거리) · 동쪽 큰길: 사육장·과수원 (농장 거리)
// 줄 맞춤 (2026-12-20): 한 길 한쪽 건물은 앞면을 한 줄에 · 강변 줄(상점·작업장·제련소·강변 가게 터)은 큰길에서 1m, 깊이 6m · 남쪽 큰길 가게 거리는 2m
// 동쪽 큰길 남쪽(약국·사육장·과수원)은 3m (과수원 앞면) · 마을회관 북쪽 벽은 큰길에서 1m, 서쪽 벽은 미용실·옷가게 앞면과 한 줄 (문 앞은 마을회관 앞길)
export const MOVES = {
  board: { x: -5.3, z: -4.1, door: 's', inPlaza: true, why: '넓힌 광장 북서쪽: 다리를 건너오거나 처음 나타나면 바로 보인다' },
  shop: { x: -17.3, z: -2.5, why: '넓힌 광장에 맞춰 서쪽으로 2m (강변 줄 그대로)' },
  smithy: { x: 17.3, z: -2.5, why: '넓힌 광장에 맞춰 동쪽으로 2m (강변 줄 그대로)' },
  forge: { x: 28, z: -2.5, why: '작업장 바로 동쪽 그대로 (작업장을 따라 1.5m)' },
  townhall: { x: -21.5, z: 11.5, door: 'e', why: '광장 서쪽에서 광장을 마주 본다 (주택 마을 들목)' },
  workshop: { x: -7.5, z: 23.8, door: 'e', why: '광장 남서쪽 남쪽 큰길 첫 자리: 집 짓기에 꼭 가는 곳이라 광장에서 바로' },
  pharmacy: { x: 17.3, z: 10.5, w: 7, door: 'n', why: '넓힌 광장에 맞춰 동쪽으로 (작업장 맞은편 그대로 · 동쪽은 사육장 관리소)' },
  seed: { x: 7.5, z: 23.8, door: 'w', why: '남쪽 큰길 가게 거리' },
  salon: { x: -22, z: 23.8, door: 'w', why: '꾸미기 거리: 옷가게와 나란히 주택 마을 동쪽 골목을 본다 (집에서 바로)' },
  clothes: { x: -22, z: 30.2, door: 'w', why: '꾸미기 거리: 미용실과 나란히' },
  // 사육장·과수원은 옮기지 않는다 (2026-12-20 동쪽 큰길 남쪽 농장 거리로 이미 옮기고 넓힘)
  museum: { x: -8.5, z: -33, w: 10, d: 7, door: 'e', why: '별 광장 앞 문화 지구 (북쪽 큰길을 본다)' },
};

// 블록 하나(격자 교차점 x0,z0 의 남동쪽 13×13m)에 터 둘: 북쪽 터(문 n)·남쪽 터(문 s)
// edge: 남쪽 큰길 옆 블록 (길가 장식 자리를 비켜 x 4 부터) · cut: 둥근 광장에 닿는 블록 (모서리를 깎아 폭 8)
const pair = (id, name, lv, x0, z0, useN, useS, { edge = false, cut = false } = {}) => {
  const x = edge ? x0 + 9 : x0 + 8, w = cut ? 7 : edge ? 10 : 12;
  return [
    { id: `${id}N`, name: `${name} 북`, use: useN, lv, x, z: z0 + 4.6, w, d: 5.6, door: 'n' },
    { id: `${id}S`, name: `${name} 남`, use: useS, lv, x, z: z0 + 11.4, w, d: 5.6, door: 's' },
  ];
};
const big = (id, name, use, lv, x0, z0, door = 'n') => ({ id, name, use, lv, x: x0 + 8, z: z0 + 8, w: 12, d: 12, door });

export const PLAN_PLOTS = [
  // Lv1 (남는 자리)
  { id: 'river1', name: '강변 가게 터', use: '고양이 용병 사무소 (2026-12-24 세움 · shared/world.js PLOTS mercs)', lv: 1, x: -25.3, z: -2.5, w: 5.5, d: 6, door: 's' },
  { id: 'cafe', name: '카페 터', use: '카페·빵집 (가게 거리)', lv: 1, x: 7.5, z: 30.2, w: 8, d: 6, door: 'w' },
  { id: 'bakery', name: '빵집 터', use: '빵집·분식 (가게 거리)', lv: 1, x: -7.5, z: 30.2, w: 8, d: 6, door: 'e' },
  // Lv2 분수 거리
  pair('b2b', '가게 블록 A', 3, 32, 19, '장난감 가게', '문구점', { cut: true })[1], // 북쪽은 사육장 뒤라 3번 길을 보는 남쪽 터만 (길이 Lv3 에 나서 Lv3)
  { id: 'tri1', name: '삼각 꽃밭 터', use: '삼각 꽃밭 (대각선 대로가 자른 블록 귀퉁이)', lv: 2, x: 30, z: 25, w: 4.5, d: 3.5, door: 'w' },
  { id: 'tri2', name: '삼각 쉼터 터', use: '삼각 쉼터·작은 분수', lv: 2, x: 20, z: 31.5, w: 4.5, d: 3.5, door: 's' },
  { id: 'river2', name: '강변 가게 2 터', use: '훈련소 (2026-12-24 세움 · shared/world.js PLOTS training)', lv: 2, x: 35.5, z: -2.5, w: 6.5, d: 6, door: 's' },
  { id: 'river3', name: '강변 가게 3 터', use: '마법탑 (2026-12-31 세움 · shared/world.js PLOTS magetower)', lv: 2, x: 43.25, z: -2.5, w: 6.5, d: 6, door: 's' },
  // Lv3 공원·운동장
  { id: 'cPark', name: '중앙 공원 터', use: '중앙 공원 (남쪽 연못을 품은 잔디밭·정자·산책길) · 블록 넷', lv: 3, x: 31.25, z: 67.75, w: 26.5, d: 26.5, door: 'n' },
  // 학교 + 운동장: 같은 크기 두 터가 맞붙은 학교 마당 (사이 길 없음 · 학교 문은 북쪽 2번 길, 운동장 문은 남쪽 4번 길)
  { id: 'school', name: '학교 터', use: '학교 (교실·급식실·강당) · 운동장과 한 울타리 · 과수원 바로 남쪽', lv: 3, x: 73, z: 30, w: 38, d: 10, door: 'e' },
  { id: 'stadium', name: '운동장 터', use: '학교 운동장 (달리기·피구·운동회)', lv: 3, x: 73, z: 42, w: 38, d: 13, door: 's' },
  big('farm', '밭 터', '밭·온실 (씨앗 심기)', 3, 96, 3, 'w'), big('farm2', '밭 2 터', '밭·허수아비', 3, 96, 19, 'w'), { ...big('mill', '풍차 터', '풍차 방앗간', 3, 96, 35, 'w'), x: 103, w: 9 },
  ...pair('b3c', '가게 블록 D', 3, 0, 35, '병원', '소방서', { edge: true }),
  // Lv4 별 광장 문화 지구 (별 고리길 안은 북쪽 큰길을, 고리길 바깥은 고리길을 본다)
  { id: 'post', name: '우체국 터', use: '우체국 (쪽지·편지)', lv: 4, x: -7, z: -63, w: 8, d: 6, door: 'e' },
  { id: 'clock', name: '시계탑 터', use: '시계탑·종탑', lv: 4, x: 7, z: -63, w: 8, d: 6, door: 'w' },
  // 미술관은 2026-12-20 박물관 맞은편(예전 도서관 터, shared/world.js PLOTS)에 먼저 지었다 · 도서관 터는 미술관이 오려던 별 광장 서쪽으로
  { id: 'library', name: '도서관 터', use: '도서관', lv: 4, x: -16, z: -48, w: 8, d: 7, door: 'w', snap: 'ring1' },
  { id: 'theater', name: '공연장 터', use: '공연장·영화관', lv: 4, x: 16, z: -48, w: 8, d: 7, door: 'e', snap: 'ring1' },
  { id: 'science', name: '과학관 터', use: '과학관 (화석·별·곤충 실험)', lv: 4, x: -36, z: -48, w: 12, d: 12, door: 'e', snap: 'ring1' },
  { id: 'hall2', name: '마을 강당 터', use: '강당 (반 모임·발표회)', lv: 4, x: 36, z: -48, w: 12, d: 12, door: 'w', snap: 'ring1' },
  // Lv5 호숫가
  { id: 'camp', name: '캠핑장 터', use: '캠핑장 (모닥불·텐트)', lv: 5, x: 92, z: -31, w: 10, d: 14, door: 'w', snap: 'lake' },
  { id: 'boat', name: '보트 선착장 터', use: '보트 대여·호숫가 카페', lv: 5, x: 66, z: -54, w: 10, d: 6, door: 's', snap: 'lake' },
  { id: 'fishing', name: '낚시터 터', use: '낚시 대회장·낚시 가게', lv: 5, x: -61, z: -26, w: 10, d: 6, door: 's', snap: 'westWood' },
  { id: 'cabin', name: '숲 오두막 터', use: '숲 오두막 민박', lv: 5, x: -71.5, z: -26, w: 7, d: 6, door: 's', snap: 'westWood' },
  // Lv6 항구 거리
  ...pair('b6e', '가게 블록 E', 6, 0, 51, '분식집', '잡화점', { edge: true }), ...pair('b6f', '가게 블록 F', 6, 0, 67, '옷 수선', '모자 가게', { edge: true }),
  ...pair('b6a', '가게 블록 G', 6, 0, 83, '수산 시장', '해산물 식당', { edge: true }), ...pair('b6b', '가게 블록 H', 6, 16, 83, '등대 기념품', '아이스크림'),
  ...pair('b6c', '가게 블록 I', 6, 32, 83, '조선소 (보트 만들기)', '그물 가게'), ...pair('b6d', '가게 블록 J', 6, 48, 83, '바다 박물관', '해변 카페'),
  { id: 'beach', name: '해수욕장 터', use: '해수욕장 (파라솔·모래성)', lv: 6, x: 32, z: 108, w: 30, d: 8, door: 'n', snap: 'r99' },
  // Lv7 놀이동산
  { id: 'fun', name: '놀이동산 터', use: '놀이동산 (관람차·회전목마·롤러코스터) · 블록 넷', lv: 7, x: 81.25, z: 83.5, w: 25.5, d: 27, door: 'n' },
  ...pair('b7a', '호텔 블록', 7, 48, 67, '호텔', '기념품 가게', { cut: true }), ...pair('b7b', '가게 블록 K', 7, 64, 51, '솜사탕 가게', '풍선 가게', { cut: true }), big('fun2', '마차 정류장 터', '마차 정류장', 7, 80, 51, 's'),
  // Lv8 별빛 언덕 (바깥 고리길 · 북서쪽 언덕)
  { id: 'observ', name: '천문대 터', use: '천문대·전망대 (산꼭대기 동쪽 어깨, 높이 약 12m)', lv: 8, x: -68, z: -82, w: 8, d: 8, door: 'e', snap: 'armNW' },
  { id: 'magic', name: '마법 학교 터', use: '마법 학교 (마법사 수련)', lv: 8, x: -7.5, z: -86, w: 9, d: 9, door: 'e' },
  { id: 'pondG', name: '숲 정원 터', use: '숲 정원·정자', lv: 8, x: -62, z: -48, w: 10, d: 12, door: 'e', snap: 'ring2' },
  { id: 'temple', name: '명예의 전당 터', use: '명예의 전당', lv: 8, x: -7.5, z: -105.3, w: 9, d: 5, door: 'e' },
  // Lv9 숲속 동물원
  { id: 'zoo', name: '동물원 터', use: '동물원 (사육장 몬스터 구경 · 언덕 위 넓은 우리들) · 북동쪽 언덕 꼭대기를 다 쓴다', lv: 9, x: 72, z: -78, w: 28, d: 26, door: 'w', snap: 'armNE' },
  { id: 'arbor', name: '수목원 터', use: '수목원·나무 전시', lv: 9, x: 7.5, z: -86, w: 9, d: 9, door: 'w' },
  { id: 'insect', name: '곤충관 터', use: '곤충 체험관', lv: 9, x: 7.5, z: -105.3, w: 9, d: 5, door: 'w' },
  // Lv10 섬 일주
  { id: 'lightP', name: '등대 공원 터', use: '등대 공원·바다 전망대', lv: 10, x: 20, z: -104, w: 12, d: 6, door: 'n', snap: 'coast' },
  { id: 'resort', name: '해안 리조트 터', use: '해안 리조트·온천', lv: 10, x: 103, z: -50, w: 12, d: 12, door: 'e', snap: 'coast' },
  { id: 'villa', name: '해변 별장 터', use: '해변 별장·전망 카페', lv: 10, x: 102, z: 60, w: 8, d: 10, door: 'e', snap: 'coast' },
];

// ── 길 모양 ── step m 마다 찍은 가운데 선 점 목록 (곧은 길 · 원 · 원호)
export function roadPath(r, step = 1) {
  if (r.ring) {
    const { x, z, r: R, from = 0, to = 360 } = r.ring;
    const n = Math.max(8, Math.ceil((((to - from) * Math.PI) / 180) * R / step));
    return Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + Math.cos(a) * R, z + Math.sin(a) * R]; });
  }
  const out = [];
  for (let i = 1; i < r.pts.length; i++) {
    const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]);
  }
  return out;
}
// (x, z) 에서 길 가운데 선까지 거리
export function roadDist(r, x, z, path = roadPath(r)) {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i];
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
// snap 터: 문 쪽 가장자리를 길에서 1m 띄운다 (터 너비 안에 드는 길 점 중 가장 가까운 것 기준 · 적은 좌표에서 15m 넘게 먼 길 점은 다른 쪽 길이라 뺀다)
for (const p of PLAN_PLOTS) {
  if (!p.snap) continue;
  const r = PLAN_ROADS.find((q) => q.id === p.snap), gap = r.w / 2 + 1;
  const ns = p.door === 'n' || p.door === 's';
  const near = roadPath(r, 0.25).filter(([x, z]) => (ns ? Math.abs(x - p.x) <= p.w / 2 + gap && Math.abs(z - p.z) < 15 : Math.abs(z - p.z) <= p.d / 2 + gap && Math.abs(x - p.x) < 15));
  if (!near.length) throw new Error(`town-plan: ${p.id} 가까이에 ${p.snap} 길이 없음`);
  if (p.door === 'n') p.z = Math.max(...near.map(([, z]) => z)) + gap + p.d / 2;
  if (p.door === 's') p.z = Math.min(...near.map(([, z]) => z)) - gap - p.d / 2;
  if (p.door === 'w') p.x = Math.max(...near.map(([x]) => x)) + gap + p.w / 2;
  if (p.door === 'e') p.x = Math.min(...near.map(([x]) => x)) - gap - p.w / 2;
  p.x = Math.round(p.x * 10) / 10; p.z = Math.round(p.z * 10) / 10;
}
// 옮긴 뒤의 지금 건물 터 (PLOTS 에 MOVES 를 덮어쓴 것)
export const movedPlots = (plots) => plots.map((p) => (MOVES[p.id] ? { ...p, ...MOVES[p.id], from: { x: p.x, z: p.z } } : p));
