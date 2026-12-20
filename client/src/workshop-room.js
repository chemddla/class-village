// 가구 공방 안 (화면): 가구 용품점. 쪽모이 마루 · 아래는 나무 판자, 위는 크림색 벽 · 뒤 벽 공구판 아래 공방 작업대 (만들던 의자 · 벽지 두루마리 · 페인트 통)
// 왼쪽 벽 벽지 견본 여섯 장 · 그 앞 바닥 타일 견본 단 · 진열 가구 (책장 · 괘종시계 · 소파 · 둥근 탁자와 의자 · 화분 과일나무). 자리·막힘은 shared/house.js WORKSHOP_*
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WORKSHOP_ROOM, WORKSHOP_BENCH, FURNITURE } from '../../shared/house.js';
import { paint, vertexColorToon, addOutline } from './materials.js';
import { furnShape, paperParts, tileParts } from './home.js';

const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, r2 = r, seg = 12) => paint(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z), color);
const rod = (r, len, axis, x, y, z, color, seg = 10) => paint(new THREE.CylinderGeometry(r, r, len, seg).rotateX(axis === 'z' ? Math.PI / 2 : 0).rotateZ(axis === 'x' ? Math.PI / 2 : 0).translate(x, y, z), color);
const WALL_H = 2.4;
const WOOD = 0x9a6a45, WOOD_D = 0x6e4a2e, WOOD_L = 0xc79a62, CREAM = 0xf6ecd6, IRON = 0x5a5f69, IRON_L = 0x9aa3ad;
const PAPERS = FURNITURE.filter((d) => d.skin === 'wall').map((d) => d.id);
const TILES = FURNITURE.filter((d) => d.skin === 'floor').map((d) => d.id);
let seed = 7;
const jitter = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // 대리석 결·별 자리처럼 조금 흩어지는 것 (늘 같은 차례)

// 진열 가구 하나 (집 안 가구 모양 그대로): id · 가구 칸 크기 · 가운데 · 등 방향 (0 앞 · 1 왼쪽 · 2 뒤 · 3 오른쪽, client/src/home.js furnGeometry 와 같은 뜻)
function show(parts, id, [w, l], x, z, rot) {
  for (const g of furnShape(id, w * 0.5, l * 0.5, null, jitter)) parts.push(g.rotateY((-rot * Math.PI) / 2).translate(x, 0.1, z));
}

function workshopGeometry() {
  const { x: ox, z: oz, w: W, d: D } = WORKSHOP_ROOM;
  const L = ox - W / 2, R = ox + W / 2, B = oz - D / 2, F = oz + D / 2;
  const parts = [box(400, 0.1, 400, ox, -0.12, oz, 0x2e2a26)]; // 방 밖은 어두운 바닥 (멀리까지 깔아 안개 속으로 사라지게: 끝이 보이면 하늘과 경계가 생긴다)
  parts.push(...tileParts('tile_parquet', ox, oz, W, D, false, jitter)); // 쪽모이 마루 (공방에서 파는 바닥)
  // 벽: 아래 0.9m 는 세로 판자, 위는 크림색 벽 + 맨 위 몰딩 · 앞 벽은 낮게 (카메라가 안을 보게), 가운데 1.2m 는 문
  const wall = (len, x, z, side, h) => {
    const lo = Math.min(0.9, h);
    const g = [box(len, lo, 0.22, 0, 0.1 + lo / 2, 0, WOOD)];
    for (let a = -len / 2 + 0.15; a < len / 2; a += 0.3) g.push(box(0.015, lo - 0.08, 0.235, a, 0.1 + lo / 2, 0, WOOD_D)); // 판자 이음매
    if (h > lo) g.push(box(len, h - lo, 0.2, 0, 0.1 + lo + (h - lo) / 2, 0, CREAM), box(len + 0.02, 0.06, 0.25, 0, 0.1 + lo, 0, WOOD_D), box(len + 0.02, 0.08, 0.24, 0, 0.1 + h - 0.04, 0, WOOD_L));
    for (const k of g) parts.push((side ? k.rotateY(Math.PI / 2) : k).translate(x, 0, z));
  };
  wall(W + 0.2, ox, B, false, WALL_H);
  wall(D, L, oz, true, WALL_H);
  wall(D, R, oz, true, WALL_H);
  const side = (W - 1.2) / 2;
  wall(side, L + side / 2, F, false, 0.5);
  wall(side, R - side / 2, F, false, 0.5);
  parts.push(box(1.2, 0.04, 0.6, ox, 0.12, F - 0.3, 0x6f5a8a)); // 문 앞 깔개 (줄무늬)
  for (const t of [-1, 0, 1]) parts.push(box(0.08, 0.045, 0.6, ox + t * 0.36, 0.122, F - 0.3, 0xd8c3e6));
  // 오른쪽 벽 창 (소파 위): 나무 틀 + 하늘빛 유리 + 십자 살 + 창턱 화분
  { const wx = R - 0.12, z = -310.4;
    parts.push(box(0.06, 0.8, 1.2, wx, 1.75, z, WOOD_D), box(0.04, 0.66, 1.05, wx - 0.02, 1.75, z, 0xbfe3ef));
    parts.push(box(0.05, 0.66, 0.05, wx - 0.04, 1.75, z, WOOD_D), box(0.05, 0.05, 1.05, wx - 0.04, 1.75, z, WOOD_D), box(0.16, 0.05, 1.3, wx - 0.05, 1.33, z, WOOD_L)); }

  // ── 공방 작업대 (뒤 벽 가운데): 두꺼운 상판 · 굵은 다리 · 아래 선반 판자 ──
  const { x: bx, z: bz, w: bw, d: bd } = WORKSHOP_BENCH;
  const top = 0.9, fz = bz + bd / 2;
  parts.push(box(bw, 0.12, bd, bx, top - 0.06, bz, 0xb98a55), box(bw + 0.04, 0.03, bd + 0.04, bx, top - 0.135, bz, WOOD_D));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.14, top - 0.15, 0.14, bx + sx * (bw / 2 - 0.12), (top - 0.15) / 2, bz + sz * (bd / 2 - 0.1), WOOD_D));
  parts.push(box(bw - 0.3, 0.05, bd - 0.25, bx, 0.22, bz, WOOD));
  for (let i = 0; i < 4; i++) parts.push(box(1.0, 0.05, 0.14, bx + 0.45, 0.27 + i * 0.05, bz - 0.15 + (i % 2) * 0.05, i % 2 ? 0xd6b07a : WOOD_L)); // 쌓인 판자
  // 위: 만들던 작은 의자 (다리 하나가 아직 없다) · 벽지 두루마리 셋 · 페인트 통 둘과 붓 · 자
  { const cx = bx - 0.6, cz = bz, s = 0.36;
    parts.push(box(s, 0.04, s, cx, top + 0.25, cz, WOOD_L), box(s, 0.3, 0.04, cx, top + 0.42, cz - s / 2 + 0.02, WOOD_L));
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1]]) parts.push(box(0.04, 0.25, 0.04, cx + dx * (s / 2 - 0.03), top + 0.125, cz + dz * (s / 2 - 0.03), WOOD));
    parts.push(paint(new THREE.BoxGeometry(0.04, 0.25, 0.04).rotateZ(Math.PI / 2).translate(cx + 0.3, top + 0.02, cz + 0.26), WOOD)); } // 아직 안 붙인 다리 하나
  PAPERS.slice(0, 3).forEach((id, i) => { // 벽지 두루마리 (끝을 조금 풀어 무늬가 보이게)
    const y = top + 0.06, z = bz + 0.18 - i * 0.02, x = bx + 0.05 + i * 0.14;
    parts.push(rod(0.055, 0.6, 'z', x, y, z - 0.1, [0xf3e6c4, 0xe8f5e6, 0xfde3ea][i], 12), rod(0.02, 0.62, 'z', x, y, z - 0.1, WOOD_L, 8));
  });
  for (const [x, c] of [[bx + 0.7, 0x7fc4a8], [bx + 0.95, 0xf2a6ae]]) parts.push(cyl(0.09, 0.16, x, top + 0.08, bz - 0.1, IRON_L, 0.09, 12), cyl(0.085, 0.01, x, top + 0.165, bz - 0.1, c, 0.085, 12)); // 페인트 통 (뚜껑 위 색)
  parts.push(box(0.03, 0.02, 0.24, bx + 0.82, top + 0.01, bz + 0.22, WOOD_L), box(0.05, 0.03, 0.06, bx + 0.82, top + 0.015, bz + 0.37, 0x7fc4a8)); // 붓
  parts.push(box(0.55, 0.01, 0.05, bx - 0.2, top + 0.005, fz - 0.06, 0xf2d47a)); // 자
  for (const [x, z] of [[bx - 0.9, fz + 0.3], [bx - 0.5, fz + 0.45], [bx + 0.4, fz + 0.35]]) parts.push(paint(new THREE.TorusGeometry(0.035, 0.012, 4, 8).rotateX(Math.PI / 2).translate(x, 0.11, z), 0xf0d49a)); // 대팻밥
  // 공구판 (뒤 벽, 작업대 위): 망치 · 톱 · 끌 셋 · 줄자 + 위에 의자 그림 간판
  const pz = B + 0.13, py = 1.7;
  parts.push(box(2.6, 0.9, 0.04, bx, py, pz, 0xc9a06a), box(2.7, 0.05, 0.06, bx, py + 0.47, pz + 0.01, WOOD_D), box(2.7, 0.05, 0.06, bx, py - 0.47, pz + 0.01, WOOD_D));
  const hz = pz + 0.05;
  parts.push(box(0.04, 0.38, 0.03, bx - 1.0, py - 0.05, hz, 0xb07a4a), box(0.18, 0.08, 0.07, bx - 1.0, py + 0.16, hz + 0.01, IRON)); // 망치
  parts.push(box(0.5, 0.16, 0.01, bx - 0.5, py + 0.08, hz, IRON_L), box(0.12, 0.13, 0.03, bx - 0.78, py + 0.1, hz, 0xc0533f)); // 톱
  for (let i = 0; i < 3; i++) parts.push(box(0.035, 0.18, 0.03, bx + 0.1 + i * 0.1, py + 0.06, hz, [0xd94c3c, 0x4a8fe8, 0xf2c14e][i]), box(0.02, 0.14, 0.015, bx + 0.1 + i * 0.1, py - 0.1, hz, IRON_L)); // 끌
  parts.push(rod(0.08, 0.05, 'z', bx + 0.7, py + 0.1, hz, 0xf2c14e, 14)); // 줄자
  for (let i = 0; i < 5; i++) parts.push(box(0.16, 0.22, 0.012, bx + 0.45 + (i % 3) * 0.06 - 0.06, py - 0.25, hz + i * 0.004, [0xf3e6c4, 0x9fd3a8, 0xfde3ea, 0x2f3a6e, 0xbfe8dc][i])); // 색 견본 카드 묶음
  { const sy = py + 0.78; // 간판: 판 + 작은 의자 그림
    parts.push(box(0.8, 0.32, 0.05, bx, sy, pz + 0.01, WOOD), box(0.7, 0.24, 0.02, bx, sy, pz + 0.04, 0xf3e2c0));
    parts.push(box(0.12, 0.02, 0.02, bx, sy - 0.02, pz + 0.06, WOOD_D), box(0.02, 0.12, 0.02, bx - 0.05, sy + 0.04, pz + 0.06, WOOD_D), box(0.02, 0.07, 0.02, bx - 0.05, sy - 0.06, pz + 0.06, WOOD_D), box(0.02, 0.07, 0.02, bx + 0.05, sy - 0.06, pz + 0.06, WOOD_D)); }

  // ── 왼쪽 벽 벽지 견본: 공방에서 파는 벽지마다 한 장 (나무 테 · 아래 작은 이름판) ──
  PAPERS.forEach((id, i) => {
    const z = B + 0.95 + i * 0.88, w = 0.72, h = 0.95, y0 = 1.0;
    for (const g of paperParts(id, w, h, y0, 1, jitter)) parts.push(g.rotateY(Math.PI / 2).translate(L, 0, z));
    for (const [dy, hh] of [[y0 - 0.02, 0.04], [y0 + h + 0.02, 0.04]]) parts.push(box(0.05, hh, w + 0.08, L + 0.13, dy, z, WOOD_D)); // 위아래 테
    for (const s of [-1, 1]) parts.push(box(0.05, h + 0.08, 0.04, L + 0.13, y0 + h / 2, z + s * (w / 2 + 0.02), WOOD_D)); // 옆 테
    parts.push(box(0.03, 0.08, 0.3, L + 0.13, y0 - 0.12, z, 0xf3e2c0));
  });
  // ── 바닥 타일 견본 단 (왼쪽, 벽지 견본 앞): 낮은 나무 단 위에 바닥마다 한 칸 (2 × 3) ──
  { const cx = -80.45, cz = -310.6;
    parts.push(box(1.7, 0.1, 2.5, cx, 0.15, cz, WOOD_D), box(1.62, 0.02, 2.42, cx, 0.2, cz, 0x3a2a20));
    TILES.forEach((id, i) => {
      const tx = cx + (i % 2 ? 0.39 : -0.39), tz = cz - 0.79 + Math.floor(i / 2) * 0.79;
      for (const g of tileParts(id, 0, 0, 1, 1, false, jitter)) parts.push(g.scale(0.7, 0.4, 0.7).translate(tx, 0.18, tz));
    }); }

  // ── 진열 가구 (집 안 가구 모양 그대로) ──
  show(parts, 'bookshelf_oak', [2, 1], -80.4, -313.2, 2); // 왼쪽 뒤
  show(parts, 'clock_oak', [1, 1], -73.4, -313.25, 2); // 오른쪽 뒤
  show(parts, 'sofa_peachwood', [4, 2], -73.2, -310.4, 3); // 오른쪽 벽 (창 아래)
  show(parts, 'roundtable_birch', [2, 2], -74.0, -307.6, 0); // 오른쪽 앞 탁자와 의자
  show(parts, 'chair_birch', [1, 1], -75.0, -307.6, 1);
  show(parts, 'fruittree', [1, 1], -81.0, -307.0, 0); // 왼쪽 앞 화분
  // 벽 등불 둘 (뒤 벽 양쪽): 쇠 받침 + 노란 불빛
  for (const x of [ox - 2.4, ox + 2.4]) parts.push(box(0.06, 0.25, 0.12, x, 1.95, B + 0.16, IRON), box(0.18, 0.24, 0.18, x, 1.86, B + 0.28, 0xffe7a0), box(0.22, 0.04, 0.22, x, 2.0, B + 0.28, IRON));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

export function createWorkshopView(scene) {
  let mesh = null;
  return {
    show(v) {
      if (v && !mesh) {
        mesh = addOutline(new THREE.Mesh(workshopGeometry(), vertexColorToon), 0.02);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      if (mesh) mesh.visible = !!v;
    },
  };
}
