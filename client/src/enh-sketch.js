// 속성을 부여한 무기의 색 시안 (client/enh.html?el=fire): 줄마다 무기, 칸마다 속성 강화 단계. ?weapon=woodSword 면 그 무기 하나를 줄마다 다른 속성으로
// 게임과 같은 코드(client/src/enh-aura.js)로 그린다
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeEquipment } from './villager/equipment.js';
import { createEnhAura } from './enh-aura.js';
import { JOB2, ELEMENTS } from '../../shared/world.js';
import { MAGIC_OPEN, UP_MAX, bornEl } from '../../shared/magic.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfe9f7');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight('#ffffff', 1.2);
sun.position.set(1, 2, 3);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 60);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

const Q = new URLSearchParams(location.search), EL = Q.get('el') ?? 'fire', ONE = Q.get('weapon');
const LEVELS = [-1, ...Array.from({ length: UP_MAX + 1 }, (_, n) => n)]; // -1: 속성 없음
let WEAPONS = [['woodSword', false, '나무 한손검'], ['woodSword', true, '곰발톱 한손검'], ['bow', false, '나무 활'], ['staff', false, '나무 지팡이'], ['dagger', false, '나무 단검']];
// 밑에 2차 전직 무기 (두 손 무기는 한 손 것만: 시안에선 무기 모양만 본다)
for (const j of Object.values(JOB2)) if (j.tool) WEAPONS.push([j.tool, false, `${j.toolName ?? j.weapon} (${j.name})`]);
WEAPONS = WEAPONS.map((w) => [...w, bornEl(w[0]) ?? EL]);
if (ONE) WEAPONS = Object.keys(MAGIC_OPEN).map((e) => [ONE, false, ELEMENTS[e].name, e]);
const GX = 0.7;
const GY = 0.6;
const cells = [];
const labels = [];
const label = (text, at, cls = 'lb') => { const el = document.createElement('div'); el.className = cls; el.textContent = text; document.body.appendChild(el); labels.push({ el, at }); };
const ROWS = Math.ceil(WEAPONS.length / 2), BW = LEVELS.length * GX + 1.9; // 두 단으로: 한 단이면 줄이 많아 무기가 실처럼 작게 보인다
WEAPONS.forEach(([id, stone, name, el], i) => {
  const r = i % ROWS, X = (Math.floor(i / ROWS) - 0.5) * BW;
  const y = ((ROWS - 1) / 2 - r) * GY;
  label(name, new THREE.Vector3(X - (LEVELS.length / 2) * GX + 0.68, y, 0), "row");
  LEVELS.forEach((n, c) => {
    const m = makeEquipment(id, stone);
    if (!m) return;
    m.rotation.set(0, 0, 0); // 손에 쥘 때 눕힌 것을 세운다
    const box = new THREE.Box3().setFromObject(m);
    const h = box.getSize(new THREE.Vector3()).y;
    const k = h > 0.5 ? 0.5 / h : 1;
    m.scale.setScalar(k);
    m.position.sub(box.getCenter(new THREE.Vector3()).multiplyScalar(k));
    const holder = new THREE.Group();
    holder.add(m);
    holder.position.set(X + (c - (LEVELS.length - 1) / 2) * GX + 0.8, y, 0); // 왼쪽 이름표 자리만큼 오른쪽으로
    scene.add(holder);
    cells.push({ holder, rig: { rightSocket: { children: [m] }, leftSocket: null }, aura: createEnhAura(scene), m: n < 0 ? null : { el, n } });
    if (r === 0) label(n < 0 ? '없음' : `+${n}`, new THREE.Vector3(holder.position.x, y + 0.36, 0));
  });
});

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // 줄이 많아 세로로 다 들어오게 (가로도)
  const h = ROWS * GY + 1.2, w = BW * 2;
  const fit = (x) => x / 2 / Math.tan(THREE.MathUtils.degToRad(15));
  camera.position.set(0, 0, Math.max(fit(h), fit(w / camera.aspect)));
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  for (const c of cells) c.holder.rotation.y = 0.9 + Math.sin(t * 0.6) * 0.6; // 날이 옆을 보는 도구가 많아 비스듬히
  scene.updateMatrixWorld();
  for (const c of cells) c.aura.update(c.rig, c.m, t);
  controls.update();
  renderer.render(scene, camera);
  for (const l of labels) {
    const p = l.at.clone().project(camera);
    l.el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
    l.el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
  }
});
