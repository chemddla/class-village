// 들판 던전 · 애기곰의 숲길 (규칙 · 맵). 화면(client/src/dungeon.js)과 서버(server/dungeon.js)가 함께 쓴다
// 설계: docs/애기곰_던전_설계.md
// 이 파일은 다른 shared 파일을 불러오지 않는다 (world.js 가 isBlocked 에서 이 파일을 쓰므로, 서로 부르면 순서가 꼬인다)
//
// ── 규칙 (1단계: 길과 구역) ──
// 1. 들판 북동쪽 끝 숲 가장자리의 '애기곰의 숲길' 포탈(DG_GATE)로 들어가면 던전 0구역(입구)에 선다
// 2. 길은 한 갈래: 0 입구 → 1 숲길 → 2 버섯 골짜기 → 3 개울가 → 4 꿀나무 언덕 → 5 곰굴. 구역은 둥근 빈터, 구역 사이는 좁은 길목
// 3. 길목 가운데는 가시덤불(문)로 막혀 있다. 문 g 는 g 구역과 g+1 구역 사이. 0번 문(입구 → 1구역)은 늘 열려 있고,
//    g 구역(1~4)의 몬스터를 모두 쓰러뜨리면 g 번 문이 열린다 (앞 구역부터 차례로)
// 4. 던전 몬스터는 다시 나타나지 않는다 (한 판에 한 번). 모두 공격형
// 5. 던전 안에 아무도 없으면 판이 끝나 처음 모습(몬스터 모두 살아 있음 · 문 닫힘)으로 돌아간다
// 6. 던전에서 쓰러지면 0구역(입구)에서 일어난다. 0구역의 포탈로 언제든 들판에 나간다
// 7. 난이도 네 가지 (DG_DIFFS): 들어갈 때 고른다. 내 레벨이 난이도의 입장 레벨(5·10·15·20) 이상이어야 한다
//    몬스터 레벨 = 입장 레벨 + 몬스터마다 정한 더하기 (구역이 깊을수록 높다: 쉬움 Lv5~9 · 보통 10~14 · 어려움 15~19 · 매우 어려움 20~24)
// 8. 칸(DG_SLOTS)마다 판이 하나. 같은 난이도로 누가 탐험 중인 칸이 있으면 그 칸에 함께, 없으면 빈 칸을 새로 맡는다 (칸이 다 차면 못 들어감)
// 2단계부터: 파티 입장 · 시간 한도 · 출발 · 보스 애기곰 (설계 문서 6장)
//
// 좌표: 던전 칸(DG_SLOTS)마다 같은 모양을 x 만 옮겨 놓는다. 구역·몬스터 자리는 칸 가운데(slot x, DG.z)에서 잰 값
// 들판(inField: z > 134)과 z 범위가 같아 던전 안도 '들판'으로 친다 (파티·들판 걸음 퀘스트가 그대로 된다). 들판 숲은 x 101m 안쪽이라 겹치지 않는다

export const DG = { z: 224, half: 30, name: '애기곰의 숲길' }; // 칸 가운데 z · 칸 반폭(x, m: 이 안이면 그 칸) · 이름
export const DG_SLOTS = [170, 230, 290]; // 칸마다 가운데 x (m). 1단계는 0번 칸만 쓴다 (경주장은 z 132 북쪽이라 겹치지 않는다)
export const DG_LONG = { z0: 140, z1: 300 }; // 던전 칸이 차지하는 z 범위 (cm int16 이라 327m 안쪽)
export const DG_PATH = 2.1; // 길목 반폭 (m)
export const DG_GATE_HALF = 0.5; // 가시덤불 두께의 반 (m): 닫혀 있으면 이 안은 지나갈 수 없다

// 난이도: 이름 · 표시 · 입장 레벨 (몬스터 레벨의 바탕)
export const DG_DIFFS = [
  { name: '쉬움', icon: '🌱', lv: 5 },
  { name: '보통', icon: '🌿', lv: 10 },
  { name: '어려움', icon: '🔥', lv: 15 },
  { name: '매우 어려움', icon: '💀', lv: 20 },
];
export const dgDiffOk = (d) => Number.isInteger(d) && d >= 0 && d < DG_DIFFS.length;

// 구역: 가운데(dx, dz: 칸 가운데에서) · 반지름 r · 몬스터 무리 [dx, dz(구역 가운데에서), 도는 반지름, [종류, 레벨 더하기], [종류, 레벨 더하기]?]
// (들판 FIELD_MONSTERS 처럼 첫째는 반지름 r, 둘째는 그 안쪽 r/2 로 빙 돈다)
export const DG_ZONES = [
  { name: '입구', dx: 0, dz: 62, r: 7, mobs: [] },
  { name: '숲길', dx: -6, dz: 38, r: 9, mobs: [
    [-3, -2, 1.6, ['kkakkak', 0]], [3, -3, 1.6, ['kkakkak', 0]], [-2, 3, 1.4, ['gugu', 0]], [3, 2, 1.4, ['gugu', 0]],
  ] },
  { name: '버섯 골짜기', dx: 7, dz: 12, r: 10, mobs: [
    [-4, -3, 1.8, ['haak', 1], ['banjjok', 2]], [4, -3, 1.8, ['haak', 1], ['banjjok', 2]], [0, 3, 1.4, ['nalgae', 1]],
  ] },
  { name: '개울가', dx: -5, dz: -15, r: 10, mobs: [
    [-4, -2, 1.8, ['mongdang', 2], ['ttok', 2]], [4, -2, 1.8, ['kkreyong', 3], ['mongdang', 3]], [0, 3, 1.4, ['banjjok', 4]],
  ] },
  { name: '꿀나무 언덕', dx: 6, dz: -40, r: 10, mobs: [
    [-5, 0, 1.6, ['kkakkak', 4], ['kkakkak', 4]], [4, -4, 1.6, ['haak', 4], ['haak', 4]], [3, 4, 1.6, ['banjjok', 4], ['banjjok', 4]],
  ] },
  { name: '곰굴', dx: -2, dz: -70, r: 12, mobs: [] }, // 보스방 (애기곰은 4단계에서)
];
export const DG_GATES = DG_ZONES.length - 1; // 문 수 (구역 사이마다 하나)

// 몬스터 한 마리씩 (칸과 상관없이 같은 차례): 구역 · 종류 · 레벨 더하기 up · 도는 가운데 dx, dz (칸 가운데에서) · 반지름 r
export const DG_MOBS = DG_ZONES.flatMap((zn, zone) => zn.mobs.flatMap(([x, z, r, ...mobs]) =>
  mobs.map(([kind, up], k) => ({ zone, kind, up, dx: zn.dx + x, dz: zn.dz + z, r: k ? r / 2 : r }))));
// 그 난이도에서 i 번 몬스터 레벨
export const dgMobLv = (i, d) => DG_DIFFS[d].lv + DG_MOBS[i].up;
// 몬스터 이름: 'd' + 칸 × 100 + 차례 (서버 monId 는 글자 하나 + 숫자 1~4자리)
export const dgMobId = (slot, i) => `d${slot * 100 + i}`;
export function dgMobOf(id) {
  if (typeof id !== 'string' || id[0] !== 'd') return null;
  const n = Number(id.slice(1));
  if (!Number.isInteger(n)) return null;
  const slot = Math.floor(n / 100);
  const i = n % 100;
  return slot < DG_SLOTS.length && DG_MOBS[i] ? { slot, i, mob: DG_MOBS[i] } : null;
}
// g 구역 몬스터 차례 목록
export const dgZoneMobs = (g) => DG_MOBS.flatMap((m, i) => (m.zone === g ? [i] : []));

// 열린 문 수: 0번 문은 늘 열림, 그 뒤로는 1구역부터 차례로 다 쓰러뜨린 구역 수만큼 (dead: 쓰러뜨린 몬스터 차례 Set)
export function dgOpenCount(dead) {
  let open = 1;
  for (let g = 1; g < DG_GATES; g++) {
    if (dgZoneMobs(g).every((i) => dead.has(i))) open++;
    else break;
  }
  return open;
}
// 칸마다 지금 열린 문 수: 서버는 판 상태로, 화면은 서버가 알려 준 대로 채운다 (isBlocked 가 본다)
export const DG_OPEN = DG_SLOTS.map(() => 1);

// ── 자리 ──
export const dgSlot = (x, z) => (z > DG_LONG.z0 && z < DG_LONG.z1 ? DG_SLOTS.findIndex((sx) => Math.abs(x - sx) < DG.half) : -1);
export const inDungeon = (x, z) => dgSlot(x, z) >= 0;
// 칸 가운데에서 잰 자리 → 월드 자리
export const dgWorld = (slot, dx, dz) => ({ x: DG_SLOTS[slot] + dx, z: DG.z + dz });

// 길목 g (g 구역 → g+1 구역): 두 구역 가운데를 잇는 선분 · 문 자리(가운데에서 잰 길이 t)
export const DG_LINKS = DG_ZONES.slice(0, -1).map((a, g) => {
  const b = DG_ZONES[g + 1];
  const len = Math.hypot(b.dx - a.dx, b.dz - a.dz);
  const ux = (b.dx - a.dx) / len;
  const uz = (b.dz - a.dz) / len;
  const gate = a.r + (len - a.r - b.r) / 2; // 두 구역 가장자리 사이 한가운데
  return { ax: a.dx, az: a.dz, ux, uz, len, gate, gx: a.dx + ux * gate, gz: a.dz + uz * gate, rot: Math.atan2(ux, uz) };
});

// 그 자리가 몇 구역 빈터 안인지 (길목이면 -1)
export function dgZoneAt(x, z) {
  const k = dgSlot(x, z);
  if (k < 0) return -1;
  const lx = x - DG_SLOTS[k];
  const lz = z - DG.z;
  return DG_ZONES.findIndex((zn) => Math.hypot(lx - zn.dx, lz - zn.dz) < zn.r);
}

// 던전 안에서 막혔는지: 구역 빈터나 길목 밖은 숲 · 닫힌 가시덤불 · 나가는 포탈 기둥
export function dungeonBlocked(x, z, radius = 0.35) {
  const k = dgSlot(x, z);
  if (k < 0) return true;
  const lx = x - DG_SLOTS[k];
  const lz = z - DG.z;
  for (const p of DG_EXIT_PILLARS) if (Math.hypot(lx - p.x, lz - p.z) < p.r + radius) return true;
  let inside = false;
  for (const zn of DG_ZONES) if (Math.hypot(lx - zn.dx, lz - zn.dz) < zn.r - radius) { inside = true; break; }
  const open = DG_OPEN[k];
  for (let g = 0; g < DG_LINKS.length; g++) {
    const L = DG_LINKS[g];
    const t = (lx - L.ax) * L.ux + (lz - L.az) * L.uz; // 길목을 따라 잰 길이
    if (t < 0 || t > L.len) continue;
    const side = Math.abs((lx - L.ax) * L.uz - (lz - L.az) * L.ux); // 길목 가운데 줄에서 옆으로 떨어진 거리
    if (side > DG_PATH + radius + 0.6) continue;
    if (g >= open && Math.abs(t - L.gate) < DG_GATE_HALF + radius) return true; // 닫힌 가시덤불
    if (side < DG_PATH - radius) inside = true;
  }
  return !inside;
}

// ── 포탈 ──
// 들어가는 곳: 들판 북동쪽 끝 숲 가장자리 (들판 가운데에서 dx, dz). 들판 가운데를 바라본다 (나오면 그쪽으로 걸어 나감)
export const DG_GATE = { name: DG.name, dx: 46, dz: -59 };
// 나가는 곳: 0구역 남쪽 끝, 던전 안쪽(-z, 1구역 쪽)을 바라봄 (칸 가운데에서)
export const DG_EXIT = { name: '들판', dx: 0, dz: DG_ZONES[0].dz + 4, rot: Math.PI };
export const DG_PORTAL = { reach: 0.7, arrive: 2.0, half: 0.85, pillar: 0.22 }; // world.js PORTAL 과 같은 값
const DG_EXIT_PILLARS = [-1, 1].map((k) => ({ x: DG_EXIT.dx + Math.cos(DG_EXIT.rot) * DG_PORTAL.half * k, z: DG_EXIT.dz - Math.sin(DG_EXIT.rot) * DG_PORTAL.half * k, r: DG_PORTAL.pillar }));
// 칸 k 의 나가는 포탈 (월드 자리, portal.js buildPortal 에 그대로 넘길 모양)
export const dgExitPortal = (k) => ({ name: DG_EXIT.name, x: DG_SLOTS[k] + DG_EXIT.dx, z: DG.z + DG_EXIT.dz, rot: DG_EXIT.rot });
// 포탈 앞 도착 자리 (그 포탈이 바라보는 쪽으로 arrive m)
export const dgArrive = (p) => ({ x: p.x + Math.sin(p.rot) * DG_PORTAL.arrive, z: p.z + Math.cos(p.rot) * DG_PORTAL.arrive, rot: p.rot });
