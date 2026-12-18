// 레이드 (docs/레이드_설계.md): 반 전체가 한 주 동안 거대 보스 한 마리의 체력을 같이 깎는다
// 레이드 맵은 들판 동쪽 너머 넓은 둥근 풀밭 (안개 늪의 거울 자리, 들판과 같은 크기. 보스가 정해지면 맵도 그 보스에 맞게 다시 꾸민다). 들판과 z 가 같아 inField 도 참 → 들판 쪽 맵으로 친다 (늪처럼 inRaid 로 따로 본다)
// 보스는 서버가 움직인다 (server/raid.js): 자리·방향·패턴을 정해 보내고, 화면은 따라 그리며 패턴이 닿는 순간 내 자리만 본다 (raidHits)
// 이 파일은 world.js 를 불러오지 않는다 (world.js 가 이 파일을 불러 막힌 곳 판정에 쓴다)
// 좌표: +x 동쪽, +z 남쪽 · 방향 rot: 앞이 (sin rot, cos rot)

export const RAID = { x: 460, z: 230, r: 80 }; // 싸움터 가운데 · 걸을 수 있는 반지름 (m, 들판 FIELD.r 과 같다)
export const RAID_EDGE = 14; // 가장자리 바깥으로 이만큼 둘레 숲을 그린다
export const inRaid = (x, z) => Math.hypot(x - RAID.x, z - RAID.z) < RAID.r + RAID_EDGE + 6;
export const RAID_ID = 'r1'; // 레이드 보스 몬스터 id (server monId 꼴: 영문 하나 + 숫자)
export const RAID_TIME = 5 * 60; // 한 번 들어가면 싸우는 시간 (초). 쓰러지면 바로 끝 (마을에서 깨어남)
export const RAID_MULT = { min: 0.5, max: 3 }; // 선생님 체력 배율 범위
export const RAID_MIN_STUDENTS = 5; // 학생 수가 적어도 이만큼은 있는 셈 치고 체력을 정한다
export const RAID_DPS_MAX = 4000; // 한 학생이 1초에 깎을 수 있는 가장 큰 피해 (넘는 만큼은 버림, 서버)
export const RAID_CAM = 1.15; // 레이드 맵 안 카메라 거리 배수 (보스가 화면에 들어오게 · 2026-12-17 보스 크기 절반이라 1.45 → 1.15)
export const RAID_PITCH = 0.4; // 레이드 맵 안 카메라 높이각의 위 한도 (라디안, 마을 기본 약 0.75)

// 나가는 포탈 (레이드 → 들판): 싸움터 남쪽 둘레 밖 좁은 골목 끝, 안쪽(북쪽)을 바라봄
// 싸움터 안에 두면 보스에게 밀려나다(push) 포탈에 들어가 버린다: 골목(RAID_NOTCH)에 두어 걸어 들어가야만 나가게
export const RAID_NOTCH = 2.5; // 골목 반폭 (m)
export const RAID_EXIT = { x: RAID.x, z: RAID.z + RAID.r + 5, rot: Math.PI };
const inNotch = (x, z, radius) => Math.abs(x - RAID.x) < RAID_NOTCH - radius && z > RAID.z && z < RAID_EXIT.z + 1.2 - radius;

// 막힌 곳: 둥근 싸움터 밖 (나가는 골목은 빼고) · 나가는 포탈 기둥 (pillars: world.js 가 포탈 기둥을 넣어 준다)
export const RAID_PILLARS = [];
export function raidBlocked(x, z, radius) {
  if (Math.hypot(x - RAID.x, z - RAID.z) > RAID.r - radius && !inNotch(x, z, radius)) return true;
  for (const c of RAID_PILLARS) if (Math.hypot(x - c.x, z - c.z) < c.r + radius) return true;
  return false;
}

// 주차: 그 주 월요일 날짜 (한국 시각, 'YYYY-MM-DD'). 월요일 00:00 에 새 보스
export function raidWeek(now = Date.now()) {
  const d = new Date(now + 9 * 3600e3);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
// 이번 주가 끝나기까지 남은 시간 (ms)
export function raidWeekLeft(now = Date.now()) {
  const start = Date.parse(`${raidWeek(now)}T00:00:00+09:00`);
  return start + 7 * 86400e3 - now;
}

// 패턴 모양 (서버가 언제·어디로 정하고, 화면은 바닥 예고를 그리고 닿는 순간 내 자리를 본다)
// shape: disc(원, r) · fan(부채꼴, r·half) · lane(직선, len·half) · ring(띠, 안쪽 r0 ~ 바깥 r: 안쪽은 안전) · spots(원 r 여럿: 가운데 + 둘레 n 곳, 가운데에서 gap m) · at: 'foe' 노린 학생 자리 · 'me' 보스 자리에서 앞으로
// warn: 예고가 차오르는 초 (다 차는 순간 닿음) · end: 패턴이 끝나는 초 · range: 노린 학생이 이만큼(m) 안이면 쓸 수 있음 · min: 이보다 가까우면 안 씀
// mul: 공격력 배수 · push: 맞으면 밀려나는 거리 (m) · run: (lane) 예고 뒤 보스가 직선을 따라 달리는 초 · cool: 다시 쓰기까지 초
export const RAID_PATTERNS = {
  // 2026-12-17 보스 크기 절반: 범위도 줄인다 (학생 크기는 그대로라 절반보다 조금 크게 · 피할 거리는 남긴다)
  slam: { name: '쿵쿵 발구르기', shape: 'disc', at: 'foe', r: 5, reach: 10, warn: 1.6, end: 2.8, range: 12, mul: 1.4, push: 3, cool: 5 },
  sweep: { name: '와앙 깨물기', shape: 'fan', at: 'me', r: 8, half: 1.15, warn: 1.1, end: 2.2, range: 7.5, mul: 1, push: 2.5, cool: 3 },
  charge: { name: '돌진', shape: 'lane', at: 'me', len: 20, half: 2.2, warn: 1.3, run: 0.8, end: 3, range: 26, min: 6, mul: 1.6, push: 3.5, cool: 9 },
  // 2026-12-18 더함 (패턴이 단조롭다): 바짝 붙은 학생 · 멀리 맴도는 학생 · 한곳에 모인 학생을 각각 노린다 (뒤에 붙여야 번호가 그대로)
  tailspin: { name: '꼬리 휘휘 돌기', shape: 'disc', at: 'me', r: 7.5, warn: 1.2, end: 2.4, range: 8, mul: 1.2, push: 4, cool: 7 },
  roar: { name: '크아앙 포효', shape: 'ring', at: 'me', r0: 6, r: 24, warn: 1.8, end: 3.2, range: 30, min: 9, mul: 0.8, push: 3, cool: 12 },
  rocks: { name: '바위 비', shape: 'spots', at: 'foe', r: 3.2, n: 4, gap: 6.5, reach: 18, warn: 2, end: 3.2, range: 20, mul: 1.3, push: 2, cool: 10 },
};
export const RAID_PATTERN_KEYS = Object.keys(RAID_PATTERNS);

// 보스 정의 (나중에 진짜 보스를 디자인하면 여기에 더한다. 화면 몸은 client/src/monsters/raidboss.js)
// hp: 학생 한 명당 체력 (최대 체력 = hp × 학생 수 × 배율) · body: 몸 반지름 (m) · speed: 걷는 빠르기 (m/초) · turn: 도는 빠르기 (라디안/초)
// 체력 어림: 학생 한 명이 5분에 3만쯤 깎는다고 보고, 반 전원이 하루 한 번씩 4일이면 쓰러지게 (shortcut: 실제 피해를 재서 다듬는다)
export const RAID_BOSSES = {
  // 티라노: 아이들이 그린 초록 아기 티라노 (2026-12-16 반 그림에서 고름)
  tyranno: { name: '티라노', by: '손영민', lv: 40, hp: 10000, atk: 40, def: 10, eva: 0, crit: 0.1, el: 'neutral', reward: 'trextail', top: 'trextailgold', topN: 5, best: 'trextailblack', size: 0.5, body: 2.5, height: 6, speed: 3.2, turn: 1.4, patterns: ['slam', 'sweep', 'charge', 'tailspin', 'roar', 'rocks'], rage: 0.3, rageMul: 1.4, xp: 3000 } // rage: 체력이 이 비율 밑이면 광폭화 (2026-12-18) · rageMul: 그때 걷기·돌기·패턴 시간·쉬는 틈이 모두 이만큼 빨라짐, // 이벤트 레이드 (2026-12-17): atk 260 → 20 → 40 (선생님: 두 배로) · by: 디자인한 학생 (레이드 창·체력 바 제목 '손영민의 티라노') · 이벤트 밸런스: hp 120000 → 60000 → 6000 → 10000 (2026-12-17 선생님: 5명 몫 최소 체력이 5만), def 30 → 10 (낮은 레벨도 잘 깎인다) · size: 화면 몸 배율 (절반) · reward: 쓰러뜨리면 반 전원이 받는 옷 (shared/clothes.js gift) · top: 기여도 topN 위까지 더 받는 옷 (노란 꼬리) · best: 기여도 1등이 더 받는 옷 (검정 꼬리)
};
export const RAID_BOSS_NOW = 'tyranno'; // 지금 나오는 보스 (보스가 여럿이 되면 단계대로)
export const raidMaxHp = (boss, students, mult = 1) => Math.round(RAID_BOSSES[boss].hp * Math.max(RAID_MIN_STUDENTS, students) * mult);

// 쓰러뜨렸을 때 그 판에 피해를 준 학생이 받는 경험치: 레벨이 낮을수록 많이 (Lv1 3000 · Lv5 1500 · Lv10 약 920 · Lv20 약 520 · Lv40 약 270)
// again: 그 주에 이미 한 번 받은 학생 (다시 나타난 보스를 또 잡음) → 5분의 1
export const RAID_XP_AGAIN = 0.2;
export const raidXp = (bs, lv, again = false) => Math.round(((bs.xp ?? 0) / (1 + (Math.max(1, lv) - 1) / 4)) * (again ? RAID_XP_AGAIN : 1));
// 광폭화 배속: 체력 비율이 rage 밑이면 rageMul, 아니면 1 (서버는 보스 시간을, 화면은 동작·예고 시간을 이만큼 빨리 흘린다)
export const raidRage = (bs, hp, max) => (bs.rage && max > 0 && hp > 0 && hp / max < bs.rage ? bs.rageMul : 1);
// 패턴이 닿는 순간 (px, pz) 에 선 학생이 맞나 (pr: 학생 몸 반지름)
// act: { k: 패턴 이름, x, z: 패턴 가운데(원) 또는 시작점(부채꼴·직선), rot: 방향 }
export function raidHits(act, px, pz, pr = 0.4) {
  const P = RAID_PATTERNS[act.k];
  if (!P) return false;
  const dx = px - act.x, dz = pz - act.z;
  if (P.shape === 'disc') return Math.hypot(dx, dz) < P.r + pr;
  if (P.shape === 'ring') { const d = Math.hypot(dx, dz); return d > P.r0 && d < P.r + pr; } // 몸 가운데가 안쪽 띠 안이면 안전
  if (P.shape === 'spots') return raidSpots(act).some(([x, z]) => Math.hypot(px - x, pz - z) < P.r + pr);
  const fx = Math.sin(act.rot), fz = Math.cos(act.rot);
  const along = dx * fx + dz * fz, side = dx * fz - dz * fx;
  if (P.shape === 'lane') return along > -pr && along < P.len + pr && Math.abs(side) < P.half + pr;
  if (P.shape === 'fan') return Math.hypot(dx, dz) < P.r + pr && Math.abs(Math.atan2(side, along)) < P.half;
  return false;
}
// spots 패턴이 떨어지는 자리들: 가운데 + 둘레 n 곳 (방향 rot 에서 반 칸 비켜 · 서버는 가운데만 보내고 화면이 같은 식으로 편다)
export function raidSpots(act) {
  const P = RAID_PATTERNS[act.k], out = [[act.x, act.z]];
  for (let i = 0; i < P.n; i++) { const a = act.rot + ((i + 0.5) / P.n) * Math.PI * 2; out.push([act.x + Math.sin(a) * P.gap, act.z + Math.cos(a) * P.gap]); }
  return out;
}
// 보스가 싸움터 밖으로 나가지 않게 (몸 반지름만큼 안쪽)
export function raidClamp(x, z, body) {
  const dx = x - RAID.x, dz = z - RAID.z, d = Math.hypot(dx, dz), lim = RAID.r - body;
  return d <= lim ? { x, z } : { x: RAID.x + (dx / d) * lim, z: RAID.z + (dz / d) * lim };
}
