// 고양이 NPC 목록 (client/src/cat-npcs.js 가 그리고 움직이고, server/cats.js 가 모두에게 전하고 하는 일을 실제로 일으킨다)
// job2: 고양이 레벨이 CAT_JOB2_LV 를 넘으면 들고 사냥하는 2차 무기 (동작은 1차 무기 그대로)
// 털색(animal-head.js CAT_COATS) · 머리 위 이름 · 처음 서 있을 광장 둘레 각도 · 즐겨 하는 일(자주 고른다) · 직업 무기(들판에서만 꺼내 들고 사냥한다)
// · 성격(mood): 말투와 행동(걷는 빠르기·쉬는 시간·수다·화내는 정도 …)이 달라진다 (client/src/cat-npcs.js MOODS)
export const CATS = [
  { coat: 'cheese', name: '치즈', angle: 0.3, likes: ['chop', 'shake'], weapon: 'club', job2: 'greatSword', mood: 'lively' }, // 전사
  { coat: 'gray', name: '고등어', angle: 1.55, likes: ['fish', 'fish'], weapon: 'bow', job2: 'longBow', mood: 'lazy' }, // 궁수 · 고등어는 역시 낚시
  { coat: 'siamese', name: '샴', angle: 2.8, likes: ['gather', 'bug'], weapon: 'staff', job2: 'flameStaff', mood: 'prim' }, // 마법사
  { coat: 'russian', name: '러블', angle: 4.05, likes: ['mine', 'hunt'], weapon: 'woodSword', job2: 'knightSword', mood: 'shy' }, // 전사
  { coat: 'black', name: '턱시도', angle: 5.3, likes: ['bug', 'hunt'], weapon: 'dagger', job2: 'windDagger', mood: 'prank' }, // 도적
  // 처음 자리는 앞 다섯 마리 사이사이
  { coat: 'ragdoll', name: '랙돌', angle: 0.925, likes: ['water', 'gather'], weapon: 'staff', job2: 'stormBand', mood: 'kind' }, // 마법사 · 순한 랙돌은 꽃 가꾸기
  { coat: 'british', name: '브숏', angle: 2.175, likes: ['shake', 'mine'], weapon: 'club', job2: 'greatSword', mood: 'foodie' }, // 전사 · 통통한 힘
  { coat: 'american', name: '아숏', angle: 3.425, likes: ['chop', 'bug'], weapon: 'woodSword', job2: 'twinSword', mood: 'diligent' }, // 전사 · 부지런한 일꾼
  { coat: 'abyssinian', name: '아비', angle: 4.675, likes: ['bug', 'hunt'], weapon: 'bow', job2: 'huntBow', mood: 'brave' }, // 궁수 · 날쌘 사냥꾼
  { coat: 'norwegian', name: '노르', angle: 5.925, likes: ['fish', 'chop'], weapon: 'dagger', job2: 'woodKnife', mood: 'chatty' }, // 도적 · 숲 고양이는 물가·나무
];

// 사냥·채집 세기: 학생 몫을 거의 빼앗지 않게 가끔만 (2026-12-07)
// netOdds: 잠자리채로 곤충을 잡을 확률 (못 잡으면 놀라 날아감)
export const CAT_HUNT = { netOdds: 0.35 };
// 고양이 능력치는 마을회관 레벨에 비례 (2026-12-15): 회관 Lv1 → 고양이 Lv4 … Lv10 → Lv40
// 제 레벨까지의 들판 몬스터만 사냥하고, 한 대 피해도 레벨에 비례 (회관 전에도 Lv1 · 피해 6 은 지킴)
export const catLevel = (hall) => Math.max(1, (hall | 0) * 4);
export const catDmg = (lv) => Math.max(6, lv * 2);
export const CAT_JOB2_LV = 30; // 이 레벨을 넘으면 2차 전직 (회관 Lv8 부터)
export const catWeapon = (def, lv) => (lv > CAT_JOB2_LV && def.job2) || def.weapon;
