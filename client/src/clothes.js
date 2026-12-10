// 옷가게 안 (화면): 노란 벽 · 나무 바닥 · 오늘의 옷: 마네킹 5벌 + 벽에 건 5벌 · 커튼 친 피팅룸 · 옷 창 (마네킹 · 피팅룸 · 집 옷장)
// 자리·막힘은 shared/house.js CLOTHES_* · 옷 목록·진열은 shared/clothes.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLOTHES_ROOM, MANNEQUINS, WALL_SHOWS, FITTING } from '../../shared/house.js';
import { CLOTH_BY_ID, SLOTS, wearLook, wornId, wearingOrig, ORIG } from '../../shared/clothes.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { Character } from './character.js';
import { makeLabel } from './label.js';
import { fmtC } from './shop.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, r2 = r, seg = 12) => paint(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), color);
const WALL_H = 2.3;

function roomGeometry() {
  const { x: ox, z: oz, w: W, d: D } = CLOTHES_ROOM;
  const parts = [box(44, 0.1, 30, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥
  // 바닥: 결 따라 번갈아 칠한 나무 마루
  for (let k = 0; k < D / 0.5; k++) parts.push(box(W, 0.1, 0.48, ox, 0.05, oz - D / 2 + 0.25 + k * 0.5, k % 2 ? 0xd9b48a : 0xe6c49c));
  // 벽: 크림 노랑 + 아래 하늘색 띠 · 앞 벽은 낮게 (가운데 1.2m 문)
  const wall = (len, x, z, side, h) => {
    const g = [box(len, h, 0.16, 0, 0.1 + h / 2, 0, 0xfbe7b5), box(len + 0.02, Math.min(0.45, h), 0.18, 0, 0.1 + Math.min(0.45, h) / 2, 0, 0x9fd3e6)];
    for (const k of g) parts.push((side ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.16, ox, oz - D / 2, false, WALL_H);
  wall(D, ox - W / 2, oz, true, WALL_H);
  wall(D, ox + W / 2, oz, true, WALL_H);
  const side = (W - 1.2) / 2;
  wall(side, ox - W / 2 + side / 2, oz + D / 2, false, 0.5);
  wall(side, ox + W / 2 - side / 2, oz + D / 2, false, 0.5);
  parts.push(box(1.2, 0.04, 0.5, ox, 0.12, oz + D / 2 - 0.25, 0x6fa8c9)); // 문 앞 깔개
  // 마네킹 받침 (둥근 단)
  for (const [mx, mz] of MANNEQUINS) parts.push(cyl(0.34, 0.08, mx, 0.14, mz, 0xfff6ee, 0.36, 18));
  // 피팅룸: 왼쪽 칸막이 벽 + 위 커튼 봉 + 둥근 거울 (커튼은 createClothesView 가 늘 닫아 둔다)
  const { x0, x1, z0, z1 } = FITTING;
  parts.push(box(0.1, WALL_H, z1 - z0, x0, 0.1 + WALL_H / 2, (z0 + z1) / 2, 0xf6d38a));
  parts.push(paint(new THREE.CylinderGeometry(0.025, 0.025, x1 - x0, 8).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, 2.15, z1), 0xc08c52));
  parts.push(paint(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 24).rotateX(Math.PI / 2).translate((x0 + x1) / 2, 1.5, z0 + 0.12), 0xc08c52));
  parts.push(paint(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 24).rotateX(Math.PI / 2).translate((x0 + x1) / 2, 1.5, z0 + 0.14), 0xbfe6f2));
  // 벽 진열 자리: 나무 판 + 위쪽 고리 (옷은 createClothesView 가 그날 옷으로 건다)
  for (const [wx, wz, rot] of WALL_SHOWS) {
    const b = [box(0.72, 1.0, 0.04, 0, 1.2, -0.04, 0xc08c52), box(0.62, 0.9, 0.02, 0, 1.2, -0.015, 0xfff3dc), cyl(0.02, 0.08, 0, 1.6, 0.02, 0x8a8f98)];
    for (const g of b) parts.push(g.rotateY(rot).translate(wx, 0, wz));
  }
  // 앞 왼쪽 구석 화분
  parts.push(cyl(0.18, 0.34, ox - W / 2 + 0.4, 0.27, oz + D / 2 - 0.45, 0xc97a4f, 0.22), ball(0.3, ox - W / 2 + 0.4, 0.72, oz + D / 2 - 0.45, 0x6fb35a));
  // 뒤 벽 간판: 나무 판 + 옷걸이 모양
  parts.push(box(1.6, 0.5, 0.05, ox - 1.2, 1.95, oz - D / 2 + 0.1, 0xc08c52), box(1.45, 0.38, 0.03, ox - 1.2, 1.95, oz - D / 2 + 0.13, 0xfffaf2));
  parts.push(paint(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI * 1.5).translate(ox - 1.2, 2.06, oz - D / 2 + 0.15), 0x5a4a6a));
  parts.push(paint(new THREE.BoxGeometry(0.6, 0.02, 0.02).translate(ox - 1.2, 1.88, oz - D / 2 + 0.15), 0x5a4a6a));
  for (const s of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.34, 0.02, 0.02).rotateZ(s * 0.5).translate(ox - 1.2 + s * 0.15, 1.96, oz - D / 2 + 0.15), 0x5a4a6a));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// 벽에 거는 옷 모양 (터 기준: 벽에서 방 쪽이 +z, 바닥이 y 0). 옷 색 그대로 간단한 상자·원뿔로
const hex = (h) => new THREE.Color(h ?? '#ffffff').getHex();
function itemParts(c) {
  const L = c.look;
  const P = [];
  const shelf = () => P.push(box(0.56, 0.035, 0.26, 0, 0.92, 0.12, 0xc08c52), box(0.04, 0.12, 0.2, -0.25, 0.86, 0.1, 0xc08c52), box(0.04, 0.12, 0.2, 0.25, 0.86, 0.1, 0xc08c52));
  const hanger = () => P.push(box(0.4, 0.02, 0.02, 0, 1.5, 0.06, 0x8a8f98), paint(new THREE.TorusGeometry(0.03, 0.008, 5, 8, Math.PI * 1.4).translate(0, 1.55, 0.06), 0x8a8f98));
  if (c.slot === 'top') {
    const t = hex(L.top), a = hex(L.accent ?? L.top);
    const long = ['hoodie', 'track', 'layered'].includes(L.outfit);
    hanger();
    P.push(box(0.42, 0.46, 0.07, 0, 1.25, 0.06, t), box(0.43, 0.04, 0.075, 0, 1.04, 0.06, L.outfit === 'tee' ? t : a));
    for (const sx of [-1, 1]) {
      P.push(paint(new THREE.BoxGeometry(0.12, long ? 0.4 : 0.2, 0.07).translate(0, long ? -0.2 : -0.1, 0).rotateZ(sx * 0.35).translate(sx * 0.21, 1.46, 0.06), L.outfit === 'layered' ? a : t));
      if (L.outfit === 'layered') P.push(paint(new THREE.BoxGeometry(0.13, 0.15, 0.075).translate(0, -0.075, 0).rotateZ(sx * 0.35).translate(sx * 0.21, 1.46, 0.065), t));
    }
    if (L.collar) for (const sx of [-1, 1]) P.push(paint(new THREE.BoxGeometry(0.11, 0.06, 0.02).rotateZ(sx * 0.4).translate(sx * 0.06, 1.45, 0.1), hex(L.collar)));
    if (L.outfit === 'hoodie') P.push(ball(0.11, 0, 1.47, 0.03, t), box(0.012, 0.12, 0.01, -0.04, 1.37, 0.1, a), box(0.012, 0.12, 0.01, 0.04, 1.37, 0.1, a), box(0.2, 0.08, 0.01, 0, 1.17, 0.1, a));
    if (L.outfit === 'track') P.push(box(0.02, 0.46, 0.01, 0, 1.25, 0.1, a), box(0.43, 0.03, 0.01, 0, 1.4, 0.1, a));
    if (L.outfit === 'street') P.push(box(0.16, 0.1, 0.01, 0, 1.3, 0.1, a));
  } else if (c.slot === 'bottom') {
    const b = hex(L.bottomColor);
    hanger();
    if (L.bottom === 'skirt') P.push(cyl(0.2, 0.34, 0, 1.28, 0.06, b, 0.12, 14), box(0.25, 0.04, 0.05, 0, 1.46, 0.06, b));
    else {
      const len = L.bottom === 'pants' ? 0.6 : 0.24;
      P.push(box(0.34, 0.1, 0.07, 0, 1.43, 0.06, b));
      for (const sx of [-1, 1]) P.push(box(0.16, len, 0.07, sx * 0.09, 1.38 - len / 2, 0.06, b));
    }
  } else if (c.slot === 'shoes') {
    shelf();
    // 캐릭터 신발(villager.js buildShoe)과 같은 꼴을 크게: 고무창 + 둥근 갑피 + 모양마다 앞코·끈·목
    const st = L.shoeStyle ?? 'sneaker';
    const col = hex(L.shoes);
    const dk = new THREE.Color(L.shoes).multiplyScalar(0.55).getHex();
    const k = 2.2; // 캐릭터 발 크기의 몇 배
    const half = (rx, ry, rz) => new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx * k, ry * k, rz * k);
    for (const sx of [-1, 1]) {
      const x = sx * 0.11, y = 0.94, z = 0.12;
      const up = (st === 'maryjane' ? 0.026 : 0.032) * k; // 갑피 높이
      P.push(paint(new THREE.SphereGeometry(1, 18, 8).scale(0.043 * k, (st === 'sandals' ? 0.012 : 0.008) * k, 0.068 * k).translate(x, y + 0.012, z), st === 'sandals' ? 0xd9b48a : st === 'sneaker' ? 0xf7f3ea : dk));
      P.push(paint(half(0.041, up / k, 0.065).translate(x, y + 0.02, z), st === 'sandals' ? 0xffd9bd : col));
      const strap = (dz, c2) => { // 발등을 가로지르는 반원 끈
        const r = 0.041 * k * Math.sqrt(1 - (dz / (0.065 * k)) ** 2) + 0.004;
        P.push(paint(new THREE.TorusGeometry(r, 0.012, 6, 18, Math.PI).scale(1, (up * Math.sqrt(1 - (dz / (0.065 * k)) ** 2) + 0.006) / r, 1).translate(x, y + 0.02, z + dz), c2));
      };
      if (st === 'sneaker') {
        P.push(paint(half(0.033, 0.02, 0.026).translate(x, y + 0.02, z + 0.046 * k), 0xf7f3ea)); // 흰 앞코
        for (let i = 0; i < 3; i++) P.push(box(0.05, 0.01, 0.014, x, y + 0.02 + up * (0.93 - i * 0.05), z + (0.004 + i * 0.013) * k, 0xffffff)); // 끈
      } else if (st === 'boots' || st === 'rain') {
        const h = (st === 'rain' ? 0.13 : 0.06) * k;
        P.push(cyl(0.045 * k, h, x, y + 0.02 + h / 2, z - 0.018 * k, col, 0.043 * k, 16));
        P.push(cyl(0.039 * k, 0.012, x, y + 0.02 + h, z - 0.018 * k, dk, 0.039 * k, 16)); // 안쪽이 보이는 입구
        if (st === 'rain') P.push(paint(new THREE.TorusGeometry(0.045 * k, 0.008, 6, 20).rotateX(Math.PI / 2).translate(x, y + 0.02 + h, z - 0.018 * k), new THREE.Color(L.shoes).multiplyScalar(1.2).getHex()));
        else P.push(paint(new THREE.TorusGeometry(0.046 * k, 0.008, 6, 20).rotateX(Math.PI / 2).translate(x, y + 0.02 + h * 0.6, z - 0.018 * k), dk));
      } else if (st === 'maryjane') {
        P.push(paint(new THREE.CircleGeometry(0.03 * k, 16).scale(1, 1.3, 1).rotateX(-Math.PI / 2).translate(x, y + 0.021 + up * 0.75, z - 0.02 * k), dk)); // 신는 입구
        strap(0.012 * k, col);
        P.push(ball(0.012, x + sx * 0.04 * k, y + 0.02 + up * 0.6, z + 0.012 * k, 0xf2c94c));
      } else { // sandals
        strap(0.032 * k, col);
        strap(-0.006 * k, col);
      }
    }
  } else if (c.slot === 'hat') {
    const h = hex(L.hatColor);
    P.push(cyl(0.02, 0.12, 0, 1.3, 0.05, 0xc08c52).rotateX(Math.PI / 2).translate(0, 0, 0)); // 벽 못
    P.push(paint(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.24, 0.12), h));
    if (L.hat === 'beanie') P.push(box(0.33, 0.06, 0.33, 0, 1.25, 0.12, h), ball(0.05, 0, 1.42, 0.12, 0xfffaf2));
    else P.push(box(0.2, 0.02, 0.16, 0, 1.25, 0.28, h));
  } else if (c.slot === 'waist') {
    shelf();
    L.plaid.forEach((p, k) => P.push(box(0.36, 0.05, 0.24, 0, 0.965 + k * 0.05, 0.12, hex(p)))); // 개어 놓은 체크 셔츠
  } else if (c.slot === 'glasses') {
    shelf();
    for (const sx of [-1, 1]) P.push(paint(new THREE.TorusGeometry(0.06, 0.012, 6, 14).translate(sx * 0.08, 1.0, 0.12), 0x5a4a6a));
    P.push(box(0.05, 0.012, 0.012, 0, 1.0, 0.12, 0x5a4a6a));
  } else if (c.slot === 'backpack') {
    P.push(cyl(0.02, 0.1, 0, 1.55, 0.05, 0xc08c52));
    P.push(box(0.3, 0.36, 0.14, 0, 1.25, 0.1, 0xf0a848), box(0.3, 0.14, 0.15, 0, 1.36, 0.105, 0xd98a35), box(0.06, 0.04, 0.02, 0, 1.29, 0.18, 0xfff3dc));
  } else if (c.slot === 'crown') {
    shelf();
    P.push(box(0.3, 0.08, 0.2, 0, 0.98, 0.12, 0xe2574c));
    P.push(paint(new THREE.TorusGeometry(0.09, 0.015, 6, 16).rotateX(Math.PI / 2).translate(0, 1.04, 0.12), 0xf2c94c));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; P.push(paint(new THREE.ConeGeometry(0.02, 0.06, 6).translate(Math.cos(a) * 0.09, 1.08, 0.12 + Math.sin(a) * 0.09), 0xf2c94c)); }
  }
  return P;
}

// 마네킹: 얼굴·머리카락 없는 크림색 인형 몸에 그 옷만 입힌 캐릭터 (이름표 = 옷 이름 · 값). 움직이지 않는다 (숨 쉬기·고개 까딱도 없이)
const DOLL = { skin: '#fff4e6', hair: 'none', eyeStyle: 'none', mouthStyle: 'none', noseStyle: 'none', top: '#fffaf2', shoes: '#f3e6d4', bottomColor: '#f3e6d4', plaid: null }; // 얼굴·머리카락 없는 동그란 크림색 인형
const dollLook = (c) => wearLook({ ...DOLL, base: c.look.bottom === 'skirt' ? 'girl' : 'boy', crown: false }, c.slot, c);

// 피팅룸 커튼: 걷힌 것 (왼쪽에 주름 다섯) · 닫힌 것 (입구 전체를 가린 주름). 줄무늬 빨강·하양
function curtainGeometry(closed) {
  const { x0, x1, z1 } = FITTING;
  const n = closed ? 13 : 5;
  const w = closed ? (x1 - x0 - 0.1) / n : 0.13;
  const parts = [];
  for (let k = 0; k < n; k++) parts.push(box(w + 0.01, 1.9, 0.05, x0 + 0.06 + w / 2 + k * w, 1.17, z1 + (k % 2 ? 0.03 : -0.03), k % 2 ? 0xe2574c : 0xfffaf2));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createClothesView(scene) {
  let mesh = null;
  const curtains = [false, true].map((closed) => { const m = addOutline(new THREE.Mesh(curtainGeometry(closed), vertexColorToon), 0.02); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
  let closed = true; // 커튼은 늘 닫혀 있다 (피팅룸에는 '이용할까요?' 에 예 해야 들어간다)
  let shown = false;
  let stock = [];
  const dolls = []; // 진열된 옷: [{ obj (자리·이름표 위치), label, char (마네킹이면), mesh (벽에 건 옷이면), id }]
  const clearDolls = () => {
    for (const d of dolls) {
      if (d.char) { scene.remove(d.char.root); d.char.dispose(); }
      else { scene.remove(d.obj); d.mesh.geometry.dispose(); d.mesh.children[0]?.geometry.dispose(); }
    }
    dolls.length = 0;
    wip?.dispose(); // 만들다 만 마네킹
    wip = job = null;
  };
  // 마네킹을 조각내어 세운다 (update 가 장면마다 조금씩). 한 장면에 다 만들면 들어설 때 학생 기기에서 0.6초쯤 멈췄다 (2026-12-10 서버 기록)
  let job = null, wip = null;
  const makeDolls = () => { clearDolls(); job = dollSteps(); };
  function* dollSteps() {
    for (const [i, id] of stock.entries()) {
      const c = CLOTH_BY_ID[id];
      if (!c) continue;
      if (i >= MANNEQUINS.length) { // 벽에 건다
        const at = WALL_SHOWS[i - MANNEQUINS.length];
        if (!at) continue;
        const obj = new THREE.Group();
        obj.position.set(at[0], 0, at[1]);
        obj.rotation.y = at[2];
        const geo = mergeGeometries(itemParts(c).map((g) => (g.index ? g.toNonIndexed() : g)));
        const mesh = addOutline(new THREE.Mesh(geo, vertexColorToon), 0.015);
        const label = makeLabel(`${c.name} · ${fmtC(c.price)}`);
        label.position.set(0, 1.95, 0.2);
        label.visible = false;
        obj.add(mesh, label);
        scene.add(obj);
        dolls.push({ obj, label, mesh, id });
        yield;
        continue;
      }
      const at = MANNEQUINS[i];
      const char = wip = new Character(`${c.name} · ${fmtC(c.price)}`, 0, dollLook(c), { deferToon: true, lazy: true });
      yield* char.villager.buildSteps();
      yield;
      char.toon();
      yield;
      char.setPose(at[0], at[1], at[2]);
      char.root.rotation.y = at[2];
      char.update(0.016);
      char.label.visible = false; // 이름표는 가까이 간 마네킹만 (열 개가 한꺼번에 뜨면 겹친다)
      scene.add(char.root);
      dolls.push({ obj: char.root, label: char.label, char, id });
      wip = null;
      yield;
    }
  }
  return {
    // v: 옷가게 안인가 · ids: 오늘 진열된 옷 (바뀌면 마네킹을 새로 입힌다)
    show(v, ids) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(roomGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
      curtains[0].visible = !!v && !closed;
      curtains[1].visible = !!v && closed;
      if (v && (!shown || ids.join() !== stock.join())) { stock = ids; makeDolls(); }
      if (!v && shown) clearDolls();
      shown = !!v;
    },
    // x, z: 내 자리 (가장 가까운 마네킹 하나만 이름표). update(0): 그리기 준비만 하고 몸은 그대로 (숨 쉬기·까딱 없이)
    update(x, z) {
      if (job) for (const until = performance.now() + 8; !job.next().done || (job = null);) if (performance.now() > until) break; // 한 장면에 8ms 까지
      let near = null, nd = 2.2;
      for (const d of dolls) { d.char?.update(0); const k = Math.hypot(d.obj.position.x - x, d.obj.position.z - z); if (k < nd) { nd = k; near = d; } }
      for (const d of dolls) d.label.visible = d === near;
    },
    idAt: (i) => stock[i] ?? null,
    // 피팅룸 커튼 닫기 · 걷기
    curtain(c) { closed = !!c; curtains[0].visible = shown && !closed; curtains[1].visible = shown && closed; },
  };
}

// ── 옷 창 ──
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dot = (c) => {
  const col = c.look.top ?? c.look.bottomColor ?? c.look.shoes ?? c.look.hatColor ?? c.look.plaid?.[0] ?? null;
  return col ? `<span class="salon-dot" style="background:${esc(col)}"></span>` : '';
};
const ICON = { top: '👕', bottom: '👖', shoes: '👟', hat: '🧢', waist: '🧣', glasses: '👓', backpack: '🎒', crown: '👑' };
const row = (c, buttons) => `<div class="cloth-row"><span>${ICON[c.slot]} ${dot(c)} <b>${esc(c.name)}</b> <small>${fmtC(c.price)}</small></span><span class="btns">${buttons}</span></div>`;

// 마네킹 앞 (X): 그 옷 하나 · 사기 (피팅룸에서 입어 볼 수 있다고 알려 줌)
export function renderMannequin(el, { id, own, money, send }) {
  const c = CLOTH_BY_ID[id];
  if (!c) { el.innerHTML = ''; return; }
  const have = own.includes(id);
  el.innerHTML = `<h3>👗 옷가게</h3>${row(c, have ? '<button type="button" disabled>가진 옷</button>' : `<button type="button" data-buy="${id}" ${money < c.price ? 'disabled' : ''}>사서 입기</button>`)}`
    + `<p class="inv-help">${SLOTS[c.slot].name} · 사면 바로 입어요 (원래 입던 옷은 집 <b>옷장</b>에 들어가요). 오른쪽 뒤 <b>피팅룸</b>에서 먼저 입어 볼 수도 있어요${money < c.price && !have ? '<br>돈이 모자라요' : ''}</p>`;
  el.querySelector('button[data-buy]')?.addEventListener('click', () => send('clothBuy', [id, true]));
}

// 피팅룸: 오늘의 옷을 눌러 입어 보고 (내 화면에서만), 사기 · 사서 바로 입기
export function renderFitting(el, { stock, own, money, trying, send, setTrying, leave }) {
  let h = '<h3>👗 피팅룸</h3><p class="inv-help">옷을 눌러 입어 봐요. 나가면 사지 않은 옷은 원래 옷으로 돌아가요</p><div class="btns"><button type="button" data-leave="1">👋 피팅룸 나가기</button></div>';
  for (const id of stock) {
    const c = CLOTH_BY_ID[id];
    if (!c) continue;
    const have = own.includes(id);
    const on = trying[c.slot] === id;
    h += row(c, `<button type="button" data-try="${id}" class="${on ? 'on' : ''}">${on ? '입는 중' : '입어 보기'}</button>`
      + (have ? `<button type="button" data-wear="${id}">입기</button>` : `<button type="button" data-buy="${id}" ${money < c.price ? 'disabled' : ''}>사서 입기</button>`));
  }
  el.innerHTML = h;
  el.querySelector('button[data-leave]').onclick = leave;
  for (const b of el.querySelectorAll('button[data-try]')) b.onclick = () => setTrying(b.dataset.try);
  for (const b of el.querySelectorAll('button[data-buy]')) b.onclick = () => send('clothBuy', [b.dataset.buy, true]);
  for (const b of el.querySelectorAll('button[data-wear]')) b.onclick = () => { const c = CLOTH_BY_ID[b.dataset.wear]; send('clothWear', [c.slot, c.id]); };
}

// 집 옷장: 가진 옷을 자리마다 · 입기 · 벗기
export function renderWardrobe(el, { own, look, send, orig = {} }) {
  let h = '<h3>🚪 옷장</h3>';
  if (!own.length && !Object.keys(orig).length) h += '<p class="inv-help">아직 옷이 없어요. 옷가게에서 옷을 사면 여기에 모여요</p>';
  for (const [slot, s] of Object.entries(SLOTS)) {
    const mine = own.filter((id) => CLOTH_BY_ID[id]?.slot === slot);
    if (!mine.length && !orig[slot]) continue;
    const worn = wornId(look, slot, own);
    const origOn = !worn && wearingOrig(look, slot, orig);
    h += `<p class="cloth-slot">${ICON[slot]} ${s.name}${worn ? ` <button type="button" data-off="${slot}">벗기</button>` : ''}</p>`;
    // 원래 옷: 처음 사서 입을 때 입고 있던 옷
    if (orig[slot]) h += `<div class="cloth-row"><span>${ICON[slot]} <b>원래 입던 ${s.name}</b></span><span class="btns">${origOn ? '<button type="button" disabled>입는 중</button>' : `<button type="button" data-orig="${slot}">입기</button>`}</span></div>`;
    for (const id of mine) h += row(CLOTH_BY_ID[id], worn === id ? '<button type="button" disabled>입는 중</button>' : `<button type="button" data-wear="${id}">입기</button>`);
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-wear]')) b.onclick = () => { const c = CLOTH_BY_ID[b.dataset.wear]; send('clothWear', [c.slot, c.id]); };
  for (const b of el.querySelectorAll('button[data-orig]')) b.onclick = () => send('clothWear', [b.dataset.orig, ORIG]);
  for (const b of el.querySelectorAll('button[data-off]')) b.onclick = () => send('clothWear', [b.dataset.off, null]);
}
