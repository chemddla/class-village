// 손맛 연출: 먼지·조각·별빛 파티클, 휘두르기 궤적(잔상), 히트스톱, 맞은 물체 흔들기
// 파티클은 종류별 InstancedMesh 두 개(불투명 조각·반짝이)로 한 번에 그려 그리기 횟수가 늘지 않는다.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ELEMENTS } from '../../shared/world.js';

const MAX = 700;
const m4 = new THREE.Matrix4();
const qq = new THREE.Quaternion();
const ee = new THREE.Euler();
const sv = new THREE.Vector3();
const pv = new THREE.Vector3();
const cc = new THREE.Color();
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (L) => L[Math.floor(Math.random() * L.length)];

// 3단계 만화풍 명암 (캐릭터와 같은 톤)
const gradient = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

// 쓰는 칸 수(n)만 그래픽 장치에 올린다. 예전에는 효과가 하나도 없어도 매 장면 칸 전부(700개분)를 다시 올리고 그리기도 불렀다
function showUsed(mesh, n) {
  mesh.count = n;
  mesh.visible = n > 0;
  if (!n) return;
  for (const [a, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) {
    if (!a) continue;
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * size);
    a.needsUpdate = true;
  }
}

// 목록에서 keep(항목)이 false 인 것을 빼고 앞으로 당긴다 (filter 와 같지만 매 장면 새 배열을 만들지 않는다)
function keepIf(list, keep) {
  let n = 0;
  for (let i = 0; i < list.length; i++) if (keep(list[i])) list[n++] = list[i];
  list.length = n;
}

const fv = new THREE.Vector3();
const rollQ = new THREE.Quaternion();
const Z_AXIS = new THREE.Vector3(0, 0, 1);
class Pool {
  // face: 늘 카메라를 보게 세운다 (둥근 빛무리 그림판. FX.cam 의 방향을 그대로 쓴다)
  // roll: 카메라를 본 채로 빙글 돈다 · pull: 카메라 쪽으로 당기는 거리(m). 납작한 그림이 맞은 몸에 반쯤 묻혀 잘리지 않게
  constructor(scene, geo, mat, face = false, { roll = false, pull = 0 } = {}) {
    this.face = face;
    this.roll = roll;
    this.pull = pull;
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.list = [];
  }

  add(p) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push(p);
  }

  update(dt) {
    const L = this.list;
    let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) { // 땅에 닿으면 통 튀고 미끄러짐
        p.y = p.floor;
        p.vy *= -0.35;
        p.vx *= 0.55; p.vz *= 0.55;
        p.spin *= 0.5;
      }
      const k = p.age / p.life;
      // follow: 따라가는 것(캐릭터)이 처음 자리에서 움직인 만큼 옮겨 그린다 (빛가루가 그 자리에 남지 않고 따라다닌다)
      let fx = 0, fy = 0, fz = 0;
      if (p.follow) { p.follow(fv); fx = fv.x - p.ox; fy = fv.y - p.oy; fz = fv.z - p.oz; }
      // puff: 부풀었다가 사그라듦 · 나머지: 끝에서 오그라듦
      const s = p.size * (p.puff ? Math.min(1, k * 6) * (1 - k * k) * (0.7 + k * 0.6) : 1 - k ** 3);
      if (this.face && FX.cam) qq.copy(FX.cam.quaternion);
      else qq.setFromEuler(ee.set(p.rx + p.spin * p.age, p.ry + p.spin * 0.7 * p.age, 0));
      pv.set(p.x + fx, p.y + fy, p.z + fz);
      if (this.pull && FX.cam) pv.addScaledVector(gv.copy(Z_AXIS).applyQuaternion(FX.cam.quaternion), this.pull);
      if (this.roll) qq.multiply(rollQ.setFromAxisAngle(Z_AXIS, p.rx + p.spin * 0.5 * p.age));
      m4.compose(pv, qq, sv.set(s * p.sx, s * p.sy, s * p.sz));
      this.mesh.setMatrixAt(n, m4);
      this.mesh.setColorAt(n, cc.setHex(p.color));
      L[n++] = p;
    }
    L.length = n;
    showUsed(this.mesh, n);
  }
}

// ── 휘두르기 궤적 / 공중제비 잔상: 두 점(a: 안쪽, b: 바깥쪽)을 매 장면 받아 반투명 띠로 잇는다 ──
const SUB = 4; // 표본 사이를 곡선으로 몇 칸 나눌지 (빠른 휘두르기는 몇 장면뿐이라 각지지 않게)
const XYZ = ['x', 'y', 'z'];
function cr(p0, p1, p2, p3, t, out) {
  const t2 = t * t;
  const t3 = t2 * t;
  for (const k of XYZ) {
    out[k] = 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
      + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
  }
  return out;
}

const TA = new THREE.Vector3(), TB = new THREE.Vector3(), TC = new THREE.Vector3(); // 자국 계산용 (매 장면 새로 만들지 않게)
export class Trail {
  constructor(scene, { life = 0.15, color = 0xffffff, alpha = 0.7, max = 24 } = {}) {
    this.life = life;
    this.alpha = alpha;
    this.max = max;
    this.samples = [];
    this.spare = []; // 지난 표본 칸 (다시 씀)
    const verts = (max - 1) * SUB + 1;
    this.pos = new Float32Array(verts * 2 * 3);
    this.col = new Float32Array(verts * 2 * 4);
    const idx = [];
    for (let i = 0; i < verts - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(idx);
    geo.setDrawRange(0, 0);
    this.rgb = new THREE.Color(color);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  push(t, a, b) {
    const last = this.samples[this.samples.length - 1];
    if (last && last.t === t) return; // 히트스톱 중에는 같은 표본을 또 넣지 않음
    // 표본 칸은 다시 쓴다 (휘두르는 동안 매 장면 새 물체를 만들지 않게)
    const s = this.samples.length >= this.max ? this.samples.shift() : this.spare.pop() ?? { t: 0, a: new THREE.Vector3(), b: new THREE.Vector3() };
    s.t = t; s.a.copy(a); s.b.copy(b);
    this.samples.push(s);
  }

  update(t) {
    const S = this.samples;
    while (S.length && t - S[0].t > this.life) this.spare.push(S.shift());
    const geo = this.mesh.geometry;
    if (S.length < 2) { geo.setDrawRange(0, 0); return; }
    let v = 0;
    const P = this.pos, C = this.col, { r, g, b } = this.rgb;
    const put = (A, B, st) => {
      const fade = Math.max(0, 1 - (t - st) / this.life);
      // 끝으로 갈수록(오래된 쪽) 가늘어지도록 안쪽 점을 바깥으로 당긴다
      const inner = TA.copy(A).lerp(B, (1 - fade) * 0.8);
      const p = v * 6, c = v * 8;
      P[p] = inner.x; P[p + 1] = inner.y; P[p + 2] = inner.z; P[p + 3] = B.x; P[p + 4] = B.y; P[p + 5] = B.z;
      C[c] = r; C[c + 1] = g; C[c + 2] = b; C[c + 3] = fade * this.alpha * 0.25;
      C[c + 4] = r; C[c + 5] = g; C[c + 6] = b; C[c + 7] = fade * this.alpha;
      v++;
    };
    for (let i = 0; i < S.length - 1; i++) {
      const p0 = S[Math.max(0, i - 1)];
      const p1 = S[i];
      const p2 = S[i + 1];
      const p3 = S[Math.min(S.length - 1, i + 2)];
      for (let j = 0; j < SUB; j++) {
        const f = j / SUB;
        put(cr(p0.a, p1.a, p2.a, p3.a, f, TB), cr(p0.b, p1.b, p2.b, p3.b, f, TC), p1.t + (p2.t - p1.t) * f);
      }
    }
    const L = S[S.length - 1];
    put(L.a, L.b, L.t);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.setDrawRange(0, (v - 1) * 6);
  }

  // 남은 자국을 바로 지운다 (주인이 자세 계산을 쉬어 update 가 더 불리지 않을 때)
  clear() {
    if (!this.samples.length) return;
    this.spare.push(...this.samples.splice(0));
    this.mesh.geometry.setDrawRange(0, 0);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}

// 파티클 종류: 색 목록과 움직임
const KINDS = {
  soil: { colors: [0xe6cfa6, 0xd9bd8e, 0xf0dfbe], puff: true, size: [0.08, 0.17], g: -0.4, drag: 4, life: [0.25, 0.45], speed: [0.8, 1.8], up: [0.15, 0.5] }, // 땅을 훑는 흙먼지 (파쇄참 충격파)
  dust: { colors: [0xfff8ea, 0xf3ead6, 0xffffff], puff: true, size: [0.09, 0.16], g: -0.6, drag: 4, life: [0.35, 0.6], speed: [0.6, 1.6], up: [0.2, 0.8] },
  sand: { colors: [0xbd9760, 0xa8824c, 0xd4b57f, 0xeedcb2], size: [0.04, 0.085], g: 11, drag: 1.6, life: [0.5, 0.85], speed: [1.2, 2.8], up: [1.2, 2.8] }, // 사막 모래 알갱이 (모래 바닥에 묻히지 않게 바닥보다 진한 색을 섞음)
  sandpuff: { colors: [0xe6d0a4, 0xdabf8c, 0xcdad78], puff: true, lump: true, size: [0.12, 0.24], g: -0.25, drag: 3.6, life: [0.45, 0.85], speed: [0.6, 1.9], up: [0.15, 0.7] }, // 모래먼지 덩이 (사막에서는 하얀 dust 대신)
  redsand: { colors: [0xb87a4c, 0xa2683e, 0xd39c6c, 0xf0cfa4], size: [0.04, 0.085], g: 11, drag: 1.6, life: [0.5, 0.85], speed: [1.2, 2.8], up: [1.2, 2.8] }, // 붉은 바위 골짜기의 모래
  redpuff: { colors: [0xe9c08f, 0xdcab78, 0xcd9862], puff: true, lump: true, size: [0.12, 0.24], g: -0.25, drag: 3.6, life: [0.45, 0.85], speed: [0.6, 1.9], up: [0.15, 0.7] },
  crumb: { colors: [0xffffff, 0xf5a3b2, 0x93cbe4, 0xd9d3c8], size: [0.045, 0.08], g: 11, drag: 1.4, life: [0.55, 0.9], speed: [0.9, 2.4], up: [1.2, 2.8], flat: true }, // 지우개 가루 (쇠똥구리)
  scrap: { colors: [0xffffff, 0xfbf3e2, 0xe6dac2], size: [0.07, 0.12], g: 2.4, drag: 3, life: [0.8, 1.3], speed: [0.7, 1.8], up: [0.9, 2.2], flat: true }, // 찢어진 휴지 조각 (미라냥)
  plume: { colors: [0x5a3b28, 0x7f573a, 0xf4ece0], size: [0.07, 0.11], g: 2, drag: 3.2, life: [0.9, 1.4], speed: [0.8, 2], up: [1, 2.4], flat: true }, // 독수리 깃털
  shave: { colors: [0xff6b5a, 0xffb53a, 0x4f9df0, 0xb06ee0, 0xe7c48f], size: [0.04, 0.075], g: 8, drag: 1.8, life: [0.5, 0.85], speed: [0.8, 2.2], up: [1, 2.4], flat: true }, // 색연필 부스러기 (선인장)
  lead: { colors: [0x4a4650, 0x68626e], size: [0.03, 0.055], g: 10, drag: 1.6, life: [0.4, 0.7], speed: [0.6, 1.6], up: [0.8, 1.8] }, // 연필심 가루 (컴퍼스 전갈)
  colorpaper: { colors: [0xe0402e, 0xee8412, 0xeebf12, 0x3fa535, 0x2380cc, 0x8a4fcf], size: [0.06, 0.1], g: 2, drag: 3, life: [0.7, 1.1], speed: [0.8, 2], up: [1, 2.4], flat: true }, // 색종이 조각 (도마뱀)
  soot: { colors: [0x9c8d7d, 0xb0a292, 0x86776a], puff: true, lump: true, size: [0.06, 0.12], g: -1.6, drag: 2.6, life: [0.6, 1], speed: [0.1, 0.4], up: [0.4, 0.9] }, // 그을린 자리에서 오르는 연기
  wood: { colors: [0xc8925a, 0xa8743f, 0xe2b97f], size: [0.045, 0.08], g: 14, drag: 1, life: [0.6, 0.9], speed: [1.5, 3.2], up: [2.2, 4], flat: true },
  leaf: { colors: [0x7cc35a, 0x9bd66f, 0x5fae4a], size: [0.06, 0.09], g: 2.2, drag: 3.5, life: [0.9, 1.4], speed: [0.8, 2], up: [0.5, 1.8], flat: true },
  stone: { colors: [0xc9c4ba, 0xa9a398, 0xe4e0d8], size: [0.04, 0.08], g: 16, drag: 1, life: [0.5, 0.8], speed: [1.6, 3.4], up: [2, 3.8] },
  petal: { colors: [0xff9fb8, 0xfff07a, 0xffffff, 0xc7a8ff], size: [0.04, 0.06], g: 1.6, drag: 3.5, life: [0.8, 1.2], speed: [0.6, 1.5], up: [1, 2.2], flat: true },
  bleed: { colors: [0xd8323c, 0xa81e2a, 0xff5a5f], size: [0.035, 0.06], g: 12, drag: 1.2, life: [0.4, 0.65], speed: [0.5, 1.4], up: [1, 2] }, // 출혈 핏방울 (어쌔신)
  snowpuff: { colors: [0xffffff, 0xe4eef8, 0xcfdfee], puff: true, lump: true, size: [0.1, 0.2], g: -0.1, drag: 3.2, life: [0.45, 0.8], speed: [0.6, 1.6], up: [0.3, 1] }, // 설산: 발에 차인 눈가루
  chalk: { colors: [0xffffff, 0xf4f1ea, 0xe6e2d8, 0xf6c9c4], puff: true, lump: true, size: [0.12, 0.24], g: -0.25, drag: 2.6, life: [0.7, 1.2], speed: [0.8, 2.2], up: [0.3, 1.1] }, // 분필 가루 (딱따구리)
  frost: { colors: [0xd8f4ff, 0xffffff, 0xa9e0f6], puff: true, size: [0.12, 0.24], g: -0.3, drag: 3, life: [0.6, 1], speed: [0.9, 2.2], up: [0.1, 0.6] }, // 찬 김 (담비)
  yarn: { colors: [0xf0b48a, 0xd98a5c, 0xf7d3b5], size: [0.05, 0.09], g: 6, drag: 2, life: [0.6, 1], speed: [0.8, 2], up: [1, 2.4], flat: true }, // 털실 보푸라기 (알파카)
  splash: { colors: [0xbfe8ff, 0xffffff, 0x8fd3f7], size: [0.04, 0.075], g: 12, drag: 1.2, life: [0.45, 0.7], speed: [0.8, 2], up: [2.5, 4.2] },
  surf: { colors: [0x8fd3f7, 0xbfe8ff, 0x5fb4e4, 0xffffff], size: [0.09, 0.17], g: 12, drag: 1.1, life: [0.55, 0.85], speed: [1.4, 3], up: [2.6, 4.6] }, // 소라게 파도의 굵은 물방울
  foam: { colors: [0xffffff, 0xeaf8ff, 0xcdeaf8], puff: true, lump: true, size: [0.14, 0.26], g: -0.2, drag: 3.2, life: [0.5, 0.85], speed: [1, 2.2], up: [0.2, 0.7] }, // 물거품
  sunray: { colors: [0xffd23f, 0xffb52e, 0xfff0a0], glow: true, size: [0.07, 0.13], g: -1.2, drag: 2.6, life: [0.45, 0.8], speed: [0.4, 1.4], up: [0.8, 2.2] }, // 파라오의 햇살
  spark: { colors: [0xfff27a, 0xffd21a, 0xffffff], glow: true, size: [0.035, 0.06], g: 0, drag: 6, life: [0.15, 0.3], speed: [2, 4], up: [-0.5, 0.5] }, // 감전 (STATUS.shock): 몸 둘레에 파직 튀는 짧은 노란 불꽃
  mud: { colors: [0x6b5232, 0x84663e, 0x4f3b22, 0xa8d3e8], size: [0.07, 0.14], g: 14, drag: 0.9, life: [0.6, 0.95], speed: [2, 4.5], up: [3, 6.5] }, // 보스가 쿵 내려앉을 때 높이 튀는 진흙덩이 (물방울 조금)
  miasma: { colors: [0x8fc23a, 0x74a82c, 0xa6d24a, 0x9a72cc], puff: true, size: [0.45, 0.8], g: -0.35, drag: 2.5, life: [1.1, 1.7], speed: [0.1, 0.45], up: [0.15, 0.5] }, // 독 안개 덩어리 (크고 느리게 피어오름)
  poison: { colors: [0x9cd24e, 0x7cb342, 0xc8e86a, 0xa77ad8], puff: true, size: [0.07, 0.12], g: -0.8, drag: 3, life: [0.6, 1], speed: [0.2, 0.6], up: [0.4, 1] }, // 중독 (STATUS.poison): 연둣빛·보랏빛 독 거품이 몽글몽글 떠오름
  ink: { colors: [0x26304a, 0x3a4560, 0x1a2236], size: [0.04, 0.07], g: 8, drag: 1.5, life: [0.4, 0.6], speed: [0.4, 1], up: [0.6, 1.4] }, // 시야 가림 (STATUS.blind): 머리에서 튀는 먹물 방울
  goo: { colors: [0xf2b53a, 0xe89a1f, 0xffd36b], size: [0.06, 0.1], g: 3, drag: 2, life: [0.6, 0.9], speed: [0.3, 0.7], up: [0.1, 0.4] }, // 느려짐 (STATUS.slow): 발밑에 뚝뚝 떨어지는 끈적한 꿀빛 방울
  pour: { colors: [0xbfe8ff, 0xffffff, 0x8fd3f7], size: [0.025, 0.045], g: 9, drag: 0.4, life: [0.6, 0.9], speed: [0.35, 0.8], up: [-0.5, 0.1] }, // 물뿌리개 주둥이에서 졸졸 떨어지는 물줄기
  paint: { colors: [0xff5a5f, 0xffd23f, 0x3dbb6a, 0x4f8de8, 0xb06ee0, 0xff8fc0], size: [0.05, 0.09], g: 12, drag: 1.2, life: [0.5, 0.8], speed: [1, 2.4], up: [2, 3.6] }, // 물감통 대장: 알록달록 물감 방울
  flame: { colors: [0xffb347, 0xff7a2a, 0xff4a1f, 0xfff1b0], glow: true, size: [0.07, 0.13], g: -1.5, drag: 3, life: [0.35, 0.65], speed: [1.2, 3.2], up: [0.6, 2] }, // 파이어볼 화염 폭발 불꽃 (위로 피어오름)
  star: { colors: [0xfff27a, 0xffe14d, 0xffffff], star: true, size: [0.07, 0.12], g: 3, drag: 2.5, life: [0.45, 0.7], speed: [1.6, 3], up: [0.8, 2.2] },
  cloud: { colors: [0xffffff, 0xfff6fa, 0xffeef4], puff: true, size: [0.2, 0.32], g: -0.3, drag: 5, life: [0.8, 1.1], speed: [0.9, 1.8], up: [0.1, 0.6] }, // 미용실 펑 구름 (크고 오래)
  warp: { colors: [0xb98cff, 0x7dd6ff, 0xffffff, 0x8f6bff], glow: true, halo: true, size: [0.08, 0.14], g: -1.2, drag: 2.2, life: [0.45, 0.75], speed: [1.6, 3.2], up: [0.05, 0.4] }, // 텔레포트 (발밑에 낮게 깔렸다가 조금만 떠오른다): 보랏빛·하늘빛 빛가루가 둘레에서 솟아오른다
  // 빙결술사 텔레포트: 둥근 빛무리 대신 눈꽃 결정 무리 (flake 풀: 여섯 갈래 눈꽃 그림, 늘 카메라를 본다)
  warp_ice: { colors: [0xffffff, 0xcfefff, 0x8fd8ff, 0xe8f8ff], flake: true, size: [0.07, 0.12], g: -1.0, drag: 2.2, life: [0.5, 0.85], speed: [1.6, 3.2], up: [0.05, 0.4] },
  warp_fire: { colors: [0xff3a1a, 0xe8480c, 0xff6a2a, 0xffb070], glow: true, halo: true, size: [0.08, 0.14], g: -1.2, drag: 2.2, life: [0.45, 0.75], speed: [1.6, 3.2], up: [0.05, 0.4] }, // 화염술사 텔레포트: 붉은 불빛 가루
  sparkle: { colors: [0xffffff, 0xfff6c2, 0xd8f4ff], glow: true, size: [0.05, 0.09], g: -0.8, drag: 3, life: [0.5, 0.8], speed: [0.4, 1.2], up: [0.4, 1.4] },
};
// 텔레포트 빛가루 (warp_속성): 2차 전직 속성 색으로. 따로 정한 것(warp_fire)이 없으면 그 속성의 진한 색·밝은 색으로 만든다
for (const [el, E] of Object.entries(ELEMENTS)) {
  if (el === 'neutral' || KINDS[`warp_${el}`]) continue;
  const hex = (c) => parseInt(c.slice(1), 16);
  KINDS[`warp_${el}`] = { ...KINDS.warp, colors: [hex(E.deep), hex(E.color), hex(E.deep), 0xffffff] };
}

// 몬스터를 맞힌 별 (FX.hitStars): [개수, 크기, 나가는 빠르기, 남는 시간, 색들] 묶음. 큰 별은 느긋하게, 작은 별은 빠르게 튀어 크고 작은 것이 섞인다
const HIT_STARS = {
  normal: [
    [1, [0.125, 0.14], [1.7, 2.2], [0.6, 0.7], [0xffe14d]],
    [2, [0.08, 0.095], [1.8, 2.8], [0.5, 0.6], [0xfff27a, 0xffe14d]],
    [4, [0.045, 0.06], [2.4, 4], [0.35, 0.5], [0xffffff, 0xfff27a]],
  ],
  // 치명타: 주황 별이 앞장서고 더 많이, 더 멀리
  crit: [
    [2, [0.165, 0.19], [2, 2.8], [0.7, 0.8], [0xff8a2e]],
    [3, [0.1, 0.12], [2.2, 3.6], [0.55, 0.7], [0xffb03a, 0xffe14d]],
    [7, [0.05, 0.07], [3, 5], [0.4, 0.55], [0xffffff, 0xffe14d, 0xffb03a]],
  ],
};

// ── 기 모으기 빛줄기: 둘레 여기저기에서 가는 노란 선이 한 점(몽둥이)으로 쭉 빨려 들어간다 ──
// 선 하나는 길쭉한 막대: 바깥에서 출발해 점점 빨라지며 가운데로 모이고, 다가갈수록 짧고 가늘어진다
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const gv = new THREE.Vector3();
const STREAK_COLORS = [0xffe14d, 0xfff3a0, 0xffc21a];
class Streaks {
  constructor(scene) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, 200);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
    this.list = [];
    this.gathers = [];
  }

  // target(out): 모이는 자리를 out 에 담아 돌려준다 (매 장면 다시 물어 움직이는 몽둥이를 따라간다). alive(): false 가 되면 그만
  // colors: 줄기 색 (없으면 노란 기)
  start(target, { dur = 0.16, rate = 70, radius = [0.8, 1.3], life = 0.16, alive = () => true, colors = STREAK_COLORS } = {}) {
    this.gathers.push({ target, dur, rate, radius, life, alive, colors, t: 0, acc: 0 });
  }

  update(dt) {
    keepIf(this.gathers, (g) => {
      if (!g.alive()) return false;
      g.t += dt;
      g.acc += g.rate * dt;
      for (; g.acc >= 1; g.acc -= 1) {
        // 방향은 둘레 아무 데나, 다만 땅속에서 올라오지 않게 아래쪽은 덜
        const a = Math.random() * Math.PI * 2;
        const y = Math.random() * 1.5 - 0.5;
        const d = new THREE.Vector3(Math.cos(a), y, Math.sin(a)).normalize();
        this.list.push({ g, d, r0: rnd(...g.radius), age: 0, life: g.life * rnd(0.85, 1.15), color: g.colors[Math.floor(Math.random() * g.colors.length)] });
      }
      return g.t < g.dur;
    });
    let n = 0;
    const L = this.list;
    for (let i = 0; i < L.length && n < 200; i++) {
      const s = L[i];
      s.age += dt;
      const k = s.age / s.life;
      if (k >= 1 || !s.g.alive()) continue;
      const r = s.r0 * (1 - k * k); // 점점 빨라지며 모인다
      const len = Math.min(0.6, 0.15 + r * 0.5);
      const w = 0.045 * (1 - k * 0.6);
      s.g.target(gv);
      pv.copy(s.d).multiplyScalar(r + len / 2).add(gv);
      qq.setFromUnitVectors(Y_AXIS, s.d);
      m4.compose(pv, qq, sv.set(w, len, w));
      this.mesh.setMatrixAt(n, m4);
      this.mesh.setColorAt(n, cc.setHex(s.color));
      L[n++] = s;
    }
    L.length = n;
    showUsed(this.mesh, n);
  }
}

// 뭉게 덩이 (모래먼지·연기): 큰 덩이는 각진 조각이면 돌멩이처럼 보여 매끈하고 울퉁불퉁하게
function lumpGeo() {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('normal').deleteAttribute('uv')), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.88 + 0.17 * Math.sin(x * 4.1 + 0.7) * Math.sin(y * 3.7 + 1.9) + 0.14 * Math.sin(z * 4.6 + x * 2.2);
    p.setXYZ(i, x * k, y * k * 0.86, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export const FX = {
  pools: null,
  scene: null,
  stop: 0,

  init(scene) {
    this.scene = scene;
    const solid = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradient });
    // 반짝이 (spark·flame·sparkle): 길쭉한 마름모 + 빛나 보이게 명암 없이
    const glowGeo = new THREE.OctahedronGeometry(1, 0).scale(0.45, 1, 0.45);
    const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });
    // 빛무리: 가운데가 진하고 가장자리로 흐려지는 둥근 빛 (늘 카메라를 본다. 빛을 더하지 않는다: 겹치면 색이 하얗게 날아가서)
    const halo = document.createElement('canvas');
    halo.width = halo.height = 64;
    const hx = halo.getContext('2d');
    const grad = hx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.8)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.25)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    hx.fillStyle = grad;
    hx.fillRect(0, 0, 64, 64);
    const haloMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(halo), transparent: true, depthWrite: false, toneMapped: false });
    // 눈꽃: 여섯 갈래 + 곁가지, 은은하게 번진 테두리 (흰색으로 그려 두고 입자마다 색을 입힌다)
    const flake = document.createElement('canvas');
    flake.width = flake.height = 64;
    const fx = flake.getContext('2d');
    fx.translate(32, 32);
    fx.strokeStyle = '#fff';
    fx.lineCap = 'round';
    fx.shadowColor = 'rgba(255,255,255,0.9)';
    fx.shadowBlur = 4;
    for (let i = 0; i < 6; i++) {
      fx.save();
      fx.rotate((i / 6) * Math.PI * 2);
      fx.lineWidth = 4; fx.beginPath(); fx.moveTo(0, 0); fx.lineTo(0, -26); fx.stroke();
      fx.lineWidth = 3;
      for (const [y, l] of [[-11, 7], [-19, 5]]) { fx.beginPath(); fx.moveTo(0, y); fx.lineTo(l, y - l); fx.moveTo(0, y); fx.lineTo(-l, y - l); fx.stroke(); }
      fx.restore();
    }
    const flakeMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(flake), transparent: true, depthWrite: false, toneMapped: false });
    // 통통한 별 (star): 모서리를 굵은 선으로 둥글리고 캐릭터처럼 짙은 갈색 테두리를 두른다 (속은 흰색으로 그려 두고 입자마다 색을 입힌다)
    const star = document.createElement('canvas');
    star.width = star.height = 128;
    const sx = star.getContext('2d');
    sx.translate(64, 66);
    sx.lineJoin = 'round';
    sx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 23 : 41;
      sx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    sx.closePath();
    sx.lineWidth = 33; sx.strokeStyle = '#4a3525'; sx.stroke();
    sx.lineWidth = 20; sx.strokeStyle = sx.fillStyle = '#fff'; sx.stroke(); sx.fill();
    const starTex = new THREE.CanvasTexture(star);
    starTex.colorSpace = THREE.SRGBColorSpace;
    const starMat = new THREE.MeshBasicMaterial({ map: starTex, transparent: true, depthWrite: false, toneMapped: false });
    this.pools = {
      star: new Pool(scene, new THREE.PlaneGeometry(1.4, 1.4), starMat, true, { roll: true, pull: 0.4 }), // 예전 다이아몬드와 비슷한 크기
      flake: new Pool(scene, new THREE.PlaneGeometry(2.6, 2.6), flakeMat, true),
      solid: new Pool(scene, new THREE.IcosahedronGeometry(1, 0), solid),
      lump: new Pool(scene, lumpGeo(), solid),
      glow: new Pool(scene, glowGeo, glow),
      halo: new Pool(scene, new THREE.PlaneGeometry(2.6, 2.6), haloMat, true),
    };
    this.streaks = new Streaks(scene);
  },

  // kind 종류를 n개 (x,y,z)에서 터뜨림. dir: [dx, dz] 쪽으로 더 많이 · floor: 바닥 높이 · spread: 흩어지는 각
  // follow(out): 따라갈 것의 지금 자리를 out 에 담는다 (주면 빛가루가 그것을 따라 움직인다)
  burst(kind, n, x, y, z, { dir = null, floor = y - 1, spread = Math.PI, power = 1, ring = false, follow = null } = {}) {
    if (!this.pools) return;
    const K = KINDS[kind];
    const pool = K.flake ? this.pools.flake : K.halo ? this.pools.halo : K.star ? this.pools.star : K.glow ? this.pools.glow : K.lump ? this.pools.lump : this.pools.solid;
    const base = dir ? Math.atan2(dir[0], dir[1]) : 0;
    for (let i = 0; i < n; i++) {
      const a = ring ? (i / n) * Math.PI * 2 + rnd(-0.2, 0.2) : base + rnd(-spread, spread);
      const sp = rnd(...K.speed) * power;
      const s = rnd(...K.size);
      pool.add({
        x: x + Math.sin(a) * 0.05, y, z: z + Math.cos(a) * 0.05,
        vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: rnd(...K.up) * power,
        g: K.g, drag: K.drag, floor, puff: !!K.puff,
        age: 0, life: rnd(...K.life), size: s,
        sx: 1, sy: K.flat ? 0.35 : 1, sz: K.flat ? 0.75 : 1,
        rx: rnd(0, 6.28), ry: rnd(0, 6.28), spin: K.puff ? 0 : rnd(-14, 14),
        color: K.colors[Math.floor(Math.random() * K.colors.length)],
        ...(follow ? { follow, ...(follow(fv), { ox: fv.x, oy: fv.y, oz: fv.z }) } : {}),
      });
    }
  },

  // 몬스터를 맞힌 순간의 별: 사방으로 고르게 튄다. crit: 치명타 · power: 튀는 세기
  hitStars(x, y, z, { crit = false, power = 1, floor = y - 1 } = {}) {
    if (!this.pools) return;
    for (const [n, size, speed, life, colors] of HIT_STARS[crit ? 'crit' : 'normal']) {
      const turn = rnd(0, Math.PI * 2), lift = Math.random(); // 같은 묶음끼리 옆으로도 위아래로도 고르게 벌린다 (큰 별이 겹쳐 한 덩어리로 보이지 않게)
      for (let j = 0; j < n; j++) {
        const a = turn + ((j + rnd(-0.25, 0.25)) / n) * Math.PI * 2;
        const sp = rnd(...speed) * power * 0.8;
        this.pools.star.add({
          x: x + Math.sin(a) * 0.2, y: y + rnd(-0.12, 0.16), z: z + Math.cos(a) * 0.2,
          vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: (0.5 + 2.7 * ((lift + j * 0.618) % 1)) * power,
          g: 4, drag: 2.5, floor, puff: false,
          age: 0, life: rnd(...life), size: rnd(...size), sx: 1, sy: 1, sz: 1,
          rx: rnd(0, 6.28), ry: 0, spin: rnd(4, 12) * (Math.random() < 0.5 ? -1 : 1),
          color: pick(colors),
        });
      }
    }
  },

  trail(opts) { return new Trail(this.scene, opts); },

  // 기 모으기: 노란 빛줄기들이 target 자리로 모여든다 (Streaks.start 참고)
  gather(target, opts) { this.streaks?.start(target, opts); },

  // 히트스톱: 이 시간만큼 캐릭터·파티클을 멈춘다 (카메라는 계속 움직임)
  hitstop(sec) { this.stop = Math.max(this.stop, sec); },
  simDt(dt) {
    if (this.stop > 0) { this.stop -= dt; return 0; }
    return dt;
  },

  // 맞은 물체 흔들기: 맞은 쪽(dx, dz)으로 휘청였다가 흔들흔들 멈춘다
  shakes: [],
  shake(obj, dx, dz, power = 1) {
    if (!obj.userData.shakeBase) obj.userData.shakeBase = obj.rotation.clone();
    keepIf(this.shakes, (s) => s.obj !== obj);
    this.shakes.push({ obj, t: 0, dx, dz, power });
  },

  // 데미지 숫자: (x,y,z)에서 톡 튀어 커졌다가 위로 떠오르며 사라진다 (테두리 두른 굵은 글씨, 벽에 안 가림)
  nums: [],
  // big: 크기 배수 (치명타·약점은 크게, 반감은 작게). true 는 1.4배
  // 다 뜬 숫자 그림판은 버리지 않고 모아 두었다가 다시 쓴다 (예전에는 숫자마다 그림판·그림·재질을 새로 만들고 버려,
  // 여럿이 한꺼번에 때리면 그래픽 장치에 새 그림 자리를 잡느라 화면이 끊겼다). 같은 크기라 다시 그린 것만 덮어 올린다
  spareNums: [],
  damage(n, x, y, z, color = '#fff27a', big = false) {
    if (!this.scene) return;
    let sp = this.spareNums.pop();
    if (!sp) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 80; // '빗나감' 세 글자가 들어가는 폭. 더 긴 글은 아래에서 글자를 줄여 넣는다
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
      sp.renderOrder = 12;
    }
    const tex = sp.material.map;
    const ctx = tex.image.getContext('2d');
    ctx.clearRect(0, 0, 256, 80);
    const font = (px) => `bold ${px}px "Maplestory","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
    ctx.font = font(64);
    // 길면(+12345 XP · 보호막 +120) 테두리까지 그림판에 다 들어가게 글자를 줄인다
    const px = Math.min(64, Math.floor((64 * 240) / ctx.measureText(String(n)).width));
    ctx.font = font(px);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(6, (10 * px) / 64);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3d2f22';
    ctx.strokeText(String(n), 128, 42);
    ctx.fillStyle = color;
    ctx.fillText(String(n), 128, 42);
    tex.needsUpdate = true;
    sp.material.opacity = 1;
    sp.position.set(x + rnd(-0.15, 0.15), y, z + rnd(-0.15, 0.15));
    this.scene.add(sp);
    this.nums.push({ sp, t: 0, y: sp.position.y, s: big === true ? 1.4 : big || 1 });
  },

  update(dt) {
    if (!this.pools) return;
    this.pools.solid.update(dt);
    this.pools.lump.update(dt);
    this.pools.glow.update(dt);
    this.pools.star.update(dt);
    this.pools.halo.update(dt);
    this.pools.flake.update(dt);
    this.streaks.update(dt);
    keepIf(this.nums, (d) => {
      d.t += dt;
      const k = d.t / 0.8;
      if (k >= 1) { d.sp.removeFromParent(); if (this.spareNums.length < 32) this.spareNums.push(d.sp); else { d.sp.material.map.dispose(); d.sp.material.dispose(); } return false; }
      const pop = d.t < 0.12 ? 0.6 + (d.t / 0.12) * 0.6 : 1.2 - Math.min(0.2, (d.t - 0.12) * 2); // 톡 커졌다가 살짝 줄어듦
      d.sp.scale.set(1.2 * pop * d.s, 0.375 * pop * d.s, 1);
      d.sp.position.y = d.y + 0.7 * (1 - (1 - k) ** 2);
      d.sp.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      return true;
    });
    keepIf(this.shakes, (s) => {
      s.t += dt;
      const b = s.obj.userData.shakeBase;
      const w = 0.16 * s.power * Math.sin(s.t * 34) * Math.exp(-s.t * 7);
      s.obj.rotation.set(b.x + s.dz * w, b.y, b.z - s.dx * w);
      if (s.t > 0.8) { s.obj.rotation.copy(b); return false; }
      return true;
    });
  },
};
