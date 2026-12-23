// 불꽃 폭발 (화염술사 Lv 35, SKILLS.fireNova) 이펙트: 모으는 동안 불빛 고리가 발밑으로 빨려 들고 → 불구름이 부풀며 불줄기와 함께 사방으로 터진다
// 둘 다 { obj, update(dt) → 살아 있나 } 라 arrows.addBurst 에 넣으면 알아서 돌고 치워진다. 불티·먼지는 main.js 가 FX.burst 로 따로
import * as THREE from 'three';

const flat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
const RIM = new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2);
const BALL = new THREE.SphereGeometry(1, 20, 14);
// 부드러운 불: 가장자리로 갈수록 붉어지며 투명하게 녹고, 결이 바깥으로 흐른다. 결을 그 자리(세계)에서 뽑아 겹친 덩어리들이 이어져 보인다
// cool 0 → 1: 가운데부터 식어(노랑 → 검붉음) 걷힌다
const fireMat = (R) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { R: { value: R }, t: { value: 0 }, cool: { value: 0 } },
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
    uniform float R, t, cool; varying vec3 vW, vN, vV;
    float h(vec3 p) { return fract(sin(dot(p, vec3(41.3, 289.1, 97.7))) * 43758.5); }
    float n(vec3 p) {
      vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      vec2 e = vec2(0, 1);
      return mix(mix(mix(h(i), h(i + e.yxx), f.x), mix(h(i + e.xyx), h(i + e.yyx), f.x), f.y),
                 mix(mix(h(i + e.xxy), h(i + e.yxy), f.x), mix(h(i + e.xyy), h(i + e.yyy), f.x), f.y), f.z);
    }
    void main() {
      float far = length(vW) / R, face = abs(dot(normalize(vN), normalize(vV))); // 가운데에서 먼 정도 · 덩어리의 가장자리 0 → 한가운데 1
      vec3 p = vW * 1.6 - normalize(vW + 0.001) * t * 4.0;
      float k = n(p + 7.0) * 6.2832; p += 0.45 * vec3(cos(k), sin(k), sin(k + 2.0)); // 결을 뒤틀어 말리는 불길로
      float f = 0.62 * n(p) + 0.38 * n(p * 2.6);
      float heat = face * 0.5 + (f - 0.5) * 1.9 + 0.42 - far * 0.35 - cool * 0.95;
      float a = smoothstep(0.12 + cool * 0.3, 0.62 + cool * 0.3, face * 0.75 + (f - 0.5) * 0.9) * smoothstep(-0.12, 0.2, 0.5 * f + 0.5 * far - cool * 1.05 + 0.12) * (1.0 - smoothstep(0.72, 1.12, far)); // 바깥 끝은 옅게 흩어진다
      vec3 c = mix(vec3(0.22, 0.02, 0.008), vec3(0.8, 0.07, 0.01), smoothstep(-0.15, 0.25, heat));
      c = mix(c, vec3(1.0, 0.26, 0.018), smoothstep(0.2, 0.5, heat));
      c = mix(c, vec3(1.0, 0.56, 0.09), smoothstep(0.48, 0.8, heat));
      c = mix(c, vec3(1.0, 0.88, 0.5), smoothstep(0.8, 1.1, heat));
      gl_FragColor = vec4(c, a * 0.92);
      #include <colorspace_fragment>
    }`,
});
const free = (g) => g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); o.material?.dispose(); });

// 모으는 동안 (dur 초): 바깥에서 발밑으로 빨려 드는 불빛 고리 둘. alive 가 아니면 바로 그친다
export function makeNovaCharge(at, radius, dur, alive) {
  const g = new THREE.Group();
  g.position.copy(at).y += 0.05;
  const rings = [0, 0.5].map((ph) => { const m = new THREE.Mesh(RIM, flat('#ff9a3c', 0)); m.userData.ph = ph; g.add(m); return m; });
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
// [개수, 위로 든 각도, 뻗는 거리(둘레 radius 의 배수), 반지름 m, 뻗는 쪽으로 늘어난 배수]: 불구름 네 겹 · 바깥으로 내뿜는 길쭉한 불줄기 두 겹
const PUFFS = [[12, 0.1, 0.74, 0.88, 1], [9, 0.5, 0.56, 0.9, 1], [4, 1, 0.45, 0.9, 1], [4, 0.4, 0.26, 0.95, 1], [12, 0.12, 0.86, 0.36, 3.2], [8, 0.65, 0.74, 0.34, 3]];
const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
export function makeFireNova(at, radius) {
  const g = new THREE.Group();
  g.position.copy(at).y += 0.04;
  const puffs = PUFFS.flatMap(([n, up, far, r, long], row) => Array.from({ length: n }, (_, i) => {
    const a = ((i + row * 0.4 + Math.random() * 0.6) / n) * Math.PI * 2, e = up + (Math.random() - 0.5) * 0.3;
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    return { dir, q: new THREE.Quaternion().setFromUnitVectors(Z, dir), far: radius * far * (0.75 + Math.random() * 0.25), r: r * (0.75 + Math.random() * 0.5), long, ph: Math.random() * 6.28, late: Math.random() * 0.06 };
  }));
  const fire = new THREE.InstancedMesh(BALL, fireMat(radius), puffs.length), U = fire.material.uniforms;
  fire.frustumCulled = false;
  fire.renderOrder = 10; // 캐릭터 눈(투명 그림)보다 나중에: 안 그러면 눈이 불 위로 비친다
  g.add(fire);
  let t = 0;
  const ease = (x) => 1 - (1 - THREE.MathUtils.clamp(x, 0, 1)) ** 3;
  const update = (dt) => {
    t += dt;
    if (t >= BOOM) { free(g); return false; }
    U.t.value = t;
    U.cool.value = THREE.MathUtils.smoothstep(t, 0.08, BOOM);
    puffs.forEach((o, n) => {
      const out = ease((t - o.late) / 0.34), r = o.r * (0.3 + 0.8 * out + 0.5 * t) * (1 + 0.05 * Math.sin(t * 22 + o.ph));
      v.copy(o.dir).multiplyScalar(o.far * out).y += 0.6 * t;
      fire.setMatrixAt(n, m4.compose(v, o.q, s3.set(r, r, r * (1 + (o.long - 1) * out))));
    });
    fire.instanceMatrix.needsUpdate = true;
    return true;
  };
  update(0);
  return { obj: g, update };
}
