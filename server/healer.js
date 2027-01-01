// 힐러 (서버): 힐·축복을 파티 친구에게 전하고, 환영·환대로 더할 몫을 알려 준다 (수치는 shared/healer.js · SKILLS)
// 학생 체력은 그 학생 화면이 세므로, 서버는 누구에게 얼마인지만 정해 알리고 화면이 자기 체력에 더한다
// 화면에서 받는 것: 'healer' 'heal' | 'bless' (나무 십자가를 든 순간) · 'healAll' | 'protect' (사제, 십장을 든 순간) · 'braveSong' | 'swiftSong' (음유시인, 하프를 든 순간) · 'auraOn' 켜기/끄기 (치유의 오라 · 신나는 가락) · 'healGot' 실제로 찬 체력 (환영 퀘스트용)
// 화면으로 보내는 것: 'healed' [힐러 sid, [[sid, 회복량], …]] · 'blessed' [힐러 sid, [sid, …], { hp, atk, def }] (둘 다 모두에게: 빛 효과를 함께 본다)
//   음유시인: 'song' [음유시인 sid, [sid, …], 스킬 이름, 하프 공격력] (모두에게) · 'tune' 하프 공격력 (신나는 가락을 듣는 학생에게만). 오르는 양은 화면이 셈한다 (shared/healer.js songAdd)
//   사제: 'barrier' [사제 sid, [sid, …], 보호막 양, { hp, def }] (모두에게) · 'aura' 회복량 (받는 학생에게만)
import { AURA_OFF, JOB2, SKILLS, TOOLS, auraOn, fromCm, inField, knowsSkill, levelOf, upList } from '../shared/world.js';
import { inDungeon } from '../shared/dungeon.js';
import { enhOf } from '../shared/forge.js';
import { crossAtk, healAmount, blessAmount, barrierAmount, wardAmount, auraAmount } from '../shared/healer.js';
import { skillList, questHeal } from './shop.js';
import { job2Heal } from './job2.js';

const CASTS = ['heal', 'bless', 'healAll', 'protect', 'braveSong', 'swiftSong'];
const COOL_SLACK = 0.8; // 통신이 밀린 만큼은 봐준다 (다시 쓰기까지의 이만큼은 지나야 함)
const SWIFT_SLACK = 2000; // 노래가 끝난 뒤에도 늦게 오는 이동 소식만큼 허용치를 더 둔다 (ms)
const GOT_TIME = 5000; // 회복했다는 답을 기다리는 시간 (ms)

export function setupHealer(room, now = Date.now) {
  const castAt = new Map(); // 'sid:스킬' → 마지막으로 쓴 때
  const blessOf = new Map(); // sid → { until, hp, atk, def } (받고 있는 축복) · from 건 힐러 sid
  const swiftOf = new Map(); // sid → 신속의 노래가 끝나는 때 (이동 허용치: server/index.js 'm')
  const tuneOf = new Map(); // sid → 신나는 가락이 끝나는 때 (같은 까닭)
  const pending = new Map(); // 회복 받은 sid → { from: 힐러 sid, n: 회복량, until }
  const players = room.state.players;
  const blessNow = (sid) => { const b = blessOf.get(sid); return b && b.until > now() ? b : null; };

  // range m 안의 쓰러지지 않은 파티 친구들 (나 빼고): [sid, 거리]
  function near(sid, range) {
    const p = players.get(sid);
    return room.party.mates(sid)
      .map((o) => { const q = players.get(o); return [o, Math.hypot(fromCm(q.x) - fromCm(p.x), fromCm(q.z) - fromCm(p.z))]; })
      .filter(([o, d]) => d <= range && room.party.hp(o) > 0);
  }

  // 지금 든 무기로 셈한 십자가 공격력 (extra: 받고 있는 축복)
  const atkNow = (sid, p, extra = blessNow(sid)?.atk ?? 0) => crossAtk(levelOf(p.xp).lv, { sk: skillList(p.sk), up: upList(p.up), en: enhOf(p.en), tool: TOOLS[p.t], extra });

  // 오라를 켜 두고 그 2차 무기를 들고 서 있는 j2 직업 학생마다 fn(sid, p, [나와 range m 안의 파티 친구 sid …])
  const eachAura = (j2, fn) => players.forEach((p, sid) => {
    if (p.j2 === j2 && auraOn(p.dg) && TOOLS[p.t] === JOB2[j2].tool && !p.cuff && room.party.hp(sid) > 0) fn(sid, p, [sid, ...near(sid, JOB2[j2].aura.range).map(([m]) => m)]);
  });
  // 받는 학생에게만 msg 로 알린다. 같은 오라가 여럿이면 가장 센 것 하나만 (amount: 공격력 → 보낼 수)
  const auraLoop = (j2, msg, amount) => room.clock.setInterval(() => {
    const best = new Map(); // 받는 sid → 양
    eachAura(j2, (sid, p, list) => {
      const n = amount(atkNow(sid, p));
      for (const o of list) best.set(o, Math.max(n, best.get(o) ?? 0));
    });
    if (best.size) for (const c of room.clients) if (best.has(c.sessionId)) c.send(msg, best.get(c.sessionId));
    if (j2 === 'bard') tuned([...best.keys()], JOB2.bard.aura.hold);
  }, JOB2[j2].aura.every * 1000);
  const tuned = (list, sec) => { for (const o of list) tuneOf.set(o, Math.max(tuneOf.get(o) ?? 0, now() + sec * 1000 + SWIFT_SLACK)); };
  auraLoop('priest', 'aura', auraAmount); // 치유의 오라 (사제 특성): 십장을 든 사제와 둘레의 파티 친구
  auraLoop('bard', 'tune', (atk) => atk); // 신나는 가락 (음유시인 특성)

  room.onMessage('auraOn', (client, on) => {
    const p = players.get(client.sessionId);
    if (JOB2[p?.j2]?.aura) p.dg = on ? 0 : AURA_OFF;
  });
  room.onMessage('healer', (client, id) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    if (!p || p.cuff || !CASTS.includes(id)) return;
    const S = SKILLS[id], sk = skillList(p.sk), lv = levelOf(p.xp).lv, t = now();
    if (p.job !== S.job || !knowsSkill(id, sk, p.job, lv, p.j2) || !S.weapons[TOOLS[p.t]]) return;
    if (t - (castAt.get(`${sid}:${id}`) ?? -Infinity) < S.cool * 1000 * COOL_SLACK) return;
    castAt.set(`${sid}:${id}`, t);
    if (id === 'heal' || id === 'healAll') {
      const n = healAmount(atkNow(sid, p), id); // 축복을 받은 동안은 회복량도 는다
      const mates = near(sid, S.range).sort((a, b) => room.party.hp(a[0]) - room.party.hp(b[0]) || a[1] - b[1]);
      const list = [sid, ...(id === 'heal' ? mates.slice(0, 1) : mates).map(([o]) => o)]; // 힐은 가장 아픈 친구 한 명, 다수 회복은 모두
      for (const o of list) pending.set(o, { from: sid, n, until: t + GOT_TIME });
      room.broadcast('healed', [sid, list.map((o) => [o, n])]);
      room.rush?.healed?.(sid, n * list.length); // 몬스터 러시 결과 창의 치유왕 (server/rush.js)
      return;
    }
    if (id === 'protect') {
      const atk = atkNow(sid, p); // 사제가 여럿이면 받는 화면이 남은 것과 새것 중 큰 쪽을 고른다 (쌓이지 않는다)
      room.broadcast('barrier', [sid, [sid, ...near(sid, S.range).map(([o]) => o)], barrierAmount(atk), wardAmount(atk)]);
      return;
    }
    if (S.song) {
      const list = [sid, ...near(sid, S.range).map(([o]) => o)];
      if (S.song.move) for (const o of list) swiftOf.set(o, t + S.dur * 1000 + SWIFT_SLACK);
      room.broadcast('song', [sid, list, id, atkNow(sid, p)]); // 음유시인이 여럿이면 받는 화면이 센 쪽을 고른다 (보호처럼)
      return;
    }
    const b = blessAmount(atkNow(sid, p, 0)); // 축복은 받고 있는 축복을 빼고 셈한다 (이어 걸 때마다 커지지 않게)
    // 더 센 축복이 남아 있는 친구는 그대로 둔다 (약한 힐러가 덮지 않게)
    const list = [sid, ...near(sid, S.range).map(([o]) => o)].filter((o) => (blessNow(o)?.atk ?? 0) <= b.atk);
    for (const o of list) blessOf.set(o, { ...b, from: sid, until: t + S.dur * 1000 });
    room.broadcast('blessed', [sid, list, b]);
  });

  room.onMessage('healGot', (client, m) => {
    const w = pending.get(client.sessionId);
    pending.delete(client.sessionId);
    const n = Math.min(w?.n ?? 0, Number(m)), q = players.get(w?.from), p = players.get(client.sessionId);
    if (!(n > 0) || w.until < now() || !q || !p) return;
    const x = fromCm(p.x), z = fromCm(p.z);
    if (inField(x, z) || inDungeon(x, z)) questHeal(q, n);
    const done = job2Heal(q, n, x, z, q !== p); // 사제 전직 퀘스트
    const c = done && room.clients.find((o) => o.sessionId === w.from);
    if (c) room.job2.tell(c, q, done);
  });

  // 나나 둘레의 파티 친구 가운데 그 패시브를 배운 힐러가 있으면 더할 몫 (여럿이어도 한 번만)
  const aura = (sid, id, key) => ([sid, ...room.party.mates(sid)].some((o) => { const q = players.get(o); return q?.job === SKILLS[id].job && skillList(q.sk).includes(id); }) ? SKILLS[id][key] : 0);
  return {
    xpAdd: (sid) => aura(sid, 'welcome', 'xpAdd'), // 기본 경험치의 이만큼을 더 (환영)
    lootAdd: (sid) => aura(sid, 'hospitality', 'lootAdd'), // 부산물 기본 확률의 이만큼을 더 (환대)
    blessed: (sid) => !!blessNow(sid),
    blesser: (sid) => blessNow(sid)?.from ?? null, // 지금 받고 있는 축복을 건 힐러
    songMove: (sid) => 1 + ((swiftOf.get(sid) ?? 0) > now() ? SKILLS.swiftSong.song.max.move : 0) + ((tuneOf.get(sid) ?? 0) > now() ? JOB2.bard.aura.max.move : 0), // 노래를 듣는 동안 이동을 더 허용하는 배수 (가장 셀 때 값)
    tuned, // 용병 노을의 가락 (server/mercs.js)
    gone(sid) { blessOf.delete(sid); swiftOf.delete(sid); tuneOf.delete(sid); pending.delete(sid); for (const id of CASTS) castAt.delete(`${sid}:${id}`); },
  };
}
