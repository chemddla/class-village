// 테스트 서버 전용 외형 꾸미기 창: 고른 값만 담은 look 객체를 onChange 로 넘긴다
// 남자·여자와 머리·눈·코·입은 여기 없다: 미용실 의자에서 머리 하기로 한꺼번에 바뀐다 (salon.js)
import { COLORS, LOOK_OUTFITS } from '../../shared/world.js';
import { OUTFITS, HATS, SHOE_STYLES } from './villager/villager.js';
import { lookFor } from './character.js';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const SKINS = ['#ffe2cc', '#ffd3b4', '#e3ad84', '#a8714f'];
const SHOE_COLORS = ['#e2574c', '#f2d04b', '#4f9a5a', '#7ac8ff', '#8a6fd1', '#f28aa0', '#f7f4ec', '#2b2b33', '#8a5a3c'];
const BOTTOMS = { shorts: '반바지', pants: '긴바지', skirt: '치마' };
const BOTTOM_COLORS = ['#3f5f8f', '#2b2b33', '#6b4a35', '#c9b48a', '#4f6b45', '#8a8f99', '#fff3dc', '#f28aa0', '#e2574c'];
const TOGGLES = { glasses: '안경', crown: '왕관', backpack: '가방' };

export function createLookEditor({ panel, button, getColor, onChange }) {
  let look = {};
  const groups = [];
  // 부위마다 안쪽 탭 하나: 탭을 고르면 그 부위의 종류·색 줄만 보인다 (다 펼치면 창이 너무 길었다)
  const title = document.createElement('h3');
  title.textContent = '꾸미기';
  const tabBar = document.createElement('div');
  tabBar.className = 'shop-tabs look-tabs';
  panel.append(title, tabBar);
  const tabs = [];
  let pane = null;
  const showTab = (t) => { for (const x of tabs) { x.b.classList.toggle('on', x === t); x.pane.classList.toggle('hidden', x !== t); } };
  const tab = (name) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    pane = document.createElement('div');
    const t = { b, pane };
    b.onclick = () => showTab(t);
    tabs.push(t);
    tabBar.appendChild(b);
    panel.appendChild(pane);
  };
  const row = (title) => {
    const h = document.createElement('h4');
    h.textContent = title;
    const d = document.createElement('div');
    d.className = 'look-row';
    pane.append(h, d);
    return d;
  };
  const add = (parent, { label, color, patch, isOn }) => {
    const b = document.createElement('button');
    b.type = 'button';
    if (color) { b.className = 'swatch'; b.style.background = color; b.setAttribute('aria-label', label); } else b.textContent = label;
    b.onclick = () => { look = { ...look, ...(typeof patch === 'function' ? patch() : patch) }; refresh(); onChange(look); };
    groups.push({ b, isOn });
    parent.appendChild(b);
  };
  const cur = () => lookFor(getColor(), look);

  // 상의: 모양과 색
  tab('상의');
  const fit = row('종류');
  for (const [k, f] of Object.entries(OUTFITS)) if (LOOK_OUTFITS.includes(k)) add(fit, { label: f.label, patch: { outfit: k }, isOn: () => (cur().outfit ?? 'tee') === k });
  const top = row('색');
  for (const c of COLORS.map(hex)) add(top, { label: c, color: c, patch: { top: c }, isOn: () => cur().top === c });
  // 하의: 고르면 bottomSet 으로 못 박아, 긴바지가 딸린 상의를 입어도 고른 하의를 그대로 입는다 (villager.js buildBody)
  const shownBottom = () => { const o = cur(); return o.bottomSet ? o.bottom : OUTFITS[o.outfit]?.pants ? 'pants' : o.bottom; };
  tab('하의');
  const bottoms = row('종류');
  for (const [k, label] of Object.entries(BOTTOMS)) add(bottoms, { label, patch: { bottom: k, bottomSet: true }, isOn: () => shownBottom() === k });
  const bottomCol = row('색');
  for (const c of BOTTOM_COLORS) add(bottomCol, { label: c, color: c, patch: () => ({ bottomColor: c, bottom: shownBottom(), bottomSet: true }), isOn: () => cur().bottomColor === c });
  tab('모자');
  const hats = row('종류');
  for (const [k, h] of Object.entries(HATS)) add(hats, { label: h.label, patch: () => ({ hat: cur().hat === k ? 'none' : k }), isOn: () => cur().hat === k });
  // 신발: 기본은 맨발. 모양을 고르면 지금 색(없으면 빨강)으로, 색을 고르면 지금 모양(없으면 운동화)으로 신는다
  tab('신발');
  const shoes = row('종류');
  add(shoes, { label: '맨발', patch: { shoes: null, shoeStyle: null }, isOn: () => !cur().shoes });
  for (const [k, s] of Object.entries(SHOE_STYLES)) add(shoes, { label: s.label, patch: () => ({ shoeStyle: k, shoes: cur().shoes ?? SHOE_COLORS[0] }), isOn: () => !!cur().shoes && (cur().shoeStyle ?? 'sneaker') === k });
  const shoeCol = row('색');
  for (const c of SHOE_COLORS) add(shoeCol, { label: c, color: c, patch: () => ({ shoes: c, shoeStyle: cur().shoeStyle ?? 'sneaker' }), isOn: () => cur().shoes === c });
  tab('피부');
  const skin = row('색');
  for (const c of SKINS) add(skin, { label: c, color: c, patch: { skin: c }, isOn: () => cur().skin === c });
  tab('소품');
  const acc = row('종류');
  for (const [k, label] of Object.entries(TOGGLES)) add(acc, { label, patch: () => ({ [k]: !cur()[k] }), isOn: () => !!cur()[k] });

  showTab(tabs[0]);

  function refresh() { for (const g of groups) g.b.classList.toggle('on', g.isOn()); }
  button.onclick = () => { panel.classList.toggle('hidden'); refresh(); };

  return {
    show(v) { button.classList.toggle('hidden', !v); if (!v) panel.classList.add('hidden'); },
    set(v) { look = v; refresh(); },
    get look() { return look; },
  };
}
