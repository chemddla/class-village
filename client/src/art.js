// 미술관 화면: 이젤 창 (내 그림 · 그리기 · 사진 올리기 · 내리기) · 그림판 (붓 · 지우개 · 채우기 · 되돌리기) · 그림 크게 보기 (◀ ▶ 로 넘김 · 좋아요 · 댓글) · 이번 주 그림
// 그림은 ART_W × ART_H JPEG 데이터 주소로 줄여 서버에 artPut (shared/gallery.js · server/gallery.js)
import { ART_W, ART_H, ART_MAX, TALK_MAX, hangOrder } from '../../shared/gallery.js';
import { GALLERY_FRAMES } from '../../shared/house.js';
import { ICO } from './icons.js';
import { askBox } from './ask.js';

const S = 2; // 그림판은 두 배로 그리고 걸 때 줄인다 (선이 덜 거칠게)
const COLORS = ['#222222', '#ffffff', '#e84a4a', '#f39a3a', '#f5d03c', '#7cc85a', '#2f9a4a', '#5ac8e8', '#3a6ae0', '#8a5ad0', '#f29ac0', '#9a6a40'];
const SIZES = [4, 10, 22];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ── 이젤 창 (상점 창 자리) ──
export function renderArtPanel(el, { gallery, mine, lv, onDraw, onPhoto, onDel }) {
  const me = gallery && mine ? gallery[mine] : null, n = gallery ? Object.keys(gallery).length : 0;
  el.innerHTML = `<h3>미술관 Lv${lv} <small>내 그림 한 장을 벽 액자에 걸어요 · 걸린 그림 <b>${gallery ? n : '…'} / ${GALLERY_FRAMES.length}</b></small></h3>
    ${me ? `<img class="art-mine" alt="내 그림" src="${esc(me.img)}"><p class="inv-help">지금 걸린 내 그림이에요 (좋아요 ${me.like.length} · 댓글 ${me.say.length}). 새로 걸거나 고쳐 걸면 이 그림과 바뀌고, 좋아요와 댓글도 새로 시작해요</p>` : '<p class="inv-help">아직 건 그림이 없어요. 직접 그리거나, 종이에 그린 그림을 사진으로 찍어 올려요</p>'}
    <div class="art-btns">
      <button data-art="draw">${ICO.brush}<span>${me ? '새로 그리기' : '그림 그리기'}</span></button>
      ${me ? `<button data-art="edit">${ICO.palette}<span>내 그림 고치기</span></button>` : ''}
      <button data-art="photo">${ICO.image}<span>사진 올리기</span></button>
      ${me ? `<button data-art="del" class="bad">${ICO.trash}<span>내리기</span></button>` : ''}
    </div>`;
  const on = { draw: () => onDraw(null), edit: () => onDraw(me.img), photo: onPhoto, del: async () => { if (await askBox('벽에 건 내 그림을 내릴까요?', { title: '그림 내리기', yes: '내리기', no: '그대로 두기' })) onDel(); } };
  for (const b of el.querySelectorAll('button[data-art]')) b.onclick = on[b.dataset.art];
}

// ── 사진 고르기: 4:3 가운데를 잘라 그림판 크기로 (다 읽으면 cb(그림 캔버스)) ──
export function pickPhoto(cb) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = ART_W * S; cv.height = ART_H * S;
      const g = cv.getContext('2d'), k = Math.max(cv.width / img.width, cv.height / img.height);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, (cv.width - img.width * k) / 2, (cv.height - img.height * k) / 2, img.width * k, img.height * k);
      URL.revokeObjectURL(url);
      cb(cv);
    };
    img.onerror = () => { URL.revokeObjectURL(url); alert('이 사진은 열 수 없어요. 다른 사진을 골라 봐요'); };
    img.src = url;
  };
  input.click();
}

// 그림판 캔버스 → 걸 그림 (ART_W × ART_H JPEG, 너무 크면 화질을 낮춘다)
function toArt(cv) {
  const out = document.createElement('canvas');
  out.width = ART_W; out.height = ART_H;
  const g = out.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(cv, 0, 0, ART_W, ART_H);
  for (const q of [0.88, 0.78, 0.65, 0.5, 0.35]) { const url = out.toDataURL('image/jpeg', q); if (url.length <= ART_MAX) return url; }
  return null;
}

// 열린 창 하나 (그림판 · 크게 보기): 게임 키가 눌리지 않게 막고, Esc 로 닫는다
let modal = null;
function openModal(html, onKey) {
  closeModal();
  const el = document.createElement('div');
  el.id = 'art-modal';
  el.innerHTML = `<div class="art-box card">${html}</div>`;
  document.body.append(el);
  const key = (e) => {
    if (e.target instanceof HTMLInputElement || document.querySelector('.ask-back')) return; // 확인 창(askBox)이 떠 있으면 그 창이 키를 받는다
    e.stopPropagation();
    if (e.type === 'keydown' && e.key === 'Escape') closeModal();
    else if (e.type === 'keydown') onKey?.(e);
  };
  window.addEventListener('keydown', key, true);
  window.addEventListener('keyup', key, true);
  modal = { el, off: () => { window.removeEventListener('keydown', key, true); window.removeEventListener('keyup', key, true); } };
  return el;
}
export function closeModal() {
  if (!modal) return;
  modal.off();
  modal.el.remove();
  modal = null;
}

// ── 그림판: start 는 처음 그림 (데이터 주소 · 캔버스 · 없으면 흰 종이) · 다 그리면 onHang(그림 데이터 주소) ──
export function openDrawer(start, onHang) {
  const el = openModal(`<h3>그림 그리기 <small>다 그리면 '벽에 걸기'를 눌러요</small></h3>
    <canvas class="art-canvas" width="${ART_W * S}" height="${ART_H * S}"></canvas>
    <div class="art-tools">
      <div class="art-colors">${COLORS.map((c, i) => `<button data-c="${i}" style="background:${c}" aria-label="색 ${i + 1}"></button>`).join('')}</div>
      <div class="art-row">
        ${SIZES.map((s, i) => `<button data-s="${i}" class="art-size" aria-label="굵기 ${i + 1}"><i style="width:${4 + i * 6}px;height:${4 + i * 6}px"></i></button>`).join('')}
        <button data-t="brush">${ICO.brush}<span>붓</span></button>
        <button data-t="fill">${ICO.bucket}<span>채우기</span></button>
        <button data-t="eraser">${ICO.eraser}<span>지우개</span></button>
        <button data-a="undo">${ICO.undo}<span>되돌리기</span></button>
        <button data-a="clear">${ICO.trash}<span>새 종이</span></button>
        <button data-a="photo">${ICO.image}<span>사진 넣기</span></button>
      </div>
      <div class="art-row art-end"><button data-a="close">닫기</button><button data-a="hang" class="main">벽에 걸기</button></div>
    </div>`, (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') undo(); });
  const cv = el.querySelector('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  let color = 0, size = 1, tool = 'brush';
  const hist = [];
  const save = () => { hist.push(g.getImageData(0, 0, cv.width, cv.height)); if (hist.length > 25) hist.shift(); };
  const undo = () => { const h = hist.pop(); if (h) g.putImageData(h, 0, 0); };
  const paper = () => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); };
  const put = (src) => { paper(); g.drawImage(src, 0, 0, cv.width, cv.height); };
  paper();
  if (start instanceof HTMLCanvasElement) put(start);
  else if (typeof start === 'string') { const img = new Image(); img.onload = () => put(img); img.src = start; }
  const mark = () => {
    for (const b of el.querySelectorAll('[data-c]')) b.classList.toggle('on', Number(b.dataset.c) === color && tool !== 'eraser');
    for (const b of el.querySelectorAll('[data-s]')) b.classList.toggle('on', Number(b.dataset.s) === size);
    for (const b of el.querySelectorAll('[data-t]')) b.classList.toggle('on', b.dataset.t === tool);
  };
  mark();
  for (const b of el.querySelectorAll('[data-c]')) b.onclick = () => { color = Number(b.dataset.c); if (tool === 'eraser') tool = 'brush'; mark(); };
  for (const b of el.querySelectorAll('[data-s]')) b.onclick = () => { size = Number(b.dataset.s); if (tool === 'fill') tool = 'brush'; mark(); };
  for (const b of el.querySelectorAll('[data-t]')) b.onclick = () => { tool = b.dataset.t; mark(); };
  const acts = {
    undo,
    clear: () => { save(); paper(); },
    photo: () => pickPhoto((src) => { save(); put(src); }),
    close: async () => { if (hist.length && !(await askBox('그린 그림을 걸지 않고 닫을까요?\n그린 것은 사라져요.', { title: '그림판 닫기', yes: '닫기', no: '계속 그리기' }))) return; closeModal(); },
    hang: () => { const url = toArt(cv); if (!url) { alert('그림이 너무 복잡해서 걸 수 없어요. 조금 덜 칠해 봐요'); return; } onHang(url); },
  };
  for (const b of el.querySelectorAll('[data-a]')) b.onclick = acts[b.dataset.a];
  // 그리기 (마우스·손가락·펜 모두 pointer)
  const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height]; };
  let last = null;
  const stroke = (a, b) => {
    g.strokeStyle = tool === 'eraser' ? '#ffffff' : COLORS[color];
    g.lineWidth = SIZES[size] * S * (tool === 'eraser' ? 1.6 : 1);
    g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
  };
  cv.onpointerdown = (e) => {
    e.preventDefault();
    save();
    const p = at(e);
    if (tool === 'fill') { flood(g, Math.floor(p[0]), Math.floor(p[1]), COLORS[color]); return; }
    cv.setPointerCapture(e.pointerId);
    last = p;
    stroke(p, [p[0] + 0.01, p[1]]);
  };
  cv.onpointermove = (e) => { if (!last) return; const p = at(e); stroke(last, p); last = p; };
  cv.onpointerup = cv.onpointercancel = () => { last = null; };
}

// 채우기: 누른 곳과 비슷한 색으로 이어진 곳을 칠한다 (선 가장자리의 흐린 픽셀도 조금 먹게 너그럽게)
function flood(g, x0, y0, hex) {
  const { width: W, height: H } = g.canvas, im = g.getImageData(0, 0, W, H), d = im.data;
  const c = parseInt(hex.slice(1), 16), nr = c >> 16, ng = (c >> 8) & 255, nb = c & 255;
  const i0 = (y0 * W + x0) * 4, r0 = d[i0], g0 = d[i0 + 1], b0 = d[i0 + 2];
  if (Math.abs(r0 - nr) + Math.abs(g0 - ng) + Math.abs(b0 - nb) < 8) return;
  const near = (i) => Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) < 96;
  const seen = new Uint8Array(W * H), stack = [x0 + y0 * W];
  while (stack.length) {
    const p = stack.pop();
    if (seen[p]) continue;
    seen[p] = 1;
    const i = p * 4;
    if (!near(i)) continue;
    d[i] = nr; d[i + 1] = ng; d[i + 2] = nb; d[i + 3] = 255;
    const x = p % W;
    if (x > 0) stack.push(p - 1);
    if (x < W - 1) stack.push(p + 1);
    if (p >= W) stack.push(p - W);
    if (p < W * (H - 1)) stack.push(p + W);
  }
  g.putImageData(im, 0, 0);
}

// ── 크게 보기: 걸린 그림을 거는 차례대로 (at = 액자 번호) · ◀ ▶ (← → 키) 로 넘긴다 · 좋아요 · 댓글 ──
// gallery · mine 은 지금 값을 돌려주는 함수 (보는 동안 바뀐다: refreshViewer) · send(메시지, 내용)
export function openViewer({ gallery, mine, send }, at) {
  let key = hangOrder(gallery())[at]?.[0];
  if (key === undefined) return;
  const el = openModal(`<div class="art-view"><img alt=""><p></p>
    <div class="art-row"><button class="art-like"></button><span class="art-gap"></span><button data-v="-1" aria-label="앞 그림">◀</button><span class="art-count"></span><button data-v="1" aria-label="다음 그림">▶</button><button data-v="0">닫기</button></div>
    <ul class="art-talk"></ul>
    <form class="art-row"><input maxlength="${TALK_MAX}" placeholder="그림을 보고 느낀 점을 남겨 봐요" aria-label="댓글" autocomplete="off"><button>${ICO.send}<span>남기기</span></button></form></div>`,
  (e) => { if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); });
  const $ = (q) => el.querySelector(q), box = $('input'), likeBtn = $('.art-like'), img = $('img');
  const show = () => {
    const list = hangOrder(gallery()), i = list.findIndex(([k]) => k === key);
    if (i < 0) { closeModal(); return; } // 보던 그림이 내려갔다
    const [, e] = list[i], me = mine();
    if (img.src !== e.img) img.src = e.img;
    img.alt = `${e.n}의 그림`;
    $('p').textContent = `${e.n}의 그림`;
    $('.art-count').textContent = `${i + 1} / ${list.length}`;
    likeBtn.innerHTML = `${ICO.heart}<span>좋아요 ${e.like.length}</span>`;
    likeBtn.disabled = key === me; // 내 그림에는 못 누른다
    likeBtn.classList.toggle('on', e.like.includes(me));
    likeBtn.setAttribute('aria-pressed', e.like.includes(me));
    if (e.say.some((c) => c.k === me && c.s === box.value.trim())) box.value = ''; // 내 댓글이 달렸다
    $('.art-talk').innerHTML = e.say.length ? [...e.say].reverse().map((c) => `<li><b>${esc(c.n)}</b> <span>${esc(c.s)}</span>${c.k === me || key === me ? `<button data-k="${esc(c.k)}" data-at="${c.t}" aria-label="댓글 지우기">${ICO.trash}</button>` : ''}</li>`).join('') : '<li class="none">아직 댓글이 없어요. 첫 댓글을 남겨 봐요</li>';
    for (const b of el.querySelectorAll('[data-k]')) b.onclick = async () => { const at = key; if (await askBox('이 댓글을 지울까요?', { title: '댓글 지우기', yes: '지우기', no: '그대로 두기' })) send('artSayDel', [at, b.dataset.k, Number(b.dataset.at)]); };
  };
  const go = (k) => { const list = hangOrder(gallery()), i = list.findIndex(([o]) => o === key); key = list[(i + k + list.length) % list.length][0]; box.value = ''; show(); };
  for (const b of el.querySelectorAll('[data-v]')) b.onclick = () => (Number(b.dataset.v) ? go(Number(b.dataset.v)) : closeModal());
  likeBtn.onclick = () => send('artLike', key);
  $('form').onsubmit = (e) => { e.preventDefault(); if (box.value.trim()) send('artSay', [key, box.value.trim()]); };
  box.onkeydown = box.onkeyup = (e) => { e.stopPropagation(); if (e.type === 'keydown' && e.key === 'Escape') closeModal(); }; // 글 쓰는 동안 게임 키가 눌리지 않게
  el.onclick = (e) => { if (e.target === el) closeModal(); };
  modal.refresh = show;
  show();
}
export const refreshViewer = () => modal?.refresh?.();

// ── 이번 주 그림 전시대 앞: 크게 보기 (그 주에 뽑힌 그대로. 학생이 새 그림을 걸어도 바뀌지 않는다) ──
export function openBest(best) {
  const el = openModal(`<div class="art-view"><h3>${ICO.trophy} 이번 주 그림</h3><img alt="${esc(best.n)}의 그림" src="${esc(best.img)}">
    <p>${esc(best.n)}의 그림 <span class="art-count">지난주 좋아요 ${best.like}개로 1등</span></p>
    <div class="art-row art-end"><button>닫기</button></div></div>`);
  el.querySelector('button').onclick = closeModal;
  el.onclick = (e) => { if (e.target === el) closeModal(); };
}
