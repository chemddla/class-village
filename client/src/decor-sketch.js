// 마을 꾸밈 시안 화면: 꾸미기 작업대에서 만드는 꾸밈을 마을회관 레벨 줄마다 나란히 세워 본다 (모양은 decor.js 그대로)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeDecor, setLampLight, createDecorView, setPaveSolid } from './decor.js';
import { vertexColorToon, skinToon, TIME, toon, setCurveStrength } from './materials.js';
setCurveStrength(0); // 등불 자리 계산(decor.js)도 평평한 땅 기준으로
import { DECOR, DECOR_BY_ID, DECOR_SPOTS, SPOT_BY_ID, withFill, yardName, yardStepName, paveJoin, spotsOf, swingAngle, seesawTilt } from '../../shared/decor.js';
import { PLAZA, PLOTS } from '../../shared/world.js';
import { createBuildSites } from './build.js';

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
for (const mat of [vertexColorToon, skinToon]) {
  const compile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    compile(shader, r);
    shader.uniforms.uCurve.value = 0;
    shader.uniforms.uTerrainInfo.value.x = 1e6;
  };
}

const SX = 5.5, SZ = 7; // 꾸밈 사이 간격
const plaza = new URLSearchParams(location.search).has('plaza'); // ?plaza: 광장 의자 자리에 실제 방향대로 세워 본다
const town = new URLSearchParams(location.search).get('town'); // ?town=sq32: 도시계획 둥근 광장 둘레 꾸밈 자리를 모두 채워 본다 (자리·방향 그대로)
const q0 = new URLSearchParams(location.search);
const TOWN_AT = { sq16: [16, 19], sq32: [32, 35], sq48: [48, 51], sq64: [64, 67], star: [0, -48], plaza: [0, 5], nw: [-30, -40] }[town] ?? (town && town.split(',').map(Number));
// ?load=pave_pebble (또는 mix): 마을 바닥 자리를 모두 깔아 부하를 잰다 · &flat: 칸을 옆면 없는 판으로 (비교) · 화면 왼쪽 아래에 숫자
const LOAD = q0.get('load');
if (q0.has('flat')) setPaveSolid(false);
const loadInfo = LOAD ? { build: 0, slow: [], tris: 0 } : null;
if (LOAD) {
  const PV = ['pave_pebble', 'pave_stone', 'pave_brick'], hash = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const spots = DECOR_SPOTS.filter((s) => s.cat === 'pave');
  const laid = Object.fromEntries(spots.map((s) => [s.id, [DECOR_BY_ID[LOAD] ? LOAD : PV[hash(s.id) % 3], '']]));
  for (const s of spots) {
    const t0 = performance.now();
    const it = makeDecor(laid[s.id][0], { ...s, join: paveJoin(s.id, laid) });
    const ms = performance.now() - t0;
    loadInfo.build += ms;
    loadInfo.slow.push([ms, s.id]);
    it.g.traverse((o) => { if (o.isMesh) loadInfo.tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    scene.add(it.g);
  }
  loadInfo.slow.sort((a, b) => b[0] - a[0]);
  loadInfo.spots = spots.length;
}
const rows = plaza || TOWN_AT || LOAD ? [] : [1, 2, 3, 4, 5].map((lv) => DECOR.filter((k) => k.lv === lv));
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
  // &yard: 건물(Lv3)을 세우고 터 바닥도 깐다 (&yard=yard_town 처럼 한 단계 · 그냥 &yard 는 네 단계를 돌아가며) · &noroad: 길 바닥은 안 깔기 (흙길로 열린 앞마당 보기)
  const yardQ = q0.get('yard'), noroad = q0.has('noroad'), YARDS = DECOR.filter((k) => k.cat === 'yard').map((k) => k.id);
  if (yardQ !== null) createBuildSites(scene).update({ built: {}, open: [], work: Object.fromEntries(PLOTS.map((p) => [p.id, { s: 3, got: {} }])) });
  const list = DECOR_SPOTS.filter((s) => (s.lv || (s.cat === 'pave' && !noroad) || (s.cat === 'yard' && yardQ !== null)) && Math.hypot(s.x - cx, s.z - cz) < (s.cat === 'pave' || s.cat === 'yard' ? 60 : 24) && !(new URLSearchParams(location.search).get('skip') ?? '').split(',').includes(s.id)); // ?skip=fdiag1: 그 바닥은 안 깐 채로
  // &mix: 바닥 종류를 자리 id 로 섞어 다른 종류끼리의 이음새를 넓게 본다 · &same=pave_brick: 모두 한 종류 (같은 종류 이음새)
  const mix = q0.has('mix'), same = q0.get('same'), hash = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const paveKind = (s, i) => (DECOR_BY_ID[same] ? same : mix ? PAVES[hash(s.id) % 3] : s.area.r ? 'pave_pebble' : PAVES[1 + (i % 2)]);
  const yardKind = (s) => (DECOR_BY_ID[yardQ] ? yardQ : YARDS[hash(s.id) % YARDS.length]);
  const laid = Object.fromEntries(list.map((s, i) => [s, i]).filter(([s]) => s.cat === 'pave' || s.cat === 'yard').map(([s, i]) => [s.id, [s.cat === 'yard' ? yardKind(s) : paveKind(s, i), '']]));
  // 동네 정비 (터 바닥이 동네에 반 넘게 깔리면 그 동네 맨땅도): &nofill 이면 안 깔고 · &skip=yshop 처럼 터를 빼 보며 반 넘게 규칙을 본다
  if (yardQ !== null && !q0.has('nofill')) { const f = withFill(laid); for (const id of Object.keys(f)) if (!laid[id]) { laid[id] = f[id]; list.push(SPOT_BY_ID[id]); } }
  list.forEach((s, i) => {
    const ks = DECOR.filter((k) => k.cat === s.cat), k = laid[s.id] ? laid[s.id][0] : ks[i % ks.length].id;
    const it = makeDecor(k, { ...s, join: paveJoin(s.id, laid) });
    scene.add(it.g);
    items.push(it);
    if (s.cat === 'yard') tags.push({ text: `${yardName(s)} · ${yardStepName(k, s)}`, pos: new THREE.Vector3(s.x, -0.2, s.z) }); // 이름표는 한글로 (터 이름 · 단계 이름)
    else if (s.cat === 'fill') tags.push({ text: `동네 빈 땅 · ${k === 'yard_town' || k === 'yard_stone' ? '보도블록' : DECOR_BY_ID[k].name}`, pos: new THREE.Vector3(s.x, -0.2, s.z) });
    else if (s.cat !== 'pave') tags.push({ text: `${s.id} ${DECOR_BY_ID[k].name}`, pos: new THREE.Vector3(s.x, -0.2, s.z) });
  });
}
rows.forEach((list, row) => list.forEach((k, col) => {
  const x = (col - (list.length - 1) / 2) * SX, z = (row - 2) * SZ;
  const it = makeDecor(k.id, { x, z, rot: 0 });
  if (k.cat === 'lamp' && it.fxg) it.fxg.visible = night; // 게임처럼 횃불은 낮엔 꺼 둔다
  scene.add(it.g);
  items.push(it);
  tags.push({ text: k.icon ? `${k.icon} ${k.name}` : k.name, pos: new THREE.Vector3(x, -0.2, z + 1.8) });
}));
for (const t of tags) { const el = document.createElement('div'); el.className = 'tag'; el.textContent = t.text; document.body.append(el); t.el = el; }

const camera = new THREE.PerspectiveCamera(35, 1, 0.3, 400);
const controls = new OrbitControls(camera, canvas);
const row = new URLSearchParams(location.search).get('row');
if (row != null) for (const t of tags) if (Math.abs(t.pos.z - 1.8 - (+row - 2) * SZ) > 0.1) t.el.hidden = true; // 한 줄 보기: 다른 줄 이름표가 물건을 가린다
if (plaza) { camera.position.set(0, 13, PLAZA.z + 17); controls.target.set(0, 0, PLAZA.z); }
else if (TOWN_AT) { camera.position.set(TOWN_AT[0] - 4, 22, TOWN_AT[1] + 24); controls.target.set(TOWN_AT[0], 0, TOWN_AT[1]); }
else if (row != null) { const z = (+row - 2) * SZ, far = Math.max(10, rows[+row].length * SX * 1.15); camera.position.set(0, far * 0.38, z + far); controls.target.set(0, 0.6, z); }
else if (LOAD && q0.has('game')) { // &game=배율: 게임 카메라처럼 (광장에서 높이 12.5 · 뒤 13.5 · 시야 38° · 150m 까지)
  const z = +q0.get('game') || 1;
  camera.fov = 38; camera.far = 150; camera.position.set(0, 12.5 * z, PLAZA.z + 13.5 * z); controls.target.set(0, 0, PLAZA.z);
}
else if (LOAD) { camera.position.set(0, 230, 60); controls.target.set(0, 0, 0); } // 마을 전체를 위에서
else { camera.position.set(-6, 26, 34); controls.target.set(0, 0, 0); }
const cam = q0.get('cam')?.split(',').map(Number); // ?cam=x,z,높이,거리: 그 자리를 가까이 (이음새 보기)
if (cam?.length >= 2) { const [x, z, h = 8, d = 3] = cam; camera.position.set(x, h, z + d); controls.target.set(x, 0, z); }
controls.enableDamping = true;
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
setLampLight(night ? 1 : 0);
// ?plaza&night: 광장 가로등 자리에 넷을 세워 둘레 의자가 실제로 밝아지는지 본다 (게임과 같은 createDecorView)
const lampView = plaza && night ? createDecorView(scene) : null;
lampView?.update({ pL1: ['lamp_torch'], pL2: ['lamp_lantern'], pL3: ['lamp_firefly'], pL4: ['lamp_shiny'], pC: ['campfire'] }); // 가운데 모닥불도 둘레를 밝힌다
const loadEl = LOAD ? Object.assign(document.createElement('pre'), { style: 'position:fixed;left:8px;bottom:8px;margin:0;padding:8px 10px;background:#fffd;font:12px/1.5 monospace;border-radius:6px' }) : null;
if (loadEl) document.body.append(loadEl);
let fpsN = 0, fpsT = performance.now(), fps = 0, maxDt = 0, lastT = performance.now();
window.__load = loadInfo; // 부하 숫자 (브라우저에서 읽기)
if (LOAD) window.__drawTris = () => { camera.updateProjectionMatrix(); controls.update(); renderer.render(scene, camera); return { tris: renderer.info.render.triangles, calls: renderer.info.render.calls }; }; // 화면이 숨어 있어도 한 장 그려 센다
renderer.setAnimationLoop(() => {
  if (loadEl) {
    const now = performance.now();
    maxDt = Math.max(maxDt, now - lastT); lastT = now; fpsN++;
    if (now - fpsT > 2000) {
      fps = (fpsN * 1000) / (now - fpsT);
      Object.assign(loadInfo, { fps: Math.round(fps), maxFrameMs: Math.round(maxDt), drawTris: renderer.info.render.triangles, calls: renderer.info.render.calls, geoMB: Math.round(renderer.info.memory.geometries) });
      loadEl.textContent = `바닥 ${loadInfo.spots}곳 · ${q0.has('flat') ? '납작' : '입체'} · ${LOAD}\n만들기 ${Math.round(loadInfo.build)}ms (가장 오래: ${loadInfo.slow.slice(0, 3).map(([ms, id]) => `${id} ${Math.round(ms)}ms`).join(', ')})\n삼각형 전체 ${Math.round(loadInfo.tris / 1000)}k · 이번 화면 ${Math.round(renderer.info.render.triangles / 1000)}k · 그리기 ${renderer.info.render.calls}번\n${Math.round(fps)} FPS · 가장 긴 장면 ${Math.round(maxDt)}ms`;
      fpsN = 0; fpsT = now; maxDt = 0;
    }
  }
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
