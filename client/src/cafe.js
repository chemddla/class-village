// 카페 (화면): 주문 창 · 테이블 위 잔·접시 · 펼친 책 · 앉아 있는 동안 아래 작은 창 (먹는 시간 · 책 읽기 · 같은 테이블 친구와 직접 쓰는 수다)
// 메뉴·시간·수다는 shared/cafe.js · 자리는 shared/house.js CAFE_SEATS · 서버는 server/cafe.js (Player.cf 시킨 메뉴 · Player.cb 책 읽는 중)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAFE_MENU, CAFE_BY_ID, CAFE_EAT_TIME, CAFE_BOOKS } from '../../shared/cafe.js';
import { CAFE_SEATS, CAFE_TABLES } from '../../shared/house.js';
import { ANIM, CAFE_TERRACE, CAFE_DECK } from '../../shared/world.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { foodSvg } from './item-icons.js';
import { ICO } from './icons.js';
import { fmtC } from './shop.js';
import { lvGa } from '../../shared/shop.js';
import { CAFE_SIP, CAFE_PAGE, CAFE_BOOK_UP, cafeHold, cafeTip, cafeBite, cafeFlip } from './villager/actions.js';
import { CAFE_SEAT_H, CAFE_DISH_Y, CAFE_DISH_R } from './cafe-furniture.js';
import { eul, wa } from '../../shared/josa.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TABLES = [...CAFE_TABLES, ...CAFE_TERRACE.tables]; // CAFE_SEATS 의 t 번호 순서
const floorY = (seat) => (seat.out ? CAFE_DECK : 0.1); // 발 딛는 바닥 높이 (테라스 데크 · 카페 안 마루)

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
// 모형은 종류마다 한 번만 만들어 두고 나눠 쓴다 (주문·책 펴기를 할 때마다 새로 만들면 그래픽 메모리에 계속 쌓인다)
const molds = new Map();
function copyOf(key, make) {
  if (!molds.has(key)) molds.set(key, make());
  return molds.get(key).clone();
}
const dishMesh = (id) => copyOf(`잔:${id}`, () => makeDish(id));
const biteMesh = (id) => copyOf(`한입:${id}`, () => makeBite(id));
const bookMesh = (k) => copyOf(`책:${k % 6}`, () => makeBook(k));
function makeDish(id) {
  const m = CAFE_BY_ID[id], c = m?.color ?? 0xffffff, parts = [];
  const cyl = (rb, h, y, col, rt = rb, seg = 12) => paint(new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, y, 0), col);
  if (m?.kind === 'dessert') {
    parts.push(cyl(0.12, 0.015, 0.008, 0xffffff, 0.13, 16)); // 접시
    if (id === 'cookie') {
      for (const [x, y, z] of [[-0.03, 0.025, 0], [0.04, 0.037, 0.02]]) {
        parts.push(cyl(0.045, 0.015, 0, c, 0.045, 12).translate(x, y, z));
        for (const [a, r] of [[0.4, 0.026], [2.3, 0.028], [4.2, 0.024], [0, 0]]) parts.push(paint(new THREE.SphereGeometry(0.009, 6, 4).translate(x + Math.cos(a) * r, y + 0.008, z + Math.sin(a) * r), 0x5a3420)); // 초코칩
      }
    } else if (id === 'waffle') {
      parts.push(paint(new THREE.BoxGeometry(0.13, 0.018, 0.13).translate(0, 0.026, 0), 0xc98a3c));
      for (const k of [-1.5, -0.5, 0.5, 1.5]) parts.push(paint(new THREE.BoxGeometry(0.013, 0.014, 0.13).translate(k * 0.039, 0.036, 0), c), paint(new THREE.BoxGeometry(0.13, 0.014, 0.013).translate(0, 0.036, k * 0.039), c)); // 격자 무늬
      parts.push(paint(new THREE.BoxGeometry(0.035, 0.014, 0.035).rotateY(0.4).translate(0, 0.05, 0), 0xfff3b0)); // 버터
    } else if (id === 'parfait') parts.push(cyl(0.02, 0.06, 0.04, 0xf4f0e6, 0.015, 8), cyl(0.03, 0.1, 0.12, c, 0.045, 10), paint(new THREE.SphereGeometry(0.035, 8, 6).translate(0, 0.18, 0), 0xffffff), paint(new THREE.SphereGeometry(0.018, 6, 4).translate(0, 0.215, 0), 0xe8384a));
    else if (id === 'muffin') parts.push(cyl(0.035, 0.05, 0.04, 0xf2c27a, 0.045, 10), paint(new THREE.SphereGeometry(0.05, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.065, 0), c));
    else { // 케이크 한 조각: 뾰족한 끝이 먹는 사람 쪽 · 아래는 과자 바닥
      const cut = new THREE.Shape(), tip = 0.06, len = 0.12, half = 0.44;
      cut.moveTo(0, tip);
      cut.absarc(0, tip, len, -Math.PI / 2 - half, -Math.PI / 2 + half, false);
      cut.lineTo(0, tip);
      const layer = (y, h, col) => parts.push(paint(new THREE.ExtrudeGeometry(cut, { depth: h, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, y, 0), col));
      layer(0.015, 0.012, 0xb87a45);
      layer(0.027, 0.036, c);
      parts.push(paint(new THREE.SphereGeometry(0.016, 8, 6).translate(0, 0.072, 0.03), 0xe8384a));
    }
  } else {
    const hot = id === 'cocoa';
    if (hot) {
      parts.push(cyl(0.035, 0.1, 0.05, 0xffffff, 0.042, 12), cyl(0.038, 0.012, 0.096, c, 0.038, 12));
      parts.push(paint(new THREE.TorusGeometry(0.022, 0.007, 5, 8).translate(0.045, 0.055, 0), 0xffffff), cyl(0.06, 0.008, 0.004, 0xffffff, 0.06, 14)); // 손잡이 · 받침
    } else { // 유리잔: 음료 색이 밖에서 보이게 몸통을 음료로 채우고, 바닥과 빈 윗부분만 유리색
      parts.push(cyl(0.036, 0.012, 0.006, 0xe8f4f8, 0.036), cyl(0.0355, 0.07, 0.047, c, 0.0405));
      parts.push(paint(new THREE.LatheGeometry([[0.0405, 0.08], [0.042, 0.1], [0.037, 0.1], [0.036, 0.082]].map((p) => new THREE.Vector2(...p)), 12), 0xe8f4f8));
      parts.push(paint(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 5).rotateZ(0.2).translate(0.01, 0.13, 0), id === 'bubbleTea' ? 0x3a3a3a : 0xff7aa0)); // 빨대
      if (id === 'lemonade') parts.push(paint(new THREE.CylinderGeometry(0.022, 0.022, 0.007, 12).rotateX(Math.PI / 2).translate(-0.036, 0.1, 0), 0xffd23f)); // 잔에 꽂은 레몬
    }
    if (id === 'bubbleTea') for (let k = 0; k < 8; k++) parts.push(paint(new THREE.SphereGeometry(0.008, 5, 3).translate(Math.cos(k * 0.78) * 0.033, 0.02 + (k % 2) * 0.012, Math.sin(k * 0.78) * 0.033), 0x3a2418)); // 밖에서 비치는 펄
  }
  return addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), M), 0.006);
}
// 디저트 한 입 (포크로 뜬 조각): 접시에서 입으로
function makeBite(id) {
  const g = new THREE.SphereGeometry(0.036, 8, 6);
  return addOutline(new THREE.Mesh(paint(g.index ? g.toNonIndexed() : g, CAFE_BY_ID[id]?.color ?? 0xf2c27a), M), 0.006);
}
// 펼친 책: 겉장 + 볼록한 속지 두 쪽 (글줄 · 그림) + 넘어가는 책장. 가운데가 책등, 윗면(+y)이 읽는 면, +z 가 책 위쪽
const BOOK = { w: 0.145, d: 0.2 }; // 한 쪽 너비 · 위아래 길이
const ink = new THREE.MeshBasicMaterial({ color: 0x9a8a78 });
function pageBlock(s) { // 책등에서 볼록하게 솟았다가 바깥으로 내려오는 종이 묶음 (s: 1 오른쪽(+x) · -1 왼쪽)
  const h = new THREE.Shape(), w = BOOK.w - 0.008;
  h.moveTo(0, 0); h.quadraticCurveTo(0.03, 0.034, w * 0.55, 0.024); h.quadraticCurveTo(w * 0.85, 0.018, w, 0.012); h.lineTo(w, 0.004); h.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(h, { depth: BOOK.d - 0.014, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -(BOOK.d - 0.014) / 2);
  return s < 0 ? g.rotateY(Math.PI) : g;
}
function makeBook(k) {
  const col = [0xe8584a, 0x4a8cff, 0x5fae46, 0xb66bff, 0xf2c94c, 0xff8a5a][k % 6], parts = [];
  parts.push(paint(new THREE.BoxGeometry(BOOK.w * 2 + 0.012, 0.008, BOOK.d).translate(0, 0, 0), col));
  parts.push(paint(new THREE.CylinderGeometry(0.034, 0.034, 0.006, 16).translate(BOOK.w * 0.5, -0.005, 0), 0xfff3d6)); // 겉장 동그란 그림 자리
  for (const s of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.004, 0.014, 0.006, 4).rotateX(Math.PI / 2).translate(BOOK.w * 0.5 + s * 0.022, -0.005, 0.036), 0xfff3d6)); // 고양이 귀
  for (const s of [-1, 1]) parts.push(paint(pageBlock(s), 0xfffaf0));
  const g = new THREE.Group();
  g.add(addOutline(new THREE.Mesh(mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))), M), 0.006));
  const lines = [];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    if (s > 0 && i < 3) continue; // 한쪽 위는 그림
    lines.push(new THREE.PlaneGeometry(i === 5 ? 0.05 : 0.084, 0.006).rotateX(-Math.PI / 2).rotateZ(-s * 0.1).translate(s * 0.082 - (i === 5 ? -0.017 : 0), 0.0275, 0.068 - i * 0.026));
  }
  g.add(new THREE.Mesh(mergeGeometries(lines), ink));
  g.add(new THREE.Mesh(paint(new THREE.PlaneGeometry(0.08, 0.06).rotateX(-Math.PI / 2).rotateZ(-0.1).translate(0.082, 0.0275, 0.045), col), M));
  const leaf = new THREE.Mesh(paint(new THREE.BoxGeometry(BOOK.w - 0.012, 0.003, BOOK.d - 0.018).translate((BOOK.w - 0.012) / 2, 0, 0).toNonIndexed(), 0xfffdf6), M); // 넘어가는 책장 (책등이 축)
  leaf.position.y = 0.014;
  leaf.visible = false;
  g.add(leaf);
  leaf.name = '책장';
  return g;
}

// 카페 의자에 앉은 몸: 걸터앉은 자세의 엉덩이 밑(바닥에서 SIT_BUM)이 방석 윗면에 오게 몸을 올린다 (Character.ride · 안 올리면 엉덩이가 방석을 뚫는다)
const SIT_BUM = 0.37, CUSHION = 0.006; // 엉덩이 밑 높이 (m, actions.js sit 을 게임 크기로 잰 값) · 방석이 눌리는 깊이
const RIDE = { y: CAFE_SEAT_H - SIT_BUM - CUSHION, z: 0 };
const riding = new Set();
export function seatCafe(chars) { // chars: 지금 카페 의자에 앉아 있는 캐릭터들 (매 장면)
  for (const c of riding) if (!chars.includes(c)) { if (c.ride === RIDE) c.ride = null; riding.delete(c); }
  for (const c of chars) { c.ride = RIDE; riding.add(c); }
}
// 카페에 앉아 있는 동안의 동작 (main.js): 책을 펴면 읽고, 시킨 것이 있으면 읽는 사이사이 한 모금씩 · t: 앉은 뒤 흐른 초
const READ_SPAN = CAFE_BOOK_UP + CAFE_PAGE * 2;
export function cafeAnim(cf, cb, t) {
  const m = CAFE_BY_ID[cf], eat = !m ? 0 : m.kind !== 'drink' ? ANIM.SIT_EAT : cf === 'cocoa' ? ANIM.SIT_DRINK : ANIM.SIT_STRAW;
  if (!cb) return eat || ANIM.SIT;
  return eat && t % (READ_SPAN + CAFE_SIP) >= READ_SPAN ? eat : ANIM.SIT_READ;
}

const DISH_K = 1.5; // 잔·접시 크기 (두 손으로 감쌀 만하게)
const HALF = 0.136; // 책을 잡은 두 주먹 사이의 반 (m)
const GRIP = 0.065; // 잔 바닥에서 쥐는 자리까지 (m)
const vR = new THREE.Vector3(), vL = new THREE.Vector3(), mid = new THREE.Vector3(), off = new THREE.Vector3();
const qRest = new THREE.Quaternion(), qHeld = new THREE.Quaternion(), qx = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
export function createCafeTables(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const shown = new Map(); // 열쇠 (sid) → { dish, id, bite, book, bw }
  return {
    // diners: [{ key, seat: 자리 번호, cf: 메뉴 id, cb: 책, char }] · 앉은 쪽 깔개 위에 잔·접시, 읽을 때는 두 손에 펼친 책 (안 읽을 때는 잔 옆에 펴 둔다)
    update(diners, dt = 1 / 60) {
      const live = new Set();
      for (const d of diners) {
        live.add(d.key);
        let e = shown.get(d.key);
        if (!e) shown.set(d.key, (e = { bw: 0 }));
        const s = CAFE_SEATS[d.seat], [tx, tz] = TABLES[s.t], cur = d.char.current, sec = d.char.actSec, rig = d.char.villager.rig;
        const ux = Math.sin(s.rot), uz = Math.cos(s.rot), y = floorY(s) + CAFE_DISH_Y; // 앉은 사람이 보는 쪽 (테이블 쪽) · 깔개 윗면
        rig.handR.localToWorld(vR.set(0, -0.045, 0)); // 주먹 가운데 (character.js updateEatProp 과 같은 자리)
        rig.handL.localToWorld(vL.set(0, -0.045, 0));
        const flat = floorY(s) - d.char.root.position.y; // 캐릭터는 둥근 땅만큼 내려가 있고 잔·책은 셰이더가 내리므로, 손 자리를 평평한 땅 높이로 되돌린다 (두 번 내려가지 않게)
        vR.y += flat; vL.y += flat;
        mid.addVectors(vR, vL).multiplyScalar(0.5);
        qRest.setFromAxisAngle(Y, s.rot);
        if (d.cf !== e.id) { if (e.dish) group.remove(e.dish); if (e.bite) { group.remove(e.bite); e.bite = null; } e.id = d.cf; e.dish = d.cf ? dishMesh(d.cf) : null; if (e.dish) { e.dish.scale.setScalar(DISH_K); group.add(e.dish); } }
        if (e.dish) {
          e.dish.position.set(tx - ux * CAFE_DISH_R, y, tz - uz * CAFE_DISH_R);
          e.dish.quaternion.copy(qRest);
          const hold = cur === 'sitDrink' || cur === 'sitStraw' ? cafeHold(sec) : 0;
          if (hold > 0) { // 잔은 두 주먹 사이에 (쥔 자리를 축으로 입 쪽으로 기울인다)
            qHeld.copy(qRest).multiply(qx.setFromAxisAngle(X, cur === 'sitDrink' ? -0.7 * cafeTip(sec) : 0));
            e.dish.position.lerp(mid.clone().sub(off.set(0, GRIP, 0).applyQuaternion(qHeld)), hold);
            e.dish.quaternion.slerp(qHeld, hold);
          }
        }
        const bite = cur === 'sitEat' && e.dish ? cafeBite(sec) : -1; // 디저트 한 입: 접시 → 오른손 → 입
        if (bite >= 0 && !e.bite) { e.bite = biteMesh(d.cf); group.add(e.bite); }
        if (e.bite) {
          e.bite.visible = bite >= 0;
          if (bite >= 0) e.bite.position.copy(e.dish.position).setY(y + 0.05).lerp(off.set(-ux * 0.01, 0.055, -uz * 0.01).add(vR), bite);
        }
        if (d.cb && !e.book) { e.book = bookMesh(d.seat); e.bw = 0; group.add(e.book); } else if (!d.cb && e.book) { group.remove(e.book); e.book = null; }
        if (e.book) {
          const up = cur === 'sitRead' && sec > 0.55;
          e.bw = Math.max(0, Math.min(1, e.bw + (up ? dt : -dt) / 0.45));
          const w = e.bw * e.bw * (3 - 2 * e.bw), lx = uz, lz = -ux; // lx·lz: 앉은 사람의 왼쪽
          const side = e.dish ? 0.2 : 0; // 잔이 있으면 그 왼쪽에 펴 둔다
          e.book.position.set(tx - ux * (CAFE_DISH_R - 0.08) + lx * side, y + 0.006, tz - uz * (CAFE_DISH_R - 0.08) + lz * side);
          e.book.quaternion.copy(qRest);
          if (w > 0) {
            qHeld.copy(qRest).multiply(qx.setFromAxisAngle(X, -0.95)); // 읽는 면이 얼굴을 보게
            off.set(-lx, 0, -lz).multiplyScalar(HALF).add(vL); // 왼손이 받친 자리에서 책 가운데까지 (오른손이 책장을 넘겨도 책은 그대로)
            e.book.position.lerp(off.add(new THREE.Vector3(0, 0.012, 0.03).applyQuaternion(qHeld)), w);
            e.book.quaternion.slerp(qHeld, w);
          }
          const f = cur === 'sitRead' ? cafeFlip(sec) : -1, leaf = e.book.getObjectByName('책장');
          leaf.visible = f >= 0 && f < 1;
          if (leaf.visible) leaf.rotation.z = Math.PI - 0.12 - f * (Math.PI - 0.24); // 읽는 사람 오른쪽(-x)에서 왼쪽(+x)으로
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
      matesEl.textContent = st.mates.length ? `${wa(st.mates.join(', '))} 같은 테이블 · 수다 떨기` : '';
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
