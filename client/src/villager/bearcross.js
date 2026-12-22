// 곰발톱 십자가 (힐러 Lv20 무기): 나무 십자가의 세 끝에 곰털을 두르고 애기곰의 발톱을 끼운다. 손잡이와 초록 구슬은 나무 십자가 그대로
// g: 나무 십자가 모델 안쪽 묶음(woodcross.js, 쥐는 곳이 원점 · 머리가 +Y) · color: 곰 무기 공통 색 (equipment.js BEAR_COLOR: stone 털 · edge 발톱)
import * as THREE from 'three';
import { CY, TOP, ARM } from './woodcross.js';

const PI = Math.PI;

// 한쪽 끝 장식을 +Y 로 뻗은 모양으로 만든다 (원점 = 통나무 끝). bend: 발톱 끝이 옆(+X)으로 휘는 정도
function clawGeo(len, r, bend) {
  const N = 9, pts = Array.from({ length: N + 1 }, (_, i) => new THREE.Vector3(bend * (i / N) ** 2, len * (i / N), 0));
  const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, N, 1, 12, false);
  const p = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    curve.getPointAt(i / N, c);
    const k = r * Math.sqrt(Math.max(0.0004, 1 - (i / N) ** 1.7)); // 밑은 통통하고 끝은 둥글게 모인다
    for (let j = 0; j <= 12; j++) {
      const at = i * 13 + j;
      v.fromBufferAttribute(p, at).sub(c).multiplyScalar(k);
      v.z *= 0.8; // 앞뒤로 조금 납작하게
      p.setXYZ(at, c.x + v.x, c.y + v.y, c.z + v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// 털 토시: 위아래 가장자리가 뾰족뾰족한 두툼한 띠
function furGeo(rx, rz, h) {
  const SEG = 36, ROW = 8, geo = new THREE.CylinderGeometry(1, 1, 1, SEG, ROW, true), p = geo.attributes.position;
  for (let row = 0; row <= ROW; row++) for (let s = 0; s <= SEG; s++) {
    const i = row * (SEG + 1) + s, u = row / ROW * 2 - 1, a = (s % SEG) / SEG * PI * 2; // u: 위 -1 → 아래 +1
    const tuft = Math.abs(((s / SEG) * 9) % 1 - 0.5) * 2; // 아홉 갈래
    const shut = THREE.MathUtils.smoothstep(-u, 0.45, 1) * 0.4; // 발톱 쪽 끝은 오므려 속이 비어 보이지 않게
    const fat = 0.8 + 0.2 * Math.sqrt(1 - u * u) + tuft * 0.05 - shut;
    p.setXYZ(i, Math.sin(a) * rx * fat, -u * h / 2 * (1 + (u > 0 ? 0.5 : 0.22) * tuft * Math.abs(u)), Math.cos(a) * rz * fat);
  }
  geo.computeVertexNormals();
  return geo;
}

export function bearCross(g, color) {
  const FUR = new THREE.MeshStandardMaterial({ color: color.stone, roughness: 0.95, side: THREE.DoubleSide });
  const CLAW = new THREE.MeshStandardMaterial({ color: color.edge, roughness: 0.5 });
  const put = (geo, material, parent, name, y) => {
    const m = new THREE.Mesh(geo, material);
    m.name = name;
    m.castShadow = true;
    m.position.y = y;
    m.userData.outlineWidth = 0.003;
    parent.add(m);
  };
  // [자리, 도는 각도, 발톱 길이, 휨]: 위 발톱은 곧고 길게, 양옆 발톱은 위로 살짝 휜다
  for (const [x, y, turn, len, bend] of [[0, CY + TOP, 0, 0.042, 0], [ARM, CY, -PI / 2, 0.037, -0.018], [-ARM, CY, PI / 2, 0.037, 0.018]]) {
    const end = new THREE.Group();
    end.position.set(x, y, 0);
    end.rotation.z = turn;
    put(clawGeo(len, 0.0132, bend), CLAW, end, '곰발톱', -0.004);
    put(furGeo(0.0195, 0.0155, 0.021), FUR, end, '곰털', -0.005);
    g.add(end);
  }
}
