// 마을 게시판 창 (게시판 앞에서 X): [게시판 | 건물 업그레이드] 탭의 게시판 쪽
// 마을 공사 소식(건물마다 지금 단계와 모인 재료)과, 게시판 레벨마다 붙일 수 있게 되는 것을 보여 준다
// 건물 업그레이드 탭은 main.js bldTabs 가 붙인다 (공사 표지판은 Lv1 이 되면 치운다)
import { renderProgress } from './build.js';
import { buildLevel, opensOf, WOOD_LEVELS } from '../../shared/ages.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function renderBoardPanel(el, { v }) {
  if (!v) { el.innerHTML = '<h3>마을 게시판</h3><p class="inv-help">마을 소식을 받는 중이에요…</p>'; return; }
  const lv = buildLevel(v, 'board');
  const opens = opensOf('board');
  const from = lv >= WOOD_LEVELS && opens.length > WOOD_LEVELS ? WOOD_LEVELS : 0;
  el.innerHTML = `<h3>마을 게시판 <small>Lv${lv}</small></h3>`
    + '<h4>마을 공사 소식</h4><div class="board-news"></div>'
    + `<h4>게시판에 붙일 것</h4><ul class="build-goal">${opens.slice(from, from + WOOD_LEVELS).map((t, j) => { const i = from + j; return `<li class="${i < lv ? 'ok' : ''}">${i < lv ? '✔' : i === lv ? '▶' : '○'} Lv${i + 1} ${esc(t)}</li>`; }).join('')}</ul>`
    + '<p class="inv-help">게시판을 키우면 붙일 수 있는 것이 늘어나요. 건물 업그레이드 탭에서 재료를 내요.</p>';
  renderProgress(el.querySelector('.board-news'), v);
}
