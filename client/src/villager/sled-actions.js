// 썰매 타기: 다리를 앞으로 뻗고 앉아 줄을 쥔다. 빨리 미끄러질수록 몸을 뒤로 젖힌다 (썰매는 client/src/sled.js)
import { ACTIONS } from './actions.js';

// character.js 가 그 캐릭터 것으로 채워 준다: k 0 서 있음 ~ 1 내리막 · lean 옆으로 기울기
export const SLEDDING = { k: 0, lean: 0 };

ACTIONS.sledRide = { equip: 'none', loop(t, P) {
  const { k, lean } = SLEDDING, rattle = Math.sin(t * 23) * 0.004 * k;
  P['root.py'] = -0.062 + rattle; // 엉덩이가 썰매 널(약 0.25m)에 닿는 높이
  P['pelvis.py'] = 0.012;
  for (const [s, m] of [['R', 1], ['L', -1]]) {
    P[`hip${s}.rx`] = -1.48;
    P[`hip${s}.rz`] = -m * 0.1;
    P[`knee${s}.rx`] = 0.3 + k * 0.12;
    P[`foot${s}.rx`] = -0.35;
    P[`shoulder${s}.rx`] = -0.85 + k * 0.2; // 줄
    P[`shoulder${s}.rz`] = m * 0.1;
    P[`elbow${s}.rx`] = -0.55 - k * 0.25;
  }
  P['spine.rx'] = -0.06 - 0.16 * k + Math.sin(t * 1.4) * 0.015;
  P['spine.rz'] = -lean * 0.25;
  P['head.rx'] = 0.1 * k;
  P['head.rz'] = -lean * 0.15 + Math.sin(t * 1.1) * 0.04 * (1 - k);
} };
