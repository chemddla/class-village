// 곤충 자리 점검: node server/bugs.check.js
// 숲·늪·사막·설산 곤충이 저마다 제 땅에서 태어나나 (물잠자리가 설산 온천에 가 있던 적이 있다)
import assert from 'node:assert/strict';
import { setupBugs } from './bugs.js';
import { BUG_BY_ID, fromCm, MOUNT_BUG_COUNT } from '../shared/world.js';
import { inForest } from '../shared/forest.js';
import { inSwamp } from '../shared/swamp.js';
import { inDesert } from '../shared/desert.js';
import { inMount } from '../shared/mountain.js';

for (let round = 0; round < 5; round++) {
  const bugs = new Map();
  const room = { state: { bugs, players: new Map() }, clock: { setTimeout() {}, setInterval() {} }, broadcast() {}, onMessage() {} };
  setupBugs(room, class {}, () => 0);
  const count = {};
  for (const b of bugs.values()) {
    const sp = BUG_BY_ID[b.s], x = fromCm(b.x), z = fromCm(b.z);
    const home = sp.mount ? inMount : sp.desert ? inDesert : sp.swamp ? inSwamp : sp.forest ? inForest : (a, c) => ![inMount, inDesert, inSwamp, inForest].some((f) => f(a, c));
    assert.ok(home(x, z), `${sp.name} 이(가) 제 땅 밖에 있다 (${x}, ${z})`);
    count[b.s] = (count[b.s] ?? 0) + 1;
  }
  assert.ok((count.apollo ?? 0) <= 4, '설산 온천의 모시나비가 너무 많다');
  const mount = [...bugs.values()].filter((b) => BUG_BY_ID[b.s].mount).length;
  assert.ok(mount >= MOUNT_BUG_COUNT - 1, `설산 곤충이 모자란다 (${mount})`);
}
console.log('곤충 자리 점검 통과');
