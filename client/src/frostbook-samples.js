// 나무 마법책(빙결술사 2차 무기) 디자인 시안: 칸마다 주민이 왼손에 다른 마법책을 펼쳐 들고 빙글 돈다 (고른 것을 equipment.js 로 옮긴다)
// 책은 손이 어떻게 돌아가든 늘 몸 앞에서 펼친 면이 얼굴 쪽을 보게 세운다 (매 장면 몸 방향에 맞춤). 화면: /frostbook.html
// 시안 책·자세는 이 화면에서만 EQUIPMENT·ACTIONS 에 잠깐 끼워 넣는다 (게임 표는 건드리지 않음)
import * as THREE from 'three';
import { createVillager, PRESETS } from './villager/villager.js';
import { ACTIONS } from './villager/actions.js';
import { EQUIPMENT } from './villager/equipment.js';
import { syncToon } from './villager/toon.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
const basic = (color, opacity = 1, o = {}) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, ...o });
function part(geo, material, parent, name, [x, y, z] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  m.castShadow = true;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const anim = []; // 매 장면 부르는 움직임 (책장 넘기기·떠다니는 얼음 등)

// ── 서리 마법진 그림 (책장 위에 빛난다): 두 겹 원 + 여섯 갈래 눈꽃 + 작은 룬 점 ──
function runeTex(color = '#7fd4ff') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.translate(128, 128);
  x.strokeStyle = color;
  x.fillStyle = color;
  x.lineCap = 'round';
  x.shadowColor = color;
  x.shadowBlur = 10;
  x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 112, 0, PI * 2); x.stroke();
  x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 92, 0, PI * 2); x.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; x.beginPath(); x.arc(Math.cos(a) * 102, Math.sin(a) * 102, 4, 0, PI * 2); x.fill(); }
  x.lineWidth = 8;
  for (let i = 0; i < 6; i++) { // 눈꽃 여섯 갈래와 곁가지
    x.save(); x.rotate((i / 6) * PI * 2);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -76); x.stroke();
    x.lineWidth = 6;
    for (const [y, l] of [[-34, 20], [-56, 15]]) { x.beginPath(); x.moveTo(0, y); x.lineTo(l, y - l); x.moveTo(0, y); x.lineTo(-l, y - l); x.stroke(); }
    x.restore();
  }
  x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * PI * 2 + PI / 6; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 22, Math.sin(a) * 22); } x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 책장 글씨 (가는 줄들): 마법진 둘레에 흐리게
function textTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#f4f1e6'; x.fillRect(0, 0, 128, 160);
  x.fillStyle = 'rgba(70,90,130,0.35)';
  for (let y = 14; y < 150; y += 9) { const w = 70 + Math.sin(y * 1.7) * 20; x.fillRect(16, y, w, 3); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ── 펼친 책 ── 책등이 Z 줄(책 위쪽이 +Z), 두 쪽이 ±X 로 펼쳐지고 책장 면이 +Y
//  w·h: 한 쪽 너비·높이 · t: 표지 두께 · pt: 책장 묶음 두께 · open: 쪽이 책등에서 들린 각
function openBook(g, { w = 0.1, h = 0.14, t = 0.008, pt = 0.014, open = 0.16, cover = '#2d4a86', page = '#f4f1e6', coverMat = null, rune = '#7fd4ff', flip = 2.6 } = {}) {
  const CM = coverMat ?? mat(cover, { roughness: 0.6 });
  const PM = new THREE.MeshStandardMaterial({ color: page, roughness: 0.9, map: textTex() });
  const halves = [];
  for (const k of [-1, 1]) {
    const half = new THREE.Group();
    half.rotation.z = k * open;
    g.add(half);
    part(new THREE.BoxGeometry(w, t, h), CM, half, '표지', [k * w / 2, -t / 2, 0]);
    part(new THREE.BoxGeometry(w - 0.006, pt, h - 0.012), PM, half, '책장', [k * (w / 2 - 0.002), pt / 2, 0]);
    halves.push(half);
  }
  const R = (t + pt) / 2 + 0.002;
  part(new THREE.CylinderGeometry(R, R, h, 14, 1, false, PI / 2, PI).rotateX(PI / 2), CM, g, '책등', [0, pt / 2 - R + 0.004, 0]);
  // 바람에 넘어가는 책장 한 장: 책등에서 오른쪽 → 왼쪽으로 넘어갔다가 다시 (휘어 보이게 가운데를 살짝 들어 올림)
  const pivot = new THREE.Group();
  pivot.position.y = pt;
  g.add(pivot);
  const geo = new THREE.PlaneGeometry(w - 0.01, h - 0.016, 8, 1).rotateX(-PI / 2).translate((w - 0.01) / 2, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) / (w - 0.01); pos.setY(i, Math.sin(PI * u) * 0.012); }
  geo.computeVertexNormals();
  const leaf = part(geo, new THREE.MeshStandardMaterial({ color: page, roughness: 0.9, side: THREE.DoubleSide }), pivot, '넘어가는책장');
  leaf.castShadow = false;
  anim.push((tt) => {
    const ph = (tt % flip) / flip;
    const u = ph < 0.55 ? THREE.MathUtils.smootherstep(ph, 0.05, 0.5) : 1 - THREE.MathUtils.smootherstep(ph, 0.6, 0.98);
    pivot.rotation.z = open + (PI - 2 * open) * u;
  });
  // 서리 마법진 (왼쪽 책장 위, 숨 쉬듯 밝아졌다 흐려지며 천천히 돈다)
  const rm = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, w * 0.8).rotateX(-PI / 2), basic('#ffffff', 0.95, { map: runeTex(rune), depthWrite: false }));
  rm.position.set(-w / 2, pt + 0.0015, 0); // 왼쪽 책장 (넘어가는 책장은 오른쪽에 누워 있는 때가 많아서)
  halves[0].add(rm);
  anim.push((tt) => { rm.rotation.y = tt * 0.6; rm.material.opacity = 0.75 + 0.25 * Math.sin(tt * 2.4); });
  return { halves, CM, w, h, t, pt, open };
}
// 쪽 바깥 모서리 자리 (표지 아랫면 기준): k 쪽, sz 위(+1)/아래(-1)
const cornerOf = (B, k, sz) => [k * B.w, -B.t / 2, sz * B.h / 2];

// 얼음 결정 (길쭉한 팔면체, 반투명 하늘빛)
const ICE = () => new THREE.MeshStandardMaterial({ color: '#bfe9ff', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85, emissive: '#5fb8ff', emissiveIntensity: 0.45 });
function crystal(parent, [x, y, z], s = 1, name = '얼음결정') {
  const m = part(new THREE.OctahedronGeometry(0.018 * s, 0).scale(0.6, 1.5, 0.6), ICE(), parent, name, [x, y, z]);
  m.castShadow = false;
  return m;
}
// 눈송이 (여섯 갈래 얇은 막대): 책 위로 떠올랐다 사라진다
function snowflakes(parent, n, { y0 = 0.02, rise = 0.09, spread = 0.07, size = 0.014, color = '#8fd0ff', fall = false } = {}) {
  const geo = new THREE.BoxGeometry(size, size * 0.18, size * 0.18);
  const M = basic(color, 0.95);
  for (let i = 0; i < n; i++) {
    const f = new THREE.Group();
    for (let j = 0; j < 3; j++) { const b = new THREE.Mesh(geo, M); b.rotation.z = (j / 3) * PI; f.add(b); }
    parent.add(f);
    const ph = i / n, a = i * 2.4, r = spread * (0.4 + 0.6 * ((i * 0.37) % 1));
    anim.push((t) => {
      const u = (t * 0.45 + ph) % 1;
      f.position.set(Math.cos(a) * r + Math.sin(t + i) * 0.006, fall ? y0 + rise * (1 - u) : y0 + rise * u, Math.sin(a) * r);
      f.rotation.set(t * 1.3 + i, t * 0.9, i);
      f.scale.setScalar(Math.sin(PI * u) * 1.1 + 0.05);
    });
  }
}
// 고드름 (아래로 뾰족)
function icicle(parent, [x, y, z], l = 0.025) {
  const m = part(new THREE.ConeGeometry(0.005, l, 6).rotateX(PI), ICE(), parent, '고드름', [x, y - l / 2, z]);
  m.castShadow = false;
  return m;
}

// ── 시안들 ── 모두 손 자리(원점) 위에 책을 얹는다. 책 아랫면이 원점보다 조금 위
// 가: 서리 가죽책 — 짙은 남색 가죽 표지, 하얀 서리가 낀 네 모서리, 표지에 눈꽃 무늬. 마법진 위로 눈송이가 피어오른다
function bookA() {
  const g = new THREE.Group();
  const B = openBook(g, { cover: '#2d4a86', rune: '#3fa8f0' });
  const FROST = mat('#d6f0ff', { roughness: 0.35, emissive: '#7fc8ff', emissiveIntensity: 0.25 });
  for (const k of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, y, z] = cornerOf(B, k, sz);
    const c = part(new THREE.BoxGeometry(0.026, B.t + 0.003, 0.026).rotateY(PI / 4), FROST, B.halves[(k + 1) / 2], '서리모서리', [x - k * 0.004, y, z - sz * 0.004]);
    c.scale.set(1, 1, 1);
  }
  for (const k of [-1, 1]) { // 표지 아랫면 눈꽃 무늬 (들고 있을 때 옆·아래에서 보인다)
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.06).rotateX(PI / 2), basic('#cfeeff', 0.9, { map: runeTex('#cfeeff'), depthWrite: false }));
    s.position.set(k * B.w / 2, -B.t - 0.0008, 0);
    B.halves[(k + 1) / 2].add(s);
  }
  snowflakes(g, 6, { y0: B.pt + 0.01, rise: 0.08 });
  return g;
}
// 나: 얼음판 표지 — 표지가 반투명한 얼음판, 책등 위에 육각 얼음 보석. 펼친 책 위로 얼음 결정이 둥실 떠서 돈다
function bookB() {
  const g = new THREE.Group();
  const icy = new THREE.MeshStandardMaterial({ color: '#9fd6ff', roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.82, emissive: '#3c8fe0', emissiveIntensity: 0.35 });
  const B = openBook(g, { coverMat: icy, t: 0.011, page: '#eaf6ff', rune: '#3a9fe8' });
  part(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 6).rotateX(PI / 2), ICE(), g, '육각보석', [0, -0.004, B.h / 2 + 0.002]);
  for (const k of [-1, 1]) part(new THREE.BoxGeometry(B.w, 0.003, 0.006), mat('#dff3ff', { roughness: 0.3 }), B.halves[(k + 1) / 2], '얼음테', [k * B.w / 2, -B.t - 0.001, B.h / 2 - 0.004]);
  const c = crystal(g, [0, 0.07, 0], 1.6, '떠있는결정');
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0018, 6, 40).rotateX(PI / 2), basic('#9fe0ff', 0.7, { blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(ring);
  anim.push((t) => { c.position.y = 0.07 + Math.sin(t * 2) * 0.008; c.rotation.y = t * 1.6; ring.position.y = c.position.y - 0.022; ring.scale.setScalar(1 + Math.sin(t * 2) * 0.08); });
  snowflakes(g, 4, { y0: B.pt + 0.01, rise: 0.06, spread: 0.05 });
  return g;
}
// 다: 은장식 고서 — 두껍고 오래된 청록 가죽 책, 은빛 서리 금속 모서리와 걸쇠 띠, 책갈피 끈 두 가닥. 얼음 조각 셋이 책 둘레를 돈다
function bookC() {
  const g = new THREE.Group();
  const B = openBook(g, { cover: '#1f5560', t: 0.011, pt: 0.022, rune: '#2fb6d8', flip: 3.2 });
  const SILVER = mat('#d8e6ee', { roughness: 0.25, metalness: 0.7 });
  for (const k of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, y, z] = cornerOf(B, k, sz);
    part(new THREE.BoxGeometry(0.022, B.t + 0.004, 0.022), SILVER, B.halves[(k + 1) / 2], '은모서리', [x - k * 0.008, y, z - sz * 0.008]);
  }
  part(new THREE.BoxGeometry(0.03, 0.004, 0.018), SILVER, B.halves[0], '걸쇠', [-B.w - 0.012, -B.t / 2, 0]); // 풀어 둔 걸쇠 띠가 왼쪽 쪽 밖으로
  part(new THREE.BoxGeometry(0.028, 0.002, 0.012), mat('#2a3c48'), B.halves[0], '걸쇠띠', [-B.w + 0.004, -B.t / 2, 0]);
  for (const [x, c] of [[0.012, '#4fb4e8'], [-0.016, '#e8f4ff']]) part(new THREE.BoxGeometry(0.006, 0.0015, 0.05), mat(c), g, '책갈피', [x, B.pt * 0.6, -B.h / 2 - 0.022]);
  const orbit = new THREE.Group();
  orbit.position.y = 0.04;
  g.add(orbit);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; crystal(orbit, [Math.cos(a) * 0.085, 0, Math.sin(a) * 0.085], 0.9, '도는조각'); }
  anim.push((t) => { orbit.rotation.y = t * 1.1; orbit.position.y = 0.04 + Math.sin(t * 1.7) * 0.006; for (const m of orbit.children) m.rotation.y = t * 3; });
  return g;
}
// 라: 눈모자 책 — 하늘색 표지 위 가장자리에 눈이 소복이 쌓이고, 아래 가장자리에 고드름이 달렸다. 눈송이가 살살 내려온다 (귀여운 쪽)
function bookD() {
  const g = new THREE.Group();
  const B = openBook(g, { cover: '#8ec9ff', page: '#fff8ea', rune: '#3f98ee' });
  const SNOW = mat('#ffffff', { roughness: 0.85 });
  for (const k of [-1, 1]) {
    const half = B.halves[(k + 1) / 2];
    for (let i = 0; i < 5; i++) { // 위 가장자리 눈 (동글동글 이어진 눈덩이)
      const x = k * (0.01 + i * 0.02);
      part(new THREE.SphereGeometry(0.011 + (i % 2) * 0.003, 10, 8).scale(1, 0.6, 0.8), SNOW, half, '눈', [x, B.pt + 0.003, B.h / 2 - 0.004]);
    }
    for (let i = 0; i < 4; i++) icicle(half, [k * (0.016 + i * 0.024), -B.t, -B.h / 2 + 0.004], 0.018 + (i % 2) * 0.01);
  }
  part(new THREE.SphereGeometry(0.012, 10, 8).scale(1, 0.7, 1), SNOW, g, '책등눈', [0, B.pt * 0.4, B.h / 2]);
  snowflakes(g, 6, { y0: B.pt + 0.01, rise: 0.11, spread: 0.08, fall: true });
  return g;
}
// 마: 떠다니는 책 — 손바닥 위에 닿지 않고 둥실 떠서 살랑 흔들리고, 아래에 서리 고리가 돈다. 책장이 빨리 넘어간다
function bookE() {
  const g = new THREE.Group();
  const float = new THREE.Group();
  g.add(float);
  const B = openBook(float, { cover: '#3b3f9a', rune: '#5a78f0', flip: 1.3 });
  for (const k of [-1, 1]) part(new THREE.BoxGeometry(B.w - 0.01, 0.002, 0.004), mat('#cfd8ff', { metalness: 0.5, roughness: 0.3 }), B.halves[(k + 1) / 2], '금테', [k * B.w / 2, -B.t - 0.001, 0]);
  const rings = [0.07, 0.05].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0022, 6, 48).rotateX(PI / 2), basic(i ? '#e8f4ff' : '#8fc4ff', 0.75, { blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(m);
    return m;
  });
  anim.push((t) => {
    float.position.y = 0.035 + Math.sin(t * 2.2) * 0.008;
    float.rotation.set(Math.sin(t * 1.3) * 0.06, 0, Math.sin(t * 1.7) * 0.05);
    rings.forEach((m, i) => { m.position.y = 0.005 + i * 0.006; m.rotation.y = (i ? -1 : 1) * t * 1.5; m.scale.setScalar(1 + Math.sin(t * 2.2 + i) * 0.05); });
  });
  snowflakes(float, 4, { y0: B.pt + 0.01, rise: 0.07 });
  return g;
}
// 바: 참나무·깃털 책 — 만드는 재료 그대로: 참나무 판 표지에 파란 얼음 결이 빛나고, 늑대 털 책등, 부엉이 깃털 책갈피가 위로 삐죽
function bookF() {
  const g = new THREE.Group();
  const B = openBook(g, { cover: '#8a5a33', rune: '#3aa6ec', t: 0.01 });
  const VEIN = basic('#6fd0ff', 0.95);
  for (const k of [-1, 1]) {
    const half = B.halves[(k + 1) / 2];
    for (let i = 0; i < 3; i++) { // 표지 아랫면 얼음 결 (가는 빛줄)
      const v = part(new THREE.BoxGeometry(0.003, 0.001, B.h * (0.5 + i * 0.12)), VEIN, half, '얼음결', [k * (0.022 + i * 0.026), -B.t - 0.0006, 0]);
      v.rotation.y = (i - 1) * 0.25 * k;
      v.castShadow = false;
    }
  }
  const FUR = mat('#9a9aa2', { roughness: 1 });
  for (let i = 0; i < 6; i++) part(new THREE.SphereGeometry(0.009, 8, 6), FUR, g, '늑대털', [Math.sin(i * 2.1) * 0.003, -B.t - 0.004, -B.h / 2 + 0.012 + i * (B.h - 0.024) / 5]);
  // 부엉이 깃털 책갈피: 책장 사이에서 위(+Z)로 삐죽, 끝이 흔들린다
  const fe = new THREE.Group();
  fe.position.set(0.004, B.pt, B.h / 2 - 0.01);
  g.add(fe);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.quadraticCurveTo(0.014, 0.03, 0, 0.07); shape.quadraticCurveTo(-0.012, 0.03, 0, 0);
  const vane = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), new THREE.MeshStandardMaterial({ color: '#e9e4da', roughness: 0.9, side: THREE.DoubleSide }));
  vane.rotation.x = -PI / 2 + 0.5;
  fe.add(vane);
  const tip = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), new THREE.MeshStandardMaterial({ color: '#8a7a68', roughness: 0.9, side: THREE.DoubleSide }));
  tip.scale.set(0.6, 0.35, 1);
  tip.position.set(0, 0.045, 0.0005); // 깃털 끝의 짙은 무늬
  vane.add(tip);
  anim.push((t) => { fe.rotation.z = Math.sin(t * 3) * 0.12; });
  snowflakes(g, 4, { y0: B.pt + 0.01, rise: 0.07, spread: 0.06 });
  return g;
}

// 손에 드는 꼴: 손 자리(원점)에 책을 얹고, 책은 매 장면 몸 방향에 맞춰 세운다 (TILT: 펼친 면이 위·얼굴 쪽)
const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0, 0));
function holdBook(make) {
  return () => {
    const holder = new THREE.Group();
    const book = make();
    book.position.set(0, 0.012, 0.02);
    holder.add(book);
    holder.userData.sampleBook = true; // userData.book 은 게임 마법책 자리라 (equipment.js 가 움직임을 부른다) 다른 이름으로
    holder.traverse((m) => { if (m.isMesh && m.userData.outlineWidth == null) m.userData.outlineWidth = 0.003; });
    return holder;
  };
}
const SAMPLES = [
  { id: 'b_a', make: bookA, title: '가. 서리 가죽책', text: '짙은 남색 가죽 표지에 하얀 서리가 낀 네 모서리, 표지 바깥에 눈꽃 무늬. 마법진 위로 눈송이가 피어오른다. 가장 "마법책"다운 쪽' },
  { id: 'b_b', make: bookB, title: '나. 얼음판 표지', text: '표지가 반투명한 얼음판, 책등 끝에 육각 얼음 보석. 펼친 책 위에 얼음 결정이 둥실 떠서 돌고 아래에 빛 고리' },
  { id: 'b_c', make: bookC, title: '다. 은장식 고서', text: '두껍고 오래된 청록 가죽 책에 은빛 금속 모서리·풀어 둔 걸쇠, 책갈피 끈 두 가닥. 얼음 조각 셋이 책 둘레를 돈다' },
  { id: 'b_d', make: bookD, title: '라. 눈모자 책', text: '하늘색 표지 위 가장자리에 눈이 소복이, 아래 가장자리에 고드름. 눈송이가 살살 내려온다. 귀여운 쪽' },
  { id: 'b_e', make: bookE, title: '마. 떠다니는 책', text: '손바닥 위에 닿지 않고 둥실 떠서 살랑 흔들리고, 아래에 서리 고리 두 개가 돈다. 책장이 빠르게 넘어간다' },
  { id: 'b_f', make: bookF, title: '바. 참나무·깃털 책', text: '만드는 재료 그대로: 참나무 판 표지에 파란 얼음 결이 빛나고, 늑대 털 책등, 부엉이 깃털 책갈피가 위로 삐죽' },
];
for (const s of SAMPLES) EQUIPMENT[s.id] = { label: s.title, left: holdBook(s.make), carry: [0, 0] };
// 책 들기 자세 (시안용): 왼팔을 몸 앞으로 굽혀 손바닥 위에 책을 받친다
ACTIONS.bookIdle = (t, P) => {
  ACTIONS.idle(t, P);
  P['shoulderL.rx'] = -0.12;
  P['shoulderL.rz'] = 0.3;
  P['elbowL.rx'] = -1.35;
};

// ── 화면 (flamestaff-samples.js 와 같은 짜임) ──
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
scene.background = new THREE.Color('#e8f1f8');
scene.add(new THREE.HemisphereLight(0xf0f6ff, 0xdfe8f0, 0.9));
const fill = new THREE.DirectionalLight(0xd8ecff, 0.6);
fill.position.set(2.2, 0.9, 1.6);
scene.add(fill);

const GAP = 4;
const grid = document.getElementById('grid');
const params = new URLSearchParams(location.search);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const cells = SAMPLES.map((s, i) => {
  const x = i * GAP;
  const spot = new THREE.Group();
  spot.position.x = x;
  spot.rotation.y = -0.5;
  scene.add(spot);
  const v = createVillager(PRESETS[i % 2 ? 'girl' : 'boy'], { texScale: 0.5, hairSegs: 240 });
  spot.add(v.root);
  v.equip(s.id);
  v.setAction('bookIdle');
  let holder = null;
  v.root.traverse((o) => { if (o.userData.sampleBook) holder = o; });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GAP, 4).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#d5e3ee', roughness: 1 }));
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
  cam.position.set(x + 0.5, 0.8, 4.6); // 주민은 칸 왼쪽, 오른쪽은 확대 화면 자리
  cam.lookAt(x + 0.5, 0.64, 0); // 위쪽은 설명 글 자리

  const el = document.createElement('div');
  el.className = 'cell';
  el.innerHTML = `<h2>${s.title}</h2><p>${s.text}</p>`;
  grid.appendChild(el);
  // 확대 화면 (칸 오른쪽): 멀리 떨어진 곳에 같은 책을 하나 더 펼쳐 두고 비스듬히 내려다본다
  const show = new THREE.Group();
  show.position.set(x, 0, -30);
  const book = s.make();
  book.scale.setScalar(2);
  book.traverse((m) => { if (m.isMesh && m.userData.outlineWidth == null) m.userData.outlineWidth = 0.003; });
  show.add(book);
  scene.add(show);
  const close = new THREE.PerspectiveCamera(30, 1, 0.01, 5);
  close.position.set(x + 0.42, 0.5, -30 + 0.62); // 비스듬히 위에서: 표지 옆·장식도 보이게
  close.lookAt(x, 0.03, -30);
  return { s, v, spot, cam, close, show, holder };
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
    if (spin) c.spot.rotation.y += dt * 0.7;
    c.v.update(t, dt);
    // 책은 몸 방향에 맞춰 세운다: 손이 어떻게 돌아가 있든 펼친 면이 위·얼굴 쪽
    if (c.holder) {
      c.v.root.updateMatrixWorld(true);
      c.holder.parent.getWorldQuaternion(q1).invert();
      c.v.root.getWorldQuaternion(q2);
      c.holder.quaternion.copy(q1.multiply(q2).multiply(TILT));
    }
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
window.__fb = { cells, draw, setSpin: (v) => { spin = v; } }; // draw(초): 창이 숨어 있어도 한 장면 그리기
