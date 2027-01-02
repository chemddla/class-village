// 햇빛 그림자에 쓸 몸 윤곽 재기 점검: node client/src/shadow-shape.check.js
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SHAPES, BINS, NUM, UNIT, takeShape, freeShape, measureShape } from './shadow-shape.js';

const W = SHAPES.image.width;
const BUMP = BINS * 2; // 튀어나온 것이 적힌 칸의 처음 (앞 · 옆)
const at = (row, i) => (SHAPES.image.data[row * W + i] / 255) * UNIT;
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.012, `${msg}: ${a.toFixed(3)} (바라는 값 ${b})`);

// 작은 몸: 반지름 0.2 머리에 양옆으로 0.3 까지 나온 막대, 골반에는 아래로 벌어진 치마, 무릎 아래 다리
const root = new THREE.Group(), rig = {};
const joint = (name, parent, x, y) => { const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g); rig[name] = g; return g; };
const pelvis = joint('pelvis', root, 0, 0.3), spine = joint('spine', pelvis, 0, 0), head = joint('head', spine, 0, 0.42);
for (const [s, x] of [['L', 0.05], ['R', -0.05]]) joint(`knee${s}`, joint(`hip${s}`, pelvis, x, -0.05), 0, -0.1).add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 16, 4).translate(0, -0.05, 0)));
head.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24)));
const bar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.1)); // 양옆으로만 나온 것
head.add(bar);
pelvis.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.2, 24).translate(0, -0.05, 0)));
spine.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2))); // 몸통에 붙은 것은 재지 않는다
const hidden = new THREE.Mesh(new THREE.SphereGeometry(0.5)); hidden.visible = false; head.add(hidden); // 숨긴 것도

const row = takeShape();
const measure = () => { let n = 0; for (const _ of measureShape(row, root, rig)) n++; return n; };
measure();
near(at(row, 0), 0.2, '앞에서 본 정수리');
near(at(row, BUMP + BINS / 4), 0.3, '앞에서 본 막대 끝은 튀어나온 것으로');
assert.ok(at(row, BINS / 4) <= at(row, NUM.core) + 0.005, '둥근 몸통에는 안 들어간다');
near(at(row, BINS / 2), 0.2, '앞에서 본 턱');
near(at(row, BINS + BINS / 4), 0.2, '옆에서 보면 막대가 머리 안에 든다');
near(at(row, NUM.leg), 0.04, '다리 굵기');
near(at(row, NUM.hemW), 0.15, '치맛단 반폭');
near(at(row, NUM.hemY), 0.15, '치맛단 높이');
near(at(row, NUM.max), 0.3, '가장 먼 곳');
near(at(row, NUM.core), 0.23, '튀어나온 것을 가르는 길이');

// 좌우·앞뒤: 칸은 위에서 오른쪽(+x)·앞(+z)으로 돈다. 셰이더(materials.js footShadow)가 이 차례로 읽는다
const knob = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04));
head.add(knob);
knob.position.set(0.25, 0.25, 0); measure();
assert.ok(at(row, BUMP + BINS / 8) > 0.3 && at(row, BUMP + BINS - BINS / 8) < 0.25, '오른쪽 위 혹은 오른쪽 칸에만');
knob.position.set(0, 0.25, -0.25); measure();
assert.ok(at(row, BUMP + BINS + BINS - BINS / 8) > 0.3 && at(row, BUMP + BINS + BINS / 8) < 0.25, '뒤쪽 위 혹은 뒤쪽 칸에만');
knob.scale.set(1, 4, 0.05); knob.position.set(0, 0.22, 0.012); measure();
assert.ok(Math.max(at(row, BUMP + BINS), at(row, BUMP + BINS + 1)) > 0.28, '종이처럼 얇은 귀도 옆모습에 남는다');
head.remove(knob);

// 모자 챙: 빙 둘러 나온 것은 원판으로 재고 튀어나온 것으로는 안 남는다 (남으면 그림자에 가시가 돋는다)
head.remove(bar);
const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.01, 32).translate(0, 0.05, 0));
brim.rotation.x = 0.2; // 앞이 들린 챙
head.add(brim); measure();
near(at(row, NUM.brimR), 0.3, '챙 반지름'); near(at(row, NUM.brimY) - UNIT / 2, 0.05, '챙 높이');
for (let i = 0; i < BINS * 2; i++) assert.ok(at(row, BUMP + i) < at(row, NUM.core), `챙은 튀어나온 것이 아니다 (칸 ${i})`);
head.remove(brim); head.add(bar); measure();
assert.equal(at(row, NUM.brimR), 0, '양옆 막대는 챙이 아니다');

// 몸을 키우고 돌리고 고개를 숙여도 비율은 같다
const before = SHAPES.image.data.slice(row * W, row * W + W);
root.scale.setScalar(1.7); root.rotation.y = 1; head.rotation.x = 0.5;
measure();
SHAPES.image.data.slice(row * W, row * W + W).forEach((v, i) => assert.ok(Math.abs(v - before[i]) <= 1, `자세가 달라도 같은 윤곽 (칸 ${i})`));

// 줄 빌리기: 돌려준 줄은 기본 모양으로 지워서 다시 쓰고, 다 차면 0번(기본 모양)
freeShape(row);
assert.equal(takeShape(), row);
near(at(row, BINS / 4), 0.2, '다시 빌린 줄은 기본 모양');
const rows = [];
for (let r = takeShape(); r; r = takeShape()) rows.push(r);
assert.equal(new Set(rows).size, rows.length, '같은 줄을 두 번 빌려주지 않는다');
assert.equal(takeShape(), 0);
console.log('햇빛 그림자 몸 윤곽 점검 통과');
