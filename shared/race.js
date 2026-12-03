// 놀이터 · 장애물 달리기 (규칙 · 맵). 화면(client/src/race.js)과 서버(server/race.js)가 함께 쓴다
// 경주장은 섬 양옆 바다 너머 하늘에 떠 있는 곧은 길 (폭 12m, z -72 → 76 쪽으로 달린다). 판정은 모두 '기준 길(x 280)' 좌표로 한다
// 이 파일은 다른 shared 파일을 불러오지 않는다 (world.js 가 isBlocked 에서 이 파일을 쓰므로, 서로 부르면 순서가 꼬인다)
//
// ── 규칙 ──
// 1. 광장의 놀이터 포탈에 들어가 '장애물 달리기'를 고르면 경주방 목록이 뜬다. 방을 만들거나(내가 방장) 모집 중인 방에 들어간다
//    방마다 경주장이 따로 있다 (SLOT_X 자리마다 같은 모양 길, 한꺼번에 RACE_SLOTS 방까지). 한 방은 RACE_ROOM_MAX 명까지
// 2. 대기실에서 친구들이 '준비 완료'를 누르고, 모두 준비되면 방장이 '출발'을 누른다 (혼자면 바로 출발할 수 있다). READY 초 3·2·1 뒤 문이 열린다
// 3. 경주 중인 방에는 들어갈 수 없다. 방장이 나가면 다음 친구가 방장, 아무도 없으면 방이 없어진다
// 4. 장애물: ① 굴러오는 통나무 (옆으로 피하거나 점프)
//    ② 빙글 막대 셋: 노란 막대 · 십자 폭신 막대 (네 갈래, 느림) · 빙글 원판 + 막대 (원판에 서면 몸이 돌아간다). 점프로 넘기
//    ③ 꽝 발판: 줄마다 모양이 다르다 (색 발판 · 물음표 흔들 발판 · 젤리). 꽝을 밟으면 퐁당 → 발판 앞에서 다시
//       물음표 발판의 꽝은 FAKE_SHAKE 초 덜덜 떨다 떨어진다 (그 사이 비키면 안 떨어짐)
//    ④ 흔들 망치 셋: 빨간 망치 · 뿅망치 · 통통 공 (때를 보고 지나가기). 통나무·막대·망치에 맞으면 밀려나 잠깐 넘어진다
// 5. 결승선을 먼저 넘은 차례로 등수. 모두 들어오거나 RUN 초가 지나면 끝 → 결과를 보여 주고 모두 대기실로
// 6. 잡기: 경주장에서 친구 곁(GRAB.reach m)에서 F → 그 친구가 GRAB.time 초 동안 느려진다 (GRAB.slow 배). 한 번 잡으면 GRAB.again 초 쉬어야 다시
// 7. 상: 둘 이상 달렸으면 1·2·3등 30·20·10코인, 나머지 완주 5코인 (혼자 달리면 완주 5코인만)

export const RACE = { x: 280, half: 6, z0: -72, gate: -60, finish: 62, z1: 76 };
export const RACE_TIME = { ready: 3, run: 120, end: 6 }; // 초
// 방마다 경주장 자리 (가운데 x, m). 서버는 위치를 cm 16비트 정수로 보내서 ±327m 안이어야 한다 (넘으면 반대쪽으로 뒤집힌다)
// 섬(바닷가 약 ±135m)과 들판(z 134~)·집 안(z -170 아래)을 피해 섬 동쪽 셋 · 서쪽 셋. 자리끼리는 친구가 서로 안 보인다 (house.js mapKey)
export const SLOT_X = [290, 230, 170, -170, -230, -290];
export const RACE_SLOTS = SLOT_X.length; // 한꺼번에 열 수 있는 방 수
export const RACE_ROOM_MAX = 8; // 한 방 인원
export const RACE_PRIZE = [30, 20, 10];
export const GRAB = { reach: 1.3, time: 1.2, slow: 0.3, again: 3 };
export const RACE_FINISH_PRIZE = 5;
export const RACE_START = { x: RACE.x, z: -65 }; // 놀이터 포탈로 오면 서는 자리 (대기실 가운데)
export const RACE_RESPAWN = { x: RACE.x, z: 12 }; // 꽝 발판에서 떨어지면 다시 서는 자리 (발판 바로 앞)
// 놀이터 포탈 (광장 들판 포탈 맞은편, 분수를 바라봄) · 경주장에서 마을로 나가는 포탈 (대기실 뒤 · 결승선 뒤)
export const PLAY_PORTAL = { name: '놀이터', x: -5.4, z: 8.4, rot: Math.atan2(5.4, -5.4) }; // 분수(SPAWN 0, 3)를 바라봄
export const RACE_EXITS = [
  { name: '마을', x: RACE.x, z: RACE.z0 + 1.5, rot: 0 },
  { name: '마을', x: RACE.x, z: RACE.z1 - 2, rot: Math.PI },
];
// 놀이 목록 (포탈 창에 보이는 것). 놀이가 늘면 여기에 붙인다
export const PLAYS = [
  { id: 'race', icon: '🏃', name: '장애물 달리기', about: '친구들과 함께 출발해서 장애물을 피해 결승선까지 달려요!' },
];

// 방 자리: 자리 k 경주장은 기준 길(x RACE.x)을 slotOff(k) 만큼 옮긴 같은 모양. 아래 판정들은 모두 기준 길 좌표(localX)로 한다
export const slotOff = (k) => SLOT_X[k] - RACE.x;
const slotNear = (x) => SLOT_X.findIndex((sx) => Math.abs(x - sx) < 25);
export const localX = (x) => { const k = slotNear(x); return k < 0 ? x : x - slotOff(k); }; // 기준 길 좌표로
export const raceSlot = (x, z) => (z > RACE.z0 - 20 && z < RACE.z1 + 20 ? slotNear(x) : -1);
export const inRace = (x, z) => raceSlot(x, z) >= 0;
export const inRaceWait = (x, z) => inRace(x, z) && z < RACE.gate;
const EXIT_PILLARS = RACE_EXITS.flatMap((p) => [-0.85, 0.85].map((k) => ({ x: p.x + k, z: p.z }))); // 나가는 포탈 기둥 (PORTAL.half, 포탈이 z 쪽을 바라봄)

// ① 굴러오는 통나무: 왼쪽·오른쪽 줄에 번갈아 LOG.every 초마다 하나씩, z from → to 로 굴러온다
export const LOG = { from: -32, to: -57, speed: 3.5, every: 2.4, r: 0.4 };
// ② 빙글 막대: 가운데 기둥을 축으로 도는 막대 (가운데에서 len m 까지). w: 도는 빠르기(rad/s, 부호가 방향)
//    arms: 막대 갈래 수 (2 = 곧은 막대 하나, 4 = 십자) · tip: 끝 공 반지름 (폭신 막대) · disc: 바닥 원판 반지름과 도는 빠르기 (원판에 서면 몸이 함께 돈다)
export const SWEEPERS = [
  { kind: 'bar', z: -22, len: 5.7, w: 1.3, arms: 2 },
  { kind: 'cross', z: -9, len: 5.1, w: -0.75, arms: 4, tip: 0.42 },
  { kind: 'disc', z: 4, len: 4, w: -1.5, arms: 2, disc: { r: 5.6, w: 0.5 } },
];
export const SWEEP_POST = 0.45; // 가운데 기둥 반지름 (부딪힘)
// ③ 꽝 발판: 3칸 × 5줄, 한 칸 4m. 줄마다 진짜·꽝이 판마다 바뀐다. 줄마다 모양: 색 발판 · 물음표 흔들 발판 · 젤리
export const TILES = { z0: 14, cols: 3, rows: 5, size: 4 };
export const TILE_KIND = ['color', 'shake', 'jelly', 'shake', 'color'];
export const FAKE_SHAKE = 0.45; // 물음표 발판 꽝: 밟고 이만큼 버티면 떨어진다 (초)
export const tileKind = (i) => TILE_KIND[Math.floor(i / TILES.cols)];
// ④ 흔들 망치: 길을 가로질러 좌우로 흔들린다 (머리 자리 x = 가운데 + amp·sin(w·t + ph))
//    머리 크기 (맞는 범위): hx 좌우 반폭 · hz 앞뒤 반폭 (공은 hx = hz = 반지름, 동그랗게 잰다). push: 맞으면 밀려나는 빠르기
export const HAMMERS = [
  { kind: 'hammer', z: 40, ph: 0, hx: 0.75, hz: 0.7, push: 9 },
  { kind: 'squeaky', z: 47, ph: 2.1, hx: 0.8, hz: 0.95, push: 9 },
  { kind: 'ball', z: 54, ph: 4.2, hx: 1.0, hz: 1.0, push: 11, round: true },
].map((h) => ({ ...h, amp: 4.7, w: 1.7 }));

// 경주장 막힌 곳 (서버도 같은 판정): 길 바깥 · 빙글 막대 기둥
export function raceBlocked(wx, z, radius) {
  const x = localX(wx);
  if (EXIT_PILLARS.some((c) => Math.hypot(x - c.x, z - c.z) < 0.22 + radius)) return true;
  if (Math.abs(x - RACE.x) > RACE.half - radius || z < RACE.z0 + radius || z > RACE.z1 - radius) return true;
  return SWEEPERS.some((s) => Math.hypot(x - RACE.x, z - s.z) < SWEEP_POST + radius);
}

// t: 모두 같은 시계 (서버 시각, 초). 지금 굴러오는 통나무들 [{ k: 몇 번째 통나무, x0, x1, z }]
export function logsAt(t) {
  const life = (LOG.from - LOG.to) / LOG.speed;
  const out = [];
  for (let k = Math.floor((t - life) / LOG.every); k <= Math.floor(t / LOG.every); k++) {
    const z = LOG.from - (t - k * LOG.every) * LOG.speed;
    if (z > LOG.from || z < LOG.to) continue;
    const left = ((k % 2) + 2) % 2 === 0;
    out.push({ k, x0: left ? RACE.x - RACE.half : RACE.x, x1: left ? RACE.x : RACE.x + RACE.half, z });
  }
  return out;
}
export const sweepAngle = (s, t) => (s.w * t) % (Math.PI * 2);
export const hammerX = (h, t) => RACE.x + h.amp * Math.sin(h.w * t + h.ph);

// 꽝 발판 배치: seed 로 정한다 (서버가 판마다 seed 를 정해 알린다). 돌려주는 것: 칸 번호(줄 × 3 + 칸)마다 진짜면 true
// 진짜 길 하나는 꼭 이어진다: 줄마다 한 칸씩, 옆으로 한 칸까지만 옮기고, 옮길 때는 그 줄의 옮길 칸도 진짜
export function tilesOf(seed) {
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const real = Array.from({ length: TILES.cols * TILES.rows }, () => rnd() < 0.15);
  let c = Math.floor(rnd() * TILES.cols);
  for (let r = 0; r < TILES.rows; r++) {
    real[r * TILES.cols + c] = true;
    const next = Math.max(0, Math.min(TILES.cols - 1, c + Math.floor(rnd() * 3) - 1));
    if (r + 1 < TILES.rows) real[r * TILES.cols + next] = true; // 옆 칸으로 옮겨 가는 길
    c = next;
  }
  return real;
}
// (x, z) 가 밟고 있는 발판 번호 (발판 구역 밖이면 -1)
export function tileAt(x, z) {
  const col = Math.floor((x - (RACE.x - RACE.half)) / TILES.size);
  const row = Math.floor((z - TILES.z0) / TILES.size);
  return col >= 0 && col < TILES.cols && row >= 0 && row < TILES.rows ? row * TILES.cols + col : -1;
}
export const tileCenter = (i) => ({ x: RACE.x - RACE.half + (i % TILES.cols + 0.5) * TILES.size, z: TILES.z0 + (Math.floor(i / TILES.cols) + 0.5) * TILES.size });

// 상: 등수(0부터) · 달린 사람 수 → 코인
export const racePrize = (rank, racers) => (racers >= 2 && rank < RACE_PRIZE.length ? RACE_PRIZE[rank] : RACE_FINISH_PRIZE);
