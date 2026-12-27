// 파티 (서버): 만들기·초대·수락·탈퇴·해체·추방과 파티원 자리 알려 주기, 파티 사냥 보너스 계산 (규칙은 shared/party.js)
// 파티는 메모리에만 둔다 (서버가 다시 켜지거나 학생이 완전히 나가면 사라진다. 잠깐 끊겼다 다시 붙는 것은 그대로)
// 화면으로 보내는 것:
//   'party'    { leader: 파티장 sid, members: [[sid, 이름, 색 번호], …] } 또는 null (파티 없음)
//   'partyAsk' [초대한 파티장 sid, 파티장 이름] · 'partyReq' [가입 신청한 sid, 이름] (파티장에게) · 'partyList' [[파티 번호, 파티장 sid, [[sid, 이름, 색], …]], …]
//   'partyPos' [[sid, x cm, z cm, 체력 %], …] (나 빼고) · 'partyMsg' 알림 글
// 화면에서 받는 것: 'partyHp' 내 체력 % (0~100, 체력은 화면이 셈한다. 파티원 미니 체력바용)
import { fromCm, inField } from '../shared/world.js';
import { PARTY_MAX, PARTY_ASK_TIME, PARTY_POS_EVERY, PARTY_NEAR, partyBonus } from '../shared/party.js';

export function setupParty(room) {
  const parties = new Map(); // 파티 번호 → { leader: sid, members: [sid, …] (들어온 차례) }
  const partyOf = new Map(); // sid → 파티 번호
  const asks = new Map(); // 초대받은 sid → { from: 파티장 sid, id: 파티 번호, until: 시각 }
  const reqs = new Map(); // 가입 신청한 sid → { id: 파티 번호, until: 시각 } (파티장이 받아 주면 들어간다)
  const hpOf = new Map(); // sid → 체력 % (화면이 알려 준 것. 파티원 미니 체력바용)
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
      msgAll(id, `이제 ${players.get(pt.leader)?.name ?? '친구'}님이 파티장이에요`);
    }
    tell(id);
  }
  function disband(id) {
    const pt = parties.get(id);
    if (!pt) return;
    for (const sid of pt.members) { partyOf.delete(sid); send(sid, 'party', null); }
    parties.delete(id);
    for (const [sid, a] of asks) if (a.id === id) asks.delete(sid);
    for (const [sid, r] of reqs) if (r.id === id) reqs.delete(sid);
  }
  // 파티에 넣기 (초대 수락·가입 신청 받아 줌)
  function join(sid, id) {
    const pt = parties.get(id);
    if (!pt) return;
    if (partyOf.has(sid)) { send(sid, 'partyMsg', '이미 파티에 들어 있어요'); return; }
    if (pt.members.length >= PARTY_MAX) { send(sid, 'partyMsg', `파티 자리가 꽉 찼어요 (${PARTY_MAX}명)`); return; }
    pt.members.push(sid);
    partyOf.set(sid, id);
    asks.delete(sid);
    reqs.delete(sid);
    tell(id);
    msgAll(id, `${players.get(sid)?.name ?? '친구'}님이 파티에 들어왔어요`, sid);
    send(sid, 'partyMsg', `${players.get(pt.leader)?.name ?? '친구'}님의 파티에 들어갔어요!`);
  }

  // 화면이 방에 붙을 때 (새로 고쳐 다시 붙어도) 지금 파티를 다시 묻는다
  room.onMessage('partyHello', (client) => {
    const id = partyOf.get(client.sessionId);
    if (id === undefined) send(client.sessionId, 'party', null);
    else tell(id);
  });

  // 내 체력 % (파티에 있거나, 체력을 채워 주는 용병 곁에 있을 때 화면이 보낸다)
  room.onMessage('partyHp', (client, v) => {
    const n = Math.round(Number(v));
    if (Number.isFinite(n)) hpOf.set(client.sessionId, Math.max(0, Math.min(100, n)));
  });

  room.onMessage('partyCreate', (client) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    if (!p) return;
    if (partyOf.has(sid)) { send(sid, 'partyMsg', '이미 파티에 들어 있어요'); return; }
    const id = ++nextId;
    parties.set(id, { leader: sid, members: [sid] });
    partyOf.set(sid, id);
    asks.delete(sid);
    tell(id);
    send(sid, 'partyMsg', '파티를 만들었어요!\n친구를 우클릭하거나 바로 옆에서 P를 누르면 초대해요');
  });

  room.onMessage('partyInvite', (client, target) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    const q = typeof target === 'string' ? players.get(target) : null;
    const id = partyOf.get(sid);
    if (!p || !q || target === sid) return;
    const pt = parties.get(id);
    if (!pt || pt.leader !== sid) { send(sid, 'partyMsg', '친구 초대는 파티장만 할 수 있어요'); return; }
    if (where(p).field !== where(q).field) { send(sid, 'partyMsg', '같은 곳에 있는 친구만 초대할 수 있어요'); return; } // 우클릭은 보이는 친구면 멀어도 된다
    if (partyOf.has(target)) { send(sid, 'partyMsg', `${q.name}님은 벌써 다른 파티에 있어요`); return; }
    if (pt.members.length >= PARTY_MAX) { send(sid, 'partyMsg', `파티에는 ${PARTY_MAX}명까지만 들어갈 수 있어요`); return; }
    const old = asks.get(target);
    if (old && old.from === sid && old.until > Date.now()) { send(sid, 'partyMsg', `${q.name}님이 고르는 중이에요. 조금만 기다려요`); return; }
    asks.set(target, { from: sid, id, until: Date.now() + PARTY_ASK_TIME * 1000 });
    send(target, 'partyAsk', [sid, p.name]);
    send(sid, 'partyMsg', `${q.name}님에게 초대를 보냈어요`);
  });

  room.onMessage('partyAnswer', (client, m) => {
    const sid = client.sessionId;
    const q = players.get(sid);
    const a = asks.get(sid);
    if (!q || !Array.isArray(m) || !a || a.from !== m[0]) return;
    asks.delete(sid);
    const pt = parties.get(a.id);
    if (!pt || pt.leader !== a.from || a.until < Date.now()) { send(sid, 'partyMsg', '초대 시간이 지났어요'); return; }
    if (!m[1]) { send(a.from, 'partyMsg', `${q.name}님은 다음에 함께한대요`); return; }
    join(sid, a.id);
  });

  // 가입 신청: target 은 파티 번호(파티 목록) 또는 그 파티에 든 친구 sid(우클릭). 파티장에게 묻는다
  room.onMessage('partyJoin', (client, target) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    const id = typeof target === 'number' ? target : typeof target === 'string' ? partyOf.get(target) : undefined;
    const pt = parties.get(id);
    if (!p) return;
    if (partyOf.has(sid)) { send(sid, 'partyMsg', '이미 파티에 들어 있어서 다른 파티에 들어갈 수 없어요'); return; }
    if (!pt) { send(sid, 'partyMsg', '그 파티는 이제 없어요'); return; }
    if (pt.members.length >= PARTY_MAX) { send(sid, 'partyMsg', `파티 자리가 꽉 찼어요 (${PARTY_MAX}명)`); return; }
    const old = reqs.get(sid);
    if (old && old.id === id && old.until > Date.now()) { send(sid, 'partyMsg', '파티장이 고르는 중이에요. 조금만 기다려요'); return; }
    reqs.set(sid, { id, until: Date.now() + PARTY_ASK_TIME * 1000 });
    send(pt.leader, 'partyReq', [sid, p.name]);
    send(sid, 'partyMsg', `${players.get(pt.leader)?.name ?? '파티장'}님에게 가입 신청을 보냈어요`);
  });

  // 파티장의 답: [신청한 sid, 받아 줌?]
  room.onMessage('partyReqAnswer', (client, m) => {
    if (!Array.isArray(m) || typeof m[0] !== 'string') return;
    const sid = m[0];
    const r = reqs.get(sid);
    const pt = r && parties.get(r.id);
    if (!pt || pt.leader !== client.sessionId) return;
    reqs.delete(sid);
    if (r.until < Date.now()) { send(client.sessionId, 'partyMsg', '가입 신청 시간이 지났어요'); return; }
    if (!m[1]) { send(sid, 'partyMsg', '파티장이 다음에 함께하재요'); return; }
    join(sid, r.id);
  });

  // 지금 있는 파티 목록 (메뉴 → 파티 · 친구 우클릭 메뉴가 묻는다)
  room.onMessage('partyList', (client) => {
    send(client.sessionId, 'partyList', [...parties].map(([id, pt]) => [id, pt.leader, pt.members.map((s) => { const p = players.get(s); return [s, p?.name ?? '?', p?.color ?? 0]; })]));
  });

  room.onMessage('partyLeave', (client) => {
    const sid = client.sessionId;
    const id = partyOf.get(sid);
    if (id === undefined) return;
    const name = players.get(sid)?.name ?? '친구';
    remove(sid);
    send(sid, 'party', null);
    send(sid, 'partyMsg', '파티에서 나왔어요');
    msgAll(id, `${name}님이 파티에서 나갔어요`);
  });

  room.onMessage('partyDisband', (client) => {
    const sid = client.sessionId;
    const id = partyOf.get(sid);
    const pt = parties.get(id);
    if (!pt) return;
    if (pt.leader !== sid) { send(sid, 'partyMsg', '파티 없애기는 파티장만 할 수 있어요'); return; }
    msgAll(id, '파티가 없어졌어요');
    disband(id);
  });

  room.onMessage('partyKick', (client, target) => {
    const sid = client.sessionId;
    const id = partyOf.get(sid);
    const pt = parties.get(id);
    if (!pt || typeof target !== 'string' || target === sid) return;
    if (pt.leader !== sid) { send(sid, 'partyMsg', '내보내기는 파티장만 할 수 있어요'); return; }
    if (partyOf.get(target) !== id) return;
    const name = players.get(target)?.name ?? '친구';
    remove(target);
    send(target, 'party', null);
    send(target, 'partyMsg', '파티장이 나를 파티에서 내보냈어요');
    msgAll(id, `${name}님을 파티에서 내보냈어요`);
  });

  // 작은 지도·미니 체력바용: 파티원마다 다른 파티원의 자리와 체력 (멀리 있어도. 같은 맵인지는 화면이 가린다)
  room.clock.setInterval(() => {
    const now = Date.now();
    for (const [sid, a] of asks) if (a.until < now) asks.delete(sid);
    for (const [sid, r] of reqs) if (r.until < now) reqs.delete(sid);
    for (const pt of parties.values()) {
      if (pt.members.length < 2) continue;
      const pos = pt.members.map((sid) => { const p = players.get(sid); return p ? [sid, p.x, p.z, hpOf.get(sid) ?? 100] : null; }).filter(Boolean);
      for (const sid of pt.members) send(sid, 'partyPos', pos.filter((e) => e[0] !== sid));
    }
  }, PARTY_POS_EVERY);

  return {
    // 완전히 나간 학생 (다시 붙기를 기다리는 동안은 그대로 둔다)
    gone(sid) { asks.delete(sid); reqs.delete(sid); hpOf.delete(sid); remove(sid); },
    // 같은 파티 친구 sid 들 모두 (나 빼고, 어디 있든)
    members(sid) { return (parties.get(partyOf.get(sid))?.members ?? []).filter((o) => o !== sid); },
    hp(sid) { return hpOf.get(sid) ?? 100; }, // 체력 % (0 이면 쓰러져 있음)
    // sid 둘레(같은 맵, PARTY_NEAR m 안)에 있는 같은 파티 친구 sid 들 (나 빼고)
    mates(sid) {
      const pt = parties.get(partyOf.get(sid));
      const p = players.get(sid);
      if (!pt || !p) return [];
      const me = where(p);
      return pt.members.filter((o) => {
        const q = o !== sid && players.get(o);
        if (!q) return false;
        const w = where(q);
        return w.field === me.field && Math.hypot(w.x - me.x, w.z - me.z) <= PARTY_NEAR;
      });
    },
    // 몬스터를 쓰러뜨릴 때 둘레에 파티 친구가 있는지에 따른 보너스 배수
    bonus(sid) { return partyBonus(this.mates(sid).length); },
  };
}
