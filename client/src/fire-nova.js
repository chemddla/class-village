// 화염술사의 불길 (불꽃 폭발 · 플레임볼 · 일반 공격). 불꽃 폭발 (Lv 35, SKILLS.fireNova): 모으는 동안 불빛 고리가 발밑으로 빨려 들고 → 불구름이 부풀며 불줄기와 함께 사방으로 터진다
// 둘 다 { obj, update(dt) → 살아 있나 } 라 arrows.addBurst 에 넣으면 알아서 돌고 치워진다. 먼지는 main.js 가 FX.burst 로 따로
import * as THREE from 'three';

const flat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
const RIM = new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2);
const BALL = new THREE.SphereGeometry(1, 16, 10);
// 불 결: 8칸마다 되풀이되는 부드러운 얼룩을 32³ 그림에 한 번만 구워 둔다 (넓게 겹쳐 그려서, 점마다 계산하면 느린 기기에서 끊긴다)
export const GRAIN = (() => {
  const C = 8, N = 32, cell = Float32Array.from({ length: C ** 3 }, Math.random), out = new Uint8Array(N ** 3);
  const at = (x, y, z) => cell[(x % C) + (y % C) * C + (z % C) * C * C], mix = THREE.MathUtils.lerp;
  const axis = Array.from({ length: N }, (_, i) => { const p = ((i + 0.5) / N) * C, a = Math.floor(p); return [a, THREE.MathUtils.smoothstep(p - a, 0, 1)]; });
  let o = 0;
  for (const [z, w] of axis) for (const [y, v] of axis) for (const [x, u] of axis) {
    const row = (yy, zz) => mix(at(x, yy, zz), at(x + 1, yy, zz), u);
    out[o++] = 255 * mix(mix(row(y, z), row(y + 1, z), v), mix(row(y, z + 1), row(y + 1, z + 1), v), w);
  }
  const t = new THREE.Data3DTexture(out, N, N, N);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
})();
// 부드러운 불: 가장자리로 갈수록 붉어지며 투명하게 녹고, 결이 바깥으로 흐른다. 결을 그 자리(세계)에서 뽑아 겹친 덩어리들이 이어져 보인다
// cool 0 → 1: 가운데부터 식어(노랑 → 검붉음) 걷힌다
const fireMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { grain: { value: GRAIN }, R: { value: 1 }, t: { value: 0 }, cool: { value: 0 }, low: { value: 0 }, freq: { value: 1.6 }, wind: { value: new THREE.Vector4(0, 0, 0, 4) } }, // freq 결의 촘촘함 · wind 결이 흐르는 쪽 (xyz) 과 바깥으로 퍼지는 빠르기 (w)
  vertexShader: `
    varying vec3 vW, vN, vV;
    void main() {
      vec3 transformed = position, nn = normal;
      #include <project_vertex>
      vec4 w = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        w = instanceMatrix * w;
        nn = mat3(instanceMatrix) * (nn / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
      #endif
      vW = w.xyz; vN = normalMatrix * nn; vV = -mvPosition.xyz;
    }`,
  fragmentShader: `
    uniform highp sampler3D grain; uniform float R, t, cool, freq, low; uniform vec4 wind; varying vec3 vW, vN, vV;
    float n(vec3 p) { return texture(grain, p / 8.0).r; }
    void main() {
      float far = length(vW) / R, face = abs(dot(normalize(vN), normalize(vV))); // 가운데에서 먼 정도 · 덩어리의 가장자리 0 → 한가운데 1
      vec3 p = vW * freq - (normalize(vW + 0.001) * wind.w + wind.xyz) * t;
      float k = n(p + 7.0) * 6.2832; p += 0.45 * vec3(cos(k), sin(k), sin(k + 2.0)); // 결을 뒤틀어 말리는 불길로
      float f = 0.62 * n(p) + 0.38 * n(p * 2.6);
      float heat = face * 0.5 + (f - 0.5) * 1.9 + 0.42 - far * 0.35 - cool * 0.95;
      float a = smoothstep(0.12 + cool * 0.3, 0.62 + cool * 0.3, face * 0.75 + (f - 0.5) * 0.9) * smoothstep(-0.12, 0.2, 0.5 * f + 0.5 * far - cool * 1.05 + 0.12) * (1.0 - smoothstep(0.72, 1.12, far)); // 바깥 끝은 옅게 흩어진다
      vec3 c = mix(vec3(0.22, 0.02, 0.008), vec3(0.8, 0.07, 0.01), smoothstep(-0.15, 0.25, heat));
      c = mix(c, vec3(1.0, 0.26, 0.018), smoothstep(0.2, 0.5, heat));
      c = mix(c, vec3(1.0, 0.56, 0.09), smoothstep(0.48, 0.8, heat));
      c = mix(c, vec3(1.0, 0.88, 0.5), smoothstep(0.8, 1.1, heat));
      gl_FragColor = vec4(c, a * 0.92 * smoothstep(low, low + 0.45, vW.y)); // 땅(low)에 닿는 곳은 옅게: 땅에 잘린 선이 안 보인다
      #include <colorspace_fragment>
    }`,
});
const free = (g) => g.traverse((o) => { if (o.isInstancedMesh) { o.dispose(); spare.push(o.material); } else o.material?.dispose(); });
const spare = []; // 다 쓴 불 재질: 버리면 셰이더를 쓸 때마다 다시 준비하느라 터지는 순간 멈칫해서, 두었다가 다시 쓴다
function fireMesh(n) {
  const m = new THREE.InstancedMesh(BALL, spare.pop() ?? fireMat(), n), U = m.material.uniforms;
  U.freq.value = 1.6; U.wind.value.set(0, 0, 0, 4); U.cool.value = 0; U.low.value = -99;
  m.frustumCulled = false;
  m.renderOrder = 10; // 캐릭터 눈(투명 그림)보다 나중에: 안 그러면 눈이 불 위로 비친다
  return m;
}

// 모으는 동안 (dur 초): 바깥에서 발밑으로 빨려 드는 불빛 고리 둘. alive 가 아니면 바로 그친다
export function makeNovaCharge(at, radius, dur, alive) {
  const g = new THREE.Group();
  g.position.copy(at).y += 0.05;
  const rings = [0, 0.5].map((ph) => { const m = new THREE.Mesh(RIM, flat('#ff9a3c', 0)); m.userData.ph = ph; g.add(m); return m; });
  const warm = fireMesh(1);
  warm.setMatrixAt(0, m4.makeScale(0, 0, 0));
  g.add(warm); // 크기 0 이라 안 보인다: 처음 쓸 때 셰이더 준비를 터지기 전에 미리 끝낸다
  let t = 0;
  return {
    obj: g,
    update(dt) {
      t += dt;
      for (const m of rings) {
        const u = (t * 1.9 + m.userData.ph) % 1;
        m.scale.setScalar(Math.max(0.02, radius * (1 - u) ** 1.3));
        m.material.opacity = 0.75 * Math.sin(Math.PI * u) ** 1.5;
      }
      if (t < dur && alive()) return true;
      free(g);
      return false;
    },
  };
}

const BOOM = 0.75; // 초: 불이 다 사그라드는 때
// [개수, 위로 든 각도, 뻗는 거리(둘레 radius 의 배수), 반지름 m, 뻗는 쪽으로 늘어난 배수]. 각도가 null 이면 공 겉면에 고루
const NOVA = [[9, 0.1, 0.6, 0.85, 1.2], [5, 0.5, 0.42, 0.88, 1.1], [2, 1, 0.3, 0.9, 1], [13, 0.1, 0.97, 0.5, 3], [7, 0.5, 0.85, 0.46, 2.8]]; // 불꽃 폭발: 낮은 불구름을 뚫고 사방으로 내뿜는 불줄기
const BALLOON = [[1, null, 0, 1.9, 1], [18, null, 0.46, 1.15, 1]]; // 플레임볼: 한가운데 큰 불덩이 + 겉에서 부글거리는 불구름 → 둥글게 부풀어 터진다
const POP = [[1, null, 0, 1.4, 1], [8, null, 0.33, 0.95, 1]]; // 일반 공격: 같은 모양을 작고 짧게, 덩어리도 적게 (자주 쏘니 몬스터를 덜 가리게)
let burning = 0; // 지금 타고 있는 큰 폭발 수
const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Q0 = new THREE.Quaternion();
// light: 0 보통 · 1 · 2 로 갈수록 가볍게. 가벼운 모드이거나 이미 타고 있는 폭발이 있으면 덩어리를 1/2 · 1/3 만, 대신 조금 크게 그린다 (겹쳐 터지면 어차피 꽉 차 보인다)
export const makeBlazeBurst = (at, radius, light) => makeFireNova(at, radius, light, BALLOON);
export const makeFirePop = (at, radius) => makeFireNova(at, radius, 0, POP);
export function makeFireNova(at, radius, light = 0, shape = NOVA) {
  const thin = Math.min(3, 1 + burning + light);
  const big = shape === POP ? 0 : 1, pace = BOOM / Math.min(BOOM, 0.35 + 0.1 * radius); // 작은 폭발일수록 빨리 끝난다
  burning += big;
  const g = new THREE.Group();
  g.position.copy(at).y += 0.04;
  const ball = shape !== NOVA, wild = ball ? 0.35 : 1; // wild 들쭉날쭉한 정도: 구체는 고르게 부풀어야 둥글다
  const puffs = shape.flatMap(([all, up, far, r, long], row) => { const n = Math.ceil(all / thin); return Array.from({ length: n }, (_, i) => {
    const a = up === null ? i * 2.4 : ((i + row * 0.4 + Math.random() * 0.6) / n) * Math.PI * 2, e = up === null ? Math.asin(1 - (2 * i + 1) / n) : up + (Math.random() - 0.5) * 0.3;
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    return { dir, q: new THREE.Quaternion().setFromUnitVectors(Z, dir), far: radius * far * (1 - Math.random() * 0.25 * wild), r: r * (radius / 4) * (0.85 + 0.15 * thin) * (1 + (Math.random() - 0.5) * 0.5 * wild), long, ph: Math.random() * 6.28, late: Math.random() * 0.06 * wild };
  }); });
  const fire = fireMesh(puffs.length), U = fire.material.uniforms;
  U.R.value = radius;
  U.low.value = ball ? -1 : -0.15; // 볼은 땅에서 1m 쯤 위에서 터진다
  U.freq.value = 1.6 * (4 / radius) ** 0.7; // 작은 폭발은 결도 잘게
  if (ball) U.wind.value.set(0, 5, 0, 0.8); // 결이 위로 끓어오른다
  g.add(fire);
  let t = 0;
  const ease = (x) => 1 - (1 - THREE.MathUtils.clamp(x, 0, 1)) ** 3;
  const update = (dt) => {
    t += dt * pace;
    if (t >= BOOM) { burning -= big; free(g); return false; }
    U.t.value = t;
    U.cool.value = THREE.MathUtils.smoothstep(t, 0.08, BOOM);
    puffs.forEach((o, n) => {
      const out = ease((t - o.late) / 0.34), r = o.r * (0.3 + 0.8 * out + 0.5 * t) * (1 + 0.05 * Math.sin(t * 22 + o.ph));
      v.copy(o.dir).multiplyScalar(o.far * (out + (ball ? 0.55 * THREE.MathUtils.smoothstep(t, 0.16, 0.6) : 0))).y += 0.6 * t;
      fire.setMatrixAt(n, m4.compose(v, o.q, s3.set(r, r, r * (1 + (o.long - 1) * out))));
    });
    fire.instanceMatrix.needsUpdate = true;
    return true;
  };
  update(0);
  return { obj: g, update };
}

// 플레임볼 구체: 이글거리는 머리 뒤로 불덩이들이 줄지어 떨어져 나가며 가늘어지는 불꼬리 (+Z 가 날아가는 쪽, 크기는 fireball-mesh.js 구체와 같다)
// 모일 때(villager/equipment.js)와 날아갈 때(arrows.js) 함께 쓴다. 일렁임은 userData.animate
// tail 꼬리 불덩이 수 · freq 결의 촘촘함 (작게 그릴수록 줄인다)
export function makeBlaze(tail = 11, freq = 4.2) {
  const g = new THREE.Group(), fire = fireMesh(tail + 2), U = fire.material.uniforms;
  U.R.value = 1.15; U.freq.value = freq; U.wind.value.set(0, 0, -11, 0); // 2.6배로 날아가면 폭발과 같은 굵기의 결. 결은 꼬리 쪽으로만 흐른다
  g.add(fire);
  g.userData.animate = (t) => {
    U.t.value = t;
    for (let i = 0; i < tail; i++) {
      const u = (t * 2.4 + i / tail) % 1, a = i * 2.4 + t * 5, r = 0.19 * (1 - u) ** 0.75 + 0.015; // u 0 머리에서 떨어짐 → 1 꼬리 끝
      fire.setMatrixAt(i, m4.compose(v.set(Math.cos(a) * 0.09 * (1 - u), Math.sin(a) * 0.09 * (1 - u), -0.92 * u), Q0, s3.set(r, r, r * (1 + 1.3 * u))));
    }
    fire.setMatrixAt(tail, m4.compose(v.set(0, 0, 0), Q0, s3.setScalar(0.2 * (1 + 0.06 * Math.sin(t * 37)))));
    fire.setMatrixAt(tail + 1, m4.compose(v.set(0, 0, 0.03), Q0, s3.setScalar(0.13)));
    fire.instanceMatrix.needsUpdate = true;
  };
  g.userData.dispose = () => free(g);
  g.userData.animate(0);
  return g;
}
// 쏜 뒤 커지기: 지팡이 끝에 모인 크기에서 size 배까지. 불꼬리는 날아간 만큼만 늘어난다 (쏜 사람 손과 몸을 뚫지 않게)
export function growBlaze(mesh, size, age, flown) {
  const k = Math.min(1, 0.42 + age * 2);
  mesh.scale.set(k, k, Math.min(k, 0.2 + flown / size)).multiplyScalar(size);
}

// 텔레포트(warp-fx.js)가 같은 불길을 쓰려고 꺼내 가는 것
export const FIRE_KIT = { fireMesh, free };

// 맞은 자리의 불티: 작고 둥근 불빛이 (dx, dz) 쪽으로 튀었다가 하늘거리며 떠올라 노랑 → 주황 → 빨강으로 깜빡이며 꺼진다. 움직임은 셰이더가 한다
const EMBER_LIFE = 0.9;
const EMBER = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: 400 } },
  vertexShader: `
    attribute vec4 fly; uniform float t, px; varying float vK; // fly: 튀는 빠르기 · 저마다 다른 값 0~1
    void main() {
      vK = t / (0.45 + 0.45 * fly.w); // 0 태어남 → 1 꺼짐
      vec3 p = position + fly.xyz * (1.0 - exp(-5.0 * t)) / 5.0 + vec3(sin(t * 11.0 + fly.w * 40.0) * 0.12 * t, 0.7 * t, cos(t * 9.0 + fly.w * 70.0) * 0.12 * t);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float s = (0.08 + 0.1 * fract(fly.w * 7.3)) * (1.0 - vK * vK) * (0.8 + 0.2 * sin(t * 45.0 + fly.w * 90.0));
      gl_PointSize = vK < 1.0 ? max(2.0, s * px * projectionMatrix[1][1] / gl_Position.w) : 0.0;
    }`,
  fragmentShader: `
    varying float vK;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      if (d > 1.0 || vK > 1.0) discard;
      vec3 c = mix(mix(vec3(1.0, 0.75, 0.2), vec3(1.0, 0.25, 0.02), smoothstep(0.1, 0.6, vK)), vec3(0.6, 0.04, 0.01), smoothstep(0.6, 1.0, vK));
      gl_FragColor = vec4(mix(c, vec3(1.0, 0.95, 0.7), (1.0 - smoothstep(0.0, 0.5, d)) * (1.0 - vK)), 1.0 - smoothstep(0.45, 1.0, d));
      #include <colorspace_fragment>
    }`,
});
export function makeEmbers(at, dx = 0, dz = 0, n = 16) {
  const pos = new Float32Array(n * 3), fly = new Float32Array(n * 4), d = Math.hypot(dx, dz) || 1;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, out = 1 + Math.random() * 2.4;
    pos.set([0, 1, 2].map(() => Math.random() * 0.3 - 0.15), i * 3);
    fly.set([Math.cos(a) * out + (dx / d) * 1.6, 1 + Math.random() * 3.2, Math.sin(a) * out + (dz / d) * 1.6, Math.random()], i * 4);
  }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('fly', new THREE.BufferAttribute(fly, 4));
  const obj = new THREE.Points(geo, EMBER);
  obj.position.copy(at);
  obj.frustumCulled = false;
  obj.renderOrder = 11; // 불구름 위로
  let t = 0;
  obj.onBeforeRender = (r) => { EMBER.uniforms.t.value = t; EMBER.uniforms.px.value = r.domElement.height / 2; EMBER.uniformsNeedUpdate = true; };
  return { obj, update(dt) { t += dt; if (t < EMBER_LIFE) return true; geo.dispose(); return false; } };
}
