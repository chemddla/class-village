// 마을 창고 상자 시안 화면: 광장 창고 궤짝 하나를 돌려 본다 (모양은 village-store.js 그대로)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createStoreChest } from './village-store.js';
import { setCurveStrength } from './materials.js';
import { STORE } from '../../shared/store.js';

setCurveStrength(0);
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe9f5);
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 1.1));
const sun = new THREE.DirectionalLight(0xfff1e0, 2.0);
sun.position.set(-20, 30, 25);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe8d6b0 }));
ground.position.set(STORE.x, 0, STORE.z);
scene.add(ground);
const chest = createStoreChest(scene, () => true);
chest.root.rotation.y = 0;
const OPEN = new URLSearchParams(location.search).get('open') === '1'; // ?open=1: 뚜껑을 연 모습
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
camera.position.set(STORE.x + 2.2, 2.0, STORE.z + 3.2);
const controls = new OrbitControls(camera, canvas);
controls.target.set(STORE.x, 0.5, STORE.z);
controls.update();
function frame() {
  const w = innerWidth, h = innerHeight;
  if (canvas.width !== w * renderer.getPixelRatio()) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  controls.update();
  chest.open(OPEN, 1 / 60);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();
