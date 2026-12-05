// 길 안내 (튜토리얼·퀘스트 창에서 켜고 끈다): 지금 할 일이 있는 곳을 캐릭터 둘레 땅 위의 노란 화살표로 가리킨다
// 어디를 가리킬지는 main.js guideTarget() 이 정하고, 여기서는 화살표만 그린다
import * as THREE from 'three';

const RING = 1.25; // 캐릭터 가운데에서 화살표까지 (m)
const NEAR = 2.2; // 이보다 가까우면 다 왔으니 화살표를 숨긴다 (m)

// 납작한 화살표 모양 (+z 쪽을 가리킨다): 몸통 + 머리
function arrowShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.11, -0.32);
  s.lineTo(0.11, -0.32);
  s.lineTo(0.11, 0.02);
  s.lineTo(0.27, 0.02);
  s.lineTo(0, 0.36);
  s.lineTo(-0.27, 0.02);
  s.lineTo(-0.11, 0.02);
  s.closePath();
  return s;
}

export function createGuide(scene) {
  const geo = new THREE.ShapeGeometry(arrowShape());
  geo.rotateX(Math.PI / 2); // 땅에 눕힌다 (모양의 +y → 월드 +z). 앞면이 아래를 보게 되니 양면으로 그린다
  // 테두리: 조금 크게 진한 주황으로 깔아 풀밭·모래 위에서도 잘 보이게
  const edge = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xc77a00, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.9 }));
  edge.scale.setScalar(1.22);
  edge.renderOrder = 998;
  const body = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, depthTest: false, transparent: true }));
  body.position.y = 0.01;
  body.renderOrder = 999;
  const arrow = new THREE.Group();
  arrow.add(edge, body);
  arrow.visible = false;
  arrow.matrixAutoUpdate = true;
  scene.add(arrow);
  let t = 0;
  return {
    // me: 내 캐릭터 · target: { x, z } 또는 null · dt: 지난 초
    update(me, target, dt) {
      const dx = target ? target.x - me.x : 0;
      const dz = target ? target.z - me.z : 0;
      const d = Math.hypot(dx, dz);
      arrow.visible = !!target && d > NEAR;
      if (!arrow.visible) return;
      t += dt;
      const ux = dx / d;
      const uz = dz / d;
      const r = RING + Math.sin(t * 5) * 0.12; // 가리키는 쪽으로 콩콩 나아갔다 돌아온다
      arrow.position.set(me.x + ux * r, me.groundY + 0.12, me.z + uz * r);
      arrow.rotation.y = Math.atan2(ux, uz);
      body.material.opacity = edge.material.opacity = 0.75 + Math.sin(t * 5) * 0.2;
    },
    hide() { arrow.visible = false; },
  };
}
