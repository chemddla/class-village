// 꽃 디자인 시안: 심은 꽃(plantGeometry) 을 종류(줄) × 색(칸) 으로 늘어놓고 돌려 본다
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { plantGeometry } from './village.js';
import { toon, vertexColorToon, addOutline } from './materials.js';
import { FLOWER_COLORS, FLOWER_SPECIES } from '../../shared/world.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe9f5);
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 1.1));
const sun = new THREE.DirectionalLight(0xfff1e0, 2.0);
sun.position.set(-8, 12, 10);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x9fd27a }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const mat = toon(0xffffff, { vertexColors: true });
for (const m of [mat, vertexColorToon]) {
  const compile = m.onBeforeCompile;
  m.onBeforeCompile = (shader, r) => { compile?.(shader, r); if (shader.uniforms.uCurve) shader.uniforms.uCurve.value = 0; if (shader.uniforms.uTerrainInfo) shader.uniforms.uTerrainInfo.value.x = 1e6; };
}
const SPECIES = new URLSearchParams(location.search).get('only')?.split(',') ?? ['rose', 'tulip', 'cosmos', 'pansy'];
const COLORS = new URLSearchParams(location.search).get('all') ? Object.keys(FLOWER_COLORS) : ['red', 'yellow', 'white', 'purple'];
const tags = [];
SPECIES.forEach((sp, r) => COLORS.forEach((c, i) => {
  const mesh = new THREE.Mesh(plantGeometry(`flower_${sp}_${c}`, Number(new URLSearchParams(location.search).get('stage') ?? 2)), mat);
  mesh.position.set((i - (COLORS.length - 1) / 2) * 0.9, 0, (r - 1.5) * 0.9);
  addOutline(mesh, 0.012);
  scene.add(mesh);
  if (i === 0) tags.push([mesh.position.clone().add(new THREE.Vector3(-0.6, 0.2, 0)), FLOWER_SPECIES[sp].name]);
}));
const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
camera.position.set(0, ...(new URLSearchParams(location.search).get('only') ? [0.9, 2] : [3, 6.2]));
const ctl = new OrbitControls(camera, canvas);
ctl.target.set(0, 0.15, 0);
const els = tags.map(([, t]) => Object.assign(document.body.appendChild(document.createElement('div')), { className: 'tag', textContent: t }));
renderer.setAnimationLoop(() => {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  ctl.update();
  tags.forEach(([p], i) => { const v = p.clone().project(camera); els[i].style.left = `${(v.x + 1) / 2 * w}px`; els[i].style.top = `${(1 - v.y) / 2 * h}px`; });
  renderer.render(scene, camera);
});
