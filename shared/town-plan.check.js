// 도시 계획 점검: node shared/town-plan.check.js
// 새 길·터·광장·옮긴 건물이 지금 마을(주택 구역·길 장식·호수·강·바닷가)과, 또 서로 겹치지 않는지 · 터 문 앞에 길이 있는지 · 길이 이어지는지
// 강은 다리 자리에서만 건넌다 · 겹치는 마을 몬스터 자리는 옮길 목록으로 알려 준다 (실패 아님)
import { PLOTS, HOUSE_ZONES, lakeDist, riverCenterZ, RIVER_HALF_WIDTH, islandN, shoreN, BEACH, ROADS, VILLAGE_MONSTERS, BRIDGE, PORTALS } from './world.js';
import { PLAY_PORTAL } from './race.js';
import { RUSH_PORTAL } from './rush.js';
import { DECOR_SPOTS } from './decor.js';
import { PLAN_ROADS, PLAN_PLOTS, PLAN_SQUARES, PLAN_BRIDGES, DROP_ROADS, MOVE_DECOR, PLAZA_PLAN, roadPath, roadDist, movedPlots } from './town-plan.js';

const bad = [];
const inPlaza = (x, z, m = 0) => Math.hypot(x - PLAZA_PLAN.x, z - PLAZA_PLAN.z) < PLAZA_PLAN.r + m; // 넓힌 광장
const roads = ROADS.filter((r) => !DROP_ROADS.some((d) => d.every((v, i) => v === r[i])));
const onOld = (x, z, m = 0) => roads.some((r) => x > r[0] - m && x < r[1] + m && z > r[2] - m && z < r[3] + m);
const now = movedPlots(PLOTS).flatMap((p) => [p, ...(p.hut ? [{ ...p.hut, id: `${p.id} 관리 건물`, door: p.door }] : [])]);
const zones = HOUSE_ZONES.map((q) => ({ ...q, id: `집 구역 ${q.id}` }));
const decor = DECOR_SPOTS.filter((s) => !s.lv && !(s.area && (s.area.rects || s.area.cells)) && !MOVE_DECOR.includes(s.id) && !inPlaza(s.x, s.z, 1.5)); // 광장 안 장식은 넓힌 광장에 맞춰 다시 놓는다
const inBox = (b, x, z, m) => Math.abs(x - b.x) < b.w / 2 + m && Math.abs(z - b.z) < b.d / 2 + m;
const boxHit = (a, b, m) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;
const land = (x, z, inset) => islandN(x, z) < shoreN(x, z) - inset;
const BRIDGES = [BRIDGE.x, -49, 50, ...PLAN_BRIDGES.map((b) => b.x)];
const bridgeEnd = (x, z) => BRIDGES.some((bx) => Math.abs(x - bx) < 3 && Math.abs(z - riverCenterZ(bx)) < 7);
const paths = new Map(PLAN_ROADS.map((r) => [r.id, roadPath(r, 0.5)]));
const mobsToMove = new Set();
const all = [...now.map((b) => ({ ...b, kind: '건물' })), ...PLAN_PLOTS.filter((p) => !PLOTS.some((q) => q.planLot === p.id)).map((p) => ({ ...p, id: p.name, kind: '터' }))];

// 길: 가운데 선을 0.5m 마다 짚는다
for (const r of PLAN_ROADS) {
  const h = r.w / 2, seen = new Set();
  const say = (what) => { if (!seen.has(what)) { seen.add(what); bad.push(`길 ${r.name}: ${what}`); } };
  for (const [x, z] of paths.get(r.id)) {
    for (const b of [...all, ...zones]) if (inBox(b, x, z, h + 0.2)) say(`${b.id} 와 겹침`);
    if (lakeDist(x, z) < h + 0.8) say('호수에 빠짐');
    if (Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH + h + 0.5 && !BRIDGES.some((bx) => Math.abs(x - bx) < 3)) say(`다리 없이 강을 건넘 (x ${x.toFixed(0)})`);
    if (!land(x, z, BEACH.walk + h)) say('바다에 빠짐');
    for (const q of [PORTALS[0], PLAY_PORTAL, RUSH_PORTAL]) if (Math.hypot(x - q.x, z - q.z) < h + 1.5) say(`${q.name} 포탈과 겹침`);
    for (const s of decor) if (Math.hypot(x - s.x, z - s.z) < h + 0.6) say(`장식 자리 ${s.id} 와 겹침`);
    for (const [k, m] of VILLAGE_MONSTERS.entries()) if (Math.hypot(x - m.x, z - m.z) < m.r + h + 1) mobsToMove.add(k);
  }
}
// 터·옮긴 건물: 1m 칸으로 훑는다
for (const p of all) {
  const say = (what) => bad.push(`${p.kind} ${p.id}: ${what}`);
  const isNew = p.kind === '터', pen = !!p.gate; // 울타리 터는 문 쪽 가장자리만 길에 닿으면 된다
  for (const b of zones) if (boxHit(p, b, 0.5)) say(`${b.id} 와 겹침`);
  for (const q of all) if (q !== p && all.indexOf(q) < all.indexOf(p) && boxHit(p, q, 0.3) && !(p.id.includes(q.id) || q.id.includes(p.id))) say(`${q.id} 와 겹침`);
  let roadHit = '', water = false, sea = false;
  for (let x = p.x - p.w / 2; x <= p.x + p.w / 2 + 1e-6; x += 1) {
    for (let z = p.z - p.d / 2; z <= p.z + p.d / 2 + 1e-6; z += 1) {
      if (onOld(x, z, 0.25)) roadHit ||= '지금 길';
      for (const r of PLAN_ROADS) if (roadDist(r, x, z, paths.get(r.id)) < r.w / 2 + 0.25) roadHit ||= r.name;
      for (const s of PLAN_SQUARES) if (Math.hypot(x - s.x, z - s.z) < s.r + 0.25) roadHit ||= s.name;
      if (inPlaza(x, z, 0.3) && !p.inPlaza) roadHit ||= '광장';
      if (Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH + 1) water = true;
      if (!(p.id.startsWith('해수욕장') || p.id === '해수욕장 터') && !land(x, z, BEACH.grass)) sea = true;
      if (!land(x, z, BEACH.wet)) sea = true;
      if (lakeDist(x, z) < 1 && p.id !== '중앙 공원 터') water = true; // 공원은 연못을 품는다
      for (const [k, m] of VILLAGE_MONSTERS.entries()) if (Math.hypot(x - m.x, z - m.z) < m.r + 1) mobsToMove.add(k);
    }
  }
  const isBridge = ['bridgeW', 'bridgeE', 'dock'].includes(p.id);
  if (roadHit && !isBridge) say(`${roadHit} 위에 걸침`);
  if (water && !isBridge) say('강·호수에 걸침');
  if (sea && !isBridge && p.id !== 'lighthouse') say('바닷가(모래)에 걸침');
  for (const q of [PORTALS[0], PLAY_PORTAL, RUSH_PORTAL]) if (inBox(p, q.x, q.z, 1.5)) say(`${q.name} 포탈과 겹침`);
  for (const s of decor) if (inBox(p, s.x, s.z, 0.5)) say(`장식 자리 ${s.id} 와 겹침`);
  // 문 쪽 가장자리 가운데에서 길(그 레벨까지 난 새 길·지금 길·광장)까지 4m 안
  if (!p.door || pen) continue;
  const lv = isNew ? p.lv : 1;
  const [dx, dz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[p.door];
  const ex = p.x + (dx * p.w) / 2, ez = p.z + (dz * p.d) / 2;
  let reach = false;
  for (let k = 0; k <= 4 && !reach; k += 0.5) {
    const x = ex + dx * k, z = ez + dz * k;
    if (onOld(x, z) || inPlaza(x, z) || PLAN_ROADS.some((r) => r.lv <= lv && roadDist(r, x, z, paths.get(r.id)) < r.w / 2) || PLAN_SQUARES.some((s) => s.lv <= lv && Math.hypot(x - s.x, z - s.z) < s.r)) reach = true;
  }
  if (!reach && !['dock', 'lighthouse', 'bridgeW', 'bridgeE'].includes(p.id)) say(`문(${p.door}) 앞 4m 안에 길이 없음`);
}
// 광장
for (const s of PLAN_SQUARES) {
  for (const b of [...now, ...zones]) if (Math.abs(s.x - b.x) < b.w / 2 + s.r && Math.abs(s.z - b.z) < b.d / 2 + s.r) bad.push(`광장 ${s.name}: ${b.id} 와 겹침`);
  for (const d of decor) if (Math.hypot(d.x - s.x, d.z - s.z) < s.r + 0.6) bad.push(`광장 ${s.name}: 장식 자리 ${d.id} 와 겹침`);
}
// 길이 이어지나: 양 끝(원은 아무 점)이 지금 길·광장·다리 끝·같거나 낮은 레벨 새 길에 닿아야
for (const r of PLAN_ROADS) {
  const p = paths.get(r.id);
  const touches = ([x, z]) => onOld(x, z, 1) || inPlaza(x, z, 1) || bridgeEnd(x, z) || PLAN_SQUARES.some((s) => s.lv <= r.lv && Math.hypot(x - s.x, z - s.z) < s.r + 1)
    || PLAN_ROADS.some((o) => o !== r && o.lv <= r.lv && roadDist(o, x, z, paths.get(o.id)) < o.w / 2 + 1);
  if (r.ring && !r.ring.from ? !p.some(touches) : !(touches(p[0]) || touches(p.at(-1)))) bad.push(`길 ${r.name}: 다른 길에 닿지 않음`);
  if (!r.ring && !(touches(p[0]) && touches(p.at(-1))) && !['eastX', 'lakeIn', 'westWood', 'armNW', 'armNE'].includes(r.id)) bad.push(`길 ${r.name}: 한쪽 끝이 막다른 길`);
}

const len = (r) => { const p = paths.get(r.id); let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
for (let lv = 1; lv <= 10; lv++) {
  const rs = PLAN_ROADS.filter((r) => r.lv === lv), ps = PLAN_PLOTS.filter((p) => p.lv === lv);
  console.log(`Lv${lv}: 길 ${rs.length}개 ${Math.round(rs.reduce((s, r) => s + len(r), 0))}m · 터 ${ps.length}곳`);
}
if (mobsToMove.size) console.log(`옮길 마을 몬스터 자리 (VILLAGE_MONSTERS 번호): ${[...mobsToMove].sort((a, b) => a - b).map((k) => `${k} (${VILLAGE_MONSTERS[k].x}, ${VILLAGE_MONSTERS[k].z})`).join(' · ')}`);
if (bad.length) { console.log(`\n문제 ${bad.length}개:\n${bad.join('\n')}`); process.exitCode = 1; } else console.log('town-plan ok');
