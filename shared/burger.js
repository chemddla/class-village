// 놀이터 · 햄버거 가게 (규칙). 화면(client/src/burger.js)과 서버(server/burger.js)가 함께 쓴다
//
// ── 규칙 ──
// 1. 광장 놀이터 포탈 → '햄버거 가게' → 혼자 하는 주방 화면. 한 판은 BURGER_TIME 초
// 2. 손님(동물)이 카운터에 와서 주문한다 (한 번에 BURGER_SEATS 명까지). 손님마다 주문이 조금씩 다르다 (야채 빼기·베이컨 두 장·치즈 추가…)
//    손님은 기다리는 시간(patience)이 다 되면 화내고 떠난다
// 3. 만들기: ① 철판에 버터 바르기 (버터를 들고 빈 칸을 톡톡 BUTTER_TAPS 번) ② 그 칸에 번을 올려 굽기 ③ 빈 칸에 베이컨을 올려 굽기 ④ 야채(치즈) 올리기 ⑤ 포장 → 손님을 눌러 건네기
//    (재료는 직접 골라 들고 철판 칸을 눌러 올린다. 버터를 덜 바른 칸에 구운 번은 '버터 없이' 구운 것)
//    굽기: 철판에 올리면 익기(0→1)가 올라간다. COOK 의 알맞음 칸에서 꺼내야 한다 (덜 익거나 타면 손님이 화낸다). 딱 좋음 칸이면 보너스
// 4. 주문대로 만들면 BURGER_PTS 점 + 딱 좋게 구운 것마다 + 남은 기다림 시간만큼 팁 + 연속 성공 보너스. 틀리면 0점 · 손님이 화내고 떠난다
// 5. 판이 끝나면 점수만큼 코인 (burgerPrize). 서버는 판 시간과 손님 수로 점수가 말이 되는지만 본다 (burgerScoreOk)

export const BURGER_TIME = 120; // 한 판 (초)
export const BURGER_SEATS = 3; // 카운터에 한 번에 오는 손님 수
export const BUTTER_TAPS = 3; // 철판 버터 바르기: 한 칸을 이만큼 톡톡
export const GRILL_SLOTS = 3; // 철판 자리
// 굽기: sec 초에 익기 1 (다 탐). 익기가 raw 아래면 덜 익음, burnt 넘으면 탐, perfect 사이면 딱 좋음
export const COOK = {
  bun: { sec: 6, name: '번' },
  bacon: { sec: 8, name: '베이컨' },
};
export const DONE = { raw: 0.45, perfect: [0.6, 0.75], burnt: 0.85 };
export const VEGS = [
  { id: 'lettuce', icon: '🥬', name: '양상추' },
  { id: 'tomato', icon: '🍅', name: '토마토' },
  { id: 'onion', icon: '🧅', name: '양파' },
];
export const CUSTOMERS = ['🐻', '🐰', '🐱', '🐶', '🦊', '🐼', '🐸', '🐷', '🐨', '🐯', '🐵', '🐔'];
export const BURGER_PTS = 10; // 주문대로 만든 버거 하나
export const PERFECT_PTS = 2; // 딱 좋게 구운 번·베이컨 하나마다
export const TIP_MAX = 5; // 기다림이 많이 남을수록 팁 (0 ~ TIP_MAX)
export const COMBO_MAX = 5; // 연속 성공 보너스 (+1, +2 … 최대 COMBO_MAX)
export const MIN_BURGER_SEC = 4; // 버거 하나 만드는 데 아무리 빨라도 이만큼은 걸린다 (서버 점검)
export const BURGER_PRIZE_MAX = 30; // 한 판 코인 최대

export const grade = (d) => (d < DONE.raw ? 'raw' : d > DONE.burnt ? 'burnt' : d >= DONE.perfect[0] && d <= DONE.perfect[1] ? 'perfect' : 'good');
export const GRADE_NAME = { raw: '덜 익음', good: '알맞음', perfect: '딱 좋음', burnt: '탐' };

// 주문: { bacon: 1|2, veg: [야채 id…], cheese, note: '야채 빼기' 같은 말 }
const KINDS = [
  { w: 4, note: '', bacon: 1, veg: ['lettuce', 'tomato', 'onion'], cheese: false },
  { w: 2, note: '야채 빼 주세요', bacon: 1, veg: [], cheese: false },
  { w: 2, note: '베이컨 두 장이요', bacon: 2, veg: ['lettuce', 'tomato', 'onion'], cheese: false },
  { w: 2, note: '치즈 추가요', bacon: 1, veg: ['lettuce', 'tomato', 'onion'], cheese: true },
  { w: 1, note: '토마토 빼 주세요', bacon: 1, veg: ['lettuce', 'onion'], cheese: false },
  { w: 1, note: '양파 빼 주세요', bacon: 1, veg: ['lettuce', 'tomato'], cheese: false },
  { w: 1, note: '양상추만 넣어 주세요', bacon: 1, veg: ['lettuce'], cheese: false },
  { w: 1, note: '베이컨 두 장에 치즈, 야채는 빼고요', bacon: 2, veg: [], cheese: true },
  { w: 1, note: '치즈 추가, 양파는 빼 주세요', bacon: 1, veg: ['lettuce', 'tomato'], cheese: true },
];
const KIND_W = KINDS.reduce((s, k) => s + k.w, 0);
// 판이 지날수록(t 초) 특별 주문이 잦아진다
export function makeOrder(rand = Math.random, t = 0) {
  let r = rand() * KIND_W;
  if (t < 20 && rand() < 0.5) r = 0; // 처음에는 기본 주문이 많다
  const k = KINDS.find((o) => (r -= o.w) < 0) ?? KINDS[0];
  return { bacon: k.bacon, veg: [...k.veg], cheese: k.cheese, note: k.note };
}
// 손님이 기다려 주는 시간 (초): 판이 지날수록 짧아진다
export const patienceAt = (t) => Math.round(80 - 20 * Math.min(1, t / BURGER_TIME)); // 80초 → 끝 무렵 60초 (45→30초는 버터 바르고 굽는 동안 너무 빨리 화냈다)
// 다음 손님이 오기까지 (초)
export const nextGuestAt = (t) => Math.max(12, 20 - t / 15); // 20초 → 끝 무렵 12초마다 (10→5초는 너무 자주 왔다)

// 만든 버거를 주문과 견준다. burger: { butter, bun: 익기|null, bacon: [익기…], veg: [id…], cheese }
// → { ok, why: [틀린 까닭…], perfect: 딱 좋게 구운 수 }
export function judge(order, burger) {
  const why = [];
  if (burger.bun == null) why.push('번이 없어요');
  else {
    if (!burger.butter) why.push('철판에 버터를 안 바르고 구웠어요');
    const g = grade(burger.bun);
    if (g === 'raw') why.push('번이 덜 구워졌어요');
    if (g === 'burnt') why.push('번이 탔어요');
  }
  if (burger.bacon.length !== order.bacon) why.push(`베이컨은 ${order.bacon}장이에요`);
  if (burger.bacon.some((d) => grade(d) === 'raw')) why.push('베이컨이 덜 익었어요');
  if (burger.bacon.some((d) => grade(d) === 'burnt')) why.push('베이컨이 탔어요');
  const want = new Set(order.veg);
  for (const v of VEGS) {
    const has = burger.veg.includes(v.id);
    if (has && !want.has(v.id)) why.push(`${v.name}는 빼 달랬어요`);
    if (!has && want.has(v.id)) why.push(`${v.name}가 없어요`);
  }
  if (burger.cheese !== order.cheese) why.push(order.cheese ? '치즈가 없어요' : '치즈는 안 시켰어요');
  const perfect = [burger.bun, ...burger.bacon].filter((d) => d != null && grade(d) === 'perfect').length;
  return { ok: why.length === 0, why, perfect };
}
// 맞게 만든 버거 점수. left: 남은 기다림 비율 (0~1), combo: 이번까지 연속 성공 수 (1부터)
export const burgerPoints = (perfect, left, combo) =>
  BURGER_PTS + perfect * PERFECT_PTS + Math.round(TIP_MAX * Math.max(0, Math.min(1, left))) + Math.min(COMBO_MAX, combo - 1);
// 버거 하나로 받을 수 있는 가장 큰 점수 (베이컨 두 장 · 모두 딱 좋음 · 팁 가득 · 연속 최대)
export const BURGER_PTS_MAX = BURGER_PTS + 3 * PERFECT_PTS + TIP_MAX + COMBO_MAX;
export const burgerPrize = (score) => Math.max(0, Math.min(BURGER_PRIZE_MAX, Math.floor(score / 5)));
// 서버 점검: sec 초 동안 served 개를 건네고 score 점이 나올 수 있는지
export const burgerScoreOk = (score, served, sec) =>
  Number.isInteger(score) && Number.isInteger(served) && score >= 0 && served >= 0 &&
  served <= Math.floor(sec / MIN_BURGER_SEC) + 1 && score <= served * BURGER_PTS_MAX;
