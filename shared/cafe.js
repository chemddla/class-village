// 카페 (마을 가게 거리 · 꽃집 바로 남쪽): 계산대에서 메뉴를 주문해 테이블·테라스 의자에 앉아 천천히 마시고 먹는다
// 혼자 앉으면 책을 읽고, 같은 테이블에 친구가 앉으면 학생끼리 직접 써서 수다 (보통 채팅과 같은 말풍선) (서버 server/cafe.js · 화면 client/src/cafe.js)
// 자리·테이블은 shared/house.js CAFE_SEATS (안) · shared/world.js CAFE_TERRACE (테라스)

// 메뉴: lv 카페 레벨부터 · price 값 (원) · color 컵·접시 위 색 (화면 모형) · kind 'drink' 컵 / 'dessert' 접시
export const CAFE_MENU = [
  { id: 'cocoa', name: '따뜻한 코코아', kind: 'drink', lv: 1, price: 8, color: 0x8a5a3c, note: '달콤하고 따뜻해요. 후후 불어 마셔요' },
  { id: 'berryMilk', name: '딸기 우유', kind: 'drink', lv: 1, price: 8, color: 0xf6a9bc, note: '분홍빛 딸기 우유' },
  { id: 'cookie', name: '초코칩 쿠키', kind: 'dessert', lv: 1, price: 6, color: 0xd9a35f, note: '바삭바삭 갓 구운 쿠키 두 개' },
  { id: 'lemonade', name: '레모네이드', kind: 'drink', lv: 2, price: 10, color: 0xf7e27a, note: '톡 쏘는 상큼한 레몬 맛' },
  { id: 'muffin', name: '블루베리 머핀', kind: 'dessert', lv: 2, price: 10, color: 0x9a8ad6, note: '블루베리가 콕콕 박힌 머핀' },
  { id: 'smoothie', name: '과일 스무디', kind: 'drink', lv: 3, price: 12, color: 0xff9a6a, note: '복숭아·망고를 갈아 만든 시원한 스무디' },
  { id: 'cheesecake', name: '치즈케이크', kind: 'dessert', lv: 3, price: 14, color: 0xf8e3a6, note: '부드럽고 촉촉한 치즈케이크 한 조각' },
  { id: 'bubbleTea', name: '버블티', kind: 'drink', lv: 4, price: 15, color: 0xd8b48c, note: '쫀득쫀득 타피오카 펄이 쏙쏙' },
  { id: 'waffle', name: '와플', kind: 'dessert', lv: 4, price: 15, color: 0xe8b25a, note: '메이플 시럽을 듬뿍 뿌린 와플' },
  { id: 'parfait', name: '딸기 파르페', kind: 'dessert', lv: 5, price: 20, color: 0xf27a8a, note: '딸기·크림·아이스크림을 층층이' },
];
export const CAFE_BY_ID = Object.fromEntries(CAFE_MENU.map((m) => [m.id, m]));
// 앉아서 다 먹는 데 걸리는 시간 (초): 앉아 있는 동안만 줄어든다 (일어나면 멈추고 다시 앉으면 이어서)
export const CAFE_EAT_TIME = 45;
// 혼자 앉아 읽는 책 (자리에 앉아 '책 읽기'를 누르면 고른 책을 펼친다 · 머리 위 말풍선에 제목)
export const CAFE_BOOKS = ['고양이 마을 이야기', '숲속 몬스터 도감', '맛있는 디저트 백과', '별을 따라간 여행', '바다의 비밀', '용감한 꼬마 기사'];
