// 우리 집 규칙 자가 점검: node shared/house.check.js
import assert from 'node:assert/strict';
import { MATS, BUILDINGS, WOOD_LEVELS } from './ages.js';
import { HOUSE_LOTS, HOUSE_LOT, HOUSE_ZONES, inLot, onRoad } from './world.js';
import { PARTS, FURNITURE, HOUSE_ITEMS, COLS, ROWS, cellOpen, craftCost, cannotCraft, newHome, putFurn, takeFurn, cleanHome, hasDoor, floors, cellAt, edgeAt, nearAt, houseSolid, lotOk, roomOrigin, roomAt, inRooms, mapKey, roomBlocked, doors, homeQuestsNew, homeQuestOpen, furnWorld, upHouse, roomSize, cannotUpHouse, ROOM_SIZE, FC, HOUSE_LV_MAX, stageParts, spotWhy, spotAhead, LOANS, STAGE_NAMES, HOME_DESK, homeDeskNear, HALL_LOT, hallBlocked } from './house.js';

// 재료는 나무 시대 것만, 레벨은 공방 Lv1~5, 이름이 나무마다 붙는다
for (const d of [...PARTS, ...FURNITURE]) {
  assert.ok(d.lv >= 1 && d.lv <= WOOD_LEVELS, d.id);
  for (const m of Object.keys(d.cost)) assert.ok(m === 'tree' || MATS[m].age === 1, `${d.id}: ${m}`);
  assert.ok(d.lv === 1 || d.price > 0, `${d.id}: Lv2 부터는 돈이 든다`);
}
assert.equal(HOUSE_ITEMS.wall_oak.name, '참나무 통나무 벽');
assert.deepEqual(craftCost('door_birch'), { birch: 3, stone: 1 });
assert.equal(craftCost('nothing'), null);
for (const id of Object.keys(HOUSE_ITEMS)) assert.ok(id.length <= 40, '가방 물건 id 길이');
assert.equal(BUILDINGS.workshop.ages[0].opens.length, WOOD_LEVELS);
// 공방에서는 가구만 만든다 (집 부품은 단계로 정해짐)
assert.match(cannotCraft('wall_oak', 1, { bag: new Map([['oak', 9]]), lv: 5 }), /만들 수 없는/);
assert.equal(cannotCraft('chair_oak', 1, { bag: new Map([['oak', 9]]), lv: 1 }), '');

// 단계마다 정해진 모양: 0 텐트·1 일반 집은 2 × 2 → Lv5 6 × 4, 칸은 늘기만, 문은 하나 (바깥쪽), 지붕은 바닥 전체
const open = (lv) => { const out = []; for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) if (cellOpen(x, z, lv)) out.push([x, z]); return out; };
assert.deepEqual([0, 1, 2, 3, 4, 5].map((lv) => floors(stageParts(lv)).length), [4, 4, 6, 12, 16, 24]);
for (let lv = 1; lv < 5; lv++) for (const c of open(lv)) assert.ok(cellOpen(...c, lv + 1));
for (let lv = 0; lv <= HOUSE_LV_MAX; lv++) {
  const st = stageParts(lv);
  assert.ok(st.parts.every(([id]) => HOUSE_ITEMS[id]), `Lv${lv} 모르는 부품`);
  assert.equal(st.parts.filter(([id]) => HOUSE_ITEMS[id].def.kind === 'door').length, 1, `Lv${lv} 문 하나`);
  assert.equal(st.roof[1], floors(st).length);
  const h = { ...newHome(), lv, at: [0, 0, 's'], ...st };
  assert.equal(doors(1, h).length, 1);
  assert.ok(!houseSolid(...doors(1, h)[0].out, [[1, h]]), `Lv${lv} 문 앞은 비어 있다`);
}
assert.equal(STAGE_NAMES.length, HOUSE_LV_MAX + 1);
assert.ok(LOANS.every((n, i) => !i || n > LOANS[i - 1]), '대출금은 단계마다 커진다');

// 집 짓는 구역: 예전 집 터 30칸이 다 들어가고, 길 위는 아니다. 겹치면 안 되고, 구역 밖이면 안 된다
for (const l of HOUSE_LOTS) assert.equal(spotWhy(l.x, l.z, l.door), '', `집 터 ${l.id} 자리`);
for (const q of HOUSE_ZONES) for (const [dx, dz] of [[0, 0], [0.4, 0.4], [-0.4, -0.4]]) assert.ok(!onRoad(q.x + dx * q.w, q.z + dz * q.d, 0.2), `구역 (${q.x}, ${q.z}) 은 길이 아니다`);
assert.match(spotWhy(0, 0, 's'), /구역/); // 광장
assert.match(spotWhy(-49, 11, 's'), /구역/); // 가운데 골목에 걸침
assert.match(spotWhy(-40, 11, 'e'), /칠 수 없어요/);
assert.equal(spotWhy(-40, 7.75, 'n', [[-40, 14.25, 's']]), '', '등을 맞댄 두 집');
assert.match(spotWhy(-40, 8.25, 'n', [[-37, 9, 's']]), /겹쳐요/);
assert.ok(inLot(-40, 11) && !inLot(0, 0));
// 바라보는 쪽에 칠 자리: 남쪽(+z)을 보면 집이 남쪽에 서고 문은 북쪽
const [ax, az, ad] = spotAhead(-40.2, 3, 0);
assert.deepEqual([ax, az, ad], [-40.25, 7.75, 'n'], '길가에서 치면 구역 끝(길)에 딱 붙는다');
assert.equal(spotWhy(ax, az, ad), '');
assert.equal(spotAhead(-40, 20, Math.PI)[2], 's');

// 단계 넓히기: 먼저 넓히고 빚, 빚을 다 갚아야 다음
const h = { ...newHome(), at: [-40, 8.25, 'n'], ...stageParts(0) };
assert.ok(homeQuestOpen(h) && !newHome().at && !homeQuestOpen(newHome()));
assert.match(cannotUpHouse(newHome()), /텐트/);
assert.equal(cannotUpHouse(h), '');
upHouse(h);
assert.equal(h.lv, 1);
assert.equal(h.debt, LOANS[1]);
assert.equal(floors(h).length, 4);
assert.match(cannotUpHouse(h), /빚/);
h.debt = 0;
upHouse(h);
assert.equal(floors(h).length, 6);
assert.deepEqual(homeQuestsNew(h), [0], '일반 집 넓히기 퀘스트');

// 가구: 방(Lv1 = 8 × 8칸) 안, 겹침, 문 앞(앞 벽 가운데 두 칸), 벽 가구는 벽에만
const f = { ...newHome(), lv: 1, at: [-40, 8.25, 'n'], ...stageParts(1) };
assert.equal(putFurn(f, 'chair_pine', 1, 1, 0), '');
assert.match(putFurn(f, 'chair_pine', 1, 1, 0), /겹쳐요/);
assert.match(putFurn(f, 'chair_pine', 8, 1, 0), /방 안/);
assert.match(putFurn(f, 'chair_pine', 4, 0, 0), /문 앞/);
assert.equal(putFurn(f, 'bed_oak', 2, 3, 1), ''); // 2×4 를 돌려 4×2
assert.match(putFurn(f, 'fossilcase_oak', 0, 6, 0), /넣을 것/);
assert.equal(putFurn(f, 'fossilcase_oak', 0, 6, 0, 'shellfossil'), '');
assert.match(putFurn(f, 'frame', 4, 4, 0), /벽에 붙여/); // 방 가운데
assert.match(putFurn(f, 'frame', 3, 0, 0), /벽에 붙여/); // 앞 벽 문 자리
assert.equal(putFurn(f, 'frame', 1, 0, 0), '');
assert.equal(putFurn(f, 'frame', 0, 1, 1), ''); // 왼쪽 벽
assert.deepEqual(takeFurn(f, 1, 0).back, { frame: 1 }); // 벽 가구를 먼저 든다
assert.deepEqual(takeFurn(f, 0, 6).back, { fossilcase_oak: 1, shellfossil: 1 });
assert.deepEqual(roomSize({ ...newHome() }), [6, 6], '텐트 안은 3 × 3m');

// 저장 → 되살리기: 같은 집, 망가진 값은 버린다
const back = cleanHome(JSON.parse(JSON.stringify({ ...f, debt: 700 })), 7);
assert.deepEqual(back.at, f.at);
assert.equal(back.lv, 1);
assert.equal(back.debt, 700);
assert.equal(back.furn.length, f.furn.length);
assert.deepEqual(back.parts, f.parts);
assert.deepEqual(cleanHome({ at: null, kit: true, lv: 3, furn: [] }), { ...newHome(), kit: true, lv: 3 }, '이사 중 (키트에 접은 집)');
assert.deepEqual(cleanHome({ at: [0, 0, 's'], lv: 9, debt: -5, furn: [['bed_oak', -5, 0, 0]], door: 7 }), { ...newHome(), kit: true }, '망가진 자리는 키트로');
assert.deepEqual(cleanHome(null), newHome());
// 예전 저장 (at 없음, 출석 번호 집 터에 부품을 끼워 지었다): 문 있는 집은 그 집 터 자리에 그 레벨로 서고, 부품은 refund
const old = cleanHome({ parts: [['floor_oak', 2, 1, -1], ['floor_oak', 3, 1, -1], ['door_oak', 2, 1, 0], ['wall_oak', 3, 1, 0]], roof: ['roof_grass', 2], trim: 'trim', lv: 3, furn: [['chair_oak', 1, 1, 0]], door: 1 }, 7);
assert.deepEqual(old.at, [HOUSE_LOTS[6].x, HOUSE_LOTS[6].z, HOUSE_LOTS[6].door]);
assert.equal(old.lv, 3);
assert.equal(old.debt, 0);
assert.equal(old.door, 1);
assert.deepEqual(old.refund, { floor_oak: 2, door_oak: 1, wall_oak: 1, roof_grass: 2, trim: 1 });
assert.equal(old.furn.length, 1);
assert.equal(cleanHome(JSON.parse(JSON.stringify(old)), 7).refund.floor_oak, 2, '아직 못 돌려준 refund 는 저장에 남는다');
const noDoor = cleanHome({ parts: [['floor_oak', 2, 1, -1]], lv: 1, furn: [] }, 7);
assert.ok(!noDoor.at && noDoor.lv === 0 && noDoor.refund.floor_oak === 1, '문 없던 예전 집은 텐트부터');
// 아주 예전 저장 (lv 도 없음, 집 안이 바닥 모양이던 때): 안 맞는 가구는 빈 자리로, 자리가 없으면 spill (주인 가방으로)
const oldParts = [['floor_oak', 2, 1, -1], ['door_oak', 2, 1, 0]];
const crowd = cleanHome({ parts: oldParts, furn: Array.from({ length: 12 }, (_, i) => ['bed_oak', 30 + i, 0, 0]) }, 7);
assert.ok(crowd.furn.length >= 4 && crowd.furn.length + crowd.spill.length === 12, '침대 12개 중 들어가는 만큼');
assert.equal(cleanHome(JSON.parse(JSON.stringify(crowd)), 7).spill.length, crowd.spill.length, 'spill 은 저장에 남는다');

// 집 자리 좌표: 짓는 자리는 집 자리 안, 앞(마당)은 문 쪽, 바닥이 길을 막는다
for (const at of [[-40, 8.25, 'n'], [-63, 14.5, 's']]) {
  for (const [x, z] of [[0, 0], [5, 3], [0, -2]]) {
    const [wx, wz] = cellAt(at, x, z);
    assert.ok(Math.abs(wx - at[0]) <= HOUSE_LOT.w / 2 - 0.5 && Math.abs(wz - at[1]) <= HOUSE_LOT.d / 2 - 0.5, `칸 (${x},${z}) 이 집 자리 안`);
  }
  const road = at[2] === 's' ? 1 : -1;
  assert.ok((cellAt(at, 2, -1)[1] - cellAt(at, 2, 0)[1]) * road > 0, '마당이 문 쪽');
  assert.deepEqual(edgeAt(at, 2, 1, 0).map((n) => +n.toFixed(2)), cellAt(at, 2, 1).map((n, k) => +(n + (k ? road * 0.5 : 0)).toFixed(2)), '앞 선은 칸의 문 쪽');
}
const [wx, wz] = cellAt(f.at, 2, 1);
assert.ok(houseSolid(wx, wz, [[7, f]]));
assert.ok(!houseSolid(wx, wz, [[7, newHome()]]), '안 친 집은 안 막는다');
assert.ok(nearAt(f.at, f.at[0], f.at[1]) && !nearAt(f.at, 0, 0) && !nearAt(null, 0, 0) && !lotOk(0) && lotOk(30) && !lotOk(31));
// 집 안: 집 번호마다 방 하나, 같은 방끼리만
for (let lot = 1; lot <= 30; lot++) {
  const [ox, oz] = roomOrigin(lot);
  assert.equal(roomAt(ox + 5.9, oz - 3.9), lot);
  assert.ok(inRooms(ox, oz) && Math.abs(oz) < 327);
}
assert.equal(roomAt(0, 0), 0);
assert.equal(mapKey(0, 0, true), 'f');
assert.notEqual(mapKey(...roomOrigin(3), false), mapKey(...roomOrigin(4), false));
// 집 안 = 네모 방 (가운데 = roomOrigin). 벽 안만 걷고, 가구는 막고 (방석·벽 가구는 지나감)
const [ox7, oz7] = roomOrigin(7);
const bare = { ...f, furn: [] };
assert.ok(!roomBlocked(7, bare, ox7, oz7), '방 가운데');
assert.ok(roomBlocked(7, bare, ox7 + 2.1, oz7), '옆 벽 밖');
assert.ok(roomBlocked(7, bare, ox7, oz7 + 1.9), '앞 벽');
assert.ok(roomBlocked(7, f, ...furnWorld(7, f, 3, 3)), '침대 위는 못 간다');
const soft = { ...bare, furn: [['cushion', 4, 4, 0], ['frame', 0, 4, 1]] };
assert.ok(!roomBlocked(7, soft, ...furnWorld(7, soft, 4, 4)) && !roomBlocked(7, soft, ...furnWorld(7, soft, 1, 4), 0.2), '방석·벽 가구는 밟고 지나간다');
const fd = doors(7, bare)[0];
const row = { ...bare, furn: [] };
for (let fx = 2; fx < 6; fx++) putFurn(row, 'box_oak', fx, 1, 0);
assert.equal(row.furn.length, 4);
assert.ok(!roomBlocked(7, row, ...fd.in, 0.2), '문 앞 자리');
// 넓히기: 방이 사방으로 커지고 가구는 세상 자리 그대로. Lv5 도 20m 간격 안
const up = structuredClone(f);
const was = furnWorld(7, up, up.furn[0][1], up.furn[0][2]);
upHouse(up);
assert.equal(up.lv, 2);
assert.deepEqual(roomSize(up), [12, 8]);
assert.deepEqual(furnWorld(7, up, up.furn[0][1], up.furn[0][2]), was);
const hung = { ...structuredClone(bare), lv: 0, furn: [] };
for (const [x, z, r] of [[1, 0, 0], [0, 3, 1], [2, 5, 2], [5, 3, 3]]) assert.equal(putFurn(hung, 'frame', x, z, r), '');
for (let i = 0; i < HOUSE_LV_MAX; i++) {
  upHouse(hung);
  const again = { ...structuredClone(hung), furn: [] };
  for (const g of hung.furn) assert.equal(putFurn(again, ...g.slice(0, 4)), '', `Lv${hung.lv} 벽 가구 ${g}`);
}
assert.ok(ROOM_SIZE.every(([w, dd]) => w * FC < 19 && dd * FC < 19 && w % 2 === 0));
// 꾸미기 퀘스트: 텐트를 안 쳤으면 닫혀 있고, 마친 단계만 새로, 받은 것은 다시 안 준다
assert.deepEqual(homeQuestsNew({ ...newHome(), lv: 3 }), [], '안 친 집');
const qd = { ...bare, furn: [['chair_oak', 1, 5, 0], ['desk_pine', 3, 5, 0], ['box_oak', 1, 3, 0]] };
assert.deepEqual(homeQuestsNew(qd), [0, 1, 2]);
assert.deepEqual(homeQuestsNew(qd, 0b011), [2]);
// 마을회관 창구 3: 손님이 설 수 있는 자리이고, 창구 1·2 앞은 아니다
assert.ok(!hallBlocked(...HOME_DESK) && roomAt(...HOME_DESK) === HALL_LOT && homeDeskNear(...HOME_DESK));
assert.ok(!homeDeskNear(-30, HOME_DESK[1]) && !homeDeskNear(-32.3, HOME_DESK[1]) && !homeDeskNear(0, 0));
console.log('house: 모두 통과');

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
