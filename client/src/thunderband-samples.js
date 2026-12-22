// 전격 팔찌(전격술사 2차 무기) 디자인 시안: 칸마다 주민이 오른 손목에 다른 나무 팔찌를 차고, 팔찌에 전기가 흐른다
// 팔찌는 아래팔(팔꿈치 관절)에 끼워 손목 바로 위에 둔다. 확대 화면은 같은 팔찌를 따로 하나 더 놓고 비스듬히 내려다본다. 화면: /thunderband.html
// 시안 자세는 이 화면에서만 ACTIONS 에 잠깐 끼워 넣는다 (게임 표는 건드리지 않음)
import * as THREE from 'three';
import { createVillager, PRESETS } from './villager/villager.js';
import { ACTIONS } from './villager/actions.js';
import { syncToon } from './villager/toon.js';

const PI = Math.PI;
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
// 밝은 바탕에서도 보이게 더하기 섞기(Additive) 대신 그냥 진한 색으로 칠한다
const glowMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
function part(geo, material, parent, name, [x, y, z] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  m.castShadow = true;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const noLine = (m) => { m.userData.noOutline = true; m.castShadow = false; return m; };
const anim = []; // 매 장면 부르는 움직임 (번개 다시 그리기·불빛 깜빡임)

// ── 나뭇결 그림: 밝은 바탕에 결 줄 ──
function grainTex(base = '#a8743f', line = 'rgba(70,40,15,0.35)') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 256, 64);
  x.strokeStyle = line;
  for (let i = 0; i < 9; i++) {
    x.lineWidth = 1 + (i % 3);
    x.beginPath();
    for (let u = 0; u <= 256; u += 8) x.lineTo(u, 6 + i * 6.5 + Math.sin(u * 0.04 + i) * 2.2);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
const wood = (base, o = {}) => mat('#c9b8a6', { map: grainTex(base), roughness: 0.75, ...o }); // 바탕색을 살짝 어둡게 곱해 밝은 조명에 하얗게 바래지 않게

// ── 전기 줄기: 두 점(또는 점 목록) 사이를 지그재그로, 일정 간격마다 모양을 새로 뽑는다 ──
// pts(): 줄기가 지나갈 점들 (매번 부름) · jag: 꺾임 크기 · r: 굵기 · every: 몇 초마다 새로 그릴지
const ARC_CORE = new THREE.MeshBasicMaterial({ color: '#fffbd0', transparent: true, opacity: 0.99, depthWrite: false }); // 투명으로 두어 그리는 차례(renderOrder)대로 빛 위에 심이 그려진다
function arc(parent, pts, { jag = 0.006, r = 0.0011, glow = '#ffb300', every = 0.07, seg = 6, on = () => true } = {}) {
  const core = noLine(new THREE.Mesh(new THREE.BufferGeometry(), ARC_CORE));
  const halo = noLine(new THREE.Mesh(new THREE.BufferGeometry(), glowMat(glow, 0.45)));
  core.renderOrder = 3; halo.renderOrder = 2;
  parent.add(halo, core);
  let next = 0;
  anim.push((t) => {
    const show = on(t);
    core.visible = halo.visible = show;
    if (!show || t < next) return;
    next = t + every * (0.7 + Math.random() * 0.6);
    const P = pts(t);
    const path = [];
    for (let i = 0; i < P.length - 1; i++) {
      for (let k = 0; k < seg; k++) {
        const u = k / seg;
        const p = P[i].clone().lerp(P[i + 1], u);
        if (k > 0) p.add(new THREE.Vector3((Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag));
        path.push(p);
      }
    }
    path.push(P[P.length - 1].clone());
    const curve = new THREE.CurvePath(); // 곧은 토막을 이어 뾰족하게 꺾인 번개 (둥글게 이으면 지렁이처럼 보였다)
    for (let i = 0; i < path.length - 1; i++) curve.add(new THREE.LineCurve3(path[i], path[i + 1]));
    core.geometry.dispose(); halo.geometry.dispose();
    core.geometry = new THREE.TubeGeometry(curve, path.length * 3, r, 4, false);
    halo.geometry = new THREE.TubeGeometry(curve, path.length * 3, r * 2.2, 5, false);
  });
  return core;
}
// 고리 둘레 점들: 반지름 R, 높이 y, 각 a0 에서 a1 까지
const ringPts = (R, y, a0, a1, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R); });
// 둥근 빛 (늘 카메라를 보는 그림): 불꽃 튀는 자리·보석 빛
let glowTex = null;
function glowSprite(color, size) {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false }));
  s.scale.setScalar(size);
  s.renderOrder = 4;
  return s;
}
// 튀는 불티: 고리 둘레에서 짧게 번쩍이며 바깥으로 튄다
function sparks(parent, R, n = 4, color = '#ffd21a') {
  const list = Array.from({ length: n }, () => { const s = glowSprite(color, 0.01); parent.add(s); return { s, t0: Math.random(), a: 0, y: 0 }; });
  anim.push((t) => {
    for (const p of list) {
      const u = ((t * 2.5 + p.t0) % 1);
      if (u < 0.03) { p.a = Math.random() * PI * 2; p.y = (Math.random() - 0.5) * 0.012; }
      const d = R + u * 0.025;
      p.s.position.set(Math.cos(p.a) * d, p.y + u * 0.008, Math.sin(p.a) * d);
      p.s.material.opacity = u < 0.35 ? 1 - u / 0.35 : 0;
      p.s.scale.setScalar(0.012 * (1 - u));
    }
  });
}

// 모든 팔찌: 원점이 손목 축 가운데, 팔 길이 방향이 Y. 안지름은 팔 굵기(0.024) 보다 조금 크게
const R0 = 0.0265;

// 가. 매끈한 나무 고리 + 둘레를 감아 도는 번개 한 줄기
function bandA() {
  const g = new THREE.Group();
  part(new THREE.TorusGeometry(R0 + 0.003, 0.0045, 10, 40).rotateX(PI / 2), wood('#b07a43'), g, '나무고리');
  arc(g, (t) => { const a = t * 9; return ringPts(R0 + 0.006, 0, a, a + PI * 1.3, 8).map((p, i) => p.setY(Math.sin(i * 1.7 + t * 30) * 0.004)); }, { jag: 0.005 });
  sparks(g, R0 + 0.006, 3);
  return g;
}
// 나. 나무 구슬 팔찌: 구슬 사이를 불꽃이 차례로 건너뛴다
function bandB() {
  const g = new THREE.Group();
  const N = 11, W = wood('#9c6a3a');
  const beads = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * PI * 2;
    beads.push(part(new THREE.SphereGeometry(0.0062, 12, 10), W, g, '나무구슬', [Math.cos(a) * (R0 + 0.004), 0, Math.sin(a) * (R0 + 0.004)]));
  }
  const ARC = 3;
  for (let k = 0; k < ARC; k++) {
    arc(g, (t) => {
      const i = Math.floor(t * 7 + k * (N / ARC)) % N;
      return [beads[i].position.clone(), beads[(i + 1) % N].position.clone()];
    }, { jag: 0.004, seg: 6, every: 0.05 });
  }
  part(new THREE.TorusGeometry(R0 + 0.004, 0.0009, 6, 40).rotateX(PI / 2), mat('#5a3a20'), g, '끈');
  return g;
}
// 다. 넓은 나무 띠에 번개 홈을 한 바퀴 새기고, 노란 전기가 그 홈을 따라 흐른다
//  · 홈: 띠 둘레를 위아래로 꺾이며 한 바퀴 도는 번개 줄 (토막마다 제 재질)
//  · 흐름: 밝은 빛 덩이 둘이 홈을 따라 빙글 달린다 (지나간 자리는 꼬리처럼 천천히 어두워진다)
//  · 가끔 홈에서 짧은 노란 번개가 튀어 오르고 불티가 튄다
function bandC() {
  const g = new THREE.Group();
  const H = 0.02, RB = R0 + 0.004;
  part(new THREE.CylinderGeometry(RB, RB, H, 48, 1, true), wood('#a46f3c', { side: THREE.DoubleSide }), g, '나무띠');
  for (const y of [-H / 2, H / 2]) part(new THREE.TorusGeometry(RB, 0.0018, 8, 48).rotateX(PI / 2), wood('#7d5130'), g, '테두리', [0, y, 0]);
  // 번개 줄 점들: 한 바퀴에 꺾임 18번, 위아래로 들쭉날쭉 (번개처럼 긴 토막·짧은 토막을 섞는다)
  const N = 18, pts = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * PI * 2 + (i % 2 ? 0.06 : -0.04);
    const y = (i % 2 ? 1 : -1) * (i % 3 === 0 ? 0.0035 : 0.0055);
    pts.push(new THREE.Vector3(Math.cos(a) * (RB + 0.0003), y, Math.sin(a) * (RB + 0.0003)));
  }
  pts[N] = pts[0].clone();
  const GROOVE = mat('#4a2c14', { roughness: 1 }); // 홈 바닥 (어두운 나무)
  const segs = [];
  for (let i = 0; i < N; i++) {
    const p1 = pts[i], p2 = pts[i + 1], len = p1.distanceTo(p2);
    const mid = p1.clone().lerp(p2, 0.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    const groove = noLine(new THREE.Mesh(new THREE.CylinderGeometry(0.0017, 0.0017, len + 0.002, 6), GROOVE));
    groove.position.copy(mid); groove.quaternion.copy(q);
    const m = new THREE.MeshBasicMaterial({ color: '#7a4a10', transparent: true, opacity: 0.99, depthWrite: false });
    const lit = noLine(new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, len + 0.0015, 6), m));
    lit.position.copy(mid).multiplyScalar((RB + 0.0013) / (RB + 0.0003)); lit.position.y = mid.y; lit.quaternion.copy(q);
    lit.renderOrder = 3;
    g.add(groove, lit);
    segs.push({ m, u: (i + 0.5) / N, mid: lit.position });
  }
  // 빛 덩이: 홈을 따라 도는 자리 (0~1). 둘레 거리로 밝기를 매긴다: 앞쪽은 날카롭게, 뒤쪽은 꼬리처럼 길게
  const DIM = new THREE.Color('#d98a0a'), HOT = new THREE.Color('#fff6b0'), MIDC = new THREE.Color('#ffc21a');
  const heads = [glowSprite('#ffd21a', 0.016), glowSprite('#ffd21a', 0.016)];
  heads.forEach((h) => g.add(h));
  const at = (u) => { const f = ((u % 1) + 1) % 1 * N, i = Math.floor(f); return pts[i].clone().lerp(pts[i + 1], f - i); };
  anim.push((t) => {
    const hs = [t * 0.55, t * 0.55 + 0.5];
    for (const sgm of segs) {
      let b = 0.3 + 0.12 * Math.sin(t * 40 + sgm.u * 30); // 늘 은은하게 노랗고 조금 지글거린다
      for (const h of hs) {
        const d = (((h - sgm.u) % 1) + 1) % 1; // 빛 덩이 뒤로 떨어진 거리
        b = Math.max(b, d < 0.03 ? 1 : Math.exp(-(d - 0.03) * 4.5)); // 꼬리를 길게
      }
      sgm.m.color.copy(DIM).lerp(MIDC, Math.min(1, b * 1.6)).lerp(HOT, Math.max(0, b - 0.6) / 0.4);
    }
    heads.forEach((h, k) => { const p = at(hs[k]); h.position.copy(p).multiplyScalar((RB + 0.002) / RB); h.position.y = p.y; h.scale.setScalar(0.016 * (0.85 + Math.random() * 0.3)); });
  });
  // 홈에서 튀어 오르는 짧은 노란 번개: 빛 덩이 자리에서 바깥으로
  for (let k = 0; k < 2; k++) {
    arc(g, (t) => { const p = at(t * 0.55 + k * 0.5 - 0.01); const out = p.clone().setY(0).normalize(); return [p.clone(), p.clone().addScaledVector(out, 0.007 + Math.random() * 0.006).add(new THREE.Vector3(0, (Math.random() - 0.5) * 0.012, 0))]; },
      { jag: 0.004, seg: 4, every: 0.05, r: 0.0008, on: (t) => Math.sin(t * 17 + k * 3) > 0.1 });
  }
  sparks(g, RB + 0.002, 4);
  return g;
}
// 라. 나무 고리 두 겹: 사이에서 전기가 위아래로 탁탁 튄다
function bandD() {
  const g = new THREE.Group();
  const W = wood('#b9864f');
  const GAP = 0.008;
  for (const y of [-GAP, GAP]) part(new THREE.TorusGeometry(R0 + 0.003, 0.0035, 10, 40).rotateX(PI / 2), W, g, '나무고리', [0, y, 0]);
  for (let k = 0; k < 4; k++) {
    arc(g, (t) => { const a = Math.floor(t * 6 + k * 7.3) * 2.4 + k; const r = R0 + 0.004; return [new THREE.Vector3(Math.cos(a) * r, -GAP + 0.003, Math.sin(a) * r), new THREE.Vector3(Math.cos(a + 0.25) * r, GAP - 0.003, Math.sin(a + 0.25) * r)]; },
      { jag: 0.005, seg: 5, every: 0.06, on: (t) => Math.sin(t * 13 + k * 2) > -0.2 });
  }
  return g;
}
// 마. 나무 고리에 구리줄을 칭칭 감고, 앞에 호박 보석: 보석이 깜빡이며 구리줄을 따라 불꽃이 달린다
function bandE() {
  const g = new THREE.Group();
  part(new THREE.TorusGeometry(R0 + 0.003, 0.0048, 10, 40).rotateX(PI / 2), wood('#8f5e33'), g, '나무고리');
  // 구리줄: 고리를 나선으로 감는다
  const coil = [];
  for (let i = 0; i <= 160; i++) { const u = i / 160, a = u * PI * 2, b = u * PI * 2 * 18; const rr = R0 + 0.003 + Math.cos(b) * 0.0052; coil.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(b) * 0.0052, Math.sin(a) * rr)); }
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil, true), 320, 0.0009, 5, true), mat('#c8743a', { metalness: 0.7, roughness: 0.35 }), g, '구리줄');
  const gem = part(new THREE.OctahedronGeometry(0.0075, 0).scale(1, 1.3, 0.7), new THREE.MeshStandardMaterial({ color: '#ffb830', emissive: '#ff9a10', emissiveIntensity: 0.6, roughness: 0.2, transparent: true, opacity: 0.92 }), g, '호박', [0, 0, R0 + 0.009]);
  const gl = glowSprite('#ffd060', 0.04); gl.position.copy(gem.position); g.add(gl);
  anim.push((t) => { const f = Math.random() < 0.15 ? 1.6 : 0.6 + 0.3 * Math.sin(t * 8); gem.material.emissiveIntensity = f; gl.material.opacity = f * 0.5; });
  arc(g, (t) => { const a = PI / 2 + Math.sin(t * 5) * 0.4; return ringPts(R0 + 0.009, 0, a, a + (Math.random() < 0.5 ? 1 : -1) * 1.4, 5); }, { jag: 0.006, glow: '#ff9a1a', every: 0.06 });
  return g;
}
// 바. 굵은 나무 고리 둘레를 작은 전기 구슬 셋이 돌고, 구슬끼리 번개로 이어진다
function bandF() {
  const g = new THREE.Group();
  part(new THREE.TorusGeometry(R0 + 0.004, 0.006, 12, 40).rotateX(PI / 2), wood('#a06c3b'), g, '나무고리');
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; part(new THREE.SphereGeometry(0.0025, 8, 6), mat('#e8d090'), g, '나무못', [Math.cos(a) * (R0 + 0.01), 0, Math.sin(a) * (R0 + 0.01)]); }
  const orbs = [0, 1, 2].map(() => { const o = new THREE.Group(); o.add(noLine(new THREE.Mesh(new THREE.SphereGeometry(0.0032, 10, 8), glowMat('#fff7a8')))); o.add(glowSprite('#ffc21a', 0.024)); g.add(o); return o; });
  const pos = (i, t) => { const a = t * 2.2 + (i / 3) * PI * 2; return new THREE.Vector3(Math.cos(a) * (R0 + 0.018), Math.sin(t * 3 + i * 2) * 0.006, Math.sin(a) * (R0 + 0.018)); };
  anim.push((t) => orbs.forEach((o, i) => o.position.copy(pos(i, t))));
  for (let i = 0; i < 3; i++) arc(g, (t) => [pos(i, t), pos((i + 1) % 3, t)], { jag: 0.008, seg: 8, every: 0.05 });
  return g;
}

const SAMPLES = [
  { make: bandA, title: '가. 번개 감긴 나무 고리', text: '매끈한 나무 고리 둘레를 노란 번개 한 줄기가 빙글빙글 감아 돈다. 가끔 노란 불티가 튄다. 가장 단순한 쪽' },
  { make: bandB, title: '나. 나무 구슬 팔찌', text: '동그란 나무 구슬을 끈에 꿴 팔찌. 구슬과 구슬 사이를 전기가 차례로 건너뛰며 둘레를 돈다' },
  { make: bandC, title: '다. 번개 새김 띠', text: '넓은 나무 띠에 번개 홈을 한 바퀴 새겼다. 노란 전기가 홈을 따라 빙글 흐르고, 지나간 자리는 꼬리처럼 천천히 식는다. 가끔 홈에서 노란 번개가 튄다' },
  { make: bandD, title: '라. 두 겹 고리', text: '나무 고리 두 개를 겹쳐 차고, 그 사이에서 전기가 위아래로 탁탁 튄다. 가장 "찌릿"한 쪽' },
  { make: bandE, title: '마. 구리줄 · 호박 보석', text: '나무 고리에 구리줄을 칭칭 감고 앞에 호박 보석. 보석이 깜빡이고 구리줄을 따라 노란 불꽃이 달린다' },
  { make: bandF, title: '바. 전기 구슬 셋', text: '굵은 나무 고리 둘레를 작은 전기 구슬 셋이 돌고, 구슬끼리 번개로 이어진다. 화려한 쪽' },
];

// 팔찌 차는 자세 (시안용): 오른팔을 앞으로 들어 아래팔이 비스듬히 서게 (손목 팔찌가 잘 보이게)
ACTIONS.bandIdle = (t, P) => {
  ACTIONS.idle(t, P);
  P['shoulderR.rx'] = -0.5;
  P['shoulderR.rz'] = -0.15;
  P['elbowR.rx'] = -1.25;
  P['handR.rx'] = -0.3;
};

// ── 화면 (frostbook-samples.js 와 같은 짜임) ──
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eef0f6');
scene.add(new THREE.HemisphereLight(0xfff8ee, 0xe2e4ec, 0.9));
const fill = new THREE.DirectionalLight(0xfff0d8, 0.6);
fill.position.set(2.2, 0.9, 1.6);
scene.add(fill);

const GAP = 4;
const grid = document.getElementById('grid');
const params = new URLSearchParams(location.search);
const cells = SAMPLES.map((s, i) => {
  const x = i * GAP;
  const spot = new THREE.Group();
  spot.position.x = x;
  spot.rotation.y = 0.5;
  scene.add(spot);
  const v = createVillager(PRESETS[i % 2 ? 'girl' : 'boy'], { texScale: 0.5, hairSegs: 240 });
  spot.add(v.root);
  v.setAction('bandIdle');
  const band = s.make();
  band.position.y = -0.062; // 팔꿈치에서 손목 쪽으로 (손은 -0.078)
  band.traverse((m) => { if (m.isMesh && m.userData.outlineWidth == null) m.userData.outlineWidth = 0.002; });
  v.rig.elbowR.add(band);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GAP, 4).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#dcdfe8', roughness: 1 }));
  floor.position.set(x, 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(x - 1.2, 2.6, 2.2);
  key.target.position.set(x, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.006;
  scene.add(key, key.target);

  const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
  cam.position.set(x + 0.5, 0.8, 4.6);
  cam.lookAt(x + 0.5, 0.64, 0); // 위쪽은 설명 글 자리

  const el = document.createElement('div');
  el.className = 'cell';
  el.innerHTML = `<h2>${s.title}</h2><p>${s.text}</p>`;
  grid.appendChild(el);
  // 확대 화면: 멀리 떨어진 곳에 같은 팔찌를 하나 더 (3배) 놓고 비스듬히 내려다본다
  const show = new THREE.Group();
  show.position.set(x, 0, -30);
  const big = s.make();
  big.scale.setScalar(3);
  big.rotation.x = 0.35;
  big.traverse((m) => { if (m.isMesh && m.userData.outlineWidth == null) m.userData.outlineWidth = 0.0025; });
  show.add(big);
  scene.add(show);
  const close = new THREE.PerspectiveCamera(30, 1, 0.01, 5);
  close.position.set(x + 0.2, 0.26, -30 + 0.42);
  close.lookAt(x, 0, -30);
  return { s, v, spot, cam, close, show };
});

let cols = 3, rows = 2;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  cols = w < h ? 2 : 3;
  rows = Math.ceil(cells.length / cols);
  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
  for (const c of cells) { c.cam.aspect = w / cols / (h / rows); c.cam.updateProjectionMatrix(); }
}
addEventListener('resize', resize);
resize();

let spin = !params.has('still');
const spinBtn = document.getElementById('spin');
spinBtn.classList.toggle('on', spin);
spinBtn.onclick = () => { spin = !spin; spinBtn.classList.toggle('on', spin); };

const clock = new THREE.Clock();
let t = 0;
function draw(dt) {
  t += dt;
  for (const f of anim) f(t);
  for (const c of cells) {
    if (spin) c.spot.rotation.y = 0.5 + Math.sin(t * 0.6) * 0.9; // 팔찌가 늘 보이게 앞쪽에서만 좌우로
    c.v.update(t, dt);
    syncToon(c.v.root, true);
    c.show.rotation.y = spin ? t * 0.6 : 0;
    syncToon(c.show, true);
  }
  renderer.shadowMap.needsUpdate = true;
  const W = innerWidth, H = innerHeight;
  cells.forEach((c, i) => {
    const cw = W / cols, ch = H / rows;
    const x = (i % cols) * cw, y = H - (Math.floor(i / cols) + 1) * ch;
    renderer.setViewport(x, y, cw, ch);
    renderer.setScissor(x, y, cw, ch);
    renderer.render(scene, c.cam);
    const s = Math.min(cw * 0.5, ch * 0.8);
    renderer.setViewport(x + cw - s - 6, y + 6, s, s);
    renderer.setScissor(x + cw - s - 6, y + 6, s, s);
    renderer.render(scene, c.close);
  });
}
renderer.setAnimationLoop(() => draw(Math.min(clock.getDelta(), 0.05)));
window.__tb = { cells, draw, setSpin: (v) => { spin = v; } }; // draw(초): 창이 숨어 있어도 한 장면 그리기
