// 아이스 니들 (빙결술사 Lv 40) 의 때: 동작(villager/frost-actions.js)과 가시 그림(ice-needle.js)이 함께 읽는다
import { SKILLS } from '../../shared/world.js';

const S = SKILLS.iceNeedle, START = 0.15; // 첫 가시가 맺히는 때 (초)
// 초: 첫 가시 · 일제히 날림 (마지막 가시가 맺히고 hold 초 뒤) · 끝
export const NEEDLE_T = { start: START, fire: START + (S.count - 1) * S.gap + S.hold, end: START + (S.count - 1) * S.gap + S.hold + 0.45 };
// 동작이 sec 초 흘렀을 때 맺혀 있는 가시 수
export const needlesAt = (sec) => Math.min(S.count, sec < START ? 0 : Math.floor((sec - START) / S.gap + 1e-9) + 1);
