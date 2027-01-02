// 지형지물 모양 (들판·마을이 함께 씀): 쓰러진 통나무·그루터기·건초더미·돌탑·버섯 무리·바위 언덕 · 풀숲 심기 (plantBushes)
// o: { kind, x, z, s, rot } (shared/world.js 가 정한 자리). 부딪힘 모양(propCirclesOf)과 맞춘다
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { outcropStones } from '../../shared/world.js';
import { paint, toon, swayToon, addOutline, TREE_LINE, instancedCells, vertexColorToon, stoneToon } from './materials.js';
import { stumpGeometry, bushCanopy, BUSH_GREEN, grained } from './trees.js';
import { stoneGeometry, shadeFacets, mergeStones, hasStone, stony } from './stones.js';
import { logGeometry, hayGeometry, mushroomCluster, natured, LOOK } from './nature.js';

// 껍질·나이테·짚·버섯 무늬까지 그리는 재질 (nature.js): 돌이 섞인 칸은 돌결도 함께. Many 는 InstancedMesh 용 (materials.js vertexColorToonMany 와 같은 까닭)
export const natureToon = natured(toon(0xffffff, { vertexColors: true }));
const natureStone = natured(stony(toon(0xffffff, { vertexColors: true })));
export const natureToonMany = natured(toon(0xffffff, { vertexColors: true }));
const ni = (g) => (g.index ? g.toNonIndexed() : g);

// 풀숲 심기: list = [{ x, z, s, rot }] (kind 'bush' 인 지형지물). 잎가지 판은 셰이더가 포기마다 카메라 쪽으로 펼치므로 다른 소품과 한 덩어리로 굽지 않고 여러 개를 한 번에 그린다
// dark: 잎 밝기 (깊은 숲은 짙게) · cell · near · line: instancedCells 와 같음
let bushLods = null, bushMat = null; // 모든 맵이 같은 모양·재질을 함께 쓴다
export function bushMesh(n, stage = 0) { // n 포기 (자리·색은 부르는 곳이 놓는다). stage: 거리별 모양 (0 가까이), 아주 작게 심을 때는 1
  bushLods ??= [0, 1, 2].map((k) => bushCanopy(k));
  bushMat ??= grained(swayToon(0xffffff, { vertexColors: true }), 'leaf');
  return addOutline(new THREE.InstancedMesh(bushLods[stage], bushMat, n), TREE_LINE.leaf, { sway: true });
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
// o.far: 멀리 있는 칸에 쓸 거친 모양 1 · 2 (버섯만 있다: 깊은 숲에 천 개가 넘는다)
export function propParts(o) {
  const at = (g) => g.rotateY(o.rot).scale(o.s, o.s, o.s).translate(o.x, 0, o.z);
  const { far } = o, key = far ? `${o.kind}:${+far}` : o.kind;
  let local = kindParts.get(key);
  const fresh = !local;
  if (fresh) kindParts.set(key, (local = []));
  const p = (g, col) => local.push(paint(ni(g), col));
  if (fresh) switch (o.kind) {
    case 'log': local.push(ni(logGeometry())); break; // 쓰러진 통나무
    case 'hay': local.push(ni(hayGeometry())); break; // 둥근 건초 더미 (옆으로 누운 원통)
    case 'mushroom': local.push(ni(mushroomCluster(+far || 0))); break; // 버섯 무리 (장식)
    case 'stump': { // 그루터기: 나무를 베고 남은 밑동과 같은 모양 (trees.js). 그 결 자리(uv)를 nature.js 의 결 자리(look)로 옮긴다
      const g = ni(stumpGeometry(0xa8764a, { wood: 0xf0d39c }).scale(1.4, 1.4, 1.4)), uv = g.attributes.uv, look = new Float32Array(uv.count * 2);
      for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), cut = u > 19.5; look.set([(cut ? LOOK.cut : LOOK.bark) * 10 + 0.5 + (cut ? u - 20 : u), uv.getY(i)], i * 2); }
      g.deleteAttribute('uv'); g.setAttribute('look', new THREE.BufferAttribute(look, 2));
      local.push(g);
      break;
    }
    case 'cairn': { // 돌탑: 납작하고 각진 돌을 작아지게 쌓기
      let y = 0;
      for (let k = 0; k < 5; k++) {
        const r = 0.42 - k * 0.07;
        local.push(shadeFacets(paint(stoneGeometry(r, k + 1, 0).scale(1, 0.5, 1).rotateY(k).translate(0, y + r * 0.45, 0), k % 2 ? 0xbdb6a8 : 0xa9a294), k));
        y += r * 0.85;
      }
      break;
    }
    default: break;
  }
  const parts = local.map((g) => at(g.clone()));
  // 바위 언덕: 큰 각진 덩이 여럿 (자리는 outcropStones, 부딪힘과 같게)
  if (o.kind === 'outcrop') {
    for (const [k, b] of outcropStones(o).entries()) {
      parts.push(shadeFacets(paint(stoneGeometry(b.r, k + 5, 0.62, 1).scale(1.05, 0.85 + (k % 2) * 0.2, 0.95).rotateY(o.rot + k).translate(b.x, b.r * 0.55, b.z), k ? 0xb9b2a4 : 0xc9c1b0), k)); // 위의 이끼는 결이 그린다
    }
  }
  return parts;
}
// 여러 지형지물을 한 덩어리로 (한 번에 그린다): 섞인 것에 맞는 결 재질을 고른다
export function propMesh(list) {
  const parts = list.flatMap(propParts), stone = hasStone(parts), nature = parts.some((g) => g.attributes.look);
  if (nature) for (const g of parts) {
    if (!g.attributes.look) g.setAttribute('look', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.userData.stone) g.deleteAttribute('uv');
  }
  return new THREE.Mesh(stone ? mergeStones(parts) : mergeGeometries(parts), nature ? (stone ? natureStone : natureToon) : stone ? stoneToon : vertexColorToon);
}
