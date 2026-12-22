// 나무 십자가 (힐러 1차 무기, 시안: cross-samples.js ③). 손에 드는 작은 십자가: 끝이 살짝 벌어진 통나무 십자 + 가운데 은은한 초록빛 구슬
// 도구 공간: 쥐는 곳이 원점, 손잡이→머리가 +Y, 십자 앞뒤 면이 ±Z, 가로대가 ±X
import * as THREE from 'three';

const PI = Math.PI;
const SIZE = 1.25; // 통째로 키우는 배수 (그대로면 주민 손에서 구슬이 안 보인다)
export const CY = 0.096, TOP = 0.066, ARM = 0.062;
const FOOT = -0.036; // 가로대 가운데 높이 · 거기서 꼭대기까지 · 가로대 반쪽 길이 · 밑동 (주먹 밑으로 조금만)
export const CROSS_TOP = (CY + TOP) * SIZE; // 쥐는 곳에서 꼭대기까지 (휘두른 자국·타격 자리)

// 모서리를 둥글린 십자 윤곽: 가운데 반폭 w → 끝 반폭 e 로 벌어진다
function crossShape(w, e, foot, r) {
  const pts = [
    [w, CY + w], [e, CY + TOP], [-e, CY + TOP], [-w, CY + w], [-ARM, CY + e], [-ARM, CY - e], [-w, CY - w],
    [-foot, FOOT], [foot, FOOT], [w, CY - w], [ARM, CY - e], [ARM, CY + e],
  ];
  const s = new THREE.Shape(), n = pts.length;
  pts.forEach((p, i) => {
    const cut = (q) => {
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), k = Math.min(r, L / 2) / L;
      return [p[0] + dx * k, p[1] + dy * k];
    };
    const a = cut(pts[(i + n - 1) % n]), b = cut(pts[(i + 1) % n]);
    if (i) s.lineTo(...a); else s.moveTo(...a);
    s.quadraticCurveTo(...p, ...b);
  });
  s.closePath();
  return s;
}

// 가운데가 밝고 가장자리로 사라지는 둥근 빛 무늬 (모두 함께 쓴다)
let glowTex = null;
export function glowMap() {
  if (glowTex) return glowTex;
  const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.min(1, Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2));
    d.set([255, 255, 255, 255 * (1 - THREE.MathUtils.smoothstep(r, 0, 1)) ** 1.2], (y * N + x) * 4);
  }
  glowTex = new THREE.DataTexture(d, N, N);
  glowTex.magFilter = glowTex.minFilter = THREE.LinearFilter;
  glowTex.needsUpdate = true;
  return glowTex;
}

export function woodCross() {
  const g = new THREE.Group();
  g.name = '나무십자가';
  g.scale.setScalar(SIZE);
  const add = (geo, material, name, z = 0, y = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.name = name;
    m.position.set(0, y, z);
    m.userData.outlineWidth = 0.003;
    g.add(m);
    return m;
  };
  const DEPTH = 0.02, B = 0.0035;
  const body = new THREE.ExtrudeGeometry(crossShape(0.009, 0.0135, 0.0125, 0.004), { depth: DEPTH - B * 2, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelOffset: -B, bevelSegments: 3, curveSegments: 10 });
  add(body.translate(0, 0, -DEPTH / 2 + B), new THREE.MeshStandardMaterial({ color: '#b98349', roughness: 0.8 }), '십자가').castShadow = true;
  const bead = new THREE.SphereGeometry(0.0115, 16, 12);
  const BEAD = new THREE.MeshStandardMaterial({ color: '#9be88f', roughness: 0.3, emissive: '#2f9a3c', emissiveIntensity: 0.5 });
  // 빛(PointLight)은 달지 않는다: 든 사람 수만큼 장면의 빛 수가 바뀌면 모두의 화면이 셰이더를 다시 만들며 멈춘다
  const HALO = new THREE.MeshBasicMaterial({ color: '#62dc5a', map: glowMap(), transparent: true, depthWrite: false });
  const plane = new THREE.PlaneGeometry(0.068, 0.068);
  for (const s of [1, -1]) {
    add(bead, BEAD, '초록구슬', 0.006 * s, CY);
    const h = add(plane, HALO, '빛무리', 0.0135 * s, CY);
    if (s < 0) h.rotation.y = PI;
    h.onBeforeRender = () => { HALO.opacity = 0.62 + Math.sin(performance.now() * 0.0018) * 0.2; }; // 숨 쉬듯 천천히
  }
  const hold = new THREE.Group(); // 도구 +Y 를 손의 +Z 로 (equipment.js grip 과 같음)
  hold.rotation.x = PI / 2;
  hold.add(g);
  return hold;
}
