// 마을 창고 (서버): 마을회관 꾸미기 작업대에서 개설·레벨 올리기, 광장 창고 상자 앞에서 넣기·꺼내기 (규칙은 shared/store.js)
// 화면과 주고받는 것:
//   학생 → 서버  storeUp (개설·다음 레벨) · storePut: [물건 id, 개수] · storeTake: [물건 id, 개수] · storeCoin: 돈 (+ 넣기, - 꺼내기)
//   서버 → 학생  store: v.store (바뀔 때마다 모두에게) · storeUp: 새 레벨 (모두에게) · buildNo: 못 한 까닭
import { fromCm } from '../shared/world.js';
import { SHOP_REACH, MONEY_MAX, bagRoom, fullText, itemName } from '../shared/shop.js';
import { pickMat, buildLevel } from '../shared/ages.js';
import { DECOR_BENCH } from '../shared/decor.js';
import { STORE, STORE_LV, cannotStoreUp, storePrice, storeRoom } from '../shared/store.js';

const GAP = 200; // 너무 빠른 연속 누르기는 무시 (ms)

export function setupStore(room, v, share, save) {
  const near = (p, at) => Math.hypot(fromCm(p.x) - at.x, fromCm(p.z) - at.z) <= SHOP_REACH + 0.8;
  const ready = (client) => {
    const p = room.state.players.get(client.sessionId);
    const now = Date.now();
    if (!p || now - (client.userData?.storeAt ?? 0) < GAP) return null;
    client.userData = { ...client.userData, storeAt: now };
    return p;
  };
  const changed = () => { room.broadcast('store', v.store); save(); };

  room.onMessage('storeUp', (client) => {
    const p = ready(client);
    if (!p) return;
    const no = (why) => client.send('buildNo', why);
    if (!near(p, DECOR_BENCH)) return no('마을회관 꾸미기 작업대에 더 가까이 가 봐요');
    const shop = buildLevel(v, 'shop');
    const why = cannotStoreUp(v.store, { bag: p.bag, hall: buildLevel(v, 'townhall'), shop, money: p.c ?? 0 });
    if (why) return no(why);
    const lv = v.store.lv + 1;
    p.c = Math.max(0, Math.min(MONEY_MAX, (p.c ?? 0) - storePrice(lv, shop)));
    for (const [mat, k] of Object.entries(STORE_LV[lv - 1].cost)) {
      for (const [item, t] of pickMat(p.bag, mat, k)) {
        const left = (p.bag.get(item) ?? 0) - t;
        if (left > 0) p.bag.set(item, left); else p.bag.delete(item);
      }
    }
    v.store.lv = lv;
    room.broadcast('storeUp', [lv, p.name.slice(0, 12)]);
    share();
  });

  // 넣기·꺼내기: 개수는 1 이상, 가진 만큼·들어가는 만큼만
  const move = (client, m, put) => {
    const p = ready(client);
    if (!p || !Array.isArray(m) || typeof m[0] !== 'string') return;
    const no = (why) => client.send('buildNo', why);
    if (v.store.lv < 1) return no('아직 마을 창고가 없어요. 마을회관에서 열 수 있어요');
    if (!near(p, STORE)) return no('마을 창고에 더 가까이 가 봐요');
    const id = m[0];
    const want = Math.max(1, Math.floor(Number(m[1])) || 1);
    const from = put ? (p.bag.get(id) ?? 0) : Object.hasOwn(v.store.items, id) ? v.store.items[id] : 0;
    if (from <= 0) return;
    const room1 = put ? storeRoom(v.store, id) : bagRoom(p.bag, id, p.bl);
    if (room1 <= 0) return no(put ? '마을 창고 칸이 다 찼어요. 마을회관에서 창고 레벨을 올리면 칸이 늘어요' : fullText(p.bag, id, itemName(id)));
    const n = Math.min(want, from, room1);
    const bagLeft = (p.bag.get(id) ?? 0) + (put ? -n : n);
    if (bagLeft > 0) p.bag.set(id, bagLeft); else p.bag.delete(id);
    const storeLeft = (v.store.items[id] ?? 0) + (put ? n : -n);
    if (storeLeft > 0) v.store.items[id] = storeLeft; else delete v.store.items[id];
    changed();
  };
  // 돈 맡기기·찾기: n > 0 넣기, n < 0 꺼내기 (가진 만큼·창고에 든 만큼·MONEY_MAX 까지만)
  room.onMessage('storeCoin', (client, m) => {
    const p = ready(client);
    const want = Math.trunc(Number(m)) || 0;
    if (!p || !want) return;
    const no = (why) => client.send('buildNo', why);
    if (v.store.lv < 1) return no('아직 마을 창고가 없어요. 마을회관에서 열 수 있어요');
    if (!near(p, STORE)) return no('마을 창고에 더 가까이 가 봐요');
    const have = p.c ?? 0;
    const n = want > 0 ? Math.min(want, have, MONEY_MAX - v.store.c) : -Math.min(-want, v.store.c, MONEY_MAX - have);
    if (!n) return no(want > 0 ? (have ? '마을 창고에 돈이 가득 찼어요' : '넣을 돈이 없어요') : (v.store.c ? '돈을 더 가질 수 없어요' : '창고에 돈이 없어요'));
    p.c = have - n;
    v.store.c += n;
    changed();
  });
  room.onMessage('storePut', (client, m) => move(client, m, true));
  room.onMessage('storeTake', (client, m) => move(client, m, false));
}
