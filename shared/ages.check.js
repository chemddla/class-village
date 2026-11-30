// 마을 시대 규칙 자가 점검: node shared/ages.check.js
import assert from 'node:assert/strict';
import { PLOTS } from './world.js';
import { AGES, MATS, BUILDINGS, BUILD_STEPS, WOOD_LEVELS, HOUSE_STAGES, matOf, canBuild, canAdvance, matOpen, buildLevel, standing, inBuilt, siteStep, BUILD_COIN, newVillage, MAT_FROM, BRIDGE_PLOTS } from './ages.js';
import { RECIPE_BY_ID, cannotMake } from './shop.js';

// 건물 터마다 공사가 있고, 나무 시대는 Lv1~5 (레벨마다 열리는 것 하나씩), 돌 시대는 세 단계. 그 시대에 쓸 수 있는 재료만 쓴다
for (const p of PLOTS) assert.ok(BUILDINGS[p.id], `${p.name} 공사 없음`);
for (const [id, b] of Object.entries(BUILDINGS)) {
  assert.ok(PLOTS.some((p) => p.id === id), `${id} 터 없음`);
  b.ages.forEach((a, i) => {
    assert.equal(a.steps.length, i === 0 ? WOOD_LEVELS : BUILD_STEPS.length, `${b.name} ${i + 1}시대 단계 수`);
    if (i === 0) assert.equal(a.opens?.length, WOOD_LEVELS, `${b.name}: 레벨마다 열리는 것`);
    for (const s of a.steps) for (const [m, n] of Object.entries(s)) {
      assert.ok(MATS[m], `${b.name}: 모르는 재료 ${m}`);
      assert.ok(MATS[m].age <= i + 1, `${b.name} ${i + 1}시대에 ${MATS[m].name} 은 아직 못 씀`);
      assert.ok(n > 0);
    }
  });
}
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
for (const h of HOUSE_STAGES) for (const m of Object.keys(h.cost)) assert.ok(MATS[m].age <= h.age, `${h.name}: ${m}`);
assert.ok(AGES[0].lv[1] === 20 && AGES[0].field === 'field');

// 물건 → 묶음
assert.equal(matOf('oak'), 'wood');
assert.equal(matOf('branch'), 'branch');
assert.equal(matOf('pineHard'), 'hardwood');
assert.equal(matOf('birchOld'), 'oldwood');
assert.equal(matOf('stone'), 'stone');

// 건물 레벨: 빈 터 0 → 짓는 중에는 다 채운 레벨 수 → 나무 시대 건물 완성이면 5. Lv1 부터 서 있다
assert.equal(buildLevel({ built: {}, work: {} }, 'shop'), 0);
assert.equal(buildLevel({ built: {}, work: { shop: { s: 3, got: {} } } }, 'shop'), 3);
assert.equal(buildLevel({ built: { shop: 2 }, work: { shop: { s: 1, got: {} } } }, 'shop'), WOOD_LEVELS);
assert.deepEqual(standing({ built: { townhall: 1 }, work: { shop: { s: 1, got: {} }, smithy: { s: 0, got: { wood: 3 } } } }), { townhall: 5, shop: 1 }, '서 있는 건물의 레벨 (다 지었으면 5)');
{ // Lv1 집은 작아서 터 가장자리는 지나갈 수 있고, 다 지으면 막힌다
  const t = PLOTS.find((q) => q.id === 'townhall');
  const edge = t.x + t.w / 2 - 1.2;
  assert.ok(!inBuilt(edge, t.z, { townhall: 1 }, 0.3));
  assert.ok(inBuilt(edge, t.z, { townhall: 5 }, 0.3));
  assert.ok(inBuilt(t.x, t.z, { townhall: 1 }, 0.3));
}

// 열림 규칙
const v = { age: 1, built: {}, bossDown: [] };
assert.ok(canBuild(v, 'townhall') && canBuild(v, 'bridgeW'));
assert.ok(!canBuild(v, 'shop'), '1시대도 마을회관 Lv1 전에는 다른 건물을 못 지음');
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
assert.ok(!matOpen(v, 'plank') && matOpen(v, 'wood'));
v.built.townhall = 1; v.built.shop = 1;
assert.ok(!canBuild(v, 'townhall'), '1시대에는 2시대 공사를 못 함');
assert.ok(!canAdvance(v), '보스를 안 잡으면 못 넘어감');
v.bossDown.push(1);
assert.ok(canAdvance(v));
assert.ok(!canAdvance({ age: 1, built: {}, bossDown: [1] }), '마을회관이 없으면 못 넘어감');
v.age = 2;
assert.ok(matOpen(v, 'plank'));
assert.ok(canBuild(v, 'townhall'), '2시대는 마을회관부터');
assert.ok(!canBuild(v, 'shop'), '마을회관보다 먼저 못 올림');
assert.ok(canBuild(v, 'smithy'), '1시대 건물은 시대가 바뀌어도 지을 수 있음');
v.built.townhall = 2;
assert.ok(canBuild(v, 'shop'));
assert.ok(!canAdvance(v), '마지막 시대');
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
console.log('ages.check: ok');
