// 옷가게 안 (화면): 노란 벽 · 나무 바닥 · 오늘의 옷: 마네킹 5벌 + 벽에 건 5벌 · 커튼 친 피팅룸 · 옷 창 (마네킹 · 피팅룸 · 집 옷장)
// 자리·막힘은 shared/house.js CLOTHES_* · 옷 목록·진열은 shared/clothes.js
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLOTHES_ROOM, MANNEQUINS, WALL_SHOWS, FITTING, ACC_SHOP } from '../../shared/house.js';
import { CLOTHES, CLOTH_BY_ID, SLOTS, wearLook, wornId, wearingOrig, ORIG, ACC_ITEMS } from '../../shared/clothes.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { Character } from './character.js';
import { makeLabel } from './label.js';
import { GLASSES, glassesOutline } from './villager/villager.js';
import { fmtC } from './shop.js';
import { ICO } from './icons.js';
import { clothSvg } from './item-icons.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, r2 = r, seg = 12) => paint(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z), color);
const ball = (r, x, y, z, color) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), color);
const WALL_H = 2.3;

function roomGeometry() {
  const { x: ox, z: oz, w: W, d: D } = CLOTHES_ROOM;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게)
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
  parts.push(...accShopParts());
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// 소품샵 진열대 (앞 왼쪽, shared/house.js ACC_SHOP): 분홍 장 + 나무 테 + 하늘빛 유리 윗판 · 앞면 유리 칸 셋 (안에 하트·별·리본)
// 위에는 작은 안경 · 선글라스 · 고양이 귀 머리띠 · 리본 · 꽃 핀 · 손거울 (간판은 createClothesView 의 이름표)
const starGeo = (R, depth) => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? R * 0.45 : R; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
};
function accShopParts() {
  const { x, z, w, d } = ACC_SHOP;
  const P = [];
  const T = 0.86; // 윗판 위 높이
  const front = z + d / 2;
  const heart = (cx, cy, cz, col, s = 1) => {
    for (const sx of [-1, 1]) P.push(paint(new THREE.SphereGeometry(0.026 * s, 10, 8).scale(1, 1, 0.5).translate(cx + sx * 0.019 * s, cy + 0.01 * s, cz), col));
    P.push(paint(new THREE.ConeGeometry(0.044 * s, 0.05 * s, 12).rotateZ(Math.PI).scale(1, 1, 0.45).translate(cx, cy - 0.018 * s, cz), col));
  };
  const bow = (cx, cy, cz, col, s = 1) => {
    for (const sx of [-1, 1]) P.push(paint(new THREE.SphereGeometry(1, 10, 8).scale(0.035 * s, 0.022 * s, 0.014 * s).rotateZ(sx * 0.3).translate(cx + sx * 0.03 * s, cy, cz), col));
    P.push(ball(0.014 * s, cx, cy, cz + 0.006, col));
  };
  P.push(box(w, 0.7, d, x, 0.45, z, 0xf7c9d4)); // 장
  P.push(box(w + 0.04, 0.05, d + 0.04, x, 0.125, z, 0xc08c52)); // 걸레받이
  P.push(box(w + 0.05, 0.04, d + 0.05, x, 0.82, z, 0xc08c52)); // 윗테
  P.push(box(w - 0.06, 0.02, d - 0.06, x, 0.85, z, 0xcdeef7)); // 유리 윗판
  // 앞면 유리 칸 셋과 그 안의 소품
  [-1, 0, 1].forEach((k) => {
    const cx = x + (k * w) / 3;
    P.push(box(w / 3 - 0.08, 0.38, 0.012, cx, 0.52, front + 0.004, 0xdff4fa), box(w / 3 - 0.04, 0.025, 0.02, cx, 0.32, front + 0.006, 0xfff3dc));
  });
  heart(x - w / 3, 0.53, front + 0.016, 0xf28aa0, 1.4);
  P.push(paint(starGeo(0.05, 0.01).translate(x, 0.53, front + 0.012), 0xf2d04b));
  bow(x + w / 3, 0.53, front + 0.016, 0x7ac8ff, 1.3);
  // 위: 작은 안경 (투명) · 선글라스 (짙은 렌즈) — 서서 앞을 본다
  for (const [gx, fc, lens] of [[x - 0.58, 0x5a4a6a, null], [x - 0.36, 0x2b2b33, 0x26262e]]) {
    for (const sx of [-1, 1]) {
      P.push(paint(new THREE.TorusGeometry(0.032, 0.006, 6, 14).translate(gx + sx * 0.04, T + 0.04, z + 0.12), fc));
      if (lens) P.push(paint(new THREE.CircleGeometry(0.032, 14).translate(gx + sx * 0.04, T + 0.04, z + 0.118), lens));
    }
    P.push(box(0.02, 0.008, 0.008, gx, T + 0.045, z + 0.12, fc), box(0.008, 0.008, 0.08, gx - 0.072, T + 0.045, z + 0.08, fc), box(0.008, 0.008, 0.08, gx + 0.072, T + 0.045, z + 0.08, fc));
  }
  // 고양이 귀 머리띠 (반원으로 세워 둠)
  P.push(paint(new THREE.TorusGeometry(0.1, 0.01, 6, 18, Math.PI).translate(x - 0.06, T + 0.005, z), 0x2b2b33));
  for (const sx of [-1, 1]) {
    const a = Math.PI / 2 - sx * 0.55;
    P.push(paint(new THREE.ConeGeometry(0.03, 0.05, 4).rotateY(Math.PI / 4).scale(1, 1, 0.45).rotateZ(-sx * 0.55).translate(x - 0.06 + Math.cos(a) * 0.105, T + 0.005 + Math.sin(a) * 0.105 + 0.012, z), 0x2b2b33));
  }
  // 리본 핀 · 별 핀 · 하트 핀 (눕혀 둠) · 꽃 핀
  bow(x + 0.2, T + 0.03, z + 0.1, 0xe2574c, 1.2);
  P.push(paint(starGeo(0.03, 0.008).rotateX(-Math.PI / 2).translate(x + 0.36, T, z - 0.05), 0xf2d04b));
  heart(x + 0.38, T + 0.03, z + 0.12, 0xf28aa0, 0.8);
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; P.push(paint(new THREE.SphereGeometry(0.02, 8, 6).scale(1, 0.5, 1).translate(x + 0.56 + Math.cos(a) * 0.022, T + 0.008, z + 0.05 + Math.sin(a) * 0.022), 0xffffff)); }
  P.push(ball(0.012, x + 0.56, T + 0.014, z + 0.05, 0xf2c94c));
  // 손거울 (뒤쪽 가운데 오른편)
  P.push(cyl(0.012, 0.14, x + 0.56, T + 0.07, z - 0.18, 0xc08c52));
  P.push(paint(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 18).rotateX(Math.PI / 2).translate(x + 0.56, T + 0.2, z - 0.18), 0xc08c52), paint(new THREE.CircleGeometry(0.06, 18).translate(x + 0.56, T + 0.2, z - 0.169), 0xbfe6f2));
  return P;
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
    const long = ['hoodie', 'track', 'layered', 'sweat', 'shirt', 'raincoat'].includes(L.outfit);
    hanger();
    // 원피스는 몸판 아래로 퍼지는 치마 · 우비는 길게 + 모자
    if (L.outfit === 'dress') P.push(cyl(0.3, 0.42, 0, 0.84, 0.06, t, 0.2, 16));
    if (L.outfit === 'raincoat') P.push(cyl(0.27, 0.36, 0, 0.88, 0.06, t, 0.22, 16), ball(0.12, 0, 1.47, 0.02, t));
    if (L.outfit === 'dress' && L.pattern === 'dot') P.push(cyl(0.32, 0.06, 0, 0.62, 0.06, a, 0.3, 16)); // 프릴
    const plainHem = ['tee', 'dress', 'shirt', 'raincoat'].includes(L.outfit) || L.pattern === 'line';
    P.push(box(0.42, 0.46, 0.07, 0, 1.25, 0.06, t), box(0.43, 0.04, 0.075, 0, 1.04, 0.06, plainHem ? t : L.outfit === 'sweat' ? new THREE.Color(L.top).multiplyScalar(0.85).getHex() : a));
    // 무늬: 줄무늬는 가로 띠 · 물방울·꽃무늬는 점 몇 개
    if (L.pattern === 'stripe') for (let k = 0; k < 4; k++) P.push(box(0.425, 0.04, 0.072, 0, 1.12 + k * 0.1, 0.06, a));
    if (L.pattern === 'dot' || L.pattern === 'floral') for (let k = 0; k < 6; k++) P.push(ball(0.025, -0.12 + (k % 3) * 0.12, 1.15 + Math.floor(k / 3) * 0.16, 0.1, a));
    for (const sx of [-1, 1]) {
      P.push(paint(new THREE.BoxGeometry(0.12, long ? 0.4 : 0.2, 0.07).translate(0, long ? -0.2 : -0.1, 0).rotateZ(sx * 0.35).translate(sx * 0.21, 1.46, 0.06), L.outfit === 'layered' ? a : t));
      if (L.outfit === 'layered') P.push(paint(new THREE.BoxGeometry(0.13, 0.15, 0.075).translate(0, -0.075, 0).rotateZ(sx * 0.35).translate(sx * 0.21, 1.46, 0.065), t));
    }
    if (L.collar) for (const sx of [-1, 1]) P.push(paint(new THREE.BoxGeometry(0.11, 0.06, 0.02).rotateZ(sx * 0.4).translate(sx * 0.06, 1.45, 0.1), hex(L.collar)));
    if (L.outfit === 'hoodie') P.push(ball(0.11, 0, 1.47, 0.03, t), box(0.012, 0.12, 0.01, -0.04, 1.37, 0.1, a), box(0.012, 0.12, 0.01, 0.04, 1.37, 0.1, a), box(0.2, 0.08, 0.01, 0, 1.17, 0.1, a));
    if (L.outfit === 'track') P.push(box(0.02, 0.46, 0.01, 0, 1.25, 0.1, a), box(0.43, 0.03, 0.01, 0, 1.4, 0.1, a));
    if (L.outfit === 'street') P.push(box(0.16, 0.1, 0.01, 0, 1.3, 0.1, a));
    if (L.pattern === 'line') for (const sx of [-1, 1]) P.push(paint(new THREE.BoxGeometry(0.02, 0.4, 0.075).translate(0, -0.2, 0).rotateZ(sx * 0.35).translate(sx * 0.21, 1.46, 0.062), a)); // 소매 옆줄
    if (L.outfit === 'shirt') { // 뾰족한 깃 + 단추
      for (const sx of [-1, 1]) P.push(paint(new THREE.ConeGeometry(0.05, 0.1, 3).rotateZ(Math.PI).translate(sx * 0.05, 1.42, 0.1), t));
      for (let k = 0; k < 4; k++) P.push(ball(0.012, 0, 1.36 - k * 0.09, 0.1, 0xf7f4ec));
    }
    if (L.outfit === 'raincoat') for (let k = 0; k < 3; k++) P.push(ball(0.016, 0, 1.36 - k * 0.12, 0.1, new THREE.Color(L.top).multiplyScalar(0.7).getHex()));
  } else if (c.slot === 'bottom') {
    const b = hex(L.bottomColor);
    hanger();
    const st = L.bottomStyle;
    if (L.bottom === 'skirt') {
      // 롱치마는 길게 · 테니스 치마는 짧고 넓게 (주름 띠) · 체크는 가로 띠
      const len = st === 'long' || st === 'check' ? 0.62 : st === 'tennis' ? 0.26 : 0.34;
      P.push(cyl(st === 'tennis' ? 0.24 : 0.2 + (len > 0.5 ? 0.06 : 0), len, 0, 1.45 - len / 2, 0.06, b, 0.12, st === 'tennis' ? 8 : 14), box(0.25, 0.04, 0.05, 0, 1.46, 0.06, b));
      if (st === 'check') for (let k = 0; k < 4; k++) P.push(cyl(0.15 + k * 0.03 + 0.012, 0.03, 0, 1.36 - k * 0.14, 0.06, 0xfffaf2, 0.15 + k * 0.03 + 0.01, 14));
    } else {
      const len = L.bottom === 'pants' ? 0.6 : 0.24;
      const w = st === 'skinny' ? 0.12 : 0.16;
      P.push(box(0.34, 0.1, 0.07, 0, 1.43, 0.06, b));
      for (const sx of [-1, 1]) {
        P.push(box(w, len, 0.07, sx * 0.09, 1.38 - len / 2, 0.06, b));
        if (st === 'jogger') P.push(box(0.02, len, 0.072, sx * (0.09 + w / 2 - 0.02), 1.38 - len / 2, 0.06, new THREE.Color(L.bottomColor).getHSL({}).l > 0.6 ? 0x2f3f6b : 0xf7f4ec)); // 옆줄
        if (st === 'ripped') P.push(box(0.08, 0.05, 0.072, sx * 0.09, 1.05, 0.065, 0xf3d2b8)); // 찢어진 무릎
        if (st === 'slacks') P.push(box(0.006, len, 0.072, sx * 0.09, 1.38 - len / 2, 0.062, new THREE.Color(L.bottomColor).multiplyScalar(0.75).getHex())); // 주름선
      }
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
      const up = (st === 'maryjane' || st === 'loafer' || st === 'oxford' ? 0.026 : st === 'flats' ? 0.02 : st === 'fluffy' ? 0.036 : 0.032) * k; // 갑피 높이
      const bare = st === 'sandals' || st === 'slide' || st === 'flipflop'; // 맨발이 보이는 신발
      const soleC = st === 'sandals' ? 0xd9b48a : st === 'sneaker' ? 0xf7f3ea : st === 'flipflop' ? col : st === 'slide' || st === 'fluffy' ? new THREE.Color(L.shoes).multiplyScalar(0.8).getHex() : dk;
      P.push(paint(new THREE.SphereGeometry(1, 18, 8).scale(0.043 * k, (st === 'sandals' || st === 'slide' ? 0.012 : 0.008) * k, 0.068 * k).translate(x, y + 0.012, z), soleC));
      P.push(paint(half(0.041, up / k, 0.065).translate(x, y + 0.02, z), bare ? 0xffd9bd : col));
      const strap = (dz, c2, t = 0.012, out = 0) => { // 발등을 가로지르는 반원 끈 (t 굵기, out 더 띄우기)
        const r = 0.041 * k * Math.sqrt(1 - (dz / (0.065 * k)) ** 2) + 0.004 + out;
        P.push(paint(new THREE.TorusGeometry(r, t, 6, 18, Math.PI).scale(1, (up * Math.sqrt(1 - (dz / (0.065 * k)) ** 2) + 0.006 + out) / r, 1).translate(x, y + 0.02, z + dz), c2));
      };
      // 갑피 위 (dx, dz) 자리 높이 (+ lift)
      const top = (dx, dz, lift = 0) => y + 0.02 + up * Math.sqrt(Math.max(0, 1 - (dx / (0.041 * k)) ** 2 - (dz / (0.065 * k)) ** 2)) + lift;
      const ac = L.shoeAccent ? hex(L.shoeAccent) : 0xffffff;
      if (st === 'sneaker') {
        P.push(paint(half(0.033, 0.02, 0.026).translate(x, y + 0.02, z + 0.046 * k), 0xf7f3ea)); // 흰 앞코
        for (let i = 0; i < 3; i++) P.push(box(0.05, 0.01, 0.014, x, y + 0.02 + up * (0.93 - i * 0.05), z + (0.004 + i * 0.013) * k, 0xffffff)); // 끈
      } else if (st === 'boots' || st === 'rain' || st === 'rainshort' || st === 'longboots' || st === 'chelsea') {
        const h = (st === 'rain' ? 0.13 : st === 'rainshort' ? 0.055 : st === 'longboots' ? 0.24 : 0.06) * k;
        if (st === 'chelsea') { // 옆 고무 밴드 + 뒤 당김 고리
          P.push(box(0.012, h * 0.7, 0.05, x + sx * 0.046 * k, y + 0.02 + h * 0.55, z - 0.018 * k, 0x2b2b33));
          P.push(box(0.03, 0.04, 0.012, x, y + 0.03 + h, z - 0.062 * k, dk));
        }
        P.push(cyl(0.045 * k, h, x, y + 0.02 + h / 2, z - 0.018 * k, col, 0.043 * k, 16));
        P.push(cyl(0.039 * k, 0.012, x, y + 0.02 + h, z - 0.018 * k, dk, 0.039 * k, 16)); // 안쪽이 보이는 입구
        if (st === 'rain' || st === 'rainshort') {
          P.push(paint(new THREE.TorusGeometry(0.045 * k, 0.008, 6, 20).rotateX(Math.PI / 2).translate(x, y + 0.02 + h, z - 0.018 * k), new THREE.Color(L.shoes).multiplyScalar(1.2).getHex()));
          // 장화 무늬: 물방울은 목 앞에 점 · 줄무늬는 가로 띠 · 체크는 가로·세로 띠 · 개구리는 앞코에 눈 두 개
          const zf = z - 0.018 * k, rr = 0.045 * k;
          if (L.shoePattern === 'dot') for (let j = 0; j < 6; j++) { const a = -0.7 + (j % 3) * 0.7, yy = y + 0.04 + (Math.floor(j / 3) + 0.5) * h / 2.2 + (j % 2) * 0.01; P.push(ball(0.012, x + Math.sin(a) * rr, yy, zf + Math.cos(a) * rr, ac)); }
          if (L.shoePattern === 'stripe' || L.shoePattern === 'check') for (let j = 1; j < (st === 'rain' ? 4 : 2) + 1; j++) P.push(cyl(rr + 0.003, 0.014, x, y + 0.02 + j * h / (st === 'rain' ? 4.5 : 2.6), zf, ac, rr + 0.003, 16));
          if (L.shoePattern === 'check') for (const a of [-0.5, 0.5]) P.push(box(0.014, h * 0.9, 0.01, x + Math.sin(a) * (rr + 0.002), y + 0.02 + h / 2, zf + Math.cos(a) * (rr + 0.002), ac));
          if (L.shoePattern === 'frog') for (const ex of [-0.016, 0.016]) P.push(ball(0.022, x + ex * k, top(ex * k, 0.03 * k, 0.012), z + 0.03 * k, 0xffffff), ball(0.01, x + ex * k, top(ex * k, 0.03 * k, 0.016), z + 0.03 * k + 0.018, 0x1e1e24));
        } else P.push(paint(new THREE.TorusGeometry(0.046 * k, 0.008, 6, 20).rotateX(Math.PI / 2).translate(x, y + 0.02 + h * 0.6, z - 0.018 * k), dk));
      } else if (st === 'maryjane') {
        P.push(paint(new THREE.CircleGeometry(0.03 * k, 16).scale(1, 1.3, 1).rotateX(-Math.PI / 2).translate(x, y + 0.021 + up * 0.75, z - 0.02 * k), dk)); // 신는 입구
        strap(0.012 * k, col);
        P.push(ball(0.012, x + sx * 0.04 * k, y + 0.02 + up * 0.6, z + 0.012 * k, 0xf2c94c));
      } else if (st === 'loafer') { // 발등 짙은 띠 + 동전 홈
        P.push(paint(new THREE.CircleGeometry(0.03 * k, 16).scale(1, 1.3, 1).rotateX(-Math.PI / 2).translate(x, y + 0.021 + up * 0.75, z - 0.02 * k), 0xffd3b4));
        strap(0.012 * k, dk);
        P.push(box(0.04, 0.012, 0.014, x, y + 0.03 + up * 0.97, z + 0.012 * k, 0x2b2b33));
      } else if (st === 'oxford') { // 덧댄 앞코(투톤 배색) + 끈
        const ac = L.shoeAccent ? hex(L.shoeAccent) : dk;
        P.push(paint(half(0.034, 0.02, 0.027).translate(x, y + 0.018, z + 0.046 * k), ac));
        for (let i = 0; i < 3; i++) P.push(box(0.05, 0.01, 0.012, x, y + 0.02 + up * (0.95 - i * 0.06), z + (-0.004 + i * 0.012) * k, L.shoeAccent ? ac : dk));
      } else if (st === 'flats') { // 드러난 발등 + 앞 리본
        P.push(paint(half(0.029, 0.012, 0.034).translate(x, y + 0.02 + up * 0.55, z - 0.01 * k), 0xffd3b4));
        const bc = L.shoeAccent ? hex(L.shoeAccent) : dk;
        for (const bx of [-1, 1]) P.push(ball(0.018, x + bx * 0.02, y + 0.02 + up * 0.75, z + 0.026 * k, bc));
      } else if (st === 'slide') { // 넓은 띠 하나 + 세 줄
        for (const dz of [-0.016, -0.008, 0, 0.008, 0.016]) strap((0.022 + dz) * k, col);
        for (const dz of [-0.011, 0, 0.011]) strap((0.022 + dz) * k, ac, 0.006, 0.01);
      } else if (st === 'flipflop') { // 엄지 사이에서 양옆으로 내려가는 V 끈
        for (const s2 of [-1, 1]) {
          const pts = [];
          for (let i = 0; i <= 8; i++) { const t = i / 8, dx = s2 * 0.042 * k * Math.sin(t * Math.PI / 2), dz = (0.048 - 0.04 * t) * k; pts.push(new THREE.Vector3(x + dx, top(dx, dz, 0.004), z + dz)); }
          P.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.01, 6, false), ac));
        }
      } else if (st === 'fluffy') { // 털 테두리 + 동물 귀·눈
        const fur = L.shoeAccent ? ac : new THREE.Color(L.shoes).lerp(new THREE.Color(0xffffff), 0.45).getHex();
        P.push(paint(new THREE.TorusGeometry(0.03 * k, 0.016, 6, 18).rotateX(Math.PI / 2).scale(1, 1, 1.2).translate(x, y + 0.02 + up * 0.8, z - 0.022 * k), fur));
        if (L.shoePattern === 'bunny' || L.shoePattern === 'bear') {
          for (const ex of [-1, 1]) {
            P.push(ball(0.008, x + ex * 0.014 * k, top(ex * 0.014 * k, 0.05 * k, 0.002), z + 0.05 * k, 0x2b2226));
            if (L.shoePattern === 'bunny') P.push(paint(new THREE.SphereGeometry(1, 10, 8).scale(0.018, 0.055, 0.012).rotateX(-0.6).rotateZ(-ex * 0.3).translate(x + ex * 0.03, top(0, 0.025 * k, 0.04), z + 0.02 * k), col));
            else P.push(ball(0.022, x + ex * 0.055, top(ex * 0.055, 0.025 * k, 0.01), z + 0.025 * k, col));
          }
          P.push(ball(0.009, x, top(0, 0.06 * k, 0.004), z + 0.06 * k, L.shoePattern === 'bear' ? 0x2b2226 : 0xf28aa0));
        }
      } else { // sandals
        strap(0.032 * k, col);
        strap(-0.006 * k, col);
      }
    }
  } else if (c.slot === 'hat') {
    const h = hex(L.hatColor);
    P.push(cyl(0.02, 0.12, 0, 1.3, 0.05, 0xc08c52).rotateX(Math.PI / 2).translate(0, 0, 0)); // 벽 못
    if (['straw', 'boater', 'bucket', 'floppy', 'beret'].includes(L.hat)) {
      // 벽에 건 챙모자·베레모: 몸통 + 띠 + 챙을 만들어 방 쪽으로 기울여 건다 (윗면이 보이게)
      const b = L.hatBand ? hex(L.hatBand) : null;
      const H = [];
      if (L.hat === 'beret') {
        H.push(paint(new THREE.SphereGeometry(0.2, 18, 8).scale(1, 0.32, 1), h), cyl(0.15, 0.03, 0, -0.04, 0, new THREE.Color(L.hatColor).multiplyScalar(0.85).getHex(), 0.15, 18), cyl(0.01, 0.04, 0.02, 0.07, 0, h));
      } else {
        const brimR = { straw: 0.3, boater: 0.24, bucket: 0.22, floppy: 0.3 }[L.hat];
        const r = L.hat === 'bucket' ? 0.135 : 0.14;
        // 챙: 버킷햇은 아래로 퍼진 원뿔 띠, 나머지는 얇은 원판
        H.push(L.hat === 'bucket' ? cyl(brimR, 0.05, 0, -0.025, 0, h, r + 0.01, 20) : cyl(brimR, 0.02, 0, 0, 0, h, brimR, 20));
        if (L.hat === 'straw') H.push(paint(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1), h));
        else H.push(cyl(r, L.hat === 'boater' ? 0.11 : 0.13, 0, L.hat === 'boater' ? 0.055 : 0.065, 0, h, L.hat === 'bucket' ? r * 0.86 : r * 0.95, 18));
        if (L.hat === 'floppy') H.push(box(0.05, 0.03, 0.26, 0, 0.125, 0, new THREE.Color(L.hatColor).multiplyScalar(0.8).getHex())); // 윗면 눌린 골
        if (b && L.hat !== 'bucket') H.push(cyl(r + 0.006, 0.035, 0, 0.028, 0, b, r + 0.006, 18));
        if (b && L.hat === 'straw') for (const sx of [-1, 1]) H.push(ball(0.035, sx * 0.04, 0.03, r + 0.01, b)); // 앞쪽 리본
        if (b && L.hat === 'bucket') for (const y of [0.03, 0.08]) H.push(cyl(r * (1 - y / 0.13 * 0.14) + 0.004, 0.012, 0, y, 0, b, r * (1 - y / 0.13 * 0.14) + 0.004, 18)); // 체크 선 (가로 두 줄)
      }
      for (const g of H) P.push(g.rotateX(0.75).translate(0, 1.26, 0.16));
      return P;
    }
    P.push(paint(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.24, 0.12), h));
    if (L.hat === 'beanie') P.push(box(0.33, 0.06, 0.33, 0, 1.25, 0.12, h), ball(0.05, 0, 1.42, 0.12, 0xfffaf2));
    else if (L.hat === 'cat') { // 뾰족 귀 (안쪽 분홍)
      P.push(box(0.33, 0.06, 0.33, 0, 1.25, 0.12, h));
      for (const sx of [-1, 1]) P.push(paint(new THREE.ConeGeometry(0.06, 0.12, 4).rotateY(Math.PI / 4).scale(1, 1, 0.5).translate(sx * 0.1, 1.42, 0.12), h), paint(new THREE.ConeGeometry(0.035, 0.07, 4).rotateY(Math.PI / 4).scale(1, 1, 0.4).translate(sx * 0.1, 1.41, 0.14), 0xf6a5b5));
    } else P.push(box(0.2, 0.02, 0.16, 0, 1.25, 0.28, h));
  } else if (c.slot === 'legs') {
    // 스타킹: 허리 띠 + 두 다리 (발끝까지)
    const t = hex(L.tights);
    hanger();
    P.push(box(0.26, 0.05, 0.05, 0, 1.45, 0.06, t));
    for (const sx of [-1, 1]) P.push(cyl(0.045, 0.62, sx * 0.07, 1.12, 0.06, t, 0.06, 10), box(0.08, 0.05, 0.1, sx * 0.07, 0.8, 0.08, t));
  } else if (c.slot === 'waist') {
    shelf();
    L.plaid.forEach((p, k) => P.push(box(0.36, 0.05, 0.24, 0, 0.965 + k * 0.05, 0.12, hex(p)))); // 개어 놓은 체크 셔츠
  } else if (c.slot === 'glasses') {
    shelf();
    // 테 모양은 캐릭터 안경(villager.js GLASSES)과 같은 윤곽을 크게 · 선글라스는 렌즈를 렌즈 색으로 칠한다
    const fc = L.glassesColor ? hex(L.glassesColor) : 0x5a4a6a;
    const st = GLASSES[L.glassesStyle];
    const lens = L.lensColor ? hex(L.lensColor) : null;
    if (L.glassesStyle === 'sport') { // 두 눈을 덮는 한 장 렌즈 + 윗테
      P.push(paint(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 24, 1, true, -0.38, 0.76).translate(0, 1.0, 0.12 - 0.5 + 0.02), lens ?? 0x3a4250));
      P.push(paint(new THREE.CylinderGeometry(0.502, 0.502, 0.016, 24, 1, true, -0.38, 0.76).translate(0, 1.05, 0.12 - 0.5 + 0.02), fc));
      P.push(paint(new THREE.CircleGeometry(1, 10).scale(0.03, 0.012, 1).rotateZ(0.6).translate(-0.08, 1.02, 0.142), 0xffffff));
    } else {
      const k = 0.06 / (st?.a ?? 0.054); // 캐릭터 안경보다 조금 크게
      for (const sx of [-1, 1]) {
        if (st) {
          const out = glassesOutline(st, 40);
          const pts = out.map((v) => new THREE.Vector3(v.x * k, v.y * k, 0));
          const path = st.open ? [...pts.slice(-2), ...pts.slice(0, out.length / 2 + 3)] : pts;
          P.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path, !st.open), 48, Math.max(0.008, st.tube * 2.2), 6, !st.open).translate(sx * 0.08, 1.0, 0.12), fc));
          if (lens) P.push(paint(new THREE.ShapeGeometry(new THREE.Shape(out.map((v) => v.clone().multiplyScalar(k))), 8).translate(sx * 0.08, 1.0, 0.115), lens));
        } else {
          P.push(paint(new THREE.TorusGeometry(0.06, 0.012, 6, 14).translate(sx * 0.08, 1.0, 0.12), fc));
          if (lens) P.push(paint(new THREE.CircleGeometry(0.06, 16).translate(sx * 0.08, 1.0, 0.115), lens));
        }
        if (lens) P.push(paint(new THREE.CircleGeometry(1, 10).scale(0.016, 0.007, 1).rotateZ(0.6).translate(sx * 0.08 - 0.02, 1.02, 0.121), 0xffffff)); // 렌즈 빛
      }
      P.push(box(0.05, 0.012, 0.012, 0, 1.0 + (st?.heart ? 0.02 : 0), 0.12, fc));
    }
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
const dollLook = (c) => wearLook({ ...DOLL, base: c.look.bottom === 'skirt' || c.look.outfit === 'dress' || c.slot === 'legs' ? 'girl' : 'boy', crown: false }, c.slot, c); // 치마·원피스·스타킹은 여자 인형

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
        // 소품샵 간판: 진열대 위에 늘 떠 있는 이름표
        const sign = makeLabel('소품샵', { bg: 'rgba(255,228,236,0.95)', size: 0.6 });
        sign.position.set(ACC_SHOP.x, 1.45, ACC_SHOP.z);
        mesh.add(sign);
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
    // quiet: 이름표를 다 숨긴다 (소품샵 얼굴 시점: 뒤 마네킹 이름표가 얼굴 위로 뜨지 않게)
    update(x, z, quiet = false) {
      if (job) for (const until = performance.now() + 8; !job.next().done || (job = null);) if (performance.now() > until) break; // 한 장면에 8ms 까지
      let near = null, nd = 2.2;
      for (const d of dolls) { d.char?.update(0); const k = Math.hypot(d.obj.position.x - x, d.obj.position.z - z); if (k < nd) { nd = k; near = d; } }
      for (const d of dolls) d.label.visible = !quiet && d === near;
    },
    idAt: (i) => stock[i] ?? null,
    // 피팅룸 커튼 닫기 · 걷기
    curtain(c) { closed = !!c; curtains[0].visible = shown && !closed; curtains[1].visible = shown && closed; },
  };
}

// ── 옷 창 ──
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dot = (c) => {
  const col = c.look.top ?? c.look.bottomColor ?? c.look.shoes ?? c.look.hatColor ?? c.look.tights ?? c.look.plaid?.[0] ?? c.look.hairAccColor ?? c.look.umbrellaColor ?? c.look.lensColor ?? c.look.glassesColor ?? null;
  return col ? `<span class="salon-dot" style="background:${esc(col)}"></span>` : '';
};
const ICON = { top: ei('👕'), bottom: ei('👖'), legs: ei('🧦'), shoes: ei('👟'), hat: ei('🧢'), waist: ei('🧣'), glasses: ei('👓'), hairAcc: ei('🎀'), umbrella: ei('☂'), backpack: ei('🎒'), crown: ei('👑'), tail: ei('🦖') };
const row = (c, buttons) => `<div class="cloth-row"><span>${clothSvg(c) ?? `${ICON[c.slot]} ${dot(c)}`} <b>${esc(c.name)}</b> <small>${fmtC(c.price)}</small></span><span class="btns">${buttons}</span></div>`;

// 마네킹 앞 (X): 그 옷 하나 · 사기 (피팅룸에서 입어 볼 수 있다고 알려 줌)
export function renderMannequin(el, { id, own, money, send }) {
  const c = CLOTH_BY_ID[id];
  if (!c) { el.innerHTML = ''; return; }
  const have = own.includes(id);
  el.innerHTML = `<h3>옷가게</h3>${row(c, have ? '<button type="button" disabled>가진 옷</button>' : `<button type="button" data-buy="${id}" ${money < c.price ? 'disabled' : ''}>사서 입기</button>`)}`
    + `<p class="inv-help">${SLOTS[c.slot].name} · 사면 바로 입어요<br>입던 옷은 <b>꾸미기(L) 옷장</b>으로 가요<br>오른쪽 뒤 <b>피팅룸</b>에서 먼저 입어 볼 수 있어요${money < c.price && !have ? '<br>돈이 모자라요' : ''}</p>`;
  el.querySelector('button[data-buy]')?.addEventListener('click', () => send('clothBuy', [id, true]));
}

// 피팅룸: 오늘의 옷을 눌러 입어 보고 (내 화면에서만), 사기 · 사서 바로 입기
export function renderFitting(el, { stock, own, money, trying, send, setTrying, leave }) {
  let h = '<h3>피팅룸</h3><p class="inv-help">옷을 눌러 입어 봐요.<br>나가면 사지 않은 옷은 원래 옷으로 돌아가요</p><div class="btns"><button type="button" data-leave="1">피팅룸 나가기</button></div>';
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

// 소품샵 진열대 앞: 안경 · 선글라스 · 머리핀 · 머리띠를 모두 (날마다 바뀌지 않는다). 써 보기 (내 화면에서만) · 사서 하기
const ACC_KINDS = [
  ['안경', (c) => c.slot === 'glasses' && !c.look.lensColor],
  ['선글라스', (c) => c.slot === 'glasses' && !!c.look.lensColor],
  ['머리핀 · 리본', (c) => c.slot === 'hairAcc' && !c.look.hairAcc.includes('band'), '모자를 쓰면 가려져요'],
  ['머리띠', (c) => c.slot === 'hairAcc' && c.look.hairAcc.includes('band'), '모자를 쓰면 가려져요'],
  ['우산', (c) => c.slot === 'umbrella', '비나 눈이 오는 바깥에서 펴요'],
];
export function renderAccShop(el, { own, money, trying, send, setTrying }) {
  let h = '<h3>소품샵</h3><p class="inv-help">눌러서 써 볼 수 있어요.<br>사면 바로 하고, <b>꾸미기(L) 옷장</b>에서 바꿔요.</p>';
  for (const [title, is, note] of ACC_KINDS) {
    h += `<p class="cloth-slot">${title}${note ? ` <small>${note}</small>` : ''}</p>`;
    for (const c of ACC_ITEMS.filter(is)) {
      const have = own.includes(c.id);
      const on = trying[c.slot] === c.id;
      h += row(c, `<button type="button" data-try="${c.id}" class="${on ? 'on' : ''}">${on ? '쓰는 중' : '써 보기'}</button>`
        + (have ? '<button type="button" disabled>가진 것</button>' : `<button type="button" data-buy="${c.id}" ${money < c.price ? 'disabled' : ''}>사서 하기</button>`));
    }
  }
  const top = el.scrollTop; // 다시 그려도 보던 자리 그대로 (목록이 길다)
  el.innerHTML = h;
  el.scrollTop = top;
  for (const b of el.querySelectorAll('button[data-try]')) b.onclick = () => setTrying(b.dataset.try);
  for (const b of el.querySelectorAll('button[data-buy]')) b.onclick = () => send('clothBuy', [b.dataset.buy, true]);
}

// 내 옷장 (메뉴의 꾸미기 L · 집 옷장): 가진 옷을 자리마다 · 입기 · 벗기 (어디서나)
// 탭: 옷이 있는 자리만, 한 번에 한 자리 (tab 이 없거나 빈 자리면 첫 자리) · setTab(자리) · close: ✕ 닫기
export function renderWardrobe(el, { own, look, send, orig = {}, tab, setTab, close }) {
  const slots = Object.keys(SLOTS).filter((slot) => orig[slot] || own.some((id) => CLOTH_BY_ID[id]?.slot === slot));
  if (!slots.includes(tab)) tab = slots[0];
  let h = `<h3>내 옷장 <button type="button" class="cloth-x" data-close aria-label="닫기">${ICO.x}</button></h3>`;
  if (!slots.length) h += '<p class="inv-help">아직 옷이 없어요.<br>옷가게에서 옷을 사면 여기에 모여요.<br>산 옷은 어디서나 갈아입을 수 있어요</p>';
  else h += '<p class="inv-help">산 옷은 어디서나 갈아입어요.<br>새 옷은 옷가게·소품샵에서 사요</p>'
    + `<div class="shop-tabs look-tabs cloth-tabs">${slots.map((slot) => `<button type="button" data-tab="${slot}" class="${slot === tab ? 'on' : ''}" title="${SLOTS[slot].name}">${ICON[slot]}<br>${SLOTS[slot].name}</button>`).join('')}</div>`;
  for (const [slot, s] of Object.entries(SLOTS)) {
    const mine = own.filter((id) => CLOTH_BY_ID[id]?.slot === slot);
    if (slot !== tab) continue;
    const worn = wornId(look, slot, own);
    const origOn = !worn && wearingOrig(look, slot, orig);
    h += `<p class="cloth-slot">${s.name}${worn ? ` <button type="button" data-off="${slot}">벗기</button>` : ''}</p>`;
    // 원래 옷: 처음 사서 입을 때 입고 있던 옷
    if (orig[slot]) h += `<div class="cloth-row"><span>${ICON[slot]} <b>원래 입던 ${s.name}</b></span><span class="btns">${origOn ? '<button type="button" disabled>입는 중</button>' : `<button type="button" data-orig="${slot}">입기</button>`}</span></div>`;
    const groups = new Set();
    for (const id of mine) {
      const c = CLOTH_BY_ID[id];
      if (!c.group) { h += row(c, worn === id ? '<button type="button" disabled>입는 중</button>' : `<button type="button" data-wear="${id}">입기</button>`); continue; }
      if (groups.has(c.group)) continue;
      // 색이 여러 가지인 옷 (티라노 꼬리): 한 줄에 색 단추 · 얻은 색만 열린다
      groups.add(c.group);
      const all = CLOTHES.filter((x) => x.group === c.group), on = all.find((x) => x.id === worn);
      h += `<div class="cloth-row cloth-group"><span><b>${esc(c.group)}</b>${on ? ` <small>${esc(on.color[0])} 입는 중</small>` : ''}</span><span class="btns">${all.map((x) => {
        const have = own.includes(x.id);
        return `<button type="button" class="cloth-color${x.id === worn ? ' on' : ''}" ${have ? `data-wear="${x.id}"` : 'disabled'} title="${have ? `${esc(x.color[0])} 꼬리 입기` : `${esc(x.color[0])}: 아직 얻지 못했어요`}" aria-label="${esc(x.color[0])}${have ? '' : ' (잠김)'}"><i style="background:${esc(x.color[1])}"></i>${have ? '' : ('<b>' + ei('🔒') + '</b>')}</button>`;
      }).join('')}</span></div>`;
    }
  }
  el.innerHTML = h;
  el.querySelector('button[data-close]').onclick = close;
  for (const b of el.querySelectorAll('button[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
  for (const b of el.querySelectorAll('button[data-wear]')) b.onclick = () => { const c = CLOTH_BY_ID[b.dataset.wear]; send('clothWear', [c.slot, c.id]); };
  for (const b of el.querySelectorAll('button[data-orig]')) b.onclick = () => send('clothWear', [b.dataset.orig, ORIG]);
  for (const b of el.querySelectorAll('button[data-off]')) b.onclick = () => send('clothWear', [b.dataset.off, null]);
}
