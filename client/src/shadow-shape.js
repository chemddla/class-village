import * as THREE from 'three';

// 햇빛 그림자에 쓸 몸 윤곽: 캐릭터를 만들 때 한 번만 잰다 (머리카락·모자·귀·치마까지 그 캐릭터의 비율 그대로).
// 재어 둔 값은 캐릭터마다 한 줄씩 작은 그림(SHAPES)에 적고, 발밑 그림자 셰이더(materials.js footShadow)가 읽는다.
// 한 줄: 머리 윤곽 BINS칸씩 네 벌 (위에서부터 한 바퀴 돌며 머리 가운데에서 잰 길이) · 숫자 일곱 칸(NUM)
//   0·1 앞·옆에서 본 둥근 몸통 (모자처럼 빙 둘러 나온 것까지. 넓은 챙은 빼고 원판으로 따로 그린다) · 2·3 앞·옆에서 본 튀어나온 것 (귀·묶은 머리처럼 한쪽만 나온 것. 없는 쪽은 core 보다 작다)
export const BINS = 64;
const P = BINS * 4;
export const NUM = { leg: P, hemW: P + 1, hemY: P + 2, max: P + 3, core: P + 4, brimR: P + 5, brimY: P + 6 }; // 다리 굵기 · 치맛단 반폭 · 골반에서 치맛단까지 · 머리 윤곽에서 가장 먼 곳 · 이보다 길면 튀어나온 것 · 모자 챙 반지름 · 챙 높이(머리 가운데가 UNIT 의 반)
export const UNIT = 0.6; // 255 가 뜻하는 길이 (주민 크기 1배일 때의 m)
const W = P + 7, ROWS = 256;
const data = new Uint8Array(W * ROWS);
export const SHAPES = new THREE.DataTexture(data, W, ROWS, THREE.RedFormat, THREE.UnsignedByteType);
SHAPES.unpackAlignment = 1;
const byte = (v) => Math.round(Math.min(1, Math.max(0, v / UNIT)) * 255);

// 0번 줄: 아직 재지 않은 몸 (동그란 머리)
data.fill(byte(0.2), 0, P);
data[NUM.leg] = byte(0.04);
data[NUM.max] = byte(0.2);
data[NUM.core] = byte(0.23);
SHAPES.needsUpdate = true;

const free = [];
let top = 1;
// 줄 하나를 빌린다 (다 찼으면 0번 줄: 기본 모양). 다 쓰면 freeShape 로 돌려준다
export function takeShape() {
  const row = free.pop() ?? (top < ROWS ? top++ : 0);
  if (row) data.copyWithin(row * W, 0, W);
  return row;
}
export function freeShape(row) { if (row) free.push(row); }

const V = new THREE.Vector3(), M = new THREE.Matrix4();
// 관절(head·pelvis·knee)마다 거기 붙은 꼭짓점을 그 관절 기준 자리로 f(관절 이름, 자리, 번호) 에 넘긴다. 메시마다 앞에 start(꼭짓점 수), 뒤에 done(메시).
// 뼈를 따라 휘는 메시는 뼈에 처음 묶인 자세로 재므로, 걷거나 앉아 있을 때 재도 같다
// 조각내어 잰다: 꼭짓점을 STEP 개쯤 훑을 때마다 한 번 쉰다 (한 번에 하면 이 PC 에서도 4~10ms 라 학생 기기에서 친구가 들어올 때 멈칫한다)
const STEP = 2500;
function* eachVertex(root, rig, f, start, done) {
  const names = new Map([[rig.head, 'head'], [rig.pelvis, 'pelvis'], [rig.kneeL, 'knee'], [rig.kneeR, 'knee']]);
  const stop = new Set([rig.spine, rig.footL, rig.footR, rig.handL, rig.handR, rig.hipL, rig.hipR, rig.shoulderL, rig.shoulderR, rig.tailAcc, rig.tail]);
  const jointOf = (o) => { for (; o && o !== root.parent; o = o.parent) { if (names.has(o)) return o; if (stop.has(o)) return null; } return null; };
  const shown = (o) => { for (; o && o !== root; o = o.parent) if (!o.visible) return false; return true; };
  root.updateWorldMatrix(true, true);
  const list = [];
  root.traverse((m) => { if (m.isMesh) list.push(m); });
  let seen = 0;
  for (const m of list) {
    if (m.userData.isOutline || m.isInstancedMesh || (m.isSkinnedMesh && m.userData.batched) || !shown(m)) continue;
    const pos = m.geometry.attributes.position;
    if (!m.isSkinnedMesh) {
      const j = jointOf(m);
      if (!j) continue;
      M.copy(j.matrixWorld).invert().multiply(m.matrixWorld);
      start(pos.count);
      for (let i = 0; i < pos.count; i++) f(names.get(j), V.fromBufferAttribute(pos, i).applyMatrix4(M), i);
      done(m);
      if ((seen += pos.count) > STEP) { seen = 0; yield; root.updateWorldMatrix(true, true); }
      continue;
    }
    const { bones, boneInverses } = m.skeleton;
    const si = m.geometry.attributes.skinIndex.array, sw = m.geometry.attributes.skinWeight.array;
    const to = bones.map((b, k) => { // 뼈마다: 꼭짓점 → 그 뼈가 달린 관절 기준 자리
      const j = jointOf(b);
      if (!j) return null;
      const at = bones.indexOf(j);
      const mat = at >= 0 ? boneInverses[at].clone() : new THREE.Matrix4().copy(j.matrixWorld).invert().multiply(b.matrixWorld).multiply(boneInverses[k]);
      return [names.get(j), mat.multiply(m.bindMatrix)];
    });
    if (!to.some(Boolean)) continue;
    start(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let b = 0;
      for (let c = 1; c < 4; c++) if (sw[i * 4 + c] > sw[i * 4 + b]) b = c;
      const t = to[si[i * 4 + b]];
      if (t) f(t[0], V.fromBufferAttribute(pos, i).applyMatrix4(t[1]), i);
    }
    done(m);
    if ((seen += pos.count) > STEP) { seen = 0; yield; root.updateWorldMatrix(true, true); }
  }
}

// 메시 하나의 머리 꼭짓점마다 다섯 칸: x, y, z, 앞에서 본 각도, 옆에서 본 각도 (각도는 칸 수로). 쉬는 사이에는 값을 남기지 않아 여럿이 번갈아 재도 섞이지 않는다
let H = new Float32Array(0);
// 몸을 재어 row 줄에 적는다 (next() 한 번에 한 조각)
export function* measureShape(row, root, rig) {
  if (!row || !rig?.head) return;
  const r = new Float32Array(BINS * 2), tip = new Float32Array(BINS * 2); // tip: 칸마다 가장 먼 꼭짓점
  const ring = new Float32Array((BINS / 2 + 1) * 8); // 위에서 잰 각도마다, 둘레를 여덟으로 나눈 쪽마다 가장 먼 꼭짓점: 여덟 쪽이 다 멀면 빙 둘러 나온 것이다
  const B0 = 10, B1 = 20, wing = Array.from({ length: 8 }, () => [0, 0]); // 머리 옆 높이(위에서 56~112도)에서, 여덟 쪽마다 가장 옆으로 나온 곳 [거리, 높이]
  let leg = 0, hemW = 0, hemY = 0;
  const turn = BINS / (Math.PI * 2);
  let any = false;
  // 두 꼭짓점(H 안의 자리 p·q)을 잇는 모서리가 지나는 칸마다, 그 방향으로 모서리까지의 길이
  const edge = (p, q, view) => {
    let t0 = H[p + 3 + view], t1 = H[q + 3 + view];
    if (t1 - t0 > BINS / 2) t0 += BINS; else if (t0 - t1 > BINS / 2) t1 += BINS;
    const end = Math.floor(Math.max(t0, t1));
    let k = Math.ceil(Math.min(t0, t1));
    if (k > end) return; // 칸 하나 안에서 끝나는 모서리가 대부분이다
    const x0 = H[p + view * 2], y0 = H[p + 1], dx = H[q + view * 2] - x0, dy = H[q + 1] - y0;
    for (; k <= end; k++) {
      const c = Math.sin(k / turn) * dy - Math.cos(k / turn) * dx;
      const len = Math.abs(c) < 1e-9 ? Math.hypot(x0, y0) : (x0 * dy - y0 * dx) / c;
      const i = view * BINS + ((k % BINS) + BINS) % BINS;
      if (len > r[i] && len < UNIT) r[i] = len;
    }
  };
  yield* eachVertex(root, rig, (joint, v, i) => {
    if (joint === 'head') {
      const p = i * 5;
      H[p] = v.x; H[p + 1] = v.y; H[p + 2] = v.z; H[p + 3] = Math.atan2(v.x, v.y) * turn; H[p + 4] = Math.atan2(v.z, v.y) * turn;
      for (let view = 0; view < 2; view++) {
        const k = view * BINS + (Math.round(H[p + 3 + view]) + BINS) % BINS;
        tip[k] = Math.max(tip[k], Math.hypot(H[p + view * 2], v.y));
      }
      const flat = Math.hypot(v.x, v.z), up = Math.round(Math.atan2(flat, v.y) * turn), side = Math.floor((Math.atan2(v.z, v.x) / Math.PI + 1) * 4) & 7;
      ring[up * 8 + side] = Math.max(ring[up * 8 + side], Math.hypot(flat, v.y));
      if (up >= B0 && up <= B1 && flat > wing[side][0]) wing[side] = [flat, v.y];
      any = true;
    } else if (joint === 'knee') { if (v.y < -0.01 && v.y > -0.07) leg = Math.max(leg, Math.abs(v.x)); }
    else if (v.y < -0.1) { hemY = Math.max(hemY, -v.y); hemW = Math.max(hemW, Math.abs(v.x)); } // 엉덩이(-0.09)보다 아래로 내려온 것: 치마·우비 자락·앞치마
  }, (count) => { // 머리에 안 붙은 꼭짓점은 NaN 으로 남는다
    if (H.length < count * 5) H = new Float32Array(count * 5);
    H.fill(NaN, 0, count * 5);
    any = false;
  }, (m) => {
    if (!any) return;
    const ix = m.geometry.index?.array, n = ix ? ix.length : m.geometry.attributes.position.count;
    for (let i = 0; i + 2 < n; i += 3) {
      const A = (ix ? ix[i] : i) * 5, B = (ix ? ix[i + 1] : i + 1) * 5, C = (ix ? ix[i + 2] : i + 2) * 5;
      if (!(H[A] + H[B] + H[C] < 9)) continue; // NaN 이 하나라도 있으면
      for (let view = 0; view < 2; view++) { edge(A, B, view); edge(B, C, view); edge(C, A, view); }
    }
  });
  // 옆에서 본 귀처럼 칸과 칸 사이에 들 만큼 얇게 튀어나온 것은 가까운 칸에 넣는다 (매끈한 곳은 모서리로 잰 값 그대로)
  // 밑동은 양옆 칸으로 비스듬히 넓힌다: 한 칸만 솟으면 바늘처럼 보인다
  const r0 = r.slice();
  for (let i = 0; i < BINS * 2; i++) {
    if (!(tip[i] > r0[i] * 1.12 && tip[i] < UNIT)) continue;
    const view = i < BINS ? 0 : BINS;
    for (let k = -3; k <= 3; k++) {
      const j = view + (i - view + k + BINS) % BINS;
      r[j] = Math.max(r[j], r0[j] + (tip[i] - r0[j]) * (1 - Math.abs(k) / 4));
    }
  }
  const o = row * W, half = BINS / 2;
  const at = (view, i) => r[view * BINS + ((i % BINS) + BINS) % BINS] || 0.2;
  const core = (r.slice().sort()[BINS] || 0.2) * 1.15; // 가운데 값: 귀·묶은 머리 몇 칸에 끌려가지 않는다
  const around = []; // 위에서 잰 각도마다: 여덟 쪽 가운데 짧은 것부터 줄 세운 길이 (챙 앞이 잘린 모자도 있어 가장 짧은 둘은 안 본다)
  for (let i = 0; i <= half; i++) around.push(ring.slice(i * 8, i * 8 + 8).sort());
  // 넓은 챙: 머리 옆 높이에서 빙 둘러 나온 원판 (앞이 들리고 뒤가 처져 높이는 쪽마다 다르다)
  wing.sort((p, q) => p[0] - q[0]);
  const brim = wing[2][0] > core ? wing[4][0] : 0, brimY = brim ? wing.reduce((sum, w) => sum + w[1], 0) / 8 : 0;
  const round = (i) => { // 빙 둘러 이만큼은 나와 있다 (양옆 두 칸까지 보아 모서리에서 가늘게 남는 것이 없게)
    let m = 0;
    for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k <= half && !(brim && k >= B0 && k <= B1)) m = Math.max(m, around[k][2]);
    return m * 1.08;
  };
  let max = 0;
  for (let i = 0; i < BINS; i++) {
    const up = Math.min(i, BINS - i), body = Math.max(core, round(up)), disc = brim && up >= B0 - 1 && up <= B1 + 1;
    for (let view = 0; view < 2; view++) {
      const len = at(view, i);
      data[o + view * BINS + i] = byte(Math.min(len, at(view, -i), body));
      data[o + (view + 2) * BINS + i] = byte(len > body && !disc ? len : core * 0.9);
      max = Math.max(max, len);
    }
  }
  data[o + NUM.leg] = byte(leg || 0.04);
  data[o + NUM.hemW] = byte(hemW);
  data[o + NUM.hemY] = byte(hemY);
  data[o + NUM.max] = byte(max);
  data[o + NUM.core] = byte(core);
  data[o + NUM.brimR] = byte(brim);
  data[o + NUM.brimY] = byte(brimY + UNIT / 2);
  SHAPES.needsUpdate = true;
}
