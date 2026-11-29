// 상점 (화면): 상점 터에 선 상인, 상인 앞에서 F로 여는 팔기·사기 창, 처음 들어온 학생을 이끄는 튜토리얼 안내
// 값과 상품은 shared/shop.js, 실제 사고팔기는 서버(server/shop.js)가 정한다
import { Character } from './character.js';
import { MERCHANT, MONEY, SHOP_REACH, GOODS, sellPrice, itemName, tutorialStep } from '../../shared/shop.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmtC = (n) => `${Number(n || 0).toLocaleString('ko-KR')} ${MONEY}`;

// ── 상인: 앞치마를 두른 마을 사람. 가까이 오면 그 학생 쪽을 돌아보고 인사한다 ──
export function createMerchant(scene) {
  const char = new Character(MERCHANT.name, 5, { base: 'boy', hair: 'short', hairColor: '#6b4a32', top: '#e8a23a', crown: false, backpack: false });
  char.setPose(MERCHANT.x, MERCHANT.z, MERCHANT.rot);
  char.root.rotation.y = MERCHANT.rot;
  scene.add(char.root);
  let greeted = false;
  let talkT = 0;
  return {
    char,
    near: (x, z) => Math.hypot(x - MERCHANT.x, z - MERCHANT.z) <= SHOP_REACH,
    // 장면마다: 가까이 온 학생을 바라보고(멀어지면 다시 큰길 쪽), 튜토리얼 중이면 가끔 말을 건다
    update(dt, me, hint) {
      if (!char.root.parent) return;
      const d = me ? Math.hypot(me.x - MERCHANT.x, me.z - MERCHANT.z) : 99;
      char.targetRot = d < 6 ? Math.atan2(me.x - MERCHANT.x, me.z - MERCHANT.z) : MERCHANT.rot;
      talkT -= dt;
      if (d < 5 && !greeted) { greeted = true; char.say(hint || '어서 오세요! F를 누르면 사고팔 수 있어요', 4); talkT = 9; }
      else if (d >= 7) greeted = false;
      else if (hint && d < 5 && talkT <= 0) { char.say(hint, 4); talkT = 9; }
      char.update(dt);
    },
  };
}

// ── 상점 창: 팔기(가방 물건) · 사기(도구·꽃씨) ──
export function renderShopPanel(el, { tab, bag, money, own, send, setTab }) {
  let h = `<h3>🛒 ${esc(MERCHANT.name)}의 가게 <small>가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  h += `<div class="shop-tabs"><button type="button" data-tab="sell" class="${tab === 'sell' ? 'on' : ''}">팔기</button><button type="button" data-tab="buy" class="${tab === 'buy' ? 'on' : ''}">사기</button></div>`;
  if (tab === 'sell') {
    const items = [...bag].filter(([id, n]) => n > 0 && sellPrice(id) > 0).sort((a, b) => sellPrice(b[0]) - sellPrice(a[0]));
    if (!items.length) h += '<p class="inv-help">팔 물건이 없어요. 과일나무를 F로 흔들어 과일을 줍거나, 꽃 가까이에서 G로 꽃을 꺾어 와요.</p>';
    else {
      const all = items.reduce((a, [id, n]) => a + sellPrice(id) * n, 0);
      for (const [id, n] of items) {
        const p = sellPrice(id);
        h += `<div class="shop-row"><div class="nm">${esc(itemName(id))} <small>×${n}</small><span class="pr">${fmtC(p)}</span></div>`
          + `<div class="btns"><button type="button" data-sell="${esc(id)}" data-n="1">1개</button>`
          + (n > 1 ? `<button type="button" data-sell="${esc(id)}" data-n="${n}">전부 (${fmtC(p * n)})</button>` : '') + '</div></div>';
      }
      h += `<button type="button" class="shop-all" data-sellall="1">모두 팔기 · ${fmtC(all)}</button>`;
    }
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
    h += '<p class="inv-help">도구는 많이 쓰면 부서져요. 부서지면 여기서 다시 살 수 있어요.</p>';
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
  for (const b of el.querySelectorAll('button[data-sell]')) b.onclick = () => send('sell', [b.dataset.sell, Number(b.dataset.n)]);
  for (const b of el.querySelectorAll('button[data-buy]')) b.onclick = () => send('buy', [b.dataset.buy, Number(b.dataset.n)]);
  const allBtn = el.querySelector('button[data-sellall]');
  if (allBtn) allBtn.onclick = () => {
    // 한 번에 하나씩 보내면 서버가 너무 빠르다고 무시하므로 조금씩 띄워 보낸다
    const items = [...bag].filter(([id, n]) => n > 0 && sellPrice(id) > 0);
    items.forEach(([id, n], i) => setTimeout(() => send('sell', [id, n]), i * 230));
  };
}

// ── 튜토리얼 안내: 화면 위쪽 가운데의 작은 카드 ──
const TUT = [
  { icon: '🌳', title: '1. 맨손으로 모아 보기', text: '처음에는 아무 장비도 없어요. 과일나무에 바짝 붙어 <b>F</b>로 흔들어 떨어진 과일을 <b>F</b>로 줍거나, 꽃 가까이에서 <b>G</b>로 꽃을 꺾어 보세요.' },
  { icon: '🛒', title: '2. 상인에게 팔기', text: `광장에서 <b>서쪽(왼쪽) 큰길</b>로 가면 상점 터에 <b>${MERCHANT.name}</b>이 있어요. 가까이 가서 <b>F</b>를 누르고 '팔기'에서 모은 것을 팔아 ${MONEY}를 벌어요.` },
  { icon: '🪓', title: '3. 도구 사기', text: `번 ${MONEY}로 '사기'에서 <b>나무 도끼</b>(100 ${MONEY})나 잠자리채·낚싯대·나무 삽을 사요. 모자라면 더 모아서 팔아요.` },
  { icon: '✨', title: '4. 도구 써 보기', text: '<b>R</b>로 산 도구를 들고 <b>G</b>로 써 보세요. 도끼로 나무를 찍으면 목재가 떨어져요. 목재도 상인에게 팔 수 있어요!' },
];
export function createTutorial(el, { onSkip }) {
  let shown = -1;
  return {
    // state: { bag, money, own, used, skipped } → 단계에 맞게 카드를 보여 주거나 숨긴다. 돌려주는 값: 지금 단계 (4 = 끝)
    update(state) {
      const step = tutorialStep(state);
      const show = !state.skipped && step < TUT.length ? step : -1;
      if (show === shown) return step;
      const prev = shown;
      shown = show;
      el.classList.toggle('hidden', show < 0);
      if (show < 0) return step;
      const t = TUT[show];
      el.innerHTML = `<div class="tut-dots">${TUT.map((_, i) => `<i class="${i < show ? 'done' : i === show ? 'now' : ''}"></i>`).join('')}</div>`
        + `<h4>${t.icon} ${t.title}</h4><p>${t.text}</p><button type="button" class="tut-skip">안내 숨기기</button>`;
      el.querySelector('.tut-skip').onclick = onSkip;
      if (prev >= 0 && show > prev) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } // 다음 단계로 넘어가면 톡 튀어나온다
      return step;
    },
    hint(step) { // 상인이 하는 말
      return step === 1 ? '모아 온 것을 사 줄게요! F를 눌러요' : step === 2 ? '나무 도끼가 100 C예요. F를 눌러 사 가요!' : '';
    },
  };
}
