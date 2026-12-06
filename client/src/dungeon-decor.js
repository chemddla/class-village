// 들판 던전 꾸밈 (화면): 구역마다 생김새가 다르게 — 입구 마당 · 숲길 고사리와 큰 통나무 · 버섯 골짜기 큰 버섯 · 개울가 물줄기와 갈대 ·
// 꿀나무 언덕 꿀나무와 벌집 · 곰굴 바위 굴. 빈터 가장자리에는 돌·덤불·풀을 두르고, 빈터 안에는 밟고 지나가는 낮은 풀·꽃·자갈만 흩는다
// (부딪힘은 없다: 큰 것은 빈터 바깥 숲 쪽에만, 다니는 길목 입구 앞은 비운다). 칸마다 한 덩어리로 합쳐 그린다 (dungeon.js buildSlot)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DG, DG_ZONES, DG_LINKS, DG_MOBS, DG_BOSS, DG_EXIT, dungeonBlocked } from '../../shared/dungeon.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { propParts, stoneGeometry, shadeFacets } from './props.js';

const ni = (g) => (g.index ? g.toNonIndexed() : g);
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ROCKS = [0xb3ab9c, 0xa39b8b, 0xc2bba9];
const GRASS = [0x6fa44a, 0x7fb556, 0x5f9640];
const FLOWERS = [0xffffff, 0xfff1a0, 0xffc2d4, 0xd9c6ff];
const MOSS = [0x7fae5a, 0x6f9e4f];

export function buildDecor(group, sx, openness) {
  const rand = seeded(1205);
  const props = [];
  const parts = [];
  const small = []; // 풀·꽃·자갈·물처럼 작거나 납작한 것: 윤곽선 없이 (삼각형 수를 절반으로)
  // 칸 가운데에서 잰 자리(lx, lz)에 놓기 (line: 윤곽선을 그릴지)
  const put = (geo, lx, y, lz, c, line = true) => { (line ? parts : small).push(paint(ni(geo).translate(sx + lx, y, DG.z + lz), c)); };
  const prop = (kind, lx, lz, s = 1, rot = rand() * 6.28) => props.push({ kind, x: sx + lx, z: DG.z + lz, rot, s });
  const walkNear = (lx, lz, r) => !dungeonBlocked(sx + lx, DG.z + lz, r); // 이만큼 둘레에 다니는 곳이 있음
  const onPath = (lx, lz, m = 1) => openness(lx, lz).path > -m; // 흙길(길목·빈터를 지나는 길) 가까이
  const nearSpot = (lx, lz) => Math.hypot(lx - DG_EXIT.dx, lz - DG_EXIT.dz) < 3 || Math.hypot(lx - DG_MOBS[DG_BOSS].dx, lz - DG_MOBS[DG_BOSS].dz) < 2;
  const tuft = (lx, lz, s = 1, c = GRASS[Math.floor(rand() * 3)]) => { // 풀 한 포기: 가는 잎 셋
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + rand();
      put(new THREE.ConeGeometry(0.045 * s, 0.32 * s, 4).rotateZ(0.35).rotateY(a), lx + Math.cos(a) * 0.04 * s, 0.14 * s, lz + Math.sin(a) * 0.04 * s, c, false);
    }
  };
  const pickFlower = () => FLOWERS[Math.floor(rand() * FLOWERS.length)];
  const flower = (lx, lz, c = pickFlower()) => {
    const h = 0.12 + rand() * 0.08;
    put(new THREE.CylinderGeometry(0.012, 0.012, h, 3, 1, true), lx, h / 2, lz, 0x6fa44a, false);
    put(new THREE.IcosahedronGeometry(0.05 + rand() * 0.025, 0), lx, h + 0.01, lz, c, false);
  };
  // 무리 짓기: 한가운데 가까울수록 빽빽하게 (풀·꽃은 고르게 흩어져 자라지 않고 몇 군데 몰려 난다)
  const clump = (lx, lz, r, n, fn) => { for (let k = 0; k < n; k++) { const a = rand() * 6.28, d = Math.pow(rand(), 1.6) * r; fn(lx + Math.cos(a) * d, lz + Math.sin(a) * d, k); } };
  const flowerPatch = (lx, lz, r = 0.6, n = 5 + Math.floor(rand() * 5), c = pickFlower()) => clump(lx, lz, r, n, (x, z) => { if (!onPath(x, z, 0.9) && !nearSpot(x, z)) flower(x, z, c); });
  const grassClump = (lx, lz, r = 0.5, n = 4 + Math.floor(rand() * 5), s = 1) => clump(lx, lz, r, n, (x, z) => { if (!onPath(x, z, 0.9) && !nearSpot(x, z)) tuft(x, z, s * (0.75 + rand() * 0.5)); });
  // 돌: 땅에 반쯤 묻히고, 큰 돌은 위에 이끼가 얹히기도
  const rock = (lx, lz, r, seed) => {
    (r < 0.2 ? small : parts).push(shadeFacets(paint(stoneGeometry(r, seed).scale(1, 0.62 + (seed % 5) * 0.06, 1).rotateY(seed).translate(sx + lx, r * 0.08, DG.z + lz), ROCKS[seed % 3]), seed));
    if (r > 0.34 && seed % 3 !== 0) put(new THREE.SphereGeometry(r * 0.62, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 0.9).rotateY(seed), lx - r * 0.1, r * 0.42, lz + r * 0.05, MOSS[seed % 2]);
  };
  const fern = (lx, lz, s = 1) => { // 고사리: 바닥에서 비스듬히 퍼진 길쭉한 잎
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + rand() * 0.4;
      put(new THREE.SphereGeometry(0.12 * s, 6, 4).scale(0.6, 0.25, 3.2).rotateX(-0.5).translate(0, 0.18 * s, 0.32 * s).rotateY(a), lx, 0.02, lz, k % 2 ? 0x5f9a44 : 0x6fae4c);
    }
  };

  // ── 모든 구역: 빈터 가장자리 (바깥 숲 쪽엔 돌·덤불·고사리, 안쪽 띠엔 풀·꽃·자갈) + 빈터 안에 낮은 풀 몇 포기 ──
  DG_ZONES.forEach((zn, g) => {
    const n = Math.round(zn.r * 2.4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand() * 0.25;
      const out = 0.3 + rand() * 1.5;
      const lx = zn.dx + Math.sin(a) * (zn.r + out), lz = zn.dz + Math.cos(a) * (zn.r + out);
      if (walkNear(lx, lz, 1.0)) continue; // 길목 입구 앞은 비움
      const k = rand();
      if (k < 0.35) rock(lx, lz, 0.3 + rand() * 0.45, i + g * 40);
      else if (k < 0.6) prop('bush', lx, lz, 0.7 + rand() * 0.5);
      else if (k < 0.8) fern(lx, lz, 0.9 + rand() * 0.5);
      else for (let j = 0; j < 4; j++) tuft(lx + (rand() - 0.5) * 0.8, lz + (rand() - 0.5) * 0.8, 1.3);
    }
    for (let i = 0; i < n * 0.95; i++) { // 빈터 안쪽 가장자리 띠: 풀 무더기 · 한 가지 색 꽃 무리 · 자갈 두어 개
      const a = rand() * Math.PI * 2;
      const d = zn.r - 0.4 - rand() * 1.6;
      const lx = zn.dx + Math.sin(a) * d, lz = zn.dz + Math.cos(a) * d;
      if (onPath(lx, lz, 1.2) || nearSpot(lx, lz)) continue;
      const k = rand();
      if (k < 0.55) grassClump(lx, lz, 0.35 + rand() * 0.4, 3 + Math.floor(rand() * 6));
      else if (k < 0.85) { flowerPatch(lx, lz, 0.4 + rand() * 0.4); if (rand() < 0.6) grassClump(lx + 0.3, lz - 0.2, 0.3, 3); }
      else clump(lx, lz, 0.3, 1 + Math.floor(rand() * 3), (x, z, j) => rock(x, z, 0.07 + rand() * 0.1, 900 + i * 4 + j));
    }
    for (let i = 0; i < zn.r * zn.r * 0.09; i++) { // 빈터 안: 밟히고 남은 풀 몇 무더기
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * (zn.r - 1.5);
      const lx = zn.dx + Math.sin(a) * d, lz = zn.dz + Math.cos(a) * d;
      if (onPath(lx, lz, 0.8) || nearSpot(lx, lz)) continue;
      if (rand() < 0.8) grassClump(lx, lz, 0.3, 2 + Math.floor(rand() * 3), 0.7); else flowerPatch(lx, lz, 0.3, 3);
    }
  });
  // 구역 가장자리 바깥 자리 (a: 북쪽 = π, 동쪽 = π/2)
  const rim = (g, a, out) => { const zn = DG_ZONES[g]; return [zn.dx + Math.sin(a) * (zn.r + out), zn.dz + Math.cos(a) * (zn.r + out)]; };

  // ── 0 입구: 숲길 쪽을 가리키는 나무 팻말 · 통나무 의자 · 포탈 둘레 꽃밭 ──
  {
    const zn = DG_ZONES[0];
    const L = DG_LINKS[0];
    const px = zn.dx + 2.4, pz = zn.dz - 4.2;
    put(new THREE.CylinderGeometry(0.07, 0.09, 1.6, 7), px, 0.8, pz, 0x8a5f36);
    const arrow = new THREE.Shape();
    arrow.moveTo(-0.55, -0.17); arrow.lineTo(0.35, -0.17); arrow.lineTo(0.6, 0); arrow.lineTo(0.35, 0.17); arrow.lineTo(-0.55, 0.17); arrow.lineTo(-0.55, -0.17);
    put(new THREE.ExtrudeGeometry(arrow, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035).rotateY(L.rot - Math.PI / 2), px, 1.35, pz, 0xc8925a); // 화살표가 숲길 쪽
    put(new THREE.SphereGeometry(0.16, 8, 5).scale(1.6, 0.6, 1.2), px, 1.6, pz, 0x7fae4f); // 팻말 위 이끼
    prop('log', zn.dx + 5.4, zn.dz - 0.5, 0.8, 0.2);
    prop('stump', zn.dx - 5.2, zn.dz + 1.5, 0.9);
    for (const [a, d] of [[1.3, 2.3], [2.2, 1.9], [-1.5, 2.6], [-2.5, 2.0]]) { // 나가는 포탈 양옆·뒤에 꽃 무리 몇 개 (앞 = 던전 쪽은 비움)
      const lx = DG_EXIT.dx + Math.sin(a) * d, lz = DG_EXIT.dz + Math.cos(a) * d * 0.6;
      if (lz < DG_EXIT.dz - 0.6) continue;
      flowerPatch(lx, lz, 0.5 + rand() * 0.3, 5 + Math.floor(rand() * 4));
      grassClump(lx + 0.4, lz + 0.2, 0.35, 3);
    }
  }
  // ── 1 숲길: 큰 쓰러진 통나무 · 고사리 무더기 · 그루터기 ──
  {
    const [lx, lz] = rim(1, -1.3, 0.4);
    prop('log', lx, lz, 1.7, 1.2);
    for (const [a, out] of [[-0.6, 0.2], [-2.3, 0.3], [0.9, 0.5], [2.6, 0.2], [1.8, 0.4]]) { const [x, z] = rim(1, a, out); if (!walkNear(x, z, 1)) { fern(x, z, 1.5); fern(x + 0.7, z + 0.4, 1.1); } }
    for (const a of [0.3, -2.8]) { const [x, z] = rim(1, a, 0.3); if (!walkNear(x, z, 1)) prop('stump', x, z, 1.2); }
  }
  // ── 2 버섯 골짜기: 사람 키보다 큰 버섯 · 작은 버섯 무리 · 빈터에 버섯 고리 ──
  {
    const zn = DG_ZONES[2];
    const giant = (lx, lz, h, r, cap, spots) => { // 줄기가 살짝 기울고 갓도 따라 기운다 (꼿꼿이 선 버섯은 장난감 같다)
      const lean = new THREE.Euler((rand() - 0.5) * 0.22, rand() * 6.28, (rand() - 0.5) * 0.22, 'YXZ');
      const tilt = (g) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(lean));
      put(tilt(new THREE.CylinderGeometry(r * 0.18, r * 0.28, h, 10).translate(0, h / 2, 0).scale(1, 1, 0.92)), lx, 0, lz, 0xece2cc);
      put(tilt(new THREE.SphereGeometry(r, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55 + rand() * 0.12, 1).translate(0, h - 0.05, 0)), lx, 0, lz, cap);
      put(tilt(new THREE.CircleGeometry(r * 0.96, 18).rotateX(Math.PI / 2).translate(0, h - 0.04, 0)), lx, 0, lz, 0xdccfb2); // 갓 밑
      if (spots) for (let k = 0; k < 6; k++) { // 옅은 점 (빨간 갓에만)
        const a = k * 2.4 + lx, e = 0.35 + (k % 3) * 0.28;
        put(tilt(new THREE.SphereGeometry(r * (0.07 + (k % 3) * 0.02), 6, 4).scale(1, 0.4, 1).translate(Math.cos(a) * Math.sin(e) * r, h - 0.05 + Math.cos(e) * r * 0.58, Math.sin(a) * Math.sin(e) * r)), lx, 0, lz, 0xf3e8d6);
      }
      put(new THREE.CircleGeometry(r * 0.55, 12).rotateX(-Math.PI / 2), lx, 0.015, lz, 0x6f8f4a); // 밑동 그늘진 땅
      for (let k = 0; k < 2 + Math.floor(rand() * 3); k++) { const a = rand() * 6.28, d = r * (0.35 + rand() * 0.35); prop('mushroom', lx + Math.cos(a) * d, lz + Math.sin(a) * d, 0.5 + rand() * 0.45); } // 밑동 둘레 작은 버섯
    };
    [[1.2, 0.5, 2.6, 1.4, 0xc95a46, 1], [-1.9, 0.6, 2.0, 1.1, 0xa8835c, 0], [2.3, 0.9, 1.7, 0.95, 0xb99a72, 0], [-0.2, 0.7, 2.3, 1.25, 0xc95a46, 1], [-2.9, 0.4, 1.4, 0.8, 0xb8664c, 1], [1.75, 0.6, 2.2, 1.15, 0xa8835c, 0]].forEach(([a, out, h, r, c, spots]) => {
      const [x, z] = rim(2, a, out);
      if (!walkNear(x, z, 1.4)) giant(x, z, h * 1.3, r * 1.3, c, spots);
    });
    for (let i = 0; i < 5; i++) { // 작은 버섯 무리: 가장자리 안쪽 띠에 두세 개씩 몰려서
      const a = rand() * Math.PI * 2, d = zn.r - 0.6 - rand() * 1.2;
      const x = zn.dx + Math.sin(a) * d, z = zn.dz + Math.cos(a) * d;
      clump(x, z, 0.45, 2 + Math.floor(rand() * 3), (mx, mz) => { if (!onPath(mx, mz, 1.2)) prop('mushroom', mx, mz, 0.6 + rand() * 0.8); });
    }
    const [rx, rz] = [zn.dx - 4.5, zn.dz + 3.5]; // 버섯 고리 (요정 고리): 둥글지만 반지름·간격이 들쭉날쭉하고 한쪽이 비었다
    for (let k = 0; k < 13; k++) {
      if (k === 4 || k === 5 || rand() < 0.15) continue;
      const a = (k / 13) * Math.PI * 2 + (rand() - 0.5) * 0.3, d = 1.8 + (rand() - 0.5) * 0.45;
      const x = rx + Math.sin(a) * d, z = rz + Math.cos(a) * d;
      if (!onPath(x, z, 0.8)) prop('mushroom', x, z, 0.6 + rand() * 0.35, a);
    }
  }
  // ── 3 개울가: 빈터를 비스듬히 가로지르는 얕은 물줄기 (밟고 지나감) · 모래 물가 · 징검돌 · 갈대 · 연잎 ──
  {
    const zn = DG_ZONES[3];
    const bx = zn.dx, bz = zn.dz + 1, ang = 0.35;
    const len = zn.r * 2 + 6;
    // 땅이 둥글게 휘어 그려지므로 판을 잘게 나눈다 (꼭짓점이 양 끝에만 있으면 가운데가 땅 아래로 묻혀 물이 안 보였다)
    const wave = (t) => Math.sin(t * 0.28) * 0.9 + Math.sin(t * 0.61 + 1) * 0.35; // 물줄기가 굽이치는 양 (물줄기를 따라 잰 길이 t)
    const hw = (t) => 1.05 + Math.sin(t * 0.42 + 2) * 0.3 + Math.sin(t * 1.3) * 0.12; // 물 너비의 절반: 좁아졌다 넓어졌다
    const edge = (t, k) => Math.sin(t * 3.1 + k) * 0.06 + Math.sin(t * 7.3 + k * 2) * 0.03; // 물가 선의 잔 굴곡
    // 물줄기를 따라가는 띠: 안쪽 선 a(t) ~ 바깥 선 b(t) (물줄기 가운데에서 옆으로 잰 거리)
    const ribbon = (a, b, y, c) => {
      const g = new THREE.PlaneGeometry(len, 1, Math.round(len * 2), 1).rotateX(-Math.PI / 2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const t = pos.getX(i), u = pos.getZ(i) + 0.5; pos.setZ(i, wave(t) + a(t) + (b(t) - a(t)) * u); }
      put(g.rotateY(ang), bx, y, bz, c, false);
    };
    for (const sd of [-1, 1]) { // 물가: 젖은 흙 → 모래빛이 풀밭으로 옅어지게 (너비도 들쭉날쭉)
      const wet = (t) => sd * (hw(t) + edge(t, sd) - 0.05), dry = (t) => sd * (hw(t) + 0.3 + Math.max(0, Math.sin(t * 0.7 + sd * 2)) * 0.35 + edge(t, sd + 3) * 2);
      const damp = (t) => sd * (hw(t) + 0.12 + edge(t, sd + 5));
      const band = (p, q, y, c) => (sd > 0 ? ribbon(p, q, y, c) : ribbon(q, p, y, c)); // 띠 앞뒤가 뒤집히면 위에서 안 보이므로 늘 작은 쪽 → 큰 쪽
      band(wet, dry, 0.011, 0xc8bf95);
      band(wet, damp, 0.013, 0xa59a74);
    }
    ribbon((t) => -hw(t) - edge(t, -1), (t) => hw(t) + edge(t, 1), 0.022, 0x88c4d6); // 물
    ribbon((t) => -hw(t) * 0.55, (t) => hw(t) * 0.55, 0.024, 0x7bb8cf); // 가운데 깊은 곳은 조금 짙게
    ribbon((t) => Math.sin(t * 0.9) * 0.3 - 0.06, (t) => Math.sin(t * 0.9) * 0.3 + 0.06, 0.026, 0x9ccfe0); // 가는 물살 한 줄
    const along = (t, side) => { side += wave(t); return [bx + Math.cos(ang) * t + Math.sin(ang) * side, bz - Math.sin(ang) * t + Math.cos(ang) * side]; };
    let st = -len * 0.36; // 징검돌: 크기·간격·줄이 조금씩 어긋나게
    while (st < len * 0.36) {
      const r = 0.24 + rand() * 0.14;
      const [x, z] = along(st, (rand() - 0.5) * 0.5);
      put(new THREE.CylinderGeometry(r, r * 1.12, 0.09, 8).scale(1, 1, 0.7 + rand() * 0.3).rotateY(rand() * 3), x, 0.04, z, [0xcfc8b8, 0xbfb7a6, 0xd8d2c4][Math.floor(rand() * 3)]);
      st += 1.2 + rand() * 1.1;
    }
    for (let i = 0; i < 16; i++) { // 물가 자갈: 몇 군데 몰려서
      const t = (rand() - 0.5) * len * 0.9, sd = rand() < 0.5 ? -1 : 1;
      clump(...along(t, sd * (hw(t) + 0.15)), 0.35, 2 + Math.floor(rand() * 3), (x, z, j) => rock(x, z, 0.06 + rand() * 0.1, 500 + i * 4 + j));
    }
    const reeds = (x, z) => { // 갈대 한 무리: 가는 줄기 + 갈색 이삭
      const n = 4 + Math.floor(rand() * 5);
      for (let k = 0; k < n; k++) {
        const ox = (rand() - 0.5) * 0.6, oz = (rand() - 0.5) * 0.6, h = 0.6 + rand() * 0.6;
        put(new THREE.CylinderGeometry(0.015, 0.02, h, 4).rotateZ((rand() - 0.5) * 0.25), x + ox, h / 2, z + oz, 0x7a9e4a);
        if (rand() < 0.5) put(new THREE.CapsuleGeometry(0.035, 0.14, 2, 5), x + ox, h + 0.02, z + oz, 0x7a4a2a);
      }
    };
    for (const [t, sd] of [[-0.46, -1], [-0.33, 1], [-0.27, 1], [0.3, -1], [0.47, 1], [0.12, 1]]) { const tt = t * len; const [x, z] = along(tt, sd * (hw(tt) + 0.25)); if (!onPath(x, z, 0.8)) reeds(x, z); }
    for (const [t, d] of [[-0.38, -0.55], [-0.36, -0.75], [0.12, 0.6], [0.4, -0.5], [0.42, -0.2]]) { const tt = t * len; const [x, z] = along(tt, d * hw(tt)); put(new THREE.CircleGeometry(0.16 + rand() * 0.1, 10, rand() * 6, Math.PI * 1.8).rotateX(-Math.PI / 2), x, 0.03, z, 0x5f9a44); } // 연잎: 물가 쪽 잔잔한 곳에
  }
  // ── 4 꿀나무 언덕: 빈터 북동쪽 굵은 꿀나무 (줄기 구멍에서 꿀이 흘러내림) · 매달린 벌집 · 벌 · 꽃밭 ──
  {
    const zn = DG_ZONES[4];
    const [tx, tz] = rim(4, Math.PI * 0.62, 0.9); // 빈터 동쪽 (위에서 내려다봐도 줄기·벌집이 보이게)
    const face = Math.atan2(zn.dx - tx, zn.dz - tz); // 빈터 가운데 쪽
    const fx = Math.sin(face), fz = Math.cos(face);
    put(new THREE.CylinderGeometry(0.65, 1.0, 4.6, 12), tx, 2.3, tz, 0x9b6c42);
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + 0.3; put(new THREE.CapsuleGeometry(0.16, 0.9, 2, 6).rotateZ(Math.PI / 2 - 0.35).translate(0.95, 0.12, 0).rotateY(a), tx, 0, tz, 0x8a5f36); } // 뿌리
    put(new THREE.SphereGeometry(0.32, 10, 8).scale(1, 1.3, 0.5).rotateY(face), tx + fx * 0.72, 2.3, tz + fz * 0.72, 0x4a2e18); // 줄기 구멍
    put(new THREE.CylinderGeometry(0.1, 0.16, 1.4, 8), tx + fx * 0.8, 1.55, tz + fz * 0.8, 0xd99a34); // 흘러내린 꿀
    put(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8), tx + fx * 1.15, 0.03, tz + fz * 1.15, 0xcf9a3e); // 뿌리 사이에 고인 꿀
    for (const [ox, oy, oz, r] of [[0, 5.4, 0, 2.7], [1.6, 4.8, 0.6, 1.9], [-1.5, 4.9, -0.4, 2.0], [0.3, 6.6, -0.2, 1.7]]) put(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.8, 1), tx + ox, oy, tz + oz, 0x6fae4c);
    // 가지에 매달린 벌집 둘 + 벌
    for (const [side, h] of [[1, 3.6], [-1, 3.9]]) {
      const bx = tx + fz * 1.6 * side + fx * 0.6, bz = tz - fx * 1.6 * side + fz * 0.6;
      put(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 5).rotateZ(Math.PI / 2).rotateY(face + Math.PI / 2), (tx + bx) / 2, h + 0.75, (tz + bz) / 2, 0x8a5f36);
      put(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 4), bx, h + 0.6, bz, 0x8a5f36);
      put(new THREE.SphereGeometry(0.4, 12, 10).scale(1, 1.25, 1), bx, h, bz, 0xe0a63a);
      for (const y of [-0.2, 0.05, 0.3]) put(new THREE.TorusGeometry(0.38 - Math.abs(y) * 0.35, 0.035, 5, 16).rotateX(Math.PI / 2), bx, h + y, bz, 0xb9792a);
      put(new THREE.CircleGeometry(0.09, 10).rotateY(face), bx + fx * 0.39, h - 0.25, bz + fz * 0.39, 0x3a2412);
      for (let k = 0; k < 4; k++) { const a = k * 1.6 + side; put(new THREE.SphereGeometry(0.06, 6, 4).scale(1.3, 1, 1), bx + Math.cos(a) * 0.75, h + 0.2 + (k % 2) * 0.3, bz + Math.sin(a) * 0.75, 0xffd23f); }
    }
    for (let i = 0; i < 6; i++) { // 꿀나무 둘레: 벌이 찾아오는 꽃 무리 (한 무리에 한 색)
      const a = face + (rand() - 0.5) * 2.4, d = 2.2 + rand() * 2.6;
      flowerPatch(tx + Math.sin(a) * d, tz + Math.cos(a) * d, 0.45 + rand() * 0.35, 5 + Math.floor(rand() * 5));
    }
  }
  buildCave(parts, sx);
  if (props.length) group.add(addOutline(new THREE.Mesh(mergeGeometries(props.flatMap(propParts)), vertexColorToon), 0.02));
  group.add(addOutline(new THREE.Mesh(mergeGeometries(parts.map(ni)), vertexColorToon), 0.02));
  group.add(new THREE.Mesh(mergeGeometries(small.map(ni)), vertexColorToon));
}

// 울퉁불퉁한 바위 덩어리: 깎은 면이 보이는 둥근 돌 (같은 자리 꼭짓점은 같이 움직여 면이 벌어지지 않는다)
function lump(r, seed, detail = 1, rough = 0.16) {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const h = Math.sin(x * 12.9898 / r + y * 78.233 / r + z * 37.719 / r + seed) * 43758.5453;
    const k = 1 + ((h - Math.floor(h)) - 0.5) * 2 * rough;
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}
// 곰굴: 보스방 북쪽 끝의 이끼 낀 바위 언덕을 파고든 굴 입구 (양옆·처마 바위). 입구 앞에 쓰러진 꿀단지 하나, 애기곰이 자는 자리에 짚 둥지
// 싸움터(곰굴 빈터, 반지름 r) 안쪽은 비워 둔다: 언덕 앞면은 빈터 가장자리 쯤, 둥지는 납작해 밟고 지나간다
function buildCave(parts, sx) {
  const cave = DG_ZONES.at(-1);
  const X = sx + cave.dx, Z = DG.z + cave.dz; // 곰굴 빈터 가운데
  const ROCK = [0xa39582, 0x958771, 0xb2a58e, 0x8c7f6b];
  const MOSS = [0x7fae5a, 0x8dbb62, 0x6f9e4f];
  const put = (geo, x, y, z, c) => parts.push(paint(geo.translate(X + x, y, Z + z), c));
  // 바위 언덕: 큰 덩어리들이 겹쳐 쌓인 둔덕 (앞줄은 낮게, 뒷줄은 높게) + 꼭대기 이끼
  const hill = [
    [0, 0.2, -16.5, 6, 1.35, 0.85, 0.8], [-6.8, 0, -14.8, 3.6, 1.1, 0.8, 1], [6.9, 0, -15, 3.9, 1.1, 0.75, 1],
    [-3.8, 0.5, -19, 4.8, 1.2, 0.95, 1], [4.2, 0.4, -19.5, 4.8, 1.2, 0.95, 1], [0.3, 3.4, -17.5, 3.4, 1.2, 0.8, 1],
    [-9.8, 0, -16.5, 2.6, 1, 0.7, 1], [10, 0, -16.8, 2.8, 1, 0.7, 1],
  ];
  hill.forEach(([x, y, z, r, a, b, c], i) => {
    put(lump(r, i * 3.1, 1, 0.12).scale(a, b, c), x, y, z, ROCK[i % ROCK.length]);
    if (i !== 1 && i !== 2) put(lump(r * 0.62, i + 9, 1, 0.1).scale(a * 1.05, 0.32, c * 1.05), x + 0.3, y + r * b * 0.86, z - 0.4, MOSS[i % MOSS.length]); // 이끼 모자
  });
  // 굴 입구: 바위 언덕을 파고든 울퉁불퉁한 구멍. 바깥 테두리는 흙빛, 가운데로 갈수록 어두워져 깊어 보인다
  const MZ = -10.9; // 입구 앞면 (빈터 가운데에서 북쪽으로)
  const hole = (w, h, seed) => { // 바닥이 평평하고 위가 들쭉날쭉한 굴 구멍
    const sh = new THREE.Shape();
    sh.moveTo(-w, 0);
    for (let i = 1; i < 14; i++) {
      const a = Math.PI - (i / 14) * Math.PI;
      const k = 1 + Math.sin(i * 2.3 + seed) * 0.07 + Math.sin(i * 5.1 + seed * 2) * 0.04;
      sh.lineTo(Math.cos(a) * w * k, Math.sin(a) * h * k);
    }
    sh.lineTo(w, 0);
    return new THREE.ShapeGeometry(sh);
  };
  put(hole(2.1, 2.2, 1), 0, 0.01, MZ, 0x4a3b2e);
  put(hole(1.65, 1.75, 2), 0.1, 0.01, MZ + 0.01, 0x30261e); // 작은 구멍일수록 어둡게 겹쳐 그려 안쪽이 깊어 보이게
  put(hole(1.15, 1.25, 3), 0.15, 0.01, MZ + 0.02, 0x17120e);
  put(new THREE.CircleGeometry(2.1, 18, 0, Math.PI).rotateX(-Math.PI / 2).scale(1, 1, 0.3), 0, 0.035, MZ, 0x2f251d); // 굴 안 바닥 (풀밭이 비치지 않게)
  put(new THREE.CircleGeometry(2.6, 18, Math.PI, Math.PI).rotateX(-Math.PI / 2).scale(1, 1, 0.5), 0, 0.03, MZ + 0.05, 0x7a6650); // 입구 앞 밟혀 다져진 흙
  // 입구를 감싼 바위: 양옆 덩어리와 위로 툭 튀어나온 처마 바위 (언덕과 같은 돌빛, 꼭대기에만 이끼 조금)
  put(lump(1.55, 51, 1, 0.13).scale(0.9, 1.15, 0.85), -2.75, 0.55, MZ - 0.35, ROCK[1]);
  put(lump(1.75, 52, 1, 0.13).scale(0.95, 1.05, 0.85), 2.95, 0.45, MZ - 0.45, ROCK[0]);
  put(lump(1.5, 53, 1, 0.12).scale(1.75, 0.72, 0.95), 0.2, 2.85, MZ - 0.55, ROCK[2]);
  put(lump(0.9, 54, 1, 0.1).scale(1.6, 0.3, 1), 0.5, 3.55, MZ - 0.7, MOSS[2]);
  // 입구 앞 자갈 몇 개와, 곰이 끌고 나왔다 쓰러뜨린 꿀단지 하나
  [[-1.9, 0.5, 0.22], [1.6, 0.8, 0.18], [-0.6, 1.3, 0.14], [2.4, 0.2, 0.25]].forEach(([x, dz, r], i) => put(lump(r, 60 + i, 0, 0.2).scale(1, 0.6, 1), x, r * 0.3, MZ + dz, ROCK[(i + 1) % 4]));
  const pot = [
    paint(new THREE.SphereGeometry(0.42, 14, 10).scale(1, 0.95, 1), 0xd9893a),
    paint(new THREE.CylinderGeometry(0.27, 0.3, 0.14, 14).translate(0, 0.42, 0), 0xf3e2c0),
    paint(new THREE.TorusGeometry(0.4, 0.035, 6, 20).rotateX(Math.PI / 2).translate(0, 0.12, 0), 0xb86f2c),
  ];
  for (const q of pot) parts.push((q.index ? q.toNonIndexed() : q).scale(0.8, 0.8, 0.8).rotateZ(1.35).rotateY(0.5).translate(X + 3.9, 0.26, Z - 9.4));
  put(new THREE.CircleGeometry(0.45, 16).rotateX(-Math.PI / 2).scale(1.2, 1, 0.7), 3.25, 0.025, -9.1, 0xe9b850); // 흘러나온 꿀
  // 짚 둥지: 애기곰이 꿀단지를 안고 자는 자리 (보스 처음 자리) — 납작해서 밟고 지나간다
  const bed = DG_MOBS[DG_BOSS];
  const bx = bed.dx - cave.dx, bz = bed.dz - cave.dz;
  put(new THREE.CircleGeometry(1.15, 20).rotateX(-Math.PI / 2), bx, 0.03, bz, 0xc9a45f);
  put(new THREE.TorusGeometry(1.1, 0.22, 7, 22).rotateX(Math.PI / 2).scale(1, 0.55, 1), bx, 0.1, bz, 0xdcb86e);
  for (let i = 0; i < 14; i++) { // 삐죽 나온 지푸라기
    const a = (i / 14) * Math.PI * 2 + 0.2;
    put(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4).rotateZ(Math.PI / 2 - 0.35).rotateY(-a), bx + Math.cos(a) * 1.25, 0.12, bz + Math.sin(a) * 1.25, i % 2 ? 0xe8c97f : 0xcfa75a);
  }
  // 언덕 발치의 작은 돌·풀 (빈터 가장자리 바깥)
  for (let i = 0; i < 12; i++) {
    const a = -1.35 + (i / 11) * 2.7;
    const x = Math.sin(a) * (cave.r + 0.6), z = -Math.cos(a) * (cave.r + 0.6) * 0.95;
    if (Math.abs(x) < 3.4) continue; // 굴 입구 앞은 비움
    put(lump(0.28 + (i % 3) * 0.1, 70 + i, 0, 0.2).scale(1, 0.6, 1), x, 0.1, z, ROCK[i % 4]);
    put(new THREE.ConeGeometry(0.12, 0.35, 5), x + 0.4, 0.17, z + 0.3, MOSS[i % 3]); // 풀 한 포기
  }
}

