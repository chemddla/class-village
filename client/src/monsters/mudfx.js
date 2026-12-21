// 진흙 효과 (늪 몬스터 공용): 질척한 덩이가 늘어지며 날아가 땅에 철퍽 → 들쭉날쭉한 자국으로 퍼졌다 스며듦 · 흙탕물 고리
// 가물치(gamul.js)에서 쓰던 방식을 떼어 옴. 쓰는 쪽은 hooks.pose 맨 앞에서 step(t) 를 불러 준다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PI } from './forestkit.js';

const UP = new THREE.Vector3(0, 1, 0);

export function createMudFx(C, { color = '#5c4630', spot = '#4a3826', ring = '#6b5236', scale = 1 } = {}) {
  const MUD = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0 }); // 젖은 진흙 (살짝 윤기)
  const MUD_SPOT = new THREE.MeshStandardMaterial({ color: spot, roughness: 0.7, transparent: true, opacity: 1, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const glob = (() => { // 날아가는 덩이: 앞은 둥글고 뒤로 질척하게 끌림 (울퉁불퉁)
    const r = 0.0055 * scale, L = 0.014 * scale, pts = [];
    for (let i = 0; i <= 8; i++) { const a = PI - (i / 8) * (PI / 2); pts.push(new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r)); }
    for (let i = 1; i <= 10; i++) { const f = i / 10; pts.push(new THREE.Vector2(Math.max(0.0008 * scale, r * Math.pow(1 - f, 1.3) * (1 + 0.15 * Math.sin(f * 9))), f * L)); }
    pts.push(new THREE.Vector2(0, L + 0.0008 * scale));
    const g = new THREE.LatheGeometry(pts, 10), P = g.attributes.position, v = new THREE.Vector3();
    for (let n = 0; n < P.count; n++) { v.fromBufferAttribute(P, n); const a = Math.atan2(v.z, v.x); const k = 1 + 0.18 * Math.sin(a * 3 + v.y * 400 / scale); P.setXYZ(n, v.x * k, v.y, v.z * k); }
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
  const fling = (pos, v, size = 1) => {
    const m = new THREE.Mesh(glob, MUD);
    m.userData.noOutline = true; // 땅에 닿으면 모양이 바뀌어서 외곽선 껍질을 따로 두지 않음
    m.castShadow = false;
    m.position.copy(pos);
    C.fx.add(m);
    muds.push({ m, v: v.clone().multiplyScalar(kk()), size: size * kk(), age: 0, pool: null });
  };
  // 둘레로 철퍽 튀는 진흙 (obj 기준 y·z 자리에서 n 덩이)
  // rad: 몸 가장자리에서 튀어 나가게 (가운데서 나오면 덩이가 몸을 뚫고 지나가 얼룩처럼 보였다)
  const splash = (obj, y, n, speed = 0.3, size = 1, z = 0, up = 0.3, rad = 0) => {
    const c = C.at(obj, 0, y, z);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, sp = speed * (0.4 + Math.random() * 0.7);
      const p = c.clone().add(new THREE.Vector3(Math.cos(a) * rad * kk(), 0, Math.sin(a) * rad * kk()));
      fling(p, new THREE.Vector3(Math.cos(a) * sp, up + Math.random() * 0.35, Math.sin(a) * sp), size * (0.6 + Math.random() * 0.7));
    }
  };
  // 흙탕물 고리: 땅 위로 둥글게 번졌다 사라짐
  const RINGG = new THREE.RingGeometry(0.87, 1, 40).rotateX(-PI / 2);
  const rings = [];
  const mudRing = (obj, big = 1, z = 0) => {
    const m = new THREE.MeshBasicMaterial({ color: ring, transparent: true, opacity: 0.55, depthWrite: false });
    const o = new THREE.Mesh(RINGG, m);
    o.userData.noOutline = true;
    o.renderOrder = 2;
    const p = C.at(obj, 0, 0, z);
    o.position.set(p.x, floorAt() + 0.0015 * kk(), p.z);
    C.fx.add(o);
    rings.push({ o, m, age: 0, big });
  };
  let lastT = null;
  const step = (t) => {
    const dt = lastT === null ? 0 : Math.min(0.05, Math.max(0, t - lastT));
    if (lastT !== null && t < lastT - 0.2) { // 시간이 처음으로 돌아가면 (동작을 다시 틀 때) 남은 진흙을 치움
      for (const d of muds) { C.fx.remove(d.m); if (d.pool !== null) d.m.material.dispose(); }
      for (const q of rings) { C.fx.remove(q.o); q.m.dispose(); }
      muds.length = 0; rings.length = 0;
    }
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
        const r = d.size * 0.006 * scale * (1 - Math.exp(-d.pool * 14)) * (1 + 0.12 * Math.exp(-d.pool * 8)); // 철퍽 퍼짐
        m.scale.set(Math.max(1e-4, r), 1, Math.max(1e-4, r));
        m.material.opacity = d.pool > 1.6 ? Math.max(0, 1 - (d.pool - 1.6) / 0.6) : 1; // 스며 사라짐
        if (m.material.opacity <= 0) { C.fx.remove(m); m.material.dispose(); muds.splice(i, 1); }
      }
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const q = rings[i];
      q.age += dt;
      const a = q.age / 0.9;
      if (a >= 1) { C.fx.remove(q.o); q.m.dispose(); rings.splice(i, 1); continue; }
      q.o.scale.setScalar(kk() * q.big * (0.02 + 0.06 * (1 - (1 - a) ** 2)));
      q.m.opacity = 0.55 * (1 - a);
    }
  };
  return { splash, mudRing, step, MUD };
}
