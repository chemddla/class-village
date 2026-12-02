// 파티 (서버): 만들기·초대·수락·탈퇴·해체·추방과 파티원 자리 알려 주기, 파티 사냥 보너스 계산 (규칙은 shared/party.js)
// 파티는 메모리에만 둔다 (서버가 다시 켜지거나 학생이 완전히 나가면 사라진다. 잠깐 끊겼다 다시 붙는 것은 그대로)
// 화면으로 보내는 것:
//   'party'    { leader: 파티장 sid, members: [[sid, 이름, 색 번호], …] } 또는 null (파티 없음)
//   'partyAsk' [초대한 파티장 sid, 파티장 이름] · 'partyPos' [[sid, x cm, z cm], …] (나 빼고) · 'partyMsg' 알림 글
import { fromCm, inField } from '../shared/world.js';
import { PARTY_MAX, PARTY_INVITE_REACH, PARTY_ASK_TIME, PARTY_POS_EVERY, PARTY_NEAR, partyBonus } from '../shared/party.js';

export function setupParty(room) {
  const parties = new Map(); // 파티 번호 → { leader: sid, members: [sid, …] (들어온 차례) }
  const partyOf = new Map(); // sid → 파티 번호
  const asks = new Map(); // 초대받은 sid → { from: 파티장 sid, id: 파티 번호, until: 시각 }
  let nextId = 0;
  const players = room.state.players;
  const clientOf = (sid) => room.clients.find((c) => c.sessionId === sid);
  const send = (sid, type, msg) => clientOf(sid)?.send(type, msg);
  const where = (p) => { const x = fromCm(p.x); const z = fromCm(p.z); return { x, z, field: inField(x, z) }; };

  // 파티원 모두에게 지금 파티 모습을 알린다
  function tell(id) {
    const pt = parties.get(id);
    if (!pt) return;
    const members = pt.members.map((sid) => { const p = players.get(sid); return [sid, p?.name ?? '?', p?.color ?? 0]; });
    for (const sid of pt.members) send(sid, 'party', { leader: pt.leader, members });
  }
  const msgAll = (id, text, except) => { for (const sid of parties.get(id)?.members ?? []) if (sid !== except) send(sid, 'partyMsg', text); };

  // 파티에서 빼기 (탈퇴·추방·완전히 나감). 파티장이 빠지면 남은 친구 중 가장 먼저 들어온 친구가 파티장
  function remove(sid) {
    const id = partyOf.get(sid);
    if (id === undefined) return;
    partyOf.delete(sid);
    const pt = parties.get(id);
    pt.members = pt.members.filter((s) => s !== sid);
    if (!pt.members.length) { parties.delete(id); return; }
    if (pt.leader === sid) {
      pt.leader = pt.members[0];
      msgAll(id, `👑 ${players.get(pt.leader)?.name ?? '친구'}님이 새 파티장이 되었어요`);
    }
    tell(id);
  }
  function disband(id) {
    const pt = parties.get(id);
    if (!pt) return;
    for (const sid of pt.members) { partyOf.delete(sid); send(sid, 'party', null); }
    parties.delete(id);
    for (const [sid, a] of asks) if (a.id === id) asks.delete(sid);
  }

  // 화면이 방에 붙을 때 (새로 고쳐 다시 붙어도) 지금 파티를 다시 묻는다
  room.onMessage('partyHello', (client) => {
    const id = partyOf.get(client.sessionId);
    if (id === undefined) send(client.sessionId, 'party', null);
    else tell(id);
  });

  room.onMessage('partyCreate', (client) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    if (!p) return;
    if (partyOf.has(sid)) { send(sid, 'partyMsg', '이미 파티에 들어 있어요'); return; }
    if (!where(p).field) { send(sid, 'partyMsg', '파티는 들판(사냥터)에서만 만들 수 있어요'); return; }
    const id = ++nextId;
    parties.set(id, { leader: sid, members: [sid] });
    partyOf.set(sid, id);
    asks.delete(sid);
    tell(id);
    send(sid, 'partyMsg', '👑 파티를 만들었어요! 친구에게 다가가 P 를 누르면 초대해요');
  });

  room.onMessage('partyInvite', (client, target) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    const q = typeof target === 'string' ? players.get(target) : null;
    const id = partyOf.get(sid);
    if (!p || !q || target === sid) return;
    const pt = parties.get(id);
    if (!pt || pt.leader !== sid) { send(sid, 'partyMsg', '파티장만 초대할 수 있어요'); return; }
    const a = where(p);
    const b = where(q);
    if (!a.field || !b.field) { send(sid, 'partyMsg', '들판(사냥터)에서만 초대할 수 있어요'); return; }
    if (Math.hypot(a.x - b.x, a.z - b.z) > PARTY_INVITE_REACH + 1) { send(sid, 'partyMsg', '친구에게 조금 더 다가가 주세요'); return; }
    if (partyOf.has(target)) { send(sid, 'partyMsg', `${q.name}님은 이미 파티에 들어 있어요`); return; }
    if (pt.members.length >= PARTY_MAX) { send(sid, 'partyMsg', `파티는 ${PARTY_MAX}명까지예요`); return; }
    const old = asks.get(target);
    if (old && old.from === sid && old.until > Date.now()) { send(sid, 'partyMsg', `${q.name}님의 대답을 기다리고 있어요`); return; }
    asks.set(target, { from: sid, id, until: Date.now() + PARTY_ASK_TIME * 1000 });
    send(target, 'partyAsk', [sid, p.name]);
    send(sid, 'partyMsg', `📨 ${q.name}님에게 파티 초대를 보냈어요`);
  });

  room.onMessage('partyAnswer', (client, m) => {
    const sid = client.sessionId;
    const q = players.get(sid);
    const a = asks.get(sid);
    if (!q || !Array.isArray(m) || !a || a.from !== m[0]) return;
    asks.delete(sid);
    const pt = parties.get(a.id);
    const leader = players.get(a.from);
    if (!pt || pt.leader !== a.from || a.until < Date.now()) { send(sid, 'partyMsg', '초대가 끝났어요'); return; }
    if (!m[1]) { send(a.from, 'partyMsg', `${q.name}님이 파티 초대를 거절했어요`); return; }
    if (partyOf.has(sid)) { send(sid, 'partyMsg', '이미 파티에 들어 있어요'); return; }
    if (pt.members.length >= PARTY_MAX) { send(sid, 'partyMsg', `파티가 꽉 찼어요 (${PARTY_MAX}명)`); return; }
    pt.members.push(sid);
    partyOf.set(sid, a.id);
    tell(a.id);
    msgAll(a.id, `🎉 ${q.name}님이 파티에 들어왔어요`, sid);
    send(sid, 'partyMsg', `🎉 ${leader?.name ?? '친구'}님의 파티에 들어갔어요`);
  });

  room.onMessage('partyLeave', (client) => {
    const sid = client.sessionId;
    const id = partyOf.get(sid);
    if (id === undefined) return;
    const name = players.get(sid)?.name ?? '친구';
    remove(sid);
    send(sid, 'party', null);
    send(sid, 'partyMsg', '파티에서 나왔어요');
    msgAll(id, `👋 ${name}님이 파티에서 나갔어요`);
  });

  room.onMessage('partyDisband', (client) => {
    const sid = client.sessionId;
    const id = partyOf.get(sid);
    const pt = parties.get(id);
    if (!pt) return;
    if (pt.leader !== sid) { send(sid, 'partyMsg', '파티 해체는 파티장만 할 수 있어요'); return; }
    msgAll(id, '파티가 해체되었어요');
    disband(id);
  });

  room.onMessage('partyKick', (client, target) => {
    const sid = client.sessionId;
    const id = partyOf.get(sid);
    const pt = parties.get(id);
    if (!pt || typeof target !== 'string' || target === sid) return;
    if (pt.leader !== sid) { send(sid, 'partyMsg', '추방은 파티장만 할 수 있어요'); return; }
    if (partyOf.get(target) !== id) return;
    const name = players.get(target)?.name ?? '친구';
    remove(target);
    send(target, 'party', null);
    send(target, 'partyMsg', '파티에서 내보내졌어요');
    msgAll(id, `${name}님을 파티에서 내보냈어요`);
  });

  // 작은 지도용: 파티원마다 다른 파티원의 자리 (멀리 있어도. 같은 맵인지는 화면이 가린다)
  room.clock.setInterval(() => {
    const now = Date.now();
    for (const [sid, a] of asks) if (a.until < now) asks.delete(sid);
    for (const pt of parties.values()) {
      if (pt.members.length < 2) continue;
      const pos = pt.members.map((sid) => { const p = players.get(sid); return p ? [sid, p.x, p.z] : null; }).filter(Boolean);
      for (const sid of pt.members) send(sid, 'partyPos', pos.filter((e) => e[0] !== sid));
    }
  }, PARTY_POS_EVERY);

  return {
    // 완전히 나간 학생 (다시 붙기를 기다리는 동안은 그대로 둔다)
    gone(sid) { asks.delete(sid); remove(sid); },
    // 몬스터를 쓰러뜨릴 때 sid 둘레(같은 들판, PARTY_NEAR m 안)에 있는 같은 파티 친구 수에 따른 보너스 배수
    bonus(sid) {
      const pt = parties.get(partyOf.get(sid));
      const p = players.get(sid);
      if (!pt || !p) return partyBonus(0);
      const me = where(p);
      let n = 0;
      for (const o of pt.members) {
        const q = o !== sid && players.get(o);
        if (!q) continue;
        const w = where(q);
        if (w.field === me.field && Math.hypot(w.x - me.x, w.z - me.z) <= PARTY_NEAR) n++;
      }
      return partyBonus(n);
    },
  };
}
