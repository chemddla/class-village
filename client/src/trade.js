// 친구와 아이템 교환 (화면): 친구 우클릭 메뉴 '거래 신청' → 친구 화면 오른쪽에 신청 창 (수락·거절)
// → 거래 창 (왼쪽 내 물건 · 오른쪽 친구 물건 · 돈 · 둘만의 대화 · 등록하기 / 교환하기) + 그 옆에 내 가방 창
// 가방 칸을 눌러 올리고, 거래 창의 내 칸을 누르면 내린다. 둘 다 등록하기 → 둘 다 교환하기 하면 한꺼번에 맞바뀐다
// 규칙은 shared/trade.js, 판정은 server/trade.js
import { ICO } from './icons.js';
import { itemName } from '../../shared/shop.js';
import { TRADE_ASK_TIME, TRADE_SLOTS, TRADE_SAY_MAX, TRADE_REACH } from '../../shared/trade.js';
import { fmtC } from './shop.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// toast(글) · getRoom(): 지금 방 · getBag(): 내 가방 Map · getMoney(): 내 돈 · icon(id) → { icon, color } (가방 칸 그림)
// getMe(): 내 캐릭터 · others: sessionId → { char }
export function createTrade({ toast, getRoom, getBag, getMoney, icon, getMe, others }) {
  const send = (type, msg) => getRoom()?.send(type, msg);
  const mySid = () => getRoom()?.sessionId;
  let cur = null; // 서버 'trade': { with, name, me: { items, c, lock, ok }, them: {…} }
  let ask = null; // { from, name, until }
  let askTimer = 0;
  let log = []; // 거래 창 대화 [[이름, 글, 나?, 알림?], …]
  let pick = null; // 가방 창에서 고른 물건 id

  // ── 신청 창 (오른쪽, 파티 초대 창 아래) ──
  const askEl = document.createElement('div');
  askEl.id = 'trade-ask';
  askEl.className = 'card hidden';
  document.body.appendChild(askEl);
  function hideAsk() {
    ask = null;
    clearInterval(askTimer);
    askEl.classList.add('hidden');
  }
  function showAsk(from, name) {
    ask = { from, name, until: performance.now() + TRADE_ASK_TIME * 1000 };
    askEl.innerHTML = `<button type="button" class="win-x no" aria-label="다음에요">${ICO.x}</button>
      <p>${ICO.trade}<b>${esc(name)}</b>님이<br>물건을 바꾸재요!</p>
      <div><button type="button" class="yes">좋아요</button><button type="button" class="no">다음에요</button></div>
      <small></small>`;
    askEl.classList.remove('hidden');
    const tick = () => {
      const left = Math.ceil((ask.until - performance.now()) / 1000);
      if (left <= 0) { hideAsk(); return; }
      askEl.querySelector('small').textContent = `${left}초 안에 골라요`;
    };
    clearInterval(askTimer);
    tick();
    askTimer = setInterval(tick, 500);
  }
  askEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !ask) return;
    send('tradeAnswer', [ask.from, b.classList.contains('yes')]);
    hideAsk();
  });

  // ── 거래 창 + 내 가방 창 ──
  const win = document.createElement('div');
  win.id = 'trade-win';
  win.className = 'hidden';
  win.innerHTML = `<div id="trade-panel" class="card">
      <button type="button" class="win-x" data-tr="cancel" aria-label="거래 그만두기">${ICO.x}</button>
      <h3>${ICO.trade} 아이템 교환</h3>
      <div class="tr-sides">
        <div class="tr-side tr-me"><div class="tr-who"></div><div class="inv-grid tr-grid"></div>
          <div class="tr-coin">${ICO.coin}<input type="number" min="0" step="1" inputmode="numeric" class="tr-c" aria-label="올릴 돈"><button type="button" data-tr="coin">올리기</button></div></div>
        <div class="tr-side tr-them"><div class="tr-who"></div><div class="inv-grid tr-grid"></div><div class="tr-coin">${ICO.coin}<b class="tr-cv"></b></div></div>
      </div>
      <div class="tr-log"></div>
      <form class="tr-say"><input maxlength="${TRADE_SAY_MAX}" autocomplete="off" placeholder="친구에게 할 말 (Enter)"><button type="submit" aria-label="보내기">${ICO.send}</button></form>
      <p class="tr-help">고유 물건(무기·도구·방어구·옷)은 바꿀 수 없어요.<br>올린 물건을 다 골랐으면 <b>등록하기</b>, 둘 다 등록하면 <b>교환하기</b>를 눌러요.</p>
      <div class="tr-btns"><button type="button" class="tr-lock" data-tr="lock">등록하기</button><button type="button" class="tr-ok" data-tr="ok">교환하기</button><button type="button" class="tr-no" data-tr="cancel">취소</button></div>
    </div>
    <div id="trade-bag" class="card"></div>`;
  document.body.appendChild(win);
  const $ = (q) => win.querySelector(q);
  const sayInput = $('.tr-say input');
  const coinInput = $('.tr-c');
  const bagEl = $('#trade-bag');

  const cellHtml = (id, n, attrs) => {
    const ic = icon(id);
    return `<button type="button" class="inv-cell" ${attrs} title="${esc(itemName(id))} ×${n}"><i>${ic.icon}</i><em>${n}</em>${ic.color ? `<b style="background:${ic.color}"></b>` : ''}</button>`;
  };
  const gridHtml = (items, mine) => {
    let h = items.map(([id, n]) => cellHtml(id, n, mine ? `data-back="${esc(id)}"` : '')).join('');
    for (let i = items.length; i < TRADE_SLOTS; i++) h += '<div class="inv-cell empty"></div>';
    return h;
  };
  const tag = (s) => (s.ok ? '<span class="tr-tag ok">교환 OK</span>' : s.lock ? '<span class="tr-tag lock">등록 완료</span>' : '<span class="tr-tag">고르는 중</span>');

  function renderSides() {
    const { me, them } = cur;
    const meEl = $('.tr-me');
    meEl.classList.toggle('locked', me.lock);
    meEl.classList.toggle('oked', me.ok);
    meEl.querySelector('.tr-who').innerHTML = `나 ${tag(me)}`;
    meEl.querySelector('.tr-grid').innerHTML = gridHtml(me.items, !me.lock);
    coinInput.disabled = me.lock;
    $('[data-tr="coin"]').disabled = me.lock;
    coinInput.max = String(getMoney());
    if (document.activeElement !== coinInput) coinInput.value = String(me.c);
    const thEl = $('.tr-them');
    thEl.classList.toggle('locked', them.lock);
    thEl.classList.toggle('oked', them.ok);
    thEl.querySelector('.tr-who').innerHTML = `${esc(cur.name)} ${tag(them)}`;
    thEl.querySelector('.tr-grid').innerHTML = gridHtml(them.items, false);
    $('.tr-cv').textContent = fmtC(them.c);
    const lockB = $('.tr-lock');
    lockB.disabled = me.lock;
    lockB.textContent = me.lock ? '등록했어요' : '등록하기';
    const okB = $('.tr-ok');
    okB.disabled = !me.lock || !them.lock || me.ok;
    okB.textContent = me.ok ? (them.ok ? '교환 중…' : '친구를 기다려요') : '교환하기';
  }
  function renderLog() {
    const el = $('.tr-log');
    el.innerHTML = log.length ? log.map(([name, text, me, sys]) => (sys ? `<p class="sys">${esc(text)}</p>` : `<p class="${me ? 'me' : ''}"><b>${esc(name)}</b> ${esc(text)}</p>`)).join('')
      : '<p class="sys">여기서 친구와 이야기할 수 있어요</p>';
    el.scrollTop = el.scrollHeight;
  }
  // 내 가방 창: 이미 올린 만큼은 빼고 보여 준다. 칸을 누르면 아래에 올리기 줄이 열린다
  function renderBag() {
    const bag = getBag();
    const up = new Map(cur.me.items);
    const list = [...bag].map(([id, n]) => [id, n - (up.get(id) ?? 0)]).filter(([, n]) => n > 0)
      .sort((a, b) => itemName(a[0]).localeCompare(itemName(b[0]), 'ko'));
    if (!list.some(([id]) => id === pick)) pick = null;
    let h = `<h3>내 가방 <small>${fmtC(getMoney())}</small></h3>`;
    if (cur.me.lock) h += '<p class="inv-help">등록했어요. 이제 올린 물건을 바꿀 수 없어요.<br>바꾸려면 취소하고 다시 신청해요.</p>';
    else h += '<p class="inv-help">칸을 눌러 교환 창에 올려요.<br>올린 칸을 누르면 다시 가방으로 내려요.</p>';
    h += list.length ? `<div class="inv-grid" style="grid-template-columns:repeat(4,1fr)">${list.map(([id, n]) => cellHtml(id, n, `data-pick="${esc(id)}"${pick === id ? ' data-on' : ''}`)).join('')}</div>`
      : '<p class="inv-help">가방에 바꿀 물건이 없어요.</p>';
    const n = list.find(([id]) => id === pick)?.[1];
    if (n && !cur.me.lock) {
      h += `<div class="tr-pick"><div class="nm">${esc(itemName(pick))} <small>×${n}</small></div><div class="btns">`
        + `<button type="button" data-put="1">1개</button>${n >= 10 ? '<button type="button" data-put="10">10개</button>' : ''}${n > 1 ? `<button type="button" data-put="${n}">전부</button>` : ''}</div></div>`;
    }
    bagEl.innerHTML = h;
    for (const b of bagEl.querySelectorAll('[data-on]')) b.classList.add('on');
  }
  function render() {
    if (!cur) return;
    renderSides();
    renderBag();
  }
  function open(v) {
    const fresh = !cur || cur.with !== v.with;
    cur = v;
    if (fresh) {
      log = [];
      pick = null;
      sayInput.value = '';
      coinInput.value = '0';
      renderLog();
      hideAsk();
    }
    win.classList.remove('hidden');
    render();
  }
  function close() {
    cur = null;
    pick = null;
    win.classList.add('hidden');
    if (win.contains(document.activeElement)) document.activeElement.blur();
  }

  win.addEventListener('click', (e) => {
    if (!cur) return;
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.pick !== undefined) { pick = pick === b.dataset.pick ? null : b.dataset.pick; renderBag(); return; }
    if (b.dataset.put) { send('tradePut', [pick, Number(b.dataset.put)]); return; }
    if (b.dataset.back !== undefined) { send('tradePut', [b.dataset.back, -9999]); return; }
    const act = b.dataset.tr;
    if (act === 'coin') sendCoin();
    else if (act === 'lock') send('tradeLock');
    else if (act === 'ok') send('tradeOk');
    else if (act === 'cancel') send('tradeCancel');
  });
  // 가방 칸 우클릭: 그 물건을 전부 올린다
  win.addEventListener('contextmenu', (e) => {
    const b = e.target.closest('button[data-pick]');
    if (!b || !cur || cur.me.lock) return;
    e.preventDefault();
    send('tradePut', [b.dataset.pick, 9999]);
  });
  function sendCoin() {
    const n = Math.max(0, Math.min(getMoney(), Math.trunc(Number(coinInput.value)) || 0));
    coinInput.value = String(n);
    send('tradeCoin', n);
    coinInput.blur();
  }
  coinInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendCoin(); } });
  $('.tr-say').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = sayInput.value.trim();
    if (t) send('tradeSay', t);
    sayInput.value = '';
  });
  // Esc: 글을 쓰는 중이면 글 칸에서만 나가고, 아니면 거래를 그만둔다
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !cur) return;
    if (win.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement) { document.activeElement.blur(); return; }
    send('tradeCancel');
  });

  return {
    attach(r) {
      close();
      hideAsk();
      r.onMessage('trade', (v) => (v && v.me && v.them ? open(v) : close()));
      r.onMessage('tradeAsk', ([from, name]) => showAsk(from, name));
      r.onMessage('tradeMsg', (text) => {
        toast(text);
        if (cur) { log.push(['', text, false, true]); renderLog(); }
      });
      r.onMessage('tradeSay', ([sid, name, text]) => {
        if (!cur) return;
        log.push([name, text, sid === mySid(), false]);
        if (log.length > 60) log.shift();
        renderLog();
      });
      r.onMessage('tradeDone', () => {});
    },
    // 가방·돈이 바뀌면 (거래 창이 열려 있을 때만 다시 그린다)
    render,
    open: () => !!cur,
    // 친구 우클릭 메뉴 줄: { label, off }
    actFor(sid) {
      if (cur) return { label: '거래 신청 (거래 중이에요)', off: true };
      const o = others.get(sid);
      const me = getMe();
      if (!o || !me) return { label: '거래 신청 (멀리 있어요)', off: true };
      if (Math.hypot(o.char.x - me.x, o.char.z - me.z) > TRADE_REACH) return { label: '거래 신청 (더 가까이 가요)', off: true };
      return { label: '거래 신청' };
    },
    ask(sid) { send('tradeAsk', sid); },
  };
}
