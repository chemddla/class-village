// 수정테이프 눈토끼: 눈꽃 설산 자작나무 눈밭(Lv50)의 하얀 토끼. 꼬리가 수정테이프 바퀴다 — 하늘색 케이스 안에 하얀 테이프 릴이 보이고, 몸 뒤에 세로로 서 있음
// 통통한 몸에 긴 귀(속은 연분홍). 눈밭에서 보이도록 몸은 옅은 크림빛, 배와 턱 밑은 옅은 회청 그늘. 걸을 때 깡충깡충, 바퀴가 같이 구름
// 특기: 뒷발로 살짝 서서 귀를 세우고 두리번 · 공격: 홱 돌아 뒷발 차기 (0.47초에 닿음)
// 스킬: 0.9초에 튀어 나감 — 몸을 낮추고 꼬리 바퀴를 드르륵 돌리며 힘을 모으다가 쭉 뻗어 달림 (0.9~1.2초), 그 뒤 헥헥. 실제로 앞으로 옮기는 것은 바깥 코드가 한다
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, loft, furGeo } from './forestkit.js';

export const TOKKI_MOTIONS = {
  walk: { label: '걷기 (깡충깡충)', loop: true },
  sniff: { label: '귀 쫑긋 두리번', dur: 2.6 },
  attack: { label: '공격 (뒷발 차기)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (하얀 줄 긋기)', dur: 1.8 }, // 0.9초에 튀어 나감, 1.2초까지 달리는 자세
};

const TOP = 0.098; // 정수리와 귀 사이 (느낌표 자리는 귀 위로 topY 에서)
const GO = 0.9; // 스킬: 튀어 나가는 순간
const K = { body: '#f4f0e6', shade: '#cbd5e4', ear: '#f7b6c2', nose: '#f09aa8', wheel: '#5bb8e8', hub: '#3f94c8', tape: '#fdfdf8' };

export function createTokki({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '수정테이프 눈토끼', motions: TOKKI_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.002 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const BODY = mat(K.body, 0.9), SHADE = mat(K.shade, 0.95), INNER = mat(K.ear, 0.9), NOSE = mat(K.nose, 0.4);
  const CASE = mat(K.wheel, 0.35), HUB = mat(K.hub, 0.4), TAPE = mat(K.tape, 0.6), SNOW = mat('#ffffff', 1);
  const cB = new THREE.Color(K.body), cS = new THREE.Color(K.shade);
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 자리마다 색을 칠한 모양
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 몸: 엉덩이가 통통한 한 덩어리 (반폭 0.031쯤). 위는 크림빛, 배 쪽은 옅은 회청 그늘
  add(loft([
    { z: -0.043, w: 0.005, ht: 0.005, hb: 0.005, y: 0.034 }, { z: -0.037, w: 0.022, ht: 0.021, hb: 0.019, y: 0.034 }, { z: -0.02, w: 0.031, ht: 0.031, hb: 0.025, y: 0.035 },
    { z: 0, w: 0.03, ht: 0.03, hb: 0.024, y: 0.035 }, { z: 0.016, w: 0.025, ht: 0.026, hb: 0.02, y: 0.038 }, { z: 0.027, w: 0.016, ht: 0.018, hb: 0.014, y: 0.042 },
  ], (c, sy) => c.copy(cB).lerp(cS, 0.9 * (1 - ss(sy, -0.75, -0.05))), { n: 2.1 }), PAINT, core, '몸');

  // 머리 (숙이고 돌림): 둥근 얼굴 + 분홍 코 + 긴 귀
  const head = new THREE.Group();
  head.position.set(0, 0.056, 0.024);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.004, 0.006], r: [0.027, 0.025, 0.025] };
  add(paint(sph(1, 32, 22).scale(...HEAD.r), (c, x, y) => c.copy(cB).lerp(cS, 0.75 * ss(-y, 0.006, 0.02))).translate(...HEAD.c), PAINT, head, '머리');
  C.makeFace(HEAD, { eye: 0.02, gap: 0.0155, y: 0.0105, mouthY: -0.0095, mouthW: 0.011, mouth: 'snout', blush: [0.02, -0.002, 0.011] });
  const nose = add(sph(1, 14, 10).scale(0.0036, 0.0028, 0.0026), NOSE, head, '코', 0);
  nose.position.set(0, -0.003, 0.0305);

  // 귀: 머리 위로 길게 선 귀 둘 (귀 끝이 0.12쯤). 밑동을 축으로 세웠다 눕혔다 한다
  const EAR = 0.021; // 귀 길이의 반
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.011, 0.022, -0.002);
    head.add(g);
    const e = new THREE.Group();
    e.rotation.set(0, s * 0.22, -s * 0.16);
    g.add(e);
    add(sph(1, 20, 16).scale(0.0078, EAR, 0.0042).translate(0, EAR, 0), BODY, e, '귀');
    add(sph(1, 16, 12).scale(0.0046, EAR * 0.76, 0.0016).translate(0, EAR, 0.0032), INNER, e, '귀속', 0);
    return { g, s };
  });

  // 다리: 작은 앞발 둘 + 허벅지가 통통하고 발이 긴 뒷발 둘
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
    const g = new THREE.Group(), front = f > 0;
    g.position.set(s * (front ? 0.013 : 0.021), front ? 0.02 : 0.024, front ? 0.014 : -0.02);
    core.add(g);
    if (front) {
      add(sph(1, 14, 10).scale(0.006, 0.009, 0.006).translate(0, -0.006, 0), BODY, g, '앞다리', 0.0014);
      add(sph(1, 14, 10).scale(0.0062, 0.0045, 0.0085).translate(0, -0.0135, 0.003), SHADE, g, '앞발', 0.0014);
    } else {
      add(sph(1, 16, 12).scale(0.0095, 0.0125, 0.014).translate(0, -0.004, 0), BODY, g, '허벅지', 0.0014);
      add(sph(1, 16, 10).scale(0.0078, 0.005, 0.0165).translate(0, -0.0185, 0.008), SHADE, g, '뒷발', 0.0014);
    }
    return { g, front };
  });

  // 꼬리: 수정테이프 바퀴. 옆에서 보면 동그란 바퀴 (축이 좌우 방향). 하늘색 케이스는 가만히 있고 안의 하얀 릴이 돈다
  const tail = new THREE.Group();
  tail.position.set(0, 0.036, -0.036);
  core.add(tail);
  const WHEEL = [0, 0.002, -0.02]; // 바퀴 가운데 (꼬리 밑동 기준)
  const disc = (r, h) => new THREE.CylinderGeometry(r, r, h, 28).rotateZ(PI / 2);
  add(disc(0.017, 0.009).translate(...WHEEL), CASE, tail, '테이프 케이스');
  add(new THREE.BoxGeometry(0.0075, 0.007, 0.01).rotateX(-0.6).translate(0, WHEEL[1] - 0.013, WHEEL[2] - 0.012), CASE, tail, '테이프 머리', 0.0014); // 테이프가 나오는 끝
  add(new THREE.BoxGeometry(0.0056, 0.0016, 0.006).rotateX(-0.6).translate(0, WHEEL[1] - 0.0172, WHEEL[2] - 0.0155), TAPE, tail, '테이프 끝', 0);
  const reel = new THREE.Group();
  reel.position.set(...WHEEL);
  tail.add(reel);
  add(disc(0.0128, 0.0122), TAPE, reel, '테이프 릴', 0.0012);
  add(disc(0.0046, 0.0142), HUB, reel, '릴 가운데', 0);
  for (let i = 0; i < 3; i++) { // 릴 옆면의 점 셋: 도는 것이 보이게
    const a = (i / 3) * PI * 2;
    for (const s of [-1, 1]) add(sph(1, 10, 8).scale(0.0009, 0.0021, 0.0021).translate(s * 0.0062, Math.cos(a) * 0.0088, Math.sin(a) * 0.0088), HUB, reel, '릴 점', 0);
  }

  hooks.lie = 0.029;
  hooks.back = 0.03;
  hooks.topY = 0.125;
  hooks.bangX = 0;
  hooks.markZ = 0.02;
  hooks.angerX = -0.045;
  hooks.sweatAt = [0.03, 0.08, 0.035];
  hooks.dust = 'snow';
  hooks.breath = 3.2;
  const fur = furGeo(0.0074);
  const bit = new THREE.BoxGeometry(0.008, 0.0012, 0.005); // 테이프 조각
  const flake = new THREE.IcosahedronGeometry(0.0045, 0); // 눈 알갱이
  hooks.hitFx = () => C.chips(fur, [BODY, SHADE], core, 0.045, 5);
  hooks.dieFx = () => { C.chips(fur, [BODY, SHADE, INNER], core, 0.045, 6); C.chips(bit, [TAPE, CASE], core, 0.04, 4, 0.25, false); };
  // 눈 한 줌: obj 의 (y, z) 자리에서 dir 쪽(1 바라보는 쪽 · -1 그 반대)으로 부채꼴
  const snow = (obj, y, z, dir, n, speed) => {
    const at = C.at(obj, 0, y, z), f = C.forward();
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.2, s = Math.sin(a), c = Math.cos(a) * dir;
      C.fall(flake, SNOW, at.clone(), new THREE.Vector3(f.x * c + f.z * s, 0, f.z * c - f.x * s).multiplyScalar(speed * (0.6 + Math.random() * 0.6)).setY(0.2 + Math.random() * 0.3), { outline: false, life: 0.8 });
    }
  };

  // P 에 더하는 것: hx·hy 머리 · el·er 왼·오른 귀 눕힘 (- 는 곧게 세움) · tx 꼬리 바퀴 들기 · roll 바퀴(릴)가 돈 각도 · fk·hk 앞·뒷다리 젖힘 (+ 가 뒤로) · nose 코 씰룩
  let ph = 0, rot = 0, hopN = 0;
  const G = C.walker(0.13);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hx: 0, hy: 0, el: 0, er: 0, tx: 0, roll: rot, fk: 0, hk: 0, nose: 0 });
    if (state === 'idle') { // 코를 씰룩, 귀를 하나씩 까딱, 가끔 두리번
      const c = t % 4.8;
      P.nose = Math.sin(t * 20) * Math.sin(PI * seg(c, 0.2, 1.4));
      P.el = -0.3 * Math.sin(PI * seg(c, 1.5, 1.9));
      P.er = -0.3 * Math.sin(PI * seg(c, 2.0, 2.4));
      P.hy = 0.4 * Math.sin(PI * 2 * seg(c, 2.8, 4.4));
      return false;
    }
    if (state === 'walk') { // 뒷발로 밀고 → 붕 떴다가 → 앞발부터 내려앉으며 폭신
      ph += dt * 2.1 * G.rate;
      rot += dt * 7 * G.rate * G.amp; // 바퀴도 같이 구름
      const c = ph % 1, a = G.amp;
      const hop = Math.sin(PI * seg(c, 0.12, 0.62)), land = Math.sin(PI * seg(c, 0.62, 0.95));
      P.rx = (-0.2 * Math.sin(PI * seg(c, 0.05, 0.4)) + 0.16 * Math.sin(PI * seg(c, 0.4, 0.75))) * a;
      P.y = hop * 0.02 * a + hooks.back * Math.max(0, Math.sin(-P.rx));
      P.hk = (0.8 * Math.sin(PI * seg(c, 0.02, 0.4)) - 0.35 * Math.sin(PI * seg(c, 0.4, 0.8))) * a;
      P.fk = (-0.6 * Math.sin(PI * seg(c, 0.1, 0.6)) + 0.3 * land) * a;
      P.sy *= 1 - 0.1 * land * a;
      P.sxz *= 1 + 0.05 * land * a;
      P.el = P.er = (0.35 * hop - 0.12 * land) * a; // 귀는 뛸 때 뒤로 날리고 내려앉으며 출렁
      P.tx = 0.15 * hop * a;
      P.roll = rot;
      const n = Math.floor(ph - 0.62);
      if (n !== hopN) { hopN = n; snow(core, 0.006, 0, -1, 2, 0.12); } // 내려앉을 때 눈이 폴폴
      return true;
    }
    if (state === 'sniff') { // 뒷발로 살짝 서서 앞발을 모으고 귀를 쫑긋 → 좌우로 두리번 → 내려앉으며 방긋
      const up = smooth(seg(u, 0.1, 0.45)) * (1 - smooth(seg(u, 2.05, 2.4)));
      P.rx = -0.45 * up;
      P.y = hooks.back * Math.sin(0.45 * up);
      P.hk = 0.45 * up; // 몸이 서도 뒷발은 땅에 그대로
      P.fk = -0.7 * up;
      P.tx = 0.5 * up;
      P.el = -0.3 * up - 0.22 * Math.sin(PI * seg(u, 0.8, 1.05));
      P.er = -0.3 * up - 0.22 * Math.sin(PI * seg(u, 1.45, 1.7));
      P.hy = 0.6 * Math.sin(PI * 2 * seg(u, 0.6, 2.0)) * up;
      P.nose = Math.sin(u * 22) * up;
      P.eyeS = 1 + 0.2 * up;
      if (u > 2.1) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') { // 폴짝 뛰며 홱 돌아섬 → 뒷발을 모았다가 뻥 (0.47초) → 다시 돌아봄
      const turn = smooth(seg(u, 0.04, 0.3)) * (1 - smooth(seg(u, 0.72, 1.1)));
      const kick = smooth(seg(u, 0.36, 0.47)) * (1 - smooth(seg(u, 0.55, 0.8)));
      P.ry = PI * turn;
      P.hy = 0.5 * turn; // 어깨 너머로 힐끔
      P.y = Math.sin(PI * seg(u, 0.1, 0.47)) * 0.018;
      P.rx = 0.3 * kick; // 엉덩이를 들며 참
      P.z = 0.045 * kick;
      P.hk = 1.1 * kick - 0.4 * Math.sin(PI * seg(u, 0.2, 0.38));
      P.fk = -0.25 * kick;
      P.tx = 0.7 * kick; // 바퀴는 위로 비켜 줌
      P.el = P.er = 0.5 * smooth(seg(u, 0, 0.2)) * (1 - smooth(seg(u, 0.8, 1.1)));
      P.eyes = 'angry';
      P.mouth = 'frown';
      P.sy *= 1 - 0.12 * bounce(u - 0.47, 8, 24);
      if (once('kick', 0.47)) snow(core, 0.012, -0.05, -1, 5, 0.3); // 돌아선 채라 발끝은 몸 뒤쪽 = 맞는 쪽
      return true;
    }
    if (state === 'skill') { // 몸을 낮추고 바퀴를 드르륵 (부들부들) → 0.9초에 쭉 뻗어 달림 → 1.2초부터 헥헥
      const crouch = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, GO - 0.04, GO + 0.06)));
      const sh = smooth(seg(u, 0.25, 0.45)) * (u < GO ? 1 : 0);
      const run = smooth(seg(u, GO, GO + 0.08)) * (1 - smooth(seg(u, GO + 0.3, GO + 0.45)));
      const pant = smooth(seg(u, GO + 0.4, GO + 0.55));
      rot += dt * (u < GO ? 6 + 38 * smooth(seg(u, 0.1, 0.8)) : 44 * (1 - smooth(seg(u, GO + 0.3, GO + 0.7)))); // 점점 빨리 돌다가 달린 뒤 잦아듦
      P.roll = rot;
      P.sy *= 1 - 0.2 * crouch - 0.1 * run;
      P.sxz *= 1 + 0.09 * crouch + 0.03 * run;
      P.rx = 0.12 * crouch - 0.1 * run;
      P.y = 0.012 * run;
      P.rz = Math.sin(u * 52) * 0.03 * sh;
      P.x = Math.sin(u * 66) * 0.0014 * sh;
      P.tx = 0.35 * crouch;
      P.fk = 0.3 * crouch - 1.0 * run; // 달릴 때 앞발은 앞으로, 뒷발은 뒤로 쭉
      P.hk = -0.4 * crouch + 1.1 * run;
      P.el = P.er = 0.8 * Math.max(0.6 * crouch, run);
      P.hx = 0.1 * crouch + 0.15 * pant;
      if (u > 0.3 && u < GO && once(`c${Math.floor(u / 0.12)}`, 0)) snow(tail, WHEEL[1] - 0.017, WHEEL[2], -1, 2, 0.18); // 헛도는 바퀴가 눈을 뒤로 튀김
      if (once('go', GO)) { snow(tail, WHEEL[1] - 0.017, WHEEL[2], -1, 8, 0.4); C.chips(bit, [TAPE], tail, WHEEL[1] - 0.015, 3, 0.15, false); }
      if (run > 0.3 && once(`r${Math.floor(u / 0.07)}`, 0)) snow(tail, WHEEL[1] - 0.017, WHEEL[2], -1, 1, 0.2);
      if (u < GO + 0.4) { P.eyes = 'angry'; P.mouth = 'grit'; } else { // 헥헥
        P.eyes = 'closed';
        P.mouth = 'o';
        P.sweat = u < 1.7;
        P.sy *= 1 + 0.05 * Math.sin(u * 18) * pant;
      }
      return true;
    }
    if (state === 'notice') P.el = P.er = -0.3; // 귀를 쫑긋
    if (state === 'angry') { P.el = P.er = 0.6; rot += dt * 14; P.roll = rot; P.tx = 0.3; } // 귀를 눕히고 바퀴를 부르릉
    return false;
  };
  hooks.apply = (P) => {
    head.rotation.set(P.hx - 0.7 * P.rx, P.hy, -0.2 * P.limp); // 몸이 기울어도 고개는 앞을 봄
    nose.scale.setScalar(1 + 0.12 * P.nose);
    for (const { g, s } of ears) { const a = s < 0 ? P.el : P.er; g.rotation.set(-0.3 - a, 0, -0.35 * P.limp); } // 누우면 두 귀 모두 위쪽으로 (아래 귀가 땅에 안 묻히게)
    tail.rotation.set(P.tx - 0.3 * P.limp, 0, 0);
    reel.rotation.x = P.roll;
    for (const L of legs) L.g.rotation.x = (L.front ? P.fk : P.hk) + 0.4 * P.limp;
  };
  return C.api;
}
