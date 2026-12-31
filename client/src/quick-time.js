// 퀵로딩이 켜졌는지·과열인지 (캐릭터의 quickUntil(ms) 하나로 정한다. 보이는 것은 quick-load.js)
import { SKILLS } from '../../shared/world.js';

const HEAT = SKILLS.quickLoad.heat * 1000;
export const quickOn = (c, now = performance.now()) => (c?.quickUntil ?? 0) > now;
export const heatOn = (c, now = performance.now()) => !!c?.quickUntil && !quickOn(c, now) && now < c.quickUntil + HEAT;
export const heatUntil = (c, now = performance.now()) => (heatOn(c, now) ? c.quickUntil + HEAT : 0);
