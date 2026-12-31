// 속성을 부여한 무기의 색 (shared/magic.js): 손에 든 무기 겉에 그 속성 색이 덧칠되고, 실루엣을 따라 같은 색 테두리가 감싼다
//   속성 강화 0 → +5 로 갈수록 덧칠·테두리가 진하고 색도 깊어진다 (밝은 color → 진한 deep) · 속성이 없으면 아무것도 없다
//   제련소 강화(+1~+10)는 색을 바꾸지 않는다 (2026-12-31)
// 테두리 = 무기 부품을 하나로 합쳐 법선 쪽으로 살짝 부풀린 뒷면 껍질 (외곽선과 같은 방식, client/src/villager/toon.js addOutline)
// 그래픽 부하를 작게: 무기 하나에 그리기 2번 (테두리 껍질 1 + 덧칠 1, 모양은 같이 씀) · 껍질은 무기마다 처음 한 번만 만든다
// 무기 부품에 붙이지 않고 캐릭터 root 아래에 두어 장면마다 무기 자리를 따라간다 (도구는 바꿔 쥘 때 통째로 치우고 다시 묶기 때문: equipment.js attachEquipment · character.js toonSteps)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ELEMENTS } from '../../shared/world.js';

const ALPHA = [[0.45, 0.45], [0.52, 0.53], [0.6, 0.6], [0.68, 0.68], [0.76, 0.76], [0.85, 0.85]]; // 속성 강화 단계마다 [테두리, 덧칠] 진하기
const THICK = 0.004; // 테두리 두께 (m), 모든 단계 같다
const NEUTRAL_DEEP = '#8a6a5c'; // 노말의 진한 색 (치명타 숫자의 노란 deep 대신)
const cache = new Map();
// { el, n } → { line: 테두리 색, tint: 덧칠 색, a: [테두리, 덧칠] 진하기 }
export function auraLook(m) {
  const E = m && ELEMENTS[m.el];
  if (!E || (m.el === 'neutral' && !m.n)) return null; // 노말은 처음부터 붙은 속성이라 강화해야 색을 띤다
  const n = Math.min(ALPHA.length - 1, Math.max(0, m.n ?? 0)), key = `${m.el}${n}`;
  const deep = new THREE.Color(E.tone ? NEUTRAL_DEEP : E.deep);
  if (!cache.has(key)) cache.set(key, { line: deep, tint: new THREE.Color(E.tone ?? E.color).lerp(deep, 0.2 + (n / (ALPHA.length - 1)) * 0.8), a: ALPHA[n] });
  return cache.get(key);
}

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
      mat.opacity = t.a[0] * pulse;
      mat.color.copy(t.line);
      tintMat.color.copy(t.tint);
      tintMat.opacity = t.a[1] * (0.85 + 0.15 * pulse);
    },
  };
}

// 캐릭터 하나: 오른손·왼손 무기마다 빛 (m = 지금 든 무기에 붙은 속성 { el, n }, 없으면 null)
export function createEnhAura(root) {
  const hands = [handAura(root), handAura(root)];
  return {
    update(rig, m, time) {
      const t = auraLook(m);
      [rig?.rightSocket, rig?.leftSocket].forEach((sock, i) => hands[i].update(t && sock?.children[0], t, time));
    },
  };
}
