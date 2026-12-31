// 모래바람 사막 (Lv40~50 사냥터): 레이드 싸움터 동쪽 너머. 걸어서는 못 가고 포탈로만 오간다 (docs/사막_사냥터_설계.md)
// 숲·늪처럼 들판과 z 가 같아(inField 참) 들판 쪽으로 친다. 사막인지는 inDesert 로 따로 본다
// 이 파일은 world.js 를 불러오지 않는다 (world.js 가 이 파일을 불러 막힌 곳·땅 높이에 쓴다)
//
// 모양: 둘레가 물결치는 아주 넓은 네모 (숲의 일곱 배쯤). 서쪽 가운데 포탈(입구)에서 동쪽으로 멀어질수록 깊고 레벨이 높다.
//   모래 언덕 어귀(입구 ~ 170m) → 붉은 바위 골짜기(170 ~ 340m) → 잠든 유적(340m ~). 경계는 구불구불하다 (zoneDepth)
//   큰길은 가운데를 가로지르고, 바깥으로 오솔길이 한 바퀴 돈다: 어디로 가도 막다른 길로 끝나지 않는다
//     북쪽: 입구 → 모래에 묻힌 배 → 마른 강바닥 → 유적 오아시스 → 무너진 신전 → 석상 광장
//     남쪽: 입구 → 천막촌 → 큰 뼈 → 골짜기 오아시스 → 피라미드 → 작은 피라미드들 → 석상 광장
//   골짜기에서는 큰길 양쪽에 절벽이 선다. 북쪽은 높고 두 겹, 남쪽은 낮고 멀다 (카메라가 남쪽에서 보므로 내가 가려지지 않게)
//   화면이 둥글어 60m 너머는 잘 안 보인다: 길과 60~80m 마다 놓은 표지를 따라 다닌다
// 모래 언덕은 정말로 오르내린다 (desertHeight): 화면에서만 쓰고 걷기·부딪힘은 평평한 땅 그대로 (마을 언덕과 같다)
// 좌표: +x 동쪽, +z 남쪽

export const DESERT = { x0: 620, x1: 1120, z0: 150, z1: 610 }; // 걸을 수 있는 대략의 네모 (가장자리는 물결): 500 × 460m
export const DESERT_EDGE = 20; // 가장자리 바깥으로 이만큼 둘레를 그린다
export const DESERT_MID = { x: (DESERT.x0 + DESERT.x1) / 2, z: (DESERT.z0 + DESERT.z1) / 2 };
export const inDesert = (x, z) => x > DESERT.x0 - DESERT_EDGE - 4 && z > DESERT.z0 - 14; // 레이드 싸움터(x 560 까지)와는 35m 넘게 떨어진다

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 가장자리까지 남은 거리 (m, 안쪽이 +). 네 변이 크게 물결친다
export function desertEdge(x, z) {
  const wob = (t, k) => 4 * Math.sin(t * 0.035 + k) + 1.8 * Math.sin(t * 0.11 + 2 * k);
  return Math.min(x - DESERT.x0 + wob(z, 5), DESERT.x1 - x + wob(z, 2), z - DESERT.z0 + wob(x, 7), DESERT.z1 - z + wob(x, 1));
}

// 입구 포탈 (사막 → 들판): 서쪽 가운데, 사막 안쪽(동쪽)을 바라봄
export const DESERT_ENTRY = { x: DESERT.x0 + 14, z: DESERT_MID.z };
export const DESERT_ZONES = [
  { id: 'dune', name: '모래 언덕 어귀', to: 170, lv: [40, 43] },
  { id: 'canyon', name: '붉은 바위 골짜기', to: 340, lv: [43, 47] },
  { id: 'ruin', name: '잠든 유적', to: Infinity, lv: [47, 50] },
];
export const desertDepth = (x, z) => Math.hypot(x - DESERT_ENTRY.x, z - DESERT_ENTRY.z);
// 구역을 가르는 거리: 그냥 거리로 자르면 경계가 컴퍼스로 그린 동그라미라, 자리마다 밀고 당긴다
export const zoneDepth = (x, z) => desertDepth(x, z) + 13 * Math.sin(z * 0.029 + 0.5) + 7 * Math.sin(z * 0.071 + x * 0.023) + 3 * Math.sin(z * 0.19 - x * 0.07);
export const desertZone = (x, z) => { const d = zoneDepth(x, z); return DESERT_ZONES.findIndex((zn) => d < zn.to); };

// ── 표지 ──
// 오아시스 (구역마다 하나): water 못 반지름 (들어갈 수 없음) · r 쉬는 풀밭 반지름
export const OASES = [
  { id: 'o0', name: '첫 오아시스', x: 742, z: 336, water: 7, r: 17 },
  { id: 'o1', name: '골짜기 오아시스', x: 862, z: 512, water: 8, r: 18 },
  { id: 'o2', name: '유적 오아시스', x: 1012, z: 262, water: 8, r: 18 },
];
// 이정표와 낙타 (client/src/oasis.js 가 그리고 server/oasis.js 가 받는다): sign 이면 가 본 오아시스와 입구 사이를 바로 오가고, camel 이면 낙타를 빌려 탄다
// 가 본 오아시스는 OASES 차례의 비트로 저장한다. 오아시스 풀밭에 걸어 들어서면(r) 가 본 것이 된다. 자리가 비었는지는 desert.check.js 가 본다
export const STOPS = [
  { id: 'gate', name: '사막 입구', x: 647.3, z: 377.3, sign: true },
  { id: 'camp', name: '천막촌', x: 698.4, z: 419.4, camel: true },
  { id: 'o0', name: '첫 오아시스', x: 747.3, z: 353.5, sign: true, camel: true },
  { id: 'o1', name: '골짜기 오아시스', x: 876.4, z: 516.4, sign: true, camel: true },
  { id: 'o2', name: '유적 오아시스', x: 1013.5, z: 277.7, sign: true, camel: true },
];
export const STOP_REACH = 2.8; // 이정표나 낙타에서 이만큼 안이면 쓸 수 있다 (m)
export const stopCamel = (s) => ({ x: s.sign ? s.x - 1.9 : s.x, z: s.z }); // 이정표 왼쪽에 옆으로 서 있다
export const stopNear = (x, z, reach = STOP_REACH) => STOPS.findIndex((s) => (s.sign && Math.hypot(s.x - x, s.z - z) < reach) || (s.camel && Math.hypot(stopCamel(s).x - x, stopCamel(s).z - z) < reach));
export const stopBit = (k) => { const i = OASES.findIndex((o) => o.id === STOPS[k]?.id); return i < 0 ? 0 : 1 << i; }; // 0: 늘 갈 수 있다 (입구)
export const stopOpen = (k, seen) => !!STOPS[k]?.sign && (!stopBit(k) || !!(seen & stopBit(k)));
export const stopArrive = (k) => ({ x: STOPS[k].x, z: STOPS[k].z + 1.7 }); // 이정표 앞 (남쪽)
export const CAMEL = { speed: 1.6 }; // 달리기의 몇 배 (공격하거나 맞으면 내린다)
// 바위 아치: 길이 그 밑을 지나간다. rot 은 지나가는 방향 (0 = 남쪽 +z), half 는 길 가운데에서 기둥 가운데까지
export const ARCHES = [
  { x: 808, z: 378, rot: Math.PI / 2, half: 7, r: 2.6 }, // 골짜기 들머리
  { x: 866, z: 284, rot: Math.PI * 0.94, half: 7, r: 2.6 }, // 마른 강바닥 들머리
  { x: 966, z: 392, rot: Math.PI / 2, half: 7.5, r: 2.8 }, // 유적 들머리
];
// 마른 강바닥 (필드보스 줄자 모래지렁이가 살 곳, 아직 없음) · 석상 광장 (필드보스 스핑크스 자리, 아직 없음)
export const DRY_BED = { x: 878, z: 226, r: 24 };
// 마른 강: 북쪽 끝에서 굽이쳐 내려와 넓은 웅덩이 터(DRY_BED)를 지나 스러지는 물길. 바닥이 1m 남짓 꺼지고 갈라져 있다
const BED_LINE = [[842, 152], [850, 176], [868, 198], [878, 226], [900, 246], [916, 268], [920, 284]];
export const BED_HALF = 6.5;
// 강바닥 가장자리까지 (m, 안이면 음수)
export function bedDist(x, z) {
  let d = Math.hypot(x - DRY_BED.x, z - DRY_BED.z) - DRY_BED.r + 4;
  if (x < 826 || x > 940 || z > 304) return Math.max(d, 8);
  for (let i = 1; i < BED_LINE.length; i++) {
    const [ax, az] = BED_LINE[i - 1], dx = BED_LINE[i][0] - ax, dz = BED_LINE[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - BED_HALF * (1 - 0.4 * Math.max(0, (i - 1 + t - 4) / 2)));
  }
  return d + 0.8 * Math.sin(x * 0.4 + z * 0.23) * Math.sin(z * 0.37);
}
export const STATUE_PLAZA = { x: 1082, z: 384, r: 22 };
// 피라미드: 네모 밑면 반폭 half, 문은 남쪽 (기본 카메라가 남쪽에서 보므로 문이 보이게. 던전 '모래 피라미드' 자리, 아직 없음). door 는 문 앞 공터
export const PYRAMID = { x: 1040, z: 512, half: 17, h: 19 };
export const PYRAMID_DOOR = { x: PYRAMID.x, z: PYRAMID.z + PYRAMID.half + 6, r: 8 };
export const SMALL_PYRAMIDS = [{ x: 1090, z: 470, half: 7.5, h: 8.5 }, { x: 1092, z: 500, half: 6.5, h: 7.2 }, { x: 1090, z: 527, half: 5.5, h: 6 }]; // 동쪽에 나란히 셋
const PYRAMIDS = [PYRAMID, ...SMALL_PYRAMIDS];
// 반쯤 묻힌 석상 머리: 길 북쪽에서 남쪽(카메라 쪽)을 바라봄
export const STATUES = [
  { x: 986, z: 378, rot: 0, s: 1 }, { x: 1020, z: 376, rot: 0.15, s: 1.1 },
  { x: 1046, z: 374, rot: -0.15, s: 1.15 }, { x: 1000, z: 466, rot: 0.8, s: 0.9 },
  { x: 666, z: 368, rot: 0, s: 0.8 }, // 어귀에 하나: 저 안쪽에 유적이 있다는 귀띔
];
export const OBELISKS = [{ x: 977, z: 382 }, { x: 977, z: 402 }, { x: 1058, z: 376 }, { x: 1058, z: 398 }, { x: 1030, z: 544 }, { x: 1050, z: 544 }]; // 유적 들머리·광장 앞·피라미드 앞에 둘씩
// 모래에 묻힌 배 (옛날에는 바다였대요): 뱃머리가 rot 쪽(0 = 동쪽)으로 들려 있다
export const SHIP = { x: 696, z: 226, rot: 0.35, len: 17, r: 12 };
// 큰 뼈: 오솔길이 갈비뼈 사이로 지나간다. rot 은 길 방향 (0 = 동쪽, 남쪽으로 도는 각), n 쌍
export const BONES = { x: 726, z: 508, rot: Math.PI / 4, n: 7, gap: 4, half: 4.6, r: 17 };
export const SKULL = { x: 707, z: 500, r: 2.3 };
// 천막촌: 떠돌이 상인들의 쉼터 (나중에 낙타·상인 자리)
export const CAMP = { x: 688, z: 410, r: 12 };
export const TENTS = [{ x: 682, z: 403, rot: 0.6, r: 2.6, color: 0 }, { x: 692, z: 401.5, rot: -0.2, r: 2.9, color: 1 }, { x: 679, z: 412, rot: 1.5, r: 2.4, color: 2 }];
// 불 피운 돌그릇: 석상 광장 둘레 넷 · 신전 문 앞 둘 · 피라미드 문 앞 둘. 천막촌 모닥불과 함께 밤을 밝힌다
export const BRAZIERS = [
  ...[0.62, 2.2, 3.9, 5.5].map((a) => ({ x: STATUE_PLAZA.x + Math.cos(a) * 17.5, z: STATUE_PLAZA.z + Math.sin(a) * 17.5 })),
  { x: 1065, z: 308.5 }, { x: 1075, z: 308.5 }, { x: 1035.5, z: 541.5 }, { x: 1044.5, z: 541.5 },
];
// 무너진 신전: 기둥으로 두른 네모 마당 (반폭 hx · hz), 문은 남쪽, 북쪽 끝에 제단
export const TEMPLE = { x: 1070, z: 296, hx: 15, hz: 10, r: 20 };
// 탁자처럼 꼭대기가 납작한 큰 바위산 (골짜기 표지) · 공 바위를 인 돌기둥
export const MESAS = [
  { x: 826, z: 322, r: 10, h: 14 }, { x: 912, z: 326, r: 11, h: 16 }, { x: 900, z: 456, r: 9.5, h: 13 }, { x: 806, z: 466, r: 8.5, h: 12 },
  { x: 944, z: 292, r: 8.5, h: 12 }, { x: 944, z: 474, r: 9, h: 14 }, { x: 806, z: 270, r: 8, h: 11 }, { x: 890, z: 566, r: 8.5, h: 11 },
];
export const BALANCED = [{ x: 822, z: 430, s: 1 }, { x: 876, z: 432, s: 1.2 }, { x: 922, z: 250, s: 1.1 }, { x: 838, z: 200, s: 1 }, { x: 930, z: 540, s: 1.15 }];

// 다져진 길: 큰길(입구 → 유적 광장)과 갈림길 넷, 바깥을 도는 좁은 오솔길 (보이기만, 막지 않음). 길 둘레는 언덕이 낮다
export const DESERT_PATH_HALF = 2.8, TRAIL_HALF = 2;
const FORK = [860, 391]; // 골짜기 한가운데 네거리
export const DESERT_PATHS = [
  { half: DESERT_PATH_HALF, pts: [[634, 380], [664, 384], [700, 372], [722, 356], [750, 358], [780, 372], [808, 378], [832, 392], FORK, [886, 376], [912, 379], [938, 396], [966, 392], [1000, 390], [1040, 388], [1082, 384]] }, // 큰길
  { half: DESERT_PATH_HALF, pts: [FORK, [869, 354], [857, 322], [862, 304], [866, 284], [872, 252], [878, 226]] }, // 마른 강바닥으로
  { half: DESERT_PATH_HALF, pts: [FORK, [851, 428], [841, 466], [850, 494]] }, // 골짜기 오아시스로
  { half: DESERT_PATH_HALF, pts: [[1000, 390], [1008, 340], [1006, 300], [1010, 280]] }, // 유적 오아시스로
  { half: DESERT_PATH_HALF, pts: [[1000, 390], [1010, 430], [1014, 470], [1010, 500], [1011, 532], [1022, 552], [PYRAMID_DOOR.x, 555], [PYRAMID_DOOR.x, PYRAMID_DOOR.z + 1]] }, // 피라미드로
];
export const DESERT_TRAILS = [
  { half: TRAIL_HALF, pts: [[718, 359], [712, 322], [702, 284], [702, 254], [722, 240], [760, 222], [808, 214], [856, 224]] }, // 배를 지나 마른 강바닥
  { half: TRAIL_HALF, pts: [[900, 227], [930, 230], [964, 248], [994, 260]] }, // 강바닥 → 유적 오아시스
  { half: TRAIL_HALF, pts: [[1030, 268], [1044, 296], [1052, 318], [1070, 322], [1079, 344], [1082, 364]] }, // 오아시스 → 신전 → 광장
  { half: TRAIL_HALF, pts: [[700, 372], [706, 404], [704, 440], [705, 470], [715, 497], [737, 519], [770, 532], [806, 528], [844, 518]] }, // 천막촌 → 뼈 → 골짜기 오아시스
  { half: TRAIL_HALF, pts: [[880, 516], [920, 522], [964, 514], [1010, 500]] }, // 골짜기 오아시스 → 피라미드
  { half: TRAIL_HALF, pts: [[1014, 470], [1042, 478], [1066, 464], [1082, 436], [1083, 404]] }, // 피라미드 → 광장
];
// 길마다 조각과 둘레 네모: 이미 찾은 것보다 먼 네모는 건너뛴다 (높이 지도와 땅 그림이 이 셈을 15만 번 한다)
const SEGS = [...DESERT_PATHS, ...DESERT_TRAILS].flatMap(({ half, pts: P }) => P.slice(1).map(([bx, bz], i) => {
  const [ax, az] = P[i], dx = bx - ax, dz = bz - az;
  return { ax, az, dx, dz, L2: dx * dx + dz * dz, add: DESERT_PATH_HALF - half, x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
}));
// 가장 가까운 길 가운데까지 (m). 좁은 오솔길은 그만큼 더 멀다고 쳐서, 어느 길이든 DESERT_PATH_HALF 보다 가까우면 길 위다
export function desertPathDist(x, z) {
  let best = Infinity;
  for (const g of SEGS) {
    const m = best - g.add;
    if (x < g.x0 - m || x > g.x1 + m || z < g.z0 - m || z > g.z1 + m) continue;
    const t = Math.max(0, Math.min(1, ((x - g.ax) * g.dx + (z - g.az) * g.dz) / g.L2));
    const d = Math.sqrt((x - g.ax - g.dx * t) ** 2 + (z - g.az - g.dz * t) ** 2) + g.add;
    if (d < best) best = d;
  }
  return best;
}
// 길을 step 마다 짚는다: { x, z, nx, nz(왼쪽 = 가는 방향의 북쪽 옆), at 걸어온 거리 }
function* along(pts, step) {
  let left = step / 2, at = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, L = Math.hypot(dx, dz);
    for (; left < L; left += step) yield { x: ax + dx * left / L, z: az + dz * left / L, nx: dz / L, nz: -dx / L, at: at + left };
    left -= L; at += L;
  }
}
// 갈비뼈 자리: 길 양옆에 한 쌍씩 (가운데 쌍이 가장 크다)
export const RIBS = Array.from({ length: BONES.n }, (_, i) => {
  const d = (i - (BONES.n - 1) / 2) * BONES.gap, s = 1 - Math.abs(i - (BONES.n - 1) / 2) * 0.12;
  return { x: BONES.x + Math.cos(BONES.rot) * d, z: BONES.z + Math.sin(BONES.rot) * d, s };
});
// 비워 두는 둥근 곳들 (나무·바위·언덕이 비켜 간다)
const OPEN = [
  { ...DESERT_ENTRY, r: 15 }, ...OASES, DRY_BED, STATUE_PLAZA, PYRAMID_DOOR, SHIP, BONES, CAMP, TEMPLE,
  ...PYRAMIDS.map((p) => ({ x: p.x, z: p.z, r: p.half * Math.SQRT2 + 1.5 })),
  ...MESAS.map((m) => ({ x: m.x, z: m.z, r: m.r + 1 })), ...BALANCED.map((b) => ({ x: b.x, z: b.z, r: 2.5 })), ...OBELISKS.map((o) => ({ ...o, r: 1.5 })),
  ...BED_LINE.map(([x, z]) => ({ x, z, r: BED_HALF + 1 })),
  ...STATUES.map((s) => ({ x: s.x, z: s.z, r: 4 * s.s })),
  ...ARCHES.map((a) => ({ x: a.x, z: a.z, r: a.half + a.r })),
];
const CRAB_SPOT = { x: 687, z: 248, arena: 18 }; // 나침반 소라게(DESERT_CRAB) 자리와 싸움터 반지름
// 비워 두는 곳 가장자리까지 (m, 안이면 음수). 15m 넘게 먼 곳은 모두 15 로 친다: 쓰는 곳이 14m 안만 보므로 멀리 있는 것은 셈하지 않는다
export const openDist = (x, z) => {
  let d = 15;
  for (const o of OPEN) {
    const dx = x - o.x, dz = z - o.z, m = d + o.r;
    if (dx > m || -dx > m || dz > m || -dz > m) continue;
    d = Math.min(d, Math.sqrt(dx * dx + dz * dz) - o.r);
  }
  return d;
};

// ── 모래 언덕 높이 (m) ── 바람이 서쪽에서 불어 서쪽은 완만하고 동쪽은 가파른 초승달 물결. 안쪽 구역일수록 낮다
// 길·오아시스·표지 둘레는 평평하고, 땅 그림 바깥 끝에서는 0 (높이 지도 밖은 0 이라 이어지게)
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function duneHeight(x, z) {
  const u = x * 0.115 + 1.5 * Math.sin(z * 0.031 + 0.6) + 0.5 * Math.sin(z * 0.083);
  const f = u / (Math.PI * 2) - Math.floor(u / (Math.PI * 2)); // 물결 하나 안의 자리 0~1
  const ridge = f < 0.68 ? smooth(0, 0.68, f) : 1 - smooth(0.68, 1, f); // 천천히 올라 빨리 내려감
  const big = 0.55 + 0.45 * Math.sin(x * 0.021 + z * 0.027 + 1); // 큰 언덕과 낮은 언덕이 번갈아
  const d = desertDepth(x, z);
  const amp = 4.4 - 2.4 * smooth(150, 200, d) - 0.7 * smooth(320, 370, d);
  return amp * ridge * big + 0.25 * (1 + Math.sin(x * 0.19 + z * 0.13));
}
// 둘레 모래 둑: 못 가는 바깥을 높여, 세상이 뚝 끊긴 끝이 안 보이게 가린다. 남쪽은 낮다 (카메라가 그쪽에 있다)
function rim(x, z, e) {
  if (e > 0) return 0;
  const out = Math.min(x - DESERT.x0, DESERT.x1 - x, z - DESERT.z0, DESERT.z1 - z) + DESERT_EDGE + 1; // 땅 그림 끝까지 남은 거리
  const south = smooth(DESERT.z1 - 26, DESERT.z1, z);
  return smooth(0, 9, -e) * smooth(0, 6, out) * (6.5 + 1.6 * Math.sin(x * 0.09 + 1) * Math.sin(z * 0.08)) * (1 - 0.55 * south);
}
export function desertHeight(x, z) {
  const e = desertEdge(x, z);
  const edge = smooth(-10, 2, e), bank = rim(x, z, e);
  if (!edge) return bank; // 둘레 바깥은 언덕을 셈하지 않는다
  const flat = Math.min(smooth(1.5, 15, desertPathDist(x, z)), smooth(0, 14, openDist(x, z)));
  const bed = bedDist(x, z);
  return duneHeight(x, z) * flat * edge + bank - (bed < 1.5 ? 1.1 * smooth(1.5, -4, bed) * smooth(DESERT_PATH_HALF, DESERT_PATH_HALF + 4, desertPathDist(x, z)) * edge : 0); // 강바닥은 꺼진다 (길이 지나는 곳은 평평하게)
}

// ── 사막 지도 ── 바위 절벽(여러 덩이) · 외딴 바위 · 선인장 · 야자수 · 마른 덤불(안 부딪힘) · 유적 기둥·무너진 벽
function generateDesert(seed = 20261223) {
  const rand = seeded(seed);
  const rnd = () => ({ x: DESERT.x0 + rand() * (DESERT.x1 - DESERT.x0), z: DESERT.z0 + rand() * (DESERT.z1 - DESERT.z0) });
  const solid = []; // 이미 놓은 것 { x, z, r }
  const near = new Map(); // 16m 칸 → 그 칸의 것들 (놓을 때마다 다 견주지 않게)
  const nk = (x, z) => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  const free = (x, z, r, gap) => {
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const o of near.get(nk(x + i * 16, z + j * 16)) ?? []) if ((x - o.x) ** 2 + (z - o.z) ** 2 < (r + o.r + gap) ** 2) return false;
    return true;
  };
  const keep = (o) => { const k = nk(o.x, o.z); if (!near.has(k)) near.set(k, []); near.get(k).push(o); }; // 자리만 맡아 둔다 (부딪힘은 아래 colliders 에 따로)
  const put = (o) => { solid.push(o); keep(o); };
  for (const s of STATUES) keep({ x: s.x, z: s.z, r: 3 * s.s });
  for (const m of MESAS) keep(m);
  for (const p of PYRAMIDS) keep({ x: p.x, z: p.z, r: p.half * 1.3 });
  const clear = (x, z, m) => desertEdge(x, z) > m && desertPathDist(x, z) > DESERT_PATH_HALF + 1.2 + m && openDist(x, z) > m;

  const rocks = []; // { x, z, r, h, rot, look } look 3 은 큰 바위산
  for (const m of MESAS) rocks.push({ ...m, rot: m.x % 6.28, look: 3 });
  const rock = (x, z, r, h) => ({ x, z, r, h, rot: rand() * 6.28, look: Math.floor(rand() * 3) });
  // 협곡: 골짜기 큰길과 갈림길 양옆에 이어진 절벽. 45m 마다 끊어 드나드는 틈을 둔다
  const walls0 = [];
  const canyon = [DESERT_PATHS[0].pts.slice(6, 13), DESERT_PATHS[1].pts.slice(0, 5), DESERT_PATHS[2].pts];
  for (const [w, pts] of canyon.entries()) for (const p of along(pts, 3.6)) for (const side of [1, -1]) {
    if ((p.at + (side > 0 ? 0 : 20) + w * 9) % 45 < 13) continue; // 틈
    const nx = p.nx * side, nz = p.nz * side, high = nz < 0.45; // 남쪽(카메라 쪽) 절벽만 낮고 멀다
    const wave = Math.sin(p.at * 0.13 + w * 2 + side) * 1.3;
    const off = (high ? 10.2 : 14) + wave, r = (high ? 3.2 : 2.3) + rand() * 1; // 평소 화면(길에서 북쪽 9m 쯤까지)에 절벽 밑동이 들어오게 바짝
    walls0.push(rock(p.x + nx * off, p.z + nz * off, r, high ? 8 + Math.sin(p.at * 0.09) * 2 + rand() * 2 : 1.8 + rand() * 1.4));
    if (high && w === 0) walls0.push(rock(p.x + nx * (off + 5.2), p.z + nz * (off + 5.2), r + 0.8, 12 + Math.sin(p.at * 0.07) * 2.5 + rand() * 2)); // 뒤에 한 겹 더 높게
  }
  const first = walls0.filter((o) => clear(o.x, o.z, o.r + 0.8) && desertPathDist(o.x, o.z) > o.r + 4.4 && free(o.x, o.z, o.r, 2.5));
  // 이웃이 없는 외톨이 덩이는 뺀다
  for (const o of first) if (first.filter((q) => q !== o && Math.hypot(q.x - o.x, q.z - o.z) < (q.r + o.r)).length) { rocks.push(o); put(o); }
  // 흩어진 절벽 줄: 협곡 바깥 골짜기에 길게 (줄마다 덩이 5~9개, 가운데가 높다)
  for (let i = 0, made = 0; i < 4000 && made < 17; i++) {
    const c = rnd();
    if (desertZone(c.x, c.z) !== 1) continue;
    const n = 5 + Math.floor(rand() * 5), a = rand() * Math.PI, bend = (rand() - 0.5) * 0.16;
    const line = [];
    for (let k = 0, x = c.x, z = c.z, t = a; k < n; k++) {
      const mid = 1 - Math.abs(k / (n - 1) - 0.5) * 1.5; // 0.25(끝) ~ 1(가운데)
      const r = 2 + mid * 1.7 + rand() * 0.6;
      line.push(rock(x, z, r, 3 + mid * 6 + rand() * 1.6));
      x += Math.cos(t) * r * 1.25; z += Math.sin(t) * r * 1.25; t += bend;
    }
    // 절벽 줄끼리는 6m 넘게 띄운다: 사이가 막다른 골목이 되지 않게
    if (!line.every((o) => clear(o.x, o.z, o.r + 2) && free(o.x, o.z, o.r, 6))) continue;
    for (const o of line) { rocks.push(o); put(o); }
    made++;
  }
  // 외딴 바위: 골짜기는 붉은 돌기둥, 다른 곳은 낮은 바위
  for (let i = 0, made = 0; i < 6000 && made < 150; i++) {
    const { x, z } = rnd();
    const zone = desertZone(x, z);
    const tall = zone === 1 && rand() < 0.35;
    const r = tall ? 1.5 + rand() * 1.1 : 0.7 + rand() * 1.1;
    if (!clear(x, z, r + 0.6) || !free(x, z, r, 3)) continue;
    const o = { x, z, r, h: tall ? 4 + rand() * 4 : r * (0.8 + rand() * 0.5), rot: rand() * 6.28, look: Math.floor(rand() * 3) };
    rocks.push(o); put(o); made++;
  }
  // 유적: 길·광장·피라미드 둘레에 늘어선 기둥과 무너진 벽. fall: 0 온전 · 1 부러짐
  const pillars = []; // { x, z, r, h, rot }
  const pillar = (x, z, h) => { if (free(x, z, 0.8, 0.8) && desertPathDist(x, z) > DESERT_PATH_HALF + 1.5) { const o = { x, z, r: 0.8, h, rot: rand() * 6.28 }; pillars.push(o); put(o); } };
  for (let x = 984; x <= 1064; x += 10) for (const side of [-1, 1]) pillar(x, 389 + side * 6.5, rand() < 0.35 ? 1.4 + rand() * 1.6 : 5.6); // 큰길 양옆
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + 0.2; pillar(STATUE_PLAZA.x + Math.cos(a) * (STATUE_PLAZA.r - 1.5), STATUE_PLAZA.z + Math.sin(a) * (STATUE_PLAZA.r - 1.5), rand() < 0.3 ? 1.5 + rand() * 2 : 6.2); }
  for (const k of [-1, 1]) for (const d of [0, 7]) pillar(PYRAMID_DOOR.x + k * 5.5, PYRAMID_DOOR.z + 1 - d * 0.6, 5.6);
  // 신전: 마당을 두른 기둥 (남쪽 가운데는 문이라 비움)
  for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) if (!(s > 0 && Math.abs(k) < 1)) pillar(TEMPLE.x + (k / 3) * TEMPLE.hx, TEMPLE.z + s * TEMPLE.hz, rand() < 0.3 ? 1.6 + rand() * 2 : 5.6);
  for (const k of [-0.34, 0.34]) for (const s of [-1, 1]) pillar(TEMPLE.x + s * TEMPLE.hx, TEMPLE.z + k * TEMPLE.hz, rand() < 0.3 ? 2 + rand() * 2 : 5.6);
  // 무너진 벽 (원 여러 개로 막음). 집터: 네모 방의 세 벽과 문이 있는 한 벽
  const walls = []; // { x, z, rot, len, h, seed }
  const wallPts = (x, z, rot, len) => { const out = []; for (let d = -len / 2 + 0.6; d <= len / 2 - 0.5; d += 1) out.push({ x: x + Math.cos(rot) * d, z: z - Math.sin(rot) * d, r: 0.65 }); return out; };
  for (let i = 0, made = 0; i < 6000 && made < 15; i++) {
    const { x, z } = rnd();
    if (desertZone(x, z) !== 2 || Math.min(Math.hypot(x - PYRAMID.x, z - PYRAMID.z), Math.hypot(x - 1000, z - 390), Math.hypot(x - TEMPLE.x, z - TEMPLE.z)) > 78) continue; // 마을처럼 표지 둘레에 모여 있게
    const a = 4.5 + rand() * 2, b = 4 + rand() * 1.5, door = rand() < 0.5 ? 1 : -1;
    const room = [
      { x, z: z - b, rot: 0, len: a * 2 }, { x: x - a, z, rot: Math.PI / 2, len: b * 2 - 1 }, { x: x + a, z, rot: Math.PI / 2, len: b * 2 - 1 },
      { x: x + door * (a * 0.55), z: z + b, rot: 0, len: a * 0.9 }, // 남쪽 벽은 반쪽만: 카메라에서도 안이 보이고 드나들 수 있다
    ];
    const pts = room.flatMap((w) => wallPts(w.x, w.z, w.rot, w.len));
    if (!clear(x, z, 6) || !pts.every((o) => clear(o.x, o.z, 1.5) && free(o.x, o.z, o.r, 3.2))) continue;
    for (const w of room) walls.push({ ...w, h: 1.2 + rand() * 1.6, seed: rand() });
    for (const o of pts) put(o);
    made++;
  }
  // 선인장: 어귀에 많고 안쪽은 드물다 · look 0 팔 달린 기둥 · 1 둥근 것
  const cacti = [];
  for (let i = 0; i < 12000 && cacti.length < 330; i++) {
    const { x, z } = rnd();
    if (rand() > [1, 0.4, 0.15][desertZone(x, z)]) continue;
    const look = rand() < 0.3 ? 1 : 0, s = 0.8 + rand() * 0.7, r = (look ? 0.55 : 0.35) * s;
    if (!clear(x, z, r + 0.8) || !free(x, z, r, 2.6)) continue;
    const o = { x, z, s, r, rot: rand() * 6.28, look };
    cacti.push(o); put(o);
  }
  // 야자수: 오아시스 물가를 두르고, 길이 들어오는 쪽은 드문드문
  const palms = []; // 벨 수 있는 나무라 그림·부딪힘은 채집 나무와 같이 센다 (shared/world.js DESERT_GATHER)
  for (const o of OASES) for (let k = 0, i = 0; k < 17 && i < 400; i++) {
    const a = rand() * Math.PI * 2, d = o.water + 1.6 + rand() * (o.r - o.water - 2);
    const x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, s = 0.9 + rand() * 0.5;
    if (desertPathDist(x, z) < DESERT_PATH_HALF + 1.5 || !free(x, z, 0.35, 2.2)) continue;
    const t = { x, z, s, r: 0.32 * s, rot: rand() * 6.28 };
    palms.push(t); keep(t); k++;
  }
  // 숨은 볼거리: 길에서 멀리 벗어난 빈 땅에 띄엄띄엄 (서로 48m 넘게). 지도에는 안 나온다 — 돌아다니다 찾는 재미
  // kind: cart 부서진 수레 · well 마른 우물 · head 묻힌 석상 머리 · chest 열린 보물 상자 · nest 큰 알 둥지 · swords 모래에 꽂힌 칼과 방패
  const finds = [];
  const FIND = [['cart', 1.5], ['well', 1.15], ['head', 1.7], ['chest', 0.8], ['nest', 1.6], ['swords', 0.9]];
  for (let i = 0; i < 6000 && finds.length < 18; i++) {
    const { x, z } = rnd(), [kind, r] = FIND[finds.length % FIND.length];
    if (desertEdge(x, z) < 12 || desertPathDist(x, z) < 15 || openDist(x, z) < 8 || !free(x, z, r, 2.5) || finds.some((o) => Math.hypot(x - o.x, z - o.z) < 48)) continue;
    const o = { x, z, r, kind, rot: (rand() - 0.5) * 0.9 }; // 앞이 남쪽(카메라 쪽)을 보게 조금만 돌린다
    finds.push(o); put(o);
  }
  // 길가 소품: 평소 화면은 16m 쯤만 보여, 큰 표지 사이가 빈 모래로만 보이지 않게 길 양옆 3~9m 에 작은 것을 놓는다. 구역마다 다른 것으로
  // kind: stones 잔돌 · tuft 모래풀 · bloom 사막 꽃 · pear 손바닥 선인장 · shell 조개 · star 불가사리 · bone 작은 뼈 · pot 항아리 · drum 쓰러진 기둥 토막 · cairn 돌탑
  // pear·drum·cairn 만 부딪힌다 (무릎보다 높은 것)
  const bits = [];
  const KIT = [
    ['tuft', 'tuft', 'tuft', 'bloom', 'stones', 'stones', 'pear', 'shell', 'star', 'bone'],
    ['stones', 'stones', 'stones', 'tuft', 'tuft', 'bloom', 'cairn', 'pear', 'bone'],
    ['tuft', 'tuft', 'stones', 'stones', 'pot', 'pot', 'drum', 'bloom', 'cairn'],
  ];
  const HARD = { pear: 0.5, drum: 0.75, cairn: 0.45 };
  const bit = (x, z, kind) => {
    const s = 0.8 + rand() * 0.5, r = (HARD[kind] ?? 0.25) * s;
    if (desertEdge(x, z) < 2 || desertPathDist(x, z) < DESERT_PATH_HALF + r + 0.5 || !free(x, z, r, HARD[kind] ? 1.6 : 0.25) || OASES.some((o) => Math.hypot(x - o.x, z - o.z) < o.water + 1.5)) return false;
    if (HARD[kind] && openDist(x, z) < r + 0.6) return false; // 싸움터·공터에는 막는 것을 안 놓는다
    const o = { x, z, s, r, rot: rand() * 6.28, kind };
    bits.push(o);
    if (HARD[kind]) put(o); else keep({ x, z, r: 0.25 });
    return true;
  };
  const kindAt = (x, z) => { const k = KIT[desertZone(x, z)]; return k[Math.floor(rand() * k.length)]; };
  const cluster = (x, z) => { // 하나를 놓고 그 곁에 잔돌·풀을 두셋 더: 띄엄띄엄 하나씩보다 자연스럽다
    if (!bit(x, z, kindAt(x, z))) return;
    for (let k = Math.floor(rand() * 3); k >= 0; k--) { const a = rand() * 6.28, d = 0.7 + rand() * 1.1; bit(x + Math.cos(a) * d, z + Math.sin(a) * d, rand() < 0.6 ? 'tuft' : rand() < 0.75 ? 'stones' : 'bloom'); }
  };
  for (const { pts } of [...DESERT_PATHS, ...DESERT_TRAILS]) for (const p of along(pts, 4.6)) for (const side of [1, -1]) if (rand() < 0.8) { const d = 3.6 + rand() * rand() * 6.5, a = (rand() - 0.5) * 3; cluster(p.x + p.nx * side * d + p.nz * a, p.z + p.nz * side * d - p.nx * a); }
  for (let i = 0; i < 900; i++) { const { x, z } = rnd(); cluster(x, z); } // 길 밖에도 드문드문
  for (const o of OASES) for (let k = 0; k < 34; k++) { const a = rand() * 6.28, d = o.water + 2 + rand() * (o.r - o.water - 1); bit(o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, rand() < 0.5 ? 'bloom' : 'tuft'); } // 물가 꽃밭
  for (let k = 0; k < 16; k++) { const a = rand() * 6.28, d = 7 + rand() * 7; bit(SHIP.x + Math.cos(a) * d * 1.3, SHIP.z + Math.sin(a) * d, rand() < 0.6 ? 'shell' : 'star'); } // 배 둘레 조개: 옛날에는 바다
  // 물가 갈대 (장식): 물과 풀밭 사이에 다발로
  const reeds = [];
  for (const o of OASES) for (let k = 0; k < 46; k++) {
    const a = Math.floor(rand() * 9) * 0.7 + rand() * 0.45, d = o.water + 0.1 + rand() * 1.1;
    reeds.push({ x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d, s: 0.8 + rand() * 0.5, rot: rand() * 6.28 });
  }
  // 오솔길 깃대 (장식): 26m 마다 길 양옆을 번갈아. 넓은 데서 길을 놓치지 않게
  const flags = [];
  for (const t of DESERT_TRAILS) { let k = 0; for (const p of along(t.pts, 26)) { const s = k++ % 2 ? -1 : 1, x = p.x + p.nx * 3.4 * s, z = p.z + p.nz * 3.4 * s; if (free(x, z, 0.3, 0.8)) flags.push({ x, z, rot: rand() * 0.6 - 0.3 }); } }
  // 골짜기 둘레 절벽 (장식: 못 가는 바깥에 선다). 남쪽은 낮게
  const border = [];
  for (let side = 0; side < 2; side++) for (let x = DESERT.x0; x < DESERT.x1; x += 5.4) {
    let z = side ? DESERT.z1 : DESERT.z0;
    for (let k = 0; k < 8; k++) z += (side ? 1 : -1) * (desertEdge(x, z) + (side ? 6 : 5)); // 가장자리에서 5~6m 바깥
    if (desertZone(x, z) === 1) border.push(rock(x, z, 3.6 + rand() * 1.2, side ? 1.5 + rand() * 1.5 : 6 + Math.sin(x * 0.08) * 2.5 + rand() * 2.5));
  }
  // 마른 덤불 (장식): 무리 지어
  const shrubs = [];
  for (let i = 0; i < 20000 && shrubs.length < 700; i++) {
    const c = shrubs.length % 5 ? shrubs[shrubs.length - 1] : null;
    const { x, z } = c ? { x: c.x + (rand() - 0.5) * 5, z: c.z + (rand() - 0.5) * 5 } : rnd();
    if (desertEdge(x, z) < 1 || desertPathDist(x, z) < DESERT_PATH_HALF + 0.4 || openDist(x, z) < 0 || !free(x, z, 0.2, 0.3)) continue;
    shrubs.push({ x, z, s: 0.7 + rand() * 0.7, rot: rand() * 6.28 });
  }
  // 나침반 소라게 싸움터는 비운다: 바늘이 가리키는 쪽에 바위가 있으면 설 자리가 없다. 다 놓은 뒤에 빼서 다른 것의 자리는 그대로다
  const inLair = (o) => Math.hypot(o.x - CRAB_SPOT.x, o.z - CRAB_SPOT.z) < CRAB_SPOT.arena + o.r;
  for (const list of [rocks, cacti, solid]) list.splice(0, list.length, ...list.filter((o) => !inLair(o)));
  const colliders = [
    ...solid.map(({ x, z, r }) => ({ x, z, r })),
    ...OASES.map((o) => ({ x: o.x, z: o.z, r: o.water - 0.4 })), // 물가는 조금 밟을 수 있게
    ...ARCHES.flatMap((a) => [-1, 1].map((k) => ({ x: a.x + Math.cos(a.rot) * a.half * k, z: a.z - Math.sin(a.rot) * a.half * k, r: a.r }))),
    ...STATUES.map((s) => ({ x: s.x, z: s.z, r: 2.3 * s.s })),
    ...MESAS.map((m) => ({ x: m.x, z: m.z, r: m.r })), ...BALANCED.map((b) => ({ x: b.x, z: b.z, r: 1.3 * b.s })), ...OBELISKS.map((o) => ({ ...o, r: 0.95 })),
    ...[-0.36, -0.18, 0, 0.18, 0.36].map((k) => ({ x: SHIP.x + Math.cos(SHIP.rot) * SHIP.len * k, z: SHIP.z - Math.sin(SHIP.rot) * SHIP.len * k, r: 2.7 - Math.abs(k) * 2.4 })),
    ...RIBS.flatMap((o) => [-1, 1].map((k) => ({ x: o.x - Math.sin(BONES.rot) * BONES.half * o.s * k, z: o.z + Math.cos(BONES.rot) * BONES.half * o.s * k, r: 0.45 }))),
    { ...SKULL }, ...TENTS.map((t) => ({ x: t.x, z: t.z, r: t.r })), ...BRAZIERS.map((b) => ({ ...b, r: 0.6 })), { x: CAMP.x, z: CAMP.z, r: 0.8 }, // 천막촌 가운데 모닥불
    { x: TEMPLE.x, z: TEMPLE.z - 5, r: 1.9 }, // 제단
  ];
  return { rocks, border, pillars, walls, cacti, palms, shrubs, reeds, flags, bits, finds, colliders };
}
export const DESERT_MAP = generateDesert();

// 부딪힘 원을 4m 칸에 나눠 둔다 (forest.js·swamp.js 와 같은 셈)
const CELL = 4;
const cellKey = (cx, cz) => cx * 4096 + cz;
const CELLS = new Map();
export function addDesertCollider(c) {
  const x0 = Math.floor((c.x - c.r - 1) / CELL), x1 = Math.floor((c.x + c.r + 1) / CELL);
  const z0 = Math.floor((c.z - c.r - 1) / CELL), z1 = Math.floor((c.z + c.r + 1) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const k = cellKey(cx, cz);
    if (!CELLS.has(k)) CELLS.set(k, []);
    CELLS.get(k).push(c);
  }
}
for (const c of DESERT_MAP.colliders) addDesertCollider(c);

export function desertBlocked(x, z, radius) {
  if (desertEdge(x, z) < radius) return true;
  for (const p of PYRAMIDS) if (Math.abs(x - p.x) < p.half + radius && Math.abs(z - p.z) < p.half + radius) return true;
  for (const c of CELLS.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
    const rr = c.r + radius;
    if ((x - c.x) ** 2 + (z - c.z) ** 2 < rr * rr) return true;
  }
  return false;
}

// ── 필드보스 자리 ── 몬스터 무리가 싸움터를 비켜 가야 하므로 보스를 만들기 전에 자리부터 정해 둔다 (docs/사막_몬스터_설계.md 2장)
export const DESERT_CRAB = { id: 'b5', kind: 'sorage', lv: 42, ...CRAB_SPOT, rot: Math.atan2(DESERT_ENTRY.x - CRAB_SPOT.x, DESERT_ENTRY.z - CRAB_SPOT.z) }; // 묻힌 배 남쪽 빈터, 입구 쪽을 봄
export const DESERT_WORM = { id: 'b6', kind: 'julja', lv: 45, x: DRY_BED.x, z: DRY_BED.z, arena: 24, rot: Math.atan2(DESERT_ENTRY.x - DRY_BED.x, DESERT_ENTRY.z - DRY_BED.z) }; // 마른 강바닥
export const DESERT_SPHINX = { id: 'b7', kind: 'sphinx', lv: 50, x: STATUE_PLAZA.x, z: STATUE_PLAZA.z, arena: STATUE_PLAZA.r, rot: Math.atan2(DESERT_ENTRY.x - STATUE_PLAZA.x, DESERT_ENTRY.z - STATUE_PLAZA.z) }; // 석상 광장
export const DESERT_BOSSES = [DESERT_CRAB, DESERT_WORM, DESERT_SPHINX];
// 메인 퀘스트에서 찾아가는 곳: r 안에 들어서면 찾은 것 (client/src/main.js desertSee · shop.js MAIN 14·15장)
export const DESERT_SPOTS = { ship: { x: SHIP.x, z: SHIP.z, r: SHIP.r + 4 }, ruin: { x: OASES[2].x, z: OASES[2].z, r: OASES[2].r } };
export const FIND_NEAR = 4; // 숨은 볼거리(DESERT_MAP.finds) 가장자리에서 이만큼 안이면 찾은 것 (16장)
// 무리가 비켜 갈 자리: 필드보스 싸움터 · 모래시계 굴 입구
export const DESERT_CAVE = { x: 806, z: 476, r: 8, rot: 0 }; // 바위산 남쪽 굴 입구, 남쪽(화면 앞)을 바라봄 (shared/dungeon.js DUNGEONS[3])
const LAIRS = [...DESERT_BOSSES, { ...DESERT_CAVE, arena: 0 }, { ...PYRAMID_DOOR, arena: 0 }]; // 피라미드 문

// ── 사막 몬스터 자리 ── 숲·늪과 달리 넓어서 3~5마리씩 무리로 둔다: 무리 하나가 같은 종류, 저마다 제 자리를 작게 빙 돈다
// 구역마다 종류별 마릿수(n)를 정해 놓고, 입구에서 멀수록 높은 레벨. 레벨이 가장 높은 종류부터 놓는다 (그 레벨이 되는 바깥 띠가 좁아서)
// 구역을 차례로 놓아 뒤에 붙이므로, 다음 구역을 더해도 앞 구역 번호(e0 …)는 그대로다
export const DESERT_ZONE_KINDS = [
  { seed: 20270101, kinds: [['yeou', 40, 24], ['jeongal', 41, 20], ['seonin', 42, 20], ['ttat', 43, 16]] }, // 모래 언덕 어귀 [종류, 기본 레벨, 마릿수]
  { seed: 20270102, kinds: [['domabaem', 44, 32], ['sapo', 45, 32], ['doksuri', 46, 28], ['sanyang', 47, 28]] }, // 붉은 바위 골짜기
  { seed: 20270103, kinds: [['kobeura', 47, 28], ['soettong', 48, 24], ['jakal', 49, 28], ['mira', 50, 20]], pairs: ['jakal'] }, // 잠든 유적 (석상 자칼은 늘 둘씩)
];
function placeDesertMonsters() {
  const herds = []; // { x, z, r, mobs: [{ kind, lv, x, z, r }] }
  DESERT_ZONE_KINDS.forEach((ZK, zi) => {
    const rand = seeded(ZK.seed), zone = DESERT_ZONES[zi];
    const from = zi ? DESERT_ZONES[zi - 1].to + 4 : 26, to = Math.min(zone.to, 520) - 4; // 어귀는 포탈 앞을 비운다
    const lvAt = (x, z) => Math.min(zone.lv[1], zone.lv[0] + Math.floor(Math.max(0, (zoneDepth(x, z) - from) / (to - from)) * (zone.lv[1] - zone.lv[0] + 1)));
    const clearRing = (x, z, r) => { // 빙 도는 길과 그 안이 비었는지
      if (desertBlocked(x, z, 0.6)) return false;
      for (let a = 0; a < 12; a++) { const s = Math.sin(a * Math.PI / 6), c = Math.cos(a * Math.PI / 6); if (desertBlocked(x + s * r, z + c * r, 0.6) || desertBlocked(x + s * r / 2, z + c * r / 2, 0.6)) return false; }
      return true;
    };
    for (const [kind, base, total] of [...ZK.kinds].sort((a, b) => b[1] - a[1])) for (let left = total, i = 0; left > 0 && i < 40000; i++) {
      const x = DESERT.x0 + rand() * (DESERT.x1 - DESERT.x0), z = DESERT.z0 + rand() * (DESERT.z1 - DESERT.z0);
      if (desertZone(x, z) !== zi || desertDepth(x, z) < 30) continue;
      const lv = lvAt(x, z), path = desertPathDist(x, z), R = 6.2; // R: 무리가 차지하는 반지름
      if (lv < base || lv > base + (zi ? 2 : 1) || path < DESERT_PATH_HALF + R || path > (rand() < 0.6 ? 24 : 60)) continue; // 열에 여섯은 길에서 보이는 곳에
      if (desertEdge(x, z) < R + 3 || openDist(x, z) < 3 || LAIRS.some((b) => Math.hypot(x - b.x, z - b.z) < b.arena + 14) || herds.some((h) => Math.hypot(x - h.x, z - h.z) < 26)) continue;
      const pair = ZK.pairs?.includes(kind);
      let n = pair ? Math.min(left, 4) : Math.min(left, 3 + Math.floor(rand() * 3)); // 짝으로 다니는 종류는 두 쌍씩
      if (left - n > 0 && left - n < 3) n = left <= 5 ? left : left - 3; // 한두 마리만 남지 않게
      const mobs = [], a0 = rand() * Math.PI * 2;
      for (let k = 0; k < n; k++) { // 가운데 하나와 둘레에 나머지 (셋이면 모두 둘레)
        const mid = k === 0 && n > 3, a = a0 + (k / (n > 3 ? n - 1 : n)) * Math.PI * 2, d = mid ? 0 : 4 + rand() * 0.8, r = 1.1 + rand() * 0.5;
        if (pair) { const q = a0 + (k >> 1) * Math.PI, s = k % 2 ? 1.5 : -1.5; mobs.push({ kind, lv, x: Math.round((x + Math.cos(q) * 3.2 - Math.sin(q) * s) * 10) / 10, z: Math.round((z + Math.sin(q) * 3.2 + Math.cos(q) * s) * 10) / 10, r: 1.2 }); continue; }
        mobs.push({ kind, lv: Math.max(base, lv - (rand() < 0.3 ? 1 : 0)), x: Math.round((x + Math.cos(a) * d) * 10) / 10, z: Math.round((z + Math.sin(a) * d) * 10) / 10, r: Math.round(r * 10) / 10 });
      }
      if (!mobs.every((m) => clearRing(m.x, m.z, m.r)) || (zi && mobs.some((m) => desertZone(m.x, m.z) !== zi))) continue; // 골짜기부터는 옆 구역으로 넘어가지 않게
      herds.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r: R, mobs });
      left -= n;
    }
  });
  return herds;
}
export const DESERT_MONSTERS = placeDesertMonsters();
export const DESERT_MOBS = DESERT_MONSTERS.flatMap((h) => h.mobs); // 몬스터 한 마리씩 (번호는 'e' + 이 순서)
// 이정표 기둥 · 서 있는 낙타 (지도를 다 만든 뒤에 붙인다: 다른 것들의 자리가 바뀌지 않게)
for (const s of STOPS) { if (s.sign) addDesertCollider({ x: s.x, z: s.z, r: 0.25 }); if (s.camel) for (const k of [-0.4, 0.4]) addDesertCollider({ x: stopCamel(s).x + k, z: stopCamel(s).z, r: 0.45 }); }
