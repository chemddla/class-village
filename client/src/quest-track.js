// 진행 중인 퀘스트 창: 화면 오른쪽 메뉴 단추 아래에 늘 떠서, 받은 퀘스트마다 할 일과 진행 숫자(몬스터 4 / 20)를 보여 준다
// 무엇을 보여 줄지는 main.js trackList 가 정한다. 자세한 것은 한 줄을 눌러 퀘스트 창(J)에서 본다
// 자리: 오른쪽 위 단추들과 오른쪽 아래 행동 단추 사이에 들어가는 만큼만 보이고, 나머지는 '외 N개'로 줄인다. 제목줄을 끌어 옮길 수 있다
import { ICO } from './icons.js';

const GAP = 8; // 다른 단추와 띄우는 틈 (px)
const NEW_AFTER = 5000; // 들어온 뒤 이만큼(ms)은 서버가 원래 하던 퀘스트를 알려 주는 때라 '새로 받음'으로 치지 않는다
const FOLD_KEY = 'questTrackFold';
const num = (v) => Math.floor(v).toLocaleString();

// store: 이 기기에 기억하는 칸 (main.js store) · onOpen(): 한 줄을 눌렀다
export function createQuestTrack({ store, onOpen }) {
  const el = document.getElementById('quest-track');
  const $id = (id) => document.getElementById(id);
  let list = [];
  let fold = store.get(localStorage, FOLD_KEY) === '1';
  let drawn = ''; // 지금 그려 둔 내용 (같으면 다시 그리지 않는다)
  let since = 0; // 처음 그린 때
  let front = ''; // 자리가 없어 숨어 있던 퀘스트가 진행되면 맨 앞으로 올린다
  const seen = new Map(); // 퀘스트 id → 마지막으로 본 진행 (숫자가 오르면 반짝)

  // t: { id, title, what, n, of, unit, ok } · of 가 없으면 숫자 없이 할 일만 · ok 면 다 해서 알리러 갈 차례
  const row = (t) => `<button type="button" class="qt-row${t.ok ? ' ok' : ''}" data-id="${t.id}" title="눌러서 퀘스트 창 열기"><b>${t.title}</b>`
    + `<span class="qt-line"><span>${t.what}</span>${t.of ? `<em>${num(Math.min(t.n, t.of))} / ${num(t.of)}${t.unit ?? ''}</em>` : ''}</span>`
    + `${t.of ? `<span class="bar"><i style="width:${Math.min(100, (t.n / t.of) * 100)}%"></i></span>` : ''}</button>`;

  function draw() {
    el.classList.toggle('hidden', !list.length);
    el.classList.toggle('fold', fold);
    const html = `<h3><span>퀘스트 <small>${list.length}</small></span><button type="button" class="qt-fold" aria-expanded="${!fold}" aria-label="진행 상황 ${fold ? '펼치기' : '접기'}" title="진행 상황 ${fold ? '펼치기' : '접기'}">${fold ? ICO.plus : ICO.minus}</button></h3>`
      + (fold ? '' : `${list.map(row).join('')}<p class="qt-more hidden"></p>`);
    if (html !== drawn) { drawn = html; el.innerHTML = html; }
    place();
  }
  function setFold(on) {
    fold = on;
    store.set(localStorage, FOLD_KEY, on ? '1' : '0');
    draw();
  }
  // 다른 단추를 피한 자리: { top 놓을 위쪽 끝, end 쓸 수 있는 아래쪽 끝 }
  function room() {
    const box = el.getBoundingClientRect();
    const over = (r) => r.width && r.height && r.right > box.left && r.left < box.right;
    let top = box.top, end = innerHeight - GAP;
    for (const id of ['menu', 'party-hud', 'dgMenuBtn', 'raceMenuBtn']) {
      const r = $id(id)?.getBoundingClientRect();
      if (r && over(r) && r.top < innerHeight / 2) top = Math.max(top, r.bottom + GAP);
    }
    for (const b of document.querySelectorAll('#actions button, #minimap')) {
      const r = b.getBoundingClientRect();
      if (over(r)) end = Math.min(end, r.top - GAP);
    }
    return { top, end };
  }
  // 빈자리를 재서 놓고, 넘치는 줄은 뒤에서부터 숨긴다
  function place() {
    if (!list.length || !el.offsetWidth) return; // 이야기하는 동안처럼 가려져 있으면 그대로
    const rows = [...el.querySelectorAll('.qt-row')], more = el.querySelector('.qt-more');
    // 앞에서부터 n 줄만
    const only = (n) => {
      rows.forEach((r, i) => r.classList.toggle('hidden', i >= n));
      if (!more) return;
      more.textContent = `외 ${rows.length - n}개`;
      more.classList.toggle('hidden', !n || n >= rows.length); // 제목만 남으면 개수는 제목에 있다
    };
    el.classList.remove('side');
    let at;
    if (el.style.left) at = { top: el.getBoundingClientRect().top, end: innerHeight - GAP }; // 끌어 옮겼으면 그 자리 그대로
    else {
      el.style.top = '';
      only(1);
      at = room();
      if (el.offsetHeight > at.end - at.top && innerWidth > 1000 && innerHeight > 500) { el.classList.add('side'); at = room(); } // 한 줄도 안 들어가면 메뉴 왼쪽으로
      el.style.top = `${at.top}px`;
    }
    for (let n = rows.length; n >= 0; n--) { // 한 줄도 안 들어가면 제목만: 이야기 단추를 덮으면 태블릿에서 말을 못 건다
      only(n);
      if (el.offsetHeight <= at.end - at.top) break;
    }
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('.qt-fold')) setFold(!fold);
    else if (e.target.closest('.qt-row')) onOpen();
  });
  const again = new ResizeObserver(() => place());
  for (const id of ['menu', 'party-hud', 'actions', 'minimap']) if ($id(id)) again.observe($id(id));
  // 고양이 곁에 가면 나타나는 이야기 단추처럼, 행동 단추가 나타나거나 사라지면 자리를 다시 잰다
  if ($id('actions')) new MutationObserver((ms) => {
    if (ms.some((m) => /\bhidden\b/.test(m.oldValue ?? '') !== m.target.classList.contains('hidden'))) place();
  }).observe($id('actions'), { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  addEventListener('resize', place);

  return {
    show(next) {
      const now = performance.now();
      since ||= now;
      const fresh = next.filter((t) => !seen.has(t.id));
      const up = next.filter((t) => seen.has(t.id) && t.n > seen.get(t.id));
      const hid = up.find((t) => el.querySelector(`[data-id="${t.id}"]`)?.classList.contains('hidden'));
      if (hid) front = hid.id;
      list = [...next].sort((a, b) => (b.id === front) - (a.id === front));
      seen.clear();
      for (const t of next) seen.set(t.id, t.n ?? 0);
      const started = now - since > NEW_AFTER && fresh.length > 0;
      if (started && fold) setFold(false); // 새 퀘스트를 받으면 접어 두었어도 펼쳐 보여 준다
      else draw();
      const flash = (t, cls) => {
        const r = el.querySelector(`[data-id="${t.id}"]`);
        if (!r) return;
        r.classList.add(cls);
        r.addEventListener('animationend', () => r.classList.remove(cls), { once: true });
      };
      if (started) for (const t of fresh) flash(t, 'new');
      for (const t of up) flash(t, 'up');
    },
  };
}
