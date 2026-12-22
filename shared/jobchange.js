// 직업 바꾸기 (마을회관 창구의 직업 바꾸기 탭): 1차 직업은 1차끼리, 2차 직업은 계열을 넘어 어느 2차 직업으로든 (서버 server/jobchange.js · 화면 client/src/job-change.js)
//   값은 바꿀 때마다 낸다. 전에 쓰던 무기와 배운 스킬은 남아 있어, 그 직업으로 돌아오면 다시 쓴다
import { JOBS, JOB2 } from './world.js';
import { MONEY } from './shop.js';

export const JOB_CHANGE_PRICE = { 1: 10000, 2: 100000 }; // 1차 · 2차 직업을 바꾸는 값 (원)
// 지금 몇 차 직업을 바꾸는지: 0 아직 전직 전 · 1 1차 직업 · 2 2차 직업
export const jobChangeTier = (job, j2 = '') => (JOB2[j2] ? 2 : job && JOBS[job] ? 1 : 0);
export const jobChangePrice = (job, j2 = '') => JOB_CHANGE_PRICE[jobChangeTier(job, j2)] ?? 0;
// 바꿀 수 있는 직업 id 들 (지금 직업과 만드는 중인 2차 직업(soon)은 뺀다)
export function jobChangeOptions(job, j2 = '') {
  const tier = jobChangeTier(job, j2);
  if (tier === 1) return Object.keys(JOBS).filter((k) => k && k !== job);
  if (tier === 2) return Object.keys(JOBS).flatMap((b) => Object.keys(JOB2).filter((k) => JOB2[k].base === b && k !== j2 && !JOB2[k].soon)); // 계열(1차 직업) 차례로
  return [];
}
// 바꾸면 받는 기본 무기: 1차는 나무 무기, 2차는 그 2차 무기 (계열이 바뀌면 그 계열의 나무 무기도)
export function jobChangeTools(job, j2, id) {
  if (jobChangeTier(job, j2) !== 2) return JOBS[id] ? [JOBS[id].weapon] : [];
  const J = JOB2[id];
  return J ? [J.tool, ...(J.base === job ? [] : [JOBS[J.base].weapon])] : [];
}
// 바꿀 수 없는 까닭 (바꿀 수 있으면 '')
export function cannotChangeJob(id, { job = '', j2 = '', money = 0 }) {
  if (!jobChangeTier(job, j2)) return '전직한 뒤에 바꿀 수 있어요';
  if (id === (j2 || job)) return '지금 내 직업이에요';
  if (!jobChangeOptions(job, j2).includes(id)) return '바꿀 수 없는 직업이에요';
  const price = jobChangePrice(job, j2);
  if (money < price) return `돈이 모자라요. ${(price - money).toLocaleString()}${MONEY} 더 모아 봐요`;
  return '';
}
