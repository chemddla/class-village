// 대결장 1인칭: 화면 아래 가운데에 옆으로 눕혀 든 나무 활 (활대가 좌우로 길게, 손·팔은 그리지 않는다).
// 메긴 화살은 보는 방향 그대로 화면 아래에서 조준점 쪽으로 뻗는다. 쏘면 그 화살 자리에서 화살이 조준점으로 날아가고,
// 시위가 튕기며 활이 살짝 들렸다가, 곧 새 화살이 메겨져 시위가 다시 당겨진다
// 활 모형은 손에 드는 것과 같은 것 (equipment.js bow): 활대는 +Y, 화살은 +Z 로 나가고 시위는 -Z 쪽
import * as THREE from 'three';
import { makeEquipment, makeArrow } from './villager/equipment.js';
import { syncToon } from './villager/toon.js';

// 자리는 모두 카메라 기준 (m, -z 가 앞)
// at: 활 줌통 자리 (아래 가운데) · roll: 활 기울기 (-π/2 이면 활대가 좌우로 눕는다) · scale: 활 크기
// anchorZ: 다 당긴 시위 자리 (줌통 바로 뒤, 보는 방향 그대로)
// reload: 쏜 뒤 새 화살이 메겨지는 초 (FPS.gap 0.15 안) · kick: 쏠 때 활이 밀리는 거리 · bob: 걸을 때 흔들림
const VIEW = { at: [0, -0.14, -0.42], roll: -Math.PI / 2 + 0.08, scale: 1.15, anchorZ: -0.08, reload: 0.06, kick: 0.04, bob: 0.01 };

export function createFpsBow(scene, camera) {
  const holder = new THREE.Group(); // 매 장면 카메라 자리·방향을 그대로 따른다
  const sway = new THREE.Group(); // 걸음 흔들림 · 쏜 반동
  holder.add(sway);
  const grip = makeEquipment('bow'); // grip(): x 로 90° 눕힌 묶음 → 안쪽 활만 쓴다
  const bow = grip.children[0];
  grip.remove(bow);
  bow.rotation.set(0, Math.PI, VIEW.roll); // 화살(+Z)이 화면 안쪽(-Z)으로, 활대는 좌우로
  bow.scale.setScalar(VIEW.scale);
  sway.add(bow);
  const b = bow.userData.bow;
  b.arrow.removeFromParent(); // 메긴 화살은 아래 것을 쓴다
  // 줌통 감개 (가죽 띠)
  bow.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 12), new THREE.MeshStandardMaterial({ color: 0xe0a93a, roughness: 0.7 })));
  // 메긴 화살: 날아가는 화살과 같은 모형 (대 · 촉 · 하얀 깃 두 장, 꼬리가 원점이고 +Z 로 뻗음). 길이는 그대로
  const arrow = makeArrow();
  // 촉: 뒤에서 보면 원뿔은 동그라미로만 보여서, 납작한 마름모 촉 두 장을 열십자로 (어느 쪽에서 봐도 촉 모양)
  const cone = arrow.getObjectByName('화살촉');
  const tipShape = new THREE.Shape([[0, 0.05], [0.017, 0.004], [0.006, -0.006], [-0.006, -0.006], [-0.017, 0.004]].map(([x, y]) => new THREE.Vector2(x, y)));
  const tipGeo = new THREE.ShapeGeometry(tipShape).rotateX(Math.PI / 2);
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xb9c3cd, metalness: 0.4, roughness: 0.35, side: THREE.DoubleSide, emissive: 0x3a4048 });
  for (const r of [0, Math.PI / 2]) {
    const t = new THREE.Mesh(tipGeo, tipMat);
    t.position.z = cone.position.z - 0.02;
    t.rotation.z = r;
    arrow.add(t);
  }
  cone.removeFromParent();
  syncToon(holder, true, 0.65);
  bow.add(arrow); // 윤곽선을 붙이지 않는다 (눈앞이라 굵은 검은 테두리로 보인다)
  holder.visible = false;
  scene.add(holder);

  let since = Infinity; // 쏜 뒤 흐른 초
  let walk = 0;
  const nock = new THREE.Vector3();
  const pos = b.string.geometry.attributes.position;
  const v = new THREE.Vector3();
  return {
    // 쏘는 순간: 메긴 화살 꽁무니(시위에 걸린 곳) 자리 (세상 좌표). 날아가는 화살이 이 자리에서 그대로 앞으로 나간다
    tail: (out = new THREE.Vector3()) => arrow.getWorldPosition(out),
    shot() { since = 0; },
    // on: 1인칭인지 · moving: 걷는 중 · ready: 화살이 남았는지 · draw: 꾹 눌러 당긴 정도 0~1
    update(dt, { on, moving, ready, draw = 0 }) {
      holder.visible = on;
      if (!on) return;
      holder.position.copy(camera.position);
      holder.quaternion.copy(camera.quaternion);
      since += dt;
      walk += moving ? dt * 9 : 0;
      // 반동: 쏘면 뒤로 밀리고 앞이 들렸다 돌아온다 · 걸으면 살랑 · 화살이 없으면 조금 내린다
      const kick = since < 2 ? Math.exp(-14 * since) : 0;
      const bx = Math.sin(walk) * VIEW.bob;
      const by = Math.abs(Math.cos(walk)) * VIEW.bob - (ready ? 0 : 0.03);
      sway.position.set(VIEW.at[0] + bx, VIEW.at[1] + by, VIEW.at[2] + kick * VIEW.kick);
      sway.rotation.set(kick * 0.2, 0, 0);
      holder.updateMatrixWorld(true);

      // 시위: 평소에는 놓은 채 화살만 메겨 두고, 꾹 누르는 동안(draw) 줌통 바로 뒤까지 당긴다. 쏜 순간 튕겨 부르르 떤다
      const t0 = VIEW.reload;
      const restH = holder.worldToLocal(bow.localToWorld(v.copy(b.rest))); // 시위 가운데 (카메라 기준)
      const anchor = bow.worldToLocal(holder.localToWorld(restH.setZ(VIEW.anchorZ))); // 다 당긴 자리 (활 모형 기준)
      nock.copy(b.rest).lerp(anchor, ready ? draw : 0);
      if (since < 0.5) nock.z += 0.03 * Math.exp(-8 * since) * Math.sin(since * 70); // 튕긴 떨림
      pos.setXYZ(1, nock.x, nock.y, nock.z);
      pos.needsUpdate = true;
      // 메긴 화살: 시위에 꽁무니를 걸고, 시위를 당기는 만큼 통째로 뒤로 온다
      // 쏘면 감추고 (날아가는 화살이 이 자리에서 이어 나간다) VIEW.reload 초 뒤 새 화살이 걸린다
      arrow.visible = ready && since >= t0;
      arrow.position.copy(nock);
      arrow.lookAt(bow.localToWorld(v.copy(b.rest).setZ(b.rest.z + 1)));
    },
  };
}
