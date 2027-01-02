// 고양이 용병 동료 검사: node server/mercteam.check.js
import assert from 'node:assert/strict';
import { MERCS, GROUNDS, mercPlaces, MERC_ALL, MERC_JOIN, TEAM, mercNo, mercOpen, teamGap, teamStay, teamMax, teamDmg, mercAt } from '../shared/mercs.js';
import { catDmg } from '../shared/cats.js';
import { BUILDINGS, buildLevel } from '../shared/ages.js';
import { TUT_STEPS, toCm, xpAt } from '../shared/world.js';
import { PARTY_XP, PARTY_LOOT, PARTY_MAX, PARTY_POS_EVERY } from '../shared/party.js';
import { setupMercTeam } from './mercteam.js';
import { setupParty } from './party.js';
import { setupRush } from './rush.js';
import { RUSH_PORTAL, rushSlot } from '../shared/rush.js';

// 레벨마다 하나씩 열린다 · 건물 안내 글에도 그 이름이 있다
assert.deepEqual(Object.keys(MERC_JOIN).sort(), MERC_ALL.map((m) => m.id).sort());
const opens = BUILDINGS.mercs.ages.flatMap((a) => a.opens);
assert.equal(opens.length, 10);
for (let lv = 1; lv <= 8; lv++) {
  const fresh = MERCS.filter((m, i) => mercOpen(i, lv) && !mercOpen(i, lv - 1));
  assert.equal(fresh.length, 1, `Lv${lv} 에 하나`);
  assert.ok(opens[lv - 1].includes(fresh[0].name), `Lv${lv} 안내: ${fresh[0].name}`);
}
for (let lv = 2; lv <= 10; lv++) assert.ok(teamGap(lv) <= teamGap(lv - 1) && teamStay(lv) >= teamStay(lv - 1) && teamMax(lv) >= teamMax(lv - 1));
assert.ok(teamStay(9) > teamStay(8) && teamMax(10) > teamMax(9));
for (const lv of [1, 5, 12, 40, 60]) assert.equal(teamDmg(lv), catDmg(lv), '용병은 학생과 같은 레벨로 싸운다 (넘지 않는다)');

// 명부에 적는 사냥터: 사막이 닫혀 있으면 부단장의 사막 자리는 빠진다
for (const m of MERCS) if (m.at) assert.ok(mercPlaces(m).length && mercPlaces(m).every((g) => GROUNDS[g].name), m.name);

// 방 흉내
// 시각을 정해 둔다: 용병은 시각마다 자리를 옮겨서(mercAt) 진짜 시계로 돌리면 들판에 용병이 하나뿐인 때에 실패했다
let clock = Date.parse('2027-01-02T10:10:00+09:00');
Date.now = () => clock;
const world = (lv, n = 2) => {
  const on = {}, ticks = [], sent = [], cast = [], players = new Map(), clients = [];
  const v = { built: lv > 5 ? { mercs: 1 } : {}, work: { mercs: { s: lv > 5 ? lv - 5 : lv, got: {} } } };
  assert.equal(buildLevel(v, 'mercs'), lv);
  for (let k = 0; k < n; k++) {
    const sid = 'abcdef'[k];
    players.set(sid, { name: sid, color: k, x: toCm(0), z: toCm(250), xp: xpAt(12), tut: TUT_STEPS });
    clients.push({ sessionId: sid, send: (t, m) => sent.push([sid, t, structuredClone(m ?? null)]) });
  }
  const room = { village: v, state: { players }, clients, monFight: new Map(), onMessage: (t, f) => { on[t] = f; }, broadcast: (t, m) => cast.push([t, structuredClone(m)]), clock: { setInterval: (f, ms) => ticks.push([f, ms]) } };
  room.party = setupParty(room);
  room.mercTeam = setupMercTeam(room);
  const by = (sid) => clients.find((c) => c.sessionId === sid);
  const step = (sec, hunters = []) => { for (let k = 0; k < sec; k++) { clock += 1000; for (const s of hunters) room.mercTeam.hunt(s, 'f1'); for (const [f, ms] of ticks) if (ms === 1000) f(); } };
  const gate = (sid) => { const p = players.get(sid); p.x = toCm(RUSH_PORTAL.x); p.z = toCm(RUSH_PORTAL.z); }; // 몬스터 러시 포탈 앞으로
  const pos = () => { for (const [f, ms] of ticks) if (ms === PARTY_POS_EVERY) f(); };
  const last = (sid, t) => sent.filter((m) => m[0] === sid && m[1] === t).at(-1)?.[2];
  const did = (sid, t) => sent.filter((m) => m[0] === sid && m[1] === t).length;
  return { room, on, sent, cast, players, by, step, gate, pos, last, did, say: (sid, t, m) => on[t](by(sid), m) };
};

// 사무소가 없으면 · 사냥하지 않으면 · 튜토리얼 전이면 · 마을에서는 묻지 않는다
{
  const w0 = world(0); w0.step(60, ['a']); assert.equal(w0.did('a', 'mercAsk'), 0, '사무소 없음');
  const w = world(3);
  w.step(60); assert.equal(w.did('a', 'mercAsk') + w.did('b', 'mercAsk'), 0, '사냥 안 함');
  w.players.get('a').tut = 0; w.step(30, ['a']); assert.equal(w.did('a', 'mercAsk'), 0, '튜토리얼 전');
  w.players.get('a').tut = TUT_STEPS; w.players.get('a').z = 0; w.step(30, ['a']); assert.equal(w.did('a', 'mercAsk'), 0, '마을');
  w.room.mercTeam.hunt('a', 'd1'); // 던전 몬스터는 사냥터가 아니다
}
// 들판에서 사냥하면 들판 용병이 묻는다 → 받아 주면 저절로 파티 · 보너스 · 함께 때리기 · 헤어지면 파티도 없어진다
{
  const w = world(2), { room } = w, a = w.players.get('a');
  w.step(20, ['a']);
  assert.equal(w.did('a', 'mercAsk'), 1);
  assert.equal(w.did('b', 'mercAsk'), 0, '사냥하지 않는 친구에게는 안 묻는다');
  const i = w.last('a', 'mercAsk');
  assert.ok(mercOpen(i, 2) && MERCS[i].at.field);
  assert.deepEqual(w.cast.at(-1)[1][0].slice(0, 2).concat(w.cast.at(-1)[1][0][3]), [i, 'a', 1]);
  w.say('b', 'mercAnswer', [i, true]); assert.equal(room.mercTeam.owner(i), null, '남이 대신 대답할 수 없다');
  assert.equal(room.party.bonus('a').xp, 1);
  w.say('a', 'mercAnswer', [i, true]);
  assert.equal(room.mercTeam.owner(i), 'a');
  assert.deepEqual(w.last('a', 'party').members.map((m) => m[0]), ['a']);
  assert.deepEqual(w.last('a', 'party').mercs, [[i, 'a', teamStay(2)]]);
  assert.deepEqual(room.party.bonus('a'), { xp: 1 + PARTY_XP, loot: 1 + PARTY_LOOT }, '파티 효과');
  assert.deepEqual([room.party.mates('a'), room.party.members('a')], [[], []], '힐·던전이 쓰는 친구 목록에는 없다');
  // 때리기: 그 학생이 때린 몬스터만 · 주인만 · 간격
  const hit = (sid, id = 'f1') => { clock += 2000; const n = w.cast.length; w.say(sid, 'mercAid', [i, id, a.x, a.z]); return w.cast.length - n; };
  assert.equal(hit('a'), 0, '학생이 안 때린 몬스터');
  room.monFight.set('f1', { at: 0, dealt: new Map([['a', 5]]) });
  room.monFight.set('d1', { at: 0, dealt: new Map([['a', 5]]) });
  assert.equal(hit('b'), 0, '남의 용병'); assert.equal(hit('a', 'd1'), 0, '던전 몬스터');
  assert.equal(hit('a'), 1);
  assert.deepEqual(w.cast.at(-1), ['monHit', [`merc:${i}:a`, 'f1', a.x, a.z, catDmg(12) * 10, 1]]);
  assert.equal(room.monFight.get('f1').dealt.size, 1, '학생 몫(기여도)은 그대로');
  w.say('a', 'mercAid', [i, 'f1', a.x, a.z]); assert.equal(w.cast.at(-1)[0], 'monHit'); assert.equal(w.cast.filter((c) => c[0] === 'monHit').length, 1, '너무 잦음');
  for (const bad of [null, [], [99, 'f1'], ['x', 'f1'], [i, 5], [i, 'zz']]) { clock += 2000; w.say('a', 'mercAid', bad); w.say('a', 'mercAnswer', bad); w.say('a', 'mercBye', bad); }
  assert.equal(w.cast.filter((c) => c[0] === 'monHit').length, 1);
  // 한 파티에 하나 (Lv10 전) · 마을에 잠깐 다녀와도 그대로
  w.step(100, ['a']); assert.equal(w.did('a', 'mercAsk'), 1, '용병은 하나만');
  a.z = 0; assert.equal(room.party.bonus('a').xp, 1, '마을에서는 덤 없음'); w.step(40); a.z = toCm(250); w.step(5); assert.equal(room.mercTeam.owner(i), 'a');
  a.z = 0; w.step(70); assert.equal(room.mercTeam.owner(i), null, '사냥터를 떠남');
  assert.deepEqual(w.last('a', 'mercEnd'), [i, 'away']);
  assert.equal(w.last('a', 'party'), null, '저절로 생긴 파티는 없어진다');
  a.z = toCm(250); w.step(60, ['a']); assert.equal(w.did('a', 'mercAsk'), 1, '막 헤어졌으면 조금 쉰다');
  const ask = (n) => { for (let k = 0; k < 200 && w.did('a', 'mercAsk') < n; k++) w.step(1, ['a']); assert.equal(w.did('a', 'mercAsk'), n); };
  ask(2);
  // 답이 없음 · 거절
  const j = w.last('a', 'mercAsk'); w.step(35, ['a']); w.say('a', 'mercAnswer', [j, true]); assert.equal(room.mercTeam.owner(j), null, '시간이 지난 대답');
  w.step(TEAM.late / 1000 - 40, ['a']); assert.equal(w.did('a', 'mercAsk'), 2, '답이 없으면 한동안');
  ask(3);
  w.say('a', 'mercAnswer', [w.last('a', 'mercAsk'), false]);
  w.step(TEAM.no / 1000 - 5, ['a']); assert.equal(w.did('a', 'mercAsk'), 3, '거절하면 한동안 묻지 않는다');
  ask(4);
  w.say('a', 'mercAnswer', [w.last('a', 'mercAsk'), true]); w.step(teamStay(2) / 1000 + 2, ['a']);
  assert.equal(w.last('a', 'mercEnd')[1], 'time');
}
// 친구와 한 파티: 곁의 친구를 따라온 용병도 센다 · 자리는 친구가 먼저 · 파티장이 돌려보냄 · 나가면 용병도
{
  const w = world(10, 5), { room } = w;
  const join = (sid) => { w.say('a', 'partyInvite', sid); w.say(sid, 'partyAnswer', ['a', true]); };
  w.say('a', 'partyCreate'); join('b');
  w.step(20, ['b']);
  const i = w.last('b', 'mercAsk'); w.say('b', 'mercAnswer', [i, true]);
  assert.equal(w.last('a', 'party').mercs.length, 1, '친구 화면에도');
  for (const s of ['a', 'b']) assert.equal(room.party.bonus(s).xp, 1 + PARTY_XP * 2);
  const asked = () => w.did('a', 'mercAsk') + w.did('b', 'mercAsk');
  while (asked() < 2) w.step(1, ['a']); // 둘째 용병은 두 친구 가운데 아무에게나 묻는다
  const other = w.did('a', 'mercAsk') ? 'a' : 'b', j = w.last(other, 'mercAsk');
  w.say(other, 'mercAnswer', [j, true]);
  assert.equal(w.last('a', 'party').mercs.length, 2, 'Lv10: 둘까지');
  w.step(60, ['a', 'b']); assert.equal(asked(), 2, '꽉 찬 파티에는 안 묻는다');
  join('c');
  const pt = w.last('a', 'party');
  assert.ok(pt.members.length === 3 && pt.mercs.length === 1 && pt.members.length + pt.mercs.length === PARTY_MAX, '친구가 오면 용병이 자리를 비켜 준다');
  assert.deepEqual(w.last(other, 'mercEnd'), [j, 'seat']);
  w.say('c', 'mercBye', i); assert.equal(room.mercTeam.owner(i), 'b', '아무나 돌려보낼 수 없다');
  w.say('a', 'mercBye', i); assert.equal(room.mercTeam.owner(i), null, '파티장은 돌려보낼 수 있다');
  assert.equal(w.last('a', 'party').members.length, 3, '친구들 파티는 그대로');
}
// 파티원 체력바: 체력 %와 보호막 %가 함께 간다 · 숫자만 오면(옛 화면) 보호막 없음 · 엉뚱한 값은 막는다
{
  const w = world(0), bar = () => { const n = w.did('a', 'partyPos'); w.pos(); assert.equal(w.did('a', 'partyPos'), n + 1); return w.last('a', 'partyPos')[0].slice(3); };
  w.say('a', 'partyCreate'); w.say('a', 'partyInvite', 'b'); w.say('b', 'partyAnswer', ['a', true]);
  assert.deepEqual(bar(), [100, 0]);
  for (const [msg, want] of [[[80, 20], [80, 20]], [50, [50, 0]], [[100, 1e9], [100, 999]], [[-5, -5], [0, 0]], [['x', 30], [0, 0]], [[70, 'x'], [70, 0]]]) { w.say('b', 'partyHp', msg); assert.deepEqual(bar(), want); }
}
const asked = (w) => { for (let k = 0; k < 400 && !w.did('a', 'mercAsk'); k++) w.step(1, ['a']); assert.equal(w.did('a', 'mercAsk'), 1); }; // 콩이가 사무소에 들른 사이면 돌아올 때까지
for (const how of ['partyLeave', 'partyDisband', 'gone']) {
  const w = world(1);
  asked(w);
  const i = w.last('a', 'mercAsk'); w.say('a', 'mercAnswer', [i, true]);
  if (how === 'gone') { w.players.delete('a'); w.room.mercTeam.gone('a'); w.room.party.gone('a'); } else w.say('a', how);
  assert.equal(w.room.mercTeam.owner(i), null, how);
  assert.deepEqual(w.room.mercTeam.list(), []);
}
// 친구를 부른 뒤에는 용병이 떠나도 파티가 남는다
{
  const w = world(1);
  asked(w); const i = w.last('a', 'mercAsk'); w.say('a', 'mercAnswer', [i, true]);
  w.say('a', 'partyInvite', 'b'); w.say('a', 'mercBye', i);
  w.say('b', 'partyAnswer', ['a', true]);
  assert.equal(w.last('b', 'party').members.length, 2);
}
// 용병과 단둘인 학생도 친구의 초대를 받는다 (용병을 데리고 옮긴다) · 다른 파티에 가입 신청도 · 용병 수가 넘치면 데려온 용병이 비켜 준다
{
  const w = world(1, 3);
  asked(w); const i = w.last('a', 'mercAsk');
  w.say('b', 'partyCreate'); w.say('b', 'partyInvite', 'a'); // 초대를 받아 둔 채 용병을 먼저 받아 준다
  w.say('a', 'mercAnswer', [i, true]);
  assert.equal(w.last('a', 'party').auto, true);
  w.say('c', 'partyList'); assert.deepEqual(w.last('c', 'partyList').map((e) => e[1]), ['b'], '용병과 단둘인 파티는 목록에 없다');
  w.say('a', 'partyAnswer', ['b', true]);
  const pt = w.last('b', 'party');
  assert.deepEqual([pt.leader, pt.members.map((m) => m[0]), pt.mercs[0].slice(0, 2), pt.auto], ['b', ['b', 'a'], [i, 'a'], false]);
  assert.deepEqual(w.last('a', 'party').members, pt.members);
  assert.equal(w.room.mercTeam.owner(i), 'a', '용병은 계속 함께');
  w.say('c', 'partyList'); assert.equal(w.last('c', 'partyList').length, 1, '옛 파티는 없어졌다');
  w.say('a', 'mercBye', i); assert.equal(w.last('b', 'party').members.length, 2, '용병이 떠나도 친구 파티는 남는다');
}
{
  const w = world(4, 3), { room } = w, get = (sid) => { for (let k = 0; k < 400 && !w.did(sid, 'mercAsk'); k++) w.step(1, [sid]); const i = w.last(sid, 'mercAsk'); w.say(sid, 'mercAnswer', [i, true]); assert.equal(room.mercTeam.owner(i), sid); return i; };
  const i = get('a'), j = get('b');
  w.say('a', 'partyInvite', 'b'); w.say('b', 'partyAnswer', ['a', true]);
  assert.deepEqual([w.last('a', 'party').members.length, w.last('a', 'party').mercs.map((m) => m[0])], [2, [i]], '한 파티에 용병 하나');
  assert.deepEqual(w.last('b', 'mercEnd'), [j, 'seat']);
  w.say('c', 'partyInvite', 'b'); assert.equal(w.did('b', 'partyAsk'), 1, '친구와 함께인 파티면 다른 초대는 안 간다');
}
{
  const w = world(1, 2);
  asked(w); w.say('a', 'mercAnswer', [w.last('a', 'mercAsk'), true]);
  w.say('b', 'partyCreate'); w.say('a', 'partyJoin', 'b'); w.say('b', 'partyReqAnswer', ['a', true]);
  assert.deepEqual([w.last('b', 'party').members.length, w.last('b', 'party').mercs.length], [2, 1], '가입 신청');
}
// 단장은 어느 사냥터에나 · 용병은 지금 있는 사냥터에서만 (제 사냥터이거나 파견 간 곳)
{
  const seen = new Set();
  for (let k = 0; k < 40; k++) {
    clock += 60000 * 7;
    const w = world(8), [x, z] = MERCS[mercNo('forest1')].at.forest;
    w.players.get('a').x = toCm(x); w.players.get('a').z = toCm(z);
    w.step(20, ['a']);
    const i = w.last('a', 'mercAsk');
    if (i !== undefined) { seen.add(MERCS[i].id); assert.ok(!MERCS[i].at || [0, 5000, 10000, 15000, 20000].some((ago) => mercAt(i, clock - ago).g === 'forest'), MERCS[i].id); }
  }
  assert.ok(seen.has('captain') && seen.has('forest1') && seen.has('forest2'), [...seen].join());
}
// 파티 보너스는 열린 사냥터 어디서나 붙는다 (사막처럼 나중에 열린 곳도)
for (const g of Object.keys(GROUNDS)) {
  const w = world(3, 1), p = w.players.get('a'), [x, z] = g === 'field' ? [0, 250] : MERCS.find((m) => m.at?.[g]).at[g];
  assert.ok(GROUNDS[g].in(x, z), g);
  p.x = toCm(x); p.z = toCm(z);
  assert.ok(w.room.party.mercIn('a', 0, 1));
  assert.deepEqual(w.room.party.bonus('a'), { xp: 1 + PARTY_XP, loot: 1 + PARTY_LOOT }, `${GROUNDS[g].name} 파티 보너스`);
}
// 몬스터 러시에 함께 온 용병도 파티원이다: 출발하면 파티 · 판이 끝나거나 나가면 저절로 헤어진다
{
  const rushWorld = (lv, n) => {
    const w = world(lv, n), { room, players } = w;
    room.rush = setupRush(room, { office: () => lv });
    for (const sid of players.keys()) w.gate(sid);
    return w;
  };
  const enter = (w, ...sids) => { for (const s of sids) { w.gate(s); assert.ok(w.room.rush.go(w.by(s), w.players.get(s)), `${s} 입장`); } };
  const go = (w, s, merc = true) => { if (merc) assert.ok(w.room.rush.setMerc(w.by(s), w.players.get(s), true)); assert.ok(w.room.rush.start(w.by(s), w.players.get(s))); return w.room.rush.mercOf(s)?.[1] ?? -1; };
  const pair = (w, ...sids) => { w.say(sids[0], 'partyCreate'); for (const s of sids.slice(1)) { w.say(sids[0], 'partyInvite', s); w.say(s, 'partyAnswer', [sids[0], true]); } };

  // 혼자: 용병과 둘이 파티 → 그만둘 수 없고 → 나가면 파티도 끝
  const w = rushWorld(3, 2);
  enter(w, 'a');
  assert.equal(w.last('a', 'party'), undefined, '출발 전에는 파티가 아니다');
  const i = go(w, 'a');
  assert.ok(i >= 0);
  assert.deepEqual([w.last('a', 'party').camp, w.last('a', 'party').members.length, w.last('a', 'party').auto], [[i], 1, true], '용병과 둘이 파티');
  w.say('a', 'partyLeave'); w.say('a', 'partyDisband'); w.pos();
  assert.deepEqual(w.last('a', 'party').camp, [i], '러시 동안은 용병과의 파티가 이어진다');
  assert.ok(w.room.rush.out(w.by('a'), w.players.get('a'))); w.pos();
  assert.equal(w.last('a', 'party'), null, '나가면 파티도 끝');
  assert.equal(w.room.rush.mercSids().length, 0);
  // 용병 없이 출발하면 파티가 생기지 않는다
  enter(w, 'b'); assert.equal(go(w, 'b', false), -1); w.pos();
  assert.equal(w.last('b', 'party'), undefined, '용병이 없으면 그대로');

  // 친구 둘: 있던 파티에 용병이 들어오고, 시간이 다 되어 끝나면 친구끼리의 파티는 남는다
  const v = rushWorld(5, 4);
  pair(v, 'a', 'b'); enter(v, 'a', 'b');
  const j = go(v, 'a');
  for (const s of ['a', 'b']) assert.deepEqual([v.last(s, 'party').camp, v.last(s, 'party').members.length], [[j], 2], s);
  // 자리: 친구 둘 + 용병 하나 → 한 명만 더 들어올 수 있다
  v.say('c', 'partyJoin', 'a'); v.say('a', 'partyReqAnswer', ['c', true]);
  assert.equal(v.last('a', 'party').members.length, 3);
  v.say('d', 'partyJoin', 'a');
  assert.match(v.last('d', 'partyMsg'), /용병까지/, '용병이 쓰는 자리에는 못 들어온다');
  // 러시 중에 파티를 나가도 용병과는 파티다
  v.say('b', 'partyLeave'); v.pos();
  assert.deepEqual([v.last('b', 'party').camp, v.last('b', 'party').members.length], [[j], 1]);
  assert.deepEqual(v.last('a', 'party').camp, [j]);
  clock += 3600e3; v.pos(); v.pos();
  assert.equal(v.room.rush.runOf(0), null, '시간이 다 됨');
  assert.deepEqual([v.last('a', 'party').camp, v.last('a', 'party').members.length], [[], 2], '친구끼리의 파티는 남는다');
  assert.equal(v.last('b', 'party'), null);

  // 네 명 파티는 자리가 없다 (한 명이 밖에 있어도)
  const f4 = rushWorld(5, 4);
  pair(f4, 'a', 'b', 'c', 'd'); enter(f4, 'a', 'b', 'c');
  assert.equal(f4.room.rush.setMerc(f4.by('a'), f4.players.get('a'), true), false);
  assert.match(f4.last('a', 'dgMsg'), /파티 한 자리/);

  // 사냥터에서 함께 싸우던 용병은 그대로 러시에 함께 온다 (파티에 같은 용병이 둘이 되지 않는다)
  const h = rushWorld(1, 1);
  h.players.get('a').x = toCm(0); h.players.get('a').z = toCm(250);
  for (let t = 0; t < 120 && !h.did('a', 'mercAsk'); t++) h.step(1, ['a']);
  const own = h.last('a', 'mercAsk');
  h.say('a', 'mercAnswer', [own, true]);
  assert.equal(h.last('a', 'party').mercs[0][0], own);
  enter(h, 'a');
  assert.equal(go(h, 'a'), own, '함께 싸우던 용병이 온다');
  assert.deepEqual([h.last('a', 'party').mercs, h.last('a', 'party').camp], [[], [own]]);
  assert.deepEqual(h.last('a', 'mercEnd'), [own, 'join']);
  assert.equal(h.room.mercTeam.owner(own), null);
  assert.equal(rushSlot(h.players.get('a').x / 100, h.players.get('a').z / 100), 0);
}

console.log('mercteam ok');
