// 놀이터 · 햄버거 가게 (서버): 혼자 하는 놀이라 판은 화면(client/src/burger.js)이 돌리고, 서버는 시작 시각만 적어 두었다가 끝날 때 코인을 준다 (규칙은 shared/burger.js)
// 화면에서 받는 것: 'burgerStart' · 'burgerEnd' { score, served } → 'burgerPrize' 받은 코인 (점수가 말이 안 되면 0)
import { MONEY_MAX } from '../shared/shop.js';
import { BURGER_TIME, burgerPrize, burgerScoreOk } from '../shared/burger.js';

export function setupBurger(room) {
  const startAt = new Map(); // sid → 판 시작 시각 (ms)
  room.onMessage('burgerStart', (client) => startAt.set(client.sessionId, Date.now()));
  room.onMessage('burgerEnd', (client, msg) => {
    const t0 = startAt.get(client.sessionId);
    startAt.delete(client.sessionId);
    const p = room.state.players.get(client.sessionId);
    if (!p || t0 == null) return;
    const sec = (Date.now() - t0) / 1000;
    const { score, served } = msg ?? {};
    // 한 판을 끝까지 했고 (시계가 조금 어긋나도 되게 3초 봐줌), 점수가 판 시간·손님 수로 나올 수 있는 만큼일 때만
    const coin = sec >= BURGER_TIME - 3 && burgerScoreOk(score, served, Math.min(sec, BURGER_TIME + 5)) ? burgerPrize(score) : 0;
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + coin);
    client.send('burgerPrize', coin);
  });
  return { gone: (sid) => startAt.delete(sid) };
}
