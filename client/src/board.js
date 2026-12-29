// 마을 게시판 창 (게시판 앞에서 X): [게시판 | 건물 업그레이드] 탭의 게시판 쪽
// 위에서부터 선생님 공지 → 저절로 붙는 마을 소식(shared/board.js newsText) → 접어 둔 마을 공사 소식·게시판 레벨마다 열리는 것
// 건물 업그레이드 탭은 main.js bldTabs 가 붙인다 (공사 표지판은 Lv1 이 되면 치운다)
import { goalRows, renderProgress } from './build.js';
import { ICO } from './icons.js';
import { buildLevel, opensOf, WOOD_LEVELS } from '../../shared/ages.js';
import { newsText, agoText } from '../../shared/board.js';

const NEWS_ICO = { built: 'hammer', store: 'box', feast: 'donate', decor: 'sparkles', museum: 'hall', fish: 'fish', bug: 'bug', fossil: 'pickaxe', level: 'trophy', job: 'train', dungeon: 'attack', raid: 'merc', home: 'home', art: 'image' };
const FEW = 8; // 처음에 보이는 소식 수
const open = { more: false, build: false, goal: false }; // 펼쳐 두었나 (소식이 와서 다시 그려도 그대로)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function renderBoardPanel(el, { v, board, redraw }) {
  if (!v) { el.innerHTML = '<h3>마을 게시판</h3><p class="inv-help">마을 소식을 받는 중이에요…</p>'; return; }
  const lv = buildLevel(v, 'board');
  const opens = opensOf('board');
  const from = lv >= WOOD_LEVELS && opens.length > WOOD_LEVELS ? WOOD_LEVELS : 0;
  const notes = board?.notes ?? [], news = board?.news ?? [];
  const row = (e) => `<li>${ICO[NEWS_ICO[e.k]] ?? ''}<span>${esc(newsText(e))} <small>${agoText(e.t)}</small></span></li>`;
  const fold = (k, title, body) => `<details class="done-fold" data-k="${k}"${open[k] ? ' open' : ''}><summary>${title}</summary>${body}</details>`;
  el.innerHTML = `<h3>마을 게시판 <small>Lv${lv}</small></h3>`
    + '<h4 class="board-h">선생님 공지</h4>'
    + (notes.length ? notes.map((e) => `<div class="board-note"><p>${esc(e.s)}</p><small>${agoText(e.t)}</small></div>`).join('') : '<p class="inv-help">아직 붙은 공지가 없어요.</p>')
    + '<h4 class="board-h">코숏이 전하는 마을 소식</h4>'
    + (news.length ? `<ul class="town-news">${news.slice(0, open.more ? undefined : FEW).map(row).join('')}</ul>` : '<p class="inv-help">아직 소식이 없다냥. 건물을 짓거나 전설의 물고기를 낚으면 여기에 붙는다냥!</p>')
    + (news.length > FEW ? `<button type="button" class="shop-all board-more">${open.more ? '접기' : `지난 소식 ${news.length - FEW}개 더 보기`}</button>` : '')
    + fold('build', '마을 공사 소식', '<div class="board-news"></div>')
    + fold('goal', '게시판을 키우면 열리는 것', `<ul class="build-goal">${goalRows(opens, from, lv)}</ul>`);
  renderProgress(el.querySelector('.board-news'), v);
  for (const d of el.querySelectorAll(':scope > .done-fold')) d.ontoggle = () => { open[d.dataset.k] = d.open; };
  const more = el.querySelector('.board-more');
  if (more) more.onclick = () => { open.more = !open.more; redraw(); };
}
