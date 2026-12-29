// 놀이터 · 장애물 달리기 (규칙 · 맵). 화면(client/src/race.js)과 서버(server/race.js)가 함께 쓴다
// 경주장은 섬 양옆 바다 너머 하늘에 떠 있는 곧은 길 (폭 12m, z -146 → 112 쪽으로 달린다). 판정은 모두 '기준 길(x 280)' 좌표로 한다
// 이 파일은 다른 shared 파일을 불러오지 않는다 (world.js 가 isBlocked 에서 이 파일을 쓰므로, 서로 부르면 순서가 꼬인다)
//
// ── 규칙 ──
// 1. 광장의 놀이터 포탈에 들어가 '장애물 달리기'를 고르면 경주방 목록이 뜬다. 방을 만들거나(내가 방장) 모집 중인 방에 들어간다
//    방마다 경주장이 따로 있다 (SLOT_X 자리마다 같은 모양 길, 한꺼번에 RACE_SLOTS 방까지). 한 방은 RACE_ROOM_MAX 명까지
// 2. 대기실에서 친구들이 '준비 완료'를 누르고, 모두 준비되면 방장이 '출발'을 누른다 (혼자면 바로 출발할 수 있다). READY 초 3·2·1 뒤 문이 열린다
// 3. 경주 중인 방에는 들어갈 수 없다. 방장이 나가면 다음 친구가 방장, 아무도 없으면 방이 없어진다
// 4. 장애물 구간 24종 (BLOCKS). 판마다 seed 로 섞어서 결승선까지 들어가는 만큼 차례로 놓는다 (layoutOf). 맞으면 넘어지지 않고 밀려나며 잠깐 못 움직인다
//    경주장에서는 직업에 상관없이 점프·구르기만 (공중제비·텔레포트·닌자 대시 없음), 내려앉고 잠깐 쉬어야 다시 뛴다
//    통나무 · 쿠션 주먹 · 빙글 막대 · 줄넘기 · 회전문 · 거꾸로 길 · 십자 막대 · 선풍기 · 시소(물) · 빙글 원판 · 꽝 발판 · 종이 문
//    · 오르락 기둥(물) · 도토리 · 흔들 망치 · 담장 원판 · 롤러 허들 · 팽이 · 둥실 구름(물) · 연잎(물) · 무너지는 다리(물) · 두더지 · 물총 꽃 · 비눗방울
//    물에 빠지면 그 구간 앞(respawnZ)에서 다시. 물음표 발판의 꽝은 FAKE_SHAKE 초 덜덜 떨다 떨어진다
// 5. 결승선을 먼저 넘은 차례로 등수. 모두 들어오거나 RUN 초가 지나면 끝 → 결과를 보여 주고 모두 대기실로
// 6. 잡기: 경주장에서 친구 곁(GRAB.reach m)에서 F → 그 친구가 GRAB.time 초 동안 느려진다 (GRAB.slow 배). 한 번 잡으면 GRAB.again 초 쉬어야 다시
// 7. 상: 둘 이상 달렸으면 1·2·3등 30·20·10원, 나머지 완주 5원 (혼자 달리면 완주 5원만)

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
// 놀이터 포탈 (광장 들판 포탈 맞은편, 분수를 바라봄) · 경주장에서 마을로 나가는 포탈 (대기실 뒤 · 결승선 뒤)
export const PLAY_PORTAL = { name: '놀이터', x: -3.6, z: 14.9, rot: Math.atan2(3.6, 5 - 14.9) }; // 넓힌 광장(가운데 0, 5) 남쪽 큰길 어귀 서쪽, 광장 가운데를 바라봄 (들판 포탈과 마주 선 문 한 쌍)
export const RACE_EXITS = [
  { name: '마을', x: RACE.x, z: RACE.z0 + 1.5, rot: 0 },
  { name: '마을', x: RACE.x, z: RACE.z1 - 2, rot: Math.PI },
];
// 놀이 목록 (포탈 창에 보이는 것). 놀이가 늘면 여기에 붙인다
export const PLAYS = [
  { id: 'race', icon: '🏃', name: '장애물 달리기', about: '친구들과 함께 출발해서 장애물을 피해 결승선까지 달려요!' },
  { id: 'duel', icon: '🏹', name: '활쏘기 대결', about: '두 팀으로 나눠 활을 쏘며 겨뤄요. (최대 10:10)' },
  { id: 'burger', icon: '🍔', name: '햄버거 가게', about: '주문대로 햄버거를 빨리 만들어요! 번·베이컨은 타지 않게 구워요' },
];

// 방 자리: 자리 k 경주장은 기준 길(x RACE.x)을 slotOff(k) 만큼 옮긴 같은 모양. 아래 판정들은 모두 기준 길 좌표(localX)로 한다
export const slotOff = (k) => SLOT_X[k] - RACE.x;
const slotNear = (x) => SLOT_X.findIndex((sx) => Math.abs(x - sx) < 25);
export const localX = (x) => { const k = slotNear(x); return k < 0 ? x : x - slotOff(k); }; // 기준 길 좌표로
export const raceSlot = (x, z) => (z > RACE.z0 - 20 && z < RACE.z1 + 20 ? slotNear(x) : -1);
export const inRace = (x, z) => raceSlot(x, z) >= 0;
const EXIT_PILLARS = RACE_EXITS.flatMap((p) => [-0.85, 0.85].map((k) => ({ x: p.x + k, z: p.z }))); // 나가는 포탈 기둥 (PORTAL.half, 포탈이 z 쪽을 바라봄)

// ── 장애물 구간 ── 구간마다 길이(len m)와 물 자리(water: 구간 안 z 범위, 발판 밖이면 퐁당). 아래 자리는 모두 구간 앞에서 잰 z
// 판마다 layoutOf(seed) 가 섞어서 GAP 이상 띄워 놓고, courseOf(seed) 가 모든 장애물을 경주장 z 로 옮겨 둔다 (서버·화면 같은 결과)
export const BLOCKS = {
  logs: { len: 26 }, punch: { len: 18 }, bar: { len: 13 }, ropes: { len: 11 }, turns: { len: 13 }, belt: { len: 15 },
  cross: { len: 12 }, fans: { len: 12 }, seesaw: { len: 13.5, water: [0.4, 13] }, disc: { len: 12.5 }, tiles: { len: 20 },
  doors: { len: 8 }, pillars: { len: 11.5, water: [0.4, 10.8] }, acorns: { len: 12 }, hammers: { len: 18 },
  spin: { len: 12 }, rollers: { len: 15 }, tops: { len: 13 }, clouds: { len: 13, water: [0.4, 12.6] },
  pads: { len: 13, water: [0.4, 12.6] }, bridges: { len: 14, water: [0.5, 13.5] }, moles: { len: 13 }, squirts: { len: 13 }, bubbles: { len: 13 },
};
const GAP = 2; // 구간 사이 빈 바닥 (가운데쯤이 다시 서는 자리)

// ① 굴러오는 통나무: 왼쪽·오른쪽 줄에 번갈아 LOG.every 초마다 하나씩, 구간 끝(from)에서 앞(to)으로 굴러온다
export const LOG = { speed: 3.5, every: 2.4, r: 0.4 };
export const SWEEP_POST = 0.45; // 빙글 막대 가운데 기둥 반지름 (부딪힘)
// 꽝 발판: 3칸 × 5줄, 한 칸 4m. 줄마다 진짜·꽝이 판마다 바뀐다. 줄마다 모양: 색 발판 · 물음표 흔들 발판 · 젤리
export const TILES = { cols: 3, rows: 5, size: 4 };
export const TILE_KIND = ['color', 'shake', 'jelly', 'shake', 'color'];
export const FAKE_SHAKE = 0.45; // 물음표 발판 꽝: 밟고 이만큼 버티면 떨어진다 (초)
export const tileKind = (i) => TILE_KIND[Math.floor(i / TILES.cols)];
// reach: 주먹이 뻗는 길이 (m) · size: 주먹 크기 배수 · push / time: 맞으면 밀려나는 빠르기와 시간
export const PUNCH = { reach: 5, size: 1.3, push: 14, time: 0.55 };
export const ROPE = { y: 1.78, r: 1.72 };
// 줄이 (가운데에서 dx m) 자리에서 축 아래로 처진 만큼. 난간 곁에서도 발밑까지 내려오게 가운데는 평평하고 양 끝만 올라간다
export const ropeSag = (dx) => ROPE.r * Math.max(0, 1 - (dx / (RACE.half + 0.4)) ** 8);
export const TURN_R = 1.8;
export const BELT = { speed: 2.4, apple: 0.55, lanes: [-3.5, 0.5, 3] };
export const FAN = { reach: 2.4, push: 5.5 };
export const SEESAW = { half: 5.2, depth: 3.2 };
export const PILLAR = { r: 1.5, sunk: -0.9 };
export const ACORN = { n: 5, period: 2.4, size: 1.6, r: 1.4 };
export const DOORS = { xs: [-4.8, -2.4, 0, 2.4, 4.8].map((x) => RACE.x + x), w: 2.2 };
export const DOOR_POSTS = [-3.6, -1.2, 1.2, 3.6].map((x) => RACE.x + x);
// 새 구간: 담장 원판 · 롤러 허들 · 팽이 · 둥실 구름 · 연잎 · 무너지는 다리 · 두더지 · 물총 꽃 · 비눗방울
export const SPIN = { r: 5.6, arm0: 0.8, arm1: 5.6, n: 3 }; // 원판 위 담장 셋 (가운데에서 arm0 ~ arm1 m)
export const ROLLER = { r: 0.4 }; // 길을 가로질러 누운 롤러 (점프로 넘는다. 점프 높이 0.85m 보다 낮아야 발이 안 묻힌다)
export const TOP = { n: 4, r: 1.2 };
export const CLOUD = { hx: 1.9, hz: 1.3, y: 0.5 };
export const PAD = { r: 1.25, period: 3.6, y: 0.05, pond: -0.25 };
export const BRIDGE = { n: 13, half: 1.2, xs: [-2.6, 2.6], y: 0.1 };
export const MOLE = { r: 0.85, period: 2.2 };
export const SQUIRT = { period: 3.6, push: 9 };
export const BUBBLE = { n: 9, period: 4.5 };

// 구간 순서: seed 로 섞고, 결승선까지 들어가는 만큼 앞에서부터 고른다. 남는 길이는 구간 사이에 고르게 나눈다
export function layoutOf(seed) {
  const rnd = rng((seed ^ 0x2c1b3c6d) >>> 0);
  const ids = Object.keys(BLOCKS);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const room = RACE.finish - RACE.gate - GAP;
  const pick = [];
  let used = 0;
  for (const id of ids) if (used + BLOCKS[id].len + GAP <= room) { pick.push(id); used += BLOCKS[id].len + GAP; }
  const extra = (room - used) / (pick.length + 1);
  let z = RACE.gate + GAP + extra;
  return pick.map((id) => { const b = { id, z0: z, z1: z + BLOCKS[id].len }; z = b.z1 + GAP + extra; return b; });
}

// 판 하나의 경주장: 장애물마다 경주장 z (x 는 기준 길). 없는 구간은 빈 배열 · null
const memo = new Map();
export function courseOf(seed) {
  if (memo.has(seed)) return memo.get(seed);
  const X = RACE.x;
  const C = {
    seed, blocks: layoutOf(seed), waters: [], logs: null, punches: [], sweepers: [], ropes: [], turns: [], belt: null, fans: [], seesaws: [],
    tiles: null, doors: null, pillars: [], acorns: null, hammers: [], spins: [], rollers: [], tops: null, clouds: [], pads: [], bridges: [], moles: [], squirts: [], bubbles: null,
  };
  for (const b of C.blocks) {
    const z = b.z0;
    const w = BLOCKS[b.id].water;
    if (w) C.waters.push({ z0: z + w[0], z1: z + w[1], id: b.id });
    switch (b.id) {
      case 'logs': C.logs = { from: z + 24.5, to: z + 1, z0: z }; break;
      case 'punch': [[-1, 3], [1, 7], [-1, 11], [1, 15]].forEach(([side, dz], i) => C.punches.push({ side, z: z + dz, i })); break;
      // 빙글 막대 (가운데에서 len m). w: 도는 빠르기(rad/s, 부호가 방향) · arms: 갈래 수 · tip: 끝 공 · disc: 바닥 원판 (서면 몸이 함께 돈다)
      case 'bar': C.sweepers.push({ kind: 'bar', z: z + 6.5, len: 5.7, w: 1.3, arms: 2 }); break;
      case 'cross': C.sweepers.push({ kind: 'cross', z: z + 6, len: 5.1, w: -0.75, arms: 4, tip: 0.42 }); break;
      case 'disc': C.sweepers.push({ kind: 'disc', z: z + 6.25, len: 5.4, w: -1.5, arms: 2, disc: { r: 5.6, w: 0.5 } }); break;
      // 줄넘기 둘: 줄마다 박자 ph · 빠르기 w 가 달라 같이 넘기 어렵다
      case 'ropes': C.ropes.push({ z: z + 2.5, ph: 0, w: 1 }, { z: z + 7.5, ph: 2.2, w: 1.18 }); break;
      case 'turns': for (const [x, dz, dir] of [[-4, 4, 1], [0, 4, -1], [4, 4, 1], [-2, 9.5, -1], [2, 9.5, 1]]) C.turns.push({ x: X + x, z: z + dz, dir }); break;
      case 'belt': C.belt = { z0: z + 0.5, z1: z + 14.5 }; break;
      case 'fans': C.fans.push(z + 3, z + 9); break;
      case 'seesaw': [2.1, 6.7, 11.3].forEach((dz, k) => C.seesaws.push({ z: z + dz, k })); break;
      case 'tiles': C.tiles = { z0: z }; break;
      case 'doors': C.doors = { zs: [z + 2, z + 6] }; break;
      case 'pillars': for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) C.pillars.push({ r, c, x: X + (c - 1) * 4, z: z + 2 + r * 3.6 }); break;
      case 'acorns': C.acorns = { spots: [[-3, 1.5], [2, 1.5], [-1, 5.5], [3.5, 6.5], [-4, 9.5], [1, 8], [-2, 4], [4, 10.5], [0, 10], [-4, 6], [3, 3.5], [-1.5, 8.5]].map(([x, dz]) => [X + x, z + dz]) }; break;
      // 흔들 망치: 머리 자리 x = 가운데 + amp·sin(w·t + ph). hx·hz: 머리 반폭 (공은 동그랗게) · push: 맞으면 밀려나는 빠르기
      case 'hammers': C.hammers.push(...[
        { kind: 'hammer', z: z + 3, ph: 0, hx: 0.75, hz: 0.7, push: 9 },
        { kind: 'squeaky', z: z + 9, ph: 2.1, hx: 0.8, hz: 0.95, push: 9 },
        { kind: 'ball', z: z + 15, ph: 4.2, hx: 1.0, hz: 1.0, push: 11, round: true },
      ].map((h) => ({ ...h, amp: 4.7, w: 1.7 }))); break;
      case 'spin': C.spins.push({ z: z + 6 }); break;
      case 'rollers': [2, 7.5, 13].forEach((dz, k) => C.rollers.push({ z: z + dz, sp: [2.6, 4.2, 3.4][k] })); break; // 한 번 뛰면 4.5m 쯤 날아가니, 내려앉아 쉬고 다시 뛸 만큼 띄운다
      case 'tops': C.tops = { z: z + 6.5 }; break;
      case 'clouds': [[2.5, 1.1], [6.5, 1.5], [10.5, 1.25]].forEach(([dz, sp], k) => C.clouds.push({ z: z + dz, sp, k })); break;
      case 'pads': [[1.9, [-4, 0, 4]], [4.7, [-2, 2]], [7.5, [-4, 0, 4]], [10.3, [-2, 2]]].forEach(([dz, xs]) => xs.forEach((x) => C.pads.push({ x: X + x, z: z + dz, k: C.pads.length }))); break;
      case 'bridges': BRIDGE.xs.forEach((x, k) => C.bridges.push({ x: X + x, z0: z + 0.5, k })); break;
      case 'moles': { const ORDER = [0, 4, 8, 2, 6, 1, 5, 3, 7]; [[-3.8, 0, 3.8], [-1.9, 1.9, 4.9], [-4.9, -1.9, 1.9]].forEach((xs, r) => xs.forEach((x, c) => C.moles.push({ x: X + x, z: z + 2.5 + r * 4, off: (ORDER[r * 3 + c] % 5) / 5 }))); break; } // 두 마리씩 함께 · 줄마다 어긋나게 놓아 곧장 달리면 어디로 가든 구멍을 만난다
      case 'squirts': [[-1, 1.5], [1, 4.5], [-1, 7.5], [1, 10.5]].forEach(([side, dz], k) => C.squirts.push({ side, z: z + dz, k })); break;
      case 'bubbles': C.bubbles = { z0: z }; break;
    }
  }
  if (memo.size > 64) memo.clear();
  memo.set(seed, C);
  return C;
}
// 방 자리마다 지금 경주장 (서버는 판이 시작할 때, 화면은 'race' 알림을 받을 때 정한다). 정하기 전에는 seed 1
const SLOT_SEED = SLOT_X.map(() => 1);
export const setCourse = (slot, seed) => { if (slot >= 0) SLOT_SEED[slot] = seed; };
export const courseAt = (wx) => courseOf(SLOT_SEED[Math.max(0, slotNear(wx))]);
// 어느 구간 안인지 (앞뒤 m 만큼 넓혀 본다)
export const blockAt = (C, z, pad = 0) => C.blocks.find((b) => z >= b.z0 - pad && z <= b.z1 + pad);

// 물에 빠지면 다시 서는 자리 (z): 빠진 구간 바로 앞 빈 바닥
export const respawnZ = (C, z) => { const b = blockAt(C, z, 1); return b ? b.z0 - 1 : RACE.gate + 1; };
export const inWater = (C, z) => C.waters.some((w) => z > w.z0 && z < w.z1);

export function punchAt(p, t) {
  const u = (t * 0.6 + p.i * 0.25) % 1;
  const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const M = PUNCH.reach;
  const ext = u < 0.15 ? 0.35 - 0.25 * sm(0, 0.15, u) : u < 0.22 ? 0.1 + (M - 0.1) * sm(0.15, 0.22, u) : u < 0.35 ? M : M - (M - 0.35) * sm(0.35, 0.85, u); // 움츠렸다 → 퐁! → 잠깐 → 천천히 돌아감
  return { ext, x: RACE.x + p.side * (RACE.half - ext - 0.3 * PUNCH.size), punching: u > 0.15 && u < 0.35 };
}
export const ropeAngle = (rp, t) => rp.w * 3.6 * t - 2.4 * Math.cos(0.5 * t) + rp.ph;
// 줄의 (기준 x) 자리 높이·z
export function ropeAt(rp, x, t) {
  const r = ropeSag(x - RACE.x);
  const a = ropeAngle(rp, t);
  return { y: ROPE.y - r * Math.cos(a), z: rp.z + r * Math.sin(a) };
}
export const turnAngle = (d, t) => d.dir * t * 1.1;
// 거꾸로 길의 사과: 줄(x)마다 굴러온다
export function applesAt(C, t) {
  if (!C.belt) return [];
  return BELT.lanes.map((x, i) => {
    const u = (t * 0.22 + i / 3) % 1;
    return { x: RACE.x + x, z: C.belt.z1 - u * (C.belt.z1 - C.belt.z0), u };
  });
}
export const fanOn = (t) => t % 6 < 4.5; // 6초 중 4.5초 분다
export const seesawTilt = (s, t) => 0.24 * Math.sin(t * 1.1 + s.k * 2.1);
export const pillarY = (p, t) => -1.3 + 1.3 * (0.5 + 0.5 * Math.sin(t * 1.6 + p.r * 1.2 - p.c * 0.6));
export const spinAngle = (t) => 7 * Math.sin(t * 0.24); // 멈칫했다가 거꾸로 돈다
export const spinSpeed = (t) => 7 * 0.24 * Math.cos(t * 0.24);
export const topAt = (C, k, t) => ({ x: RACE.x + 4.5 * Math.sin(t * (1 + k * 0.12) + k * 2.1), z: C.tops.z + 4.8 * Math.sin(t * (0.66 + k * 0.08) + k * 1.7) });
export const cloudX = (c, t) => RACE.x + 3.6 * Math.sin(t * c.sp + c.k * 2);
// 연잎이 가라앉은 정도 (0 떠 있음 ~ 1 잠김) · 떨림
export function padDown(p, t) {
  const u = ((t + p.k * 0.71) % PAD.period) / PAD.period;
  const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  return { down: u < 0.58 ? 0 : u < 0.64 ? sm(0.58, 0.64, u) : u < 0.9 ? 1 : 1 - sm(0.9, 0.98, u), shake: u > 0.45 && u < 0.58 };
}
// 무너지는 다리: 앞머리(판자 번호)가 출발 쪽부터 지나가며 판자가 떨어진다. 판자 k 가 앞머리를 지난 만큼 (d > 0 이면 떨어지는 중)
export const bridgeFront = (b, t) => ((t * 0.17 + b.k * 0.5) % 1) * (BRIDGE.n + 6) - 3;
export const moleU = (m, t) => (t / MOLE.period + m.off) % 1;
export const moleUp = (u) => u > 0.8 && u < 0.95; // 솟아 있는 때
// 물총 꽃: 쏘는 중인지 · 물줄기가 앞뒤로 훑는 만큼 (건너편 끝에서 z 차이)
export function squirtAt(q, t) {
  const u = ((t + q.k * SQUIRT.period / 4) % SQUIRT.period) / SQUIRT.period;
  return { u, on: u > 0.27 && u < 0.65, aim: 1.8 * Math.sin(((u - 0.27) / 0.38) * Math.PI * 2) };
}
export function bubbleAt(C, k, t) {
  const u = ((t + (k * BUBBLE.period) / BUBBLE.n) % BUBBLE.period) / BUBBLE.period;
  const r = 0.7 + (k % 3) * 0.3;
  return {
    u, r,
    x: RACE.x - RACE.half + u * (RACE.half * 2 + 0.5),
    y: (k % 3 === 2 ? 1.4 : 0.55) + r * 0.6 + 0.35 * Math.sin(t * 2 + k),
    z: C.bubbles.z0 + 1 + ((k * 0.53) % 1) * 11 + 0.6 * Math.sin(t * 0.8 + k),
  };
}

// 발 디딘 곳 높이 (시소·기둥·구름·연잎·다리 위면 그 높이, 물 위 빈 곳이면 null = 빠짐, 그 밖은 0). x 는 기준 길 좌표
export function groundAt(C, x, z, t) {
  const w = C.waters.find((v) => z > v.z0 && z < v.z1);
  if (!w) return 0;
  if (w.id === 'seesaw') for (const s of C.seesaws) if (Math.abs(z - s.z) < SEESAW.depth / 2 && Math.abs(x - RACE.x) < SEESAW.half) return 0.2 + 0.18 + (x - RACE.x) * Math.sin(seesawTilt(s, t));
  if (w.id === 'pillars') for (const p of C.pillars) if (Math.hypot(x - p.x, z - p.z) < PILLAR.r) { const y = pillarY(p, t); return y > PILLAR.sunk ? y : null; }
  if (w.id === 'clouds') for (const c of C.clouds) if (Math.hypot((x - cloudX(c, t)) / CLOUD.hx, (z - c.z) / CLOUD.hz) < 1) return CLOUD.y;
  if (w.id === 'pads') for (const p of C.pads) if (Math.hypot(x - p.x, z - p.z) < PAD.r) { const d = padDown(p, t).down; return d < 0.5 ? PAD.y - 0.9 * d : null; }
  if (w.id === 'bridges') for (const b of C.bridges) {
    const k = Math.floor(z - b.z0);
    if (Math.abs(x - b.x) < BRIDGE.half && k >= 0 && k < BRIDGE.n && bridgeFront(b, t) - k < 0.25) return BRIDGE.y;
  }
  return null;
}

// 경주장 막힌 곳 (서버도 같은 판정): 길 바깥 · 빙글 막대 기둥 · 회전문 기둥 · 종이 문 사이 기둥
export function raceBlocked(wx, z, radius) {
  const x = localX(wx);
  if (EXIT_PILLARS.some((c) => Math.hypot(x - c.x, z - c.z) < 0.22 + radius)) return true;
  if (Math.abs(x - RACE.x) > RACE.half - radius || z < RACE.z0 + radius || z > RACE.z1 - radius) return true;
  const C = courseAt(wx);
  if (C.sweepers.some((s) => Math.hypot(x - RACE.x, z - s.z) < SWEEP_POST + radius)) return true;
  if (C.turns.some((d) => Math.hypot(x - d.x, z - d.z) < 0.2 + radius)) return true;
  return !!C.doors && C.doors.zs.some((dz) => Math.abs(z - dz) < 0.2 + radius) && DOOR_POSTS.some((px) => Math.abs(x - px) < 0.15 + radius);
}

// t: 모두 같은 시계 (서버 시각, 초). 지금 굴러오는 통나무들 [{ k: 몇 번째 통나무, x0, x1, z }]
export function logsAt(C, t) {
  const L = C.logs;
  if (!L) return [];
  const life = (L.from - L.to) / LOG.speed;
  const out = [];
  for (let k = Math.floor((t - life) / LOG.every); k <= Math.floor(t / LOG.every); k++) {
    const z = L.from - (t - k * LOG.every) * LOG.speed;
    if (z > L.from || z < L.to) continue;
    const left = ((k % 2) + 2) % 2 === 0;
    out.push({ k, x0: left ? RACE.x - RACE.half : RACE.x, x1: left ? RACE.x : RACE.x + RACE.half, z });
  }
  return out;
}
export const sweepAngle = (s, t) => (s.w * t) % (Math.PI * 2);
export const hammerX = (h, t) => RACE.x + h.amp * Math.sin(h.w * t + h.ph);
// 하늘에서 도토리: 그림자가 진해지다 u 0.5 에 떨어진다 (k 번째 도토리, 같은 시계)
export function acornAt(C, k, t) {
  const tt = t + (k * ACORN.period) / ACORN.n;
  const u = (tt % ACORN.period) / ACORN.period;
  const spots = C.acorns.spots;
  const [x, z] = spots[(Math.floor(tt / ACORN.period) * ACORN.n + k) % spots.length];
  return { x, z, u };
}
export const doorAt = (x) => DOORS.xs.findIndex((dx) => Math.abs(x - dx) < DOORS.w / 2);

// 꽝 발판 배치: seed 로 정한다 (서버가 판마다 seed 를 정해 알린다). 돌려주는 것: 칸 번호(줄 × 3 + 칸)마다 진짜면 true
// 진짜 길 하나는 꼭 이어진다: 줄마다 한 칸씩, 옆으로 한 칸까지만 옮기고, 옮길 때는 그 줄의 옮길 칸도 진짜
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// 종이 문마다 진짜면 true (벽마다 진짜 둘)
export function doorsOf(seed) {
  return [0, 1].flatMap((w) => {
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
// (x, z) 가 밟고 있는 발판 번호 (발판 구역 밖이거나 꽝 발판 구간이 없으면 -1)
export function tileAt(C, x, z) {
  if (!C.tiles) return -1;
  const col = Math.floor((x - (RACE.x - RACE.half)) / TILES.size);
  const row = Math.floor((z - C.tiles.z0) / TILES.size);
  return col >= 0 && col < TILES.cols && row >= 0 && row < TILES.rows ? row * TILES.cols + col : -1;
}
export const tileCenter = (C, i) => ({ x: RACE.x - RACE.half + (i % TILES.cols + 0.5) * TILES.size, z: C.tiles.z0 + (Math.floor(i / TILES.cols) + 0.5) * TILES.size });

// 상: 등수(0부터) · 달린 사람 수 → 코인
export const racePrize = (rank, racers) => (racers >= 2 && rank < RACE_PRIZE.length ? RACE_PRIZE[rank] : RACE_FINISH_PRIZE);
