// 힐러 검사: node server/healer.check.js
import assert from 'node:assert/strict';
import { ANIM, AURA_OFF, SKILLS, TOOLS, FIELD, toCm, xpAt, killXp, shareXp, shareBonus, statsOf, abilitiesOf, WEAPON_MULT, passiveId, canWield, knowsSkill, PASSIVE_QUESTS, STONE_UP, WOODS } from '../shared/world.js';
import { RECIPES, cannotMake } from '../shared/shop.js';
import { rollLoot, LOOT, LOOT_CHANCE } from '../shared/loot.js';
import { MATS } from '../shared/ages.js';
import { partyBonus } from '../shared/party.js';
import { crossAtk, healAmount, blessAmount, songAdd } from '../shared/healer.js';
import { setupHealer } from './healer.js';
import { questKill, questHeal } from './shop.js';

// ── 양: 십자가 공격력에 비례 ──
const at20 = crossAtk(20);
assert.ok(Math.abs(at20 - abilitiesOf(statsOf(20, 'healer'), 20, 'healer').attack.int * WEAPON_MULT.woodCross) < 1e-9);
assert.equal(healAmount(at20), Math.round(at20 * 2.5));
assert.ok(crossAtk(20, { en: { woodCross: 5 } }) > at20, '강화하면 더 많이');
// 곰발톱 십자가: 다른 곰 무기와 같은 조건·힘, 힐·축복도 세진다
{
  const r = RECIPES.find((x) => x.id === 'stoneCross'), sword = RECIPES.find((x) => x.id === 'stoneSword');
  const me = { bag: new Map(Object.keys(r.cost).map((m) => [[...WOODS.map((w) => w.id), ...LOOT.map((l) => l.id)].find((id) => MATS[m].has(id)), r.cost[m]])), own: ['woodCross'], lv: 20, job: 'healer', smith: 3, shop: 1, money: 9999 };
  assert.deepEqual([r.lv, r.price, STONE_UP.woodCross.atk, STONE_UP.woodCross.lv, STONE_UP.woodCross.dura], [sword.lv, sword.price, STONE_UP.woodSword.atk, STONE_UP.woodSword.lv, STONE_UP.woodSword.dura]);
  assert.ok(cannotMake(r, { ...me, job: 'mage' }).includes('힐러'), '힐러만');
  assert.ok(cannotMake(r, { ...me, lv: 19 }).includes('20'), 'Lv 20부터');
  assert.ok(cannotMake(r, { ...me, up: ['woodCross'] }), '이미 있으면 못 만든다');
  const bear = crossAtk(20, { up: ['woodCross'] });
  assert.ok(healAmount(bear) > healAmount(at20) && blessAmount(bear).hp > blessAmount(at20).hp);
  console.log('곰발톱 십자가 Lv20 힐', healAmount(at20), '→', healAmount(bear), '축복', blessAmount(at20), '→', blessAmount(bear));
  assert.equal(cannotMake(r, me), '', '재료가 있으면 만든다');
}
const b20 = blessAmount(at20), b40 = blessAmount(crossAtk(40));
assert.ok(b20.hp > 0 && b20.atk > 0 && b20.def > 0 && b40.hp > b20.hp && b40.atk > b20.atk && b40.def > b20.def);
for (const k of [`${SKILLS.heal.range}m`]) assert.ok(SKILLS.heal.desc.includes(k));
for (const k of [`${SKILLS.bless.range}m`, `${SKILLS.bless.dur}초`]) assert.ok(SKILLS.bless.desc.includes(k));
assert.deepEqual([SKILLS.heal.lv, SKILLS.welcome.lv, SKILLS.bless.lv, SKILLS.hospitality.lv], [10, 15, 20, 25]);
assert.ok(canWield('woodCross', 'healer') && !canWield('woodCross', 'mage'));
assert.ok(knowsSkill('heal', [], 'healer', 10) && !knowsSkill('bless', [], 'healer', 20), '힐은 전직하면 저절로, 축복은 퀘스트로');

// ── 방 흉내 ──
let t = 1e6;
const handlers = {}, sent = [], auras = [];
let auraTick, auraMs, tuneTick, regenTick;
const ticks = [];
const P = (name, x, o = {}) => ({ name, x: toCm(FIELD.x + x), z: toCm(FIELD.z), t: 0, xp: xpAt(20), job: '', j2: '', sk: '', up: '', en: '', pk: 0, aq: 0, qk: 0, own: '', ...o });
const players = new Map([
  ['h', P('힐러', 0, { job: 'healer', sk: 'bless', t: TOOLS.indexOf('woodCross') })],
  ['a', P('가까운 친구', 3)], ['b', P('아픈 친구', 7)], ['c', P('먼 친구', 20)], ['x', P('파티 아닌 친구', 1)],
]);
const team = ['h', 'a', 'b', 'c'], hp = { a: 90, b: 40, c: 5 };
const room = {
  clients: [...players.keys()].map((sessionId) => ({ sessionId, send: (k, n) => auras.push([sessionId, k, n]) })), clock: { setInterval: (f, ms) => { ticks.push(f); if (ticks.length === 1) { auraTick = f; auraMs = ms; } else if (ticks.length === 2) tuneTick = f; else regenTick = f; } }, // 차례: 치유의 오라 · 신나는 가락 · 치유의 노래
  state: { players }, onMessage: (k, f) => { handlers[k] = f; }, broadcast: (k, m) => sent.push([k, m]),
  party: { mates: (s) => (team.includes(s) ? team.filter((o) => o !== s) : []), hp: (s) => hp[s] ?? 100 },
};
const H = setupHealer(room, () => t);
const say = (sid, k, m) => { sent.length = 0; handlers[k]({ sessionId: sid }, m); return sent[0]; };

// 힐: 나 + 8m 안에서 가장 아픈 파티 친구 한 명 (더 아파도 먼 친구·파티가 아닌 친구는 빼고)
let m = say('h', 'healer', 'heal');
assert.deepEqual(m, ['healed', ['h', [['h', healAmount(at20)], ['b', healAmount(at20)]]]]);
assert.equal(say('h', 'healer', 'heal'), undefined, '대기 시간');
t += SKILLS.heal.cool * 1000; hp.b = 0;
assert.equal(say('h', 'healer', 'heal')[1][1][1][0], 'a', '쓰러진 친구는 건너뛴다');
t += SKILLS.heal.cool * 1000; hp.b = 40;
assert.equal(say('a', 'healer', 'heal'), undefined, '힐러가 아니면 못 쓴다');
players.get('h').t = 0;
assert.equal(say('h', 'healer', 'heal'), undefined, '십자가를 들어야 한다');
players.get('h').t = TOOLS.indexOf('woodCross');

// 축복: 나 + 10m 안의 파티 친구 모두 · 30초 뒤 끝
m = say('h', 'healer', 'bless');
assert.deepEqual(m, ['blessed', ['h', ['h', 'a', 'b'], b20]]);
assert.ok(H.blessed('a') && !H.blessed('c') && !H.blessed('x'));
assert.ok(say('h', 'healer', 'heal')[1][1][0][1] > healAmount(at20), '축복을 받는 동안은 회복량도 는다');
t += SKILLS.bless.dur * 1000 + 1;
assert.ok(!H.blessed('a'));
t += SKILLS.bless.cool * 1000;
assert.deepEqual(say('h', 'healer', 'bless')[1][2], b20, '이어 걸어도 커지지 않는다');

// 환영·환대: 배우기 전 0 → 배우면 나와 파티 친구에게만
assert.equal(H.xpAdd('a'), 0);
players.get('h').sk = 'bless,welcome,hospitality';
for (const s of team) assert.deepEqual([H.xpAdd(s), H.lootAdd(s)], [0.5, 0.5]);
assert.deepEqual([H.xpAdd('x'), H.lootAdd('x')], [0, 0]);
// 기본 경험치의 50%를 더한다: 파티 배수(4명 ×1.3)에 곱하지 않음 → 1.3 + 0.5 = 1.8배
assert.equal(Math.round(1000 * partyBonus(3).xp + 1000 * H.xpAdd('a')), 1800);
// 함께 잡으면 얹는 배수(PARTY_BONUS)도 빼고 셈한다
const got = shareXp(() => 1000, new Map([['h', 50], ['a', 50]]), new Map());
assert.equal(Math.round(got.get('a') / shareBonus(2)), 500);
assert.ok(killXp('haak', 15, 20) > 0);
// 부산물: 0.5 × (1 + 0.5) = 0.75 · 4명 파티면 0.5 × (1.9 + 0.5) = 1.2 → 늘 나온다 (1)
const rate = (luck, N = 100000) => { let n = 0; for (let i = 0; i < N; i++) if (rollLoot('gugu', () => ((i + 0.5) / N) / luck)) n++; return n / N; };
assert.ok(Math.abs(rate(1 + 0.5) - LOOT_CHANCE * 1.5) < 1e-3 && Math.abs(rate(partyBonus(3).loot + 0.5) - 1) < 1e-3);

// ── 퀘스트 ──
const q = P('배우는 힐러', 0, { job: 'healer', xp: xpAt(25) });
assert.equal(passiveId('healer', []), 'welcome');
questHeal(q, PASSIVE_QUESTS.welcome.n - 1); assert.equal(q.sk, '');
questHeal(q, 1); assert.equal(q.sk, 'welcome'); assert.equal(q.pk, 0);
questKill(q, 'chul', 20); assert.equal(q.pk, 0, '축복 없이 잡으면 세지 않는다');
for (let i = 0; i < PASSIVE_QUESTS.hospitality.n; i++) questKill(q, 'chul', 20, { blessed: 1 });
assert.equal(q.sk, 'welcome,hospitality');
// 회복한 만큼만 센다: 알린 것보다 많이 부르면 회복량까지만
const h2 = players.get('h'); h2.sk = 'bless'; h2.pk = 0; t += 60000;
const n = say('h', 'healer', 'heal')[1][1][0][1];
handlers.healGot({ sessionId: 'b' }, 99999); assert.equal(h2.pk, n);
handlers.healGot({ sessionId: 'b' }, 99999); assert.equal(h2.pk, n, '한 번 힐에 한 번만');
console.log('healer.check: ok', { '힐 Lv10·20·30': [10, 20, 30].map((l) => healAmount(crossAtk(l))), '축복 Lv20': b20, '축복 Lv40': b40 });

// ── 2차 무기 셋 (사제 · 음유시인 · 성전사): 힐·축복은 못 쓰고(나무 십자가로만), 2차 스킬의 양은 늘 십자가 배수로 ──
{
  const { JOB2, JOB2_LEVEL, job2Options, skillOf } = await import('../shared/world.js');
  const { job2Pick, job2Complete, job2Clear } = await import('./job2.js');
  const { ownList } = await import('../shared/shop.js');
  const base = abilitiesOf(statsOf(30, 'healer'), 30, 'healer').attack.int;
  const S = { priest: 'crossStaff', bard: 'woodHarp', exorcist: 'woodMace' };
  for (const [id, tool] of Object.entries(S)) {
    assert.equal(JOB2[id].tool, tool);
    assert.ok(canWield(tool, 'healer', id) && !canWield(tool, 'healer') && !canWield(tool, 'warrior', 'knight'), `${tool}: 그 2차 직업만`);
    assert.ok(Math.abs(crossAtk(30, { tool }) - (base + 18) * WEAPON_MULT.woodCross) < 1e-9, `${tool}: 회복·축복은 십자가 배수로`);
    for (const k of ['heal', 'bless']) assert.deepEqual(Object.keys(skillOf(k, 'healer', id).weapons), ['woodCross'], `${k}: ${tool} 로는 못 쓴다`);
    // Lv 30 힐러가 고를 수 있다
    const s = P('시험', 0, { job: 'healer', xp: xpAt(JOB2_LEVEL), jq: '', js: 0, jn: 0 });
    assert.ok(job2Options('healer').includes(id) && job2Pick(s, id) === '' && s.jq === id);
    assert.equal(job2Complete(s, id), '');
    assert.ok(s.j2 === id && ownList(s.own).includes(tool));
    job2Clear(s);
    assert.ok(!s.j2 && !ownList(s.own).includes(tool));
    // 그 무기를 들면 힐·축복을 못 쓰고, 나무 십자가로 바꿔 들면 쓴다
    Object.assign(h2, { j2: id, t: TOOLS.indexOf(tool), xp: xpAt(30) }); t += 60000;
    for (const k of ['heal', 'bless']) assert.equal(say('h', 'healer', k), undefined, `${tool} 로는 ${k} 못 씀`);
    h2.t = TOOLS.indexOf('woodCross');
    assert.equal(say('h', 'healer', 'heal')[1][1][0][1], healAmount(crossAtk(30)));
    t += SKILLS.bless.dur * 1000 + 1;
    assert.deepEqual(say('h', 'healer', 'bless')[1][2], blessAmount(crossAtk(30)));
    t += SKILLS.bless.dur * 1000 + 1;
  }
  // 사제: 다수 회복 (나 + 곁의 파티 친구 모두, 공격력 비례) · 치유의 오라 (5초마다)
  const { auraAmount } = await import('../shared/healer.js');
  const staff = crossAtk(30, { tool: 'crossStaff' });
  t += 60000;
  assert.equal(say('h', 'healer', 'healAll'), undefined, '사제가 아니면 못 쓴다');
  Object.assign(h2, { j2: 'priest', t: TOOLS.indexOf('woodCross') });
  assert.equal(say('h', 'healer', 'healAll'), undefined, '십장을 들어야 한다');
  auraTick(); assert.equal(auras.length, 0, '오라도 십장을 들었을 때만');
  h2.t = TOOLS.indexOf('crossStaff');
  const all = healAmount(staff, 'healAll');
  assert.deepEqual(say('h', 'healer', 'healAll')[1][1].sort(), ['a', 'b', 'c', 'h'].map((s) => [s, all]), '파티 친구 모두, 파티가 아닌 친구는 빼고');
  assert.equal(say('h', 'healer', 'healAll'), undefined, '대기 시간');
  t += SKILLS.healAll.cool * 1000; h2.en = 'crossStaff:5'; hp.b = 0;
  const m2 = say('h', 'healer', 'healAll')[1][1];
  assert.ok(m2[0][1] > all && !m2.some(([s]) => s === 'b'), '강화하면 더 많이 · 쓰러진 친구는 빼고');
  hp.b = 40;
  // 보호 (Lv 35): 나 + 10m 안의 파티 친구에게 보호막 · 체력 · 방어력 (공격력 비례)
  {
    const { barrierAmount, wardAmount } = await import('../shared/healer.js');
    const V = SKILLS.protect, en = h2.en, S35 = (o) => crossAtk(35, { tool: 'crossStaff', ...o });
    t += 60000;
    assert.equal(say('h', 'healer', 'protect'), undefined, 'Lv 30 은 아직 못 쓴다');
    assert.ok(knowsSkill('protect', ['protect'], 'healer', 35, 'priest') && !knowsSkill('protect', [], 'healer', 35, 'priest') && !knowsSkill('protect', ['protect'], 'healer', 40, 'bard') && !knowsSkill('protect', ['protect'], 'healer', 40));
    Object.assign(h2, { xp: xpAt(35), en: '', t: TOOLS.indexOf('crossStaff') });
    assert.equal(say('h', 'healer', 'protect'), undefined, 'Lv 35 여도 스킬 퀘스트를 깨야 쓴다');
    const sk0 = h2.sk; Object.assign(h2, { sk: `${sk0},protect`, t: TOOLS.indexOf('woodCross') });
    assert.equal(say('h', 'healer', 'protect'), undefined, '십장을 들어야 한다');
    h2.t = TOOLS.indexOf('crossStaff');
    const n = barrierAmount(S35()), w = wardAmount(S35());
    assert.deepEqual(say('h', 'healer', 'protect'), ['barrier', ['h', ['h', 'a', 'b'], n, w]], '먼 친구·파티 아닌 친구는 빼고');
    assert.equal(say('h', 'healer', 'protect'), undefined, '대기 시간');
    t += V.cool * 1000; h2.en = 'crossStaff:5'; hp.b = 0;
    const [, [, who, n5, w5]] = say('h', 'healer', 'protect');
    assert.ok(n5 > n && w5.hp > w.hp && w5.def > w.def && !who.includes('b'), '강화하면 더 많이 · 쓰러진 친구는 빼고');
    for (const k of [`${V.dur}초`, `${V.range}m`]) assert.ok(V.desc.includes(k), k);
    assert.ok(!V.later && V.dur < V.cool && V.key !== SKILLS.healAll.key, '늘 켜 둘 수 없고, 다수 회복과 키가 다르다');
    // 보호막 틀: 다시 받으면 쌓이지 않고 큰 쪽, 시간은 새로
    const { createShield } = await import('../client/src/shield.js');
    const sh = createShield();
    sh.give('protect', n5, V.dur, 0); sh.give('protect', n, V.dur, 5000);
    assert.deepEqual([sh.left(5001), sh.left(5000 + V.dur * 1000 - 1), sh.left(5000 + V.dur * 1000)], [n5, n5, 0]);
    Object.assign(h2, { xp: xpAt(30), en, sk: sk0 }); hp.b = 40; t += 60000;
    console.log('보호 Lv35', n, w, '+5', n5, w5);
  }
  assert.equal(auraMs, JOB2.priest.aura.every * 1000);
  const strong = auraAmount(crossAtk(30, { tool: 'crossStaff', en: { crossStaff: 5 } }));
  auraTick();
  assert.deepEqual(auras, ['h', 'a', 'b'].map((s) => [s, 'aura', strong]), '먼 친구·파티 아닌 친구는 빼고');
  Object.assign(players.get('a'), { job: 'healer', j2: 'priest', t: h2.t, xp: xpAt(30) }); auras.length = 0;
  auraTick();
  assert.deepEqual(auras.filter(([s]) => s === 'b'), [['b', 'aura', strong]], '사제가 둘이어도 센 것 하나만');
  hp.b = 0; auras.length = 0; auraTick();
  assert.ok(!auras.some(([s]) => s === 'b'), '쓰러진 친구는 빼고'); hp.b = 40;
  // 켜고 끄기: 처음에는 켜져 있고(dg 0), 끄면 그 사제의 오라만 그친다. 오라가 없는 직업은 아무 일도 없다
  players.get('a').j2 = ''; auras.length = 0;
  say('h', 'auraOn', false); say('b', 'auraOn', false); auraTick();
  assert.deepEqual([auras.length, h2.dg, players.get('b').dg], [0, AURA_OFF, undefined], '끄면 그친다');
  say('h', 'auraOn', true); auraTick();
  assert.deepEqual([auras.length, h2.dg], [3, 0], '다시 켜면 나온다');
  console.log('사제: ok', { '다수 회복 Lv30': all, '오라 Lv30': auraAmount(staff) });
  // 음유시인: 신나는 가락 (하프를 든 동안 곁의 파티 친구에게) · 용기의 노래 (나 + 10m 안의 파티 친구)
  {
    const B = JOB2.bard, V = SKILLS.braveSong;
    auras.length = 0; t += 60000;
    assert.equal(say('h', 'healer', 'braveSong'), undefined, '음유시인이 아니면 못 부른다');
    Object.assign(h2, { j2: 'bard', t: TOOLS.indexOf('woodCross') });
    tuneTick();
    assert.ok(!auras.length && !say('h', 'healer', 'braveSong'), '하프를 들어야 한다');
    h2.t = TOOLS.indexOf('woodHarp'); tuneTick();
    const harp = (lv, en = {}) => crossAtk(lv, { tool: 'woodHarp', en });
    assert.deepEqual(auras, ['h', 'a', 'b'].map((s) => [s, 'tune', harp(30)]), '하프 공격력을 함께 · 먼 친구·파티 아닌 친구는 빼고');
    assert.equal(H.songMove('c'), 1); assert.equal(H.songMove('a'), 1 + B.aura.max.move, '가락을 듣는 동안 이동을 더 허용');
    // 음유시인이 둘이면 센 쪽 것 하나만
    Object.assign(players.get('a'), { job: 'healer', j2: 'bard', t: h2.t, xp: xpAt(30), en: 'woodHarp:5' }); auras.length = 0; tuneTick();
    assert.deepEqual(auras.filter(([s]) => s === 'b'), [['b', 'tune', harp(30, { woodHarp: 5 })]]);
    Object.assign(players.get('a'), { j2: '', en: '' });
    auras.length = 0; say('h', 'auraOn', false); tuneTick();
    assert.equal(auras.length, 0, '가락도 끌 수 있다'); say('h', 'auraOn', true);
    assert.deepEqual(say('h', 'healer', 'braveSong'), ['song', ['h', ['h', 'a', 'b'], 'braveSong', harp(30)]]);
    assert.equal(say('h', 'healer', 'braveSong'), undefined, '대기 시간');
    assert.ok(B.aura.hold > B.aura.every, '다음 소식이 오기 전에 가락이 끊기지 않는다');
    for (const w of [`${V.dur}초`, `${V.range}m`]) assert.ok(V.desc.includes(w), w);
    // 오르는 양은 하프 공격력에 비례: 레벨·강화가 오르면 는다 · 속도는 max 까지
    const W0 = SKILLS.swiftSong.song;
    assert.deepEqual(['atk', 'aspd', 'move'].map((k) => songAdd(harp(30), B.aura, k)), [5.8, 0.08, 0.08]);
    assert.deepEqual([songAdd(harp(30), V.song, 'atk'), songAdd(harp(30), V.song, 'elemAtk'), songAdd(harp(35), W0, 'aspd'), songAdd(harp(35), W0, 'move')], [11.5, 9.6, 0.2, 0.15]);
    for (const [S, k] of [[B.aura, 'atk'], [B.aura, 'aspd'], [V.song, 'atk'], [V.song, 'elemAtk'], [W0, 'aspd'], [W0, 'move']]) assert.ok(songAdd(harp(40, { woodHarp: 5 }), S, k) > songAdd(harp(35), S, k), k);
    for (const S of [B.aura, W0]) for (const k of ['aspd', 'move']) assert.equal(songAdd(999, S, k), S.max[k]);
    // 신속의 노래 (Lv 35): 같은 규칙 · 듣는 동안만 서버가 이동을 더 허용한다
    const W = SKILLS.swiftSong, xp = h2.xp;
    assert.ok(knowsSkill('swiftSong', ['swiftSong'], 'healer', 35, 'bard') && !knowsSkill('swiftSong', [], 'healer', 35, 'bard') && !knowsSkill('swiftSong', ['swiftSong'], 'healer', 40, 'priest'));
    h2.xp = xpAt(35); assert.equal(say('h', 'healer', 'swiftSong'), undefined, 'Lv 35 여도 스킬 퀘스트를 깨야 쓴다');
    const sk0 = h2.sk; h2.sk = `${sk0},swiftSong`; h2.t = TOOLS.indexOf('woodCross'); assert.equal(say('h', 'healer', 'swiftSong'), undefined, '하프를 들어야 한다');
    h2.t = TOOLS.indexOf('woodHarp');
    t += 60000; // 가락이 그친 뒤
    const swift = (s) => H.songMove(s) === 1 + W.song.max.move;
    assert.ok(!swift('h') && !swift('a'));
    const hpA = hp.a; hp.a = 0;
    assert.deepEqual(say('h', 'healer', 'swiftSong'), ['song', ['h', ['h', 'b'], 'swiftSong', harp(35)]], '용기의 노래와 따로 센다 · 쓰러진 친구는 빼고');
    hp.a = hpA;
    assert.equal(say('h', 'healer', 'swiftSong'), undefined, '대기 시간');
    assert.ok(swift('h') && swift('b') && !swift('a') && !swift('c') && !swift('x'));
    t += W.dur * 1000; assert.ok(swift('b'), '늦게 온 이동 소식까지');
    t += 3000; assert.ok(!swift('b'));
    t += W.cool * 1000; assert.deepEqual(say('h', 'healer', 'swiftSong')[1][1], ['h', 'a', 'b']);
    H.gone('b'); assert.equal(H.songMove('b'), 1);
    assert.ok(W.dur < W.cool);
    for (const w of [`${W.dur}초`, `${W.range}m`]) assert.ok(W.desc.includes(w), w);
    h2.xp = xp; h2.sk = sk0;
    console.log('음유시인: ok');
  }
  // 성전사: 성령 회복 · 심판의 일격
  {
    const E = JOB2.exorcist, L = SKILLS.maceSlam;
    assert.ok(!E.block && E.traitDesc.includes(`${E.drain.rate * 100}%`) && E.drain.rate < E.drain.cap);
    for (const lv of [30, 40]) { // 딜탱: 패시브 없는 전사만큼, 패시브를 배운 전사보다는 약하게
      const of = (job, j2) => abilitiesOf(statsOf(lv, job), lv, job, [], j2), e = of('healer', 'exorcist'), h = of('healer', 'priest'), w = of('warrior');
      assert.ok(e.hpMax > h.hpMax * 1.49 && e.def > h.def * 1.39 && e.hpMax <= w.hpMax && e.def <= w.def, `딜탱 Lv${lv}`);
      console.log(`성전사 Lv${lv}`, e.hpMax, e.def, '전사', w.hpMax, w.def);
    }
    assert.ok(E.traitDesc.includes('50%') && E.traitDesc.includes('40%'));
    assert.ok(L.stun > 0 && L.stun <= 1 && L.desc.includes(`${L.stun}초`), '기절은 서버가 1초까지만 전한다');
    assert.deepEqual(Object.keys(L.weapons), [E.tool]);
    assert.ok(knowsSkill('maceSlam', [], 'healer', 30, 'exorcist') && !knowsSkill('maceSlam', [], 'healer', 30, 'priest'));
    assert.ok(L.dist * Math.PI / (2 * 0.5) * 0.1 < 1.3, '가장 빠를 때도 서버 이동 검사(0.1초 1.3m) 안쪽');
    // Lv 35 응징의 돌격
    const R = SKILLS.maceRush;
    assert.deepEqual(R.weapons, { [E.tool]: ANIM.MACE_RUSH });
    assert.equal(Object.values(ANIM).filter((v) => v === ANIM.MACE_RUSH).length, 1, '응징의 돌격 동작 번호는 하나뿐');
    assert.ok(knowsSkill('maceRush', ['maceRush'], 'healer', 35, 'exorcist') && !knowsSkill('maceRush', [], 'healer', 35, 'exorcist') && !knowsSkill('maceRush', ['maceRush'], 'healer', 40, 'priest'));
    assert.ok(R.desc.includes(`${R.hits}번`) && R.power * R.hits > L.power, '한 마리에게는 심판의 일격보다 세다');
    console.log('성전사: ok');
  }
  h2.en = '';
  Object.assign(h2, { j2: '', t: TOOLS.indexOf('club') }); t += 60000;
  assert.equal(say('h', 'healer', 'heal'), undefined, '몽둥이로는 못 쓴다');
  console.log('힐러 2차 무기: ok', { '힐 Lv30': healAmount(crossAtk(30)) });
}
