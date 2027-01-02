// 카툰 모드 (쇼룸·마을 공용): 역법선(Inverted Hull) 외곽선 + 반-툰 명암
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { weld, indexedNormals } from '../weld.js';
import { OUTLINE_MIN, LINES, LINE_CAP, lineMat } from '../materials.js';

export const OUTLINE_COLOR = 0x4a3525; // 검정 대신 따뜻한 짙은 갈색
// 눈·렌즈 같은 평면 데칼과 그물·발목 입구처럼 얇은 면에는 외곽선을 두르지 않음
const NO_OUTLINE = new Set(['눈', '렌즈', '그물', '그물코', '발목입구']);

// 4단계 계단형 명암: 가장 어두운 단도 55% 밝기라 그늘이 칙칙해지지 않음
const toonGradient = new THREE.DataTexture(new Uint8Array([140, 185, 225, 255]), 4, 1, THREE.RedFormat);
toonGradient.minFilter = toonGradient.magFilter = THREE.NearestFilter;
toonGradient.needsUpdate = true;
// 옷감용: 같은 단계 값을 부드럽게 이어 명암이 칸으로 끊기지 않는다
// (옷은 어깨 윗면 → 앞가슴처럼 면 방향이 넓게 바뀌는 곳에서 명암 경계가 가로 띠로 그어져 옷이 토막 나 보인다)
const softGradient = new THREE.DataTexture(new Uint8Array([140, 185, 225, 255]), 4, 1, THREE.RedFormat);
softGradient.minFilter = softGradient.magFilter = THREE.LinearFilter;
softGradient.needsUpdate = true;

// 두께별로 공유하는 외곽선 재질: 정점을 법선 방향으로 밀어낸 뒤 뒷면만 그림
// seam: 캐릭터마다 하나인 Vector2(오른팔, 왼팔) — 어깨 이음새(armSeam)의 외곽선을 지울 정도. 있으면 그 캐릭터 전용 재질을 만든다
// (재질을 나눠 쓰면 같은 재질을 잇달아 그릴 때 uniform 을 다시 올리지 않아 캐릭터마다 다른 값을 줄 수 없다)
const outlineMats = new Map();
const seamMats = new WeakMap();
const NO_SEAM = new THREE.Vector2(1, 1);
// skinned: 휘는 메시용은 따로 둔다 (한 재질을 휘는 메시와 굳은 메시가 같이 쓰면 three 가 번갈아 그릴 때마다 셰이더를 다시 고르느라 메모리·시간을 쓴다)
export function outlineMaterial(thickness, color, seam = null, skinned = false) {
  const key = `${thickness.toFixed(4)}:${color}${skinned ? ':s' : ''}`;
  const cache = seam ? (seamMats.get(seam) ?? seamMats.set(seam, new Map()).get(seam)) : outlineMats;
  if (!cache.has(key)) {
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    // 가벼운 모드(materials.js LINES): 함께 쓰는 재질은 모아서 숨기고, 캐릭터마다의 재질은 캐릭터 setOutline 이 끈다
    if (seam) m.visible = LINES.on; else lineMat(m);
    m.userData.seam = seam;
    m.userData.skinTwin = () => outlineMaterial(thickness, color, seam, true); // 묶어서 휘는 메시로 그릴 때 쓸 짝 (batchRigid)
    m.onBeforeCompile = (sh) => {
      // noLine: 정점마다 외곽선을 줄이는 정도(0~1). 이 속성이 없는 메시는 0으로 읽혀 평소 두께 그대로다
      // armSeam: 어깨 관절 둘레 몸통 쪽 이음새 (오른쪽 음수, 왼쪽 양수). 팔을 내리고 있을 때만(seamHide) 외곽선을 지운다
      sh.uniforms.seamHide = { value: seam ?? NO_SEAM };
      sh.uniforms.uLine = { value: thickness }; // 두께는 셰이더 밖 값으로: 숫자를 셰이더에 박으면 두께마다(수십 가지) 셰이더를 따로 컴파일해 처음 볼 때마다 멈춘다
      sh.uniforms.uOutlineMin = OUTLINE_MIN; // 가벼운 모드: 화면에서 1픽셀보다 얇아지지 않게 (materials.js)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float noLine;\nattribute float armSeam;\nuniform vec2 seamHide;\nuniform float uOutlineMin;\nuniform float uLine;')
        .replace('#include <begin_vertex>',
          `#include <begin_vertex>
  float seamCut = abs(armSeam) * (armSeam < 0.0 ? seamHide.x : seamHide.y);
  if (dot(normal, normal) > 1e-12) {
    mat4 olM = modelMatrix;
#ifdef USE_INSTANCING
    olM = olM * instanceMatrix;
#endif
    float olD = -(viewMatrix * olM * vec4(transformed, 1.0)).z;
    // noLine 이 음수면 보는 방향 따라: 윤곽(옆을 향한 곳)은 그대로 두고 카메라를 향한 곳만 그만큼 지운다
    float olK = 1.0 - noLine;
    if (noLine < 0.0) {
      vec3 olN = normalize(mat3(viewMatrix * olM) * normal);
      vec3 olV = normalize((viewMatrix * olM * vec4(transformed, 1.0)).xyz);
      float olS = smoothstep(0.02, 0.14, abs(dot(olN, olV)));
      // -1 ~ -2: 윤곽까지 점점 지운다 (-2 면 다 지움). 1 로 지우는 곳과 -1 사이를 섞으면 0 을 지나며 선이 반쯤 생겨 혹처럼 남는다
      olK = noLine >= -1.0 ? 1.0 + noLine * olS : (1.0 - olS) * (2.0 + noLine);
    }
    float olW = length(olM[0].xyz), olP = uOutlineMin * olD / olW;
    // 상한은 olK 를 곱한 뒤에: 한 메시로 묶은 부품은 저마다의 굵기가 olK 에 들어 있다 (batchRigid)
    transformed += normalize(normal) * min(max(uLine, olP) * olK, max(${LINE_CAP} / olW, olP)) * (1.0 - seamCut);
  }`); // 앞뒤 면이 맞붙어 법선이 0이 된 꼭짓점은 그대로
    };
    m.customProgramCacheKey = () => 'outline'; // 두께·색이 달라도 셰이더는 하나 (휘는 메시용은 three 가 알아서 가른다)
    cache.set(key, m);
  }
  return cache.get(key);
}
// 외곽선 묶음에 넣을 조각마다 armSeam 을 맞춰 둔다 (mergeGeometries 는 모든 조각이 같은 속성을 가져야 한다)
const copySeam = (g, src) => g.setAttribute('armSeam', src.attributes.armSeam?.clone() ?? new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
const seamOf = (list) => list.map((m) => m.material.userData.seam).find(Boolean) ?? null;

// 각진 모서리·UV 이음새는 같은 자리 꼭짓점의 법선이 갈라져 있어 껍질을 밀면 틈이 벌어진다(시점 따라 뚫리거나 떠 보임):
// 같은 자리 꼭짓점을 합쳐 매끈한 법선으로 다시 계산한 껍질을 쓴다 (뼈 가중치·noLine 은 그대로 남김)
export { weld };

const hullCache = new WeakMap();
function hullGeometry(geo) {
  let h = hullCache.get(geo);
  if (!h) {
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'skinIndex', 'skinWeight', 'noLine', 'armSeam']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]);
    if (geo.index) g.setIndex(geo.index);
    h = weld(g);
    indexedNormals(h);
    hullCache.set(geo, h);
  }
  return h;
}

// 껍질에 덧붙이는 조각 (예: 후드 가장자리 선): extra.from[v] 는 그 꼭짓점이 뼈 가중치·이음새 값을 옮겨 받을 메시 꼭짓점
const extraCache = new WeakMap();
function withExtra(hull, src, extra) {
  let g = extraCache.get(hull);
  if (!g) {
    const e = extra.geometry.clone();
    for (const k of ['skinIndex', 'skinWeight', 'armSeam']) {
      const a = src.attributes[k];
      if (!hull.attributes[k] || !a) continue;
      const arr = new a.array.constructor(extra.from.length * a.itemSize);
      extra.from.forEach((f, v) => { for (let c = 0; c < a.itemSize; c++) arr[v * a.itemSize + c] = a.array[f * a.itemSize + c]; });
      e.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
    }
    for (const k of Object.keys(e.attributes)) if (!hull.attributes[k]) e.deleteAttribute(k);
    g = mergeGeometries([hull, e]);
    extraCache.set(hull, g);
  }
  return g;
}

// 메시에 같은 지오메트리를 쓰는 외곽선 껍질을 자식으로 붙임 (메시와 함께 움직이고 함께 사라짐)
// userData.outlineGeometry 가 있으면 그 모양으로 껍질을 만든다
export function addOutline(mesh, thickness = 0.012, color = OUTLINE_COLOR) {
  let geo = mesh.userData.outlineGeometry ?? hullGeometry(mesh.geometry);
  if (mesh.userData.outlineExtra) geo = withExtra(geo, mesh.geometry, mesh.userData.outlineExtra);
  // 휘는 메시(스키닝)는 외곽선 껍질도 같은 뼈를 따라 휘어야 한다
  const mat = outlineMaterial(thickness, color, geo.attributes.armSeam ? mesh.userData.seamHide ?? null : null, !!mesh.isSkinnedMesh);
  const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(geo, mat) : new THREE.Mesh(geo, mat);
  if (mesh.isSkinnedMesh) o.bind(mesh.skeleton, mesh.bindMatrix);
  o.name = '외곽선';
  o.userData.isOutline = true;
  o.userData.thickness = thickness;
  o.userData.color = color;
  o.raycast = () => {};
  mesh.add(o);
  mesh.userData.outline = o;
  return o;
}

// 원래 재질의 색·텍스처·범프를 그대로 옮긴 툰 재질 (원래 재질이 버려지면 같이 버림)
// skinned: 휘는 메시용은 따로 (outlineMaterial 과 같은 까닭: 긴 머리 자락과 머리통이 한 재질)
const toonCache = new WeakMap(), toonSkinCache = new WeakMap();
function toonOf(src, skinned) {
  const cache = skinned ? toonSkinCache : toonCache;
  let t = cache.get(src);
  if (!t) {
    t = new THREE.MeshToonMaterial({
      color: src.color, map: src.map, bumpMap: src.bumpMap, bumpScale: src.bumpScale, side: src.side, vertexColors: src.vertexColors,
      emissive: src.emissive ?? 0x000000, emissiveIntensity: src.emissiveIntensity ?? 1, gradientMap: src.userData.soft ? softGradient : toonGradient,
    });
    t.userData.soft = !!src.userData.soft;
    // 몸에 옷을 그려 칠한 재질(villager.js paintWear)은 같은 칠을 툰 재질에도 옮긴다
    if (src.userData.paint) {
      t.userData.paint = true;
      t.onBeforeCompile = src.onBeforeCompile;
      t.customProgramCacheKey = src.customProgramCacheKey;
    }
    src.addEventListener('dispose', () => t.dispose());
    cache.set(src, t);
  }
  return t;
}

// 매 프레임 호출: 옷을 바꾸거나 장비를 바꿔 새로 생긴 메시도 자동으로 같은 모드가 됨
// widthScale: 외곽선 두께 배율 (멀리서 보는 마을은 얇게)
export function syncToon(root, on, widthScale = 1) {
  root.traverse((m) => {
    if (!m.isMesh || m.userData.isOutline || m.userData.toon === on) return;
    m.userData.toon = on;
    const mat = m.userData.pbr ?? m.material;
    if (mat.transparent || NO_OUTLINE.has(m.name)) return;
    if (on) {
      m.userData.pbr = mat;
      m.material = toonOf(mat, !!m.isSkinnedMesh);
      if (!m.userData.outline && !m.userData.noOutline) {
        // 얼굴·머리·옷은 0.012, 신발끈·꽃잎 같은 작은 부품은 크기에 맞춰 더 얇게
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        addOutline(m, widthScale * (m.userData.outlineWidth ?? Math.min(0.012, m.geometry.boundingSphere.radius * 0.12)));
      }
      if (m.userData.outline) m.userData.outline.visible = true;
    } else {
      m.material = mat;
      if (m.userData.outline) m.userData.outline.visible = false;
    }
  });
}

// 같은 관절에 붙은 굳은(휘지 않는) 부품들의 외곽선을 하나로 합친다: 신발 한 짝만 해도 부품 8개 × 외곽선 8개를 따로 그리던 것을 외곽선 1개로.
// 여럿이 모이면 그리기 횟수가 곧 프레임이라 마을 캐릭터에만 쓴다 (syncToon 뒤에 부른다. 이미 합친 것은 건너뛴다)
// skip(o): 합치지 않을 가지 (손에 든 도구·화살통처럼 부품이 따로 움직이거나 숨는 것)
// shortcut: 부품을 개별로 숨기거나 움직이면 합친 외곽선이 따라가지 않는다, 몸 부품에 그런 연출이 생기면 그 부품은 skip 으로 뺀다
// 관절 아래의 굳은 메시를 모은다 (pick 으로 고른 것만). 움직이지 않는 묶음(꽃관의 꽃송이·안경·가방처럼 isJoint 가 아닌 Group)은
// 통과해 들어가며 그 자리(행렬)를 곱해 두고, 다른 관절 아래로는 들어가지 않는다. 돌려주는 값: [{ m: 메시, mat: 관절 기준 자리 }]
function rigidUnder(joint, skip, isJoint, pick) {
  const out = [];
  const go = (node, chain) => {
    for (const c of node.children) {
      if (c.userData.isOutline || c.userData.merged || skip(c) || (!c.isMesh && isJoint(c))) continue;
      if (c.matrixAutoUpdate) c.updateMatrix(); // 행렬을 직접 써 넣는 가지(matrixAutoUpdate 꺼짐)는 건드리지 않는다
      const mat = chain ? chain.clone().multiply(c.matrix) : c.matrix.clone();
      if (c.isMesh) { if (!c.isSkinnedMesh && pick(c)) out.push({ m: c, mat }); } else go(c, mat);
    }
  };
  go(joint, null);
  return out;
}
// isJoint(o): o 가 스스로 움직이는 관절인가. 안 주면 모든 가지를 관절로 보아 같은 부모에 붙은 것끼리만 합친다
export function mergeOutlines(root, skip = () => false, isJoint = () => true) {
  const walk = (parent) => {
    if (skip(parent)) return;
    const own = parent === root || isJoint(parent) ? rigidUnder(parent, skip, isJoint, (m) => m.userData.outline?.parent === m
      && m.userData.outline.geometry.index && m.userData.outline.geometry.attributes.normal) : [];
    if (own.length > 1) {
      const T = Math.max(...own.map(({ m, mat }) => m.userData.outline.userData.thickness * mat.getMaxScaleOnAxis()));
      const parts = own.map(({ m, mat }) => {
        const o = m.userData.outline;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', o.geometry.attributes.position.clone());
        g.setAttribute('normal', o.geometry.attributes.normal.clone());
        g.setIndex(o.geometry.index.clone());
        g.applyMatrix4(mat);
        // 부품마다 다른 두께는 꼭짓점 값(noLine)으로 옮긴다: 가장 두꺼운 두께 T 를 기준으로 줄이는 정도
        const k = (o.userData.thickness * mat.getMaxScaleOnAxis()) / T;
        const src = o.geometry.attributes.noLine;
        const nl = new Float32Array(g.attributes.position.count);
        for (let i = 0; i < nl.length; i++) nl[i] = 1 - (1 - (src ? src.getX(i) : 0)) * k;
        g.setAttribute('noLine', new THREE.BufferAttribute(nl, 1));
        copySeam(g, o.geometry);
        return g;
      });
      const merged = new THREE.Mesh(mergeGeometries(parts), outlineMaterial(T, own[0].m.userData.outline.userData.color, seamOf(own.map(({ m }) => m.userData.outline))));
      merged.name = '외곽선';
      merged.userData.isOutline = true;
      merged.raycast = () => {};
      parent.add(merged);
      for (const { m } of own) { m.remove(m.userData.outline); m.userData.outline = merged; }
    }
    for (const c of parent.children) if (!c.userData.isOutline) walk(c);
  };
  walk(root);
}

// 같은 관절에 붙은 굳은 부품들을 재질이 같은 것끼리 한 메시로 묶는다 (마을 캐릭터용, syncToon·mergeOutlines 뒤에 부른다. 이미 묶은 것은 건너뛴다).
// 단색이거나 부드러운 그라데이션 텍스처(userData.bake)만 쓰는 부품은 색을 꼭짓점 색으로 옮겨 모두 한 메시가 되고,
// 그 밖의 텍스처(얼굴·옷감·밑창)를 쓰는 부품은 텍스처·색이 똑같은 것끼리만 묶는다
// shortcut: 꼭짓점 색으로 옮긴 부품은 범프(오돌토돌한 결)가 빠진다 (신발 앞코), 가까이서 보는 쇼룸은 묶지 않아 그대로다
// shortcut: 부품을 개별로 숨기거나 움직이는 연출은 묶인 뒤에는 할 수 없다, 필요해지면 그 부품을 skip 으로 뺀다
const pixels = new WeakMap();
const texel = new THREE.Color();
const LINEAR = Float64Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r); // 그림 색 0~255 → 선형 값 (꼭짓점마다 거듭제곱을 다시 셈하지 않게)
function sample(tex, u, v) {
  let d = pixels.get(tex);
  if (!d) {
    const c = tex.image;
    d = { w: c.width, h: c.height, data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data };
    pixels.set(tex, d);
  }
  const x = Math.min(d.w - 1, Math.floor((u - Math.floor(u)) * d.w));
  const y = Math.min(d.h - 1, Math.max(0, Math.floor((1 - v) * d.h)));
  const i = (y * d.w + x) * 4;
  texel.r = LINEAR[d.data[i]]; texel.g = LINEAR[d.data[i + 1]]; texel.b = LINEAR[d.data[i + 2]];
  return texel;
}
const paintMats = new Map(); // 꼭짓점 색 재질: 면 방향(side)마다 하나를 모든 캐릭터가 같이 쓴다
function paintMaterial(side, skinned = false, soft = false) {
  const key = side * 4 + skinned * 2 + soft; // 휘는 메시용은 따로 (outlineMaterial 과 같은 까닭) · 옷감(soft)도 따로
  if (!paintMats.has(key)) paintMats.set(key, new THREE.MeshToonMaterial({ vertexColors: true, side, gradientMap: soft ? softGradient : toonGradient }));
  return paintMats.get(key);
}
// 묶을 수 있는 재질인지, 같은 묶음에 들어갈 열쇠는 무엇인지 (꼭짓점 색으로 옮길 수 있으면 'p…', 아니면 텍스처·색이 같은 것끼리)
const mergeable = (m) => m.material?.isMeshToonMaterial && !m.material.userData.paint && !m.material.transparent && !m.material.emissive.getHex() && m.children.every((c) => c.userData.isOutline);
const paintable = (mat) => !mat.map || !!mat.map.userData.bake;
const mergeKey = (mat) => (paintable(mat) ? `p${mat.side}${mat.userData.soft ? 's' : ''}` : `${mat.map.id}:${mat.bumpMap?.id}:${mat.side}:${mat.color.getHex()}:${!!mat.userData.soft}`);
// 묶을 조각 하나: 위치·법선(+ 꼭짓점 색 또는 UV)만 옮겨 담는다
const vcTmp = new THREE.Color();
function mergePart(m, paint) {
  const src = m.geometry;
  const n = src.attributes.position.count;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', src.attributes.position.clone());
  g.setAttribute('normal', src.attributes.normal.clone());
  g.setIndex(src.index ? src.index.clone() : [...Array(n).keys()]);
  if (paint) {
    const col = new Float32Array(n * 3);
    const { map, color, vertexColors } = m.material;
    const vc = vertexColors && src.attributes.color; // 이미 꼭짓점 색을 쓰는 재질: 그 색도 곱한다
    for (let i = 0; i < n; i++) {
      if (map) sample(map, src.attributes.uv.getX(i), src.attributes.uv.getY(i)).multiply(color);
      else texel.copy(color);
      if (vc) texel.multiply(vcTmp.fromBufferAttribute(vc, i));
      texel.toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  } else g.setAttribute('uv', src.attributes.uv.clone());
  return g;
}
// 부품 하나를 부모 자리까지 구운 도형: 색은 꼭짓점 색으로. 그림까지 색으로 옮기지 않으면(paint = false) uv 와 재질 색을 남긴다 (땅에 버린 몬스터: plaza-monsters.js monsterStill)
export function bakePart(m, paint = true) {
  const g = mergePart(m, paint);
  if (!paint) {
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) m.material.color.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  return g.applyMatrix4(m.matrixWorld);
}
// 묶고 떼어 낸 부품: 몸을 만든 함수가 부품을 계속 쥐고 있어서, 도형까지 비워야 메모리가 풀린다 (고양이 19마리가 10MB 를 들고 있었다)
const GONE = new THREE.BufferGeometry();
const letGo = (m) => { m.geometry.dispose(); m.geometry = GONE; delete m.userData.outlineGeometry; };
export function mergeMeshes(root, skip = () => false, isJoint = () => true) {
  const walk = (parent) => {
    if (skip(parent)) return;
    const groups = new Map();
    for (const e of parent === root || isJoint(parent) ? rigidUnder(parent, skip, isJoint, mergeable) : []) {
      const key = mergeKey(e.m.material);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    }
    for (const [key, list] of groups) {
      if (list.length < 2) continue;
      const paint = key[0] === 'p';
      const parts = list.map(({ m, mat }) => mergePart(m, paint).applyMatrix4(mat));
      const merged = new THREE.Mesh(mergeGeometries(parts), paint ? paintMaterial(list[0].m.material.side, false, !!list[0].m.material.userData.soft) : list[0].m.material);
      merged.name = '묶음';
      merged.userData.merged = merged.userData.toon = true;
      merged.userData.outline = list.find(({ m }) => m.userData.outline)?.m.userData.outline;
      parent.add(merged);
      for (const { m, mat } of list) {
        // 혼자 외곽선을 가진 부품이면 그 외곽선은 관절로 옮겨 남긴다 (여럿이 합친 외곽선은 이미 관절에 붙어 있다)
        for (const o of [...m.children]) { mat.decompose(o.position, o.quaternion, o.scale); parent.add(o); }
        m.removeFromParent();
        letGo(m);
      }
    }
    for (const c of [...parent.children]) if (!c.userData.isOutline && !c.userData.merged) walk(c);
  };
  walk(root);
}

// 휘는 부품(팔·다리·옷)도 묶는다: 부품마다 따로이던 뼈대를 하나로 이어 붙여, 재질이 같은 것끼리 한 메시로, 외곽선은 모두 한 메시로 그린다
// (mergeMeshes 와 같은 규칙. 마을 캐릭터용이고 이미 묶은 것은 건너뛴다)
// 뼈는 그대로 두고 번호만 새로 매긴다. 부품마다 다른 묶는 자세(bindMatrix)는 꼭짓점에 미리 곱해 두어 묶은 메시는 한 자세만 쓴다
const IDENTITY = new THREE.Matrix4();
function skinnedBatch(list, material, part, root) {
  const bones = [];
  const inverses = [];
  const slots = new Map(); // 원래 뼈대 → 새 뼈대에서 시작 번호 (같은 뼈대를 쓰는 부품은 같은 자리를 쓴다)
  const parts = list.map((m) => {
    if (!slots.has(m.skeleton)) {
      slots.set(m.skeleton, bones.length);
      bones.push(...m.skeleton.bones);
      inverses.push(...m.skeleton.boneInverses.map((b) => b.clone()));
    }
    const off = slots.get(m.skeleton);
    const g = part(m);
    const idx = Uint16Array.from(m.geometry.attributes.skinIndex.array, (v) => v + off);
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', m.geometry.attributes.skinWeight.clone());
    return g.applyMatrix4(m.bindMatrix);
  });
  const mesh = new THREE.SkinnedMesh(mergeGeometries(parts), material);
  mesh.frustumCulled = false; // 캐릭터를 통째로 숨기고 보이므로 따로 가리지 않는다
  mesh.userData.merged = true;
  root.add(mesh);
  mesh.bind(new THREE.Skeleton(bones, inverses), IDENTITY);
  return mesh;
}
// 먼 캐릭터용 가벼운 모양: 꼭짓점을 칸으로 묶어 칸마다 대표 하나만 남긴 삼각형 목록(index)만 새로 만든다.
// 꼭짓점·뼈 연결·색·uv 는 원래 것을 함께 쓴다 (같은 뼈대로 움직이고, 그래픽 장치에는 index 만 더 올라간다).
// 다른 뼈·다른 면 방향(앞뒤)·다른 그림 조각의 꼭짓점은 묶지 않는다: 얇은 옷·귀 앞뒤가 붙거나, 굳은 부품(batchRigid: 부품마다 제 자리 기준)끼리 섞이지 않게.
// ratio: 남길 삼각형 비율 어림 (칸 크기를 몇 번 고쳐 맞춘다) · uvSplit: false 면 uv 조각을 나누지 않는다 (그림 없는 몬스터 재질: 칸이 크게 묶여 더 준다. 캐릭터는 그림 없이도 uv 를 써서 늘 나눔) · maxCell: 가장 큰 칸 (묶음 크기 대비, 크면 모양이 무너진다) · 돌려주는 값: 새 index 를 단 BufferGeometry (속성은 geo 것을 그대로 씀) 또는 null (줄지 않음)
// line: 외곽선 껍데기. 묶다가 뒤집힌 삼각형은 뺀다 (안쪽 면만 그리는 껍데기라 뒤집힌 것이 겉으로 나와 머리카락에 갈색 금이 갔다)
// 속성 값을 숫자 배열로: getX 로 하나씩 꺼내면 몇 배 느리다 (가벼운 몸 만들기가 로딩에서 1.4초였다, 2027-01-01).
// 정수로 눌러 담았거나(normalized) 섞어 담은 속성만 풀어서 옮긴다. 값은 getX 와 같다
const plainOf = (a) => {
  if (!a.normalized && !a.isInterleavedBufferAttribute) return a.array;
  const s = a.itemSize, out = new Float64Array(a.count * s);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < s; k++) out[i * s + k] = a.getComponent(i, k);
  return out;
};
// 묶고 난 몸(root 아래 메시)마다 가벼운 모양을 만들어 [메시, 원래 모양, 가벼운 모양] 목록으로 돌려준다 (보스: forestboss.js, main.js 가 카메라 거리로 바꿔 끼움)
// 외곽선은 몸을 감싼 얇은 껍데기라 칸을 더 작게 시작하고, 안 줄면 칸을 키워 다시 (character.js 와 같다)
export function lodPairs(root) {
  const made = new Map(), out = []; // 같은 모양을 여러 메시가 쓰면 한 번만 만든다
  root.traverse((o) => {
    const g = o.geometry;
    if (!o.isMesh || !g?.index || !g.attributes.normal) return;
    const line = !!o.userData.isOutline;
    if (!made.has(g)) { let lo = null; for (const cell of line ? [1 / 30, 1 / 15, 1 / 4] : [1 / 15, 1 / 4]) if ((lo = lodGeometry(g, 0.4, !line && !!o.material.map, cell, line))) break; made.set(g, lo); } // 1/4: 뼈마다 제 자리 기준으로 묶인 조각은 크기가 부품 하나만 해서 작은 칸으로는 안 줄어든다 (왕두꺼비 혹)
    const lo = made.get(g);
    if (lo) out.push([o, g, lo]);
  });
  return out;
}
export function lodGeometry(geo, ratio = 0.4, uvSplit = true, maxCell = 1 / 15, line = false) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, idx = geo.index.array;
  const n = pos.count, tris = idx.length / 3;
  if (tris < 300) return null;
  const col = geo.attributes.color;
  const P = plainOf(pos), N = plainOf(nor), U = uv && uvSplit ? plainOf(uv) : null, us = uv?.itemSize;
  const SI = si ? plainOf(si) : null, SW = si ? plainOf(sw) : null, ss = si?.itemSize, ws = sw?.itemSize;
  const C = col ? plainOf(col) : null, cs = col?.itemSize;
  const cls = new Int32Array(n); // 칸을 뺀 묶음 열쇠: 주 뼈 · 면 방향(6쪽) · 그림 조각(uv 1/8 칸) · 꼭짓점 색 (칠한 묶음: 색이 다른 조각끼리 섞이면 얼룩진다)
  const ids = new Map(); // 묶음 열쇠 → 0부터 빽빽한 번호
  for (let i = 0; i < n; i++) {
    let b = 0;
    if (SI) { let w = SW[i * ws]; b = SI[i * ss]; for (let k = 1; k < 4; k++) { const wk = SW[i * ws + k]; if (wk > w) { w = wk; b = SI[i * ss + k]; } } } // 뼈 없는 굳은 묶음은 한 덩어리
    const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    const dir = ax >= ay && ax >= az ? (x > 0 ? 0 : 1) : ay >= az ? (y > 0 ? 2 : 3) : (z > 0 ? 4 : 5);
    const g = U ? Math.floor(U[i * us] * 8) * 8 + Math.floor(U[i * us + 1] * 8) : 0;
    const c = C ? Math.round(C[i * cs] * 15) * 256 + Math.round(C[i * cs + 1] * 15) * 16 + Math.round(C[i * cs + 2] * 15) : 0;
    const k = ((b * 6 + dir) * 4096 + (g & 4095)) * 4096 + c;
    cls[i] = ids.get(k) ?? ids.set(k, ids.size).get(k);
  }
  geo.computeBoundingBox();
  const { min } = geo.boundingBox;
  const size = geo.boundingBox.getSize(new THREE.Vector3()).length();
  const rel = new Float64Array(n * 3); // 묶음 모서리에서 잰 자리
  for (let i = 0; i < n; i++) { rel[i * 3] = P[i * 3] - min.x; rel[i * 3 + 1] = P[i * 3 + 1] - min.y; rel[i * 3 + 2] = P[i * 3 + 2] - min.z; }
  // 칸 → 대표 꼭짓점 찾기는 Map 대신 숫자 배열로 만든 표로: 고양이·몬스터를 만들 때 수십만 번 찾아 로딩의 큰 몫이었다 (2026-12-26)
  // 표 한 칸에는 그 칸에 처음 온 꼭짓점 번호(first)를 넣고, 대표(rep)·거리(best)는 그 번호 자리에 적는다. 같은 칸인지는 칸 번호(cells)와 cls 로 가린다
  let cap = 16;
  while (cap < n * 2) cap *= 2;
  const table = new Int32Array(cap), cells = new Int32Array(n), first = new Int32Array(n), rep = new Int32Array(n), best = new Float64Array(n);
  // 이음매: 같은 자리에 겹친 꼭짓점(uv·면 방향이 갈리는 곳). 양쪽이 다른 대표로 모이면 틈이 벌어져 안쪽 외곽선이 비쳤다 (고양이 머리의 갈색 선)
  const seam = new Uint8Array(n), q = size / 1e4;
  table.fill(-1);
  for (let i = 0; i < n; i++) {
    const x = Math.round(rel[i * 3] / q), y = Math.round(rel[i * 3 + 1] / q), z = Math.round(rel[i * 3 + 2] / q);
    let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35);
    h = (h ^ (h >>> 15)) & (cap - 1);
    for (let s; (s = table[h]) >= 0; h = (h + 1) & (cap - 1)) {
      if (Math.round(rel[s * 3] / q) === x && Math.round(rel[s * 3 + 1] / q) === y && Math.round(rel[s * 3 + 2] / q) === z) { seam[i] = seam[s] = 1; break; }
    }
    if (table[h] < 0) table[h] = i;
  }
  const flipped = (a, b, c) => { // 면이 꼭짓점 법선들과 반대쪽을 보나
    a *= 3; b *= 3; c *= 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    return (uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1])
      + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]) <= 0;
  };
  // 면 방향이 없는 꼭짓점(찌그러진 면·안 쓰는 점)은 맨 나중에: 대표가 되면 그 둘레가 까맣게 칠해진다 (단발머리 옆·후드티). 칸 크기와 상관없으니 한 번만 잰다
  const flat = new Uint8Array(n);
  for (let i = 0; i < n; i++) flat[i] = N[i * 3] || N[i * 3 + 1] || N[i * 3 + 2] ? 0 : 4;
  // 삼각형 목록은 미리 잡아 둔 두 배열(이번 것 cur · 가장 나은 것 kept)에 번갈아 쓴다: 칸 크기를 여덟 번 바꿔 보는 동안 목록을 새로 늘려 가며 만들지 않게
  let cur = new Uint32Array(idx.length), kept = new Uint32Array(idx.length), keptLen = -1;
  const build = (cell) => { // 돌려주는 값: cur 에 쓴 길이
    table.fill(-1);
    for (let i = 0; i < n; i++) {
      const fx = rel[i * 3] / cell, fy = rel[i * 3 + 1] / cell, fz = rel[i * 3 + 2] / cell; // 칸 번호는 0~400 (cell 은 크기의 1/400 이상)
      const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
      const at = (ix * 512 + iy) * 512 + iz, c = cls[i];
      const d = fx - ix - 0.5, e = fy - iy - 0.5, f = fz - iz - 0.5; // 칸 가운데에 가장 가까운 꼭짓점이 대표
      const dd = d * d + e * e + f * f - seam[i] + flat[i]; // 이음매 꼭짓점이 먼저 대표가 된다: 양쪽이 같은 자리로 모인다
      cells[i] = at;
      let h = Math.imul(at, 0x9e3779b1) ^ Math.imul(c, 0x85ebca6b);
      h = (h ^ (h >>> 15)) & (cap - 1);
      let s = table[h];
      while (s >= 0 && (cells[s] !== at || cls[s] !== c)) { h = (h + 1) & (cap - 1); s = table[h]; }
      if (s < 0) { table[h] = s = i; rep[i] = i; best[i] = dd; } else if (dd < best[s]) { rep[s] = i; best[s] = dd; }
      first[i] = s;
    }
    let len = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = rep[first[idx[t]]], b = rep[first[idx[t + 1]]], c = rep[first[idx[t + 2]]];
      if (a !== b && b !== c && a !== c && !(line && flipped(a, b, c))) { cur[len] = a; cur[len + 1] = b; cur[len + 2] = c; len += 3; }
    }
    return len;
  };
  let lo = size / 400, hi = size * maxCell;
  for (let k = 0; k < 8; k++) { // 칸 크기를 반씩 좁혀 목표 비율에 맞춘다
    const mid = Math.sqrt(lo * hi), len = build(mid);
    if (len / 3 > tris * ratio) lo = mid; else { hi = mid; const t = kept; kept = cur; cur = t; keptLen = len; }
  }
  if (keptLen < 0 || keptLen / 3 > tris * 0.8) return null;
  const g = new THREE.BufferGeometry();
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? kept.slice(0, keptLen) : new Uint16Array(kept.subarray(0, keptLen)), 1));
  return g;
}

// 묶은 몸의 숫자 배열을 내용이 똑같은 다른 캐릭터 것과 함께 쓴다 (같은 옷·체형이면 한 벌 0.3MB 짜리가 사람 수만큼 있었다).
// 배열만 같이 쓰고 속성(BufferAttribute)은 각자 것이라, 한 캐릭터를 치워도 남의 그래픽 자료는 그대로다. 만든 뒤 꼭짓점을 고치는 모양(꼬리 물결)에는 쓰면 안 된다
const ARRAYS = new Map(); // 종류:길이:지문 → 약한 참조 (아무도 안 쓰면 배열은 저절로 치워진다)
export function shareArrays(geo) {
  for (const a of [...Object.values(geo.attributes), geo.index]) {
    const arr = a?.array;
    if (!arr) continue;
    const bits = arr instanceof Float32Array ? new Uint32Array(arr.buffer, arr.byteOffset, arr.length) : arr; // 소수는 비트째로 (-0 과 0 도 가른다)
    let h = 0;
    for (let i = 0; i < bits.length; i++) h = Math.imul(h ^ bits[i], 0x01000193) + i | 0;
    const key = `${arr.constructor.name}:${arr.length}:${h}`;
    const old = ARRAYS.get(key)?.deref();
    if (!old) ARRAYS.set(key, new WeakRef(arr));
    else if (old !== arr) { // 내용이 정말 같은지 (콜백 없이 바로 견준다: 고양이 19마리 몸 배열을 견주는 데만 로딩에서 0.1초였다)
      let i = 0;
      while (i < arr.length && old[i] === arr[i]) i++;
      if (i === arr.length) a.array = old;
    }
  }
}

export function mergeSkinned(root, skip = () => false) {
  const outlines = [];
  const groups = new Map();
  const walk = (m) => {
    if (skip(m)) return;
    for (const c of m.children) walk(c);
    if (!m.isSkinnedMesh || m.userData.merged) return;
    if (m.userData.isOutline) { if (m.geometry.index && m.userData.thickness) outlines.push(m); return; }
    if (!mergeable(m)) return;
    const key = mergeKey(m.material);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  };
  walk(root);
  if (outlines.length > 1) {
    const T = Math.max(...outlines.map((o) => o.userData.thickness));
    const merged = skinnedBatch(outlines, outlineMaterial(T, outlines[0].userData.color, seamOf(outlines), true), (o) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', o.geometry.attributes.position.clone());
      g.setAttribute('normal', o.geometry.attributes.normal.clone());
      g.setIndex(o.geometry.index.clone());
      const src = o.geometry.attributes.noLine;
      const nl = new Float32Array(g.attributes.position.count);
      for (let i = 0; i < nl.length; i++) nl[i] = 1 - (1 - (src ? src.getX(i) : 0)) * (o.userData.thickness / T);
      g.setAttribute('noLine', new THREE.BufferAttribute(nl, 1));
      copySeam(g, o.geometry);
      return g;
    }, root);
    merged.name = '외곽선';
    merged.userData.isOutline = true;
    merged.raycast = () => {};
    for (const o of outlines) { if (o.parent.userData.outline === o) o.parent.userData.outline = merged; o.removeFromParent(); letGo(o); }
  }
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const paint = key[0] === 'p';
    const merged = skinnedBatch(list, paint ? paintMaterial(list[0].material.side, true, !!list[0].material.userData.soft) : list[0].material, (m) => mergePart(m, paint), root);
    merged.name = '묶음';
    merged.userData.toon = true;
    merged.userData.outline = list.find((m) => m.userData.outline)?.userData.outline;
    for (const m of list) { m.removeFromParent(); letGo(m); m.skeleton.dispose(); }
  }
}

// 뼈대 셈(THREE.Skeleton.update)을 바꿔, 뼈가 하나도 안 움직인 장면에는 뼈 그림을 그래픽 장치에 다시 올리지 않는다 (먼 몬스터·친구는 두 장면에 한 번만 움직인다)
// hides(i): 참이면 그 뼈에 붙은 조각을 크기 0으로 접어 안 보이게 한다 (batchRigid)
const BONE = new THREE.Matrix4();
function updateBones() {
  const { bones, boneInverses, boneMatrices: out } = this;
  let moved = false;
  for (let i = 0; i < bones.length; i++) {
    const hide = this.hides?.(i);
    if (!hide) BONE.multiplyMatrices(bones[i]?.matrixWorld ?? IDENTITY, boneInverses[i]);
    for (let k = 0; k < 16; k++) {
      const v = hide ? 0 : Math.fround(BONE.elements[k]);
      if (out[i * 16 + k] !== v) { out[i * 16 + k] = v; moved = true; }
    }
  }
  if (moved && this.boneTexture) this.boneTexture.needsUpdate = true;
}
THREE.Skeleton.prototype.update = updateBones;

// 몬스터용: 굳은(휘지 않는) 부품을 재질마다 한 메시로 묶는다. 몬스터는 동작이 부품 하나하나를 직접 움직여서 미리 자리를 구워 넣을 수 없으므로,
// 부품 자체를 뼈로 삼는다 (부품은 장면에 그대로 남아 움직이고, 묶은 메시가 그 자리를 따라 그린다). 깍깍이 한 마리 그리기 129번 → 20번 안팎.
// 부품은 숨기지 않고 그리는 층(layers)만 바꿔 둔다: 동작이 부품을 숨기면(visible) 묶은 메시에서도 그 조각을 크기 0으로 접어 안 보이게 한다.
// 돌려주는 값: 묶은 메시들 (화면 밖이면 통째로 숨기라고: 묶은 메시는 스스로 화면 밖인지 가리지 못한다)
// shortcut: 묶은 뒤에 부품의 도형·재질을 바꿔 끼우면 반영되지 않는다 (지금 몬스터는 만들 때만 바꾼다), 그런 동작이 생기면 그 부품에 userData.noBatch 를 준다
// shortcut: 묶은 뒤 새로 붙는 부품은 묶이지 않고 따로 그린다
// skip: 이 부품 아래는 묶지 않는다 (캐릭터가 손에 든 도구처럼 나중에 바꿔 끼우는 것)
// paint: 텍스처 없는 툰 재질은 색을 꼭짓점 색으로 옮겨 색이 달라도 한 메시로 (몸 mergeMeshes 와 같은 방식). 손에 든 도구는 부품마다 재질이 따로라 이게 없으면 거의 안 묶인다
// ownPaint: 칠한 메시에 따로 재질을 주고 번쩍임(emissive)을 원래 부품 재질에서 따라 받는다
// (몬스터: 맞으면 부품 재질마다 emissive 로 번쩍이는데, 칠한 재질은 모두가 함께 써서 그대로면 안 번쩍이거나 다 같이 번쩍인다)
export function batchRigid(root, skip, { paint = false, ownPaint = false } = {}) {
  root.updateWorldMatrix(true, true);
  const shown = (o) => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === root) break; } return true; };
  const rootSign = Math.sign(root.matrixWorld.determinant());
  const groups = new Map();
  root.traverse((m) => {
    if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.userData.batched || m.userData.noBatch || !shown(m)) return;
    if (skip) for (let p = m; p !== root; p = p.parent) if (skip(p)) return;
    if (m.userData.isOutline && m.parent?.userData.noBatch) return; // 묶지 않을 부품의 외곽선도 함께 뺀다
    const mat = m.material;
    // 몸에 붙인 비치는 그림 가운데 늘 같은 그림인 것(양쪽 볼·흰자)은 묶는다. 눈·입은 표정마다 그림을 바꿔 끼우므로 묶지 않는다
    const decal = ownPaint && mat.transparent && mat.map && !mat.depthWrite && (m.name === '볼' || m.name === '흰자' || m.userData.pack);
    const pack = decal || (ownPaint && m.userData.pack); // pack: 재질을 함께 쓰는 비치는 부품 (소금쟁이 발밑 물자국)
    if (Array.isArray(mat) || (mat.transparent && !pack) || !m.geometry.attributes.normal) return;
    // 표준 외곽선은 두께가 달라도 한 메시로 (두께는 꼭짓점 값 noLine 으로), 그 밖에는 재질이 같은 것끼리
    const line = m.userData.isOutline && m.userData.thickness && mat ===outlineMaterial(m.userData.thickness, m.userData.color);
    const painted = !line && paint && mergeable(m) && paintable(mat);
    // 몬스터 눈: 외곽선 없는 부품이라 툰 재질로 안 바뀐다. 색만 다르므로 꼭짓점에 칠해 한 메시로 (눈 하나에 흰자·눈동자·반짝 점을 따로 그려 깍깍이는 14번 중 6번이 눈이었다)
    const eye = ownPaint && m.name === '눈' && !mat.transparent && !mat.map && (mat.isMeshBasicMaterial || (mat.isMeshStandardMaterial && !mat.metalness && !mat.emissive.getHex()));
    const key = line ? `o${m.userData.color}` : decal ? `d${mat.map.uuid}:${m.renderOrder}` : eye ? `e${mat.type}${mat.side}${m.userData.noRed ? 'n' : ''}:${m.renderOrder}` : painted ? `p${mat.side}${mat.userData.soft ? 's' : ''}${m.userData.noRed ? 'n' : ''}:${m.renderOrder}` /* noRed: 번쩍임이 묶음마다 한 값이라, 화나도 안 붉어지는 부품은 따로 */ : `${mat.id}:${m.renderOrder}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  });
  const out = [];
  const bones = [], glows = []; // 묶음들이 뼈대 하나를 함께 쓴다: 따로 두면 몬스터 한 마리에 뼈 그림을 매 장면 대여섯 장씩 올렸다
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const first = bones.length;
    bones.push(...list);
    const line = key[0] === 'o';
    const eye = key[0] === 'e';
    const painted = eye || key[0] === 'p';
    const T = line ? Math.max(...list.map((m) => m.userData.thickness)) : 0;
    const parts = list.map((m, b) => {
      const src = m.geometry;
      const n = src.attributes.position.count;
      const g = painted ? mergePart(m, true) : new THREE.BufferGeometry();
      if (!painted) {
        g.setAttribute('position', src.attributes.position.clone());
        g.setAttribute('normal', src.attributes.normal.clone());
      }
      const idx = src.index ? Array.from(src.index.array) : [...Array(n).keys()];
      // 좌우를 뒤집어 붙인 부품(크기가 음수)은 면 방향이 반대라 삼각형 꼭짓점 순서를 바꿔 둔다
      if (Math.sign(m.matrixWorld.determinant()) !== rootSign) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
      g.setIndex(idx);
      if (line) {
        const k = m.userData.thickness / T, nl = new Float32Array(n), at = src.attributes.noLine;
        for (let i = 0; i < n; i++) nl[i] = 1 - (1 - (at ? at.getX(i) : 0)) * k;
        g.setAttribute('noLine', new THREE.BufferAttribute(nl, 1));
      } else if (!painted) {
        g.setAttribute('uv', src.attributes.uv?.clone() ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2));
        if (m.material.vertexColors) g.setAttribute('color', src.attributes.color?.clone() ?? new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      }
      const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = first + b; sw[i * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      return g;
    });
    const mat0 = list[0].material;
    const own = eye && mat0.isMeshBasicMaterial ? new THREE.MeshBasicMaterial({ vertexColors: true, side: mat0.side }) : eye ? new THREE.MeshStandardMaterial({ vertexColors: true, side: mat0.side, roughness: list.reduce((a, m) => a + m.material.roughness, 0) / list.length }) : painted && ownPaint ? paintMaterial(mat0.side, true, !!mat0.userData.soft).clone() : null; // 셰이더는 같아 새로 짓지 않는다
    const mesh = new THREE.SkinnedMesh(mergeGeometries(parts),
      line ? outlineMaterial(T, list[0].userData.color, null, true) : own ?? (painted ? paintMaterial(mat0.side, true, !!mat0.userData.soft) : mat0.userData.skinTwin?.() ?? mat0));
    mesh.name = '묶음';
    mesh.renderOrder = list[0].renderOrder;
    if (key[0] === 'd' && mesh.renderOrder > 0) mesh.renderOrder -= 0.5; // 묶음은 자리가 발밑이라 눈보다 뒤라는 보장이 없다: 흰자가 눈동자를 덮지 않게 먼저 그린다
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.userData.batched = mesh.userData.toon = mesh.userData.merged = true; // merged: 캐릭터가 동작을 바꿀 때마다 도는 mergeSkinned 가 다시 묶지 않게 (꼭짓점 색을 잃어 하얗게 된다)
    mesh.userData.anyShown = () => list.some(shown); // 조각이 하나라도 보이는지: 모두 숨었으면 그리지 않게 (plaza-monsters.js)
    mesh.userData.isOutline = !!list[0].userData.isOutline; // 이미 합쳐 둔 외곽선(두께 값 없음)도 외곽선이다: 외곽선 끄기가 통하게
    root.add(mesh);
    if (own?.emissive) glows.push([own, mat0]);
    for (const m of list) { m.userData.batched = true; m.layers.set(1); } // 카메라는 0번 층만 그린다
    out.push(mesh);
  }
  if (!out.length) return out;
  const sk = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  sk.hides = (i) => !shown(bones[i]);
  sk.update = () => {
    updateBones.call(sk);
    for (const [own, mat] of glows) own.emissive.copy(mat.emissive); // 그릴 때마다 (번쩍임은 모든 부품에 같은 값으로 걸린다)
  };
  for (const mesh of out) mesh.bind(sk, IDENTITY);
  return out;
}
