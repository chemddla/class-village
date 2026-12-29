// 박물관 전시용 생물 모양 (마을의 물고기·곤충보다 자세하게): 종마다 몸 모양·무늬·지느러미·더듬이를 따로
// 물고기: 길이 1 (머리 +x) 로 만들어 실제 크기로 줄인다. 등은 짙고 배는 밝게, 종마다 줄무늬·점·띠 · 꼬리는 움직임용 축 (userData.tail)
// 곤충: 머리 +x. 날개는 몸 축을 따라 펄럭이는 축 (userData.wings: [축, 쪽]) · 나비 날개는 테두리·안쪽·점 세 겹
// 화석: 거친 돌 받침 위에 (밑이 y 0). 모양은 종마다: 나선 암모나이트 · 세 갈래 삼엽충 · 돌판 속 고사리·물고기 뼈 · 머리뼈 등
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, vertexColorToon, addOutline, toon } from './materials.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const col = (c) => new THREE.Color(c);
const dark = (c, k) => col(c).multiplyScalar(k);
const light = (c, k) => col(c).lerp(col(0xffffff), k);
// 합치기: 모양마다 uv 가 있기도 없기도 해서 위치·법선·색만 남긴다
const merge = (parts) => mergeGeometries(parts.map((g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(k)) n.deleteAttribute(k);
  if (!n.attributes.normal) n.computeVertexNormals();
  return n;
}));
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, seg = 10) => paint(new THREE.SphereGeometry(r, seg, Math.max(5, seg - 3)).scale(sx, sy, sz).translate(x, y, z), c);
// 두 점을 잇는 막대 (r: a 쪽 · r2: b 쪽 굵기)
function rod(a, b, r, c, r2 = r, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, c);
}
// 굽은 뿔·상아·발톱: 점들을 지나며 굵기가 r0 → r1 로 가늘어지는 관
function taper(pts, r0, r1, c, seg = 18, rad = 8, colorAt = null) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const pos = g.attributes.position, v = new THREE.Vector3();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, ctr = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
    const cc = colorAt ? colorAt(t) : col(c);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      v.fromBufferAttribute(pos, k).sub(ctr).multiplyScalar(r).add(ctr);
      pos.setXYZ(k, v.x, v.y, v.z);
      colors.set([cc.r, cc.g, cc.b], k * 3);
    }
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}
// 타원 공: 꼭짓점마다 colorFn(정규 x, y, z) 로 색 (띠·점 무늬)
function ellip(rx, ry, rz, x, y, z, colorFn, seg = 16) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = col(colorFn(pos.getX(i), pos.getY(i), pos.getZ(i)));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g.scale(rx, ry, rz).translate(x, y, z);
}
// 평평한 모양 (xy 평면 점들) → 얇은 판
function flat(pts, c, depth = 0.01) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return paint(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -depth / 2), c);
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ── 물고기 ──
const SHAPES = {
  slim: { H: 0.1, W: 0.065, pedu: 0.14 },
  torpedo: { H: 0.125, W: 0.095, pedu: 0.12 },
  deep: { H: 0.2, W: 0.075, pedu: 0.16 },
  round: { H: 0.27, W: 0.25, pedu: 0.3 },
  cat: { H: 0.09, W: 0.12, pedu: 0.16, headW: 1.35 },
  shark: { H: 0.12, W: 0.11, pedu: 0.12 },
  eel: { H: 0.05, W: 0.045, pedu: 0.55 },
  lung: { H: 0.095, W: 0.085, pedu: 0.2 }, // 폐어: 굵은 장어 몸
  arowana: { H: 0.13, W: 0.06, pedu: 0.42 }, // 금룡어: 칼처럼 납작하고 긴 몸
  flat: { H: 0.04, W: 0.25, pedu: 0.16 },
};
const FISH_LOOK = {
  medaka: { shape: 'slim', pat: 'none', tail: 'round' },
  dace: { shape: 'slim', pat: 'bars', c2: 0x7aa8d8, tail: 'fork' },
  crucian: { shape: 'deep', pat: 'scales', tail: 'fork' },
  catfish: { shape: 'cat', pat: 'mottle', tail: 'round', barbels: 4 },
  carp: { shape: 'deep', pat: 'scales', tail: 'fork', barbels: 2 },
  sweetfish: { shape: 'slim', pat: 'dot', c2: 0xf0d040, tail: 'fork' },
  trout: { shape: 'torpedo', pat: 'troutband', c2: 0xe8708a, tail: 'fork' },
  sturgeon: { shape: 'shark', pat: 'none', tail: 'shark', barbels: 4, snout: true, scutes: true },
  anchovy: { shape: 'slim', pat: 'silverband', c2: 0xe2ecf4, tail: 'fork' },
  mackerel: { shape: 'torpedo', pat: 'wavy', c2: 0x163544, tail: 'fork', finlets: 0xd8d0a0 },
  scad: { shape: 'torpedo', pat: 'hstripe', c2: 0xe8d050, tail: 'fork', finlets: 0xe8d050 },
  puffer: { shape: 'round', pat: 'spots', c2: 0x3a3020, tail: 'round' },
  flatfish: { shape: 'flat', pat: 'mottle', tail: 'round' },
  clownfish: { shape: 'deep', pat: 'clown', tail: 'round', even: true },
  tuna: { shape: 'torpedo', pat: 'none', tail: 'crescent', finlets: 0xf0d040 },
  whaleshark: { shape: 'shark', pat: 'whale', c2: 0xf2f2ee, tail: 'shark' },
  minnow: { shape: 'slim', pat: 'hstripe', c2: 0x4a4a30, tail: 'round' },
  chubb: { shape: 'slim', pat: 'hstripe', c2: 0x2a4a3a, tail: 'fork' },
  kkeokji: { shape: 'deep', pat: 'bars', c2: 0x3a4a28, tail: 'round', spiny: true, eyespot: true },
  swiri: { shape: 'slim', pat: 'swiri', c2: 0x2a2a48, tail: 'fork' },
  masu: { shape: 'torpedo', pat: 'parr', c2: 0x5a4a7a, tail: 'fork' },
  lenok: { shape: 'torpedo', pat: 'spots', c2: 0x3a2a20, tail: 'fork' },
  eoreumchi: { shape: 'torpedo', pat: 'dotrows', c2: 0x2a3040, tail: 'fork' },
  loach: { shape: 'eel', pat: 'mottle', tail: 'round', barbels: 6 },
  paradisefish: { shape: 'deep', pat: 'bars', c2: 0xc04a3a, tail: 'fan', longfin: true },
  bagrid: { shape: 'cat', pat: 'blotch', c2: 0x4a3a20, tail: 'fork', barbels: 4 },
  swampeel: { shape: 'eel', pat: 'mottle', tail: 'none' },
  eel: { shape: 'eel', pat: 'none', tail: 'none' },
  gudgeon: { shape: 'slim', pat: 'dotrows', c2: 0x6a5230, tail: 'fork', barbels: 2 },
  tilapia: { shape: 'deep', pat: 'bars', c2: 0x4a5c68, tail: 'round', spiny: true },
  lungfish: { shape: 'lung', pat: 'mottle', tail: 'none' },
  arowana: { shape: 'arowana', pat: 'plates', c2: 0xc9741c, tail: 'round', barbels: 2 },
  mandarinfish: { shape: 'deep', pat: 'leopard', c2: 0x3a2a10, tail: 'round', spiny: true },
  goldmandarin: { shape: 'deep', pat: 'gold', c2: 0xfff0a0, tail: 'round', spiny: true },
};
const prof = (t, pedu) => (t < 0.75 ? pedu + (1 - pedu) * Math.pow(Math.sin((t / 0.75) * Math.PI / 2), 1.3) : Math.sqrt(Math.max(0, 1 - ((t - 0.75) / 0.25) ** 2)));

// 무늬: t (0 꼬리 ~ 1 머리) · s 위아래 (-1 배 ~ 1 등) · a 둘레 각도
function fishColor(look, base, t, s, a) {
  const B = col(base), c2 = look.c2 ?? 0x333333;
  let c = look.even ? B.clone() : s > 0 ? B.clone().lerp(dark(base, 0.5), smooth(0.05, 0.95, s)) : B.clone().lerp(light(base, 0.75), smooth(0.05, 0.8, -s));
  const spot = (k1, k2, th) => Math.sin(t * k1) * Math.sin(a * k2 + t * 9) > th;
  switch (look.pat) {
    case 'clown': { const d = Math.min(...[0.8, 0.52, 0.18].map((ci) => Math.abs(t - ci))); if (d < 0.05) c = col(0xffffff); else if (d < 0.068) c = col(0x1a1a1a); break; }
    case 'wavy': if (s > 0.1 && Math.sin(t * 55 + Math.sin(t * 20) * 2 + s * 7) > 0.3) c = col(c2); break;
    case 'hstripe': if (Math.abs(s - 0.05) < 0.11) c = col(c2); break;
    case 'silverband': if (Math.abs(s) < 0.14) c = col(c2); break;
    case 'swiri': if (Math.abs(s - 0.35) < 0.09 || Math.abs(s + 0.08) < 0.08) c = col(c2); else if (Math.abs(s - 0.14) < 0.1) c = col(0xe8d070); break;
    case 'bars': if (Math.sin(t * 38) > 0.45 && s > -0.55 && t > 0.1 && t < 0.85) c = c.lerp(col(c2), 0.75); break;
    case 'spots': if (s > -0.4 && spot(61, 9, 0.7)) c = col(c2); break;
    case 'whale': if (s > -0.25 && spot(48, 11, 0.55)) c = col(c2); else if (s > -0.25 && Math.sin(t * 24) > 0.93) c = light(base, 0.6); break;
    case 'parr': if (Math.abs(s) < 0.38 && Math.sin(t * 30) > 0.55 && t > 0.15 && t < 0.82) c = c.lerp(col(c2), 0.8); break;
    case 'troutband': if (Math.abs(s) < 0.13) c = col(c2); else if (s > 0.15 && spot(70, 13, 0.7)) c = col(0x2a2a2a); break;
    case 'dotrows': if ((Math.abs(s - 0.25) < 0.06 || Math.abs(s + 0.12) < 0.06) && Math.sin(t * 80) > 0.2) c = col(c2); break;
    case 'leopard': if (spot(47, 8, 0.55)) c = col(c2); break;
    case 'mottle': if (Math.sin(t * 31 + a * 5) * Math.sin(t * 13 - a * 7) > 0.3 && s > -0.3) c = c.multiplyScalar(0.62); break;
    case 'blotch': if (Math.sin(t * 12) > 0.45 && s > -0.3) c = col(c2); break;
    case 'scales': if (Math.sin(t * 95 + Math.round(a * 4) * 1.6) > 0.55 && s > -0.6) c = c.multiplyScalar(0.82); break;
    case 'plates': if (s > -0.75) { const u = (t * 13 + (Math.round(s * 3) & 1) * 0.5) % 1, v = Math.abs(s * 3 - Math.round(s * 3)); c = u < 0.2 || v > 0.4 ? col(c2) : c.lerp(light(base, 0.5), 0.35); } break; // 큰 비늘판
    case 'gold': if (spot(55, 10, 0.75)) c = col(c2); else if (spot(23, 5, 0.8)) c = dark(base, 0.7); break;
    case 'dot': if (Math.abs(t - 0.66) < 0.05 && Math.abs(s - 0.15) < 0.22) c = col(c2); break;
    default:
  }
  return c;
}
function fishBody(look, base) {
  const S = SHAPES[look.shape];
  const N = 30, M = 18;
  const pos = [], colors = [], idx = [];
  const hh = (t) => S.H * prof(t, S.pedu), ww = (t) => S.W * prof(t, S.pedu) * (S.headW ? 1 + (S.headW - 1) * smooth(0.5, 0.95, t) : 1);
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = -0.5 + t;
    for (let j = 0; j < M; j++) {
      const a = (j / M) * Math.PI * 2, s = Math.sin(a);
      const flatTop = S.headW ? Math.max(0, s) * 0.25 : 0; // 메기·동자개: 납작한 머리 위
      pos.push(x, hh(t) * s * (1 - flatTop), ww(t) * Math.cos(a));
      const c = fishColor(look, base, t, s, a);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const A = i * M + j, B = (i + 1) * M + j, C = i * M + ((j + 1) % M), D = (i + 1) * M + ((j + 1) % M);
    idx.push(A, B, C, B, D, C);
  }
  const T = pos.length / 3; // 꼬리 쪽 마개
  pos.push(-0.5, 0, 0);
  const tc = fishColor(look, base, 0, 0, 0);
  colors.push(tc.r, tc.g, tc.b);
  for (let j = 0; j < M; j++) idx.push(T, j, (j + 1) % M);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { g, hh, ww };
}
const fishCache = new Map();
function fishGeos(f) {
  if (fishCache.has(f.id)) return fishCache.get(f.id);
  const look = FISH_LOOK[f.id] ?? { shape: 'slim', pat: 'none', tail: 'fork' };
  const S = SHAPES[look.shape];
  const base = f.color;
  const { g, hh, ww } = fishBody(look, base);
  const parts = [g];
  const fin = look.pat === 'clown' ? 0xf08a3c : look.pat === 'gold' ? 0xf0c860 : dark(base, 0.78).getHex();
  const tall = Math.max(0.75, S.H / 0.12);
  const flatFish = look.shape === 'flat';
  const at = (x) => (x + 0.5); // x → t
  // 눈: 흰자 · 금빛 홍채 · 검은 눈동자 · 반짝임 (가자미는 둘 다 위)
  const eyes = flatFish ? [[0.3, S.H + 0.005, 0.045], [0.32, S.H + 0.005, -0.03]] : [1, -1].map((sd) => [0.36, hh(0.86) * 0.28, sd * ww(0.86) * 0.82]);
  const er = Math.min(0.04, 0.018 + S.H * 0.1);
  for (const [x, y, z] of eyes) {
    const out = flatFish ? V(0, 1, 0) : V(0, 0, Math.sign(z));
    const p = V(x, y, z);
    parts.push(ball(er, p.x, p.y, p.z, 0xf6f6f0, 1, 1, 1, 8));
    const q = p.clone().addScaledVector(out, er * 0.55);
    parts.push(ball(er * 0.72, q.x, q.y, q.z, 0xd8a040, 1, 1, 1, 8));
    const k = p.clone().addScaledVector(out, er * 0.85);
    parts.push(ball(er * 0.45, k.x, k.y, k.z, 0x101010, 1, 1, 1, 7));
    const hl = k.clone().addScaledVector(out, er * 0.3).add(V(0.008, 0.008, 0));
    parts.push(ball(er * 0.14, hl.x, hl.y, hl.z, 0xffffff, 1, 1, 1, 5));
  }
  if (!flatFish && look.shape !== 'eel') { // 아가미 뚜껑 선 · 입
    for (const sd of [1, -1]) parts.push(paint(new THREE.TorusGeometry(1, 0.12, 3, 12, Math.PI * 0.85).rotateZ(-Math.PI / 2 + 0.15).rotateY(Math.PI / 2).scale(0.1, hh(0.78) * 0.92, sd * ww(0.78) * 1.01).translate(0.27, 0, 0), dark(base, 0.55).getHex()));
  }
  parts.push(box(0.03, 0.008, ww(0.98) * 1.4 + 0.02, 0.49, -hh(0.97) * 0.3 - 0.004, 0, 0x3a2020));
  if (look.snout) parts.push(paint(new THREE.ConeGeometry(0.03, 0.14, 8).rotateZ(-Math.PI / 2).translate(0.56, -0.01, 0), base));
  if (look.eyespot) for (const sd of [1, -1]) parts.push(ball(0.022, 0.25, 0.01, sd * ww(0.75) * 1.02, 0x1a1a1a, 1, 1, 0.3), ball(0.03, 0.25, 0.01, sd * ww(0.75) * 0.99, 0xe8c070, 1, 1, 0.3));
  if (look.scutes) for (let x = -0.35; x < 0.3; x += 0.07) { parts.push(ball(0.016, x, hh(at(x)) * 0.98, 0, 0xd8d0b8, 1.4, 1, 1, 5)); for (const sd of [1, -1]) parts.push(ball(0.012, x, 0, sd * ww(at(x)) * 0.98, 0xd8d0b8, 1.4, 1, 1, 5)); }
  // 등지느러미 · 뒷지느러미 · 가슴지느러미 · 배지느러미
  if (look.shape === 'eel') {
    parts.push(flat([[0.15, 0], [0.12, 0.03], [-0.5, 0.035], [-0.52, 0]], fin, 0.006).translate(0, hh(0.6) * 0.9, 0), flat([[-0.05, 0], [-0.5, -0.03], [-0.52, 0]], fin, 0.006).translate(0, -hh(0.5) * 0.9, 0));
  } else if (look.shape === 'lung') { // 폐어: 등·배를 두른 긴 지느러미가 꼬리 끝에서 만나고, 가슴·배 지느러미는 실처럼 길다
    parts.push(flat([[0.05, 0], [-0.1, 0.05], [-0.4, 0.09], [-0.66, 0.0], [-0.5, -0.02]], fin, 0.006).translate(0, hh(0.45) * 0.55, 0), flat([[-0.2, 0], [-0.42, -0.07], [-0.66, 0.03], [-0.5, 0.03]], fin, 0.006).translate(0, -hh(0.3) * 0.6, 0));
    for (const sd of [1, -1]) parts.push(rod(V(0.22, -hh(0.72) * 0.6, sd * ww(0.72) * 0.8), V(0.0, -0.17, sd * 0.17), 0.012, fin, 0.003, 4), rod(V(-0.22, -hh(0.28) * 0.7, sd * ww(0.28) * 0.5), V(-0.38, -0.16, sd * 0.1), 0.01, fin, 0.003, 4));
  } else if (look.shape === 'arowana') { // 금룡어: 등·뒷지느러미가 꼬리 바로 앞까지 몰려 있다
    parts.push(flat([[-0.14, 0], [-0.26, 0.11], [-0.46, 0.1], [-0.44, 0]], fin, 0.008).translate(0, hh(0.2) * 0.8, 0), flat([[-0.02, 0], [-0.18, -0.12], [-0.46, -0.11], [-0.44, 0]], fin, 0.008).translate(0, -hh(0.2) * 0.8, 0));
  } else if (!flatFish) {
    const dy = hh(0.5) * 0.92;
    const dorsal = look.shape === 'shark' ? [[0.12, 0], [-0.02, 0.18], [-0.08, 0.17], [-0.06, 0]] : look.spiny ? [[0.2, 0], [0.18, 0.08], [0.14, 0.05], [0.1, 0.1], [0.06, 0.06], [0.02, 0.11], [-0.02, 0.06], [-0.06, 0.1], [-0.14, 0.07], [-0.2, 0]]
      : look.longfin ? [[0.12, 0], [0.04, 0.13], [-0.25, 0.16], [-0.3, 0]] : [[0.12, 0], [0.04, 0.1 * tall], [-0.1, 0.05 * tall], [-0.12, 0]];
    parts.push(flat(dorsal.map(([x, y]) => [x, y * (look.shape === 'round' ? 0.4 : 1)]), fin, 0.008).translate(0, dy - 0.005, 0));
    const ay = -hh(0.3) * 0.9;
    const anal = look.longfin ? [[0.05, 0], [-0.05, -0.14], [-0.3, -0.12], [-0.32, 0]] : [[-0.12, 0], [-0.17, -0.07 * tall], [-0.26, -0.05 * tall], [-0.27, 0]];
    parts.push(flat(anal, fin, 0.008).translate(0, ay + 0.005, 0));
    if (look.finlets) for (let x = -0.42; x < -0.29; x += 0.035) for (const sy of [1, -1]) parts.push(flat([[0, 0], [-0.02, sy * 0.025], [-0.03, 0]], look.finlets, 0.006).translate(x, sy * hh(at(x)) * 0.95, 0));
  }
  const pecR = look.shape === 'shark' ? 0.14 : 0.07;
  for (const sd of [1, -1]) {
    parts.push(flat([[0, 0], [-pecR, 0.025], [-pecR * 1.1, -0.01], [-0.02, -0.02]], fin, 0.006).rotateX(sd * (flatFish ? 0 : 0.9)).rotateY(sd * 0.45).translate(0.24, -hh(0.74) * 0.35, sd * ww(0.74) * 0.95));
    if (!flatFish && look.shape !== 'eel' && look.shape !== 'lung') parts.push(flat([[0, 0], [-0.06, -0.01], [-0.05, -0.03]], fin, 0.005).rotateX(sd * 0.6).translate(0.04, -hh(0.54) * 0.9, sd * ww(0.54) * 0.4));
  }
  // 수염 (메기·잉어·미꾸라지·동자개·철갑상어)
  for (let k = 0; k < (look.barbels ?? 0); k++) {
    const sd = k % 2 ? 1 : -1, lvl = Math.floor(k / 2);
    const a = V(0.48, -0.01 - lvl * 0.012, sd * 0.02), b = V(0.62 - lvl * 0.04, -0.04 - lvl * 0.03, sd * (0.12 + lvl * 0.04));
    parts.push(rod(a, b, 0.006, dark(base, 0.6).getHex(), 0.003, 4));
  }
  // 꼬리지느러미 (움직이는 축에 따로)
  const tails = {
    fork: [[0.04, 0], [-0.15, 0.16], [-0.1, 0.0], [-0.15, -0.16]],
    round: [[0.03, 0.02], [-0.06, 0.1], [-0.13, 0.08], [-0.15, 0], [-0.13, -0.08], [-0.06, -0.1], [0.03, -0.02]],
    crescent: [[0.04, 0], [-0.1, 0.22], [-0.06, 0.0], [-0.1, -0.22]],
    shark: [[0.04, 0.02], [-0.2, 0.26], [-0.1, 0.0], [-0.12, -0.12], [0.03, -0.02]],
    fan: [[0.03, 0.02], [-0.12, 0.17], [-0.22, 0.1], [-0.24, -0.1], [-0.12, -0.17], [0.03, -0.02]],
  };
  const tp = tails[look.tail];
  const tail = tp ? merge([flat(tp.map(([x, y]) => [x, y * (look.shape === 'round' ? 0.55 : Math.min(1.4, tall))]), fin, 0.008)]) : null;
  if (flatFish) tail?.rotateX(Math.PI / 2);
  const out = { body: merge(parts), tail };
  fishCache.set(f.id, out);
  return out;
}
// 전시 물고기 (THREE.Group): 실제 크기 (m). userData.tail 을 좌우로 흔들면 헤엄
export function exhibitFish(f) {
  const { body, tail } = fishGeos(f);
  const g = new THREE.Group();
  const m = new THREE.Mesh(body, vertexColorToon);
  addOutline(m, 0.006);
  g.add(m);
  const pivot = new THREE.Group();
  pivot.position.x = -0.5;
  if (tail) { const tm = new THREE.Mesh(tail, vertexColorToon); addOutline(tm, 0.005); pivot.add(tm); }
  g.add(pivot);
  g.userData.tail = pivot;
  g.scale.setScalar(Math.min(1.05, 0.2 + f.size * 0.36));
  return g;
}

// ── 곤충 (몸길이 ~1, 머리 +x, 기어 다니는 것은 발이 y 0, 나는 것은 몸 가운데가 0) ──
const wingMat = toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
const clearWing = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false });
// 다리 셋 쌍: 몸 옆 어깨 → 무릎 (위로) → 발 (바닥)
function legs(parts, xs, y, half, reach, c, r = 0.018, footY = 0) {
  xs.forEach((x, i) => {
    for (const sd of [1, -1]) {
      const dx = (i - 1) * 0.12;
      const a = V(x, y, sd * half), k = V(x + dx, y + 0.08, sd * (half + reach * 0.5)), f = V(x + dx * 2, footY, sd * (half + reach));
      parts.push(rod(a, k, r, c), rod(k, f, r * 0.8, c, r * 0.5));
    }
  });
}
function antennae(parts, root, tip, c, r = 0.008, club = 0) {
  for (const sd of [1, -1]) {
    const a = V(root[0], root[1], sd * root[2]), m = V((root[0] + tip[0]) / 2, Math.max(root[1], tip[1]) + 0.04, sd * (root[2] + tip[2]) / 2), b = V(tip[0], tip[1], sd * tip[2]);
    parts.push(rod(a, m, r, c, r * 0.8, 4), rod(m, b, r * 0.8, c, r * 0.6, 4));
    if (club) parts.push(ball(club, b.x, b.y, b.z, c, 1, 1, 1, 6));
  }
}
const bodyShine = (c) => (x, y, z) => { const base = col(c); return y > 0.55 && Math.abs(z) < 0.35 ? base.lerp(col(0xffffff), 0.35) : y < -0.3 ? base.multiplyScalar(0.7) : base; };

// 나비 날개 한 쪽 (+z 쪽으로 뻗음, xz 평면): 테두리 color2 · 안쪽 color · 가장자리 흰 점
function butterflyWing(b, side) {
  const fore = [[0.05, 0], [0.22, 0.14], [0.3, 0.6], [0.14, 0.72], [-0.04, 0.5], [-0.02, 0.06]];
  const tailed = ['swallowtail', 'mtswallowtail', 'bluewing', 'dragontail'].includes(b.id);
  const hind = [[0.0, 0], [-0.03, 0.44], [-0.2, 0.52], ...(tailed ? [[-0.36, 0.42], [-0.52, 0.5], [-0.42, 0.33]] : [[-0.36, 0.3]]), [-0.2, 0.05]];
  const layer = (pts, c, k, y) => {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return flat(pts.map(([x, z]) => [cx + (x - cx) * k, cy + (z - cy) * k]), c, 0.004).rotateX(Math.PI / 2).translate(0, y, 0);
  };
  const edge = b.color2, inner = b.color;
  const parts = [layer(fore, edge, 1, 0), layer(hind, edge, 1, 0), layer(fore, inner, 0.76, 0.012), layer(hind, inner, 0.72, 0.012)];
  if (b.id === 'cabbagewhite') { parts[0] = layer(fore, inner, 1, 0); parts[1] = layer(hind, inner, 1, 0); parts.push(ball(0.05, 0.2, 0.02, 0.62, edge, 1.4, 0.15, 1), ball(0.03, 0.08, 0.02, 0.38, edge, 1, 0.15, 1)); }
  else for (let k = 0; k < 6; k++) { // 가장자리 흰 점
    const t = k / 5, p = [0.28 - t * 0.32, 0.62 + Math.sin(t * Math.PI) * 0.06];
    parts.push(ball(0.018, p[0], 0.02, p[1], 0xfaf6e8, 1, 0.2, 1, 6));
  }
  if (b.id === 'swallowtail' || b.id === 'mtswallowtail') for (let k = 0; k < 4; k++) parts.push(box(0.025, 0.004, 0.5, 0.12 - k * 0.08, 0.02, 0.32, edge)); // 호랑무늬 줄
  if (tailed) parts.push(ball(0.03, -0.32, 0.02, 0.36, 0xd8453a, 1, 0.2, 1, 6), ball(0.025, -0.2, 0.02, 0.44, 0x4a8ad0, 1, 0.2, 1, 6)); // 뒷날개 붉은·푸른 점
  if (b.id === 'purpleemperor' || b.id === 'morpho') parts.push(ball(0.12, 0.06, 0.018, 0.32, light(inner, 0.35).getHex(), 1.2, 0.05, 1, 8)); // 빛나는 부분
  const g = merge(parts);
  if (side < 0) g.scale(1, 1, -1);
  return g;
}
const bugCache = new Map();
function bugBuild(b) {
  const parts = [], wings = []; // wings: [geo, mat, side, at(x, y, z)]
  const c = b.color, c2 = b.color2 ?? 0x222222;
  const model = b.id === 'giantwaterbug' ? 'waterbug' : b.model;
  let bodyMat = vertexColorToon;
  switch (model) {
    case 'butterfly': {
      parts.push(ellip(0.17, 0.045, 0.045, -0.14, 0, 0, (x) => (Math.sin(x * 18) > 0.3 ? dark(c2, 1) : light(c2, 0.2))), ball(0.065, 0.06, 0, 0, c2, 1.2, 1, 1), ball(0.045, 0.15, 0.01, 0, c2));
      for (const sd of [1, -1]) parts.push(ball(0.02, 0.18, 0.025, sd * 0.03, 0x1a1a1a));
      antennae(parts, [0.17, 0.03, 0.02], [0.42, 0.2, 0.14], 0x2a2a2a, 0.006, 0.016);
      for (const sd of [1, -1]) wings.push([butterflyWing(b, sd), wingMat, sd, [0.04, 0.02, sd * 0.03]]);
      break;
    }
    case 'dragonfly': {
      const segs = 9;
      for (let i = 0; i < segs; i++) { const x0 = 0.0 - i * 0.085, r = 0.032 - i * 0.0015; parts.push(rod(V(x0, 0, 0), V(x0 - 0.085, 0, 0), r, i % 2 ? c : dark(c, 0.6).getHex(), r - 0.0015, 7)); }
      parts.push(ball(0.075, 0.08, 0.01, 0, dark(c, 0.85).getHex(), 1.3, 1, 1));
      for (const sd of [1, -1]) parts.push(ball(0.058, 0.2, 0.025, sd * 0.045, b.id === 'reddragonfly' ? 0xa83a2a : 0x3a6a8a));
      legs(parts, [0.12, 0.08, 0.04], -0.03, 0.03, 0.08, 0x2a2a2a, 0.008, -0.12);
      const wc = c2 === 0x202020 ? 0x2a2a2a : c2;
      for (const sd of [1, -1]) for (const [x, w, ang] of [[0.12, 0.1, 0.12], [0.03, 0.12, -0.1]]) {
        const pts = [[0, 0], [0.06, 0.05], [0.07, 0.62], [0.02, 0.7], [-w + 0.03, 0.6], [-w, 0.1]];
        const g = merge([flat(pts, wc, 0.003).rotateX(Math.PI / 2)]).rotateY(sd * ang);
        if (sd < 0) g.scale(1, 1, -1);
        const vein = merge([box(0.006, 0.004, 0.66, 0.05, 0.004, 0.34, 0x2a2a2a), box(0.03, 0.006, 0.05, 0.05, 0.005, 0.58, 0x2a2a2a)]).rotateY(sd * ang);
        if (sd < 0) vein.scale(1, 1, -1);
        wings.push([g, clearWing(wc === 0x2a2a2a ? 0x303030 : wc), sd, [x, 0.03, sd * 0.03]]);
        wings.push([vein, vertexColorToon, sd, [x, 0.03, sd * 0.03]]);
      }
      break;
    }
    case 'bee': {
      parts.push(ellip(0.17, 0.12, 0.12, -0.15, 0, 0, (x) => (Math.sin(x * 9 + 1) > 0.1 ? col(c) : col(c2))), ball(0.09, 0.04, 0.01, 0, 0x8a6a2a, 1, 1, 1), ball(0.065, 0.15, 0.01, 0, c2));
      for (const sd of [1, -1]) parts.push(ball(0.035, 0.17, 0.03, sd * 0.045, 0x1a1a1a, 1, 1.3, 0.7));
      parts.push(paint(new THREE.ConeGeometry(0.015, 0.06, 5).rotateZ(Math.PI / 2).translate(-0.34, 0, 0), c2));
      antennae(parts, [0.19, 0.04, 0.02], [0.3, 0.12, 0.08], c2, 0.007);
      legs(parts, [0.08, 0.02, -0.04], -0.04, 0.05, 0.1, c2, 0.012, -0.16);
      for (const sd of [1, -1]) for (const [x, L] of [[0.06, 0.32], [0.0, 0.22]]) {
        const g = flat([[0, 0], [0.05, 0.06], [0.03, L], [-0.06, L * 0.9], [-0.04, 0.05]], 0xeef6ff, 0.003).rotateX(Math.PI / 2);
        if (sd < 0) g.scale(1, 1, -1);
        wings.push([g, clearWing(0xeef6ff), sd, [x, 0.08, sd * 0.04]]);
      }
      break;
    }
    case 'ladybug': {
      const spots = [[0.3, 0.45], [-0.2, 0.5], [0.05, 0.75], [0.35, -0.45], [-0.2, -0.5], [0.05, -0.75], [0.6, 0]];
      parts.push(ellip(0.4, 0.3, 0.36, 0, 0.12, 0, (x, y, z) => (Math.abs(z) < 0.05 && y > 0.2 ? col(c2) : spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 0.2) && y > 0 ? col(c2) : y < 0 ? col(0x1a1a1a) : col(c)), 20));
      parts.push(ellip(0.14, 0.12, 0.25, 0.38, 0.12, 0, (x, y, z) => (Math.abs(z) > 0.55 && y > 0 ? col(0xf8f4e8) : col(c2))), ball(0.09, 0.5, 0.1, 0, c2));
      for (const sd of [1, -1]) parts.push(ball(0.025, 0.56, 0.12, sd * 0.05, 0xf8f4e8));
      legs(parts, [0.25, 0.05, -0.15], 0.08, 0.22, 0.14, 0x1a1a1a, 0.02);
      antennae(parts, [0.55, 0.12, 0.04], [0.65, 0.16, 0.1], 0x1a1a1a, 0.008);
      break;
    }
    case 'hopper': {
      const long = b.id === 'katydid' || b.id === 'cricket';
      parts.push(ellip(0.42, 0.1, 0.1, -0.05, 0.2, 0, (x, y) => (y > 0.5 ? dark(c, 0.85) : y < -0.4 ? light(c, 0.3) : col(c))), ball(0.11, 0.4, 0.24, 0, c, 1, 1.15, 0.95));
      for (const sd of [1, -1]) parts.push(ball(0.04, 0.44, 0.3, sd * 0.08, 0x3a2a1a));
      parts.push(ellip(0.4, 0.03, 0.09, -0.12, 0.3, 0, () => col(c2))); // 접은 날개
      for (const sd of [1, -1]) { // 뒷다리: 굵은 넓적다리 · 가는 종아리
        const hip = V(0.02, 0.2, sd * 0.09), knee = V(-0.28, 0.44, sd * 0.17), foot = V(-0.55, 0.02, sd * 0.2);
        parts.push(rod(hip, knee, 0.05, c, 0.025, 7), rod(knee, foot, 0.016, dark(c, 0.8).getHex(), 0.01, 5));
        for (let k = 0; k < 4; k++) { const p = knee.clone().lerp(foot, 0.2 + k * 0.2); parts.push(paint(new THREE.ConeGeometry(0.006, 0.03, 3).translate(p.x, p.y, p.z), 0x3a2a1a)); }
      }
      legs(parts, [0.32, 0.18], 0.17, 0.07, 0.14, dark(c, 0.8).getHex(), 0.013);
      antennae(parts, [0.48, 0.3, 0.03], long ? [-0.4, 0.5, 0.25] : [0.75, 0.5, 0.14], 0x3a2a1a, 0.006);
      break;
    }
    case 'cicada': {
      parts.push(ellip(0.34, 0.16, 0.17, -0.05, 0.2, 0, (x, y) => (y > 0.4 ? dark(c, 0.8) : col(c))), ellip(0.12, 0.12, 0.24, 0.34, 0.22, 0, () => col(c)));
      for (const sd of [1, -1]) parts.push(ball(0.06, 0.38, 0.26, sd * 0.21, 0x3a2a20), ball(0.02, 0.44, 0.28, sd * 0.05, 0xd84a3a));
      legs(parts, [0.2, 0.05, -0.1], 0.14, 0.12, 0.12, dark(c, 0.7).getHex(), 0.015);
      for (const sd of [1, -1]) {
        const g = flat([[0.25, 0], [0.2, 0.2], [-0.45, 0.24], [-0.62, 0.12], [-0.5, 0.0]], c2, 0.004).rotateX(Math.PI / 2 - sd * 0.55);
        if (sd < 0) g.scale(1, 1, -1);
        const vein = merge([box(0.8, 0.006, 0.01, -0.15, 0, 0.13, dark(c, 0.6).getHex()), box(0.6, 0.006, 0.01, -0.2, 0, 0.2, dark(c, 0.6).getHex())]).rotateX(-sd * 0.55);
        if (sd < 0) vein.scale(1, 1, -1);
        wings.push([g, clearWing(c2), sd, [0.0, 0.3, sd * 0.02]], [vein, vertexColorToon, sd, [0.0, 0.3, sd * 0.02]]);
      }
      break;
    }
    case 'rhino': case 'stag': case 'goldbeetle': case 'waterbug': {
      const metal = model === 'goldbeetle';
      if (metal) bodyMat = toon(0xffffff, { vertexColors: true, emissive: dark(c, 0.28) });
      const h = model === 'stag' ? 0.15 : model === 'waterbug' ? 0.09 : 0.22;
      const elyColor = (x, y, z) => {
        let k = col(c);
        if (b.id === 'jewelbeetle' && Math.abs(Math.abs(z) - 0.55) < 0.12) k = col(c2);
        else if (b.id === 'tigerbeetle' && Math.sin(x * 14) * Math.sin(z * 9) > 0.6) k = col(0xf8f0e0);
        else if ((b.id === 'divingbeetle' || b.id === 'golddiver') && Math.abs(z) > 0.85) k = col(c2);
        if (y > 0.6 && Math.abs(z) < 0.5) k.lerp(col(0xffffff), metal ? 0.45 : 0.3); // 반짝 하이라이트
        if (Math.abs(z) < 0.04 && y > 0) k = dark(c, 0.5); // 날개 사이 선
        return k;
      };
      parts.push(ellip(0.36, h, 0.27, -0.12, h * 0.9 + 0.05, 0, elyColor, 20));
      parts.push(ellip(0.15, h * 0.75, 0.24, 0.26, h * 0.85 + 0.05, 0, bodyShine(model === 'stag' || model === 'waterbug' ? c : dark(c, 0.9).getHex())));
      const headX = 0.42, hy = h * 0.6 + 0.05;
      parts.push(ellip(model === 'stag' ? 0.14 : 0.09, 0.07, model === 'stag' ? 0.2 : 0.13, headX, hy, 0, bodyShine(dark(c, 0.85).getHex())));
      if (model === 'rhino') { // 장수풍뎅이: 머리 큰 뿔 (끝이 두 갈래) + 가슴 작은 뿔
        parts.push(taper([V(0.45, hy, 0), V(0.62, hy + 0.08, 0), V(0.72, hy + 0.3, 0), V(0.7, hy + 0.45, 0)], 0.05, 0.015, dark(c, 0.8).getHex(), 12, 7));
        for (const sd of [1, -1]) parts.push(paint(new THREE.ConeGeometry(0.018, 0.08, 5).rotateZ(sd * 0.6).translate(0.7 + sd * 0.02, hy + 0.48, 0), dark(c, 0.8).getHex()));
        parts.push(taper([V(0.3, h * 1.5, 0), V(0.42, h * 1.75, 0), V(0.5, h * 1.8, 0)], 0.035, 0.01, dark(c, 0.8).getHex(), 8, 6));
      }
      if (model === 'stag') { // 사슴벌레 큰 턱 (안쪽으로 굽고 이빨)
        const L = b.id === 'kingstag' || b.id === 'widestag' ? 1.25 : 1;
        for (const sd of [1, -1]) {
          parts.push(taper([V(0.5, hy, sd * 0.09), V(0.62 * L, hy + 0.03, sd * 0.16 * L), V(0.78 * L, hy + 0.03, sd * 0.13 * L), V(0.86 * L, hy + 0.02, sd * 0.04)], 0.032, 0.01, dark(c, 0.75).getHex(), 12, 6));
          parts.push(paint(new THREE.ConeGeometry(0.012, 0.05, 4).rotateX(sd * -Math.PI / 2).translate(0.7 * L, hy + 0.03, sd * 0.11 * L), dark(c, 0.75).getHex()));
        }
      }
      if (model === 'waterbug') for (const sd of [1, -1]) parts.push(rod(V(0.45, hy, sd * 0.08), V(0.62, hy + 0.05, sd * 0.18), 0.03, c), rod(V(0.62, hy + 0.05, sd * 0.18), V(0.72, hy - 0.02, sd * 0.08), 0.02, c)); // 낫 같은 앞다리
      legs(parts, model === 'waterbug' ? [0.0, -0.2] : [0.25, 0.05, -0.15], 0.1, 0.18, model === 'waterbug' ? 0.28 : 0.22, dark(c, 0.55).getHex(), 0.022);
      antennae(parts, [headX + 0.06, hy + 0.02, 0.07], [headX + 0.2, hy + 0.05, model === 'stag' ? 0.22 : 0.15], 0x1a1a1a, 0.007, 0.018);
      break;
    }
    default: parts.push(ball(0.2, 0, 0.15, 0, c));
  }
  return { body: merge(parts), bodyMat, wings };
}
// 전시 곤충 (THREE.Group): 실제보다 크게 (보기 좋게). userData.wings: [축, 쪽] 을 x 축으로 돌리면 펄럭
export function exhibitBug(b) {
  if (!bugCache.has(b.id)) bugCache.set(b.id, bugBuild(b));
  const { body, bodyMat, wings } = bugCache.get(b.id);
  const g = new THREE.Group();
  const m = new THREE.Mesh(body, bodyMat);
  addOutline(m, 0.008);
  g.add(m);
  const pivots = new Map();
  g.userData.wings = [];
  for (const [geo, mat, side, at] of wings) {
    const key = at.join(',');
    if (!pivots.has(key)) { const p = new THREE.Group(); p.position.set(...at); g.add(p); pivots.set(key, p); g.userData.wings.push([p, side]); }
    const wm = new THREE.Mesh(geo, mat);
    if (mat === wingMat) addOutline(wm, 0.006);
    pivots.get(key).add(wm);
  }
  g.scale.setScalar(0.16 + b.size * 0.12);
  return g;
}

// ── 땅에 버린 것 (ground-items.js): 전시 모형을 도형 하나로 ──
// 물고기는 옆으로 눕힌다 (가자미는 본디 납작하다)
export function flatFish(f) {
  const { body, tail } = fishGeos(f);
  const g = merge([body.clone(), ...(tail ? [tail.clone().translate(-0.5, 0, 0)] : [])]);
  if (FISH_LOOK[f.id]?.shape !== 'flat') g.rotateX(Math.PI / 2);
  const k = Math.min(1.05, 0.2 + f.size * 0.36);
  return g.scale(k, k, k);
}
// 곤충은 날개를 편 채로. 비치는 날개는 밝은 색으로 칠하고, 뒤집어 만든 왼쪽 날개는 면 방향을 법선에 맞춰 바로잡는다 (재질이 앞면만 그린다)
export function flatBug(b) {
  if (!bugCache.has(b.id)) bugCache.set(b.id, bugBuild(b));
  const { body, wings } = bugCache.get(b.id);
  const parts = wings.map(([geo, mat, , at]) => {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).translate(...at);
    if (mat.transparent) paint(g, light(mat.color, 0.6));
    const { position: p, normal: n } = g.attributes;
    const [a, u, v, w] = [V(), V(), V(), V()];
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      u.fromBufferAttribute(p, i + 1).sub(a);
      v.fromBufferAttribute(p, i + 2).sub(a);
      if (u.cross(v).dot(w.fromBufferAttribute(n, i)) >= 0) continue;
      for (const at3 of Object.values(g.attributes)) for (let k = 0; k < 3; k++) {
        const t = at3.array[(i + 1) * 3 + k];
        at3.array[(i + 1) * 3 + k] = at3.array[(i + 2) * 3 + k];
        at3.array[(i + 2) * 3 + k] = t;
      }
    }
    return g;
  });
  const k = 0.16 + b.size * 0.12;
  return merge([body.clone(), ...parts]).scale(k, k, k);
}

// ── 화석 (밑이 y 0) ──
let rseed = 3;
const rnd = () => ((rseed = (rseed * 16807) % 2147483647) / 2147483647);
// 거친 돌 받침: 꼭짓점을 조금씩 흔든 다면체 + 얼룩 색
function rock(w, h, d, x, y, z, c) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.attributes.position, colors = new Float32Array(pos.count * 3), seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, [0.85 + rnd() * 0.3, 0.8 + rnd() * 0.35]);
    const [k, sh] = seen.get(key);
    pos.setXYZ(i, pos.getX(i) * k, Math.max(-0.4, pos.getY(i)) * k, pos.getZ(i) * k);
    const cc = col(c).multiplyScalar(sh);
    colors.set([cc.r, cc.g, cc.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g.scale(w / 2, h / 1.4, d / 2).translate(x, y + h * 0.28, z);
}
const STONE = 0x8a8072, SLAB = 0xb5aa94;
function fossilBuild(f) {
  rseed = 3 + f.id.length * 7;
  const p = [], c = f.color, dk = dark(c, 0.55).getHex(), mid = dark(c, 0.78).getHex();
  switch (f.id) {
    case 'ammonite': { // 나선 껍데기: 굵어지며 도는 관 · 갈빗살 띠 · 돌에 반쯤 묻힘
      p.push(rock(0.5, 0.14, 0.32, 0, 0, 0, STONE));
      const pts = [];
      for (let k = 0; k <= 40; k++) { const th = (k / 40) * Math.PI * 4.2, r = 0.012 * Math.exp(0.22 * th); pts.push(V(Math.cos(th) * r, 0.2 + Math.sin(th) * r, 0)); }
      p.push(taper(pts, 0.008, 0.07, c, 80, 8, (t) => (Math.sin(t * 160) > 0.2 ? col(c) : col(mid))));
      const e = pts.at(-1);
      p.push(ball(0.07, e.x, e.y, e.z, mid, 1, 1, 1, 10)); // 껍데기 입구를 막는다
      break;
    }
    case 'trilobite': { // 머리 반달 (눈) · 가운데 볼록한 축 · 양옆 마디 · 꼬리판
      p.push(rock(0.5, 0.1, 0.4, 0, 0, 0, SLAB));
      const y = 0.08;
      p.push(paint(new THREE.CylinderGeometry(0.11, 0.12, 0.03, 16, 1, false, 0, Math.PI).rotateY(-Math.PI / 2).translate(0.1, y, 0), c));
      for (const sd of [1, -1]) p.push(ball(0.02, 0.12, y + 0.02, sd * 0.05, dk, 1, 0.8, 1, 6));
      for (let i = 0; i < 8; i++) { const x = 0.06 - i * 0.026, w = 0.2 - i * 0.012; p.push(box(0.02, 0.022, w, x, y, 0, i % 2 ? c : mid), ball(0.022, x, y + 0.012, 0, dk, 0.6, 0.7, 0.8, 6)); }
      p.push(ball(0.06, -0.17, y - 0.005, 0, c, 0.8, 0.25, 1, 10));
      break;
    }
    case 'shellfossil': { // 가리비: 부채꼴에 골이 진 껍데기
      p.push(rock(0.42, 0.12, 0.3, 0, 0, 0, STONE));
      const g = new THREE.RingGeometry(0.02, 0.17, 30, 6, Math.PI * 0.12, Math.PI * 0.76);
      const pos = g.attributes.position, colors = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), yy = pos.getY(i), r = Math.hypot(x, yy), a = Math.atan2(yy, x);
        pos.setZ(i, 0.018 * Math.cos(a * 26) * (r / 0.17) + 0.04 * (1 - (r / 0.17) ** 2));
        const cc = Math.cos(a * 26) > 0 ? col(c) : col(mid);
        colors.set([cc.r, cc.g, cc.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.computeVertexNormals();
      p.push(g.rotateX(-0.45).translate(0, 0.1, 0.02), paint(new THREE.BoxGeometry(0.08, 0.04, 0.02).translate(0, 0.1, 0.02), mid));
      break;
    }
    case 'fernfossil': case 'fishfossil': { // 세운 돌판에 찍힌 자국
      const slab = rock(0.5, 0.42, 0.12, 0, 0, 0, SLAB);
      p.push(slab, box(0.44, 0.34, 0.02, 0, 0.21, 0.045, light(SLAB, 0.15).getHex()));
      const z = 0.058;
      if (f.id === 'fernfossil') for (const [x0, ang] of [[-0.08, 0.25], [0.08, -0.2]]) {
        const q = [];
        q.push(box(0.01, 0.28, 0.008, 0, 0.14, 0, dk));
        for (let i = 0; i < 9; i++) for (const sd of [1, -1]) { const L = 0.05 - i * 0.004; q.push(ball(L, sd * L * 0.9, 0.03 + i * 0.028, 0, i % 2 ? dk : mid, 1, 0.3, 0.2, 6)); }
        p.push(merge(q).rotateZ(ang).translate(x0, 0.06, z));
      } else {
        p.push(ball(0.05, 0.14, 0.22, z, dk, 1.3, 0.8, 0.2, 8)); // 머리뼈
        for (let i = 0; i < 14; i++) { const x = 0.08 - i * 0.017; p.push(ball(0.008, x, 0.22, z, dk, 1, 1, 0.5, 5)); if (i < 10) for (const sd of [1, -1]) p.push(box(0.004, 0.06 - i * 0.003, 0.006, x, 0.22 + sd * (0.035 - i * 0.0015), z, mid)); }
        for (let k = 0; k < 7; k++) { const a = -0.5 + k * 0.17; p.push(box(0.004, 0.08, 0.006, -0.18 - Math.cos(a) * 0.035, 0.22 + Math.sin(a) * 0.05, z, mid).rotateZ(0)); }
      }
      break;
    }
    case 'sharktooth': { // 톱니 가장자리 세모 이빨 · 짙은 뿌리
      p.push(rock(0.32, 0.1, 0.26, 0, 0, 0, STONE));
      const pts = [[0, 0.3]];
      for (let k = 1; k <= 8; k++) pts.push([0.11 * (k / 8) + (k % 2 ? 0.008 : 0), 0.3 - 0.24 * (k / 8)]);
      pts.push([0.12, 0.04], [-0.12, 0.04]);
      for (let k = 8; k >= 1; k--) pts.push([-0.11 * (k / 8) - (k % 2 ? 0.008 : 0), 0.3 - 0.24 * (k / 8)]);
      p.push(flat(pts, 0x4a4a52, 0.04), box(0.25, 0.06, 0.05, 0, 0.05, 0, 0x6a5a48));
      break;
    }
    case 'raptorclaw': { // 낫처럼 굽은 발톱 + 발가락뼈
      p.push(rock(0.36, 0.1, 0.24, 0, 0, 0, STONE));
      p.push(taper([V(-0.08, 0.1, 0), V(0.0, 0.2, 0), V(0.1, 0.24, 0), V(0.17, 0.17, 0), V(0.19, 0.08, 0)], 0.045, 0.006, c, 20, 8, (t) => col(c).lerp(col(dk), t * 0.6)));
      p.push(rod(V(-0.2, 0.09, 0), V(-0.09, 0.1, 0), 0.03, mid, 0.035, 8), ball(0.04, -0.09, 0.1, 0, c, 1, 1, 1, 8));
      break;
    }
    case 'mammothtusk': { // 크게 휜 상아 (뿌리가 굵고 끝이 가늘다) · 받침대 둘
      const pts = [V(-0.75, 0.25, 0), V(-0.3, 0.3, 0.05), V(0.2, 0.5, 0.12), V(0.45, 0.85, 0.05), V(0.38, 1.15, -0.1)];
      p.push(taper(pts, 0.09, 0.02, c, 30, 10, (t) => col(dark(c, 0.8)).lerp(col(c), t)));
      p.push(box(0.12, 0.25, 0.12, -0.6, 0.12, 0, 0x5a4a3a), box(0.12, 0.42, 0.12, 0.15, 0.21, 0.08, 0x5a4a3a), box(0.3, 0.03, 0.3, -0.6, 0.015, 0, 0x4a3a2a), box(0.3, 0.03, 0.3, 0.15, 0.015, 0.08, 0x4a3a2a));
      break;
    }
    case 'trikehorn': { // 트리케라톱스 머리뼈: 넓은 목 장식 · 이마 뿔 둘 · 코뿔 · 부리
      const y = 0.32;
      p.push(box(0.22, 0.25, 0.22, 0, 0.12, 0, 0x5a4a3a));
      p.push(ellip(0.28, 0.2, 0.2, 0.05, y + 0.05, 0, (x, yy) => (yy > 0.5 ? light(c, 0.1) : col(c))));
      // 목 장식: 반달 판 (가장자리 돌기) 을 머리 뒤에 세워 뒤로 젖힘
      const fr = [paint(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 22, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), mid)];
      for (let k = 0; k <= 10; k++) { const a = (k / 10) * Math.PI; fr.push(ball(0.045, Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0, c, 1, 1, 0.8, 6)); }
      for (const sd of [1, -1]) fr.push(ball(0.07, sd * 0.18, 0.2, 0.02, dk, 1.2, 1, 0.3, 8)); // 장식의 구멍
      p.push(merge(fr).rotateY(Math.PI / 2).rotateZ(0.55).translate(-0.12, y + 0.08, 0));
      for (const sd of [1, -1]) p.push(taper([V(0.12, y + 0.18, sd * 0.1), V(0.3, y + 0.38, sd * 0.13), V(0.55, y + 0.5, sd * 0.12)], 0.05, 0.01, c, 12, 8, (t) => col(c).lerp(col(dk), t * 0.5)));
      for (const sd of [1, -1]) p.push(ball(0.04, 0.12, y + 0.12, sd * 0.13, 0x2a2018, 1, 1, 0.4, 7));
      p.push(paint(new THREE.ConeGeometry(0.035, 0.14, 7).rotateZ(-0.4).translate(0.33, y + 0.17, 0), c), paint(new THREE.ConeGeometry(0.06, 0.14, 7).rotateZ(Math.PI / 2 + 0.6).translate(0.38, y - 0.02, 0), mid));
      break;
    }
    case 'dinoegg': { // 둥지 돌 위 알 다섯 (오돌토돌 얼룩 · 금 간 알 하나)
      p.push(rock(0.7, 0.14, 0.6, 0, 0, 0, 0x9a8a70));
      [[-0.15, 0.03, 0.9], [0.13, 0.07, 0.95], [0, -0.15, 0.85], [-0.02, 0.17, 0.8], [0.17, -0.12, 0.8]].forEach(([x, z, s], i) => {
        const egg = ellip(0.1 * s, 0.14 * s, 0.1 * s, x, 0.14 + 0.13 * s, z, (ex, ey, ez) => (Math.sin(ex * 23 + ey * 17) * Math.sin(ez * 19 - ey * 11) > 0.55 ? col(mid) : col(c)), 14);
        p.push(egg.rotateZ(0));
        if (i === 1) for (let k = 0; k < 4; k++) p.push(box(0.008, 0.05, 0.008, x + 0.09 * s, 0.27 + k * 0.03, z + (k % 2 ? 0.02 : -0.01), 0x3a2a1a));
      });
      break;
    }
    case 'trexskull': { // 티라노 머리뼈: 길쭉한 머리 · 옆 구멍 (짙게) · 큰 눈구멍 · 위아래 긴 이빨 · 조금 벌린 아래턱
      const y = 0.45, B = (yy) => (yy > 0.6 ? light(c, 0.12) : col(c));
      p.push(box(0.2, 0.3, 0.2, -0.15, 0.15, 0, 0x5a4a3a), box(0.4, 0.04, 0.32, -0.15, 0.02, 0, 0x4a3a2a));
      p.push(ellip(0.33, 0.22, 0.2, -0.05, y + 0.05, 0, (x, yy) => B(yy)), ellip(0.35, 0.13, 0.13, 0.3, y - 0.02, 0, (x, yy) => B(yy)));
      for (const sd of [1, -1]) {
        p.push(ball(0.075, -0.12, y + 0.1, sd * 0.17, 0x1e1812, 1, 1.2, 0.35, 8)); // 눈구멍
        p.push(ball(0.08, 0.12, y + 0.03, sd * 0.13, 0x2a2018, 1.6, 0.8, 0.3, 8)); // 앞 구멍
        p.push(ball(0.06, -0.3, y + 0.02, sd * 0.18, 0x2a2018, 1, 1.1, 0.35, 8));
      }
      p.push(ellip(0.42, 0.06, 0.14, 0.12, y - 0.2, 0, (x, yy) => B(yy)).rotateZ(0)); // 아래턱
      for (let i = 0; i < 9; i++) for (const sd of [1, -1]) {
        const x = 0.52 - i * 0.07;
        p.push(paint(new THREE.ConeGeometry(0.016, 0.09 - Math.abs(i - 4) * 0.006, 5).rotateX(Math.PI).translate(x, y - 0.12, sd * 0.11), 0xfff6e0));
        if (i > 0 && i < 8) p.push(paint(new THREE.ConeGeometry(0.013, 0.06, 5).translate(x + 0.03, y - 0.15, sd * 0.1), 0xfff6e0));
      }
      break;
    }
    default:
      p.push(rock(0.4, 0.12, 0.3, 0, 0, 0, STONE), ball(0.1, 0, 0.18, 0, c));
  }
  return merge(p);
}
const fossilCache = new Map();
export function exhibitFossil(f) {
  const g = new THREE.Group();
  if (f.id === 'amber') { // 호박: 반들반들 비치는 방울 속 날개 달린 작은 벌레 · 받침
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12).scale(1, 0.78, 0.85).translate(0, 0.17, 0), new THREE.MeshBasicMaterial({ color: 0xf0a030, transparent: true, opacity: 0.55, depthWrite: false }));
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6).scale(1.6, 0.6, 0.4).translate(0.04, 0.24, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff4d0, transparent: true, opacity: 0.8 }));
    const inner = [ball(0.025, 0, 0.17, 0, 0x3a2410, 1.8, 0.7, 1, 7), ball(0.015, 0.05, 0.175, 0, 0x2a1808)];
    for (const sd of [1, -1]) inner.push(ball(0.03, -0.005, 0.185, sd * 0.03, 0xc89a50, 1.2, 0.12, 1, 6), rod(V(0.01, 0.16, sd * 0.01), V(0.03, 0.14, sd * 0.04), 0.003, 0x2a1808));
    const base = [rock(0.3, 0.1, 0.24, 0, 0, 0, STONE)];
    const m1 = new THREE.Mesh(merge([...base, ...inner]), vertexColorToon);
    addOutline(m1, 0.004);
    g.add(m1, s, hl);
    return g;
  }
  if (!fossilCache.has(f.id)) fossilCache.set(f.id, fossilBuild(f));
  const m = new THREE.Mesh(fossilCache.get(f.id), vertexColorToon);
  addOutline(m, 0.008);
  g.add(m);
  return g;
}
