// 하늘 구름: 둥근 덩이 몇 개를 뭉친 낮은 다각형 구름을 카메라 둘레 멀리 띄운다 (한 번에 그리는 메시 하나 · 약 2천 삼각형)
// 빛·안개·땅 휘기를 쓰지 않고 맨 먼저(뒤 배경처럼) 그려 가볍다. 카메라를 따라다녀 늘 지평선 위에 있고, 천천히 돌며 흘러간다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const CLOUD = { n: 18, r: 125, y: [30, 58], spin: 0.004 }; // r: 카메라에서 떨어진 거리 (카메라 far 150 안) · spin: 도는 빠르기 (rad/초)
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// 구름 하나: 가운데가 크고 양옆이 작은 덩이 4~6개 (위는 하얗고 아래는 살짝 푸른 그늘)
function puff(seed) {
  const parts = [];
  const n = 4 + Math.floor(rnd(seed) * 3);
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1) - 0.5;
    const r = 4.5 * (1 - Math.abs(u) * 0.9) * (0.8 + rnd(seed + i) * 0.4);
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.translate(u * 16 + (rnd(seed + i + 9) - 0.5) * 3, r * 0.35, (rnd(seed + i + 5) - 0.5) * 5);
    parts.push(g);
  }
  const g = mergeGeometries(parts);
  g.scale(1, 0.6, 1);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0xffffff);
  const under = new THREE.Color(0xd5e3f3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    c.lerpColors(under, top, THREE.MathUtils.smoothstep(pos.getY(i), -0.5, 2.5));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  return g;
}

export function createClouds(scene) {
  const all = [];
  for (let i = 0; i < CLOUD.n; i++) {
    const a = (i / CLOUD.n) * Math.PI * 2 + rnd(i + 40) * 0.25;
    const g = puff(i * 13 + 1);
    const s = 0.8 + rnd(i + 70) * 0.6;
    g.scale(s, s, s);
    g.rotateY(-a + Math.PI / 2); // 긴 쪽이 둘레를 따라
    g.translate(Math.sin(a) * CLOUD.r, THREE.MathUtils.lerp(CLOUD.y[0], CLOUD.y[1], rnd(i + 90)), Math.cos(a) * CLOUD.r);
    all.push(g);
  }
  const mesh = new THREE.Mesh(mergeGeometries(all), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: true, depthTest: false })); // 깊이는 남겨 밤하늘 별이 구름 뒤에 가린다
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
