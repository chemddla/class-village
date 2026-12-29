// 마을 꾸미기 (서버): 마을회관 앞 꾸미기 작업대에서 내 재료·돈으로 꾸밈을 만들면, 그 분류의 빈 첫 자리에 바로 생긴다 (규칙은 shared/decor.js)
// 화면과 주고받는 것:
//   학생 → 서버  decorMake: 꾸밈 id · 또는 [꾸밈 id, 자리 id] (터 바닥처럼 학생이 자리를 고르는 꾸밈)
//   서버 → 학생  decorMade: [꾸밈 id, 자리 id, 쓴 C] (만든 학생에게) · decorNew: [꾸밈 id, 자리 id, 만든 학생 이름] (모두에게)
//                buildNo: 못 만든 까닭 · village: 마을 상태 전체 (v.decor 가 들어 있다)
import { fromCm, XP } from '../shared/world.js';
import { MONEY_MAX } from '../shared/shop.js';
import { takeMats, buildLevel } from '../shared/ages.js';
import { DECOR_BY_ID, SPOT_BY_ID, PICK_CATS, cannotDecor, decorPrice, freeSpot, yardName, decorCost, yardStepName } from '../shared/decor.js';
import { hallDeskNear } from '../shared/house.js';
import { checkQuest } from './shop.js';
import { ro } from '../shared/josa.js';

const GAP = 400; // 너무 빠른 연속 만들기는 무시 (ms)
export const DECOR_XP = XP.give; // 재료 1개당 경험치 (마을 공사와 같음)

export function setupDecor(room, v, share) {
  room.onMessage('decorMake', (client, msg) => {
    const p = room.state.players.get(client.sessionId);
    const [kind, pick] = Array.isArray(msg) ? msg : [msg, null];
    if (!p || typeof kind !== 'string' || !Object.hasOwn(DECOR_BY_ID, kind)) return;
    if (pick !== null && (typeof pick !== 'string' || !Object.hasOwn(SPOT_BY_ID, pick))) return;
    const now = Date.now();
    if (now - (client.userData?.decorAt ?? 0) < GAP) return;
    client.userData = { ...client.userData, decorAt: now };
    const no = (why) => client.send('buildNo', why);
    if (buildLevel(v, 'townhall') < 1) return no('마을회관이 Lv1이 되면 꾸미기 작업대가 생겨요');
    if (!hallDeskNear(fromCm(p.x), fromCm(p.z), 2.2)) return no('마을회관 안 창구에 더 가까이 가 봐요'); // 긴 창구 어디 앞에서든 (shared/house.js)
    const shop = buildLevel(v, 'shop');
    const built = (id) => buildLevel(v, id), picked = PICK_CATS.has(DECOR_BY_ID[kind].cat);
    // 고른 자리는 서버가 다시 본다: 있나 · 분류가 맞나 · 건물이 섰나 · 비었나 (둘이 같이 고르면 먼저 온 쪽이 깔고, 뒤엣사람은 재료·돈이 안 빠진 채 까닭만)
    const why = cannotDecor(kind, { bag: p.bag, hall: buildLevel(v, 'townhall'), shop, money: p.c ?? 0, decor: v.decor, built, spot: picked ? pick : undefined });
    if (why) return no(why);
    const spot = picked ? SPOT_BY_ID[pick] : freeSpot(v.decor, kind, buildLevel(v, 'townhall'), built);
    const cost = decorPrice(kind, shop);
    p.c = Math.max(0, Math.min(MONEY_MAX, (p.c ?? 0) - cost));
    const used = takeMats(p.bag, decorCost(kind, spot));
    const name = p.name.slice(0, 12);
    v.decor[spot.id] = [kind, name];
    p.xp += used * DECOR_XP;
    checkQuest(p);
    client.send('decorMade', [kind, spot.id, cost]);
    room.broadcast('decorNew', [kind, spot.id, name]);
    room.news?.('decor', { w: name, s: `${yardName(spot) ? `${yardName(spot)} 앞을` : '마을을'} ${ro(yardStepName(kind, spot))}` });
    if (picked) console.log(`[꾸미기] ${name} → ${yardName(spot)} 터에 ${yardStepName(kind, spot)}`);
    share();
  });
}
