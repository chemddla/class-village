// 하늘 시간·날씨 그리기: 서버가 알려 준 하루 자리(tod 0~1)와 날씨(wx)에 맞춰
// 하늘 그라데이션·안개·햇빛·하늘빛·구름 색을 바꾸고, 밤에는 별을 띄우고, 비·눈·벚꽃잎·낙엽을 내 둘레에 흩날린다
// 하루 순서: 새벽 → 낮 → 해질녘 → 밤 (shared/weather.js PHASES). 바뀔 때는 몇 초에 걸쳐 스르르 넘어간다
import * as THREE from 'three';
import { curveDrop, CLOUD_SHADE } from './materials.js';

// 하루 시간마다 모습: 하늘 위·가운데·지평선 · 안개 · 하늘빛(위·땅) · 햇빛 색·세기 · 별 · 구름 밝은 쪽·그늘
const LOOKS = {
  dawn: { top: '#7d8ccf', mid: '#e7a9c2', low: '#ffd9b8', fog: '#ecd0cc', hemi: '#ffe2d2', ground: '#a3b98a', hemiI: 1.15, sun: '#ffc39a', sunI: 1.1, star: 0.15, cloud: '#fff0de', shade: '#c3a9d2' },
  day: { top: '#8fcfff', mid: '#c4e4fb', low: '#dcecf6', fog: '#dcecf6', hemi: '#fff6ec', ground: '#9cc98a', hemiI: 1.65, sun: '#fff3dc', sunI: 2.0, star: 0, cloud: '#ffffff', shade: '#a9c8ec' },
  dusk: { top: '#5b62ad', mid: '#ee8c72', low: '#ffc27c', fog: '#f0b892', hemi: '#ffd4ae', ground: '#a7a777', hemiI: 1.2, sun: '#ff9d5c', sunI: 1.4, star: 0.1, cloud: '#ffdcae', shade: '#a8789f' },
  night: { top: '#0f1a3c', mid: '#1f2f5f', low: '#34426f', fog: '#24305a', hemi: '#8ea2ff', ground: '#2f4050', hemiI: 0.7, sun: '#a9bcff', sunI: 0.45, star: 1, cloud: '#6677ad', shade: '#2a3768' },
};
// 한 바퀴(0~1) 위의 열쇠 자리: [자리, 모습]. 구간이 바뀌는 언저리에서 앞뒤 모습을 섞는다 (PHASES: 새벽 0~0.125 · 낮 ~0.625 · 해질녘 ~0.75 · 밤 ~1)
// 머무는 구간 없이 길게 섞어서 하늘이 늘 조금씩 바뀌게 (실제 서버 기준 한 번 넘어가는 데 2~5분)
const KEYS = [[0, 'night'], [0.08, 'dawn'], [0.2, 'day'], [0.55, 'day'], [0.68, 'dusk'], [0.86, 'night'], [1, 'night']];
// 날씨가 하늘에 주는 것: 흐림(회색으로 섞는 정도) · 빛 줄임 · 안개 짙어짐
const OVERCAST = { clear: 0, rain: 0.35, snow: 0.85, petals: 0, leaves: 0.05 };
const GRAY = new THREE.Color('#9aa3ad');
const FROST_AIR = new THREE.Color('#e6eef8'); // 설산 하늘가의 눈안개
const SAND_AIR = new THREE.Color('#f6dfae'); // 사막 하늘가의 모래 먼지 (밤에는 어둡게 눌러 쓴다)
const MIST = new THREE.Color('#c3cfbd'); // 안개 늪 물안개 (푸르스름한 회녹색, 밤에는 어둡게 눌러 쓴다)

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
// 꽃잎·잎 모양 (납작한 판): 꽃잎은 끝이 살짝 파인 둥근 잎, 낙엽은 다섯 갈래 단풍잎 또는 끝이 뾰족한 잎 (둘 다 잎자루)
function leafGeometry(kind) {
  const s = new THREE.Shape();
  if (kind === 'petals') {
    s.moveTo(0, -0.06); s.bezierCurveTo(0.06, -0.04, 0.06, 0.04, 0.02, 0.06); s.lineTo(0, 0.045); s.lineTo(-0.02, 0.06); s.bezierCurveTo(-0.06, 0.04, -0.06, -0.04, 0, -0.06);
    return new THREE.ShapeGeometry(s, 4);
  }
  const stem = new THREE.Shape([[-0.004, -0.012], [0.004, -0.012], [0.008, -0.07], [0.002, -0.07]].map(([x, y]) => new THREE.Vector2(x, y)));
  if (kind === 'plainLeaves') {
    s.moveTo(0, -0.04); s.bezierCurveTo(0.075, -0.02, 0.07, 0.07, 0, 0.13); s.bezierCurveTo(-0.07, 0.07, -0.075, -0.02, 0, -0.04);
    return new THREE.ShapeGeometry([s, stem], 4);
  }
  // 갈래: [각도(도), 길이]. 갈래마다 뾰족한 끝 + 양옆 톱니 하나, 갈래 사이는 깊게 파인다
  const R = 0.1, pt = (deg, r) => [Math.cos(deg * Math.PI / 180) * r * R, Math.sin(deg * Math.PI / 180) * r * R];
  const LOBES = [[-35, 0.62], [22, 0.92], [90, 1], [158, 0.92], [215, 0.62]];
  const P = [pt(270, 0.14)]; // 잎자루 붙는 곳
  LOBES.forEach(([a, r], i) => {
    for (const [da, k] of [[-24, 0.5], [-14, 0.7], [-9, 0.6], [0, 1], [9, 0.6], [14, 0.7], [24, 0.5]]) P.push(pt(a + da, r * k));
    if (i < LOBES.length - 1) P.push(pt((a + LOBES[i + 1][0]) / 2, 0.36));
  });
  s.moveTo(...P[0]);
  for (const p of P.slice(1)) s.lineTo(...p);
  return new THREE.ShapeGeometry([s, stem]);
}

function createFalling(scene) {
  // 비: 비스듬한 짧은 줄
  const RAIN_N = 520; // 추적추적: 듬성듬성 가는 빗줄기
  const rainPos = new Float32Array(RAIN_N * 6);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x9dbde0, transparent: true, opacity: 0.72, depthWrite: false }));
  const rainP = Array.from({ length: RAIN_N }, () => [rand(-BOX.r, BOX.r), rand(0, BOX.h), rand(-BOX.r, BOX.r), rand(8, 11)]);
  // 눈: 둥근 점
  const SNOW_N = 900;
  const snowPos = new Float32Array(SNOW_N * 3);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.3, map: roundDot(), transparent: true, depthWrite: false, color: 0xffffff }));
  const snowP = Array.from({ length: SNOW_N }, () => [rand(-BOX.r, BOX.r), rand(0, BOX.h), rand(-BOX.r, BOX.r), rand(0.8, 1.5), rand(0, 6.28)]);
  // 벚꽃잎·낙엽: 빙글빙글 도는 작은 판
  const flakes = {};
  const LEAF_COLORS = [0xe0782f, 0xc9302c, 0xe9a93a, 0xd84a24, 0xb8743a, 0xa8231f, 0xd99a2b];
  // [모양, 날씨, 개수, 색]: 낙엽 날에는 단풍잎과 그냥 잎이 섞여 내린다
  for (const [kind, wk, n, colors] of [['petals', 'petals', 260, [0xffc4d6, 0xffb0c8, 0xffd9e4, 0xfff0f4]], ['leaves', 'leaves', 100, LEAF_COLORS], ['plainLeaves', 'leaves', 80, LEAF_COLORS]]) {
    const mesh = new THREE.InstancedMesh(leafGeometry(kind), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), n);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) mesh.setColorAt(i, c.set(colors[i % colors.length]));
    mesh.frustumCulled = false;
    const P = Array.from({ length: n }, () => ({ x: rand(-BOX.r, BOX.r), y: rand(0, BOX.h), z: rand(-BOX.r, BOX.r), v: rand(0.6, 1.1), ph: rand(0, 6.28), spin: rand(1.5, 4), s: rand(1.4, 2.3),
      // 낙엽은 대부분 그네처럼 좌우로 미끄러지며 떨어지고(sw), 일부만 빙글빙글 구른다. 꽃잎은 모두 구른다
      tumble: kind === 'petals' || Math.random() < 0.25, yaw: rand(0, 6.28), sw: rand(1.3, 2.2), amp: rand(0.35, 0.8) }));
    // 바닥에 쌓인 것: 떨어진 자리에 눕혀 둔다. 가장 오래된 것부터 새 것으로 바꿔 놓아 개수는 MAX 를 넘지 않는다 (드로콜 1개, 불투명)
    const MAX = n * 2;
    const pile = new THREE.InstancedMesh(mesh.geometry, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), MAX);
    for (let i = 0; i < MAX; i++) pile.setColorAt(i, c.set(colors[i % colors.length]));
    pile.frustumCulled = false; pile.visible = false; pile.count = 0;
    scene.add(pile);
    flakes[kind] = { mesh, P, n, wk, pile, MAX, head: 0, filled: 0 };
  }
  for (const o of [rain, snow, ...Object.values(flakes).map((F) => F.mesh)]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 5; scene.add(o); }
  const amount = { rain: 0, snow: 0, petals: 0, leaves: 0 }; // 지금 내리는 양 0~1 (바뀔 때 스르르)
  let wasX = null, wasZ = 0, snap = 0; // 바로 앞 장면의 내 자리 (다른 지역으로 건너뛰었는지 본다) · 건너뛴 뒤 날씨를 바로 맞추는 남은 시간(초)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const wrap = (v, half) => ((v + half) % (half * 2) + half * 2) % (half * 2) - half;
  const near = (v, c) => c + wrap(v - c, BOX.r); // 세상 자리를 내 둘레 상자 안으로 되감기 (멀어진 것만 반대편으로 옮겨진다)
  // 땅에 닿은 잎 하나를 쌓인 더미에 눕힌다 (그 칸 하나만 고친다). 광장 돌바닥 두께만큼 띄워 묻히지 않게
  // shortcut: 땅 높이만 보고 눕혀서 지붕·물 위에도 떨어진다, 어색하면 solidAt 류로 걸러 내기
  const land = (F, x, z) => {
    e.set(-Math.PI / 2 + rand(-0.15, 0.15), 0, rand(0, 6.28), 'XYZ'); // 눕힌 뒤 제자리에서 아무 쪽으로
    F.pile.setMatrixAt(F.head, m4.compose(p3.set(x, -curveDrop(x, z) + 0.06, z), q.setFromEuler(e), s3.setScalar(rand(1.4, 2.3))));
    F.pile.instanceMatrix.needsUpdate = true;
    F.head = (F.head + 1) % F.MAX;
    F.filled = Math.min(F.MAX, F.filled + 1);
  };
  return {
    // cx, cz: 내 자리 (내리는 것은 세상에 떠 있고, 이 둘레 상자 밖으로 나간 것만 반대편으로 옮긴다) · show: 밖에 있어서 보여야 하면 true
    update(dt, t, wx, cx, cz, show) {
      // 날씨가 바뀌면 20초에 걸쳐 조금씩 늘고 준다 (집 안에 들어가면 안 보일 뿐, 양은 그대로)
      // 다른 지역으로 건너뛰면 바로 그곳 날씨로: 설산의 눈이 사막·굴속까지 따라와 20초 동안 내리지 않게 (wx 는 자리보다 한두 장면 늦게 바뀌므로 1초 동안 맞춘다)
      if (wasX !== null && Math.hypot(cx - wasX, cz - wasZ) > 60) snap = 1;
      const jumped = snap > 0;
      snap = Math.max(0, snap - dt);
      wasX = cx; wasZ = cz;
      for (const k of Object.keys(amount)) amount[k] = jumped ? (wx === k ? 1 : 0) : Math.max(0, Math.min(1, amount[k] + ((wx === k ? 1 : 0) - amount[k] > 0 ? 1 : -1) * dt / 20));
      // 비
      rain.visible = show && amount.rain > 0.01;
      if (rain.visible) {
        const n = Math.floor(RAIN_N * amount.rain);
        for (let i = 0; i < n; i++) {
          const r = rainP[i];
          r[1] -= r[3] * dt;
          if (r[1] < 0) { r[1] += BOX.h; r[0] = cx + rand(-BOX.r, BOX.r); r[2] = cz + rand(-BOX.r, BOX.r); }
          r[0] = near(r[0], cx); r[2] = near(r[2], cz); // 세상에 떠 있는 자리 (나를 따라오지 않고, 내 둘레 밖으로 나가면 반대편으로)
          rainPos.set([r[0], r[1], r[2], r[0] + 0.04, r[1] + 0.5, r[2]], i * 6);
        }
        rainGeo.setDrawRange(0, n * 2);
        rainGeo.attributes.position.needsUpdate = true;
      }
      // 눈
      snow.visible = show && amount.snow > 0.01;
      if (snow.visible) {
        const n = Math.floor(SNOW_N * amount.snow);
        for (let i = 0; i < n; i++) {
          const f = snowP[i];
          f[1] -= f[3] * dt;
          if (f[1] < 0) f[1] += BOX.h;
          f[0] = near(f[0], cx); f[2] = near(f[2], cz); // 세상에 떠 있는 자리 (걸어도 눈송이는 제자리에서 내린다)
          snowPos.set([f[0] + Math.sin(t * 0.9 + f[4]) * 0.5, f[1], f[2]], i * 3);
        }
        snowGeo.setDrawRange(0, n);
        snowGeo.attributes.position.needsUpdate = true;
      }
      // 꽃잎·낙엽: 살랑살랑 옆으로 흔들리며 빙글 돌아 떨어진다
      for (const F of Object.values(flakes)) {
        F.mesh.visible = show && amount[F.wk] > 0.01;
        if (!F.mesh.visible) continue;
        const n = Math.floor(F.n * amount[F.wk]);
        for (let i = 0; i < n; i++) {
          const f = F.P[i];
          const a = t * f.sw + f.ph, c = Math.cos(a);
          // 그네: 흔들림 가운데서 빨리 떨어지고 양끝에서 멈칫한다. 가는 쪽으로 기운다
          f.y -= f.v * (f.tumble ? 1 : 0.35 + Math.abs(c) * 1.1) * dt;
          f.x += (Math.sin(t * 0.7 + f.ph) * 0.6 + 0.35) * dt; // 바람에 살짝 한쪽으로
          if (f.y < 0) { f.y += BOX.h; land(F, f.x, f.z); }
          f.x = near(f.x, cx); f.z = near(f.z, cz); // 세상에 떠 있는 자리
          if (f.tumble) {
            e.set(t * f.spin + f.ph, t * f.spin * 0.7, Math.sin(t + f.ph) * 0.8, 'XYZ');
            p3.set(f.x, f.y, f.z);
          } else {
            const yaw = f.yaw + Math.sin(t * 0.3 + f.ph) * 0.6, d = Math.sin(a) * f.amp;
            e.set(-Math.PI / 2 + Math.sin(a * 2) * 0.25, yaw, -c * 0.9, 'YZX'); // 눕힌 잎 → 흔들리는 쪽으로 기울임 → 방향
            p3.set(f.x + Math.cos(yaw) * d, f.y, f.z - Math.sin(yaw) * d);
          }
          F.mesh.setMatrixAt(i, m4.compose(p3, q.setFromEuler(e), s3.setScalar(f.s)));
        }
        F.mesh.count = n;
        F.mesh.instanceMatrix.needsUpdate = true;
      }
      for (const F of Object.values(flakes)) {
        const k = amount[F.wk];
        if (k <= 0.01) F.head = F.filled = 0; // 날씨가 그치면 쌓인 것도 (내리는 양과 함께 줄다가) 사라진다
        F.pile.count = Math.floor(F.filled * Math.min(1, k * 2));
        F.pile.visible = show && F.pile.count > 0;
      }
    },
  };
}

// 밤하늘 별: 카메라 둘레 큰 반구(카메라 먼 끝 바로 안쪽)에 점을 흩뿌린다. 빛·안개 없이, 깊이 검사로 땅·나무·건물 뒤에 가린다
// 기본 시점은 땅을 내려다봐서, 둥글게 휜 지평선 너머로 보이는 낮은 하늘에도 별을 둔다 (땅에 가린 별은 땅이 덮어 그린다)
function createStars(scene) {
  const R = 130;
  const at = (az, el, out, i) => out.set([Math.cos(az) * Math.cos(el) * R, Math.sin(el) * R, Math.sin(az) * Math.cos(el) * R], i * 3);
  const group = new THREE.Group();
  const dot = roundDot();
  // 작은 별: 지평선 아래쪽(휜 땅 너머로 보이는 하늘)부터 꼭대기까지
  const N = 900;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) at(Math.random() * Math.PI * 2, -0.35 + Math.random() ** 1.4 * 1.3, pos, i);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const small = new THREE.PointsMaterial({ size: 1.1, map: dot, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: 0xfff8e0 });
  group.add(new THREE.Points(geo, small));
  // 하늘 배경처럼 맨 먼저(불투명 목록, 구름 -10 보다 앞) 그려, 뒤에 그리는 구름·나무가 모두 덮는다 (투명 목록이면 마을 구름보다 가까워 구름 위에 떴다)
  for (const o of group.children) { o.renderOrder = -11; o.frustumCulled = false; }
  scene.add(group);
  // 달 둘레는 달빛에 별이 묻힌다: 점마다 색(=밝기)을 달과의 각도로 정한다
  const glare = [geo].map((gm) => {
    const p = gm.attributes.position.array;
    const c = new Float32Array(p.length).fill(1);
    gm.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return { p, c, attr: gm.attributes.color };
  });
  small.vertexColors = true;
  let glareOn = true;
  return {
    stars: group,
    // moonDir: 달 방향(단위) · moonK: 달빛 세기 0~1 · reach: 달빛이 별을 덮는 너비 (라디안, 달 가장자리 0.12 밖으로)
    dimAround(moonDir, moonK, reach) {
      if (moonK <= 0 && !glareOn) return;
      glareOn = moonK > 0;
      for (const g of glare) {
        for (let i = 0; i < g.p.length; i += 3) {
          const cos = (g.p[i] * moonDir.x + g.p[i + 1] * moonDir.y + g.p[i + 2] * moonDir.z) / R;
          const a = Math.acos(Math.min(1, Math.max(-1, cos)));
          const v = 1 - moonK * (1 - sm(Math.min(1, Math.max(0, (a - 0.12) / reach))));
          g.c[i] = g.c[i + 1] = g.c[i + 2] = v;
        }
        g.attr.needsUpdate = true;
      }
    },
    // k: 밤하늘 밝기 0~1
    set(k) {
      small.opacity = k * 0.9;
      group.visible = k > 0.02;
    },
  };
}

// 해·달: 별처럼 카메라 둘레 큰 반구에 둔 둥근 그림. 하루 자리 따라 동쪽(+x)에서 떠서 앞쪽 하늘(-z, 기본 시점이 보는 쪽)을 지나 서쪽(-x)으로 진다
// 해는 새벽에 떠서 해질녘에 지고, 달은 해질녘 끝에 떠서 새벽에 진다 (KEYS 의 하늘 색 바뀜과 맞춤)
const SUN_SPAN = [0, 0.78]; // 해가 지평선 아래에서 아래까지 도는 하루 자리 (지평선 위로는 ~0.06 에 떠서 ~0.72 에 진다)
const MOON_SPAN = [0.72, 1.06];
// 달 모양: MOON_DAYS 날에 걸쳐 초승달 → 반달 → 보름달 → 반달 → 그믐달로 조금씩 바뀌고, 그믐달 다음 날은 다시 초승달 (안 보이는 삭은 건너뛴다)
const MOON_DAYS = 8;
const moonPhase = (day, tod) => 0.06 + (((day + tod) / MOON_DAYS) % 1) * 0.88; // 0 삭 · 0.5 보름 · 1 삭
const moonLit = (p) => (1 - Math.cos(p * Math.PI * 2)) / 2; // 빛나는 몫 0~1
// 달 그림: 빛나는 쪽만 밝게 (더하기 섞기라 검은 곳은 안 보인다). 차는 달은 오른쪽, 기우는 달은 왼쪽이 빛난다
function drawMoon(g, p) {
  const lit = moonLit(p), r = 24;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, 128, 128);
  if (p > 0.5) g.setTransform(-1, 0, 0, 1, 128, 0);
  g.fillStyle = '#f4f1e2';
  g.beginPath();
  g.arc(64, 64, r, -Math.PI / 2, Math.PI / 2); // 오른쪽 반
  g.ellipse(64, 64, r * Math.abs(Math.cos(p * Math.PI * 2)), r, 0, Math.PI / 2, -Math.PI / 2, lit < 0.5); // 빛과 그림자 경계: 초승·그믐은 오른쪽으로, 보름 쪽은 왼쪽으로 부푼다
  g.fill();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop'; // 달 무늬는 빛나는 곳에만
  g.fillStyle = 'rgba(180,180,170,0.45)';
  for (const [x, y, rr] of [[56, 58, 6], [72, 70, 4.5], [66, 52, 3], [54, 74, 3.5]]) { g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); }
  g.globalCompositeOperation = 'destination-over'; // 달무리: 밝을수록 크고 진하게
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0.3, `rgba(200,215,255,${0.35 * lit})`); glow.addColorStop(1, 'rgba(200,215,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'source-over';
}
function disc(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  draw(c.getContext('2d'));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function createSunMoon(scene) {
  const R = 125;
  const sunTex = disc((g) => {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,245,1)'); grd.addColorStop(0.22, 'rgba(255,248,215,1)'); grd.addColorStop(0.3, 'rgba(255,230,160,0.55)'); grd.addColorStop(1, 'rgba(255,210,140,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  });
  const moonTex = disc(() => {});
  const moonCtx = moonTex.image.getContext('2d');
  let drawnPhase = -1;
  const mk = (map, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    s.scale.setScalar(size);
    s.renderOrder = -11; // 별처럼 하늘 배경 다음에, 구름·나무가 덮는다
    s.frustumCulled = false;
    scene.add(s);
    return s;
  };
  const sun = mk(sunTex, 5), moon = mk(moonTex, 16); // 해가 너무 커서 가까워 보이지 않게 18 → 5
  // 하늘의 해·달은 빛이 오는 쪽(화면 앞쪽, +z)에 떠 있다: 그래야 그림자가 해 반대쪽으로 눕는다. 처음 시점에서는 등 뒤라 안 보이고, 시점을 뒤로 돌려 올려다보면 보인다
  // ang: 동(0) → 서(π) · el: 높이(라디안) · LIGHT_X, LIGHT_Z: 빛이 오는 자리의 좌우 폭과 앞뒤 (update 의 out 과 함께 쓴다)
  const LIGHT_X = 12, LIGHT_Z = 6;
  const toward = (ang, el, out) => {
    const x = Math.cos(ang) * LIGHT_X, k = Math.cos(el) / Math.hypot(x, LIGHT_Z);
    return out.set(x * k, Math.sin(el), LIGHT_Z * k);
  };
  // 하루 자리 t 가 span 안에서 어디쯤인지 → 하늘 위 방향 (반원) · 높이(라디안)
  const arc = (t, [a, b], out, h) => {
    let u = ((t - a) % 1 + 1) % 1 / (b - a);
    if (u > 1) return null;
    const ang = u * Math.PI;
    const el = -0.1 + Math.sin(ang) * h; // 기본 시점(내려다봄)에서 시점을 올리면 보이는 높이까지만
    toward(ang, el, out);
    return ang;
  };
  // 달: 반원을 다 돌면 너무 빨라 보여서, 남쪽 하늘 가운데 MOON_SWEEP 만큼만 천천히 지나간다. 지평선을 오르내리는 대신 밤 처음·끝에 스르르 나타나고 사라진다
  const MOON_SWEEP = 0.7, MOON_EL = 0.09; // 지나가는 각도 (라디안, 약 40도) · 높이
  const moonArc = (t, [a, b], out) => {
    const u = ((t - a) % 1 + 1) % 1 / (b - a);
    if (u > 1) return null;
    const ang = Math.PI / 2 - MOON_SWEEP / 2 + u * MOON_SWEEP;
    const el = MOON_EL + Math.sin(u * Math.PI) * 0.03;
    toward(ang, el, out);
    return ang;
  };
  const moonFade = (t, [a, b]) => { const u = ((t - a) % 1 + 1) % 1 / (b - a); return u > 1 ? 0 : Math.min(1, u / 0.12, (1 - u) / 0.12); };
  const dSun = new THREE.Vector3(), dMoon = new THREE.Vector3();
  const api = { moonDir: dMoon, moonK: 0, lit: 1, sunDir: dSun, sunK: 0 }; // 별이 달빛에 묻히게 (createStars dimAround) · 구름이 빛을 받게
  const fade = (y) => Math.min(1, Math.max(0, (y + 0.03) / 0.1)); // 지평선 언저리에서 스르르
  return Object.assign(api, {
    // t: 하루 자리 · cam: 카메라 자리 · clear: 흐리지 않은 정도 0~1 · tint: 해 색 (새벽·노을엔 붉게) · out: 햇빛이 올 자리를 채운다
    // day: 지난 날 수 (달 모양)
    update(t, cam, clear, tint, show, out, day) {
      const p = moonPhase(day, t); // day 는 t 가 한 바퀴 돌 때 +1 이라 day + t 는 끊김 없이 흐른다
      api.lit = moonLit(p);
      const q = Math.round(p * 128) / 128; // 조금씩 바뀔 때만 다시 그린다
      if (q !== drawnPhase) { drawnPhase = q; drawMoon(moonCtx, q); moonTex.needsUpdate = true; }
      const aS = arc(t, SUN_SPAN, dSun, 0.32), aM = moonArc(t, MOON_SPAN, dMoon);
      const kS = aS === null ? 0 : fade(dSun.y), kM = moonFade(t, MOON_SPAN);
      sun.visible = show && kS > 0.01;
      moon.visible = show && kM > 0.01;
      if (sun.visible) { sun.position.copy(dSun).multiplyScalar(R).add(cam).setY(dSun.y * R); sun.material.opacity = kS * (0.15 + clear * 0.85); sun.material.color.copy(tint).lerp(WHITE, 0.4); }
      if (moon.visible) { moon.position.copy(dMoon).multiplyScalar(R).add(cam).setY(dMoon.y * R); moon.material.opacity = kM * (0.2 + clear * 0.8) * (0.4 + 0.6 * api.lit); } // 보름달일수록 밝다
      // 빛이 오는 쪽: 해(없으면 달)가 동→서로 가는 만큼 옆으로 옮기고, 낮게 뜰수록 비스듬히. 앞뒤(z)는 원래처럼 화면 쪽에서 비춰 얼굴이 어둡지 않게
      const ang = (kS > 0.01 ? aS : aM ?? aS) ?? Math.PI / 2; // 해가 지평선 아래로 내려가면 바로 달 쪽에서
      api.moonK = show ? kM : 0;
      api.sunK = show ? kS : 0;
      return out.set(Math.cos(ang) * LIGHT_X, 6 + Math.sin(ang) * 11, LIGHT_Z);
    },
  });
}
const WHITE = new THREE.Color('#ffffff');
// 건물 안 바깥: 하늘 대신 방 밖 어두운 바닥(0x2e2a26)이 빛을 받은 색과 거의 같은 따뜻한 어둠.
// 배경·안개를 이 색으로 하면 바닥이 멀어질수록 이 색에 녹아들어 하늘·지평선 없이 방만 어둠 속에 떠 보인다
const INDOOR_VOID = new THREE.Color(0x302b27);

// scene: 장면 · hemi·sun: 하늘빛·햇빛 · clouds: 하늘 구름 (clouds.js, 색·빛을 바꾼다). 매 장면 update 로 바꾼다
export function createWeather(scene, { hemi, sun, clouds = null }) {
  // 하늘 그라데이션 (세로 그림 하나를 다시 칠한다)
  const cv = document.createElement('canvas');
  cv.width = 2;
  cv.height = 256;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
  const falling = createFalling(scene);
  const sky = createStars(scene);
  const sunMoon = createSunMoon(scene);
  const lightPos = new THREE.Vector3(8, 15, 6), lightGoal = new THREE.Vector3(), INDOOR_LIGHT = new THREE.Vector3(8, 15, 6); // 햇빛 자리 (해·달을 스르르 따라간다)
  const L = {}; // 지금 모습
  const cloudLit = new THREE.Color(), cloudShade = new THREE.Color(), cloudGray = new THREE.Color(), cloudDir = new THREE.Vector3();
  let shownTod = null; // 그려 둔 하루 자리 (서버 값을 스르르 따라간다)
  let over = 0; // 지금 흐림 정도 (날씨 따라 스르르)
  let lastPaint = -1;
  let paintedIndoor = false; // 하늘 그림을 건물 안 어둠으로 칠해 두었는지
  const fogC = new THREE.Color(), mistC = new THREE.Color(), skyTop = new THREE.Color(), skyMid = new THREE.Color(), skyLow = new THREE.Color();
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
    mist: 0, // 안개 늪 물안개 0~1 (main.js 가 늪에 들어가면 스르르 올린다): 안개·하늘 아래쪽을 회녹색으로, 햇빛은 조금 약하게
    frost: 0, // 설산 눈안개 0~1 (main.js 가 설산에 들어가면 올린다, 눈보라 때 1): 지평선 쪽 하늘과 먼 곳을 흰빛으로
    sand: 0, // 사막 모래 먼지 0~1 (main.js 가 사막에 들어가면 올린다): 지평선 쪽 하늘과 먼 곳을 모래빛으로
    night: 0, // 밤 정도 0~1 (집 안은 0): 가로등·모닥불 빛을 밝힌다
    dark: 0, // 창 불을 켤 만큼 어두운 정도 0~1 (건물·집 창 불빛)
    tod: 0, // 그려 둔 하루 자리 0~1
    // 나무 잎: 벚꽃잎 날리는 날은 벚꽃나무, 낙엽 날리는 날은 단풍, 눈 오는 날은 잎 위에 눈 (village.js SEASON 에 넣는다)
    trees: { mode: 0, k: 0, snow: 0, ground: 0 }, // ground: 땅에 쌓인 눈 0~1
    // tod: 서버의 하루 자리 0~1 · wx: 날씨 id · me: 내 자리 {x, z} · indoor: 집·가게 안이면 true (안은 늘 낮처럼 밝고 날씨가 없다)
    update(dt, t, tod, wx, me, camera, indoor, day = 0) {
      if (shownTod === null) { shownTod = tod; over = OVERCAST[wx] ?? 0; } // 처음 들어왔을 땐 지금 날씨 그대로
      // 하루 자리는 앞으로만 흐르게 따라간다 (한 바퀴를 넘으면 되감김)
      let d = tod - shownTod;
      if (d < -0.5) d += 1;
      if (d > 0.5) d -= 1;
      shownTod = ((shownTod + d * Math.min(1, dt * 1.5)) % 1 + 1) % 1;
      lookAt(indoor ? PHASE_DAY : shownTod, L);
      // 흐림은 날씨만 따라 25초에 걸쳐 고르게 바뀐다 (집 안은 흐림 없이 보일 뿐)
      const goal = api.frost > 0 ? 0.3 : OVERCAST[wx] ?? 0; // 설산은 눈이 와도 하늘이 밝다 (눈밭이 잿빛으로 가라앉지 않게)
      over += Math.max(-dt / 25, Math.min(dt / 25, goal - over));
      const ov = indoor ? 0 : over;
      // 흐린 날은 회색으로 섞고 빛을 줄인다
      skyTop.copy(L.top).lerp(GRAY, ov * 0.7);
      skyMid.copy(L.mid).lerp(GRAY, ov * 0.6);
      skyLow.copy(L.low).lerp(GRAY, ov * 0.5);
      fogC.copy(L.fog).lerp(GRAY, ov * 0.55);
      if (api.mist > 0 && !indoor) { // 안개 늪: 지평선 쪽 하늘까지 물안개에 묻힌다 (밤에는 밝기를 따라 어둡게)
        mistC.copy(MIST).multiplyScalar(Math.min(1, 0.3 + L.hemiI / 1.65 * 0.7)).lerp(GRAY, ov * 0.3);
        fogC.lerp(mistC, api.mist * 0.85);
        skyLow.lerp(mistC, api.mist * 0.9);
        skyMid.lerp(mistC, api.mist * 0.65);
        skyTop.lerp(mistC, api.mist * 0.35);
      }
      if (api.sand > 0 && !indoor) {
        mistC.copy(SAND_AIR).multiplyScalar(Math.min(1, 0.22 + L.hemiI / 1.65 * 0.78));
        fogC.lerp(mistC, api.sand * 0.7);
        skyLow.lerp(mistC, api.sand * 0.85);
        skyMid.lerp(mistC, api.sand * 0.4);
      }
      if (api.frost > 0 && !indoor) {
        mistC.copy(FROST_AIR).multiplyScalar(Math.min(1, 0.22 + L.hemiI / 1.65 * 0.78));
        fogC.lerp(mistC, Math.min(1, 0.5 + api.frost * 0.5));
        skyLow.lerp(mistC, Math.min(1, 0.6 + api.frost * 0.4));
        skyMid.lerp(mistC, api.frost * 0.6);
        skyTop.lerp(mistC, api.frost * 0.25);
      }
      if (indoor) { skyTop.copy(INDOOR_VOID); skyMid.copy(INDOOR_VOID); skyLow.copy(INDOOR_VOID); fogC.copy(INDOOR_VOID); } // 건물 안: 하늘 없이 어둠
      scene.fog.color.copy(fogC);
      hemi.color.copy(L.hemi);
      hemi.groundColor.copy(L.ground);
      hemi.intensity = L.hemiI * (1 - ov * 0.3);
      sun.color.copy(L.sun);
      sun.intensity = L.sunI * (1 - ov * 0.55) * (indoor ? 1 : 1 - api.mist * 0.3);
      api.fogMul = 1 + ov * 1.6;
      // 별: 밤에, 흐리면 가려진다
      sky.set(L.star * (1 - ov), t);
      api.night = indoor ? 0 : L.star;
      api.tod = shownTod;
      api.dark = Math.min(1, Math.max(0, (1.55 - L.hemiI) / 0.85) + ov * 0.25); // 창 불을 켤 만큼 어두운 정도 (해질녘 반쯤 · 밤 1 · 흐린 날 조금)
      sunMoon.update(shownTod, camera.position, 1 - ov, L.sun, !indoor, lightGoal, day);
      // 구름: 밝은 쪽은 해(밤에는 달)를 보고, 노을엔 물들고, 흐린 날엔 잿빛으로 두껍게 덮인다
      if (clouds) {
        const co = Math.min(1, ov * 1.8); // 비 오는 날 하늘은 조금만 흐려도 구름은 눈에 띄게 잿빛으로
        cloudGray.copy(GRAY).multiplyScalar(Math.min(1, 0.2 + L.hemiI / 1.65 * 0.8));
        cloudDir.set(0, 0, 0).addScaledVector(sunMoon.sunDir, sunMoon.sunK).addScaledVector(sunMoon.moonDir, sunMoon.moonK * (1 - sunMoon.sunK));
        clouds.mood({
          lit: cloudLit.copy(L.cloud).lerp(cloudGray, co * 0.45), shade: cloudShade.copy(L.shade).lerp(cloudGray, co * 0.75), haze: skyLow, sunCol: L.sun, sunDir: cloudDir,
          glow: Math.max(sunMoon.sunK, sunMoon.moonK * sunMoon.lit * 0.5) * (1 - ov), over: co, veil: Math.max(api.mist * 0.75, api.sand * 0.35, api.frost * 0.6), wx, tod: shownTod, day,
        });
      }
      CLOUD_SHADE.value = indoor ? 0 : (1 - ov) * (1 - L.star * 0.85); // 땅의 구름 그림자: 흐리거나 밤이면 옅어지고 건물 안에는 없다
      api.shine = indoor ? 0 : (1 - ov) * (1 - api.mist * 0.4) * (1 - Math.max(0, api.frost - 0.25) * 0.6) * (sunMoon.sunK + (1 - sunMoon.sunK) * sunMoon.moonK * sunMoon.lit * 0.5); // 땅에 지는 그림자 짙기 (ground-shadow.js): 맑은 낮 1 · 흐리면 0 · 달밤에는 희미하게 · 늪 물안개와 설산 눈보라 속에서는 옅게 (0.3 아래면 그림자를 없애고 발밑 동그라미로 돌아간다: ground-shadow.js FAINT)
      // 밤빛은 달이 찬 만큼: 보름달 밤은 지금처럼, 초승·그믐 밤은 더 어둡게
      const moonLight = 1 - (indoor ? 0 : L.star) * (1 - sunMoon.lit);
      sun.intensity *= 0.3 + 0.7 * moonLight;
      hemi.intensity *= 0.75 + 0.25 * moonLight;
      lightPos.lerp(lightGoal, Math.min(1, dt * 0.8)); // 해 지고 달 뜰 때 반대편으로 휙 넘어가지 않게
      sun.position.copy(indoor ? INDOOR_LIGHT : lightPos);
      if (sky.stars.visible) { sky.dimAround(sunMoon.moonDir, sunMoon.moonK * (0.3 + 0.7 * sunMoon.lit), 0.1 + 0.3 * sunMoon.lit); sky.stars.position.set(camera.position.x, 0, camera.position.z); sky.stars.updateMatrixWorld(true); }
      // 하늘 그림은 0.25초마다만 다시 칠한다
      if (t - lastPaint > 0.25 || indoor !== paintedIndoor) { lastPaint = t; paintedIndoor = indoor; paint(); } // 문을 드나들 땐 바로 (하늘이 한순간 비치지 않게)
      falling.update(dt, t, wx, me?.x ?? 0, me?.z ?? 0, !indoor && !!me);
      // 나무 색은 몇 초에 걸쳐 바뀐다. 벚꽃 ↔ 단풍으로 바로 넘어갈 때는 초록으로 한 번 돌아왔다가 바뀐다
      const tr = api.trees;
      const mode = wx === 'leaves' ? 1 : 0;
      const want = wx === 'petals' || wx === 'leaves' ? 1 : 0;
      const step = dt / 20; // 나무 색도 20초에 걸쳐
      if (tr.mode !== mode && tr.k > 0) tr.k = Math.max(0, tr.k - step);
      else { tr.mode = mode; tr.k += Math.max(-step, Math.min(step, want - tr.k)); }
      tr.snow += Math.max(-step, Math.min(step, (wx === 'snow' ? 1 : 0) - tr.snow));
      tr.ground += Math.max(-dt / 90, Math.min(dt / 60, (wx === 'snow' ? 1 : 0) - tr.ground)); // 땅의 눈은 1분 동안 쌓이고 1분 반 동안 녹는다
    },
  };
  return api;
}
const PHASE_DAY = 0.35; // 낮 한가운데 (집·가게 안 밝기)
