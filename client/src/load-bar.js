// 로딩 막대: 실제로 끝낸 일만큼만 찬다 (시간으로 어림하지 않는다). 모양은 style.css .ld-bar
// 한 일(name)이 얼마나 끝났는지 0~1 로 알리면 (loadDone), 아래 무게대로 더해 막대를 채운다. 되돌아가지는 않는다
// 무게: 2027-01-02 이 PC 에서 잰 시간 (0.1초 하나에 1). 기기마다 빠르기는 달라도 일끼리의 비는 비슷하다. 파일 받기(files)만 와이파이에 달려 어림한 값
const WORK = {
  files: 20, // 게임 파일 받기 (boot.js: 받은 크기)
  code: 24, // 게임 코드 처음 돌리기 (boot.js)
  build: 48, // 마을·들판·고양이 만들기 (main.js 위쪽)
  first: 30, // 첫 장면의 셰이더와 그리기
  field: 19, // 몬스터 종류마다 한 마리 (main.js fieldJobs)
  warm: 43, // 꾸미기·보스 견본 (main.js warmJobs)
  shader: 5, // 셰이더 마무리
  join: 15, // 접속 · 내 캐릭터 · 둘레 친구 · 마을 꾸밈
  zone: 1, // 지역 이동 가림막
};
const bar = document.querySelector('#loading .ld-bar');
let plan = {}, shown = 0;
// 막대를 비우고 이번에 할 일을 정한다
export function loadPlan(...names) {
  plan = Object.fromEntries(names.map((n) => [n, 0]));
  shown = 0;
  draw();
}
// 그 일이 k(0~1)만큼 끝났다. 이번에 할 일이 아니면 아무것도 하지 않는다
export function loadDone(name, k = 1) {
  if (!(k > plan[name])) return;
  plan[name] = Math.min(1, k);
  let sum = 0, all = 0;
  for (const n in plan) { sum += WORK[n] * plan[n]; all += WORK[n]; }
  if (sum / all - shown < 0.002) return;
  shown = sum / all;
  draw();
}
function draw() {
  bar.style.setProperty('--p', shown.toFixed(3));
  bar.setAttribute('aria-valuenow', Math.round(shown * 100));
}
// 막대가 화면에 나올 틈을 준다: 오래 걸리는 일 사이에서 기다린다. 창이 가려지면 장면이 안 오므로 0.1초면 그냥 간다
export const paint = () => new Promise((ok) => {
  const t = setTimeout(ok, 100);
  requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); ok(); }));
});
