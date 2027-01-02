// 꽃 디자인 시안: 심은 꽃(plantGeometry) 을 종류(줄) × 색(칸) 으로 늘어놓고 돌려 본다
// ?stage=0~2 자란 단계 · ?far=1 멀리서 쓰는 성긴 모양 · ?all=1 모든 색 · ?only=tulip 한 종류만
// ?wild=1: 채집하는 꽃(flowers.js)을 종류(줄) × 거리별 모양(칸: 가까이·멀리·아주 멀리)으로
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { plantGeometry } from './village.js';
import * as F from './flowers.js';
import { toon, windToon, vertexColorToon, addOutline } from './materials.js';
import { FLOWER_COLORS, FLOWER_SPECIES, WILD_ROSE_COLORS } from '../../shared/world.js';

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
const mat = toon(0xffffff, { vertexColors: true }), thin = F.nodding(windToon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
for (const m of [mat, thin, vertexColorToon]) {
  const compile = m.onBeforeCompile;
  m.onBeforeCompile = (shader, r) => { compile?.(shader, r); if (shader.uniforms.uCurve) shader.uniforms.uCurve.value = 0; if (shader.uniforms.uTerrainInfo) shader.uniforms.uTerrainInfo.value.x = 1e6; };
}
const SPECIES = new URLSearchParams(location.search).get('only')?.split(',') ?? ['rose', 'tulip', 'cosmos', 'pansy'];
const COLORS = new URLSearchParams(location.search).get('all') ? Object.keys(FLOWER_COLORS) : ['red', 'yellow', 'white', 'purple'];
const tags = [];
const WILD = new URLSearchParams(location.search).get('wild');
if (WILD) {
  const dye = (m, c) => Object.assign(m.clone(), { color: new THREE.Color(c), onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey });
  const yellow = dye(thin, 0xffd23f), rose = (c) => dye(mat, FLOWER_COLORS[c].color);
  const KINDS = [
    ['민들레', (k) => [[F.dandelionLeaves(k), thin], [F.dandelionBlooms(k), yellow]], 1.3],
    ['솜털 민들레', (k) => [[F.dandelionLeaves(k), thin], [F.dandelionPuffs(k), thin]], 1.3],
    ...['red', 'yellow', 'white', 'pink'].map((c) => [`${FLOWER_COLORS[c].name} 장미`, (k) => [[F.roseLeaves(k), mat, 0.007], [F.roseBlooms(k), rose(c), 0.006]], 1]),
    ['연꽃', (k) => (k > 1 ? [] : [[F.lotusPlant(0xf4a6c4, k), mat, 0.007]]), 1.6],
  ].filter(([name]) => WILD === '1' || name.includes(WILD));
  KINDS.forEach(([name, make, size], r) => [0, 1, 2].forEach((k) => {
    const at = new THREE.Vector3((k - 1) * 1.1, 0, (r - (KINDS.length - 1) / 2) * 1.1);
    for (const [geo, m, line] of make(k)) {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.copy(at); mesh.scale.setScalar(size);
      scene.add(line && !k ? addOutline(mesh, line) : mesh);
    }
    if (!k) tags.push([at.clone().add(new THREE.Vector3(-0.7, 0.2, 0)), name]);
  }));
} else SPECIES.forEach((sp, r) => COLORS.map((c) => (sp === 'rose' && !WILD_ROSE_COLORS.includes(c) ? 'pink' : c)).forEach((c, i) => { // 장미는 네 가지 색뿐
  const mesh = new THREE.Mesh(plantGeometry(`flower_${sp}_${c}`, Number(new URLSearchParams(location.search).get('stage') ?? 2), 0, 3, false, !!new URLSearchParams(location.search).get('far')), mat);
  mesh.position.set((i - (COLORS.length - 1) / 2) * 0.9, 0, (r - 1.5) * 0.9);
  addOutline(mesh, 0.007);
  scene.add(mesh);
  if (i === 0) tags.push([mesh.position.clone().add(new THREE.Vector3(-0.6, 0.2, 0)), FLOWER_SPECIES[sp].name]);
}));
const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
camera.position.set(0, ...(new URLSearchParams(location.search).get('only') ? [0.9, 2] : [3, 6.2]));
const ctl = new OrbitControls(camera, canvas);
ctl.target.set(0, 0.15, 0);
window.view = (px, py, pz, tx, ty, tz) => { camera.position.set(px, py, pz); ctl.target.set(tx, ty, tz); };
const els = tags.map(([, t]) => Object.assign(document.body.appendChild(document.createElement('div')), { className: 'tag', textContent: t }));
renderer.setAnimationLoop(() => {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  ctl.update();
  tags.forEach(([p], i) => { const v = p.clone().project(camera); els[i].style.left = `${(v.x + 1) / 2 * w}px`; els[i].style.top = `${(1 - v.y) / 2 * h}px`; });
  renderer.render(scene, camera);
});
