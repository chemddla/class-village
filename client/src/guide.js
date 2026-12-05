// 길 안내 (튜토리얼·퀘스트 창에서 켜고 끈다): 지금 할 일이 있는 곳을 캐릭터 둘레 땅 위의 노란 화살표로 가리킨다
// 어디를 가리킬지는 main.js guideTarget() 이 정하고, 여기서는 화살표만 그린다
// 생김새: 모서리가 모두 둥근 통통한 노란 화살표 · 뒤로 콩콩 발자국 점 셋. 통통 튀며 앞으로 나아간다
import * as THREE from 'three';

const RING = 1.6; // 캐릭터 가운데에서 화살표까지 (m)
const SIZE = 1.7; // 화살표 크기 배수 (모양은 1m 안쪽으로 그렸다)
const NEAR = 2.2; // 이보다 가까우면 다 왔으니 화살표를 숨긴다 (m)

// 둥근 화살표 모양 (+y 쪽을 가리킨다, 가운데가 원점 근처): 꼭짓점마다 둥글기(r)만큼 깎아 곡선으로 잇는다
// [x, y, 둥글기] · 머리 끝과 양옆은 크게, 몸통과 머리가 만나는 안쪽 모서리도 부드럽게
const ARROW_PTS = [
  [0, 0.36, 0.1], // 머리 끝
  [0.3, 0.02, 0.07], // 머리 오른쪽 끝
  [0.13, 0.02, 0.05], // 오른쪽 목 (안쪽 모서리)
  [0.13, -0.28, 0.08], // 꼬리 오른쪽
  [-0.13, -0.28, 0.08], // 꼬리 왼쪽
  [-0.13, 0.02, 0.05], // 왼쪽 목
  [-0.3, 0.02, 0.07], // 머리 왼쪽 끝
];
function arrowShape(pts = ARROW_PTS) {
  const s = new THREE.Shape();
  const n = pts.length;
  // 꼭짓점 p 에서 q 쪽으로 d 만큼 간 자리
  const toward = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const k = Math.min(d, l / 2) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
  pts.forEach((p, i) => {
    const a = toward(p, pts[(i + n - 1) % n], p[2]);
    const b = toward(p, pts[(i + 1) % n], p[2]);
    if (i === 0) s.moveTo(a[0], a[1]);
    else s.lineTo(a[0], a[1]);
    s.quadraticCurveTo(p[0], p[1], b[0], b[1]);
  });
  s.closePath();
  return s;
}
// 땅에 눕힌 원판 (발자국)
function disc(r, color, y, opacity = 1) {
  const g = new THREE.CircleGeometry(r, 20);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity }));
  m.position.y = y;
  return m;
}
// 땅에 눕힌다 (모양의 +y → 월드 +z). 앞면이 아래를 보게 되니 양면으로 그린다
function flat(shape, color, y, order) {
  const g = new THREE.ShapeGeometry(shape, 12);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true }));
  m.position.y = y;
  m.renderOrder = order;
  return m;
}

export function createGuide(scene) {
  const shape = arrowShape();
  const hop = new THREE.Group(); // 통통 튀고 찌그러지는 몸
  const shadow = flat(shape, 0x000000, 0, 996); // 땅에 깔린 그림자 (튀어 오르면 작아진다)
  shadow.material.opacity = 0.18;
  const body = flat(shape, 0xffc93c, 0.01, 998);
  hop.add(body);
  const arrow = new THREE.Group();
  arrow.add(shadow, hop);
  // 뒤로 콩콩 발자국 점 셋 (멀어질수록 작고 흐리게)
  const dots = [0, 1, 2].map((i) => { const d = disc(0.07 - i * 0.015, 0xffc93c, 0.01, 0.8 - i * 0.22); d.renderOrder = 997; arrow.add(d); return d; });
  arrow.scale.setScalar(SIZE);
  arrow.visible = false;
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
      const ph = (t * 2.2) % 1; // 한 번 콩 뛰는 데 0.45초쯤
      const up = Math.sin(ph * Math.PI); // 0 → 1 → 0
      const r = RING + up * 0.1; // 뛸 때 앞으로 조금 나아간다
      arrow.position.set(me.x + ux * r, me.groundY + 0.06, me.z + uz * r);
      arrow.rotation.y = Math.atan2(ux, uz);
      hop.position.y = up * 0.25;
      // 땅에 닿을 때 납작 · 뛰어오르면 길쭉
      const squash = ph < 0.12 || ph > 0.88 ? 0.86 : 1 + up * 0.08;
      hop.scale.set(1 / Math.sqrt(squash), 1, squash);
      hop.rotation.y = Math.sin(t * 3) * 0.12; // 고개를 살랑살랑
      shadow.scale.setScalar(1 - up * 0.25);
      // 발자국 점: 화살표 뒤로 차례차례 깜빡이며 따라온다
      dots.forEach((m, i) => {
        m.position.z = -0.42 - i * 0.2;
        m.material.opacity = (0.8 - i * 0.22) * (0.6 + 0.4 * Math.sin(t * 6 - i * 1.2));
      });
    },
    hide() { arrow.visible = false; },
  };
}
