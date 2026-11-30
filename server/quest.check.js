// 강타 스킬 퀘스트 검사: node server/quest.check.js
import assert from 'node:assert/strict';
import { questKill, checkQuest } from './shop.js';
import { levelOf, SKILL_QUESTS } from '../shared/world.js';
import { cannotMake, RECIPE_BY_ID } from '../shared/shop.js';

const xpAt = (lv) => { let x = 0; while (levelOf(x).lv < lv) x += 10; return x; };
const q = SKILL_QUESTS.strike;
const p = { xp: xpAt(4), job: '', own: '', sk: '', qk: 0 };
questKill(p, 'haak', 5);
assert.equal(p.qk, 0, 'Lv4 에는 퀘스트가 아직 안 열림');
p.xp = xpAt(5);
questKill(p, 'nalgae', 1);
assert.equal(p.qk, 0, '레벨이 안 맞는 몬스터는 안 셈');
for (let i = 0; i < q.n + 3; i++) questKill(p, 'haak', 5);
assert.equal(p.qk, q.n);
assert.equal(p.sk, '', '몽둥이가 없으면 아직 못 배움');
p.own = 'club';
checkQuest(p);
assert.equal(p.sk, 'strike');
// 전직 뒤: 몽둥이·다른 직업 무기는 못 만듦
const c = { bag: new Map(), own: [], lv: 10, job: 'archer', smith: 5 };
assert.equal(cannotMake(RECIPE_BY_ID.club, c), '전직하면 몽둥이는 쓰지 않아요');
assert.match(cannotMake(RECIPE_BY_ID.staff, c), /다른 직업/);
assert.match(cannotMake(RECIPE_BY_ID.staff, { ...c, job: '', lv: 9 }), /Lv 10/);
console.log('quest.check: ok');
