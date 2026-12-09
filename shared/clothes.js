// 옷가게 (서버·화면이 같이 쓴다): 옷 목록 · 오늘 진열된 옷 · 입기 (look 에 넣는 값)
// 옷 하나 = 한 자리(slot)에 입는 것. 입으면 그 자리의 look 값들을 옷의 값으로 바꾸고, 벗으면 그 값들을 지워 기본 모습으로
// 새 3D 모양 없이 캐릭터가 이미 가진 옷 모양(client/src/villager/villager.js OUTFITS·HATS·하의·신발·소품)과 색을 섞어 만든다

// 자리마다 바꾸는 look 값
export const SLOTS = {
  top: { name: '윗옷', keys: ['outfit', 'top', 'accent', 'collar', 'print'] },
  bottom: { name: '하의', keys: ['bottom', 'bottomColor', 'bottomSet'] },
  shoes: { name: '신발', keys: ['shoes', 'shoeStyle'] },
  hat: { name: '모자', keys: ['hat', 'hatColor'] },
  waist: { name: '허리 셔츠', keys: ['plaid'] },
  glasses: { name: '안경', keys: ['glasses'] },
  backpack: { name: '가방', keys: ['backpack'] },
  crown: { name: '왕관', keys: ['crown'] },
};
export const CLOTH_KEYS = Object.values(SLOTS).flatMap((s) => s.keys);

// 색 이름 → 색 (옷 이름에 붙는다)
const PAL = [
  ['빨간', '#e2574c'], ['주황', '#f29a4a'], ['노란', '#f2d04b'], ['연두', '#9bd66f'], ['초록', '#4f9a5a'], ['하늘색', '#7ac8ff'],
  ['파란', '#3d6fc4'], ['남색', '#2f3f6b'], ['보라', '#8a6fd1'], ['분홍', '#f28aa0'], ['하얀', '#f7f4ec'], ['검은', '#2b2b33'],
  ['회색', '#9aa1a8'], ['베이지', '#d9c19b'], ['갈색', '#8a5a3c'], ['민트', '#8fdcc4'], ['라벤더', '#c7b6f2'], ['겨자색', '#c9a23a'],
];
const C = Object.fromEntries(PAL.map(([n, c]) => [n, c]));
const pick = (names) => names.map((n) => [n, C[n]]);

const list = [];
const add = (id, slot, name, price, look) => list.push({ id, slot, name, price, look });
// 윗옷: 옷 모양 × 색 (오버핏·후드·집업·레이어드는 배색도 있다)
pick(['빨간', '주황', '노란', '연두', '초록', '하늘색', '파란', '남색', '보라', '분홍', '하얀', '검은', '회색', '민트', '라벤더']).forEach(([n, c], i) => add(`tee${i}`, 'top', `${n} 기본 티`, 80, { outfit: 'tee', top: c }));
pick(['하얀', '하늘색', '분홍', '노란', '민트', '라벤더']).forEach(([n, c], i) => add(`col${i}`, 'top', `${n} 카라 티`, 120, { outfit: 'tee', top: c, collar: '#fffaf2' }));
[['검은', '빨간'], ['하얀', '파란'], ['회색', '노란'], ['남색', '하얀'], ['베이지', '갈색'], ['초록', '하얀'], ['보라', '분홍'], ['주황', '검은']]
  .forEach(([n, a], i) => add(`st${i}`, 'top', `${n} 오버핏 반팔`, 150, { outfit: 'street', top: C[n], accent: C[a] }));
[['회색', '빨간'], ['검은', '하얀'], ['하늘색', '하얀'], ['분홍', '하얀'], ['노란', '검은'], ['초록', '노란'], ['남색', '주황'], ['라벤더', '하얀']]
  .forEach(([n, a], i) => add(`hd${i}`, 'top', `${n} 로고 후드티`, 200, { outfit: 'hoodie', top: C[n], accent: C[a] }));
[['남색', '하얀'], ['빨간', '하얀'], ['검은', '노란'], ['초록', '하얀'], ['보라', '하얀'], ['하늘색', '남색']]
  .forEach(([n, a], i) => add(`tr${i}`, 'top', `${n} 트랙 집업`, 180, { outfit: 'track', top: C[n], accent: C[a] }));
[['노란', '하얀'], ['분홍', '하얀'], ['하늘색', '하얀'], ['검은', '회색'], ['연두', '하얀'], ['겨자색', '갈색']]
  .forEach(([n, a], i) => add(`ly${i}`, 'top', `${n} 레이어드 긴팔`, 170, { outfit: 'layered', top: C[n], accent: C[a] }));
// 하의: 반바지 · 치마 · 긴바지 × 색
for (const [kind, label, price] of [['shorts', '반바지', 80], ['skirt', '치마', 110], ['pants', '긴바지', 120]]) {
  pick(['남색', '검은', '베이지', '하얀', '갈색', '분홍', '하늘색', '초록']).forEach(([n, c], i) => add(`${kind}${i}`, 'bottom', `${n} ${label}`, price, { bottom: kind, bottomColor: c, bottomSet: true }));
}
// 신발: 운동화 · 앵클 부츠 · 장화 · 메리제인 구두 · 샌들 (모양은 client/src/villager/villager.js SHOE_STYLES)
pick(['빨간', '노란', '초록', '하늘색', '파란', '보라', '분홍', '하얀', '검은', '갈색']).forEach(([n, c], i) => add(`sh${i}`, 'shoes', `${n} 운동화`, 90, { shoes: c, shoeStyle: 'sneaker' }));
pick(['갈색', '검은', '베이지', '회색']).forEach(([n, c], i) => add(`bt${i}`, 'shoes', `${n} 앵클 부츠`, 150, { shoes: c, shoeStyle: 'boots' }));
pick(['노란', '빨간', '초록', '하늘색', '분홍']).forEach(([n, c], i) => add(`rb${i}`, 'shoes', `${n} 장화`, 130, { shoes: c, shoeStyle: 'rain' }));
pick(['검은', '빨간', '분홍', '하얀', '남색']).forEach(([n, c], i) => add(`mj${i}`, 'shoes', `${n} 메리제인 구두`, 140, { shoes: c, shoeStyle: 'maryjane' }));
pick(['갈색', '하늘색', '분홍', '하얀']).forEach(([n, c], i) => add(`sd${i}`, 'shoes', `${n} 샌들`, 100, { shoes: c, shoeStyle: 'sandals' }));
// 모자
pick(['빨간', '노란', '초록', '남색', '분홍', '회색']).forEach(([n, c], i) => add(`bn${i}`, 'hat', `${n} 니트 비니`, 120, { hat: 'beanie', hatColor: c }));
pick(['검은', '하얀', '파란', '빨간', '베이지', '라벤더']).forEach(([n, c], i) => add(`cp${i}`, 'hat', `${n} 볼캡`, 130, { hat: 'cap', hatColor: c }));
// 허리에 묶는 체크 셔츠 (세 가지 색 체크)
[['노랑 체크', ['#e7b74a', '#b9502f', '#3a2a22']], ['빨강 체크', ['#e2574c', '#2b2b33', '#f7f4ec']], ['파랑 체크', ['#3d6fc4', '#f7f4ec', '#2f3f6b']], ['초록 체크', ['#4f9a5a', '#2b2b33', '#f2d04b']]]
  .forEach(([n, p], i) => add(`pl${i}`, 'waist', `${n} 허리 셔츠`, 160, { plaid: p }));
// 소품
add('gl0', 'glasses', '동그란 안경', 150, { glasses: true });
add('bp0', 'backpack', '책가방', 200, { backpack: true });
add('cr0', 'crown', '반짝 왕관', 800, { crown: true });
// 눈사람 굿즈 옷 (shared/snow.js): 가게에서 팔지 않고 눈사람을 만들면 받는다. 가슴에 눈사람 그림 (print)
const gift = (id, slot, name, look) => list.push({ id, slot, name, price: 0, look, gift: true });
gift('snowtee', 'top', '눈사람 티', { outfit: 'tee', top: C['하늘색'], print: 'snowman' });
gift('snowhood', 'top', '눈사람 후드티', { outfit: 'hoodie', top: C['남색'], accent: C['하얀'], print: 'snowman' });
gift('snowst', 'top', '눈사람 오버핏 반팔', { outfit: 'street', top: C['빨간'], accent: C['하얀'], print: 'snowman' });

export const CLOTHES = list;
export const CLOTH_BY_ID = Object.fromEntries(list.map((c) => [c.id, c]));

// 진열은 하루마다 바뀐다 (한국 시각 자정). 테스트 서버는 10분마다 (시험하기 쉽게)
export const STOCK_N = 10;
export const clothesDay = (now = Date.now(), test = false) => (test ? Math.floor(now / 600000) : Math.floor((now + 9 * 3600000) / 86400000));
// 그날 진열된 옷 id 10개: 윗옷 4 · 하의 2 · 신발 1 · 모자 1 · 나머지 아무거나 2 (날마다 같은 값이 나오게 날짜로 섞는다)
export function clothesStock(day) {
  let s = (day * 2654435761) >>> 0;
  const rand = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [];
  const take = (slots, n) => {
    const pool = CLOTHES.filter((c) => !c.gift && slots.includes(c.slot) && !out.includes(c.id));
    for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0].id);
  };
  take(['top'], 4); take(['bottom'], 2); take(['shoes'], 1); take(['hat'], 1);
  take(Object.keys(SLOTS), STOCK_N - out.length);
  return out;
}

// 옷을 입은 look (객체): 그 자리의 값을 지우고 옷의 값으로. item 이 없으면 벗기 (기본 모습)
export function wearLook(look, slot, item) {
  const out = { ...look };
  for (const k of SLOTS[slot]?.keys ?? []) delete out[k];
  if (item) Object.assign(out, item.look);
  else if (slot === 'waist') out.plaid = null; // 남자 기본 모습은 허리 셔츠를 매고 있어서, 벗으면 '없음'으로 적어 둔다
  return out;
}
// 지금 그 자리에 입은 옷 id (가진 옷 가운데 look 과 같은 것, 없으면 null)
export function wornId(look, slot, own) {
  return own.find((id) => { const c = CLOTH_BY_ID[id]; return c?.slot === slot && Object.entries(c.look).every(([k, v]) => JSON.stringify(look[k]) === JSON.stringify(v)); }) ?? null;
}
// 원래 옷: 옷을 처음 사서 입을 때 그 자리에 입고 있던(산 옷이 아닌) 모습을 옷장에 남겨 둔다 → 옷장에서 다시 입을 수 있다
// 저장·상태는 JSON 글자 { 자리: { look 값 } } (그 자리의 look 값만)
export const ORIG = 'orig'; // 옷장에서 원래 옷을 입을 때 보내는 옷 id
export function origList(text) {
  let o;
  try { o = JSON.parse(text || '{}'); } catch { return {}; }
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [slot, v] of Object.entries(o)) {
    if (!SLOTS[slot] || !v || typeof v !== 'object') continue;
    out[slot] = Object.fromEntries(Object.entries(v).filter(([k]) => SLOTS[slot].keys.includes(k)));
  }
  return out;
}
// 그 자리의 look 값만 (없는 값은 빼고, 허리 셔츠 '없음'(null)은 그대로)
export const slotLook = (look, slot) => Object.fromEntries((SLOTS[slot]?.keys ?? []).filter((k) => k in look).map((k) => [k, look[k]]));
// 지금 그 자리에 원래 옷을 입고 있는지
export const wearingOrig = (look, slot, orig) => !!orig[slot] && JSON.stringify(slotLook(look, slot)) === JSON.stringify(slotLook(wearLook(look, slot, { look: orig[slot] }), slot));
// 가진 옷 목록 (저장·상태의 쉼표 글자 → 아는 id 만)
export const clothList = (text) => [...new Set(String(text ?? '').split(',').filter((id) => CLOTH_BY_ID[id]))];
