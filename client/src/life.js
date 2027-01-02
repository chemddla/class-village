// 생활 행동: 생활 대상(곤충·나무·바위·물가·꽃) 앞에서 G 를 누르면, 손에 무엇을 들었든 그 일에 맞는 도구를 꺼내 들고 한다
import * as THREE from 'three';
import { FOREST_SPRINGS } from '../../shared/forest.js';
import { OASES } from '../../shared/desert.js';
import { FISH_HOLES, FISH_HOLE_R } from '../../shared/mountain.js';
import { SWAMP_MAP } from '../../shared/swamp.js';
import { WORLD, TREES_DOWN, LIFE_SPOTS, RIVER_HALF_WIDTH, riverCenterZ, lakeDist, ANIM, waterNear, waterAt, BOB_AHEAD, inField, FIELD_POND, ROCKS_GONE, FLOWERS_GONE, MINE_REACH } from '../../shared/world.js';
import { toon, swayToon, addOutline, TREE_LINE } from './materials.js';
import { roundCanopy, trunkGeometry, seasonLeaves } from './village.js';
import { grained } from './trees.js';

const REACH = 1.8; // 대상까지 이만큼 안이면 가능 (m)
// 도구 → 동작, 대상 이름(안내 문구용)
export const LIFE = {
  net: { anim: ANIM.NET_SWING, what: '곤충' }, // 곤충이 가까우면 꽃·나무보다 먼저 (거리가 같으면 앞에 있는 것을 고름)
  none: { anim: ANIM.GATHER, what: '꽃' },
  axe: { anim: ANIM.CHOP, what: '나무' },
  pickaxe: { anim: ANIM.MINE, what: '바위' },
  rod: { anim: ANIM.FISH, what: '물가' },
  can: { anim: ANIM.WATER, what: '심은 꽃' },
};
// 새총은 여기에 없다: 풍선이 가까이 있어도 알려 주지 않고, 학생이 직접 찾아 새총을 들고 겨눈다 (main.js startSlingAim)

// 과일나무마다 남은 과일 수 (서버 상태를 main.js 가 채움, WORLD.fruitTrees 순서)
export const fruitLeft = [];
// 마을의 곤충 자리: 번호 → { x, y, z } (서버 상태를 main.js 가 채움)
export const bugSpots = new Map();
// 심은 꽃: 번호 → { x, z, w: 오늘 물을 줬으면 1 } (서버 상태를 main.js 가 채움). 물뿌리개(G)의 대상
export const flowerPlants = new Map();
// 하늘의 선물 풍선: 번호 → { x, y, z } (main.js 가 매 장면 채움). 쏜 돌멩이가 맞았는지 볼 때 쓴다
export const balloonSpots = new Map();
const NET_NOTICE = 2.4; // 이만큼 안에 곤충이 있으면 G가 잠자리채 휘두르기가 된다 (m)

// 나무 흔들기(X): 바로 앞에 붙어 선 가장 가까운 나무 { x, z, d, pick: 나무 번호(WORLD.trees) } 또는 null
// 모든 나무를 흔들 수 있다 (목재가 떨어지고, 과일나무면 과일도). 몇 번 남았는지는 서버가 정한다
// 두 손으로 줄기를 잡아야 해서 나무에 거의 붙어 있어야 한다 (부딪히는 원 가장자리에서 SHAKE_REACH 안)
const SHAKE_REACH = 0.75;
export function findFruit(x, z) {
  let best = null;
  let bestD = SHAKE_REACH;
  const trees = WORLD.trees;
  for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    if (Math.abs(t.x - x) > 3 || Math.abs(t.z - z) > 3) continue;
    const d = Math.hypot(t.x - x, t.z - z) - t.r;
    if (!TREES_DOWN.has(i) && d < bestD) { bestD = d; best = { x: t.x, z: t.z, d, pick: i }; } // 쓰러뜨린 나무는 흔들 수 없다
  }
  return best;
}

// 이 도구로 할 수 있는 가장 가까운 대상 위치(바라볼 곳, d: 거리) 또는 null. spots: 테스트용 생활 요소(없으면 [])
export function findTarget(tool, x, z, spots) {
  let best = null;
  let bestD = REACH;
  const near = (tx, tz, pad = 0) => {
    const d = Math.hypot(tx - x, tz - z) - pad;
    if (d < bestD) { bestD = d; best = { x: tx, z: tz, d }; }
  };
  const of = (kind) => spots.filter((s) => s.kind === kind);
  if (tool === 'net') {
    for (const b of bugSpots.values()) if (Math.hypot(b.x - x, b.z - z) < NET_NOTICE) near(b.x, b.z, 0.6); // 0.6m 더 가까운 셈 쳐서, 조금 멀어도 곤충이 먼저
  } else if (tool === 'axe') {
    WORLD.trees.forEach((t, i) => { if (!TREES_DOWN.has(i)) near(t.x, t.z, t.r); }); // 밑동만 남은 나무는 빼고
    for (const t of of('tree')) near(t.x, t.z, 0.3);
  } else if (tool === 'pickaxe') {
    WORLD.rocks.forEach((r, i) => { if (!ROCKS_GONE.has(i) && Math.hypot(r.x - x, r.z - z) - r.r < MINE_REACH - 0.2) near(r.x, r.z, r.r); }); // 깨진 바위는 빼고
  } else if (tool === 'can') {
    // 아직 물을 안 준 꽃이 먼저 (0.5m 더 가까운 셈)
    for (const [id, f] of flowerPlants) {
      const d = Math.hypot(f.x - x, f.z - z) + (f.w ? 0.5 : 0);
      if (d < bestD) { bestD = d; best = { x: f.x, z: f.z, d, id }; }
    }
  } else if (tool === 'rod') {
    const where = waterNear(x, z);
    if (where === 'creek') { const sp = FOREST_SPRINGS.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)); near(sp.x, sp.z, sp.water); } // 깊은 숲 샘
    else if (where === 'oasis') { const o = OASES.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)); near(o.x, o.z, o.water); } // 사막 오아시스
    else if (where === 'ice') { const h = FISH_HOLES.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)); near(h.x, h.z, FISH_HOLE_R); } // 설산 얼음 구멍
    else if (where === 'swamp') { const p = SWAMP_MAP.pools.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) - b.r < Math.hypot(a.x - x, a.z - z) - a.r ? b : a)); near(p.x, p.z, p.r); } // 안개 늪 웅덩이
    else if (where === 'river' && inField(x, z)) near(FIELD_POND.x, FIELD_POND.z, FIELD_POND.r); // 들판 연못
    else if (where === 'river') near(x, z, -Math.min(Math.abs(z - riverCenterZ(x)) - RIVER_HALF_WIDTH, lakeDist(x, z))); // 강과 호수 가운데 가까운 물가까지
    else if (where === 'sea') near(x, z, -0.1); // 바닷가: 예전처럼 거리 0.1m 로 셈 (방향은 아래에서 정함)
    // 찌가 실제로 물에 떨어지는 방향들의 한가운데를 보고 던진다 (해안선이 구불구불해서 섬 바깥쪽이 모래일 수 있다)
    if (best) {
      const wet = [];
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        if (waterAt(x + Math.sin(a) * BOB_AHEAD, z + Math.cos(a) * BOB_AHEAD)) wet.push(a);
      }
      if (!wet.length) return null; // 물이 찌가 닿는 곳보다 멀다
      const mean = Math.atan2(wet.reduce((s, a) => s + Math.sin(a), 0), wet.reduce((s, a) => s + Math.cos(a), 0));
      const a = wet.reduce((p, q) => (Math.abs(Math.sin((q - mean) / 2)) < Math.abs(Math.sin((p - mean) / 2)) ? q : p)); // 한가운데와 가장 가까운 물 쪽 방향
      best.x = x + Math.sin(a) * BOB_AHEAD;
      best.z = z + Math.cos(a) * BOB_AHEAD;
    }
  } else {
    WORLD.flowers.forEach((f, i) => { if (!FLOWERS_GONE.has(i)) near(f.x, f.z); }); // 꺾여서 다시 피기를 기다리는 꽃은 빼고
  }
  return best;
}

// 가장 가까운 생활 대상과 그 일에 쓸 도구: { tool, x, z } 또는 null
// has(tool): 그 도구를 가졌는지 (없으면 그 생활은 건너뛴다 · 빼면 모두)
export function findLife(x, z, spots, has = null) {
  let best = null;
  for (const tool of Object.keys(LIFE)) {
    if (has && !has(tool)) continue;
    const t = findTarget(tool, x, z, spots);
    if (t && (!best || t.d < best.d)) best = { ...t, tool };
  }
  return best;
}

// 테스트 서버 광장의 체험용 나무
export function buildLifeSpots(scene) {
  const g = new THREE.Group();
  for (const s of LIFE_SPOTS) {
    const o = new THREE.Group();
    o.position.set(s.x, 0, s.z);
    // 마을 나무와 같은 몽글몽글한 나무 (조금 작게)
    const trunk = new THREE.Mesh(trunkGeometry().scale(0.85, 0.85, 0.85), grained(toon(0xc0905c, { vertexColors: true }), 'bark'));
    const leaves = new THREE.Mesh(roundCanopy().scale(0.85, 0.85, 0.85), seasonLeaves(swayToon(0x7fc456, { vertexColors: true })));
    o.add(trunk, leaves);
    addOutline(trunk, TREE_LINE.trunk);
    addOutline(leaves, TREE_LINE.leaf, { sway: true }); // 마을 나무처럼 잎이 살랑 흔들림
    g.add(o);
  }
  scene.add(g);
  return g;
}
