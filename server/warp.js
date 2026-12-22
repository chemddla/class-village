// 순간이동 (포탈·던전·대결·경주·집·레이드 공통): 낚시를 그만두고, 이동 검사가 튕기지 않게 마지막 자리도 고친 뒤 화면에 알린다
import { toCm } from '../shared/world.js';

export function warpTo(room, client, p, x, z) {
  room.stopFishing?.(client.sessionId);
  p.x = toCm(x);
  p.z = toCm(z);
  room.last?.set(client.sessionId, { x, z, t: Date.now() });
  client.send('fix', [p.x, p.z]);
}
