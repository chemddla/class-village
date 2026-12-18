// 레이드 규칙 자가 점검: node shared/raid.check.js
import assert from 'node:assert/strict';
import { raidXp, raidRage, raidSpots, RAID, RAID_EXIT, inRaid, raidBlocked, raidWeek, raidWeekLeft, raidHits, raidClamp, raidMaxHp, RAID_PATTERNS, RAID_BOSSES, RAID_BOSS_NOW } from './raid.js';
import { isBlocked, PORTALS, portalArrive, inField } from './world.js';
import { mapKey } from './house.js';

// 주차: 한국 시각 월요일 00:00 에 바뀐다 (UTC 일요일 15:00)
assert.equal(raidWeek(Date.parse('2026-12-16T03:00:00Z')), '2026-12-14'); // 수요일
assert.equal(raidWeek(Date.parse('2026-12-20T14:59:00Z')), '2026-12-14'); // 일요일 23:59 KST
assert.equal(raidWeek(Date.parse('2026-12-20T15:00:00Z')), '2026-12-21'); // 월요일 00:00 KST
assert.equal(raidWeekLeft(Date.parse('2026-12-20T14:59:00Z')), 60e3);

// 맵: 들판 쪽이지만 따로 (보이는 친구·몬스터 맡기기가 들판과 섞이지 않게)
assert.ok(inRaid(RAID.x, RAID.z) && inField(RAID.x, RAID.z));
assert.equal(mapKey(RAID.x, RAID.z, true), 'a');
assert.ok(!isBlocked(RAID.x, RAID.z));
assert.ok(isBlocked(RAID.x + RAID.r + 1, RAID.z), '싸움터 밖은 막힘');
assert.ok(!raidBlocked(RAID.x + RAID.r - 1, RAID.z, 0.4), '가장자리 안쪽까지 걸을 수 있음');
// 포탈: 들어가는 포탈은 없다 (⚔️ 레이드 단추) · 나가는 포탈은 레이드 안에서 마을 광장으로
assert.ok(!PORTALS.some((p) => p.raid), '들판에 레이드 포탈 없음');
const exit = PORTALS.find((p) => p.raidOut);
assert.ok(inRaid(exit.x, exit.z) && exit.x === RAID_EXIT.x && exit.to === 0 && !inField(PORTALS[0].x, PORTALS[0].z));
for (const p of [exit, PORTALS[0]]) {
  assert.ok(!isBlocked(p.x, p.z), `${p.name} 포탈 가운데`);
  assert.ok(!isBlocked(portalArrive(p).x, portalArrive(p).z), `${p.name} 포탈 도착 자리`);
}

// 패턴 맞기
const { slam: PS, sweep: PW, charge: PC } = RAID_PATTERNS;
assert.ok(raidHits({ k: 'slam', x: 0, z: 0, rot: 0 }, PS.r - 0.1, 0));
assert.ok(!raidHits({ k: 'slam', x: 0, z: 0, rot: 0 }, PS.r + 1, 0));
assert.ok(raidHits({ k: 'sweep', x: 0, z: 0, rot: 0 }, 0, PW.r - 1), '부채꼴 앞');
assert.ok(!raidHits({ k: 'sweep', x: 0, z: 0, rot: 0 }, 0, -5), '부채꼴 뒤');
assert.ok(raidHits({ k: 'sweep', x: 0, z: 0, rot: Math.PI / 2 }, PW.r - 1, 0), '오른쪽을 보면 오른쪽');
assert.ok(raidHits({ k: 'charge', x: 0, z: 0, rot: 0 }, PC.half - 0.2, PC.len * 0.6), '돌진 길 위');
assert.ok(!raidHits({ k: 'charge', x: 0, z: 0, rot: 0 }, PC.half + 1, PC.len * 0.6), '돌진 길 옆');
assert.ok(!raidHits({ k: 'charge', x: 0, z: 0, rot: 0 }, 0, RAID_PATTERNS.charge.len + 2), '돌진 길 끝 너머');
const { roar: PR, rocks: PK } = RAID_PATTERNS;
assert.ok(raidHits({ k: 'tailspin', x: 0, z: 0, rot: 0 }, 0, -5), '꼬리 돌기는 뒤도');
assert.ok(!raidHits({ k: 'roar', x: 0, z: 0, rot: 0 }, PR.r0 - 1, 0), '포효 안쪽은 안전');
assert.ok(raidHits({ k: 'roar', x: 0, z: 0, rot: 0 }, 0, PR.r0 + 3), '포효 띠');
assert.ok(!raidHits({ k: 'roar', x: 0, z: 0, rot: 0 }, PR.r + 2, 0), '포효 밖');
assert.equal(raidSpots({ k: 'rocks', x: 1, z: 2, rot: 0 }).length, PK.n + 1);
for (const [x, z] of raidSpots({ k: 'rocks', x: 0, z: 0, rot: 0.3 })) assert.ok(raidHits({ k: 'rocks', x: 0, z: 0, rot: 0.3 }, x + PK.r - 0.2, z), '바위 자리');
assert.ok(!raidHits({ k: 'rocks', x: 0, z: 0, rot: 0 }, 0, PK.gap), '바위 사이 (반 칸 비킨 둘레라 바로 앞은 빈자리)');
assert.ok(!raidHits({ k: 'nope', x: 0, z: 0, rot: 0 }, 0, 0));

// 광폭화: 30% 밑에서만 · 쓰러진 뒤엔 아님
const TB = RAID_BOSSES.tyranno;
assert.equal(raidRage(TB, 50, 100), 1);
assert.equal(raidRage(TB, 29, 100), TB.rageMul);
assert.equal(raidRage(TB, 0, 100), 1);
// 경험치: 레벨이 오를수록 적게
assert.equal(raidXp(TB, 1), TB.xp);
assert.equal(raidXp(TB, 1, true), TB.xp / 5, '두 번째부터 5분의 1');
assert.ok(raidXp(TB, 5) < raidXp(TB, 1) && raidXp(TB, 20) < raidXp(TB, 5) && raidXp(TB, 40) > 0);
// 보스는 싸움터 안
const c = raidClamp(RAID.x + 100, RAID.z, 5);
assert.ok(Math.abs(c.x - (RAID.x + RAID.r - 5)) < 1e-9 && c.z === RAID.z);
// 체력: 학생 수가 적어도 RAID_MIN_STUDENTS 명 몫
assert.equal(raidMaxHp(RAID_BOSS_NOW, 2), raidMaxHp(RAID_BOSS_NOW, 5));
assert.equal(raidMaxHp(RAID_BOSS_NOW, 10, 2), RAID_BOSSES[RAID_BOSS_NOW].hp * 20);
for (const k of RAID_BOSSES[RAID_BOSS_NOW].patterns) assert.ok(RAID_PATTERNS[k], k);

console.log('raid.check ok');
