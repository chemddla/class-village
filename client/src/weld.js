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
  const head = new Map();
  let groups = 0;
  for (let v = 0; v < vc; v++) {
    const at = groups * stride;
    let h = 0, c = at;
    for (const a of attrs) for (let k = 0; k < a.itemSize; k++) { const q = ~~(a.getComponent(v, k) * mul + add); rows[c++] = q; h = (Math.imul(h, 31) + q) | 0; }
    const first = head.get(h) ?? -1;
    let j = first;
    for (; j >= 0; j = next[j]) { let k = 0; while (k < stride && rows[j * stride + k] === rows[at + k]) k++; if (k === stride) break; }
    if (j < 0) { j = groups++; next[j] = first; head.set(h, j); }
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
