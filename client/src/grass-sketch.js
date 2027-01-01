// 바닥 풀 확인 화면 (grass.html): 풀 종류를 저마다의 땅 위에 나란히 심어 본다. 앞줄은 한 포기씩 크게, 뒤는 무리
import * as THREE from 'three';
import { GRASS, grassTuft, grassTint, bladed } from './grass.js';
import { toon, noSnow, setObjSnow, windToon, reedToon, CURVE, TIME } from './materials.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, preserveDrawingBuffer: true });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdcecf6);
const sun = new THREE.DirectionalLight(0xfff3dc, 2);
sun.position.set(-6, 10, 5);
scene.add(new THREE.HemisphereLight(0xfff6ec, 0x9cc98a, 1.65), sun);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
const S = { far: false, snow: false, yaw: 0, pitch: 0.5, dist: 11, run: true };
const LANDS = [['meadow', 0xb0da7e, '들판'], ['meadow', 0x557f4c, '깊은 숲'], ['low', 0x9dc972, '던전'], ['reed', 0x7f9c62, '늪'], ['snow', 0xe6eff7, '설산'], ['sand', 0xe8cc90, '사막']]; // [풀, 땅 색, 이름]
const stage = new THREE.Group();
scene.add(stage);
function build() {
  stage.clear();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  LANDS.forEach(([kind, ground, name], k) => {
    const x0 = (k - (LANDS.length - 1) / 2) * 2.6, land = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 12).rotateX(-Math.PI / 2).translate(x0, 0, 0), toon(ground));
    const mat = bladed(kind === 'reed' ? noSnow(reedToon(0xffffff, { vertexColors: true })) : kind === 'snow' ? noSnow(windToon(0xffffff, { vertexColors: true, bury: false })) : windToon(0xffffff, { vertexColors: true })), mesh = new THREE.InstancedMesh(grassTuft(kind, S.far), mat, 26);
    for (let i = 0; i < 26; i++) {
      const r = (v) => { const f = Math.sin(i * 12.9898 + k * 7.7 + v * 78.233) * 43758.5453; return f - Math.floor(f); }, s = i ? 0.65 + r(3) * r(3) * 0.9 : 1.3;
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(i ? x0 + (r(1) - 0.5) * 2.1 : x0, 0, i ? 1.2 - r(2) * 6 : 2.6), q.setFromAxisAngle(Y, r(4) * 6.28), new THREE.Vector3(s, s * (0.85 + r(5) * 0.4), s)));
      mesh.setColorAt(i, kind === 'snow' || kind === 'sand' ? c.setScalar(1) : grassTint(c.set(ground), r(6)));
    }
    mesh.frustumCulled = false; land.name = name;
    stage.add(land, mesh);
  });
}
function draw() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  camera.position.set(Math.sin(S.yaw) * Math.cos(S.pitch) * S.dist, 0.3 + Math.sin(S.pitch) * S.dist, Math.cos(S.yaw) * Math.cos(S.pitch) * S.dist);
  camera.lookAt(0, 0.3, 0);
  CURVE.center.set(0, 0);
  renderer.render(scene, camera);
}
const panel = () => { $('panel').innerHTML = `<b>바닥 풀</b> <button class="${S.far ? '' : 'on'}" data-far="">가까이</button><button class="${S.far ? 'on' : ''}" data-far="1">멀리</button> <button class="${S.snow ? 'on' : ''}" data-snow="1">눈 쌓임</button> ${LANDS.map((l) => l[2]).join(' · ')}`; };
$('panel').addEventListener('click', (e) => { if (e.target.dataset.snow) { S.snow = !S.snow; setObjSnow(S.snow ? 0.55 : 0); panel(); } if (e.target.dataset.far !== undefined) { S.far = !!e.target.dataset.far; build(); panel(); } });
$('c').addEventListener('pointermove', (e) => { if (e.buttons) { S.yaw -= e.movementX * 0.006; S.pitch = THREE.MathUtils.clamp(S.pitch + e.movementY * 0.004, 0.02, 1.4); } });
$('c').addEventListener('wheel', (e) => { S.dist = THREE.MathUtils.clamp(S.dist * (1 + e.deltaY * 0.001), 2, 30); }, { passive: true });
function loop(n) { TIME.value = n / 1000; if (S.run) draw(); requestAnimationFrame(loop); }
build(); panel(); requestAnimationFrame(loop);
if (import.meta.env.DEV) window.__grass = { S, GRASS, build, draw, renderer, scene, camera, TIME };
