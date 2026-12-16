// 우리 집 규칙 자가 점검: node shared/house.check.js
import assert from 'node:assert/strict';
import { MATS, BUILDINGS, WOOD_LEVELS } from './ages.js';
import { PARTS, FURNITURE, HOUSE_ITEMS, COLS, ROWS, cellOpen, craftCost, newHome, putPart, takePart, putRoof, takeRoof, putFurn, takeFurn, cleanHome, hasDoor, floors, cellAt, edgeAt, nearLot, houseSolid, lotOk, roomOrigin, roomAt, inRooms, mapKey, roomBlocked, doors, homeQuestsNew, furnWorld, upHouse, roomSize, cannotUpHouse, ROOM_SIZE, FC } from './house.js';

// 재료는 나무 시대 것만, 레벨은 공방 Lv1~5, 이름이 나무마다 붙는다
for (const d of [...PARTS, ...FURNITURE]) {
  assert.ok(d.lv >= 1 && d.lv <= WOOD_LEVELS, d.id);
  for (const m of Object.keys(d.cost)) assert.ok(m === 'tree' || MATS[m].age === 1, `${d.id}: ${m}`);
  assert.ok(d.lv === 1 || d.price > 0, `${d.id}: Lv2 부터는 돈이 든다`);
}
assert.equal(HOUSE_ITEMS.wall_oak.name, '참나무 통나무 벽');
assert.deepEqual(craftCost('door_birch'), { birch: 3, stone: 1 });
assert.deepEqual(craftCost('roof_grass'), { branch: 3 });
assert.equal(craftCost('nothing'), null);
for (const id of Object.keys(HOUSE_ITEMS)) assert.ok(id.length <= 40, '가방 물건 id 길이');
assert.equal(BUILDINGS.workshop.ages[0].opens.length, WOOD_LEVELS);

// 짓는 자리: Lv1 2×2 → Lv2 2×3 → Lv3 4×3 → Lv4 4×4 → Lv5 6×4, 레벨이 오르면 칸이 늘기만 한다
const open = (lv) => { const out = []; for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) if (cellOpen(x, z, lv)) out.push([x, z]); return out; };
assert.deepEqual([1, 2, 3, 4, 5].map((lv) => open(lv).length), [4, 6, 12, 16, 24]);
for (let lv = 1; lv < 5; lv++) for (const c of open(lv)) assert.ok(cellOpen(...c, lv + 1));

// 첫 오두막 (공방 Lv1): 바닥 2×2, 둘레 8선 = 벽 7 + 문 1
const h = newHome();
const ok = (r) => assert.equal(r.err, '', r.err);
assert.match(putPart(h, 1, 'floor_oak', 0, 0, -1).err, /Lv5/); // 아직 안 열린 칸
ok(putPart(h, 1, 'floor_oak', 2, 1, -1));
assert.match(putPart(h, 1, 'floor_oak', 3, 3, -1).err, /Lv2/);
assert.match(putPart(h, 2, 'floor_oak', 3, 3, -1).err, /이어/); // 떨어진 칸
for (const [x, z] of [[3, 1], [2, 2], [3, 2]]) ok(putPart(h, 1, 'floor_oak', x, z, -1));
ok(putPart(h, 1, 'wall_oak', 3, 1, 1)); // 집 안쪽 선에도 벽은 된다 (방 나누기)
assert.deepEqual(takePart(h, 3, 1, 1).back, { wall_oak: 1 });
assert.match(putPart(h, 1, 'door_oak', 3, 2, 1).err, /바깥쪽/); // 안쪽 선에 문은 안 됨
assert.match(putPart(h, 1, 'wall_oak', 0, 0, 0).err, /바닥 가장자리/);
const outer = [[2, 1, 0], [3, 1, 0], [2, 1, 1], [2, 2, 1], [4, 1, 1], [4, 2, 1], [2, 3, 0]];
for (const [x, z, s] of outer) ok(putPart(h, 1, 'wall_oak', x, z, s));
assert.ok(!hasDoor(h));
assert.match(putPart(h, 1, 'door_oak', 2, 1, 0).err, /먼저 떼어요/);
ok(putPart(h, 1, 'door_oak', 3, 3, 0));
assert.ok(hasDoor(h));
assert.match(putPart(h, 2, 'floor_oak', 3, 3, -1).err, /문 앞/); // 문을 막는 바닥
assert.match(putRoof(h, 'roof_grass', 3).err, /4개/);
const r = putRoof(h, 'roof_grass', 4);
assert.equal(r.use, 4);
// 바닥을 넓히면 지붕이 내려와 조각이 돌아온다
assert.deepEqual(putPart(h, 2, 'floor_oak', 2, 3, -1).back, { roof_grass: 4 });
assert.equal(h.roof, null);

// 가구: 방(Lv1 = 8 × 8칸) 안, 겹침, 문 앞(앞 벽 가운데 두 칸), 벽 가구는 벽에만
assert.equal(putFurn(h, 'chair_pine', 1, 1, 0), '');
assert.match(putFurn(h, 'chair_pine', 1, 1, 0), /겹쳐요/);
assert.match(putFurn(h, 'chair_pine', 8, 1, 0), /방 안/);
assert.match(putFurn(h, 'chair_pine', 4, 0, 0), /문 앞/);
assert.equal(putFurn(h, 'bed_oak', 2, 3, 1), ''); // 2×4 를 돌려 4×2
assert.match(putFurn(h, 'fossilcase_oak', 0, 6, 0), /넣을 것/);
assert.equal(putFurn(h, 'fossilcase_oak', 0, 6, 0, 'shellfossil'), '');
assert.match(putFurn(h, 'frame', 4, 4, 0), /벽에 붙여/); // 방 가운데
assert.match(putFurn(h, 'frame', 3, 0, 0), /벽에 붙여/); // 앞 벽 문 자리
assert.equal(putFurn(h, 'frame', 1, 0, 0), ''); // 앞 벽 (의자 앞이어도 벽 가구는 따로)
assert.equal(putFurn(h, 'frame', 0, 1, 1), ''); // 왼쪽 벽
assert.deepEqual(takeFurn(h, 1, 0).back, { frame: 1 }); // 벽 가구를 먼저 든다
assert.deepEqual(takeFurn(h, 0, 6).back, { fossilcase_oak: 1, shellfossil: 1 });
ok(putPart(h, 2, 'wall_oak', 3, 2, 1)); // 집 안 가구는 바깥 벽·바닥과 상관없다
assert.deepEqual(takePart(h, 3, 2, 1).back, { wall_oak: 1 });

// 바닥 떼기: 둘로 나뉘면 안 됨, 떨어진 벽은 돌아온다
const g = newHome();
for (const x of [1, 2, 3]) ok(putPart(g, 3, 'floor_oak', x, 1, -1));
ok(putPart(g, 3, 'wall_oak', 1, 1, 1));
ok(putPart(g, 3, 'door_oak', 3, 1, 0));
assert.match(takePart(g, 2, 1, -1).err, /둘로/);
assert.deepEqual(takePart(g, 1, 1, -1).back, { floor_oak: 1, wall_oak: 1 });
assert.deepEqual(takePart(g, 3, 1, -1).back, { floor_oak: 1, door_oak: 1 });
assert.equal(floors(g).length, 1);
ok(putRoof(g, 'roof_log_pine', 1));
assert.deepEqual(takeRoof(g).back, { roof_log_pine: 1 });

// 마당 장식은 마당에만
assert.match(putPart(g, 4, 'fence', 0, 0, -1).err, /마당/);
ok(putPart(g, 4, 'fence', 0, -1, -1));

// 저장 → 되살리기: 같은 집, 망가진 값은 버린다
ok(putRoof(h, 'roof_grass', 5));
const back = cleanHome(JSON.parse(JSON.stringify({ ...h, parts: [...h.parts].reverse() })));
assert.equal(floors(back).length, floors(h).length);
assert.equal(back.parts.length, h.parts.length);
assert.deepEqual(back.roof, h.roof);
assert.equal(back.furn.length, h.furn.length);
const bad = cleanHome({ parts: [['floor_oak', 99, 0, -1], ['gold', 1, 1, -1], 'x'], roof: ['roof_grass', 9], furn: [['bed_oak', -5, 0, 0]], door: 7, lv: 9 });
assert.deepEqual(bad, newHome());
assert.deepEqual(cleanHome(null), newHome());
// 예전 저장 (lv 없음, 집 안이 바닥 모양이던 때): 안 맞는 가구는 빈 자리로 옮기고, 자리가 없으면 spill 로 (주인 가방으로)
const moved = cleanHome({ ...JSON.parse(JSON.stringify(h)), lv: undefined, furn: [['bed_oak', 9, 5, 1], ['chair_oak', 20, 14, 0], ['frame', 8, 4, 0]] });
assert.equal(moved.furn.length, 3);
assert.equal(moved.spill, undefined);
const crowd = cleanHome({ ...JSON.parse(JSON.stringify(h)), lv: undefined, furn: Array.from({ length: 12 }, (_, i) => ['bed_oak', 30 + i, 0, 0]) });
assert.ok(crowd.furn.length >= 6 && crowd.furn.length + crowd.spill.length === 12, '침대 12개 중 들어가는 만큼');
assert.equal(cleanHome(JSON.parse(JSON.stringify(crowd))).spill.length, crowd.spill.length, 'spill 은 저장에 남는다');

// 첫 오두막 재료 (문서 6-2 의 '목재 약 32 · 나뭇가지 12')
const hut = { floor_oak: 4, wall_oak: 7, door_oak: 1, roof_grass: 4 };
const sum = {};
for (const [id, n] of Object.entries(hut)) for (const [m, k] of Object.entries(craftCost(id))) sum[m] = (sum[m] ?? 0) + k * n;
assert.deepEqual(sum, { oak: 32, stone: 1, branch: 12 });

// 집 터 좌표: 번호 = 순서, 짓는 자리는 집 터 안, 앞(마당)은 길 쪽, 바닥이 길을 막는다
import('./world.js').then(({ HOUSE_LOTS, HOUSE_LOT }) => {
  HOUSE_LOTS.forEach((l, i) => assert.equal(l.id, i + 1));
  for (const lot of [1, 6]) {
    const l = HOUSE_LOTS[lot - 1];
    for (const [x, z] of [[0, 0], [5, 3], [0, -2]]) {
      const [wx, wz] = cellAt(lot, x, z);
      assert.ok(Math.abs(wx - l.x) <= HOUSE_LOT.w / 2 - 0.5 && Math.abs(wz - l.z) <= HOUSE_LOT.d / 2 - 0.5, `칸 (${x},${z}) 이 집 터 안`);
    }
    const road = l.door === 's' ? 1 : -1; // 길 쪽 z 방향
    assert.ok((cellAt(lot, 2, -1)[1] - cellAt(lot, 2, 0)[1]) * road > 0, '마당이 길 쪽');
    assert.deepEqual(edgeAt(lot, 2, 1, 0).map((n) => +n.toFixed(2)), cellAt(lot, 2, 1).map((n, k) => +(n + (k ? road * 0.5 : 0)).toFixed(2)), '앞 선은 칸의 길 쪽');
  }
  const [wx, wz] = cellAt(7, 2, 1);
  assert.ok(houseSolid(wx, wz, [[7, h]]));
  assert.ok(!houseSolid(wx, wz, [[8, h]]));
  assert.ok(nearLot(7, HOUSE_LOTS[6].x, HOUSE_LOTS[6].z) && !nearLot(7, 0, 0) && !lotOk(0) && lotOk(30) && !lotOk(31));
  // 집 안: 집 터마다 방 하나, 같은 방끼리만, 바닥 위만 걷고 벽은 막고, 문 앞 자리는 드나들 수 있는 곳
  for (let lot = 1; lot <= 30; lot++) {
    const [ox, oz] = roomOrigin(lot);
    assert.equal(roomAt(ox + 5.9, oz - 3.9), lot);
    assert.ok(inRooms(ox, oz) && Math.abs(oz) < 327);
  }
  assert.equal(roomAt(0, 0), 0);
  assert.equal(mapKey(0, 0, true), 'f');
  assert.notEqual(mapKey(...roomOrigin(3), false), mapKey(...roomOrigin(4), false));
  // 집 안 = 네모 방 (Lv1 4 × 4m, 가운데 = roomOrigin). 벽 안만 걷고, 가구는 막고 (방석·벽 가구는 지나감)
  const [ox7, oz7] = roomOrigin(7);
  const bare = { ...h, furn: [] };
  assert.ok(!roomBlocked(7, bare, ox7, oz7), '방 가운데');
  assert.ok(roomBlocked(7, bare, ox7 + 2.1, oz7), '옆 벽 밖');
  assert.ok(roomBlocked(7, bare, ox7, oz7 + 1.9), '앞 벽');
  assert.ok(roomBlocked(7, h, ...furnWorld(7, h, 3, 3)), '침대 위는 못 간다');
  const soft = { ...bare, furn: [['cushion', 4, 4, 0], ['frame', 0, 4, 1]] };
  assert.ok(!roomBlocked(7, soft, ...furnWorld(7, soft, 4, 4)) && !roomBlocked(7, soft, ...furnWorld(7, soft, 1, 4), 0.2), '방석·벽 가구는 밟고 지나간다');
  // 문 앞 한 줄 바로 뒤에 가구가 있어도 집 안 문 앞 자리는 비어 있다
  const fd = doors(7, bare)[0];
  const row = { ...bare, furn: [] };
  for (let fx = 2; fx < 6; fx++) putFurn(row, 'box_oak', fx, 1, 0);
  assert.equal(row.furn.length, 4);
  assert.ok(!roomBlocked(7, row, ...fd.in, 0.2), '문 앞 자리');
  // 집 레벨: 방이 사방으로 커지고 가구는 세상 자리 그대로. Lv5 도 20m 간격 안
  const up = structuredClone(h);
  const was = furnWorld(7, up, up.furn[0][1], up.furn[0][2]);
  upHouse(up);
  assert.equal(up.lv, 2);
  assert.deepEqual(roomSize(up), [12, 8]);
  assert.deepEqual(furnWorld(7, up, up.furn[0][1], up.furn[0][2]), was);
  // 벽 가구는 넓어진 방의 제 벽에 그대로 붙는다 (앞 · 왼쪽 · 뒤 · 오른쪽)
  const hung = { ...structuredClone(bare), furn: [] };
  for (const [x, z, r] of [[1, 0, 0], [0, 3, 1], [2, 7, 2], [7, 3, 3]]) assert.equal(putFurn(hung, 'frame', x, z, r), '');
  for (let i = 0; i < 4; i++) {
    upHouse(hung);
    const again = { ...structuredClone(hung), furn: [] };
    for (const f of hung.furn) assert.equal(putFurn(again, ...f.slice(0, 4)), '', `Lv${hung.lv} 벽 가구 ${f}`);
  }
  assert.ok(ROOM_SIZE.every(([w, dd]) => w * FC < 19 && dd * FC < 19 && w % 2 === 0));
  assert.match(cannotUpHouse(newHome(), { bag: new Map(), lv: 5 }), /문 있는/);
  assert.match(cannotUpHouse(h, { bag: new Map(), lv: 1 }), /가구 공방이 Lv2/);
  assert.match(cannotUpHouse(h, { bag: new Map(), lv: 2 }), /재료가 모자라요/);
  const rich = new Map([['oak', 20], ['stone', 10]]);
  assert.match(cannotUpHouse(h, { bag: rich, lv: 2, shop: 1, money: 0 }), /돈이/);
  assert.equal(cannotUpHouse(h, { bag: rich, lv: 2, shop: 1, money: 30 }), '');
  assert.equal(cannotUpHouse(h, { bag: rich, lv: 2 }), '', '상점 전에는 돈이 안 든다');
  const d = doors(7, h);
  assert.equal(d.length, 1);
  assert.ok(!roomBlocked(7, h, ...d[0].in), '집 안 문 앞');
  assert.ok(!houseSolid(...d[0].out, [[7, h]]), '바깥 문 앞');
  assert.ok(houseSolid(...cellAt(7, 3, 2), [[7, h]]));
  // 꾸미기 퀘스트: 문이 없으면 닫혀 있고, 마친 단계만 새로, 받은 것은 다시 안 준다
  const qh = newHome();
  assert.deepEqual(homeQuestsNew({ ...qh, roof: ['roof_grass', 1] }), [], '문 없는 집');
  const qd = { ...bare, roof: ['roof_grass', 4], furn: [['chair_oak', 9, 5, 0], ['desk_pine', 12, 5, 0], ['box_oak', 9, 9, 0]] };
  assert.deepEqual(homeQuestsNew(qd), [0, 1, 2]);
  assert.deepEqual(homeQuestsNew(qd, 0b011), [2]);
  console.log('house: 모두 통과');
});

// 공사 게시판: 가게 방 안에 서 있고 (막힘), 앞(방 안쪽 -z 0.8m)에 서서 X 를 누를 수 있다
{
  const { BUILD_BOARDS, boardNear, VISITS } = await import('./house.js');
  for (const [id, [x, z]] of Object.entries(BUILD_BOARDS)) {
    assert.equal(roomAt(x, z), VISITS[id].lot, `${id} 게시판은 그 가게 안`);
    assert.ok(VISITS[id].blocked(x, z), `${id} 게시판 자리는 막힘`);
    assert.ok(!VISITS[id].blocked(x, z - 0.8) && boardNear(id, x, z - 0.8), `${id} 게시판 앞에 서서 쓸 수 있음`);
    assert.ok(Math.hypot(x - VISITS[id].in[0], z - VISITS[id].in[1]) > 1.2, `${id} 게시판은 안 문 앞을 막지 않음`);
  }
  console.log('house: 공사 게시판 통과');
}
