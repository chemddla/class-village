// 전격술사 기술마다 다른 번개 길: 줄기는 zap.js 가 그리고, 여기서는 지나는 점만 정한다
// coil 체인 라이트닝(줄기를 감는 가닥) · hoop 체인 라이트닝(몬스터를 가두는 고리) · drawRise 방전(맞은 발밑에서 솟는 번개) · crawl 감전(몸을 타고 기는 실번개)
import * as THREE from 'three';

const TAU = Math.PI * 2;
const rnd = (a) => (Math.random() - 0.5) * 2 * a;
const D = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3();

// a → b 줄기를 나선으로 감는 가닥. turn: 도는 각 (시간에 따라 늘리면 줄기를 타고 흘러가 보인다) · r: 감는 반지름. 양 끝은 줄기로 모인다
export function coil(a, b, turn, r = 0.19) {
  D.subVectors(b, a);
  const len = D.length() || 1, n = Math.max(5, Math.min(18, Math.round(len / 0.24)));
  D.divideScalar(len);
  S.set(-D.z, 0, D.x);
  if (S.lengthSq() < 1e-6) S.set(1, 0, 0);
  S.normalize();
  U.crossVectors(S, D);
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, k = r * Math.min(1, Math.sin(u * Math.PI) * 2.2), q = turn - u * len * 3.6;
    return a.clone().addScaledVector(D, u * len).addScaledVector(S, Math.cos(q) * k).addScaledVector(U, Math.sin(q) * k);
  });
}
// c 가운데의 몸(반지름 r)을 두르는 기운 고리. turn: 기운 쪽이 도는 각
export function hoop(c, r, turn, tilt = 0.55) {
  const n = 10, R = r * 1.15 + 0.1, pts = Array.from({ length: n }, (_, i) => {
    const q = (i / n) * TAU;
    return new THREE.Vector3(c.x + Math.sin(q) * R, c.y + Math.sin(q + turn) * R * tilt, c.z + Math.cos(q) * R);
  });
  pts.push(pts[0].clone()); // 처음과 끝이 이어진 고리
  return pts;
}
// 몸 표면을 타고 기는 짧은 실번개
export function crawl(c, r) {
  const n = 5, R = r * 1.06 + 0.03, a = Math.random() * TAU, long = (1.1 + Math.random() * 1.1) * (Math.random() < 0.5 ? -1 : 1), y0 = rnd(0.6), y1 = rnd(0.7);
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, y = y0 + (y1 - y0) * u + rnd(0.12), k = Math.sqrt(Math.max(0.2, 1 - y * y)), q = a + long * u;
    return new THREE.Vector3(c.x + Math.sin(q) * R * k, c.y + y * R, c.z + Math.cos(q) * R * k);
  });
}

// ── 솟는 번개 ── 땅을 타고 온 전기가 발밑으로 모여들어 몸 바깥을 따라 위로 솟는다 (몸속에서 솟으면 큰 몬스터는 가려져 안 보인다)
export const RISE = 260; // ms: 솟았다 사라질 때까지
// x, z 몸 가운데 · y 땅 높이 · h 솟는 높이 · r 몸 반지름 · n 줄기 수
export function makeRise(x, y, z, h, r, n = 2) {
  const turn = Math.random() * TAU;
  return Array.from({ length: n }, (_, i) => {
    const a = turn + ((i + rnd(0.2)) / n) * TAU, tall = h * (0.8 + Math.random() * 0.3);
    const at = (d, up, q = a) => new THREE.Vector3(x + Math.sin(q) * d, y + up, z + Math.cos(q) * d);
    return [at(r + 0.6, 0.06, a + rnd(0.4)), at(r + 0.12, 0.12), at(r * 1.05 + 0.1, tall * 0.5, a + rnd(0.25)), at(r * 0.75 + 0.1, tall, a + rnd(0.3))];
  });
}
// age: 솟기 시작한 뒤 ms
export function drawRise(zaps, key, bolts, age) {
  if (age < 0 || age >= RISE) return;
  const up = Math.min(1, 0.35 + age / 65), alpha = age < 120 ? 1 : 1 - ((age - 120) / (RISE - 120)) ** 1.4;
  bolts.forEach((p, i) => zaps.set(`${key}_${i}`, up < 1 ? [p[0], p[1], p[1].clone().lerp(p[2], up), p[1].clone().lerp(p[3], up)] : p, { w: 1.2, dots: false, alpha }));
}
