// 놀이터 · 햄버거 가게 (화면): 놀이 고르기 창(#play-panel, race.js)에서 '햄버거 가게' → 혼자 하는 주방 화면
// 규칙·점수는 shared/burger.js, 코인은 판이 끝나면 서버(server/burger.js)가 준다
// 조작: 모두 누르기 (태블릿·마우스). 재료(버터·번·베이컨)를 골라 손에 들고 철판 칸을 눌러 직접 바르고 올린다
//   버터를 든 채 빈 철판을 톡톡 → 그 칸에 번 올리기 · 베이컨도 빈 칸에 올리기 → 알맞을 때 눌러 꺼내기 → 야채·치즈 → 포장 → 손님 누르기
import {
  BURGER_TIME, BURGER_SEATS, BUTTER_TAPS, GRILL_SLOTS, COOK, DONE, VEGS, CUSTOMERS,
  grade, GRADE_NAME, makeOrder, patienceAt, nextGuestAt, judge, burgerPoints,
} from '../../shared/burger.js';

const TRAY_MAX = 4; // 보관 접시 칸
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
// 익기 → 색: 날것 → 노릇 → 탐
const COLORS = { bun: [[246, 222, 170], [214, 148, 62], [70, 40, 20]], bacon: [[240, 150, 150], [184, 72, 46], [58, 30, 18]] };
function cookColor(kind, d) {
  const [raw, done, burnt] = COLORS[kind];
  const c = d < 0.68 ? mix(raw, done, d / 0.68) : mix(done, burnt, Math.min(1, (d - 0.68) / 0.32));
  return `rgb(${c.join(',')})`;
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const orderIcons = (o) => `${'🥓'.repeat(o.bacon)} ${o.veg.map((id) => VEGS.find((v) => v.id === id).icon).join('')}${o.cheese ? ' 🧀' : ''}`;
// 굽기 칸 그림 (덜 익음 · 알맞음 · 딱 좋음 · 알맞음 · 탐)
const METER = `linear-gradient(90deg, #c9c2b8 0 ${DONE.raw * 100}%, #b9e29a ${DONE.raw * 100}% ${DONE.perfect[0] * 100}%, #4caf50 ${DONE.perfect[0] * 100}% ${DONE.perfect[1] * 100}%, #b9e29a ${DONE.perfect[1] * 100}% ${DONE.burnt * 100}%, #5b3a29 ${DONE.burnt * 100}%)`;

export function createBurger({ toast, getRoom, setInput }) {
  const send = (type, msg) => getRoom()?.send(type, msg);
  const panel = document.getElementById('play-panel');
  const root = document.createElement('div');
  root.id = 'burger-game';
  root.className = 'hidden';
  document.body.append(root);

  let g = null; // 한 판 { t, score, combo, served, angry, guests, nextGuest, grill, board, over }
  let raf = 0;
  let last = 0;
  let guestId = 0;
  const emptyBoard = () => ({ bun: null, buttered: false, bacon: [], veg: [], cheese: false, wrapped: false });

  function open() {
    panel.classList.add('hidden');
    setInput(false);
    root.classList.remove('hidden');
    intro();
  }
  function close() {
    if (g && !g.over) send('burgerEnd', { score: 0, served: 0 }); // 그만두면 코인 없음 (서버 시작 기록만 지운다)
    g = null;
    cancelAnimationFrame(raf);
    root.classList.add('hidden');
    setInput(true);
  }
  function intro() {
    root.innerHTML = `<div class="bg-card bg-intro">
      <h2>🍔 햄버거 가게</h2>
      <p>손님이 주문하면 <b>${BURGER_TIME / 60}분</b> 동안 빠르게 만들어 줘요!</p>
      <ol>
        <li>🧈 <b>버터</b>를 골라 빈 철판을 톡톡 ${BUTTER_TAPS}번 발라요</li>
        <li>🍞 <b>번</b>을 골라 버터 바른 철판에 올려요. 막대가 <span class="bg-ok">초록 칸</span>일 때 눌러 꺼내요</li>
        <li>🥓 <b>베이컨</b>을 골라 빈 철판에 올려 알맞게 구워요 (덜 익거나 타면 손님이 화내요)</li>
        <li>🥬🍅🧅🧀 <b>주문대로</b> 올려요 (야채 빼기 · 베이컨 두 장 · 치즈 추가…)</li>
        <li>📦 <b>포장</b>하고 손님을 눌러 건네요</li>
      </ol>
      <p class="bg-note">진한 초록 칸(딱 좋음)에서 꺼내면 보너스! 빨리 줄수록 팁도 많아요</p>
      <div class="bg-btns"><button type="button" class="party-main" data-act="start">🍳 가게 열기!</button><button type="button" data-act="close">나가기</button></div>
    </div>`;
  }
  function start() {
    g = { t: 0, score: 0, combo: 0, served: 0, angry: 0, guests: [], nextGuest: 1, grill: Array(GRILL_SLOTS).fill(null), grease: Array(GRILL_SLOTS).fill(0), hand: null, tray: [], board: emptyBoard(), over: false };
    send('burgerStart');
    root.innerHTML = `<div class="bg-card bg-play">
      <div class="bg-top"><b>🍔 햄버거 가게</b><span class="bg-time">⏱ <b>2:00</b></span><span class="bg-score">⭐ <b>0</b></span><span class="bg-combo"></span><button type="button" data-act="quit">그만하기</button></div>
      <div class="bg-counter">${Array.from({ length: BURGER_SEATS }, (_, i) => `<div class="bg-seat" data-act="give" data-seat="${i}"></div>`).join('')}</div>
      <div class="bg-kitchen">
        <div class="bg-col bg-bunbox">
          <h4>① 재료 <small>골라 들고 철판을 눌러요</small></h4>
          <button type="button" data-act="hand" data-id="butter">🧈 버터</button>
          <button type="button" data-act="hand" data-id="bun">🍞 번</button>
          <button type="button" data-act="hand" data-id="bacon">🥓 베이컨</button>
        </div>
        <div class="bg-col bg-grillbox">
          <h4>② 철판 <small>익은 것은 눌러 꺼내요</small></h4>
          <div class="bg-grill">${Array.from({ length: GRILL_SLOTS }, (_, i) => `<div class="bg-slot" data-act="slot" data-i="${i}"></div>`).join('')}</div>
          <h4>📥 보관 접시 <small>도마가 차 있으면 여기로 · 눌러 도마에 올려요</small></h4>
          <div class="bg-tray"></div>
        </div>
        <div class="bg-col bg-boardbox">
          <h4>③ 도마</h4>
          <div class="bg-board"></div>
          <div class="bg-tops">${VEGS.map((v) => `<button type="button" data-act="veg" data-id="${v.id}">${v.icon} ${v.name}</button>`).join('')}<button type="button" data-act="cheese">🧀 치즈</button></div>
          <div class="bg-tops"><button type="button" class="bg-wrap" data-act="wrap">📦 포장하기</button><button type="button" data-act="trash">🗑 버리기</button></div>
        </div>
      </div>
      <div class="bg-hint"></div>
    </div>`;
    renderGuests();
    renderGrill();
    renderTray();
    renderBoard();
    renderHand();
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }
  const $ = (sel) => root.querySelector(sel);

  // ── 손님 ──
  function renderGuests() {
    root.querySelectorAll('.bg-seat').forEach((el, i) => {
      const c = g.guests.find((q) => q.seat === i);
      el.className = `bg-seat${c ? '' : ' empty'}${c?.mood ? ` ${c.mood}` : ''}`;
      if (!c) { el.innerHTML = '<small>빈자리</small>'; return; }
      el.innerHTML = `<div class="bg-face">${c.mood === 'happy' ? '😋' : c.mood === 'angry' ? '😡' : c.face}</div>
        ${c.mood ? `<div class="bg-say">${c.say}</div>` : `<div class="bg-ticket"><div class="bg-icons">${orderIcons(c.order)}</div>${c.order.note ? `<div class="bg-req">"${c.order.note}"</div>` : '<div class="bg-req">"기본으로 주세요"</div>'}</div>`}
        <div class="bg-wait"><i></i></div>`;
    });
  }
  function addGuest() {
    const used = new Set(g.guests.map((c) => c.seat));
    const seat = [...Array(BURGER_SEATS).keys()].find((i) => !used.has(i));
    if (seat == null) return false;
    const wait = patienceAt(g.t);
    g.guests.push({ id: ++guestId, seat, face: CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)], order: makeOrder(Math.random, g.t), wait, left: wait, mood: null, say: '', bye: 0 });
    renderGuests();
    return true;
  }
  function leave(c, mood, say) {
    c.mood = mood;
    c.say = say;
    c.bye = 1.8;
    renderGuests();
  }
  function give(seat) {
    const c = g.guests.find((q) => q.seat === seat && !q.mood);
    if (!c) return;
    const b = g.board;
    if (!b.wrapped) { toast(b.bun == null ? '🍔 먼저 버거를 만들어요' : '📦 포장하기를 눌러 포장한 다음 건네요'); return; }
    const r = judge(c.order, { butter: b.buttered, bun: b.bun, bacon: b.bacon, veg: b.veg, cheese: b.cheese });
    g.board = emptyBoard();
    renderBoard();
    if (r.ok) {
      g.combo++;
      g.served++;
      const pts = burgerPoints(r.perfect, c.left / c.wait, g.combo);
      g.score += pts;
      leave(c, 'happy', `맛있어요! <b>+${pts}</b>${r.perfect ? `<br><small>딱 좋게 구움 ×${r.perfect}</small>` : ''}`);
    } else {
      g.combo = 0;
      g.angry++;
      leave(c, 'angry', `${r.why[0]}!`);
    }
  }

  // ── 철판 ──
  function renderGrill() {
    root.querySelectorAll('.bg-slot').forEach((el, i) => {
      const s = g.grill[i];
      el.className = `bg-slot${s ? ` has ${s.kind}` : ''}`;
      delete el.dataset.g;
      const k = g.grease[i];
      el.innerHTML = s ? `<div class="bg-food"></div><div class="bg-meter" style="background:${METER}"><i></i></div><small class="bg-grade"></small><span class="bg-smoke">💨</span>`
        : `<i class="bg-grease" style="opacity:${k / BUTTER_TAPS}"></i><small>${k >= BUTTER_TAPS ? '🧈 버터 다 발랐어요' : k ? `🧈 버터 ${k}/${BUTTER_TAPS}` : '빈 철판'}</small>`;
    });
    hint();
  }
  // 손에 든 재료 (버터·번·베이컨): 같은 단추를 다시 누르면 내려놓는다
  function renderHand() {
    root.querySelectorAll('[data-act="hand"]').forEach((x) => x.classList.toggle('on', x.dataset.id === g.hand));
    $('.bg-play').classList.toggle('holding', !!g.hand);
    hint();
  }
  // 빈 철판 칸을 누름: 손에 든 것으로 버터 바르기 · 번 올리기 · 베이컨 올리기
  function useSlot(i) {
    const h = g.hand;
    if (!h) { toast('🧈🍞🥓 재료를 먼저 고르고 철판을 눌러요'); return; }
    if (h === 'butter') {
      g.grease[i] = Math.min(BUTTER_TAPS, g.grease[i] + 1);
    } else {
      if (h === 'bun' && g.grease[i] < BUTTER_TAPS) toast(g.grease[i] ? '🧈 버터를 덜 발랐어요!' : '🧈 버터 없이 올렸어요!');
      g.grill[i] = { kind: h, d: 0, butter: h === 'bun' && g.grease[i] >= BUTTER_TAPS };
      g.grease[i] = 0; // 버터는 올린 것에 스며든다
      if (h === 'bun') g.hand = null; // 번은 하나씩 (베이컨은 든 채로 여러 칸에 올릴 수 있다)
    }
    renderGrill();
    renderHand();
  }
  // 구운 것을 도마에 올린다 (도마가 포장 중이거나 번이 이미 있거나 베이컨이 세 장이면 못 올림)
  function toBoard(s) {
    const b = g.board;
    if (b.wrapped) return false;
    if (s.kind === 'bun') {
      if (b.bun != null) return false;
      b.bun = s.d;
      b.buttered = s.butter;
    } else {
      if (b.bacon.length >= 3) return false;
      b.bacon.push(s.d);
    }
    return true;
  }
  // 철판에서 꺼내기: 도마에 못 올리면 보관 접시로 (접시에서는 더 익지 않는다)
  function lift(i) {
    const s = g.grill[i];
    if (!s) return;
    if (!toBoard(s)) {
      if (g.tray.length >= TRAY_MAX) { toast('📥 보관 접시도 꽉 찼어요. 도마의 버거를 먼저 완성해요'); return; }
      g.tray.push(s);
      renderTray();
    }
    g.grill[i] = null;
    renderGrill();
    renderBoard();
  }
  function renderTray() {
    $('.bg-tray').innerHTML = Array.from({ length: TRAY_MAX }, (_, i) => {
      const s = g.tray[i];
      return s ? `<div class="bg-plate has ${s.kind}" data-act="tray" data-i="${i}"><div class="bg-food" style="background:${cookColor(s.kind, s.d)}"></div><small>${GRADE_NAME[grade(s.d)]}</small></div>` : '<div class="bg-plate"></div>';
    }).join('');
    hint();
  }
  function fromTray(i) {
    const s = g.tray[i];
    if (!s) return;
    if (!toBoard(s)) { toast(g.board.wrapped ? '📦 포장한 버거를 먼저 손님에게 건네요' : s.kind === 'bun' ? '도마에 이미 번이 있어요' : '베이컨은 세 장까지 올려요'); return; }
    g.tray.splice(i, 1);
    renderTray();
    renderBoard();
  }

  // ── 도마 ──
  function renderBoard() {
    const b = g.board;
    const el = $('.bg-board');
    if (b.wrapped) el.innerHTML = '<div class="bg-box">🍔<small>포장 완료! 손님을 눌러요</small></div>';
    else {
      const parts = [];
      if (b.bun != null) parts.push(`<div class="bg-l bun-top" style="background:${cookColor('bun', b.bun)}"></div>`);
      if (b.veg.includes('lettuce')) parts.push('<div class="bg-l lettuce"></div>');
      if (b.veg.includes('onion')) parts.push('<div class="bg-l onion"></div>');
      if (b.veg.includes('tomato')) parts.push('<div class="bg-l tomato"></div>');
      if (b.cheese) parts.push('<div class="bg-l cheese"></div>');
      for (const d of [...b.bacon].reverse()) parts.push(`<div class="bg-l bacon" style="background:${cookColor('bacon', d)}"></div>`);
      if (b.bun != null) parts.push(`<div class="bg-l bun-bot" style="background:${cookColor('bun', b.bun)}"></div>`);
      el.innerHTML = parts.length ? `<div class="bg-stack">${parts.join('')}</div>` : '<small>빈 도마</small>';
    }
    root.querySelectorAll('[data-act="veg"]').forEach((x) => x.classList.toggle('on', b.veg.includes(x.dataset.id)));
    $('[data-act="cheese"]').classList.toggle('on', b.cheese);
    hint();
  }
  // 다음에 할 일 알려 주기 (처음 하는 친구도 따라 할 수 있게)
  function hint() {
    const b = g.board;
    const bunGrill = g.grill.some((s) => s?.kind === 'bun');
    let h;
    if (b.wrapped) h = '📦 기다리는 손님을 눌러 건네요';
    else if (b.bun == null) {
      if (g.tray.some((s) => s.kind === 'bun')) h = '📥 보관 접시의 번을 눌러 도마에 올려요';
      else if (bunGrill) h = '🔥 번이 익는 동안 🥓 베이컨도 빈 철판에 올려요. 막대가 초록 칸이면 눌러 꺼내요';
      else if (g.hand === 'bun') h = '🍞 버터 바른 철판을 눌러 번을 올려요';
      else if (g.grease.some((k) => k >= BUTTER_TAPS)) h = '🍞 번을 골라 버터 바른 철판에 올려요';
      else if (g.hand === 'butter') h = `🧈 빈 철판을 톡톡 ${BUTTER_TAPS}번 눌러 버터를 발라요`;
      else h = '🧈 버터를 골라 철판에 바르는 것부터 시작해요';
    }
    else if (!b.bacon.length) h = '🥓 베이컨을 구워 꺼내면 도마에 올라가요';
    else h = '🥬🍅🧅🧀 주문대로 올리고 📦 포장하기!';
    $('.bg-hint').textContent = h;
  }

  function act(a, el) {
    if (!g || g.over) return;
    const b = g.board;
    if (a === 'hand') { g.hand = g.hand === el.dataset.id ? null : el.dataset.id; renderHand(); return; }
    if (a === 'tray') { fromTray(Number(el.dataset.i)); return; }
    if (a === 'slot') { const i = Number(el.dataset.i); if (g.grill[i]) lift(i); else useSlot(i); return; }
    if (a === 'veg' || a === 'cheese') {
      if (b.wrapped) return;
      if (a === 'cheese') b.cheese = !b.cheese;
      else { const id = el.dataset.id; b.veg = b.veg.includes(id) ? b.veg.filter((v) => v !== id) : [...b.veg, id]; }
    } else if (a === 'wrap') {
      if (b.wrapped) return;
      if (b.bun == null) { toast('🍞 구운 번이 있어야 포장할 수 있어요'); return; }
      b.wrapped = true;
    } else if (a === 'trash') g.board = emptyBoard();
    else if (a === 'give') { give(Number(el.dataset.seat)); return; }
    else return;
    renderBoard();
  }

  // ── 매 장면 ──
  function loop(now) {
    if (!g || g.over) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    g.t += dt;
    // 철판: 익어 간다 (꺼내지 않으면 탄다)
    g.grill.forEach((s, i) => {
      if (!s) return;
      s.d = Math.min(1, s.d + dt / COOK[s.kind].sec);
      const el = root.querySelectorAll('.bg-slot')[i];
      const gr = grade(s.d);
      el.querySelector('.bg-food').style.background = cookColor(s.kind, s.d);
      el.querySelector('.bg-meter i').style.left = `${s.d * 100}%`;
      el.querySelector('.bg-grade').textContent = `${COOK[s.kind].name} · ${GRADE_NAME[gr]}`;
      el.dataset.g = gr;
    });
    // 손님: 기다리다 지치면 화내고 간다 · 떠나는 손님은 잠깐 뒤 자리를 비운다
    let changed = false;
    for (const c of g.guests) {
      if (c.mood) { if ((c.bye -= dt) <= 0) { c.gone = true; changed = true; } continue; }
      c.left -= dt;
      if (c.left <= 0) { g.combo = 0; g.angry++; leave(c, 'angry', '너무 늦어요! 흥!'); }
    }
    if (changed) { g.guests = g.guests.filter((c) => !c.gone); renderGuests(); }
    g.nextGuest -= dt;
    if (g.nextGuest <= 0 && addGuest()) g.nextGuest = nextGuestAt(g.t);
    root.querySelectorAll('.bg-seat').forEach((el, i) => {
      const c = g.guests.find((q) => q.seat === i);
      const bar = el.querySelector('.bg-wait i');
      if (!c || !bar) return;
      const k = c.mood ? 0 : c.left / c.wait;
      bar.style.width = `${k * 100}%`;
      bar.style.background = k > 0.5 ? '#6cc04a' : k > 0.25 ? '#f2b33d' : '#e8584a';
      el.classList.toggle('hurry', !c.mood && k < 0.25);
    });
    $('.bg-time b').textContent = mmss(Math.max(0, BURGER_TIME - g.t));
    $('.bg-score b').textContent = g.score;
    $('.bg-combo').textContent = g.combo >= 2 ? `🔥 ${g.combo}연속!` : '';
    if (g.t >= BURGER_TIME) { finish(); return; }
    raf = requestAnimationFrame(loop);
  }
  function finish() {
    g.over = true;
    send('burgerEnd', { score: g.score, served: g.served });
    const msg = g.served >= 10 ? '최고의 요리사예요! 👨‍🍳' : g.served >= 5 ? '손님들이 좋아했어요!' : '다음엔 더 많이 만들어 봐요!';
    root.innerHTML = `<div class="bg-card bg-intro">
      <h2>🍔 가게 문 닫을 시간!</h2>
      <p class="bg-big">⭐ ${g.score}점</p>
      <p>😋 만족한 손님 <b>${g.served}명</b> · 😡 화난 손님 <b>${g.angry}명</b></p>
      <p>${msg}</p>
      <p class="bg-prize">🪙 코인 받는 중…</p>
      <div class="bg-btns"><button type="button" class="party-main" data-act="start">🔁 다시 하기</button><button type="button" data-act="close">나가기</button></div>
    </div>`;
  }

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const a = el.dataset.act;
    if (a === 'start') start();
    else if (a === 'close') close();
    else if (a === 'quit') { if (confirm('그만할까요? 이번 판 코인은 받을 수 없어요')) close(); }
    else act(a, el);
  });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (b?.dataset.act === 'play' && b.dataset.id === 'burger') open();
  });

  return {
    attach(r) {
      r.onMessage('burgerPrize', (coin) => {
        const el = root.querySelector('.bg-prize');
        if (el) el.textContent = coin > 0 ? `🪙 +${coin}코인을 받았어요!` : '🪙 이번 판은 코인이 없어요';
      });
    },
  };
}
