// 파티 (서버): 만들기·초대·수락·탈퇴·해체·추방과 파티원 자리 알려 주기, 파티 사냥 보너스 계산 (규칙은 shared/party.js)
// 파티는 메모리에만 둔다 (서버가 다시 켜지거나 학생이 완전히 나가면 사라진다. 잠깐 끊겼다 다시 붙는 것은 그대로)
// 화면으로 보내는 것:
//   'party'    { leader: 파티장 sid, members: [[sid, 이름, 색 번호], …], mercs: [[용병 번호, 함께 싸우는 학생 sid, 남은 ms], …], camp: [몬스터 러시에 함께 온 용병 번호, …], auto: 용병과 단둘이라 다른 파티에 갈 수 있다 } 또는 null (파티 없음)
//   'partyAsk' [초대한 파티장 sid, 파티장 이름] · 'partyReq' [가입 신청한 sid, 이름] (파티장에게) · 'partyList' [[파티 번호, 파티장 sid, [[sid, 이름, 색], …]], …]
//   'partyPos' [[sid, x cm, z cm, 체력 %, 보호막 %], …] (나 빼고) · 'partyMsg' 알림 글
//   'partyBuff' [sid, [[스킬 이름, 남은 ms], …]] (파티원의 버프가 바뀔 때)
// 화면에서 받는 것: 'partyHp' [내 체력 % (0~100), 보호막 % (최대 체력에 견준 양, 100 을 넘을 수 있다)] (둘 다 화면이 셈한다. 파티원 미니 체력바용)
//   'partyBuff' [[스킬 이름, 남은 ms], …] 내게 걸린 버프 (끝나는 때는 화면이 센다. 담아 두지 않고 전하기만: 파티가 바뀌면 화면들이 다시 보낸다)
import { SKILLS, fromCm, inField } from '../shared/world.js';
import { PARTY_MAX, PARTY_ASK_TIME, PARTY_POS_EVERY, PARTY_NEAR, partyBonus } from '../shared/party.js';

export function setupParty(room) {
  // mercs: 동료로 들어온 고양이 용병 (server/mercteam.js). 학생 목록(members)을 쓰는 힐·던전과 섞이지 않게 따로 둔다 · auto: 용병 때문에 저절로 생긴 파티 (용병이 떠나면 없앤다)
  const parties = new Map(); // 파티 번호 → { leader: sid, members: [sid, …] (들어온 차례), mercs: [{ i, sid }, …], auto }
  const partyOf = new Map(); // sid → 파티 번호
  const asks = new Map(); // 초대받은 sid → { from: 파티장 sid, id: 파티 번호, until: 시각 }
  const reqs = new Map(); // 가입 신청한 sid → { id: 파티 번호, until: 시각 } (파티장이 받아 주면 들어간다)
  const hpOf = new Map(); // sid → 체력 % (화면이 알려 준 것. 파티원 미니 체력바용)
  const shOf = new Map(); // sid → 보호막 % (hpOf 와 같이 온다)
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
    const mercs = pt.mercs.map(({ i, sid }) => [i, sid, Math.max(0, (room.mercTeam?.until(i) ?? 0) - Date.now())]);
    for (const sid of pt.members) send(sid, 'party', { leader: pt.leader, members, mercs, camp: campOf(pt.members).map(([, i]) => i), auto: alone(pt) });
  }
  // 용병 몇을 파티에서 돌려보낸다 (mercteam.js 의 end 가 mercOut 을 불러 칸을 비운다)
  const dropMercs = (pt, list, why) => { for (const m of [...list]) { pt.mercs = pt.mercs.filter((o) => o !== m); room.mercTeam?.end(m.i, why); } };
  // 용병 때문에 저절로 생겨 아직 혼자인 파티: 친구에게는 파티가 없는 것과 같다 (초대도 받고 다른 파티에도 들어간다)
  const alone = (pt) => !!pt?.auto && pt.members.length < 2;
  const busy = (sid) => partyOf.has(sid) && !alone(parties.get(partyOf.get(sid)));
  // 몬스터 러시에 함께 온 용병 [[야영지, 용병 번호], …]: 담아 두지 않고 파티원이 선 야영지의 판에서 바로 읽는다 (나가거나 판이 끝나면 저절로 빠진다)
  const campOf = (sids) => [...new Map(sids.map((sid) => room.rush?.mercOf(sid)).filter(Boolean)).entries()];
  const full = (pt) => pt.members.length + pt.mercs.length + campOf(pt.members).length;
  // 친구가 한 명 더 들어올 자리가 없으면 그 까닭(글), 있으면 null. 사냥터의 용병은 비켜 주지만 러시의 용병은 판이 끝날 때까지 자리를 지킨다
  const noSeat = (pt, sid) => {
    const camp = campOf([...pt.members, sid]).length;
    return pt.members.length < PARTY_MAX - camp ? null : camp ? '몬스터 러시를 함께하는 용병까지 파티 자리가 꽉 찼어요' : `파티 자리가 꽉 찼어요 (${PARTY_MAX}명)`;
  };
  const autoParty = (sid) => { parties.set(++nextId, { leader: sid, members: [sid], mercs: [], auto: true }); partyOf.set(sid, nextId); };
  // 러시의 용병과 파티를 맞춘다: 용병과 함께 싸우는 학생은 늘 파티다 (없으면 저절로 만든다). 용병이 오거나 떠나면 화면에 알린다
  function campSync() {
    for (const sid of room.rush?.mercSids() ?? []) if (!partyOf.has(sid)) autoParty(sid);
    for (const [id, pt] of parties) {
      const camp = campOf(pt.members), key = camp.join('|');
      if (key === (pt.camp ?? '')) continue;
      pt.camp = key;
      for (const m of [...pt.mercs]) if (room.rush.mercOf(m.sid)) dropMercs(pt, [m], camp.some(([, i]) => i === m.i) ? 'join' : 'rush'); // 사냥터에서 따라온 용병은 러시 용병과 바꾼다 (같은 용병이면 그대로 함께 온 셈)
      const over = full(pt) - PARTY_MAX;
      if (over > 0) dropMercs(pt, pt.mercs.slice(-over), 'seat');
      if (!key && alone(pt) && !pt.mercs.length) disband(id); else tell(id);
    }
  }
  const msgAll = (id, text, except) => { for (const sid of parties.get(id)?.members ?? []) if (sid !== except) send(sid, 'partyMsg', text); };

  // 파티에서 빼기 (탈퇴·추방·완전히 나감). 파티장이 빠지면 남은 친구 중 가장 먼저 들어온 친구가 파티장
  function remove(sid) {
    const id = partyOf.get(sid);
    if (id === undefined) return;
    partyOf.delete(sid);
    const pt = parties.get(id);
    pt.members = pt.members.filter((s) => s !== sid);
    dropMercs(pt, pt.mercs.filter((m) => m.sid === sid), 'party'); // 그 학생을 따라온 용병도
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
    dropMercs(pt, pt.mercs, 'party');
  }
  // 파티에 넣기 (초대 수락·가입 신청 받아 줌)
  function join(sid, id) {
    const pt = parties.get(id);
    if (!pt) return;
    if (busy(sid) || partyOf.get(sid) === id) { send(sid, 'partyMsg', '이미 파티에 들어 있어요'); return; }
    const no = noSeat(pt, sid);
    if (no) { send(sid, 'partyMsg', no); return; }
    const own = partyOf.get(sid), bring = parties.get(own)?.mercs ?? []; // 용병과 단둘이던 파티는 접고 용병도 함께 옮겨 온다
    if (own !== undefined) { parties.get(own).mercs = []; parties.delete(own); for (const [s, r] of reqs) if (r.id === own) reqs.delete(s); }
    pt.members.push(sid);
    pt.auto = false;
    partyOf.set(sid, id);
    asks.delete(sid);
    reqs.delete(sid);
    pt.mercs.push(...bring);
    const over = Math.max(full(pt) - PARTY_MAX, pt.mercs.length - (room.mercTeam?.max() ?? 0));
    if (over > 0) dropMercs(pt, pt.mercs.slice(-over), 'seat'); // 자리는 친구가 먼저 · 용병 수가 넘쳐도 나중에 온 용병이 비켜 준다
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
    const [n, sh] = [v].flat().map((e) => Math.round(Number(e))); // 새로 고치지 않은 화면은 체력만 숫자로 보낸다
    if (!Number.isFinite(n)) return;
    hpOf.set(client.sessionId, Math.max(0, Math.min(100, n)));
    shOf.set(client.sessionId, Number.isFinite(sh) ? Math.max(0, Math.min(999, sh)) : 0);
  });

  room.onMessage('partyBuff', (client, v) => {
    const sid = client.sessionId, pt = parties.get(partyOf.get(sid));
    if (!pt || !Array.isArray(v)) return;
    const list = [];
    for (const [id, left] of v.slice(0, 20).filter(Array.isArray)) {
      const max = id === 'tune' ? 0 : typeof id === 'string' && Object.hasOwn(SKILLS, id) ? SKILLS[id].dur * 1000 : NaN; // tune: 신나는 가락 (남은 시간이 없는 오라)
      const ms = Math.min(max, Math.round(Number(left)));
      if (ms > 0 || max === 0) list.push([id, ms > 0 ? ms : 0]);
    }
    for (const o of pt.members) if (o !== sid) send(o, 'partyBuff', [sid, list]);
  });

  room.onMessage('partyCreate', (client) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    if (!p) return;
    if (partyOf.has(sid)) { send(sid, 'partyMsg', '이미 파티에 들어 있어요'); return; }
    const id = ++nextId;
    parties.set(id, { leader: sid, members: [sid], mercs: [] });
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
    if (busy(target)) { send(sid, 'partyMsg', `${q.name}님은 벌써 다른 파티에 있어요`); return; }
    const no = noSeat(pt, target);
    if (no) { send(sid, 'partyMsg', no); return; }
    const old = asks.get(target);
    if (old && old.from === sid && old.until > Date.now()) { send(sid, 'partyMsg', `${q.name}님이 고르는 중이에요. 조금만 기다려요`); return; }
    pt.auto = false; // 친구를 부른 파티는 용병이 떠나도 남는다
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
    if (busy(sid)) { send(sid, 'partyMsg', '이미 파티에 들어 있어서 다른 파티에 들어갈 수 없어요'); return; }
    if (!pt) { send(sid, 'partyMsg', '그 파티는 이제 없어요'); return; }
    const no = noSeat(pt, sid);
    if (no) { send(sid, 'partyMsg', no); return; }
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
    send(client.sessionId, 'partyList', [...parties].filter(([, pt]) => !alone(pt)).map(([id, pt]) => [id, pt.leader, pt.members.map((s) => { const p = players.get(s); return [s, p?.name ?? '?', p?.color ?? 0]; })]));
  });

  // 러시 용병과 단둘이면 러시를 마칠 때까지 파티를 그만둘 수 없다
  function campAlone(sid) {
    if (parties.get(partyOf.get(sid))?.members.length !== 1 || !room.rush?.mercOf(sid)) return false;
    send(sid, 'partyMsg', '용병과의 파티는 몬스터 러시가 끝나면 저절로 끝나요');
    return true;
  }
  room.onMessage('partyLeave', (client) => {
    const sid = client.sessionId;
    const id = partyOf.get(sid);
    if (id === undefined) return;
    if (campAlone(sid)) return;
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
    if (campAlone(sid)) return;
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
    campSync();
    for (const pt of parties.values()) {
      if (pt.members.length < 2) continue;
      const pos = pt.members.map((sid) => { const p = players.get(sid); return p ? [sid, p.x, p.z, hpOf.get(sid) ?? 100, shOf.get(sid) ?? 0] : null; }).filter(Boolean);
      for (const sid of pt.members) send(sid, 'partyPos', pos.filter((e) => e[0] !== sid));
    }
  }, PARTY_POS_EVERY);

  return {
    // 완전히 나간 학생 (다시 붙기를 기다리는 동안은 그대로 둔다)
    gone(sid) { asks.delete(sid); reqs.delete(sid); hpOf.delete(sid); shOf.delete(sid); remove(sid); },
    // 같은 파티 친구 sid 들 모두 (나 빼고, 어디 있든)
    members(sid) { return (parties.get(partyOf.get(sid))?.members ?? []).filter((o) => o !== sid); },
    leader(sid) { return parties.get(partyOf.get(sid))?.leader ?? null; }, // 그 학생 파티의 파티장 sid (파티가 없으면 null · 몬스터 러시 출발에 쓴다)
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
    // 몬스터를 쓰러뜨릴 때 둘레에 파티 친구가 있는지에 따른 보너스 배수 (나나 곁의 친구를 따라온 용병도 한 명으로 센다: 사냥터에서만)
    bonus(sid) {
      const mates = this.mates(sid), pt = parties.get(partyOf.get(sid)), p = players.get(sid);
      const hunting = pt?.mercs.length && p && room.mercTeam?.ground(sid); // 열린 사냥터 모두 (새 사냥터가 열리면 저절로 들어간다)
      return partyBonus(mates.length + (hunting ? pt.mercs.filter((m) => m.sid === sid || mates.includes(m.sid)).length : 0));
    },
    // ── 고양이 용병 (server/mercteam.js) ──
    // 이 학생 파티에 용병이 들어갈 자리가 있나 (max: 한 파티에 들어가는 용병 수)
    mercRoom(sid, max) { if (room.rush?.mercOf(sid)) return false; const pt = parties.get(partyOf.get(sid)); return !pt || (pt.mercs.length < max && full(pt) < PARTY_MAX); },
    // 용병이 들어온다: 파티가 없으면 저절로 만든다
    mercIn(sid, i, max) {
      if (!players.has(sid) || !this.mercRoom(sid, max)) return false;
      if (!partyOf.has(sid)) autoParty(sid);
      parties.get(partyOf.get(sid)).mercs.push({ i, sid });
      return true;
    },
    campSync, // 러시의 용병이 오거나 떠남 (server/rush.js)
    mercTell(sid) { tell(partyOf.get(sid)); },
    // 용병이 떠났다: 용병 때문에 생긴 혼자 파티면 함께 없앤다
    mercOut(i) {
      for (const [id, pt] of parties) {
        if (!pt.mercs.some((m) => m.i === i)) continue;
        pt.mercs = pt.mercs.filter((m) => m.i !== i);
        if (alone(pt) && !pt.mercs.length && !campOf(pt.members).length) disband(id); else tell(id);
      }
    },
    leads(sid, other) { const id = partyOf.get(sid); return id !== undefined && parties.get(id).leader === sid && partyOf.get(other) === id; }, // sid 가 other 의 파티장인가
  };
}
