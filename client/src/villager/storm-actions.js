// 전격술사(2차 전직) 동작: 방전 (SKILLS.discharge, Lv 35)
// 무릎을 굽히고 두 팔을 가슴 앞에 엇갈려 움츠리며 전기를 모은다(부르르) → 팔다리를 활짝 펴며 터뜨린다(fire). 물결이 나갈 때마다 몸이 움찔한다 → 팔을 내린다
import { SKILLS } from '../../../shared/world.js';
import { ACTIONS, POSE, ARM_REST } from './actions.js';

const { kf, crouch, wideStance, sm } = POSE;
export const DISCHARGE_T = { set: 0.22, charge: 0.7, fire: 0.85, end: 1.6 }; // 초: 움츠림 · 다 모음 · 첫 물결 · 끝

ACTIONS.bandDischarge = {
  duration: DISCHARGE_T.end, hitAt: DISCHARGE_T.fire / DISCHARGE_T.end, equip: 'staff', rate: 60, rootRate: 40,
  fn(u, P, fx, sec) {
    const { set, charge, fire, end } = DISCHARGE_T, { hits, gap } = SKILLS.discharge;
    const K = (...k) => kf(sec, ...k);
    const last = fire + gap * (hits - 1);
    const curl = K([0, 0], [set, 0.85, 'out'], [charge, 1], [fire - 0.02, 0, 'in']); // 움츠린 정도
    const open = K([charge + 0.02, 0], [fire, 1, 'out'], [last + 0.14, 1], [end, 0]); // 활짝 편 정도
    const full = sm(sec, set * 0.5, charge) * (sec < charge ? 1 : 0); // 모은 만큼
    let kick = 0; // 물결마다 움찔
    for (let i = 0; i < hits; i++) { const s = sec - fire - gap * i; if (s >= 0 && s < gap) kick = 1 - s / gap; }
    const buzz = Math.sin(sec * 90) * 0.03 + Math.sin(sec * 57) * 0.02;
    const shake = buzz * (full + 0.8 * open);
    fx.shoulderIn = 0;
    crouch(P, 0.95 * curl + 0.22 * open * (0.4 + 0.6 * kick));
    wideStance(P, 0.35 * curl + open);
    P['root.py'] = K([charge + 0.02, 0], [fire, 0.05, 'out'], [fire + 0.12, 0, 'in']); // 터지는 힘에 살짝 떠오른다
    // 두 팔: 가슴 앞에 엇갈림 → 옆으로 활짝, 손바닥을 편다
    for (const [s, m] of [['R', 1], ['L', -1]]) {
      P[`shoulder${s}.rx`] = (-0.95 + (m > 0 ? 0 : -0.12)) * curl - 0.35 * open + shake;
      P[`shoulder${s}.rz`] = m * (-ARM_REST + (ARM_REST + 0.42) * curl - (1.0 + 0.16 * kick) * open) + shake * 0.6;
      P[`elbow${s}.rx`] = -1.5 * curl - 0.12 * open;
      P[`hand${s}.rx`] = -0.2 * curl - 0.45 * open;
    }
    P['spine.rx'] = (P['spine.rx'] ?? 0) + 0.3 * curl - (0.16 + 0.07 * kick) * open + shake * 0.3;
    P['head.rx'] = 0.3 * curl - 0.14 * open; // 모을 땐 고개를 숙이고, 터뜨리며 든다
    fx.glow = 0;
    fx.charge = sec < fire ? 0.3 + 1.4 * full : (1.3 + 0.5 * kick) * open; // 팔찌 사이 전기
  },
};
