// 애로우붐의 폭약 (사냥꾼 Lv 40): 붉은 막대 셋을 끈으로 묶은 작은 다발과 심지
// 손에 든 것·화살에 매단 것 모두 이 모형 (villager.js 가 holdCharge 를 매 장면 부른다). 터지는 것은 arrow-boom.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
let G = null, M = null;
// 길이 0.05 (주민 크기). +Z 가 앞, 심지는 뒤로
export function makeCharge() {
  if (!G) {
    const sticks = [], R = 0.0088;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 2; sticks.push(new THREE.CylinderGeometry(R, R, 0.05, 12).rotateX(Math.PI / 2).translate(Math.cos(a) * R * 1.1, Math.sin(a) * R * 1.1, 0)); }
    G = {
      sticks: mergeGeometries(sticks),
      rope: mergeGeometries([-0.012, 0.012].map((z) => new THREE.TorusGeometry(0.0195, 0.0032, 6, 18).translate(0, 0, z))),
      fuse: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -0.024], [0, 0.008, -0.034], [0.004, 0.02, -0.036]].map((p) => new THREE.Vector3(...p))), 8, 0.0022, 6),
    };
    M = { sticks: std('#e0523c'), rope: std('#e8cf9c'), fuse: std('#6b5136') };
  }
  const g = new THREE.Group();
  g.name = '폭약';
  g.scale.setScalar(1.35);
  for (const k in G) { const m = new THREE.Mesh(G[k], M[k]); m.castShadow = true; g.add(m); }
  return g;
}
// 화살 하나에 매단다: 촉을 감싸게 (화살 길이 0.345. 더 뒤에 달면 끝까지 당겼을 때 활 쥔 손에 가려진다)
export function tieCharge(arrow) {
  const c = makeCharge();
  c.position.set(0, 0, 0.335);
  arrow.add(c);
  return c;
}
// 동작에 맞춰: fx.boomHand 오른손에 든 폭약 · fx.boomTip 메긴 화살에 매단 폭약
export function holdCharge(rig, fx) {
  if (fx.boomHand && !rig.handBoom) {
    rig.handBoom = makeCharge();
    rig.handBoom.position.set(0, -0.045, 0.012);
    rig.handBoom.rotation.y = Math.PI / 2;
    rig.rightSocket.add(rig.handBoom);
  }
  if (rig.handBoom) rig.handBoom.visible = !!fx.boomHand;
  if (!fx.boomTip && !rig.tipBoom) return;
  if (fx.boomTip && !rig.tipBoom?.parent?.parent) { // 활을 바꿔 들면 화살도 새것이라 다시 매단다
    const tip = rig.leftSocket.getObjectByName('화살촉');
    if (tip) rig.tipBoom = tieCharge(tip.parent);
  }
  if (rig.tipBoom) rig.tipBoom.visible = !!fx.boomTip;
}
// 심지가 있는 자리 (세상 좌표)
const F = new THREE.Vector3(0.004, 0.02, -0.036);
export const fuseAt = (charge, out) => charge.localToWorld(out.copy(F));
