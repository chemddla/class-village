// 던전 (규칙 · 맵): 들판의 애기곰의 숲길 · 깊은 숲의 엄마곰의 굴. 던전들이 같은 칸(DG_SLOTS)을 함께 쓰고, 판을 열 때 그 칸에 어느 던전을 펼칠지 정한다 (DG_KIND). 화면(client/src/dungeon.js)과 서버(server/dungeon.js)가 함께 쓴다
// 설계: docs/애기곰_던전_설계.md
// 갈라지는 구조(엄마곰의 굴 · 왕악어의 연꽃 늪): docs/숲_늪_던전_구조_설계.md
// 이 파일은 forest.js·swamp.js·desert.js(world.js 를 부르지 않음) 말고는 다른 shared 파일을 불러오지 않는다 (world.js 가 isBlocked 에서 이 파일을 쓰므로, 서로 부르면 순서가 꼬인다)
import { FOREST_DG } from './forest.js';
import { SWAMP_DG } from './swamp.js';
import { DESERT_CAVE, PYRAMID, PYRAMID_DOOR } from './desert.js';
import { SPRING_CAVE, NEST_GATE } from './mountain.js';
//
// ── 규칙 (1단계: 길과 구역) ──
// 1. 들판 가운데 공터 곁의 '애기곰의 숲길' 포탈(DG_GATE)로 들어가면 던전 0구역(입구)에 선다
// 2. 애기곰의 숲길은 길이 한 갈래 (엄마곰의 굴은 갈라졌다 모이고, 연꽃 늪은 보스 섬을 도는 고리다: 던전 정의의 links): 0 입구 → 1 숲길 → 2 버섯 골짜기 → 3 개울가 → 4 꿀나무 언덕 → 5 곰굴. 구역은 둥근 빈터, 구역 사이는 좁은 길목
// 3. 길목 가운데는 가시덤불(문)로 막혀 있다. 문 g 는 g 구역과 g+1 구역 사이. 0번 문(입구 → 1구역)은 '출발!' 하면 열리고,
//    g 구역(1~4)의 몬스터를 모두 쓰러뜨리면 g 번 문이 열린다 (앞 구역부터 차례로)
// 4. 던전 몬스터는 다시 나타나지 않는다 (한 판에 한 번). 모두 공격형이고 나는 종류도 멀리 날아가지 않는다 (잡아야 넘어간다)
//    3구역 반쪽이는 정예 (DG_ELITE: 크고 체력 2배). 함께 들어간 사람 수만큼 몬스터 체력·경험치가 는다 (dgCrowd)
// 5. 던전 안에 아무도 없으면 판이 끝나 처음 모습(몬스터 모두 살아 있음 · 문 닫힘)으로 돌아간다. 시간 한도는 없다
// 6. 던전에서 쓰러지면 0구역(입구)에서 일어난다. 0구역의 포탈로 언제든 들판에 나간다 (나가면 그 판에서 빠진다. 친구가 남아 있으면 포탈에서 다시 들어갈 수 있다)
// 7. 난이도 네 가지 (DG_DIFFS): 들어갈 때 고른다. 내 레벨이 난이도의 입장 레벨(5·10·15·20) 이상이어야 한다
//    몬스터 레벨 = 입장 레벨 + 몬스터마다 정한 더하기 (구역이 깊을수록 높다: 쉬움 Lv5~9 · 보통 10~14 · 어려움 15~19 · 매우 어려움 20~24)
// 8. 칸(DG_SLOTS)마다 판이 하나, 판마다 함께하는 사람(파티)이 정해진다. 들어가면 빈 칸을 새로 맡는다 (칸이 다 차면 못 들어감)
// 9. 파티: 파티장만 들어갈 수 있다. 파티장이 고르면 파티원 모두(포탈 둘레 DG_ASK_NEAR m 안)에게 입장·거절을 묻고, 모두 수락하면 한꺼번에 들어간다
//    한 명이라도 거절하거나 DG_ASK_TIME 초가 지나면 파티장이 다시 골라야 한다. 한 판은 DG_MAX 명까지. 못 들어갔거나 나와진 파티원은 보스를 쓰러뜨리기 전까지 포탈에서 그 판에 들어갈 수 있다
// 10. 곰굴(마지막 구역)의 보스 애기곰 (DG_BOSS): 쓰러뜨리면 판을 깬 것. 곰굴을 벗어나면 보스는 제자리로 돌아가 체력이 찬다
//     보스 몸·동작·싸움은 client/src/monsters/aegom.js (맡은 화면 하나가 패턴을 고르고 다른 화면은 따라 그린다)
//
// 좌표: 던전 칸(DG_SLOTS)마다 같은 모양을 x 만 옮겨 놓는다. 구역·몬스터 자리는 칸 가운데(slot x, DG.z)에서 잰 값
// 들판(inField: z > 134)과 z 범위가 같아 던전 안도 '들판'으로 친다 (파티·들판 걸음 퀘스트가 그대로 된다). 들판 숲은 x 101m 안쪽이라 겹치지 않는다

export const DG = { z: 224, half: 30 }; // 칸 가운데 z · 칸 반폭(x, m: 이 안이면 그 칸)
export const DG_SLOTS = [170, 230, 290]; // 칸마다 가운데 x (m). 던전들이 칸을 함께 쓴다 (경주장은 z 132 북쪽이라 겹치지 않는다)
export const DG_LONG = { z0: 140, z1: 300 }; // 던전 칸이 차지하는 z 범위 (cm int16 이라 327m 안쪽)
export const DG_PATH = 2.1; // 길목 반폭 (m)
export const DG_GATE_HALF = 0.5; // 가시덤불 두께의 반 (m): 닫혀 있으면 이 안은 지나갈 수 없다

export const DG_MAX = 4; // 한 판 사람 수
export const DG_ASK_NEAR = 15; // 파티로 들어가려면 파티원 모두 포탈에서 이만큼(m) 안에 있어야 한다
export const DG_ASK_TIME = 20; // 파티원이 이만큼(초) 안에 모두 수락하지 않으면 없던 일로
export const DG_ELITE = { hp: 2, size: 1.3, xp: 2 }; // 정예 몬스터: 체력·크기·경험치 배수
// 함께 들어간 사람 수에 따른 몬스터 체력·경험치 배수 (1명 1 · 2명 1.5 · 3명 2 · 4명 2.5)
export const dgCrowd = (n) => 1 + 0.5 * (Math.max(1, Math.min(DG_MAX, n)) - 1);
// 난이도: 이름 · 표시. 입장 레벨(몬스터 레벨의 바탕)은 던전마다 다르다 (던전 정의의 lv, dgEntryLv)
export const DG_DIFFS = [
  { name: '쉬움', icon: '🌱' },
  { name: '보통', icon: '🌿' },
  { name: '어려움', icon: '🔥' },
  { name: '매우 어려움', icon: '💀' },
];
export const dgDiffOk = (d) => Number.isInteger(d) && d >= 0 && d < DG_DIFFS.length;
// 클리어 기록 (학생 저장 항목 dc, uint32): 던전마다 4비트, 깬 난이도마다 비트 하나 (docs/숲_사냥터_설계.md 3장)
//   던전 0 = 애기곰의 숲길 (비트 0~3) · 1 = 엄마곰의 굴 (4~7) · 2 = 왕악어의 연꽃 늪 (8~11) · 3 = 모래시계 굴 (12~15) · 4 = 모래 피라미드 (16~19) · 5 = 김 서린 온천 굴 (20~23). 도토리 굴(옛 1)을 없애며 엄마곰의 굴이 2 → 1 로 당겨졌다 (예전 4~11 비트는 아직 아무 데도 안 써서 옮기지 않음)
export const DC_MAX = 0xffffffff; // 저장을 읽을 때의 한도 (server/index.js): 이보다 좁으면 잘려 나가며 다른 던전까지 깬 것으로 바뀐다
export const dgClearBit = (dungeon, diff) => 1 << (dungeon * DG_DIFFS.length + diff);
export const dgCleared = (dc, dungeon, diff) => ((dc ?? 0) & dgClearBit(dungeon, diff)) !== 0;
// 깊은 숲은 애기곰의 숲길 '매우 어려움'을 깬 학생만 들어간다
export const forestOpen = (dc) => dgCleared(dc, 0, DG_DIFFS.length - 1);
// 안개 늪은 깊은 숲의 엄마곰의 굴 '매우 어려움'을 깬 학생만 들어간다 (2027-01-02: 숲 Lv20~30 → 늪 Lv30~40 으로 레벨대를 나누며, 그 앞까지는 숲과 함께 열렸다)
// 예전에 늪을 드나들며 왕악어의 연꽃 늪을 한 번이라도 깬 학생은 그대로 들어간다 (다시 잠그지 않게)
export const swampOpen = (dc) => dgCleared(dc, 1, DG_DIFFS.length - 1) || DG_DIFFS.some((_, d) => dgCleared(dc, 2, d));
// 사막은 깊은 숲의 엄마곰의 굴과 안개 늪의 왕악어의 연꽃 늪을 둘 다 '매우 어려움'으로 깬 학생만 들어간다 (2026-12-31 사용자가 정함). DESERT_READY: 사막 전체를 여닫는 스위치 (2026-12-31 테스트판에 열려고 켬)
// ⚠️ 수업 서버에 올리기 전에: 비트 4~7 에 없앤 도토리 굴의 옛 기록이 남은 학생이 있는지 확인한다 (docs/사막_사냥터_설계.md 3장)
export const DESERT_READY = true;
export const desertNeeds = (dc) => [1, 2].filter((k) => !dgCleared(dc, k, DG_DIFFS.length - 1)); // 사막에 가려면 아직 매우 어려움을 깨야 하는 던전 번호들
export const desertOpen = (dc) => DESERT_READY && !desertNeeds(dc).length;
// 눈꽃 설산은 사막의 모래시계 굴과 모래 피라미드를 둘 다 '매우 어려움'으로 깬 학생만 들어간다 (2027-01-01 사용자가 정함)
// MOUNT_READY: 설산 전체를 여닫는 스위치. 2027-01-02 에 열었다 (docs/설산_사냥터_설계.md 8장). false 로 두면 시험 서버에서 /go mount 로만 들어간다
export const MOUNT_READY = true;
export const mountNeeds = (dc) => [3, 4].filter((k) => !dgCleared(dc, k, DG_DIFFS.length - 1)); // 설산에 가려면 아직 매우 어려움을 깨야 하는 던전 번호들
export const mountOpen = (dc) => MOUNT_READY && !mountNeeds(dc).length;

// ── 던전 정의 ── 던전마다: 이름 · 보스 이름 · 난이도별 입장 레벨 lv · 나가면 가는 맵 이름 out · 들어가는 포탈 gate · 구역
// 구역: 가운데(dx, dz: 칸 가운데에서) · 반지름 r · 몬스터 무리 [dx, dz(구역 가운데에서), 도는 반지름, [종류, 레벨 더하기, 'elite'|'boss'|'cub'?], …]
// 'cub': 보스가 부르면 나오는 도우미 (처음엔 없음, 엄마곰이 부르는 애기곰). 체력은 DG_CUB 배
// (들판 FIELD_MONSTERS 처럼 첫째는 반지름 r, 둘째부터는 그 안쪽 r/2 로 빙 돈다). 마지막 구역이 보스방
// gate: 들어가는 포탈 자리 (map 'field' 면 들판 가운데에서 dx, dz · 'forest'·'swamp' 면 숲·늪 공터 FOREST_DG·SWAMP_DG 의 x, z, rot. world.js dgGateOf 가 월드 자리로)
// links: 구역을 잇는 길목 [a 구역, b 구역, { need, way, half, mud }] (없으면 앞 구역부터 한 줄로)
//   need: 출발한 뒤 이 구역들을 모두 비우면 열리는 문 · way: 샛길. 판마다 하나만 뽑혀(a 구역 번호) 처음부터 뚫려 있고 나머지는 끝까지 막힘 · 둘 다 없으면 문이 없는 길
//   half: 길목 반폭 (없으면 DG_PATH) · mud: 진흙 둑길
// water: 구역이 물 위의 섬. need 길목은 가시덤불 대신 물속에서 떠오르는 다리다 (닫혀 있으면 길 전체가 물)
// mud · dry: 진흙 땅 · 그 안의 마른 둔덕 [[dx, dz, r], …] (칸 가운데에서). 진흙에서는 학생이 느려진다 (swamp.js SWAMP_MUD_SLOW)
// blocks: 빈터 안에 부딪히는 것 { dx, dz, r, look } (칸 가운데에서 · look: 'stump' 그루터기(기본) · 'rock' 바위 · 'glass' 큰 모래시계 · 'pillar' 돌기둥 · 'mirror' 큰 거울)
// trap: 구역의 방 기믹 (client/src/dungeon-traps.js 가 화면마다 셈: 서버는 모른다). 그 구역에 산 몬스터가 있는 동안만 움직이고, 못 풀어도 던전이 막히지 않는다
//   crack 금 간 바닥 { still 초 서 있으면 금, sink 초 뒤 빠짐, slow 초 느려짐 }
//   flow 흐르는 모래 { v m/초 (+ 밖으로 · - 안으로), pads 모래시계 발판 [[dx, dz], …] (칸 가운데에서), stay 초 서면 뒤집힘, off 초 멈춤 }
//   glass 큰 모래시계 { every 초마다 뒤집힘, v } : 위에 모래가 많으면 안으로, 적으면 밖으로
//   rocks 낙석 { every 초마다 n 개, warn 초 예고, r 반지름, mul 아픔, stun 몬스터가 멍해지는 초 }
//   torch 어두운 복도 { } : 한 마리 잡을 때마다 횃불이 하나씩 켜짐
//   mirror 거울 { pads 거울 발판 [[dx, dz], …], stay 초 서면 돌아감, 모두 돌리면 방의 몬스터가 stun 초 멈춤, cool 초 뒤 다시, beams 비우면 가운데 거울로 빛이 오는 구역들 [달빛, 햇빛] }
//   sun 햇빛 { every 초마다, warn 초 예고, mul 아픔, pillars 그림자가 생기는 blocks 번호들, len 그림자 길이, pads·stay·stun 거울을 돌려놓으면 번쩍일 때 몬스터가 멈춤 }
//   ice 얼음 바닥 { pads 화로 발판 [[dx, dz, 'fire']], stay 초 서면 켜져 둘레 melt m 가 off 초 녹음 } : 방 바닥이 모두 미끄럽다 (rocks 의 ice: 바위 대신 고드름)
//   temp 온도 { at 'cold' 화로(fire)를 모두 켜면 몬스터가 stun 초 노곤 · 'hot' 김으로 흐림, 고드름(ice) 발판에 서면 clear 초 걷힘 · 'swing' every 초마다 뜨거움↔차가움, 뜨거우면 고드름·차가우면 화로를 밟으면 stun 초 노곤 }
//   wind 바람 { every 초마다, warn 초 예고, dist m 밀림 } : 동쪽으로 붊. rock 번째 blocks 뒤(동쪽)가 안전
//   gale 네 방향 바람 { every 초마다 방향이 바뀜(깃발·바닥 화살표), warn 초 예고 뒤 dist m 밀림, pillars 바람을 막아 주는 blocks 번호들, turn 예고 도중에 방향이 한 번 돎, icy 바닥이 얼음,
//     reel 가운데에서 이만큼 떨어진 동·서·남·북 얼레 발판: 바람이 불어오는 쪽에 stay 초 서면 연이 떠 몬스터가 stun 초 올려다봄 (dist 0 이면 밀리지 않음) }
//   eaves 눈처마 { every 초마다, warn 초 예고 뒤 방의 절반에 눈이 쏟아짐, mul 아픔, slow 초 느려짐 }
// den: 보스가 자는 굴 속이 있음 (애기곰 곰굴 DG_DEN) · creek: 3구역 개울 (DG_CREEK) — 둘 다 애기곰의 숲길만
export function makeDungeon(id, def) {
  const zones = def.zones;
  const mobs = zones.flatMap((zn, zone) => zn.mobs.flatMap(([x, z, r, ...list]) =>
    list.map(([kind, up, tag], k) => ({ zone, kind, up, elite: tag === 'elite', boss: tag === 'boss', cub: tag === 'cub', dx: zn.dx + x, dz: zn.dz + z, r: k ? r / 2 : r }))));
  // 길목: 두 구역 가운데를 잇는 선분 · 문 자리(가운데에서 잰 길이 t). 한 줄 던전은 g 구역 → g+1 구역 (앞 구역을 모두 비워야 열림)
  const pairs = def.links ?? zones.slice(1).map((_, g) => [g, g + 1, { need: Array.from({ length: g }, (_, k) => k + 1) }]);
  const links = pairs.map(([from, to, { need, way = false, half = DG_PATH, mud = false } = {}]) => {
    const a = zones[from], b = zones[to];
    const len = Math.hypot(b.dx - a.dx, b.dz - a.dz);
    const ux = (b.dx - a.dx) / len;
    const uz = (b.dz - a.dz) / len;
    const gate = a.r + (len - a.r - b.r) / 2; // 두 구역 가장자리 사이 한가운데
    return { a: from, b: to, need, way, half, mud, t0: a.r, t1: len - b.r, ax: a.dx, az: a.dz, ux, uz, len, gate, gx: a.dx + ux * gate, gz: a.dz + uz * gate, rot: Math.atan2(ux, uz) };
  });
  const last = zones.at(-1);
  // 나가는 곳: 0구역 남쪽 끝, 던전 안쪽(-z, 1구역 쪽)을 바라봄 · 탈출 포탈: 보스를 쓰러뜨리면 보스방 동쪽에 열림, 보스방 가운데를 바라봄
  const exit = { name: def.out, dx: 0, dz: zones[0].dz + 4, rot: Math.PI };
  const clear = { name: def.out, dx: last.dx + 6, dz: last.dz - 1, rot: -Math.PI / 2, ...def.clear };
  const exitPillars = [-1, 1].map((k) => ({ x: exit.dx + Math.cos(exit.rot) * DG_PORTAL.half * k, z: exit.dz - Math.sin(exit.rot) * DG_PORTAL.half * k, r: DG_PORTAL.pillar }));
  return {
    ...def, id, zones, mobs, links, linear: !def.links, exit, clear, exitPillars,
    ways: links.filter((L) => L.way).map((L) => L.a), // 진짜일 수 있는 샛길 구역들 (없으면 빈 목록)
    boss: mobs.findIndex((m) => m.boss), // 보스 차례 · 보스 싸움터 = 마지막 구역 빈터
    bossZone: zones.length - 1,
    zoneMobs: zones.map((_, g) => mobs.flatMap((m, i) => (m.zone === g ? [i] : []))), // g 구역 몬스터 차례 목록
  };
}
export const DG_PORTAL = { reach: 0.7, arrive: 2.0, half: 0.85, pillar: 0.22 }; // world.js PORTAL 과 같은 값
// 파라오의 방 (칸 가운데가 아니라 방 가운데에서 잰 자리): 기둥 넷 · 거울 발판 둘. 방(blocks)과 보스 기믹(client/src/monsters/sungimmick.js)이 같이 쓴다
export const PARAO_ROOM = { pillars: [[-7, 6], [7, 6], [-7, -6], [7, -6]], r: 1.1, pads: [[-11, 0], [11, 0]], padR: 1.5 };
export const DUNGEONS = [
  makeDungeon(0, {
    key: 'aegom', name: '애기곰의 숲길', icon: '🐻', bossName: '애기곰', out: '들판', lv: [5, 10, 15, 20], den: true, creek: true,
    // 들어가는 곳: 들판 가운데 공터 남동쪽, 남쪽 포탈에서 오는 흙길 바로 옆. 들판 가운데를 바라본다 (나오면 그쪽으로 걸어 나감)
    gate: { map: 'field', dx: 3, dz: 10 },
    zones: [
      { name: '입구', dx: 0, dz: 62, r: 7, mobs: [] },
      { name: '숲길', dx: -6, dz: 38, r: 9, mobs: [
        [-3, -2, 1.6, ['kkakkak', 0]], [3, -3, 1.6, ['kkakkak', 0]], [-2, 3, 1.4, ['gugu', 0]], [3, 2, 1.4, ['gugu', 0]],
      ] },
      { name: '버섯 골짜기', dx: 7, dz: 12, r: 10, mobs: [
        [-4, -3, 1.8, ['haak', 1], ['banjjok', 2]], [4, -3, 1.8, ['haak', 1], ['banjjok', 2]], [0, 3, 1.4, ['nalgae', 1]],
      ] },
      { name: '개울가', dx: -5, dz: -15, r: 10, mobs: [
        [-4, -3, 1.8, ['mongdang', 2], ['ttok', 2]], [4, -4, 1.8, ['kkreyong', 3], ['mongdang', 3]], [1, 6.6, 1.1, ['banjjok', 4, 'elite']], // 개울 북쪽 둘 · 남쪽(다리 앞) 정예
      ] },
      { name: '꿀나무 언덕', dx: 6, dz: -40, r: 10, mobs: [
        [-5, 0, 1.6, ['kkakkak', 4], ['kkakkak', 4]], [4, -4, 1.6, ['haak', 4], ['haak', 4]], [3, 4, 1.6, ['banjjok', 4], ['banjjok', 4]],
      ] },
      { name: '곰굴', dx: -2, dz: -70, r: 12, mobs: [[0, -11.8, 0, ['aegom', 5, 'boss']]] }, // 보스방: 애기곰이 굴 속(DG_DEN)에서 꿀단지를 안고 잔다 (레벨 = 입장 레벨 + 5)
    ],
  }),
  // 엄마곰의 굴: 반딧불 숲속 고목 밑 포탈. 반딧불 숲속·이끼 골짜기 몬스터(부엉이·반딧불이·사슴벌레·늑대) · 보스 엄마곰
  // (몸·싸움은 client/src/monsters/eomgom.js · forestboss.js: 앞발 내려찍기 · 포효 · 도토리 비 · 체력 30% 아래면 애기곰을 부름)
  makeDungeon(1, {
    key: 'eomgom', name: '엄마곰의 굴', icon: '🐻', bossName: '엄마곰', out: '깊은 숲', lv: [20, 23, 26, 30],
    gate: { map: 'forest', ...FOREST_DG.eomgom },
    zones: [
      { name: '입구', dx: 0, dz: 64, r: 7, mobs: [] },
      { name: '부엉이 갈림터', dx: 0, dz: 43, r: 9, mobs: [ // 비우면 양쪽 문이 함께 열림
        [-3, -2, 1.6, ['bueong', 0]], [3, -3, 1.6, ['bueong', 0]], [-2, 3, 1.4, ['bandi', 0]], [3, 3, 1.4, ['bueong', 1]],
      ] },
      { name: '반딧불 골짜기', dx: -17, dz: 22, r: 9, mobs: [
        [-3, -3, 1.6, ['bandi', 1], ['bandi', 1]], [4, -2, 1.6, ['bandi', 2], ['bandi', 3]], [0, 4, 1.4, ['bueong', 2]],
      ] },
      { name: '사슴벌레 언덕', dx: 17, dz: 22, r: 9, mobs: [
        [-4, -2, 1.6, ['saseum', 2], ['saseum', 2]], [3, -4, 1.6, ['saseum', 3], ['bueong', 3]], [1, 4.5, 1.1, ['saseum', 4, 'elite']],
      ] },
      { name: '고목 마당', dx: 0, dz: 1, r: 10, mobs: [] }, // 몬스터 없음: 숨 돌리며 진짜 샛길 찾기 (큰 그루터기 blocks)
      { name: '서쪽 샛길', dx: -19, dz: -19, r: 6, mobs: [[0, 0, 1.6, ['saseum', 3], ['bandi', 3]]] }, // 샛길 셋 가운데 진짜(판마다 뽑은 way) 하나만 몬스터가 없고 늑대 길로 이어짐
      { name: '북쪽 샛길', dx: 0, dz: -21, r: 6, mobs: [[0, 0, 1.6, ['saseum', 3], ['bandi', 3]]] },
      { name: '동쪽 샛길', dx: 19, dz: -19, r: 6, mobs: [[0, 0, 1.6, ['saseum', 3], ['bandi', 3]]] },
      { name: '늑대 길', dx: 0, dz: -42, r: 10, mobs: [
        [-5, 0, 1.6, ['neukdae', 4], ['neukdae', 4]], [4, -4, 1.6, ['neukdae', 4], ['neukdae', 4]], [3, 4, 1.6, ['saseum', 4], ['bandi', 4]],
      ] },
      { name: '엄마곰의 굴', dx: 0, dz: -69, r: 13, mobs: [ // 보스방: 엄마곰이 굴 앞에서 잔다 (레벨 = 입장 레벨 + 5) · 애기곰은 굴 안쪽에 있다가 부르면 나옴
        [0, -2, 0, ['eomgom', 5, 'boss']], [0, -10, 0, ['aegom', 0, 'cub']],
      ] },
    ],
    links: [
      [0, 1, { need: [] }], [1, 2, { need: [1] }], [1, 3, { need: [1] }], [2, 4, { need: [2, 3] }], [3, 4, { need: [2, 3] }],
      [4, 5], [4, 6], [4, 7], [5, 8, { way: true }], [6, 8, { way: true }], [7, 8, { way: true }], [8, 9, { need: [8] }],
    ],
    blocks: [{ dx: 0, dz: 1, r: 1.8 }], // 고목 마당 가운데 큰 그루터기
  }),
  // 왕악어의 연꽃 늪: 안개 늪 버들 웅덩이의 던전 공터(SWAMP_DG) 포탈. 늪 몬스터(소금쟁이·물풀이·우렁이·가물치·왜가리·먹물 벼루) · 보스 왕악어
  // (몸·싸움은 client/src/monsters/akeo.js · forestboss.js: 물기 · 데굴데굴 돌진 · 꼬리 휘두르기 · 체력 30% 아래면 화나서 빨라짐)
  // 입장 Lv30~40 → 보스 Lv35~45: 깊은 숲의 엄마곰의 굴(입장 20~30 → 보스 25~35)을 다 오른 뒤에 온다
  makeDungeon(2, {
    key: 'akeo', name: '왕악어의 연꽃 늪', icon: '🐊', bossName: '왕악어', out: '안개 늪', lv: [30, 33, 36, 40],
    gate: { map: 'swamp', ...SWAMP_DG },
    water: true,
    zones: [
      { name: '나루터', dx: 0, dz: 64, r: 7, mobs: [] },
      { name: '갈대 섬', dx: 0, dz: 43, r: 9, mobs: [ // 비우면 양쪽 다리가 함께 떠오름
        [-3, -2, 1.6, ['somgeum', 0]], [3, -3, 1.6, ['somgeum', 0]], [-2, 3, 1.4, ['somgeum', 0]], [3, 3, 1.4, ['mulpul', 1]],
      ] },
      { name: '연잎 섬', dx: -18, dz: 20, r: 9, mobs: [ // 마른 땅 · 수는 많고 쉬움
        [-4, -2, 1.6, ['ureong', 1], ['ureong', 1]], [3.5, -3, 1.6, ['somgeum', 2], ['mulpul', 2]], [0, 4, 1.4, ['mulpul', 2]],
      ] },
      { name: '버드나무 수렁', dx: 18, dz: 20, r: 9, mobs: [ // 땅의 3분의 2가 진흙 (마른 둔덕 dry 셋을 골라 싸움)
        [-4, -2, 1.6, ['gamul', 3], ['gamul', 3]], [4, -3, 1.6, ['waegari', 3]], [1, 4.5, 1.1, ['ureong', 4, 'elite']],
      ] },
      { name: '안개 섬', dx: 0, dz: -58, r: 10, mist: 1.6, mobs: [ // 물안개가 가장 짙은 곳
        [-5, 0, 1.6, ['waegari', 4], ['waegari', 4]], [4, -3, 1.6, ['meok', 4], ['meok', 4]],
      ] },
      { name: '서쪽 둔덕', dx: -22, dz: -22, r: 6, mobs: [[0, 0, 1.6, ['gamul', 4]]] }, // 둑길 가운데 쉼터: 안 잡아도 됨
      { name: '동쪽 둔덕', dx: 22, dz: -22, r: 6, mobs: [[0, 0, 1.6, ['gamul', 4]]] },
      { name: '연꽃 섬', dx: 0, dz: -20, r: 13, mobs: [ // 보스방: 고리 가운데 섬. 왕악어는 연잎 다리가 떠오를 때 솟아오른다 (main.js dgFill) (레벨 = 입장 레벨 + 5)
        [0, -2, 0, ['akeo', 5, 'boss']],
      ] },
    ],
    links: [
      [0, 1, { need: [], half: 1.6 }], [1, 2, { need: [1], half: 1.6 }], [1, 3, { need: [1], half: 1.6 }],
      [2, 5, { mud: true }], [5, 4, { mud: true }], [3, 6, { mud: true }], [6, 4, { mud: true }], // 고리 둘레 진흙 둑길 (문 없음)
      [1, 7, { need: [2, 3, 4], half: 1.6 }], [4, 7, { need: [2, 3, 4], half: 1.6 }], // 보스 섬 연잎 다리 둘은 함께
    ],
    mud: [[18, 20, 9], [-5, -61, 3], [6, -55, 2.5], [-7, -14, 2.8], [8, -18, 2.8], [-3, -29, 2.8]],
    dry: [[14, 24, 3.2], [21, 22, 3], [16, 15, 2.8]],
  }),
  // 모래시계 굴: 모래바람 사막 골짜기 들머리 바위산 남쪽(DESERT_CAVE) 포탈. 사막 어귀·골짜기 몬스터 · 보스 모래시계 개미귀신 (docs/사막_몬스터_설계.md 3-1)
  // 갈림길이 둘이고 저마다 한쪽만 비워도 문이 열린다 (서쪽은 수가 많고, 동쪽은 적지만 세다). 방 기믹(trap)은 보스 기믹의 연습
  // (몸·싸움은 client/src/monsters/gaemi.js · forestboss.js: 모래시계 뒤집기로 안팎으로 끌고, 벽 둘레 모래시계를 모두 켜면 무너짐)
  makeDungeon(3, {
    key: 'gaemi', name: '모래시계 굴', icon: '⏳', bossName: '모래시계 개미귀신', out: '모래바람 사막', lv: [40, 42, 44, 46],
    gate: { map: 'desert', x: DESERT_CAVE.x, z: DESERT_CAVE.z, rot: DESERT_CAVE.rot, front: true }, // front: 바위산을 등진 포탈이라 나올 때 화면을 앞(남쪽)에 둔다 (등 뒤에 두면 산속에 묻힘)
    rock: true, door: '돌문이 열렸어요!',
    zones: [
      { name: '굴 입구', dx: 0, dz: 64, r: 7, mobs: [] },
      { name: '금 간 바닥', dx: 0, dz: 43, r: 9, trap: { kind: 'crack', still: 2, sink: 1, slow: 1.5 }, mobs: [
        [-3.5, -2, 1.6, ['jeongal', 0]], [3.5, -2, 1.6, ['jeongal', 0]], [-2, 3, 1.4, ['ttat', 0]], [3, 3.2, 1.4, ['ttat', 1]],
      ] },
      { name: '모래폭포 방', dx: -18, dz: 22, r: 9, trap: { kind: 'flow', v: -1.2, stay: 1.2, off: 12, pads: [[-24.4, 21.5]] }, mobs: [ // 수는 많고 쉬움
        [-2, -3.5, 1.6, ['ttat', 1], ['ttat', 1]], [3.8, -2.5, 1.6, ['sapo', 2], ['sapo', 2]], [0.5, 3.8, 1.6, ['ttat', 2], ['jeongal', 1]],
      ] },
      { name: '낙석 방', dx: 18, dz: 22, r: 9, trap: { kind: 'rocks', every: 5, warn: 1.5, n: 3, r: 1.7, mul: 0.6, stun: 2 }, mobs: [ // 적지만 셈
        [-3.5, -2.5, 1.6, ['sanyang', 2]], [3.5, -3, 1.6, ['sanyang', 2]], [0.5, 4, 1.3, ['jeongal', 3, 'elite']],
      ] },
      { name: '모래시계 목', dx: 0, dz: 2, r: 8, trap: { kind: 'glass', every: 10, v: 1.4 }, mobs: [
        [-4.2, 0.8, 1.2, ['domabaem', 3]], [4.2, 0.8, 1.2, ['domabaem', 3]], [0, -4.4, 1.2, ['sapo', 3]],
      ] },
      { name: '모래톱', dx: -18, dz: -20, r: 9, trap: { kind: 'flow', v: -1.5, stay: 1.2, off: 12, pads: [[-23.6, -23.2], [-20.6, -13.8]] }, mobs: [
        [-1.5, -3.8, 1.6, ['sapo', 3], ['sapo', 3]], [4, 1, 1.6, ['domabaem', 3], ['domabaem', 4]], [-2.5, 1.2, 1.6, ['ttat', 4], ['ttat', 4]],
      ] },
      { name: '벼랑길', dx: 18, dz: -20, r: 9, trap: { kind: 'wind', every: 9, warn: 3.5, dist: 4, rock: 1 }, mobs: [
        [-4, -2, 1.6, ['sanyang', 4]], [1, -4.5, 1.4, ['domabaem', 4]], [0, 4, 1.3, ['sapo', 4, 'elite']],
      ] },
      { name: '개미지옥', dx: 0, dz: -53, r: 14, mobs: [[0, 0, 0, ['gaemi', 5, 'boss']]] }, // 보스방: 개미귀신이 한가운데 모래에 묻혀 있음 (움직이지 않음)
    ],
    links: [
      [0, 1, { need: [] }], [1, 2, { need: [1] }], [1, 3, { need: [1] }], [2, 4, { need: [2] }], [3, 4, { need: [3] }],
      [4, 5, { need: [4] }], [4, 6, { need: [4] }], [5, 7, { need: [5] }], [6, 7, { need: [6] }],
    ],
    blocks: [{ dx: 0, dz: 2, r: 1.6, look: 'glass' }, { dx: 22.5, dz: -18, r: 1, look: 'rock' }],
  }),
  // 모래 피라미드: 모래바람 사막 잠든 유적의 큰 피라미드 남쪽 문. 유적 몬스터 · 보스 파라오 고양이 (docs/사막_몬스터_설계.md 3-2)
  // 거울 방에서 두 무덤이 함께 열리고(차례 자유), 둘을 모두 비우면 달빛·햇빛이 모여 보물 방 문이 열린다. 방 기믹(거울 돌리기 · 그림자에 숨기)은 보스 기믹의 연습
  // (몸·싸움은 client/src/monsters/parao.js · forestboss.js · sungimmick.js: 한낮의 해가 뜰 때 거울을 모두 돌려놓으면 무너짐)
  makeDungeon(4, {
    key: 'parao', name: '모래 피라미드', icon: '🔺', bossName: '파라오 고양이', out: '모래바람 사막', lv: [44, 46, 48, 50],
    gate: { map: 'desert', x: PYRAMID_DOOR.x, z: PYRAMID.z + PYRAMID.half + 2, rot: 0, front: true },
    rock: true, tomb: true, door: '돌문이 열렸어요!',
    zones: [
      { name: '피라미드 입구', dx: 0, dz: 64, r: 7, mobs: [] },
      { name: '횃불 복도', dx: 0, dz: 43, r: 9, trap: { kind: 'torch' }, mobs: [
        [-3.5, -2, 1.6, ['kobeura', 0]], [3.5, -2, 1.6, ['kobeura', 0]], [-2, 3, 1.4, ['soettong', 0]], [3, 3.2, 1.4, ['kobeura', 1]],
      ] },
      { name: '거울 방', dx: 0, dz: 18, r: 10, trap: { kind: 'mirror', pads: [[0, 21.5]], stay: 1.5, stun: 3, cool: 12, beams: [3, 4] }, mobs: [
        [-4.6, -3.6, 1.6, ['jakal', 1]], [4.6, -3.6, 1.6, ['jakal', 1]],
      ] },
      { name: '서쪽 무덤', dx: -20, dz: -4, r: 8, trap: { kind: 'mirror', pads: [[-25.7, -4], [-14.3, -4.6]], stay: 1.5, stun: 3, cool: 12 }, mobs: [ // 달빛
        [-1.6, -3.4, 1.4, ['mira', 2]], [2, -2.6, 1.4, ['mira', 2]], [-2.2, 3, 1.4, ['soettong', 2]], [1.8, 2.6, 1.2, ['soettong', 3, 'elite']],
      ] },
      { name: '동쪽 무덤', dx: 20, dz: -4, r: 8, trap: { kind: 'sun', every: 12, warn: 3, mul: 0.6, pillars: [1, 2], len: 4 }, mobs: [ // 햇빛
        [-4, -2.4, 1.4, ['kobeura', 2]], [4, -2.8, 1.4, ['kobeura', 3]], [0, -5, 1.2, ['kobeura', 3]], [0, 1.2, 1.3, ['jakal', 3], ['jakal', 3]],
      ] },
      { name: '보물 방', dx: 0, dz: -26, r: 9, trap: { kind: 'sun', every: 12, warn: 3, mul: 0.6, pillars: [3, 4], len: 4, pads: [[-6.4, -28.4]], stay: 1.5, stun: 3 }, mobs: [
        [0, -4.8, 1.5, ['mira', 4], ['mira', 4]], [4.6, -2.6, 1.4, ['mira', 4]], [0, 0.6, 1.5, ['jakal', 4], ['jakal', 4]],
      ] },
      { name: '파라오의 방', dx: 0, dz: -57, r: 14, mobs: [[0, 0, 0, ['parao', 5, 'boss']]] }, // 보스방: 옥좌에 앉아 존다
    ],
    links: [
      [0, 1, { need: [] }], [1, 2, { need: [1] }], [2, 3, { need: [2] }], [2, 4, { need: [2] }], [2, 5, { need: [3, 4] }], [5, 6, { need: [5] }],
    ],
    blocks: [{ dx: 0, dz: 18, r: 1.4, look: 'mirror' }, { dx: 16, dz: -1.5, r: 0.8, look: 'pillar' }, { dx: 24, dz: -2, r: 0.8, look: 'pillar' }, { dx: -4, dz: -23.5, r: 0.8, look: 'pillar' }, { dx: 4, dz: -23.5, r: 0.8, look: 'pillar' },
      ...PARAO_ROOM.pillars.map(([x, z]) => ({ dx: x, dz: -57 + z, r: PARAO_ROOM.r, look: 'pillar' }))],
    clear: { dx: 0, dz: -67.5, rot: 0 }, // 옥좌 뒤 북쪽 벽 앞
  }),
  // 김 서린 온천 굴: 눈꽃 설산 온천 쉼터 뒤(SPRING_CAVE) 포탈. 눈밭·호수 몬스터 · 보스 온천지기 원숭이 (docs/설산_사냥터_설계.md 5-1)
  // 얼음방을 비우면 찬물 방·뜨거운 김 방이 함께 열리고(차례 자유), 둘을 모두 비워야 김 서린 다리가 열린다. 방 기믹(화로 켜기 · 고드름 떨구기 · 온도계 읽기)은 보스 기믹의 연습
  // (몸·싸움은 client/src/monsters/oncheon.js · forestboss.js · tempgimmick.js: 온도계 바늘을 초록 칸에 머물게 하면 무너짐)
  makeDungeon(5, {
    key: 'oncheon', name: '김 서린 온천 굴', icon: '♨️', bossName: '온천지기 원숭이', out: '눈꽃 설산', lv: [50, 52, 54, 56],
    gate: { map: 'mount', x: SPRING_CAVE.x, z: SPRING_CAVE.z, rot: SPRING_CAVE.rot, front: true },
    rock: true, icy: true, door: '얼음문이 열렸어요!', // icy: 굴 모습을 눈·얼음 빛으로 (client/src/dungeon-cave.js)
    zones: [
      { name: '굴 입구', dx: 0, dz: 64, r: 7, mobs: [] },
      { name: '고드름 길', dx: 0, dz: 43, r: 9, trap: { kind: 'rocks', every: 8, warn: 1.5, n: 3, r: 1.7, mul: 0.6, stun: 2, ice: true }, mobs: [
        [-3.5, -2, 1.6, ['dambi', 0], ['dambi', 0]], [3.2, 2.6, 1.8, ['penggwin', 0], ['penggwin', 0], ['penggwin', 0]],
      ] },
      { name: '미끄럼 얼음방', dx: 0, dz: 20, r: 10, trap: { kind: 'ice', pads: [[0, 20, 'fire']], stay: 1.5, melt: 5, off: 10 }, mobs: [
        [-4.5, -3, 1.8, ['penggwin', 1], ['penggwin', 1], ['penggwin', 1]], [4.5, 3, 1.8, ['penggwin', 1], ['penggwin', 1], ['penggwin', 1]],
      ] },
      { name: '찬물 방', dx: -20, dz: -3, r: 8, trap: { kind: 'temp', at: 'cold', pads: [[-25.4, -3, 'fire'], [-15.2, -6.4, 'fire']], stay: 1.5, stun: 3, cool: 12 }, mobs: [ // 화로 둘을 켜면 노곤
        [-1.5, -3.6, 1.2, ['bada', 2]], [2.6, 2.6, 1.7, ['penggwin', 2], ['penggwin', 2], ['penggwin', 2]], [-2.6, 2.4, 1.1, ['dambi', 3, 'elite']],
      ] },
      { name: '뜨거운 김 방', dx: 20, dz: -3, r: 8, trap: { kind: 'temp', at: 'hot', pads: [[25.4, -3, 'ice']], stay: 1.5, clear: 12 }, mobs: [ // 김으로 흐림 · 고드름을 떨구면 걷힘
        [-2.6, -3, 1.6, ['wonsung', 2], ['wonsung', 2]], [2.8, 2.4, 1.3, ['wonsung', 2]], [-2, 3.4, 1.2, ['durumi', 3]],
      ] },
      { name: '김 서린 다리', dx: 0, dz: -26, r: 9, trap: { kind: 'temp', at: 'swing', every: 10, pads: [[-6.4, -26, 'fire'], [6.4, -26, 'ice']], stay: 1.5, stun: 3, cool: 6 }, mobs: [ // 온도계를 읽고 맞는 발판을
        [-3.4, -3.6, 1.5, ['wonsung', 4], ['wonsung', 4]], [0, 1.2, 1.1, ['bada', 4]], [3.4, -3.6, 1.5, ['durumi', 4], ['durumi', 4]],
      ] },
      { name: '온천탕', dx: 0, dz: -56, r: 14, mobs: [[0, 0, 0, ['oncheon', 5, 'boss']]] }, // 보스방: 온천지기가 탕 한가운데 앉아 존다 (움직이지 않음)
    ],
    links: [
      [0, 1, { need: [] }], [1, 2, { need: [1] }], [2, 3, { need: [2] }], [2, 4, { need: [2] }], [2, 5, { need: [3, 4] }], [5, 6, { need: [5] }],
    ],
    clear: { dx: 9.5, dz: -62, rot: -Math.PI / 2 },
  }),
  // 바람 끝 둥지: 눈꽃 설산 꼭대기 얼음 문 앞(NEST_GATE) 포탈. 봉우리 몬스터 · 보스 연 꼬리 용 (docs/설산_사냥터_설계.md 5-2)
  // 연줄 다리를 비우면 서쪽 눈처마·동쪽 얼음 계단이 함께 열리고, 어느 한쪽만 비워도 구름 위 마당으로 간다 (서쪽은 적고 단단함 · 동쪽은 많고 빠름)
  // 방 기믹(깃발 읽고 기둥 뒤에 숨기 · 바람이 불어오는 쪽 얼레 감기)은 보스 기믹의 연습
  // (몸·싸움은 client/src/monsters/yeonyong.js · forestboss.js · bossgimmick.js 의 reel: 하늘로 떠오른 용을 바람이 불어오는 쪽 얼레로 감아 내리면 무너짐)
  makeDungeon(6, {
    key: 'yeonyong', name: '바람 끝 둥지', icon: '🪁', bossName: '연 꼬리 용', out: '눈꽃 설산', lv: [54, 56, 58, 60],
    gate: { map: 'mount', x: NEST_GATE.x, z: NEST_GATE.z, rot: NEST_GATE.rot, front: true },
    rock: true, icy: true, door: '얼음문이 열렸어요!',
    zones: [
      { name: '입구', dx: 0, dz: 64, r: 7, mobs: [] },
      { name: '바람 골목', dx: 0, dz: 43, r: 9, trap: { kind: 'gale', every: 9, warn: 3.5, dist: 4, pillars: [0, 1] }, mobs: [
        [-3.4, -2.4, 1.2, ['yakeu', 0]], [3.4, 2.8, 1.6, ['durumi', 0], ['durumi', 0]], [2.6, -3.6, 1.2, ['pyobeom', 1]],
      ] },
      { name: '연줄 다리', dx: 0, dz: 18, r: 10, trap: { kind: 'gale', every: 9, warn: 3.5, dist: 0, reel: 6.5, stay: 1.5, stun: 3 }, mobs: [
        [-3.2, -2.6, 1.6, ['pyobeom', 1], ['pyobeom', 1]], [3, 2.6, 1.2, ['agiyong', 2]],
      ] },
      { name: '서쪽 눈처마', dx: -20, dz: -4, r: 8, trap: { kind: 'eaves', every: 12, warn: 3, mul: 0.6, slow: 2 }, mobs: [ // 적지만 단단함
        [-2.6, -3, 1.6, ['yakeu', 2], ['yakeu', 2]], [2.4, 2.6, 1.2, ['seorin', 3, 'elite']],
      ] },
      { name: '동쪽 얼음 계단', dx: 20, dz: -4, r: 8, trap: { kind: 'gale', every: 9, warn: 3.5, dist: 4, pillars: [2, 3], icy: true }, mobs: [ // 많고 빠름 · 바닥이 얼음
        [-2.8, -3, 1.6, ['agiyong', 2], ['agiyong', 2]], [2.8, 2.6, 1.2, ['agiyong', 3]], [-2.4, 3.2, 1.2, ['pyobeom', 3]],
      ] },
      { name: '구름 위 마당', dx: 0, dz: -26, r: 9, trap: { kind: 'gale', every: 9, warn: 3.5, dist: 4, pillars: [4, 5, 6], turn: true }, mobs: [ // 예고 도중에 깃발이 한 번 돈다
        [0, 1.6, 1.2, ['seorin', 4]], [-3.6, -3.4, 1.6, ['agiyong', 4], ['agiyong', 4]], [3.6, -3.4, 1.6, ['pyobeom', 4], ['pyobeom', 4]],
      ] },
      { name: '둥지', dx: 0, dz: -57, r: 14, mobs: [[0, 0, 0, ['yeonyong', 5, 'boss']]] }, // 보스방: 연 꼬리 용이 한가운데 똬리를 틀고 잔다
    ],
    links: [
      [0, 1, { need: [] }], [1, 2, { need: [1] }], [2, 3, { need: [2] }], [2, 4, { need: [2] }], [3, 5, { need: [3] }], [4, 5, { need: [4] }], [5, 6, { need: [5] }],
    ],
    // 바람을 막아 주는 얼음 기둥 (gale 의 pillars 가 번호로 가리킨다): 바람 골목 둘 · 얼음 계단 둘 · 구름 위 마당 셋
    blocks: [
      { dx: -4.6, dz: 46.6, r: 0.9, look: 'ice' }, { dx: 4.6, dz: 39.6, r: 0.9, look: 'ice' },
      { dx: 16.2, dz: -0.4, r: 0.9, look: 'ice' }, { dx: 24.2, dz: -8, r: 0.9, look: 'ice' },
      { dx: -5.2, dz: -22.6, r: 0.9, look: 'ice' }, { dx: 5.2, dz: -22.6, r: 0.9, look: 'ice' }, { dx: 0, dz: -31, r: 0.9, look: 'ice' },
    ],
    clear: { dx: 9.5, dz: -63, rot: -Math.PI / 2 },
  }),
];
// 학생에게 열린 던전만 (칭호 '모든 던전'처럼 다 모아야 하는 것이 아직 닫힌 사막 던전 때문에 막히지 않게)
export const dgOpenKinds = () => DUNGEONS.filter((D) => (D.gate.map !== 'desert' || DESERT_READY) && (D.gate.map !== 'mount' || MOUNT_READY)).map((D) => D.id);
export const dgKindOk = (k) => Number.isInteger(k) && k >= 0 && k < DUNGEONS.length;
// 칸마다 지금 펼쳐 둔 던전 (DUNGEONS 차례): 서버는 판 상태로, 화면은 서버가 알려 준 대로 채운다 (isBlocked 가 본다)
export const DG_KIND = DG_SLOTS.map(() => 0);
export const dgOf = (k, kind = DG_KIND[k]) => DUNGEONS[kind] ?? DUNGEONS[0];
// 그 던전·난이도 입장 레벨 · 몬스터 레벨 (구역이 깊을수록 높다) · 체력·경험치 배수 (정예 · 함께 들어간 사람 수 n)
export const dgEntryLv = (kind, d) => DUNGEONS[kind].lv[d];
// 던전 몬스터 경험치 배수: 입장 레벨 15 부터 0.3 (2026-12-27: 한 판이 레벨 2~3개 몫이라 재료를 모으다 레벨이 앞질러 갔다). 보상 상자·부산물·돈은 그대로
export const DG_XP = { lv: 15, mul: 0.3 };
export const dgXpRate = (kind, d) => (dgEntryLv(kind, d) >= DG_XP.lv ? DG_XP.mul : 1);
// 입장료 (원, 2026-12-17 돈 쓸 곳): 던전 차례 × 난이도. 보상 상자 돈(shared/loot.js DG_BOXES)의 4분의 1쯤.
// 처음 가는 애기곰의 숲길 쉬움은 공짜 · 상점이 Lv1 이 되기 전(팔아서 돈을 벌 수 없을 때)은 모두 공짜 · 출발 전에 나가면 돌려준다 (server/dungeon.js)
export const DG_FEE = [
  [0, 150, 250, 400], // 애기곰의 숲길
  [300, 500, 800, 1200], // 엄마곰의 굴
  [450, 700, 1000, 1500], // 왕악어의 연꽃 늪
  [650, 950, 1400, 2000], // 모래시계 굴
  [900, 1300, 1900, 2750], // 모래 피라미드
  [1200, 1700, 2500, 3600], // 김 서린 온천 굴
  [1600, 2300, 3400, 4900], // 바람 끝 둥지
];
export const dgFee = (kind, d, shopLv = 1) => (shopLv >= 1 ? DG_FEE[kind]?.[d] ?? 0 : 0);
export const dgMobLv = (D, i, d) => D.lv[d] + D.mobs[i].up;
// 보스 체력: 쉬움·보통은 0.75배 (2026-12-15 처음엔 반이었으나 정예(체력 2배)보다 약해져 0.75로. 그 장 레벨 학생이 50~100대를 쳐야 해서 첫 던전 보스가 들판 필드보스보다 어려웠다). 어려움·매우 어려움은 그대로. 체력은 화면이 세므로 화면에서만 곱한다 (경험치 배수 dgMobMul 은 그대로)
export const DG_EASY_BOSS_HP = 0.75;
export const dgBossHp = (D, i, d) => (D.mobs[i].boss && d <= 1 ? DG_EASY_BOSS_HP : 1);
export const DG_CUB = 0.35; // 도우미 체력·경험치 배수 (엄마곰이 부르는 애기곰: 혼자서는 보스였으니 약하게)
export const dgMobMul = (D, i, n) => (D.mobs[i].elite ? DG_ELITE.hp : D.mobs[i].cub ? DG_CUB : 1) * dgCrowd(n);
// 그 던전에서 나오는 몬스터 레벨 범위 (난이도 고르기 창)
export const dgLvRange = (D, d) => [Math.min(...D.mobs.map((_, i) => dgMobLv(D, i, d))), Math.max(...D.mobs.map((_, i) => dgMobLv(D, i, d)))];

// 애기곰의 숲길 것 (꾸밈 dungeon-decor.js · 곰굴 · 개울 · 점검이 쓴다). 칸마다 다른 던전이 펼쳐질 수 있으니 판에 쓰는 셈은 dgOf(k) 로
const AEGOM = DUNGEONS[0];
export const DG_ZONES = AEGOM.zones;
export const DG_MOBS = AEGOM.mobs;
export const DG_BOSS = AEGOM.boss;
export const DG_BOSS_ZONE = AEGOM.bossZone;
export const DG_LINKS = AEGOM.links;
export const DG_EXIT = AEGOM.exit;
export const DG_GATE = { name: AEGOM.name, ...AEGOM.gate };

// 몬스터 이름: 'd' + 칸 × 100 + 차례 (서버 monId 는 글자 하나 + 숫자 1~4자리). 어느 던전 몬스터인지는 그 칸에 펼친 던전으로 (kind)
export const dgMobId = (slot, i) => `d${slot * 100 + i}`;
export function dgMobOf(id, kindOf = (slot) => DG_KIND[slot]) {
  if (typeof id !== 'string' || id[0] !== 'd') return null;
  const n = Number(id.slice(1));
  if (!Number.isInteger(n)) return null;
  const slot = Math.floor(n / 100);
  const i = n % 100;
  if (slot >= DG_SLOTS.length) return null;
  const D = dgOf(slot, kindOf(slot));
  return D.mobs[i] ? { slot, i, mob: D.mobs[i], D } : null;
}

// 열린 길목 (D.links 차례마다 비트 하나). 출발 전이면 need 문은 모두 닫혀 있다 (입구에 갇혀 친구를 기다림)
// dead: 쓰러뜨린 몬스터 차례 Set · way: 이번 판의 진짜 샛길 구역
export function dgOpenMask(D, dead, started = true, way = -1) {
  const clear = (g) => D.zoneMobs[g].every((i) => dead.has(i));
  return D.links.reduce((mask, L, i) => (L.way ? L.a === way : !L.need || (started && L.need.every(clear))) ? mask | (1 << i) : mask, 0);
}
// 열린 길목으로 입구에서 닿는 구역 Set
export function dgReach(D, mask) {
  const seen = new Set([0]);
  for (const g of seen) D.links.forEach((L, i) => { if (mask >> i & 1) { if (L.a === g) seen.add(L.b); if (L.b === g) seen.add(L.a); } }); // 도는 동안 더한 구역도 이어서 돈다
  return seen;
}
// 칸마다 지금 열린 길목 (비트): 서버는 판 상태로, 화면은 서버가 알려 준 대로 채운다 (isBlocked 가 본다)
export const DG_OPEN = DG_SLOTS.map(() => 0);

// ── 자리 ──
// 첫 칸보다 서쪽(들판·숲·마을)이면 바로 끝낸다: 몬스터 길 찾기가 매 장면 수백 번 묻는다
export const dgSlot = (x, z) => (x > DG_SLOTS[0] - DG.half && z > DG_LONG.z0 && z < DG_LONG.z1 ? DG_SLOTS.findIndex((sx) => Math.abs(x - sx) < DG.half) : -1);
export const inDungeon = (x, z) => dgSlot(x, z) >= 0;
// 칸 가운데에서 잰 자리 → 월드 자리
export const dgWorld = (slot, dx, dz) => ({ x: DG_SLOTS[slot] + dx, z: DG.z + dz });

// 그 자리가 몇 구역 빈터 안인지 (길목이면 -1)
export function dgZoneAt(x, z) {
  const k = dgSlot(x, z);
  if (k < 0) return -1;
  const lx = x - DG_SLOTS[k];
  const lz = z - DG.z;
  return dgOf(k).zones.findIndex((zn) => Math.hypot(lx - zn.dx, lz - zn.dz) < zn.r);
}

// ── 곰굴 굴 속 ──
// 곰굴 빈터 북쪽 끝 바위 언덕에 파인 얕은 굴. 입구(mz)에서 안쪽으로 걸어 들어갈 수 있고, 애기곰이 이 안 둥지에서 잔다
// 곰굴 구역 가운데에서 잰 값: 입구 앞면 z · 굴 속 걸을 수 있는 곳(가운데 x, z · 반폭 hw · 반깊이 hd 인 타원)
export const DG_DEN = { mz: -10.9, x: 0, z: -12.3, hw: 2.25, hd: 1.9 };
// radius 를 음수로 주면 그만큼 넓힌 둘레 (화면에서 굴 둘레에 나무·덤불을 두지 않을 때)
export const inDen = (lx, lz, radius) => {
  const zn = DG_ZONES.at(-1), w = DG_DEN.hw - radius, d = DG_DEN.hd - radius;
  if (w <= 0 || d <= 0) return false;
  return ((lx - zn.dx - DG_DEN.x) / w) ** 2 + ((lz - zn.dz - DG_DEN.z) / d) ** 2 < 1;
};

// ── 개울 (3구역 개울가) ──
// 빈터를 비스듬히 가로지르는 물줄기. 물에는 들어갈 수 없고, 가운데 돌다리 위로만 건넌다 (화면 dungeon-decor.js 도 이 모양으로 그린다)
// 물줄기를 따라 잰 길이 t · 옆으로 잰 거리 side 로 나타낸다: 자리 = (ox + cos(ang)·t + sin(ang)·side, oz − sin(ang)·t + cos(ang)·side)
const CREEK_ZONE = DG_ZONES[3];
export const DG_CREEK = { zone: 3, ox: CREEK_ZONE.dx, oz: CREEK_ZONE.dz + 3, ang: 0.35, len: CREEK_ZONE.r * 2 + 6 };
export const creekWave = (t) => Math.sin(t * 0.28) * 0.9 + Math.sin(t * 0.61 + 1) * 0.35; // 물줄기 가운데 줄이 굽이치는 양
export const creekHalf = (t) => 1.05 + Math.sin(t * 0.42 + 2) * 0.3 + Math.sin(t * 1.3) * 0.12; // 물 너비의 절반: 좁아졌다 넓어졌다
// 칸 가운데에서 잰 자리 → 물줄기 따라 t, 물줄기 가운데 줄에서 옆으로 off
export function creekAt(lx, lz) {
  const C = DG_CREEK, dx = lx - C.ox, dz = lz - C.oz;
  const t = Math.cos(C.ang) * dx - Math.sin(C.ang) * dz;
  return { t, off: Math.sin(C.ang) * dx + Math.cos(C.ang) * dz - creekWave(t) };
}
// 물줄기 따라 t, 옆으로 side (가운데 줄에서) → 칸 가운데에서 잰 자리
export function creekPoint(t, side) {
  const C = DG_CREEK, s = side + creekWave(t);
  return [C.ox + Math.cos(C.ang) * t + Math.sin(C.ang) * s, C.oz - Math.sin(C.ang) * t + Math.cos(C.ang) * s];
}
// 돌다리: 버섯 골짜기에서 오는 흙길(길목 2)이 개울을 건너는 자리. half = 다리 폭의 반 (물줄기 방향으로 잰)
DG_CREEK.bridge = (() => {
  const L = DG_LINKS[2];
  let prev = null;
  for (let d = 0; d <= CREEK_ZONE.r; d += 0.05) { // 개울가 가운데에서 길목을 거슬러 가며
    const { t, off } = creekAt(L.ax + L.ux * (L.len - d), L.az + L.uz * (L.len - d));
    if (prev && Math.sign(off) !== Math.sign(prev.off)) return { t, half: 1.3 };
    prev = { t, off };
  }
  return { t: 0, half: 1.3 };
})();
// 물에 빠지는 자리인지 (몸 반지름 radius). 물가 끝은 조금 밟을 수 있게 0.15 m 여유
export function inCreek(lx, lz, radius = 0) {
  const { t, off } = creekAt(lx, lz);
  if (Math.abs(t) > DG_CREEK.len / 2) return false;
  if (Math.abs(off) >= creekHalf(t) - 0.15 + radius) return false;
  return Math.abs(t - DG_CREEK.bridge.t) > DG_CREEK.bridge.half - radius; // 돌다리 위는 지나감
}

// 던전 안에서 막혔는지: 구역 빈터나 길목 밖은 숲 · 개울 물 · 닫힌 가시덤불 · 나가는 포탈 기둥 (그 칸에 펼친 던전 모양으로)
export function dungeonBlocked(x, z, radius = 0.35) {
  const k = dgSlot(x, z);
  if (k < 0) return true;
  const D = dgOf(k);
  const lx = x - DG_SLOTS[k];
  const lz = z - DG.z;
  for (const p of D.exitPillars) if (Math.hypot(lx - p.x, lz - p.z) < p.r + radius) return true;
  for (const b of D.blocks ?? []) if (Math.hypot(lx - b.dx, lz - b.dz) < b.r + radius) return true;
  let inside = false;
  for (const zn of D.zones) if (Math.hypot(lx - zn.dx, lz - zn.dz) < zn.r - radius) { inside = true; break; }
  if (!inside && D.den && inDen(lx, lz, radius)) inside = true; // 곰굴 굴 속
  const open = DG_OPEN[k];
  for (let g = 0; g < D.links.length; g++) {
    const L = D.links[g];
    const t = (lx - L.ax) * L.ux + (lz - L.az) * L.uz; // 길목을 따라 잰 길이
    if (t < 0 || t > L.len) continue;
    const side = Math.abs((lx - L.ax) * L.uz - (lz - L.az) * L.ux); // 길목 가운데 줄에서 옆으로 떨어진 거리
    if (side > L.half + radius + 0.6) continue;
    if (D.water && !(open >> g & 1)) continue; // 아직 안 떠오른 다리: 물
    if (!(open >> g & 1) && Math.abs(t - L.gate) < DG_GATE_HALF + radius) return true; // 닫힌 가시덤불
    if (side < L.half - radius) inside = true;
  }
  return !inside || (D.creek && inCreek(lx, lz, radius));
}

// ── 늪 (왕악어의 연꽃 늪) ──
// 칸 가운데에서 잰 자리가 진흙 가장자리에서 얼마나 안쪽인지 (m, + 진흙 · - 마른 땅)
export function dgMudDepth(D, lx, lz) {
  let d = -99;
  for (const [x, z, r] of D.mud ?? []) d = Math.max(d, r - Math.hypot(lx - x, lz - z));
  for (const [x, z, r] of D.dry ?? []) d = Math.min(d, Math.hypot(lx - x, lz - z) - r);
  for (const L of D.links) {
    if (!L.mud) continue;
    const t = (lx - L.ax) * L.ux + (lz - L.az) * L.uz;
    d = Math.max(d, Math.min(L.half - Math.abs((lx - L.ax) * L.uz - (lz - L.az) * L.ux), t - L.t0, L.t1 - t));
  }
  return d;
}
export const dgMudAt = (x, z) => { const k = dgSlot(x, z); return k >= 0 && dgMudDepth(dgOf(k), x - DG_SLOTS[k], z - DG.z) > 0; };
// 그 자리에 떠오른 다리 (길목, 없으면 undefined): 발이 다리 위에 오게 (main.js bridgeY)
export function dgBridgeAt(x, z) {
  const k = dgSlot(x, z), D = dgOf(k);
  if (k < 0 || !D.water) return undefined;
  const lx = x - DG_SLOTS[k], lz = z - DG.z;
  return D.links.find((L, i) => {
    const t = (lx - L.ax) * L.ux + (lz - L.az) * L.uz;
    return L.need && DG_OPEN[k] >> i & 1 && t > L.t0 - 0.5 && t < L.t1 + 0.5 && Math.abs((lx - L.ax) * L.uz - (lz - L.az) * L.ux) < L.half;
  });
}

// ── 포탈 ── (칸 k 에 펼친 던전 · kind 를 주면 그 던전으로)
// 칸 k 의 나가는 포탈 (월드 자리, portal.js buildPortal 에 그대로 넘길 모양)
export const dgExitPortal = (k, kind) => { const E = dgOf(k, kind).exit; return { name: E.name, x: DG_SLOTS[k] + E.dx, z: DG.z + E.dz, rot: E.rot }; };
// 탈출 포탈: 보스를 쓰러뜨리면 보스방 동쪽에 열려, 입구까지 걸어 돌아가지 않고 바로 나간다
export const dgClearPortal = (k, kind) => { const C = dgOf(k, kind).clear; return { name: C.name, x: DG_SLOTS[k] + C.dx, z: DG.z + C.dz, rot: C.rot }; };
// 포탈 앞 도착 자리 (그 포탈이 바라보는 쪽으로 arrive m)
export const dgArrive = (p) => ({ x: p.x + Math.sin(p.rot) * DG_PORTAL.arrive, z: p.z + Math.cos(p.rot) * DG_PORTAL.arrive, rot: p.rot });
