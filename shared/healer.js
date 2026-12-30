// 힐러 스킬의 양: 회복량과 축복 수치는 모두 힐러의 십자가 공격력에 비례한다 (서버가 정하고, 화면은 설명에 보여 줄 때 쓴다)
import { JOB2, SKILLS, WEAPON_MULT, abilitiesOf, statsOf, swingAs, weaponAtk } from './world.js';
import { enhAtk } from './forge.js';

export const CROSS_TOOL = 'woodCross';
export const isCross = (tool) => swingAs(tool) === CROSS_TOOL; // 십자가 동작으로 치는 무기: 십자가와 힐러 2차 무기 셋 (힐·축복은 십자가로만: SKILLS 의 weapons)
// 십자가 한 대 공격력 (client/src/main.js atkOf 와 같은 식): 레벨 스텟 + 강화 + extra(받고 있는 축복), 여기에 무기 배수
// tool: 손에 든 무기 (공격력·강화는 그 무기 것). 무기 배수는 2차 무기(보호·치유의 오라)도 늘 십자가 것: 세게 치는 무기가 더 많이 낫게 하지 않도록
export function crossAtk(lv, { sk = [], up = [], en = {}, extra = 0, tool = CROSS_TOOL } = {}) {
  const ab = abilitiesOf(statsOf(lv, 'healer'), lv, 'healer', sk);
  return (ab.attack.int + weaponAtk(tool, up) + enhAtk(tool, up, en[tool]) + extra) * ab.dmg * WEAPON_MULT[CROSS_TOOL];
}
export const healAmount = (atk, id = 'heal') => Math.max(1, Math.round(atk * SKILLS[id].heal)); // id: 'heal' 힐 · 'healAll' 다수 회복 (사제)
export const barrierAmount = (atk) => Math.max(1, Math.round(atk * SKILLS.protect.barrier)); // 보호 (사제): 보호막 양
// 보호가 보호막과 함께 더해 주는 양 { hp 최대 체력, def 방어력 }
export function wardAmount(atk) {
  const B = SKILLS.protect.buff;
  return { hp: Math.round(atk * B.hp), def: Math.round(atk * B.def * 10) / 10 };
}
export const auraAmount = (atk) => Math.max(1, Math.round(atk * JOB2.priest.aura.heal)); // 치유의 오라 (사제): 한 번에 회복하는 양
// 노래가 더해 주는 양 (음유시인): song 은 SKILLS 의 song 또는 JOB2.bard.aura, k 는 atk 공격력 · elemAtk 속성 공격력 (수치, 축복처럼 더함) · aspd · move (비율, 0.01 = 1%)
export const songAdd = (atk, song, k) => Math.min(song.max?.[k] ?? Infinity, k === 'atk' || k === 'elemAtk' ? Math.round(atk * song[k] * 10) / 10 : Math.round(atk * song[k] * 100) / 100);
// 축복이 더해 주는 양 { hp 최대 체력, atk 공격력 (무기 배수를 곱하기 전에 더함), def 방어력 }
export function blessAmount(atk) {
  const B = SKILLS.bless.buff;
  return { hp: Math.round(atk * B.hp), atk: Math.round(atk * B.atk * 10) / 10, def: Math.round(atk * B.def * 10) / 10 };
}
