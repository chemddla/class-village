// 돌 확인 화면 (stones.html): 돌 종류를 나란히 놓고 거리별 모양 · 날씨 · 시간을 바꿔 본다. 이름표의 수는 그 모양의 삼각형 수 (외곽선 빼고)
import * as THREE from 'three';
import { boulderGeometry, boulderTint, stoneGeometry, shadeFacets, trim, whiten, snowRock, pebble, stony, BOULDER } from './stones.js';
import { propMesh } from './props.js';
import { rockGeometry } from './desert.js';
import { buildRockBlock } from './dungeon-cave.js';
import { STONES } from '../../shared/world.js';
import { createClouds } from './clouds.js';
import { createWeather } from './weather.js';
import { setObjSnow, toon, addOutline, CURVE, TIME } from './materials.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, preserveDrawingBuffer: true });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xdcecf6, 0.0145);
const hemi = new THREE.HemisphereLight(0xfff6ec, 0x9cc98a, 1.65), sun = new THREE.DirectionalLight(0xfff3dc, 2);
scene.add(hemi, sun);
const clouds = createClouds(scene), weather = createWeather(scene, { hemi, sun, clouds });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200, 100, 100).rotateX(-Math.PI / 2), toon(0x9ccf7a));
ground.frustumCulled = false;
scene.add(ground);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 150);
const S = { t: 100, tod: 0.35, wx: 'clear', lod: 0, yaw: 0.3, pitch: 0.42, dist: 24, x: 0, z: 0, run: true };

// [이름, 모양(거리 단계), 색, 재질 선택]
const KINDS = STONES.filter((s) => s.tint).map((s) => [s.name, (l) => boulderGeometry(l > 0), new THREE.Color(BOULDER).multiply(boulderTint(new THREE.Color(), s))]);
const WHITE = new THREE.Color(1, 1, 1), prop = (kind) => () => propMesh([{ kind, x: 0, z: 0, s: 1, rot: 0 }]).geometry;
const wall = (k) => (l) => shadeFacets(whiten(trim(stoneGeometry(1.04, k * 7 + 3, 0, l ? -1 : 1), -0.5)), k).translate(0, 0.42, 0).scale(1.3, 1.9, 1.3);
KINDS.push(
  ['강가 돌', () => shadeFacets(whiten(trim(stoneGeometry(1, 3, 0.55), -0.25)), 3).scale(0.5, 0.3, 0.4), new THREE.Color(0xa9a59b)],
  ['돌탑', prop('cairn'), WHITE], ['바위 언덕', prop('outcrop'), WHITE],
  ['던전 가장자리 돌', () => shadeFacets(whiten(stoneGeometry(0.6, 3, 0.6, 1).scale(1, 0.7, 1)), 3), new THREE.Color(0xb3ab9c)],
  ['바람막이 바위', () => buildRockBlock(0, 0, 0.9).geometry, WHITE], ['자갈', () => shadeFacets(whiten(pebble(0.25).scale(1.15, 0.7, 1)), 1), new THREE.Color(0x9aa2b0)],
  ...[0, 1, 2].map((k) => [`굴 벽 ${k + 1}`, wall(k), new THREE.Color().setHSL(0.085, 0.42, 0.5)]),
  ...[2, 5, 9].map((k, i) => [`설산 바위 ${i + 1}`, (l) => snowRock(k, l > 0).scale(1.6, 1.6, 1.6), new THREE.Color(0x8d98ab), { snow: true }]),
  ...[0, 1, 2].map((k) => [`사막 바위 ${k + 1}`, (l) => rockGeometry(k * 2.1 + 1, l ? { sides: 8 } : undefined).scale(1.1, 1.9, 1.1), WHITE]),
  ['사막 큰 바위', (l) => rockGeometry(4.4, { sides: l ? 12 : 22, bands: 9, taper: 0.2 }).scale(1.1, 2.2, 1.1), WHITE],
);
const COLS = 6, GAP = 3, tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const stage = new THREE.Group();
scene.add(stage);
let spots = [];
function build() {
  stage.clear(); spots = [];
  KINDS.forEach(([name, make, color, opt], k) => {
    const x = (k % COLS - (COLS - 1) / 2) * GAP, z = Math.floor(k / COLS) * GAP - 7, g = make(S.lod);
    const mesh = new THREE.Mesh(g, stony(toon(0xffffff, { vertexColors: true }), opt)); mesh.material.color.copy(color);
    if (!S.lod) addOutline(mesh, 0.03);
    mesh.position.set(x, 0, z); mesh.rotation.y = k * 1.3;
    stage.add(mesh); spots.push([`${name} <small>${tris(g)}</small>`, x, z + 0.9]);
  });
}
function draw(dt) {
  S.t += dt; TIME.value = S.t;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  camera.position.set(S.x + Math.sin(S.yaw) * Math.cos(S.pitch) * S.dist, 0.4 + Math.sin(S.pitch) * S.dist, S.z + Math.cos(S.yaw) * Math.cos(S.pitch) * S.dist);
  camera.lookAt(S.x, 0.4, S.z); camera.updateMatrixWorld();
  CURVE.center.set(0, 0); CURVE.yaw.set(Math.sin(S.yaw), Math.cos(S.yaw));
  weather.update(dt, S.t, S.tod, S.wx, { x: 0, z: 0 }, camera, false, 0);
  clouds.update(S.t, camera);
  setObjSnow(weather.trees.ground);
  renderer.render(scene, camera);
}
function jump() { for (let i = 0; i < 40; i++) weather.update(5, (S.t += 0.3), S.tod, S.wx, null, camera, false, 0); }
const WX = { clear: '맑음', snow: '눈' }, TODS = [['새벽', 0.08], ['낮', 0.35], ['해질녘', 0.68], ['밤', 0.9]];
function panel() {
  const b = (label, on, act) => `<button class="${on ? 'on' : ''}" data-act='${JSON.stringify(act)}'>${label}</button>`;
  $('panel').innerHTML = `<h1>돌 시안</h1><h2>거리별 모양</h2>${['가까이', '멀리 (20m)'].map((n, i) => b(n, S.lod === i, { lod: i })).join('')}
    <h2>날씨</h2>${Object.entries(WX).map(([k, v]) => b(v, S.wx === k, { wx: k })).join('')}
    <h2>시간</h2>${TODS.map(([n, t]) => b(n, S.tod === t, { tod: t })).join('')}`;
}
$('panel').addEventListener('click', (e) => { const a = e.target.dataset?.act; if (a) { Object.assign(S, JSON.parse(a)); build(); jump(); panel(); } });
let drag = null;
$('c').addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; $('c').setPointerCapture(e.pointerId); });
$('c').addEventListener('pointermove', (e) => {
  if (!drag) return;
  S.yaw -= (e.clientX - drag[0]) * 0.006; S.pitch = THREE.MathUtils.clamp(S.pitch + (e.clientY - drag[1]) * 0.004, 0.02, 1.4);
  drag = [e.clientX, e.clientY];
});
$('c').addEventListener('pointerup', () => { drag = null; });
$('c').addEventListener('wheel', (e) => { S.dist = THREE.MathUtils.clamp(S.dist * (1 + e.deltaY * 0.001), 2, 60); }, { passive: true });
const v = new THREE.Vector3();
function tags() {
  $('tags').innerHTML = spots.map(([n, x, z]) => { v.set(x, 0, z).project(camera); return v.z > 1 ? '' : `<div class="tag" style="left:${(v.x + 1) / 2 * innerWidth}px;top:${(1 - v.y) / 2 * innerHeight}px">${n}</div>`; }).join('');
}
let last = performance.now();
function loop(n) { const dt = Math.min(0.1, (n - last) / 1000); last = n; if (S.run) { draw(dt); tags(); } requestAnimationFrame(loop); }
build(); jump(); panel();
requestAnimationFrame(loop);
if (import.meta.env.DEV) window.__stones = { S, KINDS, draw, build, jump, tags, panel, tris, renderer, scene, camera };
