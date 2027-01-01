// 고양이 이야기 (서버): 상태는 room.who 의 tl 에 두고 저장한다 (shared/tales.js)
//   학생 → 서버  tale: 내 이야기 달라 · taleMeet: 이야기 id (찾아간 고양이 곁에서 말을 걸었다) · taleTalk: 이야기 id (고양이 곁에서 부탁을 받거나 다 했다고 알림) · taleGo: 이야기 id (가 볼 곳에 왔다)
//   서버 → 학생  tale: tl · taleGot: [이야기 id, 경험치, 돈]
import { TALE_BY_ID, taleOf, taleSay, taleCount, taleKill, taleAct, taleGo, taleMeets, taleXp, taleCoins, cleanTales } from '../shared/tales.js';
import { CATS } from '../shared/cats.js';
import { levelOf, mainChDone, fromCm } from '../shared/world.js';
import { MONEY_MAX } from '../shared/shop.js';
import { dailyOpen } from './daily.js';
import { checkQuest, handOver, TALK_REACH } from './shop.js';

export function setupTales(room) {
  const of = (sid) => {
    const who = room.who?.get(sid), p = room.state.players.get(sid);
    if (!who || !p || !dailyOpen(p)) return null; // 튜토리얼을 마친 학생만
    who.tl ??= cleanTales(null);
    return { p, tl: who.tl, say: (t) => taleSay(who.tl, t, { lv: levelOf(p.xp).lv, ch: mainChDone(p.mq ?? 0), bag: p.bag }) };
  };
  const send = (sid, tl) => room.clients.find((c) => c.sessionId === sid)?.send('tale', tl);
  const count = (sid, n, hit) => { const me = of(sid); if (me && taleCount(me.tl, n, hit)) send(sid, me.tl); };
  room.taleKill = (sid, kind, id) => count(sid, 1, taleKill(kind, id)); // id: 몬스터 이름 (사냥터를 가린다)
  room.taleAct = (sid, act, n) => { const p = room.state.players.get(sid); if (p) count(sid, n, taleAct(act, fromCm(p.x), fromCm(p.z))); };
  // 그 고양이(번호)가 이 학생과 이야기할 차례인가 (cats.js: 자는 고양이 깨우기)
  room.taleWaits = (sid, i) => { const me = of(sid); return !!me && (['take', 'done'].includes(me.say(taleOf(me.tl, CATS[i].coat))) || taleMeets(me.tl, CATS[i].coat).length > 0); };

  // 튜토리얼 전에도 답한다: 화면은 들어올 때 한 번만 묻는다 (튜토리얼을 마치는 순간 부탁이 보이게)
  room.onMessage('tale', (client) => { const who = room.who?.get(client.sessionId); if (who) send(client.sessionId, who.tl ??= cleanTales(null)); });
  room.onMessage('taleGo', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (p && typeof id === 'string') count(client.sessionId, 1, taleGo(id, fromCm(p.x), fromCm(p.z)));
  });
  // 다른 고양이를 찾아가 말 걸기 (meet 단계): 그 고양이 곁이어야 넘어간다
  room.onMessage('taleMeet', (client, id) => {
    const me = of(client.sessionId), t = typeof id === 'string' && Object.hasOwn(TALE_BY_ID, id) ? TALE_BY_ID[id] : null;
    const q = me && t ? me.tl.q[id] : null, st = q ? t.steps[q[0]] : null;
    if (!st?.meet) return;
    const at = room.cats?.pos[CATS.findIndex((c) => c.coat === st.meet)];
    if (!at || Math.hypot(fromCm(me.p.x) - at.x, fromCm(me.p.z) - at.z) > TALK_REACH) return;
    q[0]++; q[1] = 0;
    send(client.sessionId, me.tl);
    room.saveOf?.(client.sessionId);
  });
  room.onMessage('taleTalk', (client, id) => {
    const me = of(client.sessionId), t = typeof id === 'string' && Object.hasOwn(TALE_BY_ID, id) ? TALE_BY_ID[id] : null;
    if (!me || !t) return;
    const { p, tl } = me, at = room.cats?.pos[CATS.findIndex((c) => c.coat === t.cat)];
    if (!at || Math.hypot(fromCm(p.x) - at.x, fromCm(p.z) - at.z) > TALK_REACH) return;
    const say = me.say(t);
    if (say === 'take') tl.q[id] = [0, 0];
    else if (say === 'done') {
      handOver(p, t.steps.at(-1).give);
      delete tl.q[id];
      tl.ok.push(id);
      const xp = taleXp(t), c = taleCoins(t);
      p.xp += xp;
      p.c = Math.min(MONEY_MAX, (p.c ?? 0) + c);
      checkQuest(p); // 레벨이 올라 스킬 퀘스트가 끝날 수도 있다
      client.send('taleGot', [id, xp, c]);
    } else return;
    send(client.sessionId, tl);
    room.saveOf?.(client.sessionId); // 한 번뿐인 보상이라 바로 저장
  });
}
