// 놀이터 · 활쏘기 대결 (규칙 · 맵). 화면(client/src/duel.js)과 서버(server/duel.js)가 함께 쓴다
// 이 파일은 다른 shared 파일을 불러오지 않는다 (world.js·house.js 가 막힘·보이는 범위에서 이 파일을 쓴다)
//
// ── 규칙 ──
// 1. 광장 놀이터 포탈 → '활쏘기 대결' → 방 목록. 방을 만들 때 1:1 · 2:2 를 고른다 (방장). 방마다 대결장이 따로 (DUEL_SLOT_X)
// 2. 들어오면 사람이 적은 팀(0 빨강 · 1 파랑)에 선다. 대기 중에는 팀을 바꿀 수 있다
// 3. 두 팀이 다 차고 (팀마다 mode 명) 방장 말고 모두 준비하면 방장이 출발 → 라운드
// 4. 라운드: 양 끝 자리에서 DUEL_TIME.ready 초 3·2·1 → 싸움 DUEL_TIME.round 초. 한 팀이 다 쓰러지면 끝
//    시간이 다 되면 남은 체력 합이 많은 팀이 이긴다 (같으면 그 라운드는 다시)
// 5. DUEL_WIN 라운드를 먼저 이긴 팀이 승리 → 이긴 팀 DUEL_PRIZE.win, 진 팀 DUEL_PRIZE.lose 코인 → 모두 대기로
// 6. 싸우는 중에 한 팀이 다 나가면 남은 팀이 이긴다
// 7. 대결장에서는 가방과 상관없이 나무 활을 들고, 화살통은 DUEL_AMMO.n 발 (다 쓰거나 R 을 누르면 DUEL_AMMO.reload 초 뒤 다시 참). 스킬은 못 쓴다
// 8. 맞히기: 쏜 사람 화면이 상대 팀 친구 몸에 닿았는지 보고 'duelHit' 으로 알린다. 체력은 서버가 센다 (duelDamage)
//    맞는 곳은 그린 몸 그대로 (머리·몸통·팔·다리, client/src/duel-hit.js): 엄폐물 밖으로 조금이라도 나온 곳에 맞으면 맞음
//    머리에 맞으면 몸통 한가운데보다 DUEL_DMG.head 배 (끝까지 당기면 두 방에 쓰러짐. 머리가 커서 한 방이면 너무 쉬웠다). 몸은 몸통 가운데에 가까울수록 세고 팔·다리 끝으로 갈수록 약하다 (k). 같은 팀은 화살이 지나간다
// 9. 숨기: 큰 바위는 키보다 훨씬 크고 넓어서 뒤에 서면 몸이 가려진다 (사라지는 판정은 없다. 바위에 그대로 가려 안 보일 뿐)

export const DUEL_SLOT_X = [170, 230, 290, -170, -230, -290]; // 방마다 대결장 가운데 x (m)
// 대결장: 섬 남쪽 바다 너머 (집 방들은 |x| < 60 이라 겹치지 않는다). 가운데 z · 반폭 hx · 반길이 hz (두 팀은 z 양 끝에서 마주 본다)
export const ARENA = { z: -230, hx: 16, hz: 20 }; // 32 × 40m. 시작 자리끼리 36m: 화살 사거리(20m)보다 멀어 앞으로 나가야 맞힐 수 있다 (자리 간격 60m 안)
export const DUEL_TIME = { ready: 3, round: 90, between: 3, end: 6 }; // 초
export const DUEL_WIN = 3;
export const DUEL_HP = 100;
export const DUEL_PRIZE = { win: 20, lose: 5 };
export const DUEL_AMMO = { n: 30, reload: 2 }; // 화살통 발 수 · 다시 채우는 초 (다 쓰거나 R)
export const DUEL_DMG = { min: 12, max: 34, far: 0.35, head: 1.5 }; // 덜 당기면 min, 끝까지 당기면 max (몸통 3발에 쓰러짐) · far: 팔다리 끝에 맞으면 이 배 · head: 머리는 이 배 (끝까지 당기면 51, 2발)
export const DUEL_HIT_GAP = 0.12; // 한 사람이 맞힐 수 있는 가장 짧은 간격 (초)
export const DUEL_MODES = [1, 2]; // 팀 인원 (1:1 · 2:2)
export const TEAM = [{ name: '빨강', icon: '🔴', color: 0xe8584a }, { name: '파랑', icon: '🔵', color: 0x4a8fe8 }];
// 대결장에서 마을로 나가는 포탈 (가운데 x 에서 떨어진 자리): 서쪽 벽, 안쪽(+x)을 바라봄
export const DUEL_EXIT = { name: '마을', dx: -ARENA.hx + 1.2, z: ARENA.z + 2.5, rot: Math.PI / 2 }; // 옆 바위(z 0)를 비켜서

export const duelSlot = (x, z) => (Math.abs(z - ARENA.z) < ARENA.hz + 6 ? DUEL_SLOT_X.findIndex((sx) => Math.abs(x - sx) < ARENA.hx + 6) : -1);
export const inArena = (x, z) => duelSlot(x, z) >= 0;
export const duelExit = (slot) => ({ ...DUEL_EXIT, x: DUEL_SLOT_X[slot] + DUEL_EXIT.dx });
// 팀 시작 자리 (i: 팀 안 차례, n: 팀 인원): 빨강은 -z 끝, 파랑은 +z 끝
export const duelSpawn = (slot, team, i, n) => ({
  x: DUEL_SLOT_X[slot] + (i - (n - 1) / 2) * 3,
  z: ARENA.z + (team ? 1 : -1) * (ARENA.hz - 2),
});

// 엄폐물 (대결장 가운데에서 떨어진 자리 x·z, 크기 w(x)·d(z)·높이 h, m). 좌우·앞뒤로 똑같이 놓아 두 팀이 같은 조건
// 캐릭터 키 약 1.55m, 조준해 쏜 화살은 약 0.7m 높이로 날아간다
//   rock 큰 바위 (키의 두 배 가까이 크고 넓어 뒤에 서면 몸이 다 가려진다) · bush 덤불 (무릎 높이: 걸어서는 돌아가야 하고, 화살은 넘어간다. 덜 당겨 낮게 날면 박힌다)
//   log 쓰러진 통나무 (시작 자리 앞: 서서 쏜 화살은 막고 머리는 보인다. 점프해서 쏘면 넘어간다)
//   tree 나무 (몸통이 가늘어 옆으로 비켜 쏘기 좋다. 잎은 높이 있어 그림만) · stump 그루터기 (통나무처럼 허리 높이)
const COVER_KIND = { rock: 2.8, bush: 0.5, log: 1.0, tree: 4, stump: 0.9 };
export const COVERS = [
  ['rock', 0, 0, 4.4, 2.4],
  ...[-1, 1].map((s) => ['rock', s * 8, 0, 3, 2.6]),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['rock', s * 11, t * 10, 3.4, 2.4])),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['bush', s * 4, t * 6, 2.8, 1])),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['bush', s * 13, t * 5, 2.4, 1])),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['bush', s * 8, t * 15, 2.6, 1])),
  ...[-1, 1].map((t) => ['log', 0, t * 12, 3.6, 1]),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['log', s * 12, t * 16, 3, 1])),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['tree', s * 5, t * 3, 0.9, 0.9])),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['tree', s * 14, t * 12, 0.9, 0.9])),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['tree', s * 5.5, t * 14, 0.9, 0.9])),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['stump', s * 6.5, t * 9, 1, 1])),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['stump', s * 2, t * 8.5, 1, 1])),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ['rock', s * 7, t * 18, 2, 1.6])),
  ...[-1, 1].map((t) => ['bush', 0, t * 6.5, 2.4, 1]),
  ...[-1, 1].map((s) => ['bush', s * 10.5, 0, 1, 2.6]),
].map(([kind, x, z, w, d]) => ({ kind, x, z, w, d, h: COVER_KIND[kind] }));
const coverAt = (k, x, z, r) => COVERS.find((c) => Math.abs(x - DUEL_SLOT_X[k] - c.x) < c.w / 2 + r && Math.abs(z - ARENA.z - c.z) < c.d / 2 + r);

// 막힌 곳 (서버도 같은 판정): 울타리 밖 · 엄폐물 · 나가는 포탈 기둥 (포탈 half 0.85, 기둥 0.22)
export function arenaBlocked(x, z, radius) {
  const k = duelSlot(x, z);
  const cx = DUEL_SLOT_X[k];
  if (Math.abs(x - cx) > ARENA.hx - radius || Math.abs(z - ARENA.z) > ARENA.hz - radius) return true;
  if (coverAt(k, x, z, radius)) return true;
  const e = duelExit(k);
  return [-0.85, 0.85].some((s) => Math.hypot(x - (e.x + Math.cos(e.rot) * s), z - (e.z - Math.sin(e.rot) * s)) < 0.22 + radius);
}

// 화살이 막히는지 (높이 y, m): 엄폐물은 그 높이까지, 울타리(0.5m)는 밖으로 나가는 화살
// covers: false 면 울타리만 (화면은 엄폐물 그린 모양으로 따로 본다: client/src/duel.js coverRay)
export function arenaShotBlocked(x, z, y, covers = true) {
  const k = duelSlot(x, z);
  if (Math.abs(x - DUEL_SLOT_X[k]) > ARENA.hx + 0.2 || Math.abs(z - ARENA.z) > ARENA.hz + 0.2) return y < 0.5;
  return covers && y < (coverAt(k, x, z, 0)?.h ?? 0);
}

// 한 발 피해 (power: 시위를 당긴 정도 0~1 · head: 머리면 DUEL_DMG.head 배 · k: 몸통 가운데에 가까운 정도 1~0)
const clamp01 = (n) => Math.min(1, Math.max(0, Number(n) || 0));
export const duelDamage = (power, head, k = 1) => {
  const base = DUEL_DMG.min + (DUEL_DMG.max - DUEL_DMG.min) * clamp01(power);
  return Math.round(head ? base * DUEL_DMG.head : base * (DUEL_DMG.far + (1 - DUEL_DMG.far) * clamp01(k)));
};


// 라운드 승자: hp = [[팀, 체력]…] (싸우는 사람), timeUp: 시간이 다 됐는지 → 0 · 1 (이긴 팀) · -1 (비김, 다시) · null (아직)
export function roundWinner(hp, timeUp) {
  const alive = [0, 1].map((t) => hp.some(([tm, h]) => tm === t && h > 0));
  if (!alive[0] || !alive[1]) return alive[0] ? 0 : alive[1] ? 1 : -1;
  if (!timeUp) return null;
  const sum = [0, 1].map((t) => hp.reduce((s, [tm, h]) => s + (tm === t ? h : 0), 0));
  return sum[0] === sum[1] ? -1 : sum[0] > sum[1] ? 0 : 1;
}
