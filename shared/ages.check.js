// 마을 시대 규칙 자가 점검: node shared/ages.check.js
import assert from 'node:assert/strict';
import { PLOTS, STORE } from './world.js';
import { AGES, MATS, BUILDINGS, WOOD_LEVELS, MAX_LEVEL, matOf, canBuild, buildLevel, standing, inBuilt, siteStep, BUILD_COIN, newVillage, cleanVillage, MAT_FROM, FOREST_FROM, BRIDGE_PLOTS, opensOf, stepNames, RANCH, ranchSpot, inRanch, takeMats } from './ages.js';
import { RECIPE_BY_ID, cannotMake } from './shop.js';

// 건물 터마다 공사가 있고, 나무 시대 Lv1~5 · 돌 시대 Lv6~10 (레벨마다 열리는 것 하나씩, 다리는 Lv5 까지).
// 나무 시대는 마을·들판 재료만, 돌 시대는 깊은 숲 재료만 쓴다
for (const p of PLOTS) assert.ok(BUILDINGS[p.id], `${p.name} 공사 없음`);
for (const [id, b] of Object.entries(BUILDINGS)) {
  assert.ok(PLOTS.some((p) => p.id === id), `${id} 터 없음`);
  b.ages.forEach((a, i) => {
    assert.equal(a.steps.length, WOOD_LEVELS, `${b.name} ${i + 1}시대 단계 수`);
    assert.equal(a.opens?.length, WOOD_LEVELS, `${b.name}: 레벨마다 열리는 것`);
    for (const s of a.steps) for (const [m, n] of Object.entries(s)) {
      assert.ok(MATS[m], `${b.name}: 모르는 재료 ${m}`);
      assert.equal(MATS[m].age, i + 1, `${b.name} ${i + 1}시대에 ${MATS[m].name}`);
      assert.ok(n > 0);
    }
  });
  assert.equal(b.ages.length, BRIDGE_PLOTS.includes(id) ? 1 : 2, `${b.name}: 시대 수`);
  assert.equal(opensOf(id).length, b.ages.length * WOOD_LEVELS);
}
assert.deepEqual(stepNames(2, 'shop'), ['Lv6', 'Lv7', 'Lv8', 'Lv9', 'Lv10']);
// 돌 시대: 깊은 구역 재료는 그 레벨부터 · 묶음과 낱개를 함께 넣지 않는다 (숲 목재 ⊃ 숲 참나무·전나무, 숲 돌 ⊃ 이끼 돌·푸른 빛돌)
for (const [id, b] of Object.entries(BUILDINGS)) b.ages[1]?.steps.forEach((st, s) => {
  for (const m of Object.keys(st)) assert.ok(s >= (FOREST_FROM[m] ?? 0), `${b.name} Lv${s + 6}: ${MATS[m].name} 은 아직 못 구함`);
  if (st.fwood) assert.ok(!('foak' in st) && !('fir' in st));
  if (st.fstone) assert.ok(!('mossstone' in st) && !('glowstone' in st));
});
for (const m of Object.keys(FOREST_FROM)) assert.equal(MATS[m]?.age, 2, m);
// 숲 재료 묶음
assert.equal(matOf('foak'), 'foak');
assert.ok(MATS.fwood.has('fir') && MATS.fwood.has('foak') && !MATS.fwood.has('oak') && !MATS.wood.has('foak'));
assert.ok(MATS.fstone.has('glowstone') && !MATS.fstone.has('stone') && !MATS.stone.has('mossstone'));
assert.ok(MATS.mush.has('mush_oyster') && !MATS.mush.has('mush_glow') && MATS.glowmush.has('mush_glow'));
assert.ok(MATS.fbug.has('goldstag') && !MATS.bug.has('goldstag'));
assert.ok(MATS.cfish.has('masu') && !MATS.fish.has('masu'));
assert.ok(MATS.acorn.has('acorn') && MATS.squirrel.age === 2 && MATS.fluff.age === 1);
assert.deepEqual(MATS.plank.from, { fwood: 3 });
assert.deepEqual(MATS.stoneblock.from, { fstone: 3 });
// 나무 시대 레벨 공사: 도구·몬스터가 열리기 전 단계에는 그 재료를 안 쓴다 (다리는 아무것도 안 기다리니 MAT_FROM 재료를 안 씀)
// 묶음(목재·돌멩이)과 그 안의 낱개 종류를 한 단계에 함께 넣지 않는다
for (const [id, b] of Object.entries(BUILDINGS)) b.ages[0].steps.forEach((st, s) => {
  for (const m of Object.keys(st)) {
    const from = BRIDGE_PLOTS.includes(id) ? (m in MAT_FROM ? 99 : 0) : (MAT_FROM[m] ?? 0);
    assert.ok(s >= from, `${b.name} Lv${s + 1}: ${MATS[m].name} 은 아직 못 구함`);
  }
  if (st.wood) assert.ok(!['branch', 'oak', 'pine', 'birch', 'peachwood'].some((m) => m in st && m !== 'branch'), `${b.name} Lv${s + 1}: 목재와 나무 종류 함께`);
  if (st.stone) assert.ok(!['graystone', 'redstone', 'darkstone'].some((m) => m in st), `${b.name} Lv${s + 1}: 돌멩이와 돌 종류 함께`);
});
assert.ok(AGES[0].lv[1] === 20 && AGES[0].field === 'field');

// 물건 → 묶음
assert.equal(matOf('oak'), 'wood');
assert.equal(matOf('branch'), 'branch');
assert.equal(matOf('hardwood'), 'hardwood');
assert.equal(matOf('oldwood'), 'oldwood');
assert.equal(matOf('stone'), 'stone');

// 건물 레벨: 빈 터 0 → 짓는 중에는 다 채운 레벨 수 → 나무 시대 다 지으면 5 → 돌 시대에서 6~ → 다 지으면 10. Lv1 부터 서 있다
assert.equal(buildLevel({ built: {}, work: {} }, 'shop'), 0);
assert.equal(buildLevel({ built: {}, work: { shop: { s: 3, got: {} } } }, 'shop'), 3);
assert.equal(buildLevel({ built: { shop: 1 }, work: {} }, 'shop'), 5);
assert.equal(buildLevel({ built: { shop: 1 }, work: { shop: { s: 2, got: {} } } }, 'shop'), 7);
assert.equal(buildLevel({ built: { shop: 2 }, work: { shop: { s: 1, got: {} } } }, 'shop'), MAX_LEVEL);
assert.equal(buildLevel({ built: { bridgeW: 1 }, work: {} }, 'bridgeW'), 5, '다리는 Lv5 가 끝');
assert.deepEqual(standing({ built: { townhall: 1 }, work: { shop: { s: 1, got: {} }, smithy: { s: 0, got: { wood: 3 } } } }), { townhall: 5, shop: 1 }, '서 있는 건물의 레벨');
{ // 저장 되살리기: 다 지은 시대 뒤 공사 단계는 그 시대 레벨 수 안으로, 다리의 예전 돌 시대는 버린다
  const w = cleanVillage({ built: { shop: 1, bridgeW: 2 }, work: { shop: { s: 9, got: { plank: 5 } }, bridgeW: { s: 1, got: {} } }, ranch: [['dotori', 25, '가'], ['chul', 20, '나']] });
  assert.equal(buildLevel(w, 'shop'), 9);
  assert.equal(buildLevel(w, 'bridgeW'), 5);
  assert.equal(w.work.bridgeW, undefined);
  assert.deepEqual(w.ranch, [['dotori', 25, '가']], '숲 몬스터는 기르고 보스는 못 기름');
}
{ // Lv1 집은 작아서 터 가장자리는 지나갈 수 있고, 다 지으면 막힌다
  const t = PLOTS.find((q) => q.id === 'townhall');
  const edge = t.x + t.w / 2 - 1.2;
  assert.ok(!inBuilt(edge, t.z, { townhall: 1 }, 0.3));
  assert.ok(inBuilt(edge, t.z, { townhall: 5 }, 0.3));
  assert.ok(inBuilt(t.x, t.z, { townhall: 1 }, 0.3));
}

// 열림 규칙
const v = { built: {}, work: {} };
assert.ok(canBuild(v, 'townhall') && canBuild(v, 'bridgeW'));
assert.ok(!canBuild(v, 'shop'), '마을회관 Lv1 전에는 다른 건물을 못 지음');
assert.ok(canBuild(v, 'smithy'), '작업장 Lv1 은 마을회관보다 먼저 (목재로 지어 도끼·곡괭이를 만든다)');
assert.deepEqual(BUILDINGS.smithy.ages[0].steps[0], { wood: 30 });
v.work = { townhall: { s: 1, got: {} } };
assert.ok(canBuild(v, 'shop'), '마을회관 Lv1 이면 지을 수 있음');
{
  const w = newVillage();
  w.work.townhall = { s: 2, got: {} }; // 마을회관 Lv2
  w.work.shop = { s: 1, got: {} }; // 상점 Lv1 → Lv2 는 됨
  assert.ok(canBuild(w, 'shop'));
  w.work.shop = { s: 2, got: {} }; // 상점 Lv2 → Lv3 은 마을회관 Lv3 부터
  assert.ok(!canBuild(w, 'shop'), '마을회관 레벨을 넘지 못함');
  w.work.bridgeW = { s: 3, got: {} };
  assert.ok(canBuild(w, 'bridgeW'), '다리는 마을회관 레벨과 상관없음');
  assert.ok(!canBuild(w, 'townhall'), '작업장이 Lv2 가 아니면 마을회관 Lv3 못 올림');
  w.work.smithy = { s: 2, got: {} };
  assert.ok(canBuild(w, 'townhall'), '상점·작업장이 Lv2 면 마을회관 Lv3');
}
{ // 시대 문 없음: Lv5 다음은 바로 Lv6. 같은 순서 (마을회관이 먼저, 상점·작업장이 마을회관을 따라와야 마을회관이 오름)
  const w = newVillage();
  w.built = { townhall: 1, shop: 1, smithy: 1 };
  assert.ok(canBuild(w, 'townhall'), '마을회관 Lv5 → Lv6 바로');
  assert.ok(!canBuild(w, 'shop'), '상점 Lv6 은 마을회관 Lv6 부터');
  assert.equal(siteStep(w, 'townhall').age, 2);
  assert.ok(siteStep(w, 'townhall').need.plank > 0, 'Lv6 재료는 숲 재료');
  w.work.townhall = { s: 1, got: {} }; // 마을회관 Lv6
  assert.ok(canBuild(w, 'shop') && !canBuild(w, 'townhall'), '상점·작업장이 Lv6 이 돼야 마을회관 Lv7');
  w.work.shop = { s: 1, got: {} };
  w.work.smithy = { s: 1, got: {} };
  assert.ok(canBuild(w, 'townhall'));
  assert.ok(!canBuild(w, 'bridgeW') || buildLevel(w, 'bridgeW') < 5);
  w.built.bridgeW = 1;
  assert.ok(!canBuild(w, 'bridgeW'), '다리는 Lv5 끝');
  assert.equal(siteStep(w, 'bridgeW'), null);
  w.built.townhall = 2;
  assert.equal(buildLevel(w, 'townhall'), 10);
  assert.ok(!canBuild(w, 'townhall'), 'Lv10 끝');
}
// 사육장: 레벨마다 기를 수 있는 수 · 자리는 모두 울타리 안이고 서로 떨어져 있다
assert.equal(RANCH.length, MAX_LEVEL);
{
  const n = RANCH.at(-1).max;
  const at = Array.from({ length: n }, (_, i) => ranchSpot(i));
  for (const [i, a] of at.entries()) {
    assert.ok(inRanch(a.x, a.z, 0.4), `사육장 자리 ${i}`);
    for (const b of at.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 1.1, `사육장 자리 ${i} 겹침`);
  }
}
// 상점이 Lv1 로 서기 전에는 돈이 안 들고, 선 뒤로는 공사·제작에 돈이 든다
{
  const w = newVillage();
  assert.equal(siteStep(w, 'townhall').need.coin, undefined);
  w.work.shop = { s: 1, got: {} }; // 상점 Lv1
  assert.equal(siteStep(w, 'townhall').need.coin, undefined, '상점보다 먼저 여는 건물의 Lv1 은 공짜');
  assert.equal(siteStep(w, 'bridgeW').need.coin, undefined);
  assert.equal(siteStep(w, 'board').need.coin, BUILD_COIN * 10, '나중에 여는 건물은 Lv1 도 돈');
  w.work.townhall = { s: 1, got: {} }; // 마을회관 Lv2 올리기
  assert.equal(siteStep(w, 'townhall').need.coin, BUILD_COIN * 215);
  assert.equal(siteStep(w, 'shop').need.coin, BUILD_COIN * 140, '상점 Lv2 올리기도 돈');
  const c = { bag: new Map([['oak', 9]]), own: [], lv: 1, job: '', smith: 0 };
  const g = { ...c, bag: new Map([['oak', 9], ['stone', 9]]), smith: 1 };
  assert.equal(cannotMake(RECIPE_BY_ID.club, g), '');
  assert.match(cannotMake(RECIPE_BY_ID.club, { ...g, shop: 1, money: 29 }), /돈이 모자라요/);
  assert.equal(cannotMake(RECIPE_BY_ID.club, { ...g, shop: 1, money: 30 }), '');
  assert.equal(cannotMake(RECIPE_BY_ID.axe, { ...c, smith: 1, shop: 1, money: 0 }), '', '도끼는 늘 공짜');
  assert.match(cannotMake(RECIPE_BY_ID.axe, c), /작업장이 Lv1/, '도끼도 작업장 Lv1 이 서야');
}
// 재료 빼기: 많이 가진 것부터, 다 쓴 칸은 지우고, 뺀 개수를 돌려준다
{
  const [a, b] = ['oak', 'pine'];
  const bag = new Map([[a, 3], [b, 1]]);
  assert.equal(takeMats(bag, { wood: 2 }, 2), 4);
  assert.equal(bag.size, 0, '다 쓴 재료 칸이 남음');
  assert.equal(takeMats(new Map([[a, 1]]), { wood: 5 }), 1, '가진 만큼만');
}
// 마을 창고 상자: 긴 쪽 끝(손잡이)까지 막고, 그 밖은 지나간다
{
  const at = (d) => [STORE.x + Math.cos(STORE.rot) * d, STORE.z - Math.sin(STORE.rot) * d];
  assert.ok(inBuilt(...at(1.0), { store: 1 }, 0.35), '창고 끝으로 파고들지 못한다');
  assert.ok(!inBuilt(...at(1.3), { store: 1 }, 0.35));
  assert.ok(!inBuilt(...at(1.0), {}, 0.35), '창고가 없으면 지나간다');
}
{ // 해안 다리: 마을회관 Lv10 부터, 해안길이 강을 건너는 자리에서 이어진다
  const { NEW_BRIDGES, onNewBridge } = await import('./ages.js');
  const { planRoadLv, riverCenterZ, RIVER_HALF_WIDTH } = await import('./world.js');
  const { x, lv } = NEW_BRIDGES.find((b) => b.id === 'townhall');
  for (let d = -RIVER_HALF_WIDTH - 1.4; d <= RIVER_HALF_WIDTH + 1.4; d += 0.2) {
    const z = riverCenterZ(x) + d;
    assert.ok(onNewBridge(x, z, { townhall: lv }) && !onNewBridge(x, z, { townhall: lv - 1 }), `해안 다리 ${d}`);
    assert.equal(planRoadLv(x, z), lv, '해안길 위');
  }
}
console.log('ages.check: ok');
