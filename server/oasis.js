// 사막 이정표와 낙타 (자리는 shared/desert.js STOPS)
//   학생 → 서버  oasisGet · oasisGo: 이정표 번호 (가 본 오아시스나 입구로) · camel: 1 타기 · 0 내리기
//   서버 → 학생  oasis: [가 본 오아시스 비트, 방금 처음 간 오아시스 번호 또는 -1] · camel: 1 태워 줌 · 0 내렸음
// 가 본 오아시스는 who.oa 에 두고 캐릭터에 저장한다. 낙타는 저장하지 않는다 (내리거나 사막을 나가면 끝)
import { ANIM, fromCm } from '../shared/world.js';
import { OASES, STOPS, CAMEL, inDesert, stopNear, stopOpen, stopArrive } from '../shared/desert.js';
import { inDungeon } from '../shared/dungeon.js';
import { warpTo } from './warp.js';

export const cleanOasis = (v) => (Number.isInteger(v) && v > 0 ? v & ((1 << OASES.length) - 1) : 0);
const GRACE = 1500; // 태워 준 뒤 이만큼(ms)은 아직 타기 전 동작이 와도 내린 것으로 보지 않는다

export function setupOasis(room) {
  const riding = new Map(); // sid → 탄 때
  const at = (p) => [fromCm(p.x), fromCm(p.z)];
  const player = (client) => { const p = room.state.players.get(client.sessionId); return p && !p.cuff && room.party.hp(client.sessionId) > 0 ? p : null; };
  const tell = (client, k = -1) => client.send('oasis', [room.who.get(client.sessionId)?.oa ?? 0, k]);

  room.clock.setInterval(() => {
    for (const client of room.clients) {
      const p = room.state.players.get(client.sessionId), w = room.who.get(client.sessionId);
      if (!p || !w) continue;
      const [x, z] = at(p);
      if (!inDesert(x, z) || inDungeon(x, z)) { riding.delete(client.sessionId); continue; }
      const k = OASES.findIndex((o) => Math.hypot(o.x - x, o.z - z) < o.r || STOPS[stopNear(x, z, 4)]?.id === o.id); // 풀밭에 들어서거나 그 오아시스 이정표 앞에 서면
      if (k < 0 || (w.oa ?? 0) & (1 << k)) continue;
      w.oa = (w.oa ?? 0) | (1 << k);
      tell(client, k);
    }
  }, 1000);

  room.onMessage('oasisGet', (client) => tell(client));
  room.onMessage('oasisGo', (client, k) => {
    const p = player(client);
    if (!p || !Number.isInteger(k) || !stopOpen(k, room.who.get(client.sessionId)?.oa ?? 0)) return;
    const from = stopNear(...at(p), 3.4);
    if (from < 0 || from === k || !STOPS[from].sign) return;
    riding.delete(client.sessionId);
    const to = stopArrive(k);
    warpTo(room, client, p, to.x, to.z);
  });
  room.onMessage('camel', (client, on) => {
    if (!on) { riding.delete(client.sessionId); return; }
    const p = player(client), k = p ? stopNear(...at(p), 3.4) : -1;
    if (k < 0 || !STOPS[k].camel) return;
    riding.set(client.sessionId, Date.now());
    client.send('camel', 1);
  });

  return {
    // 이동 소식('m')마다: 지금 낙타를 타고 있나. 낙타 동작이 아니면(공격·맞음) 내린 것이다
    step(sid, anim) {
      const t = riding.get(sid);
      if (t === undefined) return false;
      if (anim !== ANIM.CAMEL && Date.now() - t > GRACE) { riding.delete(sid); room.clients.find((c) => c.sessionId === sid)?.send('camel', 0); return false; }
      return true;
    },
    speed: CAMEL.speed,
    gone(sid) { riding.delete(sid); },
  };
}
