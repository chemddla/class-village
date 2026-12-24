// 건물 담당 고양이에게 말을 걸면 뜨는 고르기 창 (client/src/cat-npcs.js dutyAt): 건물 기능 쓰기 · 건물 키우기(공사 창) · 이야기 나누기
// 숫자 키 1~3 으로도 고르고, Esc 나 멀어지면 닫힌다. 담당 고양이가 자리에 없으면(볼일 보러 나감) 예전처럼 계산대·작업대에서 X 로 셀프
import { PLOTS } from '../../shared/world.js';
import { ICO } from './icons.js';

// 여는 창 종류(main.js openShop) → 버튼 글
export const OPEN_LABEL = { train: '퀘스트 받기', museum: '생물 기증하기', flower: '꽃씨 사고팔기', shop: '사고팔기', make: '도구 만들기', furn: '집 부품·가구 만들기', pharm: '물약 만들기', forge: '고치기·강화하기', cafe: '메뉴 주문하기', gacha: '인형 보기', art: '그림 걸기', town: '마을 꾸미기 만들기', hall: '집 상담 (텐트 키트·넓히기·이사)', ranch: '몬스터 관리', orchard: '과수원 장부', board: '게시판' };
const AWAY = 3.2; // 고양이에게서 이만큼(m) 멀어지면 닫는다

// on: { open(종류), build(건물 id), talk(고양이 번호) }
export function createDutyMenu(on) {
  const el = document.createElement('div');
  el.className = 'card hidden';
  el.id = 'cat-duty';
  Object.assign(el.style, { position: 'fixed', left: '50%', bottom: '96px', transform: 'translateX(-50%)', zIndex: 30, minWidth: '220px', padding: '10px 12px', textAlign: 'center' });
  document.body.appendChild(el);
  let now = null; // { i, x, z, items: [[글, 할 일]] }

  function close() {
    now = null;
    el.classList.add('hidden');
  }
  function choose(k) {
    const it = now?.items[k];
    if (!it) return;
    close();
    it[1]();
  }
  // i 번 고양이(이름 name, 자리 x z)가 맡은 건물 home 의 창: open 은 여는 창 종류 (없으면 기능 버튼 없음)
  function show({ i, name, home, open, x, z }) {
    const plot = PLOTS.find((p) => p.id === home);
    const items = [];
    if (open && OPEN_LABEL[open]) items.push([OPEN_LABEL[open], () => on.open(open)]);
    items.push(['건물 키우기', () => on.build(home)]);
    items.push(['이야기 나누기', () => on.talk(i)]);
    now = { i, x, z, items };
    el.innerHTML = `<button type="button" class="win-x" aria-label="창 닫기">${ICO.x}</button>`;
    el.firstChild.onclick = close;
    const h = document.createElement('h3');
    h.style.margin = '0 0 8px';
    h.style.fontSize = '14px';
    h.textContent = `${name} · ${(plot?.name ?? '').replace(/ 터$/, '')} 담당`;
    el.appendChild(h);
    items.forEach(([label], k) => {
      const b = document.createElement('button');
      b.textContent = `${k + 1}. ${label}`;
      Object.assign(b.style, { display: 'block', width: '100%', margin: '4px 0', padding: '6px 10px', borderRadius: '8px', border: '0', background: '#ffd27a', fontWeight: 800, cursor: 'pointer' });
      b.onclick = () => choose(k);
      el.appendChild(b);
    });
    el.classList.remove('hidden');
  }
  addEventListener('keydown', (e) => {
    if (!now || e.repeat || e.target?.closest?.('input, textarea, [contenteditable]')) return; // 채팅을 치는 중이면 숫자를 빼앗지 않는다
    if (e.key === 'Escape') { close(); return; }
    const k = Number(e.key) - 1;
    if (k >= 0 && k < now.items.length) { e.preventDefault(); e.stopPropagation(); choose(k); }
  }, true);
  // 매 장면: 멀어졌으면 닫는다 (me: 내 캐릭터)
  function update(me) {
    if (now && (!me || Math.hypot(me.x - now.x, me.z - now.z) > AWAY)) close();
  }
  return { show, close, update, get open() { return !!now; } };
}
