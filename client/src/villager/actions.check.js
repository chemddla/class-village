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
  const { GREAT_WHIRL: W, greatWhirlStop, whirlSpeed, whirlTurns, whirlTime } = await import('./great-actions.js');
  const { SKILLS: { greatSpin: S } } = await import('../../../shared/world.js');
  const p = createAnimator();
  let n = 0;
  p.play('greatWhirl', () => { n++; });
  run(p, whirlTime(3) + 0.02);
  assert.equal(n, 6, '한 바퀴에 두 번');
  const q = createAnimator(); // run 은 부를 때마다 시계를 0 부터 세므로 새로 튼다
  let m = 0;
  q.play('greatWhirl', () => { m++; });
  run(q, whirlTime(12) + 0.02);
  assert.equal(m, 24, '빨라진 뒤에도 한 바퀴에 두 번');
  assert.equal(greatWhirlStop(0), whirlTime(1), '톡 눌러도 한 바퀴');
  assert.ok(Math.abs(greatWhirlStop(whirlTime(1.2)) - whirlTime(2)) < 1e-9 && Math.abs(greatWhirlStop(whirlTime(7)) - whirlTime(7)) < 1e-9);
  // 돌수록 바퀴가 짧아지다가 상한(fast 배)에서 멈춘다 · 시간 ↔ 바퀴 수가 서로 맞는다
  const lap = (k) => whirlTime(k + 1) - whirlTime(k);
  for (let k = 0; k < S.fastTurns; k++) assert.ok(lap(k + 1) < lap(k) - 1e-6, `${k + 1}바퀴째보다 ${k + 2}바퀴째가 빠르다`);
  for (const k of [S.fastTurns, 10, 30]) assert.ok(Math.abs(lap(k) - W.turn / S.fast) < 1e-9, '상한');
  assert.ok(whirlSpeed(0) === 1 && whirlSpeed(99) === S.fast);
  for (let k = 0; k < 12; k += 0.3) assert.ok(Math.abs(whirlTurns(whirlTime(k)) - k) < 1e-9);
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

// 응징의 돌격: 스킬에 적힌 수만큼 때리고 · dist m 를 나아가며 · 서버 이동 검사(0.1초 1.3m) 안쪽
{
  const { SKILLS } = await import('../../../shared/world.js');
  const { maceRushSpeed, MACE_RUSH } = await import('./mace-rush-actions.js');
  const p = createAnimator();
  let n = 0, d = 0, top = 0;
  p.play('maceRush', () => { n++; });
  run(p, ACTIONS.maceRush.duration + 0.1);
  assert.equal(n, SKILLS.maceRush.hits);
  for (let t = 0; t < MACE_RUSH.dur; t += 0.001) { d += maceRushSpeed(t) * 0.001; top = Math.max(top, maceRushSpeed(t)); }
  assert.ok(Math.abs(d - SKILLS.maceRush.dist) < 0.05 && top * 0.1 < 1.3, `돌격 ${d.toFixed(2)}m · 가장 빠를 때 ${top.toFixed(1)}m/s`);
}

// 표창 난무: 여섯 번 튕기고 · 뒤섞은 방향이 겹치지 않고 부채꼴을 고르게 채운다 · 거리마다 맞는 장수가 설계대로 (docs/2차_전직_도적_설계.md 6장)
{
  const { SKILLS } = await import('../../../shared/world.js');
  const { stormAngles } = await import('./ninja-actions.js');
  const S = SKILLS.starStorm;
  const p = createAnimator();
  let n = 0;
  p.play('starStorm', () => { n++; });
  run(p, ACTIONS.starStorm.duration + 0.1);
  assert.equal(n, S.waves);
  const all = stormAngles();
  const sorted = [...all].sort((a, b) => a - b);
  assert.equal(all.length, S.hits);
  assert.ok(Math.abs(sorted[0] + S.arc / 2) < 1e-9 && Math.abs(sorted.at(-1) - S.arc / 2) < 1e-9, '부채꼴 양 끝까지');
  for (let i = 1; i < sorted.length; i++) assert.ok(Math.abs(sorted[i] - sorted[i - 1] - S.arc / (S.hits - 1)) < 1e-9, '고르게');
  for (let k = 0; k < 200; k++) { const a = stormAngles(); assert.ok(a.length === S.hits && a.every((v, i) => !i || Math.abs(v - a[i - 1]) > S.arc / (S.hits - 1) * 4.5), '잇달아 떠나는 표창은 서로 떨어진 쪽으로 (훑는 것처럼 보이지 않게)'); }
  assert.notDeepEqual(stormAngles(), stormAngles(), '쓸 때마다 다르게 섞는다');
  const hits = (d) => Math.min(S.cap, all.filter((a) => Math.abs(Math.sin(a)) * d < 0.4).length); // 정면 d m 앞 (맞는 둘레 0.4m)
  assert.equal(hits(2), S.cap);
  assert.ok(hits(4) >= 4 && hits(4) <= 5 && hits(S.range) >= 1 && hits(S.range) <= 3);
  // 손에 남은 표창: 뿌리기 전에는 석 장, 튕긴 손은 비고, 마지막에 뿌린 뒤에는 두 손 모두 빈손
  const { STAR_STORM_T: T } = await import('./ninja-actions.js');
  assert.ok(T.last + 0.04 < T.dur, '다 떠난 뒤에 기본 공격으로 이어진다');
  const left = (t) => { const fx = {}; ACTIONS.starStorm.fn(t / T.dur, {}, fx); return [fx.fanR, fx.fanL]; };
  assert.deepEqual([left(0.05), left(T.first + 0.02), left(T.first + T.gap + 0.02), left(T.burst + 0.02), left(T.dur - 0.01)], [[3, 3], [0, 3], [3, 0], [0, 0], [0, 0]]);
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

// 5) 성전사 메이스 3타: 다음 타는 앞 타가 넘겨준 자세 그대로 시작하고, 한 타 안에서도 몸이 한 장면(1/60초)에 툭 튀지 않는다
{
  const { MACE } = await import('./mace-actions.js');
  const pose = (i, sec, from) => { const P = {}, fx = {}; ACTIONS[`maceSwing${i + 1}`].fn(sec / MACE[i].dur, P, fx, sec, 0, from); return { ...P, ...Object.fromEntries([...fx.oneHand.arm, ...fx.oneHand.dir].map((x, n) => [`grip${n}`, x])) }; };
  const far = (a, b) => Math.max(...Object.keys(a).map((k) => Math.abs(a[k] - b[k])));
  for (const i of [0, 1, 2]) assert.ok(far(pose(i, MACE[i].next), pose((i + 1) % 3, 0, `maceSwing${i + 1}`)) < 0.03, `메이스 ${i + 1}타 다음`);
  MACE.forEach((T, i) => { for (let s = 0; s < T.dur - 1 / 60; s += 1 / 60) { const p = pose(i, s), q = pose(i, s + 1 / 60); for (const k in p) assert.ok(Math.abs(p[k] - q[k]) < (k.startsWith('grip') ? 0.9 : 0.5), `메이스 ${i + 1}타 ${s.toFixed(2)}초 ${k}`); } });
}
console.log('actions.check: ok');
