// 놀이터 · 햄버거 가게 (서버): 혼자 하는 놀이라 판은 화면(client/src/burger.js)이 돌리고, 서버는 시작 시각만 적어 두었다가 끝날 때 코인을 준다 (규칙은 shared/burger.js)
// 화면에서 받는 것: 'burgerStart' 레벨 · 'burgerEnd' { score, served } → 'burgerPrize' 받은 코인 (점수가 말이 안 되면 0)
import { stBump } from '../shared/title.js';
import { MONEY_MAX } from '../shared/shop.js';
import { BURGER_TIME, BURGER_PRIZE_MAX, burgerPrize, burgerScoreOk, levelNo } from '../shared/burger.js';

export function setupBurger(room) {
  const startAt = new Map(); // sid → 판 { t: 시작 시각 (ms), lv: 레벨 }
  room.onMessage('burgerStart', (client, lv) => startAt.set(client.sessionId, { t: Date.now(), lv: levelNo(lv) }));
  room.onMessage('burgerEnd', (client, msg) => {
    const st = startAt.get(client.sessionId);
    startAt.delete(client.sessionId);
    const p = room.state.players.get(client.sessionId);
    if (!p || !st) return;
    const sec = (Date.now() - st.t) / 1000;
    const { score, served } = msg ?? {};
    // 한 판을 끝까지 했고 (시계가 조금 어긋나도 되게 3초 봐줌), 점수가 판 시간·손님 수로 나올 수 있는 만큼일 때만
    const coin = sec >= BURGER_TIME - 3 && burgerScoreOk(score, served, Math.min(sec, BURGER_TIME + 5)) ? burgerPrize(score, st.lv) : 0;
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + coin);
    if (st.lv >= 5 && coin >= BURGER_PRIZE_MAX[4]) stBump(p, 'burgerTop'); // 칭호 기록: 5단계에서 코인을 가장 많이 받은 판
    client.send('burgerPrize', coin);
  });
  return { gone: (sid) => startAt.delete(sid) };
}
