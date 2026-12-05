// 마을 꾸미기 (서버): 마을회관 앞 꾸미기 작업대에서 내 재료·돈으로 꾸밈을 만들면, 그 분류의 빈 첫 자리에 바로 생긴다 (규칙은 shared/decor.js)
// 화면과 주고받는 것:
//   학생 → 서버  decorMake: 꾸밈 id
//   서버 → 학생  decorMade: [꾸밈 id, 자리 id, 쓴 C] (만든 학생에게) · decorNew: [꾸밈 id, 자리 id, 만든 학생 이름] (모두에게)
//                buildNo: 못 만든 까닭 · village: 마을 상태 전체 (v.decor 가 들어 있다)
import { fromCm, XP } from '../shared/world.js';
import { SHOP_REACH, MONEY_MAX } from '../shared/shop.js';
import { pickMat, buildLevel } from '../shared/ages.js';
import { DECOR_BY_ID, DECOR_BENCH, cannotDecor, decorPrice, freeSpot } from '../shared/decor.js';
import { checkQuest } from './shop.js';

const GAP = 400; // 너무 빠른 연속 만들기는 무시 (ms)
export const DECOR_XP = XP.give; // 재료 1개당 경험치 (마을 공사와 같음)

export function setupDecor(room, v, share) {
  room.onMessage('decorMake', (client, kind) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof kind !== 'string' || !Object.hasOwn(DECOR_BY_ID, kind)) return;
    const now = Date.now();
    if (now - (client.userData?.decorAt ?? 0) < GAP) return;
    client.userData = { ...client.userData, decorAt: now };
    const no = (why) => client.send('buildNo', why);
    if (buildLevel(v, 'townhall') < 1) return no('마을회관이 Lv1이 되면 꾸미기 작업대가 생겨요');
    if (Math.hypot(fromCm(p.x) - DECOR_BENCH.x, fromCm(p.z) - DECOR_BENCH.z) > SHOP_REACH + 0.8) return no('꾸미기 작업대에 더 가까이 가 봐요');
    const shop = buildLevel(v, 'shop');
    const why = cannotDecor(kind, { bag: p.bag, hall: buildLevel(v, 'townhall'), shop, money: p.c ?? 0, decor: v.decor });
    if (why) return no(why);
    const spot = freeSpot(v.decor, kind);
    const cost = decorPrice(kind, shop);
    p.c = Math.max(0, Math.min(MONEY_MAX, (p.c ?? 0) - cost));
    let used = 0;
    for (const [mat, k] of Object.entries(DECOR_BY_ID[kind].cost)) {
      for (const [item, t] of pickMat(p.bag, mat, k)) {
        const left = (p.bag.get(item) ?? 0) - t;
        if (left > 0) p.bag.set(item, left); else p.bag.delete(item);
        used += t;
      }
    }
    const name = p.name.slice(0, 12);
    v.decor[spot.id] = [kind, name];
    p.xp += used * DECOR_XP;
    checkQuest(p);
    client.send('decorMade', [kind, spot.id, cost]);
    room.broadcast('decorNew', [kind, spot.id, name]);
    share();
  });
}
