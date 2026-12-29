// 학급 기부함 (서버): 광장 기부함 앞에서 돈을 내고, 목표가 차면 반 모두에게 마을 잔치 (규칙은 shared/donate.js)
// 화면과 주고받는 것:
//   학생 → 서버  donate: 낼 돈 (기부함 가까이에서)
//   서버 → 학생  donate: v.donate (바뀔 때마다 모두에게) · feast: [끝나는 시각, 몇 번째 잔치] 잔치가 막 열림 (모두에게) · donateOk: 낸 돈 (낸 학생에게) · buildNo: 못 낸 까닭
import { stBump, stMax } from '../shared/title.js';
import { fromCm } from '../shared/world.js';
import { SHOP_REACH } from '../shared/shop.js';
import { DONATE, cannotDonate, feastReady, startFeast, feastOn } from '../shared/donate.js';

const GAP = 250; // 너무 빠른 연속 내기는 무시 (ms)

export function setupDonate(room, v, save) {
  const tell = () => { room.broadcast('donate', v.donate); save(); };
  // 목표가 찼고 잔치 중이 아니면 연다 (내는 순간 · 잔치가 끝날 때)
  const tryFeast = () => {
    if (!feastReady(v.donate)) return false;
    startFeast(v.donate, Date.now());
    room.broadcast('feast', [v.donate.until, v.donate.n]);
    room.news?.('feast', { n: v.donate.n });
    return true;
  };
  tryFeast(); // 서버가 꺼진 동안 잔치가 끝났고 다음 몫이 차 있으면
  let wasOn = feastOn(v.donate);
  // 잔치가 끝났는지 10초마다: 끝났으면 모두에게 알리고, 다음 몫이 차 있으면 바로 다음 잔치
  room.clock.setInterval(() => {
    const on = feastOn(v.donate);
    if (wasOn && !on) { tryFeast(); tell(); }
    wasOn = feastOn(v.donate);
  }, 10000); // room.clock 이라 방이 닫히면 같이 멈춘다

  room.onMessage('donate', (client, m) => {
    const p = room.state.players.get(client.sessionId);
    const now = Date.now();
    if (!p || now - (client.userData?.donateAt ?? 0) < GAP) return;
    client.userData = { ...client.userData, donateAt: now };
    const no = (why) => client.send('buildNo', why);
    if (Math.hypot(fromCm(p.x) - DONATE.x, fromCm(p.z) - DONATE.z) > SHOP_REACH + 0.8) return no('기부함에 더 가까이 가 봐요');
    const n = Math.floor(Number(m));
    const why = cannotDonate(n, p.c ?? 0);
    if (why) return no(why);
    p.c -= n;
    stBump(p, 'donTotal', n); // 칭호 기록: 모두 · 한 번에 가장 많이 · 내 돈으로 잔치가 열림
    stMax(p, 'donBig', n);
    const feastBefore = feastOn(v.donate);
    const name = String(p.name || '이름 없음').slice(0, 20);
    v.donate.by[name] = (v.donate.by[name] ?? 0) + n;
    v.donate.c += n;
    client.send('donateOk', n);
    tryFeast();
    if (!feastBefore && feastOn(v.donate)) stBump(p, 'donFeast');
    wasOn = feastOn(v.donate);
    tell();
  });
}
