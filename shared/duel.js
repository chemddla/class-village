// 놀이터 · 활쏘기 대결 (규칙 · 맵). 화면(client/src/duel.js)과 서버(server/duel.js)가 함께 쓴다
// 이 파일은 다른 shared 파일을 불러오지 않는다 (world.js·house.js 가 막힘·보이는 범위에서 이 파일을 쓴다)
//
// ── 규칙 ──
// 1. 광장 놀이터 포탈 → '활쏘기 대결' → 방 목록. 방은 한 가지 (팀마다 DUEL_TEAM_MAX 명까지, 최대 5:5). 방마다 대결장이 따로 (DUEL_SLOT_X)
// 2. 들어오면 사람이 적은 팀(0 빨강 · 1 파랑)에 선다. 대기 중에는 팀을 바꿀 수 있다. 대결 중에도 자리가 있으면 들어와 다음 라운드부터 싸운다 (그동안은 팀원을 따라 본다)
// 3. 두 팀에 한 명 이상씩 있고 방장 말고 모두 준비하면 방장이 출발 → 라운드 (사람 수가 달라도 된다)
// 4. 라운드: 양 끝 자리에서 DUEL_TIME.ready 초 3·2·1 → 싸움 DUEL_TIME.round 초. 한 팀이 다 쓰러지면 끝
//    시간이 다 되면 남은 체력 합이 많은 팀이 이긴다 (같으면 그 라운드는 다시)
// 5. DUEL_WIN 라운드를 먼저 이긴 팀이 승리 → 이긴 팀 DUEL_PRIZE.win, 진 팀 DUEL_PRIZE.lose 코인 → 모두 대기로
// 6. 싸우는 중에 한 팀이 다 나가면 남은 팀이 이긴다
// 7. 대결장에서는 가방과 상관없이 나무 활을 들고, 화살통은 DUEL_AMMO.n 발 (다 쓰거나 R 을 누르면 DUEL_AMMO.reload 초 뒤 다시 참). 스킬은 못 쓴다
// 8. 맞히기: 쏜 사람 화면이 상대 팀 친구 몸에 닿았는지 보고 'duelHit' 으로 알린다. 체력은 서버가 센다 (duelDamage)
//    맞는 곳은 그린 몸 그대로 (머리·몸통·팔·다리, client/src/duel-hit.js): 엄폐물 밖으로 조금이라도 나온 곳에 맞으면 맞음
//    머리에 맞으면 몸통 한가운데보다 DUEL_DMG.head 배 (끝까지 당기면 두 방에 쓰러짐. 머리가 커서 한 방이면 너무 쉬웠다). 몸은 몸통 가운데에 가까울수록 세고 팔·다리 끝으로 갈수록 약하다 (k). 같은 팀은 화살이 지나간다
// 9. 숨기: 큰 바위·울타리·장작 더미는 키보다 훨씬 커서 뒤에 서면 몸이 가려진다 (사라지는 판정은 없다. 그대로 가려 안 보일 뿐)
// 10. 화살은 대결장에서 DUEL_RANGE m 까지 날아간다 (마을 활보다 멀리: 맵이 넓어서)

export const DUEL_SLOT_X = [130, 230, -130, -230]; // 방마다 대결장 가운데 x (m). 맵이 넓어 네 곳 (cm 16비트 · 집 방 |x| < 60 안쪽은 못 쓴다)
// 대결장: 섬 남쪽 바다 너머 (집 방들은 |x| < 60 이라 겹치지 않는다). 가운데 z · 반폭 hx · 반길이 hz (두 팀은 z 양 끝에서 마주 본다)
// z 는 경주장(raceSlot: z > -166)과 겹치지 않게 -235 (대결장 판정은 z < -169)
export const ARENA = { z: -235, hx: 40, hz: 60 }; // 80 × 120m (5:5). 시작 자리끼리 116m. 시작 자리 앞 벽이 상대 쪽을 가려 처음부터 서로 보이지 않는다
export const DUEL_TIME = { ready: 3, round: 150, between: 3, end: 6 }; // 초 (맵이 넓어 라운드를 길게)
export const DUEL_RANGE = 80; // 대결장 화살 사거리 (m)
export const DUEL_WIN = 3;
export const DUEL_HP = 100;
export const DUEL_PRIZE = { win: 20, lose: 5 };
export const DUEL_AMMO = { n: 30, reload: 2 }; // 화살통 발 수 · 다시 채우는 초 (다 쓰거나 R)
export const DUEL_DMG = { min: 12, max: 34, far: 0.35, head: 1.5 }; // 덜 당기면 min, 끝까지 당기면 max (몸통 3발에 쓰러짐) · far: 팔다리 끝에 맞으면 이 배 · head: 머리는 이 배 (끝까지 당기면 51, 2발)
export const DUEL_HIT_GAP = 0.12; // 한 사람이 맞힐 수 있는 가장 짧은 간격 (초)
export const DUEL_TEAM_MAX = 5; // 팀마다 최대 인원 (5:5)
export const TEAM = [{ name: '빨강', icon: '🔴', color: 0xe8584a }, { name: '파랑', icon: '🔵', color: 0x4a8fe8 }];
// 대결장에서 마을로 나가는 포탈 (가운데 x 에서 떨어진 자리): 서쪽 벽, 안쪽(+x)을 바라봄
export const DUEL_EXIT = { name: '마을', dx: -ARENA.hx + 1.2, z: ARENA.z + 2.5, rot: Math.PI / 2 }; // 가운데 줄 서쪽 끝 (둘레는 비워 둔다)

export const duelSlot = (x, z) => (Math.abs(z - ARENA.z) < ARENA.hz + 6 ? DUEL_SLOT_X.findIndex((sx) => Math.abs(x - sx) < ARENA.hx + 6) : -1);
export const inArena = (x, z) => duelSlot(x, z) >= 0;
export const duelExit = (slot) => ({ ...DUEL_EXIT, x: DUEL_SLOT_X[slot] + DUEL_EXIT.dx });
// 팀 시작 자리 (i: 팀 안 차례, n: 팀 인원): 빨강은 -z 끝, 파랑은 +z 끝
export const duelSpawn = (slot, team, i, n) => ({
  x: DUEL_SLOT_X[slot] + (i - (n - 1) / 2) * 3,
  z: ARENA.z + (team ? 1 : -1) * (ARENA.hz - 2),
});

// 엄폐물 (대결장 가운데에서 떨어진 자리 x·z, 크기 w(x)·d(z)·높이 h, m). 가운데를 기준으로 반 바퀴 돌려 놓아 두 팀이 같은 조건 (아래 HALF)
// 캐릭터 키 약 1.55m, 조준해 쏜 화살은 약 0.7m 높이로 날아간다. 모두 네모 칸 (막힘 판정이 x·z 네모라 벽·건물도 네모 여럿으로 짓는다)
//   자연: rock 큰 바위 · cliff 큰 바위 더미 · bush 덤불 (무릎 높이, 화살은 넘어간다) · log 쓰러진 통나무 · tree 나무 · stump 그루터기
//   지형 (서든어택 맵처럼, 나무 쓰는 시대 모양): wall 나무 울타리 (통나무 목책, 키의 두 배: 집·골목을 만든다) · sill 낮은 목책 (울타리 사이 허리 높이 창 자리: 넘겨 쏠 수 있다)
//     low 모래주머니 (허리 높이: 앉으면 숨고 서면 머리가 보인다) · crate 나무 상자 (허리 높이) · crates 쌓은 상자 (키보다 높다)
//     box 장작 더미 (키보다 높고 길다: 장작 골목) · pillar 돌기둥 (몸 하나 숨는 폭) · barrel 나무통 (허리 높이, 작다)
//     fence 나무 담장 (키만큼, 얇다) · cart 건초 수레 (어깨 높이: 서면 머리만 보인다)
const COVER_KIND = { rock: 2.8, bush: 0.5, log: 1.0, tree: 4, stump: 0.9, cliff: 4.2, wall: 3.4, sill: 1.1, low: 1.0, crate: 1.2, crates: 2.4, box: 2.7, pillar: 3.4, barrel: 1.1, fence: 1.7, cart: 1.5 };
// 빨강 쪽 반(-z)만 손으로 놓고, 파랑 쪽은 가운데를 기준으로 반 바퀴 돌린 자리 (x·z 둘 다 뒤집음). 두 팀이 보는 맵은 똑같다
// 짜임 (빨강 쪽에서 상대를 볼 때): 가운데 목책 창고 (문 넷, 지붕 없음) · 왼쪽 장작 야적장 · 오른쪽 마을 길 (창문 있는 집 둘, 수레, 담장)
//   · 가운데 마당 (모래주머니 진지, 기둥, 수레, 나무통) · 줄을 나누는 긴 울타리 (사이사이 건너가는 틈)
// 파랑 쪽에 그대로 돌아가니, 나가는 포탈 (x -38.8, z 2.5) 의 짝 자리 (x 34~40, z -4.5~-0.5) 는 비워 둔다
const W = 0.6; // 벽 두께
const B = 0.9; // 나무통 지름
const HALF = [
  // 시작 자리 (z -58): 앞 가림 울타리 (창고 문과 일직선이라 처음부터 마주 보이지 않게) · 기둥 · ㄷ자 모래주머니 진지 · 나무통
  ['wall', 0, -49, 18, 0.8], ['pillar', -11, -49, 1, 1], ['pillar', 11, -49, 1, 1],
  ['low', -20, -52, 6, 0.8], ['low', -23, -54.5, 0.8, 4.2], ['low', 20, -52, 6, 0.8], ['low', 23, -54.5, 0.8, 4.2],
  ['barrel', -13, -56, B, B], ['barrel', -13.9, -55.2, B, B], ['barrel', 14, -57, B, B],
  ['crates', -10.5, -45, 2.4, 2.4], ['crate', 11, -45.5, 1.3, 1.3], ['crates', 36, -52, 2.4, 2.4], ['pillar', 28, -47, 1, 1],
  // 가운데 창고 20×16 (반 바퀴 돌린 짝과 합쳐 네 벽, 남·북 문 가운데, 동·서 문은 어긋나게) · 안에 상자와 기둥
  ['wall', -6, -8, 8, W], ['wall', 6, -8, 8, W], ['wall', -10, -5.5, W, 5.6], ['wall', 10, -4, W, 8.6],
  ['crates', -5, -4, 2.4, 2.4], ['crate', 3, -3, 1.3, 1.3], ['crate', 4.4, -3.3, 1.3, 1.3], ['pillar', 0, -4.5, 1, 1],
  ['barrel', -13, -3, B, B], ['barrel', -13, -2, B, B], ['cart', 22, -9, 4.4, 2.1], ['low', 26, -1.5, 5, 0.8],
  // 왼쪽 장작 야적장: 장작 더미 사이 좁은 골목 · 틈마다 상자와 나무통
  ['box', -22, -38, 2.6, 6.4], ['box', -22, -26, 2.6, 6.4], ['box', -30, -33, 6.4, 2.6], ['box', -35, -20, 2.6, 6.4], ['box', -26, -14, 6.4, 2.6], ['box', -30, -3, 6.4, 2.6],
  ['box', -36, -40, 2.6, 6.4], ['box', -28.5, -24, 2.6, 6.4], ['box', -33, -10, 6.4, 2.6], ['box', -20, -7, 2.6, 6.4],
  ['crates', -31, -44, 2.4, 2.4], ['crates', -26, -42, 2.4, 2.4], ['crate', -18.5, -32, 1.3, 1.3], ['crate', -38, -10, 1.3, 1.3], ['crate', -34, -27, 1.3, 1.3], ['crate', -26.5, -19, 1.3, 1.3],
  ['barrel', -24.5, -31, B, B], ['barrel', -38.5, -15, B, B], ['barrel', -37.5, -14.5, B, B], ['low', -36, -48, 0.8, 5],
  // 줄을 나누는 긴 울타리 (사이로 건너간다)
  ['wall', -16, -30, W, 14], ['wall', -16, -14, W, 8], ['wall', 16, -24, W, 10], ['wall', 16, -40, W, 8],
  // 오른쪽 마을 길: 큰 집 (북쪽 문, 서쪽 뒷문, 동·남쪽 창문) · 작은 집 (북쪽 문, 서쪽 문, 남쪽 창문) · 수레 · 담장 · 돌담
  ['wall', 24, -28, 4.6, W], ['wall', 31.5, -28, 3.6, W], ['wall', 21.7, -34, W, 4.6],
  ['wall', 33.3, -34.9, W, 2.8], ['sill', 33.3, -32, W, 3], ['wall', 33.3, -29.1, W, 2.8],
  ['wall', 23.35, -36, 3.3, W], ['sill', 26.5, -36, 3, W], ['wall', 30.65, -36, 5.3, W], ['crate', 30.5, -33.5, 1.3, 1.3],
  ['wall', 30.5, -14, 3, W], ['wall', 35.75, -14, 2.5, W], ['wall', 30.25, -22, 2.5, W], ['sill', 33, -22, 3, W], ['wall', 35.75, -22, 2.5, W],
  ['wall', 29, -19.5, W, 5], ['wall', 37, -18, W, 8.6], ['crate', 35.5, -20.5, 1.3, 1.3],
  ['cart', 24, -22, 2.1, 4.4], ['fence', 38, -38, 0.3, 6], ['barrel', 20, -30, B, B], ['barrel', 20.2, -31, B, B],
  ['low', 25, -17.5, 5, 0.8], ['low', 36, -44, 0.8, 6], ['low', 22, -46, 6, 0.8],
  ['tree', 37, -26, 0.9, 0.9], ['tree', 20, -40, 0.9, 0.9], ['tree', 34, -8, 0.9, 0.9], ['rock', 28, -10, 3, 2.4], ['bush', 22, -4, 1, 2.6],
  // 가운데 마당 (시작 자리 ~ 창고): 모래주머니 · 수레 · 기둥 둘 (창고 앞) · 나무통 · 상자 · 바위와 나무
  ['low', -6, -30, 6, 0.8], ['low', 7, -36, 5, 0.8], ['low', 11, -30, 0.8, 4], ['crates', 0, -22, 2.4, 2.4], ['crates', 12, -21, 2.4, 2.4], ['crate', -13, -34, 1.3, 1.3],
  ['cart', -4, -15, 4.4, 2.1], ['pillar', -8, -11.5, 1, 1], ['pillar', 8, -11.5, 1, 1],
  ['barrel', 3, -30, B, B], ['barrel', 3.9, -30.6, B, B], ['barrel', -12, -26, B, B], ['fence', -2, -44, 6, 0.3],
  ['cliff', -9, -40, 5, 4], ['rock', 9, -16, 3, 2.4], ['bush', -11, -19, 2.6, 1], ['bush', 4, -42, 2.6, 1], ['tree', 12, -44, 0.9, 0.9], ['tree', -13, -44, 0.9, 0.9],
  ['stump', -3, -36, 1, 1], ['log', 6, -27, 3.6, 1],
  ['rock', -20, -6, 2.6, 2.2],
];
export const COVERS = [...HALF, ...HALF.map(([kind, x, z, w, d]) => [kind, -x, -z, w, d])]
  .map(([kind, x, z, w, d]) => ({ kind, x, z, w, d, h: COVER_KIND[kind] }));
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
