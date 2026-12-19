// 놀이터 · 장애물 달리기 (서버): 경주방 만들기·들어가기·준비·출발, 3·2·1 → 달리기 → 결과, 꽝 발판, 등수와 상, 잡기 (규칙·맵은 shared/race.js)
// 방은 메모리에만 둔다. 방마다 경주장 자리(slot)가 하나씩: 그 자리의 경주장에 있는 사람이 그 방 사람
// 화면으로 보내는 것:
//   'raceRooms' [{ id, name, n, max, ph }…] (방 목록: 바뀔 때마다 모두에게, 'raceList' 로 물으면 그 사람에게)
//   'race' 내 방 { id, slot, name, host, ph: 'lobby'|'ready'|'run'|'end', left: 이 단계 남은 ms, now: 서버 시각 ms, seed,
//          members: [[sid, 이름, 준비했으면 1]…], racers: [sid…], done: [[sid, 이름, 코인]…] (들어온 차례), broke: [꽝 발판 번호…], doors: [찢어진 종이 문 번호…] } · 방이 없으면 null
//   'raceGrabbed' 나를 잡은 친구 이름 · 'raceMsg' 알림 글
import { stBump } from '../shared/title.js';
import { fromCm, toCm, portalArrive, PORTAL } from '../shared/world.js';
import { MONEY_MAX } from '../shared/shop.js';
import {
  GRAB, RACE, RACE_TIME, RACE_SLOTS, RACE_ROOM_MAX, RACE_START, PLAY_PORTAL,
  raceSlot, slotOff, localX, tilesOf, tileAt, racePrize, respawnZ, inWater, doorsOf, doorAt, courseOf, setCourse,
} from '../shared/race.js';

export function setupRace(room) {
  const players = room.state.players;
  const rooms = new Map(); // 방 번호 → 방
  const grabAt = new Map(); // 잡기: sid → 마지막으로 잡은 시각
  let nextId = 1;
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const where = (p) => ({ x: fromCm(p.x), z: fromCm(p.z) });
  const slotOf = (sid) => { const p = players.get(sid); return p ? raceSlot(fromCm(p.x), fromCm(p.z)) : -1; };
  const roomOf = (sid) => [...rooms.values()].find((r) => r.members.includes(sid));
  const view = (r) => r ? {
    id: r.id, slot: r.slot, name: r.name, host: r.host, ph: r.ph, left: Math.max(0, r.until - Date.now()), now: Date.now(), seed: r.seed,
    members: r.members.map((sid) => [sid, players.get(sid)?.name ?? '?', r.ready.has(sid) ? 1 : 0]), racers: r.racers, done: r.done, broke: [...r.broke], doors: [...r.doors],
  } : null;
  const list = () => [...rooms.values()].map((r) => ({ id: r.id, name: r.name, n: r.members.length, max: RACE_ROOM_MAX, ph: r.ph }));
  const tell = (r) => { for (const sid of r.members) clientOf(sid)?.send('race', view(r)); };
  const tellList = () => room.broadcast('raceRooms', list());
  const go = (r, ph, sec) => { r.ph = ph; r.until = Date.now() + sec * 1000; tell(r); tellList(); };
  // 순간이동 (포탈과 같은 방식: 이동 검사가 튕기지 않게 마지막 자리도 고친다)
  function warp(client, p, x, z) {
    room.stopFishing(client.sessionId);
    p.x = toCm(x);
    p.z = toCm(z);
    room.last.set(client.sessionId, { x, z, t: Date.now() });
    client.send('fix', [p.x, p.z]);
  }
  const toWait = (client, p, slot) => warp(client, p, RACE_START.x + slotOff(slot) + (Math.random() - 0.5) * 6, RACE_START.z + (Math.random() - 0.5) * 3);
  const nearPlay = (p) => { const w = where(p); return Math.hypot(w.x - PLAY_PORTAL.x, w.z - PLAY_PORTAL.z) < PORTAL.reach + 2.5; };
  const finished = (r, sid) => r.done.some((d) => d[0] === sid);

  // 방에서 빼기 (나가기·경주장을 떠남·접속 끊김). 방장이 빠지면 가장 먼저 들어온 친구가 방장, 아무도 없으면 방을 없앤다
  function remove(r, sid) {
    r.members = r.members.filter((s) => s !== sid);
    r.ready.delete(sid);
    clientOf(sid)?.send('race', null);
    if (!r.members.length) rooms.delete(r.id);
    else {
      if (r.host === sid) { r.host = r.members[0]; r.ready.delete(r.host); }
      tell(r);
    }
    tellList();
  }

  function tick() {
    const now = Date.now();
    for (const r of [...rooms.values()]) {
      // 자기 경주장을 떠난 사람은 방에서 뺀다 (나가는 포탈 · 쓰러져 광장으로 등)
      for (const sid of [...r.members]) if (slotOf(sid) !== r.slot) remove(r, sid);
      if (!rooms.has(r.id)) continue;
      if (r.ph === 'run' && now < r.until && !r.racers.some((sid) => r.members.includes(sid) && !finished(r, sid))) { go(r, 'end', RACE_TIME.end); continue; } // 모두 들어왔다
      if (r.ph === 'lobby' || now < r.until) continue;
      if (r.ph === 'ready') go(r, 'run', RACE_TIME.run);
      else if (r.ph === 'run') go(r, 'end', RACE_TIME.end);
      else if (r.ph === 'end') {
        // 길 위·결승선 뒤에 있는 친구는 대기실로 돌려보내고, 준비는 처음부터
        for (const sid of r.members) {
          const p = players.get(sid);
          const c = clientOf(sid);
          if (p && c && fromCm(p.z) > RACE.gate) toWait(c, p, r.slot);
        }
        r.racers = [];
        r.ready.clear();
        go(r, 'lobby', 0);
      }
    }
  }
  room.clock.setInterval(tick, 250);

  // 놀이 목록에서 '장애물 달리기'를 골랐다 · 방 목록을 다시 보고 싶다
  room.onMessage('raceList', (client) => client.send('raceRooms', list()));
  // 방 만들기: 빈 경주장 자리를 하나 맡고, 만든 사람이 방장
  room.onMessage('raceMake', (client) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    if (!p || !nearPlay(p) || roomOf(sid)) return;
    const used = new Set([...rooms.values()].map((r) => r.slot));
    const slot = [...Array(RACE_SLOTS).keys()].find((k) => !used.has(k));
    if (slot === undefined) { client.send('raceMsg', '방이 꽉 찼어요. 다른 친구 방에 들어가 봐요'); return; }
    const r = { id: nextId++, slot, name: `${p.name}의 방`, host: sid, members: [sid], ready: new Set(), ph: 'lobby', until: 0, seed: 1, racers: [], done: [], broke: new Set(), doors: new Set() };
    rooms.set(r.id, r);
    setCourse(slot, r.seed); // 막힌 곳 판정(isBlocked)이 이 자리 경주장을 쓴다
    toWait(client, p, slot);
    tell(r);
    tellList();
  });
  // 방 들어가기: 모집 중이고 자리가 남은 방만
  room.onMessage('raceJoin', (client, id) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    const r = rooms.get(Number(id));
    if (!p || !nearPlay(p) || roomOf(sid)) return;
    if (!r || r.ph !== 'lobby' || r.members.length >= RACE_ROOM_MAX) {
      client.send('raceMsg', !r ? '방이 없어졌어요' : r.ph !== 'lobby' ? '지금 경주 중인 방이에요. 끝나면 들어갈 수 있어요' : '방이 꽉 찼어요');
      client.send('raceRooms', list());
      return;
    }
    r.members.push(sid);
    toWait(client, p, r.slot);
    tell(r);
    tellList();
  });
  // 준비 완료 · 준비 취소 (방장은 누르지 않아도 된다)
  room.onMessage('raceReady', (client, on) => {
    const r = roomOf(client.sessionId);
    if (!r || r.ph !== 'lobby' || r.host === client.sessionId) return;
    if (on) r.ready.add(client.sessionId); else r.ready.delete(client.sessionId);
    tell(r);
  });
  // 방장이 출발: 방장 말고 모두 준비했을 때만
  room.onMessage('raceGo', (client) => {
    const r = roomOf(client.sessionId);
    if (!r || r.ph !== 'lobby' || r.host !== client.sessionId || r.members.some((sid) => sid !== r.host && !r.ready.has(sid))) return;
    r.racers = [...r.members];
    r.done = [];
    r.broke = new Set();
    r.doors = new Set();
    r.seed = (Math.random() * 2 ** 31) | 0; // 장애물 순서·꽝 발판·종이 문이 판마다 바뀐다
    setCourse(r.slot, r.seed);
    go(r, 'ready', RACE_TIME.ready);
  });
  // 경주장에 들어선 화면이 내 방을 묻는다 (다시 접속한 때 등)
  room.onMessage('raceHi', (client) => client.send('race', view(roomOf(client.sessionId))));
  // 방 나가기 (나가는 포탈 · 나가기 단추) → 광장 놀이터 포탈 앞
  room.onMessage('raceLeave', (client) => {
    const p = players.get(client.sessionId);
    if (!p || raceSlot(fromCm(p.x), fromCm(p.z)) < 0) return;
    const r = roomOf(client.sessionId);
    if (r) remove(r, client.sessionId);
    const to = portalArrive(PLAY_PORTAL);
    warp(client, p, to.x, to.z);
  });
  // 꽝 발판을 밟았다 (i: 발판 번호) · 물에 빠졌다 (i: -1): 꽝 발판은 방 친구들에게 깨져 보이고, 빠진 친구는 그 구간 앞에서 다시
  room.onMessage('raceFall', (client, i) => {
    const p = players.get(client.sessionId);
    const r = roomOf(client.sessionId);
    if (!p || !r || r.ph !== 'run') return;
    const w = where(p);
    const C = courseOf(r.seed);
    i = Number(i);
    if (i === -1) { if (!inWater(C, w.z)) return; } // 물 위 발판(시소·기둥)은 시계로 움직여서 자리만 본다
    else {
      if (tileAt(C, localX(w.x), w.z) !== i || tilesOf(r.seed)[i]) return;
      if (!r.broke.has(i)) { r.broke.add(i); tell(r); }
    }
    warp(client, p, RACE.x + slotOff(r.slot), respawnZ(C, w.z));
  });
  // 진짜 종이 문에 부딪혔다: 방 친구들에게 찢어져 열린다
  room.onMessage('raceDoor', (client, i) => {
    const p = players.get(client.sessionId);
    const r = roomOf(client.sessionId);
    if (!p || !r || r.ph !== 'run') return;
    const w = where(p);
    i = Number(i);
    const zs = courseOf(r.seed).doors?.zs;
    const wall = Math.floor(i / 5);
    if (!zs || !(wall >= 0 && wall < zs.length) || doorAt(localX(w.x)) !== i % 5 || Math.abs(w.z - zs[wall]) > 2 || !doorsOf(r.seed)[i] || r.doors.has(i)) return;
    r.doors.add(i);
    tell(r);
  });
  // 결승선을 넘었다
  room.onMessage('raceFinish', (client) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    const r = roomOf(sid);
    if (!p || !r || r.ph !== 'run' || !r.racers.includes(sid) || finished(r, sid)) return;
    if (slotOf(sid) !== r.slot || where(p).z < RACE.finish - 1.5) return;
    const coin = racePrize(r.done.length, r.racers.length);
    // 칭호 기록: 3명 이상 달린 판의 1등 · 꼴찌
    if (r.racers.length >= 3 && r.done.length === 0) stBump(p, 'raceWin');
    if (r.racers.length >= 3 && r.done.length === r.racers.length - 1) stBump(p, 'raceLast');
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + coin);
    r.done.push([sid, p.name, coin]);
    tell(r);
  });
  // 잡기: 곁의 친구를 잠깐 붙잡는다 (잡힌 친구 화면이 느려진다)
  room.onMessage('raceGrab', (client, sid) => {
    const p = players.get(client.sessionId);
    const q = players.get(String(sid));
    if (!p || !q || q === p || Date.now() - (grabAt.get(client.sessionId) ?? 0) < GRAB.again * 1000 - 300) return;
    const a = where(p), b = where(q);
    if (raceSlot(a.x, a.z) < 0 || raceSlot(a.x, a.z) !== raceSlot(b.x, b.z) || Math.hypot(a.x - b.x, a.z - b.z) > GRAB.reach + 0.6) return;
    grabAt.set(client.sessionId, Date.now());
    stBump(p, 'raceGrab'); // 칭호 기록
    clientOf(String(sid))?.send('raceGrabbed', p.name);
  });
  return {
    gone(sid) { const r = roomOf(sid); if (r) remove(r, sid); grabAt.delete(sid); },
  };
}
