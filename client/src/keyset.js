// 키 설정 창: 자판 그림 위에 행동 아이콘을 끌어다 놓아 단축키를 바꾼다 (이 컴퓨터에 저장, input.js)
// 끌기: 아래 행동 → 키 (놓기) · 키 → 다른 키 (옮기기) · 키 → 아래 행동 칸 (빼기)
// 누르기 (태블릿·끌기 어려울 때): 행동이나 키를 눌러 집고 → 키를 눌러 놓기 · 행동 칸을 누르면 내려놓기
import { BIND_ACTIONS, getBinds, setBind, resetBinds, onBindsChange, codeLabel, keyText, isKeyTok, nowKey, josa } from './input.js';
import { eul } from '../../shared/josa.js';

const R = (s) => s.split(' ').map((c) => (/^\d$/.test(c) ? `Digit${c}` : /^[A-Z]$/.test(c) ? `Key${c}` : c));
const ROWS = [
  R('Backquote 1 2 3 4 5 6 7 8 9 0 Minus Equal'),
  R('Q W E R T Y U I O P BracketLeft BracketRight Backslash'),
  R('A S D F G H J K L Semicolon Quote'),
  R('Z X C V B N M Comma Period Slash'),
  ['Space'],
];
const SIDE = [['Insert', 'Home', 'PageUp'], ['Delete', 'End', 'PageDown']];
const LOCKED = { Digit1: '먹기·몸짓', Digit2: '먹기·몸짓', Digit3: '먹기·몸짓', Digit4: '먹기·몸짓' }; // 1~4 소모품 칸 먹기 · Ctrl+1~4 감정 표현
const label = codeLabel;

export function createKeyset(panel) {
  let held = null; // 눌러서 집은 행동
  const body = panel.querySelector('.ks-body'); // 다시 그리는 곳 (제목·조작키 설명은 그대로)

  function render() {
    const binds = getBinds();
    const key = (c) => {
      const a = binds[c];
      const cls = ['ks-key', c === 'Space' ? 'space' : '', LOCKED[c] ? 'locked' : '', a ? 'set' : ''].join(' ');
      const body = LOCKED[c] ? `<small>${LOCKED[c]}</small>` : a ? `<i>${BIND_ACTIONS[a][0]}</i><small>${BIND_ACTIONS[a][1]}</small>` : '';
      return `<button type="button" class="${cls}" data-code="${c}" ${a ? 'draggable="true"' : ''}><b>${label(c)}</b>${body}</button>`;
    };
    const keysOf = (a) => Object.keys(binds).filter((c) => binds[c] === a).map(label).join(' ');
    body.innerHTML = `
      <div class="ks-board">
        <div class="ks-main">${ROWS.map((r) => `<div class="ks-row">${r.map(key).join('')}</div>`).join('')}</div>
        <div class="ks-side">${SIDE.map((r) => `<div class="ks-row">${r.map(key).join('')}</div>`).join('')}
          <div class="ks-arrows"><span>↑</span><span>← ↓ →</span><small>걷기</small></div></div>
      </div>
      <p class="ks-tip">${held ? `${eul(`<b>${BIND_ACTIONS[held][0]} ${BIND_ACTIONS[held][1]}</b>`)} 놓을 키를 눌러요 · 아래 칸을 누르면 내려놓아요` : '키에 놓인 아이콘을 아래로 끌어내면 그 키가 비어요 · 1~4 소모품 먹기, Ctrl+1~4 몸짓, Enter 말하기는 바꿀 수 없어요'}</p>
      <div class="ks-pool">${Object.entries(BIND_ACTIONS).map(([a, [ico, nm]]) => `<button type="button" class="ks-act${held === a ? ' on' : ''}" data-act="${a}" draggable="true"><i>${ico}</i><small>${nm}</small><kbd>${keysOf(a)}</kbd></button>`).join('')}</div>
      <div class="ks-btns"><button type="button" data-ks="reset">기본값으로</button><button type="button" data-ks="close">닫기</button></div>`;
  }

  // 놓기: 다른 키에서 옮겨 왔으면 그 키는 비운다
  const place = (code, act, from) => {
    if (LOCKED[code]) return;
    if (from && from !== code) setBind(from, null);
    setBind(code, act);
  };

  panel.addEventListener('dragstart', (e) => {
    const k = e.target.closest('[data-code]');
    const a = e.target.closest('[data-act]');
    const data = k ? { act: getBinds()[k.dataset.code], from: k.dataset.code } : a ? { act: a.dataset.act } : null;
    if (!data?.act) return;
    e.dataTransfer.setData('text/plain', JSON.stringify(data));
    e.stopPropagation(); // 창 끌어 옮기기와 섞이지 않게
  });
  panel.addEventListener('dragover', (e) => { if (e.target.closest('[data-code], .ks-pool')) e.preventDefault(); });
  panel.addEventListener('drop', (e) => {
    e.preventDefault();
    let d;
    try { d = JSON.parse(e.dataTransfer.getData('text/plain')); } catch { return; }
    if (!BIND_ACTIONS[d?.act]) return;
    const k = e.target.closest('[data-code]');
    if (k) place(k.dataset.code, d.act, d.from);
    else if (e.target.closest('.ks-pool') && d.from) setBind(d.from, null); // 키에서 끌어내 빼기
  });
  panel.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) { if (held && e.target.closest('.ks-pool')) { held = null; render(); } return; }
    if (btn.dataset.ks === 'close') { panel.classList.add('hidden'); held = null; return; }
    if (btn.dataset.ks === 'reset') { held = null; resetBinds(); return; }
    if (btn.dataset.act) { held = held === btn.dataset.act ? null : btn.dataset.act; render(); return; }
    const code = btn.dataset.code;
    if (!code || LOCKED[code]) return;
    if (held) { const a = held; held = null; place(code, a); return; }
    const a = getBinds()[code];
    if (a) { held = a; setBind(code, null); } // 키에 놓인 것을 집어 든다
  });

  onBindsChange(() => { if (!panel.classList.contains('hidden')) render(); });
  return {
    toggle() {
      held = null;
      if (panel.classList.toggle('hidden')) return;
      render();
    },
  };
}

// 알림·창 글 속의 기본 키 글자 ("X를 눌러", "<b>T</b> 키", "(I)")를 지금 키로 바꿔 보인다: 그 안에 글이 새로 그려질 때마다
const fixText = (t) => {
  const v = t.data;
  const whole = isKeyTok(v.trim()) && /^(B|KBD|SMALL|BUTTON)$/.test(t.parentNode?.nodeName); // <b>X</b> 처럼 키 글자만 든 칸
  const w = whole ? v.replace(v.trim(), nowKey(v.trim())) : keyText(v);
  if (w === v) return;
  t.data = w;
  // '<b>X</b>를' 처럼 조사가 다음 글 조각에 있으면 그것도 새 키에 맞춘다
  const next = whole && t.parentNode.nextSibling;
  const m = next?.nodeType === 3 && next.data.match(/^(를|을|으로|로)/);
  if (m) next.data = josa(w.trim(), m[1]) + next.data.slice(m[1].length);
};
const fixTree = (n) => {
  if (n.nodeType === 3) { fixText(n); return; }
  if (n.nodeType !== 1) return;
  const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) fixText(t);
};
export function watchKeyText(roots) {
  const ob = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') fixText(m.target);
      else for (const n of m.addedNodes) fixTree(n);
    }
    ob.takeRecords(); // 방금 바꾼 것은 다시 보지 않는다 (X↔G 처럼 맞바꾼 키가 되돌아가지 않게)
  });
  for (const r of roots) if (r) { ob.observe(r, { childList: true, subtree: true, characterData: true }); fixTree(r); }
}
