// 카페 (화면): 주문 창 · 테이블 위 잔·접시 · 펼친 책 · 앉아 있는 동안 아래 작은 창 (먹는 시간 · 책 읽기 · 같은 테이블 친구와 직접 쓰는 수다)
// 메뉴·시간·수다는 shared/cafe.js · 자리는 shared/house.js CAFE_SEATS · 서버는 server/cafe.js (Player.cf 시킨 메뉴 · Player.cb 책 읽는 중)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAFE_MENU, CAFE_BY_ID, CAFE_EAT_TIME, CAFE_BOOKS } from '../../shared/cafe.js';
import { CAFE_SEATS, CAFE_TABLES } from '../../shared/house.js';
import { CAFE_TERRACE } from '../../shared/world.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { foodSvg } from './item-icons.js';
import { ICO } from './icons.js';
import { fmtC } from './shop.js';
import { lvGa } from '../../shared/shop.js';
import { cafeSipU } from './villager/actions.js';
import { eul } from '../../shared/josa.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TABLES = [...CAFE_TABLES, ...CAFE_TERRACE.tables]; // CAFE_SEATS 의 t 번호 순서
const tableY = (seat) => (seat.out ? 0.79 : 0.87); // 테이블 윗면 높이 (테라스 데크 위 · 안 바닥 위)

// ── 주문 창 (카페 안 주문 계산대 · 바리스타 브숏에게 X) ──
export function renderCafePanel(el, { lv = 0, money = 0, cf = '', send }) {
  let h = `<h3>카페 Lv${lv} <small>가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  if (cf) h += `<p class="inv-help">${foodSvg(cf) ?? ''} ${eul(`<b>${esc(CAFE_BY_ID[cf]?.name ?? '')}</b>`)} 시켰어요. 빈 자리에 앉아 천천히 먹어요 (테라스 자리도 돼요)</p>`;
  else h += '<p class="inv-help">메뉴를 고르고 빈 테이블이나 테라스 의자에 <b>X</b>로 앉아요.<br>앉아 있는 동안 천천히 마시고 먹어요.</p>';
  for (const m of CAFE_MENU) {
    if (m.lv > lv + 1) continue; // 다음 레벨 것까지만 (잠금으로) 보여 준다
    if (m.lv > lv) { h += `<div class="shop-row owned"><div class="nm">${ICO.lock} ${esc(m.name)}</div><p class="note">카페가 ${lvGa(m.lv)} 되면 팔아요</p></div>`; continue; }
    const why = cf ? '먼저 다 먹어요' : money < m.price ? '돈이 모자라요' : '';
    h += `<div class="shop-row"><div class="nm">${foodSvg(m.id) ?? ''} ${esc(m.name)}<span class="pr">${fmtC(m.price)}</span></div>`
      + `<p class="note">${esc(m.note)}</p>`
      + `<div class="btns"><button type="button" data-order="${m.id}" ${why ? 'disabled' : ''}>주문하기</button>${why ? `<span class="note">${why}</span>` : ''}</div></div>`;
  }
  if (lv < 5) h += '<p class="inv-help">카페 레벨이 오르면 메뉴가 늘어나요. <b>건물 업그레이드</b> 탭에서 함께 레벨을 올려요.</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-order]')) b.onclick = () => send('cafeOrder', b.dataset.order);
}

// ── 테이블 위 잔·접시 · 펼친 책 (앉은 사람마다) ──
const M = vertexColorToon;
function dishMesh(id) {
  const m = CAFE_BY_ID[id], c = m?.color ?? 0xffffff, parts = [];
  const cyl = (rb, h, y, col, rt = rb, seg = 12) => paint(new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, y, 0), col);
  if (m?.kind === 'dessert') {
    parts.push(cyl(0.12, 0.015, 0.008, 0xffffff, 0.13, 16)); // 접시
    if (id === 'cookie') for (const [x, z] of [[-0.03, 0], [0.04, 0.02]]) parts.push(paint(new THREE.CylinderGeometry(0.045, 0.045, 0.015, 12).translate(x, 0.025 + (x > 0 ? 0.012 : 0), z), c));
    else if (id === 'waffle') parts.push(paint(new THREE.BoxGeometry(0.13, 0.025, 0.13).translate(0, 0.03, 0), c), paint(new THREE.BoxGeometry(0.035, 0.012, 0.035).translate(0, 0.05, 0), 0xfff3b0));
    else if (id === 'parfait') parts.push(cyl(0.02, 0.06, 0.04, 0xf4f0e6, 0.015, 8), cyl(0.03, 0.1, 0.12, c, 0.045, 10), paint(new THREE.SphereGeometry(0.035, 8, 6).translate(0, 0.18, 0), 0xffffff), paint(new THREE.SphereGeometry(0.018, 6, 4).translate(0, 0.215, 0), 0xe8384a));
    else if (id === 'muffin') parts.push(cyl(0.035, 0.05, 0.04, 0xf2c27a, 0.045, 10), paint(new THREE.SphereGeometry(0.05, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.065, 0), c));
    else parts.push(paint(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10, 1, false, 0, Math.PI / 2.5).translate(0, 0.04, 0), c), paint(new THREE.SphereGeometry(0.014, 6, 4).translate(0.02, 0.075, 0.03), 0xe8384a)); // 케이크 한 조각
  } else {
    const hot = id === 'cocoa';
    parts.push(cyl(0.035, 0.1, 0.05, hot ? 0xffffff : 0xe8f4f8, 0.042, 12), cyl(0.038, 0.012, hot ? 0.094 : 0.08, c, 0.038, 12));
    if (hot) parts.push(paint(new THREE.TorusGeometry(0.022, 0.007, 5, 8).translate(0.045, 0.055, 0), 0xffffff), cyl(0.06, 0.008, 0.004, 0xffffff, 0.06, 14)); // 손잡이 · 받침
    else parts.push(paint(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 5).rotateZ(0.2).translate(0.01, 0.13, 0), id === 'bubbleTea' ? 0x3a3a3a : 0xff7aa0)); // 빨대
    if (id === 'bubbleTea') for (let k = 0; k < 4; k++) parts.push(paint(new THREE.SphereGeometry(0.008, 5, 3).translate(Math.cos(k * 1.6) * 0.018, 0.015, Math.sin(k * 1.6) * 0.018), 0x3a2418));
  }
  return addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), M), 0.006);
}
// 디저트 한 입 (포크로 뜬 조각): 접시에서 입으로
function biteMesh(id) {
  const g = new THREE.SphereGeometry(0.028, 8, 6);
  return addOutline(new THREE.Mesh(paint(g.index ? g.toNonIndexed() : g, CAFE_BY_ID[id]?.color ?? 0xf2c27a), M), 0.006);
}
const ramp = (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)));
const fist = new THREE.Vector3();
function bookMesh(k) {
  const col = [0xe8584a, 0x4a8cff, 0x5fae46, 0xb66bff, 0xf2c94c, 0xff8a5a][k % 6], parts = [];
  for (const s of [-1, 1]) { // 펼친 두 쪽 (겉장 + 흰 속지), 가운데가 살짝 오목하게
    parts.push(paint(new THREE.BoxGeometry(0.12, 0.006, 0.16).translate(s * 0.06, 0, 0).rotateZ(-s * 0.18), col));
    parts.push(paint(new THREE.BoxGeometry(0.11, 0.008, 0.15).translate(s * 0.058, 0.006, 0).rotateZ(-s * 0.18), 0xfffaf0));
  }
  return addOutline(new THREE.Mesh(mergeGeometries(parts), M), 0.006);
}

export function createCafeTables(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const shown = new Map(); // 열쇠 (sid) → { dish, id, book, bk }
  return {
    // diners: [{ key, seat: 자리 번호, cf: 메뉴 id, cb: 책, char }] · 그 자리 테이블 위 (앉은 쪽 가장자리)에 잔·접시, 가슴 앞에 펼친 책
    update(diners) {
      const live = new Set();
      for (const d of diners) {
        live.add(d.key);
        let e = shown.get(d.key);
        if (!e) shown.set(d.key, (e = {}));
        const s = CAFE_SEATS[d.seat], [tx, tz] = TABLES[s.t];
        const ux = Math.sin(s.rot), uz = Math.cos(s.rot); // 앉은 사람이 보는 쪽 (테이블 쪽)
        if (d.cf !== e.id) { if (e.dish) group.remove(e.dish); if (e.bite) { group.remove(e.bite); e.bite = null; } e.id = d.cf; e.dish = d.cf ? dishMesh(d.cf) : null; if (e.dish) group.add(e.dish); }
        // 한 입 동작 (actions.js sitEat · sitDrink 와 같은 박자): 음료는 잔째 입으로 들어 기울이고, 디저트는 한 입만 입으로
        const cur = d.char.current, u = cur === 'sitEat' || cur === 'sitDrink' ? cafeSipU(d.char.time) : -1;
        const lift = u < 0 ? 0 : Math.min(ramp(u, 0, 0.17), 1 - ramp(u, 0.8, 0.97)); // 테이블 → 주먹 → 테이블
        if (lift > 0) d.char.villager.rig.handR.localToWorld(fist.set(0, -0.045, 0)); // 주먹 가운데 (character.js updateEatProp 과 같은 자리)
        if (e.dish) { // 테이블 가운데에서 앉은 쪽으로 0.14m (테라스는 나란히 앉아 옆으로도 비킨다)
          const side = s.out ? (s.z > tz ? 0.12 : -0.12) : 0;
          e.dish.position.set(tx - ux * 0.14, tableY(s), tz - uz * 0.14 + side);
          e.dish.rotation.set(0, 0, 0);
          if (lift > 0 && cur === 'sitDrink') {
            e.dish.position.lerp(fist.clone().setY(fist.y - 0.05).addScaledVector(new THREE.Vector3(ux, 0, uz), 0.03), lift); // 잔 가운데를 쥔다 · 얼굴에 묻히지 않게 조금 앞
            e.dish.rotation.set(0, s.rot, 0);
            e.dish.rotateX(-0.75 * Math.min(ramp(u, 0.15, 0.32), 1 - ramp(u, 0.66, 0.8))); // 입 쪽으로 기울여 홀짝
          }
        }
        const biting = lift > 0 && cur === 'sitEat' && e.dish && u < 0.7; // 베어 물면(0.7) 한 입이 없어진다
        if (biting && !e.bite) { e.bite = biteMesh(d.cf); group.add(e.bite); }
        if (e.bite) {
          e.bite.visible = biting;
          if (biting) e.bite.position.copy(e.dish.position).setY(e.dish.position.y + 0.06).lerp(fist.clone().addScaledVector(new THREE.Vector3(ux, 0, uz), 0.04), lift);
        }
        if (!!d.cb !== !!e.book) { if (e.book) { group.remove(e.book); e.book = null; } else { e.book = bookMesh(d.seat); group.add(e.book); } }
        if (e.book) { // 앉은 몸 앞 무릎 위쪽 (가슴 높이 조금 아래) · 얼굴 쪽으로 기울임
          e.book.position.set(d.char.x + ux * 0.28, (s.out ? 0.08 : 0.1) + 0.72, d.char.z + uz * 0.28);
          e.book.rotation.set(0, s.rot, 0);
          e.book.rotateX(-0.75);
        }
      }
      for (const [k, e] of shown) if (!live.has(k)) { if (e.dish) group.remove(e.dish); if (e.bite) group.remove(e.bite); if (e.book) group.remove(e.book); shown.delete(k); }
    },
  };
}

// ── 앉아 있는 동안 화면 아래 작은 창: 먹는 중 (남은 시간 막대) · 책 읽기/덮기 · 같은 테이블 친구가 있으면 학생끼리 직접 쓰는 수다 ──
// 수다는 보통 채팅과 같은 길(서버 'say': 금지어·도배 막기·기록)로 보내고, 이 창에는 나와 같은 테이블 친구가 한 말만 모아 보여 준다
const TALK_KEEP = 6; // 창에 남겨 두는 수다 줄 수
export function createCafeBar({ onBook, onTalk, onFocus }) {
  const el = document.createElement('div');
  el.id = 'cafe-bar';
  el.className = 'hidden';
  el.innerHTML = '<div class="cafe-eat"></div><button type="button" data-book="1"></button><div class="cafe-note cafe-read"></div>'
    + '<div class="cafe-talk hidden"><div class="cafe-note cafe-mates"></div><div class="cafe-log"></div>'
    + '<form class="cafe-say"><input type="text" maxlength="60" placeholder="같은 테이블 친구에게 말하기" autocomplete="off" enterkeyhint="send"><button type="submit">보내기</button></form></div>';
  document.body.append(el);
  const $ = (q) => el.querySelector(q);
  const eat = $('.cafe-eat'), book = $('[data-book]'), read = $('.cafe-read'), talk = $('.cafe-talk'), matesEl = $('.cafe-mates'), log = $('.cafe-log'), form = $('.cafe-say'), box = form.querySelector('input');
  book.onclick = () => onBook();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = box.value.trim();
    if (text) onTalk(text);
    box.value = '';
  });
  box.addEventListener('focus', () => onFocus?.(true)); // 쓰는 동안 캐릭터가 움직이지 않게 (보통 채팅 칸과 같이)
  box.addEventListener('blur', () => onFocus?.(false));
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') box.blur(); });
  let key = '';
  return {
    // st: null 이면 숨김 (일어나면 수다 기록도 지운다) · { cf, left: 남은 초, cb, book: 책 제목, mates: 같은 테이블 친구 이름 [] }
    set(st) {
      el.classList.toggle('hidden', !st);
      if (!st) { if (key) { key = ''; log.replaceChildren(); box.value = ''; box.blur(); } return; }
      const k = `${st.cf}|${Math.ceil(st.left)}|${st.cb}|${st.mates.join(',')}`;
      if (k === key) return;
      key = k;
      const m = CAFE_BY_ID[st.cf];
      eat.innerHTML = m ? `${foodSvg(m.id) ?? ''}<span>${esc(m.name)} ${st.left > 0 ? '냠냠…' : '다 먹었어요!'}</span><i style="--k:${Math.max(0, Math.min(1, 1 - st.left / CAFE_EAT_TIME))}"></i>`
        : '<span>계산대에서 주문하면 여기서 먹어요</span>';
      book.innerHTML = `${ICO.book}${st.cb ? '책 덮기' : '책 읽기'}`;
      read.textContent = st.cb ? `《${st.book}》 읽는 중…` : '';
      read.classList.toggle('hidden', !st.cb);
      talk.classList.toggle('hidden', !st.mates.length);
      if (!st.mates.length && document.activeElement === box) box.blur();
      matesEl.textContent = st.mates.length ? `${st.mates.join(', ')}와(과) 같은 테이블 · 수다 떨기` : '';
    },
    // 같은 테이블에서 나온 말 한 줄 (나 · 친구)
    heard(name, text, mine) {
      const p = document.createElement('p');
      if (mine) p.className = 'me';
      p.append(Object.assign(document.createElement('b'), { textContent: name }), document.createTextNode(` ${text}`));
      log.append(p);
      while (log.children.length > TALK_KEEP) log.firstChild.remove();
      log.scrollTop = log.scrollHeight;
    },
  };
}
export const bookTitle = (seat) => CAFE_BOOKS[seat % CAFE_BOOKS.length];
