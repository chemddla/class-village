// 지하 던전의 지하 캐릭터: 고른 직업 · 지하 레벨 · 고른 카드로 능력치를 셈한다 (바깥 레벨·직업·방어구·강화·칭호와 상관없음). 설계: docs/지하_던전_설계.md 1-1 · 3장
// world.js 를 부르므로 abyss.js(world.js 가 부르게 될 파일)와 따로 둔다
import { JOBS, JOB2, SKILLS, JOB_STRIKE, statsOf, abilitiesOf } from './world.js';
import { ABYSS, ABYSS_STATS, ABYSS_RELICS, ABYSS_MOVE_MAX } from './abyss.js';

// 들머리에서 고르는 직업 (1차 다섯) · 지하 Lv 30 에 고르는 2차 갈래 (게임에 들어 있는 것만)
export const ABYSS_JOBS = Object.keys(JOBS).filter(Boolean);
export const abyssJob2s = (job) => Object.keys(JOB2).filter((k) => JOB2[k].base === job && !JOB2[k].soon);
// 고른 직업(과 2차 갈래)의 스킬 모두. 바깥에서 배웠는지와 상관없다
export const abyssSkills = (job, j2 = '') => Object.keys(SKILLS).filter((k) => SKILLS[k].job === job && (!SKILLS[k].j2 || SKILLS[k].j2 === j2) && !SKILLS[k].later && !SKILLS[k].soon);

// 고른 카드들 → 지금 상태. picks: [{ t, id, big? }, …] 고른 차례대로
//   j2 2차 갈래 · sk 배운 스킬 (직업 강타로 시작) · ups { 액티브 id: 강화한 횟수 } · relics 유물 · stats { 능력치 카드 id: 고른 횟수 (두 배짜리는 2) }
export function abyssState(job, picks = []) {
  const st = { job, j2: '', sk: JOB_STRIKE[job] ? [JOB_STRIKE[job]] : [], ups: {}, relics: [], stats: {} }; // 직업을 고르기 전(모험가)에는 스킬이 없다
  for (const c of picks) {
    if (c.t === 'job2' && abyssJob2s(job).includes(c.id)) st.j2 = c.id;
    else if (c.t === 'skill' && abyssSkills(job, st.j2).includes(c.id) && !st.sk.includes(c.id)) st.sk.push(c.id);
    else if (c.t === 'up' && st.sk.includes(c.id)) st.ups[c.id] = Math.min(ABYSS.up.max, (st.ups[c.id] ?? 0) + 1);
    else if (c.t === 'relic' && ABYSS_RELICS.some((r) => r.id === c.id) && !st.relics.includes(c.id)) st.relics.push(c.id);
    else if (c.t === 'stat' && ABYSS_STATS.some((s) => s.id === c.id)) st.stats[c.id] = (st.stats[c.id] ?? 0) + (c.big ? 2 : 1);
  }
  for (const k of st.sk) if (SKILLS[k].type === 'active') st.ups[k] ??= 0;
  return st;
}
// 카드 뽑기(abyss.js abyssCards)에 넘길 것
export const abyssDeck = (st) => ({ pool: abyssSkills(st.job, st.j2).filter((k) => !st.sk.includes(k)), ups: st.ups, relics: st.relics, job2s: st.j2 ? [] : abyssJob2s(st.job) });

// 지하 캐릭터 능력치: abilitiesOf 와 같은 모양 + aspd 보통 공격 빠르기 배수 · skillDmg/skillCool { 액티브 id: 배수 } · relics
// 능력치 카드는 곱해서 쌓인다 (치명타만 더하기). 최대 체력·기력·이동·치명타는 방어구 효과가 드는 자리(arm)로 넣는다
// add: 버프로 스탯 넷에 더해진 수 (축원 · 성령 축복, shared/healer.js addStats 와 같은 셈)
export function abyssHero(job, lv, picks = [], add = 0) {
  const st = abyssState(job, picks);
  const mul = (key) => ABYSS_STATS.reduce((a, s) => a * (s[key] ?? 1) ** (st.stats[s.id] ?? 0), 1);
  const s0 = statsOf(lv, job), s = add ? Object.fromEntries(Object.entries(s0).map(([k, v]) => [k, v + add])) : s0;
  const base = abilitiesOf(s, lv, job, st.sk, st.j2);
  const arm = {
    hp: Math.round(base.hpMax * (mul('hp') - 1)),
    mp: Math.round(base.mpMax * (mul('mp') - 1)),
    move: Math.min(ABYSS_MOVE_MAX, mul('move')),
    crit: ABYSS_STATS.reduce((a, c) => a + (c.crit ?? 0) * (st.stats[c.id] ?? 0), 0),
  };
  const ab = abilitiesOf(s, lv, job, st.sk, st.j2, arm);
  return {
    ...ab, ...st, lv,
    dmg: ab.dmg * mul('dmg') * ABYSS.gear.dmg,
    hurt: ab.hurt * mul('hurt') * ABYSS.gear.hurt,
    mpRegen: ab.mpRegen * mul('mpRegen'),
    aspd: mul('aspd'),
    skillDmg: Object.fromEntries(Object.entries(st.ups).map(([k, n]) => [k, 1 + ABYSS.up.dmg * n])),
    skillCool: Object.fromEntries(Object.entries(st.ups).map(([k, n]) => [k, (1 - ABYSS.up.cool) ** n])),
  };
}
