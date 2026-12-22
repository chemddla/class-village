// 액션 재생기 자가 점검: node client/src/villager/actions.check.js
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ACTIONS, createAnimator } from './actions.js';

// 액션이 건드리는 관절을 모두 가진 가짜 rig
const rig = {};
for (const j of ['root', 'pelvis', 'spine', 'head', 'shoulderR', 'shoulderL', 'elbowR', 'elbowL', 'handR', 'handL',
  'hipR', 'hipL', 'kneeR', 'kneeL', 'footR', 'footL']) {
  rig[j] = new THREE.Object3D();
  rig[j].userData.rest = new THREE.Vector3();
}
const run = (p, sec, t0 = 0) => {
  for (let i = 1; i <= Math.round(sec * 60); i++) p.update(rig, t0 + i / 60, 1 / 60);
};

// 1) 콜백 없이 일회성 액션을 끝까지 돌려도 멈추지 않고, 끝나면 다음 액션으로 넘어감
for (const [name, def] of Object.entries(ACTIONS)) {
  if (!def.duration) continue;
  const p = createAnimator();
  let next = 'unset';
  p.onEnd = (_n, nx) => { next = nx; };
  p.play(name);
  run(p, def.duration + 0.1);
  assert.equal(next, def.hold ? null : def.next ?? 'idle', name);
}

// 2) 타격 콜백은 hitAt 개수만큼, 완료 콜백은 한 번
{
  const p = createAnimator();
  const hits = [];
  let done = 0;
  let doneName = '';
  p.onEnd = () => p.play('idle'); // 실제 캐릭터처럼 끝나면 바로 대기로 넘어가도
  p.play('slash2', (_n, i) => hits.push(i), (n) => { done++; doneName = n; });
  run(p, 1.2);
  assert.deepEqual(hits, [1, 2]);
  assert.equal(done, 1);
  assert.equal(doneName, 'slash2');
}

// 대회전: 누르고 있는 동안 gap 초마다 벤다 · 떼면 바퀴가 끝나는 때(정면)에 멈춘다
{
  const { GREAT_WHIRL: W, greatWhirlStop } = await import('./great-actions.js');
  const p = createAnimator();
  let n = 0;
  p.play('greatWhirl', () => { n++; });
  run(p, W.from + W.turn * 3 + 0.02);
  assert.equal(n, 6, '한 바퀴에 두 번');
  assert.equal(greatWhirlStop(0), W.from + W.turn, '톡 눌러도 한 바퀴');
  assert.ok(Math.abs(greatWhirlStop(W.from + W.turn * 1.2) - (W.from + W.turn * 2)) < 1e-9);
}

// 연속 베기: 스킬에 적힌 수만큼 벤다
{
  const { SKILLS } = await import('../../../shared/world.js');
  const p = createAnimator();
  let n = 0;
  p.play('twinFlurry', () => { n++; });
  run(p, ACTIONS.twinFlurry.duration + 0.1);
  assert.equal(n, SKILLS.twinFlurry.hits);
}

// 3) 제자리 한 바퀴(2π) 뒤 대기로 돌아갈 때 반대로 되감지 않음
{
  const p = createAnimator();
  p.play('castSpell');
  run(p, 0.9);
  const before = rig.pelvis.rotation.y;
  p.play('idle');
  run(p, 1, 0.9);
  assert.ok(Math.abs(rig.pelvis.rotation.y - before) < 0.3, `되감김: ${before} → ${rig.pelvis.rotation.y}`);
}

// 4) 공중제비(앞으로 2π) 뒤에도 반대로 되감지 않고, 끝나면 땅에 내려와 있음
{
  const p = createAnimator();
  p.play('flip');
  run(p, 0.85);
  p.play('idle');
  run(p, 1, 0.85);
  assert.ok(Math.abs(rig.root.rotation.x - Math.PI * 2) < 0.1, `되감김: ${rig.root.rotation.x}`);
  assert.ok(Math.abs(rig.root.position.y) < 0.01);
}
console.log('actions.check: ok');
