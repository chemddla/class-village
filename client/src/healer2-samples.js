// 힐러 2차 무기 시안: 사제 십자 지팡이 · 음유시인 하프 · 퇴마사 메이스를 셋씩 (고른 것을 equipment.js 로 옮긴다)
// 시안 무기는 이 화면에서만 EQUIPMENT 에 잠깐 끼워 넣는다 (게임 표는 건드리지 않음). 화면: /healer2.html?job=priest|bard|mace (&still 멈춤)
// 1차 나무 십자가(villager/woodcross.js)와 한집안: 통나무 몸 + 은은한 초록 구슬(퇴마사 메이스·방패는 구슬 없이 나무만), 손잡이 감개·금빛 장식 없음. 나무색은 제작 재료 나무
import * as THREE from 'three';
import { createVillager, PRESETS } from './villager/villager.js';
import { EQUIPMENT } from './villager/equipment.js';
import {
  wood, WILLOW, FIR, OAK, PALE, greenMat, part, roundPoly, crossShape, slab, limb, halo, bead, hold,
  FOOT, shaft, ringStaff, strings, triHarp, haft, flangeMace, flangeShield,
} from './villager/healer2-gear.js'; // 고른 모형은 게임 것 그대로
import { syncToon } from './villager/toon.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);


// ── 사제: 십자 지팡이 (키만 한 곧은 지팡이, 화염술사의 비틀린 숯 가지와 멀리서도 구별되게) ──
// 나: 목동 지팡이 끝에 매단 작은 등불. 걸을 때 흔들린다
function lanternStaff() {
  const g = new THREE.Group(), M = wood(WILLOW), D = wood('#b48a52');
  part(new THREE.SphereGeometry(0.0145, 16, 12).scale(1, 0.8, 1), M, g, '지팡이발', [0, FOOT, 0]);
  limb(g, M, [V(0, FOOT, 0), V(0, 0, 0), V(0, 0.26, 0), V(-0.004, 0.38, 0), V(-0.034, 0.445, 0), V(-0.08, 0.44, 0), V(-0.094, 0.405, 0)], (t) => 0.0115 - 0.003 * t, '굽은대');
  const L = new THREE.Group(); // 매단 자리가 원점, 아래로 늘어진다
  L.position.set(-0.094, 0.4, 0);
  L.scale.setScalar(1.2);
  g.add(L);
  part(new THREE.TorusGeometry(0.009, 0.0026, 8, 20), D, L, '고리', [0, -0.01, 0]);
  part(new THREE.ConeGeometry(0.043, 0.028, 6), D, L, '지붕', [0, -0.031, 0]);
  part(new THREE.CylinderGeometry(0.034, 0.037, 0.01, 6), D, L, '바닥', [0, -0.108, 0]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; part(new THREE.CylinderGeometry(0.0034, 0.0034, 0.062, 6), D, L, '살', [Math.sin(a) * 0.031, -0.074, Math.cos(a) * 0.031]); }
  const lit = part(new THREE.SphereGeometry(0.0225, 20, 14).scale(1, 1.15, 1), greenMat(), L, '등불빛', [0, -0.076, 0]);
  lit.material.emissiveIntensity = 0.8;
  halo(L, [0, -0.076], 0.07, 0.036);
  part(slab(crossShape({ w: 0.0058, e: 0.0085, up: 0.026, arm: 0.022, down: 0.036, r: 0.002 }), 0.013, 0.002), M, g, '꼭대기십자', [-0.03, 0.482, 0]);
  return hold(g);
}
// 다: 날개 십자. 십자 양옆으로 밝은 나무 날개
function wingStaff() {
  const g = new THREE.Group(), M = wood(WILLOW), P = wood('#fbf1d8'), CY = 0.385;
  shaft(g, M, CY - 0.05);
  const c = new THREE.Group();
  c.position.y = CY + 0.012;
  c.scale.setScalar(1.12);
  g.add(c);
  part(slab(crossShape({ w: 0.0105, e: 0.0165, up: 0.078, arm: 0.05, down: 0.07 }), 0.025), M, c, '십자');
  for (const s of [1, -1]) [[0.6, 0.112], [1.02, 0.092], [1.46, 0.07]].forEach(([a, len], i) => { // 깃 셋: 위로 갈수록 길다
    const f = new THREE.Shape(), w = 0.0165;
    f.moveTo(0, 0); f.bezierCurveTo(w * 1.1, len * 0.25, w * 1.25, len * 0.8, 0, len); f.bezierCurveTo(-w * 0.9, len * 0.75, -w * 0.8, len * 0.25, 0, 0);
    const m = part(slab(f, 0.012, 0.003), P, c, '깃', [s * 0.01, -0.012, -0.003 * i]);
    m.rotation.z = -s * a;
  });
  bead(c, [0, 0], 0.0145, 0.008);
  return hold(g);
}

// ── 음유시인: 하프 (왼팔로 감싸 안고 오른손으로 튕긴다). 원점 = 왼손이 받치는 밑동, 줄 면이 앞(+Z) ──
// 가: 둥근 리라. 통통한 울림통에서 두 팔이 벌어져 올라간다
function lyre() {
  const g = new THREE.Group(), M = wood(FIR), P = wood(PALE);
  part(new THREE.SphereGeometry(0.056, 28, 18).scale(1, 0.78, 0.44), M, g, '울림통', [0, 0.044, 0]);
  for (const s of [1, -1]) limb(g, M, [V(s * 0.036, 0.055, 0), V(s * 0.069, 0.1, 0), V(s * 0.062, 0.155, 0), V(s * 0.056, 0.195, 0), V(s * 0.078, 0.228, 0)], (t) => 0.0115 - 0.0035 * t, '팔');
  limb(g, P, [V(-0.07, 0.19, 0), V(0, 0.195, 0), V(0.07, 0.19, 0)], () => 0.0075, '가로대');
  strings(g, [-2, -1, 0, 1, 2].map((i) => [V(i * 0.0115, 0.075, 0.012), V(i * 0.0165, 0.193, 0.006)]));
  bead(g, [0, 0.046], 0.0125, 0.02);
  return g;
}
// 다: 초승달 하프. 달 모양 통나무에 줄을 걸었다
function moonHarp() {
  const g = new THREE.Group(), M = wood(FIR), R = 0.088, CY = 0.1;
  const at = (a, r = R) => V(Math.cos(a) * r, CY + Math.sin(a) * r, 0);
  const A0 = 1.02, A1 = PI * 2 - 1.02, pts = [];
  for (let i = 0; i <= 12; i++) pts.push(at(A0 + ((A1 - A0) * i) / 12));
  limb(g, M, pts, (t) => 0.0045 + 0.018 * Math.sin(PI * t) ** 0.9, '초승달');
  strings(g, [-0.046, -0.026, -0.006, 0.014, 0.034].map((x) => { const h = Math.sqrt(R * R - x * x); return [V(x, CY - h, 0), V(x, CY + h, 0)]; }));
  bead(g, [-R, CY], 0.0135, 0.015);
  const st = []; // 달 끝에 매단 작은 별
  for (let i = 0; i < 10; i++) { const a = PI / 2 + (i / 10) * PI * 2, r = i % 2 ? 0.009 : 0.0195; st.push([Math.cos(a) * r, Math.sin(a) * r]); }
  part(slab(roundPoly(st, 0.003), 0.011, 0.0025), wood('#ffe39a'), g, '별', [at(A0).x + 0.012, at(A0).y + 0.012, 0]);
  return g;
}

// ── 퇴마사: 메이스 (한 손, 짧고 굵은 자루 + 묵직한 머리) ──
// 새긴 십자: 짙은 홈 위에 초록빛 십자
function carved(g, y, z, k = 1) {
  const M = greenMat();
  M.emissiveIntensity = 0.75;
  for (const s of [1, -1]) {
    part(slab(crossShape({ w: 0.0085 * k, e: 0.012 * k, up: 0.031 * k, arm: 0.027 * k, down: 0.035 * k }), 0.012, 0.002), wood('#4e301c'), g, '새긴홈', [0, y, z * s]);
    part(slab(crossShape({ w: 0.0045 * k, e: 0.0075 * k, up: 0.0265 * k, arm: 0.0225 * k, down: 0.0305 * k, r: 0.002 }), 0.012, 0.002), M, g, '십자빛', [0, y, (z + 0.0025) * s]);
  }
  halo(g, [0, y], 0.052 * k, z + 0.0095);
}
// 가: 돌기 메이스. 둥근 머리에 굵은 나무 돌기
function studMace() {
  const g = new THREE.Group(), M = wood(OAK), P = wood('#e0b878'), CY = 0.165, R = 0.056;
  haft(g, M, 0.12);
  part(new THREE.SphereGeometry(R, 30, 20), M, g, '머리', [0, CY, 0]);
  const stud = (dir) => {
    const m = part(new THREE.CylinderGeometry(0.0062, 0.0135, 0.022, 12), P, g, '돌기', [dir.x * (R + 0.006), CY + dir.y * (R + 0.006), dir.z * (R + 0.006)]);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    const tip = part(new THREE.SphereGeometry(0.0064, 10, 8), P, g, '돌기끝', [dir.x * (R + 0.017), CY + dir.y * (R + 0.017), dir.z * (R + 0.017)]);
    tip.userData.outlineWidth = 0.002;
  };
  stud(V(0, 1, 0));
  for (const s of [1, -1]) {
    stud(V(s, 0, 0));
    for (const e of [0.72, -0.72]) stud(V(s * Math.cos(e), Math.sin(e), 0)); // 앞뒤 면은 새긴 십자 자리라 비운다
    for (const z of [1, -1]) stud(V(s * 0.78, 0.34, z * 0.62).normalize());
    stud(V(0, 0.76, s * 0.65).normalize());
  }
  carved(g, CY - 0.004, R - 0.002, 0.95);
  return hold(g, 1.12);
}
// 다: 통나무 메이스. 굵은 통나무 토막에 나무 테를 두르고 앞뒤에 십자
function logMace() {
  const g = new THREE.Group(), M = wood(OAK), P = wood('#e0b878'), CY = 0.165, H = 0.054;
  haft(g, M, 0.12);
  const prof = [[0, -H], [0.036, -H], [0.042, -H + 0.006], [0.051, -0.02], [0.053, 0], [0.051, 0.02], [0.044, H - 0.006], [0.038, H], [0, H]].map(([x, y]) => new THREE.Vector2(x, y));
  part(new THREE.LatheGeometry(prof, 36), M, g, '통', [0, CY, 0]);
  for (const s of [1, -1]) part(new THREE.TorusGeometry(0.0465, 0.0065, 10, 40).rotateX(PI / 2), P, g, '나무테', [0, CY + s * 0.0375, 0]);
  part(new THREE.CylinderGeometry(0.03, 0.036, 0.01, 24), P, g, '윗면', [0, CY + H + 0.003, 0]);
  carved(g, CY, 0.05, 0.85);
  return hold(g, 1.12);
}

// ── 퇴마사 방패 (메이스와 한 벌). 왼손 소켓 기준: 판 앞면이 +X, 위가 +Y (equipment.js woodShield 와 같은 자리) ──
// 테두리 + 안쪽 판 + 큰 십자 + 초록 구슬. pts: 윤곽 (가운데가 원점)
function crossShield(pts, round, cross) {
  const g = new THREE.Group(), M = wood(OAK), P = wood('#e0b878');
  part(slab(roundPoly(pts, round), 0.02, 0.005), P, g, '방패테');
  part(slab(roundPoly(pts.map(([x, y]) => [x * 0.84, y * 0.86]), round * 0.85), 0.027, 0.004), M, g, '방패판');
  part(slab(crossShape(cross), 0.036, 0.004), P, g, '십자');
  part(new THREE.CylinderGeometry(0.0265, 0.031, 0.012, 24).rotateX(PI / 2), P, g, '구슬받침', [0, 0, 0.02]);
  const b = part(new THREE.SphereGeometry(0.0185, 20, 14), greenMat(), g, '초록구슬', [0, 0, 0.025]);
  b.material.emissiveIntensity = 0.7;
  halo(g, [0, 0], 0.058, 0.043);
  return g;
}
// 물방울: 위는 둥글고 아래로 뾰족. 몸을 길게 가린다
const kiteShield = () => {
  const pts = [];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * PI; pts.push([Math.cos(a) * 0.105, 0.04 + Math.sin(a) * 0.085]); }
  pts.push([-0.088, -0.03], [-0.05, -0.105], [0, -0.16], [0.05, -0.105], [0.088, -0.03]);
  return crossShield(pts, 0.03, { w: 0.0115, e: 0.0165, up: 0.098, arm: 0.078, down: 0.115 });
};
// 네모: 윗변이 살짝 솟고 아래가 모이는 기사 방패
const heaterShield = () => crossShield([[0.108, 0.1], [0.05, 0.106], [0, 0.122], [-0.05, 0.106], [-0.108, 0.1], [-0.106, 0], [-0.075, -0.075], [0, -0.135], [0.075, -0.075], [0.106, 0]], 0.02, { w: 0.0115, e: 0.0165, up: 0.092, arm: 0.082, down: 0.098 });
// 확대 화면: 메이스와 방패를 나란히
const withShield = (shield) => () => {
  const all = new THREE.Group(), m = flangeMace(), s = shield();
  m.rotation.x = 0;
  m.position.set(-0.145, 0, 0);
  s.position.set(0.085, 0.115, 0);
  all.add(m, s);
  return all;
};

const SAMPLES = {
  priest: [
    { make: ringStaff, title: '가. 고리 십자 (정함)', text: '둥근 고리가 십자를 감싼다. 멀리서도 십자가 또렷하고, 1차 나무 십자가가 자란 모습' },
    { make: lanternStaff, title: '나. 등불 지팡이', text: '굽은 지팡이 끝에 초록 등불이 흔들린다. 친구를 비추고 지키는 느낌' },
    { make: wingStaff, title: '다. 날개 십자', text: '십자 양옆에 밝은 나무 날개. 셋 중 가장 화려하고 보호해 주는 느낌' },
  ],
  bard: [
    { make: triHarp, title: '서 있을 때', text: '하프를 왼쪽 가슴에 기대고 왼팔로 기둥을 감싸 안는다. 오른손은 줄 위에서 가끔 가볍게 튕긴다', yaw: 0 },
    { make: triHarp, title: '걸을 때', text: '걷거나 달릴 때도 두 손으로 안은 채 다리만 움직인다', act: 'walk', yaw: -0.3 },
    { make: triHarp, title: '옆에서 볼 때', text: '손 위에 얹은 것이 아니라 가슴과 팔 사이에 끼워 안은 모습', yaw: -1.2 },
  ],
  mace: [
    { title: '서 있을 때', text: '초록 구슬 없이 나무로만 만든 네 날개 메이스와 방패', yaw: -0.6 },
    { title: '앞에서 볼 때', text: '오른손 메이스, 왼팔 방패', yaw: 0 },
    { title: '걸을 때', text: '방패를 몸 왼쪽 앞에 든 채 걷는다', act: 'walk', yaw: -0.9 },
  ].map((s) => ({ ...s, make: withShield(flangeShield), shield: flangeShield })),
};
const params = new URLSearchParams(location.search);
const job = SAMPLES[params.get('job')] ? params.get('job') : 'priest';
for (const b of document.querySelectorAll('[data-job]')) {
  b.classList.toggle('on', b.dataset.job === job);
  b.onclick = () => { params.set('job', b.dataset.job); location.search = params; };
}
// 드는 법은 게임 표(equipment.js) 그대로, 사제는 다른 지팡이도 견줘 보게 모형만 바꾼다
const HOLD = {
  priest: (make) => ({ ...EQUIPMENT.crossStaff, right: () => { const h = make(); h.children[0].rotation.z = 0.17; return h; } }),
  bard: () => EQUIPMENT.woodHarp,
  mace: () => EQUIPMENT.woodMace,
};
SAMPLES[job].forEach((s, i) => { s.id = `h2_${job}${i}`; EQUIPMENT[s.id] = { ...HOLD[job](s.make), label: s.title }; });

// ── 화면: 칸마다 위에는 든 모습, 아래에는 확대 ──
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#eef3e6');
scene.add(new THREE.HemisphereLight(0xffffff, 0xf0f2e0, 1.25));
const fill = new THREE.DirectionalLight(0xffe6cc, 0.45);
fill.position.set(2.2, 0.9, 1.6);
scene.add(fill);

const GAP = 4, BAR = 52, TEXT = 88; // 위 단추 줄 · 칸 안 설명 글 자리 (px)
const SPAN = { priest: [0.36, 0.34], bard: [0.115, 0.3], mace: [0.115, 0.42] }[job]; // 확대 화면: 가운데 높이 · 담을 높이 (m)
const grid = document.getElementById('grid');
const cells = SAMPLES[job].map((s, i) => {
  const x = i * GAP, spot = new THREE.Group();
  spot.position.x = x;
  spot.rotation.y = s.yaw ?? (job === 'mace' ? -0.7 : -0.35);
  scene.add(spot);
  const v = createVillager(PRESETS[i % 2 ? 'girl' : 'boy'], { texScale: 0.5, hairSegs: 240 });
  spot.add(v.root);
  v.equip(s.id);
  v.setAction(s.act ?? 'idle');
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GAP, 4).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#dbe8c4', roughness: 1 }));
  floor.position.set(x, 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);
  const key = new THREE.DirectionalLight(0xfff6e8, 2.4);
  key.position.set(x - 1.2, 2.6, 2.2);
  key.target.position.set(x, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.006;
  scene.add(key, key.target);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
  const el = document.createElement('div');
  el.className = 'cell';
  el.innerHTML = `<h2>${s.title}</h2><p>${s.text}</p>`;
  grid.appendChild(el);
  const show = new THREE.Group();
  show.position.set(x, 0, -30);
  const tool = s.make();
  tool.rotation.x = 0; // 손에 맞춰 눕힌 것을 다시 세운다
  show.add(tool);
  scene.add(show);
  const close = new THREE.PerspectiveCamera(24, 1, 0.01, 8);
  return { v, spot, cam, close, show, key, x };
});
grid.style.gridTemplateColumns = `repeat(${cells.length}, 1fr)`;

function frame(cam, x, y, z, tall, wide, aspect) { // 높이 tall · 폭 wide 가 다 들어오게 물러선다
  cam.aspect = aspect;
  const k = 2 * Math.tan((cam.fov * PI) / 360), d = Math.max(tall / k, wide / (k * aspect));
  cam.position.set(x, y + d * 0.04, z + d);
  cam.lookAt(x, y, z);
  cam.updateProjectionMatrix();
}
let spin = !params.has('still');
const spinBtn = document.getElementById('spin');
spinBtn.classList.toggle('on', spin);
spinBtn.onclick = () => { spin = !spin; spinBtn.classList.toggle('on', spin); };
let t = 0;
function draw(dt) {
  t += dt;
  const W = innerWidth, H = innerHeight, cw = W / cells.length, usable = H - BAR, topH = Math.round((usable - TEXT) * 0.55), botH = usable - TEXT - topH;
  renderer.setSize(W, H, false);
  for (const c of cells) {
    if (spin) c.spot.rotation.y += dt * 0.7;
    c.v.update(t, dt);
    syncToon(c.v.root, true);
    c.show.rotation.y = spin ? t * 0.9 : -0.35;
    syncToon(c.show, true);
    frame(c.cam, c.x, 0.55, 0, 1.2, 0.8, cw / topH);
    frame(c.close, c.x, SPAN[0], -30, SPAN[1], SPAN[1] * 0.7, cw / botH);
  }
  renderer.setScissor(0, 0, W, H);
  renderer.setClearColor('#eef3e6');
  renderer.clear();
  cells.forEach((c, i) => {
    for (const o of cells) o.key.intensity = o === c ? 2.4 : 0; // 방향 빛이 겹쳐 하얗게 날아가지 않게 칸마다 하나만
    for (const [cam, y, h] of [[c.cam, botH, topH], [c.close, 0, botH]]) {
      renderer.setViewport(i * cw, y, cw, h);
      renderer.setScissor(i * cw, y, cw, h);
      renderer.render(scene, cam);
    }
  });
}
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => draw(Math.min(clock.getDelta(), 0.05)));
window.__h2 = { cells, draw, setSpin: (v) => { spin = v; } }; // draw(초): 창이 숨어 있어도 한 장면 그리기
