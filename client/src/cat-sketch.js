// 고양이 NPC 시안: 주민 몸 + 고양이 머리 (cat.html)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { buildCatHead, buildCatBody, updateCatBody, shortenBody, CAT_COATS } from './villager/animal-head.js';
import { buildApron, APRONS, CAT_APRON } from './villager/cat-apron.js';
import { contactShadow, canvasTexture, setMaxAnisotropy } from './villager/textures.js';
import { syncToon } from './villager/toon.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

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
Object.assign(key.shadow.camera, { left: -0.9, right: 0.9, top: 1.4, bottom: -0.4 });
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

const ground = new THREE.Mesh(new THREE.CircleGeometry(3, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
  roughness: 1,
  map: canvasTexture('groundTex', 512, 512, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#a9dc86');
    gr.addColorStop(0.7, '#9fd57d');
    gr.addColorStop(1, '#e6f4fb');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }),
}));
ground.receiveShadow = true;
scene.add(ground);
const contact = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.45).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false }));
contact.position.y = 0.002;
scene.add(contact);

const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
camera.position.set(0.55, 0.78, 2.7);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.5, 0);
controls.enableDamping = true;
controls.minDistance = 0.6;
controls.maxDistance = 6;
controls.maxPolarAngle = Math.PI * 0.55;

// 몸: 머리카락 없이 맨몸으로 만들고, 살색을 털 색에 맞춘다
let coatName = 'cheese';
const BODY = { torso: 0.8, arm: 0.75, leg: 0.6 }; // 원래 길이에 곱할 값: 몸통·팔·다리를 짧게
const HEAD = { sink: -0.005 }; // 음수면 원래 캐릭터 머리 높이보다 위로 올린다
const body = (coat) => ({
  ...PRESETS.boy, hair: 'none', skin: CAT_COATS[coat].fur, outfit: 'base',
});
const villager = createVillager(body(coatName));
scene.add(villager.root);
buildCatHead(villager.rig, coatName, HEAD);
buildCatBody(villager.rig, coatName);
shortenBody(villager.rig, BODY);
let apron = CAT_APRON[coatName]; // 앞치마 종류 (null 이면 맨몸). 털색을 바꾸면 그 고양이에게 어울리는 앞치마로
buildApron(villager.rig, apron);

let toon = true;
let spin = false;
const top = document.getElementById('top');
function button(label, onClick) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => onClick(b);
  top.appendChild(b);
  return b;
}
const coatButtons = Object.entries(CAT_COATS).map(([k, c]) => {
  const b = button(c.label, () => {
    coatName = k;
    villager.set(body(k)); // 몸을 다시 만들면 머리도 사람 머리로 돌아가므로 고양이 머리를 다시 붙인다
    buildCatHead(villager.rig, k, HEAD);
    buildCatBody(villager.rig, k);
    shortenBody(villager.rig, BODY);
    if (apron) apron = CAT_APRON[k];
    buildApron(villager.rig, apron);
    apronButtons.forEach((x) => x.classList.toggle('on', x.dataset.apron === String(apron)));
    coatButtons.forEach((x) => x.classList.toggle('on', x === b));
  });
  b.classList.toggle('on', k === coatName);
  return b;
});
const apronButtons = [...Object.entries(APRONS).map(([k, a]) => [k, a.label]), [null, '앞치마 벗기']].map(([k, label]) => {
  const b = button(label, () => {
    apron = k;
    buildApron(villager.rig, k);
    apronButtons.forEach((x) => x.classList.toggle('on', x === b));
  });
  b.dataset.apron = String(k);
  b.classList.toggle('on', k === apron);
  return b;
});
button('인사', () => villager.setAction('wave'));
button('이야기', () => villager.setAction('talk'));
button('끄덕', () => villager.setAction('nod'));
button('외곽선: ON', (b) => { toon = !toon; b.textContent = `외곽선: ${toon ? 'ON' : 'OFF'}`; });
button('자동 회전', (b) => { spin = !spin; b.classList.toggle('on', spin); });

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (spin) villager.root.rotation.y += dt * 0.6;
  villager.update(clock.elapsedTime, dt);
  updateCatBody(villager.rig, clock.elapsedTime);
  syncToon(villager.root, toon);
  controls.update();
  renderer.render(scene, camera);
});
window.__cat = { scene, camera, controls, villager };
