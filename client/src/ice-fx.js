// 빙결술사의 얼음 (일반 공격 얼음 조각 · 아이스 애로우 · 얼어붙은 몬스터 · 손에 모으는 결정). 화염술사의 fire-nova.js 와 짝이다
// 얼음 결정 (깎인 면마다 밝기가 다르고 모서리가 하얗게 빛난다) + 찬 김 (부드러운 흰 안개) + 눈 조각 (눈꽃·얼음 부스러기) 셋으로 모두 그린다
// 터지는 것은 { obj, update(dt) → 살아 있나 } 라 arrows.addBurst 에 넣으면 알아서 돌고 치워진다
// 모양과 재질은 하나씩만 만들어 다 함께 쓴다 (버리지 않는다): 저마다 다른 값(짙기 등)은 instanceColor 세 칸에 실어 보낸다
import * as THREE from 'three';
import { GRAIN } from './fire-nova.js';
import { curveDrop } from './materials.js';

const { smoothstep, clamp } = THREE.MathUtils;
const glsl = (hex) => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map((x) => x.toFixed(4))})`; };
const rnd = (a, b) => a + Math.random() * (b - a);

// ── 결정 모양 ── rings: [z, 반지름] 고리를 이어 면을 만든다. 삼각형마다 edge 값을 실어 셰이더가 모서리 선을 긋는다 (사각 면의 대각선·평평한 뚜껑의 부챗살은 뺀다)
function cut(rings, sides, rough) {
  const pos = [], edge = [];
  const at = (i, j) => {
    const [z, r] = rings[i], a = ((j % sides) / sides) * Math.PI * 2, k = 1 + rough * Math.sin((j % sides) * 2.7 + i * 1.9);
    return [Math.cos(a) * r * k, Math.sin(a) * r * k, z + (r ? rough * 0.25 * Math.sin((j % sides) * 4.1 + i) : 0)];
  };
  const tri = (a, b, c, ea, eb, ec) => { pos.push(...a, ...b, ...c); edge.push(...ea, ...eb, ...ec); };
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < sides; j++) {
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j), cap = rings[i][0] === rings[i + 1][0];
    if (!rings[i][1]) tri(a, c, d, [1, +cap, +cap], [0, 1, +cap], [0, +cap, 1]);
    else if (!rings[i + 1][1]) tri(a, b, c, [1, +cap, 0], [+cap, 1, 0], [+cap, +cap, 1]);
    else { tri(a, b, c, [1, 1, 0], [0, 1, 0], [0, 1, 1]); tri(a, c, d, [1, 0, 1], [0, 1, 1], [0, 0, 1]); }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('edge', new THREE.Float32BufferAttribute(edge, 3));
}
const SHARD = cut([[0, 0], [0.14, 0.72], [0.62, 1], [1, 0]], 6, 0.14); // 뾰족한 결정: 밑동 0 → 끝 +Z 1, 반지름 1
const BLOCK = cut([[0, 0], [0, 0.92], [0.12, 1.04], [0.8, 0.98], [1, 0.74], [1, 0]], 8, 0.05).rotateX(-Math.PI / 2); // 모서리를 깎은 얼음덩이: 바닥 0 → 위 +Y 1

// 얼음: 면이 보는 쪽에 따라 짙은 파랑 → 하늘 → 흰빛. instanceColor = (짙기, 비치는 정도, 끝이 하얀 정도)
const ICE = new THREE.ShaderMaterial({
  transparent: true, uniforms: { grain: { value: GRAIN } },
  vertexShader: `
    attribute vec3 edge; varying vec3 vE, vV, vI, vP; varying float vL;
    void main() {
      vec3 transformed = position;
      #include <project_vertex>
      vE = edge; vV = mvPosition.xyz; vI = instanceColor; vL = position.z;
      vP = (instanceMatrix * vec4(position, 1.0)).xyz;
    }`,
  fragmentShader: `
    uniform highp sampler3D grain; varying vec3 vE, vV, vI, vP; varying float vL;
    void main() {
      vec3 n = normalize(cross(dFdx(vV), dFdy(vV)));
      float tone = dot(n, normalize(vec3(-0.35, 0.8, 0.45))) * 0.5 + 0.5, rim = 1.0 - abs(dot(n, normalize(vV)));
      vec3 c = mix(${glsl('#1f7ad6')}, ${glsl('#63bffa')}, smoothstep(0.3, 0.62, tone));
      c = mix(c, ${glsl('#c9edff')}, smoothstep(0.66, 0.98, tone));
      float vein = smoothstep(0.52, 0.72, texture(grain, vP * 0.42).r); // 속에 낀 하얀 서리
      c = mix(c, ${glsl('#f4fcff')}, clamp(vein * 0.3 + vI.b * smoothstep(0.5, 1.05, vL) * 0.6, 0.0, 1.0));
      c = mix(c, ${glsl('#4bb6ff')}, vI.g * (0.7 - 0.5 * vein)); // 비치는 얼음덩이는 하늘색을 두껍게 입힌다 (옅거나 어두우면 속의 갈색 몬스터가 잿빛이 된다)
      float d = min(vE.x, min(vE.y, vE.z)), w = fwidth(d);
      float line = (1.0 - smoothstep(w * 0.7, w * 1.9, d)) * (1.0 - smoothstep(0.08, 0.3, w)); // 모서리 흰 선 (멀어서 아주 작을 때는 뺀다)
      c = mix(c, vec3(1.0), line * 0.85);
      float a = mix(0.95, 0.52 + 0.3 * rim * rim + 0.2 * vein + 0.6 * line, vI.g) * vI.r;
      gl_FragColor = vec4(c, min(a, 1.0));
      #include <colorspace_fragment>
    }`,
});
// 찬 김: 가장자리로 갈수록 풀어지는 흰 안개. 결은 세계 자리에서 뽑아 겹친 덩어리가 이어져 보이고 천천히 피어오른다. instanceColor = (짙기, 결의 촘촘함, 흰 정도)
const PUFF = new THREE.SphereGeometry(1, 14, 9);
const now = { value: 0 };
const MIST = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { grain: { value: GRAIN }, t: now },
  vertexShader: `
    varying vec3 vN, vV, vI, vW;
    void main() {
      vec3 transformed = position;
      #include <project_vertex>
      mat3 m = mat3(instanceMatrix);
      vN = normalMatrix * (m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))));
      vV = mvPosition.xyz; vI = instanceColor;
      vW = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
    }`,
  fragmentShader: `
    uniform highp sampler3D grain; uniform float t; varying vec3 vN, vV, vI, vW;
    void main() {
      float face = abs(dot(normalize(vN), normalize(vV)));
      vec3 p = vW * vI.g - vec3(0.0, t * 0.9, 0.0);
      float f = 0.65 * texture(grain, p / 8.0).r + 0.35 * texture(grain, p * 2.7 / 8.0).r;
      float a = smoothstep(0.2, 1.0, face * 0.85 + (f - 0.5) * 0.9);
      gl_FragColor = vec4(mix(${glsl('#6fbdf0')}, ${glsl('#f6fcff')}, clamp(vI.b + (f - 0.5) * 1.6 + face * 0.25, 0.0, 1.0)), a * vI.r);
      #include <colorspace_fragment>
    }`,
});

const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), q = new THREE.Quaternion(), c3 = new THREE.Color();
const Z = new THREE.Vector3(0, 0, 1), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
function many(geo, mat, n, order) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  m.frustumCulled = false;
  m.renderOrder = order; // 캐릭터 눈(투명 그림)보다 나중에 (fire-nova.js 와 같은 까닭)
  m.userData.noOutline = true;
  if (mat === MIST) m.onBeforeRender = () => { now.value = (performance.now() / 1000) % 1000; MIST.uniformsNeedUpdate = true; };
  for (let i = 0; i < n; i++) m.setMatrixAt(i, NONE);
  return m;
}
const ices = (n) => many(SHARD, ICE, n, 10), mists = (n) => many(PUFF, MIST, n, 11);
// i 번째를 놓는다: at 자리 · dir 쪽으로 (단위 벡터) · 굵기 r · 길이 l · 세 값
function put(m, i, at, dir, r, l, a, b, c) {
  if (dir) q.setFromUnitVectors(Z, dir); else q.identity();
  m.setMatrixAt(i, m4.compose(at, q, s3.set(r, r, l)));
  m.setColorAt(i, c3.setRGB(a, b, c, THREE.LinearSRGBColorSpace));
}
const sync = (...ms) => { for (const m of ms) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; };
const free = (g) => g.traverse((o) => o.isInstancedMesh && o.dispose());
const unit = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

// ── 날아가는 것 ── +Z 가 날아가는 쪽. userData.flown(날아간 거리 ÷ 크기)만큼만 꼬리가 늘어난다 (쏜 사람 손을 뚫지 않게)
// parts: [자리, 뻗는 쪽, 굵기, 길이] 결정들 · tail: 김 꼬리 [덩어리 수, 길이, 굵기] · bits: 뒤로 떨어져 나가는 부스러기 수
const swept = (n, z, out, r, l, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn, x = Math.cos(a), y = Math.sin(a); return [new THREE.Vector3(x * 0.025, y * 0.025, z), unit(x * out, y * out, -1), r, l]; });
const BOLT_ICE = { parts: [[new THREE.Vector3(0, 0, -0.2), Z, 0.07, 0.46], ...swept(3, 0.02, 0.5, 0.032, 0.24)], tail: [6, 0.62, 0.1], bits: 4, spin: 8 };
const ARROW_ICE = {
  parts: [[new THREE.Vector3(0, 0, -0.06), Z, 0.088, 0.44], ...swept(4, 0.1, 0.55, 0.034, 0.27), // 살촉과 뒤로 젖힌 가시
    [new THREE.Vector3(0, 0, -0.52), Z, 0.03, 0.56], ...swept(3, -0.34, 0.6, 0.032, 0.22, 0.5)], // 살대와 깃
  tail: [10, 0.95, 0.13], bits: 7, spin: 5,
};
export function makeIceMissile(arrow = false) {
  const { parts, tail: [n, long, wide], bits, spin } = arrow ? ARROW_ICE : BOLT_ICE;
  const g = new THREE.Group(), ice = ices(parts.length + bits), mist = mists(n), turn = new THREE.Matrix4(), d = new THREE.Vector3();
  g.add(ice, mist);
  g.userData.flown = 9;
  g.userData.animate = (t) => {
    turn.makeRotationZ(t * spin);
    const reach = Math.min(1, g.userData.flown / long), back = Math.min(1, g.userData.flown / 0.6); // back: 살대와 깃도 손을 지나온 만큼만 자란다
    parts.forEach(([at, dir, r, l], i) => {
      const k = at.z < 0 ? back : 1;
      v.copy(at).applyMatrix4(turn).z *= k;
      put(ice, i, v, d.copy(dir).applyMatrix4(turn), r * (0.3 + 0.7 * k), l * (0.3 + 0.7 * k), 1, 0, 0.8);
    });
    for (let i = 0; i < bits; i++) { // 부스러기: 나선을 그리며 뒤로 떨어져 나가 작아진다
      const u = (t * 2.2 + i / bits) % 1, a = i * 2.4 + t * 9, r = wide * (0.7 + 0.8 * u);
      put(ice, parts.length + i, v.set(Math.cos(a) * r, Math.sin(a) * r, 0.05 - u * long * reach), d.set(Math.cos(a + u * 9), Math.sin(a + u * 9), 0.4).normalize(), 0.016 * (1 - u), 0.075 * (1 - u), 1, 0, 0.6);
    }
    for (let i = 0; i < n; i++) { // 김: 뒤로 갈수록 퍼지며 옅어진다
      const u = (t * 1.9 + i / n) % 1, a = i * 2.4 + t * 6, r = wide * (0.55 + 0.6 * u) * Math.min(1, 0.3 + reach);
      put(mist, i, v.set(Math.cos(a) * wide * 0.4 * u, Math.sin(a) * wide * 0.4 * u, 0.04 - u * long * reach), null, r, r * (1.5 + u), 0.75 * Math.min(1, u * 5) * (1 - u) ** 1.2, 7, 0.55);
    }
    sync(ice, mist);
  };
  g.userData.dispose = () => free(g);
  g.userData.animate(0);
  return g;
}

// ── 터지는 것 ── 닿는 순간 얼음이 그대로 박살난다: 큰 조각과 부스러기가 확 튀어 나가 구르며 떨어지고, 찬 김이 짧게 퍼진다 (돋거나 굳는 단계는 없다)
// chips 조각 수 (앞의 big 개는 큰 조각) · mist 김 수 · end 끝 (초) · from 조각이 떨어져 나오는 자리 (둘레의 배수: 0 에 가까우면 한 점에서, 크면 겉면에서) · speed 튀는 빠르기 (둘레의 배수) · fog 김의 짙기
const POP = { chips: 18, big: 6, mist: 4, end: 0.5, from: 0.22, speed: 5.5, fog: 0.5 };
const BLOOM = { chips: 40, big: 13, mist: 10, end: 0.8, from: 0.25, speed: 6.5, fog: 0.75 };
const BREAK = { chips: 22, big: 0, mist: 7, end: 0.75, from: 0.6, speed: 2.1, fog: 0.8 };
const DRAG = 3.2; // 튀어 나간 조각이 공기에 느려지는 정도
let busy = 0; // 지금 터지고 있는 큰 얼음 수: 겹칠수록 김과 부스러기를 줄인다
function shatter(at, R, S, light = 0) {
  const thin = Math.min(3, 1 + light + (S === POP ? 0 : busy)), heavy = S === POP ? 0 : 1;
  busy += heavy;
  const g = new THREE.Group();
  g.position.copy(at);
  const nM = Math.ceil(S.mist / thin), nC = Math.ceil(S.chips / thin), nB = Math.ceil(S.big / thin), floor = 0.03 - at.y - curveDrop(at.x, at.z); // 땅 높이 (이 무리 안에서)
  const ice = ices(nC), mist = mists(nM);
  g.add(ice, mist);
  const ball = (i, n) => { const y = 1 - (2 * i + 1) / n, a = i * 2.4 + 0.4 * Math.random(), r = Math.sqrt(1 - y * y); return unit(Math.cos(a) * r, y * 0.9 + 0.12, Math.sin(a) * r); };
  const chips = Array.from({ length: nC }, (_, i) => {
    const big = i < nB, dir = big ? ball(i, nB) : ball(i - nB, nC - nB);
    const vel = dir.clone().multiplyScalar(R * S.speed * (big ? rnd(0.45, 0.85) : rnd(0.6, 1.3)));
    vel.y = Math.min(3.4, vel.y * 0.45 + rnd(0.3, 1.1)); // 위로는 낮게: 사라지기 전에 떨어지는 것까지 보이게
    return { p: dir.clone().multiplyScalar(R * S.from * rnd(0.5, 1.5)), vel,
      ax: unit(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), way: dir, w: rnd(-13, 13), r: R * (big ? rnd(0.09, 0.14) : rnd(0.035, 0.08)), long: big ? rnd(3, 4.6) : rnd(1.8, 3.4) }; // 처음에는 뾰족한 끝이 튀는 쪽을 본다
  });
  const puffs = Array.from({ length: nM }, (_, i) => ({ dir: ball(i, nM), far: R * rnd(0.35, 0.6), r: R * rnd(0.42, 0.6) * (0.85 + 0.15 * thin) }));
  let t = 0;
  const d = new THREE.Vector3();
  const update = (dt) => {
    t += dt;
    if (t >= S.end) { busy -= heavy; free(g); return false; }
    const u = t / S.end, slow = Math.exp(-DRAG * dt);
    chips.forEach((c, i) => {
      c.vel.set(c.vel.x * slow, c.vel.y - 17 * dt, c.vel.z * slow); // 위아래로는 느려지지 않는다 (공중에 머물러 보이지 않게)
      c.p.addScaledVector(c.vel, dt);
      if (c.p.y < floor) { c.p.y = floor; c.vel.set(c.vel.x * 0.4, -c.vel.y * 0.25, c.vel.z * 0.4); c.w *= 0.4; }
      const s = c.r * (1 - u ** 3);
      put(ice, i, c.p, d.copy(c.way).applyAxisAngle(c.ax, c.w * t), s, s * c.long, 1, 0, 0.7);
    });
    puffs.forEach((p, i) => {
      const k = 1 - (1 - u) ** 3, r = p.r * (0.35 + 0.85 * k);
      put(mist, i, v.copy(p.dir).multiplyScalar(p.far * k), null, r, r, S.fog * (1 - u) ** 1.6, 3.2 / Math.sqrt(R), 0.6);
    });
    sync(ice, mist);
    return true;
  };
  update(0);
  return { obj: g, update };
}
export const makeIcePop = (at, R) => shatter(at, R, POP); // 일반 공격
export const makeIceBreak = (at, R, light) => shatter(at, R, BREAK, light); // 얼었던 몬스터가 풀릴 때

// 땅에 번지는 서리: 커다란 눈꽃 결정 무늬. 처음 쓸 때 한 번만 그린다 (불러오자마자 그리면 화면이 없는 node 검사 actions.check.js 가 멈춘다)
let frost = null;
function frostTex() {
  if (frost) return frost;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.translate(128, 128);
  const glow = x.createRadialGradient(0, 0, 0, 0, 0, 124);
  glow.addColorStop(0, 'rgba(255,255,255,0.75)'); glow.addColorStop(0.55, 'rgba(214,240,255,0.4)'); glow.addColorStop(1, 'rgba(200,234,255,0)');
  x.fillStyle = glow; x.fillRect(-128, -128, 256, 256);
  x.strokeStyle = '#fff'; x.lineCap = 'round'; x.shadowColor = '#5db4f2'; x.shadowBlur = 7;
  for (let i = 0; i < 6; i++) {
    x.save(); x.rotate((i / 6) * Math.PI * 2);
    x.lineWidth = 7; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -114); x.stroke();
    x.lineWidth = 5;
    for (const [y, l] of [[-34, 22], [-60, 27], [-86, 17]]) { x.beginPath(); x.moveTo(-l, y - l); x.lineTo(0, y); x.lineTo(l, y - l); x.stroke(); }
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (frost = t);
}
const FLOOR = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const frostMat = () => new THREE.MeshBasicMaterial({ map: frostTex(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });

// 아이스 애로우가 맞은 자리: 커다란 얼음이 닿자마자 박살나고, 땅에는 눈꽃 무늬 서리가 번진다. light: 가벼운 모드 1
export function makeFrostBloom(at, light = 0, R = 1.15) {
  const b = shatter(at, R, BLOOM, light), mark = new THREE.Mesh(FLOOR, frostMat());
  mark.position.y = 0.04 - at.y - curveDrop(at.x, at.z);
  mark.rotation.y = Math.random() * 6;
  b.obj.add(mark);
  let t = 0;
  return { obj: b.obj, update(dt) {
    t += dt;
    mark.scale.setScalar(R * 1.25 * (1 - (1 - Math.min(1, t / 0.16)) ** 3) + 0.01);
    mark.material.opacity = 0.9 * (1 - smoothstep(t, 0.35, BLOOM.end));
    if (b.update(dt)) return true;
    mark.material.dispose();
    return false;
  } };
}

// ── 얼어붙은 몬스터 ── 몸을 통째로 가둔 맑은 얼음덩이 + 밑동에서 솟은 결정 + 발밑 서리와 김. 몸 크기에 맞추고 몬스터를 따라다닌다
// 눈에 보이는 몸만 잰다: 숨겨 둔 머리 위 표시(스프라이트, 3m 넘음)까지 재면 얼음이 몬스터의 몇 배로 커진다
function bodyBox(body) {
  const box = new THREE.Box3(), one = new THREE.Box3();
  body.updateWorldMatrix(true, true);
  body.traverseVisible((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (o.isSkinnedMesh) { o.computeBoundingBox(); one.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); one.copy(o.geometry.boundingBox); }
    box.union(one.applyMatrix4(o.matrixWorld));
  });
  return box.isEmpty() ? box.setFromCenterAndSize(body.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(0.6, 0.6, 0.6)) : box;
}
export function makeIceShell(mon) {
  const body = mon.root?.children[0] ?? mon.root ?? mon, root = mon.root ?? mon;
  const box = bodyBox(body), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const w = clamp(Math.max(size.x, size.z), 0.35, 4.6) * 0.6, h = clamp(size.y, 0.35, 3.5) * 1.12;
  const N = 9, g = new THREE.Group(), ice = ices(N), block = many(BLOCK, ICE, 1, 10), mist = mists(4), mark = new THREE.Mesh(FLOOR, frostMat());
  const off = mid.setY(box.min.y).sub(root.position);
  g.add(mark, ice, block, mist);
  mark.position.y = 0.03;
  mark.scale.setScalar(w * 1.9);
  const spikes = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2 + rnd(-0.2, 0.2), tall = i % 3 === 0; return { at: new THREE.Vector3(Math.cos(a) * w * 0.98, -0.04, Math.sin(a) * w * 0.98), dir: unit(Math.cos(a) * (tall ? 0.35 : 0.7), 1, Math.sin(a) * (tall ? 0.35 : 0.7)), l: h * (tall ? rnd(0.72, 0.92) : rnd(0.36, 0.52)), late: Math.random() * 0.06 }; });
  let t = 0;
  const update = (dt) => {
    t += dt;
    g.position.copy(root.position).add(off);
    const pop = clamp(t / 0.12, 0, 1), k = pop + 0.25 * Math.sin(pop * Math.PI) * pop;
    if (t < 0.4) {
      block.setMatrixAt(0, m4.makeScale(w * (0.7 + 0.3 * k), h * k, w * (0.7 + 0.3 * k)));
      block.setColorAt(0, c3.setRGB(1, 1, 0, THREE.LinearSRGBColorSpace));
      spikes.forEach((s, i) => { const u = clamp((t - 0.04 - s.late) / 0.12, 0, 1), up = u + 0.3 * Math.sin(u * Math.PI) * u; put(ice, i, s.at, s.dir, s.l * 0.2 * u, s.l * up, 1, 0, 1); });
      mark.material.opacity = 0.9 * pop;
      sync(ice, block);
    }
    for (let i = 0; i < 4; i++) { // 발밑으로 흘러내려 퍼지는 찬 김
      const u = (t * 0.55 + i / 4) % 1, a = i * 1.9 + 0.6, r = w * (0.3 + 0.35 * u);
      put(mist, i, v.set(Math.cos(a) * w * (0.8 + 0.5 * u), r * 0.45, Math.sin(a) * w * (0.8 + 0.5 * u)), null, r, r, 0.55 * Math.sin(Math.PI * u) * pop, 3.5, 0.65);
    }
    sync(mist);
  };
  update(0);
  return { obj: g, update, at: () => v.copy(g.position).setY(g.position.y + h / 2).clone(), R: Math.max(w, h * 0.5) * 1.15, dispose() { g.removeFromParent(); free(g); mark.material.dispose(); } };
}

// ── 손에 모으기 ── 둘레의 얼음 조각들이 돌며 빨려 들어 손바닥 앞의 결정이 모은 만큼 자라고, 김이 감돈다. grow(모은 정도 s, 시각 t)
export function makeIceCharge() {
  const g = new THREE.Group(), N = 6, ice = ices(N + 4), mist = mists(4), d = new THREE.Vector3();
  g.add(ice, mist);
  const barbs = swept(3, 0, 0.6, 1, 1);
  return { obj: g, grow(s, t) {
    const l = 0.085 + 0.12 * s, r = l * 0.21, a0 = t * 5;
    put(ice, 0, v.set(0, 0, -l * 0.35), Z, r, l, 1, 0, 0.8);
    barbs.forEach(([, dir], i) => put(ice, 1 + i, v.set(0, 0, l * 0.12), d.copy(dir).applyAxisAngle(Z, a0), r * 0.5, l * 0.5, 1, 0, 0.8));
    for (let i = 0; i < N; i++) {
      const u = (t * 1.5 + i / N) % 1, a = i * 2.4 + u * 5, far = (0.2 - 0.17 * u) * (0.7 + 0.3 * s), k = Math.sin(Math.PI * Math.min(1, u * 1.15));
      v.set(Math.cos(a) * far, Math.sin(a) * far, Math.sin(a * 1.7) * far * 0.6);
      put(ice, 4 + i, v, d.copy(v).negate().normalize(), 0.009 * k, 0.042 * k, 1, 0, 0.8); // 뾰족한 끝이 가운데를 본다
    }
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.9 + i / 4) % 1, a = i * 1.7 + t * 3, m = (0.03 + 0.035 * s) * (0.7 + 0.6 * u);
      put(mist, i, v.set(Math.cos(a) * m * 0.9, Math.sin(a) * m * 0.9 - 0.03 * u, 0), null, m, m, 0.5 * Math.sin(Math.PI * u), 9, 0.55);
    }
    sync(ice, mist);
  } };
}

// ── 맞은 자리의 눈 조각 ── 몬스터 몸의 맞은 면에서 눈꽃과 얼음 부스러기가 때린 쪽으로 확 튀었다가 곧바로 떨어진다. (dx, dz): 때린 쪽 → 몬스터 (fire-nova.js makeEmbers 와 짝). 움직임은 셰이더가 한다
const BITS_LIFE = 0.55;
const BITS = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: 400 } },
  vertexShader: `
    attribute vec4 fly; uniform float t, px; varying float vK, vR, vA; // fly: 튀는 빠르기 · 저마다 다른 값 0~1
    void main() {
      vK = t / (0.3 + 0.24 * fly.w); vR = fract(fly.w * 13.7); vA = fly.w * 6.0 + t * (vR > 0.5 ? 5.0 : -5.0);
      vec3 p = position + fly.xyz * (1.0 - exp(-5.0 * t)) / 5.0 - vec3(0.0, 8.0 * t * t, 0.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      float s = (vR > 0.5 ? 0.13 + 0.07 * fract(fly.w * 7.3) : 0.1 + 0.07 * fract(fly.w * 7.3)) * (1.0 - vK * vK * vK);
      gl_PointSize = vK < 1.0 ? max(2.0, s * px * projectionMatrix[1][1] / gl_Position.w) : 0.0;
    }`,
  fragmentShader: `
    varying float vK, vR, vA;
    void main() {
      vec2 p = (gl_PointCoord - 0.5) * 2.0;
      p = mat2(cos(vA), sin(vA), -sin(vA), cos(vA)) * p;
      float a, white;
      if (vR > 0.5) { // 눈꽃: 여섯 갈래와 곁가지
        float r = length(p), k = mod(atan(p.y, p.x) + 0.5236, 1.0472) - 0.5236;
        vec2 h = vec2(cos(k), abs(sin(k))) * r;
        float d = max(h.y, h.x - 0.86);
        d = min(d, max(abs(h.y - (h.x - 0.4) * 0.85) * 0.76, max(0.4 - h.x, h.x - 0.68)));
        a = 1.0 - smoothstep(0.05, 0.13, d); white = 0.92; // 테두리 없이 흰 눈꽃만
      } else { // 얼음 부스러기: 두 면으로 갈린 마름모
        float d = abs(p.x) * 1.9 + abs(p.y);
        a = 1.0 - smoothstep(0.82, 0.95, d); white = p.x > 0.0 ? 0.95 : 0.25;
      }
      if (a < 0.02 || vK > 1.0) discard;
      gl_FragColor = vec4(mix(${glsl('#4aa9f0')}, ${glsl('#ffffff')}, white), a * (1.0 - smoothstep(0.7, 1.0, vK)));
      #include <colorspace_fragment>
    }`,
});
export function makeFrostBits(at, dx = 0, dz = 0, n = 14) {
  const pos = new Float32Array(n * 3), fly = new Float32Array(n * 4), d = Math.hypot(dx, dz) || 1, x = dx / d, z = dz / d, near = Math.min(0.3, d * 0.6); // near: 몸 가운데(at)에서 맞은 면까지
  for (let i = 0; i < n; i++) {
    const side = rnd(-4, 4), back = rnd(0.2, 5.5); // 옆으로 퍼지며 때린 쪽으로 되튄다
    pos.set([rnd(-0.1, 0.1) - x * near, rnd(-0.12, 0.12), rnd(-0.1, 0.1) - z * near], i * 3);
    fly.set([-z * side - x * back, rnd(-0.5, 5), x * side - z * back, Math.random()], i * 4);
  }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('fly', new THREE.BufferAttribute(fly, 4));
  const obj = new THREE.Points(geo, BITS);
  obj.position.copy(at);
  obj.frustumCulled = false;
  obj.renderOrder = 12;
  let t = 0;
  obj.onBeforeRender = (r) => { BITS.uniforms.t.value = t; BITS.uniforms.px.value = r.domElement.height / 2; BITS.uniformsNeedUpdate = true; };
  return { obj, update(dt) { t += dt; if (t < BITS_LIFE) return true; geo.dispose(); return false; } };
}

// 아이스스톰(ice-storm.js)이 같은 얼음·김·바닥 서리를 쓰려고 꺼내 가는 것
export const ICE_KIT = { ices, mists, put, sync, free, FLOOR, frostMat };

// 로딩 화면에서 셰이더를 미리 만들 견본 (main.js warmJobs): 처음 쏘는 순간 멈칫하지 않게
export function iceSamples() {
  const g = new THREE.Group();
  g.add(makeIceMissile(), makeFrostBits(v.set(0, 0, 0), 0, 0, 1).obj, new THREE.Mesh(FLOOR, frostMat()));
  return g;
}
