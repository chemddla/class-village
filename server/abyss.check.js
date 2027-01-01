// 지하 던전 서버 점검: node server/abyss.check.js — 혼자 들어가 직업을 고르고 방을 비우며 내려가 보상을 받는다 · 카드 · 끝내기 · 파티 · 순위표
import assert from 'node:assert/strict';
const { setupAbyss, abyssWeekNo } = await import('./abyss.js');
const { ABYSS, ABYSS_SLOTS, ABYSS_AT, ABYSS_NOW, ABYSS_CROWD, abyssSlot, abyssMobId, abyssBossFloor, abyssNeed, abyssFloor, abyssReward, abyssCards, abyssRand } = await import('../shared/abyss.js');
const FLOORS = 6; // 한 판 점검에서 지나는 층 (둘째 구역 첫 층까지)
const { abyssState, abyssJob2s, abyssSkills } = await import('../shared/abyss-hero.js');
const { RIDDLES, RIDDLE_ORDERS } = await import('../shared/riddles.js');
const { RUSH_PORTAL } = await import('../shared/rush.js');
const { dgReach } = await import('../shared/dungeon.js');
const { toCm, fromCm, xpAt, isBlocked, inField } = await import('../shared/world.js');

function world(lv = 12, party = []) {
  const ticks = [], sent = [], players = new Map(), clients = [], who = new Map();
  for (const sid of 'abc') {
    players.set(sid, { name: sid, x: toCm(RUSH_PORTAL.x), z: toCm(RUSH_PORTAL.z), xp: xpAt(lv), job: 'mage', sk: 'strike', c: 0, st: new Map(), bag: new Map(), bl: 0 });
    who.set(sid, { id: 'n:' + sid });
    clients.push({ sessionId: sid, send: (t, m) => sent.push([sid, t, m]) });
  }
  const room = {
    state: { players, freeLook: false }, clients, who, last: new Map(), dungeon: { useAt() {} }, clock: { setInterval: (f) => ticks.push(f) },
    party: { members: (sid) => (party.includes(sid) ? party.filter((o) => o !== sid) : []), leader: (sid) => (party.includes(sid) ? party[0] : null) },
  };
  const abyss = setupAbyss(room, { saves: () => [{ id: 'old', name: '옛친구', st: { abyssBest: 7, abyssAt: 5 } }, { id: 'none', name: '안함', st: {} }] });
  const c = (sid) => clients.find((x) => x.sessionId === sid);
  return {
    room, abyss, players, c, p: (sid) => players.get(sid),
    last: (sid, t) => sent.filter((m) => m[0] === sid && m[1] === t).at(-1)?.[2],
    did: (sid, t) => sent.filter((m) => m[0] === sid && m[1] === t).length,
    tick: () => ticks.forEach((f) => f()),
    at: (sid) => { const p = players.get(sid); return [fromCm(p.x), fromCm(p.z)]; },
  };
}

// 레벨이 모자라면 못 들어감 · 포탈에서 멀면 못 들어감
{
  const w = world(9);
  assert.equal(w.abyss.go(w.c('a'), w.p('a')), false);
  assert.match(w.last('a', 'dgMsg'), /Lv 10/);
  const v = world();
  v.p('a').x += toCm(30);
  assert.equal(v.abyss.go(v.c('a'), v.p('a')), false);
}

// 한 판: 들어가기 → 직업 → 출발 → 방마다 비우기 → 계단 → … → 열어 둔 층 끝
// 씨앗은 열어 둔 층 안에 진짜 상자 · 가짜 상자 · 신비한 방 세 가지가 다 나오는 것으로 고른다
const SEED = (() => {
  for (let s = 1; s < 5000; s++) {
    const Ds = Array.from({ length: FLOORS }, (_, i) => abyssFloor(s, i + 1, 1));
    const chests = Ds.flatMap((D) => D.zones.filter((z) => z.chest)), boons = new Set(Ds.flatMap((D) => D.zones.flatMap((z) => (z.boon ? [z.boon] : z.chest && !z.chest.fake ? [z.chest.boon] : []))));
    if (chests.some((z) => z.chest.fake) && chests.some((z) => !z.chest.fake) && boons.size === 3) return s;
  }
  throw new Error('맞는 씨앗이 없다');
})();
{
  const w = world(), a = w.c('a'), p = w.p('a');
  const before = { ...p };
  assert.ok(w.abyss.go(a, p, { seed: SEED }));
  const k = abyssSlot(...w.at('a'));
  assert.ok(k >= 0 && inField(...w.at('a')), '지하 던전 칸에 섰다 (들판으로 친다)');
  const r = w.abyss.runOf(k);
  w.room.dungeon.useAt(...w.at('a'));
  assert.ok(!isBlocked(...w.at('a')), '내려선 자리는 걸을 수 있다');
  assert.equal(ABYSS_NOW[k].D, r.D);
  // 출발 전: 직업을 골라야 출발 · 문은 닫혀 있다 · 몬스터를 잡을 수 없다
  assert.equal(w.abyss.start(a, p), false, '직업을 안 골랐다');
  assert.equal(w.abyss.job(a, p, 'nope'), false);
  assert.ok(w.abyss.job(a, p, 'warrior'));
  assert.deepEqual(w.last('a', 'abMe'), ['warrior', [], 0]);
  assert.equal(r.open, 0);
  assert.equal(w.abyss.kill(abyssMobId(k, 1, 0), 'a'), false);
  assert.ok(w.abyss.start(a, p));
  assert.equal(w.abyss.job(a, p, 'mage'), false, '출발한 뒤에는 못 바꾼다');
  assert.ok(r.open !== 0, '들머리 문이 열렸다');
  let picks = 0;
  const seen = { boon: new Set(), chest: 0, fake: 0, quizOk: 0, quizNo: 0, types: new Set() };
  const goTo = (zn) => { p.x = toCm(ABYSS_SLOTS[k] + zn.dx); p.z = toCm(ABYSS_AT.z + zn.dz); };
  // 쌓인 카드는 바로 고른다 (번호가 틀리면 안 받는다)
  const pickAll = () => {
    for (let q = w.last('a', 'abCards'); r.heroes.get('a').queue.length; q = w.last('a', 'abCards')) {
      assert.ok(q[1].length >= 1 && q[1].length <= 3);
      assert.ok(q[1].every((c) => ['stat', 'skill', 'up', 'job2', 'relic'].includes(c.t)), '아는 종류의 카드만 나온다');
      assert.equal(new Set(q[1].map((c) => c.t + c.id)).size, q[1].length, '같은 카드가 두 장 나오지 않는다');
      const st = abyssState('warrior', r.heroes.get('a').picks);
      for (const c of q[1]) { if (c.t === 'skill') assert.ok(!st.sk.includes(c.id), '이미 배운 스킬은 안 나온다'); if (c.t === 'up') assert.ok(st.sk.includes(c.id), '강화는 배운 스킬만'); seen.types.add(c.t); }
      assert.equal(w.abyss.pick(a, p, q[0] + 1, 0), false);
      assert.ok(w.abyss.pick(a, p, q[0], picks % q[1].length));
      picks++;
    }
  };
  for (let depth = 1; depth <= FLOORS; depth++) {
    assert.equal(r.depth, depth);
    const D = r.D;
    assert.equal(w.last('a', 'ab')[2], depth);
    // 남의 처치 · 다른 층 이름 · 닫힌 방의 몬스터는 안 받는다
    const far = D.mobs.findIndex((m, i) => !r.dead.has(i) && !dgReach(D, r.open).has(m.zone));
    if (far >= 0) assert.equal(w.abyss.kill(abyssMobId(k, depth, far), 'a'), false, '닫힌 방');
    assert.equal(w.abyss.kill(abyssMobId(k, depth + 1, 0), 'a'), false, '다른 층');
    assert.equal(w.abyss.kill(abyssMobId(k, depth, D.mobs.findIndex((m) => !m.more && !m.fake)), 'b'), false, '그 판 학생이 아니다');
    // 계단: 보스 층은 보스를 잡기 전에는 안 열린다
    const zn = D.zones[D.stairs];
    const stand = () => goTo(zn);
    if (abyssBossFloor(depth)) { const was = [p.x, p.z]; stand(); w.tick(); assert.equal(r.depth, depth, '보스가 살아 있으면 못 내려간다'); [p.x, p.z] = was; }
    // 열린 곳부터 차례로: 수수께끼 · 몬스터 · 신비한 방 · 상자
    for (let guard = 0; guard < 80; guard++) {
      const reach = dgReach(D, r.open);
      if (r.quiz.state === 0 && reach.has(D.riddle)) {
        const inRoom = D.zoneMobs[D.riddle].find((i) => !r.dead.has(i));
        assert.equal(w.abyss.kill(abyssMobId(k, depth, inRoom), 'a'), false, '수수께끼 전에는 그 방 몬스터를 못 잡는다');
        assert.equal(w.abyss.answer(a, p, 0), false, '묻기 전에는 답을 안 받는다');
        goTo(D.zones[D.riddle]); w.tick();
        assert.equal(r.quiz.state, 1);
        assert.ok(w.did('a', 'abQuiz') > 0 && w.last('a', 'ab')[10] === 1);
        const right = RIDDLE_ORDERS[D.quiz.order].indexOf(RIDDLES[D.quiz.no].ok), ok = depth % 2 === 1, lv = r.lv, pts = r.pts;
        assert.equal(w.abyss.answer(a, p, 5), false);
        assert.ok(w.abyss.answer(a, p, ok ? right : (right + 1) % 3));
        assert.equal(w.abyss.answer(a, p, right), false, '답은 한 번만');
        w.tick();
        assert.equal(r.quiz.state, 2);
        assert.deepEqual(w.last('a', 'abQuizEnd'), [ok ? 1 : 0, 1]);
        const more = D.mobs.flatMap((m, i) => (m.more ? [i] : []));
        if (ok) { assert.ok(r.lv === lv + 1 && Math.abs(r.pts - pts) < 1e-6, '맞히면 레벨업 한 번 몫'); assert.ok(more.every((i) => r.dead.has(i))); seen.quizOk++; }
        else { assert.ok(more.length && more.every((i) => !r.dead.has(i)), '틀리면 몬스터가 더 나온다'); seen.quizNo++; }
        pickAll();
        continue;
      }
      const i = D.mobs.findIndex((m, j) => !r.dead.has(j) && reach.has(m.zone));
      if (i >= 0) {
        const lv = r.lv, pts = r.pts;
        assert.ok(w.abyss.kill(abyssMobId(k, depth, i), 'a'));
        assert.equal(w.abyss.kill(abyssMobId(k, depth, i), 'a'), false, '한 마리에 한 번');
        if (D.mobs[i].fake) assert.ok(Math.abs((r.lv - lv) * abyssNeed(depth) + r.pts - pts - abyssNeed(depth) / 2) < 1e-6, '가짜 상자 정예는 레벨업 점수의 절반');
        pickAll();
        continue;
      }
      const g = D.zones.findIndex((z, j) => (z.boon || z.chest) && !r.used.has(j) && reach.has(j));
      if (g < 0) break;
      const z = D.zones[g], lv = r.lv, cards = r.heroes.get('a').picks.length, opened = r.open;
      goTo(z); w.tick();
      assert.ok(r.used.has(g) && w.last('a', 'ab')[11].includes(g));
      const got = w.last('a', 'abBoon');
      assert.equal(got[1], g);
      if (z.chest?.fake) { assert.equal(got[0], 'fake'); assert.ok(!r.dead.has(D.mobs.findIndex((m) => m.fake)), '가짜 상자가 정예로 변했다'); assert.equal(r.open, opened, '열린 문은 그대로'); seen.fake++; }
      else {
        const kind = z.boon ?? z.chest.boon;
        assert.equal(got[0], kind);
        if (kind === 'heal') assert.deepEqual(w.last('a', 'abHeal'), [ABYSS.boonHeal, 'spring']);
        if (kind === 'stat') assert.equal(r.heroes.get('a').picks.length, cards + 1);
        if (kind === 'levelup') assert.equal(r.lv, lv + 1);
        seen.boon.add(kind);
      }
      if (z.chest) seen.chest++;
      const n = w.did('a', 'abBoon');
      w.tick();
      assert.equal(w.did('a', 'abBoon'), n, '한 방에서 한 번만');
      pickAll();
    }
    assert.equal(r.dead.size, D.mobs.length, '다 잡았다');
    assert.ok(dgReach(D, r.open).has(D.stairs), '계단 방까지 열렸다');
    stand();
    w.room.dungeon.useAt(...w.at('a'));
    assert.ok(!isBlocked(...w.at('a')), '계단 자리는 걸을 수 있다');
    w.tick();
  }
  // 끝이 없다: 그만하면 지난 층까지 보상을 받는다 (보스 층 상자 하나 · 기록 · 오늘 받은 층)
  assert.equal(r.depth, FLOORS + 1, '끝없이 내려간다');
  assert.equal(r.D.tier.key, 'root', '여섯째 층부터 둘째 구역');
  assert.ok(w.abyss.out(a, p));
  assert.equal(w.abyss.runOf(k), null, '혼자 그만두면 판이 끝난다');
  const end = w.last('a', 'abEnd'), gain = end[4], due = abyssReward(FLOORS);
  assert.deepEqual(end.slice(0, 2), [FLOORS, 'quit']);
  assert.ok(gain[0] >= due.money && gain[1] > 0, `돈 ${gain[0]} · 경험치 ${gain[1]}`);
  assert.ok(gain[2].length === 1 || gain[0] > due.money, '5층 보스 상자 (가방이 꽉 차면 돈)');
  assert.deepEqual(gain.slice(3), [FLOORS, 1, FLOORS], '최고 기록 · 새 기록 · 오늘 받은 층');
  assert.equal(p.c, gain[0]);
  assert.equal(p.xp, before.xp + gain[1]);
  assert.equal(p.st.get('abyssBest'), FLOORS);
  assert.deepEqual(w.room.who.get('a').ab.f, FLOORS);
  assert.ok(Math.hypot(w.at('a')[0] - RUSH_PORTAL.x, w.at('a')[1] - RUSH_PORTAL.z) < 4, '광장 포탈 앞으로');
  assert.ok(picks >= 4 && w.last('a', 'abMe')[1].length >= picks);
  assert.ok(seen.fake && seen.chest > seen.fake && seen.boon.size === 3 && seen.quizOk && seen.quizNo, JSON.stringify({ ...seen, boon: [...seen.boon] }));
  assert.ok(seen.types.has('stat') && seen.types.has('skill'), '능력치 · 스킬 카드가 나왔다');
  assert.ok(r.lv > ABYSS.lv + 4, `지하 레벨이 올랐다 (${r.lv})`);
  // 학생의 저장 항목은 그대로다
  for (const key of ['job', 'sk']) assert.equal(p[key], before[key], key);
  console.log(`abyss.check (서버, 한 판): ok — ${FLOORS}층까지 · 지하 Lv ${r.lv} · 카드 ${picks}장 · 상자 ${seen.chest}(가짜 ${seen.fake}) · 수수께끼 맞힘 ${seen.quizOk} 틀림 ${seen.quizNo}`);
}

// 카드: 지하 Lv 30 에 2차 전직 카드 → 그 뒤 스킬 카드에 2차 스킬이 섞인다 → 배울 것이 없으면 강화 · 두 배짜리 능력치
{
  const w = world(), a = w.c('a'), p = w.p('a');
  w.abyss.go(a, p); w.abyss.job(a, p, 'warrior'); w.abyss.start(a, p);
  const r = w.abyss.runOf(abyssSlot(...w.at('a'))), h = r.heroes.get('a');
  r.quiz.state = 2; // 수수께끼는 넘긴다
  const first = r.D.mobs.findIndex((m, i) => !r.dead.has(i) && dgReach(r.D, r.open).has(m.zone));
  const lvUp = () => { r.pts = abyssNeed(r.depth) - 0.001; r.dead.delete(first); return w.abyss.kill(abyssMobId(0, 1, first), 'a'); }; // 같은 몬스터를 되살려 가며 레벨만 올린다
  const take = (want) => { const q = w.last('a', 'abCards'); const i = Math.max(0, q[1].findIndex((c) => c.t === want)); assert.ok(w.abyss.pick(a, p, q[0], i)); return q[1]; };
  const kinds = [];
  for (let n = 0; n < 60 && r.lv < 56; n++) {
    assert.ok(lvUp(), `레벨업 ${r.lv}`);
    while (h.queue.length) { const q = w.last('a', 'abCards')[1]; kinds.push([r.lv, q.map((c) => c.t).join('')]); take(q.some((c) => c.t === 'job2') ? 'job2' : q.some((c) => c.t === 'skill') ? 'skill' : q.some((c) => c.t === 'up') ? 'up' : 'stat'); }
    if (r.lv === ABYSS.job2) {
      const st = abyssState('warrior', h.picks);
      assert.ok(abyssJob2s('warrior').includes(st.j2), '2차 갈래를 골랐다');
    }
  }
  const st = abyssState('warrior', h.picks);
  assert.deepEqual([...st.sk].sort(), [...abyssSkills('warrior', st.j2)].sort(), '그 직업과 갈래의 스킬을 모두 배웠다');
  assert.ok(kinds.some(([lv, t]) => lv === ABYSS.job2 && t.startsWith('job2')), '지하 Lv 30: 2차 전직 카드');
  assert.ok(kinds.some(([, t]) => t.includes('up')), '스킬 강화 카드가 나왔다');
  assert.ok(Object.values(st.ups).some((n) => n > 0) && Object.values(st.ups).every((n) => n <= ABYSS.up.max));
  console.log(`abyss.check (서버, 카드): ok — ${st.j2} · 스킬 ${st.sk.length}개 · 강화 ${Object.values(st.ups).reduce((x, y) => x + y, 0)}번`);
}

// 쓰러지면 끝 (지난 층까지) · 그만하기 · 칸이 비면 판이 사라짐
{
  const w = world(), a = w.c('a'), p = w.p('a');
  w.abyss.go(a, p);
  const k = abyssSlot(...w.at('a'));
  w.abyss.job(a, p, 'archer'); w.abyss.start(a, p);
  const to = w.abyss.revive(p, 'a');
  assert.ok(to && w.abyss.runOf(k) === null);
  assert.deepEqual(w.last('a', 'abEnd').slice(0, 2), [0, 'down']);
  assert.equal(abyssSlot(...w.at('a')), k, '옮기는 것은 revive 를 부른 쪽이 한다');
  assert.equal(w.abyss.revive(w.p('b'), 'b'), null, '지하가 아니면 null');
  p.x = toCm(RUSH_PORTAL.x); p.z = toCm(RUSH_PORTAL.z);
  w.abyss.go(a, p);
  assert.ok(w.abyss.out(a, p));
  assert.equal(w.last('a', 'abEnd')[1], 'quit');
  assert.ok(abyssSlot(...w.at('a')) < 0);
  w.abyss.go(a, p);
  const k2 = abyssSlot(...w.at('a'));
  p.x = toCm(0); p.z = toCm(0); // 접속이 끊긴 셈
  w.tick();
  assert.equal(w.abyss.runOf(k2), null);
  // 칸이 다 차면 못 들어감
  for (let i = 0; i < ABYSS_SLOTS.length; i++) { w.players.set(`s${i}`, { x: toCm(RUSH_PORTAL.x), z: toCm(RUSH_PORTAL.z), xp: xpAt(12) }); w.room.clients.push({ sessionId: `s${i}`, send() {} }); assert.ok(w.abyss.go(w.room.clients.at(-1), w.players.get(`s${i}`))); }
  p.x = toCm(RUSH_PORTAL.x); p.z = toCm(RUSH_PORTAL.z);
  assert.equal(w.abyss.go(a, p), false);
  assert.match(w.last('a', 'dgMsg'), /모두 쓰는 중/);
  console.log('abyss.check (서버, 끝내기): ok');
}

// 같은 날 다시: 이미 받은 층 몫은 없다 · 순위표
{
  const w = world(), a = w.c('a'), p = w.p('a');
  w.room.who.get('a').ab = { d: (await import('../shared/daily.js')).dailyDay(), f: 3 };
  p.st.set('abyssBest', 9);
  w.abyss.go(a, p); w.abyss.job(a, p, 'thief'); w.abyss.start(a, p);
  const k = abyssSlot(...w.at('a')), r = w.abyss.runOf(k);
  r.depth = 3; // 2층까지 지난 셈
  w.abyss.out(a, p);
  assert.deepEqual(w.last('a', 'abEnd')[4], [0, 0, [], 9, 0, 3], '오늘 3층까지 받았으면 2층 몫은 없다');
  p.x = toCm(RUSH_PORTAL.x); p.z = toCm(RUSH_PORTAL.z);
  w.abyss.go(a, p); w.abyss.job(a, p, 'thief'); w.abyss.start(a, p);
  w.abyss.runOf(abyssSlot(...w.at('a'))).depth = 5;
  w.abyss.out(a, p);
  assert.equal(w.last('a', 'abEnd')[4][0], abyssReward(4, 3).money, '4층 몫만');
  w.p('b').st.set('abyssBest', 12); w.p('b').st.set('abyssAt', 9);
  w.abyss.rank(a, p);
  assert.deepEqual(w.last('a', 'abRank'), [[['b', 12], ['a', 9], ['옛친구', 7]], 9, 4, [['a', 4]], 4, []], '전체 · 이번 주 · 지금 내려가는 판');
  // 주가 바뀌면 이번 주 기록은 0부터 · 지금 내려가는 판이 보인다
  p.st.set('abyssWk', abyssWeekNo() - 1);
  w.abyss.rank(a, p);
  assert.deepEqual(w.last('a', 'abRank').slice(3, 5), [[], 0], '지난주 기록은 이번 주 순위에 없다');
  p.x = toCm(RUSH_PORTAL.x); p.z = toCm(RUSH_PORTAL.z);
  w.abyss.go(a, p); w.abyss.job(a, p, 'thief'); w.abyss.start(a, p);
  w.abyss.runOf(abyssSlot(...w.at('a'))).depth = 3;
  w.abyss.rank(w.c('b'), w.p('b'));
  assert.deepEqual(w.last('b', 'abRank')[5], [['a', 3, ABYSS.lv]], '지금 내려가는 판');
  w.abyss.out(a, p);
  assert.equal(p.st.get('abyssWkBest'), 2, '새 주의 기록');
  console.log('abyss.check (서버, 하루 한도 · 순위표 · 주간): ok');
}

// 유물: 스킬 카드에 가끔 섞여 나온다 · 행운의 동전은 신비한 방을 두 번 받는다
{
  let relics = 0, draws = 0;
  for (let s = 1; s <= 400; s++) { const cs = abyssCards(abyssRand(s), 'skill', { pool: ['a1', 'a2', 'a3', 'a4'], ups: {}, relics: ['coin'] }); draws++; for (const c of cs) if (c.t === 'relic') { relics++; assert.notEqual(c.id, 'coin', '가진 유물은 다시 안 나온다'); } }
  assert.ok(relics > draws * ABYSS.relic * 0.5 && relics < draws * ABYSS.relic * 2, `유물이 나오는 비율 ${relics}/${draws}`);
  for (const coin of [false, true]) {
    const seen = new Set();
    for (let seed = 1; seed < 60 && seen.size < 3; seed++) {
      const w = world(), a = w.c('a'), p = w.p('a');
      w.abyss.go(a, p, { seed }); w.abyss.job(a, p, 'warrior'); w.abyss.start(a, p);
      const k = abyssSlot(...w.at('a')), r = w.abyss.runOf(k), g = r.D.zones.findIndex((z) => z.boon);
      if (g < 0 || seen.has(r.D.zones[g].boon)) continue;
      const kind = r.D.zones[g].boon, h = r.heroes.get('a');
      seen.add(kind);
      if (coin) h.picks.push({ t: 'relic', id: 'coin' });
      r.open = (1 << r.D.links.length) - 1; r.quiz.state = 2;
      const n0 = h.picks.length, lv0 = r.lv, n = coin ? 2 : 1;
      p.x = toCm(ABYSS_SLOTS[k] + r.D.zones[g].dx); p.z = toCm(ABYSS_AT.z + r.D.zones[g].dz);
      w.tick();
      if (kind === 'heal') assert.deepEqual(w.last('a', 'abHeal'), [Math.min(1, ABYSS.boonHeal * n), 'spring']);
      else if (kind === 'stat') assert.equal(h.picks.length, n0 + n);
      else assert.equal(r.lv, lv0 + n);
    }
    assert.equal(seen.size, 3, '신비한 방 세 종류를 모두 봄');
  }
  console.log(`abyss.check (서버, 유물): ok — 스킬 카드 ${draws}번에 유물 ${relics}장`);
}

// 파티: 친구의 굴로 들어감 · 출발은 파티장 · 사람 수 배수 · 쓰러졌다 일어나기 · 계단 세기 · 한 명만 그만두기 · 모두 쓰러지면 끝
{
  const w = world(12, ['a', 'b']), a = w.c('a'), b = w.c('b'), pa = w.p('a'), pb = w.p('b');
  assert.ok(w.abyss.go(a, pa, { seed: 77 }));
  const k = abyssSlot(...w.at('a')), r = w.abyss.runOf(k);
  assert.ok(w.abyss.go(b, pb));
  assert.equal(abyssSlot(...w.at('b')), k, '파티 친구의 굴로');
  assert.ok(w.abyss.go(w.c('c'), w.p('c')));
  assert.notEqual(abyssSlot(...w.at('c')), k, '파티가 아니면 다른 칸');
  w.abyss.job(a, pa, 'warrior');
  assert.equal(w.abyss.start(a, pa), false, '친구가 아직 안 골랐다');
  w.abyss.job(b, pb, 'healer');
  assert.deepEqual(w.last('a', 'ab')[13], [['a', 'a', 'warrior'], ['b', 'b', 'healer']], '서로 무엇을 골랐는지 보인다');
  assert.equal(w.abyss.start(b, pb), false, '출발은 파티장');
  const solo = r.D.mobs.length;
  assert.ok(w.abyss.start(a, pa));
  assert.equal(r.n, 2);
  assert.ok(r.D.n === 2 && r.D.mobs.length > solo, '사람 수만큼 몬스터가 는다');
  r.quiz.state = 2;
  const goTo = (p, zn) => { p.x = toCm(ABYSS_SLOTS[k] + zn.dx); p.z = toCm(ABYSS_AT.z + zn.dz); };
  const killRoom = (g) => { for (const i of r.D.zoneMobs[g]) if (!r.dead.has(i)) assert.ok(w.abyss.kill(abyssMobId(k, r.depth, i), 'a')); };
  const nextRoom = () => r.D.zones.findIndex((z, g) => dgReach(r.D, r.open).has(g) && r.D.zoneMobs[g].some((i) => !r.dead.has(i)));
  // b 가 쓰러짐 → a 가 방을 비우면 일어난다
  // 새로 고쳐 다시 붙으면 하던 판을 다시 받는다
  const abs = w.did('b', 'ab');
  assert.ok(w.abyss.hello(b, pb));
  assert.ok(w.did('b', 'ab') === abs + 1 && w.last('b', 'abMe')[0] === 'healer');
  assert.ok(w.abyss.down(b, pb));
  assert.deepEqual(w.last('a', 'ab')[12], ['b']);
  assert.ok(w.abyss.runOf(k), '한 명이 서 있으면 판은 이어진다');
  const ups = w.did('b', 'abUp');
  killRoom(nextRoom());
  assert.equal(w.did('b', 'abUp'), ups + 1, '방을 비우면 일어난다');
  assert.deepEqual(w.last('b', 'abUp'), [ABYSS.revive]);
  assert.deepEqual(w.last('a', 'ab')[12], []);
  // 다 비우고 계단: 한 명만 서면 기다렸다가, 둘 다 서면 바로
  for (let g = nextRoom(); g >= 0; g = nextRoom()) killRoom(g);
  const stairs = r.D.zones[r.D.stairs];
  goTo(pa, stairs); w.tick();
  assert.ok(r.depth === 1 && r.stairAt > 0, '한 명만 서면 센다');
  goTo(pb, stairs); w.tick();
  assert.equal(r.depth, 2, '둘 다 서면 바로');
  // 누운 친구는 세지 않는다 · 함께 내려가 일어난다
  r.quiz.state = 2;
  for (let g = nextRoom(); g >= 0; g = nextRoom()) killRoom(g);
  w.abyss.down(b, pb);
  goTo(pa, r.D.zones[r.D.stairs]); w.tick();
  assert.equal(r.depth, 3, '서 있는 모두가 서면 바로');
  assert.ok(r.down.size === 0 && abyssSlot(...w.at('b')) === k, '누운 친구도 함께 내려가 일어난다');
  // b 만 그만둠: 2층까지 받고 나감 · a 는 이어서
  assert.ok(w.abyss.out(b, pb));
  assert.deepEqual(w.last('b', 'abEnd').slice(0, 2), [2, 'quit']);
  assert.ok(w.last('b', 'abEnd')[4][0] === abyssReward(2).money && abyssSlot(...w.at('b')) < 0);
  assert.ok(w.abyss.runOf(k) === r && r.n === 2, '남은 친구는 이어서 (배수는 그대로)');
  assert.equal(w.did('a', 'abEnd'), 0);
  // a 가 쓰러짐: 서 있는 사람이 없으니 끝. 누운 채로 보상을 받고, 'revive' 가 광장으로 옮긴다
  assert.ok(w.abyss.down(a, pa));
  assert.equal(w.abyss.runOf(k), null);
  assert.deepEqual(w.last('a', 'abEnd').slice(0, 2), [2, 'down']);
  assert.equal(abyssSlot(...w.at('a')), k, '누운 자리 그대로');
  assert.ok(w.abyss.revive(pa, 'a'), '지하 칸에서 일어나면 광장으로 (경험치를 잃지 않는다)');
  // 접속이 끊겨 돌아오지 않으면 지난 층까지 보상을 받고 판에서 빠진다
  {
    const u = world(12, ['a', 'b']), ua = u.c('a'), ub = u.c('b');
    u.abyss.go(ua, u.p('a'), { seed: 5 }); u.abyss.go(ub, u.p('b'));
    u.abyss.job(ua, u.p('a'), 'warrior'); u.abyss.job(ub, u.p('b'), 'mage'); u.abyss.start(ua, u.p('a'));
    const uk = abyssSlot(...u.at('a')), ur = u.abyss.runOf(uk);
    ur.depth = 4;
    u.abyss.gone('b');
    assert.equal(u.p('b').c, abyssReward(3, 0).money, '끊겨도 3층 몫');
    assert.ok(u.abyss.runOf(uk) && !ur.heroes.has('b'), '남은 친구의 판은 이어진다');
    u.abyss.gone('a');
    assert.equal(u.abyss.runOf(uk), null);
  }
  // 서버가 꺼지면 하던 판은 지난 층까지 보상
  {
    const u = world(), ua = u.c('a');
    u.abyss.go(ua, u.p('a')); u.abyss.job(ua, u.p('a'), 'archer'); u.abyss.start(ua, u.p('a'));
    const uk = abyssSlot(...u.at('a'));
    u.abyss.runOf(uk).depth = 3;
    u.abyss.endAll();
    assert.ok(u.p('a').c === abyssReward(2, 0).money && u.abyss.runOf(uk) === null);
  }
  // 출발한 굴에는 못 들어간다
  const v = world(12, ['a', 'b']);
  v.abyss.go(v.c('a'), v.p('a')); v.abyss.job(v.c('a'), v.p('a'), 'mage'); v.abyss.start(v.c('a'), v.p('a'));
  assert.equal(v.abyss.go(v.c('b'), v.p('b')), false);
  assert.match(v.last('b', 'dgMsg'), /벌써 출발/);
  console.log(`abyss.check (서버, 파티): ok — 2명 몬스터 ${r.n}명 배수 ${ABYSS_CROWD.count[1]}`);
}
