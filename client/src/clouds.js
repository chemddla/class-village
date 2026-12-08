// 하늘 구름: 둥근 덩이를 겹겹이 뭉친 뭉게구름을 카메라 둘레 멀리 띄운다 (한 번에 그리는 메시 하나)
// 빛·안개·땅 휘기를 쓰지 않고 맨 먼저(뒤 배경처럼) 그려 가볍다. 카메라를 따라다녀 늘 지평선 위에 있고, 천천히 돌며 흘러간다
// 빛을 계산하지 않는 대신, 덩이마다 위·햇빛 쪽은 하얗고 아래·안쪽은 푸른 그늘이 지게 꼭짓점 색으로 미리 칠해 둥글게 보인다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const CLOUD = { n: 22, r: [112, 128], y: [28, 60], spin: 0.004 }; // r: 카메라에서 떨어진 거리 (카메라 far 150 안) · spin: 도는 빠르기 (rad/초)
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const seq = (seed) => { let s = seed; return () => rnd((s += 1.37)); }; // 씨앗에서 이어지는 난수

// 구름 색 세 단계: 햇빛 받는 꼭대기 → 가운데 → 밑 그늘 (날씨·하루 시간 색은 재질 색으로 곱해진다)
const TOP = new THREE.Color(0xffffff), MID = new THREE.Color(0xeef2f9), UNDER = new THREE.Color(0xbfcde4);
const LIGHT = new THREE.Vector3(0.35, 1, -0.45).normalize(); // 위에서, 살짝 앞(보는 쪽)·옆에서 비추는 해
const FLOOR = 0.08; // 이보다 아래는 납작하게 눌러 밑면이 평평한 뭉게구름이 된다

// 덩이 표면을 살짝 울퉁불퉁하게 (같은 자리 꼭짓점은 같은 값이라 틈이 벌어지지 않는다)
const bump = (x, y, z) => Math.sin(x * 5.1 + y * 2.3) * Math.sin(y * 4.7 - z * 3.9) * Math.sin(z * 4.3 + x * 2.9);

// 뭉게구름 하나 (폭 약 5, 밑면 y≈0, 긴 쪽이 x). tall: 0 납작 ~ 1 높이 솟음
// 아랫줄 덩이 몇 개 + 가운데 위로 솟은 덩이 + 앞뒤로 삐져나온 작은 덩이. 하늘 구름·마을 구름이 함께 쓴다
export function cumulusGeometry(rand, { tall = 0.5 } = {}) {
  const balls = []; // [x, y, z, r]
  const n = 4 + Math.floor(rand() * 3);
  const W = (n - 1) * (0.68 + rand() * 0.18); // 이웃 덩이끼리 늘 겹치게: 끝 덩이가 떨어져 떠 보이지 않도록
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) - 0.5;
    const r = (0.62 + rand() * 0.25) * (1 - Math.abs(u * 2) ** 1.5 * 0.4); // 가운데가 크고 양 끝이 작게
    balls.push([u * W + (rand() - 0.5) * 0.25, r * 0.3, (rand() - 0.5) * 0.6, r]);
  }
  const m = 2 + Math.floor(rand() * (1.5 + tall * 2.5));
  for (let i = 0; i < m; i++) { // 위로 솟은 덩이: 가운데쯤에 크고 작은 것이 몰려 뭉게뭉게 (하나만 크면 버섯처럼 보인다)
    const u = m === 1 ? 0 : i / (m - 1) - 0.5;
    const r = (0.42 + rand() * 0.22 + tall * 0.18) * (1 - Math.abs(u) * 0.5);
    balls.push([u * W * 0.45 + (rand() - 0.5) * 0.3, 0.4 + rand() * 0.25 + tall * 0.4 * (1 - Math.abs(u)), (rand() - 0.5) * 0.5, r]);
  }
  for (const side of [-1, 1]) { // 앞뒤 작은 덩이: 옆에서 봐도 두께가 있게
    const r = 0.32 + rand() * 0.2;
    balls.push([(rand() - 0.5) * W * 0.6, r * 0.25, side * (0.35 + rand() * 0.2), r]);
  }
  const top = Math.max(...balls.map(([, y, , r]) => y + r));
  const parts = balls.map(([bx, by, bz, r]) => {
    const g = new THREE.IcosahedronGeometry(r, r > 0.55 ? 2 : 1);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const nv = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      nv.set(pos.getX(i), pos.getY(i), pos.getZ(i)).divideScalar(r);
      const k = 1 + bump(nv.x * 2 + bx, nv.y * 2 + by, nv.z * 2 + bz) * 0.07;
      let x = bx + nv.x * r * k, y = by + nv.y * r * k, z = bz + nv.z * r * k;
      if (y < FLOOR) { y = FLOOR + (y - FLOOR) * 0.2; nv.y = Math.min(nv.y, -0.6); nv.normalize(); } // 밑면: 납작하고 그늘
      pos.setXYZ(i, x, y, z);
      nor.setXYZ(i, nv.x, nv.y, nv.z);
      // 밝기: 햇빛을 감싸듯 받는 정도(둥글게) + 구름 안 높이(위일수록 밝게)
      const lam = (nv.dot(LIGHT) + 0.5) / 1.5;
      const h = THREE.MathUtils.clamp(y / top, 0, 1);
      const t = THREE.MathUtils.smoothstep(lam * 0.6 + h * 0.55 - 0.05, 0, 1);
      if (t < 0.5) c.lerpColors(UNDER, MID, t * 2); else c.lerpColors(MID, TOP, t * 2 - 1);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    return g;
  });
  return mergeGeometries(parts);
}

export function createClouds(scene) {
  const all = [];
  for (let i = 0; i < CLOUD.n; i++) {
    const a = ((i + rnd(i + 40) * 0.8) / CLOUD.n) * Math.PI * 2; // 고르지 않게: 몰린 곳도 빈 곳도 있게
    const flat = rnd(i + 20) < 0.3; // 셋 중 하나쯤은 길고 납작한 구름
    const g = cumulusGeometry(seq(i * 13 + 1), { tall: flat ? 0 : rnd(i + 30) });
    const s = (0.75 + rnd(i + 70) * 0.75) * 6;
    g.scale(s * (flat ? 1.5 : 1), s * (flat ? 0.5 : 0.85), s);
    g.rotateY(a); // 긴 쪽이 둘레를 따라, 앞(-z)이 카메라 쪽
    const r = THREE.MathUtils.lerp(CLOUD.r[0], CLOUD.r[1], rnd(i + 50));
    g.translate(Math.sin(a) * r, THREE.MathUtils.lerp(CLOUD.y[0], CLOUD.y[1], rnd(i + 90)), Math.cos(a) * r);
    g.deleteAttribute('normal');
    all.push(g);
  }
  // 깊이를 써서 구름 안 덩이끼리 앞뒤가 맞게 겹치고, 밤하늘 별(먼저 그림)은 구름 뒤에 가린다
  const mesh = new THREE.Mesh(mergeGeometries(all), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  mesh.renderOrder = -10; // 하늘 바로 위: 다른 것보다 먼저 그려 뒤에 깔린다
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    material: mesh.material, // 날씨·하루 시간에 따라 색을 바꾼다 (client/src/weather.js)
    // 매 장면: 카메라를 따라가고 천천히 돈다 (장면은 자리를 스스로 계산하지 않으므로 여기서)
    update(t, camera) {
      mesh.position.set(camera.position.x, 0, camera.position.z);
      mesh.rotation.y = t * CLOUD.spin;
      mesh.updateMatrixWorld(true);
    },
  };
}
