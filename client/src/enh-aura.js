// 강화한 무기의 빛 (shared/forge.js): 손에 든 무기의 실루엣을 따라 빛 테두리가 감싸고, 무기 겉에도 강화 색이 살짝 덧칠된다 (반짝이 동그라미는 뺐다: 2026-12-15)
//   +3~4 하얀 테두리 · +5~6 파란 · +7~8 보라 · +9 주황 · +10 붉은 빛 · 오를수록 테두리·덧칠이 진하다 (테두리 두께는 모두 같다) · +1~2 는 빛 없음
// 테두리 = 무기 부품을 하나로 합쳐 법선 쪽으로 살짝 부풀린 뒷면 껍질 (외곽선과 같은 방식, client/src/villager/toon.js addOutline)
// 그래픽 부하를 작게: 무기 하나에 그리기 2번 (테두리 껍질 1 + 덧칠 1, 모양은 같이 씀) · 껍질은 무기마다 처음 한 번만 만든다
// 무기 부품에 붙이지 않고 캐릭터 root 아래에 두어 장면마다 무기 자리를 따라간다 (도구는 바꿔 쥘 때 통째로 치우고 다시 묶기 때문: equipment.js attachEquipment · character.js toonSteps)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TIERS = [ // [이 수치부터, 색, 테두리 진하기, 덧칠 진하기]
  [10, 0xff2a2a, 0.6, 0.35],
  [9, 0xff8a2a, 0.55, 0.32],
  [7, 0xb070ff, 0.5, 0.3],
  [5, 0x4aa8ff, 0.45, 0.25],
  [3, 0xffffff, 0.35, 0.15],
];
const THICK = 0.004; // 테두리 두께 (m), 모든 단계 같다
export const auraTier = (n) => TIERS.find((t) => n >= t[0]) ?? null;

// 빛 껍질 재질: 뒷면만, 법선 쪽으로 uThick 만큼 부풀린다 (셰이더는 모두 같이 씀)
function hullMat() {
  const m = new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false });
  m.userData.thick = { value: 0.02 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uThick = m.userData.thick;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uThick;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize(normal) * uThick;');
  };
  m.customProgramCacheKey = () => 'enhHull';
  return m;
}

const mInv = new THREE.Matrix4();
const mTmp = new THREE.Matrix4();
const ws = new THREE.Vector3();

// 무기 하나의 껍질 모양: 무기 자리 기준으로 부품을 모두 합치고 꼭짓점을 이어 붙여 매끈한 법선 (처음 볼 때 한 번)
function hullOf(item) {
  if (item.userData.enhHull !== undefined) return item.userData.enhHull;
  item.updateWorldMatrix(true, true);
  mInv.copy(item.matrixWorld).invert();
  const parts = [];
  // 묶은 메시(character.js toonSteps 의 batchRigid, 휘는 메시)는 빼고 원래 부품으로: 부품은 그리는 층만 바뀌어 자리·모양이 그대로 남아 있다
  // 숨긴 부품(활에 걸 화살·지팡이 구슬)과 반투명 빛 부품(지팡이 빛무리)은 빼고 무기 몸통만: 넣으면 빛이 무기 밖으로 삐죽 샌다
  const skip = new Set([item.userData.bow?.arrow].filter(Boolean));
  const shown = (o) => { for (let p = o; p && p !== item.parent; p = p.parent) if (!p.visible || skip.has(p)) return false; return true; };
  item.traverse((m) => {
    if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.userData.isOutline || !m.geometry?.attributes.position) return;
    if (m.material?.transparent || !shown(m)) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', m.geometry.attributes.position.clone());
    if (m.geometry.index) g.setIndex(m.geometry.index.clone());
    parts.push((g.index ? g.toNonIndexed() : g).applyMatrix4(mTmp.multiplyMatrices(mInv, m.matrixWorld)));
  });
  let h = parts.length ? mergeGeometries(parts) : null;
  if (h) {
    h = mergeVertices(h);
    h.computeVertexNormals();
  }
  return (item.userData.enhHull = h);
}
// 같은 자리 꼭짓점을 하나로 (각진 부품도 법선이 바깥으로 고르게 벌어져 껍질이 갈라지지 않는다)
function mergeVertices(geo) {
  const pos = geo.attributes.position;
  const map = new Map();
  const out = [];
  const idx = [];
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    let j = map.get(k);
    if (j === undefined) { j = out.length / 3; map.set(k, j); out.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
    idx.push(j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.setIndex(idx);
  return g;
}

// 손 하나(소켓)에 든 무기의 빛
function handAura(root) {
  const g = new THREE.Group();
  g.matrixAutoUpdate = false;
  g.visible = false;
  root.add(g);
  const mat = hullMat();
  const hull = new THREE.Mesh(undefined, mat);
  hull.raycast = () => {};
  // 덧칠: 무기 겉면에 그대로 겹쳐 그리는 반투명 색 (같은 깊이라 앞으로 살짝 당겨 깜빡이지 않게)
  const tintMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  const tint = new THREE.Mesh(undefined, tintMat);
  tint.raycast = () => {};
  g.add(hull, tint);
  return {
    update(item, t, time) {
      const h = item && t ? hullOf(item) : null;
      g.visible = !!h;
      if (!h) return;
      hull.geometry = tint.geometry = h;
      // 무기 자리를 그대로 따라간다 (캐릭터 root 기준)
      item.updateWorldMatrix(true, false);
      g.matrix.copy(root.matrixWorld).invert().multiply(item.matrixWorld);
      g.matrixWorldNeedsUpdate = true;
      item.getWorldScale(ws);
      const pulse = 0.8 + 0.2 * Math.sin(time * 3);
      mat.userData.thick.value = (THICK / Math.max(0.01, ws.x)) * (0.9 + 0.1 * pulse); // 세상 크기 두께 (무기가 커져 있어도 같은 두께)
      mat.opacity = t[2] * pulse;
      mat.color.set(t[1]);
      tintMat.color.set(t[1]);
      tintMat.opacity = t[3] * (0.85 + 0.15 * pulse);
    },
  };
}

// 캐릭터 하나: 오른손·왼손 무기마다 빛 (n = 지금 든 무기의 강화 수치)
export function createEnhAura(root) {
  const hands = [handAura(root), handAura(root)];
  return {
    update(rig, n, time) {
      const t = auraTier(n);
      [rig?.rightSocket, rig?.leftSocket].forEach((sock, i) => hands[i].update(t && sock?.children[0], t, time));
    },
  };
}
