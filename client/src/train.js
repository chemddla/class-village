// 훈련소 접수대 창: 지금 받을 수 있는 직업·스킬 퀘스트를 받고, 1차·2차 직업을 고른다 (조건은 shared/world.js trainQuests · 받기는 서버 questTake · 진행은 J 퀘스트 창)
import { SKILLS, SKILL_QUESTS, ACTIVE_QUEST, JOB_LEVEL, JOB2_LEVEL, job2Options, trainQuests } from '../../shared/world.js';
import { eul, iga, ro } from '../../shared/josa.js';
import { ICO } from './icons.js';
import { SKILL_TALES, taleP } from './skill-tales.js';

export const questName = (id) => (id === 'job' ? '전직 퀘스트' : id === 'job2' ? '2차 전직 퀘스트' : `${SKILLS[id].name} 스킬 퀘스트`);
const LAST_LV = Math.max(JOB2_LEVEL, ...Object.keys(SKILL_QUESTS).map((k) => SKILLS[k].lv)); // 마지막 퀘스트가 열리는 레벨
const questLv = (id) => (id === 'job' ? JOB_LEVEL : id === 'job2' ? JOB2_LEVEL : SKILLS[id].lv);
function questText(id, job) {
  if (id === 'job') return '전사 · 궁수 · 마법사 · 도적 · 힐러 가운데<br>하나를 골라 그 직업 무기를 만들어요.';
  if (id === 'job2') return `${job2Options(job).length}갈래 가운데 하나를 골라<br>3단계를 마치면 2차 전직해요.`;
  const s = SKILLS[id], q = SKILL_QUESTS[id];
  if (q.passive) return `${q.who}와 함께하는 ${q.steps.length}단계 이야기예요.<br>2단계를 마치면 ${SKILLS[q.passive].name} 패시브를,<br>끝까지 하면 ${eul(s.name)} 배워요.`; // Lv 40: 스킬 둘을 함께
  const steps = q.active ? ACTIVE_QUEST.steps : q.steps;
  if (steps) return `${steps.map((st, i) => `${i + 1}. ${st.what}`).join('<br>')}<br>마치면 ${eul(s.name)} 배워요.`;
  if (s.type === 'passive') return `${q.mon ? `Lv ${q.mon[0]}~${q.mon[1]} ` : ''}${q.what} ${q.n.toLocaleString()}${q.unit ?? ''}<br>배우면 ${s.effect}`;
  return `${ro(q.needName)} 몬스터를 ${q.n}번 때려 ${eul(s.name)} 배우고<br>단축키에 넣어 한 번 써 봐요.`;
}

// me: { lv, job, j2, jq, sk } · tq: 받은 퀘스트 id 목록 · pick: 고른 1차 직업 { name, obj } (아직이면 null) · ico: 스킬 그림 · onJob·onJob2: 직업 고르는 창 열기
export function renderTrainPanel(el, { me, tq, pick, ico, send, onJob, onJob2 }) {
  const open = trainQuests(me), fresh = open.filter((id) => !tq.includes(id)), taken = open.filter((id) => tq.includes(id));
  const choose = taken.filter((id) => (id === 'job' ? !pick : id === 'job2' && !me.jq)), doing = taken.filter((id) => !choose.includes(id)); // choose: 받았지만 아직 직업을 안 고른 것
  const card = (id, foot) => `<div class="quest-card train-card"><span class="train-ico">${id === 'job' ? ICO.attack : id === 'job2' ? ICO.trophy : ico(id)}</span><div><h4>${questName(id)}<small>Lv ${questLv(id)}</small></h4>${taleP(SKILL_TALES[id]?.take)}<p>${questText(id, me.job)}</p>${foot}</div></div>`;
  let h = '<h3>훈련소 <small>직업을 고르고 퀘스트를 받는 곳</small></h3>';
  h += choose.map((id) => card(id, id === 'job' ? '<button type="button" data-job>직업 고르기</button>' : '<button type="button" data-job2>2차 직업 고르기</button>')).join('');
  h += fresh.map((id) => card(id, `<button type="button" data-take="${id}">퀘스트 받기</button>`)).join('');
  // 다음 레벨에 새로 열리는 것 하나
  for (let lv = me.lv + 1; lv <= LAST_LV; lv++) {
    const next = trainQuests({ ...me, lv }).filter((id) => !open.includes(id));
    if (!next.length) continue;
    h += `<p class="inv-help">${fresh.length ? '' : '지금은 새로 받을 퀘스트가 없어요.<br>'}Lv ${lv}에 ${iga(`<b>${next.map(questName).join(' · ')}</b>`)} 열려요.</p>`;
    break;
  }
  if (!open.length && me.lv >= LAST_LV) h += '<p class="inv-help">직업 · 스킬 퀘스트를 모두 마쳤어요!</p>';
  if (doing.length) h += `<p class="inv-help"><b>하고 있는 퀘스트</b> · J 퀘스트 창에서 볼 수 있어요</p>${doing.map((id) => card(id, id === 'job' ? `<p>${pick.name}의 길: 작업대에서 <b>${pick.obj}</b> 만들면 전직해요.</p><button type="button" data-job>다시 고르기</button>` : '')).join('')}`;
  el.innerHTML = h;
  for (const b of el.querySelectorAll('[data-take]')) b.onclick = () => { b.disabled = true; send('questTake', b.dataset.take); };
  el.querySelector('[data-job]')?.addEventListener('click', onJob);
  el.querySelector('[data-job2]')?.addEventListener('click', onJob2);
}
