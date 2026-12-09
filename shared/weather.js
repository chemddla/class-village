// 날씨와 하루 시간 (서버·화면이 같이 쓴다)
// 하루는 새벽 → 낮 → 해질녘 → 밤 → (다시 새벽) 순서로 흐른다. 서버가 하루 중 어디쯤인지(state.tod)와 날씨(state.wx)를 정해 모두에게 알린다
// 날씨는 하루 시간과 따로, 정해진 시간마다 무작위로 바뀐다 (맑은 날이 가장 자주)

// 하루 한 바퀴의 길이 (초). 실제 수업 서버는 60분 (낮 30분·밤 15분·새벽과 해질녘 7분 반씩), 테스트 서버는 24분 (낮 12분·밤 6분)
export const DAY_LEN = { real: 60 * 60, test: 24 * 60 };
// 하루 시간 구간: 한 바퀴(0~1) 중 차지하는 몫. 이 순서대로 흐른다
export const PHASES = [
  { id: 'dawn', name: '새벽', icon: '🌅', len: 0.125 },
  { id: 'day', name: '낮', icon: '☀️', len: 0.5 },
  { id: 'dusk', name: '해질녘', icon: '🌇', len: 0.125 },
  { id: 'night', name: '밤', icon: '🌙', len: 0.25 },
];
// 한 바퀴 중 자리(0~1) → 구간 시작 자리
export const PHASE_AT = (() => {
  let a = 0;
  return Object.fromEntries(PHASES.map((p) => { const at = a; a += p.len; return [p.id, at]; }));
})();
// 지금 하루 구간 (tod: 0~1)
export function phaseOf(tod) {
  let a = 0;
  const t = ((tod % 1) + 1) % 1;
  for (const p of PHASES) { a += p.len; if (t < a) return p; }
  return PHASES[PHASES.length - 1];
}

// 날씨: weight 고를 확률(상대값) · last 한 번 이어지는 시간 [최소, 최대] (초, 실제 서버·테스트 서버 같음)
export const WEATHERS = [
  { id: 'clear', name: '맑음', icon: '☀️', weight: 5, last: [6 * 60, 12 * 60] },
  { id: 'rain', name: '비', icon: '🌧️', weight: 2, last: [3 * 60, 6 * 60] },
  { id: 'snow', name: '눈', icon: '❄️', weight: 1, last: [10 * 60, 20 * 60] }, // 눈은 길게: 눈이 쌓이고(1분) 눈덩이를 찾아 굴려 눈사람을 만들 시간 (shared/snow.js)
  { id: 'petals', name: '벚꽃잎', icon: '🌸', weight: 1, last: [3 * 60, 6 * 60] },
  { id: 'leaves', name: '낙엽', icon: '🍂', weight: 1, last: [3 * 60, 6 * 60] },
];
export const WEATHER_BY_ID = Object.fromEntries(WEATHERS.map((w) => [w.id, w]));
// 다음 날씨 고르기 (지금과 같은 날씨는 피한다: 바뀐 느낌이 나게)
export function pickWeather(now, rand = Math.random) {
  const pool = WEATHERS.filter((w) => w.id !== now);
  const total = pool.reduce((a, w) => a + w.weight, 0);
  let r = rand() * total;
  for (const w of pool) if ((r -= w.weight) < 0) return w;
  return pool[0];
}
// 그 날씨가 이어질 시간 (초). 테스트 서버도 줄이지 않는다 (너무 자주 바뀌어 어지러웠음)
export const weatherLast = (w, test, rand = Math.random) => w.last[0] + rand() * (w.last[1] - w.last[0]);
