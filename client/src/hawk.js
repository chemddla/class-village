// 사냥매 (사냥꾼 Lv 40 패시브) 모형: 어깨가 넓고 뒤가 가는 몸 · 노란 눈과 눈두덩 · 갈고리 부리 · 끝이 손가락처럼 갈라진 날개 · 부채 꽁지. 늘 떠 있으므로 원점은 몸 가운데
// 깃털 색 셋(FEATHERS) 중 하나. 동작: 맴돌기(fly) · 날갯짓하며 쫓기(flap) · 내리꽂기(dive) · 발톱으로 채기(strike)
// 몸 묶음·얼굴은 monsters/forestkit.js. 어디로 날지는 hunt-hawk.js · 눈으로 점검은 _hawk.html
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture, disposeTree } from './villager/textures.js';
import { createCritter, PI, seg, smooth, lerp, loft, taperTube } from './monsters/forestkit.js';

// back 등·덮깃 · wing 날개깃 · belly 배 · mark 배·등 무늬 · tip 날개 끝·꽁지 끝 · pattern 배 줄무늬(bars) · 등 점무늬(dots) · 옅은 잿빛 점(flecks)
export const FEATHERS = [
  { name: '참매', back: '#71859a', wing: '#5d7086', belly: '#f6f3ec', mark: '#8b98a6', tip: '#3f4d5e', pattern: 'bars' },
  { name: '황조롱이', back: '#c4743f', wing: '#a95f30', belly: '#f5e2bf', mark: '#3d2b20', tip: '#3d2b20', pattern: 'dots' },
  { name: '흰매', back: '#faf8f3', wing: '#eeebe4', belly: '#ffffff', mark: '#c5cbd2', tip: '#8f99a5', pattern: 'flecks' },
];
// 실제 새의 비율 (FEATHERS 와 같은 차례: 참매 · 황조롱이 · 흰 큰매). 몸길이(부리 끝~꽁지 끝)를 1로 본 값
// span 날개 편 너비 · tail 꽁지 · chord 날개 폭 · arm 어깨~손목 / 어깨~끝 · hand 첫째날개깃 [각도, 길이 몫] (안쪽부터). 참매는 넓고 끝이 둥글며 갈라지고, 매 무리는 길고 뾰족하다
const BUILD = [
  { span: 1.9, tail: 0.42, chord: 0.4, arm: 0.36, finger: 2.3, wide: 0.92, hand: [[1.42, 0.55], [1.18, 0.64], [0.94, 0.77], [0.71, 0.91], [0.49, 1], [0.27, 0.9]] },
  { span: 2.07, tail: 0.45, chord: 0.31, arm: 0.32, finger: 1.7, wide: 1.35, hand: [[1.42, 0.41], [1.21, 0.44], [1.01, 0.5], [0.82, 0.58], [0.64, 0.68], [0.47, 0.79], [0.32, 0.91], [0.18, 1]] },
  { span: 2.2, tail: 0.42, chord: 0.36, arm: 0.33, finger: 1.8, wide: 1.3, hand: [[1.42, 0.46], [1.21, 0.5], [1.01, 0.56], [0.82, 0.64], [0.64, 0.74], [0.47, 0.84], [0.32, 0.93], [0.19, 1]] },
];
const TRUNK = 0.105, SIZE = 0.77; // 부리 끝~허리 길이 (그리는 단위) · 다 그린 뒤 줄이는 크기 (날개가 길어진 만큼)
export const HAWK_MOTIONS = {
  fly: { label: '맴돌기', loop: true },
  flap: { label: '쫓아가기', loop: true },
  dive: { label: '내리꽂기', loop: true },
  strike: { label: '채기', dur: 0.5 },
};

export function createHawk({ coat = 0, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '사냥매', motions: HAWK_MOTIONS, top: 0.05, outlineScale: outlineScale / SIZE, lift: 0 });
  const { core, add, mat, hooks } = C, K = FEATHERS[coat % FEATHERS.length], B = BUILD[coat % BUILD.length], LEN = TRUNK / (1 - B.tail), ss = THREE.MathUtils.smoothstep;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const col = Object.fromEntries(['back', 'wing', 'belly', 'mark', 'tip'].map((k) => [k, new THREE.Color(K[k])]));
  const banded = K.pattern !== 'flecks', FLECK = col.mark.clone().lerp(col.tip, 0.35); // 흰매는 띠 대신 옅은 점
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, out = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); out.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
    return g;
  };
  // 깃 한 장: (x, z) 에서 a(라디안, 0 옆으로 · PI/2 뒤로) 쪽으로 뻗는 납작한 잎. w 반폭 · th 반두께
  // shade(c, t, up): 뿌리 0 → 끝 1 자리와 위·아랫면에 따라 색. 길이를 따라 고리를 촘촘히 두어 띠무늬가 또렷하다
  const leaf = ({ x, y = 0, z, a, len, w, th = 0.0009, base = 0.55, tip = 3, curl = 0, roll = 0 }, shade, n = 14) => {
    const S = 6, pos = [], cs = [], idx = [], c = new THREE.Color(), dx = Math.cos(a), dz = -Math.sin(a);
    for (let i = 0; i <= n; i++) {
      const t = i / n, k = Math.sqrt(Math.max(0, 1 - t ** tip)) * lerp(base, 1, ss(t, 0, 0.45)) * Math.sqrt(Math.min(1, t * 12)) + 0.02;
      for (let j = 0; j < S; j++) {
        const q = (j / S) * PI * 2, u = Math.cos(q) * w * k, v = Math.sin(q) * th * Math.min(1, k * 1.6) * (roll ? lerp(0.35, 1, ss(t, 0.4, 0.7)) : 1);
        pos.push(x + dx * len * t - dz * u, y + v + curl * t * t + roll * u * ss(t, 0.5, 0.8), z + dz * len * t + dx * u);
        shade(c, t, Math.sin(q));
        cs.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) {
      const p = i * S + j, q = i * S + ((j + 1) % S);
      idx.push(p, p + S, q, q, p + S, q + S);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const mirror = (g, s) => { // 왼쪽 날개: 좌우로 뒤집고 면 방향도 되돌린다
    if (s > 0) return g;
    g.scale(-1, 1, 1);
    const i = g.index.array;
    for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
    g.computeVertexNormals();
    return g;
  };
  // 날개깃 색: 윗면은 날개 색, 아랫면은 배 색이 비친다. 끝은 짙고, 무늬 있는 매는 가로띠
  const quill = (dark, n) => (c, t, up) => {
    c.copy(col.wing);
    if (up < -0.1) c.lerp(col.belly, 0.6);
    if (banded) c.lerp(col.tip, 0.5 * ss(Math.sin(t * PI * 2 * n), 0.25, 0.6) * ss(t, 0.15, 0.3));
    else if (up > -0.1) c.lerp(FLECK, 0.75 * ss(Math.sin(t * PI * 2 * n), 0.35, 0.7) * ss(t, 0.3, 0.45));
    c.lerp(col.tip, 0.95 * ss(t, dark, dark + 0.14));
  };

  // 몸: 어깨가 넓고 꽁지 쪽으로 가늘어지며 납작해지는 물방울 (+Z 가 앞). 배는 밝게, 등은 짙게
  const torso = new THREE.Group();
  torso.scale.setScalar(SIZE);
  core.add(torso);
  { // 등 점무늬 · 가슴 줄무늬는 그림으로 입힌다 (꼭짓점 색으로는 네모나게 뭉갠다). 그림 왼쪽 반은 등, 오른쪽 반은 배를 위에서 내려다본 모습
    const map = canvasTexture(`hawkBody:${K.name}`, 512, 512, (g, w, h) => {
      const X = (x, half) => (0.25 + half * 0.5 + (x / 0.046) * 0.5) * w, Z = (z) => (1 - (z + 0.057) / 0.1) * h, U = h / 0.1;
      const M = banded ? col.mark : FLECK, ink = (base) => { const c = new THREE.Color(M.r / base.r, M.g / base.g, M.b / base.b); c.r = Math.min(1, c.r); c.g = Math.min(1, c.g); c.b = Math.min(1, c.b); return c.getStyle(); };
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      const drops = (half, k, a) => { // 깃 끝마다 하나씩 어긋나게 놓인 물방울 점
        g.globalAlpha = a; g.fillStyle = ink(half ? col.belly : col.back);
        for (let i = 0, z = 0.026; z > -0.042; z -= 0.0078, i++) for (let j = -3; j <= 3; j++) {
          const x = (j + (i & 1) * 0.5) * 0.0066, wide = 0.0155 * (1 - 0.55 * ss(-z, 0.005, 0.04));
          if (Math.abs(x) > wide) continue;
          const s = k * U * (1 - 0.25 * ss(-z, 0, 0.035)), cx = X(x, half), cy = Z(z);
          g.beginPath(); g.moveTo(cx, cy - 0.0021 * s); g.quadraticCurveTo(cx + 0.0021 * s * 0.55, cy, cx, cy + 0.0019 * s); g.quadraticCurveTo(cx - 0.0021 * s * 0.55, cy, cx, cy - 0.0021 * s); g.fill();
          g.beginPath(); g.ellipse(cx, cy + 0.0007 * s, 0.00115 * s * 0.55, 0.0012 * s, 0, 0, PI * 2); g.fill();
        }
      };
      if (K.pattern === 'dots') { drops(0, 1.15, 0.95); drops(1, 1.05, 0.7); }
      else if (!banded) drops(0, 1.3, 0.9);
      else { // 가슴을 가로지르는 물결 줄: 끝으로 갈수록 가늘게
        g.globalAlpha = 0.85; g.fillStyle = ink(col.belly);
        for (let z = 0.026; z > -0.036; z -= 0.0062) {
          const wide = 0.0165 * (1 - 0.5 * ss(-z, 0.005, 0.04)), y = Z(z), b = 0.0022 * U, m = 0.0027 * U;
          g.beginPath(); g.moveTo(X(-wide, 1), y - b); g.quadraticCurveTo(X(0, 1), y + b, X(wide, 1), y - b); g.quadraticCurveTo(X(0, 1), y + b + m * 2, X(-wide, 1), y - b); g.fill();
        }
      }
    });
    const g = loft([
      { z: 0.04, w: 0.0082, ht: 0.0075, hb: 0.0082, y: 0.0072 },
      { z: 0.03, w: 0.0138, ht: 0.0118, hb: 0.014, y: 0.004 },
      { z: 0.016, w: 0.0182, ht: 0.015, hb: 0.0176, y: 0.0014 },
      { z: 0, w: 0.0176, ht: 0.0143, hb: 0.0164, y: 0.0005 },
      { z: -0.018, w: 0.0142, ht: 0.0112, hb: 0.0126, y: 0.0012 },
      { z: -0.035, w: 0.0102, ht: 0.0071, hb: 0.008, y: 0.0024 },
      { z: -0.049, w: 0.0072, ht: 0.0035, hb: 0.0041, y: 0.0034 },
      { z: -0.056, w: 0.0045, ht: 0.0014, hb: 0.0018, y: 0.0038 },
    ], (c, sy) => c.copy(col.back).lerp(col.belly, ss(-sy, -0.1, 0.12)), { sub: 7, n: 2.15, seg: 40 }).toNonIndexed();
    const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i += 3) {
      const half = N.getY(i) + N.getY(i + 1) + N.getY(i + 2) > 0 ? 0 : 1; // 세모마다 등·배 그림 중 하나
      for (let k = i; k < i + 3; k++) { uv[k * 2] = 0.25 + half * 0.5 + (P.getX(k) / 0.046) * 0.5; uv[k * 2 + 1] = (P.getZ(k) + 0.057) / 0.1; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    add(g, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true, map }), torso, '몸');
  }
  // 꽁지: 깃 일곱 장을 활짝 편 부채 한 덩어리. 오므릴 때는 옆으로 좁힌다
  const tail = new THREE.Group();
  tail.position.set(0, 0.003, -0.039);
  torso.add(tail);
  add(mergeGeometries([-3, -2, -1, 0, 1, 2, 3].map((k) => leaf({ x: k * 0.0008, y: 0.0005 * (3 - Math.abs(k)) - 0.0004, th: 0.0006, z: 0.002, a: PI / 2 + k * 0.115, len: LEN * B.tail + 0.0057 - 0.002 * Math.abs(k), w: 0.0076, tip: 7 }, (c, t, up) => {
    quill(0.84, 4.2)(c, t, up);
    c.lerp(col.belly, 0.75 * ss(t, 0.95, 0.99)); // 맨 끝 밝은 테
  }, 18))), PAINT, tail, '꽁지', 0.0014);

  add(mergeGeometries([ // 위·아래 꽁지 덮깃: 허리에서 꽁지로 이어지는 자리를 가린다
    ...[-1, 1, 0].map((k) => leaf({ x: k * 0.0036, y: 0.0052 + 0.0005 * (1 - Math.abs(k)), z: 0.007, a: PI / 2 + k * 0.1, len: 0.03 + 0.004 * (1 - Math.abs(k)), w: 0.0056, th: 0.0013, base: 0.85, tip: 3, curl: -0.0022 }, (c, tt) => c.copy(col.back).lerp(col.wing, 0.8 * ss(tt, 0.35, 0.9)), 9)),
    ...[-1, 1].map((k) => leaf({ x: k * 0.0028, y: -0.0028, z: 0.008, a: PI / 2 + k * 0.08, len: 0.031, w: 0.0054, th: 0.0016, base: 0.9, tip: 3, curl: 0.0014 }, (c) => c.copy(col.belly), 9)),
  ]), PAINT, tail, '꽁지 덮깃', 0.0009);

  // 머리는 둥근 공, 목은 그 뒤를 감싸 어깨로 흘러드는 덮개. 목은 몸에 붙어 있어 고개를 숙이거나 돌려도 벌어지지 않는다
  const head = new THREE.Group();
  const HS = 0.72; // 머리 크기: 실제 비율에 가깝게 (얼굴이 보이게 아주 조금만 크게)
  head.position.set(0, 0.0098, 0.042);
  head.scale.setScalar(HS);
  torso.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0178, 0.0162, 0.0184] };
  // 눈두덩: 부리 옆에서 관자놀이로 비스듬히 오르는 둔덕. 따로 붙인 눈썹이 아니라 머리뼈가 솟은 것
  const browY = (side) => 0.0066 + (side - 0.0035) * 0.24;
  const brow = (x, y) => { const side = Math.abs(x); return 0.0013 * Math.exp(-(((y - browY(side)) / 0.0021) ** 2)) * ss(side, 0.002, 0.006) * (1 - ss(side, 0.0125, 0.0165)); };
  const skull = sph(1, 44, 34).rotateX(PI / 2).scale(...HEAD.r), KP = skull.attributes.position, kn = new THREE.Vector3();
  for (let i = 0; i < KP.count; i++) if (KP.getZ(i) > 0) {
    const x = KP.getX(i), y = KP.getY(i), z = KP.getZ(i), b = brow(x, y);
    kn.set(x / HEAD.r[0] ** 2, y / HEAD.r[1] ** 2, z / HEAD.r[2] ** 2).normalize().multiplyScalar(b);
    KP.setXYZ(i, x + kn.x, y + kn.y, z + kn.z);
  }
  skull.computeVertexNormals();
  const nape = sph(1, 28, 20).rotateX(PI / 2), SP = nape.attributes.position;
  for (let i = 0; i < SP.count; i++) { // 뒤쪽 반은 오므리지 않고 목으로 늘이고, 앞쪽 반은 머리 속에 감춘다
    let x = SP.getX(i), y = SP.getY(i), z = SP.getZ(i), drop = 0;
    if (z < 0) {
      const q = -z, k = (1 - q ** 5) ** 0.2 / Math.max(1e-3, Math.sqrt(1 - q * q)), grow = ss(q, 0.05, 0.95);
      x *= k * (1 + 0.34 * grow); y *= k * (1 + 0.18 * grow); z *= 1.7; drop = 0.0085 * ss(q, 0.05, 1);
    } else { x *= 1 - 0.3 * z; y *= 1 - 0.3 * z; z *= 0.8; }
    SP.setXYZ(i, x * HEAD.r[0], y * HEAD.r[1] - drop, z * HEAD.r[2]);
  }
  nape.computeVertexNormals();
  const headCoat = (c, x, y, z) => { // 이마·뒤통수는 등 색, 볼·턱은 배 색. 목으로 갈수록 경계가 내려가 몸의 경계와 만난다
    const side = Math.abs(x), front = ss(z, -0.009, 0.004), line = -0.0015 - 0.0085 * ss(-z, 0, 0.022);
    c.copy(col.back).lerp(col.belly, ss(line - y, -0.0016, 0.0022));
    if (K.pattern === 'bars') { // 참매: 눈 위 흰 눈썹 줄 + 눈 뒤 짙은 줄. 목덜미로 가며 스러진다
      c.lerp(col.tip, 0.65 * ss(-y, -0.0062, -0.0042) * (1 - ss(-y, 0.0004, 0.003)) * ss(side, 0.0085, 0.012) * front);
      c.lerp(col.belly, 0.9 * (1 - ss(Math.abs(y - browY(side) - 0.0012), 0.0006, 0.0022)) * ss(side, 0.0065, 0.0095) * front);
    } else if (K.pattern === 'dots') { // 황조롱이: 눈 밑으로 흐르는 수염 줄
      c.lerp(col.mark, 0.85 * ss(-y, 0, 0.002) * (1 - ss(-y, 0.0085, 0.012)) * (1 - ss(Math.abs(side - 0.0112), 0.001, 0.003)) * ss(z, 0, 0.003));
    } else c.lerp(col.mark, 0.6 * (1 - ss(Math.abs(y - 0.0005), 0.001, 0.0035)) * ss(side, 0.0125, 0.0145) * front); // 흰매: 눈 뒤 옅은 잿빛 줄
  };
  add(paint(skull, headCoat), PAINT, head, '머리');
  add(paint(nape, headCoat).scale(HS, HS, HS).translate(...head.position.toArray()), PAINT, torso, '목');
  // 눈: 노란 눈동자를 위 눈꺼풀이 비스듬히 덮는다. calm 평소 · focus 노려봄 · closed 깜빡임. 왼쪽 눈(-x 가 바깥) 기준으로 그리고 오른쪽은 뒤집는다
  const INK = '#33241c', LID = { calm: [-7.5, -15.5, -4], focus: [-6.5, -8.5, 0.5] }; // 눈꺼풀 [바깥 끝, 가운데, 안쪽 끝] 높이
  const eyeMap = (kind, s) => canvasTexture(`hawkEye:${kind}:${s}`, 128, 128, (g, w, h) => {
    g.translate(w / 2, h / 2); g.scale((s < 0 ? 1 : -1) * w / 44, h / 44); g.lineCap = g.lineJoin = 'round';
    if (kind === 'closed') {
      g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(0, 8, 12, 3.5); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
      return;
    }
    const [a, m, b] = LID[kind];
    const open = () => { g.beginPath(); g.moveTo(-12.5, a); g.quadraticCurveTo(-1, m, 12.5, b); g.bezierCurveTo(13, 8, 7, 12.5, 0, 12.5); g.bezierCurveTo(-8, 12.5, -13.5, 6, -12.5, a); g.closePath(); };
    g.save(); open(); g.clip();
    const iris = g.createRadialGradient(0.5, 1, 4, 0.5, 1, 13);
    iris.addColorStop(0, '#ffdf6b'); iris.addColorStop(0.65, '#ffc63a'); iris.addColorStop(1, '#e8951f');
    g.fillStyle = iris; g.fillRect(-22, -22, 44, 44);
    g.beginPath(); g.ellipse(0.8, 1.2, 6.8, 7.2, 0, 0, PI * 2); g.fillStyle = '#231712'; g.fill();
    const shade = g.createLinearGradient(0, m * 0.6, 0, m * 0.6 + 8); // 눈꺼풀 그늘
    shade.addColorStop(0, 'rgba(60,30,10,0.55)'); shade.addColorStop(1, 'rgba(60,30,10,0)');
    g.fillStyle = shade; g.fillRect(-22, -22, 44, 44);
    g.restore();
    g.beginPath(); g.ellipse(-2, kind === 'calm' ? -2.4 : -0.6, 2.5, 2.5, 0, 0, PI * 2); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill();
    open(); g.lineWidth = 1.7; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(-14.5, a + 0.8); g.quadraticCurveTo(-1, m - 1.4, 13.5, b + 0.6); g.quadraticCurveTo(-1, m + 2.6, -14.5, a + 0.8); // 위 눈꺼풀: 가운데가 두껍고 양 끝이 가는 선
    g.fillStyle = INK; g.fill(); g.lineWidth = 1.1; g.stroke();
  });
  const EYE = { size: 0.0172, x: 0.0098, y: 0.0016 };
  const eyes = [-1, 1].map((s) => {
    const g = new THREE.PlaneGeometry(EYE.size, EYE.size, 14, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // 판을 머리 겉면(눈두덩까지)에 딱 붙게 휜다
      const x = s * EYE.x + p.getX(i), y = EYE.y + p.getY(i), v = C.onShape(HEAD, x, y, 0.0004 + brow(x, y)).p;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const m = add(g, new THREE.MeshStandardMaterial({ map: eyeMap('calm', s), transparent: true, depthWrite: false, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -3 }), head, '눈');
    m.castShadow = false; m.renderOrder = 1;
    return { m, s, kind: 'calm' };
  });
  const cK = new THREE.Color('#f6bd3c'), cT = new THREE.Color('#3d3733');
  add(taperTube([[0, -0.0024, 0.0135], [0, -0.0008, 0.021], [0, -0.0028, 0.0272], [0, -0.0106, 0.0282]], (t) => 0.0062 * (1 - t) ** 0.85 + 0.0004, (c, t) => c.copy(cK).lerp(cT, ss(t, 0.6, 0.74)), { n: 20, seg: 12, cap: true }), PAINT, head, '부리', 0.0014);

  // 날개: 어깨에서 끝까지 깃의 자리·각도·길이가 한 흐름으로 이어진다. 안쪽 일곱은 팔의 둘째날개깃, 나머지는 손의 첫째날개깃. 비율은 BUILD
  // 덮깃은 앞전에서 깃 위까지 감싸는 한 장짜리 살(sheet) 두 겹. 날개 하나가 통째로 휘는 메시라 손목·어깨에 이음매가 없다
  const HALF = LEN * B.span / 2 - 0.0125, ARM = HALF * B.arm, CHORD = LEN * B.chord, SEC = CHORD - 0.0125, WID = CHORD * 0.125; // 어깨~끝 · 어깨~손목 · 날개 폭 · 둘째날개깃 길이 · 깃 반폭
  const NS = 7, front = (x) => 0.0085 + 0.0045 * ss(x, -0.004, ARM); // 앞전: 손목이 살짝 앞으로 나온다
  const quills = [];
  for (let i = 0; i < NS; i++) { const x = 0.001 + (i / NS) * ARM; quills.push({ x, z: front(x) - 0.007, a: 1.64 - i * 0.034, len: SEC * (0.84 + 0.14 * Math.min(1, i / 2.5) + 0.004 * i), w: Math.max(WID, ARM * 0.115), tip: 4.5, curl: 0, dark: 0.88 }); }
  B.hand.forEach(([a, k], i) => { const w = WID * (a < 0.8 ? B.wide : 1.12), x = ARM + i * 0.0018; quills.push({ x, z: front(x) - 0.0035 - w * Math.cos(a) * 0.9, a, k, w, tip: a < 0.8 ? B.finger : 3.2, curl: 0.0011 * i, dark: a < 0.8 ? 0.68 : 0.84 }); });
  const HAND = Math.min(...quills.slice(NS).map((q) => (HALF - q.x) / (Math.cos(q.a) * q.k)));
  for (const q of quills) if (q.k) q.len = HAND * q.k;
  const LAST = quills.length - 1, along = (key, u) => { // 깃 사이 자리 u 의 값 (이웃 깃을 매끈하게 잇는다)
    const i = Math.min(LAST - 1, Math.floor(u)), f = u - i, v = (k) => quills[Math.max(0, Math.min(LAST, k))][key], [a, b, c, d] = [v(i - 1), v(i), v(i + 1), v(i + 2)];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  };
  // 뼈 몫 [몸, 팔, 안쪽 깃, 손]: 어깨 쪽은 몸에 붙들리고 손목 둘레는 팔과 손을 조금씩 나눠 따라간다
  const share = (u, feather) => { const h = ss(u, NS - 4.2, NS + 2.2), b = 0.6 * (1 - ss(u, 0, 1.6)) * (1 - h), r = 1 - h - b; return [b, feather ? 0 : r, feather ? r : 0, h]; };
  const hush = (g, f) => { const n = g.attributes.position.count, o = []; for (let v = 0; v < n; v++) o.push(f(v)); return g.setAttribute('noLine', new THREE.Float32BufferAttribute(o, 1)); }; // 덮여서 안 보일 자리의 외곽선을 지운다 (비치면 잔금이 된다)
  const skin = (g, f) => { const n = g.attributes.position.count, w = [], k = []; for (let v = 0; v < n; v++) { w.push(...f(v)); k.push(0, 1, 2, 3); } g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(k, 4)); return g; };
  const edge = (() => { // 앞전 선: 어깨 → 손목 → 맨 바깥 깃의 앞 가장자리로 녹아든다
    const q = quills[LAST], L = q.len * 0.66, ex = q.x + Math.cos(q.a) * L + Math.sin(q.a) * q.w * 0.55, ez = q.z - Math.sin(q.a) * L + Math.cos(q.a) * q.w * 0.55;
    return (u) => {
      if (u <= NS - 1) { const x = along('x', u) - 0.004 * (1 - ss(u, 0, 1)); return [x, front(x)]; }
      const x0 = along('x', NS - 1), z0 = front(x0), v = (u - NS + 1) / (LAST - NS + 1), mx = x0 + (ex - x0) * 0.45, mz = z0 + 0.0015;
      return [(1 - v) ** 2 * x0 + 2 * v * (1 - v) * mx + v * v * ex, (1 - v) ** 2 * z0 + 2 * v * (1 - v) * mz + v * v * ez];
    };
  })();
  const R = [1, 0.93, 0.76, 0.5, 0.28, 0.12, 0.03, 0];
  const sheet = ({ reach, thick, tint, sub = 4 }) => { // reach(u): 깃 길이의 몇 몫까지 덮나 · thick 앞쪽 반두께 · tint 날개 색이 섞이는 정도
    const W = R.length * 2 - 2, n = LAST * sub, pos = [], cs = [], idx = [], us = [], c = new THREE.Color();
    for (let i = 0; i <= n; i++) {
      const u = i / sub, h = u / LAST, lobe = (u % 1) * 2 - 1, k = reach(h) * (1 - lerp(0.17, 0.07, ss(h, 0.4, 0.6)) * (1 - Math.sqrt(Math.max(0, 1 - lobe * lobe)))), [px, pz] = edge(u);
      const a = along('a', u), L = along('len', u) * k, end = ss(u, LAST - 2.2, LAST), tx = lerp(along('x', u) + Math.cos(a) * L, px, end), tz = lerp(along('z', u) - Math.sin(a) * L, pz, end), T = thick * lerp(1, 0.45, ss(h, 0.35, 1)) * (1 - 0.6 * end);
      for (let j = 0; j < W; j++) {
        const up = j < R.length ? 1 : -1, q = R[j < R.length ? j : W - j], y = Math.max(T * (1 - 0.72 * ss(q, 0.12, 0.95)), 0.0013 * (1 - 0.7 * end)) * Math.sqrt(Math.min(1, q * 7)) * (q === 1 ? 0.6 : 1);
        pos.push(lerp(px, tx, q), (q === 0 ? 0 : up * y) + along('curl', u) * (k * q) ** 2, lerp(pz, tz, q));
        c.copy(col.back).lerp(col.wing, Math.max(tint * ss(q, 0.3, 0.8) * ss(u, 0.4, 2.6), ss(h, 0.6, 1)));
        if (q === 0) c.lerp(col.belly, 0.35); else if (up < 0) c.copy(col.belly).lerp(col.wing, 0.14 + 0.2 * tint);
        else if (!banded) c.lerp(FLECK, 0.6 * ss(q, 0.6, 0.78) * (1 - ss(q, 0.85, 0.98)));
        if (up > 0) c.lerp(banded ? col.tip : FLECK, 0.5 * ss(q, 0.84, 1) * (1 - end) * ss(u, 0.4, 2.2)); // 깃 끝마다 옅은 그늘: 겹친 결이 보인다
        cs.push(c.r, c.g, c.b); us.push(u);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < W; j++) { const p = i * W + j, q = i * W + ((j + 1) % W); idx.push(p, q, p + W, q, q + W, p + W); }
    for (const [o, f] of [[0, 1], [n * W, 0]]) for (let j = 1; j < W - 1; j++) f ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals();
    return hush(skin(g, (v) => share(us[v], false)), (v) => { const j = v % W, q = R[j < R.length ? j : W - j]; return ss(q, 0.08, 0.3); });
  };
  const SX = 0.0125, SY = 0.0106, SZ = 0.0205; // 어깨 자리
  const wings = [-1, 1].map((s) => {
    const bone = (parent, x = 0, y = 0, z = 0) => { const b = new THREE.Bone(); b.position.set(s * x, y, z); parent.add(b); return b; };
    const hold = bone(torso, SX, SY, SZ), g = bone(torso, SX, SY, SZ), sec = bone(g), out = bone(g, ARM, 0, 0.002);
    const geo = mirror(mergeGeometries([
      ...quills.map((q, i) => { const w = share(i, true); const n = i < NS ? 12 : 14; return hush(skin(leaf({ ...q, th: 0.0008, roll: 0.26 }, quill(q.dark, 3.3), n), () => w), (v) => 1 - ss(Math.floor(v / 6) / n, 0.42, 0.6)); }),
      sheet({ reach: (h) => lerp(0.63, 0.5, ss(h, 0.45, 1)), thick: 0.0032, tint: 0.55 }),
      sheet({ reach: (h) => lerp(0.4, 0.46, ss(h, 0.5, 1)), thick: 0.0046, tint: 0.12 }),
    ]).translate(SX, SY, SZ), s);
    const m = new THREE.SkinnedMesh(geo, PAINT);
    m.name = '날개'; m.userData.outlineWidth = 0.0013; m.castShadow = true;
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), HALF * 1.3); // 어떻게 휘어도 이 안
    torso.add(m);
    C.root.updateMatrixWorld(true);
    m.bind(new THREE.Skeleton([hold, g, sec, out]));
    return { hold, g, out, sec, m, s };
  });

  // 다리: 깃털 바지와 큼직한 노란 발, 짙은 갈고리 발톱. 뒤로 접었다가 챌 때 앞으로 뻗는다
  const LEGM = mat('#f6bd3c', 0.6), NAIL = mat('#3d3733', 0.5), legs = [-1, 1].map((s) => {
    const g = new THREE.Group(), foot = new THREE.Group();
    g.position.set(s * 0.008, -0.0118, -0.008);
    torso.add(g);
    add(paint(sph(1, 18, 14).scale(0.0064, 0.0112, 0.0072).translate(0, -0.0035, 0), (c, x, y) => { c.copy(col.belly); if (K.pattern === 'bars') c.lerp(col.mark, 0.6 * ss(Math.sin(y * 1100), 0.3, 0.7)); }), PAINT, g, '허벅지', 0.0014);
    add(new THREE.CylinderGeometry(0.0023, 0.0023, 0.011, 10).translate(0, -0.0165, 0), LEGM, g, '정강이', 0.0012);
    foot.position.y = -0.0215;
    g.add(foot);
    const toes = [sph(0.0027, 10, 8)], nails = [];
    for (const a of [-0.6, 0, 0.6, PI]) {
      const L = a === PI ? 0.0055 : 0.0085, put = (q) => q.rotateX(0.3).rotateY(a);
      toes.push(put(new THREE.CapsuleGeometry(0.0022, L, 3, 8).rotateX(PI / 2).translate(0, 0, L / 2)));
      nails.push(put(new THREE.ConeGeometry(0.0018, 0.0062, 8).rotateX(PI / 2 + 0.75).translate(0, -0.0016, L + 0.0035)));
    }
    add(mergeGeometries(toes), LEGM, foot, '발', 0.0012);
    add(mergeGeometries(nails), NAIL, foot, '발톱', 0.0006);
    return { g, foot, s };
  });

  // P 에 더하는 것: flap 날갯짓(위로 +) · tip 날개 끝 꺾임 · fold 접기 · twist 날개 비틀기(앞전 들기 +) · claw 발톱 뻗기 · fan 꽁지 펴기 · hx 고개 · level 고개를 바로 드는 정도
  let beat = 0, bank = 0, pitch = 0, look = 0, rate = 1;
  hooks.breath = 2.6;
  hooks.blend = (a, b) => (b === 'dive' ? 0.13 : b === 'strike' ? 0.09 : 0.28);
  // 날갯짓 한 번: 내릴 때는 활짝 펴고, 올릴 때는 손목을 살짝 접어 올린다. 끝은 팔보다 늦게 따라온다
  const stroke = (P, amp, k = 1) => {
    const up = smooth(Math.max(0, Math.cos(beat - 0.25)));
    P.flap += amp * Math.sin(beat); P.tip += amp * 0.7 * Math.sin(beat - 1.35); P.fold += 0.24 * up * k; P.twist += 0.16 * Math.cos(beat) * k; P.y -= 0.0065 * amp * Math.sin(beat - 0.3); P.rx += 0.05 * amp * Math.cos(beat); P.fan += 0.12 * amp * Math.sin(beat + 0.8);
  };
  hooks.pose = (P, { state, u, t, dt }) => {
    Object.assign(P, { flap: 0.1, tip: 0.06, fold: 0, twist: 0, claw: 0, fan: 0.35, hx: 0.08, level: 0.7, rz: bank, rx: pitch, hy: look, sy: 1, sxz: 1 });
    if (state === 'idle' || state === 'fly') { // 두세 번 퍼덕이고 길게 미끄러진다
      const c = t % 3.6, on = smooth(seg(c, 0, 0.35)) * (1 - smooth(seg(c, 0.9, 1.45)));
      beat += dt * lerp(9, 13, on) * rate; // 힘을 빼며 느려지다가 미끄러진다
      P.flap = 0.17 + 0.025 * Math.sin(t * 2.1); P.tip = 0.13 + 0.03 * Math.sin(t * 2.1 - 0.8); P.fan = 0.6 - 0.2 * on; P.y = 0.0015 * Math.sin(t * 1.7); P.rz = bank + 0.05 * Math.sin(t * 1.1) * (1 - on); P.hy = look + 0.16 * Math.sin(t * 0.8); // 바람을 타고 살짝 기우뚱하며 아래를 살핀다
      stroke(P, 0.55 * on, on);
      return true;
    }
    if (state === 'flap') {
      beat += dt * 16.5 * rate;
      P.flap = 0.14; P.tip = 0.06; P.eyes = 'angry'; P.fan = 0.2; P.hx = 0;
      stroke(P, 0.62);
      return true;
    }
    if (state === 'dive') { // 날개를 접고 화살처럼 → 닿기 직전 발톱을 내민다
      P.fold = 1 - 0.03 * Math.sin(u * 40); P.flap = -0.34; P.tip = 0.1; P.fan = 0; P.hx = 0.05; P.level = 0.25; P.eyes = 'angry'; P.claw = 0.75 * smooth(seg(u, 0.12, 0.24));
      return true;
    }
    if (state === 'strike') { // 몸을 젖혀 발톱을 내뻗고 날개를 활짝 세워 멈췄다가 힘차게 솟는다
      const k = 1 - smooth(seg(u, 0.12, 0.42));
      beat = u < 0.12 ? PI / 2 : beat + dt * 15; // 날개를 치켜든 데서 이어 내리친다
      P.claw = k; P.rx = pitch - 0.45 * k; P.fan = 0.25 + 0.75 * k; P.hx = 0.25 * k; P.eyes = 'angry';
      P.flap = lerp(0.12, 0.72, k); P.tip = lerp(0.06, 0.3, k); P.twist = 0.35 * k;
      stroke(P, 0.62 * (1 - k), 1 - k);
      return true;
    }
    return false;
  };
  hooks.apply = (P) => {
    const f = P.fold ?? 0;
    for (const { hold, g, out, sec, m, s } of wings) {
      if (m.userData.outline) m.userData.outline.boundingSphere = m.boundingSphere;
      g.position.x = s * lerp(0.0125, 0.0105, f); g.position.y = lerp(0.0106, 0.0096, f); // 안쪽 깃이 등을 뚫고 나오지 않게 옆구리로 내린다
      g.rotation.set(-(P.twist ?? 0), s * 0.56 * f, s * (P.flap ?? 0), 'ZYX');
      g.scale.x = lerp(1, 0.44, f); sec.scale.z = lerp(1, 0.42, f); sec.position.y = -0.0075 * f; hold.position.y = SY - 0.006 * f; // 접으면 팔이 몸에 붙고 안쪽 깃은 포개지며
      out.rotation.set(0, s * 0.93 * f, s * (P.tip ?? 0), 'YZX'); // 손깃은 뒤로 눕는다
      out.scale.z = lerp(1, 0.62, f); out.position.z = lerp(0.002, -0.0045, f); // 손목을 뒤로 당겨 어깨가 비스듬히 흐르게
    }
    tail.scale.x = lerp(0.42, 1.12, P.fan ?? 0.3);
    tail.rotation.x = 0.35 * (P.claw ?? 0);
    head.rotation.set((P.hx ?? 0) - (P.level ?? 0.7) * P.rx, P.hy ?? 0, -0.6 * P.rz); // 몸이 기울어도 고개는 되도록 바로
    const kind = P.eyes === 'angry' ? 'focus' : P.blink < 0.5 ? 'closed' : 'calm'; // 노려볼 때는 깜빡이지 않는다
    for (const e of eyes) if (e.kind !== kind) { e.kind = kind; e.m.material.map = eyeMap(kind, e.s); }
    const claw = P.claw ?? 0;
    for (const { g, foot, s } of legs) { g.rotation.x = lerp(1.62, -1.1, claw); g.position.y = lerp(-0.0078, -0.0118, claw); foot.rotation.x = lerp(1.1, -0.1, claw); foot.scale.set(lerp(0.62, 1, claw), 1, lerp(0.7, 1, claw)); g.position.x = s * lerp(0.0052, 0.008, claw); g.position.z = lerp(-0.012, -0.008, claw); } // + 는 뒤로
  };
  const clearFx = C.api.dispose;
  return Object.assign(C.api, {
    dispose() { clearFx(); for (const w of wings) w.m.skeleton.dispose(); disposeTree(C.root); }, // 깃털 색을 바꾸거나 매를 거둘 때 몸 모형까지 치운다
    // 기울기: b 옆(+ 왼쪽으로 도는 만큼) · p 앞뒤(+ 아래로) · y 고개 · r 날갯짓 빠르기
    tilt(b, p, y = 0, r = 1) { bank = b; pitch = p; look = y; rate = r; },
  });
}
