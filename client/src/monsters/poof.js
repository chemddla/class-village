// 몬스터가 쓰러져 사라질 때의 "펑" 먼지 (여러 몬스터가 같이 쓴다)
// 예전: 테두리 진한 매끈한 하얀 공이 고르게 둥글게 퍼짐 → 구슬 고리처럼 보였다
// 지금: 울퉁불퉁한 뭉게 덩이 · 테두리 없음 · 바닥은 흙먼지 빛깔 · 덩이 크기·거리·나오는 때가 제각각이라 서로 겹쳐 한 무더기로 번진다
//   1. 가운데 구름: 밝은 덩이 여럿이 몸 자리에서 겹쳐 부풀며 천천히 떠오른다
//   2. 바닥 흙먼지: 흙빛 덩이가 가까이·멀리 제각각 굴러 나가 낮게 깔린 먼지 더미가 된다 (고리가 아니라 채워진 무더기)
//   3. 꼬리 김: 작은 덩이 몇 개가 늦게 위로 피어올라 흩어진다
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const smooth = (x) => x * x * (3 - 2 * x);
const outBack = (x, s = 1.8) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

// 울퉁불퉁한 뭉게 덩이 (반지름 약 0.02): 공 겉면을 큰 혹 몇 개로 부풀린다. 모양 몇 가지를 미리 만들어 돌려 쓴다
function lumpGeo(seed) {
  let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('normal').deleteAttribute('uv'));
  const bumps = Array.from({ length: 6 }, () => ({ d: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), h: 0.18 + r() * 0.22, w: 3 + r() * 3 }));
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let k = 0.82;
    for (const b of bumps) k += b.h * Math.pow(Math.max(0, v.dot(b.d)), b.w);
    v.multiplyScalar(0.02 * k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
export const LUMPS = [1, 2, 3, 4, 5].map(lumpGeo);
const m = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1 });
const CLOUD = [m('#fffaf0'), m('#fbf3e4'), m('#f4ead8')]; // 몸 자리 구름: 거의 흰 빛
const DIRT = [m('#e2d3b5'), m('#d6c3a0'), m('#c9b48d'), m('#ebdfc8')]; // 바닥 흙먼지: 옅은 흙빛
// 사막에서 쓰는 먼지 색 (cloud 가운데 구름 · dirt 바닥): 하얀 구름은 모래 위에서 동동 떠 보인다
export const DUSTS = {
  sand: { cloud: [m('#f1dfb8'), m('#e8d09f'), m('#dcbf87')], dirt: [m('#dcc293'), m('#d1b482'), m('#c5a572'), m('#e6d3a9')] },
  red: { cloud: [m('#f0d3ac'), m('#e6c194'), m('#dab07f')], dirt: [m('#d9a877'), m('#cb9462'), m('#bd8352'), m('#e6bf92')] }, // 붉은 바위 골짜기
  stone: { cloud: [m('#e6dccb'), m('#d6c9b4'), m('#c5b59c')], dirt: [m('#d8c6a4'), m('#b9a88e'), m('#a89880'), m('#cbb48c')] },
  snow: { cloud: [m('#ffffff'), m('#eef5fb'), m('#dfeaf4')], dirt: [m('#e3edf6'), m('#d3e0ec'), m('#c6d6e4'), m('#f1f6fa')] }, // 눈밭: 푸르스름한 눈가루
  paper: { cloud: [m('#fdf8ec'), m('#f3e9d5'), m('#e6d9bf')], dirt: [m('#dcc293'), m('#d1b482'), m('#e6d3a9'), m('#ebdfc8')] },
};

// look: 먼지 색 (DUSTS 의 이름, 없으면 하얀 구름과 옅은 흙빛)
// fx: 먼지 덩이를 붙일 효과 묶음 · c: 가운데 (효과 좌표) · k: 크기 배율 (몬스터 크기) · floor: 바닥 높이 (효과 좌표) · size: 몸집 배율
// 돌려준 조각들을 몬스터의 효과 목록(parts)에 넣고, 매 장면 stepPoof 로 움직인다 (kind: 'poof')
export function deathPoof(fx, c, k, floor, { size = 1, look = null } = {}) {
  const out = [];
  const s = k * size;
  const cloud = DUSTS[look]?.cloud ?? CLOUD, dirt = DUSTS[look]?.dirt ?? DIRT;
  const put = (mats, x, y, z, v, o) => {
    const mesh = new THREE.Mesh(pick(LUMPS), pick(mats));
    mesh.name = '먼지';
    mesh.castShadow = false;
    mesh.userData.noOutline = true; // 테두리를 두르면 덩이마다 동그라미가 또렷해져 구슬처럼 보인다
    mesh.position.set(x, Math.max(y, floor + 0.004 * s), z);
    mesh.rotation.set(rnd(0, PI * 2), rnd(0, PI * 2), rnd(0, PI * 2));
    mesh.scale.setScalar(0);
    mesh.visible = false;
    fx.add(mesh);
    const flat = o.flat ?? 1;
    out.push({ m: mesh, v, kind: 'poof', age: -o.delay, life: o.life, size: o.size * s, flat, drag: o.drag, lift: o.lift ?? 0, floor: floor + 0.008 * s * flat, ph: rnd(0, PI * 2), spin: rnd(-1.2, 1.2) });
  };
  const dir = () => { const a = rnd(0, PI * 2); return [Math.cos(a), Math.sin(a)]; }; // 방향은 고르게 나누지 않고 아무 데나
  // 1. 가운데 구름: 7덩이가 몸 자리 안쪽에 겹쳐 생겨 조금씩 밀려나며 떠오름
  for (let i = 0; i < 7; i++) {
    const [dx, dz] = dir();
    const r = rnd(0, 0.022) * s, sp = rnd(0.02, 0.09) * s;
    put(cloud, c.x + dx * r, c.y + rnd(-0.012, 0.014) * s, c.z + dz * r,
      new THREE.Vector3(dx * sp, rnd(0.03, 0.09) * s, dz * sp),
      { delay: i === 0 ? 0 : rnd(0, 0.1), life: rnd(0.55, 0.9), size: rnd(0.9, 1.6), drag: 3.5, lift: 0.04 * s });
  }
  // 2. 바닥 흙먼지: 14덩이가 가까이·멀리 제각각 (빠르기를 크게 벌려 고리가 아니라 채워진 더미로)
  for (let i = 0; i < 14; i++) {
    const [dx, dz] = dir();
    const r = rnd(0, 0.03) * s, sp = rnd(0.03, 0.2) * s;
    put(dirt, c.x + dx * r, floor, c.z + dz * r,
      new THREE.Vector3(dx * sp, rnd(0, 0.03) * s, dz * sp),
      { delay: rnd(0, 0.12), life: rnd(0.45, 0.8), size: rnd(0.8, 1.6), flat: rnd(0.6, 0.85), drag: rnd(4, 6) });
  }
  // 3. 꼬리 김: 3덩이가 늦게 작게 위로
  for (let i = 0; i < 3; i++) {
    const [dx, dz] = dir();
    const sp = rnd(0.01, 0.04) * s;
    put(cloud, c.x + dx * 0.01 * s, c.y + 0.02 * s, c.z + dz * 0.01 * s,
      new THREE.Vector3(dx * sp, rnd(0.1, 0.16) * s, dz * sp),
      { delay: rnd(0.12, 0.25), life: rnd(0.7, 1), size: rnd(0.4, 0.7), drag: 2.5, lift: 0.02 * s });
  }
  return out;
}

// 한 장면 움직이기: 늦게 나오는 동안은 숨어 있고, 톡 부풀었다가 퍼지듯 커지며 사그라든다
export function stepPoof(p, dt) {
  if (p.age < 0) { p.m.visible = false; return; }
  const r = Math.min(1, p.age / p.life);
  const d = Math.exp(-p.drag * dt);
  p.v.x *= d; p.v.z *= d;
  p.v.y = p.v.y * d + p.lift * dt;
  p.m.position.addScaledVector(p.v, dt);
  if (p.m.position.y < p.floor) { p.m.position.y = p.floor; p.v.y = 0; }
  const grow = r < 0.16 ? outBack(r / 0.16) : 1; // 톡 부풂
  const fade = r < 0.4 ? 1 : 1 - smooth((r - 0.4) / 0.6); // 뒤에 천천히 꺼짐
  const sz = p.size * grow * fade * (0.85 + 0.5 * r); // 꺼지는 동안에도 퍼지듯 조금씩 커짐
  p.m.visible = sz > 0.001;
  const w = Math.sin(p.age * 8 + p.ph) * 0.08; // 몽글몽글 출렁
  p.m.scale.set(sz * (1 + w), sz * p.flat * (1 - w), sz * (1 - w * 0.5));
  p.m.rotation.y += p.spin * dt;
}
