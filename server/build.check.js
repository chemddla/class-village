// 마을 공동 건설 서버 자가 점검: node server/build.check.js
// 가짜 방에서 재료 내기 → 레벨 오르기 → Lv5 → 숲 재료 다듬기 → Lv6 을 차례로 해 본다 (저장 파일은 남기지 않는다)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toCm } from '../shared/world.js';
import { signOf, buildLevel, BUILDINGS } from '../shared/ages.js';
import { setupBuild, readVillage } from './build.js';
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
  clock: { setInterval: () => {} },
  put: [], // 땅에 놓은 물건 [x, z, 물건, k]
  putDrop(x, z, f, k) { this.put.push([x, z, f, k]); this.state.drops.set(String(this.put.length), 1); return String(this.put.length); },
};
room.state.drops = new Map();
const client = { sessionId: 's1', userData: {}, send: (t, m) => said.push([t, m]) };
const at = (id) => { const g = signOf(id); p.x = toCm(g.x); p.z = toCm(g.z); };
const give = (id, mat, n) => { client.userData.giveAt = 0; handlers.give(client, [id, mat, n]); };

const { ranchDrop } = setupBuild(room, { all: false });
const v = room.village;
assert.equal(v.age, undefined, '시대 문은 없다');
assert.deepEqual(v.open, ['townhall', 'shop', 'smithy', 'salon', 'clothes', 'pharmacy', 'forge', 'gallery', 'cafe', 'gacha', 'training', 'mercs', 'magetower', 'bridgeW', 'bridgeE'], '마을회관·상점·작업장·미용실·옷가게·약국·제련소·미술관·카페 공사는 처음부터 열려 있음');
assert.ok(!v.built.shop, '상점은 반이 지어야 생김');

// 열리지 않은 공사 · 멀리서 내기는 안 됨
p.bag.set('oak', 50);
at('workshop');
give('workshop', 'wood', 10);
assert.match(said.at(-1)[1], /열리지 않은/);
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
assert.equal(p.xp, 120); // 재료 60개 × XP.give(2)
give('townhall', 'wood', 5);
assert.match(said.at(-1)[1], /필요 없/, '아무 목재는 마을회관에 안 씀');
give('townhall', 'plank', 5);
assert.match(said.at(-1)[1], /필요 없/);

// 나무 시대: 레벨마다 재료를 다 채우면 한 레벨씩 오르고, Lv5 면 나무 시대 건물 완성
p.bag.set('stone', 100);
give('townhall', 'graystone', 100);
assert.equal(p.bag.get('stone'), 70);
assert.equal(buildLevel(v, 'townhall'), 1, 'Lv1');
assert.ok(sent.some(([t, m]) => t === 'built' && m[0] === 'townhall' && m[1] === 1 && m[2] === '시험'), 'Lv1 알림');
p.bag.set('oak', 200);
p.bag.set('birch', 100);
p.bag.set('redstone', 100);
// 마을회관 Lv2 부터는 상점·작업장이 먼저 마을회관 레벨까지 올라와야 한다
give('townhall', 'oak', 1);
assert.match(said.at(-1)[1], /상점·작업장을 먼저 Lv1/);
v.work.shop = { s: 1, got: {} };
give('townhall', 'oak', 1);
assert.match(said.at(-1)[1], /작업장을 먼저 Lv1/);
const mains = (s) => { v.work.shop = { s, got: {} }; v.work.smithy = { s, got: {} }; };
p.c = 99999; // 상점이 서면 마을회관 레벨업에도 돈이 든다
mains(1);
// Lv2~5: 표의 재료를 묶음마다 한 가지 물건으로 가방에 넣고 다 낸다
const ITEM = { wood: 'oak', stone: 'stone', graystone: 'stone', hardwood: 'hardwood', oldwood: 'oldwood', flower: 'flower_rose_pink', fruit: 'peach', feather: 'loot_pigeon', fluff: 'loot_fluff', lead: 'loot_lead', eraser: 'loot_eraser', whisker: 'loot_whisker', fish: 'medaka', bug: 'ladybug', fossil: 'shellfossil' };
const steps = BUILDINGS.townhall.ages[0].steps;
for (let s = 1; s < 5; s++) {
  mains(s);
  for (const [m, n] of Object.entries(steps[s])) { p.bag.set(ITEM[m] ?? m, n); give('townhall', m, n); }
  give('townhall', 'coin', 999);
  if (s < 4) assert.equal(buildLevel(v, 'townhall'), s + 1, `Lv${s + 1}`);
}
assert.equal(v.built.townhall, 1, '마을회관 나무 건물 완성 (Lv5)');
assert.equal(buildLevel(v, 'townhall'), 5);
assert.ok(!v.work.townhall);
const sum = (st) => Object.values(st).reduce((t, n) => t + n, 0);
const lv25 = steps.slice(1).reduce((t, st) => t + sum(st), 0);
assert.equal(v.thanks.townhall['시험'], sum(steps[0]) + lv25, '돈은 고마운 친구 수에 안 셈');
assert.equal(p.c, 99999 - 2 * lv25, '레벨업마다 재료 1개당 2원');
assert.ok(sent.some(([t, m]) => t === 'built' && m[0] === 'townhall' && m[1] === 5));

// Lv5 다음은 바로 Lv6 공사 (보스·시대 문 없음) · 마을·들판 재료는 안 받고 숲 재료만
delete v.work.shop; delete v.work.smithy;
v.built.shop = 1; v.built.smithy = 1; // 상점·작업장 Lv5
give('townhall', 'wood', 5);
assert.match(said.at(-1)[1], /필요 없/, 'Lv6 에는 마을 목재를 안 씀');
// 판자: 마을 나무로는 못 다듬고 숲 목재(숲 참나무·전나무)로만
at('smithy');
client.userData.giveAt = 0;
handlers.craft(client, ['plank', 3]);
assert.match(said.at(-1)[1], /숲 목재 3개/);
p.bag.set('foak', 100);
p.bag.set('fir', 100);
p.bag.set('mossstone', 200);
client.userData.giveAt = 0;
handlers.craft(client, ['plank', 33]);
client.userData.giveAt = 0;
handlers.craft(client, ['plank', 27]);
assert.equal(p.bag.get('plank'), 60);
assert.equal(p.bag.get('foak') + p.bag.get('fir'), 20);
client.userData.giveAt = 0;
handlers.craft(client, ['stoneblock', 33]);
client.userData.giveAt = 0;
handlers.craft(client, ['stoneblock', 33]);
assert.equal(p.bag.get('stoneblock'), 66);
// 마을회관 Lv6: 판자·돌블록·숲 참나무·도토리·부산물
at('townhall');
const lv6 = BUILDINGS.townhall.ages[1].steps[0];
const FITEM = { foak: 'foak', acorn: 'acorn', squirrel: 'loot_squirrel', quill: 'loot_quill' };
p.bag.set('foak', 40);
for (const [m, n] of Object.entries(lv6)) { if (FITEM[m]) p.bag.set(FITEM[m], n); give('townhall', m, n); }
give('townhall', 'coin', 9999);
assert.equal(buildLevel(v, 'townhall'), 6, '마을회관 Lv6');
assert.ok(sent.some(([t, m]) => t === 'built' && m[0] === 'townhall' && m[1] === 6));
give('townhall', 'plank', 1);
assert.match(said.at(-1)[1], /상점·작업장을 먼저 Lv6/, '마을회관 Lv7 은 상점·작업장 Lv6 다음');
at('shop');
p.bag.set('plank', 5);
give('shop', 'plank', 5);
assert.equal(v.work.shop.got.plank, 5, '상점 Lv6 공사');

// 사육장: 나무 그물로 잡기 (체력 절반 넘으면 그물을 안 씀) → 울타리 둘레에서 풀어 주기 (레벨마다 수·종류)
{
  const { ranchMax, catchChance, inRanch } = await import('../shared/ages.js');
  assert.equal(catchChance(0.6, 1, 1), 0, '체력이 절반 넘으면 못 잡음');
  assert.ok(catchChance(0.1, 1, 1) > catchChance(0.4, 1, 1), '체력이 적을수록 잘 잡힘');
  assert.ok(catchChance(0.1, 5, 1) < catchChance(0.1, 1, 1), '내 레벨보다 높은 몬스터는 덜 잡힘');
  const cap = (m) => { client.userData.netAt = 0; handlers.capture(client, m); };
  p.bag.set('woodnet', 2);
  cap(['w1', 'nalgae', 1, 900]);
  assert.equal(p.bag.get('woodnet'), 2, '기운이 센 몬스터에게는 그물을 안 씀');
  cap(['w1', 'chul', 15, 10]);
  assert.equal(p.bag.get('woodnet'), 2, '보스는 못 잡음');
  const rnd = Math.random;
  Math.random = () => 0;
  cap(['w1', 'nalgae', 1, 10]);
  cap(['w2', 'haak', 4, 10]);
  Math.random = rnd;
  assert.ok(!p.bag.has('woodnet'), '그물은 한 번 쓰면 없어짐');
  assert.equal(p.bag.get('pet:nalgae:1'), 1);
  assert.deepEqual(said.at(-1).slice(0, 1).concat(said.at(-1)[1].slice(0, 4)), ['netCaught', 1, 'w2', 'haak', 4]);
  const rel = (key) => handlers.release(client, key);
  rel('pet:nalgae:1');
  assert.match(said.at(-1)[1], /Lv1/, '사육장이 서야 풀어 줌');
  v.work.ranch = { s: 1, got: {} };
  p.x = 0; p.z = 0;
  rel('pet:nalgae:1');
  assert.match(said.at(-1)[1], /가까이/);
  const { RANCH_IN } = await import('../shared/house.js');
  p.x = RANCH_IN[0] * 100; p.z = RANCH_IN[1] * 100; // 사육장 관리소 안에서도 풀어 준다
  rel('pet:haak:4');
  assert.match(said.at(-1)[1], /Lv5/, '하악냥은 사육장 Lv5 부터');
  rel('pet:nalgae:1');
  assert.deepEqual(v.ranch.map((e) => e.slice(0, 2)), [['nalgae', 1]]);
  assert.ok(!p.bag.has('pet:nalgae:1'));
  p.bag.set('pet:nalgae:1', 5);
  rel('pet:nalgae:1');
  assert.equal(v.ranch.length, 1, '한 사람에 한 마리만');
  assert.match(said.at(-1)[1], /한 마리/);
  // 관리소 장부에서 데려오기: 계산대 앞에서만
  handlers.ranchTake(client);
  assert.equal(v.ranch.length, 1, '계산대에서 멀면 못 데려옴');
  const { RANCH_COUNTER } = await import('../shared/house.js');
  p.x = RANCH_COUNTER.x * 100; p.z = (RANCH_COUNTER.z + 1) * 100;
  handlers.ranchTake(client);
  assert.equal(v.ranch.length, 0);
  assert.equal(p.bag.get('pet:nalgae:1'), 6, '데려온 몬스터는 가방으로');
  for (let i = 0; i < 5; i++) { p.name = `시험${i}`; rel('pet:nalgae:1'); }
  p.name = '시험';
  assert.equal(v.ranch.length, ranchMax(1), 'Lv1 은 3마리까지');
  assert.match(said.at(-1)[1], /꽉 찼/);
  // 기르는 몬스터는 가끔 자기 부산물을 울타리 안에 떨어뜨린다 (땅에는 기르는 마리 수까지만)
  const { ranchDropOf } = await import('../shared/ages.js');
  ranchDrop(() => 0.99);
  assert.equal(room.put.length, 0, '확률에 안 걸리면 안 떨어뜨림');
  ranchDrop(() => 0);
  ranchDrop(() => 0);
  assert.equal(room.put.length, ranchMax(1), '땅에는 기르는 마리 수까지만');
  assert.ok(room.put.every(([x, z, f, k]) => f === 'loot_fluff' && inRanch(x, z) && ranchDropOf(k) >= 0), '날개콩 솜털이 울타리 안에');
  room.state.drops.clear();
  ranchDrop(() => 0);
  assert.equal(room.put.length, ranchMax(1) * 2, '주워 가면 다시 떨어뜨림');
}

// 저장했다 다시 읽어도 빠지는 것이 없다 (선생님 화면이 빈 방 마을을 고칠 때도 이것으로 읽는다)
v.donate.c = 12345; v.donate.by['시험'] = 12345; v.museum.fish.medaka = '시험'; v.store.lv = 1;
const plain = (o) => ({ ...JSON.parse(JSON.stringify(o)), open: [...new Set(o.open)].sort() }); // 열린 공사는 차례가 다르거나 겹쳐도 같다 (위에서 시험하느라 겹쳐 넣었다)
classes.storeVillage(CODE, JSON.parse(JSON.stringify(v)));
assert.deepEqual(plain(readVillage(CODE)), plain(v), '마을 저장을 읽을 때 빠지는 것 없음');

console.log('build.check: ok');
fs.rmSync(file, { force: true });
classes.flush();
fs.rmSync(file, { force: true });
fs.rmSync(file.replace('.village.', '.board.'), { force: true }); // 마을 게시판 소식
process.exit(0);
