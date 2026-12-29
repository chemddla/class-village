// 마을 창고 (서버): 마을회관 꾸미기 작업대에서 개설·레벨 올리기, 광장 창고 상자 앞에서 넣기·꺼내기 (규칙은 shared/store.js)
// 화면과 주고받는 것:
//   학생 → 서버  storeUp (개설·다음 레벨) · storePut: [물건 id, 개수, 개인?] · storeTake: [물건 id, 개수, 개인?] · storeCoin: 돈 (+ 넣기, - 꺼내기) 또는 [돈, 개인?] · myStore (내 개인 창고 보여 줘 = 창고 창을 열었다) · storeShut (창고 창을 닫았다)
//   서버 → 학생  store: v.store (바뀔 때마다 모두에게) · myStore: 내 개인 창고 { items, c } (나에게만) · storeUp: 새 레벨 (모두에게) · storeUse: [누가, 1 열기 · 0 닫기] (뚜껑, 모두에게) · buildNo: 못 한 까닭
// 개인 창고는 room.who 의 학생 자리(ms)에 두고 학생 저장과 함께 저장된다 (server/index.js saveOf)
import { fromCm } from '../shared/world.js';
import { SHOP_REACH, MONEY_MAX, bagRoom, fullText, itemName } from '../shared/shop.js';
import { takeMats, buildLevel } from '../shared/ages.js';
import { hallDeskNear } from '../shared/house.js';
import { STORE, STORE_LV, cannotStoreUp, storePrice, storeRoom, storeSlots, cleanStore } from '../shared/store.js';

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
  const mineOf = (client) => { const w = room.who?.get(client.sessionId); if (w) w.ms ??= cleanStore(); return w?.ms; };
  // 개인 창고는 그 학생에게만 알린다 (저장은 학생이 나갈 때·주기 저장에서)
  const changed = (client, mine) => { if (mine) client.send('myStore', mineOf(client)); else { room.broadcast('store', v.store); save(); } };
  // 누가 창고를 쓰는 중인지 모두에게 (뚜껑이 열린다): [세션 번호, 1 열기 · 0 닫기]. 고양이는 'cat:번호' (room.catStash)
  const using = (sid, on) => room.broadcast('storeUse', [sid, on ? 1 : 0]);
  room.onMessage('myStore', (client) => { const ms = mineOf(client); if (ms) client.send('myStore', ms); if (v.store.lv >= 1) using(client.sessionId, true); });
  room.onMessage('storeShut', (client) => using(client.sessionId, false));
  // 고양이가 바구니(Map 물건 → 개수)에서 몇 가지를 공유 창고에 넣고 가끔 돈도 조금: 넣은 [[물건, 개수] …] 와 돈 (server/cats.js)
  room.catStash = (sid, bag, x, z) => {
    if (v.store.lv < 1 || Math.hypot(x - STORE.x, z - STORE.z) > SHOP_REACH + 1.5) return null;
    const put = [];
    for (const [id, n] of [...bag].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3))) {
      const k = Math.min(n, storeRoom(v.store, storeSlots(v.store.lv), id));
      if (k <= 0) continue;
      v.store.items[id] = (v.store.items[id] ?? 0) + k;
      if (n > k) bag.set(id, n - k); else bag.delete(id);
      put.push([id, k]);
    }
    const coin = Math.random() < 0.4 ? Math.min(5 + Math.floor(Math.random() * 26), MONEY_MAX - v.store.c) : 0; // 고양이 용돈 5~30원
    v.store.c += coin;
    if (!put.length && !coin) return null;
    using(sid, true);
    room.broadcast('store', v.store);
    save();
    return { put, coin };
  };

  room.onMessage('storeUp', (client) => {
    const p = ready(client);
    if (!p) return;
    const no = (why) => client.send('buildNo', why);
    if (!hallDeskNear(fromCm(p.x), fromCm(p.z), 2.2)) return no('마을회관 안 창구에 더 가까이 가 봐요'); // 긴 창구 어디 앞에서든 (shared/house.js)
    const shop = buildLevel(v, 'shop');
    const why = cannotStoreUp(v.store, { bag: p.bag, hall: buildLevel(v, 'townhall'), shop, money: p.c ?? 0 });
    if (why) return no(why);
    const lv = v.store.lv + 1;
    p.c = Math.max(0, Math.min(MONEY_MAX, (p.c ?? 0) - storePrice(lv, shop)));
    takeMats(p.bag, STORE_LV[lv - 1].cost);
    v.store.lv = lv;
    room.broadcast('storeUp', [lv, p.name.slice(0, 12)]);
    room.news?.('store', { w: p.name.slice(0, 12), n: lv });
    share();
  });

  // 넣기·꺼내기: 개수는 1 이상, 가진 만큼·들어가는 만큼만
  const move = (client, m, put) => {
    const p = ready(client);
    if (!p || !Array.isArray(m) || typeof m[0] !== 'string') return;
    const mine = m[2] === true;
    const box = mine ? mineOf(client) : v.store;
    if (!box) return;
    const no = (why) => client.send('buildNo', why);
    if (v.store.lv < 1) return no('아직 마을 창고가 없어요. 마을회관에서 열 수 있어요');
    if (!near(p, STORE)) return no('마을 창고에 더 가까이 가 봐요');
    const id = m[0];
    const want = Math.max(1, Math.floor(Number(m[1])) || 1);
    const from = put ? (p.bag.get(id) ?? 0) : Object.hasOwn(box.items, id) ? box.items[id] : 0;
    if (from <= 0) return;
    const room1 = put ? storeRoom(box, storeSlots(v.store.lv, mine), id) : bagRoom(p.bag, id, p.bl);
    if (room1 <= 0) return no(put ? `${mine ? '개인' : '공유'} 창고 칸이 다 찼어요. 마을회관에서 창고 레벨을 올려요` : fullText(p.bag, id, itemName(id)));
    const n = Math.min(want, from, room1);
    const bagLeft = (p.bag.get(id) ?? 0) + (put ? -n : n);
    if (bagLeft > 0) p.bag.set(id, bagLeft); else p.bag.delete(id);
    const storeLeft = (box.items[id] ?? 0) + (put ? n : -n);
    if (storeLeft > 0) box.items[id] = storeLeft; else delete box.items[id];
    changed(client, mine);
  };
  // 돈 맡기기·찾기: n > 0 넣기, n < 0 꺼내기 (가진 만큼·창고에 든 만큼·MONEY_MAX 까지만)
  room.onMessage('storeCoin', (client, m) => {
    const p = ready(client);
    const mine = Array.isArray(m) && m[1] === true;
    const want = Math.trunc(Number(Array.isArray(m) ? m[0] : m)) || 0;
    const box = mine ? mineOf(client) : v.store;
    if (!p || !want || !box) return;
    const no = (why) => client.send('buildNo', why);
    if (v.store.lv < 1) return no('아직 마을 창고가 없어요. 마을회관에서 열 수 있어요');
    if (!near(p, STORE)) return no('마을 창고에 더 가까이 가 봐요');
    const have = p.c ?? 0;
    const n = want > 0 ? Math.min(want, have, MONEY_MAX - box.c) : -Math.min(-want, box.c, MONEY_MAX - have);
    if (!n) return no(want > 0 ? (have ? '창고에 돈이 가득 찼어요' : '넣을 돈이 없어요') : (box.c ? '돈을 더 가질 수 없어요' : '창고에 돈이 없어요'));
    p.c = have - n;
    box.c += n;
    changed(client, mine);
  });
  room.onMessage('storePut', (client, m) => move(client, m, true));
  room.onMessage('storeTake', (client, m) => move(client, m, false));
}
