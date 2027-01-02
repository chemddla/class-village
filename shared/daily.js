// 일일 퀘스트: 하루(한국 시간)마다 학생마다 3개. 레벨에 맞춰 목표 수·보상이 커지고, 가진 도구로 할 수 있는 것만 나온다
// 메인 퀘스트 진행도(다 끝낸 장 수, world.js mainChDone)에 따라서도 달라진다 (2026-12-14):
//   내용: 3장(애기곰의 숲길)을 끝내면 '던전 클리어', 8장(필드보스)을 끝내면 '필드보스 사냥'이 열리고, 열린 것 가운데 하나가 날마다 한 칸에 꼭 나온다
//   보상: 끝낸 장마다 경험치·돈 +3% (DAILY_CH_BONUS) · 9장(깊은 숲)을 끝내면 재료가 숲 것으로, 11장(안개 늪)을 끝내면 늪 것도 · 던전·필드보스 퀘스트는 보상이 더 크다 (mul)
// 다 하면 퀘스트 창에서 '보상 받기' → 경험치 · 돈(원) · 재료 (server/daily.js)
// 저장 (who.dq): { d: 날짜 'YYYY-MM-DD', q: [{ k 종류, n 목표, h 한 만큼, lo 몬스터 최소 Lv, xp, c, it 재료 id, m 재료 개수, ok 받았으면 1, l 목표·보상을 맞춘 레벨, p 맞춘 장 수 }], s 오늘 팝업을 봤으면 1 }
// 그날 처음 들어오면 오늘의 퀘스트를 팝업으로 보여 준다 (client/src/main.js showDailyPop · 본 것은 s 로 저장해 다른 기기에서도 다시 안 뜬다)
// 그날 레벨이 오르면 아직 덜 한 퀘스트는 지금 레벨에 맞게 목표·보상이 커진다 (fitDaily)
import { xpNeed, MAIN_QUEST } from './world.js';

// need: 있어야 하는 도구 (없으면 안 나온다) · n(lv): 목표 수 · ch: 메인 퀘스트를 이만큼 끝내야 나온다 · mul: 보상(경험치·돈) 배수
export const DAILY = {
  grab: { icon: '🧺', title: '줍기', text: (q) => `땅에 떨어진 목재·돌·과일 ${q.n}개 줍기`, n: (lv) => 10 + lv },
  flower: { icon: '🌼', title: '꽃 꺾기', text: (q) => `꽃 ${q.n}송이 꺾기`, n: (lv) => 3 + Math.floor(lv / 5) },
  mon: { icon: '⚔️', title: '몬스터 사냥', text: (q) => `Lv ${q.lo} 이상 몬스터 ${q.n}마리 쓰러뜨리기`, n: (lv) => 5 + Math.floor(lv / 3) },
  chop: { icon: '🪓', title: '나무하기', need: 'axe', text: (q) => `도끼로 나무 ${q.n}번 찍기`, n: (lv) => 8 + Math.floor(lv / 2) },
  mine: { icon: '⛏️', title: '돌 캐기', need: 'pickaxe', text: (q) => `곡괭이로 바위 ${q.n}번 캐기`, n: (lv) => 8 + Math.floor(lv / 2) },
  fish: { icon: '🎣', title: '낚시', need: 'rod', text: (q) => `물고기 ${q.n}마리 낚기`, n: (lv) => 3 + Math.floor(lv / 5) },
  bug: { icon: '🦋', title: '곤충 채집', need: 'net', text: (q) => `곤충 ${q.n}마리 잡기`, n: (lv) => 3 + Math.floor(lv / 5) },
  dg: { icon: '🏰', title: '던전 클리어', ch: 3, mul: 1.5, text: (q) => `던전 보스 쓰러뜨리기 ${q.n}번 (어느 던전·난이도든)`, n: (lv) => (lv >= 25 ? 2 : 1) },
  boss: { icon: '👑', title: '필드보스 사냥', ch: 8, mul: 2, text: (q) => `필드보스 ${q.n}마리 쓰러뜨리기 (친구와 함께 잡아도 돼요)`, n: () => 1 },
};
// 끝낸 장마다 경험치·돈이 이만큼 더 (13장을 모두 끝내면 +39%)
export const DAILY_CH_BONUS = 0.03;
export const dailyBonus = (ch = 0) => DAILY_CH_BONUS * Math.max(0, Math.min(MAIN_QUEST.length, ch));
// 아직 안 열린 진행도 퀘스트 가운데 가장 가까운 것 (화면 안내용, 없으면 null): { k, ch }
export const dailyNext = (ch = 0) => Object.keys(DAILY).filter((k) => (DAILY[k].ch ?? 0) > ch).map((k) => ({ k, ch: DAILY[k].ch })).sort((a, b) => a.ch - b.ch)[0] ?? null;
export const DAILY_N = 3;
// 재료 보상: Lv 1~9 · 10~19 · 20~ 마다 고를 재료와 개수 · 메인 퀘스트 9장을 끝냈으면 숲 재료, 11장을 끝냈으면 늪 재료도
const MAT_TIERS = [
  { m: 2, items: ['hardwood', 'shinystone'] },
  { m: 2, items: ['ironore', 'shinystone', 'oldwood'] },
  { m: 3, items: ['goldore', 'ironore', 'oldwood'] },
  { m: 4, items: ['foak', 'fir', 'mossstone', 'glowstone', 'goldore'] },
  { m: 4, items: ['willow', 'deadwood', 'mudstone', 'shellstone', 'glowstone', 'goldore'] },
];
const FOREST_CH = 9, SWAMP_CH = 11;

// 오늘 날짜 (한국 시간, 자정에 바뀐다)
export const dailyDay = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);

const tierOf = (lv, ch = 0) => MAT_TIERS[ch >= SWAMP_CH ? 4 : ch >= FOREST_CH ? 3 : Math.min(2, Math.floor(lv / 10))];
// 하나에 그 레벨 레벨업 경험치의 30% · 끝낸 장마다 +3% · 던전·필드보스 퀘스트는 mul 배
const gain = (k, ch) => (DAILY[k].mul ?? 1) * (1 + dailyBonus(ch));
const dailyXp = (lv, k, ch = 0) => Math.round(xpNeed(lv) * 0.3 * gain(k, ch));
const dailyC = (lv, k, ch = 0) => Math.round((20 + lv * 10) * gain(k, ch));
// 그날 레벨이 오른 학생: 아직 덜 한 퀘스트는 지금 레벨에 맞게 목표 수 · 몬스터 최소 Lv · 보상(경험치·C·재료 개수)을 다시 맞춘다 (2026-12-13)
// 예전에는 그날 처음 들어올 때 레벨로 정해져, 아침에 Lv1 로 받은 학생이 Lv30 이 되어도 '경험치 +30' 짜리가 남았다
// 이미 다 한 것(보상만 남음)·받은 것은 그대로 (다 해 두고 레벨을 올린 뒤 큰 보상을 받는 일이 없게) · 목표 수는 줄지 않는다
// 돌려줌: 바뀐 것이 있나
// 그날 메인 퀘스트 장을 끝내도 같다 (ch: 다 끝낸 장 수): 덜 한 퀘스트의 보상이 그 장 몫만큼 커진다. 퀘스트 종류와 재료 종류는 그날은 그대로 (새 종류는 다음 날부터)
export function fitDaily(dq, lv, ch = 0) {
  let changed = false;
  for (const q of dq?.q ?? []) {
    if (q.ok || q.h >= q.n || ((q.l ?? 0) >= lv && (q.p ?? 0) >= ch)) continue;
    const l = Math.max(q.l ?? 0, lv);
    const p = Math.max(q.p ?? 0, ch);
    q.n = Math.max(q.n, DAILY[q.k].n(l));
    if (q.k === 'mon') q.lo = Math.max(q.lo, l - 5);
    q.xp = Math.max(q.xp, dailyXp(l, q.k, p));
    q.c = Math.max(q.c, dailyC(l, q.k, p));
    q.m = Math.max(q.m, tierOf(l, p).m);
    q.l = l;
    q.p = p;
    changed = true;
  }
  return changed;
}

// 오늘의 퀘스트 뽑기 (own: 가진 도구 목록 · ch: 메인 퀘스트에서 다 끝낸 장 수)
// 메인 퀘스트로 열린 종류(던전·필드보스)가 있으면 그 가운데 하나가 첫 칸에 꼭 나오고, 나머지 칸은 늘 하던 것들에서 뽑는다
export function rollDaily(lv, own, rand = Math.random, day = dailyDay(), ch = 0) {
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const can = Object.keys(DAILY).filter((k) => (!DAILY[k].need || own.includes(DAILY[k].need)) && (DAILY[k].ch ?? 0) <= ch);
  const story = shuffle(can.filter((k) => DAILY[k].ch)).slice(0, 1);
  const pool = [...story, ...shuffle(can.filter((k) => !DAILY[k].ch))];
  const tier = tierOf(lv, ch);
  return {
    d: day,
    q: pool.slice(0, DAILY_N).map((k) => ({
      k, n: DAILY[k].n(lv), h: 0, lo: k === 'mon' ? Math.max(1, lv - 5) : 0,
      xp: dailyXp(lv, k, ch), c: dailyC(lv, k, ch), it: tier.items[Math.floor(rand() * tier.items.length)], m: tier.m, ok: 0, l: lv, p: ch,
    })),
  };
}

// 저장한 것을 다시 검사 (이상하면 null → 새로 뽑는다)
export function cleanDaily(dq) {
  if (!dq || typeof dq.d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dq.d) || !Array.isArray(dq.q) || dq.q.length > DAILY_N) return null;
  const n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
  const q = dq.q.filter((e) => e && Object.hasOwn(DAILY, e.k) && typeof e.it === 'string' && e.it.length <= 40)
    .map((e) => ({ k: e.k, n: Math.max(1, n(e.n, 999)), h: n(e.h, 999), lo: n(e.lo, 999), xp: n(e.xp, 1e6), c: n(e.c, 1e6), it: e.it, m: n(e.m, 99), ok: e.ok ? 1 : 0, l: n(e.l, 999), p: n(e.p, 99) }));
  return q.length === dq.q.length ? { d: dq.d, q, s: dq.s ? 1 : 0 } : null;
}
