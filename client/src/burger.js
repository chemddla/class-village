import { ei } from './emoji-icons.js';
import { ICO } from './icons.js';
import { askBox } from './ask.js';
import { foodSvg } from './item-icons.js';
// 재료 그림 (색연필 그림, 없으면 원래 글자)
const fi = (k, e = COOK[k]?.icon) => foodSvg(k) ?? e;
// 놀이터 · 햄버거 가게 (화면): 놀이 고르기 창(#play-panel, race.js)에서 '햄버거 가게' → 레벨을 골라 혼자 하는 주방 화면
// 규칙·점수·레벨은 shared/burger.js, 코인은 판이 끝나면 서버(server/burger.js)가 준다
// 조작: 모두 누르기 (태블릿·마우스). 재료를 골라 손에 들고 기계 칸을 눌러 직접 올린다
//   철판: 버터를 든 채 빈 칸을 톡톡 → 그 칸에 번 위·번 아래·소고기 패티·베이컨 · 튀김기: 치킨·새우 패티·감자튀김·치즈볼 · 음료 기계: 음료·아이스크림
//   알맞을 때 눌러 꺼내기 (덜 익은 채 꺼내면 보관 접시 → 눌러 다시 굽기) → 야채·치즈 → 포장 → 손님 누르기 (음료·사이드는 쟁반에 같이)
import {
  BURGER_TIME, BURGER_SEATS, BUTTER_TAPS, STATIONS, COOK, DONE, VEGS, SAUCES, CUSTOMERS, STACK_MAX, LEVELS,
  grade, gradeName, makeOrder, patienceAt, nextGuestAt, judge, burgerPoints, orderExtras, levelItems, levelStations, levelOf, BURGER_PRIZE_MAX,
} from '../../shared/burger.js';

const TRAY_MAX = 4; // 보관 접시 칸
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
// 철판에서 익기 → 색: 날것 → 노릇 → 탐
const BUN = [[246, 222, 170], [214, 148, 62], [70, 40, 20]];
const COLORS = { top: BUN, bot: BUN, beef: [[214, 112, 112], [122, 72, 42], [40, 22, 14]], bacon: [[240, 150, 150], [184, 72, 46], [58, 30, 18]] };
function cookColor(kind, d) {
  const [raw, done, burnt] = COLORS[kind];
  const c = d < 0.68 ? mix(raw, done, d / 0.68) : mix(done, burnt, Math.min(1, (d - 0.68) / 0.32));
  return `rgb(${c.join(',')})`;
}
// 튀김: 허옇다 → 노릇 → 까맣게
const fryFilter = (d) => (d < 0.68 ? `brightness(${1.35 - 0.35 * d / 0.68}) saturate(${0.35 + 0.65 * d / 0.68})` : `brightness(${1 - 0.65 * Math.min(1, (d - 0.68) / 0.32)})`);
// 음료 기계: 컵 색
const CUP = { cola: '#5a2d1a', juice: '#ffa21f', milk: '#f4f1ea', icecream: '#fff3d1' };
// 재료 그림 (기계·접시에서 같이 씀). paint 로 익기에 따라 색만 바꾼다
function foodHtml(kind) {
  const st = COOK[kind].st;
  if (st === 'grill') return `<div class="bg-food ${kind}"></div>`;
  if (st === 'fry') return `<div class="bg-fried">${fi(kind)}</div>`;
  return `<div class="bg-cup${kind === 'icecream' ? ' cone' : ''}"><i style="background:${CUP[kind]}"></i></div>`;
}
function paint(el, kind, d) {
  const st = COOK[kind].st;
  if (st === 'grill') el.querySelector('.bg-food').style.background = cookColor(kind, d);
  else if (st === 'fry') el.querySelector('.bg-fried').style.filter = fryFilter(d);
  else { el.querySelector('.bg-cup i').style.height = `${Math.min(100, d * 100)}%`; el.querySelector('.bg-cup').classList.toggle('over', d > DONE.burnt); }
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const orderIcons = (o) => `${o.patty.map((k) => fi(k)).join('')}${fi('bacon').repeat(o.bacon)} ${o.veg.map((id) => fi(id)).join('')}${o.cheese ? ` ${fi('cheese')}` : ''}${o.sauce.length ? ` ${o.sauce.map((id) => fi(id)).join('')}` : ''}${o.drink || o.sides.length ? `<br>＋ ${[o.drink, ...o.sides].filter(Boolean).map((k) => fi(k)).join(' ')}` : ''}`;
// 굽기 칸 그림 (덜 익음 · 알맞음 · 딱 좋음 · 알맞음 · 탐)
const METER = `linear-gradient(90deg, #c9c2b8 0 ${DONE.raw * 100}%, #b9e29a ${DONE.raw * 100}% ${DONE.perfect[0] * 100}%, #4caf50 ${DONE.perfect[0] * 100}% ${DONE.perfect[1] * 100}%, #b9e29a ${DONE.perfect[1] * 100}% ${DONE.burnt * 100}%, #5b3a29 ${DONE.burnt * 100}%)`;
const BEST_KEY = 'burgerBest'; // 레벨마다 최고 점수 (이 기기에만)
const bests = () => { try { return JSON.parse(localStorage.getItem(BEST_KEY)) ?? {}; } catch { return {}; } };

export function createBurger({ toast, getRoom, setInput }) {
  const send = (type, msg) => getRoom()?.send(type, msg);
  const panel = document.getElementById('play-panel');
  const root = document.createElement('div');
  root.id = 'burger-game';
  root.className = 'hidden';
  document.body.append(root);

  let g = null; // 한 판 { lv, t, score, combo, served, angry, guests, nextGuest, st: 기계마다 칸, grease, hand, tray, board, over }
  let raf = 0;
  let last = 0;
  let guestId = 0;
  let lastLv = 1;
  // 도마(쟁반): 버거 (번 위·아래, 패티, 베이컨, 야채, 치즈) + 옆에 음료·사이드. 만든 것: { kind, d, butter }
  const emptyBoard = () => ({ top: null, bot: null, patty: [], bacon: [], drink: null, sides: [], veg: [], sauce: [], cheese: false, wrapped: false, pack: null }); // pack: 'togo' 포장 · 'here' 접시 (매장)
  const $ = (sel) => root.querySelector(sel);
  const slotEl = (st, i) => root.querySelector(`.bg-slot[data-st="${st}"][data-i="${i}"]`);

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
    g = null;
    cancelAnimationFrame(raf);
    const best = bests();
    root.innerHTML = `<div class="bg-card bg-intro">
      <button type="button" class="win-x" data-act="close" aria-label="창 닫기">${ICO.x}</button><h2>햄버거 가게</h2>
      <p>손님이 주문하면 <b>${BURGER_TIME / 60}분</b> 동안 빠르게 만들어 줘요!</p>
      <ol>
        <li>${fi('butter')} <b>버터</b>를 골라 빈 철판에 톡톡 ${BUTTER_TAPS}번 발라요<br>굽는 것은 모두 버터 바른 칸에서!</li>
        <li>${fi('top')} <b>번 위·아래</b>, ${fi('beef')} <b>패티</b>, ${fi('bacon')} <b>베이컨</b>을 칸에 올려요<br>막대가 <span class="bg-ok">초록 칸</span>일 때 눌러 꺼내요</li>
        <li>${fi('lettuce')}${fi('onion')}${fi('pickle')}${fi('cheese')}${fi('ketchup')} <b>주문대로</b> 올려요<br>${ei('🍽')} <b>매장</b>은 접시에, ${ei('🛍')} <b>포장</b>은 포장해서 손님을 눌러 건네요</li>
        <li>레벨 2부터는 ${ei('🛢')} <b>튀김기</b>와 ${ei('🥤')} <b>음료 기계</b>도 써요<br>음료는 알맞게 차면 꺼내요 (오래 두면 넘쳐요)</li>
      </ol>
      <div class="bg-levels">${LEVELS.map((L, i) => `<button type="button" class="bg-lv" data-act="start" data-lv="${i + 1}">
        <b>레벨 ${i + 1} · ${L.name} <small>· 최대 ${BURGER_PRIZE_MAX[i]}코인</small></b><small>${L.about}</small>${best[i + 1] ? `<small class="bg-best">최고 ${best[i + 1]}점</small>` : ''}</button>`).join('')}</div>
      <div class="bg-btns"><button type="button" data-act="close">나가기</button></div>
    </div>`;
  }
  function start(lv) {
    lastLv = lv;
    const sts = levelStations(lv);
    g = {
      lv, t: 0, score: 0, combo: 0, served: 0, angry: 0, guests: [], nextGuest: 1, hand: null, tray: [], board: emptyBoard(), over: false,
      st: Object.fromEntries(sts.map((s) => [s, Array(STATIONS[s].slots).fill(null)])), grease: Array(STATIONS.grill.slots).fill(0),
    };
    send('burgerStart', lv);
    const L = levelOf(lv);
    const hands = ['butter', ...levelItems(lv)];
    const handBtn = (k) => (k === 'butter' ? `<button type="button" data-act="hand" data-id="butter">${fi('butter')} 버터</button>` : `<button type="button" data-act="hand" data-id="${k}">${fi(k)} ${COOK[k].name}</button>`);
    root.innerHTML = `<div class="bg-card bg-play">
      <div class="bg-top"><b>레벨 ${lv} · ${L.name}</b><span class="bg-time">${ei('⏱')} <b>${mmss(BURGER_TIME)}</b></span><span class="bg-score">${ei('⭐')} <b>0</b></span><span class="bg-combo"></span><button type="button" data-act="quit">그만하기</button></div>
      <div class="bg-counter">${Array.from({ length: BURGER_SEATS }, (_, i) => `<div class="bg-seat" data-act="give" data-seat="${i}"></div>`).join('')}</div>
      <div class="bg-kitchen">
        <div class="bg-col bg-bunbox">
          <h4>① 재료 <small>골라 들고 기계를 눌러요</small></h4>
          ${sts.map((s) => `<small class="bg-group">${STATIONS[s].name}</small><div class="bg-hands">${hands.filter((k) => (k === 'butter' ? s === 'grill' : COOK[k].st === s)).map(handBtn).join('')}</div>`).join('')}
        </div>
        <div class="bg-col bg-grillbox">
          ${sts.map((s) => `<h4>${s === 'grill' ? ei('🔥') : s === 'fry' ? ei('🛢') : ei('🥤')} ${STATIONS[s].name} <small>${s === 'drink' ? '알맞게 차면 눌러 꺼내요' : '익은 것은 눌러 꺼내요'}</small></h4>
            <div class="bg-grill st-${s}">${Array.from({ length: STATIONS[s].slots }, (_, i) => `<div class="bg-slot" data-act="slot" data-st="${s}" data-i="${i}"></div>`).join('')}</div>`).join('')}
          <h4>보관 접시 <small>도마가 차 있거나 덜 된 것은 여기로 · 눌러요</small></h4>
          <div class="bg-tray"></div>
        </div>
        <div class="bg-col bg-boardbox">
          <h4>③ 도마 · 쟁반</h4>
          <div class="bg-board"></div>
          <div class="bg-tops">${VEGS.filter((v) => L.vegs.includes(v.id)).map((v) => `<button type="button" data-act="veg" data-id="${v.id}">${fi(v.id)} ${v.name}</button>`).join('')}<button type="button" data-act="cheese">${fi('cheese')} 치즈</button>${SAUCES.map((v) => `<button type="button" data-act="sauce" data-id="${v.id}">${fi(v.id)} ${v.name}</button>`).join('')}</div>
          <div class="bg-tops"><button type="button" class="bg-wrap" data-act="wrap" data-pack="here">${ei('🍽')} 접시에 담기</button><button type="button" class="bg-wrap" data-act="wrap" data-pack="togo">${ei('📦')} 포장하기</button><button type="button" data-act="trash">${ei('🗑')} 버리기</button></div>
        </div>
      </div>
      <div class="bg-hint"></div>
    </div>`;
    renderGuests();
    for (const s of sts) renderStation(s);
    renderTray();
    renderBoard();
    renderHand();
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  // ── 손님 ──
  function renderGuests() {
    root.querySelectorAll('.bg-seat').forEach((el, i) => {
      const c = g.guests.find((q) => q.seat === i);
      el.className = `bg-seat${c ? '' : ' empty'}${c?.mood ? ` ${c.mood}` : ''}`;
      if (!c) { el.innerHTML = '<small>빈자리</small>'; return; }
      el.innerHTML = `<div class="bg-face">${c.mood === 'happy' ? ei('😋') : c.mood === 'angry' ? ei('😡') : c.face}</div>
        ${c.mood ? `<div class="bg-say">${c.say}</div>` : `<div class="bg-ticket"><div class="bg-pack ${c.order.togo ? 'togo' : 'here'}">${c.order.togo ? (ei('🛍') + ' 포장') : (ei('🍽') + ' 매장')}</div><div class="bg-icons">${orderIcons(c.order)}</div><div class="bg-req">"${c.order.note || '기본으로 주세요'}"</div></div>`}
        <div class="bg-wait"><i></i></div>`;
    });
  }
  function addGuest() {
    const used = new Set(g.guests.map((c) => c.seat));
    const seat = [...Array(BURGER_SEATS).keys()].find((i) => !used.has(i));
    if (seat == null) return false;
    const order = makeOrder(g.lv, Math.random, g.t);
    const wait = patienceAt(g.t, orderExtras(order));
    g.guests.push({ id: ++guestId, seat, face: CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)], order, wait, left: wait, mood: null, say: '', bye: 0 });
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
    if (!b.wrapped) { toast(b.top || b.bot ? '🍽 접시에 담거나 📦 포장한 다음 건네요' : '먼저 버거를 만들어요'); return; }
    const r = judge(c.order, b);
    g.board = emptyBoard();
    renderBoard();
    if (r.ok) {
      g.combo++;
      g.served++;
      const pts = burgerPoints(r.perfect, c.left / c.wait, g.combo, orderExtras(c.order));
      g.score += pts;
      leave(c, 'happy', `맛있어요! <b>+${pts}</b>${r.perfect ? `<br><small>딱 좋게 만듦 ×${r.perfect}</small>` : ''}`);
    } else {
      g.combo = 0;
      g.angry++;
      leave(c, 'angry', `${r.why[0]}!`);
    }
  }

  // ── 기계 (철판 · 튀김기 · 음료 기계) ──
  function renderStation(st) {
    g.st[st].forEach((s, i) => {
      const el = slotEl(st, i);
      const k = st === 'grill' ? g.grease[i] : 0;
      el.className = `bg-slot${s ? ` has ${s.kind}` : st !== 'grill' || k >= BUTTER_TAPS ? ' ready' : ''}`;
      delete el.dataset.g;
      if (s) { el.innerHTML = `${foodHtml(s.kind)}<div class="bg-meter" style="background:${METER}"><i></i></div><small class="bg-grade"></small><span class="bg-smoke">${st === 'drink' ? ei('💦') : ei('💨')}</span>`; paint(el, s.kind, s.d); }
      else if (st === 'grill') el.innerHTML = `<i class="bg-grease" style="opacity:${k / BUTTER_TAPS}"></i><small>${k >= BUTTER_TAPS ? (ei('🧈') + ' 버터 다 발랐어요') : k ? `${ei('🧈')} 버터 ${k}/${BUTTER_TAPS}` : '빈 철판'}</small>`;
      else el.innerHTML = `<small>${st === 'fry' ? '빈 바구니' : '빈 자리'}</small>`;
    });
    hint();
  }
  // 손에 든 재료: 같은 단추를 다시 누르면 내려놓는다. 재료를 든 동안에는 올릴 수 있는 칸만 점선
  function renderHand() {
    root.querySelectorAll('[data-act="hand"]').forEach((x) => x.classList.toggle('on', x.dataset.id === g.hand));
    const play = $('.bg-play');
    play.classList.toggle('holding', !!g.hand);
    play.classList.toggle('holding-food', !!g.hand && g.hand !== 'butter');
    play.dataset.hold = g.hand ? (g.hand === 'butter' ? 'grill' : COOK[g.hand].st) : '';
    hint();
  }
  // 빈 칸을 누름: 손에 든 것으로 버터 바르기 · 재료 올리기 (철판은 버터를 다 바른 칸에만)
  function useSlot(st, i) {
    const h = g.hand;
    if (!h) { toast('🧈🍞🥩 재료를 먼저 고르고 기계 칸을 눌러요'); return; }
    if (h === 'butter') {
      if (st !== 'grill') { toast('🧈 버터는 철판에 발라요'); return; }
      g.grease[i] = Math.min(BUTTER_TAPS, g.grease[i] + 1);
      renderStation(st);
      return;
    }
    const c = COOK[h];
    if (c.st !== st) { toast(`${c.icon} ${c.name}${c.eun} ${STATIONS[c.st].name}에 올려요`); return; }
    // 버터를 다 바른 칸에만 올린다 (한두 번 톡톡하고 올렸다가 '버터 없이 구웠어요' 로 화내는 게 헷갈렸다)
    if (st === 'grill' && g.grease[i] < BUTTER_TAPS) { toast(`🧈 이 칸에 버터를 먼저 다 발라요 (${g.grease[i]}/${BUTTER_TAPS})`); return; }
    g.st[st][i] = { kind: h, d: 0, butter: st === 'grill' };
    if (st === 'grill') g.grease[i] = 0; // 버터는 올린 것에 스며든다
    if (c.part === 'bun') g.hand = null; // 번 위·아래는 하나씩 (나머지는 든 채로 여러 칸에 올릴 수 있다)
    renderStation(st);
    renderHand();
  }
  // 만든 것을 도마(쟁반)에 놓는다. 버거 재료는 포장하면 못 놓고, 음료·사이드는 포장한 뒤에도 쟁반 옆에 놓을 수 있다
  function toBoard(s) {
    const b = g.board;
    const part = COOK[s.kind].part;
    if (part === 'drink') { if (b.drink) return false; b.drink = s; return true; }
    if (part === 'side') { if (b.sides.length >= STACK_MAX) return false; b.sides.push(s); return true; }
    if (b.wrapped) return false;
    if (part === 'bun') { if (b[s.kind]) return false; b[s.kind] = s; return true; }
    if (b[part].length >= STACK_MAX) return false;
    b[part].push(s);
    return true;
  }
  function noRoom(s) {
    const c = COOK[s.kind];
    if (c.part === 'drink') return '쟁반에 이미 음료가 있어요';
    if (g.board.wrapped && c.part !== 'side') return '다 만든 버거를 먼저 손님에게 건네요';
    return c.part === 'bun' ? `도마에 이미 ${c.name}${c.ga} 있어요` : `${c.name}${c.eun} ${STACK_MAX}개까지 놓아요`;
  }
  // 꺼내기: 덜 된 것은 보관 접시로 (접시를 눌러 다시 한다), 도마에 못 놓아도 보관 접시로 (접시에서는 더 익지 않는다)
  function lift(st, i) {
    const s = g.st[st][i];
    if (!s) return;
    const raw = grade(s.d) === 'raw';
    if (raw || !toBoard(s)) {
      if (g.tray.length >= TRAY_MAX) { toast('보관 접시가 꽉 찼어요. 도마의 버거를 먼저 완성해요'); return; }
      if (raw) toast(`🔥 ${COOK[s.kind].name}${COOK[s.kind].ga} ${st === 'drink' ? '덜 차서' : '덜 익어서'} 보관 접시에 놓았어요. 접시를 누르면 다시 ${st === 'drink' ? '채워요' : '익혀요'}`);
      g.tray.push(s);
      renderTray();
    }
    g.st[st][i] = null;
    renderStation(st);
    renderBoard();
  }
  function renderTray() {
    $('.bg-tray').innerHTML = Array.from({ length: TRAY_MAX }, (_, i) => {
      const s = g.tray[i];
      if (!s) return '<div class="bg-plate"></div>';
      const raw = grade(s.d) === 'raw';
      return `<div class="bg-plate has ${s.kind}${raw ? ' raw' : ''}" data-act="tray" data-i="${i}">${foodHtml(s.kind)}<small>${raw ? (ei('🔥') + ' 다시 하기') : gradeName(s.kind, grade(s.d))}</small></div>`;
    }).join('');
    root.querySelectorAll('.bg-plate.has').forEach((el) => { const s = g.tray[Number(el.dataset.i)]; paint(el, s.kind, s.d); });
    hint();
  }
  // 접시를 누름: 덜 된 것은 제 기계의 빈 칸으로 돌아가 이어서 익고 (철판은 버터 바른 칸), 다 된 것은 도마로
  function fromTray(i) {
    const s = g.tray[i];
    if (!s) return;
    const st = COOK[s.kind].st;
    if (grade(s.d) === 'raw') {
      const k = g.st[st].findIndex((x, j) => !x && (st !== 'grill' || g.grease[j] >= BUTTER_TAPS));
      if (k < 0) { toast(st === 'grill' ? '🧈 다시 구우려면 빈 철판 한 칸에 버터를 먼저 다 발라요' : `${STATIONS[st].name}에 빈 칸이 없어요`); return; }
      g.st[st][k] = s;
      if (st === 'grill') g.grease[k] = 0;
      g.tray.splice(i, 1);
      renderTray();
      renderStation(st);
      return;
    }
    if (!toBoard(s)) { toast(noRoom(s)); return; }
    g.tray.splice(i, 1);
    renderTray();
    renderBoard();
  }

  // ── 도마 · 쟁반 ──
  function renderBoard() {
    const b = g.board;
    const el = $('.bg-board');
    let burger;
    if (b.wrapped) burger = b.pack === 'togo' ? ('<div class="bg-box">' + ei('🍔') + '<small>' + ei('📦') + ' 포장 완료!</small></div>') : ('<div class="bg-box plate">' + ei('🍔') + '<small>' + ei('🍽') + ' 접시에 담았어요</small></div>');
    else {
      const parts = [];
      if (b.top) parts.push(`<div class="bg-l bun-top" style="background:${cookColor('top', b.top.d)}"></div>`);
      if (b.veg.includes('lettuce')) parts.push('<div class="bg-l lettuce"></div>');
      if (b.veg.includes('onion')) parts.push('<div class="bg-l onion"></div>');
      for (const id of b.sauce) parts.push(`<div class="bg-l sauce ${id}"></div>`);
      if (b.veg.includes('pickle')) parts.push('<div class="bg-l pickle"><i></i><i></i><i></i></div>');
      if (b.veg.includes('tomato')) parts.push('<div class="bg-l tomato"></div>');
      if (b.cheese) parts.push('<div class="bg-l cheese"></div>');
      for (const x of [...b.bacon].reverse()) parts.push(`<div class="bg-l bacon" style="background:${cookColor('bacon', x.d)}"></div>`);
      for (const x of [...b.patty].reverse()) parts.push(x.kind === 'beef' ? `<div class="bg-l patty" style="background:${cookColor('beef', x.d)}"></div>` : `<div class="bg-l patty fried ${x.kind}" style="filter:${fryFilter(x.d)}"></div>`);
      if (b.bot) parts.push(`<div class="bg-l bun-bot" style="background:${cookColor('bot', b.bot.d)}"></div>`);
      burger = parts.length ? `<div class="bg-stack">${parts.join('')}</div>` : '<small>빈 도마</small>';
    }
    const extras = [b.drink, ...b.sides].filter(Boolean);
    el.innerHTML = `${burger}${extras.length ? `<div class="bg-extras">${extras.map((x) => `<span class="bg-x" title="${COOK[x.kind].name}">${fi(x.kind)}<small>${gradeName(x.kind, grade(x.d))}</small></span>`).join('')}</div>` : ''}`;
    root.querySelectorAll('[data-act="veg"]').forEach((x) => x.classList.toggle('on', b.veg.includes(x.dataset.id)));
    $('[data-act="cheese"]').classList.toggle('on', b.cheese);
    root.querySelectorAll('[data-act="sauce"]').forEach((x) => x.classList.toggle('on', b.sauce.includes(x.dataset.id)));
    hint();
  }
  // 다음에 할 일 알려 주기 (처음 하는 친구도 따라 할 수 있게)
  function hint() {
    const b = g.board;
    const missing = !b.top || !b.bot || !b.patty.length;
    const busy = Object.values(g.st).some((a) => a.some(Boolean));
    let h;
    if (b.wrapped) h = g.lv > 1 ? `${b.pack === 'togo' ? ei('📦') : ei('🍽')} 손님을 눌러 건네요 (음료·사이드는 쟁반에 먼저!)` : `${b.pack === 'togo' ? ei('📦') : ei('🍽')} 기다리는 손님을 눌러 건네요`;
    else if (g.hand === 'butter') h = `${fi('butter')} 빈 철판을 톡톡 ${BUTTER_TAPS}번 눌러 버터를 발라요`;
    else if (g.hand) { const c = COOK[g.hand]; h = `${fi(g.hand)} ${STATIONS[c.st].put}${c.st === 'grill' ? '을' : '를'} 눌러 ${c.name}${c.eul} 올려요`; }
    else if (g.tray.some((s) => grade(s.d) === 'raw')) h = (ei('📥') + ' 덜 된 것은 보관 접시를 눌러 다시 해요 (철판은 버터 바른 빈 칸에)');
    else if (missing) h = busy ? (ei('🔥') + ' 초록 칸일 때 눌러 꺼내요. 빈 칸에 다른 재료도 올려요') : `${fi('butter')} 버터 바른 철판에 ${fi('top')} 번 위·아래와 패티를 구워요`;
    else h = `${fi('lettuce')}${fi('pickle')}${fi('cheese')}${fi('ketchup')} 주문대로 올려요. ${ei('🍽')} 매장은 접시 · ${ei('🛍')} 포장은 포장!`;
    $('.bg-hint').innerHTML = h; // 재료 그림(svg)이 들어간다 (글은 게임 자료뿐)
  }

  function act(a, el) {
    if (!g || g.over) return;
    const b = g.board;
    if (a === 'hand') { g.hand = g.hand === el.dataset.id ? null : el.dataset.id; renderHand(); return; }
    if (a === 'tray') { fromTray(Number(el.dataset.i)); return; }
    if (a === 'slot') { const st = el.dataset.st; const i = Number(el.dataset.i); if (g.st[st][i]) lift(st, i); else useSlot(st, i); return; }
    if (a === 'veg' || a === 'sauce' || a === 'cheese') {
      if (b.wrapped) return;
      if (a === 'cheese') b.cheese = !b.cheese;
      else { const id = el.dataset.id; b[a] = b[a].includes(id) ? b[a].filter((v) => v !== id) : [...b[a], id]; }
    } else if (a === 'wrap') {
      if (b.wrapped) return;
      if (!b.top || !b.bot) { toast('🍞 번 위·아래를 구워 올려야 완성할 수 있어요'); return; }
      b.wrapped = true;
      b.pack = el.dataset.pack;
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
    // 기계: 익어 간다 · 차 간다 (꺼내지 않으면 타고 넘친다)
    for (const [st, slots] of Object.entries(g.st)) slots.forEach((s, i) => {
      if (!s) return;
      s.d = Math.min(1, s.d + dt / COOK[s.kind].sec);
      const el = slotEl(st, i);
      const gr = grade(s.d);
      paint(el, s.kind, s.d);
      el.querySelector('.bg-meter i').style.left = `${s.d * 100}%`;
      el.querySelector('.bg-grade').textContent = `${COOK[s.kind].name} · ${gradeName(s.kind, gr)}`;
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
    $('.bg-combo').textContent = g.combo >= 2 ? `${g.combo}연속!` : '';
    if (g.t >= BURGER_TIME) { finish(); return; }
    raf = requestAnimationFrame(loop);
  }
  function finish() {
    g.over = true;
    send('burgerEnd', { score: g.score, served: g.served });
    const best = bests();
    const record = g.score > (best[g.lv] ?? 0);
    if (record) { best[g.lv] = g.score; try { localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch { /* 저장 못 해도 놀이는 계속 */ } }
    const msg = g.served >= 10 ? '최고의 요리사예요!' : g.served >= 5 ? '손님들이 좋아했어요!' : '다음엔 더 많이 만들어 봐요!';
    root.innerHTML = `<div class="bg-card bg-intro">
      <button type="button" class="win-x" data-act="close" aria-label="창 닫기">${ICO.x}</button><h2>가게 문 닫을 시간!</h2>
      <p>레벨 ${g.lv} · ${levelOf(g.lv).name}</p>
      <p class="bg-big">${g.score}점</p>
      ${record ? '<p class="bg-best">이 레벨 최고 점수!</p>' : ''}
      <p>${ei('😋')} 만족한 손님 <b>${g.served}명</b> · ${ei('😡')} 화난 손님 <b>${g.angry}명</b></p>
      <p>${msg}</p>
      <p class="bg-prize">코인 받는 중…</p>
      <div class="bg-btns"><button type="button" class="party-main" data-act="start" data-lv="${g.lv}">다시 하기</button><button type="button" data-act="levels">레벨 고르기</button><button type="button" data-act="close">나가기</button></div>
    </div>`;
  }

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const a = el.dataset.act;
    if (a === 'start') start(Number(el.dataset.lv) || lastLv);
    else if (a === 'levels') intro();
    else if (a === 'close') close();
    else if (a === 'quit') askBox('그만할까요?\n이번 판 코인은 받을 수 없어요.', { title: '그만하기', yes: '그만하기', no: '계속하기', danger: true }).then((ok) => ok && close());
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
        if (el) el.textContent = coin > 0 ? `+${coin}코인을 받았어요!` : '이번 판은 코인이 없어요';
      });
    },
  };
}
