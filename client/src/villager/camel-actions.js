// 낙타 타기: 두 다리를 벌리고 앉아 고삐를 쥔다. 낙타의 걸음에 맞춰 몸이 흔들린다 (낙타는 client/src/camel.js)
import { ACTIONS } from './actions.js';

// character.js 가 그 캐릭터 것으로 채워 준다: k 0 서 있음 ~ 1 달림 · ph 걸음 (rad)
export const RIDE = { k: 0, ph: 0 };
export const SEAT = 0.6; // 안장 높이 (주민 크기, 게임에서는 1.7배)

ACTIONS.camelRide = { equip: 'none', loop(t, P) {
  const { k, ph } = RIDE, bob = Math.sin(ph * 2);
  P['root.py'] = SEAT + bob * 0.014 * k;
  P['pelvis.py'] = 0.012;
  P['pelvis.rx'] = 0.05 * k;
  for (const [s, m] of [['R', 1], ['L', -1]]) {
    P[`hip${s}.rx`] = -1.02;
    P[`hip${s}.rz`] = -m * 0.62; // 낙타 배를 두른다
    P[`knee${s}.rx`] = 0.95 + bob * 0.06 * k;
    P[`foot${s}.rx`] = -0.15;
    P[`shoulder${s}.rx`] = -0.72 + bob * 0.07 * k; // 고삐
    P[`shoulder${s}.rz`] = m * 0.12;
    P[`elbow${s}.rx`] = -0.75;
  }
  P['spine.rx'] = 0.1 * k + Math.sin(ph * 2 + 0.7) * 0.05 * k + Math.sin(t * 1.4) * 0.015;
  P['spine.rz'] = Math.sin(ph) * 0.045 * k;
  P['head.rx'] = -0.08 * k - Math.sin(ph * 2 + 0.7) * 0.04 * k;
  P['head.rz'] = Math.sin(t * 1.1) * 0.04 * (1 - k);
} };
