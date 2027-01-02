// 대왕 다람쥐: 깊은 숲의 보스 (Lv25~. 지하 던전과 몬스터 러시에 나온다). 도토리 다람쥐보다 훨씬 크고 볼이 빵빵하다.
// 머리에 도토리 깍정이와 잎으로 엮은 왕관을 쓰고, 목에는 도토리 목걸이, 등 뒤로 줄무늬 복슬 꼬리.
// 동작: 잠(꼬리를 이불처럼 덮음) · 깨어남(기지개·하품) · 걷기(폴짝) · 할퀴기 · 도토리 던지기(볼에서 꺼내 휙)
//   · 데굴데굴 구르기(몸을 말아 굴러 옴) · 더미 속으로 쏙(숨기) · 튀어나오기(쾅) · 어질어질(들킴) · 분노
// 싸움(언제 무엇을 하는지·바닥 예고·숨는 더미)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
// forestboss.js 가 함께 쓰는 동작 이름: bite(작은 공격) · splat(던지기) · dash(구르기) 는 물감통 대장·늑대 우두머리와 같은 이름
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, outBack, wobble, lerp } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · dash 는 run 동안 앞으로 구른다 — forestboss.js 가 같은 값을 쓴다
export const DARAM_MOTIONS = {
  sleep: { label: '잠 (꼬리 이불)', loop: true },
  wake: { label: '깨어남 (기지개)', dur: 2.3 },
  walk: { label: '걷기 (폴짝폴짝)', loop: true },
  bite: { label: '할퀴기', dur: 1.1, hit: 0.45 },
  splat: { label: '도토리 던지기', dur: 1.6, hit: 0.75 },
  dash: { label: '데굴데굴 구르기', dur: 2.3, run: [0.9, 1.7] },
  burrow: { label: '더미 속으로 쏙', dur: 1.1 },
  hide: { label: '숨음', loop: true },
  pop: { label: '튀어나오기', dur: 1.4, hit: 0.35 },
  dizzy: { label: '어질어질 (들킴)', dur: 3.2 },
  phase: { label: '분노', dur: 1.8 },
  // 볼주머니 연발: start 초부터 gap 초마다 한 알씩 n 알 (forestboss.js 가 같은 때 도토리를 날린다) · 화나면 volleyRage
  volley: { label: '볼주머니 연발', dur: 3.0, start: 0.55, gap: 0.33, n: 5 },
  volleyRage: { label: '볼주머니 연발 (화남)', dur: 3.0, start: 0.55, gap: 0.24, n: 8 },
};

const TOP = 0.17;

export function createDaram({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '대왕 다람쥐', motions: DARAM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  // 털빛: 도토리 다람쥐(#c97f42)보다 조금 더 붉고 짙은 밤색 → 나이 든 대장 느낌
  const FUR = mat('#bf6a34', 0.85);
  const FUR2 = mat('#d4884c', 0.95); // 꼬리
  const BELLY = mat('#f7e6c8', 0.9);
  const DARK = mat('#5a3420', 0.8);
  const NUT = mat('#b9783e', 0.5);
  const CAP = mat('#7f5531', 0.95);
  const LEAF = mat('#6f9e3a', 0.8);
  const LEAF2 = mat('#8dbb4c', 0.8);
  const CLAW = mat('#f6efe0', 0.5);
  const EAR_IN = mat('#f2c9a8', 0.9);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 크림색(배·턱·볼 아래·꼬리 끝)은 공을 따로 붙이지 않고 겉면에 직접 칠한다 (도토리 다람쥐와 같은 방식: 경계에 턱이 없음)
  const C_FUR = new THREE.Color('#bf6a34'), C_FUR2 = new THREE.Color('#d4884c'), C_CREAM = new THREE.Color('#f7e6c8'), C_PAW = new THREE.Color('#a4582a');
  const PAINTED = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, vertexColors: true });
  const paint = (geo, f, c0 = C_FUR, c1 = C_CREAM) => {
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      c.copy(c0).lerp(c1, Math.min(1, Math.max(0, f(pos.getX(i), pos.getY(i), pos.getZ(i)))));
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  };
  // 관 모양을 굵기 함수로 다시 빚는 도우미 (꼬리·발·수염·귀털)
  const shapeTube = (curve, TUB, RAD, rad, post) => {
    const geo = new THREE.TubeGeometry(curve, TUB, 1, RAD, false), pos = geo.attributes.position;
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let j = 0; j <= TUB; j++) {
      const t = j / TUB;
      curve.getPointAt(t, c);
      for (let i = 0; i <= RAD; i++) {
        const k = j * (RAD + 1) + i;
        v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(rad(t, (i / RAD) * PI * 2));
        if (post) post(v, t);
        pos.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z);
      }
    }
    geo.computeVertexNormals();
    return geo;
  };

  // 몸통: 아래가 넓고 둥근 서양배 모양 (도토리 다람쥐보다 훨씬 통통한 배불뚝이) · 배는 크림색으로 칠함
  const LEAN = 0.1;
  const bodyCurve = new THREE.CatmullRomCurve3([[0, 0.003], [0.036, 0.006], [0.049, 0.022], [0.051, 0.041], [0.047, 0.059], [0.039, 0.075], [0.029, 0.088], [0.017, 0.097], [0, 0.101]]
    .map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const bodyProf = bodyCurve.getSpacedPoints(56).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  bodyProf[0].x = 0; bodyProf[bodyProf.length - 1].x = 0;
  const bodyGeo = new THREE.LatheGeometry(bodyProf, 56).scale(1, 1, 0.92).rotateX(LEAN);
  add(paint(bodyGeo, (x, y, z) => { // 배: 턱 밑에서 다리 사이까지 넓은 타원 (배불뚝이라 넓게)
    const e = (x / 0.029) ** 2 + ((y - 0.048) / 0.046) ** 2;
    return smooth(seg(1.15 - e, 0, 0.3)) * smooth(seg(z, 0.004, 0.02));
  }), PAINTED, core, '몸');
  // 뒷다리: 엉덩이에서 둥글게 불룩한 허벅지 + 땅을 따라 앞으로 뻗은 납작한 발 · 끝에 발가락 셋
  const footGeo = (s) => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.011, -0.006), new THREE.Vector3(0, 0.0075, 0.01), new THREE.Vector3(0, 0.007, 0.03), new THREE.Vector3(0, 0.0066, 0.044)]);
    return shapeTube(curve, 28, 14, (t) => (0.0096 - 0.002 * Math.sin(PI * Math.min(1, t * 1.6)) + 0.0015 * smooth(seg(t, 0.55, 0.85))) * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) * 0.85 + 0.15 : 1),
      (v) => { v.y *= 0.72; v.x += s * 0.033; });
  };
  const toeGeo = new THREE.CapsuleGeometry(0.0028, 0.0036, 6, 12).scale(1, 1, 0.7);
  for (const s of [-1, 1]) {
    add(sph(1, 28, 20).scale(0.024, 0.031, 0.029).rotateX(0.3).translate(s * 0.034, 0.033, 0.006), FUR, core, '허벅지');
    add(paint(footGeo(s), () => 1, C_FUR, C_PAW), PAINTED, core, '발');
    for (const k of [-1, 0, 1]) {
      const t = add(toeGeo, DARK, core, '발가락', 0.0008);
      t.position.set(s * 0.033 + k * 0.0052, 0.002, 0.0465 - Math.abs(k) * 0.0026);
      t.rotation.set(PI / 2 + 0.12, 0, 0);
    }
  }

  // 머리: 숙인 몸 위에 큼직하게 · 턱 밑 앞쪽은 크림색
  const head = new THREE.Group();
  head.position.set(0, 0.088, 0.018);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.021, 0], r: [0.039, 0.035, 0.038] };
  add(paint(sph(1, 44, 30).scale(...HEAD.r).translate(...HEAD.c), (x, y, z) => smooth(seg(0.01 - y, 0, 0.008)) * smooth(seg(z, 0.006, 0.022)) * (1 - smooth(seg(Math.abs(x), 0.014, 0.026)))), PAINTED, head, '머리');
  // 주둥이: 콧등은 털빛, 입가 아래 반은 크림색
  const MUZZLE = { parent: head, c: [0, 0.0095, 0.023], r: [0.0135, 0.011, 0.017] };
  add(paint(sph(1, 30, 22).scale(...MUZZLE.r).translate(...MUZZLE.c), (x, y) => smooth(seg(0.0105 - y, 0, 0.0045))), PAINTED, head, '주둥이');
  // 볼주머니: 도토리를 잔뜩 넣어 늘 빵빵 (위는 털빛, 아래는 크림색) · 던지기 때 홀쭉했다가 다시 차오름
  const cheekGeo = paint(sph(1, 22, 16).scale(0.0125, 0.0102, 0.0108), (x, y) => smooth(seg(-y, -0.003, 0.005)));
  const cheeks = [-1, 1].map((s) => {
    const o = add(cheekGeo, PAINTED, head, '볼', 0.0015);
    o.position.set(s * 0.0225, 0.0065, 0.019);
    o.rotation.y = s * 0.35;
    return o;
  });
  const noseGeo = sph(1, 14, 10).scale(0.0042, 0.003, 0.0032);
  { const pos = noseGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < 0) pos.setX(i, pos.getX(i) * (1 + 0.5 * y / 0.003)); } noseGeo.computeVertexNormals(); }
  const nose = add(noseGeo, mat('#4a2a20', 0.4), head, '코', 0.0007);
  nose.position.copy(C.onShape(MUZZLE, 0, 0.0145, 0.0014).p);
  nose.rotation.x = -0.4;
  C.makeFace(HEAD, { eye: 0.031, gap: 0.016, y: 0.03, mouthY: 0.0072, mouthW: 0.011, mouth: 'tooth', blush: [0.026, 0.017, 0.012], mouthShape: MUZZLE });
  // 수염: 코 뒤 주둥이 옆에서 다섯 가닥씩 부채꼴로 (도토리 다람쥐보다 조금 길고 굵게: 나이 든 대장)
  const WHISK = mat('#ece6dc', 0.6);
  const whiskerGeo = (s, len, bend, back) => shapeTube(
    new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * len * 0.5, bend, -back * 0.2), new THREE.Vector3(s * len, 0, -back)),
    16, 5, (t) => 0.00027 * (1 - t) ** 1.3 + 0.00003);
  const WHISKERS = [
    [0.0013, 0.32, 0.62, 0.032, 0.0014, 0.0035], [0.0006, 0.15, 0.55, 0.037, 0.001, 0.0045], [0, 0.0, 0.48, 0.038, 0.0007, 0.005],
    [-0.0006, -0.14, 0.42, 0.034, 0.0005, 0.0045], [-0.0013, -0.27, 0.36, 0.029, 0.0002, 0.004],
  ];
  for (const s of [-1, 1]) for (const [dy, a, fwd, len, bend, back] of WHISKERS) {
    const w = add(whiskerGeo(s, len, bend, back), WHISK, head, '수염');
    w.position.set(s * 0.0083, 0.0118 + dy, 0.0385);
    w.rotation.set(0, -s * fwd, s * a);
    w.userData.noOutline = true;
  }
  // 귀: 정수리에 밑동이 넓은 세모로 높이 서고, 끝에 털 다발 (도토리 다람쥐와 같은 모양, 조금 크게)
  const earGeo = new THREE.ConeGeometry(0.014, 0.044, 16).scale(1, 1, 0.55).translate(0, 0.022, 0);
  const earInGeo = new THREE.ConeGeometry(0.008, 0.029, 12).scale(1, 1, 0.35).translate(0, 0.019, 0.0047);
  const wisp = (pts, r0) => shapeTube(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 16, 8, (t) => r0 * (1 - t) ** 0.9 + 0.00015, (v) => { v.z *= 0.55; });
  const tuftGeos = [-1, 1].map((s) => [
    wisp([[0, 0.028, 0], [0, 0.037, -0.0007], [s * 0.0005, 0.045, -0.0025], [s * 0.0014, 0.051, -0.005]], 0.0047),
    wisp([[0, 0.03, 0], [s * 0.0017, 0.0375, -0.0009], [s * 0.004, 0.043, -0.0028]], 0.0029),
  ]);
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.019, 0.036, -0.005);
    g.rotation.set(-0.1, s * 0.18, -s * 0.14);
    head.add(g);
    add(earGeo, FUR, g, '귀');
    add(earInGeo, EAR_IN, g, '귀안');
    const [main, side] = tuftGeos[s < 0 ? 0 : 1];
    add(main, FUR, g, '귀털', 0.0015);
    add(side, FUR, g, '귀털', 0.0012);
    return g;
  });
  // 왕관: 두 귀 사이 정수리에 잎을 둥글게 엮은 테 (짙은 잎·밝은 잎 번갈아) + 앞에 큰 도토리, 양옆에 작은 도토리
  const crown = new THREE.Group();
  crown.position.set(0, 0.052, 0.002);
  crown.rotation.x = -0.15;
  head.add(crown);
  const leafGeo = sph(1, 10, 8).scale(0.0075, 0.0165, 0.0026).translate(0, 0.009, 0);
  { const pos = leafGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setX(i, pos.getX(i) * (1 - 0.6 * smooth(seg(y, 0.009, 0.0255)))); } leafGeo.computeVertexNormals(); } // 끝이 뾰족한 잎
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    const leaf = add(leafGeo, i % 2 ? LEAF2 : LEAF, crown, '왕관잎', 0.0012);
    leaf.position.set(Math.sin(a) * 0.018, -0.001, Math.cos(a) * 0.018);
    leaf.rotation.set(0, a, 0);
    leaf.rotateX(0.22); // 바깥으로 살짝 벌어져 왕관처럼
    leaf.scale.set(1, i % 2 ? 0.68 : 1, 1); // 긴 잎·짧은 잎 번갈아 뾰족뾰족한 왕관 윤곽
  }
  const nutGeo = sph(1, 14, 10).scale(0.0095, 0.0115, 0.0095);
  const capGeo = new THREE.SphereGeometry(0.0102, 14, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.72, 1).translate(0, 0.0036, 0);
  const stemGeo = new THREE.CylinderGeometry(0.0013, 0.0018, 0.006, 6).translate(0, 0.0105, 0);
  const makeNut = (parent, nm = '도토리') => {
    const g = new THREE.Group();
    parent.add(g);
    add(nutGeo, NUT, g, nm);
    add(capGeo, CAP, g, '깍정이');
    add(stemGeo, DARK, g, '꼭지');
    return g;
  };
  for (const a of [0, -0.85, 0.85]) {
    const n = makeNut(crown, '왕관도토리');
    n.position.set(Math.sin(a) * 0.0185, 0.012 + (a ? 0 : 0.004), Math.cos(a) * 0.0185);
    n.scale.setScalar(a ? 0.62 : 0.85);
    n.rotation.set(Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25);
  }
  // 도토리 목걸이: 목둘레 끈에 작은 도토리 다섯 (끈은 털 속에 살짝 묻힘)
  const NECK_Y = 0.083;
  { const pts = []; for (let i = 0; i <= 16; i++) { const a = (i / 16 - 0.5) * 2.6; pts.push(new THREE.Vector3(Math.sin(a) * 0.0335, NECK_Y + 0.002 - (1 - Math.cos(a)) * 0.004, Math.cos(a) * 0.031 + 0.006)); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.0011, 6, false), DARK, core, '목걸이끈', 0); }
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.36;
    const n = makeNut(core, '목걸이');
    n.position.set(Math.sin(a) * 0.035, NECK_Y - 0.006 - (1 - Math.cos(a)) * 0.004 - (i === 2 ? 0.002 : 0), Math.cos(a) * 0.033 + 0.008);
    n.scale.setScalar(i === 2 ? 0.66 : 0.5);
    n.rotation.set(0.25, a, 0);
  }
  // 앞발: 어깨에서 손까지 한 덩이 관 (둥근 어깨 → 손목 → 둥근 손), 손끝으로 갈수록 짙은 털빛 · 손가락 셋 + 작은 발톱
  const L_ARM = 0.031, R_SH = 0.0105, R_WR = 0.0078, R_HAND = 0.0095;
  const armProfR = (d) => {
    let tube = d < 0 ? Math.sqrt(Math.max(0, R_SH * R_SH - d * d)) : lerp(R_SH, R_WR, smooth(Math.min(1, d / (L_ARM - 0.004))));
    if (d > L_ARM) tube *= Math.max(0, 1 - (d - L_ARM) / 0.004);
    const hand = Math.sqrt(Math.max(0, R_HAND * R_HAND - ((d - L_ARM) * 0.95) ** 2));
    const k = 0.003, h = Math.max(k - Math.abs(tube - hand), 0) / k;
    return Math.max(tube, hand) + h * h * k * 0.25;
  };
  const armProf = [];
  { const d0 = -R_SH, d1 = L_ARM + R_HAND / 0.95, N = 40; for (let k = 0; k <= N; k++) { const d = d0 + (d1 - d0) * k / N; armProf.push(new THREE.Vector2(k === 0 || k === N ? 0 : armProfR(d), d)); } }
  const armGeo = paint(new THREE.LatheGeometry(armProf, 18), (x, y) => smooth(seg(y, L_ARM - 0.01, L_ARM)), C_FUR, C_PAW).rotateX(PI); // 아래로 뻗게 뒤집음
  const fingerGeo = new THREE.CapsuleGeometry(0.0026, 0.004, 6, 10);
  const clawGeo = new THREE.ConeGeometry(0.0016, 0.0045, 8);
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.036, 0.071, 0.017);
    core.add(g);
    const inner = new THREE.Group(); // 쉴 때 손이 배 앞에 오게 팔을 살짝 앞으로
    inner.rotation.set(0, 0, -s * 0.28); // 손이 배 쪽으로 모이게 (앞으로 내미는 건 apply 에서)
    g.add(inner);
    add(armGeo, PAINTED, inner, '팔');
    const paw = new THREE.Group();
    paw.position.set(0, -L_ARM - 0.002, 0);
    inner.add(paw);
    for (const k of [-1, 0, 1]) {
      const f = add(fingerGeo, PAINTED.clone(), paw, '손가락', 0.0008);
      f.material.vertexColors = false; f.material.color.set('#a4582a');
      f.position.set(k * 0.0042, -0.0055, 0.0045 - Math.abs(k) * 0.0012);
      f.rotation.set(0.7, 0, -k * 0.2);
      const cl = add(clawGeo, CLAW, paw, '발톱', 0.0005);
      cl.position.set(k * 0.0047, -0.0088, 0.0088 - Math.abs(k) * 0.0012);
      cl.rotation.set(PI / 2 + 0.5, 0, 0);
    }
    return { g, s, paw };
  });
  // 손에 쥐는 도토리 (던지기): 볼에서 꺼내 앞발 위로
  const held = arms.map(({ paw }) => { const n = makeNut(paw, '쥔도토리'); n.position.set(0, -0.006, 0.012); n.visible = false; return n; });

  // 꼬리: 등 뒤에서 솟아 머리 위를 넘어 끝이 뒤로 말리는 큰 복슬 꼬리 (관 하나, 이음매 없음) · 털 다발 결 · 끝은 크림색
  const tail = new THREE.Group();
  tail.position.set(0, 0.024, -0.03);
  core.add(tail);
  const TS = 1.12;
  const curve = new THREE.CatmullRomCurve3([
    [0, 0.014, 0.024], [0, 0.002, 0.002], [0, 0.004, -0.016], [0, 0.022, -0.028], [0, 0.05, -0.032],
    [0, 0.088, -0.034], [0, 0.122, -0.047], [0, 0.148, -0.072], [0, 0.16, -0.104], [0, 0.152, -0.138],
  ].map(([x, y, z]) => new THREE.Vector3(x, y * TS, z * TS)));
  const tailR = (t) => TS * (0.016 + 0.0185 * smooth(Math.min(1, t / 0.7))) * (t > 0.82 ? Math.sqrt(Math.max(0, 1 - ((t - 0.82) / 0.18) ** 2)) * 0.75 + 0.25 : 1);
  let tailGeo = shapeTube(curve, 90, 36, (t, ang) => {
    const lock = Math.pow(0.5 + 0.5 * Math.cos(ang * 7 + 0.6 * Math.sin(t * 5)), 1.6);
    return tailR(t) * (1 + (0.04 + 0.045 * t) * (lock - 0.4) * Math.min(1, t * 4));
  }, (v) => { v.x *= 0.84; });
  // 꼬리 끝(뒤로 말린 끝부분)은 크림색으로 바래게
  const tipStart = curve.getPointAt(0.84);
  tailGeo = paint(tailGeo, (x, y, z) => smooth(seg(tipStart.z - z, 0, 0.022 * TS)) * smooth(seg(y, 0.12 * TS, 0.14 * TS)), C_FUR2, C_CREAM);
  add(tailGeo, PAINTED, tail, '꼬리');
  const tipR = tailR(1) * 1.02;
  add(sph(1, 14, 10).scale(tipR * 0.78, tipR, tipR), BELLY, tail, '꼬리').position.copy(curve.getPointAt(1));

  hooks.lie = 0.05;
  hooks.sweatAt = [0.04, 0.14, 0.024];
  hooks.bangX = 0.05;
  hooks.angerX = -0.05;
  hooks.topY = TOP;
  const furBit = sph(0.007, 8, 6);
  const nutBit = sph(0.004, 6, 5);
  hooks.hitFx = () => C.chips(furBit, [FUR, BELLY], core, 0.06, 6);
  hooks.dieFx = () => { C.chips(furBit, [FUR, FUR2, BELLY], core, 0.06, 8); C.chips(nutBit, [NUT, CAP], core, 0.05, 8, 0.4); };
  const nutBurst = (n, speed) => C.chips(nutBit, [NUT, CAP, LEAF], core, 0.04, n, speed); // 도토리 부스러기·잎이 튐
  const zzz = new THREE.SphereGeometry(0.006, 10, 8);
  const ZMAT = new THREE.MeshStandardMaterial({ color: '#dff3ff', roughness: 0.2, transparent: true, opacity: 0.8 });

  hooks.pose = (P, { state, u, t, once }) => {
    // 부품 기본 자세
    P.hx = 0; P.hy = 0; P.hz = 0; // 머리
    P.tx = Math.sin(t * 1.5) * 0.06; P.tz = Math.sin(t * 1.1) * 0.08; // 꼬리 살랑
    P.arm = [[0, 0], [0, 0]]; // 앞발 [앞으로 들기(0 쉼: 배 앞 · 1.6 앞으로 쭉 · 3 머리 위), 바깥으로 벌리기]
    P.hold = 0; P.cheek = 1.25; P.ear = 0; P.ball = 0;
    if (state === 'idle') {
      // 배를 통통 두드리며 두리번
      const c = t % 7;
      const look = c > 3.8 && c < 5.4 ? Math.sin(seg(c, 3.8, 5.4) * PI * 2) : 0;
      P.hy = 0.45 * look;
      P.hz = Math.sin(t * 0.8) * 0.07;
      if (c < 1.6) { const pat = Math.abs(Math.sin(c * PI * 2.5)); P.arm = [[0.5 + 0.4 * pat, 0.1], [0.5 + 0.4 * (1 - pat), 0.1]]; P.eyes = 'happy'; P.mouth = 'cat'; }
      P.sy *= 1 + 0.012 * Math.sin(t * 4);
      return false;
    }
    if (state === 'sleep') {
      // 웅크려 앉아 꼬리를 앞으로 덮고 쿨쿨 (숨 쉴 때 볼이 들썩, 방울이 뽀글)
      const br = Math.sin(t * 1.6);
      P.sy = 0.86 + 0.02 * br;
      P.sxz = 1.06 - 0.01 * br;
      P.hx = 0.45;
      P.eyes = 'closed'; P.mouth = 'cat';
      P.tx = 0.95; P.tz = 0.05 * br;
      P.arm = [[0.9, -0.2], [0.9, -0.2]];
      P.cheek = 1.3 + 0.06 * br;
      P.ear = -0.5;
      if (t % 1.8 < 0.02) C.drift(zzz, ZMAT, C.at(head, 0.02, 0.03, 0.03), { life: 1.6, size: 1 + Math.random() * 0.5, v: new THREE.Vector3(0.01, 0.06, 0) });
      return true;
    }
    if (state === 'wake') {
      // 잠든 채로(0~0.6) → 기지개 쭉(0.6~1.5, 하품) → 눈을 번쩍, 화난 얼굴로 쿵(1.8)
      const stretch = smooth(seg(u, 0.6, 1.0)) * (1 - smooth(seg(u, 1.4, 1.7)));
      const sleepy = 1 - smooth(seg(u, 0.3, 0.8));
      P.sy = lerp(1, 0.86, sleepy) * (1 + 0.1 * stretch);
      P.hx = 0.45 * sleepy - 0.3 * stretch;
      P.arm = [[2.9 * stretch, 0.4 * stretch], [2.9 * stretch, 0.4 * stretch]];
      P.tx = lerp(-0.2, 0.95, sleepy);
      P.eyes = u < 1.5 ? 'closed' : 'angry';
      P.mouth = stretch > 0.4 ? 'o' : u < 1.5 ? 'cat' : 'grit';
      if (u > 1.7) { P.y = Math.sin(seg(u, 1.7, 2.0) * PI) * 0.02; const w = wobble(u - 2.0, 6, 26); P.sy *= 1 - 0.1 * w; P.anger = 1; }
      return true;
    }
    if (state === 'walk') {
      // 폴짝폴짝: 크고 무거워 한 번에 크게 뛰고 쿵 내려앉음
      const f = (u * 2.2) % 1;
      const air = Math.sin(f * PI);
      P.y = air * 0.026;
      P.rx = 0.1 + 0.12 * air;
      const land = f < 0.16 ? 1 - f / 0.16 : 0;
      P.sy *= 1 - 0.14 * land + 0.06 * air;
      P.sxz *= 1 + 0.08 * land;
      P.tx = -0.35 * Math.sin((f - 0.2) * PI * 2);
      P.hx = -0.1 * air;
      P.arm = [[0.4 + 0.3 * air, 0], [0.4 + 0.3 * air, 0]];
      return true;
    }
    if (state === 'bite') {
      // 오른 앞발을 번쩍 들었다가(0~0.35) 앞으로 크게 할큄(0.45 에 닿음) → 제자리
      const up = smooth(seg(u, 0, 0.35));
      const sw = smooth(seg(u, 0.35, 0.52));
      const back = smooth(seg(u, 0.7, 1.05));
      P.arm[1] = [lerp(2.7 * up, 1.2, sw) * (1 - back), lerp(0.5 * up, -0.4, sw) * (1 - back)];
      P.ry = (-0.35 * up + 0.7 * sw) * (1 - back);
      P.rx = 0.2 * sw * (1 - back);
      P.eyes = 'angry'; P.mouth = 'grit';
      P.tx = 0.3 * up;
      return true;
    }
    if (state === 'splat') {
      // 볼에서 도토리를 꺼내(0~0.45, 볼이 홀쭉) 두 손에 들고 뒤로 젖힘(0.45~0.7) → 휙 던짐(0.75) → 볼이 다시 빵빵
      const reach = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 0.35, 0.5)));
      const wind = smooth(seg(u, 0.45, 0.68));
      const fling = smooth(seg(u, 0.7, 0.82));
      const back = smooth(seg(u, 1.0, 1.4));
      P.cheek = lerp(1.25, 0.9, smooth(seg(u, 0.2, 0.45))) + 0.35 * smooth(seg(u, 1.0, 1.4));
      const a = 2.2 * reach * (1 - wind) + lerp(3.0 * wind, 1.1, fling); // 볼까지 → 머리 위로 젖힘 → 앞으로 휙
      P.arm = [[a * (1 - back), 0.25 * reach], [a * (1 - back), 0.25 * reach]];
      P.hold = u > 0.35 && u < 0.76 ? 1 : 0;
      P.rx = (-0.3 * wind + 0.5 * fling) * (1 - back);
      P.tx = 0.4 * wind - 0.5 * fling * (1 - back);
      P.eyes = u < 0.45 ? 'happy' : 'angry';
      P.mouth = u < 0.45 ? 'cat' : 'grit';
      return true;
    }
    if (state === 'volley' || state === 'volleyRage') {
      // 볼을 빵빵하게 부풀리며 웅크림(0~0.4) → 두 앞발이 번갈아 볼에서 도토리를 꺼내 머리 위로 젖혔다가 휙 (한 알마다)
      // 던질 때마다 볼이 조금씩 홀쭉해지고 몸이 던지는 쪽으로 비틀림 · 다 던지면 볼이 다시 빵빵, 부르르
      const M = DARAM_MOTIONS[state], last = M.start + (M.n - 1) * M.gap;
      const puff = smooth(seg(u, 0, 0.4)), crouch = puff * (1 - smooth(seg(u, last + 0.2, last + 0.5)));
      let shot = 0;
      P.arm = [[0.9 * crouch, 0.15], [0.9 * crouch, 0.15]];
      for (let i = 0; i < M.n; i++) {
        const ts = M.start + i * M.gap, s = i % 2 ? 0 : 1; // 오른발부터 번갈아
        if (u >= ts) shot = i + 1;
        // 같은 앞발은 두 알마다 던지므로, 앞 알을 던지고 돌아오자마자 다음 것을 젖히기 시작한다
        const wu = 2 * M.gap - 0.2, rt = 0.14; // 젖히는 시간 · 돌아오는 시간
        const wind = smooth(seg(u, ts - wu, ts - 0.06)), fling = smooth(seg(u, ts - 0.06, ts + 0.03)), ret = smooth(seg(u, ts + 0.05, ts + 0.05 + rt));
        if (u < ts - wu || u > ts + 0.05 + rt) continue;
        const a = lerp(lerp(0.9, 3.3, wind), 1.5, fling);
        P.arm[s] = [lerp(a, 0.9, ret), 0.15 + 0.45 * wind * (1 - fling)]; // 머리 위 바깥쪽으로 크게 젖혔다가 앞으로 휙
        P.rx += 0.2 * fling * (1 - ret) - 0.1 * wind * (1 - fling);
        if (wind > 0.1 && fling < 0.9) P.hold = 1;
      }
      P.cheek = lerp(lerp(1.25, 1.7, puff) - (0.5 / M.n) * shot, 1.25, smooth(seg(u, last + 0.3, last + 0.6))); // 한 알마다 홀쭉 → 다 던지면 원래대로
      // 몸은 던지는 박자에 맞춰 좌우로 부드럽게 흔들림 (앞발마다 따로 비틀면 빠른 연발에서 몸이 홱홱 돌아감)
      const sway = smooth(seg(u, M.start - M.gap, M.start)) * (1 - smooth(seg(u, last, last + 0.3)));
      P.ry += 0.2 * sway * Math.cos((PI * (u - M.start + 0.08)) / M.gap);
      P.hz = -0.08 * sway * Math.cos((PI * (u - M.start + 0.08)) / M.gap);
      P.sy *= 1 - 0.06 * crouch;
      P.tx = 0.35 * crouch; P.tz = 0.1 * Math.sin(u * 14) * crouch; // 꼬리를 바짝 세우고 바르르
      P.eyes = u < 0.4 ? 'happy' : 'angry'; P.mouth = u < 0.45 ? 'cat' : 'grit';
      if (u > last + 0.5) { const w = wobble(u - last - 0.5, 4, 26); P.sy *= 1 + 0.04 * w; }
      return true;
    }
    if (state === 'dash') {
      // 몸을 동그랗게 말고(0~0.8) 데굴데굴 앞으로 구름(0.9~1.7) → 풀고 부르르
      const curl = smooth(seg(u, 0, 0.6)) * (1 - smooth(seg(u, 1.75, 2.05)));
      P.ball = curl;
      P.sy = 1 - 0.14 * curl;
      P.sxz = 1 + 0.05 * curl;
      P.hx = 0.9 * curl;
      P.arm = [[1.3 * curl, -0.2], [1.3 * curl, -0.2]];
      P.tx = 1.4 * curl;
      P.y = 0.012 * curl;
      if (u > 0.75 && u < 1.75) P.rx = (u - 0.75) * 22 * (1 - seg(u, 1.6, 1.75)) + (u > 1.6 ? Math.round(((1.6 - 0.75) * 22) / (PI * 2)) * PI * 2 * seg(u, 1.6, 1.75) : 0);
      else if (u >= 1.75) P.rx = 0;
      P.eyes = curl > 0.5 ? 'closed' : u > 1.9 ? 'dizzy' : 'angry';
      P.mouth = 'grit';
      if (u > 1.9) { const w = wobble(u - 1.9, 5, 30); P.rz = 0.1 * w; }
      return true;
    }
    if (state === 'burrow') {
      // 웅크렸다가(0~0.3) 폴짝 뛰어(0.3~0.65) 머리부터 더미 속으로 쏙(0.65~1.0)
      const crouch = smooth(seg(u, 0, 0.3)) * (1 - seg(u, 0.3, 0.4));
      const j = seg(u, 0.3, 0.65);
      const dive = smooth(seg(u, 0.6, 1.0));
      P.sy = 1 - 0.18 * crouch + 0.1 * Math.sin(j * PI);
      P.y = Math.sin(j * PI) * 0.06 * (1 - dive) - 0.12 * dive;
      P.rx = 1.2 * dive;
      P.arm = [[2.9 * j, 0.2], [2.9 * j, 0.2]];
      P.tx = 0.6 * j;
      P.show = 1 - smooth(seg(u, 0.85, 1.05));
      P.eyes = u < 0.3 ? 'angry' : 'happy';
      P.mouth = 'cat';
      if (once('dig', 0.8)) nutBurst(10, 0.5);
      return true;
    }
    if (state === 'hide') { P.show = 0; return true; }
    if (state === 'pop') {
      // 땅속에서 쾅 튀어나와(0~0.35) 두 팔을 번쩍 → 내려앉아 쿵(0.6), 볼을 부풀림
      const up = smooth(seg(u, 0, 0.3));
      const land = seg(u, 0.35, 0.6);
      P.show = outBack(seg(u, 0, 0.25), 2);
      P.y = lerp(-0.1, 0.07, up) * (1 - land) + (u > 0.6 ? 0 : 0);
      if (u > 0.35) P.y = Math.sin(land * PI * 0.5 + PI * 0.5) * 0.07;
      if (u > 0.6) { const w = wobble(u - 0.6, 5, 24); P.y = 0; P.sy = 1 - 0.18 * w; P.sxz = 1 + 0.1 * w; }
      P.arm = [[2.9 * up * (1 - seg(u, 0.6, 1.0)), 0.6], [2.9 * up * (1 - seg(u, 0.6, 1.0)), 0.6]];
      P.cheek = 1.25 + 0.3 * Math.sin(seg(u, 0.6, 1.3) * PI);
      P.eyes = 'angry'; P.mouth = 'grit';
      P.anger = u > 0.5 ? 1 : 0;
      if (once('burst', 0.05)) nutBurst(14, 0.6);
      return true;
    }
    if (state === 'dizzy') {
      // 들켜서 털썩 주저앉아 어질어질: 머리가 빙빙 · 눈이 뱅글
      const sit = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 2.8, 3.2)));
      P.sy = 1 - 0.12 * sit;
      P.y = 0;
      P.hz = Math.sin(u * 5) * 0.25 * sit;
      P.hx = Math.cos(u * 5) * 0.15 * sit;
      P.rz = Math.sin(u * 5 + 1) * 0.08 * sit;
      P.eyes = sit > 0.3 ? 'dizzy' : 'wide';
      P.mouth = 'wavy';
      P.arm = [[0.3, 0.6 * sit], [0.3, 0.6 * sit]];
      P.tx = -0.4 * sit;
      P.ear = -0.6 * sit;
      P.sweat = sit > 0.5;
      return true;
    }
    if (state === 'phase') {
      // 볼을 한껏 부풀리고 발을 쿵쿵(0.4·0.9) → 꼬리를 곤두세움
      const puff = smooth(seg(u, 0, 0.4));
      const st = Math.sin(seg(u, 0.2, 0.5) * PI) + Math.sin(seg(u, 0.7, 1.0) * PI);
      P.cheek = 1.25 + 0.55 * puff * (1 - smooth(seg(u, 1.4, 1.8)));
      P.y = 0.02 * st;
      P.sy *= 1 + 0.05 * puff;
      P.arm = [[2.0 * puff, 0.7 * puff], [2.0 * puff, 0.7 * puff]];
      P.tx = -0.5 * puff;
      P.anger = 1; P.red = 0.6;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5) || once('s2', 1.0)) nutBurst(6, 0.4);
      if (u > 1.0) { const w = wobble(u - 1.0, 4, 28); P.sxz *= 1 + 0.05 * w; }
      return true;
    }
    // 공통 동작 (발견·화남·맞음·쓰러짐·등장)
    if (state === 'notice' || state === 'angry') { P.tx = -0.3; P.arm = [[1.7, 0.5], [1.7, 0.5]]; }
    if (state === 'hit') P.tx = 0.3 * Math.exp(-4 * u);
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx, P.hy, P.hz);
    tail.rotation.set(P.tx + 0.5 * P.limp, 0, P.tz * (1 - P.limp));
    tail.scale.setScalar(1 + 0.12 * P.perk - 0.15 * P.ball);
    for (const c of cheeks) c.scale.setScalar(P.cheek);
    ears.forEach((e, i) => { e.rotation.x = -0.25 * P.ear * (i ? 1 : 0.6) - 0.2 * P.perk; });
    arms.forEach(({ g, s }, i) => {
      const [fwd, out] = P.arm[i];
      const f = fwd + 0.75 * Math.max(0, 1 - fwd / 2.4); // 쉴 때도 손은 배 앞에 (크게 들수록 그대로)
      g.rotation.set(-f - 0.3 * P.limp, 0, s * (out + 0.5 * P.limp));
    });
    held.forEach((n) => { n.visible = P.hold > 0.5; });
  };

  return C.api;
}
