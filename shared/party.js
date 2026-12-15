// 파티: 마을·들판 어디서나 친구들과 무리를 지어 함께 다니고 사냥한다 (서버 server/party.js · 화면 client/src/party.js)
// - 메뉴 → 파티 → 파티 생성: 만든 사람이 파티장
// - 파티장이 파티가 없는 친구에게 다가가 P: 초대 → 받은 친구 화면 오른쪽에 수락·거절 창
// - 같은 파티면 멀리 떨어져 있어도(같은 맵이면) 작은 지도에 서로의 자리가 보인다
// - 탈퇴는 누구나, 해체·추방은 파티장만. 파티장이 탈퇴하면 남은 친구 중 가장 먼저 들어온 친구가 파티장이 된다
export const PARTY_MAX = 4; // 한 파티에 들어갈 수 있는 사람 수 (파티장 포함)
export const PARTY_INVITE_REACH = 4; // 이만큼(m) 안의 친구에게만 P 로 초대할 수 있다
export const PARTY_ASK_TIME = 30; // 초대에 이만큼(초) 안에 답하지 않으면 없던 일로
export const PARTY_POS_EVERY = 500; // 파티원 자리를 이만큼(ms)마다 알려 준다 (작은 지도용)

// 파티 사냥 보너스: 몬스터를 쓰러뜨릴 때 둘레 PARTY_NEAR m 안(같은 맵)에 같은 파티 친구가 한 명이라도 있으면
// (나까지 2명 이상) 경험치 +PARTY_XP (친구 수와 상관없이 한 번만), 부산물이 떨어질 확률은 둘레 친구 한 명마다 +PARTY_LOOT (4명이면 ×1.9)
export const PARTY_NEAR = 30;
export const PARTY_XP = 0.1;
export const PARTY_LOOT = 0.3;
// 파티 경험치 나누기: 둘레의 파티 친구가 몬스터를 쓰러뜨리면, 직접 때리지 않았어도 그 몬스터 경험치의 이만큼을 받는다
export const PARTY_SHARE = 0.3;

// mates: 둘레에 있는 같은 파티 친구 수 (나 빼고) → { xp: 경험치 배수, loot: 부산물 확률 배수 }
export function partyBonus(mates) {
  const on = (mates | 0) > 0 ? 1 : 0;
  return { xp: 1 + PARTY_XP * on, loot: 1 + PARTY_LOOT * Math.max(0, mates | 0) };
}
