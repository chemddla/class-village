// 박물관 서버 자가 점검: node server/museum.check.js (가짜 방에서 기증 · 전시관 레벨 · 방 사이 문)
import assert from 'node:assert/strict';
import { toCm } from '../shared/world.js';
import { MUSEUM_IN, MUSEUM_DOORS } from '../shared/house.js';
import { newVillage } from '../shared/ages.js';
import { cleanMuseum, museumStage, toNextStage, MUSEUM_STAGES, museumTotal } from '../shared/museum.js';
import { setupMuseum } from './museum.js';
import { setupHome } from './home.js';

const handlers = {};
const said = [];
const p = { name: '철수', x: 0, z: 0, c: 0, xp: 0, bag: new Map([['medaka', 2], ['ladybug', 1], ['amber', 1], ['oak', 5]]) };
const v = Object.assign(newVillage(), { museum: cleanMuseum() });
let shared = 0;
const room = { village: v, state: { players: new Map([['s1', p]]) }, onMessage: (t, fn) => { handlers[t] = fn; } };
const client = { sessionId: 's1', userData: {}, send: (t, m) => said.push([t, m]) };
setupMuseum(room, v, () => shared++);
setupHome(room);
const give = (id) => { client.userData.museumAt = 0; handlers.museumGive(client, id); return said.at(-1); };
const go = () => { client.userData.homeAt = 0; handlers.museumGo(client); return said.at(-1); };
const at = ([x, z]) => { p.x = toCm(x); p.z = toCm(z); };

assert.match(give('medaka')[1], /박물관 안/); // 밖에서는 못 낸다
at(MUSEUM_IN);
assert.match(give('medaka')[1], /Lv1/); // 박물관 터: 아직
v.work.museum = { s: 1, got: {} }; // 박물관 Lv1: 해양관만
assert.deepEqual(give('medaka'), ['museumOk', 'medaka']);
assert.equal(p.bag.get('medaka'), 1);
assert.equal(v.museum.fish.medaka, '철수');
assert.equal(shared, 1);
assert.match(give('medaka')[1], /이미 기증/); // 같은 물고기는 한 번만
assert.equal(p.bag.get('medaka'), 1);
assert.match(give('ladybug')[1], /Lv2/); // 곤충관은 Lv2 부터
assert.match(give('oak')[1], /기증할 수 없는/);
assert.match(give('crucian')[1], /가방에 없어요/);
v.work.museum = { s: 3, got: {} }; // Lv3: 모두
assert.deepEqual(give('ladybug'), ['museumOk', 'ladybug']);
assert.deepEqual(give('amber'), ['museumOk', 'amber']);
assert.ok(!p.bag.has('amber'), '하나뿐이면 가방에서 빠짐');
assert.deepEqual(cleanMuseum({ fish: { medaka: '철수', nope: '영희' }, bug: 3 }), { fish: { medaka: '철수' }, bug: {}, fossil: {} }, '저장된 것 다듬기');

// 방 사이 문: 문 앞이어야 하고, 전시관은 박물관 레벨로 열린다
at(MUSEUM_IN);
assert.match(go()[1], /문 앞/);
const toBug = MUSEUM_DOORS.find((d) => d.from === 0 && d.to === 2);
v.work.museum = { s: 1, got: {} };
at(toBug.at);
assert.match(go()[1], /Lv2이 되면 곤충관/);
v.work.museum = { s: 2, got: {} };
assert.deepEqual(go(), ['fix', [toCm(toBug.land[0]), toCm(toBug.land[1])]]);
// 박물관 단계: 기증 수로 커진다 (마지막 단계는 모두 기증)
assert.equal(museumStage(v.museum), 0);
assert.equal(toNextStage(v.museum), 10 - 3);
const lots = (n) => ({ fish: Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}`, '철수'])) });
assert.equal(museumStage(lots(10)), 1);
assert.equal(museumStage(lots(44)), 2);
assert.equal(museumStage(lots(45)), 3);
assert.equal(MUSEUM_STAGES.at(-1).n, museumTotal, '마지막 단계 = 전부 기증');
console.log('museum: 모두 통과');
