// 가차샵 인형뽑기 (서버): 판을 시작하면 돈을 받고 그 학생 앞 기계의 인형 배치를 보낸다. 집게를 내린 자리로 결과를 정한다 (화면은 그대로 보여 주기만)
// 기계 안 인형 배치는 학생마다 · 기계마다 따로 (나가면 잊는다) · 규칙은 shared/gacha.js
// 화면에서 받는 것: 'clawStart' 기계 번호 → 'clawGo' [기계 번호, 배치, 레벨] 또는 'shopNo' 까닭
//                   'clawDrop' [x, z] → 'clawRes' { r, i, id, at, k, lay, n }
import { GACHA_PRICE, CLAW_TIME, clawLayout, clawDrop, DOLL_BY_ID } from '../shared/gacha.js';
import { GACHA_LOT, roomAt, clawMachineNear } from '../shared/house.js';
import { buildLevel } from '../shared/ages.js';
import { bagRoom } from '../shared/shop.js';
import { fromCm } from '../shared/world.js';

const REACH = 1.4; // 기계 앞에서 이만큼(m) 안 (화면은 0.9 · 움직이는 사이 어긋남을 봐줌)

export function setupGacha(room) {
  const lays = new Map(); // sid → [기계 0 배치, 기계 1 배치]
  const playing = new Map(); // sid → { m: 기계 번호, t: 시작 시각 (ms) }
  room.onMessage('clawStart', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    const old = playing.get(client.sessionId);
    if (!p || (m !== 0 && m !== 1) || (old && Date.now() - old.t < (CLAW_TIME + 15) * 1000)) return; // 판을 하다 말고 잊은 것은 시간이 지나면 새로 할 수 있다
    const lv = buildLevel(room.village, 'gacha');
    if (lv < 1) { client.send('shopNo', '가차샵이 아직 없어요. 가구 공방 남쪽 가차샵 터 표지판에서 X를 눌러 다 같이 지어요'); return; }
    const x = fromCm(p.x), z = fromCm(p.z);
    if (roomAt(x, z) !== GACHA_LOT || clawMachineNear(x, z, REACH) !== m) { client.send('shopNo', '인형뽑기 기계 바로 앞에서 해요'); return; }
    if ((p.c ?? 0) < GACHA_PRICE) { client.send('shopNo', `돈이 모자라요. 한 판에 ${GACHA_PRICE}원이에요`); return; }
    if (bagRoom(p.bag, 'plushBunny', p.bl) <= 0) { client.send('shopNo', '가방이 꽉 찼어요. 인형을 넣을 자리를 비우고 해요'); return; }
    p.c -= GACHA_PRICE;
    const mine = lays.get(client.sessionId) ?? [null, null];
    mine[m] ??= clawLayout(lv);
    lays.set(client.sessionId, mine);
    playing.set(client.sessionId, { m, t: Date.now() });
    client.send('clawGo', [m, mine[m], lv]);
  });
  room.onMessage('clawDrop', (client, at) => {
    const p = room.state.players.get(client.sessionId), pl = playing.get(client.sessionId);
    if (!p || !pl) return;
    playing.delete(client.sessionId);
    const [x, z] = Array.isArray(at) ? at.map(Number) : [0, 0];
    const lay = lays.get(client.sessionId)[pl.m];
    const late = Date.now() - pl.t > (CLAW_TIME + 10) * 1000; // 시간이 한참 지났으면 (창을 띄워 두고 잊음) 가운데에 내린 셈
    const res = clawDrop(lay, late || !Number.isFinite(x) ? 0 : x, late || !Number.isFinite(z) ? 0 : z, buildLevel(room.village, 'gacha'));
    if (res.r === 'win') {
      if (bagRoom(p.bag, res.id, p.bl) > 0) p.bag.set(res.id, (p.bag.get(res.id) ?? 0) + 1);
      res.n = Math.min(65535, (p.dex.get(res.id) ?? 0) + 1); // 도감: 이 인형을 뽑은 수
      p.dex.set(res.id, res.n);
    }
    client.send('clawRes', { ...res, lay, name: DOLL_BY_ID[res.id]?.name ?? '' });
  });
  return { gone: (sid) => { lays.delete(sid); playing.delete(sid); } };
}
