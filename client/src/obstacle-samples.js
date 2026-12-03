// 장애물 달리기 · 장애물 시안: 빙글 막대 · 꽝 발판 · 흔들 망치를 줄마다, ① 지금 모양과 ②③ 다른 시안을 나란히 반복해서 보여 준다
// (게임 경주장은 client/src/race.js. 이 화면은 고르기 위한 그림만: 판정은 바꾸지 않는다)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { syncToon } from './villager/toon.js';

const PI = Math.PI;
const sm = THREE.MathUtils.smoothstep;
const W = 6; // 길 폭의 절반 (게임과 같음)
const grad = (() => { const t = new THREE.DataTexture(new Uint8Array([105, 175, 215]), 3, 1, THREE.RedFormat); t.needsUpdate = true; return t; })();
const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: grad, ...o });
const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
const VC = toon(0xffffff, { vertexColors: true });
function paint(g, c) {
  const col = new THREE.Color(c);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
// 검은 테두리 (게임 외곽선처럼): 뒷면을 법선 쪽으로 조금 부풀려 그린다
const lines = new Map();
function lineMat(w) {
  if (!lines.has(w)) {
    const m = new THREE.MeshBasicMaterial({ color: 0x3b2a1d, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(3)};`); };
    m.customProgramCacheKey = () => `line${w}`;
    lines.set(w, m);
  }
  return lines.get(w);
}
function mesh(geo, mat = VC, line = 0.03) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  if (line) m.add(new THREE.Mesh(geo, lineMat(line)));
  return m;
}
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const cyl = (r0, r1, h, x, y, z, c, seg = 14) => paint(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), c);
const ball = (r, x, y, z, c) => paint(new THREE.SphereGeometry(r, 16, 12).translate(x, y, z), c);

// 줄무늬 원통 (막대·통나무 시안): 길이 방향 y, 띠 n 개 색 번갈아
function stripes(r, len, n, c1, c2) {
  const parts = [];
  for (let i = 0; i < n; i++) parts.push(cyl(r, r, len / n, 0, -len / 2 + (i + 0.5) * len / n, 0, i % 2 ? c2 : c1, 12));
  return merge(parts);
}

// ── 시안 ── build(g): 칸 장면 g 에 만들고 update(t) 를 돌려준다. 바닥(길 한 토막)은 공통
const ROWS = [
  {
    name: '빙글 막대',
    items: [
      {
        title: '① 지금: 노란 막대', now: true,
        text: '가운데 기둥에서 노란 막대 하나가 빙글. 다가올 때 점프로 넘는다.',
        build(g) {
          g.add(mesh(cyl(0.45, 0.55, 1.1, 0, 0.55, 0, 0x6f7fb8)));
          const bar = new THREE.Group();
          bar.add(mesh(merge([box(11.4, 0.3, 0.3, 0, 0.45, 0, 0xffc531), box(0.6, 0.5, 0.6, 0, 0.45, 0, 0x6f7fb8)])));
          g.add(bar);
          return (t) => { bar.rotation.y = -1.3 * t; };
        },
      },
      {
        title: '② 십자 폭신 막대',
        text: '빨강·흰 줄무늬 막대 네 갈래가 천천히 돈다. 끝에 폭신한 공 → 맞으면 "뽀잉" 튕겨 나가는 느낌. 더 자주 오지만 느려서 박자 맞추기 쉬움.',
        build(g) {
          g.add(mesh(merge([cyl(0.5, 0.65, 1.0, 0, 0.5, 0, 0xffffff), cyl(0.55, 0.55, 0.2, 0, 1.05, 0, 0xe8584a)])));
          const arms = new THREE.Group();
          const arm = stripes(0.17, 4.6, 8, 0xe8584a, 0xffffff).rotateZ(PI / 2).translate(2.6, 0.42, 0); // 끝 공까지 5.5m: 난간(6m) 안쪽
          for (let k = 0; k < 4; k++) {
            const a = new THREE.Group();
            a.rotation.y = k * PI / 2;
            a.add(mesh(arm.clone()));
            a.add(mesh(ball(0.42, 5.1, 0.45, 0, 0xffd23f)));
            arms.add(a);
          }
          g.add(arms);
          return (t) => {
            arms.rotation.y = -0.75 * t;
            const s = 1 + 0.06 * Math.sin(t * 9); // 끝 공이 말랑말랑
            arms.children.forEach((a) => a.children[1].scale.set(s, 2 - s, s));
          };
        },
      },
      {
        title: '③ 빙글 원판 + 막대',
        text: '바닥 원판 자체가 돌아서 올라서면 몸이 밀려 간다 (새 규칙). 그 위로 짧은 막대가 반대로 돈다. 조금 어려운 버전.',
        build(g) {
          const disc = new THREE.Group();
          const seg = [];
          for (let k = 0; k < 8; k++) seg.push(paint(new THREE.CylinderGeometry(5.6, 5.6, 0.25, 32, 1, false, k * PI / 4, PI / 4).translate(0, 0.02, 0), k % 2 ? 0x9fd8f0 : 0xc6a6f0));
          disc.add(mesh(merge(seg), VC, 0.01));
          g.add(disc);
          g.add(mesh(cyl(0.4, 0.5, 1.0, 0, 0.6, 0, 0xffffff)));
          const bar = new THREE.Group();
          bar.add(mesh(stripes(0.16, 8, 8, 0xffc531, 0x6f7fb8).rotateZ(PI / 2).translate(0, 0.5, 0)));
          g.add(bar);
          return (t) => { disc.rotation.y = 0.5 * t; bar.rotation.y = -1.5 * t; };
        },
      },
    ],
  },
  {
    name: '꽝 발판',
    items: [
      {
        title: '① 지금: 색 발판', now: true,
        text: '하늘·보라 발판이 번갈아. 꽝을 밟으면 바로 사라지고 퐁당.',
        build(g) {
          const tiles = tileGrid((i) => ((i + Math.floor(i / 3)) % 2 ? 0xc6a6f0 : 0xb0e0f0));
          g.add(...tiles);
          return (t) => {
            const u = t % 3;
            const m = tiles[4];
            m.visible = u < 1.2 || u > 2.6;
            m.position.y = -0.2;
          };
        },
      },
      {
        title: '② 물음표 흔들 발판',
        text: '모든 발판에 "?" 무늬. 꽝을 밟으면 0.4초 덜덜 떨며 금이 간 뒤 떨어진다 → 그 사이 옆으로 피할 수 있다.',
        build(g) {
          const tiles = tileGrid(() => 0xffe9a8, true);
          g.add(...tiles);
          const crack = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2).rotateX(-PI / 2), basic(0xffffff, { map: crackTex(), transparent: true }));
          crack.position.set(0, 0.02, 0);
          tiles[4].add(crack);
          return (t) => {
            const u = t % 3.2;
            const m = tiles[4];
            const shake = u > 0.6 && u < 1.1;
            crack.visible = u > 0.6 && u < 1.9;
            m.position.x = tiles[4].userData.x + (shake ? Math.sin(t * 70) * 0.06 : 0);
            m.position.y = -0.2 - (u > 1.1 && u < 2.6 ? 9 * (u - 1.1) ** 2 : 0);
            m.rotation.z = u > 1.1 && u < 2.6 ? (u - 1.1) * 0.8 : 0;
            m.visible = !(u > 2.0 && u < 2.9);
          };
        },
      },
      {
        title: '③ 젤리 발판',
        text: '말랑한 무지개 젤리. 밟으면 살짝 눌렸다 튀어 오른다. 꽝 젤리는 "퐁!" 터지며 사라진다.',
        build(g) {
          const COLS = [0xff9fb8, 0xffd23f, 0x9be38a, 0x8fd3f7, 0xc6a6f0];
          const tiles = tileGrid((i) => COLS[Math.floor(i / 3) % COLS.length], false, true);
          g.add(...tiles);
          return (t) => {
            tiles.forEach((m, i) => { const w = 1 + 0.04 * Math.sin(t * 4 + i); m.scale.set(w, 2 - w, w); });
            const u = t % 3;
            const m = tiles[4];
            const pop = u > 1 && u < 1.25;
            const s = u < 1 ? 1 - 0.25 * sm(u, 0.7, 1) : pop ? 1 + (u - 1) * 2.5 : 1;
            m.scale.set(s, u < 1 ? 1 - 0.3 * sm(u, 0.7, 1) : s, s);
            m.visible = !(u >= 1.25 && u < 2.6);
          };
        },
      },
    ],
  },
  {
    name: '흔들 망치',
    items: [
      {
        title: '① 지금: 빨간 망치', now: true,
        text: '나무 틀에 매달린 빨간 원통 망치가 길을 가로질러 흔들. 점프로는 못 넘는다.',
        build(g) { return pendulum(g, mesh(merge([box(0.18, 6, 0.18, 0, -3, 0, 0x8c6a4f), cyl(0.75, 0.75, 1.4, 0, 0, 0, 0xe8584a).rotateX(PI / 2).translate(0, -6, 0)]))); },
      },
      {
        title: '② 뿅망치',
        text: '커다란 장난감 뿅망치 (분홍 머리 · 노란 주름 · 줄무늬 손잡이). 맞으면 "뿅!" 소리와 별이 튄다.',
        build(g) {
          const head = merge([
            cyl(0.85, 0.85, 1.0, 0, 0, 0, 0xff8fb1, 18), cyl(0.95, 0.95, 0.22, 0, 0.6, 0, 0xffd23f, 18), cyl(0.95, 0.95, 0.22, 0, -0.6, 0, 0xffd23f, 18),
            cyl(0.7, 0.7, 0.1, 0, 0.75, 0, 0xffffff, 18), cyl(0.7, 0.7, 0.1, 0, -0.75, 0, 0xffffff, 18),
          ]).rotateZ(PI / 2).translate(0, -6, 0); // 머리를 옆으로 눕혀 휘두르는 쪽으로 친다
          return pendulum(g, mesh(merge([stripes(0.13, 5.2, 10, 0xffd23f, 0x6fc1ff).translate(0, -2.6, 0), head])), 0xffc531);
        },
      },
      {
        title: '③ 통통 공',
        text: '굵은 밧줄에 매달린 커다란 줄무늬 공. 둥글어서 덜 무섭고, 맞으면 멀리 "통" 밀려난다.',
        build(g) {
          const parts = [cyl(0.07, 0.07, 5.2, 0, -2.6, 0, 0xd8b98a, 6)];
          for (let i = 0; i < 6; i++) parts.push(paint(new THREE.SphereGeometry(1.0, 18, 14, i * PI / 3, PI / 3).translate(0, -6.1, 0), i % 2 ? 0xffffff : 0x6fc1ff));
          return pendulum(g, mesh(merge(parts)), 0x6f7fb8);
        },
      },
    ],
  },
];

// 꽝 발판 3 × 3 (가운데 4번이 꽝 역할) · qmark: 물음표 무늬 · jelly: 둥근 젤리
function tileGrid(color, qmark = false, jelly = false) {
  const tiles = [];
  for (let i = 0; i < 9; i++) {
    const x = (i % 3 - 1) * 4;
    const z = (Math.floor(i / 3) - 1) * 4;
    const geo = jelly ? paint(new THREE.CapsuleGeometry(0.6, 2.4, 4, 12).rotateZ(PI / 2).scale(1, 0.55, 2.7), color(i)) : paint(new THREE.BoxGeometry(3.85, 0.4, 3.85), color(i));
    const mat = jelly ? toon(0xffffff, { vertexColors: true, transparent: true, opacity: 0.88 }) : VC;
    const m = mesh(geo, mat, 0.015);
    m.position.set(x, jelly ? 0.1 : -0.2, z);
    m.userData.x = x;
    if (qmark) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-PI / 2), basic(0xffffff, { map: qTex(), transparent: true }));
      q.position.y = 0.21;
      m.add(q);
    }
    tiles.push(m);
  }
  return tiles;
}
const canvasTex = (draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; draw(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
let qT = null;
const qTex = () => (qT ??= canvasTex((c) => { c.font = 'bold 100px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e8a33a'; c.fillText('?', 64, 70); }));
const crackTex = () => canvasTex((c) => {
  c.strokeStyle = '#4a3525'; c.lineWidth = 4; c.lineCap = 'round';
  for (const [a, b] of [[[64, 64], [20, 30]], [[64, 64], [110, 40]], [[64, 64], [40, 115]], [[64, 64], [100, 100]], [[30, 40], [10, 70]]]) { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }
});

// 흔들 망치·공 공통: 양옆 기둥 + 가로대에 매달려 좌우로 흔들 (게임과 같은 폭·빠르기)
function pendulum(g, head, frameColor = 0x8c6a4f) {
  const Y = 6.8;
  g.add(mesh(merge([box(0.35, Y + 0.4, 0.35, -W - 0.2, (Y + 0.4) / 2, 0, frameColor), box(0.35, Y + 0.4, 0.35, W + 0.2, (Y + 0.4) / 2, 0, frameColor), box(W * 2 + 0.8, 0.35, 0.35, 0, Y + 0.2, 0, frameColor)])));
  const pivot = new THREE.Group();
  pivot.position.y = Y;
  pivot.add(head);
  g.add(pivot);
  return (t) => { pivot.rotation.z = Math.asin(4.8 * Math.sin(1.7 * t) / 6); };
}

// ── 화면 ──
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.setScissorTest(true);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#dff0f8');
scene.add(new THREE.HemisphereLight(0xfff6ec, 0x9cc98a, 0.55));
const GAP = 40; // 칸마다 멀리 떨어뜨려 놓고 칸마다 카메라를 따로 둔다
const grid = document.getElementById('grid');
const cells = [];
ROWS.forEach((row, r) => row.items.forEach((it, c) => {
  const g = new THREE.Group();
  g.position.set(c * GAP, 0, r * GAP);
  scene.add(g);
  // 길 한 토막 (바닥 · 양옆 노란 난간). 꽝 발판 줄은 바닥 대신 물이 보이게
  if (row.name !== '꽝 발판') g.add(mesh(box(W * 2, 0.5, 14, 0, -0.25, 0, r === 0 ? 0xb5c9ef : 0xf0b9b0), VC, 0.005));
  else { const water = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-PI / 2), basic(0x7fc8e8)); water.position.y = -4; g.add(water); }
  for (const k of [-1, 1]) g.add(mesh(box(0.3, 0.7, 14, k * (W + 0.15), 0.35, 0, 0xffc531), VC, 0.01));
  const update = it.build(g);
  // 크기를 가늠하게 주민 하나 (막대·망치가 지나가는 자리 옆)
  const v = createVillager(PRESETS[(r + c) % 2 ? 'girl' : 'boy'], { texScale: 0.5, hairSegs: 240 });
  v.root.position.set(row.name === '꽝 발판' ? -4 : 4.2, 0, 5.4); // 막대가 도는 원(5.7m)·망치 길 밖에 세운다
  v.root.rotation.y = PI;
  v.root.scale.setScalar(1.7); // 게임 캐릭터 크기 (character.js SCALE)
  g.add(v.root);
  const sun = new THREE.DirectionalLight(0xfff3dc, 0.85);
  sun.position.set(c * GAP - 6, 14, r * GAP + 8);
  sun.target.position.set(c * GAP, 0, r * GAP);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
  scene.add(sun, sun.target);
  // 게임처럼 뒤에서 내려다보기 (조금 더 가까이)
  const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 80);
  cam.position.set(c * GAP, 11, r * GAP + 13);
  cam.lookAt(c * GAP, 0.8, r * GAP);
  const el = document.createElement('div');
  el.className = `cell${it.now ? ' now' : ''}`;
  el.innerHTML = `<h2>${row.name} · ${it.title}</h2><p>${it.text}</p>`;
  grid.appendChild(el);
  cells.push({ update, v, cam });
}));

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  for (const c of cells) { c.cam.aspect = (innerWidth / 3) / (innerHeight / 3); c.cam.updateProjectionMatrix(); }
}
addEventListener('resize', resize);
resize();

let speed = 1, paused = false, t = 0;
for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => { speed = +b.dataset.speed; document.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('on', x === b)); };
const pauseBtn = document.getElementById('pause');
pauseBtn.onclick = () => { paused = !paused; pauseBtn.classList.toggle('on', paused); pauseBtn.textContent = paused ? '이어 보기' : '멈춤'; };
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = paused ? 0 : Math.min(clock.getDelta(), 0.05) * speed;
  if (paused) clock.getDelta();
  t += dt;
  const Wd = innerWidth, H = innerHeight;
  cells.forEach((c, i) => {
    c.update(t);
    syncToon(c.v.root, true, 0.65);
    if (dt > 0) c.v.update(t, dt);
    const cw = Wd / 3, ch = H / 3;
    const x = (i % 3) * cw, y = H - (Math.floor(i / 3) + 1) * ch;
    renderer.setViewport(x, y, cw, ch);
    renderer.setScissor(x, y, cw, ch);
    renderer.render(scene, c.cam);
  });
});
window.obstacleSamples = { cells };
