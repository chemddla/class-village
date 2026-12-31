// 깊은 숲 몬스터 공용 틀: 도토리 다람쥐·가시 고슴도치·버섯 지우개가 함께 쓴다 (docs/숲_사냥터_설계.md 4장)
// 몽당연필(mongdang.js)과 같은 방식: root 를 장면에 넣고 매 장면 update(dt), 동작은 play('walk') 처럼 바꾼다.
// 이 틀이 하는 것: 몸 묶음(root > body > core) · 얼굴 그림(눈·입·볼) · 느낌표·화남 표시 · 효과 조각(연기·튀는 조각·나는 것) ·
//   여러 몬스터가 똑같이 하는 동작(발견·화남·맞음·쓰러짐·등장) · 화난 채로 있을 때 얼굴 · 번쩍임
// 몬스터 파일은 부품을 붙이고, 저만의 동작(대기·걷기·특기·공격)과 부품 움직임(apply)만 쓴다
import * as THREE from 'three';
import { canvasTexture, disposeTree } from '../villager/textures.js';
import { syncToon } from '../villager/toon.js';
import { angerMark, angerPulse } from './anger.js';
import { deathPoof, stepPoof, DUSTS, LUMPS } from './poof.js';

export const PI = Math.PI;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const seg = (u, a, b) => clamp01((u - a) / (b - a));
export const smooth = (x) => x * x * (3 - 2 * x);
export const outBack = (x, s = 2) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
export const wobble = (u, k = 7, w = 24) => (u < 0 ? 0 : Math.exp(-k * u) * Math.cos(w * u));
export const lerp = (a, b, k) => a + (b - a) * k;
// 열쇠 자세 잇기: [[시각, 값], ...] 사이를 부드럽게 (스킬 동작처럼 같은 몸짓을 여러 번 되풀이할 때)
export const keys = (u, list) => {
  if (u <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (u < list[i][0]) { const [t0, v0] = list[i - 1], [t1, v1] = list[i]; return lerp(v0, v1, smooth((u - t0) / (t1 - t0))); }
  return list[list.length - 1][1];
};
// 0에서 시작해 한 번 크게 출렁이고 잦아드는 튕김 (wobble 은 1에서 시작해 첫 장면에 툭 튐)
export const bounce = (u, k = 6, w = 26) => (u < 0 ? 0 : Math.exp(-k * u) * Math.sin(w * u));

// ── 매끈한 몸 빚기: 앞뒤로 늘어선 단면(둥근 네모꼴) 사이를 부드럽게 이어 한 덩어리로 ──
// (왕악어·개굴이가 씀) st: [{ z, w(반폭), ht(위 높이), hb(아래 깊이), y(단면 가운데) }]
// paint(c, sy, z, sx): 단면 위치(sy: 아래 -1 ~ 위 1 · sx: 왼 -1 ~ 오른 1)마다 색
const cr1 = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
const KEYS = ['z', 'w', 'ht', 'hb', 'y'];
export function loft(st, paint, { sub = 5, n = 2.6, seg: S = 26 } = {}) {
  const rings = [];
  const g = (j) => st[Math.max(0, Math.min(st.length - 1, j))];
  for (let i = 0; i < st.length - 1; i++) {
    const last = i === st.length - 2;
    for (let k = 0; k < (last ? sub + 1 : sub); k++) {
      const r = {};
      for (const key of KEYS) r[key] = cr1(g(i - 1)[key], g(i)[key], g(i + 1)[key], g(i + 2)[key], k / sub);
      rings.push(r);
    }
  }
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (const r of rings) {
    for (let j = 0; j < S; j++) {
      const a = (j / S) * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const ex = Math.sign(ca) * Math.abs(ca) ** (2 / n), ey = Math.sign(sa) * Math.abs(sa) ** (2 / n);
      pos.push(r.w * ex, r.y + (ey > 0 ? r.ht : r.hb) * ey, r.z);
      paint(c, sa, r.z, ca);
      col.push(c.r, c.g, c.b);
    }
  }
  const flip = rings[rings.length - 1].z < rings[0].z;
  const tri = (a, b, d) => (flip ? idx.push(a, d, b) : idx.push(a, b, d));
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < S; j++) {
      const a = i * S + j, b = i * S + ((j + 1) % S), d = a + S, e = b + S;
      tri(a, b, d);
      tri(b, e, d);
    }
  }
  for (const [ri, out] of [[0, -1], [rings.length - 1, 1]]) { // 두 끝 막기
    const r = rings[ri];
    const ci = pos.length / 3;
    pos.push(0, r.y + (r.ht - r.hb) * 0.3, r.z);
    paint(c, 0, r.z, 0);
    col.push(c.r, c.g, c.b);
    for (let j = 0; j < S; j++) {
      const a = ri * S + j, b = ri * S + ((j + 1) % S);
      if (out > 0) tri(ci, a, b); else tri(ci, b, a);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
// 굵기가 바뀌는 관 (꼬리·긴 코): pts 를 지나는 곡선을 따라 자리 t(0 밑동 → 1 끝)마다 반지름 rOf(t) · 색 colorOf(c, t, 둘레각)
// cap: 끝을 둥글게 막음 (안 막으면 뚫린 구멍으로 외곽선 안쪽이 까맣게 보인다)
export function taperTube(pts, rOf, colorOf, { n = 32, seg: S = 12, cap = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, n, 0.01, S);
  const p = geo.attributes.position, col = [], c = new THREE.Color(), q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n, ctr = curve.getPointAt(t), k = rOf(t) / 0.01;
    for (let j = 0; j <= S; j++) {
      const v = i * (S + 1) + j;
      q.fromBufferAttribute(p, v).sub(ctr).multiplyScalar(k).add(ctr);
      p.setXYZ(v, q.x, q.y, q.z);
      colorOf(c, t, (j / S) * PI * 2);
      col.push(c.r, c.g, c.b);
    }
  }
  if (cap) { // 마지막 고리를 반구 모양으로 오므려 잇는다
    const CAP = 4, W = S + 1, pos = [...p.array], idx = [...geo.index.array], end = curve.getPointAt(1), dir = curve.getTangentAt(1), r = rOf(1);
    for (let k = 1; k <= CAP; k++) {
      const a = (k / CAP) * (PI / 2);
      for (let j = 0; j <= S; j++) {
        q.fromBufferAttribute(p, n * W + j).sub(end).multiplyScalar(Math.cos(a)).add(end).addScaledVector(dir, r * Math.sin(a));
        pos.push(q.x, q.y, q.z);
        col.push(...col.slice((n * W + j) * 3, (n * W + j) * 3 + 3));
      }
      for (let j = 1; j <= S; j++) {
        const v = (n + k - 1) * W + j - 1;
        idx.push(v, v + W, v + 1, v + W, v + W + 1, v + 1);
      }
    }
    geo.deleteAttribute('uv');
    geo.deleteAttribute('normal');
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
// 또렷한 줄무늬: 꼭짓점 색으로 칠하면 경계가 톱니처럼 들쭉날쭉해서, 띠 그림을 한 줄로 만들어 입힌다
// bands: [[색, 너비 몫], ...] 한 벌이 되풀이됨 · stripeUV 의 f(x, y, z) 가 1 늘 때마다 한 벌
export function stripeMat(bands, roughness = 0.75) {
  const all = bands.reduce((s, b) => s + b[1], 0);
  const map = canvasTexture(`forestStripe:${bands.join('/')}`, 512, 4, (g, w, h) => {
    let x = 0;
    for (const [c, k] of bands) { g.fillStyle = c; g.fillRect(x, 0, w, h); x += (k / all) * w; }
  });
  return new THREE.MeshStandardMaterial({ map, roughness });
}
export function stripeUV(geo, f) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = f(p.getX(i), p.getY(i), p.getZ(i)); uv[i * 2 + 1] = 0.5; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
// z 자리의 단면 (단면 사이를 곧게 이어 어림)
export function at(st, z) {
  const s = [...st].sort((p, q) => p.z - q.z);
  if (z <= s[0].z) return s[0];
  for (let i = 0; i < s.length - 1; i++) {
    if (z <= s[i + 1].z) {
      const t = (z - s[i].z) / (s[i + 1].z - s[i].z), r = {};
      for (const key of KEYS) r[key] = lerp(s[i][key], s[i + 1][key], t);
      return r;
    }
  }
  return s[s.length - 1];
}
export const topAt = (r, x) => r.y + r.ht * Math.max(0, 1 - Math.min(1, Math.abs(x) / r.w) ** 2.6) ** (1 / 2.6);

// 여러 몬스터가 똑같이 쓰는 동작 (길이는 몬스터 파일이 바꿀 수 있다)
export const COMMON_MOTIONS = {
  idle: { label: '대기', loop: true },
  walk: { label: '걷기', loop: true },
  notice: { label: '발견!', dur: 1.3 },
  angry: { label: '화남!', dur: 1.1 },
  hit: { label: '맞음', dur: 0.9 },
  die: { label: '쓰러짐', dur: 2.0 },
  spawn: { label: '등장', dur: 0.7 },
};

const INK = '#3a2318';
const HL = 'rgba(255,255,255,0.95)';
const oval = (g, x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI * 2); };
const stroke = (g, w, c = INK) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); };
// 도안 단위: 가운데 0,0 / ±22칸. 화면 왼쪽 눈 기준(-x 가 바깥), 오른쪽 눈은 좌우를 뒤집어 그린다
const EYE_DRAW = {
  open: (g) => { oval(g, 0, 0, 7, 8); g.fillStyle = INK; g.fill(); oval(g, -2.4, -3, 2.6, 2.6); g.fillStyle = HL; g.fill(); }, // 반짝이는 동그란 눈
  wide: (g) => { oval(g, 0, 0, 9, 10); g.fillStyle = INK; g.fill(); oval(g, -3, -3.6, 3.2, 3.2); g.fillStyle = HL; g.fill(); oval(g, 3, 3.5, 1.4, 1.4); g.fill(); },
  closed: (g) => { g.beginPath(); g.moveTo(-10, 1); g.quadraticCurveTo(0, 9, 10, 1); stroke(g, 3.4); },
  happy: (g) => { g.beginPath(); g.moveTo(-10, 4); g.quadraticCurveTo(0, -7, 10, 4); stroke(g, 3.4); }, // 웃는 눈 ^ ^
  squint: (g) => { g.beginPath(); g.moveTo(-9, -9); g.lineTo(8, 0); g.lineTo(-9, 9); stroke(g, 3.6); },
  dead: (g) => { g.beginPath(); g.moveTo(-8, -8); g.lineTo(8, 8); g.moveTo(8, -8); g.lineTo(-8, 8); stroke(g, 3.4); },
  dizzy: (g) => { g.beginPath(); for (let a = 0; a < PI * 5; a += 0.2) g.lineTo(Math.cos(a) * a * 0.7, Math.sin(a) * a * 0.7); stroke(g, 2.6); },
  angry: (g) => { // 동그란 눈 윗부분을 비스듬히(안쪽이 낮게) 잘라 내고 그 위에 굵은 눈썹
    oval(g, 0, 1, 7, 8); g.fillStyle = INK; g.fill();
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.moveTo(-22, -22); g.lineTo(22, -22); g.lineTo(22, 2); g.lineTo(-22, -7); g.closePath(); g.fill();
    g.restore();
    g.beginPath(); g.moveTo(-11, -11); g.lineTo(10, -3); stroke(g, 4);
  },
};
const MOUTH_DRAW = {
  smile: (g) => { g.beginPath(); g.moveTo(-5, -1); g.quadraticCurveTo(0, 4, 5, -1); stroke(g, 2.6); },
  wide: (g) => { g.beginPath(); g.moveTo(-19, -3); g.quadraticCurveTo(0, 9, 19, -3); stroke(g, 2.4); }, // 개구리처럼 넓적한 입
  cat: (g) => { g.beginPath(); g.moveTo(-7, -1); g.quadraticCurveTo(-3.5, 4, 0, -1); g.quadraticCurveTo(3.5, 4, 7, -1); stroke(g, 2.6); }, // ω 모양 (오물오물)
  o: (g) => { oval(g, 0, 1, 4.5, 6); g.fillStyle = '#8a3a2e'; g.fill(); stroke(g, 2.4); },
  gape: (g) => { // 넓적한 입을 쩍 벌림 (두꺼비 하품·덥석: 작은 o 입은 큰 얼굴에서 점처럼 보였다)
    const lip = () => { g.beginPath(); g.moveTo(-18, -3); g.quadraticCurveTo(0, 1, 18, -3); g.quadraticCurveTo(0, 19, -18, -3); g.closePath(); };
    lip(); g.fillStyle = '#7a2f26'; g.fill();
    g.save(); lip(); g.clip(); oval(g, 0, 8.5, 9, 3.2); g.fillStyle = '#d9687a'; g.fill(); g.restore(); // 혀
    lip(); stroke(g, 2.4);
  },
  sulk: (g) => { g.beginPath(); g.moveTo(-19, 4); g.bezierCurveTo(-9, -3, 9, -3, 19, 4); stroke(g, 2.6); }, // 넓적한 입을 꾹 다물고 양끝을 내린 뿌루퉁 (두꺼비가 화날 때: 이빨 입은 넓은 입에서 어색했다)
  frown: (g) => { g.beginPath(); g.moveTo(-6, 4); g.quadraticCurveTo(0, -4, 6, 4); stroke(g, 3); },
  wavy: (g) => { g.beginPath(); g.moveTo(-9, 1); for (let i = 1; i <= 6; i++) g.lineTo(-9 + i * 3, i % 2 ? -2 : 2); stroke(g, 2.6); },
  grit: (g) => {
    g.beginPath(); g.roundRect(-8, -3.5, 16, 7, 2.5); g.fillStyle = '#ffffff'; g.fill(); stroke(g, 2.2);
    g.beginPath(); g.moveTo(-7, 0); g.lineTo(7, 0); g.moveTo(-2.7, -3.5); g.lineTo(-2.7, 3.5); g.moveTo(2.7, -3.5); g.lineTo(2.7, 3.5); stroke(g, 1.3);
  },
  snout: (g) => { // 동물 주둥이 입: 코 밑에서 내려온 짧은 세로줄 + 작은 ω (다람쥐)
    g.beginPath(); g.moveTo(0, -6); g.lineTo(0, -0.5); stroke(g, 2.2);
    g.beginPath(); g.moveTo(-6, -1.5); g.quadraticCurveTo(-3, 3, 0, -0.5); g.quadraticCurveTo(3, 3, 6, -1.5); stroke(g, 2.4);
  },
  tooth: (g) => { // 다람쥐 앞니 두 개
    g.beginPath(); g.moveTo(-6, -2); g.quadraticCurveTo(0, 2, 6, -2); stroke(g, 2.4);
    g.beginPath(); g.rect(-3, 0, 6, 5); g.fillStyle = '#ffffff'; g.fill(); stroke(g, 1.6);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 5); stroke(g, 1.2);
  },
};

const blushTex = () => canvasTexture('forestBlush', 64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  for (let i = 0; i <= 10; i++) gr.addColorStop(i / 10, `rgba(255,130,140,${(0.7 * Math.exp(-((i / 10) ** 2) * 4.2)).toFixed(3)})`);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
const scleraTex = () => canvasTexture('forestSclera', 64, 64, (g, w, h) => {
  g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 3, 0, PI * 2);
  g.fillStyle = '#ffffff'; g.fill();
  g.lineWidth = 3; g.strokeStyle = 'rgba(58,35,24,0.6)'; g.stroke();
});
const bangTex = () => canvasTexture('forestBang', 64, 128, (g, w, h) => {
  g.font = '900 110px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 14;
  g.strokeStyle = '#4a3525';
  g.strokeText('!', w / 2, h / 2 + 6);
  g.fillStyle = '#ff6b5a';
  g.fillText('!', w / 2, h / 2 + 6);
});
const faceTex = (kind, s, draw) => canvasTexture(`forestFace:${kind}:${s}`, 96, 96, (g, w, h) => {
  g.translate(w / 2, h / 2);
  g.scale((s < 0 ? 1 : -1) * w / 44, h / 44);
  draw(g);
});

// 효과 조각에 같이 쓰는 모양·재질 (몬스터마다 새로 만들지 않는다)
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const PUFF_GEO = new THREE.SphereGeometry(0.02, 12, 9);
const PUFF_MAT = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 1 });

// 맞으면 빠지는 조각 모양: 털 뭉치(끝이 휘는 한 줌) · 비늘(납작한 물방울). r: 길이의 반쯤. 동그란 공을 쓰면 구슬이 튀는 것처럼 보인다
export function furGeo(r = 0.006) {
  const g = new THREE.SphereGeometry(1, 14, 12), p = g.attributes.position; // 통통한 뿌리에서 끝이 뾰족하게 휘는 털 한 줌
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), w = y > -0.2 ? 1 - 0.95 * ((y + 0.2) / 1.2) ** 1.3 : 1;
    p.setXYZ(i, (p.getX(i) * w * 0.62 + 0.42 * (y + 1) * (y + 1) * 0.5) * r, y * 1.45 * r, p.getZ(i) * w * 0.42 * r);
  }
  g.computeVertexNormals();
  return g;
}
export const scaleGeo = (r = 0.006) => new THREE.SphereGeometry(1, 12, 8).scale(r, r * 0.28, r * 1.25);

// name: 이름 (root 이름) · motions: 이 몬스터 동작 표 (COMMON_MOTIONS 위에 덮어씀) · top: 머리 꼭대기 높이 (느낌표·화남 표시 자리)
export function createCritter({ name, motions, top, fxParent = null, onDone = null, outlineScale = 1, lift = 0.0025 }) {
  const MOTIONS = { ...COMMON_MOTIONS, ...motions };
  const mat = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });
  const add = (geo, m, parent, nm = '부품', outline = 0.002) => {
    const o = new THREE.Mesh(geo, m);
    o.name = nm;
    o.castShadow = true;
    o.userData.outlineWidth = outline;
    parent.add(o);
    return o;
  };
  // root(위치·방향) > body(자리·찌부) > core(바닥 기준으로 기울이기)
  const root = new THREE.Group();
  root.name = name;
  const body = new THREE.Group();
  root.add(body);
  const core = new THREE.Group();
  body.add(core);

  // ── 얼굴: 타원 몸 겉면에 딱 붙인 얇은 판 (눈·입·볼) ──
  // shape: { parent, c: [x, y, z] 타원 가운데, r: [rx, ry, rz] }. 판은 (x, y) 자리에서 타원 겉면 위, 겉면 방향을 바라본다
  const decals = [];
  const onShape = (shape, x, y, push = 0.0006) => {
    const [cx, cy, cz] = shape.c, [rx, ry, rz] = shape.r;
    const k = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
    const z = cz + rz * Math.sqrt(Math.max(0, k));
    const n = new THREE.Vector3((x - cx) / rx ** 2, (y - cy) / ry ** 2, (z - cz) / rz ** 2).normalize();
    return { p: new THREE.Vector3(x, y, z).addScaledVector(n, push), n };
  };
  const decal = (shape, w, h, x, y, map, nm, push = 0.0006) => {
    const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false,
      roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -3 }), shape.parent, nm);
    const { p, n } = onShape(shape, x, y, push);
    m.position.copy(p);
    m.quaternion.setFromUnitVectors(Z_AXIS, n); // 부모 기준으로 겉면 방향을 바라봄 (lookAt 은 월드 좌표라 부모가 옮겨져 있으면 어긋난다)
    m.castShadow = false;
    m.renderOrder = 1;
    decals.push(m);
    return m;
  };
  // 겉면을 따라 휜 그림판: 넓은 그림(개구리 입처럼)도 둥근 몸에 그림처럼 딱 붙어 끝이 떠 보이지 않는다
  // 판의 꼭짓점마다 타원 겉면 위 자리로 옮긴다 (판 귀퉁이가 몸 둘레 밖이면 둘레에 붙임: 그 자리는 그림이 없는 투명한 곳)
  const wrapDecal = (m, shape, w, h, x, y, push = 0.0006) => {
    const g = new THREE.PlaneGeometry(w, h, 16, 10);
    const P = g.getAttribute('position');
    const inv = new THREE.Matrix4().compose(m.position, m.quaternion, new THREE.Vector3(1, 1, 1)).invert();
    const v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.copy(onShape(shape, x + P.getX(i), y + P.getY(i), push).p).applyMatrix4(inv);
      P.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    m.geometry.dispose();
    m.geometry = g;
    return m;
  };
  const face = { eyes: [], mouth: null };
  // eye: 눈 크기 · gap: 두 눈 사이 반 · y: 눈 높이 · mouthY · mouthW · blush: [반 간격, 높이, 너비]
  // eyeShapes: [왼눈, 오른눈] 눈만 따로 붙일 겉면 (개구리 눈알·부엉이 얼굴판처럼 눈이 다른 부품 위에 있을 때) · mouthShape: 입만 다른 겉면에
  // sclera: 눈 뒤에 하얀 흰자 (몸이 어두워 까만 눈이 안 보일 때, 눈 크기에 대한 배율)
  function makeFace(shape, { eye, gap, y, mouthY, mouthW = eye * 0.8, blush = null, mouth = 'smile', eyeShapes = null, mouthShape = null, mouthH = mouthW, sclera = 0 }) {
    if (sclera) for (const s of [-1, 1]) decal(eyeShapes?.[s < 0 ? 0 : 1] ?? shape, eye * sclera, eye * sclera, s * gap, y, scleraTex(), '흰자', 0.0004);
    if (blush) for (const s of [-1, 1]) decal(shape, blush[2], blush[2] * 0.58, s * blush[0], blush[1], blushTex(), '볼');
    face.eyes = [-1, 1].map((s) => ({ s, kind: 'open', m: decal(eyeShapes?.[s < 0 ? 0 : 1] ?? shape, eye, eye, s * gap, y, faceTex('open', s, EYE_DRAW.open), '눈', sclera ? 0.0009 : 0.0006) }));
    const ms = mouthShape ?? shape;
    face.mouth = { kind: mouth, base: mouth, m: wrapDecal(decal(ms, mouthW, mouthH, 0, mouthY, faceTex(mouth, 1, MOUTH_DRAW[mouth]), '입'), ms, mouthW, mouthH, 0, mouthY) }; // 입은 겉면을 따라 휘어 붙임
  }

  const sweat = add(new THREE.SphereGeometry(0.005, 12, 9).scale(0.8, 1.3, 0.8), mat('#bfe8ff', 0.2), core, '땀');
  sweat.visible = false;
  const bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: bangTex(), transparent: true }));
  bang.visible = false;
  root.add(bang);
  const anger = angerMark();
  root.add(anger);

  // ── 효과 조각: 몸이 움직여도 제자리에 남도록 바깥(fxParent)에 둔다 ──
  const fx = new THREE.Group();
  fx.name = `${name}효과`;
  (fxParent ?? root).add(fx);
  const parts = [];
  const tmp = new THREE.Vector3();
  const toFx = (v) => (fxParent ? v : root.worldToLocal(v));
  const k = () => (fxParent ? root.scale.x : 1);
  const floorY = () => (fxParent ? root.position.y : 0);
  // 몸 부품 obj 의 local 자리 → 효과 자리
  const at = (obj, x, y, z) => toFx(obj.localToWorld(new THREE.Vector3(x, y, z)));
  // 몬스터가 바라보는 쪽 (땅과 나란히, 효과 좌표)
  const forward = () => {
    const f = toFx(core.localToWorld(new THREE.Vector3(0, 0, 1))).sub(toFx(core.localToWorld(new THREE.Vector3())));
    f.y = 0;
    return f.normalize();
  };
  // 튀었다가 떨어져 바닥에서 통 튀고 멈추는 조각
  function fall(geo, m, pos, v, { life = 1.6, spin = 10, outline = true } = {}) {
    const o = add(geo, m, fx, '조각');
    if (!outline) o.userData.noOutline = true;
    o.position.copy(pos);
    o.scale.setScalar(k());
    o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    parts.push({ m: o, v: v.multiplyScalar(k()), kind: 'fall', age: 0, life, spin });
    return o;
  }
  // 몸 둘레에서 사방으로 튀는 조각 n 개
  function chips(geo, mats, obj, y, n, speed = 0.3, outline = true) {
    const c = at(obj, 0, y, 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2;
      fall(geo, mats[i % mats.length], c, new THREE.Vector3(Math.cos(a) * speed, 0.4 + Math.random() * 0.35, Math.sin(a) * speed).multiplyScalar(0.6 + Math.random() * 0.5), { outline });
    }
  }
  // 몽글 연기: 둘레로 퍼졌다 사라짐
  function puffs(obj, y, n, { size = 1.2, m = PUFF_MAT, spread = 0.03, rise = 0.06 } = {}) {
    const c = at(obj, 0, y, 0);
    for (let i = 0; i < n; i++) {
      const o = add(PUFF_GEO, m, fx, '연기');
      o.castShadow = false;
      const a = (i / n) * PI * 2;
      o.position.copy(c).add(tmp.set(Math.cos(a) * spread, (Math.random() - 0.3) * spread, Math.sin(a) * spread).multiplyScalar(k()));
      const v = new THREE.Vector3(Math.cos(a) * 0.12, rise + Math.random() * 0.05, Math.sin(a) * 0.12).multiplyScalar(k());
      parts.push({ m: o, v, kind: 'puff', age: 0, life: 0.6, size: size * k() * (0.8 + Math.random() * 0.5) });
    }
  }
  // 흙먼지: 울퉁불퉁한 먼지 덩이가 둘레로 굴러 나가 사그라짐 (테두리 없음). look: 먼지 색 (poof.js DUSTS) · size 1 이 반지름 0.02 · speed 퍼지는 빠르기
  function dust(obj, y, n, { look = hooks.dust ?? 'sand', size = 0.7, spread = 0.03, rise = 0.03, speed = 0.13 } = {}) {
    const c = at(obj, 0, y, 0), s = k(), D = DUSTS[look], mats = [...D.dirt, D.cloud[2]], a0 = Math.random() * PI * 2;
    for (let i = 0; i < n; i++) {
      const o = add(LUMPS[i % LUMPS.length], mats[Math.floor(Math.random() * mats.length)], fx, '먼지');
      o.castShadow = false;
      o.userData.noOutline = true;
      const a = a0 + ((i + Math.random() * 0.7) / n) * PI * 2, r = spread * (0.6 + Math.random() * 0.6), v = speed * (0.5 + Math.random() * 0.9), z = size * (0.6 + Math.random() * 0.7) * s;
      o.position.set(c.x + Math.cos(a) * r * s, Math.max(c.y + (Math.random() - 0.3) * r * s * 0.5, floorY() + 0.008 * z), c.z + Math.sin(a) * r * s);
      o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      o.scale.setScalar(0);
      parts.push({ m: o, v: new THREE.Vector3(Math.cos(a) * v, rise * (0.5 + Math.random()), Math.sin(a) * v).multiplyScalar(s), kind: 'poof', age: -Math.random() * 0.05, life: 0.4 + Math.random() * 0.3, size: z, flat: 0.75, drag: 4.5, lift: 0.02 * s, floor: floorY() + 0.006 * z, ph: Math.random() * 6, spin: Math.random() * 2 - 1 });
    }
  }
  // 쓰러질 때 펑 (poof.js: 가운데 구름 · 바닥 먼지 띠 · 꼬리 김)
  function poof(obj, y, { size = Math.min(1.6, Math.max(0.75, top / 0.11)) } = {}) { // 몸 높이에 맞춘 크기
    parts.push(...deathPoof(fx, at(obj, 0, y, 0), k(), floorY(), { size, look: hooks.dust }));
  }
  // 천천히 떠오르며 흔들리는 가루 (버섯 포자 등)
  function drift(geo, m, pos, { life = 1.8, size = 1, v = new THREE.Vector3(0, 0.05, 0) } = {}) {
    const o = add(geo, m, fx, '가루');
    o.castShadow = false;
    o.userData.noOutline = true;
    o.position.copy(pos);
    parts.push({ m: o, v: v.multiplyScalar(k()), kind: 'drift', age: 0, life, size: size * k(), ph: Math.random() * 6 });
  }
  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      const r = p.age / p.life;
      if (r >= 1) { fx.remove(p.m); parts.splice(i, 1); continue; }
      if (p.kind === 'poof') stepPoof(p, dt);
      else if (p.kind === 'fall') {
        p.v.y -= 1.6 * k() * dt;
        p.m.position.addScaledVector(p.v, dt);
        const floor = floorY() + 0.004 * k();
        if (p.m.position.y < floor) {
          p.m.position.y = floor;
          p.v.set(p.v.x * 0.3, Math.abs(p.v.y) > 0.15 * k() ? -p.v.y * 0.35 : 0, p.v.z * 0.3);
          p.spin *= 0.3;
        }
        p.m.rotation.x += p.spin * dt;
        p.m.scale.setScalar(k() * (r > 0.8 ? (1 - r) / 0.2 : 1));
      } else if (p.kind === 'puff') {
        p.v.multiplyScalar(1 - 4 * dt);
        p.m.position.addScaledVector(p.v, dt);
        p.m.scale.setScalar(p.size * Math.sin(Math.min(1, r * 1.3) * PI) * (0.7 + r));
      } else if (p.kind === 'drift') {
        p.m.position.addScaledVector(p.v, dt);
        p.m.position.x += Math.sin(p.age * 4 + p.ph) * 0.02 * k() * dt;
        p.m.scale.setScalar(p.size * Math.min(1, r * 6) * (r > 0.7 ? (1 - r) / 0.3 : 1));
      }
    }
  }

  // ── 동작 ──
  let state = 'idle';
  let u = 0;
  let t = 0;
  let mood = null;
  let moodT = 0;
  const fired = new Set();
  const once = (key, when) => (u >= when && !fired.has(key) ? (fired.add(key), true) : false);
  // 동작이 바뀔 때 앞 동작의 마지막 자세에서 새 동작으로 잠깐 섞어 넘어감 (툭 끊기지 않게)
  // 맞음·쓰러짐은 탁 맞는 맛이 살도록 아주 짧게, 나타남·번쩍임은 섞지 않음
  let lastP = null;
  let fromP = null;
  let blendDur = 0.2;
  const NO_BLEND = new Set(['show', 'flash']);
  const PERIOD = { rx: PI * 2, ry: PI * 2, rz: PI * 2, roll: PI * 2, step: 2 }; // 돌기는 가까운 쪽으로 (여러 바퀴 구른 뒤 되감기지 않게)
  function mixPose(P, A, k) {
    for (const key in P) {
      if (NO_BLEND.has(key)) continue;
      let a = A[key];
      const b = P[key];
      if (typeof b === 'number' && typeof a === 'number') {
        const per = PERIOD[key];
        if (per && !A.turned) A[key] = a = b + (((a - b) % per) + per * 1.5) % per - per / 2; // 도는 쪽은 처음 한 번만 정함 (섞는 도중에 바뀌면 반대로 홱 돈다)
        P[key] = lerp(a, b, k);
      } else if (Array.isArray(b) && Array.isArray(a) && a.length === b.length) {
        P[key] = b.map((v, i) => lerp(a[i], v, k));
      }
    }
    A.turned = true;
  }
  function play(nm) {
    if (!MOTIONS[nm] && nm !== 'gone') return;
    fromP = lastP && state !== 'gone' && nm !== 'gone' && nm !== 'spawn' ? lastP : null;
    blendDur = hooks.blend?.(state, nm) ?? (nm === 'hit' || nm === 'die' ? 0.06 : 0.2);
    state = nm;
    u = 0;
    fired.clear();
  }

  // 몬스터 파일이 채우는 것: pose(P, ctx) 저만의 동작 (처리했으면 true) · apply(P) 부품 움직임 · onHit/onDie 맞을 때·쓰러질 때 효과
  const hooks = { pose: () => false, apply: () => {}, hitFx: () => {}, dieFx: () => {}, breath: 2.4, topY: top, bangX: 0.04, angerX: -0.045, markZ: 0, dust: null, blend: null }; // markZ: 느낌표·화남 표시를 머리 쪽으로 (몸이 긴 몬스터) · dust: 쓰러질 때 펑 먼지 색 (poof.js DUSTS) · blend(앞 동작, 새 동작): 섞어 넘어가는 시간(초), 없거나 undefined 면 공통 시간

  // 여러 몬스터가 똑같이 하는 동작
  function commonPose(P) {
    if (state === 'notice') {
      // 웅크림 → 폴짝 (늘어남은 재빨리 이어서) → 내려앉으며 찌부 출렁 (모두 앞 자세에서 이어짐)
      if (u < 0.12) { const k = smooth(u / 0.12); P.sy = 1 - 0.15 * k; P.sxz = 1 + 0.08 * k; }
      const j = seg(u, 0.12, 0.5);
      if (u >= 0.12 && u < 0.5) {
        const k = smooth(seg(u, 0.12, 0.2));
        P.y = Math.sin(j * PI) * 0.035;
        P.sy = lerp(0.85, 1.12 - 0.12 * j, k);
        P.sxz = lerp(1.08, 0.95 + 0.05 * j, k);
      }
      if (u >= 0.5) { const w = bounce(u - 0.5); P.sy = 1 - 0.18 * w; P.sxz = 1 + 0.09 * w; }
      const surprise = u < 0.12 ? 0 : u < 1.0 ? 1 : 1 - seg(u, 1.0, 1.3);
      P.eyeS = 1 + 0.35 * surprise;
      P.blink = 1;
      P.mouth = surprise > 0.5 ? 'o' : P.mouth;
      P.bang = u < 0.12 ? 0 : u < 1.0 ? outBack(seg(u, 0.12, 0.3)) : 1 - seg(u, 1.0, 1.3);
      P.perk = surprise;
    } else if (state === 'angry') {
      const crouch = smooth(seg(u, 0, 0.14)) * (1 - seg(u, 0.14, 0.22));
      const puff = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1)));
      const shake = smooth(seg(u, 0.14, 0.2)) * (1 - smooth(seg(u, 0.78, 0.85))); // 떨기는 살며시 시작해 살며시 멎음
      P.sy = 1 - 0.14 * crouch + 0.07 * puff;
      P.sxz = 1 + 0.07 * crouch + 0.05 * puff;
      P.rz = Math.sin(u * 55) * 0.05 * shake;
      P.x = Math.sin(u * 70) * 0.0025 * shake;
      P.y = Math.abs(Math.sin(u * PI * 4.5)) * 0.008 * shake; // 쿵쿵 구르기
      P.eyes = 'angry';
      P.blink = 1;
      P.mouth = 'grit';
      P.anger = angerPulse(u - 0.14, t);
      P.red = puff;
      P.perk = puff;
    } else if (state === 'hit') {
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 26);
      P.sy = 1 - 0.25 * w;
      P.sxz = 1 + 0.15 * w;
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.z = -0.03 * Math.sin(Math.min(1, u / 0.7) * PI);
      P.rx = -0.4 * Math.exp(-5 * u);
      P.y = hooks.back * Math.sin(-P.rx); // 뒤로 젖혀질 때 엉덩이가 땅에 안 박히게
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
    } else if (state === 'die') {
      // 번쩍 → 폴짝 뛰며 옆으로 쿵 → 어질어질 누워 있다가 → 펑
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      { const w = wobble(u, 6, 26); P.sy = 1 - 0.25 * w; P.sxz = 1 + 0.15 * w; } // 찌부 출렁은 끊지 않고 저절로 잦아들게
      const j = seg(u, 0.15, 0.55);
      P.rz = (PI / 2) * smooth(j);
      P.y = Math.sin(j * PI) * 0.03 + hooks.lie * smooth(j);
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.mouth = 'wavy';
      P.blink = 1;
      P.limp = smooth(j);
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('puff', 1.4)) { poof(core, 0.05); hooks.dieFx(); }
    } else if (state === 'spawn') {
      P.show = outBack(seg(u, 0.05, 0.45), 2.4);
      P.blink = u > 0.5 && u < 0.6 ? 0.1 : 1;
    } else if (state === 'gone') {
      P.show = 0;
    } else return false;
    return true;
  }

  const P0 = () => ({ sy: 1, sxz: 1, x: 0, y: 0, z: 0, ry: 0, rx: 0, rz: 0, eyes: 'open', eyeS: 1, blink: 1, mouth: null,
    bang: 0, sweat: false, flash: 0, show: 1, anger: 0, red: 0, perk: 0, limp: 0 });
  function update(dt) {
    t += dt;
    u += dt;
    moodT += dt;
    const P = P0();
    P.mouth = face.mouth?.base ?? 'smile';
    const br = Math.sin(t * hooks.breath);
    P.sy = 1 + 0.025 * br;
    P.sxz = 1 - 0.012 * br;
    if (t % 3.3 < 0.12) P.blink = 0.1;
    const M = MOTIONS[state];
    const ctx = { state, u, t, dt, once, P };
    if (!hooks.pose(P, ctx)) commonPose(P);

    if (mood === 'angry' && P.show > 0.5 && state !== 'die') {
      if (P.eyes === 'open' && P.blink >= 0.5) P.eyes = 'angry';
      if (P.mouth === face.mouth?.base) P.mouth = 'frown';
      if (state !== 'angry') P.anger = Math.max(P.anger, 0.75 * angerPulse(moodT, t));
    }
    if (fromP && u < blendDur) mixPose(P, fromP, smooth(u / blendDur));
    lastP = P;
    if (M && !M.loop && u >= M.dur) {
      const ended = state;
      play(ended === 'die' ? 'gone' : 'idle');
      onDone?.(ended);
    }

    body.scale.set(P.sxz * P.show, P.sy * P.show, P.sxz * P.show);
    body.position.set(P.x, P.y + lift, P.z);
    body.rotation.y = P.ry;
    core.rotation.set(P.rx, 0, P.rz);
    hooks.apply(P, ctx);
    let eyeKind = P.eyes;
    if (eyeKind === 'open') eyeKind = P.blink < 0.5 ? 'closed' : P.eyeS > 1.15 ? 'wide' : 'open';
    for (const e of face.eyes) {
      const k = hooks.eyeOf ? hooks.eyeOf(e.s, eyeKind) : eyeKind; // 몬스터마다 한쪽 눈만 따로 (예: 흉터 난 눈은 늘 감음)
      if (e.kind === k) continue;
      e.kind = k;
      e.m.material.map = faceTex(k, e.s, EYE_DRAW[k]);
    }
    if (face.mouth && face.mouth.kind !== P.mouth) {
      face.mouth.kind = P.mouth;
      face.mouth.m.material.map = faceTex(P.mouth, 1, MOUTH_DRAW[P.mouth]);
    }
    sweat.visible = P.sweat;
    if (P.sweat) sweat.position.set(hooks.sweatAt[0], hooks.sweatAt[1] - ((u * 1.5) % 1) * 0.02, hooks.sweatAt[2]);
    bang.visible = P.bang > 0.001;
    bang.scale.set(0.035 * P.bang, 0.07 * P.bang, 1);
    bang.position.set(hooks.bangX, hooks.topY + 0.05 + P.y, hooks.markZ);
    anger.visible = P.anger > 0.001;
    anger.scale.setScalar(0.05 * P.anger);
    anger.position.set(hooks.angerX, hooks.topY + 0.03 + P.y, hooks.markZ);

    updateParts(dt);
    syncToon(root, true, outlineScale);
    if (fxParent) syncToon(fx, true, outlineScale);
    core.traverse((o) => {
      if (o.isMesh && !o.userData.isOutline && !o.userData.glow && !o.material.transparent && o.material.emissive) {
        const red = o.userData.noRed ? 0 : P.red; // 까만 코처럼 화나도 안 붉어지는 부품
        o.material.emissive.setRGB(P.flash + red * 0.32, P.flash + red * 0.02, P.flash * 0.9);
      }
    });
  }
  hooks.lie = 0.03; // 옆으로 누웠을 때 몸 가운데가 뜨는 높이 (몬스터마다)
  hooks.back = 0; // 몸 가운데에서 뒤 끝까지 길이 (맞아서 젖혀질 때 그만큼 듦)
  hooks.sweatAt = [0.03, top * 0.75, 0.02];

  const api = {
    root,
    play,
    update,
    setMood(m) { if (m !== mood) { mood = m; moodT = 0; } },
    get state() { return state; },
    get time() { return u; },
    dispose() { fx.removeFromParent(); disposeTree(fx); }, // 바깥(fxParent)에 둔 효과 조각까지 치움 (몸은 부른 쪽이)
  };

  // 실제로 움직이는 빠르기에 맞춰 걷기: 느리면 보폭을 줄여 천천히, 빠르면 박자를 올려 발이 땅에서 덜 미끄러진다
  // v0: rate·amp 가 1일 때 땅을 짚은 발이 뒤로 가는 빠르기 (몸 도안 단위/초). 부르는 쪽이 api.setSpeed 로 실제 빠르기를 알려 준다
  function walker(v0) {
    const G = { rate: 1, amp: 1 };
    api.setSpeed = (v) => {
      const r = v / v0;
      G.rate = Math.min(2.4, Math.max(0.45, r / 1.15, Math.sqrt(r)));
      G.amp = Math.min(1.15, Math.max(0.35, r / G.rate));
    };
    return G;
  }

  return {
    root, body, core, fx, add, mat, makeFace, onShape, hooks, MOTIONS,
    at, forward, fall, chips, puffs, dust, poof, drift, walker,
    api,
  };
}
