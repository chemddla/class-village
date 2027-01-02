// 몬스터 러시 (규칙 · 맵). 설계: docs/몬스터_러시_설계.md
// 지금 있는 것: 광장의 들어가는 포탈 · 러시만 쓰는 싸움터 '용병단 야영지' 여덟 자리 · 드나들기 · 라운드 표와 떼 구성 · 보스 · 30라운드 진행 (server/rush.js)
// 보상(하루 한도) · 기록 · 고양이 용병 규칙(RUSH_MERC)도 여기 있다
// 이 파일은 world.js 를 부르지 않는다 (world.js 가 막힌 곳 판정과 포탈 기둥에 이 파일을 쓴다)
// 좌표: +x 동쪽, +z 남쪽 · 방향 rot: 앞이 (sin rot, cos rot)

// 들어가는 포탈 (임시): 광장(가운데 0, 5) 동쪽 큰길 어귀의 남쪽 곁, 광장 가운데를 바라봄 (북쪽 어귀는 게시판·학급 기부함이 가까워서 피했다)
export const RUSH_PORTAL = { name: '몬스터 러시', x: 10.4, z: 7.6, rot: Math.atan2(-10.4, 5 - 7.6) };

// 규칙 (숫자는 임시값) · rounds: 모두 몇 라운드 · open: 지금 열어 둔 라운드 (여기까지 깨면 끝난다)
// skyFrom: 이 라운드부터 하늘에서도 떨어진다 (보스가 아닌 것 skyEvery 마리에 하나)
// max: 한 야영지 사람 수 (파티와 같다) · lv: 입장 레벨 · rest: 라운드 사이 쉬는 초 · limit: 한 라운드 제한 초 · heal: 라운드를 깨면 차는 체력 비율
// longRest: 대보스를 깬 뒤(새 굴·하늘이 열리기 전) 쉬는 초 · back: 쓰러졌던 학생이 보스 라운드를 깨고 돌아올 때 체력 비율
export const RUSH = { rounds: 30, open: 30, bossEvery: 5, max: 4, lv: 10, rest: 5, longRest: 10, limit: 180, heal: 0.3, back: 0.3, skyFrom: 21, skyEvery: 4 };
// 판의 단계 (서버 'rush' 소식의 둘째 값)
// 입장 묻기: 파티장이 야영지로 가면, 포탈에서 askNear m 안에 있는 파티원에게 함께 갈지 묻는다 (askTime 초 동안)
export const RUSH_ASK = { near: 15, time: 30 };
export const RUSH_PHASE = { wait: 0, fight: 1, rest: 2 };

// ── 라운드 표 ──
// 체력 배수는 '몬스터 체력 합'으로 맞췄다 (2027-01-02): 혼자 30라운드의 체력 합이 그 레벨 던전 '매우 어려움' 두세 판쯤 (한 판 10분 → 완주 20분 남짓).
// 처음 값(0.6 · 0.8 · 1.0, 보스 0.5 · 0.8 · 1.2)은 던전 7~12판 몫이라 너무 길었다. 한 마리는 약하고 수가 많은 떼 싸움이 된다. rush.check 가 이 범위를 지킨다
// 구간: to 라운드까지 · lv: 기준 레벨에 더하는 값 (구간 처음 → 끝) · count: 한 라운드 마릿수 (처음 → 끝) · live: 한 번에 나와 있는 수 (혼자일 때) · hp: 체력 배수
export const RUSH_TIERS = [
  { name: '풋내기', to: 10, lv: [-3, 0], count: [6, 10], live: 5, hp: 0.2 },
  { name: '싸움꾼', to: 20, lv: [0, 2], count: [10, 14], live: 6, hp: 0.22 },
  { name: '지킴이', to: 30, lv: [2, 5], count: [14, 18], live: 7, hp: 0.26 },
];
// 기준 레벨마다 나오는 종류 (to 레벨까지): 그 레벨대 사냥터 몬스터 가운데 던전에서 이미 쓰는 것 (평평한 싸움터에서 잘 움직이는 것이 확인된 종류)
// 나는 종류: 구구 · 깍깍이 · 반딧불이 · 왜가리는 야영지에서 학생에게 다가와 때리는 것을 화면에서 봤다 (2027-01-02). 떼(horde)여도 안 덤비던 구구는 plaza-monsters.js 에서 고쳤다
// 부엉이만 아직 못 봐서 뺐다. xp: 경험치 셈(rushXpKind)에 쓰는 종류 (보상이 달라지니 바꾸지 않는다)
// 2027-01-02: 깊은 숲(Lv20~30)과 안개 늪(Lv30~40)의 레벨대를 나누며 구간도 둘로 나눴다. 숲 어귀·골짜기 종류(다람쥐~개굴이)는 평평한 지하 던전 방에서 쓰던 것이다
export const RUSH_POOLS = [
  { to: 19, xp: 'nalgae', kinds: ['nalgae', 'mongdang', 'ttok', 'kkreyong', 'banjjok', 'haak', 'gugu', 'kkakkak'] }, // 들판
  { to: 29, xp: 'saseum', kinds: ['dotori', 'gosum', 'beoseot', 'ikki', 'gaeguri', 'bandi', 'saseum', 'neukdae'] }, // 깊은 숲
  { to: 39, xp: 'saseum', kinds: ['somgeum', 'ureong', 'mulpul', 'gamul', 'waegari', 'meok'] }, // 안개 늪
  { to: 999, xp: 'jeongal', kinds: ['jeongal', 'ttat', 'sapo', 'sanyang', 'domabaem', 'kobeura', 'soettong', 'jakal', 'mira'] }, // 사막
];
// 보스: 5라운드마다. 10·20은 대보스, 마지막 라운드는 최종 보스. hp: 사냥터 보스 체력에 곱하는 값 · 보스 라운드의 졸개는 평소의 minions 배
export const RUSH_BOSS = { boss: { name: '보스', hp: 0.3 }, big: { name: '대보스', hp: 0.45 }, final: { name: '최종 보스', hp: 0.7 }, lv: 2, minions: 0.6 };
// 기준 레벨마다 나오는 보스 (to 레벨까지): 그 레벨대 필드보스 가운데 싸움터 장치(굴·꿀단지·물·모래) 없이 싸울 수 있는 것
export const RUSH_BOSSES = [
  { to: 19, kinds: ['chul'] }, // 철필통대장
  { to: 29, kinds: ['daram', 'mulgam', 'udu'] }, // 대왕 다람쥐 · 물감통 대장 · 늑대 우두머리
  { to: 39, kinds: ['udu', 'dukkeobi', 'manyeon', 'mulgam'] }, // 늑대 우두머리 · 왕두꺼비 · 늪지기 만년필 · 물감통 대장
  { to: 999, kinds: ['udu', 'manyeon', 'dukkeobi', 'mulgam'] }, // 늑대 우두머리 · 늪지기 만년필 …
];
// 라운드 → 보스 등급 ('boss' · 'big' · 'final'), 보스 라운드가 아니면 null
export const rushBossOf = (r) => (r % RUSH.bossEvery ? null : r >= RUSH.rounds ? 'final' : r % (RUSH.bossEvery * 2) ? 'boss' : 'big');
// 그 라운드를 깬 뒤 쉬는 초
export const rushRest = (r) => (rushBossOf(r) === 'big' ? RUSH.longRest : RUSH.rest);
// 고양이 용병 (고를 수 있음 · 출발 전에 야영지에서 켜고 끈다): max 명 이하일 때만 · dmg: 한 대가 기준 레벨 동료 용병(mercs.js teamDmg)의 몇 배 · gap: 치는 사이 (ms)
// hp: 용병이 오면 몬스터 체력 배수에 더하는 값 (사람 반 명 몫: 용병이 제 몫만 하게) · tools: 올 수 있는 용병의 무기 (화면 client/src/rush-merc.js 가 다룰 줄 아는 것)
export const RUSH_MERC = { max: 3, dmg: 0.5, gap: 1500, hp: 0.25, tools: ['greatSword', 'knightSword', 'twinSword', 'crossStaff', 'shuriken', 'huntBow', 'stormBand', 'frostBook', 'flameStaff', 'woodHarp'] };
const TOP_LV = 65; // world.js MON_TOP_LV 와 같은 값 (이 파일은 world.js 를 못 부른다 · rush.check 가 견줌)
const crowd = (n) => 1 + 0.5 * (Math.max(1, Math.min(RUSH.max, n)) - 1); // dungeon.js dgCrowd 와 같은 셈 (rush.check 가 견줌)
const lerp = (a, b, t) => a + (b - a) * t;
// 라운드 r (1~) · 기준 레벨 base (출발할 때 파티 평균) · 사람 수 n → 그 라운드의 구간 · 몬스터 레벨 · 마릿수(보스 포함) · 한 번에 나와 있는 수 · 체력 배수 · 보스 등급과 보스 레벨·체력 배수 · 열린 굴 수
export function rushRound(r, base, n = 1, merc = false) {
  const ti = Math.max(0, RUSH_TIERS.findIndex((t) => r <= t.to));
  const T = RUSH_TIERS[ti], from = ti ? RUSH_TIERS[ti - 1].to + 1 : 1;
  const k = T.to > from ? Math.min(1, Math.max(0, (r - from) / (T.to - from))) : 1;
  const boss = rushBossOf(r), lv = Math.max(1, Math.min(TOP_LV, Math.round(base + lerp(T.lv[0], T.lv[1], k)))), mobs = Math.round(lerp(T.count[0], T.count[1], k));
  return {
    tier: ti, name: T.name,
    lv,
    count: boss ? Math.round(mobs * RUSH_BOSS.minions) + 1 : mobs, // 보스 라운드: 보스 하나 + 졸개는 평소의 60%
    boss, bossLv: Math.min(TOP_LV, lv + RUSH_BOSS.lv), bossHp: boss ? RUSH_BOSS[boss].hp * (crowd(n) + (merc ? RUSH_MERC.hp : 0)) : 0,
    live: T.live + Math.max(1, Math.min(RUSH.max, n)) - 1,
    hpMul: T.hp * (crowd(n) + (merc ? RUSH_MERC.hp : 0)),
    caves: RUSH_CAVES.filter((c) => r >= c.from).length,
  };
}
// ── 보상 ── (러시 몬스터는 잡아도 경험치·부산물이 없다. 라운드를 깬 것으로만 준다)
// coin: 라운드마다 돈 × 구간 번호(1~) · bossCoin: 보스 라운드에 더 · mobs / bossMobs: 경험치를 그 라운드 레벨 몬스터 몇 마리 몫으로
// chests: 그 라운드를 오늘 처음 깨면 받는 상자의 등급 (world.js GIFT_REWARDS 차례: 1 파랑 · 2 보라 · 3 황금) · full: 가방이 꽉 차 상자 물건을 못 받을 때 대신 받는 돈 × 등급
export const RUSH_PAY = { coin: 30, bossCoin: 150, mobs: 3, bossMobs: 10, chests: { 10: 1, 20: 2, 30: 3 }, full: 200 };
// 오늘 from 라운드까지 보상받았고 이번에 to 라운드까지 깸 → 새로 받을 것 (넘어선 라운드 몫만): { coin, kills: [[몬스터 레벨, 마릿수]…], chests: [등급…] }
export function rushPay(from, to, base, n = 1) {
  const g = { coin: 0, kills: [], chests: [] };
  for (let r = Math.max(0, from) + 1; r <= Math.min(to, RUSH.rounds); r++) {
    const R = rushRound(r, base, n);
    g.coin += (RUSH_PAY.coin + (R.boss ? RUSH_PAY.bossCoin : 0)) * (R.tier + 1);
    g.kills.push([R.lv, RUSH_PAY.mobs + (R.boss ? RUSH_PAY.bossMobs : 0)]);
    if (RUSH_PAY.chests[r]) g.chests.push(RUSH_PAY.chests[r]);
  }
  return g;
}
// 경험치 셈에 쓰는 몬스터 종류 (그 레벨대 떼의 xp)
export const rushXpKind = (base) => RUSH_POOLS.find((p) => base <= p.to).xp;
// 오늘 보상받은 최고 라운드 (계정 저장 ru: { d 날짜, r 라운드 }). 날이 바뀌었으면 0부터
export function rushDay(ru, day) {
  const r = Math.floor(Number(ru?.r));
  return ru?.d === day && r >= 1 && r <= RUSH.rounds ? { d: day, r } : { d: day, r: 0 };
}
// 반 순위표: [{ name, best, at 세운 때 }…] → 높은 라운드부터, 같으면 먼저 세운 학생부터 top 명
export const rushRank = (rows, top = 10) => rows.filter((a) => a.best > 0).sort((a, b) => b.best - a.best || (a.at || Infinity) - (b.at || Infinity)).slice(0, top);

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
// 떼 구성: 판의 씨앗 · 라운드 · 기준 레벨 → 차례마다 { kind 종류, cave 나오는 굴 번호, boss 보스 등급, sky 하늘에서 떨어짐 } (서버와 모든 화면이 같은 떼를 본다)
// 한 라운드에 두 종류 (4라운드부터 세 종류)를 번갈아, 굴이 둘 열렸으면 굴도 번갈아. 보스 라운드는 맨 처음(차례 0)이 보스 (판마다 다른 보스부터 차례로)
export function rushWave(seed, r, base) {
  const R = rushRound(r, base);
  const pool = [...RUSH_POOLS.find((p) => base <= p.to).kinds];
  const rand = seeded(seed * 131 + r * 7919);
  const kinds = [];
  for (let i = 0; i < (r < 4 ? 2 : 3); i++) kinds.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  const wave = Array.from({ length: R.count }, (_, i) => ({ kind: kinds[i % kinds.length], cave: i % R.caves, boss: null, sky: r >= RUSH.skyFrom && i % RUSH.skyEvery === RUSH.skyEvery - 1 }));
  if (R.boss) {
    const B = RUSH_BOSSES.find((p) => base <= p.to).kinds;
    wave[0] = { kind: B[(Math.floor(seeded(seed)() * B.length) + r / RUSH.bossEvery) % B.length], cave: 0, boss: R.boss, sky: false };
  }
  return wave;
}
// 몬스터 id: u + 자리×100 + 차례. 차례는 (라운드 % 3) × 30 + 떼 안 차례 (앞 라운드의 늦은 소식이 다음 라운드 몬스터에 잘못 들어가지 않게 · 한 라운드 30마리까지)
export const rushMobId = (k, r, i) => `u${k * 100 + (r % 3) * 30 + i}`;
// id → { k 자리, r3 라운드 % 3, i 떼 안 차례 } (러시 몬스터가 아니면 null)
export function rushMobOf(id) {
  if (typeof id !== 'string' || !/^u[0-9]{1,3}$/.test(id)) return null;
  const v = Number(id.slice(1)), k = Math.floor(v / 100), o = v % 100;
  return k < RUSH_SLOTS.length && o < 90 ? { k, r3: Math.floor(o / 30), i: o % 30 } : null;
}

// ── 싸움터: 용병단 야영지 ──
// 던전 칸·레이드 싸움터의 남쪽 빈 땅에 같은 모양을 x 만 옮겨 여덟 자리 (4명씩 32명: 반 전체가 한꺼번에 한다). 던전과 자리를 나눠 쓰지 않는다
// 들판과 z 가 같은 쪽이라 inField 도 참 → 들판 쪽 맵으로 친다 (던전·레이드처럼 inRush 로 따로 본다)
// 자리마다: 가운데 둥근 빈터(싸우는 곳) + 서쪽에 붙은 작은 쉼터(천막 · 들어오면 서는 곳 · 나가는 포탈). 아래 dx, dz 는 자리 가운데에서 잰 값
export const RUSH_CAMP = { z: 420, r: 18, half: 33 }; // 자리 가운데 z · 빈터 반지름 · 자리 반폭 (x, z: 이 안이면 그 자리)
export const RUSH_SLOTS = [20, 90, 160, 230, 300, 370, 440, 510]; // 자리마다 가운데 x (m)
export const RUSH_REST = { dx: -22, dz: 0, r: 5.5 }; // 쉼터: 빈터와 겹쳐 이어진다 (목 너비 약 6.7m)
// 몬스터가 나오는 굴 (학생은 못 들어간다: 빈터 둘레 밖). from: 이 라운드부터 열린다
export const RUSH_CAVES = [
  { name: '동쪽 굴', dx: 24, dz: 0, from: 1 },
  { name: '북쪽 굴', dx: 0, dz: -24, from: 11 },
];
// 바리케이드 (부딪힌다): 몬스터를 끌고 돌 수 있는 엄폐물. rot: 울타리가 뻗은 쪽
export const RUSH_FENCES = [
  { dx: 6, dz: -6, rot: 0.5 }, { dx: 6, dz: 6, rot: -0.5 }, { dx: -5, dz: -9, rot: 1.2 }, { dx: -5, dz: 9, rot: -1.2 },
].map((f) => ({ ...f, r: 0.9 }));
// 나가는 포탈: 쉼터 서쪽 끝, 빈터 쪽(동쪽)을 바라봄
export const RUSH_EXIT = { name: '마을', dx: -25.5, dz: 0, rot: Math.PI / 2 };
const EXIT_GATE = { reach: 0.7, arrive: 2.0, half: 0.85, pillar: 0.22 }; // world.js PORTAL 과 같은 값
const EXIT_PILLARS = [-1, 1].map((k) => ({ dx: RUSH_EXIT.dx + Math.cos(RUSH_EXIT.rot) * EXIT_GATE.half * k, dz: RUSH_EXIT.dz - Math.sin(RUSH_EXIT.rot) * EXIT_GATE.half * k, r: EXIT_GATE.pillar }));

// 자리 번호 (없으면 -1) · 야영지 안인지 · 자리 가운데에서 잰 값 → 월드 자리
export const rushSlot = (x, z) => (Math.abs(z - RUSH_CAMP.z) < RUSH_CAMP.half ? RUSH_SLOTS.findIndex((sx) => Math.abs(x - sx) < RUSH_CAMP.half) : -1);
export const inRush = (x, z) => rushSlot(x, z) >= 0;
export const rushWorld = (k, dx, dz) => ({ x: RUSH_SLOTS[k] + dx, z: RUSH_CAMP.z + dz });
// 들어오면 서는 자리: 나가는 포탈 앞 (포탈을 등지고 빈터를 바라봄)
export const rushArrive = (k) => ({ ...rushWorld(k, RUSH_EXIT.dx + Math.sin(RUSH_EXIT.rot) * EXIT_GATE.arrive, RUSH_EXIT.dz + Math.cos(RUSH_EXIT.rot) * EXIT_GATE.arrive), rot: RUSH_EXIT.rot });
export const rushExitPortal = (k) => ({ name: RUSH_EXIT.name, ...rushWorld(k, RUSH_EXIT.dx, RUSH_EXIT.dz), rot: RUSH_EXIT.rot });
// 나가는 포탈에 들어섰는지
export const atRushExit = (x, z) => { const k = rushSlot(x, z); return k >= 0 && Math.hypot(x - RUSH_SLOTS[k] - RUSH_EXIT.dx, z - RUSH_CAMP.z - RUSH_EXIT.dz) < EXIT_GATE.reach; };

// 몬스터가 나타나는 자리 (월드): 굴 앞 빈터 안쪽에 세 줄로 (차례마다 다른 자리)
export function rushSpawn(k, cave, i) {
  const c = RUSH_CAVES[cave], d = Math.hypot(c.dx, c.dz), ux = c.dx / d, uz = c.dz / d;
  const along = RUSH_CAMP.r - 3.2 - (Math.floor(i / 3) % 2) * 1.5, side = ((i % 3) - 1) * 1.8;
  return rushWorld(k, ux * along - uz * side, uz * along + ux * side);
}

// 보스가 나타나는 자리: 동쪽 굴 앞, 빈터 안쪽 (몸이 커서 떼보다 안쪽) · 빈터 가운데(서쪽)를 바라본다
export const rushBossSpawn = (k) => ({ ...rushWorld(k, RUSH_CAVES[0].dx * 0.4, RUSH_CAVES[0].dz * 0.4), rot: Math.atan2(-RUSH_CAVES[0].dx, -RUSH_CAVES[0].dz) });
// 하늘에서 떨어지는 자리 (월드): 굴(동쪽·북쪽) 반대쪽인 남서쪽 빈터 안. 씨앗·라운드·차례로 정해 모든 화면에서 같다 (바리케이드 위는 피한다)
export function rushDropAt(k, seed, r, i) {
  const rand = seeded(seed * 977 + r * 131 + i * 17);
  for (let n = 0; n < 20; n++) {
    const a = rand() * Math.PI * 0.5, d = 4 + rand() * 8;
    const p = rushWorld(k, -Math.cos(a) * d, Math.sin(a) * d); // 서쪽(-x) ~ 남쪽(+z) 사이
    if (!rushBlocked(p.x, p.z, 1.2)) return p;
  }
  return rushWorld(k, -6, 3);
}
// 쉼터에 붙들기 (쓰러졌던 학생은 보스 라운드를 깰 때까지 쉼터에서 구경한다): 쉼터 안이면 null, 밖이면 쉼터 가장자리 안쪽으로 당긴 자리
export function rushRestClamp(x, z, margin = 0.6) {
  const k = rushSlot(x, z);
  if (k < 0) return null;
  const cx = RUSH_SLOTS[k] + RUSH_REST.dx, cz = RUSH_CAMP.z + RUSH_REST.dz, d = Math.hypot(x - cx, z - cz), max = RUSH_REST.r - margin;
  return d <= max ? null : { x: cx + ((x - cx) / d) * max, z: cz + ((z - cz) / d) * max };
}

// 막힌 곳: 빈터와 쉼터 밖 · 바리케이드 · 나가는 포탈 기둥
export function rushBlocked(x, z, radius) {
  const k = rushSlot(x, z);
  if (k < 0) return true;
  const lx = x - RUSH_SLOTS[k], lz = z - RUSH_CAMP.z;
  if (Math.hypot(lx, lz) > RUSH_CAMP.r - radius && Math.hypot(lx - RUSH_REST.dx, lz - RUSH_REST.dz) > RUSH_REST.r - radius) return true;
  for (const c of RUSH_FENCES) if (Math.hypot(lx - c.dx, lz - c.dz) < c.r + radius) return true;
  for (const c of EXIT_PILLARS) if (Math.hypot(lx - c.dx, lz - c.dz) < c.r + radius) return true;
  return false;
}
