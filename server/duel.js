// 놀이터 · 활쏘기 대결 (서버): 방 만들기·들어가기·팀·준비·게임 방식·출발, 라운드 (3·2·1 → 싸움 → 라운드 끝) 또는 데스매치 (3·2·1 → 시간 동안 쓰러뜨린 수 · 다시 살아나기) → 결과와 상 (규칙·맵은 shared/duel.js)
// 장애물 달리기(server/race.js)와 같은 짜임. 방은 메모리에만 두고, 방마다 대결장 자리(slot)가 하나씩: 그 자리에 있는 사람이 그 방 사람
// 체력은 서버가 센다 (사람끼리 맞히는 놀이라 화면을 믿지 않는다). 맞혔는지는 쏜 사람 화면이 'duelHit' 으로 알린다
// 화면으로 보내는 것:
//   'duelRooms' [{ id, name, kind, n, max, ph }…]
//   'duel' 내 방 { id, slot, name, host, kind: 'round'|'tdm', map: 'field'|'cave', max: 팀마다 최대 인원, ph: 'lobby'|'ready'|'fight'|'round'|'end', left: 남은 ms, round, score: [빨강, 파랑] (데스매치는 쓰러뜨린 수),
//          win: 방금 라운드·경기를 이긴 팀 (0·1, 비기면 -1), members: [[sid, 이름, 팀, 준비했으면 1, 체력, 다시 살아나기까지 ms (데스매치)]…] } · 방이 없으면 null
//   'duelMsg' 알림 글 · 'duelHurt' [피해, 머리면 1] (맞은 사람에게) · 'duelShot' [쏜 sid, 출발 x·y·z, 방향 x·y·z] (같은 방 다른 사람에게: 화살을 같은 길로 날려 보게)
import { stBump } from '../shared/title.js';
import { fromCm, toCm, portalArrive, PORTAL, HALF } from '../shared/world.js';
import { MONEY_MAX } from '../shared/shop.js';
import { PLAY_PORTAL } from '../shared/race.js';
import { DUEL_SLOT_X, DUEL_TIME, DUEL_WIN, DUEL_HP, DUEL_PRIZE, DUEL_TEAM_MAX, DUEL_RANGE, DUEL_KINDS, DUEL_TDM, DUEL_MAPS, SLOT_MAP, duelSlot, duelSpawn, roundWinner, tdmWinner, duelTeamOk, duelDamage, DUEL_HIT_GAP } from '../shared/duel.js';

export function setupDuel(room) {
  const players = room.state.players;
  const rooms = new Map();
  const hitAt = new Map(); // sid → 마지막으로 맞힌 시각
  let nextId = 1;
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const slotOf = (sid) => { const p = players.get(sid); return p ? duelSlot(fromCm(p.x), fromCm(p.z)) : -1; };
  const roomOf = (sid) => [...rooms.values()].find((r) => r.members.includes(sid));
  const teamOf = (r, t) => r.members.filter((sid) => r.team.get(sid) === t);
  const view = (r) => r ? {
    id: r.id, slot: r.slot, name: r.name, host: r.host, kind: r.kind, map: r.map, max: DUEL_TEAM_MAX, ph: r.ph, left: Math.max(0, r.until - Date.now()), round: r.round, score: r.score, win: r.win,
    members: r.members.map((sid) => [sid, players.get(sid)?.name ?? '?', r.team.get(sid), r.ready.has(sid) ? 1 : 0, r.hp.get(sid) ?? DUEL_HP, Math.max(0, (r.dead.get(sid) ?? 0) - Date.now()), Math.max(0, (r.safe.get(sid) ?? 0) - Date.now())]),
  } : null;
  const list = () => [...rooms.values()].map((r) => ({ id: r.id, name: r.name, kind: r.kind, map: r.map, n: r.members.length, max: DUEL_TEAM_MAX * 2, ph: r.ph, t: [teamOf(r, 0).length, teamOf(r, 1).length] }));
  const tell = (r) => { for (const sid of r.members) clientOf(sid)?.send('duel', view(r)); };
  const tellList = () => room.broadcast('duelRooms', list());
  const go = (r, ph, sec) => { r.ph = ph; r.until = Date.now() + sec * 1000; tell(r); tellList(); };
  function warp(client, p, x, z) {
    room.stopFishing(client.sessionId);
    p.x = toCm(x);
    p.z = toCm(z);
    room.last.set(client.sessionId, { x, z, t: Date.now() });
    client.send('fix', [p.x, p.z]);
  }
  const nearPlay = (p) => Math.hypot(fromCm(p.x) - PLAY_PORTAL.x, fromCm(p.z) - PLAY_PORTAL.z) < PORTAL.reach + 2.5;
  const inTown = (p) => Math.max(Math.abs(fromCm(p.x)), Math.abs(fromCm(p.z))) < HALF + 12; // 마을 섬 안 (집 방·경주장·대결장·들판 밖)
  // 대기 자리: 내 팀 시작 줄 아무 데나
  const toWait = (client, p, r) => { const s = duelSpawn(r.slot, r.team.get(client.sessionId), Math.floor(Math.random() * DUEL_TEAM_MAX), DUEL_TEAM_MAX); warp(client, p, s.x, s.z); };

  // 새 라운드 (데스매치는 한 판 시작): 모두 체력을 채우고 팀 끝 자리로 → 3·2·1
  function startRound(r) {
    r.round++;
    r.dead.clear();
    r.safe.clear();
    for (const t of [0, 1]) teamOf(r, t).forEach((sid, i, all) => {
      r.hp.set(sid, DUEL_HP);
      const s = duelSpawn(r.slot, t, i, all.length);
      const p = players.get(sid);
      const c = clientOf(sid);
      if (p && c) warp(c, p, s.x, s.z);
    });
    go(r, 'ready', DUEL_TIME.ready);
  }
  // 라운드 끝 (w: 이긴 팀, -1 비김). 먼저 DUEL_WIN 라운드를 이기면 경기 끝 (finish)
  function endRound(r, w) {
    r.win = w;
    if (w >= 0) r.score[w]++;
    if (w < 0 || r.score[w] < DUEL_WIN) { go(r, 'round', DUEL_TIME.between); return; }
    finish(r, w);
  }
  // 경기 끝 (w: 이긴 팀, -1 비김이면 모두 진 팀 상): 코인
  function finish(r, w) {
    r.win = w;
    r.dead.clear();
    for (const sid of r.members) {
      const p = players.get(sid);
      if (p) p.c = Math.min(MONEY_MAX, (p.c ?? 0) + (r.team.get(sid) === w ? DUEL_PRIZE.win : DUEL_PRIZE.lose));
      if (p && r.team.get(sid) === w) { stBump(p, 'duelWin'); if (r.kind === 'tdm') stBump(p, 'duelTdm'); } else if (p && w >= 0) stBump(p, 'duelLose'); // 칭호 기록 (비기면 세지 않는다)
    }
    go(r, 'end', DUEL_TIME.end);
  }

  function remove(r, sid) {
    r.members = r.members.filter((s) => s !== sid);
    r.ready.delete(sid);
    r.team.delete(sid);
    r.hp.delete(sid);
    r.dead.delete(sid);
    r.safe.delete(sid);
    clientOf(sid)?.send('duel', null);
    if (!r.members.length) { rooms.delete(r.id); tellList(); return; }
    if (r.host === sid) { r.host = r.members[0]; r.ready.delete(r.host); }
    // 싸우는 중에 한 팀이 다 나가면 남은 팀이 이긴다
    const left = [0, 1].filter((t) => teamOf(r, t).length);
    if (r.ph !== 'lobby' && r.ph !== 'end' && left.length === 1) {
      if (r.kind === 'tdm') finish(r, left[0]);
      else { r.score[left[0]] = DUEL_WIN - 1; endRound(r, left[0]); }
      return;
    }
    tell(r);
    tellList();
  }

  function tick() {
    const now = Date.now();
    for (const r of [...rooms.values()]) {
      for (const sid of [...r.members]) if (slotOf(sid) !== r.slot) remove(r, sid); // 대결장을 떠남
      if (!rooms.has(r.id) || r.ph === 'lobby') continue;
      if (r.ph === 'fight' && r.kind === 'tdm') {
        if (now >= r.until) { finish(r, tdmWinner(r.score)); continue; }
        for (const [sid, at] of [...r.dead]) if (now >= at) respawn(r, sid);
        continue;
      }
      if (r.ph === 'fight') {
        const w = roundWinner(r.members.map((sid) => [r.team.get(sid), r.hp.get(sid) ?? 0]), now >= r.until);
        if (w !== null) endRound(r, w);
        continue;
      }
      if (now < r.until) continue;
      if (r.ph === 'ready') go(r, 'fight', r.kind === 'tdm' ? DUEL_TDM.time : DUEL_TIME.round);
      else if (r.ph === 'round') startRound(r);
      else if (r.ph === 'end') { r.ready.clear(); r.hp.clear(); go(r, 'lobby', 0); }
    }
  }
  room.clock.setInterval(tick, 250);
  // 데스매치: 쓰러진 지 DUEL_TDM.respawn 초 → 체력을 채워 우리 팀 끝 자리 아무 데나 (살아난 뒤 DUEL_TDM.safe 초는 안 맞는다)
  function respawn(r, sid) {
    r.dead.delete(sid);
    r.hp.set(sid, DUEL_HP);
    r.safe.set(sid, Date.now() + DUEL_TDM.safe * 1000);
    const p = players.get(sid);
    const c = clientOf(sid);
    if (p && c) { const s = duelSpawn(r.slot, r.team.get(sid), Math.floor(Math.random() * DUEL_TEAM_MAX), DUEL_TEAM_MAX); warp(c, p, s.x, s.z); }
    tell(r);
  }

  room.onMessage('duelList', (client) => client.send('duelRooms', list()));
  // 방 만들기 (한 가지: 최대 10:10)
  room.onMessage('duelMake', (client) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    if (!p || !nearPlay(p) || roomOf(sid)) return;
    const used = new Set([...rooms.values()].map((r) => r.slot));
    const slot = DUEL_SLOT_X.findIndex((_, k) => !used.has(k));
    if (slot < 0) { client.send('duelMsg', '대결장이 꽉 찼어요. 다른 친구 방에 들어가 봐요'); return; }
    const r = { id: nextId++, slot, name: `${p.name}의 방`, host: sid, members: [sid], team: new Map([[sid, 0]]), ready: new Set(), hp: new Map(), dead: new Map(), safe: new Map(), kind: 'round', map: 'field', ph: 'lobby', until: 0, round: 0, score: [0, 0], win: -1 };
    rooms.set(r.id, r);
    SLOT_MAP[slot] = r.map;
    toWait(client, p, r);
    tell(r);
    tellList();
  });
  room.onMessage('duelJoin', (client, msg) => {
    const id = typeof msg === 'object' ? msg?.id : msg; // 점수 대결은 { id, team } 으로 팀을 골라 들어온다
    const sid = client.sessionId;
    const p = players.get(sid);
    const r = rooms.get(Number(id));
    const live = r?.kind === 'tdm' && (r.ph === 'ready' || r.ph === 'fight'); // 벌어지는 점수 대결은 마을 어디서나 '들어가기' 띠로 들어온다
    if (!p || !(nearPlay(p) || (live && inTown(p))) || roomOf(sid)) return;
    if (!r || r.members.length >= DUEL_TEAM_MAX * 2) {
      client.send('duelMsg', !r ? '방이 없어졌어요' : '방이 꽉 찼어요');
      client.send('duelRooms', list());
      return;
    }
    const n = [teamOf(r, 0).length, teamOf(r, 1).length];
    const want = r.kind === 'tdm' && [0, 1].includes(msg?.team) ? msg.team : -1;
    const t = want >= 0 && duelTeamOk(want, n) ? want : n[0] <= n[1] ? 0 : 1; // 고른 팀이 꽉 찼으면 사람이 적은 팀
    r.members.push(sid);
    r.team.set(sid, t);
    if (want >= 0 && want !== t) client.send('duelMsg', `그 팀이 꽉 차서 ${['빨강', '파랑'][t]} 팀으로 들어갔어요`);
    // 대결 중에 들어오면 다음 라운드부터 (그때까지 쓰러진 셈: 팀원을 따라 본다). 라운드 사이('round')면 곧 시작 자리로 간다
    if (r.ph === 'ready' || r.ph === 'fight') {
      r.hp.set(sid, 0);
      if (r.kind === 'tdm') r.dead.set(sid, Date.now() + DUEL_TDM.respawn * 1000); // 데스매치: 곧 우리 팀 자리에서 살아난다
      client.send('duelMsg', r.kind === 'tdm' ? `점수 대결 중이에요. ${DUEL_TDM.respawn}초 뒤 우리 팀 자리에서 시작해요!` : '대결 중이에요. 다음 라운드부터 함께 싸워요!');
    }
    toWait(client, p, r);
    tell(r);
    tellList();
  });
  // 팀 바꾸기 (대기 중, 건너편 팀에 자리가 있을 때)
  room.onMessage('duelTeam', (client) => {
    const sid = client.sessionId;
    const r = roomOf(sid);
    if (!r || r.ph !== 'lobby') return;
    const t = 1 - r.team.get(sid);
    if (!duelTeamOk(t, [teamOf(r, 0).length, teamOf(r, 1).length])) return;
    r.team.set(sid, t);
    r.ready.delete(sid);
    const p = players.get(sid);
    if (p) toWait(client, p, r);
    tell(r);
  });
  // 게임 방식 바꾸기 (방장, 대기 중): 라운드전 ↔ 데스매치
  room.onMessage('duelKind', (client, kind) => {
    const r = roomOf(client.sessionId);
    if (!r || r.ph !== 'lobby' || r.host !== client.sessionId || !Object.hasOwn(DUEL_KINDS, kind)) return;
    r.kind = kind;
    r.ready.clear(); // 방식이 바뀌면 다시 준비
    tell(r);
    tellList();
  });
  // 맵 바꾸기 (방장, 대기 중): 들판 ↔ 석굴. 모두 새 맵의 우리 팀 자리로 (옛 맵 자리는 새 맵에서 바위 속일 수 있다)
  room.onMessage('duelMap', (client, map) => {
    const r = roomOf(client.sessionId);
    if (!r || r.ph !== 'lobby' || r.host !== client.sessionId || !Object.hasOwn(DUEL_MAPS, map) || r.map === map) return;
    r.map = map;
    SLOT_MAP[r.slot] = map;
    r.ready.clear();
    tell(r); // 화면이 새 맵을 먼저 알고 나서 자리를 옮긴다
    for (const sid of r.members) { const p = players.get(sid); const c = clientOf(sid); if (p && c) toWait(c, p, r); }
    tellList();
  });
  room.onMessage('duelReady', (client, on) => {
    const r = roomOf(client.sessionId);
    if (!r || r.ph !== 'lobby' || r.host === client.sessionId) return;
    if (on) r.ready.add(client.sessionId); else r.ready.delete(client.sessionId);
    tell(r);
  });
  // 방장이 출발: 두 팀에 한 명 이상씩, 방장 말고 모두 준비했을 때만 (사람 수가 달라도 된다)
  room.onMessage('duelGo', (client) => {
    const r = roomOf(client.sessionId);
    if (!r || r.ph !== 'lobby' || r.host !== client.sessionId) return;
    if ([0, 1].some((t) => !teamOf(r, t).length) || r.members.some((sid) => sid !== r.host && !r.ready.has(sid))) return;
    r.score = [0, 0];
    r.round = 0;
    r.win = -1;
    startRound(r);
  });
  // 맞혔다: [맞은 sid, 당긴 정도 0~1, 머리면 1, 몸통 가운데에 가까운 정도 1~0]. 싸우는 중 · 같은 방 다른 팀 · 둘 다 살아 있음 · 사거리 안 · 너무 잦지 않음
  // shortcut: 머리인지·맞았는지는 쏜 사람 화면을 믿는다 (서버는 화살 길을 모름). 속이는 학생이 생기면 서버에서 화살 길을 다시 잰다
  room.onMessage('duelHit', (client, msg) => {
    const sid = client.sessionId;
    if (!Array.isArray(msg)) return;
    const [to, power, head, k] = msg;
    const r = roomOf(sid);
    if (!r || r.ph !== 'fight' || !r.members.includes(String(to)) || r.team.get(sid) === r.team.get(String(to))) return;
    if ((r.safe.get(String(to)) ?? 0) > Date.now()) return; // 데스매치: 막 살아난 친구
    if (!(r.hp.get(sid) > 0) || !(r.hp.get(String(to)) > 0) || Date.now() - (hitAt.get(sid) ?? 0) < DUEL_HIT_GAP * 1000) return;
    const p = players.get(sid);
    const q = players.get(String(to));
    if (!p || !q || Math.hypot(fromCm(p.x - q.x), fromCm(p.z - q.z)) > DUEL_RANGE + 2) return;
    hitAt.set(sid, Date.now());
    const dmg = duelDamage(power, !!head, k ?? 1);
    const hp = Math.max(0, r.hp.get(String(to)) - dmg);
    r.hp.set(String(to), hp);
    clientOf(String(to))?.send('duelHurt', [dmg, head ? 1 : 0]);
    if (!hp && r.kind === 'tdm') { r.score[r.team.get(sid)]++; r.dead.set(String(to), Date.now() + DUEL_TDM.respawn * 1000); }
    if (!hp) for (const m of r.members) clientOf(m)?.send('duelMsg', `${p.name} 친구가 ${q.name} 친구를 쓰러뜨렸어요!`);
    tell(r);
  });
  // 1인칭으로 쏜 화살 길: 같은 방 다른 사람 화면에 그대로 날린다 (그림뿐. 맞았는지는 쏜 사람 화면이 duelHit 으로)
  room.onMessage('duelShot', (client, msg) => {
    const sid = client.sessionId;
    const r = roomOf(sid);
    if (!r || !Array.isArray(msg) || msg.length !== 6 || !msg.every(Number.isFinite)) return;
    for (const m of r.members) if (m !== sid) clientOf(m)?.send('duelShot', [sid, ...msg]);
  });
  room.onMessage('duelHi', (client) => client.send('duel', view(roomOf(client.sessionId))));
  // 방 나가기 → 광장 놀이터 포탈 앞
  room.onMessage('duelLeave', (client) => {
    const p = players.get(client.sessionId);
    if (!p || duelSlot(fromCm(p.x), fromCm(p.z)) < 0) return;
    const r = roomOf(client.sessionId);
    if (r) remove(r, client.sessionId);
    const to = portalArrive(PLAY_PORTAL);
    warp(client, p, to.x, to.z);
  });
  return {
    gone(sid) { const r = roomOf(sid); if (r) remove(r, sid); hitAt.delete(sid); },
  };
}
