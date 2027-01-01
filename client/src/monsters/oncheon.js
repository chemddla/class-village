// 온천지기 원숭이: 눈꽃 설산 던전 "김 서린 온천 굴"의 보스 (Lv55). 알코올램프 원숭이(wonsung.js)와 한 식구인 크고 통통한 눈원숭이
// 온천탕 한가운데에 허리까지 잠겨 앉아 있고 탕 밖으로 나오지 않는다. 그래서 다리는 없고, 몸은 y 0(물 높이)에서 허리가 잘린 모습이다
// 회갈색 복슬복슬한 털 · 분홍 얼굴과 분홍 손 · 느긋하고 졸린 눈(눈꺼풀이 반쯤 덮임) · 머리 위에 곱게 접은 하얀 수건(파란 줄 하나) · 오른손(+x)에 긴 손잡이 나무 바가지
// 몸 둘레 물에는 옅은 하늘색 잔물결 고리 둘이 천천히 퍼졌다 사라진다 (모델의 일부)
// 동작 이름·닿는 때(hit·hits)는 forestboss.js 가 같은 표에서 읽는다. 떨어지는 물·맞는 판정은 바깥 코드가 하고, 여기서는 몸짓과 손끝에서 튀는 물방울만 낸다
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, lerp, keys, outBack, bounce, clamp01, furGeo } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · hits: 물을 내리치는 때
export const ONCHEON_MOTIONS = {
  sleep: { label: '잠 (탕에서 꾸벅꾸벅)', loop: true },
  wake: { label: '깨어남', dur: 2.2 },
  idle: { label: '대기', loop: true },
  walk: { label: '돌아보기', loop: true },
  bite: { label: '바가지 톡', dur: 1.2, hit: 0.5 },
  splat: { label: '뜨거운 물 끼얹기', dur: 2.2, hit: 1.2 },
  spray: { label: '수건 휘두르기', dur: 1.8, hit: 0.9 },
  quake: { label: '물장구', dur: 2.6, hits: [1.1, 1.8] },
  howl: { label: '원숭이 부르기', dur: 2.4, hit: 1.2 },
  phase: { label: '분노', dur: 1.6 },
  burst: { label: '물벼락 (앗, 차가!)', dur: 2.0, hit: 1.2 },
  down: { label: '노곤노곤 (무너짐)', loop: true },
  last: { label: '수건 건네기 (진 뒤)', dur: 4.0 },
  die: { label: '머쓱 (어깨까지 잠김)', dur: 2.0 },
};

const TOP = 0.17; // 물 위로 나온 머리 꼭대기 (수건까지)
const HEAD_AT = [0, 0.098, 0.012]; // 머리 묶음 자리 (몸 기준)
const HEAD_TOP = 0.054; // 머리 묶음 안에서 머리 꼭대기 높이 (수건이 얹히는 자리)
const SH = [0.064, 0.064, 0.004]; // 어깨 자리 (+x 쪽)
const UA = 0.048, FA = 0.052; // 윗팔 · 아랫팔 길이
const BOWL = 0.021; // 바가지 그릇 반지름
const SLEEP = 0.066, DEEP = 0.055; // 잠잘 때(턱까지) · 졌을 때(어깨까지) 물에 잠기는 깊이
const RH0 = [0.082, 0.014, 0.05], LH0 = [-0.078, 0.004, 0.055]; // 평소 손 자리 (물 위에 띄워 둠): 오른손 · 왼손
// 털빛·얼굴빛·바가지 색은 알코올램프 원숭이와 같다
const K = { fur: '#9a8f84', light: '#d9cfc2', face: '#f07c84', muzzle: '#f8aeb0', skin: '#e8979a', nose: '#7a3a3c',
  towel: '#fbfaf5', stripe: '#4f8de8', wood: '#b98552', woodIn: '#8d5f38', water: '#8fd6f2', ripple: '#cfeeff', steam: '#ffffff' };

const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// 자리 열쇠 잇기: [[시각, [x, y, z]], ...] 사이를 부드럽게
const keys3 = (u, list) => {
  if (u <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (u < list[i][0]) { const [t0, a] = list[i - 1], [t1, b] = list[i]; return mix3(a, b, smooth((u - t0) / (t1 - t0))); }
  return list[list.length - 1][1];
};
// 열쇠 시간표 → 그때의 값 (내려칠 땐 점점 빠르게)
const keyed = (list, u) => {
  for (let i = 0; i < list.length - 1; i++) {
    const [t0, a] = list[i], [t1, b] = list[i + 1];
    if (u >= t0 && u <= t1) { const k = t1 > t0 ? (u - t0) / (t1 - t0) : 1; return lerp(a, b, a > b ? k * k : smooth(k)); }
  }
  return list[list.length - 1][1];
};

export function createOncheon({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '온천지기 원숭이', motions: ONCHEON_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 });
  const { root, core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 꼭짓점마다 털색을 칠한 재질
  const FUR = mat(K.fur, 0.9), LIGHT = mat(K.light, 0.95), FACE = mat(K.face, 0.7), MUZZLE = mat(K.muzzle, 0.7), SKIN = mat(K.skin, 0.8), NOSE = mat(K.nose, 0.4);
  const TOWEL = mat(K.towel, 0.95), STRIPE = mat(K.stripe, 0.9), WOOD = mat(K.wood, 0.8), WOOD_IN = mat(K.woodIn, 0.85), WATER = mat(K.water, 0.2);
  const STEAM = new THREE.MeshStandardMaterial({ color: K.steam, roughness: 1, transparent: true, opacity: 0.72, depthWrite: false });
  const cF = new THREE.Color(K.fur), cL = new THREE.Color(K.light);
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 화나도 붉어지지 않는 부품 (털·수건·바가지): 얼굴과 손만 빨개지게
  const calm = (m) => { m.userData.noRed = true; return m; };
  const flat = (m) => { m.userData.noOutline = true; return m; };
  // 공의 윗절반을 눌러 만든 오목한 그릇 (바가지)
  const half = (r, depth = 0) => {
    const g = sph(r, 24, 16), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) p.setY(i, -y * depth); }
    g.computeVertexNormals();
    return g;
  };

  // ── 잔물결 고리: 몸 둘레 물 위에서 천천히 퍼졌다 사라지는 얇은 고리 둘 + 물을 칠 때 크게 퍼지는 고리 하나 ──
  // 몸이 잠기거나 기울어도 물 높이에 그대로 있도록 몸 묶음 밖(root)에 둔다
  const ringGeo = new THREE.RingGeometry(0.935, 1, 48).rotateX(-PI / 2);
  const makeRing = (nm) => {
    const m = add(ringGeo, new THREE.MeshBasicMaterial({ color: K.ripple, transparent: true, opacity: 0, depthWrite: false }), root, nm, 0);
    m.userData.noOutline = true;
    m.userData.glow = true;
    m.castShadow = false;
    m.position.y = 0.002;
    m.renderOrder = 1;
    return m;
  };
  const ripples = [makeRing('잔물결'), makeRing('잔물결')];
  const bigRing = makeRing('큰 물결');
  bigRing.visible = false;
  let kick = 9; // 큰 물결이 퍼진 지 (초)

  // ── 몸: 허리에서 잘린 통통한 몸통. 물에 잠기고(sink) 기울 때 통째로 움직인다. 등은 회갈색, 배는 밝게 ──
  const bodyG = new THREE.Group();
  bodyG.name = '몸';
  core.add(bodyG);
  {
    const prof = new THREE.SplineCurve([[0.066, -0.035], [0.076, -0.012], [0.08, 0.012], [0.077, 0.034], [0.068, 0.054], [0.052, 0.07], [0.03, 0.08], [0.0001, 0.083]].map((v) => new THREE.Vector2(...v))).getPoints(22);
    const g = new THREE.LatheGeometry([new THREE.Vector2(0.0001, -0.035), ...prof], 36);
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nz = z / Math.max(1e-6, Math.hypot(x, z));
      c.copy(cF).lerp(cL, 0.85 * ss(nz, 0.5, 0.9) * (1 - ss(y, 0.03, 0.066))); // 앞쪽 배만 밝게
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.scale(1, 1, 0.86);
    g.computeVertexNormals();
    calm(add(g, PAINT, bodyG, '몸통'));
  }
  for (const s of [-1, 1]) calm(add(sph(0.021, 16, 12).translate(s * SH[0], SH[1], SH[2]), FUR, bodyG, '어깨 털', 0.0016)); // 복슬한 어깨
  calm(add(sph(1, 18, 12).scale(0.034, 0.016, 0.02).translate(0, 0.064, 0.036), LIGHT, bodyG, '가슴 털', 0.0014)); // 턱 밑 목도리 털

  // ── 머리: 털 머리 + 볼 털 + 분홍 얼굴 + 옅은 주둥이 + 둥근 귀 (알코올램프 원숭이를 그대로 키운 생김새) ──
  const head = new THREE.Group();
  head.position.set(...HEAD_AT);
  bodyG.add(head);
  calm(add(sph(1, 32, 22).scale(0.05, 0.046, 0.045).translate(0, 0.008, 0), FUR, head, '머리'));
  for (const s of [-1, 1]) calm(add(sph(1, 18, 12).scale(0.022, 0.02, 0.026).translate(s * 0.037, -0.013, 0.007), FUR, head, '볼 털', 0.0016));
  const FACE_S = { parent: head, c: [0, 0.004, 0.026], r: [0.038, 0.034, 0.0305] }; // 머리 앞으로 살짝 나온 얼굴 판
  add(sph(1, 28, 20).scale(...FACE_S.r).translate(...FACE_S.c), FACE, head, '얼굴', 0.0012);
  const MUZ = { parent: head, c: [0, -0.008, 0.047], r: [0.0176, 0.013, 0.014] };
  add(sph(1, 20, 14).scale(...MUZ.r).translate(...MUZ.c), MUZZLE, head, '주둥이', 0.0012);
  const nose = calm(add(sph(1, 12, 8).scale(0.006, 0.004, 0.0037), NOSE, head, '코', 0));
  nose.position.set(0, -0.003, 0.06);
  const EYE = { size: 0.035, gap: 0.0163, y: 0.015 };
  C.makeFace(FACE_S, { eye: EYE.size, gap: EYE.gap, y: EYE.y, mouthShape: MUZ, mouthY: -0.012, mouthW: 0.0176 }); // 얼굴이 이미 붉어서 볼 그림은 넣지 않음
  // 졸린 눈꺼풀: 눈 위쪽 삼분의 일을 얼굴빛으로 덮는다 (놀라거나 화난 눈일 때는 숨김)
  const lids = [-1, 1].map((s) => {
    const m = flat(add(sph(1, 14, 10).scale(0.0085, 0.0045, 0.0025), FACE, head, '눈꺼풀', 0));
    const { p, n } = C.onShape(FACE_S, s * EYE.gap, EYE.y + 0.0062, 0.0012);
    m.position.copy(p);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    m.castShadow = false;
    return m;
  });
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.05, 0.015, 0.007);
    e.rotation.set(0, s * 0.4, 0);
    head.add(e);
    calm(add(sph(1, 16, 12).scale(0.013, 0.014, 0.0065), FUR, e, '귀', 0.0016));
    add(sph(1, 12, 10).scale(0.0078, 0.0085, 0.003).translate(0, 0, 0.0048), SKIN, e, '귀속', 0);
  }

  // ── 수건: 머리 위에 접어 얹은 것 · 손에 든 접은 것(건넬 때) · 손에 쥐고 길게 늘어뜨린 것(휘두를 때). 셋 가운데 하나만 보인다 ──
  // bend: 머리 둥근 꼴에 맞춰 가장자리를 살짝 늘어뜨림
  const foldedTowel = (parent, nm, bend) => {
    const g = new THREE.Group();
    g.name = nm;
    parent.add(g);
    const shape = (geo) => {
      if (bend) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 5 * p.getX(i) ** 2 - 3 * p.getZ(i) ** 2); geo.computeVertexNormals(); }
      return geo;
    };
    calm(add(shape(new RoundedBoxGeometry(0.054, 0.007, 0.038, 3, 0.003).translate(0, 0.0035, 0)), TOWEL, g, '수건 아랫겹', 0.0016));
    calm(add(shape(new RoundedBoxGeometry(0.05, 0.007, 0.035, 3, 0.003).translate(0.001, 0.0098, 0)), TOWEL, g, '수건 윗겹', 0.0016));
    flat(calm(add(shape(new RoundedBoxGeometry(0.007, 0.0078, 0.0358, 2, 0.002).translate(0.014, 0.0098, 0)), STRIPE, g, '수건 파란 줄', 0)));
    return g;
  };
  const towelOn = foldedTowel(head, '머리 위 수건', true);
  const towelHeld = foldedTowel(bodyG, '손에 든 수건', false);
  towelHeld.visible = false;
  const towelLong = new THREE.Group(); // 쥔 자리에서 아래(-y)로 늘어짐
  towelLong.name = '휘두르는 수건';
  towelLong.visible = false;
  bodyG.add(towelLong);
  calm(add(new RoundedBoxGeometry(0.034, 0.088, 0.005, 3, 0.002).translate(0, -0.04, 0), TOWEL, towelLong, '긴 수건', 0.0016));
  flat(calm(add(new RoundedBoxGeometry(0.0346, 0.007, 0.0058, 2, 0.002).translate(0, -0.068, 0), STRIPE, towelLong, '긴 수건 파란 줄', 0)));
  const towelTip = new THREE.Group(); // 긴 수건 끝 (착 소리 나는 자리)
  towelTip.position.set(0, -0.084, 0);
  towelLong.add(towelTip);

  // ── 팔 둘: 어깨에서 손끝 자리까지 팔꿈치를 굽혀 닿게 한다 (손 자리만 정하면 팔이 따라옴) ──
  const upperGeo = new THREE.CapsuleGeometry(0.0155, UA - 0.008, 5, 12).translate(0, -UA / 2, 0);
  const foreGeo = new THREE.CapsuleGeometry(0.0135, FA - 0.008, 5, 12).translate(0, -FA / 2, 0);
  const handGeo = sph(1, 16, 12).scale(0.0128, 0.0118, 0.0138);
  const arms = [-1, 1].map((s) => {
    const upper = new THREE.Group(), fore = new THREE.Group(), hand = new THREE.Group();
    bodyG.add(upper, fore, hand);
    upper.position.set(s * SH[0], SH[1], SH[2]);
    calm(add(upperGeo, FUR, upper, '윗팔', 0.0016));
    calm(add(foreGeo, FUR, fore, '아랫팔', 0.0016));
    add(handGeo, SKIN, hand, '손', 0.0016);
    return { s, upper, fore, hand, sh: new THREE.Vector3(s * SH[0], SH[1], SH[2]), pole: new THREE.Vector3(s * 0.9, -0.55, -0.35).normalize() };
  });
  const DOWN = new THREE.Vector3(0, -1, 0);
  const inv = new THREE.Matrix4(), vT = new THREE.Vector3(), vD = new THREE.Vector3(), vP = new THREE.Vector3(), vE = new THREE.Vector3();
  // 손을 target(물 기준 자리, 몸이 잠기거나 기울어도 같은 자리)에 가져다 댐. 팔꿈치는 바깥·아래로
  const reach = (A, target) => {
    vT.set(target[0], target[1], target[2]).applyMatrix4(inv); // 몸 기준 자리로
    vD.copy(vT).sub(A.sh);
    const len = Math.min(UA + FA - 0.0015, Math.max(0.03, vD.length()));
    vD.normalize();
    vT.copy(A.sh).addScaledVector(vD, len); // 팔이 모자라면 닿는 데까지만
    const a = (UA * UA - FA * FA + len * len) / (2 * len), h = Math.sqrt(Math.max(0, UA * UA - a * a));
    vP.copy(A.pole).addScaledVector(vD, -A.pole.dot(vD));
    if (vP.lengthSq() < 1e-8) vP.set(A.s, 0, 0);
    vP.normalize();
    vE.copy(A.sh).addScaledVector(vD, a).addScaledVector(vP, h); // 팔꿈치
    A.upper.quaternion.setFromUnitVectors(DOWN, vP.copy(vE).sub(A.sh).normalize());
    A.fore.position.copy(vE);
    A.fore.quaternion.setFromUnitVectors(DOWN, vP.copy(vT).sub(vE).normalize());
    A.hand.position.copy(vT);
    A.hand.quaternion.copy(A.fore.quaternion);
  };

  // ── 나무 바가지: 긴 손잡이 + 속이 오목한 둥근 그릇. 오른손 자리에 붙고, 기운 정도(lad)·돌린 각(lyaw)은 땅 기준 ──
  const ladle = new THREE.Group();
  ladle.name = '바가지';
  ladle.rotation.order = 'YXZ'; // 먼저 방향을 돌리고, 그 방향으로 기울임
  bodyG.add(ladle);
  calm(add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.062, 10).rotateX(PI / 2).translate(0, 0, 0.022), WOOD, ladle, '바가지 손잡이', 0.0014));
  const bowl = new THREE.Group(); // 그릇 가운데 (물방울이 나오는 자리)
  bowl.position.set(0, -0.002, 0.068);
  ladle.add(bowl);
  calm(add(half(BOWL, 0.55), WOOD, bowl, '바가지 그릇', 0.0016));
  flat(calm(add(new THREE.CylinderGeometry(BOWL * 0.78, BOWL * 0.6, 0.002, 18).translate(0, -BOWL * 0.34, 0), WOOD_IN, bowl, '바가지 속', 0)));
  const water = flat(calm(add(new THREE.CylinderGeometry(BOWL * 0.88, BOWL * 0.88, 0.002, 18).translate(0, -BOWL * 0.2, 0), WATER, bowl, '바가지 물', 0)));
  water.visible = false;

  hooks.lie = 0;
  hooks.back = 0;
  hooks.topY = TOP + 0.015;
  hooks.bangX = 0.045;
  hooks.angerX = -0.055;
  hooks.markZ = 0.02;
  hooks.sweatAt = [0.045, 0.125, 0.062];
  hooks.dust = 'snow';
  hooks.breath = 1.6;

  // ── 효과: 털 뭉치 · 물방울 · 김 (작은 하얀 구름 조각이 위로 오름) ──
  const tuft = furGeo(0.0095);
  const drop = sph(0.0058, 10, 8).scale(0.85, 1.25, 0.85);
  const cloud = mergeGeometries([sph(0.0095, 12, 9), sph(0.0072, 10, 8).translate(0.0085, -0.002, 0.001), sph(0.0062, 10, 8).translate(-0.0075, -0.0025, 0.003)]);
  const fk = () => (fxParent ? root.scale.x : 1); // 게임 속 크기 배율
  const waterY = () => C.at(root, 0, 0.004, 0).y; // 효과 좌표에서 물 높이
  // 물이 튐: obj 자리에서 사방으로 n 방울. big 이면 큰 물결 고리도 퍼짐. 몸 한가운데(bodyG)에서 튈 때는 몸 둘레에서 시작한다
  const splash = (obj, n, sp = 0.2, up = 0.45, big = false) => {
    const c = C.at(obj, 0, 0, 0), a0 = Math.random() * PI * 2, r0 = obj === bodyG ? 0.085 * fk() : 0, from = new THREE.Vector3();
    c.y = Math.max(c.y, waterY());
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + Math.random() * 0.6) / n) * PI * 2, v = sp * (0.5 + Math.random() * 0.8);
      from.set(c.x + Math.cos(a) * r0, c.y, c.z + Math.sin(a) * r0);
      C.fall(drop, WATER, from, new THREE.Vector3(Math.cos(a) * v, up * (0.6 + Math.random() * 0.7), Math.sin(a) * v), { life: 0.55, spin: 3, outline: false });
    }
    if (big) kick = 0;
  };
  // 바가지의 물을 앞으로 휙 (떨어지는 물은 바깥 코드가 그린다)
  const fling = (n) => {
    const from = C.at(bowl, 0, 0, 0), f = C.forward();
    for (let i = 0; i < n; i++) {
      const side = (Math.random() - 0.5) * 0.32, fwd = 0.22 + Math.random() * 0.3;
      C.fall(drop, WATER, from, new THREE.Vector3(f.x * fwd + f.z * side, 0.35 + Math.random() * 0.35, f.z * fwd - f.x * side), { life: 0.6, spin: 3, outline: false });
    }
  };
  // 김 한 조각: obj 기준 (x, y, z) 에서 위로 모락
  const steamAt = (obj, x, y, z, size = 1, rise = 0.06) => {
    C.drift(cloud, STEAM, C.at(obj, x, y, z), { life: 1.2 + Math.random() * 0.7, size: size * (0.7 + Math.random() * 0.6),
      v: new THREE.Vector3((Math.random() - 0.5) * 0.02, rise * (0.7 + Math.random() * 0.6), (Math.random() - 0.5) * 0.02) });
  };
  const headSteam = (n = 1, size = 0.9) => { for (let i = 0; i < n; i++) steamAt(head, (Math.random() - 0.5) * 0.05, HEAD_TOP + 0.02, (Math.random() - 0.5) * 0.04, size); };
  // 머리에서 픽 솟는 김 (화날 때)
  const huff = () => C.puffs(head, HEAD_TOP + 0.02, 4, { size: 0.7, spread: 0.02, rise: 0.16 });
  hooks.hitFx = () => { C.chips(tuft, [FUR, LIGHT], bodyG, 0.07, 5); splash(bodyG, 4, 0.18, 0.4); };
  hooks.dieFx = () => {};
  // 일정한 사이마다 한 번씩 (되풀이 동작에서 김·물방울을 낼 때)
  const ticks = {};
  const every = (key, period, time) => { const i = Math.floor(time / period); if (ticks[key] === i) return false; ticks[key] = i; return true; };

  // 자주 쓰는 손 자리
  const R_UP = [0.085, 0.175, 0.01], L_UP = [-0.085, 0.175, 0.01]; // 두 손 번쩍
  const R_MID = [0.075, 0.09, 0.09], L_MID = [-0.075, 0.09, 0.09]; // 가슴 앞
  const R_SLAM = [0.07, 0, 0.105], L_SLAM = [-0.07, 0, 0.105]; // 앞 물을 내리침
  const ON_HEAD = [-0.028, 0.16, 0.02]; // 왼손으로 머리 위 수건을 집는 자리

  // 수건 건네기 (진 뒤): 왼손으로 머리의 수건을 집어(0.3~0.85초) 앞으로 내밀고(~1.6초), 바가지는 물에 띄워 두고 오른손으로 탕 가장자리(옆 물가)를 톡톡톡(2.1 · 2.6 · 3.1초)
  // hold: 다 끝난 뒤 그 자세로 멈춰 있을 때 (효과는 다시 내지 않음)
  const lastPose = (P, u, t, once, hold) => {
    const give = smooth(seg(u, 0.85, 1.6));
    P.lh = keys3(u, [[0, LH0], [0.55, ON_HEAD], [0.85, ON_HEAD], [1.6, [-0.02, 0.078, 0.125]]]);
    P.towel = u > 0.8 ? 1 : 0;
    P.lean = 0.16 * give;
    P.hx = 0.18 * Math.sin(PI * seg(u, 0.25, 0.95)) + 0.06 * give;
    P.hz = 0.1 * give + 0.02 * Math.sin(t * 1.3);
    P.float = smooth(seg(u, 0.1, 0.6));
    P.lad = 0;
    P.lyaw = 0.9;
    const pat = Math.sin(PI * seg(u, 2.0, 2.2)) + Math.sin(PI * seg(u, 2.5, 2.7)) + Math.sin(PI * seg(u, 3.0, 3.2)); // 톡 칠 때마다 손을 들었다 내림
    P.rh = mix3(RH0, [0.125, 0.008 + 0.03 * pat, 0.03], smooth(seg(u, 1.5, 1.95)));
    P.tw = 0.12 * smooth(seg(u, 1.5, 2.0)); // 두드리는 쪽으로 몸을 살짝
    if (u > 0.5) { P.eyes = 'happy'; P.blink = 1; }
    if (!hold) for (const [i, at] of [2.2, 2.7, 3.2].entries()) if (once(`pat${i}`, at)) splash(arms[1].hand, 3, 0.1, 0.28);
  };

  // P 에 더하는 것: sink 물에 더 잠긴 깊이 (- 이면 솟음) · lean 몸 앞뒤 기울기 (+ 앞으로) · tw 몸 돌리기 (+ 오른쪽) · sway 좌우 기우뚱
  //   hx·hy·hz 머리 (hx + 숙임) · rh·lh 오른손·왼손 자리 [x, y, z] (물 기준) · lad 바가지 기울기 (0 반듯 · + 앞으로 쏟음 · - 치켜듦)
  //   lyaw 바가지 방향 (0 앞 · + 바깥) · water 바가지에 물 · float 바가지를 손에서 놓아 물에 띄움
  //   towel 수건 (0 머리 위 · 1 접은 채 왼손에 · 2 길게 쥠) · twx 긴 수건이 늘어진 각 (0 아래 · PI 위 · PI*1.5 앞) · slip 머리에서 흘러내림 · hop 수건이 폴짝
  let steamK = 0, steamAcc = 0, seen = 'idle', held = false;
  hooks.pose = (P, { state, u, t, once }) => {
    if (state !== seen) { held = state === 'idle' && seen === 'last'; seen = state; } // 수건을 건넨 뒤에는 그 자세로 멈춰 있음
    Object.assign(P, { sink: 0, lean: 0, tw: 0, sway: 0, hx: 0.04, hy: 0, hz: 0, rh: RH0, lh: LH0, lad: 0.05, lyaw: 0.55, water: 0, float: 0,
      towel: 0, twx: 0, slip: 0, hop: 0 });
    if (state === 'last' || held) { lastPose(P, held ? 4 : u, t, once, held); return true; }
    if (state === 'idle') {
      // 느긋하게 숨 쉬며 가끔 두리번(1.5~4초) → 바가지로 물을 떠(5.2~6.1초) 어깨에 끼얹고(6.95초) 눈을 감고 시원해함
      const c = t % 9;
      P.hy = 0.22 * Math.sin(PI * 2 * seg(c, 1.5, 4.0));
      P.hz = 0.03 * Math.sin(t * 0.7);
      P.sway = 0.012 * Math.sin(t * 0.9);
      P.rh = keys3(c, [[5.2, RH0], [5.7, [0.07, -0.012, 0.09]], [6.1, [0.08, 0.03, 0.08]], [6.7, [0.12, 0.13, 0.05]], [7.3, [0.12, 0.13, 0.05]], [7.9, RH0]]);
      P.lad = keys(c, [[5.2, 0.05], [5.7, 0.7], [6.1, -0.1], [6.7, -0.1], [6.95, 0.75], [7.3, 0.75], [7.9, 0.05]]);
      P.lyaw = keys(c, [[5.2, 0.55], [5.7, 0.2], [6.1, 0.3], [6.7, 3.64], [7.3, 3.64], [7.9, 0.55]]); // 바깥으로 빙 돌려 그릇을 어깨 위로
      P.water = c > 5.75 && c < 6.95 ? 1 : 0;
      if (c > 6.95 && c < 7.25 && every('pour', 0.07, t)) C.fall(drop, WATER, C.at(bowl, 0, 0, 0), new THREE.Vector3(0, 0.05, 0), { life: 0.45, spin: 2, outline: false });
      if (c > 6.9 && c < 7.9) { P.eyes = 'closed'; P.blink = 1; P.mouth = 'cat'; P.hx = -0.06; }
      if (c > 7.0 && c < 7.5 && every('ahh', 0.25, t)) steamAt(bodyG, 0.075, 0.09, 0, 0.7);
      return true;
    }
    if (state === 'sleep') {
      // 턱까지 잠겨 꾸벅꾸벅: 고개가 천천히 떨어지다 흠칫 들림 · 머리 위로 김이 모락
      const c = t % 3.2;
      P.sink = SLEEP + 0.003 * Math.sin(t * 1.3);
      P.hx = 0.14 + 0.16 * keys(c, [[0, 0], [2.2, 1], [2.45, -0.2], [3.2, 0]]);
      P.hz = 0.05 * Math.sin(t * 0.8);
      P.rh = [0.08, 0.006, 0.05];
      P.lh = [-0.07, -0.03, 0.04];
      P.eyes = 'closed'; P.blink = 1; P.mouth = 'cat';
      if (every('zz', 1.1, t)) headSteam(1, 0.8);
      return true;
    }
    if (state === 'wake') {
      // 눈을 끔뻑(0.45초) → 물에서 쑥 올라앉고(0.5~1.2초) → 두 팔을 쭉 뻗어 하품(1.1~1.9초) → 제자리
      const up = outBack(seg(u, 0.5, 1.15), 1.2);
      const st = smooth(seg(u, 1.1, 1.4)) * (1 - smooth(seg(u, 1.8, 2.15)));
      P.sink = SLEEP * (1 - up) - 0.008 * st;
      P.hx = 0.2 * (1 - smooth(seg(u, 0.3, 0.9))) - 0.28 * st;
      P.rh = mix3(RH0, [0.1, 0.165, 0.015], st);
      P.lh = mix3(mix3([-0.07, -0.03, 0.04], LH0, smooth(seg(u, 0.5, 1.1))), [-0.1, 0.17, 0.005], st);
      P.lad = lerp(0.05, -1.0, st);
      if (u < 0.45) { P.eyes = 'closed'; P.blink = 1; P.mouth = 'cat'; }
      if (st > 0.4) { P.eyes = 'closed'; P.blink = 1; P.mouth = 'gape'; }
      if (once('rise', 0.75)) splash(bodyG, 8, 0.22, 0.4, true);
      if (once('drip', 1.3)) { splash(arms[0].hand, 3, 0.08, 0.1); splash(arms[1].hand, 3, 0.08, 0.1); }
      return true;
    }
    if (state === 'walk') { // 돌아보기: 걷지 않고 제자리에서 몸만 살짝 흔들림
      P.sway = 0.045 * Math.sin(t * 2.2);
      P.tw = 0.1 * Math.sin(t * 1.1);
      P.hy = 0.22 * Math.sin(t * 1.1);
      P.sink = 0.003 * Math.sin(t * 2.2);
      return true;
    }
    if (state === 'bite') {
      // 바가지를 머리 위로 들었다(0~0.4초) 앞을 톡 내리침(0.5초에 닿음) → 제자리
      const wind = smooth(seg(u, 0, 0.32)) * (1 - smooth(seg(u, 0.4, 0.5)));
      const hit = smooth(seg(u, 0.4, 0.5)) * (1 - smooth(seg(u, 0.66, 1.05)));
      P.rh = keys3(u, [[0, RH0], [0.32, [0.075, 0.165, -0.01]], [0.4, [0.075, 0.165, -0.01]], [0.5, [0.05, 0.03, 0.11]], [0.66, [0.05, 0.035, 0.11]], [1.05, RH0]]);
      P.lad = keys(u, [[0, 0.05], [0.32, -1.2], [0.4, -1.1], [0.5, 0.55], [0.66, 0.45], [1.05, 0.05]]);
      P.lyaw = keys(u, [[0, 0.55], [0.3, 0], [0.7, 0], [1.1, 0.55]]);
      P.lean = -0.12 * wind + 0.28 * hit;
      P.hx = -0.1 * wind + 0.12 * hit;
      P.sink = -0.006 * wind;
      if (u < 0.9) { P.eyes = 'angry'; P.mouth = u > 0.42 && u < 0.75 ? 'grit' : 'frown'; }
      if (once('hit', ONCHEON_MOTIONS.bite.hit)) splash(bowl, 6, 0.18, 0.4, true);
      return true;
    }
    if (state === 'splat') {
      // 뜨거운 물 끼얹기: 앞 물을 바가지로 푹 뜨고(0.3~0.7초) → 몸을 오른쪽으로 틀어 뒤로 당겼다(~1.08초) → 1.2초에 크게 휘둘러 뿌림 → 깔깔(1.35~1.9초)
      P.rh = keys3(u, [[0, RH0], [0.3, [0.065, 0.03, 0.09]], [0.5, [0.06, -0.014, 0.105]], [0.72, [0.07, 0.03, 0.09]], [1.0, [0.115, 0.1, -0.01]], [1.08, [0.115, 0.105, -0.01]],
        [1.22, [0.01, 0.135, 0.1]], [1.45, [0.03, 0.11, 0.095]], [1.9, RH0]]);
      P.lad = keys(u, [[0, 0.05], [0.3, 0.5], [0.5, 0.85], [0.72, -0.1], [1.0, -0.35], [1.08, -0.35], [1.22, 0.55], [1.45, 0.3], [1.9, 0.05]]);
      P.lyaw = keys(u, [[0, 0.55], [0.3, 0.1], [0.72, 0.1], [1.0, 1.2], [1.08, 1.2], [1.22, -0.3], [1.5, 0], [1.9, 0.55]]);
      P.tw = keys(u, [[0, 0], [0.5, -0.1], [1.0, 0.5], [1.08, 0.52], [1.22, -0.35], [1.5, -0.1], [1.9, 0]]);
      P.lean = keys(u, [[0, 0], [0.5, 0.28], [0.75, 0.1], [1.05, -0.15], [1.22, 0.22], [1.5, 0.05], [1.9, 0]]);
      P.hx = keys(u, [[0, 0.04], [0.5, 0.25], [0.9, 0], [1.22, -0.1], [1.9, 0.04]]); // 물을 내려다봤다가 앞을 봄
      P.lh = mix3(LH0, [-0.085, 0.02, 0.07], smooth(seg(u, 0.2, 0.5)) * (1 - smooth(seg(u, 1.4, 1.9))));
      P.water = u > 0.55 && u < 1.18 ? 1 : 0;
      if (once('scoop', 0.5)) splash(bowl, 4, 0.1, 0.25);
      if (once('fling', 1.18)) fling(10);
      if (once('fling2', 1.24)) fling(6);
      if (u > 1.0 && u < 1.3) { P.eyes = 'angry'; P.mouth = 'grit'; }
      else if (u >= 1.3 && u < 2.0) { // 깔깔: 어깨를 들썩
        const lg = smooth(seg(u, 1.3, 1.4)) * (1 - smooth(seg(u, 1.8, 1.95)));
        P.sink = -0.005 * Math.abs(Math.sin((u - 1.3) * PI * 6)) * lg;
        P.hz = 0.07 * Math.sin((u - 1.3) * 20) * lg;
        if (lg > 0.2) { P.eyes = 'happy'; P.blink = 1; P.mouth = 'gape'; }
      }
      return true;
    }
    if (state === 'spray') {
      // 수건 휘두르기: 왼손으로 머리의 수건을 집어(0.32초) 어깨 뒤로 넘겼다(0.72초) → 0.9초에 머리 위로 넘겨 앞으로 착 → 다시 머리에 얹음(1.45초)
      const wind = smooth(seg(u, 0.42, 0.72)) * (1 - smooth(seg(u, 0.8, 0.9)));
      const snap = smooth(seg(u, 0.8, 0.9)) * (1 - smooth(seg(u, 1.1, 1.4)));
      P.lh = keys3(u, [[0, LH0], [0.32, ON_HEAD], [0.42, ON_HEAD], [0.72, [-0.11, 0.15, -0.03]], [0.8, [-0.11, 0.15, -0.03]], [0.92, [-0.03, 0.09, 0.1]], [1.1, [-0.035, 0.085, 0.1]],
        [1.42, ON_HEAD], [1.55, ON_HEAD], [1.8, LH0]]);
      P.towel = u > 0.4 && u < 1.46 ? 2 : 0;
      P.twx = keys(u, [[0.4, 0.2], [0.72, 1.9], [0.8, 2.0], [0.91, 4.9], [1.0, 4.5], [1.12, 4.9], [1.3, 5.7], [1.45, PI * 2]]) + 0.12 * snap * Math.sin(u * 40);
      P.tw = -0.35 * wind + 0.25 * snap;
      P.lean = -0.1 * wind + 0.24 * snap;
      P.hx = 0.18 * Math.sin(PI * seg(u, 0.1, 0.5)) + 0.18 * Math.sin(PI * seg(u, 1.25, 1.7)) + 0.08 * snap; // 수건을 집고 얹을 때 고개를 숙여 줌
      if (u > 0.45 && u < 1.25) { P.eyes = 'angry'; P.mouth = 'grit'; }
      if (once('snap', ONCHEON_MOTIONS.spray.hit)) { C.puffs(towelTip, 0, 5, { size: 0.55, spread: 0.012, rise: 0.04 }); splash(towelTip, 5, 0.2, 0.3); }
      return true;
    }
    if (state === 'quake') {
      // 물장구: 두 손을 번쩍 들었다 앞 물을 크게 내리침 (1.1초) → 다시 들었다 한 번 더 (1.8초)
      const h = keyed([[0, 0], [0.25, 0.2], [0.9, 1], [0.98, 1], [1.1, -1], [1.3, -1], [1.58, 0.85], [1.66, 0.85], [1.8, -1], [2.1, -1], [2.6, -0.5]], u);
      const e = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 2.1, 2.6)));
      const upK = Math.max(0, h), dn = Math.max(0, -h);
      P.rh = mix3(RH0, h >= 0 ? mix3(R_MID, R_UP, upK) : mix3(R_MID, R_SLAM, dn), e);
      P.lh = mix3(LH0, h >= 0 ? mix3(L_MID, L_UP, upK) : mix3(L_MID, L_SLAM, dn), e);
      P.lad = lerp(0.05, h >= 0 ? -1.2 * upK : 0.3 * dn, e);
      P.lyaw = lerp(0.55, 0.25, e);
      P.lean = (-0.14 * upK + 0.3 * dn) * e;
      P.sink = (-0.012 * upK + 0.008 * dn) * e;
      P.hx = (-0.15 * upK + 0.15 * dn) * e;
      if (e > 0.3) { P.eyes = 'angry'; P.mouth = h > 0.5 ? 'o' : 'grit'; }
      ONCHEON_MOTIONS.quake.hits.forEach((at, i) => {
        if (once(`q${i}`, at)) { splash(arms[0].hand, 8, 0.28, 0.6, true); splash(arms[1].hand, 8, 0.28, 0.6); C.puffs(bodyG, 0.01, 6, { size: 0.8, spread: 0.1, rise: 0.05 }); }
        if (u > at && u < at + 0.35) P.sxz *= 1 + 0.03 * bounce(u - at, 6, 30);
      });
      return true;
    }
    if (state === 'howl') {
      // 원숭이 부르기: 왼손을 입가에 대고 고개를 들어 우우 부름 (1.2초에 졸개가 나옴) · 바가지를 든 손은 높이 흔듦
      const h = smooth(seg(u, 0.1, 0.4)) * (1 - smooth(seg(u, 1.9, 2.3)));
      const cry = h * (0.5 + 0.5 * Math.sin(u * 9 - 1)); // 우 · 우 · 우
      P.lh = mix3(LH0, [-0.032, 0.1, 0.082], h);
      P.rh = mix3(RH0, [0.105 + 0.012 * Math.sin(u * 11), 0.15, 0.02], h);
      P.lad = lerp(0.05, -1.1, h);
      P.lyaw = lerp(0.55, 0.2, h);
      P.hx = -0.26 * h - 0.06 * cry;
      P.sink = -0.008 * h - 0.004 * cry;
      P.lean = -0.06 * h;
      if (h > 0.4) { P.eyes = 'angry'; P.mouth = cry > 0.35 ? 'gape' : 'o'; }
      if (once('call', ONCHEON_MOTIONS.howl.hit)) { C.puffs(head, -0.005, 5, { size: 0.5, spread: 0.03, rise: 0.03 }); splash(bodyG, 6, 0.2, 0.3, true); }
      return true;
    }
    if (state === 'phase') {
      // 분노: 얼굴이 빨개지고 머리에서 김이 픽픽 · 두 주먹으로 물을 번갈아 첨벙첨벙
      const k = Math.sin(PI * seg(u, 0.1, 1.5)), on = smooth(seg(u, 0.1, 0.3)) * (1 - smooth(seg(u, 1.25, 1.5)));
      const beat = Math.sin(u * 16);
      P.x = Math.sin(u * 55) * 0.0025 * on;
      P.red = k;
      P.anger = k;
      P.sink = -0.008 * k;
      P.rh = mix3(RH0, [0.075, 0.05 + 0.05 * beat, 0.09], on);
      P.lh = mix3(LH0, [-0.075, 0.05 - 0.05 * beat, 0.09], on);
      P.lad = lerp(0.05, 0.1 - 0.5 * beat, on);
      P.lyaw = lerp(0.55, 0.25, on);
      P.hz = 0.05 * Math.sin(u * 30) * on;
      P.hop = 0.006 * Math.abs(Math.sin(u * 16)) * on; // 수건이 들썩
      P.eyes = 'angry'; P.mouth = 'grit';
      for (const [i, at] of [0.3, 0.6, 0.9, 1.2].entries()) if (once(`huff${i}`, at)) { huff(); splash(arms[i % 2].hand, 5, 0.2, 0.45, i % 2 === 0); }
      return true;
    }
    if (state === 'burst') {
      // 물벼락 (찬물이 쏟아짐): 몸을 부르르 움츠렸다(0.15~1.0초) 1.2초에 두 팔을 번쩍 들어 물을 튀김 → 제자리
      const hug = smooth(seg(u, 0.1, 0.35)) * (1 - smooth(seg(u, 1.0, 1.15)));
      const fl = smooth(seg(u, 1.05, 1.2)) * (1 - smooth(seg(u, 1.5, 1.95)));
      P.x = Math.sin(u * 60) * 0.0022 * hug;
      P.sink = 0.02 * hug - 0.015 * fl;
      P.lean = 0.14 * hug - 0.12 * fl;
      P.hx = 0.18 * hug - 0.2 * fl;
      P.rh = mix3(mix3(RH0, [0.035, 0.05, 0.075], hug), [0.11, 0.165, 0.02], fl);
      P.lh = mix3(mix3(LH0, [-0.035, 0.05, 0.075], hug), [-0.11, 0.165, 0.02], fl);
      P.lad = lerp(lerp(0.05, 0.1, hug), -1.1, fl);
      P.lyaw = lerp(0.55, 0.9, hug);
      P.hop = 0.012 * Math.sin(PI * seg(u, 1.1, 1.45));
      if (hug > 0.3) { P.eyes = 'squint'; P.mouth = 'wavy'; }
      if (fl > 0.3) { P.eyeS = 1.3; P.blink = 1; P.mouth = 'o'; }
      if (once('bang', ONCHEON_MOTIONS.burst.hit)) { splash(bodyG, 16, 0.38, 0.7, true); C.puffs(bodyG, 0.01, 8, { size: 0.9, spread: 0.1, rise: 0.06 }); }
      if (u > 1.2 && u < 1.55) P.sxz *= 1 + 0.04 * bounce(u - 1.2, 6, 30);
      return true;
    }
    if (state === 'down') {
      // 노곤노곤: 0.5초에 걸쳐 눈을 감고 뒤로 기대어 늘어짐, 입가에 미소 · 머리 위로 김이 모락 · 수건이 살짝 흘러내림 → 6.5~6.95초에 다시 바로 앉음
      const f = smooth(seg(u, 0, 0.5)) * (1 - smooth(seg(u, 6.5, 6.95)));
      P.lean = -0.42 * f;
      P.sink = 0.03 * f + 0.002 * Math.sin(u * 1.4) * f;
      P.hx = 0.04 - 0.14 * f; // 고개가 뒤로 넘어감 (얼굴은 위를 조금 봄)
      P.hz = 0.1 * Math.sin(u * 0.9) * f;
      P.sway = 0.03 * Math.sin(u * 0.7) * f;
      P.rh = mix3(RH0, [0.115, 0.004, -0.005], f); // 두 팔은 물 위에 둥둥
      P.lh = mix3(LH0, [-0.115, 0.002, -0.005], f);
      P.lad = 0.05 * (1 - f);
      P.lyaw = lerp(0.55, 1.25, f);
      P.slip = f;
      P.red = 0.25 * f; // 발그레
      if (f > 0.4) { P.eyes = 'closed'; P.blink = 1; P.mouth = 'smile'; }
      if (once('plop', 0.35)) splash(bodyG, 8, 0.2, 0.35, true);
      if (f > 0.5 && every('ahh', 0.8, u)) headSteam(1, 0.9);
      return true;
    }
    if (state === 'hit') { // 움찔: 고개가 젖혀지고 몸이 물에서 출렁, 수건이 폴짝
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.sink = 0.016 * Math.exp(-5 * u) * Math.cos(u * 18);
      P.lean = -0.16 * Math.exp(-5 * u);
      P.hx = -0.25 * Math.exp(-5 * u);
      P.hop = 0.012 * Math.abs(bounce(u, 5, 14));
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
      return true;
    }
    if (state === 'die') {
      // 쓰러지지 않는다: 머쓱하게 웃으며 왼손으로 볼을 긁적이다(0.3~1.3초) 어깨까지 스르르 잠김 (펑 사라지는 구름 없음)
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const shy = smooth(seg(u, 0.15, 0.45)), dip = smooth(seg(u, 0.8, 1.7));
      P.sink = 0.012 * Math.exp(-5 * u) * Math.cos(u * 18) + DEEP * dip;
      P.hx = 0.04 + 0.1 * shy;
      P.hz = -0.1 * shy;
      P.lh = mix3(mix3(LH0, [-0.05, 0.098 + 0.006 * Math.sin(u * 18), 0.055], shy * (1 - dip)), [-0.07, -0.02, 0.05], dip);
      P.rh = mix3(RH0, [0.085, 0.008, 0.05], dip);
      P.red = 0.3 * shy;
      P.sweat = u > 0.3 && u < 1.3;
      if (u > 0.2) { P.eyes = 'happy'; P.blink = 1; P.mouth = 'cat'; }
      if (once('dip', 1.2)) kick = 0;
      return true;
    }
    if (state === 'notice') { // 눈이 동그래지며 고개를 번쩍 (탕에서 뛰어오르지는 않는다)
      const s = u < 0.12 ? 0 : u < 1.0 ? 1 : 1 - seg(u, 1.0, 1.3);
      P.sink = -0.008 * s;
      P.hx = 0.04 - 0.14 * s;
      P.hop = 0.01 * Math.sin(PI * seg(u, 0.12, 0.45));
      P.eyeS = 1 + 0.35 * s;
      P.blink = 1;
      if (s > 0.5) P.mouth = 'o';
      P.bang = u < 0.12 ? 0 : u < 1.0 ? outBack(seg(u, 0.12, 0.3)) : 1 - seg(u, 1.0, 1.3);
      return true;
    }
    if (state === 'angry') { // 바가지를 치켜들고 흔듦 (얼굴·떨림은 공통 동작)
      const k = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1)));
      P.rh = mix3(RH0, [0.09 + 0.012 * Math.sin(u * 30), 0.16, 0.02], k);
      P.lad = lerp(0.05, -1.1, k);
      P.lyaw = lerp(0.55, 0.2, k);
    }
    return false;
  };

  const vH = new THREE.Vector3(), vF = new THREE.Vector3();
  hooks.apply = (P, { t, dt }) => {
    // 몸: 물에 잠긴 만큼 내리고 허리(물 높이)를 축으로 기울임. 몸이 기울어도 얼굴은 앞을 보려 함
    bodyG.position.set(0, -P.sink, 0);
    bodyG.rotation.set(P.lean, P.tw, P.sway);
    head.rotation.set(P.hx - 0.6 * P.lean, P.hy - 0.5 * P.tw, P.hz - 0.5 * P.sway);
    bodyG.updateMatrix();
    inv.copy(bodyG.matrix).invert();
    reach(arms[0], P.lh);
    reach(arms[1], P.rh);
    // 바가지: 오른손에 쥠. 놓으면(float) 앞 물 위에 떠서 까딱거림
    vH.copy(arms[1].hand.position);
    const fl = clamp01(P.float);
    if (fl > 0.001) vH.lerp(vF.set(0.1, 0.006 + 0.0015 * Math.sin(t * 2.1), 0.085).applyMatrix4(inv), fl);
    ladle.position.copy(vH);
    ladle.rotation.set(P.lad - P.lean + 0.04 * fl * Math.sin(t * 1.7), P.lyaw - P.tw, 0);
    water.visible = P.water > 0.5;
    // 수건: 머리 위 · 접은 채 왼손에 · 길게 쥠 가운데 하나만
    const mode = P.towel > 1.5 ? 2 : P.towel > 0.5 ? 1 : 0, slip = clamp01(P.slip);
    towelOn.visible = mode === 0;
    towelHeld.visible = mode === 1;
    towelLong.visible = mode === 2;
    towelOn.position.set(0.018 * slip, HEAD_TOP - 0.0035 - 0.007 * slip + P.hop, -0.002 + 0.004 * slip);
    towelOn.rotation.set(0, 0.25 * slip, -0.5 * slip);
    if (mode === 1) { towelHeld.position.copy(arms[0].hand.position).add(vF.set(0, 0.01, 0.006)); towelHeld.rotation.set(-P.lean, 0.15, 0); }
    if (mode === 2) { towelLong.position.copy(arms[0].hand.position); towelLong.rotation.set(P.twx - P.lean, 0, 0); }
    // 졸린 눈꺼풀: 보통 눈·감은 눈일 때만
    const lidOn = (P.eyes === 'open' && P.eyeS <= 1.15) || P.eyes === 'closed';
    for (const m of lids) m.visible = lidOn;
    // 잔물결: 몸 둘레에서 천천히 퍼졌다 사라짐 (물 높이에 그대로)
    const shown = P.show > 0.5;
    ripples.forEach((m, i) => {
      const k = (t * 0.3 + i * 0.5) % 1, r = lerp(0.088, 0.17, k);
      m.visible = shown;
      m.scale.set(r, 1, r);
      m.material.opacity = 0.5 * Math.min(1, k * 6) * (1 - k) ** 1.2;
    });
    kick += dt;
    bigRing.visible = shown && kick < 0.8;
    if (bigRing.visible) {
      const k = kick / 0.8, r = lerp(0.1, 0.27, 1 - (1 - k) ** 2);
      bigRing.scale.set(r, 1, r);
      bigRing.material.opacity = 0.6 * (1 - k);
    }
    // 몸 둘레 김 (바깥 기믹이 setSteam 으로 짙기를 정함): 짙을수록 구름 조각이 자주 오른다
    if (shown && steamK > 0.001) {
      steamAcc += dt * steamK * 9;
      while (steamAcc >= 1) {
        steamAcc -= 1;
        const a = Math.random() * PI * 2, r = 0.09 + Math.random() * 0.07;
        steamAt(root, Math.sin(a) * r, 0.006, Math.cos(a) * r, 0.7 + 0.5 * steamK, 0.05 + 0.03 * steamK);
      }
    } else steamAcc = 0;
    // 느낌표·화남 표시와 땀은 잠긴 만큼 내려감
    const dipY = Math.max(-0.02, Math.min(SLEEP, P.sink));
    hooks.topY = TOP + 0.015 - dipY;
    hooks.sweatAt[1] = 0.125 - dipY;
  };

  // 바깥(forestboss.js·기믹)이 부름
  // setSteam(k): 몸 둘레에 피어오르는 김의 짙기 0~1 (매 장면 불러도 됨 · 0 이면 김 없음)
  C.api.setSteam = (k) => { steamK = clamp01(Number(k) || 0); };
  C.api.setSpeed = () => {}; // 탕 밖으로 나오지 않으므로 값은 받기만 한다
  return C.api;
}
