// 실내화 펭귄: 눈꽃 설산 얼음 호수에 셋씩 줄지어 다니는 작은 펭귄. 통통한 남색 등에 흰 배, 주황 부리
// 두 발에 학교 흰 실내화(앞코에 파란 줄)를 신었다 — 발이 몸에 비해 큼직해서 실내화가 눈에 잘 띈다
// 특기: 제자리에서 날개를 파닥이며 두리번 · 공격: 몸을 젖혔다가 부리로 콕 (0.47초에 닿음)
// 스킬 '배 미끄럼': 0.9초에 출발 — 몸을 뒤로 젖혔다 앞으로 숙여 배를 깔고 엎드림 (0~0.9초) → 배로 쭉 미끄러짐 (0.9~1.35초, 날개는 뒤로 쭉, 실내화 신은 발로 뒤를 참)
//   → 엎드린 채 빙글 돌다 벌떡 일어나 머리를 턺 (1.35~2.15초). 실제로 앞으로 옮기는 것은 바깥 코드가 한다
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, outBack, furGeo } from './forestkit.js';

export const PENGGWIN_MOTIONS = {
  walk: { label: '걷기 (뒤뚱뒤뚱)', loop: true },
  flap: { label: '날개 파닥 두리번', dur: 2.6 },
  attack: { label: '공격 (부리로 콕)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (배 미끄럼)', dur: 2.2 }, // 0.9초에 출발, 1.35초까지 미끄러지는 자세, 그 뒤 빙글 돌고 일어남
};

const TOP = 0.096; // 머리 꼭대기
const GO = 0.9; // 스킬: 미끄러져 나가는 순간
const SLIDE = 0.45; // 스킬: 미끄러지는 시간
const K = { back: '#2f4272', belly: '#fbfbf6', beak: '#f59a2e', foot: '#f0862a', shoe: '#fdfdfb', line: '#3f7fe0' };

export function createPenggwin({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '실내화 펭귄', motions: PENGGWIN_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.001 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, vertexColors: true });
  const NAVY = mat(K.back, 0.85), WHITE = mat(K.belly, 0.9), BEAK = mat(K.beak, 0.45), FOOT = mat(K.foot, 0.6);
  const SHOE = mat(K.shoe, 0.55), LINE = mat(K.line, 0.5), SNOW = mat('#ffffff', 1);
  const cN = new THREE.Color(K.back), cW = new THREE.Color(K.belly);
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 동그란 공(반지름 1)의 꼭짓점마다 자리와 색을 정해 빚는다. f(c, x, y, z) 가 색을 c 에 넣고 [x, y, z] 새 자리를 돌려줌
  const shape = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const q = f(c, p.getX(i), p.getY(i), p.getZ(i));
      p.setXYZ(i, q[0], q[1], q[2]);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };

  // 몸: 아래가 통통하고 어깨가 살짝 좁은 달걀 모양 (반폭 0.03, 높이 0.006~0.074). 등은 남색, 앞쪽 배는 흰 타원
  add(shape(sph(1, 48, 32), (c, x, y, z) => {
    const taper = y > 0 ? 1 - 0.2 * y * y : 1;
    const e = (x / 0.74) ** 2 + ((y + 0.08) / 0.93) ** 2; // 배 타원 안쪽이면 1 보다 작음
    c.copy(cN).lerp(cW, ss(z, 0.08, 0.26) * (1 - ss(e, 0.82, 1.0)));
    return [x * 0.03 * taper, y * 0.034, z * (z > 0 ? 0.0285 : 0.027) * taper];
  }).translate(0, 0.04, 0), PAINT, core, '몸');

  // 꼬리: 엉덩이 아래 작은 뾰족 꼬리
  const tail = add(sph(1, 14, 10).scale(0.007, 0.0042, 0.01).translate(0, 0, -0.006), NAVY, core, '꼬리', 0.0014);
  tail.position.set(0, 0.014, -0.02);
  tail.rotation.x = 0.35;

  // 머리 (숙이고 돌림): 남색 머리에 하얀 얼굴(두 눈 둘레와 턱이 이어진 모양) + 위아래로 벌어지는 주황 부리
  const head = new THREE.Group();
  head.position.set(0, 0.068, 0.002);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.004, 0], r: [0.025, 0.024, 0.024] };
  add(shape(sph(1, 48, 32), (c, x, y, z) => {
    const X = x * HEAD.r[0], Y = y * HEAD.r[1], Z = z * HEAD.r[2];
    const eye = 1 - ss(Math.hypot(Math.abs(X) - 0.0095, Y - 0.003), 0.0095, 0.0115); // 눈 둘레 동그라미 둘
    const chin = (1 - ss(Y, -0.003, 0.001)) * (1 - ss(Math.abs(X), 0.014, 0.0185)); // 부리 아래 턱
    c.copy(cN).lerp(cW, ss(Z, 0.004, 0.009) * Math.max(eye, chin));
    return [X, Y, Z];
  }).translate(...HEAD.c), PAINT, head, '머리');
  // 입 그림은 부리 속에 숨긴다 (표정은 부리를 벌려서 보여 줌)
  C.makeFace(HEAD, { eye: 0.017, gap: 0.0105, y: 0.0075, mouthY: 0.0012, mouthW: 0.005, blush: [0.0165, 0.0005, 0.009] });
  const beakUp = new THREE.Group(), beakLo = new THREE.Group();
  for (const b of [beakUp, beakLo]) { b.position.set(0, 0.0012, 0.021); head.add(b); }
  add(sph(1, 16, 12).scale(0.0066, 0.0032, 0.0085).translate(0, 0.0012, 0.008), BEAK, beakUp, '윗부리', 0.0014);
  add(sph(1, 14, 10).scale(0.0056, 0.0024, 0.0072).translate(0, -0.0012, 0.0066), BEAK, beakLo, '아랫부리', 0.0012);

  // 날개: 어깨에서 아래로 늘어진 납작한 날개 둘. 어깨를 축으로 벌리고(파닥) 뒤로 젖힌다
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.027, 0.058, -0.001);
    core.add(g);
    add(sph(1, 18, 14).scale(0.0045, 0.019, 0.0105).translate(0, -0.017, 0), NAVY, g, '날개', 0.0016);
    return { g, s };
  });

  // 발: 큼직한 흰 실내화 (길이 0.034 · 폭 0.023). 밑은 납작하고, 앞코에 파란 줄이 둘렸다. 뒤쪽에 짧은 주황 발목
  const SH = [0.0115, 0.0068, 0.017]; // 실내화 반 크기
  const flatten = (g, k) => { // 밑을 납작하게 자르고 크기를 맞춤
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.55) p.setY(i, -0.55);
    g.scale(SH[0] * k, SH[1] * k, SH[2] * (1 + (k - 1) * 0.6)).translate(0, SH[1] * 0.55, 0.007);
    g.computeVertexNormals();
    return g;
  };
  const shoeGeo = flatten(sph(1, 24, 16), 1);
  const lineGeo = flatten(new THREE.SphereGeometry(1, 28, 4, 0, PI * 2, 0.6, 0.32).rotateX(PI / 2), 1.06); // 앞코를 두른 띠
  const ankleGeo = new THREE.CylinderGeometry(0.0046, 0.0056, 0.011, 12).translate(0, 0.0125, 0.0005);
  const feet = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.015, 0.0005, 0.006);
    core.add(g);
    const toe = new THREE.Group(); // 발끝을 살짝 바깥으로 벌림
    toe.rotation.y = s * 0.22;
    g.add(toe);
    add(ankleGeo, FOOT, toe, '발목', 0.0012);
    add(shoeGeo, SHOE, toe, '실내화', 0.0018);
    add(lineGeo, LINE, toe, '실내화 파란 줄', 0);
    return { g, s, x: s * 0.015 };
  });

  hooks.lie = 0.03;
  hooks.back = 0.027;
  hooks.topY = 0.1;
  hooks.bangX = 0;
  hooks.markZ = 0.005;
  hooks.angerX = -0.04;
  hooks.sweatAt = [0.028, 0.085, 0.02];
  hooks.dust = 'snow';
  hooks.breath = 2.8;
  const feather = furGeo(0.007);
  const flake = new THREE.IcosahedronGeometry(0.0045, 0); // 눈 알갱이
  hooks.hitFx = () => C.chips(feather, [NAVY, WHITE], core, 0.045, 5);
  hooks.dieFx = () => C.chips(feather, [NAVY, WHITE, NAVY], core, 0.045, 7);
  // 눈 한 줌: obj 의 (y, z) 자리에서 dir 쪽(1 바라보는 쪽 · -1 그 반대)으로 부채꼴
  const snow = (obj, y, z, dir, n, speed) => {
    const at = C.at(obj, 0, y, z), f = C.forward();
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.2, s = Math.sin(a), c = Math.cos(a) * dir;
      C.fall(flake, SNOW, at.clone(), new THREE.Vector3(f.x * c + f.z * s, 0, f.z * c - f.x * s).multiplyScalar(speed * (0.6 + Math.random() * 0.6)).setY(0.2 + Math.random() * 0.3), { outline: false, life: 0.8 });
    }
  };

  // P 에 더하는 것: hx·hy·hz 머리 (끄덕·돌림·갸웃) · bk 부리 벌림 · wl·wr 왼·오른 날개 벌림 · wx 날개 뒤로 젖힘
  //   fl·fr 왼·오른 발 젖힘 (+ 는 앞코가 아래·뒤로) · fly·fry 발 들기 · flz·frz 발 앞뒤 · keep 몸이 기울어도 발바닥을 땅과 나란히 (1) / 몸을 따라감 (0)
  let ph = 0, stepN = 0;
  const G = C.walker(0.07);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hx: 0, hy: 0, hz: 0, bk: 0, wl: 0, wr: 0, wx: 0, fl: 0, fr: 0, fly: 0, fry: 0, flz: 0, frz: 0, keep: 1 });
    if (state === 'idle') { // 가끔 날개를 하나씩 까딱, 고개를 갸웃, 두리번
      const c = t % 5.2;
      P.wl = 0.35 * Math.sin(PI * seg(c, 0.4, 0.8));
      P.wr = 0.35 * Math.sin(PI * seg(c, 0.9, 1.3));
      P.hz = 0.22 * Math.sin(PI * seg(c, 1.8, 2.8));
      P.hy = 0.45 * Math.sin(PI * 2 * seg(c, 3.2, 4.8));
      return false;
    }
    if (state === 'walk') { // 뒤뚱뒤뚱: 몸을 한쪽으로 기울이며 반대쪽 발을 들어 앞으로, 날개는 살짝 벌려 균형
      ph += dt * 3.2 * G.rate;
      const a = G.amp, s = Math.sin(ph * PI), c = Math.cos(ph * PI);
      P.rz = 0.17 * s * a; // + 일 때 왼쪽으로 기울고 오른발이 들림
      P.x = -0.003 * s * a;
      P.y = 0.015 * Math.abs(Math.sin(P.rz)) + 0.002 * Math.abs(s) * a; // 디딘 발이 땅에 안 박히게
      P.ry = 0.1 * c * a;
      P.hz = -0.55 * P.rz; // 머리는 덜 기울어짐
      P.hy = -0.08 * c * a;
      P.fry = 0.005 * Math.max(0, s) * a;
      P.fly = 0.005 * Math.max(0, -s) * a;
      P.frz = -0.011 * c * a;
      P.flz = 0.011 * c * a;
      P.fr = -0.3 * Math.max(0, s) * a; // 든 발은 앞코를 살짝 듦
      P.fl = -0.3 * Math.max(0, -s) * a;
      P.wl = 0.22 + 0.16 * Math.max(0, s) * a;
      P.wr = 0.22 + 0.16 * Math.max(0, -s) * a;
      const n = Math.floor(ph);
      if (n !== stepN) { stepN = n; snow(core, 0.004, 0, -1, 1, 0.08); } // 디딜 때마다 눈이 폴폴
      return true;
    }
    if (state === 'flap') { // 몸을 쭉 펴고 날개를 파닥파닥 → 좌우로 두리번 (한 번 꽥) → 날개를 내리며 방긋
      const on = smooth(seg(u, 0.1, 0.4)) * (1 - smooth(seg(u, 2.05, 2.4)));
      P.wl = on * (0.9 + 0.45 * Math.sin(u * 34));
      P.wr = on * (0.9 + 0.45 * Math.sin(u * 34 + 0.6));
      P.sy *= 1 + 0.05 * on;
      P.sxz *= 1 - 0.02 * on;
      P.y = 0.003 * on * Math.abs(Math.sin(u * 17));
      P.hx = -0.15 * on;
      P.hy = 0.7 * Math.sin(PI * 2 * seg(u, 0.5, 2.0)) * on;
      P.bk = 0.5 * Math.sin(PI * seg(u, 1.05, 1.4));
      P.eyeS = 1 + 0.2 * on;
      if (u > 2.1) P.eyes = 'happy';
      return true;
    }
    if (state === 'attack') { // 날개를 들고 몸을 뒤로 젖힘 → 부리로 콕 (0.47초) → 제자리
      const back = smooth(seg(u, 0.04, 0.3)) * (1 - smooth(seg(u, 0.36, 0.45)));
      const peck = smooth(seg(u, 0.36, 0.47)) * (1 - smooth(seg(u, 0.56, 0.85)));
      P.rx = -0.22 * back + 0.4 * peck;
      P.y = hooks.back * Math.sin(0.22 * back);
      P.z = -0.008 * back + 0.03 * peck;
      P.hx = -0.45 * back + 0.55 * peck;
      P.bk = 0.6 * back;
      P.wl = P.wr = 0.6 * back + 0.9 * peck;
      P.wx = 0.7 * peck;
      P.eyes = 'angry';
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      if (once('peck', 0.47)) snow(core, 0.01, 0.06, 1, 4, 0.22);
      return true;
    }
    if (state === 'skill') { // 뒤로 젖혔다 앞으로 숙여 배를 깖 → 0.9초에 배로 쭉 미끄러짐 → 1.35초부터 엎드린 채 빙글, 벌떡 일어나 머리를 턺
      const END = GO + SLIDE; // 미끄럼이 끝나는 때
      const back = Math.sin(PI * seg(u, 0.05, 0.52));
      const lie = smooth(seg(u, 0.45, 0.82)) * (1 - outBack(seg(u, END + 0.43, END + 0.63), 1.2)); // 1: 배를 깔고 엎드림
      const slide = smooth(seg(u, GO, GO + 0.06)) * (1 - smooth(seg(u, END - 0.05, END + 0.1)));
      const spin = smooth(seg(u, END, END + 0.45));
      const shake = Math.sin(PI * seg(u, END + 0.62, END + 0.8));
      P.rx = -0.3 * back * (1 - lie) + (PI / 2) * lie;
      P.y = hooks.back * Math.max(0, Math.sin(-P.rx)) + 0.028 * Math.max(0, lie); // 엎드리면 배가 땅에 닿는 높이로
      P.z = -0.035 * lie; // 엎드린 몸 가운데가 제자리에 오게
      P.ry = PI * 2 * spin;
      P.keep = 1 - Math.min(1, Math.max(0, lie));
      P.hx = -1.4 * lie + 0.2 * back * (1 - lie); // 엎드려도 고개는 들어 앞을 봄
      P.hy = 0.4 * Math.sin((u - END - 0.62) * 38) * shake;
      P.wl = P.wr = 1.2 * back * (1 - lie) + 0.28 * lie + 0.25 * slide + 0.5 * shake;
      P.wx = 0.3 * lie + 0.15 * slide; // 날개를 뒤로 쭉
      const kick = Math.sin(u * 42) * (0.55 * slide + 0.2 * lie * (u < GO ? 1 : 0)); // 실내화 신은 발로 번갈아 뒤를 참
      P.fl = 1.1 * lie + kick;
      P.fr = 1.1 * lie - kick;
      P.sy *= 1 - 0.08 * slide + 0.08 * bounce(u - 0.82, 9, 22);
      P.bk = 0.5 * slide;
      if (once('flop', 0.8)) snow(core, 0.05, 0.02, 1, 3, 0.15); // 털썩
      if (once('go', GO)) { snow(core, 0, 0, -1, 8, 0.4); C.dust(core, 0, 5); }
      if (slide > 0.3 && once(`s${Math.floor(u / 0.07)}`, 0)) snow(core, 0, 0, -1, 1, 0.22);
      if (once('up', END + 0.6)) snow(core, 0.004, 0, -1, 2, 0.1);
      if (u < GO) { P.eyes = 'angry'; } else if (u < END) { P.eyes = 'happy'; } else if (u < END + 0.5) { P.eyes = 'dizzy'; } else if (u < END + 0.82) { P.eyes = 'closed'; }
      return true;
    }
    if (state === 'notice') { P.wl = P.wr = 0.8; P.bk = 0.5; } // 날개를 번쩍, 부리를 벌림
    if (state === 'angry') { P.wl = 0.7 + 0.4 * Math.sin(u * 40); P.wr = 0.7 + 0.4 * Math.sin(u * 40 + 1); P.bk = 0.6; } // 날개를 파닥이며 꽥꽥
    if (state === 'hit') P.wl = P.wr = 0.9 * Math.exp(-4 * u);
    if (state === 'die') P.bk = 0.4;
    return false;
  };
  hooks.apply = (P) => {
    head.rotation.set(P.hx - 0.6 * P.rx * P.keep, P.hy, P.hz - 0.2 * P.limp); // 몸이 기울어도 고개는 앞을 봄
    const open = Math.max(P.bk, P.mouth === 'o' || P.mouth === 'grit' ? 0.5 : P.mouth === 'wavy' ? 0.3 : 0); // 표정 입 대신 부리를 벌림
    beakUp.rotation.x = -0.3 * open;
    beakLo.rotation.x = 0.55 * open;
    for (const { g, s } of wings) g.rotation.set(P.wx, 0, s * (0.28 + (s < 0 ? P.wl : P.wr) + 0.5 * P.limp));
    for (const F of feet) {
      const L = F.s < 0;
      F.g.position.set(F.x, 0.0005 + (L ? P.fly : P.fry), 0.006 + (L ? P.flz : P.frz));
      F.g.rotation.x = (L ? P.fl : P.fr) - P.rx * P.keep + 0.3 * P.limp;
    }
  };
  return C.api;
}
