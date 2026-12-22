// 나무 스태프(화염술사 2차 무기) 디자인 시안: 칸마다 주민이 다른 스태프를 들고 빙글 돈다 (고른 것을 equipment.js 로 옮긴다)
// 시안 스태프는 이 화면에서만 EQUIPMENT·ACTIONS 에 잠깐 끼워 넣는다 (게임 표는 건드리지 않음). 화면: /flamestaff.html
import * as THREE from 'three';
import { createVillager, PRESETS } from './villager/villager.js';
import { ACTIONS } from './villager/actions.js';
import { EQUIPMENT } from './villager/equipment.js';
import { syncToon } from './villager/toon.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// equipment.js 와 같은 도우미 (쥐는 곳이 원점, 손잡이→머리가 +Y)
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, ...o });
function part(geo, material, parent, name, [x, y, z] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  m.castShadow = true;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function grip(tool) {
  const g = new THREE.Group();
  g.rotation.x = PI / 2;
  g.add(tool);
  return g;
}
const flames = []; // 흔들리는 불꽃 (매 장면 크기를 살짝 바꾼다)
// 끝(crystal)은 마법을 쓸 때 빛나는 곳 = 볼이 나가는 자리
function finish(g, crystal) {
  const light = new THREE.PointLight('#ff9a4a', 0, 0.8);
  light.position.copy(crystal.position);
  g.add(light);
  // 끝에 모이는 기 (equipment.js staff 와 같음: 하얀 심 + 겉껍질. 평소엔 숨김, 마법을 모을 때 커진다)
  const orb = new THREE.Group();
  orb.position.copy(crystal.position);
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.08 / 1.7, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff1b0', transparent: true })));
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.13 / 1.7, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff7a2a', transparent: true, opacity: 0.6, depthWrite: false })));
  orb.visible = false;
  g.add(orb);
  g.userData.staff = { crystal, light, orb };
  g.traverse((m) => { if (m.isMesh && m.userData.outlineWidth == null) m.userData.outlineWidth = 0.003; });
  return grip(g);
}
// 굽은 대: 점들을 잇는 관. r0 에 함수를 주면 길이 비율 t(0 밑동 → 1 끝)마다 굵기를 그 함수로
function tube(g, material, pts, r0, r1 = r0, name = '대', cap = true) {
  const rf = typeof r0 === 'function' ? r0 : (t) => r0 + (r1 - r0) * t;
  const curve = new THREE.CatmullRomCurve3(pts);
  const SEG = 96, RAD = 10;
  const geo = new THREE.TubeGeometry(curve, SEG, 1, RAD);
  const p = geo.attributes.position;
  const c = V();
  for (let i = 0; i <= SEG; i++) {
    curve.getPointAt(i / SEG, c);
    const r = rf(i / SEG);
    for (let j = 0; j <= RAD; j++) {
      const k = i * (RAD + 1) + j;
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
    }
  }
  geo.computeVertexNormals();
  part(geo, material, g, name);
  if (cap) { part(new THREE.SphereGeometry(rf(0), 12, 8), material, g, '밑동', pts[0].toArray()); part(new THREE.SphereGeometry(rf(1), 12, 8), material, g, '끝', pts.at(-1).toArray()); }
  return curve;
}
// 물방울 모양 (아래가 둥글고 위가 뾰족): 높이 h, 가장 굵은 반지름 w
function dropGeo(h, w, seg = 14) {
  const prof = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    prof.push(new THREE.Vector2(Math.max(1e-4, w * Math.sin(PI * t ** 0.55)), t * h));
  }
  return new THREE.LatheGeometry(prof, seg);
}
// 불꽃 한 덩이: 바깥 주황 · 안 노랑 · 심 하양 (투명 재질이라 툰·외곽선 없음). 매 장면 흔들린다
function flame(g, [x, y, z], h, w, tilt = 0) {
  const f = new THREE.Group();
  f.position.set(x, y, z);
  f.rotation.z = tilt;
  const layer = (s, color, op) => {
    const m = new THREE.Mesh(dropGeo(h * s, w * s), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false }));
    m.position.y = -h * 0.12 * s;
    f.add(m);
  };
  layer(1, '#ff6a1a', 0.85);
  layer(0.66, '#ffb12e', 0.95);
  layer(0.36, '#fff3c4', 1);
  g.add(f);
  flames.push({ f, ph: Math.random() * 10, sp: 9 + Math.random() * 5 });
  return f;
}
const ring = (g, y, r, color, h = 0.007) => part(new THREE.CylinderGeometry(r, r, h, 12), mat(color, { roughness: 0.35, metalness: 0.5 }), g, '띠', [0, y, 0]);
const glow = (color, emissive, k = 1.2) => mat(color, { roughness: 0.25, emissive, emissiveIntensity: k });

// 긴 스태프: 쥐는 곳(0)이 아래쪽 3분의 1. 밑동 BOTTOM · 머리가 시작하는 곳 TOP
const BOTTOM = -0.24, TOP = 0.42;
const shaftR = (R) => (t) => R * (0.82 + 0.18 * Math.sin(Math.min(1, t / 0.06) * PI / 2)) * (1 - 0.18 * t);

// ① 불씨 보석: 붉은 나무 대 위 금빛 발톱 셋이 붉은 보석을 움켜쥔다
function gemClaw() {
  const g = new THREE.Group();
  const WOOD = mat('#7a3b22', { roughness: 0.8 });
  tube(g, WOOD, [V(0, BOTTOM, 0), V(0, 0.1, 0), V(0, TOP, 0)], shaftR(0.009));
  const GOLD = '#e0b04a';
  ring(g, TOP - 0.004, 0.0105, GOLD, 0.012);
  ring(g, TOP - 0.05, 0.0095, GOLD);
  ring(g, 0.03, 0.0098, GOLD); ring(g, -0.03, 0.0098, GOLD); // 손잡이 위아래
  const CLAW = mat(GOLD, { roughness: 0.35, metalness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    tube(g, CLAW, [V(ca * 0.006, TOP, sa * 0.006), V(ca * 0.026, TOP + 0.03, sa * 0.026), V(ca * 0.024, TOP + 0.06, sa * 0.024), V(ca * 0.011, TOP + 0.078, sa * 0.011)], (t) => 0.003 * (1 - 0.6 * t), 0, '발톱');
  }
  const gem = part(new THREE.OctahedronGeometry(0.024, 0).scale(1, 1.45, 1), glow('#d8261a', '#b81400', 0.5), g, '불씨보석', [0, TOP + 0.042, 0]);
  gem.material.flatShading = true;
  return finish(g, gem);
}
// ② 작은 화로: 대 끝에 쇠 화로 그릇을 달고, 그 안 숯에서 불이 타오른다
function brazier() {
  const g = new THREE.Group();
  tube(g, mat('#5e3a24', { roughness: 0.85 }), [V(0, BOTTOM, 0), V(0, 0.1, 0), V(0, TOP, 0)], shaftR(0.0088));
  const IRON = mat('#4b4a55', { roughness: 0.45, metalness: 0.6 });
  // 그릇: 옆모습을 돌려 만든다 (아래는 좁은 목, 위로 넓게 벌어진 사발)
  const prof = [[0.006, -0.012], [0.01, -0.004], [0.013, 0], [0.024, 0.012], [0.032, 0.03], [0.034, 0.034], [0.03, 0.034], [0.022, 0.016], [0.001, 0.008]].map(([r, y]) => new THREE.Vector2(r, y));
  part(new THREE.LatheGeometry(prof, 14), IRON, g, '화로', [0, TOP, 0]);
  for (let i = 0; i < 4; i++) { // 그릇 테두리 뿔 장식
    const a = (i / 4) * PI * 2 + PI / 4;
    part(new THREE.ConeGeometry(0.0045, 0.016, 6), IRON, g, '뿔', [Math.cos(a) * 0.033, TOP + 0.041, Math.sin(a) * 0.033]);
  }
  ring(g, TOP - 0.03, 0.0102, '#3b3a44', 0.012);
  const coal = part(new THREE.IcosahedronGeometry(0.02, 0), glow('#3a2018', '#ff4a10', 0.7), g, '숯', [0, TOP + 0.026, 0]);
  coal.material.flatShading = true;
  flame(g, [0, TOP + 0.03, 0], 0.075, 0.022);
  flame(g, [0.012, TOP + 0.028, 0.006], 0.045, 0.012, -0.25);
  flame(g, [-0.011, TOP + 0.028, -0.006], 0.05, 0.012, 0.3);
  return finish(g, coal);
}
// ③ 불 고리: 대 끝이 둥글게 말려 고리가 되고, 고리 가운데 불덩이가 떠 있다
function ringFlame() {
  const g = new THREE.Group();
  const WOOD = mat('#8a4a2a', { roughness: 0.8 });
  const RR = 0.04, cy = TOP + RR + 0.008;
  const pts = [V(0, BOTTOM, 0), V(0, 0.1, 0), V(0, TOP, 0)];
  // 대 끝이 앞(+Z)에서 위로 감겨 한 바퀴 가까이 (끝은 안쪽으로 살짝 말림)
  for (let i = 1; i <= 14; i++) {
    const a = -PI / 2 + (i / 14) * PI * 1.75;
    const r = RR * (1 - 0.25 * Math.max(0, (i - 10) / 4));
    pts.push(V(0, cy + Math.sin(a) * r, Math.cos(a) * r));
  }
  tube(g, WOOD, pts, (t) => (t < 0.75 ? shaftR(0.0088)(t) : 0.0088 * (1 - (t - 0.75) * 1.6)));
  ring(g, TOP - 0.01, 0.0102, '#d8a040', 0.012);
  ring(g, 0.03, 0.0098, '#d8a040'); ring(g, -0.03, 0.0098, '#d8a040');
  const orb = part(new THREE.SphereGeometry(0.013, 14, 10), glow('#ffd36a', '#ff8a20', 1.4), g, '불덩이', [0, cy, 0]);
  flame(g, [0, cy - 0.012, 0], 0.05, 0.02);
  return finish(g, orb);
}
// ④ 용암 돌: 까맣게 그을린 대에 주황빛 금이 가 있고, 끝에 갈라진 검은 돌 속에서 용암이 빛난다
function lavaRock() {
  const g = new THREE.Group();
  const CHAR = mat('#2e2624', { roughness: 0.9 });
  tube(g, CHAR, [V(0, BOTTOM, 0), V(0.003, 0.05, 0), V(-0.002, 0.2, 0.002), V(0, TOP, 0)], shaftR(0.0092));
  for (const [y, r] of [[0.12, 0.0091], [0.2, 0.0089], [0.27, 0.0087], [-0.12, 0.0093]]) part(new THREE.TorusGeometry(r, 0.0018, 6, 14).rotateX(PI / 2), glow('#ff7a20', '#ff5a10', 1.6), g, '용암금', [0, y, 0]);
  const ROCK = mat('#262222', { roughness: 0.95, flatShading: true });
  // 검은 돌 조각 넷이 둘러싸고 그 틈으로 빛나는 속이 보인다
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + 0.3;
    const r = part(new THREE.DodecahedronGeometry(0.014, 0).scale(0.8, 1.6, 0.8), ROCK, g, '검은돌', [Math.cos(a) * 0.018, TOP + 0.018 + (i % 2) * 0.008, Math.sin(a) * 0.018]);
    r.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35);
  }
  const core = part(new THREE.IcosahedronGeometry(0.022, 0), glow('#ff7a20', '#e04a08', 0.9), g, '용암', [0, TOP + 0.028, 0]);
  core.material.flatShading = true;
  flame(g, [0, TOP + 0.055, 0], 0.035, 0.01);
  return finish(g, core);
}
// ⑤ 불꽃 조각: 대 끝을 불꽃 모양으로 깎아 칠했다 (빨강 겉잎 둘 · 주황 · 노랑 가운데 잎)
function carvedFlame() {
  const g = new THREE.Group();
  tube(g, mat('#6e3a24', { roughness: 0.8 }), [V(0, BOTTOM, 0), V(0, 0.1, 0), V(0, TOP, 0)], shaftR(0.0088));
  ring(g, TOP - 0.004, 0.0112, '#c83a24', 0.014);
  ring(g, 0.03, 0.0098, '#c83a24'); ring(g, -0.03, 0.0098, '#c83a24');
  const tongue = (h, w, color, [x, y, z], tilt, ry = 0, em = null) => {
    const m = part(dropGeo(h, w, 10), em ? glow(color, em, 0.35) : mat(color, { roughness: 0.5 }), g, '불꽃잎', [x, y, z]);
    m.geometry.scale(1, 1, 0.6);
    m.rotation.set(0, ry, tilt);
    return m;
  };
  tongue(0.06, 0.016, '#d8342a', [0.01, TOP, 0], -0.55);
  tongue(0.06, 0.016, '#d8342a', [-0.01, TOP, 0], 0.55);
  tongue(0.07, 0.017, '#d8342a', [0, TOP, 0.008], 0.1, PI / 2);
  tongue(0.075, 0.016, '#f07a28', [0, TOP + 0.004, 0], 0.15);
  const mid = tongue(0.05, 0.011, '#ffc83a', [0, TOP + 0.01, 0.004], -0.1, 0, '#ff9a20');
  return finish(g, mid);
}
// ⑥ 숯 가지 (고름): 비틀린 가지 끝이 셋으로 갈라져 안의 불을 감싼다. 몸통은 하나, 안의 불만 시안마다 다르다
// 몸통: 가지 셋이 TOP 에서 갈라져 바깥으로 벌어졌다가 위에서 안으로 오므린다 (불 자리: TOP + 0.045 언저리)
const HEART = TOP + 0.045; // 불 가운데 높이
function branchBody(g) {
  const BARK = mat('#4a3226', { roughness: 0.9 });
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(V(Math.sin(t * 9) * 0.004, BOTTOM + (TOP - BOTTOM) * t, Math.cos(t * 7) * 0.003)); }
  tube(g, BARK, pts, shaftR(0.0095));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.4, ca = Math.cos(a), sa = Math.sin(a);
    tube(g, BARK, [V(0, TOP - 0.01, 0), V(ca * 0.02, TOP + 0.02, sa * 0.02), V(ca * 0.033, TOP + 0.052, sa * 0.033), V(ca * 0.02, TOP + 0.088, sa * 0.02)], (t) => 0.006 * (1 - 0.7 * t), 0, '가지');
    // 가지 끝은 불이 옮겨 붙어 빨갛게 탄다
    part(new THREE.SphereGeometry(0.0026, 8, 6), glow('#ff8a30', '#ff5a10', 1.4), g, '탄끝', [ca * 0.02, TOP + 0.088, sa * 0.02]);
  }
}
const anim = []; // 매 장면 부르는 움직임 (t 초)
const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: opacity >= 1 });
// 불꽃 혀: 아래는 둥글고 위는 뾰족, 끝이 옆으로 살짝 휜다 (bend). 앞뒤로 조금 납작
function tongueGeo(h, w, bend = 0, flat = 0.75) {
  const geo = dropGeo(h, w, 12);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = y / h;
    p.setX(i, p.getX(i) + bend * h * t * t);
    p.setZ(i, p.getZ(i) * flat);
  }
  geo.computeVertexNormals();
  return geo;
}
// 겹 불꽃: 바깥 빨강 → 주황 → 노랑 → 하얀 심. 겹마다 가운데 큰 혀 + 옆 작은 혀 (side 개). 혀마다 따로 일렁인다
const FIRE = ['#ff4a1a', '#ff8a1f', '#ffc83a', '#fff2c0'];
function fireCluster(g, [x, y, z], H, W, side = 3, cols = FIRE) {
  const f = new THREE.Group();
  f.position.set(x, y, z);
  g.add(f);
  const S = [1, 0.74, 0.5, 0.28];
  cols.forEach((c, li) => {
    const s = S[li];
    const tongues = [{ h: H * s, w: W * s, a: 0, r: 0, lean: 0, bend: 0.12 }];
    if (li < 2) for (let k = 0; k < side; k++) {
      const a = (k / side) * PI * 2 + li * 0.6;
      tongues.push({ h: H * s * (0.55 + 0.12 * (k % 2)), w: W * s * 0.55, a, r: W * s * 0.42, lean: 0.35, bend: -0.25 });
    }
    for (const tg of tongues) {
      const m = new THREE.Mesh(tongueGeo(tg.h, tg.w, tg.bend), basic(c, li === 0 ? 0.92 : 1));
      m.name = '불꽃';
      m.renderOrder = li; // 안쪽 겹이 나중에 그려져 겉 겹에 묻히지 않게
      const piv = new THREE.Group(); // 혀 밑동을 축으로 기울고 흔들린다
      piv.position.set(Math.cos(tg.a) * tg.r, -H * 0.1 * s, Math.sin(tg.a) * tg.r);
      piv.rotation.y = -tg.a;
      piv.add(m);
      f.add(piv);
      const ph = Math.random() * 10, sp = 7 + Math.random() * 5;
      anim.push((t) => {
        const k = Math.sin(t * sp + ph) * 0.6 + Math.sin(t * sp * 1.9 + ph * 3) * 0.4;
        m.scale.set(1 - k * 0.07, 1 + k * 0.16, 1 - k * 0.07);
        piv.rotation.z = (tg.lean ? -tg.lean : 0) + Math.sin(t * sp * 0.7 + ph) * 0.09;
      });
    }
  });
  return f;
}
// 위로 날아오르며 작아지는 불티 n 개 (높이 rise, 퍼짐 spread)
function risingSparks(g, [x, y, z], n = 6, rise = 0.09, spread = 0.02) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 6, 4), basic(i % 2 ? '#ffd070' : '#ff9a3a'));
    m.name = '불티';
    g.add(m);
    const ph = i / n, sp = 0.55 + (i % 3) * 0.15, a0 = i * 2.4;
    anim.push((t) => {
      const u = (t * sp + ph) % 1;
      const a = a0 + u * 3;
      m.position.set(x + Math.cos(a) * spread * (0.4 + u), y + u * rise, z + Math.sin(a) * spread * (0.4 + u));
      m.scale.setScalar(Math.max(0.01, 1 - u) * (0.7 + 0.3 * Math.sin(t * 20 + i)));
    });
  }
}
// 빛나는 숯덩이 (마법을 쓸 때 빛나는 끝 = crystal)
const coal = (g, y, r = 0.011) => {
  const c = part(new THREE.IcosahedronGeometry(r, 0), glow('#5a2414', '#ff4a10', 0.9), g, '숯', [0, y, 0]);
  c.material.flatShading = true;
  return c;
};

// 가: 활활 불꽃 — 숯덩이 위로 여러 갈래 겹 불꽃이 타오르고 불티가 날아오른다
function fireA() {
  const g = new THREE.Group();
  branchBody(g);
  const c = coal(g, TOP + 0.02);
  fireCluster(g, [0, TOP + 0.022, 0], 0.085, 0.026, 3);
  risingSparks(g, [0, TOP + 0.06, 0], 6, 0.08, 0.018);
  return finish(g, c);
}
// 나: 불씨 구슬 — 가지 가운데 동그란 불 구슬이 숨 쉬듯 커졌다 작아지고, 위로 작은 불꽃 꼬리
function fireB() {
  const g = new THREE.Group();
  branchBody(g);
  const core = part(new THREE.SphereGeometry(0.012, 16, 12), glow('#ffb02a', '#ff7a00', 0.6), g, '불구슬', [0, HEART, 0]);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.019, 18, 12), basic('#ff5a10', 0.55));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.026, 18, 12), basic('#ff8a2a', 0.22));
  shell.position.y = halo.position.y = HEART;
  g.add(shell, halo);
  anim.push((t) => { const k = 1 + Math.sin(t * 3.2) * 0.08; shell.scale.setScalar(k); halo.scale.setScalar(1 + Math.sin(t * 3.2 - 0.6) * 0.12); });
  fireCluster(g, [0, HEART + 0.008, 0], 0.045, 0.014, 0);
  // 구슬 둘레를 비스듬히 도는 불티 둘
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 4), basic('#ffe08a'));
    g.add(m);
    anim.push((t) => { const a = t * 2.6 + i * PI; m.position.set(Math.cos(a) * 0.027, HEART + Math.sin(a) * 0.01 * (i ? -1 : 1), Math.sin(a) * 0.027); });
  }
  risingSparks(g, [0, HEART + 0.03, 0], 3, 0.05, 0.01);
  return finish(g, core);
}
// 다: 소용돌이 불꽃 — 불 리본 두 가닥이 숯덩이 둘레를 나선으로 감아 오르며 돈다
function fireC() {
  const g = new THREE.Group();
  branchBody(g);
  const c = coal(g, TOP + 0.022, 0.012);
  const spin = new THREE.Group();
  spin.position.y = TOP + 0.018;
  g.add(spin);
  [['#ff6a1a', 0], ['#ffc040', PI]].forEach(([col, a0], i) => {
    const pts = [];
    for (let k = 0; k <= 24; k++) { const u = k / 24, a = a0 + u * PI * 2.2, r = 0.02 * (1 - u * 0.75); pts.push(V(Math.cos(a) * r, u * 0.075, Math.sin(a) * r)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 48, 1, 8);
    const p = geo.attributes.position, cc = V();
    for (let k = 0; k <= 48; k++) {
      curve.getPointAt(k / 48, cc);
      const r = 0.0055 * Math.sin(PI * Math.min(1, (k / 48) * 1.15)) + 0.0004; // 가운데가 굵고 두 끝이 가늘다
      for (let j = 0; j <= 8; j++) { const q = k * 9 + j; p.setXYZ(q, cc.x + (p.getX(q) - cc.x) * r, cc.y + (p.getY(q) - cc.y) * r, cc.z + (p.getZ(q) - cc.z) * r); }
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, basic(col, i ? 1 : 0.95));
    m.renderOrder = i;
    spin.add(m);
  });
  anim.push((t) => { spin.rotation.y = -t * 3; spin.scale.y = 1 + Math.sin(t * 6) * 0.08; });
  fireCluster(g, [0, TOP + 0.03, 0], 0.04, 0.012, 0, FIRE.slice(1)); // 가운데 작은 심 불
  risingSparks(g, [0, TOP + 0.085, 0], 4, 0.05, 0.012);
  return finish(g, c);
}
// 라: 불꽃 정령 — 통통한 겹 불꽃에 작은 눈 둘. 가끔 눈을 깜빡인다 (마을 아이들이 좋아할 귀여운 쪽)
function fireD() {
  const g = new THREE.Group();
  branchBody(g);
  const c = coal(g, TOP + 0.018);
  const f = fireCluster(g, [0, TOP + 0.02, 0], 0.075, 0.03, 2, ['#ff5a1a', '#ff9a2a', '#ffd04a']);
  const face = new THREE.Group();
  face.position.set(0, 0.024, 0.0175);
  f.add(face);
  const eyes = [-1, 1].map((sx) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 10, 8).scale(0.8, 1.2, 0.5), basic('#3a1a10'));
    e.position.x = sx * 0.0065;
    e.renderOrder = 5;
    face.add(e);
    return e;
  });
  const cheek = [-1, 1].map((sx) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 6).scale(1.3, 0.8, 0.4), basic('#ff6a4a', 0.8)); m.position.set(sx * 0.011, -0.0055, 0); m.renderOrder = 5; face.add(m); return m; });
  anim.push((t) => {
    const blink = (t % 3.2) < 0.12 ? 0.15 : 1;
    for (const e of eyes) e.scale.y = blink;
    face.position.y = 0.024 + Math.sin(t * 3) * 0.0015;
  });
  risingSparks(g, [0, TOP + 0.07, 0], 4, 0.06, 0.016);
  return finish(g, c);
}

const SAMPLES = [
  { id: 'f_a', make: fireA, title: '가. 활활 불꽃', text: '숯덩이 위로 빨강·주황·노랑 겹 불꽃이 여러 갈래로 일렁이고, 불티가 위로 날아오른다. 가장 "타오르는" 느낌' },
  { id: 'f_b', make: fireB, title: '나. 불씨 구슬', text: '가지 가운데 동그란 불 구슬이 숨 쉬듯 커졌다 작아지고, 위로 작은 불꽃 꼬리. 불티 둘이 둘레를 돈다' },
  { id: 'f_c', make: fireC, title: '다. 소용돌이 불꽃', text: '빨강·노랑 불 리본 두 가닥이 숯덩이를 나선으로 감아 오르며 돈다. 마법다운 움직임' },
  { id: 'f_d', make: fireD, title: '라. 불꽃 정령', text: '통통한 겹 불꽃에 작은 눈과 볼. 가끔 눈을 깜빡이며 둥실거린다. 귀여운 쪽' },
];
for (const s of SAMPLES) {
  EQUIPMENT[s.id] = { label: s.title, right: s.make, carry: [-1.1, 0] };
  ACTIONS[`bolt_${s.id}`] = { ...ACTIONS.staffBolt, equip: s.id };
}

// ── 화면 (staff-samples.js 와 같은 짜임) ──
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f6ece0');
scene.add(new THREE.HemisphereLight(0xfff0e0, 0xffe0c8, 0.85));
const fill = new THREE.DirectionalLight(0xffd2b0, 0.6);
fill.position.set(2.2, 0.9, 1.6);
scene.add(fill);

const GAP = 4;
const grid = document.getElementById('grid');
const params = new URLSearchParams(location.search);
const cells = SAMPLES.map((s, i) => {
  const x = i * GAP;
  const spot = new THREE.Group();
  spot.position.x = x;
  spot.rotation.y = -0.5;
  scene.add(spot);
  const v = createVillager(PRESETS[i % 2 ? 'girl' : 'boy'], { texScale: 0.5, hairSegs: 240 });
  spot.add(v.root);
  v.equip(s.id);
  v.setAction('idle');

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GAP, 4).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#e7c99a', roughness: 1 }));
  floor.position.set(x, 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);
  const key = new THREE.DirectionalLight(0xfff1e0, 1.9);
  key.position.set(x - 1.2, 2.6, 2.2);
  key.target.position.set(x, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.006;
  scene.add(key, key.target);

  const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
  cam.position.set(x + 0.5, 0.8, 4.6); // 주민은 칸 왼쪽, 오른쪽은 확대 화면 자리
  cam.lookAt(x + 0.5, 0.64, 0); // 위쪽은 설명 글 자리

  const el = document.createElement('div');
  el.className = 'cell';
  el.innerHTML = `<h2>${s.title}</h2><p>${s.text}</p>`;
  grid.appendChild(el);
  // 확대 화면 (칸 오른쪽): 멀리 떨어진 곳에 같은 스태프를 하나 더 세워 두고 머리 쪽을 비춘다
  const show = new THREE.Group();
  show.position.set(x, 0, -30);
  const tool = s.make();
  tool.rotation.x = 0; // grip 이 눕힌 것을 다시 세운다 (+Y 가 위)
  tool.scale.setScalar(2.2);
  show.add(tool);
  scene.add(show);
  const close = new THREE.PerspectiveCamera(24, 1, 0.01, 5);
  close.position.set(x, 1.05, -30 + 0.95); // 가지 끝의 불을 크게
  close.lookAt(x, 0.95, -30);
  return { s, v, spot, cam, close, show };
});

let cols = 3, rows = 2;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  cols = w < h || cells.length <= 4 ? 2 : 3;
  rows = Math.ceil(cells.length / cols);
  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
  for (const c of cells) { c.cam.aspect = w / cols / (h / rows); c.cam.updateProjectionMatrix(); }
}
addEventListener('resize', resize);
resize();

let spin = !params.has('still'), casting = false, castT = 0;
const spinBtn = document.getElementById('spin');
spinBtn.classList.toggle('on', spin);
spinBtn.onclick = () => { spin = !spin; spinBtn.classList.toggle('on', spin); };
const castBtn = document.getElementById('cast');
castBtn.onclick = () => {
  casting = !casting;
  castBtn.classList.toggle('on', casting);
  castT = 99;
  if (!casting) for (const c of cells) c.v.setAction('idle');
};

const clock = new THREE.Clock();
let t = 0;
function draw(dt) {
  t += dt;
  castT += dt;
  if (casting && castT > ACTIONS.staffBolt.duration + 0.5) {
    castT = 0;
    for (const c of cells) c.v.setAction(`bolt_${c.s.id}`);
  }
  for (const f of anim) f(t);
  for (const fl of flames) {
    if (fl.spin) { fl.spin.rotation.y = t * 2.2; continue; }
    const k = Math.sin(t * fl.sp + fl.ph) * 0.5 + Math.sin(t * fl.sp * 1.7 + fl.ph * 2) * 0.3;
    fl.f.scale.set(1 - k * 0.08, 1 + k * 0.14, 1 - k * 0.08);
  }
  for (const c of cells) {
    if (spin) c.spot.rotation.y += dt * 0.7;
    c.v.update(t, dt);
    syncToon(c.v.root, true);
    c.show.rotation.y = spin ? t * 0.9 : -0.12; // 멈춰 볼 때는 가지 사이 틈이 정면으로
    syncToon(c.show, true);
  }
  renderer.shadowMap.needsUpdate = true;
  const W = innerWidth, H = innerHeight;
  cells.forEach((c, i) => {
    const cw = W / cols, ch = H / rows;
    const x = (i % cols) * cw, y = H - (Math.floor(i / cols) + 1) * ch;
    renderer.setViewport(x, y, cw, ch);
    renderer.setScissor(x, y, cw, ch);
    renderer.render(scene, c.cam);
    const s = Math.min(cw * 0.5, ch * 0.8);
    renderer.setViewport(x + cw - s - 6, y + 6, s, s);
    renderer.setScissor(x + cw - s - 6, y + 6, s, s);
    renderer.render(scene, c.close);
  });
}
renderer.setAnimationLoop(() => draw(Math.min(clock.getDelta(), 0.05)));
window.__fs = { cells, draw, setSpin: (v) => { spin = v; } }; // draw(초): 창이 숨어 있어도 한 장면 그리기
