// 알코올램프 원숭이: 눈꽃 설산 온천가에 사는 눈원숭이. 복슬복슬한 회갈색 털에 분홍빛 붉은 얼굴, 짧은 꼬리
// 머리 위에 과학실 알코올램프를 얹고 있다 — 둥글납작한 유리병(옅은 하늘색, 속에 파란 알코올이 반쯤) + 하얀 심지 목 + 살랑살랑 흔들리는 주황·노랑 불꽃
// 한 손(+x 쪽 앞발)에는 나무 바가지(둥근 그릇 + 짧은 손잡이)를 들고 있다. 평소엔 네 발로 걷고, 특기·공격·스킬 때는 엉덩이를 깔고 앉는다
// 특기: 온천에 몸을 담근 듯 앉아서 눈을 감고 노곤하게 좌우로 흔들 · 공격: 바가지로 딱 (0.47초에 닿음)
// 스킬 '뜨거운 물 끼얹기': 1.0초에 물이 떨어짐 — 쪼그려 앉아 물을 뜨고(0~0.5초) → 뒤로 크게 젖혔다가(0.5~0.75초) → 위로 힘껏 끼얹음(0.75초) → 깔깔 웃으며 어깨 들썩(1.0~1.6초)
//   떨어지는 물과 맞는 판정은 바깥 코드가 한다. 여기서는 바가지에서 튀어 오르는 물방울만 낸다
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, lerp, clamp01, keys, loft, furGeo } from './forestkit.js';

export const WONSUNG_MOTIONS = {
  walk: { label: '걷기 (네 발로 성큼성큼)', loop: true },
  soak: { label: '노곤노곤 온천욕', dur: 3.0 },
  attack: { label: '공격 (바가지로 딱)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (뜨거운 물 끼얹기, 1.0초에 물이 떨어짐)', dur: 1.6 }, // 닿는 순간 1.0초, 0.75초에 위로 끼얹음
};

const TOP = 0.095; // 머리 꼭대기 높이 (램프는 그 위로 더 솟음: 불꽃 끝이 0.14쯤)
const HIT = 1.0; // 스킬: 물이 떨어지는 순간
const FLING = 0.75; // 스킬: 위로 끼얹기 시작
const HIP_Y = 0.04, SIT_Y = 0.025, HIP_Z = -0.018; // 엉덩이 축 높이 (네 발로 설 때 · 앉았을 때) · 앞뒤 자리
const TILT = 1.25; // 앉았을 때 몸통이 일어선 각
const LEG = 0.036; // 뒷다리 밑동에서 발바닥까지
const K = { fur: '#9a8f84', light: '#d9cfc2', face: '#f07c84', muzzle: '#f8aeb0', skin: '#e8979a', nose: '#7a3a3c',
  glass: '#bfe6f7', alcohol: '#3f8fe0', neck: '#f7f4ec', wick: '#fffdf5', fire: '#ff8a1f', fireIn: '#ffe45c',
  wood: '#b98552', woodIn: '#8d5f38', water: '#8fd6f2', snow: '#ffffff' };

export function createWonsung({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '알코올램프 원숭이', motions: WONSUNG_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.002 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const FUR = mat(K.fur, 0.9), LIGHT = mat(K.light, 0.95), FACE = mat(K.face, 0.7), MUZZLE = mat(K.muzzle, 0.7), SKIN = mat(K.skin, 0.8), NOSE = mat(K.nose, 0.4);
  const ALCOHOL = mat(K.alcohol, 0.25), NECK = mat(K.neck, 0.5), WICK = mat(K.wick, 0.9), WOOD = mat(K.wood, 0.8), WOOD_IN = mat(K.woodIn, 0.85);
  const WATER = mat(K.water, 0.2), SNOW = mat(K.snow, 1), SHARD = mat(K.glass, 0.2);
  // 비치는 것·빛나는 것 (외곽선 없음): 유리병 · 반짝 · 불꽃 겉과 속
  const GLASS = new THREE.MeshStandardMaterial({ color: K.glass, roughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false });
  const SHINE = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });
  const FIRE = new THREE.MeshBasicMaterial({ color: K.fire, transparent: true, opacity: 0.95, depthWrite: false });
  const FIRE_IN = new THREE.MeshBasicMaterial({ color: K.fireIn, transparent: true, opacity: 0.98, depthWrite: false });
  const cF = new THREE.Color(K.fur), cL = new THREE.Color(K.light);
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 비치는 부품 붙이기 (외곽선·그림자 없음)
  const clear = (geo, m, parent, nm, order = 2) => {
    const o = add(geo, m, parent, nm, 0);
    o.userData.noOutline = true;
    o.castShadow = false;
    o.renderOrder = order;
    return o;
  };
  // 공의 윗절반을 눌러 만든 모양: depth 0 이면 위가 평평한 반구(병 속 알코올), 0보다 크면 속이 오목한 그릇(바가지)
  const half = (r, depth = 0) => {
    const g = sph(r, 24, 16), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) p.setY(i, -y * depth); }
    g.computeVertexNormals();
    return g;
  };
  // 불꽃 모양: 아래는 둥글고 위는 뾰족한 물방울 (바닥이 y 0)
  const flameGeo = (r) => {
    const g = sph(1, 16, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), w = y > 0 ? (1 - y) ** 0.55 : 1;
      p.setXYZ(i, p.getX(i) * w * r, ((y > 0 ? y * 1.9 : y * 0.8) + 0.8) * r, p.getZ(i) * w * r);
    }
    g.computeVertexNormals();
    return g;
  };

  // ── 몸통: 엉덩이를 축으로 일어서는 한 덩어리 (네 발일 때는 앞으로 누워 있고, 앉으면 곧추섬). 등은 회갈색, 배는 밝게 ──
  const torso = new THREE.Group();
  torso.name = '몸통';
  core.add(torso);
  add(loft([
    { z: -0.026, w: 0.005, ht: 0.005, hb: 0.005, y: 0.006 }, { z: -0.02, w: 0.021, ht: 0.02, hb: 0.018, y: 0.006 }, { z: -0.004, w: 0.028, ht: 0.026, hb: 0.022, y: 0.006 },
    { z: 0.014, w: 0.027, ht: 0.025, hb: 0.021, y: 0.007 }, { z: 0.03, w: 0.023, ht: 0.022, hb: 0.018, y: 0.009 }, { z: 0.041, w: 0.014, ht: 0.014, hb: 0.012, y: 0.012 },
  ], (c, sy) => c.copy(cF).lerp(cL, 0.85 * (1 - ss(sy, -0.75, -0.05))), { n: 2.1 }), PAINT, torso, '몸');
  // 짧은 꼬리
  const tail = new THREE.Group();
  tail.position.set(0, 0.016, -0.022);
  torso.add(tail);
  add(sph(1, 14, 10).scale(0.006, 0.006, 0.009).translate(0, 0, -0.004), FUR, tail, '꼬리', 0.0014);

  // ── 머리 (몸통이 일어서도 얼굴은 늘 앞을 봄): 털 머리 + 볼 털 + 분홍빛 붉은 얼굴 + 옅은 주둥이 + 둥근 귀 ──
  const head = new THREE.Group();
  head.position.set(0, 0.024, 0.04);
  torso.add(head);
  const HEAD = { c: [0, 0.004, 0.004], r: [0.027, 0.025, 0.024] };
  add(sph(1, 32, 22).scale(...HEAD.r).translate(...HEAD.c), FUR, head, '머리');
  for (const s of [-1, 1]) add(sph(1, 18, 12).scale(0.012, 0.011, 0.014).translate(s * 0.02, -0.007, 0.004), FUR, head, '볼 털', 0.0014);
  const FACE_S = { parent: head, c: [0, 0.002, 0.014], r: [0.0205, 0.0185, 0.0165] }; // 머리 앞으로 살짝 나온 얼굴 판
  add(sph(1, 28, 20).scale(...FACE_S.r).translate(...FACE_S.c), FACE, head, '얼굴', 0.001);
  const MUZ = { parent: head, c: [0, -0.0045, 0.0255], r: [0.0095, 0.007, 0.0075] };
  add(sph(1, 20, 14).scale(...MUZ.r).translate(...MUZ.c), MUZZLE, head, '주둥이', 0.001);
  const nose = add(sph(1, 12, 8).scale(0.0032, 0.0022, 0.002), NOSE, head, '코', 0);
  nose.userData.noRed = true;
  nose.position.set(0, -0.0015, 0.0325);
  C.makeFace(FACE_S, { eye: 0.019, gap: 0.0088, y: 0.008, mouthShape: MUZ, mouthY: -0.0065, mouthW: 0.0095 }); // 얼굴이 이미 붉어서 볼 그림은 넣지 않음
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.027, 0.008, 0.004);
    e.rotation.set(0, s * 0.4, 0);
    head.add(e);
    add(sph(1, 16, 12).scale(0.007, 0.0075, 0.0035), FUR, e, '귀', 0.0014);
    add(sph(1, 12, 10).scale(0.0042, 0.0046, 0.0016).translate(0, 0, 0.0026), SKIN, e, '귀속', 0);
  }

  // ── 머리 위 알코올램프: 유리병(속에 파란 알코올 반쯤) + 하얀 심지 목 + 심지 + 불꽃 ──
  const lamp = new THREE.Group();
  lamp.name = '알코올램프';
  lamp.position.set(0, 0.0275, 0.001);
  head.add(lamp);
  add(half(1).scale(0.0132, 0.0082, 0.0132).translate(0, 0.0085, 0), ALCOHOL, lamp, '알코올', 0.0012);
  clear(sph(1, 24, 16).scale(0.0152, 0.0098, 0.0152).translate(0, 0.0088, 0), GLASS, lamp, '유리병', 3);
  clear(sph(0.0019, 10, 8).translate(-0.0065, 0.0135, 0.009), SHINE, lamp, '반짝', 4);
  add(new THREE.CylinderGeometry(0.0046, 0.0056, 0.006, 14).translate(0, 0.0205, 0), NECK, lamp, '심지 목', 0.0012);
  add(new THREE.CylinderGeometry(0.002, 0.002, 0.004, 8).translate(0, 0.0252, 0), WICK, lamp, '심지', 0);
  const flame = new THREE.Group();
  flame.name = '불꽃';
  flame.position.set(0, 0.0265, 0);
  lamp.add(flame);
  clear(flameGeo(0.0062), FIRE, flame, '불꽃 겉', 4);
  const flameIn = clear(flameGeo(0.0036).translate(0, 0.0008, 0), FIRE_IN, flame, '불꽃 속', 5); // 겉 불꽃 뒤에 그려서 속의 노란 불이 비쳐 보임

  // ── 팔(앞다리) 둘: 어깨에서 돌림. +x 쪽 손에 바가지 ──
  const ARM_AT = [0.021, 0.004, 0.03];
  const armGeo = new THREE.CapsuleGeometry(0.0068, 0.026, 4, 10).translate(0, -0.018, 0);
  const handGeo = sph(1, 14, 10).scale(0.007, 0.005, 0.009).translate(0, -0.039, 0.003);
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * ARM_AT[0], ARM_AT[1], ARM_AT[2]);
    torso.add(g);
    add(armGeo, FUR, g, '팔', 0.0014);
    add(handGeo, SKIN, g, '손', 0.0014);
    return { g, s };
  });
  // 나무 바가지: 손에서 앞으로 뻗은 짧은 손잡이 + 속이 오목한 둥근 그릇. 팔이 어떻게 움직여도 그릇이 기운 정도(P.lad)는 땅 기준
  const BOWL = 0.0125;
  const ladle = new THREE.Group();
  ladle.name = '바가지';
  ladle.position.set(0, -0.039, 0.002);
  arms[1].g.add(ladle);
  add(new THREE.CylinderGeometry(0.0024, 0.0024, 0.022, 10).rotateX(PI / 2).translate(0, 0, 0.008), WOOD, ladle, '바가지 손잡이', 0.0012);
  const bowl = new THREE.Group(); // 그릇 가운데 (물방울·김이 나오는 자리)
  bowl.position.set(0, -0.001, 0.029);
  ladle.add(bowl);
  add(half(BOWL, 0.55), WOOD, bowl, '바가지 그릇', 0.0014);
  add(new THREE.CylinderGeometry(BOWL * 0.78, BOWL * 0.6, 0.0012, 18).translate(0, -BOWL * 0.34, 0), WOOD_IN, bowl, '바가지 속', 0).userData.noOutline = true;
  const water = add(new THREE.CylinderGeometry(BOWL * 0.88, BOWL * 0.88, 0.0012, 18).translate(0, -BOWL * 0.2, 0), WATER, bowl, '바가지 물', 0);
  water.userData.noOutline = true;
  water.visible = false;

  // ── 뒷다리 둘: 몸통이 일어서도 땅을 디디도록 몸통 밖(core)에 둠. 앉으면 앞으로 뻗음 ──
  const legGeo = new THREE.CapsuleGeometry(0.0075, 0.016, 4, 10).translate(0, -0.0135, 0);
  const footGeo = sph(1, 14, 10).scale(0.0075, 0.005, 0.011).translate(0, -0.031, 0.004);
  const hind = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ'; // 앞으로 뻗은 다리를 바깥으로 벌릴 수 있게
    core.add(g);
    add(legGeo, FUR, g, '뒷다리', 0.0014);
    add(footGeo, SKIN, g, '뒷발', 0.0014);
    return { g, s };
  });

  hooks.lie = 0.028;
  hooks.back = 0.035;
  hooks.topY = 0.145; // 느낌표·화남 표시는 불꽃 위로
  hooks.bangX = 0;
  hooks.markZ = 0.025;
  hooks.angerX = -0.045;
  hooks.sweatAt = [0.03, 0.09, 0.05];
  hooks.dust = 'snow';
  hooks.breath = 2.8;
  const fur = furGeo(0.0074);
  const shard = new THREE.OctahedronGeometry(0.0055, 0).scale(1, 0.45, 1); // 유리 조각
  const chip = new THREE.BoxGeometry(0.007, 0.002, 0.004); // 나무 조각
  const flake = new THREE.IcosahedronGeometry(0.0042, 0); // 눈 알갱이
  const drop = sph(0.0042, 10, 8).scale(0.85, 1.25, 0.85); // 물방울
  hooks.hitFx = () => C.chips(fur, [FUR, LIGHT], core, 0.045, 5);
  hooks.dieFx = () => { C.chips(fur, [FUR, LIGHT], core, 0.045, 6); C.chips(shard, [SHARD, ALCOHOL], core, 0.05, 3); C.chips(chip, [WOOD], core, 0.04, 2); };
  // 끼얹은 물: 바가지에서 위로(조금 앞으로) 솟는 물방울. 떨어지는 물은 바깥 코드가 그린다
  const splash = (n) => {
    const from = C.at(bowl, 0, 0, 0), f = C.forward();
    for (let i = 0; i < n; i++) {
      const side = (Math.random() - 0.5) * 0.14, fwd = 0.08 + Math.random() * 0.14;
      C.fall(drop, WATER, from, new THREE.Vector3(f.x * fwd + f.z * side, 0.5 + Math.random() * 0.35, f.z * fwd - f.x * side), { life: 0.5, spin: 3, outline: false });
    }
  };
  const steam = (obj, y, n, spread) => C.puffs(obj, y, n, { size: 0.45, spread, rise: 0.1 }); // 모락모락 김

  // P 에 더하는 것: up 몸통 일으키기 (0 네 발 ~ 1 앉음) · lean 몸통을 더 숙임 (+ 앞으로) · hx·hy·hz 머리
  //   la·ra 왼·오른 팔 각 (땅 기준: 0 아래로 · - 앞으로 · -PI 쯤 머리 위 · + 뒤로) · spread 팔 벌림 · sh 어깨 들썩
  //   lad 바가지 기울기 (땅 기준: 0 반듯 · + 앞으로 쏟음 · - 뒤로 젖힘) · lyaw 바가지를 바깥으로 돌린 각 · water 바가지에 물 (0·1)
  //   step 걸음 박자 · gait 걷는 정도 · fl 불꽃 크기 · fx 불꽃 눕힘 (- 뒤로) · lz 램프 기우뚱 · tw 꼬리 살랑
  let ph = 0;
  const G = C.walker(0.12);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { up: 0, lean: 0, hx: 0, hy: 0, hz: 0, la: 0, ra: 0, spread: 0.06, sh: 0, lad: -0.55, lyaw: 0.45, water: 0,
      step: ph, gait: 0, fl: 1, fx: 0, lz: 0, tw: Math.sin(t * 2.4) * 0.25 });
    if (state === 'idle') { // 가끔 두리번, 고개 까딱
      const c = t % 5.4;
      P.hy = 0.45 * Math.sin(PI * 2 * seg(c, 2.4, 4.4));
      P.hx = 0.06 * Math.sin(PI * seg(c, 0.5, 1.1));
      return false;
    }
    if (state === 'walk') { // 네 발로 성큼성큼: 엇갈린 앞발·뒷발이 함께 나감, 불꽃은 뒤로 눕는다
      ph += dt * 3.2 * G.rate;
      const a = G.amp, s = Math.sin(ph * PI);
      P.step = ph;
      P.gait = a;
      P.y = Math.abs(s) * 0.003 * a;
      P.rz = 0.04 * s * a;
      P.hz = -0.03 * s * a;
      P.hx = 0.05 * Math.sin(ph * PI * 2) * a;
      P.fx = -0.3 * a;
      P.tw = 0.3 * s;
      return true;
    }
    if (state === 'soak') { // 엉덩이를 깔고 앉아 눈을 감고 노곤하게 좌우로 → 개운하게 일어남
      const up = smooth(seg(u, 0.1, 0.55)) * (1 - smooth(seg(u, 2.55, 2.95)));
      const deep = smooth(seg(u, 0.5, 0.9)) * (1 - smooth(seg(u, 2.3, 2.55))); // 푹 잠긴 정도
      const sway = (u - 0.6) * 4.2;
      P.up = up;
      P.rz = 0.11 * Math.sin(sway) * deep;
      P.hz = 0.16 * Math.sin(sway - 0.7) * deep; // 고개는 몸보다 늦게 따라감
      P.hx = -0.08 * deep;
      P.la = -0.75 * up; // 두 손은 무릎 위에
      P.ra = -0.9 * up;
      P.spread = 0.06 + 0.1 * up;
      P.lad = lerp(-0.55, -0.1, up);
      P.sy *= 1 - 0.06 * bounce(u - 0.55, 6, 18) - 0.04 * deep;
      P.sxz *= 1 + 0.03 * deep;
      P.fl = 1 - 0.25 * deep;
      P.red = 0.2 * deep; // 발그레
      if (u > 0.4 && u < 2.8) { P.eyes = u > 2.5 ? 'happy' : 'closed'; P.blink = 1; }
      if (deep > 0.5) P.mouth = 'cat';
      if (once('s1', 0.9)) steam(head, 0.005, 3, 0.034);
      if (once('s2', 1.7)) steam(head, 0.005, 3, 0.034);
      return true;
    }
    if (state === 'attack') { // 몸을 일으키며 바가지를 머리 위로 → 앞으로 내리쳐 딱 (0.47초) → 내려옴
      const wind = smooth(seg(u, 0, 0.28)) * (1 - smooth(seg(u, 0.34, 0.47)));
      const hit = smooth(seg(u, 0.36, 0.47)) * (1 - smooth(seg(u, 0.62, 1.0)));
      const rise = smooth(seg(u, 0, 0.25)) * (1 - smooth(seg(u, 0.75, 1.15)));
      P.up = 0.62 * rise;
      P.lean = 0.25 * hit - 0.12 * wind;
      P.ra = keys(u, [[0, 0], [0.28, -2.7], [0.36, -2.6], [0.47, -1.05], [0.62, -0.95], [1.0, -0.2], [1.2, 0]]);
      P.lad = keys(u, [[0, -0.55], [0.28, -1.0], [0.36, -0.9], [0.47, 0.75], [0.62, 0.6], [1.0, -0.3], [1.2, -0.55]]);
      P.lyaw = 0.05 + 0.4 * (1 - rise);
      P.la = -0.3 * rise;
      P.z = -0.01 * wind + 0.035 * hit;
      P.y = 0.006 * Math.sin(PI * seg(u, 0.3, 0.5));
      P.hx = -0.15 * wind + 0.15 * hit;
      P.fl = 1 + 0.35 * hit;
      P.fx = -0.4 * hit;
      P.eyes = 'angry';
      P.mouth = u > 0.4 && u < 0.75 ? 'grit' : 'frown';
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      if (once('hit', 0.47)) C.chips(flake, [SNOW], bowl, 0, 3, 0.14, false);
      return true;
    }
    if (state === 'skill') {
      // 뜨거운 물 끼얹기: 쪼그려 앉아 바닥의 물을 뜸 (0~0.5초) → 뒤로 크게 젖힘 (0.5~0.75초) → 위로 힘껏 끼얹음 (바가지가 머리 위로)
      //   → 1.0초에 물이 떨어짐 → 바가지를 내리고 깔깔 웃듯 어깨를 들썩
      P.up = keys(u, [[0, 0], [0.22, 0.45], [0.5, 0.5], [FLING, 1], [1.35, 1], [1.6, 0.15]]);
      P.lean = keys(u, [[0, 0], [0.25, 0.15], [0.5, 0.1], [0.72, -0.3], [0.86, 0.2], [HIT, 0.05], [1.6, 0]]);
      P.rx = keys(u, [[0.5, 0], [0.72, -0.22], [0.86, 0.1], [1.05, 0]]);
      P.y = hooks.back * Math.max(0, Math.sin(-P.rx)) + 0.012 * Math.sin(PI * seg(u, FLING, 0.98)); // 젖힐 때 엉덩이가 안 박히게 · 끼얹으며 폴짝
      P.ra = keys(u, [[0, 0], [0.18, -0.55], [0.42, -1.15], [0.5, -0.9], [0.72, 0.95], [0.87, -2.9], [HIT, -2.8], [1.3, -0.5], [1.6, -0.2]]);
      P.lad = keys(u, [[0, -0.55], [0.18, 0.75], [0.32, 0.7], [0.45, -0.15], [0.72, -0.35], [0.8, -0.2], [0.87, -1.2], [HIT, -0.9], [1.3, -0.2], [1.6, -0.4]]);
      P.lyaw = keys(u, [[0, 0.45], [0.2, 0.1], [1.3, 0.1], [1.6, 0.45]]);
      P.la = keys(u, [[0, 0], [0.25, -0.3], [0.5, -0.3], [0.72, 0.3], [0.87, -1.2], [HIT, -1.0], [1.3, -0.5], [1.6, -0.2]]); // 빈손도 같이 번쩍
      P.spread = 0.06 + 0.25 * smooth(seg(u, FLING, 0.87)) * (1 - smooth(seg(u, HIT, 1.3)));
      P.hx = keys(u, [[0, 0], [0.25, 0.3], [0.5, 0.25], [0.72, -0.15], [0.87, -0.4], [HIT, -0.35], [1.15, 0], [1.6, 0]]); // 물을 내려다봤다가 위를 봄
      P.sy *= 1 + 0.09 * Math.sin(PI * seg(u, FLING, HIT));
      P.water = u > 0.36 && u < 0.8 ? 1 : 0;
      P.fl = 1 + 0.5 * Math.sin(PI * seg(u, 0.7, HIT));
      if (once('scoop', 0.36)) steam(bowl, 0, 2, 0.01);
      if (once('fling', 0.8)) splash(7);
      if (once('fling2', 0.85)) splash(4);
      if (u < 0.5) P.eyeS = 1;
      else if (u < FLING) { P.eyes = 'angry'; P.mouth = 'grit'; }
      else if (u < HIT) { P.eyeS = 1.3; P.blink = 1; P.mouth = 'o'; }
      else { // 깔깔
        const lg = smooth(seg(u, HIT, HIT + 0.1)) * (1 - smooth(seg(u, 1.45, 1.6)));
        P.sh = Math.abs(Math.sin((u - HIT) * PI * 6.5)) * lg;
        P.y += 0.003 * P.sh;
        P.hx += -0.1 * lg + 0.06 * P.sh;
        P.hz = 0.08 * Math.sin((u - HIT) * 20) * lg;
        P.eyes = 'happy';
        P.blink = 1;
        P.mouth = 'gape';
      }
      return true;
    }
    if (state === 'notice') { P.up = 0.45 * smooth(seg(u, 0.12, 0.3)) * (1 - seg(u, 1.0, 1.3)); P.fl = 1 + 0.3 * P.up; } // 벌떡 일어나 봄
    if (state === 'angry') { // 일어나 바가지를 치켜들고 흔듦, 불꽃이 확 커짐
      const k = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1)));
      P.up = 0.6 * k;
      P.ra = (-2.4 + 0.25 * Math.sin(u * 30)) * k;
      P.lad = lerp(-0.55, -0.9, k);
      P.fl = 1 + 0.7 * k;
    }
    if (state === 'hit') { P.lz = 0.3 * bounce(u, 5, 22); P.fl = 1 - 0.4 * Math.exp(-4 * u); } // 램프가 기우뚱, 불꽃이 움찔
    return false;
  };

  hooks.apply = (P, { t }) => {
    const up = clamp01(P.up), p = P.step * PI, sw = Math.sin(p) * P.gait, cw = Math.cos(p) * P.gait;
    // 몸통: 엉덩이 축이 앉을수록 낮아지고 조금 앞으로, 몸통은 일어섬
    const hipY = lerp(HIP_Y, SIT_Y, up), hipZ = HIP_Z + 0.012 * up, trx = -TILT * up + P.lean;
    torso.position.set(0, hipY, hipZ);
    torso.rotation.set(trx, 0, 0);
    head.rotation.set(-trx + P.hx - 0.7 * P.rx, P.hy, P.hz - 0.2 * P.limp); // 몸이 서거나 기울어도 얼굴은 앞을 봄
    tail.rotation.set(0, P.tw, 0);
    // 팔: 땅 기준 각에서 몸통이 선 만큼을 뺌. 걸을 때는 엇갈린 뒷발과 함께 나가고, 나가는 발은 살짝 듦
    for (const A of arms) {
      const a = (A.s > 0 ? P.ra : P.la) - 0.5 * sw * A.s - 0.5 * P.limp;
      A.a = a;
      A.g.rotation.set(a - trx, 0, A.s * (P.spread + 0.3 * P.limp));
      A.g.position.set(A.s * ARM_AT[0], ARM_AT[1] + Math.max(0, cw * A.s) * 0.005, ARM_AT[2] + 0.005 * P.sh); // 앉았을 때 머리 쪽이 몸통의 +z
    }
    ladle.rotation.set(P.lad - arms[1].a, P.lyaw, 0);
    water.visible = P.water > 0.5;
    // 뒷다리: 밑동이 낮아진 만큼 앞으로 눕혀 발이 땅에 닿게 (다 앉으면 앞으로 쭉 뻗고 살짝 벌림)
    const oy = hipY - 0.004 - 0.008 * up, sit = Math.acos(Math.min(1, oy / LEG));
    for (const L of hind) {
      L.g.position.set(L.s * 0.017, oy + Math.max(0, -cw * L.s) * 0.005, hipZ + 0.002);
      L.g.rotation.set(-sit + 0.5 * sw * L.s + 0.4 * P.limp, L.s * 0.3 * up, -L.s * 0.3 * P.limp);
    }
    // 램프와 불꽃: 불꽃은 늘 살랑살랑 (크기·기울기가 시간에 따라 바뀜), 몸이 기울면 반대로 눕고, 쓰러지면 꺼짐
    lamp.rotation.set(0, 0, P.lz);
    const f1 = Math.sin(t * 11.3), f2 = Math.sin(t * 7.1 + 1.3), f3 = Math.sin(t * 17.7 + 0.5);
    const size = Math.max(0, P.fl) * (1 - P.limp);
    flame.visible = size > 0.03;
    if (flame.visible) {
      flame.scale.set(size * (1 + 0.08 * f2 - 0.05 * f1), size * (1 + 0.14 * f1 + 0.07 * f3), size * (1 + 0.08 * f3 - 0.05 * f1));
      flame.rotation.set(P.fx + 0.1 * f2, 0, 0.16 * Math.sin(t * 5.3) + 0.07 * f3 - 0.8 * P.rz - P.lz);
      flameIn.scale.set(1 + 0.1 * f3, 1 + 0.2 * Math.sin(t * 13.1 + 2), 1 + 0.1 * f3);
    }
  };
  return C.api;
}
