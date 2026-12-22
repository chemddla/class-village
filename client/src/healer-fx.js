// 힐러 이펙트: 십자가에서 둥근 빛과 작은 조각이 퍼지고, 받은 사람 둘레로도 떠오른다. 힐은 초록 더하기(+), 축복은 금빛 별. 기본 공격은 다른 직업과 같은 별 조각이라 여기 없다 (main.js)
// 1차 전직이라 단순하게 둔다 (빛기둥·바닥 무늬·고리 같은 화려한 것은 넣지 않는다)
// 그림은 진한 테두리 + 같은 빛깔 속: 풀밭 위에서 번진 빛만 쓰면 색이 묻혀 안 보인다
import * as THREE from 'three';
import { FX } from './fx.js';

const PI = Math.PI;
const C = {
  heal: { deep: '#25a04c', main: '#5fdc78' },
  bless: { deep: '#e39a12', main: '#ffd24a' },
};
const clamp = (x) => Math.max(0, Math.min(1, x));
const out3 = (x) => 1 - (1 - clamp(x)) ** 3;
const smooth = (x) => { const k = clamp(x); return k * k * (3 - 2 * k); };

// ── 그림 ──
function picture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  g.lineJoin = g.lineCap = 'round';
  draw(g, size / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const DRAW = {
  // 둥근 빛: 가운데가 진하고 가장자리로 흐려진다
  glow: (k) => picture(128, (g, R) => {
    const f = g.createRadialGradient(0, 0, 0, 0, 0, R);
    f.addColorStop(0, k.main); f.addColorStop(0.35, k.main); f.addColorStop(0.62, `${k.main}b0`); f.addColorStop(1, `${k.main}00`);
    g.fillStyle = f; g.fillRect(-R, -R, R * 2, R * 2);
  }),
  star: (k) => picture(64, (g, R) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 - PI / 2, r = R * (i % 2 ? 0.36 : 0.68); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath();
    g.lineWidth = 11; g.strokeStyle = k.deep; g.stroke();
    g.fillStyle = k.main; g.fill();
  }),
  plus: (k) => picture(64, (g, R) => {
    const r = R * 0.7, w = R * 0.25;
    g.beginPath();
    for (const [a, b] of [[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]]) g.lineTo(a, b);
    g.closePath();
    g.lineWidth = 11; g.strokeStyle = k.deep; g.stroke();
    g.fillStyle = k.main; g.fill();
  }),
};

// ── 조각 ── 늘 카메라를 보는 그림 한 장. 다 쓰면 모아 두었다가 다시 쓴다
let scene = null;
const live = [], spare = {}, tex = {};
const PLANE = new THREE.PlaneGeometry(1, 1);
const BIT = { heal: 'plus', bless: 'star' }; // 흩날리는 조각: 힐은 더하기, 축복은 별
function piece(shape, kind, life, fn, wait = 0) { // fn(m, k): k = 0 → 1
  if (!scene || live.length > 120) return; // 여럿이 한꺼번에 써도 그리기가 끝없이 늘지 않게
  const id = `${shape}_${kind}`;
  let m = spare[id]?.pop();
  if (!m) {
    m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: tex[id] ??= DRAW[shape](C[kind]) }));
    m.renderOrder = 3;
    m.raycast = () => {};
    m.userData.id = id;
  }
  m.visible = false;
  scene.add(m);
  live.push({ m, t: -wait, life, fn });
}
export function init(s) { scene = s; }
export function update(dt) {
  let n = 0;
  for (const p of live) {
    p.t += dt;
    const k = p.t / p.life;
    if (k >= 1) { p.m.removeFromParent(); (spare[p.m.userData.id] ??= []).push(p.m); continue; }
    if (p.t >= 0) {
      p.m.visible = true;
      if (FX.cam) p.m.quaternion.copy(FX.cam.quaternion);
      p.fn(p.m, k);
    }
    live[n++] = p;
  }
  live.length = n;
}

const v = new THREE.Vector3();
const toCam = (m, d) => { if (FX.cam) m.position.addScaledVector(v.set(0, 0, 1).applyQuaternion(FX.cam.quaternion), d); }; // 보는 쪽으로 d 만큼 당긴다
const seen = (char) => !!char?.root.visible && !!char.root.parent;

// 기 모으기: 가는 빛줄기 몇 가닥이 십자가 구슬로 모인다 (main.js 기 모으기 표와 같은 값)
export const GATHER = {
  heal: { at: 0.03, tip: '초록구슬', dur: 0.24, rate: 32, life: 0.15, radius: [0.25, 0.45], colors: [0xffffff, 0x9ff0ac, 0x4fd06a] },
  bless: { at: 0.03, tip: '초록구슬', dur: 0.34, rate: 32, life: 0.17, radius: [0.3, 0.5], colors: [0xffffff, 0xffe58a, 0xffc02e] },
};
// 다 든 순간: 십자가 뒤에서 둥근 빛이 부풀고, 작은 조각이 사방으로 톡 퍼진다
export function release(char, kind) {
  if (!seen(char)) return;
  const s = char.villager.rig.rightSocket, bead = s.getObjectByName('초록구슬') ?? s;
  piece('glow', kind, 0.5, (m, k) => {
    bead.getWorldPosition(m.position);
    toCam(m, -0.2); // 앞에 두면 십자가를 가린다
    m.scale.setScalar(0.4 + 0.6 * out3(k / 0.5));
    m.material.opacity = 1 - smooth((k - 0.3) / 0.7);
  });
  const n = 6, turn = Math.random() * PI;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * PI * 2, far = 0.42 + Math.random() * 0.12, size = 0.1 + Math.random() * 0.05;
    piece(BIT[kind], kind, 0.55, (m, k) => {
      const r = far * out3(k);
      bead.getWorldPosition(m.position).add(v.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(m.quaternion)); // 보는 화면 위에서 둥글게
      m.scale.setScalar(size * out3(k / 0.2));
      m.material.opacity = 1 - smooth((k - 0.5) / 0.5);
    });
  }
}
// 힐·축복을 받은 사람: 발치에서 머리 위까지 조각이 몸을 감싸며 떠오른다
export function received(char, kind) {
  if (!seen(char)) return;
  const n = 7, turn = Math.random() * PI * 2;
  for (let i = 0; i < n; i++) {
    const a = turn + i * 2.4, r = 0.5 + Math.random() * 0.12, h = 0.15 + Math.random() * 0.35, size = 0.17 + Math.random() * 0.09; // 2.4: 이어 나오는 것끼리 고르게 벌어지는 각
    piece(BIT[kind], kind, 1, (m, k) => {
      const p = char.root.position, b = a + k * 1.8;
      m.position.set(p.x + Math.sin(b) * r, p.y + h + smooth(k) * 1.35, p.z + Math.cos(b) * r);
      m.scale.setScalar(size * out3(k / 0.2));
      m.material.opacity = 1 - smooth((k - 0.65) / 0.35);
    }, i * 0.07);
  }
}
