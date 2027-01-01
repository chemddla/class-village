// 고양이 용병단 시안 (mercs.html): 사막·설산까지 열두 마리를 나란히 · ?id=captain 이나 단추로 한 마리를 앞·옆·뒤로. 게임에는 아직 안 쓴다
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MERC_ALL as MERCS } from '../../shared/mercs.js';
import { ANIM, TOOLS } from '../../shared/world.js';
import { makeCat, HUNT } from './cat-npcs.js';
import { updateCatBody } from './villager/animal-head.js';
import { canvasTexture } from './villager/textures.js';
import { makeLabel } from './label.js';
import { buildMercWear, armMerc, MERC_COATS } from './villager/merc-wear.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// 쇼룸(character-view.js)과 같은 조명·배경
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
pmrem.dispose();
scene.background = canvasTexture('bg', 4, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#bfe3f7');
  gr.addColorStop(0.65, '#e6f4fb');
  gr.addColorStop(1, '#fdf3e2');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 0.75));
const key = new THREE.DirectionalLight(0xfff1e0, 1.9);
key.position.set(-1.6, 2.6, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.radius = 6;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.015;
scene.add(key);
const fill = new THREE.DirectionalLight(0xffd2b0, 0.6);
fill.position.set(2.2, 0.9, 1.6);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xf4f8ff, 1.8);
rim.position.set(0.6, 1.8, -2.4);
scene.add(rim);

Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -3, far: 12 });
key.position.multiplyScalar(1.6);
key.shadow.radius = 3;
const ground = new THREE.Mesh(new THREE.CircleGeometry(14, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a4d980', roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);

const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 60);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.55;

const q = new URLSearchParams(location.search);
const chars = [];
const label = (text, x, y, z) => { const l = makeLabel(text, { bg: 'rgba(255,250,240,0.95)', size: 0.6 }); l.position.set(x, y, z); l.material.depthTest = false; l.renderOrder = 9; scene.add(l); chars.push({ root: l }); };
function put(i, x, z, rot, y = 0) {
  const def = MERCS[i];
  const c = makeCat({ name: '', coat: MERC_COATS[def.id], size: def.size, dress: (rig) => buildMercWear(rig, def.id) });
  c.label.visible = false;
  c.juice = () => {}; // 휘두르는 자취·먼지는 게임 장면에만 있다
  armMerc(c, def.id, TOOLS.indexOf(def.tool));
  c.setPose(x, z, rot);
  c.setAnim(ANIM.IDLE);
  const holder = new THREE.Group(); // 높이는 여기서: 캐릭터는 제 y 를 땅에 맞춘다
  holder.position.y = y;
  holder.add(c.root);
  scene.add(holder);
  chars.push(c);
}
const COLS = Math.ceil(MERCS.length / 2);
const PI = Math.PI, SHELF = 1.85; // 윗줄 진열대 높이
const shelf = new THREE.Mesh(new THREE.BoxGeometry(8.2, SHELF, 1.3).translate(0, SHELF / 2, -0.85), new THREE.MeshStandardMaterial({ color: '#d9b98c', roughness: 1 }));
shelf.receiveShadow = true;
scene.add(shelf);
function show(id, back = false) {
  for (const c of chars.splice(0)) c.root.removeFromParent();
  const i = MERCS.findIndex((m) => m.id === id);
  shelf.visible = i < 0;
  if (i < 0) {
    MERCS.forEach((m, k) => { const x = (k % COLS - (COLS - 1) / 2) * 1.5, up = k < COLS; put(k, x, up ? -0.8 : 0.3, back ? PI + 0.5 : 0.22, up ? SHELF : 0); label(`${m.rank} ${m.name}`, x, up ? SHELF - 0.2 : 0.05, up ? -0.15 : 1.3); });
    camera.position.set(0, 2.2, 12); controls.target.set(0, 1.62, 0);
  } else {
    [0, 0.85, -Math.PI / 2, Math.PI].forEach((rot, k) => put(i, (k - 1.5) * 1.3, 0, rot));
    camera.position.set(0, 1.5, 8); controls.target.set(0, 0.65, 0);
  }
  for (const b of document.querySelectorAll('button')) b.classList.toggle('on', b.dataset.id === (i < 0 ? (back ? 'back' : '') : id));
}
for (const [id, text] of [['', '모두'], ['back', '모두 뒷모습'], ...MERCS.map((m) => [m.id, `${m.rank} ${m.name}`])]) {
  const b = document.createElement('button');
  b.textContent = text; b.dataset.id = id; b.onclick = () => show(id, id === 'back');
  document.getElementById('top').append(b);
}
show(q.get('id') ?? '');
window.S = { close: (k, d = 3.1, h = 0.72) => { const x = (k % COLS - (COLS - 1) / 2) * 1.5, y = k < COLS ? SHELF : 0, z = k < COLS ? -0.8 : 0.3; for (const c of chars) if (!c.villager) c.root.visible = false; camera.position.set(x + 0.35, y + h + 0.23, z + d); controls.target.set(x, y + h, z); }, pose: (k, sec) => { for (const c of chars) if (c.villager) { c.setAnim(ANIM[k]); for (let t = 0; t < sec; t += 1 / 60) c.update(1 / 60); c.update = () => {}; } }, near: (x, y) => { camera.position.set(x, y + 0.1, y > 1.5 ? 5 : 6); controls.target.set(x, y, y > 1.5 ? -0.8 : 0.3); }, hit: (k) => { for (const c of chars) c.setAnim?.(HUNT[k].steps[0]); }, chars, show, scene, camera, controls, anim: (a) => { for (const c of chars) c.setAnim?.(ANIM[a]); } };

// 한 마리를 여러 각도로 한 장에 펼친다: S.turn('captain') 온몸 여섯 각도 · S.turn('captain', S.NEAR) 가까이. 칸 [돌린 각도(도), 거리, 볼 높이, 올려다본 높이]
S.FULL = [[20, 4.6, 0.66, 0.35], [60, 4.6, 0.66, 0.35], [100, 4.6, 0.66, 0.35], [180, 4.6, 0.66, 0.35], [230, 4.6, 0.66, 0.35], [310, 4.6, 0.66, 0.35]];
S.NEAR = [[0, 2.1, 0.68, 0.1], [75, 2.1, 0.68, 0.1], [180, 2.1, 0.68, 0.2], [0, 1.9, 0.26, 0.1], [90, 1.9, 0.26, 0.1], [180, 1.9, 0.26, 0.1]];
S.turn = (id, views = S.FULL, anim, sec = 0.5) => {
  for (const c of chars.splice(0)) c.root.removeFromParent();
  shelf.visible = false;
  const i = MERCS.findIndex((m) => m.id === id), k = MERCS[i].size ?? 1;
  put(i, 0, 0, 0);
  const c = chars[0]; if (anim) c.setAnim(ANIM[anim]);
  for (let t = 0; t < sec; t += 1 / 60) { c.update(1 / 60); updateCatBody(c.villager.rig, c.time, false); }
  c.update = () => {};
  const W = Math.floor(innerWidth / 3), H = Math.floor(innerHeight / 2), cv = document.getElementById('turn') ?? document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'turn' }));
  cv.style.cssText = 'position:fixed;inset:0;z-index:99'; cv.width = W * 3; cv.height = H * 2;
  const g = cv.getContext('2d'), cam = new THREE.PerspectiveCamera(20, W / H, 0.05, 60);
  renderer.setSize(W, H, false);
  views.forEach(([deg, d, y, up], n) => { const a = deg * PI / 180; cam.position.set(Math.sin(a) * d * k, (y + up) * k, Math.cos(a) * d * k); cam.lookAt(0, y * k, 0); renderer.render(scene, cam); g.drawImage(canvas, (n % 3) * W, Math.floor(n / 3) * H, W, H); });
  resize();
};
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
resize();
let last = performance.now();
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  for (const c of chars) if (c.villager) { c.update(dt); updateCatBody(c.villager.rig, c.time, false); }
  controls.update();
  renderer.render(scene, camera);
});
