// 우리 집 서버 자가 점검: node server/home.check.js (가짜 방에서 공방 가구 만들기 · 마을회관 집 창구 · 텐트 치기 · 집 안)
import assert from 'node:assert/strict';
import { toCm, fromCm } from '../shared/world.js';
import { HOLDS, doors, roomAt, roomOrigin, furnWorld, floors, cellAt, HOME_DESK, LOANS, MOVE_PRICE, HALL_OUT, CLOTHES_IN, FITTING, ACC_SHOP, WORKSHOP_BENCH } from '../shared/house.js';
import { CLOTHES, CLOTH_BY_ID, clothesDay, clothesStock, ACC_SLOTS } from '../shared/clothes.js';
import { newVillage, BUILDINGS } from '../shared/ages.js';
import { setupHome } from './home.js';

const handlers = {};
const said = [];
const p = { x: 0, z: 0, c: 0, xp: 0, bag: new Map([['oak', 20], ['stone', 3]]) };
const room = { village: newVillage(), state: { players: new Map([['s1', p]]) }, onMessage: (t, fn) => { handlers[t] = fn; } };
const client = { sessionId: 's1', userData: {}, send: (t, m) => said.push([t, m]) };
const craft = (id, n) => { client.userData.homeAt = 0; handlers.homeCraft(client, [id, n]); return said.at(-1); };
setupHome(room);
room.homes.clear(); // 이 컴퓨터에 저장된 체험 학생 집(로컬 시험)은 빼고 빈 마을에서

// 가구 공방: 가구만 만든다 (집 부품은 이제 안 만든다)
assert.match(craft('chair_oak', 1)[1], /가까이/);
p.x = toCm(WORKSHOP_BENCH.x); p.z = toCm(WORKSHOP_BENCH.z + 1);
assert.match(craft('chair_oak', 1)[1], /Lv1/); // 빈 터: 아직 못 만든다
room.village.work.workshop = { s: 1, got: {} }; // 공방 Lv1
assert.deepEqual(craft('chair_oak', 2), ['homeMade', ['chair_oak', 2, 0]]);
assert.equal(p.bag.get('oak'), 14);
assert.match(craft('wall_oak', 1)[1], /만들 수 없는/);
assert.match(craft('desk_oak', 1)[1], /Lv2/);
const n0 = said.length;
craft('nothing', 1); // 모르는 물건은 대답하지 않는다
assert.equal(said.length, n0);
room.village.work.workshop = { s: 2, got: {} };
room.village.work.shop = { s: 1, got: {} };
assert.match(craft('desk_oak', 1)[1], /돈이 모자라요/);
p.c = 10;
assert.deepEqual(craft('desk_oak', 1), ['homeMade', ['desk_oak', 1, 10]]);
assert.equal(p.c, 0);
assert.ok(BUILDINGS.workshop);
p.bag.delete('desk_oak');

// 마을회관 창구 1: 체험 학생은 빈 집 번호를 받고, 창구 앞에서 키트를 받는다. 텐트를 안 치고 나가면 번호를 비운다
room.who = new Map();
room.last = new Map();
const sync = [];
room.broadcast = (t, m) => sync.push([t, m]);
const j = room.homeJoin('n:시험', '시험', undefined, { lot: 0 });
assert.ok(j.lot >= 1, '빈 집 번호 받음');
assert.ok(!j.home.at && !j.home.kit && j.home.lv === 0, '처음엔 집이 없다');
room.who.set('s1', j);
const act = (t, m) => { client.userData.homeAt = 0; handlers[t](client, m); return said.at(-1); };
const toDesk = () => { p.x = toCm(HOME_DESK[0]); p.z = toCm(HOME_DESK[1]); };
p.x = 0; p.z = 0;
assert.match(act('homeKit')[1], /창구 앞/);
toDesk();
assert.equal(act('homeKit')[0], 'homeDone');
assert.ok(j.home.kit);
assert.equal(sync.at(-1)[1][0], j.lot, '모두에게 알림');
assert.match(act('homeKit')[1], /이미 받았/);
handlers.tossKit(client); // 가방에서 키트 버리기: 땅에 안 떨어지고 없어진다 → 창구에서 다시 받는다
assert.ok(!j.home.kit);
assert.equal(act('homeKit')[0], 'homeDone');
assert.match(act('homeUp')[1], /텐트/);
assert.equal(room.homes.get(j.lot).home, j.home, '방의 집 목록과 같은 물건');
room.homeLeave(j);
assert.ok(!room.homes.has(j.lot), '텐트를 안 치고 나간 체험 학생의 번호는 비운다');

// 텐트 치기: 키트를 들고 집 구역 안, 칠 자리 가까이에서. 친구 집이 있는 구역이거나 구역 밖이면 안 됨
const k = room.homeJoin('n:손님', '손님', undefined, { lot: 0 });
room.who.set('s1', k);
const spot = [-40, 7.75, 'n'];
p.x = toCm(-40); p.z = toCm(3.5);
assert.match(act('homePlace', spot)[1], /키트/);
toDesk(); act('homeKit');
p.x = toCm(-40); p.z = toCm(3.5);
assert.match(act('homePlace', [0, 0, 's'])[1], /가까이/);
p.x = toCm(-44); assert.match(act('homePlace', [-45.5, 7.75, 'n'])[1], /구역/);
const other = room.homeJoin('n:이웃', '이웃', undefined, { lot: 0, home: { at: [-37, 7.75, 'n'], lv: 2, debt: 0, furn: [] } });
assert.deepEqual(other.home.at, [-37, 7.75, 'n'], '저장된 자리에 선다');
assert.match(act('homePlace', spot)[1], /벌써 친구 집/); // 한 구역에 집 하나
room.homes.delete(other.lot);
assert.equal(act('homePlace', spot)[0], 'homeDone');
assert.deepEqual(k.home.at, spot);
assert.ok(!k.home.kit && k.home.lv === 0 && floors(k.home).length === 4, '텐트 (2 × 2)');
assert.equal(k.hq & 0, 0);
// 텐트 안 드나들기: 바깥 문 앞에서 들어가 집 안 문 앞으로, 다시 나오면 바깥 문 앞으로. 문에서 멀면 안 됨
const [door] = doors(k.lot, k.home);
p.x = 0; p.z = 0;
assert.match(act('homeIn', k.lot)[1], /문 앞에서/);
p.x = toCm(door.out[0]); p.z = toCm(door.out[1]);
assert.deepEqual(act('homeIn', k.lot), ['fix', [toCm(door.in[0]), toCm(door.in[1])]]);
assert.equal(roomAt(fromCm(p.x), fromCm(p.z)), k.lot);
assert.ok(!room.roomBlockedAt(fromCm(p.x), fromCm(p.z), 0.2), '집 안 문 앞은 걸을 수 있다');
assert.ok(room.roomBlockedAt(...roomOrigin(k.lot === 30 ? 29 : k.lot + 1), 0.2), '다른 빈 집 안은 막힘');
// 집 안 꾸미기: 내 집 안에서만. 보관함 것부터 쓰고 없으면 가방에서, 치우면 보관함으로
p.x = 0; p.z = 0;
assert.match(act('homeFurn', ['chair_oak', 1, 1, 0])[1], /내 집 안/); // 아직 밖
p.x = toCm(door.in[0]); p.z = toCm(door.in[1]);
const before = sync.length;
act('homeFurn', ['chair_oak', 1, 1, 0]);
assert.equal(sync.length, before + 1, '모두에게 알림');
assert.equal(k.home.furn.length, 1);
assert.equal(p.bag.get('chair_oak'), 1);
// 가방 칸이 넘쳐 있어도 놓고 치울 수 있다 (치운 것은 보관함으로)
for (let i = 0; i < 60; i++) p.bag.set(`junk${i}`, 1);
act('homeFurn', ['chair_oak', 2, 1, 0]);
assert.equal(k.home.furn.length, 2);
act('homeFurnOff', ['chair_oak', 2, 1, 0]);
assert.equal(k.home.furn.length, 1);
assert.deepEqual(k.home.box, { chair_oak: 1 });
assert.match(act('homeBoxOut', ['chair_oak', 1])[1], /가방/, '가방으로 꺼낼 때는 칸이 있어야');
assert.deepEqual(k.home.box, { chair_oak: 1 });
act('homeFurn', ['chair_oak', 2, 1, 0]);
assert.deepEqual(k.home.box, {}, '보관함 것을 먼저 쓴다');
for (let i = 0; i < 60; i++) p.bag.delete(`junk${i}`);
assert.ok(!p.bag.has('chair_oak'));
assert.match(act('homeFurn', ['chair_oak', 3, 1, 0])[1], /가방에/);
// 옮기기·돌리기는 가방도 보관함도 안 바뀐다
act('homeFurnMove', ['chair_oak', 2, 1, 0, 4, 3, 2]);
assert.deepEqual(k.home.furn[1], ['chair_oak', 4, 3, 2]);
assert.match(act('homeFurnMove', ['chair_oak', 4, 3, 2, 1, 1, 0])[1], /겹쳐요/);
assert.match(act('homeFurnOff', ['chair_oak', 2, 1, 0])[1], /없어요/);
act('homeFurnOff', ['chair_oak', 4, 3, 2]);
assert.equal(k.home.furn.length, 1);
assert.match(act('homeBoxOut', ['desk_oak', 1])[1], /보관함에 없어요/);
act('homeBoxOut', ['chair_oak', 5]);
assert.deepEqual(k.home.box, {});
assert.equal(p.bag.get('chair_oak'), 1);
// 진열했던 화석은 가방으로 (팔거나 박물관에 내게). 가방 칸이 없을 때만 보관함에 두고, 나중에 꺼낸다
{
  const stone = Object.keys(HOLDS.fossil)[0], put = ['fossilcase_oak', 3, 3, 0];
  p.bag.set('fossilcase_oak', 1); p.bag.set(stone, 1);
  act('homeFurn', [...put, stone]);
  assert.ok(!p.bag.has(stone) && !p.bag.has('fossilcase_oak'));
  act('homeFurnOff', put);
  assert.equal(p.bag.get(stone), 1);
  assert.deepEqual(k.home.box, { fossilcase_oak: 1 });
  act('homeFurn', [...put, stone]);
  for (let i = 0; i < 60; i++) p.bag.set(`junk${i}`, 1);
  act('homeFurnOff', put);
  assert.deepEqual(k.home.box, { fossilcase_oak: 1, [stone]: 1 });
  for (let i = 0; i < 60; i++) p.bag.delete(`junk${i}`);
  act('homeBoxOut', [stone, 1]);
  act('homeBoxOut', ['fossilcase_oak', 1]);
  assert.ok(p.bag.get(stone) === 1 && p.bag.get('fossilcase_oak') === 1);
  p.bag.delete(stone); p.bag.delete('fossilcase_oak');
  assert.deepEqual(k.home.box, {});
}
assert.deepEqual(act('homeOut'), ['fix', [toCm(door.out[0]), toCm(door.out[1])]]);
// 문 표지: 닫힘이면 손님은 못 들어오고, '내가 있을 때만' 이면 주인이 집 안에 있을 때만. 주인이 나가면 손님도 나간다
const said2 = [];
const q = { x: toCm(door.out[0]), z: toCm(door.out[1]), c: 0, bag: new Map() };
const client2 = { sessionId: 's2', userData: {}, send: (t, m) => said2.push([t, m]) };
room.state.players.set('s2', q);
room.clients = [client, client2];
room.who.set('s2', { lot: 0 });
const visit = (t, m) => { client2.userData.homeAt = 0; handlers[t](client2, m); return said2.at(-1); };
const inside = (o) => roomAt(fromCm(o.x), fromCm(o.z)) === k.lot;
act('homeDoor', 2);
assert.equal(k.home.door, 2);
assert.match(visit('homeIn', k.lot)[1], /닫혀/);
act('homeDoor', 1);
assert.match(visit('homeIn', k.lot)[1], /있을 때만/);
act('homeIn', k.lot);
visit('homeIn', k.lot);
assert.ok(inside(q), '주인이 집에 있으면 들어간다');
act('homeOut');
assert.ok(!inside(q), '주인이 나가면 손님도 나간다');
assert.match(said2.at(-1)[1], /문을 닫았/);
act('homeDoor', 0);
visit('homeIn', k.lot);
room.homeLeave(k, 's1');
assert.ok(inside(q), '열림이면 주인이 없어도 구경한다');
act('homeDoor', 2);
assert.ok(!inside(q), '닫으면 바로 나간다');
assert.equal(handlers.homeDoor(client, 7), undefined);
assert.equal(k.home.door, 2, '모르는 표지는 무시');
act('homeDoor', 0);
// 집 안 끼임 탈출 = 문 밖으로
visit('homeIn', k.lot);
assert.ok(room.homeEscape(client2, q) && !inside(q));
// 넓히기 (창구에서): 먼저 넓히고 빚. 가구는 세상 자리 그대로, 바깥은 일반 집 모양. 새 바닥에 서 있던 친구는 문 앞으로
const chairAt = furnWorld(k.lot, k.home, k.home.furn[0][1], k.home.furn[0][2]);
const [ex, ez] = cellAt(k.home.at, 2, 3); // 일반 집(2 × 2)에는 없고 Lv2(2 × 3)에 생기는 칸
q.x = toCm(ex); q.z = toCm(ez);
toDesk();
assert.match(act('homeUp')[1], /Lv 10/, 'Lv1 은 텐트를 못 넓힌다');
p.xp += 4500; // Lv1 → Lv10 경험치 (100 + 200 + … + 900)
assert.equal(act('homeUp')[0], 'homeDone');
p.xp -= 4500; // 넓히며 받은 퀘스트 경험치만 남긴다
assert.equal(k.home.lv, 1);
assert.equal(k.home.debt, LOANS[1]);
assert.deepEqual(furnWorld(k.lot, k.home, k.home.furn[0][1], k.home.furn[0][2]), chairAt);
assert.match(act('homeUp')[1], /빚/);
// 꾸미기 퀘스트: 일반 집이 되면 0번 보상을 한 번 받는다 (저장에도 남는다)
assert.equal(k.hq & 1, 1);
assert.equal(said.filter(([t, m]) => t === 'homeQuest' && m[0] === 0).length, 1);
assert.ok(p.xp >= 30);
assert.equal(room.homeJoin('n:새로', '새로', undefined, { hq: 5 }).hq, 5, '저장한 보상 비트');
// 빚 갚기: 가진 만큼만, 빚보다 많이는 안 낸다
p.c = 300;
act('homePay', 100);
assert.equal(k.home.debt, LOANS[1] - 100);
assert.equal(p.c, 200);
act('homePay', 99999);
assert.equal(p.c, 0);
assert.match(act('homePay', 10)[1], /갚을 돈/);
p.c = 10000;
act('homePay', 99999);
assert.equal(k.home.debt, 0);
assert.equal(p.c, 10000 - (LOANS[1] - 300));
assert.match(act('homePay', 10)[1], /갚을 빚이 없/);
assert.match(act('homeUp')[1], /Lv 12/, '집 Lv2 는 Lv12 부터');
p.xp += 6600; // Lv1 → Lv12
act('homeUp');
p.xp -= 6600;
assert.equal(k.home.lv, 2);
assert.ok(!(fromCm(q.x) === ex && fromCm(q.z) === ez), '새 바닥 자리에 있던 친구는 비킨다');
// 이사: 돈을 내면 집을 접어 키트로 (단계·가구는 그대로). 집 안 손님은 밖으로. 새 자리에 치면 그 단계로 선다
p.c = MOVE_PRICE - 1;
assert.match(act('homeMove')[1], /있어야/);
p.c = MOVE_PRICE;
const [door3] = doors(k.lot, k.home);
q.x = toCm(door3.out[0]); q.z = toCm(door3.out[1]);
visit('homeIn', k.lot);
assert.ok(inside(q));
assert.equal(act('homeMove')[0], 'homeDone');
assert.ok(!inside(q), '이사하면 손님은 나간다');
assert.ok(!k.home.at && k.home.kit && k.home.lv === 2 && k.home.furn.length === 1 && p.c === 0);
assert.deepEqual(doors(k.lot, k.home), []);
assert.match(visit('homeIn', k.lot)[1], /문 앞에서/);
p.x = toCm(-69.5); p.z = toCm(25);
act('homePlace', [-69.5, 30.25, 'n']);
assert.deepEqual(k.home.at, [-69.5, 30.25, 'n']);
assert.equal(floors(k.home).length, 6, 'Lv2 모양 그대로');
assert.ok(HALL_OUT.length === 2);
// 예전 저장에서 자리가 없던 가구는 보관함으로 · 해체한 집의 재료는 주인이 들어올 때 가방으로 (가방에 안 들어가는 만큼은 남겨 둔다)
k.home.spill = [['bed_oak', 0, 0, 0]];
p.bag.set('oak', 90);
k.home.refund = { oak: 30, branch: 5 };
k.home.refundC = 110;
const c0 = p.c ?? 0;
p.bag.delete('branch');
handlers.homes(client);
assert.equal(k.home.box.bed_oak, 1);
assert.equal(p.bag.get('oak'), 99);
assert.equal(p.bag.get('branch'), 5);
assert.equal(k.home.spill, undefined);
assert.deepEqual(k.home.refund, { oak: 21 }, '가방에 안 들어간 참나무는 남는다');
assert.equal(p.c, c0 + 110, '낸 돈도 돌려받는다');
assert.equal(k.home.refundC, undefined, '돈은 한 번만');
p.bag.set('oak', 0);
handlers.homes(client);
assert.equal(p.bag.get('oak'), 21);
assert.equal(k.home.refund, undefined);
// 반 학생의 예전 집 (출석 번호 집 터): 해체되고 재료가 refund 로
const kept = room.homeJoin('n:예전', '예전', undefined, { lot: 0, home: { parts: [['floor_oak', 2, 1, -1], ['door_oak', 2, 1, 0]], lv: 3, furn: [] } });
assert.ok(!kept.home.at && kept.home.lv === 0);
assert.equal(kept.home.refund.oak, 65);
assert.equal(kept.home.refundC, 90, 'Lv2 30 + Lv3 60');
// 가방 칸이 다 차면 가구를 만들지 못한다
p.x = toCm(WORKSHOP_BENCH.x); p.z = toCm(WORKSHOP_BENCH.z + 1);
p.bag.set('oak', 5);
p.bag.delete('chair_oak');
for (let i = 100; p.bag.size < 20; i++) p.bag.set(`junk${i}`, 1);
assert.match(craft('chair_oak', 1)[1], /가방 칸/);
for (const id of [...p.bag.keys()]) if (id.startsWith('junk')) p.bag.delete(id);
// 옷가게: 가게 안에서 오늘 진열된 옷만 사고(사면 가게 어디서든 바로 입을 수 있다), 가진 옷은 어디서나 갈아입는다 (꾸미기 L = 내 옷장)
const wear = (m) => { client.userData.clothAt = 0; handlers.clothWear(client, m); return said.at(-1); };
const buy = (m) => { client.userData.clothAt = 0; handlers.clothBuy(client, m); return said.at(-1); };
room.state.freeLook = false;
const today = clothesStock(clothesDay());
const cid = today[0];
const price = CLOTH_BY_ID[cid].price;
p.look = '{}'; p.cl = ''; p.c = 1000; p.x = 0; p.z = 0;
buy([cid, false]);
assert.equal(p.cl, '', '가게 밖에서는 못 산다');
p.x = toCm(CLOTHES_IN[0]); p.z = toCm(CLOTHES_IN[1]);
assert.deepEqual(buy([cid, false]), ['clothDone', [cid, false, false]]);
assert.equal(p.cl, cid);
assert.equal(p.c, 1000 - price);
assert.match(buy([cid, false])[1], /이미 가진/);
assert.match(buy([CLOTHES.find((c) => !today.includes(c.id)).id, false])[1], /진열/);
assert.equal(p.look, '{}', '사기만 하면 안 입는다');
// 소품(안경·머리 소품)은 진열에 없고 소품샵 진열대 앞에서만 산다
assert.ok(!today.some((id) => ACC_SLOTS.includes(CLOTH_BY_ID[id].slot)), '진열에 소품 없음');
const acc1 = CLOTHES.find((c) => c.slot === 'hairAcc').id;
assert.match(buy([acc1, false])[1], /소품샵/, '소품샵 밖에서는 소품을 못 산다');
p.x = toCm(ACC_SHOP.x); p.z = toCm(ACC_SHOP.z + ACC_SHOP.d / 2 + 0.4);
assert.deepEqual(buy([acc1, false]), ['clothDone', [acc1, false, false]], '소품샵 앞에서 소품 사기');
assert.match(buy([CLOTHES.find((c) => !today.includes(c.id) && !ACC_SLOTS.includes(c.slot)).id, false])[1], /진열/, '소품샵 앞이라도 진열 안 된 옷은 못 산다');
p.cl = cid; p.c = 1000 - price;
p.x = toCm(CLOTHES_IN[0]); p.z = toCm(CLOTHES_IN[1]);
wear([CLOTH_BY_ID[cid].slot, cid]);
assert.ok(Object.entries(CLOTH_BY_ID[cid].look).every(([key, v]) => JSON.stringify(JSON.parse(p.look)[key]) === JSON.stringify(v)), '피팅룸 밖 가게에서도 가진 옷은 입음');
p.x = toCm((FITTING.x0 + FITTING.x1) / 2); p.z = toCm((FITTING.z0 + FITTING.z1) / 2);
const cid2 = today[1];
buy([cid2, true]);
assert.ok(JSON.parse(p.look)[Object.keys(CLOTH_BY_ID[cid2].look)[0]] !== undefined, '피팅룸에서 사서 바로 입기');
// 피팅룸 밖 가게에서 사도 바로 입고, 그 자리에 입던(산 옷이 아닌) 옷은 '원래 옷'으로 옷장에 남는다
const cid3 = today.find((id) => ![cid, cid2].some((o) => CLOTH_BY_ID[o].slot === CLOTH_BY_ID[id].slot));
const slot3 = CLOTH_BY_ID[cid3].slot;
const key3 = Object.keys(CLOTH_BY_ID[cid3].look)[0];
const orig3 = CLOTHES.find((c) => c.slot === slot3 && key3 in c.look && JSON.stringify(c.look[key3]) !== JSON.stringify(CLOTH_BY_ID[cid3].look[key3])).look[key3]; // 원래 입던 값 (산 옷과 다른 진짜 값)
p.look = JSON.stringify({ ...JSON.parse(p.look), [key3]: orig3 });
p.x = toCm(CLOTHES_IN[0]); p.z = toCm(CLOTHES_IN[1]);
assert.deepEqual(buy([cid3, true]), ['clothDone', [cid3, true, true]], '가게에서 사서 바로 입기 · 원래 옷 남김');
assert.ok(Object.entries(CLOTH_BY_ID[cid3].look).every(([key, v]) => JSON.stringify(JSON.parse(p.look)[key]) === JSON.stringify(v)), '산 옷을 입음');
assert.equal(JSON.stringify(JSON.parse(p.co)[slot3][key3]), JSON.stringify(orig3), '원래 입던 옷이 옷장에');
// 집 옷장: 내 집 안 옷장 가까이에서만
k.home.furn = [['wardrobe_oak', 1, 1, 0]];
const [wx, wz] = furnWorld(k.lot, k.home, 1, 1);
p.x = toCm(wx); p.z = toCm(wz + 0.5);
wear([CLOTH_BY_ID[cid].slot, null]);
assert.ok(!Object.keys(CLOTH_BY_ID[cid].look).some((key) => key in JSON.parse(p.look)), '옷장 앞에서 벗기');
wear([CLOTH_BY_ID[cid].slot, cid]);
assert.ok(Object.keys(CLOTH_BY_ID[cid].look).every((key) => key in JSON.parse(p.look)), '옷장 앞에서 입기');
// 옷장에서 원래 옷 다시 입기
wear([slot3, 'orig']);
assert.equal(JSON.stringify(JSON.parse(p.look)[key3]), JSON.stringify(orig3), '옷장에서 원래 옷 입기');
const notMine = CLOTHES.find((c) => c.slot === 'top' && !p.cl.includes(c.id)).id;
const was = p.look;
wear(['top', notMine]);
assert.equal(p.look, was, '안 산 옷은 못 입는다');
p.x = toCm(wx + 4); p.z = toCm(wz + 3);
wear([CLOTH_BY_ID[cid].slot, null]);
assert.ok(!Object.keys(CLOTH_BY_ID[cid].look).some((key) => key in JSON.parse(p.look)), '옷장에서 멀어도 벗기 (꾸미기 L 옷장)');
p.x = 0; p.z = 0;
wear([CLOTH_BY_ID[cid].slot, cid]);
assert.ok(Object.keys(CLOTH_BY_ID[cid].look).every((key) => key in JSON.parse(p.look)), '광장에서도 가진 옷 입기');


// 집 부품·가구도 상점에 판다 (공방 레벨 × 5 + 만들 때 낸 돈) · 눈사람 굿즈는 안 판다
{
  const { sellPrice } = await import('../shared/shop.js');
  assert.equal(sellPrice('floor_oak'), 5);
  assert.equal(sellPrice('trim'), 35);
  assert.equal(sellPrice('snowdoll'), 0);
}

// 2층집: 계단 앞에서 X → 다른 층 계단 앞으로 · 가구는 서 있는 층에
{
  const { stairsAt, floorHome, upOrigin } = await import('../shared/house.js');
  Object.assign(k.home, { lv: 6, debt: 0, furn: [], furn2: [] });
  const [ux, uz] = roomOrigin(k.lot);
  p.x = toCm(ux); p.z = toCm(uz + 1);
  assert.match(act('homeStairs')[1], /계단이나 방 문 앞/);
  const [sx, sz] = stairsAt(k.lot, k.home, 0);
  p.x = toCm(sx); p.z = toCm(sz);
  const { passages: pass } = await import('../shared/house.js');
  const up = pass(k.lot, k.home, 1)[0].land; // 계단 맨 위에서 → 2층 층계참 옆
  assert.deepEqual(act('homeStairs'), ['fix', [toCm(up[0]), toCm(up[1])]], '2층으로');
  p.x = toCm(up[0]); p.z = toCm(up[1]);
  p.bag.set('partition_oak', 1);
  act('homeFurn', ['partition_oak', 6, 2, 0]);
  assert.equal(k.home.furn2.length, 1, '2층에 섰으면 2층에 놓인다');
  assert.equal(k.home.furn.length, 0);
  assert.ok(Math.abs(upOrigin(k.lot)[0] - up[0]) < 6);
  assert.equal(floorHome(k.home, 1).furn[0][0], 'partition_oak');
  // Lv9: 거실 오른쪽 벽 문 → 오른쪽 방 (옆방으로 걸어 들어가듯)
  const { passages, floorOrigin, roomFloor } = await import('../shared/house.js');
  Object.assign(k.home, { lv: 9 });
  const door = passages(k.lot, k.home, 0).find((q) => q.to === 3);
  p.x = toCm(door.at[0]); p.z = toCm(door.at[1]);
  const [, [tx, tz]] = act('homeStairs');
  assert.equal(roomFloor(fromCm(tx), fromCm(tz)), 3, '오른쪽 방으로');
  assert.ok(Math.hypot(fromCm(tx) - floorOrigin(k.lot, 3)[0], fromCm(tz) - floorOrigin(k.lot, 3)[1]) < 6);
}
// 마당 꾸밈: 내 집 구역에서만, 가방에서 빠지고 치우면 보관함으로
{
  const { homeZone, yardCellAt } = await import('../shared/house.js');
  const q = homeZone(k.home);
  p.bag.set('yfence_oak', 2);
  p.x = 0; p.z = 0;
  assert.match(act('homeYard', ['yfence_oak', 0, 0, 0])[1], /내 집 구역/);
  const [cx, cz] = yardCellAt(q, 0, 1);
  p.x = toCm(cx); p.z = toCm(cz);
  assert.match(act('homeYard', ['chair_oak', 0, 0, 0])[1], /마당 꾸밈이 아니/);
  act('homeYard', ['yfence_oak', 0, 0, 0]);
  assert.deepEqual(k.home.yard, [['yfence_oak', 0, 0, 0]]);
  assert.equal(p.bag.get('yfence_oak'), 1);
  act('homeYardMove', ['yfence_oak', 0, 0, 0, 1, 0, 1]);
  assert.deepEqual(k.home.yard, [['yfence_oak', 1, 0, 1]]);
  act('homeYardOff', ['yfence_oak', 1, 0, 1]);
  assert.equal(k.home.yard.length, 0);
  assert.equal(k.home.box.yfence_oak, 1);
  assert.equal(p.bag.get('yfence_oak'), 1);
  act('homeBoxOut', ['yfence_oak', 1]);
  assert.equal(p.bag.get('yfence_oak'), 2, '마당에서도 보관함을 연다');
}
console.log('home.check: ok');
