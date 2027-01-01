// 힐러 스킬의 양: 회복량과 축복 수치는 모두 힐러의 십자가 공격력에 비례한다 (서버가 정하고, 화면은 설명에 보여 줄 때 쓴다)
import { JOB2, RESIST_MAX, SKILLS, WEAPON_MULT, abilitiesOf, statsOf, swingAs, weaponAtk } from './world.js';
import { enhAtk } from './forge.js';

export const CROSS_TOOL = 'woodCross';
export const isCross = (tool) => swingAs(tool) === CROSS_TOOL; // 십자가 동작으로 치는 무기: 십자가와 힐러 2차 무기 셋 (힐·축복은 십자가로만: SKILLS 의 weapons)
// 십자가 한 대 공격력 (client/src/main.js atkOf 와 같은 식): 레벨 스텟 + 강화 + extra(받고 있는 축복), 여기에 무기 배수
// tool: 손에 든 무기 (공격력·강화는 그 무기 것). 무기 배수는 2차 무기(보호·치유의 오라)도 늘 십자가 것: 세게 치는 무기가 더 많이 낫게 하지 않도록
// stat: 스탯 넷에 더해진 수 (받고 있는 축원 · 성령 축복)
export const addStats = (s, n) => (n ? Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v + n])) : s);
export function crossAtk(lv, { sk = [], up = [], en = {}, extra = 0, tool = CROSS_TOOL, stat = 0 } = {}) {
  const ab = abilitiesOf(addStats(statsOf(lv, 'healer'), stat), lv, 'healer', sk);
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
// ── Lv 40 (docs/Lv40_스킬_설계.md 13~15장) ──
// 축원 (사제): { stat 스탯 넷에 더하는 수, crit 치명타 확률, resist 모든 속성 내성 }
export const wishAmount = (atk) => ({ stat: Math.round(atk * SKILLS.wish.stat), crit: SKILLS.wish.crit, resist: SKILLS.wish.resist });
// 축원을 받은 능력치: 스탯은 abilitiesOf 에 넣기 전에 더하고 (addStats), 스탯으로 안 오르는 치명타·속성 내성만 여기서 더한다
export const withWish = (ab, w) => (w ? { ...ab, crit: ab.crit + w.crit, resist: Object.fromEntries(Object.entries(ab.resist).map(([e, v]) => [e, e === 'neutral' ? v : Math.min(RESIST_MAX, Math.round((v + w.resist) * 1000) / 1000)])) } : ab); // 노말은 다른 내성 효과처럼 뺀다
export const manaAmount = (atk) => Math.max(1, Math.round(atk * SKILLS.plenty.mana)); // 풍요의 오라 (사제): 한 번에 차는 마나
export const regenAmount = (atk) => Math.max(1, Math.round(atk * SKILLS.healSong.regen)); // 치유의 노래 (음유시인): 한 번(tick 초)에 차는 체력
export const holyAmount = (atk) => Math.round(atk * SKILLS.holyBless.stat); // 성령 축복 (성전사): 스탯 넷에 더하는 수
export const ampOf = (knows) => (knows ? SKILLS.songMastery.amp : 1); // 연주 숙련 (음유시인): 버프를 셈할 때 하프 공격력에 곱하는 배수
// 노래가 더해 주는 양 (음유시인): song 은 SKILLS 의 song 또는 JOB2.bard.aura, k 는 atk 공격력 · elemAtk 속성 공격력 (수치, 축복처럼 더함) · aspd · move (비율, 0.01 = 1%)
export const songAdd = (atk, song, k) => Math.min(song.max?.[k] ?? Infinity, k === 'atk' || k === 'elemAtk' ? Math.round(atk * song[k] * 10) / 10 : Math.round(atk * song[k] * 100) / 100);
// 축복이 더해 주는 양 { hp 최대 체력, atk 공격력 (무기 배수를 곱하기 전에 더함), def 방어력 }
export function blessAmount(atk) {
  const B = SKILLS.bless.buff;
  return { hp: Math.round(atk * B.hp), atk: Math.round(atk * B.atk * 10) / 10, def: Math.round(atk * B.def * 10) / 10 };
}
