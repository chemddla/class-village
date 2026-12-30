// 팔-몸 충돌 보정 점검: node client/src/villager/collision.check.js
// 게임과 똑같은 캐릭터(createVillager)로 모든 액션을 재생하며, 팔이 몸에 박힌 깊이를 잰다.
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Node 에는 화면이 없다: 얼굴·머리카락 무늬를 그리는 canvas 만 빈 것으로 (모양·관절은 그대로)
const pixels = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
const ctx = new Proxy({
  measureText: () => ({ width: 1 }), getImageData: (x, y, w, h) => pixels(w, h), createImageData: pixels,
  createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
}, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
globalThis.document = { createElement: () => ({ style: {}, getContext: () => ctx }) };
globalThis.Path2D = class { constructor() { return ctx; } };
const { ACTIONS, MOVE, createAnimator } = await import('./actions.js');
const { EQUIPMENT } = await import('./equipment.js');
const { resolveArmCollision, armPenetration } = await import('./collision.js');
const { createVillager } = await import('./villager.js');

function makeVillager() {
  const v = createVillager({}, { texScale: 0.05, hairSegs: 24 });
  for (const k of ['yawn', 'doze']) v.rig[k] = new THREE.Group(); // 고양이 머리에만 있는 관절 (sitYawn·sitDoze, animal-head.js)
  new THREE.Group().add(v.root); // 게임처럼 캐릭터를 담은 그룹 안에 (땅 높이를 여기서 잰다)
  return v;
}

// 주먹(반지름 26mm)이 반대편 팔(굵기 20mm)에 파고든 깊이: 두 손으로 쥘 때 한 손이 다른 팔을 뚫고 지나가는지 본다
const P3 = () => new THREE.Vector3();
function segDist(p, a, b) {
  const ab = b.clone().sub(a);
  const k = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
  return p.distanceTo(a.clone().addScaledVector(ab, k));
}
function fistInArm(rig) {
  let worst = 0;
  for (const [s, o] of [['R', 'L'], ['L', 'R']]) {
    const fist = rig[s === 'R' ? 'rightSocket' : 'leftSocket'].getWorldPosition(P3());
    const S = rig[`shoulder${o}`].getWorldPosition(P3()), E = rig[`elbow${o}`].getWorldPosition(P3()), H = rig[`hand${o}`].getWorldPosition(P3());
    worst = Math.max(worst, 0.046 - Math.min(segDist(fist, S, E), segDist(fist, E, H)));
  }
  return worst;
}

const v = makeVillager();
const report = [];
const only = process.argv[2]?.split(','); // 액션 이름을 주면 그것만 (예: node collision.check.js chop,clubSmash)
for (const [name, def] of Object.entries(ACTIONS)) {
  if (only && !only.includes(name)) continue;
  v.setAction('idle');
  v.equip('none');
  for (let i = 1; i <= 60; i++) v.update(i / 60, 1 / 60); // 앞 액션의 자세가 남지 않게 차렷부터
  v.setAction(name);
  const rig = v.rig;
  const sec = def.duration ?? 3;
  const afters = [];
  let wrist = 0; // 두 손으로 쥔 동안 손목이 가장 많이 꺾인 각도(도)
  let cross = 0; // 두 손으로 쥔 동안 주먹이 반대편 팔에 가장 깊이 파고든 깊이
  let sag = 1; // 몽둥이를 휘두르는 동안(타격~관성) 끝이 가장 아래를 향한 정도 (세계 기준 y, -1 = 곧장 아래)
  for (let i = 1; i <= Math.round(sec * 60); i++) {
    const t = i / 60;
    v.update(t, 1 / 60);
    rig.root.updateMatrixWorld(true);
    afters.push(armPenetration(rig));
    if ((rig.twoHandW ?? 0) > 0.9) {
      for (const s of ['R', 'L']) {
        const h = rig[`hand${s}`];
        const f = h.getWorldPosition(new THREE.Vector3()).sub(rig[`elbow${s}`].getWorldPosition(new THREE.Vector3())).normalize();
        const d = new THREE.Vector3(0, -1, 0).applyQuaternion(h.getWorldQuaternion(new THREE.Quaternion()));
        wrist = Math.max(wrist, THREE.MathUtils.radToDeg(d.angleTo(f)));
      }
      cross = Math.max(cross, fistInArm(rig));
      const u = t / sec;
      if (def.equip === 'club' && u >= 0.48 && u <= 0.7) sag = Math.min(sag, new THREE.Vector3(0, 0, 1).applyQuaternion(rig.rightSocket.getWorldQuaternion(new THREE.Quaternion())).y);
    }
  }
  afters.sort((a, b) => a - b);
  const mm = (v) => +(v * 1000).toFixed(1);
  // after: 가장 깊은 순간, p90: 열 프레임 중 아홉은 이보다 얕음 (자리를 옮기는 도중 한두 프레임은 빼고 본 평소 모습)
  report.push({ name, after: mm(afters.at(-1)), p90: mm(afters[Math.floor(afters.length * 0.9)]), wrist: +wrist.toFixed(1), cross: mm(cross), sag: +sag.toFixed(2) });
}
console.table(report); // 단위: mm(캐릭터 키 1m 기준)

// 1) 보정은 몸에 닿은 팔을 SOFT(8mm, collision.js)까지 일부러 남긴다 (닿자마자 다 밀면 손이 멈칫한다). 한 손 액션은 거기에 빠른 순간의 여유를 더한 만큼까지.
//    두 손 쥐기는 팔이 짧아 몸 한가운데 앞의 자루를 완전히 비켜 쥘 수 없다. 도구가 몸·머리를 지나가지 않고 손이 튀지 않는 것을
//    먼저 지키고, 팔은 평소(p90) 옷 겉면에 3cm쯤 묻히는 데까지, 가장 깊은 순간도 45mm 미만까지 허용한다
// 이보다 깊은 채로 다듬어 둔 액션: [가장 깊은 순간, p90] mm (2026-12-22 잰 값에 여유 3mm쯤. 더 깊어지면 알려 준다)
const DEEP = { swordSlam: [26, 22], twinAir: [29, 16], twinGale: [32, 20], ninjaDive: [33, 20] };
for (const r of report) {
  const [after, p90] = DEEP[r.name] ?? (EQUIPMENT[ACTIONS[r.name].equip]?.twoHand ? [45, 35] : [20, 12]);
  assert.ok(r.p90 < p90, `${r.name}: 보정 뒤에도 평소 ${r.p90}mm 박힘`);
  assert.ok(r.after < after, `${r.name}: 보정 뒤에도 순간 ${r.after}mm 박힘`);
}
// 1') 두 손으로 쥔 동안 손목은 꺾이지 않는다(아래팔과 한 줄), 몽둥이 연속 공격은 휘두르는 내내 끝이 아래로 처지지 않는다
//     cross 28mm·sag -0.35: 팔이 튀던 것을 고치며(8d76dbd·1699a36) 몸에 박히는 깊이는 줄고 주먹과 반대 팔은 더 겹쳤다. 지금 모습(최대 25.7mm·-0.32)이 기준
for (const r of report) {
  assert.ok(r.wrist < 15, `${r.name}: 손목이 ${r.wrist}도 꺾임`);
  if (/^clubSmash|^chop$|^fish/.test(r.name)) assert.ok(r.cross < 28, `${r.name}: 주먹이 반대편 팔에 ${r.cross}mm 파고듦`);
  if (/^clubSmash/.test(r.name)) assert.ok(r.sag > -0.35, `${r.name}: 몽둥이 끝이 아래로 처짐 (${r.sag})`);
}
// 2) 대기 자세는 원래도 손이 셔츠 밑단에 1~2cm 묻혀 있었다: 보정은 팔을 그만큼만 살짝 벌린다
// 3) 보정이 프레임마다 쌓이지 않음: 같은 자세를 계속 보정해도 어깨 각도가 그대로
{
  const { rig } = makeVillager();
  const p = createAnimator();
  const pose = (t) => { p.update(rig, t, 1 / 60); rig.root.updateMatrixWorld(true); };
  p.play('idle');
  let before = 0;
  for (let i = 1; i <= 180; i++) { pose(i / 60); before = Math.max(before, armPenetration(rig)); }
  assert.ok(before < 0.025, `대기 자세가 원래 ${before * 1000}mm 박혀 있음 (보정 폭이 너무 커짐)`);
  p.play('guard');
  const qs = [];
  for (let i = 1; i <= 240; i++) {
    pose(1); // 같은 시각 → 같은 목표 자세
    resolveArmCollision(rig);
    if (i > 200) qs.push(rig.shoulderL.quaternion.clone());
  }
  assert.ok(qs.every((q) => q.angleTo(qs[0]) < 1e-3), '보정이 프레임마다 누적됨');
}
// 4) 연속 베기(쌍검사): 맞히는 순간마다 칼 면이나 등이 아니라 날이 앞서 나간다
if (!only || only.includes('twinFlurry')) {
  const v = makeVillager();
  v.equip('twinSword');
  let t = 0;
  const step = () => { v.update(t += 1 / 120, 1 / 120); v.root.updateMatrixWorld(true); };
  for (let i = 0; i < 60; i++) step();
  v.setAction('twinFlurry');
  const t0 = t, tip = {}, off = [];
  const { hitAt, duration } = ACTIONS.twinFlurry;
  while (t - t0 < duration) {
    step();
    for (const [k, odd] of [['rightSocket', 0], ['leftSocket', 1]]) {
      const m = v.rig[k].getObjectByName('목검날'), p = m.localToWorld(new THREE.Vector3(0, 0.3, 0));
      const [edge, axis] = [new THREE.Vector3(), new THREE.Vector3()];
      m.matrixWorld.extractBasis(edge, axis, new THREE.Vector3());
      const go = tip[k] && p.clone().sub(tip[k]).projectOnPlane(axis);
      hitAt.forEach((h, n) => { if (n % 2 === odd && Math.abs(t - t0 - h * duration) < (n === 4 || n === 5 ? 0.06 : 0.02)) off.push([n + 1, THREE.MathUtils.radToDeg(edge.angleTo(go))]); });
      tip[k] = p;
    }
  }
  assert.equal(new Set(off.map(([n]) => n)).size, 8);
  for (const [n, a] of off) assert.ok(a < 25, `연속 베기 ${n}타: 날이 움직이는 쪽과 ${a.toFixed(0)}도 어긋남 (dual-actions.js SPIN_R·SPIN_L 을 다시 맞춘다)`);
}
// 5) 기본 공격을 끊고 연속 베기로, 연속 베기에서 곧장 기본 1타로 넘어가도 칼끝이 한 장면에 튀지 않는다
if (!only || only.includes('twinFlurry')) {
  const v = makeVillager();
  v.equip('twinSword');
  let t = 0;
  const tips = () => { v.root.updateMatrixWorld(true); return ['rightSocket', 'leftSocket'].map((k) => v.rig[k].getObjectByName('목검날').localToWorld(new THREE.Vector3(0, 0.3, 0))); };
  const play = (sec) => { for (let s = 0; s < sec - 1e-6; s += 1 / 60) v.update(t += 1 / 60, 1 / 60); };
  const cuts = ['twinSlash1', 'twinSlash2', 'twinSlash3'].flatMap((a) => [0.05, 0.12, 0.2, 0.3].map((s) => [a, s, 'twinFlurry']));
  for (const [a, s, b] of [...cuts, ['twinFlurry', 1.32, 'twinSlash1'], ['twinFlurry', 1.45, 'twinSlash1']]) {
    v.setAction('idle'); play(0.8); v.setAction(a); play(s);
    const p = tips();
    v.setAction(b); play(1 / 60);
    const d = Math.max(...tips().map((x, i) => x.distanceTo(p[i])));
    assert.ok(d < 0.12, `${a} ${s}초 → ${b}: 칼끝이 한 장면에 ${(d * 100).toFixed(0)}cm 튐 (dual-actions.js armLink)`);
  }
}
// 6) 대검은 거두어들이는 동안에도 칼끝이 땅속으로 지나가지 않는다 (equipment.js twoHandGrip tip)
for (const a of ['greatStrike', 'greatWhirl', 'greatWhirlEnd', 'greatAir', 'greatThrust', 'greatCrash'].filter((n) => !only || only.includes(n))) {
  const v = makeVillager();
  v.equip('greatSword');
  let t = 0, low = 1;
  const step = () => { v.update(t += 1 / 60, 1 / 60); v.root.updateMatrixWorld(true); };
  for (let i = 0; i < 60; i++) step();
  v.setAction(a);
  const { guard } = EQUIPMENT.greatSword;
  for (let i = 0; i < ACTIONS[a].duration * 60; i++) {
    step();
    if (i > 12) low = Math.min(low, v.rig.rightSocket.localToWorld(new THREE.Vector3(0, 0, guard.drag)).y); // 처음 0.2초는 평소 자세에서 섞는 중
  }
  assert.ok(low > -0.05, `${a}: 칼끝이 땅속 ${(-low * 100).toFixed(0)}cm 로 지나감`);
}
// 7) 도는·휘두르는 동작을 구르기로 끊어도 머리와 손이 한 장면에 순간이동하지 않는다 (actions.js rootFrom·CUTS)
if (!only || only.includes('roll')) {
  for (const [eq, a, s] of [['woodSword', 'swordWhirl', 0.5], ['woodSword', 'swordWhirl', 0.7], ['twinSword', 'twinFlurry', 0.9], ['dagger', 'daggerStab1', 0.2], ['dagger', 'daggerStab3', 0.2]]) {
    const v = makeVillager();
    v.equip(eq);
    let t = 0;
    const play = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) v.update(t += 1 / 60, 1 / 60); v.root.updateMatrixWorld(true); };
    const at = () => ['head', 'handR', 'handL'].map((k) => v.rig[k].getWorldPosition(P3()));
    play(0.8); v.setAction(a); play(s);
    const p = at();
    v.setAction('roll'); play(1 / 60);
    const d = at().map((x, i) => x.distanceTo(p[i]));
    if (process.env.SHOW) console.log(a, s, d.map((x) => x.toFixed(3)).join(' '));
    assert.ok(d[0] < 0.2 && Math.max(d[1], d[2]) < 0.25, `${a} ${s}초 → 구르기: 한 장면에 머리 ${(d[0] * 100).toFixed(0)}cm · 손 ${(Math.max(d[1], d[2]) * 100).toFixed(0)}cm 튐`);
  }
}
// 7') 쓰러지는 동안 발·손이, 대검을 든 채 구르는 동안 머리가 땅에 박히지 않는다 (actions.js faint · equipment.js carryPose)
for (const [a, eq, parts, lim] of [['faint', 'none', ['다리', '손'], 0.035], ['roll', 'greatSword', ['머리'], 0]].filter(([n]) => !only || only.includes(n))) {
  const v = makeVillager();
  v.equip(eq);
  let t = 0, low = 1;
  const p = P3();
  for (let i = 0; i < 60; i++) v.update(t += 1 / 60, 1 / 60);
  v.setAction(a);
  for (let i = 0; i < ACTIONS[a].duration * 60; i++) {
    v.update(t += 1 / 60, 1 / 60);
    v.root.updateMatrixWorld(true);
    v.root.traverse((m) => {
      if (!m.isMesh || !parts.includes(m.name)) return;
      const pos = m.geometry.attributes.position;
      for (let n = 0; n < pos.count; n += 7) low = Math.min(low, m.localToWorld(m.getVertexPosition(n, p)).y);
    });
  }
  if (process.env.SHOW) console.log(a, eq, low.toFixed(3));
  assert.ok(low > -lim, `${a}(${eq}): ${parts.join('·')}이 땅속 ${(-low * 100).toFixed(1)}cm 까지 묻힘`);
}
// 9) 기본 공격에서 스킬로 넘어갈 때 (그리고 스킬이 끝나자마자 다시 칠 때) 손·칼끝이 순간이동하지 않는다 (actions.js SKILL_CUTS) · 대검은 섞는 동안 땅속을 지나지 않는다
if (!only || only.includes('skill')) for (const [eq, a, sec, b, tipY] of [['woodSword', 'swordSlash1', 0.38, 'swordStrike'], ['twinSword', 'twinSlash1', 0.31, 'twinGale'], ['twinSword', 'twinSlash1', 0.31, 'twinSwift'], ['twinSword', 'twinSlash3', 0.5, 'twinSwift'], ['knightSword', 'swordSlash1', 0.35, 'knightTaunt'], ['knightSword', 'swordSlash3', 0.5, 'knightTaunt'], ['woodMace', 'maceSwing2', 0.3, 'maceRush'],
  ['dagger', 'daggerStab5', 0.24, 'daggerStrike'], ...[['greatSlash3', 0.9, 'greatThrust'], ['greatSlash3', 0.9, 'greatStrike'], ['greatSlash3', 0.9, 'greatWhirl'], ['greatSlash', 0.6, 'greatWhirl'], ['greatSlash2', 0.6, 'greatWhirl'], ['greatSlash', 0.6, 'greatThrust'], ['greatSlash', 0.6, 'greatStrike'], ['greatSlash2', 0.6, 'greatThrust'], ['greatStrike', 1.4, 'greatSlash']].map((x) => ['greatSword', ...x, true])]) {
  const v = makeVillager();
  v.equip(eq);
  let t = 0, low = 1, spin = 0;
  const p = P3(), q = P3(), e = P3(), dir = new THREE.Quaternion(), was = new THREE.Quaternion();
  const step = () => { v.update(t += 1 / 60, 1 / 60); v.root.updateMatrixWorld(true); v.rig.handR.getWorldPosition(q); };
  for (let i = 0; i < 30; i++) step();
  v.setAction(a);
  for (let i = 0; i < Math.round(sec * 60); i++) step();
  p.copy(q);
  v.setAction(b);
  step();
  const d = q.distanceTo(p);
  if (tipY) for (let i = 0; i < 16; i++) { v.rig.rightSocket.getWorldQuaternion(was); step(); spin = Math.max(spin, v.rig.rightSocket.getWorldQuaternion(dir).angleTo(was)); const blade = v.rig.rightSocket.children[0]; let y = 9; blade.traverse((m) => { const g = m.geometry?.attributes?.position; if (!g) return; for (let k = 0; k < g.count; k += 3) y = Math.min(y, m.localToWorld(e.fromBufferAttribute(g, k)).y); }); low = Math.min(low, y); }
  if (process.env.SHOW) console.log('skill', a, b, d.toFixed(3), low.toFixed(3), spin.toFixed(2));
  assert.ok(d < 0.1, `${a} → ${b}: 손이 한 장면에 ${(d * 100).toFixed(0)}cm 튐`);
  assert.ok(spin < 0.85, `${a} → ${b}: 대검이 한 장면에 ${(spin * 57.3).toFixed(0)}도 돎`);
  assert.ok(low > -0.04, `${a} → ${b}: 대검이 땅속 ${(-low * 100).toFixed(0)}cm 까지 묻힘`);
}
// 10) 걷거나 달리다가 도구를 쓰기 시작할 때, 휘두르다 말고 걷거나 맞을 때 손·도구가 순간이동하지 않는다 (villager.js grab, drop · actions.js letGo, EASE_IN · equipment.js gripGap)
if (!only || only.includes('life')) for (const [eq, a, sec, b] of [['shovel', 'run', 0.7, 'dig'], ['axe', 'run', 0.7, 'chop'], ['pickaxe', 'walk', 0.7, 'mine'], ['rod', 'run', 0.7, 'fishCast'], ['club', 'run', 0.7, 'clubSmash'],
  ['net', 'walk', 0.7, 'netSwing'], ['net', 'netHigh', 0.55, 'run'], ['dagger', 'daggerStab3', 0.3, 'run'], ['woodSword', 'swordSlash1', 0.3, 'walk'], ['bow', 'kneelRelease', 0.3, 'crouchWalk'], ['greatSword', 'greatThrust', 0.85, 'hurt'], ['dagger', 'walk', 0.7, 'daggerStab1'], ['crossbow', 'run', 0.7, 'faint']]) {
  const v = makeVillager();
  v.equip(eq);
  let t = 0, turn = 0, move = 0;
  const s = b === 'daggerStab1' ? ['leftSocket', 'handL'] : ['rightSocket', 'handR']; // 단검 1타: 튀던 쪽은 왼손
  const p = P3(), q = P3(), dir = new THREE.Quaternion(), was = new THREE.Quaternion();
  const step = () => { was.copy(dir); p.copy(q); v.update(t += 1 / 60, 1 / 60); v.root.updateMatrixWorld(true); v.rig[s[0]].getWorldQuaternion(dir); v.rig[s[1]].getWorldPosition(q); };
  for (let i = 0; i < 30; i++) step();
  v.setAction(a);
  for (let i = 0; i < Math.round(sec * 60); i++) step();
  v.setAction(b);
  for (let i = 0; i < 8; i++) { step(); turn = Math.max(turn, dir.angleTo(was) * 57.3); move = Math.max(move, q.distanceTo(p) * 100); }
  if (process.env.SHOW) console.log('life', eq, a, b, turn.toFixed(0), move.toFixed(1));
  assert.ok(turn < 36, `${a} → ${b}: 도구가 한 장면에 ${turn.toFixed(0)}도 돎`);
  assert.ok(move < 9, `${a} → ${b}: 손이 한 장면에 ${move.toFixed(0)}cm 튐`);
}
// 11) 대시·더블 점프 공격으로 벤 직후 곧장 1타로 이을 때 (actions.js CHAINS), 로그 7타 → 8타 (SKILL_CUTS), 어쌔신이 공중에서 미끄러질 때 (knifeSlip rootRate) 순간이동하지 않는다
if (!only || only.includes('chain')) for (const [eq, seq, b] of [['knightSword', [['swordDash', 0.46]], 'swordSlash1'], ['knightSword', [['swordSlam', 0.86]], 'swordSlash1'], ['greatSword', [['greatDash', 0.6]], 'greatSlash'], ['greatSword', [['greatSlam', 1]], 'greatSlash'],
  ['woodCross', [['healSlam', 0.86]], 'healPound1'], ['woodMace', [['healSlam', 0.86]], 'maceSwing1'], ['crossStaff', [['healDash', 0.46]], 'staffSwing1'], ['windDagger', [['daggerSlam', 0.9]], 'daggerStab1'], ['woodKnife', [['jump', 0.3], ['flip', 0.3]], 'knifeSlip'], ['windDagger', [['daggerStab7', 0.265], ['daggerStab8', 0.485]], 'daggerStab9']]) {
  const v = makeVillager();
  v.equip(eq);
  let t = 0;
  const p = P3(), q = P3(), h0 = P3(), h1 = P3(), dir = new THREE.Quaternion(), was = new THREE.Quaternion();
  const step = () => { was.copy(dir); p.copy(q); h0.copy(h1); v.update(t += 1 / 60, 1 / 60); v.root.updateMatrixWorld(true); v.rig.rightSocket.getWorldQuaternion(dir); v.rig.handR.getWorldPosition(q); v.rig.pelvis.getWorldPosition(h1); };
  for (let i = 0; i < 20; i++) step();
  for (const [a, sec] of seq) { v.setAction(a); for (let i = 0; i < Math.round(sec * 60); i++) step(); }
  v.setAction(b);
  step(); // 넘어간 바로 그 장면
  const turn = dir.angleTo(was) * 57.3, hand = q.distanceTo(p) * 100, body = h1.distanceTo(h0) * 100, from = seq.at(-1)[0];
  if (process.env.SHOW) console.log('chain', eq, from, b, turn.toFixed(0), hand.toFixed(1), body.toFixed(1));
  assert.ok(turn < 30, `${eq} ${from} → ${b}: 무기가 한 장면에 ${turn.toFixed(0)}도 돎`);
  assert.ok(hand < 9 && body < 9, `${eq} ${from} → ${b}: 손 ${hand.toFixed(0)}cm · 몸 ${body.toFixed(0)}cm 튐`);
}
// 7''') 두 손 무기를 다른 무기로 바꾸는 순간 두 손이 튀지 않는다 (달리는 중이 가장 크게 튀었다) (villager.js wasTwo)
if (!only || only.includes('idle')) for (const [a, b] of [['greatSword', 'none'], ['greatSword', 'bow'], ['crossbow', 'woodSword']]) {
  const v = makeVillager();
  v.equip(a);
  v.setAction('run');
  let t = 0, m = 0;
  const p = P3(), q = P3(), r = P3(), s = P3();
  for (let i = 0; i < 60; i++) {
    if (i === 40) v.equip(b);
    v.update(t += 1 / 60, 1 / 60);
    v.root.updateMatrixWorld(true);
    v.rig.handL.getWorldPosition(q);
    v.rig.handR.getWorldPosition(s);
    if (i >= 40) m = Math.max(m, q.distanceTo(p), s.distanceTo(r));
    p.copy(q);
    r.copy(s);
  }
  if (process.env.SHOW) console.log('swap', a, b, m.toFixed(3));
  assert.ok(m < 0.09, `${a} → ${b}: 손이 한 장면에 ${(m * 100).toFixed(0)}cm 튐`);
}
// 느리게 재생해도 (메이스 0.85배) 첫 장면이 시작 전 시각으로 가지 않는다
if (!only) {
  const v = makeVillager();
  v.actSpeed = 0.7;
  v.setAction('clubSmash2');
  v.update(1, 1 / 60);
}
// 7'') 장궁을 들고 서거나 걸을 때 활 아래 끝이 땅에 묻히지 않는다 (equipment.js longBow carryL)
if (!only || only.includes('idle')) {
  const v = makeVillager();
  v.equip('longBow');
  let t = 0, low = 1;
  const p = P3();
  for (const a of ['idle', 'walk']) {
    v.setAction(a);
    for (let i = 0; i < 120; i++) {
      v.update(t += 1 / 60, 1 / 60);
      v.root.updateMatrixWorld(true);
      if (i < 40) continue;
      const { top, bottom } = v.rig.leftSocket.getObjectByName('활').userData.bow;
      for (const e of [top, bottom]) low = Math.min(low, v.rig.leftSocket.getObjectByName('활').localToWorld(p.copy(e)).y);
    }
  }
  if (process.env.SHOW) console.log('longBow carry', low.toFixed(3));
  assert.ok(low > -0.03, `장궁을 든 채 활 끝이 땅속 ${(-low * 100).toFixed(1)}cm 까지 묻힘`);
}
// 8) 장궁을 끝까지 당긴 채 걸어도 두 다리가 번갈아 움직인다 (actions.js bowWalk)
if (!only || only.includes('bowAim')) {
  const v = makeVillager();
  v.equip('longBow');
  const hip = { hipR: [], hipL: [] };
  v.setAction('bowAim');
  for (let i = 1; i <= 180; i++) {
    Object.assign(MOVE, { legs: 'walk', t: i / 60, long: true });
    v.update(i / 60, 1 / 60);
    if (i > 100) for (const k in hip) hip[k].push(v.rig[k].rotation.y, v.rig[k].rotation.z);
  }
  Object.assign(MOVE, { legs: null, long: false });
  const turn = Math.max(...Object.values(hip).flat().map(Math.abs));
  if (process.env.SHOW) console.log('longBow walk', turn.toFixed(3));
  assert.ok(turn < 0.15, `장궁 겨누며 걷기: 버티는 다리가 ${turn.toFixed(2)} 만큼 남아 있음`);
}
// 12) 앉아 활을 겨눌 때 당기는 팔이 가슴에 걸려 앞에서 뒤로 홱 넘어가지 않는다 (actions.js LOW_AIM.front)
if (!only || only.includes('kneelAim')) for (const eq of ['bow', 'longBow']) {
  const v = makeVillager();
  v.equip(eq);
  let t = 0, turn = 0, move = 0;
  const p = P3(), q = P3(), dir = new THREE.Quaternion(), was = new THREE.Quaternion();
  v.setAction('crouch');
  for (let i = 0; i < 150; i++) {
    if (i === 40) v.setAction('kneelAim');
    v.update(t += 1 / 60, 1 / 60);
    v.root.updateMatrixWorld(true);
    was.copy(dir);
    p.copy(q);
    v.rig.rightSocket.getWorldQuaternion(dir);
    v.rig.handR.getWorldPosition(q);
    if (i >= 40) { turn = Math.max(turn, dir.angleTo(was) * 57.3); move = Math.max(move, q.distanceTo(p) * 100); }
  }
  if (process.env.SHOW) console.log('kneelAim', eq, turn.toFixed(0), move.toFixed(1));
  assert.ok(turn < 45 && move < 9, `앉아 겨누기(${eq}): 당기는 손이 한 장면에 ${turn.toFixed(0)}도 · ${move.toFixed(0)}cm 튐`);
}
// 13) 검 공중 내려찍기의 칼끝 · 앉아 겨누고 쏘는 장궁 끝이 땅속으로 들어가지 않는다 (actions.js SWORD_SLAM_KEYS · equipment.js liftBow)
for (const [eq, seq] of [['woodSword', [['jump', 18], ['flip', 18], ['swordSlam', 69]]], ['longBow', [['crouch', 40], ['kneelAim', 84], ['kneelRelease', 36]]]]) {
  if (only && !seq.some(([a]) => only.includes(a))) continue;
  const v = makeVillager();
  v.equip(eq);
  let t = 0, low = 1;
  const p = P3();
  for (let i = 0; i < 40; i++) v.update(t += 1 / 60, 1 / 60);
  for (const [a, n] of seq) {
    v.setAction(a);
    for (let i = 0; i < n; i++) {
      v.update(t += 1 / 60, 1 / 60);
      v.root.updateMatrixWorld(true);
      for (const s of [v.rig.rightSocket, v.rig.leftSocket]) s.traverse((m) => {
        if (!m.isMesh || m.userData.isOutline || !/날|활대/.test(m.name)) return;
        const pos = m.geometry.attributes.position;
        for (let k = 0; k < pos.count; k += 3) low = Math.min(low, m.localToWorld(p.fromBufferAttribute(pos, k)).y);
      });
    }
  }
  if (process.env.SHOW) console.log('bury', eq, (low * 100).toFixed(1));
  assert.ok(low > -0.04, `${eq} ${seq.at(-1)[0]}: 끝이 땅속 ${(-low * 100).toFixed(0)}cm 로 들어감`);
}
// 14) 치마를 입고 앉으면 앞자락이 허벅지 위로 무릎까지만 덮는다 (villager.js SKIRT_FRONT: 허리 위로 뒤집히면 속이 들여다보이고, 롱치마가 무릎을 한참 지나면 널빤지 같다)
for (const bottomStyle of [null, 'long']) {
  if (only && !only.includes('sit')) break;
  const v = createVillager({ bottom: 'skirt', bottomSet: true, bottomStyle }, { texScale: 0.05, hairSegs: 24 });
  let t = 0, reach = 0;
  const p = P3();
  v.setAction('sit');
  for (let i = 0; i < 60; i++) v.update(t += 1 / 60, 1 / 60);
  v.root.updateMatrixWorld(true);
  v.root.traverse((m) => {
    if (m.name !== '치마') return;
    for (let k = 0; k < m.geometry.attributes.position.count; k++) reach = Math.max(reach, m.localToWorld(m.getVertexPosition(k, p)).z);
  });
  if (process.env.SHOW) console.log('skirt', bottomStyle, (reach * 100).toFixed(1));
  assert.ok(reach > 0.15 && reach < 0.23, `치마 ${bottomStyle ?? ''} 앞자락이 앞으로 ${(reach * 100).toFixed(0)}cm`);
}
// 16) 앉으면 옷 옆으로 나오는 허벅지는 옷 색 천에 싸여 있다 (villager.js '허벅지천': 살·바지 색이 보이면 옷에 구멍이 난 것 같다)
for (const look of [{ outfit: 'dress' }, { outfit: 'raincoat' }]) {
  if (only && !only.includes('sit')) break;
  const v = createVillager(look, { texScale: 0.05, hairSegs: 24, segScale: 0.5 });
  let t = 0;
  v.setAction('sit');
  for (let i = 0; i < 60; i++) v.update(t += 1 / 60, 1 / 60);
  v.root.updateMatrixWorld(true);
  const p = P3(), seen = {};
  const parts = [];
  v.root.traverse((m) => { // 지금 자세로 굳힌 복사본 (휘는 메시는 광선이 느리다)
    if (!m.isMesh || m.userData.isOutline || !/^(상의|치마|다리|다리뿌리|바지통|바지엉덩이|바지허리|허벅지천)$/.test(m.name)) return;
    const a = new Float32Array(m.geometry.attributes.position.count * 3);
    for (let k = 0; k * 3 < a.length; k++) m.localToWorld(m.getVertexPosition(k, p)).toArray(a, k * 3);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)).setIndex(m.geometry.index);
    const c = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    c.name = m.name;
    parts.push(c);
  });
  const hip = v.rig.hipL.getWorldPosition(P3()), ray = new THREE.Raycaster();
  for (let y = -0.03; y <= 0.05; y += 0.01) for (let z = -0.04; z <= 0.07; z += 0.01) { // 옆에서 엉덩이 둘레를 들여다본다
    ray.set(p.set(0.5, hip.y + y, hip.z + z), new THREE.Vector3(-1, 0, 0));
    const n = ray.intersectObjects(parts, false)[0]?.object.name;
    if (n) seen[n] = (seen[n] ?? 0) + 1;
  }
  if (process.env.SHOW) console.log('thigh', look.outfit, seen);
  const bad = Object.entries(seen).filter(([n]) => /^(다리|바지)/.test(n)).reduce((s, [, c]) => s + c, 0);
  assert.ok(bad <= 3, `${look.outfit} 앉기: 옷 옆으로 허벅지가 ${bad}곳 드러남`);
}
// 15) 긴 머리 자락이 등·가방 속에 묻히지 않는다 (villager.js curtainBone): 상체에서 본 자락의 가장 깊은 곳이 등(-9cm)·가방 뒷면(-15cm)보다 바깥
for (const [bag, a, line] of [[false, 'crouch', -0.08], [true, 'idle', -0.14], [true, 'run', -0.14], [true, 'crouch', -0.14]]) {
  if (only && !only.includes(a)) continue;
  const v = createVillager({ hair: 'long', backpack: bag }, { texScale: 0.05, hairSegs: 240 });
  let t = 0, z = -Infinity;
  const p = P3();
  v.setAction(a);
  for (let i = 0; i < 60; i++) v.update(t += 1 / 60, 1 / 60);
  v.root.updateMatrixWorld(true);
  v.root.traverse((m) => {
    if (m.name !== '긴 머리') return;
    for (let k = 0; k < m.geometry.attributes.position.count; k++) {
      v.rig.spine.worldToLocal(m.localToWorld(m.getVertexPosition(k, p)));
      if (Math.abs(p.x) < 0.05 && p.y > 0.08 && p.y < 0.2 && p.z < 0.02) z = Math.max(z, p.z);
    }
  });
  if (process.env.SHOW) console.log('curtain', bag, a, (z * 100).toFixed(1));
  assert.ok(z < line, `긴 머리${bag ? '+가방' : ''} ${a}: 자락이 몸 뒤 ${(-z * 100).toFixed(1)}cm 까지만 나와 묻힘`);
}
// 17) 부츠 목은 무릎·발목을 굽혀도 다리를 감싼 채 따라간다 (villager.js 장화목·롱부츠목·shin: 발에 굳어 있으면 종아리가 뚫고 나온다)
for (const shoeStyle of ['rain', 'longboots', 'boots', 'chelsea', 'rainshort']) {
  const v = createVillager({ shoes: '#f2d04b', shoeStyle }, { texScale: 0.05, hairSegs: 24, segScale: 0.5 });
  v.root.updateMatrixWorld(true);
  const pts = (re) => {
    const out = [];
    v.root.traverse((m) => {
      if (!m.isMesh || m.userData.isOutline || !re.test(m.name)) return;
      for (let k = 0; k < m.geometry.attributes.position.count; k++) out.push(() => m.localToWorld(m.getVertexPosition(k, P3())));
    });
    return out;
  };
  const legs = pts(/^다리$/).map((f) => [f, f()]);
  const foot = v.rig.footL.getWorldPosition(P3()).y;
  const pairs = pts(/^(신발목|장화목|롱부츠목)$/).filter((f) => f().y > foot + 0.024).map((f) => { // 서 있을 때 가장 가까운 다리 점과 짝
    const a = f();
    const [g, b] = legs.reduce((m, l) => (l[1].distanceToSquared(a) < m[1].distanceToSquared(a) ? l : m));
    return [f, g, a.distanceTo(b)];
  });
  assert.ok(pairs.length > 20, `${shoeStyle}: 부츠 목을 못 찾음`);
  for (const action of ['run', 'swordSlam', 'crouch']) {
    if (only && !only.includes(action)) continue;
    let t = 0, worst = 0;
    v.setAction(action);
    for (let i = 1; i <= 60; i++) {
      v.update(t += 1 / 60, 1 / 60);
      if (i % 12) continue;
      v.root.updateMatrixWorld(true);
      for (const [f, g, d] of pairs) worst = Math.max(worst, f().distanceTo(g()) - d);
    }
    if (process.env.SHOW) console.log('boot', shoeStyle, action, (worst * 100).toFixed(1));
    assert.ok(worst < 0.02, `${shoeStyle} ${action}: 부츠 목이 다리에서 ${(worst * 100).toFixed(1)}cm 벗어남`);
  }
}
console.log('collision.check: ok');
