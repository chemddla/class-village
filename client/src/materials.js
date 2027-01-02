// 만화풍 재질과 "둥근 지평선" 효과
import * as THREE from 'three';
import { SHAPES, BINS, NUM, UNIT, takeShape, freeShape } from './shadow-shape.js';
import { CARD_GLSL, LINE_REACH, grainOf, leafKind } from './trees.js'; // 잎가지 판에 두르는 외곽선
import { stony } from './stones.js';
import { surfaced } from './surface.js';
import { weld, indexedNormals } from './weld.js';
export { indexedNormals };
import { WIND } from './clouds.js';
import { TERRAIN, terrainData, terrainH, DESERT_TERRAIN, desertTerrainData, MOUNT_TERRAIN, mountTerrainData } from '../../shared/world.js';
import { MOUNT_TOP } from '../../shared/mountain.js';

// 땅 높이(언덕): 1m 격자를 텍스처로 올려 셰이더가 정점마다 읽는다 (반정밀도 + 선형 보간이라 한 번만 읽음)
const heightTex = (g) => {
  const half = new Uint16Array(g.length);
  for (let i = 0; i < g.length; i++) half[i] = THREE.DataUtils.toHalfFloat(g[i]);
  const tex = new THREE.DataTexture(half, TERRAIN.n, TERRAIN.n, THREE.RedFormat, THREE.HalfFloatType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
};
const terrainTex = heightTex(terrainData());

// 둥근 정도 (클수록 멀리 있는 땅이 더 많이 내려감)
// yaw: 카메라가 돈 각도의 (sin, cos). 보는 방향으로는 많이, 옆으로는 조금 내려간다
export const CURVE = { strength: 0.0065, center: new THREE.Vector2(0, 0), yaw: new THREE.Vector2(0, 1) };
// 풀잎 흔들림·구름 그림자·물결이 함께 쓰는 시간(초)
export const TIME = { value: 0 };
// 캐릭터를 가리는 것 뚫어 보기: 화면에서 캐릭터 둘레(xy 픽셀, z 반지름 픽셀) 안에 있으면서 캐릭터보다 카메라에 가까운 것은
// 점점이 비워 비쳐 보이게 한다. 나무는 한 재질을 여러 그루가 나눠 쓰는 InstancedMesh 라 재질 투명도 대신 셰이더에서 거른다
export const HOLE = { center: new THREE.Vector3(0, 0, 0), depth: { value: 0 } };
// 윤곽선 최소 두께: 카메라에서 1m 떨어질 때마다 이만큼(m). 안티에일리어싱 없이 해상도 1배(가벼운 모드)면 먼 윤곽선이
// 1픽셀보다 얇아져 끊긴 점선처럼 보인다 → main.js 가 화면 약 1픽셀이 되게 매 장면 맞춘다 (0이면 평소 두께 그대로)
export const OUTLINE_MIN = { value: 0 };
// 눈 오는 날 위를 보는 면(지붕·바위·소품 윗면)에 쌓인 눈 · 풀·들꽃은 묻힌다 0~1 (main.js 가 땅의 눈과 함께 채운다, 집 안은 0)
export const OBJ_SNOW = { value: 0 };
// 땅에 드리운 구름 그림자 진하기 0~1 (weather.js 가 채운다: 흐린 날·밤에는 옅게, 건물 안은 0)
export const CLOUD_SHADE = { value: 1 };
// 땅에 구워 둔 햇빛 그림자 (ground-shadow.js 가 채운다): map·old 지금·앞 그림 · box 그림이 덮는 땅 (가운데 x, z, 1/한 변) · mix 앞 → 지금으로 바뀐 정도 · k 짙기 (0 이면 안 읽는다)
// lean: 높이 1m 가 드리우는 그림자의 방향·길이 (발밑 동그라미를 늘인다, footShadow)
const noShade = new THREE.DataTexture(new Uint8Array(4), 1, 1);
noShade.needsUpdate = true;
export const SUN_SHADE = { map: { value: noShade }, old: { value: noShade }, box: { value: new THREE.Vector3() }, oldBox: { value: new THREE.Vector3() }, mix: { value: 1 }, k: { value: 0 }, lean: { value: new THREE.Vector2() }, none: noShade };
const buryMats = new Set(); // 눈에 묻히는 풀·꽃·덤불 재질: 다 묻히면 아예 안 그린다 (오그라든 삼각형도 꼭짓점 계산은 든다)
export function setObjSnow(k) {
  OBJ_SNOW.value = k;
  for (const m of buryMats) m.visible = k < 1;
}
const uniforms = {
  uOutlineMin: OUTLINE_MIN,
  uHole: { value: HOLE.center },
  uHoleDepth: HOLE.depth,
  uCurve: { value: CURVE.strength },
  uCurveCenter: { value: CURVE.center },
  uCurveYaw: { value: CURVE.yaw },
  uTime: TIME,
  uObjSnow: OBJ_SNOW,
  uCloudShade: CLOUD_SHADE,
  uSunMap: SUN_SHADE.map, uSunOld: SUN_SHADE.old, uSunBox: SUN_SHADE.box, uSunOldBox: SUN_SHADE.oldBox, uSunMix: SUN_SHADE.mix, uSunK: SUN_SHADE.k, uSunLean: SUN_SHADE.lean,
  uTerrain: { value: terrainTex },
  uTerrainInfo: { value: new THREE.Vector3(TERRAIN.x0, TERRAIN.z0, TERRAIN.step * TERRAIN.n) },
};

// 사막에 들어가면 셰이더가 읽는 높이 지도를 사막 것으로, 나오면 마을 것으로 바꾼다 (두 곳이 한 화면에 함께 보이는 일은 없다). 사막 것은 처음 들어갈 때 만든다
// which: false 마을 · true 사막 · 'mount' 설산. 설산은 마을 언덕보다 훨씬 높아, 화면 밖 거르기의 둘레 공도 그만큼 위로 늘린다 (liftMax)
let desertTex = null, mountTex = null, liftMax = TERRAIN.max;
export const GROUND = { step: 0.5 }; // 지금 땅 그물의 칸 (m): 마을 0.5 (village.js) · 사막·설산 2 (높이 지도와 같은 칸). 꼭짓점은 늘 이 배수 자리에 있다
export function setTerrain(which) {
  const snow = which === 'mount', T = snow ? MOUNT_TERRAIN : which ? DESERT_TERRAIN : TERRAIN;
  uniforms.uTerrain.value = snow ? mountTex ??= heightTex(mountTerrainData()) : which ? desertTex ??= heightTex(desertTerrainData()) : terrainTex;
  uniforms.uTerrainInfo.value.set(T.x0, T.z0, T.step * T.n);
  GROUND.step = T === TERRAIN ? 0.5 : T.step;
  liftMax = snow ? MOUNT_TOP : TERRAIN.max;
  lastCull.left = 0; // 둘레 공을 다음 장면에 다시 센다
}

// 밤 가로등 빛: 모든 툰 재질(캐릭터·물체·건물)이 가까운 등 LAMP_N 개에 실제로 밝아진다 (진짜 조명은 무거워서 대신 셰이더에서 거리만 잰다)
// LAMPS[i] = (카메라 기준 자리 xyz, 1/반지름²) · LAMP_TINT[i] = (빛 색 rgb, 세기) · LAMPS[LAMP_N].x = 켜진 등이 있는지 (0 이면 통째로 건너뛴다). decor.js 가 채운다
export const LAMP_N = 8;
export const LAMPS = Array.from({ length: LAMP_N + 1 }, () => new THREE.Vector4());
export const LAMP_TINT = Array.from({ length: LAMP_N }, () => new THREE.Vector4(1, 0.78, 0.45, 0));
THREE.ShaderChunk.lamp_fragment = `if (uLamps[${LAMP_N}].x > 0.0) {
  vec3 lampL = vec3(0.0);
  for (int i = 0; i < ${LAMP_N}; i++) { vec3 d = -vViewPosition - uLamps[i].xyz; float k = max(0.0, 1.0 - dot(d, d) * uLamps[i].w); vec3 c = uLampTint[i].rgb * (k * k * uLampTint[i].a); lampL += c * c; }
  gl_FragColor.rgb += diffuseColor.rgb * min(sqrt(lampL), vec3(1.0)); // 제곱해 더한 뒤 제곱근: 그냥 더하면 빛 여럿이 겹친 빈 자리가 불 바로 옆보다 밝아진다
}`;
// 재질마다 uniform 을 복사할 때 배열은 얕게 복사되어(slice) 같은 Vector4 들을 함께 본다
THREE.ShaderLib.toon.uniforms.uLamps = { value: LAMPS };
THREE.ShaderLib.toon.uniforms.uLampTint = { value: LAMP_TINT };
THREE.ShaderLib.toon.fragmentShader = THREE.ShaderLib.toon.fragmentShader
  .replace('#include <common>', `#include <common>\nuniform vec4 uLamps[${LAMP_N + 1}];\nuniform vec4 uLampTint[${LAMP_N}];`)
  .replace('#include <fog_fragment>', '#include <lamp_fragment>\n#include <fog_fragment>');

// 움직이는 빛(반딧불이 꽁무니 등): 몬스터가 매 화면 자기 빛을 GLOWS 에 적어 두면 decor.js 가 가까운 것을 등 칸에 함께 넣는다
// { p: 월드 자리(Vector3, 둥근 지평선 적용 전), r: 반지름, tint: [r, g, b], k: 세기, at: 마지막으로 적은 시각(performance.now) }
// 잠깐(0.3초) 안 적으면 사라진 것으로 보고 뺀다 (몬스터가 없어지거나 숨어도 빛이 남지 않게)
export const GLOWS = new Set();
export function liveGlows(now = performance.now()) {
  const out = [];
  for (const g of GLOWS) { if (now - g.at > 300) GLOWS.delete(g); else if (g.k > 0) out.push(g); }
  return out;
}
// 꾸밈 빛이 없는 화면(몬스터 시안 등)에서 GLOWS 만으로 등 칸을 채운다
export function fillGlowLamps(cam) {
  const gl = liveGlows();
  const v = new THREE.Vector3();
  for (let i = 0; i < LAMP_N; i++) {
    const g = gl[i];
    if (!g) { LAMPS[i].set(0, 0, 1e5, 1); LAMP_TINT[i].w = 0; continue; }
    v.copy(g.p).applyMatrix4(cam.matrixWorldInverse);
    LAMPS[i].set(v.x, v.y, v.z, 1 / (g.r * g.r));
    LAMP_TINT[i].set(g.tint[0], g.tint[1], g.tint[2], g.k);
  }
  LAMPS[LAMP_N].x = gl.length ? 1 : 0;
}

// 둥근 지평선만큼 내려가는 양 (땅 높이는 빼고)
export function curveOnly(x, z) {
  const dz = z - CURVE.center.y;
  const dx = x - CURVE.center.x;
  const { x: sn, y: cs } = CURVE.yaw;
  const f = dx * sn + dz * cs;
  const sd = dx * cs - dz * sn;
  return (f * f * 0.8 + sd * sd * 0.25) * CURVE.strength;
}
// 화면 밖 계산용 (캐릭터·이름표·몬스터처럼 이 재질을 쓰지 않는 것에 같은 효과 적용): 둥근 지평선만큼 내리고 언덕 높이만큼 올린다
// (셰이더도 똑같이 하므로, 땅 위에 그리는 것은 평평한 땅 기준 높이에서 이 값을 빼면 언덕 위에 선다)
export function curveDrop(x, z) {
  return curveOnly(x, z) - terrainH(x, z);
}
export { terrainH };

// 둥근 지평선 너머 땅에 가리지 않고 보이는 가장 먼 거리(m, 키 1m쯤 되는 것 기준). main 이 매 장면 viewReach 로 정한다
// 키 큰 것(나무)은 이보다 더 멀리서도 꼭대기가 보이니 칸마다 tall(m)을 더해 견준다
export const VIEW = { reach: 1e9, eye: null }; // eye: 카메라 자리 (main.js 가 넣는다, 눈 거리로 모양을 고르는 칸용)
export const TREE_TALL = 22; // 나무(키 5~6m)는 보이는 거리에 이만큼 더해 견준다
// 카메라 거리 배율(zoom × 세로 화면 배율)과 화면 비율(가로/세로)로 보이는 거리를 어림한다.
// 땅에 가리는지까지 따져 잰 값(FOV 38°, 둥근 지평선 세기 0.0065, 카메라 각도 0.3~1.3 중 가장 먼 것)을 넉넉히 덮는다:
//   키 1.2m — 4:3 은 배율 1·2·3 에서 55·69·93m, 16:9 는 60·86·107m, 2.2:1 은 62·92·119m. 키 6m 나무는 여기에 약 +20m
// 카메라 거리·시야각·둥근 지평선 세기를 바꾸면 다시 재야 한다
// × 0.7: 다 보이는 거리보다 줄여 그린다 (안개 속 먼 것만 빠져 거의 티가 안 나는데, 마을에서 그리기 횟수·삼각형 약 −20%, 그리기 시간 −22%)
const VIEW_SCALE = 0.7;
export const viewReach = (zoom, aspect) => (35 + 25 * zoom) * Math.sqrt(Math.max(1, aspect / 1.33)) * VIEW_SCALE;
// 둥근 지평선 세기 바꾸기 (대결장 1인칭은 0: 눈높이에서 곧게 쏜 화살이 멀어질수록 아래로 내려 그려지지 않게)
export const CURVE_STRENGTH = CURVE.strength;
export function setCurveStrength(s) {
  CURVE.strength = s;
  uniforms.uCurve.value = s;
}
export function setCurveCenter(x, z, yaw = 0) {
  CURVE.center.set(x, z);
  CURVE.yaw.set(Math.sin(yaw), Math.cos(yaw));
}

// 4단계 명암 (캐릭터 toon.js와 같은 톤: 가장 어두운 단도 55% 밝기라 그늘이 칙칙하지 않음)
const gradient = (() => {
  const data = new Uint8Array([140, 185, 225, 255]);
  const tex = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

// 흘러가는 구름 그림자: 하늘 구름과 같은 바람(WIND)을 따라 흐르며 모양이 천천히 바뀌는 부드러운 얼룩 (0 맑음 ~ 1 그늘)
const CLOUD_GLSL = `
uniform float uTime;
uniform float uCloudShade;
varying vec2 vCvWorld;
float cloudShade(vec2 p) {
  vec2 q = (p - vec2(${(WIND.x * WIND.shadow).toFixed(3)}, ${(WIND.z * WIND.shadow).toFixed(3)}) * uTime) * 0.055;
  float n = sin(q.x * 2.1 + sin(q.y * 1.3 + uTime * 0.021)) * sin(q.y * 1.7 + sin(q.x * 0.9 + 1.3 - uTime * 0.017));
  n += 0.45 * sin(q.x * 4.3 - q.y * 3.1 + 2.0);
  return smoothstep(0.32, 0.9, n) * uCloudShade;
}
uniform sampler2D uSunMap;
uniform sampler2D uSunOld;
uniform vec3 uSunBox;
uniform vec3 uSunOldBox;
uniform float uSunMix;
uniform float uSunK;
// 그림 가장자리로 갈수록 옅어진다 (멀리서 그림자가 뚝 끊겨 보이지 않게)
float sunRead(sampler2D map, vec3 box, vec2 p) {
  vec2 q = (p - box.xy) * box.z;
  return texture2D(map, q + 0.5).r * (1.0 - smoothstep(0.4, 0.5, max(abs(q.x), abs(q.y))));
}
float sunShade(vec2 p) {
  float s = sunRead(uSunMap, uSunBox, p);
  if (uSunMix < 1.0) s = mix(sunRead(uSunOld, uSunOldBox, p), s, uSunMix);
  return s * uSunK;
}`;

// 눈이 쌓이는 얼룩 (village.js snowGround 와 같은 무늬라 땅·지붕·풀이 같은 자리부터 하얘진다)
const SNOW_PATCH_GLSL = `
float snowPatch(vec2 p, float k) {
  float n = 0.5 + 0.25 * sin(p.x * 0.9 + sin(p.y * 0.7) * 2.0) + 0.25 * sin(p.y * 1.1 + sin(p.x * 0.5) * 2.0);
  return smoothstep(n - 0.2, n + 0.2, k * 1.4 - 0.2);
}`;
// 낮은 풀·꽃·덤불: 눈이 쌓이면 뿌리(y=0) 쪽으로 오그라들어 눈에 묻힌다 (인스턴스 자리마다)
const BURY_GLSL = `
#ifdef USE_INSTANCING
if (uObjSnow > 0.0) transformed *= 1.0 - snowPatch((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz, uObjSnow);
#endif`;

// 바람: 높이의 제곱만큼 끝이 휘청 (풀잎·꽃). 자리마다 박자가 달라 물결처럼 번진다. 방향은 세계 기준으로 일정하게
const WIND_GLSL = `
#ifdef USE_INSTANCING
vec3 wIP = instanceMatrix[3].xyz;
#else
vec3 wIP = vec3(0.0);
#endif
float wH = max(transformed.y, 0.0);
float wPh = uTime * 1.7 - wIP.x * 0.32 - wIP.z * 0.21;
float wGust = sin(wPh) * 0.55 + sin(wPh * 2.7 + wIP.z) * 0.2 + 0.4;
vec3 wDir = vec3(1.0, 0.0, 0.45) * wGust * wH * wH * 1.6;
#ifdef USE_INSTANCING
wDir = transpose(mat3(instanceMatrix)) * wDir / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
#endif
transformed += wDir;
transformed.y -= wGust * wGust * wH * wH * 0.25;`;

// 나무 흔들림: 잎 덩어리가 줄기 위(1m)부터 높이에 비례해 살짝 기울었다 돌아옴. 자리마다 박자가 달라 숲이 물결치듯
// 꼭대기에서도 몇 cm 정도만 움직여 자연스럽게. 외곽선도 같은 식으로 움직여야 어긋나지 않는다
const SWAY_GLSL = `
#ifdef USE_INSTANCING
vec3 sIP = instanceMatrix[3].xyz;
#else
vec3 sIP = modelMatrix[3].xyz; // 따로 그리는 나무(과일나무)도 자리마다 박자가 다르게
#endif
float sH = max(transformed.y - 1.0, 0.0);
float sPh = uTime * 1.1 - sIP.x * 0.21 - sIP.z * 0.17;
float sG = sin(sPh) * 0.7 + sin(sPh * 2.3 + sIP.x) * 0.3;
vec3 sDir = vec3(1.0, 0.0, 0.45) * sG * sH * 0.05;
#ifdef USE_INSTANCING
sDir = transpose(mat3(instanceMatrix)) * sDir / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
#endif
transformed += sDir;`;
// 늘어진 가지 (늪 버드나무 willowCanopy · 낙우송 이끼): 머리는 거의 그대로, 가지 아래로 갈수록(축에서 0.45m 밖, y 2.3 아래) 그네처럼 크게 흔들리고
// 끝으로 갈수록 박자가 조금 늦어 물결처럼 휘날린다 (그대로 SWAY_GLSL 을 쓰면 머리가 출렁이고 가지는 막대처럼 따라 움직여 우스꽝스러웠다)
const HANG_GLSL = `
#ifdef USE_INSTANCING
vec3 sIP = instanceMatrix[3].xyz;
#else
vec3 sIP = modelMatrix[3].xyz;
#endif
float sHang = pow(max(2.3 - transformed.y, 0.0), 1.2) * smoothstep(0.4, 0.55, length(transformed.xz));
float sPh = uTime * 1.1 - sIP.x * 0.21 - sIP.z * 0.17 - sHang * 1.3;
float sG = sin(sPh) * 0.7 + sin(sPh * 2.3 + sIP.x) * 0.3;
vec3 sDir = vec3(1.0, 0.0, 0.45) * sG * (max(transformed.y - 1.8, 0.0) * 0.25 + sHang * 2.2) * 0.05;
sDir.xz += vec2(sin(uTime * 2.3 + transformed.x * 5.0 + sIP.z), cos(uTime * 1.9 + transformed.z * 5.0 + sIP.x)) * sHang * 0.025; // 가닥마다 따로 살랑
#ifdef USE_INSTANCING
sDir = transpose(mat3(instanceMatrix)) * sDir / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
#endif
transformed += sDir;`;

// pre: 정점 위치를 휘기 전에 끼워 넣을 셰이더 코드 (외곽선 부풀리기 등)
// clouds: 구름 그림자를 드리울지 (빛을 받는 툰 재질만)
function addCurve(material, pre = '', key = 'curved', { clouds = false } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    // 땅(y<0.25)은 거르지 않는다: 발 앞 땅은 늘 캐릭터보다 가깝다. 구멍 안도 30%는 남겨 무엇이 있는지는 보이게
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uHole;\nuniform float uHoleDepth;\nvarying float vHoleZ;\nvarying float vHoleY;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (uHole.z > 0.0 && vHoleY > 0.25 && vHoleZ < uHoleDepth - 0.7) {
  float keep = mix(0.3, 1.0, smoothstep(0.55, 1.0, length(gl_FragCoord.xy - uHole.xy) / uHole.z));
  if (keep < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
}`);
    if (clouds) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${CLOUD_GLSL}\nuniform float uObjSnow;\nvarying float vObjSnowUp;\n${SNOW_PATCH_GLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
#ifndef NO_OBJ_SNOW
if (uObjSnow > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), smoothstep(0.35, 0.75, vObjSnowUp) * snowPatch(vCvWorld, uObjSnow) * 0.9); // 눈 없는 날은 건너뛴다
#endif`)
        .replace('#include <fog_fragment>', `float cloudK = cloudShade(vCvWorld);
gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.85, 0.96), cloudK);
if (uSunK > 0.0 && vHoleY < 0.6) gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.6, 0.68, 0.86), sunShade(vCvWorld) * (1.0 - cloudK * 0.5) * (1.0 - smoothstep(0.25, 0.6, vHoleY))); // 땅과 땅에 붙은 것만
#include <fog_fragment>`);
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uOutlineMin;
uniform float uCurve;
uniform vec2 uCurveCenter;
uniform vec2 uCurveYaw;
uniform float uTime;
uniform float uObjSnow;
varying float vObjSnowUp;
${SNOW_PATCH_GLSL}
uniform sampler2D uTerrain;
uniform vec3 uTerrainInfo;
varying vec2 vCvWorld;
varying float vHoleZ;
varying float vHoleY;
float terrainH(vec2 p) {
  vec2 uv = (p - uTerrainInfo.xy) / uTerrainInfo.z + 0.5 / ${TERRAIN.n.toFixed(1)};
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
  return textureLod(uTerrain, uv, 0.0).r;
}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${pre}`)
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 cvWorld = modelMatrix * mvPosition;${clouds ? `
#ifdef USE_INSTANCING
vObjSnowUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal).y;
#else
vObjSnowUp = normalize(mat3(modelMatrix) * objectNormal).y;
#endif` : ''}
vCvWorld = cvWorld.xz;
vHoleY = cvWorld.y;
float cvDz = cvWorld.z - uCurveCenter.y;
float cvDx = cvWorld.x - uCurveCenter.x;
float cvF = cvDx * uCurveYaw.x + cvDz * uCurveYaw.y;
float cvS = cvDx * uCurveYaw.y - cvDz * uCurveYaw.x;
cvWorld.y -= (cvF * cvF * 0.8 + cvS * cvS * 0.25) * uCurve;
cvWorld.y += terrainH(cvWorld.xz);
mvPosition = viewMatrix * cvWorld;
vHoleZ = -mvPosition.z;
gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  // 같은 종류는 셰이더를 한 번만 만들도록
  material.customProgramCacheKey = () => key;
  return material;
}

export function toon(color, opts = {}) {
  return addCurve(new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...opts }), '', 'curved-toon', { clouds: true });
}

// 바람에 살랑이는 툰 재질 (풀잎·들꽃). 도형은 뿌리가 y=0, 위로 자라게 만든다
// bury: false 면 눈이 쌓여도 묻히지 않는다 (설산의 마른 풀·잔가지: 늘 눈이 가득이라 묻히게 두면 아예 안 보인다)
export function windToon(color, { bury = true, ...opts } = {}) {
  const m = addCurve(new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...opts }), bury ? `${WIND_GLSL}\n${BURY_GLSL}` : WIND_GLSL, bury ? 'curved-wind' : 'curved-wind-dry', { clouds: true });
  if (bury) buryMats.add(m);
  return m;
}

// 물가 부들: 키가 커서 풀잎 바람(높이²)을 쓰면 이삭이 늘어난다. 높이에 비례해 통째로 기울어 모양이 그대로 (한 덩어리 메시라 자리는 도형 좌표로)
const REED_GLSL = `
float rPh = uTime * 1.3 - transformed.x * 0.4 - transformed.z * 0.3;
#ifdef USE_INSTANCING
rPh -= instanceMatrix[3].x * 0.32 + instanceMatrix[3].z * 0.21; // 늪 갈대 포기마다 박자를 다르게 (모두 한꺼번에 흔들리지 않게)
#endif
float rG = sin(rPh) * 0.6 + sin(rPh * 2.3 + transformed.z) * 0.2 + 0.3;
transformed.xz += vec2(1.0, 0.45) * rG * max(transformed.y, 0.0) * 0.12;`;
export function reedToon(color, opts = {}) {
  return addCurve(new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...opts }), REED_GLSL, 'curved-reed', { clouds: true });
}

// 눈이 쌓이면 묻히는 낮은 덤불·꽃 (인스턴스로 그리고, 도형은 뿌리가 y=0)
export function buryToon(color, opts = {}) {
  const m = addCurve(new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...opts }), BURY_GLSL, 'curved-bury', { clouds: true });
  buryMats.add(m);
  return m;
}
// 눈이 안 쌓이는 툰 재질 (강·바다·연못 물)
export function noSnow(mat) {
  const base = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, r) => { base(shader, r); shader.fragmentShader = '#define NO_OBJ_SNOW\n' + shader.fragmentShader; };
  mat.customProgramCacheKey = () => `${key}-nosnow`;
  return mat;
}

// 바람에 살짝 흔들리는 나무 잎 (도형은 뿌리가 y=0)

export function swayToon(color, opts = {}) {
  return addCurve(new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...opts }), SWAY_GLSL, 'curved-sway', { clouds: true });
}
// 늘어진 가지가 그네처럼 흔들리는 잎 (늪 버드나무). 외곽선은 addOutline(…, { sway: 'hang' })
export function hangToon(color, opts = {}) {
  return addCurve(new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...opts }), HANG_GLSL, 'curved-hang', { clouds: true });
}

export function basic(color, opts = {}) {
  // forceSinglePass: 양면 반투명은 three 가 뒷면·앞면 두 번에 나눠 그리며 그때마다 재질을 다시 검사한다(메모리·시간). 물결·빛줄기 같은 납작한 면은 한 번에 그려도 똑같다
  return addCurve(new THREE.MeshBasicMaterial({ forceSinglePass: true, color, ...opts }));
}

// ── 가벼운 모드: 외곽선을 모두 끈다 (외곽선은 한 번 더 그리는 것이라 그리기 횟수가 거의 절반이 된다) ──
// 함께 쓰는 외곽선 재질을 모아 두었다가 한꺼번에 숨긴다. 꺼진 뒤에는 나무·바위·소품 외곽선을 아예 만들지 않는다 (들어올 때 시간도 준다)
export const LINES = { on: true, k: { value: 1 } }; // k: 셰이더가 보는 같은 값 (1 켬 · 0 끔)
const lineMats = new Set();
export function lineMat(m) { m.visible = LINES.on; lineMats.add(m); return m; }
export function setLines(on) { LINES.on = on; LINES.k.value = on ? 1 : 0; for (const m of lineMats) m.visible = on; }

// ── 외곽선: 법선 방향으로 부풀린 뒷면 껍질 (캐릭터와 같은 갈색, 둥근 지평선도 똑같이 적용) ──
const OUTLINE_COLOR = 0x4a3525;
// 크게 키운 물건(큰 바위·보스)은 도형과 함께 선도 굵어지므로, 화면 속 실제 굵기가 이보다 굵어지지 않게 막는다 (m). 캐릭터·몬스터(toon.js)도 같이 쓴다
export const LINE_CAP = 0.012;
const outlineMats = new Map();
// many: InstancedMesh 용은 따로 (vertexColorToonMany 와 같은 까닭)
function outlineMaterial(t, sway = false, bury = false, many = false) {
  const key = `${t}:${sway}:${bury}:${many}`;
  if (!outlineMats.has(key)) {
    const m = lineMat(new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide }));
    // 법선 0인 꼭짓점은 NaN 대신 제자리 · 두께는 도형 안 단위라 월드 크기(olS)로 나눠 최소 두께(uOutlineMin × 카메라 거리)와 견준다
    const pre = `${sway === 'hang' ? HANG_GLSL : sway ? SWAY_GLSL : ''}
if (dot(normal, normal) > 1e-12) {
  mat4 olM = modelMatrix;
#ifdef USE_INSTANCING
  olM = olM * instanceMatrix;
#endif
  float olS = length(olM[0].xyz);
  float olD = -(viewMatrix * olM * vec4(transformed, 1.0)).z;
  transformed += normalize(normal) * max(min(uLine, max(uLine, ${LINE_CAP}) / olS), uOutlineMin * olD / olS);
}${bury ? BURY_GLSL : ''}`;
    // 두께는 셰이더 밖 값(uLine)으로: 숫자를 셰이더에 박으면 두께마다 셰이더를 따로 컴파일한다 (캐릭터 외곽선 toon.js 와 같은 까닭)
    const curved = addCurve(m, pre, `curved-outline:${sway}:${bury}`).onBeforeCompile;
    m.onBeforeCompile = (sh) => {
      curved(sh);
      sh.uniforms.uLine = { value: t };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLine;');
    };
    outlineMats.set(key, m);
  }
  return outlineMats.get(key);
}
// 잎가지 판(trees.js)의 외곽선: 같은 판을 선 색으로 한 번 더, 윤곽 문턱만 낮춰 잎 모양대로 조금 크게. 깊이를 뒤로 물려 나무 가장자리에만 선이 남는다
function leafLineMaterial(t, sway, kind) {
  const key = `${t}:${sway}:${kind}`;
  if (!outlineMats.has(key)) {
    const m = lineMat(new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.DoubleSide }));
    m.defines = { CARD_LINE: kind === 'leaf' ? '0.72' : '2.0' }; // 이보다 정면을 보는 판에는 안 두른다 (바늘잎·버들잎은 아래로 늘어진 끝이 윤곽이라 모두 두른다)
    const pre = `${CARD_GLSL}
mat4 olM = modelMatrix;
#ifdef USE_INSTANCING
olM = olM * instanceMatrix;
#endif
float olS = length(olM[0].xyz);
float olT = max(min(uLine, max(uLine, ${LINE_CAP}) / olS), uOutlineMin * -(viewMatrix * olM * vec4(transformed, 1.0)).z / olS);
vLeafUv = uv;
vLeafCut = uv.x > 19.5 ? max(0.5 - olT / cardSize * ${LINE_REACH}, 0.08) : -1.0;
if (uv.x < 19.5) transformed += normal * olT; // 과일·가지는 껍질로
${sway === 'hang' ? HANG_GLSL : SWAY_GLSL}`;
    const curved = addCurve(m, pre, `leaf-outline:${sway}`).onBeforeCompile;
    m.onBeforeCompile = (sh) => {
      curved(sh);
      sh.uniforms.uLine = { value: t };
      sh.uniforms.uGrain = grainOf(kind);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLine;\nvarying vec2 vLeafUv;\nvarying float vLeafCut;')
        .replace('#include <fog_vertex>', `#include <fog_vertex>
if (uv.x > 19.5) { vec4 olC = projectionMatrix * vec4(mvPosition.xyz - vec3(0.0, 0.0, 0.75 * olS), 1.0); gl_Position.z = olC.z / olC.w * gl_Position.w; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain;\nvarying vec2 vLeafUv;\nvarying float vLeafCut;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nif (vLeafCut < 0.0 ? gl_FrontFacing : texture2D(uGrain, vLeafUv).a < vLeafCut) discard;');
    };
    outlineMats.set(key, m);
  }
  return outlineMats.get(key);
}
// 잎가지 판이 있는 도형은 판(과 과일·가지)만 골라 쓴다: 심지는 잎에 가려 선이 안 보인다
function leafLineGeometry(geo) {
  const g = new THREE.BufferGeometry(), uv = geo.attributes.uv, n = geo.index?.count ?? uv.count, keep = [];
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]);
  for (let t = 0; t < n; t += 3) {
    const ids = [0, 1, 2].map((k) => (geo.index ? geo.index.getX(t + k) : t + k));
    if (uv.getX(ids[0]) > 19.5 || ids.every((i) => !uv.getX(i) && !uv.getY(i))) keep.push(...ids);
  }
  g.setIndex(keep);
  g.boundingSphere = geo.boundingSphere;
  return g;
}
// 각진 도형(상자·다면체)은 면마다 법선이 갈라져 껍질에 틈이 생기므로, 꼭짓점을 합쳐 매끈한 법선으로 부풀린다
const hullCache = new WeakMap();
function hullGeometry(geo) {
  if (!hullCache.has(geo) && leafKind(geo)) hullCache.set(geo, leafLineGeometry(geo));
  if (!hullCache.has(geo)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', geo.attributes.position);
    if (geo.index) g.setIndex(geo.userData.hullIndex ?? geo.index); // hullIndex: 선을 두를 면만 (얇은 꽃잎은 hullKeep 으로 제자리에 두면 껍질이 꽃잎과 겹쳐 까맣게 그려진다, flowers.js)
    const h = weld(g); // mergeVertices 와 같은 결과, 6배 빠름 (소품 수백 개의 껍질을 만드느라 들어올 때 느렸다)
    indexedNormals(h);
    // geo.userData.hullKeep(x, y, z): false 인 꼭짓점은 부풀리지 않는다 (다른 몸에 박힌 밑동 둘레에 선이 생기지 않게. 셰이더가 법선 0 은 제자리에 둠)
    const keep = geo.userData.hullKeep;
    if (keep) {
      const p = h.attributes.position, n = h.attributes.normal;
      for (let k = 0; k < p.count; k++) if (!keep(p.getX(k), p.getY(k), p.getZ(k))) n.setXYZ(k, 0, 0, 0);
    }
    hullCache.set(geo, h);
  }
  return hullCache.get(geo);
}
// sway: 흔들리는 나무 잎(swayToon)에 두를 때 true — 외곽선도 함께 흔들린다
// bury: buryToon 에 두를 때 true — 외곽선도 함께 눈에 묻힌다
// 물건마다 적힌 굵기(0.012~0.08)를 캐릭터 외곽선(약 8mm)에 맞춰 얇게: 7.5mm 까지는 적힌 대로, 그보다 굵은 것은 7.5mm 아니면 적힌 값의 3/8 가운데 굵은 쪽, 아무리 굵어도 LINE_CAP 까지
const thinLine = (t) => Math.min(Math.max(Math.min(t, 0.0075), t * 0.375), LINE_CAP);
export const TREE_LINE = { trunk: 0.0075, leaf: 0.006 }; // 나무 외곽선 굵기 (m): 줄기·밑동 · 잎 (풀숲도)
export function addOutline(mesh, thickness = 0.035, { sway = false, bury = false, exact = false } = {}) {
  if (!LINES.on) return mesh;
  if (!exact) thickness = thinLine(thickness); // exact: 적힌 굵기 그대로 (멀리서 보는 레이드 보스)
  const geo = hullGeometry(mesh.geometry);
  const mat = leafKind(mesh.geometry) ? leafLineMaterial(thickness, sway, leafKind(mesh.geometry)) : outlineMaterial(thickness, sway, bury, !!mesh.isInstancedMesh);
  let o;
  if (mesh.isInstancedMesh) {
    o = new THREE.InstancedMesh(geo, mat, mesh.count);
    o.instanceMatrix = mesh.instanceMatrix; // 같은 자리·크기를 그대로 따라감
  } else o = new THREE.Mesh(geo, mat);
  o.frustumCulled = mesh.frustumCulled;
  o.raycast = () => {};
  mesh.add(o);
  return mesh;
}
// 멀리 있는 칸은 거친 모양으로 그린다: lods = [가까이 모양, 멀리 모양] (꼭짓점 속성이 같아야 함), 외곽선도 그 모양의 껍질로 바꾼다
// 나무 잎이 장면 삼각형의 절반 넘게 차지하는데, 멀리서는 공의 칸 수가 줄어도 거의 티가 안 난다
export const LOD_NEAR = 20; // m: 칸 가장자리가 보는 자리에서 이보다 멀면 거친 모양
export const LOD_FAR = 55; // m: 이보다 멀면 더 거친 모양 (lods 에 셋째 모양이 있을 때. 넓은 마을에서 멀리 보이는 숲이 장면의 절반이라)
// far: false·true(0·1) 또는 단계 번호 0·1·2 (lods 에 없는 단계면 가장 거친 것)
export function swapLod(mesh, lods, far) {
  const geo = lods[Math.min(+far, lods.length - 1)];
  if (mesh.geometry.userData.from === geo) return;
  mesh.geometry = shell(mesh, geo);
  for (const o of mesh.children) if (o.isInstancedMesh) o.geometry = shell(o, hullGeometry(geo));
}
// 꼭짓점은 함께 쓰고 껍데기(BufferGeometry)만 칸마다 따로: three 는 꼭짓점 연결(VAO)을 도형마다 하나만 기억해서,
// 여러 칸이 한 도형을 쓰면 매 장면 칸을 그릴 때마다 연결을 처음부터 다시 했다
const shells = new WeakMap(); // 칸 메시 → (도형 → 껍데기)
function shell(mesh, geo) {
  let mine = shells.get(mesh);
  if (!mine) shells.set(mesh, (mine = new Map()));
  let g = mine.get(geo);
  if (!g) {
    g = new THREE.BufferGeometry().setIndex(geo.index);
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.userData.from = geo;
    mine.set(geo, g);
  }
  return g;
}

// 먼 칸(LOD_NEAR 밖)은 외곽선을 아예 안 그린다: 두께 2~3cm 가 화면에서 1픽셀도 안 되는데, 외곽선은 그 칸을 한 번 더 그리는 것이라 장면 삼각형의 절반이었다
export function farLines(mesh, far) {
  if (mesh.userData.farLines === far) return; // 바뀔 때만 (칸 수백 개를 매 장면 훑으면 그것만으로 장면 시간의 2%)
  mesh.userData.farLines = far;
  for (const o of mesh.children) if (o.isMesh) o.visible = !far; // 칸 메시의 자식은 외곽선뿐 (인스턴스 칸·cullMesh 한 덩어리 칸 모두)
}

// 인스턴스 수백 개를 한 덩어리로 두면 화면 밖 것까지 늘 다 그린다: CELL(m) 칸으로 나눠 칸마다 InstancedMesh 하나씩 두어 화면 밖 칸은 빠지게 한다.
// items: [{ x, z }] · make(n): n개짜리 InstancedMesh (addOutline 을 둘러도 됨) · init(mesh, j, i): items[i] 를 mesh 의 j 번 자리에 놓기
// 돌려주는 값: 번호 i → { mesh, j } (나중에 그 인스턴스의 자리를 바꿀 때)
// lo: 멀리 있는 칸에 쓸 거친 모양, 또는 [멀리, 아주 멀리(LOD_FAR)] (tall 과 함께 줄 때만 쓰임, swapLod) · near(m): '멀리'의 기준 (기본 LOD_NEAR) · far(m): '아주 멀리'의 기준 (기본 LOD_FAR)
// line(m): 외곽선을 빼는 기준 (기본 LOD_NEAR). 함수 (x, z) => m 을 주면 칸 가운데 자리로 칸마다 정한다 (마을과 들판에 걸친 나무 목록: village.js)
// cell(m): 칸 크기 (기본 CELL). 가까운 칸이 통째로 고운 모양이 되므로, 고운 모양이 아주 무거운 것은 칸을 작게
// eye: near·far 를 내 캐릭터가 아니라 카메라 눈에서 잰다 (손바닥만 한 것: 보통 카메라가 15m 뒤라 곁에 있어도 작게 보이고, 당겨 보면 곱게)
// shortcut: 둘레 공은 처음 놓은 자리로 한 번만 잡는다, 인스턴스를 멀리(수 m) 옮기게 되면 다시 잡아야 한다
const CELL = 30; // 작을수록 삼각형은 줄고 그리기 횟수는 는다 (24m: 134만·453회, 40m: 162만·397회 — 광장에서 잰 값)
const cellSpheres = [];
const farCells = [];
// tall(m): 주어지면 그 칸 가장자리가 보는 자리(CURVE.center)에서 VIEW.reach + tall 보다 멀 때 칸째 안 그린다 (둥근 지평선 너머라 땅에 가려 안 보임)
export function instancedCells(group, items, make, init, { tall, lo, near = LOD_NEAR, far = LOD_FAR, line = LOD_NEAR, cell = CELL, eye = false } = {}) {
  const cells = new Map();
  items.forEach((t, i) => {
    const c = typeof cell === 'function' ? cell(t.x, t.z) : cell; // 함수 (x, z) => m: 자리마다 칸 크기를 달리 (마을과 숲에 걸친 나무 목록: village.js)
    const key = `${c}:${Math.floor(t.x / c)},${Math.floor(t.z / c)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  });
  const slot = [];
  for (const ids of cells.values()) {
    const mesh = make(ids.length);
    ids.forEach((i, j) => { slot[i] = { mesh, j }; init(mesh, j, i); });
    mesh.computeBoundingSphere();
    cullCurved(mesh.boundingSphere, mesh);
    for (const o of mesh.children) if (o.isInstancedMesh) o.boundingSphere = mesh.boundingSphere; // 외곽선도 같은 공으로
    group.add(mesh);
    const { x, z } = mesh.boundingSphere.center;
    if (tall !== undefined) farCells.push({ mesh, s: mesh.boundingSphere, tall, r: mesh.boundingSphere.radius, lods: [mesh.geometry, ...[].concat(lo ?? [])], near, far, line: typeof line === 'function' ? line(x, z) : line, eye }); // r: 지평선만큼 늘리기 전 반지름
  }
  return slot;
}
// 둘레 공 s 를 매 장면 둥근 지평선에 맞춰 늘릴 목록에 올린다 (cullCells 가 고친다)
// mesh: 주면 그 묶음(마을·들판·던전)이 숨어 있는 동안 건너뛴다
function cullCurved(s, mesh = null) { cellSpheres.push({ s, y: s.center.y, r: s.radius, mesh }); }
// 칸이 든 묶음이 숨어 있으면(다른 맵에 있음) 셈을 건너뛴다: 마을·들판·던전 칸을 매 장면 모두 훑었다. 다시 보이면 그 장면부터 다시 센다
const hiddenMap = (mesh) => mesh?.parent && !mesh.parent.visible;
// 매 장면: 그릴 때 둥근 지평선만큼 내려가므로(멀수록 많이, 십수 m까지) 둘레 공도 그만큼 아래로 늘려야 멀리서 내려와 화면에 드는 것이 빠지지 않는다
// 보는 자리·방향이 거의 그대로면(0.25m · 0.01rad 안) 다시 셈하지 않는다: 사막은 칸이 2천 개라 서 있기만 해도 장면마다 1.4ms 였다.
// 둘레 공·보이는 거리에 여유가 있어 이만큼은 티가 안 난다. 맵이 바뀌는 등 놓친 것이 없게 15장면마다는 꼭 한 번 셈한다
const lastCull = { x: NaN, z: NaN, sn: 0, cs: 0, reach: 0, ex: 0, ey: 0, ez: 0, n: 0, lines: null, left: 0 };
function sameView() {
  const L = lastCull, { x, y: z } = CURVE.center, { x: sn, y: cs } = CURVE.yaw, E = VIEW.eye;
  const ex = E?.x ?? 0, ey = E?.y ?? 0, ez = E?.z ?? 0;
  if (--L.left > 0 && L.n === cellSpheres.length && L.lines === LINES.on && Math.abs(x - L.x) + Math.abs(z - L.z) < 0.25 && Math.abs(sn - L.sn) + Math.abs(cs - L.cs) < 0.01
    && Math.abs(VIEW.reach - L.reach) < 0.25 && Math.abs(ex - L.ex) + Math.abs(ey - L.ey) + Math.abs(ez - L.ez) < 0.25) return true;
  L.x = x; L.z = z; L.sn = sn; L.cs = cs; L.reach = VIEW.reach; L.ex = ex; L.ey = ey; L.ez = ez; L.n = cellSpheres.length; L.lines = LINES.on; L.left = 15;
  return false;
}
export function cullCells() {
  if (sameView()) return;
  cullFar(); // 먼저: 여기서 숨긴 칸은 아래 둘레 공 셈을 건너뛴다 (거리는 가로로만 재서 공을 늘리기 전이어도 같다)
  for (const { s, y, r, mesh } of cellSpheres) {
    if (mesh && (!mesh.visible || hiddenMap(mesh))) continue;
    const { x, z } = s.center;
    const drop = Math.max(curveOnly(x, z), curveOnly(x + r, z), curveOnly(x - r, z), curveOnly(x, z + r), curveOnly(x, z - r)) * 1.5; // 칸 안 가장 많이 내려가는 곳 (어림 + 여유)
    s.center.y = y - drop / 2 + liftMax / 2; // 언덕만큼 위로도 늘린다
    s.radius = r + drop / 2 + liftMax / 2 + 1; // +1m: 바람에 흔들리는 잎·외곽선 두께
  }
}
// 보이고 숨는 것을 거리로만 정하는 것들 (ground-shadow.js 는 이것이 숨어도 없어진 것으로 치지 않는다)
export const farHidden = new WeakSet();
function cullFar() {
  const { x: cx, y: cz } = CURVE.center;
  const E = VIEW.eye;
  for (const { mesh, s, tall, r, lods, near, far, line = LOD_NEAR, eye } of farCells) {
    if (hiddenMap(mesh)) continue;
    const dx = s.center.x - cx, dz = s.center.z - cz, d = Math.sqrt(dx * dx + dz * dz); // Math.hypot 은 몇 배 느리다
    mesh.visible = d - r < VIEW.reach + tall;
    if (mesh.visible) farHidden.delete(mesh); else farHidden.add(mesh);
    // r: 원래 반지름 (s.radius 는 지평선만큼 아래로 늘린 것이라 멀수록 수십 m 커져 가로 거리 판정에는 맞지 않다)
    if (!mesh.visible) continue; // 안 그리는 칸은 모양·외곽선을 고를 것 없다
    const ld = eye && E ? Math.hypot(Math.max(0, Math.hypot(s.center.x - E.x, s.center.z - E.z) - r), E.y) : d - r; // 눈 거리: 칸 가장자리까지 가로 + 카메라 높이
    if (lods) swapLod(mesh, lods, ld > far ? 2 : !LINES.on || ld > near ? 1 : 0); // 가벼운 모드(외곽선 끔): 가까운 칸도 한 단계 거친 모양 (가까운 나무 잎이 마을 삼각형의 1/4 이었다)
    farLines(mesh, d - r > line);
  }
}

// 맵 묶음(마을·들판·숲·늪·사막 등)의 자리 계산: 숨긴 가지는 통째로 건너뛴다. three 의 updateMatrixWorld 는 숨긴 것까지 모두 훑어서,
// 그리는 것이 90개뿐인 사막에서도 물체 5천 개의 자리를 매 장면 셈했다. 다시 보이면 그 장면에 바로 셈하므로 어긋나지 않는다
// (캐릭터·몬스터는 숨긴 부품 아래의 뼈도 그리기에 쓰여서 이걸로 셈하지 않는다: root.userData.whole 이면 통째로)
const FULL = THREE.Object3D.prototype.updateMatrixWorld;
export function updateShown(o) {
  if (o.userData.whole || o.updateMatrixWorld !== FULL) { o.updateMatrixWorld(true); return; }
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldAutoUpdate) {
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    else o.matrixWorld.copy(o.matrix);
  }
  o.matrixWorldNeedsUpdate = false;
  const kids = o.children;
  for (let i = 0; i < kids.length; i++) if (kids[i].visible) updateShown(kids[i]);
}

// 한 덩어리 도형(지형지물 묶음 등)도 둥근 지평선·언덕에 맞춰 화면 밖이면 빠지게 하고, 둥근 지평선 너머면 안 그린다
// s: 둘레 공을 직접 줄 때 (꼭짓점을 여럿이 함께 쓰는 조각, 겹쳐 그리는 것끼리 같은 공을 쓰게 할 때)
export function cullMesh(mesh, tall = 3, s = null) {
  if (s) mesh.geometry.boundingSphere = s;
  else { mesh.geometry.computeBoundingSphere(); s = mesh.geometry.boundingSphere; }
  cullCurved(s, mesh);
  for (const o of mesh.children) if (o.isMesh) { o.geometry.boundingSphere = s; }
  farCells.push({ mesh, s, tall, r: s.radius });
  return mesh;
}

// 땅 격자 (xz 평면, 한 변 size m 를 seg 칸으로): new PlaneGeometry(size, size, seg, seg).rotateX(-90°) 와 꼭짓점 자리·삼각형 순서가 같다.
// PlaneGeometry 는 숫자를 하나씩 일반 배열에 모았다가 옮기고 돌리기까지 해서, 36만 꼭짓점 마을 땅에서 0.1초가 들었다 (uv·법선은 만들지 않는다: 법선은 부른 쪽이 구한다)
export function gridGeometry(size, seg) {
  const n = seg + 1, half = size / 2, step = size / seg;
  const pos = new Float32Array(n * n * 3);
  for (let iy = 0, k = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++, k += 3) { pos[k] = ix * step - half; pos[k + 2] = iy * step - half; }
  const idx = new (n * n > 65535 ? Uint32Array : Uint16Array)(seg * seg * 6);
  for (let iy = 0, k = 0; iy < seg; iy++) {
    for (let ix = 0; ix < seg; ix++, k += 6) {
      const a = ix + n * iy, b = ix + n * (iy + 1);
      idx[k] = a; idx[k + 1] = b; idx[k + 2] = a + 1; idx[k + 3] = b; idx[k + 4] = b + 1; idx[k + 5] = a + 1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

// 넓은 땅(PlaneGeometry, 한 변 seg 칸)을 한 장으로 두면 화면 밖까지 늘 다 그린다 (마을 땅 26만 삼각형):
// 꼭짓점은 함께 쓰고 삼각형만 TILE 칸(30m)씩 나눈 조각으로 그려 화면 밖 조각은 빠지게 한다
export function tiled(geo, seg, material) {
  const TILE = 60;
  const all = geo.index.array; // 칸마다 6개씩, 줄(iy) 차례로
  const pos = geo.attributes.position;
  const tiles = new THREE.Group();
  const v = new THREE.Vector3();
  for (let ty = 0; ty < seg; ty += TILE) {
    for (let tx = 0; tx < seg; tx += TILE) {
      // 삼각형 번호는 줄마다 통째로 베끼고, 둘레는 조각의 꼭짓점만 본다 (번호를 하나씩 옮기며 꼭짓점을 6번씩 읽으면 마을 땅에서 310만 번 돌아 들어올 때 느렸다)
      const w = Math.min(seg, tx + TILE) - tx, h = Math.min(seg, ty + TILE) - ty;
      const idx = new all.constructor(w * h * 6);
      for (let y = 0; y < h; y++) idx.set(all.subarray(((ty + y) * seg + tx) * 6, ((ty + y) * seg + tx + w) * 6), y * w * 6);
      const box = new THREE.Box3();
      for (let y = ty; y <= ty + h; y++) for (let x = tx; x <= tx + w; x++) box.expandByPoint(v.fromBufferAttribute(pos, y * (seg + 1) + x));
      const g = new THREE.BufferGeometry();
      for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      cullCurved(g.boundingSphere);
      const mesh = new THREE.Mesh(g, material);
      // 둥근 지평선 너머 땅 조각은 안 그린다 (넓은 마을에서 화면에 드는 땅의 절반이 넘는다). 땅은 낮아 tall 은 여유만
      // 먼 조각(LOD_NEAR 밖)은 두 칸씩 묶은 성긴 땅 (광장에서 땅이 장면 삼각형의 16%, 보이는 조각 대부분이 40m 넘게 멀다)
      const lo = coarseTile(g, seg, tx, ty, w, h);
      // [g, g, lo] · far LOD_NEAR: 가벼운 모드의 '가까운 칸도 한 단계 거칠게'(1단계)는 고운 땅 그대로 (발밑 강가·길 가장자리가 1m 계단으로 보인다)
      farCells.push({ mesh, s: g.boundingSphere, tall: 3, r: g.boundingSphere.radius, lods: lo && [g, g, lo], near: LOD_NEAR, far: LOD_NEAR });
      tiles.add(mesh);
    }
  }
  return tiles;
}

// 땅 조각의 성긴 모양: 꼭짓점은 그대로 함께 쓰고 2×2 칸을 삼각형 둘로 (삼각형 약 1/3). 조각 둘레 칸은 둘레의 가운데 꼭짓점까지 부채꼴로 이어
// 옆 조각이 고운 모양이어도 틈이 안 난다 (언덕 높이는 셰이더가 꼭짓점마다 더해서 가운데 점을 건너뛰면 갈라진다). 칸 수가 홀수인 조각은 null
function coarseTile(g, seg, tx, ty, w, h) {
  if (w % 2 || h % 2) return null;
  const V = (x, y) => (ty + y) * (seg + 1) + tx + x;
  const idx = [];
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const L = x === 0, R = x + 2 === w, B = y === 0, T = y + 2 === h;
      if (!(L || R || B || T)) { idx.push(V(x, y), V(x, y + 2), V(x + 2, y), V(x, y + 2), V(x + 2, y + 2), V(x + 2, y)); continue; }
      // 둘레를 원래 삼각형과 같은 돌림 방향으로: 왼쪽 변 → 위 → 오른쪽 → 아래, 조각 둘레에 닿은 변만 가운데 점을 넣는다
      const ring = [V(x, y)];
      if (L) ring.push(V(x, y + 1));
      ring.push(V(x, y + 2));
      if (T) ring.push(V(x + 1, y + 2));
      ring.push(V(x + 2, y + 2));
      if (R) ring.push(V(x + 2, y + 1));
      ring.push(V(x + 2, y));
      if (B) ring.push(V(x + 1, y));
      const m = V(x + 1, y + 1);
      for (let k = 0; k < ring.length; k++) idx.push(m, ring[k], ring[(k + 1) % ring.length]);
    }
  }
  const lo = new THREE.BufferGeometry();
  for (const k in g.attributes) lo.setAttribute(k, g.attributes[k]);
  lo.setIndex(new THREE.BufferAttribute(new g.index.array.constructor(idx), 1));
  lo.boundingSphere = g.boundingSphere; // 같은 공: cullCells 가 지평선만큼 늘리는 것이 두 모양에 함께 든다
  return lo;
}

// 꼭짓점마다 색을 넣은 도형을 하나로 합칠 때 쓰는 재질 (캐릭터 등)
export const vertexColorToon = toon(0xffffff, { vertexColors: true });
// 같은 것을 InstancedMesh(여럿 한꺼번에 그리기)에 쓸 때: 한 재질을 보통 메시와 함께 쓰면 three 가 번갈아 그릴 때마다 셰이더를 다시 고르느라 메모리·시간을 쓴다
export const vertexColorToonMany = toon(0xffffff, { vertexColors: true });
// 돌이 섞인 도형: 위와 같고 돌에 결이 앉는다 (stones.js). 도형에 uv 가 있어야 한다 (mergeStones)
export const stoneToon = stony(toon(0xffffff, { vertexColors: true }));
export const stoneToonMany = stony(toon(0xffffff, { vertexColors: true }));
// 마을 꾸밈·다리 같은 시설물: 위와 같고 나뭇결·돌결 등이 앉는다 (surface.js mergeSkinned 로 합친 도형에만)
export const skinToon = surfaced(toon(0xffffff, { vertexColors: true }));
// 밤에 창에 불이 켜지는 건물·집 재질: vertexColorToon 과 같고, 유리 색(GLASS) 꼭짓점이 lit.value(0~1)만큼 노랗게 빛난다.
// 건물·집마다 하나씩 만들어 따로 켜고 끈다 (그리기 방식은 함께 쓴다)
export const GLASS = [0x9fd3e6, 0xcfeaf3, 0xbfe3f0, 0xcfeefa, 0xcfe6ee, 0xffd98a]; // 건물 창(C.window) · 옷가게 쇼윈도 · 집 창문 벽 · 집 안 창 · 상점 진열창 · 마당 등불·텐트 등불
const GLASS_LIN = GLASS.map((c) => new THREE.Color(c));
export function litToon() {
  const m = surfaced(toon(0xffffff, { vertexColors: true })); // 벽·지붕의 결 (surface.js). 유리 색은 아래에서 결보다 먼저 가려낸다
  const lit = { value: 0 };
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (shader, r) => {
    base(shader, r);
    shader.uniforms.uLit = lit;
    shader.uniforms.uGlass = { value: GLASS_LIN };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uLit;\nuniform vec3 uGlass[${GLASS.length}];\nfloat glassK = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
for (int i = 0; i < ${GLASS.length}; i++) { vec3 gd = diffuseColor.rgb - uGlass[i]; glassK = max(glassK, 1.0 - smoothstep(0.00002, 0.0002, dot(gd, gd))); }
if (glassK > 0.0) { // 유리에 비친 하늘: 비스듬한 빛줄기 둘 · 위가 밝고 아래가 짙다
  float gs = fract((vCvWorld.x - vCvWorld.y) * 0.62 + vHoleY * 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.78 + 0.16 * clamp(vHoleY * 0.5, 0.0, 1.0)), vec3(0.94, 0.98, 1.0), glassK * 0.62 * (smoothstep(0.3, 0.33, gs) * (1.0 - smoothstep(0.5, 0.53, gs)) + smoothstep(0.58, 0.6, gs) * (1.0 - smoothstep(0.63, 0.65, gs))));
}`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.82, 0.45), glassK * uLit * 0.92);\n#include <fog_fragment>');
  };
  m.customProgramCacheKey = () => 'curved-toon-skin-lit';
  m.userData.lit = lit;
  return m;
}

// 발밑 그림자 재질. 햇빛 그림자가 있는 곳(SUN_SHADE.k > 0)에서는 동그라미를 없애고, 발끝에서 해 반대쪽으로 눕는 몸 모양을 그린다.
// 햇빛 그림자가 꺼진 곳(다른 맵·건물 안·흐린 날·밤)에서는 전처럼 동그랗다. 눕는 그림자일 때만 판마다 한 번 더 그린다 (모양 모으기)
// person: 사람 몸 (머리·몸통·치마·두 팔·두 다리. 뼈 자리는 footPose 가 넣고, 머리 윤곽·치마·다리 굵기는 그 캐릭터를 잰 것이다: shadow-shape.js) · 아니면 땅에 앉은 둥근 몸 (동물·몬스터)
// 겹친 곳이 두 번 어두워지지 않게: 땅에 구운 그림자가 이미 어둡게 한 만큼은 빼고(색도 같게), 여럿이 겹치면 먼저 그린 것만 칠한다 (스텐실 2번 자리. 1번 자리는 구덩이가 쓴다)
export const FOOT = { map: { value: noShade }, px: { value: new THREE.Vector2(1, 1) }, seen: [], mats: [], renderer: null }; // 발밑 그림자를 모은 그림 · 화면 한 점의 크기 · 그려진 판들 (ground-shadow.js feet)
const FOOT_SOFT = 0.07; // 발밑 그림자 가장자리가 번지는 폭 (m, 안팎으로)
// ground: 깔리는 땅의 밝기 (동그라미를 땅 색에 곱할 때 쓴다. 눈밭은 0.85)
// 그림자 모양은 여기서 바로 칠하지 않고, 화면 절반 크기의 그림(FOOT.map)에 모두 모아 가장 진한 값만 남긴 뒤(ground-shadow.js feet) 그것을 읽어 땅에 한 번 입힌다.
// 바로 칠하면 가장자리가 흐린 그림자 둘이 겹친 곳에 밝은 틈이나 짙은 얼룩이 생긴다
// mask: 그 그림에 모양을 그리는 재질을 만든다 (footMask)
export function footShadow(mat, person = false, ground = 0.6, mask = false) {
  if (!mask) mat.userData.person = person;
  // 땅 색에 곱해서 어둡게 한다: 검정을 덮어 칠하면 눈밭처럼 밝은 땅에서 구운 그림자(푸른빛)와 달리 잿빛이 됐다
  Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  Object.assign(mat, { stencilWrite: true, stencilRef: 2, stencilFuncMask: 2, stencilWriteMask: 2, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  if (mask) Object.assign(mat, { blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: null, blendDstAlpha: null, stencilWrite: false });
  const vary = person ? 'varying vec4 vFa, vFb, vFc, vFd, vFe, vFh;\nvarying float vFrow;' : 'varying vec4 vFa, vFb;';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (person) shader.uniforms.uShapes = { value: SHAPES };
    shader.uniforms.uFootMap = FOOT.map;
    shader.uniforms.uFootPx = FOOT.px;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '') // instanceColor 는 색이 아니라 머리 방향을 실어 나른다
      .replace('#include <common>', `#include <common>
${CLOUD_GLSL}
uniform vec2 uSunLean;
uniform sampler2D uFootMap;
uniform vec2 uFootPx;
${vary}${person && mask ? `
uniform sampler2D uShapes;
vec2 fHeadR(float a, float part) { // 머리 윤곽: 위에서 a(라디안)만큼 돈 쪽의 길이(x)와 그 기울기(y) · part: shadow-shape.js 의 네 벌
  float i = fract(a / 6.2831853) * ${BINS}.0, j = floor(i);
  ivec4 k = ivec4(mod(vec4(j + ${BINS - 1}.0, j, j + 1.0, j + 2.0), ${BINS}.0) + part * ${BINS}.0);
  int row = int(vFrow + 0.5);
  vec4 r = vec4(texelFetch(uShapes, ivec2(k.x, row), 0).r, texelFetch(uShapes, ivec2(k.y, row), 0).r, texelFetch(uShapes, ivec2(k.z, row), 0).r, texelFetch(uShapes, ivec2(k.w, row), 0).r) * ${UNIT};
  return vec2(mix(r.y, r.z, i - j), mix(r.z - r.x, r.w - r.y, i - j) * ${(BINS / (4 * Math.PI)).toFixed(4)});
}
// 윤곽 r 까지의 거리: 가파른 곳(땋은 머리 옆)과 비스듬히 눕힌 면에서도 가장자리가 같은 폭으로 번지게 땅 위 거리로 고친다 · c·m: 면을 가로로 줄이고 기울인 정도 · l: 세로로 늘인 정도
float fOut(vec2 p, vec2 r, float c, float m, float l) {
  r *= vFh.w;
  float n = max(length(p), 1e-3);
  vec2 e = p / n, g = e - vec2(e.y, -e.x) * r.y / max(n, r.x);
  return (n - r.x) / max(0.3, length(vec2((g.x - g.y * m) / c, g.y / l)));
}
float fBump(vec2 p, float view, float core, float c, float m, float l) { // 튀어나온 것: 머리를 앞(view 0)·옆(1)으로 자른 면 위의 자리 p · c: 그 면이 해를 마주 보는 정도
  return fOut(p, mix(vec2(core * 0.9, 0.0), fHeadR(atan(p.x, p.y), view + 2.0), smoothstep(0.2, 0.5, abs(c))), c, m, l); // 면이 옆으로 서면 바늘처럼 가늘어지므로 스르르 집어넣는다
}` : ''}
varying vec4 vFo; // 발밑 자리(xz) · 동그라미 안의 자리 (테두리가 길이 1. 길이는 여기서 잰다: 꼭짓점에서 재어 이으면 판이 커졌을 때 어긋난다)
float fRod(vec2 p, vec2 a, vec2 b, float r) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / max(dot(d, d), 1e-5), 0.0, 1.0)) - r; }`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
float fOld = gl_FragColor.a * step(length(vFo.zw), 1.0) * (1.0 - smoothstep(0.02, 0.15, uSunK)); // 동그라미: 햇빛 그림자가 짙어지면 사라진다
vec3 fOldC = gl_FragColor.rgb;
float fNew = 0.0;
${mask ? `{
  vec2 fP = vCvWorld - vFo.xy;
  float fF = length(uSunLean);
  vec2 fD = fF > 0.001 ? uSunLean / fF : vec2(0.0, 1.0), fN = vec2(-fD.y, fD.x);
  float fS1 = sqrt(1.0 + fF * fF); // 공이 드리우는 그림자가 해 쪽으로 길어지는 만큼
${person ? `  // vFa: 머리·골반 · vFb: 두 발 · vFc: 두 손 · vFd: 가슴·오른쪽 방향 · vFe: 치맛단 가운데·반폭·다리 굵기 · vFh: 머리의 가로 방향·세로 늘어남·크기 (모두 땅에 눕힌 자리)
  vec2 fH = fP - vFa.xy, fR = vFd.zw, fUp = vec2(vFh.y, -vFh.x);
  // 머리: 둥근 몸통은 앞·옆에서 본 윤곽을 해가 비추는 쪽에 맞춰 섞고, 한쪽으로 튀어나온 것(묶은 머리·귀·땋은 머리)은 붙은 자리에서 그대로 눕힌다
  vec2 fFo = vec2(-fR.y, fR.x); // 앞쪽 방향
  float fSide = dot(vFh.xy, fR), fFwd = dot(vFh.xy, fFo), fLen = vFh.z / vFh.w;
  vec2 fQ = vec2(dot(fH, vFh.xy), dot(fH, fUp) / fLen);
  float fAn = atan(fQ.x, fQ.y), fW2 = fSide * fSide, fCo = texelFetch(uShapes, ivec2(${NUM.core}, int(vFrow + 0.5)), 0).r * ${UNIT};
  float d = min(length(fQ) - vFh.w * fCo, fOut(fQ, mix(fHeadR(fAn, 1.0), fHeadR(fAn, 0.0), fW2), 1.0, 0.0, fLen));
  float fMs = dot(fR, fUp) / fLen, fMf = dot(fFo, fUp) / fLen;
  if (abs(fSide) > 0.2) d = min(d, fBump(vec2(fQ.x / fSide, fQ.y - fQ.x / fSide * fMs), 0.0, fCo, fSide, fMs, fLen));
  if (abs(fFwd) > 0.2) d = min(d, fBump(vec2(fQ.x / fFwd, fQ.y - fQ.x / fFwd * fMf), 1.0, fCo, fFwd, fMf, fLen));
  float fBrim = texelFetch(uShapes, ivec2(${NUM.brimR}, int(vFrow + 0.5)), 0).r * ${UNIT}; // 모자 챙: 납작한 원판이라 그림자도 동그랗다
  if (fBrim > 0.0) d = min(d, length(fH - fUp * vFh.z * (texelFetch(uShapes, ivec2(${NUM.brimY}, int(vFrow + 0.5)), 0).r - 0.5) * ${UNIT}) - vFh.w * fBrim);
  float fBr = mix(0.128, 0.155, fW2); // 몸통은 옆에서 보면 얇다
  d = min(d, fRod(fP, vFa.zw, vFd.xy, fBr));
  d = min(d, fRod(fP, vFd.xy, vFa.xy, 0.066)); // 목
  d = min(d, fRod(fP, vFa.zw + fR * 0.092, vFb.xy, vFe.w));
  d = min(d, fRod(fP, vFa.zw - fR * 0.092, vFb.zw, vFe.w));
  if (vFe.z > 0.0) { // 치마: 골반에서 치맛단까지 곧게 벌어지는 사다리꼴
    vec2 fS0 = vFa.zw, fSk = vFe.xy - fS0;
    float fSl = max(length(fSk), 0.01), fSt = dot(fP - fS0, fSk) / fSl;
    d = min(d, max(max(-fSt, fSt - fSl), abs(dot(fP - fS0, vec2(-fSk.y, fSk.x))) / fSl - mix(fBr, vFe.z, clamp(fSt / fSl, 0.0, 1.0))));
  }
  vec2 fSh = vFd.xy + (vFa.xy - vFd.xy) * 0.12;
  d = min(d, fRod(fP, fSh + fR * 0.12, vFc.xy, 0.044));
  d = min(d, fRod(fP, fSh - fR * 0.12, vFc.zw, 0.044));
  d = min(d, min(length(fP - vFc.xy), length(fP - vFc.zw)) - 0.068); // 주먹` : `  // vFa: 몸의 오른쪽 방향·반지름, 앞 방향·반지름으로 나눈 두 축 · vFb.x: 몸 가운데 높이 · vFb.y: 작은 반지름
  float fA0 = (dot(fP, fD) - vFb.x * fF) / sqrt(1.0 + 2.0 * fF * fF); // 2.0: 몸이 너비보다 1.4배쯤 높다
  vec2 fQ = fD * fA0 + fN * dot(fP, fN);
  float d = (length(vec2(dot(fQ, vFa.xy), dot(fQ, vFa.zw))) - 1.0) * vFb.y;`}
  // 가장자리: 땅에 구운 나무·건물 그림자가 번지는 폭만큼 부드럽게 (ground-shadow.js SOFT 의 둘레 7cm 평균). 작은 몸은 통째로 흐려지지 않게 폭을 줄인다
  float fEdge = ${person ? FOOT_SOFT : `min(${FOOT_SOFT}, vFb.y * 0.3)`};
  gl_FragColor = vec4(1.0 - smoothstep(-fEdge, fEdge, d));
}` : `if (uSunK > 0.0) {
  float fK = 1.0 - cloudShade(vCvWorld) * 0.5, fE = 0.4 * fK; // 0.4: 구운 그림자가 땅을 어둡게 하는 정도 (addCurve 의 0.6, 0.68, 0.86)
  float fS = sunShade(vCvWorld) * fE;
  fNew = max(0.0, texture2D(uFootMap, gl_FragCoord.xy * uFootPx).r * fE * uSunK - fS) / (1.0 - fS);
}
if (max(fOld, fNew) < 0.01) discard; // 빈 곳이 스텐실을 막지 않게
gl_FragColor = fNew > fOld ? vec4(vec3(0.0, 0.2, 0.65) * fNew, fNew) : vec4(fOldC / ${ground.toFixed(2)} * fOld, fOld); // 땅 색 × (1 - 짙기 + 이 색). 0.2, 0.65: 땅에 구운 그림자의 0.68, 0.86 과 같아지는 값 · ground: 동그라미를 덮어 칠하던 때와 비슷해지게`}`);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform vec2 uSunLean;
uniform float uSunK;
uniform float uCurve;
uniform vec2 uCurveCenter;
uniform vec2 uCurveYaw;
uniform sampler2D uTerrain;
uniform vec3 uTerrainInfo;
varying vec2 vCvWorld;
${vary}${person ? '\nuniform sampler2D uShapes;' : ''}
varying vec4 vFo;
float footY(vec2 p) {
  vec2 d = p - uCurveCenter, uv = (p - uTerrainInfo.xy) / uTerrainInfo.z + 0.5 / ${TERRAIN.n.toFixed(1)};
  float f = dot(d, uCurveYaw), s = d.x * uCurveYaw.y - d.y * uCurveYaw.x, h = 0.0;
  if (uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0) h = textureLod(uTerrain, uv, 0.0).r;
  return h - (f * f * 0.8 + s * s * 0.25) * uCurve;
}
// 높이 p.y 에 있는 것의 그림자가 땅에 닿는 자리. 사람은 해가 높아도 그림자가 제 키보다 짧아지지 않는다: 짧으면 머리가 몸을 덮어 비율이 뭉개진다
vec2 fLay(vec3 p) { return p.xz + uSunLean * max(0.0, p.y)${person ? ' * max(1.0, 1.0 / max(length(uSunLean), 0.01))' : ''}; }`)
      .replace('#include <project_vertex>', `vec4 fW = modelMatrix * vec4(transformed.x, 0.0, transformed.z, 1.0);
vec2 fC = modelMatrix[3].xz, fU = position.xz / 0.45;
fU /= max(max(abs(fU.x), abs(fU.y)), 0.01); // 둥근 판을 네모에 가깝게: 길게 눕는 그림자의 머리 옆이 판 밖으로 나가 잘리지 않게
float fX = length(modelMatrix[0].xyz), fZ = length(modelMatrix[2].xyz);
vec2 fRt = normalize(modelMatrix[0].xz), fFw = normalize(modelMatrix[2].xz);
if (uSunK > 0.0) { // 그림자가 다 들어갈 만큼 판을 키운다
${person ? `  mat3 fM = mat3(vec3(fRt.x, 0.0, fRt.y), vec3(0.0, 1.0, 0.0), vec3(fFw.x, 0.0, fFw.y));
  vec3 fPel = modelMatrix[1].xyz, fHd = fM * instanceMatrix[0].xyz;
  vFa = vec4(fLay(fHd), fLay(fPel));
  vFb = vec4(fLay(fM * instanceMatrix[1].xyz), fLay(fM * instanceMatrix[2].xyz));
  vFc = vec4(fLay(fM * instanceMatrix[3].xyz), fLay(fM * vec3(instanceMatrix[0].w, instanceMatrix[1].w, instanceMatrix[2].w)));
  vFd = vec4(fLay(mix(fPel, fHd, 0.21)), fRt);
  int fRow = int(instanceMatrix[3].w + 0.5);
  vFrow = float(fRow);
  // 머리 위쪽 방향(instanceColor, 길이 = 몸 크기)이 땅에 눕는 쪽
  vec3 fUp3 = fM * instanceColor;
  float fSc = length(fUp3);
  vec2 fU2 = fLay(fHd + fUp3) - vFa.xy;
  float fUl = length(fU2);
  fU2 = fUl > 0.01 ? fU2 / fUl : vec2(0.0, 1.0);
  vFh = vec4(-fU2.y, fU2.x, max(fUl, fSc * 0.8), fSc);
  vec4 fNum = vec4(texelFetch(uShapes, ivec2(${NUM.leg}, fRow), 0).r, texelFetch(uShapes, ivec2(${NUM.hemW}, fRow), 0).r, texelFetch(uShapes, ivec2(${NUM.hemY}, fRow), 0).r, texelFetch(uShapes, ivec2(${NUM.max}, fRow), 0).r) * fSc * ${UNIT};
  vec3 fDn = fM * (instanceMatrix[1].xyz + instanceMatrix[2].xyz) * 0.5 - fPel;
  vFe = vec4(fLay(fPel + fDn * min(1.0, fNum.z / max(length(fDn), 0.01))), fNum.y, fNum.x);
  vec2 fE0 = (vFb.xy + vFb.zw) * 0.5, fE1 = vFa.xy, fAx = fE1 - fE0;
  float fHalf = length(fAx) * 0.5, fMore = max(0.7, fNum.w * length(vec2(1.0, vFh.z / fSc)) + 0.1);
  fAx = fHalf > 0.01 ? fAx / (fHalf * 2.0) : vec2(0.0, 1.0);
  fW.xz = fC + (fE0 + fE1) * 0.5 + fAx * fU.y * (fHalf + fMore) + vec2(fAx.y, -fAx.x) * fU.x * max(0.7, fNum.w + 0.1);` : `  float fRx = fX * 0.45 * 0.85, fRz = fZ * 0.45 * 0.85, fBig = max(fRx, fRz), fHi = (fRx + fRz) * 0.7, fF = length(uSunLean);
  vFa = vec4(fRt / fRx, fFw / fRz);
  vFb = vec4(fHi, min(fRx, fRz), 0.0, 0.0);
  vec2 fD = fF > 0.001 ? uSunLean / fF : vec2(0.0, 1.0);
  fW.xz = fC + uSunLean * fHi * 0.5 + fD * fU.y * (fBig * 1.35 * sqrt(1.0 + 2.0 * fF * fF) + fHi * fF * 0.5) + vec2(fD.y, -fD.x) * fU.x * fBig * 1.4;`}
  fW.y += footY(fW.xz) - footY(fC);
}
vec2 fOl = fW.xz - fC;
vFo = vec4(fC, vec2(dot(fOl, fRt) / fX, dot(fOl, fFw) / fZ) / 0.455);
vCvWorld = fW.xz;
vec4 mvPosition = viewMatrix * fW;
gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => `foot-shadow${person ? '-person' : ''}${mask ? '-mask' : ''}-${ground}`;
  return mat;
}
// 사람 모양 그림자 판: 뼈 자리를 실어 나르는 칸(instanceMatrix 16칸 + 눕혀 둔 판이라 안 쓰는 세로축)이 필요해 하나짜리 묶음으로 만든다
export function personShadow(mat) {
  const m = new THREE.InstancedMesh(blobGeometry, mat, 1);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 0]), 3); // 머리 위쪽 방향 (색으로 쓰지 않는다)
  const row = takeShape(); // 이 캐릭터의 몸 윤곽이 적힌 줄
  m.userData.shape = row;
  m.instanceMatrix.array[15] = row;
  m.addEventListener('dispose', () => { m.userData.gone = true; freeShape(row); });
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3.5); // 눕는 그림자까지 들어가는 둘레
  m.matrixAutoUpdate = false;
  return footMask(m);
}
// 발밑 그림자 판에 '모양을 그리는 짝'을 붙인다 (도형과 자리는 함께 쓴다). 화면에 그려진 판의 짝만 FOOT.seen 에 모여 다음 장면에 쓰인다
export const footStand = (person) => { // person: 사람 모양인가
  const mat = FOOT.mats[+person] ??= footShadow(new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }), person, 0, true);
  const p = person ? new THREE.InstancedMesh(blobGeometry, mat, 1) : new THREE.Mesh(blobGeometry, mat);
  if (person) p.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
  p.frustumCulled = p.matrixAutoUpdate = p.matrixWorldAutoUpdate = false;
  return p;
};
export function footMask(m) {
  const p = footStand(m.material.userData.person);
  p.matrixWorld = m.matrixWorld;
  if (m.isInstancedMesh) { p.instanceMatrix = m.instanceMatrix; p.instanceColor = m.instanceColor; }
  p.userData.of = m;
  m.onBeforeRender = (renderer) => { if (uniforms.uSunK.value > 0 && renderer === FOOT.renderer) FOOT.seen.push(p); };
  return m;
}
const fInv = new THREE.Matrix4(), fV = new THREE.Vector3(), fRot = new THREE.Matrix3();
// 뼈 자리를 그림자에 넣는다 (몸의 자리 계산이 끝난 뒤). root: 그림자가 붙은 묶음 · size: 동그라미일 때의 크기
export function footPose(m, root, rig, size) {
  fInv.copy(root.matrixWorld).invert();
  // sole: 그만큼 아래(땅 쪽) · down: 관절이 뻗은 쪽으로 그만큼 (손목 → 주먹 가운데)
  const at = (b, sole = 0, down = 0) => { fV.set(0, -down, 0).applyMatrix4(b.matrixWorld).applyMatrix4(fInv); fV.y -= sole; return fV; };
  const e = m.matrix.elements, a = m.instanceMatrix.array;
  let p = at(rig.pelvis);
  e[0] = size; e[10] = size; e[4] = p.x; e[5] = p.y; e[6] = p.z; e[13] = m.position.y;
  p = at(rig.head); a[0] = p.x; a[1] = p.y; a[2] = p.z;
  const h = rig.head.matrixWorld.elements;
  fV.set(h[4], h[5], h[6]).applyMatrix3(fRot.setFromMatrix4(fInv)).toArray(m.instanceColor.array);
  m.instanceColor.needsUpdate = true;
  p = at(rig.footL, 0.08); a[4] = p.x; a[5] = p.y; a[6] = p.z;
  p = at(rig.footR, 0.08); a[8] = p.x; a[9] = p.y; a[10] = p.z;
  p = at(rig.handL, 0, 0.045); a[12] = p.x; a[13] = p.y; a[14] = p.z;
  p = at(rig.handR, 0, 0.045); a[3] = p.x; a[7] = p.y; a[11] = p.z;
  m.instanceMatrix.needsUpdate = true;
  m.matrixWorldNeedsUpdate = true;
}

// 발밑 동그란 그림자
export const blobGeometry = new THREE.CircleGeometry(0.45, 20).rotateX(-Math.PI / 2);

// 도형에 단색을 칠한다 (합치기 전에)
export function paint(geometry, color) {
  const c = new THREE.Color(color);
  const n = geometry.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geometry;
}
