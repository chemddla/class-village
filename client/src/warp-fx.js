// 텔레포트 (마법사 2차 전직, Space): 도착한 발밑에만 그린다. 떠난 자리와 지나간 길에는 아무것도 두지 않는다 (전격술사는 땅 번개: 아래 boltWarpPts · main.js teleArcs)
// 빙결술사는 ice-fx.js 의 얼음·찬 김·바닥 서리, 화염술사는 fire-nova.js 의 불길을 그대로 쓴다
// 자주 쓰는 기술이라 짧고(0.6초쯤) 낮게 그린다: 캐릭터를 가리지 않게 허리 아래에만
// at(): 캐릭터의 지금 자리 { x, y, z } (y 는 평평한 땅 기준 높이). 곧바로 걸어가도 따라다닌다
// { obj, update(dt) → 살아 있나 } 라 arrows.addBurst 에 넣으면 알아서 돌고 치워진다
import * as THREE from 'three';
import { ICE_KIT } from './ice-fx.js';
import { FIRE_KIT } from './fire-nova.js';
import { curveDrop } from './materials.js';

const { smoothstep, clamp } = THREE.MathUtils;
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
const v = new THREE.Vector3(), d = new THREE.Vector3();
// 무리(g)를 캐릭터 발밑으로 옮긴다 (둥근 지평선·언덕만큼 내리고 올린다)
const stand = (g, p) => g.position.set(p.x, p.y - curveDrop(p.x, p.z), p.z);

// ── 빙결술사 ── 발밑에 눈꽃 서리가 번지고, 얼음 조각과 찬 김이 둘레로 낮게 퍼진다
const ICE_END = 0.62;
export function makeIceWarp(at, light = 0) {
  const { ices, mists, put, sync, free, FLOOR, frostMat } = ICE_KIT, thin = 1 + light, g = new THREE.Group();
  const nB = Math.ceil(10 / thin), nM = Math.ceil(7 / thin);
  const chips = Array.from({ length: nB }, (_, i) => ({ a: (i / nB) * TAU + rnd(-0.25, 0.25), far: rnd(0.5, 0.95), up: rnd(0.12, 0.4), r: rnd(0.018, 0.036), l: rnd(0.08, 0.17) }));
  const puffs = Array.from({ length: nM }, (_, i) => ({ a: (i / nM) * TAU + rnd(-0.3, 0.3), r: rnd(0.15, 0.23) }));
  const ice = ices(nB), mist = mists(nM), mark = new THREE.Mesh(FLOOR, frostMat());
  g.add(mark, ice, mist);
  mark.rotation.y = Math.random() * 6;
  let t = 0;
  const update = (dt) => {
    t += dt;
    if (t >= ICE_END) { free(g); mark.material.dispose(); return false; }
    const p = at(), u = t / ICE_END, out = ease(u * 1.6);
    stand(g, p);
    chips.forEach((c, i) => {
      const r = 0.12 + c.far * out, k = 1 - smoothstep(u, 0.45, 1);
      v.set(Math.cos(c.a) * r, 0.04 + c.up * Math.sin(Math.PI * Math.min(1, u * 1.5)), Math.sin(c.a) * r);
      put(ice, i, v, d.set(Math.cos(c.a), 0.5 - 1.4 * u, Math.sin(c.a)).normalize(), c.r * k, c.l * k, 1, 0, 0.7);
    });
    puffs.forEach((c, i) => {
      const r = 0.15 + 0.5 * out, s = c.r * (0.6 + 0.6 * out);
      put(mist, i, v.set(Math.cos(c.a) * r, c.r * 0.5, Math.sin(c.a) * r), null, s, s, 0.5 * (1 - u) ** 1.5, 5, 0.65);
    });
    mark.position.y = p.y + 0.035 - g.position.y; // 서리는 재질이 땅을 따라 휜다 (ice-fx.js FLOOR): 높이는 평평한 땅 기준
    mark.scale.setScalar(0.85 * ease(t / 0.15) + 0.01);
    mark.material.opacity = 0.9 * (1 - smoothstep(u, 0.4, 1));
    sync(ice, mist);
    return true;
  };
  update(0);
  return { obj: g, update };
}

// ── 화염술사 ── 발 둘레를 불길이 휘돌며 퍼진다. 불덩이는 줄어들지 않고 식으며 꺼진다: 작아지면 구슬처럼 끊겨 보인다
const FIRE_END = 0.62, DEEP = 6;
export function makeFireWarp(at, light = 0) {
  const { fireMesh, free } = FIRE_KIT, n = Math.ceil(10 / (1 + light)), big = 1 + 0.25 * light, g = new THREE.Group();
  const parts = Array.from({ length: n }, (_, i) => ({ a: (i / n) * TAU, r: big * rnd(0.17, 0.23), far: rnd(0.4, 0.52), tall: i % 2 })); // tall: 하나 건너 하나는 도는 쪽으로 누워 솟은 불꽃
  const fire = fireMesh(n), U = fire.material.uniforms, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  // 불 재질은 무리 가운데에서 먼 만큼 붉어진다: 가운데를 땅속 깊이(DEEP) 두어 어디서나 고르게 한다
  U.R.value = 10; U.low.value = DEEP - 0.3; U.freq.value = 4.5; U.wind.value.set(0, 8, 0, 0); // 작은 불이라 결을 잘게, 위로 끓어오르게
  fire.position.y = -DEEP;
  g.add(fire);
  let t = 0;
  const update = (dt) => {
    t += dt;
    if (t >= FIRE_END) { free(g); return false; }
    const u = t / FIRE_END, out = ease(u * 1.5), k = Math.min(1, u * 9);
    stand(g, at());
    U.t.value = t;
    U.cool.value = 0.08 + 0.78 * u ** 1.2;
    parts.forEach((c, i) => {
      const a = c.a + 2.4 * out, R = 0.14 + c.far * out, r = c.r * k * (c.tall ? 0.65 : 0.9);
      v.set(Math.cos(a) * R, DEEP + 0.07 + (0.06 + 0.12 * c.tall) * out, Math.sin(a) * R);
      d.set(-Math.sin(a), c.tall ? 1.2 : 0.1, Math.cos(a)).normalize();
      fire.setMatrixAt(i, m4.compose(v, q.setFromUnitVectors(Z, d), s3.set(r, r, r * (c.tall ? 2.2 : 1.7))));
    });
    fire.instanceMatrix.needsUpdate = true;
    return true;
  };
  update(0);
  return { obj: g, update };
}

// ── 전격술사 ── 땅 번개 한 줄기가 지나는 점들 (그리기는 zap.js, 여러 줄기를 내보내는 것은 main.js teleArcs)
// at: { x, y, z, rot 몸이 보는 쪽 } · leg 1 왼다리 -1 오른다리 · a 뻗는 쪽 · u 0 → 1 뻗은 정도. 다리에서 시작해 발을 타고 땅으로 내려와 바깥으로 기어 나간다
export function boltWarpPts(at, leg, a, u) {
  const gy = at.y + 0.03, lx = at.x + Math.cos(at.rot) * 0.06 * leg, lz = at.z - Math.sin(at.rot) * 0.06 * leg;
  const sa = Math.sin(a), ca = Math.cos(a), len = 0.25 + 0.75 * (1 - (1 - u) ** 3); // 빠르게 뻗다가 느려진다
  const j = () => rnd(-0.025, 0.025);
  const pts = [
    new THREE.Vector3(lx + j(), gy + 0.32, lz + j()), // 무릎께
    new THREE.Vector3(lx + sa * 0.04 + j(), gy + 0.14, lz + ca * 0.04 + j()), // 발목
    new THREE.Vector3(lx + sa * 0.12, gy, lz + ca * 0.12), // 발등에서 땅으로
  ];
  const n = 3;
  for (let k = 1; k <= n; k++) {
    const r = 0.12 + (len - 0.12) * (k / n), side = rnd(-0.125, 0.125);
    pts.push(new THREE.Vector3(lx + sa * r + ca * side, gy + (k < n ? rnd(0, 0.06) : 0), lz + ca * r - sa * side));
  }
  return pts;
}
