// 마을 창고 (화면): 광장의 커다란 나무 궤짝 · 넣기/꺼내기 창 · 꾸미기 작업대 창의 개설/레벨 올리기 줄 (규칙은 shared/store.js, 서버는 server/store.js)
import * as THREE from 'three';
import { paint, skinToon, addOutline } from './materials.js';
import { mergeSkinned, wear } from './surface.js';
import { SHOP_REACH, itemName, LACK } from '../../shared/shop.js';
import { MATS, countMat } from '../../shared/ages.js';
import { STORE, STORE_LV, STORE_MAX, storeSlots, storePrice, cannotStoreUp } from '../../shared/store.js';
import { fmtC } from './shop.js';
import { ro } from '../../shared/josa.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 둥근 뚜껑 모양: 반원통(위로 볼록, 길이는 x 방향)을 납작하게 눌러 둔다
const dome = (r, len, flat) => new THREE.CylinderGeometry(r, r, len, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, flat, 1);

// 궤짝: 발 넷 위 나무 몸통(널판 줄) + 둥근 뚜껑 + 몸통·뚜껑을 감는 쇠띠 둘 + 모서리 쇠 + 옆 손잡이 + 금빛 자물쇠. 앞은 +z. ready(): 창고가 열렸나
export function createStoreChest(scene, ready) {
  const g = new THREE.Group();
  const W = 1.4, D = 0.85, H = 0.6, FOOT = 0.06, LID = 0.45; // 몸통 너비·깊이·높이, 발 높이, 뚜껑 볼록한 높이
  const WOOD = 0xa8703f, DARK = 0x7a4a26, IRON = 0x5d626c, GOLD = 0xe2b84a;
  const top = FOOT + H; // 몸통 윗면 = 뚜껑 밑면
  // 조각을 몸통·뚜껑마다 윤곽선 있는 것 [0]과 없는 것 [1]으로 모아 한 덩어리씩 합친다 (예전에는 조각 50개를 따로 그렸다)
  const body = [[], []], cover = [[], []];
  const dye = (geo, color) => (color === IRON ? wear(paint(geo, color), null) : paint(geo, color)); // 쇠는 잿빛이라 돌결로 보이지 않게 매끈하게
  const add = (geo, color, x, y, z, plain = 0) => body[plain].push(dye(geo.translate(x, y, z), color));
  const lid = new THREE.Group(); // 뚜껑 경첩: 몸통 윗면 뒤 모서리. 뚜껑에 붙은 것은 이 안에 (open() 이 연다)
  lid.position.set(0, top, -D / 2);
  g.add(lid);
  const addLid = (geo, color, x, y, z, plain = 0) => cover[plain].push(dye(geo.translate(x, y - top, z + D / 2), color));
  // 몸통은 속이 빈 상자 (뚜껑을 열면 안이 보인다): 바닥 · 앞뒤 벽 · 옆 벽 (두께 T)
  const T = 0.06, FLOOR = FOOT + H * 0.45; // 속 바닥은 반쯤 높여 든 것이 보이게
  add(new THREE.BoxGeometry(W, FLOOR - FOOT, D), WOOD, 0, (FOOT + FLOOR) / 2, 0);
  for (const sz of [-1, 1]) add(new THREE.BoxGeometry(W, H, T), WOOD, 0, FOOT + H / 2, sz * (D - T) / 2);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(T, H, D - 2 * T), WOOD, sx * (W - T) / 2, FOOT + H / 2, 0);
  add(new THREE.BoxGeometry(W - 2 * T, 0.01, D - 2 * T), 0x4a2e18, 0, FLOOR + 0.005, 0, 1); // 어두운 속 바닥
  // 안에 든 것: 금화 더미 · 보따리 · 사과 · 작은 상자
  for (const [x, z, n] of [[-0.3, 0.05, 5], [-0.18, -0.12, 3], [-0.42, -0.1, 2]]) {
    for (let k = 0; k < n; k++) add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), GOLD, x + (k % 2) * 0.015, FLOOR + 0.02 + k * 0.022, z, 1);
  }
  add(new THREE.SphereGeometry(0.13, 12, 8).scale(1, 0.75, 1), 0x6f8fc9, 0.12, FLOOR + 0.1, -0.05); // 보따리
  add(new THREE.ConeGeometry(0.04, 0.07, 8), 0x6f8fc9, 0.12, FLOOR + 0.2, -0.05); // 보따리 매듭
  add(new THREE.SphereGeometry(0.06, 10, 8), 0xd8463a, 0.36, FLOOR + 0.06, 0.15); // 사과
  add(new THREE.BoxGeometry(0.18, 0.12, 0.14).rotateY(0.4), 0xc9a36b, 0.4, FLOOR + 0.06, -0.12); // 작은 상자
  for (const y of [FOOT + H / 3, FOOT + (2 * H) / 3]) { // 앞·뒤 널판 사이 홈
    for (const z of [D / 2 + 0.005, -D / 2 - 0.005]) add(new THREE.BoxGeometry(W - 0.02, 0.025, 0.01), DARK, 0, y, z, 1);
  }
  for (const sz of [-1, 1]) add(new THREE.BoxGeometry(W + 0.04, 0.06, 0.08), DARK, 0, top - 0.03, sz * (D / 2 - 0.02)); // 몸통 위 테두리 (가운데는 비었다)
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.08, 0.06, D - 0.08), DARK, sx * (W / 2 - 0.02), top - 0.03, 0);
  addLid(dome(D / 2 + 0.03, W + 0.06, LID / (D / 2 + 0.03)), 0x95602f, 0, top, 0); // 뚜껑 (살짝 넓게 덮는다)
  addLid(new THREE.BoxGeometry(W + 0.05, 0.02, D + 0.05), 0x5a3820, 0, top + 0.012, 0, 1); // 뚜껑 안쪽 판 (열면 보이는 속면)
  for (const x of [-0.42, 0.42]) { // 쇠띠: 몸통 앞·뒤·밑 + 뚜껑 둥근 면
    for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.1, H + 0.02, 0.02), IRON, x, FOOT + H / 2, sz * (D / 2 + 0.006)); // 속을 가로지르지 않게 앞뒤에만
    addLid(dome(D / 2 + 0.05, 0.1, (LID + 0.02) / (D / 2 + 0.05)), IRON, x, top, 0);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // 아래 모서리 쇠 + 발
    add(new THREE.BoxGeometry(0.12, 0.16, 0.12), IRON, sx * (W / 2 - 0.045), FOOT + 0.08, sz * (D / 2 - 0.045));
    add(new THREE.BoxGeometry(0.14, FOOT, 0.14), DARK, sx * (W / 2 - 0.07), FOOT / 2, sz * (D / 2 - 0.07));
  }
  for (const sx of [-1, 1]) { // 옆 손잡이 고리
    add(new THREE.TorusGeometry(0.09, 0.022, 6, 12, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2), IRON, sx * (W / 2 + 0.02), FOOT + H * 0.72, 0);
  }
  add(new THREE.BoxGeometry(0.26, 0.26, 0.05), GOLD, 0, top - 0.04, D / 2 + 0.035); // 자물쇠 판 (뚜껑과 몸통 이음새에 걸친다)
  addLid(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), GOLD, 0, top + 0.09, D / 2 + 0.035); // 판 위 둥근 머리
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10).rotateX(Math.PI / 2), 0x3a2a1a, 0, top - 0.02, D / 2 + 0.065, 1); // 열쇠 구멍
  add(new THREE.BoxGeometry(0.025, 0.06, 0.02), 0x3a2a1a, 0, top - 0.065, D / 2 + 0.065, 1);
  for (const [to, [lined, plain]] of [[g, body], [lid, cover]]) to.add(addOutline(new THREE.Mesh(mergeSkinned(lined), skinToon), 0.02), new THREE.Mesh(mergeSkinned(plain), skinToon));
  g.position.set(STORE.x, 0, STORE.z);
  g.rotation.y = STORE.rot; // 앞(자물쇠)이 광장 가운데를 본다 (부딪히기도 같은 각: shared/ages.js inBuilt)
  scene.add(g);
  const dist = (x, z) => Math.hypot(x - STORE.x, z - STORE.z);
  // on: 창고 창을 쓰는 중 → 뚜껑이 뒤로 젖혀진다 (매 프레임 부른다)
  const open = (on, dt) => { lid.rotation.x += ((on ? -1.9 : 0) - lid.rotation.x) * Math.min(1, dt * 10); };
  return { root: g, ready, dist, open, near: (x, z) => ready() && dist(x, z) <= SHOP_REACH };
}

// 꾸미기 작업대 창 맨 위: 마을 창고 개설·레벨 올리기 한 줄 (HTML, 버튼은 data-store-up)
export function storeUpRow(store, { bag, hall = 0, shop = 0, money = 0 }) {
  const lv = store?.lv ?? 0;
  const next = STORE_LV[lv];
  let h = `<p class="inv-label">마을 창고 <small>${lv ? `Lv${lv} · 개인 ${storeSlots(lv, true)}칸 · 공유 ${storeSlots(lv)}칸` : '아직 없음'}</small></p>`;
  if (!next) return `${h}<div class="shop-row owned"><p class="note">마을 창고를 끝까지 올렸어요!<br>개인 ${storeSlots(lv, true)}칸 · 공유 ${storeSlots(lv)}칸</p></div>`;
  const why = cannotStoreUp(store, { bag, hall, shop, money });
  const price = storePrice(lv + 1, shop);
  const cost = Object.entries(next.cost).map(([m, n]) => `<span class="${countMat(bag, m) < n ? 'lack' : ''}">${esc(MATS[m].name)} ${n}</span>`).join('');
  const name = lv ? `${ro(`창고 Lv${lv + 1}`)} 올리기` : '광장에 마을 창고 열기'; // 칸 수까지 적으면 한 줄을 넘쳐 재료와 겹친다 → 아래 설명 줄에
  h += `<div class="shop-row"><div class="nm">${name}</div><div class="chips">${cost}${price ? `<span class="c">${fmtC(price)}</span>` : ''}</div>`
    + `<p class="note">${lv ? '올리면' : '열면'} 개인 ${next.mine}칸 · 공유 ${next.slots}칸이 돼요.<br>개인은 나만, 공유는 반 친구 모두 써요</p>`
    + `<div class="btns"><button type="button" data-store-up ${why ? 'disabled' : ''}>${lv ? '올리기' : '열기'}</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
  return h;
}

// 광장 창고 창: 개인/공유 탭 · 맡긴 돈 · 창고에 든 것 (꺼내기) · 내 가방 (넣기)
// 물건은 가방처럼 그림 칸으로 보이고, 칸을 누르면 그 아래에 꺼내기/넣기 줄이 열린다
// mine: 내 개인 창고 { items, c } (서버 myStore, 아직 못 받았으면 null)
const pick = { take: null, put: null };
let tab = 'mine'; // 'mine' 개인 창고 · 'share' 공유 창고
export function renderStorePanel(el, opts) {
  const { store, mine: myBox, bag, money = 0, icon } = opts;
  const mine = tab === 'mine';
  const box = mine ? myBox : store;
  const send = (t, m) => opts.send(t, t === 'storeCoin' ? [m, mine] : [...m, mine]);
  const lv = store?.lv ?? 0;
  const items = Object.entries(box?.items ?? {}).sort((a, b) => b[1] - a[1]);
  const inBag = [...bag].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const grid = (list, t, label) => {
    if (!list.some(([id]) => id === pick[t])) pick[t] = null; // 다 꺼냈거나 다 넣었으면 고른 것을 푼다
    let g = '<div class="inv-grid" style="grid-template-columns:repeat(6,1fr)">' + list.map(([id, n]) => {
      const ic = icon(id);
      return `<button type="button" class="inv-cell${pick[t] === id ? ' on' : ''}" data-pick-${t}="${esc(id)}" title="${esc(itemName(id))} ×${n}"><i>${ic.icon}</i><em>${n}</em>${ic.color ? `<b style="background:${ic.color}"></b>` : ''}</button>`;
    }).join('') + '</div>';
    const n = list.find(([id]) => id === pick[t])?.[1];
    if (n) g += `<div class="shop-row"><div class="nm">${esc(itemName(pick[t]))} <small>×${n}</small></div>`
      + `<div class="btns"><button type="button" data-${t}="${esc(pick[t])}" data-n="1">${label} 1개</button>`
      + (n > 1 ? `<button type="button" data-${t}="${esc(pick[t])}" data-n="${n}">전부</button>` : '') + '</div></div>';
    return g;
  };
  let h = `<h3>마을 창고 Lv${lv} <small>${items.length} / ${storeSlots(lv, mine)}칸 · 한 칸에 ${STORE_MAX}개까지</small></h3>`;
  h += `<div class="shop-tabs"><button type="button" data-store-tab="mine" class="${mine ? 'on' : ''}">개인 창고</button><button type="button" data-store-tab="share" class="${mine ? '' : 'on'}">공유 창고</button></div>`;
  h += mine ? '<p class="inv-help">나만 쓰는 창고예요.<br>넣어 둔 물건과 돈은 나만 꺼낼 수 있어요.</p>'
    : '<p class="inv-help">반 친구 모두가 함께 쓰는 창고예요.<br>물건도 돈도 맡길 수 있어요.<br>필요한 만큼만 꺼내 가요!</p>';
  const c = box?.c ?? 0;
  const coin = (sign, list, all) => list.map((n) => `<button type="button" data-coin="${sign * n}">${fmtC(n)}</button>`).join('') + (all > 0 ? `<button type="button" data-coin="${sign * all}">전부</button>` : '');
  h += `<p class="inv-label">맡긴 돈 <small>${fmtC(c)} · 내 돈 ${fmtC(money)}</small></p>`;
  h += `<div class="shop-row"><div class="nm">꺼내기</div><div class="btns">${c > 0 ? coin(-1, [10, 100, 1000].filter((n) => n <= c), c) : '<span class="note">아직 맡긴 돈이 없어요</span>'}</div></div>`;
  h += `<div class="shop-row"><div class="nm">넣기</div><div class="btns">${money > 0 ? coin(1, [10, 100, 1000].filter((n) => n <= money), money) : '<span class="note">넣을 돈이 없어요</span>'}</div></div>`;
  h += '<p class="inv-label">창고에 든 것 <small>· 칸을 눌러 꺼내요</small></p>';
  h += items.length ? grid(items, 'take', '꺼내기') : '<p class="inv-help">아직 비어 있어요.</p>';
  h += '<p class="inv-label">내 가방 <small>· 칸을 눌러 넣어요</small></p>';
  h += inBag.length ? grid(inBag, 'put', '넣기') : '<p class="inv-help">가방이 비어 있어요.</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-store-tab]')) b.onclick = () => { tab = b.dataset.storeTab; pick.take = pick.put = null; renderStorePanel(el, opts); };
  for (const t of ['take', 'put']) {
    for (const b of el.querySelectorAll(`button[data-pick-${t}]`)) b.onclick = () => { const id = b.getAttribute(`data-pick-${t}`); pick[t] = pick[t] === id ? null : id; renderStorePanel(el, opts); };
  }
  for (const b of el.querySelectorAll('button[data-take]')) b.onclick = () => send('storeTake', [b.dataset.take, Number(b.dataset.n)]);
  for (const b of el.querySelectorAll('button[data-coin]')) b.onclick = () => send('storeCoin', Number(b.dataset.coin));
  for (const b of el.querySelectorAll('button[data-put]')) b.onclick = () => send('storePut', [b.dataset.put, Number(b.dataset.n)]);
}
