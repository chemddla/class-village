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
const { ACTIONS, createAnimator } = await import('./actions.js');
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
const DEEP = { fill: [76, 35], swordSlam: [26, 22], twinAir: [29, 16], twinGale: [32, 20], ninjaDive: [33, 20] };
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
console.log('collision.check: ok');
