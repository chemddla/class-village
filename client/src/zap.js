// 번개 줄기 그림 (전격술사 기본 공격·체인 라이트닝·방전·텔레포트·감전, 몬스터의 번개 고리): 점들을 꺾인 번개로 잇는다
// 매 장면 set(이름, 점들) 로 그릴 줄기를 알려 주고 update(t) 를 부른다. 그 장면에 set 하지 않은 줄기는 지운다
// 모양은 0.045초마다 새로 뽑아 지글지글. 한 줄기 = 하얀 심 + 가장자리로 녹는 노란 빛 + 끝으로 갈수록 가늘어짐 + 옆으로 갈라지는 잔가지 + 닿은 자리의 둥근 빛 덩이와 불꽃 + 줄기 둘레로 크게 번지는 빛 (닿은 몬스터·땅도 노랗게 밝힌다)
// 맞은 자리에서 튀는 전기 불티(sparks)도 여기서 함께 그린다: 짧고 꺾인 하얀 줄이 이리저리 방향을 바꾸며 튀다가 깜빡이며 꺼진다
// 줄기는 모두 카메라를 보는 얇은 띠라, 몇 가닥이든 한 덩이로 한 번에 그린다 (예전에는 줄기마다 관 두 개를 새로 만들고 버려 무거웠다)
import * as THREE from 'three';
import { GLOWS, curveOnly } from './materials.js';

const EVERY = 0.045; // 초: 모양을 새로 뽑는 간격
const CORE = 0.027, GLOW = 0.125; // m: 심의 반 굵기 · 빛이 다 녹는 자리 (w 1 일 때)
const AURA = 0.42, BALL = 0.55; // m: 줄기 둘레로 크게 번지는 빛의 반 굵기 · 닿은 자리 빛 덩이의 반지름
const F = 11, V = 4; // 꼭짓점 하나의 숫자 수 · 네모 하나의 꼭짓점 수
const YELLOW = '#fffef6', GOLD = '#ffd762';
const BITS = 140; // 한꺼번에 튀는 불티 수 (넘치면 오래된 것부터 사라진다)

const MAT = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, // 크게 번지는 빛은 뒤를 덮지 않고 밝힌다 (색은 다 더하고 비침은 적게)
  vertexShader: `
    attribute vec3 dir; attribute vec4 off; attribute float ratio; attribute vec4 core, halo; // off: 옆으로 민 거리(xy) · 띠 안의 자리(zw) · ratio: 심 굵기 / 빛 굵기 (2 크게 번지는 빛, w 가 짙기 · -2 둥근 빛 덩이 · 다른 음수는 닿은 자리의 불꽃)
    varying vec2 vAt; varying float vRatio; varying vec4 vCore, vHalo;
    void main() {
      vAt = off.zw; vRatio = ratio; vCore = core; vHalo = halo;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vec3 d = (modelViewMatrix * vec4(dir, 0.0)).xyz;
      vec2 s = d.xy - mv.xy / mv.z * d.z; // 화면에 비친 줄기 방향
      float l = length(s);
      if (ratio < 0.0) mv.xy += off.xy; else mv.xy += (l > 1e-5 ? vec2(-s.y, s.x) / l : vec2(1.0, 0.0)) * off.x;
      gl_Position = projectionMatrix * mv;
      vec4 near = projectionMatrix * vec4(mv.xyz * (1.0 - (ratio < 0.0 || ratio > 1.5 ? 0.45 : 0.16) / length(mv.xyz)), 1.0); // 가려지는 셈만 카메라 쪽으로 조금 당긴다: 땅과 몸에 닿은 빛이 칼로 자른 듯 끊기지 않게
      gl_Position.z = near.z / near.w * gl_Position.w;
    }`,
  fragmentShader: `
    varying vec2 vAt; varying float vRatio; varying vec4 vCore, vHalo;
    void main() {
      float white, glow;
      if (vRatio > 1.5 || vRatio < -1.5) { // 번지는 빛: 가운데는 하얀 노랑, 바깥은 연노랑
        float g = max(0.0, 1.0 - (vRatio < 0.0 ? length(vAt) : abs(vAt.x)));
        float k = (vRatio < 0.0 ? g * g * (0.35 + 0.5 * g) : 0.26 * g * g * vAt.y) * vCore.a;
        if (k < 0.004) discard;
        gl_FragColor = vec4(mix(vHalo.rgb, vec3(1.0, 0.95, 0.62), 0.5 + 0.5 * g), 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * k, k * 0.8);
        return;
      }
      if (vRatio < 0.0) { // 닿은 자리: 가운데 빛 + 삐죽삐죽 뻗는 살
        float r = length(vAt), a = atan(vAt.y, vAt.x), s = -vRatio * 40.0;
        float ray = pow(abs(sin(a * 2.5 + s)), 9.0) * (0.65 + 0.35 * sin(a * 3.0 + s * 1.7)) + 0.6 * pow(abs(sin(a * 3.5 - s * 2.3)), 14.0);
        float edge = 0.2 + 0.75 * clamp(ray, 0.0, 1.0);
        white = 1.0 - smoothstep(edge * 0.35, edge * 0.62, r);
        glow = max(1.0 - smoothstep(edge * 0.5, edge, r), 0.75 * pow(max(0.0, 1.0 - r), 2.2));
      } else {
        float u = abs(vAt.x);
        white = 1.0 - smoothstep(vRatio * 0.75, vRatio * 1.25, u);
        float g = max(0.0, 1.0 - u);
        glow = 0.3 * g * g + 0.95 * (1.0 - smoothstep(vRatio * 1.05, vRatio * 1.6, u)); // 넓게 녹는 빛 + 심을 두르는 진한 테 (밝은 풀밭에서도 줄기가 또렷하게)
      }
      float a = max(white * vCore.a, min(1.0, glow * vHalo.a) * vCore.a);
      if (a < 0.01) discard;
      gl_FragColor = vec4(mix(vHalo.rgb, vCore.rgb, white), a);
      #include <colorspace_fragment>
      gl_FragColor.rgb *= a;
    }`,
});

const rnd = (a) => (Math.random() - 0.5) * 2 * a;
const colors = new Map(); // '#색' → 셰이더에 넣을 0~255 세 칸
function rgb(hex) {
  let c = colors.get(hex);
  if (!c) { const k = new THREE.Color(hex); colors.set(hex, c = [k.r, k.g, k.b].map((x) => Math.round(x * 255))); }
  return c;
}
const span = (a, b) => a + Math.random() * (b - a);
const kink = () => span(0.6, 1.2) * (Math.random() < 0.5 ? -1 : 1);
const HOT = rgb(YELLOW), WARM = rgb('#ffe27a'), EDGE = rgb(GOLD); // 불티: 머리는 하얗고 꼬리는 노랗다
const THICK = [0.14, 0.3, 0.24, 0.05]; // 불티의 머리 → 꼬리 심 굵기 (빛 굵기에 견준 비율)
const P = [0, 1, 2, 3].map(() => new THREE.Vector3()), W = P.map(() => new THREE.Vector3());
const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3();

// 두 점 사이를 반씩 나누며 흔든다: 크게 한 번 휘고 잘게 여러 번 꺾여 진짜 번개처럼 보인다. 끝점 b 는 넣지 않는다 (low: 적어도 2^low 토막)
function crack(out, a, b, low) {
  const len = a.distanceTo(b), n = 2 ** Math.max(low, Math.min(4, Math.round(Math.log2(len / 0.2))));
  const at = new Array(n + 1);
  at[0] = a.clone(); at[n] = b;
  let amp = Math.min(0.3, 0.02 + len * 0.085);
  for (let step = n; step > 1; step /= 2, amp *= 0.58) for (let i = step / 2; i < n; i += step) at[i] = new THREE.Vector3().addVectors(at[i - step / 2], at[i + step / 2]).multiplyScalar(0.5).add(D.set(rnd(amp), rnd(amp), rnd(amp)));
  for (let i = 0; i < n; i++) out.push(at[i]);
}
// 줄기 b 의 모양을 새로 뽑는다 → b.lines: [{ p: 점들, w: 점마다 굵기 }]
function reshape(b) {
  const main = [], pts = b.pts, shut = pts.length > 3 && pts[0].distanceToSquared(pts.at(-1)) < 1e-4; // shut: 처음과 끝이 이어진 고리
  for (let i = 0; i + 1 < pts.length; i++) crack(main, pts[i], pts[i + 1], pts.length < 3 ? 1 : 0);
  main.push(pts.at(-1).clone());
  const n = main.length - 1;
  let len = 0;
  for (let i = 0; i < n; i++) len += main[i].distanceTo(main[i + 1]);
  b.len = len;
  b.fat = Math.min(b.w, 0.35 + len * 2.5); // 아주 짧은 토막(갓 나온 전류)이 네모난 덩어리로 보이지 않게
  const w = b.fat * (0.88 + Math.random() * 0.24);
  const lines = b.lines = [{ p: main, w: main.map((_, i) => w * (shut ? 0.8 + Math.random() * 0.35 : Math.min(1, 0.25 + i / n * 6) * (1 - 0.72 * (i / n) ** 2.2) * (0.85 + Math.random() * 0.3))) }];
  // 잔가지: 줄기 쪽으로 비스듬히 갈라져 나가 뾰족하게 끝난다. 길이에 맞춰 0 ~ 6가닥
  let k = Math.min(6, Math.floor(len * 1.1 + Math.random()));
  if (pts.length > 4) k >>= 1; // 이미 구불구불한 길(방전·고리)은 덜 갈라지게: 여러 가닥이 겹치면 어지럽다
  if (b.w < 0.4 || n < 3) k = 0;
  while (k-- > 0) {
    const i = 1 + Math.floor(Math.random() * (n - 1)), long = Math.min(0.75, 0.16 + len * 0.1) * (0.5 + Math.random() * 0.7);
    D.subVectors(main[i + 1], main[i - 1]).normalize();
    N.set(rnd(1), rnd(0.6), rnd(1)).addScaledVector(D, -N.dot(D)).normalize();
    D.multiplyScalar(0.8).add(N.multiplyScalar(0.75)).normalize();
    const p = [main[i]], m = 3;
    for (let j = 1; j <= m; j++) p.push(main[i].clone().addScaledVector(D, long * j / m).add(N.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(long * 0.13)));
    lines.push({ p, w: p.map((_, j) => w * 0.55 * (1 - 0.85 * j / m)) });
  }
}

// 크게 번지는 빛이 지나는 길: 잘게 꺾인 줄기를 성기게 따라가고(넓은 띠가 접히지 않게) 양 끝은 조금 더 나가 녹는다 → [{ p, k 짙기 }]
function aura(b) {
  const m = b.lines[0].p, r = AURA * b.fat, shut = m[0].distanceToSquared(m.at(-1)) < 1e-4, out = [{ p: m[0], k: b.dots || shut ? 1 : 0.25 }]; // 여러 줄기가 한 곳에서 뻗을 때(방전·텔레포트) 가운데가 하얗게 뭉치지 않게 시작은 옅게
  for (let i = 1; i < m.length - 1; i++) if (m[i].distanceTo(out.at(-1).p) > 0.6 && m[i].distanceTo(m.at(-1)) > 0.4) out.push({ p: m[i], k: 1 });
  out.push({ p: m.at(-1), k: 1 });
  if (shut) return out; // 고리
  const past = (a, c) => ({ p: a.clone().add(N.subVectors(a, c).setLength(r * 0.8)), k: 0 });
  return [past(out[0].p, out[1].p), ...out, past(out.at(-1).p, out.at(-2).p)];
}

export function createZaps(scene) {
  const lights = [0, 1].map(() => ({ p: new THREE.Vector3(), r: 1.7, tint: [1, 0.88, 0.5], k: 0.16, at: 0 })); // 닿은 자리 둘레를 실제로 밝히는 빛 (materials.js GLOWS, 한꺼번에 둘까지: 가로등 칸을 나눠 쓴다)
  const bits = []; // 튀는 불티 { x, y, z, vx, vy, vz, floor, age, life, w 굵기, bend 꺾인 정도(±), turn 다음에 방향을 바꿀 때 } · 번쩍임 { x, y, z, age, life, flash 크기, seed }
  let last = 0;
  const beams = new Map(); // 이름 → { pts, w, dots, alpha, core, halo, haloA, next, seen, lines, len, fat, data, quads }
  let room = 0, geo = null, buf, col, mesh = null, fresh = true; // room: 담을 수 있는 네모 수 · fresh: 아직 한 번도 안 씀 (빈 채로 장면에 있어야 로딩 때 셰이더가 준비된다)
  function grow(quads) {
    room = Math.max(192, room);
    while (room < quads) room *= 2;
    geo?.dispose();
    geo = new THREE.BufferGeometry();
    buf = new THREE.InterleavedBuffer(new Float32Array(room * V * F), F).setUsage(THREE.DynamicDrawUsage);
    col = new THREE.InterleavedBuffer(new Uint8Array(room * V * 8), 8).setUsage(THREE.DynamicDrawUsage);
    [['position', 3, 0], ['dir', 3, 3], ['off', 4, 6], ['ratio', 1, 10]].forEach(([k, n, at]) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, n, at)));
    geo.setAttribute('core', new THREE.InterleavedBufferAttribute(col, 4, 0, true));
    geo.setAttribute('halo', new THREE.InterleavedBufferAttribute(col, 4, 4, true));
    const ix = new Uint32Array(room * 6);
    for (let i = 0; i < room; i++) ix.set([0, 1, 2, 2, 1, 3].map((k) => i * V + k), i * 6);
    geo.setIndex(new THREE.BufferAttribute(ix, 1));
    geo.setDrawRange(0, 0);
    if (mesh) mesh.geometry = geo;
  }
  grow(0);
  mesh = new THREE.Mesh(geo, MAT);
  mesh.name = '번개줄기';
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);

  // 줄기 b 의 띠를 꼭짓점 숫자로 적어 둔다 (다음에 모양을 바꿀 때까지 그대로 쓴다)
  function bake(b) {
    const stars = b.dots ? b.pts.length : 0, path = aura(b);
    const ball = b.dots ? 0 : b.w > 1.3 ? b.pts.length - 1 : b.pts.length; // 빛 덩이를 놓는 첫 점: 굵은 줄기(체인 라이트닝)는 불꽃이 없어도 끝에 하나
    b.quads = b.lines.reduce((s, l) => s + l.p.length - 1, stars + path.length - 1 + b.pts.length - ball);
    const d = b.data = new Float32Array(b.quads * V * F);
    let o = 0;
    const put = (p, dir, x, y, u, v, ratio) => { d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = dir.x; d[o + 4] = dir.y; d[o + 5] = dir.z; d[o + 6] = x; d[o + 7] = y; d[o + 8] = u; d[o + 9] = v; d[o + 10] = ratio; o += F; };
    // 번지는 빛과 빛 덩이를 먼저 (줄기가 그 위에 그려진다)
    const R = AURA * b.fat, on = (i, out) => out.subVectors(path[Math.min(path.length - 1, i + 1)].p, path[Math.max(0, i - 1)].p).normalize();
    on(0, A);
    for (let i = 0; i + 1 < path.length; i++) {
      on(i + 1, B);
      for (const [q, dir] of [[path[i], A], [path[i + 1], B]]) { put(q.p, dir, -R, 0, -1, q.k, 2); put(q.p, dir, R, 0, 1, q.k, 2); }
      A.copy(B);
    }
    const size = Math.max(0.55, Math.min(1, b.len / 1.8)); // 짧은 줄기(감전)는 작게: 번개가 묻히지 않게
    const face = (p, r, ratio) => { for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(p, D, x * r, y * r, x, y, ratio); };
    D.set(0, 1, 0);
    for (let i = ball; i < b.pts.length; i++) face(b.pts[i], BALL * (i ? 1 : 0.6) * size * (0.92 + Math.random() * 0.16), -2);
    for (const { p, w } of b.lines) {
      const n = p.length - 1;
      const way = (i, out) => { // 꺾인 자리는 앞뒤 방향의 가운데로 이어 띠가 벌어지지 않게
        out.subVectors(p[Math.min(n, i + 1)], p[Math.min(n, i + 1) - 1]).normalize();
        return i > 0 && i < n ? out.add(N.subVectors(p[i], p[i - 1]).normalize()) : out;
      };
      way(0, A);
      for (let i = 0; i < n; i++) {
        way(i + 1, B);
        const r0 = GLOW * (0.2 * b.fat + 0.8 * w[i]), r1 = GLOW * (0.2 * b.fat + 0.8 * w[i + 1]), c0 = CORE * w[i] / r0, c1 = CORE * w[i + 1] / r1; // 가는 끝도 빛은 조금 남는다
        put(p[i], A, -r0, 0, -1, 0, c0); put(p[i], A, r0, 0, 1, 0, c0);
        put(p[i + 1], B, -r1, 0, -1, 0, c1); put(p[i + 1], B, r1, 0, 1, 0, c1);
        A.copy(B);
      }
    }
    for (let i = 0; i < stars; i++) face(b.pts[i], (i ? 0.36 : 0.17) * size * Math.min(1.3, 0.5 + 0.5 * b.w) * (0.8 + Math.random() * 0.4), -0.02 - Math.random()); // 손끝은 작게
  }
  // 불티를 dt 초만큼 움직이고 다 꺼진 것은 뺀다 → 그릴 네모 수
  function moveBits(dt) {
    let n = 0, quads = 0;
    for (const s of bits) {
      s.age += dt;
      if (s.age >= s.life) continue;
      bits[n++] = s;
      if (s.flash) { quads++; continue; }
      quads += 3;
      if (s.age >= s.turn) { // 전기답게 뚝뚝 꺾이며 난다
        const a = rnd(0.9), c = Math.cos(a), k = Math.sin(a), { vx, vz } = s;
        s.vx = vx * c - vz * k; s.vz = vx * k + vz * c; s.vy += rnd(0.9);
        s.bend = kink(); s.turn = s.age + span(0.04, 0.09);
      }
      const drag = Math.exp(-3.2 * dt);
      s.vx *= drag; s.vz *= drag; s.vy = s.vy * drag - 7 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < s.floor) { s.y = s.floor; s.vy *= -0.5; } // 땅에 닿으면 톡 튄다
    }
    bits.length = n;
    return quads;
  }
  // 불티를 q 번째 네모부터 적는다
  function writeBits(q) {
    const d = buf.array, k = col.array;
    let o = q * V * F, c = q * V * 8;
    const put = (p, dir, x, y, u, v, ratio, core, a) => {
      d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = dir.x; d[o + 4] = dir.y; d[o + 5] = dir.z; d[o + 6] = x; d[o + 7] = y; d[o + 8] = u; d[o + 9] = v; d[o + 10] = ratio; o += F;
      k[c] = core[0]; k[c + 1] = core[1]; k[c + 2] = core[2]; k[c + 3] = a; k[c + 4] = EDGE[0]; k[c + 5] = EDGE[1]; k[c + 6] = EDGE[2]; k[c + 7] = 235; c += 8;
    };
    for (const s of bits) {
      const u = s.age / s.life;
      A.set(s.x, s.y, s.z);
      if (s.flash) { // 치명타: 뾰족한 빛이 확 커졌다 꺼진다
        const r = s.flash * (0.6 + 0.4 * Math.min(1, u * 3)), a = Math.round(255 * (1 - u * u));
        for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(A, D.set(0, 1, 0), x * r, y * r, x, y, s.seed, HOT, a);
        continue;
      }
      const a = u > 0.55 && Math.random() < 0.3 ? 70 : 255; // 꺼지기 전에 깜빡인다
      const v = Math.hypot(s.vx, s.vy, s.vz) || 1, long = Math.min(0.55, 0.2 + v * 0.09) * (1 - 0.55 * u);
      D.set(s.vx / v, s.vy / v, s.vz / v);
      // 머리에서 꼬리까지 지그재그로 꺾인 짧은 번개: 꺾인 자리에서 띠가 벌어지지 않게 앞뒤 방향의 가운데로 잇는다
      const w = s.w * (1 - u * u), side = s.bend * long;
      for (let i = 0; i < 4; i++) {
        const off = side * [0, 0.2, -0.17, 0.06][i];
        P[i].copy(A).addScaledVector(D, -long * [0, 0.3, 0.62, 1][i]);
        P[i].x += D.z * off; P[i].z -= D.x * off; P[i].y += off * 0.8;
      }
      for (let i = 0; i < 4; i++) W[i].subVectors(P[Math.max(0, i - 1)], P[Math.min(3, i + 1)]);
      for (let i = 0; i < 3; i++) for (const j of [i, i + 1]) for (const x of [-1, 1]) put(P[j], W[j], x * 0.075 * w, 0, x, 0, THICK[j], j > 1 ? WARM : HOT, a);
    }
  }
  return {
    // 맞은 자리에서 불티 n 개를 튀긴다 · floor: 땅 높이 · power: 튀는 세기 · crit: 치명타 (더 많이·멀리 + 뾰족한 번쩍임)
    sparks(x, y, z, { n = 5, floor = y - 1, power = 1, crit = false } = {}) {
      if (crit) { n = Math.round(n * 1.8); power *= 1.3; bits.push({ x, y, z, age: 0, life: 0.13, flash: 0.62, seed: -0.02 - Math.random() }); }
      const turn = Math.random() * 6.3;
      for (let i = 0; i < n; i++) { // 옆으로도 위아래로도 고르게 벌린다
        const a = turn + (i + rnd(0.35)) / n * Math.PI * 2, v = span(2.2, 4.4) * power, up = span(-0.3, 1);
        bits.push({ x: x + Math.sin(a) * 0.3, y: y + up * 0.15, z: z + Math.cos(a) * 0.3, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: up * 2.8 * power, floor: floor + 0.02, age: 0, life: span(0.26, 0.5), w: span(0.75, 1.25), bend: kink(), turn: span(0.03, 0.08) });
      }
      if (bits.length > BITS) bits.splice(0, bits.length - BITS);
    },
    // pts: 손끝부터 차례로 (THREE.Vector3, 2개 이상) · w: 굵기 배수 · dots: 닿은 자리마다 불꽃 (false 면 줄기만) · alpha: 비침 · core/halo: 심·빛의 색 · haloA: 빛의 짙기
    set(key, pts, { w = 1, dots = true, alpha = 1, core = YELLOW, halo = GOLD, haloA = 0.6 } = {}) {
      let b = beams.get(key);
      if (!b) beams.set(key, b = { pts: [], next: 0 });
      if (b.w !== w || b.dots !== dots || pts.length !== b.pts.length || pts.some((p, i) => p.distanceToSquared(b.pts[i]) > 0.04)) b.next = 0;
      b.pts = pts.map((p) => p.clone());
      Object.assign(b, { w, dots, alpha, haloA, core, halo, seen: true });
    },
    update(t) {
      let quads = 0, lit = 0;
      const sparkQuads = moveBits(Math.min(0.05, Math.max(0, t - last)));
      last = t;
      for (const [key, b] of beams) {
        if (!b.seen) { beams.delete(key); continue; } // 이번 장면에 그리지 않은 줄기: 치운다
        b.seen = false;
        if (t >= b.next) { b.next = t + EVERY; reshape(b); bake(b); }
        quads += b.quads;
        if (lit < lights.length && b.len > 1.2 && (b.dots || b.w > 1.3)) { // 닿은 자리의 몬스터와 땅이 노랗게 밝아진다
          const g = lights[lit++], e = b.pts.at(-1);
          g.p.set(e.x, e.y + curveOnly(e.x, e.z) + 0.3, e.z);
          g.at = performance.now();
          GLOWS.add(g);
        }
      }
      for (let i = lit; i < lights.length; i++) GLOWS.delete(lights[i]);
      if (!(quads += sparkQuads)) {
        if (fresh || !mesh.parent) return;
        scene.remove(mesh); // 다 치워지면 장면에서 빼고 그래픽 메모리도 비운다 (몬스터마다 하나씩 만들었다 버리므로)
        geo.dispose();
        return;
      }
      fresh = false;
      if (!mesh.parent) scene.add(mesh);
      if (quads > room) grow(quads);
      let q = 0;
      for (const b of beams.values()) {
        buf.array.set(b.data, q * V * F);
        const c = rgb(b.core), h = rgb(b.halo), a = Math.round(255 * Math.max(0, Math.min(1, b.alpha))), ha = Math.round(255 * Math.min(1, b.haloA * 1.5));
        for (let i = q * V * 8, end = (q + b.quads) * V * 8; i < end; i += 8) { const k = col.array; k[i] = c[0]; k[i + 1] = c[1]; k[i + 2] = c[2]; k[i + 3] = a; k[i + 4] = h[0]; k[i + 5] = h[1]; k[i + 6] = h[2]; k[i + 7] = ha; }
        q += b.quads;
      }
      writeBits(q);
      q += sparkQuads;
      for (const [x, n] of [[buf, F], [col, 8]]) { x.clearUpdateRanges(); x.addUpdateRange(0, q * V * n); x.needsUpdate = true; }
      geo.setDrawRange(0, q * 6);
    },
  };
}
