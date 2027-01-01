// 속성 룬 (가방에 드는 물건): 마법탑에서 무기에 그 속성을 부여한다 (shared/magic.js). 이름·값만 여기 둔다 (shared/shop.js 도 쓰므로 다른 것을 끌어오지 않게 따로)
// color: 룬에 새긴 빛 색 · gem: 상징·수정 색 (없으면 하양. 빛 룬은 전기 룬과 헷갈리지 않게 크림색 판에 금빛 해) · from: 어디서 나오나 (가방 설명)
export const RUNES = [
  { id: 'rune_neutral', el: 'neutral', name: '노말 룬', color: 0xa8948a, from: '노말 몬스터 · 벌목 · 채광' },
  { id: 'rune_fire', el: 'fire', name: '불 룬', color: 0xe2572f, from: '불 몬스터 · 벌목 · 채광' },
  { id: 'rune_water', el: 'water', name: '물 룬', color: 0x2478e0, from: '물 몬스터 · 낚시 · 꽃 꺾기' },
  { id: 'rune_grass', el: 'grass', name: '풀 룬', color: 0x66a81a, from: '풀 몬스터 · 벌목 · 꽃 꺾기 · 곤충' },
  { id: 'rune_ground', el: 'ground', name: '땅 룬', color: 0xa05f2a, from: '땅 몬스터 · 채광 · 화석' },
  { id: 'rune_electric', el: 'electric', name: '전기 룬', color: 0xe0b414, from: '전기 몬스터 · 곤충' },
  { id: 'rune_ice', el: 'ice', name: '얼음 룬', color: 0x27b5c4, from: '던전 상자 · 낚시' },
  { id: 'rune_dark', el: 'dark', name: '어둠 룬', color: 0xb01c56, from: '어둠 몬스터 · 던전 상자' },
  { id: 'rune_light', el: 'light', name: '빛 룬', color: 0xfff1b8, gem: 0xf59a1c, from: '빛 몬스터 · 던전 상자' },
  { id: 'rune_dragon', el: 'dragon', name: '용 룬', color: 0xa34fd6, from: '용 몬스터 · 던전 상자 · 화석' },
];
export const RUNE_BY_ID = Object.fromEntries(RUNES.map((r) => [r.id, r]));
export const RUNE_BY_EL = Object.fromEntries(RUNES.map((r) => [r.el, r]));
export const RUNE_PRICE = 500; // 상점에 파는 값 ('모두 팔기'에는 안 든다)
