// 고양이 용병이 동료로 들어가기 (서버): 용병 사무소 레벨만큼 열린 용병이, 사냥터에서 사냥하는 학생에게 함께 싸우자고 한다 (규칙은 shared/mercs.js TEAM)
// 받아 주면 파티에 들어가(server/party.js 의 mercs 칸) 그 학생이 때리는 몬스터를 함께 친다. 파티 보너스(경험치·부산물)도 붙는다
//   서버 → 모두  mercTeam: [[용병 번호, 학생 sid, 남은 ms, 묻는 중 1·0, 학생 이름], …] (바뀔 때마다 · 처음 들어온 화면에는 server/mercs.js 가)
//   서버 → 학생  mercAsk: 용병 번호 (함께 싸우자) · mercEnd: [용병 번호, 까닭] 헤어짐
//   학생 → 서버  mercAnswer: [용병 번호, 좋아요?] · mercBye: 용병 번호 (돌려보내기, 파티장도) · mercAid: [용병 번호, 몬스터 id, x cm, z cm] 주인 화면에서 용병이 한 대 쳤다
import { MERCS, GROUNDS, BOSS_ID, TEAM, mercAt, mercOpen, teamGap, teamStay, teamMax, teamDmg } from '../shared/mercs.js';
import { buildLevel } from '../shared/ages.js';
import { levelOf, fromCm, inField } from '../shared/world.js';
import { mapKey } from '../shared/house.js';
import { dailyOpen } from './daily.js';

const MAP = { f: 'field', w: 'forest', m: 'swamp', ...(GROUNDS.desert ? { e: 'desert' } : {}), ...(GROUNDS.mount ? { i: 'mount' } : {}) }; // 맵 이름(shared/house.js mapKey) → 사냥터 (던전·레이드는 아님 · 사막·설산은 열렸을 때만)

export function setupMercTeam(room) {
  const team = new Map(); // 용병 번호 → { sid, ask 묻는 중, until 끝나는 때, away 주인이 사냥터를 떠난 때 }
  const hunts = new Map(); // sid → { from 사냥을 시작한 때, at 마지막으로 때린 때 }
  const cool = new Map(); // sid → { until 이때까지 묻지 않는다, no 이어서 거절한 수 }
  const rest = MERCS.map(() => 0); // 용병마다 쉬는 때
  const hitAt = MERCS.map(() => 0);
  const players = room.state.players;
  let nextAsk = 0;
  const level = () => buildLevel(room.village, 'mercs');
  const send = (sid, type, msg) => room.clients.find((c) => c.sessionId === sid)?.send(type, msg);
  // 그 학생이 있는 사냥터 (아니면 undefined)
  const ground = (sid) => { const p = players.get(sid); if (!p) return undefined; const x = fromCm(p.x), z = fromCm(p.z); return MAP[mapKey(x, z, inField(x, z))]; };
  const list = () => { const now = Date.now(); return [...team].map(([i, t]) => [i, t.sid, Math.max(0, t.until - now), t.ask ? 1 : 0, players.get(t.sid)?.name ?? '친구']); };
  const tell = () => room.broadcast('mercTeam', list());
  const wait = (sid, ms, no = 0) => cool.set(sid, { until: Date.now() + ms, no });

  // 동료를 끝낸다. why: 'time' 시간 다 됨 · 'away' 사냥터를 떠남 · 'bye' 돌려보냄 · 'seat' 자리를 비켜 줌 · 'party' 파티가 끝남 · 'rush' 몬스터 러시에 다른 용병이 옴 · 'join' 그대로 러시에 함께 옴
  function end(i, why, now = Date.now()) {
    const t = team.get(i);
    if (!t) return;
    team.delete(i);
    rest[i] = now + TEAM.rest;
    if (!t.ask) {
      wait(t.sid, TEAM.again);
      room.party.mercOut(i);
      send(t.sid, 'mercEnd', [i, why]);
    }
    tell();
  }

  room.clock.setInterval(() => {
    const now = Date.now();
    for (const [i, t] of [...team]) {
      if (!players.has(t.sid)) end(i, 'party', now);
      else if (t.ask) { if (now >= t.until) { end(i, 'late', now); wait(t.sid, TEAM.late); } } // 답이 없음
      else if (now >= t.until) end(i, 'time', now);
      else if (ground(t.sid)) t.away = 0;
      else if (!(t.away ||= now) || now - t.away > TEAM.away) end(i, 'away', now);
    }
    for (const sid of hunts.keys()) if (!players.has(sid)) hunts.delete(sid);
    for (const sid of cool.keys()) if (!players.has(sid)) cool.delete(sid);
    const lv = level();
    if (lv < 1 || now < nextAsk) return;
    // 지금 사냥하고 있는 학생 중 아무나 한 명에게, 그 사냥터에 있는 용병이 (단장은 어느 사냥터에나 찾아간다)
    const picks = [];
    for (const [sid, h] of hunts) {
      if (now - h.at > TEAM.fresh || h.at - h.from < TEAM.hunt || (cool.get(sid)?.until ?? 0) > now) continue;
      const g = dailyOpen(players.get(sid)) && ground(sid);
      if (!g || [...team.values()].some((t) => t.sid === sid && t.ask) || !room.party.mercRoom(sid, teamMax(lv))) continue;
      const cats = MERCS.map((m, i) => i).filter((i) => mercOpen(i, lv) && !team.has(i) && !room.rush?.mercAway(i) && rest[i] <= now && (MERCS[i].at ? mercAt(i, now).g === g : true));
      if (cats.length) picks.push([sid, cats]);
    }
    if (!picks.length) return;
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const [sid, cats] = pick(picks), i = pick(cats);
    team.set(i, { sid, ask: true, until: now + TEAM.ask, away: 0 });
    nextAsk = now + teamGap(lv);
    send(sid, 'mercAsk', i);
    tell();
  }, 1000);

  room.onMessage('mercAnswer', (client, m) => {
    const [i, yes] = Array.isArray(m) ? m : [], sid = client.sessionId, t = team.get(i), now = Date.now();
    if (!t?.ask || t.sid !== sid) return;
    if (!yes) {
      const no = (cool.get(sid)?.no ?? 0) + 1;
      end(i, 'no', now);
      wait(sid, TEAM.no * Math.min(no, 6), no); // 이어서 거절하면 점점 뜸하게
      return;
    }
    if (!room.party.mercIn(sid, i, teamMax(level()))) { end(i, 'no', now); send(sid, 'partyMsg', '파티 자리가 꽉 차서 용병이 돌아갔어요'); return; }
    Object.assign(t, { ask: false, until: now + teamStay(level()), away: 0 });
    room.party.mercTell(sid);
    tell();
  });
  // 돌려보내기: 함께 싸우는 학생이나 그 파티의 파티장
  room.onMessage('mercBye', (client, i) => {
    const t = team.get(i);
    if (t && !t.ask && (t.sid === client.sessionId || room.party.leads(client.sessionId, t.sid))) end(i, 'bye');
  });
  // 용병의 한 대: 함께 싸우는 학생이 때린 몬스터만 (가만히 서서 용병에게 맡겨 둘 수 없다). 경험치·부산물은 그 학생들 몫 그대로
  room.onMessage('mercAid', (client, m) => {
    const [i, id, x, z] = Array.isArray(m) ? m : [], sid = client.sessionId, t = team.get(i), now = Date.now();
    if (!t || t.ask || t.sid !== sid || typeof id !== 'string' || now - hitAt[i] < TEAM.gap) return;
    const g = ground(sid), p = players.get(sid), f = room.monFight.get(id);
    if (!g || !(GROUNDS[g].id.test(id) || BOSS_ID.test(id)) || !(f?.dealt.get(sid) > 0)) return;
    const near = Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x - p.x, z - p.z) < TEAM.reach * 100;
    hitAt[i] = now;
    f.at = now;
    room.broadcast('monHit', [`merc:${i}:${sid}`, id, Math.round(near ? x : p.x), Math.round(near ? z : p.z), teamDmg(levelOf(p.xp).lv) * 10, 1]);
  });

  return {
    list, end,
    ground, // 그 학생이 있는 사냥터 (아니면 undefined · 파티 보너스에도 쓴다: server/party.js bonus)
    // 학생이 몬스터에게 피해를 줬다 (server/index.js monHit)
    hunt(sid, id) {
      if (!BOSS_ID.test(id) && !Object.values(GROUNDS).some((g) => g.id.test(id))) return;
      const now = Date.now(), h = hunts.get(sid);
      if (h && now - h.at < TEAM.fresh * 2) h.at = now;
      else hunts.set(sid, { from: now, at: now });
    },
    max: () => teamMax(level()), // 한 파티에 들어가는 용병 수
    owner: (i) => { const t = team.get(i); return t && !t.ask ? t.sid : null; },
    busy: (i) => team.has(i),
    until: (i) => team.get(i)?.until ?? 0,
    gone(sid) { hunts.delete(sid); cool.delete(sid); for (const [i, t] of [...team]) if (t.sid === sid) end(i, 'party'); },
  };
}
