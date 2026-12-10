// 우측 하단 미니맵: 섬 전체를 한눈에. 카메라가 보는 쪽이 늘 위로 오게 돌아간다
import {
  WORLD, HALF, COLORS, PLAZA, PLOTS, lakeDist, terrainH, HOUSE_LOTS, HOUSE_LOT, onRoad, BRIDGE, RIVER_HALF_WIDTH, BEACH, islandN, shoreN, riverCenterZ,
  FIELD, FIELD_MAP, FIELD_POND, PORTALS, FIELD_DG_GATE, fieldEdge, inField,
  FOREST_GATHER,
} from '../../shared/world.js';
import { ARENA, COVERS, DUEL_SLOT_X, duelSlot } from '../../shared/duel.js';
import { FOREST_MID, FOREST_MAP, FOREST_WALLS, forestEdge, forestPathDist, forestDepth, FOREST_PATH_HALF, inForest } from '../../shared/forest.js';

const RANGE = HALF + 12; // 가운데에서 이만큼(m)까지 보여 줌 (섬 바닷가가 약 HALF + 11m)
const RES = 320; // 배경 그림 크기 (px)
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

// 배경(바다·모래·풀·강·나무)은 지도가 늘 같으니 한 번만 그린다
function drawBackground() {
  const bg = document.createElement('canvas');
  bg.width = bg.height = RES;
  const g = bg.getContext('2d');
  const img = g.createImageData(RES, RES);
  const k = (RANGE * 2) / RES;
  for (let py = 0; py < RES; py++) {
    for (let px = 0; px < RES; px++) {
      const x = (px + 0.5) * k - RANGE;
      const z = (py + 0.5) * k - RANGE;
      const sea = shoreN(x, z) - islandN(x, z);
      const river = Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH;
      const bridge = river && Math.abs(x - BRIDGE.x) < BRIDGE.halfWidth;
      const plaza = Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r;
      const road = !river && onRoad(x, z);
      const c = sea < 0 ? [120, 190, 230] : sea < BEACH.grass ? [240, 222, 170] : bridge ? [176, 128, 84] : river ? [110, 180, 225] : plaza ? [214, 206, 190] : road ? [222, 200, 156] : lakeDist(x, z) < 0 ? [110, 180, 225]
        : [150, 205, 120].map((v, n) => Math.round(v + terrainH(x, z) * [9, 6, 5][n])); // 언덕은 높을수록 밝게
      img.data.set([...c, 255], (py * RES + px) * 4);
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
  // 집 터 (옅게) · 건물 터 (진하게)
  g.fillStyle = 'rgba(232, 150, 120, 0.45)';
  for (const l of HOUSE_LOTS) {
    const [x, z] = at(l.x - HOUSE_LOT.w / 2, l.z - HOUSE_LOT.d / 2);
    g.fillRect(x, z, HOUSE_LOT.w * s, HOUSE_LOT.d * s);
  }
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
  dots(PORTALS.filter((p) => p.lock === 'forest').map((p) => ({ ...p, r: 2.5 })), '#3f7a4a', 1); // 깊은 숲 포탈 (짙은 초록)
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

// 활쏘기 대결장 미니맵 (가운데가 대결장 가운데, 모든 대결장이 같은 모양): 풀밭 · 팀 쪽 끝 · 엄폐물 네모 · 나가는 포탈
// 서든어택 레이더처럼 위에서 본 엄폐물 자리만 (상대 팀은 보이지 않는다: main.js 가 같은 팀만 넘긴다)
const ARENA_RANGE = Math.hypot(ARENA.hx, ARENA.hz) + 2; // 모서리까지 둥근 지도 안에
const COVER_COLOR = { step: '#e3c66a', deck: '#6e4a2a', tower: '#5e3f24', stair: '#a8784a', wall: '#7a5232', sill: '#a8784a', pillar: '#a8a39a', box: '#8a5f3b', crate: '#b07a45', crates: '#8f6236', low: '#d3bf8a', barrel: '#9a6a3e',
  fence: '#a8784a', cart: '#d9b95a', rock: '#9a9a92', cliff: '#8c8c84', tree: '#4f8a3f', bush: '#6fae55', log: '#8a5f3b', stump: '#8a5f3b' };
function drawArenaBackground() {
  const bg = document.createElement('canvas');
  bg.width = bg.height = RES;
  const g = bg.getContext('2d');
  const s = RES / (ARENA_RANGE * 2);
  const at = (x, z) => [(x + ARENA_RANGE) * s, (z + ARENA_RANGE) * s];
  g.fillStyle = '#7fb865';
  g.fillRect(0, 0, RES, RES);
  g.fillStyle = '#a6d585';
  g.fillRect(...at(-ARENA.hx, -ARENA.hz), ARENA.hx * 2 * s, ARENA.hz * 2 * s);
  g.fillStyle = 'rgba(232, 88, 74, 0.35)'; // 빨강 쪽 끝 (-z)
  g.fillRect(...at(-ARENA.hx, -ARENA.hz), ARENA.hx * 2 * s, 4 * s);
  g.fillStyle = 'rgba(74, 143, 232, 0.35)';
  g.fillRect(...at(-ARENA.hx, ARENA.hz - 4), ARENA.hx * 2 * s, 4 * s);
  for (const c of COVERS) {
    g.fillStyle = COVER_COLOR[c.kind] ?? '#999';
    const [x, z] = at(c.x - c.w / 2, c.z - c.d / 2);
    g.fillRect(x, z, Math.max(1, c.w * s), Math.max(1, c.d * s));
  }
  return bg;
}

export function createMinimap(canvas) {
  const villageBg = () => {
    const bg = drawBackground();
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
    village: { make: villageBg, x: 0, z: 0, range: RANGE },
    field: { make: drawFieldBackground, x: FIELD.x, z: FIELD.z, range: FIELD_RANGE },
    forest: { make: drawForestBackground, x: FOREST_MID.x, z: FOREST_MID.z, range: FOREST_RANGE },
    arena: { make: drawArenaBackground, x: 0, z: ARENA.z, range: ARENA_RANGE }, // x 는 내가 선 대결장 자리
  };
  const bgOf = (m) => (m.bg ??= m.make());
  const idle = window.requestIdleCallback ?? setTimeout;
  idle(() => { bgOf(maps.village); idle(() => bgOf(maps.field)); });
  const ctx = canvas.getContext('2d');

  // me: 내 캐릭터, others: 다른 학생 캐릭터 목록, yaw: 카메라 방향
  // party: 같은 파티 친구 [{ x, z, colorIndex }] (멀리 있어도 서버가 알려 준 자리. 같은 맵에 있을 때만 금테 두른 큰 점으로)
  function draw(me, others, yaw, party = []) {
    const size = canvas.clientWidth;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
    const half = canvas.width / 2;
    const slot = me ? duelSlot(me.x, me.z) : -1;
    if (slot >= 0) maps.arena.x = DUEL_SLOT_X[slot];
    const map = slot >= 0 ? maps.arena : me && inForest(me.x, me.z) ? maps.forest : me && inField(me.x, me.z) ? maps.field : maps.village;
    const s = canvas.width / (map.range * 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(yaw); // 화면 위쪽 = 카메라가 보는 쪽
    ctx.drawImage(bgOf(map), -half, -half, canvas.width, canvas.height);
    ctx.lineWidth = 1.5 * dpr;
    ctx.strokeStyle = '#fff';
    for (const c of others) {
      ctx.fillStyle = hex(COLORS[c.colorIndex % COLORS.length]);
      ctx.beginPath();
      ctx.arc((c.x - map.x) * s, (c.z - map.z) * s, 3.5 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const mapOf = (x, z) => (inForest(x, z) ? maps.forest : inField(x, z) ? maps.field : maps.village);
    ctx.strokeStyle = '#ffc531';
    ctx.lineWidth = 2.5 * dpr;
    for (const c of party) {
      if (slot >= 0 || mapOf(c.x, c.z) !== map) continue;
      ctx.fillStyle = hex(COLORS[c.colorIndex % COLORS.length]);
      ctx.beginPath();
      ctx.arc((c.x - map.x) * s, (c.z - map.z) * s, 5 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.lineWidth = 1.5 * dpr;
    ctx.strokeStyle = '#fff';
    if (me) {
      // 나: 바라보는 쪽을 가리키는 화살표
      ctx.translate((me.x - map.x) * s, (me.z - map.z) * s);
      ctx.rotate(-me.targetRot);
      ctx.fillStyle = '#e8463c';
      ctx.beginPath();
      ctx.moveTo(0, 7 * dpr);
      ctx.lineTo(4.5 * dpr, -4 * dpr);
      ctx.lineTo(0, -1.5 * dpr);
      ctx.lineTo(-4.5 * dpr, -4 * dpr);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  return { draw };
}
