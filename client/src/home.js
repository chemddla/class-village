// 우리 집 (화면): 가구 공방 작업대 창 · 마을에 서 있는 집 (텐트 ~ Lv5) · 내 집 창 · 마을회관 집 창구. 규칙은 shared/house.js, 실제 만들기·짓기는 서버(server/home.js)
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WOOD_BY_ID } from '../../shared/world.js';
import { MATS, countMat } from '../../shared/ages.js';
import { FURNITURE, TREES, HOUSE_ITEMS, craftCost, craftPrice, cannotCraft, cellAt, edgeAt, floors, houseItem, HOLDS, putFurn, furnCells, doors, furnWorld, roomSize, roomDoorCells, FC, HOUSE_LV_MAX, cannotUpHouse, STAGE_NAMES, LOANS, HOUSE_NEED_LV, MOVE_PRICE, UP_LV, floorHome, stairCells, STAIR_W, floorOrigin, hasFloor, passages, passageCells, FLOOR_NAMES, FLOORS, homeZone, skinOf, skinDef, yardDef, yardSize, yardOnLot } from '../../shared/house.js';
import { makeLabel } from './label.js';
import { houseSvg } from './item-icons.js';
import { itemName, LACK } from '../../shared/shop.js';
import { fmtC } from './shop.js';
import { paint, litToon, addOutline, basic } from './materials.js';
import { floorToon, parquet } from './ground-tex.js';
import { mergeSkinned, wear, logGeometry, hewn, roofSlope } from './surface.js';
import { HOME_HOURS, openAt } from '../../shared/weather.js';
import { makeFx } from './build.js';
import { askBox } from './ask.js';
import { plushParts } from './plush.js';
import { grassBlade } from './grass.js';
import { ro } from '../../shared/josa.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
export const treeColor = (tree) => hex(WOOD_BY_ID[tree].inner);
// 가방 칸에 쓰는 모양: { icon, color }
export function houseIcon(id) {
  const it = HOUSE_ITEMS[id];
  return it && { icon: itIcon(it), color: it.tree ? treeColor(it.tree) : undefined };
}
// 집 물건 그림 (가구마다 다른 색연필 그림 · 나무 고른 것은 그 나무 색)
const itIcon = (it) => houseSvg(it.def.id, it.tree && treeColor(it.tree)) ?? it.def.icon;
const treeName = (t) => WOOD_BY_ID[t].name.replace(' 목재', '');

// 가구 공방 창 세부 탭 (고른 탭은 창을 닫았다 열어도 남는다)
const byLv = (a, b) => a.lv - b.lv;
const FURN_TABS = {
  furn: { name: (ei('🪑') + ' 가구'), help: '집 안에 놓아요', list: FURNITURE.filter((d) => !d.gift && !d.yard && !d.skin).sort(byLv) },
  wall: { name: (ei('🧻') + ' 벽지'), help: '집 안 꾸미기 창에서 방마다 발라요', list: FURNITURE.filter((d) => d.skin === 'wall').sort(byLv) },
  floor: { name: (ei('🟫') + ' 바닥'), help: '집 안 꾸미기 창에서 방마다 깔아요', list: FURNITURE.filter((d) => d.skin === 'floor').sort(byLv) },
  yard: { name: (ei('🌷') + ' 마당'), help: '내 집 구역의 집 밖 땅에 놓아요', list: FURNITURE.filter((d) => d.yard).sort(byLv) },
};
let furnTab = 'furn';
// main.js 창 위 탭 줄 [가구 | 벽지 | 바닥 | 마당 | 건물 업그레이드]
export const FURN_TAB_LIST = Object.entries(FURN_TABS).map(([k, t]) => [k, t.name]);
export const getFurnTab = () => furnTab;
export const setFurnTab = (t) => { if (FURN_TABS[t]) furnTab = t; };
// ── 공방 작업대 창 ── tree: 고른 나무 · setTree(나무) · lv: 가구 공방 레벨 · shop: 상점 레벨
export function renderFurnPanel(el, { bag, lv = 0, shop = 0, money = 0, tree, setTree, built = false, send }) {
  let h = `<h3>${lv ? `가구 공방 Lv${lv}` : '공방 작업대'} <small>집 안에 놓을 가구를 만들어요</small></h3>`;
  if (!lv) h += '<p class="inv-help">가구 공방이 <b>Lv1</b>이 되면 가구를 만들 수 있어요.<br>가구 공방 표지판 앞에서 <b>X</b>를 눌러 친구들과 함께 지어요.</p>';
  else if (lv < 5) h += '<p class="inv-help">가구 공방 레벨이 오르면 만들 것이 늘어요.<br>집 넓히기는 <b>마을회관 창구</b>에서 해요.</p>';
  const list = FURN_TABS[furnTab].list;
  h += '<div class="shop-tabs sub-tabs">' + Object.entries(FURN_TABS).map(([k, t]) => `<button type="button" data-ftab="${k}" class="${k === furnTab ? 'on' : ''}">${t.name}</button>`).join('') + '</div>';
  if (list.some((d) => 'tree' in d.cost)) h += '<div class="shop-tabs trees">' + TREES.map((t) => `<button type="button" data-tree="${t}" class="${t === tree ? 'on' : ''}" style="--wood:${treeColor(t)}">${esc(treeName(t))}<br>${countMat(bag, t)}개</button>`).join('') + '</div><p class="inv-help">위에서 고른 나무 색으로 만들어져요. 마을 · 들판 · 깊은 숲 · 안개 늪 나무를 모두 써요.</p>';
  h += '<p class="inv-label">가방에 든 재료</p><div class="chips have">' + (['branch', 'stone', 'hardwood', 'oldwood', 'flower'].filter((m) => countMat(bag, m) > 0).map((m) => `<span>${esc(MATS[m].name)} ${countMat(bag, m)}</span>`).join('') || '<span>아직 없어요</span>') + (shop ? `<span class="c">${fmtC(money)}</span>` : '') + '</div>';
  const row = (def) => {
    const id = 'tree' in def.cost ? `${def.id}_${tree}` : def.id;
    const it = HOUSE_ITEMS[id];
    const have = bag.get(id) ?? 0;
    const opts = { bag, lv, shop, money, have };
    const why = cannotCraft(id, 1, opts);
    const price = craftPrice(id, shop);
    const cost = Object.entries(craftCost(id)).map(([m, k]) => `<span class="${countMat(bag, m) < k ? 'lack' : ''}">${esc(MATS[m].name)} ${k}</span>`).join('');
    const head = `<div class="nm">${itIcon(it)} ${esc(it.name)}${have ? ` <small>가방 ${have}</small>` : ''}</div><div class="chips">${cost}${price ? `<span class="c">${fmtC(price)}</span>` : ''}</div>`;
    if (def.lv > lv) return `<div class="shop-row owned">${head}<p class="note">${esc(why)}</p></div>`;
    const five = !cannotCraft(id, 5, opts);
    return `<div class="shop-row">${head}<div class="btns"><button type="button" data-craft="${id}" data-n="1" ${why ? 'disabled' : ''}>만들기</button>`
      + `<button type="button" data-craft="${id}" data-n="5" ${five ? '' : 'disabled'}>5개</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
  };
  h += `<p class="inv-label">${FURN_TABS[furnTab].name} <small>${FURN_TABS[furnTab].help}</small></p>` + list.map(row).join('');
  if (!built) h += '<p class="inv-help">아직 집이 없어요. <b>마을회관 창구</b>에서 텐트 키트를 받아 텐트부터 쳐요.</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-ftab]')) b.onclick = () => { furnTab = b.dataset.ftab; setTree(tree); };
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
// 통나무 지붕에 칠한 색 (집 단계 Lv4~10): 벽이 다 같은 나무라 멀리서도 단계가 구별되게
const ROOF_PAINT = { 4: 0x7d8f5a, 5: 0xb5654a, 6: 0x5f7f96, 7: 0x4f8a80, 8: 0x86658c, 9: 0x4f6390, 10: 0x94464f };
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
const wood = (g) => wear(g, 'wood'), planks = (g) => wear(g, 'plank'); // 겉면 결 (surface.js): 자작나무·황금 나무처럼 색만으로 나무인 줄 모르는 것도 있어 적어 준다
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
const rock = (r, x, y, z, color, rand) => wear(paint(new THREE.IcosahedronGeometry(r, 0).scale(1 + rand() * 0.3, 0.6 + rand() * 0.25, 1 + rand() * 0.2).rotateY(rand() * Math.PI).translate(x, y, z), color), 'stone');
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
      case 'pine': case 'fir': // 옹이: 진한 동그라미에 더 진한 가운데 (전나무도)
        put(0.055, 0.045, x, y, dark(c, 0.62));
        put(0.022, 0.02, x, y, dark(c, 0.4), 0.009);
        break;
      case 'oak': case 'foak': // 길게 흐르는 결 줄 (숲 참나무도)
        if (long) put(w * (0.3 + rand() * 0.3), 0.014, x * 0.4, y, dark(c, 0.74));
        else put(0.014, h * (0.35 + rand() * 0.3), x, y * 0.4, dark(c, 0.74));
        break;
      case 'peachwood': // 붉은 빛 결
        put(long ? 0.2 : 0.03, long ? 0.03 : 0.2, x, y, mix(c, 0xb8505a, 0.4));
        break;
      case 'maple': // 주황 빛 결
        put(long ? 0.18 : 0.03, long ? 0.03 : 0.18, x, y, mix(c, 0xd8642a, 0.45));
        break;
      case 'willow': // 가늘고 옅은 결 두 줄
        put(long ? w * 0.5 : 0.01, long ? 0.01 : h * 0.5, x * 0.4, y, mix(c, 0xffffff, 0.3));
        put(long ? w * 0.35 : 0.01, long ? 0.01 : h * 0.35, x * 0.4 + (long ? 0 : 0.03), y + (long ? 0.03 : 0), mix(c, 0xffffff, 0.3));
        break;
      case 'deadwood': // 고사목: 갈라진 틈
        put(long ? 0.12 + rand() * 0.1 : 0.012, long ? 0.012 : 0.12 + rand() * 0.1, x, y, dark(c, 0.45));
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
// tips: 통나무 벽의 왼쪽(-x)·오른쪽(+x) 끝이 집 모서리인지 (모서리에서만 통나무 끝이 밖으로 나오고, 옆 벽과 이어지는 쪽은 한 통나무처럼 맞닿는다)
function edgeParts(id, kind, base, rand, tips = [1, 1]) {
  const wd = woodOf(id);
  const hard = wd.tree === 'hard';
  const out = [];
  // 통나무 쌓기 (원목 벽은 굵고, 모서리 밖으로 삐져나와 나이테가 보인다). 나뭇결은 겉면 결이 그리고, 자작나무 껍질의 검은 가로 무늬만 따로 붙인다
  const birch = wd.tree === 'birch' || wd.tree === 'sbirch';
  const logs = (y0, y1) => {
    const n = Math.max(1, Math.round((y1 - y0) / (hard ? 0.3 : 0.24)));
    const s = (y1 - y0) / n;
    const r = s * 0.56;
    for (let k = 0; k < n; k++) {
      const y = y0 + s * (k + 0.5);
      const c = k % 2 ? dark(wd.bark, 0.9) : wd.bark;
      if (hard) { // 모서리 밖으로 나온 길이가 줄마다 다르다
        const out1 = tips.map((t, i) => (t ? 0.24 + ((k * 7 + i * 3) % 4) * 0.025 : 0)), L = 1 + out1[0] + out1[1];
        const g = logGeometry(r, L, c, { seed: Math.round(y * 10), end: wd.inner, taper: 0 }).rotateZ(Math.PI / 2).translate((out1[1] - out1[0]) / 2, y, 0);
        g.userData.even = true; // 이어진 토막끼리 밝기가 다르면 벽이 세로로 끊겨 보인다
        out.push(g);
      } else { const g = wood(cyl(r, 1, 0, y, 0, c, 'x', 6, r, true)); g.userData.even = true; out.push(g); } // 끝은 모서리 기둥이 가린다
      if (birch) for (const side of [1, -1]) if (rand() < 0.6) out.push(...place(grain({ tree: 'birch' }, c, 0.8, s * 0.5, rand, 1), 0, y, side * r * 0.87, side > 0 ? 0 : Math.PI));
    }
  };
  if (kind === 'wall') { logs(0, H); return out; }
  if (kind === 'window') {
    logs(0, 0.8);
    logs(1.5, H);
    for (const s of [-1, 1]) out.push(wood(box(0.12, 0.7, 0.18, s * 0.44, 1.15, 0, wd.inner)));
    out.push(box(0.76, 0.7, 0.04, 0, 1.15, 0, 0xbfe3f0));
    // 나뭇가지 창살 (창문 벽 재료: 나뭇가지)
    for (const z of [-0.035, 0.035]) out.push(cyl(0.022, 0.7, 0, 1.15, z, BRANCH.bark, 'y', 5), cyl(0.02, 0.76, 0, 1.17, z, dark(BRANCH.bark, 0.9), 'x', 5));
    out.push(wood(box(0.94, 0.06, 0.34, 0, 0.8, 0, wd.inner)), wood(box(0.94, 0.08, 0.22, 0, 1.52, 0, dark(wd.bark, 0.8))));
    return out;
  }
  // 문: 위는 통나무, 문짝은 세로 널빤지. 나무 문은 돌 손잡이·돌 디딤돌 (재료: 돌멩이), 고목 문은 쇠 고리와 이끼
  const old = wd.tree === 'old';
  logs(1.6, H);
  for (const s of [-1, 1]) out.push(wood(box(0.12, 1.6, 0.2, s * 0.44, 0.8, 0, dark(wd.bark, 0.85))));
  const dw = 0.76;
  out.push(planks(box(dw, 1.56, 0.07, 0, 0.78, 0, dark(wd.inner, 0.94))));
  for (const z of [-0.045, 0.045]) {
    for (const y of [0.35, 1.2]) out.push(wear(box(dw - 0.06, old ? 0.06 : 0.09, 0.025, 0, y, z, old ? 0x3a3634 : dark(wd.bark, 0.9)), old ? null : 'wood'));
    if (old) out.push(paint(new THREE.TorusGeometry(0.06, 0.012, 4, 10).translate(0.22, 0.85, z + Math.sign(z) * 0.03), 0x3a3634));
    else out.push(sphere(0.045, 0.24, 0.85, z + Math.sign(z) * 0.03, STONES3[2], 1, 1, 1, 6));
  }
  // 디딤돌 (바닥 아래로 들어가는 안쪽 것은 가려진다)
  for (const z of [-0.32, 0.32]) out.push(hewn(0.8, 0.1, 0.32, STONES3[Math.floor(rand() * 3)], rand() * 99, 0.1).rotateY((rand() - 0.5) * 0.15).translate((rand() - 0.5) * 0.06, -base, z));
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
// 마당 꾸밈 (home.yard): 구역 칸 1m, 꾸밈 하나가 [w, l] 칸 (방향 1 이면 가로·세로 바뀜). 마을 좌표로 바로 빚는다
const WATER = 0x5aa8d8;
function yardParts(lot, h) {
  const q = homeZone(h);
  if (!q || !h.yard?.length) return [];
  const out = [];
  const fence = new Set(h.yard.filter(([id]) => yardDef(id)?.id === 'yfence').map(([, x, z]) => `${x},${z}`));
  for (const f of h.yard) {
    const [id, cx, cz, rot] = f;
    const d = yardDef(id);
    if (!d) continue;
    const [w, l] = rot % 2 ? [d.size[1], d.size[0]] : d.size;
    yardPiece(out, f, d, q.x - q.w / 2 + cx + w / 2, q.z - q.d / 2 + cz + l / 2, w, l, fence, rng(`y${lot}:${id}:${cx}:${cz}`));
  }
  return out;
}
// 꾸밈 하나를 (x, z) 에 w × l 크기로 빚어 out 에 넣는다 · fence: 울타리가 놓인 칸 'x,z' 들
function yardPiece(out, [id, cx, cz], d, x, z, w, l, fence, rand) {
  const wd = woodOf(id);
  const pond = (rx, rz, lotus) => { // 돌 둘레 + 물 + 연잎
    const n = Math.round((rx + rz) * 7);
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; out.push(rock(0.16 + rand() * 0.06, x + Math.cos(a) * rx, 0.06, z + Math.sin(a) * rz, STONES3[k % 4], rand)); }
    out.push(paint(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(rx - 0.08, 1, rz - 0.08).translate(x, 0.05, z), WATER));
    for (let k = 0; k < (lotus ? 5 : 3); k++) { const a = rand() * 6.28, r = rand() * 0.55; out.push(dot(0.12, x + Math.cos(a) * r * rx, 0.065, z + Math.sin(a) * r * rz, 0x5f9e45)); if (lotus && k % 2 === 0) out.push(sphere(0.07, x + Math.cos(a) * r * rx, 0.1, z + Math.sin(a) * r * rz, 0xf2a0c0, 1, 0.7, 1, 6)); }
  };
  switch (d.id) {
    case 'yfence': { // 기둥 + 옆 울타리 칸 쪽으로 가로대 둘 (혼자면 동서로 한 칸)
      out.push(cyl(0.06, 0.8, x, 0.4, z, wd.bark, 'y', 6), paint(new THREE.ConeGeometry(0.06, 0.12, 6).translate(x, 0.86, z), dark(wd.bark, 0.85)));
      let dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => fence.has(`${cx + dx},${cz + dz}`));
      if (!dirs.length) dirs = [[1, 0], [-1, 0]];
      for (const [dx, dz] of dirs) for (const y of [0.3, 0.6]) out.push(box(dx ? 0.5 : 0.05, 0.08, dz ? 0.5 : 0.05, x + dx * 0.25, y, z + dz * 0.25, wd.inner));
      break;
    }
    case 'ystep': out.push(wear(paint(new THREE.CylinderGeometry(0.34, 0.36, 0.06, 7).scale(1, 1, 0.8 + rand() * 0.2).rotateY(rand() * 3).translate(x, 0.03, z), STONES3[Math.floor(rand() * 3)]), 'stone')); break;
    case 'ygravel':
      out.push(box(0.98, 0.03, 0.98, x, 0.015, z, 0xc9c2b6));
      for (let k = 0; k < 7; k++) out.push(dot(0.06 + rand() * 0.04, x + (rand() - 0.5) * 0.8, 0.032, z + (rand() - 0.5) * 0.8, STONES3[k % 4]));
      break;
    case 'ydeck': for (let k = 0; k < 4; k++) out.push(wood(box(0.98, 0.06, 0.23, x, 0.03, z - 0.375 + k * 0.25, k % 2 ? wd.inner : dark(wd.inner, 0.9)))); break;
    case 'yflower':
      out.push(box(0.9, 0.04, 0.9, x, 0.02, z, 0x6b4a30));
      for (let k = 0; k < 9; k++) { const fx = x - 0.3 + (k % 3) * 0.3 + (rand() - 0.5) * 0.08, fz = z - 0.3 + Math.floor(k / 3) * 0.3 + (rand() - 0.5) * 0.08, y = 0.22 + rand() * 0.1; out.push(cyl(0.012, y, fx, y / 2, fz, LEAF, 'y', 3), cyl(0.07, 0.03, fx, y, fz, PETALS[k % PETALS.length], 'y', 5), dot(0.03, fx, y + 0.016, fz, 0xffd84a)); }
      break;
    case 'ywood':
      for (const [dy, dz2, n] of [[0.11, 0, 3], [0.3, 0, 2]]) for (let k = 0; k < n; k++) out.push(logGeometry(0.11, 0.8, BRANCH.bark, { seed: rand() * 99, end: BRANCH.inner }).rotateX(Math.PI / 2).translate(x + (k - (n - 1) / 2) * 0.23, dy, z + dz2));
      break;
    case 'ypond': pond(w / 2 - 0.1, l / 2 - 0.1, false); break;
    case 'ybigpond': pond(w / 2 - 0.1, l / 2 - 0.1, true); break;
    case 'ybench': { // 긴 쪽으로 판자 셋 + 다리 넷
      const along = w >= l, L = Math.max(w, l) - 0.3;
      for (let k = 0; k < 3; k++) out.push(along ? box(L, 0.05, 0.12, x, 0.42, z - 0.14 + k * 0.14, k % 2 ? wd.inner : dark(wd.inner, 0.9)) : box(0.12, 0.05, L, x - 0.14 + k * 0.14, 0.42, z, k % 2 ? wd.inner : dark(wd.inner, 0.9)));
      for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) out.push(box(0.07, 0.42, 0.07, x + (along ? s1 * (L / 2 - 0.1) : s2 * 0.16), 0.21, z + (along ? s2 * 0.16 : s1 * (L / 2 - 0.1)), wd.bark));
      break;
    }
    case 'ygarden': // 흙 두둑 + 새싹 줄 + 당근 머리
      out.push(box(w - 0.1, 0.12, l - 0.1, x, 0.06, z, 0x6b4a30));
      for (let i = 0; i < w * 2; i++) for (let j = 0; j < l * 2; j++) { const gx = x - w / 2 + 0.25 + i * 0.5, gz = z - l / 2 + 0.25 + j * 0.5; out.push(sphere(0.1, gx, 0.17, gz, (i + j) % 2 ? LEAF : 0x7fc45a, 1, 0.7, 1, 5)); if ((i + j) % 3 === 0) out.push(cyl(0.04, 0.05, gx + 0.08, 0.13, gz, 0xf08a2a, 'y', 5)); }
      break;
    case 'ytree':
      out.push(cyl(0.09, 1.2, x, 0.6, z, 0x7a5234, 'y', 6), sphere(0.5, x, 1.45, z, LEAF, 1, 0.9, 1, 7), sphere(0.34, x + 0.28, 1.65, z + 0.1, 0x7fc45a, 1, 0.9, 1, 6), sphere(0.32, x - 0.25, 1.62, z - 0.12, 0x5fa443, 1, 0.9, 1, 6));
      for (let k = 0; k < 5; k++) { const a = rand() * 6.28; out.push(sphere(0.06, x + Math.cos(a) * 0.42, 1.3 + rand() * 0.4, z + Math.sin(a) * 0.42, 0xff7a5a, 1, 1, 1, 5)); }
      break;
    case 'ylamp':
      out.push(cyl(0.05, 1.3, x, 0.65, z, wd.bark, 'y', 6), box(0.24, 0.04, 0.24, x, 1.3, z, dark(wd.bark, 0.8)), box(0.2, 0.26, 0.2, x, 1.45, z, 0xffd98a), paint(new THREE.ConeGeometry(0.18, 0.14, 4).rotateY(Math.PI / 4).translate(x, 1.65, z), dark(wd.bark, 0.8)));
      break;
  }
}
export function homeGeometry(lot, h) {
  if (!h.at) return null;
  const yard = yardParts(lot, h);
  const house = h.lv ? houseGeometry(lot, h) : tentGeometry(lot, h);
  return yard.length ? mergeGeometries([house, mergeSkinned(yard)].filter(Boolean)) : house;
}
function houseGeometry(lot, h) {
  const at = h.at;
  const parts = [];
  const base = h.trim ? 0.22 : 0.1; // 바닥 윗면 높이 (주춧돌 테두리가 있으면 돌 위)
  const fl = floors(h);
  const isFloor = new Set(fl.map(([, x, z]) => `${x},${z}`));
  for (const [id, x, z] of fl) {
    const [wx, wz] = cellAt(at, x, z);
    if (h.trim) {
      // 돌 주춧돌: 바깥 둘레에 회색·붉은·검은 돌멩이를 섞어 쌓는다
      parts.push(wear(box(1.0, 0.2, 1.0, wx, 0.1, wz, dark(STONE, 0.85)), 'wall'));
      const rand = rng(`trim${lot}:${x}:${z}`);
      for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
        if (isFloor.has(`${nx},${nz}`)) continue;
        const [bx, bz] = cellAt(at, nx, nz);
        const [mx, mz] = [(wx + bx) / 2, (wz + bz) / 2];
        const [ax, az] = [-(bz - wz), bx - wx]; // 선을 따라가는 방향
        for (const t of [-0.25, 0.25]) parts.push(rock(0.2 + rand() * 0.04, mx + ax * (t + (rand() - 0.5) * 0.06) + (bx - wx) * 0.02, 0.11, mz + az * (t + (rand() - 0.5) * 0.06) + (bz - wz) * 0.02, STONES3[Math.floor(rand() * 4)], rand));
      }
    }
    parts.push(wood(box(1, 0.1, 1, wx, base - 0.05, wz, woodOf(id).inner)));
  }
  const corners = new Map();
  const walls = new Map(); // 벽 자리 '가로,세로 가운데:방향' → 부품 id (이어진 벽인지 본다)
  const wallKey = (x, z, s) => `${x.toFixed(1)},${z.toFixed(1)}:${s}`;
  for (const [id, x, z, s] of h.parts) if (['wall', 'window', 'door'].includes(houseItem(id)?.def.kind)) walls.set(wallKey(...edgeAt(at, x, z, s), s), id);
  const tall = h.lv >= UP_LV ? 2 : 1; // 2층집: 벽을 한 층 더 (2층 문 자리는 창문)
  const winId = h.parts.find(([pid]) => houseItem(pid)?.def.kind === 'window')?.[0];
  for (const [id, x, z, s] of h.parts) {
    const kind = houseItem(id)?.def.kind;
    const rand = rng(`${lot}:${id}:${x}:${z}:${s}`);
    if (kind === 'deco') {
      const [wx, wz] = cellAt(at, x, z);
      const turn = Math.atan2(cellAt(at, x, z - 1)[0] - wx, cellAt(at, x, z - 1)[1] - wz); // 길 쪽을 보게
      for (const g of decoParts(id, rand)) parts.push(g.rotateY(turn + Math.PI).translate(wx, 0, wz));
    }
    if (!['wall', 'window', 'door'].includes(kind)) continue;
    const [wx, wz] = edgeAt(at, x, z, s);
    const tips = [-1, 1].map((e) => !walls.has(s === 1 ? wallKey(wx, wz - e, 1) : wallKey(wx + e, wz, 0))); // 옆으로 돌린 벽은 +x 가 -z 쪽
    for (const g of edgeParts(id, kind, base, rand, tips)) parts.push((s === 1 ? g.rotateY(Math.PI / 2) : g).translate(wx, base, wz));
    if (tall > 1) { // 2층 벽: 층 사이 띠 + 같은 벽 (문은 창문으로)
      const [id2, kind2] = kind === 'door' && winId ? [winId, 'window'] : [id, kind];
      parts.push(wood(s === 1 ? box(0.18, 0.1, 1.04, 0, 0, 0, dark(woodOf(id).bark, 0.7)) : box(1.04, 0.1, 0.18, 0, 0, 0, dark(woodOf(id).bark, 0.7))).translate(wx, base + H + 0.03, wz));
      for (const g of edgeParts(id2, kind2, base, rng(`up${lot}:${x}:${z}:${s}`), tips)) parts.push((s === 1 ? g.rotateY(Math.PI / 2) : g).translate(wx, base + H + 0.08, wz));
    }
    // 선 양 끝 모서리에 기둥 (같은 모서리는 하나만 · 원목 벽끼리 만나는 모서리는 통나무 끝이 엇갈려 기둥이 없다)
    const hard = woodOf(id).tree === 'hard';
    const ends = [-1, 1].filter((e, i) => tips[i]).map((e) => (s === 0 ? [wx + e * 0.5, wz] : [wx, wz - e * 0.5])); // 벽이 곧게 이어지는 자리에는 세우지 않는다
    for (const [cx, cz] of ends) {
      const key = `${cx.toFixed(2)},${cz.toFixed(2)}`;
      if (!corners.has(key) || corners.get(key)[3]) corners.set(key, [cx, cz, woodOf(id).bark, hard]);
    }
  }
  const wallH = H * tall + (tall - 1) * 0.08; // 지붕이 얹히는 높이 (바닥 윗면에서)
  for (const [cx, cz, c, hard] of corners.values()) if (!hard) parts.push(wood(cyl(0.12, wallH + 0.06, cx, base + (wallH + 0.06) / 2, cz, dark(c, 0.8), 'y', 7, 0.105, true)));
  if (h.roof && fl.length) {
    // 지붕: 바닥 전체를 덮는 박공. 용마루는 앞뒤로 → 길에서 보면 세모 박공이 보인다
    // 비탈마다 두툼한 판 하나 (surface.js roofSlope): 풀 지붕은 짚을 겹겹이 인 결, 통나무 지붕은 통나무를 쪼갠 너와를 인 결이고 그 밑을 받친 통나무 끝이 박공 밖으로 나온다
    const pts = fl.map(([, x, z]) => cellAt(at, x, z));
    const x0 = Math.min(...pts.map((p) => p[0])) - 0.5;
    const x1 = Math.max(...pts.map((p) => p[0])) + 0.5;
    const z0 = Math.min(...pts.map((p) => p[1])) - 0.5;
    const z1 = Math.max(...pts.map((p) => p[1])) + 0.5;
    const o = 0.3;
    const len = z1 - z0 + o * 2;
    const wid = x1 - x0 + o * 2;
    const hh = Math.min(1.6, 0.35 * wid + 0.5);
    const [cx, cz, y0] = [(x0 + x1) / 2, (z0 + z1) / 2, base + wallH];
    const [id] = h.roof;
    const grass = id === 'roof_grass';
    const wd = woodOf(id), roofC = ROOF_PAINT[h.lv] ?? wd.bark;
    // 박공 세모 (벽 나무 색): 옆으로 눕힌 세 모서리 기둥, 단면 밑변 1.732 · 높이 1.5
    const wallId = h.parts.find(([pid]) => houseItem(pid)?.def.kind === 'wall')?.[0] ?? 'wall_oak';
    const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1, false, Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0.5, 0)
      .scale(len - 0.24, hh / 1.5, wid / 1.732).rotateY(Math.PI / 2).toNonIndexed();
    g.computeVertexNormals(); // 면마다 각지게
    parts.push(planks(paint(g.translate(cx, y0, cz), dark(woodOf(wallId).bark, 0.92))));
    const half = wid / 2;
    const sl = Math.hypot(hh, half);
    const a = Math.atan2(hh, half);
    for (const s of [-1, 1]) { // roofSlope 는 앞뒤 비탈을 만드니 옆으로 돌려 얹는다
      parts.push(roofSlope(len, [half + 0.04, 0.02], [0, hh + 0.1], grass ? THATCH[s > 0 ? 0 : 2] : s > 0 ? roofC : dark(roofC, 0.93), { thick: grass ? 0.2 : 0.11, skin: grass ? 'thatch' : 'shake', rag: grass ? 0.08 : 0.035, moss: grass ? 0.9 : 0.3, dark: grass ? 0x6f5f34 : 0x4a3526, seed: lot + s }).rotateY((s * Math.PI) / 2).translate(cx, y0, cz));
      if (!grass) for (const t of [0.12, 0.55]) parts.push(logGeometry(0.075, len - 0.08, dark(wd.bark, 0.9), { seed: lot + t, end: wd.inner, seg: 7 }).rotateX(Math.PI / 2).translate(cx + s * half * (1 - t), y0 + hh * t - 0.05, cz)); // 지붕을 받친 통나무
    }
    // 용마루
    if (grass) {
      parts.push(wear(cyl(0.15, len + 0.1, cx, y0 + hh + 0.12, cz, dark(THATCH[0], 0.9), 'z', 7), 'thatch'));
      for (let t = -len / 2 + 0.4; t < len / 2 - 0.2; t += 0.8) parts.push(cyl(0.165, 0.06, cx, y0 + hh + 0.12, cz + t, 0x8a6a3a, 'z', 7, 0.165, true));
    } else parts.push(logGeometry(0.11, len + 0.12, dark(roofC, 0.75), { seed: lot, end: wd.inner }).rotateX(Math.PI / 2).translate(cx, y0 + hh + 0.15, cz));
    // 큰 2층집: 지붕 뒤쪽에 돌 굴뚝 (섞인 돌멩이)
    if (h.lv >= 7) {
      const [hx, hz] = [cx + wid * 0.22, cz + (z1 - z0) * 0.2 * (at[2] === 's' ? -1 : 1)];
      const top = y0 + hh * 0.75 + 0.9;
      parts.push(wear(box(0.7, top - y0, 0.7, hx, (top + y0) / 2, hz, STONE), 'wall'), hewn(0.84, 0.15, 0.84, dark(STONE, 0.78), lot, 0.06).translate(hx, top - 0.06, hz), wear(box(0.4, 0.05, 0.4, hx, top + 0.08, hz, 0x2e2a28), null)); // 돌담 굴뚝 · 얹은 돌 · 검은 굴뚝 구멍
    }
    // 곁방 집(Lv8): 지붕 양쪽에 지붕창 하나씩 · 저택(Lv9): 둘씩 + 용마루에 바람개비
    if (h.lv >= 8) {
      const wallC = woodOf(wallId);
      const zs = h.lv >= 9 ? [-len * 0.22, len * 0.22] : [0];
      for (const s of [-1, 1]) for (const dz of zs) {
        const d = sl * 0.42;
        const px = cx + s * (half - d * Math.cos(a));
        const py = y0 + d * Math.sin(a);
        const wx = px + s * 0.12;
        parts.push(planks(box(0.7, 0.7, 0.86, wx - s * 0.2, py + 0.3, cz + dz, wallC.bark))); // 지붕창 몸통
        parts.push(box(0.03, 0.4, 0.46, wx + s * 0.16, py + 0.32, cz + dz, 0xcfeefa)); // 유리
        for (const t of [-1, 1]) parts.push(box(0.05, 0.5, 0.05, wx + s * 0.17, py + 0.32, cz + dz + t * 0.25, wallC.inner));
        parts.push(box(0.05, 0.05, 0.56, wx + s * 0.17, py + 0.32 + 0.24, cz + dz, wallC.inner), box(0.05, 0.05, 0.56, wx + s * 0.17, py + 0.1, cz + dz, wallC.inner), box(0.05, 0.4, 0.04, wx + s * 0.17, py + 0.32, cz + dz, wallC.inner));
        for (const t of [-1, 1]) parts.push(wear(paint(new THREE.BoxGeometry(0.86, 0.07, 0.56).rotateX(t * 0.6).translate(wx - s * 0.15, py + 0.78, cz + dz + t * 0.21), grass ? THATCH[0] : dark(roofC, 0.85)), grass ? 'thatch' : 'shake')); // 작은 박공 지붕
      }
      if (h.lv >= 10) { // 큰 저택: 반대쪽에도 굴뚝 (연기 대신 붉은 기와 모자)
        const [hx, hz] = [cx - wid * 0.22, cz + (z1 - z0) * 0.2 * (at[2] === 's' ? 1 : -1)];
        const top = y0 + hh * 0.75 + 0.7;
        parts.push(wear(box(0.6, top - y0, 0.6, hx, (top + y0) / 2, hz, STONE), 'wall'), wear(box(0.74, 0.12, 0.74, hx, top, hz, 0xa4503a), 'plaster'));
      }
      if (h.lv >= 9) { // 바람개비: 기둥 · 화살 · 동서남북 막대
        const vy = y0 + hh + 0.15;
        parts.push(cyl(0.025, 0.9, cx, vy + 0.45, cz, 0x4a4038, 'y', 6), box(0.5, 0.03, 0.03, cx, vy + 0.6, cz, 0x4a4038), box(0.03, 0.03, 0.5, cx, vy + 0.6, cz, 0x4a4038));
        parts.push(box(0.05, 0.04, 0.7, cx, vy + 0.85, cz, 0x6a5a4a), paint(new THREE.ConeGeometry(0.07, 0.16, 4).rotateX(Math.PI / 2).translate(cx, vy + 0.85, cz + 0.42), 0x6a5a4a), box(0.03, 0.18, 0.16, cx, vy + 0.85, cz - 0.32, 0xd7a54a));
      }
    }
  }
  return parts.length ? mergeSkinned(parts) : null;
}
// 텐트 (단계 0): 2 × 2 자리 가운데에 세모 천막. 용마루는 앞뒤로 (길에서 보면 세모)
// 천은 용마루에서 팽팽하고 비탈 가운데가 살짝 처지며, 아래 자락은 밖으로 벌어져 말뚝 사이마다 둥글게 들린다
// 앞은 양쪽으로 걷어 묶은 문 천 · 안은 어둑 · 용마루 끝에 등불, 뒤에 작은 깃발 · 가는 줄과 말뚝
const CANVAS = 0xece2c8, CANVAS_D = 0xd6c8a6, STRIPE = 0x7fa36a, POLE = 0x8a5a36, DIRT = 0x9a7a54;
function tri(half, hgt, depth, color) { // 밑변 2·half, 높이 hgt 의 세모 판 (z 0 ~ depth)
  const sh = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, hgt)]);
  return paint(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }), color);
}
const shapeOf = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
const line = (a, b, r, color) => { // a → b 가는 줄
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return paint(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), color);
};
function tentGeometry(lot, h) {
  const pts = floors(h).map(([, x, z]) => cellAt(h.at, x, z));
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const f = h.at[2] === 's' ? 1 : -1; // 앞(문) 쪽이 +z 인지
  const half = 1.15, L = 2.3, H = 1.9, SAG = 0.09, FLARE = 0.16, PEGS = 3;
  const len0 = Math.hypot(half, H);
  // 천 위 한 점 (옆 s, 용마루 0 → 자락 1 인 u, 뒤 0 → 앞 1 인 v, 바깥으로 off): 앞뒤 끝(v 0·1)은 처짐 없이 세모 판과 맞는다
  const P = (s, u, v, off = 0) => {
    const nx = s * H / len0, ny = half / len0; // 비탈 바깥 쪽
    const hemY = 0.03 + 0.07 * Math.sin(Math.PI * ((v * PEGS) % 1)); // 말뚝 사이 자락이 둥글게 들림
    const sag = SAG * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) - off;
    return [cx + s * (half * u + FLARE * u ** 4) - nx * sag, H + (hemY - H) * u - ny * sag + FLARE * 0.3 * u ** 4, cz + (v - 0.5) * L];
  };
  const sheet = (s, u0, u1, color, off, flip) => { // 비탈 한 장 (flip: 안쪽 면)
    const g = new THREE.PlaneGeometry(1, 1, 8, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
      const t = s > 0 !== flip ? 1 - a : a; // 감는 방향이 늘 바깥(안쪽 면은 안)을 보게
      p.setXYZ(i, ...P(s, u0 + t * (u1 - u0), v, off)); // 앞뒤로 같은 모양이라 v 를 뒤집지 않는다 (뒤집으면 문이 북쪽인 텐트는 천이 뒤집혀 안감만 보였다)
    }
    g.computeVertexNormals();
    return paint(g, color);
  };
  const parts = [paint(new THREE.CircleGeometry(1.6, 24).rotateX(-Math.PI / 2).scale(1, 1, 1.2).translate(cx, 0.012, cz), 0x9c9a5e)]; // 밟혀 드러난 흙
  for (const s of [-1, 1]) {
    parts.push(sheet(s, 0, 1, s > 0 ? CANVAS : CANVAS_D, 0, false), sheet(s, 0, 1, CANVAS_D, -0.03, true));
    parts.push(sheet(s, 0.84, 0.97, STRIPE, 0.008, false)); // 자락 위 초록 띠
  }
  // 앞뒤 끝 모양 (v = 0 의 옆모습을 따라): 오른쪽 아래 → 꼭대기 → 왼쪽 아래
  const edge = (k = 1) => { const out = []; for (let i = 0; i <= 10; i++) { const [x, y] = P(1, i / 10, 0); out.push([(x - cx) * k, y * k]); } return out; };
  const right = edge();
  const end = shapeOf([...right.slice().reverse(), ...right.slice(1).map(([x, y]) => [-x, y])]);
  const front = cz + (f * L) / 2;
  const back = cz - (f * L) / 2;
  const at = (g, z) => g.translate(cx, 0, z); // 판(z 0 ~ 두께)을 그 자리로
  parts.push(at(paint(new THREE.ExtrudeGeometry(end, { depth: 0.04, bevelEnabled: false }), CANVAS_D), back - 0.02));
  parts.push(at(paint(new THREE.ExtrudeGeometry(shapeOf(edge(0.96).concat(edge(0.96).slice(1).reverse().map(([x, y]) => [-x, y]))), { depth: 0.02, bevelEnabled: false }), 0x3e3226), front - f * 0.12 - 0.01)); // 안쪽 그늘
  // 걷어 묶은 문 천: 바깥 모서리를 따라 내려와, 안쪽은 묶은 자리(허리)까지 오목하게 휘어 올라간다
  for (const s of [-1, 1]) {
    const tie = [s * 0.42, 0.9];
    const sh = shapeOf(right.map(([x, y]) => [s * x, y]));
    sh.lineTo(s * 0.5, 0.02);
    sh.quadraticCurveTo(s * 0.34, 0.45, tie[0], tie[1]);
    sh.quadraticCurveTo(s * 0.18, 1.45, 0, H);
    parts.push(at(paint(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 8 }), s > 0 ? CANVAS : CANVAS_D), front - 0.015));
    parts.push(sphere(0.09, cx + tie[0] + s * 0.02, tie[1], front + f * 0.03, CANVAS_D, 1.2, 0.75, 0.8, 7)); // 말아 둔 천 뭉치
    parts.push(paint(new THREE.TorusGeometry(0.085, 0.014, 4, 10).rotateY(Math.PI / 2).translate(cx + tie[0] + s * 0.02, tie[1], front + f * 0.03), 0x8a6a42)); // 묶은 끈
  }
  // 용마루 막대 (앞뒤로 조금 나온다) · 뒤 기둥 · 앞 끝 등불 · 뒤 끝 작은 깃발
  parts.push(cyl(0.04, L + 0.4, cx, H + 0.03, cz, POLE, 'z', 6));
  parts.push(cyl(0.045, H + 0.05, cx, (H + 0.05) / 2, back - f * 0.06, POLE, 'y', 6));
  const tipF = front + f * 0.2, tipB = back - f * 0.2;
  parts.push(line([cx, H + 0.01, tipF], [cx, H - 0.25, tipF], 0.008, 0x4a4038));
  parts.push(box(0.14, 0.03, 0.14, cx, H - 0.26, tipF, 0x4a4038), box(0.11, 0.15, 0.11, cx, H - 0.35, tipF, 0xffd98a), box(0.13, 0.025, 0.13, cx, H - 0.44, tipF, 0x4a4038));
  parts.push(cyl(0.015, 0.45, cx, H + 0.25, tipB, POLE, 'y', 5));
  parts.push(at(paint(new THREE.ExtrudeGeometry(shapeOf([[0, 0], [0, 0.18], [0.3, 0.09]]), { depth: 0.01, bevelEnabled: false }).rotateY(Math.PI / 2), 0xd9634a), 0).translate(0, H + 0.28, tipB));
  // 줄과 말뚝: 용마루 뒤 끝 → 뒤 말뚝 · 비탈 허리 → 옆 말뚝 · 자락 말뚝 (말뚝은 바깥으로 기운다)
  const ROPE = 0xf2ead6, ROPE_R = 0.007;
  const peg = (x, z, lx, lz) => paint(new THREE.CylinderGeometry(0.022, 0.012, 0.24, 5).rotateX(lz * 0.35).rotateZ(-lx * 0.35).translate(x, 0.09, z), POLE);
  parts.push(line([cx, H + 0.03, tipB], [cx, 0.14, tipB - f * 0.95], ROPE_R, ROPE), peg(cx, tipB - f * 0.95, 0, -f)); // 앞은 문이라 뒤로만
  for (const s of [-1, 1]) {
    for (const v of [0.2, 0.8]) {
      const a = P(s, 0.42, v), px = cx + s * (half + 0.85);
      parts.push(line(a, [px, 0.14, a[2]], ROPE_R, ROPE), peg(px, a[2], s, 0));
    }
    for (let k = 0; k <= PEGS; k++) { const q = P(s, 1, k / PEGS); parts.push(peg(q[0] + s * 0.05, q[2], s * 0.6, 0)); }
  }
  parts.push(box(1.0, 0.02, 0.45, cx, 0.02, front + f * 0.12, CANVAS_D)); // 문 앞으로 삐져나온 깔개
  const cloth = [CANVAS, CANVAS_D].map((c) => new THREE.Color(c).r); // 천: 옅은 얼룩 (새하얀 종이처럼 보이지 않게). 등불 유리는 색이 바뀌면 밤에 안 켜지니 천만 고른다
  for (const g of parts) if (cloth.some((r) => Math.abs(g.attributes.color.getX(0) - r) < 1e-4)) wear(g, 'plaster');
  return mergeSkinned(parts);
}
export function createHomes(scene) {
  const group = new THREE.Group();
  scene.add(group);
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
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
      const at = plate ? cellAt(home.at, plate[1], plate[2]) : doors(lot, home)[0]?.out;
      if (at) {
        const l = makeLabel(`${DOOR_SIGN[home.door].icon} ${name}네 ${home.lv ? '집' : '텐트'} · ${DOOR_SIGN[home.door].sign ?? DOOR_SIGN[home.door].name}`, { bg: 'rgba(255,250,240,0.92)', size: 0.8 });
        l.userData.base = new THREE.Vector3(at[0], plate ? 1.5 : home.lv >= UP_LV ? 5.3 : home.lv ? 3.3 : 2.4, at[1]);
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
export function furnShape(id, W, L, held, rand) {
  const plush = plushParts(id); // 인형뽑기 인형 (client/src/plush.js · 기계 안과 같은 모양)
  if (plush) return plush;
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
    case 'cushion': { // 깃털 방석: 몽실한 방석 가운데 단추 · 뒤쪽에 세 가지 깃털을 부채처럼 꽂음
      out.push(sphere(0.2, 0, 0.07, 0, 0xe9dcc6, 1, 0.36, 1, 12), sphere(0.15, 0, 0.1, 0, 0xf6eedf, 1, 0.3, 1, 10), sphere(0.022, 0, 0.145, 0, 0xc49a6c, 1, 0.6, 1, 6));
      [-0.55, 0, 0.55].forEach((a, i) => {
        const len = i === 1 ? 0.2 : 0.16, tilt = 0.95 + rand() * 0.15;
        // 깃털: 위로 긴 납작한 잎 모양 + 가운데 깃대. 밑동을 방석 뒤 가장자리에 꽂고 뒤로 눕힌다
        const vane = new THREE.SphereGeometry(0.1, 6, 4).scale(0.3, len / 0.2, 0.05).translate(0, len / 2, 0);
        const quill = new THREE.CylinderGeometry(0.004, 0.006, len * 1.05, 4).translate(0, len / 2, -0.006);
        for (const [g, c] of [[vane, FEATHERS[i]], [quill, 0xf6eedf]]) out.push(paint(g.rotateX(tilt).rotateY(a).translate(Math.sin(a) * 0.13, 0.1, Math.cos(a) * 0.13), c));
      });
      break;
    }
    case 'hearth': { // 돌 화로: 섞인 돌멩이 둘레 · 나뭇가지 장작 · 숯불 (불꽃은 마을 모닥불과 같은 움직이는 불, roomFires)
      out.push(cyl(0.32, 0.03, 0, 0.02, 0, 0x3a302a, 'y', 10));
      for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; out.push(rock(0.1 + rand() * 0.03, Math.cos(a) * 0.37, 0.08, Math.sin(a) * 0.37, STONES3[Math.floor(rand() * 4)], rand)); }
      for (let k = 0; k < 3; k++) out.push(paint(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 6).rotateZ(Math.PI / 2 - 0.25).rotateY((k * Math.PI) / 3).translate(0, 0.1, 0), k % 2 ? BRANCH.bark : dark(BRANCH.bark, 0.8)));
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
      // 볼펜 용수철: 한 줄로 감아 올라간 나선 (0.05 ~ 0.99m, 12 바퀴)
      const coil = new THREE.Curve();
      coil.getPoint = (t, v = new THREE.Vector3()) => v.set(Math.cos(t * 24 * Math.PI) * 0.045, 0.05 + t * 0.94, Math.sin(t * 24 * Math.PI) * 0.045);
      out.push(paint(new THREE.TubeGeometry(coil, 12 * 10, 0.011, 4), SPRING));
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
      out.push(box(0.38, 0.3, 0.08, 0, y, zc, inner), box(0.32, 0.24, 0.01, 0, y, zc - 0.041, 0xe6cfa2)); // 코르크 판 (하얀 나비가 묻히지 않게)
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
        if (bug?.model === 'stag') for (const s of [-1, 1]) out.push(box(0.012, 0.05, 0.006, 0, 0.025, 0, c2).rotateZ(s * 0.35).translate(s * 0.018, y + 0.085, zf - 0.01)); // 사슴벌레 큰턱
        if (bug?.model === 'rhino') out.push(paint(new THREE.ConeGeometry(0.012, 0.05, 5).translate(0, y + 0.11, zf - 0.01), c2)); // 장수풍뎅이 뿔
      }
      out.push(sphere(0.012, 0, y + 0.02, zf - 0.045, 0xd04040, 1, 1, 1, 5)); // 표본 핀: 몸통 가운데 (머리·뿔이 가리지 않게)
      break;
    }
    // 눈사람 굿즈 (눈사람을 만들면 받는다, shared/snow.js): 앞은 -z
    case 'partition': case 'partshort': { // 칸막이: 널빤지를 세워 댄 벽 (높이 1.6m · 두께 12cm) · 양 끝 기둥 · 위 가로대
      const ph = 1.6, n = Math.max(2, Math.round(W / 0.25));
      for (let k = 0; k < n; k++) out.push(box(W / n - 0.012, ph, 0.1, -W / 2 + (k + 0.5) * (W / n), 0.1 + ph / 2 - 0.1, 0, k % 2 ? dark(inner, 0.93) : inner));
      for (const sx of [-1, 1]) out.push(box(0.1, ph + 0.06, 0.14, sx * (W / 2 - 0.05), ph / 2, 0, bark));
      out.push(box(W, 0.08, 0.16, 0, ph, 0, bark), box(W, 0.06, 0.14, 0, 0.05, 0, dark(bark, 0.85)));
      out.push(...onFront(grain(wd, inner, W * 0.9, ph * 0.8, rand, 2), 0, ph / 2, -0.051));
      break;
    }
    case 'snowframe': { // 벽에 거는 액자: 하늘색 밤하늘에 눈사람과 눈송이
      const zc = L / 2 - 0.14, y = 1.3, fw = 0.42, fh = 0.42, zf = zc - 0.019; // 그림은 판(두께 0.03) 앞면보다 앞에
      out.push(box(fw, fh, 0.03, 0, y, zc, 0xe9eef5), box(fw - 0.06, fh - 0.06, 0.004, 0, y, zf, 0x9cc8ee), box(fw - 0.06, 0.08, 0.004, 0, y - fh / 2 + 0.07, zf - 0.001, 0xffffff));
      out.push(...snowFig(0, y - 0.14, zf - 0.01, 0.75, 0xe2574c, true));
      for (const [x, yy] of [[-0.13, 0.12], [0.12, 0.14], [-0.08, 0.02], [0.14, 0.0], [0.03, 0.16]]) out.push(sphere(0.011, x, y + yy, zf - 0.004, 0xffffff, 1, 1, 0.4, 5));
      for (const s2 of [-1, 1]) out.push(box(0.03, fh + 0.03, 0.04, s2 * fw / 2, y, zc - 0.01, 0xc94f45), box(fw + 0.03, 0.03, 0.04, 0, y + s2 * fh / 2, zc - 0.01, 0xc94f45));
      break;
    }
    case 'snowdoll': // 앉혀 두는 눈사람 인형 (파란 목도리, 양동이 모자)
      out.push(...snowFig(0, 0, 0, 1.6, 0x3d6fc4));
      // 엎어 쓴 양동이: 머리 꼭대기(snowFig 크기 1.6 에서 0.47m)에 얹는다. 아래가 넓다
      out.push(cyl(0.085, 0.1, 0, 0.5, 0, 0x5a6a78, 'y', 10, 0.07), cyl(0.1, 0.014, 0, 0.452, 0, dark(0x5a6a78, 0.85), 'y', 10));
      break;
    case 'snowglobe': { // 스노볼: 나무 받침 위 유리구슬 안에 작은 눈사람과 눈
      out.push(cyl(0.16, 0.1, 0, 0.05, 0, 0x8a5a36, 'y', 14, 0.13), cyl(0.135, 0.02, 0, 0.11, 0, 0xd9b25a, 'y', 14));
      out.push(sphere(0.12, 0, 0.13, 0, 0xffffff, 1, 0.25, 1, 12));
      out.push(...snowFig(0, 0.14, 0, 0.7, 0xe2574c));
      // 유리구슬은 가구 덩어리에 넣지 않고 roomFx 가 반투명 공으로 따로 띄운다 (한 덩어리 도형은 반투명을 못 쓰고, 반구로 흉내 내면 옆·뒤에서 깨져 보였다)
      for (let i = 0; i < 7; i++) { const a = rand() * Math.PI * 2, r = 0.04 + rand() * 0.08; out.push(sphere(0.008, Math.cos(a) * r, 0.2 + rand() * 0.15, Math.sin(a) * r - 0.08, 0xffffff, 1, 1, 1, 4)); }
      break;
    }
    // ── 아기자기 가구 (2026-12-19) ──
    case 'logstool': { // 그루터기 의자: 껍질 두른 통나무 토막 · 윗면 나이테 · 밑동 뿌리 · 옆에 돋은 새싹
      out.push(cyl(0.17, 0.38, 0, 0.19, 0, bark, 'y', 9, 0.16), cyl(0.155, 0.02, 0, 0.385, 0, inner, 'y', 9));
      [0.11, 0.096, 0.055, 0.042].forEach((r, i) => out.push(paint(new THREE.CircleGeometry(r, 9).rotateX(-Math.PI / 2).translate(0, 0.396 + i * 0.001, 0), i % 2 ? inner : dark(inner, 0.82)))); // 나이테 (납작한 판이라 외곽선이 없다)
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + rand() * 0.5; out.push(sphere(0.06, Math.cos(a) * 0.16, 0.03, Math.sin(a) * 0.16, dark(bark, 0.9), 1.3, 0.6, 0.8, 6)); }
      out.push(cyl(0.006, 0.08, 0.15, 0.3, -0.06, LEAF, 'y', 4), sphere(0.03, 0.17, 0.34, -0.06, LEAF, 1.3, 0.35, 0.8, 6));
      break;
    }
    case 'roundtable': { // 둥근 탁자: 가운데 기둥 · 열십자 발 · 위에 꽃 한 송이 꽂은 병과 찻잔
      out.push(cyl(0.42, 0.05, 0, 0.7, 0, inner, 'y', 14), cyl(0.4, 0.03, 0, 0.66, 0, dark(inner, 0.85), 'y', 14));
      out.push(cyl(0.05, 0.62, 0, 0.34, 0, bark, 'y', 8));
      for (const ry of [Math.PI / 4, -Math.PI / 4]) out.push(box(0.62, 0.05, 0.08, 0, 0.03, 0, bark).rotateY(ry));
      out.push(...onTop(grain(wd, inner, 0.5, 0.5, rand, 2), 0, 0.726, 0));
      out.push(cyl(0.045, 0.12, -0.12, 0.785, 0.08, 0xcfeefa, 'y', 8, 0.025), cyl(0.006, 0.12, -0.12, 0.88, 0.08, dark(LEAF, 0.85), 'y', 4), cyl(0.045, 0.015, -0.12, 0.94, 0.08, PETALS[Math.floor(rand() * PETALS.length)], 'y', 6), dot(0.016, -0.12, 0.948, 0.08, 0xffd84a));
      out.push(cyl(0.07, 0.01, 0.12, 0.73, -0.06, 0xffffff, 'y', 10), cyl(0.04, 0.05, 0.12, 0.76, -0.06, 0xffffff, 'y', 10, 0.05), cyl(0.036, 0.005, 0.12, 0.787, -0.06, 0xa8643a, 'y', 10));
      out.push(paint(new THREE.TorusGeometry(0.018, 0.006, 4, 8).translate(0.17, 0.765, -0.06), 0xffffff));
      break;
    }
    case 'wallshelf': { // 벽 선반: 받침대 둘 위 널빤지에 작은 화분 · 기댄 책 · 예쁜 돌멩이 (등 +z 가 벽)
      const zc = L / 2 - 0.12, y = 1.25, sw = W * 0.9;
      out.push(box(sw, 0.04, 0.22, 0, y, zc - 0.11, inner), ...onTop(grain(wd, inner, sw, 0.2, rand, 1), 0, y + 0.021, zc - 0.11));
      for (const s of [-1, 1]) out.push(box(0.04, 0.16, 0.04, s * sw * 0.36, y - 0.1, zc - 0.02, bark), box(0.035, 0.035, 0.2, 0, 0, 0, bark).rotateX(0.7).translate(s * sw * 0.36, y - 0.08, zc - 0.08)); // 받침 빗대: 벽 아래에서 선반 앞쪽 밑으로
      out.push(cyl(0.05, 0.08, -0.3, y + 0.06, zc - 0.11, STONES3[1], 'y', 8, 0.06), sphere(0.06, -0.3, y + 0.13, zc - 0.11, LEAF, 1, 0.7, 1, 6));
      [0.04, 0.034, 0.038].forEach((w, i) => out.push(box(w, 0.16 - i * 0.02, 0.13, -0.08 + i * 0.045, y + 0.1 - i * 0.01, zc - 0.11, BOOKS[(i * 3 + 1) % BOOKS.length]).rotateZ(i === 2 ? 0 : 0).translate(0, 0, 0)));
      out.push(box(0.03, 0.15, 0.13, 0, 0, 0, BOOKS[4]).rotateZ(-0.35).translate(0.08, y + 0.09, zc - 0.11));
      out.push(rock(0.045, 0.27, y + 0.05, zc - 0.11, STONES3[2], rand), gem(0.025, 0.2, y + 0.04, zc - 0.13, SHINY, 1.3));
      break;
    }
    case 'planter': { // 꽃 화단 상자: 널빤지 상자에 흙 · 줄지어 핀 꽃과 잎
      const bw = W * 0.9, bl = L * 0.72;
      out.push(box(bw, 0.3, bl, 0, 0.15, 0, bark), box(bw + 0.04, 0.04, bl + 0.04, 0, 0.3, 0, inner), box(bw - 0.06, 0.02, bl - 0.06, 0, 0.3, 0, 0x4a3a2a));
      for (const y of [0.1, 0.2]) out.push(box(bw + 0.006, 0.01, bl + 0.006, 0, y, 0, dark(bark, 0.75)));
      out.push(...onFront(grain(wd, bark, bw - 0.1, 0.22, rand, 2), 0, 0.15, -bl / 2));
      for (let i = 0; i < 5; i++) {
        const x = -bw / 2 + 0.1 + i * ((bw - 0.2) / 4), z = (i % 2 ? 0.04 : -0.04), y = 0.45 + rand() * 0.1;
        out.push(sphere(0.07, x, 0.34, z, i % 2 ? LEAF : dark(LEAF, 0.85), 1.2, 0.5, 1, 6), cyl(0.008, y - 0.3, x, (y + 0.3) / 2, z, dark(LEAF, 0.85), 'y', 3, 0.008, true));
        out.push(cyl(0.05, 0.02, x, y, z, PETALS[(i + Math.floor(rand() * 5)) % PETALS.length], 'y', 5), dot(0.018, x, y + 0.011, z, 0xffd84a));
      }
      break;
    }
    case 'drawers': { // 서랍장: 서랍 셋 · 돌멩이 손잡이 · 짧은 다리 · 위에 작은 꽃병
      const bw = W * 0.88, bl = L * 0.72;
      out.push(box(bw, 0.78, bl, 0, 0.47, 0, bark), box(bw + 0.04, 0.04, bl + 0.04, 0, 0.88, 0, inner), ...legs(bw, bl, 0.08, dark(bark, 0.8), 0.03));
      [0.25, 0.47, 0.69].forEach((y, k) => {
        out.push(box(bw - 0.08, 0.19, 0.02, 0, y, -bl / 2 - 0.01, inner), ...onFront(grain(wd, inner, bw - 0.2, 0.12, rand, 1), 0, y, -bl / 2 - 0.021));
        for (const s of [-1, 1]) out.push(sphere(0.022, s * bw * 0.22, y, -bl / 2 - 0.03, STONES3[(k + (s > 0)) % 4], 1, 1, 0.7, 6));
      });
      out.push(cyl(0.04, 0.12, bw * 0.28, 0.96, 0, STONES3[3], 'y', 8, 0.03), sphere(0.03, bw * 0.28, 1.04, 0, PETALS[0], 1, 0.8, 1, 6), sphere(0.025, bw * 0.28 + 0.03, 1.02, 0.02, PETALS[1], 1, 0.8, 1, 6));
      break;
    }
    case 'easel': { // 크레파스 이젤: 나뭇가지 다리 셋 · 받침대에 크레파스 · 뒤로 살짝 기댄 그림판
      const stick = (a, b, r, c) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)); const g = new THREE.CylinderGeometry(r, r, d.length(), 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return paint(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c); };
      for (const s of [-1, 1]) out.push(stick([s * 0.17, 0, -0.1], [s * 0.05, 1.3, 0.02], 0.018, s > 0 ? BRANCH.bark : dark(BRANCH.bark, 0.9)));
      out.push(stick([0, 0, 0.22], [0, 1.2, 0.04], 0.016, dark(BRANCH.bark, 0.85)), stick([-0.2, 0.68, -0.06], [0.2, 0.68, -0.06], 0.02, BRANCH.inner));
      const art = [box(0.44, 0.36, 0.02, 0, 0, 0, 0xfaf4e4), box(0.4, 0.14, 0.004, 0, 0.09, -0.012, mix(CRAYON[0], 0xffffff, 0.5)), box(0.4, 0.1, 0.004, 0, -0.12, -0.012, CRAYON[3])];
      art.push(cyl(0.04, 0.005, 0.11, 0.1, -0.015, CRAYON[2], 'z', 7), box(0.1, 0.08, 0.004, -0.08, -0.04, -0.015, CRAYON[1]), paint(new THREE.ConeGeometry(0.06, 0.06, 4).rotateY(Math.PI / 4).translate(-0.08, 0.03, -0.015).scale(1, 1, 0.08), CRAYON[4]));
      out.push(...art.map((g) => g.rotateX(0.1).translate(0, 0.9, -0.04)));
      out.push(box(0.42, 0.025, 0.07, 0, 0.71, -0.06, BRANCH.inner));
      CRAYON.forEach((c, i) => out.push(cyl(0.009, 0.06, 0, 0, 0, c, 'x', 6).rotateY(0.2 * (i - 2)).translate(-0.12 + i * 0.06, 0.733, -0.06)));
      break;
    }
    case 'rug': { // 알록달록 깔개: 솜털 바탕에 크레파스 색 둥근 띠 · 양 끝 술
      const rw = W * 0.46, rl = L * 0.34, cream = 0xf6e9d0, soft = (c) => mix(c, 0xffffff, 0.45);
      // 바탕만 두께가 있고(외곽선이 깔개 둘레를 두른다) 띠·꽃은 납작한 판 (띠마다 선이 생기면 과녁처럼 보였다)
      out.push(cyl(1, 0.012, 0, 0.008, 0, soft(CRAYON[0]), 'y', 20).scale(rw, 1, rl));
      [[0.88, cream], [0.76, soft(CRAYON[2])], [0.64, cream], [0.52, soft(CRAYON[1])], [0.4, cream]].forEach(([k, c], i) => out.push(paint(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(rw * k, 1, rl * k).translate(0, 0.015 + i * 0.001, 0), c)));
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; out.push(paint(new THREE.CircleGeometry(0.045, 7).rotateX(-Math.PI / 2).translate(Math.cos(a) * 0.05, 0.021, Math.sin(a) * 0.05), soft(CRAYON[4]))); }
      out.push(paint(new THREE.CircleGeometry(0.035, 7).rotateX(-Math.PI / 2).translate(0, 0.022, 0), CRAYON[2]));
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) out.push(box(0.018, 0.008, 0.07, 0, 0.006, 0, 0xf6e9d0).translate(-0.18 + i * 0.06, 0, s * (rl + 0.02)));
      break;
    }
    case 'fruittree': { // 화분 과일나무: 돌 화분 · 나뭇가지 줄기 · 둥근 잎 · 매달린 과일
      out.push(cyl(0.14, 0.3, 0, 0.15, 0, STONES3[3], 'y', 9, 0.18), cyl(0.19, 0.05, 0, 0.31, 0, STONES3[0], 'y', 9), cyl(0.16, 0.02, 0, 0.33, 0, 0x4a3a2a, 'y', 9));
      for (let i = 0; i < 3; i++) { const a = rand() * Math.PI * 2; out.push(rock(0.035, Math.cos(a) * 0.16, 0.12 + rand() * 0.1, Math.sin(a) * 0.16, STONES3[1 + (i % 2)], rand)); }
      out.push(cyl(0.03, 0.62, 0, 0.64, 0, BRANCH.bark, 'y', 6, 0.022), cyl(0.015, 0.22, 0, 0.11, 0, BRANCH.bark, 'y', 5).rotateZ(-0.7).translate(0.01, 0.78, 0)); // 곁가지: 줄기에서 비스듬히
      [[0, 1.1, 0, 0.24], [-0.15, 1.0, 0.05, 0.17], [0.15, 1.02, -0.04, 0.18], [0.02, 1.26, 0.02, 0.15]].forEach(([x, y, z, r], i) => out.push(sphere(r, x, y, z, i % 2 ? LEAF : mix(LEAF, 0x9fd36a, 0.4), 1, 0.85, 1, 8)));
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + rand() * 0.4; out.push(sphere(0.04, Math.cos(a) * 0.22, 0.98 + (i % 3) * 0.1, Math.sin(a) * 0.2 - 0.02, [0xe85a4a, 0xf2a03a, 0xe8d65a][i % 3], 1, 1, 1, 6)); }
      break;
    }
    case 'bugjar': { // 반딧불 병: 빛나는 병(반딧불이 불빛으로 가득) · 천을 씌워 묶은 뚜껑 · 납작한 돌 받침. 반딧불은 외곽선 없는 납작한 점
      out.push(cyl(0.15, 0.05, 0, 0.025, 0, STONES3[0], 'y', 8, 0.13));
      out.push(cyl(0.12, 0.26, 0, 0.18, 0, 0xffd95a, 'y', 12, 0.12), sphere(0.12, 0, 0.31, 0, 0xffd95a, 1, 0.45, 1, 12), cyl(0.075, 0.07, 0, 0.38, 0, 0xffe48a, 'y', 12));
      out.push(cyl(0.1, 0.03, 0, 0.42, 0, 0xc49a6c, 'y', 10), sphere(0.1, 0, 0.43, 0, 0xd9b07a, 1, 0.3, 1, 8), paint(new THREE.TorusGeometry(0.088, 0.008, 4, 12).rotateX(Math.PI / 2).translate(0, 0.41, 0), 0xe85a4a));
      for (let i = 0; i < 14; i++) { const a = i * 2.4 + rand(), y = 0.08 + rand() * 0.2; out.push(paint(new THREE.CircleGeometry(0.018 + rand() * 0.012, 6).rotateY(a).translate(Math.sin(a) * 0.124, y, Math.cos(a) * 0.124), i % 3 ? 0xfffbe6 : 0xe4ff8a)); }
      break;
    }
    case 'clock': { // 괘종시계: 키 큰 나무 몸통 · 둥근 지붕 머리에 시계판 · 유리 너머 반짝이는 돌 추와 용수철
      out.push(box(0.42, 0.1, 0.32, 0, 0.05, 0, dark(bark, 0.8)), box(0.34, 1.3, 0.26, 0, 0.75, 0, bark), box(0.42, 0.42, 0.32, 0, 1.61, 0, inner), cyl(0.21, 0.32, 0, 1.82, 0, inner, 'z', 12), box(0.46, 0.04, 0.36, 0, 1.4, 0, dark(inner, 0.85)));
      out.push(...onFront(grain(wd, bark, 0.26, 1.1, rand, 2), 0, 0.75, -0.131));
      out.push(box(0.2, 0.8, 0.01, 0, 0.82, -0.135, 0x3a2a20), box(0.24, 0.84, 0.012, 0, 0.82, -0.132, dark(inner, 0.85)), box(0.2, 0.8, 0.01, 0, 0.82, -0.136, 0x3a2a20));
      out.push(box(0.012, 0.5, 0.008, 0, 0.94, -0.142, SPRING), gem(0.05, 0, 0.66, -0.145, SHINY, 0.5));
      out.push(cyl(0.15, 0.02, 0, 1.62, -0.165, 0xfaf4e4, 'z', 16), cyl(0.16, 0.012, 0, 1.62, -0.16, SPRING, 'z', 16));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; out.push(box(i % 3 ? 0.012 : 0.022, i % 3 ? 0.012 : 0.03, 0.004, Math.sin(a) * 0.12, 1.62 + Math.cos(a) * 0.12, -0.177, 0x3a2a20).rotateZ(0).translate(0, 0, 0)); }
      out.push(box(0.014, 0.09, 0.004, 0, 0, 0, 0x3a2a20).translate(0, 0.045, 0).rotateZ(-0.5).translate(0, 1.62, -0.18), box(0.012, 0.12, 0.004, 0, 0, 0, 0x3a2a20).translate(0, 0.06, 0).rotateZ(2.2).translate(0, 1.62, -0.181), sphere(0.014, 0, 1.62, -0.182, 0xd9b25a, 1, 1, 0.5, 6));
      break;
    }
    case 'sofa': { // 솜털 소파: 나무 받침 · 날개콩 솜털을 채운 몽실한 방석 둘 · 등 쿠션 · 둥근 팔걸이
      const FAB = 0xf2d48a, fd = dark(FAB, 0.88), fl = mix(FAB, 0xffffff, 0.15);
      out.push(...legs(1.8, 0.78, 0.12, bark, 0.035), box(1.86, 0.14, 0.84, 0, 0.18, 0, inner));
      out.push(...onFront(grain(wd, inner, 1.7, 0.1, rand, 2), 0, 0.18, -0.42));
      out.push(box(1.84, 0.5, 0.2, 0, 0.5, 0.32, fd));
      for (const s of [-1, 1]) {
        out.push(paint(new THREE.BoxGeometry(0.74, 0.14, 0.62, 2, 1, 2).translate(s * 0.4, 0.33, -0.08), FAB), sphere(0.36, s * 0.4, 0.4, -0.08, FAB, 1.02, 0.18, 0.86, 10));
        out.push(sphere(0.25, s * 0.4, 0.6, 0.21, fl, 1.5, 0.8, 0.32, 10));
        out.push(box(0.17, 0.36, 0.8, s * 0.86, 0.43, 0, fd), cyl(0.1, 0.8, s * 0.86, 0.62, 0, FAB, 'z', 10));
      }
      out.push(sphere(0.13, 0.55, 0.55, 0.06, CRAYON[1], 1, 0.95, 0.5, 8), sphere(0.03, 0.55, 0.55, -0.005, mix(CRAYON[1], 0xffffff, 0.4), 1, 1, 0.5, 6)); // 빨간 작은 쿠션
      break;
    }
    // 창문 (벽에 거는 것, 등 +z 가 벽): 바깥 하늘·구름·언덕이 보이는 유리 · 나무 틀 · 창살 · 창턱. 구름·언덕은 외곽선 없는 납작한 판
    case 'winframe': case 'wincurtain': {
      const zc = L / 2 - 0.15, y = 1.42, gw = W * 0.8, gh = 0.66; // 유리는 벽 널빤지 앞에 (액자 판처럼)
      out.push(box(gw, gh, 0.01, 0, y, zc, 0xbfe6f7));
      out.push(paint(new THREE.CircleGeometry(1, 16, 0, Math.PI).scale(gw * 0.35, 0.16, 1).rotateY(Math.PI).translate(0.1, y - gh / 2 + 0.005, zc - 0.006), 0x8fcf6a), paint(new THREE.CircleGeometry(1, 16, 0, Math.PI).scale(gw * 0.3, 0.12, 1).rotateY(Math.PI).translate(-0.15, y - gh / 2 + 0.005, zc - 0.007), mix(0x8fcf6a, 0x4f9a3a, 0.4)));
      for (const [x, yy, r] of [[-0.18, 0.18, 0.06], [-0.11, 0.2, 0.075], [-0.04, 0.17, 0.05], [0.2, 0.08, 0.045], [0.25, 0.1, 0.055]]) out.push(paint(new THREE.CircleGeometry(r, 10).rotateY(Math.PI).translate(x, y + yy, zc - 0.008), 0xffffff));
      for (const s of [-1, 1]) out.push(box(gw + 0.14, 0.07, 0.08, 0, y + s * (gh / 2 + 0.035), zc - 0.03, inner), box(0.07, gh + 0.14, 0.08, s * (gw / 2 + 0.035), y, zc - 0.03, inner));
      out.push(...onFront(grain(wd, inner, gw, 0.05, rand, 1), 0, y + gh / 2 + 0.035, zc - 0.071));
      out.push(box(0.03, gh, 0.03, 0, y, zc - 0.02, bark), box(gw, 0.03, 0.03, 0, y, zc - 0.02, bark));
      out.push(box(gw + 0.24, 0.05, 0.16, 0, y - gh / 2 - 0.08, zc - 0.07, inner), box(gw + 0.1, 0.04, 0.04, 0, y - gh / 2 - 0.12, zc - 0.04, dark(inner, 0.85)));
      if (base === 'winframe') { // 창턱에 작은 화분
        out.push(cyl(0.04, 0.07, gw * 0.32, y - gh / 2 - 0.02, zc - 0.08, STONES3[1], 'y', 8, 0.05), sphere(0.05, gw * 0.32, y - gh / 2 + 0.04, zc - 0.08, LEAF, 1, 0.75, 1, 6), dot(0.016, gw * 0.32 + 0.02, y - gh / 2 + 0.08, zc - 0.1, PETALS[0]));
        break;
      }
      // 커튼 창문: 위에 나무 봉 · 양쪽으로 묶어 젖힌 날개콩 솜털 커튼 · 빨간 끈 · 위 주름 띠
      out.push(cyl(0.02, gw + 0.36, 0, y + gh / 2 + 0.13, zc - 0.11, bark, 'x', 6), ...[-1, 1].map((s) => sphere(0.035, s * (gw / 2 + 0.19), y + gh / 2 + 0.13, zc - 0.11, inner, 1, 1, 1, 6)));
      const cloth = 0xf6b3c0; // 분홍 천
      for (const s of [-1, 1]) {
        out.push(sphere(0.16, s * (gw / 2 + 0.06), y + 0.2, zc - 0.11, cloth, 0.9, 1.4, 0.3, 8), sphere(0.13, s * (gw / 2 + 0.1), y - 0.18, zc - 0.11, cloth, 0.8, 1.5, 0.3, 8));
        out.push(paint(new THREE.TorusGeometry(0.05, 0.012, 4, 10).scale(1.3, 0.5, 1).translate(s * (gw / 2 + 0.08), y - 0.02, zc - 0.13), 0xe85a4a));
      }
      for (let i = 0; i < 7; i++) out.push(sphere(0.06, -gw / 2 + i * (gw / 6), y + gh / 2 + 0.08, zc - 0.11, mix(cloth, 0xffffff, 0.2), 1, 0.7, 0.35, 6));
      break;
    }
    case 'winround': { // 동그란 창: 둥근 나무 테 · 열십자 창살 · 하늘과 구름 한 조각
      const zc = L / 2 - 0.15, y = 1.45, r = 0.19;
      out.push(cyl(r, 0.01, 0, y, zc, 0xbfe6f7, 'z', 18));
      out.push(paint(new THREE.CircleGeometry(r * 0.98, 16, Math.PI * 1.1, Math.PI * 0.8).rotateY(Math.PI).translate(0, y + 0.02, zc - 0.007), 0x8fcf6a));
      for (const [x, yy, rr] of [[-0.06, 0.07, 0.045], [0.0, 0.09, 0.055], [0.05, 0.065, 0.04]]) out.push(paint(new THREE.CircleGeometry(rr, 10).rotateY(Math.PI).translate(x, y + yy, zc - 0.008), 0xffffff));
      out.push(paint(new THREE.TorusGeometry(r + 0.025, 0.03, 6, 20).scale(1, 1, 1.3).translate(0, y, zc - 0.03), inner));
      out.push(box(0.025, r * 2, 0.025, 0, y, zc - 0.02, bark), box(r * 2, 0.025, 0.025, 0, y, zc - 0.02, bark));
      out.push(box(0.36, 0.04, 0.12, 0, y - r - 0.06, zc - 0.05, inner));
      break;
    }
    default: out.push(box(W * 0.8, 0.4, L * 0.8, 0, 0.2, 0, inner));
  }
  return out;
}
// 집 물건 하나의 모양 (땅에 버린 것: ground-items.js). 벽에 거는 액자·창문은 앞이 하늘을 보게 눕히고, 벽지는 펼친 두루마리, 바닥재는 1m 조각
export function houseItemParts(id) {
  const { def: d, furn } = houseItem(id);
  const rand = rng(id);
  const out = [];
  if (d.skin === 'floor') return tileParts(id, 0, 0, 1, 1, false, rand);
  if (d.skin === 'wall') {
    return [...paperParts(id, 1, 0.95, 0, 1, rand).map((g) => g.rotateX(-Math.PI / 2)), // 무늬(+z)가 위로
      cyl(0.1, 1.04, 0, 0.18, -1, PAPER[id], 'x', 14), cyl(0.05, 1.06, 0, 0.18, -1, 0xd8c8a8, 'x', 10)];
  }
  if (d.yard) { yardPiece(out, [id, 0, 0, 0], d, 0, 0, ...d.size, new Set(), rand); return out; }
  if (furn) {
    const g = furnShape(id, d.size[0] * 0.5, d.size[1] * 0.5, null, rand);
    return d.wall && d.id !== 'wallshelf' ? g.map((p) => p.rotateX(Math.PI / 2)) : g;
  }
  const wd = woodOf(id);
  if (d.kind === 'deco') return decoParts(id, rand);
  if (d.kind === 'floor') { // 널빤지 넉 장
    for (let k = 0; k < 4; k++) out.push(box(1, 0.08, 0.23, 0, 0.04, -0.375 + k * 0.25, k % 2 ? wd.inner : dark(wd.inner, 0.88)), ...onTop(grain(wd, wd.inner, 1, 0.23, rand, 1), 0, 0.082, -0.375 + k * 0.25));
    return out;
  }
  if (d.kind === 'roof') { // 비스듬한 지붕 한 조각: 풀 다발 줄 · 통나무 줄
    const grass = d.id === 'roof_grass';
    for (let k = 0; k < 5; k++) out.push(cyl(grass ? 0.1 : 0.085, 1, 0, 0.1 + k * 0.1, 0.36 - k * 0.18, grass ? (k % 2 ? 0xc9b25a : 0xb39c48) : k % 2 ? wd.bark : dark(wd.bark, 0.85), 'x', 7));
    return out;
  }
  if (d.kind === 'trim') { // 주춧돌 한 줄
    for (let k = 0; k < 7; k++) out.push(rock(0.14, -0.36 + (k % 4) * 0.24 + (k > 3 ? 0.12 : 0), k > 3 ? 0.24 : 0.08, 0, STONES3[k % 4], rand));
    return out;
  }
  return edgeParts(id, d.kind, 0.1, rand); // 벽 · 창문 벽 · 문
}
function furnGeometry(lot, h, f) {
  const d = houseItem(f[0]).def;
  const cells = furnCells(f);
  const [ax, az] = furnWorld(lot, h, cells[0][0], cells[0][1]);
  const [bx, bz] = furnWorld(lot, h, cells.at(-1)[0], cells.at(-1)[1]);
  // 방향 r: 등이 0 앞(+z) · 1 왼쪽(-x) · 2 뒤(-z) · 3 오른쪽(+x)
  // 앞 벽(방향 0)은 들여다보게 0.5m 로 낮다 (roomGeometry): 거기 거는 것은 1.3m 높이에 떠 있지 않게 낮은 벽에 붙여 내린다
  const y = d.wall && f[3] === 0 ? 0.1 - 1.05 : 0.1;
  return furnShape(f[0], d.size[0] * 0.5, d.size[1] * 0.5, f[4], rng(f.join(':'))).map((g) => g.rotateY((-f[3] * Math.PI) / 2).translate((ax + bx) / 2, y, (az + bz) / 2));
}

// ── 집 안 (들어간 집 한 층만 그린다) ── 집 레벨 크기의 네모 방. 마루·벽은 바깥에 쓴 바닥·벽 나무 (결 무늬까지). 카메라 쪽(앞) 벽은 낮게
// h 가 2층 보기(floorHome(h, 1))면 2층: 문 대신 낮은 앞 벽 · 뒤 왼쪽에 내려가는 계단 구멍과 난간. 2층집 1층은 같은 자리에 오르는 계단
const ROOM_H = 2.4;
// ── 벽지·바닥 (shared/house.js skin) ── 꾸미기 창 격자 색 · 그리기
const SKIN_TONE = { tile_check: 0xf3ecdc, tile_stone: 0xa9a49a, tile_mint: 0xbfe8dc, tile_parquet: 0xb98656, tile_carpet: 0xf2bccb, tile_marble: 0xf4f2ee };
// 바닥 타일: 방 W × D (m). 타일 사이 틈으로 방 밖 어두운 바닥이 보여 줄눈이 된다. well: 2층 계단 구멍 칸은 비운다
export function tileParts(id, ox, oz, W, D, well, rand) {
  const out = [];
  const nx = Math.round(W / 0.5), nz = Math.round(D / 0.5);
  const hole = (i, k) => well && k >= 2 && k < 4 && i * 0.5 < STAIR_W - 0.01;
  const at = (i, k) => [ox - W / 2 + 0.25 + i * 0.5, oz - D / 2 + 0.25 + k * 0.5];
  if (id === 'tile_carpet') { // 통 카펫: 줄마다 한 장 (구멍 줄은 오른쪽만) + 테두리 띠 + 점무늬
    for (let k = 0; k < nz; k++) {
      const x0 = hole(0, k) ? -W / 2 + STAIR_W : -W / 2;
      const len = W / 2 - x0, z = oz - D / 2 + 0.25 + k * 0.5;
      out.push(box(len, 0.1, 0.5, ox + x0 + len / 2, 0.05, z, 0xf2bccb));
      for (let x = x0 + 0.25; x < W / 2; x += 0.5) if ((Math.round(x * 2) + k) % 2) out.push(dot(0.05, ox + x, 0.102, z, 0xfbe3ea));
    }
    for (const t of [-1, 1]) out.push(box(W - 0.3, 0.012, 0.08, ox, 0.106, oz + t * (D / 2 - 0.2), 0xd98aa0), box(0.08, 0.012, D - 0.3, ox + t * (W / 2 - 0.2), 0.106, oz, 0xd98aa0));
    return out;
  }
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    if (hole(i, k)) continue;
    const [x, z] = at(i, k);
    if (id === 'tile_check') out.push(box(0.49, 0.1, 0.49, x, 0.05, z, (i + k) % 2 ? 0x7f8fb8 : 0xf3ecdc));
    else if (id === 'tile_mint') out.push(box(0.46, 0.1, 0.46, x, 0.05, z, (i * 7 + k * 3) % 5 ? 0xbfe8dc : 0x9fd8c8), dot(0.04, x - 0.23, 0.101, z - 0.23, 0xffffff));
    else if (id === 'tile_stone') { // 엇갈린 1m 돌판 (줄마다 반 칸 밀림): 둘째 칸마다 한 장
      const start = !((i + (k % 2)) % 2) || (i === 0 && k % 2);
      if (!start && !hole(i - 1, k)) continue;
      const len = !start || i === nx - 1 || (i === 0 && k % 2) ? 0.49 : 0.97; // 밀린 줄의 왼쪽 끝 · 오른쪽 끝 · 계단 구멍 옆은 반 장
      out.push(box(len, 0.1, 0.47, x + (len - 0.49) / 2, 0.05, z, dark(0xb3ada2, 0.85 + rand() * 0.2)));
    } else if (id === 'tile_parquet') { // 쪽모이: 칸마다 널빤지 셋, 방향을 엇갈려
      const c = [0xb98656, 0xa8764a, 0xc8986a];
      for (let j = 0; j < 3; j++) {
        const o = -0.16 + j * 0.16;
        out.push((i + k) % 2 ? box(0.48, 0.1, 0.15, x, 0.05, z + o, c[(j + i) % 3]) : box(0.15, 0.1, 0.48, x + o, 0.05, z, c[(j + k) % 3]));
      }
    } else if (id === 'tile_marble') { // 대리석: 하얀 판에 회색 결 한두 줄
      out.push(box(0.49, 0.1, 0.49, x, 0.05, z, (i + k) % 2 ? 0xf4f2ee : 0xe9e6e1));
      if (rand() < 0.6) out.push(box(0.3 + rand() * 0.15, 0.004, 0.012, 0, 0, 0, 0xb8b4ae).rotateY(rand() * Math.PI).translate(x + (rand() - 0.5) * 0.15, 0.102, z + (rand() - 0.5) * 0.15));
    }
  }
  return out;
}
// 벽지: 통나무 벽(길이 len, 높이 hgt, 밑 y0) 안쪽 면에 붙인 판 + 무늬 (벽 기준 좌표, 안쪽이 inSide 쪽 z)
const PAPER = { paper_cream: 0xf3e6c4, paper_stripe: 0xe8f5e6, paper_dot: 0xfde3ea, paper_flower: 0xfff3dc, paper_panel: 0xb9875a, paper_star: 0x2f3a6e };
export function paperParts(id, len, hgt, y0, inSide, rand) {
  const z0 = inSide * 0.105, z1 = inSide * 0.112; // 벽(두께 0.2) 안쪽 면 바로 앞 · 벽 가구(0.14 앞)보다 뒤
  const face = (g, y, x) => (inSide > 0 ? g : g.rotateY(Math.PI)).translate(x, y, z1);
  const out = [box(len, hgt, 0.01, 0, y0 + hgt / 2, z0, PAPER[id])];
  const base = Math.min(0.12, hgt * 0.3);
  out.push(box(len, base, 0.02, 0, y0 + base / 2, inSide * 0.115, id === 'paper_star' ? 0x1c2448 : 0x8a5a3a)); // 걸레받이
  const top = y0 + hgt - 0.02, bot = y0 + base;
  if (id === 'paper_stripe') for (let x = -len / 2 + 0.15; x < len / 2 - 0.05; x += 0.3) out.push(paint(face(new THREE.PlaneGeometry(0.11, top - bot), (top + bot) / 2, x), 0x9fd3a8));
  if (id === 'paper_dot') for (let y = bot + 0.15, r = 0; y < top - 0.05; y += 0.25, r++) for (let x = -len / 2 + (r % 2 ? 0.25 : 0.12); x < len / 2 - 0.05; x += 0.26) out.push(paint(face(new THREE.CircleGeometry(0.045, 8), y, x), 0xffffff));
  if (id === 'paper_flower') for (let y = bot + 0.2, r = 0; y < top - 0.08; y += 0.36, r++) for (let x = -len / 2 + (r % 2 ? 0.32 : 0.12); x < len / 2 - 0.08; x += 0.4) {
    const c = PETALS[Math.floor(rand() * PETALS.length)] === 0xffffff ? 0xff8fb1 : PETALS[Math.floor(rand() * 3)];
    for (let a = 0; a < 5; a++) out.push(paint(face(new THREE.CircleGeometry(0.035, 6), y + Math.sin(a * 1.257) * 0.04, x + Math.cos(a * 1.257) * 0.04), c));
    out.push(paint(face(new THREE.CircleGeometry(0.025, 6), y, x).translate(0, 0, inSide * 0.001), 0xffd24a));
  }
  if (id === 'paper_panel') for (let x = -len / 2 + 0.2; x < len / 2; x += 0.2) out.push(paint(face(new THREE.PlaneGeometry(0.012, top - bot), (top + bot) / 2, x), 0x7a5232));
  if (id === 'paper_star') for (let n = Math.round(len * (top - bot) * 9); n > 0; n--) out.push(paint(face(new THREE.CircleGeometry(0.02 + rand() * 0.03, rand() < 0.3 ? 4 : 5), bot + rand() * (top - bot), (rand() - 0.5) * (len - 0.1)), rand() < 0.75 ? 0xffe680 : 0xffffff));
  if (id !== 'paper_panel' && hgt > 1) out.push(box(len, 0.04, 0.02, 0, y0 + 0.85, inSide * 0.115, id === 'paper_star' ? 0x8a93c8 : 0xffffff)); // 허리 띠
  return out;
}
// 텐트 안 뼈대 (벽 텐트처럼): 옆벽은 처마까지 서고 그 위로 비탈 천이 용마루 쪽으로 올라간다 (위에서 보이게 처마에서 T_CUT 만큼만)
// 뒤는 용마루까지 닿는 박공 천 · 가운데 기둥 · 용마루 막대 · 앞은 문 위로 기대 선 ㅅ 자 기둥과 걷어 묶은 문 천
// 처마 막대 · 옆벽 기둥 · 비탈의 서까래 · 용마루에 매단 등불 · 뒤 벽에 건 빨랫줄
const T_EAVE = 1.9, T_RIDGE = 3.3, T_CUT = 0.6;
function tentInside(parts, ox, oz, W, D, frontDoor) {
  const y0 = 0.1, back = oz - D / 2, front = oz + D / 2;
  const k = (T_RIDGE - T_EAVE) / (W / 2), a = Math.atan(k), sl = Math.hypot(T_CUT, T_CUT * k);
  parts.push(tri(W / 2 + 0.05, T_RIDGE - T_EAVE, 0.06, CANVAS_D).translate(ox, y0 + T_EAVE, back - 0.03)); // 뒤 박공
  for (let t = -W / 2 + 1; t < W / 2 - 0.3; t += 1) { const hh = (T_RIDGE - T_EAVE) * (1 - Math.abs(t) / (W / 2)); parts.push(box(0.04, hh, 0.07, ox + t, y0 + T_EAVE + hh / 2, back, dark(CANVAS_D, 0.94))); } // 박공 솔기
  for (const s of [-1, 1]) {
    const ex = ox + s * W / 2, cx = ex - s * (T_CUT / 2), cy = y0 + T_EAVE + (T_CUT * k) / 2;
    parts.push(paint(new THREE.BoxGeometry(sl + 0.08, 0.05, D + 0.1).rotateZ(-s * a).translate(cx, cy, oz), s > 0 ? CANVAS : mix(CANVAS, CANVAS_D, 0.5))); // 비탈 천
    parts.push(paint(new THREE.BoxGeometry(0.12, 0.07, D + 0.12).rotateZ(-s * a).translate(ex - s * (T_CUT - 0.04), y0 + T_EAVE + (T_CUT - 0.04) * k, oz), CANVAS_D)); // 비탈 끝 단
    for (let z = back + 1; z < front - 0.3; z += 1) parts.push(line([ex, y0 + T_EAVE + 0.03, z], [ex - s * T_CUT, y0 + T_EAVE + T_CUT * k + 0.03, z], 0.025, POLE)); // 서까래
    parts.push(cyl(0.05, D + 0.1, ex - s * 0.03, y0 + T_EAVE, oz, POLE, 'z', 6)); // 처마 막대
    for (const z of [back, back + D / 3, back + (2 * D) / 3]) parts.push(cyl(0.05, T_EAVE, ex - s * 0.03, y0 + T_EAVE / 2, z + (z === back ? 0.03 : 0), POLE, 'y', 6)); // 옆벽 기둥
    parts.push(cyl(0.05, 0.5, ex, 0.35, front, POLE, 'y', 6));
  }
  parts.push(cyl(0.06, T_RIDGE, ox, y0 + T_RIDGE / 2, back + 0.08, POLE, 'y', 6)); // 뒤 가운데 기둥
  parts.push(cyl(0.045, D + 0.2, ox, y0 + T_RIDGE + 0.02, oz, POLE, 'z', 6)); // 용마루 막대
  // 앞: 문 양옆에서 용마루 끝으로 기대 선 ㅅ 자 기둥 · 걷어 묶은 문 천 뭉치
  const top = [ox, y0 + T_RIDGE + 0.02, front];
  for (const s of [-1, 1]) {
    const foot = [ox + s * 0.6, 0.1, front];
    parts.push(line(foot, top, 0.035, POLE));
    const t = 0.32, bx = foot[0] + (top[0] - foot[0]) * t, by = foot[1] + (top[1] - foot[1]) * t;
    parts.push(sphere(0.13, bx + s * 0.1, by, front - 0.02, CANVAS_D, 1.3, 0.8, 0.8, 7), paint(new THREE.TorusGeometry(0.12, 0.016, 4, 10).rotateY(Math.PI / 2).translate(bx + s * 0.1, by, front - 0.02), 0x8a6a42));
  }
  // 용마루에 매단 등불 (방 가운데 조금 뒤)
  const lz = oz - D * 0.12, ly = y0 + T_RIDGE - 0.75;
  parts.push(line([ox, y0 + T_RIDGE, lz], [ox, ly + 0.2, lz], 0.01, 0x4a4038));
  parts.push(box(0.22, 0.04, 0.22, ox, ly + 0.18, lz, 0x4a4038), box(0.17, 0.26, 0.17, ox, ly, lz, 0xffd98a), box(0.2, 0.04, 0.2, ox, ly - 0.15, lz, 0x4a4038));
  for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) parts.push(box(0.02, 0.28, 0.02, ox + dx * 0.09, ly, lz + dz * 0.09, 0x4a4038));
  // 뒤 벽 앞 빨랫줄: 가운데 기둥에서 왼쪽 기둥까지 처진 줄 + 걸린 수건 둘
  const rx0 = ox - 0.06, rx1 = ox - W / 2 + 0.05, rz = back + 0.15, ry = y0 + 1.75, mid = (rx0 + rx1) / 2;
  parts.push(line([rx0, ry, rz], [mid, ry - 0.12, rz], 0.008, 0xf2ead6), line([mid, ry - 0.12, rz], [rx1, ry, rz], 0.008, 0xf2ead6));
  for (const [t, c] of [[0.3, 0x7fb0d8], [0.65, 0xf0a0a8]]) { const x = rx0 + (rx1 - rx0) * t, y = ry - 0.12 * (1 - Math.abs(t - 0.5) * 2) - 0.2; parts.push(box(0.32, 0.38, 0.02, x, y, rz + 0.02, c), box(0.32, 0.04, 0.025, x, y - 0.12, rz + 0.025, 0xffffff)); }
}
// 방 바닥재에 맞는 결 (ground-tex.js): 텐트는 흙, 바닥재를 바르면 그 바닥재, 아니면 마루
function roomMat(lot, h) {
  const fl = h.floor ?? 0, skin = h.lv ? skinOf(h, fl).floor : null;
  if (!h.lv) return floorToon('stone');
  if (skin === 'tile_parquet') return parquet(...floorOrigin(lot, fl), ...roomSize(h).map((n) => n * FC));
  return floorToon(!skin ? 'woodX' : skin === 'tile_stone' ? 'stone' : 'tile');
}
export function roomGeometry(lot, h) {
  const [ox, oz] = floorOrigin(lot, h.floor ?? 0);
  const well = (h.floor ?? 0) === 1 && stairCells(h).length > 0; // 2층: 계단 구멍 (마루를 비우고 아래로 계단이 보인다)
  const [W, D] = roomSize(h).map((n) => n * FC);
  const fw = woodOf(floors(h)[0]?.[0] ?? 'floor_oak');
  const wallId = h.parts.find(([id]) => houseItem(id)?.def.kind === 'wall')?.[0] ?? 'wall_oak';
  const ww = woodOf(wallId);
  const rand = rng(`room${lot}`);
  const parts = [box(400, 0.1, 400, ox, well ? -2.6 : -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게 · 계단 구멍이 있으면 그 밑으로 깊게)
  const tent = !h.lv; // 텐트 안: 맨 흙바닥 · 천 벽 (벽지·바닥은 못 바른다)
  const skin = tent ? {} : skinOf(h, h.floor ?? 0);
  if (tent) { // 흙바닥: 밝고 어두운 흙 얼룩 · 자갈 · 벽 밑 풀 몇 포기
    parts.push(box(W, 0.1, D, ox, 0.05, oz, DIRT));
    for (let n = Math.round(W * D * 0.5); n > 0; n--) parts.push(paint(new THREE.CircleGeometry(0.1 + rand() * 0.22, 7).rotateX(-Math.PI / 2).scale(1, 1, 0.6 + rand() * 0.6).translate(ox + (rand() - 0.5) * (W - 0.6), 0.101, oz + (rand() - 0.5) * (D - 0.6)), rand() < 0.5 ? dark(DIRT, 0.92) : mix(DIRT, 0xe8d2a8, 0.15)));
    for (let n = Math.round(W * D * 0.4); n > 0; n--) parts.push(rock(0.03 + rand() * 0.04, ox + (rand() - 0.5) * (W - 0.4), 0.11, oz + (rand() - 0.5) * (D - 0.4), STONES3[Math.floor(rand() * 4)], rand));
    for (let n = 10; n > 0; n--) { const e = rand() < 0.5, t = rand() - 0.5, sd = rand() < 0.5 ? -1 : 1; const [gx, gz] = e ? [ox + t * (W - 0.6), oz - D / 2 + 0.18] : [ox + sd * (W / 2 - 0.18), oz + t * (D - 1.2)]; for (let k = 0; k < 4; k++) parts.push(grassBlade({ h: 0.16 + rand() * 0.12, w: 0.04, a: k * 1.57 + rand(), lean: 0.1 + rand() * 0.25, curl: 0.2 + rand() * 0.3, x: gx, z: gz, color: k % 2 ? LEAF : 0x7fc45a }).translate(0, 0.1, 0)); }
  } else if (skin.floor) parts.push(...tileParts(skin.floor, ox, oz, W, D, well, rand));
  // 마루: 줄마다 길이가 다른 널빤지 (이음매가 엇갈림) + 나무 결
  else {
  const shades = [fw.inner, dark(fw.inner, 0.93), mix(fw.inner, fw.bark, 0.12)];
  for (let k = 0; k < D / 0.5; k++) {
    const z = oz - D / 2 + 0.25 + k * 0.5;
    for (let x = well && k >= 2 && k < 4 ? -W / 2 + STAIR_W : -W / 2, first = true; x < W / 2 - 0.01; first = false) { // 계단 구멍 줄(앞 1m)은 왼쪽 1m 를 비운다 (뒤 1m 는 층계참 마루)
      const len = Math.min(W / 2 - x, first ? 0.3 + rand() * 1.1 : 1.2 + rand() * 0.9);
      const c = shades[Math.floor(rand() * shades.length)];
      parts.push(box(len - 0.016, 0.1, 0.48, ox + x + len / 2, 0.05, z, c));
      if (len > 0.5 && rand() < 0.5) parts.push(...onTop(grain(fw, c, len, 0.4, rand, 1), ox + x + len / 2, 0.1, z));
      x += len;
    }
  }
  }
  // 통나무 벽: 길이 len, 가운데 (x, z), 옆벽이면 돌려서. inSide: 방 안쪽이 돌리기 전 +z(1) 인지 -z(-1) 인지 (결 무늬를 그쪽에)
  const hard = ww.tree === 'hard';
  const wall = (len, x, z, side, hgt, inSide, y0 = 0.1) => {
    if (tent) { // 천 벽: 천 한 장 + 1m 마다 꿰맨 솔기 · 아래 초록 띠 (밖 텐트와 같은 천). 옆·뒤 벽은 처마(T_EAVE)까지, 그 위는 비탈 천
      if (hgt === ROOM_H) hgt = T_EAVE;
      const gs = [box(len, hgt, 0.06, 0, y0 + hgt / 2, 0, CANVAS), box(len, Math.min(0.25, hgt * 0.4), 0.07, 0, y0 + Math.min(0.25, hgt * 0.4) / 2, 0, STRIPE)];
      for (let t = -len / 2 + 1; t < len / 2 - 0.3; t += 1) gs.push(box(0.04, hgt, 0.07, t, y0 + hgt / 2, 0, CANVAS_D));
      for (const g of gs) parts.push((side ? g.rotateY(Math.PI / 2) : g).translate(x, 0, z));
      return;
    }
    if (skin.wall) { // 벽지: 통나무 대신 반반한 벽 (두께 0.2m, 윗면은 나무) + 안쪽 면에 벽지
      const g = box(len, hgt, 0.2, 0, y0 + hgt / 2, 0, dark(ww.bark, 0.85));
      for (const k of [g, ...paperParts(skin.wall, len, hgt, y0, inSide, rand)]) parts.push((side ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
      return;
    }
    const n = Math.max(1, Math.round(hgt / (hard ? 0.3 : 0.2)));
    const s = hgt / n;
    const r = s * 0.56;
    for (let k = 0; k < n; k++) {
      const y = y0 + s * (k + 0.5);
      const c = k % 2 ? dark(ww.bark, 0.88) : ww.bark;
      const gs = [cyl(r, len, 0, y, 0, c, 'x', 6, r, true), ...place(grain(ww, c, len * 0.9, s * 0.5, rand, Math.max(1, Math.round(len / 1.6))), 0, y, inSide * r * 0.87, inSide > 0 ? 0 : Math.PI)];
      for (const g of gs) parts.push((side ? g.rotateY(Math.PI / 2) : g).translate(x, 0, z));
    }
  };
  // 방 문이 난 벽 (옆벽·뒤 벽): 가운데 1m 를 비우고 문틀 · 위 통나무 · 문 너머 복도 · 깔개
  const doorSides = new Set(passages(lot, h, h.floor ?? 0).filter((q) => q.kind === 'door').map((q) => q.side));
  const trim = mix(ww.inner, 0xfff2dc, 0.2);
  // 문 하나: 벽 가운데 (cx, cz), 바깥쪽 방향 (nx, nz). 옆벽이면 돌려서 그린다
  const doorway = (cx, cz, nx, nz) => {
    const side = nx !== 0;
    const B = (w, hh, d, x, y, z, c) => (side ? box(d, hh, w, x, y, z, c) : box(w, hh, d, x, y, z, c)); // 벽을 따라 w · 벽을 가로질러 d
    const out = (t) => [cx + nx * t, cz + nz * t];
    for (const t of [-1, 1]) parts.push(B(0.1, 2.05, 0.2, cx + (side ? 0 : t * 0.55), 0.1 + 1.02, cz + (side ? t * 0.55 : 0), trim));
    parts.push(B(1.3, 0.12, 0.24, cx, 2.16, cz, trim), B(1.2, 0.05, 0.24, cx, 0.12, cz, dark(trim, 0.8))); // 문 윗틀 · 문턱
    parts.push(B(1, 0.1, 0.6, ...[out(0.4)].map(([x, z]) => [x, 0.05, z])[0], dark(fw.inner, 0.85)), B(1, 2.0, 0.03, ...[out(0.7)].map(([x, z]) => [x, 1.1, z])[0], 0x4a3a2c)); // 문 너머: 짧은 마루 · 어둑한 복도
    const [mx, mz] = out(-0.42);
    parts.push(B(0.9, 0.035, 0.6, mx, 0.115, mz, 0x6f5a8a)); // 문 안 깔개 (줄무늬)
    for (const t of [-1, 0, 1]) parts.push(B(0.06, 0.04, 0.6, mx + (side ? 0 : t * 0.28), 0.117, mz + (side ? t * 0.28 : 0), 0xd8c3e6));
  };
  if (!doorSides.has(2)) wall(W + 0.2, ox, oz - D / 2, false, ROOM_H, 1); // 뒤
  else {
    const seg = W / 2 - 0.5;
    for (const t of [-1, 1]) wall(seg + 0.1, ox + t * (0.5 + seg / 2 + 0.05), oz - D / 2, false, ROOM_H, 1);
    wall(1, ox, oz - D / 2, false, ROOM_H - 2.0, 1, 2.1); // 문 위
    doorway(ox, oz - D / 2, 0, -1);
  }
  for (const [sx, rot, inSide] of [[-1, 1, 1], [1, 3, -1]]) { // 옆벽 (돌리면 +z → +x)
    const x = ox + sx * W / 2;
    if (!doorSides.has(rot)) { wall(D, x, oz, true, ROOM_H, inSide); continue; }
    const seg = D / 2 - 0.5;
    for (const t of [-1, 1]) wall(seg, x, oz + t * (0.5 + seg / 2), true, ROOM_H, inSide);
    wall(1, x, oz, true, ROOM_H - 2.0, inSide, 2.1); // 문 위
    doorway(x, oz, sx, 0);
  }
  const side = (W - 1) / 2; // 앞 벽: 가운데 1m 는 문 (1층 · 안방만. 다른 방은 문 없이 이어진 낮은 벽)
  const frontDoor = !h.floor || doorSides.has(0);
  if (!frontDoor) wall(W + 0.2, ox, oz + D / 2, false, 0.5, -1);
  else {
    wall(side + 0.1, ox - W / 2 + side / 2 - 0.05, oz + D / 2, false, 0.5, -1);
    wall(side + 0.1, ox + W / 2 - side / 2 + 0.05, oz + D / 2, false, 0.5, -1);
  }
  if (tent) tentInside(parts, ox, oz, W, D, frontDoor);
  for (const sx of [-1, 1]) {
    if (tent) continue;
    if (!hard) parts.push(cyl(0.13, ROOM_H, ox + sx * W / 2, 0.1 + ROOM_H / 2, oz - D / 2, dark(ww.bark, 0.78)), cyl(0.13, 0.5, ox + sx * W / 2, 0.35, oz + D / 2, dark(ww.bark, 0.78)));
    if (frontDoor) parts.push(cyl(0.1, 0.5, ox + sx * 0.55, 0.35, oz + D / 2, dark(ww.bark, 0.78))); // 문틀
  }
  // 계단 (2층집): 뒤 왼쪽 가구 칸 3 × 4 = 폭 1.5m · 길이 2m · 열 단. 앞(문 쪽)이 아래, 뒤 벽 쪽이 2층 마루 높이
  // 단마다 디딤판(앞으로 살짝 나온 코) · 밝은 챌판 · 가운데 붉은 깔개 · 열린 쪽 옆판 · 단마다 난간 살 · 비스듬한 손잡이 · 아래 기둥(둥근 머리)
  // 2층은 마루를 비운 계단 구멍: 내려가는 계단이 보이고, 구멍 둘레는 테두리 판 · 오른쪽과 앞에 살 난간
  if (stairCells(h).length) {
    const SH = STAIR_W / 2, sx = ox - W / 2 + SH;
    const back = oz - D / 2;
    const front = back + 2;
    const n = 10, run = 2 / n, rise = ROOM_H / n;
    const tread = fw.inner;
    const riser = mix(tread, 0xfff2dc, 0.35);
    const post = dark(ww.bark, 0.75);
    const runner = 0x9c4a3c;
    const step = (zc, top, bottom) => { // 디딤판 윗면 높이 top · 몸통은 bottom 까지
      parts.push(box(STAIR_W - 0.1, top - bottom - 0.05, run, sx - 0.03, (top + bottom) / 2 - 0.025, zc, dark(tread, 0.72)));
      parts.push(box(STAIR_W - 0.02, 0.05, run + 0.04, sx, top - 0.025, zc + 0.02, tread));
      parts.push(box(STAIR_W - 0.08, rise - 0.05, 0.015, sx - 0.02, top - 0.05 - (rise - 0.05) / 2, zc + run / 2 + 0.008, riser));
      parts.push(box(0.7, 0.012, run + 0.04, sx, top + 0.006, zc + 0.02, runner), box(0.7, rise - 0.05, 0.012, sx, top - 0.05 - (rise - 0.05) / 2, zc + run / 2 + 0.017, dark(runner, 0.85)));
    };
    const slope = (w, hgt, x, yMid, zMid, c) => paint(new THREE.BoxGeometry(w, hgt, Math.hypot(2, ROOM_H)).rotateX(Math.atan2(ROOM_H, 2)).translate(x, yMid, zMid), c);
    if (!h.floor) {
      for (let k = 0; k < n; k++) step(front - (k + 0.5) * run, 0.1 + (k + 1) * rise, 0.1);
      parts.push(slope(0.05, 0.26, sx + SH - 0.03, 0.1 + ROOM_H / 2 - 0.02, front - 1, dark(tread, 0.6))); // 열린 쪽 옆판
      for (let k = 0; k < n; k++) parts.push(cyl(0.02, 0.82, sx + SH - 0.06, 0.1 + (k + 1) * rise + 0.41, front - (k + 0.5) * run, post, 'y', 6)); // 난간 살
      parts.push(slope(0.07, 0.06, sx + SH - 0.06, 0.1 + ROOM_H / 2 + 0.85, front - 1, dark(ww.bark, 0.65))); // 손잡이
      parts.push(slope(0.04, 0.04, ox - W / 2 + 0.1, 0.1 + ROOM_H / 2 + 0.8, front - 1, dark(ww.bark, 0.65))); // 벽 손잡이
      for (const t of [0.2, 0.5, 0.8]) parts.push(box(0.08, 0.03, 0.03, ox - W / 2 + 0.06, 0.1 + ROOM_H * t + 0.78, front - 2 * t, 0x5a4a3a));
      parts.push(box(0.13, 1.15, 0.13, sx + SH - 0.06, 0.1 + 0.575, front + 0.03, post), sphere(0.08, sx + SH - 0.06, 0.1 + 1.2, front + 0.03, dark(ww.bark, 0.6))); // 아래 기둥
      parts.push(box(STAIR_W + 0.1, 0.03, 0.55, sx, 0.115, front + 0.35, 0x8a5a3a), box(STAIR_W, 0.035, 0.08, sx, 0.117, front + 0.35, 0xc9a06a)); // 계단 앞 깔개
    } else {
      // 뒤 1m 는 층계참 (마루가 깔림, 여기로 걸어 들어가면 내려간다) · 앞 1m 는 뚫린 구멍: 계단이 앞으로 갈수록 깊어진다 (1층 계단의 아래쪽 단들)
      const mid = back + 1;
      for (let j = 5; j < n; j++) step(back + (j + 0.5) * run, 0.1 - j * rise, -2.3);
      const wellC = dark(fw.inner, 0.5);
      parts.push(box(0.04, 2.4, 1, sx + SH, -1.1, mid + 0.5, wellC), box(STAIR_W, 2.4, 0.04, sx, -1.1, front, wellC), box(0.04, 2.4, 1, sx - SH, -1.1, mid + 0.5, wellC), box(STAIR_W, 2.4, 0.04, sx, -1.1, mid, wellC), box(STAIR_W, 0.02, 1, sx, -2.3, mid + 0.5, 0x1e1a17)); // 구멍 안벽 · 바닥
      const edge = mix(tread, 0xfff2dc, 0.2);
      parts.push(box(0.08, 0.12, 1.04, sx + SH + 0.02, 0.06, mid + 0.5, edge), box(STAIR_W + 0.08, 0.12, 0.08, sx, 0.06, front + 0.02, edge), box(STAIR_W, 0.03, 0.08, sx, 0.115, mid + 0.02, mix(edge, 0x000000, 0.15))); // 구멍 테두리 판 · 층계참 끝 디딤판 코
      parts.push(box(0.7, 0.012, 0.96, sx, 0.112, back + 0.5, runner)); // 층계참 깔개 (계단 깔개가 이어진다)
      for (let t = 0.2; t < 0.99; t += 0.2) parts.push(cyl(0.02, 0.82, sx + SH, 0.52, mid + t, post, 'y', 6)); // 오른쪽 난간 살 (층계참 옆은 열려 있다)
      for (let t = 0.1; t < STAIR_W - 0.05; t += 0.2) parts.push(cyl(0.02, 0.82, sx - SH + t, 0.52, front, post, 'y', 6)); // 앞 난간 살
      parts.push(box(0.07, 0.06, 1.1, sx + SH, 0.95, mid + 0.5, dark(ww.bark, 0.65)), box(STAIR_W + 0.07, 0.06, 0.07, sx, 0.95, front, dark(ww.bark, 0.65)));
      for (const [px, pz] of [[sx + SH, front], [sx + SH, mid]]) parts.push(box(0.12, 1.05, 0.12, px, 0.1 + 0.5, pz, post), sphere(0.075, px, 0.1 + 1.08, pz, dark(ww.bark, 0.6)));
    }
  }
  // 창문 벽을 끼운 집이면 옆벽에 창 (벽 가구가 안 걸린 벽만): 빛 드는 유리 · 나뭇가지 창살 · 창턱
  if (h.parts.some(([id]) => houseItem(id)?.def.kind === 'window')) {
    for (const [rot, sx] of [[1, -1], [3, 1]]) {
      if (doorSides.has(rot) || h.furn.some((f) => houseItem(f[0])?.def.wall && f[3] === rot)) continue;
      const x = ox + sx * (W / 2 - (skin.wall ? 0.125 : 0.11));
      parts.push(box(0.02, 0.62, 0.82, x, 1.45, oz, 0xcfeefa));
      for (const t of [-1, 1]) parts.push(box(0.06, 0.74, 0.06, x - sx * 0.02, 1.45, oz + t * 0.44, ww.inner), box(0.06, 0.06, 0.94, x - sx * 0.02, 1.45 + t * 0.34, oz, ww.inner));
      parts.push(box(0.16, 0.05, 1.0, x - sx * 0.06, 1.1, oz, ww.inner), cyl(0.018, 0.62, x - sx * 0.03, 1.45, oz, BRANCH.bark, 'y', 5), cyl(0.018, 0.82, x - sx * 0.03, 1.45, oz, BRANCH.bark, 'z', 5));
    }
  }
  // 문 앞 깔개: 엮은 줄무늬 (1층 · 안방)
  if (frontDoor) {
    parts.push(box(1, 0.04, 0.5, ox, 0.12, oz + D / 2 - 0.25, 0x8a5a3a));
    for (let i = 0; i < 3; i++) parts.push(box(0.92, 0.045, 0.05, ox, 0.12, oz + D / 2 - 0.4 + i * 0.15, 0xc9a06a));
  }
  for (const f of h.furn) parts.push(...furnGeometry(lot, h, f));
  const g = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  // 스노볼 유리구슬 안 작은 눈사람·눈은 외곽선을 두르지 않는다 (선에 묻혀 검은 얼룩처럼 보였다)
  const globes = globeSpots(lot, h);
  if (globes.length) g.userData.hullKeep = (x, y, z) => !globes.some(([gx, gz]) => Math.hypot(x - gx, y - GLOBE_Y, z - gz) < 0.2);
  return g;
}
// 집 안 가구 덩어리와 따로 움직이거나 비치는 것 (세상 좌표): 돌 화로마다 마을 모닥불과 같은 불꽃 (build.js makeFx) · 스노볼마다 반투명 유리구슬
const GLOBE_Y = 0.37; // 스노볼 유리구슬 가운데 높이 (마루 0.1 + 0.27)
const globeSpots = (lot, h) => h.furn.filter((f) => houseItem(f[0])?.def.id === 'snowglobe').map((f) => furnWorld(lot, h, f[1], f[2]));
const GLASS_GEO = new THREE.SphereGeometry(0.17, 16, 12);
const GLASS_MAT = basic(0xd8f2ff, { transparent: true, opacity: 0.35, depthWrite: false }); // basic: 땅이 휘는 만큼 같이 휜다 (그냥 MeshBasicMaterial 이면 위아래로 떠 보인다)
export function roomFx(lot, h) {
  const g = makeFx(h.furn.filter((f) => houseItem(f[0])?.def.id === 'hearth').map((f) => {
    const cells = furnCells(f);
    const [ax, az] = furnWorld(lot, h, ...cells[0]), [bx, bz] = furnWorld(lot, h, ...cells.at(-1));
    return { type: 'fire', x: (ax + bx) / 2, y: 0.14, z: (az + bz) / 2, s: 0.5 };
  }));
  for (const [x, z] of globeSpots(lot, h)) { const m = new THREE.Mesh(GLASS_GEO, GLASS_MAT); m.position.set(x, GLOBE_Y, z); g.add(m); }
  return g;
}
export function createRoomView(scene) {
  const group = new THREE.Group();
  scene.add(group);
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  let mesh = null, fire = null;
  return {
    show(lot, home, floor = 0) {
      if (mesh) { group.remove(mesh); mesh.geometry.dispose(); mesh.children[0]?.geometry.dispose(); mesh = null; }
      if (fire) { group.remove(fire); fire.userData.dispose(); fire = null; }
      if (!lot || !home) return;
      const v = floorHome(home, hasFloor(home, floor) ? floor : 0);
      mesh = new THREE.Mesh(roomGeometry(lot, v), roomMat(lot, v));
      mesh.frustumCulled = false;
      group.add(addOutline(mesh, 0.02));
      group.add((fire = roomFx(lot, v)));
    },
  };
}

// 문 앞 표지 (home.door): 0 열림 · 1 내가 집에 있을 때만 · 2 닫힘
export const DOOR_SIGN = [{ icon: '🟢', name: '열림' }, { icon: '🟡', name: '내가 있을 때만', sign: '주인이 있을 때만' }, { icon: '🔒', name: '닫힘' }];
const doorSignHtml = (home) => hasDoorPart(home) ? `<p class="inv-help"><b>문 표지</b>: 친구가 우리 집에 들어올 수 있는지 골라요</p><div class="btns">${DOOR_SIGN.map((d, i) => `<button type="button" data-door="${i}" class="${home.door === i ? 'on' : ''}">${ei(d.icon)} ${d.name}</button>`).join('')}</div>` : '';
// 집 단계 · 집 안 크기 · 빚 (넓히기는 마을회관 창구)
const sizeText = (lv) => { const fls = FLOORS.filter((fl) => hasFloor({ lv }, fl)); const m = (fl) => roomSize({ lv, floor: fl }).map((n) => n * FC).join(' × '); return fls.length > 1 ? fls.map((fl) => `${FLOOR_NAMES[fl]} ${m(fl)}m`).join(' · ') : `집 안 ${m(0)}m`; };
function stageHtml(home) {
  return `<p class="inv-help"><b>${STAGE_NAMES[home.lv]}</b> · ${sizeText(home.lv)}${home.debt ? ` · 빚 <b>${fmtC(home.debt)}</b>` : ''}<br>넓히기·빚 갚기·이사는 <b>마을회관 창구</b>에서 해요.</p>`;
}
const hasDoorPart = (home) => home.parts.some(([id]) => houseItem(id)?.def.kind === 'door');
const bindDoorSign = (el, send) => { for (const b of el.querySelectorAll('button[data-door]')) b.onclick = () => send('homeDoor', Number(b.dataset.door)); };

// ── 내 집 창 (내 집 구역에서 X): 단계 · 문 표지 · 마당 꾸미기 ──
const yardPick = { id: null, rot: 0 };
// 고르면 놓는 칸이 보이게 내린다 (가진 종류가 많으면 칸이 목록 한참 아래라, 골라도 아무 일이 없어 보인다)
const showGrid = (el) => el.querySelector('.deco-grid')?.scrollIntoView({ block: 'nearest' });
export function renderHomePanel(el, { home, bag = new Map(), send }) {
  let h = `<h3>우리 ${home.lv ? '집' : '텐트'}</h3>${stageHtml(home)}${doorSignHtml(home)}`;
  const q = homeZone(home);
  if (q) {
    const mine = [...bag].filter(([id, n]) => n > 0 && yardDef(id));
    if (!mine.some(([id]) => id === yardPick.id)) yardPick.id = null;
    const d = yardPick.id && yardDef(yardPick.id);
    h += `<p class="inv-label">마당 꾸미기 <small>${q.id}번 구역 · ${home.yard?.length ?? 0}개</small></p><div class="home-pick">`;
    h += mine.length ? mine.map(([id, n]) => { const it = houseItem(id); return `<button type="button" data-ypick="${id}" class="${id === yardPick.id ? 'on' : ''}" style="${it.tree ? `--wood:${treeColor(it.tree)}` : ''}">${itIcon(it)} ${esc(it.name)} <b>${n}</b></button>`; }).join('')
      : '<p class="inv-help">가방에 마당 꾸밈이 없어요.<br>가구 공방 작업대에서 울타리·연못 같은 마당 꾸밈을 만들어 와요.</p>';
    h += '</div>';
    if (d && d.size[0] !== d.size[1]) h += `<div class="btns"><button type="button" data-yrot="1">돌리기 (${yardPick.rot % 2 ? '세로' : '가로'})</button></div>`;
    h += `<p class="inv-help">${d ? `<b>${esc(houseItem(yardPick.id).name)}</b>: 빈 땅 칸을 눌러 놓아요 (누른 칸이 왼쪽 위).` : '꾸밈을 고르고 빈 땅 칸을 눌러요.'}<br>놓은 꾸밈을 다시 누르면 가방으로 와요. 위가 북쪽이에요.</p>`;
    // 격자: 구역 전체 (1m 칸). 갈색 = 집과 집 앞 마당 (못 놓음)
    const [W, D] = yardSize(q);
    const owner = new Map();
    for (const f of home.yard ?? []) for (const c of furnCells(f)) owner.set(String(c), f);
    let g = '';
    for (let cz = 0; cz < D; cz++) for (let cx = 0; cx < W; cx++) {
      const f = owner.get(`${cx},${cz}`);
      const it = f && houseItem(f[0]);
      const lot = !f && yardOnLot(home, q, cx, cz);
      const first = f && furnCells(f)[0].join() === `${cx},${cz}`;
      const bg = f ? (it.tree ? treeColor(it.tree) : '#e8c98a') : lot ? '#a07a52' : (cx + cz) % 2 ? '#8fc46a' : '#9bcf74';
      g += `<button type="button" ${lot ? 'disabled' : ''} class="${f ? 'full' : ''}" style="background:${bg}" data-x="${cx}" data-z="${cz}" title="${f ? esc(it.name) : lot ? '집' : ''}">${first ? itIcon(it) : ''}</button>`;
    }
    h += `<div class="deco-grid" style="grid-template-columns:repeat(${W},1fr)">${g}</div>`;
  }
  el.innerHTML = h;
  bindDoorSign(el, send);
  const rerender = () => renderHomePanel(el, { home, bag, send });
  for (const b of el.querySelectorAll('button[data-ypick]')) b.onclick = () => { yardPick.id = yardPick.id === b.dataset.ypick ? null : b.dataset.ypick; rerender(); if (yardPick.id) showGrid(el); };
  el.querySelector('button[data-yrot]')?.addEventListener('click', () => { yardPick.rot = (yardPick.rot + 1) % 2; rerender(); });
  for (const b of el.querySelectorAll('.deco-grid button')) {
    b.onclick = () => {
      const cx = Number(b.dataset.x), cz = Number(b.dataset.z);
      if (b.classList.contains('full')) send('homeYardOff', [cx, cz]);
      else if (yardPick.id) send('homeYard', [yardPick.id, cx, cz, yardPick.rot]);
    };
  }
}

// ── 마을회관 창구의 집 창구 탭: 텐트 키트 · 넓히기(대출) · 빚 갚기 · 이사 ──
export function renderHallPanel(el, { home, money, lv = 1, send }) {
  let h = ('<h3>' + ei('🏛') + ' 집 창구 <small>마을회관 창구 · 담당 먼치킨</small></h3>');
  if (!home) { el.innerHTML = `${h}<p class="inv-help">아직 집 번호가 없어요. 선생님께 여쭤봐요.</p>`; return; }
  if (!home.at) { // 키트 받기 → 집 짓는 구역 → X 로 치기 (지금 할 단계에 불)
    const kit = !!home.kit, name = home.lv ? '집 키트' : '텐트 키트';
    const li = (done, t) => `<li class="${done ? 'done' : 'now'}">${t}</li>`;
    h += `<p class="inv-help">${kit ? `${ei('⛺')} <b>${name}</b>를 들고 있어요${home.lv ? ` (${STAGE_NAMES[home.lv]})` : ''}. 이제 칠 자리만 고르면 돼요!` : '어서 와요! 마을에 내 집을 가져 봐요.'}</p>`
      + `<ol class="hall-steps">${li(kit, `<b>${name}</b> 받기 <small>(공짜)</small>`)}`
      + `<li class="${kit ? 'now' : ''}">주택 마을의 <b>집 짓는 구역</b>으로 가기 <small>(지도의 주황 칸)</small></li>`
      + `<li>세울 쪽을 보고 땅의 네모가 <b>초록</b>일 때 <b>X</b></li></ol>`
      + (kit ? '' : ('<div class="btns big"><button type="button" data-hk="kit">' + ei('⛺') + ' 텐트 키트 받기</button></div>'))
      + '<p class="inv-help"><small>구역 하나에 집 하나예요. 친구 집이 없는 빈 구역에 쳐요.</small></p>';
  } else {
    const next = home.lv + 1;
    const why = cannotUpHouse(home, lv);
    h += stageHtml(home).replace('<br>넓히기·빚 갚기·이사는 <b>마을회관 창구</b>에서 해요.', '');
    if (home.lv < HOUSE_LV_MAX) {
      h += `<p class="inv-label">넓히기 → ${STAGE_NAMES[next]} (${sizeText(next)})</p>${next === UP_LV ? ('<p class="inv-help">' + ei('🪜') + ' 계단이 생기고 <b>2층</b>에 올라갈 수 있어요!</p>') : next === 8 ? ('<p class="inv-help">' + ei('🚪') + ' 거실 왼쪽 벽에 문이 나고 <b>왼쪽 방</b>으로 들어갈 수 있어요!</p>') : next === 9 ? ('<p class="inv-help">' + ei('🚪') + ' 거실 오른쪽 벽에도 문이 나고 <b>오른쪽 방</b>이 생겨요 (왼쪽 방도 넓어져요)!</p>') : next === 10 ? ('<p class="inv-help">' + ei('🚪') + ' 거실 정면(안쪽 벽)에 문이 나고 <b>안방</b>이 생겨요!</p>') : ''}<p class="inv-help">필요한 레벨 <b>Lv ${HOUSE_NEED_LV[next]}</b> · 먼저 넓히고, 대출금 <b>${fmtC(LOANS[next])}</b>는 나중에 갚아요.</p>`
        + `<div class="btns"><button type="button" data-hk="up" ${why ? 'disabled' : ''}>${ei('🏠')} ${ro(STAGE_NAMES[next])} 넓히기</button></div>${why ? `<p class="inv-help">${ei('🔒')} ${esc(why)}</p>` : ''}`;
    } else h += ('<p class="inv-help">가장 넓은 집이에요! ' + ei('🎉') + '</p>');
    if (home.debt) {
      const btn = (n, t) => `<button type="button" data-pay="${n}" ${money > 0 ? '' : 'disabled'}>${t}</button>`;
      h += `<p class="inv-label">빚 갚기 <small>남은 빚 ${fmtC(home.debt)} · 가진 돈 ${fmtC(money)}</small></p><div class="btns">${btn(100, '100원')}${btn(1000, '1,000원')}${btn(home.debt, `전부 (${fmtC(Math.min(money, home.debt))})`)}</div>`;
    }
    h += `<p class="inv-label">이사하기</p><p class="inv-help">${fmtC(MOVE_PRICE)}을 내면 집을 접어 텐트 키트로 다시 줘요.<br>새 자리에 치면 집 단계·가구는 그대로 따라가요.</p>`
      + `<div class="btns"><button type="button" data-hk="move" ${money >= MOVE_PRICE ? '' : 'disabled'}>${ei('🚚')} 이사하기 (${fmtC(MOVE_PRICE)})</button></div>`;
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-hk]')) {
    b.onclick = async () => {
      const k = b.dataset.hk;
      if (k === 'move' && !(await askBox(`${fmtC(MOVE_PRICE)}을 내고 집을 접을까요?\n새 자리에 다시 칠 때까지 집에 들어갈 수 없어요.`, { title: '이사하기', yes: `이사하기 (${fmtC(MOVE_PRICE)})`, no: '그만두기', danger: true }))) return; // 게임 안 확인 창 (client/src/ask.js)
      send({ kit: 'homeKit', up: 'homeUp', move: 'homeMove' }[k]);
    };
  }
  for (const b of el.querySelectorAll('button[data-pay]')) b.onclick = () => send('homePay', Number(b.dataset.pay));
}

// ── 꾸미기 창 (내 집 안에서 X): 가방의 가구 고르기 → 바닥 칸 누르기 = 놓기, 가구 누르기 = 들기 ──
let deco = { pick: null, rot: 0, held: null };
export function renderDecoPanel(el, { lot, home: whole, floor = 0, bag, lv = 0, shop = 0, money = 0, send }) {
  const home = floorHome(whole, hasFloor(whole, floor) ? floor : 0); // 서 있는 방의 가구 (서버도 서 있는 방에 놓는다)
  const mine = [...bag].filter(([id, n]) => n > 0 && houseItem(id)?.furn && !houseItem(id).def.yard && !houseItem(id).def.skin);
  if (deco.pick && !mine.some(([id]) => id === deco.pick)) deco.pick = null;
  const d = deco.pick && houseItem(deco.pick).def;
  const helds = d?.holds ? [...bag].filter(([id, n]) => n > 0 && HOLDS[d.holds][id]) : [];
  if (!helds.some(([id]) => id === deco.held)) deco.held = helds[0]?.[0] ?? null;
  let h = `<h3>집 꾸미기 <small>${whole.lv >= UP_LV ? `${FLOOR_NAMES[home.floor ?? 0]} · ` : ''}가구 ${home.furn.length}개</small></h3><div class="home-pick">`;
  h += mine.length ? mine.map(([id, n]) => {
    const it = houseItem(id);
    return `<button type="button" data-pick="${id}" class="${id === deco.pick ? 'on' : ''}" style="${it.tree ? `--wood:${treeColor(it.tree)}` : ''}">${itIcon(it)} ${esc(it.name)} <b>${n}</b></button>`;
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
  const stairs = new Set(stairCells(home).map(String));
  const sideDoor = new Set(passageCells(home).filter((q) => q.kind === 'door').flatMap((q) => q.cells).map(String)); // 옆방 문 앞 (비워 둔다)
  const floorWood = !whole.lv ? DIRT : SKIN_TONE[skinOf(whole, home.floor ?? 0).floor] ?? woodOf(floors(home)[0]?.[0] ?? 'floor_oak').inner; // 텐트는 흙바닥
  const owner = new Map(); // 가구 칸 → 가구 (벽 가구가 위)
  for (const f of [...home.furn].sort((a, b) => !!houseItem(a[0]).def.wall - !!houseItem(b[0]).def.wall)) for (const c of furnCells(f)) owner.set(String(c), f);
  let g = '';
  for (let fz = D - 1; fz >= 0; fz--) {
    for (let fx = 0; fx < W; fx++) {
      const f = owner.get(`${fx},${fz}`);
      const it = f && houseItem(f[0]);
      const first = f && furnCells(f)[0].join() === `${fx},${fz}`;
      const isDoor = door.has(`${fx},${fz}`);
      const isStair = stairs.has(`${fx},${fz}`);
      const isSide = !f && sideDoor.has(`${fx},${fz}`);
      const bg = f ? (it.tree ? treeColor(it.tree) : '#e8c98a') : isDoor ? '#8a5a3a' : isStair ? '#6b5440' : hex(dark(floorWood, (fx + fz) % 2 ? 0.93 : 1));
      if (isSide) { g += `<button type="button" disabled style="background:#8a5a3a" data-x="${fx}" data-z="${fz}" title="방 문">${fx === 0 || fx === W - 1 ? ei('🚪') : ''}</button>`; continue; }
      g += `<button type="button" ${isDoor || isStair ? 'disabled' : ''} class="${f ? 'full' : ''}" style="background:${bg}" data-x="${fx}" data-z="${fz}" title="${f ? esc(it.name) : isDoor ? '문' : isStair ? '계단' : ''}">${first ? itIcon(it) : isDoor && fx === W / 2 - 1 ? ei('🚪') : isStair && fx === 0 && fz === D - 1 ? ei('🪜') : ''}</button>`;
    }
  }
  h += `<div class="deco-grid" style="grid-template-columns:repeat(${W},1fr);max-width:${Math.min(288, W * 20)}px">${g}</div>`;
  // 벽지·바닥: 이 방에 바른 것 (떼기) · 가방에 든 것 (바르기)
  const sk = skinOf(whole, home.floor ?? 0);
  const skins = [...bag].filter(([id, n]) => n > 0 && skinDef(id));
  if (!home.lv) h += '<p class="inv-label">벽지·바닥</p><p class="inv-help">텐트는 흙바닥에 천 벽이라 못 발라요. 마을회관 창구에서 일반 집으로 넓히면 발라요.</p>';
  else {
  h += '<p class="inv-label">벽지·바닥 <small>이 방에 발라요</small></p><div class="btns">';
  for (const k of ['wall', 'floor']) h += sk[k] ? `<button type="button" data-skinoff="${k}">${itIcon(houseItem(sk[k]))} ${esc(houseItem(sk[k]).name)} 떼기</button>` : `<span class="note">${k === 'wall' ? '벽지' : '바닥'}: 그대로 (나무)</span>`;
  h += '</div><div class="home-pick">' + (skins.length ? skins.map(([id, n]) => `<button type="button" data-skin="${id}">${itIcon(houseItem(id))} ${esc(houseItem(id).name)} <b>${n}</b> 바르기</button>`).join('')
    : '<p class="inv-help">가방에 벽지·바닥이 없어요. 가구 공방 작업대에서 만들어 와요.</p>') + '</div>';
  }
  h += stageHtml(home);
  h += doorSignHtml(home);
  el.innerHTML = h;
  bindDoorSign(el, send);
  const rerender = () => renderDecoPanel(el, { lot, home: whole, floor, bag, lv, shop, money, send });
  for (const b of el.querySelectorAll('button[data-pick]')) b.onclick = () => { deco.pick = deco.pick === b.dataset.pick ? null : b.dataset.pick; rerender(); if (deco.pick) showGrid(el); };
  for (const b of el.querySelectorAll('button[data-held]')) b.onclick = () => { deco.held = b.dataset.held; rerender(); };
  el.querySelector('button[data-rot]')?.addEventListener('click', () => { deco.rot = (deco.rot + 1) % 4; rerender(); });
  for (const b of el.querySelectorAll('button[data-skin]')) b.onclick = () => send('homeSkin', b.dataset.skin);
  for (const b of el.querySelectorAll('button[data-skinoff]')) b.onclick = () => send('homeSkinOff', b.dataset.skinoff);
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
