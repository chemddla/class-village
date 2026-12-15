// 궁사 장궁 시안: 나무 활(왼쪽)과 나무 장궁(오른쪽)을 나란히 세워 같은 동작의 같은 순간을 견준다
// ?equip=bow,longBow (기본, 쉼표로 나란히 세울 장비) · ?pose=bowAim (기본) · longCharge · bowVolley … · ?at=초 (그 순간에 멈춤, 안 주면 되풀이) · ?turn=라디안 (몸 방향) · ?zoom=배
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { MOVE, LONG_DRAW } from './villager/actions.js';
import { syncToon } from './villager/toon.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
scene.background = new THREE.Color('#dcEEf8');
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 0.75));
const key = new THREE.DirectionalLight(0xfff1e0, 1.9);
key.position.set(-1.6, 2.6, 2.2);
key.castShadow = true;
scene.add(key);
const ground = new THREE.Mesh(new THREE.CircleGeometry(4, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a9dc86', roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);

const params = new URLSearchParams(location.search);
const pose = params.get('pose') ?? 'bowAim';
const turn = Number(params.get('turn') ?? Math.PI / 2);
const equips = (params.get('equip') ?? 'bow,longBow').split(',');
const people = equips.map((id, i) => {
  const v = createVillager(PRESETS.boy);
  v.root.position.x = (i - (equips.length - 1) / 2) * 1.1;
  v.root.rotation.y = turn;
  v.equip(id);
  const play = () => v.setAction(pose, undefined, () => { if (!params.has('at')) setTimeout(play, 500); });
  play();
  scene.add(v.root);
  return { v, long: id === 'longBow' };
});
const step = (t, dt) => { for (const p of people) { MOVE.long = p.long; p.v.update(t, dt); syncToon(p.v.root, true); } MOVE.long = false; };

const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
const zoom = Number(params.get('zoom') ?? 1);
camera.position.set(0, 0.9 / zoom + 0.1, 4.2 / zoom);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.45, 0);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
const clock = new THREE.Clock();
const atSec = params.has('at') ? Number(params.get('at')) : null;
let simT = 0;
if (atSec != null) for (; simT < atSec; simT += 1 / 60) step(simT, 1 / 60);
renderer.setAnimationLoop(() => {
  const dt = atSec != null ? 0 : Math.min(clock.getDelta(), 0.05);
  step(atSec != null ? simT : clock.elapsedTime, dt);
  controls.update();
  renderer.render(scene, camera);
});
window.__lb = { people, MOVE, LONG_DRAW, redo: () => step(simT, 0) }; // redo: 값 바꾼 뒤 멈춘 순간을 다시 그린다 (창이 숨어도)
