// 건물 안 시안 화면 (client/rooms.html?r=smithy|workshop|shop|hall|salon|clothes|flower|pharm|forge|gallery|cafe|gacha|training|ranch|orchard|museum&f=0~3)
// 게임 속 방 그림 그대로, 문 쪽 위에서 내려다본다 · 점검용: 콘솔에서 view(px, py, pz, tx, ty, tz) 로 카메라 옮기기
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SMITHY_ROOM, WORKSHOP_ROOM, SHOP_ROOM, HALL_ROOM, SALON_ROOM, CLOTHES_ROOM, FLOWER_ROOM, PHARM_ROOM, FORGE_ROOM, GALLERY_ROOM, CAFE_ROOM, GACHA_ROOM, TRAIN_ROOM, MERC_ROOM, MAGIC_ROOM, RANCH_ROOM, ORCHARD_ROOM, MUSEUM_ROOMS } from '../../shared/house.js';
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
import { createGachaView } from './gacha-room.js';
import { createTrainView } from './train-room.js';
import { createMagicView } from './magic-room.js';
import { createMercRoomView } from './merc-room.js';
import { createGalleryView } from './gallery-room.js';
import { createBarnView } from './barn-room.js';
import { createMuseumView } from './museum-room.js';
import { vertexColorToon, TIME } from './materials.js';

const q = new URLSearchParams(location.search), key = q.get('r') ?? 'smithy', floor = +(q.get('f') ?? 0);
const all = (list) => Object.fromEntries(list.map((s) => [s.id, '시안']));
// 미술관 시안: 아이가 그린 듯한 그림 30장 (하늘·땅·해·집·꽃을 섞어서) + 이름
function sampleArt() {
  const out = {}, C = ['#e84a4a', '#f39a3a', '#f5d03c', '#7cc85a', '#5ac8e8', '#3a6ae0', '#8a5ad0', '#f29ac0'];
  for (let i = 0; i < 30; i++) {
    const cv = document.createElement('canvas'); cv.width = 240; cv.height = 180;
    const g = cv.getContext('2d'), c = (k) => C[(i * 3 + k) % C.length];
    g.fillStyle = i % 4 ? '#bfe6ff' : '#fff6d8'; g.fillRect(0, 0, 240, 180);
    g.fillStyle = i % 3 ? '#8ccf7a' : '#d8c080'; g.beginPath(); g.ellipse(120, 200, 200, 70 + (i % 5) * 8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffc84a'; g.beginPath(); g.arc(40 + (i * 37) % 160, 40, 18, 0, Math.PI * 2); g.fill();
    g.lineWidth = 6; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) { g.strokeStyle = c(k); g.beginPath(); g.moveTo(30 + k * 70, 150); g.quadraticCurveTo(60 + k * 60, 60 + k * 10, 90 + k * 50, 110); g.stroke(); }
    g.fillStyle = c(5); g.fillRect(150, 100, 50, 40); g.fillStyle = c(6); g.beginPath(); g.moveTo(145, 100); g.lineTo(175, 75); g.lineTo(205, 100); g.fill();
    out[`s${i}`] = { n: ['김민준', '이서연', '박지호', '최하은', '정우진', '강수아'][i % 6] + (i >= 6 ? i : ''), img: cv.toDataURL('image/jpeg', 0.85), f: i, t: i };
  }
  return out;
}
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
  gacha: [GACHA_ROOM, (s) => createGachaView(s).show(true)],
  training: [TRAIN_ROOM, (s) => createTrainView(s).show(true)],
  magetower: [MAGIC_ROOM, (s) => createMagicView(s).show(true)],
  mercs: [MERC_ROOM, (s) => createMercRoomView(s).show(true)],
  gallery: [GALLERY_ROOM, (s) => { const v = createGalleryView(s); const a = sampleArt(); v.show(true); v.update(a); if (!q.has('empty')) v.setBest({ ...a.s3, like: 12 }); return v; }],
  ranch: [RANCH_ROOM, (s) => createBarnView(s).show('ranch')],
  orchard: [ORCHARD_ROOM, (s) => createBarnView(s).show('orchard')],
  museum: [MUSEUM_ROOMS[floor], (s) => { const v = createMuseumView(s); v.update({ fish: all(FISH.filter((_, i) => i % 2 === 0)), bug: all(BUGS.filter((_, i) => i % 2 === 0)), fossil: all(FOSSILS.filter((_, i) => i % 2 === 0)) }, 3); v.show(true, floor); return v; }],
};
const [R, make] = ROOMS[key];
const NAMES = { mercs: '용병 사무소', magetower: '마법탑', smithy: '작업장', workshop: '가구 공방', shop: '상점', hall: '마을회관', salon: '미용실', clothes: '옷가게', flower: '꽃집', pharm: '약국', forge: '제련소', cafe: '카페', gallery: '미술관', training: '훈련소', ranch: '사육장', orchard: '공동 과수원', museum: '박물관' };
document.getElementById('title').firstChild.textContent = `${NAMES[key] ?? key} 안 시안`;
document.querySelector('#title span').insertAdjacentHTML('beforeend', '<br>' + Object.keys(ROOMS).map((k) => `<a href="?r=${k}" style="color:inherit">${NAMES[k] ?? k}</a>`).join(' · '));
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
