// 야성 해방 (SKILLS.dogCall): 사냥개와 사냥매를 감싸고 일렁이는 붉은 기운. 짐승 바로 뒤에 카메라를 보는 판을 하나 두고, 판 안에서 불길 모양이 위로 흐른다
// 끝나기 3초 전부터 깜빡이며 옅어진다. 친구 짐승에게도 보인다
import * as THREE from 'three';
import { FX } from './fx.js';

const FADE = 3; // 깜빡이며 옅어지는 마지막 초
const VERT = 'varying vec2 u; varying float wy; void main() { u = uv * 2.0 - 1.0; wy = (modelMatrix * vec4(position, 1.0)).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `varying vec2 u; varying float wy; uniform float t, a, floor0;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = u; p.y += 0.18;
  float up = clamp(p.y * 0.5 + 0.5, 0.0, 1.0);
  float w = n(vec2(p.x * 3.2, p.y * 2.2 - t * 2.6)) * 0.62 + n(vec2(p.x * 6.5 + 9.0, p.y * 4.5 - t * 4.4)) * 0.38;
  p.x += (w - 0.5) * 0.5 * up; // 위로 갈수록 흔들린다
  float d = length(vec2(p.x * 1.18, p.y > 0.0 ? p.y * 0.86 : p.y * 1.45));
  float k = smoothstep(0.98, 0.30, d + (w - 0.42) * (0.35 + 0.75 * up));
  vec3 c = mix(vec3(0.86, 0.05, 0.03), vec3(1.0, 0.45, 0.13), smoothstep(0.45, 1.0, k));
  gl_FragColor = vec4(c, k * a * smoothstep(0.0, 0.3, wy - floor0)); // 땅에 닿는 곳은 옅게 (판이 땅에 일자로 잘려 보이지 않게)
}`;
const PLANE = new THREE.PlaneGeometry(2, 2);
const off = new THREE.Vector3();

export function createPetAuras(scene) {
  const all = new Map(); // key → { m, puff }
  // list: [{ key, pos 짐승 가운데(세상 자리), size 반지름(m), left 남은 초, floor 땅 높이(땅에 선 짐승만) }]
  return (list, dt) => {
    for (const [k, o] of all) if (!list.some((p) => p.key === k)) { scene.remove(o.m); o.m.material.dispose(); all.delete(k); }
    for (const p of list) {
      let o = all.get(p.key);
      if (!o) {
        o = { m: new THREE.Mesh(PLANE, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { t: { value: Math.random() * 9 }, a: { value: 0 }, floor0: { value: -99 } }, transparent: true, depthWrite: false })), puff: 0 };
        o.m.renderOrder = 1;
        scene.add(o.m);
        all.set(p.key, o);
      }
      const U = o.m.material.uniforms, end = Math.min(1, p.left / FADE);
      U.t.value += dt;
      U.floor0.value = p.floor ?? -99;
      const goal = 0.72 * (end < 1 ? (0.35 + 0.65 * end) * (0.55 + 0.45 * Math.sin(U.t.value * 17)) : 1);
      U.a.value += (goal - U.a.value) * Math.min(1, dt * 12);
      o.m.scale.setScalar(p.size);
      if (FX.cam) {
        o.m.quaternion.copy(FX.cam.quaternion);
        off.copy(p.pos).sub(FX.cam.position).normalize().multiplyScalar(p.size * (p.floor === undefined ? 1.4 : 0.45)); // 짐승보다 조금 뒤에 두어 몸을 가리지 않게. 나는 짐승(매)은 편 날개가 뚫고 나오지 않게 날개 길이만큼 더 뒤로
      }
      o.m.position.copy(p.pos).add(off);
      if ((o.puff -= dt) <= 0) { o.puff = 0.16; FX.burst('warp_fire', 1, p.pos.x, p.pos.y - p.size * 0.2, p.pos.z, { power: 0.45 }); } // 피어오르는 불티
    }
  };
}
