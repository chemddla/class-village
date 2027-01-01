// 우측 하단 미니맵: 섬 전체를 한눈에. 카메라가 보는 쪽이 늘 위로 오게 돌아간다
import {
  FIELD_BOSS, DG_ENTRY_GATES,
  WORLD, HALF, COLORS, PLAZA, PLOTS, LAKES, lakeDist, terrainH, HOUSE_ZONES, onRoad, planRoadIn, BRIDGE, RIVER_HALF_WIDTH, BEACH, islandN, shoreN, riverCenterZ,
  FIELD, FIELD_MAP, FIELD_POND, PORTALS, FIELD_DG_GATE, fieldEdge, inField,
  FOREST_GATHER,
  MONSTERS,
} from '../../shared/world.js';
import { ARENA, CAVE, mapCovers, SLOT_MAP, DUEL_SLOT_X, duelSlot } from '../../shared/duel.js';
import { FOREST_MID, FOREST_MAP, FOREST_WALLS, forestEdge, forestPathDist, forestDepth, FOREST_PATH_HALF, inForest, FOREST_BOSSES, onForestPath } from '../../shared/forest.js';
import { DUNGEONS } from '../../shared/dungeon.js';
import { SWAMP_MID, SWAMP_MAP, SWAMP_NEST, NEST_WATER, SWAMP_POND, POND_WATER, SWAMP_TOAD, swampEdge, swampPathDist, swampDepth, swampMudAt, inSwampRing, SWAMP_PATH_HALF, SWAMP_RINGS, inSwamp } from '../../shared/swamp.js';
import { MOUNT_BOSSES, MOUNT_MID, MOUNT_MAP, MOUNT_PATHS, MOUNT_TRAILS, RESTS, LAKE, SPRING, LODGE, SHELTER, MILL, TOWERS, FALLS, BIG_BONES, ICE_GATE, CREVASSE, BRIDGE as ICE_BRIDGE, SUMMIT, SUMMIT_FLAG, CAMPFIRES, mountEdge, mountZone, lakeIn, crevasseIn, cliffBlocked, inMount } from '../../shared/mountain.js';
import { DESERT_BOSSES, DESERT_MID, DESERT_MAP, DESERT_PATHS, DESERT_TRAILS, SMALL_PYRAMIDS, SHIP, BONES, RIBS, CAMP, TENTS, TEMPLE, OASES, ARCHES, STATUE_PLAZA, PYRAMID, bedDist, STATUES, desertEdge, desertZone, inDesert } from '../../shared/desert.js';
import { onNewBridge, NEW_BRIDGES } from '../../shared/ages.js';
import { PLOT_ICON, spreadMarks, placeNames } from './map-marks.js';
import { drawQuestMark } from './quest-mark.js';
import { ICO } from './icons.js';
import { fillTextEmoji } from './emoji-icons.js';

const RANGE = HALF + 12; // 가운데에서 이만큼(m)까지 보여 줌 (섬 바닷가가 약 HALF + 11m)
const RES = 320; // 배경 그림 크기 (px)
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

// 마을 배경 한 점의 색. 점 10만 개마다 부르므로, 앞에서 정해지면 뒤의 셈(길·호수·언덕)은 하지 않는다
const nearLake = (x, z) => { for (const l of LAKES) if ((x - l.x) ** 2 + (z - l.z) ** 2 < (l.r * 1.2) ** 2) return true; return false; }; // 물결친 물가는 r 의 1.19배까지
function groundColor(x, z, built) {
  const sea = shoreN(x, z) - islandN(x, z);
  if (sea < 0) return [120, 190, 230];
  if (sea < BEACH.grass) return [240, 222, 170];
  if (Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH) return Math.abs(x - BRIDGE.x) < BRIDGE.halfWidth || onNewBridge(x, z, built, 0) ? [176, 128, 84] : [110, 180, 225];
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r) return [214, 206, 190];
  if (onRoad(x, z) || planRoadIn(x, z, built.townhall ?? 0) > 0) return [222, 200, 156];
  if (nearLake(x, z) && lakeDist(x, z) < 0) return [110, 180, 225];
  const h = terrainH(x, z); // 언덕은 높을수록 밝게
  return [Math.round(150 + h * 9), Math.round(205 + h * 6), Math.round(120 + h * 5)];
}

// 배경(바다·모래·풀·강·나무)은 한 번 그려 두고, 새 길이 열리거나 새 다리가 놓이면 다시 그린다 (built: 건물 id → 레벨)
function drawBackground(built) {
  const bg = document.createElement('canvas');
  bg.width = bg.height = RES;
  const g = bg.getContext('2d');
  const img = g.createImageData(RES, RES);
  const k = (RANGE * 2) / RES;
  for (let py = 0, i = 0; py < RES; py++) {
    for (let px = 0; px < RES; px++, i += 4) {
      const c = groundColor((px + 0.5) * k - RANGE, (py + 0.5) * k - RANGE, built);
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const s = RES / (RANGE * 2);
  const at = (x, z) => [(x + RANGE) * s, (z + RANGE) * s];
  g.fillStyle = '#5f9a52';
  for (const t of WORLD.trees) {
    g.beginPath();
    g.arc(...at(t.x, t.z), Math.max(1.2, t.r * s * 1.6), 0, Math.PI * 2);
    g.fill();
  }
  // 집 짓는 구역 (주황 칸 + 점선 테두리: 텐트 키트로 이 안 어디든 집을 친다) · 건물 터 (진하게)
  g.fillStyle = 'rgba(255, 176, 92, 0.5)';
  g.strokeStyle = 'rgba(200, 110, 40, 0.9)';
  g.lineWidth = Math.max(1, s * 0.5);
  g.setLineDash([s * 1.5, s]);
  for (const l of HOUSE_ZONES) {
    const [x, z] = at(l.x - l.w / 2, l.z - l.d / 2);
    g.fillRect(x, z, l.w * s, l.d * s);
    g.strokeRect(x, z, l.w * s, l.d * s);
  }
  g.setLineDash([]);
  g.fillStyle = 'rgba(160, 120, 80, 0.55)';
  for (const p of PLOTS) {
    const [x, z] = at(p.x - p.w / 2, p.z - p.d / 2);
    g.fillRect(x, z, p.w * s, p.d * s);
  }
  return bg;
}

// 들판 미니맵 (가운데가 FIELD): 숲·풀밭·연못·흙길·나무·바위·포탈
const FIELD_RANGE = FIELD.r + 5;
function drawFieldBackground() {
  const bg = document.createElement('canvas');
  bg.width = bg.height = RES;
  const g = bg.getContext('2d');
  const img = g.createImageData(RES, RES);
  const k = (FIELD_RANGE * 2) / RES;
  for (let py = 0; py < RES; py++) {
    for (let px = 0; px < RES; px++) {
      const x = FIELD.x + (px + 0.5) * k - FIELD_RANGE;
      const z = FIELD.z + (py + 0.5) * k - FIELD_RANGE;
      const out = Math.hypot(x - FIELD.x, z - FIELD.z) > fieldEdge(x, z);
      const pond = Math.hypot(x - FIELD_POND.x, z - FIELD_POND.z) < FIELD_POND.r;
      const path = (z > FIELD.z && z < PORTALS[1].z && Math.abs(x - FIELD.x) < 1.2) || Math.hypot(x - FIELD.x, z - FIELD.z) < 3.2;
      const c = out ? [95, 150, 85] : pond ? [120, 200, 230] : path ? [220, 195, 145] : [185, 222, 135];
      img.data.set([...c, 255], (py * RES + px) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  const s = RES / (FIELD_RANGE * 2);
  const at = (x, z) => [(x - FIELD.x + FIELD_RANGE) * s, (z - FIELD.z + FIELD_RANGE) * s];
  const dots = (list, color, k2) => {
    g.fillStyle = color;
    for (const o of list) { g.beginPath(); g.arc(...at(o.x, o.z), Math.max(1.2, o.r * s * k2), 0, Math.PI * 2); g.fill(); }
  };
  dots(FIELD_MAP.trees, '#5f9a52', 1.6);
  dots(FIELD_MAP.rocks, '#a9a294', 1.2);
  dots(FIELD_MAP.propCircles, '#b8a173', 1.2); // 통나무·덤불·건초더미·바위 언덕
  dots([{ ...PORTALS[1], r: 0.9 }], '#a98cff', 1);
  dots([{ ...FIELD_DG_GATE, r: 3.5 }], '#8a5cf0', 1); // 들판 던전 '애기곰의 숲길' 포탈 (보라 · 들판 한가운데라 눈에 띄게 크게)
  return bg;
}

// 깊은 숲 미니맵 (가운데가 FOREST_MID): 숲 바닥(깊을수록 어둡게) · 흙길 · 덤불 · 나무 · 포탈
const FOREST_RANGE = 120;
function drawForestBackground() {
  const bg = document.createElement('canvas');
  bg.width = bg.height = RES;
  const g = bg.getContext('2d');
  const img = g.createImageData(RES, RES);
  const k = (FOREST_RANGE * 2) / RES;
  const [W1, W2] = FOREST_WALLS.map((w) => w.r);
  for (let py = 0; py < RES; py++) {
    for (let px = 0; px < RES; px++) {
      const x = FOREST_MID.x + (px + 0.5) * k - FOREST_RANGE;
      const z = FOREST_MID.z + (py + 0.5) * k - FOREST_RANGE;
      const d = forestDepth(x, z);
      const c = forestEdge(x, z) < 0 ? [70, 110, 66] : forestPathDist(x, z) < FOREST_PATH_HALF + 0.4 ? [205, 180, 135]
        : d < W1 ? [115, 158, 85] : d < W2 ? [90, 130, 78] : [62, 92, 72];
      img.data.set([...c, 255], (py * RES + px) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  const s = RES / (FOREST_RANGE * 2);
  const at = (x, z) => [(x - FOREST_MID.x + FOREST_RANGE) * s, (z - FOREST_MID.z + FOREST_RANGE) * s];
  const dots = (list, color, k2) => {
    g.fillStyle = color;
    for (const o of list) { g.beginPath(); g.arc(...at(o.x, o.z), Math.max(1.2, o.r * s * k2), 0, Math.PI * 2); g.fill(); }
  };
  dots(FOREST_MAP.thickets, '#3f6e3a', 1);
  dots([...FOREST_MAP.trees, ...FOREST_GATHER.deco], '#4f8a45', 1.6);
  dots(PORTALS.filter((p) => inForest(p.x, p.z)).map((p) => ({ ...p, r: 2.5 })), '#a98cff', 1);
  return bg;
}

// 안개 늪 미니맵 (가운데가 SWAMP_MID): 땅(깊을수록 어둡게) · 진흙물 · 깊은 물(물길·웅덩이) · 흙길 · 나무 · 포탈
const SWAMP_RANGE = 115;
function drawSwampBackground() {
  const bg = document.createElement('canvas');
  bg.width = bg.height = RES;
  const g = bg.getContext('2d');
  const img = g.createImageData(RES, RES);
  const k = (SWAMP_RANGE * 2) / RES;
  const [W1, W2] = SWAMP_RINGS.map((R) => R.r);
  const deep = (x, z) => inSwampRing(x, z) || Math.hypot(x - SWAMP_NEST.x, z - SWAMP_NEST.z) < NEST_WATER || Math.hypot(x - SWAMP_POND.x, z - SWAMP_POND.z) < POND_WATER || SWAMP_MAP.pools.some((p) => Math.hypot(x - p.x, z - p.z) < p.r);
  for (let py = 0; py < RES; py++) {
    for (let px = 0; px < RES; px++) {
      const x = SWAMP_MID.x + (px + 0.5) * k - SWAMP_RANGE;
      const z = SWAMP_MID.z + (py + 0.5) * k - SWAMP_RANGE;
      const d = swampDepth(x, z);
      const c = swampEdge(x, z) < 0 ? [74, 90, 68] : deep(x, z) ? [63, 111, 122] : swampPathDist(x, z) < SWAMP_PATH_HALF + 0.4 ? [196, 172, 128]
        : swampMudAt(x, z) ? [120, 104, 76] : d < W1 ? [154, 168, 101] : d < W2 ? [122, 140, 88] : [92, 106, 86];
      img.data.set([...c, 255], (py * RES + px) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  const s = RES / (SWAMP_RANGE * 2);
  g.fillStyle = '#4f6a40';
  for (const t of SWAMP_MAP.trees) { g.beginPath(); g.arc((t.x - SWAMP_MID.x + SWAMP_RANGE) * s, (t.z - SWAMP_MID.z + SWAMP_RANGE) * s, Math.max(1.2, t.r * s * 1.6), 0, Math.PI * 2); g.fill(); }
  return bg;
}

// 사막 미니맵 (가운데가 DESERT_MID): 땅(구역마다 색 · 언덕 비탈 그늘) · 길 · 오아시스 · 바위 · 유적
// 아주 넓어서 그림도 크게 (한 점이 0.9m): 작은 지도가 가까이 볼 때 뭉개지지 않게. 처음 들어갔을 때 한 번 그린다
const DESERT_RANGE = 272;
const DESERT_RES = 600;
function drawDesertBackground() {
  const bg = document.createElement('canvas');
  bg.width = bg.height = DESERT_RES;
  const g = bg.getContext('2d');
  const img = g.createImageData(DESERT_RES, DESERT_RES);
  const k = (DESERT_RANGE * 2) / DESERT_RES;
  const LAND = [[242, 213, 150], [222, 162, 112], [230, 211, 164]];
  for (let py = 0; py < DESERT_RES; py++) {
    for (let px = 0; px < DESERT_RES; px++) {
      const x = DESERT_MID.x + (px + 0.5) * k - DESERT_RANGE;
      const z = DESERT_MID.z + (py + 0.5) * k - DESERT_RANGE;
      const i = (py * DESERT_RES + px) * 4;
      if (desertEdge(x, z) < 0) { img.data.set([190, 150, 100, 255], i); continue; }
      const lit = (terrainH(x + 1.5, z) - terrainH(x - 1.5, z)) * 26; // 동쪽 비탈은 어둡게 (높이 지도에서 읽는다: 점 36만 개라 desertHeight·desertPathDist 를 부르면 들어올 때 멈칫한다)
      const c = bedDist(x, z) < 0 ? [186, 128, 86] : LAND[desertZone(x, z)];
      img.data.set([c[0] + lit, c[1] + lit, c[2] + lit, 255], i);
    }
  }
  g.putImageData(img, 0, 0);
  const s = DESERT_RES / (DESERT_RANGE * 2);
  const dot = (o, r, color) => { g.fillStyle = color; g.beginPath(); g.arc((o.x - DESERT_MID.x + DESERT_RANGE) * s, (o.z - DESERT_MID.z + DESERT_RANGE) * s, Math.max(1, r * s), 0, Math.PI * 2); g.fill(); };
  g.strokeStyle = '#bc8e58'; g.lineCap = g.lineJoin = 'round';
  for (const { half, pts } of [...DESERT_TRAILS, ...DESERT_PATHS]) { g.lineWidth = (half * 2 + 0.8) * s; g.beginPath(); for (const [x, z] of pts) g.lineTo((x - DESERT_MID.x + DESERT_RANGE) * s, (z - DESERT_MID.z + DESERT_RANGE) * s); g.stroke(); }
  dot(STATUE_PLAZA, STATUE_PLAZA.r, '#d9cba6');
  for (const o of OASES) { dot(o, o.r, '#a5c878'); dot(o, o.water, '#4fb3b8'); }
  for (const o of DESERT_MAP.rocks) dot(o, o.r, desertZone(o.x, o.z) === 1 ? '#a8573a' : '#b8945e');
  for (const o of DESERT_MAP.cacti) dot(o, 0.9, '#6f9e57');
  for (const o of DESERT_MAP.palms) dot(o, 1.3, '#4f8a45');
  for (const o of [...DESERT_MAP.pillars, ...DESERT_MAP.walls]) dot(o, 1.3, '#9a8558');
  for (const o of STATUES) dot(o, 2.6, '#8f7a4c');
  for (const k of [-0.32, -0.16, 0, 0.16, 0.32]) dot({ x: SHIP.x + Math.cos(SHIP.rot) * SHIP.len * k, z: SHIP.z - Math.sin(SHIP.rot) * SHIP.len * k }, 2.6 - Math.abs(k) * 3, '#8a5c38');
  for (const o of RIBS) for (const k of [-1, 1]) dot({ x: o.x - Math.sin(BONES.rot) * BONES.half * o.s * k, z: o.z + Math.cos(BONES.rot) * BONES.half * o.s * k }, 1, '#fff6e0');
  for (const o of TENTS) dot(o, o.r, ['#e8836b', '#5fa8a0', '#eab64f'][o.color]);
  const box = (o, h, color) => { g.fillStyle = color; g.fillRect((o.x - h - DESERT_MID.x + DESERT_RANGE) * s, (o.z - h - DESERT_MID.z + DESERT_RANGE) * s, h * 2 * s, h * 2 * s); };
  for (const o of [PYRAMID, ...SMALL_PYRAMIDS]) { box(o, o.half, '#b39a6c'); box(o, o.half * 0.62, '#cbb383'); box(o, o.half * 0.25, o === PYRAMID ? '#f0c14b' : '#b39a6c'); }
  return bg;
}

// 설산 미니맵 (가운데가 MOUNT_MID): 눈(단마다 색 · 비탈 그늘) · 절벽 줄 · 얼음 호수 · 길 · 나무와 바위 · 쉼터
const MOUNT_RANGE = 252;
const MOUNT_RES = 560;
function drawMountBackground() {
  const bg = document.createElement('canvas');
  bg.width = bg.height = MOUNT_RES;
  const g = bg.getContext('2d');
  const img = g.createImageData(MOUNT_RES, MOUNT_RES);
  const k = (MOUNT_RANGE * 2) / MOUNT_RES;
  const LAND = [[244, 247, 251], [228, 238, 249], [214, 226, 243]];
  for (let py = 0; py < MOUNT_RES; py++) {
    for (let px = 0; px < MOUNT_RES; px++) {
      const x = MOUNT_MID.x + (px + 0.5) * k - MOUNT_RANGE;
      const z = MOUNT_MID.z + (py + 0.5) * k - MOUNT_RANGE;
      const i = (py * MOUNT_RES + px) * 4;
      if (mountEdge(x, z) < 0) { img.data.set([150, 164, 186, 255], i); continue; }
      if (cliffBlocked(x, z) || crevasseIn(x, z) > 0) { img.data.set(crevasseIn(x, z) > 0 ? [70, 110, 160, 255] : [120, 132, 156, 255], i); continue; } // 절벽 줄 · 얼음 골짜기
      if (lakeIn(x, z) > 0) { img.data.set([168, 216, 240, 255], i); continue; }
      const lit = Math.max(-26, Math.min(12, (terrainH(x, z + 1.5) - terrainH(x, z - 1.5)) * 9)); // 남쪽을 보는 비탈은 어둡게 (높이 지도에서 읽는다)
      const c = LAND[mountZone(x, z)];
      img.data.set([c[0] + lit, c[1] + lit, c[2] + lit, 255], i);
    }
  }
  g.putImageData(img, 0, 0);
  const s = MOUNT_RES / (MOUNT_RANGE * 2);
  const X = (x) => (x - MOUNT_MID.x + MOUNT_RANGE) * s, Z = (z) => (z - MOUNT_MID.z + MOUNT_RANGE) * s;
  const dot = (o, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(X(o.x), Z(o.z), Math.max(1, r * s), 0, Math.PI * 2); g.fill(); };
  g.strokeStyle = '#a9bbd4'; g.lineCap = g.lineJoin = 'round';
  for (const { half, pts } of [...MOUNT_TRAILS, ...MOUNT_PATHS]) { g.lineWidth = (half * 2 + 0.8) * s; g.beginPath(); for (const [x, z] of pts) g.lineTo(X(x), Z(z)); g.stroke(); }
  g.strokeStyle = '#8a5c38'; g.lineWidth = ICE_BRIDGE.half * 2 * s; g.lineCap = 'butt'; g.beginPath(); g.moveTo(X(ICE_BRIDGE.x), Z(CREVASSE.z - CREVASSE.half - 1)); g.lineTo(X(ICE_BRIDGE.x), Z(CREVASSE.z + CREVASSE.half + 1)); g.stroke(); // 출렁다리
  for (const o of RESTS) dot(o, o.r, '#fbf3e2');
  dot(SPRING, SPRING.water, '#6fd2c6');
  for (const o of [...MOUNT_MAP.rocks, ...MOUNT_MAP.cliffs]) dot(o, o.r * 0.8, '#8a96ac');
  for (const o of MOUNT_MAP.birches) dot(o, 0.9, '#c9b98f');
  for (const o of MOUNT_MAP.firs) dot(o, 1.3, '#3f7a5c');
  for (const o of MOUNT_MAP.spikes) dot(o, 1, '#8ccdf0');
  for (const o of CAMPFIRES) dot(o, 1.1, '#f08a3c');
  for (const [o, r, c] of [[LODGE, 3.4, '#8a5c38'], [SHELTER, 3, '#8f96a3'], [MILL, 3, '#8f96a3'], [TOWERS, 1.6, '#7b8494'], [FALLS, 4, '#9fd4ee'], [BIG_BONES, 4, '#f4ead2'], [ICE_GATE, 3.4, '#6f9fd0'], [SUMMIT_FLAG, 1.4, '#e8453f']]) dot(o, r, c);
  return bg;
}

// 활쏘기 대결장 미니맵 (가운데가 대결장 가운데, 모든 대결장이 같은 모양): 풀밭 · 팀 쪽 끝 · 엄폐물 네모 · 나가는 포탈
// 서든어택 레이더처럼 위에서 본 엄폐물 자리만 (상대 팀은 보이지 않는다: main.js 가 같은 팀만 넘긴다)
const ARENA_RANGE = Math.hypot(ARENA.hx, ARENA.hz) + 2; // 모서리까지 둥근 지도 안에
const COVER_COLOR = { step: '#e3c66a', deck: '#6e4a2a', tower: '#5e3f24', stair: '#a8784a', wall: '#7a5232', sill: '#a8784a', pillar: '#a8a39a', box: '#8a5f3b', crate: '#b07a45', crates: '#8f6236', low: '#d3bf8a', barrel: '#9a6a3e',
  fence: '#a8784a', cart: '#d9b95a', crag: '#3d3832', stalag: '#80776a', crystal: '#8fe6f2', rubble: '#857c6f', ledge: '#6a6258', slab: '#b0a695', rock: '#9a9a92', cliff: '#8c8c84', tree: '#4f8a3f', bush: '#6fae55', log: '#8a5f3b', stump: '#8a5f3b' };
function drawArenaBackground(id = 'field') {
  const bg = document.createElement('canvas');
  bg.width = bg.height = RES;
  const g = bg.getContext('2d');
  const s = RES / (ARENA_RANGE * 2);
  const at = (x, z) => [(x + ARENA_RANGE) * s, (z + ARENA_RANGE) * s];
  if (id === 'cave') { // 석굴: 바위 바탕에 ㄱ자 돌바닥 · 팀 쪽 끝 (빨강 윗줄 왼쪽 · 파랑 오른쪽 줄 아래)
    const { half: H, inner: I } = CAVE;
    g.fillStyle = '#3d3832'; // 바위 (칸 바위 crag 와 같은 빛깔: 길만 밝게 드러난다)
    g.fillRect(0, 0, RES, RES);
    g.fillStyle = '#9a8f80';
    g.fillRect(...at(-H, I), H * 2 * s, (H - I) * s);
    g.fillRect(...at(I, -H), (H - I) * s, H * 2 * s);
    g.fillStyle = 'rgba(232, 88, 74, 0.35)';
    g.fillRect(...at(-H, I), 4 * s, (H - I) * s);
    g.fillStyle = 'rgba(74, 143, 232, 0.35)';
    g.fillRect(...at(I, -H), (H - I) * s, 4 * s);
  } else {
  g.fillStyle = '#7fb865';
  g.fillRect(0, 0, RES, RES);
  g.fillStyle = '#a6d585';
  g.fillRect(...at(-ARENA.hx, -ARENA.hz), ARENA.hx * 2 * s, ARENA.hz * 2 * s);
  g.fillStyle = 'rgba(232, 88, 74, 0.35)'; // 빨강 쪽 끝 (-z)
  g.fillRect(...at(-ARENA.hx, -ARENA.hz), ARENA.hx * 2 * s, 4 * s);
  g.fillStyle = 'rgba(74, 143, 232, 0.35)';
  g.fillRect(...at(-ARENA.hx, ARENA.hz - 4), ARENA.hx * 2 * s, 4 * s);
  }
  for (const c of mapCovers(id)) {
    g.fillStyle = COVER_COLOR[c.kind] ?? '#999';
    const [x, z] = at(c.x - c.w / 2, c.z - c.d / 2);
    g.fillRect(x, z, Math.max(1, c.w * s), Math.max(1, c.d * s));
  }
  return bg;
}

// 지도 위 건물·장소 아이콘 (작은 지도는 아이콘만, 큰 지도·크게 키운 작은 지도는 이름도)
const gates = (where) => DG_ENTRY_GATES.map((g, i) => ({ x: g.x, z: g.z, icon: DUNGEONS[i].icon ?? '🕳️', name: DUNGEONS[i].name, map: DUNGEONS[i].gate.map })).filter((g) => g.map === where);
const MARKS = {
  village: [
    ...PLOTS.map((p) => ({ x: p.x, z: p.z, icon: PLOT_ICON[p.id] ?? '🏗️', name: p.name.replace(/ 터$/, '') })),
    { x: PORTALS[0].x, z: PORTALS[0].z, icon: '🌀', name: '사냥터 포탈' },
    { x: -61, z: 51, icon: '⛺', name: '집 구역' }, // 주택 마을 가운데 골목 × 4번 길 (구역 칸은 배경 그림에 주황으로)
  ],
  field: [
    { x: PORTALS[1].x, z: PORTALS[1].z, icon: '🌀', name: '마을 포탈' },
    ...gates('field'),
    { x: FIELD_BOSS.x, z: FIELD_BOSS.z, icon: '👑', name: '필드 보스' },
  ],
  forest: [
    ...PORTALS.filter((p) => p.to === 2).map((p) => ({ x: p.x, z: p.z, icon: '🌀', name: '마을 포탈' })),
    ...gates('forest'),
    ...FOREST_BOSSES.map((b) => ({ x: b.x, z: b.z, icon: '👑', name: '숲 보스' })),
  ],
  swamp: [
    ...PORTALS.filter((p) => inSwamp(p.x, p.z)).map((p) => ({ x: p.x, z: p.z, icon: '🌀', name: '마을 포탈' })),
    ...gates('swamp'),
    { x: SWAMP_NEST.x, z: SWAMP_NEST.z, icon: '👑', name: '늪 보스' },
    { x: SWAMP_TOAD.x, z: SWAMP_TOAD.z, icon: '👑', name: '왕두꺼비' },
  ],
  desert: [
    ...gates('desert'),
    ...PORTALS.filter((p) => inDesert(p.x, p.z)).map((p) => ({ x: p.x, z: p.z, icon: '🌀', name: '마을 포탈' })),
    ...OASES.map((o) => ({ x: o.x, z: o.z, icon: '🌴', name: o.name })),
    ...DESERT_BOSSES.map((b) => ({ x: b.x, z: b.z, icon: '👑', name: MONSTERS[b.kind].name })),
    { x: PYRAMID.x, z: PYRAMID.z, icon: '🔺', name: '모래 피라미드' },
    { x: STATUE_PLAZA.x, z: STATUE_PLAZA.z, icon: '🗿', name: '석상 광장' },
    { x: 846, z: 166, icon: '🏜️', name: '마른 강바닥' }, // 상류 쪽 (가운데는 줄자 모래지렁이 자리)
    { x: ARCHES[0].x, z: ARCHES[0].z, icon: '⛰️', name: '붉은 바위 골짜기' },
    { x: SHIP.x, z: SHIP.z, icon: '⚓', name: '모래에 묻힌 배' },
    { x: BONES.x, z: BONES.z, icon: '🦴', name: '큰 뼈' },
    { x: CAMP.x, z: CAMP.z, icon: '⛺', name: '천막촌' },
    { x: TEMPLE.x, z: TEMPLE.z, icon: '🏛️', name: '무너진 신전' },
  ],
  mount: [
    ...PORTALS.filter((p) => inMount(p.x, p.z)).map((p) => ({ x: p.x, z: p.z, icon: '🌀', name: '마을 포탈' })),
    ...RESTS.map((o) => ({ x: o.x, z: o.z, icon: '🔥', name: o.name })),
    ...MOUNT_BOSSES.map((b) => ({ x: b.x, z: b.z, icon: '👑', name: MONSTERS[b.kind].name })),
    ...gates('mount'),
    { x: LAKE.x, z: LAKE.z, icon: '🧊', name: '거울 얼음 호수' },
    { x: SUMMIT.x, z: SUMMIT.z, icon: '🚩', name: '꼭대기 눈밭' },
    { x: FALLS.x, z: FALLS.z + 4, icon: '❄️', name: '얼어붙은 폭포' },
    { x: BIG_BONES.x, z: BIG_BONES.z, icon: '🦴', name: '얼음에 갇힌 큰 뼈' },
    { x: ICE_BRIDGE.x, z: CREVASSE.z, icon: '🪧', name: '출렁다리' },
    { x: ICE_GATE.x, z: ICE_GATE.z, icon: '🚪', name: '얼음 문' },
  ],
  arena: [],
};
const EDGE = { village: '#78bee6', field: '#5f9655', forest: '#466e42', swamp: '#4a5a44', desert: '#be9664', mount: '#96a4ba', arena: '#7fb865' }; // 배경 그림 밖 (작은 지도가 나를 따라갈 때)
const TITLE = { village: '마을 지도', field: '들판 지도', forest: '깊은 숲 지도', swamp: '안개 늪 지도', desert: '사막 지도', mount: '설산 지도', arena: '대결장 지도' };
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const ZOOM = 48; // 작은 지도: 나를 가운데 두고 이만큼(m)까지 (마을 전체는 큰 지도로)
const MIST_CLEAR = 10, MIST_FAR = 34; // 안개 늪 지도: 내 둘레 이만큼(m)은 조금 보이고, 이만큼 멀어지면 거의 안개

// 아이콘 하나: 흰 동그라미 위 그림 (이름 drawName 은 아이콘을 다 그린 뒤에 따로: 이웃 아이콘에 가리지 않게)
const nameFont = (px) => `800 ${Math.round(px * 0.56)}px sans-serif`;
function paintMark(ctx, x, y, m, px, redraw) {
  ctx.fillStyle = 'rgba(255, 250, 240, 0.95)';
  ctx.strokeStyle = '#8a7a66';
  ctx.lineWidth = Math.max(1, px * 0.08);
  ctx.beginPath();
  ctx.arc(x, y, px * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.round(px * 0.82)}px ${EMOJI}`;
  ctx.fillStyle = '#4a3b2a';
  fillTextEmoji(ctx, m.icon, x, y + px * 0.05, redraw);
}
// 작은 지도는 매 장면 그리므로 아이콘은 한 번 그려 둔 도장을 찍는다 (장면마다 글자에서 그림을 다시 찾아 그리는 것이 지도 그리기의 대부분이었다)
const stamps = new Map(); // 그림|크기 → 그려 둔 캔버스
// 도장 하나 만드는 데 이 PC 2~4ms (태블릿은 열 배쯤): 맵이 바뀐 첫 장면에 14개를 다 만드느라 멈췄다. 한 장면에 4ms 까지만 만들고 나머지는 다음 장면에
const STAMP_MS = 4;
let stampMs = 0;
function drawMark(ctx, x, y, m, px) {
  const key = `${m.icon}|${px}`;
  let cv = stamps.get(key);
  const t0 = cv ? 0 : performance.now();
  if (!cv) {
    if (stampMs > STAMP_MS) return;
    if (stamps.size > 300) stamps.clear(); // 지도 크기를 끌어서 바꾸는 동안 쌓이지 않게
    cv = document.createElement('canvas');
    cv.width = cv.height = Math.ceil(px * 0.8) * 2;
    stamps.set(key, cv);
    paintMark(cv.getContext('2d'), cv.width / 2, cv.height / 2, m, px, () => stamps.delete(key)); // 그림이 늦게 준비되면 다음 장면에 다시 그린다
  }
  ctx.drawImage(cv, x - cv.width / 2, y - cv.height / 2); // 새 도장은 여기서 실제로 그려져 시간이 든다
  if (t0) stampMs += performance.now() - t0;
}
function drawName(ctx, x, y, m, px) {
  ctx.font = nameFont(px);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = px * 0.22;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.strokeText(m.name, x, y);
  ctx.fillStyle = '#4a3b2a';
  ctx.fillText(m.name, x, y);
}

// 배경 그림을 흐리게 (안개 늪): 작게 줄였다가 다시 키워 번지게 한다. 만들 때 한 번만 (매 장면 blur 필터를 걸지 않게)
function softened(bg) {
  const small = document.createElement('canvas');
  small.width = small.height = Math.round(bg.width / 2.5);
  const sg = small.getContext('2d');
  sg.imageSmoothingQuality = 'high';
  sg.drawImage(bg, 0, 0, small.width, small.height);
  const g = bg.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, bg.width, bg.height);
  g.drawImage(small, 0, 0, bg.width, bg.height);
  return bg;
}

export function createMinimap(canvas) {
  let built = {}, builtKey = '';
  const keyOf = (b) => [b.townhall ?? 0, ...NEW_BRIDGES.map((n) => b[n.id] >= n.lv)].join(); // 배경 그림이 달라지는 것만
  const villageBg = () => {
    const bg = drawBackground(built);
    const g = bg.getContext('2d'); // 광장 포탈 자리
    g.fillStyle = '#a98cff';
    const s = RES / (RANGE * 2);
    g.beginPath();
    g.arc((PORTALS[0].x + RANGE) * s, (PORTALS[0].z + RANGE) * s, 2.5, 0, Math.PI * 2);
    g.fill();
    return bg;
  };
  // 배경 그림은 만들 때 그리지 않는다 (점 10만 개를 칠하느라 들어올 때 0.1초): 한가할 때 미리 그리고, 그 전에 필요하면 그때 그린다
  const maps = {
    village: { key: 'village', make: villageBg, x: 0, z: 0, range: RANGE },
    field: { key: 'field', make: drawFieldBackground, x: FIELD.x, z: FIELD.z, range: FIELD_RANGE },
    forest: { key: 'forest', make: drawForestBackground, x: FOREST_MID.x, z: FOREST_MID.z, range: FOREST_RANGE },
    swamp: { key: 'swamp', make: () => softened(drawSwampBackground()), x: SWAMP_MID.x, z: SWAMP_MID.z, range: SWAMP_RANGE },
    desert: { key: 'desert', make: drawDesertBackground, x: DESERT_MID.x, z: DESERT_MID.z, range: DESERT_RANGE },
    mount: { key: 'mount', make: drawMountBackground, x: MOUNT_MID.x, z: MOUNT_MID.z, range: MOUNT_RANGE },
    arena: { key: 'arena', make: () => drawArenaBackground('field'), x: 0, z: ARENA.z, range: ARENA_RANGE }, // x 는 내가 선 대결장 자리
    arenaCave: { key: 'arena', make: () => drawArenaBackground('cave'), x: 0, z: ARENA.z, range: ARENA_RANGE },
  };
  const bgOf = (m) => (m.bg ??= m.make());
  const idle = window.requestIdleCallback ?? setTimeout;
  idle(() => { bgOf(maps.village); idle(() => bgOf(maps.field)); });
  const ctx = canvas.getContext('2d');
  const mapOf = (x, z) => (inForest(x, z) ? maps.forest : inSwamp(x, z) ? maps.swamp : inDesert(x, z) ? maps.desert : inMount(x, z) ? maps.mount : inField(x, z) ? maps.field : maps.village);

  const spreads = new Map(); // 지도판(작은·큰) → 떼어 놓은 아이콘 자리
  // 지도 한 장 그리기: (cx, cz) 를 가운데에 view(m) 까지, yaw 만큼 돌려서. 아이콘·이름은 늘 똑바로 선다
  function paint(g, W, dpr, map, cx, cz, view, yaw, me, others, party, home, slot, o, quest, movers) {
    const half = W / 2;
    const s = W / (view * 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = EDGE[map.key];
    g.fillRect(0, 0, W, W);
    g.save();
    g.translate(half, half);
    g.rotate(yaw); // 화면 위쪽 = 카메라가 보는 쪽 (큰 지도는 북쪽이 위: yaw 0)
    g.translate((map.x - cx) * s, (map.z - cz) * s);
    const misty = map.key === 'swamp'; // 안개 늪: 땅 그림이 번져 보이고(배경을 만들 때 한 번 번지게, softened), 내 둘레 말고는 물안개에 덮인다
    g.drawImage(bgOf(map), -map.range * s, -map.range * s, map.range * 2 * s, map.range * 2 * s);
    const P = (x, z) => [(x - map.x) * s, (z - map.z) * s];
    if (misty && me) {
      const [mx, mz] = P(me.x, me.z);
      const fog = g.createRadialGradient(mx, mz, MIST_CLEAR * s, mx, mz, MIST_FAR * s);
      fog.addColorStop(0, 'rgba(206, 218, 200, 0.12)');
      fog.addColorStop(1, 'rgba(196, 208, 190, 0.85)');
      g.fillStyle = fog;
      g.fillRect(mx - map.range * 3 * s, mz - map.range * 3 * s, map.range * 6 * s, map.range * 6 * s);
    }
    const marks = map.key === 'village' && home
      ? [...MARKS.village, { x: home[0], z: home[1], icon: '🏠', name: '우리 집' }] : MARKS[map.key];
    // 아이콘·이름은 똑바로 서게 화면 자리로 바꿔 그린다. 떼어 놓은 자리는 같은 배율이면 다시 쓴다 (작은 지도는 매 장면 그린다)
    const key = `${map.key}|${s}|${o.px}|${home ?? ''}`;
    if (spreads.get(g)?.key !== key) spreads.set(g, { key, at: spreadMarks(marks.map((m) => P(m.x, m.z)), o.px * 1.4) });
    const cos = Math.cos(yaw), sin = Math.sin(yaw), seen = [];
    spreads.get(g).at.forEach(([x, z], i) => {
      const u = x + (map.x - cx) * s, v = z + (map.z - cz) * s;
      if (Math.hypot(u, v) <= half - o.px * 0.3) seen.push([u * cos - v * sin, u * sin + v * cos, marks[i]]); // 지도 안만
    });
    for (const m of movers) { // 돌아다니는 것(고양이 용병): 떼어 놓지 않고 있는 자리 그대로
      if (slot >= 0) break;
      const u = (m.x - cx) * s, v = (m.z - cz) * s;
      if (Math.hypot(u, v) <= half - o.px * 0.3) seen.push([u * cos - v * sin, u * sin + v * cos, m]);
    }
    g.save();
    g.setTransform(1, 0, 0, 1, half, half);
    for (const [x, y, m] of seen) drawMark(g, x, y, m, o.px);
    if (o.labels) {
      g.font = nameFont(o.px);
      const off = placeNames(seen, seen.map(([, , m]) => g.measureText(m.name).width), o.px, half);
      seen.forEach(([x, y, m], i) => off[i] && drawName(g, x + off[i][0], y + off[i][1], m, o.px));
    }
    g.restore();
    const k = o.dot * dpr;
    g.lineWidth = 1.5 * k;
    g.strokeStyle = '#fff';
    for (const c of others) {
      if (misty && me && Math.hypot(c.x - me.x, c.z - me.z) > MIST_FAR) continue; // 안개 너머 친구는 안 보인다
      g.fillStyle = hex(COLORS[c.colorIndex % COLORS.length]);
      g.beginPath();
      g.arc(...P(c.x, c.z), 3.5 * k, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.strokeStyle = '#ffc531';
    g.lineWidth = 2.5 * k;
    for (const c of party) {
      if (slot >= 0 || mapOf(c.x, c.z) !== map) continue;
      g.fillStyle = hex(COLORS[c.colorIndex % COLORS.length]);
      g.beginPath();
      g.arc(...P(c.x, c.z), 5 * k, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.lineWidth = 1.5 * k;
    g.strokeStyle = '#fff';
    if (me) {
      // 나: 바라보는 쪽을 가리키는 화살표
      g.translate(...P(me.x, me.z));
      g.rotate(-me.targetRot);
      g.fillStyle = '#e8463c';
      g.beginPath();
      g.moveTo(0, 7 * k);
      g.lineTo(4.5 * k, -4 * k);
      g.lineTo(0, -1.5 * k);
      g.lineTo(-4.5 * k, -4 * k);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.restore();
    if (quest && slot < 0 && mapOf(quest.x, quest.z) === map) { // 내 메인 퀘스트 고양이: 머리 위와 같은 말풍선 (꼬리 끝이 그 자리, 그림은 똑바로)
      const u = (quest.x - cx) * s, v = (quest.z - cz) * s;
      g.save();
      g.translate(half + u * Math.cos(yaw) - v * Math.sin(yaw), half + u * Math.sin(yaw) + v * Math.cos(yaw));
      drawQuestMark(g, quest.mark, o.px * 1.5);
      g.restore();
    }
  }

  // ── 큰 지도 창: 작은 지도를 누르거나 M 키. 북쪽이 위, 지금 있는 곳(마을·들판·깊은 숲·대결장) 전체 ──
  const big = document.createElement('div');
  big.id = 'bigmap';
  big.className = 'hidden';
  big.innerHTML = `<div class="bigmap-card"><div class="bigmap-head"><b></b><span><button type="button" data-zoom="-1" aria-label="멀리">${ICO.minus}</button><button type="button" data-zoom="1" aria-label="가까이">${ICO.plus}</button><button type="button" data-close aria-label="닫기">${ICO.x}</button></span></div><canvas></canvas><p><i class="lg-me">▲</i> 나 · <i class="lg-pal">●</i> 친구 · ＋－ 가까이·멀리<br>M 키나 바깥을 누르면 닫혀요</p></div>`;
  document.body.append(big);
  const bigCanvas = big.querySelector('canvas');
  const bigCtx = bigCanvas.getContext('2d');
  const isOpen = () => !big.classList.contains('hidden');
  let last = null; // 마지막으로 그린 것 (창을 열자마자 그리려고)
  let zoom = 1; // 큰 지도 확대 (1 = 전체 · 2·3 = 나를 가운데 두고 가까이). 마을은 건물이 광장에 모여 있어 2 로 연다
  const ZOOMS = [1, 2, 3];
  function paintBig() {
    if (!last) return;
    const [me, others, , party, home, quest, movers] = last;
    const { map, slot } = pick(me);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = bigCanvas.clientWidth;
    if (bigCanvas.width !== Math.round(size * dpr)) bigCanvas.width = bigCanvas.height = Math.round(size * dpr);
    big.querySelector('b').textContent = TITLE[map.key];
    const px = Math.max(16, Math.min(26, size * 0.034)) * dpr;
    const view = map.range / zoom;
    const near = (c, m) => Math.max(m - (map.range - view), Math.min(m + (map.range - view), c)); // 지도 밖이 보이지 않게
    const cx = me ? near(me.x, map.x) : map.x;
    const cz = me ? near(me.z, map.z) : map.z;
    paint(bigCtx, bigCanvas.width, dpr, map, cx, cz, view, 0, me, others, party, home, slot, { px, labels: true, dot: 1.5 }, quest, movers);
  }
  function setBig(on) {
    if (on && canvas.classList.contains('hidden')) return; // 작은 지도가 숨은 곳(던전·집 안)에서는 열지 않는다
    if (on && !isOpen()) zoom = pick(last?.[0]).map.key === 'village' ? 2 : 1;
    big.classList.toggle('hidden', !on);
    if (on) paintBig();
  }
  let lost = false; // 깊은 숲 길목 밖: 지도가 안개에 가려 안 보인다 (큰 지도도 안 열림)
  canvas.addEventListener('click', () => { if (!lost) setBig(true); });
  big.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.zoom) { zoom = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + Number(b.dataset.zoom)))]; paintBig(); return; }
    if (e.target === big || b) setBig(false);
  });
  bigCanvas.addEventListener('wheel', (e) => { // 마우스 휠로도 확대·축소
    e.preventDefault();
    zoom = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + (e.deltaY < 0 ? 1 : -1)))];
    paintBig();
  }, { passive: false });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) setBig(false); });
  new MutationObserver(() => { if (canvas.classList.contains('hidden')) setBig(false); }).observe(canvas, { attributes: true, attributeFilter: ['class'] });

  function pick(me) {
    const slot = me ? duelSlot(me.x, me.z) : -1;
    const arena = SLOT_MAP[slot] === 'cave' ? maps.arenaCave : maps.arena;
    if (slot >= 0) arena.x = DUEL_SLOT_X[slot];
    return { slot, map: slot >= 0 ? arena : me ? mapOf(me.x, me.z) : maps.village };
  }

  // me: 내 캐릭터, others: 다른 학생 캐릭터 목록, yaw: 카메라 방향, home: 내 집 자리 [x, z, 문] (null 이면 없음)
  // party: 같은 파티 친구 [{ x, z, colorIndex }] (멀리 있어도 서버가 알려 준 자리. 같은 맵에 있을 때만 금테 두른 큰 점으로)
  // quest: 내 메인 퀘스트 고양이 { x, z, mark: 'take' | 'do' | 'done' } (없으면 null)
  // movers: 지금 맵에서 돌아다니는 고양이 용병 [{ x, z, icon, name }]
  function draw(me, others, yaw, party = [], home = null, quest = null, movers = []) {
    last = [me, others, yaw, party, home, quest, movers];
    stampMs = 0;
    const size = canvas.clientWidth;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
    const { map, slot } = pick(me);
    lost = map.key === 'forest' && !!me && !onForestPath(me.x, me.z);
    if (lost) { // 길을 잃었다: 짙은 숲 안개만 보이고, 흙길로 돌아오면 다시 보인다
      if (isOpen()) setBig(false);
      const W = canvas.width;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#2f4a34';
      ctx.fillRect(0, 0, W, W);
      ctx.fillStyle = '#dcebdc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${Math.round(W * 0.2)}px sans-serif`;
      fillTextEmoji(ctx, '🌫️', W / 2, W * 0.4);
      ctx.font = `bold ${Math.round(W * 0.085)}px sans-serif`;
      ctx.fillText('길을 잃었어요', W / 2, W * 0.64);
      ctx.font = `${Math.round(W * 0.065)}px sans-serif`;
      ctx.fillText('흙길로 돌아가면 보여요', W / 2, W * 0.76);
      return;
    }
    // 작은 지도: 대결장은 전체, 그 밖은 나를 가운데 두고 가까이 (아이콘이 알아보이게). 크게 키우면 이름도
    const follow = slot < 0 && me;
    const px = Math.max(13, Math.min(22, size * 0.1)) * dpr;
    paint(ctx, canvas.width, dpr, map, follow ? me.x : map.x, follow ? me.z : map.z, follow ? Math.min(map.range, ZOOM) : map.range, yaw,
      me, others, party, home, slot, { px, labels: size >= 180, dot: 1 }, quest, movers);
    if (isOpen()) paintBig();
  }
  return {
    draw, toggleBig: () => setBig(!isOpen() && !lost),
    setBuilt(b) { const k = keyOf(b); if (k === builtKey) return; built = b; builtKey = k; maps.village.bg = null; }, // 다음에 그릴 때 새로 칠한다
  };
}
