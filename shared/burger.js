// 놀이터 · 햄버거 가게 (규칙). 화면(client/src/burger.js)과 서버(server/burger.js)가 함께 쓴다
//
// ── 규칙 ──
// 1. 광장 놀이터 포탈 → '햄버거 가게' → 레벨을 골라 혼자 하는 주방 화면. 한 판은 BURGER_TIME 초
// 2. 손님(동물)이 카운터에 와서 주문한다 (한 번에 BURGER_SEATS 명까지). 손님마다 주문이 조금씩 다르다 (야채 빼기·베이컨 두 장·치즈 추가…)
//    손님은 기다리는 시간(patience)이 다 되면 화내고 떠난다
// 3. 만들기: 재료를 직접 골라 들고 기계 칸을 눌러 올린다
//    철판(grill): 칸마다 버터를 톡톡 BUTTER_TAPS 번 다 바른 뒤 번 위·번 아래·패티·베이컨을 올려 굽는다 (버터를 다 바른 칸에만 올라간다)
//    튀김기(fry): 치킨·새우 패티, 감자튀김, 치즈볼을 바구니에 넣어 튀긴다 (버터 없음)
//    음료 기계(drink): 컵에 음료·아이스크림을 받는다. 알맞게 찼을 때 꺼낸다 (너무 오래 두면 넘친다)
//    익기(0→1)가 알맞음 칸일 때 눌러 꺼낸다. 딱 좋음 칸이면 보너스. 덜 익은 채 꺼내면 보관 접시로 가고, 접시를 눌러 다시 구울 수 있다
//    꺼낸 것은 도마(쟁반)로: 번·패티·베이컨은 버거로 쌓이고, 음료·사이드는 쟁반 옆에 놓인다. 야채·피클·치즈·소스를 올리고
//    매장에서 먹는 손님이면 접시에 담고, 포장 손님이면 포장해서 손님을 눌러 건넨다
// 4. 주문대로 만들면 BURGER_PTS 점 + 음료·사이드·더 넣은 패티마다 EXTRA_PTS + 딱 좋게 만든 것마다 PERFECT_PTS + 남은 기다림만큼 팁 + 연속 성공 보너스
//    틀리면 0점 · 손님이 화내고 떠난다
// 5. 레벨 (LEVELS): 1 기본 버거 → 2 치킨 패티 튀기기·음료 → 3 새우 패티 → 4 사이드 메뉴 (감자튀김·치즈볼·아이스크림) → 5 더블 패티·섞은 패티·세트 메뉴
// 6. 판이 끝나면 점수만큼 코인 (burgerPrize, 레벨이 높을수록 최대 코인이 많다). 서버는 판 시간과 손님 수로 점수가 말이 되는지만 본다 (burgerScoreOk)

export const BURGER_TIME = 180; // 한 판 (초). 2분은 정신없었다
export const BURGER_SEATS = 3; // 카운터에 한 번에 오는 손님 수
export const BUTTER_TAPS = 3; // 철판 버터 바르기: 한 칸을 이만큼 톡톡
export const STATIONS = {
  grill: { name: '철판', slots: 4, butter: true, put: '버터 바른 빈 철판' },
  fry: { name: '튀김기', slots: 3, put: '튀김기 빈 바구니' },
  drink: { name: '음료 기계', slots: 2, put: '음료 기계 빈 자리' },
};
// 재료: st 기계 · sec 초에 익기 1 (다 탐·넘침) · part 어디에 놓이나 (bun 번 · patty 패티 · bacon · drink 음료 · side 사이드)
// ga·eul·eun: 이름 뒤에 붙는 말 (이/가 · 을/를 · 은/는)
const N = (name, icon, st, sec, part, last) => ({ name, icon, st, sec, part, ga: last ? '이' : '가', eul: last ? '을' : '를', eun: last ? '은' : '는' });
export const COOK = {
  top: N('번 위', '🍞', 'grill', 10, 'bun'),
  bot: N('번 아래', '🍞', 'grill', 10, 'bun'),
  beef: N('소고기 패티', '🥩', 'grill', 16, 'patty'),
  bacon: N('베이컨', '🥓', 'grill', 13, 'bacon', true),
  chicken: N('치킨 패티', '🍗', 'fry', 12, 'patty'),
  shrimp: N('새우 패티', '🍤', 'fry', 11, 'patty'),
  fries: N('감자튀김', '🍟', 'fry', 9, 'side', true),
  cheeseball: N('치즈볼', '🧆', 'fry', 8, 'side', true),
  cola: N('콜라', '🥤', 'drink', 6, 'drink'),
  juice: N('오렌지 주스', '🧃', 'drink', 6, 'drink'),
  milk: N('우유', '🥛', 'drink', 6, 'drink'),
  icecream: N('아이스크림', '🍦', 'drink', 7, 'side', true),
};
export const PATTIES = ['beef', 'chicken', 'shrimp'];
export const DRINKS = ['cola', 'juice', 'milk'];
export const SIDES = ['fries', 'cheeseball', 'icecream'];
export const STACK_MAX = 3; // 도마에 패티·베이컨·사이드는 각각 이만큼까지
export const DONE = { raw: 0.45, perfect: [0.6, 0.75], burnt: 0.85 };
export const VEGS = [
  { id: 'lettuce', icon: '🥬', name: '양상추', eun: '는', ga: '가' },
  { id: 'onion', icon: '🧅', name: '양파', eun: '는', ga: '가' },
  { id: 'tomato', icon: '🍅', name: '토마토', eun: '는', ga: '가' },
  { id: 'pickle', icon: '🥒', name: '피클', eun: '은', ga: '이' },
];
// 소스: 버거에 뿌린다 (기본은 케첩)
export const SAUCES = [
  { id: 'ketchup', icon: '🥫', name: '케첩', eun: '은', ga: '이' },
  { id: 'mayo', icon: '🧴', name: '마요네즈', eun: '는', ga: '가' },
];
// 레벨: 쓸 수 있는 패티 · 야채 · 음료 · 사이드 · 더블 패티(double)
export const LEVELS = [
  { name: '기본 버거', about: '베이컨 · 소고기 패티 · 치즈 · 양파 · 양상추 · 피클 · 소스', patties: ['beef'], vegs: ['lettuce', 'onion', 'pickle'], drinks: [], sides: [] },
  { name: '치킨 버거', about: '치킨 패티 튀기기 + 음료 · 토마토', patties: ['beef', 'chicken'], vegs: ['lettuce', 'onion', 'tomato', 'pickle'], drinks: DRINKS, sides: [] },
  { name: '새우 버거', about: '새우 패티 튀기기 + 음료', patties: PATTIES, vegs: ['lettuce', 'onion', 'tomato', 'pickle'], drinks: DRINKS, sides: [] },
  { name: '사이드 메뉴', about: '감자튀김 · 치즈볼 · 아이스크림', patties: PATTIES, vegs: ['lettuce', 'onion', 'tomato', 'pickle'], drinks: DRINKS, sides: SIDES },
  { name: '더블 패티', about: '더블 패티 · 섞은 패티 · 세트 메뉴', patties: PATTIES, vegs: ['lettuce', 'onion', 'tomato', 'pickle'], drinks: DRINKS, sides: SIDES, double: true },
];
export const levelNo = (lv) => Math.min(LEVELS.length, Math.max(1, Math.floor(Number(lv)) || 1));
export const levelOf = (lv) => LEVELS[levelNo(lv) - 1];
// 이 레벨에서 고를 수 있는 재료 (버터 빼고) · 쓰는 기계
export const levelItems = (lv) => { const L = levelOf(lv); return ['top', 'bot', ...L.patties, 'bacon', ...L.drinks, ...L.sides]; };
export const levelStations = (lv) => Object.keys(STATIONS).filter((st) => levelItems(lv).some((k) => COOK[k].st === st));

export const CUSTOMERS = ['🐻', '🐰', '🐱', '🐶', '🦊', '🐼', '🐸', '🐷', '🐨', '🐯', '🐵', '🐔'];
export const BURGER_PTS = 10; // 주문대로 만든 버거 하나
export const EXTRA_PTS = 3; // 음료·사이드·더 넣은 패티 하나마다
export const PERFECT_PTS = 2; // 딱 좋게 만든 것 하나마다
export const TIP_MAX = 5; // 기다림이 많이 남을수록 팁 (0 ~ TIP_MAX)
export const COMBO_MAX = 5; // 연속 성공 보너스 (+1, +2 … 최대 COMBO_MAX)
export const MIN_BURGER_SEC = 4; // 버거 하나 만드는 데 아무리 빨라도 이만큼은 걸린다 (서버 점검)
export const BURGER_PRIZE_RATE = [1, 1.5, 2, 2.5, 3]; // 레벨마다 점수 5점당 코인 (같은 점수여도 높은 레벨이 더 받는다)
export const BURGER_PRIZE_MAX = [30, 45, 60, 75, 90]; // 레벨마다 한 판 코인 최대

export const grade = (d) => (d < DONE.raw ? 'raw' : d > DONE.burnt ? 'burnt' : d >= DONE.perfect[0] && d <= DONE.perfect[1] ? 'perfect' : 'good');
const WORDS = { raw: '덜 익음', good: '알맞음', perfect: '딱 좋음', burnt: '탐' };
const FILL = { raw: '덜 참', good: '알맞음', perfect: '딱 맞음', burnt: '넘침' };
export const gradeName = (kind, g) => (COOK[kind].st === 'drink' ? FILL : WORDS)[g];

// 주문: { patty: [패티 종류…], bacon: 0~2, veg: [야채 id…], sauce: [소스 id…], cheese, drink: 음료|null, sides: [사이드…], togo: 포장이면 true (아니면 매장에서 먹음), note: '야채 빼 주세요' 같은 말 }
const pick = (rand, list) => list[Math.floor(rand() * list.length) % list.length];
export function makeOrder(lv = 1, rand = Math.random, t = 0) {
  const L = levelOf(lv);
  // 그 레벨에서 새로 배우는 패티가 조금 더 자주
  const p0 = rand() < 0.4 ? L.patties[L.patties.length - 1] : pick(rand, L.patties);
  const o = { patty: [p0], bacon: 1, veg: [...L.vegs], sauce: ['ketchup'], cheese: false, drink: null, sides: [], togo: rand() < 0.5, note: '' };
  const notes = [];
  if (L.double && rand() < 0.5) {
    const p1 = rand() < 0.5 ? p0 : pick(rand, L.patties);
    o.patty.push(p1);
    notes.push(p1 === p0 ? '더블 패티요' : `${COOK[p1].name} 추가요`);
  }
  const r = t < 20 && rand() < 0.5 ? 1 : rand(); // 처음에는 기본 주문이 많다
  if (r < 0.14) { o.veg = []; notes.push('야채 빼 주세요'); }
  else if (r < 0.28) { o.bacon = 2; notes.push('베이컨 두 장이요'); }
  else if (r < 0.42) { o.cheese = true; notes.push('치즈 추가요'); }
  else if (r < 0.52) { o.bacon = 0; notes.push('베이컨은 빼 주세요'); }
  else if (r < 0.64) { const id = pick(rand, L.vegs); const v = VEGS.find((x) => x.id === id); o.veg = o.veg.filter((x) => x !== v.id); notes.push(`${v.name}${v.eun} 빼 주세요`); }
  else if (r < 0.72) { o.sauce = ['mayo']; notes.push('케첩 대신 마요네즈요'); }
  else if (r < 0.78) { o.sauce = ['ketchup', 'mayo']; notes.push('마요네즈도 뿌려 주세요'); }
  else if (r < 0.84) { o.sauce = []; notes.push('소스는 빼 주세요'); }
  if (L.drinks.length && rand() < 0.6) o.drink = pick(rand, L.drinks);
  if (L.sides.length && rand() < 0.6) {
    o.sides.push(pick(rand, L.sides));
    if (L.double && rand() < 0.35) o.sides.push(pick(rand, L.sides));
  }
  if (o.drink || o.sides.length) notes.push(`${[o.drink, ...o.sides].filter(Boolean).map((k) => COOK[k].name).join(' · ')}도 주세요`);
  o.note = notes.join(', ');
  return o;
}
// 버거 말고 더 만드는 것 (음료·사이드·더 넣은 패티) 수: 점수와 기다림 시간에 더한다
export const orderExtras = (o) => (o.drink ? 1 : 0) + o.sides.length + Math.max(0, o.patty.length - 1);
// 손님이 기다려 주는 시간 (초): 판이 지날수록 짧아지고, 만들 것이 많으면 길어진다
export const patienceAt = (t, extras = 0) => Math.round(120 - 30 * Math.min(1, t / BURGER_TIME) + 20 * extras);
// 다음 손님이 오기까지 (초)
export const nextGuestAt = (t) => Math.max(20, 30 - t / 18); // 30초 → 끝 무렵 20초마다 (더 잦으면 정신없었다)

const countOf = (list, k) => list.filter((x) => x === k).length;
// 만든 것을 주문과 견준다. 만든 것은 { kind, d: 익기, butter: 버터 바른 철판에서 구웠으면 true }
// tray: { top, bot, drink: 만든 것|null, patty, bacon, sides: [만든 것…], veg: [id…], sauce: [id…], cheese, pack: 'togo' 포장 | 'here' 접시 } → { ok, why: [틀린 까닭…], perfect: 딱 좋게 만든 수 }
export function judge(order, tray) {
  const why = [];
  if (!tray.top) why.push('번 위가 없어요');
  if (!tray.bot) why.push('번 아래가 없어요');
  const pk = tray.patty.map((x) => x.kind);
  if (pk.length !== order.patty.length) why.push(`패티는 ${order.patty.length}장이에요`);
  else if (PATTIES.some((k) => countOf(pk, k) !== countOf(order.patty, k))) why.push(`${order.patty.map((k) => COOK[k].name).join(' · ')}를 시켰어요`);
  if (tray.bacon.length !== order.bacon) why.push(order.bacon ? `베이컨은 ${order.bacon}장이에요` : '베이컨은 빼 달랬어요');
  // 음료
  if (order.drink && !tray.drink) why.push(`${COOK[order.drink].name}${COOK[order.drink].ga} 없어요`);
  else if (!order.drink && tray.drink) why.push('음료는 안 시켰어요');
  else if (tray.drink && tray.drink.kind !== order.drink) why.push(`${COOK[order.drink].name}${COOK[order.drink].eul} 시켰어요`);
  // 사이드
  const sk = tray.sides.map((x) => x.kind);
  for (const k of SIDES) {
    const want = countOf(order.sides, k);
    const has = countOf(sk, k);
    if (has < want) why.push(`${COOK[k].name}${COOK[k].ga} 없어요`);
    if (has > want) why.push(want ? `${COOK[k].name}${COOK[k].eun} ${want}개예요` : `${COOK[k].name}${COOK[k].eun} 안 시켰어요`);
  }
  // 굽기·튀기기·따르기
  const made = [tray.top, tray.bot, ...tray.patty, ...tray.bacon, tray.drink, ...tray.sides].filter(Boolean);
  for (const x of made) {
    const c = COOK[x.kind];
    const g = grade(x.d);
    const fill = c.st === 'drink';
    const w = STATIONS[c.st].butter && !x.butter ? `${c.name}${c.eul} 버터 없이 구웠어요`
      : g === 'raw' ? `${c.name}${c.ga} ${fill ? '덜 찼어요' : '덜 익었어요'}`
      : g === 'burnt' ? `${c.name}${c.ga} ${fill ? '넘쳤어요' : '탔어요'}` : '';
    if (w && !why.includes(w)) why.push(w);
  }
  // 야채 · 치즈
  const want = new Set(order.veg);
  for (const v of VEGS) {
    const has = tray.veg.includes(v.id);
    if (has && !want.has(v.id)) why.push(`${v.name}${v.eun} 빼 달랬어요`);
    if (!has && want.has(v.id)) why.push(`${v.name}${v.ga} 없어요`);
  }
  const sauce = new Set(order.sauce);
  for (const v of SAUCES) {
    const has = tray.sauce.includes(v.id);
    if (has && !sauce.has(v.id)) why.push(`${v.name}${v.eun} 빼 달랬어요`);
    if (!has && sauce.has(v.id)) why.push(`${v.name}${v.ga} 없어요`);
  }
  if (tray.cheese !== order.cheese) why.push(order.cheese ? '치즈가 없어요' : '치즈는 안 시켰어요');
  // 매장 · 포장: 매장에서 먹으면 접시에 담고, 포장이면 포장한다
  if ((tray.pack === 'togo') !== !!order.togo) why.push(order.togo ? '포장해 달랬어요' : '여기서 먹고 갈 거예요');
  const perfect = made.filter((x) => grade(x.d) === 'perfect').length;
  return { ok: why.length === 0, why, perfect };
}
// 맞게 만든 점수. left: 남은 기다림 비율 (0~1), combo: 이번까지 연속 성공 수 (1부터), extras: orderExtras
export const burgerPoints = (perfect, left, combo, extras = 0) =>
  BURGER_PTS + extras * EXTRA_PTS + perfect * PERFECT_PTS + Math.round(TIP_MAX * Math.max(0, Math.min(1, left))) + Math.min(COMBO_MAX, combo - 1);
// 손님 하나로 받을 수 있는 가장 큰 점수 (더블 패티 · 음료 · 사이드 둘 → 더 만드는 것 4 · 딱 좋게 만든 것: 번 둘·패티 둘·베이컨 둘·음료·사이드 둘 = 9)
export const BURGER_PTS_MAX = BURGER_PTS + 4 * EXTRA_PTS + 9 * PERFECT_PTS + TIP_MAX + COMBO_MAX;
export const burgerPrize = (score, lv = 1) => Math.max(0, Math.min(BURGER_PRIZE_MAX[levelNo(lv) - 1], Math.floor(score / 5 * BURGER_PRIZE_RATE[levelNo(lv) - 1])));
// 서버 점검: sec 초 동안 served 명에게 건네고 score 점이 나올 수 있는지
export const burgerScoreOk = (score, served, sec) =>
  Number.isInteger(score) && Number.isInteger(served) && score >= 0 && served >= 0 &&
  served <= Math.floor(sec / MIN_BURGER_SEC) + 1 && score <= served * BURGER_PTS_MAX;
