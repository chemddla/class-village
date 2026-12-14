// 쇠 덫 모델 (사냥꾼 덫 설치): 바닥 고리 · 가운데 발판 · 이빨 달린 반달 턱 둘 · 말뚝에 묶은 사슬
// R: 턱 반지름. userData.set(k): k 0 = 활짝 벌려 땅에 납작 · 1 = 두 턱이 위로 맞물려 닫힘
import * as THREE from 'three';

const IRON = () => new THREE.MeshStandardMaterial({ color: '#6d7179', roughness: 0.45, metalness: 0.55 });
const RUST = () => new THREE.MeshStandardMaterial({ color: '#8a5a3a', roughness: 0.8, metalness: 0.2 });
const WOOD = () => new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.9 });

export function makeTrap(R = 0.3) {
  const g = new THREE.Group();
  g.name = '덫';
  const iron = IRON();
  const tube = R * 0.07;
  const add = (geo, m, parent = g) => { const o = new THREE.Mesh(geo, m); parent.add(o); return o; };
  // 바닥 고리와 발판
  add(new THREE.TorusGeometry(R, tube, 6, 24).rotateX(Math.PI / 2), iron).position.y = tube;
  add(new THREE.CylinderGeometry(R * 0.32, R * 0.32, tube * 0.8, 14), RUST()).position.y = tube * 0.6;
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(R * 0.68, tube * 0.8, tube * 1.4), iron).position.set(s * R * 0.66, tube * 0.6, 0); // 발판을 받친 쇠살
  // 턱 둘: x 축을 따라 경첩. 반달(윗반원)에 안쪽을 향한 이빨
  const jaws = [1, -1].map((s) => {
    const j = new THREE.Group();
    j.position.y = tube;
    g.add(j);
    add(new THREE.TorusGeometry(R, tube * 0.9, 6, 20, Math.PI), iron, j).position.z = s * tube * 0.6;
    for (let i = 1; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      const t = add(new THREE.ConeGeometry(tube * 0.9, R * 0.22, 4), iron, j);
      t.position.set(Math.cos(a) * (R - R * 0.1), Math.sin(a) * (R - R * 0.1), s * tube * 0.6);
      t.rotation.z = a + Math.PI / 2; // 가운데를 향해
    }
    return { j, s };
  });
  // 사슬과 말뚝 (옆으로)
  for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(R * 0.09, tube * 0.45, 5, 10), iron).position.set(R + R * 0.12 + i * R * 0.15, tube, 0);
  add(new THREE.CylinderGeometry(R * 0.06, R * 0.03, R * 0.5, 6), WOOD()).position.set(R * 1.62, R * 0.16, 0);
  g.userData.set = (k) => { for (const { j, s } of jaws) j.rotation.x = s * (Math.PI / 2) * (1 - k); };
  g.userData.set(0);
  return g;
}
