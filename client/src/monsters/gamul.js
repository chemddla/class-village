// 가물치: 안개 늪 버들 웅덩이(Lv26~)의 길쭉한 늪 물고기. 넓적한 머리와 큰 입, 올리브빛 몸에 뱀 같은 검은 얼룩 띠,
// 등·배를 따라 길게 이어진 지느러미와 둥근 부채 꼬리
// 진흙 위를 꼬리로 퍼덕퍼덕 밀며 다닌다. 특기: 진흙 속으로 쏙 잠겼다가 퐁 · 공격: 웅크렸다 튀어 올라 덮침 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, wobble, bounce, lerp } from './forestkit.js';

export const GAMUL_MOTIONS = {
  walk: { label: '걷기 (퍼덕퍼덕)', loop: true },
  dive: { label: '진흙 속에 쏙', dur: 2.8 },
  attack: { label: '공격 (튀어 올라 덮침)', dur: 1.4 },
  skill: { label: '스킬 (물에서 덮치기)', dur: 3.0 }, // 닿는 순간 1.4초 (monskill.js SKILL_HIT)
};

const TOP = 0.07;
// 몸은 머리(+z)에서 꼬리(-z)로 길쭉한 통나무 꼴. k = 0(주둥이) → 1(꼬리자루 끝)
const ZF = 0.058, ZT = -0.112, LEN = ZF - ZT; // 머리 크기는 그대로, 몸통을 길게
const prof = (k, pts) => { // 꺾은선 사이를 부드럽게 이은 값
  for (let i = 1; i < pts.length; i++) if (k <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i], f = (k - a) / (b - a); return va + (vb - va) * (f * f * (3 - 2 * f)); }
  return pts[pts.length - 1][1];
};
const W = (k) => prof(k, [[0, 0], [0.0096, 0.009], [0.04, 0.016], [0.112, 0.024], [0.24, 0.026], [0.5, 0.023], [0.7, 0.017], [0.88, 0.011], [1, 0.0075]]); // 옆 반지름 (머리가 넓적)
const H = (k) => prof(k, [[0, 0], [0.0096, 0.007], [0.04, 0.012], [0.112, 0.019], [0.26, 0.024], [0.5, 0.024], [0.7, 0.02], [0.88, 0.014], [1, 0.009]]); // 위아래 반지름
const YC = (k) => prof(k, [[0, 0.022], [0.16, 0.026], [1, 0.027]]); // 몸 가운데 높이 (주둥이는 살짝 낮게)
const FACE = { c: [0, 0.026, 0.03], r: [0.026, 0.022, 0.028] }; // 얼굴을 붙이는 머리 앞 둥근 면

// 무늬: 올리브빛 등, 크림빛 배, 옆구리에 뱀 같은 검은 얼룩 띠 (가물치 특징)
const C_BACK = new THREE.Color('#5d5a37'), C_DARK = new THREE.Color('#2b2a1c'), C_BELLY = new THREE.Color('#e3dcbc');
function skinColor(k, a, out) { // a: 둘레 각 (0 = 오른쪽 옆, π/2 = 등, -π/2 = 배)
  const up = Math.sin(a);
  out.copy(C_BACK).lerp(C_BELLY, Math.min(1, Math.max(0, (-up - 0.25) / 0.35))); // 배는 밝게
  if (k > 0.15 && k < 0.97 && up > -0.5 && up < 0.8) { // 얼굴은 비우고, 양옆에 똑같이: 옆구리 가운데 큰 얼룩 한 줄 + 그 위에 작은 얼룩 한 줄 (가물치 무늬)
    // 좌우 같은 무늬 (위에서 볼 때 등 한가운데서 어긋나지 않게)
    const z = k * 7;
    const ph = z + 0.25 * Math.sin(z * 1.7); // 얼룩 간격을 살짝 들쭉날쭉
    const n = Math.round(ph), t = ph - n; // 가까운 큰 얼룩 번호와 그 가운데서 떨어진 정도
    const sz = 0.85 + 0.3 * Math.sin(n * 2.7 + 1); // 얼룩마다 크기가 조금씩 다름
    const yb = 0.06 + 0.1 * Math.sin(n * 1.9); // 높이도 조금씩 오르내림
    const edge = 0.07 * Math.sin(up * 6 + z * 7) + 0.05 * Math.sin(z * 13 - up * 4); // 둥근 가장자리를 살짝 울퉁불퉁하게
    const dBig = 1 - Math.hypot(t / (0.3 * sz), (up - yb) / (0.38 * sz)) + edge;
    const n2 = Math.round(ph + 0.5), t2 = ph + 0.5 - n2; // 위 줄 작은 얼룩은 큰 얼룩 사이사이에
    const dSmall = 1 - Math.hypot(t2 / 0.16, (up - 0.6) / 0.13) + edge * 0.7;
    const d = smooth(Math.min(1, Math.max(0, (Math.max(dBig, dSmall) + 0.02) / 0.14)));
    out.lerp(C_DARK, d * 0.88);
  }
  if (up > 0.8) out.lerp(C_DARK, 0.35 * (up - 0.8) / 0.2); // 등 한가운데는 고르게 조금 어둡게
  return out;
}
// k0~k1 구간 몸통 (끝은 한 점으로 닫음). 꼭짓점마다 무늬 색을 칠한다
function trunk(k0, k1, n = 40, m = 22, dz = 0) {
  const pos = [], col = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const k = k0 + ((k1 - k0) * i) / n, z = ZF - k * LEN - dz;
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * PI * 2;
      pos.push(Math.cos(a) * W(k), YC(k) + Math.sin(a) * H(k), z);
      skinColor(k, a, c);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  // 뒤 끝 뚜껑
  const capK = k1, capC = pos.length / 3;
  pos.push(0, YC(capK), ZF - capK * LEN - dz - H(capK) * 0.5);
  skinColor(capK, 0, c); col.push(c.r, c.g, c.b);
  for (let j = 0; j < m; j++) { const a = n * (m + 1) + j; idx.push(a + 1, a, capC); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.userData.tipRing = m + 1; // 주둥이 끝(한 점에 모이는 첫 고리)은 면 방향이 엉켜 검은 점처럼 보여서 앞쪽으로 바로잡음
  fixTip(g);
  return g;
}
function fixTip(g) {
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let j = 0; j < (g.userData.tipRing ?? 0); j++) N.setXYZ(j, 0, 0, 1);
}
// 몸 위(+1)·아래(-1) 선을 따라 붙는 긴 지느러미 (가장자리는 물결 모양)
function finStrip(k0, k1, side, height, dz = 0, ripple = 0.25) {
  const sh = new THREE.Shape(), N = 24, top = [];
  for (let i = 0; i <= N; i++) {
    const f = i / N, k = k0 + (k1 - k0) * f, z = ZF - k * LEN - dz;
    const base = YC(k) + side * (H(k) - 0.002);
    const env = Math.sin(Math.min(1, f / 0.15) * PI * 0.5) * (1 - 0.35 * f); // 앞은 낮게 솟아 뒤로 갈수록 살짝 낮아짐
    const tip = base + side * height * env * (1 + ripple * Math.sin(f * PI * 9));
    if (i === 0) sh.moveTo(z, base);
    top.push([z, tip]);
  }
  for (const [z, y] of top) sh.lineTo(z, y);
  for (let i = N; i >= 0; i--) { const k = k0 + ((k1 - k0) * i) / N; sh.lineTo(ZF - k * LEN - dz, YC(k) + side * (H(k) - 0.002)); }
  return new THREE.ExtrudeGeometry(sh, { depth: 0.0016, bevelEnabled: false }).rotateY(-PI / 2).translate(0.0008, 0, 0);
}

const FACE_FIT = []; // 머리 겉면에 붙인 눈·입·볼의 꼭짓점: 늘 같으므로 첫 마리 것을 다시 쓴다 (마리마다 다시 재면 이 PC 에서도 한 마리에 0.5~1초 멈췄다)
export function createGamul({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '가물치', motions: GAMUL_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const SKIN = mat('#5d5a37', 0.45); // 꼬리지느러미 둘레·마디
  const FIN = mat('#46432c', 0.55);
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, vertexColors: true });
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸·지느러미는 한 덩어리로 만들고, 퍼덕일 때는 허리 뒤쪽 꼭짓점을 좌우로 휘어 꼬리를 친다 (마디 이음새가 없게)
  const bendables = [];
  const bend = (m) => { bendables.push(m); return m; };
  const bodyMesh = bend(add(trunk(0, 1, 160, 40), PAINT, core, '몸', 0.0014));
  // 꼬리지느러미: 둥근 부채
  const fanSh = new THREE.Shape();
  fanSh.absellipse(ZT - 0.02, YC(1), 0.023, 0.025, 0, PI * 2, false, 0); // 크고 둥근 부채
  bend(add(new THREE.ExtrudeGeometry(fanSh, { depth: 0.0018, bevelEnabled: false, curveSegments: 24 }).rotateY(-PI / 2).translate(0.0009, 0, 0), FIN, core, '꼬리지느러미', 0.0012));
  // 등지느러미: 등을 따라 꼬리까지 길게 이어짐
  const dorsal = new THREE.Group(); // 지느러미 밑동 높이를 축으로 세웠다 눕혔다
  dorsal.position.y = 0.048;
  core.add(dorsal);
  bend(add(finStrip(0.3, 0.99, 1, 0.012).translate(0, -0.048, 0), FIN, dorsal, '등지느러미', 0.0011));
  // 뒷지느러미: 배 뒤쪽을 따라 길게
  bend(add(finStrip(0.58, 0.98, -1, 0.008), FIN, core, '뒷지느러미', 0.0011));
  // 휘기: z 가 허리(Z0)보다 뒤인 꼭짓점을 허리 축 둘레로 돌린다. 뒤로 갈수록 더 많이 (부드러운 활 모양)
  const Z0 = ZF - 0.42 * LEN, ZE = ZT - 0.04;
  let bentAt = null;
  // 휘는 꼭짓점만 미리 골라 둔다. 면 방향도 자리와 같은 각으로 돌려 맞춘다 (장면마다 면 방향을 처음부터 다시 재면 한 마리에 3~6ms 라 늪이 느려졌다)
  let bent = null; // [{ P 자리, N 면 방향, B·M 펴진 때 값, at 꼭짓점 번호들, w 꺾임 몫, d 허리에서 뒤로 잰 길이 }]
  const readyBend = () => {
    bent = [];
    for (const m of bendables) for (const g of [m.geometry, m.userData.outline?.geometry]) {
      if (!g || (g !== m.geometry && g.attributes.position === m.geometry.attributes.position)) continue;
      fixTip(g);
      g.computeBoundingSphere();
      g.boundingSphere.radius *= 1.3; // 꼬리를 쳐도 벗어나지 않게 넉넉히
      const P = g.attributes.position, at = [], w = [], d = [];
      for (let n = 0; n < P.count; n++) {
        const back = Z0 - P.getZ(n);
        if (back <= 0) continue;
        const t = Math.min(1, back / (Z0 - ZE));
        at.push(n); w.push(t * t * 1.3); d.push(back); // 허리에서 멀수록 더 꺾임
      }
      bent.push({ P, N: g.attributes.normal, at, w, d });
    }
    for (const b of bent) { b.B = b.P.array.slice(); b.M = b.N.array.slice(); }
  };
  const bendAll = (ang) => {
    if (!C.root.visible || (bentAt !== null && Math.abs(bentAt - ang) < 1e-4)) return; // 화면 밖이면 쉰다 (다시 보일 때 맞춘다)
    if (!bent) readyBend();
    bentAt = ang;
    for (const { P, N, B, M, at, w, d } of bent) {
      const p = P.array, q = N.array;
      let last = -1, c = 1, s = 0;
      for (let i = 0; i < at.length; i++) {
        const k = at[i] * 3, x = B[k], nx = M[k], nz = M[k + 2];
        if (w[i] !== last) { last = w[i]; c = Math.cos(ang * last); s = Math.sin(ang * last); } // 같은 고리의 점은 각이 같다
        p[k] = x * c - d[i] * s; p[k + 2] = Z0 - (d[i] * c + x * s);
        q[k] = nx * c + nz * s; q[k + 2] = nz * c - nx * s;
      }
      P.needsUpdate = N.needsUpdate = true;
    }
  };
  // 가슴지느러미: 머리 뒤 옆구리에 둥근 부채 (발처럼 짚음)
  const fins = [-1, 1].map((s) => {
    const f = add(sph(1, 12, 8).scale(0.0016, 0.008, 0.011).translate(0, 0, -0.008), FIN, core, '가슴지느러미', 0.001);
    f.position.set(s * 0.022, 0.016, ZF - 0.03);
    f.rotation.set(0, s * 0.5, s * 0.9);
    return f;
  });
  C.makeFace({ parent: core, ...FACE }, { eye: 0.016, gap: 0.012, y: 0.034, mouth: 'wide', mouthY: 0.019, mouthW: 0.03, mouthH: 0.022, blush: [0.018, 0.025, 0.009] });
  // 눈·입·볼을 진짜 머리 겉면에 그려 넣음: 가물치 머리는 앞으로 갈수록 뾰족해서 둥근 가짜 면에 붙이면 떠 보인다.
  // 그림판을 잘게 나눠 꼭짓점마다 그림판이 바라보는 쪽에서 몸에 광선을 쏘아 닿은 자리에 붙인다
  {
    core.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), v = new THREE.Vector3(), dir = new THREE.Vector3(), nrm = new THREE.Vector3();
    const near = new THREE.Mesh(new THREE.BufferGeometry(), bodyMesh.material), BP = bodyMesh.geometry.attributes.position, BI = bodyMesh.geometry.index.array;
    near.geometry.setAttribute('position', BP);
    core.children.filter((m) => ['눈', '입', '볼'].includes(m.name)).forEach((m, i) => {
      m.geometry.computeBoundingBox();
      const bb = m.geometry.boundingBox, w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y;
      const g = new THREE.PlaneGeometry(w, h, 12, 12).translate((bb.max.x + bb.min.x) / 2, (bb.max.y + bb.min.y) / 2, 0);
      const P = g.attributes.position;
      if (FACE_FIT[i]) P.array.set(FACE_FIT[i]);
      else {
        // 그림판 앞뒤에 있는 몸 삼각형만 추려서 쏜다 (몸 전체 1만 3천 개를 점마다 훑으면 느리다)
        const flat = [], pick = [];
        for (let n = 0; n < BP.count; n++) { m.worldToLocal(bodyMesh.localToWorld(v.fromBufferAttribute(BP, n))); flat.push(v.x, v.y); }
        const out = (t, k, lo, hi) => { const a = flat[BI[t] * 2 + k], b = flat[BI[t + 1] * 2 + k], c = flat[BI[t + 2] * 2 + k]; return Math.max(a, b, c) < lo - 1e-6 || Math.min(a, b, c) > hi + 1e-6; };
        for (let t = 0; t < BI.length; t += 3) if (!out(t, 0, bb.min.x, bb.max.x) && !out(t, 1, bb.min.y, bb.max.y)) pick.push(BI[t], BI[t + 1], BI[t + 2]);
        near.geometry.setIndex(pick);
        near.matrixWorld.copy(bodyMesh.matrixWorld);
        dir.set(0, 0, 1).transformDirection(m.matrixWorld); // 그림판이 바라보는 쪽
        for (let n = 0; n < P.count; n++) {
          v.set(P.getX(n), P.getY(n), 0);
          m.localToWorld(v);
          ray.set(v.clone().addScaledVector(dir, 0.03), dir.clone().negate());
          const hit = ray.intersectObject(near, false)[0];
          if (!hit) continue;
          nrm.copy(hit.face.normal).transformDirection(bodyMesh.matrixWorld);
          v.copy(hit.point).addScaledVector(nrm, m.name === '눈' ? 0.0006 : 0.0004);
          m.worldToLocal(v);
          P.setXYZ(n, v.x, v.y, v.z);
        }
        FACE_FIT[i] = P.array.slice();
      }
      g.computeVertexNormals();
      m.geometry.dispose();
      m.geometry = g;
    });
  }

  hooks.lie = 0.03;
  hooks.topY = TOP;
  hooks.sweatAt = [0.024, 0.055, 0.03];
  hooks.breath = 2.8;
  // ── 진흙 튐: 덩이가 늘어지며 날아가 땅에 철퍽 들쭉날쭉한 자국으로 퍼졌다가 스며듦 ──
  const MUD = new THREE.MeshStandardMaterial({ color: '#5c4630', roughness: 0.55, metalness: 0 }); // 젖은 진흙 (살짝 윤기)
  const MUD_SPOT = new THREE.MeshStandardMaterial({ color: '#4a3826', roughness: 0.7, transparent: true, opacity: 1, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const glob = (() => { // 날아가는 덩이: 앞은 둥글고 뒤로 질척하게 끌림 (울퉁불퉁)
    const r = 0.0055, L = 0.014, pts = [];
    for (let i = 0; i <= 8; i++) { const a = PI - (i / 8) * (PI / 2); pts.push(new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r)); }
    for (let i = 1; i <= 10; i++) { const f = i / 10; pts.push(new THREE.Vector2(Math.max(0.0008, r * Math.pow(1 - f, 1.3) * (1 + 0.15 * Math.sin(f * 9))), f * L)); }
    pts.push(new THREE.Vector2(0, L + 0.0008));
    const g = new THREE.LatheGeometry(pts, 10), P = g.attributes.position, v = new THREE.Vector3();
    for (let n = 0; n < P.count; n++) { v.fromBufferAttribute(P, n); const a = Math.atan2(v.z, v.x); const k = 1 + 0.18 * Math.sin(a * 3 + v.y * 400); P.setXYZ(n, v.x * k, v.y, v.z * k); }
    g.computeVertexNormals();
    return g;
  })();
  const splats = [0, 1, 2].map((seed) => { // 바닥 자국 세 가지: 가운데 덩이에 삐죽 튄 갈래와 작은 점
    const sh = new THREE.Shape(), N = 28;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * PI * 2, r = 1 + 0.22 * Math.sin(a * 3 + seed * 2) + 0.12 * Math.sin(a * 7 + seed) + (Math.sin(a * 5 + seed * 1.3) > 0.7 ? 0.45 : 0);
      i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const g = [new THREE.ShapeGeometry(sh, 4)];
    for (let d = 0; d < 3; d++) { const a = seed * 2.1 + d * 2.3, c = new THREE.CircleGeometry(0.22 + 0.08 * d, 10); c.translate(Math.cos(a) * (1.7 + 0.3 * d), Math.sin(a) * (1.7 + 0.3 * d), 0); g.push(c); }
    return mergeGeometries(g).rotateX(-PI / 2);
  });
  const muds = [];
  const kk = () => (C.fx.parent === C.root ? 1 : C.root.scale.x);
  const floorAt = () => (C.fx.parent === C.root ? 0 : C.root.position.y);
  const UP = new THREE.Vector3(0, 1, 0);
  const fling = (pos, v, size = 1) => {
    const m = new THREE.Mesh(glob, MUD);
    m.userData.noOutline = true; // 땅에 닿으면 모양이 바뀌어서 외곽선 껍질을 따로 두지 않음
    m.castShadow = false;
    m.position.copy(pos);
    C.fx.add(m);
    muds.push({ m, v: v.clone().multiplyScalar(kk()), size: size * kk(), age: 0, pool: null });
  };
  const splash = (obj, y, n, speed = 0.3, size = 1, z = 0) => { // 둘레로 철퍽 튀는 진흙
    const c = C.at(obj, 0, y, z);
    for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, sp = speed * (0.4 + Math.random() * 0.7); fling(c, new THREE.Vector3(Math.cos(a) * sp, 0.3 + Math.random() * 0.35, Math.sin(a) * sp), size * (0.6 + Math.random() * 0.7)); }
  };
  let lastT = null;
  const stepMud = (t) => {
    const dt = lastT === null ? 0 : Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    for (let i = muds.length - 1; i >= 0; i--) {
      const d = muds[i], m = d.m;
      d.age += dt;
      if (d.pool === null) {
        d.v.y -= 1.7 * kk() * dt;
        m.position.addScaledVector(d.v, dt);
        const sp = d.v.length() / kk(), st = Math.min(1.4, sp * 2);
        m.quaternion.setFromUnitVectors(UP, d.v.clone().normalize().negate()); // 날아가는 쪽으로 길쭉
        m.scale.set(d.size / (1 + st * 0.2), d.size * (0.45 + st), d.size / (1 + st * 0.2));
        if (m.position.y < floorAt() + 0.001 * kk() || d.age > 2) { // 철퍽 → 바닥 자국
          m.geometry = splats[i % 3];
          m.material = MUD_SPOT.clone();
          m.quaternion.setFromAxisAngle(UP, Math.random() * PI * 2);
          m.position.y = floorAt() + 0.0025 * kk() + (i % 8) * 0.0001 * kk();
          m.renderOrder = 2;
          d.pool = 0;
          m.scale.setScalar(1e-4);
          continue;
        }
      } else {
        d.pool += dt;
        const r = d.size * 0.006 * (1 - Math.exp(-d.pool * 14)) * (1 + 0.12 * Math.exp(-d.pool * 8)); // 철퍽 퍼짐
        m.scale.set(Math.max(1e-4, r), 1, Math.max(1e-4, r));
        m.material.opacity = d.pool > 1.6 ? Math.max(0, 1 - (d.pool - 1.6) / 0.6) : 1; // 스며 사라짐
        if (m.material.opacity <= 0) { C.fx.remove(m); m.material.dispose(); muds.splice(i, 1); }
      }
    }
  };
  const BUBBLE = mat('#8c7a5a', 0.6); // 흙탕물 거품 (하얀 연기 대신)
  const bubble = (n, size = 0.18) => C.puffs(C.body, 0.0, n, { m: BUBBLE, size, spread: 0.015, rise: 0.012 });
  // 흙탕물 고리: 숨은 자리에서 둥글게 번졌다 사라짐 (몸이 안 보여도 어디 있는지 알 수 있게)
  const RINGG = new THREE.RingGeometry(0.87, 1, 40).rotateX(-PI / 2);
  const rings = [];
  const mudRing = (big = 1) => {
    const m = new THREE.MeshBasicMaterial({ color: '#6b5236', transparent: true, opacity: 0.55, depthWrite: false });
    const o = new THREE.Mesh(RINGG, m);
    o.userData.noOutline = true;
    o.renderOrder = 2;
    const p = C.at(core, 0, 0, -0.025); // 몸 한가운데
    o.position.set(p.x, floorAt() + 0.0015 * kk(), p.z);
    C.fx.add(o);
    rings.push({ o, m, age: 0, big });
  };
  const stepRings = (dt) => {
    for (let i = rings.length - 1; i >= 0; i--) {
      const q = rings[i];
      q.age += dt;
      const a = q.age / 0.9;
      if (a >= 1) { C.fx.remove(q.o); q.m.dispose(); rings.splice(i, 1); continue; }
      q.o.scale.setScalar(kk() * q.big * (0.02 + 0.06 * (1 - (1 - a) ** 2)));
      q.m.opacity = 0.55 * (1 - a);
    }
  };
  hooks.hitFx = () => splash(core, 0.02, 5, 0.25, 0.75);
  hooks.dieFx = () => splash(core, 0.02, 8, 0.35, 0.9);

  let ringT = null;
  hooks.pose = (P, { state, u, t, once }) => {
    stepMud(t);
    stepRings(ringT === null ? 0 : Math.min(0.05, Math.max(0, t - ringT)));
    ringT = t;
    P.tail = Math.sin(t * 3) * 0.25; P.sink = 0; P.flop = 0; // 꼬리 퍼덕 · 진흙에 잠긴 정도 · 쓰러진 뒤 꼬리 파닥
    if (state === 'idle') {
      // 지느러미 살랑 · 가끔 입을 뻐끔 벌려 흙탕물 방울 하나
      P.dorsal = Math.sin(t * 4);
      const c = t % 5;
      if (c > 2 && c < 2.5) { const k = Math.sin(seg(c, 2, 2.5) * PI); P.mouth = k > 0.3 ? 'o' : P.mouth; P.rx = -0.05 * k; }
      if (c > 2.2 && once(`gulp${Math.floor(t / 5)}`, 0)) bubble(1, 0.14);
      return false;
    }
    if (state === 'walk') {
      const f = (u * 2.4) % 1;
      P.tail = Math.sin(u * 2.4 * PI * 2) * 0.7;
      P.ry = Math.sin(u * 2.4 * PI * 2) * 0.12;
      P.y = Math.abs(Math.sin(f * PI)) * 0.01;
      P.dorsal = Math.sin(u * 14);
      P.rz = Math.sin(u * 2.4 * PI * 2 + 0.6) * 0.1; // 퍼덕일 때 몸이 좌우로 뒤척 (꼬리와 반 박자 어긋나게)
      if (f < 0.1 && once(`step${Math.floor(u * 2.4)}`, 0)) splash(core, 0.0, 1, 0.12, 0.5, -0.03); // 내려앉을 때마다 진흙 한 점
      return true;
    }
    if (state === 'dive') {
      // 꼬리를 쳐 쏙 잠김 → 진흙 속에서 머물다 → 퐁 튀어나옴
      P.sink = smooth(seg(u, 0.1, 0.6)) * (1 - smooth(seg(u, 1.8, 2.1)));
      P.tail = Math.sin(u * 30) * 0.8 * (1 - P.sink);
      if (u < 1.8) { P.rx = 0.3 * Math.sin(Math.min(1, seg(u, 0.05, 0.6)) * PI); P.z = 0.03 * P.sink; } // 주둥이부터 비스듬히 미끄러져 들어감
      if (u > 1.8) { const j = seg(u, 1.8, 2.3); P.y = Math.sin(j * PI) * 0.04; P.rx = -0.4 * Math.sin(j * PI); }
      if (once('in', 0.5)) splash(core, 0.01, 8, 0.3, 1, 0.04);
      if (once('b1', 0.85) || once('b2', 1.25) || once('b3', 1.6)) { bubble(2); splash(core, 0.0, 2, 0.08, 0.6, 0.03); } // 숨어 있는 동안 보글보글
      if (once('out', 1.85)) splash(core, 0.01, 9, 0.35);
      for (let i = 0; i < 3; i++) if (once(`ring${i}`, 0.7 + i * 0.38)) mudRing(1 - i * 0.15); // 숨어 있는 자리에 흙탕물 고리가 번짐
      if (u > 2.3) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') {
      const crouch = smooth(seg(u, 0, 0.27));
      const jump = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.15));
      P.eyes = 'angry';
      P.mouth = 'o';
      P.sy *= 1 - 0.15 * crouch * (1 - jump);
      P.tail = -0.8 * crouch * (1 - jump) + Math.sin(u * 40) * 0.5 * jump;
      if (u >= 0.27) {
        P.z = lerp(0.08 * smooth(jump), 0, back);
        P.y = Math.sin(jump * PI) * 0.05 + Math.sin(back * PI) * 0.015;
        P.rx = -0.4 * Math.sin(jump * PI * 2) * (u < 0.47 ? 1 : 0); // 머리를 쳐들고 뛰어올라 → 내려올 땐 주둥이부터 덮침
      }
      if (u >= 0.47 && u < 0.75) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.22 * w; P.sxz = 1 + 0.14 * w; P.mouth = 'grit'; }
      if (once('splat', 0.47)) splash(core, 0.01, 10, 0.4, 1.1, 0.03);
      return true;
    }
    if (state === 'skill') {
      // 물에서 덮치기: 몸을 비틀며 머리부터 쑥 잠수 → 물속에 숨어 잠깐 (물방울 보글) → 닿는 순간(1.4초) 아래에서 펄쩍 튀어 올라 입을 쩍 → 떨어져 제자리
      const HIT = 1.4;
      const down = smooth(seg(u, 0.2, 0.6)); // 잠기기
      const up = smooth(seg(u, 1.18, 1.32)); // 솟아오르기
      P.sink = down * (1 - up);
      const twist = smooth(seg(u, 0, 0.2)) * (1 - down); // 잠기기 전 몸 비틀기
      P.ry = Math.sin(u * 24) * 0.3 * (twist + 0.6 * P.sink);
      P.rx = 0.45 * down * (1 - up); // 머리부터 아래로
      P.tail = Math.sin(u * 30) * 0.8 * (1 - 0.5 * P.sink);
      P.eyes = 'angry';
      P.mouth = 'grit'; // 잠기기 전 이를 앙
      const j = seg(u, 1.22, 1.85); // 튀어 오른 몸이 떠 있는 동안 (꼭대기 1.53초)
      if (u >= 1.22) {
        P.y = Math.sin(j * PI) * 0.07;
        P.rx = -0.6 * Math.sin(j * PI) * (1 - smooth(seg(u, 1.6, 1.85))); // 머리를 쳐들고 위로
        P.tail = Math.sin(u * 40) * 0.7 * (1 - smooth(seg(u, 1.85, 2.3)));
        P.dorsal = 1;
      }
      if (u >= 1.18 && u < 1.85) P.mouth = 'o'; // 튀어 오르며 입을 쩍
      if (u >= 1.85) {
        const w = bounce(u - 1.85, 6, 22); // 떨어져 앞뒤로 살짝 끄덕 (몸 크기는 그대로)
        P.rx = 0.18 * w;
        P.y = Math.abs(w) * 0.004;
        P.mouth = 'grit';
      }
      if (once('in', 0.45)) splash(core, 0.01, 9, 0.35, 1, 0.04); // 잠길 때 진흙이 철퍽
      if (once('bub', 0.75) || once('bub2', 1.0)) bubble(3); // 물속에서 보글
      if (once('sr1', 0.62)) mudRing(1); // 숨은 자리에 흙탕물 고리 (곧 솟구칠 자리)
      if (once('sr2', 0.95)) mudRing(0.8);
      if (once('out', 1.22)) { splash(C.body, 0.01, 11, 0.45, 1); bubble(5, 0.25); } // 솟구치는 흙탕물
      if (once('land', 1.85)) splash(core, 0.01, 7, 0.3);
      return true;
    }
    if (state === 'die' && u > 0.55) { const d = u - 0.55; P.flop = -0.5 * Math.abs(Math.sin(d * 20)) * Math.exp(-3.5 * d); } // 땅에 박히지 않게 위로만 // 배를 뒤집고 누워 꼬리를 파닥파닥 하다 잠잠
    return false;
  };

  hooks.apply = (P) => {
    P.red *= 0.12; // 화날 때 몸이 주황으로 확 물들지 않게 살짝만
    bendAll(P.tail * (1 - P.limp) + P.flop);
    dorsal.scale.y = 1 + 0.15 * (P.dorsal ?? 0) + 0.3 * P.perk;
    for (const f of fins) f.rotation.x = 0.3 * Math.sin(P.tail * 3);
    // 몸이 길어서 바닥 한가운데를 축으로 숙이거나 쳐들면 꼬리·주둥이가 땅에 박힌다.
    // 머리를 쳐들 땐(rx<0) 꼬리 쪽 바닥을, 숙일 땐 주둥이 쪽 바닥을 축으로 돌도록 core 를 옮긴다
    const zp = P.rx < 0 ? -0.085 : 0.045, sn = Math.sin(P.rx), cs = Math.cos(P.rx);
    core.position.set(0, -0.07 * P.sink + zp * sn, zp * (1 - cs));
    core.visible = P.sink < 0.98;
  };

  return C.api;
}
