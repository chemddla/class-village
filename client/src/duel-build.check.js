// 대결장을 여러 장면에 나눠 만들기 점검: node client/src/duel-build.check.js
// 조금씩 만들다 맵을 바꿔도 끝까지 만들고, 한 번에 만든 것과 똑같아야 한다
import assert from 'node:assert/strict';

// Node 에는 화면이 없다: 아이콘·빛무리를 그리는 문서만 빈 것으로
const any = new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : any), set: () => true, apply: () => any });
globalThis.document = new Proxy(any, { get: (o, k) => (k === 'fonts' ? undefined : o[k]) }); // 글꼴은 불러오지 않는다 (label.js)
const { buildArenas } = await import('./duel.js');
const { SLOT_MAP } = await import('../../shared/duel.js');

const shape = (slot) => {
  const pos = [], col = [];
  let halos = 0;
  slot.traverse((o) => {
    if (o.isSprite) halos++;
    if (o.isInstancedMesh) pos.push(o.instanceMatrix.array); // 나무·덤불·풀이 선 자리
    if (o.isMesh && o.geometry.attributes.color) { pos.push(o.geometry.attributes.position.array); col.push(o.geometry.attributes.color.array); }
  });
  return { pos, col, halos };
};
const once = buildArenas(), bits = buildArenas();
const want = {};
for (const map of ['field', 'cave']) {
  SLOT_MAP[0] = map;
  assert.equal(once.ensure(0, Infinity), true);
  want[map] = shape(once.slots[0]);
  assert.ok(want[map].pos.reduce((n, a) => n + a.length, 0) > 100000, `${map} 모양이 비었다`);
}
let calls = 0;
SLOT_MAP[0] = 'field';
assert.equal(bits.ensure(0, 1), false, '한 번에 다 만들어 버렸다');
for (const map of ['cave', 'field']) { // 들판을 만들다 말고 석굴로, 다시 들판으로
  SLOT_MAP[0] = map;
  while (!bits.ensure(0, 1)) assert.ok(++calls < 20000);
  assert.deepEqual(shape(bits.slots[0]), want[map], map);
}
assert.ok(want.cave.halos > 10 && calls > 10);
console.log(`duel-build.check: ok (${calls}번에 나눠 만듦)`);
