// 게임 안 확인 창: 브라우저 confirm() 대신 게임 창 모양으로 묻는다 (게임 화면 · 선생님 화면 모두)
// askBox(글, { yes, no, title, danger }) → Promise<boolean> (예: true · 아니요·닫기·바깥 누르기·Esc: false · Enter: 예)
// 모양은 여기에 함께 둔다 (style.css 를 안 쓰는 선생님 화면에서도 같은 모양)
import { ICO } from './icons.js';

const CSS = `
.ask-back { position: fixed; inset: 0; z-index: 90; display: flex; align-items: center; justify-content: center; padding: 12px; background: rgba(74, 59, 42, 0.3); }
.ask-box { position: relative; width: min(320px, 100%); padding: 16px 16px 14px; border-radius: 20px; background: #fffaf0; color: #4a3b2a;
  box-shadow: 0 6px 0 rgba(74, 59, 42, 0.15); font-family: 'Maplestory', inherit; font-weight: 700; text-align: center; }
.ask-box h3 { margin: 0 0 8px; padding: 0 26px; font-size: 15px; }
.ask-text { margin: 0 0 14px; font-size: 13px; line-height: 1.55; white-space: pre-line; }
.ask-btns { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
.ask-btns button { min-width: 88px; padding: 8px 14px; border: 0; border-radius: 10px; background: #ffd27a; color: #4a3b2a;
  font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; touch-action: manipulation; }
.ask-btns button:hover { filter: brightness(0.96); }
.ask-btns .ask-no { background: #efe5d2; }
.ask-btns .ask-yes.danger { background: #f59a8c; }
.ask-x { position: absolute; top: 8px; right: 8px; width: 26px; height: 26px; padding: 0; border: none; border-radius: 8px; background: #f3ead8;
  color: #4a3b2a; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.ask-x:hover { background: #e6d8bd; }
.ask-x svg { width: 16px; height: 16px; }
`;

let now = null; // 열려 있는 창 (한 번에 하나)

export function askBox(text, { yes = '네', no = '아니요', title = '', danger = false } = {}) {
  if (!document.getElementById('ask-css')) {
    const s = document.createElement('style');
    s.id = 'ask-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  now?.(false); // 앞의 창은 '아니요'로 닫는다
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'ask-back';
    const box = document.createElement('div');
    box.className = 'ask-box';
    box.setAttribute('role', 'dialog');
    box.innerHTML = `<button type="button" class="ask-x" aria-label="창 닫기">${ICO.x}</button>`
      + (title ? '<h3></h3>' : '')
      + `<p class="ask-text"></p><div class="ask-btns"><button type="button" class="ask-no"></button><button type="button" class="ask-yes${danger ? ' danger' : ''}"></button></div>`;
    if (title) box.querySelector('h3').textContent = title;
    box.querySelector('.ask-text').textContent = text;
    box.querySelector('.ask-yes').textContent = yes;
    box.querySelector('.ask-no').textContent = no;
    back.appendChild(box);
    document.body.appendChild(back);
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(true); }
      else if (e.key.length === 1 || e.key.startsWith('Arrow') || e.key === 'Tab') e.stopImmediatePropagation(); // 창이 떠 있는 동안 캐릭터·게임은 안 움직인다
    };
    function done(ok) {
      if (now !== done) return;
      now = null;
      removeEventListener('keydown', onKey, true);
      back.remove();
      resolve(ok);
    }
    now = done;
    addEventListener('keydown', onKey, true);
    box.querySelector('.ask-x').onclick = () => done(false);
    box.querySelector('.ask-no').onclick = () => done(false);
    box.querySelector('.ask-yes').onclick = () => done(true);
    back.addEventListener('pointerdown', (e) => { if (e.target === back) done(false); });
    box.querySelector('.ask-yes').focus();
  });
}
