// 모래 피라미드의 모습 (shared/dungeon.js 의 tomb 던전): 돌벽돌 벽 · 해가 새겨진 돌문 · 돌기둥 · 방마다 꾸밈. 땅은 dungeon.js buildGround 가 칠한다
// 움직이는 것(횃불 · 거울 · 햇빛)은 dungeon-traps.js, 보스방 거울은 monsters/sungimmick.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DG, DG_LONG, DG_PATH } from '../../shared/dungeon.js';
import { toon, noSnow, paint, addOutline, instancedCells } from './materials.js';
import { mergeSkinned, wear, surfaced, hewn, logGeometry } from './surface.js';
import { skinMesh } from './dungeon-cave.js';

let mats = null;
const MAT = () => (mats ??= { brick: surfaced(noSnow(toon(0xffffff, { vertexColors: true })), { block: true }) });
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const flat = (g) => (g.index ? g.toNonIndexed() : g);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (a, b, h, x, y, z, n = 16) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
const GOLD = 0xe8b23c, BLUE = 0x3f7fb8, SAND = 0xdcb987, SAND_D = 0xbd955f, SAND_L = 0xf0d9ac, RED = 0xc4553f;
// 결 고르기: 모래빛 돌은 돌결, 물감을 칠한 파랑·빨강·옥빛은 벽칠 얼룩, 금은 매끈하게
const SKIN = new Map([...[SAND, SAND_D, SAND_L, 0x4f5a86, 0x7d6a58].map((c) => [c, 'stone']), ...[BLUE, RED, 0x5fa8a0].map((c) => [c, 'plaster']), [GOLD, null]]);
const dress = (g, c) => { paint(g, c); return g.userData.skin === undefined ? wear(g, SKIN.has(c) ? SKIN.get(c) : null) : g; };

// 둘레 벽: 가지런한 큰 돌벽돌을 바깥으로 갈수록 계단처럼 높게. 빈터 남쪽(카메라 쪽)은 낮게
export function buildWalls(group, sx, D, open) {
  const rand = seeded(20270120), list = [], S = 1.5;
  for (let j = 0, lz = DG_LONG.z0 - DG.z - 6; lz < DG_LONG.z1 - DG.z + 6; lz += S, j++) for (let lx = -DG.half - 6 + (j % 2) * S / 2; lx < DG.half + 6; lx += S) {
    const o = -open(lx, lz);
    if (o < 1.0 || o > 10) continue;
    if (o > 5.5 && rand() < 0.25) continue;
    const front = [1.5, 3, 4.5, 6, 7.5].some((d) => open(lx, lz - d) > 0); // 바로 북쪽에 빈터 = 카메라와 학생 사이
    const h = front ? 0.75 + 0.15 * Math.floor(rand() * 2) : 1.5 + Math.floor(Math.min(o, 7) / 1.6) * 0.75 + (rand() < 0.2 ? 0.35 : 0);
    list.push({ x: sx + lx, z: DG.z + lz, h, c: rand(), o });
  }
  // 벽돌 하나: 옆면은 쌓은 돌(줄눈), 윗면은 통돌. 땅에 묻힌 밑면은 뺀다
  const W = S * 0.97, side = new THREE.BoxGeometry(W, 1, W).translate(0, 0.5, 0), ix = [...side.index.array];
  side.setIndex([...ix.slice(0, 12), ...ix.slice(24)]);
  const geo = mergeSkinned([wear(paint(side, 0xffffff), 'ashlar'), wear(paint(new THREE.PlaneGeometry(W, W).rotateX(-Math.PI / 2).translate(0, 1, 0), 0xffffff), 'stone')]), m = new THREE.Matrix4(), col = new THREE.Color();
  instancedCells(group, list, (n) => addOutline(new THREE.InstancedMesh(geo, MAT().brick, n), 0.022), (mesh, i, k) => {
    const t = list[k];
    mesh.setMatrixAt(i, m.makeScale(1, t.h, 1).setPosition(t.x, 0, t.z));
    mesh.setColorAt(i, col.setHSL(0.095 + t.c * 0.015, 0.48, 0.7 - Math.min(t.o, 9) * 0.03 + t.c * 0.05));
  }, { tall: 6, cell: 15 });
}

// 해 무늬: 둥근 판과 햇살 (문·옥좌에)
const sunDisc = (x, y, z, r, d) => [cyl(r, r, d, 0, 0, 0, 28).rotateX(Math.PI / 2).translate(x, y, z)];
// 돌문 두 짝: 가운데 큰 해가 반씩. 열리면 땅속으로 꺼진다 (dungeon.js poseGate)
export function buildTombGate(L, sx) {
  const parts = [], put = (g, c) => parts.push(dress(g, c)), W = DG_PATH + 0.75;
  for (const s of [-1, 1]) {
    put(wear(box(W - 0.05, 2.0, 0.6, s * W / 2, 1.0, 0), 'ashlar'), SAND);
    put(box(W + 0.08, 0.24, 0.76, s * W / 2, 2.05, 0), GOLD);
    put(box(0.36, 1.9, 0.72, s * (W - 0.18), 0.95, 0), BLUE);
    for (let i = 0; i < 3; i++) put(box(0.38, 0.14, 0.76, s * (W - 0.18), 0.4 + i * 0.6, 0), GOLD);
  }
  for (const z of [-1, 1]) {
    for (const g of sunDisc(0, 1.12, z * 0.31, 0.52, 0.1)) put(g, GOLD);
    for (const g of sunDisc(0, 1.12, z * 0.34, 0.33, 0.1)) put(g, 0xffe39a);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; put(new THREE.ConeGeometry(0.1, 0.34, 4).translate(0, 0.76, 0).rotateZ(a).translate(0, 1.12, z * 0.3), RED); }
  }
  const g = new THREE.Group();
  g.add(skinMesh(parts, 0.022));
  g.position.set(sx + L.gx, 0, DG.z + L.gz);
  g.rotation.y = L.rot;
  return g;
}

// 부딪히는 돌기둥 (그림자가 생기는 것): 줄무늬 기둥 + 연꽃 머리
export function buildPillar(x, z, r) {
  const p = [], put = (g, c) => p.push(dress(g, c)), H = 2.3, N = 18; // 높으면 남쪽 기둥이 화면을 가림
  put(cyl(r * 1.12, r * 1.2, 0.34, 0, 0.17, 0, N), SAND_D);
  for (let i = 0; i < 3; i++) { // 몸통: 돌 토막 셋을 쌓아 이음매가 보인다
    const h = H / 3, a = r * (0.94 - i * 0.033), c = [SAND_L, 0xe6cd9c, 0xf0d9ac][i];
    put(wear(new THREE.CylinderGeometry(a - r * 0.05, a, h, N, 1, true).rotateY(i * 0.9).translate((i % 2 - 0.5) * 0.02, 0.3 + h * (i + 0.5), 0), 'stone'), c);
  }
  for (const [y, c] of [[0.75, BLUE], [1.0, GOLD], [1.9, RED], [2.15, GOLD]]) put(cyl(r * 0.93, r * 0.96, 0.2, 0, y, 0, N), c);
  put(new THREE.LatheGeometry([[r * 0.82, 0], [r * 0.95, 0.2], [r * 1.25, 0.55], [0.001, 0.56]].map((v) => new THREE.Vector2(...v)), N).translate(0, 0.3 + H, 0), BLUE);
  put(hewn(r * 1.9, 0.26, r * 1.9, SAND, 5, 0.05).translate(0, H + 0.85, 0), SAND);
  const m = skinMesh(p, 0.028);
  m.position.set(x, 0, z);
  return m;
}

// 구역 꾸밈 (보이기만): 항아리 · 작은 오벨리스크 · 고양이 석상 · 무덤의 관 · 보물 방 금화 더미 · 등불
export function buildTombDecor(group, sx, D, open) {
  const rand = seeded(20270121), parts = [], put = (g, c) => parts.push(dress(g, c));
  const wall = (zn, a, off = 0.75) => { const x = zn.dx + Math.sin(a) * (zn.r + off), z = zn.dz + Math.cos(a) * (zn.r + off); return open(x, z) < -0.3 ? [sx + x, DG.z + z] : null; };
  const jar = (X, Z, s, c) => { put(new THREE.LatheGeometry([[0.001, 0], [0.2, 0], [0.34, 0.32], [0.3, 0.6], [0.17, 0.74], [0.22, 0.84]].map(([u, v]) => new THREE.Vector2(u * s, v * s)), 14).translate(X, 0, Z), c); put(cyl(0.24 * s, 0.24 * s, 0.1 * s, X, 0.88 * s, Z, 14), GOLD); };
  const obelisk = (X, Z, h) => { put(new THREE.CylinderGeometry(0.2, 0.34, h, 4).rotateY(Math.PI / 4).translate(X, h / 2, Z), SAND_L); put(new THREE.ConeGeometry(0.2, 0.32, 4).rotateY(Math.PI / 4).translate(X, h + 0.16, Z), GOLD); };
  const cat = (X, Z, c, a) => { // 앉은 고양이 석상
    const q = []; const at = (g, k) => q.push([g, k]);
    at(hewn(0.98, 0.35, 0.84, SAND_D, X + Z, 0.08), SAND_D);
    at(new THREE.SphereGeometry(1, 12, 9).scale(0.3, 0.42, 0.28).translate(0, 0.7, -0.06), c);
    at(new THREE.SphereGeometry(1, 12, 9).scale(0.27, 0.23, 0.23).translate(0, 1.25, 0.04), c);
    for (const s of [-1, 1]) { at(new THREE.ConeGeometry(0.1, 0.24, 10).rotateZ(-s * 0.25).translate(s * 0.16, 1.5, 0.02), c); at(new THREE.CapsuleGeometry(0.075, 0.34, 4, 10).translate(s * 0.12, 0.6, 0.2), c); }
    at(new THREE.TorusGeometry(0.2, 0.05, 8, 20).rotateX(Math.PI / 2 - 0.15).translate(0, 1.03, 0.03), GOLD);
    for (const [g, k] of q) put(g.rotateY(a).translate(X, 0, Z), k);
  };
  D.zones.forEach((zn, g) => {
    const n = g === D.bossZone ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2 + (rand() - 0.5) * 0.25, p = wall(zn, a);
      if (!p) continue;
      const k = (i + g) % 4, face = Math.atan2(sx + zn.dx - p[0], DG.z + zn.dz - p[1]);
      if (k === 0) cat(p[0], p[1], [0x4f5a86, 0x7d6a58][g % 2], face); else if (k === 2) obelisk(p[0], p[1], Math.cos(a) > 0.2 ? 1.1 : 1.9); else jar(p[0], p[1], 0.85 + rand() * 0.4, [BLUE, RED, 0x5fa8a0][Math.floor(rand() * 3)]);
    }
  });
  // 무덤: 북쪽 벽에 고양이 관 하나씩
  for (const g of [3, 4]) {
    const zn = D.zones[g], p = wall(zn, Math.PI, 0.9);
    if (!p) continue;
    const [X, Z] = p, c = g === 3 ? BLUE : GOLD, c2 = g === 3 ? 0xdfe8f2 : 0xfff0c0;
    put(wear(box(1.7, 2.9, 0.7, X, 1.45, Z), 'ashlar'), SAND_D); // 관을 세운 벽감
    put(new THREE.SphereGeometry(1, 20, 16).scale(0.62, 1.15, 0.34).translate(X, 1.2, Z + 0.3), c);
    put(new THREE.SphereGeometry(1, 20, 14).scale(0.42, 0.36, 0.34).translate(X, 2.25, Z + 0.38), c2);
    for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.13, 0.3, 10).rotateZ(-s * 0.3).translate(X + s * 0.26, 2.6, Z + 0.34), c2);
    for (const y of [0.7, 1.05, 1.4]) put(box(1.06, 0.13, 0.1, X, y, Z + 0.62), c2);
  }
  // 보물 방: 벽 앞 금화 더미
  { const zn = D.zones[5];
    for (const a of [2.5, -2.5, 1.35, -1.25, 0.6, -0.6]) {
      const p = wall(zn, a, 0.25);
      if (!p) continue;
      put(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.0, 0.62, 0.85).translate(p[0], 0, p[1]), 0xf2bd3c);
      for (let i = 0; i < 9; i++) { const b = rand() * 6.28, r = 0.4 + rand() * 0.75; put(cyl(0.14, 0.14, 0.05, 0, 0, 0, 14).rotateX((rand() - 0.5) * 1.4).rotateZ((rand() - 0.5) * 1.4).translate(p[0] + Math.sin(b) * r, Math.max(0.04, 0.62 * (1 - r)) + 0.06, p[1] + Math.cos(b) * r * 0.85), i % 3 ? 0xffd766 : 0xe09a22); }
      put(new THREE.OctahedronGeometry(0.17).translate(p[0] + 0.2, 0.68, p[1] + 0.1), [RED, BLUE, 0x5fa8a0][Math.floor(rand() * 3)]);
    }
  }
  group.add(skinMesh(parts, 0.02));
  // 등불: 북쪽 벽 앞 둘 (횃불 복도는 스스로 켜지는 횃불이 있어 뺌)
  const lamp = [], glow = [];
  for (const zn of D.zones) for (const s of [-1, 1]) {
    if (zn.trap?.kind === 'torch') continue;
    const p = wall(zn, Math.PI + s * 0.5, 0.5);
    if (!p) continue;
    lamp.push(logGeometry(0.125, 1.5, 0x7c5234, { seed: p[0] + p[1], taper: 0.5 }).translate(p[0], 0.75, p[1]), dress(cyl(0.34, 0.18, 0.26, p[0], 1.6, p[1], 14), GOLD));
    glow.push(flat(new THREE.SphereGeometry(0.24, 12, 8).scale(1, 1.6, 1).translate(p[0], 2.02, p[1])));
  }
  group.add(skinMesh(lamp, 0.02));
  group.add(new THREE.Mesh(mergeGeometries(glow), noSnow(toon(0xffc24a, { emissive: 0xff9a2a, emissiveIntensity: 0.7 }))));
}
