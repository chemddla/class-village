// 우리 집 (화면): 가구 공방 작업대 창 · 마을에 서 있는 집 · 짓기 창. 규칙은 shared/house.js, 실제 만들기·짓기는 서버(server/home.js)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WOOD_BY_ID } from '../../shared/world.js';
import { MATS, countMat } from '../../shared/ages.js';
import { PARTS, FURNITURE, TREES, HOUSE_ITEMS, COLS, ROWS, craftCost, craftPrice, cannotCraft, cellAt, edgeAt, floors, cellOpen, houseItem, roomOrigin, HOLDS, putFurn, furnCells, doors, furnWorld, roomSize, roomDoorCells, FC, HOUSE_UP, HOUSE_LV_MAX, cannotUpHouse, houseUpPrice } from '../../shared/house.js';
import { makeLabel } from './label.js';
import { itemName } from '../../shared/shop.js';
import { fmtC } from './shop.js';
import { paint, vertexColorToon, addOutline } from './materials.js';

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
export function renderFurnPanel(el, { bag, lv = 0, shop = 0, money = 0, tree, setTree, send }) {
  let h = `<h3>🪑 ${lv ? `가구 공방 Lv${lv}` : '공방 작업대'} <small>집 부품과 가구를 만들어요</small></h3>`;
  if (!lv) h += '<p class="inv-help">🔒 가구 공방이 <b>Lv1</b>이 되면 집 부품을 만들 수 있어요.<br>가구 공방 표지판 앞에서 <b>F</b>를 눌러 친구들과 함께 지어요.</p>';
  else if (lv < 5) h += '<p class="inv-help">가구 공방 레벨이 오르면 만들 수 있는 것이 늘어요. <b>내 집 터</b>도 넓어져요.</p>';
  h += '<div class="shop-tabs">' + TREES.map((t) => `<button type="button" data-tree="${t}" class="${t === tree ? 'on' : ''}" style="border-bottom:3px solid ${treeColor(t)}">${esc(treeName(t))} ${countMat(bag, t)}</button>`).join('') + '</div>';
  h += '<p class="inv-help">위에서 고른 나무 색으로 만들어져요. 가방: ' + ['branch', 'stone', 'hardwood', 'oldwood', 'flower'].map((m) => `${MATS[m].name} ${countMat(bag, m)}`).join(' · ') + (shop ? ` · 가진 돈 ${fmtC(money)}` : '') + '</p>';
  const row = (def) => {
    const id = 'tree' in def.cost ? `${def.id}_${tree}` : def.id;
    const it = HOUSE_ITEMS[id];
    const have = bag.get(id) ?? 0;
    const opts = { bag, lv, shop, money, have };
    const why = cannotCraft(id, 1, opts);
    const price = craftPrice(id, shop);
    const cost = Object.entries(craftCost(id)).map(([m, k]) => `${MATS[m].name} ${k}`).join(' · ');
    const head = `<div class="nm">${def.icon} ${esc(it.name)}${have ? ` <small>가방 ${have}</small>` : ''}<span class="pr">${esc(cost)}${price ? ` · ${fmtC(price)}` : ''}</span></div>`;
    if (def.lv > lv) return `<div class="shop-row owned">${head}<p class="note">🔒 ${esc(why)}</p></div>`;
    const five = !cannotCraft(id, 5, opts);
    return `<div class="shop-row">${head}<div class="btns"><button type="button" data-craft="${id}" data-n="1" ${why ? 'disabled' : ''}>만들기</button>`
      + `<button type="button" data-craft="${id}" data-n="5" ${five ? '' : 'disabled'}>5개</button>${why ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
  };
  const byLv = (a, b) => a.lv - b.lv;
  h += '<p class="inv-label">🏠 집 부품</p>' + [...PARTS].sort(byLv).map(row).join('');
  h += '<p class="inv-label">🛋️ 가구</p>' + [...FURNITURE].sort(byLv).map(row).join('');
  h += '<p class="inv-help">첫 오두막에는 바닥 4 · 벽 7 · 문 1 · 풀 지붕 조각 4가 필요해요. 다 만들면 내 집 터 앞에서 <b>F</b>를 눌러 지어요. 🏠</p>';
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-tree]')) b.onclick = () => setTree(b.dataset.tree);
  for (const b of el.querySelectorAll('button[data-craft]')) b.onclick = () => send('homeCraft', [b.dataset.craft, Number(b.dataset.n)]);
}

// ── 마을에 서 있는 집 (집 하나 = 도형 하나로 합쳐 그린다. 바뀐 집만 다시 만든다) ──
// shortcut: 집마다 메시 하나(+외곽선)라 30채면 그리기 60번. 버벅이면 부품 종류별 InstancedMesh 로 바꾼다
const H = 1.9; // 벽 높이
const STONE = 0x9a948a;
const ROOF = { roof_grass: 0xa7b85a };
const dark = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
const woodOf = (id) => { const it = houseItem(id); return it?.tree ? WOOD_BY_ID[it.tree] : { bark: id === 'olddoor' ? 0x5e4330 : 0x7a5638, inner: 0xb08660 }; };
const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

// 선 하나: 좌우로 뻗은 모양으로 만들고, 앞뒤로 뻗는 선이면 돌린다
function edgeParts(id, kind) {
  const { bark } = woodOf(id);
  const t = 0.16;
  const logs = (y0, y1) => {
    const n = Math.max(1, Math.round((y1 - y0) / 0.38));
    const s = (y1 - y0) / n;
    return Array.from({ length: n }, (_, k) => box(1, s, t, 0, y0 + s * (k + 0.5), 0, k % 2 ? dark(bark, 0.88) : bark));
  };
  if (kind === 'wall') return logs(0, H);
  if (kind === 'window') return [...logs(0, 0.8), ...logs(1.5, H), box(0.12, 0.7, t, -0.44, 1.15, 0, bark), box(0.12, 0.7, t, 0.44, 1.15, 0, bark), box(0.76, 0.7, 0.04, 0, 1.15, 0, 0xbfe3f0), box(0.05, 0.7, 0.06, 0, 1.15, 0, bark)];
  return [...logs(1.55, H), box(0.15, 1.55, t, -0.425, 0.775, 0, bark), box(0.15, 1.55, t, 0.425, 0.775, 0, bark), box(0.7, 1.5, 0.08, 0, 0.75, 0, dark(bark, 0.7)), box(0.07, 0.07, 0.14, 0.24, 0.8, 0, 0xe0c060)];
}
function decoParts(id) {
  if (id === 'fence') return [box(0.08, 0.6, 0.08, -0.45, 0.3, 0, 0x8a5a36), box(0.08, 0.6, 0.08, 0.45, 0.3, 0, 0x8a5a36), box(1, 0.07, 0.05, 0, 0.45, 0, 0xa8764a), box(1, 0.07, 0.05, 0, 0.22, 0, 0xa8764a)];
  if (id === 'flowerbox') return [box(0.8, 0.25, 0.3, 0, 0.125, 0, 0xa8764a), ...[0xff8fb1, 0xffe066, 0xc9a0ff].map((c, i) => paint(new THREE.SphereGeometry(0.1, 8, 6).translate((i - 1) * 0.25, 0.32, 0), c))];
  if (id === 'mailbox') return [box(0.08, 0.9, 0.08, 0, 0.45, 0, 0x8a5a36), box(0.3, 0.22, 0.4, 0, 0.95, 0, 0xc0503c)];
  return [box(0.08, 0.8, 0.08, 0, 0.4, 0, 0x8a5a36), box(0.5, 0.3, 0.05, 0, 0.85, 0, 0xe8d2a8)]; // 문패
}
export function homeGeometry(lot, h) {
  const parts = [];
  const base = h.trim ? 0.22 : 0.1; // 바닥 윗면 높이 (주춧돌 테두리가 있으면 돌 위)
  const rx = cellAt(lot, 1, 0)[0] - cellAt(lot, 0, 0)[0]; // 오른쪽이 +x(1) 인지 -x(-1) 인지
  const fl = floors(h);
  for (const [id, x, z] of fl) {
    const [wx, wz] = cellAt(lot, x, z);
    if (h.trim) parts.push(box(1.04, 0.2, 1.04, wx, 0.1, wz, STONE));
    parts.push(box(1, 0.1, 1, wx, base - 0.05, wz, woodOf(id).inner));
  }
  const corners = new Map();
  for (const [id, x, z, s] of h.parts) {
    const kind = houseItem(id)?.def.kind;
    if (kind === 'deco') {
      const [wx, wz] = cellAt(lot, x, z);
      for (const g of decoParts(id)) parts.push(g.translate(wx, 0, wz));
    }
    if (!['wall', 'window', 'door'].includes(kind)) continue;
    const [wx, wz] = edgeAt(lot, x, z, s);
    for (const g of edgeParts(id, kind)) parts.push((s === 1 ? g.rotateY(Math.PI / 2) : g).translate(wx, base, wz));
    // 선 양 끝 모서리에 기둥 (같은 모서리는 하나만)
    const ends = s === 0 ? [[wx - 0.5 * rx, wz], [wx + 0.5 * rx, wz]] : [[wx, wz - 0.5], [wx, wz + 0.5]];
    for (const [cx, cz] of ends) corners.set(`${cx.toFixed(2)},${cz.toFixed(2)}`, [cx, cz, woodOf(id).bark]);
  }
  for (const [cx, cz, c] of corners.values()) parts.push(box(0.2, H + 0.06, 0.2, cx, base + (H + 0.06) / 2, cz, dark(c, 0.8)));
  if (h.roof && fl.length) {
    // 지붕: 바닥 전체를 덮는 박공 (세모 기둥 하나, 꼭짓점이 위). 용마루는 앞뒤로 → 길에서 보면 세모 박공이 보인다
    const pts = fl.map(([, x, z]) => cellAt(lot, x, z));
    const x0 = Math.min(...pts.map((p) => p[0])) - 0.5;
    const x1 = Math.max(...pts.map((p) => p[0])) + 0.5;
    const z0 = Math.min(...pts.map((p) => p[1])) - 0.5;
    const z1 = Math.max(...pts.map((p) => p[1])) + 0.5;
    const o = 0.3;
    const len = z1 - z0 + o * 2;
    const wid = x1 - x0 + o * 2;
    // 세 모서리 기둥: 옆으로 눕히면 단면이 밑변 1.732 · 높이 1.5 인 세모 (아래 끝 y -0.5)
    const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1, false, Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0.5, 0)
      .scale(len, Math.min(1.6, 0.35 * wid + 0.5) / 1.5, wid / 1.732);
    g.rotateY(Math.PI / 2);
    const [id] = h.roof;
    const flat = g.toNonIndexed(); // 면마다 각지게 (둥근 기둥의 부드러운 법선이면 상자처럼 보인다)
    flat.computeVertexNormals();
    parts.push(paint(flat.translate((x0 + x1) / 2, base + H, (z0 + z1) / 2), ROOF[id] ?? woodOf(id).bark));
  }
  return parts.length ? mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))) : null;
}
export function createHomes(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const meshes = new Map(); // 집 터 → 메시
  const signs = new Map(); // 집 터 → 문 표지 (이름 · 열림/있을 때만/닫힘). 문패가 있으면 문패 위, 없으면 문 앞
  const labels = [];
  return {
    group,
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
      const m = new THREE.Mesh(g, vertexColorToon);
      m.frustumCulled = false; // 둥근 지평선 셰이더가 내려 그리는 만큼 상자가 어긋나 잘리지 않게 (집은 30채뿐)
      group.add(addOutline(m, 0.02));
      meshes.set(lot, m);
    },
  };
}

// ── 가구 모양: 자리 [가로 W, 세로 L] m 안에 바닥 0 부터, 등(벽 쪽)은 +z. 나무 가구는 고른 나무 색 ──
const sphere = (r, x, y, z, color) => paint(new THREE.SphereGeometry(r, 8, 6).translate(x, y, z), color);
function furnShape(id, W, L) {
  const base = id.split('_')[0];
  const { bark, inner } = woodOf(id);
  const legs = (w, l, h, c) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.06, h, 0.06, a * (w / 2 - 0.05), h / 2, b * (l / 2 - 0.05), c));
  switch (base) {
    case 'chair': return [box(W * 0.8, 0.06, L * 0.8, 0, 0.42, 0, inner), ...legs(W * 0.8, L * 0.8, 0.42, bark), box(W * 0.8, 0.45, 0.06, 0, 0.66, L * 0.37, inner)];
    case 'box': return [box(W * 0.8, 0.4, L * 0.8, 0, 0.2, 0, inner), box(W * 0.84, 0.05, L * 0.84, 0, 0.4, 0, bark)];
    case 'desk': return [box(W * 0.95, 0.06, L * 0.85, 0, 0.72, 0, inner), ...legs(W * 0.95, L * 0.85, 0.72, bark)];
    case 'pot': return [box(0.26, 0.26, 0.26, 0, 0.13, 0, 0xb5653d), sphere(0.2, 0, 0.42, 0, 0x6fae4a), sphere(0.06, 0.08, 0.55, -0.1, 0xf08aa8)];
    case 'basket': return [box(0.38, 0.16, 0.3, 0, 0.08, 0, 0xc59a5a), sphere(0.08, -0.08, 0.2, 0, 0xe85a4a), sphere(0.08, 0.08, 0.2, 0.03, 0xf2a03a)];
    case 'bed': return [box(W * 0.95, 0.3, L * 0.95, 0, 0.15, 0, inner), box(W * 0.85, 0.12, L * 0.85, 0, 0.36, -0.03, 0xf4efe6), box(W * 0.6, 0.1, 0.25, 0, 0.46, L * 0.33, 0xffffff), box(W * 0.95, 0.7, 0.08, 0, 0.35, L * 0.47, bark)];
    case 'cushion': return [box(0.38, 0.1, 0.38, 0, 0.05, 0, 0xf2cf55)];
    case 'hearth': return [box(W * 0.8, 0.25, L * 0.8, 0, 0.12, 0, 0x9a948a), box(W * 0.5, 0.05, L * 0.5, 0, 0.26, 0, 0x3a302a), sphere(0.18, 0, 0.36, 0, 0xff8a2a)];
    case 'fossilcase': return [box(W * 0.9, 0.06, L * 0.7, 0, 0.6, 0, inner), ...legs(W * 0.9, L * 0.7, 0.6, bark), box(0.4, 0.14, 0.14, 0, 0.7, 0, 0xeee6d2)];
    case 'wardrobe': case 'bookshelf': return [box(W * 0.95, 1.7, L * 0.85, 0, 0.85, 0, inner), box(W * 0.02, 1.6, 0.02, 0, 0.85, -L * 0.43, bark), ...(base === 'bookshelf' ? [0.45, 0.9, 1.35].map((y) => box(W * 0.85, 0.3, 0.05, 0, y, -L * 0.41, [0xc84a3a, 0x3a7ac8, 0x5aa04a][Math.round(y / 0.45) - 1])) : [])];
    case 'fishtank': return [box(W * 0.9, 0.06, L * 0.7, 0, 0.5, 0, inner), ...legs(W * 0.9, L * 0.7, 0.5, bark), box(W * 0.8, 0.4, L * 0.55, 0, 0.73, 0, 0x7cc8e8)];
    case 'lamp': return [box(0.06, 1.2, 0.06, 0, 0.6, 0, 0x6a6a6a), sphere(0.16, 0, 1.3, 0, 0xfff2a0)];
    case 'rocker': return [box(W * 0.6, 0.06, L * 0.5, 0, 0.45, 0, inner), box(W * 0.6, 0.6, 0.06, 0, 0.75, L * 0.25, inner), box(0.05, 0.08, L * 0.8, -W * 0.28, 0.04, 0, bark), box(0.05, 0.08, L * 0.8, W * 0.28, 0.04, 0, bark), box(0.05, 0.42, 0.05, -W * 0.28, 0.24, 0, bark), box(0.05, 0.42, 0.05, W * 0.28, 0.24, 0, bark)];
    // 벽에 거는 것: 등(+z)이 벽에 붙는다
    case 'frame': return [box(W * 0.8, 0.4, 0.04, 0, 1.3, L / 2 - 0.15, bark), box(W * 0.66, 0.3, 0.02, 0, 1.3, L / 2 - 0.18, 0x8ac0e8)];
    case 'bugbox': return [box(W * 0.8, 0.36, 0.08, 0, 1.3, L / 2 - 0.17, inner), sphere(0.06, 0, 1.3, L / 2 - 0.23, 0x6a8a3a)];
    default: return [box(W * 0.8, 0.4, L * 0.8, 0, 0.2, 0, inner)];
  }
}
function furnGeometry(lot, h, f) {
  const d = houseItem(f[0]).def;
  const cells = furnCells(f);
  const [ax, az] = furnWorld(lot, h, cells[0][0], cells[0][1]);
  const [bx, bz] = furnWorld(lot, h, cells.at(-1)[0], cells.at(-1)[1]);
  // 방향 r: 등이 0 앞(+z) · 1 왼쪽(-x) · 2 뒤(-z) · 3 오른쪽(+x)
  return furnShape(f[0], d.size[0] * 0.5, d.size[1] * 0.5).map((g) => g.rotateY((-f[3] * Math.PI) / 2).translate((ax + bx) / 2, 0.1, (az + bz) / 2));
}

// ── 집 안 (들어간 집 하나만 그린다) ── 집 레벨 크기의 네모 방. 마루·벽 나무는 바깥에 쓴 바닥·벽 나무 색. 카메라 쪽(앞) 벽은 낮게
const ROOM_H = 2.4;
function roomGeometry(lot, h) {
  const [ox, oz] = roomOrigin(lot);
  const [W, D] = roomSize(h).map((n) => n * FC);
  const floorWood = woodOf(floors(h)[0]?.[0] ?? 'floor_oak').inner;
  const wallWood = woodOf(h.parts.find(([id]) => houseItem(id)?.def.kind === 'wall')?.[0] ?? 'wall_oak').bark;
  const parts = [box(40, 0.1, 30, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥
  for (let k = 0; k < D / 0.5; k++) parts.push(box(W, 0.1, 0.48, ox, 0.05, oz - D / 2 + 0.25 + k * 0.5, k % 2 ? dark(floorWood, 0.92) : floorWood)); // 마루 널빤지
  // 통나무 벽: 길이 len, 가운데 (x, z), 옆벽이면 돌려서. 높이 hgt 까지 통나무를 쌓는다
  const wall = (len, x, z, side, hgt) => {
    for (let y = 0, k = 0; y < hgt - 0.01; y += 0.48, k++) {
      const t = Math.min(0.48, hgt - y);
      const g = box(len, t - 0.02, 0.18, 0, 0.1 + y + t / 2, 0, k % 2 ? dark(wallWood, 0.88) : wallWood);
      parts.push((side ? g.rotateY(Math.PI / 2) : g).translate(x, 0, z));
    }
  };
  wall(W + 0.18, ox, oz - D / 2, false, ROOM_H); // 뒤
  wall(D, ox - W / 2, oz, true, ROOM_H); // 왼쪽
  wall(D, ox + W / 2, oz, true, ROOM_H); // 오른쪽
  const side = (W - 1) / 2; // 앞 벽: 가운데 1m 는 문
  wall(side + 0.09, ox - W / 2 + side / 2 - 0.045, oz + D / 2, false, 0.5);
  wall(side + 0.09, ox + W / 2 - side / 2 + 0.045, oz + D / 2, false, 0.5);
  parts.push(box(1, 0.04, 0.5, ox, 0.12, oz + D / 2 - 0.25, 0x8a5a3a)); // 문 앞 깔개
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
const doorSignHtml = (home) => hasDoorPart(home) ? `<p class="inv-help">🚪 <b>문 표지</b>: 친구가 우리 집에 들어올 수 있는지 골라요</p><div class="btns">${DOOR_SIGN.map((d, i) => `<button type="button" data-door="${i}" class="${home.door === i ? 'on' : ''}">${d.icon} ${d.name}</button>`).join('')}</div>` : '';
// 집 레벨 (집 안 크기) · 넓히기 버튼
function houseLvHtml(home, { bag, lv, shop, money }) {
  const now = home.lv ?? 1;
  const [W, D] = roomSize(home).map((n) => n * FC);
  let h = `<p class="inv-help">🏠 <b>집 Lv${now}</b> · 집 안 ${W} × ${D}m</p>`;
  if (!hasDoorPart(home) || now >= HOUSE_LV_MAX) return h;
  const up = HOUSE_UP[now - 1];
  const price = houseUpPrice(home, shop);
  const why = cannotUpHouse(home, { bag, lv, shop, money });
  const need = Object.entries(up.cost).map(([m, k]) => `${MATS[m].name} ${Math.min(countMat(bag, m), k)}/${k}`).join(' · ') + (price ? ` · ${fmtC(price)}` : '');
  return `${h}<div class="btns"><button type="button" data-homeup="1" ${why ? 'disabled' : ''}>⬆️ 집 넓히기 → Lv${now + 1}</button></div><p class="inv-help">${need}${why ? `<br>${esc(why)}` : ''}</p>`;
}
const bindHouseLv = (el, send) => el.querySelector('button[data-homeup]')?.addEventListener('click', () => send('homeUp'));
const hasDoorPart = (home) => home.parts.some(([id]) => houseItem(id)?.def.kind === 'door');
const bindDoorSign = (el, send) => { for (const b of el.querySelectorAll('button[data-door]')) b.onclick = () => send('homeDoor', Number(b.dataset.door)); };

// ── 짓기 창 (내 집 터 가까이에서 F): 창 안의 칸 격자를 눌러 끼우고 뗀다 ──
// 격자는 길에서 집을 바라본 모습: 아래가 앞(마당·길), 칸 사이 가는 줄이 벽 자리
let pick = null; // 고른 부품 id
export function renderHomePanel(el, { lot, home, bag, lv = 0, shop = 0, money = 0, send }) {
  let h = `<h3>🏠 내 집 터 ${lot}번 <small>${lv ? `가구 공방 Lv${lv}${lv < 5 ? ' · 레벨이 오르면 땅이 넓어져요' : ''}` : ''}</small></h3>`;
  if (!lot) { el.innerHTML = `${h}<p class="inv-help">아직 내 집 터가 없어요. 선생님께 여쭤봐요.</p>`; return; }
  if (!lv) { el.innerHTML = `${h}<p class="inv-help">🔒 가구 공방이 <b>Lv1</b>이 되면 집을 지을 수 있어요.</p>`; return; }
  const mine = [...bag].filter(([id, n]) => n > 0 && houseItem(id) && !houseItem(id).furn && !['roof', 'trim'].includes(houseItem(id).def.kind));
  if (pick && !mine.some(([id]) => id === pick)) pick = null;
  h += '<div class="home-pick">' + (mine.length ? mine.map(([id, n]) => {
    const it = houseItem(id);
    return `<button type="button" data-pick="${id}" class="${id === pick ? 'on' : ''}" style="${it.tree ? `border-color:${treeColor(it.tree)}` : ''}">${it.def.icon} ${esc(it.name)} <b>${n}</b></button>`;
  }).join('') : '<p class="inv-help">가방에 집 부품이 없어요. 가구 공방 작업대에서 먼저 만들어 와요.</p>') + '</div>';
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
  for (const [id] of [...bag].filter(([i, k]) => k > 0 && houseItem(i)?.def.kind === 'trim')) h += `<button type="button" data-trim="${id}">🪨 주춧돌 테두리 두르기</button>`;
  h += '</div>';
  if (!home.roof && !roofs.length) h += `<p class="inv-help">지붕 조각이 바닥 칸 수(${n})만큼 있으면 지붕을 올릴 수 있어요. 바닥을 넓히면 지붕이 내려와요.</p>`;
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

// ── 꾸미기 창 (내 집 안에서 F): 가방의 가구 고르기 → 바닥 칸 누르기 = 놓기, 가구 누르기 = 들기 ──
let deco = { pick: null, rot: 0, held: null };
export function renderDecoPanel(el, { lot, home, bag, lv = 0, shop = 0, money = 0, send }) {
  const mine = [...bag].filter(([id, n]) => n > 0 && houseItem(id)?.furn);
  if (deco.pick && !mine.some(([id]) => id === deco.pick)) deco.pick = null;
  const d = deco.pick && houseItem(deco.pick).def;
  const helds = d?.holds ? [...bag].filter(([id, n]) => n > 0 && HOLDS[d.holds][id]) : [];
  if (!helds.some(([id]) => id === deco.held)) deco.held = helds[0]?.[0] ?? null;
  let h = `<h3>🪑 집 꾸미기 <small>가구 ${home.furn.length}개</small></h3><div class="home-pick">`;
  h += mine.length ? mine.map(([id, n]) => {
    const it = houseItem(id);
    return `<button type="button" data-pick="${id}" class="${id === deco.pick ? 'on' : ''}" style="${it.tree ? `border-color:${treeColor(it.tree)}` : ''}">${it.def.icon} ${esc(it.name)} <b>${n}</b></button>`;
  }).join('') : '<p class="inv-help">가방에 가구가 없어요. 가구 공방 작업대에서 먼저 만들어 와요.</p>';
  h += '</div>';
  if (d?.holds) {
    h += helds.length ? `<div class="home-pick">${helds.map(([id]) => `<button type="button" data-held="${id}" class="${id === deco.held ? 'on' : ''}">${esc(itemName(id) ?? id)}</button>`).join('')}</div>`
      : `<p class="inv-help">${esc(d.name)}에 넣을 물건이 가방에 없어요. 먼저 모아 와요.</p>`;
  }
  if (d && !d.wall) h += `<div class="btns"><button type="button" data-rot="1">🔄 돌리기 (바라보는 쪽 ${['▲', '▶', '▼', '◀'][deco.rot]})</button></div>`;
  h += `<p class="inv-help">${d ? `<b>${esc(houseItem(deco.pick).name)}</b>: ${d.wall ? '벽 바로 옆 칸' : '바닥 칸'}을 눌러 놓아요. 누른 칸이 가구의 왼쪽 아래가 돼요.` : '먼저 가구를 고르고, 바닥 칸을 눌러요.'} 놓은 가구를 다시 누르면 가방으로 돌아와요. ▲ 뒤 · ▼ 앞(마당 쪽)</p>`;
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
