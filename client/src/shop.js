// 상점·작업대 (화면): 상점 건물 계산대와 작업장 터의 작업대(둘 다 사람 없이 물건만), 앞에서 X로 여는 창(팔기·사기 / 만들기),
// 처음 들어온 학생에게 마을 생활을 하나씩 안내하는 튜토리얼과, 그다음 레벨에 따라 장이 열리는 메인 퀘스트
// 값·상품·만드는 법은 shared/shop.js, 실제 사고팔기·만들기는 서버(server/shop.js)가 정한다
import { TALES } from '../../shared/tales.js';
import { ei } from './emoji-icons.js';
import { askBox } from './ask.js';
import { brHtml } from './lines.js';
import { QUEST_TALKS } from './talks.js';
import { SEED_BY_ID, WOOD_BY_ID, FLOWER_BY_ID, FOSSIL_BY_ID, MUSH_BY_ID, FISH_ALL, BUGS_ALL, JOB_LEVEL, ARROW, BOLTS, TUT_STEPS, TUT_REWARDS, STONE_UP, JOBS, FIELD_BOSS, MONSTERS, MAIN_QUEST, mainTalk, mainLimit, mainMeet, huntGot, holdsAll, mainEndXp, MAIN_STEPS, mainOpen, JOB2_LEVEL } from '../../shared/world.js';
import { MONEY, GOODS, RECIPES, sellPrice, sellAllSkip, itemName, cannotMake, makePrice, cannotRepair, repairRecipe, cannotSell, toolSell, BUY_LEVEL, lvGa, POTIONS, LACK, job2MakeStep } from '../../shared/shop.js';
import { MATS, countMat } from '../../shared/ages.js';
import { CAFE_EAT_TIME } from '../../shared/cafe.js';
import { LOOT } from '../../shared/loot.js';
import { DG_DIFFS, dgEntryLv, dgCleared, DUNGEONS, forestOpen, swampOpen, desertOpen, desertNeeds, DESERT_READY, MOUNT_READY, mountNeeds } from '../../shared/dungeon.js';
import { FOREST_BOSSES } from '../../shared/forest.js';
import { SWAMP_BOSS, SWAMP_TOAD } from '../../shared/swamp.js';
import { DESERT_BOSSES } from '../../shared/desert.js';
import { MOUNT_BOSSES } from '../../shared/mountain.js';
import { ARMORS, ARMOR_BY_ID, ARMOR_TIERS, ARMOR_SLOTS } from '../../shared/armor.js';
import { LOANS, HOUSE_NEED_LV, houseItem } from '../../shared/house.js';
import { ENH_MAX, ENH_DROP, enhCap, enhKind, enhCost, enhName, enhStep, enhOdds, cannotEnhance } from '../../shared/forge.js';
import { WINGS, WING_KEYS, donatedCount, museumTotal, museumStage, toNextStage, MUSEUM_STAGES } from '../../shared/museum.js';
import { ICO } from './icons.js';
import { toolSvg, itemSvg, armorSvg } from './item-icons.js';
import { eul, eun, iga, ro } from '../../shared/josa.js';
import { CATS } from '../../shared/cats.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmtC = (n) => `${Number(n || 0).toLocaleString('ko-KR')}${MONEY}`;
// 이름 앞 그림: 가진 장비 (돌·곰발톱으로 바꾼 것은 그 그림) · 만드는 법 (가방은 단계마다 그림이 따로 없어 이름만)
const gearPic = (id, up = []) => toolSvg(id, up.includes(id)) ?? armorSvg(ARMOR_BY_ID[id]) ?? '';
const OTHER_PIC = { woodnet: ei('🕸'), arrows: ei('➶'), bolts: ei('🔩') };
const makePic = (r) => (r.armor ? armorSvg(ARMOR_BY_ID[r.armor]) : r.tool || r.up ? toolSvg(r.tool ?? r.up, !!r.up) : OTHER_PIC[r.id]) ?? OTHER_PIC[r.id] ?? '';

// ── 상점 계산대: 상점 건물(처음부터 지어져 있음, client/src/build.js) 앞에서 X로 상점 창을 연다. 사람 상인은 두지 않는다 ──

// 꽃씨 사기 줄들 (상점 사기 칸 · 꽃집 계산대 같이 쓴다): 버튼은 data-buy
function goodsRows(bag, money) {
  const same = GOODS.every((g) => g.note === GOODS[0].note); // 설명이 모두 같으면 맨 위에 한 번만
  let h = same ? `<p class="inv-help">${brHtml(esc(GOODS[0].note), 30)}</p>` : '';
  for (const g of GOODS) {
    const have = bag.get(g.item) ?? 0;
    h += `<div class="shop-row"><div class="nm">${itemSvg(g.item) ?? ''} ${esc(g.name)}${have ? ` <small>가방 ${have}</small>` : ''}<span class="pr">${fmtC(g.price)}</span></div>`
      + (same ? '' : `<p class="note">${brHtml(esc(g.note), 30)}</p>`)
      + `<div class="btns"><button type="button" data-buy="${g.id}" data-n="1" ${money >= g.price ? '' : 'disabled'}>사기</button>`
      + `<button type="button" data-buy="${g.id}" data-n="5" ${money >= g.price * 5 ? '' : 'disabled'}>5개</button></div></div>`;
  }
  return h;
}
// ── 꽃집 창 (꽃집 안 계산대 · 랙돌에게 X): 꽃씨 사기 · 팔기 (가방의 꽃씨를 산 값의 반에). 꽃집 Lv1 부터 ──
export function renderFlowerPanel(el, { tab = 'buy', bag, money, lv = 0, send, setTab }) {
  let h = `<h3>꽃집 Lv${lv} <small>가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  h += `<div class="shop-tabs sub-tabs"><button type="button" data-tab="buy" class="${tab === 'buy' ? 'on' : ''}">사기</button><button type="button" data-tab="sell" class="${tab === 'sell' ? 'on' : ''}">팔기</button></div>`;
  if (lv < 1) h += '<p class="inv-help">꽃집이 Lv1이 되면 꽃씨를 사고팔 수 있어요.</p>';
  else if (tab === 'buy') h += goodsRows(bag, money) + '<p class="inv-help">빨강·노랑·하양 꽃씨를 팔아요.<br>다른 색은 꽃을 대각선으로 심어 교배해서 얻어요.</p>';
  else {
    const seeds = [...bag].filter(([id, n]) => n > 0 && SEED_BY_ID[id]);
    if (!seeds.length) h += '<p class="inv-help">가방에 꽃씨가 없어요.<br>교배로 얻은 색 꽃씨도 여기서 팔 수 있어요.</p>';
    for (const [id, n] of seeds) {
      const p = sellPrice(id);
      h += `<div class="shop-row"><div class="nm">${itemSvg(id) ?? ''} ${esc(SEED_BY_ID[id].name)} <small>×${n}</small><span class="pr">${fmtC(p)}</span></div>`
        + `<div class="btns"><button type="button" data-sell="${esc(id)}" data-n="1">1개</button>`
        + (n > 1 ? `<button type="button" data-sell="${esc(id)}" data-n="${n}">전부 (${fmtC(p * n)})</button>` : '') + '</div></div>';
    }
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
  for (const b of el.querySelectorAll('button[data-buy]')) b.onclick = () => send('buy', [b.dataset.buy, Number(b.dataset.n)]);
  for (const b of el.querySelectorAll('button[data-sell]')) b.onclick = () => send('sell', [b.dataset.sell, Number(b.dataset.n)]);
}
// ── 박물관 기증 창 (나비 · 로비 안내 데스크): 전시관마다 가방에 있는, 아직 기증 안 된 생물 → museumGive (shared/museum.js) ──
// tab: 보일 전시관 (WING_KEYS · null 이면 모두)
export function renderMuseumPanel(el, { tab = null, bag, museum, lv = 0, send }) {
  const all = WING_KEYS.reduce((a, k) => a + donatedCount(museum, k), 0);
  let h = `<h3>박물관 Lv${lv} <small>기증 <b>${all} / ${museumTotal}</b></small></h3>`;
  const stg = museumStage(museum), next = toNextStage(museum);
  h += `<p class="inv-help">${ei('🏛')} <b>${MUSEUM_STAGES[stg].name}</b> · ${next ? `${next}개 더 기증하면 박물관이 커져요` : '모든 생물이 모였어요!'}</p>`;
  if (lv < 1) h += '<p class="inv-help">박물관이 Lv1이 되면 기증할 수 있어요.</p>';
  for (const k of WING_KEYS.filter((w) => tab == null || w === tab)) {
    const W = WINGS[k];
    h += `<p class="inv-help"><b>${W.icon} ${W.name}</b> <small>${donatedCount(museum, k)} / ${W.list.length}</small></p>`;
    if (lv < W.lv) { h += `<p class="note">박물관이 ${lvGa(W.lv)} 되면 열려요</p>`; continue; }
    const mine = W.list.filter((s) => (bag.get(s.id) ?? 0) > 0 && !museum?.[k]?.[s.id]);
    if (!mine.length) h += '<p class="note">가방에 새로 기증할 것이 없어요</p>';
    for (const s of mine) h += `<div class="shop-row one"><div class="nm">${itemSvg(s.id) ?? ''} ${esc(s.name)} <small>×${bag.get(s.id)}</small></div><div class="btns"><button type="button" data-give="${esc(s.id)}">기증</button></div></div>`;
  }
  h += '<p class="inv-help">같은 생물은 반에서 한 번만 기증돼요.<br>기증한 생물은 로비 벽 문 너머 전시관에서 구경해요.</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-give]')) b.onclick = () => send('museumGive', b.dataset.give);
}
// ── 상점 창: 팔기(가방에서 모은 것) · 사기(꽃씨) ──
export function renderShopPanel(el, { tab, icon, bag, money, own, up = [], en = {}, shopLv = 1, send, setTab }) {
  let h = `<h3>상점 Lv${shopLv} <small>가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  h += `<div class="shop-tabs sub-tabs"><button type="button" data-tab="sell" class="${tab === 'sell' ? 'on' : ''}">팔기</button><button type="button" data-tab="buy" class="${tab === 'buy' ? 'on' : ''}">사기</button></div>`;
  if (tab === 'sell') {
    const all = [...bag].filter(([id, n]) => n > 0 && sellPrice(id) > 0).sort((a, b) => sellPrice(b[0]) - sellPrice(a[0]));
    const items = all.filter(([id]) => !cannotSell(id, shopLv));
    const shut = all.filter(([id]) => cannotSell(id, shopLv));
    if (!all.length && !own.some((t) => toolSell(t, up))) h += '<p class="inv-help">아직 팔 물건이 없어요.<br>과일·꽃·곤충·물고기·화석·몬스터 부산물을 모아 와요!</p>';
    for (const [id, n] of items) {
      const p = sellPrice(id);
      h += `<div class="shop-row"><div class="nm">${icon(id).icon} ${esc(itemName(id))} <small>×${n}</small><span class="pr">${fmtC(p)}</span></div>`
        + `<div class="btns"><button type="button" data-sell="${esc(id)}" data-n="1">1개</button>`
        + (n > 1 ? `<button type="button" data-sell="${esc(id)}" data-n="${n}">전부 (${fmtC(p * n)})</button>` : '') + '</div></div>';
    }
    for (const [id, n] of shut) { // 상점 레벨이 모자라 아직 못 파는 것
      h += `<div class="shop-row owned"><div class="nm">${icon(id).icon} ${esc(itemName(id))} <small>×${n}</small><span class="pr">${fmtC(sellPrice(id))}</span></div>`
        + `<p class="note">${esc(cannotSell(id, shopLv))}</p></div>`;
    }
    const bulk = items.filter(([id]) => !sellAllSkip(id)); // 집 부품·가구·목재·광물·몬스터 부산물은 '모두 팔기'에서 뺀다 (모아 둔 재료를 한 번에 날리지 않게, 줄마다 따로 판다)
    if (bulk.length) h += `<button type="button" class="shop-all" data-sellall="1">모두 팔기 · ${fmtC(bulk.reduce((a, [id, n]) => a + sellPrice(id) * n, 0))}</button>`;
    const tools = own.map((t) => [t, toolSell(t, up)]).filter(([, x]) => x); // 도구·무기도 판다 (만든 값의 반)
    if (tools.length) h += '<p class="inv-help">도구·무기 <small>(팔면 강화도 사라져요. 작업대에서 다시 만들 수 있어요)</small></p>';
    for (const [t, x] of tools) {
      const nm = `${en[t] ? `+${en[t]} ` : ''}${x.name}`;
      h += `<div class="shop-row"><div class="nm">${gearPic(t, up)} ${esc(nm)}<span class="pr">${fmtC(x.price)}</span></div>`
        + `<div class="btns"><button type="button" data-selltool="${esc(t)}" data-nm="${esc(nm)}" data-pr="${x.price}">팔기</button></div></div>`;
    }
    h += `<p class="inv-help">흔한 목재와 돌멩이는 팔 수 없어요.<br>목재·광물·몬스터 부산물·집 부품·가구는 '모두 팔기'에서 빠져요.</p>`;
  } else if (shopLv < BUY_LEVEL) {
    h += `<p class="inv-help">상점이 ${lvGa(BUY_LEVEL)} 되면 꽃씨를 살 수 있어요.<br><b>건물 업그레이드</b> 탭에서 함께 레벨을 올려요.</p>`;
  } else {
    h += goodsRows(bag, money);
    h += '<p class="inv-help">도구와 무기는 작업대에서 직접 만들어요.<br>다 쓴 도구·무기는 팔기 쪽에서 팔 수 있어요.</p>';
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
  for (const b of el.querySelectorAll('button[data-sell]')) b.onclick = () => send('sell', [b.dataset.sell, Number(b.dataset.n)]);
  for (const b of el.querySelectorAll('button[data-selltool]')) b.onclick = () => askBox(`${eul(b.dataset.nm)} ${fmtC(Number(b.dataset.pr))}에 팔까요?`, { title: '도구 팔기', yes: '팔기', no: '그만두기' }).then((ok) => ok && send('sellTool', b.dataset.selltool));
  for (const b of el.querySelectorAll('button[data-buy]')) b.onclick = () => send('buy', [b.dataset.buy, Number(b.dataset.n)]);
  const allBtn = el.querySelector('button[data-sellall]');
  if (allBtn) allBtn.onclick = () => {
    // 한 번에 하나씩 보내면 서버가 너무 빠르다고 무시하므로 조금씩 띄워 보낸다
    const items = [...bag].filter(([id, n]) => n > 0 && sellPrice(id) > 0 && !cannotSell(id, shopLv) && !sellAllSkip(id));
    items.forEach(([id, n], i) => setTimeout(() => send('sell', [id, n]), i * 230));
  };
}

// 재료·값 꼬리표: 물건 이름 아래에 나란히 놓는다 (꼬리표 가운데서는 줄이 바뀌지 않음 · 가방에 모자란 재료는 빨갛게)
const costChips = (cost, price, bag) => `<div class="chips">${Object.entries(cost).map(([m, k]) => `<span class="${countMat(bag, m) < k ? 'lack' : ''}">${esc(MATS[m].name)} ${k}</span>`).join('')}${price ? `<span class="c">${fmtC(price)}</span>` : ''}</div>`;

// 퀘스트 창의 만들기 재료 현황: 제작법마다 '가진 수 / 필요한 수' (모자라면 빨갛게, 다 모은 재료는 ✔)
// ids: 제작법 id 들 (RECIPES) · any: 그 가운데 하나만 만들면 된다 · 돈은 상점이 지어진 뒤에만 든다 (makePrice)
export function needHtml(ids, { bag, money, shopLv }, any = false) {
  const list = ids.map((id) => RECIPES.find((r) => r.id === id)).filter(Boolean);
  const chip = (name, have, need, f = (n) => n.toLocaleString('ko-KR')) => `<span class="${have < need ? 'lack' : 'ok'}">${have < need ? '' : '✔ '}${esc(name)} <b>${f(have)} / ${f(need)}</b></span>`;
  return (any && list.length > 1 ? '<p class="q-any">이 가운데 하나만 만들면 돼요.</p>' : '') + list.map((r) => {
    const price = makePrice(r, shopLv);
    const full = money >= price && Object.entries(r.cost).every(([m, k]) => countMat(bag, m) >= k);
    return `<div class="q-need"><div class="q-head"><span class="nm">${makePic(r)} ${esc(r.name)} 재료</span>${full ? '<b class="q-num">다 모았어요!</b>' : ''}</div>`
      + `<div class="chips">${Object.entries(r.cost).map(([m, k]) => chip(MATS[m].name, countMat(bag, m), k)).join('')}${price ? chip('돈', money, price, fmtC) : ''}</div></div>`;
  }).join('');
}

// ── 작업대 창: 목재·돌로 몽둥이·생활 도구, 전직하면 제 직업 무기 ──
// tab: 보일 종류 번호 (MAKE_KINDS · null 이면 모두) · 돌려주는 값: 지금 보일 것이 있는 종류 번호들 (main.js 창 위 탭 줄)
export const MAKE_KINDS = ['무기', '화살·볼트', '생활 도구', '방어구', '가방'];
// 생활 도구 탭 안의 세부 탭: 도구 종류별로 (나무 것과 돌로 바꾼 것은 같은 탭) · 차례: 캐는 도구 → 잡는 도구 → 그 밖
const LIFE_KIND = { axe: '도끼', pickaxe: '곡괭이', shovel: '삽', rod: '낚싯대', net: '잠자리채', woodnet: '그물', slingshot: '새총', can: '물뿌리개' };
const LIFE_ORDER = Object.keys(LIFE_KIND);
const lifeKey = (x) => x.tool ?? x.up ?? x.stock;
const MAT_FOLD = 8; // 가방 재료가 이보다 여러 가지면 한 줄로 접는다 (만들 물건이 한참 아래로 밀리지 않게)
let matOpen = false; // 접힌 재료 목록을 펼쳐 두었나 (창을 다시 그려도 그대로)
export function renderMakePanel(el, { tab = null, sub = null, setSub = null, bag, own, lv, job, pick = '', j2 = '', jq = '', js = 0, smith = 0, shop = 0, money = 0, arrows = 0, bolts = 0, bl = 0, up = [], armors = [], worn = [], send }) {
  let h = `<h3>${smith ? `작업장 Lv${smith}` : '작업대'}</h3>`;
  if (smith < 5) h += '<p class="inv-help">작업장 레벨이 오르면 만들 수 있는 것이 늘어나요.<br><b>건물 업그레이드</b> 탭에서 함께 레벨을 올려요.</p>';
  // 가방의 재료: 가진 것만 꼬리표로 보인다 (없는 재료는 제작법 쪽에서 빨갛게 보임)
  const loot = [...new Set(LOOT.map((l) => l.mat))].filter((m) => countMat(bag, m) > 0);
  // 2차 전직 무기 (j2 제작법): 진행 중인 갈래 것 · 2차 직업이 된 뒤에는 제 것만 (다 닳아 부서지면 다시 만든다)
  const j2Shown = (x) => (j2 ? x.j2 === j2 : jq === x.j2);
  // 방어구는 내 레벨로 열린 등급과 바로 다음 등급까지만 보인다 (아직 먼 등급은 숨김)
  const armorTop = Math.min(...RECIPES.filter((x) => x.armor && x.minLv > lv).map((x) => x.minLv), Infinity);
  const armorShown = (x) => !x.armor || x.minLv <= armorTop;
  const j2Mats = RECIPES.filter((x) => (x.j2 && j2Shown(x)) || (x.armor && x.minLv <= lv)).flatMap((x) => Object.keys(x.cost)).filter((m) => !LOOT.some((l) => l.mat === m)); // 숲·늪 목재·돌도 보이게 (2차 무기·열린 방어구 재료)
  const mats = [...new Set(['oak', 'pine', 'birch', 'peachwood', 'maple', 'branch', 'hardwood', 'graystone', 'redstone', 'darkstone', 'flint', 'shinystone', ...j2Mats, ...loot])].filter((m) => countMat(bag, m) > 0).map((m) => `<span>${esc(MATS[m].name)} ${countMat(bag, m)}</span>`).join('');
  const matN = mats.split('<span>').length - 1;
  const matChips = `<div class="chips have">${mats || '<span>아직 없어요</span>'}${shop ? `<span class="c">${fmtC(money)}</span>` : ''}</div>`;
  h += matN > MAT_FOLD ? `<details class="mat-fold"${matOpen ? ' open' : ''}><summary>가방에 든 재료 ${matN}가지</summary>${matChips}</details>` : `<p class="inv-label">가방에 든 재료</p>${matChips}`;
  if (worn.length) h += '<p class="inv-help">닳은 도구는 작업장 옆 <b>제련소</b> 제련대에서 고쳐요.</p>';
  // 작업장 레벨 순서로 (지금 만들 수 있는 것이 위에)
  // 나무 직업 무기는 전직 퀘스트가 열려 직업을 골라야(Lv JOB_LEVEL, pick) 그 직업 것만 보이고, 전직한 뒤에는 제 직업 것만 보인다. 돌 무기도 그 직업으로 전직해야 제 직업 것만 보인다
  // 화살처럼 다른 도구가 있어야 하는 것(needs)은 그 도구(나무 활)를 가져야 보인다
  // 가방은 지금 가진 Lv 와 바로 다음 Lv 만 (앞 Lv 를 만들어야 다음 Lv 가 보인다)
  // 사막 것은 사막이 열렸거나 그 재료를 하나라도 가졌을 때만 (닫혀 있는 동안 갈 수 없는 곳의 물건이 잠금으로 보이지 않게)
  const desertShown = (x) => !x.desert || DESERT_READY || Object.keys(x.cost).some((m) => countMat(bag, m) > 0) || armors.includes(x.armor);
  const mountShown = (x) => !x.mount || MOUNT_READY || Object.keys(x.cost).some((m) => countMat(bag, m) > 0) || armors.includes(x.armor); // 설산 것도 같다
  const shown = (x) => (!x.bag || (x.bag >= bl && x.bag <= bl + 1)) && (!x.job || (job ? x.job === job : lv >= JOB_LEVEL && x.job === pick))
    && (!x.forJob || (job && x.forJob === job)) && (!x.needs || own.includes(x.needs)) && (!x.j2 || j2Shown(x)) && armorShown(x) && desertShown(x) && mountShown(x);
  // 종류별로 묶어 보인다: 무기 → 화살·볼트 → 생활 도구 → 방어구 → 가방
  // 묶음 안에서는 제작법 목록 순서, 돌·곰발톱으로 바꾸는 것(up)은 바꾸기 전 도구 바로 뒤에 (나무 도끼 → 돌 도끼)
  const kindOf = (x) => (x.armor ? 3 : x.bag ? 4 : x.item ? 1 : (x.id === 'club' || x.job || x.forJob || x.j2) ? 0 : 2);
  const KIND_NAME = MAKE_KINDS;
  const rankOf = (x) => { const i = x.up ? RECIPES.findIndex((b) => b.tool === x.up) : -1; return i >= 0 ? i + 0.5 : RECIPES.indexOf(x); };
  let kindNow = -1;
  const all = [...RECIPES].sort((x, y) => kindOf(x) - kindOf(y) || rankOf(x) - rankOf(y)).filter(shown);
  const kinds = [...new Set(all.map(kindOf))];
  if (tab != null && !all.some((r) => kindOf(r) === tab)) h += '<p class="inv-help">아직 만들 수 있는 것이 없어요.</p>';
  // 생활 도구 탭: 보일 것이 있는 도구 종류만 세부 탭으로 (고른 종류가 없으면 첫 종류)
  let lifeNow = null;
  if (tab === 2 && setSub) {
    const keys = [...new Set(all.filter((x) => kindOf(x) === 2).map(lifeKey))].sort((p, q) => LIFE_ORDER.indexOf(p) - LIFE_ORDER.indexOf(q));
    if (keys.length) {
      lifeNow = keys.includes(sub) ? sub : keys[0];
      h += `<div class="shop-tabs tool-tabs">${keys.map((k) => `<button type="button" data-life="${k}" class="${k === lifeNow ? 'on' : ''}">${k === 'woodnet' ? ei('🕸') : toolSvg(k) ?? ''}${LIFE_KIND[k] ?? k}</button>`).join('')}</div>`;
    }
  }
  for (const r of all.filter((x) => (tab == null || kindOf(x) === tab) && (lifeNow == null || lifeKey(x) === lifeNow))) {
    if (kindOf(r) !== kindNow) { kindNow = kindOf(r); if (lifeNow == null) h += `<p class="inv-label">${KIND_NAME[kindNow]}</p>`; }
    const owned = own.includes(r.tool) || (r.bag && bl >= r.bag) || (r.up && up.includes(r.up)) || (r.armor && armors.includes(r.armor));
    const price = makePrice(r, shop);
    const why = cannotMake(r, { bag, own, lv, job, smith, shop, money, bl, up, j2, jq, js, armors }) || (r.item === 'bolts' && bolts + r.n > BOLTS.max ? `볼트통이 꽉 찼어요 (${bolts}/${BOLTS.max}). 볼트를 쓰고 다시 만들어요` : '') || (r.item === 'arrows' && arrows + r.n > ARROW.max ? `화살통이 꽉 찼어요 (${arrows}/${ARROW.max}). 화살을 쓰고 다시 만들어요` : '');
    // 아직 열리지 않은 것 (작업장 레벨이나 내 레벨이 모자람): 이름과 잠금 표시만 보이고 설명·재료·값은 숨긴다
    const locked = !owned && ((r.lv ?? 0) > smith || (r.minLv && lv < r.minLv) || (r.up && lv < (STONE_UP[r.up]?.lv ?? 0)) || (r.job && lv < JOB_LEVEL) || (r.j2 && !j2 && !job2MakeStep(r, jq, js)));
    if (locked) { h += `<div class="shop-row owned"><div class="nm">${ei('🔒')} ${esc(r.name)}</div>${why ? `<p class="note">${esc(why)}</p>` : ''}</div>`; continue; }
    h += `<div class="shop-row${owned ? ' owned' : ''}"><div class="nm">${makePic(r)} ${esc(r.name)}</div>${costChips(r.cost, price, bag)}`
      + `<p class="note">${brHtml(esc(r.note), 30)}</p>`
      + (owned ? '<p class="note ok">✔ 가지고 있어요</p>'
        : `<div class="btns"><button type="button" data-make="${r.id}" ${why ? 'disabled' : ''}>만들기</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div>`)
      + '</div>';
  }
  el.innerHTML = h;
  const mf = el.querySelector('.mat-fold');
  if (mf) mf.ontoggle = () => { matOpen = mf.open; };
  for (const b of el.querySelectorAll('button[data-make]')) b.onclick = () => send('make', b.dataset.make);
  for (const b of el.querySelectorAll('button[data-life]')) b.onclick = () => setSub(b.dataset.life);
  return kinds;
}

// ── 제련대 창 (제련소 앞): 닳은 무기·도구 고치기 · 무기·방어구 강화 (shared/forge.js) ──
// worn: [도구 이름, 남은 횟수, 새것 횟수] (닳은 것) · en: { id: 강화 수치 } · tab: 'enh' 강화 | 'fix' 수리
export function renderForgePanel(el, { tab = 'enh', bag, own, up = [], armors = [], worn = [], en = {}, forge = 0, shop = 0, money = 0, send, setTab }) {
  const cap = enhCap(forge);
  const fix = worn.map(([t, left, max]) => [t, left, max, repairRecipe(t, up, left)]).filter(([, , , r]) => r);
  let h = `<h3>제련소 Lv${forge} <small>고치고 강화해요 · 강화 +${cap}까지</small></h3>`;
  const ores = ['ironore', 'goldore'].map((m) => `<span>${esc(MATS[m].name)} ${countMat(bag, m)}</span>`).join('');
  h += `<div class="shop-tabs sub-tabs"><button type="button" data-tab="enh" class="${tab === 'enh' ? 'on' : ''}">강화</button><button type="button" data-tab="fix" class="${tab === 'fix' ? 'on' : ''}">수리${fix.length ? ` ${fix.length}` : ''}</button></div>`;
  h += `<p class="inv-label">가방에 든 광석</p><div class="chips have">${ores}${shop ? `<span class="c">${fmtC(money)}</span>` : ''}</div>`;
  // 닳은 도구 고치기: 많이 닳을수록 재료·값이 많이 든다 (다 닳으면 만든 것의 반)
  if (tab === 'fix') {
    h += '<p class="inv-label">닳은 도구 고치기</p>';
    if (!fix.length) h += '<p class="inv-help">고칠 닳은 도구가 없어요.<br>도구를 쓰다 보면 닳아요.</p>';
    for (const [t, left, max, r] of fix) {
      const why = cannotRepair(t, left, { bag, own, shop, money, up });
      h += `<div class="shop-row"><div class="nm">${gearPic(t, up)} ${esc(r.name)} <small>${left}/${max}</small></div>${costChips(r.cost, makePrice(r, shop), bag)}`
        + `<div class="btns"><button type="button" data-repair="${esc(t)}" data-left="${left}" ${why ? 'disabled' : ''}>고치기</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
    }
    h += '<p class="inv-help">많이 닳을수록 재료와 값이 더 들어요.</p>';
  } else {
    // 강화: 가진 무기 → 가진 방어구
    const list = [...own.filter((t) => enhKind(t) === 'weapon'), ...armors];
    h += '<p class="inv-label">무기·방어구 강화</p>';
    if (!list.length) h += '<p class="inv-help">강화할 무기나 방어구가 없어요.<br>작업장 작업대에서 먼저 만들어요.</p>';
    for (const id of list) {
      const n = en[id] ?? 0;
      const top = n >= ENH_MAX;
      const c = top ? null : enhCost(id, n, up);
      const why = cannotEnhance(id, { own, armors, up, en, forge, shop, bag, money });
      h += `<div class="shop-row${top ? ' owned' : ''}"><div class="nm">${gearPic(id, up)} ${n ? `<b>+${n}</b> ` : ''}${esc(enhName(id, up))} <small>한 단계: ${esc(enhStep(id, up))}</small></div>`
        + (top ? `<p class="note ok">✔ +${ENH_MAX} 다 강화했어요</p>`
          : `${costChips(c.cost, makePrice(c, shop), bag)}<p class="note">+${n} → +${n + 1} · ${esc(enhOdds(n))}</p>`
          + `<div class="btns"><button type="button" data-enh="${esc(id)}" ${why ? 'disabled' : ''}>강화</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div>`)
        + '</div>';
    }
    h += `<p class="inv-help">철광석·금광석은 곡괭이로 바위를 찍으면 가끔 나와요.<br>+${ENH_DROP}부터는 실패하면 한 단계 내려가고, 드물게 부서져요.<br>부서진 것은 작업대에서 다시 만들어요.<br>속성을 부여한 무기는 부서지면 룬도 사라져요. 걱정되면 마법탑에서 먼저 해제해요.</p>`;
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
  for (const b of el.querySelectorAll('button[data-repair]')) b.onclick = () => send('repair', [b.dataset.repair, Number(b.dataset.left)]);
  for (const b of el.querySelectorAll('button[data-enh]')) b.onclick = () => send('enhance', b.dataset.enh);
}

// ── 약제대 창 (약국 안 계산대): 과일·꽃·버섯·몬스터 재료로 회복 물약 (shared/shop.js POTIONS) ──
export function renderPharmPanel(el, { bag, lv = 0, shop = 0, money = 0, send }) {
  let h = `<h3>약국 Lv${lv} <small>재료를 달여 회복 물약을 만들어요</small></h3>`;
  if (lv < 10) h += '<p class="inv-help">약국 레벨이 오르면 만들 수 있는 물약이 늘어나요.<br><b>건물 업그레이드</b> 탭에서 함께 레벨을 올려요.</p>';
  for (const r of POTIONS) {
    if (r.lv > lv + 1) continue; // 다음 레벨 것까지만 (잠금으로) 보여 준다
    const have = bag.get(r.id) ?? 0;
    const why = cannotMake(r, { bag, own: [], lv: 0, smith: lv, shop, money });
    if (r.lv > lv) { h += `<div class="shop-row owned"><div class="nm">${ei('🔒')} ${esc(r.name)}</div><p class="note">${esc(why)}</p></div>`; continue; }
    const price = makePrice(r, shop);
    h += `<div class="shop-row"><div class="nm">${itemSvg(r.id) ?? ''} ${esc(r.name)}${have ? ` <small>가방 ${have}</small>` : ''}</div>${costChips(r.cost, price, bag)}`
      + `<p class="note">${brHtml(esc(r.note), 30)}</p>`
      + `<div class="btns"><button type="button" data-make="${r.id}" ${why ? 'disabled' : ''}>달이기</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
  }
  h += '<p class="inv-help">과일은 과일나무를 흔들어서, 꽃은 G로 꺾어서 얻어요.<br>버섯·도토리는 깊은 숲에서 나와요.</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-make]')) b.onclick = () => send('make', b.dataset.make);
}

// go: 길 안내가 가리킬 곳 (글자 또는 c 를 받아 글자를 돌려주는 함수, null 이면 가리키지 않음 · 글자의 뜻은 main.js guidePlace)
// ── 튜토리얼: 마을 생활의 기초 조작을 하나씩 (모두 Lv1). done(c): 이 단계를 했는지 (c = { bag, money, own, dex, lv, job, j2, dc: 던전 클리어 기록, skills: 배운 스킬 id, flags, shopLv, smithLv, hallLv: 상점·작업장·마을회관 건물 레벨, workLv: 가구 공방 레벨, storeLv: 마을 창고 레벨, hasDoor: 내 집(텐트)을 쳤다, hasKit: 텐트 키트를 들고 있다, houseLv: 내 집 단계 (0 텐트), debt: 집 빚, furnN: 집 안(1층)에 놓은 가구 수, yardN: 마당 꾸밈 수 }) ──
const hasItem = (bag, test) => [...bag].some(([id, n]) => n > 0 && test(id));
// 사냥할 곳: 들판은 포탈에서 멀어질수록 몬스터 레벨이 높다 (shared/world.js FIELD_MONSTERS) · Lv20~30 은 깊은 숲 · Lv30~40 은 안개 늪 (marsh: 늪이 열렸는지)
export const huntAt = (lv, far = true, marsh = false, sand = false) => (sand && lv >= 40 ? '<b>모래바람 사막</b>(안쪽일수록 세요)' : lv > 21 && !far ? '들판 던전 <b>애기곰의 숲길 매우 어려움</b>(깨면 깊은 숲이 열려요)이나 들판 <b>북쪽 끝</b>' : lv <= 3 ? '들판 포탈 가까운 <b>입구 풀밭</b>' : lv <= 7 ? '들판 <b>안쪽</b>(입구 풀밭 너머)' : lv <= 12 ? '들판 <b>가운데</b>' : lv <= 16 ? '들판 <b>북쪽</b>' : lv <= 21 ? '들판 <b>북쪽 끝</b>' : lv < 30 ? '<b>깊은 숲</b>(안쪽일수록 세요)' : marsh ? '<b>안개 늪</b>(안쪽일수록 세요)' : '<b>깊은 숲</b> 안쪽이나 숲 던전 <b>엄마곰의 굴 매우 어려움</b>(깨면 안개 늪이 열려요)');
// blocked(c): 건물이 덜 지어져 지금은 할 수 없는 까닭 ('' = 할 수 있음). 저절로 넘기지 않고 카드에 까닭을 보여 주며 '나중에 할래요'로 넘길 수 있게 한다 (cardOf · mainAdvance)
// 예전에는 done 이 바로 참이 되어, 건물이 늦은 반은 장이 통째로 경험치만 받고 지나갔다 (2장 텐트 치기 등)
const needSmith = (id) => (c) => (smithOk(c, id) ? '' : `<b>작업장</b>이 <b>${lvGa(RECIPES.find((r) => r.id === id)?.lv)}</b> 되어야 만들 수 있어요.<br>${c.smithLv ? '작업장 작업대의 <b>건물 업그레이드</b> 탭에서' : '작업장 표지판에'} 재료를 내 함께 올려요.`);
const needWork = (c) => (c.workLv >= 1 ? '' : '<b>가구 공방</b>이 지어져야 할 수 있어요.<br>광장 남쪽 큰길 가구 공방 표지판에 재료를 내 함께 지어요.');
const needHall = (c) => (c.hallLv >= 1 ? '' : '<b>마을회관</b>이 지어져야 할 수 있어요.<br>마을회관 표지판에 재료를 내 함께 지어요.');
const smithOk = (c, id) => c.smithLv >= (RECIPES.find((r) => r.id === id)?.lv ?? 0); // 그 물건을 만들 만큼 작업장이 지어졌다 (아니면 그 단계는 넘어간다)
const needBuilt = (lv, name, where) => (c) => (c[lv] >= 1 ? '' : `${iga(`<b>${name}</b>`)} 지어져야 할 수 있어요.<br>${where} ${name} 표지판에 재료를 내 함께 지어요.`);
// make(c): 이 단계에서 지금 만들어야 할 제작법 id 들 (퀘스트 창에 재료 현황을 보여 준다, needHtml) · any: 그 가운데 하나만 만들면 된다
const makeTool = (tool) => (c) => (c.own.includes(tool) ? [] : [tool]);
// 가방은 차례로만 만들 수 있으니, 메인 퀘스트의 가방 단계도 레벨을 건너뛰지 않는다 (건너뛰면 한 단계에서 여러 개를 만들어야 한다)
const bagStep = (bag, icon, tip, title) => { const r = RECIPES.find((x) => x.bag === bag); return { icon, title: title ?? `${r.name} 만들기`, go: 'workbench',
  text: `작업대에서 <b>${r.name}</b>을 만들어요.<br>가방 칸이 늘어 재료를 더 많이 들 수 있어요.<br>가방은 <b>Lv1부터 차례로</b> 만들어요.<br>${tip}`,
  done: (c) => c.bl >= bag, blocked: needSmith(r.id), make: (c) => [RECIPES.find((x) => x.bag === c.bl + 1)?.id] }; }; // 가방은 차례로 만드니 바로 다음 것
// 방어구 단계: 그 등급(또는 더 높은 등급) 방어구를 입었나. set 이면 세 부위 모두 · 아니면 하나라도
// 재료를 모으는 데 시간이 걸리니 '나중에 할래요'로 넘길 수 있다 (작업장이 덜 지어졌으면 저절로 넘어간다)
const ARMOR_ORDER = Object.keys(ARMOR_TIERS);
const armorStep = (tier, icon, set, tip, ack = `armorAck_${tier}`) => { // ack: 같은 등급의 하나·세트 단계를 따로 넘기게
  const t = ARMOR_TIERS[tier];
  const atLeast = (id) => ARMOR_ORDER.indexOf(ARMOR_BY_ID[id].tier) >= ARMOR_ORDER.indexOf(tier);
  return { icon, title: set ? `${t.name} 방어구 세트 갖추기` : `${t.name} 방어구 입기`, go: 'workbench',
    text: `작업대에서 <b>${t.name} 방어구</b>(Lv ${t.minLv}부터)를 ${set ? '<b>세 부위 모두</b>' : '<b>하나</b>'} 만들어 입어요.<br>${tip}`,
    done: (c) => (set ? Object.keys(ARMOR_SLOTS).every((sl) => c.worn.some((id) => ARMOR_BY_ID[id].slot === sl && atLeast(id))) : c.worn.some(atLeast)), blocked: needSmith(ARMORS.find((a) => a.tier === tier).id),
    // 입었거나 만들어 둔 부위는 뺀다 · 하나만 입으면 되는 단계는 만들어 둔 것이 있으면 재료가 필요 없다
    make: (c) => { const have = [...c.worn, ...(c.armors ?? [])].filter(atLeast).map((id) => ARMOR_BY_ID[id].slot); return !set && have.length ? [] : ARMORS.filter((a) => a.tier === tier && !have.includes(a.slot)).map((a) => a.id); }, any: !set,
    ack, ackText: '나중에 할래요' };
};
const CLUB_PRICE = RECIPES.find((r) => r.id === 'club').price;
export const TUT = [
  { icon: '⌨️', title: '기본 조작키 익히기', go: null, // 2026-12-17 맨 앞에 넣음 (shared/world.js TUT_VER 1)
    text: '<b>← ↑ → ↓</b> 걷기 · 두 번 톡톡 달리기<br>'
      + '<b>C</b> 점프 · <b>Z</b> 공격 · <b>X</b> 줍기·문 열기<br>'
      + '다른 키는 메뉴의 <b>키 설정</b>에 있어요.',
    done: () => false, ack: 'keysAck' },
  { icon: '🌳', title: '나무 흔들기', go: 'tree',
    text: '먼저 나무 가까이 가 볼까요?<br>나무에 딱 붙어서 <b>X</b> 키를 누르면 나무가 흔들려요. 땅에 떨어진 <b>목재</b>도 <b>X</b>로 주워요.',
    done: (c) => hasItem(c.bag, (id) => WOOD_BY_ID[id]) || c.own.length > 0 },
  { icon: '🏗️', title: '작업장 함께 짓기', go: 'sign:smithy',
    text: '<b>동쪽 큰길</b> <b>작업장 표지판</b> 앞에서 <b>X</b>를 누르고 <b>목재</b>를 내요.<br>함께 다 지으면 <b>작업대</b>가 생겨요.<br>도끼·곡괭이를 만들 <b>목재 7개</b>도 더 모아 둬요.',
    done: (c) => c.smithLv >= 1 || c.own.includes('axe') },
  { icon: '🪓', title: '나무 도끼 만들기', go: 'workbench', make: 'axe', // make: 이 단계에서 작업대 창을 열면 그 도구가 보이는 탭부터
    text: '<b>작업대</b> 앞에서 <b>X</b>를 누르고 <b>나무 도끼</b>를 만들어요.',
    done: (c) => c.own.includes('axe') },
  { icon: '⛏️', title: '나무 곡괭이 만들기', go: 'workbench', make: 'pickaxe',
    text: '작업대에서 <b>나무 곡괭이</b>도 만들어요. 바위를 캐는 도구예요.',
    done: (c) => c.own.includes('pickaxe') },
  { icon: '🌲', title: '나무 베기', go: 'tree',
    text: '<b>T</b> 키로 도끼를 손에 들어요.<br>나무 앞에 서서 <b>G</b> 키로 쿵쿵 찍어 봐요.',
    done: (c) => c.flags.chopped },
  { icon: '🪨', title: '바위 캐기', go: 'rock',
    text: '<b>T</b> 키로 곡괭이로 바꿔 들어요.<br>바위 앞에서 <b>G</b> 키로 찍으면 <b>돌멩이</b>가 나와요. 떨어진 돌멩이는 <b>X</b>로 주워요.',
    done: (c) => c.flags.mined }, // 돌멩이를 가졌는지로 보면 고양이가 준 돌로도 넘어간다
  { icon: '🏛️', title: '마을회관 함께 짓기', go: 'sign:townhall',
    text: '<b>광장 서쪽</b> <b>마을회관 표지판</b> 앞에서 <b>X</b>를 누르고 <b>참나무 목재</b>·<b>소나무 목재</b>·<b>회색 돌멩이</b> 중 하나를 내요.<br>몽둥이를 만들 <b>참나무 목재 4개·회색 돌멩이 2개</b>는 남겨 둬요.',
    done: (c) => c.flags.hall || c.hallLv >= 1 },
  { icon: '🏪', title: '상점 짓기', go: 'sign:shop',
    text: '<b>서쪽</b>의 <b>상점 표지판</b>에도 재료를 내 봐요.<br>건물은 마을회관 레벨만큼 높일 수 있어요.',
    done: (c) => c.flags.gaveShop || c.shopLv >= 1 || c.hallLv < 1 }, // 상점에 낸 것만 센다 (작업장에 낸 것으로 넘어가지 않게) · 마을회관이 아직 Lv1 이 아니면 상점에 낼 수 없으니 넘어간다
  { icon: '🏏', title: '몽둥이 만들기', make: 'club', go: (c) => (c.shopLv >= 1 && c.money < CLUB_PRICE ? 'counter' : 'workbench'), // 돈이 모자라면 먼저 상점으로
    text: `작업대에서 <b>나무 몽둥이</b>(참나무 목재 4 · 회색 돌멩이 2)를 만들어요.<br>상점이 지어진 뒤에는 <b>${CLUB_PRICE}원</b>도 들어요. 돈은 상점에 과일을 팔아 벌어요.`,
    done: (c) => c.own.includes('club') || c.smithLv < 1 }, // 작업장이 아직 Lv1 이 아니면 넘어간다
  { icon: '⚔️', title: '첫 사냥', go: 'monster',
    text: '몽둥이는 만들면 저절로 손에 들어요 (무기 바꾸기는 메뉴 → <b>장비</b>).<br>광장 남쪽 <b>포탈</b>로 들판에 가서 몬스터에게 <b>Z</b>로 공격해요.',
    done: (c) => c.flags.hunted },
  { icon: '🛒', title: '상점에 팔기', go: 'counter',
    text: `<b>서쪽 큰길</b>의 <b>상점</b>에 들어가 <b>무인 계산대</b> 앞에서 <b>X</b>를 눌러요.<br>과일이나 꽃을 팔면 돈을 벌 수 있어요.`,
    done: (c) => c.money > 0 || c.shopLv < 1 }, // 상점이 아직 Lv1 이 아니면 넘어가고, 지은 뒤에 팔면 된다
  { icon: '📦', title: '마을 창고 쓰기', go: (c) => (c.storeLv >= 1 ? 'store' : 'townBench'),
    text: '<b>광장 북서쪽</b>의 <b>마을 창고</b> 앞에서 <b>X</b>를 눌러 물건을 넣고 꺼내요.<br>반 모두가 함께 써요!<br>'
      + '창고가 없으면 <b>마을회관 창구</b>의 <b>마을 꾸미기</b> 탭에서 열 수 있어요.',
    done: (c) => c.flags.store || c.hallLv < 1, ack: 'storeAck', ackText: '나중에 할래요', ackIf: (c) => c.storeLv < 1 }, // 창고는 한 학생이 재료를 내야 열려서, 아무도 안 열었으면 넘길 수 있게 // 마을회관이 아직 Lv1 이 아니면 (창고를 열 수 없으면) 넘어간다
  { icon: '📜', title: '퀘스트 창 열어 보기', go: null,
    text: '<b>J</b> 키를 누르면 <b>퀘스트 창</b>이 열려요.<br>'
      + '무엇을 할지 모를 때는 <b>메인 퀘스트</b>를 따라가요!',
    done: (c) => c.flags.questWin },
];
if (TUT.length !== TUT_STEPS) console.warn(`튜토리얼 단계 수(${TUT.length})가 shared/world.js 의 TUT_STEPS(${TUT_STEPS})와 달라요`);

// ── 메인 퀘스트: 튜토리얼 다음 큰 줄기. 장마다 열리는 레벨(shared/world.js MAIN_QUEST)이 있어, 한 장을 마치면 다음 장 레벨까지 서브 퀘스트를 하며 올린다 ──
// Lv10 장은 1차 전직, Lv30 장은 2차 전직을 마쳐야 열린다 (전직 퀘스트·스킬 퀘스트는 퀘스트 창에 따로)
// 이야기(고양이 대사 · 카드 맨 위 한 줄)는 talks.js 에, 여기는 할 일과 하는 법만 (docs/메인_스토리_설계.md)
// 장: { icon, title, intro: 퀘스트 창에 보이는 줄거리 한 줄, steps: [{ icon, title, text, go, done(c), ack? }] }
const dgName = (k, d) => `${DUNGEONS[k].name} ${DG_DIFFS[d].name}`;
const dgStep = (k, d, tip, ack) => ({ icon: DUNGEONS[k].icon, title: `${DUNGEONS[k].name} ${DG_DIFFS[d].name} 깨기`, go: `dgGate:${k}`,
  text: `<b>${dgName(k, d)}</b>(Lv ${dgEntryLv(k, d)}부터)에 들어가 맨 안쪽 보스 ${eul(`<b>${DUNGEONS[k].bossName}</b>`)} 쓰러뜨려요.<br>${tip}`,
  done: (c) => DG_DIFFS.slice(d).some((_, i) => dgCleared(c.dc, k, d + i)), ack, ackText: ack ? '나중에 할래요' : undefined });
const bossStep = (b, where, tip) => ({ icon: '👑', title: `필드보스 ${MONSTERS[b.kind].name}`, go: `boss:${b.id}`,
  text: `${where}에 잠든 ${eul(`<b>Lv ${b.lv} 필드보스 ${MONSTERS[b.kind].name}</b>`)} 친구들과 함께 쓰러뜨려요.<br>${tip}`,
  done: (c) => c.flags[`boss_${b.kind}`], ack: `bossAck_${b.kind}`, ackText: '나중에 할래요' });
// 생활 단계 (2026-12-17 판 4): 예전 '다른 생활도 해 보기' 한 단계를 채집·도구마다 하나씩 나눴다
// 꽃·화석·버섯은 가방으로 가서 도감에 안 쌓이니, 이 탭에서 해 본 것(flags)이나 지금 가방에 든 것으로 본다
const FISH_IDS = new Set(FISH_ALL.map((f) => f.id));
const ICE_FISH_IDS = new Set(FISH_ALL.filter((f) => f.where === 'ice').map((f) => f.id)); // 설산 얼음 구멍 물고기
const BUG_IDS = new Set(BUGS_ALL.map((b) => b.id));
const FOREST_BUG_IDS = new Set(BUGS_ALL.filter((b) => b.forest).map((b) => b.id));
const dexHas = (c, ids) => [...c.dex].some(([id, n]) => n > 0 && ids.has(id));
const toolGo = (tool, then) => (c) => (c.own.includes(tool) ? then : 'workbench'); // 도구가 없으면 작업대로, 있으면 쓸 곳으로
const lifeStep = (tool, icon, title, text, done, then = null) => ({ icon, title, go: toolGo(tool, then), text, done, blocked: (c) => (c.own.includes(tool) ? '' : needSmith(tool)(c)), make: makeTool(tool) });
// 고양이에게 말을 걸어야 넘어가는 단계 (누구에게 · 무엇을 가져다줄지는 shared/world.js MAIN_ALL 의 talk · 대사는 talks.js meet)
// 심부름이면 go 는 물건을 구하는 곳 (다 모으면 길 안내가 그 고양이를 가리킨다)
const talkStep = (title, text, go = null) => ({ title, text, go, done: () => false }); // 서버가 넘긴다 (questMeet)
// 몬스터를 종류마다 잡는 단계 (무엇을 몇 마리는 shared/world.js MAIN_ALL 의 hunt · 수는 서버가 세어 넘긴다). 길 안내는 덜 잡은 몬스터가 사는 곳 (mainGo)
const huntStep = (title, text) => ({ title, text, done: () => false });
// 고양이 용병단에게 말을 거는 단계 (누구에게는 shared/world.js MAIN_ALL 의 crew · 대사는 talks.js crew). 용병과 이야기하면 화면이 깃발을 세워 넘긴다 (main.js crewItem)
const crewStep = (title, text) => ({ title, text, done: () => false }); // done · go 는 아래 MAIN_FLAT 에서 crew 로 채운다
export const crewFlag = (crew) => `crew_${crew.join('_')}`;
const MAIN_CHAPTERS = [ // 14장부터는 사막이 열려야 나온다 (아래 MAIN)
  { icon: '👥', title: '온통 빈칸인 지도', intro: '코숏이 주운 지도에 우리 마을부터 그려 넣어요.', steps: [
    talkStep('턱시도에게 지도 물어보기', '상점을 지키는 장난꾸러기 고양이 <b>턱시도</b>에게 이 지도를 상점에서 팔았는지 물어봐요.'),
    // 파티: 혼자 들판에 있으면 할 수 없으니 '나중에 할래요'로 넘길 수 있다
    { icon: '👥', title: '친구와 파티 맺기', go: 'friend',
      text: '① <b>메뉴 → 파티 → 파티 만들기</b>를 눌러 <b>파티장</b>이 돼요.<br>'
        + '② 친구 바로 옆에서 <b>P</b>를 누르면 초대해요. 친구가 부르면 오른쪽 창에서 <b>좋아요</b>를 눌러요.<br>'
        + '함께 사냥하면 <b>경험치</b>와 <b>재료</b>가 더 많이 나와요!',
      done: (c) => c.flags.party, ack: 'partyAck', ackText: '나중에 할래요' },
    { icon: '🌼', title: '맨손으로 꽃 꺾기', go: 'flower',
      text: '<b>채집</b>은 도구 없이 맨손으로 해요.<br>들꽃 바로 앞에서 <b>G</b>를 누르면 꽃을 꺾어 가방에 넣어요.<br>꺾은 꽃은 상점에 팔거나, 삽으로 판 구덩이에 심을 수 있어요.',
      done: (c) => c.flags.flower || hasItem(c.bag, (id) => FLOWER_BY_ID[id]) },
    talkStep('랙돌에게 꽃 이름 물어보기', '꽃집을 돌보는 <b>랙돌</b>에게 꺾은 꽃의 이름을 물어봐요.'),
    lifeStep('shovel', '🦴', '삽으로 화석 캐기',
      '작업대에서 <b>나무 삽</b>(작업장 Lv2부터)을 만들어요.<br>땅에 난 <b>콩 모양 자국</b> 위에서 <b>G</b>를 누르면 땅을 파서 <b>화석</b>이 나와요.<br>귀한 화석일수록 경험치를 많이 받아요.',
      (c) => c.flags.fossil || hasItem(c.bag, (id) => FOSSIL_BY_ID[id]), 'fossil'),
    lifeStep('net', '🦋', '잠자리채로 곤충 잡기',
      '작업대에서 <b>나무 잠자리채</b>(작업장 Lv3부터)를 만들어요. 재료 <b>날개콩 솜털</b>은 들판 몬스터에게서 나와요.<br>꽃밭·나무 둘레를 나는 곤충 가까이에서 <b>G</b>로 휘둘러 잡아요.',
      (c) => dexHas(c, BUG_IDS), 'flower'),
    lifeStep('slingshot', '🎯', '새총 만들기',
      '작업대에서 <b>나무 새총</b>을 만들어요.<br>가끔 하늘에 <b>선물 풍선</b>이 지나가요. 풍선을 찾으면 <b>T</b>로 새총을 들고, <b>G</b>를 꾹 눌러 조준점을 풍선에 맞춘 다음 떼면 쏴요!',
      (c) => c.own.includes('slingshot')),
    lifeStep('can', '🚿', '물뿌리개 만들기',
      '작업대에서 <b>나무 물뿌리개</b>를 만들어요.<br>심은 꽃 앞에서 <b>G</b>를 누르면 물을 줘요. 하루에 한 번 물을 주면 꽃이 한 단계씩 자라요.',
      (c) => c.own.includes('can')),
    armorStep('wood', '🦺', false, '<b>I</b> 가방 창 위쪽 <b>방어구 칸</b>에서 입고 벗어요. 방어력이 오르고 갑옷은 최대 체력도 올려 줘요.'),
    huntStep('들판 어귀 몬스터 조사하기', '광장 남쪽 <b>포탈</b>로 들판에 나가면 바로 보여요. 종류마다 잡아 봐요.'),
  ] },
  { icon: '🏠', title: '남는 텐트 하나', intro: '주택 마을에 텐트를 치고 살아 봐요.', steps: [
    lifeStep('rod', '🎣', '낚싯대로 물고기 낚기',
      '작업대에서 <b>나무 낚싯대</b>(작업장 Lv4부터)를 만들어요. 재료 <b>볼펜 용수철</b>은 들판 몬스터에게서 나와요.<br>강이나 연못 가에서 <b>G</b>로 낚싯줄을 던지고, 찌가 쑥 들어가면 다시 <b>G</b>로 낚아채요.',
      (c) => dexHas(c, FISH_IDS)),
    { icon: '⛺', title: '텐트 키트 받기', go: 'homeDesk',
      text: '<b>마을회관</b>에 들어가 안쪽 <b>창구</b> 앞에서 <b>X</b>를 누르고 <b>집 창구</b> 탭을 골라요. 담당 고양이 <b>먼치킨</b>에게 <b>H</b>로 말을 걸어도 돼요.<br><b>텐트 키트</b>를 공짜로 받을 수 있어요.',
      done: (c) => c.hasDoor || c.hasKit, blocked: needHall },
    { icon: '🏕️', title: '텐트 치기', go: 'cabin',
      text: '키트를 들고 <b>주택 마을</b>(광장 서쪽 길가의 집 구역)으로 가요. <b>구역 하나에 텐트 하나</b>, 친구 집이 없는 빈 구역에 쳐요.<br>'
        + '집을 세울 쪽을 바라보면 땅에 네모가 보여요. <b>초록</b>이면 <b>X</b>로 텐트를 쳐요!',
      done: (c) => c.hasDoor, blocked: needHall },
    { icon: '🚪', title: '우리 집 들어가기', go: 'myDoor',
      text: '텐트 <b>문 앞</b>에서 <b>X</b>를 누르면 안으로 들어가요. 나올 때도 문 앞에서 <b>X</b>를 눌러요.<br>텐트를 치면 퀘스트 창에 <b>집 꾸미기 퀘스트</b>도 열려요.',
      done: (c) => c.flags.homeIn, blocked: (c) => needHall(c) || (c.hasDoor ? '' : '먼저 텐트를 쳐야 들어갈 수 있어요.') },
    huntStep('똑딱 소리 멈추기', '<b>똑딱이</b>는 들판과 마을 둘레에 사는 볼펜 몬스터예요.'),
    talkStep('먼치킨에게 알려 주기', '<b>먼치킨</b>에게 돌아가 똑딱 소리가 무엇이었는지 알려 줘요.'),
    // 2026-12-19: 일반 집은 Lv10 부터라 2장은 텐트 안에서 할 수 있는 꾸미기로 (shared/world.js 판 8)
    { icon: '🔨', title: '가구 공방에서 가구 만들기', go: 'furnBench',
      text: '<b>가구 공방</b> 안 <b>공방 작업대</b> 앞에서 <b>X</b>를 눌러요.<br><b>의자</b>·<b>상자</b>·<b>그루터기 의자</b>처럼 나무로 만드는 가구부터 만들어 봐요. 나무는 도끼로 베어 모아요.',
      done: (c) => c.furnN > 0 || c.yardN > 0 || c.boxed || hasItem(c.bag, (id) => houseItem(id)?.furn && !houseItem(id).def.skin), blocked: needWork },
    { icon: '🪑', title: '텐트에 가구 3개 놓기', go: 'myDoor',
      text: '텐트 안에 들어가 문에서 조금 떨어져 <b>X</b>를 누르면 <b>집 꾸미기</b>가 열려요.<br>아래 서랍의 가구를 방으로 끌어다 놓아요. 놓은 가구는 끌어서 옮기고, 서랍으로 끌어 내리면 다시 넣어져요.',
      done: (c) => c.furnN >= 3, blocked: (c) => (c.hasDoor ? '' : '먼저 텐트를 쳐야 가구를 놓을 수 있어요.') },
    { icon: '🚧', title: '마당 꾸밈 놓기', go: 'cabin',
      text: '공방 작업대에서 <b>울타리</b>·<b>디딤돌</b>·<b>장작더미</b> 같은 <b>마당 꾸밈</b>을 만들어요.<br>텐트 밖 <b>내 구역</b> 안에서 <b>X</b>를 누르고 <b>마당 꾸미기</b>를 눌러 놓아요.',
      done: (c) => c.yardN >= 1, blocked: (c) => needWork(c) || (c.hasDoor ? '' : '먼저 텐트를 쳐야 마당을 꾸밀 수 있어요.') },
    talkStep('브숏에게 장작 가져다주기', '카페의 <b>브숏</b>에게 집들이 음식을 부탁해요.<br>물고기를 구울 <b>참나무 목재</b>를 가져다줘요. 마을의 참나무를 도끼로 베면 나와요.', 'oak'),
    talkStep('스코를 집들이에 초대하기', '붙어 있는 걸 제일 좋아하는 고양이 <b>스코</b>에게 집들이에 오라고 말해요.'),
  ] },
  { icon: '🐻', title: '숲길에서 우는 소리', intro: '밤마다 들판 안쪽에서 우는 게 누군지 보고 와요.', steps: [
    talkStep('밤에 깨어 있는 고양이 찾기', '우는 소리를 들은 고양이가 있대요.<br><b>낮에는 늘 하품을 하고</b> 물가에서 <b>낚싯대만 들여다보는</b> 고양이래요.'),
    huntStep('숲길 앞 몬스터 쫓기', '<b>들판</b>에 사는 몬스터예요. 납작한 <b>반쪽이</b>는 맷집이 좋아요.'),
    dgStep(0, 0, '구역의 몬스터를 다 잡으면 <b>가시덤불 문</b>이 열려요. 보스를 쓰러뜨리면 <b>보상 상자</b>가 나와요.<br>파티 친구와 함께 가면 훨씬 쉬워요!'),
    talkStep('아비에게 알려 주기', '<b>아비</b>에게 돌아가 우는 소리가 무엇이었는지 알려 줘요.'),
    talkStep('페르에게 솜털 가져다주기', '옷가게의 <b>페르</b>에게 애기곰이 덮을 이불을 부탁해요.<br><b>날개콩 솜털</b>은 들판 어귀의 날개콩을 쓰러뜨리면 나와요.', 'mob:nalgae'),
    bagStep(3, '👜', '재료는 나무·바위와 들판 몬스터에게서 모아요.', '이불 넣을 가방 만들기'),
  ] },
  { icon: '🌟', title: '또 부러진 도끼', intro: '치즈와 돌 도구를 만들고 집도 넓혀요.', steps: [
    // 넓히기는 돈 없이 된다 (대출금이 빚이 됨). 집을 접고 키트를 든 이사 중이면 넓힐 수 없다
    // 2026-12-19: 일반 집은 Lv 10 부터 (HOUSE_NEED_LV) 라 2장에서 이 장(Lv10) 맨 앞으로 옮겼다 (shared/world.js 판 7)
    { icon: '🏡', title: '일반 집으로 넓히기', go: 'homeDesk',
      text: `<b>Lv ${HOUSE_NEED_LV[1]}</b>이 되어 이제 텐트를 넓힐 수 있어요! <b>마을회관 창구</b>의 <b>집 창구</b> 탭에서 <b>일반 집으로 넓히기</b>를 눌러요.<br>`
        + `돈이 없어도 돼요. <b>대출금 ${LOANS[1].toLocaleString()}원</b>은 같은 창구에서 조금씩 갚아요.`,
      done: (c) => c.houseLv >= 1, blocked: (c) => needHall(c) || (c.hasDoor ? '' : '먼저 텐트를 쳐야 넓힐 수 있어요.') },
    { icon: '🪨', title: '돌 생활 도구 만들기', go: 'workbench',
      text: `작업대에서 <b>돌 도끼</b>·<b>돌 곡괭이</b>·<b>돌 삽</b>을 만들어요. 더 튼튼하고 좋은 재료가 잘 나와요.<br>부싯돌은 들판의 <b>푸른 바위</b>에서 캐요.`,
      done: (c) => ['axe', 'pickaxe', 'shovel'].some((t) => c.up.includes(t)), blocked: needSmith('stoneAxe'), make: () => ['stoneAxe', 'stonePickaxe', 'stoneShovel'], any: true },
    talkStep('러블에게 부러진 도끼 보여 주기', '제련소에서 일하는 <b>러블</b>에게 부러진 도끼를 보여 주고 까닭을 물어봐요.'),
    // 제련소(늘 열린 공사)가 아직이면 까닭을 보여 주고 '나중에 할래요'로 넘길 수 있다. 무엇이든 +1 이 되면 끝 (방어구도 된다)
    { icon: '⚒️', title: '제련소에서 무기 강화하기', go: 'forge',
      text: '<b>작업장 동쪽</b> <b>제련소</b>의 <b>제련대</b>에서 <b>X</b>를 누르고 직업 무기를 <b>+1</b> 강화해요. 공격력이 올라요!<br>'
        + '재료 <b>철광석</b>은 곡괭이로 바위를 캐면 가끔 나와요.',
      done: (c) => Object.values(c.en ?? {}).some((n) => n >= 1),
      blocked: (c) => (c.forgeLv >= 1 ? '' : '<b>제련소</b>가 지어져야 할 수 있어요.<br>작업장 동쪽 제련소 표지판에 재료를 내 함께 지어요.'),
      ack: 'enhAck', ackText: '나중에 할래요' },
    huntStep('단단한 몬스터로 무기 시험하기', '<b>끄레용</b>은 들판에 사는 크레파스 몬스터예요. 느리지만 단단해요.<br>납작한 지우개 <b>반쪽이</b>는 맷집이 가장 좋아요.'),
    talkStep('러블에게 알려 주기', '제련소의 <b>러블</b>에게 돌아가 무기가 어땠는지 알려 줘요.'),
    talkStep('아비에게 돌 도끼 배달하기', '사육장을 돌보는 사냥꾼 <b>아비</b>에게 치즈가 만든 <b>돌 도끼</b>를 전해 줘요.'),
    armorStep('field', '🪶', true, '재료는 들판 몬스터(연필심·지우개·털뭉치·용수철·깃털·크레파스)와 단풍나무·부싯돌이에요.'),
  ] },
  { icon: '🌿', title: '털에 묻은 이끼', intro: '애기곰이 어디서 왔는지 찾아요.', steps: [
    dgStep(0, 1, `<b>애기곰의 털</b>이 나와요. 혼자 힘들면 파티 친구와 함께 가요!`),
    talkStep('샴에게 털 빗겨 달라기', '미용실의 <b>샴</b>은 털 손질이라면 마을에서 으뜸이에요.<br>엉킨 <b>애기곰의 털</b>을 빗겨 달라고 해요.'),
    talkStep('노르에게 털 보여 주기', '마을회관의 <b>노르</b>는 숲에서 태어났대요.<br>털에 묻은 <b>초록색 가루</b>가 무엇인지 물어봐요.'),
    talkStep('코숏에게 숲 가는 길 묻기', '마을 게시판 옆의 <b>코숏</b>에게 지도를 보여 달라고 해요.<br>깊은 숲에 가 본 고양이가 있는지 물어봐요.'),
    huntStep('길목의 몬스터 쫓기', '<b>하악냥</b>은 들판 안쪽에 살아요. 날쌔고 할퀴기가 매서우니 조심해요.<br>볼펜 몬스터 <b>똑딱이</b>는 들판 곳곳에 있어요.'),
  ] },
  { icon: '🐻', title: '고슴도치를 밟은 날', intro: '메인쿤에게 숲에 갈 채비를 배워요.', steps: [
    armorStep('bear', '🧸', false, '곰털 투구·갑옷은 <b>애기곰의 털</b>로 만들어요. 털은 들판 던전 모든 단계에서 나와요.', 'armorAck_bearOne'),
    talkStep('치즈에게 신발 밑창 부탁하기', '작업장의 <b>치즈</b>에게 고슴도치를 밟아도 괜찮은 밑창을 부탁해요.'),
    talkStep('아숏에게 도시락 통 돌려주기', '가구 공방의 <b>아숏</b>에게 말을 걸어 <b>도시락 통</b>을 돌려줘요.'),
    { title: '카페에서 먹고 가기', go: 'cafe',
      text: `<b>카페</b> 안 <b>주문 계산대</b> 앞에서 <b>X</b>를 누르고 먹을 것을 하나 시켜요.<br>빈 의자에 <b>X</b>로 앉아 <b>${CAFE_EAT_TIME}초</b>쯤 있으면 다 먹어요. 그동안 책도 읽을 수 있어요.`,
      done: (c) => c.flags.cafe, blocked: needBuilt('cafeLv', '카페', '광장 남쪽') },
    huntStep('깍깍이·몽당연필과 몸풀기', '<b>깍깍이</b>는 들판 깊은 곳에 살아요. 날쌔게 쪼아 대니 구르기로 피해요.<br><b>몽당연필</b>은 뾰족한 심으로 아프게 찔러요.'),
    talkStep('메인쿤에게 알려 주기', '훈련소의 <b>메인쿤</b>에게 돌아가 몸이 풀렸다고 알려 줘요.'),
    // 넘기지 못한다: 7장 곰 방어구와 8장 곰 무기의 발톱이 어려움부터 나온다
    dgStep(0, 2, '<b>애기곰의 발톱</b>이 나와요. 혼자는 힘드니 파티 친구와 함께 가요!'),
  ] },
  { icon: '🧭', title: '아숏의 준비물 목록', intro: '아숏의 목록대로 짐을 챙겨요.', steps: [
    bagStep(4, '🧳', '깃털·고양이 털뭉치 같은 몬스터 부산물이 들어가요.', '준비물 넣을 가방 만들기'),
    // 하루에 마칠 수 있는 의뢰 수가 있어 언제나 넘길 수 있다
    { title: '용병단 의뢰 하나 마치기', go: 'merc',
      text: '들판을 돌아다니는 <b>고양이 용병</b>을 찾아 <b>H</b>로 말을 걸고 의뢰를 받아요.<br>의뢰는 날마다 바뀌어요. 신입 용병 <b>콩이</b>가 쉬운 일을 맡겨요. 다 하면 용병단 누구에게나 다시 말을 걸어 알려요.',
      done: (c) => c.flags.merc || c.mercOk, ack: 'mercAck', ackText: '나중에 할래요' },
    talkStep('턱시도에게 등불 받기', '상점을 지키는 <b>턱시도</b>에게 숲에 들고 갈 등불이 있는지 물어봐요.'),
    talkStep('스핑에게 털뭉치 가져다주기', '약국의 <b>스핑</b>은 추위를 많이 타서 목도리도 직접 떠요.<br><b>고양이 털뭉치</b>는 들판 안쪽의 하악냥을 쓰러뜨리면 나와요.', 'mob:haak'),
    talkStep('브숏에게 도시락 부탁하기', '카페의 <b>브숏</b>에게 숲에 싸 갈 도시락을 부탁해요.'),
    huntStep('도시락 도둑 쫓기', '<b>짹짹이</b>는 들판 어귀에, <b>구구</b>는 들판 여기저기에 살아요. 작아도 콩콩 잘 피해요.'),
    armorStep('bear', '🐻', true, '<b>애기곰의 털</b>은 들판 던전 모든 단계, <b>발톱</b>은 어려움부터 나와요.'),
  ] },
  { icon: '👑', title: '들판 끝 철필통대장', intro: '러블이 못 간 들판 끝에 가 봐요.', steps: [
    { icon: '🐾', title: '곰 무기 만들기', go: 'workbench',
      text: `Lv ${STONE_UP.woodSword.lv}부터 작업대에서 내 직업의 <b>곰 무기</b>를 만들 수 있어요. 공격력이 <b>+${STONE_UP.woodSword.atk}</b> 올라요!<br>재료 <b>애기곰의 털·발톱</b>은 들판 던전에서 나와요 (발톱은 어려움부터).`,
      done: (c) => !c.job || c.up.includes(JOBS[c.job].weapon), blocked: needSmith('stoneSword'), make: (c) => [RECIPES.find((r) => r.forJob && r.forJob === c.job)?.id] },
    // 언제나 넘길 수 있다: 제련소 Lv6 부터는 아직 못 가는 깊은 숲의 재료가 든다
    { title: '제련소 공사에 재료 내기', go: 'forge',
      text: '<b>작업장 동쪽</b> <b>제련소</b>를 키우는 데 보태요. 제련대에서 <b>X</b>를 누르고 <b>건물 업그레이드</b> 탭에서 재료를 하나라도 내요.<br>'
        + '아직 터만 있으면 표지판 앞에서 <b>X</b>를 눌러 내요.',
      done: (c) => c.flags.gave_forge, blocked: (c) => c.forgeWait, ack: 'gaveForgeAck', ackText: '나중에 할래요' },
    talkStep('사바에게 대장 버릇 묻기', '과수원의 <b>사바</b>는 높이 뛰어서 들판 끝까지 내려다본대요.<br><b>철필통대장</b>이 어떻게 싸우는지 물어봐요.'),
    huntStep('대장의 졸개 줄이기', '대장의 필통에서 나오는 <b>몽당연필·똑딱이·끄레용·반쪽이</b>예요. 모두 <b>들판</b>에 살아요.'),
    crewStep('들판 용병에게 대장 소식 듣기', '들판을 도는 고양이 용병 <b>콩이</b>나 <b>번개</b>를 찾아 <b>H</b>로 말을 걸어요.<br>용병은 지도에 <b>발바닥</b>으로 보여요.'),
    { ...bossStep({ id: 'b0', kind: FIELD_BOSS.kind, lv: FIELD_BOSS.lv }, '들판 <b>북서쪽 맨 끝 구석</b>', '필통을 와르르 쏟아 졸개를 불러내니 조심해요!'), go: 'boss' },
    talkStep('러블에게 알려 주기', '제련소의 <b>러블</b>에게 돌아가 들판 끝이 어땠는지 알려 줘요.'),
    // 넘기지 못한다: 깨야 깊은 숲이 열려 9장부터 할 수 있다
    dgStep(0, 3, '깨면 <b>깊은 숲</b>으로 가는 길이 열려요! 혼자는 아주 힘드니 꼭 파티 친구와 함께 가요.'),
  ] },
  { icon: '🌲', title: '노르가 살던 숲', intro: '깊은 숲 어귀와 이끼 골짜기를 보고 와서 노르에게 말해 줘요.', steps: [
    { icon: '🌲', title: '깊은 숲 들어가기', go: 'forestGate',
      text: '마을 광장의 <b>사냥터 포탈</b>에서 <b>깊은 숲</b>을 골라요.<br>입구에서 멀어질수록 몬스터가 세지니 조심해요.',
      done: (c) => c.flags.forest },
    crewStep('숲 용병에게 인사하기', '깊은 숲을 도는 고양이 용병 <b>밤톨</b>이나 <b>달래</b>를 찾아 <b>H</b>로 말을 걸어요.<br>용병은 지도에 <b>발바닥</b>으로 보여요.'),
    { icon: '🍄', title: '숲 버섯 따기', go: 'mushroom',
      text: '깊은 숲 땅에 난 <b>버섯</b> 앞에서 맨손으로 <b>G</b>를 눌러 따요.<br>반딧불 숲속에는 스스로 빛나는 <b>빛버섯</b>도 숨어 있어요. 버섯은 상점에서 비싸게 팔려요!',
      done: (c) => c.flags.mush || hasItem(c.bag, (id) => MUSH_BY_ID[id] && !MUSH_BY_ID[id].swamp && !MUSH_BY_ID[id].desert && !MUSH_BY_ID[id].mount) },
    { title: '숲 곤충 잡기', go: toolGo('net', 'mushroom'),
      text: '<b>깊은 숲</b>에만 사는 곤충을 한 마리 잡아요.<br>잠자리채를 들고 날아다니거나 나무에 붙은 곤충에게 살금살금 다가가 <b>G</b>로 휘둘러요. 뛰면 달아나요.',
      done: (c) => dexHas(c, FOREST_BUG_IDS), blocked: (c) => (c.own.includes('net') ? '' : needSmith('net')(c)), make: makeTool('net') },
    huntStep('노르의 옛 친구 만나기', '깊은 숲 <b>어귀</b>에 살아요. <b>고슴도치</b>는 몸을 말면 단단해지니 펼 때를 기다려요.'),
    talkStep('노르에게 알려 주기', '마을회관의 <b>노르</b>에게 돌아가 숲에서 만난 몬스터 이야기를 해 줘요.'),
    talkStep('골짜기를 아는 고양이 찾기', '이끼 골짜기에 가 본 고양이가 마을에 하나 있대요.<br><b>덩치가 크고</b> 만나면 <b>밥은 먹었냐</b>고 묻는 고양이래요.'),
    huntStep('이끼 골짜기 길 뚫기', '깊은 숲 <b>이끼 골짜기</b>에 살아요. <b>이끼 나무자</b>가 몸째 내리치기 전에 옆으로 피해요.'),
    crewStep('달래에게 두건 고양이 묻기', '이끼 골짜기를 도는 고양이 용병 <b>달래</b>를 찾아 <b>H</b>로 말을 걸어요.<br>용병은 지도에 <b>발바닥</b>으로 보여요.'),
    huntStep('잠 깬 부엉이 재우기', '<b>부엉이</b>도 이끼 골짜기에 살아요. 날아오르면 내리꽂기 전에 비켜요.'),
  ] },
  { icon: '🍯', title: '막내를 찾는 엄마곰', intro: '엄마곰에게 애기곰 소식을 전하고 잠 오는 차를 달여 줘요.', steps: [
    talkStep('아비에게 숲 버섯 가져다주기', '<b>아비</b>가 요즘도 애기곰을 들여다본대요. 간식으로 줄 버섯을 가져다줘요.<br><b>표고버섯</b>은 깊은 숲 땅에서 맨손으로 <b>G</b>를 눌러 따요.', 'mush:mush_shiitake'),
    huntStep('고목 가는 길 뚫기', '깊은 숲 안쪽 <b>반딧불 숲속</b>에 살아요. <b>큰 사슴벌레</b>는 아주 단단하니 등 뒤를 노려요.'),
    dgStep(1, 0, '<b>깊은 숲</b> 반딧불 숲속 서쪽, 커다란 고목 밑에 포탈이 있어요.'),
    talkStep('스핑에게 알려 주기', '약국의 <b>스핑</b>에게 돌아가 엄마곰 이야기를 전해요.'),
    armorStep('forest', '🌿', true, '재료는 깊은 숲 <b>어귀</b>와 <b>이끼 골짜기</b> 몬스터에게서 나와요.'),
    talkStep('고등어에게 맑은 물 묻기', '부두의 <b>고등어</b>는 하루 종일 물만 들여다봐요.<br>차를 달일 맑은 샘물이 어디 있는지 물어봐요.'),
    bossStep(FOREST_BOSSES[0], '<b>깊은 숲</b> 이끼 골짜기 끝 웅덩이', '물감을 뿌려 느리게 만드니 조심해요!'),
    { title: '숲 샘에서 물고기 낚기', go: toolGo('rod', 'spring'),
      text: '<b>깊은 숲</b> 이끼 골짜기의 <b>이끼 샘</b>에 가요.<br>낚싯대를 들고 샘가에서 <b>G</b>로 줄을 던져요. 찌가 쑥 들어가면 다시 <b>G</b>로 낚아채요.<br>반딧불 숲속의 샘에서 낚아도 돼요.',
      done: (c) => c.flags.creekFish, blocked: (c) => (c.own.includes('rod') ? '' : needSmith('rod')(c)), make: makeTool('rod') },
    talkStep('스핑에게 샘물 가져다주기', '약국의 <b>스핑</b>에게 돌아가 맑은 샘물을 전해요.'),
    { title: '약국에서 물약 만들기', go: 'pharm',
      text: '<b>약국</b> 안 <b>약제대</b> 앞에서 <b>X</b>를 누르고 아무 <b>물약</b>이나 하나 만들어요.<br><b>작은 체력 물약</b>은 과일과 꽃만 있으면 돼요.',
      done: (c) => c.flags.potion, blocked: needBuilt('pharmLv', '약국', '작업장 맞은편') },
    dgStep(1, 1, '엄마곰은 막내의 형을 불러내요. 파티로 가요!'),
  ] },
  { icon: '✨', title: '안개 너머의 물빛', intro: '숲 가장 깊은 곳을 지나 안개 늪으로 가는 길을 찾아요.', steps: [
    huntStep('공터 가는 길 뚫기', '<b>숲 늑대</b>는 <b>반딧불 숲속</b>에 살아요. 늘 둘이 함께 다니니 하나씩 떼어 놓고 싸워요.<br><b>큰 사슴벌레</b>는 아주 단단해요.'),
    bossStep(FOREST_BOSSES[1], '<b>깊은 숲</b> 가장 깊은 북서쪽 공터', '숲에서 가장 센 필드보스예요. 화나면 여러 번 이어 달려드니 옆으로 피해요!'),
    talkStep('나비에게 알려 주기', '박물관의 <b>나비</b>에게 돌아가 공터에서 본 것을 알려 줘요.'),
    talkStep('스코에게 수건 받기', '옷가게의 <b>스코</b>에게 엄마곰에게 선물할 폭신한 수건을 부탁해요.'),
    // 넘기지 못한다: 깨야 안개 늪이 열려 그다음 단계를 할 수 있다 (8장 숲과 같다)
    dgStep(1, 3, '깨면 <b>안개 늪</b>으로 가는 길이 열려요! 엄마곰의 굴에서 가장 어려운 단계이니 꼭 파티 친구와 함께 가요.'),
    talkStep('늪을 아는 고양이 찾기', '안개 늪에 가 본 고양이가 마을에 하나 있대요.<br><b>물을 하나도 안 무서워하고</b> 잠시도 <b>가만히 못 있는</b> 고양이래요.'),
    { icon: '🌫️', title: '안개 늪 들어가기', go: (c) => (swampOpen(c.dc) ? 'swampGate' : 'dgGate:1'),
      text: '마을 광장의 <b>사냥터 포탈</b>에서 <b>안개 늪</b>을 골라요.<br>진흙물에 들어가면 느려지니 <b>길과 다리</b>로 다녀요.',
      done: (c) => c.flags.swamp },
    crewStep('늪 용병에게 두건 고양이 묻기', '안개 늪을 도는 고양이 용병 <b>물결</b>이나 <b>먹구름</b>을 찾아 <b>H</b>로 말을 걸어요.<br>용병은 지도에 <b>발바닥</b>으로 보여요.'),
    huntStep('갈대 어귀 몬스터 조사하기', '안개 늪 <b>갈대 어귀</b>에 살아요. <b>소금쟁이</b>는 물 위를 쭉 미끄러져요.'),
    { icon: '🪷', title: '늪 풀 따기', go: 'reed',
      text: '안개 늪 물가의 <b>부들</b>·<b>연꽃</b>·<b>연근</b> 앞에서 맨손으로 <b>G</b>를 눌러 따요.<br>연꽃과 연근은 귀해서 상점에서 비싸게 팔려요.',
      done: (c) => c.flags.reed || hasItem(c.bag, (id) => MUSH_BY_ID[id]?.swamp) },
    dgStep(2, 0, '<b>안개 늪</b> 버들 웅덩이 북쪽에 포탈이 있어요. 왕악어가 굴러오면 옆으로 피해요!'),
  ] },
  { icon: '🌙', title: '사바가 흘린 조각', intro: '안개 늪 깊은 곳에서 지도 조각을 찾아요.', steps: [
    talkStep('랙돌에게 대신 사과하기', '꽃집의 <b>랙돌</b>에게 가서 밟힌 꽃 이야기를 전해요.'),
    { title: '꽃씨 심기', go: (c) => (c.own.includes('shovel') && ![...c.bag].some(([id, n]) => n > 0 && SEED_BY_ID[id]) ? 'flowerShop' : c.own.includes('shovel') ? null : 'workbench'),
      text: '<b>꽃집</b> 계산대에서 <b>꽃씨</b>를 하나 사요.<br>삽을 들고 <b>G</b>로 빈 땅에 구덩이를 파요. 그 옆에서 <b>I</b> 가방을 열고 꽃씨를 누르면 심어요.<br>날마다 물을 주면 꽃이 펴요.',
      done: (c) => c.flags.seeded, blocked: (c) => (c.own.includes('shovel') ? '' : needSmith('shovel')(c)) || needBuilt('seedLv', '꽃집', '남쪽 큰길')(c), make: makeTool('shovel') },
    talkStep('지도 조각을 본 고양이 찾기', '사바가 뛰어가는 걸 본 고양이가 있대요.<br><b>새침하고</b>, 제 <b>털이 제일 곱다</b>고 믿는 고양이래요.'),
    huntStep('버들 웅덩이 뒤지기', '안개 늪 <b>버들 웅덩이</b>에 살아요. <b>가물치</b>는 진흙 속에 숨었다가 튀어 오르고, <b>왜가리</b>는 긴 부리로 멀리서도 쪼아요.'),
    bossStep(SWAMP_TOAD, '<b>안개 늪</b> 버들 웅덩이의 연잎 못', '긴 혀로 낚아채요. 몸을 부풀리면 뛰어와 내려찍으니 얼른 비켜요!'),
    talkStep('사바에게 알려 주기', '과수원의 <b>사바</b>에게 돌아가 연잎 못에서 본 것을 알려 줘요.'),
    dgStep(2, 1, '<b>안개 늪</b> 버들 웅덩이 북쪽에 포탈이 있어요. 파티 친구와 함께 가요!'),
    talkStep('사바에게 다시 알려 주기', '<b>사바</b>에게 돌아가 연꽃 늪에서 본 것을 알려 줘요.'),
    huntStep('안개 수렁 뒤지기', '안개 늪 가장 깊은 <b>안개 수렁</b>에 살아요. <b>바위 거북</b>은 바위인 척하고 있어요.'),
    armorStep('swamp', '🐢', true, '재료는 늪 가장 깊은 <b>안개 수렁</b>의 바위 거북·찌릿 장어, <b>버들 웅덩이</b>의 왜가리에게서 나와요. 물·전기 내성이 올라요!'),
    dgStep(2, 2, '왕악어가 훨씬 세졌어요. 용 속성에는 전기와 얼음 공격이 잘 들어요!', 'dgAkeoHardAck'),
  ] },
  { icon: '🏆', title: '지도 끄트머리', intro: '지도를 그린 먹물이 어디서 났는지 알아봐요.', steps: [
    { title: '마을 공사에 재료 내기', go: (c) => (c.site ? `sign:${c.site}` : null),
      text: '지금 짓거나 키우는 <b>마을 건물</b> 하나를 골라 재료를 내요. 어느 건물이든 돼요!<br>서 있는 건물은 안에 들어가 <b>X</b>를 누르고 <b>건물 업그레이드</b> 탭에서 내요.',
      done: (c) => c.flags.gaveAny, blocked: (c) => (c.site ? '' : '지금은 재료를 낼 수 있는 공사가 없어요.') },
    talkStep('페르에게 금실 보여 주기', '옷가게의 <b>페르</b>는 실이라면 모르는 게 없어요.<br>어디에 쓰는 실인지 물어봐요.'),
    talkStep('먼치킨에게 두건 손님 묻기', '마을회관 집 창구의 <b>먼치킨</b>에게 두건 쓴 손님이 마을에 묵었는지 물어봐요.'),
    crewStep('부단장 은비에게 발자국 묻기', '용병단 부단장 <b>은비</b>는 들판·깊은 숲·안개 늪을 차례로 돌며 순찰해요.<br>찾아가서 <b>H</b>로 말을 걸어요. 용병 사무소에 들러 있을 때도 있어요.'),
    huntStep('먹물 길 따라가기', '<b>먹물 벼루</b>는 안개 늪 <b>버들 웅덩이</b>에, <b>테이프 거미</b>는 가장 깊은 <b>안개 수렁</b>에 살아요.<br>둘 다 서쪽 끝 잉크 웅덩이로 가는 길목이에요.'),
    bossStep(SWAMP_BOSS, '<b>안개 늪</b> 서쪽 끝 잉크 웅덩이', '늪에서 가장 센 필드보스예요. 돌진한 길에 먹물이 남으니 밟지 말아요!'),
    talkStep('코숏에게 알려 주기', '마을 게시판 옆의 <b>코숏</b>에게 돌아가 잉크 웅덩이에서 본 것을 알려 줘요.'),
    dgStep(2, 3, '왕악어의 가장 어려운 늪이에요. 해내면 안개 늪을 모두 넘어선 거예요!', DESERT_READY ? undefined : 'dgAkeoVeryAck'), // 사막이 열리면 넘기지 못한다: 깨야 사막에 들어간다 (8장 숲과 같다)
  ] },
  { title: '모래 위의 돛대', intro: '사바가 과수원에서 봤다는 배를 찾아가요.', steps: [
    talkStep('아숏에게 물통 받기', '가구 공방의 <b>아숏</b>에게 사막에 갈 채비를 물어봐요.'),
    // 앞 장의 던전을 '나중에 할래요'로 넘긴 학생은 아직 못 들어간다: 까닭을 적고 길 안내는 아직 안 깬 던전으로
    { title: '모래바람 사막 들어가기', go: (c) => { const [k] = desertNeeds(c.dc); return k === undefined ? 'desertGate' : `dgGate:${k}`; },
      text: `마을 광장의 <b>사냥터 포탈</b>에서 <b>모래바람 사막</b>을 골라요.<br><b>${dgName(1, 3)}</b>과 <b>${dgName(2, 3)}</b>을 둘 다 깬 사람만 들어갈 수 있어요.`,
      done: (c) => c.flags.desert },
    crewStep('사막 용병에게 돛대 묻기', '사막을 도는 고양이 용병 <b>노을</b>이나 <b>땡볕</b>을 찾아 <b>H</b>로 말을 걸어요.<br>용병은 지도에 <b>발바닥</b>으로 보여요.'),
    huntStep('돛대 가는 길 뚫기', '사막 <b>모래 언덕 어귀</b>에 살아요. <b>사막여우</b>가 뿌리는 모래를 조심해요.'),
    { title: '모래에 묻힌 배 찾기', go: 'sand:ship',
      text: '사막 입구에서 <b>북쪽 오솔길</b>로 가요. 빨간 깃대를 따라가면 돼요.<br>모래 위로 솟은 <b>돛대</b> 가까이 가면 찾은 거예요.',
      done: (c) => c.flags.sand_ship },
    bossStep(DESERT_BOSSES[0], '<b>묻힌 배</b> 남쪽 빈터', '등에 진 나침반의 <b>바늘이 가리키는 쪽</b>에서 때려야 껍데기에 금이 가요!'),
    talkStep('사바에게 알려 주기', '과수원의 <b>사바</b>에게 돌아가 배 이야기를 전해요.'),
    talkStep('턱시도에게 발 그림 보여 주기', '상점의 <b>턱시도</b>에게 돛에 그려진 <b>고양이 발 그림</b>을 보여 줘요.<br>두건 쓴 손님에게 받은 동전과 같은지 물어봐요.'),
    huntStep('굴 가는 길 뚫기', '어귀에서 골짜기로 넘어가는 길에 살아요. <b>선인장 연필꽂이</b>는 가시를 세 갈래로 쏴요.'),
    dgStep(3, 0, '<b>붉은 바위 골짜기</b> 남쪽 큰 바위산에 굴이 있어요. 모래가 흐르는 쪽을 잘 보고 걸어요.'),
  ] },
  { title: '아숏의 짧은 줄자', intro: '사막이 얼마나 먼지, 얼마나 걸리는지 재요.', steps: [
    talkStep('치즈에게 긴 줄자 부탁하기', '작업장의 <b>치즈</b>에게 사막을 잴 만큼 긴 줄자를 만들 수 있는지 물어봐요.'),
    talkStep('메인쿤에게 걸음 재기 배우기', '훈련소의 <b>메인쿤</b>에게 걸음으로 길이를 재는 법을 배워요.'),
    huntStep('골짜기 조용히 시키기', '사막 <b>붉은 바위 골짜기</b>에 살아요. <b>사포 가오리</b>는 모래에 숨어 있어요.'),
    { title: '유적 오아시스까지 가기', go: 'sand:ruin',
      text: '골짜기를 지나 사막 <b>북동쪽</b>의 <b>유적 오아시스</b>까지 걸어가요.<br>유적 몬스터는 Lv 47이 넘어요. 힘들면 친구와 함께 가요.',
      done: (c) => c.flags.sand_ruin },
    crewStep('사막 용병에게 걸리는 시간 묻기', '사막을 도는 고양이 용병 <b>노을</b>이나 <b>땡볕</b>에게 마을에서 샘까지 얼마나 걸리는지 물어봐요.<br>용병은 지도에 <b>발바닥</b>으로 보여요.'),
    bossStep(DESERT_BOSSES[1], '<b>붉은 바위 골짜기</b> 북쪽의 마른 강바닥', '몸이 늘어난 만큼 <b>눈금</b>을 읽고, 물어보는 숫자가 적힌 자리에 서요!'),
    talkStep('아숏에게 알려 주기', '가구 공방의 <b>아숏</b>에게 돌아가 지렁이 이야기를 전해요.'),
    huntStep('독수리와 산양 지나기', '<b>붉은 바위 골짜기</b> 안쪽에 살아요. 땅에 <b>그림자</b>가 드리우면 독수리가 내리꽂아요.'),
    dgStep(3, 3, '굴에서 가장 어려운 단계예요. 개미귀신은 땅 속성이라 전기 공격이 잘 안 들어요.', 'dgPitVeryAck'),
  ] },
  { title: '지도 뒷면', intro: '피라미드의 왕이 지도 주인인지 물어봐요.', steps: [
    talkStep('페르에게 남은 금실 받기', '옷가게의 <b>페르</b>에게 두건을 쓴 손님 이야기를 전해요.'),
    talkStep('나비에게 수수께끼 배우기', '박물관의 <b>나비</b>는 알쏭달쏭한 말을 제일 잘해요.<br>수수께끼 푸는 법을 물어봐요.'),
    talkStep('랙돌에게 책갈피 받기', '꽃집의 <b>랙돌</b>에게 왕에게 가져갈 선물이 있는지 물어봐요.'),
    // 길에서 멀리 떨어진 열여덟 곳(shared/desert.js finds) 가운데 하나. 지도에 안 나오니 가리키지 않고, 못 찾으면 넘길 수 있다
    { title: '지도에 없는 것 찾기', go: null,
      text: '사막에는 지도에 안 나오는 것이 숨어 있어요. <b>마른 우물</b>, <b>보물 상자</b>, <b>커다란 알 둥지</b> 같은 거예요.<br>길에서 멀리 벗어나 하나만 찾아요.',
      done: (c) => c.flags.sand_find, ack: 'sandFindAck', ackText: '나중에 할래요' },
    huntStep('유적 길 뚫기', '사막 <b>잠든 유적</b>에 살아요. <b>코브라</b>가 모으는 빛점을 밟지 말아요.'),
    bossStep(DESERT_BOSSES[2], '사막 <b>동쪽 끝</b> 석상 광장', '수수께끼를 내면 답이 적힌 발판에 올라서요. 틀려도 쓰러지지는 않아요!'),
    talkStep('나비에게 알려 주기', '박물관의 <b>나비</b>에게 돌아가 스핑크스 이야기를 전해요.'),
    crewStep('용병단에게 피라미드 묻기', '유적을 순찰하는 용병 <b>땡볕</b>이나 부단장 <b>은비</b>를 찾아 <b>H</b>로 말을 걸어요.<br>피라미드에 어떻게 들어가는지 물어봐요.'),
    huntStep('피라미드 앞 뚫기', '<b>잠든 유적</b> 안쪽에 살아요. <b>석상 자칼</b>은 석상인 척하다 둘이 함께 깨어나요.'),
    dgStep(4, 1, '<b>잠든 유적</b> 남쪽의 가장 큰 피라미드예요. 해가 뜨면 <b>기둥 그림자</b>에 숨어요!'),
    talkStep('코숏에게 알려 주기', '마을 게시판 옆의 <b>코숏</b>에게 돌아가 왕을 만난 이야기를 전해요.'),
    dgStep(4, 3, '사막에서 가장 어려운 던전이에요. 파라오가 거울을 도로 돌려놓으니 끝까지 살펴요!', 'dgParaoVeryAck'),
  ] },
  // 17~19장: 눈꽃 설산 (설산이 닫혀 있으면 아래 MAIN 이 잘라 낸다)
  { title: '눈 위의 첫 줄', intro: '빈칸뿐인 지도 뒷면에 첫 줄을 그으러 북쪽 산으로 가요.', steps: [
    talkStep('스코에게 목도리 받기', '옷가게의 <b>스코</b>에게 눈 쌓인 산에 갈 채비를 물어봐요.'),
    // 앞 장의 던전을 '나중에 할래요'로 넘긴 학생은 아직 못 들어간다: 까닭을 적고 길 안내는 아직 안 깬 던전으로 (사막과 같다)
    { title: '눈꽃 설산 들어가기', go: (c) => { const [k] = mountNeeds(c.dc); return k === undefined ? 'mountGate' : `dgGate:${k}`; },
      text: `마을 광장의 <b>사냥터 포탈</b>에서 <b>눈꽃 설산</b>을 골라요.<br><b>${dgName(3, 3)}</b>과 <b>${dgName(4, 3)}</b>을 둘 다 깬 사람만 들어갈 수 있어요.`,
      done: (c) => c.flags.mount },
    crewStep('설산 용병에게 길 묻기', '설산을 도는 고양이 용병 <b>눈송이</b>나 <b>고드름</b>을 찾아 <b>H</b>로 말을 걸어요.<br>용병은 지도에 <b>발바닥</b>으로 보여요.'),
    huntStep('눈밭 길 뚫기', '설산 <b>자작나무 눈밭</b> 어귀에 살아요. <b>깊은 눈</b>에 빠지면 걸음이 느려지니 길로 다녀요.'),
    { title: '얼어붙은 물레방아 찾기', go: 'snow:mill',
      text: '설산 입구에서 <b>동쪽</b>으로 가요. 눈밭 끝에 바퀴가 꽁꽁 언 <b>물레방아</b>가 있어요.<br>가까이 가면 찾은 거예요.',
      done: (c) => c.flags.snow_mill },
    bossStep(MOUNT_BOSSES[0], '<b>자작나무 눈밭</b> 서쪽 끝 빈터', '큰사슴이 울린 <b>건반</b>을 잘 보고, 같은 차례로 밟아요!'),
    talkStep('노르에게 알려 주기', '마을회관의 <b>노르</b>에게 돌아가 눈밭에서 본 것을 알려 줘요.'),
    talkStep('브숏에게 코코아 받기', '카페의 <b>브숏</b>에게 추운 데서 마실 따뜻한 것을 부탁해요.'),
    huntStep('절벽 가는 길 뚫기', '<b>자작나무 눈밭</b> 안쪽에 살아요. <b>온도계 담비</b>가 뿜는 찬 김을 조심해요.'),
    dgStep(5, 0, '<b>거울 얼음 호수</b> 서쪽 <b>온천</b> 쉼터 뒤에 굴이 있어요. 미끄러운 얼음방은 화로를 켜서 녹여요.'),
  ] },
  { title: '김 서린 호수', intro: '얼음 호수 밑에서 반짝이는 것이 무엇인지 알아봐요.', steps: [
    talkStep('고등어에게 얼음낚시 배우기', '선착장의 <b>고등어</b>에게 얼음에 구멍을 내고 낚는 법을 물어봐요.'),
    { title: '얼음 구멍에서 낚시하기', go: 'snow:hut',
      text: '<b>거울 얼음 호수</b> 동쪽 <b>얼음낚시 천막</b> 곁에 얼음 구멍이 있어요.<br>구멍 앞에서 <b>낚싯대</b>로 물고기를 한 마리 낚아요.',
      done: (c) => dexHas(c, ICE_FISH_IDS) },
    huntStep('호수 길 뚫기', '<b>거울 얼음 호수</b>에 살아요. 얼음판에서는 멈추려 해도 <b>밀리니</b> 미리 방향을 잡아요.'),
    crewStep('용병단에게 얼음 위 걷는 법 묻기', '설산 용병 <b>눈송이</b>나 부단장 <b>은비</b>를 찾아 <b>H</b>로 말을 걸어요.<br>얼음 위에서 안 미끄러지는 법을 물어봐요.'),
    bossStep(MOUNT_BOSSES[1], '<b>거울 얼음 호수</b> 한가운데', '얼음 밑 <b>그림자</b>를 <b>금 간 얼음판</b> 위로 데려와요!'),
    talkStep('스핑에게 겨울딸기 가져다주기', '약방의 <b>스핑</b>은 추워서 설산에 못 와요.<br>눈밭 덤불에서 <b>겨울딸기</b>를 따서 가져다줘요.', 'mush:winter_berry'),
    huntStep('봉우리 가는 길 뚫기', '<b>거울 얼음 호수</b> 안쪽에 살아요. <b>알코올램프 원숭이</b>의 불꽃은 옆으로 피해요.'),
    { title: '얼음에 갇힌 큰 뼈 찾기', go: 'snow:bones',
      text: '호수에서 비탈길로 <b>눈보라 봉우리</b>에 올라 <b>서쪽</b>으로 가요.<br>봉우리 몬스터는 Lv 57이 넘어요. 힘들면 친구와 함께 가요.',
      done: (c) => c.flags.snow_bones },
    talkStep('나비에게 알려 주기', '박물관의 <b>나비</b>에게 돌아가 얼음 속 큰 뼈 이야기를 전해요.'),
    dgStep(5, 3, '굴에서 가장 어려운 단계예요. 온도계 바늘을 <b>초록 칸</b>에 맞춰 두면 온천지기가 무너져요.', 'dgOncheonVeryAck'),
  ] },
  { title: '줄 끊어진 연', intro: '산을 다 지나가는 연줄의 끝을 찾아 꼭대기로 가요.', steps: [
    talkStep('치즈에게 얼레 부탁하기', '작업장의 <b>치즈</b>에게 연줄을 감는 <b>얼레</b>를 만들 수 있는지 물어봐요.'),
    talkStep('턱시도에게 연 묻기', '상점의 <b>턱시도</b>에게 산에서 나온 연줄을 보여 줘요.<br>마을에서 연을 판 적이 있는지 물어봐요.'),
    huntStep('봉우리 길 뚫기', '<b>눈보라 봉우리</b>에 살아요. <b>형광펜 눈표범</b>은 눈 속에 숨었다가 덮쳐요.'),
    crewStep('용병단에게 얼음 문 묻기', '봉우리를 순찰하는 용병 <b>고드름</b>이나 부단장 <b>은비</b>를 찾아 <b>H</b>로 말을 걸어요.<br>얼음 문이 어디 있는지 물어봐요.'),
    { title: '얼음 문 찾기', go: 'snow:gate',
      text: '<b>눈보라 봉우리</b> 동쪽 끝으로 가요. 절벽에 <b>얼음으로 된 문</b>이 있어요.<br>문 앞에 서면 찾은 거예요.',
      done: (c) => c.flags.snow_gate },
    bossStep(MOUNT_BOSSES[2], '<b>눈보라 봉우리</b> 꼭대기 눈밭', '눈 결정의 빈 가지에 <b>마주 보는 가지와 같은 모양</b>을 놓아요!'),
    talkStep('먼치킨에게 알려 주기', '마을회관 집 창구의 <b>먼치킨</b>에게 돌아가 꼭대기에서 본 것을 알려 줘요.'),
    huntStep('둥지 가는 길 뚫기', '<b>눈보라 봉우리</b> 가장 높은 곳에 살아요. <b>눈덩이 설인</b>이 굴리는 눈덩이는 옆으로 피해요.'),
    dgStep(6, 1, '<b>얼음 문</b> 앞 포탈로 들어가요. 바람이 불면 <b>얼음 기둥 뒤</b>에 숨어요!'),
    talkStep('코숏에게 알려 주기', '마을 게시판 옆의 <b>코숏</b>에게 돌아가 연 꼬리에 적힌 글을 보여 줘요.'),
    dgStep(6, 3, '설산에서 가장 어려운 던전이에요. <b>바람이 불어오는 쪽</b> 얼레에 서서 줄을 감아요!', 'dgNestVeryAck'),
  ] },
];
export const MAIN = MAIN_CHAPTERS.slice(0, MAIN_QUEST.length);
export const MAIN_FLAT = MAIN.flatMap((ch, k) => ch.steps.map((st, i) => { const crew = MAIN_QUEST[k].crew?.[i] ?? null; return { ...st, ...(crew ? { go: `crew:${crew.join(',')}`, done: (c) => !!c.flags[crewFlag(crew)] } : {}), ch: k, i, tale: QUEST_TALKS[k].steps[i], talk: MAIN_QUEST[k].talk?.[i] ?? null, hunt: MAIN_QUEST[k].hunt?.[i] ?? null, crew }; })); // tale: 카드 맨 위 이야기 한 줄 (없으면 '') · talk: 말을 걸 고양이 · hunt: 잡을 몬스터
if (MAIN.length !== MAIN_QUEST.length || MAIN_FLAT.length !== MAIN_STEPS.length || MAIN.some((ch, k) => ch.steps.length !== MAIN_QUEST[k].xp.length)) console.warn('메인 퀘스트 장·단계 수가 shared/world.js 의 MAIN_QUEST 와 달라요');
// 지금 단계가 왜 잠겼나: '' 열림 · 'lv' 레벨이 모자람 · 'job' 1차 전직이 먼저 · 'j2' 2차 전직이 먼저 · 'end' 다 마침
export function mainLock(step, c) {
  const s = MAIN_STEPS[step];
  if (!s) return 'end';
  if (c.lv < s.lv) return 'lv';
  if (s.need === 'job' && !c.job) return 'job';
  if (s.need === 'j2' && !c.j2) return 'j2';
  return '';
}
export function mainAdvance(step, c) {
  while (step < Math.min(MAIN_FLAT.length, mainLimit(c.mt)) && mainOpen(MAIN_STEPS[step], c.lv, c.job, c.j2) && (MAIN_FLAT[step].done(c) || (MAIN_FLAT[step].ack && c.flags[ackFlag(MAIN_FLAT[step])]) || (MAIN_FLAT[step].blocked?.(c) && c.flags[`blk_${step}`]))) step++;
  return step;
}
// 지금 고양이와 할 이야기 { ch, say, who 고양이 번호, name, mark 머리 위 표시 } (shared/world.js mainTalk · 튜토리얼을 마치기 전에는 없음)
// 말을 걸어야 넘어가는 단계면 say 가 'talk' 이고 who 는 말을 걸 고양이: hide 아직 누구인지 모른다(찾는 중) · ready 가져다줄 것을 다 들고 있다 · giver 부탁한 고양이 번호
export function mainTalkOf(tutStep, mq, c) {
  const t = tutStep < TUT.length ? { ch: 0, say: '' } : mainTalk(mq, c.mt, c.lv, c.job, c.j2);
  const giver = CATS.findIndex((k) => k.coat === MAIN_QUEST[t.ch]?.cat);
  const meet = t.say === 'do' ? mainMeet(mq, c.mt) : null;
  if (!meet) return { ...t, who: giver, name: CATS[giver]?.name ?? '', mark: t.say };
  const who = CATS.findIndex((k) => k.coat === meet.cat), ready = holdsAll(meet.give, c.bag);
  return { ch: t.ch, say: 'talk', who, name: CATS[who].name, giver, ready, hide: !!meet.find && !c.flags[`hint_${mq}`], mark: !ready ? 'do' : meet.give || meet.tell ? 'done' : 'take' };
}
// 가져다줄 것: [이름, 가진 수, 필요한 수] 들
export const giveRows = (give, bag) => Object.entries(give ?? {}).map(([id, n]) => [itemName(id), Math.min(bag.get(id) ?? 0, n), n]);
// 잡을 몬스터: [이름, 잡은 수, 필요한 수] 들 (mk: 서버가 센 수 글 Player.mk)
export const huntRows = (hunt, mk) => Object.entries(huntGot(mk, hunt)).map(([k, h]) => [MONSTERS[k].name, h, hunt[k]]);
// 단계 안내 글: 사냥 단계는 잡은 수 · 말을 거는 단계는 가진 수 · 찾는 법을 덧붙인다
function stepText(mq, c) {
  const st = MAIN_FLAT[mq], { talk } = st;
  if (st.hunt) return `${st.text}<br>${huntRows(st.hunt, c.mk).map(([nm, h, n]) => `${nm} <b>${h} / ${n}</b>`).join(' · ')}`;
  if (!talk) return st.text;
  const name = `<b>${CATS.find((k) => k.coat === talk.cat).name}</b>`;
  if (talk.find) return `${st.text}<br>${c.flags[`hint_${mq}`] ? `힌트: 그 고양이 이름은 ${name}!` : '마을 고양이들에게 <b>H</b>로 말을 걸어 물어봐요.'}`;
  if (talk.give) return `${st.text}<br>${giveRows(talk.give, c.bag).map(([nm, h, n]) => `${nm} <b>${h} / ${n}</b>`).join(' · ')}${holdsAll(talk.give, c.bag) ? `<br>다 모았어요! ${name}에게 가서 <b>H</b>로 말을 걸어요.` : ''}`;
  return `${st.text}<br>머리 위에 <b>${talk.tell ? '?' : '!'}</b> 표시가 있어요. 가까이 가서 <b>H</b>를 눌러요.`;
}
// 12·13장은 안개 늪에서 한다. 늪이 숲과 함께 열리던 때(판 13) 왕악어를 넘기고 온 학생은 늪이 닫혀 있으므로 여는 법을 카드에 함께 보여 준다 (넘기지는 못한다)
const swampShut = (st, c) => (st.ch === 11 || st.ch === 12) && !swampOpen(c.dc) && (!!st.hunt || /^(boss:|dgGate:2)/.test(st.go)) ? '안개 늪이 아직 닫혀 있어요. 깊은 숲에서 <b>엄마곰의 굴 매우 어려움</b>을 깨면 열려요.' : '';
// 하는 중에 '어떻게 하더라?' 하고 물으면: 지금 단계 안내 글을 한 줄씩 (꾸밈 태그와 줄 앞 번호는 빼고)
export function mainHint(mq, c) {
  const st = MAIN_FLAT[mq];
  const blk = st.done(c) ? '' : swampShut(st, c) || (st.blocked?.(c) ?? '');
  return [`지금 할 일은 「${st.title}」이다냥`, ...`${blk || stepText(mq, c)}`.split('<br>').map((t) => t.replace(/<[^>]+>/g, '').replace(/^\s*[①-⑳]/, '').trim()).filter(Boolean)];
}
// 메인 퀘스트 길 안내: 열린 단계면 그 단계의 곳 · 레벨이 모자라면 사냥터 · 1차 전직이 먼저면 작업대 · 2차 전직은 퀘스트 창에서 (가리키지 않음) · 전직 퀘스트를 아직 안 받았거나 직업을 안 골랐으면(c.toTrain) 훈련소
export function mainGo(step, c) {
  const lock = mainLock(step, c);
  if (lock === 'lv') return 'hunt';
  if (lock && c.toTrain) return 'training';
  if (lock === 'job') return 'workbench';
  if (lock) return null;
  const { go: g, hunt } = MAIN_FLAT[step];
  if (swampShut(MAIN_FLAT[step], c)) return 'dgGate:1';
  if (hunt) { const got = huntGot(c.mk, hunt), k = Object.keys(hunt).find((x) => got[x] < hunt[x]); return k ? `mob:${k}` : null; }
  return typeof g === 'function' ? g(c) : g ?? null;
}
// 잠긴 메인 퀘스트 카드에 쓸 글 (제목, 본문)
function mainLockText(step, c) {
  const s = MAIN_STEPS[step];
  const ch = MAIN[s.ch];
  const name = `${s.ch + 1}장 「${ch.title}」`;
  const un = eun(ch.title).at(-1); // 장 이름에 맞는 은·는
  const lock = mainLock(step, c);
  if (lock !== 'lv' && c.toTrain) return [`Lv ${lock === 'job' ? JOB_LEVEL : JOB2_LEVEL} ${lock === 'job' ? '' : '2차 '}전직을 먼저!`, `메인 퀘스트 <b>${name}</b>${un} <b>${lock === 'job' ? '' : '2차 '}전직</b>을 마쳐야 열려요.<br><b>훈련소</b> 접수대에서 <b>${lock === 'job' ? '' : '2차 '}전직 퀘스트</b>를 받고 <b>직업</b>을 골라요.`];
  if (lock === 'job' && c.training) return [`Lv ${JOB_LEVEL} 전직을 먼저!`, `메인 퀘스트 <b>${name}</b>${un} <b>전직</b>을 마쳐야 열려요.<br><b>작업대</b>에서 <b>고른 직업의 나무 무기</b>를 만들면 그 직업이 돼요.<br>다른 직업을 고르고 싶으면 <b>훈련소</b>에서 다시 골라요.`];
  if (lock === 'job') return [`Lv ${JOB_LEVEL} 전직을 먼저!`, `메인 퀘스트 <b>${name}</b>${un} <b>전직</b>을 마쳐야 열려요.<br>먼저 <b>J</b> 퀘스트 창 <b>서브 퀘스트</b> 탭의 <b>전직 퀘스트</b>에서 <b>직업</b>을 골라요. 그러면 작업대에 그 직업의 나무 무기(<b>한손검·활·지팡이·단검·십자가</b>)가 나와요. 만들면 그 직업이 돼요.<br>만들기 전에는 다시 고를 수 있어요.`]; // 직업을 고르기 전에는 작업대에 직업 무기가 안 보인다 (예전 글은 작업대부터 가라고 해서 헤맸다)
  if (lock === 'j2') return [`Lv ${JOB2_LEVEL} 2차 전직을 먼저!`, `메인 퀘스트 <b>${name}</b>${un} <b>2차 전직</b>을 마쳐야 열려요.<br><b>J</b> 퀘스트 창 <b>서브 퀘스트</b> 탭의 <b>2차 전직 퀘스트</b>에서 ${c.training ? '' : '갈 길을 골라 '}단계를 하나씩 마쳐요.`];
  return [`${name}${un} Lv ${s.lv}에 열려요`, `<b>서브 퀘스트</b>를 하며 <b>Lv ${s.lv}</b>까지 올라가요.<br>오른쪽 <b>일일 퀘스트</b>, ${s.ch >= TALES[0].ch ? '고양이의 부탁, ' : ''}용병단 의뢰, 집 꾸미기, 스킬 퀘스트가 있어요. <b>J</b> 퀘스트 창 <b>서브 퀘스트</b> 탭에서 지금 할 수 있는 것을 봐요.<br>`
    + `${s.need === 'job' ? `이 장은 <b>Lv ${JOB_LEVEL} 전직</b>도 마쳐야 열려요.<br>` : s.need === 'j2' ? `이 장은 <b>Lv ${JOB2_LEVEL} 2차 전직</b>도 마쳐야 열려요.<br>` : ''}`
    + `사냥은 ${huntAt(c.lv, forestOpen(c.dc), swampOpen(c.dc), desertOpen(c.dc))}에서 해요.`];
}
// 지금 보여 줄 카드 내용 (튜토리얼이 끝났으면 메인 퀘스트) · 같은 key 면 다시 그리지 않는다
function cardOf(tutStep, mq, c) {
  if (tutStep < TUT.length) {
    const t = TUT[tutStep];
    return { key: `t${tutStep}`, rank: tutStep, ack: t.ack && (t.ackIf?.(c) ?? true) ? t : null, // ackIf: 넘김 단추를 보여 줄 때 (창고 단계: 창고가 아직 없을 때만)
      top: `<div class="tut-dots">${TUT.map((_, i) => `<i class="${i < tutStep ? 'done' : i === tutStep ? 'now' : ''}"></i>`).join('')}</div>`
        + `<div class="tut-label">튜토리얼 <span>${tutStep + 1} / ${TUT.length}</span><em>끝내면 경험치 +${TUT_REWARDS[tutStep][0]}</em></div>`,
      head: t.title, n: `${tutStep + 1} / ${TUT.length}`, text: t.text };
  }
  const T = mainTalkOf(tutStep, mq, c);
  if (!T.say && mq >= MAIN_FLAT.length) return null;
  const dotsOf = (at) => `<div class="tut-dots">${MAIN.map((_, k) => `<i class="${k < at ? 'done' : k === at ? 'now' : ''}"></i>`).join('')}<i class="more"></i></div>`; // more: 늪 다음 지역과 함께 장이 더 이어진다는 점선
  if (T.say === 'take' || T.say === 'done') { // 고양이에게 받거나 알릴 차례
    const take = T.say === 'take';
    return { key: `m${mq}${T.say}`, rank: 100 + mq * 4 + (take ? 2 : 0), ack: null,
      top: `${dotsOf(T.ch)}<div class="tut-label">메인 퀘스트 ${T.ch + 1}장 · ${MAIN[T.ch].title}<em>${take ? '새 부탁' : `알리면 경험치 +${mainEndXp(T.ch)}`}</em></div>`,
      head: take ? `${T.name}의 부탁 듣기` : `${T.name}에게 알려 주기`,
      text: take ? `고양이 ${iga(`<b>${T.name}</b>`)} 부탁할 일이 있대요. 머리 위에 <b>!</b> 표시가 있어요.<br>가까이 가서 <b>H</b>를 눌러 이야기해요.`
        : `부탁을 모두 해냈어요! <b>${T.name}</b>에게 돌아가 <b>H</b>를 눌러 알려 줘요.` };
  }
  const s = MAIN_STEPS[mq];
  const ch = MAIN[s.ch];
  const lock = mainLock(mq, c);
  const dots = dotsOf(s.ch);
  if (lock) {
    const [head, text] = mainLockText(mq, c);
    return { key: `m${mq}${lock}${c.toTrain ? 't' : ''}${c.training ? 'h' : ''}`, rank: 101 + mq * 4, ack: null, noGuide: lock === 'j2' && !c.toTrain, // 2차 전직은 퀘스트 창에서 하니 가리킬 곳이 없다
      top: `${dots}<div class="tut-label">메인 퀘스트 <span>${s.ch + 1}장</span><em>다음 장 준비 중</em></div>`, head, text };
  }
  const st = MAIN_FLAT[mq];
  const blk = st.done(c) ? '' : st.blocked?.(c) ?? ''; // 건물이 덜 지어져 지금은 못 하는 까닭: 카드에 보여 주고 '나중에 할래요'로 넘길 수 있다
  const shut = st.done(c) ? '' : swampShut(st, c);
  const text = stepText(mq, c);
  return { key: `m${mq}${blk ? 'b' : ''}${shut ? 's' : ''}${st.talk ? text.length + giveRows(st.talk.give, c.bag).map((r) => r[1]).join() : st.hunt ? c.mk : ''}`, rank: 103 + mq * 4, noGuide: T.hide, // 찾는 중에는 길 안내가 없다: '힌트 보기'를 누르면 이름과 함께 켤 수 있다
    ack: T.hide ? { ack: `hint_${mq}`, ackText: '힌트 보기' } : st.ack ? st : blk ? { ack: `blk_${mq}`, ackText: '나중에 할래요' } : null,
    top: `${dots}<div class="tut-label">메인 퀘스트 ${s.ch + 1}장 · ${ch.title} <span>${st.i + 1} / ${ch.steps.length}</span><em>${st.i + 1 === ch.steps.length && T.ch === s.ch ? '알리면' : '끝내면'} 경험치 +${s.xp}</em></div>`,
    head: st.title, n: `${st.i + 1} / ${ch.steps.length}`, text: (st.tale ? `<span class="tut-tale">${st.tale}</span>` : '') + text + (blk || shut ? `<span class="tut-blk">${blk || shut}</span>` : '') };
}
// 화면 위 가운데 '지금 할 일' 카드: 튜토리얼 → 다 마치면 메인 퀘스트 (잠긴 장이면 무엇을 하며 기다릴지)
// 평소에는 한 줄(할 일 · 몇 번째)로 접혀 있고 누르면 펼쳐진다. 다음 단계로 넘어가면 잠깐(TUT_OPEN) 펼쳐 보여 주고, 읽고 '알았어요'를 눌러야 하는 카드는 펼친 채로 둔다
const TUT_OPEN = 12000;
// guide(): 길 안내가 이 카드(튜토리얼·메인 퀘스트)를 가리키고 있나 · onGuide(): 길 안내 켜기/끄기 단추를 눌렀다
export function createTutorial(el, { onSkip, onAck, guide = () => false, onGuide = () => {} }) {
  let shown = ''; // 지금 보이는 카드 key ('' = 숨김)
  let shownRank = -1; // 지금 카드의 차례 (커지면 다음으로 넘어간 것)
  const guideText = () => (guide() ? '길 안내 끄기' : '길 안내 켜기');
  // offsetTop·offsetHeight 는 톡 튀는 동안의 크기 변화(transform)와 상관없이 제 크기 그대로다
  const fit = () => document.documentElement.style.setProperty('--tut-h', !shown ? '0px' : `${el.offsetTop + el.offsetHeight - 70 + 8}px`);
  addEventListener('resize', fit); // 화면 폭이 바뀌면 카드 높이도 바뀐다
  let foldT = 0;
  const open = (on, ms = 0) => {
    clearTimeout(foldT);
    el.classList.toggle('fold', !on);
    if (on && ms) foldT = setTimeout(() => (el.matches(':hover') ? open(true, 2000) : open(false)), ms); // 읽는 중(마우스를 올려 둠)이면 조금 더
    fit();
  };
  let must = false; // '알았어요'를 눌러야 하는 카드 (저절로 접지 않는다)
  return {
    // 펼친 카드와 겹치는 창이 열리면 카드를 한 줄로 접는다 (r: 그 창의 자리)
    fold(r) {
      if (!shown || must || el.classList.contains('fold')) return;
      const c = el.getBoundingClientRect();
      if (r.width && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top) open(false);
    },
    // step: 튜토리얼에서 다 한 단계 수 · mq: 메인 퀘스트에서 다 한 단계 수 · c: 내 상태 · skipped: 숨김 → 카드를 보여 주거나 숨긴다
    show(step, mq, c, skipped) {
      const card = skipped ? null : cardOf(step, mq, c);
      const key = card?.key ?? '';
      if (key === shown) return;
      const prevRank = shownRank;
      shown = key;
      shownRank = card?.rank ?? -1;
      el.classList.toggle('hidden', !card);
      const root = document.documentElement.style;
      if (!card) { root.setProperty('--tut-h', '0px'); return; }
      // 아래 단추 줄: 길 안내 · (알았어요 | 나중에 할래요 ›) (펼친 카드의 오른쪽 위 − 는 접기, 접힌 한 줄의 × 는 숨기기). '나중에'는 미루는 것이라 눈에 덜 띄는 색
      el.innerHTML = `<button type="button" class="win-x tut-skip" aria-label="안내 숨기기" title="안내 숨기기">${ICO.x}</button><button type="button" class="tut-line" title="눌러서 펼치기"><b>${card.head}</b>${card.n ? `<span>${card.n}</span>` : ''}${ICO.down}</button><button type="button" class="win-x tut-fold" aria-label="안내 접기" title="안내 접기">${ICO.minus}</button>${card.top}<h4>${card.head}</h4><p>${brHtml(card.text, 26)}</p><div class="tut-btns">`
        + (card.noGuide ? '' : `<button type="button" class="tut-guide${guide() ? ' on' : ''}">${guideText()}</button>`)
        + (card.ack ? `<button type="button" class="tut-ack${card.ack.ackText ? ' later' : ''}">${card.ack.ackText ? `${card.ack.ackText} ›` : '알았어요'}</button>` : '')
        + '</div>';
      el.querySelector('.tut-skip').onclick = onSkip;
      el.querySelector('.tut-line').onclick = () => open(true);
      el.querySelector('.tut-fold').onclick = () => open(false);
      if (!card.noGuide) el.querySelector('.tut-guide').onclick = onGuide;
      if (card.ack) el.querySelector('.tut-ack').onclick = () => { const was = shownRank; onAck(ackFlag(card.ack)); if (shown && shownRank === was) open(true, TUT_OPEN); }; // 같은 단계에 남는 단추(힌트 보기)면 바뀐 글을 읽게 펴 둔다
      const next = prevRank >= 0 && card.rank > prevRank;
      must = !!card.ack && !card.ack.ackText;
      if (must) open(true);
      else if (next) open(true, TUT_OPEN);
      else if (prevRank < 0) open(false); // 들어왔을 때
      if (next) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } // 다음 단계로 넘어가면 톡 튀어나온다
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
