// 불 디자인 시안 화면: 같은 모닥불 받침 위에 여러 가지 불을 나란히 피워 움직이는 채로 견준다
// 고른 것을 build.js 의 makeFire 로 옮긴다 (A 가 지금 게임에 들어간 불: 2026-11-30 L 로 정함)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeFx, fireRing } from './build.js';
import { paint, vertexColorToon, addOutline, TIME } from './materials.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe9f5);
scene.add(new THREE.HemisphereLight(0xdbeeff, 0xffe8d6, 1.1));
const sun = new THREE.DirectionalLight(0xfff1e0, 2.0);
sun.position.set(-8, 12, 10);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x9fd27a }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
// 게임 재질의 둥근 지평선·언덕 높이는 끈다 (building-sketch.js 와 같은 방법)
const compile = vertexColorToon.onBeforeCompile;
vertexColorToon.onBeforeCompile = (shader, r) => {
  compile(shader, r);
  shader.uniforms.uCurve.value = 0;
  shader.uniforms.uTerrainInfo.value.x = 1e6;
};

const ORANGE = 0xff6a1e, AMBER = 0xff9a2e, YELLOW = 0xffc83a, PALE = 0xfff2b0, RED = 0xe8401c;
const flat = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });

// 모닥불 받침: 울퉁불퉁한 돌 테두리 + 세워 기댄 장작 넷 (꾸밈 모닥불 자리와 같은 모양)
function campfireBase() {
  const parts = [];
  fireRing(parts, 0, 0, 0.6); // 꾸밈 모닥불 자리와 같은 돌 테두리 (build.js)
  for (let i = 0; i < 4; i++) {
    const r = (i * Math.PI) / 2 + 0.4;
    parts.push(paint(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8).rotateZ(0.55).rotateY(r).translate(Math.cos(r) * 0.26, 0.28, -Math.sin(r) * 0.26), 0x7d5434));
  }
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  return addOutline(new THREE.Mesh(geo, vertexColorToon), 0.025);
}

// ── 불 디자인들 (원점이 불 밑동, 키 약 1m) · update(t) 로 움직인다 ──
const DROP = new THREE.LatheGeometry([[0, 0], [0.38, 0.06], [0.53, 0.2], [0.55, 0.34], [0.46, 0.52], [0.3, 0.7], [0.14, 0.87], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 12);

// B. 그림책 불꽃: 끝이 셋으로 갈라진 납작한 불꽃 그림을 열십자로 겹쳐 세운다. 0.12초마다 모양이 살짝 바뀌어 손으로 그린 듯 꿈틀
function flamePath(w, h, wob) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(w * 0.9, 0, w * 1.05, h * 0.3, w * 0.7, h * 0.55);
  s.quadraticCurveTo(w * 0.6 + wob, h * 0.7, w * 0.45, h * 0.62);
  s.quadraticCurveTo(w * 0.38 - wob, h * 0.82, w * 0.12, h * (1 + wob * 0.3));
  s.quadraticCurveTo(w * 0.05, h * 0.75, -w * 0.1, h * 0.7);
  s.quadraticCurveTo(-w * 0.3 + wob, h * 0.86, -w * 0.5, h * 0.78);
  s.quadraticCurveTo(-w * 0.55, h * 0.6, -w * 0.75, h * 0.5);
  s.bezierCurveTo(-w * 1.05, h * 0.25, -w * 0.85, 0, 0, 0);
  return s;
}
const flameShape = (w, h, wob) => new THREE.ShapeGeometry(flamePath(w, h, wob), 10);
function picturebook() {
  const g = new THREE.Group();
  const frames = [0, 1, 2].map((f) => [[0.5, 1.05, ORANGE, 0], [0.34, 0.78, YELLOW, 0.01], [0.17, 0.42, PALE, 0.02]].map(([w, h, c, dz]) => {
    const geo = flameShape(w, h, [0.04, -0.05, 0.02][f]);
    return { geo, c, dz };
  }));
  const meshes = [];
  for (const ry of [0, Math.PI / 2]) frames[0].forEach(({ c, dz }, i) => {
    const m = new THREE.Mesh(frames[0][i].geo, flat(c, { side: THREE.DoubleSide }));
    m.rotation.y = ry; m.position.set(Math.sin(ry) * dz, 0, Math.cos(ry) * dz);
    meshes.push({ m, i }); g.add(m);
    // 앞뒤 양쪽에서 겹이 보이게 뒷면에도 한 장 더
    const b = new THREE.Mesh(frames[0][i].geo, flat(c, { side: THREE.DoubleSide }));
    b.rotation.y = ry + Math.PI; b.position.set(-Math.sin(ry) * dz, 0, -Math.cos(ry) * dz);
    meshes.push({ m: b, i }); g.add(b);
  });
  g.userData.update = (t) => {
    const f = Math.floor(t / 0.12) % 3;
    for (const { m, i } of meshes) m.geometry = frames[f][i].geo;
    g.scale.set(1 + 0.05 * Math.sin(t * 9), 1 + 0.08 * Math.sin(t * 7 + 1), 1);
  };
  return g;
}

// C. 각진 보석 불꽃: 면이 각진(낮은 다면체) 뿔 여러 개가 빙글빙글 돌며 위아래로 들썩인다
function crystal() {
  const g = new THREE.Group();
  const list = [[0.34, 1.0, 0, 0, ORANGE, 5], [0.22, 0.7, 0.2, 0.05, AMBER, 4], [0.2, 0.62, -0.18, -0.08, AMBER, 4], [0.22, 0.8, 0, 0.06, YELLOW, 5], [0.1, 0.42, 0.02, 0.12, PALE, 4]];
  const ms = list.map(([r, h, x, z, c, seg], i) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0), new THREE.MeshToonMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, flatShading: true }));
    m.position.set(x, 0, z); g.add(m);
    return { m, i, h };
  });
  g.userData.update = (t) => {
    for (const { m, i } of ms) {
      m.rotation.y = t * (1.2 + i * 0.4) * (i % 2 ? -1 : 1);
      const f = 1 + 0.14 * Math.sin(t * 8 + i * 1.9);
      m.scale.set(1, f, 1);
      m.position.y = 0.03 * Math.sin(t * 11 + i);
    }
  };
  return g;
}

// D. 불덩이 뭉게불: 몽글몽글한 불덩이가 밑동에서 계속 솟아 노랑 → 주황 → 빨강으로 바뀌며 작아져 사라진다 (연기처럼 피어오르는 불)
function puffs() {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(0.2, 1);
  const n = 14, cols = [new THREE.Color(PALE), new THREE.Color(YELLOW), new THREE.Color(AMBER), new THREE.Color(ORANGE), new THREE.Color(RED)];
  const ps = [];
  for (let i = 0; i < n; i++) {
    const mat = flat(YELLOW);
    const m = new THREE.Mesh(geo, mat); g.add(m);
    ps.push({ m, mat, i });
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), flat(YELLOW));
  core.position.y = 0.18; g.add(core);
  g.userData.update = (t) => {
    for (const { m, mat, i } of ps) {
      const p = (t * 0.9 + i / n) % 1;
      const a = i * 2.4;
      m.position.set(Math.cos(a) * 0.16 * (1 - p) + Math.sin(t * 3 + i) * 0.04, 0.1 + p * 1.05, Math.sin(a) * 0.16 * (1 - p));
      m.scale.setScalar(1.25 * (1 - p * 0.85));
      const c = Math.min(cols.length - 1.001, p * (cols.length - 1));
      mat.color.copy(cols[Math.floor(c)]).lerp(cols[Math.floor(c) + 1], c % 1);
    }
    core.scale.setScalar(1 + 0.1 * Math.sin(t * 12));
  };
  return g;
}

// E. 휘감는 혀 불꽃: 가늘고 긴 불꽃 혀 다섯이 바깥으로 살짝 기울어 소용돌이처럼 돌며, 키가 번갈아 솟는다
function swirl() {
  const g = new THREE.Group();
  const tongues = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(DROP, flat([ORANGE, AMBER, ORANGE, AMBER, RED][i]));
    const pivot = new THREE.Group(); pivot.add(m); g.add(pivot);
    tongues.push({ m, pivot, i });
  }
  const inner = new THREE.Mesh(DROP, flat(YELLOW)); g.add(inner);
  const core = new THREE.Mesh(DROP, flat(PALE)); g.add(core);
  g.userData.update = (t) => {
    for (const { m, pivot, i } of tongues) {
      pivot.rotation.y = t * 1.6 + (i / 5) * Math.PI * 2;
      m.position.x = 0.12;
      m.rotation.z = -0.28 - 0.08 * Math.sin(t * 6 + i);
      const h = 0.75 + 0.3 * Math.sin(t * 5 + i * 1.3);
      m.scale.set(0.3, h, 0.3);
    }
    inner.scale.set(0.42, 0.72 + 0.08 * Math.sin(t * 9), 0.42);
    core.scale.set(0.2, 0.38 + 0.05 * Math.sin(t * 13), 0.2);
  };
  return g;
}

// F. 윤곽선 통통 불꽃: 마을 그림체처럼 갈색 윤곽선을 두른 큰 물방울 불 하나 + 노란 속 + 하얀 심. 말랑하게 늘었다 줄었다 (찌그러졌다 펴짐)
function chubby() {
  const g = new THREE.Group();
  const outer = addOutline(new THREE.Mesh(DROP, flat(ORANGE)), 0.03);
  const mid = new THREE.Mesh(DROP, flat(YELLOW));
  const core = new THREE.Mesh(DROP, flat(PALE));
  mid.position.z = 0.2; core.position.z = 0.3; // 속불이 바깥 불에 묻히지 않게 앞으로
  g.add(outer, mid, core);
  const side = [0.6, -0.6].map((x, i) => { const m = addOutline(new THREE.Mesh(DROP, flat(AMBER)), 0.03); m.position.set(x * 0.45, 0, -0.02); g.add(m); return { m, i }; });
  g.userData.update = (t) => {
    const s = Math.sin(t * 6);
    outer.scale.set(0.62 * (1 - 0.08 * s), 1.0 * (1 + 0.12 * s), 0.62 * (1 - 0.08 * s));
    mid.scale.set(0.42 * (1 + 0.06 * s), 0.7 * (1 - 0.06 * s), 0.42);
    core.scale.set(0.2, 0.36 + 0.04 * Math.sin(t * 11), 0.2);
    outer.rotation.z = 0.06 * Math.sin(t * 3.3);
    for (const { m, i } of side) { const k = Math.sin(t * 7 + i * 2); m.scale.set(0.3, 0.5 + 0.12 * k, 0.3); m.rotation.z = (i ? 0.35 : -0.35) + 0.05 * k; }
  };
  return g;
}

// 솟아오르는 불덩이 무리 (D 의 움직임을 떼어 낸 것): y0 높이에서 rise 만큼 솟으며 노랑 → 주황 → 빨강으로 바뀌고 작아진다
function risingPuffs({ n = 8, y0 = 0.5, rise = 1.0, size = 0.16, speed = 0.9, spread = 0.12, start = 0 } = {}) {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(size, 1);
  const cols = [new THREE.Color(PALE), new THREE.Color(YELLOW), new THREE.Color(AMBER), new THREE.Color(ORANGE), new THREE.Color(RED)];
  const ps = [];
  for (let i = 0; i < n; i++) { const mat = flat(YELLOW); const m = new THREE.Mesh(geo, mat); g.add(m); ps.push({ m, mat, i }); }
  g.userData.update = (t) => {
    for (const { m, mat, i } of ps) {
      const p = (t * speed + i / n) % 1;
      const a = i * 2.4;
      m.position.set(Math.cos(a) * spread * (1 - p) + Math.sin(t * 3 + i) * 0.05, y0 + p * rise, Math.sin(a) * spread * (1 - p));
      m.scale.setScalar(1.2 * (1 - p * 0.85));
      const c = Math.min(cols.length - 1.001, start + p * (cols.length - 1 - start));
      mat.color.copy(cols[Math.floor(c)]).lerp(cols[Math.floor(c) + 1], c % 1);
    }
  };
  return g;
}
// G. 그림책 불꽃 + 불덩이: B 의 꿈틀대는 납작한 불꽃 위로 D 처럼 불덩이가 솟아 색이 바뀌며 사라진다
function bookPuffs() {
  const g = new THREE.Group();
  const book = picturebook(); book.scale.setScalar(0.95);
  const puffs = risingPuffs({ n: 9, y0: 0.6, rise: 1.1, size: 0.15, speed: 0.85, spread: 0.14, start: 1 });
  g.add(book, puffs);
  g.userData.update = (t) => { book.userData.update(t); book.scale.multiplyScalar(0.95); puffs.userData.update(t); };
  return g;
}
// H. 불덩이 몸통 + 그림책 불꽃 머리: D 의 몽글몽글한 불덩이가 밑동을 감싸 낮게 솟고, 그 가운데서 B 의 납작한 불꽃이 위로 꿈틀대며 솟는다
function puffBook() {
  const g = new THREE.Group();
  const book = picturebook();
  const body = risingPuffs({ n: 12, y0: 0.08, rise: 0.6, size: 0.2, speed: 1.1, spread: 0.3, start: 0 });
  g.add(book, body);
  g.userData.update = (t) => { book.userData.update(t); book.scale.x *= 0.85; book.scale.z *= 0.85; book.scale.y *= 1.1; body.userData.update(t); };
  return g;
}

// 물방울 모양 납작한 불조각 (아래가 둥글고 위가 뾰족)
function dropShape(r) {
  const s = new THREE.Shape();
  s.moveTo(0, -r);
  s.bezierCurveTo(r * 1.35, -r, r * 0.95, r * 0.75, 0, r * 1.9);
  s.bezierCurveTo(-r * 0.95, r * 0.75, -r * 1.35, -r, 0, -r);
  return new THREE.ShapeGeometry(s, 8);
}
// 날름거리는 작은 불꽃 조각: 아래는 둥글고, 끝은 bend 쪽으로 휘어 올라간다 (r: 아래 둥근 부분 반지름)
function wispShape(r, bend) {
  const s = new THREE.Shape();
  s.moveTo(0, -r * 0.7);
  s.bezierCurveTo(r * 1.15, -r * 0.7, r * 1.05, r * 0.55, r * 0.4, r * 1.15);
  s.quadraticCurveTo(r * (0.15 + bend * 0.7), r * 1.85, r * bend * 1.1, r * 2.7);
  s.quadraticCurveTo(r * (-0.3 + bend * 0.35), r * 1.7, -r * 0.55, r * 0.95);
  s.bezierCurveTo(-r * 1.15, r * 0.3, -r * 0.95, -r * 0.7, 0, -r * 0.7);
  return new THREE.ShapeGeometry(s, 8);
}
// 늘 카메라 쪽으로 돌아서는 판 (세운 채로 y 축만 돈다)
function faceCamera(o) {
  const p = o.getWorldPosition(new THREE.Vector3());
  o.rotation.y = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
}
const FPS = 12; // 손으로 그린 만화처럼 1초에 12장씩 끊어 움직인다 (불꽃과 불조각이 같은 박자)
const COLS = [PALE, YELLOW, AMBER, ORANGE, RED].map((c) => new THREE.Color(c));
const colAt = (c, out) => { c = Math.min(COLS.length - 1.001, Math.max(0, c)); return out.copy(COLS[Math.floor(c)]).lerp(COLS[Math.floor(c) + 1], c % 1); };

// I. 종이 그림 불: B 의 납작한 불꽃 세 겹을 카메라 쪽으로 세우고, 불꽃 끝(뾰족한 세 곳)에서 같은 그림체의 물방울 불조각이
//    떨어져 나와 솟으며 노랑 → 주황 → 빨강으로 바뀌고 작아진다. 불꽃의 꿈틀거림과 불조각의 움직임이 같은 박자(1초 12장)
function paperFire() {
  const g = new THREE.Group();
  const card = new THREE.Group(); g.add(card);
  const layers = [[0.5, 1.05, ORANGE, 0], [0.34, 0.8, YELLOW, 0.012], [0.17, 0.44, PALE, 0.024]];
  const frames = [0.04, -0.05, 0.02, -0.02].map((wob) => layers.map(([w, h]) => flameShape(w, h, wob)));
  const ls = layers.map(([, , c, dz], i) => { const m = new THREE.Mesh(frames[0][i], flat(c, { side: THREE.DoubleSide })); m.position.z = dz; card.add(m); return m; });
  // (불꽃 끝에서 솟던 불조각은 뺐다: 납작한 불꽃만 꿈틀)
  g.userData.update = (t0) => {
    const t = Math.floor(t0 * FPS) / FPS; // 끊어 움직이기 (손으로 그린 만화처럼 1초 12장)
    faceCamera(card);
    const f = Math.floor(t * FPS / 1.5) % frames.length;
    ls.forEach((m, i) => { m.geometry = frames[f][i]; });
    card.scale.set(1.1 + 0.05 * Math.sin(t * 9), 1 + 0.07 * Math.sin(t * 7 + 1), 1);
  };
  return g;
}

// J. 입체 불: 같은 불조각 하나가 밑에서는 길쭉한 불꽃 혀로 솟다가 올라갈수록 동그랗게 뭉쳐 불덩이가 되고,
//    노랑 → 주황 → 빨강으로 바뀌며 작아져 사라진다. 아래쪽은 혀가 겹겹이 모여 불 몸통이 된다
function morphFire() {
  const g = new THREE.Group();
  const n = 16, ps = [];
  for (let i = 0; i < n; i++) { const mat = flat(YELLOW); const m = new THREE.Mesh(DROP, mat); g.add(m); ps.push({ m, mat, i }); }
  const glow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), flat(PALE)); glow.position.y = 0.16; g.add(glow);
  const sq = (a, b, p) => a + (b - a) * p;
  g.userData.update = (t) => {
    for (const { m, mat, i } of ps) {
      const p = (t * 0.8 + i / n) % 1;
      const a = i * 2.4 + t * 0.6;
      const r = 0.2 * (1 - p) * (i % 2 ? 1 : 0.6);
      m.position.set(Math.cos(a) * r + Math.sin(t * 3 + i) * 0.03, p * 0.95, Math.sin(a) * r);
      const size = 1 - p * 0.75;
      // 밑에서는 가늘고 길쭉한 혀 (가로 0.3 · 세로 0.75) → 위에서는 동그란 덩이 (가로 0.3 · 세로 0.32)
      m.scale.set(0.34 * size, sq(0.78, 0.3, Math.min(1, p * 1.6)) * size, 0.34 * size);
      m.rotation.z = Math.sin(t * 5 + i) * 0.15 * (1 - p);
      colAt(0.6 + p * 3.4 + (i % 3) * 0.25, mat.color);
    }
    glow.scale.setScalar(1 + 0.1 * Math.sin(t * 12));
  };
  return g;
}

// 끝이 휜 입체 불꽃 혀: 물방울 회전체를 높이의 제곱만큼 한쪽(+x)으로 휘게 한 것 (bend: 휘는 정도)
function bentDrop(bend) {
  const g = DROP.clone();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + bend * y * y); }
  g.computeVertexNormals();
  return g;
}
// K. 입체 그림책 불꽃: B 처럼 끝이 여러 갈래로 갈라진 불꽃인데, 끝이 바깥으로 휜 불꽃 혀를 빙 둘러 세워 입체로 만든 것.
//    옆에서는 갈래진 불꽃, 위에서 보면 꽃처럼 둥글게 퍼진 불. 주황 바깥 혀 다섯 · 노란 속 혀 넷 · 하얀 심 하나.
//    B 처럼 1초 12장으로 끊어 꿈틀거리고, 혀마다 휜 모양 셋을 번갈아 바꿔 날름거린다
function solidBook() {
  const g = new THREE.Group();
  const bends = [0.25, 0.45, 0.65].map(bentDrop);
  const tongues = [];
  const ring = (n, r, c, w, h, k0) => {
    for (let i = 0; i < n; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / n) * Math.PI * 2 + k0;
      const m = new THREE.Mesh(bends[i % 3], flat(c));
      m.position.x = r;
      pivot.add(m); g.add(pivot);
      tongues.push({ m, w, h: h * (1 - (i % 3) * 0.12), i: i + k0 * 10 });
    }
  };
  // 바깥 혀는 가늘게 벌려 세워 사이로 노란 속불이 보이게, 속불은 바깥 혀 키의 4/5 까지
  ring(6, 0.2, ORANGE, 0.24, 0.95, 0);
  ring(4, 0.06, YELLOW, 0.3, 0.8, 0.4);
  ring(1, 0, PALE, 0.18, 0.5, 0);
  g.userData.update = (t0) => {
    const t = Math.floor(t0 * FPS) / FPS;
    const step = Math.floor(t * FPS / 1.5);
    for (const { m, w, h, i } of tongues) {
      m.geometry = bends[(step + Math.round(i)) % 3];
      const f = 1 + 0.12 * Math.sin(t * 8 + i * 1.7);
      m.scale.set(w, h * f, w);
    }
  };
  return g;
}

// L. 입체 종이 불: I 의 세 겹(주황 바깥 · 노란 속 · 하얀 심)을 각각 쿠션처럼 볼록한 입체로 만들어 앞쪽으로 겹쳐 쌓는다.
//    앞에서는 I 와 똑같이 겹친 그림, 위에서 보면 두툼한 주황 덩어리 앞에 노랑·하양이 도톰하게 튀어나온 모양.
//    I 처럼 카메라 쪽으로 돌아서고, 1초 12장으로 끊어 꿈틀
function puffyFrame(w, h, wob, th) {
  const g = new THREE.ExtrudeGeometry(flamePath(w, h, wob), { depth: 0.02, bevelEnabled: true, bevelThickness: th, bevelSize: Math.min(0.04, th * 0.4), bevelSegments: 4, curveSegments: 12 });
  g.translate(0, 0, -0.01);
  return g;
}
function puffyPaper() {
  const g = new THREE.Group();
  const card = new THREE.Group(); g.add(card);
  // [너비, 높이, 색, 두께(앞뒤로 부푼 정도), 앞으로 내민 거리]: 겹마다 앞면이 바로 바깥 겹 앞면보다 조금 앞에 오게
  const layers = [[0.46, 1.0, ORANGE, 0.2, 0], [0.32, 0.76, YELLOW, 0.12, 0.12], [0.16, 0.42, PALE, 0.07, 0.2]];
  const wobs = [0.04, -0.05, 0.02, -0.02];
  const frames = wobs.map((wob) => layers.map(([w, h, , th]) => puffyFrame(w, h, wob, th)));
  const ms = layers.map(([, , c, , dz], i) => { const m = new THREE.Mesh(frames[0][i], flat(c)); m.position.z = dz; card.add(m); return m; });
  g.userData.update = (t0) => {
    const t = Math.floor(t0 * FPS) / FPS;
    faceCamera(card);
    // 모닥불 한가운데에 세운다 (카메라 쪽으로 당기면 위에서 볼 때 앞으로 치우쳐 보인다)
    const f = Math.floor(t * FPS / 1.5) % wobs.length;
    ms.forEach((m, i) => { m.geometry = frames[f][i]; });
    card.scale.set(1.1 + 0.05 * Math.sin(t * 9), 1 + 0.07 * Math.sin(t * 7 + 1), 1);
  };
  return g;
}

const DESIGNS = [
  ['A', '게임에 들어간 불 (= L)', () => { const g = makeFx([{ type: 'fire', x: 0, y: 0, z: 0, s: 1.15 }]); g.userData.update = () => {}; return g; }],
  ['B', '그림책 불꽃 (납작한 그림, 꿈틀)', picturebook],
  ['C', '각진 보석 불꽃 (빙글빙글)', crystal],
  ['D', '불덩이 뭉게불 (솟으며 색이 변함)', puffs],
  ['E', '휘감는 혀 불꽃 (소용돌이)', swirl],
  ['F', '윤곽선 통통 불꽃 (말랑말랑)', chubby],
  ['G', 'B + D: 그림책 불꽃 위로 불덩이가 솟음', bookPuffs],
  ['H', 'D + B: 불덩이 몸통에 그림책 불꽃 머리', puffBook],
  ['I', '종이 그림 불 (늘 카메라를 보는 납작한 불꽃)', paperFire],
  ['J', '입체 불 (불꽃 혀가 솟으며 불덩이로 변함)', morphFire],
  ['K', '입체 그림책 불꽃 (위에서 봐도 둥근 불)', solidBook],
  ['L', '입체 종이 불 (I 를 볼록하게 부풀림)', puffyPaper],
];
const GAP = 3.8;
const fires = [];
const tags = [];
// ?only=BDGH 처럼 주면 그 글자들만 한 줄로 크게 견준다
const only = new URLSearchParams(location.search).get('only');
const shown = only ? DESIGNS.filter(([key]) => only.toUpperCase().includes(key)) : DESIGNS;
const perRow = only ? shown.length : 4;
shown.forEach(([key, name, make], i) => {
  const x = ((i % perRow) - (perRow - 1) / 2) * (only ? 2.5 : GAP), z = only ? 0 : (Math.floor(i / perRow) - 0.8) * 6.5; // 넷씩 세 줄 (only 면 한 줄)
  const base = campfireBase(); base.position.set(x, 0, z); scene.add(base);
  const f = make(); f.position.set(x, 0.05, z); scene.add(f); fires.push(f);
  const el = document.createElement('div'); el.className = 'tag'; el.innerHTML = `<b>${key}</b>${name}`; document.body.append(el);
  tags.push({ el, pos: new THREE.Vector3(x, -0.1, z + 1.0) });
});

const near = new URLSearchParams(location.search).has('near');
const camera = new THREE.PerspectiveCamera(near ? 32 : 38, 1, 0.1, 300);
const controls = new OrbitControls(camera, canvas);
if (near) camera.position.set(0, only ? 4.6 : 7.5, only ? 14 : 16.5); else camera.position.set(0, 17, 21); // 멀리: 게임 카메라와 비슷한 높이·거리
controls.target.set(0, 0.5, near ? 0 : 1.5);
controls.enableDamping = true;
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => {
  const t = performance.now() / 1000;
  TIME.value = t;
  controls.update();
  for (const f of fires) f.userData.update(t);
  renderer.render(scene, camera);
  for (const tg of tags) { const v = tg.pos.clone().project(camera); tg.el.style.left = `${(v.x + 1) / 2 * innerWidth}px`; tg.el.style.top = `${(1 - v.y) / 2 * innerHeight}px`; }
});
