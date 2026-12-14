// 우리 집 (화면): 가구 공방 작업대 창 · 마을에 서 있는 집 · 짓기 창. 규칙은 shared/house.js, 실제 만들기·짓기는 서버(server/home.js)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WOOD_BY_ID } from '../../shared/world.js';
import { MATS, countMat } from '../../shared/ages.js';
import { PARTS, FURNITURE, TREES, HOUSE_ITEMS, COLS, ROWS, craftCost, craftPrice, cannotCraft, cellAt, edgeAt, floors, cellOpen, houseItem, roomOrigin, HOLDS, putFurn, furnCells, doors, furnWorld, roomSize, roomDoorCells, FC, HOUSE_UP, HOUSE_LV_MAX, cannotUpHouse, houseUpPrice } from '../../shared/house.js';
import { makeLabel } from './label.js';
import { itemName, LACK } from '../../shared/shop.js';
import { fmtC } from './shop.js';
import { paint, vertexColorToon, litToon, addOutline } from './materials.js';
import { HOME_HOURS, openAt } from '../../shared/weather.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
export const treeColor = (tree) => hex(WOOD_BY_ID[tree].inner);
// 가방 칸에 쓰는 모양: { icon, color }
export function houseIcon(id) {
  const it = HOUSE_ITEMS[id];
  return it && { icon: it.def.icon, color: it.tree ? treeColor(it.tree) : undefined };
}
const treeName = (t) => WOOD_BY_ID[t].name.replace(' 목재', '');

// ── 공방 작업대 창 ── tree: 고른 나무 · setTree(나무) · lv: 가구 공방 레벨 · shop: 상점 레벨
export function renderFurnPanel(el, { bag, lv = 0, shop = 0, money = 0, tree, setTree, built = false, send }) {
  let h = `<h3>${lv ? `가구 공방 Lv${lv}` : '공방 작업대'} <small>집 부품과 가구를 만들어요</small></h3>`;
  if (!lv) h += '<p class="inv-help">가구 공방이 <b>Lv1</b>이 되면 집 부품을 만들 수 있어요.<br>가구 공방 표지판 앞에서 <b>X</b>를 눌러 친구들과 함께 지어요.</p>';
  else if (lv < 5) h += '<p class="inv-help">가구 공방 레벨이 오르면 만들 것이 늘어요.<br><b>내 집 터</b>도 넓어져요.</p>';
  h += '<div class="shop-tabs">' + TREES.map((t) => `<button type="button" data-tree="${t}" class="${t === tree ? 'on' : ''}" style="border-bottom:3px solid ${treeColor(t)}">${esc(treeName(t))}<br>${countMat(bag, t)}개</button>`).join('') + '</div>';
  h += '<p class="inv-help">위에서 고른 나무 색으로 만들어져요.</p><p class="inv-label">가방에 든 재료</p><div class="chips have">' + (['branch', 'stone', 'hardwood', 'oldwood', 'flower'].filter((m) => countMat(bag, m) > 0).map((m) => `<span>${esc(MATS[m].name)} ${countMat(bag, m)}</span>`).join('') || '<span>아직 없어요</span>') + (shop ? `<span class="c">${fmtC(money)}</span>` : '') + '</div>';
  const row = (def) => {
    const id = 'tree' in def.cost ? `${def.id}_${tree}` : def.id;
    const it = HOUSE_ITEMS[id];
    const have = bag.get(id) ?? 0;
    const opts = { bag, lv, shop, money, have };
    const why = cannotCraft(id, 1, opts);
    const price = craftPrice(id, shop);
    const cost = Object.entries(craftCost(id)).map(([m, k]) => `<span class="${countMat(bag, m) < k ? 'lack' : ''}">${esc(MATS[m].name)} ${k}</span>`).join('');
    const head = `<div class="nm">${def.icon} ${esc(it.name)}${have ? ` <small>가방 ${have}</small>` : ''}</div><div class="chips">${cost}${price ? `<span class="c">${fmtC(price)}</span>` : ''}</div>`;
    if (def.lv > lv) return `<div class="shop-row owned">${head}<p class="note">${esc(why)}</p></div>`;
    const five = !cannotCraft(id, 5, opts);
    return `<div class="shop-row">${head}<div class="btns"><button type="button" data-craft="${id}" data-n="1" ${why ? 'disabled' : ''}>만들기</button>`
      + `<button type="button" data-craft="${id}" data-n="5" ${five ? '' : 'disabled'}>5개</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
  };
  const byLv = (a, b) => a.lv - b.lv;
  h += '<p class="inv-label">집 부품</p>' + [...PARTS].sort(byLv).map(row).join('');
  h += '<p class="inv-label">가구</p>' + FURNITURE.filter((d) => !d.gift).sort(byLv).map(row).join('');
  if (!built) h += '<p class="inv-help">첫 오두막: 바닥 4 · 벽 7 · 문 1 · 풀 지붕 조각 4<br>다 만들면 내 집 터 앞에서 <b>X</b>로 지어요.</p>'; // 집을 지은 뒤에는 뺀다
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tree]')) b.onclick = () => setTree(b.dataset.tree);
  for (const b of el.querySelectorAll('button[data-craft]')) b.onclick = () => send('homeCraft', [b.dataset.craft, Number(b.dataset.n)]);
}

// ── 마을에 서 있는 집 (집 하나 = 도형 하나로 합쳐 그린다. 바뀐 집만 다시 만든다) ──
// shortcut: 집마다 메시 하나(+외곽선)라 30채면 그리기 60번. 버벅이면 부품 종류별 InstancedMesh 로 바꾼다
const H = 1.9; // 벽 높이
// ── 재료가 보이게: 나무마다 결 무늬 (참나무 결 줄 · 소나무 옹이 · 자작나무 검은 가로 무늬 · 복숭아나무 붉은 결 · 단단한 원목 굵은 통나무 · 고목 이끼),
//    돌은 회색·붉은·검은 돌멩이를 섞어 쌓고, 몬스터 부산물(솜털·깃털·용수철·고양이 털뭉치·지우개·연필심·크레파스)은 제 색과 모양으로 ──
const STONE = 0x9a948a;
const STONES3 = [0xb3ada2, 0xc48a68, 0x6c6763, 0xa59f94]; // 회색·붉은·검은 돌멩이 (shared/world.js STONES)
const BRANCH = WOOD_BY_ID.branch;
const SHINY = 0xbfeaff; // 반짝이는 돌 (빛나 보이게 조금 밝게)
const FLUFF = 0xfff1b8; // 날개콩 솜털
const FEATHERS = [0xb8bcc6, 0xc49a6c, 0x3a4a6a]; // 구구 · 짹짹이 · 까치 깃털
const ERASER = [0xf3e6d8, 0xf2a6ae];
const LEAD = 0x4a4a52;
const SPRING = 0xc8ccd2;
const WHISKER = 0xf5f1ea;
const BEAR = 0xd99a5b; // 애기곰의 털 (shared/loot.js 색)
const BEAR_MUZZLE = 0xf3dcb5;
const BEAR_NOSE = 0x3a2618;
const BEAR_CLAW = 0xf3ead8; // 애기곰의 발톱
const CRAYON = [0x5a8ae0, 0xe85a4a, 0xf3c13a, 0x6fbf4a, 0xc07ae0];
const PETALS = [0xff8fb1, 0xffe066, 0xc9a0ff, 0xffffff, 0xff7a5a];
const THATCH = [0xc9b25a, 0xa7b85a, 0xbdb05c]; // 풀 지붕: 마른 풀 · 푸른 풀
const LEAF = 0x6fae4a;
const PLAIN_WOOD = { bark: 0x8a5a36, inner: 0xa8764a, tree: 'plain' }; // 목재 아무거나 (마당 장식)
const dark = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
// 나무 재료: { bark 껍질, inner 자른 면, tree 결 무늬 }
function woodOf(id) {
  const it = houseItem(id);
  if (it?.tree) return { ...WOOD_BY_ID[it.tree], tree: it.tree };
  const base = String(id).split('_')[0];
  if (base === 'olddoor') return { bark: 0x4e2f1c, inner: 0x7a5236, tree: 'old' }; // 고목
  if (base === 'logwall' || base === 'rocker') return { bark: 0x6e4428, inner: 0xc9925a, tree: 'hard' }; // 단단한 원목
  return { bark: BRANCH.bark, inner: BRANCH.inner, tree: 'branch' };
}
// 자리마다 늘 같은 흐트러짐 (다시 그려도 무늬가 안 바뀌게)
function rng(seed) {
  let s = 2166136261;
  for (const ch of String(seed)) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x9e3779b9) | 0;
    let t = Math.imul(s ^ (s >>> 16), 0x85ebca6b);
    t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
  };
}
const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
// 기둥 (axis 'x'·'y'·'z' 로 눕힘). 옆면 하나가 늘 +z·-z 를 본다 (결 무늬를 붙이는 면)
function cyl(r, len, x, y, z, color, axis = 'y', seg = 6, rTop = r, open = false) {
  const g = new THREE.CylinderGeometry(rTop, r, len, seg, 1, open, Math.PI / seg);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  return paint(g.translate(x, y, z), color);
}
const sphere = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 8) => paint(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).scale(sx, sy, sz).translate(x, y, z), color);
// 작은 눈사람 (굿즈 가구): 발밑 (x, y, z) · 크기 k · 목도리 색 · flat 이면 액자 그림처럼 납작하게. 앞은 -z
function snowFig(x, y, z, k, scarf, flat = false) {
  const d = flat ? 0.25 : 1;
  const B = 0.1 * k, H = 0.07 * k, hy = y + B * 1.7 + H * 0.8;
  return [
    sphere(B, x, y + B * 0.9, z, 0xf7fbff, 1, 0.95, d, 12), sphere(H, x, hy, z, 0xf7fbff, 1, 1, d, 12),
    paint(new THREE.TorusGeometry(H * 0.8, H * 0.2, 6, 14).rotateX(Math.PI / 2).scale(1, 1, d).translate(x, y + B * 1.7, z), scarf),
    paint(new THREE.ConeGeometry(H * 0.15, H * 0.6, 6).rotateX(-Math.PI / 2).translate(x, hy, z - H * d - H * 0.25), 0xf08a3c),
    ...[-1, 1].map((s) => sphere(H * 0.12, x + s * H * 0.35, hy + H * 0.25, z - H * 0.92 * d, 0x2b2b33, 1, 1, 0.5, 5)),
    ...[0.3, 0.7].map((t) => sphere(B * 0.08, x, y + B * (0.5 + t), z - B * 0.97 * d, 0x2b2b33, 1, 1, 0.5, 5)),
  ];
}
const rock = (r, x, y, z, color, rand) => paint(new THREE.IcosahedronGeometry(r, 0).scale(1 + rand() * 0.3, 0.6 + rand() * 0.25, 1 + rand() * 0.2).rotateY(rand() * Math.PI).translate(x, y, z), color);
// 위를 보는 작은 동그란 판 (꽃술)
const dot = (r, x, y, z, color) => paint(new THREE.CircleGeometry(r, 5).rotateX(-Math.PI / 2).translate(x, y, z), color);
const gem = (r, x, y, z, color, tall = 1.6, tilt = 0) => paint(new THREE.OctahedronGeometry(r, 0).scale(1, tall, 1).rotateZ(tilt).translate(x, y, z), color);
// 앞면 무늬 조각들을 제자리로: rx·ry 만큼 돌려 (x, y, z) 로. 무늬는 +z 를 보는 면 기준으로 만든다
const place = (gs, x, y, z, ry = 0, rx = 0) => gs.map((g) => g.rotateX(rx).rotateY(ry).translate(x, y, z));
const onFront = (gs, x, y, z) => place(gs, x, y, z, Math.PI); // -z 를 보는 앞면
const onTop = (gs, x, y, z) => place(gs, x, y, z, 0, -Math.PI / 2); // 윗면
// 나무 결 무늬: +z 를 보는 w × h 네모 (가운데 0,0) 위에 n 군데. c = 바탕 색
function grain(wd, c, w, h, rand, n = 2) {
  const out = [];
  const put = (bw, bh, x, y, col, z = 0.006) => out.push(paint(new THREE.PlaneGeometry(bw, bh).translate(x, y, z), col)); // 얇은 판 하나 (꼭짓점 6개)
  const long = w >= h;
  for (let i = 0; i < n; i++) {
    const x = (rand() - 0.5) * Math.max(0, w - 0.16);
    const y = (rand() - 0.5) * Math.max(0, h - 0.08);
    switch (wd.tree) {
      case 'birch': // 하얀 껍질에 검은 가로 무늬
        put(0.05 + rand() * 0.1, 0.022, x, y, 0x2e2a26);
        if (rand() < 0.6) put(0.03 + rand() * 0.04, 0.016, x + 0.07, y - 0.035, 0x2e2a26);
        break;
      case 'pine': // 옹이: 진한 동그라미에 더 진한 가운데
        put(0.055, 0.045, x, y, dark(c, 0.62));
        put(0.022, 0.02, x, y, dark(c, 0.4), 0.009);
        break;
      case 'oak': // 길게 흐르는 결 줄
        if (long) put(w * (0.3 + rand() * 0.3), 0.014, x * 0.4, y, dark(c, 0.74));
        else put(0.014, h * (0.35 + rand() * 0.3), x, y * 0.4, dark(c, 0.74));
        break;
      case 'peachwood': // 붉은 빛 결
        put(long ? 0.2 : 0.03, long ? 0.03 : 0.2, x, y, mix(c, 0xb8505a, 0.4));
        break;
      case 'hard': // 굵고 곧은 결
        put(long ? w * 0.7 : 0.016, long ? 0.016 : h * 0.7, long ? 0 : x, long ? y : 0, dark(c, 0.68));
        break;
      case 'old': // 고목: 이끼
        put(0.06 + rand() * 0.08, 0.04 + rand() * 0.05, x, y, rand() < 0.5 ? 0x6f8f3a : 0x8aa64a);
        break;
      default:
    }
  }
  return out;
}

// 선 하나: 좌우로 뻗은 모양 (가운데 0, 앞뒤 ±z). 앞뒤로 뻗는 선이면 부르는 쪽이 돌린다 · base: 바닥 윗면 높이
function edgeParts(id, kind, base, rand) {
  const wd = woodOf(id);
  const hard = wd.tree === 'hard';
  const out = [];
  // 통나무 쌓기 (원목 벽은 굵고, 모서리 밖으로 삐져나와 나이테가 보인다)
  const logs = (y0, y1) => {
    const n = Math.max(1, Math.round((y1 - y0) / (hard ? 0.3 : 0.24)));
    const s = (y1 - y0) / n;
    const r = s * 0.56;
    const len = hard ? 1.3 : 1;
    for (let k = 0; k < n; k++) {
      const y = y0 + s * (k + 0.5);
      const c = k % 2 ? dark(wd.bark, 0.88) : wd.bark;
      out.push(cyl(r, len, 0, y, 0, c, 'x', 6, r, !hard)); // 원목만 끝을 막는다 (나머지는 모서리 기둥이 가림)
      for (const side of [1, -1]) if (rand() < 0.6) out.push(...place(grain(wd, c, len * 0.8, s * 0.5, rand, 1), 0, y, side * r * 0.87, side > 0 ? 0 : Math.PI));
      if (hard) for (const e of [1, -1]) {
        out.push(paint(new THREE.CircleGeometry(r * 0.86, 6).rotateY((e * Math.PI) / 2).translate(e * (len / 2 + 0.002), y, 0), wd.inner));
        out.push(paint(new THREE.CircleGeometry(r * 0.3, 6).rotateY((e * Math.PI) / 2).translate(e * (len / 2 + 0.004), y, 0), dark(wd.inner, 0.75)));
      }
    }
  };
  if (kind === 'wall') { logs(0, H); return out; }
  if (kind === 'window') {
    logs(0, 0.8);
    logs(1.5, H);
    for (const s of [-1, 1]) out.push(box(0.12, 0.7, 0.18, s * 0.44, 1.15, 0, wd.inner));
    out.push(box(0.76, 0.7, 0.04, 0, 1.15, 0, 0xbfe3f0));
    // 나뭇가지 창살 (창문 벽 재료: 나뭇가지)
    for (const z of [-0.035, 0.035]) out.push(cyl(0.022, 0.7, 0, 1.15, z, BRANCH.bark, 'y', 5), cyl(0.02, 0.76, 0, 1.17, z, dark(BRANCH.bark, 0.9), 'x', 5));
    out.push(box(0.94, 0.06, 0.34, 0, 0.8, 0, wd.inner), box(0.94, 0.08, 0.22, 0, 1.52, 0, dark(wd.bark, 0.8)));
    return out;
  }
  // 문: 위는 통나무, 문짝은 세로 널빤지. 나무 문은 돌 손잡이·돌 디딤돌 (재료: 돌멩이), 고목 문은 쇠 고리와 이끼
  const old = wd.tree === 'old';
  logs(1.6, H);
  for (const s of [-1, 1]) out.push(box(0.12, 1.6, 0.2, s * 0.44, 0.8, 0, dark(wd.bark, 0.85)));
  const dw = 0.76;
  for (let k = 0; k < 4; k++) out.push(box(dw / 4 - 0.014, 1.56, 0.07, -dw / 2 + (k + 0.5) * (dw / 4), 0.78, 0, k % 2 ? wd.inner : dark(wd.inner, 0.88)));
  for (const z of [-0.045, 0.045]) {
    for (const y of [0.35, 1.2]) out.push(box(dw - 0.06, old ? 0.06 : 0.09, 0.025, 0, y, z, old ? 0x3a3634 : dark(wd.bark, 0.9)));
    out.push(...place(grain(wd, wd.inner, dw, 1.4, rand, old ? 3 : 2), 0, 0.78, z + Math.sign(z) * 0.012, z > 0 ? 0 : Math.PI));
    if (old) out.push(paint(new THREE.TorusGeometry(0.06, 0.012, 4, 10).translate(0.22, 0.85, z + Math.sign(z) * 0.03), 0x3a3634));
    else out.push(sphere(0.045, 0.24, 0.85, z + Math.sign(z) * 0.03, STONES3[2], 1, 1, 1, 6));
  }
  // 디딤돌 (바닥 아래로 들어가는 안쪽 것은 가려진다)
  for (const z of [-0.32, 0.32]) out.push(paint(new THREE.BoxGeometry(0.8, 0.08, 0.3).rotateY((rand() - 0.5) * 0.15).translate((rand() - 0.5) * 0.06, 0.05 - base, z), STONES3[Math.floor(rand() * 3)]));
  return out;
}
// 마당 장식: 울타리(나뭇가지) · 꽃상자(꽃+목재) · 우체통(목재+돌멩이) · 문패(목재)
function decoParts(id, rand) {
  const out = [];
  const w = PLAIN_WOOD;
  if (id === 'fence') {
    for (const s of [-1, 1]) {
      const x = s * 0.42 + (rand() - 0.5) * 0.04;
      const hgt = 0.58 + rand() * 0.08;
      out.push(cyl(0.045, hgt, x, hgt / 2, 0, BRANCH.bark, 'y', 5), paint(new THREE.ConeGeometry(0.045, 0.1, 5).translate(x, hgt + 0.05, 0), dark(BRANCH.bark, 0.85)));
    }
    for (const y of [0.22, 0.45]) out.push(paint(new THREE.CylinderGeometry(0.028, 0.032, 1.04, 5).rotateZ(Math.PI / 2 + (rand() - 0.5) * 0.08).translate(0, y + (rand() - 0.5) * 0.03, 0.05), y > 0.3 ? BRANCH.bark : dark(BRANCH.bark, 1.12)));
    out.push(cyl(0.012, 0.12, 0.15, 0.5, 0.05, BRANCH.bark, 'y', 4).rotateZ(0.6)); // 잔가지
    return out;
  }
  if (id === 'flowerbox') {
    out.push(box(0.82, 0.24, 0.32, 0, 0.12, 0, w.inner), box(0.83, 0.012, 0.33, 0, 0.12, 0, dark(w.inner, 0.75)));
    for (const s of [-1, 1]) out.push(box(0.05, 0.26, 0.34, s * 0.4, 0.13, 0, w.bark));
    out.push(box(0.76, 0.03, 0.26, 0, 0.245, 0, 0x5a4030));
    for (let i = 0; i < 3; i++) out.push(sphere(0.13, (i - 1) * 0.25, 0.28, 0, LEAF, 1.2, 0.5, 0.9, 5));
    for (let i = 0; i < 5; i++) {
      const x = -0.32 + i * 0.16 + (rand() - 0.5) * 0.04;
      const y = 0.38 + rand() * 0.08;
      const z = (rand() - 0.5) * 0.12;
      out.push(cyl(0.01, y - 0.25, x, (y + 0.25) / 2, z, dark(LEAF, 0.85), 'y', 3, 0.01, true), cyl(0.065, 0.025, x, y, z, PETALS[(i + Math.floor(rand() * 2)) % PETALS.length], 'y', 5), dot(0.025, x, y + 0.014, z, 0xffd84a));
    }
    return out;
  }
  if (id === 'mailbox') {
    out.push(rock(0.16, 0, 0.07, 0, STONES3[0], rand), rock(0.11, 0.05, 0.17, 0.02, STONES3[1], rand));
    out.push(cyl(0.045, 0.85, 0, 0.5, 0, w.bark, 'y', 6));
    out.push(box(0.3, 0.2, 0.42, 0, 0.98, 0, w.inner), cyl(0.15, 0.42, 0, 1.08, 0, w.inner, 'z', 8));
    out.push(box(0.16, 0.025, 0.012, 0, 1.0, -0.215, 0x3a2a22)); // 편지 넣는 틈
    out.push(box(0.02, 0.2, 0.02, 0.17, 1.12, 0.05, 0x5a4a3a), box(0.02, 0.09, 0.12, 0.17, 1.18, 0.1, 0xd0503c)); // 깃발
    return out;
  }
  // 문패
  out.push(cyl(0.04, 0.8, 0, 0.4, 0, w.bark, 'y', 6));
  out.push(box(0.6, 0.33, 0.04, 0, 0.85, 0.01, dark(w.bark, 0.85)), box(0.54, 0.27, 0.05, 0, 0.85, 0, mix(w.inner, 0xf0dcb0, 0.4)));
  for (const y of [0.9, 0.81]) out.push(box(0.3 - (y < 0.85 ? 0.1 : 0), 0.025, 0.012, 0, y, -0.027, 0x5a3a24));
  return out;
}
export function homeGeometry(lot, h) {
  const parts = [];
  const base = h.trim ? 0.22 : 0.1; // 바닥 윗면 높이 (주춧돌 테두리가 있으면 돌 위)
  const rx = cellAt(lot, 1, 0)[0] - cellAt(lot, 0, 0)[0]; // 오른쪽이 +x(1) 인지 -x(-1) 인지
  const fl = floors(h);
  const isFloor = new Set(fl.map(([, x, z]) => `${x},${z}`));
  for (const [id, x, z] of fl) {
    const [wx, wz] = cellAt(lot, x, z);
    if (h.trim) {
      // 돌 주춧돌: 바깥 둘레에 회색·붉은·검은 돌멩이를 섞어 쌓는다
      parts.push(box(1.0, 0.2, 1.0, wx, 0.1, wz, dark(STONE, 0.85)));
      const rand = rng(`trim${lot}:${x}:${z}`);
      for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
        if (isFloor.has(`${nx},${nz}`)) continue;
        const [bx, bz] = cellAt(lot, nx, nz);
        const [mx, mz] = [(wx + bx) / 2, (wz + bz) / 2];
        const [ax, az] = [-(bz - wz), bx - wx]; // 선을 따라가는 방향
        for (const t of [-0.25, 0.25]) parts.push(rock(0.2 + rand() * 0.04, mx + ax * (t + (rand() - 0.5) * 0.06) + (bx - wx) * 0.02, 0.11, mz + az * (t + (rand() - 0.5) * 0.06) + (bz - wz) * 0.02, STONES3[Math.floor(rand() * 4)], rand));
      }
    }
    parts.push(box(1, 0.1, 1, wx, base - 0.05, wz, woodOf(id).inner));
  }
  const corners = new Map();
  for (const [id, x, z, s] of h.parts) {
    const kind = houseItem(id)?.def.kind;
    const rand = rng(`${lot}:${id}:${x}:${z}:${s}`);
    if (kind === 'deco') {
      const [wx, wz] = cellAt(lot, x, z);
      const turn = Math.atan2(cellAt(lot, x, z - 1)[0] - wx, cellAt(lot, x, z - 1)[1] - wz); // 길 쪽을 보게
      for (const g of decoParts(id, rand)) parts.push(g.rotateY(turn + Math.PI).translate(wx, 0, wz));
    }
    if (!['wall', 'window', 'door'].includes(kind)) continue;
    const [wx, wz] = edgeAt(lot, x, z, s);
    for (const g of edgeParts(id, kind, base, rand)) parts.push((s === 1 ? g.rotateY(Math.PI / 2) : g).translate(wx, base, wz));
    // 선 양 끝 모서리에 기둥 (같은 모서리는 하나만 · 원목 벽끼리 만나는 모서리는 통나무 끝이 엇갈려 기둥이 없다)
    const hard = woodOf(id).tree === 'hard';
    const ends = s === 0 ? [[wx - 0.5 * rx, wz], [wx + 0.5 * rx, wz]] : [[wx, wz - 0.5], [wx, wz + 0.5]];
    for (const [cx, cz] of ends) {
      const key = `${cx.toFixed(2)},${cz.toFixed(2)}`;
      if (!corners.has(key) || corners.get(key)[3]) corners.set(key, [cx, cz, woodOf(id).bark, hard]);
    }
  }
  for (const [cx, cz, c, hard] of corners.values()) if (!hard) parts.push(cyl(0.11, H + 0.06, cx, base + (H + 0.06) / 2, cz, dark(c, 0.8), 'y', 6));
  if (h.roof && fl.length) {
    // 지붕: 바닥 전체를 덮는 박공. 용마루는 앞뒤로 → 길에서 보면 세모 박공이 보인다
    // 풀 지붕은 마른 풀·푸른 풀 다발을 겹겹이, 통나무 지붕은 그 나무 통나무를 나란히 (끝에 나이테)
    const pts = fl.map(([, x, z]) => cellAt(lot, x, z));
    const x0 = Math.min(...pts.map((p) => p[0])) - 0.5;
    const x1 = Math.max(...pts.map((p) => p[0])) + 0.5;
    const z0 = Math.min(...pts.map((p) => p[1])) - 0.5;
    const z1 = Math.max(...pts.map((p) => p[1])) + 0.5;
    const o = 0.3;
    const len = z1 - z0 + o * 2;
    const wid = x1 - x0 + o * 2;
    const hh = Math.min(1.6, 0.35 * wid + 0.5);
    const [cx, cz, y0] = [(x0 + x1) / 2, (z0 + z1) / 2, base + H];
    const [id] = h.roof;
    const grass = id === 'roof_grass';
    const wd = woodOf(id);
    const rand = rng(`roof${lot}`);
    // 박공 세모 (벽 나무 색): 옆으로 눕힌 세 모서리 기둥, 단면 밑변 1.732 · 높이 1.5
    const wallId = h.parts.find(([pid]) => houseItem(pid)?.def.kind === 'wall')?.[0] ?? 'wall_oak';
    const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1, false, Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0.5, 0)
      .scale(len - 0.24, hh / 1.5, wid / 1.732).rotateY(Math.PI / 2).toNonIndexed();
    g.computeVertexNormals(); // 면마다 각지게
    parts.push(paint(g.translate(cx, y0, cz), dark(woodOf(wallId).bark, 0.92)));
    const half = wid / 2;
    const sl = Math.hypot(hh, half);
    const a = Math.atan2(hh, half);
    const n = Math.ceil(sl / (grass ? 0.26 : 0.2));
    const step = sl / n;
    for (const s of [-1, 1]) {
      for (let k = 0; k < n; k++) {
        const d = (k + 0.5) * step;
        const lift = grass ? 0.05 + (n - k) * 0.012 : step * 0.45;
        const px = cx + s * (half - d * Math.cos(a)) + s * Math.sin(a) * lift;
        const py = y0 + d * Math.sin(a) + Math.cos(a) * lift;
        if (grass) {
          const l = len + (rand() - 0.5) * 0.16;
          parts.push(paint(new THREE.BoxGeometry(step * 1.4, k === 0 ? 0.14 : 0.09, l).rotateZ(-s * a).translate(px, py, cz + (rand() - 0.5) * 0.08), THATCH[(k + (rand() < 0.3 ? 1 : 0)) % THATCH.length]));
        } else {
          const c = k % 2 ? dark(wd.bark, 0.88) : wd.bark;
          parts.push(cyl(step * 0.55, len, px, py, cz, c, 'z', 6, step * 0.55, true)); // 끝은 나이테 판이 덮는다
          for (const e of [1, -1]) parts.push(paint(new THREE.CircleGeometry(step * 0.55, 6).rotateY(e > 0 ? 0 : Math.PI).translate(px, py, cz + e * (len / 2 + 0.003)), wd.inner));
        }
      }
    }
    // 용마루
    if (grass) {
      parts.push(cyl(0.15, len + 0.1, cx, y0 + hh + 0.06, cz, dark(THATCH[0], 0.92), 'z', 6));
      for (let t = -len / 2 + 0.4; t < len / 2 - 0.2; t += 0.8) parts.push(cyl(0.165, 0.06, cx, y0 + hh + 0.06, cz + t, 0x8a6a3a, 'z', 6));
    } else parts.push(cyl(0.13, len + 0.12, cx, y0 + hh + 0.08, cz, dark(wd.bark, 0.75), 'z', 6));
  }
  return parts.length ? mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))) : null;
}
export function createHomes(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const meshes = new Map(); // 집 터 → 메시
  const signs = new Map(); // 집 터 → 문 표지 (이름 · 열림/있을 때만/닫힘). 문패가 있으면 문패 위, 없으면 문 앞
  const labels = [];
  const mats = new Map(); // 집 터 → 밤에 창 불이 켜지는 재질
  return {
    group,
    // 매 장면: 해질녘부터 늦은 밤까지 창에 불 (집마다 조금씩 늦게·일찍 끈다)
    setLights(tod, dark, dt) {
      for (const [lot, m] of mats) {
        const k = ((lot * 0.377) % 1) * 0.06 - 0.03; // 집마다 다르게
        const want = openAt([HOME_HOURS[0] + k, HOME_HOURS[1] + k], tod) ? dark : 0;
        const lit = m.userData.lit;
        lit.value += Math.max(-dt * 0.8, Math.min(dt * 0.8, want - lit.value));
      }
    },
    labels, // userData.base 를 둥근 지평선에 맞춰 main.js 가 옮긴다
    set(lot, home, name = '') {
      const old = meshes.get(lot);
      if (old) { group.remove(old); old.geometry.dispose(); old.children[0]?.geometry.dispose(); meshes.delete(lot); }
      const sign = signs.get(lot);
      if (sign) { group.remove(sign); sign.material.map.dispose(); sign.material.dispose(); labels.splice(labels.indexOf(sign), 1); signs.delete(lot); }
      const plate = home.parts.find(([id]) => id === 'nameplate');
      const at = plate ? cellAt(lot, plate[1], plate[2]) : doors(lot, home)[0]?.out;
      if (at) {
        const l = makeLabel(`${DOOR_SIGN[home.door].icon} ${name}네 집 · ${DOOR_SIGN[home.door].sign ?? DOOR_SIGN[home.door].name}`, { bg: 'rgba(255,250,240,0.92)', size: 0.8 });
        l.userData.base = new THREE.Vector3(at[0], plate ? 1.5 : 3.3, at[1]);
        group.add(l);
        labels.push(l);
        signs.set(lot, l);
      }
      const g = homeGeometry(lot, home);
      if (!g) return;
      if (!mats.has(lot)) mats.set(lot, litToon());
      const m = new THREE.Mesh(g, mats.get(lot));
      m.frustumCulled = false; // 둥근 지평선 셰이더가 내려 그리는 만큼 상자가 어긋나 잘리지 않게 (집은 30채뿐)
      group.add(addOutline(m, 0.02));
      meshes.set(lot, m);
    },
  };
}

// ── 가구 모양: 자리 [가로 W, 세로 L] m 안에 바닥 0 부터, 등(벽 쪽)은 +z · 앞은 -z. 나무 가구는 고른 나무 색과 결 ──
// held: 수집 가구에 넣은 물건 id (화석·곤충·물고기를 제 색과 모양으로 보여 준다)
const BOOKS = [0xc84a3a, 0x3a7ac8, 0x5aa04a, 0xe8c04a, 0x8a5ac0, 0xe8e0cc, 0x2f6b6b];
const BUG_WINGS = new Set(['butterfly', 'dragonfly', 'cicada']);
function heldFossil(f, y, out) {
  const c = f?.color ?? 0xd9c7a3;
  const ln = dark(c, 0.72);
  switch (f?.shape) {
    case 'slab':
      out.push(box(0.32, 0.04, 0.22, 0, y + 0.02, 0, c), box(0.22, 0.008, 0.012, 0, y + 0.043, 0, ln));
      for (const t of [-0.07, 0, 0.07]) for (const s of [-1, 1]) out.push(box(0.06, 0.008, 0.01, 0, 0, 0, ln).rotateY(s * 0.6).translate(t + 0.02, y + 0.043, s * 0.025));
      return;
    case 'bone':
      out.push(cyl(0.025, 0.28, 0, y + 0.04, 0, c, 'x', 6));
      for (const e of [-1, 1]) for (const s of [-1, 1]) out.push(sphere(0.035, e * 0.15, y + 0.04, s * 0.025, c, 1, 1, 1, 6));
      return;
    case 'egg': out.push(sphere(0.08, 0, y + 0.1, 0, c, 0.85, 1.25, 0.85)); return;
    case 'amber': out.push(gem(0.09, 0, y + 0.1, 0, 0xf2a93a, 1.2), sphere(0.02, 0.02, y + 0.1, -0.06, 0x4a3020, 1, 1, 1, 5)); return;
    default: // 조개
      out.push(sphere(0.12, 0, y + 0.03, 0, c, 1, 0.45, 0.85));
      for (const t of [-0.5, 0, 0.5]) out.push(box(0.012, 0.012, 0.19, 0, y + 0.083, 0, ln).rotateY(t));
  }
}
function furnShape(id, W, L, held, rand) {
  const base = id.split('_')[0];
  const wd = woodOf(id);
  const { bark, inner } = wd;
  const out = [];
  const legs = (w, l, h, c, r = 0.03) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => cyl(r, h, a * (w / 2 - 0.05), h / 2, b * (l / 2 - 0.05), c, 'y', 6));
  switch (base) {
    case 'chair': { // 등받이 살이 있는 나무 의자
      const sw = W * 0.78, sl = L * 0.78;
      out.push(box(sw, 0.06, sl, 0, 0.42, 0, inner), ...legs(sw, sl, 0.42, bark));
      for (const s of [-1, 1]) out.push(cyl(0.03, 0.52, s * (sw / 2 - 0.05), 0.68, sl / 2 - 0.05, bark));
      out.push(box(sw, 0.1, 0.04, 0, 0.9, sl / 2 - 0.05, inner));
      for (const s of [-1, 0, 1]) out.push(box(0.04, 0.34, 0.03, s * 0.09, 0.66, sl / 2 - 0.05, dark(inner, 0.9)));
      out.push(...onTop(grain(wd, inner, sw, sl, rand, 2), 0, 0.45, 0), ...onFront(grain(wd, inner, sw, 0.1, rand, 1), 0, 0.9, sl / 2 - 0.07));
      break;
    }
    case 'box': { // 널빤지 상자: 이음매 줄 · 모서리 덧댄 나무 · 뚜껑
      const bw = W * 0.8, bl = L * 0.8, bh = 0.4;
      out.push(box(bw, bh, bl, 0, bh / 2, 0, inner));
      for (const y of [bh / 3, (bh * 2) / 3]) out.push(box(bw + 0.012, 0.012, bl + 0.012, 0, y, 0, dark(inner, 0.7)));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(box(0.05, bh, 0.05, sx * (bw / 2 - 0.015), bh / 2, sz * (bl / 2 - 0.015), bark));
      out.push(box(bw + 0.04, 0.05, bl + 0.04, 0, bh + 0.025, 0, bark));
      out.push(...onFront(grain(wd, inner, bw - 0.1, bh, rand, 2), 0, bh / 2, -bl / 2), ...onTop(grain(wd, bark, bw, bl, rand, 1), 0, bh + 0.05, 0));
      break;
    }
    case 'desk': { // 서랍 하나 달린 책상
      const tw = W * 0.95, tl = L * 0.85;
      out.push(box(tw, 0.07, tl, 0, 0.72, 0, inner), ...legs(tw, tl, 0.69, bark, 0.035));
      out.push(box(tw - 0.1, 0.12, 0.03, 0, 0.62, tl / 2 - 0.06, bark));
      out.push(box(tw * 0.4, 0.13, tl - 0.1, tw * 0.22, 0.615, 0, dark(inner, 0.85)), box(tw * 0.38, 0.11, 0.02, tw * 0.22, 0.615, -tl / 2 + 0.045, inner), sphere(0.025, tw * 0.22, 0.615, -tl / 2 + 0.03, bark, 1, 1, 1, 6));
      out.push(...onTop(grain(wd, inner, tw, tl, rand, 3), 0, 0.755, 0));
      break;
    }
    case 'pot': { // 돌 화분 (돌멩이 섞어 박음) + 꽃
      out.push(cyl(0.11, 0.24, 0, 0.12, 0, STONES3[0], 'y', 8, 0.15), cyl(0.165, 0.05, 0, 0.245, 0, STONES3[3], 'y', 8), cyl(0.14, 0.02, 0, 0.265, 0, 0x4a3a2a, 'y', 8));
      for (let i = 0; i < 3; i++) { const a = rand() * Math.PI * 2; out.push(rock(0.035, Math.cos(a) * 0.13, 0.08 + rand() * 0.1, Math.sin(a) * 0.13, STONES3[1 + (i % 2)], rand)); }
      for (let i = 0; i < 3; i++) out.push(sphere(0.09, Math.cos(i * 2.1) * 0.06, 0.33, Math.sin(i * 2.1) * 0.06, LEAF, 1, 0.6, 1, 6));
      for (let i = 0; i < 3; i++) {
        const [x, z, y] = [Math.cos(i * 2.1 + 1) * 0.07, Math.sin(i * 2.1 + 1) * 0.07, 0.46 + i * 0.04];
        out.push(cyl(0.01, y - 0.27, x, (y + 0.27) / 2, z, dark(LEAF, 0.85), 'y', 3, 0.01, true), cyl(0.06, 0.02, x, y, z, PETALS[(i + Math.floor(rand() * 5)) % PETALS.length], 'y', 5), dot(0.022, x, y + 0.011, z, 0xffd84a));
      }
      break;
    }
    case 'basket': { // 나뭇가지로 엮은 바구니 + 과일
      for (let k = 0; k < 4; k++) out.push(cyl(0.165 + k * 0.01, 0.046, 0, 0.025 + k * 0.045, 0, k % 2 ? BRANCH.bark : BRANCH.inner, 'y', 8));
      out.push(paint(new THREE.TorusGeometry(0.19, 0.016, 4, 10, Math.PI).translate(0, 0.18, 0), BRANCH.bark));
      [[0xe85a4a, -0.07, 0.04], [0xf2a03a, 0.07, 0.03], [0xf5b3a0, 0, -0.07], [0xe8d65a, 0.02, 0.08]].forEach(([c, x, z]) => out.push(sphere(0.07, x, 0.2, z, c, 1, 0.95, 1, 7)));
      out.push(box(0.012, 0.04, 0.012, -0.07, 0.28, 0.04, 0x5a3a24), sphere(0.03, -0.05, 0.28, 0.04, LEAF, 1.4, 0.3, 0.8, 5));
      break;
    }
    case 'bed': { // 나무 침대 + 날개콩 솜털 이불 (몽글몽글)
      const fw = W * 0.95, fl = L * 0.95;
      for (const s of [-1, 1]) out.push(box(0.06, 0.18, fl, s * (fw / 2 - 0.03), 0.22, 0, inner));
      out.push(...legs(fw, fl, 0.3, bark, 0.04));
      out.push(box(fw, 0.75, 0.07, 0, 0.45, fl / 2 - 0.035, bark), cyl(0.05, fw + 0.04, 0, 0.84, fl / 2 - 0.035, inner, 'x'));
      out.push(box(fw, 0.42, 0.06, 0, 0.3, -fl / 2 + 0.03, bark), cyl(0.045, fw + 0.04, 0, 0.53, -fl / 2 + 0.03, inner, 'x'));
      out.push(...onFront(grain(wd, bark, fw, 0.6, rand, 3), 0, 0.48, fl / 2 - 0.07), ...onFront(grain(wd, bark, fw, 0.3, rand, 2), 0, 0.3, -fl / 2));
      out.push(box(fw - 0.1, 0.14, fl - 0.14, 0, 0.36, 0, 0xf4efe6));
      out.push(sphere(0.2, 0, 0.48, fl / 2 - 0.28, 0xffffff, 1.7, 0.45, 0.85));
      const bz = -fl * 0.15, bl = fl * 0.64;
      out.push(box(fw - 0.04, 0.08, bl, 0, 0.45, bz, FLUFF), box(fw - 0.02, 0.1, 0.13, 0, 0.47, bz + bl / 2 - 0.04, mix(FLUFF, 0xffffff, 0.55)));
      for (let i = 0; i < 3; i++) for (const j of [-1, 0, 1]) out.push(sphere(0.14, j * 0.27, 0.49, bz - bl / 2 + 0.2 + i * 0.32, FLUFF, 1, 0.32, 1, 7));
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) out.push(sphere(0.05, s * (fw / 2 - 0.02), 0.4, bz - bl / 2 + 0.2 + i * 0.35, mix(FLUFF, 0xffe27a, 0.4), 1, 1, 1, 6));
      break;
    }
    case 'cushion': { // 깃털 방석: 둥근 방석 둘레로 세 가지 깃털이 삐죽
      out.push(cyl(0.19, 0.09, 0, 0.05, 0, 0xe9dcc6, 'y', 10), cyl(0.15, 0.02, 0, 0.1, 0, 0xf6eedf, 'y', 10), sphere(0.022, 0, 0.11, 0, 0xc49a6c, 1, 0.6, 1, 6));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + rand() * 0.5;
        out.push(paint(new THREE.SphereGeometry(0.1, 6, 4).scale(0.28, 0.06, 1).rotateX(-0.35).rotateY(a + Math.PI / 2).translate(Math.cos(a) * 0.2, 0.1, -Math.sin(a) * 0.2), FEATHERS[i % 3]));
      }
      break;
    }
    case 'hearth': { // 돌 화로: 섞인 돌멩이 둘레 · 나뭇가지 장작 · 불꽃
      out.push(cyl(0.32, 0.03, 0, 0.02, 0, 0x3a302a, 'y', 10));
      for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; out.push(rock(0.1 + rand() * 0.03, Math.cos(a) * 0.37, 0.08, Math.sin(a) * 0.37, STONES3[Math.floor(rand() * 4)], rand)); }
      for (let k = 0; k < 3; k++) out.push(paint(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 6).rotateZ(Math.PI / 2 - 0.25).rotateY((k * Math.PI) / 3).translate(0, 0.1, 0), k % 2 ? BRANCH.bark : dark(BRANCH.bark, 0.8)));
      out.push(paint(new THREE.ConeGeometry(0.15, 0.42, 6).translate(0, 0.31, 0), 0xff8a2a), paint(new THREE.ConeGeometry(0.07, 0.5, 6).translate(0.01, 0.37, -0.02), 0xffd04a));
      for (const s of [-1, 1]) out.push(paint(new THREE.ConeGeometry(0.07, 0.24, 5).translate(s * 0.1, 0.22, s * 0.03), 0xff6a2a));
      for (let i = 0; i < 4; i++) out.push(sphere(0.025, (rand() - 0.5) * 0.4, 0.05, (rand() - 0.5) * 0.4, 0xff5a1e, 1, 1, 1, 5));
      break;
    }
    case 'fossilcase': { // 화석 진열대: 받침 천 위에 넣은 화석 (제 모양·색)
      const tw = W * 0.9, tl = L * 0.7;
      out.push(box(tw, 0.06, tl, 0, 0.6, 0, inner), ...legs(tw, tl, 0.6, bark));
      out.push(box(tw - 0.08, 0.04, 0.03, 0, 0.5, -tl / 2 + 0.05, bark), ...onFront(grain(wd, inner, tw, 0.06, rand, 1), 0, 0.6, -tl / 2));
      out.push(box(0.5, 0.03, 0.3, 0, 0.645, 0, 0x7a3a4a), box(0.14, 0.05, 0.015, 0, 0.62, -tl / 2 - 0.01, 0xf5efe0));
      heldFossil(HOLDS.fossil[held], 0.66, out);
      break;
    }
    case 'wardrobe': { // 옷장: 문 두 짝 + 지우개 손잡이
      const bw = W * 0.92, bl = L * 0.8, bh = 1.7;
      out.push(box(bw, bh - 0.1, bl, 0, 0.1 + (bh - 0.1) / 2, 0, bark), box(bw + 0.02, 0.1, bl + 0.02, 0, 0.05, 0, dark(bark, 0.8)), box(bw + 0.08, 0.08, bl + 0.06, 0, bh + 0.04, 0, inner));
      for (const s of [-1, 1]) {
        out.push(box(bw / 2 - 0.04, bh - 0.28, 0.03, s * (bw / 4), 0.95, -bl / 2 - 0.01, inner), box(bw / 2 - 0.16, bh - 0.6, 0.01, s * (bw / 4), 0.95, -bl / 2 - 0.03, dark(inner, 0.9)));
        out.push(...onFront(grain(wd, inner, bw / 2 - 0.2, bh - 0.7, rand, 2), s * (bw / 4), 0.95, -bl / 2 - 0.035));
        out.push(box(0.04, 0.045, 0.035, s * 0.045, 0.92, -bl / 2 - 0.035, ERASER[0]), box(0.04, 0.035, 0.035, s * 0.045, 0.96, -bl / 2 - 0.035, ERASER[1]));
      }
      break;
    }
    case 'bookshelf': { // 책장: 칸마다 키가 다른 책 + 연필심 꽂이
      const bw = W * 0.92, bl = L * 0.7, bh = 1.7;
      for (const s of [-1, 1]) {
        out.push(box(0.05, bh, bl, s * (bw / 2 - 0.025), bh / 2, 0, bark));
        out.push(...place(grain(wd, bark, bl, bh * 0.8, rand, 2), s * bw / 2, bh / 2, 0, s * Math.PI / 2));
      }
      out.push(box(bw, bh, 0.03, 0, bh / 2, bl / 2 - 0.015, dark(bark, 0.8)), box(bw + 0.04, 0.05, bl + 0.02, 0, bh, 0, inner));
      const shelves = [0.05, 0.47, 0.89, 1.31];
      for (const y of shelves) out.push(box(bw - 0.1, 0.04, bl - 0.03, 0, y, 0, inner));
      shelves.forEach((y, k) => {
        let x = -bw / 2 + 0.07;
        const stop = k === 2 ? bw / 2 - 0.2 : bw / 2 - 0.07;
        while (x < stop - 0.05) {
          const w = 0.04 + rand() * 0.04, h = 0.22 + rand() * 0.12;
          if (rand() < 0.12) { x += 0.06; continue; }
          const lean = rand() < 0.1 && x + w + 0.08 < stop ? 0.25 : 0;
          out.push(paint(new THREE.BoxGeometry(w, h, bl * 0.75).translate(0, h / 2, 0).rotateZ(-lean).translate(x + w / 2 + lean * 0.1, y + 0.02, 0), BOOKS[Math.floor(rand() * BOOKS.length)]));
          x += w + 0.006 + lean * 0.12;
        }
        if (k === 2) {
          out.push(cyl(0.045, 0.12, bw / 2 - 0.12, y + 0.08, 0, inner, 'y', 8));
          for (const t of [-0.25, 0, 0.3]) out.push(cyl(0.008, 0.18, 0, 0, 0, LEAD, 'y', 6).rotateZ(t).translate(bw / 2 - 0.12, y + 0.15, t * 0.04));
        }
      });
      break;
    }
    case 'fishtank': { // 어항: 돌멩이 받침 · 물 · 넣은 물고기 (제 색) · 반짝이는 돌
      const tw = W * 0.84, tl = L * 0.6;
      for (let r = 0; r < 2; r++) {
        let x = -W * 0.45;
        while (x < W * 0.45 - 0.05) {
          const w = Math.min(0.18 + rand() * 0.12, W * 0.45 - x);
          out.push(box(w - 0.015, 0.14, L * 0.7, x + w / 2, 0.075 + r * 0.15, 0, STONES3[Math.floor(rand() * 4)]));
          x += w;
        }
      }
      out.push(box(W * 0.94, 0.05, L * 0.78, 0, 0.33, 0, STONES3[2]));
      out.push(box(tw, 0.42, tl, 0, 0.57, 0, 0x8fd3ea), box(tw - 0.04, 0.05, tl - 0.02, 0, 0.385, 0, 0xd8c8a0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(box(0.03, 0.45, 0.03, sx * tw / 2, 0.57, sz * tl / 2, 0x3a4a52));
      for (const sz of [-1, 1]) out.push(box(tw + 0.03, 0.03, 0.03, 0, 0.79, sz * tl / 2, 0x3a4a52));
      for (const sx of [-1, 1]) out.push(box(0.03, 0.03, tl + 0.03, sx * tw / 2, 0.79, 0, 0x3a4a52));
      const fish = HOLDS.fish[held];
      const fc = fish?.color ?? 0xf08a3c;
      const fz = -tl / 2;
      out.push(sphere(0.065, -0.04, 0.6, fz, fc, 1.5, 0.85, 0.55), paint(new THREE.ConeGeometry(0.055, 0.09, 4).rotateZ(-Math.PI / 2).translate(0.09, 0.6, fz), dark(fc, 0.85)), sphere(0.012, -0.11, 0.615, fz - 0.03, 0x1a1a1a, 1, 1, 1, 5));
      for (const [x, h] of [[-0.28, 0.2], [-0.24, 0.14], [0.28, 0.16]]) out.push(box(0.025, h, 0.02, x, 0.41 + h / 2, fz - 0.005, 0x4f9a45));
      for (const [x, y] of [[-0.12, 0.7], [-0.1, 0.75]]) out.push(sphere(0.014, x, y, fz - 0.005, 0xffffff, 1, 1, 1, 5));
      for (const [x, z] of [[-W * 0.44, -L * 0.32], [W * 0.44, -L * 0.32]]) out.push(gem(0.045, x, 0.4, z, SHINY, 1.6), gem(0.03, x + 0.04, 0.38, z + 0.03, mix(SHINY, 0xffffff, 0.3), 1.4, 0.5));
      out.push(gem(0.03, 0.15, 0.42, fz - 0.005, SHINY, 1.4));
      break;
    }
    case 'lamp': { // 반짝이 조명: 볼펜 용수철 기둥 위에 빛나는 반짝이는 돌
      out.push(cyl(0.13, 0.05, 0, 0.025, 0, STONES3[2], 'y', 8));
      for (let i = 0; i < 12; i++) out.push(paint(new THREE.TorusGeometry(0.045, 0.012, 4, 8).rotateX(Math.PI / 2 + (i % 2 ? 0.15 : -0.15)).translate(0, 0.09 + i * 0.08, 0), SPRING));
      out.push(cyl(0.035, 0.08, 0, 1.03, 0, dark(SPRING, 0.8), 'y', 6));
      out.push(gem(0.12, 0, 1.25, 0, SHINY, 1.7), gem(0.06, 0.09, 1.14, 0.02, mix(SHINY, 0xffffff, 0.35), 1.6, -0.5), gem(0.055, -0.08, 1.13, -0.02, mix(SHINY, 0x9fd3e6, 0.5), 1.6, 0.5));
      break;
    }
    case 'bearrug': { // 곰털 깔개: 바닥에 깐 둥근 곰 모양 털 깔개 (앞 -z 쪽에 곰 얼굴, 네 귀퉁이에 발톱 달린 발)
      const rw = W * 0.42, rl = L * 0.36;
      out.push(cyl(1, 0.03, 0, 0.015, 0, BEAR, 'y', 18).scale(rw, 1, rl).translate(0, 0, 0.04));
      out.push(cyl(1, 0.012, 0, 0.034, 0, mix(BEAR, 0xffffff, 0.25), 'y', 16).scale(rw * 0.72, 1, rl * 0.7).translate(0, 0, 0.04));
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; out.push(sphere(0.07, Math.cos(a) * rw * 0.97, 0.03, 0.04 + Math.sin(a) * rl * 0.97, dark(BEAR, 0.92), 1, 0.35, 1, 6)); } // 보송한 가장자리
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const px = sx * rw * 0.82, pz = 0.04 + sz * rl * 0.62;
        out.push(sphere(0.13, px, 0.04, pz, dark(BEAR, 0.88), 1, 0.4, 1, 8));
        for (const k of [-1, 0, 1]) out.push(paint(new THREE.ConeGeometry(0.025, 0.08, 5).rotateX((Math.PI / 2) * sz).translate(px + k * 0.06, 0.05, pz + sz * 0.14), BEAR_CLAW));
      }
      const hz = 0.04 - rl - 0.12; // 얼굴은 앞쪽 가장자리에 살짝 올라와 있다
      out.push(sphere(0.26, 0, 0.09, hz, BEAR, 1, 0.55, 0.9, 10), sphere(0.12, 0, 0.13, hz - 0.13, BEAR_MUZZLE, 1, 0.6, 0.8, 8), sphere(0.04, 0, 0.18, hz - 0.21, BEAR_NOSE, 1.3, 0.8, 1, 6));
      for (const s of [-1, 1]) out.push(sphere(0.09, s * 0.2, 0.15, hz + 0.1, BEAR, 1, 0.8, 0.6, 7), sphere(0.05, s * 0.2, 0.16, hz + 0.06, BEAR_MUZZLE, 1, 0.8, 0.5, 6), sphere(0.03, s * 0.1, 0.18, hz - 0.12, BEAR_NOSE, 1, 1, 1, 6));
      break;
    }
    case 'teddy': { // 곰 인형: 애기곰의 털로 만든 앉은 곰 인형 (앞 -z), 품에 작은 꿀단지
      out.push(sphere(0.2, 0, 0.22, 0.02, BEAR, 1, 1.05, 0.9, 10), sphere(0.13, 0, 0.22, -0.1, BEAR_MUZZLE, 1, 1.1, 0.5, 8)); // 몸 · 배
      out.push(sphere(0.17, 0, 0.54, 0, BEAR, 1, 0.95, 0.95, 10)); // 머리
      out.push(sphere(0.075, 0, 0.5, -0.14, BEAR_MUZZLE, 1.1, 0.85, 0.8, 8), sphere(0.028, 0, 0.53, -0.2, BEAR_NOSE, 1.3, 0.9, 1, 6));
      for (const s of [-1, 1]) {
        out.push(sphere(0.065, s * 0.13, 0.68, 0, BEAR, 1, 1, 0.6, 8), sphere(0.035, s * 0.13, 0.68, -0.03, BEAR_MUZZLE, 1, 1, 0.4, 6)); // 귀
        out.push(sphere(0.022, s * 0.065, 0.58, -0.15, BEAR_NOSE, 1, 1, 0.7, 6)); // 눈
        out.push(sphere(0.085, s * 0.12, 0.07, -0.14, BEAR, 1, 0.8, 1.3, 8), sphere(0.05, s * 0.12, 0.07, -0.25, BEAR_MUZZLE, 1, 1, 0.4, 6)); // 다리 · 발바닥
        out.push(sphere(0.065, s * 0.15, 0.27, -0.12, BEAR, 0.9, 1.4, 0.9, 8)); // 팔
      }
      out.push(cyl(0.06, 0.09, 0, 0.27, -0.2, 0xf0b545, 'y', 10), cyl(0.065, 0.02, 0, 0.32, -0.2, 0xffd35a, 'y', 10)); // 꿀단지
      break;
    }
    case 'rocker': { // 흔들의자: 단단한 원목 + 고양이 털뭉치를 자아 엮은 앉는 자리·등받이
      const R = 1.2;
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
        const t = -0.4 + i * 0.16;
        out.push(paint(new THREE.BoxGeometry(0.05, 0.05, 0.21).rotateX(-t).translate(s * 0.27, R + 0.03 - Math.cos(t) * R, Math.sin(t) * R), dark(bark, 0.9)));
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(cyl(0.028, 0.38, sx * 0.27, 0.24, sz * 0.18, bark, 'y', 6));
      out.push(box(0.58, 0.05, 0.5, 0, 0.42, -0.02, bark));
      for (let i = 0; i < 6; i++) out.push(box(0.52, 0.012, 0.014, 0, 0.452, -0.22 + i * 0.08, WHISKER), box(0.014, 0.016, 0.44, -0.2 + i * 0.08, 0.455, -0.02, WHISKER));
      for (const s of [-1, 1]) out.push(cyl(0.03, 0.66, s * 0.27, 0.75, 0.22, bark, 'y', 6), box(0.05, 0.04, 0.42, s * 0.3, 0.62, 0.02, inner), cyl(0.022, 0.2, s * 0.3, 0.52, -0.16, bark, 'y', 6));
      out.push(box(0.62, 0.08, 0.05, 0, 1.06, 0.22, bark), ...onFront(grain(wd, bark, 0.6, 0.08, rand, 1), 0, 1.06, 0.195));
      for (let j = 0; j < 5; j++) out.push(box(0.012, 0.56, 0.012, -0.16 + j * 0.08, 0.74, 0.22, WHISKER));
      for (const y of [0.6, 0.78, 0.96]) out.push(box(0.5, 0.012, 0.012, 0, y, 0.215, WHISKER));
      break;
    }
    // 벽에 거는 것: 등(+z)이 벽에 붙는다
    case 'frame': { // 나뭇가지 액자 + 크레파스 그림
      const zc = L / 2 - 0.14, y = 1.3, fw = 0.42, fh = 0.34, zf = zc - 0.012;
      out.push(box(fw - 0.03, fh - 0.03, 0.02, 0, y, zc, 0xfaf4e4));
      out.push(box(fw - 0.06, fh * 0.45, 0.004, 0, y + fh * 0.16, zf, mix(CRAYON[0], 0xffffff, 0.45)), box(fw - 0.06, fh * 0.3, 0.004, 0, y - fh * 0.24, zf, CRAYON[3]));
      out.push(cyl(0.035, 0.006, 0.1, y + 0.08, zf - 0.002, CRAYON[2], 'z', 7), box(0.07, 0.06, 0.004, -0.08, y - 0.06, zf - 0.002, CRAYON[1]), box(0.08, 0.012, 0.004, -0.08, y - 0.02, zf - 0.003, CRAYON[4]));
      for (let i = 0; i < 3; i++) out.push(box(0.08, 0.01, 0.004, -0.09 + i * 0.09, y + 0.11 - (i % 2) * 0.02, zf - 0.003, 0xffffff));
      out.push(cyl(0.022, fw + 0.08, 0, y + fh / 2, zc - 0.01, BRANCH.bark, 'x', 5), cyl(0.022, fw + 0.06, 0.01, y - fh / 2, zc - 0.01, dark(BRANCH.bark, 0.9), 'x', 5));
      for (const s of [-1, 1]) out.push(cyl(0.022, fh + 0.08, s * fw / 2, y, zc - 0.012, s > 0 ? BRANCH.bark : dark(BRANCH.bark, 0.92), 'y', 5));
      break;
    }
    case 'bugbox': { // 곤충 표본 상자: 넣은 곤충을 제 색으로
      const zc = L / 2 - 0.15, y = 1.3, zf = zc - 0.045;
      out.push(box(0.38, 0.3, 0.08, 0, y, zc, inner), box(0.32, 0.24, 0.01, 0, y, zc - 0.041, 0xf5efe0));
      for (const s of [-1, 1]) out.push(box(0.38, 0.03, 0.02, 0, y + s * 0.135, zc - 0.05, bark), box(0.03, 0.3, 0.02, s * 0.175, y, zc - 0.05, bark));
      const bug = HOLDS.bug[held];
      const c = bug?.color ?? 0xe03a2f, c2 = bug?.color2 ?? 0x1d1d1d;
      if (BUG_WINGS.has(bug?.model)) {
        const big = bug.model === 'butterfly';
        for (const s of [-1, 1]) {
          out.push(sphere(big ? 0.06 : 0.07, s * (big ? 0.055 : 0.06), y + 0.025, zf, c, big ? 1 : 1.2, big ? 0.85 : 0.35, 0.15, 6));
          out.push(sphere(big ? 0.045 : 0.06, s * (big ? 0.045 : 0.055), y - 0.035, zf, big ? c : mix(c, 0xffffff, 0.3), 1, big ? 0.8 : 0.3, 0.15, 6));
        }
        out.push(sphere(0.018, 0, y, zf - 0.008, c2, 1, 4, 1, 6));
      } else {
        out.push(sphere(0.06, 0, y - 0.01, zf - 0.005, c, 0.95, 1.15, 0.5), sphere(0.03, 0, y + 0.065, zf - 0.005, c2, 1, 0.8, 0.6, 6));
        for (const [x, yy] of [[-0.025, 0.01], [0.025, -0.02], [0, -0.05]]) out.push(sphere(0.012, x, y + yy, zf - 0.035, c2, 1, 1, 0.4, 5));
        for (const s of [-1, 1]) for (const yy of [0.02, -0.03]) out.push(box(0.05, 0.008, 0.006, s * 0.07, y + yy, zf, c2));
      }
      out.push(sphere(0.012, 0, y + 0.09, zf - 0.02, 0xd04040, 1, 1, 1, 5));
      break;
    }
    // 눈사람 굿즈 (눈사람을 만들면 받는다, shared/snow.js): 앞은 -z
    case 'snowframe': { // 벽에 거는 액자: 하늘색 밤하늘에 눈사람과 눈송이
      const zc = L / 2 - 0.14, y = 1.3, fw = 0.42, fh = 0.42, zf = zc - 0.012;
      out.push(box(fw, fh, 0.03, 0, y, zc, 0xe9eef5), box(fw - 0.06, fh - 0.06, 0.004, 0, y, zf, 0x9cc8ee), box(fw - 0.06, 0.08, 0.004, 0, y - fh / 2 + 0.07, zf - 0.001, 0xffffff));
      out.push(...snowFig(0, y - 0.14, zf - 0.01, 0.75, 0xe2574c, true));
      for (const [x, yy] of [[-0.13, 0.12], [0.12, 0.14], [-0.08, 0.02], [0.14, 0.0], [0.03, 0.16]]) out.push(sphere(0.011, x, y + yy, zf - 0.004, 0xffffff, 1, 1, 0.4, 5));
      for (const s2 of [-1, 1]) out.push(box(0.03, fh + 0.03, 0.04, s2 * fw / 2, y, zc - 0.01, 0xc94f45), box(fw + 0.03, 0.03, 0.04, 0, y + s2 * fh / 2, zc - 0.01, 0xc94f45));
      break;
    }
    case 'snowdoll': // 앉혀 두는 눈사람 인형 (파란 목도리, 양동이 모자)
      out.push(...snowFig(0, 0, 0, 1.6, 0x3d6fc4));
      out.push(cyl(0.075, 0.1, 0, 0.66, 0, 0x5a6a78, 'y', 10, 0.09), cyl(0.1, 0.012, 0, 0.6, 0, 0x5a6a78, 'y', 10));
      break;
    case 'snowglobe': { // 스노볼: 나무 받침 위 유리구슬 안에 작은 눈사람과 눈
      out.push(cyl(0.16, 0.1, 0, 0.05, 0, 0x8a5a36, 'y', 14, 0.13), cyl(0.135, 0.02, 0, 0.11, 0, 0xd9b25a, 'y', 14));
      out.push(sphere(0.12, 0, 0.13, 0, 0xffffff, 1, 0.25, 1, 12));
      out.push(...snowFig(0, 0.14, 0, 0.7, 0xe2574c));
      // 유리구슬: 속이 보이게 가는 테두리 고리만 (가구는 한 덩어리 도형이라 반투명을 못 쓴다)
      for (const r of [0, Math.PI / 3, -Math.PI / 3]) out.push(paint(new THREE.TorusGeometry(0.17, 0.006, 4, 28).rotateY(r).translate(0, 0.27, 0), 0xd8f2ff));
      out.push(paint(new THREE.TorusGeometry(0.17, 0.006, 4, 28).rotateX(Math.PI / 2).translate(0, 0.27, 0), 0xd8f2ff));
      for (let i = 0; i < 7; i++) { const a = rand() * Math.PI * 2, r = 0.04 + rand() * 0.08; out.push(sphere(0.008, Math.cos(a) * r, 0.2 + rand() * 0.15, Math.sin(a) * r - 0.08, 0xffffff, 1, 1, 1, 4)); }
      break;
    }
    default: out.push(box(W * 0.8, 0.4, L * 0.8, 0, 0.2, 0, inner));
  }
  return out;
}
function furnGeometry(lot, h, f) {
  const d = houseItem(f[0]).def;
  const cells = furnCells(f);
  const [ax, az] = furnWorld(lot, h, cells[0][0], cells[0][1]);
  const [bx, bz] = furnWorld(lot, h, cells.at(-1)[0], cells.at(-1)[1]);
  // 방향 r: 등이 0 앞(+z) · 1 왼쪽(-x) · 2 뒤(-z) · 3 오른쪽(+x)
  return furnShape(f[0], d.size[0] * 0.5, d.size[1] * 0.5, f[4], rng(f.join(':'))).map((g) => g.rotateY((-f[3] * Math.PI) / 2).translate((ax + bx) / 2, 0.1, (az + bz) / 2));
}

// ── 집 안 (들어간 집 하나만 그린다) ── 집 레벨 크기의 네모 방. 마루·벽은 바깥에 쓴 바닥·벽 나무 (결 무늬까지). 카메라 쪽(앞) 벽은 낮게
const ROOM_H = 2.4;
export function roomGeometry(lot, h) {
  const [ox, oz] = roomOrigin(lot);
  const [W, D] = roomSize(h).map((n) => n * FC);
  const fw = woodOf(floors(h)[0]?.[0] ?? 'floor_oak');
  const wallId = h.parts.find(([id]) => houseItem(id)?.def.kind === 'wall')?.[0] ?? 'wall_oak';
  const ww = woodOf(wallId);
  const rand = rng(`room${lot}`);
  const parts = [box(40, 0.1, 30, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥
  // 마루: 줄마다 길이가 다른 널빤지 (이음매가 엇갈림) + 나무 결
  const shades = [fw.inner, dark(fw.inner, 0.93), mix(fw.inner, fw.bark, 0.12)];
  for (let k = 0; k < D / 0.5; k++) {
    const z = oz - D / 2 + 0.25 + k * 0.5;
    for (let x = -W / 2, first = true; x < W / 2 - 0.01; first = false) {
      const len = Math.min(W / 2 - x, first ? 0.3 + rand() * 1.1 : 1.2 + rand() * 0.9);
      const c = shades[Math.floor(rand() * shades.length)];
      parts.push(box(len - 0.016, 0.1, 0.48, ox + x + len / 2, 0.05, z, c));
      if (len > 0.5 && rand() < 0.5) parts.push(...onTop(grain(fw, c, len, 0.4, rand, 1), ox + x + len / 2, 0.1, z));
      x += len;
    }
  }
  // 통나무 벽: 길이 len, 가운데 (x, z), 옆벽이면 돌려서. inSide: 방 안쪽이 돌리기 전 +z(1) 인지 -z(-1) 인지 (결 무늬를 그쪽에)
  const hard = ww.tree === 'hard';
  const wall = (len, x, z, side, hgt, inSide) => {
    const n = Math.max(1, Math.round(hgt / (hard ? 0.3 : 0.2)));
    const s = hgt / n;
    const r = s * 0.56;
    for (let k = 0; k < n; k++) {
      const y = 0.1 + s * (k + 0.5);
      const c = k % 2 ? dark(ww.bark, 0.88) : ww.bark;
      const gs = [cyl(r, len, 0, y, 0, c, 'x', 6, r, true), ...place(grain(ww, c, len * 0.9, s * 0.5, rand, Math.max(1, Math.round(len / 1.6))), 0, y, inSide * r * 0.87, inSide > 0 ? 0 : Math.PI)];
      for (const g of gs) parts.push((side ? g.rotateY(Math.PI / 2) : g).translate(x, 0, z));
    }
  };
  wall(W + 0.2, ox, oz - D / 2, false, ROOM_H, 1); // 뒤
  wall(D, ox - W / 2, oz, true, ROOM_H, 1); // 왼쪽 (돌리면 +z → +x)
  wall(D, ox + W / 2, oz, true, ROOM_H, -1); // 오른쪽
  const side = (W - 1) / 2; // 앞 벽: 가운데 1m 는 문
  wall(side + 0.1, ox - W / 2 + side / 2 - 0.05, oz + D / 2, false, 0.5, -1);
  wall(side + 0.1, ox + W / 2 - side / 2 + 0.05, oz + D / 2, false, 0.5, -1);
  for (const sx of [-1, 1]) {
    if (!hard) parts.push(cyl(0.13, ROOM_H, ox + sx * W / 2, 0.1 + ROOM_H / 2, oz - D / 2, dark(ww.bark, 0.78)), cyl(0.13, 0.5, ox + sx * W / 2, 0.35, oz + D / 2, dark(ww.bark, 0.78)));
    parts.push(cyl(0.1, 0.5, ox + sx * 0.55, 0.35, oz + D / 2, dark(ww.bark, 0.78))); // 문틀
  }
  // 창문 벽을 끼운 집이면 옆벽에 창 (벽 가구가 안 걸린 벽만): 빛 드는 유리 · 나뭇가지 창살 · 창턱
  if (h.parts.some(([id]) => houseItem(id)?.def.kind === 'window')) {
    for (const [rot, sx] of [[1, -1], [3, 1]]) {
      if (h.furn.some((f) => houseItem(f[0])?.def.wall && f[3] === rot)) continue;
      const x = ox + sx * (W / 2 - 0.11);
      parts.push(box(0.02, 0.62, 0.82, x, 1.45, oz, 0xcfeefa));
      for (const t of [-1, 1]) parts.push(box(0.06, 0.74, 0.06, x - sx * 0.02, 1.45, oz + t * 0.44, ww.inner), box(0.06, 0.06, 0.94, x - sx * 0.02, 1.45 + t * 0.34, oz, ww.inner));
      parts.push(box(0.16, 0.05, 1.0, x - sx * 0.06, 1.1, oz, ww.inner), cyl(0.018, 0.62, x - sx * 0.03, 1.45, oz, BRANCH.bark, 'y', 5), cyl(0.018, 0.82, x - sx * 0.03, 1.45, oz, BRANCH.bark, 'z', 5));
    }
  }
  // 문 앞 깔개: 엮은 줄무늬
  parts.push(box(1, 0.04, 0.5, ox, 0.12, oz + D / 2 - 0.25, 0x8a5a3a));
  for (let i = 0; i < 3; i++) parts.push(box(0.92, 0.045, 0.05, ox, 0.12, oz + D / 2 - 0.4 + i * 0.15, 0xc9a06a));
  for (const f of h.furn) parts.push(...furnGeometry(lot, h, f));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}
export function createRoomView(scene) {
  const group = new THREE.Group();
  scene.add(group);
  let mesh = null;
  return {
    show(lot, home) {
      if (mesh) { group.remove(mesh); mesh.geometry.dispose(); mesh.children[0]?.geometry.dispose(); mesh = null; }
      if (!lot || !home) return;
      mesh = new THREE.Mesh(roomGeometry(lot, home), vertexColorToon);
      mesh.frustumCulled = false;
      group.add(addOutline(mesh, 0.02));
    },
  };
}

// 문 앞 표지 (home.door): 0 열림 · 1 내가 집에 있을 때만 · 2 닫힘
export const DOOR_SIGN = [{ icon: '🟢', name: '열림' }, { icon: '🟡', name: '내가 있을 때만', sign: '주인이 있을 때만' }, { icon: '🔒', name: '닫힘' }];
const doorSignHtml = (home) => hasDoorPart(home) ? `<p class="inv-help"><b>문 표지</b>: 친구가 우리 집에 들어올 수 있는지 골라요</p><div class="btns">${DOOR_SIGN.map((d, i) => `<button type="button" data-door="${i}" class="${home.door === i ? 'on' : ''}">${d.icon} ${d.name}</button>`).join('')}</div>` : '';
// 집 레벨 (집 안 크기) · 넓히기 버튼
function houseLvHtml(home, { bag, lv, shop, money }) {
  const now = home.lv ?? 1;
  const [W, D] = roomSize(home).map((n) => n * FC);
  let h = `<p class="inv-help"><b>집 Lv${now}</b> · 집 안 ${W} × ${D}m</p>`;
  if (!hasDoorPart(home) || now >= HOUSE_LV_MAX) return h;
  const up = HOUSE_UP[now - 1];
  const price = houseUpPrice(home, shop);
  const why = cannotUpHouse(home, { bag, lv, shop, money });
  const need = Object.entries(up.cost).map(([m, k]) => `${MATS[m].name} ${Math.min(countMat(bag, m), k)}/${k}`).join(' · ') + (price ? ` · ${fmtC(price)}` : '');
  return `${h}<div class="btns"><button type="button" data-homeup="1" ${why ? 'disabled' : ''}>집 넓히기 → Lv${now + 1}</button></div><p class="inv-help">${need}${why && why !== LACK ? `<br>${esc(why)}` : ''}</p>`;
}
const bindHouseLv = (el, send) => el.querySelector('button[data-homeup]')?.addEventListener('click', () => send('homeUp'));
const hasDoorPart = (home) => home.parts.some(([id]) => houseItem(id)?.def.kind === 'door');
const bindDoorSign = (el, send) => { for (const b of el.querySelectorAll('button[data-door]')) b.onclick = () => send('homeDoor', Number(b.dataset.door)); };

// ── 짓기 창 (내 집 터 가까이에서 X): 창 안의 칸 격자를 눌러 끼우고 뗀다 ──
// 격자는 길에서 집을 바라본 모습: 아래가 앞(마당·길), 칸 사이 가는 줄이 벽 자리
let pick = null; // 고른 부품 id
export function renderHomePanel(el, { lot, home, bag, lv = 0, shop = 0, money = 0, send }) {
  let h = `<h3>내 집 터 ${lot}번 <small>${lv ? `가구 공방 Lv${lv}${lv < 5 ? ' · 레벨이 오르면 땅이 넓어져요' : ''}` : ''}</small></h3>`;
  if (!lot) { el.innerHTML = `${h}<p class="inv-help">아직 내 집 터가 없어요. 선생님께 여쭤봐요.</p>`; return; }
  if (!lv) { el.innerHTML = `${h}<p class="inv-help">가구 공방이 <b>Lv1</b>이 되면 집을 지을 수 있어요.</p>`; return; }
  const mine = [...bag].filter(([id, n]) => n > 0 && houseItem(id) && !houseItem(id).furn && !['roof', 'trim'].includes(houseItem(id).def.kind));
  if (pick && !mine.some(([id]) => id === pick)) pick = null;
  h += '<div class="home-pick">' + (mine.length ? mine.map(([id, n]) => {
    const it = houseItem(id);
    return `<button type="button" data-pick="${id}" class="${id === pick ? 'on' : ''}" style="${it.tree ? `border-color:${treeColor(it.tree)}` : ''}">${it.def.icon} ${esc(it.name)} <b>${n}</b></button>`;
  }).join('') : '<p class="inv-help">가방에 집 부품이 없어요.<br>가구 공방 작업대에서 먼저 만들어 와요.</p>') + '</div>';
  const kind = pick && houseItem(pick).def.kind;
  h += `<p class="inv-help">${pick ? `<b>${esc(houseItem(pick).name)}</b>: ${kind === 'floor' ? '빈 칸' : kind === 'deco' ? '마당 칸' : '칸 사이 줄'}을 눌러 끼워요.` : '먼저 부품을 고르고, 아래 네모 칸을 눌러요.'} 끼운 것을 다시 누르면 빠져서 가방으로 돌아와요.</p>`;
  // 격자: 줄(행) 1 ~ 2*ROWS+1 이 뒤 → 앞 (홀수 줄 = 가로 벽 자리, 짝수 줄 = 칸과 세로 벽 자리), 그 아래 마당 두 줄
  const at = new Map(home.parts.map(([id, x, z, s]) => [`${x},${z},${s}`, id]));
  const has = (x, z) => at.has(`${x},${z},-1`);
  let g = '';
  const slot = (row, col, x, z, s, cls) => {
    const id = at.get(`${x},${z},${s}`);
    const it = id && houseItem(id);
    const bg = it ? (it.tree ? hex(s === -1 ? WOOD_BY_ID[it.tree].inner : WOOD_BY_ID[it.tree].bark) : '#cbb89a') : ''; // 벽은 껍질 색 (빈 벽 자리와 구별)
    g += `<button type="button" class="${cls}${id ? ' full' : ''}" style="grid-row:${row};grid-column:${col}${bg ? `;background:${bg}` : ''}" data-x="${x}" data-z="${z}" data-s="${s}" title="${id ? esc(it.name) : ''}">${id && it.def.kind !== 'wall' ? it.def.icon : ''}</button>`;
  };
  for (let k = 1; k <= ROWS * 2 + 1; k++) {
    for (let c = 1; c <= COLS * 2 + 1; c++) {
      if (k % 2 && c % 2 === 0) { const x = c / 2 - 1; const z = ROWS - (k - 1) / 2; slot(k, c, x, z, 0, `he${has(x, z) || has(x, z - 1) ? ' near' : ''}`); }
      if (k % 2 === 0 && c % 2) { const x = (c - 1) / 2; const z = ROWS - k / 2; slot(k, c, x, z, 1, `ve${has(x, z) || has(x - 1, z) ? ' near' : ''}`); }
      if (k % 2 === 0 && c % 2 === 0) { const x = c / 2 - 1; const z = ROWS - k / 2; slot(k, c, x, z, -1, `ce${cellOpen(x, z, lv) ? '' : ' lock'}`); }
    }
  }
  for (const [k, z] of [[ROWS * 2 + 3, -1], [ROWS * 2 + 4, -2]]) for (let x = 0; x < COLS; x++) slot(k, x * 2 + 2, x, z, -1, 'ce yard');
  h += `<div class="home-grid">${g}<span class="home-yard" style="grid-row:${ROWS * 2 + 2}">▼ 마당 (길 쪽)</span></div>`;
  // 지붕 · 주춧돌 테두리
  const n = floors(home).length;
  const roofs = [...bag].filter(([id, k]) => k > 0 && houseItem(id)?.def.kind === 'roof');
  h += '<div class="btns">';
  if (home.roof) h += `<button type="button" data-roofoff="1">${houseItem(home.roof[0]).def.icon} 지붕 내리기</button>`;
  else for (const [id, k] of roofs) h += `<button type="button" data-roof="${id}" ${k >= n && n ? '' : 'disabled'}>${houseItem(id).def.icon} 지붕 올리기 (${esc(houseItem(id).name)} ${k}/${n})</button>`;
  for (const [id] of [...bag].filter(([i, k]) => k > 0 && houseItem(i)?.def.kind === 'trim')) h += `<button type="button" data-trim="${id}">주춧돌 테두리 두르기</button>`;
  h += '</div>';
  if (!home.roof && !roofs.length) h += `<p class="inv-help">지붕 조각이 바닥 칸 수(${n})만큼 있으면 지붕을 올려요.<br>바닥을 넓히면 지붕이 내려와요.</p>`;
  h += houseLvHtml(home, { bag, lv, shop, money });
  h += doorSignHtml(home);
  el.innerHTML = h;
  bindDoorSign(el, send);
  bindHouseLv(el, send);
  const rerender = () => renderHomePanel(el, { lot, home, bag, lv, shop, money, send });
  for (const b of el.querySelectorAll('button[data-pick]')) b.onclick = () => { pick = pick === b.dataset.pick ? null : b.dataset.pick; rerender(); };
  for (const b of el.querySelectorAll('.home-grid button')) {
    b.onclick = () => {
      const [x, z, s] = ['x', 'z', 's'].map((k) => Number(b.dataset[k]));
      if (b.classList.contains('full')) send('homeTake', [x, z, s]);
      else if (pick) send('homePut', [pick, x, z, s]);
    };
  }
  el.querySelector('button[data-roofoff]')?.addEventListener('click', () => send('homeRoofOff'));
  for (const b of el.querySelectorAll('button[data-roof]')) b.onclick = () => send('homeRoof', b.dataset.roof);
  for (const b of el.querySelectorAll('button[data-trim]')) b.onclick = () => send('homeTrim', b.dataset.trim);
}

// ── 꾸미기 창 (내 집 안에서 X): 가방의 가구 고르기 → 바닥 칸 누르기 = 놓기, 가구 누르기 = 들기 ──
let deco = { pick: null, rot: 0, held: null };
export function renderDecoPanel(el, { lot, home, bag, lv = 0, shop = 0, money = 0, send }) {
  const mine = [...bag].filter(([id, n]) => n > 0 && houseItem(id)?.furn);
  if (deco.pick && !mine.some(([id]) => id === deco.pick)) deco.pick = null;
  const d = deco.pick && houseItem(deco.pick).def;
  const helds = d?.holds ? [...bag].filter(([id, n]) => n > 0 && HOLDS[d.holds][id]) : [];
  if (!helds.some(([id]) => id === deco.held)) deco.held = helds[0]?.[0] ?? null;
  let h = `<h3>집 꾸미기 <small>가구 ${home.furn.length}개</small></h3><div class="home-pick">`;
  h += mine.length ? mine.map(([id, n]) => {
    const it = houseItem(id);
    return `<button type="button" data-pick="${id}" class="${id === deco.pick ? 'on' : ''}" style="${it.tree ? `border-color:${treeColor(it.tree)}` : ''}">${it.def.icon} ${esc(it.name)} <b>${n}</b></button>`;
  }).join('') : '<p class="inv-help">가방에 가구가 없어요.<br>가구 공방 작업대에서 먼저 만들어 와요.</p>';
  h += '</div>';
  if (d?.holds) {
    h += helds.length ? `<div class="home-pick">${helds.map(([id]) => `<button type="button" data-held="${id}" class="${id === deco.held ? 'on' : ''}">${esc(itemName(id) ?? id)}</button>`).join('')}</div>`
      : `<p class="inv-help">${esc(d.name)}에 넣을 물건이 가방에 없어요. 먼저 모아 와요.</p>`;
  }
  if (d && !d.wall) h += `<div class="btns"><button type="button" data-rot="1">돌리기 (바라보는 쪽 ${['▲', '▶', '▼', '◀'][deco.rot]})</button></div>`;
  h += `<p class="inv-help">${d ? `<b>${esc(houseItem(deco.pick).name)}</b>: ${d.wall ? '벽 바로 옆 칸' : '바닥 칸'}을 눌러 놓아요.<br>누른 칸이 가구의 왼쪽 아래예요.` : '먼저 가구를 고르고 바닥 칸을 눌러요.'}<br>놓은 가구를 다시 누르면 가방으로 와요.<br>▲ 뒤 · ▼ 앞(마당 쪽)</p>`;
  // 격자: 집 안 네모 방 전체. 위가 뒤(큰 z), 아래 가운데 두 칸이 문
  const [W, D] = roomSize(home);
  const door = new Set(roomDoorCells(home).map(String));
  const floorWood = woodOf(floors(home)[0]?.[0] ?? 'floor_oak').inner;
  const owner = new Map(); // 가구 칸 → 가구 (벽 가구가 위)
  for (const f of [...home.furn].sort((a, b) => !!houseItem(a[0]).def.wall - !!houseItem(b[0]).def.wall)) for (const c of furnCells(f)) owner.set(String(c), f);
  let g = '';
  for (let fz = D - 1; fz >= 0; fz--) {
    for (let fx = 0; fx < W; fx++) {
      const f = owner.get(`${fx},${fz}`);
      const it = f && houseItem(f[0]);
      const first = f && furnCells(f)[0].join() === `${fx},${fz}`;
      const isDoor = door.has(`${fx},${fz}`);
      const bg = f ? (it.tree ? treeColor(it.tree) : '#e8c98a') : isDoor ? '#8a5a3a' : hex(dark(floorWood, (fx + fz) % 2 ? 0.93 : 1));
      g += `<button type="button" ${isDoor ? 'disabled' : ''} class="${f ? 'full' : ''}" style="background:${bg}" data-x="${fx}" data-z="${fz}" title="${f ? esc(it.name) : isDoor ? '문' : ''}">${first ? it.def.icon : isDoor && fx === W / 2 - 1 ? '🚪' : ''}</button>`;
    }
  }
  h += `<div class="deco-grid" style="grid-template-columns:repeat(${W},1fr);max-width:${Math.min(288, W * 20)}px">${g}</div>`;
  h += houseLvHtml(home, { bag, lv, shop, money });
  h += doorSignHtml(home);
  el.innerHTML = h;
  bindDoorSign(el, send);
  bindHouseLv(el, send);
  const rerender = () => renderDecoPanel(el, { lot, home, bag, lv, shop, money, send });
  for (const b of el.querySelectorAll('button[data-pick]')) b.onclick = () => { deco.pick = deco.pick === b.dataset.pick ? null : b.dataset.pick; rerender(); };
  for (const b of el.querySelectorAll('button[data-held]')) b.onclick = () => { deco.held = b.dataset.held; rerender(); };
  el.querySelector('button[data-rot]')?.addEventListener('click', () => { deco.rot = (deco.rot + 1) % 4; rerender(); });
  for (const b of el.querySelectorAll('.deco-grid button')) {
    b.onclick = () => {
      const fx = Number(b.dataset.x);
      const fz = Number(b.dataset.z);
      if (b.classList.contains('full')) { send('homeFurnOff', [fx, fz]); return; }
      if (!deco.pick) return;
      const held = d.holds ? deco.held : null;
      // 벽 가구는 닿은 벽 쪽으로 저절로 돌린다 (안 되면 서버가 까닭을 알려 준다)
      const rot = d.wall ? [2, 1, 3, 0].find((r) => putFurn(structuredClone(home), deco.pick, fx, fz, r, held) === '') ?? 0 : deco.rot;
      send('homeFurn', held ? [deco.pick, fx, fz, rot, held] : [deco.pick, fx, fz, rot]);
    };
  }
}
