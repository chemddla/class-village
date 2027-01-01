// 힐러 이펙트: 십자가에서 둥근 빛과 작은 조각이 퍼지고, 받은 사람 둘레로도 떠오른다. 힐은 초록 더하기(+), 축복은 금빛 별, 보호(사제)는 하늘빛 방패. 기본 공격은 다른 직업과 같은 별 조각이라 여기 없다 (main.js)
// 1차 전직(힐·축복)은 단순하게 둔다 (빛기둥·바닥 무늬·고리 같은 화려한 것은 넣지 않는다). 바닥에 퍼지는 것은 2차만: 보호는 고리(wave), 치유의 오라는 은은한 안개(mist), 신나는 가락은 음파(sound)
// 그림은 진한 테두리 + 같은 빛깔 속: 풀밭 위에서 번진 빛만 쓰면 색이 묻혀 안 보인다
import * as THREE from 'three';
import { FX } from './fx.js';
import { basic, GROUND } from './materials.js';
import { ANIM } from '../../shared/world.js';

const PI = Math.PI;
const C = {
  heal: { main: '#5fdc78' },
  aura: { main: '#c9ffdc' }, // 치유의 오라: 안개라 옅은 풀빛 흰색
  bless: { main: '#ffd24a' },
  protect: { main: '#8fd4fb' },
  song: { main: '#86d6ff' }, // 신나는 가락
  brave: { main: '#ff7a6b' }, // 용기의 노래
  swift: { main: '#56d8c0' }, // 신속의 노래
  // Lv 40: 축원은 옅은 금빛 반짝이 · 풍요의 오라는 파란 방울 · 치유의 노래는 초록 음표 · 성령 축복은 흰 금빛 반짝이
  wish: { main: '#ffe27a' },
  mana: { main: '#6fbdec' },
  hsong: { main: '#5fdc78' },
  holy: { main: '#fff1b8' },
  beam: { main: '#fffdf0' }, // 내려오는 빛줄기: 모래·풀 위에서도 보이게 거의 흰빛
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
    g.lineWidth = 11; g.strokeStyle = k.main; g.stroke(); // 테두리 색 없이 모서리만 둥글린다
    g.fillStyle = k.main; g.fill();
  }),
  shield: (k) => picture(64, (g, R) => {
    const r = R * 0.68;
    g.beginPath();
    g.moveTo(0, -r); g.lineTo(r * 0.82, -r * 0.68); g.lineTo(r * 0.82, 0);
    g.quadraticCurveTo(r * 0.75, r * 0.65, 0, r); g.quadraticCurveTo(-r * 0.75, r * 0.65, -r * 0.82, 0);
    g.lineTo(-r * 0.82, -r * 0.68);
    g.closePath();
    g.lineWidth = 11; g.strokeStyle = k.main; g.stroke(); // 테두리 색 없이 모서리만 둥글린다
    g.fillStyle = k.main; g.fill();
  }),
  note: (k) => picture(128, (g, R) => { // 음표: 둥근 머리 + 기둥 + 휘어 내려오는 꼬리
    const r = R * 0.76;
    g.strokeStyle = g.fillStyle = k.main;
    g.beginPath(); g.moveTo(r * 0.06, r * 0.6); g.lineTo(r * 0.06, -r * 0.9); g.bezierCurveTo(r * 0.1, -r * 0.45, r * 0.8, -r * 0.4, r * 0.6, r * 0.1);
    g.lineWidth = 18; g.stroke();
    g.beginPath(); g.ellipse(-r * 0.27, r * 0.68, r * 0.47, r * 0.36, -0.4, 0, PI * 2); g.fill();
  }),
  // 안개: 옅은 뭉게 여럿을 겹쳐 얼룩지게. 가장자리는 완전히 녹는다
  fog: (k) => picture(256, (g, R) => {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, d = R * 0.6 * Math.sqrt(i / 26), r = R * (0.24 + 0.14 * ((i * 7) % 5) / 4), x = Math.cos(a) * d, y = Math.sin(a) * d;
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, `${k.main}48`); f.addColorStop(0.5, `${k.main}20`); f.addColorStop(1, `${k.main}00`);
      g.fillStyle = f; g.fillRect(-R, -R, R * 2, R * 2);
    }
  }),
  // 반짝이: 네 갈래로 뾰족한 빛
  spark: (k) => picture(64, (g, R) => {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 - PI / 2, r = R * (i % 2 ? 0.2 : 0.74); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath();
    g.lineWidth = 9; g.strokeStyle = k.main; g.stroke();
    g.fillStyle = k.main; g.fill();
  }),
  // 방울: 위가 뾰족하고 아래가 둥글다
  drop: (k) => picture(64, (g, R) => {
    const r = R * 0.5;
    g.beginPath();
    g.moveTo(0, -R * 0.72); g.bezierCurveTo(r * 0.5, -R * 0.2, r, R * 0.05, r, R * 0.3);
    g.arc(0, R * 0.3, r, 0, PI); g.bezierCurveTo(-r, R * 0.05, -r * 0.5, -R * 0.2, 0, -R * 0.72);
    g.closePath();
    g.lineWidth = 9; g.strokeStyle = k.main; g.stroke();
    g.fillStyle = k.main; g.fill();
  }),
  plus: (k) => picture(64, (g, R) => {
    const r = R * 0.7, w = R * 0.25;
    g.beginPath();
    for (const [a, b] of [[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]]) g.lineTo(a, b);
    g.closePath();
    g.lineWidth = 11; g.strokeStyle = k.main; g.stroke(); // 테두리 색 없이 모서리만 둥글린다
    g.fillStyle = k.main; g.fill();
  }),
};

// ── 조각 ── 늘 카메라를 보는 그림 한 장. 다 쓰면 모아 두었다가 다시 쓴다
let scene = null;
const live = [], spare = {}, tex = {};
const PLANE = new THREE.PlaneGeometry(1, 1);
const BIT = { heal: 'plus', bless: 'star', protect: 'shield', song: 'note', brave: 'note', swift: 'note', wish: 'spark', mana: 'drop', hsong: 'note', holy: 'spark' }; // 흩날리는 조각: 힐은 더하기, 축복은 별, 보호는 방패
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
// 셰이더 미리 준비용 견본 (main.js warmJobs): 조각 · 몸 둘레를 도는 조각 · 바닥 고리
export function samples() {
  const g = new THREE.Group(), map = tex.star_bless ??= DRAW.star(C.bless);
  const mat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map });
  g.add(new THREE.Mesh(PLANE, mat()), new THREE.InstancedMesh(PLANE, mat(), 1), waveMesh(), waveMesh(FOG));
  return g;
}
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
  waveAll(dt);
  floatAll(dt);
}

const v = new THREE.Vector3();
const toCam = (m, d) => { if (FX.cam) m.position.addScaledVector(v.set(0, 0, 1).applyQuaternion(FX.cam.quaternion), d); }; // 보는 쪽으로 d 만큼 당긴다
const seen = (char) => !!char?.root.visible && !!char.root.parent?.visible; // 용병은 다른 맵에 있으면 담긴 묶음째 숨는다

// 기 모으기: 가는 빛줄기 몇 가닥이 십자가 구슬로 모인다 (main.js 기 모으기 표와 같은 값)
export const GATHER = {
  heal: { at: 0.03, tip: '초록구슬', dur: 0.24, rate: 32, life: 0.15, radius: [0.25, 0.45], colors: [0xffffff, 0x9ff0ac, 0x4fd06a] },
  bless: { at: 0.03, tip: '초록구슬', dur: 0.34, rate: 32, life: 0.17, radius: [0.3, 0.5], colors: [0xffffff, 0xffe58a, 0xffc02e] },
  protect: { at: 0.03, tip: '초록구슬', dur: 0.3, rate: 32, life: 0.16, radius: [0.3, 0.5], colors: [0xffffff, 0xbfe8ff, 0x5fb8f0] },
  wish: { at: 0.03, tip: '초록구슬', dur: 0.4, rate: 40, life: 0.18, radius: [0.35, 0.6], colors: [0xffffff, 0xfff0a8, 0xffcf40] }, // 축원: 더 넓게, 더 오래 모인다
  holy: { at: 0.03, tip: '속대끝', dur: 0.3, rate: 36, life: 0.16, radius: [0.3, 0.55], colors: [0xffffff, 0xfff6cf, 0xffd86a] }, // 성령 축복: 메이스를 쥔 손으로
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
// 보호: 지팡이를 세운 순간 하늘빛 고리가 발밑에서 radius m (닿는 넓이)까지 바닥을 따라 퍼진다. 바깥 끝은 또렷하고 안쪽은 투명하게 녹는다
const WAVE_T = 0.75; // 초
const waves = [];
// 고리 모양: in 안쪽 반지름 (바깥은 1) · color(u) 안쪽 0 → 바깥 1 의 [r, g, b, a]
const WAVE = { in: 0.8, color: (u) => [0.05 + 0.3 * u, 0.45 + 0.3 * u, 0.95, u ** 2.2], geo: null, spare: [] };
const SOUND = { in: 0.93, color: (u) => [0.55, 0.86, 1, Math.sin(PI * u) ** 1.5], geo: null, spare: [] }; // 가는 줄: 안팎이 모두 부드럽게 녹는다
const GOLD = { in: 0.7, color: (u) => [1, 0.66 + 0.33 * u * u, 0.08 + 0.8 * u ** 3, u ** 1.3], geo: null, spare: [] }; // 축원: 금빛 고리 (보호보다 두껍게). 안쪽은 짙은 금빛, 바깥 끝은 밝은 흰 금빛이라 모래 위에서도 보인다
const CHIME = { in: 0.9, color: (u) => [0.42, 0.93, 0.5, Math.sin(PI * u) ** 1.5], geo: null, spare: [] }; // 치유의 노래: 초록 음파
// 치유의 오라 안개: 땅과 똑같은 그물(같은 칸·같은 꼭짓점 자리)에 그림만 돌리고 키운다. 그물이 어긋나면 설산처럼 급히 꺾이는 땅에서 군데군데 묻혀 구멍이 난다
const FOG_HALF = 12; // m: 그물의 반 너비. 오라 10m + 꼭짓점 자리에 맞추며 밀리는 만큼 (2의 배수)
const fogGeos = {};
const fogGeo = () => (fogGeos[GROUND.step] ??= new THREE.PlaneGeometry(FOG_HALF * 2, FOG_HALF * 2, (FOG_HALF * 2) / GROUND.step, (FOG_HALF * 2) / GROUND.step).rotateX(-PI / 2));
const FOG = { map: 'fog_aura', get geo() { return fogGeo(); }, spare: [] };
function layFog(m, char, r, turn) { // r: 안개 반지름(m)
  layAt(m, char);
  const { x, z } = m.position, snap = (a) => Math.round(a / GROUND.step) * GROUND.step;
  m.geometry = fogGeo();
  m.position.x = snap(x); m.position.z = snap(z);
  const ox = m.position.x - x - FOG_HALF, oy = z - m.position.z - FOG_HALF, c = Math.cos(turn) / (2 * r), s = Math.sin(turn) / (2 * r), W = FOG_HALF * 2; // 그물의 uv(0~1) → 캐릭터에서 잰 자리 → 돌린 그림
  m.material.map.matrix.set(c * W, s * W, 0.5 + c * ox + s * oy, -s * W, c * W, 0.5 - s * ox + c * oy, 0, 0, 1);
}
// 땅을 따라 휜다 (materials.js basic: 둥근 지평선·언덕): 평평한 판이면 먼 쪽이 땅에서 뜨거나 비탈에 묻힌다
// 땅에 바짝 붙인다: 높이 띄우면 발목을 자르고 지나가 발목에서 나오는 것처럼 보인다 (겹침 깜빡임은 polygonOffset으로)
const LOW = 0.01; // m
const layAt = (m, char) => { const p = char.root.position; m.position.set(p.x, (char.standY ?? 0) + LOW, p.z); }; // 휘기 전 평평한 땅 기준 높이. 화면 밖 친구는 root 높이가 멈춰 있어 쓰지 않는다 (걸어가면 안개가 땅에서 어긋난다)
function waveMesh(R = WAVE) {
  if (!R.geo) {
    R.geo = new THREE.RingGeometry(R.in, 1, 96, 4).rotateX(-PI / 2);
    const p = R.geo.attributes.position, c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) c.set(R.color(clamp((Math.hypot(p.getX(i), p.getZ(i)) - R.in) / (1 - R.in))), i * 4);
    R.geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
  }
  const look = R.map ? { map: tex[R.map] ??= DRAW.fog(C.aura) } : { vertexColors: true };
  if (look.map) look.map.matrixAutoUpdate = false; // 돌리고 키우는 것은 layFog 가 한다
  const m = new THREE.Mesh(R.geo, basic('#ffffff', { ...look, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.renderOrder = 2;
  m.frustumCulled = false; // 셰이더에서 휘므로 three 가 아는 자리와 다르다
  m.raycast = () => {};
  return m;
}
function ring(R, char, life, fn) { // fn(m, k): k = 0 → 1
  if (!scene || !seen(char)) return;
  const m = R.spare.pop() ?? waveMesh(R);
  layAt(m, char);
  m.visible = false;
  scene.add(m);
  waves.push({ R, char, m, t: 0, life, fn });
}
export function wave(char, radius) {
  ring(WAVE, char, WAVE_T, (m, k) => {
    m.scale.setScalar(Math.max(0.05, radius * out3(k / 0.75)));
    m.material.opacity = 0.9 * (1 - smooth((k - 0.45) / 0.55));
  });
}
// 축원: 십장을 다 든 순간 금빛 고리가 발밑에서 radius m 까지 퍼진다
export function bloom(char, radius) {
  ring(GOLD, char, 0.95, (m, k) => {
    m.scale.setScalar(Math.max(0.05, radius * out3(k / 0.8)));
    m.material.opacity = 0.95 * (1 - smooth((k - 0.5) / 0.5));
  });
}
// 치유의 노래: 초록 음파 고리 둘이 잇달아 radius m 까지 번진다
export function chime(char, radius) {
  for (const wait of [0, 0.32]) ring(CHIME, char, 1.3 + wait, (m, k0) => {
    const k = Math.max(0, (k0 * (1.3 + wait) - wait) / 1.3);
    m.scale.setScalar(Math.max(0.05, radius * (1 - (1 - k) ** 1.6)));
    m.material.opacity = k > 0 ? 0.85 * smooth(k / 0.12) * (1 - k) ** 1.2 : 0;
  });
}
// 축원·성령 축복을 받은 사람: 머리 위에서 빛줄기가 한 번 내려온다 (세로로 길게 늘인 둥근 빛)
export function beam(char, kind) {
  if (!seen(char)) return;
  piece('glow', 'beam', 0.8, (m, k) => {
    const p = char.root.position, down = out3(k / 0.4);
    m.position.set(p.x, p.y + 3.6 - 2 * down, p.z);
    m.scale.set(0.6 - 0.25 * k, 4 * (0.3 + 0.7 * down), 1);
    m.material.opacity = 0.8 * smooth(k / 0.1) * (1 - smooth((k - 0.45) / 0.55));
  });
  piece('glow', kind, 0.8, (m, k) => { // 그 둘레에 번지는 금빛
    const p = char.root.position, down = out3(k / 0.4);
    m.position.set(p.x, p.y + 3.6 - 2 * down, p.z);
    m.scale.set(1.25 - 0.4 * k, 4.4 * (0.3 + 0.7 * down), 1);
    m.material.opacity = 0.4 * smooth(k / 0.1) * (1 - smooth((k - 0.45) / 0.55));
  });
}
// 신나는 가락: 들려줄 때마다 음유시인 발밑에서 가는 음파 고리 하나가 radius m (닿는 넓이)까지 번지며 멀어질수록 옅어진다
export function sound(char, radius) {
  if (waves.some((w) => w.R === SOUND && w.char === char && w.t < 0.3)) return; // 막 퍼지기 시작했으면 건너뛴다: 다른 탭에 가 있는 동안 소식이 밀려도 겹치지 않게. 다 사라질 때까지 기다리면 느린 기기에서는 하나씩 걸러진다
  ring(SOUND, char, 1.4, (m, k) => {
    layAt(m, char); // 걸어가도 따라간다
    m.scale.setScalar(Math.max(0.05, radius * (1 - (1 - k) ** 1.6))); // 거의 고른 빠르기로 나아가다 끝에서 조금 느려진다
    m.material.opacity = 0.85 * smooth(k / 0.12) * (1 - k) ** 1.2;
  });
}
function waveAll(dt) {
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i], k = (w.t += dt) / w.life;
    if (k >= 1) { w.m.removeFromParent(); w.R.spare.push(w.m); waves.splice(i, 1); continue; }
    w.m.visible = true;
    w.fn(w.m, k);
  }
}
// 치유의 오라: 회복할 때마다 사제 발밑에서 옅은 안개가 radius m (닿는 넓이)까지 바닥에 깔리며 천천히 번졌다가 스러진다
export function mist(char, radius) {
  if (waves.some((w) => w.R === FOG)) return; // 한 번에 하나만: 화면을 넓게 덮어 겹치는 만큼 무겁다 (사제가 여럿이거나 다른 탭에 가 있는 동안 소식이 밀렸을 때)
  const turn = Math.random() * PI * 2;
  ring(FOG, char, 3.6, (m, k) => {
    layFog(m, char, radius * (0.25 + 0.75 * out3(k)), turn + k * 0.5);
    m.material.opacity = smooth(k / 0.25) * (1 - smooth((k - 0.4) / 0.6));
  });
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

// ── 버프가 이어지는 동안 몸 둘레를 천천히 떠다니는 조각: 축복은 별, 용기·신속의 노래는 음표, 보호는 방패 (둥근 막이 다 깎인 뒤에만) ── 반 전체가 받아도 종류마다 한 번에 그린다
const EACH = 4, MAX = 160;
// on: 캐릭터 → { from 나타나는 때, until 끝나는 때 } (ms) · spin 도는 빠르기 · r 반지름 · y 높이 · 둘을 함께 받아도 겹치지 않게 서로 반대로, 다른 높이로 돈다
const FLOAT = {
  bless: { on: new Map(), mesh: null, spin: 0.9, r: 0.58, y: 0.45, size: 0.12 },
  brave: { on: new Map(), mesh: null, spin: -0.75, r: 0.68, y: 0.6, size: 0.16 },
  swift: { on: new Map(), mesh: null, spin: 2.4, r: 0.56, y: 0.2, size: 0.14 }, // 다리 높이에서 빠르게
  protect: { on: new Map(), mesh: null, spin: 0.6, r: 0.66, y: 0.4, size: 0.24, wait: (char, now) => char.shieldUntil > now }, // wait: 이러는 동안은 나오지 않는다
  wish: { on: new Map(), mesh: null, spin: -0.45, r: 0.74, y: 0.85, size: 0.17 }, // 축원: 가슴 높이에서 천천히 도는 금빛 반짝이
  hsong: { on: new Map(), mesh: null, spin: 0.55, r: 0.62, y: 0.3, size: 0.15 }, // 치유의 노래: 초록 음표
};
let time = 0;
const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), size = new THREE.Vector3(), flat = new THREE.Quaternion();
export function floatOn(char, kind, sec) {
  const now = performance.now(), { on } = FLOAT[kind];
  if (char) on.set(char, { from: on.get(char)?.from ?? now + 700, until: now + sec * 1000 }); // 받는 순간의 조각이 떠오른 뒤에 나온다 · 이어 받으면 끊기지 않는다
}
export function floatOff(char, kind) { FLOAT[kind].on.delete(char); }
function floatAll(dt) {
  if (!scene) return;
  time += dt;
  for (const kind in FLOAT) floatKind(kind, FLOAT[kind]);
}
function floatKind(kind, F) {
  if (!F.on.size && !F.mesh?.visible) return;
  if (!F.mesh) {
    F.mesh = new THREE.InstancedMesh(PLANE, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: tex[`${BIT[kind]}_${kind}`] ??= DRAW[BIT[kind]](C[kind]) }), MAX);
    F.mesh.frustumCulled = false;
    F.mesh.renderOrder = 3;
    F.mesh.raycast = () => {};
    scene.add(F.mesh);
  }
  const now = performance.now(), face = FX.cam?.quaternion ?? flat;
  let n = 0;
  for (const [char, b] of F.on) {
    if (now >= b.until || !char.root.parent) { F.on.delete(char); continue; }
    if (F.wait?.(char, now)) b.from = now + 150;
    if (!seen(char) || char.anim === ANIM.FAINT) continue; // 쓰러지면 버프도 풀린다
    const show = smooth((now - b.from) / 500) * smooth((b.until - now) / 800) * (char.stealthA ?? 1); // 은신하면 조각도 함께 옅어지듯 작아진다
    if (show < 0.01) continue;
    const p = char.root.position;
    for (let i = 0; i < EACH && n < MAX; i++) {
      const a = time * F.spin + (i / EACH) * PI * 2, r = F.r + 0.06 * Math.sin(time * 1.3 + i * 2);
      pos.set(p.x + Math.sin(a) * r, p.y + F.y + (i % 2) * 0.5 + 0.13 * Math.sin(time * 1.7 + i * 1.9), p.z + Math.cos(a) * r);
      F.mesh.setMatrixAt(n++, m4.compose(pos, face, size.setScalar((F.size + 0.02 * Math.sin(time * 4 + i * 2.3)) * show)));
    }
  }
  F.mesh.count = n;
  F.mesh.visible = n > 0;
  F.mesh.instanceMatrix.needsUpdate = true;
}
