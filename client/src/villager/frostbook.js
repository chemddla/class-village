// 서리 마법책 (빙결술사 2차 무기, 시안: frostbook-samples.js 바 '참나무·깃털 책')
// 참나무 판 표지 (무늬 없이 깔끔하게), 부엉이 깃털 책갈피. 왼손 위에 펼쳐 든다
// 펼친 책: 책등이 Z 줄(책 위쪽 +Z), 두 쪽이 ±X 로 펼쳐지고 책장 면이 +Y. 책장 한 장이 바람에 넘어갔다 돌아오고, 왼쪽 책장 위 서리 마법진이 돈다
// 손이 어떻게 돌아가든 책은 늘 몸 앞에서 펼친 면이 위·얼굴 쪽을 보게 세운다 (equipment.js 갱신이 매 장면 BOOK_TILT 로 맞춤)
import * as THREE from 'three';

const PI = Math.PI;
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
// 몸 방향 기준 책 기울기: 펼친 면이 위·얼굴 쪽
export const BOOK_TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0, 0));

// 서리 마법진 그림: 두 겹 원 + 여섯 갈래 눈꽃 + 작은 점 (한 번만 그린다)
let runeT = null, textT = null;
function runeTex() {
  if (runeT) return runeT;
  const color = '#3aa6ec';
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
  for (let i = 0; i < 6; i++) {
    x.save(); x.rotate((i / 6) * PI * 2);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -76); x.stroke();
    x.lineWidth = 6;
    for (const [y, l] of [[-34, 20], [-56, 15]]) { x.beginPath(); x.moveTo(0, y); x.lineTo(l, y - l); x.moveTo(0, y); x.lineTo(-l, y - l); x.stroke(); }
    x.restore();
  }
  x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * PI * 2 + PI / 6; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 22, Math.sin(a) * 22); } x.stroke();
  runeT = new THREE.CanvasTexture(c);
  runeT.colorSpace = THREE.SRGBColorSpace;
  return runeT;
}
// 책장 글씨 (가는 줄들)
function textTex() {
  if (textT) return textT;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#f4f1e6'; x.fillRect(0, 0, 128, 160);
  x.fillStyle = 'rgba(70,90,130,0.35)';
  for (let y = 14; y < 150; y += 9) { const w = 70 + Math.sin(y * 1.7) * 20; x.fillRect(16, y, w, 3); }
  textT = new THREE.CanvasTexture(c);
  textT.colorSpace = THREE.SRGBColorSpace;
  return textT;
}

export function frostBook() {
  const holder = new THREE.Group();
  holder.name = '서리마법책';
  const g = new THREE.Group();
  g.position.set(0.012, 0.052, 0.03); // 손바닥 위에 얹는다: 주먹 반지름만큼 펼친 면 쪽(+Y)으로 띄워 손이 표지 밑을 받치게 (손이 책장을 뚫고 나오지 않게)
  holder.add(g);
  const anim = [];
  const W = 0.1, H = 0.14, T = 0.01, PT = 0.014, OPEN = 0.16, PAGE = '#f4f1e6';
  const CM = mat('#8a5a33', { roughness: 0.6 }); // 참나무 판
  const PM = new THREE.MeshStandardMaterial({ color: PAGE, roughness: 0.9, map: textTex() });
  const halves = [];
  for (const k of [-1, 1]) {
    const half = new THREE.Group();
    half.rotation.z = k * OPEN;
    g.add(half);
    part(new THREE.BoxGeometry(W, T, H), CM, half, '표지', [k * W / 2, -T / 2, 0]);
    part(new THREE.BoxGeometry(W - 0.006, PT, H - 0.012), PM, half, '책장', [k * (W / 2 - 0.002), PT / 2, 0]);
    halves.push(half);
  }
  const R = (T + PT) / 2 + 0.002;
  part(new THREE.CylinderGeometry(R, R, H, 14, 1, false, PI / 2, PI).rotateX(PI / 2), CM, g, '책등', [0, PT / 2 - R + 0.004, 0]);
  // 바람에 넘어가는 책장 한 장
  const pivot = new THREE.Group();
  pivot.position.y = PT;
  g.add(pivot);
  const geo = new THREE.PlaneGeometry(W - 0.01, H - 0.016, 8, 1).rotateX(-PI / 2).translate((W - 0.01) / 2, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, Math.sin(PI * (pos.getX(i) / (W - 0.01))) * 0.012);
  geo.computeVertexNormals();
  part(geo, new THREE.MeshStandardMaterial({ color: PAGE, roughness: 0.9, side: THREE.DoubleSide }), pivot, '넘어가는책장').castShadow = false;
  const FLIP = 2.6;
  anim.push((t) => {
    const ph = (t % FLIP) / FLIP;
    const u = ph < 0.55 ? THREE.MathUtils.smootherstep(ph, 0.05, 0.5) : 1 - THREE.MathUtils.smootherstep(ph, 0.6, 0.98);
    pivot.rotation.z = OPEN + (PI - 2 * OPEN) * u;
  });
  // 서리 마법진 (왼쪽 책장 위: 넘어가는 책장은 오른쪽에 누워 있는 때가 많아서)
  const rm = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.8, W * 0.8).rotateX(-PI / 2), basic('#ffffff', 0.95, { map: runeTex(), depthWrite: false }));
  rm.name = '서리마법진';
  rm.position.set(-W / 2, PT + 0.0015, 0);
  halves[0].add(rm);
  anim.push((t) => { rm.rotation.y = t * 0.6; rm.material.opacity = 0.75 + 0.25 * Math.sin(t * 2.4); });
  // 부엉이 깃털 책갈피: 책장 사이에서 위(+Z)로 삐죽, 끝이 흔들린다
  const fe = new THREE.Group();
  fe.position.set(0.004, PT, H / 2 - 0.01);
  g.add(fe);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.quadraticCurveTo(0.014, 0.03, 0, 0.07); shape.quadraticCurveTo(-0.012, 0.03, 0, 0);
  const vane = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), new THREE.MeshStandardMaterial({ color: '#e9e4da', roughness: 0.9, side: THREE.DoubleSide }));
  vane.name = '부엉이깃털';
  vane.rotation.x = -PI / 2 + 0.5;
  fe.add(vane);
  const tip = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), new THREE.MeshStandardMaterial({ color: '#8a7a68', roughness: 0.9, side: THREE.DoubleSide }));
  tip.name = '깃털끝';
  tip.scale.set(0.6, 0.35, 1);
  tip.position.set(0, 0.045, 0.0005); // 깃털 끝의 짙은 무늬
  vane.add(tip);
  anim.push((t) => { fe.rotation.z = Math.sin(t * 3) * 0.12; });
  // 마법진 위로 떠오르는 눈송이 (여섯 갈래 얇은 막대)
  const fgeo = new THREE.BoxGeometry(0.014, 0.0025, 0.0025);
  const FM = basic('#8fd0ff', 0.95);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    for (let j = 0; j < 3; j++) { const b = new THREE.Mesh(fgeo, FM); b.rotation.z = (j / 3) * PI; f.add(b); }
    g.add(f);
    const ph = i / 4, a = i * 2.4, r = 0.06 * (0.4 + 0.6 * ((i * 0.37) % 1));
    anim.push((t) => {
      const u = (t * 0.45 + ph) % 1;
      f.position.set(Math.cos(a) * r + Math.sin(t + i) * 0.006, PT + 0.01 + 0.07 * u, Math.sin(a) * r);
      f.rotation.set(t * 1.3 + i, t * 0.9, i);
      f.scale.setScalar(Math.sin(PI * u) * 1.1 + 0.05);
    });
  }
  holder.traverse((m) => { if (!m.isMesh) return; if (m.material.isMeshBasicMaterial) m.userData.noOutline = true; else m.userData.outlineWidth = 0.003; }); // 빛나는 마법진·얼음 결·눈송이는 외곽선 없이
  holder.userData.book = { animate: (t) => { for (const f of anim) f(t); } };
  return holder;
}

// ── 기 모으기: 오른손바닥 앞에 눈꽃 결정이 빙글 돌며 빨려 들어와, 가운데 얼음빛 덩이가 모은 만큼 커진다 ──
// c: 모은 기 (fx.charge, 0 이면 숨김) · 몸(root) 아래에 두고 매 장면 오른손 자리 앞으로 옮긴다 (손 소켓은 장비를 바꿀 때 비워지므로 거기 두지 않는다)
const FLAKE_MAT = new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, depthWrite: false });
const CORE_MAT = new THREE.MeshBasicMaterial({ color: '#f2fbff' });
const GLOW_MAT = new THREE.MeshBasicMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.45, depthWrite: false });
// 눈송이 하나 (여섯 갈래 = 막대 셋을 60°씩 + 갈래 끝 곁가지)
// 눈꽃 그림 (텔레포트 눈꽃 fx.js 와 같은 그림: 여섯 갈래 + 곁가지를 가는 선으로, 은은하게 번진 테두리)
let flakeTex = null;
function flakeTexture() {
  if (flakeTex) return flakeTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.translate(32, 32);
  x.strokeStyle = '#fff';
  x.lineCap = 'round';
  x.shadowColor = 'rgba(255,255,255,0.9)';
  x.shadowBlur = 4;
  for (let i = 0; i < 6; i++) {
    x.save();
    x.rotate((i / 6) * PI * 2);
    x.lineWidth = 4; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -26); x.stroke();
    x.lineWidth = 3;
    for (const [y, l] of [[-11, 7], [-19, 5]]) { x.beginPath(); x.moveTo(0, y); x.lineTo(l, y - l); x.moveTo(0, y); x.lineTo(-l, y - l); x.stroke(); }
    x.restore();
  }
  flakeTex = new THREE.CanvasTexture(c);
  return flakeTex;
}
const flakeMats = new Map(); // 색 → 눈꽃 그림 재질 (함께 쓴다)
// 눈꽃 하나: 늘 카메라를 보는 얇은 눈꽃 그림 (예전엔 막대를 이어 붙인 입체라 두껍고 뭉쳐 보였다)
// scale 1 이면 지름 약 1.3 (부르는 쪽이 scale 로 줄인다). mat 은 색만 쓴다
export function makeFlake(mat = FLAKE_MAT) {
  const color = '#' + (mat.color ?? new THREE.Color('#dff4ff')).getHexString();
  let m = flakeMats.get(color);
  if (!m) { m = new THREE.SpriteMaterial({ map: flakeTexture(), color, transparent: true, depthWrite: false, toneMapped: false }); flakeMats.set(color, m); }
  const f = new THREE.Group();
  const s = new THREE.Sprite(m);
  s.scale.setScalar(1.3); // 너무 크지 않게 (예전 입체 눈꽃보다 살짝 크게)
  s.renderOrder = 3;
  s.userData.noOutline = true;
  f.add(s);
  return f;
}
const N_FLAKE = 7;
function chargeFx() {
  const g = new THREE.Group();
  g.name = '눈꽃모으기';
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), CORE_MAT);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), GLOW_MAT);
  glow.renderOrder = 2;
  g.add(core, glow);
  const flakes = [];
  for (let i = 0; i < N_FLAKE; i++) { const f = makeFlake(); f.renderOrder = 3; g.add(f); flakes.push(f); }
  g.traverse((m) => { if (m.isMesh) { m.userData.noOutline = true; m.castShadow = false; } }); // 몸 아래에 있어 외곽선이 붙으면 눈꽃이 하얀 덩어리로 보인다
  g.userData = { core, glow, flakes };
  return g;
}
const vR = new THREE.Vector3(), vF = new THREE.Vector3(), qR = new THREE.Quaternion();
export function frostCharge(rig, root, c, t) {
  let g = rig.frostFx;
  if (!(c > 0.01)) { if (g) g.visible = false; return; }
  if (!g) { g = rig.frostFx = chargeFx(); root.add(g); }
  g.visible = true;
  // 오른손 소켓 자리에서 몸 앞쪽으로 조금 (손바닥 앞)
  rig.rightSocket.getWorldPosition(vR);
  root.getWorldQuaternion(qR);
  vF.set(0, 0, 1).applyQuaternion(qR);
  vR.addScaledVector(vF, 0.07 * root.getWorldScale(new THREE.Vector3()).x);
  g.position.copy(root.worldToLocal(vR));
  const { core, glow, flakes } = g.userData;
  const s = Math.min(1.6, c);
  core.scale.setScalar(0.018 * (0.5 + s));
  core.rotation.set(t * 2.3, t * 3.1, 0);
  glow.scale.setScalar(0.04 * (0.5 + s) * (1 + Math.sin(t * 20) * 0.06));
  flakes.forEach((f, i) => { // 바깥에서 빙글 돌며 가운데로 빨려 든다 (차례로 이어서)
    const u = (t * 1.6 + i / N_FLAKE) % 1;
    const a = i * 2.39 + u * 4, r = (0.22 - 0.19 * u) * (0.7 + 0.3 * s);
    f.position.set(Math.cos(a) * r, Math.sin(a * 1.3) * r * 0.6, Math.sin(a) * r);
    f.rotation.set(t * 2 + i, t * 3, i);
    f.scale.setScalar(0.06 * Math.sin(PI * Math.min(1, u * 1.2)) + 0.004);
  });
  FLAKE_MAT.opacity = 0.95;
}
