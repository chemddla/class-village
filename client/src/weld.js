// 같은 자리 꼭짓점 합치기 (외곽선 껍질용): 캐릭터·몬스터(villager/toon.js)와 풍경(materials.js)이 함께 쓴다
import * as THREE from 'three';

// three 의 mergeVertices 와 같은 결과(같은 반올림·같은 순서)를 내되, 꼭짓점을 글자로 이어 붙여 견주지 않고 정수로 견준다:
// 학생 한 명이 들어올 때마다 껍질 만드느라 30ms 멈추던 것을 줄인다
export function weld(geo, tol = 1e-4) {
  const names = Object.keys(geo.attributes);
  const attrs = names.map((k) => geo.attributes[k]);
  const stride = attrs.reduce((s, a) => s + a.itemSize, 0);
  const idx = geo.index;
  const vc = attrs[0].count;
  const n = idx ? idx.count : vc;
  const mul = 10 ** Math.log10(1 / tol), add = tol * 0.5 * mul;
  // 1) 꼭짓점마다 반올림한 값이 같은 것끼리 한 무리로 (cls: 꼭짓점 → 무리 번호)
  const rows = new Int32Array(vc * stride); // 무리마다 반올림한 값 한 줄
  const next = new Int32Array(vc); // 같은 해시의 다음 무리 (-1 끝)
  const cls = new Int32Array(vc);
  let bits = 4;
  while (1 << bits < vc * 2) bits++;
  const head = new Int32Array(1 << bits).fill(-1); // 해시 칸 → 첫 무리
  // 값은 배열에서 바로 읽는다 (getComponent 를 부르면 몇 배 느리다). 정수로 눌러 담은 속성(normalized)만 풀어서 읽는다
  const cols = attrs.map((a) => ({ arr: a.array, s: a.itemSize, a: a.normalized ? a : null }));
  let groups = 0;
  for (let v = 0; v < vc; v++) {
    const at = groups * stride;
    let h = 0, c = at;
    for (let t = 0; t < cols.length; t++) {
      const { arr, s, a } = cols[t];
      for (let k = 0; k < s; k++) { const q = ~~((a ? a.getComponent(v, k) : arr[v * s + k]) * mul + add); rows[c++] = q; h = (Math.imul(h, 31) + q) | 0; }
    }
    h = Math.imul(h, 0x9e3779b1) >>> (32 - bits);
    const first = head[h];
    let j = first;
    for (; j >= 0; j = next[j]) { let k = 0; while (k < stride && rows[j * stride + k] === rows[at + k]) k++; if (k === stride) break; }
    if (j < 0) { j = groups++; next[j] = first; head[h] = j; }
    cls[v] = j;
  }
  // 2) 삼각형 순서대로 처음 나온 무리부터 새 번호를 매긴다 (mergeVertices 와 같은 순서, 값도 처음 나온 꼭짓점 것)
  const id = new Int32Array(groups).fill(-1);
  const from = new Uint32Array(groups); // 새 꼭짓점 → 원래 꼭짓점
  const out = new Uint32Array(n);
  let count = 0;
  for (let i = 0; i < n; i++) {
    const v = idx ? idx.getX(i) : i;
    let j = id[cls[v]];
    if (j < 0) { j = id[cls[v]] = count++; from[j] = v; }
    out[i] = j;
  }
  const g = new THREE.BufferGeometry();
  names.forEach((name, t) => {
    const a = attrs[t], s = a.itemSize, arr = new a.array.constructor(count * s);
    for (let j = 0; j < count; j++) for (let k = 0; k < s; k++) arr[j * s + k] = a.array[from[j] * s + k];
    g.setAttribute(name, new a.constructor(arr, s, a.normalized));
  });
  g.setIndex(new THREE.BufferAttribute(count > 65535 ? out : new Uint16Array(out), 1));
  return g;
}

// geo.computeVertexNormals() 와 같은 값을 낸다 (같은 순서·같은 반올림, 번호 붙은 도형만). 꼭짓점을 Vector3 로 꺼냈다 넣는 걸 없애 몇 배 빠르다:
// 마을 땅(72만 삼각형)에서 그 계산이 들어올 때 0.12초였고, 외곽선 껍질(캐릭터·몬스터마다 수십 개)에도 쓴다.
// 한 삼각형이 같은 꼭짓점을 두 번 써도(합친 껍질의 뾰족한 끝) 그 삼각형은 넓이가 0이라 더하는 값이 없어 같다
export function indexedNormals(geo) {
  const p = geo.attributes.position.array, ix = geo.index.array;
  const n = new Float32Array(p.length);
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    const cx = p[c] - p[b], cy = p[c + 1] - p[b + 1], cz = p[c + 2] - p[b + 2];
    const ax = p[a] - p[b], ay = p[a + 1] - p[b + 1], az = p[a + 2] - p[b + 2];
    const x = cy * az - cz * ay, y = cz * ax - cx * az, z = cx * ay - cy * ax;
    n[a] += x; n[a + 1] += y; n[a + 2] += z;
    n[b] += x; n[b + 1] += y; n[b + 2] += z;
    n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) {
    const x = n[i], y = n[i + 1], z = n[i + 2], k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    n[i] = x * k; n[i + 1] = y * k; n[i + 2] = z * k;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(n, 3));
}

// 색칠한 조각(paint: position·normal·color)들을 한 도형으로. 꼭짓점을 삼각형마다 복사하지 않고 번호(index)만 이어 붙인다:
// 모양은 mergeGeometries(toNonIndexed) 와 같고 꼭짓점은 절반도 안 된다 (가게에 처음 들어갈 때 태블릿이 0.3~0.7초 멈췄다). uv 는 버린다
export function mergeParts(parts) {
  let nv = 0, ni = 0;
  for (const g of parts) { const n = g.attributes.position.count; nv += n; ni += g.index?.count ?? n; }
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const arr = new Float32Array(nv * 3);
    let at = 0;
    for (const g of parts) { arr.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, 3));
  }
  const idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let i = 0, base = 0;
  for (const g of parts) {
    const n = g.attributes.position.count, src = g.index?.array;
    for (let k = 0, c = src?.length ?? n; k < c; k++) idx[i++] = base + (src ? src[k] : k);
    base += n;
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
