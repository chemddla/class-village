// 지하 던전 (규칙 · 굴 만들기 · 카드 · 보상). 설계: docs/지하_던전_설계.md
// 모두 지하 Lv 10 에서 직업을 새로 골라 시작해, 카드로 키우며 한 층씩 내려가는 끝없는 던전. 층마다 씨앗으로 굴을 새로 만든다
// 이 파일은 dungeon.js 말고는 다른 shared 파일을 불러오지 않는다 (world.js 가 길 막기에서 이 파일을 쓰게 될 것이므로, 서로 부르면 순서가 꼬인다)
//   → 몬스터 기본 레벨은 여기 적어 두고 abyss.check.js 가 world.js 와 같은지 본다 · 지하 캐릭터 능력치는 abyss-hero.js
import { RIDDLES, RIDDLE_ORDERS } from './riddles.js';
import { makeDungeon, dgOpenMask, DG_GATE_HALF } from './dungeon.js';

// lv 시작 지하 레벨 · perFloor 층마다 오르는 몬스터 레벨 · tier 구역 하나의 층 수 (마지막 층이 보스) · top 몬스터 레벨 한도 (world.js MON_TOP_LV)
// deep: 레벨 한도에 닿은 뒤 층마다 체력·공격이 느는 비율 · bossUp 보스 레벨 더하기 · bossHp 보스 체력 배수 (혼자서도 2분 안에)
// max 사람 수 · enter 입장 레벨 (몬스터 러시와 같게) · pick 카드 고르는 시간(초) · skillEvery 스킬 카드가 나오는 지하 레벨 간격 · job2 2차 전직 카드가 나오는 지하 레벨
// relic 스킬 카드에 유물이 섞일 확률 · upChance 능력치 카드 한 장이 스킬 강화로 바뀔 확률 · up 스킬 강화 한 번 (피해 + · 쿨타임 − · 스킬마다 max 번)
// roomHeal 방을 비우면 · downHeal 내려가면 · lvHeal 레벨업하면 차는 체력 · revive 쓰러졌다 일어날 때 체력
// stairs 계단 원 반지름(m) · 한 명이라도 서 있으면 내려가기까지(초) · fake 가짜 상자 확률 · riddle 수수께끼 시간(초) · 틀리면 몬스터 배수
export const ABYSS = {
  lv: 10, perFloor: 2, tier: 5, top: 65, deep: 0.09, bossUp: 2, bossHp: 0.6,
  max: 4, enter: 10, pick: 20, skillEvery: 5, job2: 30,
  relic: 0.08, upChance: 0.4, up: { dmg: 0.2, cool: 0.1, max: 5 },
  roomHeal: 0.15, downHeal: 0.2, lvHeal: 0.15, revive: 0.3,
  stairs: { r: 3, wait: 10 }, fake: 0.15, riddle: { sec: 15, wrong: 1.5 },
  touch: 2.4, boonHeal: 0.5, // 신비한 방의 샘·제단·서재와 상자는 이만큼(m) 다가서면 받는다 · 회복의 샘이 채우는 체력
  gear: { dmg: 1.7, hurt: 0.55 }, // 지하 기본 장비: 바깥의 방어구·강화가 없는 만큼 채워 준다 (공격 배수 · 받는 피해 배수, 임시 숫자)
  open: 0, // 열어 둔 층 (이 층을 지나면 판이 끝난다). 0 이면 끝이 없다
};

// ── 자리 ── 지하 던전만 쓰는 칸 (던전 칸 DG_SLOTS 남쪽, 몬스터 러시 야영지보다 더 남쪽 빈 땅). 칸마다 너비 60m · 길이 160m, 굴은 칸 가운데(slot x, ABYSS_AT.z)에서 잰다
export const ABYSS_SLOTS = [50, 110, 170, 230, 290]; // 칸마다 가운데 x (m)
export const ABYSS_AT = { z: 550, half: 30, z0: 470, z1: 630 }; // 몬스터 러시 야영지(z 387~453) 남쪽
export const abyssSlot = (x, z) => (z > ABYSS_AT.z0 && z < ABYSS_AT.z1 ? ABYSS_SLOTS.findIndex((sx) => Math.abs(x - sx) < ABYSS_AT.half) : -1);
export const inAbyss = (x, z) => abyssSlot(x, z) >= 0;
export const abyssWorld = (slot, dx, dz) => ({ x: ABYSS_SLOTS[slot] + dx, z: ABYSS_AT.z + dz });
// 몬스터 이름: 'a' + 칸 × 100 + 차례. 위층의 늦은 소식이 아래층 몬스터에 들어가지 않게 차례는 (층 % 3) × ABYSS_MOB_MAX + 굴 안 차례
export const ABYSS_MOB_MAX = 30;
export const abyssMobId = (slot, depth, i) => `a${slot * 100 + (depth % 3) * ABYSS_MOB_MAX + i}`;
// 이름 → { slot 칸, d3 층 % 3, i 굴 안 차례 } (지하 던전 몬스터가 아니면 null)
export function abyssMobOf(id) {
  if (typeof id !== 'string' || id[0] !== 'a') return null;
  const n = Number(id.slice(1));
  if (!Number.isInteger(n) || n < 0 || n >= ABYSS_SLOTS.length * 100) return null;
  const r = n % 100;
  return r < 3 * ABYSS_MOB_MAX ? { slot: Math.floor(n / 100), d3: Math.floor(r / ABYSS_MOB_MAX), i: r % ABYSS_MOB_MAX } : null;
}
// 칸마다 지금 펼쳐진 굴과 열린 문 { D: abyssFloor 가 만든 굴, open: 열린 길목(비트) } (없으면 null: 그 칸은 온통 막힌 곳)
// 서버는 판 상태로(학급 방마다 다르므로 길을 볼 때마다), 화면은 서버가 알려 준 대로 채운다. world.js isBlocked 가 본다
export const ABYSS_NOW = ABYSS_SLOTS.map(() => null);
export function abyssBlocked(x, z, radius = 0.35) {
  const k = abyssSlot(x, z), now = k >= 0 && ABYSS_NOW[k];
  if (!now) return true;
  const D = now.D, lx = x - ABYSS_SLOTS[k], lz = z - ABYSS_AT.z;
  let inside = false;
  for (const zn of D.zones) if (Math.hypot(lx - zn.dx, lz - zn.dz) < zn.r - radius) { inside = true; break; }
  for (let g = 0; g < D.links.length; g++) {
    const L = D.links[g];
    const t = (lx - L.ax) * L.ux + (lz - L.az) * L.uz; // 길목을 따라 잰 길이
    if (t < 0 || t > L.len) continue;
    const side = Math.abs((lx - L.ax) * L.uz - (lz - L.az) * L.ux); // 길목 가운데 줄에서 옆으로 떨어진 거리
    if (side > L.half + radius + 0.6) continue;
    if (!(now.open >> g & 1) && Math.abs(t - L.gate) < DG_GATE_HALF + radius) return true; // 닫힌 돌문
    if (side < L.half - radius) inside = true;
  }
  return !inside;
}
// 층에 내려오면 서는 자리: 들머리 가운데 (첫 길목 쪽을 바라봄)
export function abyssArrive(slot, D) {
  const z0 = D.zones[0], L = D.links.find((l) => l.a === 0 || l.b === 0);
  const to = L ? D.zones[L.a === 0 ? L.b : L.a] : z0;
  return { ...abyssWorld(slot, z0.dx, z0.dz), rot: Math.atan2(to.dx - z0.dx, to.dz - z0.dz) };
}
// 처음부터 쓰러진 것으로 치는 몬스터 (수수께끼를 틀렸을 때만 나오는 것 · 가짜 상자가 변한 것: 서버가 그때 되살린다) · 열린 문
export const abyssGone = (D) => new Set(D.mobs.flatMap((m, i) => (m.more || m.fake ? [i] : [])));
export const abyssOpen = (D, dead, started) => dgOpenMask(D, dead, started);
// 몬스터 체력 배수: 정예 2배 · 보스는 bossHp · 깊은 곳 power · 사람 수
export const abyssMobHp = (D, i) => { const m = D.mobs[i]; return D.power * (m.boss ? ABYSS.bossHp * abyssCrowd('boss', D.n) : (m.elite ? 2 : 1) * abyssCrowd('hp', D.n)); };

// ── 구역 ── 다섯 층마다 바뀐다. mobs: [종류, 기본 레벨] (그 층 레벨보다 기본 레벨이 높은 종류는 안 나온다: monsterStats 는 레벨을 낮춰도 거의 안 약해진다)
// boss: 싸움터 장치 없이 싸울 수 있는 필드보스 [종류, 기본 레벨] · traps: 기믹 방에 쓰는 것 (dungeon-traps.js 의 trap · 'mud' 는 진흙 바닥)
export const ABYSS_TIERS = [
  { key: 'soil', name: '들판 밑 흙굴', traps: [],
    mobs: [['nalgae', 1], ['gugu', 1], ['mongdang', 2], ['ttok', 2], ['kkreyong', 2], ['banjjok', 3], ['kkakkak', 3], ['haak', 4]],
    boss: [['chul', 15]] },
  { key: 'root', name: '뿌리 굴', traps: ['torch'],
    mobs: [['dotori', 20], ['gosum', 21], ['beoseot', 22], ['ikki', 23], ['gaeguri', 24], ['bueong', 25], ['bandi', 27], ['saseum', 28], ['neukdae', 29]],
    boss: [['daram', 25], ['mulgam', 25], ['udu', 30]] },
  { key: 'pool', name: '물 고인 굴', traps: ['mud'],
    mobs: [['somgeum', 30], ['ureong', 31], ['mulpul', 32], ['gamul', 33], ['waegari', 34], ['meok', 35], ['jangeo', 37], ['geobuk', 38], ['geomi', 39]],
    boss: [['dukkeobi', 35], ['manyeon', 40]] },
  { key: 'tomb', name: '모래 무덤', traps: ['crack', 'rocks'],
    mobs: [['yeou', 40], ['jeongal', 41], ['seonin', 42], ['ttat', 43], ['domabaem', 44], ['sapo', 45], ['doksuri', 46], ['sanyang', 47], ['kobeura', 47], ['soettong', 48], ['jakal', 49], ['mira', 50]],
    boss: [['sorage', 42], ['julja', 45]] },
];
const TRAPS = {
  torch: { kind: 'torch' },
  crack: { kind: 'crack', still: 2, sink: 1, slow: 1.5 },
  rocks: { kind: 'rocks', every: 5, warn: 1.5, n: 3, r: 1.7, mul: 0.6, stun: 2 },
};

export const abyssTierNo = (depth) => Math.floor((depth - 1) / ABYSS.tier); // 0부터. 21층부터는 4, 5 … (보상이 계속 는다)
export const abyssTier = (depth) => ABYSS_TIERS[abyssTierNo(depth) % ABYSS_TIERS.length];
export const abyssLoop = (depth) => Math.floor(abyssTierNo(depth) / ABYSS_TIERS.length); // 구역 넷을 다 돈 횟수 ('더 깊은 곳')
export const abyssBossFloor = (depth) => depth % ABYSS.tier === 0;
// 그 층 몬스터 레벨: 1층 Lv 10, 층마다 +2 (들판 ~18 · 숲 20~28 · 늪 30~38 · 사막 40~48), 한도 55
export const abyssMobLv = (depth) => Math.min(ABYSS.top, ABYSS.lv + ABYSS.perFloor * (depth - 1));
// 레벨 한도에 닿은 뒤의 체력·공격 배수 (층마다 +9%)
export const abyssPower = (depth) => (1 + ABYSS.deep) ** Math.max(0, Math.ceil((ABYSS.lv + ABYSS.perFloor * (depth - 1) - ABYSS.top) / ABYSS.perFloor));

// ── 사람 수 ── count 방마다 몬스터 수 · hp 몬스터 체력 · boss 보스 체력 (일반 던전 dgCrowd 보다 세다: 쓰러져도 방을 비우면 다시 일어나므로)
// 한 층 몬스터가 ABYSS_MOB_MAX 를 넘지 않게 수는 2배까지만, 나머지는 체력으로
export const ABYSS_CROWD = { count: [1, 1.4, 1.7, 2], hp: [1, 1.6, 2.4, 3.2], boss: [1, 2.4, 4.2, 6] };
export const abyssCrowd = (key, n) => ABYSS_CROWD[key][Math.max(1, Math.min(ABYSS.max, n || 1)) - 1];

// ── 지하 경험치 ── 점수로 센다: 보통 1 · 정예 3 · 보스 10 (사람이 늘어 마릿수가 는 만큼 보통 몬스터 점수를 나눠 레벨 빠르기는 같게)
export const ABYSS_POINTS = { mob: 1, elite: 3, boss: 10 };
export const abyssPoints = (mob, n = 1) => (mob.boss ? ABYSS_POINTS.boss : mob.elite ? ABYSS_POINTS.elite : ABYSS_POINTS.mob / abyssCrowd('count', n));
// 레벨업에 필요한 점수: 1구역 4점, 구역마다 +1 (깊어질수록 레벨이 몬스터를 못 따라가고, 그 틈을 카드가 메운다)
export const abyssNeed = (depth) => 4 + abyssTierNo(depth);
// 그 지하 레벨이 되면 쌓이는 카드 고르기: 늘 능력치 한 장 · Lv 30 은 2차 전직 · 그 밖의 5의 배수는 스킬
export const abyssPicksAt = (lv) => ['stat', ...(lv === ABYSS.job2 ? ['job2'] : lv % ABYSS.skillEvery === 0 ? ['skill'] : [])];

// ── 씨앗 난수 ── (forest.js seeded 와 같은 식)
export function abyssRand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const abyssSeed = (seed, depth) => (Math.imul(seed ^ 0x9e3779b9, 2654435761) ^ Math.imul(depth, 0x85ebca6b)) >>> 0; // 판 씨앗 ⊕ 층
const pickOne = (rand, list) => list[Math.floor(rand() * list.length)];
const shuffle = (rand, list) => list.map((x) => [rand(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

// ── 굴 만들기 ──
// 방이 놓일 수 있는 자리: 가로 3 × 세로 4 (칸 가운데에서). 자리 번호 = 줄 × 3 + 칸
export const ABYSS_GRID = { cols: [-19, 0, 19], rows: [57, 19, -19, -57], r: 7.5, bossR: 12 };
const CELLS = ABYSS_GRID.cols.length * ABYSS_GRID.rows.length;
const colOf = (c) => c % 3;
const rowOf = (c) => Math.floor(c / 3);
const nextTo = (c) => [colOf(c) > 0 && c - 1, colOf(c) < 2 && c + 1, c - 3, c + 3].filter((n) => n !== false && n >= 0 && n < CELLS);
export const ABYSS_BOONS = {
  heal: { name: '회복의 샘', desc: '살아 있는 친구 모두 체력 50% 회복 · 기력 가득' },
  stat: { name: '힘의 제단', desc: '무작위 능력치 카드 하나를 모두에게' },
  levelup: { name: '지혜의 서재', desc: '바로 레벨업' },
};

// 방 자리 고르기: 들머리에서 나무 모양으로 뻗고, 가장 먼 잎이 끝 방(계단 · 보스). 끝 방은 들머리에서 방 하나 넘게 떨어져 있다
// 보스 방은 커서(bossR) 가운데 칸에만 놓고 그 줄의 양옆은 비운다
function layout(rand, count, boss) {
  for (let tries = 0; tries < 400; tries++) {
    const start = Math.floor(rand() * CELLS);
    const cells = [start], parent = { [start]: -1 }, far = { [start]: 0 };
    while (cells.length < count) {
      const opts = cells.flatMap((a) => nextTo(a).filter((b) => !(b in parent)).map((b) => [a, b]));
      const [a, b] = pickOne(rand, opts);
      parent[b] = a; far[b] = far[a] + 1; cells.push(b);
    }
    const leaves = cells.filter((c) => c !== start && !cells.some((x) => parent[x] === c));
    const most = Math.max(...leaves.map((c) => far[c]));
    if (most < 2) continue;
    const end = pickOne(rand, leaves.filter((c) => far[c] === most));
    if (boss && (colOf(end) !== 1 || cells.some((c) => c !== end && rowOf(c) === rowOf(end)))) continue;
    return { cells, parent, far, start, end };
  }
  // 못 찾으면 (거의 없음) 가운데 칸을 따라 한 줄
  const cells = [1, 4, 7, 10].slice(0, Math.min(4, count));
  return { cells, parent: Object.fromEntries(cells.map((c, i) => [c, i ? cells[i - 1] : -1])), far: Object.fromEntries(cells.map((c, i) => [c, i])), start: cells[0], end: cells.at(-1) };
}
// 그 층에 나오는 몬스터 종류: 구역 것 가운데 기본 레벨이 그 층 레벨 이하인 것. 셋이 안 되면 앞 구역의 센 것으로 채운다 (윗굴에서 따라 내려온 것)
export function abyssKinds(depth) {
  const lv = abyssMobLv(depth), no = abyssTierNo(depth);
  const own = abyssTier(depth).mobs.filter(([, base]) => base <= lv).map(([k]) => k);
  if (own.length >= 3 || !no) return own;
  const prev = ABYSS_TIERS[(no - 1) % ABYSS_TIERS.length].mobs.filter(([, base]) => base <= lv).map(([k]) => k);
  return [...own, ...prev.slice(-(3 - own.length))];
}
// 방 안 몬스터 자리: 여섯까지는 한 바퀴, 넘으면 안쪽 바퀴(넷까지)와 바깥 바퀴
function ring(n, turn) {
  const inner = n > 6 ? Math.min(4, n - 6) : 0;
  return Array.from({ length: n }, (_, i) => {
    const [k, m, r] = i < inner ? [i, inner, 2.1] : [i - inner, n - inner, n > 6 ? 5 : 3.6];
    const a = turn + (k / m) * Math.PI * 2;
    return [Math.round(Math.sin(a) * r * 10) / 10, Math.round(Math.cos(a) * r * 10) / 10];
  });
}

// 층 하나의 굴: 던전 정의와 같은 모양 (zones · links · mobs · zoneMobs … makeDungeon) + 지하 던전 것
//   depth 층 · tier 구역 · mobLv 몬스터 레벨 · power 체력·공격 배수 · n 사람 수
//   rooms: 구역마다 종류 'start' 들머리 · 'fight' 보통 방 · 'elite' 정예 방(비우면 상자) · 'shrine' 신비한 방 · 'stairs' 계단 방 · 'boss' 보스 방 (끝 방은 늘 마지막 구역)
//   riddle: 수수께끼 석상이 있는 보통 방 (구역 번호, 없으면 -1) · quiz: { no 문제 번호(shared/riddles.js RIDDLES), order 답 섞는 차례(RIDDLE_ORDERS) }
//   mobs[i].more: 수수께끼를 틀렸을 때만 나오는 몬스터 (맞히면 처음부터 쓰러진 것으로 친다)
//   정예 방 zones[g].chest: { fake 가짜 상자인가, boon 진짜면 나오는 것 } · mobs[i].fake: 가짜 상자가 변한 정예 (상자를 열 때만 나온다)
// 문: 길목마다 들머리 쪽 방을 비우면 열린다 (몬스터 없는 방은 출발하면 바로). 같은 씨앗 · 층 · 사람 수면 언제나 같은 굴
export function abyssFloor(seed, depth, n = 1) {
  const rand = abyssRand(abyssSeed(seed, depth));
  const tier = abyssTier(depth), boss = abyssBossFloor(depth), lv = abyssMobLv(depth);
  const L = layout(rand, boss ? 4 : 4 + Math.floor(rand() * 3), boss);
  const order = [L.start, ...L.cells.filter((c) => c !== L.start && c !== L.end), L.end]; // 구역 차례: 들머리 · 사이 방들 · 끝 방
  const zi = (c) => order.indexOf(c);
  // 사이 방 종류: 신비한 방 하나 · 나머지는 보통 방 (둘 넘게 남으면 절반은 하나가 정예 방)
  // 끝 방 바로 앞 방은 늘 싸우는 방이다 (몬스터 없는 방만 지나 계단에 닿는 층이 없게)
  const mid = shuffle(rand, order.slice(1, -1));
  const rooms = Object.fromEntries(order.map((c) => [c, 'fight']));
  rooms[L.start] = 'start';
  rooms[L.end] = boss ? 'boss' : 'stairs';
  const shrine = mid.find((c) => c !== L.parent[L.end]);
  rooms[shrine] = 'shrine';
  const rest = mid.filter((c) => c !== shrine);
  if (!boss && rest.length >= 2 && rand() < 0.5) rooms[rest.at(-1)] = 'elite';
  const fights = rest.filter((c) => rooms[c] === 'fight');
  const riddle = boss ? -1 : fights[0];
  // 기믹 방: 구역의 기믹 하나 (절반의 층에만). 21층부터('더 깊은 곳')는 늘 나오고, 방이 남으면 다른 기믹 방이 하나 더 (흙굴에도 나온다)
  const deep = abyssLoop(depth) > 0, pool = Object.keys(TRAPS);
  const trapRoom = (tier.traps.length || deep) && fights.length > (boss ? 0 : 1) && (deep || rand() < 0.5) ? fights.at(-1) : -1;
  const trap = trapRoom >= 0 ? pickOne(rand, tier.traps.length ? tier.traps : pool) : '';
  const trapRoom2 = deep && trapRoom >= 0 && fights.length > (boss ? 1 : 2) ? fights.at(-2) : -1;
  const trap2 = trapRoom2 >= 0 ? pickOne(rand, pool.filter((t) => t !== trap)) : '';
  const kinds = abyssKinds(depth);
  const bossKind = boss ? pickOne(rand, tier.boss.filter(([, base]) => base <= lv + ABYSS.bossUp))[0] : '';
  const tags = []; // makeDungeon 의 mobs 와 같은 차례
  const zones = order.map((c) => {
    const kind = rooms[c], at = { dx: ABYSS_GRID.cols[colOf(c)], dz: ABYSS_GRID.rows[rowOf(c)] };
    const zone = (name, r, mobs, more = {}) => ({ name, ...at, r, room: kind, mobs, ...more });
    if (kind === 'start') return zone('들머리', ABYSS_GRID.r, []);
    if (kind === 'stairs') return zone('계단 방', ABYSS_GRID.r, []);
    if (kind === 'shrine') { const boon = pickOne(rand, Object.keys(ABYSS_BOONS)); return zone(ABYSS_BOONS[boon].name, ABYSS_GRID.r, [], { boon }); }
    if (kind === 'boss') { tags.push(''); return zone('보스 방', ABYSS_GRID.bossR, [[0, 0, 0, [bossKind, ABYSS.bossUp, 'boss']]]); }
    const two = shuffle(rand, kinds).slice(0, 2); // 방마다 두 종류를 섞는다
    const count = kind === 'elite' ? 2 : 3 + (rand() < 0.5 ? 1 : 0);
    const base = Math.round(count * abyssCrowd('count', n));
    const more = c === riddle ? Math.ceil(base * (ABYSS.riddle.wrong - 1)) : 0;
    const spots = ring(base + more + (kind === 'elite' ? 1 : 0), rand() * Math.PI * 2);
    const mobs = [];
    if (kind === 'elite') { const [x, z] = spots.pop(); mobs.push([x, z, 1.1, [two[0], 0, 'elite']]); tags.push(''); }
    spots.forEach(([x, z], i) => { mobs.push([x, z, 1.2, [two[i % two.length], 0]]); tags.push(i >= base ? 'more' : ''); });
    if (kind !== 'elite') return zone('굴 방', ABYSS_GRID.r, mobs, c === trapRoom && TRAPS[trap] ? { trap: TRAPS[trap] } : c === trapRoom2 ? { trap: TRAPS[trap2] } : {});
    // 정예 방: 비우면 가운데에 상자. 가짜 상자면 정예로 변한다 (그 정예는 맨 끝 차례)
    const chest = { fake: rand() < ABYSS.fake, boon: pickOne(rand, Object.keys(ABYSS_BOONS)) };
    mobs.push([0, 0, 1.1, [two[1] ?? two[0], 0, 'elite']]); tags.push('fake');
    return zone('정예 방', ABYSS_GRID.r, mobs, { chest });
  });
  // 길목: 나무의 가지마다 하나 + 가끔 고리 하나 (끝 방은 늘 길이 하나)
  const links = L.cells.filter((c) => c !== L.start).map((c) => [zi(L.parent[c]), zi(c), { need: [zi(L.parent[c])] }]);
  if (!boss && rand() < 0.35) {
    const loops = L.cells.flatMap((a) => nextTo(a).filter((b) => b > a && L.cells.includes(b) && L.parent[a] !== b && L.parent[b] !== a && a !== L.end && b !== L.end).map((b) => [a, b]));
    if (loops.length) { const [a, b] = pickOne(rand, loops); const [near, far] = L.far[a] <= L.far[b] ? [a, b] : [b, a]; links.push([zi(near), zi(far), { need: [zi(near)] }]); }
  }
  const mudAt = trap === 'mud' ? zones[zi(trapRoom)] : null;
  const D = makeDungeon(-1, {
    key: 'abyss', name: `지하 ${depth}층`, bossName: '', out: '광장', lv: [lv], rock: true, door: '돌문이 열렸어요!', zones, links,
    // 진흙 방: 방의 3분의 2가 진흙, 마른 둔덕 둘
    ...(mudAt ? { mud: [[mudAt.dx, mudAt.dz, mudAt.r]], dry: [[mudAt.dx - 3, mudAt.dz + 2, 2.6], [mudAt.dx + 3.2, mudAt.dz - 2.4, 2.6]] } : {}),
  });
  D.mobs.forEach((m, i) => { m.more = tags[i] === 'more'; m.fake = tags[i] === 'fake'; });
  const quizRand = abyssRand(seed ^ 0x51ed270b); // 판마다 문제 차례를 하나 정하고 층마다 다음 것 (한 판 안에서 겹치지 않는다)
  const quiz = riddle >= 0 ? { no: (Math.floor(quizRand() * RIDDLES.length) + depth * 7) % RIDDLES.length, order: Math.floor(rand() * RIDDLE_ORDERS.length) } : null;
  return {
    ...D, exit: null, exitPillars: [], // 나가는 포탈 없음 (ESC 메뉴로 나간다)
    depth, n, tier, loop: abyssLoop(depth), mobLv: lv, power: abyssPower(depth),
    rooms: zones.map((z) => z.room), stairs: zones.length - 1, riddle: riddle >= 0 ? zi(riddle) : -1, quiz, bossKind: boss ? bossKind : '',
  };
}

// ── 카드 ──
// 능력치 카드: 여러 번 고르면 곱해서(치명타는 더해서) 쌓인다. 효과 풀이는 abyss-hero.js abyssHero
export const ABYSS_STATS = [
  { id: 'atk', name: '공격력', desc: '주는 피해 +12%', dmg: 1.12 },
  { id: 'hp', name: '최대 체력', desc: '최대 체력 +15% (늘어난 만큼 회복)', hp: 1.15 },
  { id: 'def', name: '방어력', desc: '받는 피해 -8%', hurt: 0.92 },
  { id: 'aspd', name: '공격 속도', desc: '보통 공격 빠르기 +8%', aspd: 1.08 }, // 화면: main.js songTempo 에 곱한다 (가락의 공격 속도와 같은 자리)
  { id: 'move', name: '이동 속도', desc: '걷고 달리는 빠르기 +6%', move: 1.06 },
  { id: 'mp', name: '기력', desc: '최대 기력 +20% · 기력 회복 +10%', mp: 1.2, mpRegen: 1.1 },
  { id: 'crit', name: '치명타', desc: '치명타 확률 +4%', crit: 0.04 },
  { id: 'potion', name: '회복 물약', desc: '지금 체력 40% 회복', heal: 0.4 },
];
export const ABYSS_MOVE_MAX = 1.5; // 이동 속도 카드는 처음의 1.5배까지
// 유물: 그 판에서만 쓰는 특별한 효과 (한 판에 하나씩만)
export const ABYSS_RELICS = [
  { id: 'breath', name: '두 번째 숨', desc: '쓰러질 피해를 받으면 한 번, 체력 30%로 버텨요' },
  { id: 'fang', name: '흡혈 이빨', desc: '준 피해의 3%만큼 체력을 회복해요', leech: 0.03 },
  { id: 'thorn', name: '가시 갑옷', desc: '맞으면 때린 몬스터에게 받은 피해의 30%를 돌려줘요', thorn: 0.3 },
  { id: 'lamp', name: '반딧불 등불', desc: '층에 내려오면 계단 방이 지도에 바로 보여요' },
  { id: 'coin', name: '행운의 동전', desc: '상자와 신비한 방 효과를 두 번 받아요' },
];
// 카드 세 장 뽑기 (서버가 뽑는다). type: 'stat' 레벨업 · 'skill' 스킬 · 'job2' 2차 전직
// st: { pool 아직 안 배운 스킬 id 들 · ups { 스킬 id: 강화한 횟수 } (배운 액티브만) · relics 가진 유물 id 들 · job2s 고를 수 있는 2차 갈래 }
// 카드: { t: 'stat' | 'up' | 'skill' | 'relic' | 'job2', id, big? (두 배짜리 능력치) }
export function abyssCards(rand, type, st = {}) {
  const ups = shuffle(rand, Object.keys(st.ups ?? {}).filter((k) => st.ups[k] < ABYSS.up.max));
  const stats = (big) => shuffle(rand, ABYSS_STATS.filter((s) => !s.soon)).slice(0, 3).map((s) => ({ t: 'stat', id: s.id, ...(big ? { big: true } : {}) }));
  if (type === 'job2' && st.job2s?.length) return st.job2s.map((id) => ({ t: 'job2', id }));
  if (type !== 'stat') {
    const cards = shuffle(rand, st.pool ?? []).slice(0, 3).map((id) => ({ t: 'skill', id }));
    const relics = ABYSS_RELICS.filter((r) => !(st.relics ?? []).includes(r.id));
    if (relics.length && rand() < ABYSS.relic) cards[cards.length < 3 ? cards.length : Math.floor(rand() * 3)] = { t: 'relic', id: pickOne(rand, relics).id };
    if (cards.length) return cards;
    // 배울 스킬이 없으면 스킬 강화 (모자란 자리는 두 배짜리 능력치)
    const out = ups.slice(0, 3).map((id) => ({ t: 'up', id }));
    return [...out, ...stats(true).filter((c) => c.id !== 'potion').slice(0, 3 - out.length)];
  }
  const cards = stats(false);
  if (ups.length && rand() < ABYSS.upChance) cards[Math.floor(rand() * 3)] = { t: 'up', id: ups[0] };
  return cards;
}

// ── 보상 ── 끝까지 지난 층마다 (계단으로 내려갔거나 보스를 잡은 층). 몬스터는 바깥 경험치·부산물을 주지 않는다
// 돈: 층마다 floor 원 × 구역 번호, 보스 층은 boss 원 × 구역 번호를 더 · 경험치: 내 바깥 레벨 몬스터 mobs 마리 몫 (보스 층은 bossMobs 를 더)
export const ABYSS_PAY = { floor: 40, boss: 200, mobs: 3, bossMobs: 10, full: 300 }; // full: 가방이 꽉 차 보스 상자를 못 받을 때 대신 주는 돈 (× 상자 등급)
export function abyssPay(depth) {
  const k = abyssTierNo(depth) + 1, b = abyssBossFloor(depth);
  return { money: (ABYSS_PAY.floor + (b ? ABYSS_PAY.boss : 0)) * k, mobs: ABYSS_PAY.mobs + (b ? ABYSS_PAY.bossMobs : 0) };
}
// 하루 한도: 오늘 보상받은 가장 깊은 층(paid)을 넘어선 층 몫만. done = 이번 판에 끝까지 지난 층 수
export function abyssReward(done, paid = 0) {
  const sum = { money: 0, mobs: 0, from: Math.max(0, paid) + 1, to: done };
  for (let f = sum.from; f <= done; f++) { const p = abyssPay(f); sum.money += p.money; sum.mobs += p.mobs; }
  return sum;
}
// 오늘 보상받은 가장 깊은 층 (계정 저장 ab: { d 날짜, f 층 }). 날이 바뀌었으면 0부터
export function abyssDay(ab, day) {
  const f = Math.floor(Number(ab?.f));
  return ab?.d === day && f >= 1 && f <= 9999 ? { d: day, f } : { d: day, f: 0 };
}
// 반 순위표: [{ name, best 가장 깊이 간 층, at 세운 때 }…] → 깊은 층부터, 같으면 먼저 세운 학생부터 top 명
// 주간 순위도 같은 셈 (best 에 이번 주 기록을 넣어 부른다)
export const abyssRank = (rows, top = 10) => rows.filter((a) => a.best > 0).sort((a, b) => b.best - a.best || (a.at || Infinity) - (b.at || Infinity)).slice(0, top);
// 보스 상자: 그 층 보스를 오늘 처음 잡으면 선물 상자 등급(shared/loot.js GIFT_REWARDS 차례) 물건 하나. 21층부터는 없다
export const ABYSS_BOX = { 5: 0, 10: 1, 15: 2, 20: 3 };
// 기록 칭호 (가장 깊이 간 층, st 의 abyssBest): shared/title.js 에 같은 이름으로 들어 있다
export const ABYSS_TITLES = [[5, '굴 탐험가'], [10, '깊은 굴 탐험가'], [20, '땅속 끝을 본 사람']];
