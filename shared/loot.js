// 몬스터 부산물: 몬스터를 쓰러뜨리면 그 종류만의 부산물이 떨어진다 (싸움에 함께한 학생마다 따로 굴림).
// 부산물은 팔지 않고, 작업장의 작업대에서 도구·무기를 만들거나(shared/shop.js RECIPES) 마을 건물을 지을 때(shared/ages.js) 쓴다
// color: 그 몬스터 몸의 대표 색 (client/src/monsters/* 의 색과 같게)
// mat: 건축·제작 재료 묶음 이름 (깃털 세 가지는 '깃털' 하나로 묶인다)
export const LOOT = [
  { id: 'loot_fluff', mon: 'nalgae', name: '날개콩 솜털', mat: 'fluff', icon: '☁️', color: 0xffe07a, use: '잠자리채 그물 · 상점 천막' },
  { id: 'loot_pigeon', mon: 'gugu', name: '구구 깃털', mat: 'feather', icon: '🪶', color: 0xa5acb9, use: '활 깃 · 마을회관 장식' },
  { id: 'loot_sparrow', mon: 'jjaek', name: '짹짹이 깃털', mat: 'feather', icon: '🪶', color: 0x9b6a42, use: '활 깃 · 마을회관 장식' },
  { id: 'loot_magpie', mon: 'kkakkak', name: '까치 깃털', mat: 'feather', icon: '🪶', color: 0x2a4a8a, use: '활 깃 · 마을회관 장식' },
  { id: 'loot_lead', mon: 'mongdang', name: '연필심 조각', mat: 'lead', icon: '✏️', color: 0x4a4a52, use: '나무 단검 날 · 마을 게시판' },
  { id: 'loot_spring', mon: 'ttok', name: '볼펜 용수철', mat: 'spring', icon: '🌀', color: 0xc9ccd3, use: '낚싯대 릴 · 가구 공방' },
  { id: 'loot_crayon', mon: 'kkreyong', name: '크레파스 가루', mat: 'crayon', icon: '🖍️', color: 0x5b8ff0, use: '나무 지팡이 · 꽃집 칠하기' },
  { id: 'loot_eraser', mon: 'banjjok', name: '지우개 조각', mat: 'eraser', icon: '🧽', color: 0xf6f3ec, use: '목검 손잡이 · 가구 공방' },
  { id: 'loot_whisker', mon: 'haak', name: '고양이 털뭉치', mat: 'whisker', icon: '🐈', color: 0xcfc8c0, use: '활 · 여행 가방 · 흔들의자' }, // id·mat 이름은 맨 처음(수염) 그대로 둔다 (저장된 가방·건축 기록과 맞추려고)
  { id: 'loot_ironcase', mon: 'chul', name: '철필통 조각', mat: 'ironcase', icon: '🔩', color: 0x3d8fe0, boss: true, use: '박물관 첫 전시 · 등대' },
];
export const LOOT_BY_ID = Object.fromEntries(LOOT.map((l) => [l.id, l]));
export const LOOT_OF = Object.fromEntries(LOOT.map((l) => [l.mon, l])); // 몬스터 종류 → 부산물
export const LOOT_CHANCE = 0.2; // 보통 몬스터가 부산물을 떨어뜨릴 확률 (1개)
export const BOSS_LOOT = 3; // 보스는 함께 싸운 학생마다 늘 이만큼

// 몬스터 하나를 쓰러뜨렸을 때 한 학생이 얻는 부산물: [부산물 id, 개수] 또는 null
export function rollLoot(kind, rand = Math.random) {
  const l = LOOT_OF[kind];
  if (!l) return null;
  if (l.boss) return [l.id, BOSS_LOOT];
  return rand() < LOOT_CHANCE ? [l.id, 1] : null;
}
