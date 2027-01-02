// 마을 건물 시안 화면: 건물마다 나무 시대 Lv1·Lv3·Lv5 와 돌 시대 모습을 나란히 세워 본다 (모양은 build.js 그대로)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildingWithFx, makeFx, bridgeSketch, setMuseumStage } from './build.js';
import { litToon, addOutline, TIME } from './materials.js';
import { mergeSkinned } from './surface.js';
import { PLOTS, plotBody } from '../../shared/world.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe9f5);
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 1.1));
const sun = new THREE.DirectionalLight(0xfff1e0, 2.0);
sun.position.set(-20, 30, 25);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: 0x9fd27a }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// 게임 재질은 둥근 지평선(멀수록 내려감)과 마을 언덕 높이를 셰이더에서 더한다 → 시안의 평평한 땅에서는 끈다
// (재질들이 같은 uniforms 묶음을 나눠 쓰므로, 처음 그릴 때 한 번 바꾸면 윤곽선까지 다 꺼진다)
const wall = litToon(); // 게임의 건물과 같은 재질 (?night: 창에 불)
wall.userData.lit.value = location.search.includes('night') ? 1 : 0;
const compile = wall.onBeforeCompile;
wall.onBeforeCompile = (shader, r) => {
  compile(shader, r);
  shader.uniforms.uCurve.value = 0;
  shader.uniforms.uTerrainInfo.value.x = 1e6; // 언덕 지도 바깥 → 높이 0
};

const MUSEUM_Q = new URLSearchParams(location.search).has('museum'); // ?museum: 박물관만, 기증 단계 0~4 (돌 시대) 를 나란히
const IDS = MUSEUM_Q ? ['museum'] : ['shop', 'smithy', 'townhall', 'seed', 'workshop', 'museum', 'board', 'ranch', 'orchard', 'dock', 'lighthouse', 'bridgeW', 'salon', 'clothes', 'gallery', 'cafe', 'gacha', 'training', 'mercs', 'magetower'];
const NAMES = { magetower: '마법탑', shop: '상점', smithy: '작업장', townhall: '마을회관', seed: '꽃집', workshop: '가구 공방', museum: '박물관', board: '마을 게시판', ranch: '사육장', orchard: '공동 과수원', dock: '부두', lighthouse: '나무 망루', bridgeW: '다리', salon: '미용실', clothes: '옷가게', gallery: '미술관', cafe: '카페', gacha: '가차샵', training: '훈련소', mercs: '용병 사무소' };
const S = 22; // 건물 사이 간격 (과수원이 16m 라 넉넉히)
const MID = (IDS.length - 1) / 2;
const water = new THREE.MeshLambertMaterial({ color: 0x6fb8d8 });
const COLS = MUSEUM_Q ? [[2, 5, 0], [2, 5, 1], [2, 5, 2], [2, 5, 3], [2, 5, 4], [1, 5, 4]] : [[1, 1], [1, 3], [1, 5]]; // 나무 시대 Lv1 · Lv3 · Lv5 (돌 시대는 아직 구상 전이라 뺌)
const tags = [];
IDS.forEach((id, row) => {
  const p = plotBody(PLOTS.find((q) => q.id === id)); // 카페: 테라스 몫을 뺀 건물 자리
  const turned = p.door === 'e' || p.door === 'w';
  const W = turned ? p.d : p.w, D = turned ? p.w : p.d;
  COLS.forEach(([age, lv, stage = 0], col) => {
    setMuseumStage(stage);
    const { parts, fx } = id === 'bridgeW' ? { parts: bridgeSketch(id, lv), fx: [] } : buildingWithFx(id, age, W, D, lv);
    // 물가 건물은 물을 깔아 본다: 부두는 뒤(바다) 쪽, 다리는 강 폭만큼
    if (id === 'dock' || id === 'bridgeW') {
      const wm = new THREE.Mesh(id === 'dock' ? new THREE.BoxGeometry(14, 0.05, 14) : new THREE.BoxGeometry(8, 0.05, 7), water);
      wm.position.set((col - 1) * S, 0.0, (row - MID) * S + (id === 'dock' ? -D / 2 - 7 + 1 : 0));
      scene.add(wm);
    }
    const geo = mergeSkinned(parts);
    const mesh = addOutline(new THREE.Mesh(geo, wall), 0.025);
    mesh.position.set((col - 1) * S, 0, (row - MID) * S);
    scene.add(mesh);
    if (fx.length) { const g = makeFx(fx); g.position.copy(mesh.position); scene.add(g); } // 움직이는 불·연기
    if (col === 0) tags.push({ text: NAMES[id], pos: new THREE.Vector3(-1 * S - 14, 1, (row - MID) * S) });
  });
});
for (const t of tags) { const el = document.createElement('div'); el.className = 'tag'; el.textContent = t.text; document.body.append(el); t.el = el; }

const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 400);
const view = new URLSearchParams(location.search).get('row') ?? (MUSEUM_Q ? '0' : '2');
const controls = new OrbitControls(camera, canvas);
const colQ = new URLSearchParams(location.search).get('col');
if (view != null) { const z = (+view - MID) * S; const x = colQ != null ? (+colQ - 1) * S : 0; const far = colQ != null ? 15 : 40; camera.position.set(x - far * 0.35, far * 0.45, z + far); controls.target.set(x, 1.8, z); }
else { camera.position.set(-10, 70, 85); controls.target.set(0, 0, 0); }
controls.enableDamping = true;
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => {
  controls.update();
  TIME.value = performance.now() / 1000; // 불꽃·연기 움직임 (게임에서는 village.js 가 맞춘다)
  renderer.render(scene, camera);
  for (const t of tags) { const v = t.pos.clone().project(camera); t.el.style.left = `${(v.x + 1) / 2 * innerWidth}px`; t.el.style.top = `${(1 - v.y) / 2 * innerHeight}px`; t.el.style.display = v.z < 1 ? '' : 'none'; }
});
// 콘솔에서 여럿을 한 장에 견준다: shots([[줄, 칸, 거리, 높이, 방향], …], 열 수)
window.shots = (list, cols = 3) => {
  document.getElementById('shots')?.remove();
  const box = document.createElement('div');
  box.id = 'shots';
  box.style.cssText = `position:fixed;inset:0;z-index:9;display:grid;gap:2px;background:#fff;grid-template-columns:repeat(${cols},1fr);grid-auto-rows:${100 / Math.ceil(list.length / cols)}vh`;
  const was = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(900, 680, false);
  const cam = new THREE.PerspectiveCamera(35, 900 / 680, 0.3, 200);
  const tris = [];
  for (const [row, col, far = 13, up = 0.42, turn = -0.45, ty = 1.6] of list) {
    const x = (col - 1) * S, z = (row - MID) * S;
    cam.position.set(x + Math.sin(turn) * far, ty + far * up, z + Math.cos(turn) * far);
    cam.lookAt(x, ty, z);
    TIME.value = 1;
    renderer.render(scene, cam);
    const one = scene.children.find((o) => o.isMesh && o.geometry.attributes.color && Math.abs(o.position.x - x) < 0.1 && Math.abs(o.position.z - z) < 0.1);
    tris.push(`${NAMES[IDS[row]]} ${one.geometry.attributes.position.count / 3}`);
    const d = document.createElement('div');
    d.style.cssText = `background:url(${renderer.domElement.toDataURL('image/jpeg', 0.92)}) center/cover`;
    d.innerHTML = `<b style="background:#fffb;padding:1px 5px">${tris.at(-1)}</b>`;
    box.append(d);
  }
  document.body.append(box);
  renderer.setPixelRatio(ratio);
  renderer.setSize(was.x, was.y, false);
  return tris;
};
window.allTris = () => scene.children.filter((o) => o.isMesh && o.geometry.attributes.color).map((o) => [IDS[Math.round(o.position.z / S + MID)], Math.round(o.position.x / S + 1), o.geometry.attributes.position.count / 3]);
