// 눈덩이 설인: 눈꽃 설산 눈보라 봉우리의 꼬마 설인. 큰 눈덩이처럼 동그란 흰 털북숭이 몸에 작은 머리가 거의 붙어 있고, 짧은 다리와 굵고 긴 두 팔
// 털은 흰색에 옅은 하늘빛 그늘, 얼굴만 털이 없는 옅은 하늘색 살 (까만 콩알 눈 · 작은 입 · 발그레한 볼)
// 머리 위에 눈이 소복이 쌓여 있고 작은 나뭇가지 하나가 꽂혀 있다. 두 발로 서서 뒤뚱뒤뚱 걷는다
// 눈밭이 밝고 몸이 희어서 외곽선을 다른 몬스터보다 굵게 하고, 아래쪽·팔·털 뭉치에 하늘빛 그늘을 넉넉히 넣었다
// 특기: 머리 위 눈을 두 손으로 톡톡 다독이고 흐뭇해함 · 공격: 큰 팔을 내리치기 (0.47초에 닿음)
// 스킬 '눈덩이 던지기': 0~0.45초 몸을 굽혀 눈을 뭉쳐 머리 위로 들어 올림 → 0.6초에 앞으로 높이 던짐 (눈덩이는 위·앞으로 날아가며 사라짐)
//   → 0.6~1.2초 던진 쪽을 손차양하고 바라봄 → 1.2초에 쿵 소리에 움찔 → 2.4초까지 제자리로
//   떨어지는 눈덩이와 맞는 판정은 바깥 코드가 한다. 여기서는 손에 든 눈덩이와 손을 떠나는 모습만 그린다
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, keys, furGeo } from './forestkit.js';

export const SEORIN_MOTIONS = {
  walk: { label: '걷기 (뒤뚱뒤뚱)', loop: true },
  pat: { label: '머리 눈 톡톡', dur: 2.6 },
  attack: { label: '공격 (큰 팔 내리치기)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (눈덩이 던지기: 0.6초에 던짐 · 1.2초에 떨어짐)', dur: 2.4 }, // 0.6초에 손을 떠남 → 1.2초에 떨어짐
};

const TOP = 0.104; // 머리 위 눈 무더기 꼭대기 높이 (나뭇가지 끝은 0.112쯤)
const THROW = 0.6, LAND = 1.2; // 스킬: 눈덩이가 손을 떠나는 순간 · 떨어지는 순간
const HIP = 0.02; // 몸통을 숙이는 축 높이
const SH = [0.0325, 0.036, 0.002]; // 어깨 자리 (몸통 기준)
const ARM = 0.04; // 어깨에서 손까지
const REST = 0.12; // 평소 팔 벌림
const BALL_R = 0.028; // 눈덩이 반지름
const FLY = [0.45, 0.42]; // 던진 눈덩이 빠르기 (위 · 앞)
const OUT = 0.003, OUT_S = 0.0022; // 외곽선 굵기: 큰 부품 · 작은 부품 (흰 몸이 눈 위에서 보이게 굵게)
const K = { fur: '#ffffff', shade: '#c6dbee', deep: '#a9c6e2', face: '#bcd9ee', paw: '#86a7c8', snow: '#ffffff', snowShade: '#cfe2f3', twig: '#7a5234', ball: '#f4faff' };
const ss = THREE.MathUtils.smoothstep; // ss(값, 시작, 끝)

export function createSeorin({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '눈덩이 설인', motions: SEORIN_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.002 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, vertexColors: true });
  const FUR = mat(K.fur, 0.95), SHADE = mat(K.shade, 0.95), FACE = mat(K.face, 0.7), PAW = mat(K.paw, 0.8);
  const SNOW = mat(K.snow, 1), TWIG = mat(K.twig, 0.85), BALL = mat(K.ball, 1);
  const cW = new THREE.Color(K.fur), cS = new THREE.Color(K.deep), cP = new THREE.Color(K.snowShade);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 자리마다 색을 칠한 모양
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  // 위는 희고 아래로 갈수록 하늘빛 그늘 (lo 아래는 다 그늘 · hi 위는 흰색 · k 그늘 세기)
  const shadeDown = (lo, hi, k = 0.9, to = cS) => (c, x, y) => c.copy(cW).lerp(to, k * (1 - ss(y, lo, hi)));

  // ── 몸통 (엉덩이를 축으로 숙임): 큰 눈덩이 같은 둥근 몸 + 아랫도리를 빙 두른 털 뭉치 ──
  const torso = new THREE.Group();
  torso.name = '몸통';
  torso.position.set(0, HIP, 0);
  core.add(torso);
  const BODY = { c: [0, 0.024, 0], r: [0.033, 0.034, 0.032] };
  add(paint(sph(1, 34, 24).scale(...BODY.r).translate(...BODY.c), shadeDown(-0.004, 0.034)), PAINT, torso, '몸', OUT);
  const tuftGeo = sph(1, 14, 10).scale(0.0105, 0.0085, 0.0105);
  for (let i = 0; i < 8; i++) { // 털 뭉치 여덟: 둥근 몸 둘레가 복슬복슬해 보이게
    const a = ((i + 0.5) / 8) * PI * 2, dy = i % 2 ? -0.013 : -0.017, k = 0.94 * Math.sqrt(1 - (dy / BODY.r[1]) ** 2);
    const m = add(tuftGeo, i % 2 ? SHADE : FUR, torso, '털 뭉치', OUT_S);
    m.position.set(Math.sin(a) * BODY.r[0] * k, BODY.c[1] + dy, Math.cos(a) * BODY.r[2] * k);
  }
  add(sph(1, 16, 12).scale(0.013, 0.009, 0.008).translate(0, 0.034, 0.027), FUR, torso, '가슴 털', OUT_S);

  // ── 머리: 몸에 거의 붙은 작은 동그라미 + 볼 털 + 털 없는 하늘색 얼굴 ──
  const head = new THREE.Group();
  head.position.set(0, 0.054, 0.008);
  torso.add(head);
  add(paint(sph(1, 30, 22).scale(0.022, 0.02, 0.021), shadeDown(-0.016, 0.002, 0.7)), PAINT, head, '머리', OUT);
  for (const s of [-1, 1]) add(sph(1, 16, 12).scale(0.0095, 0.0085, 0.01).translate(s * 0.0185, -0.008, 0.004), SHADE, head, '볼 털', OUT_S);
  const FACE_S = { parent: head, c: [0, -0.001, 0.009], r: [0.0155, 0.013, 0.0145] };
  add(sph(1, 26, 18).scale(...FACE_S.r).translate(...FACE_S.c), FACE, head, '얼굴', 0.0014);
  C.makeFace(FACE_S, { eye: 0.015, gap: 0.0065, y: 0.002, mouthY: -0.0065, mouthW: 0.008, blush: [0.0098, -0.0035, 0.0075] });

  // 머리 위에 소복이 쌓인 눈 (납작한 무더기 둘) + 꽂힌 나뭇가지
  const pile = new THREE.Group();
  pile.name = '머리 위 눈';
  pile.position.set(0, 0.013, -0.001);
  head.add(pile);
  add(paint(sph(1, 24, 14).scale(0.0205, 0.0085, 0.0195).translate(0, 0.004, 0), shadeDown(-0.003, 0.005, 0.9, cP)), PAINT, pile, '눈 무더기', OUT_S);
  add(sph(1, 18, 12).scale(0.012, 0.0065, 0.0115).translate(0.002, 0.0105, 0), SNOW, pile, '눈 꼭대기', OUT_S);
  const twig = new THREE.Group();
  twig.position.set(-0.007, 0.009, 0.002);
  pile.add(twig);
  add(new THREE.CylinderGeometry(0.0013, 0.0017, 0.017, 8).translate(0, 0.0085, 0), TWIG, twig, '나뭇가지', 0.0012);
  const fork = add(new THREE.CylinderGeometry(0.001, 0.0013, 0.007, 8).translate(0, 0.0035, 0), TWIG, twig, '잔가지', 0.0012);
  fork.position.set(0, 0.009, 0);
  fork.rotation.z = -0.9;

  // ── 팔 둘: 굵고 길다. 어깨에서 돌림. 손은 짙은 하늘빛 ──
  const armGeo = paint(new THREE.CapsuleGeometry(0.009, 0.022, 4, 12).translate(0, -0.017, 0), shadeDown(-0.034, -0.008, 0.85));
  const handGeo = sph(1, 14, 10).scale(0.01, 0.009, 0.0112).translate(0, -ARM, 0.001);
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    torso.add(g);
    add(armGeo, PAINT, g, '팔', OUT_S);
    add(handGeo, PAW, g, '손', OUT_S);
    const tip = new THREE.Object3D(); // 손끝 (내리칠 때 눈가루가 이는 자리)
    tip.position.set(0, -ARM - 0.006, 0);
    g.add(tip);
    return { g, s, tip };
  });

  // ── 짧은 다리 둘: 몸통이 숙여도 땅을 디디도록 몸통 밖(core)에 둠 ──
  const legGeo = new THREE.CapsuleGeometry(0.0075, 0.004, 4, 10).translate(0, -0.001, 0);
  const footGeo = sph(1, 14, 10).scale(0.0095, 0.006, 0.013).translate(0, -0.007, 0.005);
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    core.add(g);
    add(legGeo, SHADE, g, '다리', OUT_S);
    add(footGeo, PAW, g, '발', OUT_S);
    return { g, s };
  });

  // ── 스킬 때 드는 큰 눈덩이 (평소엔 숨김). 손에 들려 있다가 던지면 위·앞으로 날아가며 작아져 사라진다 ──
  const ball = add(sph(BALL_R, 22, 16), BALL, core, '눈덩이', 0.0026);
  ball.visible = false;
  const held = new THREE.Vector3(0, 0.1, 0); // 손에 들린 자리 (던진 뒤에는 떠난 자리)

  hooks.lie = 0.03;
  hooks.back = 0.03;
  hooks.topY = 0.112; // 느낌표·화남 표시는 나뭇가지 위로
  hooks.bangX = 0;
  hooks.markZ = 0.01;
  hooks.angerX = -0.045;
  hooks.sweatAt = [0.028, 0.085, 0.032];
  hooks.dust = 'snow';
  hooks.breath = 2.2;
  // 맞으면 빠지는 조각: 흰·하늘빛 털 뭉치와 눈 알갱이 · 쓰러질 때는 나뭇가지도
  const tuft = furGeo(0.0075), flake = new THREE.IcosahedronGeometry(0.0042, 0), stick = new THREE.CylinderGeometry(0.0013, 0.0013, 0.012, 6);
  const flakes = (obj, y, n, speed = 0.14) => C.chips(flake, [SNOW], obj, y, n, speed, false);
  const powder = (obj, y, n, size = 0.32) => C.puffs(obj, y, n, { size, m: SNOW, spread: 0.014, rise: 0.03 }); // 눈가루
  hooks.hitFx = () => { C.chips(tuft, [FUR, SHADE], core, 0.05, 5); flakes(pile, 0.006, 3, 0.2); };
  hooks.dieFx = () => { C.chips(tuft, [FUR, SHADE], core, 0.045, 7); flakes(core, 0.06, 4, 0.22); C.chips(stick, [TWIG], core, 0.08, 1); };

  // P 에 더하는 것: lean 몸통 숙임 (+ 앞으로 · - 뒤로) · hx·hy·hz 머리 (hx + 숙임 · - 쳐듦)
  //   la·ra 왼·오른 팔 각 (땅 기준: 0 아래로 · - 앞으로 · -PI 쯤 머리 위 · + 뒤로) · ls·rs 팔 벌림 (- 는 안쪽으로 모음) · sh 어깨 으쓱
  //   step 걸음 박자 · gait 걷는 정도 · pile 머리 위 눈 눌림 (- 는 들썩) · tw 나뭇가지 까딱
  //   ball 눈덩이 크기 (0 이면 숨김) · fly 눈덩이가 손을 떠난 뒤 흐른 시간 (초)
  let ph = 0;
  const G = C.walker(0.06);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { lean: 0, hx: 0, hy: 0, hz: 0, la: 0.04 * Math.sin(t * 1.6), ra: 0.04 * Math.sin(t * 1.6 + 1), ls: REST, rs: REST, sh: 0,
      step: ph, gait: 0, pile: 0, tw: 0.05 * Math.sin(t * 2.3), ball: 0, fly: 0 });
    if (state === 'idle') { // 가끔 두리번, 고개 갸웃
      const c = t % 6.2;
      P.hy = 0.4 * Math.sin(PI * 2 * seg(c, 2.4, 4.6));
      P.hz = 0.1 * Math.sin(PI * seg(c, 0.5, 1.3));
      return false;
    }
    if (state === 'walk') { // 뒤뚱뒤뚱: 디딘 발 쪽으로 몸이 기울고, 팔은 다리와 엇갈려 흔들림
      ph += dt * 3.0 * G.rate;
      const a = G.amp, s = Math.sin(ph * PI);
      P.step = ph;
      P.gait = a;
      P.rz = 0.1 * s * a;
      P.x = -0.003 * s * a;
      P.ry = 0.07 * Math.cos(ph * PI) * a;
      P.y = Math.abs(Math.cos(ph * PI)) * 0.003 * a;
      P.hz = -0.06 * s * a;
      P.la = -0.4 * s * a;
      P.ra = 0.4 * s * a;
      P.ls = P.rs = REST + 0.06 * a;
      P.tw = 0.18 * s * a;
      return true;
    }
    if (state === 'pat') { // 두 손을 머리 위로 올려 눈을 톡톡 네 번 (눈가루가 살짝) → 손을 배에 모으고 흐뭇하게 좌우로 흔들
      const up = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, 1.55, 1.85)));
      const tap = u > 0.4 && u < 1.52 ? 0.5 - 0.5 * Math.cos(PI * 2 * (u - 0.4) / 0.28) : 0; // 0.54 · 0.82 · 1.10 · 1.38초에 꾹
      const glad = smooth(seg(u, 1.7, 1.95)) * (1 - smooth(seg(u, 2.3, 2.58)));
      P.la = P.ra = (-2.72 - 0.3 * tap) * up - 0.5 * glad;
      P.ls = P.rs = REST + (-0.37 - 0.2 * tap) * up - 0.35 * glad;
      P.pile = 0.75 * tap;
      P.hx = 0.06 * tap - 0.08 * glad;
      P.sy *= 1 - 0.035 * tap;
      P.sxz *= 1 + 0.02 * tap;
      P.rz = 0.07 * Math.sin((u - 1.8) * 9) * glad;
      P.hz = 0.1 * Math.sin((u - 1.8) * 9 - 0.6) * glad;
      P.y = 0.003 * Math.abs(Math.sin((u - 1.8) * 9)) * glad;
      P.tw = 0.25 * Math.sin(u * 22) * tap;
      P.blink = 1;
      if (up > 0.6) { P.eyes = 'closed'; P.mouth = 'cat'; }
      else if (glad > 0.2) P.eyes = 'happy';
      if (once('p1', 0.54)) { flakes(pile, 0.008, 2, 0.1); powder(pile, 0.008, 2); }
      if (once('p2', 0.82)) flakes(pile, 0.008, 2, 0.1);
      if (once('p3', 1.1)) { flakes(pile, 0.008, 2, 0.1); powder(pile, 0.008, 2); }
      if (once('p4', 1.38)) flakes(pile, 0.008, 2, 0.1);
      return true;
    }
    if (state === 'attack') { // 오른팔을 머리 뒤로 크게 들었다가 → 몸을 숙이며 앞으로 내리쳐 쿵 (0.47초) → 천천히 일어남
      const wind = smooth(seg(u, 0, 0.28)) * (1 - smooth(seg(u, 0.34, 0.47)));
      const hit = smooth(seg(u, 0.36, 0.47)) * (1 - smooth(seg(u, 0.62, 1.05)));
      P.ra = keys(u, [[0, 0], [0.28, -3.25], [0.36, -3.15], [0.47, -0.8], [0.62, -0.78], [1.0, -0.2], [1.2, 0]]);
      P.rs = REST + 0.15 * wind - 0.18 * hit;
      P.la = 0.5 * wind - 0.55 * hit;
      P.ls = REST + 0.2 * wind;
      P.lean = -0.18 * wind + 0.55 * hit;
      P.ry = -0.22 * wind + 0.16 * hit;
      P.z = -0.008 * wind + 0.03 * hit;
      P.y = 0.007 * Math.sin(PI * seg(u, 0.3, 0.5));
      P.hx = -0.15 * wind + 0.1 * hit;
      P.pile = -0.25 * bounce(u - 0.47, 7, 22);
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      P.eyes = 'angry';
      P.mouth = u > 0.4 && u < 0.8 ? 'grit' : 'frown';
      if (once('hit', 0.47)) { C.dust(arms[1].tip, 0, 5, { size: 0.5, spread: 0.014, speed: 0.13 }); flakes(arms[1].tip, 0.004, 4, 0.18); }
      return true;
    }
    if (state === 'skill') {
      // 눈덩이 던지기: 몸을 굽혀 두 손으로 눈을 뭉침 (0~0.3초) → 머리 위로 번쩍 (0.45초) → 뒤로 젖혔다가 0.6초에 앞으로 높이 던짐
      //   → 오른손으로 손차양하고 던진 쪽을 바라봄 (0.7~1.2초) → 1.2초 쿵 소리에 움찔 → 흐뭇하게 들썩이다 제자리로 (2.4초)
      const both = keys(u, [[0, 0], [0.14, -0.7], [0.3, -0.8], [0.45, -3.0], [0.54, -3.4], [THROW, -2.9], [0.7, -1.3]]);
      const rub = smooth(seg(u, 0.1, 0.16)) * (1 - smooth(seg(u, 0.28, 0.34))); // 눈을 꾹꾹 뭉치는 손
      P.lean = keys(u, [[0, 0], [0.14, 0.6], [0.3, 0.55], [0.45, 0], [0.54, -0.22], [THROW, 0.1], [0.7, 0.35], [0.88, -0.12], [1.18, -0.12], [1.28, 0.12], [1.6, 0], [2.4, 0]]);
      P.ra = u < 0.7 ? both : keys(u, [[0.7, -1.3], [0.88, -2.45], [1.18, -2.45], [1.27, -0.6], [1.6, -0.3], [2.1, -0.1], [2.4, 0]]);
      P.la = u < 0.7 ? both : keys(u, [[0.7, -1.3], [0.9, 0.2], [1.18, 0.2], [1.27, -0.6], [1.6, -0.3], [2.1, -0.1], [2.4, 0]]);
      P.rs = keys(u, [[0, REST], [0.14, -0.2], [0.3, -0.2], [0.45, -0.1], [THROW, -0.05], [0.7, 0.1], [0.88, -0.5], [1.18, -0.5], [1.27, 0.45], [1.7, 0.15], [2.4, REST]]) + 0.08 * Math.sin(u * 42) * rub;
      P.ls = keys(u, [[0, REST], [0.14, -0.2], [0.3, -0.2], [0.45, -0.1], [THROW, -0.05], [0.7, 0.1], [0.9, 0.35], [1.18, 0.35], [1.27, 0.45], [1.7, 0.15], [2.4, REST]]) + 0.08 * Math.sin(u * 42) * rub;
      P.hx = keys(u, [[0, 0], [0.14, 0.3], [0.3, 0.3], [0.45, -0.1], [0.54, -0.25], [0.68, 0.1], [0.88, -0.22], [1.18, -0.22], [1.28, 0.2], [1.5, 0], [2.4, 0]]);
      P.z = 0.012 * Math.sin(PI * seg(u, 0.54, 0.9));
      P.y = 0.006 * Math.sin(PI * seg(u, 0.56, 0.74)) + 0.008 * Math.sin(PI * seg(u, LAND, LAND + 0.2)); // 던지며 폴짝 · 쿵 소리에 폴짝
      P.ball = keys(u, [[0.05, 0], [0.3, 0.6], [0.45, 1]]) * (1 - smooth(seg(u, 0.78, 0.92)));
      P.fly = Math.max(0, u - THROW);
      P.pile = 0.5 * smooth(seg(u, 0.38, 0.45)) * (1 - smooth(seg(u, 0.56, 0.66))); // 눈덩이에 눌림
      P.sy *= 1 + 0.06 * Math.sin(PI * seg(u, 0.54, 0.72)) - 0.16 * bounce(u - LAND, 7, 24);
      P.sxz *= 1 + 0.08 * bounce(u - LAND, 7, 24);
      P.sh = u >= LAND ? Math.exp(-5 * (u - LAND)) : 0;
      if (once('gather', 0.16)) powder(ball, 0, 3, 0.3);
      if (once('throw', THROW)) flakes(ball, 0, 4, 0.12);
      if (once('hop', LAND + 0.2)) C.dust(core, 0.003, 4, { size: 0.4, spread: 0.02, speed: 0.1 });
      P.blink = 1;
      if (u < 0.45) P.mouth = 'cat';
      else if (u < 0.7) { P.eyes = 'angry'; P.mouth = 'grit'; }
      else if (u < LAND) { P.eyeS = 1.3; P.mouth = 'o'; }
      else if (u < LAND + 0.35) { P.eyes = 'squint'; P.mouth = 'wavy'; }
      else if (u < 2.15) { // 맞혔다! 흐뭇하게 들썩
        const lg = smooth(seg(u, LAND + 0.35, LAND + 0.5)) * (1 - smooth(seg(u, 1.95, 2.15)));
        P.y += 0.004 * Math.abs(Math.sin((u - LAND) * PI * 4)) * lg;
        P.hz = 0.08 * Math.sin((u - LAND) * 12) * lg;
        P.eyes = 'happy';
      }
      return true;
    }
    if (state === 'notice') { const k = smooth(seg(u, 0.12, 0.3)) * (1 - seg(u, 1.0, 1.3)); P.la = P.ra = -0.5 * k; P.ls = P.rs = REST + 0.45 * k; P.hx = -0.12 * k; P.pile = -0.3 * bounce(u - 0.5, 6, 20); } // 두 팔을 번쩍 벌리고 봄
    if (state === 'angry') { // 두 팔을 치켜들고 부들부들
      const k = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1)));
      P.la = (-2.6 + 0.25 * Math.sin(u * 30)) * k;
      P.ra = (-2.6 + 0.25 * Math.sin(u * 30 + 2)) * k;
      P.ls = P.rs = REST + 0.35 * k;
      P.tw = 0.3 * Math.sin(u * 40) * k;
    }
    if (state === 'hit') { const k = Math.exp(-5 * u); P.la = P.ra = -1.3 * k; P.ls = P.rs = REST + 0.45 * k; P.pile = -0.35 * bounce(u, 5, 22); P.tw = 0.5 * bounce(u, 5, 24); } // 팔이 번쩍, 머리 위 눈이 들썩
    return false;
  };

  hooks.apply = (P) => {
    const p = P.step * PI, sw = Math.sin(p) * P.gait, cw = Math.cos(p) * P.gait, limp = P.limp;
    torso.rotation.set(P.lean, 0, 0);
    head.rotation.set(-0.5 * P.lean + P.hx + 0.2 * limp, P.hy, P.hz - 0.2 * limp); // 몸이 숙여도 얼굴은 덜 숙임
    pile.scale.set(1 + 0.14 * P.pile, 1 - 0.32 * P.pile, 1 + 0.14 * P.pile);
    twig.rotation.z = 0.35 + P.tw;
    // 팔: 땅 기준 각에서 몸통이 숙인 만큼을 뺌. 쓰러지면 축 늘어짐
    for (const A of arms) {
      const a = (A.s > 0 ? P.ra : P.la) * (1 - limp) - 0.3 * limp;
      A.g.position.set(A.s * SH[0], SH[1] + 0.004 * P.sh, SH[2]);
      A.g.rotation.set(a - P.lean, 0, A.s * ((A.s > 0 ? P.rs : P.ls) + 0.4 * limp));
    }
    // 다리: 걸을 때 번갈아 내딛고, 나가는 발은 살짝 듦
    for (const L of legs) {
      L.g.position.set(L.s * 0.015, 0.013 + Math.max(0, cw * L.s) * 0.004, 0.003);
      L.g.rotation.set(0.55 * sw * L.s - 0.3 * limp, 0, -L.s * 0.25 * limp);
    }
    // 눈덩이: 손을 떠나기 전에는 두 손 사이(팔 끝 조금 너머), 떠난 뒤에는 떠난 자리에서 위·앞으로
    ball.visible = P.ball > 0.01 && limp < 0.01;
    if (ball.visible) {
      if (P.fly <= 0) {
        const a = (P.la + P.ra) / 2 - P.lean, d = ARM + 0.022 * P.ball;
        held.set(0, SH[1] - Math.cos(a) * d, SH[2] - Math.sin(a) * d).applyEuler(torso.rotation).add(torso.position);
        held.y = Math.max(held.y, BALL_R * P.ball); // 바닥에서 뭉칠 때 땅에 안 박히게
      }
      ball.position.set(held.x, held.y + FLY[0] * P.fly, held.z + FLY[1] * P.fly);
      ball.scale.setScalar(P.ball);
    }
  };
  return C.api;
}
