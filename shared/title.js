// 칭호: 머리 위 이름 위에 뜨고, 하나만 달 수 있다. 달면 칭호마다 다른 효과 (방어구처럼 abilitiesOf 의 arm 에 더한다)
// 얻는 조건은 이미 저장된 것(레벨·직업·도감·던전 기록)으로만 따진다: 따로 모아 둘 기록이 없다. 단 것만 Player.ti 에 저장
// 기간제 칭호(days 가 있음): 받은 순간부터 days 일만 쓸 수 있다. 받은 칭호와 끝나는 때는 Player.tt 'id:끝나는초,…' 에 저장.
// 기한이 지나면 목록에 흐리게 남고 달 수 없다 (달고 있던 것은 서버가 뗀다). 다시 받으면 기한이 새로 늘어난다
import { levelOf, FISH, BUGS } from './world.js';

const FISH_IDS = new Set(FISH.map((f) => f.id));
const BUG_IDS = new Set(BUGS.map((b) => b.id));
const dexCount = (dex, ids) => Object.keys(dex ?? {}).filter((k) => ids.has(k)).length;

// fx: 효과 (armorBonus 와 같은 이름: hp 최대 체력 · def 방어력 · move 빠르기 배수 · acc 명중치 · avoid 회피치 · resist { 속성: 비율 })
// has(p): p = { xp, job, j2, dex: { id: 수 }, dc, tt } · 기간제는 has 대신 tt 로 따진다
export const TITLES = {
  sprout: { name: '새싹 모험가', how: '누구나', fx: { hp: 10 }, has: () => true },
  steady: { name: '꾸준한 모험가', how: 'Lv 10 되기', fx: { def: 2 }, has: (p) => levelOf(p.xp ?? 0).lv >= 10 },
  veteran: { name: '베테랑', how: 'Lv 30 되기', fx: { hp: 40, def: 3 }, has: (p) => levelOf(p.xp ?? 0).lv >= 30 },
  first: { name: '첫 전직', how: '1차 전직하기', fx: { acc: 3 }, has: (p) => !!p.job },
  expert: { name: '전문가', how: '2차 전직하기', fx: { avoid: 5 }, has: (p) => !!p.j2 },
  angler: { name: '꼬마 낚시꾼', how: '물고기 5종 잡기', fx: { move: 1.03 }, has: (p) => dexCount(p.dex, FISH_IDS) >= 5 },
  bugger: { name: '곤충 박사', how: '곤충 5종 잡기', fx: { resist: { grass: 0.05 } }, has: (p) => dexCount(p.dex, BUG_IDS) >= 5 },
  raid: { name: '레이드 용사', how: '이벤트 레이드 보스 쓰러뜨리기', days: 7, fx: { hp: 30, acc: 2 } },
  delver: { name: '던전 탐험가', how: '던전 한 번 깨기', fx: { resist: { dark: 0.05 }, def: 1 }, has: (p) => (p.dc ?? 0) > 0 },
};

// tt 글자 → { id: 끝나는 때(ms) } (모르는 칭호·기간제가 아닌 것은 버린다)
export function titleTimes(tt) {
  const out = {};
  for (const part of String(tt ?? '').split(',')) {
    const [id, sec] = part.split(':');
    if (TITLES[id]?.days && Number(sec) > 0) out[id] = Number(sec) * 1000;
  }
  return out;
}
const timesText = (t) => Object.entries(t).map(([id, ms]) => `${id}:${Math.round(ms / 1000)}`).join(',');
// 기간제 칭호를 준다: 새 tt 글자 (from: 받은 때 ms. 이미 더 늦게 끝나면 그대로) · ms: 기간을 바꿔 줄 때 (테스트 명령)
// keep: false 면 지금 기한을 무시하고 새로 정한다 (테스트 명령으로 짧게 줄 때)
export function grantTitle(tt, id, from = Date.now(), ms = (TITLES[id]?.days ?? 0) * 86400000, keep = true) {
  const t = titleTimes(tt);
  if (!TITLES[id]?.days) return timesText(t);
  t[id] = Math.max(keep ? t[id] ?? 0 : 0, from + ms);
  return timesText(t);
}
// 기간제 칭호가 끝나는 때 (ms, 안 받았으면 0)
export const titleUntil = (id, p) => titleTimes(p.tt)[id] ?? 0;
// 지금 달 수 있나 (기간제는 기한 안에만)
export const titleOk = (id, p, now = Date.now()) => (TITLES[id]?.days ? titleUntil(id, p) > now : !!TITLES[id]?.has(p));
// 단 칭호 이름 (없으면 빈 글자)
export const titleName = (id) => TITLES[id]?.name ?? '';

// 방어구 효과(armorBonus)에 칭호 효과를 더한 새 묶음
export function withTitle(arm, id) {
  const fx = TITLES[id]?.fx;
  if (!fx) return arm;
  const resist = { ...arm.resist };
  for (const [e, v] of Object.entries(fx.resist ?? {})) resist[e] = (resist[e] ?? 0) + v;
  return {
    ...arm,
    hp: arm.hp + (fx.hp ?? 0),
    def: Math.round((arm.def + (fx.def ?? 0)) * 10) / 10,
    move: arm.move * (fx.move ?? 1),
    acc: arm.acc + (fx.acc ?? 0),
    avoid: arm.avoid + (fx.avoid ?? 0),
    resist,
  };
}
