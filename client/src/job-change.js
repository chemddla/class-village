// 마을회관 창구의 직업 바꾸기 탭 (화면): 바꿀 직업을 누르면 설명과 받는 무기가 나오고, 되물은 뒤 서버에 jobChange 를 보낸다
// 값·규칙은 shared/jobchange.js, 서버는 server/jobchange.js
import { JOBS, JOB2, JOB_LEVEL, jobTitle } from '../../shared/world.js';
import { ro } from '../../shared/josa.js';
import { jobChangeTier, jobChangePrice, jobChangeOptions, jobChangeTools, cannotChangeJob } from '../../shared/jobchange.js';
import { ei } from './emoji-icons.js';
import { toolSvg } from './item-icons.js';
import { askBox } from './ask.js';
import { fmtC } from './shop.js';
import { JOB_INFO } from './job-pick.js';

let pick = ''; // 고른 직업 id (직업이 바뀌면 비운다)

const WOOD = { woodSword: '나무 한손검', bow: '나무 활', staff: '나무 지팡이', dagger: '나무 단검', woodCross: '나무 십자가' };
const toolName = (t) => WOOD[t] ?? Object.values(JOB2).find((j) => j.tool === t)?.weapon ?? t;

export function renderJobChangePanel(el, { job, j2, jq, money, send, redraw }) {
  const tier = jobChangeTier(job, j2);
  let h = `<h3>직업 바꾸기 <small>가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  if (!tier) {
    el.innerHTML = `${h}<p class="inv-help">${ei('🔒')} 아직 직업이 없어요.<br>Lv ${JOB_LEVEL}에 <b>전직 퀘스트</b>를 마친 뒤에 바꿀 수 있어요.</p>`;
    return;
  }
  const price = jobChangePrice(job, j2), ids = jobChangeOptions(job, j2), poor = money < price;
  if (!ids.includes(pick)) pick = '';
  const nameOf = (k) => (tier === 2 ? JOB2[k] : JOBS[k]).name;
  const cell = (k) => `<button type="button" data-jc="${k}" class="${k === pick ? 'on' : ''}">${toolSvg(tier === 2 ? JOB2[k].tool : JOBS[k].weapon) ?? ''}<span>${nameOf(k)}</span></button>`;
  h += `<p class="inv-help">지금 직업: <b>${jobTitle(job, j2)}</b><br>${tier === 2 ? '2차 직업은 다른 계열로도 바꿀 수 있어요.' : '2차 전직을 하기 전에는 1차 직업끼리 바꿔요.'}<br>한 번 바꿀 때마다 <b>${fmtC(price)}</b>이 들어요.</p>`;
  if (tier === 1) h += `<div class="jc-grid">${ids.map(cell).join('')}</div>`;
  else for (const b of Object.keys(JOBS)) {
    const list = ids.filter((k) => JOB2[k].base === b);
    if (list.length) h += `<p class="inv-label">${JOBS[b].name} 계열</p><div class="jc-grid">${list.map(cell).join('')}</div>`;
  }
  if (pick) {
    const text = tier === 2 ? `${JOB2[pick].look}<br>특성 · ${JOB2[pick].trait}` : JOB_INFO[pick].text;
    h += `<div class="jc-info"><b>${nameOf(pick)}</b><p>${text.replaceAll('. ', '.<br>')}</p>`
      + `<p>받는 무기: ${jobChangeTools(job, j2, pick).map((t) => `<b>${toolSvg(t) ?? ''}${toolName(t)}</b>`).join(' · ')}</p></div>`
      + `<button type="button" class="shop-all" data-jc-go ${poor ? 'disabled' : ''}>${ro(nameOf(pick))} 바꾸기 (${fmtC(price)})</button>`;
    if (poor) h += `<p class="inv-help">${ei('🔒')} ${cannotChangeJob(pick, { job, j2, money })}</p>`;
  } else h += '<p class="inv-help">바꿀 직업을 눌러 보세요.</p>';
  h += '<p class="inv-help jc-note">레벨과 전에 쓰던 무기는 그대로 남아요.<br>직업 스킬은 새 직업 것을 배워서 써요.<br>전 직업으로 돌아오면 배운 스킬을 다시 써요.</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('[data-jc]')) b.onclick = () => { pick = b.dataset.jc; redraw(); el.querySelector('[data-jc-go]')?.scrollIntoView({ block: 'nearest' }); }; // 목록이 길면 설명과 바꾸기 단추가 보이게 내린다
  const go = el.querySelector('[data-jc-go]');
  if (go) go.onclick = async () => {
    const to = pick;
    if (await askBox(`${fmtC(price)}을 내고 ${ro(nameOf(to))} 바꿀까요?${jq ? '\n하고 있던 2차 전직 퀘스트는 사라져요.' : ''}`, { title: '직업 바꾸기', yes: '바꾸기', no: '그만두기' })) send('jobChange', to);
  };
}
