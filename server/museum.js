// 박물관 (서버): 박물관 안에서 museumGive [물건 id] → 가방에서 하나 빼고 반 박물관에 전시 (규칙은 shared/museum.js)
// 화면과 주고받는 것:
//   학생 → 서버  museumGive: 물건 id (박물관 안에서, 나비에게 말을 걸거나 무인 기증함)
//   서버 → 학생  village: v.museum 이 바뀌면 마을 전체를 모두에게 · museumOk: 물건 id (낸 학생에게) · buildNo: 못 낸 까닭
import { fromCm } from '../shared/world.js';
import { roomAt, MUSEUM_LOT } from '../shared/house.js';
import { buildLevel } from '../shared/ages.js';
import { WINGS, wingOf, cannotDonate } from '../shared/museum.js';

const GAP = 250; // 너무 빠른 연속 기증은 무시 (ms)

export function setupMuseum(room, v, share) {
  room.onMessage('museumGive', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    const now = Date.now();
    if (!p || typeof id !== 'string' || id.length > 40 || now - (client.userData?.museumAt ?? 0) < GAP) return;
    client.userData = { ...client.userData, museumAt: now };
    if (roomAt(fromCm(p.x), fromCm(p.z)) !== MUSEUM_LOT) return client.send('buildNo', '박물관 안에서 기증해요');
    const have = p.bag.get(id) ?? 0;
    const why = cannotDonate(v.museum, id, buildLevel(v, 'museum'), have);
    if (why) return client.send('buildNo', why);
    if (have - 1 > 0) p.bag.set(id, have - 1); else p.bag.delete(id);
    v.museum[wingOf(id)][id] = String(p.name || '이름 없음').slice(0, 20);
    client.send('museumOk', id);
    room.news?.('museum', { w: p.name, s: WINGS[wingOf(id)].by[id].name });
    share();
  });
}
