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

// ── 밤 불빛: 어두워지면 건물·집 창에 불이 켜지고, 영업시간(하루 자리 tod 0~1)이 끝나면 꺼진다 ──
// 하루 자리: 새벽 0 · 낮 0.125 · 해질녘 0.625 · 밤 0.75 ~ 1 (PHASES). [열기, 닫기] 사이에만 불이 켜진다
// 닫기가 1 을 넘으면 다음 새벽까지 (예: 1.05 = 새벽 조금 지나서). 여기 없는 터(다리·과수원·게시판 등)는 창이 없어 불도 없다
export const HOURS = {
  shop: [0.1, 0.86], // 상점: 새벽 끝 ~ 밤 초반
  smithy: [0.12, 0.8], // 작업장: 일찍 닫는다
  forge: [0.12, 0.8], // 제련소
  workshop: [0.12, 0.8], // 가구 공방
  seed: [0.1, 0.78], // 꽃집
  townhall: [0.12, 0.9], // 마을회관: 밤 모임까지
  museum: [0.15, 0.82], // 박물관
  gallery: [0.15, 0.82], // 미술관
  salon: [0.15, 0.88], // 미용실
  clothes: [0.15, 0.9], // 옷가게
  cafe: [0.12, 0.92], // 카페: 아침 일찍 열고 밤 늦게까지
  gacha: [0.15, 0.92], // 가차샵: 밤 늦게까지
  mercs: [0.1, 0.92], // 용병 사무소: 밤늦게까지
  magetower: [0.12, 1.05], // 마법탑: 새벽까지 수정이 빛난다
  training: [0.1, 0.88], // 훈련소: 아침 훈련부터 저녁 훈련까지
  ranch: [0.08, 0.8], // 사육장 관리소
  orchard: [0.08, 0.8], // 과수원 관리소
  dock: [0.05, 0.84], // 부두
  lighthouse: [0, 1.01], // 등대·망루: 밤새
};
// 집: 해질녘부터 늦은 밤까지 켜 두었다가 자러 간다 (집마다 조금씩 다르게 끈다)
export const HOME_HOURS = [0.6, 0.95];
// 지금 문을 열었는지 (불을 켤 시간인지)
export function openAt([a, b], tod) {
  const t = ((tod % 1) + 1) % 1;
  return b > 1 ? t >= a || t < b - 1 : t >= a && t < b;
}
