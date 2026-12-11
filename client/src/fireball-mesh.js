// 화염 구체 모양: 파이어볼·플레임볼·불꽃 스태프 볼이 날아갈 때(arrows.js), 지팡이 끝에 모일 때(villager/equipment.js) 함께 쓴다
import * as THREE from 'three';

// 파이어볼·플레임볼: 뒤로 불꽃이 휘날리는 혜성 꼴 화염 구체 (+Z 가 날아가는 쪽, place 가 lookAt 으로 돌린다)
//  작은 노란 심 → 주황 불덩이 → 둘레에서 뒤로 휘어 뻗는 불꽃 혀 여섯 갈래(빙글 돌며 하나씩 길이가 일렁임) → 길게 끌리는 불꼬리 →
//  흐린 붉은 열기 껍질. 불씨 몇 알이 뒤로 흩날리며 사그라든다 (구체 안에서 돌려 쓰니 새로 만들지 않는다). 일렁임은 userData.animate
const glowMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }); // 빛을 더하지 않는다 (겹치면 노랗게 날아가서)
// 물방울 꼴 (앞은 둥글고 뒤로 가늘게 빠짐): 앞 반지름 r, 뒤로 len 만큼. 뾰족한 끝이 -Z (뒤)
const dropGeo = (r, len, seg = 10) => {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12; // 0 앞 끝 · 1 뒤 끝
    const y = -r + u * (r + len);
    const w = u < r / (r + len) ? Math.sqrt(Math.max(0, r * r - (y) ** 2)) : r * (1 - (y / len)) ** 1.6;
    pts.push(new THREE.Vector2(Math.max(0.0005, w), y));
  }
  return new THREE.LatheGeometry(pts, seg).rotateX(-Math.PI / 2);
};
const FB = {
  core: [new THREE.IcosahedronGeometry(0.058, 2), glowMat('#ffb347', 1)], // 겉껍질보다 나중에 그려 비쳐 보이게 (renderOrder)
  heart: [new THREE.SphereGeometry(0.12, 16, 12), glowMat('#ff7a1a', 0.75)],
  body: [dropGeo(0.15, 0.3), glowMat('#f2460e', 0.7)],
  tongue: dropGeo(0.055, 0.34, 14),
  tongueMats: [glowMat('#ff8a24', 0.8), glowMat('#ee4a10', 0.75), glowMat('#c8280a', 0.7)],
  tail: [dropGeo(0.11, 0.75), glowMat('#d8360c', 0.5)],
  heat: [new THREE.SphereGeometry(0.22, 16, 12), glowMat('#ff5a1a', 0.16)], // 붉은 열기 (진하면 하늘 위에서 잿빛으로 떠서 옅은 주황)
  ember: [new THREE.IcosahedronGeometry(0.022, 0), glowMat('#ff9a3a', 1)],
};
export const FIRE_PARTS = [FB.core, FB.heart, FB.heat]; // 화염 폭발(makeFireBurst)이 번쩍임·불덩이 모양으로 빌려 쓴다
export function makeFireball() {
  const g = new THREE.Group();
  const add = ([geo, m], parent = g) => { const o = new THREE.Mesh(geo, m); parent.add(o); return o; };
  const heat = add(FB.heat);
  const tail = add(FB.tail);
  const body = add(FB.body);
  const spin = new THREE.Group(); // 불꽃 혀가 날아가는 쪽을 축으로 빙글 돈다
  g.add(spin);
  const tongues = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const t = new THREE.Mesh(FB.tongue, FB.tongueMats[i % 3]);
    t.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.02);
    t.rotation.set(-Math.sin(a) * 0.45, Math.cos(a) * 0.45, 0); // 뒤로 뻗으며 바깥으로 벌어진다
    t.userData.ph = i * 1.7;
    spin.add(t);
    tongues.push(t);
  }
  add(FB.heart).renderOrder = 1;
  add(FB.core).renderOrder = 2; // 노란 심이 불덩이를 비쳐 보인다
  const embers = [];
  for (let i = 0; i < 7; i++) {
    const e = add(FB.ember);
    e.userData.life = i / 7; // 처음부터 고르게 흩어져 있게
    e.userData.v = new THREE.Vector3();
    embers.push(e);
  }
  const resetEmber = (e) => {
    const a = Math.random() * Math.PI * 2, r = 0.06 + Math.random() * 0.1;
    e.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.05);
    e.userData.v.set(Math.cos(a) * 0.25, Math.sin(a) * 0.25 + 0.15, -(1.2 + Math.random() * 1.2));
    e.userData.life = 0;
  };
  g.userData.animate = (t, dt) => {
    spin.rotation.z = t * 7;
    for (const o of tongues) {
      const ph = o.userData.ph;
      o.scale.set(1, 1, 0.75 + 0.45 * (0.5 + 0.5 * Math.sin(t * 31 + ph)) + 0.15 * Math.sin(t * 53 + ph * 2));
    }
    tail.scale.set(1 + 0.12 * Math.sin(t * 27), 1 + 0.12 * Math.sin(t * 23 + 1), 0.85 + 0.3 * (0.5 + 0.5 * Math.sin(t * 19)));
    body.scale.setScalar(1 + 0.06 * Math.sin(t * 41));
    heat.scale.setScalar(1 + 0.14 * Math.sin(t * 37) + 0.08 * Math.sin(t * 61));
    for (const e of embers) {
      const u = e.userData;
      u.life += dt * 2.2;
      if (u.life >= 1) resetEmber(e);
      e.position.addScaledVector(u.v, dt);
      e.scale.setScalar(Math.max(0.01, 1.3 * (1 - u.life)));
    }
  };
  return g;
}
