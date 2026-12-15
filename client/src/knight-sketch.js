// 기사 2차 무기 시안 화면 (client/knight.html): 오른손 한손검 + 왼손 방패 후보 셋을 주민에게 쥐여 나란히 본다
// 정해지면 고른 모양을 villager/equipment.js 로 옮긴다 (이 파일은 시안 보관용)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { EQUIPMENT } from './villager/equipment.js';
import { canvasTexture } from './villager/textures.js';
import { syncToon } from './villager/toon.js';

const PI = Math.PI;
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, ...o });
const STEEL = () => mat('#dfe5ec', { roughness: 0.28, metalness: 0.4 });
const BRASS = () => mat('#e7b74a', { roughness: 0.35, metalness: 0.5 });
const IRON = () => mat('#8d939b', { roughness: 0.45, metalness: 0.4 });
const OAK = () => mat('#a8743f', { roughness: 0.8 });
const DARK = () => mat('#6e4526', { roughness: 0.8 });
const LEAF = () => mat('#5fae4a', { roughness: 0.55 });
const DEEP = () => mat('#3f7d3a', { roughness: 0.6 });
const VINE = () => mat('#2f6b3a', { roughness: 0.6 });
function part(geo, material, parent, name, [x, y, z] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  m.castShadow = true;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const grip = (tool) => { const g = new THREE.Group(); g.rotation.x = PI / 2; g.add(tool); return g; };
// 납작한 윤곽(x 폭, y 길이)을 두께 있게 뽑아 날이 ±Z 를 향하게 세운다 (equipment.js flatBlade 와 같게)
function flatBlade(shape, depth, bevel = 0.003) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 12 });
  return geo.translate(0, 0, -depth / 2).rotateY(PI / 2);
}
// 방패용: 윤곽(x = 손 앞쪽 Z, y = 팔 쪽 Y)을 두께 있게 뽑아 면이 손 바깥(+X)을 보게
function plate(shape, depth, bevel = 0.004) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 20 });
  return geo.translate(0, 0, -depth / 2).rotateY(PI / 2);
}
// 잎 한 장 (윤곽): 길이 len, 폭 w
function leafShape(len, w) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(w, len * 0.45, 0, len);
  s.quadraticCurveTo(-w, len * 0.45, 0, 0);
  return s;
}
// 검 손잡이: 가죽 + 초록 끈 감기 + 도토리 자루끝
function hilt(g, guardMat = BRASS) {
  part(new THREE.CylinderGeometry(0.011, 0.012, 0.085, 8), mat('#5a3a2a', { roughness: 0.5 }), g, '검손잡이', [0, -0.002, 0]);
  for (let i = 0; i < 4; i++) {
    const r = part(new THREE.TorusGeometry(0.0122, 0.0026, 5, 12).rotateX(PI / 2), VINE(), g, '손잡이끈', [0, -0.034 + i * 0.021, 0]);
    r.rotation.z = i % 2 ? 0.25 : -0.25;
  }
  // 도토리 자루끝: 둥근 알 + 깍정이
  part(new THREE.SphereGeometry(0.014, 10, 8).scale(1, 1.15, 1), mat('#b07a3e', { roughness: 0.5 }), g, '도토리', [0, -0.06, 0]);
  part(new THREE.SphereGeometry(0.0155, 10, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.6, 1).rotateX(PI), mat('#6e4526', { roughness: 0.9 }), g, '깍정이', [0, -0.049, 0]);
  return guardMat;
}

// ── A: 곧은 강철 검 + 둥근 참나무 방패 ──
function swordA() {
  const g = new THREE.Group();
  g.name = '나무 검방패';
  hilt(g);
  // 코등이: 가운데 놋쇠 + 양쪽으로 뻗은 잎 두 장
  part(new THREE.BoxGeometry(0.018, 0.016, 0.03), BRASS(), g, '코등이', [0, 0.046, 0]);
  for (const sgn of [1, -1]) {
    const l = part(new THREE.ExtrudeGeometry(leafShape(0.05, 0.016), { depth: 0.006, bevelEnabled: false }).translate(0, 0, -0.003), LEAF(), g, '잎코등이', [0, 0.046, 0]);
    l.rotation.set(0, PI / 2, 0);
    l.rotateZ(sgn * (PI / 2 + 0.25));
  }
  const s = new THREE.Shape();
  s.moveTo(-0.014, 0.052);
  s.lineTo(-0.013, 0.36);
  s.lineTo(0, 0.41);
  s.lineTo(0.013, 0.36);
  s.lineTo(0.014, 0.052);
  s.closePath();
  part(flatBlade(s, 0.006, 0.0022), STEEL(), g, '칼날');
  // 피홈: 날 가운데 초록 줄 (숲의 빛)
  part(new THREE.BoxGeometry(0.0105, 0.24, 0.005), mat('#9fd49a', { roughness: 0.3, metalness: 0.2 }), g, '피홈', [0, 0.19, 0]).rotation.y = PI / 2;
  return grip(g);
}
function shieldA() {
  const g = new THREE.Group();
  g.name = '참나무방패';
  g.position.set(0.045, 0.03, 0);
  const R = 0.125;
  const toX = (geo) => geo.rotateZ(-PI / 2);
  part(toX(new THREE.CylinderGeometry(R, R, 0.016, 32)), OAK(), g, '방패판');
  // 판자 이음 (세로 줄 넷)
  for (const z of [-0.075, -0.025, 0.025, 0.075]) {
    const h = 2 * Math.sqrt(R * R - z * z) - 0.01;
    part(new THREE.BoxGeometry(0.004, h, 0.004), DARK(), g, '판자줄', [0.009, 0, z]);
  }
  part(new THREE.TorusGeometry(R, 0.009, 8, 40).rotateY(PI / 2), IRON(), g, '방패테');
  // 커다란 잎 문양
  const leaf = part(new THREE.ExtrudeGeometry(leafShape(0.15, 0.05), { depth: 0.004, bevelEnabled: false }).translate(0, -0.075, 0), DEEP(), g, '잎문양', [0.011, 0, 0]);
  leaf.rotation.set(0, PI / 2, -0.5);
  part(toX(new THREE.SphereGeometry(0.026, 14, 8, 0, PI * 2, 0, PI / 2)), BRASS(), g, '방패징', [0.01, 0, 0]);
  return g;
}

// ── B: 잎날 검 + 잎사귀 연꼴(아래가 뾰족한) 방패 ──
function swordB() {
  const g = new THREE.Group();
  g.name = '잎날검';
  hilt(g);
  // 코등이: 위로 살짝 휜 놋쇠 가로대
  const c = new THREE.Shape();
  c.moveTo(-0.045, 0.006); c.quadraticCurveTo(0, -0.008, 0.045, 0.006); c.lineTo(0.045, 0.016); c.quadraticCurveTo(0, 0.004, -0.045, 0.016); c.closePath();
  part(flatBlade(c, 0.014, 0.002), BRASS(), g, '코등이', [0, 0.034, 0]);
  // 날: 뿌리에서 좁았다가 2/3 쯤 부풀고 끝으로 모이는 잎 모양
  const s = new THREE.Shape();
  s.moveTo(-0.011, 0.05);
  s.bezierCurveTo(-0.012, 0.18, -0.024, 0.28, -0.018, 0.34);
  s.quadraticCurveTo(-0.01, 0.39, 0, 0.42);
  s.quadraticCurveTo(0.01, 0.39, 0.018, 0.34);
  s.bezierCurveTo(0.024, 0.28, 0.012, 0.18, 0.011, 0.05);
  s.closePath();
  part(flatBlade(s, 0.006, 0.0022), STEEL(), g, '칼날');
  // 잎맥: 가운데 줄 + 비스듬한 곁맥
  const vein = mat('#7fbf78', { roughness: 0.35 });
  part(new THREE.BoxGeometry(0.005, 0.33, 0.004), vein, g, '잎맥', [0, 0.235, 0]).rotation.y = PI / 2;
  for (const y of [0.22, 0.27, 0.32]) for (const sgn of [1, -1]) {
    const b = part(new THREE.BoxGeometry(0.0035, 0.026, 0.0035), vein, g, '곁맥', [0, y, sgn * 0.008]);
    b.rotation.set(sgn * 0.75, 0, 0);
  }
  return grip(g);
}
function heater(w, top, bottom) { // 위가 평평하고 아래가 뾰족한 방패 윤곽 (x 폭, y 높이)
  const s = new THREE.Shape();
  s.moveTo(-w, top - 0.02);
  s.quadraticCurveTo(-w, top, -w + 0.02, top);
  s.lineTo(w - 0.02, top);
  s.quadraticCurveTo(w, top, w, top - 0.02);
  s.bezierCurveTo(w, top * 0.1, w * 0.7, bottom * 0.6, 0, bottom);
  s.bezierCurveTo(-w * 0.7, bottom * 0.6, -w, top * 0.1, -w, top - 0.02);
  return s;
}
function shieldB() {
  const g = new THREE.Group();
  g.name = '연꼴방패';
  g.position.set(0.045, 0.015, 0);
  // 윤곽의 위(+y)가 팔꿈치 쪽, 뾰족한 끝이 손 아래쪽(-y)으로
  part(plate(heater(0.105, 0.12, -0.15), 0.014), DARK(), g, '방패테'); // 뒤판이 테두리가 된다
  part(plate(heater(0.088, 0.105, -0.13), 0.01), DEEP(), g, '방패판', [0.008, 0, 0]);
  const leaf = part(new THREE.ExtrudeGeometry(leafShape(0.15, 0.045), { depth: 0.004, bevelEnabled: false }).translate(0, -0.085, 0), BRASS(), g, '잎문양', [0.015, 0, 0]);
  leaf.rotation.set(0, PI / 2, 0);
  part(new THREE.BoxGeometry(0.004, 0.13, 0.006), mat('#8a6a2a', { roughness: 0.5 }), g, '잎줄기', [0.0175, -0.005, 0]);
  return g;
}

// ── C: 곧은 강철 검(A) + 쇠띠를 두른 나무판 방패 (세로로 긴 둥근 네모) ──
function shieldC() {
  const g = new THREE.Group();
  g.name = '나무판방패';
  g.position.set(0.045, 0.01, 0);
  const W = 0.1, H = 0.15;
  const s = new THREE.Shape();
  s.moveTo(-W, -H + 0.03); s.quadraticCurveTo(-W, -H, -W + 0.03, -H); s.lineTo(W - 0.03, -H); s.quadraticCurveTo(W, -H, W, -H + 0.03);
  s.lineTo(W, H - 0.03); s.quadraticCurveTo(W, H, W - 0.03, H); s.lineTo(-W + 0.03, H); s.quadraticCurveTo(-W, H, -W, H - 0.03);
  part(plate(s, 0.016), OAK(), g, '방패판');
  for (const z of [-0.05, 0, 0.05]) part(new THREE.BoxGeometry(0.004, 2 * H - 0.01, 0.004), DARK(), g, '판자줄', [0.011, 0, z]);
  for (const y of [-0.095, 0.095]) part(new THREE.BoxGeometry(0.008, 0.022, 2 * W + 0.006), IRON(), g, '쇠띠', [0.008, y, 0]);
  // 이끼 덮인 모서리 + 가운데 둥근 잎 꼭지
  for (const [y, z] of [[H - 0.02, -W + 0.025], [-H + 0.025, W - 0.03]]) part(new THREE.SphereGeometry(0.022, 8, 6).scale(0.4, 1, 1.3), LEAF(), g, '이끼', [0.01, y, z]);
  part(new THREE.SphereGeometry(0.03, 14, 8, 0, PI * 2, 0, PI / 2).rotateZ(-PI / 2), IRON(), g, '방패징', [0.01, 0, 0]);
  part(new THREE.ExtrudeGeometry(leafShape(0.05, 0.02), { depth: 0.004, bevelEnabled: false }).translate(0, -0.025, 0), LEAF(), g, '잎꼭지', [0.038, 0, 0]).rotation.set(0, PI / 2, 0.6);
  return g;
}

const CANDS = [
  { id: 'knightA', label: 'A. 둥근 참나무 방패', sub: '곧은 강철 검 · 잎 코등이', right: swordA, left: shieldA },
  { id: 'knightB', label: 'B. 잎사귀 연꼴 방패', sub: '잎 모양 날 · 아래가 뾰족한 방패', right: swordB, left: shieldB },
  { id: 'knightC', label: 'C. 나무판 방패', sub: '곧은 강철 검 · 쇠띠 두른 네모 방패', right: swordA, left: shieldC },
];
for (const c of CANDS) EQUIPMENT[c.id] = { label: c.label, right: c.right, left: c.left, carry: [-0.5, 0] };
// 정한 모양 (2026-12-08): 목검 그대로 + 나무로만 만든 방패 (villager/equipment.js knightSword). ?cands 를 붙이면 처음 후보 셋
const FINAL = [
  { id: 'knightSword', label: '왼쪽에서', sub: '방패 앞면', turn: -0.9 },
  { id: 'knightSword', label: '앞에서', sub: '목검 + 나무 방패', turn: 0.35 },
  { id: 'knightSword', label: '뒤에서', sub: '방패 안쪽', turn: 2.4 },
];

// ── 장면 ──
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
scene.background = canvasTexture('bg', 4, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#bfe3f7'); gr.addColorStop(0.65, '#e6f4fb'); gr.addColorStop(1, '#fdf3e2');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 0.75));
const key = new THREE.DirectionalLight(0xfff1e0, 1.9);
key.position.set(-1.6, 2.6, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -2, right: 2, top: 1.6, bottom: -0.4 });
scene.add(key);
const rim = new THREE.DirectionalLight(0xf4f8ff, 1.4);
rim.position.set(0.6, 1.8, -2.4);
scene.add(rim);
const ground = new THREE.Mesh(new THREE.CircleGeometry(4, 64).rotateX(-PI / 2), mat('#a9dc86', { roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);

const params = new URLSearchParams(location.search);
const pose = params.get('pose') ?? 'idle';
const turn = Number(params.get('turn') ?? 0.35);
const GAP = 0.95;
const SHOW = params.has('cands') ? CANDS : FINAL;
const people = SHOW.map((c, i) => {
  const v = createVillager(i === 1 ? PRESETS.girl ?? PRESETS.boy : PRESETS.boy);
  v.root.position.x = (i - 1) * GAP;
  v.root.rotation.y = params.has('turn') || !c.turn ? turn : c.turn;
  v.equip(c.id);
  if (pose !== 'idle') { // 동작을 되풀이해 본다 (?pose=knightStrike · knightWhirl · swordSlash1 …) · ?at=초 를 붙이면 그 순간에 멈춘다
    const play = () => v.setAction(pose, undefined, () => { if (!params.has('at')) setTimeout(play, 600); });
    play();
  }
  scene.add(v.root);
  return v;
});
const labels = SHOW.map((c, i) => {
  const el = document.createElement('div');
  el.className = 'lb';
  const POSE_NAME = { knightStrike: '강베기 (기사): 방패로 밀치고 베기', knightWhirl: '회전베기 (기사): 방패를 붙이고 돌기', knightBlock: '방패 막기 (기사 특성)' };
  el.innerHTML = pose !== 'idle' ? `${POSE_NAME[pose] ?? pose}<small>${params.has('at') ? `${params.get('at')}초` : '되풀이'}</small>` : `${c.label}<small>${c.sub}</small>`;
  if (pose !== 'idle' && i !== 1) el.style.display = 'none'; // 동작 그림은 이름표를 가운데 하나만
  document.body.appendChild(el);
  return { el, at: new THREE.Vector3((i - 1) * GAP, -0.02, 0) };
});

const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
const zoom = Number(params.get('zoom') ?? 1);
camera.position.set(0, 0.85 / zoom + 0.1, 4.2 / zoom);
const controls = new OrbitControls(camera, canvas);
controls.target.set(Number(params.get('x') ?? 0), 0.5, 0);
controls.enableDamping = true;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
const clock = new THREE.Clock();
// ?at=초: 동작을 그 순간까지 1/60초씩 돌려 놓고 멈춘다 (시안 그림용)
const atSec = params.has('at') ? Number(params.get('at')) : null;
let simT = 0;
if (atSec != null) for (; simT < atSec; simT += 1 / 60) for (const v of people) v.update(simT, 1 / 60);
renderer.setAnimationLoop(() => {
  const dt = atSec != null ? 0 : Math.min(clock.getDelta(), 0.05);
  const t = atSec != null ? simT : clock.elapsedTime;
  for (const v of people) { v.update(t, dt); syncToon(v.root, true); }
  controls.update();
  renderer.render(scene, camera);
  for (const l of labels) {
    const p = l.at.clone().project(camera);
    l.el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
    l.el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
  }
});
window.__knight = { scene, camera, people, controls };
