// 집 꾸미기 화면 (2027-01-02): 방과 마당을 위에서 보며 가구를 직접 잡아 끌고 돌린다
// 아래 서랍에서 카드를 고르면 실물이 포인터를 따라다니고, 누르면 놓인다 (카드를 방으로 끌어다 놓아도 된다). 놓인 가구는 끌어 옮기고, 누르면 단추가 뜬다
// 규칙은 모두 shared/house.js. 먼저 내 화면의 집(S.home)에 해 보고 서버에 하나씩 보낸다: 답(homeSync)을 받으면 다음 것, 안 된다는 답(homeNo)이면 서버의 집으로 되돌린다
import * as THREE from 'three';
import {
  HOUSE_ITEMS, FURNITURE, HOLDS, FURN_MAX, YARD_MAX, FC, FLOORS, FLOOR_NAMES, STAGE_NAMES, hasFloor, floorHome, floorOrigin, roomSize, furnCells, layerOf, standOn, ridersOf, carried,
  putFurn, moveFurn, takeFurn, putSkin, takeSkin, skinOf, putYard, moveYard, takeYard, boxPut, boxTake, homeZone, yardSize, yardBlocked, houseItem, furnWorld, yardCellAt,
} from '../../shared/house.js';
import { itemName } from '../../shared/shop.js';
import { furnMesh, furnPlace, yardMesh, yardPlace, roomFx, roomMat, itIcon, treeColor, DOOR_SIGN } from './home.js';
import { itemSvg } from './item-icons.js';
import { addOutline, basic, litToon, setCurveStrength, CURVE_STRENGTH } from './materials.js';
import { ICO } from './icons.js';
import { ei } from './emoji-icons.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const same = (f, g) => !!f && !!g && f[0] === g[0] && f[1] === g[1] && f[2] === g[2] && f[3] === g[3];
const keyOf = (f) => f.slice(0, 5).join('|');
const ORDER = new Map(FURNITURE.map((d, i) => [d.id, i]));
const SEND_GAP = 60; // 다음 것을 보내기까지 적어도 (ms). 서버 DECO_GAP 보다 넉넉히
const ANSWER_MAX = 3000; // 이만큼 답이 없으면 서버의 집으로 되돌린다 (ms)
const TABS = {
  room: [['base', 'chair', '가구'], ['wall', 'frame', '벽걸이'], ['rug', 'rug', '깔개'], ['top', 'flower', '소품'], ['skin', 'bucket', '벽지·바닥']],
  yard: [['deco', 'flower', '꾸밈'], ['ground', 'yard', '바닥']],
};
const EMPTY = { base: '가구', wall: '벽에 거는 가구', rug: '깔개', top: '소품', skin: '벽지나 바닥재', deco: '마당 꾸밈', ground: '마루나 자갈' };
const tabOf = (d) => (d.yard ? (d.ground ? 'ground' : 'deco') : d.skin ? 'skin' : layerOf(d));
// 방에서는 좌우로 이만큼만 돌린다 (옆벽이 방을 가리지 않게)
const ROOM_YAW = 0.62;
const TALL = new Set(['wardrobe', 'bookshelf', 'clock', 'lamp', 'partition', 'partshort', 'fruittree', 'easel', 'ytree', 'ylamp']); // 키 큰 것 (단추를 더 위에)

export function createDecoMode({ scene, camera, roomView, getBag, getRoom, send, toast, onOpen, onClose }) {
  const el = document.createElement('div');
  el.id = 'deco';
  el.className = 'hidden';
  el.innerHTML = `<div class="deco-pad"></div>
<div class="deco-top"><div class="deco-name"></div><div class="deco-floors"></div><div class="deco-acts">
<button type="button" data-a="undo" title="되돌리기 (Ctrl+Z)">${ICO.undo}<span>되돌리기</span></button>
<button type="button" data-a="sign" title="친구가 우리 집에 들어올 수 있는지"></button>
<button type="button" data-a="done" class="go">${ICO.check}<span>끝내기</span></button></div></div>
<div class="deco-tip hidden"></div>
<div class="deco-pop hidden"></div>
<div class="deco-drawer"><div class="deco-tabs"></div><div class="deco-held hidden"></div><div class="deco-row"></div><p class="deco-help"></p><div class="deco-into">${ICO.box} 여기에 놓으면 보관함에 넣어요</div></div>`;
  document.body.append(el);
  const $ = (q) => el.querySelector(q);
  const pad = $('.deco-pad'), tip = $('.deco-tip'), pop = $('.deco-pop'), drawer = $('.deco-drawer'), row = $('.deco-row'), heldRow = $('.deco-held'), help = $('.deco-help');

  // ── 상태 ──
  const S = { on: false, kind: 'room', lot: 0, fl: 0, home: null, server: null, bag: new Map(), tab: 'base', pick: null, sel: null, ghost: null, hover: null };
  let queue = [], sentAt = 0, ackAt = 0, waiting = false; // 서버에 보낼 것 · 마지막으로 보낸 때 · 답을 받은 때 · 답을 기다리는 중
  let undos = []; // 되돌릴 집 (놓기 전 모습)
  const group = new THREE.Group();
  group.userData.map = true;
  scene.add(group);

  const view = () => floorHome(S.home, S.fl);
  const list = () => (S.kind === 'yard' ? S.home.yard : view().furn);
  const withList = (items) => (S.kind === 'yard' ? { ...S.home, yard: items } : { ...view(), furn: items });
  const find = (f) => f && list().find((g) => same(g, f));
  const defOf = (id) => HOUSE_ITEMS[id].def;
  const have = (id) => (S.home.box?.[id] ?? 0) + (S.bag.get(id) ?? 0);
  const placeOf = (h, f) => (S.kind === 'yard' ? yardPlace(h, f) : furnPlace(S.lot, h, f));
  const nameOf = (id) => HOUSE_ITEMS[id]?.name ?? itemName(id);

  // ── 그리기: 가구를 하나씩 따로 (바로 움직이게) ──
  const shapes = new Map(); // 모양 열쇠 → 도형 (같은 가구는 함께 쓴다)
  const pieces = new Map(); // 가구 열쇠 → 메시
  let mat = null, yardMat = null, fx = null;
  const shapeKey = (h, f) => {
    if (S.kind !== 'yard') return `${f[0]}|${f[4] ?? ''}|${ridersOf(h, f).length ? 1 : 0}`;
    const fence = defOf(f[0]).id === 'yfence' ? [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => (h.yard.some((g) => defOf(g[0]).id === 'yfence' && g[1] === f[1] + x && g[2] === f[2] + z) ? 1 : 0)).join('') : '';
    return `${f[0]}|${f[3] % 2}|${fence}`;
  };
  function makePiece(h, f) {
    const k = shapeKey(h, f);
    if (!shapes.has(k)) shapes.set(k, S.kind === 'yard' ? yardMesh(h, f) : furnMesh(h, f));
    const m = new THREE.Mesh(shapes.get(k), mat);
    m.frustumCulled = false;
    m.userData.shape = k;
    return addOutline(m, 0.02);
  }
  const put = (m, p, lift = 0) => { m.position.set(p.x, p.y + lift, p.z); m.rotation.y = p.ry; };
  function dropFx() { if (fx) { group.remove(fx); fx.userData.dispose(); fx = null; } }
  function refresh() {
    const h = withList(list()), seen = new Set();
    for (const f of list()) {
      let k = keyOf(f);
      while (seen.has(k)) k += '+';
      seen.add(k);
      let m = pieces.get(k);
      if (m && (m.userData.shape !== shapeKey(h, f) || m.material !== mat)) { group.remove(m); pieces.delete(k); m = null; }
      if (!m) { m = makePiece(h, f); pieces.set(k, m); group.add(m); }
      m.userData.f = f;
      m.visible = true;
      put(m, placeOf(h, f));
    }
    for (const [k, m] of pieces) if (!seen.has(k)) { group.remove(m); pieces.delete(k); }
    dropFx();
    if (S.kind === 'room') group.add((fx = roomFx(S.lot, h)));
    if (S.sel) S.sel = find(S.sel) ?? null;
    if (S.ghost?.from) { S.ghost.from = find(S.ghost.from) ?? null; if (!S.ghost.from) clearGhost(); else hideFrom(); }
    marks();
  }
  const shellKey = () => JSON.stringify([S.fl, skinOf(S.home, S.fl), view().furn.filter((f) => defOf(f[0]).wall || defOf(f[0]).rug)]);
  let shellWas = '';
  function shell(force = false) { // 방 껍데기: 벽지·바닥이나 옆벽 창·현관 깔개가 바뀔 때만 새로 만든다
    if (S.kind !== 'room') return;
    const k = shellKey();
    if (!force && k === shellWas) return;
    shellWas = k;
    roomView.show(S.lot, S.home, S.fl, true);
    mat = roomMat(S.lot, view());
  }

  // ── 바닥 눈금 · 칸 표시 ──
  let grid = null;
  const plates = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), basic(0xffffff, { transparent: true, opacity: 0.62, depthWrite: false }), 24);
  plates.frustumCulled = false;
  plates.raycast = () => {};
  plates.renderOrder = 2;
  group.add(plates);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), K = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), STAND = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const unit = () => (S.kind === 'yard' ? 1 : FC);
  const cellWorld = (h, x, z) => (S.kind === 'yard' ? yardCellAt(homeZone(S.home), x, z) : furnWorld(S.lot, h, x, z));
  function showPlates(f, color, h) {
    const d = defOf(f[0]), u = unit();
    plates.material.color.set(color);
    const cells = furnCells(f).slice(0, 24), p = placeOf(h, f);
    cells.forEach(([x, z], i) => {
      const [wx, wz] = cellWorld(h, x, z);
      if (d.wall) { // 벽에 세운 판
        const low = f[3] === 0, out = [[0, 1], [-1, 0], [0, -1], [1, 0]][f[3]];
        P.set(wx + out[0] * (FC / 2 - 0.13), low ? 0.36 : 1.45, wz + out[1] * (FC / 2 - 0.13));
        Q.setFromAxisAngle(UP, Math.atan2(-out[0], -out[1])).multiply(STAND);
        K.set(u * 0.92, 1, low ? 0.44 : 0.95);
      } else {
        P.set(wx, S.kind === 'yard' ? 0.1 : standOn(h, f) ? p.y + 0.025 : 0.155, wz);
        Q.identity();
        K.set(u * 0.92, 1, u * 0.92);
      }
      plates.setMatrixAt(i, M.compose(P, Q, K));
    });
    plates.count = cells.length;
    plates.instanceMatrix.needsUpdate = true;
    plates.visible = true;
  }
  function marks() {
    plates.visible = false;
    if (S.ghost) showPlates(S.ghost.list[0], S.ghost.err ? 0xff5a44 : 0x6fdc6a, S.ghost.h);
    else if (S.sel) showPlates(S.sel, 0xffd24a, withList(list()));
    else if (S.hover && find(S.hover)) showPlates(S.hover, 0xffffff, withList(list()));
    if (grid) grid.visible = true;
  }
  function makeGrid() {
    if (grid) { group.remove(grid); grid.geometry.dispose(); grid.material.dispose(); }
    const pts = [];
    if (S.kind === 'room') {
      const [ox, oz] = floorOrigin(S.lot, S.fl), [W, D] = roomSize(view());
      for (let i = 0; i <= W; i++) pts.push(ox + (i - W / 2) * FC, 0.113, oz - (D / 2) * FC, ox + (i - W / 2) * FC, 0.113, oz + (D / 2) * FC);
      for (let i = 0; i <= D; i++) pts.push(ox - (W / 2) * FC, 0.113, oz + (i - D / 2) * FC, ox + (W / 2) * FC, 0.113, oz + (i - D / 2) * FC);
    } else {
      const q = homeZone(S.home), [W, D] = yardSize(q);
      const on = (x, z) => x >= 0 && z >= 0 && x < W && z < D && !yardBlocked(S.home, q, { flat: true }, x, z);
      for (let x = 0; x <= W; x++) for (let z = 0; z <= D; z++) {
        const [wx, wz] = yardCellAt(q, x, z), a = wx - 0.5, b = wz - 0.5;
        if (on(x, z) || on(x - 1, z)) pts.push(a, 0.05, b, a, 0.05, b + 1);
        if (on(x, z) || on(x, z - 1)) pts.push(a, 0.05, b, a + 1, 0.05, b);
      }
    }
    grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: S.kind === 'yard' ? 0xffffff : 0x3a2a1c, transparent: true, opacity: S.kind === 'yard' ? 0.5 : 0.17, depthWrite: false, fog: false }));
    grid.frustumCulled = false;
    grid.raycast = () => {};
    group.add(grid);
  }

  // ── 포인터가 가리키는 자리 ──
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), HIT = new THREE.Vector3(), PL = new THREE.Plane();
  const aimRay = (e) => { camera.updateMatrixWorld(); ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(ndc, camera); };
  const onPlane = (nx, ny, nz, px, py, pz) => { PL.setFromNormalAndCoplanarPoint(HIT.set(nx, ny, nz), P.set(px, py, pz)); return ray.ray.intersectPlane(PL, new THREE.Vector3()); };
  const baseY = () => (S.kind === 'yard' ? 0 : 0.1);
  // 세상 자리 → 칸 (소수)
  const toCell = (p) => {
    if (S.kind === 'yard') { const q = homeZone(S.home); return [p.x - (q.x - q.w / 2), p.z - (q.z - q.d / 2)]; }
    const [ox, oz] = floorOrigin(S.lot, S.fl), [W, D] = roomSize(view());
    return [(p.x - ox) / FC + W / 2, D / 2 - (p.z - oz) / FC];
  };
  const dims = () => (S.kind === 'yard' ? yardSize(homeZone(S.home)) : roomSize(view()));
  const floorCell = (h = 0) => { const p = onPlane(0, 1, 0, 0, baseY() + h, 0); return p && toCell(p); };
  function pickPiece(e) { // 포인터 밑의 가구
    const all = [...pieces.values()].filter((m) => m.visible), r = e.pointerType === 'mouse' ? 6 : 14;
    const at = (x, y) => { aimRay({ clientX: e.clientX + x, clientY: e.clientY + y }); return ray.intersectObjects(all, false)[0]?.object.userData.f ?? null; };
    const f = at(0, 0);
    if (f) return f;
    const c = floorCell()?.map(Math.floor); // 다리 사이처럼 뚫린 곳: 그 칸에 놓인 것
    const on = c && all.map((m) => m.userData.f).find((g) => !defOf(g[0]).wall && furnCells(g).some(([x, z]) => x === c[0] && z === c[1]));
    return on ?? [[-r, 0], [r, 0], [0, -r], [0, r]].reduce((g, [x, y]) => g ?? at(x, y), null); // 얇은 것: 살짝 빗나가도 집힌다
  }
  // 벽 가구: 가리킨 벽 (보이는 벽 면, 아니면 바닥에서 가장 가까운 벽) → [칸 x, z, 방향]
  function aimWall(id) {
    const [ox, oz] = floorOrigin(S.lot, S.fl), [W, D] = roomSize(view()), hw = (W / 2) * FC, hd = (D / 2) * FC, w = defOf(id).size[0];
    let best = null;
    for (const [rot, nx, nz] of [[2, 0, 1], [1, 1, 0], [3, -1, 0]]) {
      if (ray.ray.direction.x * nx + ray.ray.direction.z * nz >= 0) continue; // 뒷면
      const p = onPlane(nx, 0, nz, ox - nx * hw, 0, oz - nz * hd);
      if (!p || p.y < 0.1 || p.y > 2.6 || Math.abs(p.x - ox) > hw + 0.01 || Math.abs(p.z - oz) > hd + 0.01) continue;
      const far = p.distanceTo(ray.ray.origin);
      if (!best || far < best.far) best = { far, rot, at: toCell(p) };
    }
    if (!best) {
      const c = floorCell() ?? [W / 2, D];
      const gap = [[c[1], 0], [c[0], 1], [D - c[1], 2], [W - c[0], 3]].sort((a, b) => a[0] - b[0])[0];
      best = { rot: gap[1], at: c };
    }
    const along = (v, n) => clamp(Math.round(v - w / 2), 0, n - w);
    return best.rot % 2 ? [best.rot === 1 ? 0 : W - 1, along(best.at[1], D), best.rot] : [along(best.at[0], W), best.rot ? D - 1 : 0, best.rot];
  }
  // 놓을 자리: off = 잡은 곳과 가구 가운데의 거리 (칸) · auto: 벽 가까이면 등을 벽으로 돌린다 (새로 놓을 때)
  function aimCell(id, rot, off = [0, 0], auto = false) {
    const d = defOf(id), [W, D] = dims();
    if (d.wall) return aimWall(id);
    if (d.top && S.kind === 'room') { // 소품: 가리킨 탁자 윗면이 먼저
      const h = withList(list().filter((f) => !same(f, S.ghost?.from))), tops = [...new Set(h.furn.map((f) => defOf(f[0]).table).filter(Boolean))].sort((a, b) => b - a);
      for (const y of tops) {
        const c = floorCell(y)?.map(Math.floor), on = c && standOn(h, [id, c[0], c[1], 0]);
        if (on && on.y === y) return [c[0], c[1], rot];
      }
    }
    const c = floorCell();
    if (!c) return null;
    if (auto && !d.rug && S.kind === 'room') {
      const near = [[W - c[0], 3], [c[0], 1], [D - c[1], 2]].sort((a, b) => a[0] - b[0])[0];
      if (near[0] < 1.6) rot = near[1];
    }
    const [w, l] = rot % 2 ? [d.size[1], d.size[0]] : d.size;
    return [clamp(Math.round(c[0] + off[0] - w / 2), 0, W - w), clamp(Math.round(c[1] + off[1] - l / 2), 0, D - l), rot];
  }

  // ── 미리 보기 (따라다니는 실물) ── S.ghost = { from: 옮기는 가구 | null, id, held, to, list: [가구 · 위의 소품], h, err }
  const ghostG = new THREE.Group();
  group.add(ghostG);
  const hideFrom = () => { const g = S.ghost; if (!g?.from) return; const gone = [g.from, ...(S.kind === 'room' ? ridersOf(view(), g.from) : [])]; for (const m of pieces.values()) if (gone.some((f) => same(f, m.userData.f))) m.visible = false; };
  function setGhost(from, id, held, to) {
    if (!to) return;
    const g = S.ghost;
    if (g && g.to.join() === to.join() && g.id === id && g.held === held) return;
    const f = from ? find(from) : null;
    if (from && !f) return;
    const items = f ? (S.kind === 'yard' ? [[f[0], ...to]] : carried(view(), f, to)) : [held != null ? [id, ...to, held] : [id, ...to]];
    const trial = withList(list().slice());
    const err = S.kind === 'yard' ? (f ? moveYard(trial, f, to) : putYard(trial, id, ...to)) : f ? moveFurn(trial, f, to) : putFurn(trial, id, ...to, held ?? null);
    const rest = f ? list().filter((x) => x !== f && !(S.kind === 'room' && ridersOf(view(), f).includes(x))) : list();
    const h = withList([...rest, ...items]);
    S.ghost = { from: f, id, held, to, list: items, h, err };
    ghostG.clear();
    for (const x of items) { const m = makePiece(h, x); put(m, placeOf(h, x), 0.05); ghostG.add(m); }
    hideFrom();
    marks();
    say(err);
  }
  function clearGhost() {
    if (!S.ghost) return;
    S.ghost = null;
    ghostG.clear();
    for (const m of pieces.values()) m.visible = true;
    say('');
    marks();
  }
  const say = (t) => { tip.textContent = t; tip.classList.toggle('hidden', !t); };

  // ── 서버와 맞추기 ──
  const spend = (h, bag, id) => { if (boxTake(h, id)) return true; const n = bag.get(id) ?? 0; if (!n) return false; if (n > 1) bag.set(id, n - 1); else bag.delete(id); return true; };
  // 메시지 하나를 내 화면의 집에 해 본다 → 까닭 ('' = 됨)
  function apply(h, bag, t, m) {
    const fl = (n) => floorHome(h, m[n]);
    const lack = (...ids) => ids.find((id) => id != null && !((h.box?.[id] ?? 0) + (bag.get(id) ?? 0)));
    const r = (() => {
      switch (t) {
        case 'homeFurn': { const no = lack(m[0], m[4]); return no ? { err: `${nameOf(no)} 남은 것이 없어요` } : { err: putFurn(fl(5), m[0], m[1], m[2], m[3], m[4]), use: [m[0], m[4]] }; }
        case 'homeFurnMove': return { err: moveFurn(fl(7), m.slice(0, 4), m.slice(4, 7)) };
        case 'homeFurnOff': return takeFurn(fl(4), m);
        case 'homeSkin': { if (lack(m[0])) return { err: `${nameOf(m[0])} 남은 것이 없어요` }; const q = putSkin(h, m[1], m[0]); return { ...q, use: q.err ? [] : [m[0]] }; }
        case 'homeSkinOff': return takeSkin(h, m[1], m[0]);
        case 'homeYard': return lack(m[0]) ? { err: `${nameOf(m[0])} 남은 것이 없어요` } : { err: putYard(h, m[0], m[1], m[2], m[3]), use: [m[0]] };
        case 'homeYardMove': return { err: moveYard(h, m.slice(0, 4), m.slice(4, 7)) };
        case 'homeYardOff': return takeYard(h, m);
        case 'homeDoor': h.door = m; return { err: '' };
        case 'homeBoxOut': { const n = boxTake(h, m[0], m[1]); if (n) bag.set(m[0], (bag.get(m[0]) ?? 0) + n); return { err: n ? '' : '보관함에 없어요' }; }
      }
      return { err: '' };
    })();
    if (r.err) return r.err;
    for (const id of r.use ?? []) if (id != null) spend(h, bag, id);
    for (const [id, n] of Object.entries(r.back ?? {})) if (houseItem(id)) boxPut(h, id, n); else bag.set(id, (bag.get(id) ?? 0) + n); // 진열했던 것은 가방으로
    return '';
  }
  // 여러 메시지를 한 묶음으로: 하나라도 안 되면 아무것도 안 바뀐다
  function commit(msgs, keep = true) {
    const h = structuredClone(S.home), bag = new Map(S.bag);
    for (const [t, m] of msgs) { const err = apply(h, bag, t, m); if (err) { toast(err); return false; } }
    if (keep) { undos.push(S.home); if (undos.length > 60) undos.shift(); }
    S.home = h;
    S.bag = bag;
    queue.push(...msgs);
    pump();
    redraw();
    return true;
  }
  function pump() {
    const now = performance.now();
    if (waiting && now - sentAt > ANSWER_MAX) { toast('서버의 답이 늦어 마지막으로 저장된 모습으로 되돌렸어요'); return reset(); }
    if (waiting || !queue.length || now - Math.max(sentAt, ackAt) < SEND_GAP) return; // 답을 받고 나서부터 센다: 보낸 때부터 세면 가는 길이 늦었을 때 서버에 붙어서 닿아 버려진다
    waiting = true;
    sentAt = now;
    send(...queue[0]);
  }
  function reset() { // 서버의 집으로
    queue = [];
    waiting = false;
    undos = [];
    if (!S.on) return;
    S.home = structuredClone(S.server);
    S.bag = new Map(getBag());
    clearGhost();
    redraw();
  }
  function redraw() {
    shell();
    refresh();
    top();
    cards();
    popup();
  }
  function undo() {
    const old = undos.pop();
    if (!old) return;
    // 지금과 그때를 견주어 다른 것만: 치울 것 먼저, 그다음 놓을 것
    const off = [], on = [];
    const diff = (a, b, offMsg, onMsg) => {
      const left = b.map(keyOf);
      for (const f of a) { const i = left.indexOf(keyOf(f)); if (i >= 0) left.splice(i, 1); else off.push(offMsg(f)); }
      const now = a.map(keyOf);
      for (const f of b) { const i = now.indexOf(keyOf(f)); if (i >= 0) now.splice(i, 1); else on.push(onMsg(f)); }
    };
    let fl = S.fl;
    for (const k of FLOORS) {
      const n = off.length + on.length;
      diff(floorHome(S.home, k).furn, floorHome(old, k).furn, (f) => ['homeFurnOff', [...f.slice(0, 4), k]], (f) => ['homeFurn', [...f.slice(0, 4), f[4] ?? null, k]]);
      const a = skinOf(S.home, k), b = skinOf(old, k);
      for (const w of ['wall', 'floor']) if (a[w] !== b[w]) on.push(b[w] ? ['homeSkin', [b[w], k]] : ['homeSkinOff', [w, k]]);
      if (S.kind === 'room' && off.length + on.length > n) fl = k;
    }
    diff(S.home.yard ?? [], old.yard ?? [], (f) => ['homeYardOff', f.slice(0, 4)], (f) => ['homeYard', f.slice(0, 4)]);
    stopPick();
    S.sel = null;
    if (fl !== S.fl) setFloor(fl);
    if (off.length + on.length) commit([...off, ...on], false);
    top();
  }

  // ── 놓기 · 옮기기 · 돌리기 · 치우기 ──
  const pops = []; // 놓은 가구가 통 하고 자리 잡는 움직임
  const bounce = (f) => { for (const m of pieces.values()) if (same(m.userData.f, f)) pops.push({ m, t: 0 }); };
  const msgPut = (id, to, held) => (S.kind === 'yard' ? ['homeYard', [id, ...to]] : ['homeFurn', [id, ...to, held ?? null, S.fl]]);
  const msgMove = (f, to) => (S.kind === 'yard' ? ['homeYardMove', [...f.slice(0, 4), ...to]] : ['homeFurnMove', [...f.slice(0, 4), ...to, S.fl]]);
  const msgOff = (f) => (S.kind === 'yard' ? ['homeYardOff', f.slice(0, 4)] : ['homeFurnOff', [...f.slice(0, 4), S.fl]]);
  function startPick(id) {
    const d = defOf(id);
    let held = null;
    if (d.holds) {
      held = heldList(d)[0] ?? null;
      if (held == null) { toast(`${d.name}에 넣을 것이 없어요. ${{ fossil: '땅을 파서 화석을 찾아', bug: '곤충을 잡아', fish: '물고기를 낚아' }[d.holds]} 와요`); return; }
    }
    clearGhost();
    S.sel = null;
    S.pick = { id, held, rot: S.kind === 'yard' ? 0 : 2, auto: true };
    cards();
    popup();
    marks();
  }
  const heldList = (d) => Object.keys(HOLDS[d.holds]).filter((k) => have(k) > 0);
  function stopPick() { S.pick = null; clearGhost(); cards(); }
  let last = null; // 마지막 포인터
  function aimPick(e) {
    last = { clientX: e.clientX, clientY: e.clientY };
    aimRay(e);
    const p = S.pick;
    setGhost(null, p.id, p.held, aimCell(p.id, p.rot, [0, 0], p.auto));
  }
  const shake = () => { tip.classList.remove('no'); void tip.offsetWidth; tip.classList.add('no'); };
  function placePick(once = false) {
    const g = S.ghost, p = S.pick;
    if (!g || !p) return;
    if (g.err) { shake(); return; } // 까닭은 가구 위 빨간 쪽지에 떠 있다
    const f = g.list[0];
    clearGhost();
    if (!commit([msgPut(p.id, g.to, p.held)])) return stopPick();
    bounce(f);
    if (!once && have(p.id) && (!p.held || have(p.held) || (p.held = heldList(defOf(p.id))[0]))) { cards(); return; }
    stopPick();
    select(f);
  }
  function select(f) { S.sel = f ? find(f) ?? null : null; S.hover = null; marks(); popup(); hints(); }
  function turn() {
    if (S.ghost || S.pick) { // 들고 있는 것 (새 가구 · 끄는 가구)
      const g = S.ghost;
      if (g?.from) { drag.rot = (drag.rot + 1) % 4; drag.off = [0, 0]; if (last) moveDrag(last); return; }
      if (defOf(S.pick.id).wall) { toast('벽에 거는 것은 가까운 벽에 저절로 붙어요'); return; }
      S.pick.rot = ((g?.to[2] ?? S.pick.rot) + 1) % 4;
      S.pick.auto = false;
      if (last && g) aimPick(last);
      return;
    }
    const f = S.sel;
    if (!f) return;
    const d = defOf(f[0]);
    if (d.wall) { toast('벽에 거는 것은 돌릴 수 없어요. 다른 벽으로 끌어 옮겨 봐요'); return; }
    // 가운데를 그대로 두고 돌린다. 걸리면 한 칸 옆이나 그다음 방향으로
    const size = (r) => (r % 2 ? [d.size[1], d.size[0]] : d.size);
    const [w0, l0] = size(f[3]);
    for (let n = 1; n < 4; n++) {
      const r = (f[3] + n) % 4, [w, l] = size(r), x = f[1] + Math.floor((w0 - w) / 2), z = f[2] + Math.floor((l0 - l) / 2);
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (tryMove(f, [x + a, z + b, r])) return;
    }
    toast('돌릴 자리가 좁아요. 조금 옮긴 뒤에 돌려 봐요');
  }
  function tryMove(f, to) {
    const trial = withList(list().slice());
    if ((S.kind === 'yard' ? moveYard(trial, f, to) : moveFurn(trial, f, to)) !== '') return false;
    if (!commit([msgMove(f, to)])) return false;
    const g = [f[0], ...to];
    select(g);
    bounce(g);
    return true;
  }
  function nudge(sx, sy) { // 방향키: 보이는 쪽으로 한 칸 (막히면 그 너머까지)
    const f = S.sel;
    if (!f) return;
    const a = Math.round(cam.yaw / (Math.PI / 2)) * (Math.PI / 2), c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    const wx = sx * c - sy * s, wz = -sx * s - sy * c, dz = S.kind === 'yard' ? wz : -wz;
    for (let n = 1; n <= 6; n++) if (tryMove(f, [f[1] + wx * n, f[2] + dz * n, f[3]])) return;
  }
  function store(f) {
    if (!f) return;
    const id = f[0];
    S.sel = null;
    if (commit([msgOff(f)])) { S.tab = tabOf(defOf(id)); cards(); flash(id); }
    popup();
  }
  const flash = (id) => { const b = row.querySelector(`[data-id="${id}"]`); if (b) { b.scrollIntoView({ block: 'nearest', inline: 'center' }); b.classList.add('new'); } };

  // ── 화면 위·아래 ──
  function top() {
    const n = list().length, max = S.kind === 'yard' ? YARD_MAX : FURN_MAX;
    $('.deco-name').innerHTML = `<b>${S.kind === 'yard' ? '마당 꾸미기' : '집 꾸미기'}</b> <small>${S.kind === 'yard' ? '꾸밈' : `${STAGE_NAMES[S.home.lv]} · 가구`} ${n}/${max}</small>`;
    const fls = S.kind === 'room' ? FLOORS.filter((k) => hasFloor(S.home, k)) : [];
    $('.deco-floors').innerHTML = fls.length > 1 ? fls.map((k) => `<button type="button" data-fl="${k}" class="${k === S.fl ? 'on' : ''}">${FLOOR_NAMES[k]}</button>`).join('') : '';
    $('[data-a=undo]').disabled = !undos.length;
    const sign = $('[data-a=sign]'), dd = DOOR_SIGN[S.home.door];
    sign.classList.toggle('hidden', S.kind !== 'room');
    sign.innerHTML = `${ei(dd.icon)}<span>문: ${dd.name}</span>`;
  }
  const stock = () => {
    const ids = new Set([...Object.keys(S.home.box ?? {}), ...S.bag.keys()]), out = [];
    for (const id of ids) { const it = HOUSE_ITEMS[id]; if (it?.furn && !!it.def.yard === (S.kind === 'yard') && have(id) > 0) out.push({ id, it, n: have(id), tab: tabOf(it.def) }); }
    return out.sort((a, b) => ORDER.get(a.it.def.id) - ORDER.get(b.it.def.id) || a.id.localeCompare(b.id));
  };
  // 보관함 → 가방 단추: 고른 가구 · 넣을 수집품 하나씩, 벽지·바닥재는 한꺼번에
  function outs() {
    const box = S.home.box ?? {}, p = S.pick;
    if (p) return [...(box[p.id] ? [[p.id, '가방으로 꺼내기']] : []), ...(p.held && box[p.held] ? [[p.held, `${itemName(p.held)} 꺼내기`]] : [])];
    const skins = S.tab === 'skin' ? Object.keys(box).filter((id) => houseItem(id)?.def.skin) : [];
    return skins.length ? [[skins.join(), '보관함 것 가방으로 꺼내기']] : [];
  }
  function takeOut(ids) {
    const all = S.tab === 'skin' && !S.pick, msgs = ids.map((id) => ['homeBoxOut', [id, all ? S.home.box[id] : 1]]).filter(([, [id, n]]) => getRoom(id) >= n);
    if (!msgs.length) { toast('가방에 자리가 없어요. 가방을 비우고 꺼내요'); return; }
    if (!commit(msgs, false)) return;
    undos = [];
    top();
    toast(msgs.length > 1 || all ? '보관함에 있던 벽지·바닥재를 가방에 넣었어요' : `${nameOf(ids[0])} 하나를 가방에 넣었어요`);
    if (S.pick && !have(S.pick.id)) stopPick();
  }
  function cards() {
    const all = stock();
    $('.deco-tabs').innerHTML = TABS[S.kind].map(([k, ico, name]) => { const n = all.filter((a) => a.tab === k).reduce((s, a) => s + a.n, 0); return `<button type="button" data-tab="${k}" class="${k === S.tab ? 'on' : ''}">${ICO[ico]}<span>${name}</span>${n ? `<b>${n}</b>` : ''}</button>`; }).join('')
      + outs().map(([ids, name]) => `<button type="button" class="deco-out" data-out="${ids}" title="팔거나 친구에게 줄 때">${ICO.box}<span>${esc(name)}</span></button>`).join('');
    let h = '';
    if (S.tab === 'skin') {
      const s = skinOf(S.home, S.fl);
      for (const k of ['wall', 'floor']) if (s[k]) h += `<button type="button" class="deco-card now" data-off="${k}" title="눌러서 떼기">${itIcon(houseItem(s[k]))}<span>${esc(houseItem(s[k]).name)}</span><em>떼기</em></button>`;
    }
    const mine = all.filter((a) => a.tab === S.tab);
    for (const { id, it, n } of mine) h += `<button type="button" class="deco-card ${S.pick?.id === id ? 'on' : ''}" data-id="${id}" style="${it.tree ? `--wood:${treeColor(it.tree)}` : ''}">${itIcon(it)}<span>${esc(it.name)}</span><b>${n}</b></button>`;
    if (S.tab === 'skin' && !S.home.lv) h = '<p>텐트에는 벽지와 바닥재를 바를 수 없어요. 일반 집으로 넓히면 발라요.</p>';
    else if (!mine.length) h += `<p>가진 ${EMPTY[S.tab]}${/[가-힣]/.test(EMPTY[S.tab].at(-1)) && (EMPTY[S.tab].charCodeAt(EMPTY[S.tab].length - 1) - 0xac00) % 28 ? '이' : '가'} 없어요. 가구 공방 작업대에서 만들어 와요.</p>`;
    const left = row.scrollLeft;
    row.innerHTML = h;
    row.scrollLeft = left;
    const d = S.pick && defOf(S.pick.id), helds = d?.holds ? heldList(d) : [];
    heldRow.classList.toggle('hidden', !helds.length);
    heldRow.innerHTML = helds.length ? `<small>넣을 것</small>${helds.map((k) => `<button type="button" data-held="${k}" class="${S.pick.held === k ? 'on' : ''}">${itemSvg(k) ?? ''}<span>${esc(itemName(k))}</span></button>`).join('')}` : '';
    hints();
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  function hints() {
    help.textContent = S.pick ? (touch ? '방을 누르면 그 자리에 놓여요. 누른 채 움직이면 자리를 고를 수 있어요.' : defOf(S.pick.id).wall ? '벽을 가리키고 눌러요 · Esc 그만' : '놓을 자리를 눌러요 · R 돌리기 · Esc 그만')
      : S.sel ? (touch ? '끌어서 옮겨요. 아래 서랍에 놓으면 보관함으로 들어가요.' : '끌어서 옮기기 · 방향키 한 칸씩 · R 돌리기 · Delete 보관함에 넣기 · Ctrl+Z 되돌리기')
        : S.tab === 'skin' ? '카드를 누르면 지금 보는 방에 바로 발라요. 바꾼 것은 보관함에 들어가요.'
          : touch ? `카드를 누르거나 ${S.kind === 'yard' ? '마당으' : '방으'}로 끌어다 놓아요. 놓인 것은 끌어서 옮겨요.` : `카드를 누르거나 ${S.kind === 'yard' ? '마당으' : '방으'}로 끌어다 놓아요 · 놓인 것은 끌어서 옮기기 · 빈 곳을 끌면 둘러보기 · 휠로 확대`;
  }
  function popup() {
    const f = S.sel;
    pop.classList.toggle('hidden', !f || !!S.ghost);
    if (!f) return;
    const d = defOf(f[0]);
    pop.innerHTML = `<p>${esc(nameOf(f[0]))}${f[4] != null ? ` <small>${esc(itemName(f[4]))}</small>` : ''}</p>${d.wall ? '' : `<button type="button" data-p="turn">${ICO.turn}<span>돌리기</span></button>`}<button type="button" data-p="store">${ICO.box}<span>넣기</span></button>${d.holds ? `<button type="button" data-p="swap">${ICO.trade}<span>바꿔 넣기</span></button>` : ''}`;
  }

  // ── 카메라 ──
  const cam = { yaw: 0, pitch: 1, zoom: 1, x: 0, z: 0 }, goal = { ...cam };
  let blend = 0, shift = 0; // 게임 시점 ↔ 꾸미기 시점 · 서랍만큼 그림을 올리기 (px)
  const center = () => { if (S.kind === 'yard') { const q = homeZone(S.home); return [q.x, q.z]; } return floorOrigin(S.lot, S.fl); };
  const half = () => { if (S.kind === 'yard') { const q = homeZone(S.home); return [q.w / 2, q.d / 2]; } return roomSize(view()).map((n) => (n * FC) / 2); };
  function home() { const [x, z] = center(); Object.assign(goal, { yaw: 0, pitch: S.kind === 'yard' ? 0.95 : 1, zoom: 1, x, z }); Object.assign(cam, goal); }
  const keepIn = () => {
    const [x, z] = center(), [w, d] = half();
    goal.x = clamp(goal.x, x - w, x + w);
    goal.z = clamp(goal.z, z - d, z + d);
    goal.pitch = clamp(goal.pitch, 0.55, 1.5);
    goal.zoom = clamp(goal.zoom, 0.3, 1.15);
    if (S.kind === 'room') goal.yaw = clamp(goal.yaw, -ROOM_YAW, ROOM_YAW);
  };
  // 방 네 귀퉁이와 뒤 벽 위가 빈 화면(위 줄과 서랍 사이)에 다 들어오는 거리
  let free = { top: 60, bottom: innerHeight - 190 };
  const V = new THREE.Vector3();
  function fitDist() {
    const [w, d] = half(), tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), fh = Math.max(0.25, (free.bottom - free.top) / innerHeight), aspect = innerWidth / innerHeight;
    const pts = [[-w, 0, d], [w, 0, d], [-w, S.kind === 'room' ? 2.3 : 0.5, -d], [w, S.kind === 'room' ? 2.3 : 0.5, -d]];
    const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    let need = 4;
    for (const [x, y, z] of pts) {
      const right = x * cy - z * sy, fwd = x * sy + z * cy; // 카메라 쪽으로 fwd
      const up = y * cp - fwd * sp, near = fwd * cp + y * sp;
      need = Math.max(need, near + Math.abs(right) / (tanV * aspect * 0.95), near + Math.abs(up) / (tanV * fh * 0.97));
    }
    return need;
  }
  const camPos = new THREE.Vector3(), camQ = new THREE.Quaternion(), look = new THREE.Matrix4(), tgt = new THREE.Vector3();
  // 매 장면: 게임 카메라 자리가 정해진 뒤에 부른다
  function moveCamera(dt) {
    blend = clamp(blend + (S.on ? dt : -dt) / 0.45, 0, 1);
    if (!S.on && blend <= 0) { if (shift) { shift = 0; camera.clearViewOffset(); } return; }
    if (S.on) {
      const k = 1 - Math.exp(-dt * 12);
      for (const a of ['yaw', 'pitch', 'x', 'z']) cam[a] += (goal[a] - cam[a]) * k;
      cam.zoom *= (goal.zoom / cam.zoom) ** k;
      const t = $('.deco-top').getBoundingClientRect().bottom + 6, b = drawer.getBoundingClientRect().top - 6 + (heldRow.offsetHeight ? heldRow.offsetHeight + 7 : 0); // '넣을 것' 줄이 뜨고 져도 방은 가만히 있게
      free = { top: t, bottom: Math.max(t + 80, b) };
      const dist = fitDist() * cam.zoom;
      tgt.set(cam.x, S.kind === 'room' ? 0.3 : 0, cam.z);
      camPos.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)).multiplyScalar(dist).add(tgt);
      camQ.setFromRotationMatrix(look.lookAt(camPos, tgt, UP));
    }
    const e = blend * blend * (3 - 2 * blend);
    camera.position.lerp(camPos, e);
    camera.quaternion.slerp(camQ, e);
    shift = (innerHeight / 2 - (free.top + free.bottom) / 2) * e;
    camera.setViewOffset(innerWidth, innerHeight, 0, shift, innerWidth, innerHeight);
  }
  function zoomBy(k, e) { // 가리킨 자리 쪽으로 다가간다
    const was = goal.zoom;
    goal.zoom *= k;
    keepIn();
    if (!e || goal.zoom >= was) { const [x, z] = center(), t = clamp((goal.zoom - 0.6) / 0.4, 0, 1); if (goal.zoom > was) { goal.x += (x - goal.x) * t; goal.z += (z - goal.z) * t; } return; }
    aimRay(e);
    const p = onPlane(0, 1, 0, 0, baseY(), 0);
    if (p) { const r = 1 - goal.zoom / was; goal.x += (p.x - goal.x) * r; goal.z += (p.z - goal.z) * r; keepIn(); }
  }
  const pan = (dx, dy) => { const s = (fitDist() * cam.zoom * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / innerHeight, c = Math.cos(cam.yaw), n = Math.sin(cam.yaw); const a = -dx * s, b = (-dy * s) / Math.sin(cam.pitch); goal.x += a * c + b * n; goal.z += -a * n + b * c; keepIn(); };

  // ── 포인터 ──
  const fingers = new Map();
  let act = null; // { kind: 'orbit' | 'pan' | 'item' | 'drag' | 'place' | 'pinch', x, y, moved }
  const drag = { f: null, off: [0, 0], rot: 0 };
  function moveDrag(e) {
    last = { clientX: e.clientX, clientY: e.clientY };
    aimRay(e);
    drawer.classList.toggle('into', e.clientY > drawer.getBoundingClientRect().top);
    setGhost(drag.f, drag.f[0], drag.f[4] ?? null, aimCell(drag.f[0], drag.rot, drag.off));
  }
  function startDrag(e) {
    const f = act.f, d = defOf(f[0]);
    Object.assign(drag, { f, rot: f[3], off: [0, 0] });
    if (!d.wall && !(d.top && S.kind === 'room')) { // 잡은 자리를 그대로 쥐고 끈다
      aimRay({ clientX: act.x, clientY: act.y });
      const c = floorCell(), [w, l] = f[3] % 2 ? [d.size[1], d.size[0]] : d.size;
      if (c) drag.off = [f[1] + w / 2 - c[0], f[2] + l / 2 - c[1]];
    }
    S.sel = null;
    popup();
    act.kind = 'drag';
    moveDrag(e);
  }
  function endDrag(ok) {
    const g = S.ghost, f = drag.f, into = drawer.classList.contains('into');
    drawer.classList.remove('into');
    clearGhost();
    if (!ok || !f) { marks(); return; }
    if (into) { store(find(f)); return; }
    if (!g || g.to.join() === f.slice(1, 4).join()) { select(f); return; }
    if (g.err) { toast(g.err); select(f); return; }
    if (commit([msgMove(f, g.to)])) { const n = [f[0], ...g.to]; select(n); bounce(n); }
  }
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
    if (fingers.size === 2) { // 두 손가락: 벌려서 확대 · 함께 끌어 옮기기
      if (act?.kind === 'drag') endDrag(false);
      if (act?.kind === 'place') clearGhost();
      const [a, b] = [...fingers.values()];
      act = { kind: 'pinch', d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
      return;
    }
    if (fingers.size > 2) return;
    act = { kind: 'orbit', x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, moved: false };
    if (e.button === 2 || e.button === 1) { act.kind = 'pan'; return; }
    if (S.pick) { act.kind = 'place'; aimPick(e); return; }
    const f = pickPiece(e);
    if (f) { act.kind = 'item'; act.f = f; }
  });
  pad.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e);
    if (!act) { // 누르지 않고 움직이는 마우스
      if (e.pointerType !== 'mouse') return;
      if (S.pick) { aimPick(e); return; }
      const f = pickPiece(e);
      if (!same(f, S.hover)) { S.hover = f; marks(); }
      pad.style.cursor = f ? 'grab' : '';
      return;
    }
    if (act.kind === 'pinch') {
      if (fingers.size < 2) return;
      const [a, b] = [...fingers.values()], d = Math.max(20, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2;
      zoomBy(act.d / d, { clientX: x, clientY: y });
      pan(x - act.x, y - act.y);
      Object.assign(act, { d, x, y });
      return;
    }
    if (!act.moved && Math.hypot(e.clientX - act.x, e.clientY - act.y) > (e.pointerType === 'mouse' ? 5 : 10)) act.moved = true;
    if (act.kind === 'place') aimPick(e);
    else if (act.kind === 'item') { if (act.moved) startDrag(e); } else if (act.kind === 'drag') moveDrag(e);
    else if (act.moved) {
      const dx = e.clientX - act.px, dy = e.clientY - act.py;
      if (act.kind === 'pan') pan(dx, dy);
      else { goal.yaw -= dx * 0.006; goal.pitch += dy * 0.004; keepIn(); }
    }
    act.px = e.clientX;
    act.py = e.clientY;
  });
  const up = (e, ok) => {
    fingers.delete(e.pointerId);
    const a = act;
    if (!a) return;
    if (a.kind === 'pinch') { if (!fingers.size) act = null; return; }
    act = null;
    if (a.kind === 'drag') endDrag(ok);
    else if (a.kind === 'place') { if (ok) { placePick(); if (e.pointerType !== 'mouse') clearGhost(); } else clearGhost(); }
    else if (a.kind === 'item' && ok) select(same(S.sel, a.f) ? null : a.f);
    else if (a.kind === 'pan' && !a.moved && S.pick) stopPick(); // 오른쪽 누르기: 그만 놓기
    else if (!a.moved && ok) select(null);
  };
  pad.addEventListener('pointerup', (e) => up(e, true));
  pad.addEventListener('pointercancel', (e) => up(e, false));
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  pad.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.0012), e); }, { passive: false });
  row.addEventListener('wheel', (e) => { if (!e.deltaX) { e.preventDefault(); row.scrollLeft += e.deltaY; } }, { passive: false });

  // 카드를 방으로 끌어다 놓기
  let card = null;
  row.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-id]'); card = b && S.tab !== 'skin' ? { id: b.dataset.id, x: e.clientX, y: e.clientY, pid: e.pointerId, out: false } : null; });
  addEventListener('pointermove', (e) => {
    if (!card || e.pointerId !== card.pid || !S.on) return;
    if (!card.out) {
      const dx = Math.abs(e.clientX - card.x), dy = card.y - e.clientY;
      if (dy < 14 || dy < dx) return;
      startPick(card.id);
      if (!S.pick) { card = null; return; }
      card.out = true;
    }
    if (e.clientY < drawer.getBoundingClientRect().top) aimPick(e); else clearGhost();
  });
  const dropCard = (e, ok) => {
    if (!card || e.pointerId !== card.pid) return;
    const out = card.out;
    card = null;
    if (!out) return;
    noClick = performance.now();
    if (ok && S.ghost) placePick(true);
    if (S.pick) stopPick();
  };
  let noClick = 0; // 끌어다 놓은 바로 뒤의 누르기는 무시
  addEventListener('pointerup', (e) => dropCard(e, true));
  addEventListener('pointercancel', (e) => dropCard(e, false));

  drawer.addEventListener('click', (e) => {
    if (performance.now() - noClick < 250) return;
    const b = e.target.closest('button');
    if (!b) return;
    const q = b.dataset;
    if (q.tab) { S.tab = q.tab; stopPick(); row.scrollLeft = 0; } else if (q.out) takeOut(q.out.split(',')); else if (q.held) { S.pick.held = q.held; clearGhost(); cards(); } else if (q.off) commit([['homeSkinOff', [q.off, S.fl]]]);
    else if (q.id) {
      if (S.tab === 'skin') { if (skinOf(S.home, S.fl)[defOf(q.id).skin] === q.id) toast('지금 발라 둔 거예요'); else commit([['homeSkin', [q.id, S.fl]]]); } else if (S.pick?.id === q.id) stopPick(); else startPick(q.id);
    }
  });
  pop.addEventListener('click', (e) => {
    const k = e.target.closest('button')?.dataset.p, f = S.sel;
    if (!f) return;
    if (k === 'turn') turn();
    else if (k === 'store') store(f);
    else if (k === 'swap') { // 수집품 바꿔 넣기: 가진 것 중 다음 것으로
      const ids = Object.keys(HOLDS[defOf(f[0]).holds]), at = ids.indexOf(f[4]), next = [...ids.slice(at + 1), ...ids.slice(0, at)].find((i) => have(i) > 0);
      if (!next) { toast('바꿔 넣을 다른 것이 없어요'); return; }
      const to = f.slice(1, 4);
      if (commit([msgOff(f), msgPut(f[0], to, next)])) select([f[0], ...to]);
    }
  });
  $('.deco-top').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.fl) { stopPick(); select(null); setFloor(Number(b.dataset.fl)); } else if (b.dataset.a === 'undo') undo();
    else if (b.dataset.a === 'done') close();
    else if (b.dataset.a === 'sign') commit([['homeDoor', (S.home.door + 1) % DOOR_SIGN.length]], false);
  });
  // 글쇠: 꾸미는 동안 게임으로 가지 않게 먼저 받는다 (컨트롤 조합 가운데 안 쓰는 것과 F 키는 브라우저 그대로)
  addEventListener('keydown', (e) => {
    if (!S.on || document.querySelector('.ask-back')) return;
    e.stopImmediatePropagation();
    if (/^F\d/.test(e.key)) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl) { if (e.code === 'KeyZ') { e.preventDefault(); undo(); } return; }
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.code];
    if (arrow) { e.preventDefault(); if (S.sel) nudge(...arrow); return; }
    if (e.code === 'KeyR') turn();
    else if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); if (S.sel) store(S.sel); }
    else if (e.code === 'Escape') { if (S.pick) stopPick(); else if (act?.kind === 'drag') { act = null; endDrag(false); } else if (S.sel) select(null); else close(); }
    else if (e.code === 'KeyX' && !e.repeat) { if (!S.pick && !act) close(); }
    else if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  }, true);

  // ── 켜고 끄기 ──
  function setFloor(fl) {
    S.fl = fl;
    S.sel = null;
    shell(true);
    makeGrid();
    refresh();
    home();
    top();
    cards();
    popup();
  }
  function open(kind, { lot, home: h, floor = 0 }) {
    if (S.on) return;
    if (queue.length || waiting) { toast('앞서 꾸민 것을 저장하고 있어요. 조금 뒤에 다시 눌러 봐요'); return; }
    Object.assign(S, { on: true, kind, lot, fl: hasFloor(h, floor) ? floor : 0, server: structuredClone(h), home: structuredClone(h), bag: new Map(getBag()), pick: null, sel: null, ghost: null, hover: null });
    for (const k of ['furn', ...FLOORS.slice(1).map((n) => `furn${n + 1}`), 'yard']) S.home[k] ??= [];
    undos = [];
    queue = [];
    waiting = false;
    if (kind === 'yard') { mat = yardMat ??= litToon(); setCurveStrength(0); }
    onOpen(kind); // 게임 화면 쪽: 병합된 방·집을 치우고 단추를 숨긴다
    const all = stock();
    S.tab = (TABS[kind].find(([k]) => all.some((a) => a.tab === k)) ?? TABS[kind][0])[0];
    el.classList.remove('hidden');
    document.body.classList.add('decorating');
    group.visible = true;
    setFloor(S.fl);
  }
  function close() {
    if (!S.on) return;
    stopPick();
    S.on = false;
    S.sel = null;
    drawer.classList.remove('into');
    fingers.clear();
    act = null;
    card = null;
    say('');
    dropFx();
    for (const m of pieces.values()) group.remove(m);
    pieces.clear();
    for (const g of shapes.values()) g.dispose();
    shapes.clear();
    group.visible = false;
    el.classList.add('hidden');
    document.body.classList.remove('decorating');
    setCurveStrength(S.kind === 'yard' ? CURVE_STRENGTH : 0);
    onClose(S.kind, S.home);
  }

  let bagAt = 0;
  const PV = new THREE.Vector3();
  return {
    open, close,
    get on() { return S.on; },
    get kind() { return S.on ? S.kind : null; },
    state: S, // 시험용
    undo,
    // 서버가 보낸 내 집
    synced(h) {
      if (waiting) { waiting = false; queue.shift(); ackAt = performance.now(); }
      if (!S.on) return;
      S.server = structuredClone(h);
      if (queue.length) return pump();
      const same = JSON.stringify({ ...S.home, spill: 0 }) === JSON.stringify({ ...S.server, spill: 0 });
      S.home = structuredClone(h);
      if (!same) redraw(); else refreshRefs();
    },
    failed() { if (waiting) { ackAt = performance.now(); reset(); } },
    update(dt) {
      if (queue.length || waiting) pump();
      moveCamera(dt);
      if (!S.on) return;
      const now = performance.now();
      if (!queue.length && !waiting && now - sentAt > 700 && now - bagAt > 400) { // 가방이 바뀌었으면 (서버의 가방 소식은 집 소식보다 조금 늦다)
        bagAt = now;
        const b = getBag();
        if (b.size !== S.bag.size || [...b].some(([k, n]) => S.bag.get(k) !== n)) { S.bag = new Map(b); cards(); }
      }
      for (let i = pops.length - 1; i >= 0; i--) { // 통 튀며 자리 잡기
        const p = pops[i];
        p.t += dt / 0.28;
        const k = p.t >= 1 ? 0 : Math.sin(p.t * Math.PI * 2) * (1 - p.t) * 0.12;
        p.m.scale.set(1 + k, 1 - k, 1 + k);
        if (p.t >= 1) pops.splice(i, 1);
      }
      const f = S.ghost?.list[0] ?? S.sel;
      if (f) { // 단추·알림 글을 가구 위에
        const h = S.ghost?.h ?? withList(list()), p = placeOf(h, f), d = defOf(f[0]);
        const tall = S.kind === 'room' && ridersOf(h, f).length ? d.table + 0.7 : TALL.has(d.id) ? 1.75 : d.wall ? 1.9 : d.top ? 0.6 : d.rug || d.flat ? 0.2 : 1; // 단추가 가구를 가리지 않게
        camera.updateMatrixWorld();
        PV.set(p.x, p.y + tall, p.z).project(camera);
        const x = ((PV.x + 1) / 2) * innerWidth, y = ((1 - PV.y) / 2) * innerHeight;
        for (const o of [pop, tip]) if (!o.classList.contains('hidden')) { const w = o.offsetWidth / 2 + 8, t = free.top + o.offsetHeight; o.style.transform = `translate(${Math.round(clamp(x, w, innerWidth - w))}px, ${Math.round(clamp(y, t, free.bottom))}px) translate(-50%, -100%)`; }
      }
    },
  };
  function refreshRefs() { // 모양은 같고 물건만 새것: 메시가 가리키는 가구를 새 목록의 것으로
    for (const m of pieces.values()) m.userData.f = find(m.userData.f) ?? m.userData.f;
    if (S.sel) S.sel = find(S.sel) ?? null;
    if (S.ghost?.from) S.ghost.from = find(S.ghost.from) ?? null;
    if (drag.f) drag.f = find(drag.f) ?? drag.f;
    top();
  }
}
