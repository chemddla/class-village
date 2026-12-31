// 화염술사(2차 전직) 동작: 불꽃 폭발 (SKILLS.fireNova, Lv 35) · 플레어 (SKILLS.flare, Lv 40, 파일 끝)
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

// 플레어 (Lv 40): 스태프를 머리 위로 들어 끝으로 작은 원을 그리며 불씨를 맺고 → 앞으로 크게 휘둘러 흩뿌린다 (fire: 불꽃이 흩어짐, client/src/flare.js) → 거둔다
export const FLARE_T = { set: 0.22, gather: 0.72, fire: 0.86, end: 1.3 }; // 초: 다 들어 올림 · 불씨가 다 맺힘 · 흩뿌림 · 끝

ACTIONS.flameFlare = {
  duration: FLARE_T.end, hitAt: FLARE_T.fire / FLARE_T.end, equip: 'flameStaff', rate: 60, rootRate: 40,
  fn(u, P, fx, sec) {
    const { set, gather, fire, end } = FLARE_T;
    const K = (...k) => kf(sec, ...k);
    const up = K([0, 0], [set, 1, 'out'], [gather, 1], [fire, 0, 'in']); // 머리 위로 든 정도
    const sweep = K([gather, 0], [fire, 1, 'in'], [fire + 0.18, 1], [end, 0]); // 앞으로 휘두른 정도
    const full = sm(sec, set, gather) * (sec < gather ? 1 : 0); // 맺힌 만큼
    const turn = sec * 13; // 스태프 끝이 그리는 원
    fx.shoulderIn = 0;
    fx.carry = sec > fire + 0.3; // 거두며 평소 드는 손목으로
    wideStance(P, 0.6 * K([0, 0], [set, 1], [fire + 0.2, 1], [end, 0]));
    crouch(P, 0.2 * up + 0.5 * sweep);
    P['shoulderR.rx'] = -2.45 * up - 1.15 * sweep + Math.sin(turn) * 0.15 * full;
    P['shoulderR.rz'] = -ARM_REST - 0.2 * up + Math.cos(turn) * 0.15 * full + 0.55 * sweep;
    P['elbowR.rx'] = -0.45 * up - 0.2 * sweep;
    P['handR.rx'] = 0.25 * up + 0.5 * sweep;
    P['shoulderL.rx'] = -0.45 * up + 0.45 * sweep; // 왼팔은 균형을 잡다가 휘두를 때 뒤로 뻗는다
    P['shoulderL.rz'] = ARM_REST + 0.3 * up + 0.7 * sweep;
    P['elbowL.rx'] = -0.5 * up - 0.1 * sweep;
    P['spine.rx'] += -0.14 * up + 0.32 * sweep;
    P['spine.ry'] = 0.3 * up - 0.5 * sweep; // 몸을 틀었다가 반대로 돌리며 휘두른다
    P['head.rx'] = -0.22 * up - 0.12 * sweep; // 불씨를 올려다보다가 앞을 본다
    fx.glow = sec < fire ? 0.5 + 1.8 * full : K([fire, 2], [end, 0]);
    fx.charge = sec < fire ? 0.75 * full : 0; // 끝에 맺히는 불씨 (뿌리는 순간 사라진다)
    fx.fire = true;
  },
};
