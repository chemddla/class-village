// 온도계 담비: 눈꽃 설산 자작나무 눈밭(Lv53)의 담비. 등줄기를 따라 유리 온도계가 붙어 있다
// 엉덩이 위의 빨간 알에서 목덜미까지 가는 유리관이 이어지고, 그 속 빨간 눈금 줄이 오르내린다. 관 옆에는 작은 눈금 표시
// 옅은 크림색 털에 발·귀 끝·꼬리 끝은 짙은 갈색, 목에는 살구색 턱받이 무늬. 몸은 길쭉하고 다리는 짧다
// 걸을 때 등이 물결치며 구불구불 총총. 특기: 두 발로 서서 두리번
// 공격: 앞발 할퀴기 (0.47초에 닿음) · 스킬: 1.1초에 찬 김이 퍼짐 (부르르 떨며 웅크리는 동안 눈금이 바닥까지 뚝 떨어지고, 그 뒤 천천히 다시 참)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, lerp, clamp01, taperTube, furGeo } from './forestkit.js';

export const DAMBI_MOTIONS = {
  walk: { label: '걷기 (구불구불 총총)', loop: true },
  stand: { label: '두 발로 서서 두리번', dur: 2.6 },
  attack: { label: '공격 (앞발 할퀴기)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (뚝 떨어진 온도)', dur: 2.1 }, // 닿는 순간 1.1초: 제 둘레로 찬 김
};

const TOP = 0.085; // 머리 꼭대기 높이 (귀 끝쯤)
const K = { body: '#f3e4c8', light: '#fdf6e8', dark: '#5a4638', bib: '#f6c49a', red: '#e8443a', ear: '#f2b6a6', ice: '#cdeeff', snow: '#ffffff', glass: '#dff4fc' };
const N = 11; // 등뼈 마디 수 (엉덩이 끝 → 목)
const NR = 40, NA = 24; // 몸 관: 길이 방향 고리 수 · 둘레 칸 수
const LEN = 0.094, STEP = LEN / (N - 1); // 몸길이 · 마디 사이
const Z0 = -0.052, Y0 = 0.032; // 엉덩이 끝 자리 · 등뼈 높이
const S_BULB = 0.13, S_NECK = 0.92; // 온도계: 빨간 알 자리 · 유리관 끝(목덜미) 자리 (0 엉덩이 끝 ~ 1 목)
const ss = THREE.MathUtils.smoothstep; // ss(값, 시작, 끝)
// 몸 굵기 (s: 0 엉덩이 끝 → 1 목): 엉덩이는 둥글게 닫히고, 허리는 살짝 잘록, 목은 조금 가늘게
const rAt = (s) => (0.0186 - 0.0012 * Math.sin(PI * s)) * (1 - 0.16 * ss(s, 0.78, 1)) * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, s / 0.17)) ** 2));
const RW = 1.04, RH = 0.96; // 옆으로 살짝 넓적
// 네 점을 부드럽게 잇는 곡선 (마디 사이 채우기)
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

export function createDambi({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '온도계 담비', motions: DAMBI_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.002 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const SKIN = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 휘는 몸 전용
  SKIN.userData.paint = true; // 매 장면 모양이 바뀌므로 다른 부품과 한 덩이로 묶이지 않게
  const FUR = mat(K.body, 0.9), LIGHT = mat(K.light, 0.95), DARK = mat(K.dark, 0.85), INNER = mat(K.ear, 0.9), NOSE = mat('#3a2a26', 0.3);
  const RED = mat(K.red, 0.35), TIP = mat('#bfe4f2', 0.2), ICE = mat(K.ice, 0.3), SNOW = mat(K.snow, 0.9);
  const GLASS = new THREE.MeshStandardMaterial({ color: K.glass, roughness: 0.05, transparent: true, opacity: 0.45, depthWrite: false });
  const SHINE = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });
  const cB = new THREE.Color(K.body), cL = new THREE.Color(K.light), cD = new THREE.Color(K.dark), cA = new THREE.Color(K.bib);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 자리마다 색을 칠한 모양
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // ── 몸: 등뼈 마디를 따라 휘는 긴 관 (자리는 apply 에서 매 장면 다시 놓음). 배는 밝게, 가슴·목 아래는 살구색 턱받이 ──
  const bodyGeo = new THREE.BufferGeometry();
  {
    const col = new Float32Array((NR + 1) * NA * 3), idx = [], c = new THREE.Color();
    for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
      const s = i / NR, up = Math.sin((j / NA) * PI * 2); // up: 1 등 · -1 배
      c.copy(cB).lerp(cL, 1 - ss(up, -0.75, -0.3)).lerp(cA, ss(s, 0.66, 0.8) * (1 - ss(up, -0.35, 0.1)));
      col.set([c.r, c.g, c.b], (i * NA + j) * 3);
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = i * NA + j, b = i * NA + ((j + 1) % NA), d = a + NA, e = b + NA;
      idx.push(a, b, d, b, e, d); // 겉면이 바깥을 보게
    }
    bodyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NR + 1) * NA * 3), 3));
    bodyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    bodyGeo.setIndex(idx);
  }
  const trunk = add(bodyGeo, SKIN, core, '몸');
  trunk.userData.outlineGeometry = bodyGeo; // 외곽선도 같은 관을 써서 함께 휨
  trunk.userData.noBatch = true;
  trunk.frustumCulled = false;

  // 몸에 붙는 자리들 (보이지 않는 묶음): 등뼈 위 한 자리에 놓이고 그 자리의 기울기를 따른다
  const spot = (nm) => { const g = new THREE.Group(); g.name = nm; core.add(g); return g; };
  const hipG = spot('엉덩이'), chestG = spot('가슴'), headG = spot('목'), tailG = spot('꼬리 밑동'), bulbG = spot('온도계 알'), capG = spot('유리관 끝');

  // ── 다리 넷: 짧은 다리에 짙은 갈색 양말 + 둥근 발 ──
  const LEG_Y = -0.0105;
  const legGeo = paint(new THREE.CapsuleGeometry(0.006, 0.008, 4, 10).translate(0, -0.006, 0), (c, x, y) => c.copy(cB).lerp(cD, ss(-y, 0.007, 0.012)));
  const pawGeo = sph(1, 14, 10).scale(0.0072, 0.005, 0.0095).translate(0, -0.0165, 0.002);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([side, f]) => {
    const g = new THREE.Group();
    g.position.set(side * 0.0115, LEG_Y, 0);
    (f > 0 ? chestG : hipG).add(g);
    add(legGeo, PAINT, g, '다리', 0.0014);
    add(pawGeo, DARK, g, '발', 0.0014);
    return { g, side, front: f > 0, s: f > 0 ? 0.8 : 0.2 };
  });

  // ── 머리: 옆으로 넓적한 둥근 얼굴 · 밝은 주둥이 · 까만 코 · 끝이 짙은 작은 귀 ──
  const head = new THREE.Group();
  headG.add(head);
  const HEAD = { parent: head, c: [0, 0.0095, 0.008], r: [0.027, 0.0232, 0.0255] };
  add(paint(sph(1, 34, 24).scale(...HEAD.r), (c, x, y, z) => c.copy(cB).lerp(cA, ss(-y, 0.006, 0.016) * (1 - ss(z, -0.002, 0.012)))).translate(...HEAD.c), PAINT, head, '머리'); // 턱 밑은 살구색
  const MUZ = { parent: head, c: [0, 0.0015, 0.027], r: [0.011, 0.0082, 0.0115] };
  add(sph(1, 20, 14).scale(...MUZ.r).translate(...MUZ.c), LIGHT, head, '주둥이', 0.0014);
  const nose = add(sph(1, 14, 10).scale(0.004, 0.0032, 0.003), NOSE, head, '코', 0);
  nose.userData.noRed = true;
  nose.position.set(0, 0.0048, 0.0383);
  C.makeFace(HEAD, { eye: 0.0195, gap: 0.0148, y: 0.0135, mouthShape: MUZ, mouthY: -0.002, mouthW: 0.0095, blush: [0.0205, 0.004, 0.0105] });
  const earGeo = paint(sph(1, 20, 14).scale(0.0088, 0.0092, 0.0036), (c, x, y) => c.copy(cB).lerp(cD, ss(y, 0.0005, 0.0055))); // 귀 끝은 짙은 갈색
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0185, 0.0285, 0.004);
    head.add(g);
    const e = new THREE.Group();
    e.rotation.set(0.05, s * 0.3, -s * 0.5);
    g.add(e);
    add(earGeo, PAINT, e, '귀', 0.0014);
    add(sph(1, 14, 10).scale(0.0052, 0.0054, 0.0018).translate(0, -0.0012, 0.0026), INNER, e, '귀속', 0);
    return { g, s };
  });
  const clawAt = new THREE.Object3D(); // 할퀴는 자리 (머리 앞 아래)
  clawAt.position.set(0.008, -0.01, 0.042);
  head.add(clawAt);

  // ── 꼬리: 뒤로 뻗어 살짝 들린 복슬 꼬리, 끝은 짙은 갈색 ──
  const tail = new THREE.Group();
  tailG.add(tail);
  add(taperTube([[0, 0, 0.004], [0, 0.002, -0.012], [0, 0.008, -0.028], [0, 0.016, -0.042], [0, 0.022, -0.052]],
    (t) => (0.0048 + 0.0042 * Math.sin(PI * Math.min(1, t / 0.95) ** 1.1)) * (1 - Math.max(0, (t - 0.6) / 0.4) ** 1.9) ** 0.75 + 0.0008,
    (c, t) => c.copy(cB).lerp(cD, ss(t, 0.6, 0.74)), { n: 32, seg: 14, cap: true }), PAINT, tail, '꼬리', 0.0016);

  // ── 등의 온도계: 엉덩이 위 빨간 알 → 목덜미까지 유리관 → 그 속 빨간 눈금 줄 (길이가 변함) · 관 옆 눈금 표시 ──
  add(sph(0.0088, 20, 14), RED, bulbG, '온도계 알', 0.0016);
  const glint = add(sph(0.0021, 10, 8), SHINE, bulbG, '반짝', 0);
  glint.position.set(-0.0032, 0.0052, 0.0034);
  add(sph(0.0047, 14, 10), TIP, capG, '유리관 끝', 0.0012); // 맑은 유리만으로는 밝은 털에 묻혀 관 끝이 안 보인다
  // 등을 따라 휘는 가는 관 (유리관·눈금 줄): 고리 자리는 apply 에서 매 장면 다시 놓음
  const ROD_S = 10;
  const rod = (m, material, nm) => {
    const geo = new THREE.BufferGeometry(), idx = [];
    for (let q = 0; q < m; q++) for (let j = 0; j < ROD_S; j++) {
      const a = q * ROD_S + j, b = q * ROD_S + ((j + 1) % ROD_S), d = a + ROD_S, e = b + ROD_S;
      idx.push(a, b, d, b, e, d);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((m + 1) * ROD_S * 3), 3));
    geo.setIndex(idx);
    const mesh = add(geo, material, core, nm, 0);
    mesh.userData.noOutline = true;
    mesh.userData.noBatch = true;
    mesh.castShadow = false;
    mesh.frustumCulled = false;
    return { geo, mesh, m };
  };
  const line = rod(14, RED, '눈금 줄');
  const glass = rod(16, GLASS, '유리관');
  glass.mesh.renderOrder = 3;
  const TUBE_UP = 0.0016; // 관 가운데가 등 겉면에서 뜬 높이
  const ticks = [0.3, 0.42, 0.54, 0.66, 0.78].map((s, i) => { // 눈금 표시: 관 오른쪽 옆에 길고 짧게 번갈아
    const g = spot('눈금 자리');
    const r = rAt(s), len = i % 2 ? 0.0038 : 0.0058, a = 0.32;
    const m = add(new THREE.BoxGeometry(len, 0.0012, 0.0015).translate(len / 2, 0, 0), DARK, g, '눈금', 0);
    m.position.set(Math.sin(a) * r * RW, Math.cos(a) * r * RH + 0.0002, 0);
    m.rotation.z = -a - 0.12;
    return { g, s };
  });

  hooks.lie = 0.02;
  hooks.back = 0.02;
  hooks.topY = 0.09;
  hooks.bangX = 0;
  hooks.markZ = 0.045;
  hooks.angerX = -0.04;
  hooks.sweatAt = [0.03, 0.07, 0.05];
  hooks.dust = 'snow';
  hooks.breath = 3.2;
  const fur = furGeo(0.0072);
  const shard = new THREE.OctahedronGeometry(0.0062, 0).scale(1, 0.45, 1); // 납작한 얼음 조각
  const flake = sph(0.0046, 8, 6); // 눈 알갱이
  hooks.hitFx = () => C.chips(fur, [FUR, LIGHT, DARK], core, 0.04, 5);
  hooks.dieFx = () => { C.chips(fur, [FUR, LIGHT, DARK], core, 0.04, 6); C.chips(shard, [ICE, RED], core, 0.045, 4); };
  // 찬 김: 제 둘레 원으로 옅은 하늘색·흰 조각이 낮게 퍼짐
  const frost = (n, speed) => {
    const a0 = Math.random() * PI * 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + Math.random() * 0.6) / n) * PI * 2, ca = Math.cos(a), sa = Math.sin(a), y = 0.01 + Math.random() * 0.012;
      const from = C.at(core, ca * 0.03, y, sa * 0.03 - 0.005), dir = C.at(core, ca * 0.06, y, sa * 0.06 - 0.005).sub(from).setY(0).normalize();
      C.fall(i % 3 === 2 ? flake : shard, i % 2 ? SNOW : ICE, from, dir.multiplyScalar(speed * (0.7 + Math.random() * 0.5)).setY(0.1 + Math.random() * 0.14), { life: 0.9, spin: 6 });
    }
  };

  // P 에 더하는 것: hx·hy 머리 (hx - 위) · up 앞몸 세우기 · hunch 등 웅크림 · shiver 부르르 · step 걸음 박자 · gait 걷는 정도
  //   fk·hk 앞·뒷다리 젖힘 · paw 오른 앞발만 더 (- 앞으로 듦) · tw·tx 꼬리 흔들기·들기 · level 빨간 눈금 줄 길이 (0~1)
  let ph = 0;
  const G = C.walker(0.16);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    const base = 0.7 + 0.035 * Math.sin(t * 1.4); // 평소 눈금: 0.7 쯤에서 살짝 오르내림
    Object.assign(P, { hx: 0, hy: 0, up: 0, hunch: 0, shiver: 0, step: ph, gait: 0, fk: 0, hk: 0, paw: 0, tw: Math.sin(t * 2.2) * 0.16, tx: 0.08, level: base });
    if (state === 'idle') { // 코를 킁킁, 가끔 두리번, 꼬리 살랑
      const c = t % 5;
      P.hx = 0.05 * Math.sin(t * 10) * Math.sin(PI * seg(c, 0.4, 1.3));
      P.hy = 0.45 * Math.sin(PI * 2 * seg(c, 2.2, 4.2));
      return false;
    }
    if (state === 'walk') { // 등이 뒤에서 앞으로 물결치고, 뒷발 한 쌍·앞발 한 쌍이 번갈아 총총
      ph += dt * 4.8 * G.rate;
      P.step = ph;
      P.gait = G.amp;
      P.hx = 0.05 * Math.sin(ph * PI - 4.5);
      P.tx = 0.2;
      P.tw = 0.3 * Math.sin(ph * PI * 0.5);
      return true;
    }
    if (state === 'stand') { // 뒷발로 쭉 일어서서 좌우로 두리번 → 만족하고 내려옴
      const up = smooth(seg(u, 0.1, 0.55)) * (1 - smooth(seg(u, 2.05, 2.5)));
      P.up = up + 0.04 * bounce(u - 0.55, 6, 18);
      P.hy = 0.75 * Math.sin(PI * 2 * seg(u, 0.7, 2.0)) * up;
      P.hx = -0.08 * up;
      P.eyeS = 1 + 0.25 * up * (u < 1.9 ? 1 : 0);
      P.blink = 1;
      P.tx = -0.05 * up;
      P.tw = 0.25 * Math.sin(u * 5) * up;
      P.level = base + 0.06 * up;
      if (u > 2.05) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') { // 앞몸을 들고 오른 앞발을 치켜듦 → 앞으로 덮치며 할큄 (0.47초) → 물러남
      const wind = smooth(seg(u, 0, 0.28)) * (1 - seg(u, 0.3, 0.44)), hit = smooth(seg(u, 0.36, 0.47)) * (1 - smooth(seg(u, 0.62, 1.0)));
      P.up = 0.42 * wind + 0.1 * hit;
      P.z = -0.01 * wind + 0.04 * hit;
      P.y = 0.008 * Math.sin(PI * seg(u, 0.3, 0.5));
      P.paw = -1.5 * wind + 0.3 * hit;
      P.fk = -0.25 * wind;
      P.hx = -0.2 * wind + 0.18 * hit;
      P.tx = 0.45 * (wind + hit);
      P.eyes = 'angry';
      P.mouth = u > 0.4 && u < 0.75 ? 'grit' : 'frown';
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      if (once('claw', 0.47)) C.chips(flake, [SNOW, ICE], clawAt, 0, 3, 0.14);
      return true;
    }
    if (state === 'skill') {
      // 뚝 떨어진 온도: 등을 말고 웅크려 부르르 (눈금 줄이 목덜미에서 엉덩이 알로 쭉 줄어듦) → 1.1초에 몸을 펴며 제 둘레로 찬 김 → 눈금이 천천히 다시 참
      const HIT = 1.1, k = u - HIT;
      const crouch = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, HIT - 0.04, HIT + 0.16)));
      const shiver = u < HIT ? smooth(seg(u, 0.12, 0.4)) : 0.5 * Math.exp(-3 * k);
      const open = u < HIT ? 0 : Math.exp(-3.5 * k) * smooth(seg(k, 0, 0.07)); // 확 편 정도 (잦아들며 제자리로)
      P.hunch = 0.85 * crouch - 0.25 * open;
      P.sy *= 1 - 0.13 * crouch + 0.1 * open;
      P.sxz *= 1 + 0.06 * crouch - 0.03 * open;
      P.hx = 0.35 * crouch - 0.3 * open;
      P.shiver = shiver;
      P.x = Math.sin(u * 62) * 0.0016 * shiver * (u < HIT ? 1 : 0);
      P.tx = -0.2 * crouch + 0.5 * open;
      P.level = u < HIT ? lerp(base, 0, smooth(seg(u, 0.2, HIT - 0.02))) : lerp(0, base, smooth(seg(u, HIT + 0.3, 2.05)));
      if (once('frost', HIT)) frost(16, 0.42);
      if (once('frost2', HIT + 0.1)) frost(9, 0.26);
      P.eyes = u < HIT ? 'squint' : u < HIT + 0.6 ? 'open' : 'closed';
      P.eyeS = u >= HIT && u < HIT + 0.6 ? 1.3 : 1;
      P.blink = 1;
      P.mouth = u < HIT ? 'wavy' : 'o';
      return true;
    }
    if (state === 'notice') { P.up = 0.4 * smooth(seg(u, 0.12, 0.3)) * (1 - seg(u, 1.0, 1.3)); P.tx = 0.4; }
    if (state === 'angry') { P.hunch = 0.35 * smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1))); P.shiver = 0.5 * P.hunch; P.tx = 0.55; P.level = base + 0.25 * P.hunch; } // 화나면 눈금이 치솟음
    return false;
  };

  // ── 몸 다시 휘기: 등뼈 마디 → 매끈한 곡선 → 고리 (고리의 등 방향은 앞 고리에서 이어받아 비틀리지 않게) ──
  const nodes = Array.from({ length: N }, () => new THREE.Vector3());
  const mk = () => Array.from({ length: NR + 1 }, () => new THREE.Vector3());
  const ringP = mk(), ringT = mk(), ringN = mk(), ringB = mk();
  const ringR = Float32Array.from({ length: NR + 1 }, (_, i) => rAt(i / NR));
  const F = { p: new THREE.Vector3(), t: new THREE.Vector3(), n: new THREE.Vector3(), b: new THREE.Vector3(), r: 0 };
  const _m = new THREE.Matrix4(), _c = new THREE.Vector3();
  const bend = () => {
    const g = (j) => nodes[Math.max(0, Math.min(N - 1, j))];
    for (let i = 0; i <= NR; i++) {
      const f = (i / NR) * (N - 1), k = Math.min(N - 2, Math.floor(f)), tt = f - k, a = g(k - 1), b = g(k), c = g(k + 1), d = g(k + 2);
      ringP[i].set(cr(a.x, b.x, c.x, d.x, tt), cr(a.y, b.y, c.y, d.y, tt), cr(a.z, b.z, c.z, d.z, tt));
    }
    const pos = bodyGeo.attributes.position;
    F.n.set(0, 1, 0);
    for (let i = 0; i <= NR; i++) {
      const t = ringT[i].copy(ringP[Math.min(NR, i + 1)]).sub(ringP[Math.max(0, i - 1)]).normalize();
      const n = ringN[i].copy(F.n).addScaledVector(t, -F.n.dot(t)).normalize(); // 등 방향
      F.n.copy(n);
      const bx = ringB[i].crossVectors(n, t).normalize(); // 오른쪽 옆 방향
      const p = ringP[i], rw = ringR[i] * RW, rh = ringR[i] * RH;
      for (let j = 0; j < NA; j++) {
        const an = (j / NA) * PI * 2, ca = Math.cos(an) * rw, sa = Math.sin(an) * rh;
        pos.setXYZ(i * NA + j, p.x + bx.x * ca + n.x * sa, p.y + bx.y * ca + n.y * sa, p.z + bx.z * ca + n.z * sa);
      }
    }
    pos.needsUpdate = true;
    bodyGeo.computeVertexNormals();
    bodyGeo.computeBoundingSphere();
  };
  // 등뼈 위 s 자리의 가운데·방향을 F 에 담음
  const frameAt = (s) => {
    const f = clamp01(s) * NR, i = Math.min(NR - 1, Math.floor(f)), k = f - i;
    F.p.lerpVectors(ringP[i], ringP[i + 1], k);
    F.t.lerpVectors(ringT[i], ringT[i + 1], k).normalize();
    F.n.lerpVectors(ringN[i], ringN[i + 1], k).normalize();
    F.b.lerpVectors(ringB[i], ringB[i + 1], k).normalize();
    F.r = rAt(s);
    return F;
  };
  // 묶음 g 를 s 자리에 놓고 (옆 lx · 등 쪽 ly · 앞 lz 만큼 옮겨) 그 자리 기울기를 따르게 함. 돌려주는 값: 그 자리가 위로 들린 각
  const place = (g, s, lx = 0, ly = 0, lz = 0) => {
    frameAt(s);
    g.position.copy(F.p).addScaledVector(F.b, lx).addScaledVector(F.n, ly).addScaledVector(F.t, lz);
    g.quaternion.setFromRotationMatrix(_m.makeBasis(F.b, F.n, F.t));
    return Math.atan2(F.t.y, Math.hypot(F.t.x, F.t.z));
  };
  // 등 위의 가는 관을 sa ~ sb 자리에 놓음 (두 끝은 오므림)
  const layRod = (R, sa, sb, rad) => {
    const pos = R.geo.attributes.position;
    for (let q = 0; q <= R.m; q++) {
      frameAt(lerp(sa, sb, q / R.m));
      _c.copy(F.p).addScaledVector(F.n, F.r * RH + TUBE_UP);
      const rr = rad * (q === 0 || q === R.m ? 0.2 : q === 1 || q === R.m - 1 ? 0.8 : 1);
      for (let j = 0; j < ROD_S; j++) {
        const an = (j / ROD_S) * PI * 2, ca = Math.cos(an) * rr, sa2 = Math.sin(an) * rr;
        pos.setXYZ(q * ROD_S + j, _c.x + F.b.x * ca + F.n.x * sa2, _c.y + F.b.y * ca + F.n.y * sa2, _c.z + F.b.z * ca + F.n.z * sa2);
      }
    }
    pos.needsUpdate = true;
    R.geo.computeVertexNormals();
  };

  hooks.apply = (P, { t }) => {
    // 등뼈 마디: 엉덩이 끝에서 마디마다 기울기를 쌓아 나감 (평소엔 목 쪽이 살짝 들림 · 서면 허리부터 곧추섬 · 웅크리면 등이 둥글게 솟음)
    const up = clamp01(P.up), flat = (1 - up) * (1 - P.limp), wave = P.step * PI;
    let z = Z0, y = Y0 - 0.0095 * P.hunch;
    for (let i = 0; i < N; i++) {
      if (i) {
        const sm = (i - 0.5) / (N - 1);
        const th = 0.75 * ss(sm, 0.68, 1) * flat + 1.4 * up * ss(sm, 0.2, 0.62) + 0.55 * P.hunch * Math.cos(PI * sm);
        z += STEP * Math.cos(th);
        y += STEP * Math.sin(th);
      }
      const s = i / (N - 1);
      nodes[i].set(
        Math.sin(wave * 0.5 - s * 3.2) * 0.0035 * P.gait * (1 - up) + Math.sin(t * 75 + i * 1.3) * 0.0011 * P.shiver, // 좌우로 구불구불 · 부르르
        y + (0.5 + 0.5 * Math.sin(wave - s * 4.5)) * 0.0055 * P.gait, // 걸을 때 등이 뒤에서 앞으로 물결침
        z,
      );
    }
    bend();

    // 다리: 몸 물결이 솟는 자리의 발이 들리며 앞으로 나감. 몸이 들려도 다리는 땅 쪽을 향하게 (서면 앞발을 가슴 앞에 모음)
    const pitchHip = place(hipG, 0.2), pitchChest = place(chestG, 0.8);
    for (const L of legs) {
      const p = wave - L.s * 4.5 + L.side * 0.35;
      const a = 0.5 * Math.cos(p) * P.gait + (L.front ? P.fk + (L.side > 0 ? P.paw : 0) : P.hk);
      L.g.rotation.x = a + (L.front ? pitchChest * (1 - 0.35 * up) : pitchHip) + 0.5 * P.limp;
      L.g.rotation.z = -L.side * 0.35 * P.limp;
      L.g.position.y = LEG_Y + Math.max(0, Math.sin(p)) * 0.003 * P.gait;
    }
    // 머리: 목이 들려도 얼굴은 늘 앞을 봄
    const pitchNeck = place(headG, 1, 0, 0, 0.004);
    head.rotation.set(pitchNeck + P.hx, P.hy, -0.2 * P.limp);
    for (const { g, s } of ears) g.rotation.set(-0.25 * P.perk, 0, -s * 0.4 * P.limp);
    place(tailG, 0.05, 0, 0.002, -0.004);
    tail.rotation.set(P.tx - 0.4 * P.limp, P.tw, 0);

    // 온도계: 알·관 끝·눈금 표시는 등 위 제자리에, 빨간 눈금 줄은 알에서 level 만큼만
    place(bulbG, S_BULB, 0, rAt(S_BULB) * RH + 0.001, 0);
    place(capG, S_NECK, 0, rAt(S_NECK) * RH + TUBE_UP, 0);
    for (const k of ticks) place(k.g, k.s);
    const lv = clamp01(P.level);
    line.mesh.visible = lv > 0.02;
    if (line.mesh.visible) layRod(line, S_BULB, lerp(S_BULB, S_NECK, lv), 0.0023);
    layRod(glass, S_BULB + 0.02, S_NECK, 0.0044);
  };
  return C.api;
}
