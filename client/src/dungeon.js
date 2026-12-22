// 던전 (화면, 던전 셋이 칸을 함께 씀): 던전 칸의 땅·둘레 숲·가시덤불 문·구역 꾸밈·나가는 포탈, 들판의 들어가는 포탈, 화면 위 구역 안내 (규칙·맵은 shared/dungeon.js)
// 칸마다 모양이 같아서 들어가 본 칸만 그때 만들고, 지금 있는 칸만 보인다. 들판 포탈에 들어서면 난이도 고르기 창. 몬스터는 main.js 가 만든다 (createPlazaMonsters 공격형)
import { ei } from './emoji-icons.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dgGateOf } from '../../shared/world.js';
import { DG, DG_SLOTS, DG_PATH, DG_LONG, DG_DIFFS, DUNGEONS, DG_KIND, dgOf, dgMobLv, dgLvRange, dgEntryLv, dgFee, dgExitPortal, dgClearPortal, DG_OPEN, inDen } from '../../shared/dungeon.js';
import { toon, swayToon, paint, vertexColorToon, addOutline, tiled, instancedCells } from './materials.js';
import { roundCanopy, pineCanopy, ovalCanopy, trunkGeometry, seasonLeaves, snowGround, edgeLayer, FAR_SEG } from './village.js';
import { buildDecor } from './dungeon-decor.js';
import { buildPortal } from './portal.js';
import { ICO } from './icons.js';
import { eul } from '../../shared/josa.js';

// 던전마다 땅빛 (grassA·B 빈터 · forest 숲 바닥 · dirt 길목 흙길 · sun 해 드는 얼룩 · cave 보스방 앞마당 · tint 구역마다 조금씩) · 둘레 나무 잎빛 (autumn: 단풍 든 나무 비율)
const C = (list) => list.map((c) => new THREE.Color(c));
const LOOKS = {
  // 애기곰의 숲길: 입구 밝은 연두 · 숲길 짙은 풀 · 버섯 골짜기 보랏빛 그늘 · 개울가 푸른 풀 · 꿀나무 언덕 노란 풀
  aegom: { grassA: 0xa9d27a, grassB: 0x92c06a, forest: 0x587f48, dirt: 0xcdb07c, sun: 0xbcdc8a, cave: 0xa58f6c, tint: [0xb4dc84, 0x8fbf62, 0x93a88a, 0x86c48a, 0xbdd06c], autumn: 0 },
  // 엄마곰의 굴: 반딧불 숲속 (푸르스름한 그늘 · 달빛 얼룩) · 반딧불 골짜기는 청록 · 늑대 길은 짙은 풀 · 굴 앞은 어두운 흙
  // 왕악어의 연꽃 늪: 물빛 도는 풀 · 짙은 진흙 숲 바닥 · 안개 늪 구역은 잿빛 초록 · 보스방 앞은 젖은 흙
  akeo: { grassA: 0x9cbf86, grassB: 0x85ab76, forest: 0x3f5a3e, dirt: 0x8e7a5a, sun: 0xb3d4b0, cave: 0x6a5d45, tint: [0xa5c98e, 0x8fbfa4, 0x86a87a, 0x8a9c80, 0x7f9f8a], autumn: 0, dark: 0.15 },
  eomgom: { grassA: 0x86b48e, grassB: 0x6f9f80, forest: 0x35513f, dirt: 0xa08c68, sun: 0xa9d6b2, cave: 0x6e5a45, tint: [0x8fbf98, 0x7aae8c, 0x7cbaa8, 0x8a9e7a, 0x6f9172], autumn: 0, dark: 0.2 },
};
const lookOf = (D) => {
  const L = LOOKS[D.key] ?? LOOKS.aegom;
  return L.c ??= { grassA: new THREE.Color(L.grassA), grassB: new THREE.Color(L.grassB), forest: new THREE.Color(L.forest), dirt: new THREE.Color(L.dirt), sun: new THREE.Color(L.sun), cave: new THREE.Color(L.cave), tint: C(L.tint), autumn: L.autumn, dark: L.dark ?? 0 };
};
// 곰굴로 갈수록 숲이 짙어짐: 입구(dz 62)에서 곰굴(dz -70)까지 0 → 1
const deep = (lz) => THREE.MathUtils.clamp((62 - lz) / 132, 0, 1);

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
const smooth = THREE.MathUtils.smoothstep;
const noise = (x, z) => (Math.sin(x * 0.31) * Math.cos(z * 0.27) + Math.sin((x - z) * 0.19) * 0.6) * 0.5 + 0.5;
const jit = (x, z) => { const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return h - Math.floor(h) - 0.5; }; // 칸마다 다른 작은 흔들림 (-0.5 ~ 0.5)
const blot = (x, z) => (Math.sin(x * 0.11 + 1.7) * Math.sin(z * 0.13 - 0.4) + Math.sin(x * 0.23 - z * 0.17 + 2.1) * 0.5) / 1.5; // 큰 얼룩 (-1 ~ 1)

// 칸 가운데에서 잰 자리(lx, lz)가 빈터·길목 가장자리에서 얼마나 안쪽인지 (+ 안쪽, - 숲 쪽) · 길목 안인지
export function openness(lx, lz, D = DUNGEONS[0]) {
  let best = -99;
  let path = -99;
  for (const zn of D.zones) best = Math.max(best, zn.r - Math.hypot(lx - zn.dx, lz - zn.dz));
  for (const L of D.links) {
    const t = Math.max(0, Math.min(L.len, (lx - L.ax) * L.ux + (lz - L.az) * L.uz));
    const d = Math.hypot(lx - (L.ax + L.ux * t), lz - (L.az + L.uz * t));
    path = Math.max(path, DG_PATH - d);
  }
  return { open: Math.max(best, path), path };
}

function buildGround(sx, D) {
  const W = 2 * DG.half + 30;
  const H = DG_LONG.z1 - DG_LONG.z0 + 30;
  const seg = Math.round(Math.max(W, H)); // 1m 칸 (정사각형: tiled 가 줄 단위로 자른다)
  const cz = (DG_LONG.z0 + DG_LONG.z1) / 2;
  const geo = new THREE.PlaneGeometry(seg, seg, seg, seg).rotateX(-Math.PI / 2).translate(sx, 0, cz);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const cave = D.zones.at(-1);
  const road = edgeLayer(geo, 'aPath'), pc = new THREE.Color();
  const { grassA: GRASS_A, grassB: GRASS_B, forest: FOREST, dirt: DIRT, sun: GRASS_SUN, cave: CAVE, tint: ZONE_TINT } = lookOf(D);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const lx = x - sx;
    const lz = z - DG.z;
    const { open, path } = openness(lx, lz, D);
    c.copy(GRASS_A).lerp(GRASS_B, noise(x, z));
    const b = blot(x, z);
    if (b > 0) c.lerp(GRASS_SUN, b * 0.35); else c.lerp(GRASS_B, -b * 0.4); // 해 드는 곳·그늘진 곳이 크게 얼룩지게
    c.offsetHSL(0, 0, jit(x, z) * 0.025); // 칸마다 아주 조금씩 달라 판판해 보이지 않게
    D.zones.forEach((zn, g) => { if (ZONE_TINT[g]) c.lerp(ZONE_TINT[g], smooth(zn.r + 1 - Math.hypot(lx - zn.dx, lz - zn.dz), 0, 4) * 0.5); });
    const wob = Math.sin(x * 0.83 + z * 0.37) * 0.28 + Math.sin(z * 1.31 - x * 0.52 + 1.3) * 0.18; // 흙길 가장자리가 굽이굽이 (칸보다 굵은 물결이어야 계단처럼 안 보인다)
    const yard = smooth(cave.r - 3 - Math.hypot(lx - cave.dx, lz - cave.dz), -2, 2) * 0.7;
    road(i, pc.copy(DIRT).lerp(CAVE, yard).multiplyScalar(1 - deep(lz) * 0.16), path + wob);
    c.lerp(CAVE, yard);
    c.lerp(FOREST, smooth(-open, -1, 2.5));
    c.multiplyScalar(1 - deep(lz) * 0.16);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return tiled(geo, seg, snowGround(toon(0xffffff, { vertexColors: true })));
}

// 둘레 숲: 빈터·길목 가장자리 바깥으로 빽빽하게 (안으로는 한 그루도 안 들어오게)
function buildTrees(group, sx, D) {
  const rand = seeded(20261205 + D.id);
  const list = [];
  const S = 2.3;
  for (let lz = DG_LONG.z0 - DG.z - 6; lz < DG_LONG.z1 - DG.z + 6; lz += S) {
    for (let lx = -DG.half - 6; lx < DG.half + 6; lx += S) {
      const x = lx + (rand() - 0.5) * S * 0.9;
      const z = lz + (rand() - 0.5) * S * 0.9;
      const o = -openness(x, z, D).open; // 가장자리 바깥으로 잰 거리
      const z1 = D.zones[1];
      const near1 = D.key === 'aegom' && Math.hypot(x - z1.dx, z - z1.dz) < z1.r + 3; // 숲길은 나무가 빈터 가까이까지
      if (o < (near1 ? 0.6 : 1.2) || o > 13) continue;
      if (D.den && inDen(x, z, -2.5)) continue; // 곰굴 굴 속과 그 둘레 바위 언덕
      if (o > 6 && rand() < 0.4) continue; // 먼 줄은 성기게
      list.push({ x: sx + x, z: DG.z + z, s: 1 + rand() * 0.6 + Math.min(o, 8) * 0.04, look: rand() < 0.45 ? 1 : rand() < 0.5 ? 2 : 0, rot: rand() * 6.28 });
    }
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const pose = (t) => m.compose(p.set(t.x, 0, t.z), q.setFromAxisAngle(Y, t.rot), sc.setScalar(t.s));
  const trunkMat = toon(0xa67a4c);
  instancedCells(group, list, (n) => addOutline(new THREE.InstancedMesh(trunkGeometry(), trunkMat, n), 0.03), (mesh, j, i) => mesh.setMatrixAt(j, pose(list[i])), { tall: 8, cell: 15, lo: [trunkGeometry(true), trunkGeometry(2)] });
  const leafMat = seasonLeaves(swayToon(0xffffff, { vertexColors: true })); // 날씨 따라 벚꽃·단풍·눈 (들판·마을 나무와 같이)
  const { autumn, dark } = lookOf(D); // 단풍 든 참나무 비율 · 더 짙은 숲 (엄마곰의 굴)
  // 먼 칸은 거친 잎 (마을 나무와 같은 LOD: 둘레 숲 나무가 던전 장면 삼각형의 90%였다). 던전은 좁고 길어 칸을 15m 로 잘게 (30m 칸이면 보이는 칸이 거의 다 '가까운 칸')
  const far = [
    [roundCanopy(7, undefined, 3.1, FAR_SEG), roundCanopy(7, undefined, 3.1, [6, 4])],
    [pineCanopy(11, 21), pineCanopy(11, 12)],
    [ovalCanopy(FAR_SEG), ovalCanopy([6, 4])],
  ];
  [roundCanopy(), pineCanopy(), ovalCanopy()].forEach((geo, k) => {
    const mine = list.filter((t) => t.look === k);
    instancedCells(group, mine, (n) => addOutline(new THREE.InstancedMesh(geo, leafMat, n), 0.025, { sway: true }), (mesh, j, i) => {
      const t = mine[i];
      mesh.setMatrixAt(j, pose(t));
      const h = ((t.x * 7.1) % 1 + 1) % 1;
      const dk = deep(t.z - DG.z) * 0.07; // 곰굴 쪽일수록 짙게
      if (k !== 1 && ((t.z * 3.7) % 1 + 1) % 1 < autumn) col.setHSL(0.06 + h * 0.07, 0.62, 0.45 + h * 0.06 - dk); // 단풍: 주황·노랑 참나무
      else if (k === 1) col.setHSL(0.37 + h * 0.05, 0.42, 0.27 + h * 0.06 - dk - dark); // 들판보다 조금 짙은 숲
      else col.setHSL(0.22 + h * 0.08 + dk * 0.6 + dark * 0.4, 0.5, 0.38 + h * 0.08 - dk - dark);
      mesh.setColorAt(j, col);
    }, { tall: 8, cell: 15, lo: far[k] });
  });
}

// 숲 던전 꾸밈 (보이기만, 막지 않음): 빈터 가장자리 숲 밑에 버섯(구역마다 갓 색 cap)·도토리 무더기·통나무
// 보스방 뒤: 엄마곰의 굴은 바위 언덕의 어두운 굴 · glow: 반딧불 (떠다니는 빛 알갱이)
function buildForestDecor(group, sx, D, { cap, back, glow = false, swamp = false }) {
  const rand = seeded(7300 + D.id);
  const parts = [];
  const put = (geo, color) => parts.push(paint(geo, color));
  D.zones.forEach((zn, g) => {
    if (!g) return;
    for (let i = 0; i < 7 + g; i++) {
      const a = rand() * Math.PI * 2;
      const r = zn.r + 0.4 + rand() * 1.4;
      const x = zn.dx + Math.sin(a) * r, z = zn.dz + Math.cos(a) * r;
      if (openness(x, z, D).open > -0.3) continue; // 길목 위는 비움
      const wx = sx + x, wz = DG.z + z;
      const pick = rand();
      if (swamp) { // 늪: 부들 한 무리 · 연잎과 연꽃 · 쓰러진 통나무
        if (pick < 0.4) {
          for (let k = 0; k < 6; k++) {
            const ox = (rand() - 0.5) * 0.8, oz = (rand() - 0.5) * 0.8, h = 0.7 + rand() * 0.6;
            put(new THREE.CylinderGeometry(0.015, 0.02, h, 4).translate(wx + ox, h / 2, wz + oz), 0x7a9a4a);
            put(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 6).translate(wx + ox, h - 0.08, wz + oz), 0x6b4a2a); // 부들 이삭
          }
        } else if (pick < 0.75) {
          for (let k = 0; k < 3; k++) {
            const ox = (rand() - 0.5) * 1.2, oz = (rand() - 0.5) * 1.2, r = 0.3 + rand() * 0.2;
            put(new THREE.CylinderGeometry(r, r, 0.03, 12, 1, false, 0.3, Math.PI * 2 - 0.3).translate(wx + ox, 0.03, wz + oz), 0x5f9a4a); // 연잎 (한 쪽이 갈라짐)
            if (!k) put(new THREE.ConeGeometry(0.12, 0.18, 6).rotateX(Math.PI).translate(wx + ox, 0.14, wz + oz), cap[0]); // 연꽃 봉오리
          }
        } else {
          const len = 1.4 + rand();
          put(new THREE.CylinderGeometry(0.22, 0.25, len, 8).rotateZ(Math.PI / 2).rotateY(rand() * Math.PI).translate(wx, 0.22, wz), 0x6a5a40);
        }
        continue;
      }
      if (pick < 0.4) { // 빨간 버섯 (흰 점)
        const h = 0.25 + rand() * 0.35;
        put(new THREE.CylinderGeometry(0.06, 0.08, h, 6).translate(wx, h / 2, wz), 0xf4ead2);
        put(new THREE.SphereGeometry(0.2 + h * 0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(wx, h, wz), cap[g - 1] ?? cap[0]);
      } else if (pick < 0.75) { // 도토리 무더기 (작게)
        for (let k = 0; k < 5; k++) {
          const ox = (rand() - 0.5) * 0.6, oz = (rand() - 0.5) * 0.6;
          put(new THREE.SphereGeometry(0.12, 8, 6).scale(1, 1.2, 1).translate(wx + ox, 0.13, wz + oz), 0xb9783e);
          put(new THREE.SphereGeometry(0.13, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(wx + ox, 0.18, wz + oz), 0x7f5531);
        }
      } else { // 쓰러진 통나무
        const len = 1.4 + rand();
        put(new THREE.CylinderGeometry(0.22, 0.25, len, 8).rotateZ(Math.PI / 2).rotateY(rand() * Math.PI).translate(wx, 0.22, wz), 0x8a6238);
      }
    }
  });
  const B = D.zones.at(-1);
  const bx = sx + B.dx, bz = DG.z + B.dz - B.r - 1.5;
  if (back === 'cave') { // 보스방 뒤(북쪽) 엄마곰의 굴: 이끼 낀 바위 언덕 + 가운데 어두운 굴 입구
    for (let k = 0; k < 11; k++) {
      const a = -1.3 + (k / 10) * 2.6, r = 2.2 + rand() * 1.6;
      put(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.75, 0.9).translate(bx + Math.sin(a) * 4.6, r * 0.5, bz - 1.5 + Math.cos(a) * 1.2 - Math.abs(a) * 0.8), k % 3 ? 0x7d7a6e : 0x6c8a5a);
    }
    put(new THREE.IcosahedronGeometry(3.4, 1).scale(1.3, 0.9, 0.9).translate(bx, 2.6, bz - 2.2), 0x75725f);
    put(new THREE.CircleGeometry(1.7, 18, 0, Math.PI).scale(1, 1.15, 1).translate(bx, 0.02, bz + 0.6), 0x1f1812); // 어두운 굴 입구 (반원)
    put(new THREE.PlaneGeometry(3.4, 0.4).rotateX(-Math.PI / 2).translate(bx, 0.03, bz + 0.6), 0x2b2119);
  }
  if (back === 'lotus') { // 보스방 뒤(북쪽) 왕악어의 연꽃 왕좌: 커다란 연잎 받침 위에 분홍 연꽃 (꽃잎 두 겹) · 둘레에 바위
    for (let k = 0; k < 9; k++) {
      const a = -1.3 + (k / 8) * 2.6, r = 1.4 + rand() * 1.0;
      put(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.6, 0.9).translate(bx + Math.sin(a) * 6, r * 0.3, bz - 1 + Math.cos(a) * 1.2 - Math.abs(a) * 0.8), k % 2 ? 0x7d8a72 : 0x5f7a52);
    }
    put(new THREE.CylinderGeometry(3.2, 3.4, 0.3, 24).translate(bx, 0.15, bz - 1.5), 0x4f8a3e); // 연잎 받침
    for (const [n, r, h, tilt, col] of [[10, 1.6, 1.6, 0.55, 0xf4a6c4], [8, 1.0, 1.4, 0.3, 0xfbd2e2]]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r;
        put(new THREE.SphereGeometry(1, 10, 8).scale(0.55, h, 0.18).translate(0, h * 0.9, 0).rotateX(-tilt).rotateY(a).translate(bx + Math.sin(a) * r * 0.5, 0.3, bz - 1.5 + Math.cos(a) * r * 0.5), col);
      }
    }
    put(new THREE.CylinderGeometry(0.7, 0.6, 0.35, 16).translate(bx, 0.5, bz - 1.5), 0xf2c84a); // 노란 꽃술
  }
  const mesh = addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), vertexColorToon), 0.02);
  group.add(mesh);
  if (glow) { // 반딧불: 빈터 위를 떠다니는 노란 빛 알갱이 (그림자·외곽선 없이 밝게)
    const pts = [];
    for (const zn of D.zones) for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2, r = rand() * (zn.r + 3);
      pts.push(sx + zn.dx + Math.sin(a) * r, 0.6 + rand() * 2.4, DG.z + zn.dz + Math.cos(a) * r);
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const flies = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff27a, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false }));
    group.add(flies);
  }
}

// 가시덤불 문: 길목을 가로막은 동글동글한 덤불 + 뾰족한 가시. 열리면 땅속으로 스르르 꺼지며 작아진다
function buildGate(L, sx) {
  const parts = [];
  const rand = seeded(31 + Math.round(L.gate * 10));
  const span = DG_PATH + 0.9;
  for (let x = -span; x <= span + 0.01; x += 0.75) {
    const r = 0.55 + rand() * 0.25;
    parts.push(paint(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.95, 0.85).translate(x, r * 0.8, (rand() - 0.5) * 0.3), rand() < 0.5 ? 0x3f6e3a : 0x4b7d40));
    for (let k = 0; k < 4; k++) {
      const a = rand() * 6.28;
      const up = 0.3 + rand() * 0.9;
      parts.push(paint(new THREE.ConeGeometry(0.075, 0.48, 5).rotateX(Math.PI / 2).rotateY(a).translate(x + Math.sin(a) * r * 0.9, r * 0.8 * up + 0.15, Math.cos(a) * r * 0.8), 0xf3e6c4));
    }
    for (const [ox, oy, oz] of [[0.2, 1.4, -0.25], [-0.25, 1.1, 0.3], [0.1, 0.9, 0.42]]) if (rand() < 0.7) parts.push(paint(new THREE.SphereGeometry(0.09, 6, 4).translate(x + ox, r * oy, oz), 0xe0384f)); // 빨간 산딸기 (멀리서도 문인 줄 알게)
  }
  const mesh = addOutline(new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), vertexColorToon), 0.02);
  const g = new THREE.Group();
  g.add(mesh);
  g.position.set(sx + L.gx, 0, DG.z + L.gz);
  g.rotation.y = L.rot;
  return g;
}

// 화면 위 가운데: 지금 구역 · 남은 몬스터
function makeHud() {
  const el = document.createElement('div');
  el.id = 'dgHud';
  el.className = 'hidden';
  document.body.appendChild(el);
  return el;
}

// 난이도 고르기 창: 던전 들어가는 포탈에 들어서면 뜬다. 내 레벨이 모자란 난이도는 잠겨 있다 (던전마다 입장 레벨이 다르다)
function makePicker(onPick, onClose) {
  const el = document.createElement('div');
  el.id = 'dgPick';
  el.className = 'hidden';
  el.innerHTML = `<button type="button" class="win-x dg-close" aria-label="창 닫기">${ICO.x}</button><h3></h3><p>난이도를 골라요.<br>구역의 몬스터를 모두 쓰러뜨려야 다음 길이 열려요</p><div class="dg-diffs"></div><button type="button" class="dg-close">그만두기</button>`;
  const list = el.querySelector('.dg-diffs');
  let kind = 0;
  const btns = DG_DIFFS.map((_, d) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.d = d;
    b.addEventListener('click', () => { if (!b.disabled) onPick(d, kind); });
    list.appendChild(b);
    return b;
  });
  for (const b of el.querySelectorAll('.dg-close')) b.addEventListener('click', onClose);
  document.body.appendChild(el);
  return {
    open(myLv, k = 0, shopLv = 0, money = 0) {
      kind = k;
      const DN = DUNGEONS[k];
      el.querySelector('h3').textContent = DN.name;
      btns.forEach((b, d) => {
        const D = DG_DIFFS[d];
        const need = dgEntryLv(k, d);
        const lv = dgLvRange(DN, d);
        const fee = dgFee(k, d, shopLv); // 입장료 (출발 전에 나가면 돌려받는다)
        b.disabled = myLv < need || money < fee;
        const feeText = fee > 0 ? ` · 입장료 ${fee.toLocaleString()} C` : ' · 입장료 없음';
        b.innerHTML = `<b>${D.name}</b><span>${myLv < need ? `Lv ${need}부터` : `입장 Lv ${need} · 몬스터 Lv ${lv[0]}~${lv[1]}${feeText}${money < fee ? ' (돈이 모자라요)' : ''}`}</span>`;
      });
      el.classList.remove('hidden');
    },
    close() { el.classList.add('hidden'); },
    get shown() { return !el.classList.contains('hidden'); },
  };
}

// 작은 창 하나 (div#id, 안에 html). 단추는 data-act 로 찾는다
export function makeBox(id, html, acts) {
  const el = document.createElement('div');
  el.id = id;
  el.className = 'dg-box hidden';
  el.innerHTML = acts.close ? `<button type="button" class="win-x" data-act="close" aria-label="창 닫기">${ICO.x}</button>${html}` : html; // 닫을 수 있는 창은 오른쪽 위 ✕
  for (const b of el.querySelectorAll('[data-act]')) b.addEventListener('click', () => acts[b.dataset.act]?.());
  document.body.appendChild(el);
  return el;
}
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// 칸 하나에 펼친 던전 (땅·숲·꾸밈·가시덤불·나가는 포탈). 처음 들어가는 칸·던전만 그때 만든다
// 꾸밈(dungeon-decor.js: 개울·곰굴·꿀나무 …)은 애기곰의 숲길 것이라 그 던전에만
function buildSlot(scene, k, kind) {
  const D = DUNGEONS[kind];
  const sx = DG_SLOTS[k];
  const group = new THREE.Group();
  group.add(buildGround(sx, D));
  buildTrees(group, sx, D);
  if (D.key === 'aegom') buildDecor(group, sx, (lx, lz) => openness(lx, lz, D));
  if (D.key === 'eomgom') buildForestDecor(group, sx, D, { cap: [0x7fe3e0, 0x7fe3e0, 0xa6f0c8, 0x7fe3e0, 0x9ad0ff], back: 'cave', glow: true });
  if (D.key === 'akeo') buildForestDecor(group, sx, D, { cap: [0xf4a6c4], back: 'lotus', swamp: true });
  const gates = D.links.map((L) => {
    const m = buildGate(L, sx);
    group.add(m);
    return { m, open: false, t: 0 }; // 0번 문(입구 → 1구역)도 출발 전에는 닫혀 있다
  });
  const exit = buildPortal(dgExitPortal(k, kind));
  group.add(exit.group, exit.label);
  // 탈출 포탈: 보스를 쓰러뜨리면 보스방에 솟아오름 (그 전엔 숨김)
  const clear = buildPortal(dgClearPortal(k, kind));
  clear.group.visible = clear.label.visible = false;
  group.add(clear.group, clear.label);
  group.visible = false;
  scene.add(group);
  return { kind, group, gates, exit, clear, clearT: 0, labels: [exit.label, clear.label], fresh: true };
}

// onPick(난이도, 던전 번호) · onGo() 출발 · onJoin(파티원 sid) 함께 가기 · onLeave() 던전 나가기
// maps: 들어가는 포탈을 붙일 맵 { field, forest } (그 맵과 함께 보이고 숨는다)
export function createDungeon({ scene, maps, onPick, onGo, onJoin, onLeave }) {
  const slots = new Map(); // '칸:던전' → buildSlot
  let slot = -1; // 지금 있는 칸 (밖이면 -1)
  let shown = null; // 지금 보이는 칸 그림
  const cur = () => shown;
  // 그 칸에 지금 펼친 던전(DG_KIND)의 그림을 보인다 (없으면 만든다)
  function showSlot() {
    if (shown) shown.group.visible = false;
    shown = null;
    if (slot < 0) return;
    const key = `${slot}:${DG_KIND[slot]}`;
    if (!slots.has(key)) slots.set(key, buildSlot(scene, slot, DG_KIND[slot]));
    shown = slots.get(key);
    shown.fresh = true; // 판이 바뀌었을 수 있다: 받는 판 상태대로 문을 바로 맞춘다
    shown.group.visible = true;
  }
  // 던전마다 들어가는 포탈 (그 맵 그림에 붙임)
  const entries = DUNGEONS.map((D, kind) => {
    const map = maps[D.gate.map];
    if (!map) return null;
    const g = buildPortal(dgGateOf(kind));
    map.group.add(g.group, g.label);
    map.labels.push(g.label);
    return g;
  });

  const hud = makeHud();
  const picker = makePicker((d, kind) => { picker.close(); onPick(d, kind); }, () => picker.close());
  // 출발 단추: 출발 전, 던전 안에 있는 동안 (함께 갈 친구를 기다렸다가 누른다)
  const go = makeBox('dgGo', '<button type="button" data-act="go">출발!</button><span></span>', { go: () => onGo() });
  const goSpan = go.querySelector('span');
  // 파티원이 들어감: 함께 갈까요? (20초 뒤 저절로 닫힘)
  let ask = null;
  const askBox = makeBox('dgAsk', '<p></p><div><button type="button" data-act="yes">함께 가기</button><button type="button" data-act="no">괜찮아요</button></div>', {
    yes: () => { if (ask) onJoin(ask.sid); askBox.classList.add('hidden'); ask = null; },
    no: () => { askBox.classList.add('hidden'); ask = null; },
  });
  // ESC 메뉴: 던전 안에서만
  const menu = makeBox('dgMenu', `<h3></h3><p></p><button type="button" data-act="leave" class="dg-leave">던전 나가기</button><button type="button" data-act="close">계속하기</button>`, {
    leave: () => { menu.classList.add('hidden'); onLeave(); },
    close: () => menu.classList.add('hidden'),
  });
  // 태블릿에는 ESC 키가 없어서 화면에도 메뉴 단추 (안내 막대 오른쪽)
  const menuBtn = makeBox('dgMenuBtn', ('<button type="button" data-act="open" title="던전 메뉴 (ESC)">' + ei('☰') + ' 던전</button>'), { open: () => api.toggleMenu() });
  let state = null; // [칸, 열린 문 수, 쓰러뜨린 몬스터 차례 Set, 난이도, 사람 수, 출발했으면 1, 판이 끝나는 시각(내 시계 ms), 던전 번호]
  let hudText = '';
  const zoneLeft = (DN, g, dead) => DN.zoneMobs[g].filter((i) => !dead.has(i)).length;
  const mine = () => (state && state[0] === slot && state[3] >= 0 ? state : null);
  function renderHud() {
    const on = slot >= 0;
    const st = mine();
    let text = '';
    if (on && st) {
      const [, open, dead, d, n, started, endAt, kind] = st;
      const D = DG_DIFFS[d], DN = DUNGEONS[kind];
      const tag = `<i>${D.name}</i>`;
      const time = `&nbsp;&nbsp;남은 시간 ${mmss(Math.max(0, endAt - performance.now()))}`;
      if (!started) text = `${tag} 입구 · 함께 <b>${n}</b>명 · 출발하면 1구역 길이 열려요${time}`;
      else if (dead.has(DN.boss)) text = `${tag} ${eul(DN.bossName)} 쓰러뜨렸어요! ${DN.zones.at(-1).name}에 열린 포탈로 나가요${time}`;
      else if (open >= DN.gates) text = `${tag} ${DN.zones.at(-1).name} · 보스 <b>${DN.bossName}</b> Lv ${dgMobLv(DN, DN.boss, d)}${time}`;
      else text = `${tag} ${open}구역 · ${DN.zones[open].name}&nbsp;&nbsp;남은 몬스터 <b>${zoneLeft(DN, open, dead)}</b> / ${DN.zoneMobs[open].length}${time}`;
    } else if (on) text = dgOf(slot).name;
    if (text !== hudText) { hudText = text; hud.innerHTML = text; }
    hud.classList.toggle('hidden', !on);
    menuBtn.classList.toggle('hidden', !on);
    go.classList.toggle('hidden', !(on && st && !st[5]));
    if (on && st && !st[5] && goSpan.textContent !== n2(st[4])) goSpan.textContent = n2(st[4]); // 바뀔 때만: 같은 글자라도 매 장면 쓰면 화면 배치를 다시 계산한다
    if (!on) menu.classList.add('hidden');
  }
  const n2 = (n) => (n > 1 ? `${n}명이 함께 가요` : '혼자 가요 · 파티원은 포탈에서 따라올 수 있어요');

  const api = {
    get slot() { return slot; },
    get labels() { return cur()?.labels ?? []; },
    get diff() { return mine()?.[3] ?? -1; },
    get crowd() { return mine()?.[4] ?? 1; }, // 함께 들어간 사람 수
    get started() { return !!mine()?.[5]; },
    picker,
    // 서버가 알려 준 판 상태: [칸, 열린 문 수, [쓰러뜨린 몬스터 차례…], 난이도, 사람 수, 출발했으면 1, 남은 시간 ms]. 문은 isBlocked 가 보는 DG_OPEN 에도 넣는다
    // 막 열린 문은 땅속으로 꺼지는 모습을 보여 준다 (그 칸에 처음 들어와 받은 것이면 바로 열린 채로)
    setState([k, open, dead, d, n, started, left, kind = 0]) {
      DG_OPEN[k] = open;
      const was = DG_KIND[k];
      DG_KIND[k] = kind;
      state = [k, open, new Set(dead), d, n, started, performance.now() + left, kind];
      if (k === slot && (was !== kind || !shown)) showSlot(); // 이 칸에 다른 던전이 펼쳐짐: 그 던전 그림으로
      const s = k === slot ? shown : null;
      if (s) {
        const first = s.fresh;
        s.fresh = false;
        s.gates.forEach((g, i) => {
          const o = i < open;
          if (o === g.open && !first) return;
          g.open = o;
          g.t = o && first ? 1 : 0;
          g.m.visible = !o || g.t < 1;
          g.m.position.y = 0;
          g.m.scale.setScalar(1);
          g.m.rotation.z = 0;
        });
        const won = state[2].has(DUNGEONS[kind].boss);
        if (won !== s.clear.group.visible) {
          s.clear.group.visible = s.clear.label.visible = won;
          s.clearT = won && !first ? 0 : 1; // 막 쓰러뜨렸으면 솟아오르는 모습, 이미 깬 판에 들어오면 그대로
          s.clear.group.scale.setScalar(s.clearT);
        }
      }
      renderHud();
      return state[2];
    },
    // 던전 칸 k 에 들어감 (-1: 나감)
    enter(k) {
      if (k < 0 && slot >= 0 && state?.[0] === slot) state = null; // 나가면 지난 판 상태를 버린다 (다시 들어올 때 옛 판이 잠깐 보이지 않게)
      slot = k;
      showSlot();
      if (k >= 0) {
        picker.close();
        askBox.classList.add('hidden');
        if (state?.[0] === k) api.setState([k, state[1], [...state[2]], state[3], state[4], state[5], state[6] - performance.now(), state[7]]); // 순간이동보다 판 상태가 먼저 왔으면
      }
      renderHud();
    },
    // 파티원이 들어갔다: 함께 갈까요?
    ask(sid, name, d, kind = 0) {
      const D = DG_DIFFS[d], DN = DUNGEONS[kind] ?? DUNGEONS[0];
      ask = { sid, until: performance.now() + 20000 };
      askBox.querySelector('p').textContent = `${name}님이 ${D?.name ?? ''} ${DN.name}에 들어갔어요. 함께 갈까요?`;
      askBox.classList.remove('hidden');
    },
    // ESC: 던전 안이면 메뉴를 열고 닫는다. 연 것이 있으면 true
    toggleMenu() {
      if (slot < 0) return false;
      const st = mine();
      menu.querySelector('h3').textContent = dgOf(slot).name;
      menu.querySelector('p').textContent = st ? `${DG_DIFFS[st[3]].name} · 남은 시간 ${mmss(Math.max(0, st[6] - performance.now()))} · 나가면 이 판에서 빠져요 (다시 들어오면 새 판)` : '';
      menu.classList.toggle('hidden');
      return true;
    },
    // 탈출 포탈 (보스를 쓰러뜨린 판에서만, 아니면 null)
    get clearPortal() { const st = mine(); return st && st[2].has(DUNGEONS[st[7]].boss) ? dgClearPortal(slot, st[7]) : null; },
    get menuOpen() { return !menu.classList.contains('hidden'); },
    update(t, dt) {
      for (const g of entries) g?.update(t);
      if (ask && performance.now() > ask.until) { askBox.classList.add('hidden'); ask = null; }
      const s = cur();
      if (!s) return;
      renderHud(); // 남은 시간
      s.exit.update(t);
      if (s.clear.group.visible) {
        s.clear.update(t);
        if (s.clearT < 1) { s.clearT = Math.min(1, s.clearT + dt / 0.8); const u = s.clearT; s.clear.group.scale.setScalar(1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2); } // 0.8초 동안 뿅 솟아오름
      }
      for (const g of s.gates) {
        if (!g.open || g.t >= 1) continue;
        g.t = Math.min(1, g.t + dt / 1.2); // 1.2초 동안 땅속으로 꺼짐
        const u = g.t;
        g.m.position.y = -1.6 * u * u;
        g.m.scale.setScalar(1 - 0.5 * u);
        g.m.rotation.z = Math.sin(u * 20) * 0.04 * (1 - u); // 처음엔 부르르 떨다가
        if (u >= 1) g.m.visible = false;
      }
    },
  };
  return api;
}
