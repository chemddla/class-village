// 고양이 NPC 시안: 주민 몸 + 고양이 머리 (cat.html)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { ACTIONS } from './villager/actions.js';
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
    shortenBody(villager.rig, { ...BODY, ...CAT_COATS[k].short });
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
// 건물에서 일하는 동작 (villager/work-actions.js) · 앉아서 하는 것은 의자 없이 걸터앉은 자세로
button('망치질', () => villager.setAction('workHammer'));
button('톱질', () => villager.setAction('workSaw'));
button('대패질', () => villager.setAction('workPlane'));
button('풀무질', () => villager.setAction('workBellows'));
button('숫돌', () => villager.setAction('workGrind'));
button('약 빻기', () => villager.setAction('workPestle'));
button('물약 흔들기', () => villager.setAction('workShake'));
button('꽃 다듬기', () => villager.setAction('workArrange'));
button('쪽지 붙이기', () => villager.setAction('workPin'));
button('읽기', () => villager.setAction('workRead'));
button('돋보기', () => villager.setAction('workInspect'));
button('먼지 털기', () => villager.setAction('workDust'));
button('저울', () => villager.setAction('workWeigh'));
button('장부', () => villager.setAction('workWrite'));
button('먹이', () => villager.setAction('workFeed'));
button('밧줄', () => villager.setAction('workRope'));
button('멀리 보기', () => villager.setAction('workLookout'));
button('가위질', () => villager.setAction('workSnip'));
button('빗질', () => villager.setAction('workComb'));
button('옷 개기', () => villager.setAction('workFold'));
button('줄자', () => villager.setAction('workMeasure'));
button('앉아 동전', () => villager.setAction('sitCount'));
button('앉아 도장', () => villager.setAction('sitStamp'));
button('앉아 쓰기', () => villager.setAction('sitWrite'));
button('외곽선: ON', (b) => { toon = !toon; b.textContent = `외곽선: ${toon ? 'ON' : 'OFF'}`; });
button('자동 회전', (b) => { spin = !spin; b.classList.toggle('on', spin); });

// 여러 마리 나란히 보기: cat.html?show=persian,mainecoon,… (털 이름) → 고른 고양이들을 네 마리씩 줄지어 세우고 머리 위에 이름을 단다
const lineup = [];
// 동작도 함께 보기: &acts=workHammer,workSaw,… → 고양이마다 그 동작을 되풀이하고 바닥 이름표에 동작 이름 (털 이름이 모자라면 앞에서부터 돌려 씀) · &per=6 한 줄에 몇 마리
const QS = new URLSearchParams(location.search);
const acts = QS.get('acts')?.split(',').filter(Boolean) ?? [];
const coats = QS.get('show')?.split(',').filter((k) => CAT_COATS[k]) ?? [];
const show = acts.length && coats.length ? acts.map((_, i) => coats[i % coats.length]) : coats;
if (show.length) {
  villager.root.visible = false;
  contact.visible = false;
  top.style.display = 'none';
  const PER = Number(QS.get('per')) || 4, GAP = Number(QS.get('gap')) || 0.8;
  const rows = Math.ceil(show.length / PER);
  show.forEach((k, i) => {
    const v = createVillager(body(k));
    scene.add(v.root);
    buildCatHead(v.rig, k, HEAD); // 몸 다듬기는 제자리(원점)에서 잰 뒤 자리로 옮긴다
    buildCatBody(v.rig, k);
    shortenBody(v.rig, { ...BODY, ...CAT_COATS[k].short });
    buildApron(v.rig, CAT_APRON[k]);
    const row = Math.floor(i / PER), n = Math.min(PER, show.length - row * PER);
    v.root.position.set((i % PER - (n - 1) / 2 + (row % 2 ? 0.5 : 0) - (rows > 1 ? 0.25 : 0)) * GAP, 0, (rows - 1) * 0.85 - row * 1.7); // 뒷줄일수록 멀리 · 줄마다 반 칸 어긋나게 (앞줄에 가리지 않게)
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const g = cv.getContext('2d');
    g.font = '700 60px "Malgun Gothic", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 12; g.strokeStyle = '#ffffff'; g.lineJoin = 'round';
    const name = acts[i] ?? CAT_COATS[k].label;
    if (acts[i]) v.setAction(acts[i]);
    g.strokeText(name, 256, 64);
    g.fillStyle = '#5a3b2c';
    g.fillText(name, 256, 64);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    tag.scale.set(0.64, 0.16, 1);
    tag.position.set(v.root.position.x, 0.02, v.root.position.z + 0.32); // 발 앞 바닥에: 머리 위에 달면 뒷줄 고양이와 겹친다
    tag.renderOrder = 10;
    scene.add(tag);
    lineup.push(v);
  });
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
  key.shadow.camera.updateProjectionMatrix();
  const fit = Math.max(1, 1.45 / (innerWidth / innerHeight)); // 세로로 긴 창에서는 양 끝이 잘리지 않게 물러선다
  camera.position.set(0, 3.4 * fit, 6 * fit);
  controls.target.set(0, 0.5, 0);
  controls.maxDistance = 10;
}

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
  for (const v of lineup) {
    v.update(clock.elapsedTime, dt);
    updateCatBody(v.rig, clock.elapsedTime);
    syncToon(v.root, toon);
  }
  controls.update();
  renderer.render(scene, camera);
});
window.__cat = { scene, camera, controls, villager, renderer, updateCatBody, syncToon, ACTIONS }; // 동작 확인용 (rAF 가 멈춘 창에서도 직접 그려 본다)
