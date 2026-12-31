// 고양이와 이야기하는 대화창 (docs/NPC_대화_퀘스트_설계.md): 화면 아래에서 글자가 한 자씩 나오고, 마지막 줄이 다 나오면 고르기가 뜬다
// 넘기기: H(이야기하기 키) · Enter · Space · 화면 누르기 / 고르기: 숫자 · ↑↓ / Esc 는 끝내기. 멈춤·카메라·고양이는 main.js talkCat 이 맡는다
import { getBinds, keyText } from './input.js';

// 여는 창 종류(main.js openShop) → 고르기 글
export const OPEN_LABEL = { museum: '생물 기증하기', flower: '꽃씨 사고팔기', shop: '사고팔기', make: '도구 만들기', furn: '집 부품·가구 만들기', pharm: '물약 만들기', forge: '고치기·강화하기', magic: '속성 부여하기', cafe: '메뉴 주문하기', gacha: '인형 보기', train: '퀘스트 받기', merc: '용병 명부', art: '그림 걸기', town: '마을 꾸미기 만들기', hall: '집 상담 (텐트 키트·넓히기·이사)', ranch: '몬스터 관리', orchard: '과수원 장부', board: '게시판' };
const CPS = 30; // 1초에 나오는 글자 수
const IDLE = 60000; // 이만큼(ms) 아무것도 안 누르면 끝낸다 (자리를 비워도 고양이가 붙잡혀 있지 않게)

// on: { line() 한 줄을 말하기 시작함, end() 창이 닫힘 }
export function createTalk(on) {
  const el = document.createElement('div');
  el.id = 'talk';
  el.className = 'hidden';
  el.innerHTML = '<div class="talk-box" role="dialog"><b class="talk-name"></b><p><span></span><span class="rest"></span></p><i class="talk-next">▼</i><div class="talk-menu"></div></div>';
  document.body.append(el);
  const [name, menu] = [el.querySelector('.talk-name'), el.querySelector('.talk-menu')];
  const [shown, rest] = el.querySelectorAll('p span'); // 아직 안 나온 글도 자리를 차지해, 나오는 동안 줄이 바뀌며 튀지 않는다
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let now = null; // { lines, k 몇 번째 줄, n 나온 글자 수, main 처음 고르기, items 지금 고르기, sel 고른 칸 }
  let touched = 0;

  const chars = () => [...now.lines[now.k]];
  const typing = () => !!now && now.n < chars().length;
  const choosing = () => !!now && !typing() && now.k === now.lines.length - 1;
  function paint() {
    const c = chars();
    const n = Math.floor(now.n);
    shown.textContent = c.slice(0, n).join('');
    rest.textContent = c.slice(n).join('');
    el.classList.toggle('typing', typing());
    el.classList.toggle('choosing', choosing());
  }
  function say(lines, items, sel = 0) {
    Object.assign(now, { lines: lines.map(keyText), k: -1, items, sel }); // 바꾼 키면 그 키로 읽히게
    menu.replaceChildren(...items.map(({ label }, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = (e) => { e.stopPropagation(); touched = performance.now(); if (choosing()) choose(i); };
      return b;
    }));
    mark();
    next();
  }
  function next() {
    now.k++;
    now.n = calm.matches ? Infinity : 0;
    on.line();
    paint();
  }
  function mark() { [...menu.children].forEach((b, i) => b.classList.toggle('on', i === now.sel)); }
  // 고르기: say 가 있으면 (run 을 하고) 그 말을 들려준 뒤 then 고르기로, then 이 없으면 처음 고르기로 돌아간다. say 가 없으면 대화를 끝내고 run
  function choose(i) {
    const it = now.items[i];
    if (!it) return;
    if (!it.say) { end(); it.run?.(); return; }
    it.run?.();
    if (it.then) say(it.say(), it.then);
    else say(it.say(), now.main, now.main.length - 1); // 마지막 칸(인사)이 골라져 있게: H 를 연달아 눌러도 되풀이되지 않는다
  }
  function press() {
    if (typing()) { now.n = Infinity; paint(); } else if (choosing()) choose(now.sel); else next();
  }
  // items: [{ label, say() → 줄들, then 그다음 고르기, run() }]
  function open(who, line, items) {
    now = { main: items };
    touched = performance.now();
    name.textContent = who;
    el.classList.remove('hidden');
    document.body.classList.add('talking'); // 단추·지도·열린 창을 가린다 (style.css)
    say([line], items);
  }
  function end() {
    if (!now) return;
    now = null;
    el.classList.add('hidden');
    document.body.classList.remove('talking');
    on.end();
  }
  el.addEventListener('click', () => { touched = performance.now(); if (now && !choosing()) press(); }); // 고르기가 떠 있으면 빈 곳을 눌러도 아무것도 고르지 않는다
  addEventListener('keydown', (e) => {
    if (!now || document.querySelector('.ask-back') || e.target.closest?.('input, textarea')) return;
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return; // 새로 고침 같은 브라우저 단축키
    e.preventDefault();
    e.stopImmediatePropagation(); // 대화 중에는 게임 키(채팅 Enter 도)가 듣지 않는다
    if (e.repeat) return;
    touched = performance.now();
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (e.key === 'Escape') end();
    else if (step && choosing()) { now.sel = (now.sel + step + now.items.length) % now.items.length; mark(); }
    else if (/^[1-9]$/.test(e.key) && choosing()) choose(e.key - 1);
    else if (e.key === 'Enter' || e.code === 'Space' || getBinds()[e.code] === 'talk') press();
  }, true);
  return {
    open, end,
    get typing() { return typing(); },
    update(dt) {
      if (!now) return;
      if (performance.now() - touched > IDLE) { end(); return; }
      if (typing()) { now.n += dt * CPS; paint(); }
    },
  };
}
