// 박물관 전시물 시안 화면 (client/museum.html?k=fish|bug|fossil): 종마다 한 줄로 늘어놓고 움직임까지 본다 (모양은 museum-models.js 그대로)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FISH, BUGS, FOSSILS } from '../../shared/world.js';
import { exhibitFish, exhibitBug, exhibitFossil } from './museum-models.js';
import { vertexColorToon } from './materials.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfeaf2);
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 1.1));
const sun = new THREE.DirectionalLight(0xfff1e0, 2.0);
sun.position.set(-5, 10, 8);
scene.add(sun);
const compile = vertexColorToon.onBeforeCompile; // 둥근 지평선·언덕 높이 끄기 (평평한 시안)
vertexColorToon.onBeforeCompile = (shader, r) => { compile(shader, r); shader.uniforms.uCurve.value = 0; shader.uniforms.uTerrainInfo.value.x = 1e6; };

const kind = new URLSearchParams(location.search).get('k') ?? 'fish';
const list = kind === 'bug' ? BUGS : kind === 'fossil' ? FOSSILS : FISH;
const make = kind === 'bug' ? exhibitBug : kind === 'fossil' ? exhibitFossil : exhibitFish;
const cols = 6, gap = kind === 'fossil' ? 1.6 : 1.3;
const items = list.map((s, i) => {
  const g = make(s);
  g.position.set((i % cols - (cols - 1) / 2) * gap, kind === 'fish' ? 0.5 : 0, Math.floor(i / cols) * gap);
  g.rotation.y = kind === 'fish' ? 0.5 : -0.6;
  scene.add(g);
  return g;
});
const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 200);
camera.position.set(-1, 5, Math.ceil(list.length / cols) * gap + 5);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.3, (Math.ceil(list.length / cols) - 1) * gap / 2);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => {
  const t = performance.now() / 1000;
  items.forEach((g, i) => {
    if (g.userData.tail) g.userData.tail.rotation.y = Math.sin(t * 7 + i) * 0.45;
    for (const [p, side] of g.userData.wings ?? []) p.rotation.x = side * Math.sin(t * 6 + i) * 0.5;
  });
  controls.update();
  renderer.render(scene, camera);
});
