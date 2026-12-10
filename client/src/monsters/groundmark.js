// 땅에 붙은 그림 (빨간 예고·웅덩이·싸움터 둘레): 숲 보스(forestboss.js)와 숲 몬스터 스킬(monskill.js)이 같이 쓴다
// 둥근 지평선을 따라 매 장면 꼭짓점 높이를 맞춘다 (chul.js arenaRing 과 같은 방식)
import * as THREE from 'three';
import { curveDrop } from '../materials.js';

const PI = Math.PI;
export const FAN_HALF = 0.6; // 부채꼴 반각 기본값 (라디안, 약 ±34°): 물감 뿌리기·앞발 내려찍기

// loc: 단위 모양 꼭짓점 [x, z] · place(가운데, 방향, 가로 배율, 세로 배율) 로 자리를 정함
export function groundMark(loc, idx, material) {
  const pos = new Float32Array(loc.length * 3);
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = 2;
  mesh.visible = false;
  mesh.frustumCulled = false;
  let cx = 0, cz = 0, yaw = 0, sx = 1, sz = 1;
  return {
    mesh,
    place(x, z, a, kx, kz = kx) { cx = x; cz = z; yaw = a; sx = kx; sz = kz; },
    fit(lift = 0.05) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      for (let i = 0; i < loc.length; i++) {
        const lx = loc[i][0] * sx, lz = loc[i][1] * sz;
        const x = cx + lx * c + lz * s, z = cz - lx * s + lz * c;
        pos[i * 3] = x; pos[i * 3 + 1] = -curveDrop(x, z) + lift; pos[i * 3 + 2] = z;
      }
      attr.needsUpdate = true;
    },
  };
}
// 부채꼴(fan, 반각 half) · 둥근 판(disc, wob 이면 가장자리가 울퉁불퉁) · 띠(ring, 안쪽 반지름 inner) · 직선(lane: 가로 -1~1, 앞으로 0~1)
export function shape(kind, { inner = 0.9, wob = 0, half = FAN_HALF } = {}) {
  const loc = [], idx = [];
  if (kind === 'lane') {
    const N = 16;
    for (let k = 0; k <= N; k++) { loc.push([-1, k / N], [1, k / N]); if (k < N) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }
  } else if (kind === 'ring') {
    const N = 128;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * PI * 2;
      loc.push([Math.sin(a) * inner, Math.cos(a) * inner], [Math.sin(a), Math.cos(a)]);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
  } else {
    const N = kind === 'fan' ? 24 : 40;
    loc.push([0, 0]);
    for (let i = 0; i <= N; i++) {
      const a = kind === 'fan' ? -half + (2 * half * i) / N : (i / N) * PI * 2;
      const r = 1 + wob * (Math.sin(a * 3 + 1.3) * 0.6 + Math.sin(a * 5 + 0.4) * 0.4);
      loc.push([Math.sin(a) * r, Math.cos(a) * r]);
      if (i < N) idx.push(0, i + 1, i + 2);
    }
  }
  return [loc, idx];
}
export const warnMat = (o, color = '#ff4a3a') => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
// 예고 한 벌: 옅은 바탕(다 찼을 때 크기) + 진한 속(차오름). opts 는 shape 에 (ring 의 inner · fan 의 half) · color
// ring 은 속이 바깥으로 커지지 않고 진하기만 (안쪽 빈 곳이 안전한 자리라 모양을 그대로 보여 준다)
export function warning(kind, { color, ...opts } = {}) {
  const [loc, idx] = shape(kind, opts);
  const back = groundMark(loc, idx, warnMat(0.18, color)), fill = groundMark(loc, idx, warnMat(0.4, color));
  return {
    meshes: [back.mesh, fill.mesh],
    // k: 차오른 정도 0~1 (0 이하면 숨김)
    show(x, z, a, sx, sz, k) {
      const on = k > 0;
      back.mesh.visible = fill.mesh.visible = on;
      if (!on) return;
      back.place(x, z, a, sx, sz); back.fit(0.05);
      if (kind === 'lane') fill.place(x, z, a, sx, sz * k); else if (kind === 'ring') fill.place(x, z, a, sx, sz); else fill.place(x, z, a, sx * k, sz * k);
      fill.fit(0.06);
      fill.mesh.material.opacity = kind === 'ring' ? 0.1 + 0.45 * k : 0.3 + 0.25 * k;
    },
    hide() { back.mesh.visible = fill.mesh.visible = false; },
  };
}
