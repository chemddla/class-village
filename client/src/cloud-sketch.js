// 구름 확인 화면 (clouds.html): 종류를 나란히 보거나, 날씨·시간·날짜마다 어떤 하늘이 되는지 본다. 끌면 둘러보고, 빨리 돌리면 흐르고 바뀌는 모습이 보인다
import * as THREE from 'three';
import { createClouds, KINDS, SKY_NAMES, skyId } from './clouds.js';
import { createWeather } from './weather.js';
import { toon, CURVE, TIME } from './materials.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, preserveDrawingBuffer: true });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xdcecf6, 0.0145);
const hemi = new THREE.HemisphereLight(0xfff6ec, 0x9cc98a, 1.65), sun = new THREE.DirectionalLight(0xfff3dc, 2);
scene.add(hemi, sun);
const clouds = createClouds(scene);
const weather = createWeather(scene, { hemi, sun, clouds });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200, 100, 100).rotateX(-Math.PI / 2), toon(0x9ccf7a));
ground.frustumCulled = false;
scene.add(ground);
const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 150);
const S = { t: 100, tod: 0.35, wx: 'clear', day: 0, yaw: 0.4, pitch: 0.2, speed: 1, view: 'sky', kind: null, run: true };
const quads = () => scene.getObjectByName('구름').geometry;

// 종류마다 하나씩 나란히: 구름 판의 자리만 바꿔 놓는다 (모양·색은 게임 그대로)
const ids = Object.keys(KINDS), COLS = 3;
function lineUp() {
  const g = quads(), A = g.attributes, f = new THREE.Vector3();
  let k = 0;
  const each = (id, col, row) => {
    const K = KINDS[id], az = S.yaw + 0.13 + (col - (COLS - 1) / 2) * 0.4, el = S.pitch + (1 - row) * 0.27, w = id === 'tower' ? 34 : 54, rect = clouds.rects[id][S.shape % clouds.rects[id].length];
    f.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(300);
    A.iPos.setXYZ(k, f.x, f.y + camera.position.y, f.z); A.iSize.setXY(k, w, w * K.h); A.iLook.setXYZ(k, k * 0.13, 1, 0);
    A.iCell.setXYZW(k, ...rect.cell); A.iTrim.setXYZW(k, ...rect.trim); A.iKind.setXYZW(k, 1, K.wisp ?? 0, K.sheet ?? 0, K.wob); A.iTone.setXY(k, K.tone, K.alpha);
    k++;
  };
  ids.forEach((id, i) => each(id, i % COLS, Math.floor(i / COLS)));
  g.instanceCount = k;
}
S.shape = 0;

function draw(dt) {
  S.t += dt; TIME.value = S.t;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camera.position.set(0, 3, 0);
  camera.lookAt(Math.sin(S.yaw) * Math.cos(S.pitch), 3 + Math.sin(S.pitch), -Math.cos(S.yaw) * Math.cos(S.pitch));
  camera.updateMatrixWorld();
  CURVE.center.set(0, 0); CURVE.yaw.set(-Math.sin(S.yaw), Math.cos(S.yaw));
  weather.update(dt, S.t, S.tod, S.wx, { x: 0, z: 0 }, camera, false, S.day);
  clouds.update(S.t, camera);
  if (S.view === 'kinds') lineUp();
  renderer.render(scene, camera);
}
// 날씨·시간을 바꾸면 기다리지 않고 바로 그 하늘로
function jump() {
  for (let i = 0; i < 40; i++) weather.update(5, (S.t += 0.3), S.tod, S.wx, null, camera, false, S.day);
  clouds.force(S.kind ? { [S.kind]: { cumulus: 0.7, tower: 0.2, roll: 0.35, layer: 0.4, lens: 0.3 }[S.kind] ?? 0.25 } : null);
  weather.update(0.01, S.t, S.tod, S.wx, null, camera, false, S.day);
}

const WX = { clear: '맑음', rain: '비', snow: '눈', petals: '벚꽃잎', leaves: '낙엽' };
const TODS = [['새벽', 0.08], ['낮', 0.35], ['해질녘', 0.68], ['밤', 0.9]];
function panel() {
  const b = (label, on, act) => `<button class="${on ? 'on' : ''}" data-act='${JSON.stringify(act)}'>${label}</button>`;
  $('panel').innerHTML = `<h1>구름 시안</h1>
    ${b('종류 나란히', S.view === 'kinds', { view: 'kinds', kind: null })}${b('하늘 보기', S.view === 'sky' && !S.kind, { view: 'sky', kind: null })}
    <h2>한 종류만 띄우기</h2>${ids.map((id) => b(KINDS[id].name, S.kind === id, { view: 'sky', kind: id })).join('')}
    <h2>날씨 · 지금은 ${SKY_NAMES[skyId(S.wx, S.day)]}</h2>${Object.entries(WX).map(([k, v]) => b(v, S.wx === k, { wx: k })).join('')}
    <h2>맑은 날 하늘 (날마다 바뀜)</h2>${[0, 1, 2, 3, 4].map((d) => b(SKY_NAMES[skyId('clear', d)], S.wx === 'clear' && S.day === d, { wx: 'clear', day: d, view: 'sky', kind: null })).join('')}
    <h2>시간</h2>${TODS.map(([n, t]) => b(n, S.tod === t, { tod: t })).join('')}
    <h2>빠르기</h2>${[1, 10, 40].map((x) => b(x === 1 ? '게임 그대로' : `${x}배`, S.speed === x, { speed: x })).join('')}`;
}
$('panel').addEventListener('click', (e) => {
  const act = e.target.dataset?.act;
  if (!act) return;
  Object.assign(S, JSON.parse(act));
  if (S.view === 'kinds') Object.assign(S, { yaw: 0.4, pitch: 0.2 });
  jump(); panel();
});
let drag = null;
$('c').addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; $('c').setPointerCapture(e.pointerId); });
$('c').addEventListener('pointermove', (e) => {
  if (!drag) return;
  S.yaw -= (e.clientX - drag[0]) * 0.002; S.pitch = THREE.MathUtils.clamp(S.pitch + (e.clientY - drag[1]) * 0.002, -0.3, 1.3);
  drag = [e.clientX, e.clientY];
});
$('c').addEventListener('pointerup', () => { drag = null; });

const v = new THREE.Vector3();
function tags() {
  const box = $('tags');
  if (S.view !== 'kinds') { box.innerHTML = ''; return; }
  const P = quads().attributes, out = ids.map((id, k) => {
    v.set(P.iPos.getX(k), P.iPos.getY(k) - 30, P.iPos.getZ(k)).project(camera);
    return `<div class="tag" style="left:${(v.x + 1) / 2 * innerWidth}px;top:${(1 - v.y) / 2 * innerHeight}px">${KINDS[id].name} <small>${KINDS[id].real}</small></div>`;
  });
  box.innerHTML = out.join('');
}
let last = performance.now();
function loop(n) {
  const dt = Math.min(0.1, (n - last) / 1000);
  last = n;
  if (S.run) { for (let i = 0; i < Math.min(8, S.speed); i++) if (i < S.speed - 1) clouds.update((S.t += dt * Math.max(1, S.speed / 8)), camera); draw(dt); tags(); }
  requestAnimationFrame(loop);
}
jump(); panel();
requestAnimationFrame(loop);
if (import.meta.env.DEV) window.__sky = { S, draw, jump, tags, panel, clouds, createClouds };
