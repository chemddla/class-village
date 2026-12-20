// 마을 꾸밈 시안 화면: 꾸미기 작업대에서 만드는 꾸밈을 마을회관 레벨 줄마다 나란히 세워 본다 (모양은 decor.js 그대로)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeDecor, setLampLight, createDecorView } from './decor.js';
import { vertexColorToon, TIME, toon, setCurveStrength } from './materials.js';
setCurveStrength(0); // 등불 자리 계산(decor.js)도 평평한 땅 기준으로
import { DECOR, DECOR_BY_ID, DECOR_SPOTS, SPOT_BY_ID, paveJoin, spotsOf, swingAngle, seesawTilt } from '../../shared/decor.js';
import { PLAZA } from '../../shared/world.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const night = new URLSearchParams(location.search).has('night'); // ?night: 밤 하늘에 가로등을 켜 본다
scene.background = new THREE.Color(night ? 0x1f2f5f : 0xcfe9f5);
scene.add(new THREE.HemisphereLight(night ? 0x8ea2ff : 0xdbeeff, night ? 0x2f4050 : 0xffe8d6, night ? 0.7 : 1.1));
const sun = new THREE.DirectionalLight(night ? 0xa9bcff : 0xfff1e0, night ? 0.45 : 2.0);
sun.position.set(-20, 30, 25);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), toon(0x9fd27a));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
// 게임 재질의 둥근 지평선·언덕 높이를 끈다 (building-sketch.js 와 같음)
const compile = vertexColorToon.onBeforeCompile;
vertexColorToon.onBeforeCompile = (shader, r) => {
  compile(shader, r);
  shader.uniforms.uCurve.value = 0;
  shader.uniforms.uTerrainInfo.value.x = 1e6;
};

const SX = 5.5, SZ = 7; // 꾸밈 사이 간격
const plaza = new URLSearchParams(location.search).has('plaza'); // ?plaza: 광장 의자 자리에 실제 방향대로 세워 본다
const town = new URLSearchParams(location.search).get('town'); // ?town=sq32: 도시계획 둥근 광장 둘레 꾸밈 자리를 모두 채워 본다 (자리·방향 그대로)
const TOWN_AT = { sq16: [16, 19], sq32: [32, 35], sq48: [48, 51], sq64: [64, 67], star: [0, -48], plaza: [0, 5], nw: [-30, -40] }[town] ?? (town && town.split(',').map(Number));
const rows = plaza || TOWN_AT ? [] : [1, 2, 3, 4, 5].map((lv) => DECOR.filter((k) => k.lv === lv));
const tags = [];
const items = [];
if (plaza) { // 모래 마당 + 가운데 돌판 + 의자 넷 (자리·방향은 shared/decor.js 그대로)
  const sand = new THREE.Mesh(new THREE.CircleGeometry(PLAZA.r, 48).rotateX(-Math.PI / 2), toon(0xe8d6b0)); // 게임 땅처럼 등불 빛을 받는다
  sand.position.set(PLAZA.x, 0.01, PLAZA.z);
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 24), new THREE.MeshLambertMaterial({ color: 0xc6baa6 }));
  mid.position.set(PLAZA.x, 0.03, PLAZA.z);
  scene.add(sand, mid);
  const benches = ['bench_back', 'bench_flower', 'bench_log', 'bench_back'];
  spotsOf('seat').filter((s) => s.id.startsWith('pS')).forEach((s, i) => {
    const k = DECOR_BY_ID[benches[i]];
    const it = makeDecor(k.id, s);
    scene.add(it.g);
    items.push(it);
    tags.push({ text: `${s.id} ${k.name}`, pos: new THREE.Vector3(s.x, -0.2, s.z) });
  });
  tags.push({ text: '광장 가운데', pos: new THREE.Vector3(PLAZA.x, 0.2, PLAZA.z) });
  const q = new URLSearchParams(location.search), pave = q.get('pave'), road = q.get('road') ?? pave; // ?plaza&pave=pave_brick&road=pave_stone: 광장·가까운 큰길 바닥 (이음새 보기)
  const laid = {}; // ?road=pave_stone 만 주면 길만 (광장과 구분되는지 보기)
  if (DECOR_BY_ID[pave]) laid.fP = [pave, ''];
  if (DECOR_BY_ID[road]) for (const id of ['fS1', 'fW1', 'fE1', 'fN1']) laid[id] = [road, ''];
  for (const [id, [k]] of Object.entries(laid)) scene.add(makeDecor(k, { ...SPOT_BY_ID[id], join: paveJoin(id, laid) }).g);
}
if (TOWN_AT) { // 바닥은 종류를 돌아가며 (광장 자갈 · 길 돌판·벽돌), 그 밖은 분류 안 첫 종류부터 돌아가며
  const [cx, cz] = TOWN_AT, PAVES = ['pave_pebble', 'pave_stone', 'pave_brick'];
  const list = DECOR_SPOTS.filter((s) => (s.lv || s.cat === 'pave') && Math.hypot(s.x - cx, s.z - cz) < (s.cat === 'pave' ? 60 : 24) && !(new URLSearchParams(location.search).get('skip') ?? '').split(',').includes(s.id)); // ?skip=fdiag1: 그 바닥은 안 깐 채로
  const laid = Object.fromEntries(list.filter((s) => s.cat === 'pave').map((s) => [s.id, ['pave_stone', '']]));
  list.forEach((s, i) => {
    const ks = DECOR.filter((k) => k.cat === s.cat), k = s.cat === 'pave' ? (s.area.r ? 'pave_pebble' : PAVES[1 + (i % 2)]) : ks[i % ks.length].id;
    const it = makeDecor(k, { ...s, join: paveJoin(s.id, laid) });
    scene.add(it.g);
    items.push(it);
    if (s.cat !== 'pave') tags.push({ text: `${s.id} ${DECOR_BY_ID[k].name}`, pos: new THREE.Vector3(s.x, -0.2, s.z) });
  });
}
rows.forEach((list, row) => list.forEach((k, col) => {
  const x = (col - (list.length - 1) / 2) * SX, z = (row - 2) * SZ;
  const it = makeDecor(k.id, { x, z, rot: 0 });
  if (k.cat === 'lamp' && it.fxg) it.fxg.visible = night; // 게임처럼 횃불은 낮엔 꺼 둔다
  scene.add(it.g);
  items.push(it);
  tags.push({ text: `${k.icon} ${k.name}`, pos: new THREE.Vector3(x, -0.2, z + 1.8) });
}));
for (const t of tags) { const el = document.createElement('div'); el.className = 'tag'; el.textContent = t.text; document.body.append(el); t.el = el; }

const camera = new THREE.PerspectiveCamera(35, 1, 0.3, 400);
const controls = new OrbitControls(camera, canvas);
const row = new URLSearchParams(location.search).get('row');
if (plaza) { camera.position.set(0, 13, PLAZA.z + 17); controls.target.set(0, 0, PLAZA.z); }
else if (TOWN_AT) { camera.position.set(TOWN_AT[0] - 4, 22, TOWN_AT[1] + 24); controls.target.set(TOWN_AT[0], 0, TOWN_AT[1]); }
else if (row != null) { const z = (+row - 2) * SZ, far = Math.max(10, rows[+row].length * SX * 1.15); camera.position.set(0, far * 0.38, z + far); controls.target.set(0, 1, z); }
else { camera.position.set(-6, 26, 34); controls.target.set(0, 0, 0); }
controls.enableDamping = true;
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
setLampLight(night ? 1 : 0);
// ?plaza&night: 광장 가로등 자리에 넷을 세워 둘레 의자가 실제로 밝아지는지 본다 (게임과 같은 createDecorView)
const lampView = plaza && night ? createDecorView(scene) : null;
lampView?.update({ pL1: ['lamp_torch'], pL2: ['lamp_lantern'], pL3: ['lamp_firefly'], pL4: ['lamp_shiny'], pC: ['campfire'] }); // 가운데 모닥불도 둘레를 밝힌다
renderer.setAnimationLoop(() => {
  controls.update();
  TIME.value = performance.now() / 1000;
  for (const { moving } of items) for (const mv of moving) { // 그네·시소: 시안에서는 늘 누가 탄 것처럼
    if (mv.ride === 'swing') mv.p.rotation.x = -swingAngle(TIME.value, 1, mv.i);
    else mv.p.rotation.z = seesawTilt(TIME.value, true, true);
  }
  for (const { bobs } of items) for (const { m, l } of bobs) { // 반딧불 둥실 · 반짝이는 돌 빙글
    const t = TIME.value;
    if (l.bob !== undefined) m.visible = night, m.position.set(l.x + Math.sin(t * 1.3 + l.bob * 2) * 0.05, l.y + Math.sin(t * 2 + l.bob) * 0.05, l.z);
    if (l.gem) m.rotation.y = t * 0.8;
  }
  lampView?.tick(1 / 60, new Map(), 1);
  renderer.render(scene, camera);
  for (const t of tags) { const v = t.pos.clone().project(camera); t.el.style.left = `${(v.x + 1) / 2 * innerWidth}px`; t.el.style.top = `${(1 - v.y) / 2 * innerHeight}px`; t.el.style.display = v.z < 1 ? '' : 'none'; }
});
