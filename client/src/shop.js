// 상점·작업대 (화면): 상점 건물 계산대와 작업장 터의 작업대(둘 다 사람 없이 물건만), 앞에서 F로 여는 창(팔기·사기 / 만들기),
// 처음 들어온 학생에게 마을 생활을 하나씩 안내하는 튜토리얼
// 값·상품·만드는 법은 shared/shop.js, 실제 사고팔기·만들기는 서버(server/shop.js)가 정한다
import * as THREE from 'three';
import { toon, addOutline } from './materials.js';
import { WOOD_BY_ID, STONE_BY_ID, FRUIT_NAMES, FLOWER_BY_ID, JOB_LEVEL, ARROW, SKILLS, SKILL_QUESTS } from '../../shared/world.js';
import { SHOP_COUNTER, WORKBENCH, MONEY, SHOP_REACH, GOODS, RECIPES, sellPrice, itemName, costText, cannotMake, makePrice, cannotSell, BUY_LEVEL, lvGa } from '../../shared/shop.js';
import { MATS, countMat } from '../../shared/ages.js';
import { LOOT } from '../../shared/loot.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmtC = (n) => `${Number(n || 0).toLocaleString('ko-KR')} ${MONEY}`;

// ── 상점 계산대: 상점 건물(처음부터 지어져 있음, client/src/build.js) 앞에서 F로 상점 창을 연다. 사람 상인은 두지 않는다 ──
export function createCounter() {
  const dist = (x, z) => Math.hypot(x - SHOP_COUNTER.x, z - SHOP_COUNTER.z);
  return { dist, near: (x, z) => dist(x, z) <= SHOP_REACH };
}
const paintMesh = (geo, color) => { const m = new THREE.Mesh(geo, toon(color)); addOutline(m, 0.02); return m; };
// 작업대 (나무 받침 + 상판 + 모루 모양 돌 + 통나무): 사람 없이 앞에서 F로 만들기 창을 연다. 건물(작업장·가구 공방)이 Lv1 로 서야 생긴다
export function createWorkbench(scene, at = WORKBENCH, ready = () => true) { // at: 놓는 자리 (가구 공방 작업대도 같은 모양) · ready(): 지금 있나
  const g = new THREE.Group();
  const top = paintMesh(new THREE.BoxGeometry(1.2, 0.12, 0.7), 0xb07a4a);
  top.position.y = 0.78;
  g.add(top);
  for (const [x, z] of [[-0.5, -0.27], [0.5, -0.27], [-0.5, 0.27], [0.5, 0.27]]) {
    const leg = paintMesh(new THREE.BoxGeometry(0.1, 0.75, 0.1), 0x8a5a36);
    leg.position.set(x, 0.38, z);
    g.add(leg);
  }
  const anvil = paintMesh(new THREE.BoxGeometry(0.36, 0.18, 0.22), 0x9a948a);
  anvil.position.set(0.22, 0.93, 0);
  const log = paintMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8).rotateZ(Math.PI / 2), 0x9a6a45);
  log.position.set(-0.25, 0.92, 0.05);
  g.add(anvil, log);
  g.position.set(at.x, 0, at.z);
  scene.add(g);
  return {
    root: g,
    ready,
    near: (x, z) => ready() && Math.hypot(x - at.x, z - at.z) <= SHOP_REACH,
    dist: (x, z) => Math.hypot(x - at.x, z - at.z),
  };
}

// ── 상점 창: 팔기(가방에서 모은 것) · 사기(꽃씨) ──
export function renderShopPanel(el, { tab, bag, money, own, shopLv = 1, send, setTab }) {
  let h = `<h3>🛒 상점 Lv${shopLv} <small>가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  h += `<div class="shop-tabs"><button type="button" data-tab="sell" class="${tab === 'sell' ? 'on' : ''}">팔기</button><button type="button" data-tab="buy" class="${tab === 'buy' ? 'on' : ''}">사기</button></div>`;
  if (tab === 'sell') {
    const all = [...bag].filter(([id, n]) => n > 0 && sellPrice(id) > 0).sort((a, b) => sellPrice(b[0]) - sellPrice(a[0]));
    const items = all.filter(([id]) => !cannotSell(id, shopLv));
    const shut = all.filter(([id]) => cannotSell(id, shopLv));
    if (!all.length) h += '<p class="inv-help">팔 물건이 없어요. 과일·꽃·곤충·물고기·화석을 모아 와요.</p>';
    for (const [id, n] of items) {
      const p = sellPrice(id);
      h += `<div class="shop-row"><div class="nm">${esc(itemName(id))} <small>×${n}</small><span class="pr">${fmtC(p)}</span></div>`
        + `<div class="btns"><button type="button" data-sell="${esc(id)}" data-n="1">1개</button>`
        + (n > 1 ? `<button type="button" data-sell="${esc(id)}" data-n="${n}">전부 (${fmtC(p * n)})</button>` : '') + '</div></div>';
    }
    for (const [id, n] of shut) { // 상점 레벨이 모자라 아직 못 파는 것
      h += `<div class="shop-row owned"><div class="nm">${esc(itemName(id))} <small>×${n}</small><span class="pr">${fmtC(sellPrice(id))}</span></div>`
        + `<p class="note">🔒 ${esc(cannotSell(id, shopLv))}</p></div>`;
    }
    if (items.length) h += `<button type="button" class="shop-all" data-sellall="1">모두 팔기 · ${fmtC(items.reduce((a, [id, n]) => a + sellPrice(id) * n, 0))}</button>`;
    h += '<p class="inv-help">목재·돌은 팔지 않아요. 마을 건물을 짓고 작업장의 작업대에서 도구를 만드는 재료예요.</p>';
  } else if (shopLv < BUY_LEVEL) {
    h += `<p class="inv-help">🔒 상점이 ${lvGa(BUY_LEVEL)} 되면 꽃씨를 살 수 있어요. 상점 터 표지판 앞에서 F로 반 친구들과 레벨을 올려요.</p>`;
  } else {
    for (const g of GOODS) {
      const owned = g.tool && own.includes(g.tool);
      const have = g.item ? bag.get(g.item) ?? 0 : 0;
      const can = !owned && money >= g.price;
      h += `<div class="shop-row${owned ? ' owned' : ''}"><div class="nm">${esc(g.name)}${g.item && have ? ` <small>가방 ${have}</small>` : ''}<span class="pr">${fmtC(g.price)}</span></div>`
        + `<p class="note">${esc(g.note)}</p>`
        + (owned ? '<p class="note ok">✔ 가지고 있어요</p>'
          : `<div class="btns"><button type="button" data-buy="${g.id}" data-n="1" ${can ? '' : 'disabled'}>사기</button>`
          + (g.item ? `<button type="button" data-buy="${g.id}" data-n="5" ${money >= g.price * 5 ? '' : 'disabled'}>5개</button>` : '') + '</div>')
        + '</div>';
    }
    h += '<p class="inv-help">도구와 무기는 팔지 않아요. 작업장 터의 작업대에서 목재·돌·부산물로 만들어요.</p>';
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
  for (const b of el.querySelectorAll('button[data-sell]')) b.onclick = () => send('sell', [b.dataset.sell, Number(b.dataset.n)]);
  for (const b of el.querySelectorAll('button[data-buy]')) b.onclick = () => send('buy', [b.dataset.buy, Number(b.dataset.n)]);
  const allBtn = el.querySelector('button[data-sellall]');
  if (allBtn) allBtn.onclick = () => {
    // 한 번에 하나씩 보내면 서버가 너무 빠르다고 무시하므로 조금씩 띄워 보낸다
    const items = [...bag].filter(([id, n]) => n > 0 && sellPrice(id) > 0 && !cannotSell(id, shopLv));
    items.forEach(([id, n], i) => setTimeout(() => send('sell', [id, n]), i * 230));
  };
}

// ── 작업대 창: 목재·돌로 몽둥이·생활 도구, 전직하면 제 직업 무기 ──
export function renderMakePanel(el, { bag, own, lv, job, smith = 0, shop = 0, money = 0, arrows = 0, bl = 0, send }) {
  let h = `<h3>🔨 ${smith ? `작업장 Lv${smith}` : '작업대'} <small>목재·돌·부산물로 만들어요</small></h3>`;
  if (smith < 5) h += '<p class="inv-help">작업장 레벨이 오르면 만들 수 있는 것이 늘어요.<br>작업장 표지판에서 <b>F</b>로 함께 레벨을 올려요.</p>';
  // 가방의 재료: 목재·돌은 늘 보이고, 몬스터 부산물은 가진 것만
  const loot = [...new Set(LOOT.map((l) => l.mat))].filter((m) => countMat(bag, m) > 0);
  const mats = ['oak', 'pine', 'birch', 'peachwood', 'branch', 'hardwood', 'graystone', 'redstone', 'darkstone', 'shinystone', ...loot].map((m) => `${MATS[m].name} ${countMat(bag, m)}`).join(' · ');
  h += `<p class="inv-help">가방: ${mats}${shop ? ` · 가진 돈 ${fmtC(money)}` : ''}</p>`;
  // 작업장 레벨 순서로 (지금 만들 수 있는 것이 위에)
  for (const r of [...RECIPES].sort((x, y) => (x.lv ?? 0) - (y.lv ?? 0)).filter((x) => !x.bag || (x.bag >= bl && x.bag <= bl + 1))) { // 가방은 지금 가진 Lv 와 바로 다음 Lv 만 (앞 Lv 를 만들어야 다음 Lv 가 보인다)
    const owned = own.includes(r.tool) || (r.bag && bl >= r.bag);
    const price = makePrice(r, shop);
    const why = cannotMake(r, { bag, own, lv, job, smith, shop, money, bl }) || (r.item === 'arrows' && arrows + r.n > ARROW.max ? `화살통이 가득 찼어요 (${arrows}/${ARROW.max})` : '');
    const locked = (r.job && why.startsWith('Lv')) || (r.lv ?? 0) > smith;
    h += `<div class="shop-row${owned || locked ? ' owned' : ''}"><div class="nm">${esc(r.name)}<span class="pr">${esc(costText(r.cost))}${price ? ` · ${fmtC(price)}` : ''}</span></div>`
      + `<p class="note">${esc(r.note)}</p>`
      + (owned ? '<p class="note ok">✔ 가지고 있어요</p>'
        : locked ? `<p class="note">🔒 ${esc(why)}</p>`
          : `<div class="btns"><button type="button" data-make="${r.id}" ${why ? 'disabled' : ''}>만들기</button>${why ? `<span class="note">${esc(why)}</span>` : ''}</div>`)
      + '</div>';
  }
  h += `<p class="inv-help">🪓 목재는 나무, ⛏️ 돌멩이는 바위, 🪶 부산물은 몬스터에서 얻어요.<br>⭐ 직업 무기는 Lv ${JOB_LEVEL}부터, 하나만 만들 수 있어요.</p>`;
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-make]')) b.onclick = () => send('make', b.dataset.make);
}

// ── 튜토리얼: 마을 생활을 하나씩. done(c): 이 단계를 했는지 (c = { bag, money, own, dex, lv, job, skills: 배운 스킬 id, flags, shopLv, smithLv, hallLv: 상점·작업장·마을회관 건물 레벨, workLv: 가구 공방 레벨, hasDoor: 내 집에 문이 있다 }) ──
const hasItem = (bag, test) => [...bag].some(([id, n]) => n > 0 && test(id));
export const TUT = [
  { icon: '🌳', title: '나무 흔들기', say: {},
    text: '나무에 붙어서 <b>F</b>로 흔들어요. 떨어진 <b>목재</b>를 <b>F</b>로 주워요.',
    done: (c) => hasItem(c.bag, (id) => WOOD_BY_ID[id]) || c.own.length > 0 },
  { icon: '🔨', title: '도끼와 곡괭이 만들기', say: {},
    text: '<b>동쪽 큰길 작업장 표지판</b>에서 <b>F</b> → 흔들어 모은 <b>목재</b>를 내 <b>작업장 Lv1</b>을 함께 지어요.<br>작업장이 서면 앞의 <b>작업대</b>에서 <b>나무 도끼</b>·<b>나무 곡괭이</b>를 만들어요.',
    done: (c) => c.own.includes('axe') && c.own.includes('pickaxe') },
  { icon: '🪓', title: '나무 베기', say: {},
    text: '<b>R</b>로 도끼를 들고, 나무 앞에서 <b>G</b>로 찍어요.',
    done: (c) => c.flags.chopped },
  { icon: '🪨', title: '바위 캐기', say: {},
    text: '<b>R</b>로 곡괭이를 들고, 바위를 <b>G</b>로 찍어요. 나온 돌멩이는 <b>F</b>로 주워요.',
    done: (c) => hasItem(c.bag, (id) => STONE_BY_ID[id]) },
  { icon: '🏛️', title: '마을회관 함께 짓기', say: {},
    text: '<b>남쪽 큰길 마을회관 표지판</b>에서 <b>F</b> → 목재·돌을 내요.<br>마을회관이 <b>Lv1</b>이 되어야 다른 건물을 지을 수 있어요.',
    done: (c) => c.flags.hall || c.hallLv >= 1 },
  { icon: '🏗️', title: '작업장·상점 짓기', say: {},
    text: '마을회관이 Lv1이 되면 <b>상점</b>(서쪽) 표지판에도 재료를 내요.<br>작업장·상점도 마을회관 레벨까지 올라가고, 레벨이 오르면 새 기능이 열려요.',
    done: (c) => c.flags.gave },
  { icon: '🏏', title: '몽둥이 만들기', say: {},
    text: '작업장이 <b>Lv1</b>이 되면 작업대에서 <b>나무 몽둥이</b>를 만들어요.',
    done: (c) => c.own.includes('club') || c.smithLv < 1 }, // 작업장이 아직 Lv1 이 아니면 넘어간다
  { icon: '⚔️', title: '사냥하기', say: {},
    text: '몽둥이를 퀵슬롯에 넣고 <b>Q</b>로 들어요. 몬스터를 <b>Z</b>로 때려요.<br>쓰러뜨리면 <b>부산물</b>(재료)이 떨어져요.',
    done: (c) => c.flags.hunted },
  { icon: '🛒', title: '상점에 팔기', say: {},
    text: `<b>서쪽 큰길 상점 계산대</b>에서 <b>F</b> → 과일·꽃 등을 팔아 ${MONEY}를 벌어요.`,
    done: (c) => c.money > 0 || c.shopLv < 1 }, // 상점이 아직 Lv1 이 아니면 넘어가고, 지은 뒤에 팔면 된다
  { icon: '🦋', title: '다른 생활도 해 보기', say: {},
    text: '작업장 레벨이 오르면 <b>삽</b>·<b>잠자리채</b>·<b>낚싯대</b>를 만들 수 있어요.<br>곤충·물고기·화석을 모아 도감(<b>B</b>)에 올려요.',
    done: (c) => c.dex.size > 0 || c.smithLv < 3 },
  { icon: '🏠', title: '첫 오두막 짓기', say: {},
    text: '<b>가구 공방 작업대</b>에서 바닥·벽·문·지붕을 만들어요.<br><b>내 집 터</b> 앞에서 <b>F</b> → 부품을 끼워 집을 지어요.',
    done: (c) => c.hasDoor || c.workLv < 1 }, // 가구 공방이 아직 Lv1 이 아니면 넘어간다
  { icon: '🚪', title: '우리 집 들어가기', say: {},
    text: '집 <b>문 앞</b>에서 <b>F</b>로 들어가요. 나올 때도 문 앞에서 <b>F</b>.',
    done: (c) => c.flags.homeIn || c.workLv < 1 },
  { icon: '💥', title: `Lv ${SKILLS.strike.lv} 강타 스킬 퀘스트`, say: {},
    text: `<b>Lv ${SKILL_QUESTS.strike.mon[0]}~${SKILL_QUESTS.strike.mon[1]} 몬스터 ${SKILL_QUESTS.strike.n}마리</b>를 쓰러뜨리고, 몽둥이를 가지고 있으면 <b>강타(A)</b>를 배워요.<br>진행은 스킬 창(<b>K</b>)에서 봐요.`,
    done: (c) => c.skills.includes('strike') || !!c.job },
  { icon: '🌟', title: `Lv ${JOB_LEVEL} 전직 퀘스트`, say: {},
    text: '작업대에서 <b>목검·활·지팡이·단검</b> 중 하나를 만들면 그 직업으로 전직해요.<br>⚠️ 한 번 정하면 바꿀 수 없어요.',
    done: (c) => !!c.job, ack: true },
];
export function createTutorial(el, { onSkip, onAck }) {
  let shown = -1;
  // offsetTop·offsetHeight 는 톡 튀는 동안의 크기 변화(transform)와 상관없이 제 크기 그대로다
  const fit = () => document.documentElement.style.setProperty('--tut-h', shown < 0 ? '0px' : `${el.offsetTop + el.offsetHeight - 70 + 8}px`);
  addEventListener('resize', fit); // 화면 폭이 바뀌면 카드 높이도 바뀐다
  return {
    // step: 다 한 단계 수 · skipped: 숨김 → 카드를 보여 주거나 숨긴다
    show(step, skipped) {
      const show = !skipped && step < TUT.length ? step : -1;
      if (show === shown) return;
      const prev = shown;
      shown = show;
      el.classList.toggle('hidden', show < 0);
      const root = document.documentElement.style;
      if (show < 0) { root.setProperty('--tut-h', '0px'); return; }
      const t = TUT[show];
      el.innerHTML = `<div class="tut-dots">${TUT.map((_, i) => `<i class="${i < show ? 'done' : i === show ? 'now' : ''}"></i>`).join('')}</div>`
        + `<h4>${t.icon} ${show + 1}. ${t.title}</h4><p>${t.text}</p>`
        + (t.ack ? '<button type="button" class="tut-ack">알았어요</button>' : '')
        + '<button type="button" class="tut-skip">안내 숨기기</button>';
      el.querySelector('.tut-skip').onclick = onSkip;
      if (t.ack) el.querySelector('.tut-ack').onclick = onAck;
      if (prev >= 0 && show > prev) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } // 다음 단계로 넘어가면 톡 튀어나온다
      // 알림 문구(#toast)가 카드에 가리지 않게, 카드 아래 끝까지를 알려 준다 (카드 위 끝이 알림 자리 70px 와 같다)
      fit();
    },
  };
}
// 지금 단계에서 다 한 것은 넘긴다 (한 번에 여러 단계를 이미 해 두었으면 이어서)
export function tutAdvance(step, c) {
  while (step < TUT.length && (TUT[step].done(c) || (TUT[step].ack && c.flags.ack))) step++;
  return step;
}
export const tutSay = (step, who) => TUT[step]?.say?.[who] ?? '';
