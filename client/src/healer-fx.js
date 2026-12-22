// 힐러 이펙트: 십자가의 십자 반짝임 + 떠오르는 더하기(+) 몇 개. 힐은 초록, 축복은 금빛. 기본 공격은 다른 직업과 같은 별 조각이라 여기 없다 (main.js)
// 1차 전직이라 단순하게 둔다 (빛기둥·바닥 무늬·고리 같은 화려한 것은 넣지 않는다)
// 그림은 진한 테두리 + 밝은 속: 풀밭 위에서 번진 빛만 쓰면 색이 묻혀 안 보인다
import * as THREE from 'three';
import { FX } from './fx.js';

const PI = Math.PI;
const C = {
  heal: { deep: '#25a04c', main: '#5fdc78', pale: '#eafff0' },
  bless: { deep: '#e39a12', main: '#ffd24a', pale: '#fffbe6' },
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
  // 십자 반짝임: 끝이 뾰족한 네 갈래 빛 (아래로 긴 십자가 모양)
  flash: (k) => picture(128, (g, R) => {
    const w = R * 0.1;
    const star = (s) => { g.beginPath(); g.moveTo(0, -R * 0.78 * s); g.quadraticCurveTo(w, -w, R * 0.62 * s, 0); g.quadraticCurveTo(w, w, 0, R * 0.95 * s); g.quadraticCurveTo(-w, w, -R * 0.62 * s, 0); g.quadraticCurveTo(-w, -w, 0, -R * 0.78 * s); g.closePath(); };
    star(1); g.lineWidth = 5; g.strokeStyle = k.deep; g.stroke(); g.fillStyle = k.main; g.fill();
    star(0.72); g.fillStyle = '#ffffff'; g.fill();
  }),
  plus: (k) => picture(64, (g, R) => {
    const r = R * 0.7, w = R * 0.25;
    g.beginPath();
    for (const [a, b] of [[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]]) g.lineTo(a, b);
    g.closePath();
    g.lineWidth = 11; g.strokeStyle = k.deep; g.stroke();
    g.fillStyle = k.pale; g.fill();
  }),
};

// ── 조각 ── 늘 카메라를 보는 그림 한 장. 다 쓰면 모아 두었다가 다시 쓴다
let scene = null;
const live = [], spare = {}, tex = {};
const PLANE = new THREE.PlaneGeometry(1, 1);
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
// 다 든 순간: 십자가 뒤에서 십자 반짝임
export function release(char, kind) {
  if (!seen(char)) return;
  const s = char.villager.rig.rightSocket, bead = s.getObjectByName('초록구슬') ?? s;
  piece('flash', kind, 0.4, (m, k) => {
    bead.getWorldPosition(m.position);
    toCam(m, -0.2); // 앞에 두면 십자가를 가린다
    m.scale.setScalar(0.95 * (k < 0.25 ? 0.3 + 0.7 * out3(k / 0.25) : 1 - 0.55 * ((k - 0.25) / 0.75)));
    m.material.opacity = 1 - smooth((k - 0.5) / 0.5);
  });
}
// 힐·축복을 받은 사람: 몸 둘레에서 더하기 네 개가 떠오른다
export function received(char, kind) {
  if (!seen(char)) return;
  const n = 4, turn = Math.random() * PI;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * PI * 2, r = 0.55 + Math.random() * 0.12, h = 0.35 + Math.random() * 0.5, size = 0.2 + Math.random() * 0.08;
    piece('plus', kind, 0.8, (m, k) => {
      const p = char.root.position;
      m.position.set(p.x + Math.sin(a) * r, p.y + h + out3(k) * 0.8, p.z + Math.cos(a) * r);
      m.scale.setScalar(size * out3(k / 0.2));
      m.material.opacity = 1 - smooth((k - 0.55) / 0.45);
    }, i * 0.06);
  }
}
