// 제련소 (서버·화면 같이 씀): 제련대에서 닳은 무기·도구를 고치고(shared/shop.js repairRecipe), 무기·방어구를 강화한다
// - 강화: 한 번에 +1 씩, 철광석(곡괭이로 바위를 찍으면 가끔 나온다)과 돈을 낸다. 수치가 오를수록 값이 오르고 성공 확률이 내려간다
//   +5 부터 실패하면 한 단계 내려가고, 낮은 확률로 부서진다 (가진 것에서 빠져 작업대에서 다시 만든다) · +5 부터는 금광석도 든다
// - 강화 한도는 제련소 레벨 × 2 (Lv5 면 +10)
// - 무기 한 단계: 공격력 +(1 + 무기 공격력/12) → 나무 무기 +1 · 곰 무기 +2 · 2차 무기 +2.5 (곰 무기 +10 이면 Lv20 공격력의 절반쯤 더)
// - 방어구 한 단계: 그 방어구 방어력의 10% (적어도 0.5) · 몸은 최대 체력 5% (shared/armor.js armorEnh)
// - 무기가 다 닳아 부서지거나 곰 무기로 바꾸면 강화가 처음(+0)으로 (새 무기라서)
// 서버 Player.en = '무기·방어구 id:수치' 를 쉼표로 ('woodSword:3,bearMail:5')
import { WEAPONS, weaponAtk, STONE_UP } from './world.js';
import { RECIPES, MONEY, makePrice, LACK, lvGa } from './shop.js';
import { ARMOR_BY_ID, armorEnh } from './armor.js';
import { countMat, MATS } from './ages.js';
import { ro } from './josa.js';

export const ENH_MAX = 10;
// 지금 수치 n 에서 n+1 로 오를 확률
export const ENH_RATE = [0.95, 0.9, 0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25, 0.15];
export const ENH_DROP = 5; // 이 수치부터 실패하면 한 단계 내려간다 (그 아래는 그대로)
// 실패했을 때 부서질 확률 (지금 수치 n): +5 3% → +9 10%
export const ENH_BREAK = [0, 0, 0, 0, 0, 0.03, 0.04, 0.06, 0.08, 0.1];
export const enhCap = (forgeLv = 0) => Math.min(ENH_MAX, 2 * Math.max(0, forgeLv));

export const enhKind = (id) => (WEAPONS.includes(id) ? 'weapon' : Object.hasOwn(ARMOR_BY_ID, id) ? 'armor' : null);
// Player.en → { id: 수치 } (모르는 id·범위 밖 수치는 버린다)
export function enhOf(s) {
  const out = {};
  for (const part of String(s ?? '').split(',')) {
    const [id, v] = part.split(':');
    const n = Number(v);
    if (enhKind(id) && Number.isInteger(n) && n >= 1 && n <= ENH_MAX) out[id] = n;
  }
  return out;
}
export const enhText = (en) => Object.entries(en).filter(([id, n]) => enhKind(id) && n >= 1).map(([id, n]) => `${id}:${Math.min(ENH_MAX, n)}`).join(',');

// 강화한 무기가 더해 주는 공격력 (weaponAtk 에 더한다)
export const enhAtk = (weapon, up = [], n = 0) => (n > 0 && WEAPONS.includes(weapon) ? Math.round(n * (1 + weaponAtk(weapon, up) / 12) * 10) / 10 : 0);
// 한 단계가 해 주는 것 (창에 보이는 글)
export function enhStep(id, up = []) {
  if (enhKind(id) === 'weapon') return `공격력 +${enhAtk(id, up, 1)}`;
  const e = armorEnh(ARMOR_BY_ID[id], 1);
  return [`방어력 +${e.def}`, e.hp && `최대 체력 +${e.hp}`].filter(Boolean).join(' · ');
}

// 그 무기·방어구를 만든 제작법 (돌로 바꾼 무기는 곰 무기 제작법) · 이름
const recipeOf = (id, up = []) => RECIPES.find((x) => (enhKind(id) === 'armor' ? x.armor : up.includes(id) ? x.up : x.tool) === id);
export const enhName = (id, up = []) => ARMOR_BY_ID[id]?.name ?? (up.includes(id) ? STONE_UP[id]?.name : null) ?? recipeOf(id, up)?.name ?? id;

// 지금 수치 n 에서 한 번 강화하는 값: 돈 = 만든 값(적어도 100)의 30% × 1.7^n (10 C 단위로 올림) · 철광석 1 + n/2 · +5 부터 금광석 n-4
// 2026-12-17: 돈 쓸 곳이 모자라 단계마다 크게 오르게 했다 (예전: 만든 값의 (n+1)×10%).
//   나무 한손검(150 C) +0→+1 50 C · +9→+10 5,340 C / 곰 무기(400 C) 120 C · 14,240 C / 1500 C 무기 450 C · 53,370 C
export const ENH_GROW = 1.7;
export function enhCost(id, n, up = []) {
  const base = recipeOf(id, up)?.price ?? 30;
  const cost = { ironore: 1 + Math.floor(n / 2) };
  if (n >= ENH_DROP) cost.goldore = n - ENH_DROP + 1;
  return { price: Math.ceil(Math.max(100, base) * 0.3 * ENH_GROW ** n / 10) * 10, cost };
}

// 강화할 수 없는 까닭 (할 수 있으면 ''): own 가진 도구 · armors 가진 방어구 · forge 제련소 레벨 · shop 상점 레벨
export function cannotEnhance(id, { own = [], armors = [], up = [], en = {}, forge = 0, shop = 0, bag, money = 0 }) {
  const kind = enhKind(id);
  if (!kind || !(kind === 'weapon' ? own.includes(id) : armors.includes(id))) return '강화할 수 없어요';
  const n = en[id] ?? 0;
  if (n >= ENH_MAX) return `+${ENH_MAX}이 끝이에요`;
  if (n >= enhCap(forge)) return `제련소가 ${lvGa(Math.floor(n / 2) + 1)} 되면 ${ro(`+${n + 1}`)} 강화할 수 있어요`;
  const c = enhCost(id, n, up);
  for (const [m, k] of Object.entries(c.cost)) if (countMat(bag, m) < k) return LACK;
  if (money < makePrice(c, shop)) return `돈이 모자라요. ${makePrice(c, shop) - money} ${MONEY} 더 모아 봐요`;
  return '';
}

// 한 번 굴린다: 'up' 성공 · 'keep' 실패(그대로) · 'down' 실패(한 단계 내려감) · 'break' 부서짐
export function enhRoll(n, rand = Math.random) {
  if (rand() < ENH_RATE[n]) return 'up';
  if (n < ENH_DROP) return 'keep';
  return rand() < ENH_BREAK[n] ? 'break' : 'down';
}
// 창에 보이는 확률 글 (실패하면 어떻게 되는지까지)
export function enhOdds(n) {
  const ok = Math.round(ENH_RATE[n] * 100);
  if (n < ENH_DROP) return `성공 ${ok}% · 실패해도 그대로`;
  const br = Math.round((1 - ENH_RATE[n]) * ENH_BREAK[n] * 1000) / 10;
  return `성공 ${ok}% · 실패하면 한 단계 내려감 · 부서짐 ${br}%`;
}
console.assert(ENH_RATE.length === ENH_MAX && ENH_BREAK.length === ENH_MAX && MATS.ironore && MATS.goldore, 'forge: 표 길이·광석 재료');
