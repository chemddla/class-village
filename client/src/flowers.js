// 꽃 모양. 채집하는 꽃: 들판 민들레(노란 꽃·솜털) · 마을 장미 · 늪 연꽃 / 심는 꽃: 튤립 · 코스모스 · 팬지 · 장미 (심는 자리와 꺾기는 village.js)
// 확인 화면: flowers.html (심는 꽃) · flowers.html?wild=1 (채집하는 꽃) · 점검: flowers.check.js
// 꽃잎과 잎을 공으로 빚으면 덩어리로 보이고 삼각형도 많이 든다. 그래서 꽃잎 한 장을 얇은 면(blade)으로 만들어 겹겹이 둘러 세운다
// 모든 도형은 뿌리가 y=0, 속성은 position · normal · color 뿐이다 (uv 없음: village.js 의 다른 물건 조각과 바로 합쳐지게)
// stage: 거리별 모양 (0 가까이 · 1 멀리 · 2 아주 멀리)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const rgb = (c) => new THREE.Color(c).toArray();
const times = (c, k) => c.map((v) => v * k);

// 꽃잎·잎 한 장: +x 로 뻗고 윗면이 하늘을 본다
// rows: 뿌리부터 [길이 비율, 너비 비율(0 이면 한 점)] · len 길이 · half 가장 넓은 곳의 반너비 · cup 양옆이 들린 정도(+ 오목, - 지붕 꼴) · curl 끝이 아래로 말린 정도
// color(t, side): 색 (t 뿌리 0 ~ 끝 1, side 가운데 0 · 가장자리 1) · both: 뒷면도 있는 얇은 껍질 (외곽선을 두르려면 있어야 한다) · thin: 가운데 줄 없이 평평하게
// rise(t): 길이를 따라 위아래로 휜 모양을 직접 줄 때 (curl 대신, 길이에 대한 비율)
function blade({ rows, len, half, cup = 0, curl = 0, rise, color, both = false, thin = false, thick = 0.12 }) {
  const pos = [], col = [], index = [], put = (x, y, z, c) => { pos.push(x, y, z); col.push(...c); return pos.length / 3 - 1; };
  const line = rows.map(([t, w], i) => {
    const x = len * t, y = len * (rise ? rise(t) : -curl * t * t * t), h = half * w, c = color(t, 1);
    if (!w) { const p = put(x, y, 0, color(t, 0)); return { l: p, r: p, c: p, b: p }; }
    const l = put(x, y + cup * h, -h, c), r = put(x, y + cup * h, h, c);
    if (thin) return { l, r, c: l, b: l };
    const m = put(x, y, 0, color(t, 0)), end = i === 0 || i === rows.length - 1;
    return { l, r, c: m, b: both && !end ? put(x, y - h * thick, 0, color(t, 0)) : m };
  });
  const quad = (a, b, c, d) => { for (const t of [[a, b, c], [b, d, c]]) if (new Set(t).size === 3) index.push(...t); };
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1], q = line[i];
    if (thin) { quad(p.l, p.r, q.l, q.r); continue; }
    quad(p.l, p.c, q.l, q.c); quad(p.c, p.r, q.c, q.r);
    if (both) { quad(p.b, p.l, q.b, q.l); quad(p.r, p.b, q.r, q.b); }
  }
  return solid(pos, col, index);
}
function solid(pos, col, index) {
  const g = new THREE.BufferGeometry().setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// three 의 기본 도형에 색을 칠해 같은 꼴로
function dab(g, color) {
  g.deleteAttribute('uv');
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); // 다면체는 번호표가 없다: 다른 조각과 합쳐지게
  const n = g.attributes.position.count, c = typeof color === 'number' ? rgb(color) : color;
  return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => c).flat(), 3));
}
// 꽃잎 n 장을 둘러 세운다: tilt 들린 각(0 눕고 π/2 곧게) · r 가운데에서 떨어진 만큼 · spin 첫 장의 방향
const ring = (n, petal, { tilt, r = 0, y = 0, spin = 0, jag = 0 }) => Array.from({ length: n }, (_, k) => petal(1 - jag * ((k * 7) % 5) / 4).rotateZ(tilt + jag * (((k * 3) % 4) / 4 - 0.4)).translate(r, y, 0).rotateY(((k + spin) / n) * TAU));
// 겹친 꽃잎마다 외곽선을 두르면 조금만 떨어져도 송이가 거뭇하게 뭉친다: rim 으로 표시한 바깥 조각에만 선이 생기게 합친다 (표시가 없으면 모두, materials.js hullIndex)
const rim = (list) => list.map((g) => { g.userData.rim = true; return g; });
function join(parts, size = 1) {
  const out = mergeGeometries(parts).scale(size, size, size);
  if (!parts.some((g) => g.userData.rim)) return out;
  const index = [];
  let at = 0;
  for (const g of parts) { if (g.userData.rim) for (const i of g.index.array) index.push(at + i); at += g.attributes.position.count; }
  out.userData.hullIndex = index;
  return out;
}
// 땅 (x0, z0) 에서 (x, y, z) 까지 살짝 휜 줄기
function stalk([x0, z0], [x, y, z], r, sides, color, bow = 0.03) {
  const pos = [], col = [], index = [], lv = [0, 0.5, 1], c = rgb(color);
  lv.forEach((t) => {
    const cx = x0 + (x - x0) * t + Math.sin(t * Math.PI) * bow, cz = z0 + (z - z0) * t;
    for (let k = 0; k < sides; k++) { const a = (k / sides) * TAU, w = r * (1.25 - t * 0.35); pos.push(cx + Math.cos(a) * w, y * t, cz + Math.sin(a) * w); col.push(...times(c, 0.78 + t * 0.32)); }
  });
  for (let i = 0; i < 2; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + ((k + 1) % sides); index.push(a, a + sides, b, b, a + sides, b + sides); }
  return solid(pos, col, index);
}

// 바람(windToon)은 높이²만큼 밀어서, 줄기 끝의 송이는 위아래가 비스듬히 늘어나 찌그러졌다. 꼭짓점마다 '바람 받는 높이'(bend)를 따로 둔다: 줄기는 제 높이, 송이는 통째로 줄기 끝 높이
const bent = (g, at) => g.setAttribute('bend', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, (_, i) => at ?? g.attributes.position.getY(i)), 1));
export function nodding(mat) {
  const base = mat.onBeforeCompile, key = `${mat.customProgramCacheKey()}-nod`;
  mat.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float bend;').replace('float wH = max(transformed.y, 0.0);', 'float wH = max(bend, 0.0);');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// ── 민들레 ── 한 포기에 대 둘: 활짝 핀 큰 송이와 낮은 작은 송이. [뿌리 x z] · 꽃 자리 · 꽃 크기
const DANDY = [{ at: [0.01, 0], head: [-0.015, 0.33, 0.01], k: 1, lean: 0.34 }, { at: [-0.015, 0.02], head: [-0.1, 0.2, 0.09], k: 0.74, lean: -0.5 }];
// 꽃대 + 땅에 붙어 둘러난 톱니 잎 (꽃이 지고 풀만 남을 때도 이것을 쓴다)
export function dandelionLeaves(stage = 0) {
  const dark = rgb(0x4f9636), lit = rgb(0x86c253), rib = rgb(0xb4d98a), far = stage > 0;
  const color = (t, side) => (side || far ? mix(dark, lit, t) : mix(rib, lit, t * 0.8)); // 가운데 잎맥은 밝게
  const rows = far ? [[0, 0.2], [0.7, 1], [1, 0]] : [[0, 0.14], [0.26, 0.62], [0.33, 0.2], [0.52, 0.86], [0.59, 0.3], [0.8, 1], [1, 0]]; // 뒤로 젖혀진 톱니
  const n = far ? 5 : 7;
  return bent(mergeGeometries([
    ...DANDY.map((d) => stalk(d.at, d.head, 0.0125, far ? 3 : 4, 0x7fb24c)),
    ...ring(n, (s) => blade({ rows, len: 0.21 * s, half: 0.04, cup: -0.25, curl: 0.42, thin: far, color }), { tilt: 0.42, r: 0.012, y: 0.008, jag: 0.25 }),
  ]));
}
const onStalks = (make) => mergeGeometries(DANDY.flatMap((d, i) => make(i).map((g) => g.scale(d.k, d.k, d.k).rotateX(d.lean).translate(...d.head)).map((g) => bent(g, d.head[1]))));
// 노란 송이 하나 (가운데가 0). 흰 바탕이라 노랑은 인스턴스 색이나 base 로: 끝은 밝고 뿌리는 짙은 주황
export function dandelionHead(stage = 0, base = 0xffffff) {
  const b = rgb(base), deep = b.map((v, i) => v * [1, 0.8, 0.5][i]), heart = b.map((v, i) => v * [1, 0.72, 0.4][i]);
  const petal = (len, half, k) => (s) => blade({ rows: stage ? [[0, 0], [1, 1]] : [[0, 0], [0.82, 1], [1, 0.45]], len: len * s, half, thin: true, color: (t) => times(mix(deep, b, Math.min(1, t * 1.5)), k) });
  if (stage) return [...ring(9, petal(0.1, 0.03, 1), { tilt: 0.16 }), dab(new THREE.ConeGeometry(0.06, 0.034, 6, 1, true).translate(0, 0.02, 0), heart)];
  return [
    ...ring(16, petal(0.104, 0.0135, 1), { tilt: 0.06, jag: 0.16 }), // 겹마다 엇갈려 둘러 난 가는 꽃잎: 바깥은 눕고 안은 선다
    ...ring(13, petal(0.08, 0.0125, 1.06), { tilt: 0.42, y: 0.004, spin: 0.5, jag: 0.16 }),
    ...ring(9, petal(0.056, 0.011, 1.12), { tilt: 0.85, y: 0.008, spin: 0.25, jag: 0.16 }),
    dab(new THREE.ConeGeometry(0.022, 0.03, 6, 1, true).translate(0, 0.024, 0), heart),
    ...ring(6, () => blade({ rows: [[0, 1], [1, 0]], len: 0.05, half: 0.014, thin: true, color: () => rgb(0x6fa83a) }), { tilt: -0.55, y: -0.004 }), // 꽃 아래 젖혀진 초록 받침
  ];
}
export const dandelionBlooms = (stage = 0) => onStalks(() => dandelionHead(stage));
// 하얀 솜털: 씨앗마다 가는 대 끝에 별 모양 솜이 펴져 둥근 공을 이룬다. 안쪽의 옅은 공이 비어 보이지 않게 받친다
export function dandelionPuffs(stage = 0) {
  return onStalks((i) => {
    const n = stage ? 14 : i ? 24 : 34, R = 0.085, out = [dab(new THREE.IcosahedronGeometry(R * 0.8, stage ? 0 : 1), 0xf1f2ec)];
    for (let k = 0; k < n; k++) {
      const y = 1 - (2 * (k + 0.5)) / n, r = Math.sqrt(1 - y * y), a = k * 2.39996, pos = [0, 0, 0, 0.004, 0, R, -0.004, 0, R], arms = stage ? 3 : 5, w = stage ? 0.036 : 0.027;
      for (let j = 0; j < arms; j++) { const b = (j / arms) * TAU + k, c = b + 0.5; pos.push(0, 0, R * 0.94, Math.cos(b) * w, Math.sin(b) * w, R * 1.06, Math.cos(c) * w, Math.sin(c) * w, R * 1.06); }
      const g = solid(pos, pos.map((v, j) => [0.97, 0.98, 1][j % 3]), pos.slice(0, pos.length / 3).map((_, j) => j));
      for (let j = 0; j < g.attributes.normal.count; j++) g.attributes.normal.setXYZ(j, 0, 0, 1); // 솜은 모두 바깥을 본다: 공처럼 둥글게 빛을 받는다
      out.push(g.lookAt(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)));
    }
    return out.map((g) => g.translate(0, R * 0.9, 0));
  });
}

// ── 장미 ── 넓적한 꽃잎이 겹겹이 감싸고 바깥 꽃잎은 끝이 뒤로 말린다. 송이 하나(가운데가 0, 반지름 약 0.055)를 조각 목록으로
// base: 꽃 색. 흰색이면 그늘만 회색으로 칠해져 인스턴스 색으로 물들일 수 있다
export function roseBloom(base = 0xffffff, stage = 0) {
  const b = rgb(base), tone = (lo, hi) => (t, side) => times(b, lo + (hi - lo) * t ** 1.4 + (side ? 0.03 : -0.03)); // 속은 짙고 꽃잎 끝은 밝다: 겹이 갈라져 보인다
  if (stage > 1) { // 봉긋한 다섯모 접시 + 짙은 속
    return [dab(new THREE.ConeGeometry(0.054, 0.05, 5, 1, true).rotateX(Math.PI).translate(0, 0.02, 0), times(b, 0.85)), dab(new THREE.ConeGeometry(0.054, 0.02, 5, 1, true).translate(0, 0.055, 0), b)];
  }
  const petal = (len, half, cup, curl, lo, hi) => (s) => blade({ rows: stage ? [[0, 0.45], [1, 1]] : [[0, 0.4], [0.62, 1], [1, 0.66]], len: len * s, half, cup, curl, both: true, color: tone(lo, hi) });
  const core = dab(new THREE.ConeGeometry(0.014, 0.022, 5, 1, true).translate(0, 0.045, 0), times(b, stage ? 0.74 : 0.6)); // 멀리서는 속을 덜 어둡게 (작은 송이가 거뭇해 보인다)
  if (stage) return [...rim(ring(5, petal(0.05, 0.034, 0.3, 0.2, 0.84, 1.1), { tilt: 0.5, r: 0.008, y: 0.012 })), ...ring(4, petal(0.04, 0.026, 0.5, 0, 0.7, 0.98), { tilt: 1.15, r: 0.008, y: 0.016, spin: 0.5 }), core];
  return [
    ...ring(5, petal(0.056, 0.034, 0.25, 0.42, 0.74, 1.08), { tilt: 0.42, r: 0.008, y: 0.01 }),
    ...ring(5, petal(0.047, 0.029, 0.42, 0.26, 0.64, 1.02), { tilt: 0.86, r: 0.009, y: 0.012, spin: 0.5 }),
    ...ring(4, petal(0.04, 0.022, 0.6, 0.1, 0.55, 0.96), { tilt: 1.22, r: 0.009, y: 0.014, spin: 0.2 }),
    ...ring(3, petal(0.036, 0.0145, 0.75, 0, 0.5, 0.86), { tilt: 1.5, r: 0.0075, y: 0.017, spin: 0.6 }),
    core,
  ];
}
// 마을 장미 포기의 송이 자리 [x, y, z, 크기, 기울기(바깥으로)]
const ROSES = [[0, 0.135, -0.02, 1.12, 0.15], [0.085, 0.1, 0.05, 0.9, 0.45], [-0.08, 0.092, 0.045, 0.82, 0.45]];
const BUD = [0.03, 0.125, 0.105]; // 아직 안 핀 봉오리
const ROSE_SIZE = 1.5;
const roseHeads = (stage, base) => {
  const out = ROSES.flatMap(([x, y, z, k, lean], i) => roseBloom(base, stage).map((g) => g.rotateY(i * 1.3).scale(k, k, k).rotateX(lean).rotateY(Math.atan2(x, z)).translate(x, y, z)));
  if (!stage) out.push(dab(new THREE.LatheGeometry([[0.006, 0], [0.019, 0.016], [0.014, 0.036], [0.001, 0.056]].map((v) => new THREE.Vector2(...v)), 5).translate(...BUD), times(rgb(base), 0.88)));
  return out;
};
export const roseBlooms = (stage = 0) => join(roseHeads(stage, 0xffffff), ROSE_SIZE);
// 장미 잎 덤불: 가지마다 끝이 뾰족한 작은 잎이 깃털처럼 마주 난다
export function roseLeaves(stage = 0) {
  const dark = rgb(0x2f6b2c), lit = rgb(0x6fb04a), out = [];
  const leaf = (len, k) => blade({ rows: [[0, 0], [0.45, 1], [1, 0]], len, half: len * 0.36, cup: 0.35, curl: 0.25, both: !stage, color: (t, side) => times(mix(dark, lit, 0.25 + 0.55 * t + side * 0.2), k) });
  const twigs = stage > 1 ? 6 : 10;
  for (let i = 0; i < twigs; i++) { // 아래 여섯은 눕고 위의 넷은 선다
    const up = i > 5, a = (i / (up ? 4 : 6)) * TAU + (up ? 0.5 : 0), tilt = up ? 0.62 : 0.2, lum = up ? 1.1 : 0.88;
    const parts = stage > 1 ? [leaf(0.13, 1).scale(1, 1, 1.5)]
      : [leaf(0.07, lum).translate(0.062, 0, 0), ...(stage ? [0.045] : [0.05, 0.022]).flatMap((d, j) => [1, -1].map((s) => leaf(stage ? 0.064 : 0.058 - j * 0.008, lum * 0.95).rotateY(-s * 0.95).translate(d, 0, s * 0.004)))];
    for (const g of parts) out.push(g.rotateZ(stage > 1 ? 0.42 : tilt).translate(stage > 1 ? -0.01 : 0.012, up ? 0.045 : 0.02, 0).rotateY(a));
  }
  if (stage < 2) for (const [x, y, z] of [...ROSES, ...(stage ? [] : [BUD])]) {
    out.push(stalk([0, 0], [x, y + 0.01, z], 0.0055, 3, 0x4f8a38, 0));
    if (!stage) out.push(...ring(5, () => blade({ rows: [[0, 1], [1, 0]], len: 0.034, half: 0.01, thin: true, color: () => rgb(0x6aa64a) }), { tilt: 0.35 }).map((g) => g.translate(x, y + 0.006, z))); // 꽃받침
  }
  return mergeGeometries(out).scale(ROSE_SIZE, ROSE_SIZE, ROSE_SIZE);
}

// ── 연꽃 ── 끝이 뾰족한 꽃잎 세 겹이 오목하게 벌어지고, 가운데 노란 꽃턱과 꽃술. 밑에는 한쪽이 갈라진 둥근 잎
// color: 꽃잎 끝의 색 (뿌리로 갈수록 희어진다) · 송이 하나는 가운데가 0
export function lotusBloom(color = 0xf4a6c4, stage = 0) {
  const pink = rgb(color), deep = times(pink, 0.94), white = [1, 0.97, 0.93];
  const petal = (len, half, cup, k) => (s) => blade({ rows: stage ? [[0, 0.4], [0.55, 1], [1, 0]] : [[0, 0.4], [0.5, 1], [0.8, 0.7], [1, 0]], len: len * s, half, cup, curl: -0.2, both: true, color: (t, side) => times(mix(white, deep, Math.min(1, t * 1.05 + side * 0.12)), k) });
  return [
    ...rim(ring(8, petal(0.15, 0.04, 0.35, 1), { tilt: 0.24, r: 0.01 })),
    ...rim(ring(6, petal(0.13, 0.038, 0.45, 1.03), { tilt: 0.7, r: 0.012, y: 0.006, spin: 0.5 })),
    ...ring(5, petal(0.1, 0.03, 0.5, 1.05), { tilt: 1.02, r: 0.014, y: 0.01, spin: 0.2 }),
    dab(new THREE.CylinderGeometry(0.024, 0.014, 0.036, 7).translate(0, 0.035, 0), 0xe9cf52),
    ...ring(9, () => blade({ rows: [[0, 0.4], [1, 1]], len: 0.05, half: 0.006, thin: true, color: () => rgb(0xffdf6a) }), { tilt: 1.0, r: 0.012, y: 0.012 }),
  ];
}
export function lotusPad(r = 0.21) {
  const n = 15, pos = [0, 0.012, 0, 0, 0, 0], col = [...rgb(0xa9d37a), ...rgb(0x3f7a38)], index = [];
  for (let k = 0; k < n; k++) { // 가장자리는 살짝 물결치고, 잎맥이 가운데에서 갈라져 나간다
    const a = 0.16 + (k / (n - 1)) * (TAU - 0.32), w = r * (1 + 0.04 * Math.sin(k * 2.2));
    pos.push(Math.cos(a) * w, 0.022 + 0.012 * Math.sin(k * 1.9), Math.sin(a) * w);
    col.push(...rgb(k % 2 ? 0x4f9440 : 0x74b552));
  }
  for (let k = 0; k < n - 1; k++) index.push(0, 3 + k, 2 + k, 1, 2 + k, 3 + k);
  return solid(pos, col, index);
}
export const lotusPlant = (color, stage = 0) => join([...rim([lotusPad()]), ...lotusBloom(color, stage).map((g) => g.translate(-0.02, 0.03, 0))]);

// ── 심는 꽃 ── 송이 하나는 밑(튤립)이나 가운데(코스모스·팬지)가 0, 조각 목록으로. far: 멀리서 쓸 성긴 모양
// 튤립: 넓은 꽃잎 여섯 장(바깥 셋·안쪽 셋)이 배가 부르게 서서 끝이 모인 잔. 밑동은 풀빛, 가운데 줄은 짙고 가장자리는 밝다
export function tulipBloom(base, far = false) {
  const b = rgb(base), foot = mix(b, rgb(0x9cc25a), 0.6);
  const petal = (len, half, belly, k) => () => blade({
    rows: far ? [[0, 0.4], [0.5, 1], [1, 0]] : [[0, 0.4], [0.3, 0.95], [0.66, 1], [0.88, 0.58], [1, 0]],
    len, half, cup: 0.5, both: true, rise: (t) => -belly * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.03)), // 배가 부른 만큼 바깥으로
    color: (t, side) => times(mix(foot, b, Math.min(1, t * 3.2)), k * (0.78 + t * 0.2 + side * 0.16)),
  });
  const round = (g) => { // 겉면의 빛은 둥근 잔 하나처럼 받게: 각진 면이 드러나지 않고 외곽선도 잔 둘레에만 생긴다 (잔 안쪽 면은 그대로)
    const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (n.getX(i) * x + n.getZ(i) * z > -1e-3 || far) n.setXYZ(i, ...v.set(x, (p.getY(i) - 0.045) * 0.45, z).normalize()); }
    return g;
  };
  return [
    ...ring(3, petal(0.108, 0.04, 0.31, 1.03), { tilt: Math.PI / 2, r: 0.009 }),
    ...ring(3, petal(0.113, 0.028, 0.23, 0.84), { tilt: Math.PI / 2, r: 0.005, y: 0.002, spin: 0.5 }),
  ].map(round);
}
// 코스모스: 끝이 세 갈래로 얕게 파인 넓적한 꽃잎 여덟 장이 접시처럼 펼쳐지고 결이 접혀 있다. 가운데 꽃술은 오톨도톨한 노랑. 얼굴은 비스듬히 위(+z 쪽)를 본다
export function cosmosBloom(base, far = false) {
  const b = rgb(base), pale = mix(b, [1, 1, 1], 0.12), deep = times(b, 0.66);
  const edge = far ? [[0.006, 0, 0], [0.036, -0.021, 1], [0.06, 0, 1], [0.036, 0.021, 1]]
    : [[0.006, 0, 0], [0.034, -0.0145, 0.5], [0.056, -0.0175, 1], [0.055, -0.008, 0.82], [0.064, 0, 1], [0.055, 0.008, 0.82], [0.056, 0.0175, 1], [0.034, 0.0145, 0.5]]; // [길이, 옆, 밝기]
  let turn = 0;
  const petal = () => { // 가운데 한 점에서 둘레로 부챗살: 앞면과 뒷면이 둘레 꼭짓점을 함께 쓴다
    const pos = [0.03, 0.003, 0, 0.03, -0.003, 0], col = [...mix(deep, b, 0.55), ...times(b, 0.8)], index = [], n = edge.length;
    edge.forEach(([x, z, k]) => { pos.push(x, k * 0.002, z); col.push(...mix(deep, pale, k)); });
    for (let i = 0; i < n; i++) { const p = 2 + i, q = 2 + ((i + 1) % n); index.push(0, q, p, 1, p, q); }
    const k = turn++ % 2 ? 0.86 : 1.03; // 한 장씩 번갈아 짙고 밝게: 겹친 꽃잎이 갈라져 보인다
    return solid(pos, times(col, k), index);
  };
  const eye = far ? [dab(new THREE.ConeGeometry(0.014, 0.014, 5, 1, true).translate(0, 0.009, 0), 0xf2b92c)] : [
    dab(new THREE.SphereGeometry(0.0145, 8, 3, 0, TAU, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.002, 0), 0xe59f1e),
    ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, d = 0.0042 * Math.sqrt(i); return dab(new THREE.ConeGeometry(0.003, 0.0055, 3, 1, true).translate(Math.cos(a) * d, 0.0145 - d * 0.35, Math.sin(a) * d), i % 2 ? 0xffe066 : 0xffd23f); }),
    dab(new THREE.ConeGeometry(0.014, 0.014, 5, 1, true).rotateX(Math.PI).translate(0, -0.005, 0), 0x6fa83a), // 뒤의 초록 받침
  ];
  return [...rim(ring(8, petal, { tilt: 0.2 }).map((g, i) => g.translate(0, i % 2 ? -0.002 : 0, 0))), ...eye].map((g) => g.rotateX(Math.PI / 2 - 0.75));
}
// 팬지: 둥글넓적한 꽃잎 다섯 장이 겹친 얼굴. 위 두 장은 뒤에서 더 짙고, 옆 두 장과 아래 넓은 한 장은 안쪽에 짙은 얼룩과 수염 줄, 가운데 노란 눈. 얼굴은 앞(+z)을 보고 살짝 하늘로
export function pansyBloom(base, far = false) {
  const c = new THREE.Color(base), b = rgb(base), hsl = c.getHSL({}), ink = mix(b, rgb(0x2a1838), 0.86);
  const back = hsl.s < 0.2 && hsl.l > 0.5 ? mix(b, rgb(0x8a62c8), 0.55) : c.clone().offsetHSL(-0.02, 0.1, -0.12).toArray(); // 하양 팬지의 위 두 장은 보랏빛
  const petal = (len, half, z, a, hue, blot) => blade({
    rows: far ? [[0, 0.3], [0.55, 1], [1, 0.5]] : [[0, 0.3], [0.36, 0.76], [0.48, 0.9], [0.7, 1], [0.9, 0.8], [1, 0.4]],
    len, half, cup: -0.12, both: true, thick: 0.1,
    color: (t, side) => (blot && t < 0.45 ? mix(ink, hue, side ? t * 1.1 : t * 0.3) : times(hue, 0.9 + t * 0.14 + side * 0.05)),
  }).rotateX(Math.PI / 2).rotateZ(a).translate(0, 0.002, z);
  const out = [
    petal(0.054, 0.03, -0.006, Math.PI / 2 + 0.5, back, false), petal(0.054, 0.03, -0.0045, Math.PI / 2 - 0.5, back, false),
    petal(0.05, 0.026, -0.001, Math.PI - 0.06, b, true), petal(0.05, 0.026, 0, 0.06, b, true),
    petal(0.05, 0.036, 0.003, -Math.PI / 2, b, true),
  ];
  rim(out);
  if (!far) for (const [dir, n] of [[-Math.PI / 2, 3], [0.06, 2], [Math.PI - 0.06, 2]]) for (let i = 0; i < n; i++) { // 얼룩 밖으로 뻗는 가는 수염 줄
    out.push(blade({ rows: [[0, 1], [1, 0]], len: 0.033, half: 0.0017, thin: true, color: () => rgb(0x1e1028) }).rotateX(Math.PI / 2).rotateZ(dir + (i - (n - 1) / 2) * 0.34).translate(0, 0.002, 0.0062));
  }
  out.push(dab(far ? new THREE.TetrahedronGeometry(0.008) : new THREE.SphereGeometry(0.0065, 6, 4), 0xffd23f).translate(0, 0.002, 0.006));
  return out.map((g) => g.rotateX(-0.55));
}
const BLOOM = { tulip: tulipBloom, cosmos: cosmosBloom, pansy: pansyBloom, rose: (base, far) => roseBloom(base, far ? 1 : 0) };
export const flowerBloom = (species, base, far = false) => (BLOOM[species] ?? BLOOM.rose)(base, far);

// 꽃 종류마다 송이 자리 [x, y, z, 크기]: 튤립·코스모스는 줄기 끝 (코스모스가 가장 높다), 팬지는 잎 위에 낮게
const SPOTS = {
  tulip: [[0, 0.2, 0, 1], [0.06, 0.16, 0.04, 0.85], [-0.055, 0.14, 0.035, 0.8]],
  cosmos: [[0, 0.27, -0.02, 1], [0.08, 0.215, 0.035, 0.85], [-0.07, 0.185, 0.05, 0.8], [0.015, 0.14, 0.085, 0.7]],
  pansy: [[0, 0.09, 0.045, 1.1], [0.076, 0.082, -0.025, 1], [-0.072, 0.077, -0.022, 1]],
};
const PLANTED = 1.7; // 심은 꽃은 눈에 잘 띄게 크게 (민들레보다 크다)
// 봉오리: 초록 꽃받침에 싸여 끝에만 꽃 색이 비친다 (밑이 0)
function bud(base, r, h, far) {
  const n = far ? 4 : 6, g = dab(new THREE.LatheGeometry([[r * 0.3, 0], [r, h * 0.36], [r * 0.72, h * 0.72], [0.0005, h]].map((v) => new THREE.Vector2(...v)), n), 0x86c455);
  const p = g.attributes.position, tip = mix(rgb(0x86c455), rgb(base), 0.92), c = g.attributes.color;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.6) c.setXYZ(i, ...tip);
  return g;
}
const LEAF = [[0, 0.3], [0.35, 0.95], [0.68, 0.85], [1, 0]], FAR_LEAF = [[0, 0.4], [0.5, 1], [1, 0]];
// 잎: 튤립은 밑동을 감싸고 선 넓은 잎, 코스모스는 실처럼 갈라진 잎, 팬지는 낮게 깔린 둥근 잎
function plantedLeaves(species, young, far) {
  const k = young ? 0.8 : 1, green = (dark, lit, rib) => { const d = rgb(dark), l = rgb(lit), m = rgb(rib); return (t, side) => (side ? mix(d, l, 0.35 + t * 0.65) : mix(m, l, t)); };
  const rows = far ? FAR_LEAF : LEAF;
  if (species === 'tulip') {
    const color = green(0x3f8048, 0x86bd6a, 0x6fab62);
    return rim([[0.3, 0.225, 1.25], [2.5, 0.2, 1.15], [4.3, 0.17, 1.02], ...(young ? [] : [[5.5, 0.13, 0.85]])].map(([a, len, tilt]) => blade({ rows, len: len * k, half: 0.029, cup: 0.5, curl: 0.2, both: true, color }).rotateZ(tilt).translate(0.01, 0, 0).rotateY(a)));
  }
  if (species === 'cosmos') {
    const out = [], needle = (len, c) => dab(new THREE.ConeGeometry(far ? 0.0045 : 0.0034, len, 3, 1, true).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0), c);
    for (let i = 0; i < (far ? 7 : 11); i++) {
      const y = 0.01 + (i % 4) * 0.036 * k, len = (0.1 - (i % 4) * 0.012) * k, c = i % 2 ? 0x5fa443 : 0x7cbd55;
      const leaf = [needle(len, c), ...(far ? [] : [0.3, 0.55]).flatMap((t) => [1, -1].map((s) => needle(len * 0.42, c).rotateY(-s * 0.75).translate(len * t, 0, 0)))];
      for (const g of leaf) out.push(g.rotateZ(0.55).translate(0.003, y, 0).rotateY(i * 2.4));
    }
    return out;
  }
  const color = green(0x3c7c34, 0x7fbf52, 0xa2d07a), n = (young ? 6 : 8) - (far ? 2 : 0);
  return rim(Array.from({ length: n }, (_, i) => blade({ rows: far ? FAR_LEAF : [[0, 0.2], [0.3, 0.9], [0.62, 1], [0.86, 0.7], [1, 0.2]], len: (i % 2 ? 0.1 : 0.125) * k, half: 0.034 * k, cup: 0.22, curl: 0.3, both: true, color }).rotateZ(i % 2 ? 0.55 : 0.24).translate(0.008, 0.006, 0).rotateY((i / n) * TAU + 0.3)));
}
// 심은 꽃 한 포기. stage 0 떡잎 · 1 잎과 봉오리 · 2 활짝
export function plantedFlower(species, base, stage, far = false) {
  const out = [], line = (x, y, z, r) => out.push(...rim([stalk([x * 0.25, z * 0.25], [x, y, z], r, far ? 3 : 5, 0x6bab45, x * 0.12)]));
  if (stage === 0) {
    const lit = rgb(0x8fd062), dark = rgb(0x58a53c);
    line(0, 0.05, 0, 0.007);
    out.push(...rim(ring(2, () => blade({ rows: far ? FAR_LEAF : [[0, 0.25], [0.4, 1], [0.8, 0.8], [1, 0]], len: 0.075, half: 0.024, cup: 0.3, curl: 0.3, both: true, color: (t, side) => mix(dark, lit, 0.3 + t * 0.5 + side * 0.2) }), { tilt: 0.45, y: 0.048 })));
    return join(out, PLANTED);
  }
  if (species === 'rose') { // 마을에 핀 장미 포기와 같은 모양
    const k = stage === 1 ? 0.85 : 1, heads = stage === 2 ? roseHeads(far ? 1 : 0, base) : ROSES.map(([x, y, z, q]) => bud(base, 0.02 * q, 0.055 * q, far).translate(x, y, z));
    if (!far) rim(heads);
    return join([...rim([roseLeaves(far ? 1 : 0)]), ...heads.map((g) => g.scale(ROSE_SIZE, ROSE_SIZE, ROSE_SIZE))], 1.1 * k);
  }
  out.push(...plantedLeaves(species, stage === 1, far));
  for (const [i, [x, y0, z, k]] of SPOTS[species].entries()) {
    const y = stage === 1 ? y0 * 0.85 : y0, turn = species === 'cosmos' && !i ? 2.4 : Math.atan2(x, z);
    line(x, y, z, species === 'tulip' ? 0.006 : 0.0036);
    const made = stage === 1 ? rim([bud(base, (species === 'tulip' ? 0.021 : 0.018) * k, (species === 'tulip' ? 0.07 : 0.042) * k, far)])
      : flowerBloom(species, base, far).map((g) => { if (species === 'tulip') rim([g.rotateY(x * 30)]); if (species === 'cosmos' && !i) g.rotateX(-0.3); return g.rotateY(species === 'tulip' ? 0 : turn).scale(k, k, k); }); // 가장 높은 코스모스는 하늘을 본다
    out.push(...made.map((g) => g.translate(x, y - (stage === 1 ? 0.004 : 0), z)));
  }
  return join(out, PLANTED);
}
