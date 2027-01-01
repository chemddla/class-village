// 마을 꾸미기 점검: node shared/decor.check.js
// 꾸밈 자리가 나무·바위·길·건물 터·집 터·포탈·몬스터 길·강·호수와 겹치지 않는지, 규칙(만들기·빈자리·부딪힘·앉기)이 맞는지
import assert from 'node:assert/strict';
import { WORLD, PLOTS, waterAt, plotSign, inLot, PORTALS, VILLAGE_MOBS, onRoad, isBlocked, SPAWN, PLAZA, inPlaza, planRoadLv, townLotAt } from './world.js';
import { PLAY_PORTAL } from './race.js';
import { RUSH_PORTAL } from './rush.js';
import { PLAN_ROADS, roadDist, roadPath } from './town-plan.js';
import { LAMP_GAP } from './decor.js';
import { MATS } from './ages.js';
import { hallBlocked } from './house.js';
import { DECOR, DECOR_BY_ID, EMPTY_LOTS, DECOR_SPOTS, DECOR_CATS, DECOR_BENCH, cleanDecor, freeSpot, isFloor, withFill, cellKey, YARD_STEPS, yardNext, YARD_THEME, yardStepName, decorCost, yardName, PICK_CATS, paveJoin, paveCovers, paveOutline, PAVE_NB, PAVE_TIER, outranks, cannotDecor, decorSolid, decorSeats, seatNear, spotPoint, SPOT_BY_ID, seesawTilt, seesawRise, swingAngle, swingOffset } from './decor.js';

// 종류: 분류·재료 이름이 맞고, 분류마다 자리가 있다
for (const k of DECOR) {
  assert.ok(DECOR_CATS[k.cat], `${k.id} 분류`);
  for (const m of Object.keys(k.cost)) assert.ok(MATS[m] && MATS[m].age === 1, `${k.id} 재료 ${m}`);
  assert.ok(DECOR_SPOTS.some((s) => s.cat === k.cat), `${k.cat} 자리가 없음`);
  assert.ok(k.lv >= 1 && k.lv <= 5);
}
assert.equal(new Set(DECOR_SPOTS.map((s) => s.id)).size, DECOR_SPOTS.length, '자리 id 는 하나씩');

// 자리마다 차지하는 둘레: 그 분류에서 가장 큰 꾸밈
const reach = (s) => Math.max(...DECOR.filter((k) => k.cat === s.cat).map((k) => Math.max(k.r, ...(k.seats ?? []).map(([x, z]) => Math.hypot(x, z) + 0.3))));
const bad = [];
for (const s of DECOR_SPOTS) {
  if (isFloor(s.cat)) continue; // 바닥은 점이 아니라 광장·길·터 넓이 (아래에서 따로)
  const r = s.cat === 'arch' ? 0.3 : reach(s);
  const why = [];
  for (const c of WORLD.colliders) if (Math.hypot(s.x - c.x, s.z - c.z) < r + c.r + 0.3) why.push(`나무·바위 (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`);
  if (s.cat !== 'arch' && !s.round && onRoad(s.x, s.z, r - 0.3)) why.push('길 위'); // round: 둥근 광장 한가운데 (길이 둘레로 돈다)
  if (s.lv && !s.round && PLAN_ROADS.some((q) => roadDist(q, s.x, s.z) < q.w / 2 + r - 0.3)) why.push('도시계획 길 위'); // 둥근 광장 안 의자는 괜찮다
  if (townLotAt(s.x, s.z, r)) why.push('새 건물 터');
  for (const p of PLOTS) {
    if (Math.abs(s.x - p.x) < p.w / 2 + r && Math.abs(s.z - p.z) < p.d / 2 + r) why.push(`${p.name}`);
    const g = plotSign(p);
    if (Math.hypot(s.x - g.x, s.z - g.z) < r + 0.8) why.push(`${p.name} 표지판`);
  }
  if (inLot(s.x, s.z, r)) why.push('집 짓는 구역');
  for (const p of [...PORTALS, PLAY_PORTAL, RUSH_PORTAL]) if (Math.hypot(s.x - p.x, s.z - p.z) < r + 2.2) why.push(`${p.name} 포탈`);
  for (const m of VILLAGE_MOBS ?? []) if (Math.hypot(s.x - m.x, s.z - m.z) < r + (m.r ?? 2.2) + 1.5) why.push('몬스터 길');
  for (let a = 0; a < 8; a++) if (isBlocked(s.x + Math.sin(a * Math.PI / 4) * r, s.z + Math.cos(a * Math.PI / 4) * r, 0.05)) { why.push('막힌 땅(물·강·바다·지형)'); break; }
  for (const o of DECOR_SPOTS) if (o !== s && !isFloor(o.cat) && Math.hypot(s.x - o.x, s.z - o.z) < r + (o.cat === 'arch' ? 0.3 : reach(o)) + 0.3) why.push(`자리 ${o.id}`);
  if (why.length) bad.push(`${s.id} (${s.x}, ${s.z}): ${[...new Set(why)].join(' · ')}`);
}
// 바닥 자리: 광장이 먼저, 길 토막은 길 위에만 · 서로 겹치지 않음
const paves = DECOR_SPOTS.filter((s) => s.cat === 'pave');
assert.equal(paves[0].id, 'fP');
assert.equal(paves[0].area.r, PLAZA.r);
const rects = paves.flatMap((s) => s.area.rects ?? []);
for (const [x0, x1, z0, z1] of rects) {
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const px = (x0 + x1) / 2 + (x - (x0 + x1) / 2) * 0.99, pz = (z0 + z1) / 2 + (z - (z0 + z1) / 2) * 0.99; assert.ok(onRoad(px, pz) || inPlaza(px, pz), `바닥 ${x0},${z0} 는 길 위 (광장 어귀는 광장 안)`); }
  assert.ok(!inPlaza((x0 + x1) / 2, (z0 + z1) / 2), '길 토막은 광장 밖');
}
rects.forEach((a, i) => rects.forEach((b, j) => assert.ok(i >= j || a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2], `바닥 토막 겹침 ${a} ${b}`)));
assert.equal(freeSpot({}, 'pave_brick').id, 'fP', '바닥은 광장부터');
// 가로등(횃불 포함)끼리 너무 붙지 않게: 도시계획 가로등은 LAMP_GAP 넘게 (예전 광장·큰길 가로등끼리는 그대로)
{
  const lamps = DECOR_SPOTS.filter((x) => x.cat === 'lamp'), bad = [];
  for (const a of lamps) for (const b of lamps) if (a.id < b.id && (a.lv || b.lv) && Math.hypot(a.x - b.x, a.z - b.z) < LAMP_GAP) bad.push(`${a.id}-${b.id}`);
  assert.deepEqual(bad, [], '가로등이 너무 가까움');
}
// 바닥 이음새 (docs/바닥_이음새_설계.md): 깔린 이웃과 그 종류가 바뀌면 다시 빚는다
assert.equal(paveJoin('fdiag1', {}), '', '이웃이 안 깔렸으면 이음 없음');
assert.equal(paveJoin('fdiag1', { fqsq32: ['pave_pebble', ''] }), 'fqsq32:pave_pebble', '깔린 둥근 광장과 그 종류');
assert.equal(paveJoin('fqsq32', { fdiag1: ['pave_stone', ''] }), 'fdiag1:pave_stone', '둥근 광장도 깔린 길을 안다');
assert.equal(paveJoin('fN2', { fqstar: ['pave_pebble', ''] }), 'fqstar:pave_pebble', '예전 길도 깔린 둥근 광장을 안다');
{
  const nb = (a, b) => PAVE_NB[a].find((n) => n.id === b);
  assert.ok(nb('fP', 'fS1')?.overlap && nb('fS1', 'fP')?.overlap, '큰 광장과 어귀 큰길은 겹침');
  assert.ok(nb('fS1', 'fS2') && !nb('fS1', 'fS2').overlap, '큰길 토막끼리는 맞닿기만');
  assert.ok(!nb('fP', 'fS2'), '광장에 닿지 않는 길은 이웃 아님');
  assert.ok(outranks(SPOT_BY_ID.fP, SPOT_BY_ID.fS1) < 0 && outranks(SPOT_BY_ID.fqsq32, SPOT_BY_ID.fdiag1) < 0, '광장이 길보다 높음');
  // 높이 층: 겹치는 이웃은 높은 쪽이 늘 위
  for (const [id, list] of Object.entries(PAVE_NB)) for (const n of list) if (n.overlap && outranks(SPOT_BY_ID[n.id], SPOT_BY_ID[id]) < 0) assert.ok(PAVE_TIER[n.id] > PAVE_TIER[id], `높이 층 ${n.id} > ${id}`);
  const top = Math.max(...Object.values(PAVE_TIER));
  assert.ok(top <= 12, `높이 층이 너무 많음 (${top})`);
  // 가장자리 선: 바닥마다 있고, 선 위 점의 바로 안쪽은 그 바닥 · 바로 바깥은 아님
  for (const sp of DECOR_SPOTS.filter((x) => x.cat === 'pave')) {
    const runs = paveOutline(sp);
    assert.ok(runs.length, `${sp.id} 가장자리`);
    for (const run of runs) for (const p of run) assert.ok(paveCovers(sp, p.x - p.nx * 0.05, p.z - p.nz * 0.05) && !paveCovers(sp, p.x + p.nx * 0.09, p.z + p.nz * 0.09), `${sp.id} 가장자리 (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
  }
}
const gaps = [];
for (const sp of DECOR_SPOTS.filter((x) => x.area?.path)) { // 길 끝이 다른 바닥에 못 미쳐 뜨지 않게 (막다른 길 끝은 빼고)
  const P = sp.area.path;
  for (const [[ex, ez], [fx, fz], link] of [[P[0], P[1], sp.area.before], [P.at(-1), P.at(-2), sp.area.after]]) {
    if (link) continue; // 같은 길 앞뒤 토막과는 꺾인 각의 반에서 맞댄다 (client/src/decor.js)
    const L = Math.hypot(ex - fx, ez - fz), nx = -(ez - fz) / L * sp.area.w * 0.45, nz = (ex - fx) / L * sp.area.w * 0.45; // 끝 가운데와 양 모서리 (ㄱ자로 맞닿는 모서리도)
    const hit = ([x, z]) => DECOR_SPOTS.some((o) => o !== sp && o.cat === 'pave' && paveCovers(o, x, z, 0.05));
    const pts = [[ex, ez], [ex + nx, ez + nz], [ex - nx, ez - nz]];
    if (!pts.some(hit) && !DECOR_SPOTS.some((o) => o !== sp && o.cat === 'pave' && paveCovers(o, ex, ez, 2.5))) continue; // 막다른 길 끝
    const past = ([x, z]) => hit([x + (ex - fx) / L * 0.4, z + (ez - fz) / L * 0.4]);
    const road = PLAN_ROADS.find((q) => q.id === sp.road), ends = road && [roadPath(road)[0], roadPath(road).at(-1)];
    const grown = ends && !ends.some(([x, z]) => Math.hypot(x - ex, z - ez) < 0.01); // 늘인 끝 (ㄱ자·비스듬히 만나는 곳은 만난 길 건너편까지 늘였다)
    const through = grown || (hit(pts[0]) && !past(pts[0])) || (pts.some(hit) && !pts.some(past)); // ㄱ자: 만난 길 건너편 가장자리까지 간 끝 (그 너머·바깥 모서리는 원래 풀)
    gaps.push(...(pts.every(hit) || through ? [] : [`${sp.id} 끝 (${ex.toFixed(1)}, ${ez.toFixed(1)})`])); // 가운데와 양 모서리가 모두 옆 바닥 안 (둥근 광장 앞 세모난 풀 없이)
  }
}
// 도시계획 자리: 그 길·광장이 열린 마을회관 레벨부터
{
  const full = Object.fromEntries(DECOR_SPOTS.filter((x) => !x.lv && x.cat !== 'fill').map((x) => [x.id, [DECOR.find((k) => k.cat === x.cat).id, '']]));
  assert.equal(freeSpot(full, 'lamp_torch', 1)?.lv, 1, '예전 가로등 자리가 다 차면 Lv1 에 열린 새 길 가로등 자리로');
  assert.equal(freeSpot(full, 'swing', 6), null, '놀이동산 광장 놀이터 자리는 Lv7 부터');
  assert.equal(freeSpot(full, 'swing', 7)?.id, 'qsq64');
  assert.match(cannotDecor('swing', { bag: new Map(), hall: 5, decor: full }), /자리가 다 찼어요 \(마을회관 레벨이 오르면/);
}
assert.deepEqual(gaps, [], `길 끝이 옆 바닥에 못 미침:\n${gaps.join('\n')}`);
assert.equal(paveJoin('fP', { fS1: ['pave_stone', ''] }), 'fS1:pave_stone', '광장은 깔린 어귀 길과 이어짐');
assert.equal(paveJoin('fP', { fS2: ['pave_stone', ''] }), '', '광장에 닿지 않는 길과는 안 이어짐');
assert.equal(paveJoin('fP', Object.fromEntries(['fS1', 'fW1', 'fE1', 'fN1'].map((id) => [id, ['pave_stone', '']]))).split(',').length, 4, '어귀 넷');
assert.ok(!decorSolid(0, 3, { fP: ['pave_stone', ''] }), '바닥은 지나감');
assert.deepEqual(bad, [], `꾸밈 자리가 겹침:\n${bad.join('\n')}`);

// 터 바닥 자리 (docs/건물_터_바닥_설계.md 6장)
{
  const yards = DECOR_SPOTS.filter((s) => s.cat === 'yard'), probs = [];
  assert.deepEqual(PLOTS.filter((p) => !yards.some((s) => s.plot === p.id)).map((p) => p.id), ['board', 'bridgeW', 'bridgeE'], '게시판·다리 말고는 모든 건물에 터 바닥 자리');
  assert.ok(PICK_CATS.has('yard'));
  const others = (s) => [...PLOTS.filter((p) => p.id !== s.plot), ...PLOTS.filter((p) => p.id !== s.plot && p.hut).map((p) => p.hut), ...EMPTY_LOTS];
  for (const s of yards) {
    const [x0, x1, z0, z1] = s.area.rects[0], p = PLOTS.find((q) => q.id === s.plot), b = p.hut ?? p;
    assert.ok(yardName(s), `${s.id} 이름`);
    assert.ok(x0 <= b.x - b.w / 2 && x1 >= b.x + b.w / 2 && z0 <= b.z - b.d / 2 && z1 >= b.z + b.d / 2, `${s.id} 는 건물을 감싼다`);
    for (let x = x0 + 0.1; x < x1; x += 0.4) for (let z = z0 + 0.1; z < z1; z += 0.4) {
      if (waterAt(x, z)) { probs.push(`${s.id} 물 위 (${x.toFixed(1)}, ${z.toFixed(1)})`); break; }
      const o = others(s).find((q) => Math.abs(x - q.x) < q.w / 2 && Math.abs(z - q.z) < q.d / 2);
      if (o) { probs.push(`${s.id} 가 ${o.name ?? o.id ?? '관리 건물'} 안 (${x.toFixed(1)}, ${z.toFixed(1)})`); break; }
      if (inPlaza(x, z, -0.3)) { probs.push(`${s.id} 큰 광장 안`); break; }
      if (onRoad(x, z, -0.3)) { probs.push(`${s.id} 길 한가운데 (${x.toFixed(1)}, ${z.toFixed(1)})`); break; }
    }
    // 앞마당이 길·광장에 닿는다 (풀 띠가 남지 않음)
    const f = { n: [(x0 + x1) / 2, z0 - 0.05], s: [(x0 + x1) / 2, z1 + 0.05], w: [x0 - 0.05, (z0 + z1) / 2], e: [x1 + 0.05, (z0 + z1) / 2] }[p.door];
    if (!(onRoad(...f) || inPlaza(...f) || planRoadLv(...f) > 0 || onRoad(f[0], f[1], 0.2))) probs.push(`${s.id} 앞마당이 길에 못 미침 (${f.map((v) => v.toFixed(1)).join(', ')})`);
    for (const o of yards) if (o !== s) {
      const [a0, a1, c0, c1] = o.area.rects[0];
      if (x0 < a1 - 0.01 && a0 < x1 - 0.01 && z0 < c1 - 0.01 && c0 < z1 - 0.01) probs.push(`${s.id} · ${o.id} 겹침`);
    }
  }
  assert.deepEqual(probs, [], `터 바닥 자리:\n${probs.join('\n')}`);
  // 고른 자리 다시 보기 (서버가 쓴다)
  const bag = new Map(), built = (id) => (id === 'shop' ? 1 : 0), o = { bag, hall: 3, shop: 1, money: 999, decor: {}, built };
  assert.match(cannotDecor('yard_dirt', o), /어느 터에 깔지/, '터를 안 고르면 거절');
  assert.match(cannotDecor('yard_dirt', { ...o, spot: 'fP' }), /깔 수 없어요/, '남의 분류 자리');
  assert.match(cannotDecor('yard_dirt', { ...o, spot: 'ysmithy' }), /작업장이 지어지면/, '건물이 안 선 터');
  assert.match(cannotDecor('yard_dirt', { ...o, spot: 'yshop' }), /재료가 모자라요/, '고른 터 검사는 통과 (재료만 모자람)');
  assert.match(cannotDecor('yard_pebble', { ...o, spot: 'yshop' }), /흙 마당을 깔 차례/, '첫 단계를 건너뛸 수 없다');
  assert.match(cannotDecor('yard_dirt', { ...o, spot: 'yshop', decor: { yshop: ['yard_dirt', '가'] } }), /자갈 마당을 깔 차례/, '같은 단계를 또 깔 수 없다');
  assert.match(cannotDecor('yard_stone', { ...o, spot: 'yshop', decor: { yshop: ['yard_pebble', '가'] } }), /재료가 모자라요/, '다음 단계는 올릴 수 있다');
  assert.match(cannotDecor('yard_town', { ...o, hall: 9, spot: 'yshop', decor: { yshop: ['yard_town', '가'] } }), /마지막 단계/, '마지막 단계 위로는 없다');
  assert.deepEqual(YARD_STEPS.map((id) => DECOR_BY_ID[id].lv), [1, 2, 3, 4], '단계마다 마을회관 레벨 하나씩');
  assert.equal(yardNext({}, 'yshop'), 'yard_dirt');
  assert.equal(yardNext({ yshop: ['yard_town', ''] }, 'yshop'), null);
  assert.equal(freeSpot({}, 'yard_dirt', 9, () => 1)?.cat, 'yard');
  // 건물마다 고유한 마당: 모든 터에 이름·재료가 있고, 3·4단계 이름·재료가 터마다
  for (const y of DECOR_SPOTS.filter((x) => x.cat === 'yard')) {
    const t = YARD_THEME[y.plot];
    assert.ok(t && t.name && t.c3 && t.c4, `${y.plot} 마당 테마`);
    for (const m of [...Object.keys(t.c3), ...Object.keys(t.c4)]) assert.ok(MATS[m] && MATS[m].age === 1, `${y.plot} 재료 ${m} (꾸밈 재료는 1시대)`);
    assert.equal(yardStepName('yard_stone', y), t.name);
    assert.equal(yardStepName('yard_town', y), `${t.name} 완성`);
    assert.deepEqual(decorCost('yard_stone', y), t.c3);
    assert.equal(yardStepName('yard_pebble', y), '자갈 마당', '1·2단계는 모든 터가 같다');
  }
  assert.equal(new Set(Object.values(YARD_THEME).map((t) => t.name)).size, Object.keys(YARD_THEME).length, '마당 이름이 겹치지 않음');
  assert.match(cannotDecor('yard_stone', { ...o, hall: 9, spot: 'ypharmacy', built: () => 1, decor: { ypharmacy: ['yard_dirt', '가'] } }), /자갈 마당을/, '');
  assert.match(cannotDecor('yard_town', { ...o, hall: 9, spot: 'ypharmacy', built: () => 1, decor: { ypharmacy: ['yard_pebble', '가'] } }), /육각 타일 마당을 깔 차례/, '다음 단계 이름도 그 터 마당');
  assert.equal(paveJoin('yshop', { fW1: ['pave_stone', ''] }), 'fW1:pave_stone', '상점 앞마당은 서쪽 큰길 첫 토막과 이어짐');
  assert.ok(PAVE_NB.yshop.length > 0, '상점 앞마당은 큰길과 이웃');
  assert.ok(PAVE_NB.yshop.filter((n) => !['fill', 'yard'].includes(SPOT_BY_ID[n.id].cat)).every((n) => outranks(SPOT_BY_ID[n.id], SPOT_BY_ID.yshop) < 0), '터 바닥은 길·광장 밑');
}
// 동네 정비 (터 바닥이 동네에 반 넘게 깔리면 그 동네 맨땅도)
{
  const fills = DECOR_SPOTS.filter((s) => s.cat === 'fill'), probs = [];
  assert.ok(fills.length >= 6, '동네 정비 자리');
  const yardOf = new Map();
  for (const f of fills) {
    assert.ok(f.yards.length >= 1, `${f.id} 터 바닥`);
    for (const y of f.yards) { assert.ok(!yardOf.has(y), `${y} 가 두 동네에`); yardOf.set(y, f.id); }
    assert.ok(PAVE_NB[f.id].every((n) => outranks(f, SPOT_BY_ID[n.id]) > 0), `${f.id} 는 늘 맨 아래`);
    for (const c of f.area.cells) {
      const x = (Math.floor(c / 8192) - 4096 + 0.5) * 0.5, z = ((c % 8192) - 4096 + 0.5) * 0.5;
      assert.equal(cellKey(x, z), c);
      const why = waterAt(x, z) ? '물' : onRoad(x, z) && DECOR_SPOTS.some((o) => o.cat === 'pave' && paveCovers(o, x, z)) ? '길' : inPlaza(x, z) ? '광장' : EMPTY_LOTS.includes(townLotAt(x, z)) ? '새 터' : inLot(x, z) ? '집 짓는 구역'
        : PLOTS.some((p) => Math.abs(x - p.x) < p.w / 2 - 0.7 && Math.abs(z - p.z) < p.d / 2 - 0.7) ? '건물 몸통' : '';
      if (why) { probs.push(`${f.id} (${x}, ${z}) ${why}`); break; }
    }
    for (const g of fills) if (g !== f) for (const c of f.area.cells) if (g.area.cells.has(c)) { probs.push(`${f.id} · ${g.id} 겹침`); break; }
  }
  assert.deepEqual(probs, [], `동네 정비:\n${probs.join('\n')}`);
  assert.ok(fills.some((f) => paveCovers(f, -14, 11.5)), '길 바닥이 따로 없는 마을회관 앞길은 동네 정비가 덮는다');
  const z = yardOf.get('ytownhall'), F = SPOT_BY_ID[z], [a, b, c] = F.yards;
  assert.equal(withFill({})[z], undefined, '아무것도 안 깔리면 정비 없음');
  assert.equal(withFill({ [a]: ['yard_town', ''] })[z], undefined, `${F.yards.length}곳 가운데 하나만 깔리면 아직`);
  assert.deepEqual(withFill({ [a]: ['yard_town', ''], [b]: ['yard_pebble', ''], [c]: ['yard_pebble', ''] })[z], ['yard_pebble', ''], '반 넘게 오른 단계까지');
  assert.deepEqual(withFill({ [a]: ['yard_town', ''], [b]: ['yard_stone', ''], [c]: ['yard_pebble', ''] })[z], ['yard_town', ''], '3단계부터 동네는 공용 보도블록');
  assert.deepEqual(withFill(Object.fromEntries(F.yards.map((y) => [y, ['yard_town', '']])))[z], ['yard_town', ''], '다 마지막 단계면 동네도 마지막 단계');
  assert.deepEqual(withFill({ yshop: ['yard_pebble', ''] })[yardOf.get('yshop')], ['yard_pebble', ''], '터 하나뿐인 동네는 그 터 단계');
  assert.deepEqual(cleanDecor({ [z]: ['yard_stone', ''] }), {}, '정비는 저장하지 않는다');
  assert.equal(paveJoin(yardOf.get('yshop'), { yshop: ['yard_dirt', ''] }), 'yshop:yard_dirt', '정비는 깔린 터 바닥과 이어진다');
}
assert.ok(hallBlocked(DECOR_BENCH.x, DECOR_BENCH.z) && !hallBlocked(DECOR_BENCH.x, DECOR_BENCH.z + 0.9), '꾸미기 창구: 마을회관 창구 위 · 앞에 설 수 있음');

// 처음 나타나는 자리: 광장 안, 광장 가운데(꾸밈 자리)에서 조금 비켜
assert.ok(inPlaza(SPAWN.x, SPAWN.z) && Math.hypot(SPAWN.x - PLAZA.x, SPAWN.z - PLAZA.z) > 2, '처음 나타나는 자리는 광장 가운데에서 비킴');
assert.ok(!decorSolid(SPAWN.x, SPAWN.z, Object.fromEntries(DECOR_SPOTS.filter((s) => s.cat !== 'fill').map((s) => [s.id, [DECOR.find((k) => k.cat === s.cat).id, '']]))), '꾸밈이 다 차도 처음 자리는 비어 있음');

// 저장 정리
assert.deepEqual(cleanDecor({ pS1: ['bench_log', '가나'], pL1: ['bench_log', '가'], zz: ['well', ''], pC: ['nope', ''] }), { pS1: ['bench_log', '가나'] }, '분류가 안 맞거나 모르는 것은 버림');
assert.deepEqual(cleanDecor(null), {});

// 빈자리: 광장 의자 자리부터 차례로
let d = {};
assert.equal(freeSpot(d, 'bench_log').id, 'pS1');
d.pS1 = ['bench_log', '가'];
assert.equal(freeSpot(d, 'stool_stump').id, 'pS2', '같은 분류 다른 모양도 다음 빈자리로');
const seats = DECOR_SPOTS.filter((s) => s.cat === 'seat');
for (const s of seats) d[s.id] = ['bench_log', '가'];
assert.equal(freeSpot(d, 'bench_back'), null);

// 만들 수 있나
const bag = new Map([['oak', 10], ['branch', 10]]);
assert.equal(cannotDecor('bench_log', { bag, hall: 1, shop: 1, money: 20, decor: {} }), '');
assert.match(cannotDecor('bench_log', { bag, hall: 0, shop: 1, money: 20, decor: {} }), /마을회관이 Lv1이/);
assert.match(cannotDecor('bench_log', { bag, hall: 1, shop: 1, money: 19, decor: {} }), /돈이 모자라요/);
assert.equal(cannotDecor('bench_log', { bag, hall: 1, shop: 0, money: 0, decor: {} }), '', '상점이 서기 전에는 돈이 안 듦');
assert.match(cannotDecor('bench_log', { bag: new Map([['oak', 2]]), hall: 1, shop: 1, money: 99, decor: {} }), /재료가 모자라요/);
assert.match(cannotDecor('bench_log', { bag, hall: 1, shop: 1, money: 99, decor: d }), /의자 자리가 다 찼어요/);
assert.match(cannotDecor('lamp_torch', { bag, hall: 1, shop: 1, money: 99, decor: {} }), /Lv2가/);

// 부딪힘 · 앉기
const s1 = DECOR_SPOTS[0];
assert.ok(decorSolid(s1.x, s1.z, { pS1: ['bench_log', ''] }));
assert.ok(!decorSolid(s1.x, s1.z, {}));
assert.ok(!decorSolid(0, -21, { nA1: ['arch_flower', ''] }), '꽃 아치는 지나감');
const st = decorSeats({ pS1: ['bench_log', ''] });
assert.equal(st.length, 2);
for (const p of st) assert.ok(Math.hypot(p.x - s1.x, p.z - s1.z) < 0.6, '앉는 자리는 벤치 위');
const [fx, fz] = spotPoint(s1, 0, 1);
assert.ok(Math.hypot(fx - s1.x - Math.sin(s1.rot), fz - s1.z - Math.cos(s1.rot)) < 1e-9, '앞 = (sin rot, cos rot)');
assert.ok(seatNear(fx, fz, { pS1: ['bench_log', ''] }));
assert.equal(seatNear(fx, fz, { pS1: ['bench_log', ''] }, new Set(['pS1:0', 'pS1:1'])), null, '친구가 앉은 자리는 못 앉음');
assert.ok(DECOR_BY_ID.campfire.seats.length === 4);

// 그네·시소 타기
{
  const yp = SPOT_BY_ID.yP1;
  const sw = decorSeats({ yP1: ['swing', ''] });
  assert.equal(sw.length, 2, '그네 둘');
  const [fx2, fz2] = spotPoint(yp, 0.45, 1.5); // 그네 틀 앞에 서서
  assert.ok(!decorSolid(fx2, fz2, { yP1: ['swing', ''] }), '그네 앞은 서 있을 수 있는 곳');
  assert.equal(seatNear(fx2, fz2, { yP1: ['swing', ''] })?.key, 'yP1:1', '틀 앞에서 그네에 앉음');
  const ss = decorSeats({ yP1: ['seesaw', ''] });
  assert.ok(Math.abs(Math.cos(ss[0].out - Math.atan2(ss[0].x - yp.x, ss[0].z - yp.z))) > 0.99, '시소에서는 바깥으로 일어남');
  assert.ok(seesawRise(seesawTilt(0, true, false), -1) < 0 && seesawRise(seesawTilt(0, true, false), 1) > 0, '왼쪽에만 앉으면 왼쪽이 내려감');
  assert.ok(seesawRise(seesawTilt(0, false, true), 1) < 0, '오른쪽에만 앉으면 오른쪽이 내려감');
  const ups = [0.3, 1.1, 2.0].map((t) => seesawTilt(t, true, true));
  assert.ok(Math.max(...ups) > 0 && Math.min(...ups) < 0, '둘이 타면 번갈아');
  assert.equal(swingAngle(1, 0), 0, '아무도 안 타면 그네는 멈춤');
  const [up, fwd] = swingOffset(0.5);
  assert.ok(up > 0 && fwd > 0, '앞으로 흔들리면 앞·위로');
}

console.log(`decor.check: ok (꾸밈 ${DECOR.length}종 · 자리 ${DECOR_SPOTS.length}곳)`);
{ // 그릴 수 있는 꾸밈만 (decorFits): 판이 다른 서버가 보낸 것은 건너뛴다
  const { decorFits, DECOR: K, DECOR_SPOTS: SP, withFill } = await import('./decor.js');
  const pave = K.find((k) => k.cat === 'pave').id, lamp = SP.find((s) => s.cat === 'lamp').id;
  assert.equal(decorFits(lamp, pave), false, '넓이 없는 자리에는 바닥을 못 깐다');
  assert.equal(decorFits('없는자리', pave), false);
  assert.equal(decorFits(lamp, '없는종류'), false);
  for (const s of SP) for (const k of K) if (k.cat === s.cat) assert.ok(decorFits(s.id, k.id), `${s.id} ${k.id}`);
  const all = Object.fromEntries(SP.filter((s) => s.cat === 'yard').map((s) => [s.id, ['yard_town', '']]));
  for (const [id, [k]] of Object.entries(withFill(all))) assert.ok(decorFits(id, k), `동네 정비 ${id}`);
}
{ // 나눠 만들 꾸밈 (decorTodo): 처음 받은 마을은 뿅 없이 · 기다리는 사이 소식이 또 와도 그대로 · 이미 선 것은 빼고 · 종류가 바뀌면 뿅
  const { decorTodo, PAVE_NB: NB } = await import('./decor.js');
  const none = new Map(), [a, b] = DECOR_SPOTS.filter((s) => s.cat === 'lamp'), [k, k2] = DECOR.filter((d) => d.cat === 'lamp').map((d) => d.id);
  const t1 = decorTodo({ [a.id]: [k] }, none, none, true);
  assert.deepEqual([...t1], [[a.id, { kind: k, join: '', pop: false }]]);
  const t2 = decorTodo({ [a.id]: [k], [b.id]: [k] }, none, t1, false);
  assert.deepEqual([t2.get(a.id).pop, t2.get(b.id).pop], [false, true]);
  const up = new Map([[a.id, { kind: k, join: '' }]]);
  assert.equal(decorTodo({ [a.id]: [k] }, up, t2, false).size, 0, '선 것은 다시 안 만들고, 없어진 것은 기다림에서 빠진다');
  assert.equal(decorTodo({ [a.id]: [k2] }, up, none, false).get(a.id).pop, true);
  const p = DECOR_SPOTS.find((s) => s.cat === 'pave' && NB[s.id]?.some((n) => DECOR_SPOTS.find((s2) => s2.id === n.id)?.cat === 'pave')), q = NB[p.id].find((n) => DECOR_SPOTS.find((s2) => s2.id === n.id)?.cat === 'pave').id, kind = DECOR.find((d) => d.cat === 'pave').id;
  assert.equal(decorTodo({ [p.id]: [kind], [q]: [kind] }, new Map([[p.id, { kind, join: '' }]]), none, false).get(p.id).pop, false, '이음새만 바뀐 바닥은 뿅 없이');
}
