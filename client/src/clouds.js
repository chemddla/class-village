// 하늘 구름: 둥근 덩이를 겹겹이 뭉친 뭉게구름이 바람(WIND)을 따라 하늘을 천천히 흘러간다
// 빛·안개·땅 휘기를 쓰지 않고 맨 먼저(뒤 배경처럼) 그려 가볍다. 카메라 둘레 네모난 하늘에서 한쪽 끝으로 나가면 반대쪽 끝에서 다시 들어오고,
// 먼 가장자리(지평선 언저리)에서는 작게 사그라들었다 다시 피어나 바뀌는 게 눈에 띄지 않는다
// 빛을 계산하지 않는 대신, 덩이마다 위·햇빛 쪽은 하얗고 아래·안쪽은 푸른 그늘이 지게 꼭짓점 색으로 미리 칠해 둥글게 보인다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// half: 카메라 둘레 하늘 네모의 반 너비 · far: 이 거리부터 사그라들어 끝나는 거리 (카메라 far 150 안) · y: 높이 (카메라가 가장 높이 빠져도 그 위)
// sink: 멀수록 내려앉는 정도 (둥근 지평선처럼: 거리² 에 곱함). 머리 위 구름은 높고 먼 구름은 지평선 언저리에 걸린다
const CLOUD = { n: 32, shapes: 6, half: 130, far: [104, 128], y: [34, 60], sink: 0.0027 };
// 바람: 풀잎·나무가 휘는 쪽(materials.js WIND_GLSL 의 (1, 0.45))과 같은 쪽으로 · speed: 초당 m · gust: 바람이 세졌다 약해지는 정도
export const WIND = { x: 0.912, z: 0.41, speed: 0.6, gust: 0.3 };
export const windGust = (t) => 1 + WIND.gust * Math.sin(t * 0.07) * Math.sin(t * 0.023 + 1); // 천천히 세졌다 약해졌다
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
  // 덩이끼리 맞닿는 곳을 부드럽게 잇는다: 덩이마다 따로 칠하면 맞닿는 줄에서 한쪽은 밝고 한쪽은 어두워 끊겨 보인다
  // ① 틈 메우기: 여러 덩이를 매끈하게 합친 모양(부드러운 최소)만큼 맞닿은 골을 밖으로 부풀린다
  // ② 그늘 잇기: 표면 방향을 가까운 덩이들 방향과 섞어(가까울수록 많이), 경계 양쪽 색이 같아진다
  const K = 0.22, S = 0.07; // K: 골을 메우는 너비 · S: 방향을 섞는 거리
  const smin = (a, b) => { const h = Math.max(K - Math.abs(a - b), 0) / K; return Math.min(a, b) - h * h * K / 4; };
  const p = new THREE.Vector3(), d = new THREE.Vector3(), nv = new THREE.Vector3(), c = new THREE.Color();
  const parts = balls.map(([bx, by, bz, r], bi) => {
    const g = new THREE.IcosahedronGeometry(r, r > 0.75 ? 3 : 2); // 테두리가 각지지 않게
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      d.set(pos.getX(i), pos.getY(i), pos.getZ(i)).divideScalar(r);
      const k = 1 + bump(d.x * 2 + bx, d.y * 2 + by, d.z * 2 + bz) * 0.07;
      p.set(bx, by, bz).addScaledVector(d, r * k);
      let near = Infinity, other = Infinity, blend = Infinity;
      nv.set(0, 0, 0);
      for (let j = 0; j < balls.length; j++) {
        const [cx, cy, cz, cr] = balls[j];
        d.set(p.x - cx, p.y - cy, p.z - cz);
        const len = d.length() || 1;
        const dist = len - cr; // 이 덩이 겉면까지 거리 (안이면 -)
        near = Math.min(near, dist);
        if (j !== bi) other = Math.min(other, dist);
        blend = blend === Infinity ? dist : smin(blend, dist);
        nv.addScaledVector(d, Math.exp(-Math.max(dist, 0) / S) / len);
      }
      nv.normalize();
      if (other > -0.03) p.addScaledVector(nv, near - blend); // 다른 덩이 속에 묻힌 꼭짓점은 그대로 (안 보인다)
      if (p.y < FLOOR) { p.y = FLOOR + (p.y - FLOOR) * 0.2; nv.y = Math.min(nv.y, -0.6); nv.normalize(); } // 밑면: 납작하고 그늘
      pos.setXYZ(i, p.x, p.y, p.z);
      nor.setXYZ(i, nv.x, nv.y, nv.z);
      // 밝기: 햇빛을 감싸듯 받는 정도(둥글게) + 구름 안 높이(위일수록 밝게)
      const lam = (nv.dot(LIGHT) + 0.5) / 1.5;
      const h = THREE.MathUtils.clamp(p.y / top, 0, 1);
      const t = THREE.MathUtils.smoothstep(lam * 0.55 + h * 0.6 - 0.05, 0, 1);
      if (t < 0.5) c.lerpColors(UNDER, MID, t * 2); else c.lerpColors(MID, TOP, t * 2 - 1);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    // 다른 덩이 속에 세 꼭짓점이 다 묻힌 면은 빼기 (빛 없이 그려 속면도 다 그렸다: 구름이 광장 장면 삼각형의 15%).
    // 묻힘: 그 덩이 반지름 0.9 안(울퉁불퉁 0.93 · 면이 둥근 겉보다 안으로 처지는 것까지 여유) + 밑면 FLOOR 위(그 아래는 납작하게 눌려 덩이가 줄었다). 공 안은 볼록해 면째 속에 든다
    const buried = (i) => pos.getY(i) > FLOOR && balls.some(([cx, cy, cz, cr], j) => j !== bi && Math.hypot(pos.getX(i) - cx, pos.getY(i) - cy, pos.getZ(i) - cz) < cr * 0.9);
    const keep = [];
    for (let i = 0; i < pos.count; i += 3) if (!(buried(i) && buried(i + 1) && buried(i + 2))) keep.push(i, i + 1, i + 2); // 번호 없는 도형: 세 꼭짓점씩 한 면
    for (const k of Object.keys(g.attributes)) {
      const a = g.attributes[k], n = a.itemSize, out = new Float32Array(keep.length * n);
      keep.forEach((v, t) => { for (let e = 0; e < n; e++) out[t * n + e] = a.array[v * n + e]; });
      g.setAttribute(k, new THREE.BufferAttribute(out, n));
    }
    return g;
  });
  return mergeGeometries(parts);
}

export function createClouds(scene) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  // 모양 몇 가지를 여러 번 쓴다 (모양마다 한 번에 그리기). 낮은 것부터 높이 솟은 것까지
  const meshes = Array.from({ length: CLOUD.shapes }, (_, k) => {
    const g = cumulusGeometry(seq(k * 13 + 1), { tall: k / (CLOUD.shapes - 1) });
    g.deleteAttribute('normal');
    const mesh = new THREE.InstancedMesh(g, mat, Math.ceil((CLOUD.n - k) / CLOUD.shapes));
    mesh.renderOrder = -10; // 하늘 바로 위: 다른 것보다 먼저 그려 뒤에 깔린다 (깊이는 써서 밤하늘 별이 구름 뒤에 가린다)
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  const H = CLOUD.half;
  const clouds = [];
  for (let i = 0; i < CLOUD.n; i++) {
    const flat = rnd(i + 20) < 0.3; // 셋 중 하나쯤은 길고 납작한 구름
    const s = (0.75 + rnd(i + 70) * 0.75) * 6;
    clouds.push({
      x: (rnd(i + 40) - 0.5) * 2 * H, z: (rnd(i + 50) - 0.5) * 2 * H, // 세상 기준 자리 (바람에 밀려 간다)
      y: THREE.MathUtils.lerp(CLOUD.y[0], CLOUD.y[1], rnd(i + 90)),
      sx: s * (flat ? 1.5 : 1), sy: s * (flat ? 0.5 : 0.85), sz: s,
      rot: rnd(i + 60) * Math.PI * 2,
      pace: 0.8 + rnd(i + 80) * 0.4, // 높이마다 바람이 조금씩 달라 서로 앞서거니 뒤서거니
      mesh: meshes[i % CLOUD.shapes],
    });
  }
  for (const c of clouds) { // 화면 안인지 볼 공의 반지름
    const g = c.mesh.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    c.r = (g.boundingSphere.radius + g.boundingSphere.center.length()) * Math.max(c.sx, c.sy, c.sz);
  }
  const frustum = new THREE.Frustum(), vp = new THREE.Matrix4(), ball = new THREE.Sphere();
  const o = new THREE.Object3D();
  const wrap = (v) => ((v + H) % (2 * H) + 2 * H) % (2 * H) - H; // 카메라 기준 -H ~ H 로
  let last = null;
  return {
    material: mat, // 날씨·하루 시간에 따라 색을 바꾼다 (client/src/weather.js)
    // 매 장면: 바람에 밀려 흘러가고, 카메라 둘레 하늘 네모 안으로 감아 넣는다
    // 화면 안에 든 구름만 앞에서부터 채워 그린다 (mesh.count): 평소 시점(내려다보기)에는 하늘이 안 보여 모두 화면 밖인데 늘 그렸다
    // show: false 면 (건물 안) 구름을 그리지 않는다. 시간은 흘려 두어 밖에 나왔을 때 구름이 한꺼번에 밀려가지 않게
    update(t, camera, show = true) {
      if (!show) { for (const mesh of meshes) mesh.visible = false; last = t; return; }
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const mesh of meshes) mesh.count = 0;
      const dt = last === null ? 0 : Math.min(0.5, Math.max(0, t - last));
      last = t;
      const v = WIND.speed * windGust(t) * dt;
      const cx = camera.position.x, cz = camera.position.z;
      for (const c of clouds) {
        c.x += WIND.x * v * c.pace;
        c.z += WIND.z * v * c.pace;
        const rx = wrap(c.x - cx), rz = wrap(c.z - cz);
        const dist = Math.hypot(rx, rz);
        const k = 1 - THREE.MathUtils.smoothstep(dist, CLOUD.far[0], CLOUD.far[1]); // 먼 가장자리에서 사그라듦
        o.position.set(cx + rx, c.y - dist * dist * CLOUD.sink, cz + rz);
        ball.center.copy(o.position);
        ball.radius = c.r * k;
        if (k <= 0 || !frustum.intersectsSphere(ball)) continue;
        o.rotation.y = c.rot;
        o.scale.set(c.sx * k + 1e-4, c.sy * k + 1e-4, c.sz * k + 1e-4);
        o.updateMatrix();
        c.mesh.setMatrixAt(c.mesh.count++, o.matrix);
      }
      for (const mesh of meshes) {
        mesh.visible = mesh.count > 0; // 하나도 없으면 그리기 자체를 건너뛴다
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
