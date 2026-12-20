// 건물 안 시안 화면 (client/rooms.html?r=smithy|workshop|shop|hall|salon|clothes|flower|pharm|forge|cafe|ranch|orchard|museum&f=0~3)
// 게임 속 방 그림 그대로, 문 쪽 위에서 내려다본다 · 점검용: 콘솔에서 view(px, py, pz, tx, ty, tz) 로 카메라 옮기기
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SMITHY_ROOM, WORKSHOP_ROOM, SHOP_ROOM, HALL_ROOM, SALON_ROOM, CLOTHES_ROOM, FLOWER_ROOM, PHARM_ROOM, FORGE_ROOM, CAFE_ROOM, RANCH_ROOM, ORCHARD_ROOM, MUSEUM_ROOMS } from '../../shared/house.js';
import { FISH, BUGS, FOSSILS } from '../../shared/world.js';
import { clothesStock, clothesDay } from '../../shared/clothes.js';
import { createSmithyView } from './smithy.js';
import { createWorkshopView } from './workshop-room.js';
import { createShopView } from './shop-room.js';
import { createHallView } from './hall.js';
import { createSalonView } from './salon.js';
import { createClothesView } from './clothes.js';
import { createFlowerView } from './flower-room.js';
import { createPharmView } from './pharm-room.js';
import { createForgeView } from './forge-room.js';
import { createCafeView } from './cafe-room.js';
import { createBarnView } from './barn-room.js';
import { createMuseumView } from './museum-room.js';
import { vertexColorToon, TIME } from './materials.js';

const q = new URLSearchParams(location.search), key = q.get('r') ?? 'smithy', floor = +(q.get('f') ?? 0);
const all = (list) => Object.fromEntries(list.map((s) => [s.id, '시안']));
const ROOMS = {
  smithy: [SMITHY_ROOM, (s) => createSmithyView(s).show(true)],
  workshop: [WORKSHOP_ROOM, (s) => createWorkshopView(s).show(true)],
  shop: [SHOP_ROOM, (s) => createShopView(s).show(true)],
  hall: [HALL_ROOM, (s) => createHallView(s).show(true)],
  salon: [SALON_ROOM, (s) => createSalonView(s).show(true)],
  clothes: [CLOTHES_ROOM, (s) => { const v = createClothesView(s); v.show(true, clothesStock(clothesDay())); return { tick: () => v.update(CLOTHES_ROOM.x, CLOTHES_ROOM.z, false) }; }],
  flower: [FLOWER_ROOM, (s) => createFlowerView(s).show(true)],
  pharm: [PHARM_ROOM, (s) => createPharmView(s).show(true)],
  forge: [FORGE_ROOM, (s) => createForgeView(s).show(true)],
  cafe: [CAFE_ROOM, (s) => createCafeView(s).show(true)],
  ranch: [RANCH_ROOM, (s) => createBarnView(s).show('ranch')],
  orchard: [ORCHARD_ROOM, (s) => createBarnView(s).show('orchard')],
  museum: [MUSEUM_ROOMS[floor], (s) => { const v = createMuseumView(s); v.update({ fish: all(FISH.filter((_, i) => i % 2 === 0)), bug: all(BUGS.filter((_, i) => i % 2 === 0)), fossil: all(FOSSILS.filter((_, i) => i % 2 === 0)) }, 3); v.show(true, floor); return v; }],
};
const [R, make] = ROOMS[key];
document.getElementById('title').firstChild.textContent = `${key} 안 시안`;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2e2a26);
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 1.1));
const sun = new THREE.DirectionalLight(0xfff1e0, 2.0);
sun.position.set(R.x - 5, 10, R.z + 8);
scene.add(sun);
const compile = vertexColorToon.onBeforeCompile; // 둥근 지평선·언덕 높이 끄기 (평평한 시안)
vertexColorToon.onBeforeCompile = (shader, r) => { compile(shader, r); shader.uniforms.uCurve.value = 0; shader.uniforms.uTerrainInfo.value.x = 1e6; };
const view = make(scene);
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
const controls = new OrbitControls(camera, canvas);
window.view = (px, py, pz, tx, ty, tz) => { camera.position.set(px, py, pz); controls.target.set(tx, ty, tz); };
window.view(R.x, R.w * 0.75 + 0.5, R.z + R.d + 0.5, R.x, 0.8, R.z - 0.5);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => { TIME.value = performance.now() / 1000; view?.tick?.(TIME.value); controls.update(); renderer.render(scene, camera); });
