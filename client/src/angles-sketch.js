// 몬스터 여러 각도 점검 화면 (_angles.html?m=yeou): 한 마리를 동작의 한 순간마다 멈춰 놓고 둘레 각도별로 늘어놓은 한 장
//   &p=idle:1,walk:0.4  줄마다 동작:초 (walk:0.3:0.5 처럼 여러 순간도 됨)
//   &a=0:8,45:12,90:5   칸마다 돌린 각:내려다보는 각 (0 앞 · 90 몬스터의 왼쪽 옆 · 180 뒤, 도)
//   &z=1.6 확대 · &y=0.05 바라볼 높이 · &x=·&fz= 가운데 옮기기 · &w=300 칸 크기 · &mood=angry 화난 채로 · &line=0 테두리 없이 · &game=1 게임처럼 부품을 묶어 그림 (들판 몬스터)
//   &film=attack,skill&yaw=40:12&n=8  각도 대신 동작을 처음부터 끝까지 n 장면으로 (줄마다 동작 하나, film=all 이면 모두)
import * as THREE from 'three';
import { syncToon, batchRigid } from './villager/toon.js';

const q = new URLSearchParams(location.search);
const id = q.get('m') ?? 'yeou';
const PI = Math.PI, W = Number(q.get('w') ?? 300), H = Number(q.get('h') ?? W);
const mod = await import(`./monsters/${id}.js`);
const make = mod[`create${id[0].toUpperCase()}${id.slice(1)}`];
const { COMMON_MOTIONS } = await import('./monsters/forestkit.js');
const M = { ...COMMON_MOTIONS, ...mod[`${id.toUpperCase()}_MOTIONS`] };
// 줄마다 칸들: [동작, 초, 돌린 각, 내려다보는 각]
let rows;
if (q.has('film')) {
  const n = Number(q.get('n') ?? 8), [yaw, pitch = 10] = (q.get('yaw') ?? '40:12').split(':').map(Number);
  const names = q.get('film') === 'all' ? Object.keys(M) : q.get('film').split(',');
  rows = names.map((nm) => Array.from({ length: n }, (_, i) => [nm, ((i + 0.5) / n) * (M[nm].dur ?? 2), yaw, pitch]));
} else {
  const angles = (q.get('a') ?? '0:8,45:12,90:5,135:12,180:8,30:50').split(',').map((s) => s.split(':').map(Number));
  rows = (q.get('p') ?? 'idle:1').split(',').flatMap((s) => { const [nm, ...ts] = s.split(':'); return (ts.length ? ts : ['0.5']).map((t) => angles.map(([yaw, pitch = 8]) => [nm, Number(t), yaw, pitch])); });
}

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W * rows[0].length, H * rows.length);
document.body.appendChild(renderer.domElement);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);

// 빛은 시안 화면(monster-sketch.js)과 같다
const scene = new THREE.Scene();
scene.background = new THREE.Color('#dff0f8');
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 0.85));
const light = (c, k, x, y, z) => { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); return l; };
const key = light(0xfff1e0, 1.9, -1.6, 2.6, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6 });
key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01;
light(0xffd2b0, 0.6, 2.2, 0.9, 1.6);
light(0xf4f8ff, 1.5, 0.6, 1.8, -2.4);
const ground = new THREE.Mesh(new THREE.CircleGeometry(6, 64).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#ecd29a', roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);

const S = 3;
const cam = new THREE.PerspectiveCamera(22, W / H, 0.02, 60);
let frame = null;
// 몸 크기에 맞춰 가운데와 거리를 잡는다 (효과·테두리·느낌표는 빼고)
function fit(root) {
  const box = new THREE.Box3(), b = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || o.userData.isOutline || o.material.transparent || !o.visible) return; o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.union(b); });
  const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
  return { c, r };
}
rows.forEach((cells, row) => {
  const K = make();
  K.root.scale.setScalar(S);
  scene.add(K.root);
  if (q.get('mood')) K.setMood?.(q.get('mood'));
  K.update(1 / 60);
  if (q.get('game')) { syncToon(K.root, true); batchRigid(K.root, null, { paint: true, ownPaint: true }); }
  frame ??= fit(K.root);
  const c = frame.c.clone().add(new THREE.Vector3(Number(q.get('x') ?? 0) * S, 0, Number(q.get('fz') ?? 0) * S));
  if (q.has('y')) c.y = Number(q.get('y')) * S;
  const d = (frame.r / Math.sin((11 * PI) / 180)) / Number(q.get('z') ?? 1.15);
  K.play(cells[0][0]);
  let now = 0;
  cells.forEach(([name, at, yaw, pitch], col) => {
    for (; now < at - 1e-6; now += 1 / 60) K.update(1 / 60);
    if (q.get('line') !== '0') syncToon(K.root, true);
    const a = (yaw * PI) / 180, b = (pitch * PI) / 180;
    cam.position.set(c.x + Math.sin(a) * Math.cos(b) * d, c.y + Math.sin(b) * d, c.z + Math.cos(a) * Math.cos(b) * d);
    cam.lookAt(c);
    const x = col * W, y = (rows.length - 1 - row) * H;
    renderer.setViewport(x, y, W, H);
    renderer.setScissor(x, y, W, H);
    renderer.render(scene, cam);
    const el = document.createElement('div');
    el.textContent = `${name} ${at.toFixed(2)}s · ${yaw}°/${pitch}°`;
    el.style.cssText = `position:absolute;left:${x + 5}px;top:${row * H + 3}px;font:12px sans-serif;color:#333`;
    document.body.appendChild(el);
  });
  scene.remove(K.root);
  K.dispose?.();
});
document.title = '다 그림';
