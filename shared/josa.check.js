// node shared/josa.check.js
import assert from 'node:assert';
import { iga, eul, eun, ro } from './josa.js';
import { FLOWER_BY_ID, SEED_BY_ID } from './world.js';
import { itemName } from './shop.js';
assert.deepEqual(['활', '도끼', 'Lv2', 'Lv 10', '<b>연필</b>', "'신전'", '티라노 꼬리'].map(iga), ['활이', '도끼가', 'Lv2가', 'Lv 10이', '<b>연필</b>이', "'신전'이", '티라노 꼬리가']);
assert.deepEqual(['2,000 C', '구구 Lv3'].map(eul), ['2,000 C를', '구구 Lv3을']);
assert.deepEqual(['전사', '도적'].map(eun), ['전사는', '도적은']);
assert.deepEqual(['도적', '활', '전사', '집 Lv2', '+3', '+8', '안개 늪'].map(ro), ['도적으로', '활로', '전사로', '집 Lv2로', '+3으로', '+8로', '안개 늪으로']);
assert.equal(FLOWER_BY_ID.flower_tulip_red.name, '빨간 튤립');
assert.equal(SEED_BY_ID.seed_tulip_red.name, '빨간 튤립 씨앗');
assert.equal(itemName('seed_tulip_red'), '빨간 튤립 씨앗');
console.log('josa ok');
