// 우리 집 (서버): 가구 공방 작업대에서 집 부품·가구 만들기 (규칙은 shared/house.js)
// 화면과 주고받는 것:
//   학생 → 서버  homeCraft: [물건 id ('wall_oak' 처럼 나무가 붙음), 개수 1~CRAFT_MAX]
//   서버 → 학생  homeMade: [물건 id, 개수, 쓴 C] · shopNo: 못 한 까닭
import { fromCm, BAG_MAX, FURN_BENCH } from '../shared/world.js';
import { SHOP_REACH, MONEY_MAX } from '../shared/shop.js';
import { pickMat, buildLevel } from '../shared/ages.js';
import { HOUSE_ITEMS, CRAFT_MAX, cannotCraft, craftCost, craftPrice } from '../shared/house.js';

const GAP = 200; // 너무 빠른 연속 만들기는 무시 (ms)

export function setupHome(room) {
  room.onMessage('homeCraft', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m) || typeof m[0] !== 'string' || !Object.hasOwn(HOUSE_ITEMS, m[0])) return;
    const now = Date.now();
    if (now - (client.userData?.homeAt ?? 0) < GAP) return;
    client.userData = { ...client.userData, homeAt: now };
    const [id] = m;
    const n = Math.max(1, Math.min(CRAFT_MAX, Math.floor(Number(m[1])) || 1));
    if (Math.hypot(fromCm(p.x) - FURN_BENCH.x, fromCm(p.z) - FURN_BENCH.z) > SHOP_REACH + 0.8) { client.send('shopNo', '공방 작업대에 더 가까이 가야 해요'); return; }
    const shop = buildLevel(room.village, 'shop');
    const why = cannotCraft(id, n, { bag: p.bag, lv: buildLevel(room.village, 'workshop'), shop, money: p.c ?? 0, have: p.bag.get(id) ?? 0, bagMax: BAG_MAX });
    if (why) { client.send('shopNo', why); return; }
    const cost = craftPrice(id, shop) * n;
    p.c = Math.max(0, Math.min(MONEY_MAX, (p.c ?? 0) - cost));
    for (const [mat, k] of Object.entries(craftCost(id))) {
      for (const [item, t] of pickMat(p.bag, mat, k * n)) {
        const left = (p.bag.get(item) ?? 0) - t;
        if (left > 0) p.bag.set(item, left); else p.bag.delete(item);
      }
    }
    p.bag.set(id, (p.bag.get(id) ?? 0) + n);
    client.send('homeMade', [id, n, cost]);
  });
}
