// 나무 도구·무기와 돌 도구·무기를 나란히 보는 화면 (client/stone-tools.html). 위 줄은 나무, 아래 줄은 돌
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeEquipment, EQUIPMENT } from './villager/equipment.js';
import { STONE_UP } from '../../shared/world.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfe9f7');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight('#ffffff', 1.2);
sun.position.set(1, 2, 3);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
camera.position.set(0, 0, 3.4);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

const KINDS = Object.keys(STONE_UP); // 도끼 · 곡괭이 · 삽 · 목검 · 활 · 지팡이 · 단검
const GAP = 0.36;
const labels = [];
KINDS.forEach((id, i) => {
  for (const stone of [false, true]) {
    const m = makeEquipment(id, stone);
    if (!m) continue;
    m.rotation.set(0, 0, 0); // 손에 쥘 때 눕힌 것을 세운다 (자루 아래, 머리 위)
    const box = new THREE.Box3().setFromObject(m);
    const h = box.getSize(new THREE.Vector3()).y;
    const k = h > 0.48 ? 0.48 / h : 1; // 긴 것(삽)은 줄여서 칸에 맞춘다
    const c = box.getCenter(new THREE.Vector3()).multiplyScalar(k);
    m.scale.setScalar(k);
    const holder = new THREE.Group();
    m.position.sub(c);
    holder.add(m);
    holder.position.set((i - (KINDS.length - 1) / 2) * GAP, stone ? -0.4 : 0.4, 0);
    holder.userData.spin = true;
    scene.add(holder);
    const el = document.createElement('div');
    el.className = 'lb';
    el.textContent = stone ? STONE_UP[id].name : (id === 'axe' ? '나무 도끼' : id === 'pickaxe' ? '나무 곡괭이' : id === 'shovel' ? '나무 삽' : id === 'bow' ? '나무 활' : id === 'staff' ? '나무 지팡이' : EQUIPMENT[id].label);
    document.body.appendChild(el);
    labels.push({ el, at: holder.position.clone().add(new THREE.Vector3(0, -0.29, 0)) });
  }
});
const lv = (y, text) => { const d = document.createElement('div'); d.className = 'row'; d.textContent = text; document.body.appendChild(d); labels.push({ el: d, at: new THREE.Vector3(-(KINDS.length / 2) * GAP - 0.05, y, 0), left: true }); };
lv(0.4, '나무');
lv(-0.4, '돌 (도구 Lv10 · 곰 무기 Lv20)');

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.position.z = Math.max(3.4, 3.4 * 1.6 / camera.aspect);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  scene.traverse((o) => { if (o.userData.spin) o.rotation.y = 0.9 + Math.sin(t * 0.8) * 0.7; }); // 도끼·곡괭이 날은 옆을 보니 비스듬히 두고 돌린다
  controls.update();
  renderer.render(scene, camera);
  for (const l of labels) {
    const p = l.at.clone().project(camera);
    const x = (p.x * 0.5 + 0.5) * innerWidth;
    const y = (-p.y * 0.5 + 0.5) * innerHeight;
    if (l.left) { l.el.style.left = `${Math.max(8, x - 10)}px`; l.el.style.top = `${y - innerHeight * 0.155}px`; } else { l.el.style.left = `${x}px`; l.el.style.top = `${y}px`; }
  }
});
window.__tools = { scene, camera, renderer, controls };
