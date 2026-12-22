// 힐러 스킬의 양: 회복량과 축복 수치는 모두 힐러의 십자가 공격력에 비례한다 (서버가 정하고, 화면은 설명에 보여 줄 때 쓴다)
import { SKILLS, WEAPON_MULT, abilitiesOf, statsOf, swingAs, weaponAtk } from './world.js';
import { enhAtk } from './forge.js';

export const CROSS_TOOL = 'woodCross';
export const isCross = (tool) => swingAs(tool) === CROSS_TOOL; // 힐·축복을 쓸 수 있는 무기: 십자가와 힐러 2차 무기 셋
// 십자가 한 대 공격력 (client/src/main.js atkOf 와 같은 식): 레벨 스텟 + 강화 + extra(받고 있는 축복), 여기에 무기 배수
// tool: 손에 든 무기 (공격력·강화는 그 무기 것). 무기 배수는 2차 무기도 늘 십자가 것: 세게 치는 무기가 더 많이 낫게 하지 않도록
export function crossAtk(lv, { sk = [], up = [], en = {}, extra = 0, tool = CROSS_TOOL } = {}) {
  const ab = abilitiesOf(statsOf(lv, 'healer'), lv, 'healer', sk);
  return (ab.attack.int + weaponAtk(tool, up) + enhAtk(tool, up, en[tool]) + extra) * ab.dmg * WEAPON_MULT[CROSS_TOOL];
}
export const healAmount = (atk) => Math.max(1, Math.round(atk * SKILLS.heal.heal));
// 축복이 더해 주는 양 { hp 최대 체력, atk 공격력 (무기 배수를 곱하기 전에 더함), def 방어력 }
export function blessAmount(atk) {
  const B = SKILLS.bless.buff;
  return { hp: Math.round(atk * B.hp), atk: Math.round(atk * B.atk * 10) / 10, def: Math.round(atk * B.def * 10) / 10 };
}
