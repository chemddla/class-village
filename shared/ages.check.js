// 마을 시대 규칙 자가 점검: node shared/ages.check.js
import assert from 'node:assert/strict';
import { PLOTS } from './world.js';
import { AGES, MATS, BUILDINGS, BUILD_STEPS, WOOD_LEVELS, HOUSE_STAGES, matOf, canBuild, canAdvance, matOpen, buildLevel, standing } from './ages.js';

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
assert.deepEqual(standing({ built: { townhall: 1 }, work: { shop: { s: 1, got: {} }, smithy: { s: 0, got: { wood: 3 } } } }), { townhall: 1, shop: 1 });

// 열림 규칙
const v = { age: 1, built: {}, bossDown: [] };
assert.ok(canBuild(v, 'townhall') && canBuild(v, 'bridgeW'));
assert.ok(!canBuild(v, 'shop'), '1시대도 마을회관 Lv1 전에는 다른 건물을 못 지음');
v.work = { townhall: { s: 1, got: {} } };
assert.ok(canBuild(v, 'shop'), '마을회관 Lv1 이면 지을 수 있음');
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
console.log('ages.check: ok');
