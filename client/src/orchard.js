// 과수원 관리소 계산대 창: 과수원 과일나무 현황 (과일 · 심은 학생 · 단계 · 남은 열매 · 다음 일까지) · 나무 없애기
// 심기는 과수원 땅에 삽으로 (한 사람 한 그루) · 과수원 나무는 삽으로 못 파내고 여기서만 없앤다 (server/index.js orchardCut)
import { ei } from './emoji-icons.js';
import { PLANT, FRUIT_NAMES, inOrchard } from '../../shared/world.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const left = (t) => {
  const s = Math.max(0, Math.ceil((t - Date.now()) / 1000));
  return s >= 3600 ? `${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분` : s >= 60 ? `${Math.ceil(s / 60)}분` : `${s}초`;
};

// trees: 심은 것 [번호, { x, z, f, g, n, t, o }] (main.js plants) · me: 내 이름
export function renderOrchardPanel(el, { trees, me = '', send }) {
  const list = [...trees].filter(([, q]) => inOrchard(q.x, q.z)).sort(([, a], [, b]) => (b.o === me) - (a.o === me) || a.x - b.x);
  let h = '<h3>과수원 관리소</h3>';
  h += '<p class="inv-help">과수원 땅을 <b>삽</b>으로 파고 과일을 넣으면 과일나무가 자라요 (한 사람에 <b>한 그루</b>).<br>다 자란 나무는 누구나 흔들어 열매를 딸 수 있어요.</p>';
  h += `<p class="inv-label">과일나무 <small>${list.length}그루</small></p>`;
  if (!list.length) h += '<p class="inv-help">아직 심은 나무가 없어요. 첫 나무를 심어 봐요!</p>';
  for (const [id, q] of list) {
    const stage = PLANT.stageName.fruit[q.g] ?? '';
    const fruit = q.g >= 2 ? ` · 열매 ${q.n}/${PLANT.fruits}` : '';
    const next = q.t > Date.now() ? (q.g >= 2 ? ` · 다음 열매까지 ${left(q.t)}` : ` · 다음 단계까지 ${left(q.t)}`) : '';
    h += `<div class="shop-row"><div class="nm">${ei('🌳')} ${esc(FRUIT_NAMES[q.f] ?? q.f)}나무 <small>${q.o ? `${esc(q.o)}${q.o === me ? ' (나)' : ''}` : '누가 심었는지 몰라요'}</small></div>`;
    h += `<div class="btns"><button type="button" data-cut="${esc(id)}">없애기</button></div></div>`;
    h += `<p class="inv-help">${stage}${fruit}${next}</p>`;
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-cut]')) {
    b.onclick = () => {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '한 번 더 누르면 없어져요'; return; }
      send('orchardCut', b.dataset.cut);
    };
  }
}
