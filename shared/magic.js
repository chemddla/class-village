// 마법탑 (서버·화면 같이 씀): 부여대에서 무기에 속성을, 방어구에 속성 내성을 부여한다 (docs/마법탑_설계.md)
// - 무기 속성: 그 속성 룬 1개 + 돈. 실패하지 않는다 · 무기마다 하나 · 노말이던 내 무기 공격이 그 속성이 된다 (속성이 정해진 스킬은 그대로)
//   부여하지 않은 무기는 처음부터 노말 속성이다: 부여 없이 바로 노말 룬으로 속성 강화를 한다
//   마법사 2차 직업(화염·빙결·전격술사)은 이미 직업 속성이 있어 부여할 수 없다 (JOB2[j2].el). 그 직업 무기(스태프·마법책·팔찌)에는 처음부터 그 속성이 붙어 있다
// - 속성 강화: 속성이 붙은 무기에 같은 룬을 더 써서 속성 공격력을 올린다 (실패 없음). 단계가 오를수록 룬이 더 든다 (n → n+1 에 룬 n+1개) · 한도는 마법탑 레벨 (upCap)
// - 부여 해제: 돈을 내고 속성과 강화를 떼면 쓴 룬을 모두 돌려받는다. 다른 속성으로 바꾸려면 먼저 해제한다 (2차 무기에 처음부터 붙은 속성은 남고 강화만 풀린다)
// - 무기 색: 속성이 붙은 무기는 그 속성 색을 띠고, 속성 강화가 높을수록 진하다 (client/src/enh-aura.js)
// - 방어구 내성: 그 속성 몬스터의 부산물 + 돈. 방어구마다 하나 · 내성 크기는 부여할 때의 마법탑 레벨 (RESIST_PCT)
// - 마법탑 레벨이 오를수록 다룰 수 있는 속성이 늘어난다 (MAGIC_OPEN)
// - 룬은 몬스터 사냥·던전 보상 상자·생활에서 아주 낮은 확률로 나온다 (runeOf…)
// - 무기가 부서지거나 팔고 버리면 부여도 사라진다. 곰 무기로 바꾸는 것은 같은 무기라 그대로 남는다
// 서버 Player.mg = 무기 'id:속성' · 'id:속성:강화 단계' · 방어구 'id:속성:내성%' 를 쉼표로 ('woodSword:fire:2,bearMail:water:8')
import { ELEMENTS, MONSTERS, monEls, elemMult, WEAPONS, JOB2, JOB2_TOOL, ELEM_ATK_MAX } from './world.js';
import { MON_SKILLS } from './monskill.js';
import { RECIPES, MONEY, makePrice, LACK, lvGa, bagRoom } from './shop.js';
import { ARMOR_BY_ID } from './armor.js';
import { LOOT } from './loot.js';
import { RUNES, RUNE_BY_EL } from './runes.js';
import { eun } from './josa.js';

export { RUNES, RUNE_BY_EL };
export const MAGIC_MAX = 10;
// 속성 → 다룰 수 있는 마법탑 레벨 (전기가 처음인 까닭: 예전 장어 가죽 전기 손잡이 대신 받은 전기 룬을 곧바로 쓸 수 있게)
export const MAGIC_OPEN = { neutral: 1, electric: 1, fire: 1, water: 2, grass: 3, ground: 4, ice: 6, dark: 7, light: 8, dragon: 9 };
// 방어구 한 벌에 부여하는 내성 % (마법탑 레벨 1~10)
export const RESIST_PCT = [6, 6, 6, 6, 8, 8, 8, 10, 10, 12];
// 노말 내성은 절반: 몬스터의 보통 공격이 모두 노말이라 다른 내성보다 훨씬 자주 든다
export const resistPct = (lv, el = '') => RESIST_PCT[Math.min(MAGIC_MAX, Math.max(1, lv)) - 1] / (el === 'neutral' ? 2 : 1);
const pctOk = (el, v) => RESIST_PCT.some((_, i) => resistPct(i + 1, el) === v);
const HALF_LV = 10; // 이 레벨부터 부여하는 돈이 절반

export const magicKind = (id) => (WEAPONS.includes(id) ? 'weapon' : Object.hasOwn(ARMOR_BY_ID, id) ? 'armor' : null);

// ── 내성 재료: 그 속성 몬스터의 부산물 (보스 것은 빼고 아무 것이나 섞어서) ──
// 몸 속성(이중 속성이면 둘 다)과 기술 속성을 모두 친다. 그 속성 기술로 때리는 몬스터가 없으면 막을 것이 없으므로 내성도 없다 (설산 사냥터가 생긴 뒤로는 모든 속성에 있다)
const hits = (el) => el === 'neutral' || Object.values(MON_SKILLS).some((s) => s.el === el);
const partOf = (el) => (l) => l.mon && !l.boss && (monEls(l.mon).includes(el) || MON_SKILLS[l.mon]?.el === el);
export const RESIST_PARTS = Object.fromEntries(Object.keys(MAGIC_OPEN).map((el) => [el, hits(el) ? LOOT.filter(partOf(el)).map((l) => l.id) : []]));
export const RESIST_ELS = Object.keys(MAGIC_OPEN).filter((el) => RESIST_PARTS[el].length);
const PART_N = { wood: 6, field: 8, bear: 10, forest: 12, swamp: 15, desert: 20, mount: 25 };
export const partCount = (bag, el) => RESIST_PARTS[el].reduce((n, id) => n + (bag?.get(id) ?? 0), 0);
// 무엇을 몇 개씩 낼까: 많이 가진 것부터 [[부산물 id, 개수], …] (모자라면 있는 만큼)
export function pickParts(bag, el, n) {
  const out = [];
  for (const id of [...RESIST_PARTS[el]].sort((a, b) => (bag.get(b) ?? 0) - (bag.get(a) ?? 0))) {
    const k = Math.min(n, bag.get(id) ?? 0);
    if (k > 0) { out.push([id, k]); n -= k; }
  }
  return out;
}

// 이 속성에 약한 몬스터가 지금 있나 (창에서 알려 준다)
export const hasPrey = (el) => Object.values(MONSTERS).some((m) => elemMult(el, m.el, m.el2) > 1);

// ── 속성 강화 ──
export const UP_MAX = 5;
export const UP_ATK = 0.06; // 한 단계마다 그 속성 공격력 +6% (그 무기를 들고 있을 때)
export const UP_ATK_NEUTRAL = 0.1; // 노말은 +10%: 두 배로 때릴 상대가 없고 레벨로 오르는 속성 공격력도 없어서
export const upAtk = (el) => (el === 'neutral' ? UP_ATK_NEUTRAL : UP_ATK);
export const upCap = (lv = 0) => Math.min(UP_MAX, Math.ceil(Math.max(0, lv) / 2)); // 마법탑 Lv1 +1 · Lv3 +2 · Lv5 +3 · Lv7 +4 · Lv9 +5
export const upRunes = (n) => n + 1; // n 단계에서 n+1 단계로 올리는 데 드는 룬
// 처음부터 정해져 바꿀 수 없는 속성 (마법사 2차 직업 무기) · 아무것도 부여하지 않았을 때의 속성 (그 밖의 무기는 노말)
export const bornEl = (weapon) => JOB2_TOOL[weapon]?.el ?? null;
export const baseEl = (weapon) => bornEl(weapon) ?? 'neutral';
// 무기에 붙은 속성 { el, n: 강화 단계 } (무기가 아니면 null)
export const weaponMagic = (mg, weapon) => (mg?.[weapon]?.el && !mg[weapon].pct ? mg[weapon] : magicKind(weapon) === 'weapon' ? { el: baseEl(weapon), n: 0 } : null);
// 든 무기의 속성 강화까지 더한 속성 공격력 (elemAtk: abilitiesOf 의 것)
export function withWeaponUp(elemAtk, mg, weapon) {
  const m = weaponMagic(mg, weapon);
  return m?.n ? { ...elemAtk, [m.el]: Math.min(ELEM_ATK_MAX, (elemAtk?.[m.el] ?? 0) + m.n * upAtk(m.el)) } : elemAtk;
}

// ── 저장 글 ↔ 목록 ── { 무기 id: { el, n: 강화 단계 }, 방어구 id: { el, pct } } (모르는 것은 버린다)
export function magicOf(s) {
  const out = {};
  for (const part of String(s ?? '').split(',')) {
    const [id, el, v] = part.split(':');
    const kind = magicKind(id);
    if (!kind || !Object.hasOwn(MAGIC_OPEN, el)) continue;
    if (kind === 'weapon') {
      const n = Math.min(UP_MAX, Math.max(0, Math.floor(Number(v)) || 0));
      if ((!bornEl(id) || bornEl(id) === el) && (n || el !== 'neutral')) out[id] = { el, n };
    }
    else if (RESIST_ELS.includes(el) && pctOk(el, Number(v))) out[id] = { el, pct: Number(v) };
  }
  return out;
}
export const magicText = (mg) => Object.entries(mg).map(([id, m]) => (m.pct || m.n ? `${id}:${m.el}:${m.pct || m.n}` : `${id}:${m.el}`)).join(',');
// 무기·방어구가 없어졌을 때 그 부여를 지운 저장 글
export function magicDrop(s, id) {
  const mg = magicOf(s);
  if (!mg[id]) return s ?? '';
  delete mg[id];
  return magicText(mg);
}
// 방어구 부여 내성만: { 방어구 id: { 속성: 비율 } } (shared/armor.js armorBonus 의 mg)
export const magicResist = (mg) => Object.fromEntries(Object.entries(mg).filter(([, m]) => m.pct).map(([id, m]) => [id, { [m.el]: m.pct / 100 }]));
// 내 무기 공격의 속성: 마법사 2차 직업은 직업 속성 · 그 밖은 든 무기에 부여한 속성
export const weaponEl = (j2, mg, weapon) => JOB2[j2]?.el ?? weaponMagic(mg, weapon)?.el ?? 'neutral';
// 부여한 것을 한마디로 ('불 속성' · '물 내성 8%')
export const magicLabel = (m) => (!m ? '' : m.pct ? `${ELEMENTS[m.el].name} 내성 ${m.pct}%` : `${ELEMENTS[m.el].name} 속성${m.n ? ` +${m.n}` : ''}`);

// ── 값 ── 돈 = 그 무기를 만든 값 (적어도 200원) · 방어구는 만든 값의 반 (적어도 100원)
const priceOf = (id) => RECIPES.find((r) => (magicKind(id) === 'armor' ? r.armor : r.tool) === id)?.price ?? 0;
export function magicCost(id, el, lv = 1) {
  const armor = magicKind(id) === 'armor';
  const full = armor ? Math.max(100, priceOf(id) * 0.5) : Math.max(200, priceOf(id));
  return { price: Math.ceil((lv >= HALF_LV ? full / 2 : full) / 10) * 10, ...(armor ? { parts: PART_N[ARMOR_BY_ID[id].tier] } : { rune: RUNE_BY_EL[el].id }) };
}

// 속성 강화 한 번 (n → n+1): 룬 n+1개 + 부여하는 돈의 1.5^n 배
export const upCost = (id, el, n, lv = 1) => ({ rune: RUNE_BY_EL[el].id, runes: upRunes(n), price: Math.ceil((magicCost(id, el, lv).price * 1.5 ** n) / 10) * 10 });
// 해제하면 돌려받는 룬 수 (부여에 쓴 1개 + 강화에 쓴 것 · 처음부터 붙은 속성과 노말은 강화 몫만) · 해제하는 돈
export const runesIn = (id, m) => (!m || m.el === baseEl(id) ? 0 : 1) + Array.from({ length: m?.n ?? 0 }, (_, i) => upRunes(i)).reduce((a, b) => a + b, 0);
export const CLEAR_FEE = 500;
export const clearFee = (n = 0) => CLEAR_FEE * (1 + n);

export const MAGE_NO = '마법사 2차 직업은 이미 직업 속성이 있어 무기에 부여할 수 없어요';
// 부여할 수 없는 까닭 (할 수 있으면 ''): own 가진 도구 · armors 가진 방어구 · mg 지금 부여 · j2 2차 직업 · magic 마법탑 레벨 · shop 상점 레벨
export function cannotMagic(id, el, { own = [], armors = [], mg = {}, j2 = '', magic = 0, shop = 0, bag, money = 0 }) {
  const kind = magicKind(id);
  if (!kind || !Object.hasOwn(MAGIC_OPEN, el) || !(kind === 'weapon' ? own.includes(id) : armors.includes(id))) return '부여할 수 없어요';
  if (kind === 'weapon' && (JOB2[j2]?.el || bornEl(id))) return MAGE_NO;
  if (kind === 'weapon' && el === 'neutral') return mg[id] ? '지금 속성을 해제하면 노말로 돌아와요' : '처음부터 노말 속성이에요';
  if (magic < 1) return '마법탑이 있어야 해요';
  if (kind === 'armor' && !RESIST_ELS.includes(el)) return `${eun(ELEMENTS[el].name)} 아직 내성을 부여할 수 없어요`;
  if (magic < MAGIC_OPEN[el]) return `마법탑이 ${lvGa(MAGIC_OPEN[el])} 되면 부여할 수 있어요`;
  const now = mg[id];
  if (now?.el === el && (kind === 'weapon' || now.pct >= resistPct(magic, el))) return '이미 부여했어요';
  if (now && kind === 'weapon') return now.el === 'neutral' ? '노말 속성 강화를 먼저 풀어요' : '지금 속성을 먼저 해제해요';
  const c = magicCost(id, el, magic);
  if (c.rune && !(bag?.get(c.rune) > 0)) return `${RUNE_BY_EL[el].name}이 없어요`;
  if (c.parts && partCount(bag, el) < c.parts) return LACK;
  if (money < makePrice(c, shop)) return `돈이 모자라요. ${makePrice(c, shop) - money}${MONEY} 더 모아 봐요`;
  return '';
}

// 속성 강화를 할 수 없는 까닭 (할 수 있으면 '')
export function cannotUp(id, { own = [], mg = {}, j2 = '', magic = 0, shop = 0, bag, money = 0 }) {
  const m = magicKind(id) === 'weapon' && own.includes(id) ? weaponMagic(mg, id) : null;
  if (!m) return '가진 무기만 강화할 수 있어요';
  if (JOB2[j2]?.el && JOB2[j2].el !== m.el) return '내 직업 속성과 달라 강화해도 쓸 수 없어요';
  if (m.n >= UP_MAX) return `+${UP_MAX}이 끝이에요`;
  if (m.n >= upCap(magic)) return `마법탑이 ${lvGa(m.n * 2 + 1)} 되면 더 강화할 수 있어요`;
  const c = upCost(id, m.el, m.n, magic);
  if ((bag?.get(c.rune) ?? 0) < c.runes) return `${RUNE_BY_EL[m.el].name}이 모자라요`;
  if (money < makePrice(c, shop)) return `돈이 모자라요. ${makePrice(c, shop) - money}${MONEY} 더 모아 봐요`;
  return '';
}
// 해제할 수 없는 까닭 (할 수 있으면 ''): 룬을 돌려받을 가방 자리까지 본다
export function cannotClear(id, { own = [], mg = {}, magic = 0, shop = 0, bag, bl = 0, money = 0 }) {
  const m = magicKind(id) === 'weapon' && own.includes(id) ? weaponMagic(mg, id) : null;
  const back = m ? runesIn(id, m) : 0;
  if (!back) return '해제할 속성이 없어요';
  if (magic < 1) return '마법탑이 있어야 해요';
  const fee = makePrice({ price: clearFee(m.n) }, shop);
  if (money < fee) return `돈이 모자라요. ${fee - money}${MONEY} 더 모아 봐요`;
  if (bagRoom(bag, RUNE_BY_EL[m.el].id, bl) < back) return '룬을 돌려받을 가방 자리가 없어요';
  return '';
}

// ── 룬이 나올 확률 ── (모두 아주 낮게, 학생마다 따로 굴린다)
export const RUNE_KILL = 0.002; // 속성 몬스터 한 마리: 그 속성 룬 (이중 속성이면 두 룬을 따로 굴린다)
export const RUNE_KILL_DARK = 0.0007; // 어둠 룬만 더 드물게 (노말에 두 배라 가장 귀하다)
export const RUNE_BOSS = 0.03; // 필드보스: 그 속성 룬
export const RUNE_DUNGEON = [0.03, 0.05, 0.07, 0.1]; // 던전 보상 상자: 난이도마다
// 생활 한 번: 찍고 줍는 빠르기에 맞춰, 어느 것이든 꼬박 한 시간 반쯤 하면 하나 (벌목·채광은 1초에 한 번, 낚시·곤충은 15초에 하나쯤이라 확률이 다르다)
export const RUNE_LIFE = { chop: 0.0002, mine: 0.0002, flower: 0.001, fish: 0.003, bug: 0.003, fossil: 0.02 };
// 생활 → 나오는 룬 [속성, 무게]
export const LIFE_RUNE = {
  fish: [['water', 8], ['ice', 2]],
  chop: [['grass', 6], ['fire', 2], ['neutral', 2]],
  mine: [['ground', 6], ['fire', 2], ['neutral', 2]],
  bug: [['electric', 7], ['grass', 3]],
  flower: [['grass', 7], ['water', 3]],
  fossil: [['ground', 6], ['dragon', 4]],
};
const DUNGEON_RUNE = [['neutral', 13], ['fire', 13], ['water', 13], ['grass', 13], ['ground', 13], ['electric', 13], ['ice', 9], ['light', 9], ['dark', 7], ['dragon', 6]];
function pickEl(list, rand) {
  let r = rand() * list.reduce((n, [, w]) => n + w, 0);
  return RUNE_BY_EL[(list.find(([, w]) => (r -= w) < 0) ?? list[0])[0]].id;
}
// 모두 룬 id 또는 null
export function runeOfKill(kind, boss = false, rand = Math.random) {
  if (!Object.hasOwn(MONSTERS, kind)) return null;
  for (const el of monEls(kind)) if (rand() < (boss ? RUNE_BOSS : el === 'dark' ? RUNE_KILL_DARK : RUNE_KILL)) return RUNE_BY_EL[el].id;
  return null;
}
export const runeOfDungeon = (diff, rand = Math.random) => (rand() < (RUNE_DUNGEON[diff] ?? 0) ? pickEl(DUNGEON_RUNE, rand) : null);
export const runeOfLife = (what, rand = Math.random) => (LIFE_RUNE[what] && rand() < RUNE_LIFE[what] ? pickEl(LIFE_RUNE[what], rand) : null);
