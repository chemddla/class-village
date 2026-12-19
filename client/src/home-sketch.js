// 우리 집 · 가구 시안 화면: 바깥 집 단계 여섯(텐트~Lv5)과 가구를 다 놓은 집 안을 나란히 본다 (모양은 home.js 그대로)
// ?v=house 바깥 집 · ?v=room 집 안 · ?v=furn 가구 가까이 · &tree=pine 처럼 나무를 바꿔 본다
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { homeGeometry, roomGeometry } from './home.js';
import { vertexColorToon, addOutline } from './materials.js';
import { FOSSILS, BUGS, FISH } from '../../shared/world.js';
import { newHome, stageParts, STAGE_NAMES, putFurn, floorOrigin, floorHome, TREES, FURNITURE, HOUSE_LV_MAX, houseItem } from '../../shared/house.js';

const q = new URLSearchParams(location.search);
const view = q.get('v') ?? 'house';
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(view === 'house' ? 0xcfe9f5 : 0x2e2a26);
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 1.1));
const sun = new THREE.DirectionalLight(0xfff1e0, 2.0);
sun.position.set(-20, 30, 25);
scene.add(sun);
// 게임 재질의 둥근 지평선·언덕 높이를 끈다 (building-sketch.js 와 같다)
const compile = vertexColorToon.onBeforeCompile;
vertexColorToon.onBeforeCompile = (shader, r) => {
  compile(shader, r);
  shader.uniforms.uCurve.value = 0;
  shader.uniforms.uTerrainInfo.value.x = 1e6;
};
const tags = [];
const add = (geo, x, z, text) => {
  const m = addOutline(new THREE.Mesh(geo, vertexColorToon), 0.02);
  m.position.set(x, 0, z);
  scene.add(m);
  if (text) tags.push({ text, pos: new THREE.Vector3(x, 0.2, z + 5) });
};

// 집 단계 열 (텐트 · 일반 집 · Lv2~5 · 2층집 · 큰 2층집 · 곁방 집 · 저택): 게임과 같은 정해진 모양 (shared/house.js stageParts)
const treeAt = (i) => q.get('tree') ?? TREES[i % TREES.length];
const AT = [0, 0, 's']; // 문이 남쪽 = 카메라 쪽
function house(i, lv) {
  return { ...newHome(), lv, at: AT, ...stageParts(lv) };
}

if (view === 'house') {
  for (let lv = 0; lv <= HOUSE_LV_MAX; lv++) {
    add(homeGeometry(1, house(lv, lv)), ((lv % 4) - 1.5) * 10, Math.floor(lv / 4) * -12, STAGE_NAMES[lv]); // 두 줄: 앞 줄 텐트 ~ Lv3
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x9fd27a }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
} else {
  // 집 안: Lv5 방(계단 없는 가장 큰 방)에 가구를 하나씩 다 놓는다. 나무 가구는 나무 둘씩, 가구마다 돌려 가며 (가구 40개 끝 안에 다 들게)
  const fl = +(q.get('fl') ?? 0);
  const h = house(0, fl ? HOUSE_LV_MAX : 5);
  const held = { fossil: FOSSILS[+(q.get('h') ?? 0)].id, bug: BUGS[+(q.get('h') ?? 1)].id, fish: FISH.at(-3 - +(q.get('h') ?? 0)).id };
  if (view === 'one') { // ?v=one&id=chair_oak&h=넣은 물건 번호: 가구 하나만 방 가운데에 (벽 가구는 뒤 벽에)
    const id = q.get('id') ?? 'chair_oak', d = houseItem(id).def;
    const e = putFurn(h, id, 12, d.wall ? 17 : 12, 2, d.holds ? held[d.holds] : null);
    if (e) console.warn(id, e);
    FURNITURE.length = 0;
  }
  let fx = 1, fz = 17, k = 0;
  for (const [i, d] of FURNITURE.entries()) {
    for (const n of (q.get('tree') || !('tree' in d.cost) ? [i] : [i * 2, i * 2 + 1])) {
      const id = 'tree' in d.cost ? `${d.id}_${treeAt(n)}` : d.id;
      if (d.wall) { const e = putFurn(h, id, 2 + k * 2, 17, 2, d.holds ? held[d.holds] : null); k++; if (e) console.warn(id, e); continue; }
      const [w, l] = d.size;
      if (fx + w > 23) { fx = 1; fz -= 4; }
      const e = putFurn(h, id, fx, fz - l + 1, 2, d.holds ? held[d.holds] : null);
      if (e) console.warn(id, e);
      fx += w + 1;
    }
  }
  // ?v=room&fl=1 · 2 · 3: 가구 없는 2층 · 왼쪽 방 · 오른쪽 방 (계단·옆방 문 보기)
  const g = roomGeometry(1, fl ? floorHome(h, fl) : h);
  const [ox, oz] = floorOrigin(1, fl);
  g.translate(-ox, 0, -oz);
  add(g, 0, 0);
}

for (const t of tags) { const el = document.createElement('div'); el.className = 'tag'; el.textContent = t.text; document.body.append(el); t.el = el; }
const camera = new THREE.PerspectiveCamera(35, 1, 0.3, 400);
const controls = new OrbitControls(camera, canvas);
if (view === 'house') { const i = q.get('i'); if (i != null) { camera.position.set((+i - 1) * 10 - 3, 5, 9); controls.target.set((+i - 1) * 10, 1.4, 0); } else { camera.position.set(-8, 14, 26); controls.target.set(0, 1, 0); } }
else if (view === 'room') { camera.position.set(0, 13, 12); controls.target.set(0, 0, -0.5); }
else if (view === 'one') { const wall = houseItem(q.get('id') ?? 'chair_oak').def.wall; camera.position.set(1.6, 1.8, wall ? 0 : 1.2); controls.target.set(0.25, wall ? 1.3 : 0.45, wall ? -4.25 : -1.5); }
else { const r = +(q.get('r') ?? 0), x = (+(q.get('c') ?? 0) - 1) * 3.6, z = (8.5 - 17 + 4 * r) * 0.5; camera.position.set(x, 2.6, z + 3.2); controls.target.set(x, 0.6, z); } // ?v=furn&r=줄 0~4&c=칸 0~2
if (q.get('cam')) { const [x, y, z, tx, ty, tz] = q.get('cam').split(',').map(Number); camera.position.set(x, y, z); controls.target.set(tx, ty, tz); } // ?cam=카메라 x,y,z,볼 곳 x,y,z (방 가운데가 0,0,0)
controls.enableDamping = true;
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
  for (const t of tags) { const v = t.pos.clone().project(camera); t.el.style.left = `${(v.x + 1) / 2 * innerWidth}px`; t.el.style.top = `${(1 - v.y) / 2 * innerHeight}px`; t.el.style.display = v.z < 1 ? '' : 'none'; }
});
