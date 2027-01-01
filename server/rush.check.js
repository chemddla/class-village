// 몬스터 러시 서버 점검: node server/rush.check.js
// 가짜 방으로 들어가기 · 출발 · 몬스터 내보내기 · 처치 · 쉬는 시간 · 다음 라운드 · 끝(다 깸 · 모두 쓰러짐 · 시간 넘김 · 모두 나감)을 돌려 본다
import assert from 'node:assert';
import { setupRush } from './rush.js';
import { toCm, fromCm, xpNeed, portalArrive } from '../shared/world.js';
import { RUSH, RUSH_PHASE, RUSH_PORTAL, RUSH_SLOTS, rushSlot, rushArrive, rushRound, rushRest, rushMobId, rushPay } from '../shared/rush.js';

const xpOf = (lv) => { let s = 0; for (let i = 1; i < lv; i++) s += xpNeed(i); return s; };
function world({ freeLook = false, office = 0 } = {}) {
  let tick = null;
  const players = new Map(), clients = [], parties = [], who = new Map();
  const room = {
    state: { players, freeLook },
    who,
    clients,
    last: new Map(),
    party: { members: (sid) => (parties.find((g) => g.includes(sid)) ?? []).filter((o) => o !== sid), leader: (sid) => parties.find((g) => g.includes(sid))?.[0] ?? null },
    monFight: new Map(),
    clock: { setInterval: (fn) => { tick = fn; } },
    cast: [],
    broadcast(type, m) { this.cast.push([type, m]); },
  };
  const rush = setupRush(room, { office: () => office, saves: () => [{ id: 'old', name: '옛친구', st: { rushBest: 7, rushAt: 5 } }, { id: 'none', name: '안함', st: {} }] });
  const join = (sid, lv = 12, at = RUSH_PORTAL) => {
    const p = { x: toCm(at.x), z: toCm(at.z), xp: xpOf(lv), name: sid, c: 0, st: new Map(), bag: new Map(), bl: 0 };
    who.set(sid, { id: 'n:' + sid });
    const c = { sessionId: sid, got: [], send(type, m) { this.got.push([type, m]); } };
    players.set(sid, p); clients.push(c);
    return { p, c, sid, last: (type) => c.got.filter((e) => e[0] === type).at(-1)?.[1], slot: () => rushSlot(fromCm(p.x), fromCm(p.z)) };
  };
  const leave = (u) => { players.delete(u.sid); clients.splice(clients.indexOf(u.c), 1); };
  return { rush, join, leave, parties, who, room, tick: (n = 1) => { for (let i = 0; i < n; i++) tick(); } };
}
// Date.now 를 바꿔 시간을 건너뛴다
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
const wait = (sec) => { skew += sec * 1000; };

// ── 들어가기 ──
{
  const w = world();
  const low = w.join('low', 5);
  assert.strictEqual(w.rush.go(low.c, low.p), false, 'Lv 10 미만이 들어감');
  assert.match(low.last('dgMsg'), /Lv 10/);
  const far = w.join('far', 12, { x: 60, z: 60 });
  assert.strictEqual(w.rush.go(far.c, far.p), false, '포탈에서 먼데 들어감');
  const a = w.join('a'), b = w.join('b'), c = w.join('c');
  w.parties.push(['a', 'b']);
  assert.ok(w.rush.go(a.c, a.p) && a.slot() === 0, '첫 학생은 첫 야영지');
  assert.deepStrictEqual([fromCm(a.p.x), fromCm(a.p.z)], [rushArrive(0).x, rushArrive(0).z]);
  assert.strictEqual(a.last('rush')[0], 0, '들어가면 출발 전 상태를 받는다');
  assert.ok(w.rush.go(c.c, c.p) && c.slot() === 1, '파티가 아니면 다른 야영지');
  assert.ok(w.rush.go(b.c, b.p) && b.slot() === 0, '파티 친구는 같은 야영지');
  assert.strictEqual(w.rush.go(a.c, a.p), false, '이미 안에 있으면 무시');
  // 친구들이 출발한 뒤에는 못 들어간다
  const d = w.join('d');
  w.parties[0].push('d');
  w.rush.start(a.c, a.p);
  assert.strictEqual(w.rush.go(d.c, d.p), false);
  assert.match(d.last('dgMsg'), /벌써 출발/);
  // 나가기: 광장 포탈 앞
  assert.ok(w.rush.out(c.c, c.p));
  assert.deepStrictEqual([fromCm(c.p.x), fromCm(c.p.z)], [portalArrive(RUSH_PORTAL).x, portalArrive(RUSH_PORTAL).z].map((v) => Math.round(v * 100) / 100));
  // 테스트 서버에서는 레벨을 안 본다
  const t = world({ freeLook: true }), l2 = t.join('low', 1);
  assert.ok(t.rush.go(l2.c, l2.p));
}
// 야영지가 다 차면 못 들어간다
{
  const w = world();
  const us = RUSH_SLOTS.map((_, i) => w.join(`s${i}`));
  us.forEach((u, i) => assert.ok(w.rush.go(u.c, u.p) && u.slot() === i));
  const x = w.join('x');
  assert.strictEqual(w.rush.go(x.c, x.p), false);
  assert.match(x.last('dgMsg'), /모두 싸우는 중/);
}

// ── 한 판: 1라운드부터 열린 라운드까지 ──
{
  const w = world();
  const a = w.join('a', 12), b = w.join('b', 15);
  w.parties.push(['a', 'b']);
  w.rush.go(a.c, a.p); w.rush.go(b.c, b.p);
  assert.ok(w.rush.start(a.c, a.p)); // 파티장이 출발
  assert.strictEqual(w.rush.start(b.c, b.p), false, '하는 중에 또 출발');
  let [round, phase, out, dead, left, base, n, seed] = a.last('rush');
  assert.deepStrictEqual([round, phase, out, dead, base, n], [1, RUSH_PHASE.fight, 0, [], 14, 2], '기준 레벨은 평균(반올림), 사람 수는 둘'); // (12 + 15) / 2 = 13.5 → 14
  assert.ok(left > (RUSH.limit - 1) * 1000 && seed > 0);
  const kill = (who, r, i) => w.rush.kill(rushMobId(0, r, i), who.sid);
  for (let r = 1; r <= RUSH.open; r++) {
    const R = rushRound(r, 14, 2);
    assert.strictEqual(kill(a, r, 0), false, '아직 안 나온 몬스터를 잡음');
    // 아무도 안 잡으면 한 번에 나와 있는 수에서 멈춘다
    w.tick(R.count + 5);
    assert.strictEqual(a.last('rush')[2], Math.min(R.live, R.count), `${r}라운드: 한 번에 나와 있는 수`);
    assert.strictEqual(w.rush.kill(rushMobId(0, r + 1, 0), a.sid), false, '다른 라운드 id');
    assert.strictEqual(w.rush.kill(rushMobId(1, r, 0), a.sid), false, '다른 야영지 id');
    let killed = 0;
    while (killed < R.count) {
      const cur = a.last('rush');
      for (let i = 0; i < cur[2]; i++) if (!cur[3].includes(i) && killed < R.count) {
        assert.ok(kill(killed % 2 ? a : b, r, i));
        killed++;
        if (killed < R.count) assert.strictEqual(kill(a, r, i), false, '같은 몬스터를 두 번');
      }
      if (killed < R.count) w.tick(R.live);
    }
    if (r < RUSH.open) {
      assert.deepStrictEqual(b.last('rush').slice(0, 2), [r, RUSH_PHASE.rest], `${r}라운드를 깨면 쉬는 시간`);
      w.tick(3);
      assert.strictEqual(b.last('rush')[1], RUSH_PHASE.rest, '쉬는 시간이 안 끝났는데 넘어감');
      if (rushRest(r) > RUSH.rest) { wait(RUSH.rest + 0.1); w.tick(); assert.strictEqual(b.last('rush')[1], RUSH_PHASE.rest, '대보스 뒤에는 더 오래 쉰다'); }
      wait(rushRest(r) + 0.1); w.tick();
      assert.deepStrictEqual(b.last('rush').slice(0, 4), [r + 1, RUSH_PHASE.fight, 0, []], '다음 라운드');
    }
  }
  assert.deepStrictEqual(a.last('rushEnd').slice(0, 2), [RUSH.open, 'clear']);
  assert.deepStrictEqual(b.last('rushEnd').slice(0, 2), [RUSH.open, 'clear']);
  assert.strictEqual(a.last('rush')[0], 0, '끝나면 출발 전으로');
  assert.ok(w.rush.start(a.c, a.p), '끝난 뒤 다시 출발');
}

// ── 끝나는 다른 길 ──
{
  // 모두 쓰러짐: 쓰러지면 쉼터에서 일어나고(경험치는 server/index.js 가 안 깎는다), 있는 학생이 모두 한 번씩 쓰러지면 끝
  const w = world();
  const a = w.join('a'), b = w.join('b');
  w.parties.push(['a', 'b']);
  w.rush.go(a.c, a.p); w.rush.go(b.c, b.p);
  assert.strictEqual(w.rush.revive(w.join('z').p, 'z'), null, '야영지 밖에서 쓰러진 것은 러시가 다루지 않음');
  w.rush.start(a.c, a.p);
  w.tick(3);
  w.rush.kill(rushMobId(0, 1, 0), a.sid);
  assert.deepStrictEqual(w.rush.revive(a.p, 'a'), rushArrive(0));
  w.tick();
  assert.strictEqual(a.last('rushEnd'), undefined, '한 명만 쓰러졌는데 끝남');
  w.rush.revive(b.p, 'b');
  w.tick();
  assert.deepStrictEqual(a.last('rushEnd').slice(0, 2), [0, 'down']);
}
{
  // 구경하다 돌아오기: 쓰러진 학생은 구경 목록에 있다가, 친구가 보스 라운드(5)를 깨면 풀린다
  const w = world();
  const a = w.join('a'), b = w.join('b');
  w.parties.push(['a', 'b']);
  w.rush.go(a.c, a.p); w.rush.go(b.c, b.p); w.rush.start(a.c, a.p);
  for (let r = 1; r <= 5; r++) {
    if (r === 2) { w.rush.revive(a.p, 'a'); assert.deepStrictEqual(b.last('rush')[8], ['a'], '쓰러진 학생을 모두에게 알림'); }
    const R = rushRound(r, 12, 2);
    for (let i = 0; i < R.count; i++) { w.tick(); assert.ok(w.rush.kill(rushMobId(0, r, i), 'b')); }
    assert.deepStrictEqual(b.last('rush')[8], r >= 2 && r < 5 ? ['a'] : [], `${r}라운드 뒤 구경하는 학생`);
    wait(rushRest(r) + 0.1); w.tick();
  }
  assert.strictEqual(a.last('rushEnd'), undefined);
  assert.strictEqual(b.last('rush')[0], 6);
}
{
  // 시간 넘김: 2라운드에서 넘기면 1라운드까지 깬 것
  const w = world();
  const a = w.join('a');
  w.rush.go(a.c, a.p); w.rush.start(a.c, a.p);
  const R = rushRound(1, 12, 1);
  for (let i = 0; i < R.count; i++) { w.tick(); assert.ok(w.rush.kill(rushMobId(0, 1, i), 'a')); }
  wait(RUSH.rest + 0.1); w.tick();
  assert.strictEqual(a.last('rush')[0], 2);
  wait(RUSH.limit - 1); w.tick();
  assert.strictEqual(a.last('rushEnd'), undefined);
  wait(2); w.tick();
  assert.deepStrictEqual(a.last('rushEnd').slice(0, 2), [1, 'time']);
}
{
  // 모두 나감: 판이 조용히 끝나고 야영지가 빈다 · 한 명이 나가도 남은 친구는 이어 한다
  const w = world();
  const a = w.join('a'), b = w.join('b');
  w.parties.push(['a', 'b']);
  w.rush.go(a.c, a.p); w.rush.go(b.c, b.p); w.rush.start(a.c, a.p);
  w.tick(2);
  w.rush.out(a.c, a.p);
  w.tick();
  assert.ok(w.rush.runOf(0), '한 명이 나갔다고 판이 끝남');
  assert.ok(w.rush.kill(rushMobId(0, 1, 0), 'b'));
  assert.strictEqual(w.rush.kill(rushMobId(0, 1, 1), 'a'), false, '나간 학생의 처치');
  w.leave(b); // 접속이 끊김
  w.tick();
  assert.strictEqual(w.rush.runOf(0), null);
  const c = w.join('c');
  assert.ok(w.rush.go(c.c, c.p) && c.slot() === 0, '빈 야영지를 다시 씀');
  assert.strictEqual(c.last('rush')[0], 0);
}
{
  // 시험용 건너뛰기: 테스트 서버에서만
  const w = world(), a = w.join('a');
  w.rush.go(a.c, a.p); w.rush.start(a.c, a.p);
  assert.strictEqual(w.rush.jump(a.c, a.p, 21), false, '수업 서버에서 라운드를 건너뜀');
  const t = world({ freeLook: true }), b = t.join('b');
  t.rush.go(b.c, b.p);
  assert.ok(t.rush.jump(b.c, b.p, 21));
  assert.deepStrictEqual(b.last('rush').slice(0, 3), [21, RUSH_PHASE.fight, 0]);
  assert.strictEqual(t.rush.jump(b.c, b.p, 99), false);
}
{
  // 보상과 기록: 깬 라운드까지 · 오늘 받은 라운드는 다시 안 줌 · 나가도 받음 · 순위표
  const w = world(), a = w.join('a');
  const clear = (n) => { // 지금 라운드부터 n 라운드를 깬다
    for (let i = 0; i < n; i++) {
      const run = w.rush.runOf(0), R = rushRound(run.round, run.base, run.n), r = run.round;
      for (let j = 0; j < R.count; j++) { w.tick(); w.rush.kill(rushMobId(0, r, j), 'a'); }
      wait(rushRest(r) + 1); w.tick();
    }
  };
  w.rush.go(a.c, a.p); w.rush.start(a.c, a.p);
  clear(3);
  assert.strictEqual(w.rush.runOf(0).round, 4);
  const xp0 = a.p.xp;
  w.rush.out(a.c, a.p);
  const [c1, why1, g1] = a.last('rushEnd');
  assert.deepStrictEqual([c1, why1], [3, 'out']);
  assert.strictEqual(g1[0], rushPay(0, 3, 12).coin);
  assert.ok(g1[1] > 0 && a.p.xp === xp0 + g1[1] && a.p.c === g1[0], '돈·경험치가 안 들어옴');
  assert.deepStrictEqual(g1.slice(4), [3, 1, 3], '최고 기록 3 · 새 기록 · 오늘 3라운드까지');
  assert.strictEqual(a.p.st.get('rushBest'), 3);
  assert.deepStrictEqual(w.who.get('a').ru.r, 3);
  w.tick(); // 빈 판은 조용히 끝
  // 다시: 2라운드만 깨고 나감 → 새로 받는 것 없음
  w.rush.go(a.c, a.p); w.rush.start(a.c, a.p);
  clear(2);
  w.rush.out(a.c, a.p);
  const g2 = a.last('rushEnd')[2];
  assert.deepStrictEqual([g2[0], g2[1], g2[5]], [0, 0, 0], '같은 라운드로 또 받음');
  assert.strictEqual(a.p.c, g1[0]);
  w.tick();
  // 다시: 10라운드까지 → 4~10 몫과 상자 하나 (가방이 비어 있으니 물건으로)
  w.rush.go(a.c, a.p); w.rush.start(a.c, a.p);
  clear(10);
  w.rush.out(a.c, a.p);
  const g3 = a.last('rushEnd')[2];
  assert.strictEqual(g3[0], rushPay(3, 10, 12).coin);
  assert.strictEqual(g3[2].length + g3[3], 1, '10라운드 상자가 하나가 아님');
  if (g3[2].length) assert.strictEqual(a.p.bag.get(g3[2][0][0]), g3[2][0][1]);
  assert.strictEqual(a.p.st.get('rushBest'), 10);
  w.rush.rank(a.c, a.p);
  assert.deepStrictEqual(a.last('rushRank'), [[['a', 10, 0], ['옛친구', 7, 0]], 10, 10]);
  // 날이 바뀌면 다시 받는다
  w.who.get('a').ru.d = '2000-01-01';
  w.tick();
  w.rush.go(a.c, a.p); w.rush.start(a.c, a.p);
  clear(1);
  w.rush.out(a.c, a.p);
  assert.strictEqual(a.last('rushEnd')[2][0], rushPay(0, 1, 12).coin);
}
{
  // 고양이 용병: 사무소가 있어야 · 출발 전에만 · 켜면 그 판의 몬스터 체력이 늘고 한 대가 모두에게 전해진다 (간격보다 잦으면 버림)
  const no = world(), x = no.join('x');
  no.rush.go(x.c, x.p);
  assert.strictEqual(no.rush.setMerc(x.c, x.p, true), false, '사무소가 없는데 용병을 부름');
  assert.deepStrictEqual(x.last('rush').slice(9), [-1, 0]);
  const w = world({ office: 8 }), a = w.join('a');
  w.rush.go(a.c, a.p);
  assert.ok(w.rush.setMerc(a.c, a.p, true));
  assert.deepStrictEqual(a.last('rush').slice(9), [-2, 1]);
  w.rush.start(a.c, a.p);
  const run = w.rush.runOf(0);
  assert.ok(run.merc >= 0 && a.last('rush')[9] === run.merc, '용병이 안 옴');
  assert.strictEqual(w.rush.setMerc(a.c, a.p, false), false, '출발한 뒤에 바꿈');
  w.tick();
  const id = rushMobId(0, 1, 0);
  assert.ok(w.rush.aid(a.c, a.p, [id, a.p.x, a.p.z]));
  const hit = w.room.cast.at(-1);
  assert.strictEqual(hit[0], 'monHit');
  assert.ok(hit[1][0] === `merc:${run.merc}:a` && hit[1][1] === id && hit[1][4] > 0);
  assert.strictEqual(w.rush.aid(a.c, a.p, [id, a.p.x, a.p.z]), false, '간격보다 잦은 한 대를 받음');
  wait(2);
  assert.strictEqual(w.rush.aid(a.c, a.p, [rushMobId(0, 1, 5), a.p.x, a.p.z]), false, '아직 안 나온 몬스터를 침');
  assert.ok(w.rush.aid(a.c, a.p, [id, 0, 0]), '자리가 이상해도 학생 자리로 받는다');
  // 끄고 출발하면 안 온다
  const v = world({ office: 8 }), b = v.join('b');
  v.rush.go(b.c, b.p); v.rush.start(b.c, b.p);
  assert.strictEqual(v.rush.runOf(0).merc, -1);
  v.tick();
  assert.strictEqual(v.rush.aid(b.c, b.p, [rushMobId(0, 1, 0), b.p.x, b.p.z]), false);
}
{
  // 파티장만 출발·용병 고르기 · 공격왕·수호왕 · 용병과 세운 기록 표시
  const w = world({ office: 8 }), a = w.join('a'), b = w.join('b');
  w.parties.push(['a', 'b']); // 앞사람이 파티장
  w.rush.go(a.c, a.p); w.rush.go(b.c, b.p);
  assert.strictEqual(w.rush.start(b.c, b.p), false, '파티원이 출발함');
  assert.match(b.last('dgMsg'), /파티장 a님/);
  assert.strictEqual(w.rush.setMerc(b.c, b.p, true), false, '파티원이 용병을 고름');
  assert.ok(w.rush.setMerc(a.c, a.p, true) && w.rush.start(a.c, a.p));
  const R = rushRound(1, 12, 2, true);
  for (let j = 0; j < R.count; j++) {
    w.tick();
    const id = rushMobId(0, 1, j);
    w.room.monFight.set(id, { dealt: new Map([['a', 10], ['b', 30]]), over: new Map([['b', 5]]), taken: new Map([['a', 7]]) });
    w.rush.kill(id, 'a');
  }
  assert.strictEqual(w.room.monFight.size, 0, '싸움 기록이 남음');
  wait(rushRest(1) + 1); w.tick(); w.tick();
  w.room.monFight.set(rushMobId(0, 2, 0), { dealt: new Map([['a', 1000]]), over: new Map(), taken: new Map() }); // 아직 안 쓰러진 것도 끝날 때 센다
  w.rush.healed('b', 60); w.rush.healed('b', 30); w.rush.healed('zzz', 5); // 힐러가 채워 준 양
  w.rush.revive(a.p, 'a'); w.rush.revive(b.p, 'b'); w.tick();
  const end = a.last('rushEnd');
  assert.deepStrictEqual([end[0], end[1]], [1, 'down']);
  assert.deepStrictEqual(end[3], [['a', 1000 + 10 * R.count], ['a', 7 * R.count], ['b', 90]]);
  assert.strictEqual(a.p.st.get('rushCat'), 1);
  w.rush.rank(a.c, a.p);
  assert.deepStrictEqual(a.last('rushRank')[0][0], ['옛친구', 7, 0]);
  assert.ok(a.last('rushRank')[0].some((row) => row[0] === 'a' && row[2] === 1), '용병 표시가 없음');
  // 파티장이 야영지에 없으면 누구나
  const v = world(), c = v.join('c'), d = v.join('d');
  v.parties.push(['d', 'c']);
  v.rush.go(c.c, c.p);
  assert.ok(v.rush.start(c.c, c.p), '파티장이 없는데 출발을 못 함');
  // 혼자면 왕은 없다
  v.rush.out(c.c, c.p);
  assert.strictEqual(c.last('rushEnd')[3], undefined);
}
{
  // 입장 묻기: 파티장이 들어가면 포탈 곁의 파티원에게 묻고, 답하면 같은 야영지로
  const w = world(), a = w.join('a'), b = w.join('b'), far = w.join('far', 12, { x: 80, z: 80 }), x = w.join('x');
  w.parties.push(['a', 'b', 'far']);
  w.rush.go(a.c, a.p);
  assert.deepStrictEqual(b.last('rushAsk'), ['a', 'a']);
  assert.strictEqual(far.last('rushAsk'), undefined, '멀리 있는 파티원에게 물음');
  assert.strictEqual(x.last('rushAsk'), undefined, '파티가 아닌 학생에게 물음');
  assert.strictEqual(w.rush.join(x.c, x.p, 'a'), false, '파티가 아닌데 따라 들어감');
  assert.strictEqual(w.rush.join(far.c, far.p, 'a'), false, '멀리서 따라 들어감');
  assert.ok(w.rush.join(b.c, b.p, 'a') && b.slot() === a.slot(), '같은 야영지로 못 감');
  // 출발한 뒤 · 시간이 지난 뒤에는 안 된다
  const v = world(), c = v.join('c'), d = v.join('d'), e = v.join('e');
  v.parties.push(['c', 'd', 'e']);
  v.rush.go(c.c, c.p);
  v.rush.start(c.c, c.p);
  assert.strictEqual(v.rush.join(d.c, d.p, 'c'), false, '출발한 판에 들어감');
  assert.match(d.last('dgMsg'), /벌써 출발/);
  const u = world(), g = u.join('g'), h = u.join('h');
  u.parties.push(['g', 'h']);
  u.rush.go(g.c, g.p);
  wait(40);
  assert.strictEqual(u.rush.join(h.c, h.p, 'g'), false, '시간이 지났는데 들어감');
  // 파티원이 혼자 들어갈 때는 묻지 않는다
  const t = world(), i = t.join('i'), j = t.join('j');
  t.parties.push(['i', 'j']);
  t.rush.go(j.c, j.p);
  assert.strictEqual(i.last('rushAsk'), undefined);
}
{
  // 접속이 끊김: 끝내 안 돌아오면 깬 데까지 받는다 · 돌아오면 판 상태를 다시 받는다
  const w = world(), a = w.join('a');
  w.rush.go(a.c, a.p); w.rush.start(a.c, a.p);
  const R = rushRound(1, 12, 1);
  for (let j = 0; j < R.count; j++) { w.tick(); w.rush.kill(rushMobId(0, 1, j), 'a'); }
  a.c.got.length = 0;
  w.rush.back(a.c, a.p);
  assert.deepStrictEqual(a.last('rush').slice(0, 2), [1, RUSH_PHASE.rest], '돌아온 화면에 판 상태를 안 보냄');
  const g = w.rush.gone('a');
  assert.strictEqual(g[0], rushPay(0, 1, 12).coin);
  assert.strictEqual(a.p.c, g[0]);
  assert.strictEqual(a.p.st.get('rushBest'), 1);
  assert.strictEqual(w.rush.gone('nobody'), null);
  const v = world(), b = v.join('b');
  assert.strictEqual(v.rush.gone('b'), null, '야영지 밖인데 보상을 줌');
}
Date.now = realNow;
console.log('rush(server) ok');
