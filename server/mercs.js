// 고양이 용병단 의뢰 (서버): 상태는 room.who 의 mc 에 두고 저장한다 (일일 퀘스트 dq 처럼 · shared/mercs.js)
//   학생 → 서버  merc: 내 의뢰 달라 · mercTake: 용병 번호 (의뢰 받기, 하던 의뢰가 있으면 바꾼다) · mercDone: 용병 번호 (다 했다고 알림)
//               mercSee: 둘러볼 곳에 왔다 · mercHit: [용병 번호, 몬스터 id] 그 몬스터를 맡은 화면에서 용병이 한 대 쳤다
//               (직업 스킬이면 [용병 번호, 몬스터 id, 몇 번째 스킬(mercSkillNo), 그 스킬의 몇 번째 피해])
//   서버 → 학생  merc: [서버 시각, mc] · mercGot: [경험치, 돈] · mercCare: [용병 번호, 받는 학생 sid 들] 달래의 회복·노을의 가락 (모두에게)
import { MERCS, MERC_LEASH, GROUNDS, mercAt, mercDay, mercWhy, mercQuest, mercCounts, mercActs, mercSees, MERC_SKILLS, mercSkillNo } from '../shared/mercs.js';
import { catDmg } from '../shared/cats.js';
import { buildLevel } from '../shared/ages.js';
import { levelOf, pacedXp, fromCm, ELEMENTS } from '../shared/world.js';
import { MONEY_MAX, ownList } from '../shared/shop.js';
import { dailyOpen } from './daily.js';
import { checkQuest } from './shop.js';

const TALK = 4.5; // 이만큼(m) 안에서 이야기 (server/shop.js questTalk 과 같게)
const HELD = 10 * 60000; // 이야기하느라 이만큼(ms)까지 뒤처진 자리를 받아 준다
const HIT_GAP = 1500; // 한 용병이 치는 사이 최소 간격 (ms)
const ELEM_IDS = Object.keys(ELEMENTS); // monHit 의 속성 번호 (main.js 와 같은 차례)
const BUSY = 8000; // 학생이 이만큼(ms) 안에 때린 몬스터는 용병이 건드리지 않는다 (학생 경험치를 빼앗지 않게)

export function setupMercs(room) {
  const at = (i, now) => mercAt(i, now, buildLevel(room.village, 'mercs') > 0); // 사무소가 없으면 들르지 않는다
  const of = (client) => {
    const who = room.who?.get(client.sessionId), p = room.state.players.get(client.sessionId);
    if (!who || !p || !dailyOpen(p)) return null; // 튜토리얼을 마친 학생만
    who.mc = mercDay(who.mc);
    return { who, p, mc: who.mc };
  };
  const send = (client, mc) => client.send('merc', [Date.now(), mc]);
  const near = (p, i) => {
    if (!Number.isInteger(i) || !MERCS[i]) return false;
    const pal = room.state.players.get(room.mercTeam?.owner(i)); // 함께 싸우는 중이면 그 학생 곁에 있다
    if (pal && Math.hypot(fromCm(p.x) - fromCm(pal.x), fromCm(p.z) - fromCm(pal.z)) <= TALK + MERC_LEASH) return true;
    // 이야기하는 동안 그 화면은 용병을 붙잡아 둔다 (돌던 길을 가거나 사무소·다른 사냥터로 옮길 시각이 되어도): 10분 전까지 지나온 자리도 친다
    const now = Date.now(), x = fromCm(p.x), z = fromCm(p.z);
    for (let ago = 0; ago <= HELD; ago += 5000) { const q = at(i, now - ago); if (Math.hypot(x - q.x, z - q.z) <= TALK + MERC_LEASH) return true; }
    return false;
  };

  // 맡은 의뢰를 센다: ok(의뢰, 학생) 이면 n 만큼 (server/daily.js 가 부른다)
  const count = (sid, n, ok) => {
    const client = room.clients.find((c) => c.sessionId === sid);
    const me = client && of(client), q = me?.mc.q;
    if (!q || q.h >= q.n || !ok(q, me.p)) return;
    q.h = Math.min(q.n, q.h + n);
    send(client, me.mc);
  };
  room.mercKill = (sid, kind, id, lv) => count(sid, 1, (q) => mercCounts(q, kind, id, lv));
  room.mercAct = (sid, act, n) => count(sid, n, (q, p) => mercActs(q, act, fromCm(p.x), fromCm(p.z))); // 생활 의뢰: 선 자리가 그 사냥터여야 한다 (단장 의뢰는 어디서나)
  room.onMessage('mercSee', (client) => count(client.sessionId, 1, (q, p) => mercSees(q, fromCm(p.x), fromCm(p.z)))); // 자리는 서버가 다시 잰다
  room.onMessage('merc', (client) => {
    const me = of(client);
    client.send('merc', [Date.now(), me?.mc ?? null]); // 튜토리얼 전에도 시각은 준다 (용병 자리)
    if (room.mercTeam) client.send('mercTeam', room.mercTeam.list());
  });
  room.onMessage('mercTake', (client, i) => {
    const me = of(client);
    if (!me || !near(me.p, i)) return;
    const lv = levelOf(me.p.xp).lv;
    const own = ownList(me.p.own);
    if (!mercWhy(me.mc, i, lv, own)) me.mc.q = mercQuest(i, lv, own, Date.now());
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
  const used = MERCS.map(() => ({ no: 0, hits: new Set(), ids: new Set() })); // 직업 스킬 한 번에 이미 들어간 피해
  // 이 스킬 피해를 받아 주나: 지금 차례(또는 막 지난 차례)의 것 · 한 몬스터에 같은 피해는 한 번 · max 마리까지
  function skillOk(i, id, no, k, now) {
    const S = MERC_SKILLS[MERCS[i].job], cur = mercSkillNo(i, now), u = used[i];
    if (!S.at || !(k in S.at) || (no !== cur && no !== cur - 1) || no < u.no) return false;
    if (no > u.no) used[i] = { no, hits: new Set(), ids: new Set() };
    const { hits, ids } = used[i];
    if (hits.has(`${id}:${k}`) || (!ids.has(id) && ids.size >= S.max)) return false;
    hits.add(`${id}:${k}`);
    ids.add(id);
    return true;
  }
  room.onMessage('mercHit', (client, m) => {
    const [i, id, no, k] = Array.isArray(m) ? m : [];
    const now = Date.now(), skill = no !== undefined;
    if (!Number.isInteger(i) || !MERCS[i] || typeof id !== 'string' || (skill ? !Number.isInteger(no) || !Number.isInteger(k) : now - hitAt[i] < HIT_GAP)) return;
    if (room.mercTeam?.busy(i)) return; // 학생과 함께 싸우는 중 (피해는 server/mercteam.js mercAid)
    const q = at(i, now);
    if (!GROUNDS[q.g]?.id.test(id) || room.monOwner?.get(id)?.sid !== client.sessionId) return;
    if (now - (room.monFight?.get(id)?.at ?? 0) < BUSY) return;
    if (skill && !skillOk(i, id, no, k, now)) return;
    if (!skill) hitAt[i] = now;
    const S = skill ? MERC_SKILLS[MERCS[i].job] : null, last = S && k === S.at.length - 1;
    room.broadcast('monHit', [`merc:${i}`, id, Math.round(q.x * 100), Math.round(q.z * 100), Math.round(catDmg(MERCS[i].lv) * (S?.power ?? 1) * 10), 1, 0, 0, ELEM_IDS.indexOf(MERCS[i].el), last ? (S.freeze ?? 0) * 10 : 0, 0, last ? (S.bind ?? 0) * 10 : 0]); // 보낸 학생 자리에 'merc:번호' (맞은 몬스터가 그 용병에게 덤빈다) · 고양이 사냥(server/cats.js)처럼 경험치·부산물은 없다 · 속성은 숫자 색만 (화염술사는 불)
  });

  // 달래의 회복 · 노을의 가락: 차례마다 한 번, 순찰하다 서 있을 때 가까이 있는 학생에게 (파티가 아니어도 · 쓰러지거나 잡혀 있으면 빼고 · 회복은 다친 학생에게만)
  const aided = MERCS.map(() => 0);
  room.clock.setInterval(() => MERCS.forEach((m, i) => {
    const S = MERC_SKILLS[m.job], now = Date.now();
    if (!S.range || mercSkillNo(i, now) === aided[i] || room.mercTeam?.busy(i)) return; // 학생과 함께 싸우는 동안은 순찰 자리에 없다
    const q = at(i, now), list = [];
    if (q.g === 'office' || q.walk) return;
    room.state.players.forEach((p, sid) => { if (!p.cuff && Math.hypot(fromCm(p.x) - q.x, fromCm(p.z) - q.z) <= S.range && room.party.hp(sid) > 0 && !(S.heal && room.party.hp(sid) >= 100)) list.push(sid); });
    if (!list.length) return;
    aided[i] = mercSkillNo(i, now);
    if (S.tune) room.healer?.tuned(list, S.tune); // 가락으로 빨라진 만큼 이동을 허용
    room.broadcast('mercCare', [i, list]);
  }), 1000);
}
