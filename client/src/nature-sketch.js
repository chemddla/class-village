// 자연물 확인 화면 (nature.html): 통나무·건초·버섯·연잎·들꽃·선인장을 나란히 놓고 거리별 모양과 시간을 바꿔 본다. 이름표의 수는 삼각형 수
import * as THREE from 'three';
import { logGeometry, hayGeometry, mushroomCluster, pickMushroom, glowCap, padGeometry, lotusGeometry, daisyHead, daisyStem, cactusGeometry, barrelGeometry, natured } from './nature.js';
import { palmGeometry } from './village.js';
import { toon, basic, addOutline, TIME, setObjSnow, CURVE } from './materials.js';
import { createClouds } from './clouds.js';
import { createWeather } from './weather.js';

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
const S = { t: 100, tod: 0.35, wx: 'clear', far: 0, yaw: 0.4, pitch: 0.5, dist: 13, x: 0, z: 0, run: true };
const mat = natured(toon(0xffffff, { vertexColors: true })), thin = toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), glow = basic(0x7fe8f0, { vertexColors: true });
const leaf = natured(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
// [이름, [[도형, 재질, 외곽선]] , 크기]
const KINDS = [
  ['통나무', () => [[logGeometry(), mat, 1]]], ['건초더미', () => [[hayGeometry(), mat, 1]]],
  ['버섯 무리', () => [[mushroomCluster(S.far), mat, !S.far]], 2],
  ['느타리', () => [[pickMushroom('mush_oyster', 0xc9bca6), mat, 1]], 3], ['표고', () => [[pickMushroom('mush_shiitake', 0x7a4a2c), mat, 1]], 3], ['싸리버섯', () => [[pickMushroom('mush_coral', 0xf2c25a), mat, 1]], 3], ['빛버섯', () => [[pickMushroom('mush_glow', 0x5fd8e8), basic(0xffffff, { vertexColors: true })]], 3],
  ['숲 빛버섯 갓', () => [[glowCap(), glow]], 2],
  ['연잎', () => [[padGeometry(0x6fbf5a), mat]]], ['연꽃', () => [[lotusGeometry(0.5), mat]]], ['연꽃 봉오리', () => [[lotusGeometry(0.5, 0xf4a6c4, 0), mat]]],
  ['들꽃', () => [[daisyHead(!!S.far), thin], [daisyStem(!!S.far), thin]], 4],
  ['선인장', () => [[cactusGeometry(S.far ? 6 : 10), mat, 1]], 0.7], ['둥근 선인장', () => [[barrelGeometry(S.far ? 6 : 12), mat, 1]]],
  ['야자나무', () => { const [a, b] = palmGeometry(!S.far); return [[a, mat, 1], [b, leaf]]; }, 0.4],
];
const stage = new THREE.Group(); scene.add(stage);
const COLS = 5, tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
let spots = [];
function build() {
  stage.clear(); spots = [];
  KINDS.forEach(([name, make, s = 1], k) => {
    const x = (k % COLS - 2) * 2.9, z = Math.floor(k / COLS) * 2.9 - 3.4, g = new THREE.Group(); let n = 0;
    for (const [geo, m, line] of make()) { const mesh = new THREE.Mesh(geo, m); if (line) addOutline(mesh, 0.02 / s); g.add(mesh); n += tris(geo); }
    g.position.set(x, 0.02, z); g.scale.setScalar(s); g.rotation.y = 0.5; stage.add(g); spots.push([`${name} <small>${n}</small>`, x, z + 1]);
  });
}
function draw(dt) {
  const W = innerWidth, H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
  S.t += dt; TIME.value = S.t; CURVE.center.set(S.x, S.z); CURVE.yaw.set(Math.sin(S.yaw), Math.cos(S.yaw));
  camera.position.set(S.x + Math.sin(S.yaw) * Math.cos(S.pitch) * S.dist, 0.4 + Math.sin(S.pitch) * S.dist, S.z + Math.cos(S.yaw) * Math.cos(S.pitch) * S.dist);
  camera.lookAt(S.x, 0.3, S.z); camera.updateMatrixWorld();
  weather.update(dt, S.t, S.tod, S.wx, { x: 0, z: 0 }, camera, false, 0); clouds.update(S.t, camera); setObjSnow(weather.trees.ground);
  renderer.render(scene, camera);
  const v = new THREE.Vector3();
  $('tags').innerHTML = spots.map(([n, x, z]) => { v.set(x, 0, z).project(camera); return v.z < 1 ? `<div class="tag" style="left:${(v.x + 1) * W / 2}px;top:${(1 - v.y) * H / 2}px">${n}</div>` : ''; }).join('');
}
const jump = () => { for (let i = 0; i < 40; i++) weather.update(5, (S.t += 0.3), S.tod, S.wx, null, camera, false, 0); };
const panel = () => {
  const row = (title, key, list) => `<h2>${title}</h2>${list.map(([n, v]) => `<button data-k="${key}" data-v='${JSON.stringify(v)}' class="${S[key] === v ? 'on' : ''}">${n}</button>`).join('')}`;
  $('panel').innerHTML = `<h1>자연물 시안</h1>${row('거리별 모양', 'far', [['가까이', 0], ['멀리', 1], ['아주 멀리', 2]])}${row('시간', 'tod', [['새벽', 0.08], ['낮', 0.35], ['해질녘', 0.68], ['밤', 0.9]])}${row('날씨', 'wx', [['맑음', 'clear'], ['눈', 'snow']])}`;
};
$('panel').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S[b.dataset.k] = JSON.parse(b.dataset.v); build(); jump(); panel(); };
let hold = null;
$('c').onpointerdown = (e) => { hold = [e.clientX, e.clientY, e.button]; $('c').setPointerCapture(e.pointerId); };
$('c').onpointermove = (e) => { if (!hold) return; const dx = e.clientX - hold[0], dy = e.clientY - hold[1]; hold = [e.clientX, e.clientY, hold[2]]; if (hold[2] === 2 || e.shiftKey) { S.x -= dx * S.dist * 0.001; S.z -= dy * S.dist * 0.001; } else { S.yaw -= dx * 0.006; S.pitch = Math.min(1.5, Math.max(0.05, S.pitch + dy * 0.005)); } };
$('c').onpointerup = () => { hold = null; };
$('c').oncontextmenu = (e) => e.preventDefault();
addEventListener('wheel', (e) => { S.dist = Math.min(40, Math.max(1, S.dist * (1 + e.deltaY * 0.001))); });
build(); jump(); panel();
// 여러 자리를 가까이 찍어 한 장으로 (개발할 때): [이름, x, z, 거리, 방향, 높이각]
const sheetOf = (list, cols = 4) => {
  const keep = { ...S }, pics = list.map(([n, x, z, d, yaw = 0.4, pitch = 0.4]) => { Object.assign(S, { x, z, dist: d, yaw, pitch }); draw(0.01); return [n, renderer.domElement.toDataURL('image/jpeg', 0.92)]; });
  Object.assign(S, keep); $('ov')?.remove();
  const d = document.createElement('div'); d.id = 'ov'; d.style.cssText = `position:fixed;inset:0;background:#fff;display:grid;grid-template-columns:repeat(${cols},1fr);grid-auto-rows:${100 / Math.ceil(list.length / cols)}vh;gap:2px`;
  d.innerHTML = pics.map(([n, u]) => `<div style="background:url(${u}) center/cover"><b style="background:#fffa">${n}</b></div>`).join(''); document.body.append(d);
};
if (import.meta.env.DEV) Object.assign(window, { sheetOf, spots: () => spots, S, draw, build, jump, renderer, scene, camera });
let last = performance.now();
(function loop() { requestAnimationFrame(loop); const now = performance.now(); if (S.run) draw(Math.min(0.05, (now - last) / 1000)); last = now; })();
