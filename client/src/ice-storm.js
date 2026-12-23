// 아이스스톰 (빙결술사 Lv 35, SKILLS.iceStorm): 내 둘레 원형 장판에 도는 얼음 바람. 얼음 결정·찬 김·바닥 서리는 ice-fx.js 것을 그대로 쓴다
// 바닥 서리 원(맞는 넓이 그대로) + 낮게 휘도는 바람결 세 겹 + 찬 김 + 같이 도는 얼음 조각. 캐릭터와 몬스터가 가리지 않게 허리 아래를 짙게 한다
// { obj, update(dt) → 살아 있나 } 라 arrows.addBurst 에 넣으면 알아서 돌고 치워진다
import * as THREE from 'three';
import { ICE_KIT } from './ice-fx.js';
import { curveDrop } from './materials.js';

const { ices, mists, put, sync, free, FLOOR, frostMat } = ICE_KIT;
const { clamp } = THREE.MathUtils;
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

// 꼭짓점마다 짙기가 다른 띠들을 한 모양으로 잇는다. strips: [{ n, at(u) → [x, y, z, x2, y2, z2, 짙기, 짙기2] }]
function ribbons(strips) {
  const pos = [], col = [], idx = [];
  for (const { n, at } of strips) {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const [x, y, z, x2, y2, z2, a, b] = at(i / n);
      pos.push(x, y, z, x2, y2, z2);
      col.push(1, 1, 1, a, 1, 1, 1, b);
      if (i < n) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 4)).setIndex(idx);
  return g;
}
// 바람결 한 겹: 앞(진행 쪽)이 굵고 꼬리가 가는 호 여러 줄. 반지름 1 을 장판 반지름으로 늘려 쓴다 (높이는 m 그대로)
const gust = (arcs) => ribbons(arcs.map(([r, y, a0, len, w]) => ({ n: 26, at(u) {
  const a = a0 + len * u, k = Math.sin(Math.PI * u ** 1.7), rr = r + 0.05 * (1 - u), c = Math.cos(a), s = Math.sin(a), h = w * k;
  return [c * rr, y - h * 0.5 + 0.12 * u, s * rr, c * (rr + 0.012), y + h * 0.5 + 0.12 * u, s * (rr + 0.012), 0.95 * k, 0.35 * k];
} })));
const GUSTS = [ // [모양, 도는 빠르기(라디안/초), 색]
  [gust([[0.95, 0.2, 0, 2.1, 0.34], [0.9, 0.42, 1.5, 1.9, 0.26], [0.96, 0.26, 3.1, 2.2, 0.36], [0.88, 0.6, 4.7, 1.7, 0.22]]), 3.6, '#58b4f5'],
  [gust([[0.7, 0.4, 0.6, 2.2, 0.28], [0.78, 0.75, 2.7, 1.8, 0.2], [0.66, 0.24, 4.4, 2.1, 0.3], [0.82, 0.3, 1.9, 1.6, 0.2]]), 4.8, '#ffffff'],
  [gust([[0.44, 0.3, 0.2, 2.4, 0.22], [0.5, 0.7, 2.4, 2, 0.16], [0.4, 0.5, 4.3, 2.1, 0.18]]), 6.2, '#a5dcff'],
];
const EDGE = ribbons([ // 맞는 넓이의 가장자리: 안쪽으로 옅어지는 띠
  { n: 72, at: (u) => { const c = Math.cos(u * TAU), s = Math.sin(u * TAU); return [c * 0.86, 0, s * 0.86, c * 0.985, 0, s * 0.985, 0, 0.75]; } },
  { n: 72, at: (u) => { const c = Math.cos(u * TAU), s = Math.sin(u * TAU); return [c * 0.985, 0, s * 0.985, c, 0, s, 0.75, 0]; } },
]);
const windMat = (color) => new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
function wind(geo, color, order) {
  const m = new THREE.Mesh(geo, windMat(color));
  m.renderOrder = order; // 캐릭터 눈(투명 그림)보다 나중에 (ice-fx.js 와 같은 까닭)
  m.frustumCulled = false;
  m.userData.noOutline = true;
  return m;
}

const v = new THREE.Vector3(), d = new THREE.Vector3();
const FADE = 0.45; // 멈춘 뒤 바깥으로 흩어지는 시간(초)
// at(): 지금 자리 { x, y, z } (y 는 땅 높이) · alive(): 아직 쓰는 중인지 · R: 반지름(m) · light: 가벼운 모드 1
export function makeIceStorm(at, alive, R, light = 0) {
  const g = new THREE.Group();
  const nI = light ? 18 : 40, nM = light ? 12 : 26;
  const ice = ices(nI), mist = mists(nM);
  const mark = new THREE.Mesh(FLOOR, frostMat()), edge = wind(EDGE, '#e9f8ff', 3);
  mark.position.y = 0.035; edge.position.y = 0.05;
  mark.userData.noOutline = true;
  const gusts = GUSTS.slice(0, light ? 2 : 3).map(([geo, w, color]) => { const m = wind(geo, color, 12); g.add(m); return { m, w }; });
  g.add(mark, edge, ice, mist);
  const shards = Array.from({ length: nI }, (_, i) => ({ a: i * 2.4, r: R * Math.sqrt(rnd(0.12, 0.92)), y: 0.12 + 0.95 * Math.random() ** 1.6, w: rnd(3.4, 5.6), l: rnd(0.2, 0.44), ph: Math.random() * TAU }));
  const puffs = Array.from({ length: nM }, (_, i) => ({ a: i * 2.4, r: R * Math.sqrt(rnd(0.1, 0.88)), y: rnd(0.1, 0.34), w: rnd(1.9, 3), s: rnd(0.36, 0.62), ph: Math.random() * TAU }));
  let t = 0, off = 0;
  const update = (dt) => {
    t += dt;
    if (off || !alive()) off += dt; // 한 번 멈추면 다시 살아나지 않는다
    if (off >= FADE) {
      free(g);
      for (const m of [mark, edge, ...gusts.map((o) => o.m)]) m.material.dispose();
      return false;
    }
    if (!off) { const p = at(); g.position.set(p.x, p.y - curveDrop(p.x, p.z), p.z); } // 멈춘 뒤에는 그 자리에 남아 흩어진다
    const grow = 1 - (1 - clamp(t / 0.35, 0, 1)) ** 3, out = off / FADE, on = grow * (1 - out) ** 1.5, wide = grow * (1 + 0.22 * out);
    mark.scale.setScalar(R * 1.03 * grow);
    mark.rotation.y = -t * 0.35;
    mark.material.opacity = 0.62 * on;
    edge.scale.set(R * grow, 1, R * grow);
    edge.material.opacity = (0.75 + 0.2 * Math.sin(t * 8)) * on;
    for (const { m, w } of gusts) { m.rotation.y = -t * w; m.scale.set(R * wide, 1, R * wide); m.material.opacity = 0.85 * on; }
    shards.forEach((s, i) => {
      const a = s.a + t * s.w, r = s.r * wide, bob = 0.08 * Math.sin(t * 3 + s.ph);
      const k = on * (0.75 + 0.25 * Math.sin(t * 5 + s.ph));
      put(ice, i, v.set(Math.cos(a) * r, s.y + bob, Math.sin(a) * r), d.set(-Math.sin(a), 0.18, Math.cos(a)).normalize(), s.l * 0.2 * k, s.l * k, 1, 0, 0.8); // 뾰족한 끝이 도는 쪽을 본다
    });
    puffs.forEach((p, i) => {
      const a = p.a + t * p.w, r = p.r * wide, s = p.s * (0.85 + 0.15 * Math.sin(t * 2 + p.ph));
      put(mist, i, v.set(Math.cos(a) * r, p.y, Math.sin(a) * r), d.set(-Math.sin(a), 0, Math.cos(a)), s * 0.62, s * 1.7, 0.62 * on, 2.6, 0.7);
    });
    sync(ice, mist);
    return true;
  };
  update(0);
  return { obj: g, update };
}
// 로딩 화면에서 셰이더를 미리 만들 견본 (main.js warmJobs)
export const iceStormSample = () => wind(EDGE, '#ffffff', 3);
