// 지하 던전 (화면): 광장 포탈의 지하 던전 창 · 굴 그리기 (내 칸 · 지금 층만) · 돌문 · 계단 · 몬스터 · 위쪽 한 줄 · 직업 고르기 · 카드 창 · 끝 창
//   신비한 방(샘 · 제단 · 서재) · 상자 · 수수께끼 석상과 문제 창 · 작은 지도 (가 본 방과 열린 문 너머 '?' 방만)
// 규칙·굴 만들기는 shared/abyss.js, 판 진행은 server/abyss.js (설계: docs/지하_던전_설계.md). 끝없는 층 · 구역마다 보스와 방 기믹 · 파티 · 보상 · 순위표
//   5단계: 유물 카드 (보라 테두리 · 가진 유물은 위쪽 한 줄에) · 구역마다 다른 굴 꾸밈 · 주간 순위 · 지금 내려가는 친구들
// 굴은 씨앗과 층으로 모든 화면이 똑같이 만든다 (서버는 지도를 보내지 않는다). 층이 바뀌면 굴을 버리고 새로 만든다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { JOBS, JOB2, SKILLS, xpAt, xpNeed } from '../../shared/world.js';
import { RIDDLES, RIDDLE_ORDERS } from '../../shared/riddles.js';
import { dgReach, dgMudDepth } from '../../shared/dungeon.js';
import { itemName } from '../../shared/shop.js';
import { createTraps } from './dungeon-traps.js';
import {
  ABYSS, ABYSS_SLOTS, ABYSS_AT, ABYSS_NOW, ABYSS_STATS, ABYSS_BOONS, ABYSS_RELICS, abyssFloor, abyssArrive, abyssMobId, abyssMobHp, abyssNeed, abyssBossFloor,
} from '../../shared/abyss.js';
import { abyssHero, abyssState } from '../../shared/abyss-hero.js';
import { ei } from './emoji-icons.js';
import { paint, vertexColorToon, skinToon, toon, addOutline } from './materials.js';
import { mergeSkinned, wear, hewn, logGeometry } from './surface.js';
import { groundToon } from './ground-tex.js';
import { makeBox } from './dungeon.js';
import { openAbyssJobPick } from './job-pick.js';
import { ICO } from './icons.js';
import { abyssRelicSvg } from './item-icons.js';

// 구역마다 땅빛: [굴 바닥, 바닥 얼룩, 길목, 벽 바위 둘, 굴 밖 어둠]
const LOOKS = {
  soil: { floor: 0xc9a674, blot: 0xb58f5e, path: 0xbf9a66, rock: [0x8a7359, 0x7a654e], dark: 0x1d1712 },
  root: { floor: 0x8f9a6a, blot: 0x7a8658, path: 0x87916a, rock: [0x5f6a4c, 0x525c42], dark: 0x12160f },
  pool: { floor: 0x7f9a9a, blot: 0x6a8787, path: 0x789090, rock: [0x55686a, 0x48595b], dark: 0x0f1516 },
  tomb: { floor: 0xd9c08c, blot: 0xc6ab76, path: 0xcdb382, rock: [0xa08a62, 0x8d7954], dark: 0x1c1710 },
};
const DOOR = { w: 5.2, h: 2.8, d: 1.0 }; // 돌문 크기 (m)
// 능력치 카드 그림 (icons.js 의 색연필 그림)
const STAT_ICON = { atk: 'attack', hp: 'hpHeart', def: 'barrier', move: 'haste', mp: 'mpDrop', crit: 'shoot', potion: 'flask', aspd: 'reload' };
const CHEST_SAY = { heal: '상자에서 샘물이 솟았어요! 체력과 기력이 차올라요', stat: '상자에서 능력치 카드가 나왔어요!', levelup: '상자에서 지혜의 책이 나왔어요! 지하 레벨이 올랐어요' };
const BOON_SAY = { heal: '회복의 샘! 체력과 기력이 차올라요', stat: '힘의 제단! 능력치 카드를 하나 받았어요', levelup: '지혜의 서재! 지하 레벨이 올랐어요', fake: '가짜 상자였어요! 몬스터가 튀어나와요' };
// 작은 지도 방 색 (가 본 방)
const MAP_COLOR = { start: '#cbb892', fight: '#d98b6a', elite: '#c95a4a', shrine: '#7fc6d8', stairs: '#f0d271', boss: '#a0485e' };
const WHY = { clear: '끝까지 내려왔어요!', down: '쓰러졌어요', quit: '지하 던전을 그만했어요' };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MUD = 0x6b5a45; // 진흙 바닥 (물 고인 굴의 기믹 방)

const noise = (x, z) => (Math.sin(x * 0.31) * Math.cos(z * 0.27) + Math.sin((x - z) * 0.19) * 0.6) * 0.5 + 0.5;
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
// 칸 가운데에서 잰 자리가 방·길목 가장자리에서 얼마나 안쪽인지 (+ 안쪽) · 길목 안쪽 깊이
function openness(D, lx, lz) {
  let room = -99, path = -99;
  for (const zn of D.zones) room = Math.max(room, zn.r - Math.hypot(lx - zn.dx, lz - zn.dz));
  for (const L of D.links) {
    const t = Math.max(0, Math.min(L.len, (lx - L.ax) * L.ux + (lz - L.az) * L.uz));
    path = Math.max(path, L.half - Math.hypot(lx - (L.ax + L.ux * t), lz - (L.az + L.uz * t)));
  }
  return { open: Math.max(room, path), room, path };
}

// 굴 바닥: 방과 길목은 흙, 가장자리부터 어두워져 굴 밖은 어둠 (칸 가운데에서 잰 자리로 만든다)
function buildGround(D, look) {
  const W = ABYSS_AT.half * 2 + 8, H = ABYSS_AT.z1 - ABYSS_AT.z0 + 8;
  const geo = new THREE.PlaneGeometry(W, H, Math.round(W / 1.25), Math.round(H / 1.25)).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), floor = new THREE.Color(look.floor), blot = new THREE.Color(look.blot), path = new THREE.Color(look.path), dark = new THREE.Color(look.dark), mud = new THREE.Color(MUD);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), o = openness(D, x, z);
    c.copy(floor).lerp(blot, noise(x, z));
    if (o.path > o.room) c.lerp(path, 0.7);
    if (D.mud) { const m = dgMudDepth(D, x, z); if (m > 0) c.lerp(mud, Math.min(0.85, m * 0.9)); } // 진흙: 가장자리는 옅게
    c.lerp(dark, 1 - THREE.MathUtils.smoothstep(o.open, -1.4, 0.9));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geo, groundToon());
}
// 결이 있는 겉면으로 한 덩어리로 (surface.js). 갈색·잿빛은 색만 보고 나무·돌을 고르고, 헷갈리는 색만 여기 적는다
const SKIN = new Map([...[0xc98a5a, 0xb3784c].map((c) => [c, 'plaster']), ...[0xdccba6, 0xc9b78f].map((c) => [c, 'stone']), ...[0xe3ca90, 0x6e5a4a, 0xe9c04e, 0xe8c35a, 0xd9604a].map((c) => [c, null])]); // 질그릇 · 부러진 기둥 · 모래와 쇠테와 버섯
const dress = (g, c) => { paint(g, c); return g.userData.skin === undefined && SKIN.has(c) ? wear(g, SKIN.get(c)) : g; };
const solid = (parts, line) => addOutline(new THREE.Mesh(mergeSkinned(parts), skinToon), line);
// 굴 벽: 걸을 곳 가장자리 바로 밖에 바위를 두 겹으로 (안쪽은 낮고 바깥은 높게). 한 덩어리로 합쳐 그린다
function buildWalls(D, look, seed) {
  const rand = seeded(seed), parts = [];
  const X = ABYSS_AT.half + 2, Z = (ABYSS_AT.z1 - ABYSS_AT.z0) / 2 + 2, S = 1.7;
  for (let z = -Z; z <= Z; z += S) for (let x = -X; x <= X; x += S) {
    const px = x + (rand() - 0.5) * S * 0.7, pz = z + (rand() - 0.5) * S * 0.7;
    const o = openness(D, px, pz).open;
    if (o > -0.9 || o < -4.6) continue;
    const far = o < -2.6; // 바깥 겹
    const r = far ? 1.9 + rand() * 0.9 : 1.1 + rand() * 0.6;
    parts.push(wear(paint(new THREE.DodecahedronGeometry(r, 0).rotateY(rand() * 6).scale(1, (far ? 1.5 : 1.0) + rand() * 0.4, 1).translate(px, r * (far ? 0.9 : 0.45), pz), look.rock[rand() < 0.5 ? 0 : 1]), 'stone'));
  }
  if (!parts.length) return null;
  return solid(parts, 0.03);
}
// 구역마다 다른 꾸밈: 방 가장자리와 바닥에 놓는다 (부딪히지 않는 작은 것들, 한 덩어리로 합쳐 그린다)
//   흙굴: 돌멩이 · 풀포기 / 뿌리 굴: 땅 위로 솟은 뿌리 · 버섯 / 물 고인 굴: 물웅덩이 · 물풀 / 모래 무덤: 항아리 · 부러진 기둥 · 모래 더미
function buildDecor(D, key, seed) {
  const rand = seeded(seed ^ 0x2f6b1d), parts = [];
  const put = (g, x, z, c, turn = rand() * 6.28) => parts.push(dress(g.rotateY(turn).translate(x, 0, z), c));
  const edge = { // 방 가장자리에 세우는 것
    soil: (x, z) => {
      if (rand() < 0.5) { const r = 0.22 + rand() * 0.2; put(new THREE.DodecahedronGeometry(r, 0).translate(0, r * 0.6, 0), x, z, rand() < 0.5 ? 0x9a8a76 : 0x857765); }
      else for (let i = 0; i < 3; i++) put(new THREE.ConeGeometry(0.07, 0.42 + rand() * 0.25, 4).rotateZ((i - 1) * 0.35).translate((i - 1) * 0.12, 0.22, 0), x, z, 0x9dbb62);
    },
    root: (x, z, a) => {
      if (rand() < 0.55) { const r = 0.7 + rand() * 0.5; put(new THREE.TorusGeometry(r, 0.15 + rand() * 0.06, 5, 9, Math.PI).translate(0, -0.05, 0), x, z, rand() < 0.5 ? 0x6e4f34 : 0x7d5b3c, a + Math.PI / 2 + (rand() - 0.5) * 0.6); }
      else { const h = 0.25 + rand() * 0.2, t = rand() * 6.28, c = rand() < 0.5 ? 0xd9604a : 0xe8c35a; put(new THREE.CylinderGeometry(0.07, 0.09, h, 6).translate(0, h / 2, 0), x, z, 0xf2e6cf, t); put(new THREE.SphereGeometry(0.24, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h, 0), x, z, c, t); }
    },
    pool: (x, z) => { for (let i = 0; i < 3; i++) put(new THREE.ConeGeometry(0.06, 0.7 + rand() * 0.5, 4).rotateZ((i - 1) * 0.22).translate((i - 1) * 0.16, 0.38, 0), x, z, i % 2 ? 0x4f8f6a : 0x63a37c); },
    tomb: (x, z) => {
      const t = rand() * 6.28;
      if (rand() < 0.5) { put(new THREE.SphereGeometry(0.36, 8, 6).scale(1, 1.15, 1).translate(0, 0.4, 0), x, z, 0xc98a5a, t); put(new THREE.CylinderGeometry(0.2, 0.15, 0.22, 8).translate(0, 0.86, 0), x, z, 0xb3784c, t); }
      else { const h = 0.7 + rand() * 1.1; put(new THREE.CylinderGeometry(0.3, 0.34, h, 7).translate(0, h / 2, 0), x, z, 0xdccba6, t); put(new THREE.BoxGeometry(0.9, 0.16, 0.9).translate(0, 0.08, 0), x, z, 0xc9b78f, t); }
    },
  }[key];
  const inside = { // 바닥에 깔리는 것
    pool: (x, z) => put(new THREE.CircleGeometry(0.7 + rand() * 0.7, 10).rotateX(-Math.PI / 2).scale(1, 1, 0.7).translate(0, 0.025, 0), x, z, 0x5fb4c9),
    tomb: (x, z) => put(new THREE.SphereGeometry(0.7 + rand() * 0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.36, 0.8), x, z, 0xe3ca90),
    soil: (x, z) => put(new THREE.DodecahedronGeometry(0.14, 0).translate(0, 0.07, 0), x, z, 0x9a8a76),
    root: (x, z) => put(new THREE.CircleGeometry(0.5 + rand() * 0.4, 7).rotateX(-Math.PI / 2).translate(0, 0.02, 0), x, z, 0x6f8a4f), // 이끼
  }[key];
  if (!edge) return null;
  for (const zn of D.zones) {
    const n = 5 + Math.floor(rand() * 4), turn = rand() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.4, r = zn.r - 0.55;
      const x = zn.dx + Math.sin(a) * r, z = zn.dz + Math.cos(a) * r;
      if (openness(D, x, z).path > -1.1) continue; // 길목 앞은 비운다
      edge(x, z, a);
    }
    for (let i = 0; i < 3; i++) {
      const a = rand() * 6.28, r = 3 + rand() * (zn.r - 4.2);
      inside(zn.dx + Math.sin(a) * r, zn.dz + Math.cos(a) * r);
    }
  }
  return parts.length ? solid(parts, 0.025) : null;
}
// 굴 밖 어둠: 칸을 감싼 큰 상자의 안쪽 면 (하늘·먼 땅이 보이지 않게)
function buildDark(look) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(150, 80, 250), new THREE.MeshBasicMaterial({ color: look.dark, side: THREE.BackSide, fog: false }));
  m.position.y = 6; // 밑면 y -34: 땅은 둥근 지평선만큼 내려가는데 이 상자는 곧아서, 밑면이 얕으면 몇 걸음 밖 바닥을 모두 가린다
  return m;
}
// 돌문: 길목 가운데를 막는 돌판. 열리면 땅속으로 내려간다
function buildDoor(L, look) {
  const g = new THREE.Group();
  const rows = [[-1.72, 0, 1.72], [-1.3, 1.3], [-1.72, 0, 1.72]], rh = DOOR.h / rows.length; // 어긋나게 쌓은 큰 돌 세 줄
  const slab = solid([
    wear(paint(new THREE.BoxGeometry(DOOR.w - 0.3, DOOR.h - 0.2, DOOR.d - 0.3).translate(0, DOOR.h / 2 - 0.1, 0), 0x5c5448), null), // 틈 사이로 보이는 속
    ...rows.flatMap((xs, r) => xs.map((x, i) => hewn(DOOR.w / xs.length - 0.03, rh, DOOR.d, [0xa59a8c, 0x9c9184, 0xaea395][(r + i) % 3], r * 5 + i + 1, 0.05).translate(x, r * rh, 0))),
    paint(new THREE.BoxGeometry(DOOR.w * 0.72, 0.28, DOOR.d + 0.12).translate(0, DOOR.h * 0.62, 0), 0x8c8173),
    paint(new THREE.BoxGeometry(0.3, DOOR.h * 0.5, DOOR.d + 0.12).translate(0, DOOR.h * 0.3, 0), 0x8c8173),
  ], 0.035);
  g.add(slab);
  g.position.set(L.gx, 0, L.gz);
  g.rotation.y = L.rot;
  return { g, slab, y: 0 };
}
// 계단: 아래로 뚫린 어두운 구멍 · 내려가는 디딤돌 · 둘레에 서는 원 (ABYSS.stairs.r)
function buildStairs(zn) {
  const g = new THREE.Group(), parts = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; parts.push(paint(new THREE.DodecahedronGeometry(0.42, 0).rotateY(i).translate(Math.sin(a) * 2.25, 0.2, Math.cos(a) * 2.25), i % 2 ? 0x9a8f80 : 0x877c6e)); }
  for (let i = 0; i < 4; i++) parts.push(hewn(1.56, 0.22, 0.52, [0xb9ad9a, 0x9f9483, 0x7d7467, 0x554f46][i], i + 2, 0.07).translate(0, 0.01 - i * 0.02, 1.4 - i * 0.55)); // 닳은 디딤돌
  g.add(solid(parts, 0.03));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.95, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b0907, fog: false }));
  hole.position.y = 0.03;
  const ring = new THREE.Mesh(new THREE.RingGeometry(ABYSS.stairs.r - 0.14, ABYSS.stairs.r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.55, fog: false, depthWrite: false }));
  ring.position.y = 0.05;
  g.add(hole, ring);
  g.position.set(zn.dx, 0, zn.dz);
  return { g, ring };
}
// 돌 받침 위에 물건을 얹어 한 덩어리로: parts 는 늘 있는 것, glow 는 받고 나면 사라지는 것 (샘물 · 보석 · 펼친 책)
const lump = (parts) => solid(parts, 0.03);
// 신비한 방 가운데 물건: heal 회복의 샘 (돌 테두리 + 물) · stat 힘의 제단 (돌단 + 붉은 보석) · levelup 지혜의 서재 (책 받침대 + 펼친 책)
function buildBoon(zn) {
  const g = new THREE.Group(), base = [], glow = [];
  if (zn.boon === 'heal') {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; base.push(paint(new THREE.DodecahedronGeometry(0.42, 0).rotateY(i * 1.3).translate(Math.sin(a) * 1.25, 0.25, Math.cos(a) * 1.25), i % 2 ? 0xa9a294 : 0x958e81)); }
    base.push(paint(new THREE.CylinderGeometry(1.2, 1.2, 0.12, 14).translate(0, 0.06, 0), 0x6f6a60));
    glow.push(paint(new THREE.CylinderGeometry(1.05, 1.05, 0.1, 14).translate(0, 0.3, 0), 0x7fd4e8), paint(new THREE.SphereGeometry(0.22, 8, 6).translate(0, 0.75, 0), 0xc8f1f8));
  } else if (zn.boon === 'stat') {
    base.push(hewn(1.75, 0.36, 1.75, 0x8c8477, 1, 0.06), hewn(1.2, 0.36, 1.2, 0xa39a8b, 2, 0.05).translate(0, 0.35, 0), hewn(1.14, 0.36, 1.14, 0x9a9183, 3, 0.05).translate(0, 0.7, 0), hewn(1.45, 0.19, 1.45, 0x8c8477, 4, 0.05).translate(0, 1.05, 0));
    glow.push(paint(new THREE.OctahedronGeometry(0.42, 0).scale(1, 1.35, 1).translate(0, 1.95, 0), 0xe8584a));
  } else {
    base.push(logGeometry(0.27, 1.1, 0x8a623c, { seed: 2, seg: 9, taper: 0.3 }).translate(0, 0.6, 0), paint(new THREE.BoxGeometry(1.5, 0.14, 1.0).rotateX(-0.35).translate(0, 1.2, 0), 0x9c7146), paint(new THREE.BoxGeometry(1.0, 0.16, 1.0).translate(0, 0.08, 0), 0x74502f));
    glow.push(paint(new THREE.BoxGeometry(0.6, 0.1, 0.8).rotateX(-0.35).translate(-0.33, 1.32, 0), 0xf4ecd6), paint(new THREE.BoxGeometry(0.6, 0.1, 0.8).rotateX(-0.35).translate(0.33, 1.32, 0), 0xf4ecd6), paint(new THREE.BoxGeometry(0.1, 0.13, 0.84).rotateX(-0.35).translate(0, 1.33, 0), 0x6a4fb0));
  }
  const glowMesh = lump(glow);
  g.add(lump(base), glowMesh);
  g.position.set(zn.dx, 0, zn.dz);
  return { g, glow: glowMesh };
}
const planks = (w, h, d, y, z, c) => { const g = wear(new THREE.BoxGeometry(w, h, d).translate(0, y, z), 'plank'); g.userData.lie = true; return paint(g, c); }; // 눕혀 댄 널
// 상자 (정예 방을 비우면 가운데에): 몸통 + 뚜껑 (열리면 뒤로 젖혀진다)
function buildChest(zn) {
  const g = new THREE.Group();
  const body = lump([planks(1.5, 0.8, 1.0, 0.4, 0, 0x9c6a3a), dress(new THREE.BoxGeometry(1.58, 0.16, 1.08).translate(0, 0.16, 0), 0x6e5a4a), ...[-0.52, 0.52].map((x) => dress(new THREE.BoxGeometry(0.14, 0.82, 1.06).translate(x, 0.4, 0), 0x6e5a4a)), dress(new THREE.BoxGeometry(0.26, 0.3, 0.1).translate(0, 0.62, 0.52), 0xe9c04e)]);
  const lid = new THREE.Group();
  lid.add(lump([planks(1.5, 0.34, 1.0, 0.17, 0.5, 0xb27a44), ...[-0.52, 0.52].map((x) => dress(new THREE.BoxGeometry(0.14, 0.4, 1.08).translate(x, 0.2, 0.5), 0x6e5a4a)), dress(new THREE.BoxGeometry(1.56, 0.1, 1.06).translate(0, 0.05, 0.5), 0x6e5a4a)]));
  lid.position.set(0, 0.8, -0.5);
  g.add(body, lid);
  g.position.set(zn.dx, 0, zn.dz);
  return { g, lid, open: 0 };
}
// 수수께끼 석상: 돌 받침 위에 앉은 둥근 머리 돌상 (눈은 노랗게 빛난다: 수수께끼가 끝나면 꺼진다)
function buildStatue(zn) {
  const g = new THREE.Group();
  const eyes = new THREE.Mesh(mergeGeometries([new THREE.SphereGeometry(0.11, 8, 6).translate(-0.24, 1.78, 0.5), new THREE.SphereGeometry(0.11, 8, 6).translate(0.24, 1.78, 0.5)]), new THREE.MeshBasicMaterial({ color: 0xffd84a, fog: false }));
  g.add(lump([
    hewn(1.55, 0.4, 1.55, 0x8c8477, 6, 0.07),
    paint(new THREE.CylinderGeometry(0.5, 0.68, 0.95, 8).translate(0, 0.87, 0), 0xa39a8b),
    paint(new THREE.DodecahedronGeometry(0.62, 1).translate(0, 1.72, 0), 0xb1a899),
    paint(new THREE.ConeGeometry(0.2, 0.42, 5).translate(-0.42, 2.3, 0), 0x958c7e), paint(new THREE.ConeGeometry(0.2, 0.42, 5).translate(0.42, 2.3, 0), 0x958c7e),
  ]), eyes);
  g.position.set(zn.dx, 0, zn.dz);
  return { g, eyes };
}
function disposeAll(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [].concat(o.material ?? [])) if (m !== vertexColorToon && m !== skinToon) m.dispose?.();
  });
}

const STYLE = `
#abMenu, #abLeave, #abStart, #abEnd { left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 16px; width: min(340px, calc(100% - 32px)); display: flex; flex-direction: column; gap: 8px; }
#abMenu h3, #abLeave h3, #abStart h3, #abEnd h3 { margin: 0; font-size: 18px; }
#abMenu p, #abLeave p, #abStart p, #abEnd p { margin: 0 0 4px; font-size: 13px; opacity: 0.85; }
#abMenu .ab-go, #abStart .ab-go, #abLeave .ab-go, #abEnd .ab-go { background: var(--hot) var(--hatch); color: var(--line); }
#abStart { top: auto; bottom: max(150px, calc(env(safe-area-inset-bottom) + 150px)); transform: translateX(-50%); }
#abStart b { font-size: 16px; }
#abMenuBtn { right: 96px; top: max(59px, calc(env(safe-area-inset-top) + 47px)); border: 0; background: none; box-shadow: none; padding: 0; }
#abMenuBtn button { font-size: 13px; padding: 5px 12px 7px; }
#abMenuBtn svg { width: 15px; height: 15px; vertical-align: -3px; }
@media (max-width: 560px) { #abMenuBtn { right: 12px; top: max(194px, calc(env(safe-area-inset-top) + 182px)); } }
body.in-abyss #tutorial { display: none !important; }
#abHud { left: 50%; top: max(12px, env(safe-area-inset-top)); transform: translateX(-50%); z-index: 4; pointer-events: none; padding: 6px 14px; font-size: 14px; font-weight: 800; white-space: nowrap; }
#abHud b { color: #6a3fb0; font-size: 16px; }
#abHud i { font-style: normal; background: #e9defa; border-radius: 999px; padding: 1px 8px; margin: 0 4px; color: #4b2a86; }
#abHud small { display: block; font-size: 12px; opacity: 0.8; font-weight: 700; }
#abHud .ab-bar { display: inline-block; width: 64px; height: 8px; border-radius: 4px; background: #d9cdea; vertical-align: 1px; overflow: hidden; }
#abHud .ab-bar u { display: block; height: 100%; background: #8a5ad6; }
body:has(#abHud:not(.hidden)) #toast { top: 84px; }
@media (max-width: 760px) { #abHud { left: 12px; right: 12px; top: 56px; transform: none; white-space: normal; } body:has(#abHud:not(.hidden)) #toast { top: 132px; } }
#abCards { left: 50%; bottom: max(96px, calc(env(safe-area-inset-bottom) + 96px)); transform: translateX(-50%); padding: 10px 12px 12px; width: min(560px, calc(100% - 24px)); }
#abCards h3 { margin: 0 0 8px; font-size: 15px; }
#abCards h3 small { font-weight: 700; opacity: 0.7; margin-left: 6px; }
#abCards .ab-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
#abCards .ab-card { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 6px 12px; min-height: 124px; border-color: #8a5ad6; }
#abCards .ab-card svg { width: 38px; height: 38px; }
#abCards .ab-card b { font-size: 15px; }
#abCards .ab-card span { font-size: 12px; font-weight: 700; opacity: 0.8; line-height: 1.3; }
#abCards .ab-card kbd { font: inherit; font-size: 11px; opacity: 0.55; }
#abEnd .ab-big { font-size: 30px; font-weight: 900; color: #6a3fb0; margin: 2px 0; }
#abEnd ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; }
#abEnd li { font-size: 12px; font-weight: 800; background: #e9defa; color: #4b2a86; border-radius: 999px; padding: 2px 9px; }
#abCards .ab-card i { font-style: normal; font-size: 11px; font-weight: 800; background: #e9defa; color: #4b2a86; border-radius: 999px; padding: 1px 8px; }
#abCards .ab-card.long span { font-size: 11px; }
#abCards .ab-card.relic { border-color: #6a3fb0; border-width: 3px; background: #f1e8ff; }
#abCards .ab-card.relic i { background: #6a3fb0; color: #fff; }
#abHud .ab-rel svg { width: 18px; height: 18px; vertical-align: -4px; margin-left: 3px; }
#abMenu .ab-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
#abMenu .ab-tabs button { font-size: 13px; padding: 4px 6px 6px; } #abMenu .ab-tabs button.on { background: #e9defa; }
#abMenu .ab-live { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
#abMenu .ab-live li { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; font-weight: 700; padding: 2px 8px; border-radius: 8px; background: rgba(74, 163, 232, 0.14); }
#abMenu .ab-live li span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#abMenu .ab-live li b { white-space: nowrap; }
#abMenu h4 { margin: 4px 0 0; font-size: 13px; }
#abQuiz { left: 50%; bottom: max(96px, calc(env(safe-area-inset-bottom) + 96px)); transform: translateX(-50%); padding: 12px 14px 14px; width: min(520px, calc(100% - 24px)); display: flex; flex-direction: column; gap: 8px; }
#abQuiz h3 { margin: 0; font-size: 14px; } #abQuiz h3 small { font-weight: 700; opacity: 0.7; margin-left: 6px; }
#abQuiz p { margin: 0; font-size: 17px; font-weight: 800; line-height: 1.35; }
#abQuiz .ab-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
#abQuiz .ab-row button { padding: 10px 4px 12px; font-size: 15px; } #abQuiz .ab-row button.on { background: var(--hot) var(--hatch); }
#abQuiz kbd { font: inherit; font-size: 11px; opacity: 0.55; display: block; }
#abMap { position: fixed; right: max(16px, env(safe-area-inset-right)); bottom: max(16px, env(safe-area-inset-bottom)); width: 150px; height: 150px; padding: 0; border-radius: 16px; overflow: hidden; pointer-events: none; z-index: 3; }
#abMap canvas { width: 100%; height: 100%; display: block; }
#abMenu { width: min(380px, calc(100% - 32px)); max-height: calc(100% - 32px); overflow-y: auto; }
#abMenu .ab-mine { font-size: 13px; font-weight: 800; margin: 0; opacity: 1; }
#abMenu ol { margin: 0; padding: 0; list-style: none; counter-reset: r; display: flex; flex-direction: column; gap: 2px; }
#abMenu ol li { counter-increment: r; display: flex; justify-content: space-between; font-size: 13px; font-weight: 700; padding: 2px 8px; border-radius: 8px; background: rgba(106, 63, 176, 0.08); }
#abMenu ol li span::before { content: counter(r) '. '; opacity: 0.6; }
#abMenu ol li.none { justify-content: center; opacity: 0.6; } #abMenu ol li.none span::before { content: ''; }
#abStart ul { list-style: none; margin: 0 0 4px; padding: 0; display: flex; flex-direction: column; gap: 2px; font-size: 13px; font-weight: 700; }
#abStart ul li { display: flex; justify-content: space-between; padding: 2px 8px; border-radius: 8px; background: rgba(106, 63, 176, 0.08); }
#abEnd .ab-pay { font-size: 14px; font-weight: 800; opacity: 1; }
#abEnd .ab-pay small { display: block; font-weight: 700; opacity: 0.75; }
#abFade { position: fixed; inset: 0; background: #0b0907; opacity: 0; pointer-events: none; z-index: 9; transition: opacity 0.35s; }
`;

// mob(o) · boss(o): 몬스터 만들기 (main.js 가 monsterOpts 를 섞어 준다) · forget(id): 맡은 몬스터 목록에서 뺌
// onHero(h | null): 지하 캐릭터가 바뀜 (h: { job, lv, xp, picks }) · heal(비율, 기력도 가득?): 내 체력을 채움 · look(): 내 꾸밈 (직업 그림)
// sid(): 내 sessionId · isDown(): 내가 쓰러져 누워 있나 · rise(비율): 누워 있다가 일어남 · friend(sid): 그 친구의 캐릭터 ({ x, z }, 작은 지도)
export function createAbyss({ scene, send, toast, mob, boss, forget, onHero, heal, look, sid = () => null, isDown = () => false, rise = () => {}, friend = () => null }) {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: STYLE }));
  const fade = Object.assign(document.createElement('div'), { id: 'abFade' });
  document.body.appendChild(fade);

  // ── 판 상태 (서버 'ab' · 'abMe') ──
  let st = null; // { k 칸, seed, depth, n, started, open, dead: Set, lv, pts, stairAt 화면 시각, quiz 수수께끼 (0 아직 · 1 묻는 중 · 2 끝남), used: Set 받은 신비한 방 · 연 상자의 구역,
  //   down: Set 쓰러져 누운 학생 sid, team: [[sid, 이름, 직업]…] 그 판 학생 }
  let toldDown = false, toldUpAt = 0; // 내가 쓰러진 것을 서버에 알렸나 · 다른 길로 일어난 것을 알린 때
  let D = null; // 지금 굴 (st 의 씨앗·층으로 만든 것)
  let hero = { job: '', picks: [], wait: 0 };
  let relics = []; // 가진 유물 id 들 (hero.picks 에서)
  let cards = null; // 고르는 중인 카드 { no, list, until }
  let shown = false; // 지하 던전 칸에 있어 굴이 보이는 중
  let floorKey = '';
  let seen = new Set(); // 이 층에서 가 본 방 (작은 지도)
  let quiz = null; // 묻는 중인 수수께끼 { until, picked }

  // ── 굴 그림 ──
  const group = new THREE.Group();
  group.visible = false;
  group.userData.map = true; // 자리 계산은 보이는 것만 (materials.js updateShown)
  scene.add(group);
  let doors = [], stairs = null, boons = [], chests = [], statue = null;
  // 방 기믹 (dungeon-traps.js: 횃불 · 금 간 바닥 · 낙석): 세상 자리로 그리므로 굴 그림과 따로 둔다. 다른 던전과 재료를 같이 쓰므로 버릴 때 재료는 그대로 둔다
  const trapRoot = new THREE.Group();
  trapRoot.visible = false;
  trapRoot.userData.map = true;
  scene.add(trapRoot);
  let traps = null;
  function buildFloor() {
    for (const o of [...group.children]) { group.remove(o); disposeAll(o); }
    trapRoot.clear();
    traps = createTraps(trapRoot, ABYSS_SLOTS[st.k], D, ABYSS_AT.z);
    const lk = LOOKS[D.tier.key] ?? LOOKS.soil;
    const walls = buildWalls(D, lk, st.seed ^ (st.depth * 7919));
    group.add(buildDark(lk), buildGround(D, lk));
    if (walls) group.add(walls);
    const decor = buildDecor(D, D.tier.key, st.seed ^ (st.depth * 4973));
    if (decor) group.add(decor);
    doors = D.links.map((L) => buildDoor(L, lk));
    for (const d of doors) group.add(d.g);
    stairs = buildStairs(D.zones[D.stairs]);
    group.add(stairs.g);
    boons = D.zones.flatMap((zn, g) => (zn.boon ? [{ ...buildBoon(zn), zone: g }] : []));
    chests = D.zones.flatMap((zn, g) => (zn.chest ? [{ ...buildChest(zn), zone: g, fake: zn.chest.fake }] : []));
    statue = D.riddle >= 0 ? buildStatue(D.zones[D.riddle]) : null;
    for (const o of [...boons, ...chests, ...(statue ? [statue] : [])]) group.add(o.g);
    seen = new Set([0]);
    group.position.set(ABYSS_SLOTS[st.k], 0, ABYSS_AT.z);
    group.updateMatrixWorld(true);
    doorsNow(true);
  }
  const stairsOpen = () => !!st?.started && (!abyssBossFloor(st.depth) || st.dead.has(D.boss));
  function doorsNow(snap) {
    doors.forEach((d, i) => { d.to = st.open >> i & 1 ? -DOOR.h - 0.3 : 0; if (snap) { d.y = d.to; d.slab.position.y = d.y; d.g.visible = d.y > -DOOR.h; } });
    if (stairs) stairs.g.visible = stairsOpen();
    // 신비한 방: 받고 나면 빛나던 것이 사라진다 · 상자: 방을 비우면 나타나고, 열면 뚜껑이 젖혀진다 (가짜는 몬스터로 변해 사라진다) · 석상: 수수께끼가 끝나면 눈이 꺼진다
    for (const b of boons) b.glow.visible = !st.used.has(b.zone);
    for (const c of chests) {
      const cleared = D.zoneMobs[c.zone].every((i) => D.mobs[i].fake || st.dead.has(i)), used = st.used.has(c.zone);
      c.g.visible = st.started && cleared && !(used && c.fake);
      c.to = used ? 1 : 0;
      if (snap) { c.open = c.to; c.lid.rotation.x = -c.open * 1.9; }
    }
    if (statue) statue.eyes.visible = st.quiz < 2;
  }

  // ── 몬스터 ── 서버가 알려 준 판 상태대로 만들고 치운다 (층이 바뀌면 지난 층 것은 뺀다)
  const monsters = [];
  let queue = [], spawned = 0;
  function remove(m) {
    if (!m.gone) { m.applyHit?.(m.root.position.x, m.root.position.z, 1e9); m.update?.(0.001, null); }
    const i = monsters.indexOf(m);
    if (i >= 0) monsters.splice(i, 1);
    if (m.id) forget(m.id);
    m.root.removeFromParent();
    m.dispose?.();
  }
  function fall(m) { // 친구가 잡음 · 서버가 쓰러졌다고 알림: 쓰러지는 모습을 보여 준 뒤 치운다
    if (m.gone || m.dying) return;
    if (m.die) { m.die(); return; }
    m.applyHit(m.root.position.x, m.root.position.z, 1e9);
    if (!m.dying) remove(m);
  }
  function syncMobs() {
    const key = st ? `${st.k}:${st.seed}:${st.depth}` : '';
    for (const m of [...monsters]) {
      if (!shown || m.abKey !== key) remove(m);
      else if (m.abI >= 0 && st.dead.has(m.abI)) fall(m);
    }
    queue = [];
    if (!shown || !st?.started) return;
    const have = new Set(monsters.map((m) => m.abI));
    D.mobs.forEach((m, i) => { if (!st.dead.has(i) && !have.has(i) && !(m.zone === D.riddle && st.quiz < 2)) queue.push(i); }); // 석상 방 몬스터는 수수께끼가 끝나야 나온다
  }
  function make(i) {
    const m = D.mobs[i], k = st.k, key = `${st.k}:${st.seed}:${st.depth}`;
    if (!m || st.dead.has(i) || monsters.some((o) => o.abI === i) || (m.zone === D.riddle && st.quiz < 2)) return;
    const x = ABYSS_SLOTS[k] + m.dx, z = ABYSS_AT.z + m.dz, id = abyssMobId(k, st.depth, i), lv = D.mobLv + m.up;
    let made;
    if (m.boss) {
      const zn = D.zones[m.zone];
      made = boss({
        id, kind: m.kind, lv, x, z, r: zn.r - 1, arena: zn.r - 1, heading: 0, hpMul: abyssMobHp(D, i),
        // 쏟아 내는 졸개: 이 화면에서만 (서버에 알리지 않는다). 이름을 주어 바깥 경험치·부산물이 나오지 않게 한다 (server/abyss.js 가 모르는 이름은 버린다)
        summon(kind, sx, sz, slv) {
          const s = mob({ id: `a${k * 100 + 90 + (spawned++ % 10)}`, x: sx, z: sz, r: 0.6, kind, lv: slv, temper: 'aggro', phase: Math.random() * 30, stay: true });
          Object.assign(s, { abI: -1, abKey: key });
          monsters.push(s);
          return s;
        },
        unsummon(s) { if (monsters.includes(s)) remove(s); },
      });
    } else {
      made = mob({ id, x, z, r: m.r, kind: m.kind, lv, temper: 'aggro', phase: i * 7.3 + st.depth, stay: true, hpMul: abyssMobHp(D, i), grow: m.elite ? 1.3 : 1 });
    }
    Object.assign(made, { abI: i, abKey: key });
    monsters.push(made);
  }

  // ── 창 ──
  // 광장 포탈의 지하 던전 창 (러시 창의 '지하 던전' 단추가 연다)
  const menu = makeBox('abMenu', `<h3>지하 던전</h3>
    <p>지하 Lv ${ABYSS.lv}에서 직업을 새로 골라,<br>카드로 키우며 한 층씩 내려가요.</p>
    <p><small>내 레벨·장비·스킬은 두고 들어가요 (나오면 그대로)<br>방의 몬스터를 다 잡으면 돌문이 열려요 · 계단을 찾아 내려가요<br>${ABYSS.tier}층마다 보스 · 모두 쓰러지면 끝 · 그만둬도 내려간 만큼 받아요<br>파티 친구는 출발 전에 같은 문으로 들어오면 함께 가요 (${ABYSS.max}명까지)</small></p>
    <p class="ab-mine"></p>
    <div class="ab-tabs"><button type="button" data-act="all">전체 순위</button><button type="button" data-act="week">이번 주 순위</button></div>
    <ol></ol>
    <h4>지금 내려가는 친구들</h4>
    <ul class="ab-live"></ul>
    <button type="button" class="ab-go" data-act="go">지하로 내려가기</button>
    <button type="button" data-act="close">닫기</button>`, {
    go: () => { menu.classList.add('hidden'); send('abGo'); },
    close: () => menu.classList.add('hidden'),
    all: () => { rankTab = 'all'; renderRank(); },
    week: () => { rankTab = 'week'; renderRank(); },
  });
  // 순위표: 전체 · 이번 주 (월요일마다 새로) · 지금 내려가는 판. 창이 열려 있는 동안 4초마다 다시 묻는다
  let rankTab = 'all', rank = null;
  function renderRank() {
    menu.querySelector('[data-act="all"]').classList.toggle('on', rankTab === 'all');
    menu.querySelector('[data-act="week"]').classList.toggle('on', rankTab === 'week');
    if (!rank) return;
    const [rows, best, paid, week = [], myWeek = 0, live = []] = rank;
    menu.querySelector('.ab-mine').textContent = `내 최고 기록 ${best ? `지하 ${best}층` : '없음'}${myWeek ? ` (이번 주 ${myWeek}층)` : ''} · 오늘 ${paid ? `${paid}층까지 보상받음` : '아직 보상 안 받음'}`;
    const list = rankTab === 'week' ? week : rows;
    menu.querySelector('ol').innerHTML = list.length ? list.map(([name, f]) => `<li><span>${esc(name)}</span><b>지하 ${f}층</b></li>`).join('') : `<li class="none"><span>${rankTab === 'week' ? '이번 주에는 아직 기록이 없어요' : '아직 우리 반 기록이 없어요'}</span></li>`;
    menu.querySelector('.ab-live').innerHTML = live.length ? live.map(([names, f, lv]) => `<li><span>${esc(names)}</span><b>지하 ${f}층 · Lv ${lv}</b></li>`).join('') : '<li><span>지금은 아무도 없어요</span></li>';
  }
  setInterval(() => { if (!menu.classList.contains('hidden')) send('abRank'); }, 4000);
  // 그만하기 (ESC · ☰)
  const leave = makeBox('abLeave', '<h3></h3><p>그만하면 지난 층까지 보상을 받고 광장으로 돌아가요.<br>함께 온 친구들은 이어서 내려가요</p><button type="button" data-act="leave" class="ab-go">지하 던전 그만하기</button><button type="button" data-act="close">계속하기</button>', {
    leave: () => { leave.classList.add('hidden'); send('abOut'); },
    close: () => leave.classList.add('hidden'),
  });
  const openLeave = () => { leave.querySelector('h3').textContent = st ? `지하 ${st.depth}층 · ${D.tier.name}` : '지하 던전'; leave.classList.toggle('hidden'); };
  const menuBtn = makeBox('abMenuBtn', `<button type="button" data-act="open" title="지하 던전 메뉴 (ESC)">${ICO.menu} 지하 던전</button>`, { open: openLeave });
  // 들머리: 직업 고르기 · 출발
  const start = makeBox('abStart', '<h3>들머리</h3><p></p><ul></ul><button type="button" data-act="job"></button><button type="button" class="ab-go" data-act="go">출발!</button>', {
    job: () => openAbyssJobPick({ look: look(), onPick: (job) => send('abJob', job) }),
    go: () => send('abStart'),
  });
  function renderStart() {
    const on = shown && !!st && !st.started;
    start.classList.toggle('hidden', !on);
    if (!on) return;
    const J = hero.job ? JOBS[hero.job] : null;
    start.querySelector('p').innerHTML = J ? `이번 판은 <b>${J.name}</b>로 내려가요.<br>출발하면 직업을 바꿀 수 없어요` : '이번 판에 쓸 직업을 골라요.<br>바깥 직업과 달라도 돼요';
    start.querySelector('[data-act="job"]').textContent = J ? '직업 다시 고르기' : '직업 고르기';
    // 함께 온 친구들이 무엇을 골랐는지
    const team = st.team.length > 1 ? st.team : [];
    start.querySelector('ul').innerHTML = team.map(([id, name, job]) => `<li><span>${esc(name)}${id === sid() ? ' (나)' : ''}</span><b>${job ? JOBS[job].name : '고르는 중…'}</b></li>`).join('');
    start.querySelector('[data-act="go"]').disabled = !J || team.some(([, , job]) => !job);
  }
  // 위쪽 한 줄
  const hud = Object.assign(document.createElement('div'), { id: 'abHud', className: 'dg-box hidden' }); // dg-box: 종이 카드 모양
  document.body.appendChild(hud);
  let hudText = '', hudZone = -1; // hudZone: 내가 있는 방 (update 가 채운다)
  function renderHud() {
    const on = shown && !!st;
    hud.classList.toggle('hidden', !on);
    if (!on) return;
    const need = abyssNeed(st.depth), left = D.mobs.reduce((a, _, i) => a + (st.dead.has(i) ? 0 : 1), 0);
    const zh = hudZone >= 0 ? D.zones[hudZone] : null;
    const hintHere = zh?.boon && !st.used.has(hudZone) ? `${ABYSS_BOONS[zh.boon].name}: 가운데로 다가가 봐요`
      : zh?.chest && !st.used.has(hudZone) && D.zoneMobs[hudZone].every((i) => D.mobs[i].fake || st.dead.has(i)) ? '상자가 나타났어요! 다가가서 열어요' : '';
    const stair = st.stairAt ? Math.max(0, Math.ceil((st.stairAt - performance.now()) / 1000)) : -1;
    const lying = st.team.filter(([id]) => st.down.has(id) && id !== sid()).map(([, name]) => name);
    const sub = !st.started ? '직업을 고르고 출발해요'
      : lying.length ? `${esc(lying.join(' · '))}님이 쓰러졌어요! 방을 비우면 일어나요`
      : stair >= 0 ? `지하 ${st.depth + 1}층으로 내려가요 ${stair}…`
        : hero.wait ? `카드 ${hero.wait}장 대기${cards ? '' : ' (방을 비우면 골라요)'}`
          : hintHere ? hintHere
            : stairsOpen() && !left ? '계단을 찾아 내려가요' : abyssBossFloor(st.depth) ? '보스를 쓰러뜨리면 계단이 열려요' : '방을 비우면 돌문이 열려요';
    const text = `<b>지하 ${st.depth}층</b> · ${D.tier.name}<i>지하 Lv ${st.lv}${hero.job ? ` ${JOBS[hero.job].name}` : ''}${st.n > 1 ? ` · ${st.n}명` : ''}</i><span class="ab-bar"><u style="width:${Math.round(Math.min(1, st.pts / need) * 100)}%"></u></span> 남은 몬스터 ${left}${relics.length ? `<span class="ab-rel">${relics.map((id) => abyssRelicSvg(id) ?? '').join('')}</span>` : ''}<small>${sub}</small>`;
    if (text !== hudText) hud.innerHTML = hudText = text;
  }
  // 카드 창: 화면 아래. 지금 있는 방에 산 몬스터가 없을 때만 뜬다 · 숫자 키 1 · 2 · 3 · ABYSS.pick 초 안에 안 고르면 아무 카드나
  const cardBox = makeBox('abCards', '<h3></h3><div class="ab-row"></div>', {});
  // 카드 한 장의 그림 · 이름 · 풀이 · 꼬리표: 능력치 (두 배짜리) · 새 스킬 · 스킬 강화 · 2차 전직
  function cardView(c) {
    if (c.t === 'skill' || c.t === 'up') {
      const S = SKILLS[c.id], ico = ICO[c.id] ?? ei(S.icon);
      if (c.t === 'skill') return { ico, name: S.name, desc: S.desc, tag: S.type === 'active' ? '새 스킬' : '새 패시브' };
      const n = abyssState(hero.job, hero.picks).ups[c.id] ?? 0;
      return { ico, name: `${S.name} 강화`, desc: `피해 +${Math.round(ABYSS.up.dmg * 100)}% · 다시 쓰기까지 -${Math.round(ABYSS.up.cool * 100)}%`, tag: `강화 ${n + 1}/${ABYSS.up.max}` };
    }
    if (c.t === 'relic') { const R = ABYSS_RELICS.find((r) => r.id === c.id); return { ico: abyssRelicSvg(c.id) ?? ICO.sparkles, name: R?.name ?? c.id, desc: R?.desc ?? '', tag: '유물', cls: ' relic' }; }
    if (c.t === 'job2') { const J = JOB2[c.id]; return { ico: ei(J.icon), name: J.name, desc: `${J.look}<br>무기: ${J.weapon}`, tag: '2차 전직' }; }
    const s = ABYSS_STATS.find((x) => x.id === c.id);
    return { ico: ICO[STAT_ICON[c.id]] ?? ICO.sparkles, name: s?.name ?? c.id, desc: s?.desc ?? '', tag: c.big ? '두 배' : '' };
  }
  const cardName = (c) => { const v = cardView(c); return c.t === 'skill' ? v.name : c.t === 'job2' ? `${v.name} 전직` : v.name; };
  function showCards() {
    const row = cardBox.querySelector('.ab-row');
    row.style.gridTemplateColumns = `repeat(${cards.list.length}, 1fr)`;
    row.innerHTML = cards.list.map((c, i) => {
      const v = cardView(c);
      return `<button type="button" class="ab-card${v.desc.length > 34 ? ' long' : ''}${v.cls ?? ''}" data-i="${i}">${v.ico}<b>${v.name}</b>${v.tag ? `<i>${v.tag}</i>` : ''}<span>${v.desc}</span><kbd>${i + 1}</kbd></button>`;
    }).join('');
    for (const b of row.querySelectorAll('.ab-card')) b.addEventListener('click', () => pick(Number(b.dataset.i)));
    cards.until = performance.now() + ABYSS.pick * 1000;
    cardBox.classList.remove('hidden');
  }
  function pick(i) {
    if (!cards || !cards.list[i] || cards.sent) return;
    cards.sent = true;
    send('abPick', [cards.no, i]);
    if (cards.list[i].t === 'stat' && cards.list[i].id === 'potion') heal(ABYSS_STATS.find((s) => s.id === 'potion').heal); // 회복 물약: 고르는 순간 (남는 효과 없음)
    cardBox.classList.add('hidden');
  }
  // 수수께끼 창: 석상 방에 들어서면 뜬다. 셋 중 하나 (숫자 키 1 · 2 · 3), ABYSS.riddle.sec 초
  const quizBox = makeBox('abQuiz', '<h3></h3><p></p><div class="ab-row"></div>', {});
  const riddle = () => { const R = RIDDLES[D.quiz.no]; return { R, shown: RIDDLE_ORDERS[D.quiz.order].map((a) => R.a[a]), right: RIDDLE_ORDERS[D.quiz.order].indexOf(R.ok) }; };
  function showQuiz(ms) {
    const { R, shown } = riddle();
    quiz = { until: performance.now() + ms, picked: -1 };
    quizBox.querySelector('p').textContent = R.q;
    const row = quizBox.querySelector('.ab-row');
    row.innerHTML = shown.map((a, i) => `<button type="button" data-i="${i}">${a}<kbd>${i + 1}</kbd></button>`).join('');
    for (const b of row.querySelectorAll('button')) b.addEventListener('click', () => answer(Number(b.dataset.i)));
    quizBox.classList.remove('hidden');
  }
  function answer(i) {
    if (!quiz || quiz.picked >= 0 || i < 0 || i > 2) return;
    quiz.picked = i;
    send('abAns', i);
    quizBox.querySelectorAll('.ab-row button').forEach((b, j) => { b.disabled = true; b.classList.toggle('on', j === i); });
  }
  window.addEventListener('keydown', (e) => {
    if (!['1', '2', '3'].includes(e.key) || e.target instanceof HTMLInputElement) return;
    const onQuiz = !quizBox.classList.contains('hidden');
    if (!onQuiz && cardBox.classList.contains('hidden')) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // 빠른 칸(1·2·3)보다 먼저
    if (onQuiz) answer(Number(e.key) - 1); else pick(Number(e.key) - 1);
  }, true);
  // 작은 지도: 가 본 방과, 가 본 방에서 열린 문 너머의 '?' 방만. 화면 위쪽 = 카메라가 보는 쪽 (바깥 지도와 같다)
  const mapBox = Object.assign(document.createElement('div'), { id: 'abMap', className: 'dg-box hidden' });
  const mapCv = document.createElement('canvas');
  mapBox.appendChild(mapCv);
  document.body.appendChild(mapBox);
  let mapAt = 0;
  function drawMap(me, yaw) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(150 * dpr);
    if (mapCv.width !== W) { mapCv.width = W; mapCv.height = W; }
    const g = mapCv.getContext('2d'), s = W / 100; // 둘레 50m 가 보인다 (옆방 19m · 앞뒤 방 38m)
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#2a221b';
    g.fillRect(0, 0, W, W);
    g.translate(W / 2, W / 2);
    g.rotate(yaw);
    const mx = me.x - ABYSS_SLOTS[st.k], mz = me.z - ABYSS_AT.z;
    const P = (x, z) => [(x - mx) * s, (z - mz) * s];
    const hint = new Set(); // 열린 문 너머의 아직 안 가 본 방
    D.links.forEach((L, i) => { if (!(st.open >> i & 1)) return; if (seen.has(L.a) && !seen.has(L.b)) hint.add(L.b); if (seen.has(L.b) && !seen.has(L.a)) hint.add(L.a); });
    const lamp = relics.includes('lamp') && !seen.has(D.stairs) ? D.stairs : -1; // 반딧불 등불: 끝 방(계단 · 보스)이 처음부터 보인다
    g.lineCap = 'round';
    D.links.forEach((L, i) => {
      const a = seen.has(L.a) || hint.has(L.a), b = seen.has(L.b) || hint.has(L.b);
      if (!a || !b || !(seen.has(L.a) || seen.has(L.b))) return;
      g.strokeStyle = st.open >> i & 1 ? '#a58f70' : '#5d5145'; g.lineWidth = 4.2 * s;
      g.beginPath(); g.moveTo(...P(D.zones[L.a].dx, D.zones[L.a].dz)); g.lineTo(...P(D.zones[L.b].dx, D.zones[L.b].dz)); g.stroke();
      if (!(st.open >> i & 1)) { g.fillStyle = '#d8d0c4'; const [x, z] = P(L.gx, L.gz); g.fillRect(x - 2.2 * s, z - 2.2 * s, 4.4 * s, 4.4 * s); } // 닫힌 돌문
    });
    D.zones.forEach((zn, i) => {
      if (!seen.has(i) && !hint.has(i) && i !== lamp) return;
      const [x, z] = P(zn.dx, zn.dz), known = seen.has(i) || i === lamp;
      const done = known && (zn.boon ? st.used.has(i) : D.zoneMobs[i].every((j) => D.mobs[j].fake || st.dead.has(j)));
      g.globalAlpha = known && done && zn.room !== 'stairs' && zn.room !== 'start' ? 0.5 : 1; // 다 비운 방 · 받은 신비한 방은 흐리게
      g.fillStyle = known ? MAP_COLOR[zn.room] ?? MAP_COLOR.fight : '#6b6157';
      g.beginPath(); g.arc(x, z, zn.r * s, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      g.save(); g.translate(x, z); g.rotate(-yaw); // 글자와 표시는 똑바로
      g.fillStyle = known ? '#3a2f25' : '#d8d0c4'; g.strokeStyle = '#3a2f25'; g.lineWidth = 1.4 * dpr;
      g.font = `900 ${Math.round(12 * dpr)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (!known) g.fillText('?', 0, 0.5 * dpr);
      else if (zn.room === 'stairs' || (zn.room === 'boss' && stairsOpen())) { for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-5 * dpr + k * 2 * dpr, (k * 3.4 - 3.4) * dpr); g.lineTo(5 * dpr - k * 0.5 * dpr, (k * 3.4 - 3.4) * dpr); g.stroke(); } } // 계단: 내려가는 디딤 세 줄
      else if (zn.room === 'shrine') { g.beginPath(); g.moveTo(0, -5 * dpr); g.lineTo(4 * dpr, 0); g.lineTo(0, 5 * dpr); g.lineTo(-4 * dpr, 0); g.closePath(); g.fill(); } // 신비한 방: 마름모
      else if (i === D.riddle && st.quiz < 2) g.fillText('?', 0, 0.5 * dpr);
      else if (zn.room === 'elite' || zn.room === 'boss') g.fillText('!', 0, 0.5 * dpr);
      g.restore();
    });
    // 친구: 하늘색 점 (누워 있으면 잿빛)
    for (const [id] of st.team) {
      const f = id !== sid() && friend(id);
      if (!f) continue;
      const [x, z] = P(f.x - ABYSS_SLOTS[st.k], f.z - ABYSS_AT.z);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, z, 3.8 * dpr, 0, Math.PI * 2); g.fill();
      g.fillStyle = st.down.has(id) ? '#8d8d8d' : '#4aa3e8'; g.beginPath(); g.arc(x, z, 2.6 * dpr, 0, Math.PI * 2); g.fill();
    }
    // 나: 하얀 테두리의 붉은 점 (늘 가운데)
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (lamp >= 0) { // 등불이 비춘 끝 방이 지도 밖이면 가장자리에 노란 점으로 쪽만 알린다
      const [x, z] = P(D.zones[lamp].dx, D.zones[lamp].dz), c = Math.cos(yaw), sn = Math.sin(yaw);
      const rx = x * c - z * sn, rz = x * sn + z * c, far = Math.max(Math.abs(rx), Math.abs(rz)), lim = W / 2 - 9 * dpr;
      if (far > lim) { g.fillStyle = '#3a2f25'; g.beginPath(); g.arc(W / 2 + rx * lim / far, W / 2 + rz * lim / far, 5.6 * dpr, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffe066'; g.beginPath(); g.arc(W / 2 + rx * lim / far, W / 2 + rz * lim / far, 4 * dpr, 0, Math.PI * 2); g.fill(); }
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, W / 2, 4.6 * dpr, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8584a'; g.beginPath(); g.arc(W / 2, W / 2, 3.1 * dpr, 0, Math.PI * 2); g.fill();
  }
  // 끝 창
  const endBox = makeBox('abEnd', '<h3></h3><div class="ab-big"></div><p></p><p class="ab-pay"></p><ul></ul><button type="button" class="ab-go" data-act="close">확인</button>', { close: () => endBox.classList.add('hidden') });

  // 내가 있는 방 (길목이면 -1) · 그 방에 산 몬스터가 있나
  const zoneOf = (me) => D.zones.findIndex((zn) => Math.hypot(me.x - ABYSS_SLOTS[st.k] - zn.dx, me.z - ABYSS_AT.z - zn.dz) < zn.r + 0.5);
  const fighting = (me) => { const g = zoneOf(me); return g >= 0 && D.zoneMobs[g].some((i) => !st.dead.has(i)); };
  const tellHero = () => onHero(st ? { job: hero.job, lv: st.lv, xp: xpAt(st.lv) + Math.floor(xpNeed(st.lv) * Math.min(0.99, st.pts / abyssNeed(st.depth))), picks: hero.picks } : null);

  const api = {
    monsters,
    labels: [],
    get active() { return shown && !!st; }, // 지하 던전 판 안에 있나
    // 쓰러져 누운 채 기다리는 중인가: 서 있는 친구가 있으면 그 방을 비울 때까지 누워 있는다 (main.js downTick)
    get waiting() { return !!st?.started && st.team.some(([id]) => id !== sid() && !st.down.has(id)); },
    // 진흙 바닥인가 (main.js inMud: 학생만 느려진다)
    mudAt: (x, z) => !!st && !!D?.mud && dgMudDepth(D, x - ABYSS_SLOTS[st.k], z - ABYSS_AT.z) > 0,
    get state() { return st; }, // 판 상태 · 지금 굴 (작은 지도 · 점검용)
    get floor() { return D; },
    // 그 판 친구의 지하 모습 (main.js 친구 정보: 바깥 레벨·직업 대신 보여 준다). 같은 판이 아니면 null
    heroOf(id) { const t = shown && st?.team.find(([o]) => o === id); return t ? { lv: st.lv, job: t[2] } : null; },
    get relics() { return relics; }, // 가진 유물 (main.js: 두 번째 숨 · 흡혈 이빨 · 가시 갑옷)
    // 지하 캐릭터 능력치 (main.js calcAb · abyssHeroSet): 하는 판이 없으면 null
    ab: (add = 0) => (st ? abyssHero(hero.job, st.lv, hero.picks, add) : null), // add: 버프로 스탯 넷에 더해진 수 (축원 · 성령 축복)
    // 층에 내려선 자리에서 바라볼 쪽 (main.js 'fix')
    arriveRot: () => (st && D ? abyssArrive(st.k, D).rot : 0),
    openMenu: () => { menu.classList.remove('hidden'); renderRank(); send('abRank'); },
    closeMenu: () => menu.classList.add('hidden'),
    toggleLeave: openLeave,
    // 굴을 보이거나 숨긴다 (main.js showMap 이 부른다)
    show(on) {
      shown = on;
      if (on && !st) send('abHello'); // 새로 고쳐 다시 붙었다: 하던 판을 다시 받는다 (판이 없으면 서버가 광장으로 옮긴다)
      document.body.classList.toggle('in-abyss', on); // 퀘스트 안내 카드를 가린다 (지하에서는 퀘스트가 넘어가지 않는다)
      group.visible = trapRoot.visible = on && !!D;
      menuBtn.classList.toggle('hidden', !on);
      if (!on) { for (const b of [leave, cardBox, start, quizBox, mapBox]) b.classList.add('hidden'); hud.classList.add('hidden'); }
      syncMobs();
      renderStart();
    },
    // 서버 소식
    take(type, m) {
      if (type === 'ab') {
        const [k, seed, depth, n, started, open, dead, lv, pts, stairLeft, quizState = 2, used = [], down = [], team = []] = m;
        const was = st;
        st = { k, seed, depth, n, started: !!started, open, dead: new Set(dead), lv, pts, stairAt: stairLeft >= 0 ? performance.now() + stairLeft : 0, quiz: quizState, used: new Set(used), down: new Set(down), team };
        if (quizState !== 1) { quiz = null; quizBox.classList.add('hidden'); }
        const key = `${k}:${seed}:${depth}:${n}`;
        if (key !== floorKey) {
          floorKey = key;
          D = abyssFloor(seed, depth, n);
          buildFloor();
          group.visible = trapRoot.visible = shown;
          if (was && was.seed === seed && depth > was.depth) { // 내려감: 어두워졌다 밝아진다
            fade.style.transition = 'none'; fade.style.opacity = '1';
            requestAnimationFrame(() => requestAnimationFrame(() => { fade.style.transition = ''; fade.style.opacity = '0'; }));
            toast(`지하 ${depth}층 · ${D.tier.name}${abyssBossFloor(depth) ? ' · 보스가 기다려요!' : ''}`);
          }
        } else {
          if (was && open !== was.open && started && was.started) toast(D.door);
          if (was && lv > was.lv) toast(`지하 Lv ${lv}! 방을 비우면 카드를 골라요`);
        }
        ABYSS_NOW[k] = { D, open }; // 길 막기 (shared/world.js isBlocked)
        doorsNow(false);
        syncMobs();
        renderStart();
        tellHero();
      } else if (type === 'abMe') {
        hero = { job: m[0], picks: m[1], wait: m[2] };
        relics = abyssState(hero.job, hero.picks).relics;
        if (!hero.wait) { cards = null; cardBox.classList.add('hidden'); }
        renderStart();
        tellHero();
      } else if (type === 'abCards') {
        if (cards?.no !== m[0]) { cards = { no: m[0], list: m[1], until: 0 }; cardBox.classList.add('hidden'); }
      } else if (type === 'abHeal') {
        heal(m[0], m[1] === 'spring'); // 회복의 샘은 기력도 가득
      } else if (type === 'abQuiz') {
        if (D?.quiz) showQuiz(m[0]);
      } else if (type === 'abQuizEnd') {
        if (!D?.quiz) return;
        const { R, shown, right } = riddle(), mine = quiz?.picked === right;
        quiz = null; quizBox.classList.add('hidden');
        toast(m[0] ? `${mine ? '딩동댕!' : '친구가 맞혔어요!'} ${R.why} · 지하 경험치를 받았어요` : `땡! 정답은 '${shown[right]}' · ${R.why} · 몬스터가 더 몰려와요`);
      } else if (type === 'abBoon') {
        toast((m[2] && CHEST_SAY[m[0]]) || BOON_SAY[m[0]] || '');
      } else if (type === 'abUp') {
        rise(m[0]); // 방을 비웠거나 한 층 내려가서 일어남
        toast('다시 일어났어요!');
      } else if (type === 'abRank') {
        rank = m;
        renderRank();
      } else if (type === 'abEnd') {
        const [done, why, lv, job, got] = m;
        endBox.querySelector('h3').textContent = WHY[why] ?? '지하 던전 끝';
        endBox.querySelector('.ab-big').textContent = done > 0 ? `지하 ${done}층` : '1층에서 끝';
        endBox.querySelector('p').innerHTML = `${JOBS[job]?.name ?? '직업 없음'} · 지하 Lv ${lv} · 카드 ${hero.picks.length}장`;
        // 보상: [돈, 경험치, 보스 상자 물건, 내 최고 기록, 새 기록인가, 오늘 보상받은 층]
        const payBox = endBox.querySelector('.ab-pay');
        if (got) {
          const [coin, xp, items, best, fresh, paid] = got;
          const things = items.map(([id, n]) => `${esc(itemName(id))}${n > 1 ? ` ×${n}` : ''}`).join(' · ');
          payBox.innerHTML = `${coin || xp ? `보상: ${coin.toLocaleString()}원 · 경험치 ${xp.toLocaleString()}` : done > 0 ? '오늘은 이 층까지 이미 보상을 받았어요' : '한 층도 못 지나 보상이 없어요'}${things ? `<small>보스 상자: ${things}</small>` : ''}<small>${fresh ? '새 기록! ' : ''}내 최고 기록 지하 ${best}층 · 오늘 ${paid}층까지 보상받음</small>`;
        }
        payBox.classList.toggle('hidden', !got);
        const count = new Map();
        for (const c of hero.picks) { const name = cardName(c); count.set(name, (count.get(name) ?? 0) + (c.big ? 2 : 1)); }
        endBox.querySelector('ul').innerHTML = [...count].map(([name, n]) => `<li>${name}${n > 1 ? ` ×${n}` : ''}</li>`).join('');
        endBox.classList.remove('hidden');
        if (st) ABYSS_NOW[st.k] = null;
        st = null; D = null; cards = null; quiz = null; floorKey = ''; hero = { job: '', picks: [], wait: 0 }; relics = [];
        trapRoot.clear(); traps = null; toldDown = false;
        for (const b of [leave, cardBox, start, quizBox, mapBox]) b.classList.add('hidden');
        syncMobs();
        tellHero();
      }
    },
    // ctx: 방 기믹이 쓰는 것 (dungeon-traps.js update): 같은 칸 학생들 · 몬스터 · 내 캐릭터에게 하는 일
    update(t, dt, me, yaw = 0, ctx = null) {
      if (!shown || !st || !D || !me) return;
      // 쓰러짐을 서버에 알린다 (한 번) · 다른 길로(힐러) 일어났으면 그것도
      const lying = isDown(), mine = sid();
      if (lying && st.started && !toldDown) { toldDown = true; send('abDown', true); }
      if (!lying) {
        toldDown = false;
        if (st.down.has(mine) && t - toldUpAt > 2) { toldUpAt = t; send('abDown', false); }
      }
      if (traps && ctx) {
        const reach = dgReach(D, st.open), left = (g) => D.zoneMobs[g].reduce((a, i) => a + (st.dead.has(i) ? 0 : 1), 0);
        traps.update(dt, { ...ctx, me, here: zoneOf(me), lv: D.mobLv, live: (g) => st.started && reach.has(g) && left(g) > 0, left });
      }
      // 가 본 방 · 작은 지도 (0.1초마다)
      const here = zoneOf(me);
      hudZone = here;
      // 가 본 방: 가 본 방과 열린 문으로 이어진 방만 (층을 옮기는 순간에는 내 자리가 아직 윗층 자리라서 엉뚱한 방이 찍히지 않게)
      if (here >= 0 && !seen.has(here) && D.links.some((L, i) => (st.open >> i & 1) && ((L.a === here && seen.has(L.b)) || (L.b === here && seen.has(L.a))))) seen.add(here);
      if (t - mapAt > 0.1 || t < mapAt) { mapAt = t; mapBox.classList.remove('hidden'); drawMap(me, yaw); }
      // 상자 뚜껑 · 신비한 방의 빛나는 것 · 석상 눈
      for (const c of chests) if (c.open !== c.to) { c.open += Math.sign(c.to - c.open) * Math.min(Math.abs(c.to - c.open), dt * 2.5); c.lid.rotation.x = -c.open * 1.9; }
      for (const b of boons) if (b.glow.visible) { b.glow.position.y = Math.sin(t * 2 + b.zone) * 0.06; }
      if (quiz) {
        const left = Math.ceil((quiz.until - performance.now()) / 1000);
        quizBox.querySelector('h3').innerHTML = `석상의 수수께끼 <small>${Math.max(0, left)}초${quiz.picked >= 0 ? ' · 답을 골랐어요' : ' · 맞히면 지하 경험치, 틀리면 몬스터가 더 나와요'}</small>`;
      }
      // 돌문이 내려간다 · 계단 원이 깜박인다
      for (const d of doors) if (d.y !== d.to) { d.y += Math.sign(d.to - d.y) * Math.min(Math.abs(d.to - d.y), dt * 2.4); d.slab.position.y = d.y; d.g.visible = d.y > -DOOR.h; }
      if (stairs?.g.visible) stairs.ring.material.opacity = 0.4 + Math.sin(t * 3) * 0.2;
      // 몬스터: 장면마다 한 마리씩 만들고, 쓰러져 사라진 것은 치운다 (다시 나타나지 않는다)
      if (queue.length) make(queue.shift());
      for (let i = monsters.length; i--;) if (monsters[i].swept ?? monsters[i].gone) remove(monsters[i]);
      // 카드: 싸우는 중에는 띄우지 않는다
      if (cards && !cards.sent) {
        const hidden = cardBox.classList.contains('hidden');
        if (hidden && !fighting(me)) showCards();
        else if (!hidden) {
          const left = Math.ceil((cards.until - performance.now()) / 1000);
          cardBox.querySelector('h3').innerHTML = `카드를 하나 골라요 <small>${Math.max(0, left)}초${hero.wait > 1 ? ` · ${hero.wait - 1}장 더 대기` : ''}</small>`;
          if (left <= 0) pick(Math.floor(Math.random() * cards.list.length));
        }
      }
      renderHud();
    },
  };
  return api;
}
