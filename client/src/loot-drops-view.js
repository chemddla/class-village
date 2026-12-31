// 바닥에 떨어진 몬스터 부산물을 나란히 보는 화면 (client/loot-drops.html). 게임과 같은 모형·재질·외곽선
// 주소에 ?k=fish|bug|flower|seed|dug|mush|pot|home|yard|part|pet|rune|etc 를 붙이면 학생이 가방에서 버린 물건을 본다
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { groundMesh } from './village.js';
import { setCurveStrength } from './materials.js';
import { LOOT, dgBoxId, DG_BOXES } from '../../shared/loot.js';
import { DG_DIFFS } from '../../shared/dungeon.js';
import { FISH_ALL, BUGS_ALL, FLOWER_ITEMS, SEEDS, MUSHROOMS, FRUITS, WOODS, STONES } from '../../shared/world.js';
import { POTIONS, itemName } from '../../shared/shop.js';
import { RUNES } from '../../shared/runes.js';
import { PARTS, FURNITURE } from '../../shared/house.js';
import { CRAFTED, ranchKinds, petKey } from '../../shared/ages.js';

setCurveStrength(0); // 둥근 지평선을 끈다: 땅이 평평한 판이라, 가운데에서 먼 줄의 납작한 부산물이 땅 아래로 내려가 안 보였다
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfe3a0');
scene.add(new THREE.HemisphereLight('#ffffff', '#88a070', 1.4));
const sun = new THREE.DirectionalLight('#ffffff', 1.6);
sun.position.set(1, 3, 2);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshLambertMaterial({ color: '#8fc46a' }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
camera.position.set(0, 7.5, 9);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 2);
const house = (list) => list.map((d) => ({ id: 'tree' in d.cost ? `${d.id}_oak` : d.id, name: d.name }));
const TOSSED = {
  fish: () => FISH_ALL, bug: () => BUGS_ALL, flower: () => FLOWER_ITEMS, seed: () => SEEDS, mush: () => MUSHROOMS, pot: () => POTIONS,
  dug: () => [...FRUITS, 'seed_tulip_red', 'seed_cosmos_pink', 'seed_pansy_blue'].flatMap((f) => [1, 2].map((g) => ({ id: `${f}@${g}`, name: `${itemName(f)} ${g}단계` }))),
  home: () => house(FURNITURE.filter((d) => !d.yard && !d.skin)), yard: () => house(FURNITURE.filter((d) => d.yard || d.skin)), part: () => house(PARTS),
  pet: () => ranchKinds(10).map((k) => ({ id: petKey(k, 3), name: itemName(petKey(k, 3)) })),
  rune: () => RUNES,
  etc: () => [...CRAFTED, { id: 'woodnet', name: '나무 그물' }, ...WOODS, ...STONES],
}[new URLSearchParams(location.search).get('k')]?.();
const COLS = TOSSED ? 8 : 5;
const labels = [];
// 부산물 + 던전 보상 상자 (던전마다 · 난이도마다 색이 다름)
(TOSSED ?? [...LOOT, ...DG_BOXES.flatMap((B, kind) => DG_DIFFS.map((d, k) => ({ id: dgBoxId(k, kind), name: `${B.name} (${d.name})` })))]).forEach((l, i) => {
  const m = groundMesh(l.id);
  const col = i % COLS, row = Math.floor(i / COLS);
  const W = location.search.includes('mon') ? 1.3 : 0.8; // 몬스터를 옆에 세울 때는 넓게
  m.position.set((col - (COLS - 1) / 2) * W, 0, (row - 0.5) * W * 1.3);
  m.rotation.y = TOSSED ? 0.35 : 0.9 + i * 0.5;
  scene.add(m);
  const el = document.createElement('div');
  el.className = 'lb';
  el.textContent = l.name;
  document.body.appendChild(el);
  labels.push({ el, at: m.position.clone().add(new THREE.Vector3(0, 0, 0.18)) });
});
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
  for (const l of labels) {
    const p = l.at.clone().project(camera);
    l.el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
    l.el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
  }
});
window.__loot = { scene, camera, controls, THREE, renderer };
// 하나만 가까이 보기: 주소 끝에 #3 처럼 번호를 붙이거나 __focus(번호)
const meshes = [];
scene.traverse((o) => { if (o.isMesh && o.parent === scene && o.geometry.attributes.color) meshes.push(o); });
window.__focus = (i, angle = 0.7) => {
  const m = meshes[i];
  controls.target.copy(m.position).add(new THREE.Vector3(0, 0.04, 0));
  camera.position.copy(m.position).add(new THREE.Vector3(Math.sin(angle) * 0.9, 0.75, Math.cos(angle) * 0.9));
  controls.update();
  labels.forEach((l, j) => { l.el.style.display = j === i ? '' : 'none'; });
};
if (location.hash) window.__focus(Number(location.hash.slice(1)));
// 몬스터와 견주기: 주소에 ?mon 을 붙이면 부산물 바로 뒤에 그 몬스터를 게임과 같은 크기(시안 × 5.1 × size)로 세운다 (보스 철필통은 빼고)
const MON = { nalgae: ['nalgaekong', 'createNalgaekong', 1], gugu: ['gugu', 'createGugu', 0.75], jjaek: ['jjaek', 'createJjaek', 0.75], kkakkak: ['kkakkak', 'createKkakkak', 0.85], mongdang: ['mongdang', 'createMongdang', 1], ttok: ['ttok', 'createTtok', 1.15], kkreyong: ['kkreyong', 'createKkreyong', 1.3], banjjok: ['banjjok', 'createBanjjok', 1.35], haak: ['haaknyang', 'createHaaknyang', 1.15], aegom: ['aegom', 'makeAegomBody', 0] }; // 애기곰(보스)은 몸만 세워 게임 키(약 1.4m)에 맞춤
window.__mons = [];
window.__view = { camera, controls }; // 점검용: 카메라 직접 옮기기
if (location.search.includes('mon')) LOOT.forEach(async (l, i) => {
  const d = MON[l.mon];
  if (!d) return;
  const mod = await import(`./monsters/${d[0]}.js`);
  const mon = mod[d[1]]({});
  const root = mon.root ?? mon.g ?? mon;
  if (d[2]) root.scale.setScalar(5.1 * d[2]);
  else { // 애기곰: 게임처럼 툰 재질 · 키 1.4m
    (await import('./villager/toon.js')).syncToon(root, true);
    mod.aegomLook(root); // 게임과 같은 밝은 털빛
    const h = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y;
    root.scale.setScalar(1.4 / h);
  }
  root.position.copy(meshes[i].position).add(new THREE.Vector3(0.5, 0, -0.1)); // 부산물 오른쪽 옆
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => { if (o.isMesh && o.name !== '연기') box.expandByObject(o); });
  const c = box.getCenter(new THREE.Vector3());
  const want = meshes[i].position.clone().add(new THREE.Vector3(0.12 + (box.max.x - box.min.x) / 2, 0, 0)); // 몸 한가운데가 부산물 오른쪽 옆에 오게
  root.position.x += want.x - c.x;
  root.position.z += want.z - c.z;
  root.position.y -= box.min.y; // 새처럼 공중에 떠 있는 기본자세면 땅에 내려놓는다
  root.traverse((o) => { if (o.isSprite || o.name === '연기') o.visible = false; }); // 감정 표시·연기 같은 효과는 숨긴다 (게임에서도 평소엔 안 보임)
  scene.add(root);
  window.__mons.push({ kind: l.mon, root });
});
