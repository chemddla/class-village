// 상점 (서버): 상점 터의 상인 가까이에서 가방 물건을 팔아 C를 받고, C로 도구·꽃씨를 산다 (값은 shared/shop.js)
// 화면과 주고받는 것:
//   학생 → 서버  sell: [물건 id, 개수] · buy: [상품 id, 개수] · toolBroke: 도구 이름 (다 닳아 부서짐 → 다시 사야 한다)
//   서버 → 학생  sold: [물건 id, 개수, 받은 C] · bought: [상품 id, 개수, 쓴 C] · shopNo: 못 한 까닭
import { fromCm, BAG_MAX } from '../shared/world.js';
import { MERCHANT, SHOP_REACH, MONEY_MAX, sellPrice, GOOD_BY_ID, ownList, ownText } from '../shared/shop.js';

const SHOP_GAP = 200; // 너무 빠른 연속 사고팔기는 무시 (ms)

// 이 학생이 그 도구를 가졌는지 (index.js 에서 도끼질·삽질·낚시·곤충 잡기 전에 확인)
export const hasTool = (p, tool) => ownList(p?.own).includes(tool);

export function setupShop(room) {
  const ready = (client) => {
    const now = Date.now();
    if (now - (client.userData?.shopAt ?? 0) < SHOP_GAP) return false;
    client.userData = { ...client.userData, shopAt: now };
    return true;
  };
  const near = (p) => Math.hypot(fromCm(p.x) - MERCHANT.x, fromCm(p.z) - MERCHANT.z) <= SHOP_REACH + 0.8; // 걷는 중 어긋남을 조금 봐준다

  room.onMessage('sell', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m) || !ready(client)) return;
    const [id] = m;
    if (typeof id !== 'string' || id.length > 40) return;
    if (!near(p)) { client.send('shopNo', '상인에게 더 가까이 가야 해요'); return; }
    const price = sellPrice(id);
    const have = p.bag.get(id) ?? 0;
    if (!price || have <= 0) return;
    const n = Math.max(1, Math.min(have, Math.floor(Number(m[1])) || 1));
    const gain = price * n;
    if (have - n > 0) p.bag.set(id, have - n); else p.bag.delete(id);
    p.c = Math.min(MONEY_MAX, (p.c ?? 0) + gain);
    client.send('sold', [id, n, gain]);
  });

  room.onMessage('buy', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m) || !ready(client)) return;
    const g = typeof m[0] === 'string' && Object.hasOwn(GOOD_BY_ID, m[0]) ? GOOD_BY_ID[m[0]] : null;
    if (!g) return;
    if (!near(p)) { client.send('shopNo', '상인에게 더 가까이 가야 해요'); return; }
    const own = ownList(p.own);
    let n = 1;
    if (g.tool) {
      if (own.includes(g.tool)) { client.send('shopNo', `${g.name}은(는) 이미 가지고 있어요`); return; }
    } else {
      const have = p.bag.get(g.item) ?? 0;
      n = Math.max(1, Math.min(BAG_MAX - have, Math.floor(Number(m[1])) || 1));
      if (have >= BAG_MAX) { client.send('shopNo', '가방에 더 넣을 수 없어요'); return; }
    }
    const cost = g.price * n;
    if ((p.c ?? 0) < cost) { client.send('shopNo', `C가 모자라요 (${cost} C 필요)`); return; }
    p.c -= cost;
    if (g.tool) p.own = ownText([...own, g.tool]);
    else p.bag.set(g.item, (p.bag.get(g.item) ?? 0) + n);
    client.send('bought', [g.id, n, cost]);
  });

  // 도구가 다 닳아 부서짐 (내구도는 화면이 센다): 가진 도구에서 뺀다 → 상점에서 다시 산다
  room.onMessage('toolBroke', (client, tool) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof tool !== 'string') return;
    const own = ownList(p.own);
    if (own.includes(tool)) p.own = ownText(own.filter((t) => t !== tool));
  });
}
