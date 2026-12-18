// 놀이터 · 활쏘기 대결 (규칙 · 맵). 화면(client/src/duel.js)과 서버(server/duel.js)가 함께 쓴다
// 이 파일은 다른 shared 파일을 불러오지 않는다 (world.js·house.js 가 막힘·보이는 범위에서 이 파일을 쓴다)
//
// ── 규칙 ──
// 1. 광장 놀이터 포탈 → '활쏘기 대결' → 방 목록. 방은 한 가지 (팀마다 DUEL_TEAM_MAX 명까지, 최대 10:10). 방마다 대결장이 따로 (DUEL_SLOT_X)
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
// 11. 게임 방식 (방장이 대기 중에 고른다, DUEL_KINDS): round 라운드 대결 (위 4~5) · tdm 점수 대결 (팀 데스매치: 서든어택 웨어하우스처럼)
//     데스매치: 3·2·1 → DUEL_TDM.time 초 동안 한 판. 상대를 쓰러뜨릴 때마다 우리 팀 점수 +1 (score)
//     쓰러지면 DUEL_TDM.respawn 초 뒤 우리 팀 끝 자리에서 다시 살아난다 (살아난 뒤 DUEL_TDM.safe 초는 안 맞는다)
//     시간이 다 되면 점수가 많은 팀이 승리 (같으면 비김: 모두 DUEL_PRIZE.lose). 대결 중에 들어오면 DUEL_TDM.respawn 초 뒤 바로 들어간다
// 12. 맵 (방장이 대기 중에 고른다, DUEL_MAPS): field 들판 (세 갈래 길) · cave 석굴 (ㄱ자 굴, 두 팀이 굴 양 끝에서)

export const DUEL_SLOT_X = [140, 260, -140, -260]; // 방마다 대결장 가운데 x (m). 맵이 넓어 네 곳 (cm 16비트 · 집 방 |x| < 60 안쪽은 못 쓴다)
export const SLOT_R = 54; // 대결장 자리 반폭 (m): 가장 넓은 맵(석굴 96m)이 들어가게. 자리끼리 120m 떨어져 겹치지 않는다
// 대결장: 섬 남쪽 바다 너머 (집 방들은 |x| < 60 이라 겹치지 않는다). 가운데 z · 반폭 hx · 반길이 hz (두 팀은 z 양 끝에서 마주 본다)
// z 는 경주장(raceSlot: z > -166)과 겹치지 않게 -235 (대결장 판정은 z < -169)
export const ARENA = { z: -235, hx: 40, hz: 60 }; // 80 × 120m (5:5). 시작 자리끼리 116m. 시작 자리 앞 벽이 상대 쪽을 가려 처음부터 서로 보이지 않는다
export const DUEL_TIME = { ready: 3, round: 240, between: 3, end: 6 }; // 초 (맵이 넓어 라운드를 길게)
export const DUEL_RANGE = 80; // 대결장 화살 사거리 (m)
export const DUEL_WIN = 3;
export const DUEL_HP = 100;
export const DUEL_PRIZE = { win: 20, lose: 5 };
export const DUEL_AMMO = { n: 30, reload: 2 }; // 화살통 발 수 · 다시 채우는 초 (다 쓰거나 R)
export const DUEL_DMG = { min: 12, max: 34, far: 0.35, head: 1.5 }; // 덜 당기면 min, 끝까지 당기면 max (몸통 3발에 쓰러짐) · far: 팔다리 끝에 맞으면 이 배 · head: 머리는 이 배 (끝까지 당기면 51, 2발)
export const DUEL_HIT_GAP = 0.12; // 한 사람이 맞힐 수 있는 가장 짧은 간격 (초)
export const DUEL_TEAM_MAX = 10; // 팀마다 최대 인원 (10:10, 한 방 20명)
export const DUEL_KINDS = { round: '라운드 대결', tdm: '점수 대결' }; // 게임 방식 (화면에 보이는 이름: 초등학생이 알기 쉬운 말로)
export const DUEL_TDM = { time: 300, respawn: 5, safe: 3 }; // 데스매치: 한 판 초 · 다시 살아나는 초 · 살아난 뒤 안 맞는 초
export const TEAM = [{ name: '빨강', icon: '🔴', color: 0xe8584a }, { name: '파랑', icon: '🔵', color: 0x4a8fe8 }];

export const duelSlot = (x, z) => (Math.abs(z - ARENA.z) < ARENA.hz + 6 ? DUEL_SLOT_X.findIndex((sx) => Math.abs(x - sx) < SLOT_R) : -1);
export const inArena = (x, z) => duelSlot(x, z) >= 0;
// 팀 시작 자리 (i: 팀 안 차례, n: 팀 인원). 맵마다 다르다 (아래 MAPS)
export const duelSpawn = (slot, team, i, n) => {
  const p = duelMap(slot).spawn(team, i - (n - 1) / 2);
  return { x: DUEL_SLOT_X[slot] + p.x, z: ARENA.z + p.z };
};
// 라운드 시작에 팀이 상대 쪽을 보는 카메라 방향 (cam.yaw: 0 이면 -z 쪽을 본다)
export const duelYaw = (slot, team) => duelMap(slot).yaw[team];

// 엄폐물 (대결장 가운데에서 떨어진 자리 x·z, 크기 w(x)·d(z)·높이 h, m). 가운데를 기준으로 반 바퀴 돌려 놓아 두 팀이 같은 조건 (아래 HALF)
// 캐릭터 키 약 1.55m, 조준해 쏜 화살은 약 0.7m 높이로 날아간다. 모두 네모 칸 (막힘 판정이 x·z 네모라 벽·건물도 네모 여럿으로 짓는다)
//   자연: rock 큰 바위 · cliff 큰 바위 더미 · bush 덤불 (무릎 높이, 화살은 넘어간다) · log 쓰러진 통나무 · tree 나무 · stump 그루터기
//   지형 (서든어택 맵처럼, 나무 쓰는 시대 모양): wall 나무 울타리 (통나무 목책, 키의 두 배: 집·골목을 만든다) · sill 낮은 목책 (울타리 사이 허리 높이 창 자리: 넘겨 쏠 수 있다)
//     low 모래주머니 (허리 높이: 앉으면 숨고 서면 머리가 보인다) · crate 나무 상자 (허리 높이) · crates 쌓은 상자 (키보다 높다)
//     box 장작 더미 (키보다 높고 길다: 장작 골목) · pillar 돌기둥 (몸 하나 숨는 폭) · barrel 나무통 (허리 높이, 작다)
//     fence 나무 담장 (키만큼, 얇다) · cart 건초 수레 (어깨 높이: 서면 머리만 보인다)
//   올라서는 곳 (CLIMB): step 짚단 디딤돌 (땅에서 점프해 오른다) · deck 나무 망루 (디딤돌에서 한 번 더 점프해야 오른다. 높아서 멀리 보인다)
//     tower 높은 망루 (3.9m: 울타리·장작 더미 너머 멀리 내려다본다. 둘레 난간 뒤에 숨는다) · stair 나무 계단 (한 칸 CLIMB_STEP 씩 높아져 걸어서 오른다. 칸마다 높이를 따로 적는다)
//     점프는 발이 약 0.85m 까지 뜬다 (actions.js jump: 0.5 × 캐릭터 1.7배)
const COVER_KIND = { crag: 4.5, stalag: 3.2, crystal: 1.3, rubble: 1.1, ledge: 1.25, slab: 0.55, step: 0.55, deck: 1.25, tower: 3.9, stair: 0.3, rock: 2.8, bush: 0.5, log: 1.0, tree: 4, stump: 0.9, cliff: 4.2, wall: 3.4, sill: 1.1, low: 1.0, crate: 1.2, crates: 2.4, box: 2.7, pillar: 3.4, barrel: 1.1, fence: 1.7, cart: 1.5 };
// 빨강 쪽 반(-z)만 손으로 놓고, 파랑 쪽은 가운데를 기준으로 반 바퀴 돌린 자리 (x·z 둘 다 뒤집음). 두 팀이 보는 맵은 똑같다
// 짜임: 세 갈래 길 (서든어택 맵처럼). 시작 자리 → 왼쪽 길 · 가운데 마당 · 오른쪽 길 → 가운데 목책 창고 줄 → 상대 시작 자리
//   왼쪽 길 (x -40~-26): 장작 더미가 지그재그로 놓인 좁은 골목. 바깥은 높은 울타리, 안쪽도 울타리 (사이사이 돌기둥 문으로 가운데와 오간다)
//   오른쪽 길 (x 26~40): 집 두 채가 늘어선 마을 골목 (창문 너머로 쏘고, 문으로 집 안을 지나갈 수도 있다)
//   가운데 마당 (x -26~26): 모래주머니 진지 · 수레 · 바위 · 상자. 창고 줄 (z -10~10): 세 길이 만나는 곳
//   반 바퀴 돌려 이으면, 빨강 쪽 왼쪽 길(장작 골목)은 파랑 쪽에서 마을 골목으로 이어진다 (양쪽 끝까지 이어진 길이 둘)
const W = 0.6; // 벽 두께
const B = 0.9; // 나무통 지름
const lane = (x) => [ // 길을 나누는 울타리 (z -46~-40 · -36~-30 · -26~-18 · -14~-4) + 문 양쪽 돌기둥. 문 셋으로 중간에 옆 길로 갈아탈 수 있다
  ['wall', x, -43, W, 6], ['wall', x, -33, W, 6], ['wall', x, -22, W, 8], ['wall', x, -9, W, 10],
  ...[-46.3, -39.7, -36.3, -29.7, -26.3, -17.7, -14.3, -3.7].map((z) => ['pillar', x, z, 1, 1]),
];
const HALF = [
  // 시작 자리 (z -60~-46): 앞 가림 울타리 (창고 문과 일직선이라 처음부터 마주 보이지 않게) · 기둥 · ㄷ자 모래주머니 진지 · 나무통
  ['wall', 0, -49, 18, 0.8], ['pillar', -11, -49, 1, 1], ['pillar', 11, -49, 1, 1],
  ['low', -20, -52, 6, 0.8], ['low', -23, -54.5, 0.8, 4.2], ['low', 20, -52, 6, 0.8], ['low', 23, -54.5, 0.8, 4.2],
  ['barrel', -13, -56, B, B], ['barrel', -13.9, -55.2, B, B], ['barrel', 14, -57, B, B],
  ['crates', -10.5, -45, 2.4, 2.4], ['crate', 11, -45.5, 1.3, 1.3], ['crates', 36, -52, 2.4, 2.4], ['low', -36, -50, 0.8, 4],
  // 세 갈래 길을 나누는 울타리 · 바깥 높은 울타리
  ...lane(-26), ...lane(26), ['wall', -39.7, -24, W, 40], ['wall', 39.7, -24, W, 40],
  // 왼쪽 길: 장작 더미 지그재그 골목 · 상자 · 나무통
  ['box', -36.5, -40, 2.6, 6.4], ['box', -29.6, -33.5, 6.4, 2.6], ['box', -35.7, -28, 6.4, 2.6], ['box', -30.5, -20, 2.6, 6.4], ['box', -35.7, -12, 6.4, 2.6], ['box', -29.8, -6.5, 6.4, 2.6],
  ['crates', -37.8, -33, 2.4, 2.4], ['crate', -28, -30.9, 1.3, 1.3], ['barrel', -34, -22, B, B], ['barrel', -38.5, -17, B, B], ['crate', -33, -16, 1.3, 1.3], ['log', -33, -45, 3.6, 1],
  // 오른쪽 길: 집 둘 (바깥 울타리가 뒷벽, 길 쪽에 문과 창문) · 수레 · 나무통 · 상자
  ['wall', 35.7, -28, 7.4, W], ['wall', 35.7, -38, 7.4, W], ['wall', 32, -36.5, W, 3], ['sill', 32, -31.25, W, 2.5], ['wall', 32, -29, W, 2],
  ['crate', 37.5, -36, 1.3, 1.3], ['barrel', 38.4, -29.5, B, B],
  ['wall', 35.7, -12, 7.4, W], ['wall', 35.7, -22, 7.4, W], ['wall', 32, -20.75, W, 2.5], ['sill', 32, -18.25, W, 2.5], ['wall', 32, -13.25, W, 2.5],
  ['crate', 37, -19.5, 1.3, 1.3],
  ['cart', 29, -25, 2.1, 4.4], ['barrel', 30.8, -42, B, B], ['barrel', 29.9, -42.5, B, B], ['crates', 36, -7, 2.4, 2.4], ['low', 29, -9, 0.8, 4], ['tree', 36.5, -43, 0.9, 0.9],
  // 가운데 마당: 모래주머니 · 수레 · 기둥 둘 (창고 앞) · 나무통 · 상자 · 바위와 나무
  ['low', -6, -30, 6, 0.8], ['low', 7, -36, 5, 0.8], ['low', 11, -30, 0.8, 4], ['crates', 0, -22, 2.4, 2.4], ['crates', 12, -21, 2.4, 2.4], ['crate', -13, -34, 1.3, 1.3],
  ['cart', -4, -15, 4.4, 2.1], ['pillar', -8, -11.5, 1, 1], ['pillar', 8, -11.5, 1, 1],
  ['barrel', 3, -30, B, B], ['barrel', 3.9, -30.6, B, B], ['barrel', -12, -26, B, B], ['fence', -2, -44, 6, 0.3],
  ['cliff', -9, -40, 5, 4], ['rock', 9, -16, 3, 2.4], ['bush', -11, -19, 2.6, 1], ['bush', 4, -42, 2.6, 1], ['tree', 12, -44, 0.9, 0.9], ['tree', -13, -44, 0.9, 0.9],
  ['stump', -3, -36, 1, 1], ['log', 6, -27, 3.6, 1],
  ['rock', -20, -37, 3, 2.4], ['crates', -21, -24, 2.4, 2.4], ['wall', -19, -14, 6, W], ['barrel', -21, -8, B, B], ['bush', -18, -30, 1, 2.6],
  ['fence', 20, -40, 0.3, 6], ['rock', 20.5, -30, 3, 2.4], ['low', 20, -21, 5, 0.8], ['crate', 22, -13, 1.3, 1.3], ['tree', 19, -34, 0.9, 0.9],
  // 가운데 목책 창고 20×16 (반 바퀴 돌린 짝과 합쳐 네 벽, 남·북 문 가운데, 동·서 문은 어긋나게) · 안에 상자와 기둥 · 둘레
  ['wall', -6, -8, 8, W], ['wall', 6, -8, 8, W], ['wall', -10, -5.5, W, 5.6], ['wall', 10, -4, W, 8.6],
  ['crates', -5, -4, 2.4, 2.4], ['crate', 3, -3, 1.3, 1.3], ['crate', 4.4, -3.3, 1.3, 1.3], ['pillar', 0, -4.5, 1, 1],
  ['barrel', -13, -3, B, B], ['barrel', -13, -2, B, B], ['cart', 19, -6, 4.4, 2.1], ['low', 26, -1.5, 5, 0.8], ['bush', 21, -2, 2.6, 1], ['crates', 14.5, -2, 2.4, 2.4], ['rock', -20, -3, 2.6, 2.2],
  // 올라서는 곳: 가운데 마당 높은 망루 (마당·창고·두 길을 내려다본다. 서쪽 계단 12칸으로 걸어 오른다) · 오른쪽 길 앞 낮은 망루 (짚단 디딤돌을 밟고 점프해 오른다)
  ['tower', -6, -23, 3, 3], ...Array.from({ length: 12 }, (_, i) => ['stair', -12.1 + i * 0.4, -23, 0.4, 1.2, (i + 1) * 0.3]),
  ['deck', 20, -25, 2.6, 2.6], ['step', 17.9, -25, 1.6, 2.2], ['step', 12, -38, 2.2, 1.2],
];
const cover = ([kind, x, z, w, d, h]) => ({ kind, x, z, w, d, h: h ?? COVER_KIND[kind] });
export const COVERS = [...HALF, ...HALF.map(([kind, x, z, w, d, h]) => [kind, -x, -z, w, d, h])].map(cover); // 들판 맵

// ── 석굴 맵 (ㄱ자) ── 96 × 96m 네모 안 ㄱ자 굴 (|x|·|z| ≤ 48). 굴 폭 40m: 윗줄 z 8~48 · 오른쪽 줄 x 8~48. 나머지는 바위 (못 들어가고 화살도 막힌다)
//   빨강은 윗줄 왼쪽 끝 (x -46), 파랑은 오른쪽 줄 아래 끝 (z -46). 꺾이는 곳까지 두 줄 길이가 같다
//   빨강 쪽 반(z > x)만 손으로 놓고, 파랑 쪽은 대각선(x = z)에 비춘 자리 (x·z 와 w·d 를 바꿈). 대각선 위에 놓인 네모(x = z, w = d)는 하나뿐
//   짜임: 바위 능선 두 줄(z 21 · z 35, 꺾이는 곳에서 함께 꺾인다)이 굴을 세 갈래 ㄱ자 길로 나눈다 (들판의 세 갈래 길처럼)
//     안쪽 길 (z 8~20): 가장 짧다. 앞쪽은 지붕 덮인 굴 · 가운데 길 (z 22~34): 트인 마당, 석순 숲·바위벽 조각·바위 단 진지
//     바깥 땅굴 (z 36~44, 폭 8m): 지붕 덮인 긴 통로. 꺾이는 곳을 돌아 상대 쪽까지 이어진다
//     능선마다 틈은 하나뿐 (안쪽 x -12~-6 · 바깥쪽 x -16~-10) 이라 길을 고르면 한동안 그 길로 간다. 시작 자리(x -48~-41) 앞 바위가 세 길 입구를 가려 처음부터 마주 보이지 않는다
//   crag 바위벽·능선 (키보다 훨씬 높다) · stalag 석순 (몸 하나 숨는 뾰족 돌) · crystal 수정 무더기 (허리 높이: 앉으면 숨는다)
//   올라서는 돌: rubble 돌무더기 (허리 높이, 땅에서 점프) · ledge 바위 단 (망루처럼 높다: slab 디딤돌에서 한 번 더 점프) · slab 디딤돌
export const CAVE = { half: 48, inner: 8, wall: 8, ceil: 9.5 }; // 네모 반폭 · 안쪽 바위 모서리 (x < 8 이고 z < 8 는 바위) · 굴 벽 높이 (화살이 못 넘는다) · 천장 높이 (화살이 막힌다)
const CAVE_HALF = [ // [종류, x, z, w, d, 높이(없으면 종류마다 정한 높이)]
  // 시작 자리 (x -48~-41): 세 길 입구를 가리는 바위 · 키가 다른 석순 · 구석 수정
  ['rock', -42, 14, 2.6, 2.6], ['crag', -41.5, 28, 2, 6], ['rock', -42.5, 40, 2.6, 2.6], ['stalag', -44, 21, 1.2, 1.2, 2.6], ['stalag', -44, 35, 1.2, 1.2, 3.4], ['crystal', -44.5, 45.5, 1.4, 1.4, 1],
  // 능선 둘 (z 21 · z 35): 틈은 하나씩 (안쪽 x -12~-6 · 바깥쪽 x -16~-10). 꺾이는 곳은 대각선 위 기둥 바위
  ['crag', -26, 21, 28, 2], ['crag', 6.9, 21, 25.8, 2], ['crag', 21, 21, 2.4, 2.4],
  ['crag', -28, 35, 24, 2], ['crag', 11.8, 35, 43.6, 2], ['crag', 35, 35, 2.4, 2.4],
  // 바깥 땅굴 (z 36~44, 폭 8m · 지붕 CAVE_ROOFS): 바깥쪽을 바위로 메워 좁힌다
  ['crag', 1, 46, 82, 4], ['crag', 46, 46, 4, 4],
  // 안쪽 길 (z 8~20, 앞쪽은 지붕 덮인 굴): 무너진 바위 밭 → 길을 반쯤 막은 돌무더기 → 큰 바위 더미 → 굵고 가는 석순 쌍 → 꺾이는 곳 큰 석순
  ['rock', -35, 11, 2.2, 2], ['rock', -33, 17.5, 3.2, 2.6], ['stalag', -30.5, 13.5, 1, 1, 2.4], ['crystal', -25, 9.6, 2.4, 1.2, 1.5],
  ['rubble', -20, 12, 1.6, 4], ['stalag', -19.5, 18.5, 1.2, 1.2, 3], ['cliff', -11, 15, 3.6, 3.4], ['crystal', -4, 18.8, 2, 1, 1.1],
  ['stalag', -1, 10.5, 1.6, 1.6, 3.6], ['stalag', 1.2, 12.6, 0.9, 0.9, 2.2], ['rubble', 6, 16, 2.2, 1.4], ['stalag', 14, 14, 1.8, 1.8, 3.4], ['crystal', 10, 18.6, 1.6, 1.2, 1.3],
  // 가운데 마당 (z 22~34): 석순 숲 → 무너진 바위벽 조각 → 돌무더기를 ㄷ자로 두른 바위 단 진지 → 돌기둥과 수정 → 꺾이는 곳 큰 바위 더미
  ['stalag', -35, 24.5, 1.6, 1.6, 3.6], ['stalag', -32.5, 26.5, 1, 1, 2.4], ['stalag', -34, 31.5, 1.3, 1.3, 3], ['crystal', -31, 32.6, 1.6, 1.2, 1.2], ['rock', -26, 29, 3.4, 2.8],
  ['crag', -21, 24.2, 5, 1.6, 3.2], ['crag', -17.5, 26.4, 2, 2.4, 3.2], ['crystal', -19, 31.5, 2.6, 1.4, 1.5],
  ['ledge', -7.5, 28.5, 2.6, 2.6], ['slab', -7.5, 30.6, 2.2, 1.6], ['rubble', -11.2, 28, 1.2, 3.6], ['rubble', -7.5, 24.6, 3.6, 1.2], ['rubble', -3.8, 27, 1.2, 3.2],
  ['crag', 2, 30.5, 2.2, 2.2], ['crystal', 2, 27.8, 1.4, 1, 0.9], ['rock', 7, 24.5, 2.8, 2.2], ['stalag', 10.5, 32.5, 1.2, 1.2, 2.8], ['stalag', 12.5, 31, 0.9, 0.9, 2],
  ['rubble', 16, 27.5, 2, 1.4], ['cliff', 28, 28, 4, 4], ['crystal', 24, 32.5, 1.6, 1.2, 1.4],
  // 바깥 땅굴 안: 엇갈려 좁아지는 바위 → 수정 굴 → 길을 반쯤 막은 돌무더기 → 석순 쌍 → 통로 가운데 돌기둥 → 꺾이는 곳 바위 단 + 디딤돌
  ['stalag', -34, 39, 1.4, 1.4, 3.2], ['stalag', -32, 42.6, 1, 1, 2.2], ['crag', -24, 37.4, 3, 2.6], ['crag', -21, 42.6, 3, 2.6], ['crystal', -15, 43.2, 2.6, 1.4, 1.5],
  ['rubble', -9, 39.5, 1.4, 4], ['rock', -2, 37.6, 3, 2.4], ['stalag', 4, 42.6, 1.6, 1.6, 3.6], ['stalag', 6.2, 40.8, 0.9, 0.9, 2], ['crystal', 12, 36.8, 2, 1, 1.1],
  ['crag', 18, 40, 2.2, 2.2], ['rubble', 25, 42.5, 2, 1.4], ['rock', 30, 38, 2.6, 2.2], ['ledge', 41.5, 41.5, 2.6, 2.6], ['slab', 38.8, 41.5, 1.6, 2.2],
];
// 땅굴 지붕 (빨강 쪽 반, x0~x1 · z0~z1 · 높이 y): 바깥 땅굴 거의 전부 + 안쪽 길 앞쪽. 파랑 쪽은 대각선에 비춘다. 화살도 막는다
const CAVE_ROOF_HALF = [[-36, 36, 36, 44], [36, 44, 36, 44], [-36, -14, 8, 20]];
export const CAVE_ROOFS = [...CAVE_ROOF_HALF, ...CAVE_ROOF_HALF.filter(([x0, x1, z0, z1]) => x0 !== z0 || x1 !== z1).map(([x0, x1, z0, z1]) => [z0, z1, x0, x1])]
  .map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1, y: 4.6 }));
const CAVE_COVERS = [...CAVE_HALF, ...CAVE_HALF.filter(([, x, z, w, d]) => x !== z || w !== d).map(([kind, x, z, w, d, h]) => [kind, z, x, d, w, h])].map(cover);

// 맵 (방장이 대기 중에 고른다): covers 엄폐물 · inside(x, z, r) 몸(반지름 r)이 들어갈 수 있는 곳 (대결장 가운데에서 떨어진 자리) · wall 바깥 벽 높이 (화살) · shotPad 화살이 막히는 벽 선 (inside 의 r)
// spawn(team, t) 시작 자리 (t: 팀 줄 가운데에서 몇 번째, 음수도) · yaw[team] 시작할 때 보는 쪽
export const DUEL_MAPS = { field: '들판', cave: '석굴' };
const MAPS = {
  field: {
    covers: COVERS, wall: 0.5, shotPad: -0.2,
    inside: (x, z, r) => Math.abs(x) <= ARENA.hx - r && Math.abs(z) <= ARENA.hz - r,
    spawn: (team, t) => ({ x: t * 3, z: (team ? 1 : -1) * (ARENA.hz - 2) }),
    yaw: [Math.PI, 0], // 빨강(-z 끝)은 +z 쪽을 본다
  },
  cave: {
    covers: CAVE_COVERS, roofs: CAVE_ROOFS, wall: CAVE.wall, shotPad: 0.3, ...CAVE, // shotPad: 굴 벽 바위가 굴 안으로 내민 만큼 화살을 일찍 막는다 (몸 반지름 0.35 보다 작게: 벽에 붙어서도 쏠 수 있게)
    inside: (x, z, r) => Math.abs(x) <= CAVE.half - r && Math.abs(z) <= CAVE.half - r && !(x < CAVE.inner + r && z < CAVE.inner + r),
    spawn: (team, t) => (team ? { x: 28 + t * 2.4, z: -46 } : { x: -46, z: 28 + t * 2.4 }), // 가운데 길 앞 (z 28)
    yaw: [-Math.PI / 2, Math.PI], // 빨강은 +x 쪽, 파랑은 +z 쪽을 본다
  },
};
// 방마다 고른 맵 (대결장 자리 k → 맵 이름). 서버는 방 맵을 바꿀 때, 화면은 'duel' 을 받을 때 채운다
export const SLOT_MAP = DUEL_SLOT_X.map(() => 'field');
export const duelMap = (k) => MAPS[SLOT_MAP[k]] ?? MAPS.field;
export const mapCovers = (id) => (MAPS[id] ?? MAPS.field).covers;
export const duelCovers = (k) => duelMap(k).covers;

const coverAt = (k, x, z, r, feet = null) => duelCovers(k).find((c) => (feet === null ? !CLIMB_KINDS.has(c.kind) : !CLIMB_KINDS.has(c.kind) || feet < c.h - CLIMB_STEP - 1e-6)
  && Math.abs(x - DUEL_SLOT_X[k] - c.x) < c.w / 2 + r && Math.abs(z - ARENA.z - c.z) < c.d / 2 + r);
// 올라서는 곳: 짚단 디딤돌 · 망루 + 낮은 엄폐물 (모래주머니 · 통나무 · 나무통 · 그루터기는 땅에서 점프, 상자는 그 위에서 한 번 더)
export const CLIMB_KINDS = new Set(['rubble', 'ledge', 'slab', 'step', 'deck', 'tower', 'stair', 'low', 'log', 'barrel', 'stump', 'crate']);
export const CLIMB_STEP = 0.3; // 발이 윗면보다 이만큼 낮아도 올라선다 (가장자리를 짚고 올라서기)
// 내 화면만 채운다: 지금 내 발 높이 (m, 땅 위 + 점프). 서버는 null 이라 올라서는 곳은 막지 않는다 (높이를 모르니 화면을 믿는다)
export const CLIMB = { feet: null };
// 올라서는 곳 위면 그 높이 (m), 아니면 0. 몸 가운데가 윗면 안(+ 가장자리 여유)에 있을 때
export function climbHeight(x, z) {
  const k = duelSlot(x, z);
  if (k < 0) return 0;
  let h = 0;
  for (const c of duelCovers(k)) {
    if (!CLIMB_KINDS.has(c.kind) || c.h <= h) continue;
    if (Math.abs(x - DUEL_SLOT_X[k] - c.x) < c.w / 2 + 0.2 && Math.abs(z - ARENA.z - c.z) < c.d / 2 + 0.2) h = c.h;
  }
  return h;
}

// 막힌 곳 (서버도 같은 판정): 울타리 밖 · 엄폐물
export function arenaBlocked(x, z, radius) {
  const k = duelSlot(x, z);
  if (!duelMap(k).inside(x - DUEL_SLOT_X[k], z - ARENA.z, radius)) return true;
  return !!coverAt(k, x, z, radius, CLIMB.feet);
}

// 화살이 막히는지 (높이 y, m): 엄폐물은 그 높이까지, 울타리(0.5m)는 밖으로 나가는 화살
// covers: false 면 울타리만 (화면은 엄폐물 그린 모양으로 따로 본다: client/src/duel.js coverRay)
export function arenaShotBlocked(x, z, y, covers = true) {
  const k = duelSlot(x, z);
  const m = duelMap(k);
  if (!m.inside(x - DUEL_SLOT_X[k], z - ARENA.z, m.shotPad)) return y < m.wall;
  if (m.ceil && y > m.ceil - 0.4) return true; // 석굴 천장 (매달린 바위 밑)
  const lx = x - DUEL_SLOT_X[k], lz = z - ARENA.z;
  if (m.roofs?.some((r) => y > r.y - 0.25 && lx > r.x0 && lx < r.x1 && lz > r.z0 && lz < r.z1)) return true; // 땅굴 지붕
  return covers && y < (coverAt(k, x, z, 0, -Infinity)?.h ?? 0); // 올라서는 곳도 화살은 막는다
}

// 한 발 피해 (power: 시위를 당긴 정도 0~1 · head: 머리면 DUEL_DMG.head 배 · k: 몸통 가운데에 가까운 정도 1~0)
const clamp01 = (n) => Math.min(1, Math.max(0, Number(n) || 0));
export const duelDamage = (power, head, k = 1) => {
  const base = DUEL_DMG.min + (DUEL_DMG.max - DUEL_DMG.min) * clamp01(power);
  return Math.round(head ? base * DUEL_DMG.head : base * (DUEL_DMG.far + (1 - DUEL_DMG.far) * clamp01(k)));
};


// 데스매치 승자 (시간이 다 됐을 때): 점수 [빨강, 파랑] → 0 · 1 · -1 (비김)
export const tdmWinner = ([a, b]) => (a === b ? -1 : a > b ? 0 : 1);
// 점수 대결에 들어갈 때 고를 수 있는 팀 (n: 지금 [빨강, 파랑] 인원): 자리가 있으면 (1:5 처럼 인원이 달라도 된다)
export const duelTeamOk = (t, n) => n[t] < DUEL_TEAM_MAX;

// 라운드 승자: hp = [[팀, 체력]…] (싸우는 사람), timeUp: 시간이 다 됐는지 → 0 · 1 (이긴 팀) · -1 (비김, 다시) · null (아직)
export function roundWinner(hp, timeUp) {
  const alive = [0, 1].map((t) => hp.some(([tm, h]) => tm === t && h > 0));
  if (!alive[0] || !alive[1]) return alive[0] ? 0 : alive[1] ? 1 : -1;
  if (!timeUp) return null;
  const sum = [0, 1].map((t) => hp.reduce((s, [tm, h]) => s + (tm === t ? h : 0), 0));
  return sum[0] === sum[1] ? -1 : sum[0] > sum[1] ? 0 : 1;
}
