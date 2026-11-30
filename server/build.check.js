// 마을 공동 건설 서버 자가 점검: node server/build.check.js
// 가짜 방에서 재료 내기 → 단계 오르기 → 완성 → 보스 → 다음 시대 → 다듬기를 차례로 해 본다 (저장 파일은 남기지 않는다)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toCm } from '../shared/world.js';
import { signOf, buildLevel } from '../shared/ages.js';
import { setupBuild } from './build.js';
import * as classes from './classes.js';

const CODE = 'ZZ-CHECK';
const file = path.join(classes.DATA_DIR, 'saves', `${CODE}.village.json`);
const handlers = {};
const sent = [];
const said = [];
const p = { name: '시험', x: 0, z: 0, xp: 0, bag: new Map() };
const room = {
  classCode: CODE,
  state: { players: new Map([['s1', p]]) },
  onMessage: (t, fn) => { handlers[t] = fn; },
  broadcast: (t, m) => sent.push([t, m]),
};
const client = { sessionId: 's1', userData: {}, send: (t, m) => said.push([t, m]) };
const at = (id) => { const g = signOf(id); p.x = toCm(g.x); p.z = toCm(g.z); };
const give = (id, mat, n) => { client.userData.giveAt = 0; handlers.give(client, [id, mat, n]); };

setupBuild(room, { all: false });
const v = room.village;
assert.equal(v.age, 1);
assert.deepEqual(v.open, ['townhall', 'shop', 'smithy', 'bridgeW', 'bridgeE'], '마을회관·상점·작업장 공사는 처음부터 열려 있음');
assert.ok(!v.built.shop, '상점은 반이 지어야 생김');

// 열리지 않은 공사 · 멀리서 내기는 안 됨
p.bag.set('oak', 50);
at('workshop');
give('workshop', 'wood', 10);
assert.match(said.at(-1)[1], /열지 않은/);
v.open.push('townhall', 'shop', 'workshop', 'smithy');
p.x = 0; p.z = 0;
give('workshop', 'wood', 10);
assert.match(said.at(-1)[1], /가까이/);

// 마을회관 Lv1 전에는 다른 건물에 못 낸다
at('shop');
give('shop', 'wood', 1);
assert.match(said.at(-1)[1], /마을회관을 먼저/);
assert.ok(!v.work.shop);

// 낸 만큼 빠지고, 필요한 만큼만 받는다 (나무 종류마다 따로 · 회색 돌멩이는 물건 id 'stone')
at('townhall');
p.bag.set('pine', 300);
give('townhall', 'oak', 999);
give('townhall', 'pine', 999);
assert.equal(v.work.townhall.got.oak, 30, 'Lv1 은 참나무 30');
assert.equal(p.bag.get('pine') + p.bag.get('oak'), 290);
assert.equal(p.xp, 60);
give('townhall', 'wood', 5);
assert.match(said.at(-1)[1], /필요 없/, '아무 목재는 마을회관에 안 씀');
give('townhall', 'plank', 5);
assert.match(said.at(-1)[1], /필요 없/);

// 나무 시대: 레벨마다 재료를 다 채우면 한 레벨씩 오르고, Lv5 면 나무 시대 건물 완성
p.bag.set('stone', 100);
give('townhall', 'graystone', 100);
assert.equal(p.bag.get('stone'), 70);
assert.equal(buildLevel(v, 'townhall'), 1, 'Lv1');
assert.ok(sent.some(([t, m]) => t === 'built' && m[0] === 'townhall' && m[1] === 1 && m[2] === 1), 'Lv1 알림');
p.bag.set('oak', 200);
p.bag.set('birch', 100);
p.bag.set('redstone', 100);
// 마을회관 Lv2 부터는 상점·작업장이 먼저 마을회관 레벨까지 올라와야 한다
give('townhall', 'oak', 1);
assert.match(said.at(-1)[1], /상점·작업장을\(를\) 먼저 Lv1/);
v.work.shop = { s: 1, got: {} };
give('townhall', 'oak', 1);
assert.match(said.at(-1)[1], /작업장을\(를\) 먼저 Lv1/);
const mains = (s) => { v.work.shop = { s, got: {} }; v.work.smithy = { s, got: {} }; };
p.c = 99999; // 상점이 서면 마을회관 레벨업에도 돈이 든다
mains(1);
for (const m of ['oak', 'birch', 'graystone', 'redstone', 'coin']) give('townhall', m, 999); // Lv2
assert.equal(buildLevel(v, 'townhall'), 2);
p.bag.set('oakHard', 30);
p.bag.set('peachwood', 50);
mains(2);
for (const m of ['oak', 'pine', 'birch', 'peachwood', 'hardwood', 'coin']) give('townhall', m, 999); // Lv3
assert.equal(buildLevel(v, 'townhall'), 3);
p.bag.set('darkstone', 50);
p.bag.set('loot_pigeon', 40);
mains(3);
for (const m of ['graystone', 'redstone', 'darkstone', 'coin']) give('townhall', m, 999); // Lv4
give('townhall', 'feather', 20);
assert.equal(buildLevel(v, 'townhall'), 4);
assert.ok(!v.built.townhall, 'Lv4 는 아직 완성 아님');
p.bag.set('oakOld', 5);
p.bag.set('flower_pink', 30);
mains(4);
give('townhall', 'coin', 999);
give('townhall', 'oldwood', 5); // Lv5: 고목 5 · 꽃 30 · 깃털 20
give('townhall', 'flower', 30);
give('townhall', 'feather', 20);
assert.equal(v.built.townhall, 1, '마을회관 나무 건물 완성 (Lv5)');
assert.equal(buildLevel(v, 'townhall'), 5);
assert.ok(!v.work.townhall);
assert.equal(v.thanks.townhall['시험'], 90 + 160 + 140 + 120 + 55, '돈은 고마운 친구 수에 안 셈');
assert.equal(p.c, 99999 - 2 * (160 + 140 + 120 + 55), '레벨업마다 재료 1개당 2C');
assert.equal(v.age, 1, '보스 전에는 1시대');

// 다음 시대 건물은 아직 못 짓는다 · 판자 다듬기도 못 한다
give('townhall', 'stoneblock', 1);
assert.match(said.at(-1)[1], /다음 시대/);

// 보스를 잡으면 (마을회관이 있으니) 2시대로
room.bossDown('nalgae');
assert.equal(v.age, 1, '다른 몬스터는 상관없음');
room.bossDown('chul');
assert.equal(v.age, 2);
assert.ok(sent.some(([t, m]) => t === 'age' && m[0] === 2));

// 2시대: 마을회관 먼저, 다른 건물은 그다음 · 작업장이 없으면 다듬기 안 됨
at('workshop');
p.bag.set('stone', 99);
give('workshop', 'birch', 1);
assert.ok(v.work.workshop, '1시대 공방은 2시대에도 지을 수 있음');
v.built.shop = 1;
at('shop');
give('shop', 'stoneblock', 1);
assert.match(said.at(-1)[1], /마을회관을 먼저/, '상점 2시대 건물은 마을회관 다음');
at('smithy');
client.userData.giveAt = 0;
handlers.craft(client, ['plank', 3]);
assert.match(said.at(-1)[1], /작업장을 먼저/);
v.built.smithy = 1;
client.userData.giveAt = 0;
p.bag.set('birch', 9);
const before = p.bag.get('oak') + p.bag.get('pine') + p.bag.get('birch');
handlers.craft(client, ['plank', 3]);
assert.equal(p.bag.get('plank'), 3);
assert.equal(p.bag.get('oak') + p.bag.get('pine') + p.bag.get('birch'), before - 9);

console.log('build.check: ok');
fs.rmSync(file, { force: true });
classes.flush();
fs.rmSync(file, { force: true });
process.exit(0);
