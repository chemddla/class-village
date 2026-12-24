// 활동 로그 검사: node server/activity.check.js
import assert from 'node:assert/strict';
import { toCm, FIELD } from '../shared/world.js';
import { floorOrigin, VISITS } from '../shared/house.js';
import { DG_SLOTS, DG_LONG } from '../shared/dungeon.js';
import { RAID } from '../shared/raid.js';
import { setupActivity, TICK } from './activity.js';

// ── 방 흉내 ──
let t = 1e6;
Date.now = () => t;
const handlers = {}, lines = [], got = [];
let tick;
const players = new Map(), who = new Map(), watchers = new Set();
const room = { classCode: 'SECRET1', state: { players }, who, watchers, clock: { setInterval: (fn) => { tick = fn; } }, onMessage(type, fn) { assert.equal(this, room); handlers[type] = fn; } };
const A = setupActivity(room, (s) => lines.push(s));
for (const m of ['monHit', 'cast', 'grab', 'burgerStart', 'burgerEnd', 'away', 'say']) room.onMessage(m, (client, msg) => got.push([m, client.sessionId, msg]));

const join = (sid, id, [x, z]) => { players.set(sid, { name: '김철수', x: toCm(x), z: toCm(z) }); who.set(sid, { id }); };
const send = (sid, m, v) => handlers[m]({ sessionId: sid }, v);
const go = (sid, [x, z]) => Object.assign(players.get(sid), { x: toCm(x), z: toCm(z) });
const run = (sec, each) => { for (let s = 0; s < sec; s += TICK) { t += TICK * 1000; each?.(); tick(); } };
const close = () => { lines.length = 0; A.close(); return lines[0] ?? ''; };
const field = [FIELD.x, FIELD.z], town = [0, 0];

// 원래 처리도 그대로 불린다
join('s', 'n:김철수', field);
send('s', 'monHit', [1]);
assert.deepEqual(got, [['monHit', 's', [1]]]);

// 사냥 1분 → 그 뒤 가만히 있으면 자리 비움
run(120);
assert.match(close(), /사냥·들판 50% 1명 · 자리 비움 50% 1명|자리 비움 .*사냥·들판/);

// 사냥 중 줍기는 사냥 · 다른 행동은 바로 바뀐다 · 사냥이 끝난 뒤의 줍기는 줍기
send('s', 'monHit'); send('s', 'grab'); run(10); assert.match(close(), /\| 사냥·들판 100% 1명 \| 주로 한 것: 사냥·들판 1명$/);
send('s', 'cast'); run(10); assert.match(close(), /\| 낚시 100%/);
run(60); close(); send('s', 'grab'); run(10); assert.match(close(), /\| 줍기·나무 흔들기 100%/);
run(60); close();

// 사냥하고 마을로 돌아와도 때린 곳의 사냥 · 던전에서 나와도 던전
send('s', 'monHit'); go('s', town); run(10); assert.match(close(), /\| 사냥·들판 100%/);
go('s', [DG_SLOTS[0], (DG_LONG.z0 + DG_LONG.z1) / 2]); send('s', 'monHit'); go('s', town); run(10); assert.match(close(), /\| 던전 100%/);
go('s', field); run(70); close();

// 걸어 다니기만 하면 돌아다니기
run(30, () => go('s', [FIELD.x + (t / 1e4) % 7, FIELD.z])); assert.match(close(), /\| 돌아다니기·들판 100%/);

// 자리가 곧 활동인 곳 (행동보다 먼저)
const at = (pos, re) => { go('s', pos); send('s', 'monHit'); run(10); assert.match(close(), re); };
at([DG_SLOTS[0], (DG_LONG.z0 + DG_LONG.z1) / 2], /\| 던전 100%/);
at([RAID.x, RAID.z], /\| 레이드 100%/);
for (const fl of [0, 1, 4]) at(floorOrigin(5, fl), /\| 집 안 100%/); // 1층 · 2층 · 안방
for (const [id, v] of Object.entries(VISITS)) at(v.in, new RegExp(`\\| ${v.name} 100%`), id);
go('s', VISITS.gallery.in); run(240); assert.match(close(), /\| 미술관 100%/, '건물 안은 5분까지 가만히 있어도 그 활동');

// 햄버거 가게: 메시지가 없는 한 판 내내 · 끝나면 바로 끝
go('s', town); send('s', 'burgerStart'); run(180); assert.match(close(), /\| 햄버거 가게 100%/);
send('s', 'burgerEnd'); run(10); assert.match(close(), /\| 돌아다니기·마을 100%/);

// 탭을 가리면 하던 것과 상관없이 자리 비움 · 다시 보이면 이어서
send('s', 'monHit'); send('s', 'away', 1); run(10); assert.match(close(), /\| 자리 비움 100% 1명 \| 주로 한 것: 없음$/);
send('s', 'away', 0); run(10); assert.doesNotMatch(close(), /자리 비움/);

// 다시 들어와도 한 명 · 관찰 도구는 안 센다 · 주로 한 것은 학생마다 하나
go('s', field); send('s', 'monHit'); run(30);
players.delete('s'); who.delete('s'); join('s2', 'n:김철수', field); send('s2', 'cast'); run(10);
join('b', '7', field); join('w', 'n:관찰', field); watchers.add('w'); send('b', 'cast'); run(10);
const end = close();
assert.match(end, /^\[활동 합계\] 학급 1분 · 2명 \| /);
assert.match(end, /주로 한 것: (사냥·들판 1명 · 낚시 1명|낚시 1명 · 사냥·들판 1명)$/);

// 10분마다 한 줄, 그때마다 새로 · 이름·학급 코드는 어디에도 없다
lines.length = 0;
run(1200, () => { send('b', 'monHit'); send('s2', 'cast'); });
assert.equal(lines.length, 2);
assert.equal(lines[1], '[활동] 학급 10분 · 2명 | 낚시 600초 1명 · 사냥·들판 600초 1명');
A.close();
assert.doesNotMatch(lines.join('\n') + end, /철수|SECRET|관찰/);
assert.equal(close(), '', '아무도 없었으면 안 찍는다');
console.log('activity.check: ok');
