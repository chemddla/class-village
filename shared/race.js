// 놀이터 · 장애물 달리기 (규칙 · 맵). 화면(client/src/race.js)과 서버(server/race.js)가 함께 쓴다
// 경주장은 섬 양옆 바다 너머 하늘에 떠 있는 곧은 길 (폭 12m, z -146 → 112 쪽으로 달린다). 판정은 모두 '기준 길(x 280)' 좌표로 한다
// 이 파일은 다른 shared 파일을 불러오지 않는다 (world.js 가 isBlocked 에서 이 파일을 쓰므로, 서로 부르면 순서가 꼬인다)
//
// ── 규칙 ──
// 1. 광장의 놀이터 포탈에 들어가 '장애물 달리기'를 고르면 경주방 목록이 뜬다. 방을 만들거나(내가 방장) 모집 중인 방에 들어간다
//    방마다 경주장이 따로 있다 (SLOT_X 자리마다 같은 모양 길, 한꺼번에 RACE_SLOTS 방까지). 한 방은 RACE_ROOM_MAX 명까지
// 2. 대기실에서 친구들이 '준비 완료'를 누르고, 모두 준비되면 방장이 '출발'을 누른다 (혼자면 바로 출발할 수 있다). READY 초 3·2·1 뒤 문이 열린다
// 3. 경주 중인 방에는 들어갈 수 없다. 방장이 나가면 다음 친구가 방장, 아무도 없으면 방이 없어진다
// 4. 장애물 (달리는 차례대로, 모양이 다른 것끼리 섞어 둔다). 맞으면 밀려나 잠깐 넘어진다
//    통나무 (옆으로 피하거나 점프) → 쿠션 주먹 벽 → 노란 빙글 막대 → 허수아비 줄넘기 (줄이 발밑에 올 때 점프) → 빙글 회전문
//    → 거꾸로 길 (바닥이 출발 쪽으로 흐르고 사과가 굴러온다) → 십자 폭신 막대 → 꽃 선풍기 (바람이 몸을 옆으로 민다)
//    → 시소 발판 (물 위, 기운 쪽으로 미끄러진다) → 빙글 원판 (서면 몸이 돈다) → 꽝 발판 (색·물음표 흔들·젤리)
//    → 종이 문 (진짜 종이 문은 찢고 지나가고, 가짜 나무 문은 튕겨 나온다) → 오르락 기둥 (물 위, 가라앉은 기둥에 서면 퐁당)
//    → 하늘에서 도토리 (그림자가 진해지면 떨어진다) → 흔들 망치 셋 → 결승선
//    물에 빠지면 그 구간 앞(RESPAWN_Z)에서 다시. 물음표 발판의 꽝은 FAKE_SHAKE 초 덜덜 떨다 떨어진다
// 5. 결승선을 먼저 넘은 차례로 등수. 모두 들어오거나 RUN 초가 지나면 끝 → 결과를 보여 주고 모두 대기실로
// 6. 잡기: 경주장에서 친구 곁(GRAB.reach m)에서 F → 그 친구가 GRAB.time 초 동안 느려진다 (GRAB.slow 배). 한 번 잡으면 GRAB.again 초 쉬어야 다시
// 7. 상: 둘 이상 달렸으면 1·2·3등 30·20·10코인, 나머지 완주 5코인 (혼자 달리면 완주 5코인만)

export const RACE = { x: 280, half: 6, z0: -146, gate: -134, finish: 104, z1: 112 };
export const RACE_TIME = { ready: 3, run: 180, end: 6 }; // 초
// 방마다 경주장 자리 (가운데 x, m). 서버는 위치를 cm 16비트 정수로 보내서 ±327m 안이어야 한다 (넘으면 반대쪽으로 뒤집힌다)
// 섬(바닷가 약 ±135m)과 들판(z 134~)·집 안(z -170 아래)을 피해 섬 동쪽 셋 · 서쪽 셋. 자리끼리는 친구가 서로 안 보인다 (house.js mapKey)
export const SLOT_X = [290, 230, 170, -170, -230, -290];
export const RACE_SLOTS = SLOT_X.length; // 한꺼번에 열 수 있는 방 수
export const RACE_ROOM_MAX = 8; // 한 방 인원
export const RACE_PRIZE = [30, 20, 10];
export const GRAB = { reach: 1.3, time: 1.2, slow: 0.3, again: 3 };
export const RACE_FINISH_PRIZE = 5;
export const RACE_START = { x: RACE.x, z: -139 }; // 놀이터 포탈로 오면 서는 자리 (대기실 가운데)
// 물·꽝 발판에 빠지면 다시 서는 자리 (z): 빠진 자리보다 앞(작은 z)에 있는 것 중 가장 가까운 곳 (시소 앞 · 꽝 발판 앞 · 기둥 앞)
export const RESPAWN_Z = [-1.5, 28.5, 57.5];
export const respawnZ = (z) => RESPAWN_Z.filter((r) => r < z).at(-1) ?? RESPAWN_Z[0];
export const RACE_RESPAWN = { x: RACE.x, z: RESPAWN_Z[1] }; // 꽝 발판 앞
// 놀이터 포탈 (광장 들판 포탈 맞은편, 분수를 바라봄) · 경주장에서 마을로 나가는 포탈 (대기실 뒤 · 결승선 뒤)
export const PLAY_PORTAL = { name: '놀이터', x: -5.4, z: 8.4, rot: Math.atan2(5.4, -5.4) }; // 분수(SPAWN 0, 3)를 바라봄
export const RACE_EXITS = [
  { name: '마을', x: RACE.x, z: RACE.z0 + 1.5, rot: 0 },
  { name: '마을', x: RACE.x, z: RACE.z1 - 2, rot: Math.PI },
];
// 놀이 목록 (포탈 창에 보이는 것). 놀이가 늘면 여기에 붙인다
export const PLAYS = [
  { id: 'race', icon: '🏃', name: '장애물 달리기', about: '친구들과 함께 출발해서 장애물을 피해 결승선까지 달려요!' },
  { id: 'duel', icon: '🏹', name: '활쏘기 대결', about: '1:1 이나 2:2 로 나무 활을 쏘며 겨뤄요. 3라운드를 먼저 이기면 승리!' },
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
export const LOG = { from: -106, to: -131, speed: 3.5, every: 2.4, r: 0.4 };
// ② 빙글 막대: 가운데 기둥을 축으로 도는 막대 (가운데에서 len m 까지). w: 도는 빠르기(rad/s, 부호가 방향)
//    arms: 막대 갈래 수 (2 = 곧은 막대 하나, 4 = 십자) · tip: 끝 공 반지름 (폭신 막대) · disc: 바닥 원판 반지름과 도는 빠르기 (원판에 서면 몸이 함께 돈다)
export const SWEEPERS = [
  { kind: 'bar', z: -78, len: 5.7, w: 1.3, arms: 2 },
  { kind: 'cross', z: -23, len: 5.1, w: -0.75, arms: 4, tip: 0.42 },
  { kind: 'disc', z: 22, len: 4, w: -1.5, arms: 2, disc: { r: 5.6, w: 0.5 } },
];
export const SWEEP_POST = 0.45; // 가운데 기둥 반지름 (부딪힘)
// ③ 꽝 발판: 3칸 × 5줄, 한 칸 4m. 줄마다 진짜·꽝이 판마다 바뀐다. 줄마다 모양: 색 발판 · 물음표 흔들 발판 · 젤리
export const TILES = { z0: 30, cols: 3, rows: 5, size: 4 };
export const TILE_KIND = ['color', 'shake', 'jelly', 'shake', 'color'];
export const FAKE_SHAKE = 0.45; // 물음표 발판 꽝: 밟고 이만큼 버티면 떨어진다 (초)
export const tileKind = (i) => TILE_KIND[Math.floor(i / TILES.cols)];
// ④ 흔들 망치: 길을 가로질러 좌우로 흔들린다 (머리 자리 x = 가운데 + amp·sin(w·t + ph))
//    머리 크기 (맞는 범위): hx 좌우 반폭 · hz 앞뒤 반폭 (공은 hx = hz = 반지름, 동그랗게 잰다). push: 맞으면 밀려나는 빠르기
export const HAMMERS = [
  { kind: 'hammer', z: 87, ph: 0, hx: 0.75, hz: 0.7, push: 9 },
  { kind: 'squeaky', z: 93, ph: 2.1, hx: 0.8, hz: 0.95, push: 9 },
  { kind: 'ball', z: 99, ph: 4.2, hx: 1.0, hz: 1.0, push: 11, round: true },
].map((h) => ({ ...h, amp: 4.7, w: 1.7 }));

// 쿠션 주먹 벽: 난간(side -1 왼쪽 · 1 오른쪽)에서 주먹이 길 안쪽으로 튀어나온다. 주먹 가운데 = 난간에서 안쪽으로 ext + 0.3 m
export const PUNCHES = [[-1, -100], [1, -96], [-1, -92], [1, -88]].map(([side, z], i) => ({ side, z, i }));
// reach: 주먹이 뻗는 길이 (m) · size: 주먹 크기 배수 · push / time: 맞으면 밀려나는 빠르기와 시간
export const PUNCH = { reach: 5, size: 1.3, push: 14, time: 0.55 };
export function punchAt(p, t) {
  const u = (t * 0.6 + p.i * 0.25) % 1;
  const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const M = PUNCH.reach;
  const ext = u < 0.15 ? 0.35 - 0.25 * sm(0, 0.15, u) : u < 0.22 ? 0.1 + (M - 0.1) * sm(0.15, 0.22, u) : u < 0.35 ? M : M - (M - 0.35) * sm(0.35, 0.85, u); // 움츠렸다 → 퐁! → 잠깐 → 천천히 돌아감
  return { ext, x: RACE.x + p.side * (RACE.half - ext - 0.3 * PUNCH.size), punching: u > 0.15 && u < 0.35 };
}
// 허수아비 줄넘기 둘: 줄이 z 자리를 축(높이 ROPE.y)으로 돈다. 빨라졌다 느려졌다 (줄마다 박자 ph · 빠르기 w 가 달라 같이 넘기 어렵다)
export const ROPE = { y: 1.78, r: 1.72 };
export const ROPES = [{ z: -68, ph: 0, w: 1 }, { z: -63.5, ph: 2.2, w: 1.18 }];
export const ropeAngle = (rp, t) => rp.w * 3.6 * t - 2.4 * Math.cos(0.5 * t) + rp.ph;
// 줄의 (기준 x) 자리 높이·z: 가운데가 가장 크게 돈다
export function ropeAt(rp, x, t) {
  const r = ROPE.r * Math.max(0, 1 - ((x - RACE.x) / (RACE.half + 0.4)) ** 2);
  const a = ropeAngle(rp, t);
  return { y: ROPE.y - r * Math.cos(a), z: rp.z + r * Math.sin(a) };
}
// 빙글 회전문: 기둥(x 는 가운데에서 떨어진 m) 둘레로 문짝 네 장 (반지름 TURN_R) 이 dir 쪽으로 돈다
export const TURNS = [[-4, -56, 1], [0, -56, -1], [4, -56, 1], [-2, -50.5, -1], [2, -50.5, 1]].map(([x, z, dir]) => ({ x: RACE.x + x, z, dir }));
export const TURN_R = 1.8;
export const turnAngle = (d, t) => d.dir * t * 1.1;
// 거꾸로 길: z0 ~ z1 바닥이 출발 쪽(-z)으로 흐른다. 사과가 줄(x)마다 굴러온다
export const BELT = { z0: -45, z1: -31, speed: 2.4, apple: 0.55, lanes: [-3.5, 0.5, 3] };
export function applesAt(t) {
  return BELT.lanes.map((x, i) => {
    const u = (t * 0.22 + i / 3) % 1;
    return { x: RACE.x + x, z: BELT.z1 - u * (BELT.z1 - BELT.z0), u };
  });
}
// 꽃 선풍기: 왼쪽 난간에서 오른쪽(+x)으로 바람. 6초 중 4.5초 분다
export const FANS = [-12, -6];
export const FAN = { reach: 2.4, push: 5.5 };
export const fanOn = (t) => t % 6 < 4.5;
// 시소 발판: 물 위 널빤지 (가운데 받침을 축으로 좌우로 기운다)
export const SEESAWS = [2, 6.5, 11].map((z, k) => ({ z, k }));
export const SEESAW = { half: 5.2, depth: 3.2 };
export const seesawTilt = (s, t) => 0.24 * Math.sin(t * 1.1 + s.k * 2.1);
// 오르락 기둥: 물 위 3 × 3 기둥 (반지름 PILLAR.r). 꼭대기 높이가 물결처럼 오르내리고, PILLAR.sunk 보다 낮으면 물에 잠긴 것
export const PILLARS = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) PILLARS.push({ r, c, x: RACE.x + (c - 1) * 4, z: 61 + r * 3.6 });
export const PILLAR = { r: 1.5, sunk: -0.9 };
export const pillarY = (p, t) => -1.3 + 1.3 * (0.5 + 0.5 * Math.sin(t * 1.6 + p.r * 1.2 - p.c * 0.6));
// 물 구간 (시소 · 기둥): 이 안에서 발판 밖이면 퐁당
export const WATERS = [{ z0: 0.4, z1: 12.6 }, { z0: 59.4, z1: 69.8 }];
export const inWater = (z) => WATERS.some((w) => z > w.z0 && z < w.z1);
// 발 디딘 곳 높이 (시소·기둥 위면 그 높이, 물 위 빈 곳이면 null = 빠짐, 그 밖은 0). x 는 기준 길 좌표
export function groundAt(x, z, t) {
  if (!inWater(z)) return 0;
  for (const s of SEESAWS) if (Math.abs(z - s.z) < SEESAW.depth / 2 && Math.abs(x - RACE.x) < SEESAW.half) return 0.2 + 0.18 + (x - RACE.x) * Math.sin(seesawTilt(s, t));
  for (const p of PILLARS) if (Math.hypot(x - p.x, z - p.z) < PILLAR.r) { const y = pillarY(p, t); return y > PILLAR.sunk ? y : null; }
  return null;
}
// 종이 문: 벽 둘(zs)에 문이 다섯씩 (가운데 x). 판마다 seed 로 벽마다 둘만 진짜 종이 문. 문 번호 = 벽 × 5 + 칸
export const DOORS = { zs: [52.5, 56.5], xs: [-4.8, -2.4, 0, 2.4, 4.8].map((x) => RACE.x + x), w: 2.2 };
export const DOOR_POSTS = [-3.6, -1.2, 1.2, 3.6].map((x) => RACE.x + x);
export const doorAt = (x) => DOORS.xs.findIndex((dx) => Math.abs(x - dx) < DOORS.w / 2);
// 하늘에서 도토리: 그림자가 진해지다 u 0.5 에 떨어진다 (k 번째 도토리, 같은 시계)
// size: 도토리 크기 배수 · r: 맞는 반지름 (그림자 크기)
export const ACORN = { n: 5, period: 2.4, size: 1.6, r: 1.4, spots: [[-3, 75], [2, 74], [-1, 78], [3.5, 79], [-4, 82], [1, 80.5], [-2, 76.5], [4, 83], [0, 82.5], [-4, 78.5], [3, 76], [-1.5, 81]] };
export function acornAt(k, t) {
  const tt = t + (k * ACORN.period) / ACORN.n;
  const u = (tt % ACORN.period) / ACORN.period;
  const [x, z] = ACORN.spots[(Math.floor(tt / ACORN.period) * ACORN.n + k) % ACORN.spots.length];
  return { x: RACE.x + x, z, u };
}

// 경주장 막힌 곳 (서버도 같은 판정): 길 바깥 · 빙글 막대 기둥 · 회전문 기둥 · 종이 문 사이 기둥
export function raceBlocked(wx, z, radius) {
  const x = localX(wx);
  if (EXIT_PILLARS.some((c) => Math.hypot(x - c.x, z - c.z) < 0.22 + radius)) return true;
  if (Math.abs(x - RACE.x) > RACE.half - radius || z < RACE.z0 + radius || z > RACE.z1 - radius) return true;
  if (SWEEPERS.some((s) => Math.hypot(x - RACE.x, z - s.z) < SWEEP_POST + radius)) return true;
  if (TURNS.some((d) => Math.hypot(x - d.x, z - d.z) < 0.2 + radius)) return true;
  return DOORS.zs.some((dz) => Math.abs(z - dz) < 0.2 + radius) && DOOR_POSTS.some((px) => Math.abs(x - px) < 0.15 + radius);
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
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// 종이 문마다 진짜면 true (벽마다 진짜 둘)
export function doorsOf(seed) {
  return DOORS.zs.flatMap((_, w) => {
    const rnd = rng((seed ^ 0x5bd1e995) + w * 7919);
    const a = Math.floor(rnd() * 5);
    const b = (a + 1 + Math.floor(rnd() * 4)) % 5;
    return [0, 1, 2, 3, 4].map((i) => i === a || i === b);
  });
}
export function tilesOf(seed) {
  const rnd = rng(seed);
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
