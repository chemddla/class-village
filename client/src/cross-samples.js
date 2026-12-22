// 나무 십자가(힐러 1차 무기) 디자인 시안: 칸마다 주민이 다른 십자가를 들고 빙글 돈다 (고른 것을 equipment.js 로 옮긴다)
// 시안 십자가는 이 화면에서만 EQUIPMENT·ACTIONS 에 잠깐 끼워 넣는다 (게임 표는 건드리지 않음). 화면: /cross.html
import * as THREE from 'three';
import { createVillager, PRESETS } from './villager/villager.js';
import { ACTIONS } from './villager/actions.js';
import { EQUIPMENT } from './villager/equipment.js';
import { syncToon } from './villager/toon.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// equipment.js 와 같은 도우미 (쥐는 곳이 원점, 손잡이→머리가 +Y). 십자가 앞면은 +Z, 가로대는 ±X
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, ...o });
const wood = (color) => mat(color, { roughness: 0.8 });
const glow = (color, emissive) => mat(color, { roughness: 0.3, emissive, emissiveIntensity: 0.5 });
function part(geo, material, parent, name, [x, y, z] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  m.castShadow = true;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// 크기: 나무 지팡이(26cm)보다 짧고 통통하게. 주먹이 ±4cm 를 가리니 가로대는 그 위로 넉넉히 띄운다
const SIZE = 1.25; // 통째로 키우는 배수 (그대로면 주민 손에서 무늬가 안 보인다)
const BOTTOM = -0.055, CY = 0.118; // 손잡이 밑 · 가로대 가운데 높이
const TOP = CY + 0.062, ARM = 0.058; // 꼭대기 · 가로대 반쪽 길이

// 모서리를 둥글린 다각형 (r: 둥근 정도, 짧은 변에서는 절반까지만)
function roundPoly(pts, r) {
  const s = new THREE.Shape();
  const n = pts.length;
  pts.forEach((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const cut = (q) => {
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), k = Math.min(r, L / 2) / L;
      return [p[0] + dx * k, p[1] + dy * k];
    };
    const p0 = cut(a), p1 = cut(b);
    if (i) s.lineTo(...p0); else s.moveTo(...p0);
    s.quadraticCurveTo(...p, ...p1);
  });
  s.closePath();
  return s;
}
// 십자 윤곽: w 가운데 반폭 · e 끝 반폭 (w 보다 크면 끝이 벌어진다) · 아래쪽은 손잡이 속까지만 (더 내리면 모서리가 감은 천을 뚫는다)
function crossShape({ w, e = w, top = TOP, arm = ARM, bottom = 0.03, foot = w, r = 0.004 }) {
  return roundPoly([
    [w, CY + w], [e, top], [-e, top], [-w, CY + w], [-arm, CY + e], [-arm, CY - e], [-w, CY - w],
    [-foot, bottom], [foot, bottom], [w, CY - w], [arm, CY - e], [arm, CY + e],
  ], r);
}
// 윤곽을 두께 depth 로 뽑고 앞뒤 모서리를 둥글게 깎는다 (가운데가 z = 0)
function slab(shape, depth, bevel = 0.0035) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 14 });
  return geo.translate(0, 0, -depth / 2 + bevel);
}
// 손잡이에 감은 천·끈 (y0 ~ y1)
function wrap(g, color, cap, y0 = -0.042, y1 = 0.046, r = 0.0125, n = 7) {
  const M = mat(color, { roughness: 0.75 });
  part(new THREE.CylinderGeometry(r, r, y1 - y0, 12), M, g, '손잡이', [0, (y0 + y1) / 2, 0]);
  for (let i = 0; i < n; i++) {
    const t = part(new THREE.TorusGeometry(r, 0.0024, 6, 16).rotateX(PI / 2), M, g, '손잡이끈', [0, y0 + ((y1 - y0) * i) / (n - 1), 0]);
    t.rotation.z = 0.16;
  }
  part(new THREE.SphereGeometry(r * 1.12, 14, 10).scale(1, 0.8, 1), wood(cap), g, '자루끝', [0, y0 - 0.006, 0]);
}
// 십자 가운데를 비스듬히 감아 묶은 끈: 앞면을 대각선으로 지나 옆 모서리를 돌아 뒷면으로 (네모난 고리)
function lash(g, color, R, D, rows = 3, thick = 0.0026) {
  const M = mat(color, { roughness: 0.95 });
  const sq = (v) => Math.sign(v) * Math.abs(v) ** 0.45;
  for (const s of [1, -1]) for (let k = 0; k < rows; k++) {
    const off = (k - (rows - 1) / 2) * thick * 1.9;
    const pts = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * PI * 2, u = sq(Math.cos(a)) * R, z = sq(Math.sin(a)) * (D + (s > 0 ? thick : 0));
      pts.push(V((u - off) * Math.SQRT1_2 * s, (u + off) * Math.SQRT1_2, z));
    }
    part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 56, thick, 6, true), M, g, '묶은끈', [0, CY, 0]);
  }
}
// 빛나는 곳(crystal)은 마법을 쓸 때 밝아진다. 갱신이 crystal 을 빙글 돌리므로 납작한 장식은 core 로 숨긴 공을 넘긴다
// drop: 십자가를 통째로 내려 쥐는 자리를 위로 올린다
function finish(g, lit, drop = 0) {
  const crystal = part(new THREE.SphereGeometry(0.003, 8, 6), lit.material, g, '빛심', [0, CY, 0]);
  crystal.castShadow = false;
  const orb = new THREE.Group(); // 모이는 기: 따뜻한 연노랑 (공격 마법의 파랑·빨강과 구별)
  orb.position.set(0, TOP + 0.03, 0);
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.05 / 1.7, 12, 8), new THREE.MeshBasicMaterial({ color: '#fffdf0', transparent: true })));
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.085 / 1.7, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.5, depthWrite: false })));
  orb.visible = false;
  g.add(orb);
  g.userData.staff = { crystal, orb };
  g.traverse((m) => { if (m.isMesh && m.userData.outlineWidth == null) m.userData.outlineWidth = 0.003; });
  const hold = new THREE.Group();
  hold.rotation.x = PI / 2;
  g.scale.setScalar(SIZE);
  g.position.y = -drop * SIZE;
  hold.add(g);
  return hold;
}

// ① 끈 묶은 십자가: 나무토막 둘을 겹쳐 끈으로 X자로 묶었다
function lashed() {
  const g = new THREE.Group();
  const w = 0.0125;
  part(slab(roundPoly([[w, TOP], [-w, TOP], [-w, 0.03], [w, 0.03]], 0.005), 0.02), wood('#a8743f'), g, '세로대');
  part(slab(roundPoly([[ARM, CY + w], [-ARM, CY + w], [-ARM, CY - w], [ARM, CY - w]], 0.005), 0.024), wood('#bd8a50'), g, '가로대');
  lash(g, '#f4e6bd', 0.0225, 0.0135, 3, 0.003);
  wrap(g, '#7d5232', '#a8743f', -0.042, 0.046, 0.0135);
  return finish(g, part(new THREE.SphereGeometry(0.002, 6, 4), glow('#ecd9a6', '#8a6a20'), g, '매듭', [0, CY, 0]));
}
// ② 클로버 끝: 세 끝이 동글동글 세 잎 모양. 가운데 금빛 단추
function clover() {
  const g = new THREE.Group();
  const WOOD = wood('#c8955a');
  part(slab(crossShape({ w: 0.0095, top: TOP - 0.01, arm: ARM - 0.01 }), 0.017), WOOD, g, '십자');
  for (const [x, y] of [[0, 1], [1, 0], [-1, 0]]) {
    const cx = x * (ARM - 0.009), cy = CY + y * (TOP - CY - 0.009);
    part(new THREE.SphereGeometry(0.0125, 16, 12).scale(1, 1, 0.88), WOOD, g, '잎속', [cx, cy, 0]); // 세 잎 사이 오목한 곳에 외곽선이 점으로 비치지 않게 메운다
    for (const [dx, dy] of [[x, y], [y, x], [-y, -x]]) {
      const lead = dx === x && dy === y ? 0.0085 : 0.0105;
      part(new THREE.SphereGeometry(0.0105, 16, 12).scale(1, 1, 0.85), WOOD, g, '잎', [cx + dx * lead, cy + dy * lead, 0]);
    }
  }
  const boss = part(new THREE.SphereGeometry(0.0155, 20, 14).scale(1, 1, 0.9), glow('#f0b02e', '#8a5a08'), g, '단추', [0, CY, 0]);
  wrap(g, '#5f9a6c', '#c8955a');
  return finish(g, boss);
}
const anim = []; // 매 장면 부르는 움직임 (t 초)
// 은은한 빛무리: 가운데가 밝고 가장자리로 사라지는 둥근 빛을 앞뒤 면에 한 장씩. 숨 쉬듯 천천히 밝아졌다 어두워진다
// (빛(PointLight)은 쓰지 않는다: 든 사람 수만큼 장면의 빛 수가 바뀌면 모두의 화면이 멈춘다)
function softGlow(g, color, r, z) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.75)'); gr.addColorStop(0.7, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  const M = new THREE.MeshBasicMaterial({ color, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false });
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), M);
    m.name = '빛무리';
    m.position.set(0, CY, z * s);
    if (s < 0) m.rotation.y = PI;
    g.add(m);
  }
  anim.push((t) => { M.opacity = 0.62 + Math.sin(t * 1.8) * 0.2; });
}
// ③ 빛구슬: 끝이 살짝 벌어진 나무 십자 가운데에 은은한 초록빛 구슬 (금빛 고리·갈색 손잡이 감개는 뺐다). 통나무 하나로 아래까지 이어지고, 아래쪽은 주먹 밑으로 조금만 나온다
function pearl() {
  const g = new THREE.Group();
  part(slab(crossShape({ w: 0.009, e: 0.0135, top: TOP + 0.004, arm: ARM + 0.004, bottom: -0.014, foot: 0.0125 }), 0.02), wood('#b98349'), g, '십자');
  const c = part(new THREE.SphereGeometry(0.0115, 18, 12), glow('#9be88f', '#2f9a3c'), g, '가운데', [0, CY, 0.006]);
  part(c.geometry, c.material, g, '가운데', [0, CY, -0.006]);
  softGlow(g, '#62dc5a', 0.034, 0.0135);
  return finish(g, c, 0.022);
}
// ④ 치유석: 끝이 벌어진 흰 자작나무 십자에 짙은 나무 테, 가운데 연둣빛 돌
function gemstone() {
  const g = new THREE.Group();
  part(slab(crossShape({ w: 0.0125, e: 0.0205, top: TOP, arm: ARM }), 0.016), wood('#9a6438'), g, '테두리');
  part(slab(crossShape({ w: 0.0078, e: 0.0145, top: TOP - 0.0055, arm: ARM - 0.0055, r: 0.003 }), 0.021, 0.002), wood('#fbf3df'), g, '자작나무');
  const gem = part(new THREE.OctahedronGeometry(0.0225, 0).scale(0.95, 1.2, 0.85), glow('#3fcf8a', '#0f8a50'), g, '치유석', [0, CY, 0]);
  gem.material.flatShading = true;
  wrap(g, '#4f9a86', '#9a6438');
  return finish(g, gem);
}
// ⑤ 새싹 십자가: 살아 있는 가지 둘을 덩굴로 묶어 끝마다 새잎이 돋고 작은 꽃이 피었다
function sprout() {
  const g = new THREE.Group();
  const BARK = wood('#94683e');
  const twig = (pts, r0, r1) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 40, 1, 9), p = geo.attributes.position, c = V();
    for (let i = 0; i <= 40; i++) {
      const r = r0 + (r1 - r0) * (i / 40);
      curve.getPointAt(i / 40, c);
      for (let j = 0; j <= 9; j++) { const k = i * 10 + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
    }
    geo.computeVertexNormals();
    part(geo, BARK, g, '가지');
    part(new THREE.SphereGeometry(r0, 10, 8), BARK, g, '가지끝', pts[0].toArray());
    part(new THREE.SphereGeometry(r1, 10, 8), BARK, g, '가지끝', pts.at(-1).toArray());
  };
  twig([V(0, BOTTOM, 0), V(0.002, 0.02, 0), V(-0.002, 0.08, 0), V(0.002, CY, 0), V(-0.001, TOP, 0)], 0.0115, 0.0085);
  twig([V(-ARM, CY - 0.004, 0.002), V(-0.02, CY + 0.002, 0.004), V(0.02, CY - 0.002, 0.004), V(ARM, CY + 0.005, 0.002)], 0.0088, 0.0082);
  lash(g, '#7fb24e', 0.0165, 0.0135, 2, 0.0026);
  // 잎: 밑동이 원점, +Y 로 뻗는 도톰한 물방울
  const leaf = (x, y, z, tilt, len = 0.032, color = '#8ccf56', lean = 0) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.quadraticCurveTo(len * 0.5, len * 0.42, 0, len); s.quadraticCurveTo(-len * 0.5, len * 0.42, 0, 0);
    const m = part(slab(s, 0.0055, 0.002), mat(color, { roughness: 0.6 }), g, '잎', [x, y, z]);
    m.rotation.set(lean, 0, tilt);
  };
  leaf(0, TOP + 0.003, 0, 0.62); leaf(0, TOP + 0.003, 0, -0.62, 0.036, '#a5dc6c');
  leaf(ARM, CY + 0.007, 0.002, -0.5, 0.027); leaf(-ARM + 0.002, CY + 0.002, 0.002, 0.55, 0.027, '#a5dc6c');
  const PETAL = mat('#fffaf0', { roughness: 0.6 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2 + PI / 2; part(new THREE.SphereGeometry(0.0078, 12, 8).scale(1, 1, 0.5), PETAL, g, '꽃잎', [Math.cos(a) * 0.0105, CY + Math.sin(a) * 0.0105, 0.019]); }
  const eye = part(new THREE.SphereGeometry(0.0066, 12, 8), glow('#ffd04a', '#b07a10'), g, '꽃술', [0, CY, 0.022]);
  return finish(g, eye);
}
// ⑥ 하트 십자가: 네 팔 길이가 같은 통통한 십자에 분홍 하트. 장난감처럼 귀여운 쪽
function heart() {
  const g = new THREE.Group();
  const w = 0.0185, a = 0.052;
  part(slab(roundPoly([[w, CY + w], [w, CY + a], [-w, CY + a], [-w, CY + w], [-a, CY + w], [-a, CY - w], [-w, CY - w], [-w, CY - a], [w, CY - a], [w, CY - w], [a, CY - w], [a, CY + w]], 0.011), 0.025, 0.006), wood('#dcb079'), g, '통통십자');
  part(new THREE.CylinderGeometry(0.0095, 0.0105, 0.05, 12), wood('#c08a50'), g, '자루', [0, 0.05, 0]);
  const s = new THREE.Shape(), h = 0.0245; // 하트 (가운데가 원점)
  s.moveTo(0, -h * 0.95);
  s.bezierCurveTo(-h * 1.5, -h * 0.05, -h * 0.95, h * 1.1, 0, h * 0.42);
  s.bezierCurveTo(h * 0.95, h * 1.1, h * 1.5, -h * 0.05, 0, -h * 0.95);
  const hm = part(slab(s, 0.036, 0.005), glow('#ff7f9a', '#b02848'), g, '하트', [0, CY, 0]);
  hm.material.emissiveIntensity = 0.3;
  wrap(g, '#ee93a6', '#c08a50', -0.042, 0.044, 0.0128);
  return finish(g, hm);
}

const SAMPLES = [
  { id: 'c_1', make: lashed, title: '① 끈 묶은 십자가', text: '나무토막 둘을 끈으로 X자로 묶었다. 가장 소박해서 처음 받는 무기답다' },
  { id: 'c_2', make: clover, title: '② 클로버 끝', text: '세 끝이 동글동글한 세 잎 모양. 가운데 금빛 단추, 초록 천 손잡이' },
  { id: 'c_3', make: pearl, title: '③ 빛구슬', text: '끝이 살짝 벌어진 나무 십자 가운데 구슬에 은은한 초록빛이 숨 쉬듯 돈다' },
  { id: 'c_4', make: gemstone, title: '④ 치유석', text: '끝이 벌어진 흰 자작나무 십자, 가운데 연둣빛 돌. 가장 힐러다운 색' },
  { id: 'c_5', make: sprout, title: '⑤ 새싹 십자가', text: '가지 둘을 덩굴로 묶어 새잎이 돋고 흰 꽃이 피었다. 숲 마을 느낌' },
  { id: 'c_6', make: heart, title: '⑥ 하트 십자가', text: '네 팔이 같은 통통한 십자에 분홍 하트. 장난감처럼 귀여운 쪽' },
];
for (const s of SAMPLES) {
  EQUIPMENT[s.id] = { label: s.title, right: s.make, carry: [-1.1, 0] }; // 세워 들어 십자 앞면이 앞을 본다
  ACTIONS[`bolt_${s.id}`] = { ...ACTIONS.staffBolt, equip: s.id };
}

// ── 화면 (flamestaff-samples.js 와 같은 짜임) ──
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eef3e6');
scene.add(new THREE.HemisphereLight(0xffffff, 0xf0f2e0, 1.25));
const fill = new THREE.DirectionalLight(0xffe6cc, 0.45);
fill.position.set(2.2, 0.9, 1.6);
scene.add(fill);

const GAP = 4;
const grid = document.getElementById('grid');
const params = new URLSearchParams(location.search);
const only = params.get('only'); // ?only=3: 그 시안 하나만 크게
const cells = SAMPLES.filter((s) => !only || s.id === `c_${only}`).map((s, i) => {
  const x = i * GAP;
  const spot = new THREE.Group();
  spot.position.x = x;
  spot.rotation.y = -0.35;
  scene.add(spot);
  const v = createVillager(PRESETS[SAMPLES.indexOf(s) % 2 ? 'girl' : 'boy'], { texScale: 0.5, hairSegs: 240 });
  spot.add(v.root);
  v.equip(s.id);
  v.setAction('idle');

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GAP, 4).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#dbe8c4', roughness: 1 }));
  floor.position.set(x, 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);
  const key = new THREE.DirectionalLight(0xfff6e8, 1.7);
  key.position.set(x - 1.2, 2.6, 2.2);
  key.target.position.set(x, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.006;
  const lights = [key, key.target];

  const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
  cam.position.set(x + 0.4, 0.72, 3.75); // 주민은 칸 왼쪽, 오른쪽은 확대 화면 자리
  cam.lookAt(x + 0.4, 0.57, 0); // 위쪽은 설명 글 자리

  const el = document.createElement('div');
  el.className = 'cell';
  el.innerHTML = `<h2>${s.title}</h2><p>${s.text}</p>`;
  grid.appendChild(el);
  // 확대 화면 (칸 오른쪽): 멀리 떨어진 곳에 같은 십자가를 하나 더 세워 두고 통째로 비춘다
  const show = new THREE.Group();
  show.position.set(x, 0, -30);
  const tool = s.make();
  tool.rotation.x = 0; // 손에 맞춰 눕힌 것을 다시 세운다 (+Y 가 위)
  tool.scale.setScalar(1.8);
  show.add(tool);
  scene.add(show);
  const close = new THREE.PerspectiveCamera(24, 1, 0.01, 5);
  close.position.set(x, 0.2, -30 + 1.55);
  close.lookAt(x, 0.155, -30);
  return { s, v, spot, cam, close, show, lights };
});
for (const c of cells) for (const l of c.lights) scene.add(l);

let cols = 3, rows = 2;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  cols = Math.min(cells.length, w < h ? 2 : 3);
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
  for (const c of cells) {
    if (spin) c.spot.rotation.y += dt * 0.7;
    c.v.update(t, dt);
    syncToon(c.v.root, true);
    c.show.rotation.y = spin ? t * 0.9 : -0.35;
    syncToon(c.show, true);
  }
  renderer.shadowMap.needsUpdate = true;
  const W = innerWidth, H = innerHeight;
  cells.forEach((c, i) => {
    // 칸마다 빛 하나만 켠다 (여섯을 다 켜면 방향 빛이 겹쳐 하얗게 날아간다)
    for (const o of cells) o.lights[0].intensity = o === c ? 2.4 : 0;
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
window.__cross = { cells, draw, setSpin: (v) => { spin = v; } }; // draw(초): 창이 숨어 있어도 한 장면 그리기
