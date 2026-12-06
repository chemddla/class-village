// 곰굴 시안: 던전 0번 칸을 게임과 같은 빛으로 세우고 곰굴(보스방)을 비춘다. 잠자는 애기곰을 크기 비교로 둔다 (cave.html)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createDungeon } from './dungeon.js';
import { createAegomBoss } from './monsters/aegom.js';
import { setCurveCenter } from './materials.js';
import { DG_ZONES, DG_MOBS, DG_BOSS, dgWorld } from '../../shared/dungeon.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe8f7);
scene.fog = new THREE.FogExp2(0xdcecf6, 0.0145);
scene.add(new THREE.HemisphereLight(0xfff6ec, 0x9cc98a, 1.65)); // 게임과 같은 빛 (main.js)
const sun = new THREE.DirectionalLight(0xfff3dc, 2.0);
sun.position.set(8, 15, 6);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 300);
const controls = new OrbitControls(camera, renderer.domElement);

const dungeon = createDungeon({ scene, field: { group: new THREE.Group(), labels: [] }, onPick() {}, onGo() {}, onJoin() {}, onLeave() {} });
dungeon.enter(0);
const zn = DG_ZONES.at(-1);
const c = dgWorld(0, zn.dx, zn.dz);
const m = DG_MOBS[DG_BOSS];
const at = dgWorld(0, m.dx, m.dz);
const boss = createAegomBoss(scene, { x: at.x, z: at.z, heading: 0, diff: 3 });
// 게임처럼 위에서 내려다보는 자리 (곰굴 입구 쪽 남쪽에서 북쪽을 봄)
controls.target.set(c.x, 0, c.z - 3);
camera.position.set(c.x, 15, c.z + 17);
controls.update();

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  dungeon.update(clock.elapsedTime, dt);
  boss.update(dt, null, null);
  controls.update();
  setCurveCenter(controls.target.x, controls.target.z, 0); // 둥근 지평선의 가운데 = 보는 곳 (게임은 카메라가 보는 곳)
  renderer.render(scene, camera);
});
window.__cave = { camera, controls, scene, dungeon, boss, c, at, zones: DG_ZONES, dgWorld }; // 점검용: 구역마다 카메라 옮기기
