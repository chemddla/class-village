// 도발 (기사 Lv 40, SKILLS.taunt) 서버: 기사 화면이 고른 몬스터를 모두에게 알린다. 레이드 보스는 서버가 움직이므로 여기서 바로 표적을 바꾼다
// 화면에서 받는 것: 'taunt' [몬스터 id, …] · 화면으로 보내는 것: 'taunt' [기사 sid, [몬스터 id, …]] (쓴 기사 빼고 모두에게. 몬스터를 맡은 화면이 표적을 바꾼다: client/src/monsters/taunt.js)
import { SKILLS, TOOLS, knowsSkill, levelOf } from '../shared/world.js';
import { RAID_ID } from '../shared/raid.js';
import { skillList } from './shop.js';

const S = SKILLS.taunt;
const COOL_SLACK = 0.8; // 통신이 밀린 만큼은 봐준다 (server/healer.js 와 같다)
const MAX = 80; // 한 번에 받는 몬스터 수

export function setupTaunt(room, monId, now = Date.now) {
  const castAt = new Map(); // sid → 마지막으로 쓴 때
  room.onMessage('taunt', (client, ids) => {
    const sid = client.sessionId, p = room.state.players.get(sid);
    if (!p || p.cuff || !Array.isArray(ids)) return;
    if (p.job !== S.job || !knowsSkill('taunt', skillList(p.sk), p.job, levelOf(p.xp).lv, p.j2) || !S.weapons[TOOLS[p.t]]) return;
    const t = now();
    if (t - (castAt.get(sid) ?? -Infinity) < S.cool * 1000 * COOL_SLACK) return;
    castAt.set(sid, t);
    const list = [...new Set(ids.slice(0, MAX).map(monId).filter(Boolean))].filter((id) => id !== RAID_ID || room.raid.taunt(sid, S.dur));
    if (list.length) room.broadcast('taunt', [sid, list], { except: client });
  });
  return { gone(sid) { castAt.delete(sid); } };
}
