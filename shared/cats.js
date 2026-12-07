// 고양이 NPC 목록 (client/src/cat-npcs.js 가 그리고 움직이고, server/cats.js 가 모두에게 전하고 하는 일을 실제로 일으킨다)
// 털색(animal-head.js CAT_COATS) · 머리 위 이름 · 처음 서 있을 광장 둘레 각도 · 즐겨 하는 일(자주 고른다) · 직업 무기(평소에 들고 다니고 들판에서 사냥할 때 쓴다)
export const CATS = [
  { coat: 'cheese', name: '치즈', angle: 0.3, likes: ['chop', 'shake'], weapon: 'club' }, // 전사
  { coat: 'gray', name: '고등어', angle: 1.55, likes: ['fish', 'fish'], weapon: 'bow' }, // 궁수 · 고등어는 역시 낚시
  { coat: 'siamese', name: '샴', angle: 2.8, likes: ['gather', 'bug'], weapon: 'staff' }, // 마법사
  { coat: 'russian', name: '러블', angle: 4.05, likes: ['mine', 'hunt'], weapon: 'woodSword' }, // 전사
  { coat: 'black', name: '턱시도', angle: 5.3, likes: ['bug', 'hunt'], weapon: 'dagger' }, // 도적
];

// 사냥·채집 세기: 학생 몫을 거의 빼앗지 않게 가끔만 (2026-12-07)
// maxLv: 이 레벨까지의 들판 몬스터만 사냥 · dmg: 한 대 피해 · netOdds: 잠자리채로 곤충을 잡을 확률 (못 잡으면 놀라 날아감)
export const CAT_HUNT = { maxLv: 3, dmg: 6, netOdds: 0.35 };
