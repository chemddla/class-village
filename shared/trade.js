// 친구와 아이템 교환 (규칙): 화면(client/src/trade.js)과 서버(server/trade.js)가 같이 읽는다
// 가방에 든 물건(과일·물고기·재료·가구·물약 등)과 돈만 주고받는다.
// 고유 물건(무기·생활 도구·방어구·옷·텐트 키트·화살·볼트)은 가방(bag)이 아니라 캐릭터에 따로 붙어 있어서 교환할 수 없다

export const TRADE_REACH = 5; // 이만큼(m) 안의 친구에게만 거래를 신청할 수 있다
export const TRADE_KEEP = 20; // 거래 중에 둘이 이만큼(m) 넘게 떨어지면 거래를 그만둔다
export const TRADE_ASK_TIME = 20; // 신청에 이만큼(초) 안에 답하지 않으면 없던 일로
export const TRADE_SLOTS = 12; // 한 사람이 올릴 수 있는 물건 종류 수 (거래 창 칸 수)
export const TRADE_SAY_MAX = 60; // 거래 창 대화 한 줄 글자 수

// 이 물건 열쇠를 교환에 올릴 수 없는 까닭 (올릴 수 있으면 ''). 가방에 실제로 들었는지는 서버가 본다
export const cannotTrade = (id) => (typeof id !== 'string' || !id || id.length > 40 ? '교환할 수 없는 물건이에요' : '');
