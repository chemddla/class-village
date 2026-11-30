// 상점·작업대 (화면): 상점 건물 계산대와 작업장 터의 작업대(둘 다 사람 없이 물건만), 앞에서 F로 여는 창(팔기·사기 / 만들기),
// 처음 들어온 학생에게 마을 생활을 하나씩 안내하는 튜토리얼
// 값·상품·만드는 법은 shared/shop.js, 실제 사고팔기·만들기는 서버(server/shop.js)가 정한다
import * as THREE from 'three';
import { toon, addOutline } from './materials.js';
import { WOOD_BY_ID, STONE_BY_ID, FRUIT_NAMES, FLOWER_BY_ID, JOB_LEVEL, ARROW } from '../../shared/world.js';
import { SHOP_COUNTER, WORKBENCH, MONEY, SHOP_REACH, GOODS, RECIPES, sellPrice, itemName, costText, cannotMake, cannotSell, BUY_LEVEL, lvGa } from '../../shared/shop.js';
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
// 작업장 터의 작업대 (나무 받침 + 상판 + 모루 모양 돌 + 통나무): 사람 없이 앞에서 F로 만들기 창을 연다
export function createWorkbench(scene) {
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
  g.position.set(WORKBENCH.x, 0, WORKBENCH.z);
  scene.add(g);
  return {
    root: g,
    near: (x, z) => Math.hypot(x - WORKBENCH.x, z - WORKBENCH.z) <= SHOP_REACH,
    dist: (x, z) => Math.hypot(x - WORKBENCH.x, z - WORKBENCH.z),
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
export function renderMakePanel(el, { bag, own, lv, job, smith = 0, arrows = 0, send }) {
  let h = `<h3>🔨 ${smith ? `작업장 Lv${smith}` : '작업대'} <small>목재·돌·부산물로 만들어요</small></h3>`;
  if (smith < 5) h += `<p class="inv-help">작업장 레벨이 오를 때마다 만들 수 있는 도구가 하나씩 늘어요 (Lv1 몽둥이 · Lv2 삽 · Lv3 잠자리채 · Lv4 낚싯대 · Lv5 직업 무기). 작업장 터 표지판 앞에서 F로 반 친구들과 레벨을 올려요.</p>`;
  // 가방의 재료: 목재·돌은 늘 보이고, 몬스터 부산물은 가진 것만
  const loot = [...new Set(LOOT.map((l) => l.mat))].filter((m) => countMat(bag, m) > 0);
  const mats = ['oak', 'pine', 'birch', 'peachwood', 'branch', 'hardwood', 'graystone', 'redstone', 'darkstone', 'shinystone', ...loot].map((m) => `${MATS[m].name} ${countMat(bag, m)}`).join(' · ');
  h += `<p class="inv-help">가방: ${mats}</p>`;
  // 작업장 레벨 순서로 (지금 만들 수 있는 것이 위에)
  for (const r of [...RECIPES].sort((x, y) => (x.lv ?? 0) - (y.lv ?? 0))) {
    const owned = own.includes(r.tool);
    const why = cannotMake(r, { bag, own, lv, job, smith }) || (r.item === 'arrows' && arrows + r.n > ARROW.max ? `화살통이 가득 찼어요 (${arrows}/${ARROW.max})` : '');
    const locked = (r.job && why.startsWith('Lv')) || (r.lv ?? 0) > smith;
    h += `<div class="shop-row${owned || locked ? ' owned' : ''}"><div class="nm">${esc(r.name)}<span class="pr">${esc(costText(r.cost))}</span></div>`
      + `<p class="note">${esc(r.note)}</p>`
      + (owned ? '<p class="note ok">✔ 가지고 있어요</p>'
        : locked ? `<p class="note">🔒 ${esc(why)}</p>`
          : `<div class="btns"><button type="button" data-make="${r.id}" ${why ? 'disabled' : ''}>만들기</button>${why ? `<span class="note">${esc(why)}</span>` : ''}</div>`)
      + '</div>';
  }
  h += `<p class="inv-help">목재는 도끼로 나무를, 돌멩이는 곡괭이로 바위를 찍어 얻어요. 나무마다 다른 목재가, 바위 색마다 다른 돌멩이(회색·붉은·검은)가 나와요. 깃털·솜털·연필심 같은 부산물은 몬스터를 쓰러뜨리면 떨어져요. Lv ${JOB_LEVEL}에 전직 퀘스트가 열리면 직업 무기 하나를 골라 만들어요. 만든 무기의 직업으로 전직하고, 그 뒤로는 다른 직업 무기를 만들 수 없어요.</p>`;
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-make]')) b.onclick = () => send('make', b.dataset.make);
}

// ── 튜토리얼: 마을 생활을 하나씩. done(c): 이 단계를 했는지 (c = { bag, money, own, dex, lv, job, flags, shopLv, smithLv, hallLv: 상점·작업장·마을회관 건물 레벨 }) ──
const hasItem = (bag, test) => [...bag].some(([id, n]) => n > 0 && test(id));
export const TUT = [
  { icon: '🌳', title: '나무 흔들기', say: {},
    text: '처음에는 아무 장비도 없어요. 아무 나무에나 바짝 붙어 <b>F</b>로 흔들면 <b>목재</b>가 떨어져요(과일나무는 과일도). 떨어진 것을 <b>F</b>로 주워요. 나무 한 그루는 3번까지, 10분 뒤에 다시 흔들 수 있어요.',
    done: (c) => hasItem(c.bag, (id) => WOOD_BY_ID[id]) || c.own.length > 0 },
  { icon: '🔨', title: '도끼와 곡괭이 만들기', say: {},
    text: '광장 <b>동쪽(오른쪽) 큰길</b> 작업장 터의 <b>작업대</b> 앞에서 <b>F</b>를 눌러 <b>나무 도끼</b>(목재 3)와 <b>나무 곡괭이</b>(목재 4)를 만들어요. 목재가 모자라면 다른 나무를 더 흔들어요.',
    done: (c) => c.own.includes('axe') && c.own.includes('pickaxe') },
  { icon: '🪓', title: '나무 베기', say: {},
    text: '<b>R</b>로 도끼를 들고 나무 앞에서 <b>G</b>로 찍어요. 목재와 가끔 단단한 원목이 떨어져요. 목재는 팔지 않고 <b>건물과 도구를 만드는 재료</b>예요.',
    done: (c) => c.flags.chopped },
  { icon: '🪨', title: '바위 캐기', say: {},
    text: '<b>R</b>로 곡괭이를 들고 바위 앞에서 <b>G</b>로 찍어요. 깨진 바위에서 나온 돌멩이를 <b>F</b>로 주워요. 돌도 <b>건축·제작 재료</b>예요.',
    done: (c) => hasItem(c.bag, (id) => STONE_BY_ID[id]) },
  { icon: '🏛️', title: '마을회관 함께 짓기', say: {},
    text: '광장 <b>남쪽(아래쪽) 큰길</b> <b>마을회관 터 표지판</b> 앞에서 <b>F</b>를 누르고, 목재와 돌을 공사에 내요. 마을회관이 <b>Lv1</b>이 되어야 다른 건물을 짓거나 레벨을 올릴 수 있어요. 반 친구들과 함께 채워요!',
    done: (c) => c.flags.hall || c.hallLv >= 1 },
  { icon: '🏗️', title: '작업장·상점 짓기', say: {},
    text: '마을회관이 <b>Lv1</b>이 되면(아직이면 친구들과 마을회관을 더 채워요) <b>작업장</b>(동쪽 큰길)과 <b>상점</b>(서쪽 큰길) 표지판에도 재료를 내요. 건물은 <b>Lv1~5</b>까지 올라가고, 레벨이 오를 때마다 기능이 하나씩 열려요. 작업장은 만들 수 있는 도구가, 상점은 팔 수 있는 물건이 늘어나요.',
    done: (c) => c.flags.gave },
  { icon: '🏏', title: '몽둥이 만들기', say: {},
    text: '<b>작업장</b>이 Lv1이 되면 작업대에서 <b>나무 몽둥이</b>(참나무 목재 4 · 회색 돌멩이 2)를 만들어요. 무기가 생기면 오른쪽에 <b>Z 공격</b>·<b>A 강타</b> 버튼이 나타나요.',
    done: (c) => c.own.includes('club') || c.smithLv < 1 }, // 작업장이 아직 Lv1 이 아니면 넘어간다
  { icon: '⚔️', title: '사냥하기', say: {},
    text: '가방(<b>I</b>)에서 몽둥이를 퀵슬롯에 넣고 <b>Q</b>로 들어요. 숲속 몬스터나 광장 포탈 너머 들판 몬스터를 <b>Z</b>로 때려 쓰러뜨려요. 몬스터마다 <b>전용 부산물</b>(깃털·연필심 등)이 떨어지는데, 도구·무기를 만들고 건물을 짓는 재료예요.',
    done: (c) => c.flags.hunted },
  { icon: '🛒', title: '상점에 팔기', say: {},
    text: `광장 <b>서쪽(왼쪽) 큰길</b> <b>상점</b> 건물 앞 계산대에서 F를 눌러 과일·꽃·곤충·물고기·화석을 팔아 ${MONEY}를 벌어요. 상점이 Lv1이 되면 과일·꽃부터, 레벨이 오르면 곤충·물고기·화석도 사 줘요. 목재·돌·부산물은 재료라서 팔지 않아요. ${MONEY}로는 꽃씨를 살 수 있어요.`,
    done: (c) => c.money > 0 || c.shopLv < 1 }, // 상점이 아직 Lv1 이 아니면 넘어가고, 지은 뒤에 팔면 된다
  { icon: '🦋', title: '다른 생활도 해 보기', say: {},
    text: '작업장 레벨이 오르면 <b>삽</b>(Lv2), <b>잠자리채</b>(Lv3 · 날개콩 솜털), <b>낚싯대</b>(Lv4 · 볼펜 용수철)를 만들어 곤충·물고기·화석을 모아요. 도감(<b>B</b>)에 하나 올려 보세요.',
    done: (c) => c.dex.size > 0 || c.smithLv < 3 },
  { icon: '🌟', title: `Lv ${JOB_LEVEL}에 전직하기`, say: {},
    text: `Lv 5에는 <b>강타 스킬 퀘스트</b>(스킬 창 K)가, Lv ${JOB_LEVEL}에는 <b>전직 퀘스트</b>가 열려요. 작업장이 Lv5가 되면 작업대에서 <b>목검·활·지팡이·단검</b> 중 하나를 만들어요. 만든 무기의 직업으로 전직해요(몽둥이는 돌려줘요). 궁수는 화살도 만들어요.`,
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
