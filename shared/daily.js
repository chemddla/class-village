// 일일 퀘스트: 하루(한국 시간)마다 학생마다 3개. 레벨에 맞춰 목표 수·보상이 커지고, 가진 도구로 할 수 있는 것만 나온다
// 다 하면 퀘스트 창에서 '보상 받기' → 경험치 · 돈(C) · 재료 (server/daily.js)
// 저장 (who.dq): { d: 날짜 'YYYY-MM-DD', q: [{ k 종류, n 목표, h 한 만큼, lo 몬스터 최소 Lv, xp, c, it 재료 id, m 재료 개수, ok 받았으면 1 }] }
import { xpNeed } from './world.js';

// need: 있어야 하는 도구 (없으면 안 나온다) · n(lv): 목표 수
export const DAILY = {
  grab: { icon: '🧺', title: '줍기', text: (q) => `땅에 떨어진 목재·돌·과일 ${q.n}개 줍기`, n: (lv) => 10 + lv },
  flower: { icon: '🌼', title: '꽃 꺾기', text: (q) => `꽃 ${q.n}송이 꺾기`, n: (lv) => 3 + Math.floor(lv / 5) },
  mon: { icon: '⚔️', title: '몬스터 사냥', text: (q) => `Lv ${q.lo} 이상 몬스터 ${q.n}마리 쓰러뜨리기`, n: (lv) => 5 + Math.floor(lv / 3) },
  chop: { icon: '🪓', title: '나무하기', need: 'axe', text: (q) => `도끼로 나무 ${q.n}번 찍기`, n: (lv) => 8 + Math.floor(lv / 2) },
  mine: { icon: '⛏️', title: '돌 캐기', need: 'pickaxe', text: (q) => `곡괭이로 바위 ${q.n}번 캐기`, n: (lv) => 8 + Math.floor(lv / 2) },
  fish: { icon: '🎣', title: '낚시', need: 'rod', text: (q) => `물고기 ${q.n}마리 낚기`, n: (lv) => 3 + Math.floor(lv / 5) },
  bug: { icon: '🦋', title: '곤충 채집', need: 'net', text: (q) => `곤충 ${q.n}마리 잡기`, n: (lv) => 3 + Math.floor(lv / 5) },
};
export const DAILY_N = 3;
// 재료 보상: Lv 1~9 · 10~19 · 20~ 마다 고를 재료와 개수
const MAT_TIERS = [
  { m: 2, items: ['oakHard', 'pineHard', 'birchHard', 'shinystone'] },
  { m: 2, items: ['ironore', 'shinystone', 'oakOld', 'pineOld'] },
  { m: 3, items: ['goldore', 'ironore', 'birchOld', 'peachwoodOld'] },
];

// 오늘 날짜 (한국 시간, 자정에 바뀐다)
export const dailyDay = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);

// 오늘의 퀘스트 뽑기 (own: 가진 도구 목록)
export function rollDaily(lv, own, rand = Math.random, day = dailyDay()) {
  const pool = Object.keys(DAILY).filter((k) => !DAILY[k].need || own.includes(DAILY[k].need));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const tier = MAT_TIERS[Math.min(MAT_TIERS.length - 1, Math.floor(lv / 10))];
  return {
    d: day,
    q: pool.slice(0, DAILY_N).map((k) => ({
      k, n: DAILY[k].n(lv), h: 0, lo: k === 'mon' ? Math.max(1, lv - 5) : 0,
      xp: Math.round(xpNeed(lv) * 0.3), c: 20 + lv * 10, it: tier.items[Math.floor(rand() * tier.items.length)], m: tier.m, ok: 0,
    })),
  };
}

// 저장한 것을 다시 검사 (이상하면 null → 새로 뽑는다)
export function cleanDaily(dq) {
  if (!dq || typeof dq.d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dq.d) || !Array.isArray(dq.q) || dq.q.length > DAILY_N) return null;
  const n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
  const q = dq.q.filter((e) => e && Object.hasOwn(DAILY, e.k) && typeof e.it === 'string' && e.it.length <= 40)
    .map((e) => ({ k: e.k, n: Math.max(1, n(e.n, 999)), h: n(e.h, 999), lo: n(e.lo, 999), xp: n(e.xp, 1e6), c: n(e.c, 1e6), it: e.it, m: n(e.m, 99), ok: e.ok ? 1 : 0 }));
  return q.length === dq.q.length ? { d: dq.d, q } : null;
}
