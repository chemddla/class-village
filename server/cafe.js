// 카페 (서버): 주문 계산대에서 메뉴를 사면 Player.cf 에 적어 둔다 (모두의 화면이 그 학생이 앉은 테이블 위에 잔·접시를 놓는다)
// 다 먹으면(cafeDone) 비운다 · 책 읽기는 Player.cb (앉아 있는 동안 펼친 책이 보인다) · 규칙·메뉴는 shared/cafe.js
// 화면에서 받는 것: 'cafeOrder' 메뉴 id → 'cafeServed' [메뉴 id, 값] 또는 'shopNo' 까닭 · 'cafeDone' → 'cafeAte' 메뉴 id · 'cafeBook' 참/거짓
import { CAFE_BY_ID, CAFE_EAT_TIME } from '../shared/cafe.js';
import { CAFE_LOT, CAFE_COUNTER, roomAt } from '../shared/house.js';
import { buildLevel } from '../shared/ages.js';
import { lvGa } from '../shared/shop.js';
import { fromCm } from '../shared/world.js';
import { eul } from '../shared/josa.js';

const REACH = 1.6; // 계산대 앞 가장자리에서 이만큼(m) 안에서 주문한다 (화면은 1.2 · 움직이는 사이 어긋남을 봐줌)

export function setupCafe(room) {
  const orderAt = new Map(); // sid → 주문한 때 (ms): 너무 빨리 '다 먹었어요' 하지 못하게
  room.onMessage('cafeOrder', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    const m = typeof id === 'string' && Object.hasOwn(CAFE_BY_ID, id) ? CAFE_BY_ID[id] : null;
    if (!p || !m) return;
    const lv = buildLevel(room.village, 'cafe');
    if (lv < 1) { client.send('shopNo', '카페가 아직 없어요. 꽃집 남쪽 카페 터 표지판에서 X를 눌러 다 같이 지어요'); return; }
    if (lv < m.lv) { client.send('shopNo', `카페가 ${lvGa(m.lv)} 되면 ${eul(m.name)} 팔아요`); return; }
    const x = fromCm(p.x), z = fromCm(p.z);
    const far = Math.hypot(Math.max(0, Math.abs(x - CAFE_COUNTER.x) - CAFE_COUNTER.w / 2), Math.max(0, Math.abs(z - CAFE_COUNTER.z) - CAFE_COUNTER.d / 2));
    if (roomAt(x, z) !== CAFE_LOT || far > REACH) { client.send('shopNo', '카페 안 주문 계산대 앞에서 주문해요'); return; }
    if (p.cf) { client.send('shopNo', '아직 다 안 먹었어요. 자리에 앉아 천천히 먹고 또 시켜요'); return; }
    if ((p.c ?? 0) < m.price) { client.send('shopNo', `돈이 모자라요. ${m.price} C가 있어야 해요`); return; }
    p.c -= m.price;
    p.cf = m.id;
    orderAt.set(client.sessionId, Date.now());
    client.send('cafeServed', [m.id, m.price]);
  });
  // 다 먹었어요: 화면이 앉아 있던 시간을 재어 CAFE_EAT_TIME 이 차면 보낸다 (주문하고 그보다 조금 짧게는 봐준다)
  room.onMessage('cafeDone', (client) => {
    const p = room.state.players.get(client.sessionId);
    if (!p?.cf || Date.now() - (orderAt.get(client.sessionId) ?? 0) < (CAFE_EAT_TIME - 5) * 1000) return;
    const id = p.cf;
    p.cf = '';
    orderAt.delete(client.sessionId);
    client.send('cafeAte', id);
  });
  room.onMessage('cafeBook', (client, on) => {
    const p = room.state.players.get(client.sessionId);
    if (p) p.cb = !!on;
  });
  return { gone: (sid) => orderAt.delete(sid) };
}
