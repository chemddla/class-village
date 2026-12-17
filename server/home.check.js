// 우리 집 서버 자가 점검: node server/home.check.js (가짜 방에서 공방 작업대 만들기)
import assert from 'node:assert/strict';
import { toCm, fromCm, FURN_BENCH, HOUSE_LOTS } from '../shared/world.js';
import { putPart, doors, roomAt, roomOrigin, furnWorld, CLOTHES_IN, FITTING, ACC_SHOP } from '../shared/house.js';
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

assert.match(craft('wall_oak', 1)[1], /가까이/);
p.x = toCm(FURN_BENCH.x); p.z = toCm(FURN_BENCH.z);
assert.match(craft('wall_oak', 1)[1], /Lv1/); // 빈 터: 아직 못 만든다
room.village.work.workshop = { s: 1, got: {} }; // 공방 Lv1
assert.deepEqual(craft('wall_oak', 3), ['homeMade', ['wall_oak', 3, 0]]);
assert.equal(p.bag.get('oak'), 11);
assert.equal(p.bag.get('wall_oak'), 3);
assert.match(craft('wall_oak', 5)[1], /재료가 모자라요/);
assert.match(craft('window_oak', 1)[1], /Lv2/);
assert.deepEqual(craft('door_oak', 1), ['homeMade', ['door_oak', 1, 0]]);
assert.equal(p.bag.get('stone'), 2);
craft('nothing', 1); // 모르는 물건은 대답하지 않는다
assert.equal(said.at(-1)[1][0], 'door_oak');

// 상점이 서면 Lv2 부터 돈이 든다 (Lv1 부품은 공짜 그대로)
room.village.work.workshop = { s: 2, got: {} };
room.village.work.shop = { s: 1, got: {} };
p.bag.set('branch', 10);
assert.match(craft('window_oak', 1)[1], /돈이 모자라요/);
p.c = 10;
assert.deepEqual(craft('window_oak', 2), ['homeMade', ['window_oak', 2, 6]]);
assert.equal(p.c, 4);
assert.deepEqual(craft('floor_oak', 1), ['homeMade', ['floor_oak', 1, 0]]);
assert.ok(BUILDINGS.workshop);

// 짓기: 체험 학생은 빈 집 터를 받고, 내 집 터 가까이에서만, 가방의 부품으로, 떼면 돌려받는다
room.who = new Map();
const sync = [];
room.broadcast = (t, m) => sync.push([t, m]);
const j = room.homeJoin('n:시험', '시험', undefined, { lot: 0 });
assert.ok(j.lot >= 1, '빈 집 터 받음');
room.who.set('s1', j);
const l = HOUSE_LOTS[j.lot - 1];
const act = (t, m) => { client.userData.homeAt = 0; handlers[t](client, m); return said.at(-1); };
assert.match(act('homePut', ['floor_oak', 2, 1, -1])[1], /가까이/);
p.x = toCm(l.x); p.z = toCm(l.z);
act('homePut', ['floor_oak', 2, 1, -1]);
assert.equal(sync.at(-1)[1][0], j.lot);
assert.equal(p.bag.get('floor_oak'), undefined, '바닥 하나 씀');
assert.match(act('homePut', ['floor_oak', 3, 1, -1])[1], /가방에 그 부품이 없어요/);
act('homePut', ['wall_oak', 2, 1, 0]);
assert.equal(j.home.parts.length, 2);
assert.equal(room.homes.get(j.lot).home, j.home, '방의 집 목록과 같은 물건');
assert.match(act('homePut', ['wall_oak', 9, 9, 0])[1], /가장자리/);
p.bag.set('roof_grass', 3);
act('homeRoof', 'roof_grass');
assert.deepEqual(j.home.roof, ['roof_grass', 1]);
assert.equal(p.bag.get('roof_grass'), 2);
act('homeTake', [2, 1, -1]); // 바닥을 떼면 벽·지붕도 돌아온다
assert.equal(j.home.parts.length, 0);
assert.equal(p.bag.get('floor_oak'), 1);
assert.equal(p.bag.get('wall_oak'), 3);
assert.equal(p.bag.get('roof_grass'), 3);
room.homeLeave(j);
assert.ok(!room.homes.has(j.lot), '안 짓고 나간 체험 학생의 집 터는 비운다');
// 집 안 드나들기: 바깥 문 앞에서 들어가 집 안 문 앞으로, 다시 나오면 바깥 문 앞으로. 문에서 멀면 안 됨
room.last = new Map();
const k = room.homeJoin('n:손님', '손님', undefined, { lot: 0 });
for (const [id, x, z, sd] of [['floor_oak', 2, 1, -1], ['floor_oak', 3, 1, -1], ['door_oak', 2, 1, 0]]) assert.equal(putPart(k.home, 1, id, x, z, sd).err, '');
const [door] = doors(k.lot, k.home);
p.x = 0; p.z = 0;
assert.match(act('homeIn', k.lot)[1], /문 앞에서/);
p.x = toCm(door.out[0]); p.z = toCm(door.out[1]);
assert.deepEqual(act('homeIn', k.lot), ['fix', [toCm(door.in[0]), toCm(door.in[1])]]);
assert.equal(roomAt(fromCm(p.x), fromCm(p.z)), k.lot);
assert.ok(!room.roomBlockedAt(fromCm(p.x), fromCm(p.z), 0.2), '집 안 문 앞은 걸을 수 있다');
assert.ok(room.roomBlockedAt(...roomOrigin(k.lot === 30 ? 29 : k.lot + 1), 0.2), '다른 빈 집 안은 막힘');
// 집 안 꾸미기: 내 집 안에서만, 가방의 가구로, 들면 돌아온다
room.who.set('s1', k);
p.bag.set('chair_oak', 1);
p.x = 0; p.z = 0;
assert.match(act('homeFurn', ['chair_oak', 1, 1, 0])[1], /내 집 안/); // 아직 밖
p.x = toCm(door.in[0]); p.z = toCm(door.in[1]);
const before = sync.length;
act('homeFurn', ['chair_oak', 1, 1, 0]);
assert.equal(sync.length, before + 1, '모두에게 알림');
assert.equal(k.home.furn.length, 1);
assert.ok(!p.bag.has('chair_oak'));
assert.match(act('homeFurn', ['chair_oak', 2, 1, 0])[1], /가방에/);
act('homeFurnOff', [1, 1]);
assert.equal(k.home.furn.length, 0);
assert.equal(p.bag.get('chair_oak'), 1);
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
// 지붕·장식만 바꾸면 안의 친구는 그대로, 벽·바닥이 바뀌면 문 밖으로 (까닭을 알림)
act('homeDoor', 0);
visit('homeIn', k.lot);
assert.ok(inside(q));
p.bag.set('roof_grass', 2);
act('homeRoof', 'roof_grass');
assert.ok(k.home.roof && inside(q), '지붕은 방 모양이 아님');
act('homePut', ['wall_oak', 3, 1, 0]);
assert.ok(inside(q), '바깥 벽은 집 안과 상관없다');
p.bag.set('door_oak', 1);
act('homePut', ['door_oak', 4, 1, 1]);
assert.ok(!inside(q), '문이 바뀌면 나간다');
assert.match(said2.at(-1)[1], /문이 바뀌어서/);
// 집 안 끼임 탈출 = 문 밖으로
visit('homeIn', k.lot);
assert.ok(room.homeEscape(client2, q) && !inside(q));
// 가방 칸이 다 차면 새 종류는 돌려받지 못하고, 만들지도 못한다
for (let i = 0; p.bag.size < 20; i++) p.bag.set(`junk${i}`, 1);
p.bag.delete('roof_grass');
assert.match(act('homeRoofOff')[1], /가방 칸/);
assert.ok(k.home.roof, '그대로');
p.x = toCm(FURN_BENCH.x); p.z = toCm(FURN_BENCH.z);
p.bag.delete('chair_oak'); p.bag.delete('junk0'); p.bag.set('oak', 5);
for (let i = 100; p.bag.size < 20; i++) p.bag.set(`junk${i}`, 1);
assert.match(craft('chair_oak', 1)[1], /가방 칸/);
// 가구는 부딪힌다: 새 가구 자리에 서 있던 손님은 집 안 문 앞으로 비킨다
p.bag.delete('junk1'); p.bag.set('chair_oak', 1);
const [door2] = doors(k.lot, k.home);
p.x = toCm(door2.in[0]); p.z = toCm(door2.in[1]);
const [sx, sz] = furnWorld(k.lot, k.home, 5, 3);
q.x = toCm(sx); q.z = toCm(sz);
act('homeFurn', ['chair_oak', 5, 3, 0]);
assert.equal(k.home.furn.length, 1);
assert.deepEqual(said2.at(-1), ['fix', [toCm(door2.in[0]), toCm(door2.in[1])]]);
assert.ok(room.roomBlockedAt(sx, sz, 0.2), '의자 자리는 막힘');
// 꾸미기 퀘스트: 문 있는 집에서 지붕을 올렸으니 첫 단계 보상을 한 번만 받았다 (저장에도 남는다)
assert.equal(k.hq & 1, 1);
assert.equal(said.filter(([t, m]) => t === 'homeQuest' && m[0] === 0).length, 1);
assert.ok(p.xp >= 30);
assert.equal(room.homeJoin('n:새로', '새로', undefined, { hq: 5 }).hq, 5, '저장한 보상 비트');
// 집 레벨 올리기: 재료·돈을 내면 집 안이 넓어지고 가구는 제자리 (칸 번호만 밀림)
const chairAt = furnWorld(k.lot, k.home, k.home.furn[0][1], k.home.furn[0][2]);
p.bag.set('oak', 30); p.bag.set('stone', 10); p.c = 50;
act('homeUp');
assert.equal(k.home.lv, 2);
assert.equal(p.c, 20);
assert.equal(p.bag.get('oak'), 10);
assert.ok(!p.bag.has('stone'));
assert.deepEqual(furnWorld(k.lot, k.home, k.home.furn[0][1], k.home.furn[0][2]), chairAt);
assert.match(act('homeUp')[1], /가구 공방이 Lv3/);
// 예전 저장에서 자리가 없던 가구는 주인이 들어올 때 가방으로
k.home.spill = [['bed_oak', 0, 0, 0]];
p.bag.delete('junk2');
handlers.homes(client);
assert.equal(p.bag.get('bed_oak'), 1);
assert.equal(k.home.spill, undefined);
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
console.log('home.check: ok');

// 집 부품·가구도 상점에 판다 (공방 레벨 × 5 + 만들 때 낸 돈) · 눈사람 굿즈는 안 판다
{
  const { sellPrice } = await import('../shared/shop.js');
  assert.equal(sellPrice('floor_oak'), 5);
  assert.equal(sellPrice('trim'), 35);
  assert.equal(sellPrice('snowdoll'), 0);
}
