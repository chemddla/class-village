// Lv 40 힐러 스킬 점검 (docs/Lv40_스킬_설계.md 13~15장): 숫자 · 축원·풍요의 오라·치유의 노래·연주 숙련이 서버에서 전해지는 모습 · 성령 축복·빛의 기운의 셈
import assert from 'node:assert/strict';
import { SKILLS, JOB2, ANIM, TOOLS, FIELD, AURA_OFF, RESIST_MAX, ELEMENTS, toCm, xpAt, job2Passives, knowsSkill, abilitiesOf, statsOf, hasAuraSwitch } from '../../shared/world.js';
import { weaponEl } from '../../shared/magic.js';
import { crossAtk, healAmount, auraAmount, blessAmount, songAdd, addStats, wishAmount, withWish, manaAmount, regenAmount, holyAmount, ampOf } from '../../shared/healer.js';
import { setupHealer } from '../../server/healer.js';
import { abyssHero } from '../../shared/abyss-hero.js';
import { ACTIONS } from './villager/actions.js';
import './villager/healer-actions.js';
import './villager/harp-actions.js';
import './villager/mace-actions.js';

// ── 자료 ──
const job2Actives = (j2) => Object.keys(SKILLS).filter((k) => SKILLS[k].type === 'active' && SKILLS[k].j2 === j2);
const SET = [['priest', 'wish', 'plenty'], ['bard', 'healSong', 'songMastery'], ['exorcist', 'holyBless', 'lightAura']];
for (const [j2, active, passive] of SET) {
  assert.ok(job2Actives(j2).includes(active) && job2Passives(j2).includes(passive), `${j2}: 액티브와 패시브가 하나씩`);
  assert.deepEqual(Object.keys(SKILLS[active].weapons), [JOB2[j2].tool], `${active}: 그 직업 무기로만`);
  assert.equal(SKILLS[active].key, 'E', `${active}: E 키`);
  for (const id of [active, passive]) {
    assert.ok(!knowsSkill(id, [], 'healer', 40, j2) && knowsSkill(id, [id], 'healer', 40, j2), `${id}: 저절로 배우지 않고 Lv 40 스킬 퀘스트로 배운다`);
    assert.ok(!knowsSkill(id, '', 'healer', 60, j2 === 'priest' ? 'bard' : 'priest'), `${id}: 다른 갈래는 못 쓴다`);
  }
}
const nums = Object.values(ANIM);
assert.equal(new Set(nums).size, nums.length, '동작 번호가 겹치지 않는다');
for (const [anim, act] of [[ANIM.WISH_CAST, 'wishCast'], [ANIM.HEAL_SONG, 'harpHeal'], [ANIM.MACE_HOLY, 'maceHoly']]) {
  assert.ok(anim > 0 && ACTIONS[act], `${act}: 동작이 있다`);
  assert.ok([].concat(ACTIONS[act].hitAt).every((u) => u > 0 && u < 1), `${act}: 효과가 나는 순간이 동작 안에 있다`);
}
// 설명 글에 숫자가 그대로 들어 있다
{
  const W = SKILLS.wish, G = SKILLS.healSong, H = SKILLS.holyBless;
  for (const k of [`${W.dur}초`, `${W.range}m`]) assert.ok(W.desc.includes(k), `축원 설명: ${k}`);
  for (const k of [`${G.dur}초`, `${G.range}m`]) assert.ok(G.desc.includes(k), `치유의 노래 설명: ${k}`);
  assert.ok(H.desc.includes(`${H.dur}초`), '성령 축복 설명');
  assert.ok(W.dur < W.cool && H.dur < H.cool && G.dur < G.cool, '늘 켜 둘 수는 없다');
}

// ── 양 (Lv 40, 강화·곰발톱 없이) ──
const at = (tool, o) => crossAtk(40, { tool, ...o });
const staff = at('crossStaff'), harp = at('woodHarp'), mace = at('woodMace');
assert.ok(Math.abs(staff - 78.6) < 0.05 && staff === harp && harp === mace, '문서의 공격력 78.6');
const w40 = wishAmount(staff);
assert.deepEqual(w40, { stat: 12, crit: 0.05, resist: 0.1 }, '축원: 스탯 +12 · 치명타 +5% · 속성 내성 +10%');
assert.equal(manaAmount(staff), 12, '풍요의 오라: 마나 +12');
assert.equal(regenAmount(harp), 16, '치유의 노래: 1초에 16');
assert.equal(regenAmount(harp) * Math.round(SKILLS.healSong.dur / SKILLS.healSong.tick), 320, '치유의 노래: 모두 320');
assert.equal(holyAmount(mace), 16, '성령 축복: 스탯 +16');
assert.deepEqual([ampOf(true), ampOf(false)], [1.3, 1], '연주 숙련: 1.3배');
// 스탯 넷에 고루 더한다 → 능력치가 모두 오른다
{
  const base = statsOf(40, 'healer'), up = addStats(base, 12);
  for (const k in base) assert.equal(up[k], base[k] + 12, `스탯 ${k}`);
  assert.equal(addStats(base, 0), base, '0 이면 그대로');
  // 지하 던전 캐릭터도 같은 만큼 오른다 (main.js calcAb → abyss.ab(statAdd()))
  const under = abyssHero('healer', 40, []), underUp = abyssHero('healer', 40, [], 12), out = abilitiesOf(base, 40, 'healer', under.sk, ''), outUp = abilitiesOf(up, 40, 'healer', under.sk, '');
  assert.deepEqual(abyssHero('healer', 40, [], 0), under, '0 이면 그대로');
  assert.deepEqual([underUp.hpMax - under.hpMax, underUp.mpMax - under.mpMax], [outUp.hpMax - out.hpMax, outUp.mpMax - out.mpMax], '지하에서도 최대 체력·마나가 같은 만큼');
  assert.ok(underUp.attack.int > under.attack.int);
  const a = abilitiesOf(base, 40, 'healer', [], 'priest'), b = abilitiesOf(up, 40, 'healer', [], 'priest');
  assert.ok(b.hpMax > a.hpMax && b.mpMax > a.mpMax && b.hpRegen > a.hpRegen && b.avoid > a.avoid && ['str', 'dex', 'int', 'luk'].every((k) => b.attack[k] > a.attack[k]), '체력·마나·회피·공격력 넷이 모두 오른다 (방어력은 스탯과 상관없다)');
  // 치명타·속성 내성은 스탯과 따로 더한다. 내성은 상한 안에서
  const c = withWish(b, w40);
  assert.ok(Math.abs(c.crit - b.crit - 0.05) < 1e-9, '치명타 +5%p');
  for (const e in b.resist) assert.ok(Math.abs(c.resist[e] - (e === 'neutral' ? b.resist[e] : Math.min(RESIST_MAX, b.resist[e] + 0.1))) < 1e-9, `내성 ${e}`);
  assert.equal(c.resist.neutral, 0, '노말 내성은 그대로 0');
  assert.deepEqual(Object.keys(c.resist), Object.keys(b.resist));
  const full = withWish({ ...b, resist: { ...b.resist, fire: RESIST_MAX - 0.03 } }, w40);
  assert.equal(full.resist.fire, RESIST_MAX, '내성은 상한을 넘지 않는다');
  assert.equal(withWish(b, null), b, '축원이 없으면 그대로');
  console.log('축원 Lv40', w40, '체력', a.hpMax, '→', b.hpMax, '마나', a.mpMax, '→', b.mpMax, '십장 공격력', staff.toFixed(1), '→', at('crossStaff', { stat: 12 }).toFixed(1));
}
// 빛의 기운: 빛 속성 공격력 +15%p (Lv 40부터) · 켜고 끄는 스위치가 있다
{
  const of = (lv, sk = []) => abilitiesOf(statsOf(lv, 'healer'), lv, 'healer', sk, 'exorcist').elemAtk.light;
  const per = of(39) - of(38); // 레벨마다 오르는 몫
  assert.ok(Math.abs(of(40, ['lightAura']) - of(39) - per - SKILLS.lightAura.elemAtk.light) < 1e-9, '빛 속성 공격력 +15%p');
  assert.ok(Math.abs(of(40) - of(39) - per) < 1e-9, '퀘스트로 배우기 전에는 없다');
  assert.ok(ELEMENTS.light && hasAuraSwitch('exorcist') && hasAuraSwitch('priest') && hasAuraSwitch('bard') && !hasAuraSwitch('knight') && !hasAuraSwitch(''));
  assert.equal(weaponEl('exorcist', {}, 'woodMace'), 'neutral', '끄면 부여한 속성이 없는 메이스는 무속성 (켠 것은 main.js myEl 이 빛으로 바꾼다)');
  // 성령 축복: 이어 걸어도 커지지 않는다 (받고 있는 성령 축복은 셈에 넣지 않는다) · 축원을 받고 있으면 그만큼 는다
  assert.ok(holyAmount(at('woodMace', { stat: w40.stat })) > holyAmount(mace));
  const S = SKILLS.holyBless, L = SKILLS.maceSlam;
  assert.ok(S.big > 1 && S.reach > 1 && Math.abs(L.radius * S.reach - 3.38) < 1e-9, '심판의 일격 둘레 2.6 → 3.38m');
}

// ── 방 흉내 (server/healer.js) ──
let t = 1e6;
const handlers = {}, sent = [], got = [], ticks = [];
const P = (name, x, o = {}) => ({ name, x: toCm(FIELD.x + x), z: toCm(FIELD.z), t: 0, xp: xpAt(40), job: '', j2: '', sk: '', up: '', en: '', pk: 0, aq: 0, qk: 0, own: '', ...o });
const players = new Map([
  ['h', P('사제', 0, { job: 'healer', j2: 'priest', t: TOOLS.indexOf('crossStaff'), sk: 'wish,plenty' })], // Lv 40 스킬은 퀘스트로 배운 것
  ['a', P('가까운 친구', 3)], ['b', P('조금 먼 친구', 7)], ['c', P('먼 친구', 20)], ['x', P('파티 아닌 친구', 1)],
]);
const team = ['h', 'a', 'b', 'c'], hp = {};
const room = {
  clients: [...players.keys()].map((sessionId) => ({ sessionId, send: (k, n) => got.push([sessionId, k, n]) })),
  clock: { setInterval: (f, ms) => ticks.push([f, ms]) },
  state: { players }, onMessage: (k, f) => { handlers[k] = f; }, broadcast: (k, m) => sent.push([k, m]),
  party: { mates: (s) => (team.includes(s) ? team.filter((o) => o !== s) : []), hp: (s) => hp[s] ?? 100 },
};
setupHealer(room, () => t);
const [[auraTick], , [regenTick, regenMs]] = ticks; // 차례: 치유의 오라 · 신나는 가락 · 치유의 노래
assert.equal(regenMs, SKILLS.healSong.tick * 1000);
const say = (sid, k, m) => { sent.length = 0; handlers[k]({ sessionId: sid }, m); return sent[0]; };
const h = players.get('h'), a = players.get('a');

// 축원: 나 + 10m 안의 파티 친구 (먼 친구·파티가 아닌 친구는 빼고)
assert.deepEqual(say('h', 'healer', 'wish'), ['wished', ['h', ['h', 'a', 'b'], w40]]);
assert.equal(say('h', 'healer', 'wish'), undefined, '대기 시간');
t += SKILLS.wish.cool * 1000;
assert.deepEqual(say('h', 'healer', 'wish')[1][2], w40, '이어 걸어도 커지지 않는다 (받고 있는 축원은 빼고 셈한다)');
// 축원을 받는 동안은 회복량·오라도 는다
got.length = 0; auraTick();
const wished = at('crossStaff', { stat: w40.stat });
assert.deepEqual(got.find(([s]) => s === 'a'), ['a', 'aura', [auraAmount(wished), manaAmount(wished)]], '풍요의 오라: 회복과 마나가 함께 온다');
assert.ok(auraAmount(wished) > auraAmount(staff) && healAmount(wished) > healAmount(staff));
assert.ok(!got.some(([s]) => s === 'c' || s === 'x'), '먼 친구·파티 아닌 친구는 빼고');
t += SKILLS.wish.dur * 1000 + 1;
got.length = 0; auraTick();
assert.deepEqual(got.find(([s]) => s === 'a'), ['a', 'aura', [auraAmount(staff), manaAmount(staff)]], '축원이 끝나면 원래대로');
// 퀘스트로 배우기 전의 사제는 마나를 주지 않는다 (예전처럼 숫자 하나만)
h.sk = ''; got.length = 0; auraTick();
assert.equal(typeof got.find(([s]) => s === 'a')[2], 'number', '배우기 전: 회복량만');
t += SKILLS.wish.cool * 1000;
assert.equal(say('h', 'healer', 'wish'), undefined, '배우기 전에는 축원을 못 쓴다');
h.sk = 'wish,plenty'; h.t = TOOLS.indexOf('woodCross');
assert.equal(say('h', 'healer', 'wish'), undefined, '십장을 들어야 한다');
h.t = TOOLS.indexOf('crossStaff');
// 오라를 끄면 풍요의 오라도 함께 그친다
say('h', 'auraOn', false); got.length = 0; auraTick();
assert.deepEqual([got.length, h.dg], [0, AURA_OFF]);
say('h', 'auraOn', true);
// 사제가 둘: 센 쪽의 축원만 남는다 (약한 쪽은 그 친구를 건너뛴다) · 마나도 센 쪽 하나만
Object.assign(a, { job: 'healer', j2: 'priest', t: TOOLS.indexOf('crossStaff'), en: 'crossStaff:5', sk: 'wish,plenty' });
const strong = wishAmount(at('crossStaff', { en: { crossStaff: 5 } }));
assert.ok(strong.stat > w40.stat);
t += 60000;
assert.deepEqual(say('a', 'healer', 'wish'), ['wished', ['a', ['a', 'h', 'b'], strong]]);
// 쓰러지면 축원이 풀린다 (화면이 'wishOff' 로 알린다): 다시 일어난 친구는 약한 축원도 받는다
say('b', 'wishOff');
assert.deepEqual(say('h', 'healer', 'wish'), ['wished', ['h', ['b'], w40]], '더 센 축원을 받고 있는 친구(나 · a)는 그대로 두고, 쓰러졌던 친구(b)는 받는다');
got.length = 0; auraTick();
assert.equal(got.filter(([s]) => s === 'b').length, 1, '오라 소식은 한 번만');
assert.ok(got.find(([s]) => s === 'b')[2][1] >= manaAmount(at('crossStaff', { en: { crossStaff: 5 }, stat: strong.stat })), '마나도 센 쪽');
Object.assign(a, { job: '', j2: '', t: 0, en: '', sk: '' });
t += 120000;

// 성전사: 스위치를 켜고 끌 수 있다 (빛의 기운). 오라 소식은 없다
Object.assign(h, { j2: 'exorcist', t: TOOLS.indexOf('woodMace') });
say('h', 'auraOn', false); assert.equal(h.dg, AURA_OFF, '성전사도 끌 수 있다');
say('h', 'auraOn', true); assert.equal(h.dg, 0);
say('a', 'auraOn', false); assert.equal(a.dg, undefined, '스위치가 없는 직업은 아무 일도 없다');
got.length = 0; auraTick(); assert.equal(got.length, 0);
assert.equal(say('h', 'healer', 'wish'), undefined, '성전사는 축원을 못 쓴다');

// 음유시인: 치유의 노래 · 연주 숙련
Object.assign(h, { j2: 'bard', t: TOOLS.indexOf('woodHarp'), xp: xpAt(39), sk: 'braveSong' });
t += 60000;
assert.equal(say('h', 'healer', 'healSong'), undefined, '퀘스트로 배우기 전에는 못 쓴다');
const brave39 = say('h', 'healer', 'braveSong');
assert.ok(Math.abs(brave39[1][3] - crossAtk(39, { tool: 'woodHarp', sk: ['braveSong'] })) < 1e-9, '연주 숙련을 배우기 전: 용기의 노래는 그대로');
h.xp = xpAt(40); h.sk = 'braveSong,healSong,songMastery'; t += 120000; // Lv 40 스킬 퀘스트로 둘을 배움
const harp40 = crossAtk(40, { tool: 'woodHarp', sk: ['braveSong'] }), amp = SKILLS.songMastery.amp;
assert.ok(Math.abs(say('h', 'healer', 'braveSong')[1][3] - harp40 * amp) < 1e-9, '연주 숙련: 용기의 노래가 1.3배 센 하프로 셈된다');
assert.ok(songAdd(harp40 * amp, SKILLS.braveSong.song, 'atk') > songAdd(harp40, SKILLS.braveSong.song, 'atk'), '그만큼 공격력이 더 오른다');
assert.ok(blessAmount(harp40 * amp).atk > blessAmount(harp40).atk);
const n = regenAmount(harp40 * amp);
assert.equal(n, Math.round(harp40 * amp * SKILLS.healSong.regen), '치유의 노래도 1.3배');
assert.deepEqual(say('h', 'healer', 'healSong'), ['regen', ['h', ['h', 'a', 'b'], n]]);
assert.equal(say('h', 'healer', 'healSong'), undefined, '대기 시간');
got.length = 0; regenTick();
assert.deepEqual(got, ['h', 'a', 'b'].map((s) => [s, 'regenTick', n]), '1초마다 듣는 친구 모두에게');
// 멀어져도 이어지고, 쓰러지면 풀린다. 음유시인이 쓰러져도 이어진다
a.x = toCm(FIELD.x + 40); hp.b = 0; hp.h = 0; got.length = 0; regenTick();
assert.deepEqual(got.map(([s]) => s), ['a'], '멀어진 친구는 이어지고, 쓰러진 친구는 풀린다');
hp.b = 100; hp.h = 100; got.length = 0; regenTick();
assert.deepEqual(got.map(([s]) => s), ['a'], '한번 풀리면 다시 살아나도 돌아오지 않는다');
a.x = toCm(FIELD.x + 3);
// 다시 부르면 시간은 새로, 양은 센 쪽
t += SKILLS.healSong.cool * 1000; // 남은 시간이 있을 때 (20초 가운데 30초 지남 → 이미 끝남)
got.length = 0; regenTick(); assert.equal(got.length, 0, `${SKILLS.healSong.dur}초가 지나면 끝난다`);
h.en = 'woodHarp:5';
const n5 = regenAmount(crossAtk(40, { tool: 'woodHarp', sk: ['braveSong'], en: { woodHarp: 5 } }) * amp);
assert.ok(n5 > n);
assert.equal(say('h', 'healer', 'healSong')[1][2], n5);
h.en = ''; t += SKILLS.healSong.dur * 500; // 절반쯤 지났을 때 약한 노래를 이어 부르면: 양은 센 쪽 그대로
castAgain();
function castAgain() {
  Object.assign(a, { job: 'healer', j2: 'bard', t: TOOLS.indexOf('woodHarp'), sk: 'healSong,songMastery' });
  const weak = say('a', 'healer', 'healSong');
  assert.equal(weak[1][2], regenAmount(harp * amp), '다른 음유시인의 약한 노래');
  got.length = 0; regenTick();
  assert.ok(got.length === 3 && got.every(([, , v]) => v === n5), '센 쪽만 듣는다');
  t += SKILLS.healSong.dur * 600; got.length = 0; regenTick();
  assert.equal(got.length, 3, '시간은 새로 센다');
  t += SKILLS.healSong.dur * 500; got.length = 0; regenTick();
  assert.equal(got.length, 0);
}
console.log('healer40.check: ok', { '축원': w40, '풍요의 오라 마나': manaAmount(staff), '치유의 노래 1초': regenAmount(harp), '연주 숙련을 배우면': n, '성령 축복 스탯': holyAmount(mace) });
