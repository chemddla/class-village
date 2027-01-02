// 우리 집 규칙 자가 점검: node shared/house.check.js
import assert from 'node:assert/strict';
import { MATS, BUILDINGS, WOOD_LEVELS } from './ages.js';
import { HOUSE_LOTS, HOUSE_LOT, HOUSE_ZONES, inLot, onRoad, zoneAt, lakeDist, PLOTS, shoreN, islandN, BEACH, riverCenterZ, RIVER_HALF_WIDTH } from './world.js';
import { PARTS, FURNITURE, HOUSE_ITEMS, COLS, ROWS, cellOpen, craftCost, cannotCraft, newHome, putFurn, takeFurn, cleanHome, hasDoor, floors, cellAt, edgeAt, nearAt, houseSolid, lotOk, roomOrigin, roomAt, inRooms, mapKey, roomBlocked, doors, homeQuestsNew, homeQuestOpen, furnWorld, upHouse, roomSize, cannotUpHouse, ROOM_SIZE, FC, HOUSE_LV_MAX, stageParts, spotWhy, spotAhead, putYard, takeYard, fitYard, putSkin, takeSkin, skinOf, yardCellAt, LOANS, HOUSE_NEED_LV, STAGE_NAMES, HOME_DESK, homeDeskNear, HALL_LOT, hallBlocked, furnAt, standOn, moveFurn, furnCells, boxTake, moveYard, yardAt, yardBase } from './house.js';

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

// 집 구역 (2026-12-19): 30곳 넘게, 구역마다 텐트 자리의 두 배, 길·호수·건물 터·바닷가와 안 겹치고, 한 구역에 집 하나
assert.ok(HOUSE_ZONES.length >= 30, `집 구역 ${HOUSE_ZONES.length}곳`);
for (const q of HOUSE_ZONES) {
  assert.ok(q.w === HOUSE_LOT.w * 2 && q.d === HOUSE_LOT.d * 2, `구역 ${q.id} 크기`);
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    const [x, z] = [q.x - q.w / 2 + (q.w * i) / 8, q.z - q.d / 2 + (q.d * j) / 8];
    assert.ok(!onRoad(x, z, -0.05), `구역 ${q.id} (${x}, ${z}) 은 길이 아니다`);
    assert.ok(lakeDist(x, z) > 1 && !PLOTS.some((p) => Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2), `구역 ${q.id} 호수·건물 터`);
    assert.ok(shoreN(x, z) - islandN(x, z) > BEACH.grass + 1, `구역 ${q.id} (${x}, ${z}) 는 바닷가에서 떨어져 있다`);
    assert.ok(Math.abs(z - riverCenterZ(x)) > RIVER_HALF_WIDTH + 3, `구역 ${q.id} 강`);
  }
  for (const k of HOUSE_ZONES) assert.ok(k === q || Math.abs(k.x - q.x) >= q.w || Math.abs(k.z - q.z) >= q.d, `구역 ${q.id}·${k.id} 겹침`);
  // 구역마다 길에 닿는다 (위나 아래 0.5m 밖이 길)
  assert.ok([-1, 1].some((s) => onRoad(q.x, q.z + s * (q.d / 2 + 0.5))), `구역 ${q.id} 길가`);
}
assert.match(spotWhy(0, 0, 's'), /구역/); // 광장
assert.match(spotWhy(-45.5, 11, 's'), /구역/); // 두 구역에 걸침
assert.match(spotWhy(-40, 11, 'e'), /칠 수 없어요/);
assert.equal(spotWhy(-40, 7.75, 'n'), '');
assert.match(spotWhy(-40, 7.75, 'n', [[-37, 14.25, 's']]), /벌써 친구 집/, '한 구역에 집 하나');
assert.equal(spotWhy(-40, 7.75, 'n', [[-54, 14.25, 's']]), '', '옆 구역 집은 괜찮다');
assert.ok(inLot(-40, 11) && !inLot(0, 0) && zoneAt(-40, 11).id === 1);
// 바라보는 쪽에 칠 자리: 남쪽(+z)을 보면 집이 남쪽에 서고 문은 북쪽
const [ax, az, ad] = spotAhead(-40.2, 3, 0);
assert.deepEqual([ax, az, ad], [-40.25, 7.75, 'n'], '길가에서 치면 구역 끝(길)에 딱 붙는다');
assert.equal(spotWhy(ax, az, ad), '');
assert.equal(spotAhead(-40, 20, Math.PI)[2], 's');

// 단계 넓히기: 먼저 넓히고 빚, 빚을 다 갚아야 다음
const h = { ...newHome(), at: [-40, 8.25, 'n'], ...stageParts(0) };
assert.ok(homeQuestOpen(h) && !newHome().at && !homeQuestOpen(newHome()));
assert.match(cannotUpHouse(newHome()), /텐트/);
assert.match(cannotUpHouse(h, 9), /Lv 10이 되어야 일반 집/, '텐트 → 일반 집은 Lv10 부터');
assert.match(cannotUpHouse(h), /Lv 10/, '레벨을 모르면 못 넓힌다');
assert.equal(cannotUpHouse(h, 10), '');
assert.ok(HOUSE_NEED_LV.every((n, i) => !i || n > HOUSE_NEED_LV[i - 1]) && HOUSE_NEED_LV.length === LOANS.length, '필요 레벨은 단계마다 높아진다');
upHouse(h);
assert.equal(h.lv, 1);
assert.equal(h.debt, LOANS[1]);
assert.equal(floors(h).length, 4);
assert.match(cannotUpHouse(h, 99), /빚/);
h.debt = 0;
upHouse(h);
assert.equal(floors(h).length, 6);
assert.deepEqual(homeQuestsNew(h), [0], '일반 집 넓히기 퀘스트');

// 가구: 방(Lv1 = 14 × 12칸) 안, 겹침, 문 앞(앞 벽 가운데 두 칸), 벽 가구는 벽에만
const f = { ...newHome(), lv: 1, at: [-40, 8.25, 'n'], ...stageParts(1) };
assert.equal(putFurn(f, 'chair_pine', 1, 1, 0), '');
assert.match(putFurn(f, 'chair_pine', 1, 1, 0), /겹쳐요/);
assert.match(putFurn(f, 'chair_pine', 14, 1, 0), /방 안/);
assert.match(putFurn(f, 'chair_pine', 6, 0, 0), /문 앞/);
assert.equal(putFurn(f, 'bed_oak', 2, 3, 1), ''); // 2×4 를 돌려 4×2
assert.match(putFurn(f, 'fossilcase_oak', 0, 6, 0), /넣을 것/);
assert.equal(putFurn(f, 'fossilcase_oak', 0, 6, 0, 'shellfossil'), '');
assert.match(putFurn(f, 'frame', 4, 4, 0), /벽에 붙여/); // 방 가운데
assert.match(putFurn(f, 'frame', 6, 0, 0), /벽에 붙여/); // 앞 벽 문 자리
assert.equal(putFurn(f, 'frame', 1, 0, 0), '');
assert.equal(putFurn(f, 'frame', 0, 1, 1), ''); // 왼쪽 벽
assert.deepEqual(furnAt(f, 1, 0), ['frame', 1, 0, 0], '벽 가구를 먼저 집는다');
assert.deepEqual(takeFurn(f, ['frame', 1, 0, 0]).back, { frame: 1 });
assert.match(takeFurn(f, ['frame', 1, 0, 0]).err, /없어요/, '두 번 들 수는 없다');
assert.deepEqual(takeFurn(f, ['fossilcase_oak', 0, 6, 0]).back, { fossilcase_oak: 1, shellfossil: 1 });

// 자리 층: 깔개 위에 가구 · 탁자 위에 소품 · 옮기면 위의 소품도 함께
{
  const r = { ...newHome(), lv: 1, at: [-40, 8.25, 'n'], ...stageParts(1), furn: [] };
  assert.equal(putFurn(r, 'rug', 2, 2, 0), '');
  assert.equal(putFurn(r, 'desk_oak', 2, 2, 0), '', '깔개 위에 책상');
  assert.match(putFurn(r, 'bearrug', 3, 3, 0), /깔개와 겹쳐요/);
  assert.equal(putFurn(r, 'rug', 6, 0, 0), '', '현관 깔개는 문 앞에도 깐다');
  assert.equal(putFurn(r, 'pot', 2, 2, 1), '', '책상 위에 화분');
  assert.match(putFurn(r, 'basket', 2, 2, 0), /겹쳐요/, '한 칸에 소품 하나');
  assert.equal(standOn(r, r.furn.at(-1)).on[0], 'desk_oak');
  assert.equal(furnAt(r, 2, 2)[0], 'pot');
  assert.equal(furnAt(r, 3, 2)[0], 'desk_oak');
  assert.equal(furnAt(r, 3, 3)[0], 'rug');
  // 옮기며 돌리기: 2×1 책상을 1×2 로. 왼쪽 칸에 있던 화분이 같은 쪽 책상 위에 그대로
  assert.equal(moveFurn(r, ['desk_oak', 2, 2, 0], [8, 5, 1]), '');
  const pot = r.furn.find((g) => g[0] === 'pot');
  assert.deepEqual(pot, ['pot', 8, 6, 2], '등이 왼쪽으로 돌면 왼쪽 칸은 뒤쪽 칸이 된다');
  assert.equal(standOn(r, pot).on[0], 'desk_oak');
  for (const t of [[8, 5, 2], [8, 5, 3], [2, 2, 0]]) assert.equal(moveFurn(r, r.furn.find((g) => g[0] === 'desk_oak'), t), '');
  assert.deepEqual(r.furn.find((g) => g[0] === 'pot'), ['pot', 2, 2, 1], '한 바퀴 돌면 제자리');
  // 못 가는 자리로 옮기면 하나도 안 바뀐다
  const before = JSON.stringify(r.furn);
  assert.match(moveFurn(r, ['desk_oak', 2, 2, 0], [6, 0, 0]), /문 앞/);
  assert.match(moveFurn(r, ['desk_oak', 2, 2, 0], [13, 2, 0]), /방 안/);
  assert.match(moveFurn(r, ['desk_oak', 9, 9, 0], [1, 1, 0]), /없어요/);
  assert.equal(JSON.stringify(r.furn), before);
  // 소품만 바닥으로 옮기고, 그 자리에 상자를 놓으면 상자 위로 올라간다
  assert.equal(moveFurn(r, ['pot', 2, 2, 1], [10, 8, 0]), '');
  assert.equal(standOn(r, r.furn.at(-1)), null);
  assert.equal(putFurn(r, 'box_oak', 10, 8, 0), '');
  assert.equal(standOn(r, ['pot', 10, 8, 0]).on[0], 'box_oak');
  assert.match(putFurn(r, 'hearth', 10, 8, 0), /겹쳐요/);
  assert.equal(takeFurn(r, ['box_oak', 10, 8, 0]).err, '');
  assert.equal(standOn(r, ['pot', 10, 8, 0]), null, '상자를 치우면 바닥에 선다');
  // 소파는 앉는 자리에만 · 어느 쪽으로 돌려도
  for (const rot of [0, 1, 2, 3]) {
    const v = { ...newHome(), lv: 5, furn: [] };
    assert.equal(putFurn(v, 'sofa_oak', 8, 8, rot), '');
    const ok = furnCells(v.furn[0]).filter(([x, z]) => putFurn(v, 'teddy', x, z, rot) === '');
    assert.equal(ok.length, 2, `소파 방향 ${rot}: 앉는 자리 둘`);
    const back = ok.map(([x, z]) => [x - 8, z - 8]);
    assert.deepEqual(back, [[[1, 1], [2, 1]], [[1, 1], [1, 2]], [[1, 0], [2, 0]], [[0, 1], [0, 2]]][rot], '등받이 반대쪽');
    const s = standOn(v, v.furn[1]);
    assert.ok(s.x * [0, -1, 0, 1][rot] + s.z * [1, 0, -1, 0][rot] > 0.1, '등받이 쪽으로 당겨 앉힌다');
  }
  assert.match(putFurn({ ...newHome(), lv: 5, furn: [['hearth', 4, 4, 0]] }, 'pot', 4, 4, 0), /돌 화로 위에는/);
  // 저장했다 되살려도 그대로 (차례와 상관없이)
  const sv = cleanHome(JSON.parse(JSON.stringify({ ...r, furn: [['pot', 3, 5, 0], ['desk_oak', 2, 5, 2], ['rug', 2, 5, 0]], box: { chair_oak: 3, shellfossil: 1, stone: 5, pot: -1, nope: 2 } })), 7);
  assert.deepEqual(sv.furn, [['pot', 3, 5, 0], ['desk_oak', 2, 5, 2], ['rug', 2, 5, 0]]);
  assert.deepEqual(sv.box, { chair_oak: 3, shellfossil: 1 }, '보관함에는 가구와 수집품만');
  assert.equal(boxTake(sv, 'chair_oak', 5), 3);
  assert.deepEqual(sv.box, { shellfossil: 1 });
}
assert.deepEqual(roomSize({ ...newHome() }), [12, 12], '텐트 안은 6 × 6m');
assert.match(putSkin({ ...newHome(), lv: 0, at: [-40, 8.25, 'n'] }, 0, 'paper_cream').err, /텐트/, '텐트에는 벽지·바닥을 못 바른다');
assert.ok(ROOM_SIZE.every(([w, d], i) => !i || (w >= ROOM_SIZE[i - 1][0] && d >= ROOM_SIZE[i - 1][1])), '넓히기에서 방이 줄지 않는다');

// 저장 → 되살리기: 같은 집, 망가진 값은 버린다
const back = cleanHome(JSON.parse(JSON.stringify({ ...f, debt: 700 })), 7);
assert.deepEqual(back.at, f.at);
assert.equal(back.lv, 1);
assert.equal(back.debt, 700);
assert.equal(back.furn.length, f.furn.length);
assert.deepEqual(back.parts, f.parts);
assert.deepEqual(cleanHome({ at: null, kit: true, lv: 3, furn: [] }), { ...newHome(), kit: true, lv: 3 }, '이사 중 (키트에 접은 집)');
const broke = cleanHome({ at: [0, 0, 's'], lv: 99, debt: -5, furn: [['bed_oak', -5, 0, 0]], door: 7 });
assert.deepEqual({ ...broke, furn: [] }, { ...newHome(), kit: true }, '망가진 자리는 키트로');
assert.deepEqual(broke.furn.map((g) => g[0]), ['bed_oak'], '방 밖 가구는 버리지 않고 빈 자리로');
assert.deepEqual(cleanHome(null), newHome());
// 예전 저장 (at 없음, 출석 번호 집 터에 부품을 끼워 지었다): 집은 해체 (서지 않음), 부품·지붕·주춧돌을 만든 재료 + Lv 넓힌 재료를 refund
const old = cleanHome({ parts: [['floor_oak', 2, 1, -1], ['floor_oak', 3, 1, -1], ['door_oak', 2, 1, 0], ['wall_oak', 3, 1, 0]], roof: ['roof_grass', 2], trim: 'trim', lv: 3, furn: [['chair_oak', 1, 1, 0]], door: 1 }, 7);
assert.ok(!old.at && !old.kit && old.lv === 0 && old.debt === 0, '예전 집은 해체 (텐트 키트부터)');
// 바닥 2×2 참나무 + 문 3 참나무·1 돌 + 벽 3 참나무 = 참나무 10 · 돌 1, 풀 지붕 2×3 나뭇가지, 주춧돌 돌 20, Lv1→2 목재 20·돌 10, Lv2→3 목재 40·돌 20·나뭇가지 20
assert.deepEqual(old.refund, { oak: 70, stone: 51, branch: 26 });
assert.equal(old.refundC, 20 + 30 + 60, '낸 돈: 주춧돌 20 + Lv2 30 + Lv3 60 (바닥·벽·문·풀 지붕은 값이 없었다)');
assert.equal(cleanHome(JSON.parse(JSON.stringify(old)), 7).refundC, 110, '못 돌려준 돈도 저장에 남는다');
assert.equal(old.furn.length + (old.spill?.length ?? 0), 1, '가구는 그대로 (텐트에 안 맞으면 가방으로)');
assert.equal(cleanHome(JSON.parse(JSON.stringify(old)), 7).refund.oak, 70, '아직 못 돌려준 refund 는 저장에 남는다');
const noDoor = cleanHome({ parts: [['floor_oak', 2, 1, -1]], lv: 1, furn: [] }, 7);
assert.ok(!noDoor.at && noDoor.lv === 0, '문 없던 예전 집도 텐트부터');
assert.deepEqual(noDoor.refund, { oak: 2 }, '문 없던 집은 넓힌 적이 없다');
assert.equal(noDoor.refundC, undefined, '값 없는 바닥만');
const lv5 = cleanHome({ parts: [['door_oak', 2, 1, 0]], lv: 5, furn: [] }, 7);
// 문 3 참나무·1 돌 + Lv1→5 목재 200·돌 100·나뭇가지 20·단단한 원목 30·솜털 10·고목 2·꽃 20
assert.deepEqual(lv5.refund, { oak: 203, stone: 101, branch: 20, hardwood: 30, fluff: 10, oldwood: 2, flower_dandelion: 20 });
assert.deepEqual(cleanHome(JSON.parse(JSON.stringify(lv5)), 7).refund, lv5.refund, '저장했다 다시 읽어도 재료가 다 남는다');
assert.equal(lv5.refundC, 30 + 60 + 100 + 150);
// 아주 예전 저장 (lv 도 없음, 집 안이 바닥 모양이던 때): 안 맞는 가구는 빈 자리로, 자리가 없으면 spill (주인 가방으로)
const oldParts = [['floor_oak', 2, 1, -1], ['door_oak', 2, 1, 0]];
const crowd = cleanHome({ parts: oldParts, furn: Array.from({ length: 30 }, (_, i) => ['bed_oak', 30 + i, 0, 0]) }, 7);
assert.ok(crowd.furn.length + crowd.spill.length === 30, '침대 30개: 텐트에 들어가는 만큼 두고 나머지는 가방으로');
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
assert.ok(roomBlocked(7, bare, ox7 + 3.6, oz7), '옆 벽 밖');
assert.ok(roomBlocked(7, bare, ox7, oz7 + 2.9), '앞 벽');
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
assert.deepEqual(roomSize(up), [16, 12]);
assert.deepEqual(furnWorld(7, up, up.furn[0][1], up.furn[0][2]), was);
const hung = { ...structuredClone(bare), lv: 0, furn: [] };
for (const [x, z, r] of [[1, 0, 0], [0, 3, 1], [2, 11, 2], [11, 3, 3]]) assert.equal(putFurn(hung, 'frame', x, z, r), '');
for (let i = 0; i < HOUSE_LV_MAX; i++) {
  upHouse(hung);
  const again = { ...structuredClone(hung), furn: [] };
  for (const g of hung.furn) assert.equal(putFurn(again, ...g.slice(0, 4)), '', `Lv${hung.lv} 벽 가구 ${g}`);
}
assert.ok(ROOM_SIZE.every(([w, dd]) => w * FC < 19 && dd * FC < 19 && w % 2 === 0));
// 꾸미기 퀘스트: 텐트를 안 쳤으면 닫혀 있고, 마친 단계만 새로, 받은 것은 다시 안 준다
assert.deepEqual(homeQuestsNew({ ...newHome(), lv: 3 }), [], '안 친 집');
const qd = { ...bare, debt: 2000, furn: [['chair_oak', 1, 5, 0], ['desk_pine', 3, 5, 0], ['box_oak', 1, 3, 0]] };
assert.deepEqual(homeQuestsNew(qd), [0, 1, 2]);
assert.deepEqual(homeQuestsNew(qd, 0b011), [2]);
assert.deepEqual(homeQuestsNew({ ...qd, debt: 0 }, 0b111), [7], '빚을 다 갚음');
assert.deepEqual(homeQuestsNew({ ...qd, lv: HOUSE_LV_MAX, debt: 0, furn2: qd.furn }, 0b111), [5, 7, 8, 9, 10], '큰 저택 · 2층 가구');
// 마을회관 창구 1: 손님이 설 수 있는 자리이고, 창구 2·3 앞은 아니다
assert.ok(!hallBlocked(...HOME_DESK) && roomAt(...HOME_DESK) === HALL_LOT && homeDeskNear(...HOME_DESK));
assert.ok(!homeDeskNear(-30, HOME_DESK[1]) && !homeDeskNear(-27.7, HOME_DESK[1]) && !homeDeskNear(0, 0));
console.log('house: 모두 통과');

// 꽃집 안 (2026-12-19): 미용실·옷가게 방과 겹치지 않고, 안 문 앞은 비어 있고, 바깥 문 앞은 꽃집 서쪽
{
  const { FLOWER_LOT, FLOWER_ROOM: R, FLOWER_IN, FLOWER_SOLIDS, VISITS, SALON_LOT, CLOTHES_LOT } = await import('./house.js');
  const v = VISITS.seed;
  assert.equal(v.lot, FLOWER_LOT);
  assert.equal(roomAt(...FLOWER_IN), FLOWER_LOT);
  assert.ok(!v.blocked(...FLOWER_IN), '안 문 앞은 비어 있음');
  for (const x of [R.x - R.w / 2 + 0.3, R.x + R.w / 2 - 0.3]) assert.equal(roomAt(x, R.z), FLOWER_LOT, '방 끝까지 꽃집');
  assert.equal(roomAt(0, -310), SALON_LOT, '미용실은 그대로');
  assert.equal(roomAt(30, -310), CLOTHES_LOT, '옷가게는 그대로');
  for (const [x, z] of FLOWER_SOLIDS) assert.ok(v.blocked(x, z), '진열대는 막힘');
  assert.ok(!v.blocked(14, -311.4), '계산대 앞에 설 수 있음');
  assert.ok(v.out[0] < 7.5, '바깥 문 앞은 꽃집 서쪽');
  console.log('house: 꽃집 안 통과');
}

// 약국 안 (2026-12-19): 옷가게·작업장 방과 겹치지 않고, 안 문 앞은 비어 있고, 계산대 앞에 설 수 있다
{
  const { PHARM_LOT, PHARM_ROOM: R, PHARM_IN, PHARM_SOLIDS, VISITS, CLOTHES_LOT, SMITHY_LOT } = await import('./house.js');
  const v = VISITS.pharmacy;
  assert.equal(v.lot, PHARM_LOT);
  assert.equal(roomAt(...PHARM_IN), PHARM_LOT);
  assert.ok(!v.blocked(...PHARM_IN), '안 문 앞은 비어 있음');
  for (const x of [R.x - R.w / 2 + 0.3, R.x + R.w / 2 - 0.3]) assert.equal(roomAt(x, R.z), PHARM_LOT, '방 끝까지 약국');
  assert.equal(roomAt(30, -310), CLOTHES_LOT, '옷가게는 그대로');
  assert.equal(roomAt(60, -310), SMITHY_LOT, '작업장은 그대로');
  for (const [x, z] of PHARM_SOLIDS) assert.ok(v.blocked(x, z), '진열대는 막힘');
  assert.ok(!v.blocked(45, -311.1), '계산대 앞에 설 수 있음');
  const { PHARM_BENCH } = await import('./world.js');
  const { CAT_POSTS } = await import('./cats.js');
  assert.ok(roomAt(PHARM_BENCH.x, PHARM_BENCH.z) === PHARM_LOT && v.blocked(PHARM_BENCH.x, PHARM_BENCH.z), '약제대는 약국 안 계산대');
  const [kx, kz] = CAT_POSTS.pharmacy.spots[0];
  assert.ok(roomAt(kx, kz) === PHARM_LOT && !v.blocked(kx, kz, 0.25), '담당 고양이 자리는 계산대 곁 빈자리');
  console.log('house: 약국 안 통과');
}

// 박물관 안 (2026-12-19): 로비 + 세 전시관. 방 사이 문 앞·건너편 설 자리는 비어 있고 맞는 방 · 집 방들과 겹치지 않는다
{
  const { MUSEUM_LOT, MUSEUM_ROOMS, MUSEUM_DOORS, MUSEUM_SOLIDS, MUSEUM_IN, museumDoorAt, VISITS, roomFloor } = await import('./house.js');
  const { CAT_POSTS } = await import('./cats.js');
  const v = VISITS.museum;
  assert.equal(roomAt(...MUSEUM_IN), MUSEUM_LOT);
  assert.ok(!v.blocked(...MUSEUM_IN), '로비 안 문 앞은 비어 있음');
  MUSEUM_ROOMS.forEach((R, k) => {
    for (const [x, z] of [[R.x - R.w / 2 + 0.4, R.z - R.d / 2 + 0.4], [R.x + R.w / 2 - 0.4, R.z + R.d / 2 - 0.4]]) { assert.equal(roomAt(x, z), MUSEUM_LOT, `${R.name} 끝까지 박물관`); assert.equal(roomFloor(x, z), k, `${R.name} 방 번호`); }
    for (const [x, z] of MUSEUM_SOLIDS[k]) assert.ok(v.blocked(x, z), `${R.name} 전시물은 막힘`);
  });
  for (const d of MUSEUM_DOORS) {
    assert.equal(roomFloor(...d.at), d.from, '문 앞은 그 방');
    assert.ok(!v.blocked(...d.at), '문 앞은 비어 있음');
    assert.equal(roomFloor(...d.land), d.to, '건너편 설 자리는 그 방');
    assert.ok(!v.blocked(...d.land), '건너편 설 자리는 비어 있음');
    assert.equal(museumDoorAt(...d.at), d, '문 앞에서 그 문');
    assert.ok(MUSEUM_DOORS.some((q) => q.from === d.to && q.to === d.from && museumDoorAt(...d.land)?.to === d.from), '건너편에서 바로 돌아가는 문');
  }
  assert.notEqual(roomAt(0, -195), MUSEUM_LOT, '집 방은 그대로');
  const [cx, cz] = CAT_POSTS.museum.spots[0];
  assert.ok(roomAt(cx, cz) === MUSEUM_LOT && roomFloor(cx, cz) === 0 && !v.blocked(cx, cz, 0.25), '나비 자리는 로비 데스크 곁');
  console.log('house: 박물관 안 통과');
}

// 2층집 (2026-12-18): Lv6 부터 계단 · 2층 방 · 2층 가구는 furn2 · 계단 자리 가구는 옮기거나 가방으로
{
  const { floorHome, stairsAt, stairCells, roomFloor, upOrigin, UP_LV, furnCells } = await import('./house.js');
  assert.equal(HOUSE_LV_MAX, 10);
  assert.equal(STAGE_NAMES.length, LOANS.length);
  for (let lot = 1; lot <= 30; lot++) {
    const [ux, uz] = upOrigin(lot);
    assert.equal(roomAt(ux, uz), lot, `${lot} 2층도 그 집`);
    assert.equal(roomFloor(ux, uz), 1);
    assert.equal(roomFloor(...roomOrigin(lot)), 0);
    assert.ok(Math.abs(ux) + 6.1 < 86, `${lot} 2층이 대결장에 닿지 않음`);
    assert.notEqual(mapKey(ux, uz, false), mapKey(...roomOrigin(lot), false), '1층·2층 친구는 따로 보인다');
  }
  const h = { ...newHome(), lv: 5, debt: 0, furn: [], furn2: [] };
  assert.equal(stairsAt(3, h, 0), null, 'Lv5 는 계단 없음');
  assert.ok(roomBlocked(3, h, ...upOrigin(3)), 'Lv5 는 2층에 못 감');
  assert.equal(putFurn(h, 'chair_oak', 0, 16, 2), '');  // 계단이 생길 자리
  upHouse(h);
  assert.equal(h.lv, UP_LV);
  assert.equal(h.debt, LOANS[UP_LV]);
  const keep = new Set(stairCells(h).map(String));
  assert.ok(h.furn.length + (h.spill?.length ?? 0) === 1 && !h.furn.some((f) => furnCells(f).some((c) => keep.has(String(c)))), '계단 자리 가구는 비킴');
  for (const fl of [0, 1]) {
    const [sx, sz] = stairsAt(3, h, fl);
    assert.equal(roomFloor(sx, sz), fl);
    assert.ok(!roomBlocked(3, h, sx, sz), `${fl}층 계단 앞에 설 수 있음`);
  }
  assert.ok(!roomBlocked(3, h, ...upOrigin(3)), '2층 가운데 걸을 수 있음');
  const up = floorHome(h, 1);
  assert.equal(putFurn(up, 'partition_oak', 0, 0, 0), '', '2층에 칸막이');
  assert.equal(putFurn(up, 'bed_oak', 0, 5, 2), '계단·문 앞은 비워 둬요');
  assert.equal(h.furn2.length, 1, '2층 가구는 furn2 에');
  const back = cleanHome(JSON.parse(JSON.stringify(h)));
  assert.equal(back.furn2.length, 1, '2층 가구가 저장에서 살아남음');
  const low = cleanHome({ ...JSON.parse(JSON.stringify(h)), lv: 5 });
  assert.equal(low.furn2.length, 0, 'Lv5 저장의 2층 가구는 가방으로');
  assert.ok(low.spill.length >= 1);
  console.log('house: 2층집 통과');
}

// 옆방 (Lv8 왼쪽 방 · Lv9 오른쪽 방): 거실 옆 벽 문 앞에서 X → 그 방 문 앞. 방 넷은 칸 안에서 겹치지 않는다
{
  const { floorHome, passages, roomFloor, floorOrigin, hasFloor, roomSize: rs } = await import('./house.js');
  for (let lot = 1; lot <= 30; lot++) {
    const boxes = [0, 1, 2, 3].map((fl) => { const [ox, oz] = floorOrigin(lot, fl); const [W, D] = rs({ lv: 9, floor: fl }).map((n) => (n * FC) / 2); return [ox - W, ox + W, oz - D, oz + D, fl]; });
    for (const [x0, x1, z0, z1, fl] of boxes) {
      for (const [x, z] of [[x0 + 0.1, z0 + 0.1], [x1 - 0.1, z1 - 0.1]]) { assert.equal(roomAt(x, z), lot, `${lot}-${fl} 방 모서리도 그 집`); assert.equal(roomFloor(x, z), fl); }
      assert.ok(Math.abs(x0) < 86 && Math.abs(x1) < 86, '대결장에 닿지 않음');
    }
    assert.equal(new Set([0, 1, 2, 3].map((fl) => mapKey(...floorOrigin(lot, fl), false))).size, 4, '방마다 따로 보인다');
  }
  const h = { ...newHome(), lv: 7, furn: [], furn2: [], furn3: [], furn4: [] };
  assert.ok(!hasFloor(h, 2) && roomBlocked(5, h, ...floorOrigin(5, 2)), 'Lv7 은 옆방 없음');
  assert.equal(putFurn(h, 'chair_oak', 0, 9, 2), ''); // 왼쪽 문이 날 자리
  upHouse(h);
  assert.ok(hasFloor(h, 2) && !hasFloor(h, 3), 'Lv8 왼쪽 방만');
  assert.ok(!h.furn.some(([, x, z]) => x === 0 && z === 9), '문 자리 가구는 비킴');
  upHouse(h);
  assert.equal(h.lv, 9);
  for (const fl of [0, 1, 2, 3]) {
    for (const q of passages(5, h, fl)) {
      assert.equal(roomFloor(...q.at), fl, `${fl} → ${q.to} 길은 그 방 안`);
      assert.ok(!roomBlocked(5, h, ...q.at), `${fl} → ${q.to} 길 앞에 설 수 있음`);
      assert.ok(passages(5, h, q.to).some((b) => b.to === fl), `${q.to} 에서 ${fl} 로 돌아오는 길`);
    }
  }
  assert.deepEqual(passages(5, h, 0).map((q) => q.name).sort(), ['2층으로', '오른쪽 방으로', '왼쪽 방으로']);
  const left = floorHome(h, 2);
  assert.equal(putFurn(left, 'frame', 19, 7, 3), '문 자리에는 걸 수 없어요');
  assert.equal(putFurn(left, 'bed_oak', 4, 4, 0), '');
  assert.equal(h.furn3.length, 1);
  assert.equal(cleanHome(JSON.parse(JSON.stringify(h))).furn3.length, 1, '옆방 가구가 저장에서 살아남음');
  console.log('house: 옆방 통과');
}

// 안방 (Lv10): 거실 정면(뒤 벽) 문 ↔ 안방 앞 벽 문. 안방은 가게 방들 남쪽 빈 띠에 집마다 하나 (대결장·가게 방과 겹치지 않음)
{
  const { passages, roomFloor, floorOrigin, hasFloor, floorHome, roomSize: rs, FLOORS } = await import('./house.js');
  const { duelSlot } = await import('./duel.js');
  const seen = new Set();
  for (let lot = 1; lot <= 30; lot++) {
    const [ox, oz] = floorOrigin(lot, 4);
    const [W, D] = rs({ lv: 10, floor: 4 }).map((n) => (n * FC) / 2);
    for (const [x, z] of [[ox - W + 0.1, oz - D + 0.1], [ox + W - 0.1, oz + D - 0.1], [ox, oz]]) {
      assert.equal(roomAt(x, z), lot, `${lot} 안방 모서리도 그 집`);
      assert.equal(roomFloor(x, z), 4);
      assert.equal(duelSlot(x, z), -1, '대결장 밖');
      assert.ok(Math.abs(x) < 327 && Math.abs(z) < 327, 'cm 16비트 안');
    }
    seen.add(mapKey(ox, oz, false));
    assert.equal(new Set(FLOORS.map((fl) => mapKey(...floorOrigin(lot, fl), false))).size, 5);
  }
  assert.equal(seen.size, 30);
  const h = { ...newHome(), lv: 9 };
  assert.ok(!hasFloor(h, 4) && roomBlocked(7, h, ...floorOrigin(7, 4)), 'Lv9 는 안방 없음');
  assert.equal(putFurn(h, 'chair_oak', 12, 17, 2), ''); // 정면 문이 날 자리
  upHouse(h);
  assert.equal(h.lv, 10);
  assert.ok(!h.furn.some(([, x, z]) => x === 12 && z === 17), '문 자리 가구는 비킴');
  const inGo = passages(7, h, 0).find((q) => q.to === 4);
  assert.equal(inGo.name, '안방으로');
  assert.deepEqual(inGo.dir, [0, -1], '정면(뒤) 쪽으로 밀면 안방');
  const back = passages(7, h, 4)[0];
  assert.equal(back.to, 0);
  assert.deepEqual(back.dir, [0, 1]);
  assert.ok(!roomBlocked(7, h, ...back.at) && !roomBlocked(7, h, ...inGo.at));
  assert.equal(putFurn(floorHome(h, 4), 'bed_oak', 9, 0, 0), '계단·문 앞은 비워 둬요');
  assert.equal(putFurn(floorHome(h, 4), 'bed_oak', 2, 4, 0), '');
  assert.equal(cleanHome(JSON.parse(JSON.stringify(h))).furn5.length, 1, '안방 가구가 저장에서 살아남음');
  console.log('house: 안방 통과');
}

// 계단 걸어 오르기 (2026-12-19): 1층 계단은 앞에서 밟고 오르며 높아진다 · 옆 난간으로는 못 들어감 · 맨 위에서 2층으로
{
  const { stairY, passages, atPassage, floorOrigin, roomSize: rs } = await import('./house.js');
  const h = { ...newHome(), lv: 7 };
  const [ox, oz] = floorOrigin(2, 0);
  const [W, D] = rs(h).map((n) => n * FC);
  const [left, back] = [ox - W / 2, oz - D / 2];
  const x = left + 0.5;
  assert.equal(stairY(2, h, x, back + 2.2), 0, '계단 앞 바닥');
  assert.ok(Math.abs(stairY(2, h, x, back + 1.95) - 0.24) < 1e-9, '첫 단');
  assert.equal(stairY(2, h, x, back + 0.41), 2.4, '맨 위 (몸이 닿는 끝)');
  let prev = 0;
  for (let z = back + 1.99; z > back + 0.4; z -= 0.05) { const y = stairY(2, h, x, z); assert.ok(y >= prev, '뒤로 갈수록 높다'); prev = y; }
  for (let z = back + 1.95; z > back + 0.4; z -= 0.1) assert.ok(!roomBlocked(2, h, x, z), `계단 위 ${(z - back).toFixed(2)} 걸을 수 있음`);
  assert.ok(roomBlocked(2, h, left + 1.5, back + 1), '오른쪽 난간은 막힘');
  assert.ok(!roomBlocked(2, h, left + 1.8, back + 1), '난간 옆 바닥은 걸을 수 있음');
  const goUp = passages(2, h, 0)[0];
  for (const sx of [left + 0.4, left + 0.75, left + 1.1]) assert.ok(atPassage(goUp, sx, back + 0.41), '맨 위 어디에 서도 2층으로 갈 수 있다 (폭 1.5m)');
  assert.ok(!roomBlocked(2, h, left + 1.1, back + 1), '넓어진 계단 오른쪽도 밟힘');
  assert.ok(!atPassage(goUp, x, back + 1.2), '중간에서는 아직');
  assert.ok(!atPassage(goUp, ...goUp.land), '내려와 선 자리에서 바로 다시 올라가지 않음');
  // 2층: 층계참(뒤 1m)은 걸을 수 있고, 앞 1m 구멍은 막힘. 층계참 구멍 쪽에서 1층으로
  const [ux, uz] = floorOrigin(2, 1);
  const [UW, UD] = rs({ lv: 7, floor: 1 }).map((n) => n * FC);
  const [ul, ub] = [ux - UW / 2, uz - UD / 2];
  assert.ok(!roomBlocked(2, h, ul + 0.5, ub + 0.6), '층계참');
  assert.ok(roomBlocked(2, h, ul + 0.5, ub + 1.5), '구멍');
  const down = passages(2, h, 1)[0];
  assert.ok(!roomBlocked(2, h, ...down.land) && !roomBlocked(2, h, ...down.at));
  assert.ok(!atPassage(down, ...down.land), '올라와 선 자리에서 바로 내려가지 않음');
  for (const [dx, dz] of [[0.45, 0.45], [1.1, 0.45], [0.75, 0.9], [1.1, 0.9]]) assert.ok(atPassage(down, ul + dx, ub + dz) && !roomBlocked(2, h, ul + dx, ub + dz), `층계참 ${dx},${dz} 에 들어서면 내려간다`);
  console.log('house: 계단 걸어 오르기 통과');
}

// 마당 꾸밈: 내 구역 안 · 텐트 자리 밖 · 겹치지 않게. 울타리·연못은 막고 디딤돌은 밟는다. 집을 다른 구역에 다시 세우면 걸치는 것만 spill
{
  const y = { ...newHome(), at: [-40, 7.75, 'n'], ...stageParts(1) }; // 구역 1 (x -45.5 ~ -31.5, z 4.5 ~ 17.5) 북쪽에 붙은 집
  assert.match(putYard(y, 'chair_oak', 0, 12, 0), /마당 꾸밈이 아니/);
  assert.match(putFurn({ ...newHome() }, 'yfence_oak', 1, 1, 0), /마당/);
  assert.match(putYard(y, 'yfence_oak', 5, 0, 0), /비워/); // 텐트 자리
  assert.match(putYard(y, 'yfence_oak', 14, 12, 0), /구역 안/);
  assert.equal(putYard(y, 'yfence_oak', 0, 12, 0), '');
  assert.match(putYard(y, 'ystep', 0, 12, 0), /겹쳐/);
  assert.equal(putYard(y, 'ypond', 12, 11, 0), '');
  assert.equal(putYard(y, 'ystep', 3, 12, 0), '');
  const [fx, fz] = yardCellAt(zoneAt(-40, 11), 0, 12);
  assert.ok(houseSolid(fx, fz, [[1, y]]), '울타리는 막는다');
  assert.ok(!houseSolid(...yardCellAt(zoneAt(-40, 11), 3, 12), [[1, y]], 0.1), '디딤돌은 밟는다');
  assert.ok(houseSolid(...yardCellAt(zoneAt(-40, 11), 13, 12), [[1, y]], 0.1), '연못은 막는다');
  // 집 앞(현관 쪽)에는 밟고 지나가는 것만: 디딤돌·자갈·꽃밭은 되고 울타리는 안 된다. 집이 선 바닥에는 아무것도 못 놓는다
  {
    const w = structuredClone(y), q = zoneAt(-40, 11), [dx, dz] = cellAt(w.at, 2, -1), cx = Math.floor(dx - (q.x - q.w / 2)), cz = Math.floor(dz - (q.z - q.d / 2));
    assert.match(putYard(w, 'yfence_oak', cx, cz, 0), /집 앞/);
    for (const id of ['ystep', 'ygravel']) assert.equal(putYard(w, id, cx, cz, 0), '', `현관 앞 ${id}`);
    const [hx, hz] = cellAt(w.at, 2, 1);
    for (const id of ['ygravel', 'yflower']) assert.match(putYard(w, id, Math.floor(hx - (q.x - q.w / 2)), Math.floor(hz - (q.z - q.d / 2)), 0), /집이 서/);
  }
  // 바닥에 까는 것(마루·자갈) 위에는 다른 꾸밈을 놓는다
  assert.equal(putYard(y, 'ydeck_oak', 3, 12, 0), '');
  assert.match(putYard(y, 'ygravel', 3, 12, 0), /깔려/);
  assert.equal(yardAt(y, 3, 12)[0], 'ystep');
  assert.ok(yardBase(y, ['ystep', 3, 12, 0]) > 0 && yardBase(y, ['ydeck_oak', 3, 12, 0]) === 0);
  assert.match(moveYard(y, ['ystep', 3, 12, 0], [0, 12, 0]), /겹쳐/);
  assert.equal(moveYard(y, ['ystep', 3, 12, 0], [1, 12, 2]), '');
  assert.deepEqual(yardAt(y, 1, 12), ['ystep', 1, 12, 2]);
  assert.equal(moveYard(y, ['ystep', 1, 12, 2], [3, 12, 0]), '');
  assert.deepEqual(takeYard(y, ['ydeck_oak', 3, 12, 0]).back, { ydeck_oak: 1 });
  assert.deepEqual(takeYard(y, yardAt(y, 13, 12)).back, { ypond: 1 });
  assert.equal(y.yard.length, 2);
  assert.equal(putYard(y, 'yfence_oak', 4, 12, 0), '');
  y.at = [-40, 14.25, 's']; // 같은 구역 남쪽으로 옮겨 세움 → 가운데 울타리는 텐트 자리에 걸려 돌려받고, 서쪽 끝 울타리와 집 앞 디딤돌은 그대로
  fitYard(y);
  assert.deepEqual(y.yard, [['yfence_oak', 0, 12, 0], ['ystep', 3, 12, 0]]);
  assert.deepEqual(y.spill, [['yfence_oak']]);
  const c = cleanHome({ ...y, spill: undefined, yard: [['yfence_oak', 0, 0, 0], ['nothing', 1, 1, 0]] });
  assert.deepEqual(c.yard, [['yfence_oak', 0, 0, 0]]);
}
console.log('house: 집 구역 · 마당 꾸밈 통과');

// 벽지·바닥: 방마다 하나씩 · 바꾸면 전 것은 돌려받음 · 가구로는 못 놓음 · 저장에서 살아남음 · 없는 방은 못 바름
{
  const s = newHome(); s.lv = 1; s.at = [-40, 11, 's'];
  assert.notEqual(putFurn(s, 'paper_cream', 1, 1, 0), '', '벽지는 가구처럼 못 놓는다');
  assert.deepEqual(putSkin(s, 0, 'paper_cream'), { err: '', use: { paper_cream: 1 }, back: {} });
  assert.deepEqual(putSkin(s, 0, 'paper_dot').back, { paper_cream: 1 });
  assert.equal(putSkin(s, 0, 'tile_check').err, '');
  assert.deepEqual(skinOf(s, 0), { wall: 'paper_dot', floor: 'tile_check' });
  assert.ok(putSkin(s, 1, 'paper_dot').err, '2층이 없는 집');
  assert.ok(putSkin(s, 0, 'chair_oak').err, '가구는 못 바른다');
  const c = cleanHome(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(skinOf(c, 0), { wall: 'paper_dot', floor: 'tile_check' });
  assert.deepEqual(takeSkin(c, 0, 'wall').back, { paper_dot: 1 });
  assert.ok(takeSkin(c, 0, 'wall').err);
  const bad = cleanHome({ ...JSON.parse(JSON.stringify(s)), skin: [['tile_check', 'paper_dot'], ['paper_star', null]] });
  assert.deepEqual(skinOf(bad, 0), { wall: null, floor: null }, '자리가 바뀐 것은 버린다');
  assert.deepEqual(bad.spill, [['paper_star']], '없는 방의 벽지는 가방으로');
}
console.log('house: 벽지·바닥 통과');

// 가구 공방 안: 문 앞 · 작업대 앞 · 고양이 자리는 비고, 진열품은 방 안에서 막힘. 상점·안방과 겹치지 않음
{
  const { WORKSHOP_LOT, WORKSHOP_ROOM: R, WORKSHOP_BENCH: B, WORKSHOP_SOLIDS, WORKSHOP_IN, VISITS } = await import('./house.js');
  const { CAT_POSTS } = await import('./cats.js');
  const v = VISITS.workshop;
  assert.equal(roomAt(...WORKSHOP_IN), WORKSHOP_LOT);
  assert.ok(!v.blocked(...WORKSHOP_IN), '안 문 앞은 비어 있음');
  assert.ok(!v.blocked(B.x, B.z + 1), '작업대 앞에 설 수 있음');
  assert.ok(v.blocked(B.x, B.z), '작업대는 막힘');
  const [cx, cz] = CAT_POSTS.workshop.spots[0];
  assert.ok(!v.blocked(cx, cz, 0.2) && roomAt(cx, cz) === WORKSHOP_LOT, '고양이 자리');
  for (const [x, z, w, d] of WORKSHOP_SOLIDS) assert.ok(Math.abs(x - R.x) + w / 2 <= R.w / 2 + 0.01 && Math.abs(z - R.z) + d / 2 <= R.d / 2 + 0.01, `진열품 ${x},${z} 은 방 안`);
  for (const x of [R.x - R.w / 2 + 0.5, R.x + R.w / 2 - 0.5]) assert.equal(roomAt(x, R.z), WORKSHOP_LOT, '방 끝까지 가구 공방');
  assert.equal(roomAt(-65, -310), 95, '상점 왼쪽 끝은 상점');
  assert.ok(roomAt(...v.out) === 0, '바깥 문 앞은 마을');
}
console.log('house: 가구 공방 안 통과');

// 사육장·과수원 관리소 (2026-12-20): 박물관 띠 양 끝 방 · 바깥 문은 울타리 옆 관리 건물 앞 · 울타리는 앞 문으로만 드나든다
{
  const { VISITS, RANCH_LOT, ORCHARD_LOT, RANCH_SOLIDS, ORCHARD_SOLIDS, MUSEUM_LOT, visitDoor } = await import('./house.js');
  const { PLOTS, penFences, GATE_W } = await import('./world.js');
  const { inBuilt } = await import('./ages.js');
  for (const [id, lot, solids] of [['ranch', RANCH_LOT, RANCH_SOLIDS], ['orchard', ORCHARD_LOT, ORCHARD_SOLIDS]]) {
    const v = VISITS[id], p = PLOTS.find((q) => q.id === id);
    assert.equal(v.lot, lot);
    assert.equal(roomAt(...v.in), lot, `${id} 안 문 앞은 관리소 안`);
    assert.ok(!v.blocked(...v.in), `${id} 안 문 앞은 비어 있음`);
    for (const [x, z] of solids) assert.ok(v.blocked(x, z), `${id} 가구는 막힘`);
    assert.deepEqual(visitDoor(id, { built: { [id]: 1 } }), v.out, `${id} 바깥 문은 레벨과 상관없이 관리 건물 앞`);
    const built = { [id]: 1 };
    assert.ok(!inBuilt(...v.out, built), `${id} 관리 건물 문 앞은 비어 있음`);
    assert.ok(inBuilt(p.hut.x, p.hut.z, built), `${id} 관리 건물은 막힘`);
    assert.ok(!inBuilt(p.x, p.z, built), `${id} 울타리 안은 걸어 다님`);
    const gx = p.x + p.gate, nz = p.z - p.d / 2;
    assert.ok(!inBuilt(gx, nz, built), `${id} 앞 문은 지나감`);
    assert.ok(inBuilt(gx + GATE_W, nz, built) && inBuilt(p.x, p.z + p.d / 2, built) && inBuilt(p.x - p.w / 2, p.z, built), `${id} 울타리는 막힘`);
    assert.ok(!inBuilt(p.x - p.w / 2, p.z, {}), `${id} 짓기 전에는 막지 않음`);
    assert.equal(penFences(p).length, 5);
  }
  assert.equal(roomAt(0, -181), MUSEUM_LOT, '박물관은 그대로');
  console.log('house: 사육장·과수원 관리소 통과');
}

// 제련소 안 (2026-12-20): 작업장 방과 안방 띠 사이, 안 문 앞은 비어 있고, 제련대 앞에 서고, 담당 고양이 자리는 빈자리
{
  const { FORGE_LOT, FORGE_ROOM: R, FORGE_IN, FORGE_SOLIDS, VISITS, SMITHY_LOT } = await import('./house.js');
  const { FORGE_BENCH } = await import('./world.js');
  const { CAT_POSTS } = await import('./cats.js');
  const v = VISITS.forge;
  assert.equal(v.lot, FORGE_LOT);
  assert.equal(roomAt(...FORGE_IN), FORGE_LOT);
  assert.ok(!v.blocked(...FORGE_IN), '안 문 앞은 비어 있음');
  for (const x of [R.x - R.w / 2 + 0.3, R.x + R.w / 2 - 0.3]) assert.equal(roomAt(x, R.z), FORGE_LOT, '방 끝까지 제련소');
  assert.equal(roomAt(60, -310), SMITHY_LOT, '작업장은 그대로');
  for (const [x, z] of FORGE_SOLIDS) assert.ok(v.blocked(x, z), '가구는 막힘');
  assert.ok(roomAt(FORGE_BENCH.x, FORGE_BENCH.z) === FORGE_LOT && v.blocked(FORGE_BENCH.x, FORGE_BENCH.z), '제련대는 제련소 안');
  assert.ok(!v.blocked(FORGE_BENCH.x, FORGE_BENCH.z + 0.9), '제련대 앞에 설 수 있음');
  for (const [kx, kz] of CAT_POSTS.forge.spots) assert.ok(roomAt(kx, kz) === FORGE_LOT && !v.blocked(kx, kz, 0.25), '담당 고양이 자리');
  console.log('house: 제련소 안 통과');
}

// 훈련소 안 (2026-12-24): 집 방들과 가게 방들 사이 빈 띠, 접수대 앞에 서고, 담당 고양이 자리는 빈자리
{
  const { TRAIN_LOT, TRAIN_ROOM: R, TRAIN_IN, TRAIN_SOLIDS, VISITS, floorOrigin } = await import('./house.js');
  const { TRAIN_BENCH } = await import('./world.js');
  const { CAT_POSTS } = await import('./cats.js');
  const v = VISITS.training;
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) assert.equal(roomAt(R.x + dx * (R.w / 2 - 0.1), R.z + dz * (R.d / 2 - 0.1)), TRAIN_LOT, '방 구석까지 훈련소');
  assert.ok(roomAt(...TRAIN_IN) === TRAIN_LOT && !v.blocked(...TRAIN_IN), '안 문 앞은 비어 있음');
  for (const [x, z] of TRAIN_SOLIDS) assert.ok(v.blocked(x, z), '가구는 막힘');
  assert.ok(v.blocked(TRAIN_BENCH.x, TRAIN_BENCH.z) && !v.blocked(TRAIN_BENCH.x, TRAIN_BENCH.z + 0.9), '접수대 앞에 설 수 있음');
  for (const [kx, kz] of CAT_POSTS.training.spots) assert.ok(roomAt(kx, kz) === TRAIN_LOT && !v.blocked(kx, kz, 0.25), '담당 고양이 자리');
  for (const lot of [25, 26, 27, 28, 29, 30]) for (const fl of [0, 1, 2, 3]) assert.notEqual(roomAt(...floorOrigin(lot, fl)), TRAIN_LOT, '집 방은 그대로');
  console.log('house: 훈련소 안 통과');
}

// 마법탑 안 (2026-12-31): 훈련소 동쪽 빈 띠, 부여대 앞에 선다
{
  const { MAGIC_LOT, MAGIC_ROOM: R, MAGIC_IN, MAGIC_OUT, MAGIC_SOLIDS, VISITS, visitDoor, floorOrigin } = await import('./house.js');
  const { MAGIC_BENCH, isBlocked } = await import('./world.js');
  const v = VISITS.magetower;
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) assert.equal(roomAt(R.x + dx * (R.w / 2 - 0.1), R.z + dz * (R.d / 2 - 0.1)), MAGIC_LOT, '방 구석까지 마법탑');
  assert.ok(roomAt(...MAGIC_IN) === MAGIC_LOT && !v.blocked(...MAGIC_IN), '안 문 앞은 비어 있음');
  for (const [x, z] of MAGIC_SOLIDS) assert.ok(v.blocked(x, z), '가구는 막힘');
  assert.ok(v.blocked(MAGIC_BENCH.x, MAGIC_BENCH.z) && !v.blocked(MAGIC_BENCH.x, MAGIC_BENCH.z + 1), '부여대 앞에 설 수 있음');
  assert.ok(!isBlocked(MAGIC_OUT[0], MAGIC_OUT[1] + 0.8, 0.3) && visitDoor('magetower', { built: { magetower: 1 }, work: {} })[1] <= MAGIC_OUT[1], '바깥 문 앞 (표지판은 Lv1 이 되면 치운다)');
  for (let lot = 1; lot <= 30; lot++) for (const fl of [0, 1, 2, 3, 4]) assert.equal(roomAt(...floorOrigin(lot, fl)), lot, '집 방은 그대로');
  console.log('house: 마법탑 안 통과');
}

// 고양이 용병 사무소 안 (2026-12-24): 훈련소 서쪽 빈 띠, 짓지 않아도 늘 들어간다
{
  const { MERC_LOT, MERC_ROOM: R, MERC_IN, MERC_OUT, MERC_SOLIDS, MERC_DESK, VISITS, visitDoor, visitOpen, floorOrigin } = await import('./house.js');
  const { isBlocked } = await import('./world.js');
  const v = VISITS.mercs;
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) assert.equal(roomAt(R.x + dx * (R.w / 2 - 0.1), R.z + dz * (R.d / 2 - 0.1)), MERC_LOT, '방 구석까지 사무소');
  for (const p of [MERC_IN, MERC_DESK]) assert.ok(roomAt(...p) === MERC_LOT && !v.blocked(...p), '문 앞과 단장 자리는 비어 있음');
  for (const [x, z] of MERC_SOLIDS) assert.ok(v.blocked(x, z), '가구는 막힘');
  assert.ok(!visitOpen('mercs', null) && visitOpen('mercs', { built: {}, work: { mercs: { s: 1, got: {} } } }) && !isBlocked(...MERC_OUT, 0.3), '바깥 문 앞');
  { const [x, z] = visitDoor('mercs', { built: {}, work: { mercs: { s: 1, got: {} } } }); assert.ok(x === MERC_OUT[0] && z <= MERC_OUT[1], '작은 Lv1 건물 문 앞'); }
  for (let lot = 1; lot <= 30; lot++) for (const fl of [0, 1, 2, 3, 4]) assert.equal(roomAt(...floorOrigin(lot, fl)), lot, '집 방은 그대로');
  console.log('house: 용병 사무소 안 통과');
}

// 미용실 안 가구 (2026-12-20): 샴푸대·드라이어·도구 수레·긴 의자는 막히고, 안 문 앞·담당 고양이 자리·의자 앞은 비어 있음
{
  const { SALON_IN, SALON_SOLIDS, SALON_CHAIRS, salonBlocked } = await import('./house.js');
  const { CAT_POSTS } = await import('./cats.js');
  assert.ok(!salonBlocked(...SALON_IN), '안 문 앞은 비어 있음');
  for (const [x, z] of SALON_SOLIDS) assert.ok(salonBlocked(x, z), '가구는 막힘');
  for (const [kx, kz] of CAT_POSTS.salon.spots) assert.ok(!salonBlocked(kx, kz, 0.25), '담당 고양이 자리');
  for (const [cx, cz] of SALON_CHAIRS) assert.ok(!salonBlocked(cx - 0.75, cz), '의자 앞에 설 수 있음');
  console.log('house: 미용실 가구 통과');
}
