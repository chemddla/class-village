// 음유시인 하프 동작: 하프는 몸통에 붙어 있고(healer2-gear.js woodHarp) 두 팔을 하프 자리에 맞춘다
// 왼팔은 거의 모든 동작에서 하프를 감싸 안고(equipment.js woodHarp.armL), 오른손은 줄 위에 얹는다. 관절 각도는 손이 하프에 닿게 푼 값
import { ACTIONS } from './actions.js';
import { POUND } from './healer-actions.js';

const HARP_HAND = { 'shoulderR.rx': -0.28, 'shoulderR.ry': 1.12, 'shoulderR.rz': -0.5, 'elbowR.rx': -1.38, 'handR.rx': 0.05, 'handR.rz': 0.01 }; // 오른손: 줄 위
// 줄을 훑는다 (k -1 ~ 1: 안쪽 ~ 바깥쪽)
const sweep = (P, k) => { P['elbowR.rx'] += k * 0.13; P['shoulderR.ry'] += k * 0.1; P['handR.rx'] += k * 0.22; };

ACTIONS.harpIdle = function harpIdle(t, P, fx) {
  ACTIONS.idle(t, P, fx);
  Object.assign(P, HARP_HAND);
  const u = t % 3.2;
  if (u < 1.2) sweep(P, Math.sin((u / 1.2) * Math.PI * 2) * Math.sin((u / 1.2) * Math.PI)); // 3초마다 한 번 가볍게
};
// 걷기·달리기도 두 손으로 안은 채 (다리·몸통만 평소대로)
for (const [name, base] of [['harpWalk', 'walk'], ['harpRun', 'run']]) ACTIONS[name] = (t, P, fx) => { ACTIONS[base](t, P, fx); Object.assign(P, HARP_HAND); };

// 기본 공격 (임시): 십자가 내려찍기와 같은 박자로 줄을 크게 뜯는다. 소리 물결을 쏘는 '울림'을 만들면 바꾼다 (docs/2차_전직_힐러_설계.md 2-2)
function strum(T, from) {
  return {
    duration: T.end, hitAt: T.hit / T.end, equip: 'woodCross',
    fn(u, P, fx) {
      const s = u * T.end, ease = (a, b) => { const k = Math.min(1, Math.max(0, (s - a) / (b - a))); return k * k * (3 - 2 * k); };
      ACTIONS.idle(0, P, fx);
      Object.assign(P, HARP_HAND);
      const back = ease(T.next, T.end), pull = ease(0, T.up), hit = ease(T.hold, T.hit); // 안쪽으로 당겼다가 → 바깥으로 훑는다
      sweep(P, ((from * (1 - pull) - 1.3 * pull) * (1 - hit) + 1.8 * hit) * (1 - back));
      P['spine.rx'] = (P['spine.rx'] ?? 0) + (0.1 * hit - 0.05 * pull) * (1 - back);
      P['spine.ry'] = (P['spine.ry'] ?? 0) + (0.16 * hit - 0.1 * pull) * (1 - back);
      P['head.ry'] = -P['spine.ry'] * 0.8;
    },
  };
}
ACTIONS.harpStrum1 = strum(POUND.FIRST, 0);
ACTIONS.harpStrum2 = strum(POUND.LOOP, 1.8);
ACTIONS.harpStrum3 = strum(POUND.LOOP, 1.8);
