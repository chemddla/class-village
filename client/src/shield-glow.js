// 보호막이 있는 동안 캐릭터를 둥글게 감싸는 얇은 막 (character.js 가 켜고 끈다)
// 캐릭터마다 그리기 1번 · 삼각형 720개. 가장자리만 하늘빛으로 빛나고 가운데는 거의 비쳐 캐릭터를 가리지 않는다
// 켜졌을 때만 붙이고 꺼지면 떼어 낸다 (평소에는 그리기가 늘지 않는다)
import * as THREE from 'three';

const R = [0.78, 0.98]; // 막의 가로·세로 반지름 (m)
const Y = 0.86; // 발밑에서 막 가운데까지 (m)
const GEO = new THREE.IcosahedronGeometry(1, 5);

const material = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(0x3fb8f5) } },
  vertexShader: `
    varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main() {
      vP = position;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalMatrix * position; // 공이라 자리가 곧 법선
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float uOn; uniform float uTime; uniform vec3 uColor;
    varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main() {
      vec3 n = normalize(vN);
      float f = 1.0 - clamp(dot(n, normalize(vV)), 0.0, 1.0); // 0 가운데 → 1 가장자리
      float rim = pow(f, 2.4) * (1.0 - 0.25 * smoothstep(0.92, 1.0, f));
      float band = exp(-pow((vP.y - (fract(uTime * 0.28) * 3.0 - 1.5)) * 7.0, 2.0)) * 0.16 * (0.35 + f); // 아래에서 위로 천천히 훑는 빛
      float shine = smoothstep(0.955, 0.985, dot(n, normalize(vec3(-0.5, 0.62, 0.6)))) * 0.4; // 비눗방울처럼 왼쪽 위에 맺힌 빛
      float a = (0.07 + rim * 0.95 + band + shine) * 0.55 * uOn; // 0.55: 전체 짙기
      gl_FragColor = vec4(mix(uColor, vec3(1.0), clamp(rim * 0.2 + shine, 0.0, 1.0)), a);
      #include <colorspace_fragment>
    }`,
});

export function createShieldGlow(root) {
  let ball = null, level = 0;
  return {
    // lift: 뛰어오른 높이 (막도 함께 올라간다)
    update(on, time, dt, lift = 0) {
      if (!on && !ball) return;
      level = Math.max(0, Math.min(1, level + (on ? dt / 0.25 : -dt / 0.2)));
      if (!on && level <= 0) { ball.removeFromParent(); ball.material.dispose(); ball = null; return; }
      if (!ball) {
        ball = new THREE.Mesh(GEO, material());
        ball.name = '보호막';
        ball.raycast = () => {};
        root.add(ball);
      }
      const k = on ? 1 - (1 - level) ** 3 * 0.45 : 1 + (1 - level) * 0.15; // 켜질 때는 안에서 부풀고, 꺼질 때는 살짝 터지듯 커지며 사라진다
      ball.scale.set(R[0] * k, R[1] * k, R[0] * k);
      ball.position.y = Y + lift;
      ball.material.uniforms.uOn.value = level * (0.92 + 0.08 * Math.sin(time * 3.2));
      ball.material.uniforms.uTime.value = time;
    },
  };
}
