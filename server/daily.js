// 일일 퀘스트 (서버): 학생마다 하루 3개 (shared/daily.js). 상태는 Player 가 아니라 room.who 의 dq 에 두고 저장한다 (집 퀘스트 hq 처럼)
// 화면과 주고받는 것:
//   학생 → 서버  daily: 오늘 퀘스트 달라 · dailyClaim: 다 한 퀘스트 번호 (보상 받기) · dailySeen: 오늘의 퀘스트 팝업을 봤다
//   서버 → 학생  daily: dq (한 만큼이 바뀔 때마다) · dailyGot: [번호, xp, C, 재료 id, 개수] · dailyNo: 못 받은 까닭
import { stBump } from '../shared/title.js';
import { rollDaily, dailyDay, fitDaily } from '../shared/daily.js';
import { levelOf, pacedXp, monsterStats, MONSTERS, mainChDone, TUT_STEPS } from '../shared/world.js';
import { MONEY_MAX, ownList, bagRoom, fullText, itemName } from '../shared/shop.js';
import { checkQuest } from './shop.js';

// 오늘 것이 아니면 새로 뽑는다 (지금 레벨·가진 도구·메인 퀘스트 진행도로) · 오늘 것이면 그사이 오른 레벨·끝낸 장에 맞춘다 (덜 한 것만, fitDaily)
export function dailyOf(who, p) {
  const lv = levelOf(p.xp).lv;
  const ch = mainChDone(p.mq ?? 0);
  if (who.dq?.d !== dailyDay()) who.dq = rollDaily(lv, ownList(p.own), Math.random, dailyDay(), ch);
  else fitDaily(who.dq, lv, ch);
  return who.dq;
}

// 일일 퀘스트는 튜토리얼을 다 마친 캐릭터에게만 (그 전에는 세지도 보내지도 않는다)
export const dailyOpen = (p) => (p?.tut ?? 0) >= TUT_STEPS;

export function setupDaily(room) {
  const send = (sid) => {
    const who = room.who?.get(sid);
    const p = room.state.players.get(sid);
    if (who && p && dailyOpen(p)) room.clients.find((c) => c.sessionId === sid)?.send('daily', dailyOf(who, p));
  };
  // 한 일을 센다 (index.js · bugs.js · dungeon.js 에서). mon 이면 arg = [몬스터 종류, 레벨, 몬스터 id]
  //   필드보스(id b0~b3: 철필통대장 · 숲 둘 · 늪)면 '필드보스 사냥'(boss)도 함께 센다 · 던전 보스를 쓰러뜨리면 dungeon.js 가 dg 를 센다
  room.daily = (sid, kind, n = 1, arg) => {
    const who = room.who?.get(sid);
    const p = room.state.players.get(sid);
    if (!who || !p || !(n > 0) || !dailyOpen(p)) return;
    let monLv = 0;
    if (kind === 'mon') {
      if (!Object.hasOwn(MONSTERS, arg?.[0])) return;
      monLv = monsterStats(arg[0], arg[1]).lv;
      room.mercKill?.(sid, arg[0], arg[2], monLv); // 용병 의뢰 (server/mercs.js)
      room.taleKill?.(sid, arg[0], arg[2]); // 고양이 이야기 (server/tales.js)
      if (/^b\d+$/.test(arg[2] ?? '')) room.daily(sid, 'boss', n);
    } else { room.mercAct?.(sid, kind, n); room.taleAct?.(sid, kind, n); }
    let changed = false;
    for (const q of dailyOf(who, p).q) {
      if (q.k !== kind || q.h >= q.n || (kind === 'mon' && monLv < q.lo)) continue;
      q.h = Math.min(q.n, q.h + n);
      changed = true;
    }
    if (changed) send(sid);
  };
  room.onMessage('daily', (client) => send(client.sessionId));
  room.onMessage('dailySeen', (client) => {
    const who = room.who?.get(client.sessionId);
    const p = room.state.players.get(client.sessionId);
    if (who && p && dailyOpen(p)) dailyOf(who, p).s = 1;
  });
  room.onMessage('dailyClaim', (client, i) => {
    const who = room.who?.get(client.sessionId);
    const p = room.state.players.get(client.sessionId);
    if (!who || !p || !dailyOpen(p)) return;
    const q = dailyOf(who, p).q[Number(i)];
    if (!q || q.ok || q.h < q.n) return;
    if (bagRoom(p.bag, q.it, p.bl) < q.m) { client.send('dailyNo', fullText(p.bag, q.it, itemName(q.it))); return; }
    q.ok = 1;
    stBump(p, 'daily'); // 칭호 기록
    const xp = pacedXp(q.xp, p); // 레벨이 메인 퀘스트보다 앞서면 덜 (화면도 같은 셈으로 보여 준다)
    p.xp += xp;
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + q.c);
    p.bag.set(q.it, (p.bag.get(q.it) ?? 0) + q.m);
    checkQuest(p); // 레벨이 올라 스킬 퀘스트가 끝날 수도 있다
    client.send('dailyGot', [Number(i), xp, q.c, q.it, q.m]);
    send(client.sessionId);
  });
}
