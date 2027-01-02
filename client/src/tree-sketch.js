// 나무 확인 화면 (trees.html): 나무 종류를 나란히 놓고 거리별 모양 세 단계 · 날씨 · 시간을 바꿔 본다. 이름표의 수는 그 모양의 삼각형 수 (잎 + 줄기, 외곽선 빼고)
import * as THREE from 'three';
import { roundCanopy, pineCanopy, ovalCanopy, willowCanopy, deadCanopy, thornCanopy, palmGeometry, fruitCanopy, trunkGeometry, swampTrunk, seasonLeaves, SEASON, FAR_SEG, VERY_FAR_SEG } from './village.js';
import { cypressCanopy } from './swamp.js';
import { grained, stumpGeometry, oldTrunk, bigStump, bushCanopy, BUSH_GREEN, BIRCH_BARK } from './trees.js';
import { propParts, plantBushes } from './props.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createClouds } from './clouds.js';
import { createWeather } from './weather.js';
import { setObjSnow, toon, swayToon, hangToon, addOutline, TREE_LINE, CURVE, TIME } from './materials.js';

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
const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 150);
const S = { t: 100, tod: 0.35, wx: 'clear', lod: 0, yaw: 0, pitch: 0.3, dist: 26, x: 0, z: 0, view: 'kinds', run: true };

const hsl = (...a) => new THREE.Color().setHSL(...a);
const SEG = [undefined, FAR_SEG, VERY_FAR_SEG], T = [false, true, 2];
const trunk = (l) => trunkGeometry(T[l]);
const WILLOW = [undefined, [7, 5], [5, 4]];
// [이름, 잎 모양(단계), 잎 색, 줄기 모양(단계), 줄기 색, 흔들림]
const KINDS = [
  ['참나무', (l) => roundCanopy(7, undefined, 3.1, SEG[l]), hsl(0.27, 0.57, 0.5), trunk, 0xc0905c],
  ['단풍나무', (l) => roundCanopy(7, undefined, 3.1, SEG[l]), hsl(0.04, 1, 0.5), trunk, 0xc0905c],
  ['자작나무', (l) => ovalCanopy(SEG[l]), hsl(0.33, 0.48, 0.43), trunk, BIRCH_BARK],
  ['소나무', (l) => pineCanopy(11, [undefined, 21, 12][l]), hsl(0.42, 0.4, 0.36), trunk, 0xc0905c],
  ['과일나무', () => fruitCanopy('apple'), hsl(0, 0, 1), () => trunk(0), 0xc0905c],
  ['버드나무', (l) => willowCanopy(WILLOW[l]), hsl(0.22, 0.5, 0.49), (l) => swampTrunk(l > 0), 0x8a7050, 'hang'],
  ['낙우송', (l) => cypressCanopy(l ? [6, 4] : undefined), hsl(0.27, 0.32, 0.39), (l) => swampTrunk(l > 0), 0x7a6048, 'hang'],
  ['고사목', (l) => deadCanopy([undefined, 4, 3][l]), hsl(0.1, 0.14, 0.46), (l) => swampTrunk(l > 0), 0x8a8478],
  ['가시나무', (l) => thornCanopy(l), hsl(0, 0, 1), trunk, 0x7d7150],
  ['야자나무', (l) => palmGeometry(!l)[1], hsl(0, 0, 1), (l) => palmGeometry(!l)[0], 0xffffff],
  ['풀숲', (l) => bushCanopy(l), new THREE.Color(BUSH_GREEN), null], // 줄기 없음
  // 베고 남은 밑동 (잎 없음)
  ['참나무 밑동', null, null, () => stumpGeometry(), 0xffffff],
  ['자작나무 밑동', null, null, () => stumpGeometry(BIRCH_BARK), 0xffffff],
  ['들판 그루터기', null, null, () => mergeGeometries(propParts({ kind: 'stump', x: 0, z: 0, s: 1, rot: 0 })), 0xffffff],
  ['고목 마당 그루터기', null, null, () => bigStump(1.8, 1.1), 0xffffff],
  ['고목 줄기', null, null, () => oldTrunk(1.5, 9).scale(0.5, 0.5, 0.5), 0x7a5636],
];
const COLS = 5, tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const stage = new THREE.Group();
scene.add(stage);
let spots = [];
function build() {
  stage.clear(); spots = [];
  const put = (k, x, z, s = 1, yaw = 0) => {
    const [name, leafOf, color, trunkOf, tc, sway] = KINDS[k];
    const tg = trunkOf?.(S.lod), g = new THREE.Group();
    if (!leafOf) {
      g.add(addOutline(new THREE.Mesh(tg, name === '들판 그루터기' ? toon(tc, { vertexColors: true }) : grained(toon(tc, { vertexColors: true }), 'bark')), TREE_LINE.trunk)); g.position.set(x, 0, z); g.rotation.y = yaw; stage.add(g);
      return `${name} <small>${tris(tg)}</small>`;
    }
    const lg = leafOf(S.lod);
    const plain = (o) => (sway === 'hang' ? hangToon : swayToon)(0xffffff, { vertexColors: true, ...o }), pic = lg.userData.leaf ?? 'leaf';
    const lm = name === '야자나무' ? plain({ side: THREE.DoubleSide }) : name === '가시나무' || name === '풀숲' ? grained(plain(), pic) : seasonLeaves(plain(), pic); lm.color.copy(color);
    const L = new THREE.Mesh(lg, lm), R = tg && new THREE.Mesh(tg, name === '야자나무' ? toon(tc, { vertexColors: true }) : grained(toon(tc, { vertexColors: true }), 'bark'));
    if (!S.lod) { if (name !== '야자나무') addOutline(L, TREE_LINE.leaf, { sway: sway ?? true }); if (R) addOutline(R, TREE_LINE.trunk); }
    g.add(L); if (R) g.add(R); g.position.set(x, 0, z); g.rotation.y = yaw; g.scale.setScalar(s);
    stage.add(g);
    return `${name} <small>${tris(lg)}${tg ? ` + ${tris(tg)}` : ''}</small>`;
  };
  if (S.view === 'bush') { // 풀숲: 게임과 같이 심는다 (거리별 모양은 저절로)
    const f = (v) => v - Math.floor(v);
    plantBushes(stage, Array.from({ length: 70 }, (_, i) => ({ x: (i % 10 - 4.5) * 1.9 + f(i * 7.31), z: (Math.floor(i / 10) - 3) * 1.9 + f(i * 3.77), s: 0.8 + f(i * 0.37) * 0.5, rot: i * 2.4 })));
  } else if (S.view === 'kinds') KINDS.forEach((_, k) => { const x = (k % COLS - (COLS - 1) / 2) * 4.3, z = Math.floor(k / COLS) * 7 - 5; spots.push([put(k, x, z, 1, 0.6), x, z]); });
  else for (let i = 0; i < 60; i++) { // 숲: 마을처럼 참나무·소나무·자작나무를 섞어
    const x = ((i * 7.31) % 1 + (i % 10) - 5) * 3.6, z = (((i * 3.77) % 1) + Math.floor(i / 10) - 3) * 4.2;
    put([0, 3, 0, 2, 0, 1, 3, 0, 2, 0][(i * 7) % 10], x, z, 0.9 + ((i * 0.37) % 1) * 0.5, i * 2.4);
  }
}
function draw(dt) {
  S.t += dt; TIME.value = S.t;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  camera.position.set(S.x + Math.sin(S.yaw) * Math.cos(S.pitch) * S.dist, 1.6 + Math.sin(S.pitch) * S.dist, S.z + Math.cos(S.yaw) * Math.cos(S.pitch) * S.dist);
  camera.lookAt(S.x, 1.6, S.z); camera.updateMatrixWorld();
  CURVE.center.set(0, 0); CURVE.yaw.set(Math.sin(S.yaw), Math.cos(S.yaw));
  weather.update(dt, S.t, S.tod, S.wx, { x: 0, z: 0 }, camera, false, 0);
  clouds.update(S.t, camera);
  const w = weather.trees; // 게임(main.js)과 같이 나무에 벚꽃·단풍·눈을 입힌다
  SEASON.mode.value = w.mode; SEASON.k.value = w.k; SEASON.snow.value = w.snow; SEASON.ground.value = w.ground; setObjSnow(w.ground);
  renderer.render(scene, camera);
}
function jump() { for (let i = 0; i < 40; i++) weather.update(5, (S.t += 0.3), S.tod, S.wx, null, camera, false, 0); }
const WX = { clear: '맑음', snow: '눈', petals: '벚꽃', leaves: '단풍' }, TODS = [['새벽', 0.08], ['낮', 0.35], ['해질녘', 0.68], ['밤', 0.9]];
function panel() {
  const b = (label, on, act) => `<button class="${on ? 'on' : ''}" data-act='${JSON.stringify(act)}'>${label}</button>`;
  $('panel').innerHTML = `<h1>나무 시안</h1>${b('종류 나란히', S.view === 'kinds', { view: 'kinds', dist: 27 })}${b('숲', S.view === 'forest', { view: 'forest', dist: 27 })}${b('풀숲', S.view === 'bush', { view: 'bush', dist: 15 })}
    <h2>거리별 모양</h2>${['가까이', '멀리 (20m)', '아주 멀리 (55m)'].map((n, i) => b(n, S.lod === i, { lod: i })).join('')}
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
$('c').addEventListener('wheel', (e) => { S.dist = THREE.MathUtils.clamp(S.dist * (1 + e.deltaY * 0.001), 4, 60); }, { passive: true });
const v = new THREE.Vector3();
function tags() {
  $('tags').innerHTML = spots.map(([n, x, z]) => { v.set(x, -0.2, z).project(camera); return `<div class="tag" style="left:${(v.x + 1) / 2 * innerWidth}px;top:${(1 - v.y) / 2 * innerHeight}px">${n}</div>`; }).join('');
}
let last = performance.now();
function loop(n) { const dt = Math.min(0.1, (n - last) / 1000); last = n; if (S.run) { draw(dt); tags(); } requestAnimationFrame(loop); }
build(); jump(); panel();
requestAnimationFrame(loop);
if (import.meta.env.DEV) window.__trees = { S, KINDS, draw, build, jump, tags, panel, tris, renderer, scene, camera };
