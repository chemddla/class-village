// 빙결술사의 얼음 (일반 공격 얼음 조각 · 아이스 애로우 · 얼어붙은 몬스터 · 손에 모으는 결정). 화염술사의 fire-nova.js 와 짝이다
// 얼음 결정 (깎인 면마다 밝기가 다르고 모서리가 하얗게 빛난다) + 찬 김 (부드러운 흰 안개) + 눈 조각 (눈꽃·얼음 부스러기) 셋으로 모두 그린다
// 터지는 것은 { obj, update(dt) → 살아 있나 } 라 arrows.addBurst 에 넣으면 알아서 돌고 치워진다
// 모양과 재질은 하나씩만 만들어 다 함께 쓴다 (버리지 않는다): 저마다 다른 값(짙기 등)은 instanceColor 세 칸에 실어 보낸다
import * as THREE from 'three';
import { GRAIN } from './fire-nova.js';
import { basic, curveDrop } from './materials.js';

const { smoothstep, clamp } = THREE.MathUtils;
const glsl = (hex) => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map((x) => x.toFixed(4))})`; };
const rnd = (a, b) => a + Math.random() * (b - a);

// ── 결정 모양 ── rings: [z, 반지름] 고리를 이어 면을 만든다. 삼각형마다 edge 값을 실어 셰이더가 모서리 선을 긋는다 (사각 면의 대각선·평평한 뚜껑의 부챗살은 뺀다)
function cut(rings, sides, rough, jag = rough * 0.25) { // rough 옆으로 · jag 위아래로 들쭉날쭉한 정도
  const pos = [], edge = [];
  const at = (i, j) => {
    const [z, r] = rings[i], a = ((j % sides) / sides) * Math.PI * 2, k = 1 + rough * Math.sin((j % sides) * 2.7 + i * 1.9);
    return [Math.cos(a) * r * k, Math.sin(a) * r * k, z + (r ? jag * Math.min(1, z * 3) * Math.sin((j % sides) * 4.1 + i) : 0)];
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
const CHUNK = cut([[-0.5, 0], [-0.34, 0.75], [0.12, 1], [0.34, 0.5], [0.5, 0]], 5, 0.38, 0.16); // 깨진 조각: 삐뚤빼뚤하고 가운데가 원점이라 제자리에서 구른다. 길이 1
const BLOCK = cut([[0, 0], [0, 1], [0.1, 1.08], [0.76, 1.02], [1, 0.66], [1, 0]], 7, 0.07, 0.07).rotateX(-Math.PI / 2); // 거칠게 깎인 얼음덩이: 바닥 0 → 위 +Y 1

// 얼음: 면이 보는 쪽에 따라 짙은 파랑 → 하늘 → 흰빛. instanceColor = (짙기, 비치는 정도, 끝이 하얀 정도)
const ICE = new THREE.ShaderMaterial({
  transparent: true, uniforms: { grain: { value: GRAIN } },
  vertexShader: `
    attribute vec3 edge; varying vec3 vE, vV, vI, vP; varying float vL, vH;
    void main() {
      vec3 transformed = position;
      #include <project_vertex>
      vE = edge; vV = mvPosition.xyz; vI = instanceColor; vL = position.z; vH = position.y;
      vP = (instanceMatrix * vec4(position, 1.0)).xyz;
    }`,
  fragmentShader: `
    uniform highp sampler3D grain; varying vec3 vE, vV, vI, vP; varying float vL, vH;
    void main() {
      vec3 n = normalize(cross(dFdx(vV), dFdy(vV)));
      float tone = dot(n, normalize(vec3(-0.35, 0.8, 0.45))) * 0.5 + 0.5, rim = 1.0 - abs(dot(n, normalize(vV)));
      vec3 c = mix(${glsl('#1f7ad6')}, ${glsl('#63bffa')}, smoothstep(0.3, 0.62, tone));
      c = mix(c, ${glsl('#c9edff')}, smoothstep(0.66, 0.98, tone));
      float vein = smoothstep(0.46, 0.78, texture(grain, vP * 0.42).r * 0.6 + texture(grain, vP * 1.3).r * 0.4); // 속에 낀 하얀 서리
      c = mix(c, ${glsl('#f4fcff')}, clamp(vein * 0.3 + vI.b * smoothstep(0.5, 1.05, vL) * 0.6, 0.0, 1.0));
      float low = vI.g * (1.0 - smoothstep(0.0, 0.45, vH)); // 얼음덩이 밑동은 하얗게 서리가 낀다
      c = mix(c, ${glsl('#3fb2ff')}, vI.g * (0.88 - 0.45 * vein)); // 비치는 얼음덩이는 하늘색을 두껍게 입힌다 (옅거나 어두우면 속의 갈색 몬스터가 잿빛이 된다)
      float d = min(vE.x, min(vE.y, vE.z)), w = fwidth(d);
      float line = (1.0 - smoothstep(w * 0.7, w * 1.9, d)) * (1.0 - smoothstep(0.08, 0.3, w)); // 모서리 흰 선 (멀어서 아주 작을 때는 뺀다)
      line *= 1.0 - 0.45 * vI.g; // 얼음덩이는 선을 여리게 (새장처럼 보이지 않게)
      c = mix(c, vec3(1.0), max(line * 0.85, low * 0.55));
      float a = mix(0.95, 0.57 + 0.25 * rim * rim + 0.12 * vein + 0.6 * line + 0.25 * low, vI.g) * vI.r;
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
// i 번째를 놓는다: at 자리 · dir 쪽으로 (단위 벡터) · 굵기 r · 길이 l · 세 값 · r2: 납작하게 할 때 다른 쪽 굵기
function put(m, i, at, dir, r, l, a, b, c, r2 = r) {
  if (dir) q.setFromUnitVectors(Z, dir); else q.identity();
  m.setMatrixAt(i, m4.compose(at, q, s3.set(r, r2, l)));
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
    const reach = Math.min(1, g.userData.flown / long), back = Math.min(1, g.userData.flown / 0.6); // back: 살대와 깃, 뒤로 젖힌 가시도 손을 지나온 만큼만 자란다
    parts.forEach(([at, dir, r, l], i) => {
      const k = i ? back : 0.4 + 0.6 * back; // 살촉(0번)은 손에 모은 결정만 한 크기에서 시작한다
      v.copy(at).applyMatrix4(turn);
      if (at.z < 0) v.z *= k;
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

// ── 터지는 것 ── 닿는 순간 얼음이 그대로 박살난다: 크고 작은 깨진 조각이 확 튀어 나가 구르며 떨어지고, 찬 김이 짧게 퍼진다 (돋거나 굳는 단계는 없다)
// 조각은 고르게 벌리지 않는다: 방향·빠르기·크기를 저마다 다르게 해 꽃잎처럼 둥글게 늘어서지 않고 가운데도 비지 않는다
// chips 조각 수 · mist 김 수 · end 끝 (초) · speed 튀는 빠르기 (둘레의 배수) · size 가장 큰 조각의 굵기 (둘레의 배수, 0.12m 까지) · fog 김의 짙기 · deep 맞은 쪽으로 파고드는 깊이 (둘레의 배수)
const POP = { chips: 24, mist: 5, end: 0.5, speed: 6.5, size: 0.12, fog: 0.42, deep: 0.16 };
const BLOOM = { chips: 46, mist: 10, end: 0.8, speed: 6, size: 0.12, fog: 0.7, deep: 0.22 };
const BREAK = { chips: 34, mist: 8, end: 0.9, fog: 0.5 };
const DRAG = 3.2; // 튀어 나간 조각이 공기에 느려지는 정도
let busy = 0; // 지금 터지고 있는 큰 얼음 수: 겹칠수록 김과 부스러기를 줄인다
const anyWay = () => { const y = rnd(-1, 1), a = rnd(0, Math.PI * 2), r = Math.sqrt(1 - y * y); return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
// chip(i) → { p 처음 자리, vel, way 처음 뻗은 쪽, r 굵기, flat 납작한 정도, l 길이 } · puff(i, n) → { p, vel, r } · 자리는 모두 at 에서 잰다
function shatter(at, S, light, heavy, chip, puff) {
  const thin = Math.min(3, 1 + light + heavy * busy);
  busy += heavy;
  const g = new THREE.Group();
  g.position.copy(at);
  const nM = Math.ceil(S.mist / thin), nC = Math.ceil(S.chips / thin), floor = 0.03 - at.y - curveDrop(at.x, at.z); // 땅 높이 (이 무리 안에서)
  const ice = many(CHUNK, ICE, nC, 10), mist = mists(nM);
  g.add(ice, mist);
  const chips = Array.from({ length: nC }, (_, i) => ({ ax: anyWay(), w: rnd(-13, 13), ...chip(i, nC) }));
  const puffs = Array.from({ length: nM }, (_, i) => puff(i, nM));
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
      const s = 1 - u ** 4;
      put(ice, i, c.p, d.copy(c.way).applyAxisAngle(c.ax, c.w * t), c.r * s, c.l * s, 1, 0, 0.5, c.r * c.flat * s);
    });
    const gone = (1 - u) ** 2.2, go = (1 - Math.exp(-6 * t)) / 6; // 김은 확 퍼지다 멎으며 금세 걷힌다
    puffs.forEach((p, i) => {
      const r = p.r * (0.45 + 0.75 * (1 - (1 - u) ** 3));
      put(mist, i, v.copy(p.p).addScaledVector(p.vel, go), null, r, r, S.fog * gone * (p.a ?? 1), 3.2 / Math.sqrt(p.r * 2), 0.6);
    });
    sync(ice, mist);
    return true;
  };
  update(0);
  return { obj: g, update };
}
// 날아온 얼음이 부딪쳐 박살남. way: 날아가던 쪽 (단위 벡터): 조각은 옆과 뒤(쏜 쪽)로 되튄다
function smash(at, R, S, light, heavy, way) {
  const back = way ? v.copy(way).multiplyScalar(-0.6).clone() : new THREE.Vector3();
  const spray = (up) => { const d = anyWay().add(back); d.y += up; return d.normalize(); };
  return shatter(way ? at.clone().addScaledVector(way, S.deep * R) : at, S, light, heavy, (i, n) => {
    const big = (1 - i / n) ** 3, dir = spray(0.2), vel = dir.clone().multiplyScalar(R * S.speed * rnd(0.25, 1.25) * (1 - 0.3 * big)); // 앞 번호일수록 크다: 큰 것 몇 개와 많은 부스러기
    vel.y = Math.min(3.4, vel.y * 0.45 + rnd(0.3, 1.3)); // 위로는 낮게: 사라지기 전에 떨어지는 것까지 보이게
    const r = Math.min(0.12, R * S.size) * (0.2 + 0.8 * big) * rnd(0.8, 1.15);
    return { p: anyWay().multiplyScalar(R * 0.16 * Math.random()), vel, way: dir, r, flat: rnd(0.45, 0.9), l: r * rnd(2, 3.8) };
  }, (i) => { // 첫 김은 맞은 자리에서 하얗게 번쩍 뭉치고, 나머지는 조각을 따라 흩어진다
    const dir = spray(0);
    return i ? { p: dir.clone().multiplyScalar(R * rnd(0.14, 0.28)), vel: dir.multiplyScalar(R * rnd(0.8, 2.2)).setY(dir.y * 0.5), r: R * rnd(0.22, 0.4) } : { p: new THREE.Vector3(), vel: new THREE.Vector3(), r: R * 0.24 };
  });
}
export const makeIcePop = (at, R, way) => smash(at, R, POP, 0, 0, way); // 일반 공격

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
// 땅을 따라 휜다 (materials.js basic: 둥근 지평선·언덕): 평평한 판이면 멀거나 비탈진 곳에서 반이 땅에 묻힌다. 그래서 높이는 늘 평평한 땅 기준으로 놓는다
const FLOOR = new THREE.PlaneGeometry(2, 2, 12, 12).rotateX(-Math.PI / 2);
const frostMat = () => basic('#ffffff', { map: frostTex(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });

// 땅의 서리를 함께 보여 준다: size 까지 grow 초에 퍼지고(0 이면 처음부터 다 퍼져 있다) from 초부터 옅어진다
function onFrost(b, end, size, grow, from, turn = Math.random() * 6) {
  const mark = new THREE.Mesh(FLOOR, frostMat());
  mark.position.y = 0.04 - b.obj.position.y;
  mark.rotation.y = turn;
  b.obj.add(mark);
  let t = 0;
  return { obj: b.obj, update(dt) {
    t += dt;
    mark.scale.setScalar(size * (grow ? 1 - (1 - Math.min(1, t / grow)) ** 3 : 1) + 0.01);
    mark.material.opacity = 0.9 * (1 - smoothstep(t, from, end));
    if (b.update(dt)) return true;
    mark.material.dispose();
    return false;
  } };
}
// 아이스 애로우가 맞은 자리: 커다란 얼음이 닿자마자 박살나고, 땅에는 눈꽃 무늬 서리가 번진다. way: 날아가던 쪽 · light: 가벼운 모드 1
export const makeFrostBloom = (at, light = 0, way = null, R = 1.15) => onFrost(smash(at, R, BLOOM, light, 1, way), BLOOM.end, R * 1.25, 0.16, 0.35);

// 얼었던 몬스터가 풀릴 때: 얼음덩이(makeIceShell)의 겉면이 있던 자리에서 큰 판과 조각으로 갈라져 바깥으로 무너진다. 김은 발밑으로만 퍼진다 (몬스터를 덮지 않게)
export function makeIceBreak({ obj, w, h }, light = 0) {
  const k = Math.sqrt(w); // 큰 얼음일수록 멀리
  const b = shatter(obj.position, BREAK, light, 1, (i, n) => {
    const big = (1 - i / n) ** 1.8, a = i * 2.4 + rnd(-0.3, 0.3), x = Math.cos(a), z = Math.sin(a), y = h * rnd(0.08, 0.95), r = w * (0.06 + 0.24 * big) * rnd(0.8, 1.15);
    return { p: new THREE.Vector3(x * w * 0.92, y, z * w * 0.92), vel: new THREE.Vector3(x, 0, z).multiplyScalar(k * rnd(1.4, 4.2)).setY(rnd(-0.4, 1.8) * k), w: rnd(-7, 7), way: unit(x * 0.2 + rnd(-0.4, 0.4), 1, z * 0.2 + rnd(-0.4, 0.4)), r, flat: rnd(0.35, 0.6), l: r * rnd(1.6, 2.6) };
  }, (i, n) => { const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3), x = Math.cos(a), z = Math.sin(a), r = w * rnd(0.34, 0.5); return { p: new THREE.Vector3(x * w * 0.85, r * 0.4, z * w * 0.85), vel: new THREE.Vector3(x, 0.1, z).multiplyScalar(k * rnd(2, 3.6)), r }; });
  return onFrost(b, BREAK.end, w * 1.9, 0, 0.1, 0);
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
  mark.scale.setScalar(w * 1.9);
  const spikes = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2 + rnd(-0.2, 0.2), tall = i % 3 === 0; return { at: new THREE.Vector3(Math.cos(a) * w * 0.98, -0.04, Math.sin(a) * w * 0.98), dir: unit(Math.cos(a) * (tall ? 0.35 : 0.7), 1, Math.sin(a) * (tall ? 0.35 : 0.7)), l: h * (tall ? rnd(0.72, 0.92) : rnd(0.36, 0.52)), late: Math.random() * 0.06 }; });
  let t = 0;
  const update = (dt) => {
    t += dt;
    g.position.copy(root.position).add(off);
    mark.position.y = 0.03 - g.position.y; // 몸이 땅에 조금 묻힌 몬스터(엄곰)도 서리는 땅 위에
    const pop = clamp(t / 0.1, 0, 1), k = 0.86 + 0.14 * pop + 0.09 * Math.sin(pop * Math.PI); // 처음부터 몸을 통째로 감싸고 살짝 부풀었다 굳는다 (밑에서 자라면 몸이 삐져나온다)
    if (t < 0.4) {
      block.setMatrixAt(0, m4.makeScale(w * k, h * k, w * k));
      block.setColorAt(0, c3.setRGB(0.5 + 0.5 * pop, 1, 0, THREE.LinearSRGBColorSpace));
      spikes.forEach((s, i) => { const u = clamp((t - 0.04 - s.late) / 0.12, 0, 1), up = u + 0.3 * Math.sin(u * Math.PI) * u; put(ice, i, s.at, s.dir, s.l * 0.2 * u, s.l * up, 1, 0, 1); });
      mark.material.opacity = 0.9 * pop;
      sync(ice, block);
    }
    for (let i = 0; i < 4; i++) { // 발밑으로 흘러내려 퍼지는 찬 김
      const u = (t * 0.55 + i / 4) % 1, a = i * 1.9 + 0.6, r = w * (0.3 + 0.35 * u);
      put(mist, i, v.set(Math.cos(a) * w * (0.8 + 0.5 * u), r * 0.7 - off.y, Math.sin(a) * w * (0.8 + 0.5 * u)), null, r, r, 0.55 * Math.sin(Math.PI * u) * pop, 3.5, 0.65);
    }
    sync(mist);
  };
  update(0);
  return { obj: g, update, w, h, dispose() { g.removeFromParent(); free(g); mark.material.dispose(); } };
}

// ── 손에 모으기 ── 둘레의 얼음 조각들이 돌며 빨려 들어 손바닥 앞의 결정이 모은 만큼 자라고, 김이 감돈다. grow(모은 정도 s, 시각 t)
export function makeIceCharge() {
  const g = new THREE.Group(), N = 6, ice = ices(N + 4), mist = mists(7), d = new THREE.Vector3();
  g.add(ice, mist);
  const barbs = swept(3, 0, 1, 1, 1);
  return { obj: g, grow(s, t) {
    const l = 0.09 + 0.12 * s, r = l * 0.23, a0 = t * 5;
    put(ice, 0, v.set(0, 0, -0.04), Z, r, l, 1, 0, 0.8); // 밑동이 손바닥 바로 앞 (주먹에 박히지 않게)
    barbs.forEach(([, dir], i) => put(ice, 1 + i, v.set(0, 0, l * 0.5 - 0.04), d.copy(dir).applyAxisAngle(Z, a0), r * 0.45, l * 0.55, 1, 0, 0.8));
    for (let i = 0; i < N; i++) {
      const u = (t * 1.5 + i / N) % 1, a = i * 2.4 + u * 5, far = (0.2 - 0.17 * u) * (0.7 + 0.3 * s), k = Math.sin(Math.PI * Math.min(1, u * 1.15));
      v.set(Math.cos(a) * far, Math.sin(a) * far, l * 0.45 + Math.sin(a * 1.7) * far * 0.5);
      put(ice, 4 + i, v, d.set(-v.x, -v.y, l * 0.45 - v.z).normalize(), 0.009 * k, 0.042 * k, 1, 0, 0.8); // 뾰족한 끝이 가운데를 본다
    }
    for (let i = 0; i < 7; i++) { // 김: 결정을 감고 돌며 밑으로 흘러내린다
      const u = (t * 0.9 + i / 7) % 1, a = i * 2.4 + t * 3, m = (0.028 + 0.03 * s) * (0.7 + 0.6 * u), o = r * 0.7 + m * 0.5;
      put(mist, i, v.set(Math.cos(a) * o, Math.sin(a) * o - 0.035 * u, l * (0.15 + 0.6 * ((i * 0.37) % 1))), null, m, m, 0.42 * Math.sin(Math.PI * u), 9, 0.6);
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

// 아이스스톰(ice-storm.js)과 텔레포트(warp-fx.js)가 같은 얼음·김·바닥 서리를 쓰려고 꺼내 가는 것
export const ICE_KIT = { ices, mists, put, sync, free, FLOOR, frostMat };

// 로딩 화면에서 셰이더를 미리 만들 견본 (main.js warmJobs): 처음 쏘는 순간 멈칫하지 않게
export function iceSamples() {
  const g = new THREE.Group();
  g.add(makeIceMissile(), makeFrostBits(v.set(0, 0, 0), 0, 0, 1).obj, new THREE.Mesh(FLOOR, frostMat()));
  return g;
}
