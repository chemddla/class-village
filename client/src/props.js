// 지형지물 모양 (들판·마을이 함께 씀): 쓰러진 통나무·그루터기·건초더미·돌탑·버섯 무리·바위 언덕 · 풀숲 심기 (plantBushes)
// o: { kind, x, z, s, rot } (shared/world.js 가 정한 자리). 부딪힘 모양(propCirclesOf)과 맞춘다
import * as THREE from 'three';
import { outcropStones } from '../../shared/world.js';
import { paint, swayToon, addOutline, instancedCells } from './materials.js';
import { stumpGeometry, bushCanopy, BUSH_GREEN, grained } from './trees.js';

const ni = (g) => (g.index ? g.toNonIndexed() : g);

// 각진 돌 하나: 면이 큰 20면체의 꼭짓점을 자리마다 조금씩 밀어 깎은 돌처럼 (면마다 법선이 따로라 면이 또렷하게 꺾인다).
// top: 이 높이(반지름 비율)보다 위는 눌러 평평하게 (없으면 그대로). seed: 돌마다 다른 모양
export function stoneGeometry(r, seed = 0, top = 0.55) {
  const g = new THREE.IcosahedronGeometry(r, 0);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // 같은 자리 꼭짓점은 같은 만큼 밀어야 면이 갈라지지 않는다: 자리로 정한 값
    const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + seed * 3.17) * 43758.5453;
    v.multiplyScalar(0.82 + (h - Math.floor(h)) * 0.32);
    if (top && v.y > r * top) v.y = r * top + (v.y - r * top) * 0.35;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
// 면마다 밝기를 조금씩 다르게 (이미 칠한 꼭짓점 색에 곱함): 위를 보는 면은 밝게, 옆·아래는 어둡게 + 면마다 조금씩 섞음.
// 툰 그림자만으로는 면이 잘 안 갈려서, 깎인 면이 하나하나 보이게 한다. 삼각형마다 꼭짓점이 따로인 도형에만
export function shadeFacets(geo, seed = 0) {
  const col = geo.attributes.color;
  const nor = geo.attributes.normal;
  for (let f = 0; f + 2 < col.count; f += 3) {
    const up = (nor.getY(f) + nor.getY(f + 1) + nor.getY(f + 2)) / 3;
    const h = Math.sin(f * 12.9898 + seed * 7.1) * 43758.5453;
    const k = 0.9 + up * 0.12 + (h - Math.floor(h) - 0.5) * 0.14;
    for (let j = f; j < f + 3; j++) col.setXYZ(j, col.getX(j) * k, col.getY(j) * k, col.getZ(j) * k);
  }
  return geo;
}

// 풀숲 심기: list = [{ x, z, s, rot }] (kind 'bush' 인 지형지물). 잎가지 판은 셰이더가 포기마다 카메라 쪽으로 펼치므로 다른 소품과 한 덩어리로 굽지 않고 여러 개를 한 번에 그린다
// dark: 잎 밝기 (깊은 숲은 짙게) · cell · near · line: instancedCells 와 같음
let bushLods = null, bushMat = null; // 모든 맵이 같은 모양·재질을 함께 쓴다
export function bushMesh(n, stage = 0) { // n 포기 (자리·색은 부르는 곳이 놓는다). stage: 거리별 모양 (0 가까이), 아주 작게 심을 때는 1
  bushLods ??= [0, 1, 2].map((k) => bushCanopy(k));
  bushMat ??= grained(swayToon(0xffffff, { vertexColors: true }), 'leaf');
  return addOutline(new THREE.InstancedMesh(bushLods[stage], bushMat, n), 0.02, { sway: true });
}
export function plantBushes(group, list, { dark = 1, cell, near = 14, line = 10 } = {}) {
  if (!list.length) return;
  bushMesh(0); // 모양 준비
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const f = (v) => v - Math.floor(v);
  instancedCells(group, list, (n) => bushMesh(n), (mesh, j, i) => {
    const o = list[i], a = f(o.x * 0.731 + o.z * 0.317), b = f(o.x * 0.419 - o.z * 0.853); // 자리로 정해 모두의 화면에서 같다
    mesh.setMatrixAt(j, m.compose(p.set(o.x, 0, o.z), q.setFromAxisAngle(Y, o.rot), s.set(o.s, o.s * (0.88 + b * 0.26), o.s))); // 포기마다 키와
    mesh.setColorAt(j, c.set(BUSH_GREEN).offsetHSL((a - 0.5) * 0.028, 0, (b - 0.5) * 0.04).multiplyScalar(dark)); // 풀빛이 조금씩 다르다
  }, { tall: 3, lo: bushLods.slice(1), near, line, cell });
}

// 종류 → 자리 잡기 전 조각들: 같은 종류는 모양이 같으니 한 번만 만들고 베껴 쓴다 (소품 수백 개를 하나하나 새로 빚느라 들어올 때 느렸다)
const kindParts = new Map();
// o.far: 멀리 있는 칸에 쓸 거친 모양 (버섯만 있다: 깊은 숲에 천 개가 넘는다)
export function propParts(o) {
  const at = (g) => g.rotateY(o.rot).scale(o.s, o.s, o.s).translate(o.x, 0, o.z);
  const { far } = o, key = far ? `${o.kind}:far` : o.kind;
  let local = kindParts.get(key);
  const fresh = !local;
  if (fresh) kindParts.set(key, (local = []));
  const p = (g, col) => local.push(paint(ni(g), col));
  if (fresh) switch (o.kind) {
    case 'log': // 쓰러진 통나무: 옆으로 누운 줄기 + 밝은 나이테 마구리 + 이끼 한 줌
      p(new THREE.CylinderGeometry(0.28, 0.3, 2.2, 10).rotateZ(Math.PI / 2).translate(0, 0.27, 0), 0x9a6a45);
      for (const k of [-1, 1]) p(new THREE.CircleGeometry(0.26, 10).rotateY(k * Math.PI / 2).translate(k * 1.105, 0.27, 0), 0xe8c48a);
      p(new THREE.SphereGeometry(0.22, 8, 5).scale(1.6, 0.45, 1).translate(0.3, 0.52, 0.05), 0x7fae4f);
      break;
    case 'stump': // 그루터기: 짧은 줄기 + 나이테 윗면 + 뿌리
      local.push(ni(stumpGeometry(0xa8764a, { wood: 0xf0d39c }).scale(1.4, 1.4, 1.4))); // 나무를 베고 남은 밑동과 같은 모양 (trees.js). 꼭짓점 색만 쓰는 소품이라 나이테는 고리로 얹는다
      for (const [r, w] of [[0.07, 0.018], [0.14, 0.022], [0.21, 0.018]]) p(new THREE.RingGeometry(r, r + w, 9, 1).rotateX(-Math.PI / 2).scale(1, 1, 0.93).translate(0.01, 0.445, 0), 0xc99a68);
      break;
    case 'hay': // 둥근 건초 더미 (옆으로 누운 원통) + 끈
      p(new THREE.CylinderGeometry(0.6, 0.6, 0.95, 14).rotateZ(Math.PI / 2).translate(0, 0.6, 0), 0xe6c66a);
      for (const k of [-1, 1]) p(new THREE.CircleGeometry(0.56, 14).rotateY(k * Math.PI / 2).translate(k * 0.48, 0.6, 0), 0xd4ad4e);
      for (const k of [-0.22, 0.22]) p(new THREE.TorusGeometry(0.605, 0.025, 4, 16).rotateY(Math.PI / 2).translate(k, 0.6, 0), 0xa8764a);
      break;
    case 'cairn': { // 돌탑: 납작하고 각진 돌을 작아지게 쌓기
      let y = 0;
      for (let k = 0; k < 5; k++) {
        const r = 0.42 - k * 0.07;
        local.push(shadeFacets(paint(stoneGeometry(r, k + 1, 0).scale(1, 0.5, 1).rotateY(k).translate(0, y + r * 0.45, 0), k % 2 ? 0xbdb6a8 : 0xa9a294), k));
        y += r * 0.85;
      }
      break;
    }
    case 'mushroom': // 버섯 무리 (장식): 빨간 갓·흰 점, 몇 개는 갈색
      for (let k = 0; k < 5; k++) {
        const x = Math.cos(k * 2.3) * 0.3 * (k % 3);
        const z = Math.sin(k * 2.3) * 0.3 * (k % 3);
        const h = 0.12 + (k % 2) * 0.08;
        // 칸 수는 작게: 깊은 숲에 버섯 무리가 1300개라 숲 한 장면 삼각형의 큰 몫이었다 (갓 8×4 → 6×3, 줄기 6모 → 5모, 갓·땅에 가리는 위아래 뚜껑 없음)
        p(new THREE.CylinderGeometry(0.03, 0.04, h, far ? 3 : 5, 1, true).translate(x, h / 2, z), 0xf3ead8);
        p(new THREE.SphereGeometry(0.09 + (k % 2) * 0.03, far ? 5 : 6, far ? 2 : 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(x, h, z), k === 3 ? 0xb07a4a : 0xe2513f);
      }
      break;
    default: break;
  }
  const parts = local.map((g) => at(g.clone()));
  // 바위 언덕: 큰 각진 덩이 여럿 (자리는 outcropStones, 부딪힘과 같게)
  if (o.kind === 'outcrop') {
    for (const [k, b] of outcropStones(o).entries()) {
      parts.push(shadeFacets(paint(stoneGeometry(b.r, k + 5).scale(1.05, 0.85 + (k % 2) * 0.2, 0.95).rotateY(o.rot + k).translate(b.x, b.r * 0.55, b.z), k ? 0xb9b2a4 : 0xc9c1b0), k));
      if (k) parts.push(paint(ni(new THREE.SphereGeometry(b.r * 0.5, 8, 4).scale(1.4, 0.3, 1).translate(b.x, b.r * 1.15, b.z)), 0x8fbf5e)); // 위에 풀
    }
  }
  return parts;
}
