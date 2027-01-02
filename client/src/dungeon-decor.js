// 들판 던전 꾸밈 (화면): 구역마다 생김새가 다르게 — 입구 마당 · 숲길 고사리와 큰 통나무 · 버섯 골짜기 큰 버섯 · 개울가 물줄기와 갈대 ·
// 꿀나무 언덕 꿀나무와 벌집 · 곰굴 바위 굴. 빈터 가장자리에는 돌·덤불·풀을 두르고, 빈터 안에는 밟고 지나가는 낮은 풀·꽃·자갈만 흩는다
// (부딪힘은 없다: 큰 것은 빈터 바깥 숲 쪽에만, 다니는 길목 입구 앞은 비운다). 칸마다 한 덩어리로 합쳐 그린다 (dungeon.js buildSlot)
import * as THREE from 'three';
import { DG, DG_ZONES, DG_LINKS, DG_MOBS, DG_BOSS, DG_EXIT, DG_DEN, inDen, DG_CREEK, creekWave, creekHalf, dungeonBlocked } from '../../shared/dungeon.js';
import { paint, stoneToon, skinToon, toon, swayToon, addOutline, TREE_LINE, windToon, instancedCells } from './materials.js';
import { roundCanopy, oldTrunk, grained } from './trees.js';
import { seasonLeaves } from './village.js';
import { grassTuft, grassTint, bladed } from './grass.js';
import { propMesh, plantBushes } from './props.js';
import { stoneGeometry, shadeFacets, mergeStones } from './stones.js';
import { mergeSkinned, logGeometry } from './surface.js';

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
const FLOWERS = [0xffffff, 0xfff1a0, 0xffc2d4, 0xd9c6ff];
const MOSS = [0x7fae5a, 0x6f9e4f];

// floorAt(x, z, c): 그 자리 땅 색을 c 에 담는다 (dungeon.js)
export function* buildDecor(group, sx, openness, floorAt) {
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
  const tufts = []; // 풀포기: 모았다가 끝에서 한꺼번에 심는다 (grass.js · 바람에 살랑인다)
  const tuft = (lx, lz, s = 1) => tufts.push({ x: sx + lx, z: DG.z + lz, hue: rand(), s: s * (0.9 + rand() * 0.2), rot: rand() * 6.28, tall: 0.85 + rand() * 0.4 });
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
  // 돌: 땅에 반쯤 묻힌다 (위의 이끼는 돌결이 그린다)
  const rock = (lx, lz, r, seed) => {
    (r < 0.2 ? small : parts).push(shadeFacets(paint(stoneGeometry(r, seed % 40, 0.6, r < 0.2 ? -1 : 1).scale(1, 0.62 + (seed % 5) * 0.06, 1).rotateY(seed).translate(sx + lx, r * 0.08, DG.z + lz), ROCKS[seed % 3]), seed));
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
      if (walkNear(lx, lz, 1.0) || inDen(lx, lz, -1.5)) continue; // 길목 입구 앞 · 곰굴 굴 속은 비움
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

  yield;
  // ── 0 입구: 숲길 쪽을 가리키는 나무 팻말 · 통나무 의자 · 포탈 둘레 꽃밭 ──
  {
    const zn = DG_ZONES[0];
    const L = DG_LINKS[0];
    const px = zn.dx + 2.4, pz = zn.dz - 4.2;
    const arrow = new THREE.Shape();
    arrow.moveTo(-0.55, -0.17); arrow.lineTo(0.35, -0.17); arrow.lineTo(0.6, 0); arrow.lineTo(0.35, 0.17); arrow.lineTo(-0.55, 0.17); arrow.lineTo(-0.55, -0.17);
    const sign = addOutline(new THREE.Mesh(mergeSkinned([logGeometry(0.08, 1.6, 0x8a5f36, { seed: 4, seg: 7, taper: 0.3 }).translate(0, 0.8, 0),
      paint(new THREE.ExtrudeGeometry(arrow, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035).rotateY(L.rot - Math.PI / 2).translate(0, 1.35, 0), 0xc8925a)]), skinToon), 0.02); // 화살표가 숲길 쪽
    sign.position.set(sx + px, 0, DG.z + pz);
    group.add(sign);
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
  yield;
  // ── 1 숲길: 큰 쓰러진 통나무 · 고사리 무더기 · 그루터기 ──
  {
    const [lx, lz] = rim(1, -1.3, 0.4);
    prop('log', lx, lz, 1.7, 1.2);
    for (const [a, out] of [[-0.6, 0.2], [-2.3, 0.3], [0.9, 0.5], [2.6, 0.2], [1.8, 0.4]]) { const [x, z] = rim(1, a, out); if (!walkNear(x, z, 1)) { fern(x, z, 1.5); fern(x + 0.7, z + 0.4, 1.1); } }
    for (const a of [0.3, -2.8]) { const [x, z] = rim(1, a, 0.3); if (!walkNear(x, z, 1)) prop('stump', x, z, 1.2); }
  }
  yield;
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
  yield;
  // ── 3 개울가: 빈터를 비스듬히 가로지르는 물줄기 (들어갈 수 없음, shared/dungeon.js DG_CREEK) · 흙길이 건너는 돌다리 · 모래 물가 · 갈대 · 연잎 ──
  {
    const { ox: bx, oz: bz, ang, len, bridge } = DG_CREEK;
    const nearBridge = (t, m = 0.6) => Math.abs(t - bridge.t) < bridge.half + m;
    // 땅이 둥글게 휘어 그려지므로 판을 잘게 나눈다 (꼭짓점이 양 끝에만 있으면 가운데가 땅 아래로 묻혀 물이 안 보였다)
    const wave = creekWave; // 물줄기가 굽이치는 양 (물줄기를 따라 잰 길이 t)
    const hw = creekHalf; // 물 너비의 절반: 좁아졌다 넓어졌다 (막힘 판정과 같은 모양)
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
    { // 돌다리: 넓적한 판돌을 물 건너로 나란히 깔고, 양 가장자리에 울퉁불퉁한 돌을 낮게 둘렀다 (위로만 건넌다)
      const [cx, cz] = along(bridge.t, 0);
      const S = [Math.sin(ang), Math.cos(ang)], T = [Math.cos(ang), -Math.sin(ang)]; // 건너는 쪽 · 물이 흐르는 쪽
      const at = (sd, dt) => [cx + S[0] * sd + T[0] * dt, cz + S[1] * sd + T[1] * dt];
      const turn = ang - Math.PI / 2; // 상자의 x 축을 건너는 쪽으로
      const span = hw(bridge.t) + 0.75, W = bridge.half;
      const SLAB = [0xc9c1b0, 0xbdb4a2, 0xd3ccbc, 0xb8ae9b];
      const n = Math.round(span * 2 / 0.8);
      for (let i = 0; i < n; i++) { // 판돌
        const sd = -span + (i + 0.5) * (span * 2 / n);
        const [x, z] = at(sd, (rand() - 0.5) * 0.08);
        put(new THREE.BoxGeometry(span * 2 / n - 0.06, 0.16, W * 2 - 0.5 - rand() * 0.12).rotateY(turn + (rand() - 0.5) * 0.06), x, 0.05 + rand() * 0.03, z, SLAB[i % SLAB.length]);
      }
      for (const e of [-1, 1]) { // 양 가장자리 돌 (난간 대신 낮은 돌무더기)
        for (let sd = -span + 0.25, j = 0; sd < span; sd += 0.5 + rand() * 0.12, j++) {
          const r = 0.2 + rand() * 0.07;
          const [x, z] = at(sd, e * (W - 0.18));
          const seed = 700 + j * 2 + (e > 0 ? 1 : 0);
          parts.push(shadeFacets(paint(stoneGeometry(r, seed).scale(1.15, 0.85, 1).rotateY(seed).translate(sx + x, 0.12 + r * 0.45, DG.z + z), ROCKS[seed % 3]), seed));
          if (j % 3 === 1) put(new THREE.SphereGeometry(r * 0.75, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 0.9), x, 0.12 + r * 0.85, z, MOSS[j % 2]); // 이끼
        }
      }
      for (const e of [-1, 1]) for (const k of [-1, 1]) { // 다리 양 끝 물가를 디딘 큰 받침돌
        const [x, z] = at(k * (span - 0.15), e * (W + 0.05));
        rock(x, z, 0.36 + rand() * 0.1, 760 + (e + 1) * 2 + (k + 1));
      }
    }
    for (let i = 0; i < 16; i++) { // 물가 자갈: 몇 군데 몰려서
      const t = (rand() - 0.5) * len * 0.9, sd = rand() < 0.5 ? -1 : 1;
      if (nearBridge(t)) continue;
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
    for (const [t, sd] of [[-0.46, -1], [-0.33, 1], [-0.27, 1], [0.3, -1], [0.47, 1], [0.12, 1]]) { const tt = t * len; const [x, z] = along(tt, sd * (hw(tt) + 0.25)); if (!onPath(x, z, 0.8) && !nearBridge(tt)) reeds(x, z); }
    for (const [t, d] of [[-0.38, -0.55], [-0.36, -0.75], [0.12, 0.6], [0.4, -0.5], [0.42, -0.2]]) { const tt = t * len; if (nearBridge(tt)) continue; const [x, z] = along(tt, d * hw(tt)); put(new THREE.CircleGeometry(0.16 + rand() * 0.1, 10, rand() * 6, Math.PI * 1.8).rotateX(-Math.PI / 2), x, 0.03, z, 0x5f9a44); } // 연잎: 물가 쪽 잔잔한 곳에
  }
  yield;
  // ── 4 꿀나무 언덕: 빈터 북동쪽 굵은 꿀나무 (줄기 구멍에서 꿀이 흘러내림) · 매달린 벌집 · 벌 · 꽃밭 ──
  {
    const zn = DG_ZONES[4];
    const [tx, tz] = rim(4, Math.PI * 0.62, 0.9); // 빈터 동쪽 (위에서 내려다봐도 줄기·벌집이 보이게)
    const face = Math.atan2(zn.dx - tx, zn.dz - tz); // 빈터 가운데 쪽
    const fx = Math.sin(face), fz = Math.cos(face);
    // 줄기는 깊은 숲 고목, 잎은 들판의 둥근 잎과 같은 모양 (trees.js). 잎가지 판이 크기를 읽는 InstancedMesh 로 한 그루만
    const trunk = new THREE.Mesh(oldTrunk(0.85, 4.8).translate(sx + tx, 0, DG.z + tz), grained(toon(0x9b6c42, { vertexColors: true }), 'bark'));
    const bark = (y) => { // 구멍 쪽 줄기 겉면이 가운데에서 얼마나 떨어졌나 (뿌리 쪽은 울퉁불퉁해서 재어 본다)
      const hit = new THREE.Raycaster(new THREE.Vector3(sx + tx + fx * 5, y, DG.z + tz + fz * 5), new THREE.Vector3(-fx, 0, -fz)).intersectObject(trunk, false)[0];
      return hit ? 5 - hit.distance : 0.8;
    };
    const drip = [2.15, 1.7, 1.2, 0.7, 0.3, 0.06].map((y) => new THREE.Vector3(fx * (bark(y) + 0.03), y, fz * (bark(y) + 0.03)));
    const foot = bark(0.06) + 0.35;
    group.add(addOutline(trunk, TREE_LINE.trunk));
    const crown = new THREE.InstancedMesh(roundCanopy(31), seasonLeaves(swayToon(0xffffff, { vertexColors: true })), 1);
    crown.setMatrixAt(0, new THREE.Matrix4().makeScale(2.3, 2.2, 2.3).setPosition(sx + tx, 0.9, DG.z + tz));
    crown.setColorAt(0, new THREE.Color().setHSL(0.25, 0.52, 0.48));
    crown.frustumCulled = false; // 한 그루뿐이라 둥근 지평선만큼 내려간 자리를 따로 재지 않는다
    group.add(addOutline(crown, TREE_LINE.leaf, { sway: true }));
    put(new THREE.SphereGeometry(0.32, 10, 8).scale(1, 1.3, 0.5).rotateY(face), tx + fx * 0.72, 2.3, tz + fz * 0.72, 0x4a2e18); // 줄기 구멍
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(drip), 10, 0.12, 6), tx, 0, tz, 0xd99a34); // 줄기 겉면을 타고 흘러내린 꿀
    put(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8), tx + fx * foot, 0.03, tz + fz * foot, 0xcf9a3e); // 뿌리 앞에 고인 꿀
    // 가지에 매달린 벌집 둘 + 벌
    for (const [side, h] of [[1, 2.9], [-1, 3.1]]) { // 잎 밑으로 내려오게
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
  buildCave(parts, sx, small, tufts);
  yield;
  plantBushes(group, props.filter((o) => o.kind === 'bush'), { cell: 20 });
  const hard = props.filter((o) => o.kind !== 'bush');
  if (hard.length) group.add(addOutline(propMesh(hard), 0.02));
  yield;
  group.add(addOutline(new THREE.Mesh(mergeStones(parts), stoneToon), 0.02));
  group.add(new THREE.Mesh(mergeStones(small), stoneToon));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const geo = grassTuft('low'), mat = bladed(windToon(0xffffff, { vertexColors: true }));
  instancedCells(group, tufts, (n) => new THREE.InstancedMesh(geo, mat, n), (mesh, j, i) => {
    const t = tufts[i];
    mesh.setMatrixAt(j, m.compose(p.set(t.x, 0, t.z), q.setFromAxisAngle(Y, t.rot), s.set(t.s, t.s * t.tall, t.s)));
    mesh.setColorAt(j, grassTint(floorAt(t.x, t.z, col), t.hue));
  }, { tall: 0, lo: grassTuft('low', true), near: 8 });
}

// 바위 덩어리 (stones.js). detail 0 은 자갈. 쌓은 사이로 굴 속이 비치지 않게 조금 크게 깎는다
const lump = (r, seed, detail = 1) => stoneGeometry(r * 1.08, Math.round(seed * 10) % 97, 0, detail ? (r > 1 ? 2 : 1) : -1);
// 곰굴: 보스방 북쪽 끝의 이끼 낀 바위 언덕을 파고든 굴 입구 (양옆·처마 바위). 입구 앞에 쓰러진 꿀단지 하나, 애기곰이 자는 자리에 짚 둥지
// 싸움터(곰굴 빈터, 반지름 r) 안쪽은 비워 둔다: 언덕 앞면은 빈터 가장자리 쯤, 둥지는 납작해 밟고 지나간다
function buildCave(parts, sx, small, tufts) {
  const cave = DG_ZONES.at(-1);
  const X = sx + cave.dx, Z = DG.z + cave.dz; // 곰굴 빈터 가운데
  const ROCK = [0xa39582, 0x958771, 0xb2a58e, 0x8c7f6b];
  const MOSS = [0x7fae5a, 0x8dbb62, 0x6f9e4f];
  const put = (geo, x, y, z, c) => { const g = paint(geo.translate(X + x, y, Z + z), c); parts.push(g.userData.stone ? shadeFacets(g, parts.length) : g); };
  // 바위 언덕: 큰 덩어리들이 겹쳐 쌓인 둔덕 (앞줄은 낮게, 뒷줄은 높게) + 꼭대기 이끼
  const hill = [
    [0, 0.2, -19.4, 6, 1.35, 0.85, 0.8], [-6.8, 0, -14.8, 3.6, 1.1, 0.8, 1], [6.9, 0, -15, 3.9, 1.1, 0.75, 1],
    [-3.8, 0.5, -19, 4.8, 1.2, 0.95, 1], [4.2, 0.4, -19.5, 4.8, 1.2, 0.95, 1], [0.3, 3.6, -17.8, 3.4, 1.2, 0.8, 1],
    [-9.8, 0, -16.5, 2.6, 1, 0.7, 1], [10, 0, -16.8, 2.8, 1, 0.7, 1],
  ];
  hill.forEach(([x, y, z, r, a, b, c], i) => {
    put(lump(r, i * 3.1, 1).scale(a, b, c), x, y, z, ROCK[i % ROCK.length]);
    if (i !== 1 && i !== 2) put(lump(r * 0.62, i + 9, 1).scale(a * 1.05, 0.32, c * 1.05), x + 0.3, y + r * b * 0.86, z - 0.4, MOSS[i % MOSS.length]); // 이끼 모자
  });
  // 굴 입구: 바위 언덕을 파고든 울퉁불퉁한 구멍. 바깥 테두리는 흙빛, 가운데로 갈수록 어두워져 깊어 보인다
  const MZ = DG_DEN.mz; // 입구 앞면 (빈터 가운데에서 북쪽으로)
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
  // 굴 속: 안쪽 면이 보이도록 뒤집은 반원통 (벽·천장)을 울퉁불퉁 비틀고 + 막다른 뒷벽 + 바닥. 입구는 바위빛, 안으로 갈수록 어둡다
  const DEPTH = -(DG_DEN.z - DG_DEN.hd - MZ) + 0.3; // 입구에서 뒷벽까지
  const bump = (x, y, z, k) => { const h = Math.sin(x * 3.1 + y * 5.7 + z * 2.3 + k) * 43758.5453; return h - Math.floor(h) - 0.5; };
  const shell = new THREE.CylinderGeometry(2.0, 2.55, DEPTH, 18, 5, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(-1, 1.15, 1); // x 를 뒤집어 안쪽 면이 앞면이 되게
  const sp = shell.attributes.position;
  for (let i = 0; i < sp.count; i++) { // 벽을 안팎으로 들쭉날쭉하게 (땅에 닿은 아래 끝은 높이를 그대로)
    const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
    const k = 1 + bump(Math.round(x * 4), Math.round(y * 4), Math.round(z * 4), 3) * 0.22 + Math.sin(z * 2.1 + y) * 0.05;
    sp.setXYZ(i, x * k, y < 0.05 ? y : y * k, z);
  }
  const shellG = shell.toNonIndexed(); // 깎은 면이 보이게
  const gp = shellG.attributes.position, shellCol = new Float32Array(gp.count * 3), cc = new THREE.Color(), DARK = new THREE.Color(0x1a1511);
  for (let i = 0; i < gp.count; i++) {
    const f = (gp.getZ(i) + DEPTH / 2) / DEPTH; // 1: 입구 · 0: 뒷벽
    cc.set(0x7a6e5c).lerp(DARK, Math.min(1, (1 - f) * 1.35)).multiplyScalar(0.92 + bump(i, 1, 2, 7) * 0.12);
    shellCol.set([cc.r, cc.g, cc.b], i * 3);
  }
  shellG.translate(X, 0, Z + MZ - DEPTH / 2);
  shellG.setAttribute('color', new THREE.BufferAttribute(shellCol, 3));
  shellG.computeVertexNormals();
  parts.push(shellG);
  put(hole(2.0, 2.3, 4), 0, 0, MZ - DEPTH + 0.02, 0x15110d); // 뒷벽
  // 바닥: 굴 안에서 입구 밖까지 이어진 다져진 흙 (가장자리 들쭉날쭉, 밖은 흙빛 · 안은 어둡게)
  const floor = new THREE.RingGeometry(0.001, 1, 30, 5);
  const fp = floor.attributes.position, fz0 = MZ - DEPTH / 2 + 0.5, fhz = DEPTH / 2 + 1.1;
  const floorCol = new Float32Array(fp.count * 3);
  for (let i = 0; i < fp.count; i++) {
    const u = fp.getX(i), v = fp.getY(i), a = Math.atan2(v, u), r = Math.hypot(u, v);
    const edge = 1 + (Math.sin(a * 5 + 1) * 0.07 + Math.sin(a * 11 + 2) * 0.05) * r;
    const x = u * 2.75 * edge, z = fz0 - v * fhz * edge;
    fp.setXYZ(i, x, z, 0);
    const out = THREE.MathUtils.smoothstep(z, MZ - 0.6, MZ + 0.9); // 1: 입구 밖
    cc.set(0x2a211a).lerp(new THREE.Color(0x7c6a55), out).lerp(new THREE.Color(0x8a9a5c), THREE.MathUtils.smoothstep(r, 0.82, 1) * out * 0.5); // 가장자리는 풀빛에 섞임
    floorCol.set([cc.r, cc.g, cc.b], i * 3);
  }
  floor.rotateX(Math.PI / 2).translate(X, 0.022, Z);
  floor.setAttribute('color', new THREE.BufferAttribute(floorCol, 3));
  floor.computeVertexNormals();
  parts.push(floor);
  // 굴 속 벽 밑에 굴러떨어진 돌 몇 개 (안이라 어둡게)
  [[-1.85, -1.5, 0.42, 0x4f4539], [2.0, -2.3, 0.5, 0x3d352c], [-1.4, -2.85, 0.32, 0x2f2822], [1.55, -0.6, 0.26, 0x5e5445]].forEach(([x, dz, r, c], i) => put(lump(r, 90 + i, 1).scale(1.1, 0.6, 1), x, r * 0.2, MZ + dz, c));
  // 굴 위를 덮은 지붕 바위 · 양옆 뒤쪽 벽 바위 (굴 속이 밖에서 비치지 않게)
  put(lump(2.8, 57, 1).scale(1.35, 0.62, 1.05), 0, 4.35, MZ - 2.6, ROCK[0]);
  put(lump(1.6, 58, 1).scale(1.6, 0.3, 1.1), 0.2, 5.25, MZ - 2.7, MOSS[0]);
  for (const e of [-1, 1]) put(lump(1.6, 59 + e, 1).scale(0.9, 1.35, 1.2), e * 3.7, 0.8, MZ - 2.6, ROCK[(e + 1) % 4]);
  // 입구 둘레 바위: 크기가 다른 덩어리가 엇갈려 쌓여 들쭉날쭉한 아치를 이룬다 (왼쪽·오른쪽 생김새가 다르게)
  put(lump(1.5, 51, 1).scale(0.95, 1.3, 0.9), -3.5, 0.7, MZ - 0.5, ROCK[1]); // 왼쪽 큰 바위
  put(lump(0.62, 55, 1).scale(1.15, 0.7, 1), -2.75, 0.18, MZ + 0.55, ROCK[3]); // 그 앞 작은 바위
  put(lump(1.7, 52, 1).scale(1.0, 1.0, 0.85), 3.45, 0.5, MZ - 0.6, ROCK[0]); // 오른쪽 넓은 바위
  put(lump(0.78, 56, 1).scale(1, 0.8, 0.95), 2.65, 0.32, MZ + 0.3, ROCK[2]);
  put(lump(0.3, 62, 0).scale(1, 0.7, 1), 3.35, 0.1, MZ + 1.15, ROCK[1]);
  put(lump(1.2, 53, 1).scale(1.1, 0.9, 0.9), -1.75, 2.65, MZ - 0.4, ROCK[1]); // 아치 왼쪽
  put(lump(1.35, 63, 1).scale(1.4, 0.75, 0.95), 0.15, 3.2, MZ - 0.6, ROCK[2]); // 아치 가운데 (가장 높이)
  put(lump(1.15, 64, 1).scale(1.05, 0.95, 0.9), 1.95, 2.8, MZ - 0.45, ROCK[3]); // 아치 오른쪽
  put(lump(0.85, 54, 1).scale(1.6, 0.3, 1), 0.35, 3.9, MZ - 0.8, MOSS[2]); // 위에 이끼
  put(lump(0.5, 65, 1).scale(1.4, 0.3, 1), 2.1, 3.55, MZ - 0.55, MOSS[0]);
  put(lump(0.55, 66, 1).scale(1.5, 0.35, 1.1), -3.55, 2.35, MZ - 0.6, MOSS[1]);
  // 입구 앞 자갈: 두어 군데 몰려서
  [[-2.1, 0.95, 0.2], [-1.8, 1.2, 0.12], [1.3, 1.65, 0.16], [2.0, 1.05, 0.21], [2.25, 1.3, 0.11], [-0.4, 2.3, 0.1]].forEach(([x, dz, r], i) => put(lump(r, 60 + i, 0).scale(1, 0.6, 1), x, r * 0.25, MZ + dz, ROCK[(i + 1) % 4]));
  const pot = [
    paint(new THREE.SphereGeometry(0.42, 14, 10).scale(1, 0.95, 1), 0xd9893a),
    paint(new THREE.CylinderGeometry(0.27, 0.3, 0.14, 14).translate(0, 0.42, 0), 0xf3e2c0),
    paint(new THREE.TorusGeometry(0.4, 0.035, 6, 20).rotateX(Math.PI / 2).translate(0, 0.12, 0), 0xb86f2c),
  ];
  for (const q of pot) parts.push((q.index ? q.toNonIndexed() : q).scale(0.8, 0.8, 0.8).rotateZ(1.35).rotateY(0.5).translate(X + 3.9, 0.26, Z - 9.4));
  put(new THREE.CircleGeometry(0.36, 12).rotateX(-Math.PI / 2).scale(1.3, 1, 0.7), 3.3, 0.028, -9.1, 0xc99a45); // 흘러나온 꿀
  // 짚 둥지: 애기곰이 꿀단지를 안고 자는 자리 (보스 처음 자리) — 납작해서 밟고 지나간다
  const bed = DG_MOBS[DG_BOSS];
  const bx = bed.dx - cave.dx, bz = bed.dz - cave.dz;
  // 둥근 고리가 아니라 짚 뭉치를 둘러 쌓은 낮은 더미: 뭉치마다 크기·높이가 다르고, 지푸라기는 아무렇게나 얽혀 둘레를 따라 눕는다
  const STRAW = [0xd6b06a, 0xc79e58, 0xe0bf7c, 0xbf9450];
  let sr = 31; const r01 = () => { sr = (sr * 16807) % 2147483647; return sr / 2147483647; };
  put(new THREE.IcosahedronGeometry(1, 1).scale(1, 0.12, 0.9), bx, 0.02, bz, 0xb48e55); // 바닥에 깔린 눌린 짚
  for (let i = 0; i < 11; i++) { // 테두리 짚 뭉치
    const a = (i / 11) * Math.PI * 2 + (r01() - 0.5) * 0.35, d = 0.82 + (r01() - 0.5) * 0.16, r = 0.26 + r01() * 0.12;
    put(new THREE.IcosahedronGeometry(r, 1).scale(1.5, 0.42 + r01() * 0.2, 0.85).rotateY(-a + Math.PI / 2), bx + Math.cos(a) * d, 0.05, bz + Math.sin(a) * d * 0.9, STRAW[i % STRAW.length]);
  }
  for (let i = 0; i < 34; i++) { // 지푸라기: 둘레를 따라 비스듬히 눕고 몇 가닥은 삐죽
    const a = r01() * Math.PI * 2, d = 0.55 + r01() * 0.55, l = 0.35 + r01() * 0.4;
    const out = r01() < 0.2; // 바깥으로 삐져나온 가닥
    const g = new THREE.CylinderGeometry(0.014, 0.018, l, 3).rotateZ(Math.PI / 2 - (r01() - 0.3) * 0.5).rotateY(-a + (out ? 0 : Math.PI / 2) + (r01() - 0.5) * 0.9);
    small.push(paint(g.translate(X + bx + Math.cos(a) * d, 0.1 + r01() * 0.16, Z + bz + Math.sin(a) * d * 0.9), STRAW[(i + 1) % STRAW.length]));
  }
  for (let i = 0; i < 5; i++) { // 마른 잎 몇 장
    const a = r01() * Math.PI * 2, d = 0.95 + r01() * 0.35;
    small.push(paint(new THREE.SphereGeometry(0.08, 6, 3).scale(1.6, 0.2, 1).rotateY(r01() * 3).translate(X + bx + Math.cos(a) * d, 0.04, Z + bz + Math.sin(a) * d), i % 2 ? 0xa8763e : 0x8f9a4a));
  }
  // 언덕 발치의 작은 돌·풀 (빈터 가장자리 바깥)
  for (let i = 0; i < 12; i++) {
    const a = -1.35 + (i / 11) * 2.7;
    const x = Math.sin(a) * (cave.r + 0.6), z = -Math.cos(a) * (cave.r + 0.6) * 0.95;
    if (Math.abs(x) < 3.4) continue; // 굴 입구 앞은 비움
    put(lump(0.28 + (i % 3) * 0.1, 70 + i, 0).scale(1, 0.6, 1), x, 0.1, z, ROCK[i % 4]);
    tufts.push({ x: X + x + 0.4, z: Z + z + 0.3, s: 1.2, hue: (i * 0.37) % 1, rot: i * 2.1, tall: 1 }); // 풀 한 포기
  }
}

