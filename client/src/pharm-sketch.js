// 약제소 안 시안 화면 (client/pharm.html): 게임 속 방 그림(pharm-room.js) 그대로, 문 쪽 위에서 내려다본다
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PHARM_ROOM } from '../../shared/house.js';
import { createPharmView } from './pharm-room.js';
import { vertexColorToon } from './materials.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2e2a26);
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 1.1));
const sun = new THREE.DirectionalLight(0xfff1e0, 2.0);
sun.position.set(PHARM_ROOM.x - 5, 10, PHARM_ROOM.z + 8);
scene.add(sun);
const compile = vertexColorToon.onBeforeCompile; // 둥근 지평선·언덕 높이 끄기 (평평한 시안)
vertexColorToon.onBeforeCompile = (shader, r) => { compile(shader, r); shader.uniforms.uCurve.value = 0; shader.uniforms.uTerrainInfo.value.x = 1e6; };
createPharmView(scene).show(true);
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
camera.position.set(PHARM_ROOM.x, 6.5, PHARM_ROOM.z + 7.5);
const controls = new OrbitControls(camera, canvas);
controls.target.set(PHARM_ROOM.x, 0.8, PHARM_ROOM.z - 0.5);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
