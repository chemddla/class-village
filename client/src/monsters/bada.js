// 말굽자석 바다코끼리: 눈꽃 설산 얼음 호수의 듬직한 바다코끼리. 엄니 두 개가 말굽자석의 두 다리다 — 한쪽은 빨강, 다른 쪽은 파랑, 끝은 은색
// 밤갈색 통통한 몸(배는 밝게), 넓적한 주둥이에 콧수염 점, 앞지느러미 둘과 뒤 꼬리지느러미 둘. 느릿하고 무겁게 꿈틀꿈틀 기어 다닌다
// 특기: 크게 하품하고 콧수염을 부르르 · 공격: 머리를 들었다 엄니로 내려찍기 (0.47초에 닿음)
// 스킬 '끌어당기기': 1.2초에 끌어당김 (고개를 쳐들고 엄니를 내밀어 웅웅 떨다가 홱 당김) → 2.2초에 쿵 (윗몸을 일으켰다 앞지느러미로 땅을 침)
// 바깥에서 부르는 것: api.setPull(k) 엄니가 빛나는 정도 (0~1)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, bounce, clamp01, furGeo } from './forestkit.js';

export const BADA_MOTIONS = {
  walk: { label: '걷기 (꿈틀꿈틀 기어감)', loop: true },
  yawn: { label: '하품하고 콧수염 부르르', dur: 2.8 },
  attack: { label: '공격 (엄니 내려찍기)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (끌어당기기: 1.2초에 당김 · 2.2초에 쿵)', dur: 2.8 }, // 1.2초에 끌어당김 → 2.2초에 앞지느러미로 쿵
};

const TOP = 0.095; // 머리 꼭대기 높이
const PULL_AT = 1.2, SLAM_AT = 2.2; // 스킬: 끌어당기는 순간 · 땅을 치는 순간
const K = { body: '#8a5a3c', belly: '#c79a72', muzzle: '#e2bf9a', dot: '#5a3826', fin: '#6b432c', nose: '#3a2622', red: '#e5484a', blue: '#3f7fe0', silver: '#d5dbe2', snow: '#ffffff' };
const HIND_AT = [0, 0.03, -0.012]; // 뒷몸이 좌우로 꿈틀대는 축
const CHEST_AT = [0, 0.03, -0.008]; // 윗몸을 일으키는 축 (몸 가운데 아래)
const TUSK_LEN = 0.035, TUSK_R = 0.0068, TUSK_TILT = 0.22; // 엄니: 축 아래 길이 · 굵기 · 평소 앞으로 기운 각
const ss = THREE.MathUtils.smoothstep; // ss(값, 시작, 끝)

export function createBada({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '말굽자석 바다코끼리', motions: BADA_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0016 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, vertexColors: true });
  const HIDE = mat(K.body, 0.85), MUZZLE = mat(K.muzzle, 0.9), DOT = mat(K.dot, 0.8), FIN = mat(K.fin, 0.8), NOSE = mat(K.nose, 0.4);
  const SILVER = mat(K.silver, 0.3), SNOW = mat(K.snow, 1);
  const RED_BIT = mat(K.red, 0.4), BLUE_BIT = mat(K.blue, 0.4); // 튀는 조각용 (엄니 재질은 빛을 따로 넣으므로 같이 쓰지 않는다)
  const cB = new THREE.Color(K.body), cL = new THREE.Color(K.belly);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 자리마다 색을 칠한 모양
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  const belly = (lo, hi) => (c, x, y) => c.copy(cB).lerp(cL, 1 - ss(y, lo, hi)); // 아래쪽(배)은 밝게

  // ── 뒷몸: 통통한 덩이 + 오므라드는 엉덩이 + 꼬리지느러미 둘 (좌우로 꿈틀) ──
  const hindG = new THREE.Group();
  hindG.position.set(...HIND_AT);
  core.add(hindG);
  add(paint(sph(1, 30, 20).scale(0.045, 0.037, 0.042).translate(0, 0.007, -0.016), belly(-0.024, -0.006)), PAINT, hindG, '뒷몸');
  const tailG = new THREE.Group();
  tailG.position.set(0, -0.008, -0.05);
  hindG.add(tailG);
  add(paint(sph(1, 22, 16).scale(0.028, 0.022, 0.024), belly(-0.016, 0)), PAINT, tailG, '엉덩이');
  const finGeo = sph(1, 18, 12).scale(0.012, 0.0045, 0.016).translate(0, 0, -0.012);
  const fins = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.009, -0.011, -0.016);
    tailG.add(g);
    add(finGeo, FIN, g, '꼬리지느러미', 0.0016);
    return { g, s };
  });

  // ── 윗몸 (일으켜 세움): 가슴 + 앞지느러미 둘 + 머리 ──
  const chestG = new THREE.Group();
  chestG.position.set(...CHEST_AT);
  core.add(chestG);
  add(paint(sph(1, 30, 22).scale(0.041, 0.04, 0.04).translate(0, 0.01, 0.026), belly(-0.024, -0.004)), PAINT, chestG, '가슴');
  const padGeo = sph(1, 20, 12).scale(0.02, 0.0065, 0.015);
  const flippers = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.034, -0.014, 0.026);
    chestG.add(g);
    const pad = add(padGeo, FIN, g, '앞지느러미', 0.0018);
    pad.position.set(s * 0.015, -0.006, 0);
    const tip = new THREE.Object3D(); // 지느러미 끝 (땅을 칠 때 눈가루가 이는 자리)
    tip.position.set(s * 0.028, -0.01, 0);
    g.add(tip);
    return { g, s, tip };
  });

  // 머리: 둥근 머리 · 넓적한 주둥이 (콧수염 점 · 코) · 말굽자석 엄니 둘
  const head = new THREE.Group();
  head.position.set(0, 0.028, 0.045);
  chestG.add(head);
  const HEAD = { parent: head, c: [0, 0.006, 0.006], r: [0.032, 0.029, 0.029] };
  add(sph(1, 32, 24).scale(...HEAD.r).translate(...HEAD.c), HIDE, head, '머리');
  const snout = new THREE.Group(); // 주둥이째 부르르 떨 수 있게 따로 묶음
  snout.position.set(0, -0.006, 0.029);
  head.add(snout);
  const MUZ = { parent: snout, c: [0, 0, 0], r: [0.024, 0.0145, 0.014] };
  add(sph(1, 26, 18).scale(...MUZ.r), MUZZLE, snout, '주둥이', 0.0016);
  for (const s of [-1, 1]) for (const [x, y] of [[0.0085, 0.0035], [0.014, -0.001], [0.0185, 0.004]]) { // 콧수염 점: 한쪽에 셋
    const d = add(sph(0.0017, 10, 8), DOT, snout, '콧수염 점', 0);
    d.position.copy(C.onShape(MUZ, s * x, y, 0).p);
    d.userData.noRed = true;
  }
  const nose = add(sph(1, 14, 10).scale(0.005, 0.0034, 0.003), NOSE, snout, '코', 0);
  nose.position.copy(C.onShape(MUZ, 0, 0.0085, 0.0004).p);
  nose.userData.noRed = true;
  C.makeFace(HEAD, { eye: 0.02, gap: 0.014, y: 0.015, sclera: 0.6, mouthShape: MUZ, mouthY: -0.0055, mouthW: 0.018, blush: [0.0235, 0.003, 0.01] });
  const mouthAt = new THREE.Object3D(); // 입 앞 (하품할 때 입김이 나오는 자리)
  mouthAt.position.set(0, -0.005, 0.018);
  snout.add(mouthAt);

  // 엄니 = 말굽자석의 두 다리: 왼쪽(-x)은 빨강, 오른쪽(+x)은 파랑, 끝은 은색. 끝을 평평하게 잘라 자석처럼 보이게
  const barGeo = new THREE.CylinderGeometry(TUSK_R, TUSK_R, 0.03, 16).translate(0, -0.009, 0); // 위쪽 끝은 주둥이 속에 묻힘
  const tipGeo = new THREE.CylinderGeometry(TUSK_R, TUSK_R * 0.93, 0.011, 16).translate(0, -TUSK_LEN + 0.0055, 0);
  const WHITE = new THREE.Color('#ffffff'), tint = new THREE.Color();
  const tusks = [[-1, K.red], [1, K.blue]].map(([s, color]) => {
    const g = new THREE.Group();
    g.position.set(s * 0.013, -0.016, 0.028);
    head.add(g);
    const bar = add(barGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.35 }), g, s < 0 ? '빨간 엄니' : '파란 엄니', 0.0016);
    bar.userData.glow = true; // 스스로 빛남: 공통 번쩍임이 이 빛을 덮어쓰지 않게 (아래 apply 에서 직접 넣는다)
    bar.userData.noBatch = true; // 엄니마다 빛이 달라 다른 부품과 묶지 않음
    add(tipGeo, SILVER, g, '엄니 끝', 0.0016);
    const tip = new THREE.Object3D(); // 엄니 끝 (내려찍을 때 눈가루가 이는 자리)
    tip.position.set(0, -TUSK_LEN, 0);
    g.add(tip);
    return { g, s, bar, tip, col: new THREE.Color(color) };
  });

  hooks.lie = 0.042;
  hooks.back = 0.066; // 몸이 길어 뒤로 젖혀지면 꼬리가 땅에 박히므로 넉넉히
  hooks.topY = 0.105;
  hooks.bangX = 0;
  hooks.markZ = 0.04;
  hooks.angerX = -0.05;
  hooks.sweatAt = [0.03, 0.085, 0.06];
  hooks.dust = 'snow';
  hooks.breath = 1.7;
  // 맞으면 빠지는 조각: 갈색 털 뭉치와 눈 알갱이 · 쓰러질 때는 자석 조각도
  const tuft = furGeo(0.0075), snowBit = new THREE.IcosahedronGeometry(0.005, 0), magBit = new THREE.BoxGeometry(0.008, 0.005, 0.005);
  const snowChips = (obj, y, n, speed = 0.22) => C.chips(snowBit, [SNOW], obj, y, n, speed, false);
  const snowPuff = (obj, y, n, size = 0.4) => C.puffs(obj, y, n, { size, m: SNOW, spread: 0.012, rise: 0.025 }); // 눈가루·입김
  hooks.hitFx = () => { C.chips(tuft, [HIDE, FIN], core, 0.05, 5); snowChips(core, 0.06, 2); };
  hooks.dieFx = () => { C.chips(tuft, [HIDE, FIN, MUZZLE], core, 0.045, 7); C.chips(magBit, [RED_BIT, BLUE_BIT, SILVER], core, 0.05, 5); };
  // 앞지느러미로 쿵: 두 지느러미 밑에서 눈가루가 퍼짐
  const slam = (size = 1) => {
    for (const F of flippers) C.dust(F.tip, 0, Math.round(7 * size), { size: 0.65 * size, spread: 0.022 * size, speed: 0.17 * size });
    snowChips(flippers[0].tip, 0.004, Math.round(3 * size));
    snowChips(flippers[1].tip, 0.004, Math.round(3 * size));
  };

  // P 에 더하는 것: up 윗몸 일으키기 (각) · hx·hy·hz 머리 (hx + 숙임 · - 쳐듦) · ff 앞지느러미 [왼, 오른] 앞으로 젓기 · fu 앞지느러미 [왼, 오른] 들기
  //   hind 뒷몸 좌우 꿈틀 · tx·tw 꼬리 들기·흔들기 · tf 꼬리지느러미 까딱 · tk 엄니 앞으로 내밀기 (- 는 당김) · tj 엄니 떨림 · wq 콧수염(주둥이) 부르르 · mag 엄니 빛 (동작이 스스로 내는 만큼)
  let ph = 0;
  let pull = 0; // 바깥(api.setPull)에서 넣는 엄니 빛
  const G = C.walker(0.09);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { up: 0.02 * Math.sin(t * 1.7), hx: 0.02 * Math.sin(t * 1.2), hy: 0, hz: 0, ff: [0, 0], fu: [0, 0], hind: 0, tx: 0, tw: 0.08 * Math.sin(t * 1.4), tf: 0.1 * Math.sin(t * 2.1), tk: 0, tj: 0, wq: 0, mag: 0 });
    if (state === 'idle') { // 느긋하게 숨쉬며 가끔 두리번, 앞지느러미로 바닥을 톡톡
      const c = t % 6.4;
      P.hy = 0.4 * Math.sin(PI * 2 * seg(c, 2.6, 5.0));
      const pat = Math.max(0, Math.sin(PI * 4 * seg(c, 0.6, 1.4)));
      P.fu = [0, 0.3 * pat];
      P.tf += 0.3 * Math.sin(PI * seg(c, 5.2, 5.8));
      return false;
    }
    if (state === 'walk') { // 앞지느러미를 번갈아 뻗어 짚고 몸을 끌어당김: 뒷몸은 반대로 꿈틀, 윗몸은 들썩
      ph += dt * 1.25 * G.rate;
      const c = ph * PI * 2, a = G.amp;
      P.ff = [0.55 * Math.sin(c) * a, 0.55 * Math.sin(c + PI) * a];
      P.fu = [0.32 * Math.max(0, Math.cos(c)) * a, 0.32 * Math.max(0, Math.cos(c + PI)) * a]; // 앞으로 뻗는 동안에만 듦
      P.hind = -0.17 * Math.sin(c) * a;
      P.ry = 0.05 * Math.sin(c) * a;
      P.rz = 0.04 * Math.sin(c) * a;
      P.up = 0.07 * a + 0.05 * a * Math.sin(c * 2 + 0.6);
      P.z = 0.004 * a * Math.sin(c * 2);
      P.sy *= 1 + 0.03 * a * Math.sin(c * 2);
      P.hx = 0.06 * Math.sin(c * 2 + 1);
      P.tw = 0.25 * Math.sin(c + 1) * a;
      P.tf = 0.3 * Math.sin(c * 2) * a;
      return true;
    }
    if (state === 'yawn') { // 고개를 젖히며 입을 쩍 (입김) → 다물고 → 콧수염을 부르르 → 흐뭇
      const open = smooth(seg(u, 0.25, 0.7)) * (1 - smooth(seg(u, 1.5, 1.75)));
      const shake = smooth(seg(u, 1.85, 2.0)) * (1 - smooth(seg(u, 2.4, 2.6)));
      P.up = 0.22 * open;
      P.hx = -0.5 * open;
      P.hz = 0.1 * Math.sin(u * 30) * shake;
      P.sy *= 1 + 0.05 * open;
      P.fu = [0.25 * open, 0.25 * open];
      P.tx = 0.25 * open;
      P.wq = shake;
      P.tj = 0.4 * shake;
      P.blink = 1;
      if (open > 0.2) P.eyes = 'closed';
      else if (shake > 0.2) P.eyes = 'squint';
      else if (u > 2.5) P.eyes = 'happy';
      if (open > 0.35) P.mouth = 'gape';
      else if (shake > 0.2) P.mouth = 'wavy';
      if (once('ha', 0.95)) snowPuff(mouthAt, 0, 3, 0.45);
      return true;
    }
    if (state === 'attack') { // 윗몸과 머리를 번쩍 들었다가 엄니로 쿵 (0.47초)
      const w = smooth(seg(u, 0, 0.26)) * (1 - seg(u, 0.28, 0.42)), h = smooth(seg(u, 0.3, 0.47)) * (1 - smooth(seg(u, 0.65, 1.1)));
      P.up = 0.5 * w + 0.05 * h;
      P.hx = -0.55 * w + 0.42 * h;
      P.tk = 0.15 * w + 0.4 * h;
      P.z = -0.012 * w + 0.035 * h;
      P.fu = [0.5 * w, 0.5 * w];
      P.ff = [-0.3 * w + 0.3 * h, -0.3 * w + 0.3 * h];
      P.tx = 0.3 * h;
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      P.eyes = 'angry';
      P.mouth = 'grit';
      if (once('hit', 0.47)) { for (const T of tusks) C.dust(T.tip, 0, 4, { size: 0.5, spread: 0.012, speed: 0.12 }); snowChips(tusks[0].tip, 0.004, 3, 0.18); }
      return true;
    }
    if (state === 'skill') {
      // 끌어당기기: 고개를 높이 쳐들고 엄니를 앞으로 내밀어 웅웅 떪 (점점 세게) → 1.2초에 엄니를 홱 당김
      //   → 윗몸을 높이 일으켜 앞지느러미를 듦 → 2.2초에 앞지느러미로 땅을 쿵 → 천천히 제자리로
      const charge = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, PULL_AT, PULL_AT + 0.1)));
      const hum = u < PULL_AT ? seg(u, 0.15, PULL_AT) ** 1.5 : 0; // 떨림: 점점 세게
      const yank = smooth(seg(u, PULL_AT, PULL_AT + 0.09)) * (1 - smooth(seg(u, PULL_AT + 0.25, PULL_AT + 0.5)));
      const rear = smooth(seg(u, PULL_AT + 0.15, SLAM_AT - 0.25)) * (1 - seg(u, SLAM_AT - 0.1, SLAM_AT) ** 2); // 끝에서 빠르게 내리침
      const after = u - SLAM_AT;
      P.up = 0.32 * charge + 0.85 * rear;
      P.hx = -0.45 * charge + 0.4 * yank + 0.4 * rear + 0.2 * bounce(after, 5, 14);
      P.hz = 0.04 * Math.sin(u * 58) * hum;
      P.tk = 0.5 * charge - 0.35 * yank;
      P.tj = hum + 0.5 * Math.exp(-9 * Math.max(0, u - PULL_AT)) * (u >= PULL_AT ? 1 : 0);
      P.mag = Math.max(hum, u >= PULL_AT ? Math.exp(-4 * (u - PULL_AT)) : 0);
      P.x = Math.sin(u * 70) * 0.0012 * hum;
      P.z = 0.008 * charge - 0.014 * yank;
      P.fu = [0.15 * charge + 0.9 * rear, 0.15 * charge + 0.9 * rear];
      P.ff = [0.25 * rear, 0.25 * rear];
      P.tx = 0.2 * charge + 0.3 * rear;
      P.sy *= 1 + 0.04 * rear - 0.06 * bounce(u - PULL_AT, 8, 24) - 0.14 * bounce(after, 7, 22);
      P.sxz *= 1 + 0.07 * bounce(after, 7, 22);
      if (once('pull', PULL_AT)) for (const T of tusks) snowPuff(T.tip, 0, 3, 0.35);
      if (once('slam', SLAM_AT)) slam(1);
      P.blink = 1;
      P.eyes = u < SLAM_AT + 0.25 ? 'angry' : 'open';
      P.mouth = u < PULL_AT ? 'grit' : u < SLAM_AT ? 'o' : u < SLAM_AT + 0.3 ? 'grit' : P.mouth;
      return true;
    }
    if (state === 'hit') { // 무거운 몸이라 뒤로 크게 넘어가지 않고, 윗몸만 움찔 들며 출렁
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 26), k = Math.exp(-4 * u);
      P.sy = 1 - 0.2 * w;
      P.sxz = 1 + 0.12 * w;
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.z = -0.02 * Math.sin(Math.min(1, u / 0.7) * PI);
      P.rx = -0.16 * Math.exp(-5 * u);
      P.y = hooks.back * Math.sin(-P.rx);
      P.up = 0.25 * k;
      P.hx = -0.3 * k;
      P.fu = [0.5 * k, 0.5 * k];
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
      return true;
    }
    if (state === 'notice') { const k = smooth(seg(u, 0.12, 0.3)) * (1 - seg(u, 1.0, 1.3)); P.up = 0.25 * k; P.hx = -0.2 * k; P.fu = [0.3 * k, 0.3 * k]; }
    if (state === 'angry') { const k = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1))); P.up = 0.15 * k; P.hx = 0.15 * k; P.tk = 0.25 * k; P.tj = 0.6 * k; P.tx = 0.3 * k; }
    return false;
  };

  hooks.apply = (P, { t }) => {
    const limp = P.limp;
    hindG.rotation.y = P.hind;
    tailG.rotation.set(P.tx - 0.2 * limp, P.tw, 0);
    for (const { g, s } of fins) g.rotation.set(P.tf, -s * 0.5, 0);
    chestG.rotation.x = -P.up;
    head.rotation.set(P.hx + 0.3 * limp, P.hy, P.hz - 0.2 * limp);
    // 콧수염 부르르: 주둥이째 잘게 떨며 살짝 부풂
    snout.rotation.z = 0.12 * P.wq * Math.sin(t * 46);
    snout.scale.setScalar(1 + 0.06 * P.wq * (0.5 + 0.5 * Math.sin(t * 52)));
    // 앞지느러미: 평소엔 옆·앞으로 비스듬히 바닥을 짚음. 쓰러지면 몸 옆에 붙임
    flippers.forEach(({ g, s }, i) => g.rotation.set(0, -s * (0.45 + P.ff[i]) + s * 1.1 * limp, s * P.fu[i] * (1 - limp)));
    // 엄니: 내밀기·당기기 + 떨림 · 빛 (바깥에서 넣은 값과 동작이 내는 값 가운데 큰 쪽)
    const glow = clamp01(Math.max(pull, P.mag));
    for (const T of tusks) {
      T.g.rotation.set(-TUSK_TILT - P.tk + 0.06 * P.tj * Math.sin(t * 64 + T.s), 0, T.s * 0.05 + 0.07 * P.tj * Math.sin(t * 57 + T.s * 2));
      const m = T.bar.material; // 만화 재질로 바뀐 뒤에도 지금 쓰는 재질에 바로 넣는다
      tint.copy(T.col).lerp(WHITE, 0.25 * glow).multiplyScalar(0.95 * glow * (0.88 + 0.12 * Math.sin(t * 38)));
      m.emissive.setRGB(tint.r + P.flash, tint.g + P.flash, tint.b + P.flash * 0.9);
      m.emissiveIntensity = 1;
    }
  };

  // 엄니가 빛나는 정도 (0~1): 끌어당기는 힘이 셀수록 밝게. 매 장면 불러도 된다
  C.api.setPull = (k) => { pull = clamp01(+k || 0); };
  return C.api;
}
