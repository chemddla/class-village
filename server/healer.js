// 힐러 (서버): 힐·축복을 파티 친구에게 전하고, 환영·환대로 더할 몫을 알려 준다 (수치는 shared/healer.js · SKILLS)
// 학생 체력은 그 학생 화면이 세므로, 서버는 누구에게 얼마인지만 정해 알리고 화면이 자기 체력에 더한다
// 화면에서 받는 것: 'healer' 'heal' | 'bless' (십자가·힐러 2차 무기를 든 순간) · 'healGot' 실제로 찬 체력 (환영 퀘스트용)
// 화면으로 보내는 것: 'healed' [힐러 sid, [[sid, 회복량], …]] · 'blessed' [힐러 sid, [sid, …], { hp, atk, def }] (둘 다 모두에게: 빛 효과를 함께 본다)
import { SKILLS, TOOLS, fromCm, inField, knowsSkill, levelOf, upList } from '../shared/world.js';
import { inDungeon } from '../shared/dungeon.js';
import { enhOf } from '../shared/forge.js';
import { isCross, crossAtk, healAmount, blessAmount } from '../shared/healer.js';
import { skillList, questHeal } from './shop.js';

const COOL_SLACK = 0.8; // 통신이 밀린 만큼은 봐준다 (다시 쓰기까지의 이만큼은 지나야 함)
const GOT_TIME = 5000; // 회복했다는 답을 기다리는 시간 (ms)

export function setupHealer(room, now = Date.now) {
  const castAt = new Map(); // 'sid:스킬' → 마지막으로 쓴 때
  const blessOf = new Map(); // sid → { until, hp, atk, def } (받고 있는 축복)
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

  room.onMessage('healer', (client, id) => {
    const sid = client.sessionId;
    const p = players.get(sid);
    if (!p || p.cuff || (id !== 'heal' && id !== 'bless')) return;
    const S = SKILLS[id], sk = skillList(p.sk), lv = levelOf(p.xp).lv, t = now();
    if (p.job !== S.job || !knowsSkill(id, sk, p.job, lv, p.j2) || !isCross(TOOLS[p.t])) return;
    if (t - (castAt.get(`${sid}:${id}`) ?? -Infinity) < S.cool * 1000 * COOL_SLACK) return;
    castAt.set(`${sid}:${id}`, t);
    const power = { sk, up: upList(p.up), en: enhOf(p.en), tool: TOOLS[p.t] };
    if (id === 'heal') {
      const n = healAmount(crossAtk(lv, { ...power, extra: blessNow(sid)?.atk ?? 0 })); // 축복을 받은 동안은 회복량도 는다
      const mate = near(sid, S.range).sort((a, b) => room.party.hp(a[0]) - room.party.hp(b[0]) || a[1] - b[1])[0];
      const list = [sid, ...(mate ? [mate[0]] : [])];
      for (const o of list) pending.set(o, { from: sid, n, until: t + GOT_TIME });
      room.broadcast('healed', [sid, list.map((o) => [o, n])]);
      return;
    }
    const b = blessAmount(crossAtk(lv, power)); // 축복은 받고 있는 축복을 빼고 셈한다 (이어 걸 때마다 커지지 않게)
    // 더 센 축복이 남아 있는 친구는 그대로 둔다 (약한 힐러가 덮지 않게)
    const list = [sid, ...near(sid, S.range).map(([o]) => o)].filter((o) => (blessNow(o)?.atk ?? 0) <= b.atk);
    for (const o of list) blessOf.set(o, { ...b, until: t + S.dur * 1000 });
    room.broadcast('blessed', [sid, list, b]);
  });

  room.onMessage('healGot', (client, m) => {
    const w = pending.get(client.sessionId);
    pending.delete(client.sessionId);
    const n = Math.min(w?.n ?? 0, Number(m)), q = players.get(w?.from), p = players.get(client.sessionId);
    if (!(n > 0) || w.until < now() || !q || !p) return;
    const x = fromCm(p.x), z = fromCm(p.z);
    if (inField(x, z) || inDungeon(x, z)) questHeal(q, n);
  });

  // 나나 둘레의 파티 친구 가운데 그 패시브를 배운 힐러가 있으면 더할 몫 (여럿이어도 한 번만)
  const aura = (sid, id, key) => ([sid, ...room.party.mates(sid)].some((o) => { const q = players.get(o); return q?.job === SKILLS[id].job && skillList(q.sk).includes(id); }) ? SKILLS[id][key] : 0);
  return {
    xpAdd: (sid) => aura(sid, 'welcome', 'xpAdd'), // 기본 경험치의 이만큼을 더 (환영)
    lootAdd: (sid) => aura(sid, 'hospitality', 'lootAdd'), // 부산물 기본 확률의 이만큼을 더 (환대)
    blessed: (sid) => !!blessNow(sid),
    gone(sid) { blessOf.delete(sid); pending.delete(sid); castAt.delete(`${sid}:heal`); castAt.delete(`${sid}:bless`); },
  };
}
