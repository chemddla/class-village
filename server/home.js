// 우리 집 (서버): 마을회관 창구 (텐트 키트 · 넓히기 대출 · 빚 갚기 · 이사) · 텐트 치기 · 가구 공방에서 가구 만들기 · 집 안 꾸미기 (규칙은 shared/house.js)
// 집 번호 = 출석 번호 (1~30, 집 안 방 자리). 체험 마을 학생은 들어올 때 빈 번호 하나를 받고 저장에 lot 으로 남긴다. 마을의 자리는 home.at
// 화면과 주고받는 것:
//   학생 → 서버  homeCraft: [가구 id ('chair_oak' 처럼 나무가 붙음), 개수 1~CRAFT_MAX] · homes: (빈 값) 모든 집 보내 줘
//                homeKit · homeUp · homePay: 갚을 C · homeMove (마을회관 창구 앞에서) · homePlace: [x, z, 문 's'|'n'] (키트를 들고 집 짓는 구역에서)
//                homeFurn: [가구, 가구 칸 x, z, 방향 0~3, 넣을 수집품 id | null, 방 번호?] · homeFurnOff: [가구, 칸 x, z, 방향, 방 번호?] · homeFurnMove: [가구, 칸 x, z, 방향, 새 칸 x, z, 방향, 방 번호?] (내 집 안에서)
//                homeBoxOut: [물건 id, 개수] (가구 보관함 → 가방. 치운 것은 늘 보관함으로 들어가고, 놓을 때도 보관함에서 먼저 쓴다)
//                homeSkin: [벽지·바닥 id, 방 번호?] (바르기) · homeSkinOff: ['wall' | 'floor', 방 번호?] (떼기)
//                homeYard: [마당 꾸밈, 칸 x, z, 방향 0~3] · homeYardOff · homeYardMove: 집 안 가구와 같은 꼴 (내 집 구역에서, shared/house.js putYard)
//                homeDoor: 0 열림 · 1 내가 집에 있을 때만 · 2 닫힘 (문 앞 표지)
//                homeIn: 집 터 번호 (바깥 문 앞에서 들어가기) · homeOut (집 안 문 앞에서 나가기) → 서버가 옮기고 'fix' 로 알린다
//   서버 → 학생  homeMade: [물건 id, 개수, 쓴 C] · homes: { mine: 내 집 터 번호 (0 = 없음), list: [[집 터, 이름, home], ...] }
//                homeSync: [집 터, 이름, home] (모두에게) · homeNo: 못 한 까닭 · shopNo: 만들기를 못 한 까닭
import { fromCm, BAG_MAX, HOUSE_LOTS, levelOf, mergeLook, cleanLook, SALON_PRICE, SALON_PICK_PRICE, salonOrder } from '../shared/world.js';
import { CLOTH_BY_ID, SLOTS, clothesDay, clothBuyable, isAcc, clothList, wearLook, origList, slotLook, wornId, ORIG } from '../shared/clothes.js';
import { SHOP_REACH, MONEY_MAX, bagRoom, fullText, itemName } from '../shared/shop.js';
import { takeMats, buildLevel } from '../shared/ages.js';
import { WINGS, WING_KEYS } from '../shared/museum.js';
import { museumDoorAt, visitOpen, visitDoor, newHome, floorHome, FLOORS, hasFloor, roomFloor, passages, HOUSE_LV_MAX, cannotUpHouse, upHouse, LOANS, MOVE_PRICE, STAGE_NAMES, stageParts, spotWhy, snapSpot, houseSolid, hallDeskNear, HALL_OUT, HOUSE_ITEMS, HOME_QUESTS, homeQuestXp, homeQuestsNew, CRAFT_MAX, cannotCraft, craftCost, craftPrice, cleanHome, lotOk, nearAt, putFurn, takeFurn, moveFurn, putSkin, takeSkin, putYard, takeYard, moveYard, boxPut, boxTake, fitYard, homeZone, roomAt, roomBlocked, doors, SALON_LOT, salonChairNear, CLOTHES_LOT, VISITS, visitOf, accShopNear, WORKSHOP_BENCH } from '../shared/house.js';
import * as classes from './classes.js';
import { checkQuest } from './shop.js';
import { warpTo } from './warp.js';
import { eun, iga, ro } from '../shared/josa.js';

const DECO_GAP = 50; // 꾸미기(놓기·옮기기·치우기)는 화면이 답을 받고 다음 것을 보낸다 (client/src/deco-mode.js). 그보다 촘촘하면 무시 (ms)
const GAP = 200; // 너무 빠른 연속 만들기·끼우기는 무시 (ms)
const BUILD_REACH = 3; // 내 집 둘레 이만큼(m) 안에서 문 표지를 바꾼다
const PITCH_REACH = 7; // 텐트 칠 자리 가운데에서 이만큼(m) 안에 서 있어야
const YARD_REACH = 2; // 내 집 구역 밖 이만큼(m) 안에서도 마당을 꾸민다

export function setupHome(room) {
  const code = room.classCode || '_guest';
  // 집 터 번호 → { id: 저장 열쇠, name, home }. 처음에 저장된 모든 학생 집을 읽어 둔다 (접속하지 않은 친구 집도 마을에 서 있게)
  // shortcut: 방이 열린 뒤 선생님이 명단에 더한 학생은 그 학생이 들어올 때 집 터가 생긴다
  room.homes = new Map();
  if (room.classCode) {
    for (const s of classes.publicRoster(code)?.students ?? []) {
      if (lotOk(s.no)) room.homes.set(s.no, { id: s.id, name: s.name, home: cleanHome(classes.loadSave(code, s.id)?.home, s.no) });
    }
  } else {
    for (const [id, sv] of classes.allSaves(code)) {
      const home = lotOk(sv?.lot) && !room.homes.has(sv.lot) && cleanHome(sv.home, sv.lot);
      if (home?.at) room.homes.set(sv.lot, { id, name: id.replace(/^n:/, ''), home });
    }
  }
  // 겹친 자리 (고친 저장 파일 등): 뒤에 읽은 집은 접어서 키트로 돌려준다
  const placed = [];
  for (const e of room.homes.values()) {
    if (!e.home.at) continue;
    if (spotWhy(...e.home.at, placed)) Object.assign(e.home, { at: null, kit: true, parts: [], roof: null, trim: null });
    else placed.push(e.home.at);
  }
  const othersAt = (lot) => [...room.homes].filter(([l, e]) => l !== lot && e.home.at).map(([, e]) => e.home.at);
  // 들어온 학생의 집: { lot (0 = 집 터 없음), home } · no: 출석 번호 (체험 학생은 없음)
  room.homeJoin = (id, name, no, save) => {
    const hq = Number.isInteger(save?.hq) ? save.hq & ((1 << HOME_QUESTS.length) - 1) : 0; // 받은 꾸미기 퀘스트 보상
    for (const [lot, e] of room.homes) {
      if (e.id !== id) continue;
      if (e.name !== name) { e.name = name; room.broadcast?.('homeSync', [lot, name, e.home]); } // 선생님이 명단 이름을 고친 경우
      return { lot, home: e.home, hq };
    }
    let lot = room.classCode ? no : lotOk(save?.lot) && !room.homes.has(save.lot) ? save.lot : HOUSE_LOTS.map((l) => l.id).find((n) => !room.homes.has(n)) ?? 0;
    if (!lotOk(lot) || room.homes.has(lot)) lot = 0; // 30번 넘는 학생 · 빈 번호가 없음
    const home = cleanHome(save?.home, lot);
    if (home.at && spotWhy(...home.at, othersAt(lot))) Object.assign(home, { at: null, kit: true, parts: [], roof: null, trim: null }); // 그사이 친구가 그 자리에 쳤다
    if (lot) room.homes.set(lot, { id, name, home });
    return { lot, home, hq };
  };
  // 체험 학생이 텐트를 안 치고 나가면 집 번호를 돌려놓는다 (키트·단계는 그 학생 저장에 남는다)
  // gone: 나가는 학생 sessionId (주인이 나가면 '내가 있을 때만' 집의 손님도 내보낸다)
  room.homeLeave = (w, gone) => {
    if (w?.lot) sweep(w.lot, gone);
    if (!room.classCode && w?.lot && !w.home.at) room.homes.delete(w.lot);
  };

  const ready = (client, gap = GAP) => {
    const now = Date.now();
    if (now - (client.userData?.homeAt ?? 0) < gap) return false;
    client.userData = { ...client.userData, homeAt: now };
    return true;
  };

  room.onMessage('homeCraft', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !Array.isArray(m) || typeof m[0] !== 'string' || !Object.hasOwn(HOUSE_ITEMS, m[0]) || !ready(client)) return;
    const [id] = m;
    const n = Math.max(1, Math.min(CRAFT_MAX, Math.floor(Number(m[1])) || 1));
    const B = WORKSHOP_BENCH; // 가구 공방 안 (판 가장자리에서 거리)
    if (Math.hypot(Math.max(0, Math.abs(fromCm(p.x) - B.x) - B.w / 2), Math.max(0, Math.abs(fromCm(p.z) - B.z) - B.d / 2)) > SHOP_REACH + 0.8) { client.send('shopNo', '공방 작업대에 더 가까이 가 봐요'); return; }
    const shop = buildLevel(room.village, 'shop');
    const why = cannotCraft(id, n, { bag: p.bag, lv: buildLevel(room.village, 'workshop'), shop, money: p.c ?? 0, have: p.bag.get(id) ?? 0, bagMax: BAG_MAX });
    if (why) { client.send('shopNo', why); return; }
    if (bagRoom(p.bag, id, p.bl) < n) { client.send('shopNo', fullText(p.bag, id, HOUSE_ITEMS[id].name)); return; }
    const cost = craftPrice(id, shop) * n;
    p.c = Math.max(0, Math.min(MONEY_MAX, (p.c ?? 0) - cost));
    takeMats(p.bag, craftCost(id), n);
    p.bag.set(id, (p.bag.get(id) ?? 0) + n);
    client.send('homeMade', [id, n, cost]);
  });

  // 꾸미기 퀘스트: 새로 마친 단계마다 한 번 경험치 (가구를 다시 치워도 받은 것은 그대로)
  const award = (client, p, w) => {
    if (!w?.lot) return;
    for (const i of homeQuestsNew(w.home, w.hq)) {
      w.hq = (w.hq ?? 0) | (1 << i);
      const xp = homeQuestXp(i, levelOf(p.xp).lv);
      p.xp += xp;
      checkQuest(p);
      client.send('homeQuest', [i, xp]);
    }
  };
  // 집 안이 바뀌며 놓을 자리가 없던 가구 (예전 저장 · 계단이 생긴 자리) → 가구 보관함으로
  function giveSpill(client, w) {
    if (!w?.home?.spill?.length) return;
    for (const [id, , , , held] of w.home.spill) for (const k of held ? [id, held] : [id]) boxPut(w.home, k);
    client.send('homeNo', `집이 새로 바뀌며 놓을 자리가 없던 가구·마당 꾸밈 ${w.home.spill.length}개를 가구 보관함에 넣어 뒀어요`);
    delete w.home.spill;
  }
  room.onMessage('homes', (client) => {
    const p = room.state.players.get(client.sessionId);
    const w = room.who?.get(client.sessionId);
    if (p) award(client, p, w); // 퀘스트가 생기기 전에 이미 꾸며 둔 집
    // 집 안이 네모 방으로 바뀔 때 놓을 자리가 없던 가구 (shared/house.js cleanHome) → 가구 보관함으로
    if (p) giveSpill(client, w);
    // 예전에 부품을 끼워 지었던 집 (해체함): 지을 때 든 재료를 가방에 돌려준다. 가방에 안 들어가는 만큼은 남겨 두었다가 다음에 들어올 때
    if (p && (w?.home?.refund || w?.home?.refundC)) {
      const back = w.home.refundC ?? 0;
      p.c = Math.min(MONEY_MAX, (p.c ?? 0) + back);
      delete w.home.refundC;
      let left = 0;
      for (const [id, n] of Object.entries(w.home.refund ?? {})) {
        const k = Math.min(n, bagRoom(p.bag, id, p.bl));
        if (k > 0) p.bag.set(id, (p.bag.get(id) ?? 0) + k);
        if (n > k) { w.home.refund[id] = n - k; left += n - k; } else delete w.home.refund[id];
      }
      if (!left) delete w.home.refund;
      client.send('homeNo', `예전에 지은 집을 해체하고, 지을 때 든 재료를 가방에${back ? `, 낸 돈 ${back.toLocaleString()}원을 지갑에` : ''} 돌려줬어요.${left ? ` 가방이 차서 못 받은 재료 ${left}개는 가방을 비우고 다시 들어오면 받아요.` : ''} 새 집은 마을회관 창구에서 텐트 키트를 받아 지어요`);
    }
    client.send('homes', { mine: room.who?.get(client.sessionId)?.lot ?? 0, hq: room.who?.get(client.sessionId)?.hq ?? 0, list: [...room.homes].map(([lot, e]) => [lot, e.name, e.home]) });
  });

  // 내 집 바꾸기: fn(복사한 집) → { err, use: { 물건: 쓸 개수 }, back: { 물건: 치운 개수 }, out: { 물건: 보관함에서 가방으로 } }
  // 쓸 것은 가구 보관함(h.box)에서 먼저 꺼내고 모자라면 가방에서. 치운 가구는 보관함으로 (가방이 꽉 차도 꾸밀 수 있게)
  // 복사본에 해 보고 다 맞으면 그때 진짜 집에 넣는다
  // 집 안 꾸미기 (내 집 안에 있어야 한다) · yard: 마당 꾸밈 (집 밖, 내 집 구역 안이나 바로 옆에 서 있어야) · any: 둘 중 어디서나
  const change = (client, fn, yard = false, any = false) => {
    const p = room.state.players.get(client.sessionId);
    const w = room.who?.get(client.sessionId);
    if (!p || !w || !ready(client, DECO_GAP)) return;
    const no = (why) => client.send('homeNo', why);
    if (!w.lot) return no('아직 내 집이 없어요');
    const q = homeZone(w.home);
    const inside = roomAt(fromCm(p.x), fromCm(p.z)) === w.lot;
    const inYard = !!q && !roomAt(fromCm(p.x), fromCm(p.z)) && Math.abs(fromCm(p.x) - q.x) <= q.w / 2 + YARD_REACH && Math.abs(fromCm(p.z) - q.z) <= q.d / 2 + YARD_REACH;
    if (any ? !inside && !inYard : yard ? !inYard : !inside) return no(yard ? '내 집 구역에 가서 꾸며 봐요' : '내 집 안에 들어가서 꾸며 봐요');
    const h = structuredClone(w.home);
    const r = fn(h, p);
    if (r.err) return no(r.err);
    const bag = {}; // 가방에서 뺄 개수
    for (const [id, k] of Object.entries(r.use ?? {})) {
      const left = k - boxTake(h, id, k);
      if (left > (p.bag.get(id) ?? 0)) return no(`${eun(itemName(id))} 보관함에도 가방에도 없어요. 공방에서 먼저 만들어 와요`);
      if (left) bag[id] = left;
    }
    // 진열했던 화석·곤충·물고기는 가방으로 (팔거나 박물관에 낼 수 있게). 가방에 자리가 없을 때만 보관함에
    const give = {};
    for (const [id, k] of Object.entries(r.back ?? {})) if (!HOUSE_ITEMS[id] && bagRoom(p.bag, id, p.bl) >= k) give[id] = k; else boxPut(h, id, k);
    for (const [id, k] of Object.entries(r.out ?? {})) if (bagRoom(p.bag, id, p.bl) < k) return no(fullText(p.bag, id, itemName(id)));
    for (const [id, k] of Object.entries(bag)) { const left = p.bag.get(id) - k; if (left > 0) p.bag.set(id, left); else p.bag.delete(id); }
    for (const [id, k] of [...Object.entries(r.out ?? {}), ...Object.entries(give)]) p.bag.set(id, (p.bag.get(id) ?? 0) + k);
    Object.assign(w.home, h); // room.homes 와 같은 물건이라 함께 바뀐다
    award(client, p, w);
    room.broadcast('homeSync', [w.lot, room.homes.get(w.lot).name, w.home]);
    if (yard) return unstick(w.lot); // 새 꾸밈 자리에 서 있던 사람은 집 문 앞으로
    // 새 가구 자리에 서 있던 사람은 집 안 문 앞(2층이면 계단 앞)으로 비킨다 (가구 속에 갇히지 않게)
    const d = doors(w.lot, w.home)[0];
    for (const [sid, q] of room.state.players) {
      const [qx, qz] = [fromCm(q.x), fromCm(q.z)];
      if (!d || roomAt(qx, qz) !== w.lot || !roomBlocked(w.lot, w.home, qx, qz, 0.2)) continue;
      const c = room.clients?.find((k) => k.sessionId === sid);
      if (c) warp(c, q, roomFloor(qx, qz) ? passages(w.lot, w.home, roomFloor(qx, qz))[0].land : d.in); // 1층 아닌 방은 그 방 계단·문 앞
    }
  };
  // 꾸밀 방: 화면이 보낸 방 번호 (꾸미기 화면에서는 제자리에 선 채 다른 층·옆방도 꾸민다) · 없으면 서 있는 방
  const flOf = (h, p, fl) => (FLOORS.includes(fl) && hasFloor(h, fl) ? fl : roomFloor(fromCm(p.x), fromCm(p.z)));
  const floorOf = (h, p, fl) => floorHome(h, flOf(h, p, fl));
  const ints = (m, k) => Array.isArray(m) && m.length >= k && m.slice(0, k).every(Number.isInteger);
  room.onMessage('homeFurn', (client, m) => {
    if (!Array.isArray(m) || typeof m[0] !== 'string' || !Object.hasOwn(HOUSE_ITEMS, m[0]) || !ints(m.slice(1), 3)) return;
    const held = typeof m[4] === 'string' ? m[4] : null;
    change(client, (h, p) => ({ err: putFurn(floorOf(h, p, m[5]), m[0], m[1], m[2], m[3], held), use: held ? { [m[0]]: 1, [held]: 1 } : { [m[0]]: 1 }, back: {} }));
  });
  // 대상은 [id, 칸 x, 칸 z, 방향] 으로 가리킨다 (한 칸에 깔개·가구·소품이 겹쳐 있을 수 있어서)
  const aim = (m, k) => Array.isArray(m) && typeof m[0] === 'string' && ints(m.slice(1), k);
  room.onMessage('homeFurnOff', (client, m) => {
    if (aim(m, 3)) change(client, (h, p) => takeFurn(floorOf(h, p, m[4]), m));
  });
  room.onMessage('homeFurnMove', (client, m) => {
    if (aim(m, 6)) change(client, (h, p) => ({ err: moveFurn(floorOf(h, p, m[7]), m.slice(0, 4), m.slice(4, 7)) }));
  });
  // 보관함 → 가방 (팔거나 친구에게 줄 때)
  room.onMessage('homeBoxOut', (client, m) => {
    if (!aim(m, 1) || m[1] < 1) return;
    change(client, (h) => { const n = boxTake(h, m[0], Math.min(m[1], BAG_MAX)); return n ? { err: '', out: { [m[0]]: n } } : { err: '보관함에 없어요' }; }, false, true);
  });
  // 벽지·바닥: 서 있는 방에 바르기 · 떼기 (전 것은 보관함으로)
  room.onMessage('homeSkin', (client, m) => {
    const [id, fl] = Array.isArray(m) ? m : [m];
    if (typeof id === 'string' && Object.hasOwn(HOUSE_ITEMS, id)) change(client, (h, p) => putSkin(h, flOf(h, p, fl), id));
  });
  room.onMessage('homeSkinOff', (client, m) => {
    const [kind, fl] = Array.isArray(m) ? m : [m];
    if (kind === 'wall' || kind === 'floor') change(client, (h, p) => takeSkin(h, flOf(h, p, fl), kind));
  });
  // 마당 꾸밈: [꾸밈 id, 칸 x, 칸 z, 방향]
  room.onMessage('homeYard', (client, m) => {
    if (!Array.isArray(m) || typeof m[0] !== 'string' || !Object.hasOwn(HOUSE_ITEMS, m[0]) || !ints(m.slice(1), 3)) return;
    change(client, (h) => ({ err: putYard(h, m[0], m[1], m[2], m[3]), use: { [m[0]]: 1 }, back: {} }), true);
  });
  room.onMessage('homeYardOff', (client, m) => {
    if (aim(m, 3)) change(client, (h) => takeYard(h, m), true);
  });
  room.onMessage('homeYardMove', (client, m) => {
    if (aim(m, 6)) change(client, (h) => ({ err: moveYard(h, m.slice(0, 4), m.slice(4, 7)) }), true);
  });
  // 계단 (2층집부터) · 옆방 문 (Lv8 부터): 그 앞에서 X → 건너편 방의 같은 길 앞으로. 집에 들어와 있는 사람 누구나
  room.onMessage('homeStairs', (client) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !ready(client)) return;
    const [x, z] = [fromCm(p.x), fromCm(p.z)];
    const lot = roomAt(x, z);
    const e = room.homes.get(lot);
    if (!e) return;
    const fl = roomFloor(x, z);
    const go = passages(lot, e.home, fl).find((q) => near(p, q.at));
    if (!go) { client.send('homeNo', '계단이나 방 문 앞에서 X 를 눌러요'); return; }
    const back = passages(lot, e.home, go.to).find((q) => q.to === fl);
    if (back) warp(client, p, back.land); // 건너편 방의 그 길로 오는 자리 (계단은 층계참·계단 위쪽)
  });

  // ── 집 안 드나들기 ──
  const DOOR_REACH = 1.6;
  // 서버 이동 검사: 집 안에서는 그 집 바닥·벽으로 (index.js 이동 검사가 부른다)
  room.roomBlockedAt = (x, z, r) => { const lot = roomAt(x, z); const v = VISITS[visitOf(lot)]; if (v) return v.blocked(x, z, r); const e = room.homes.get(lot); return !e || roomBlocked(lot, e.home, x, z, r); };
  const warp = (client, p, [x, z]) => warpTo(room, client, p, x, z);
  // 이 학생이 그 집에 있어도 되나: 주인 · 열림 · '내가 있을 때만' 이면 주인이 집 안에 있을 때
  const mayEnter = (lot, sid, gone) => {
    const e = room.homes.get(lot);
    if (!e) return false;
    if (room.who?.get(sid)?.lot === lot || e.home.door === 0) return true;
    if (e.home.door === 2) return false;
    for (const [o, w] of room.who ?? []) {
      const q = room.state.players.get(o);
      if (w.lot === lot && o !== gone && q && roomAt(fromCm(q.x), fromCm(q.z)) === lot) return true;
    }
    return false;
  };
  // 있으면 안 되는 손님은 문 밖으로
  function sweep(lot, gone) {
    const e = room.homes.get(lot);
    for (const [sid, q] of room.state.players) {
      if (sid === gone || roomAt(fromCm(q.x), fromCm(q.z)) !== lot || mayEnter(lot, sid, gone)) continue;
      const c = room.clients?.find((k) => k.sessionId === sid);
      if (!c) continue;
      warp(c, q, outside(lot));
      c.send('homeNo', '집 주인이 문을 닫았어요. 다음에 또 놀러 와요');
    }
  }
  // 그 집에서 나갈 자리: 바깥 문 앞 (집을 접었으면 마을회관 앞)
  const outside = (lot) => { const h = room.homes.get(lot)?.home; return (h && doors(lot, h)[0]?.out) ?? HALL_OUT; };
  const near = (p, [x, z]) => Math.hypot(fromCm(p.x) - x, fromCm(p.z) - z) < DOOR_REACH;
  room.onMessage('homeIn', (client, lot) => {
    const p = room.state.players.get(client.sessionId);
    const e = room.homes.get(lot);
    if (!p || !e) return;
    if (!mayEnter(lot, client.sessionId)) { client.send('homeNo', e.home.door === 2 ? '문이 닫혀 있어요. 다음에 놀러 와요' : '주인이 집에 있을 때만 들어갈 수 있어요. 나중에 또 와요'); return; }
    const d = doors(lot, e.home).find((k) => near(p, k.out));
    if (!d) { client.send('homeNo', '문 앞에서 들어가 봐요'); return; }
    warp(client, p, d.in);
  });
  room.onMessage('homeOut', (client) => {
    const p = room.state.players.get(client.sessionId);
    if (!p) return;
    const lot = roomAt(fromCm(p.x), fromCm(p.z));
    const e = room.homes.get(lot);
    const d = e && doors(lot, e.home).find((k) => near(p, k.in));
    if (!d) { client.send('homeNo', '문 앞에서 나가 봐요'); return; }
    warp(client, p, d.out);
    if (room.who?.get(client.sessionId)?.lot === lot) sweep(lot); // 주인이 나가면
  });
  // ── 들어가는 가게 (미용실·옷가게, 마을 건물 Lv1 부터): 문 앞에서 visitIn [가게 id] · 안 문 앞에서 visitOut ──
  // 미용실: 의자에 앉아 salonHair (돈 내고 머리·얼굴 한꺼번에) · 옷가게: clothBuy · clothWear (가진 옷은 어디서나: 꾸미기 L = 내 옷장)
  room.onMessage('visitIn', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    const v = VISITS[id];
    if (!p || !v) return;
    if (!visitOpen(id, room.village)) { client.send('homeNo', `${v.name} 공사를 먼저 해야 들어갈 수 있어요`); return; }
    const [ox, oz] = visitDoor(id, room.village);
    if (Math.hypot(fromCm(p.x) - ox, fromCm(p.z) - oz) > DOOR_REACH + 0.8) { client.send('homeNo', `${v.name} 문 앞에서 들어가 봐요`); return; }
    warp(client, p, v.in);
  });
  // 박물관 안 방 사이 문 (로비 ↔ 해양관·곤충관·화석관): 문 앞에서 museumGo → 건너편 방. 전시관은 박물관 레벨로 열린다 (shared/museum.js WINGS)
  room.onMessage('museumGo', (client) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || !ready(client)) return;
    const d = museumDoorAt(fromCm(p.x), fromCm(p.z), DOOR_REACH);
    if (!d) { client.send('homeNo', '전시관 문 앞에서 X 를 눌러요'); return; }
    const wing = WINGS[WING_KEYS[d.to - 1]];
    if (wing && buildLevel(room.village, 'museum') < wing.lv) { client.send('homeNo', `박물관이 ${iga(`Lv${wing.lv}`)} 되면 ${iga(wing.name)} 열려요`); return; }
    warp(client, p, d.land);
  });
  room.onMessage('visitOut', (client) => {
    const p = room.state.players.get(client.sessionId);
    const v = p && VISITS[visitOf(roomAt(fromCm(p.x), fromCm(p.z)))];
    if (!v) return;
    if (!near(p, v.in)) { client.send('homeNo', '문 앞에서 나가 봐요'); return; }
    warp(client, p, visitDoor(visitOf(roomAt(fromCm(p.x), fromCm(p.z))), room.village));
  });
  // 옷 사기: [옷 id, 바로 입기]. 옷가게 안에서 오늘 진열된 옷 (소품은 소품샵 앞에서 늘) · 이미 가진 옷은 다시 안 산다 → clothDone: [옷 id, 입었나]
  const look = (p) => { try { return JSON.parse(p.look || '{}') ?? {}; } catch { return {}; } };
  const gap = (client, ms) => { const now = Date.now(); if (now - (client.userData?.clothAt ?? 0) < ms) return false; client.userData = { ...client.userData, clothAt: now }; return true; };
  room.onMessage('clothBuy', (client, msg) => {
    const p = room.state.players.get(client.sessionId);
    const [id, wear] = Array.isArray(msg) ? msg : [];
    const c = CLOTH_BY_ID[id];
    if (!p || !c || roomAt(fromCm(p.x), fromCm(p.z)) !== CLOTHES_LOT || !gap(client, 300)) return;
    const no = (why) => client.send('homeNo', why);
    // 소품(안경·머리 소품)은 소품샵 진열대 앞에서만 (늘 판다) · 나머지는 오늘 진열된 옷만
    if (!clothBuyable(id, clothesDay(Date.now(), !!room.state.freeLook), accShopNear(fromCm(p.x), fromCm(p.z), 1.6))) return no(isAcc(c) ? '소품은 소품샵 진열대 앞에서 사요' : '오늘은 진열되지 않은 옷이에요. 진열이 바뀌었어요');
    const own = clothList(p.cl);
    if (own.includes(id)) return no('이미 가진 옷이에요. 꾸미기(L) 옷장에서 입을 수 있어요');
    if ((p.c ?? 0) < c.price) return no(`${eun(c.name)} ${c.price}원이에요. 돈이 모자라요`);
    p.c -= c.price;
    p.cl = [...own, id].join(',');
    // 산 옷은 바로 입고 나갈 수 있다 (가게 어디서든). 원래 입던 옷은 집 옷장에 남는다
    const kept = wear ? putOn(p, c.slot, c, own) : false;
    client.send('clothDone', [id, !!wear, kept]);
  });
  // 옷 입기: 그 자리에 산 옷이 아닌 옷(처음 모습 등)을 입고 있었으면 '원래 옷'으로 옷장에 남겨 둔다 (자리마다 한 번). 남겼으면 true
  function putOn(p, slot, c, own) {
    const now = look(p);
    const orig = origList(p.co);
    let kept = false;
    if (!orig[slot] && !wornId(now, slot, own) && Object.keys(slotLook(now, slot)).length) { orig[slot] = slotLook(now, slot); p.co = JSON.stringify(orig); kept = true; }
    p.look = cleanLook(wearLook(now, slot, c));
    return kept;
  }
  // 갈아입기: [자리, 옷 id (원래 옷은 ORIG) 또는 null (벗기)]. 가진 옷만, 어디서나 (2026-12-17: 메뉴의 꾸미기 = 내 옷장. 사는 것만 옷가게에서)
  room.onMessage('clothWear', (client, msg) => {
    const p = room.state.players.get(client.sessionId);
    const [slot, id] = Array.isArray(msg) ? msg : [];
    const orig = origList(p?.co);
    const c = id === ORIG ? (orig[slot] ? { look: orig[slot] } : null) : id ? CLOTH_BY_ID[id] : null;
    if (!p || !SLOTS[slot] || (id && (!c || (id !== ORIG && (c.slot !== slot || !clothList(p.cl).includes(id))))) || !gap(client, 200)) return;
    if (c && id !== ORIG) putOn(p, slot, c, clothList(p.cl));
    else p.look = cleanLook(wearLook(look(p), slot, c));
  });
  const inChair = (p) => roomAt(fromCm(p.x), fromCm(p.z)) === SALON_LOT && salonChairNear(fromCm(p.x), fromCm(p.z)) >= 0; // 미용실 의자에서만
  // 머리 하기: salonOrder 주문 (남자·여자 + 고른 얼굴 + 질문 답 또는 직접 고른 머리) → salonDone: { base, hair, hairColor, eyeStyle, noseStyle, mouthStyle, free, pick }
  room.onMessage('salonHair', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    const now = Date.now();
    if (!p || now - (client.userData?.lookAt ?? 0) < 1000 || !inChair(p)) return;
    const o = salonOrder(m);
    if (!o) return;
    // 무작위 머리는 돈을 내고 한 뒤 마음에 안 들면 한 번은 공짜로 다시 (salonFree). 직접 고르기는 늘 SALON_PICK_PRICE
    // 얼굴만 바꾸기는 공짜 (무료 다시 하기 차례는 그대로 둔다)
    const free = !o.pick && !!client.userData?.salonFree;
    const price = o.faceOnly ? 0 : o.pick ? SALON_PICK_PRICE : free ? 0 : SALON_PRICE;
    if ((p.c ?? 0) < price) { client.send('homeNo', `${o.pick ? '머리를 직접 고르려면' : '머리를 하려면'} ${price}원이 있어야 해요`); return; }
    const next = o.faceOnly ? free : !o.pick && !free;
    client.userData = { ...client.userData, lookAt: now, salonFree: next };
    p.c -= price;
    p.look = mergeLook(p.look, o.got, true);
    client.send('salonDone', { ...o.got, free: next, pick: o.pick, faceOnly: !!o.faceOnly }); // free: 다음 한 번은 공짜
    room.broadcast('salonFx', client.sessionId, { except: client }); // 둘레 친구 화면에도 펑 효과
  });
  // 집 안에서 끼임 탈출: 그 집 문 밖으로 (문이 없거나 집이 없으면 false → 부르는 쪽이 광장으로)
  room.homeEscape = (client, p) => {
    const lot = roomAt(fromCm(p.x), fromCm(p.z));
    const v = VISITS[visitOf(lot)];
    if (v) { warp(client, p, visitDoor(visitOf(lot), room.village)); return true; }
    const d = room.homes.get(lot) && doors(lot, room.homes.get(lot).home)[0];
    if (!d) return false;
    warp(client, p, d.out);
    return true;
  };
  // '내가 있을 때만' 집: 주인이 문 말고 다른 길(쓰러짐·끼임 탈출·새 탭으로 다시 들어오기)로 떠나도 손님이 남지 않게 가끔 살핀다
  room.clock?.setInterval(() => { for (const [lot, e] of room.homes) if (e.home.door === 1) sweep(lot); }, 3000);
  // ── 마을회관 창구 (집 창구) ── 창구 앞에서만. 한 집이 바뀌면 모두에게 homeSync
  const desk = (client, fn) => {
    const p = room.state.players.get(client.sessionId);
    const w = room.who?.get(client.sessionId);
    if (!p || !w || !ready(client)) return;
    const no = (why) => { client.send('homeNo', why); }; // undefined 를 돌려줘야 fn 이 '못 함' 으로 끝난다
    if (!w.lot) return no('집 번호가 없어요. 선생님께 여쭤봐요');
    if (!hallDeskNear(fromCm(p.x), fromCm(p.z), 2.2)) return no('마을회관 창구 앞에서 이야기해요');
    const msg = fn(w.home, p, no, w);
    if (msg === undefined) return;
    room.broadcast('homeSync', [w.lot, room.homes.get(w.lot).name, w.home]);
    client.send('homeDone', msg);
  };
  // 집이 서거나 넓어진 자리에 서 있던 사람은 문 앞으로 비킨다 (바닥 칸 속에 갇히지 않게)
  const unstick = (lot) => {
    const h = room.homes.get(lot).home;
    for (const [sid, q] of room.state.players) {
      const [qx, qz] = [fromCm(q.x), fromCm(q.z)];
      if (roomAt(qx, qz) || !houseSolid(qx, qz, [[lot, h]])) continue;
      const c = room.clients?.find((k) => k.sessionId === sid);
      if (c) warp(c, q, outside(lot));
    }
  };
  room.onMessage('homeKit', (client) => desk(client, (h, p, no) => {
    if (h.at) return no('이미 집이 있어요. 옮기고 싶으면 이사하기를 눌러요');
    if (h.kit) return no('텐트 키트는 이미 받았어요. 주택 마을 집 짓는 구역에 가서 쳐요');
    h.kit = true;
    return '텐트 키트를 받았어요! 주택 마을의 빈 집 구역에서 X로 텐트를 쳐요 (구역 하나에 집 하나)';
  }));
  // 가방에서 텐트 키트(이사로 접은 집 키트) 버리기: 땅에 안 떨어지고 없어진다. 마을회관 창구에서 다시 받는다 (접은 집은 단계·가구 그대로 돌아온다)
  room.onMessage('tossKit', (client) => {
    const w = room.who?.get(client.sessionId);
    if (!w?.lot || !w.home.kit || w.home.at) return;
    w.home.kit = false;
    room.broadcast('homeSync', [w.lot, room.homes.get(w.lot).name, w.home]);
  });
  room.onMessage('homeUp', (client) => desk(client, (h, p, no, w) => {
    const why = cannotUpHouse(h, levelOf(p.xp ?? 0).lv);
    if (why) return no(why);
    upHouse(h);
    unstick(w.lot);
    giveSpill(client, w); // 계단 자리에 있던 가구 중 옮길 자리가 없던 것
    award(client, p, w);
    room.news?.('home', { w: p.name, s: STAGE_NAMES[h.lv] });
    return `${ro(STAGE_NAMES[h.lv])} 넓혔어요! 대출금 ${LOANS[h.lv].toLocaleString()}원은 이 창구에서 갚아요`;
  }));
  room.onMessage('homePay', (client, n) => desk(client, (h, p, no, w) => {
    const pay = Math.min(Math.floor(Number(n)) || 0, h.debt, p.c ?? 0);
    if (h.debt <= 0) return no('갚을 빚이 없어요');
    if (pay <= 0) return no('갚을 돈이 없어요');
    p.c -= pay;
    h.debt -= pay;
    award(client, p, w); // 꾸미기 퀘스트 '대출금 다 갚기'
    return h.debt ? `${pay.toLocaleString()}원을 갚았어요. 남은 빚 ${h.debt.toLocaleString()}원` : '빚을 다 갚았어요! 이제 집을 더 넓힐 수 있어요';
  }));
  room.onMessage('homeMove', (client) => desk(client, (h, p, no, w) => {
    if (!h.at) return no('아직 친 집이 없어요');
    if ((p.c ?? 0) < MOVE_PRICE) return no(`이사하려면 ${MOVE_PRICE}원이 있어야 해요`);
    for (const [sid, q] of room.state.players) { // 집 안에 있던 친구는 문 밖으로 (접기 전에)
      if (roomAt(fromCm(q.x), fromCm(q.z)) !== w.lot) continue;
      const c = room.clients?.find((k) => k.sessionId === sid);
      if (c) { warp(c, q, outside(w.lot)); c.send('homeNo', '집 주인이 이사를 가서 밖으로 나왔어요'); }
    }
    p.c -= MOVE_PRICE;
    Object.assign(h, { at: null, kit: true, parts: [], roof: null, trim: null });
    return '집을 접어 텐트 키트에 넣었어요. 새 자리에서 X로 다시 세워요 (집 단계·가구는 그대로예요)';
  }));
  // 실험용 (테스트 서버 /house): 내 집을 처음(집·키트·빚 없음)으로 되돌린다. 집 안에 있던 사람은 문 밖으로
  room.homeReset = (client) => {
    const w = room.who?.get(client.sessionId);
    if (!w?.lot) return;
    for (const [sid, q] of room.state.players) {
      if (roomAt(fromCm(q.x), fromCm(q.z)) !== w.lot) continue;
      const c = room.clients?.find((k) => k.sessionId === sid);
      if (c) warp(c, q, outside(w.lot));
    }
    for (const k of Object.keys(w.home)) delete w.home[k];
    Object.assign(w.home, newHome()); // room.homes 와 같은 물건
    room.broadcast('homeSync', [w.lot, room.homes.get(w.lot)?.name ?? '', w.home]);
  };
  // 시험용 (server/index.js /room, FREE_LOOK 만): 세운 내 집 안 문 앞으로
  room.homeWarp = (client) => {
    const w = room.who?.get(client.sessionId);
    const p = room.state.players.get(client.sessionId);
    const d = p && w?.lot && doors(w.lot, w.home)[0];
    if (d) warp(client, p, d.in);
  };
  // 시험용 (server/index.js /houselv, FREE_LOOK 만): 세운 내 집을 그 단계까지 빚 없이 넓힌다
  room.homeLevel = (client, lv) => {
    const w = room.who?.get(client.sessionId);
    const p = room.state.players.get(client.sessionId);
    if (!w?.lot || !w.home.at || !p) return '먼저 텐트를 쳐요 (/house → 마을회관 창구 키트)';
    while (w.home.lv < Math.min(lv, HOUSE_LV_MAX)) upHouse(w.home);
    w.home.debt = 0;
    unstick(w.lot);
    giveSpill(client, w);
    room.broadcast('homeSync', [w.lot, room.homes.get(w.lot).name, w.home]);
    return '';
  };
  // 텐트 치기 (이사한 집도 키트로 다시 세운다): 키트를 들고 집 짓는 구역에서
  room.onMessage('homePlace', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    const w = room.who?.get(client.sessionId);
    if (!p || !w?.lot || !Array.isArray(m) || !ready(client)) return;
    const no = (why) => client.send('homeNo', why);
    const [x, z, d] = m.map((v) => (typeof v === 'number' ? snapSpot(v) : v)); // 0.25m 칸
    const h = w.home;
    if (!h.kit) return no('마을회관 창구에서 텐트 키트를 먼저 받아 와요');
    if (roomAt(fromCm(p.x), fromCm(p.z)) || Math.hypot(fromCm(p.x) - x, fromCm(p.z) - z) > PITCH_REACH) return no('칠 자리 가까이 가서 쳐요');
    const why = spotWhy(x, z, d, othersAt(w.lot));
    if (why) return no(why);
    Object.assign(h, { at: [x, z, d], kit: false }, stageParts(h.lv));
    fitYard(h); // 새 구역에서 텐트 자리와 겹치는 마당 꾸밈은 가방으로
    giveSpill(client, w);
    unstick(w.lot);
    room.broadcast('homeSync', [w.lot, room.homes.get(w.lot).name, h]);
    award(client, p, w);
    if (!h.lv) room.news?.('home', { w: p.name });
    client.send('homeDone', h.lv ? '집을 다시 세웠어요! 문 앞까지 걸어가서 X로 들어가요' : '텐트를 쳤어요! 문 앞까지 걸어가서 X로 들어가 봐요');
  });
  room.onMessage('homeDoor', (client, n) => {
    const p = room.state.players.get(client.sessionId);
    const w = room.who?.get(client.sessionId);
    if (!p || !w?.lot || ![0, 1, 2].includes(n) || !ready(client, DECO_GAP)) return;
    if (roomAt(fromCm(p.x), fromCm(p.z)) !== w.lot && !nearAt(w.home.at, fromCm(p.x), fromCm(p.z), BUILD_REACH)) { client.send('homeNo', '내 집에 가서 바꿔 봐요'); return; }
    w.home.door = n;
    room.broadcast('homeSync', [w.lot, room.homes.get(w.lot).name, w.home]);
    sweep(w.lot);
  });
}

