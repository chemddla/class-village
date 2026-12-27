// 고양이 용병단 의뢰 (서버): 상태는 room.who 의 mc 에 두고 저장한다 (일일 퀘스트 dq 처럼 · shared/mercs.js)
//   학생 → 서버  merc: 내 의뢰 달라 · mercTake: 용병 번호 (의뢰 받기, 하던 의뢰가 있으면 바꾼다) · mercDone: 용병 번호 (다 했다고 알림)
//               mercSee: 둘러볼 곳에 왔다 · mercHit: [용병 번호, 몬스터 id] 그 몬스터를 맡은 화면에서 용병이 한 대 쳤다
//   서버 → 학생  merc: [서버 시각, mc] · mercGot: [경험치, 돈]
import { MERCS, MERC_LEASH, GROUNDS, mercAt, mercDay, mercWhy, mercQuest, mercCounts, mercActs, mercSees } from '../shared/mercs.js';
import { catDmg } from '../shared/cats.js';
import { levelOf, pacedXp, fromCm, ELEMENTS } from '../shared/world.js';
import { MONEY_MAX, ownList } from '../shared/shop.js';
import { dailyOpen } from './daily.js';
import { checkQuest } from './shop.js';

const TALK = 4.5; // 이만큼(m) 안에서 이야기 (server/shop.js questTalk 과 같게)
const HIT_GAP = 1500; // 한 용병이 치는 사이 최소 간격 (ms)
const ELEM_IDS = Object.keys(ELEMENTS); // monHit 의 속성 번호 (main.js 와 같은 차례)
const BUSY = 8000; // 학생이 이만큼(ms) 안에 때린 몬스터는 용병이 건드리지 않는다 (학생 경험치를 빼앗지 않게)

export function setupMercs(room) {
  const of = (client) => {
    const who = room.who?.get(client.sessionId), p = room.state.players.get(client.sessionId);
    if (!who || !p || !dailyOpen(p)) return null; // 튜토리얼을 마친 학생만
    who.mc = mercDay(who.mc);
    return { who, p, mc: who.mc };
  };
  const send = (client, mc) => client.send('merc', [Date.now(), mc]);
  const near = (p, i) => {
    if (!Number.isInteger(i) || !MERCS[i]) return false;
    // 이야기하는 사이 사무소나 다른 사냥터로 옮길 시각이 되면 화면은 말이 끝날 때까지 붙잡아 둔다: 조금 전 자리도 친다
    return [0, 60000, 180000].some((ago) => { const at = mercAt(i, Date.now() - ago); return Math.hypot(fromCm(p.x) - at.x, fromCm(p.z) - at.z) <= TALK + MERC_LEASH; });
  };

  // 맡은 의뢰를 센다: ok(의뢰, 학생) 이면 n 만큼 (server/daily.js 가 부른다)
  const count = (sid, n, ok) => {
    const client = room.clients.find((c) => c.sessionId === sid);
    const me = client && of(client), q = me?.mc.q;
    if (!q || q.h >= q.n || !ok(q, me.p)) return;
    q.h = Math.min(q.n, q.h + n);
    send(client, me.mc);
  };
  room.mercKill = (sid, kind, id) => count(sid, 1, (q) => mercCounts(q, kind, id));
  room.mercAct = (sid, act, n) => count(sid, n, (q, p) => mercActs(q, act, fromCm(p.x), fromCm(p.z))); // 생활 의뢰: 선 자리가 그 사냥터여야 한다
  room.onMessage('mercSee', (client) => count(client.sessionId, 1, (q, p) => mercSees(q, fromCm(p.x), fromCm(p.z)))); // 자리는 서버가 다시 잰다
  room.onMessage('merc', (client) => {
    const me = of(client);
    client.send('merc', [Date.now(), me?.mc ?? null]); // 튜토리얼 전에도 시각은 준다 (용병 자리)
  });
  room.onMessage('mercTake', (client, i) => {
    const me = of(client);
    if (!me || !near(me.p, i)) return;
    const lv = levelOf(me.p.xp).lv;
    if (!mercWhy(me.mc, i, lv, ownList(me.p.own))) me.mc.q = mercQuest(i, lv, Date.now());
    send(client, me.mc);
  });
  room.onMessage('mercDone', (client, i) => {
    const me = of(client), q = me?.mc.q;
    if (!q || q.h < q.n || !near(me.p, i)) return;
    me.mc.q = null;
    me.mc.ok.push(q.m);
    const xp = pacedXp(q.xp, me.p);
    me.p.xp += xp;
    me.p.c = Math.min(MONEY_MAX, (me.p.c ?? 0) + q.c);
    checkQuest(me.p); // 레벨이 올라 스킬 퀘스트가 끝날 수도 있다
    client.send('mercGot', [xp, q.c]);
    send(client, me.mc);
  });

  const hitAt = MERCS.map(() => 0);
  room.onMessage('mercHit', (client, m) => {
    const [i, id] = Array.isArray(m) ? m : [];
    const now = Date.now();
    if (!Number.isInteger(i) || !MERCS[i] || typeof id !== 'string' || now - hitAt[i] < HIT_GAP) return;
    const at = mercAt(i, now);
    if (!GROUNDS[at.g]?.id.test(id) || room.monOwner?.get(id)?.sid !== client.sessionId) return;
    if (now - (room.monFight?.get(id)?.at ?? 0) < BUSY) return;
    hitAt[i] = now;
    room.broadcast('monHit', ['', id, Math.round(at.x * 100), Math.round(at.z * 100), catDmg(MERCS[i].lv) * 10, 1, 0, 0, ELEM_IDS.indexOf(MERCS[i].el)]); // 고양이 사냥(server/cats.js)처럼: 경험치·부산물은 없다 · 속성은 숫자 색만 (화염술사는 불)
  });
}
