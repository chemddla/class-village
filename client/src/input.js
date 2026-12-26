import { ei } from './emoji-icons.js';
import { ICO } from './icons.js';
// 조작: 화면 조이스틱(태블릿, 끝까지 밀면 달리기) + 방향키(컴퓨터, 같은 방향 두 번 연타 후 누르고 있으면 달리기. 활쏘기 대결장은 Shift 를 누른 채)
// Space 회피 구르기(방향키 쪽으로, 안 누르면 정면으로) · C 점프 · Ctrl+1~4 감정 표현 · 1~4 소모품 칸 먹기 · T 생활 도구(도끼·곡괭이·낚싯대·잠자리채·삽) 들기 · G 생활 행동(필요한 도구는 알아서 듦) · X 과일나무 흔들기·떨어진 과일 줍기 · V 카메라를 등 뒤로 · I 인벤토리 · B 도감 · Z 공격(꾹 누르면 연속, 활은 누르면 조준·떼면 발사) · Q·W·E·R·A·S·D·F 스킬 칸 여덟 (K 스킬 창에서 넣음) · K 스킬 창 · J 퀘스트 창 · H 고양이와 이야기 · M 큰 지도 · 마우스 왼쪽 끌기 시점 돌리기 · 휠 확대/축소
// 활쏘기 대결장: W·A·S·D 이동 · 마우스나 방향키로 둘러보기 · 마우스 왼쪽 클릭이나 Z 쏘기 · Space 점프 · Ctrl 꾹 앉기 · Esc 메뉴
const JOY_RADIUS = 58; // 손잡이가 움직일 수 있는 최대 거리(px)
const RUN_AT = 0.8; // 이만큼 이상 밀면 달리기

// 키 → 행동 이름 기본값 (화면 버튼은 data-key 로 이 기본 배치의 행동을 한다: 키를 바꿔도 버튼은 그대로)
const DEFAULT_KEYS = {
  KeyC: 'jump', Space: 'dodge', KeyT: 'lifeTool', KeyG: 'life', KeyX: 'pick', KeyI: 'inv', KeyB: 'dex', KeyU: 'info', KeyZ: 'attack', KeyV: 'behind',
  KeyQ: 'skill1', KeyW: 'skill2', KeyE: 'skill3', KeyR: 'skill4', KeyA: 'skill5', KeyS: 'skill6', KeyD: 'skill7', KeyF: 'skill8', KeyK: 'skills', KeyJ: 'quests', KeyM: 'map', KeyH: 'talk',
  KeyP: 'party', KeyO: 'equip', KeyL: 'look', KeyN: 'progress', Backslash: 'unstuck', // Party · Outfit · Look · News(마을 소식)
};
// 감정 표현 (Ctrl+숫자) 은 바꿀 수 없다
const EMOTE_KEYS = {
  Digit1: 'emote1', Digit2: 'emote2', Digit3: 'emote3', Digit4: 'emote4',
  Numpad1: 'emote1', Numpad2: 'emote2', Numpad3: 'emote3', Numpad4: 'emote4',
};
// 키 설정 창에 놓을 수 있는 행동 (그림 · 이름)
export const BIND_ACTIONS = {
  attack: [ei('⚔'), '공격'], jump: [ei('⤴'), '점프'], dodge: [ei('💨'), '구르기'], pick: [ei('🌳'), '흔들기·줍기'], lifeTool: [ei('🪓'), '도구 바꾸기'], life: [ei('✋'), '도구 쓰기'], behind: [ei('🎥'), '시점'],
  talk: [ICO.talk, '이야기하기'],
  inv: [ei('🎒'), '가방'], dex: [ei('📖'), '도감'], info: [ei('🙂'), '내 정보'], skills: [ei('✨'), '스킬 창'], quests: [ei('📜'), '퀘스트'], map: [ei('🗺'), '큰 지도'],
  equip: [ei('🛡'), '장비'], party: [ei('🤝'), '파티'], look: [ei('🎨'), '꾸미기'], progress: [ei('📊'), '진행상황'], unstuck: [ei('🆘'), '끼임 탈출'],
  skill1: ['<b>1</b>', '스킬 1'], skill2: ['<b>2</b>', '스킬 2'], skill3: ['<b>3</b>', '스킬 3'], skill4: ['<b>4</b>', '스킬 4'],
  skill5: ['<b>5</b>', '스킬 5'], skill6: ['<b>6</b>', '스킬 6'], skill7: ['<b>7</b>', '스킬 7'], skill8: ['<b>8</b>', '스킬 8'],
};
const BIND_STORE = 'keyBinds';
// 내 키 배치 (이 컴퓨터에 저장). 한 행동을 여러 키에 둘 수 있다
let binds = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(BIND_STORE));
    if (v && typeof v === 'object') {
      const b = Object.fromEntries(Object.entries(v).filter(([c, a]) => BIND_ACTIONS[a] && !EMOTE_KEYS[c]));
      // 2026-12-15 에 새로 생긴 행동 (장비·파티·꾸미기·진행상황·끼임 탈출)과 12-24 의 이야기하기: 그 전에 저장한 배치에도 기본 키가 비어 있으면 넣어 준다
      // shortcut: 일부러 뺀 이 여섯도 다시 들어옴, 그게 문제 되면 저장에 판 번호를 둔다
      if (b.KeyP === 'info' && !Object.values(b).includes('party') && !b.KeyU) { b.KeyU = 'info'; b.KeyP = 'party'; } // 같은 날 P 가 내 정보에서 파티로 바뀜
      for (const [c, a] of Object.entries(DEFAULT_KEYS)) if (['equip', 'party', 'look', 'progress', 'unstuck', 'talk'].includes(a) && !b[c] && !Object.values(b).includes(a)) b[c] = a;
      return b;
    }
  } catch { /* 망가진 값은 기본으로 */ }
  return { ...DEFAULT_KEYS };
})();
let ACTION_KEYS = { ...binds, ...EMOTE_KEYS };
const bindListeners = [];
export const getBinds = () => ({ ...binds });
// 키 하나에 행동을 놓거나 (action 이 null 이면) 비운다
export function setBind(code, action) {
  if (EMOTE_KEYS[code]) return;
  if (action) binds[code] = action; else delete binds[code];
  ACTION_KEYS = { ...binds, ...EMOTE_KEYS };
  localStorage.setItem(BIND_STORE, JSON.stringify(binds));
  for (const f of bindListeners) f();
}
export function resetBinds() { binds = {}; for (const [c, a] of Object.entries(DEFAULT_KEYS)) setBind(c, a); }
export const onBindsChange = (f) => bindListeners.push(f);
// e.code → 화면에 보일 글자 (KeyJ → J, Digit5 → 5, Space → Space)
const CODE_NAMES = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Insert: 'Ins', Delete: 'Del', PageUp: 'PgUp', PageDown: 'PgDn' };
export const codeLabel = (code) => CODE_NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
// 그 행동을 놓은 키 글자 (여럿이면 첫 키, 없으면 null)
export const keyLabel = (action) => { const c = Object.keys(binds).find((k) => binds[k] === action); return c ? codeLabel(c) : null; };

// 글 속의 기본 키 글자를 지금 키로 바꾼다 ("X를 눌러" → "H를 눌러"). 키로 읽히는 자리만: 뒤에 를·을·로·키·")"·"!" 가 붙거나
// "(I)" 처럼 괄호 안, 버튼 글 맨 앞 ("X 잡기"). "X 자로" · "100 C" · "돈(C)" 같은 것은 그대로
const KEY_TOK = '(Space|[CTGXIBPZVQWERASDFKJMUOLNH])';
const KEY_RE = new RegExp(`(?<![A-Za-z0-9_])(?<!돈\\()(?<!\\d )${KEY_TOK}(?![A-Za-z0-9_])(?:(를|을|으로|로)|(?= 키| 퀘스트 창| 칸이|\\)|!))|^${KEY_TOK}(?= (?!자)[가-힣])`, 'g');
export const nowKey = (tok) => { const a = DEFAULT_KEYS[tok === 'Space' ? tok : `Key${tok}`]; return a ? keyLabel(a) ?? '키 없음' : tok; };
// 키 이름을 읽은 소리의 받침에 맞춘 조사 (엘·알·일·칠·팔은 ㄹ 받침이라 '을'·'로', 엠·엔·홈 같은 받침은 '을'·'으로')
const BATCHIM = { L: 'ㄹ', R: 'ㄹ', 1: 'ㄹ', 7: 'ㄹ', 8: 'ㄹ', '=': 'ㄹ', M: 1, N: 1, 0: 1, 3: 1, 6: 1, '`': 1, ';': 1, Home: 1, PgUp: 1, PgDn: 1, '키 없음': 1 };
export const josa = (label, p) => {
  const b = BATCHIM[label];
  return p === '를' || p === '을' ? (b ? '을' : '를') : b && b !== 'ㄹ' ? '으로' : '로';
};
export const keyText = (s) => s.replace(KEY_RE, (m, a, p, b) => { const k = nowKey(a ?? b); return p ? k + josa(k, p) : k; });
export const isKeyTok = (s) => new RegExp(`^${KEY_TOK}$`).test(s);
// 감정 표현은 Ctrl 을 누른 채 숫자를 눌러야 나온다 (숫자만 누르면 아무 일 없음)
const isEmote = (name) => name.startsWith('emote');
// 키보드로 누른 키가 어떤 행동인지: Ctrl 조합이 맞지 않으면 없음
// 숫자 키 1~4 (Ctrl 없이): 소모품 칸 먹기 (main.js 생활 도구 칸 옆 1~4 칸)
const USE_KEYS = { Digit1: 'use1', Digit2: 'use2', Digit3: 'use3', Digit4: 'use4', Numpad1: 'use1', Numpad2: 'use2', Numpad3: 'use3', Numpad4: 'use4' };
const keyAction = (e) => {
  if (!e.ctrlKey && !e.altKey && !e.metaKey && USE_KEYS[e.code]) return USE_KEYS[e.code];
  const name = ACTION_KEYS[e.code];
  if (!name) return null;
  return isEmote(name) === e.ctrlKey ? name : null;
};

export function createInput({ onAction, onOrbit, onZoom, onTap }) {
  const keys = new Set();
  const held = new Set(); // 누르고 있는 행동 키·화면 버튼 (꾹 누르면 연속 공격)
  const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const base = document.getElementById('joy-base');
  const knob = document.getElementById('joy-knob');
  let enabled = false;

  // ── 키보드 ──
  const KEYMAP = {
    ArrowUp: 'up', ArrowDown: 'down',
    ArrowLeft: 'left', ArrowRight: 'right',
  };
  // 마을: 같은 방향키를 빠르게 두 번 누르면 달리기 시작, 방향키를 하나라도 누르고 있는 동안 계속 달린다
  // 한 번이라도 멈추면(방향키를 다 떼거나, 맞선 키가 서로 지워 제자리) 바로 달리기가 풀린다
  // 활쏘기 대결장: Shift 를 누르고 있는 동안 방향키로 움직이면 달린다 (Shift 를 떼면 바로 걷기)
  // 대시 공격 뒤(stopRun)에는 Shift 나 방향키를 한 번 뗐다 눌러야 다시 달린다
  // 대결장(setFps): W·A·S·D 도 방향키로 쓰고 (그 키의 원래 행동은 끔), 마우스 왼쪽 누르기는 공격
  const WASD = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
  let fps = false;
  // 대결장: 방향키는 걷기가 아니라 둘러보기 (마우스 없이도 겨누게. 걷기는 WASD)
  const dirOf = (code) => (fps ? WASD[code] : KEYMAP[code]);
  const lookKeys = new Set();
  const TAP_MS = 300;
  let lastTap = { dir: null, t: 0 };
  let runDir = null;
  let shift = false;
  let runBlock = false;
  let noRun = false; // setNoRun
  const isShift = (code) => code === 'ShiftLeft' || code === 'ShiftRight';
  addEventListener('keydown', (e) => {
    if (isShift(e.code)) shift = true; // 대화 칸에서 눌러도 누른 상태는 따라간다
    if (!enabled) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return; // 대화 칸 등에 글자를 쓰는 중
    if (fps && KEYMAP[e.code]) { lookKeys.add(KEYMAP[e.code]); e.preventDefault(); return; }
    const dir = dirOf(e.code);
    if (dir) {
      const now = performance.now();
      keys.add(dir);
      shift = e.shiftKey;
      e.preventDefault();
      if (!e.repeat) {
        if (lastTap.dir === dir && now - lastTap.t < TAP_MS) { runDir = dir; lastTap.dir = null; }
        else lastTap = { dir, t: now };
      }
    }
    // 대결장: Ctrl 을 누른 채로도 R·Space 가 먹게 Ctrl 조합을 따지지 않는다 (감정 표현은 없음)
    let name = fps ? (WASD[e.code] || e.code === 'KeyC' || isEmote(ACTION_KEYS[e.code] ?? '') ? null : ACTION_KEYS[e.code] ?? null) : keyAction(e);
    if (fps && name === 'dodge') name = 'jump'; // 대결장: 스페이스바는 점프 (구르기 없음)
    if (fps && (e.code === 'ControlLeft' || e.code === 'ControlRight')) name = 'crouch'; // 대결장: Ctrl 을 꾹 누르는 동안 앉기 (새끼손가락이라 검지는 WASD 에 둔다)
    if (fps && e.ctrlKey) e.preventDefault(); // 앉은 채 누르는 Ctrl+R(새로 고침)·S·D 같은 브라우저 단축키 막기. Ctrl+W 는 막을 수 없어 main.js 가 나가기 전에 묻는다
    if (name) { held.add(name); if (!e.repeat) onAction(name); e.preventDefault(); } // Ctrl+숫자의 브라우저 탭 넘기기도 막는다
  });
  addEventListener('keyup', (e) => {
    lookKeys.delete(KEYMAP[e.code]);
    const dir = KEYMAP[e.code] ?? WASD[e.code]; // 누르는 동안 대결장을 드나들어도 떼면 풀리게
    if (dir) { keys.delete(dir); if (!keys.size) { runBlock = false; runDir = null; } } // 방향키를 다 뗐다 → 멈췄으니 달리기 풀림
    if (isShift(e.code)) { shift = false; runBlock = false; }
    if (ACTION_KEYS[e.code]) held.delete(ACTION_KEYS[e.code]);
    if (e.code === 'Space') held.delete('jump');
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') held.delete('crouch');
  });
  addEventListener('blur', () => { keys.clear(); held.clear(); lookKeys.clear(); shift = false; runBlock = false; runDir = null; });

  // ── 마우스: 왼쪽 버튼으로 끌면 시점 회전, 휠로 확대/축소 ──
  const canvas = document.getElementById('game');
  // 마우스 왼쪽 버튼은 시점 돌리기만 한다 (공격은 Z 키로만)
  const drag = { id: null, x: 0, y: 0, touch: false };
  // 손가락으로 둘러보기: 끈 만큼 시점을 돌린다. 대결장에서 시위를 당기는 동안(쏘기 단추)은 천천히 돌아 겨누기 쉽다
  const TOUCH_LOOK = 1.6, TOUCH_AIM = 0.8;
  const startLook = (e, touch) => { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.touch = touch; };
  const moveLook = (e) => {
    const k = !drag.touch || !fps ? 1 : held.has('attack') ? TOUCH_AIM : TOUCH_LOOK;
    onOrbit((e.clientX - drag.x) * k, (e.clientY - drag.y) * k);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  // 두 손가락으로 벌리기·오므리기: 확대·축소. 둘을 가까이에 거의 함께 대야 한다 (양손 엄지로 걷기 + 둘러보기와 헷갈리지 않게)
  const PINCH_MS = 220;
  const pinch = { a: null, b: null, d: 0 };
  const pinchGap = () => Math.max(20, Math.hypot(pinch.a.x - pinch.b.x, pinch.a.y - pinch.b.y));
  const first = { id: null, x: 0, y: 0, at: 0, moved: false }; // 먼저 댄 손가락 (콕 누르기 · 두 손가락 알아보기)
  const startPinch = (e) => {
    if (fps || first.id === null || first.moved || performance.now() - first.at > PINCH_MS) return false;
    if (Math.hypot(e.clientX - first.x, e.clientY - first.y) > Math.max(230, innerWidth * 0.45)) return false;
    pinch.a = { id: first.id, x: first.x, y: first.y };
    pinch.b = { id: e.pointerId, x: e.clientX, y: e.clientY };
    pinch.d = pinchGap();
    if (joy.id === first.id) dropJoy();
    if (drag.id === first.id) drag.id = null;
    first.id = null;
    canvas.setPointerCapture(e.pointerId);
    return true;
  };
  const dropJoy = () => { joy.id = null; joy.x = joy.y = 0; joy.noRun = false; base.classList.add('hidden'); };
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); onZoom(e.deltaY); }, { passive: false });

  // ── 떠 있는 조이스틱: 화면 왼쪽 아무 곳이나 누르면 그 자리에 생김 (터치·펜) ──
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      // 대결장: 왼쪽 누르기 = 쏘기 (둘러보기는 마우스 움직임). 마우스 잡기(main.js)가 안 되는 브라우저도 있어 잡혔든 아니든 늘 쏜다
      if (fps && e.button === 0) { if (enabled) { held.add('attack'); onAction('attack'); } return; }
      if (e.button !== 0 || drag.id !== null) return;
      startLook(e, false);
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (!enabled) return;
    if (pinch.a || startPinch(e)) return;
    if (joy.id === null && drag.id === null) Object.assign(first, { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), moved: false });
    // 화면 왼쪽은 걷기, 나머지(오른쪽 · 걷는 중에 댄 다른 손가락)는 끌어서 둘러보기. 대결장은 둘러볼 자리가 더 넓다
    if (joy.id !== null || e.clientX > innerWidth * (fps ? 0.45 : 0.6)) {
      if (fps) e.preventDefault(); // 뒤따라오는 가짜 마우스 움직임에 시점이 튀지 않게
      if (drag.id !== null) return;
      startLook(e, true);
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (fps) e.preventDefault();
    joy.id = e.pointerId;
    joy.ox = e.clientX;
    joy.oy = e.clientY;
    joy.x = joy.y = 0;
    base.style.left = `${joy.ox}px`;
    base.style.top = `${joy.oy}px`;
    knob.style.transform = 'translate(0px, 0px)';
    base.classList.remove('hidden');
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === first.id && Math.hypot(e.clientX - first.x, e.clientY - first.y) > 12) first.moved = true;
    const f = pinch.a && [pinch.a, pinch.b].find((p) => p.id === e.pointerId);
    if (f) {
      f.x = e.clientX;
      f.y = e.clientY;
      const d = pinchGap();
      onZoom(Math.log(pinch.d / d) / 0.0012); // main.js onZoom 의 빠르기를 되돌려, 벌린 만큼 그대로 커진다
      pinch.d = d;
      return;
    }
    if (e.pointerId === drag.id) {
      moveLook(e);
      return;
    }
    if (e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.ox;
    let dy = e.clientY - joy.oy;
    const d = Math.hypot(dx, dy);
    if (d > JOY_RADIUS) { dx *= JOY_RADIUS / d; dy *= JOY_RADIUS / d; }
    joy.x = dx / JOY_RADIUS;
    joy.y = dy / JOY_RADIUS;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const end = (e) => {
    if (e.pointerType === 'mouse') held.delete('attack');
    if (pinch.a && (e.pointerId === pinch.a.id || e.pointerId === pinch.b.id)) pinch.a = pinch.b = null;
    if (e.pointerId === first.id) {
      if (e.type === 'pointerup' && !fps && !first.moved && performance.now() - first.at < 300) onTap?.(e.clientX, e.clientY);
      first.id = null;
    }
    if (e.pointerId === drag.id) drag.id = null;
    if (e.pointerId !== joy.id) return;
    dropJoy();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  for (const b of document.querySelectorAll('[data-key], #actions .duel-btns [data-act], .touch-emotes [data-act]')) { // 대결장 단추에는 data-key 가 없어 눌러도 아무 일이 없던 것
    const name = b.dataset.act ?? DEFAULT_KEYS[b.dataset.key]; // data-act: 키 없이 행동 이름 바로 (대결장 버튼)
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (enabled) { held.add(name); onAction(name); } });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => held.delete(name));
    if (name !== 'attack') continue;
    // 대결장 쏘기 단추: 누른 채 밀면 시위를 당기면서 겨눈다 (떼면 쏜다)
    b.addEventListener('pointerdown', (e) => { if (fps && enabled && e.pointerType !== 'mouse' && drag.id === null) startLook(e, true); });
    b.addEventListener('pointermove', (e) => { if (e.pointerId === drag.id) moveLook(e); });
    for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, (e) => { if (e.pointerId === drag.id) drag.id = null; });
  }

  // iOS 확대 동작 막기
  for (const t of ['gesturestart', 'gesturechange', 'dblclick']) {
    document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  }
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    holding(name) { return enabled && held.has(name); },
    setFps(v) { if (fps !== v) { fps = v; keys.clear(); lookKeys.clear(); runDir = null; } },
    // 대결장 방향키 둘러보기: x 오른쪽+, y 아래쪽+ (-1·0·1)
    look() { return enabled ? { x: lookKeys.has('right') - lookKeys.has('left'), y: lookKeys.has('down') - lookKeys.has('up') } : { x: 0, y: 0 }; },
    // 달리기 막기 (마법사 2차 전직: 달리지 못하고 걷기만, 빨리 가려면 텔레포트). 두 번 눌러 달리기·조이스틱 끝까지 밀기 모두 걷기로
    setNoRun(v) { noRun = v; if (v) runDir = null; },
    stopRun() { runBlock = true; runDir = null; joy.noRun = joy.id !== null; }, // 대시 공격 뒤 걷기로: 스틱은 한 번 덜 밀었다가 다시 끝까지 밀어야 달린다
    enable(v) { enabled = v; if (!v) { keys.clear(); held.clear(); runDir = null; joy.id = null; joy.x = joy.y = 0; if (drag.touch) drag.id = null; pinch.a = pinch.b = null; first.id = null; base.classList.add('hidden'); } },
    // 화면 기준 이동 방향: x(오른쪽+), z(아래쪽+), 세기 0~1, 달리기 여부
    read() {
      let x = 0;
      let z = 0;
      let run = fps ? shift && !runBlock && keys.size > 0 : runDir !== null && keys.size > 0; // 대결장만 Shift 달리기
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) z -= 1;
      if (keys.has('down')) z += 1;
      let mag = Math.hypot(x, z);
      if (mag > 0) { x /= mag; z /= mag; mag = 1; }
      else if (keys.size) { runDir = null; run = false; } // 맞선 키를 함께 눌러 제자리에 섰다 → 달리기 풀림
      if (joy.id !== null) {
        const jm = Math.hypot(joy.x, joy.y);
        if (jm > 0.15) {
          x = joy.x / jm;
          z = joy.y / jm;
          mag = Math.min(1, jm);
          if (jm < RUN_AT) joy.noRun = false;
          run = run || (jm >= RUN_AT && !joy.noRun);
        }
      }
      if (noRun) run = false;
      return { x, z, mag, run };
    },
  };
}
