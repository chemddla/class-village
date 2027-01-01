// 사막 이정표와 낙타 (자리는 shared/desert.js STOPS) · 설산 이정표와 썰매 (shared/mountain.js MOUNT_STOPS)
//   학생 → 서버  oasisGet · oasisGo: 이정표 번호 (가 본 오아시스나 입구로) · camel: 1 타기 · 0 내리기
//                restGo: 설산 이정표 번호 · sled: 1 타기 · 0 내리기
//   서버 → 학생  oasis: [가 본 오아시스 비트, 방금 처음 간 오아시스 번호 또는 -1] · camel: 1 태워 줌 · 0 내렸음
//                rest: [가 본 쉼터 비트, 방금 처음 간 쉼터 번호 또는 -1] · sled: 1 · 0
// 가 본 오아시스는 who.oa, 가 본 쉼터는 who.mr 에 두고 캐릭터에 저장한다. 낙타·썰매는 저장하지 않는다 (내리거나 그 사냥터를 나가면 끝)
import { ANIM, fromCm } from '../shared/world.js';
import { OASES, STOPS, CAMEL, inDesert, stopNear, stopOpen, stopArrive } from '../shared/desert.js';
import { RESTS, MOUNT_STOPS, inMount, mstopNear, mstopOpen, mstopArrive } from '../shared/mountain.js';
import { inDungeon } from '../shared/dungeon.js';
import { warpTo } from './warp.js';

export const cleanOasis = (v) => (Number.isInteger(v) && v > 0 ? v & ((1 << OASES.length) - 1) : 0);
export const cleanRests = (v) => (Number.isInteger(v) && v > 0 ? v & ((1 << RESTS.length) - 1) : 0);
const GRACE = 1500; // 태워 준 뒤 이만큼(ms)은 아직 타기 전 동작이 와도 내린 것으로 보지 않는다

export function setupOasis(room) {
  const riding = new Map(); // sid → { t 탄 때, a 타는 동작 (ANIM.CAMEL · ANIM.SLED) }
  const at = (p) => [fromCm(p.x), fromCm(p.z)];
  const player = (client) => { const p = room.state.players.get(client.sessionId); return p && !p.cuff && room.party.hp(client.sessionId) > 0 ? p : null; };
  const tell = (client, k = -1) => client.send('oasis', [room.who.get(client.sessionId)?.oa ?? 0, k]);
  const tellRest = (client, k = -1) => client.send('rest', [room.who.get(client.sessionId)?.mr ?? 0, k]);
  const word = (a) => (a === ANIM.SLED ? 'sled' : 'camel');
  const off = (sid) => riding.delete(sid);

  room.clock.setInterval(() => {
    for (const client of room.clients) {
      const p = room.state.players.get(client.sessionId), w = room.who.get(client.sessionId);
      if (!p || !w) continue;
      const [x, z] = at(p), r = riding.get(client.sessionId);
      if (inDungeon(x, z)) { off(client.sessionId); continue; }
      if (inMount(x, z)) {
        if (r && r.a !== ANIM.SLED) off(client.sessionId);
        const k = RESTS.findIndex((o) => Math.hypot(o.x - x, o.z - z) < o.r || MOUNT_STOPS[mstopNear(x, z, 4)]?.id === o.id); // 쉼터에 들어서거나 그 쉼터 이정표 앞에 서면
        if (k < 0 || (w.mr ?? 0) & (1 << k)) continue;
        w.mr = (w.mr ?? 0) | (1 << k);
        tellRest(client, k);
        continue;
      }
      if (!inDesert(x, z)) { off(client.sessionId); continue; }
      if (r && r.a !== ANIM.CAMEL) off(client.sessionId);
      const k = OASES.findIndex((o) => Math.hypot(o.x - x, o.z - z) < o.r || STOPS[stopNear(x, z, 4)]?.id === o.id); // 풀밭에 들어서거나 그 오아시스 이정표 앞에 서면
      if (k < 0 || (w.oa ?? 0) & (1 << k)) continue;
      w.oa = (w.oa ?? 0) | (1 << k);
      tell(client, k);
    }
  }, 1000);

  room.onMessage('oasisGet', (client) => { tell(client); tellRest(client); });
  room.onMessage('oasisGo', (client, k) => {
    const p = player(client);
    if (!p || !Number.isInteger(k) || !stopOpen(k, room.who.get(client.sessionId)?.oa ?? 0)) return;
    const from = stopNear(...at(p), 3.4);
    if (from < 0 || from === k || !STOPS[from].sign) return;
    off(client.sessionId);
    const to = stopArrive(k);
    warpTo(room, client, p, to.x, to.z);
  });
  room.onMessage('camel', (client, on) => {
    if (!on) { off(client.sessionId); return; }
    const p = player(client), k = p ? stopNear(...at(p), 3.4) : -1;
    if (k < 0 || !STOPS[k].camel) return;
    riding.set(client.sessionId, { t: Date.now(), a: ANIM.CAMEL });
    client.send('camel', 1);
  });
  room.onMessage('restGo', (client, k) => {
    const p = player(client);
    if (!p || !Number.isInteger(k) || !mstopOpen(k, room.who.get(client.sessionId)?.mr ?? 0)) return;
    const from = mstopNear(...at(p), 3.4);
    if (from < 0 || from === k) return;
    off(client.sessionId);
    const to = mstopArrive(k);
    warpTo(room, client, p, to.x, to.z);
  });
  room.onMessage('sled', (client, on) => {
    if (!on) { off(client.sessionId); return; }
    const p = player(client), k = p ? mstopNear(...at(p), 3.4) : -1;
    if (k < 0 || !MOUNT_STOPS[k].sled) return;
    riding.set(client.sessionId, { t: Date.now(), a: ANIM.SLED });
    client.send('sled', 1);
  });

  return {
    // 이동 소식('m')마다: 지금 타고 있는 동작 번호 (안 탔으면 0). 그 동작이 아니면(공격·맞음) 내린 것이다
    step(sid, anim) {
      const r = riding.get(sid);
      if (!r) return 0;
      if (anim !== r.a && Date.now() - r.t > GRACE) { off(sid); room.clients.find((c) => c.sessionId === sid)?.send(word(r.a), 0); return 0; }
      return r.a;
    },
    speed: CAMEL.speed,
    gone(sid) { off(sid); },
  };
}
