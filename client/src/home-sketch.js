// 우리 집 · 가구 시안 화면: 바깥 집 세 채(Lv1·Lv3·Lv5)와 가구를 다 놓은 집 안을 나란히 본다 (모양은 home.js 그대로)
// ?v=house 바깥 집 · ?v=room 집 안 · ?v=furn 가구 가까이 · &tree=pine 처럼 나무를 바꿔 본다
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { homeGeometry, roomGeometry } from './home.js';
import { vertexColorToon, addOutline } from './materials.js';
import { HOUSE_LOTS, FOSSILS, BUGS, FISH } from '../../shared/world.js';
import { newHome, putPart, putRoof, putTrim, putFurn, roomOrigin, TREES, FURNITURE, HOUSE_LV_MAX } from '../../shared/house.js';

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

// 집 세 채: 나무 넷을 돌려 쓴다 (?tree= 이면 그 나무로만)
const treeAt = (i) => q.get('tree') ?? TREES[i % TREES.length];
const LOT = 1; // 1번 집 터 (문이 남쪽 = 카메라 쪽)
const L = HOUSE_LOTS[LOT - 1];
function house(i, lv) {
  const t = treeAt(i);
  const h = newHome();
  const P = (id, x, z, s) => { const e = putPart(h, 5, id, x, z, s).err; if (e) console.warn(id, x, z, s, e); };
  const [x0, x1, z0, z1] = lv === 1 ? [2, 3, 1, 2] : lv === 3 ? [1, 4, 1, 3] : [0, 5, 0, 3];
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) P(`floor_${t}`, x, z, -1);
  const wall = lv === 5 ? 'logwall' : `wall_${t}`;
  const doorX = Math.floor((x0 + x1) / 2);
  for (let x = x0; x <= x1; x++) {
    P(x === doorX ? (lv === 5 ? 'olddoor' : `door_${t}`) : lv > 1 && x % 2 ? `window_${t}` : wall, x, z0, 0);
    P(wall, x, z1 + 1, 0);
  }
  for (let z = z0; z <= z1; z++) { P(lv > 1 && z === z0 + 1 ? `window_${t}` : wall, x0, z, 1); P(wall, x1 + 1, z, 1); }
  putRoof(h, lv === 1 ? 'roof_grass' : `roof_log_${t}`, 99);
  if (lv > 1) putTrim(h, 'trim');
  if (lv === 5) {
    for (let x = 0; x < 6; x++) if (x !== doorX && x !== doorX - 1) P('fence', x, -2, -1);
    P('flowerbox', 0, -1, -1); P('mailbox', 5, -1, -1); P('nameplate', doorX - 1, -2, -1); P('flowerbox', 4, -1, -1);
  }
  return h;
}

if (view === 'house') {
  [1, 3, 5].forEach((lv, i) => {
    const g = homeGeometry(LOT, house(i, lv));
    g.translate(-L.x, 0, -L.z);
    add(g, (i - 1) * 10, 0, `Lv${lv} · ${treeAt(i)}`);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x9fd27a }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
} else {
  // 집 안: Lv5 방에 가구를 하나씩 다 놓는다 (나무 가구는 나무를 돌려 가며)
  const h = house(0, 5);
  h.lv = HOUSE_LV_MAX;
  const held = { fossil: FOSSILS[0].id, bug: BUGS[1].id, fish: FISH.at(-3).id };
  let fx = 1, fz = 17, k = 0;
  for (const d of FURNITURE) {
    for (const n of (q.get('tree') || !('tree' in d.cost) ? [0] : [0, 1, 2, 3])) {
      const id = 'tree' in d.cost ? `${d.id}_${treeAt(n)}` : d.id;
      if (d.wall) { const e = putFurn(h, id, 2 + k * 2, 17, 2, d.holds ? held[d.holds] : null); k++; if (e) console.warn(id, e); continue; }
      const [w, l] = d.size;
      if (fx + w > 23) { fx = 1; fz -= 4; }
      const e = putFurn(h, id, fx, fz - l + 1, 2, d.holds ? held[d.holds] : null);
      if (e) console.warn(id, e);
      fx += w + 1;
    }
  }
  const g = roomGeometry(LOT, h);
  const [ox, oz] = roomOrigin(LOT);
  g.translate(-ox, 0, -oz);
  add(g, 0, 0);
}

for (const t of tags) { const el = document.createElement('div'); el.className = 'tag'; el.textContent = t.text; document.body.append(el); t.el = el; }
const camera = new THREE.PerspectiveCamera(35, 1, 0.3, 400);
const controls = new OrbitControls(camera, canvas);
if (view === 'house') { const i = q.get('i'); if (i != null) { camera.position.set((+i - 1) * 10 - 3, 5, 9); controls.target.set((+i - 1) * 10, 1.4, 0); } else { camera.position.set(-8, 14, 26); controls.target.set(0, 1, 0); } }
else if (view === 'room') { camera.position.set(0, 13, 12); controls.target.set(0, 0, -0.5); }
else { const r = +(q.get('r') ?? 0), x = (+(q.get('c') ?? 0) - 1) * 3.6, z = (8.5 - 17 + 4 * r) * 0.5; camera.position.set(x, 2.6, z + 3.2); controls.target.set(x, 0.6, z); } // ?v=furn&r=줄 0~4&c=칸 0~2
controls.enableDamping = true;
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
  for (const t of tags) { const v = t.pos.clone().project(camera); t.el.style.left = `${(v.x + 1) / 2 * innerWidth}px`; t.el.style.top = `${(1 - v.y) / 2 * innerHeight}px`; t.el.style.display = v.z < 1 ? '' : 'none'; }
});
