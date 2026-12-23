// 화염술사(2차 전직) 동작: 불꽃 폭발 (SKILLS.fireNova, Lv 35)
// 두 손으로 스태프를 몸 앞에 세워 쥐고 웅크리며 마나를 응축한다(부르르) → 몸을 펴며 번쩍 들었다가 → 불덩이가 맺힌 끝을 땅에 내리꽂는다(fire: 폭발) → 일어선다
import { ACTIONS, POSE, ARM_REST } from './actions.js';

const { kf, crouch, wideStance, sm } = POSE;
export const NOVA_T = { set: 0.28, charge: 1.05, lift: 1.2, fire: 1.3, end: 1.95 }; // 초: 자세 잡기 · 다 모음 · 다 듦 · 찍음 · 끝

ACTIONS.fireNova = {
  duration: NOVA_T.end, hitAt: NOVA_T.fire / NOVA_T.end, equip: 'flameStaff', rate: 60, rootRate: 40,
  fn(u, P, fx, sec) {
    const { set, charge, lift, fire, end } = NOVA_T;
    const K = (...k) => kf(sec, ...k);
    const hold = K([0, 0], [set, 1, 'out'], [charge, 1], [lift - 0.02, 0]); // 앞에 세워 쥐고 모으는 자세
    const up = K([charge, 0], [lift, 1, 'out'], [fire - 0.03, 0, 'in']); // 번쩍 든 정도
    const down = K([lift, 0], [fire - 0.03, 1, 'in'], [fire + 0.3, 1], [end, 0]); // 찍어 누른 정도
    const full = sm(sec, set, charge) * (sec < charge ? 1 : 0); // 모은 만큼
    const shake = Math.sin(sec * 72) * full;
    fx.shoulderIn = 0;
    fx.carry = sec > fire + 0.35; // 일어서며 평소 드는 손목으로
    crouch(P, 0.75 * K([0, 0], [set, 0.35], [charge, 1], [lift, 0]) + 0.85 * down);
    wideStance(P, 0.8 * K([0, 0], [set, 1], [fire + 0.35, 1], [end, 0]));
    P['root.py'] = K([charge + 0.04, 0], [lift, 0.07], [fire, 0]); // 살짝 떠올랐다가 온몸으로 찍는다
    // 오른팔: 앞에 세움 → 머리 옆 위로 → 끝의 불덩이를 발 앞 땅에 내리꽂기 (손목을 꺾어 끝이 아래로)
    P['shoulderR.rx'] = -0.55 * hold - 2.1 * up - 0.5 * down + shake * 0.03;
    P['elbowR.rx'] = -1.0 * hold - 0.4 * up - 0.15 * down;
    P['handR.rx'] = 0.2 * hold + 0.3 * up + 0.5 * down;
    P['shoulderR.rz'] = -ARM_REST + (ARM_REST - 0.12) * hold - 0.45 * up + (ARM_REST - 0.2) * down;
    // 왼팔: 스태프를 함께 쥐었다가, 찍는 순간 뒤로 활짝 펼친다
    P['shoulderL.rx'] = -0.53 * hold - 1.2 * up + 0.5 * down;
    P['elbowL.rx'] = -1.05 * hold - 0.3 * up - 0.15 * down;
    P['shoulderL.rz'] = ARM_REST - (ARM_REST - 0.14) * hold + 0.2 * up + 0.75 * down;
    P['spine.rx'] += 0.12 * hold * full - 0.2 * up + 0.4 * down + shake * 0.012;
    P['head.rx'] = 0.18 * hold - 0.15 * up - 0.3 * down; // 모을 땐 불씨를 내려다보고, 찍고는 앞을 노려본다
    fx.glow = sec < fire ? 0.5 + 2.2 * full : K([fire, 2.4], [end, 0]);
    fx.charge = sec < charge ? 1.25 * full : K([charge, 1.25], [fire - 0.02, 1.35], [fire, 0]); // 끝에 부푸는 불덩이 (찍는 순간 사라지며 폭발)
    fx.fire = true;
  },
};
