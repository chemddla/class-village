// 고양이 NPC: 마을을 돌아다니며 생활하는 앞치마 입은 고양이들 (시안: cat.html)
// · 광장을 중심으로 넓게(ROAM) 돌아다니며, 가까운 나무를 도끼로 찍고 · 바위를 곡괭이로 캐고 · 과일나무를 흔들고 ·
//   꽃을 따거나 물을 주고 · 강가에서 낚시를 한다. 그 사이사이 잠깐 쉬거나 산책한다
// · 일하면 재료가 땅에 떨어진다 (도끼질 → 목재·나뭇가지, 곡괭이질 → 돌, 흔들기 → 과일, 낚시 → 물고기).
//   고양이는 떨어진 재료를 하나씩 걸어가 주워 바구니에 담고, 바구니가 차면 광장 옆 고양이 창고(나무 상자)에 갖다 넣는다
// · 가까이 캐릭터(나·다른 학생)가 새로 나타나면 하던 것을 멈추고 3초쯤 그쪽을 쳐다본 뒤 하던 일로 돌아간다
// · 잠자리채로 머리를 맞으면 움찔 아파하고('아야냥!'), 짧은 시간에 자꾸 맞으면 발을 동동 구르며 화낸 뒤 때린 쪽 반대로 달아난다 (main.js checkNetBonks → bonk)
// · 산책하거나 먼 일거리로 갈 때 가끔 신나게 뛰어간다
// · 고양이끼리, 고양이와 캐릭터는 서로 몸을 뚫고 지나가지 않는다 (비켜 가고, 겹치면 밀려난다). 창고 상자도 막힌다
// 생활은 보이기만 한다: 학생이 아닌 캐릭터의 도끼질 등은 서버에 아무것도 보내지 않아(main.js hitFx) 나무·바위·과일은 그대로이고,
// 고양이가 떨어뜨린 재료는 이 화면에만 있어 학생은 주울 수 없다.
// 지금은 화면마다 따로 움직인다(서버와 맞추지 않음). 나중에 고양이마다 시설(가게)에 배치할 때는 CATS 의 자리·행동(likes)과 창고 자리만 바꾸면 된다
import * as THREE from 'three';
import { Character } from './character.js';
import { PRESETS } from './villager/villager.js';
import { buildCatHead, buildCatBody, updateCatBody, shortenBody, CAT_COATS } from './villager/animal-head.js';
import { buildApron, CAT_APRON } from './villager/cat-apron.js';
import { toon, addOutline } from './materials.js';
import { groundItem } from './village.js';
import {
  PLAZA, PORTALS, ANIM, PLAYER_RADIUS, WORLD, TREES_DOWN, ROCKS_GONE, RIVER_HALF_WIDTH, BRIDGE, FISH, FLOWER_ITEMS,
  riverCenterZ, waterNear, inField, isBlocked, rollWood, rockStone, fruitOf,
} from '../../shared/world.js';
import { PLAY_PORTAL } from '../../shared/race.js';

// 고양이 목록: 털색(animal-head.js CAT_COATS) · 머리 위 이름 · 처음 서 있을 광장 둘레 각도 · 즐겨 하는 일(자주 고른다)
export const CATS = [
  { coat: 'cheese', name: '치즈', angle: 0.3, likes: ['chop', 'shake'] },
  { coat: 'gray', name: '고등어', angle: 1.55, likes: ['fish', 'fish'] }, // 고등어는 역시 낚시
  { coat: 'siamese', name: '샴', angle: 2.8, likes: ['gather', 'water'] },
  { coat: 'russian', name: '러시안블루', angle: 4.05, likes: ['mine', 'chop'] },
  { coat: 'black', name: '턱시도', angle: 5.3, likes: ['water', 'gather'] },
];

const BODY = { torso: 0.8, arm: 0.75, leg: 0.6 }; // cat-sketch.js 와 같은 몸 비율
const HEAD = { sink: -0.005, lite: true }; // lite: 마을용 가벼운 머리 (animal-head.js)
const SPEED = 1.5; // 걷는 빠르기 (m/s): 학생보다 느긋하게
const RUN = 3.6; // 뛰는 빠르기 (m/s)
const RUN_ODDS = { walk: 0.35, far: 0.25, farFrom: 8 }; // 산책을 뛰어갈 확률 · farFrom(m) 넘게 먼 일거리로 뛰어갈 확률
const ANGER = { hits: 3, window: 8, flee: 6, sulk: 10 }; // window 초 안에 hits 번 맞으면 화냄 · 화나면 flee(m) 달아나고 sulk 초 동안 아무도 안 쳐다봄
const OUCH = ['아야냥!', '아얏!', '아파냥…'];
const ANGRY = ['그만 때려냥! 😾', '화났다냥! 😾'];
const SULK = ['흥!', '칫, 나쁜 녀석이다냥', '저리 가라냥'];
const ROAM = 24; // 광장 가운데에서 이만큼(m) 안을 돌아다닌다
const REACH = 16; // 한 번에 이만큼(m) 안의 일거리·산책 자리까지 간다
const CENTER = 2.6; // 광장 가운데 꾸밈 자리 (들어가지 않는다)
const LOOK = { near: 2.4, far: 3.4, secs: 3, rest: 4 }; // near 안에 새로 들어오면 secs 초 쳐다봄 · far 밖으로 나가야 다시 쳐다봄 · 쳐다본 뒤 rest 초는 쉼
export const CAT_RADIUS = 0.42; // 캐릭터와 부딪히는 고양이 몸 반지름 (큰 머리 폭에 맞춤): 학생은 이만큼 + 학생 반지름 안으로 못 들어온다
const BUMP = 0.95; // 고양이끼리 이보다 가까이 붙지 않는다 (m): 큰 머리(반지름 약 0.44m) 둘이 맞닿지 않는 거리
const PERSON = CAT_RADIUS + PLAYER_RADIUS; // 고양이와 캐릭터가 이보다 가까이 붙지 않는다
const STUCK = 1.5; // 막혀서 이만큼(초) 못 가면 다른 곳을 고른다
const WALK_MAX = 25; // 이만큼(초) 걸어도 못 닿으면 그만둔다
const HEAD_TURN = 0.7; // 쳐다볼 때 몸보다 고개를 더 돌리는 최대 각도
const AVOID = [...PORTALS.filter((p) => p.to === 1), PLAY_PORTAL].map((p) => ({ x: p.x, z: p.z, r: 2.4 })); // 포탈 둘레는 가지 않는다
const BAG_FULL = 6; // 바구니에 이만큼 차면 창고에 갖다 넣는다
const PICK_GAP = 0.42; // 재료를 주울 때 재료에서 이만큼 떨어져 선다 (줍는 손이 닿는 거리)
const GRAB_AT = 0.5; // 줍기 동작(POCKET 1.7초)에서 손이 땅에 닿는 순간 (초)
const PILE_MAX = 12; // 창고 상자 위에 보이는 재료 수 (넘으면 오래된 것부터 치운다: 고양이들이 쓴 셈)

let unloadInto = () => {}; // 바구니를 창고에 비우기 (createCatNpcs 가 상자를 만든 뒤 채운다)

// 일거리: 무엇을 찾아가서 · 어디에 서서 · 어떤 동작을 차례로 하는가 (hold: 그 동작을 이만큼 초 붙잡고 있기)
// after(cat, i): i 번째 동작이 끝났을 때 · hit: [초, (cat, i) => …] 각 동작을 시작하고 그만큼 지났을 때
const TRUNK = 0.205; // 나무 줄기 반지름 (나무 크기 1일 때, character.js TRUNK_R)
const JOBS = {
  chop: {
    steps: [ANIM.CHOP, ANIM.CHOP2, ANIM.CHOP3, ANIM.CHOP, ANIM.CHOP2, ANIM.CHOP3], say: ['영차, 영차!', '장작 패는 중이다냥'],
    after: (cat, i) => { if (i % 3 === 2) dropFromTree(cat, rollWood(cat.plan.ref), 0.9); }, // 세 번 찍을 때마다 목재(나뭇가지) 하나가 밑동에 툭
  },
  mine: {
    steps: [ANIM.MINE, ANIM.MINE2, ANIM.MINE3, ANIM.MINE, ANIM.MINE2], say: ['깡! 깡!', '반짝이는 돌 없나냥'],
    after: (cat, i) => { if (i === 2 || i === 4) dropFromRock(cat, Math.random() < 0.1 ? 'shinystone' : rockStone(cat.plan.ref)?.id ?? 'stone'); },
  },
  shake: { // 흔들 때마다 과일이 우수수
    steps: [ANIM.TREE_SHAKE, ANIM.TREE_SHAKE], say: ['복숭아 떨어져라냥~', '맛있겠다냥'],
    hit: [0.45, (cat) => { const f = fruitOf(WORLD.fruitTrees.indexOf(cat.plan.ref)); dropFromTree(cat, f, 2.3, 0.6); if (Math.random() < 0.5) dropFromTree(cat, f, 2.3, 0.6); }],
  },
  gather: { // 딴 꽃은 바로 바구니로
    steps: [ANIM.GATHER], say: ['꽃 냄새 좋다냥', '한 송이만 가져갈게냥'],
    after: (cat) => { const f = WORLD.flowers[cat.plan.ref]; cat.bag.push(FLOWER_ITEMS[(f?.c ?? 0) % FLOWER_ITEMS.length].id); },
  },
  water: { steps: [ANIM.WATER, ANIM.WATER], say: ['쑥쑥 자라라냥', '목마르지?'] },
  fish: { // 낚아 올린 물고기가 옆 땅에 툭
    steps: [ANIM.FISH_CAST, [ANIM.FISH_WAIT, 7, 12], ANIM.FISH_CATCH, ANIM.CHEER], say: ['오늘은 큰 거 잡자냥', '쉿, 물고기 놀란다냥'],
    after: (cat, i) => { if (i === 2) dropFish(cat); },
  },
  pick: { steps: [ANIM.POCKET], hit: [GRAB_AT, (cat) => grab(cat, cat.plan.item)] }, // 떨어진 재료 줍기
  store: { // 창고 상자에 바구니 비우기
    steps: [ANIM.POCKET, ANIM.CHEER], say: ['오늘 모은 거 넣어 두자냥', '창고가 꽉 차겠다냥'],
    hit: [GRAB_AT, (cat, i) => { if (i === 0) unloadInto(cat); }],
  },
  walk: { steps: [], say: ['산책 중이다냥', '날씨 좋다냥'] },
};
const KINDS = ['chop', 'mine', 'shake', 'gather', 'water', 'fish', 'walk', 'walk'];
const RIVER_FISH = FISH.filter((f) => f.where === 'river' && f.rarity === 'common');

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const faceTo = (dx, dz) => Math.atan2(dx, dz); // 캐릭터 방향 (setPose 의 rot)
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 주민 몸으로 고양이를 만든다: 머리·몸 다듬기와 앞치마는 원래 크기·자리에서 재야 하므로, 잠깐 떼어 내 만든 뒤 다시 붙인다
function makeCat(def) {
  const c = new Character(def.name, 0, {}, { deferToon: true });
  const v = c.villager;
  const holder = v.root.parent;
  const s = v.root.scale.x;
  holder.remove(v.root);
  v.root.scale.setScalar(1);
  v.root.updateMatrixWorld(true);
  v.set({ ...PRESETS.boy, hair: 'none', skin: CAT_COATS[def.coat].fur, outfit: 'base' });
  buildCatHead(v.rig, def.coat, HEAD);
  buildCatBody(v.rig, def.coat);
  shortenBody(v.rig, BODY);
  buildApron(v.rig, CAT_APRON[def.coat]);
  v.root.scale.setScalar(s);
  holder.add(v.root);
  c.toon();
  c.npc = true;
  return c;
}

const ringPoint = (a, r) => ({ x: PLAZA.x + Math.sin(a) * r, z: PLAZA.z + Math.cos(a) * r });
const fromPlaza = (p) => Math.hypot(p.x - PLAZA.x, p.z - PLAZA.z);

// ── 고양이 창고: 광장 둘레 빈 자리에 놓인 나무 상자. 바구니가 차면 여기로 와서 재료를 쏟아 넣는다 ──
const CRATE = { w: 0.95, h: 0.5, d: 0.65, r: 0.62 }; // 크기 · 부딪힘 반지름
// 광장 둘레에서 넉넉히 빈 자리를 (늘 같은 곳으로) 찾는다: 상자 둘레 1.3m 가 비어 있고, 광장 쪽 앞에 설 자리가 있는 곳
const CRATE_AT = (() => {
  for (const r of [9.5, 10.5, 11.5, 8.6]) for (let k = 0; k < 24; k++) {
    const a = 0.9 + k * (Math.PI * 2 / 24);
    const p = ringPoint(a, r);
    const front = ringPoint(a, r - 1.3); // 상자 앞 설 자리 (상자 부딪힘 둘레 밖)
    if (isBlocked(p.x, p.z, 1.3) || inField(p.x, p.z) || AVOID.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + 3.6)) continue; // 포탈에서 6m 넘게
    if (isBlocked(front.x, front.z, 0.4)) continue;
    return { x: p.x, z: p.z, rot: faceTo(PLAZA.x - p.x, PLAZA.z - p.z), front };
  }
  return null;
})();

// 서 있어도 되는 자리인가: 막히지 않고 · 광장 가운데·포탈 둘레·창고 상자가 아니고 · 마을 안(들판 아님)
const standable = (x, z) => !isBlocked(x, z, 0.3) && !inField(x, z) && fromPlaza({ x, z }) > CENTER && !AVOID.some((p) => Math.hypot(x - p.x, z - p.z) < p.r)
  && !(CRATE_AT && Math.hypot(x - CRATE_AT.x, z - CRATE_AT.z) < CRATE.r + 0.3);
// 두 점 사이를 곧게 걸어도 되는가
function clearPath(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(2, Math.ceil(d / 0.4));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (!standable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}

// 일거리 후보: 이 고양이가 갈 수 있는 [{ x, z(설 자리), fx, fz(바라볼 곳), ref(나무·바위·꽃 번호) }]
function spotsFor(kind, from) {
  const near = (o) => fromPlaza(o) < ROAM && Math.hypot(o.x - from.x, o.z - from.z) < REACH && !inField(o.x, o.z);
  const around = (o, gap, ref) => { // 물건 둘레에서 고양이 쪽으로 gap 만큼 떨어진 자리
    const a = Math.atan2(from.x - o.x, from.z - o.z) + (Math.random() - 0.5) * 1.2;
    return { x: o.x + Math.sin(a) * gap, z: o.z + Math.cos(a) * gap, fx: o.x, fz: o.z, ref };
  };
  const out = [];
  if (kind === 'chop') WORLD.trees.forEach((t, i) => { if (!TREES_DOWN.has(i) && near(t)) out.push(around(t, TRUNK * t.s + 0.75, i)); });
  else if (kind === 'shake') for (const i of WORLD.fruitTrees) { const t = WORLD.trees[i]; if (t && !TREES_DOWN.has(i) && near(t)) out.push(around(t, TRUNK * t.s + 0.55, i)); }
  else if (kind === 'mine') WORLD.rocks.forEach((r, i) => { if (!ROCKS_GONE.has(i) && near(r)) out.push(around(r, r.r + 0.55, i)); });
  else if (kind === 'gather' || kind === 'water') WORLD.flowers.forEach((f, i) => { if (near(f)) out.push(around(f, kind === 'water' ? 0.85 : 0.5, i)); });
  else if (kind === 'fish') {
    // 강둑: 강 가운데 줄에서 강 폭 + 0.7m 떨어진 곳, 강 쪽을 바라본다 (다리 위·둘레는 뺀다)
    for (let k = 0; k < 24; k++) {
      const x = from.x + (Math.random() * 2 - 1) * REACH;
      if (Math.abs(x - BRIDGE.x) < BRIDGE.halfWidth + 2) continue;
      const cz = riverCenterZ(x);
      const side = Math.sign(from.z - cz) || 1;
      const p = { x, z: cz + side * (RIVER_HALF_WIDTH + 0.7), fx: x, fz: cz };
      if (near(p) && waterNear(p.x, p.z) === 'river') out.push(p);
    }
  } else if (kind === 'walk') {
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * (REACH - 3);
      const p = { x: from.x + Math.sin(a) * d, z: from.z + Math.cos(a) * d };
      if (near(p)) out.push(p);
    }
  }
  return out;
}

// ── 고양이들이 떨어뜨린 재료 (이 화면에만): 학생 화면의 떨어진 물건과 같은 모양(groundItem) ──
const itemMat = toon(0xffffff, { vertexColors: true });
let itemGroup = null;
const items = new Set(); // { f, mesh, owner, from, to, t, dur, arc, landed, gone, stay }
// from → to 로 dur 초 동안 포물선을 그리며 떨어진다 (arc: 가운데에서 더 솟는 높이)
function spawn(owner, f, from, to, dur = 0.55, arc = 0.15) {
  const mesh = new THREE.Mesh(groundItem(f), itemMat);
  mesh.rotation.y = Math.random() * Math.PI * 2;
  mesh.position.copy(from);
  addOutline(mesh, 0.018);
  itemGroup.add(mesh);
  const it = { f, owner, mesh, from: from.clone(), to: to.clone(), t: 0, dur, arc, landed: false, gone: -1, stay: false };
  items.add(it);
  return it;
}
// 나무(바위) 둘레, 고양이가 선 쪽 땅에 떨어질 자리: 고양이 쪽 방향에서 좌우로 조금씩 흩어진다
function besideTarget(cat, gap, spread) {
  const { fx, fz } = cat.plan;
  const a = Math.atan2(cat.char.x - fx, cat.char.z - fz) + (Math.random() - 0.5) * 2 * spread;
  return V(fx + Math.sin(a) * gap, 0, fz + Math.cos(a) * gap);
}
function dropFromTree(cat, f, height, spread = 0.9) {
  const t = WORLD.trees[cat.plan.ref];
  if (!t) return;
  const s = t.s ?? 1;
  const to = besideTarget(cat, TRUNK * s + 0.45 + Math.random() * 0.4, spread);
  spawn(cat, f, V(t.x + (to.x - t.x) * 0.3, height * s, t.z + (to.z - t.z) * 0.3), to, height > 1.5 ? 0.7 : 0.5, 0.15);
}
function dropFromRock(cat, f) {
  const r = WORLD.rocks[cat.plan.ref];
  if (!r) return;
  const to = besideTarget(cat, r.r + 0.3 + Math.random() * 0.25, 0.8);
  spawn(cat, f, V(r.x, 0.5 * (r.s ?? 1), r.z), to, 0.5, 0.35);
}
function dropFish(cat) {
  const { char } = cat;
  const rot = char.targetRot;
  const side = Math.random() < 0.5 ? 1 : -1;
  const to = V(char.x + Math.cos(rot) * 0.75 * side + Math.sin(rot) * 0.2, 0, char.z - Math.sin(rot) * 0.75 * side + Math.cos(rot) * 0.2);
  if (isBlocked(to.x, to.z, 0.1) || Math.abs(to.z - riverCenterZ(to.x)) < RIVER_HALF_WIDTH + 0.3) to.set(char.x - Math.sin(rot) * 0.7, 0, char.z - Math.cos(rot) * 0.7); // 물에 빠질 자리면 등 뒤로
  spawn(cat, pick(RIVER_FISH).id, V(char.x + Math.sin(rot) * 1.6, 1.7, char.z + Math.cos(rot) * 1.6), to, 0.75, 0.6);
}
// 주웠다: 재료가 쏙 작아지며 사라지고 바구니에 들어간다
function grab(cat, it) {
  if (!it || it.gone >= 0 || !items.has(it)) return;
  it.gone = 0;
  cat.bag.push(it.f);
}

export function createCatNpcs(parent) {
  const group = new THREE.Group();
  group.name = '고양이 NPC';
  parent.add(group);
  itemGroup = new THREE.Group();
  itemGroup.name = '고양이가 떨어뜨린 재료';
  group.add(itemGroup);

  // 창고 상자: 판자를 댄 나무 상자 (위가 열려 있고, 넣은 재료가 위로 보인다)
  let crate = null;
  const pile = []; // 상자에 든 재료 { mesh, slot }
  let slotNext = 0;
  if (CRATE_AT) {
    crate = new THREE.Group();
    crate.name = '고양이 창고';
    const { w, h, d } = CRATE;
    const wood = toon(0xb98250), dark = toon(0x8a5a32), inside = toon(0x5a3a22);
    const box = (mat, bw, bh, bd, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat); m.position.set(x, y, z); addOutline(m, 0.02); crate.add(m); };
    box(wood, w, h, d, 0, h / 2, 0);
    box(inside, w - 0.08, 0.02, d - 0.08, 0, h + 0.002, 0); // 안쪽 (어두운 바닥)
    for (const y of [0.12, 0.36]) box(dark, w + 0.02, 0.07, d + 0.02, 0, y, 0); // 둘러 댄 띠 판자
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(dark, 0.07, h + 0.03, 0.07, sx * (w / 2 - 0.02), (h + 0.03) / 2, sz * (d / 2 - 0.02)); // 모서리 기둥
    crate.position.set(CRATE_AT.x, 0, CRATE_AT.z);
    crate.rotation.y = CRATE_AT.rot;
    group.add(crate);
    // 상자 위 재료 자리 (4 × 3 칸, 상자 기준)
    const slotPos = (k) => {
      const lx = ((k % 4) - 1.5) * CRATE.w * 0.22, lz = ((Math.floor(k / 4) % 3) - 1) * CRATE.d * 0.27;
      const c = Math.cos(CRATE_AT.rot), s = Math.sin(CRATE_AT.rot);
      return V(CRATE_AT.x + lx * c + lz * s, CRATE.h - 0.02, CRATE_AT.z - lx * s + lz * c);
    };
    // 바구니를 비운다: 재료가 하나씩 고양이 손에서 상자 안으로 포물선을 그리며 들어간다
    unloadInto = (cat) => {
      const { char } = cat;
      cat.bag.forEach((f, k) => {
        const slot = slotNext++ % PILE_MAX;
        const old = pile.findIndex((p) => p.slot === slot);
        if (old >= 0) { pile[old].mesh.parent?.remove(pile[old].mesh); pile.splice(old, 1); } // 오래된 것은 치운다 (쓴 셈)
        const it = spawn(null, f, V(char.x, 1.0, char.z), slotPos(slot), 0.45 + k * 0.08, 0.5);
        it.mesh.scale.setScalar(0.85);
        it.stay = true; // 상자 안에 남는다
        pile.push({ mesh: it.mesh, slot });
      });
      cat.bag.length = 0;
    };
  } else unloadInto = (cat) => { cat.bag.length = 0; };

  const cats = CATS.map((def) => {
    const char = makeCat(def);
    let at = ringPoint(def.angle, 5);
    if (!standable(at.x, at.z)) at = ringPoint(def.angle, 3.6);
    char.setPose(at.x, at.z, faceTo(PLAZA.x - at.x, PLAZA.z - at.z)); // 처음엔 광장 가운데를 바라본다
    char.root.rotation.y = char.targetRot;
    group.add(char.root);
    return {
      def, char,
      mode: 'idle', wait: 1 + Math.random() * 4,
      plan: null, // 가서 할 일 { kind, x, z, fx, fz, ref | item }
      job: null, // 하고 있는 일 { kind, i(몇 번째 동작), hold(붙잡는 동작 남은 초), t(이 동작 시작 뒤 지난 초), hit(그 순간이 지났나) }
      bag: [], // 바구니에 든 재료 id
      hits: [], // 최근에 잠자리채로 맞은 때 (초)
      hurtLeft: 0, angry: false, sulk: 0, from: null, // 아파하는 남은 시간 · 화났나 · 삐친 남은 시간 · 때린 자리
      walkT: 0, stuck: 0,
      look: null, lookLeft: 0, rest: 0, resume: null,
      near: new Set(), // 지금 가까이 있는 캐릭터 (나갔다 다시 와야 또 쳐다본다)
    };
  });
  let people = [];

  // 다른 고양이가 가 있거나 가려는 자리는 피한다
  const taken = (cat, p) => cats.some((o) => o !== cat && (Math.hypot(p.x - o.char.x, p.z - o.char.z) < BUMP * 1.5 || (o.plan && Math.hypot(p.x - o.plan.x, p.z - o.plan.z) < BUMP * 2)));

  // 다음 할 일 고르기: 바구니가 찼으면 창고로. 아니면 즐겨 하는 일을 더 자주, 후보 가운데 가까운 몇 곳 중 하나로 (곧게 걸어갈 수 있는 곳만)
  function choosePlan(cat) {
    const from = { x: cat.char.x, z: cat.char.z };
    if (cat.bag.length >= BAG_FULL && CRATE_AT) {
      const f = CRATE_AT.front;
      const p = { kind: 'store', x: f.x, z: f.z, fx: CRATE_AT.x, fz: CRATE_AT.z };
      if (!taken(cat, p) && clearPath(from, p)) return p;
      // 곧게 못 가면 창고 쪽으로 가까워지는 산책부터
      const toward = spotsFor('walk', from).filter((q) => standable(q.x, q.z) && clearPath(from, q))
        .sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
      if (toward) return { kind: 'walk', ...toward };
    }
    const kinds = [...KINDS, ...cat.def.likes, ...cat.def.likes];
    for (let tries = 0; tries < 4; tries++) {
      const kind = pick(kinds);
      const list = spotsFor(kind, from).filter((p) => standable(p.x, p.z) && !taken(cat, p))
        .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z)).slice(0, 6);
      while (list.length) {
        const p = list.splice(Math.floor(Math.random() * list.length), 1)[0];
        const d = Math.hypot(p.x - from.x, p.z - from.z);
        const run = Math.random() < (kind === 'walk' ? RUN_ODDS.walk : d > RUN_ODDS.farFrom ? RUN_ODDS.far : 0);
        if (d > 0.5 && clearPath(from, p)) return { kind, ...p, run };
      }
    }
    return null;
  }

  // 동작 하나 시작 (같은 동작을 잇달아 하려면 한 번 쉬었다가 다시 건다)
  function play(char, anim) {
    if (char.anim === anim) char.setAnim(ANIM.IDLE);
    char.setAnim(anim);
  }
  function startStep(cat) {
    const step = JOBS[cat.job.kind].steps[cat.job.i];
    if (step === undefined) return false;
    const [anim, lo, hi] = Array.isArray(step) ? step : [step];
    cat.job.hold = lo ? lo + Math.random() * (hi - lo) : 0;
    cat.job.t = 0;
    cat.job.hit = false;
    play(cat.char, anim);
    return true;
  }
  function startJob(cat) {
    const job = JOBS[cat.plan.kind];
    cat.mode = 'work';
    cat.job = { kind: cat.plan.kind, i: 0, hold: 0, t: 0, hit: false };
    if (job.say && Math.random() < 0.35) cat.char.say(pick(job.say), 3);
    if (!startStep(cat)) endJob(cat);
  }
  // 줍지 않은 내 재료 가운데 가장 가까운 것
  function nextItem(cat) {
    let best = null, bd = Infinity;
    for (const it of items) {
      if (it.owner !== cat || it.gone >= 0 || it.stay) continue;
      const d = Math.hypot(it.to.x - cat.char.x, it.to.z - cat.char.z);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
  // 재료 옆 설 자리: 고양이 쪽에서 먼저, 막혔으면 둘레를 돌아가며
  function standNear(cat, it) {
    const base = Math.atan2(cat.char.x - it.to.x, cat.char.z - it.to.z);
    for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
      const p = { x: it.to.x + Math.sin(base + off) * PICK_GAP, z: it.to.z + Math.cos(base + off) * PICK_GAP };
      if (!isBlocked(p.x, p.z, 0.3) && !inField(p.x, p.z)) return p;
    }
    return null;
  }
  // 일이 끝나면: 떨어뜨린 재료가 있으면 하나씩 주우러 가고, 다 주웠으면 잠깐 쉰다
  function endJob(cat) {
    cat.job = null;
    for (let it = nextItem(cat); it; it = nextItem(cat)) {
      const p = standNear(cat, it);
      if (p) {
        cat.plan = { kind: 'pick', ...p, fx: it.to.x, fz: it.to.z, item: it };
        cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0;
        return;
      }
      grab(cat, it); // 설 자리가 없으면 (나무 사이에 끼었으면) 그냥 주운 셈
    }
    cat.mode = 'idle';
    cat.plan = null;
    cat.wait = 1.5 + Math.random() * 3;
    cat.char.setAnim(ANIM.IDLE);
  }

  // 쳐다보기·아파하기가 끝나면 하던 것으로 (걷던 중이면 같은 곳으로, 일하던 중이면 하던 동작부터 다시)
  function resume(cat) {
    if (cat.resume === 'walk' && cat.plan) cat.mode = 'walk';
    else if (cat.resume === 'work' && cat.job && !(cat.job.hit && cat.job.kind === 'pick')) { cat.mode = 'work'; startStep(cat); } else endJob(cat);
  }
  // 잠자리채로 맞았다 (main.js netBonk): 때린 쪽으로 돌아보며 움찔. 짧은 시간에 자꾸 맞으면 화낸 뒤 달아난다
  function bonk(char, fromX, fromZ) {
    const cat = cats.find((c) => c.char === char);
    if (!cat) return;
    const now = char.time;
    cat.hits = cat.hits.filter((t) => now - t < ANGER.window);
    cat.hits.push(now);
    const angry = cat.hits.length >= ANGER.hits;
    if (angry) cat.hits = [];
    if (cat.mode !== 'hurt') {
      if (cat.mode !== 'look' && cat.mode !== 'flee') cat.resume = cat.mode; // 쳐다보던 중이면 그 전에 하던 것으로
      if (cat.mode === 'flee') cat.resume = 'idle';
    }
    cat.look = null;
    cat.mode = 'hurt';
    cat.angry = cat.angry || angry;
    cat.from = { x: fromX, z: fromZ };
    char.setPose(char.x, char.z, faceTo(fromX - char.x, fromZ - char.z));
    play(char, angry ? ANIM.ANGRY : ANIM.HURT);
    cat.hurtLeft = char.actLeft;
    char.say(pick(angry ? ANGRY : OUCH), angry ? 2.5 : 1.5);
  }
  // 화났다: 때린 쪽 반대로 ANGER.flee 만큼 뛰어 달아날 자리 (곧게 갈 수 있는 곳)
  function fleeSpot(cat) {
    const { char } = cat;
    const away = Math.atan2(char.x - cat.from.x, char.z - cat.from.z);
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const p = { x: char.x + Math.sin(away + off) * ANGER.flee, z: char.z + Math.cos(away + off) * ANGER.flee };
      if (standable(p.x, p.z) && clearPath(char, p)) return p;
    }
    return null;
  }

  // 쳐다볼 사람 고르기: near 안에 새로 들어온 캐릭터 중 가장 가까운 사람
  function spot(cat) {
    let found = null, best = Infinity;
    for (const p of people) {
      const d = Math.hypot(p.x - cat.char.x, p.z - cat.char.z);
      if (d > LOOK.far) { cat.near.delete(p); continue; }
      if (d > LOOK.near || cat.near.has(p)) continue;
      cat.near.add(p);
      if (d < best) { best = d; found = p; }
    }
    return found;
  }

  // (x, z) 로 옮기면 다른 고양이·캐릭터·창고와 너무 가까워지는가: 이미 붙어 있으면 더 다가가는 쪽만 막아, 떨어지는 걸음은 허락한다
  function bumps(cat, x, z) {
    const near = (ox, oz, min) => {
      const d = Math.hypot(x - ox, z - oz);
      return d < min && d < Math.hypot(cat.char.x - ox, cat.char.z - oz);
    };
    for (const o of cats) if (o !== cat && near(o.char.x, o.char.z, BUMP)) return true;
    for (const p of people) if (near(p.x, p.z, PERSON)) return true;
    if (CRATE_AT && near(CRATE_AT.x, CRATE_AT.z, CRATE.r + 0.3)) return true;
    return false;
  }
  // 그래도 겹쳐 있으면 서로 반씩 밀어 떼어 놓는다. 캐릭터와 겹쳤으면(다른 학생 화면에서는 고양이 자리가 달라 그 학생이 그냥 걸어 들어온다) 고양이가 비켜 선다
  function separate() {
    const shove = (c, dx, dz, push) => { const nx = c.x + dx * push, nz = c.z + dz * push; if (!isBlocked(nx, nz, 0.3)) c.setPose(nx, nz, c.targetRot); };
    for (let i = 0; i < cats.length; i++) for (let j = i + 1; j < cats.length; j++) {
      const a = cats[i].char, b = cats[j].char;
      let dx = b.x - a.x, dz = b.z - a.z;
      let d = Math.hypot(dx, dz);
      if (d >= BUMP) continue;
      if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
      shove(a, -dx / d, -dz / d, (BUMP - d) / 2);
      shove(b, dx / d, dz / d, (BUMP - d) / 2);
    }
    for (const { char: c } of cats) for (const p of people) {
      let dx = c.x - p.x, dz = c.z - p.z;
      let d = Math.hypot(dx, dz);
      if (d >= PERSON) continue;
      if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
      shove(c, dx / d, dz / d, PERSON - d);
    }
  }

  // 한 걸음: 가려는 쪽이 막혔으면 조금씩 더 크게 꺾어 비켜 간다. 다 막히면 false
  function stepToward(cat, gx, gz, dist) {
    const { char } = cat;
    const dir = Math.atan2(gx - char.x, gz - char.z);
    for (const turn of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5]) {
      const a = dir + turn;
      const nx = char.x + Math.sin(a) * dist, nz = char.z + Math.cos(a) * dist;
      if (bumps(cat, nx, nz) || isBlocked(nx, nz, 0.3)) continue;
      char.setPose(nx, nz, a);
      return true;
    }
    return false;
  }

  // 떨어지는·주워지는 재료 움직이기
  function updateItems(dt) {
    for (const it of items) {
      if (it.gone >= 0) { // 주우면 쏙 작아지며 위로
        it.gone += dt;
        const s = Math.max(0, 1 - it.gone / 0.2);
        it.mesh.scale.setScalar(s);
        it.mesh.position.y += dt * 1.5;
        if (s <= 0) { itemGroup.remove(it.mesh); items.delete(it); }
        continue;
      }
      if (it.landed) continue;
      it.t = Math.min(it.dur, it.t + dt);
      const k = it.t / it.dur;
      it.mesh.position.lerpVectors(it.from, it.to, k);
      it.mesh.position.y = it.from.y + (it.to.y - it.from.y) * k * k + Math.sin(k * Math.PI) * it.arc; // 처음엔 천천히, 갈수록 빨리 떨어진다
      it.mesh.rotation.x = (1 - k) * 2.5;
      if (k >= 1) {
        it.landed = true;
        if (it.stay) items.delete(it); // 상자에 들어간 것은 더 움직이지 않는다 (pile 이 들고 있다)
      }
    }
  }

  // people: 마을에 보이는 캐릭터들 (Character: x, z 를 가진 것)
  function update(dt, list) {
    people = list;
    separate();
    updateItems(dt);
    for (const cat of cats) {
      const { char } = cat;
      cat.rest = Math.max(0, cat.rest - dt);
      cat.sulk = Math.max(0, cat.sulk - dt);
      const who = spot(cat);
      if (who && cat.mode !== 'look' && cat.mode !== 'hurt' && cat.mode !== 'flee' && cat.rest <= 0 && cat.sulk <= 0) {
        cat.resume = cat.mode; // 쳐다본 뒤 하던 일로 (걷던 중이면 같은 곳으로, 일하던 중이면 하던 동작부터 다시)
        cat.mode = 'look';
        cat.look = who;
        cat.lookLeft = LOOK.secs;
        char.setAnim(ANIM.IDLE);
      }
      let headYaw = 0;
      if (cat.mode === 'hurt') {
        cat.hurtLeft -= dt;
        if (cat.hurtLeft <= 0) {
          if (cat.angry) { // 씩씩대며 달아난다 (하던 일은 그만두고, 떨어뜨린 재료는 나중에 줍는다)
            cat.angry = false;
            cat.sulk = ANGER.sulk;
            const p = fleeSpot(cat);
            cat.job = null;
            if (p) { cat.plan = { kind: 'flee', ...p, run: true }; cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0; } else endJob(cat);
          } else resume(cat);
        }
      } else if (cat.mode === 'look') {
        cat.lookLeft -= dt;
        const want = faceTo(cat.look.x - char.x, cat.look.z - char.z);
        char.targetRot = want; // 몸이 그쪽으로 천천히 돌아서고 (Character 가 부드럽게 돌림)
        headYaw = THREE.MathUtils.clamp(wrap(want - char.root.rotation.y), -HEAD_TURN, HEAD_TURN); // 몸이 덜 돈 만큼 고개를 먼저 돌린다
        if (cat.lookLeft <= 0 || !people.includes(cat.look)) {
          cat.look = null;
          cat.rest = LOOK.rest;
          resume(cat);
        }
      } else if (cat.mode === 'idle') {
        char.setAnim(ANIM.IDLE);
        cat.wait -= dt;
        if (cat.wait <= 0) {
          cat.plan = choosePlan(cat);
          if (cat.plan) { cat.mode = 'walk'; cat.walkT = 0; cat.stuck = 0; } else cat.wait = 2;
        }
      } else if (cat.mode === 'walk') {
        const { plan } = cat;
        const d = Math.hypot(plan.x - char.x, plan.z - char.z);
        const step = (plan.run ? RUN : SPEED) * dt;
        cat.walkT += dt;
        if (d <= Math.max(step, 0.08)) {
          char.setPose(plan.x, plan.z, plan.fx !== undefined ? faceTo(plan.fx - plan.x, plan.fz - plan.z) : char.targetRot);
          if (plan.kind === 'flee') { char.say(pick(SULK), 2.5); endJob(cat); } else if (plan.kind === 'walk') { if (Math.random() < 0.25) char.say(pick(JOBS.walk.say), 3); endJob(cat); } else startJob(cat);
        } else if (stepToward(cat, plan.x, plan.z, Math.min(step, d))) {
          cat.stuck = 0;
          char.setAnim(plan.run ? ANIM.RUN : ANIM.WALK);
        } else {
          char.setAnim(ANIM.IDLE);
          cat.stuck += dt;
        }
        if (cat.mode === 'walk' && (cat.stuck > STUCK || cat.walkT > WALK_MAX)) { // 막혔으면 그만두고 다른 일을 고른다 (주우러 가던 재료는 주운 셈)
          if (plan.kind === 'pick') grab(cat, plan.item);
          endJob(cat);
        }
      } else if (cat.mode === 'work') {
        const { plan, job } = cat;
        const def = JOBS[job.kind];
        char.targetRot = faceTo(plan.fx - char.x, plan.fz - char.z);
        job.t += dt;
        if (def.hit && !job.hit && job.t >= def.hit[0]) { job.hit = true; def.hit[1](cat, job.i); }
        if (job.hold > 0) job.hold -= dt; // 붙잡는 동작 (낚시 입질 기다리기)
        if (job.hold <= 0 && (char.actLeft <= 0 || job.hold < 0)) {
          def.after?.(cat, job.i);
          job.i++;
          if (!startStep(cat)) endJob(cat);
        }
      }
      // 지난 장면에 더한 고개 돌림을 먼저 빼 둔다: 동작이 머리를 지금 값에서 목표로 서서히 옮기는 식이면, 빼지 않을 때 계속 쌓인다
      const head = char.villager.rig.head;
      head.rotation.y -= cat.headAdd ?? 0;
      char.update(dt);
      updateCatBody(char.villager.rig, char.time);
      cat.headYaw = THREE.MathUtils.lerp(cat.headYaw ?? 0, headYaw, Math.min(1, dt * 6));
      cat.headAdd = cat.headYaw;
      head.rotation.y += cat.headAdd;
    }
  }

  // 학생을 막는 것 (main.js blockers): 창고 상자
  const solids = CRATE_AT ? [{ x: CRATE_AT.x, z: CRATE_AT.z, r: CRATE.r }] : [];
  return { group, cats, update, bonk, solids, items, crate, crateAt: CRATE_AT };
}
