// 몸을 감싸고 도는 바람: 공격·이동 속도가 오르는 버프(쌍검사 신속 · 로그 쾌속·가속 가득 · 신속의 노래)가 켜진 동안 (main.js rogueStep)
// 바람결 하나 = 발치에서 태어나 몸을 휘감아 오르다 머리께에서 바깥으로 풀리며 사라지는 가는 띠. 태어날 때마다 자리·높이·굵기가 달라 쳇바퀴처럼 보이지 않는다
// 뒤로 돌아간 쪽은 몸에 가려 정말 감싸는 것처럼 보이고, 달리면 꼬리가 뒤로 쓸린다. 반 전체가 켜도 한 번에 그린다 (InstancedMesh 하나, 휘는 셈은 셰이더가)
import * as THREE from 'three';
import { ANIM } from '../../shared/world.js';

const EACH = 10, MAX = EACH * 32; // 사람마다 바람결 수 · 모두 합친 수
const SEG = 30; // 띠 한 줄의 마디
const BURST = 0.9; // 초: 켜지는 순간 크게 휘몰아치는 시간

function strip() {
  const g = new THREE.InstancedBufferGeometry(), p = [], idx = [];
  for (let i = 0; i <= SEG; i++) {
    p.push(i / SEG, -1, 0, i / SEG, 1, 0); // x: 꼬리 0 → 머리 1 · y: 띠의 양옆
    if (i < SEG) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setIndex(idx);
  for (const [name, n] of [['iAt', 3], ['iLife', 4], ['iMove', 2]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = 0;
  return g;
}
const material = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
  vertexShader: `
    attribute vec3 iAt;   // 발밑 자리
    attribute vec4 iLife; // 씨앗 · 나이(0 태어남 → 1 사라짐) · 짙기 · 휘몰아치는 정도(0~1)
    attribute vec2 iMove; // 달리는 빠르기 x, z (m/초)
    varying float vV; varying float vA;
    float h(float n) { return fract(sin(iLife.x * 91.7 + n * 37.3) * 4375.85); }
    vec3 path(float s) { // s: 0 발치에서 시작 → 1 다 풀림
      float a = 6.2832 * (h(1.0) + s * (1.25 + 0.45 * h(2.0)));
      float r = (0.64 + 0.16 * h(3.0)) * (1.0 + 0.4 * s * s * s) + 0.045 * sin(s * 9.0 + h(4.0) * 6.28);
      r *= 1.0 + 0.45 * iLife.w * s;
      float y = 0.12 + 0.85 * h(5.0) + s * (0.55 + 0.4 * h(6.0)) + 0.1 * sin(a + h(7.0) * 6.28); // 도는 면이 저마다 조금 기운다
      return vec3(sin(a) * r, y, cos(a) * r);
    }
    float along(float u) { // 띠의 u 자리가 지금 길의 어디쯤인지 (0 앞이나 1 뒤는 아직 없거나 이미 풀린 곳: 아래에서 투명하게)
      float len = 0.52 * (0.75 + 0.5 * h(8.0));
      return iLife.y * (1.0 + len) - len * (1.0 - u);
    }
    vec3 at(float u) {
      vec3 p = path(along(u));
      float old = (1.0 - u) * 0.1; // 꼬리일수록 먼저 지나간 바람: 달리면 그만큼 뒤에 남는다 (초)
      p.xz -= iMove.xy * old;
      return iAt + p;
    }
    void main() {
      float u = position.x, e = 0.012;
      vec4 a = viewMatrix * vec4(at(u), 1.0);
      vec3 b = (viewMatrix * vec4(at(min(1.0, u + e)), 1.0)).xyz, c = (viewMatrix * vec4(at(max(0.0, u - e)), 1.0)).xyz;
      vec3 side = cross(b - c, a.xyz); // 늘 보는 쪽으로 넓은 면을 돌린다
      float l = length(side);
      float turn = l / max(1e-6, length(b - c) * length(a.xyz)); // 0: 보는 쪽으로 곧장 뻗은 곳 (넓은 띠는 여기서 뾰족하게 접혀 보여 흐린다)
      side = l > 1e-6 ? side / l : vec3(0.0);
      float wide = step(0.62, h(9.0)), s = along(u); // 셋에 하나는 넓고 아주 옅은 바람, 나머지는 가늘고 또렷한 결
      float w = mix(0.025 + 0.018 * h(11.0), 0.095 + 0.05 * h(11.0), wide) * sin(3.14159 * pow(u, 1.35)); // 머리 쪽이 통통하고 꼬리가 길게 가늘어진다
      a.xyz += side * position.y * w;
      vV = position.y;
      vA = iLife.z * mix(0.95, 0.42, wide) * smoothstep(0.0, 0.16, s) * (1.0 - smoothstep(0.6, 0.97, s)) * smoothstep(0.0, 0.5, u) * (1.0 - smoothstep(0.86, 1.0, u)) * mix(1.0, smoothstep(0.3, 0.8, turn), wide);
      gl_Position = projectionMatrix * a;
    }`,
  fragmentShader: `
    varying float vV; varying float vA;
    void main() {
      float e = abs(vV);
      float a = vA * (1.0 - smoothstep(0.2, 1.0, e));
      vec3 c = mix(vec3(1.0), vec3(0.5, 0.74, 0.92), smoothstep(0.15, 0.85, e)); // 흰 속 + 옅은 하늘빛 가장자리: 눈 위에서도 결이 보인다
      if (a < 0.01) discard;
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
});
function windMesh() {
  const m = new THREE.Mesh(strip(), material());
  m.name = '감싸는 바람';
  m.frustumCulled = false;
  m.renderOrder = 12; // 캐릭터 눈(투명 그림)보다 나중에 (ice-storm.js 와 같은 까닭)
  m.raycast = () => {};
  m.userData.noOutline = true;
  return m;
}

let scene = null, mesh = null;
const on = new Map(); // 캐릭터 → { want 바라는 세기, k 지금 세기, burst 휘몰아치고 남은 초, strands 바람결마다 { t 나이, seed, life 사는 초, next 다음에 태어날 때까지 쉬는 몫 } (앞의 몇 가닥만 써도 태어나는 때가 고르게 흩어지게 0.618 씩 건너뛴다), x, z, vx, vz }
export function init(s) { scene = s; }
export const sample = () => { const m = windMesh(); m.geometry.instanceCount = 1; return m; }; // 셰이더 미리 준비용 견본 (main.js warmJobs)

// 매 장면: 이 캐릭터에게 부는 바람의 세기 (0 없음 · 0.6 옅은 바람 · 1 쾌속·신속)
export function wind(char, want) {
  const w = on.get(char);
  if (w) w.want = want;
  else if (want > 0) on.set(char, { want, k: 0, burst: 0, strands: Array.from({ length: EACH }, (_, i) => ({ t: -((i * 0.618) % 1) * 1.15, seed: Math.random(), life: 1.1, next: 0 })), x: NaN, z: NaN, vx: 0, vz: 0 });
}
// 버프가 켜지는 순간: 발치에서 한꺼번에 크게 휘몰아친다
export function gust(char) {
  wind(char, 1);
  const w = on.get(char);
  w.k = 1; w.burst = BURST;
  // 몇 가닥은 처음부터 어긋나게 둔다: 모두 함께 휘몰아치면 함께 사라져 그 뒤 몇 초 동안 바람이 끊겼다 이어졌다 한다
  w.strands.forEach((s, i) => { const big = i % 5 < 3; s.t = big ? -i * 0.05 : -0.25 - (i % 5 - 3) * 0.3 - i * 0.03; s.seed = Math.random(); s.life = big ? 0.62 : 1.1; s.next = big ? i / EACH : 0; });
}
export function update(dt) {
  if (!scene || (!on.size && !mesh?.visible)) return;
  if (!mesh) scene.add(mesh = windMesh());
  const { iAt, iLife, iMove } = mesh.geometry.attributes;
  let n = 0;
  for (const [char, w] of on) {
    w.k += Math.max(-dt / 0.5, Math.min(dt / 0.35, w.want - w.k));
    if ((w.want <= 0 && w.k <= 0) || !char.root.parent) { on.delete(char); continue; }
    w.burst = Math.max(0, w.burst - dt);
    const p = char.root.position;
    // 달리는 빠르기: 순간이동(문·부활)은 세지 않는다
    const dx = p.x - w.x, dz = p.z - w.z, near = dt > 0 && dx * dx + dz * dz < 4, ease = 1 - Math.exp(-dt * 9);
    w.vx += ((near ? dx / dt : 0) - w.vx) * ease; w.vz += ((near ? dz / dt : 0) - w.vz) * ease;
    w.x = p.x; w.z = p.z;
    const sp = Math.hypot(w.vx, w.vz), cut = sp > 7 ? 7 / sp : 1;
    const seen = char.root.visible && char.root.parent.visible && char.anim !== ANIM.FAINT;
    const a = w.k * (char.stealthA ?? 1);
    for (let i = 0; i < EACH; i++) {
      const s = w.strands[i];
      s.t += dt / s.life;
      if (s.t >= 1) { s.t = -(s.next || Math.random() * 0.3); s.next = 0; s.seed = Math.random(); s.life = (0.95 + 0.4 * Math.random()) / (1 + Math.min(sp, 6) * 0.05); } // 달리면 조금 더 빨리 돈다
      if (!seen || s.t <= 0 || n >= MAX) continue;
      const show = Math.min(1, Math.max(0, a * EACH - i)); // 옅은 바람은 가닥 수가 적다
      if (show <= 0) continue;
      iAt.setXYZ(n, p.x, p.y + (char.lift ?? 0), p.z); // lift: 동작으로 뛰어오른 높이
      iLife.setXYZW(n, s.seed, s.t, show * (0.7 + 0.2 * a), w.burst / BURST);
      iMove.setXY(n, w.vx * cut, w.vz * cut);
      n++;
    }
  }
  mesh.geometry.instanceCount = n;
  mesh.visible = n > 0;
  if (n) for (const b of [iAt, iLife, iMove]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; }
}
