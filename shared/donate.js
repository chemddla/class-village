// 학급 기부함 (서버·화면 같이 씀): 광장 북동쪽 기부함에 반 친구들이 돈을 모아, 목표를 채우면 반 모두에게 '마을 잔치'가 열린다
// - 잔치 동안 몬스터를 잡아 받는 경험치가 FEAST.xp 배 (server/index.js 몬스터 경험치)
// - 목표를 넘게 낸 돈은 다음 잔치 몫으로 남는다. 잔치 중에 목표가 또 차면 이번 잔치가 끝나는 대로 다음 잔치가 열린다
// - 누가 얼마나 냈는지 쌓아 순위로 보여 준다 (이름별, 지금까지 모두)
// 마을 저장: v.donate = { c: 지금 모인 돈, until: 잔치가 끝나는 시각(ms, 0 = 잔치 아님), n: 지금까지 연 잔치 수, by: { 이름: 낸 돈 } }
// 2026-12-17: 돈 쓸 곳이 모자라 만들었다
import { MONEY_MAX } from './shop.js';

export { DONATE } from './world.js'; // 광장 기부함 자리 (shared/ages.js 부딪히기도 쓴다)
export const DONATE_GOAL = 50000; // 잔치 한 번에 모을 돈 (C)
export const FEAST = { min: 60, xp: 1.5, testMin: 3 }; // 잔치 시간(분, 테스트 서버는 testMin) · 몬스터 경험치 배수
export const DONATE_STEPS = [100, 1000, 10000]; // 기부함 창의 내기 단추 (+ 전부)
const BY_MAX = 300; // 순위에 남기는 사람 수 (넘치면 적게 낸 사람부터 뺀다)

export function cleanDonate(d) {
  const num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
  const by = {};
  const list = Object.entries(d?.by && typeof d.by === 'object' ? d.by : {})
    .filter(([name]) => typeof name === 'string' && name.length > 0 && name.length <= 20)
    .map(([name, c]) => [name, num(c, MONEY_MAX)]).filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1]).slice(0, BY_MAX);
  for (const [name, c] of list) by[name] = c;
  return { c: num(d?.c, MONEY_MAX), until: num(d?.until, 8.64e15), n: num(d?.n, 1e6), by };
}

export const feastOn = (d, now = Date.now()) => (d?.until ?? 0) > now;
export const feastXp = (d, now = Date.now()) => (feastOn(d, now) ? FEAST.xp : 1);
// 지금 잔치를 열 수 있나 (목표가 찼고 잔치 중이 아님)
export const feastReady = (d, now = Date.now()) => !feastOn(d, now) && (d?.c ?? 0) >= DONATE_GOAL;
// 잔치 열기: 모인 돈에서 목표만큼 쓰고 끝나는 시각을 정한다 (d 를 바꾼다)
export function startFeast(d, now = Date.now(), test = false) {
  d.c -= DONATE_GOAL;
  d.until = now + (test ? FEAST.testMin : FEAST.min) * 60000;
  d.n += 1;
  return d;
}
// 낸 돈 순위 [[이름, 돈] …] (많이 낸 차례)
export const donateTop = (d, n = 5) => Object.entries(d?.by ?? {}).sort((a, b) => b[1] - a[1]).slice(0, n);
// 낼 수 없는 까닭 ('' = 낼 수 있음)
export function cannotDonate(n, money) {
  if (!Number.isInteger(n) || n < 1) return '낼 돈을 골라 봐요';
  if (n > money) return '가진 돈보다 많이 낼 수 없어요';
  return '';
}
