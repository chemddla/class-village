// 하늘 시간·날씨 그리기: 서버가 알려 준 하루 자리(tod 0~1)와 날씨(wx)에 맞춰
// 하늘 그라데이션·안개·햇빛·하늘빛·구름 색을 바꾸고, 밤에는 별을 띄우고, 비·눈·벚꽃잎·낙엽을 내 둘레에 흩날린다
// 하루 순서: 새벽 → 낮 → 해질녘 → 밤 (shared/weather.js PHASES). 바뀔 때는 몇 초에 걸쳐 스르르 넘어간다
import * as THREE from 'three';

// 하루 시간마다 모습: 하늘 위·가운데·지평선 · 안개 · 하늘빛(위·땅) · 햇빛 색·세기 · 별
const LOOKS = {
  dawn: { top: '#7d8ccf', mid: '#e7a9c2', low: '#ffd9b8', fog: '#ecd0cc', hemi: '#ffe2d2', ground: '#a3b98a', hemiI: 1.15, sun: '#ffc39a', sunI: 1.1, star: 0.15 },
  day: { top: '#8fcfff', mid: '#c4e4fb', low: '#dcecf6', fog: '#dcecf6', hemi: '#fff6ec', ground: '#9cc98a', hemiI: 1.65, sun: '#fff3dc', sunI: 2.0, star: 0 },
  dusk: { top: '#5b62ad', mid: '#ee8c72', low: '#ffc27c', fog: '#f0b892', hemi: '#ffd4ae', ground: '#a7a777', hemiI: 1.2, sun: '#ff9d5c', sunI: 1.4, star: 0.1 },
  night: { top: '#0f1a3c', mid: '#1f2f5f', low: '#34426f', fog: '#24305a', hemi: '#8ea2ff', ground: '#2f4050', hemiI: 0.7, sun: '#a9bcff', sunI: 0.45, star: 1 },
};
// 한 바퀴(0~1) 위의 열쇠 자리: [자리, 모습]. 구간이 바뀌는 언저리에서 앞뒤 모습을 섞는다 (PHASES: 새벽 0~0.125 · 낮 ~0.625 · 해질녘 ~0.75 · 밤 ~1)
const KEYS = [[0, 'night'], [0.035, 'dawn'], [0.1, 'dawn'], [0.155, 'day'], [0.6, 'day'], [0.655, 'dusk'], [0.72, 'dusk'], [0.78, 'night'], [1, 'night']];
// 날씨가 하늘에 주는 것: 흐림(회색으로 섞는 정도) · 빛 줄임 · 안개 짙어짐
const OVERCAST = { clear: 0, rain: 0.45, snow: 0.3, petals: 0, leaves: 0.05 };
const GRAY = new THREE.Color('#9aa3ad');

const col = (h) => new THREE.Color(h);
const LOOK_C = Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, x]) => [n, typeof x === 'string' ? col(x) : x]))]));
const sm = (x) => x * x * (3 - 2 * x);
// 한 바퀴 자리 t 의 모습 (out 에 채움)
function lookAt(t, out) {
  t = ((t % 1) + 1) % 1;
  let i = 0;
  while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
  const [t0, a] = KEYS[i];
  const [t1, b] = KEYS[i + 1];
  const k = sm(Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
  const A = LOOK_C[a], B = LOOK_C[b];
  for (const n of Object.keys(A)) {
    if (A[n].isColor) (out[n] ??= new THREE.Color()).copy(A[n]).lerp(B[n], k);
    else out[n] = A[n] + (B[n] - A[n]) * k;
  }
  return out;
}

// ── 흩날리는 것 ──
const BOX = { r: 13, h: 12 }; // 내 둘레 이만큼 안에서 내린다 (m)
const rand = (a, b) => a + Math.random() * (b - a);
function roundDot() { // 눈송이: 가운데가 진한 동그라미
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// 꽃잎·잎 모양 (납작한 판): 꽃잎은 끝이 살짝 파인 둥근 잎, 낙엽은 뾰족한 잎
function leafGeometry(kind) {
  const s = new THREE.Shape();
  if (kind === 'petals') {
    s.moveTo(0, -0.06); s.bezierCurveTo(0.06, -0.04, 0.06, 0.04, 0.02, 0.06); s.lineTo(0, 0.045); s.lineTo(-0.02, 0.06); s.bezierCurveTo(-0.06, 0.04, -0.06, -0.04, 0, -0.06);
  } else {
    s.moveTo(0, -0.1); s.bezierCurveTo(0.08, -0.05, 0.08, 0.05, 0, 0.11); s.bezierCurveTo(-0.08, 0.05, -0.08, -0.05, 0, -0.1);
  }
  return new THREE.ShapeGeometry(s, 4);
}

function createFalling(scene) {
  // 비: 비스듬한 짧은 줄
  const RAIN_N = 1100;
  const rainPos = new Float32Array(RAIN_N * 6);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xa9c6e6, transparent: true, opacity: 0.85, depthWrite: false }));
  const rainP = Array.from({ length: RAIN_N }, () => [rand(-BOX.r, BOX.r), rand(0, BOX.h), rand(-BOX.r, BOX.r), rand(14, 19)]);
  // 눈: 둥근 점
  const SNOW_N = 900;
  const snowPos = new Float32Array(SNOW_N * 3);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.3, map: roundDot(), transparent: true, depthWrite: false, color: 0xffffff }));
  const snowP = Array.from({ length: SNOW_N }, () => [rand(-BOX.r, BOX.r), rand(0, BOX.h), rand(-BOX.r, BOX.r), rand(0.8, 1.5), rand(0, 6.28)]);
  // 벚꽃잎·낙엽: 빙글빙글 도는 작은 판
  const flakes = {};
  for (const [kind, n, colors] of [['petals', 520, [0xffc4d6, 0xffb0c8, 0xffd9e4, 0xfff0f4]], ['leaves', 420, [0xe0782f, 0xc9502c, 0xe9a93a, 0xb8743a, 0xd99a2b]]]) {
    const mesh = new THREE.InstancedMesh(leafGeometry(kind), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), n);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) mesh.setColorAt(i, c.set(colors[i % colors.length]));
    mesh.frustumCulled = false;
    const P = Array.from({ length: n }, () => ({ x: rand(-BOX.r, BOX.r), y: rand(0, BOX.h), z: rand(-BOX.r, BOX.r), v: rand(0.6, 1.1), ph: rand(0, 6.28), spin: rand(1.5, 4), s: rand(1.4, 2.3) }));
    flakes[kind] = { mesh, P, n };
  }
  for (const o of [rain, snow, flakes.petals.mesh, flakes.leaves.mesh]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 5; scene.add(o); }
  const amount = { rain: 0, snow: 0, petals: 0, leaves: 0 }; // 지금 내리는 양 0~1 (바뀔 때 스르르)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const wrap = (v, half) => ((v + half) % (half * 2) + half * 2) % (half * 2) - half; // 내 둘레 상자 안으로 되감기
  return {
    // cx, cz: 내 자리 · wind: 바람 쪽 (x) · show: 밖에 있어서 보여야 하면 true
    update(dt, t, wx, cx, cz, show) {
      for (const k of Object.keys(amount)) amount[k] = Math.max(0, Math.min(1, amount[k] + ((show && wx === k ? 1 : 0) - amount[k] > 0 ? 1 : -1) * dt / 2.5));
      // 비
      rain.visible = amount.rain > 0.01;
      if (rain.visible) {
        const n = Math.floor(RAIN_N * amount.rain);
        for (let i = 0; i < n; i++) {
          const r = rainP[i];
          r[1] -= r[3] * dt;
          if (r[1] < 0) { r[1] += BOX.h; r[0] = rand(-BOX.r, BOX.r); r[2] = rand(-BOX.r, BOX.r); }
          const x = cx + r[0], z = cz + r[2]; // 내 둘레 자리 (나를 따라다닌다)
          rainPos.set([x, r[1], z, x + 0.08, r[1] + 0.7, z], i * 6);
        }
        rainGeo.setDrawRange(0, n * 2);
        rainGeo.attributes.position.needsUpdate = true;
      }
      // 눈
      snow.visible = amount.snow > 0.01;
      if (snow.visible) {
        const n = Math.floor(SNOW_N * amount.snow);
        for (let i = 0; i < n; i++) {
          const f = snowP[i];
          f[1] -= f[3] * dt;
          if (f[1] < 0) f[1] += BOX.h;
          const sway = Math.sin(t * 0.9 + f[4]) * 0.5;
          snowPos.set([cx + wrap(f[0] + sway, BOX.r), f[1], cz + f[2]], i * 3);
        }
        snowGeo.setDrawRange(0, n);
        snowGeo.attributes.position.needsUpdate = true;
      }
      // 꽃잎·낙엽: 살랑살랑 옆으로 흔들리며 빙글 돌아 떨어진다
      for (const kind of ['petals', 'leaves']) {
        const F = flakes[kind];
        F.mesh.visible = amount[kind] > 0.01;
        if (!F.mesh.visible) continue;
        const n = Math.floor(F.n * amount[kind]);
        for (let i = 0; i < n; i++) {
          const f = F.P[i];
          f.y -= f.v * dt;
          f.x += (Math.sin(t * 0.7 + f.ph) * 0.6 + 0.35) * dt; // 바람에 살짝 한쪽으로
          if (f.y < 0) f.y += BOX.h;
          e.set(t * f.spin + f.ph, t * f.spin * 0.7, Math.sin(t + f.ph) * 0.8);
          f.x = wrap(f.x, BOX.r);
          p3.set(cx + f.x, f.y, cz + f.z);
          F.mesh.setMatrixAt(i, m4.compose(p3, q.setFromEuler(e), s3.setScalar(f.s)));
        }
        F.mesh.count = n;
        F.mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

// 밤하늘 별: 카메라 둘레 큰 반구에 점을 흩뿌린다 (빛·안개 없이)
function createStars(scene) {
  const N = 500;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2;
    const h = 0.12 + Math.random() * 0.85; // 지평선 바로 위부터 꼭대기까지
    const r = 130;
    pos.set([Math.cos(a) * Math.cos(h) * r, Math.sin(h) * r, Math.sin(a) * Math.cos(h) * r], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: true, map: roundDot(), transparent: true, depthWrite: false, depthTest: false, fog: false, color: 0xfff8e0 });
  const stars = new THREE.Points(geo, mat);
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  scene.add(stars);
  return { stars, mat };
}

// scene: 장면 · hemi·sun: 하늘빛·햇빛 · cloudMat: 구름 재질 (색을 바꾼다). 매 장면 update 로 바꾼다
export function createWeather(scene, { hemi, sun, cloudMat }) {
  // 하늘 그라데이션 (세로 그림 하나를 다시 칠한다)
  const cv = document.createElement('canvas');
  cv.width = 2;
  cv.height = 256;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
  const falling = createFalling(scene);
  const { stars, mat: starMat } = createStars(scene);
  const L = {}; // 지금 모습
  let shownTod = null; // 그려 둔 하루 자리 (서버 값을 스르르 따라간다)
  let over = 0; // 지금 흐림 정도 (날씨 따라 스르르)
  let lastPaint = -1;
  const fogC = new THREE.Color(), skyTop = new THREE.Color(), skyMid = new THREE.Color(), skyLow = new THREE.Color();
  const paint = () => {
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, `#${skyTop.getHexString()}`);
    grd.addColorStop(0.55, `#${skyMid.getHexString()}`);
    grd.addColorStop(1, `#${skyLow.getHexString()}`);
    g.fillStyle = grd;
    g.fillRect(0, 0, 2, 256);
    tex.needsUpdate = true;
  };
  const api = {
    fogMul: 1, // 안개 짙기 배율 (비·눈 오는 날 짙어짐)
    // 나무 잎: 벚꽃잎 날리는 날은 벚꽃나무, 낙엽 날리는 날은 단풍, 눈 오는 날은 잎 위에 눈 (village.js SEASON 에 넣는다)
    trees: { mode: 0, k: 0, snow: 0 },
    // tod: 서버의 하루 자리 0~1 · wx: 날씨 id · me: 내 자리 {x, z} · indoor: 집·가게 안이면 true (안은 늘 낮처럼 밝고 날씨가 없다)
    update(dt, t, tod, wx, me, camera, indoor) {
      if (shownTod === null) shownTod = tod;
      // 하루 자리는 앞으로만 흐르게 따라간다 (한 바퀴를 넘으면 되감김)
      let d = tod - shownTod;
      if (d < -0.5) d += 1;
      if (d > 0.5) d -= 1;
      shownTod = ((shownTod + d * Math.min(1, dt * 1.5)) % 1 + 1) % 1;
      lookAt(indoor ? PHASE_DAY : shownTod, L);
      over += ((indoor ? 0 : OVERCAST[wx] ?? 0) - over) * Math.min(1, dt * 0.4);
      // 흐린 날은 회색으로 섞고 빛을 줄인다
      skyTop.copy(L.top).lerp(GRAY, over * 0.7);
      skyMid.copy(L.mid).lerp(GRAY, over * 0.6);
      skyLow.copy(L.low).lerp(GRAY, over * 0.5);
      fogC.copy(L.fog).lerp(GRAY, over * 0.55);
      scene.fog.color.copy(fogC);
      hemi.color.copy(L.hemi);
      hemi.groundColor.copy(L.ground);
      hemi.intensity = L.hemiI * (1 - over * 0.3);
      sun.color.copy(L.sun);
      sun.intensity = L.sunI * (1 - over * 0.55);
      api.fogMul = 1 + over * 1.6;
      // 구름: 밤에는 어둡게, 해질녘엔 노을빛, 흐린 날엔 회색
      cloudMat?.color.copy(L.hemi).multiplyScalar(Math.min(1, 0.35 + L.hemiI / 1.65 * 0.65)).lerp(GRAY, over * 0.5);
      // 별: 밤에, 흐리면 가려진다
      starMat.opacity = L.star * (1 - over);
      stars.visible = starMat.opacity > 0.02;
      if (stars.visible) { stars.position.set(camera.position.x, 0, camera.position.z); stars.updateMatrixWorld(true); }
      // 하늘 그림은 0.25초마다만 다시 칠한다
      if (t - lastPaint > 0.25) { lastPaint = t; paint(); }
      falling.update(dt, t, wx, me?.x ?? 0, me?.z ?? 0, !indoor && !!me);
      // 나무 색은 몇 초에 걸쳐 바뀐다. 벚꽃 ↔ 단풍으로 바로 넘어갈 때는 초록으로 한 번 돌아왔다가 바뀐다
      const tr = api.trees;
      const mode = wx === 'leaves' ? 1 : 0;
      const want = wx === 'petals' || wx === 'leaves' ? 1 : 0;
      const step = dt / 4;
      if (tr.mode !== mode && tr.k > 0) tr.k = Math.max(0, tr.k - step);
      else { tr.mode = mode; tr.k += Math.max(-step, Math.min(step, want - tr.k)); }
      tr.snow += Math.max(-step, Math.min(step, (wx === 'snow' ? 1 : 0) - tr.snow));
    },
  };
  return api;
}
const PHASE_DAY = 0.35; // 낮 한가운데 (집·가게 안 밝기)
