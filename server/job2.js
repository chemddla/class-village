// 2차 전직 퀘스트 (서버): 갈래 고르기 · 포기하기 · 단계 쌓기 · 무기를 만들면 2차 직업이 됨 (데이터는 shared/world.js JOB2, 설계는 docs/2차_전직_설계.md)
// 학생 저장 항목: j2 2차 직업 (정해지면 못 바꿈) · jq 진행 중인 갈래 · js 진행 중인 단계(1~) · jn 지금 단계에 쌓은 양
// 화면과 주고받는 것:
//   학생 → 서버  job2Pick: 2차 직업 id (그 갈래로 시작) · job2Quit (진행 중인 갈래 포기)
//   서버 → 학생  job2No: 못 한 까닭 · job2Step: [갈래 id, 마친 단계, 받은 경험치] (단계를 마쳤을 때)
import { levelOf, JOB2, job2Open } from '../shared/world.js';
import { ownList, ownText } from '../shared/shop.js';

// 지금 진행 중인 단계 데이터 (없으면 null)
export const job2Step = (p) => (p?.jq && !p.j2 ? JOB2[p.jq]?.steps[(p.js || 1) - 1] ?? null : null);

// 고를 수 없는 까닭 (고를 수 있으면 '')
export function job2CannotPick(p, id) {
  if (!Object.hasOwn(JOB2, id)) return '없는 직업이에요';
  if (p.j2) return '2차 전직을 이미 마쳤어요';
  if (JOB2[id].base !== p.job) return `${JOB2[id].name}는 다른 직업의 2차 전직이에요`;
  if (!job2Open(p.job, levelOf(p.xp).lv, p.j2)) return '아직 2차 전직 퀘스트가 열리지 않았어요';
  if (p.jq) return '진행 중인 2차 전직 퀘스트를 먼저 포기해야 다른 길을 고를 수 있어요';
  return '';
}
export function job2Pick(p, id) {
  const why = job2CannotPick(p, id);
  if (why) return why;
  p.jq = id;
  p.js = 1;
  p.jn = 0;
  return '';
}
// 포기: 쌓은 것은 사라지고 다시 고른다 (횟수 제한 없음 · 가방 재료는 그대로)
export function job2Quit(p) {
  if (!p.jq || p.j2) return false;
  p.jq = '';
  p.js = 0;
  p.jn = 0;
  return true;
}
// 지금 단계에 n 만큼 쌓는다 (by 가 맞을 때만). 다 차면 다음 단계로 넘어가고 경험치를 준다. 돌려줌: 마친 단계 번호 (안 마쳤으면 0)
export function job2Add(p, by, n = 1) {
  const st = job2Step(p);
  if (!st || st.by !== by || by === 'make' || !(n > 0)) return 0;
  p.jn = Math.min(st.n, (p.jn ?? 0) + Math.floor(n));
  return p.jn >= st.n ? job2StepDone(p) : 0;
}
// 이어서 세는 일(chain)이 끊김: 지금 단계가 그것이면 처음부터
export function job2Reset(p, by) {
  if (job2Step(p)?.by === by) p.jn = 0;
}
function job2StepDone(p) {
  const done = p.js;
  p.xp += JOB2[p.jq].steps[done - 1].xp ?? 0;
  p.js = done + 1;
  p.jn = 0;
  return done;
}
// 마지막 단계(무기 만들기)를 마침: 2차 직업이 정해지고 그 2차 무기를 가진다 (목검·돌검은 그대로 남는다)
export function job2Finish(p) {
  if (job2Step(p)?.by !== 'make') return false;
  p.j2 = p.jq;
  giveJob2Tool(p);
  p.jq = '';
  p.js = 0;
  p.jn = 0;
  return true;
}
// 시험 서버: 지금 단계를 바로 마침 (무기 단계면 2차 직업이 됨). 돌려줌: 마친 단계 번호 (아무것도 안 했으면 0)
export function job2Next(p) {
  const st = job2Step(p);
  if (!st) return 0;
  const at = p.js;
  if (st.by === 'make') return job2Finish(p) ? at : 0;
  p.jn = st.n;
  return job2StepDone(p);
}
// 시험 서버: 그 갈래로 2차 전직을 끝까지 (pick 이 안 되면 '' 아닌 까닭)
export function job2Complete(p, id) {
  if (p.jq !== id) { job2Quit(p); const why = job2Pick(p, id); if (why) return why; }
  while (!p.j2 && job2Next(p));
  return p.j2 ? '' : '끝내지 못했어요';
}
// 2차 무기(JOB2[j2].tool)를 가방(도구)에 넣는다. 이미 있으면 그대로. 돌려줌: 새로 넣었으면 그 무기 이름
export function giveJob2Tool(p) {
  const t = JOB2[p.j2]?.tool;
  if (!t || ownList(p.own).includes(t)) return '';
  p.own = ownText([...ownList(p.own), t]);
  return t;
}
// 1차 직업이 바뀜 (시험 서버 바로 전직): 2차 전직도 처음부터
export function job2Clear(p) {
  const tool = JOB2[p.j2]?.tool;
  if (tool) p.own = ownText(ownList(p.own).filter((k) => k !== tool));
  p.j2 = '';
  p.jq = '';
  p.js = 0;
  p.jn = 0;
}

export function setupJob2(room) {
  const tell = (client, p, done) => { if (done) client.send('job2Step', [p.j2 || p.jq, done, JOB2[p.j2 || p.jq].steps[done - 1].xp ?? 0]); };
  room.onMessage('job2Pick', (client, id) => {
    const p = room.state.players.get(client.sessionId);
    if (!p || typeof id !== 'string') return;
    const why = job2Pick(p, id);
    if (why) client.send('job2No', why);
  });
  room.onMessage('job2Quit', (client) => {
    const p = room.state.players.get(client.sessionId);
    if (p) job2Quit(p);
  });
  return { tell };
}
