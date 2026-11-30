// 우리 집 (화면): 가구 공방 작업대 창 (집 부품·가구 만들기). 규칙은 shared/house.js, 실제 만들기는 서버(server/home.js)
import { WOOD_BY_ID } from '../../shared/world.js';
import { MATS, countMat } from '../../shared/ages.js';
import { PARTS, FURNITURE, TREES, HOUSE_ITEMS, craftCost, craftPrice, cannotCraft } from '../../shared/house.js';
import { fmtC } from './shop.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
export const treeColor = (tree) => hex(WOOD_BY_ID[tree].inner);
// 가방 칸에 쓰는 모양: { icon, color }
export function houseIcon(id) {
  const it = HOUSE_ITEMS[id];
  return it && { icon: it.def.icon, color: it.tree ? treeColor(it.tree) : undefined };
}
const treeName = (t) => WOOD_BY_ID[t].name.replace(' 목재', '');

// tree: 고른 나무 · setTree(나무) · lv: 가구 공방 레벨 · shop: 상점 레벨
export function renderFurnPanel(el, { bag, lv = 0, shop = 0, money = 0, tree, setTree, send }) {
  let h = `<h3>🪑 ${lv ? `가구 공방 Lv${lv}` : '공방 작업대'} <small>집 부품 · 가구를 만들어요</small></h3>`;
  if (!lv) h += '<p class="inv-help">🔒 가구 공방이 <b>Lv1</b>이 되면 집 부품을 만들 수 있어요.<br>가구 공방 표지판에서 <b>F</b>로 반 친구들과 함께 지어요.</p>';
  else if (lv < 5) h += '<p class="inv-help">가구 공방 레벨이 오르면 만들 것이 늘고 <b>내 집 터</b>도 넓어져요.</p>';
  h += '<div class="shop-tabs">' + TREES.map((t) => `<button type="button" data-tree="${t}" class="${t === tree ? 'on' : ''}" style="border-bottom:3px solid ${treeColor(t)}">${esc(treeName(t))} ${countMat(bag, t)}</button>`).join('') + '</div>';
  h += '<p class="inv-help">고른 나무 색으로 만들어져요. 가방: ' + ['branch', 'stone', 'hardwood', 'oldwood', 'flower'].map((m) => `${MATS[m].name} ${countMat(bag, m)}`).join(' · ') + (shop ? ` · 가진 돈 ${fmtC(money)}` : '') + '</p>';
  const row = (def) => {
    const id = 'tree' in def.cost ? `${def.id}_${tree}` : def.id;
    const it = HOUSE_ITEMS[id];
    const have = bag.get(id) ?? 0;
    const opts = { bag, lv, shop, money, have };
    const why = cannotCraft(id, 1, opts);
    const price = craftPrice(id, shop);
    const cost = Object.entries(craftCost(id)).map(([m, k]) => `${MATS[m].name} ${k}`).join(' · ');
    const head = `<div class="nm">${def.icon} ${esc(it.name)}${have ? ` <small>가방 ${have}</small>` : ''}<span class="pr">${esc(cost)}${price ? ` · ${fmtC(price)}` : ''}</span></div>`;
    if (def.lv > lv) return `<div class="shop-row owned">${head}<p class="note">🔒 ${esc(why)}</p></div>`;
    const five = !cannotCraft(id, 5, opts);
    return `<div class="shop-row">${head}<div class="btns"><button type="button" data-craft="${id}" data-n="1" ${why ? 'disabled' : ''}>만들기</button>`
      + `<button type="button" data-craft="${id}" data-n="5" ${five ? '' : 'disabled'}>5개</button>${why ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
  };
  const byLv = (a, b) => a.lv - b.lv;
  h += '<p class="inv-label">🏠 집 부품</p>' + [...PARTS].sort(byLv).map(row).join('');
  h += '<p class="inv-label">🛋️ 가구</p>' + [...FURNITURE].sort(byLv).map(row).join('');
  h += '<p class="inv-help">첫 오두막: 바닥 4 · 벽 7 · 문 1 · 풀 지붕 조각 4 (내 집 터에 짓기는 준비 중)</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tree]')) b.onclick = () => setTree(b.dataset.tree);
  for (const b of el.querySelectorAll('button[data-craft]')) b.onclick = () => send('homeCraft', [b.dataset.craft, Number(b.dataset.n)]);
}
