// 물 점검: node client/src/water.check.js
// 물결 그림에 이음매가 없는지 · 거품 그림의 값이 곧 덮는 넓이인지 · 물 면이 모두 위를 보고 몫보다 가벼운지 · 강어귀가 해안선에서만 벌어지는지
import assert from 'node:assert/strict';
import { waterPixels, riverGeometry, poolSurface, shoreGeometry, wakeGeometry, mouthFlare } from './water.js';
import { BEACH, LAKES, lakeEdge, waterAt, shoreN, islandRadius } from '../../shared/world.js';

const N = 256, t0 = performance.now(), px = waterPixels(), took = performance.now() - t0;
assert.ok(took < 400, `물결 그림 만들기가 느리다: ${took.toFixed(0)}ms`); // 들어올 때 한 번
// 이음매: 맞은편 가장자리끼리의 차이가 안쪽 이웃끼리의 차이보다 크지 않다
const gap = (x0, x1, flip, ch) => { let s = 0; for (let k = 0; k < N; k++) { const at = (x) => px[(flip ? x * N + k : k * N + x) * 4 + ch]; s += Math.abs(at(x0) - at(x1)); } return s / N; };
for (const ch of [0, 1, 2, 3]) for (const flip of [false, true]) {
  let inside = 0; for (let x = 0; x < N - 1; x++) inside = Math.max(inside, gap(x, x + 1, flip, ch));
  assert.ok(gap(N - 1, 0, flip, ch) <= inside * 1.3 + 1, `${ch}번 칸에 이음매가 있다`);
}
for (const k of [0.1, 0.3, 0.6]) { let n = 0; for (let i = 3; i < px.length; i += 4) n += px[i] > (1 - k) * 255; assert.ok(Math.abs(n / (N * N) - k) < 0.02, `거품이 ${k} 만큼 덮어야 하는데 ${n / (N * N)}`); }

const tris = (g) => g.index.count / 3;
function check(g, name, limit) {
  const p = g.attributes.position, ix = g.index.array;
  for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), `${name}: ${k} 에 깨진 수`);
  for (let i = 0; i < ix.length; i += 3) { // 한쪽 면만 그리므로 모두 위를 봐야 한다
    const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], ux = p.getX(b) - p.getX(a), uz = p.getZ(b) - p.getZ(a), vx = p.getX(c) - p.getX(a), vz = p.getZ(c) - p.getZ(a);
    assert.ok(uz * vx - ux * vz > -1e-4, `${name}: 뒤집힌 면 ${i / 3}`);
  }
  assert.ok(tris(g) <= limit, `${name}: 삼각형 ${tris(g)} > ${limit}`);
}
check(riverGeometry(), '강', 640);
check(wakeGeometry(), '돌 둘레 물살', 2);
for (const l of LAKES) check(poolSurface((a) => lakeEdge(l, a)), l.name, 340);
const line = Array.from({ length: 401 }, (_, i) => { const a = ((i % 400) / 400) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return { c, s, r: islandRadius(shoreN(c, s), c, s), len: i }; });
check(shoreGeometry(line, [-1, 0, 5], 0), '바닷가 띠', 1600);
for (const d of [1, 2, 6, 40]) assert.equal(mouthFlare(d * BEACH.walk), 0, `걸을 수 있는 모래(${d}m)까지 강이 벌어진다`);
assert.ok(mouthFlare(0) > 0.5 && mouthFlare(-2) > mouthFlare(0));
// Node 에는 화면이 없다: 아이콘을 그리는 문서만 빈 것으로 (duel-build.check.js 와 같다)
const any = new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : any), set: () => true, apply: () => any });
globalThis.document = new Proxy({}, { get: (o, k) => (k === 'fonts' ? undefined : any[k]) }); // 글꼴은 기다리지 않는다
const { findTarget } = await import('./life.js');
// 낚시: 호숫가 어디에 서든 물 쪽으로 던질 수 있다 (예전에는 강까지의 거리를 재서 호수에서는 낚시가 안 됐다)
for (const l of LAKES) for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2, d = lakeEdge(l, a) + 0.6, t = findTarget('rod', l.x + Math.cos(a) * d, l.z + Math.sin(a) * d, []);
  assert.ok(t && waterAt(t.x, t.z) === 'river', `${l.name}에서 낚시가 안 된다 (${i})`);
}
console.log(`물 점검 통과 (그림 만들기 ${took.toFixed(0)}ms)`);
