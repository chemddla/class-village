// 상점·작업대 (화면): 상점 건물 계산대와 작업장 터의 작업대(둘 다 사람 없이 물건만), 앞에서 X로 여는 창(팔기·사기 / 만들기),
// 처음 들어온 학생에게 마을 생활을 하나씩 안내하는 튜토리얼
// 값·상품·만드는 법은 shared/shop.js, 실제 사고팔기·만들기는 서버(server/shop.js)가 정한다
import * as THREE from 'three';
import { toon, addOutline } from './materials.js';
import { WOOD_BY_ID, STONE_BY_ID, FRUIT_NAMES, FLOWER_BY_ID, JOB_LEVEL, ARROW, BOLTS, SKILLS, SKILL_QUESTS, TUT_STEPS, TUT_REWARDS, STONE_UP, PASSIVE_LV, JOBS, FIELD_BOSS } from '../../shared/world.js';
import { SHOP_COUNTER, WORKBENCH, MONEY, SHOP_REACH, GOODS, RECIPES, sellPrice, itemName, costText, cannotMake, makePrice, cannotRepair, repairRecipe, cannotSell, BUY_LEVEL, lvGa, POTIONS, LACK } from '../../shared/shop.js';
import { MATS, countMat } from '../../shared/ages.js';
import { LOOT } from '../../shared/loot.js';
import { DG_DIFFS, dgEntryLv } from '../../shared/dungeon.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmtC = (n) => `${Number(n || 0).toLocaleString('ko-KR')} ${MONEY}`;

// ── 상점 계산대: 상점 건물(처음부터 지어져 있음, client/src/build.js) 앞에서 X로 상점 창을 연다. 사람 상인은 두지 않는다 ──
export function createCounter() {
  const dist = (x, z) => Math.hypot(x - SHOP_COUNTER.x, z - SHOP_COUNTER.z);
  return { dist, near: (x, z) => dist(x, z) <= SHOP_REACH };
}
const paintMesh = (geo, color) => { const m = new THREE.Mesh(geo, toon(color)); addOutline(m, 0.02); return m; };
// 작업대 (나무 받침 + 상판 + 모루 모양 돌 + 통나무): 사람 없이 앞에서 X로 만들기 창을 연다. 건물(작업장·가구 공방)이 Lv1 로 서야 생긴다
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
    if (!all.length) h += '<p class="inv-help">아직 팔 물건이 없어요. 과일·꽃·곤충·물고기·화석을 모아서 다시 와요! 🧺</p>';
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
    h += '<p class="inv-help">목재와 돌은 팔 수 없어요. 건물을 짓고 도구를 만들 때 쓰는 소중한 재료예요.</p>';
  } else if (shopLv < BUY_LEVEL) {
    h += `<p class="inv-help">🔒 상점이 ${lvGa(BUY_LEVEL)} 되면 꽃씨를 살 수 있어요. 상점 표지판 앞에서 X를 눌러 친구들과 함께 레벨을 올려요.</p>`;
  } else {
    for (const g of GOODS) {
      const owned = g.tool && own.includes(g.tool);
      const have = g.item ? bag.get(g.item) ?? 0 : 0;
      const can = !owned && money >= g.price;
      h += `<div class="shop-row${owned ? ' owned' : ''}"><div class="nm">${esc(g.name)}${g.item && have ? ` <small>가방 ${have}</small>` : ''}<span class="pr">${fmtC(g.price)}</span></div>`
        + `<p class="note">${esc(g.note)}</p>`
        + (owned ? `<p class="note ok">✔ ${better ? esc(why) : '가지고 있어요'}</p>`
          : `<div class="btns"><button type="button" data-buy="${g.id}" data-n="1" ${can ? '' : 'disabled'}>사기</button>`
          + (g.item ? `<button type="button" data-buy="${g.id}" data-n="5" ${money >= g.price * 5 ? '' : 'disabled'}>5개</button>` : '') + '</div>')
        + '</div>';
    }
    h += '<p class="inv-help">도구와 무기는 여기서 팔지 않아요. 작업대에서 목재·돌·몬스터 재료로 직접 만들어요.</p>';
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
export function renderMakePanel(el, { bag, own, lv, job, smith = 0, shop = 0, money = 0, arrows = 0, bolts = 0, bl = 0, up = [], worn = [], send }) {
  let h = `<h3>🔨 ${smith ? `작업장 Lv${smith}` : '작업대'} <small>목재·돌·몬스터 재료로 만들어요</small></h3>`;
  if (smith < 5) h += '<p class="inv-help">작업장 레벨이 오르면 만들 수 있는 것이 늘어나요.<br>작업장 표지판 앞에서 <b>X</b>를 눌러 친구들과 함께 레벨을 올려요.</p>';
  // 가방의 재료: 목재·돌은 늘 보이고, 몬스터 부산물은 가진 것만
  const loot = [...new Set(LOOT.map((l) => l.mat))].filter((m) => countMat(bag, m) > 0);
  const mats = ['oak', 'pine', 'birch', 'peachwood', 'maple', 'branch', 'hardwood', 'graystone', 'redstone', 'darkstone', 'flint', 'shinystone', ...loot].map((m) => `${MATS[m].name} ${countMat(bag, m)}`).join(' · ');
  h += `<p class="inv-help">가방: ${mats}${shop ? ` · 가진 돈 ${fmtC(money)}` : ''}</p>`;
  // 닳은 도구 고치기 (worn: [도구 이름, 남은 횟수, 새것 횟수]): 많이 닳을수록 재료·값이 많이 든다 (다 닳으면 만든 것의 반)
  const fix = worn.map(([t, left, max]) => [t, left, max, repairRecipe(t, up, left)]).filter(([, , , r]) => r);
  if (fix.length) {
    h += '<p class="inv-label">🔧 닳은 도구 고치기</p>';
    for (const [t, left, max, r] of fix) {
      const why = cannotRepair(t, left, { bag, own, shop, money, up });
      const price = makePrice(r, shop);
      h += `<div class="shop-row"><div class="nm">${esc(r.name)} <small>${left}/${max}</small><span class="pr">${esc(costText(r.cost))}${price ? ` · ${fmtC(price)}` : ''}</span></div>`
        + `<div class="btns"><button type="button" data-repair="${esc(t)}" data-left="${left}" ${why ? 'disabled' : ''}>고치기</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
    }
  }
  // 작업장 레벨 순서로 (지금 만들 수 있는 것이 위에)
  // 나무 직업 무기는 전직 퀘스트가 열려야(Lv JOB_LEVEL) 보이고, 전직한 뒤에는 제 직업 것만 보인다. 돌 무기도 그 직업으로 전직해야 제 직업 것만 보인다
  // 화살처럼 다른 도구가 있어야 하는 것(needs)은 그 도구(나무 활)를 가져야 보인다
  // 가방은 지금 가진 Lv 와 바로 다음 Lv 만 (앞 Lv 를 만들어야 다음 Lv 가 보인다)
  const shown = (x) => (!x.bag || (x.bag >= bl && x.bag <= bl + 1)) && (!x.job || (job ? x.job === job : lv >= JOB_LEVEL))
    && (!x.forJob || (job && x.forJob === job)) && (!x.needs || own.includes(x.needs));
  for (const r of [...RECIPES].sort((x, y) => (x.lv ?? 0) - (y.lv ?? 0)).filter(shown)) {
    const owned = own.includes(r.tool) || (r.bag && bl >= r.bag) || (r.up && up.includes(r.up));
    const better = r.tool && up.includes(r.tool); // 나무 도구인데 이미 돌로 바꿨다
    const price = makePrice(r, shop);
    const why = cannotMake(r, { bag, own, lv, job, smith, shop, money, bl, up }) || (r.item === 'bolts' && bolts + r.n > BOLTS.max ? `볼트통이 꽉 찼어요 (${bolts}/${BOLTS.max}). 볼트를 쓰고 다시 만들어요` : '') || (r.item === 'arrows' && arrows + r.n > ARROW.max ? `화살통이 꽉 찼어요 (${arrows}/${ARROW.max}). 화살을 쓰고 다시 만들어요` : '');
    // 아직 열리지 않은 것 (작업장 레벨이나 내 레벨이 모자람): 이름과 잠금 표시만 보이고 설명·재료·값은 숨긴다
    const locked = !owned && ((r.lv ?? 0) > smith || (r.minLv && lv < r.minLv) || (r.up && lv < (STONE_UP[r.up]?.lv ?? 0)) || (r.job && lv < JOB_LEVEL));
    if (locked) { h += `<div class="shop-row owned"><div class="nm">🔒 ${esc(r.name)}</div>${why ? `<p class="note">${esc(why)}</p>` : ''}</div>`; continue; }
    h += `<div class="shop-row${owned ? ' owned' : ''}"><div class="nm">${esc(r.name)}<span class="pr">${esc(costText(r.cost))}${price ? ` · ${fmtC(price)}` : ''}</span></div>`
      + `<p class="note">${esc(r.note)}</p>`
      + (owned ? '<p class="note ok">✔ 가지고 있어요</p>'
        : `<div class="btns"><button type="button" data-make="${r.id}" ${why ? 'disabled' : ''}>만들기</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div>`)
      + '</div>';
  }
  h += `<p class="inv-help">🪓 목재는 나무에서, ⛏️ 돌멩이는 바위에서, 🪶 몬스터 재료는 몬스터를 쓰러뜨려서 얻어요.<br>⭐ 직업 무기는 Lv ${JOB_LEVEL}에 전직 퀘스트가 열리면 나타나요. 딱 하나만 고를 수 있어요.<br>🪨 Lv ${STONE_UP.axe.lv}부터 더 좋은 돌 생활 도구를, 전직한 뒤 Lv ${STONE_UP.woodSword.lv}부터 내 직업의 돌 무기를 만들 수 있어요.<br>🧸 들판 던전의 애기곰을 쓰러뜨리면 <b>애기곰의 털</b>(쉬움부터)과 <b>애기곰의 발톱</b>(어려움부터)이 나와요. Lv ${RECIPES.find((x) => x.bag === 6).minLv}부터 <b>곰털 배낭</b>을, Lv ${RECIPES.find((x) => x.bag === 7).minLv}부터 <b>곰발톱 탐험 배낭</b>을 만들 수 있어요.</p>`;
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-make]')) b.onclick = () => send('make', b.dataset.make);
  for (const b of el.querySelectorAll('button[data-repair]')) b.onclick = () => send('repair', [b.dataset.repair, Number(b.dataset.left)]);
}

// ── 약제대 창 (약제소 앞): 과일·꽃·버섯·몬스터 재료로 회복 물약 (shared/shop.js POTIONS) ──
export function renderPharmPanel(el, { bag, lv = 0, shop = 0, money = 0, send }) {
  let h = `<h3>🧪 약제소 Lv${lv} <small>재료를 달여 회복 물약을 만들어요</small></h3>`;
  if (lv < 10) h += '<p class="inv-help">약제소 레벨이 오르면 만들 수 있는 물약이 늘어나요.<br>약제소 표지판 앞에서 <b>X</b>를 눌러 친구들과 함께 레벨을 올려요.</p>';
  for (const r of POTIONS) {
    if (r.lv > lv + 1) continue; // 다음 레벨 것까지만 (잠금으로) 보여 준다
    const have = bag.get(r.id) ?? 0;
    const why = cannotMake(r, { bag, own: [], lv: 0, smith: lv, shop, money });
    if (r.lv > lv) { h += `<div class="shop-row owned"><div class="nm">🔒 ${esc(r.name)}</div><p class="note">${esc(why)}</p></div>`; continue; }
    const price = makePrice(r, shop);
    h += `<div class="shop-row"><div class="nm"><span style="color:${r.color}">●</span> ${esc(r.name)}${have ? ` <small>가방 ${have}</small>` : ''}<span class="pr">${esc(costText(r.cost))}${price ? ` · ${fmtC(price)}` : ''}</span></div>`
      + `<p class="note">${esc(r.note)}</p>`
      + `<div class="btns"><button type="button" data-make="${r.id}" ${why ? 'disabled' : ''}>달이기</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
  }
  h += '<p class="inv-help">🍑 과일은 과일나무를 흔들어서, 🌸 꽃은 꽃 앞에서 G로 꺾어서, 🍄 버섯·도토리는 깊은 숲에서 얻어요.<br>물약은 가방(I)에서 눌러 마셔요. 한 병 마시면 잠깐 뒤에 다음 병을 마실 수 있어요.</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-make]')) b.onclick = () => send('make', b.dataset.make);
}

// go: 길 안내가 가리킬 곳 (글자 또는 c 를 받아 글자를 돌려주는 함수, null 이면 가리키지 않음 · 글자의 뜻은 main.js guidePlace)
// ── 튜토리얼: 마을 생활을 하나씩. done(c): 이 단계를 했는지 (c = { bag, money, own, dex, lv, job, skills: 배운 스킬 id, flags, shopLv, smithLv, hallLv: 상점·작업장·마을회관 건물 레벨, workLv: 가구 공방 레벨, storeLv: 마을 창고 레벨, hasDoor: 내 집에 문이 있다 }) ──
const hasItem = (bag, test) => [...bag].some(([id, n]) => n > 0 && test(id));
// 'Lv N 되기' 단계: 할 일은 사냥해서 그 레벨이 되는 것뿐 (TUT_REWARDS 의 레벨이 되면 끝난다)
// 들판은 포탈에서 멀어질수록 몬스터 레벨이 높다 (shared/world.js FIELD_MONSTERS)
const huntAt = (lv) => (lv <= 3 ? '들판 포탈 가까운 <b>입구 풀밭</b>' : lv <= 7 ? '들판 <b>안쪽</b>(입구 풀밭 너머)' : lv <= 12 ? '들판 <b>가운데</b>' : lv <= 16 ? '들판 <b>북쪽</b>' : '들판 <b>북쪽 끝</b>');
const lvStep = (lv, icon, tip) => ({ icon, title: `Lv ${lv} 되기`, say: {}, go: 'hunt', lv: true,
  text: `${huntAt(lv)}에서 내 레벨과 비슷한 몬스터를 사냥해 <b>Lv ${lv}</b>까지 올라가요.<br>${tip}`,
  done: () => true });
const smithOk = (c, id) => c.smithLv >= (RECIPES.find((r) => r.id === id)?.lv ?? 0); // 그 물건을 만들 만큼 작업장이 지어졌다 (아니면 그 단계는 넘어간다)
const bagStep = (bag, icon, tip) => { const r = RECIPES.find((x) => x.bag === bag); return { icon, title: `${r.name} 만들기`, say: {}, go: 'workbench',
  text: `작업대에서 <b>${r.name}</b>을 만들어요. 가방 칸이 늘어나 재료를 더 많이 들고 다닐 수 있어요. 🎒<br>${tip}`,
  done: (c) => c.bl >= bag || !smithOk(c, r.id) }; };
export const TUT = [
  { icon: '🌳', title: '나무 흔들기', say: {}, go: 'tree',
    text: '먼저 나무 가까이 가 볼까요? 🌳<br>나무에 딱 붙어서 <b>X</b> 키를 누르면 나무가 흔들려요. 땅에 떨어진 <b>목재</b>도 <b>X</b>로 주워요.',
    done: (c) => hasItem(c.bag, (id) => WOOD_BY_ID[id]) || c.own.length > 0 },
  { icon: '🏗️', title: '작업장 함께 짓기', say: {}, go: 'sign:smithy',
    text: '<b>동쪽 큰길</b>에 있는 <b>작업장 표지판</b> 앞에서 <b>X</b>를 눌러요. 모은 <b>목재</b>를 내면 친구들과 함께 <b>작업장</b>을 지을 수 있어요.<br>작업장이 다 지어지면 앞에 <b>작업대</b>가 생겨요.',
    done: (c) => c.smithLv >= 1 || c.own.includes('axe') },
  { icon: '🪓', title: '나무 도끼 만들기', say: {}, go: 'workbench',
    text: '<b>작업대</b> 앞에서 <b>X</b>를 누르고 <b>나무 도끼</b>를 만들어요.',
    done: (c) => c.own.includes('axe') },
  { icon: '⛏️', title: '나무 곡괭이 만들기', say: {}, go: 'workbench',
    text: '작업대에서 <b>나무 곡괭이</b>도 만들어요. 바위를 캐는 도구예요.',
    done: (c) => c.own.includes('pickaxe') },
  { icon: '🌲', title: '나무 베기', say: {}, go: 'tree',
    text: '<b>R</b> 키로 도끼를 손에 들어요.<br>나무 앞에 서서 <b>G</b> 키로 쿵쿵 찍어 봐요. 🪓',
    done: (c) => c.flags.chopped },
  { icon: '🪨', title: '바위 캐기', say: {}, go: 'rock',
    text: '<b>R</b> 키로 곡괭이로 바꿔 들어요.<br>바위 앞에서 <b>G</b> 키로 찍으면 <b>돌멩이</b>가 나와요. 떨어진 돌멩이는 <b>X</b>로 주워요.',
    done: (c) => hasItem(c.bag, (id) => STONE_BY_ID[id]) },
  { icon: '🏛️', title: '마을회관 함께 짓기', say: {}, go: 'sign:townhall',
    text: '<b>남쪽 큰길</b>의 <b>마을회관 표지판</b> 앞에서 <b>X</b>를 누르고, 목재와 돌을 내요.<br>마을회관은 우리 마을의 중심이에요. 마을회관이 <b>Lv1</b>이 되어야 다른 건물도 더 지을 수 있어요. 친구들과 힘을 모아 봐요! 🤝',
    done: (c) => c.flags.hall || c.hallLv >= 1 },
  { icon: '🏪', title: '상점 짓기', say: {}, go: 'sign:shop',
    text: '마을회관이 <b>Lv1</b>이 되었다면, <b>서쪽</b>의 <b>상점 표지판</b>에도 재료를 내 봐요.<br>작업장과 상점은 마을회관 레벨만큼 높일 수 있어요. 레벨이 오르면 새로운 것을 할 수 있게 돼요. ✨',
    done: (c) => c.flags.gave },
  { icon: '🏏', title: '몽둥이 만들기', say: {}, go: 'workbench',
    text: '작업장이 <b>Lv1</b>이 되면, 작업대에서 <b>나무 몽둥이</b>를 만들 수 있어요.<br>몬스터를 만났을 때 쓰는 무기예요.',
    done: (c) => c.own.includes('club') || c.smithLv < 1 }, // 작업장이 아직 Lv1 이 아니면 넘어간다
  { icon: '⚔️', title: '첫 사냥', say: {}, go: 'monster',
    text: '몽둥이를 아래쪽 <b>빠른 칸</b>(퀵슬롯)에 넣고, <b>Q</b> 키로 손에 들어요.<br>마을 남쪽 <b>포탈</b>로 들판에 가서, 몬스터 가까이 가 <b>Z</b> 키로 때려요. 쓰러뜨리면 물건을 만들 때 쓰는 <b>부산물</b>(재료)이 떨어져요.',
    done: (c) => c.flags.hunted },
  lvStep(3, '🐣', '몬스터를 쓰러뜨리면 경험치가 쌓여요. 체력이 줄면 <b>과일</b>을 먹거나 잠깐 쉬어요.'),
  // 파티: 혼자 들판에 있으면 할 수 없으니 '나중에 할래요'로 넘길 수 있다 (ack: 이 단계만의 깃발 partyAck)
  { icon: '👥', title: '친구와 파티 맺기', say: {}, go: 'friend',
    text: '친구와 <b>파티</b>를 맺으면 함께 다니며 사냥할 수 있어요.<br>'
      + '① <b>메뉴 → 👥 파티 → 파티 만들기</b>를 눌러요.<br>'
      + '&nbsp;&nbsp;&nbsp;&nbsp;그러면 내가 <b>파티장 👑</b>이 돼요.<br>'
      + '② 친구 바로 옆에서 <b>P</b>를 누르면 초대해요.<br>'
      + '③ 친구가 나를 부르면 오른쪽 창에서 <b>좋아요</b>를 눌러요.<br>'
      + '🗺️ 파티 친구는 멀리 있어도 <b>작은 지도</b>에 보여요.<br>'
      + '🎁 함께 사냥하면 <b>경험치</b>와 <b>재료</b>가 더 많이 나와요!<br>'
      + '🤝 내가 안 때려도 곁의 친구가 잡으면 경험치를 조금 받아요.',
    done: (c) => c.flags.party, ack: 'partyAck', ackText: '나중에 할래요' },
  { icon: '🛒', title: '상점에 팔기', say: {}, go: 'counter',
    text: `<b>서쪽 큰길</b>의 <b>상점 계산대</b> 앞에서 <b>X</b>를 눌러요.<br>과일이나 꽃을 팔면 ${MONEY}를 벌 수 있어요. 💰`,
    done: (c) => c.money > 0 || c.shopLv < 1 }, // 상점이 아직 Lv1 이 아니면 넘어가고, 지은 뒤에 팔면 된다
  { icon: '📦', title: '마을 창고 쓰기', say: {}, go: (c) => (c.storeLv >= 1 ? 'store' : 'townBench'),
    text: '<b>광장 북서쪽</b>의 <b>마을 창고</b> 앞에서 <b>X</b>를 누르고, 내 가방의 물건을 넣거나 필요한 것을 꺼내요. 반 모두가 함께 쓰는 창고예요! 🤝<br>'
      + '아직 창고가 없다면 <b>마을회관 꾸미기 작업대</b>에서 재료를 내 <b>창고를 열</b> 수 있어요. 창고 레벨이 오르면 칸이 늘어요.',
    done: (c) => c.flags.store || c.hallLv < 1 }, // 마을회관이 아직 Lv1 이 아니면 (창고를 열 수 없으면) 넘어간다
  lvStep(4, '🐥', '포탈에서 조금 더 안쪽으로 들어가면 몬스터 레벨이 높아져요.'),
  lvStep(5, '🌱', `Lv ${SKILLS.strike.lv}이 되면 <b>강타 스킬 퀘스트</b>가 열려요!`),
  { icon: '💥', title: `Lv ${SKILLS.strike.lv} 강타 스킬 퀘스트`, say: {}, go: 'strike',
    text: `<b>Lv ${SKILL_QUESTS.strike.mon[0]}~${SKILL_QUESTS.strike.mon[1]} 몬스터</b>를 <b>${SKILL_QUESTS.strike.n}마리</b> 쓰러뜨려요. 몽둥이를 가지고 있으면 힘센 기술 <b>강타(A)</b>를 배울 수 있어요! 💪<br>얼마나 했는지는 <b>K</b> 키로 여는 스킬 창에서 볼 수 있어요.`,
    done: (c) => c.skills.includes('strike') || !!c.job },
  { icon: '🦋', title: '다른 생활도 해 보기', say: {}, go: (c) => (['net', 'rod', 'shovel'].some((t) => c.own.includes(t)) ? null : 'workbench'),
    text: '작업장 레벨이 오르면 <b>삽</b>, <b>잠자리채</b>, <b>낚싯대</b>도 만들 수 있어요.<br>곤충·물고기·화석을 모으면 <b>B</b> 키로 여는 <b>도감</b>에 차곡차곡 쌓여요. 📖',
    done: (c) => c.dex.size > 0 || c.smithLv < 3 },
  { icon: '🏠', title: '첫 오두막 짓기', say: {}, go: 'cabin',
    text: '<b>가구 공방 작업대</b>에서 바닥·벽·문·지붕을 만들어요.<br>그다음 <b>내 집 터</b> 앞에서 <b>X</b>를 누르고, 만든 부품을 하나씩 끼워 나만의 집을 지어요! 🏠',
    done: (c) => c.hasDoor || c.workLv < 1 }, // 가구 공방이 아직 Lv1 이 아니면 넘어간다
  { icon: '🚪', title: '우리 집 들어가기', say: {}, go: 'myDoor',
    text: '집 <b>문 앞</b>에서 <b>X</b>를 누르면 집 안으로 들어가요.<br>나올 때도 문 앞에서 <b>X</b>를 눌러요.',
    done: (c) => c.flags.homeIn || c.workLv < 1 },
  bagStep(3, '👜', '재료는 나무·바위와 들판 몬스터에게서 모아요.'),
  // 들판 던전 (shared/dungeon.js)
  { icon: '🐻', title: `Lv ${dgEntryLv(0, 0)} 들판 던전 애기곰의 숲길`, say: {}, go: 'dgGate',
    text: `들판 안쪽의 <b>던전 포탈</b>에 들어가 난이도를 골라요. Lv ${dgEntryLv(0, 0)}부터 <b>${DG_DIFFS[0].icon} ${DG_DIFFS[0].name}</b>에 갈 수 있어요.<br>`
      + '구역의 몬스터를 다 잡으면 <b>가시덤불 문</b>이 열려요. 맨 안쪽 <b>곰굴</b>의 보스 <b>애기곰</b>을 쓰러뜨리면 <b>🎁 보상 상자</b>가 나와요.<br>'
      + `🧸 <b>애기곰의 털</b>(모든 난이도)과 🐾 <b>애기곰의 발톱</b>(${DG_DIFFS[2].name}부터)은 작업대에서 <b>곰털 배낭</b>·<b>곰발톱 탐험 배낭</b>을, 공방에서 <b>곰 인형</b>·<b>곰털 깔개</b>를 만드는 재료예요.<br>`
      + '👥 파티 친구와 함께 가면 훨씬 쉬워요!',
    done: (c) => c.flags.dungeon || hasItem(c.bag, (id) => id === 'loot_bearfur' || id === 'loot_bearclaw') || c.bl >= 6 },
  lvStep(7, '🌿', '나보다 5레벨 넘게 낮은 몬스터는 경험치를 조금만 줘요. 레벨이 오르면 더 안쪽으로 가요.'),
  bagStep(4, '🧳', '깃털·수염 같은 몬스터 부산물이 들어가요.'),
  lvStep(8, '🍃', '친구와 파티로 함께 잡으면 경험치를 더 받아요.'),
  lvStep(9, '☘️', `곧 <b>Lv ${JOB_LEVEL} 전직</b>이에요! 어떤 직업이 좋을지 생각해 봐요.`),
  lvStep(JOB_LEVEL, '🌟', '전직하면 그 직업의 무기와 스킬을 쓸 수 있어요.'),
  { icon: '🌟', title: `Lv ${JOB_LEVEL} 전직 퀘스트`, say: {}, go: 'workbench',
    text: '작업대에서 <b>목검·활·지팡이·단검</b> 가운데 하나를 만들면 그 무기의 직업을 갖게 돼요.<br>⚠️ 한 번 고르면 바꿀 수 없으니, 천천히 생각하고 골라요!',
    done: (c) => !!c.job, ack: true },
  { icon: '🪨', title: '돌 생활 도구 만들기', say: {}, go: 'workbench',
    text: `Lv ${STONE_UP.axe.lv}부터 작업대에서 <b>돌 도끼</b>·<b>돌 곡괭이</b>·<b>돌 삽</b>을 만들 수 있어요. 나무 도구보다 튼튼하고 좋은 재료가 더 잘 나와요.<br>부싯돌은 들판의 <b>푸른 바위</b>에서 캐요.`,
    done: (c) => ['axe', 'pickaxe', 'shovel'].some((t) => c.up.includes(t)) || !smithOk(c, 'stoneAxe') },
  bagStep(5, '🎒', '지우개·크레파스는 들판의 몽당연필·끄레용 무리에게서 나와요.'),
  lvStep(12, '🌳', '어려우면 파티 친구와 함께 들판 가운데로 가요.'),
  bagStep(6, '🧸', `<b>애기곰의 털</b>은 들판 던전의 애기곰을 쓰러뜨려 얻어요. ${DG_DIFFS[1].icon} ${DG_DIFFS[1].name}(Lv ${dgEntryLv(0, 1)})에도 도전해 봐요!`),
  lvStep(13, '🍀', '몬스터에게 쓰러지면 이번 레벨 경험치가 조금 줄어요. 체력을 잘 살펴요.'),
  lvStep(14, '🌲', `Lv ${PASSIVE_LV}가 되면 내 직업의 <b>패시브 스킬 퀘스트</b>가 열려요.`),
  lvStep(PASSIVE_LV, '🏔️', '들판 북쪽은 몬스터가 세요. 파티로 함께 가요!'),
  { icon: '📜', title: `Lv ${PASSIVE_LV} 패시브 스킬 퀘스트`, say: {}, go: null,
    text: '<b>K</b> 키로 스킬 창을 열면 내 직업의 <b>패시브 스킬 퀘스트</b>가 보여요. 할 일을 다 하면 늘 저절로 효과가 붙는 스킬을 배워요.<br><b>J</b> 키 퀘스트 창에서 길 안내를 켜면 어디로 가야 하는지 알려 줘요.',
    done: (c) => !c.job || c.skills.some((k) => SKILLS[k]?.type === 'passive') },
  { icon: '🗡️', title: '돌 무기 만들기', say: {}, go: 'workbench',
    text: `Lv ${STONE_UP.woodSword.lv}부터 작업대에서 내 직업의 <b>돌 무기</b>(돌검·돌촉 활·돌 지팡이·돌 단검)를 만들 수 있어요. 공격력이 <b>+${STONE_UP.woodSword.atk}</b> 올라요!`,
    done: (c) => !c.job || c.up.includes(JOBS[c.job].weapon) || !smithOk(c, 'stoneSword') },
  { icon: '🔥', title: `Lv ${dgEntryLv(0, 2)} 던전 ${DG_DIFFS[2].name}`, say: {}, go: 'dgGate',
    text: `던전 포탈에서 <b>${DG_DIFFS[2].icon} ${DG_DIFFS[2].name}</b>을 골라 애기곰을 쓰러뜨려요. 🐾 <b>애기곰의 발톱</b>이 나와요.<br>혼자는 힘드니 파티 친구와 함께 가요!`,
    done: (c) => hasItem(c.bag, (id) => id === 'loot_bearclaw') || c.bl >= 7, ack: 'dgHardAck', ackText: '나중에 할래요' },
  lvStep(17, '⛰️', '들판 북쪽 끝에는 깍깍이 둥지가 있어요.'),
  lvStep(18, '🗻', '조금만 더! 곧 Lv 20이에요.'),
  bagStep(7, '🐾', '<b>애기곰의 발톱</b>이 들어가요.'),
  lvStep(19, '🌋', `들판 북서쪽 끝 구석에는 <b>Lv ${FIELD_BOSS.lv} 필드보스</b>가 잠들어 있어요.`),
  { icon: '👑', title: `Lv ${FIELD_BOSS.lv} 필드보스 철필통대장`, say: {}, go: 'boss',
    text: '들판 <b>북서쪽 맨 끝 구석</b>에 잠든 필드보스 <b>철필통대장</b>을 친구들과 함께 쓰러뜨려요. 👑<br>필통을 와르르 쏟아 졸개를 불러내니 조심해요!',
    done: (c) => c.flags.boss, ack: 'bossAck', ackText: '나중에 할래요' },
  lvStep(20, '🏆', `Lv 20이 되면 내 직업의 <b>새 액티브 스킬</b>(S 키) 퀘스트가 열려요! J 퀘스트 창에서 두 단계를 깨 봐요`),
];
if (TUT.length !== TUT_STEPS) console.warn(`튜토리얼 단계 수(${TUT.length})가 shared/world.js 의 TUT_STEPS(${TUT_STEPS})와 달라요`);
// guide(): 길 안내가 이 튜토리얼을 가리키고 있나 · onGuide(): 길 안내 켜기/끄기 단추를 눌렀다
export function createTutorial(el, { onSkip, onAck, guide = () => false, onGuide = () => {} }) {
  let shown = -1;
  const guideText = () => (guide() ? '🧭 길 안내 끄기' : '🧭 길 안내 켜기');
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
        + `<div class="tut-label">📖 튜토리얼 <span>${show + 1} / ${TUT.length}</span><em>끝내면 경험치 +${TUT_REWARDS[show][0]}</em></div>`
        + `<h4>${t.icon} ${t.title}</h4><p>${t.text}</p>`
        + (t.ack ? `<button type="button" class="tut-ack">${t.ackText ?? '알았어요'}</button>` : '')
        + `<button type="button" class="tut-guide${guide() ? ' on' : ''}">${guideText()}</button>`
        + '<button type="button" class="tut-skip">안내 숨기기</button>';
      el.querySelector('.tut-skip').onclick = onSkip;
      el.querySelector('.tut-guide').onclick = onGuide;
      if (t.ack) el.querySelector('.tut-ack').onclick = () => onAck(ackFlag(t));
      if (prev >= 0 && show > prev) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } // 다음 단계로 넘어가면 톡 튀어나온다
      // 알림 문구(#toast)가 카드에 가리지 않게, 카드 아래 끝까지를 알려 준다 (카드 위 끝이 알림 자리 70px 와 같다)
      fit();
    },
    // 길 안내를 켜고 끄면 단추 글자만 바꾼다
    guide() {
      const b = el.querySelector('.tut-guide');
      if (!b) return;
      b.textContent = guideText();
      b.classList.toggle('on', guide());
    },
  };
}
// 지금 단계에서 다 한 것은 넘긴다 (한 번에 여러 단계를 이미 해 두었으면 이어서)
// ack: true 는 깃발 'ack', 글자면 그 이름의 깃발 (단계마다 따로: 한 단계에서 누른 '알았어요'가 다른 단계까지 넘기지 않게)
const ackFlag = (t) => (t.ack === true ? 'ack' : t.ack);
export function tutAdvance(step, c) {
  // 그 단계의 레벨(TUT_REWARDS)이 되어야 넘어간다 (서버도 같은 레벨에서 멈춘다)
  while (step < TUT.length && c.lv >= TUT_REWARDS[step][1] && (TUT[step].done(c) || (TUT[step].ack && c.flags[ackFlag(TUT[step])]))) step++;
  return step;
}
export const tutGo = (step, c) => { const g = TUT[step]?.go; return typeof g === 'function' ? g(c) : g ?? null; };
export const tutSay = (step, who) => TUT[step]?.say?.[who] ?? '';
