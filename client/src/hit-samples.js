// 타격 이펙트 시안: 주민이 몽둥이로 날개콩을 때리는 한 장면을 칸마다 똑같이 보여 주고, 맞는 순간 튀는 것만 바꾼다
// ③이 지금 게임에 들어간 별(fx.js 의 hitStars), ①은 그 전 별(star), 나머지는 이 화면에서만 쓰는 시안. 세 번째 타는 치명타(더 크게)
import * as THREE from 'three';
import { FX } from './fx.js';
import { createVillager, PRESETS } from './villager/villager.js';
import { syncToon } from './villager/toon.js';
import { createNalgaekong } from './monsters/nalgaekong.js';

const PI = Math.PI;
const LINE = '#4a3525'; // 캐릭터 외곽선과 같은 짙은 갈색
const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
const out3 = (k) => 1 - (1 - clamp01(k)) ** 3;
const outBack = (t, s = 2) => { t = clamp01(t) - 1; return 1 + (s + 1) * t * t * t + s * t * t; };
// 톡 커졌다가(grow 까지) 끝무렵(from 부터) 오그라드는 크기
const pop = (k, grow = 0.2, from = 0.55) => Math.max(0.0001, outBack(k / grow) * (1 - sm(k, from, 1)));

// ── 그림판: 모양마다 한 번만 그려 두고 돌려쓴다 ──
const SIZE = 256;
function draw(fn) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  g.translate(SIZE / 2, SIZE / 2);
  g.lineJoin = g.lineCap = 'round';
  fn(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const cache = new Map();
const tex = (key, fn) => { if (!cache.has(key)) cache.set(key, draw(fn)); return cache.get(key); };

// 가시 모양 길: n갈래, 바깥 반지름 R(갈래마다 조금씩 다르게), 안쪽 r
const spiky = (g, n, R, r, vary = 0.18, seed = 1) => {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * PI * 2 - PI / 2;
    const w = i % 2 ? r : R * (1 - vary * (0.5 + 0.5 * Math.sin(i * 2.7 + seed)));
    g.lineTo(Math.cos(a) * w, Math.sin(a) * w);
  }
  g.closePath();
};
const boom = (seed) => tex(`boom${seed}`, (g) => {
  spiky(g, 9, 116, 62, 0.3, seed); g.lineWidth = 14; g.strokeStyle = LINE; g.stroke(); g.fillStyle = '#ff8a2a'; g.fill();
  spiky(g, 9, 92, 50, 0.3, seed); g.fillStyle = '#ffd93b'; g.fill();
  spiky(g, 9, 58, 32, 0.3, seed); g.fillStyle = '#ffffff'; g.fill();
});
// 속이 빈 가시 모양: 터진 뒤 가장자리만 남아 흩어지는 두 번째 장면
const boomHollow = (seed) => tex(`hollow${seed}`, (g) => {
  spiky(g, 9, 116, 66, 0.3, seed); g.lineWidth = 12; g.strokeStyle = LINE; g.stroke(); g.fillStyle = '#ffb43a'; g.fill();
  spiky(g, 9, 84, 52, 0.3, seed); g.lineWidth = 9; g.stroke();
  g.globalCompositeOperation = 'destination-out'; g.fill();
});
const spike = () => tex('spike', (g) => {
  g.beginPath(); g.moveTo(0, -108); g.lineTo(34, 84); g.lineTo(-34, 84); g.closePath();
  g.lineWidth = 26; g.strokeStyle = LINE; g.stroke(); g.fillStyle = '#ffd93b'; g.fill();
});
const ringTex = (color, w = 16, line = false) => tex(`ring${color}${w}${line}`, (g) => {
  g.beginPath(); g.arc(0, 0, 100, 0, PI * 2);
  if (line) { g.lineWidth = w + 14; g.strokeStyle = LINE; g.stroke(); }
  g.lineWidth = w; g.strokeStyle = color; g.stroke();
});
// 빛살: 양 끝이 뾰족한 가는 붓 자국 (세로로 길다)
const ray = (color, edge) => tex(`ray${color}`, (g) => {
  const leaf = (w, h) => { g.beginPath(); g.moveTo(0, -h); g.quadraticCurveTo(w, h * 0.25, 0, h); g.quadraticCurveTo(-w, h * 0.25, 0, -h); g.closePath(); };
  leaf(104, 124); g.fillStyle = edge; g.fill();
  leaf(62, 108); g.fillStyle = color; g.fill();
});
const glow = (color) => tex(`glow${color}`, (g) => {
  const c = new THREE.Color(color), s = `${Math.round(c.r ** (1 / 2.2) * 255)},${Math.round(c.g ** (1 / 2.2) * 255)},${Math.round(c.b ** (1 / 2.2) * 255)}`;
  const G = g.createRadialGradient(0, 0, 0, 0, 0, 126);
  G.addColorStop(0, `rgba(${s},1)`); G.addColorStop(0.45, `rgba(${s},.85)`); G.addColorStop(1, `rgba(${s},0)`);
  g.fillStyle = G; g.fillRect(-128, -128, 256, 256);
});
// 베인 자국: 살짝 휜 초승달 (가로로 길다)
const slash = () => tex('slash', (g) => {
  const moon = (h, top, bot) => { g.beginPath(); g.moveTo(-h, 22); g.quadraticCurveTo(0, top, h, 22); g.quadraticCurveTo(0, bot, -h, 22); g.closePath(); };
  moon(124, -122, 34); g.fillStyle = '#ff9a3c'; g.fill();
  moon(117, -98, 22); g.fillStyle = '#ffe98a'; g.fill();
  moon(106, -74, 6); g.fillStyle = '#ffffff'; g.fill();
});
const disc = (color) => tex(`disc${color}`, (g) => { g.beginPath(); g.arc(0, 0, 120, 0, PI * 2); g.fillStyle = color; g.fill(); });
// 물방울: 위가 뾰족한 방울
const drop = (color, light) => tex(`drop${color}`, (g) => {
  g.beginPath(); g.moveTo(0, -108); g.bezierCurveTo(26, -52, 74, -8, 74, 38); g.arc(0, 38, 74, 0, PI); g.bezierCurveTo(-74, -8, -26, -52, 0, -108); g.closePath();
  g.lineWidth = 24; g.strokeStyle = LINE; g.stroke(); g.fillStyle = color; g.fill();
  g.beginPath(); g.ellipse(-28, 40, 15, 26, 0.35, 0, PI * 2); g.fillStyle = light; g.fill();
});
// 색연필 낙서: 같은 그림을 세 번 다시 그린 듯 흔들리는 세 장 (f = 0·1·2)
function pencil(g, pts, color, w) {
  g.strokeStyle = color;
  for (let pass = 0; pass < 3; pass++) {
    g.lineWidth = w * (pass ? 0.5 : 1); g.globalAlpha = pass ? 0.75 : 1;
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x + rand(-w, w) * 0.28, y + rand(-w, w) * 0.28);
    g.stroke();
  }
  g.globalAlpha = 1;
}
const scribble = (f) => tex(`scribble${f}`, (g) => {
  const n = 9;
  const star = [];
  for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * PI * 2 + f * 0.1, r = i % 2 ? 42 : 78 + ((i * 7 + f * 5) % 5) * 4; star.push([Math.cos(a) * r, Math.sin(a) * r]); }
  g.beginPath(); for (const [x, y] of star) g.lineTo(x, y); g.closePath(); g.fillStyle = '#fff3b0'; g.fill();
  // 속은 비스듬히 문지른 노란 색칠
  g.save(); g.clip();
  for (let y = -110; y < 120; y += 13) pencil(g, [[-90, y + 30], [90, y - 30]], '#ffc928', 6);
  g.restore();
  pencil(g, star, '#e8442e', 11);
  // 둘레의 짧은 줄
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * PI * 2 + f * 0.1 + PI / (n * 2), s = 90 + (i % 2) * 5, e = 112 + (i % 3) * 5;
    pencil(g, [[Math.cos(a) * s, Math.sin(a) * s], [Math.cos(a) * e, Math.sin(a) * e]], i % 2 ? '#ff8a2a' : '#e8442e', 9);
  }
  // 종이 결: 군데군데 색이 빠진다
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1500; i++) { g.globalAlpha = rand(0.2, 0.7); g.fillRect(rand(-128, 128), rand(-128, 128), 1.6, 1.6); }
});

// ── 조각: 카메라를 보는 그림 한 장. 자리(x, y)는 화면에서 본 오른쪽·위쪽(m) ──
const PLANE = new THREE.PlaneGeometry(1, 1);
function piece(c, map, life, tick, { wait = 0, layer = 0 } = {}) {
  const m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); // 피해 숫자처럼 땅·몸에 안 가린다
  m.renderOrder = 10 + layer;
  m.visible = false;
  c.fx.add(m);
  c.list.push({ m, t: -wait, life, tick });
  return m;
}
function updatePieces(c, dt) {
  c.list = c.list.filter((p) => {
    p.t += dt;
    if (p.t >= p.life) { p.m.removeFromParent(); p.m.material.dispose(); return false; }
    if (p.t >= 0) { p.m.visible = true; p.tick(p.m, p.t / p.life, p.t); }
    return true;
  });
}
// 바깥으로 튀는 조각: 처음 빠르고 금방 느려진다. g 는 떨어지는 힘
const fly = (a, dist, g = 0, from = 0.1) => (m, k, t) => {
  const d = from + dist * out3(k);
  m.position.set(Math.cos(a) * d, Math.sin(a) * d - g * t * t, 0);
};
const around = (n, i, jitter = 0.25) => (i / n) * PI * 2 + rand(-jitter, jitter);

// ── 시안 ── fire(c, big): big 은 치명타
const SAMPLES = [
  {
    title: '① 바로 전 별', text: '크기가 비슷한 별이 사방으로 똑같이 튄다. 치명타는 개수만 는다.',
    fire(c, big) { FX.burst('star', big ? 14 : 8, HIT.x, HIT.y, HIT.z, { floor: 0, spread: PI, power: big ? 1.2 : 0.8 }); },
  },
  {
    title: '② 만화 펑', text: '뾰족한 폭발 모양이 팍 터졌다가 속이 비며 사라진다. 가장 힘 있고 또렷하다.',
    fire(c, big) {
      const S = big ? 1.55 : 1.05, seed = Math.floor(rand(1, 4)), turn = rand(-0.4, 0.4);
      piece(c, boom(seed), 0.13, (m, k) => { m.rotation.z = turn; m.scale.setScalar(S * (0.45 + 0.55 * outBack(k / 0.6))); }, { layer: 2 });
      piece(c, boomHollow(seed), 0.17, (m, k) => { m.rotation.z = turn; m.scale.setScalar(S * (1 + 0.22 * out3(k))); m.material.opacity = 1 - sm(k, 0.35, 1); }, { wait: 0.13, layer: 2 });
      const n = big ? 8 : 5;
      for (let i = 0; i < n; i++) {
        const a = around(n, i), go = fly(a, S * rand(0.5, 0.68), 0, 0.3 * S), s = rand(0.13, 0.19) * (big ? 1.2 : 1);
        piece(c, spike(), rand(0.28, 0.38), (m, k, t) => { go(m, k, t); m.rotation.z = a - PI / 2; m.scale.set(s * 0.8 * pop(k, 0.1, 0.4), s * 1.5 * pop(k, 0.1, 0.4), 1); }, { wait: 0.05, layer: 1 });
      }
    },
  },
  {
    title: '③ 새 별 (크기·치명타)', text: '크고 작은 별이 섞여 사방으로 튄다. 치명타는 주황 별. 지금 게임에 들어간 것.',
    fire(c, big) { FX3.hitStars(HIT.x, HIT.y, HIT.z, { floor: 0, crit: big }); },
  },
  {
    title: '④ 빛살', text: '하얗게 번쩍하고 가는 빛줄기가 사방으로 뻗는다. 깔끔하고 빠른 액션 게임 느낌.',
    fire(c, big) {
      const S = big ? 1.35 : 0.88, n = big ? 14 : 9, turn = rand(0, PI);
      piece(c, glow('#fff7d0'), 0.16, (m, k) => { m.scale.setScalar(S * 0.95 * (0.6 + 0.4 * out3(k * 2))); m.material.opacity = 1 - sm(k, 0.3, 1); }, { layer: 1 });
      piece(c, ringTex('#fff3b8', 9), 0.26, (m, k) => { m.scale.setScalar(S * (0.3 + 1.1 * out3(k))); m.material.opacity = 1 - sm(k, 0.25, 1); });
      for (let i = 0; i < n; i++) {
        const a = turn + around(n, i, 0.16), long = i % 2 ? 0.62 : 1, L = S * 0.62 * long, d0 = S * 0.18, d1 = S * (0.38 + 0.42 * long);
        piece(c, ray('#ffffff', '#ffb52e'), 0.24 + 0.06 * long, (m, k) => {
          const d = d0 + (d1 - d0) * out3(k);
          m.position.set(Math.cos(a) * d, Math.sin(a) * d, 0); m.rotation.z = a - PI / 2;
          m.scale.set(S * 0.12 * (1 - k * k), L * Math.max(0.01, out3(k * 5) * (1 - sm(k, 0.4, 1))), 1);
        }, { layer: 2 });
      }
    },
  },
  {
    title: '⑤ 베기 자국', text: '맞은 자리에 초승달 자국이 쓱 그어진다. 치명타는 엇갈려 두 번. 검·단검에 특히 잘 맞는다.',
    fire(c, big) {
      const S = big ? 1.75 : 1.35;
      const cut = (a, wait) => {
        piece(c, slash(), 0.26, (m, k) => {
          m.rotation.z = a; m.scale.set(S * (0.35 + 0.65 * out3(k * 3.5)), S * 0.62 * (1 - sm(k, 0.3, 1)) + 0.001, 1);
          m.position.set(0, 0, 0);
        }, { wait, layer: 2 });
        for (let i = 0; i < 5; i++) {
          const b = a + (i % 2 ? 0 : PI) + rand(-0.5, 0.5), go = fly(b, S * rand(0.3, 0.6), 0.5, 0.2), s = rand(0.1, 0.16);
          piece(c, ray('#ffffff', '#ff9a3c'), rand(0.25, 0.36), (m, k, t) => { go(m, k, t); m.rotation.z = b - PI / 2; m.scale.set(s * 0.5 * (1 - k), s * 2 * (1 - k * k), 1); }, { wait: wait + 0.03, layer: 1 });
        }
      };
      const a = rand(0.45, 0.7) * (c.n++ % 2 ? 1 : -1);
      cut(a, 0);
      if (big) cut(-a, 0.07);
    },
  },
  {
    title: '⑥ 몽실 구름', text: '폭신한 구름이 퐁 부풀었다 흩어진다. 가장 부드럽고 아프지 않아 보인다.',
    fire(c, big) {
      const S = big ? 1.35 : 1, n = big ? 10 : 8, turn = rand(0, PI);
      const puff = (a, d, s, life) => {
        // 외곽선을 먼저 모두 깔고 흰 속을 위에 덮어 한 덩어리 구름으로 보이게
        const at = (m, k, w) => { const r = d * out3(k); m.position.set(Math.cos(a) * r, Math.sin(a) * r + 0.12 * k, 0); m.scale.setScalar(Math.max(0.0001, s * pop(k, 0.22, 0.3) + w * (k < 0.92 ? 1 : 0))); };
        piece(c, disc(LINE), life, (m, k) => at(m, k, 0.05), { layer: 1 });
        piece(c, disc('#efe6da'), life, (m, k) => at(m, k, 0), { layer: 2 });
        piece(c, disc('#ffffff'), life, (m, k) => { at(m, k, 0); m.position.x -= s * 0.05; m.position.y += s * 0.07; m.scale.multiplyScalar(0.84); }, { layer: 3 });
      };
      puff(0, 0, 0.62 * S, 0.36);
      for (let i = 0; i < n; i++) puff(turn + around(n, i, 0.15), rand(0.22, 0.32) * S, rand(0.3, 0.46) * S, rand(0.36, 0.46));
      for (let i = 0; i < n; i++) {
        const a = turn + around(n, i), go = fly(a, 0.26 * S, 0, 0.46 * S), s = 0.22 * S;
        piece(c, ray('#fffdf2', LINE), 0.26, (m, k, t) => { go(m, k, t); m.rotation.z = a - PI / 2; m.scale.set(s * 0.4, s * pop(k, 0.2, 0.4), 1); }, { layer: 0 });
      }
    },
  },
  {
    title: '⑦ 색연필 낙서', text: '종이에 쓱쓱 그린 듯한 불꽃이 파르르 떨린다. 게임 아이콘의 색연필 그림과 한 식구.',
    fire(c, big) {
      const S = big ? 1.75 : 1.2, turn = rand(0, PI), life = big ? 0.42 : 0.34;
      piece(c, scribble(0), life, (m, k, t) => {
        m.material.map = scribble(Math.floor(t / 0.06) % 3);
        m.rotation.z = turn + Math.floor(t / 0.06) * 0.12; m.scale.setScalar(S * (0.5 + 0.5 * outBack(k / 0.25)) * (1 - 0.9 * sm(k, 0.72, 1)));
      }, { layer: 2 });
    },
  },
  {
    title: '⑧ 물방울 톡', text: '물풍선이 터지듯 방울이 튀어 떨어진다. 색을 바꾸면 불·얼음·독 같은 속성 표시로도 쓸 수 있다.',
    fire(c, big) {
      const S = big ? 1.3 : 1, n = big ? 12 : 8;
      piece(c, ringTex('#e4f8ff', 13), 0.2, (m, k) => { m.scale.set(S * (0.3 + 0.95 * out3(k)), S * (0.3 + 0.95 * out3(k)), 1); m.material.opacity = 1 - sm(k, 0.35, 1); });
      for (let i = 0; i < n; i++) {
        const a = PI * (0.5 + ((i + 0.5) / n - 0.5) * 1.7) + rand(-0.12, 0.12), v = rand(1.9, 2.9) * S, s = rand(0.13, 0.24) * S, G = 7;
        const C = i % 3 === 2 ? ['#d6f4ff', '#ffffff'] : i % 3 ? ['#38a9f0', '#c9efff'] : ['#6fcbff', '#e9f9ff'];
        piece(c, drop(...C), rand(0.42, 0.56), (m, k, t) => {
          m.position.set(Math.cos(a) * (0.12 + v * t * 0.75), Math.sin(a) * (0.12 + v * t) - G * t * t / 2, 0);
          m.rotation.z = Math.atan2(Math.sin(a) * v - G * t, Math.cos(a) * v * 0.75) - PI / 2; // 뾰족한 끝이 날아가는 반대쪽
          m.rotation.z += PI;
          m.scale.set(s * pop(k, 0.12, 0.6), s * 1.25 * pop(k, 0.12, 0.6), 1);
        }, { layer: 1 + i });
      }
    },
  },
];

// ── 화면 ── 주민·몬스터는 하나뿐이고, 칸을 그릴 때마다 그 칸의 효과만 보이게 한다
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setScissorTest(true);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9dc86');
scene.add(new THREE.HemisphereLight(0xfff6ec, 0x9cc98a, 1.65)); // 게임과 같은 빛 (main.js)
const sun = new THREE.DirectionalLight(0xfff3dc, 2.0);
sun.position.set(-3, 6, 5);
scene.add(sun);
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#a9dc86', roughness: 1 })));
for (const [x, r] of [[-0.75, 0.42], [0.62, 0.36]]) { // 발밑 그림자
  const s = new THREE.Mesh(new THREE.CircleGeometry(r, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#5d8a45', transparent: true, opacity: 0.45 }));
  s.position.set(x, 0.01, 0); scene.add(s);
}
const hero = createVillager(PRESETS.boy);
hero.root.scale.setScalar(1.7);
hero.root.position.set(-0.75, 0, 0);
hero.root.rotation.y = PI / 2;
hero.equip('club');
scene.add(hero.root);
const monFx = new THREE.Group();
scene.add(monFx);
const mon = createNalgaekong({ fxParent: monFx, outlineScale: 0.65 });
mon.root.scale.setScalar(5.1);
mon.root.position.set(0.62, 0, 0);
mon.root.rotation.y = -PI / 2;
scene.add(mon.root);
const HIT = new THREE.Vector3(0.45, 0.45, 0.1);

const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
let far = false;
const aim = () => { // 가까이: 휠로 당긴 거리 · 멀리: 게임에 처음 들어왔을 때 거리(약 15.6m)
  const d = far ? 15.6 : 4.6, pitch = far ? 0.747 : 0.36;
  cam.position.set(0.15, 0.62 + Math.sin(pitch) * d, Math.cos(pitch) * d);
  cam.lookAt(0.15, far ? 0.5 : 0.82, 0);
  cam.updateMatrixWorld();
};
aim();
FX.init(scene);
FX.cam = cam;
const FX3 = Object.assign(Object.create(FX), { nums: [], shakes: [] }); // ③ 전용 알갱이 그릇
FX3.init(scene);

const grid = document.getElementById('grid');
const cells = SAMPLES.map((s, i) => {
  const fx = new THREE.Group();
  fx.visible = false;
  scene.add(fx);
  const el = document.createElement('div');
  el.className = 'cell';
  el.innerHTML = `<h2>${s.title}</h2><p>${s.text}</p>`;
  grid.appendChild(el);
  const c = { s, fx, el, list: [], n: 0 };
  el.onclick = () => { solo = solo === c ? null : c; layout(); };
  return c;
});

let solo = null; // 눌러서 크게 보는 칸
let pair = true; // ①·③만 나란히 (바로 전 별과 새 별)
const shown = () => (solo ? [solo] : pair ? [cells[0], cells[2]] : cells);
function layout() {
  renderer.setSize(innerWidth, innerHeight, false);
  const L = shown();
  const cols = solo ? 1 : pair || innerWidth < innerHeight ? 2 : 4;
  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  grid.style.gridTemplateRows = `repeat(${Math.ceil(L.length / cols)}, 1fr)`;
  for (const c of cells) c.el.style.display = L.includes(c) ? '' : 'none';
}
addEventListener('resize', () => { layout(); render(); }); // 멈춰 둔 장면도 크기가 바뀌면 다시 그린다
layout();

const star = FX.pools.star.mesh, star3 = FX3.pools.star.mesh; // ①·③이 쓰는 알갱이
function render() {
  const H = innerHeight;
  const starOn = star.visible, star3On = star3.visible;
  for (const c of shown()) {
    const r = c.el.getBoundingClientRect();
    renderer.setViewport(r.left, H - r.bottom, r.width, r.height);
    renderer.setScissor(r.left, H - r.bottom, r.width, r.height);
    cam.aspect = r.width / r.height;
    cam.updateProjectionMatrix();
    c.fx.visible = true;
    star.visible = starOn && c === cells[0];
    star3.visible = star3On && c === cells[2];
    renderer.render(scene, cam);
    c.fx.visible = false;
  }
  star.visible = starOn;
  star3.visible = star3On;
}

// ── 반복: 1타 → 2타 → 3타(치명타) → 잠깐 쉼 ──
const COMBO = [['clubSmash', 1.0], ['clubSmash2', 1.0], ['clubSmash3', 1.6]];
let beat = -1, left = 0.4, t = 0, speed = 1, paused = false, hits = 0;
const toward = new THREE.Vector3();
function hit() {
  const big = beat === 2;
  hits++;
  mon.play('hit');
  FX.hitstop(big ? 0.08 : 0.04);
  FX.damage(big ? `${Math.floor(rand(24, 30))}!` : `${Math.floor(rand(11, 16))}`, HIT.x + 0.1, HIT.y + 0.75, HIT.z, big ? '#ff8a3a' : '#fff27a', big ? 1.0 : 0.72);
  toward.set(0, 0, 1).applyQuaternion(cam.quaternion);
  for (const c of cells) {
    c.fx.position.copy(HIT).addScaledVector(toward, 0.5); // 몸에 묻히지 않게 보는 쪽으로 당긴다
    c.fx.quaternion.copy(cam.quaternion);
    c.s.fire(c, big);
  }
}
function step(real) {
  const dt = FX.simDt(real);
  t += dt;
  left -= dt;
  if (left <= 0) {
    beat = (beat + 1) % COMBO.length;
    left = COMBO[beat][1];
    hero.setAction(COMBO[beat][0], hit);
  }
  hero.update(t, dt);
  mon.update(dt);
  syncToon(hero.root, true, 0.65);
  FX3.update(dt);
  FX.update(dt); // ①은 게임처럼 맞는 순간 함께 멈칫한다
  for (const c of cells) updatePieces(c, real);
}

for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => {
  speed = +b.dataset.speed;
  document.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('on', x === b));
};
const pauseBtn = document.getElementById('pause');
pauseBtn.onclick = () => { paused = !paused; pauseBtn.classList.toggle('on', paused); pauseBtn.textContent = paused ? '이어 보기' : '멈춤'; };
const pairBtn = document.getElementById('pair');
pairBtn.classList.toggle('on', pair);
pairBtn.onclick = () => { pair = !pair; solo = null; pairBtn.classList.toggle('on', pair); layout(); };
const farBtn = document.getElementById('far');
farBtn.onclick = () => { far = !far; farBtn.classList.toggle('on', far); aim(); };

const clock = new THREE.Clock();
const loop = () => {
  const d = Math.min(clock.getDelta(), 0.05) * speed;
  if (!paused) step(d);
  render();
};
// 확인용: ?still=타수,초 → 그 번째 타격에서 몇 초 지난 장면에 멈춰 둔다 (예: ?still=3,0.08)
const still = new URLSearchParams(location.search).get('still');
const freeze = (n, sec) => {
  renderer.setAnimationLoop(null);
  const goal = hits + n;
  for (let i = 0; i < 5000 && hits < goal; i++) step(1 / 120);
  for (let s = 0; s < sec; s += 1 / 120) step(1 / 120);
  render();
};
if (still) freeze(...still.split(',').map(Number));
else renderer.setAnimationLoop(loop);
window.hitSamples = { step, render, freeze, cells, play: () => renderer.setAnimationLoop(loop) };
