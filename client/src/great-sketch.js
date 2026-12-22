// 대검사 2차 무기 시안 화면 (client/great.html): 두 손으로 쥐는 대검 후보 셋을 주민에게 쥐여 나란히 본다
// 정해지면 고른 모양을 villager/equipment.js 로 옮긴다 (이 파일은 시안 보관용)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { makeEquipment } from './villager/equipment.js';
import { canvasTexture } from './villager/textures.js';
import { syncToon } from './villager/toon.js';
import { ACTIONS } from './villager/actions.js';

const PI = Math.PI;
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, ...o });
const ROCK = () => mat('#7d8288', { roughness: 0.9, flatShading: true }); // 거친 회색 돌 (돌검과 같은 색)
const EDGE = () => mat('#b4b9be', { roughness: 0.55 }); // 갈아서 밝은 돌 날
const STEEL = () => mat('#dfe5ec', { roughness: 0.28, metalness: 0.4 });
const OAK = () => mat('#b98349', { roughness: 0.7 });
const DARK = () => mat('#6e4526', { roughness: 0.8 });
const ROPE = () => mat('#d9c08a', { roughness: 0.95 });
const MOSS = () => mat('#6f9a4a', { roughness: 0.9 });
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
// 두 손 손잡이: 오른손(0)과 왼손(-0.06) 이 함께 쥐게 길게 · 끈 감기 · 아래 자루끝
function longHilt(g, wrap = '#2f3b5c', pommel = DARK) {
  part(new THREE.CylinderGeometry(0.0125, 0.0135, 0.15, 8), DARK(), g, '대검손잡이', [0, -0.03, 0]);
  for (let i = 0; i < 6; i++) {
    const r = part(new THREE.TorusGeometry(0.0135, 0.0028, 5, 12).rotateX(PI / 2), mat(wrap, { roughness: 0.6 }), g, '손잡이끈', [0, -0.088 + i * 0.024, 0]);
    r.rotation.z = i % 2 ? 0.25 : -0.25;
  }
  part(new THREE.IcosahedronGeometry(0.019, 0), pommel(), g, '대검자루끝', [0, -0.112, 0]);
}

// ── A: 바윗돌 대검 — 넓적한 돌판을 깎은 날 + 밝게 간 날 띠 + 굵은 나무 코등이 ──
function greatA() {
  const g = new THREE.Group();
  g.name = '바윗돌대검';
  longHilt(g);
  part(new THREE.BoxGeometry(0.03, 0.028, 0.15), DARK(), g, '대검코등이', [0, 0.055, 0]);
  for (const z of [0.062, -0.062]) part(new THREE.IcosahedronGeometry(0.016, 0), ROCK(), g, '돌장식', [0, 0.055, z]);
  for (const y of [0.04, 0.07]) part(new THREE.BoxGeometry(0.034, 0.006, 0.08), ROPE(), g, '묶은끈', [0, y, 0]);
  // 날 몸통: 뿌리 폭 0.072 → 끝 0.06, 끝은 비스듬히 깎은 돌 (울퉁불퉁한 등)
  const s = new THREE.Shape();
  s.moveTo(-0.0504, 0.07);
  s.lineTo(-0.0532, 0.3414);
  s.lineTo(-0.0462, 0.483);
  s.lineTo(-0.049, 0.6482);
  s.lineTo(-0.028, 0.7426);
  s.lineTo(0.0056, 0.778);
  s.lineTo(0.042, 0.6954);
  s.lineTo(0.0476, 0.4594);
  s.lineTo(0.0504, 0.07);
  s.closePath();
  part(flatBlade(s, 0.022, 0.004), ROCK(), g, '대검날');
  // 날 앞쪽(+X 윤곽 → 도구 -Z 가 아니라 날 폭 방향) 가장자리에 밝게 간 띠
  const e = new THREE.Shape();
  e.moveTo(0.0392, 0.0759);
  e.lineTo(0.042, 0.4594);
  e.lineTo(0.0364, 0.6954);
  e.lineTo(0.0056, 0.7721);
  e.lineTo(0.0, 0.7603);
  e.lineTo(0.028, 0.6954);
  e.lineTo(0.0308, 0.4594);
  e.lineTo(0.028, 0.0759);
  e.closePath();
  for (const side of [1, -1]) {
    const m = part(flatBlade(e, 0.003, 0.001), EDGE(), g, '대검날끝');
    m.position.x = side * 0.0125;
  }
  // 이끼 한 점 (숲에서 캔 바위라는 느낌)
  for (const [y, z] of [[0.2, -0.025], [0.25, -0.036]]) for (const side of [1, -1]) part(new THREE.SphereGeometry(0.007, 6, 4).scale(0.4, 1, 1), MOSS(), g, '이끼', [side * 0.012, y, z]);
  return grip(g);
}

// ── B: 강철 대검 — 곧고 넓은 쇠 날 + 가운데 홈 + 돌 코등이 ──
function greatB() {
  const g = new THREE.Group();
  g.name = '강철대검';
  longHilt(g, '#7a4a2a', ROCK);
  part(new THREE.BoxGeometry(0.026, 0.026, 0.17), ROCK(), g, '대검코등이', [0, 0.055, 0]);
  const s = new THREE.Shape();
  s.moveTo(-0.0448, 0.07);
  s.lineTo(-0.042, 0.6718);
  s.lineTo(0.0, 0.7662);
  s.lineTo(0.042, 0.6718);
  s.lineTo(0.0448, 0.07);
  s.closePath();
  part(flatBlade(s, 0.012, 0.003), STEEL(), g, '대검날');
  for (const side of [1, -1]) part(new THREE.BoxGeometry(0.002, 0.5, 0.016), mat('#9aa3ad', { roughness: 0.4, metalness: 0.4 }), g, '홈', [side * 0.0075, 0.37, 0]);
  return grip(g);
}

// ── C: 돌 박은 참나무 대검 — 두툼한 나무 날 양쪽 가장자리에 깎은 돌 조각을 줄줄이 박음 ──
function greatC() {
  const g = new THREE.Group();
  g.name = '돌박이대검';
  longHilt(g, '#2f5c3b');
  part(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 16), DARK(), g, '대검코등이', [0, 0.055, 0]);
  const s = new THREE.Shape();
  s.moveTo(-0.0364, 0.0641);
  s.lineTo(-0.0392, 0.6482);
  s.quadraticCurveTo(-0.0308, 0.7426, 0.0, 0.7662);
  s.quadraticCurveTo(0.0308, 0.7426, 0.0392, 0.6482);
  s.lineTo(0.0364, 0.0641);
  s.closePath();
  part(flatBlade(s, 0.02, 0.004), OAK(), g, '대검날');
  for (let i = 0; i < 9; i++) {
    const y = 0.12 + i * 0.066;
    for (const side of [1, -1]) {
      const r = part(new THREE.TetrahedronGeometry(0.016, 0), EDGE(), g, '돌조각', [0, y, side * 0.04]);
      r.rotation.set(0.6 * i, 0.3, side * 0.8);
    }
  }
  return grip(g);
}

// 시안 A·B·C (돌·쇠·돌 박은 나무) 는 고르지 않았다 (2026-12-08): 기본 무기는 나무 대검으로 · 두 손으로 쥐고 칼끝을 아래로 (참고 그림)
// → equipment.js greatSword. 여기서는 그것을 서기·옆모습·걷기로 나란히 본다
const CANDS = [
  { id: 'greatSword', label: '서 있을 때', sub: '두 손으로 쥐고 칼끝은 오른쪽 뒤 아래로', act: 'idle', turn: 0.5 },
  { id: 'greatSword', label: '옆에서', sub: '오른 허리에서 칼끝은 뒤 아래로', act: 'idle', turn: 1.5 },
  { id: 'greatSword', label: '걸을 때', sub: '쥔 채로 걷기', act: 'walk', turn: -0.4 },
];
const LEGACY = { greatA, greatB, greatC }; // 지난 시안 (?old=1 이면 옆에 세워 둠)
void LEGACY;

// ── 장면 (knight-sketch 와 같게) ──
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
const turn = Number(params.get('turn') ?? 0.9);
const GAP = 1.0;
const people = CANDS.map((c, i) => {
  const v = createVillager(i === 1 ? PRESETS.girl ?? PRESETS.boy : PRESETS.boy);
  v.root.position.x = (i - 1) * GAP;
  v.root.rotation.y = c.turn ?? turn;
  v.equip(c.id);
  if (c.act !== 'idle') v.setAction(c.act);
  scene.add(v.root);
  return v;
});
// 옆에 세워 둔 모양 (넓은 면·윤곽을 한눈에). SIZE: 주민 손 안 크기에 맞춤
const SIZE = Number(params.get('size') ?? 0.85);
const lay = [0].map(() => {
  const m = makeEquipment('greatSword');
  m.rotation.x = 0;
  const holder = new THREE.Group();
  holder.add(m);
  holder.position.set(1.55, 0.13, -0.25);
  holder.rotation.set(0, PI / 2, 0); // 날 넓은 면이 앞을 보게 세워 둔다
  holder.scale.setScalar(SIZE);
  scene.add(holder);
  return holder;
});
const labels = CANDS.map((c, i) => {
  const el = document.createElement('div');
  el.className = 'lb';
  el.innerHTML = `${c.label}<small>${c.sub}</small>`;
  document.body.appendChild(el);
  return { el, at: new THREE.Vector3((i - 1) * GAP, -0.02, 0) };
});

const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
const zoom = Number(params.get('zoom') ?? 0.75);
camera.position.set(0, 0.95 / zoom + 0.1, 4.4 / zoom);
const controls = new OrbitControls(camera, canvas);
controls.target.set(Number(params.get('x') ?? 0), 0.45, 0);
controls.enableDamping = true;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
const clock = new THREE.Clock();
const SLOW = Number(params.get('slow') ?? 1); // 동작을 느리게 보기 (0.2 = 다섯 배 느리게)
window.__pause = (on) => { if (on) clock.stop(); else clock.start(); };
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05) * SLOW;
  const t = clock.elapsedTime * SLOW;
  if (AT != null) for (const v of people) v.setAction(act, null, null, AT * ACTIONS[act].duration); // ?at=0.55: 그 순간에 멈춰 보기
  for (const v of people) { v.update(t, dt); syncToon(v.root, true); }
  for (const h of lay) syncToon(h, true);
  controls.update();
  renderer.render(scene, camera);
  for (const l of labels) {
    const p = l.at.clone().project(camera);
    l.el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
    l.el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
  }
});
window.__great = { scene, camera, people, controls, lay, renderer };
// ?act=greatSlash · greatStrike · greatWhirl : 셋 모두 그 동작을 되풀이 (동작 시안 보기)
const act = params.get('act');
const AT = params.has('at') ? Number(params.get('at')) : null;
if (act && AT == null) {
  const go = () => people.forEach((v) => v.setAction(act));
  go();
  setInterval(go, (Number(params.get('every') ?? 2.6) / SLOW) * 1000);
}
