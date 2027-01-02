// 마을 꾸미기 (화면): 꾸밈 모양 그리기 · 마을회관 창구의 마을 꾸미기 탭 (규칙은 shared/decor.js, 서버는 server/decor.js)
// 꾸밈 모양은 앞(+z)을 보는 자기 기준으로 한 번 빚어 두고, 자리마다 옮기고 돌려 쓴다
import * as THREE from 'three';
import { storeUpRow } from './village-store.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MATS, countMat, buildLevel } from '../../shared/ages.js';
import { DECOR, DECOR_BY_ID, DECOR_CATS, DECOR_TABS, DECOR_SPOTS, SPOT_BY_ID, cellKey, YARD_STEPS, yardStep, yardNext, yardStepName, decorCost, cannotDecor, decorPrice, paveJoin, decorFits, decorTodo, paveCovers, paveOutline, outranks, PAVE_NB, PAVE_TIER, isFloor, withFill, yardName, yardWhere, spotOpen, spotCount, spotPoint, SWING, SEESAW, swingAngle, swingOffset, seesawTilt, seesawRise } from '../../shared/decor.js';
import { paint, skinToon, addOutline, basic, terrainH, TIME, CURVE, VIEW, LAMPS, LAMP_N, LAMP_TINT, liveGlows, curveOnly } from './materials.js';
import { floorToon } from './ground-tex.js';
import { mergeSkinned, wear, logGeometry, hewn, roofSlope } from './surface.js';
import { fireRing, flower, rock, leafCluster, FLOWERS, makeFx } from './build.js';
import { fmtC } from './shop.js';
import { LACK } from '../../shared/shop.js';
import { riverCenterZ, RIVER_HALF_WIDTH, WORLD, PLOTS, onRoad, inPlaza, planRoadLv } from '../../shared/world.js';
import { ICO } from './icons.js';
import { YARD_THEMES } from './yard-themes.js';
import { clipRing, ringArea, cutOut } from './pave-cut.js';
import { yardSvg } from './item-icons.js';
import { iga } from '../../shared/josa.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── 모양 ──
const C = {
  log: 0x9a6a45, logDark: 0x7d5434, logEnd: 0xe3b87f, birch: 0xeee4d0, birchDark: 0x3a3430, pine: 0xc9925a, peach: 0xd48a6a,
  stone: 0xb3ada2, stoneDark: 0x948d82, soil: 0x6b4a30, leaf: 0x6fb44f, straw: 0xe8c86a, rope: 0xcdb48a, iron: 0x5a5550,
};
const box = (w, h, d, x, y, z, color, { rx = 0, ry = 0, rz = 0 } = {}) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), color);
const cyl = (r, h, x, y, z, color, { rx = 0, rz = 0, ry = 0, seg = 10, r2 = r } = {}) =>
  paint(new THREE.CylinderGeometry(r2, r, h, seg).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), color);
const ball = (r, x, y, z, color, sy = 1) => paint(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), color);
// 통나무: 자리마다 굵기가 다르고 양 끝은 나이테 (surface.js). 그대로면 서 있고 rz 를 주면 눕는다
const log = (r, len, x, y, z, { color = C.log, rz = 0, ry = 0, seg = 9 } = {}) => logGeometry(r, len, color, { seed: Math.round((x * 7.3 + y * 31.7 + z * 13.1) * 10), end: C.logEnd, seg }).rotateZ(rz).rotateY(ry).translate(x, y, z);
// 판자 벤치 (등받이 · 팔걸이): 의자 셋이 같이 쓴다
function plankBench(parts, wood, dark) {
  for (let i = 0; i < 3; i++) parts.push(box(1.4, 0.05, 0.13, 0, 0.45, -0.15 + i * 0.15, i % 2 ? dark : wood));
  for (const sx of [-0.6, 0.6]) {
    for (const sz of [-0.17, 0.17]) parts.push(box(0.08, 0.44, 0.08, sx, 0.22, sz, dark));
    parts.push(box(0.08, 0.5, 0.08, sx, 0.7, -0.24, dark, { rx: -0.15 })); // 등받이 기둥
    parts.push(box(0.1, 0.05, 0.42, sx + Math.sign(sx) * 0.05, 0.66, -0.02, dark)); // 팔걸이
  }
  for (const y of [0.72, 0.88]) parts.push(box(1.4, 0.11, 0.04, 0, y, -0.25 - (y - 0.7) * 0.15, wood, { rx: -0.15 }));
}
function flowerBox(parts, x, y, z, w, d = 0.45) {
  parts.push(wear(box(w, 0.32, d, x, y + 0.16, z, C.log), 'wood'), box(w + 0.06, 0.05, d + 0.06, x, y + 0.33, z, C.logDark), box(w - 0.08, 0.04, d - 0.08, x, y + 0.31, z, C.soil));
  const n = Math.max(3, Math.round(w / 0.17));
  for (let k = 0; k < n; k++) for (const dz of [-d / 4, d / 4]) flower(parts, x - w / 2 + 0.1 + k * ((w - 0.2) / (n - 1)) + (dz > 0 ? 0.04 : 0), y + 0.38 + (k % 2) * 0.04, z + dz, FLOWERS[(k + (dz > 0 ? 2 : 0)) % FLOWERS.length], 0.1, 0.08);
}
// 빛: 자체로 밝은 공 + 땅의 노란 동그라미 (진짜 조명은 기기가 버벅여서 쓰지 않는다)
const glowMats = new Map();
const glowMat = (c, o = 1) => {
  const k = `${c}|${o}`;
  if (!glowMats.has(k)) {
    const m = basic(c, o < 1 ? { transparent: true, opacity: o, depthWrite: false } : {});
    m.userData.on = new THREE.Color(c);
    m.userData.off = new THREE.Color(c).lerp(new THREE.Color(0x9a958c), 0.85); // 꺼진 등: 빛 빠진 종이·유리·돌 색
    glowMats.set(k, m);
  }
  return glowMats.get(k);
};
// 가로등 켜기 0~1 (낮 0 · 해질녘부터 1): 불빛 공 색과 땅 빛을 함께 바꾼다
let lampLit = 1;
export function setLampLight(lit, night = lit) {
  lampLit = lit;
  for (const m of glowMats.values()) m.color.lerpColors(m.userData.off, m.userData.on, lit);
  HALO_MAT.opacity = lit * (0.08 + 0.07 * night); // 땅도 셰이더 빛(materials.js LAMPS)을 받으니 동그라미는 옅게 얹기만 (진하면 등 여럿이 겹친 자리가 하얗게 날아간다)
}

// 바닥 (설계: docs/바닥_이음새_설계.md): 자리 넓이(s.area)를 칸으로 채운다 (자리 가운데 기준 좌표, 자리는 돌리지 않는다). 강 위(다리 밑)는 비운다
// 시안·미리 굽기처럼 넓이가 없는 자리면 3m 네모
// 한 바닥 = 바탕판(줄눈 색, 틈으로 풀이 안 보이게) + 칸 + 풀과 닿는 가장자리의 솟은 경계 돌 + 다른 바닥과 닿는 곳의 이음 띠
// 겹친 곳은 높은 바닥 몫 (shared/decor.js outranks): 깔린 높은 이웃의 넓이 안은 비우고, 그 경계선을 따라 낮은 쪽이 띠를 놓는다
//   같은 종류면 그 돌로 한 줄 · 다른 종류면 높은 쪽 경계 돌 색 한 줄 (같은 종류로 끝과 끝만 맞닿으면 띠 없이 그대로 잇는다)
// 이웃이 안 깔렸으면 낮은 쪽도 그 넓이까지 그대로 깔고 끝에 경계 돌을 두른다. 깔린 이웃 쪽 경계 돌은 열고, 연 자리 양 끝엔 끝돌
const PAVE_STYLE = {
  pave_pebble: { cell: 0.5, c: [0xc9c2b6, 0xb3ab9f, 0xd8d1c4, 0x9f988d], edge: 0x8c857a, grout: 0xd6ccb8 },
  pave_stone: { cell: 0.6, c: [0xd8cfc0, 0xcfc4b2, 0xe2dacb, 0xc6baa6], edge: 0xa89c88, grout: 0x9e9486 },
  pave_brick: { cell: 0.8, c: [0xb8634a, 0xa8573f, 0xc4704f, 0x9e5a45], edge: 0x9a948a, grout: 0xcfc8bb },
  // 터 바닥 (docs/건물_터_바닥_설계.md): 자갈·돌판·벽돌은 길과 같은 돌 (길과 마당이 이어져 보이게) · 흙 마당 · 나무 마루
  yard_dirt: { cell: 0.5, c: [0xb9a58a, 0xa89478, 0xc8b89e], edge: 0xa39883, grout: 0xcdb48e },
  // 보도블록 마당 (터 바닥 마지막 단계): 따뜻한 빛 돌을 반 장씩 어긋나게 (마을 어디서나 같은 격자라 이웃 마당·동네 정비와 이음매 없이 이어진다)
  yard_town: { cell: 0.5, c: [0xdccdb4, 0xd0bfa3, 0xe6dac6, 0xc8b597, 0xd8c3a5], edge: 0xa38f74, grout: 0xb4a389 },
};
PAVE_STYLE.yard_pebble = PAVE_STYLE.pave_pebble;
PAVE_STYLE.yard_stone = PAVE_STYLE.pave_stone;
const LOOK = { yard_pebble: 'pave_pebble', yard_stone: 'pave_stone' }; // 칸 모양 (같은 돌은 같은 칸)
const PAVE_Y = 0.026, PAVE_STEP = 0.0022; // 칸 높이 = 땅 위 PAVE_Y + 높이 층(shared/decor.js PAVE_TIER) × PAVE_STEP: 겹치는 이웃은 높은 쪽이 늘 위
let paveSolid = true; // false: 칸·자갈을 옆면 없는 납작한 판으로 (부하 비교 · 가벼운 모드용). 윗면 높이는 같다
export function setPaveSolid(on) { paveSolid = !!on; }
const TILE = 0.03; // 칸 돌 두께: 바탕판 위로 살짝 솟는다 (옆면이 보여 그림이 아니라 돌처럼)
const CURB = { w: 0.22, h: 0.05 }; // 경계 돌: 너비 · 칸 윗면보다 더 솟은 높이
// 바닥 돌을 한 배열에 바로 쓴다: 돌마다 three.js 모양을 만들어 합치면 바닥 한 토막에 수천 개라 한 번 빚는 데 0.1~0.3초씩 걸렸다
// (깔 때마다 그 바닥과 이웃을 다시 빚으니 화면이 멈칫한다). 꼭짓점 색·면 방향(노멀)은 paint()·three.js 상자와 같다
function paveMesh() {
  const pos = [], nor = [], col = [], cols = new Map();
  const rgb = (hex) => cols.get(hex) ?? cols.set(hex, new THREE.Color(hex)).get(hex);
  // 볼록 다각형 (점은 바깥에서 볼 때 반시계 차례) → 부채꼴 삼각형
  const poly = (v, c) => {
    const [a, b, d] = v, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const L = Math.hypot(nx, ny, nz) || 1, C = rgb(c);
    nx /= L; ny /= L; nz /= L;
    for (let i = 1; i < v.length - 1; i++) for (const q of [v[0], v[i], v[i + 1]]) { pos.push(q[0], q[1], q[2]); nor.push(nx, ny, nz); col.push(C.r, C.g, C.b); }
  };
  return {
    poly,
    // 돌 하나: 밑 둘레 ring [[x, z]…] (위에서 볼 때 반시계) → 윗면(가운데 기준 top 배율로 좁힘) + 옆면 (sides: 고른 옆면 번호만, i 번 = ring[i]→ring[i+1])
    prism(ring, y0, y1, c, top = 1, sides = null) {
      const cx = ring.reduce((a, q) => a + q[0], 0) / ring.length, cz = ring.reduce((a, q) => a + q[1], 0) / ring.length;
      const up = ring.map(([x, z]) => [cx + (x - cx) * top, y1, cz + (z - cz) * top]);
      poly(up, c);
      if (y1 - y0 < 1e-4) return;
      for (let i = 0; i < ring.length; i++) {
        if (sides && !sides.includes(i)) continue;
        const j = (i + 1) % ring.length, [ax, az] = ring[i], [bx, bz] = ring[j];
        poly([[ax, y0, az], [bx, y0, bz], up[j], up[i]], c);
      }
    },
    geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    },
  };
}
// 네모 돌 밑 둘레 (가운데 x, z · 너비 w 가 ry 만큼 돈 방향): 옆면 0 왼끝 · 1 앞 긴 면 · 2 오른끝 · 3 뒤 긴 면 (three.js rotateY 와 같은 방향)
function rectRing(w, d, x, z, ry) {
  const c = Math.cos(ry), n = Math.sin(ry);
  return [[-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2]].map(([a, b]) => [x + a * c + b * n, z - a * n + b * c]);
}
const outlines = new Map(); // 자리 id → 가장자리 선 (shared/decor.js paveOutline)
const outlineOf = (sp) => (sp.id && SPOT_BY_ID[sp.id] === sp ? outlines.get(sp.id) ?? outlines.set(sp.id, paveOutline(sp)).get(sp.id) : paveOutline(sp));
const pathDist = (a, x, z) => {
  let best = Infinity;
  for (let i = 1; i < a.path.length; i++) {
    const [ax, az] = a.path[i - 1], [bx, bz] = a.path[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
function paveParts(parts, id, s) {
  let area = s.area || { rects: [[s.x - 1.5, s.x + 1.5, s.z - 1.5, s.z + 1.5]] };
  const spot = SPOT_BY_ID[s.id];
  // 깔린 이웃 (s.join = shared/decor.js paveJoin): hi 면 나보다 높은 바닥 (겹친 곳이 그쪽 몫)
  const nbs = spot ? PAVE_NB[s.id] ?? [] : [];
  const laid = (s.join ? s.join.split(',') : []).map((t) => {
    const [oid, kind] = t.split(':'), o = SPOT_BY_ID[oid], nb = nbs.find((n) => n.id === oid);
    return o && nb && PAVE_STYLE[kind] ? { ...nb, o, kind, hi: outranks(o, spot) < 0 } : null;
  }).filter(Boolean);
  const cutters = laid.filter((n) => n.hi && !n.chain);
  const cut = (x, z, m = 0) => cutters.some((n) => paveCovers(n.o, x, z, m));
  if (area.cells) { // 동네 정비: 깔린 높은 이웃 밑으로 한 칸 더 넣고 경계에서 잘라 맞춘다 (둥근 광장·비스듬한 길 곁에 세모난 풀이 남지 않게)
    const cells = new Set(area.cells);
    for (const c of area.cells) for (const n of [8191, 8192, 8193, -8191, -8192, -8193, 1, -1]) {
      if (!cells.has(c + n) && cut((Math.floor((c + n) / 8192) - 4096 + 0.5) * area.step, (((c + n) % 8192) - 4096 + 0.5) * area.step)) cells.add(c + n);
    }
    area = { ...area, cells };
  }
  const me = spot && !area.cells ? spot : { ...(spot ?? s), area };
  let seed = 7;
  for (const ch of `${id}${s.id ?? ''}`) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const wet = (x, z) => Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH + 0.6;
  const yStep = YARD_STEPS.indexOf(id) + 1, theme = me.cat === 'yard' && yStep >= 3 ? YARD_THEMES[me.plot] : null; // 건물 마당 (3·4단계, client/src/yard-themes.js)
  const STYLE = theme?.style ?? PAVE_STYLE[id], k = STYLE.cell, tier = PAVE_TIER[s.id] ?? 1, Y = PAVE_Y + tier * PAVE_STEP, look = LOOK[id] ?? id;
  // 터 바닥: 건물 몸통(area.under) 밑과 넓이 안 나무·바위 둘레는 비운다 (나무가 마당 돌 사이로 자란다)
  const ground = me.cat === 'yard' || me.cat === 'fill'; // 터 바닥 · 동네 정비 (흙길로 열고 나무 둘레를 비운다)
  const cellPts = area.cells ? [...area.cells].map((c) => [(Math.floor(c / 8192) - 4096 + 0.5) * area.step, ((c % 8192) - 4096 + 0.5) * area.step]) : null; // 칸 가운데
  const hole = area.hole, [bx0, bx1, bz0, bz1] = area.rects?.[0] ?? (cellPts ? [Math.min(...cellPts.map((q) => q[0])), Math.max(...cellPts.map((q) => q[0])), Math.min(...cellPts.map((q) => q[1])), Math.max(...cellPts.map((q) => q[1]))] : [0, 0, 0, 0]);
  const trees = ground ? WORLD.colliders.filter((c) => (c.tree !== undefined || c.rock !== undefined) && c.x > bx0 - 1 && c.x < bx1 + 1 && c.z > bz0 - 1 && c.z < bz1 + 1) : [];
  // 건물 밑은 몸통 자리(area.under)보다 0.8m 더 안쪽만 비운다: 건물이 자리보다 작아 벽 둘레에 풀 띠가 보이던 것 (벽 밑 바닥은 건물에 가려진다)
  // 밑이 트인 건물(등대처럼 기둥만 선 것, 테마 open)은 밑까지 깐다
  const HI = 0.8, under = area.under, wall = (x, z, m) => under && !theme?.open && under.some((h) => x > h[0] + m + HI && x < h[1] - m - HI && z > h[2] + m + HI && z < h[3] - m - HI);
  // 나무·바위 자리: 둥글게 비우고 (반지름 PIT[0] 만큼 더 넓게) 테두리 돌을 한 바퀴 두른다 (PIT[1] 까지). 걸친 돌은 trim 이 자른다
  const PIT = [0.24, 0.41], pits = trees.map((c) => ({ x: c.x, z: c.z, area: { r: c.r + PIT[1] } }));
  const gap = (x, z, m) => wall(x, z, m) || trees.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + (m > 0.2 ? PIT[0] + 0.08 : PIT[1] + 0.06)); // m 0.3: 바탕판 (테두리 돌 밑까지)
  const keep = (x, z) => !cut(x, z, -k * 0.25); // 칸 가운데가 높은 이웃 안으로 칸 1/4 넘게 들면 뺀다 (조금 들어간 칸은 위층인 이웃 밑에 가려진다 · 건물 마당 무늬용)
  const some = (x, z) => !cut(x, z, -k * 0.72); // 칸이 조금이라도 높은 이웃 밖으로 나오나 (나온 만큼만 잘라 놓는다: trim)
  const chains = area.path ? nbs.filter((n) => n.chain).map((n) => SPOT_BY_ID[n.id]) : []; // 같은 길 앞뒤 토막: 가운데 선에 더 가까운 쪽 몫
  // 바탕판 몫: 풀과 닿는 가장자리는 경계 돌 밑까지만 (줄 무늬 계단이 돌 밖으로 비어져 나오지 않게) · 깔린 이웃과 닿는 곳은 끝까지
  // 깔린 높은 이웃 쪽은 그 안으로 0.1m 더 (이웃 바탕판이 한 층 위라 가려지고, 경계에 실금 같은 풀이 안 보인다)
  // 도시계획 길(꺾은선·고리길)은 네모 테두리가 넓어 훑는 점 대부분이 길 밖이다: 1m 칸 가운데 길 가까운 칸만 미리 적어 두고 나머지는 바로 건너뛴다
  const near1 = area.path && (() => {
    const set = new Set(), R = Math.ceil(area.w / 2 + 1.5);
    for (let i = 1; i < area.path.length; i++) {
      const [ax, az] = area.path[i - 1], [bx, bz] = area.path[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
      for (let t = 0; t <= n; t++) {
        const cx = Math.floor(ax + ((bx - ax) * t) / n), cz = Math.floor(az + ((bz - az) * t) / n);
        for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) set.add((cx + dx) * 4096 + cz + dz);
      }
    }
    return set;
  })();
  const own = (x, z) => (!near1 || near1.has(Math.floor(x) * 4096 + Math.floor(z))) && (paveCovers(me, x, z, -0.12) || (paveCovers(me, x, z) && laid.some((n) => paveCovers(n.o, x, z, n.o.area.cells ? 0.5 : 0.12))))
    && !cut(x, z, -0.1) && !wet(x, z) && !gap(x, z, 0.3) && !chains.some((o) => pathDist(o.area, x, z) < pathDist(area, x, z) - 1e-6);
  const M = paveMesh();
  // 돌 하나 = 두께 TILE 인 납작한 상자 (밑면 없이): 돌 사이 틈으로 바탕판이 비쳐 줄눈이 되고, 옆면이 보여 살짝 솟아 보인다. y 는 돌 밑면 높이
  // 높은 이웃·둥근 가장자리(rounds: 광장 테두리 · 길이 꺾이는 바깥 모서리)·꺾인 길의 이등분선(miter)에 걸친 돌은 그 선에서 잘라 놓는다 (석공이 자른 돌처럼 경계가 매끈하게)
  let rounds = [], miter = []; // rounds: [가운데 x, z, 반지름, (길이면) 모서리 바깥쪽 방향 x, z]
  const past = ([cx, cz, r, ux, uz], x, z) => ux !== undefined && (x - cx) * ux + (z - cz) * uz < 0 ? 0 : Math.max(0, Math.hypot(x - cx, z - cz) - r); // 둥근 가장자리 밖으로 나간 거리
  const trim = (ring, x, z) => {
    const R = Math.max(...ring.map((q) => Math.hypot(q[0] - x, q[1] - z)));
    for (const n of cutters) if (ring.length) ring = cutOut(ring, n.o, x, z, R);
    for (const o of pits) if (ring.length) ring = cutOut(ring, o, x, z, R);
    for (const q of rounds) for (const [px, pz] of ring) if (past(q, px, pz)) { const d = Math.hypot(px - q[0], pz - q[1]), nx = (px - q[0]) / d, nz = (pz - q[1]) / d; ring = clipRing(ring, q[0] + nx * q[2], q[1] + nz * q[2], -nx, -nz); }
    for (const m of miter) ring = clipRing(ring, ...m);
    return ring;
  };
  const put = (ring, x, z, c, y = Y) => { // 마을 좌표 돌 하나 (볼록 다각형)
    if (wet(x, z) || wall(x, z, 0.15)) return;
    const cutRing = trim(ring, x, z);
    if (cutRing.length < 3 || (cutRing !== ring && ringArea(cutRing) < 0.006)) return; // 부스러기는 줄눈으로
    M.prism(cutRing.map(([px, pz]) => [px - s.x, pz - s.z]), paveSolid ? y : y + TILE, y + TILE, c);
  };
  const slab = (w, d, x, z, c, ry = 0) => put(rectRing(w, d, x, z, ry), x, z, c);
  // 솟은 돌 (윗면이 칸 윗면보다 CURB.h 위 · h 는 밑이 땅에 조금 묻히는 높이). 줄지어 놓는 경계 돌은 윗면과 긴 옆면 둘만 (밑면·맞붙는 끝면은 안 보여서 뺀다: 마을 전체 경계 돌이 만 개가 넘는다)
  const stone = (w, h, d, x, z, c, ry = 0, ends = false) => {
    if (wet(x, z) || wall(x, z, 0.15)) return;
    const y1 = Y + TILE + CURB.h, ring = rectRing(w, d, x, z, ry), t = trim(ring, x, z);
    if (t.length > 2) M.prism(t.map(([px, pz]) => [px - s.x, pz - s.z]), y1 - h, y1, c, 1, ends || t !== ring ? null : [1, 3]);
  };
  const dark = (c, t = 0.18) => new THREE.Color(c).lerp(new THREE.Color(0x4a443c), t).getHex();
  // 1) 바탕판: 내 몫을 0.25m 줄로 훑어 이어진 구간마다 판 하나
  {
    let x0, x1, z0, z1;
    if (area.r) [x0, x1, z0, z1] = [s.x - area.r, s.x + area.r, s.z - area.r, s.z + area.r];
    else if (cellPts) [x0, x1, z0, z1] = [bx0 - 0.3, bx1 + 0.3, bz0 - 0.3, bz1 + 0.3];
    else if (area.rects) [x0, x1, z0, z1] = [Math.min(...area.rects.map((r) => r[0])), Math.max(...area.rects.map((r) => r[1])), Math.min(...area.rects.map((r) => r[2])), Math.max(...area.rects.map((r) => r[3]))];
    else { const xs = area.path.map((p) => p[0]), zs = area.path.map((p) => p[1]), h = area.w / 2 + 0.1; [x0, x1, z0, z1] = [Math.min(...xs) - h, Math.max(...xs) + h, Math.min(...zs) - h, Math.max(...zs) + h]; }
    // 줄마다 0.5m 씩 짚다가 안팎이 바뀌는 곳만 반씩 좁혀 3cm 까지 찾는다 (0.1m 마다 다 짚으면 마을 바닥을 다 깔 때 1초 가까이 걸렸다)
    // 1m 마다 끊는다: 땅이 둥글게 굽고 언덕도 있어, 긴 판 하나는 가운데가 땅에 잠기거나(풀이 비침) 돌 위로 떴다 · 끊는 자리는 마을 한 격자라 이웃 판과 높이가 같다
    const band = (a, b, z) => {
      for (let q = a; q < b;) {
        const e = Math.min(b, Math.floor(q) + 1);
        M.prism(rectRing(e - q, 0.27, (q + e) / 2 - s.x, z - s.z, 0), Y - 0.0011, Y - 0.0011, STYLE.grout);
        q = e;
      }
    };
    for (let z = Math.floor(z0 / 0.25) * 0.25 + 0.125; z < z1; z += 0.25) { // 줄은 마을 전체 한 격자: 이웃 바닥의 줄과 같은 높이라 경계에서 빈틈 없이 맞닿는다
      let xa = x0, va = own(x0, z), start = x0;
      for (let x = x0 + 0.5; ; x += 0.5) {
        const xb = Math.min(x, x1), vb = xb < x1 && own(xb, z);
        if (vb !== va) {
          let a = xa, b = xb;
          for (let i = 0; i < 4; i++) { const m = (a + b) / 2; if (own(m, z) === va) a = m; else b = m; }
          const e = (a + b) / 2;
          if (va) band(start, e, z); else start = e;
        }
        xa = xb; va = vb;
        if (xb >= x1) break;
      }
    }
  }
  for (const c of trees) { // 나무 자리 테두리 돌 (이웃 바닥에 걸친 나무는 저마다 제 몫만 두른다)
    const r0 = c.r + PIT[0], r1 = c.r + PIT[1] - 0.02, rm = (r0 + r1) / 2, n = Math.round((Math.PI * 2 * rm) / 0.3), half = Math.PI / n - 0.015 / rm;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, x = c.x + Math.cos(t) * rm, z = c.z + Math.sin(t) * rm;
      if (!paveCovers(me, x, z) || cut(x, z) || wet(x, z) || wall(x, z, 0.15) || trees.some((o) => o !== c && Math.hypot(x - o.x, z - o.z) < o.r + PIT[0])) continue;
      M.prism([[r0, -half], [r0, half], [r1, half], [r1, -half]].map(([d, h]) => [c.x + Math.cos(t + h) * d - s.x, c.z + Math.sin(t + h) * d - s.z]), Y - 0.03, Y + TILE + 0.025, pick([STYLE.edge, dark(STYLE.edge, 0.08), dark(STYLE.edge, -0.15)]));
    }
  }
  // 2) 칸. 칸 하나 (가운데 x, z): 자갈은 작은 오각 돌 둘 · 돌판은 살짝 비뚤게 하나 · 벽돌은 칸마다 방향을 바꾼 둘 (바구니 엮기)
  const cell = (x, z, i, j) => {
    if (look === 'yard_dirt') { // 흙 마당: 바탕판이 다진 흙 · 칸마다 작은 돌을 드문드문 (반쯤 묻혀 낮게)
      if (rand() > 0.3) return;
      const px = x + (rand() - 0.5) * k * 0.7, pz = z + (rand() - 0.5) * k * 0.7, r = 0.05 + rand() * 0.05, rot = rand() * 6;
      if (wet(px, pz) || gap(px, pz, 0.15) || cut(px, pz, 0.02)) return;
      const ring = Array.from({ length: 5 }, (_, q) => { const t = rot - (q * Math.PI * 2) / 5; return [px - s.x + Math.cos(t) * r, pz - s.z + Math.sin(t) * r * 0.8]; });
      M.prism(ring, paveSolid ? Y : Y + TILE * 0.5, Y + TILE * 0.5, pick(STYLE.c), paveSolid ? 0.7 : 1);
    } else if (look === 'pave_pebble') {
      for (const [dx, dz] of [[-0.12, -0.1], [0.12, 0.12]]) {
        const px = x + dx + (rand() - 0.5) * 0.08, pz = z + dz + (rand() - 0.5) * 0.08, r = 0.11 + rand() * 0.06;
        if (wet(px, pz) || gap(px, pz, 0.15) || cut(px, pz, 0.02) || rounds.some((q) => past(q, px, pz)) || miter.some(([ax, az, nx, nz]) => (px - ax) * nx + (pz - az) * nz < 0)) continue;
        // 위가 조금 좁은 납작한 오각 돌 (밑면 없이: 윗면 삼각형 3 + 옆면 10)
        const sz = 0.75 + rand() * 0.4, rot = rand() * 6, c = Math.cos(rot), n = Math.sin(rot);
        const ring = Array.from({ length: 5 }, (_, q) => { const t = (-q * Math.PI * 2) / 5, a = Math.cos(t) * r, b = Math.sin(t) * r * sz; return [px - s.x + a * c + b * n, pz - s.z - a * n + b * c]; });
        M.prism(ring, paveSolid ? Y : Y + TILE, Y + TILE, pick(STYLE.c), paveSolid ? 0.72 : 1);
      }
    } else if (look === 'pave_stone') slab(k - 0.07, k - 0.07, x, z, pick(STYLE.c), (rand() - 0.5) * 0.1);
    else for (const o of [-1, 1]) (i + j) % 2 ? slab(k - 0.04, k / 2 - 0.04, x, z + o * k / 4, pick(STYLE.c)) : slab(k / 2 - 0.04, k - 0.04, x + o * k / 4, z, pick(STYLE.c));
  };
  const near = (x, z, m) => laid.some((n) => paveCovers(n.o, x, z, m)); // 깔린 이웃 곁 (테두리를 열 곳)
  if (area.r) { // 광장: 네모 칸으로 채우고 둥근 테두리에서 자른다 · 테두리 돌 두 바퀴는 끊기지 않고 한 바퀴 돈다 (안쪽은 칸 색 납작 돌 · 바깥은 풀 쪽만 솟은 경계 돌, 길·이웃 바닥 쪽은 납작한 문턱 돌)
    const r = area.r;
    const disc = r - 0.98;
    rounds = [[s.x, s.z, disc]];
    const N = Math.ceil(disc / k); // 칸 줄은 광장 가운데에서 시작
    for (let j = -N; j < N; j++) for (let i = -N; i < N; i++) {
      const x = s.x + (i + 0.5) * k, z = s.z + (j + 0.5) * k;
      if (Math.hypot(x - s.x, z - s.z) < disc + k * 0.72 && some(x, z)) cell(x, z, i + N, j + N);
    }
    rounds = [];
    for (const [r0, r1, outer] of [[r - 0.96, r - 0.54, false], [r - 0.5, r, true]]) {
      const rm = (r0 + r1) / 2, n = Math.round((Math.PI * 2 * rm) / 0.5), half = Math.PI / n - 0.02 / rm;
      const at = (i, d) => { const t = ((i + 0.5) / n) * Math.PI * 2; return [s.x + Math.cos(t) * d, s.z + Math.sin(t) * d]; };
      const open = Array.from({ length: n }, (_, i) => { const [x, z] = at(i, r + 0.15); return laid.some((m) => paveCovers(m.o, x, z, m.o.area.cells ? 0.3 : 0.05)); });
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n) * Math.PI * 2, [x, z] = at(i, rm);
        const ring = [[r0, -half], [r0, half], [r1, half], [r1, -half]].map(([d, h]) => [s.x + Math.cos(t + h) * d, s.z + Math.sin(t + h) * d]); // 부채꼴 돌: 이웃 돌과 틈이 고르다
        if (!outer) put(ring, x, z, pick(STYLE.c));
        else if (open[i]) put(ring, x, z, dark(STYLE.edge, -0.15 - rand() * 0.15));
        else if (!wet(x, z)) {
          const end = open[(i + 1) % n] || open[(i + n - 1) % n], y1 = Y + TILE + CURB.h + (end ? 0.02 : 0); // 끝돌: 문턱 양 끝 (조금 높고 짙게)
          M.prism(ring.map(([px, pz]) => [px - s.x, pz - s.z]), Y - 0.03, y1, end ? dark(STYLE.edge, 0.3) : pick([STYLE.edge, dark(STYLE.edge, 0.08), dark(STYLE.edge, -0.15)]));
        }
      }
    }
  }
  if (area.path) { // 도시계획 길: 가운데 선을 따라 길 방향으로 칸을 놓는다 (대각선·고리길도)
    const nw = Math.max(1, Math.round(area.w / k)), cw = area.w / nw, pts = area.path, last = pts.length - 1;
    const dirOf = ([ax, az], [bx, bz]) => { const L = Math.hypot(bx - ax, bz - az) || 1; return [(bx - ax) / L, (bz - az) / L, L]; };
    const dir = (g) => dirOf(pts[g - 1], pts[g]);
    // 꺾이는 곳: 양쪽 토막을 꺾인 각의 반(이등분선)에서 맞댄다. 완만하면(고리길) 칸을 이등분선에 맞춰 조금 비스듬히 → 자투리 돌 없이 이어진다
    // 많이 꺾이면 토막을 더 늘여 깔고 이등분선에서 자른다 (miter)
    const turn = (u, v) => (v[1] * u[0] - v[0] * u[1]) / (1 + u[0] * v[0] + u[1] * v[1]); // 가운데에서 옆으로 1m 갈 때 이등분선이 길 방향으로 밀리는 거리
    let n0 = 0; // 앞 토막까지 놓은 칸 줄 수 (바구니 엮기 무늬가 이어지게)
    for (let g = 1; g <= last; g++) {
      const [ux, uz, L] = dir(g), [ax, az] = pts[g - 1], [bx, bz] = pts[g], pu = g > 1 ? dir(g - 1) : area.before && dirOf(area.before, pts[0]), nu = g < last ? dir(g + 1) : area.after && dirOf(pts[last], area.after); // 토막 끝은 이웃 토막 방향으로
      const q0 = pu ? -turn([ux, uz], pu) : 0, q1 = nu ? -turn([ux, uz], nu) : 0, soft0 = Math.abs(q0) < 0.2, soft1 = Math.abs(q1) < 0.2;
      const e0 = soft0 ? 0 : Math.min(area.w, (area.w / 2) * Math.abs(q0)) + cw, e1 = soft1 ? 0 : Math.min(area.w, (area.w / 2) * Math.abs(q1)) + cw;
      const n = Math.max(1, Math.round((L + e0 + e1) / k)), P = (v, o) => { const t0 = soft0 ? q0 * o : -e0, t1 = soft1 ? L + q1 * o : L + e1, t = t0 + ((t1 - t0) * v) / n; return [ax + ux * t - uz * o, az + uz * t + ux * o]; }; // 칸 번호 v (길 방향) · 가운데에서 옆으로 o
      miter = [!soft0 && [ax, az, pu[0] + ux, pu[1] + uz], !soft1 && [bx, bz, -ux - nu[0], -uz - nu[1]]].filter(Boolean);
      rounds = [!soft0 && [ax, az, area.w / 2, -ux, -uz], !soft1 && [bx, bz, area.w / 2, ux, uz]].filter(Boolean);
      const quad = (v0, v1, o0, o1, m, a = 0) => { // 칸 하나: 틈 m 의 반씩 줄인 네모 (길 방향에 맞춰 비스듬히) · a: 살짝 비뚤게
        const dv = (m / 2) * (n / (L + e0 + e1)), [x, z] = P((v0 + v1) / 2, (o0 + o1) / 2), cs = Math.cos(a), sn = Math.sin(a);
        put([[v0 + dv, o0 + m / 2], [v0 + dv, o1 - m / 2], [v1 - dv, o1 - m / 2], [v1 - dv, o0 + m / 2]].map(([v, o]) => { const [px, pz] = P(v, o); return [x + (px - x) * cs + (pz - z) * sn, z - (px - x) * sn + (pz - z) * cs]; }), x, z, pick(STYLE.c));
      };
      for (let i = 0; i < n; i++) for (let j = 0; j < nw; j++) {
        const o0 = j * cw - area.w / 2, o1 = o0 + cw, om = (o0 + o1) / 2, [x, z] = P(i + 0.5, om);
        if (!some(x, z)) continue;
        if (look === 'pave_pebble') cell(x, z, i, j);
        else if (look === 'pave_stone') quad(i, i + 1, o0, o1, 0.07, (rand() - 0.5) * 0.1);
        else if ((n0 + i + j) % 2) { quad(i, i + 1, o0, om, 0.04); quad(i, i + 1, om, o1, 0.04); } else { quad(i, i + 0.5, o0, o1, 0.04); quad(i + 0.5, i + 1, o0, o1, 0.04); }
      }
      n0 += n;
    }
    rounds = []; miter = [];
  }
  // 건물 마당 그리기 도구 (client/src/yard-themes.js 첫머리 설명): 마을 좌표 · 높이는 바닥 윗면 기준 · 물·나무·건물 밑은 알아서 뺀다
  let kit = null;
  const makeKit = (tiles) => {
    const yb = Y + TILE, [x0, x1, z0, z1] = area.rects[0], TAU = Math.PI * 2;
    const margin = { w: hole[0] - x0, e: x1 - hole[1], n: hole[2] - z0, s: z1 - hole[3] };
    const front = PLOTS.find((p) => p.id === me.plot)?.door ?? Object.keys(margin).sort((a, b) => margin[b] - margin[a])[0];
    const hx = (hole[0] + hole[1]) / 2, hz = (hole[2] + hole[3]) / 2;
    const F = { n: [[hx, z0], [hx, hole[2]], [0, 1], [1, 0]], s: [[hx, z1], [hx, hole[3]], [0, -1], [1, 0]], w: [[x0, hz], [hole[0], hz], [1, 0], [0, 1]], e: [[x1, hz], [hole[1], hz], [-1, 0], [0, 1]] }[front];
    const depth = Math.hypot(F[1][0] - F[0][0], F[1][1] - F[0][1]);
    const d = {
      step: yStep, rand, pick, dark, rect: [x0, x1, z0, z1], along: front === 'n' || front === 's',
      gate: { x: F[0][0], z: F[0][1] }, door: { x: F[1][0], z: F[1][1] }, inX: F[2][0], inZ: F[2][1], axX: F[3][0], axZ: F[3][1],
      mid: { x: (F[0][0] + F[1][0]) / 2, z: (F[0][1] + F[1][1]) / 2 }, ms: Math.max(0.5, Math.min(1, (depth - 0.3) / 1.9)),
    };
    let mk = 0; // 문 앞 무늬 (d.medal 안): 앞마당이 좁으면 무늬 자리를 가운데로 줄인다
    const T = (x, z) => (mk ? [d.mid.x + (x - d.mid.x) * d.ms, d.mid.z + (z - d.mid.z) * d.ms] : [x, z]), S = (r) => (mk ? r * d.ms : r);
    const ok = (x, z) => !wet(x, z) && !gap(x, z, 0.15);
    d.medal = (f) => { mk = 1; try { f(); } finally { mk = 0; } };
    d.has = (x, z) => tiles.has(cellKey(x, z)) && keep(x, z);
    d.holeDist = (x, z) => Math.hypot(Math.max(hole[0] - x, 0, x - hole[1]), Math.max(hole[2] - z, 0, z - hole[3]));
    d.tileSlab = (w, dd, x, z, c, ry = 0) => { [x, z] = T(x, z); slab(S(w), S(dd), x, z, c, ry); };
    d.box = (w, dd, x, z, h0, h1, c, ry = 0, top = 1) => { [x, z] = T(x, z); if (ok(x, z)) M.prism(rectRing(S(w), S(dd), x - s.x, z - s.z, ry), yb + h0, yb + h1, c, top); };
    d.ngon = (x, z, r, n, h0, h1, c, rot = 0, sx = 1, top = 1) => {
      [x, z] = T(x, z); r = S(r);
      if (!ok(x, z)) return;
      const cs = Math.cos(rot), sn = Math.sin(rot);
      M.prism(Array.from({ length: n }, (_, q) => { const t = -(q * TAU) / n, a = Math.cos(t) * r, b = Math.sin(t) * r * sx; return [x - s.x + a * cs + b * sn, z - s.z - a * sn + b * cs]; }), yb + h0, yb + h1, c, top);
    };
    d.poly = (pts, h0, h1, c) => {
      pts = pts.map(([x, z]) => T(x, z));
      const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cz = pts.reduce((a, q) => a + q[1], 0) / pts.length;
      if (!ok(cx, cz)) return;
      pts.sort((p, q) => Math.atan2(q[1] - cz, q[0] - cx) - Math.atan2(p[1] - cz, p[0] - cx)); // 위에서 볼 때 반시계 (rectRing 과 같은 차례)
      M.prism(pts.map(([x, z]) => [x - s.x, z - s.z]), yb + h0, yb + h1, c);
    };
    d.tileHex = (x, z, r, c) => d.ngon(x, z, r, 6, paveSolid ? -TILE : 0, 0, c, Math.PI / 6);
    return d;
  };
  if (ground) { // 터 바닥·동네 정비: 마을 전체 한 격자(0.5m 칸)에 놓는다 → 이웃 마당·동네 정비와 칸 줄이 맞는다
    // 터 바닥 네모는 칸 가운데가 가장자리에서 0.2m 넘게 안쪽인 칸만 (칸이 경계 돌 밖으로 비어져 나오지 않게) · 깔린 이웃 쪽은 가장자리까지
    const tiles = new Set(area.cells ?? []);
    if (!area.cells) for (let ix = Math.floor(bx0 / 0.5); ix * 0.5 < bx1; ix++) for (let iz = Math.floor(bz0 / 0.5); iz * 0.5 < bz1; iz++) {
      const x = (ix + 0.5) * 0.5, z = (iz + 0.5) * 0.5;
      if (paveCovers(me, x, z, -0.2) || (paveCovers(me, x, z) && near(x, z, 0.3))) tiles.add(cellKey(x, z));
    }
    // 옆 칸이 같은 무늬로 깔렸나 (내 칸이거나, 같은 종류로 깔린 이웃 터·동네 칸): 경계에 걸친 돌은 왼쪽 칸이 놓아 이음매에서 반 장으로 쪼개지지 않게
    const twin = laid.filter((n) => n.kind === id);
    const has = (x, z) => tiles.has(cellKey(x, z)) || twin.some((n) => paveCovers(n.o, x, z, -0.2));
    if (theme) { // 건물 마당: 한 번 그릴 것 (육각·디딤돌) → 칸마다 → 4단계 문 앞 무늬
      kit = makeKit(tiles);
      theme.floor?.(kit);
      if (theme.tile) for (const c of tiles) {
        const x = (Math.floor(c / 8192) - 4096 + 0.5) * 0.5, z = ((c % 8192) - 4096 + 0.5) * 0.5;
        if (keep(x, z)) theme.tile(kit, x, z, Math.floor(x / 0.5), Math.floor(z / 0.5));
      }
      if (yStep === 4) theme.extra?.(kit);
    } else for (const c of tiles) {
      const x = (Math.floor(c / 8192) - 4096 + 0.5) * 0.5, z = ((c % 8192) - 4096 + 0.5) * 0.5;
      if (!some(x, z)) continue;
      if (look === 'pave_stone') slab(0.44, 0.44, x, z, pick(STYLE.c), (rand() - 0.5) * 0.08);
      else if (look === 'yard_town') for (const r of [0, 1]) { // 칸 하나 = 두 줄 · 위 줄은 칸에 맞춘 한 장, 아래 줄은 반 장 어긋나 이웃 칸과 한 장을 나눠 쓴다
        const zz = z - 0.125 + r * 0.25;
        if (!r) slab(0.465, 0.215, x, zz, pick(STYLE.c));
        else {
          if (has(x + 0.5, z)) slab(0.465, 0.215, x + 0.25, zz, pick(STYLE.c)); // 오른쪽 칸과 나눠 쓰는 한 장 (오른쪽 칸은 안 놓는다)
          else slab(0.215, 0.215, x + 0.125, zz, pick(STYLE.c));
          if (!has(x - 0.5, z)) slab(0.215, 0.215, x - 0.125, zz, pick(STYLE.c)); // 왼쪽 끝 반 장
        }
      } else cell(x, z, Math.floor(x / 0.5), Math.floor(z / 0.5));
    }
  } else for (const [x0, x1, z0, z1] of area.rects ?? []) { // 길: 넓이에 꼭 맞게 칸 수를 정해 늘어놓는다 (끝에서 넘치지 않게)
    const nx = Math.max(1, Math.round((x1 - x0) / k)), nz = Math.max(1, Math.round((z1 - z0) / k)), cw = (x1 - x0) / nx, ch = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = x0 + (i + 0.5) * cw, z = z0 + (j + 0.5) * ch;
      if (some(x, z)) cell(x, z, i, j);
    }
  }
  // 3) 길 가장자리: 풀과 닿는 곳은 솟은 경계 돌 · 깔린 이웃과 닿는 곳은 열고 (그 양 끝은 끝돌) · 높은 이웃에 먹힌 곳은 없음
  if (!area.r) for (const run of outlineOf(me)) {
    const st = run.map((p) => {
      if (wet(p.x, p.z) || cut(p.x, p.z, -0.05)) return 0;
      const ox = p.x + p.nx * 0.2, oz = p.z + p.nz * 0.2;
      if (near(ox, oz, 0)) return 1;
      if (ground && (onRoad(ox, oz) || inPlaza(ox, oz) || planRoadLv(ox, oz) > 0)) return 0; // 터 바닥이 안 깔린 흙길·광장에 닿는 쪽: 끝돌 없이 연다 (흙길로 이어지는 들목)
      return 2; // 0 없음 · 1 열림 · 2 경계 돌
    });
    run.forEach((p, i) => {
      if (st[i] !== 2) return;
      const ry = -Math.atan2(p.nx, -p.nz), x = p.x - p.nx * 0.06, z = p.z - p.nz * 0.06; // 돌 길이 방향 = 가장자리 방향 (-nz, nx)
      if (st[i - 1] === 1 || st[i + 1] === 1) stone(p.len + 0.02, CURB.h + TILE + 0.05, CURB.w + 0.1, x - p.nx * 0.02, z - p.nz * 0.02, dark(STYLE.edge, 0.3), ry, true); // 끝돌
      else stone(p.len - 0.04, CURB.h + TILE + 0.03, CURB.w, x, z, pick([STYLE.edge, dark(STYLE.edge, 0.08), dark(STYLE.edge, -0.15)]), ry);
    });
  }
  // 5) 터 경계 (계획도시처럼 터마다 네모 경계 · 앞쪽 건물 가운데에 들어가는 틈): 터 바닥 단계를 따라 좋아진다
  //    모두 낮은 경계석 (울타리 없이): 1 막돌 · 2 경계석 한 줄 · 3 다듬은 경계석 + 띠돌 + 머릿돌 · 4 마을 경계 (회색 화강 경계석 두 줄 + 머릿돌, 마을 어디서나 같은 꼴)
  //    이웃 터와 맞닿은 변은 선 위에 하나만 (둘 다 깔렸으면 id 가 앞선 터가 · 한쪽만 깔렸으면 깔린 터가) · 나무·바위 둘레와 물은 비운다 · 부딪히지 않는 낮은 경계
  const step = yStep;
  if (me.cat === 'yard' && step && hole) {
    const [x0, x1, z0, z1] = area.rects[0], yb = Y + TILE;
    const margin = { w: hole[0] - x0, e: x1 - hole[1], n: hole[2] - z0, s: z1 - hole[3] };
    const front = PLOTS.find((p) => p.id === me.plot)?.door ?? Object.keys(margin).sort((a, b) => margin[b] - margin[a])[0]; // 건물 문 쪽이 앞 (없으면 앞마당이 가장 넓은 쪽)
    const GATE = 1.4; // 들목 반 너비
    const gx = (hole[0] + hole[1]) / 2, gz = (hole[2] + hole[3]) / 2;
    const yards = DECOR_SPOTS.filter((o) => o.cat === 'yard' && o !== me);
    const STONE = step === 4 ? [0x9f9a90, 0xa8a398, 0x958f85] : [0xb3a998, 0xa89e8c, 0xbdb3a3]; // 마지막 단계는 밝은 바닥 위에서 구획이 읽히게 회색 화강
    for (const side of ['n', 's', 'w', 'e']) {
      const horiz = side === 'n' || side === 's', [a0, a1] = horiz ? [x0, x1] : [z0, z1];
      const line = { n: z0, s: z1, w: x0, e: x1 }[side], [nx, nz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[side];
      const n = Math.max(1, Math.round((a1 - a0) / 0.5)), L = (a1 - a0) / n;
      const segs = []; // 조각마다 [그릴까, 선에서 안쪽으로 들일 거리]
      for (let i = 0; i < n; i++) {
        const a = a0 + (i + 0.5) * L, [px, pz] = horiz ? [a, line] : [line, a];
        const other = yards.find((o) => paveCovers(o, px + nx * 0.35, pz + nz * 0.35, -0.05));
        let draw = true, inset = 0.22;
        if (other) { // 이웃 터와 맞닿은 변: 선 위에 하나만
          const ts = YARD_STEPS.indexOf(laid.find((m) => m.id === other.id)?.kind) + 1; // 이웃 터 단계 (안 깔렸으면 0)
          draw = !ts || step > ts || (step === ts && me.id < other.id); inset = 0; // 더 높은 단계 터의 테두리 (같으면 id 가 앞선 터)
        }
        if (side === front && Math.abs(a - (horiz ? gx : gz)) < GATE) draw = false; // 들목
        const qx = px - nx * inset, qz = pz - nz * inset;
        if (wet(qx, qz) || trees.some((c) => Math.hypot(qx - c.x, qz - c.z) < c.r + 0.35)) draw = false;
        segs.push([draw, inset]);
      }
      // 같은 조각끼리 한 줄로 이어 긴 상자 하나씩 (삼각형을 아낀다)
      for (let i = 0; i < n; ) {
        let j = i; while (j + 1 < n && segs[j + 1][0] === segs[i][0] && segs[j + 1][1] === segs[i][1]) j++;
        if (segs[i][0]) {
          const ra = a0 + i * L, rb = a0 + (j + 1) * L, inset = segs[i][1], len = rb - ra, mid = (ra + rb) / 2;
          const off = line - (horiz ? nz : nx) * inset;
          const at = (t) => (horiz ? [t, off] : [off, t]);
          // 경계석 (울타리 없이 낮은 돌만): 0.5m 조각마다 돌 하나, 단계가 오를수록 반듯하고 넓어진다
          //   1 막돌을 드문드문 · 2 낮은 경계석 한 줄 · 3 다듬은 경계석 + 안쪽에 납작한 띠돌 · 4 회색 화강 경계석 두 줄 + 모퉁이·들목 끝에 큰 머릿돌
          const lay = (t, w, d, h, c, top = 0.9, dz = 0) => { const [cx, cz] = at(t); const ox = horiz ? 0 : -nx * dz, oz = horiz ? -nz * dz : 0; M.prism(rectRing(horiz ? w : d, horiz ? d : w, cx + ox - s.x, cz + oz - s.z, 0), yb - 0.02, yb + h, c, top); };
          if (theme && kit) { // 건물 테두리: 3단계 밑동 (조각마다) · 4단계 기둥 (줄 끝 + every m 마다) 과 기둥 사이
            for (let q = i; q <= j; q++) { const [cx, cz] = at(a0 + (q + 0.5) * L); theme.base(kit, { x: cx, z: cz, horiz, L, inX: -nx, inZ: -nz, ry: horiz ? 0 : Math.PI / 2 }); }
            if (step === 4 && theme.post) {
              let ts = [ra + 0.2, rb - 0.2];
              if (len < 0.7) ts = [mid];
              else if (theme.every) { const m = Math.max(1, Math.round((len - 0.4) / theme.every)); ts = Array.from({ length: m + 1 }, (_, q) => ra + 0.2 + ((len - 0.4) * q) / m); }
              const pts = ts.map(at);
              for (const [px, pz] of pts) theme.post(kit, px, pz);
              if (theme.span) for (let q = 1; q < pts.length; q++) theme.span(kit, pts[q - 1], pts[q]);
            }
            i = j + 1;
            continue;
          }
          for (let q = i; q <= j; q++) {
            const t = a0 + (q + 0.5) * L;
            if (step === 1) { // 막돌: 크기·자리가 들쭉날쭉한 낮은 돌 (오각)
              if (rand() < 0.25) continue;
              const [cx, cz] = at(t + (rand() - 0.5) * 0.15), r = 0.12 + rand() * 0.06, rot = rand() * 6;
              M.prism(Array.from({ length: 5 }, (_, e) => { const u = rot - (e * Math.PI * 2) / 5; return [cx - s.x + Math.cos(u) * r, cz - s.z + Math.sin(u) * r * 0.8]; }), yb - 0.02, yb + 0.07 + rand() * 0.04, pick([0xa79d8c, 0x958b7b, 0xb5ab9a]), 0.7);
            } else if (step === 2) lay(t, L - 0.05, 0.2, 0.1, pick(STONE), 0.88);
            else if (step === 3) { lay(t, L - 0.04, 0.24, 0.13, pick(STONE), 0.92); lay(t, L - 0.03, 0.16, 0.025, dark(pick(STONE), 0.12), 1, 0.21); }
            else { lay(t, L - 0.035, 0.24, 0.15, pick(STONE), 0.94); lay(t, L - 0.03, 0.2, 0.04, pick([0x8a857c, 0x827d74]), 1, 0.23); } // 바깥 높은 줄 + 안쪽 낮은 줄
          }
          if (step >= 3) for (const t of [ra + 0.2, rb - 0.2]) { const [cx, cz] = at(t); if (!wet(cx, cz)) M.prism(rectRing(0.4, 0.4, cx - s.x, cz - s.z, 0), yb - 0.02, yb + (step === 4 ? 0.22 : 0.17), step === 4 ? 0xb8b2a6 : dark(STONE[0], 0.1), 0.9); } // 모퉁이·들목 머릿돌
        }
        i = j + 1;
      }
    }
  }
  // 4) 이음 띠: 깔린 높은 이웃(같은 길 앞 토막 포함)의 가장자리 선 가운데 내 넓이로 들어온 곳을 따라
  for (const n of laid) {
    if (!n.hi) continue;
    const same = n.kind === id;
    if (same || n.o.area.r) continue; // 같은 종류끼리 · 광장으로 들어가는 길은 띠 없이 광장 칸이 길 칸 위로 이어진다 (광장이 한 층 위라 길 칸 끝을 덮는다)
    const y = PAVE_Y + Math.max(tier, PAVE_TIER[n.id] ?? 1) * PAVE_STEP + 0.0016;
    for (const run of outlineOf(n.o)) for (const p of run) {
      if (!paveCovers(me, p.x + p.nx * 0.15, p.z + p.nz * 0.15) || wet(p.x, p.z)) continue;
      if (laid.some((m) => m !== n && m.hi && !m.chain && paveCovers(m.o, p.x, p.z, -0.02))) continue; // 더 높은 다른 바닥 안
      const ry = -Math.atan2(p.nx, -p.nz);
      M.prism(rectRing(p.len - 0.03, 0.34, p.x + p.nx * 0.05 - s.x, p.z + p.nz * 0.05 - s.z, ry), paveSolid ? y : y + TILE, y + TILE, PAVE_STYLE[n.kind].edge);
    }
  }
  parts.push(M.geo());
}

// 꾸밈 하나 → { parts: 굳힌 모양 조각들, fx: [{ type, x, y, z, s }] 불·연기, glow: [{ x, y, z, r, c, halo }] } (앞 +z 자기 기준)
function decorParts(id, s) {
  const parts = [], fx = [], glow = [], movers = []; // movers: 따로 움직이는 조각 (그네 줄·시소 판), at 은 도는 축 자리
  if (isFloor(DECOR_BY_ID[id]?.cat)) paveParts(parts, id, s);
  switch (id) {
    case 'bench_log': // 반 가른 통나무 (잘린 면이 위로 · 둥근 면이 아래로) + 그루터기 다리 둘
      parts.push(paint(new THREE.CylinderGeometry(0.19, 0.21, 1.45, 10, 1, false, 0, Math.PI).rotateZ(-Math.PI / 2).translate(0, 0.36, 0), C.log));
      parts.push(box(1.47, 0.03, 0.4, 0, 0.365, 0, C.logEnd));
      for (const sx of [-0.5, 0.5]) parts.push(log(0.15, 0.36, sx, 0.18, 0, { color: C.logDark }));
      break;
    case 'stool_stump': // 낮은 그루터기 셋 + 가운데 납작한 돌 탁자
      for (const [x, z] of [[0, 0.55], [-0.48, -0.28], [0.48, -0.28]]) {
        parts.push(log(0.2, 0.42, x, 0.21, z, { seg: 10 }));
      }
      parts.push(rock(0, 0, 0, 0.26, C.stone, 3));
      break;
    case 'bench_back':
      plankBench(parts, C.birch, 0x8a8478);
      break;
    case 'bench_flower':
      plankBench(parts, C.peach, 0x9a5a40);
      for (const s of [-1, 1]) flowerBox(parts, s * 0.98, 0, 0, 0.44, 0.44);
      break;
    case 'flowerbox':
      flowerBox(parts, 0, 0, 0, 0.9, 0.45);
      break;
    case 'planter_round': // 돌을 둘러 쌓은 화단 + 작은 나무 + 꽃
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; parts.push(rock(Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62, 0.16, [C.stone, 0xc48a68, C.stoneDark][k % 3], k + 5)); }
      parts.push(cyl(0.6, 0.18, 0, 0.09, 0, C.soil));
      parts.push(cyl(0.06, 0.9, 0, 0.6, 0, C.log, { r2: 0.04, seg: 7 }), ball(0.36, 0, 1.15, 0, C.leaf), ball(0.25, 0.2, 1.3, 0.12, 0x7fc45a), ball(0.23, -0.18, 1.32, -0.1, 0x5fa443));
      for (const a of [0.4, 1.6, 2.8, 4.0, 5.2]) parts.push(ball(0.06, 0.12 * Math.sin(a) + Math.sin(a + 0.6) * 0.25, 1.15 + (a % 1) * 0.2, Math.cos(a + 0.6) * 0.25, 0xff7a5a)); // 열매
      for (let k = 0; k < 6; k++) { const a = k + 0.5; flower(parts, Math.sin(a) * 0.4, 0.2, Math.cos(a) * 0.4, FLOWERS[k % FLOWERS.length], 0.09, 0.06); }
      break;
    case 'signpost': { // 기둥에 서로 다른 쪽을 가리키는 팻말 셋
      parts.push(rock(0, 0, 0, 0.2, C.stone, 2), cyl(0.07, 2.0, 0, 1.0, 0, C.log), ball(0.08, 0, 2.02, 0, C.logEnd));
      [[1.75, 0.3, 0xe0b47c], [1.47, 2.4, 0xd9a86c], [1.19, -1.9, 0xe8c48a]].forEach(([y, ry, c]) => {
        const arm = (g, col) => parts.push(paint(g.rotateY(ry), col)); // 팻말은 기둥을 축으로 돌린다
        arm(new THREE.BoxGeometry(0.7, 0.18, 0.04).translate(0.43, y, 0.05), c);
        arm(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 3).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).translate(0.83, y, 0.05), c);
        arm(new THREE.BoxGeometry(0.45, 0.04, 0.05).translate(0.4, y, 0.05), 0x6b4630); // 글씨 줄
      });
      break;
    }
    case 'lamp_torch': // 통나무 기둥 (밑동 테 · 감은 끈) + 쇠테 두른 돌 그릇 + 불
      parts.push(cyl(0.12, 0.14, 0, 0.07, 0, C.logDark, { r2: 0.09 }), cyl(0.08, 1.9, 0, 0.95, 0, C.log), cyl(0.17, 0.16, 0, 1.95, 0, C.stoneDark, { r2: 0.22 }), cyl(0.23, 0.04, 0, 2.03, 0, C.iron));
      for (const y of [1.2, 1.28, 1.62, 1.7]) parts.push(cyl(0.09, 0.05, 0, y, 0, C.rope));
      for (let k = 0; k < 3; k++) parts.push(cyl(0.03, 0.3, Math.sin(k * 2.1) * 0.05, 2.08, Math.cos(k * 2.1) * 0.05, C.logDark, { rz: 0.4, ry: k * 2.1 }));
      fx.push({ type: 'fire', x: 0, y: 2.0, z: 0, s: 0.42 });
      glow.push({ x: 0, y: 2.15, z: 0, r: 0, c: 0xffc860, halo: 2.4 });
      break;
    case 'lamp_lantern': // 기둥 + 앞으로 뻗은 가로대 끝에 매단 종이 등 (뾰족 지붕 · 네 모서리 살대)
      parts.push(cyl(0.11, 0.14, 0, 0.07, 0, C.logDark, { r2: 0.08 }), cyl(0.07, 2.3, 0, 1.15, 0, C.pine), ball(0.08, 0, 2.32, 0, C.logEnd), box(0.06, 0.06, 0.62, 0, 2.18, 0.26, C.logDark), box(0.04, 0.32, 0.04, 0, 2.0, 0.05, C.logDark, { rx: 0.8 }));
      parts.push(cyl(0.01, 0.1, 0, 2.1, 0.52, C.rope), cyl(0.24, 0.12, 0, 2.0, 0.52, C.logDark, { r2: 0.02, seg: 4, ry: Math.PI / 4 }), box(0.24, 0.04, 0.24, 0, 1.58, 0.52, C.logDark));
      for (const sx of [-0.11, 0.11]) for (const sz of [-0.11, 0.11]) parts.push(box(0.025, 0.38, 0.025, sx, 1.77, 0.52 + sz, C.logDark));
      parts.push(cyl(0.01, 0.08, 0, 1.52, 0.52, C.rope), ball(0.03, 0, 1.47, 0.52, 0xe0503a)); // 밑에 늘어진 술
      glow.push({ x: 0, y: 1.77, z: 0.52, r: 0.15, c: 0xffb070, sy: 1.25, halo: 1.6 });
      break;
    case 'lamp_firefly': // 기둥 위 유리병 (나무 받침 · 끈 두른 목 · 코르크 마개 · 쇠 손잡이) + 둥실 뜬 불빛 넷
      parts.push(cyl(0.1, 0.12, 0, 0.06, 0, C.logDark, { r2: 0.07 }), cyl(0.06, 1.55, 0, 0.78, 0, C.log), cyl(0.2, 0.04, 0, 1.57, 0, C.logDark));
      parts.push(cyl(0.15, 0.03, 0, 2.08, 0, C.rope), cyl(0.12, 0.08, 0, 2.14, 0, C.pine, { r2: 0.11 }));
      parts.push(paint(new THREE.TorusGeometry(0.11, 0.012, 4, 12, Math.PI).translate(0, 2.18, 0), C.iron));
      glow.push({ x: 0, y: 1.84, z: 0, r: 0.2, c: 0xd8fff0, o: 0.35, sy: 1.3, halo: 1.3 });
      for (let k = 0; k < 4; k++) glow.push({ x: Math.sin(k * 1.7) * 0.09, y: 1.72 + k * 0.08, z: Math.cos(k * 1.7) * 0.09, r: 0.035, c: 0xf2ff7a, bob: k });
      break;
    case 'lamp_shiny': // 다듬은 돌기둥 (두 단 받침 · 금빛 띠) + 발톱 넷이 문 반짝이는 돌
      parts.push(cyl(0.3, 0.14, 0, 0.07, 0, C.stoneDark, { r2: 0.28, seg: 8 }), cyl(0.22, 0.14, 0, 0.21, 0, C.stone, { r2: 0.18, seg: 8 }));
      parts.push(cyl(0.13, 1.4, 0, 0.98, 0, C.stone, { r2: 0.1, seg: 8 }), cyl(0.135, 0.05, 0, 0.6, 0, 0xc8913a, { seg: 8 }), cyl(0.115, 0.05, 0, 1.4, 0, 0xc8913a, { seg: 8 }));
      parts.push(cyl(0.12, 0.12, 0, 1.73, 0, C.stoneDark, { r2: 0.19, seg: 8 }));
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; parts.push(cyl(0.025, 0.2, Math.sin(a) * 0.15, 1.86, Math.cos(a) * 0.15, 0xc8913a, { r2: 0.01, rx: -0.35 * Math.cos(a), rz: 0.35 * Math.sin(a) })); }
      glow.push({ x: 0, y: 1.98, z: 0, r: 0.2, c: 0xbfeaff, gem: true, pulse: true, halo: 1.8 });
      break;
    case 'well': { // 돌 둘레 + 기둥 둘 + 맞배지붕 + 도르래와 두레박
      // 돌담처럼 쌓은 몸통 + 위에 둘러 얹은 돌 열하나 + 밑동에 기댄 돌 몇
      parts.push(wear(paint(new THREE.CylinderGeometry(0.8, 0.86, 0.5, 16, 1, true).translate(0, 0.25, 0), C.stone), 'wall'), wear(paint(new THREE.CylinderGeometry(0.58, 0.58, 0.3, 14, 1, true).scale(-1, 1, 1).translate(0, 0.42, 0), C.stoneDark), 'wall'));
      for (let k = 0; k < 11; k++) { const a = ((k + 0.5) / 11) * Math.PI * 2; parts.push(hewn(0.47, 0.13 + (k % 3) * 0.012, 0.32, [C.stone, 0xa39d92, 0xbdb7ab][k % 3], k, 0.14).rotateY(a).translate(Math.sin(a) * 0.71, 0.47, Math.cos(a) * 0.71)); }
      for (const [a, r] of [[0.7, 0.15], [1.1, 0.1], [3.3, 0.13], [5.2, 0.16]]) parts.push(rock(Math.sin(a) * 0.92, 0, Math.cos(a) * 0.92, r, C.stoneDark, a));
      parts.push(cyl(0.58, 0.02, 0, 0.42, 0, 0x2a4a5a, { seg: 14 }));
      for (const s of [-1, 1]) parts.push(log(0.075, 1.95, s * 0.78, 0.97, 0, { seg: 8 }), box(0.06, 0.06, 0.95, s * 0.78, 1.84, 0, C.logDark));
      for (const s of [-1, 1]) parts.push(roofSlope(2.1, [s * 0.66, 1.8], [0, 2.26], s > 0 ? 0xa9835a : 0x9c774f, { thick: 0.07, rag: 0.03, sag: 0.02, seed: s + 2 }));
      parts.push(log(0.05, 2.14, 0, 2.3, 0, { color: C.logDark, rz: Math.PI / 2, seg: 7 }));
      parts.push(box(1.8, 0.08, 0.08, 0, 1.7, 0, C.logDark), cyl(0.012, 0.75, 0, 1.3, 0, C.rope), cyl(0.12, 0.2, 0, 0.88, 0, C.pine, { r2: 0.14 }), box(0.3, 0.03, 0.03, 0, 1.0, 0, C.iron));
      break;
    }
    case 'campfire': // 돌을 두른 모닥불 + 기댄 장작 + 둘러앉는 통나무 넷
      fireRing(parts, 0, 0, 0.45);
      for (let i = 0; i < 4; i++) { const r = i * Math.PI / 2 + 0.4; parts.push(cyl(0.06, 0.6, Math.cos(r) * 0.2, 0.24, -Math.sin(r) * 0.2, C.logDark, { rz: 0.55, ry: r })); }
      for (const [x, z, ry] of [[0, 1.3, 0], [0, -1.3, 0], [1.3, 0, Math.PI / 2], [-1.3, 0, Math.PI / 2]]) {
        parts.push(log(0.17, 0.76, x, 0.3, z, { rz: Math.PI / 2, ry, seg: 10 }));
      }
      fx.push({ type: 'fire', x: 0, y: 0.05, z: 0, s: 0.75 }, { type: 'smoke', x: 0, y: 0.9, z: 0, s: 0.35 });
      glow.push({ x: 0, y: 0.3, z: 0, r: 0, c: 0xffb050, halo: 2.4, light: { y: 0.9, r: 6, fire: true } }); // 광장 가운데를 밝히고 일렁인다 (더 넓히면 불가와 먼 곳이 똑같이 밝아 불 둘레가 안 산다)
      break;
    case 'swing': // A 자 통나무 틀 + 그네 둘
      for (const sx of [-1.05, 1.05]) for (const sz of [-1, 1]) parts.push(cyl(0.07, 2.25, sx, 1.05, sz * 0.38, C.log, { rx: sz * 0.36 }));
      parts.push(log(0.085, 2.3, 0, 2.08, 0, { color: C.logDark, rz: Math.PI / 2, seg: 8 }));
      [-0.45, 0.45].forEach((sx, i) => { // 줄 둘 + 의자: 가로대(높이 SWING.top)에 매단 채 따로 흔들린다
        const m = [];
        const L = SWING.top - SWING.seat;
        for (const dx of [-0.17, 0.17]) m.push(cyl(0.012, L, dx, -L / 2, 0, C.rope));
        m.push(box(0.42, 0.05, 0.2, 0, -L, 0, C.pine), box(0.44, 0.02, 0.22, 0, -L - 0.035, 0, C.logDark));
        movers.push({ ride: 'swing', i, at: [sx, SWING.top, 0], parts: m });
      });
      break;
    case 'seesaw': // 가운데 돌 받침 + 살짝 기운 긴 판 + 손잡이
      parts.push(rock(0, 0, 0, 0.3, C.stone, 4), box(0.2, SEESAW.pivot - 0.12, 0.36, 0, (SEESAW.pivot - 0.12) / 2 + 0.1, 0, C.logDark), cyl(0.06, 0.42, 0, SEESAW.pivot - 0.04, 0, C.logDark, { rx: Math.PI / 2 }));
      { // 판 + 손잡이: 받침(높이 SEESAW.pivot) 위에서 기운다
        const m = [box(2.5, 0.07, 0.3, 0, 0, 0, C.birch), box(2.5, 0.02, 0.06, 0, 0.04, 0, 0x8a8478)];
        for (const sd of [-1, 1]) m.push(cyl(0.025, 0.3, sd * 0.72, 0.17, 0, C.logDark), cyl(0.025, 0.24, sd * 0.72, 0.31, 0, C.logDark, { rx: Math.PI / 2 }));
        movers.push({ ride: 'seesaw', at: [0, SEESAW.pivot, 0], parts: m });
      }
      break;
    case 'scarecrow': // 기둥 + 가로대 + 옷 + 밀짚 머리 + 모자
      parts.push(cyl(0.05, 1.9, 0, 0.95, 0, C.logDark), cyl(0.04, 1.3, 0, 1.35, 0, C.logDark, { rz: Math.PI / 2 }));
      parts.push(wear(box(0.5, 0.55, 0.26, 0, 1.2, 0, 0x5a8ad1), 'plaster'), box(0.52, 0.1, 0.28, 0, 0.98, 0, 0xb05a3a));
      for (const s of [-1, 1]) parts.push(box(0.4, 0.16, 0.18, s * 0.42, 1.35, 0, 0x5a8ad1), ball(0.08, s * 0.66, 1.35, 0, C.straw));
      parts.push(ball(0.2, 0, 1.68, 0, C.straw), ball(0.025, -0.07, 1.72, 0.18, 0x3a3030), ball(0.025, 0.07, 1.72, 0.18, 0x3a3030), box(0.1, 0.02, 0.02, 0, 1.62, 0.19, 0xb05a3a));
      parts.push(cyl(0.3, 0.03, 0, 1.84, 0, 0xc49a45), cyl(0.14, 0.2, 0, 1.94, 0, 0xc49a45, { r2: 0.1 }));
      break;
    case 'arch_flower': { // 길을 가로지르는 반원 아치 (x 쪽으로 걸친다) + 꽃·잎
      for (const s of [-1, 1]) parts.push(cyl(0.07, 1.2, s * 1.95, 0.6, 0, C.birch), rock(s * 1.95, 0, 0, 0.16, C.stone, s + 3));
      parts.push(paint(new THREE.TorusGeometry(1.95, 0.07, 6, 28, Math.PI).translate(0, 1.2, 0), C.birch));
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * Math.PI, x = Math.cos(a) * 1.95, y = 1.2 + Math.sin(a) * 1.95;
        leafCluster(parts, x, y, 0, 0.22, k);
        if (k % 2 === 0) flower(parts, x, y + 0.06, 0.08, FLOWERS[k % FLOWERS.length], 0.12);
      }
      break;
    }
    case 'sundial': // 돌 받침 + 둥근 판 + 시각 눈금 + 세모 바늘
      parts.push(cyl(0.55, 0.5, 0, 0.25, 0, C.stoneDark, { r2: 0.45, seg: 12 }), wear(cyl(0.62, 0.08, 0, 0.54, 0, 0xd6d0c4, { seg: 24 }), 'stone'));
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; parts.push(box(0.03, 0.02, k % 3 ? 0.08 : 0.14, Math.sin(a) * 0.5, 0.59, Math.cos(a) * 0.5, 0x6c6763, { ry: a })); }
      parts.push(paint(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 3, 1, false, 0, Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0.58, 0), 0xc8913a));
      parts.push(ball(0.06, 0, 0.6, 0, 0xbfeaff));
      break;
    case 'flagpole': // 돌 받침 + 높은 기둥 + 반 깃발 (빨강 바탕에 노란 별)
      parts.push(rock(0, 0, 0, 0.32, C.stone, 6), rock(0.2, 0, 0.15, 0.18, C.stoneDark, 8), cyl(0.06, 4.6, 0, 2.3, 0, C.pine, { r2: 0.045 }), ball(0.09, 0, 4.64, 0, 0xe8c04a));
      parts.push(box(1.1, 0.7, 0.03, 0.58, 4.15, 0, 0xe0503a), paint(new THREE.CircleGeometry(0.18, 5).translate(0.58, 4.15, 0.02), 0xffd84a), paint(new THREE.CircleGeometry(0.18, 5).rotateY(Math.PI).translate(0.58, 4.15, -0.02), 0xffd84a));
      break;
  }
  return { parts, fx, glow, movers };
}
const shapes = new Map(); // 꾸밈 id (바닥은 '꾸밈 id:자리 id') → { geo, fx, glow } (한 번만 빚는다)
function shapeOf(id, s) {
  const key = isFloor(DECOR_BY_ID[id]?.cat) ? `${id}:${s.id ?? `${s.x},${s.z}`}:${s.join ?? ''}:${paveSolid ? 1 : 0}` : id; // 바닥 모양은 자리 넓이·이음마다 다르다
  if (!shapes.has(key)) {
    const { parts, fx, glow, movers } = decorParts(id, s);
    const merge = isFloor(DECOR_BY_ID[id]?.cat) ? (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))) : mergeSkinned; // 바닥은 바닥 결(ground-tex.js), 세워 둔 것은 시설물 결
    shapes.set(key, { geo: merge(parts), fx, glow, movers: movers.map((m) => ({ ...m, geo: merge(m.parts) })) });
  }
  return shapes.get(key);
}
const SIT_H = 0.42; // 걸터앉는 동작(ANIM.SIT)이 맞춰진 자리 높이 (밑동 높이). 그네·시소 의자(0.5m)와의 차이만큼 몸을 올린다
const BALL = new THREE.IcosahedronGeometry(1, 2);
const GEM = new THREE.OctahedronGeometry(1, 0);
// 땅의 빛 동그라미: 가운데가 진하고 가장자리로 갈수록 스르르 사라진다 (꼭짓점 색 = 밝기, 더하기 섞기라 검정은 안 보인다)
const HALO = new THREE.RingGeometry(0, 1, 32, 6).rotateX(-Math.PI / 2);
{
  const p = HALO.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) col.fill((1 - Math.min(1, Math.hypot(p.getX(i), p.getZ(i))) ** 2) ** 2.5, i * 3, i * 3 + 3);
  HALO.setAttribute('color', new THREE.BufferAttribute(col, 3));
}
// 모두 한 재질: setLampLight 가 낮엔 끄고 밤엔 진하게
const HALO_MAT = basic(0xffe7a0, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true });

// 꾸밈 하나를 자리에 세운 물체 (pop: 처음 생길 때 뿅 하고 커지기)
export function makeDecor(id, s) { // 시안 화면(client/decor.html)도 쓴다
  const sh = shapeOf(id, s);
  const g = new THREE.Group();
  const y0 = terrainH(s.x, s.z); // 불빛 자리에만 더한다: 물체는 셰이더(materials.js)가 언덕 높이를 더하니, 여기서 또 올리면 언덕에서 붕 뜬다
  g.position.set(s.x, 0, s.z);
  g.rotation.y = s.rot;
  const paved = isFloor(DECOR_BY_ID[id]?.cat), body = new THREE.Mesh(sh.geo, paved ? floorToon('pave') : skinToon);
  g.add(paved ? body : addOutline(body, 0.02)); // 바닥 돌 수천 개에 테두리를 두르면 지저분하고 무겁다
  const bobs = [], halos = [], lights = []; // lights: 둘레 캐릭터·물체를 실제로 밝히는 빛 (세상 좌표, 반지름)
  for (const l of sh.glow) {
    if (l.r) {
      const m = new THREE.Mesh(l.gem ? GEM : BALL, glowMat(l.c, l.o ?? 1));
      m.scale.set(l.r, l.r * (l.sy ?? 1), l.r);
      m.position.set(l.x, l.y, l.z);
      g.add(m);
      if (l.bob !== undefined || l.pulse || l.gem) bobs.push({ m, l });
    }
    if (l.halo) {
      const h = new THREE.Mesh(HALO, HALO_MAT);
      h.scale.setScalar(l.halo * 2.6); // 등 둘레가 넓게 밝도록
      halos.push({ h, r: l.halo * 2.6 });
      h.position.set(l.x, 0.03, l.z);
      h.renderOrder = 1;
      g.add(h);
      const [wx, wz] = spotPoint(s, l.x, l.z);
      lights.push({ x: wx, y: y0 + (l.light?.y ?? 1.3), z: wz, r: l.light?.r ?? l.halo * 2.2, fire: !!l.light?.fire }); // fire: 모닥불 (빛이 일렁이고, 늘 먼저 고른다)
    }
  }
  // 불·연기는 build.js 의 것을 그대로 (자리 기준 좌표로 옮겨서)
  const fxg = sh.fx.length ? makeFx(sh.fx.map((f) => { const [x, z] = spotPoint(s, f.x, f.z); return { ...f, x: x - s.x, z: z - s.z }; })) : null;
  if (fxg) { fxg.rotation.y = -s.rot; g.add(fxg); } // 불은 몸통과 따로 돌리지 않게 (늘 카메라를 본다)
  // 그네 줄·시소 판: 축 자리에 둔 무리를 돌려 흔든다
  const moving = sh.movers.map((m) => {
    const p = new THREE.Group();
    p.position.set(...m.at);
    p.add(addOutline(new THREE.Mesh(m.geo, skinToon), 0.02));
    g.add(p);
    return { p, ride: m.ride, i: m.i ?? 0, amp: 0, tilt: seesawTilt(0, false, false) };
  });
  // 이 꾸밈을 감싸는 둥근 자리 (세상 좌표): 둥근 지평선 너머면 안 그리려고 (tick)
  sh.geo.computeBoundingBox();
  const { min, max } = sh.geo.boundingBox, [ex, ez] = spotPoint(s, (min.x + max.x) / 2, (min.z + max.z) / 2);
  const edge = { x: ex, z: ez, r: Math.hypot(max.x - min.x, max.z - min.z) / 2 + max.y };
  return { g, fxg, bobs, halos, lights, moving, edge };
}

// 캐릭터(CURVE.center)에 가장 가까운 등 LAMP_N 개를 골라 두고, 그릴 때 카메라 기준으로 옮겨 셰이더에 넘긴다 (materials.js LAMPS)
const nearLamps = [];
let lampHooked = false;
let glowNight = 0;
const shownUp = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
function pickLamps(items, spread, group, night = 0) {
  nearLamps.length = 0;
  glowNight = night;
  let shown = true;
  for (let o = group; o; o = o.parent) shown &&= o.visible; // 마을이 숨으면(집 안·던전) 끈다
  if (lampLit > 0 && shown) {
    const { x: cx, y: cz } = CURVE.center;
    for (const it of items.values()) for (const l of it.lights) nearLamps.push({ l, d: ((l.x - cx) ** 2 + (l.z - cz) ** 2) * (l.fire ? 0.1 : 1) }); // 모닥불은 둘레 가로등에 밀려 빠지지 않게
  }
  { // 움직이는 빛(반딧불이 등): 마을이 숨어도(숲·던전) 늘 함께 고른다
    const { x: cx, y: cz } = CURVE.center;
    for (const g of liveGlows()) nearLamps.push({ g, d: ((g.p.x - cx) ** 2 + (g.p.z - cz) ** 2) * 0.5 });
  }
  nearLamps.sort((a, b) => a.d - b.d).length = Math.min(nearLamps.length, LAMP_N);
  const t = TIME.value;
  for (let i = 0; i < LAMP_N; i++) { const n = nearLamps[i]; if (n?.g) n.R = n.g.r; else if (n) n.R = n.l.r * spread * (n.l.fire ? 1 + Math.sin(t * 7.3) * 0.04 + Math.sin(t * 12.1 + 1) * 0.03 : 1); } // 모닥불 빛은 불꽃 따라 일렁인다
  if (!nearLamps.length) LAMPS[LAMP_N].x = 0; // 마을을 안 그리는 동안(집 안·던전)에도 다른 장면에 빛이 남지 않게
  if (lampHooked) return;
  let root = group;
  while (root.parent) root = root.parent;
  if (!root.isScene) return;
  lampHooked = true;
  const before = root.onBeforeRender;
  const v = new THREE.Vector3();
  root.onBeforeRender = function (r, sc, cam, ...rest) { // 카메라가 이번 화면 자리로 옮겨진 뒤에 불린다
    before.call(this, r, sc, cam, ...rest);
    for (let i = 0; i < LAMP_N; i++) {
      const n = nearLamps[i];
      if (!n) { LAMPS[i].set(0, 0, 1e5, 1); LAMP_TINT[i].w = 0; continue; } // 빈 칸: 카메라 한참 뒤에 둬서 아무것도 안 밝힌다
      const p = n.g ? n.g.p : n.l;
      v.set(p.x, p.y - curveOnly(p.x, p.z), p.z).applyMatrix4(cam.matrixWorldInverse);
      LAMPS[i].set(v.x, v.y, v.z, 1 / (n.R * n.R));
      if (n.g) LAMP_TINT[i].set(n.g.tint[0], n.g.tint[1], n.g.tint[2], n.g.k * (0.7 + 0.6 * glowNight)); // 반딧불이: 낮에도 은은히, 밤엔 더 밝게
      else LAMP_TINT[i].set(1, 0.78, 0.45, lampLit * (n.l.fire ? 0.9 : 0.55)); // 모닥불이 가장 밝게
    }
    LAMPS[LAMP_N].x = nearLamps.length ? 1 : 0;
  };
}

export function createDecorView(parent) {
  const group = new THREE.Group();
  parent.add(group);
  const items = new Map(); // 자리 id → { kind, g, fxg, bobs, moving, born }
  const riding = new Set(); // 지난 화면에 그네·시소를 타던 캐릭터
  let first = true;
  let todo = new Map(); // 아직 못 만든 꾸밈: 자리 id → { kind, join, pop }
  const drop = (id, it) => { group.remove(it.g); it.fxg?.userData.dispose(); items.delete(id); };
  // 가까운 것부터 ms 만큼만 만든다 (적어도 하나): 다 꾸민 마을을 한 번에 만들면 이 컴퓨터로도 0.55초 멈췄다
  const build = (ms) => {
    const until = performance.now() + ms, far = (id) => Math.hypot(SPOT_BY_ID[id].x - CURVE.center.x, SPOT_BY_ID[id].z - CURVE.center.y);
    const ids = [...todo.keys()].sort((a, b) => far(a) - far(b));
    for (const id of ids) {
      const { kind, join, pop } = todo.get(id), old = items.get(id);
      todo.delete(id); // 만들다 오류가 나도 장면마다 되풀이하지 않게 먼저 뺀다
      const it = { kind, join, ...makeDecor(kind, { ...SPOT_BY_ID[id], join }), born: pop ? 0 : -1 };
      if (pop) it.g.scale.setScalar(0.01);
      if (old) drop(id, old);
      group.add(it.g);
      items.set(id, it);
      if (performance.now() >= until) return;
    }
  };
  return {
    group,
    busy: () => todo.size > 0, // 아직 만드는 중 (로딩 화면이 기다린다)
    left: () => todo.size, // 아직 못 만든 수 (로딩 막대)
    // 서버가 보낸 꾸밈 상태 ({ 자리 id: [꾸밈 id, 이름] }): 바뀐 자리만 다시 세운다
    update(decor = {}) {
      decor = withFill(decor); // 동네 정비 (터 바닥이 동네에 반 넘게 깔리면 그 동네 맨땅도 깐다)
      for (const [id, it] of items) if (!decor[id] || !decorFits(id, decor[id][0])) drop(id, it);
      todo = decorTodo(decor, items, todo, first); // 만들기는 tick 이 여러 장면에 나눠 한다. 바뀔 것은 새것이 다 될 때까지 옛것을 둔다
      first = false;
    },
    // 매 화면: 새로 생긴 꾸밈은 뿅 커지고, 불빛은 둥실·반짝, 그네·시소는 탄 사람이 있으면 움직인다
    // riders: 앉는 자리 key('자리id:번호') → 그 자리에 앉은 캐릭터 (나·친구). 탄 캐릭터의 몸을 그네·시소와 함께 옮긴다 (char.ride)
    // night: 밤 정도 0~1 (weather.night) → 가로등·모닥불 빛이 진해지고 넓게 번진다
    // buildMs: 이번 장면에 새 꾸밈을 만드는 데 쓸 시간
    tick(dt, riders = new Map(), night = 0, buildMs = 4) {
      if (todo.size) build(buildMs);
      const t = TIME.value;
      setLampLight(THREE.MathUtils.clamp((night - 0.02) / 0.08, 0, 1), night); // 해질녘(night≈0.1)에 다 켜지고 새벽이 지나면 꺼진다
      pickLamps(items, 1 + 0.6 * night, group, night);
      const spread = 1 + 0.6 * night;
      for (const c of riding) if (![...riders.values()].includes(c)) c.ride = null; // 내린 사람
      riding.clear();
      if (!shownUp(group)) return; // 들판·숲·건물 안: 안 보이는 꾸밈 수백 개를 매 장면 움직이던 것
      for (const [id, it] of items) {
        // 멀리 깔린 길은 땅에 가려 안 보이는데도 그렸다: 자갈길 한 토막이 삼각형 5만 7천 개, 꾸민 마을 전체로는 100만 개 가까이
        it.g.visible = !(Math.hypot(it.edge.x - CURVE.center.x, it.edge.z - CURVE.center.y) > VIEW.reach + it.edge.r + 3);
        for (const mv of it.moving) {
          if (mv.ride === 'swing') {
            const c = riders.get(`${id}:${mv.i}`);
            mv.amp += ((c ? 1 : 0) - mv.amp) * Math.min(1, dt * (c ? 0.8 : 0.5)); // 타면 차츰 커지고, 내리면 차츰 멈춘다
            const a = swingAngle(t, mv.amp, mv.i);
            mv.p.rotation.x = -a; // 앞(+z)으로 흔들리면 의자가 앞·위로
            if (c) { const [up, fwd] = swingOffset(a); c.ride = { y: SWING.seat - SIT_H + up, z: fwd }; riding.add(c); }
          } else if (mv.ride === 'seesaw') {
            const L = riders.get(`${id}:0`), R = riders.get(`${id}:1`);
            mv.tilt += (seesawTilt(t, !!L, !!R) - mv.tilt) * Math.min(1, dt * 4);
            mv.p.rotation.z = mv.tilt;
            for (const [c, side] of [[L, -1], [R, 1]]) if (c) { c.ride = { y: SEESAW.pivot + 0.035 - SIT_H + seesawRise(mv.tilt, side), z: 0 }; riding.add(c); }
          }
        }
        if (it.born >= 0) {
          it.born += dt;
          const k = Math.min(1, it.born / 0.5);
          it.g.scale.setScalar(Math.max(0.01, 1 + Math.sin(k * Math.PI) * 0.25 * (1 - k) - (1 - k) * (1 - k)));
          if (k >= 1) { it.born = -1; it.g.scale.setScalar(1); }
        }
        for (const { h, r } of it.halos) h.scale.setScalar(r * spread);
        if (it.fxg && DECOR_BY_ID[it.kind].cat === 'lamp') it.fxg.visible = lampLit > 0.5; // 횃불도 낮엔 꺼 둔다 (모닥불은 늘)
        for (const { m, l } of it.bobs) {
          if (l.bob !== undefined) { m.visible = lampLit > 0.5; m.position.set(l.x + Math.sin(t * 1.3 + l.bob * 2) * 0.05, l.y + Math.sin(t * 2 + l.bob) * 0.05, l.z + Math.cos(t * 1.1 + l.bob) * 0.05); } // 반딧불은 밤에만
          if (l.gem) m.rotation.y = t * 0.8;
          if (l.pulse) m.scale.setScalar(l.r * (1 + Math.sin(t * 2) * 0.12 * lampLit));
        }
      }
    },
  };
}

// ── 꾸미기 작업대 창 ──
// v: 마을 상태 · hall: 마을회관 레벨 · shop: 상점 레벨
let decorTab = 'rest'; // 고른 탭 (창을 닫았다 열어도 그대로)
let yardPick = null; // 터 바닥 탭에서 고른 터 자리 id (창을 닫았다 열어도 그대로)
// 꾸밈 한 줄: 이름 · 재료 · 값 · 설명 (+ 만들기 버튼)
function decorRow(k, { bag, shop, why, btn, label = '만들기', icon }) {
  const price = decorPrice(k.id, shop);
  const cost = Object.entries(k.cost).map(([m, n]) => { const have = countMat(bag, m); return `<span class="${have < n ? 'lack' : ''}">${esc(MATS[m].name)} ${n}</span>`; }).join('');
  const head = `<div class="nm">${icon ?? k.icon} ${esc(k.name)}</div><div class="chips">${cost}${price ? `<span class="c">${fmtC(price)}</span>` : ''}</div><p class="note">${esc(k.desc).replaceAll('. ', '.<br>')}</p>`;
  if (!btn) return `<div class="shop-row owned">${head}<p class="note">${esc(why)}</p></div>`;
  return `<div class="shop-row">${head}<div class="btns"><button type="button" ${btn} ${why ? 'disabled' : ''}>${label}</button>${why && why !== LACK ? `<span class="note">${esc(why)}</span>` : ''}</div></div>`;
}
// 터 바닥 탭: ① 터 고르기 → ② 그 터 바닥 한 단계 올리기 (바닥 종류는 고르지 않는다: 흙 → 자갈 → 돌판 → 보도블록 마당)
function yardPanel({ decor, hall, shop, bag, money, built }) {
  const spots = DECOR_SPOTS.filter((sp) => sp.cat === 'yard'), last = YARD_STEPS.length;
  const room = (sp) => spotOpen(sp, hall, built) && yardStep(decor, sp.id) < last;
  if (!SPOT_BY_ID[yardPick] || SPOT_BY_ID[yardPick].cat !== 'yard') yardPick = (spots.find((sp) => room(sp) && !decor[sp.id]) ?? spots.find(room) ?? spots[0])?.id;
  const sel = SPOT_BY_ID[yardPick], nm = esc(yardName(sel)), step = yardStep(decor, sel.id), next = yardNext(decor, sel.id);
  let h = `<p class="inv-help">건물 앞마당을 한 단계씩 올려요. 3단계부터는 건물마다 모습이 달라요.</p>`;
  h += `<p class="inv-label">① 어느 건물 앞을 꾸밀까요? <small>마지막 단계 ${spots.filter((sp) => yardStep(decor, sp.id) === last).length} / ${spots.length}</small></p><div class="yard-plots">`;
  for (const sp of spots) {
    const st = yardStep(decor, sp.id), open = spotOpen(sp, hall, built);
    const tag = st ? `${st === last ? '★' : `${st}단계`} ${esc(yardStepName(YARD_STEPS[st - 1], sp))}` : open ? esc(yardWhere(sp)) : '아직 공사 전';
    h += `<button type="button" data-yard="${sp.id}" class="${sp === sel ? 'on' : ''} ${st ? 'laid' : ''} ${st === last ? 'done' : ''} ${open ? '' : 'shut'}">${esc(yardName(sp))}<small>${tag}</small></button>`;
  }
  h += '</div>';
  // 단계 사다리: 지금 단계까지 칠하고 다음 단계는 테두리
  h += `<p class="inv-label">② ${nm} 앞마당 ${step ? `<small>지금 ${step}단계</small>` : ''}</p><div class="yard-steps">${YARD_STEPS.map((id, n) => `<span class="${n < step ? 'got' : ''} ${YARD_STEPS[n] === next ? 'next' : ''}">${yardSvg(id, sel.plot)}<small>${n + 1}. ${esc(yardStepName(id, sel))}</small></span>`).join('')}</div>`;
  if (!spotOpen(sel, hall, built)) return h + `<p class="inv-help">${iga(nm)} 지어지면 깔 수 있어요.</p>`;
  if (!next) return h + `<p class="inv-help">${nm} 앞마당은 마지막 단계예요${decor[sel.id]?.[1] ? ` (${esc(decor[sel.id][1])})` : ''}.</p>`;
  const k = { ...DECOR_BY_ID[next], name: yardStepName(next, sel), cost: decorCost(next, sel) }, why = cannotDecor(next, { bag, hall, shop, money, decor, built, spot: sel.id }); // 3·4단계는 그 건물 마당 이름·재료
  return h + decorRow(k, { bag, shop, why, btn: k.lv > hall ? '' : `data-yardkind="${k.id}"`, label: step ? `${step + 1}단계로 올리기` : '깔기', icon: yardSvg(k.id, sel.plot) });
}
export function renderDecorPanel(el, { v, hall = 0, shop = 0, bag, money = 0, send }) {
  const decor = v?.decor ?? {}, built = (id) => buildLevel(v, id);
  let h = `<h3>마을 꾸미기 <small>마을회관 Lv${hall} · 가진 돈 <b class="shop-money">${fmtC(money)}</b></small></h3>`;
  h += storeUpRow(v?.store, { bag, hall, shop, money }); // 마을 창고 개설·레벨 올리기 (client/src/village-store.js)
  h += '<p class="inv-help">꾸밈을 만들면 마을의 정해진 자리에 <b>바로 생겨요</b>.<br>마을회관 레벨이 오르면 꾸밈이 늘어요.</p>';
  const tab = DECOR_TABS.find((t) => t.id === decorTab) ?? DECOR_TABS[0];
  h += `<div class="shop-tabs decor-tabs">${DECOR_TABS.map((t) => `<button type="button" data-dtab="${t.id}" class="${t === tab ? 'on' : ''}">${t.ico ? ICO[t.ico] : t.icon}<br>${t.name}</button>`).join('')}</div>`;
  if (tab.id === 'road') h += '<p class="inv-help">광장 → 큰길 → 주택 마을 길 → 새로 열린 길·광장 차례로 한 토막씩 깔려요.</p>';
  if (tab.id === 'yard') h += yardPanel({ decor, hall, shop, bag, money, built });
  else for (const cat of tab.cats) {
    const list = DECOR.filter((k) => k.cat === cat).sort((a, b) => a.lv - b.lv);
    if (!list.length) continue;
    const { used, all } = spotCount(decor, list[0].id, hall, built);
    h += `<p class="inv-label">${DECOR_CATS[cat]} <small>자리 ${used} / ${all}</small></p>`;
    for (const k of list) {
      const why = cannotDecor(k.id, { bag, hall, shop, money, decor, built });
      h += decorRow(k, { bag, shop, why, btn: k.lv > hall ? '' : `data-decor="${k.id}"` });
    }
  }
  el.innerHTML = h;
  for (const b of el.querySelectorAll('button[data-decor]')) b.onclick = () => send('decorMake', b.dataset.decor);
  for (const b of el.querySelectorAll('button[data-yardkind]')) b.onclick = () => send('decorMake', [b.dataset.yardkind, yardPick]);
  for (const b of el.querySelectorAll('button[data-yard]')) b.onclick = () => { yardPick = b.dataset.yard; renderDecorPanel(el, { v, hall, shop, bag, money, send }); };
  for (const b of el.querySelectorAll('button[data-dtab]')) b.onclick = () => { decorTab = b.dataset.dtab; renderDecorPanel(el, { v, hall, shop, bag, money, send }); };
  el.querySelector('button[data-store-up]')?.addEventListener('click', () => send('storeUp'));
}
