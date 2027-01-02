// 모래시계 굴의 모습 (shared/dungeon.js 의 rock 던전): 둘레 바위 벽 · 돌문 · 구역 꾸밈. 땅은 dungeon.js buildGround 가 칠한다
// 방 기믹의 움직이는 것(모래시계 · 낙석 · 바람 …)은 dungeon-traps.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DG, DG_LONG, DG_PATH } from '../../shared/dungeon.js';
import { toon, noSnow, paint, addOutline, instancedCells } from './materials.js';
import { mergeSkinned, wear, surfaced, logGeometry, hewn } from './surface.js';
import { stoneGeometry, shadeFacets, mergeStones, stony, trim, whiten } from './stones.js';

let mats = null;
const MAT = () => (mats ??= { vc: noSnow(toon(0xffffff, { vertexColors: true })), rock: stony(noSnow(toon(0xffffff, { vertexColors: true }))) }); // 굴 속이라 눈이 쌓이지 않음
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const flat = (g) => (g.index ? g.toNonIndexed() : g);
const merge = (parts, line = 0.025) => addOutline(new THREE.Mesh(mergeGeometries(parts.map(flat)), MAT().vc), line);
// 사람이 만든 것(돌문·항아리·기둥·등불대·방 장치): 나뭇결·돌결·질그릇 얼룩이 있는 겉면 (surface.js). 굴 속이라 눈이 쌓이지 않는다. 피라미드(dungeon-tomb.js)와 방 장치(dungeon-traps.js)도 함께 쓴다
let skin = null;
export const caveSkin = () => (skin ??= surfaced(noSnow(toon(0xffffff, { vertexColors: true }))));
export const skinMesh = (parts, line = 0.02) => addOutline(new THREE.Mesh(mergeSkinned(parts), caveSkin()), line);
// 벼랑길 동쪽은 바위 대신 낭떠러지 (칸 가운데에서 잰 자리): 얼마나 안쪽인지 0~1
export function chasmIn(D, lx, lz) {
  const zn = D.zones.find((z) => z.trap?.kind === 'wind');
  if (!zn) return 0;
  const d = Math.hypot(lx - zn.dx, lz - zn.dz);
  return Math.abs(lz - zn.dz) < 9 && lx > zn.dx + 3 ? THREE.MathUtils.smoothstep(d, zn.r + 0.4, zn.r + 1.6) * THREE.MathUtils.smoothstep(9 - Math.abs(lz - zn.dz), 0, 2.5) : 0;
}

// 둘레 바위 벽: 가장자리는 낮은 돌, 바깥으로 갈수록 높은 바위. 빈터 남쪽(카메라 쪽)은 낮게 두어 학생을 가리지 않는다
export function buildRocks(group, sx, D, open) {
  const rand = seeded(20270110);
  const list = [];
  const S = 2.5;
  for (let lz = DG_LONG.z0 - DG.z - 6; lz < DG_LONG.z1 - DG.z + 6; lz += S) for (let lx = -DG.half - 6; lx < DG.half + 6; lx += S) {
    const x = lx + (rand() - 0.5) * S * 0.7, z = lz + (rand() - 0.5) * S * 0.7, o = -open(x, z);
    if (o < 1.15 || o > 11 || chasmIn(D, x, z) > 0.1) continue;
    if (o > 6 && rand() < 0.35) continue;
    const front = [2, 4, 6, 8].some((d) => open(x, z - d) > 0); // 바로 북쪽에 빈터가 있음 = 카메라와 학생 사이
    const s = Math.min(1.15 + rand() * 0.5 + (o - 1.15) * 0.16, o + 0.25, 2.3); // 빈터로 튀어나오지 않게
    list.push({ x: sx + x, z: DG.z + z, s, h: front ? 0.75 : 1.05 + Math.min(o, 7) * 0.2 + rand() * 0.35, rot: rand() * 6.28, k: Math.floor(rand() * 3), c: rand(), o });
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  for (let k = 0; k < 3; k++) {
    const [geo, far] = [1, -1].map((fine) => shadeFacets(whiten(trim(stoneGeometry(1.04, k * 7 + 3, 0, fine), -0.5)), k, D.icy ? 0 : 1)); // 땅속에 묻힌 아래는 뺀다
    const mine = list.filter((t) => t.k === k);
    instancedCells(group, mine, (n) => addOutline(new THREE.InstancedMesh(geo, MAT().rock, n), 0.03), (mesh, j, i) => {
      const t = mine[i];
      mesh.setMatrixAt(j, m.compose(p.set(t.x, t.s * t.h * 0.42, t.z), q.setFromAxisAngle(Y, t.rot), sc.set(t.s, t.s * t.h, t.s)));
      if (D.icy) mesh.setColorAt(j, col.setHSL(0.58 + t.c * 0.02, 0.24, 0.78 - Math.min(t.o, 9) * 0.024 + t.c * 0.05)); // 온천 굴: 눈 덮인 푸른 잿빛 바위
      else mesh.setColorAt(j, col.setHSL(0.075 + t.c * 0.025, 0.42, 0.56 - Math.min(t.o, 9) * 0.022 + t.c * 0.05));
    }, { tall: 6, cell: 15, lo: far });
  }
}

// 돌문: 모래시계가 새겨진 두 짝. 열리면 땅속으로 꺼진다 (dungeon.js poseGate)
export function buildStoneGate(L, sx, D = null) {
  const icy = !!D?.icy; // 온천 굴: 얼음문 (무늬는 하늘빛 마름모)
  const parts = [], put = (g, c, skin = 'stone') => parts.push(wear(paint(g, icy ? ({ 0xc9a06a: 0xcfe6f2, 0xbf955f: 0xc2dcea, 0x9c7146: 0x8fa9bd, 0xa87c4e: 0x9db7ca, 0xf2c25a: 0x7fc4ea, 0xfff0c8: 0xffffff })[c] ?? c : c), icy || c === 0xf2c25a || c === 0xfff0c8 ? null : skin)); // 얼음문은 매끈하게 · 새긴 모래시계는 칠한 것
  const W = DG_PATH + 0.75;
  for (const s of [-1, 1]) {
    put(new THREE.BoxGeometry(W - 0.06, 1.75, 0.6).translate(s * W / 2, 0.87, 0), s < 0 ? 0xc9a06a : 0xbf955f, 'wall');
    if (icy) put(new THREE.BoxGeometry(W + 0.1, 0.28, 0.78).translate(s * W / 2, 1.8, 0), 0x9c7146);
    else for (let i = 0; i < 3; i++) put(hewn((W + 0.1) / 3 + 0.04, 0.3, 0.8, 0x9c7146, i + s * 4 + 9, 0.07).translate(s * (W / 2) + (i - 1) * (W + 0.1) / 3, 1.66, 0), 0x9c7146); // 문 위에 얹은 돌
    if (icy) put(new THREE.BoxGeometry(0.28, 1.3, 0.7).translate(s * (W - 0.3), 0.75, 0), 0xa87c4e);
    else for (let i = 0; i < 3; i++) put(hewn(i % 2 ? 0.34 : 0.44, 0.55, 0.74, i % 2 ? 0xa87c4e : 0xb0865a, i + s * 7 + 20, 0.08).translate(s * (W - 0.28), i * 0.55, 0), i % 2 ? 0xa87c4e : 0xb0865a); // 문설주 돌
    for (const z of [-1, 1]) { // 문에 새긴 모래시계: 위아래 세모
      put(new THREE.ConeGeometry(0.42, 0.5, 4).rotateY(Math.PI / 4).scale(1, 1, 0.14).translate(s * W / 2 - s * 0.12, icy ? 1.14 : 0.66, z * 0.31), 0xf2c25a); // (얼음문은 위아래를 바꿔 마름모)
      put(new THREE.ConeGeometry(0.42, 0.5, 4).rotateY(Math.PI / 4).rotateX(Math.PI).scale(1, 1, 0.14).translate(s * W / 2 - s * 0.12, icy ? 0.66 : 1.14, z * 0.31), 0xfff0c8);
    }
  }
  const g = new THREE.Group();
  g.add(skinMesh(parts, 0.022));
  g.position.set(sx + L.gx, 0, DG.z + L.gz);
  g.rotation.y = L.rot;
  return g;
}

// 부딪히는 바위 (벼랑길에서 바람을 막아 주는 것)
export function buildRockBlock(x, z, r) {
  const a = shadeFacets(paint(stoneGeometry(r * 1.1, 5, 0, 2).scale(1, 1.35, 1).translate(0, r * 0.75, 0), 0xb98a5a)), b = shadeFacets(paint(stoneGeometry(r * 0.5, 9, 0, 1).translate(-r * 0.75, r * 0.25, r * 0.5), 0xa5774b), 1);
  const m = addOutline(new THREE.Mesh(mergeStones([a, b]), MAT().rock), 0.03);
  m.position.set(x, 0, z);
  return m;
}

// 부딪히는 얼음 기둥 (바람 끝 둥지에서 바람을 막아 주는 것): 여섯 모 기둥에 눈이 얹힘
export function buildIcePillar(x, z, r) {
  const H = 2.2;
  const a = paint(flat(new THREE.CylinderGeometry(r * 0.78, r * 1.0, H, 6).translate(0, H / 2, 0)), 0x9fd2ee);
  const b = paint(flat(new THREE.ConeGeometry(r * 0.78, 0.7, 6).translate(0, H + 0.35, 0)), 0xbfe6f8);
  const c = paint(flat(new THREE.SphereGeometry(r * 1.15, 10, 6).scale(1, 0.28, 1).translate(0, 0.1, 0)), 0xf4f8fd);
  const m = merge([a, b, c], 0.03);
  m.position.set(x, 0, z);
  return m;
}

// 구역 꾸밈 (보이기만): 항아리 · 돌기둥 · 모래 무더기 · 등불
export function buildCaveDecor(group, sx, D, open) {
  const ICY = { 0xc56b45: 0xb98552, 0x4e9fae: 0xa87444, 0xd99a4a: 0xc9975e, 0xf0d59a: 0xffffff, 0xb88a5c: 0xd8f1fb, 0xa87a4e: 0xc4e6f5 }; // 온천 굴: 나무 물통 · 얼음 기둥 · 눈 무더기
  const rand = seeded(20270111), parts = [], put = (g, c, skin = null) => parts.push(wear(paint(g, D.icy ? ICY[c] ?? c : c), skin));
  D.zones.forEach((zn, g) => {
    const n = g === D.bossZone ? 12 : 6;
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, r = zn.r + 0.35 + rand() * 0.5, x = zn.dx + Math.sin(a) * r, z = zn.dz + Math.cos(a) * r;
      if (open(x, z) > -0.25 || chasmIn(D, x, z) > 0.05) continue;
      const X = sx + x, Z = DG.z + z, pick = rand();
      if (pick < 0.4) { // 질그릇 항아리 (모래가 담김)
        const s = 0.7 + rand() * 0.4, c = [0xc56b45, 0x4e9fae, 0xd99a4a][Math.floor(rand() * 3)];
        put(new THREE.LatheGeometry([[0.001, 0], [0.22, 0], [0.38, 0.3], [0.33, 0.58], [0.19, 0.7], [0.24, 0.8]].map(([u, v]) => new THREE.Vector2(u * s, v * s)), 14).translate(X, 0, Z), c, D.icy ? 'plank' : 'plaster');
        put(new THREE.CylinderGeometry(0.2 * s, 0.2 * s, 0.03, 12).translate(X, 0.74 * s, Z), 0xf0d59a);
      } else if (pick < 0.7) { // 돌기둥
        const h = 0.7 + rand() * 0.9;
        put(new THREE.ConeGeometry(0.34, h, 7).translate(X, h / 2, Z), 0xb88a5c, D.icy ? null : 'stone');
        put(new THREE.ConeGeometry(0.22, h * 0.55, 6).translate(X + 0.36, h * 0.27, Z + 0.1), 0xa87a4e, D.icy ? null : 'stone');
      } else { // 모래 무더기
        put(new THREE.SphereGeometry(0.75, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.38, 1).translate(X, 0, Z), 0xf0d59a);
      }
    }
  });
  group.add(skinMesh(parts, 0.02));
  // 등불: 구역마다 북쪽 벽 앞 둘 (바위 받침 + 노란 불). 굴이 어두워 보여도 길이 보이게
  const lamp = [], glow = [];
  for (const zn of D.zones) for (const s of [-1, 1]) {
    const a = Math.PI + s * 0.62, x = zn.dx + Math.sin(a) * (zn.r + 0.5), z = zn.dz + Math.cos(a) * (zn.r + 0.5);
    if (open(x, z) > -0.3 || chasmIn(D, x, z) > 0.05) continue;
    const X = sx + x, Z = DG.z + z;
    lamp.push(logGeometry(0.13, 1.5, 0x7c5234, { seed: X + Z, seg: 7, taper: 0.5 }).translate(X, 0.75, Z), wear(paint(new THREE.CylinderGeometry(0.34, 0.18, 0.24, 10).translate(X, 1.6, Z), 0xd9a548), null));
    glow.push(flat(new THREE.ConeGeometry(0.24, 0.62, 8).translate(X, 2.0, Z)));
  }
  group.add(skinMesh(lamp, 0.02));
  const fire = new THREE.Mesh(mergeGeometries(glow), noSnow(toon(0xffc24a, { emissive: 0xff9a2a, emissiveIntensity: 0.7 })));
  group.add(fire);
}
