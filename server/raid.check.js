// 레이드 서버 검사: node server/raid.check.js (저장은 임시 폴더에)
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'raid-check-'));
const classes = await import('./classes.js');
const { setupRaid } = await import('./raid.js');
const { setupMail } = await import('./mail.js');
const { RAID, RAID_DPS_MAX, raidMaxHp, raidXp, RAID_BOSSES, RAID_BOSS_NOW, raidWeek: raidWeekNow } = await import('../shared/raid.js');
const { PORTALS, toCm, levelOf } = await import('../shared/world.js');

let now = Date.parse('2026-12-16T03:00:00Z');
Date.now = () => now;
const sent = [];
const players = new Map();
const room = {
  classCode: '', state: { players }, who: new Map(), clients: [], last: new Map(), stopFishing() {},
  clock: { setInterval: (f) => { room.tick = f; } }, h: {}, onMessage(n, f) { room.h[n] = f; },
};
const join = (sid, id) => {
  const c = { sessionId: sid, send: (t, m) => sent.push([sid, t, m]) };
  room.clients.push(c);
  room.who.set(sid, { id });
  players.set(sid, { name: id, cl: '', bag: new Map(), c: 0, x: toCm(RAID.x), z: toCm(RAID.z + 10) });
  return c;
};
const got = (sid, t) => sent.filter((s) => s[0] === sid && s[1] === t);
setupMail(room);
const raid = setupRaid(room);
const max = raidMaxHp(RAID_BOSS_NOW, 0);

// 들어가기 (몇 번이든)
const a = join('a', 'n:가');
assert.ok(raid.enter(a, players.get('a')));
assert.equal(got('a', 'raidIn').length, 1);
for (let i = 0; i < 40; i++) { now += 100; room.tick(); }
assert.ok(got('a', 'raid').length > 0, '자리를 보냄');
assert.ok(got('a', 'raidAct').length > 0, '혼자 있어도 패턴을 씀');

// 피해: 1초에 RAID_DPS_MAX 까지만, 레이드 밖 학생 것은 버림
assert.ok(raid.hit('a', 3000));
assert.ok(raid.hit('a', 3000));
assert.ok(!raid.hit('a', 10), '초당 상한');
assert.ok(!raid.hit('zz', 100), '들어오지 않은 학생');
now += 1000;
room.tick();
assert.equal(got('a', 'raid').at(-1)[2][3], max - RAID_DPS_MAX);

// 기절: 하던 패턴이 끊기고 1초 동안 움직임·새 패턴이 없다. 레이드 밖 학생 것은 버림
assert.ok(!raid.stun('zz', 1), '들어오지 않은 학생');
assert.ok(raid.stun('a', 99), '길어도 1.5초까지만 (파쇄참)');
const acts = got('a', 'raidAct').length, still = got('a', 'raid').at(-1)[2].slice(0, 3);
for (let i = 0; i < 9; i++) { now += 100; room.tick(); }
assert.equal(got('a', 'raidAct').length, acts, '기절한 동안 패턴 없음');
assert.deepEqual(got('a', 'raid').at(-1)[2].slice(0, 3), still, '기절한 동안 제자리');
for (let i = 0; i < 60; i++) { now += 100; room.tick(); }
assert.ok(got('a', 'raidAct').length > acts, '풀리면 다시 싸운다');

// 접속이 끊겼다 같은 학생이 돌아오면 이어 싸운다 (다시 들어가기는 막힘)
room.clients.splice(0, 1);
players.delete('a');
room.tick();
const a2 = join('a2', 'n:가');
room.tick();
assert.equal(got('a2', 'raidIn').length, 1, '남은 시간으로 다시 들어옴');
assert.ok(got('a2', 'raidIn')[0][2][1] < 5 * 60 * 1000);
// ESC 메뉴로 나감 → 마을 광장으로 · 같은 날 또 들어갈 수 있다 (입장 무제한)
raid.out(a2);
assert.equal(got('a2', 'raidEnd').at(-1)[2][1], 'out');
assert.ok(Math.abs(players.get('a2').x - toCm(PORTALS[0].x)) < 500, '마을 광장으로');
raid.info(a2);
const once = got('a2', 'raidInfo').at(-1)[2][3];
assert.ok(once >= 1, '오늘 들어간 횟수');
assert.ok(raid.go(a2, players.get('a2')), '또 들어감');
raid.info(a2);
assert.deepEqual(got('a2', 'raidInfo').at(-1)[2].slice(3), [once + 1, 1, 1], '오늘 횟수 +1 · 참여 1명 · 지금 1명');
raid.out(a2);

// 다른 학생이 끝까지 깎으면 처치: 마지막 일격 · 그 주에는 못 들어감 · 잠시 뒤 마을로
// 참가 단추: 레이드 밖 어디서든 나가는 포탈 앞 (레이드 안)으로 옮긴다
const b = join('b', 'n:나');
players.get('b').x = toCm(0); players.get('b').z = toCm(0);
assert.ok(raid.go(b, players.get('b')));
assert.equal(players.get('b').z, toCm(RAID.z + RAID.r - 8), '레이드 안으로 (들판 남쪽 안쪽)');
assert.ok(!raid.go(b, players.get('b')), '이미 안에 있음');
while (got('b', 'raidKill').length === 0) { now += 1000; raid.hit('b', RAID_DPS_MAX); }
assert.equal(got('b', 'raidKill')[0][2], 'n:나');
assert.equal(players.get('b').xp, raidXp(RAID_BOSSES[RAID_BOSS_NOW], 1), '판에 피해를 준 학생은 경험치 (Lv1 몫)');
assert.match(got('b', 'dgMsg').at(-1)[2], /경험치/);
const xp1 = players.get('b').xp;
assert.ok(!raid.hit('b', 10), '쓰러진 뒤에는 안 깎임');
// 보상: 쓰러진 순간 접속한 학생은 모두 (레이드 밖이어도) 우편으로 티라노 꼬리 · 한 벌만 · 나중에 들어온 학생은 들어올 때
const mailItems = (sid) => room.mailList(sid).filter((m) => !m.got).flatMap((m) => m.items.map((x) => x[1]));
const cB = room.clients.find((x) => x.sessionId === 'b');
for (const sid of players.keys()) assert.ok(mailItems(sid).includes('trextail'), `${sid} 꼬리 우편`);
assert.deepEqual(mailItems('b'), ['trextail', 'trextailgold', 'trextailblack'], '기여도 1등: 노란·검정 꼬리도');
players.set('a', { name: 'n:가', cl: '', bag: new Map(), c: 0, x: 0, z: 0 }); // 나갔던 2등이 다시 들어온다
assert.ok(raid.reward('a'));
assert.deepEqual(mailItems('a'), ['trextail', 'trextailgold'], '기여도 2등: 노란 꼬리까지 (검정은 1등만)');
assert.equal(players.get('b').cl, '', '우편을 받기 전에는 옷장에 없음');
assert.equal(got('b', 'mailN').at(-1)[2], 1, '읽지 않은 우편 알림');
assert.ok(!raid.reward('b'), '받지 않은 우편에 있으면 또 안 보냄');
// 우편 받기 → 옷장 · 알림 0
const box = room.mailList('b'), m1 = box.at(-1);
now += 200; room.h.mailTake(cB, m1.i);
assert.equal(players.get('b').cl, 'trextail,trextailgold,trextailblack');
assert.ok(m1.got && m1.read);
assert.equal(got('b', 'mailN').at(-1)[2], 0);
assert.ok(!raid.reward('b'), '이미 있으면 또 안 줌');
// 가방 물건은 가방 칸이 모자라면 못 받는다 (우편은 그대로 남는다)
room.sendMail('b', { from: '시험', title: '물건', items: [['it', 'apple', 5], ['c', '', 30]] });
players.get('b').bag = new Map(Array.from({ length: 80 }, (_, k) => [`x${k}`, 999]));
now += 200; room.h.mailTake(cB, 'all');
assert.match(got('b', 'mailNo').at(-1)[2], /가방/);
assert.ok(!room.mailList('b').at(-1).got);
players.get('b').bag = new Map();
now += 200; room.h.mailTake(cB, 'all');
assert.equal(players.get('b').bag.get('apple'), 5);
assert.equal(players.get('b').c, 30);
now += 200; room.h.mailDel(cB, m1.i);
assert.ok(!room.mailList('b').some((m) => m.i === m1.i), '받은 우편 지우기');
// 레이드가 또 열려 다시 쓰러뜨려도: 가진 꼬리는 또 안 주고, 노란 꼬리만 없으면 노란 꼬리만
players.get('b').cl = 'trextail';
assert.ok(raid.reward('b'));
assert.deepEqual(got('b', 'raidReward').at(-1)[2], ['trextailgold', 'trextailblack']);
const c = join('c', 'n:다');
assert.ok(!raid.reward('c'), '이번 주 레이드에 안 들어간 학생은 꼬리 없음 (참여 인원만)');
assert.deepEqual(mailItems('c'), []);
assert.ok(!raid.enter(c, players.get('c')));
players.get('c').x = toCm(0); // 못 들어갔으니 들판에
assert.match(got('c', 'dgMsg').at(-1)[2], /쓰러졌어요/);
now += 7000;
room.tick();
assert.equal(got('b', 'raidEnd').at(-1)[2][1], 'kill');
assert.ok(got('b', 'fix').length, '들판으로 옮김');
// 잠시 뒤 다시 나타남 (주에 한 번이 아니라 잡을 때마다): 체력 가득 · 기여도 새로 · 보상 자격은 남음 · 다시 들어갈 수 있음
{ const r = classes.loadRaid('_guest'); assert.equal(r.killedAt, 0); assert.equal(r.hp, r.max); assert.deepEqual(r.contrib, {}); assert.ok(r.won.best.includes('n:나') && r.won.top.includes('n:가')); }
assert.ok(raid.go(b, players.get('b')), '다시 들어감');
while (got('b', 'raidKill').length < 2) { now += 1000; raid.hit('b', RAID_DPS_MAX); } // 또 잡음: 경험치는 5분의 1
assert.equal(players.get('b').xp - xp1, raidXp(RAID_BOSSES[RAID_BOSS_NOW], levelOf(xp1).lv, true));
now += 8000; room.tick();
raid.out(b);

// 다음 주: 새 보스 (체력 가득)
now += 7 * 86400e3;
assert.ok(raid.enter(c, players.get('c')));
Object.assign(players.get('c'), { x: toCm(RAID.x), z: toCm(RAID.z) }); // 포탈이 옮겨 줌 (index.js)
room.tick();
assert.equal(got('c', 'raid').at(-1)[2][3], max);

// 도발: 기사가 가까이 있을 때만 걸리고, 그동안 보스는 다른 학생이 더 가까워도 기사 쪽으로 간다. 끝나면 풀린다
{
  const k = join('k', 'n:기사');
  assert.ok(raid.enter(k, players.get('k')));
  room.tick();
  const boss = () => got('c', 'raid').at(-1)[2], put = (sid, dx, dz) => Object.assign(players.get(sid), { x: boss()[0] + toCm(dx), z: boss()[1] + toCm(dz) });
  assert.ok(!raid.taunt('zz', 8), '들어오지 않은 학생');
  put('k', 60, 0);
  assert.ok(!raid.taunt('k', 8), '너무 멀면 안 걸림');
  let seen = 0;
  for (let n = 0; n < 6; n++) { // 기사와 다른 학생을 보스의 양쪽에, 다른 학생을 더 가까이 둔다
    const side = n % 2 ? 1 : -1;
    put('k', 9 * side, 0); put('c', -5 * side, 0);
    assert.ok(raid.taunt('k', 8));
    const old = got('c', 'raidAct').length;
    for (let i = 0; i < 70; i++) {
      const at = boss().slice(0, 2), was = got('c', 'raidAct').length;
      now += 100; room.tick();
      const act = got('c', 'raidAct');
      if (act.length === was) continue;
      const p = players.get('k'), rot = act.at(-1)[2][3] / 1000, want = Math.atan2(p.x - at[0], p.z - at[1]); // 새 패턴은 노린 학생을 보고 시작한다
      assert.ok(Math.abs(Math.atan2(Math.sin(rot - want), Math.cos(rot - want))) < 0.35, `도발한 기사 쪽으로 패턴을 쓴다 (${rot.toFixed(2)} · ${want.toFixed(2)})`);
    }
    seen += got('c', 'raidAct').length - old;
    for (let i = 0; i < 40; i++) { now += 100; room.tick(); } // 도발이 풀리고 하던 패턴도 끝난다
  }
  assert.ok(seen > 0, '도발하는 동안에도 패턴을 쓴다');
  raid.out(k);
  room.clients.splice(room.clients.indexOf(k), 1);
  players.delete('k');
}

classes.flush();
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
// 일회 초기화 (RAID_RESET, 지금은 REVIVE): 이미 쓰러진 이번 주 보스 → 새 체력으로 가득 살림 · 기여도 비움 · 참여 명단도 비움 (RAID_RESET_ENTRY)
classes.storeRaid('_guest', { week: raidWeekNow(), boss: RAID_BOSS_NOW, mult: 1, max: 1000, hp: 0, killedAt: 5, killer: 'n:가', contrib: { 'n:가': { name: '가', dmg: 1000 } }, entered: { 'n:가': 'x' }, live: {} });
setupRaid(room);
{ const r = classes.loadRaid('_guest'); assert.equal(r.max, max); assert.equal(r.hp, max); assert.equal(r.killedAt, 0); assert.deepEqual(r.contrib, {}); assert.deepEqual(r.entered, {}); assert.ok(r.reset > 0); }
console.log('raid server check ok');
