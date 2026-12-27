// 빙빙 독수리: 모래바람 사막 붉은 바위 골짜기(Lv46~)의 독수리. 구부정한 어깨 · 하얀 털목도리 · 반짝이는 분홍 대머리에 머리카락 세 올
// 어기적어기적 걷고, 특기: 날개를 쭉 펴 기지개 (털목도리 부들부들) · 공격: 날개를 펴고 뛰어 부리로 콕 (0.47초에 닿음)
// 스킬: 하늘로 떠올라 빙빙(soar) → 그림자가 멈추면 내리꽂기(attack) → 어질어질(dizzy). 높이와 때는 monskill.js (부엉이와 같은 틀)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, lerp, bounce, taperTube } from './forestkit.js';

export const DOKSURI_MOTIONS = {
  walk: { label: '걷기 (어기적)', loop: true },
  stretch: { label: '날개 기지개', dur: 2.8 },
  attack: { label: '공격 (부리 콕)', dur: 1.4 },
  soar: { label: '빙빙 날기 (내리꽂기)', loop: true },
  dizzy: { label: '어질어질', loop: true },
};
const TOP = 0.135, LEG = 0.02;

export function createDoksuri({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '빙빙 독수리', motions: DOKSURI_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0016 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const BROWN = mat('#5b4636', 0.9), DARK = mat('#3d2f26', 0.9), FLUFF = mat('#fbf5ea', 0.95), PINK = mat('#eda18e', 0.3), BEAK = mat('#efb74c', 0.4), LEGM = mat('#d9a066', 0.7), HAIR = mat('#3a2f2a', 0.8);
  const cB = new THREE.Color('#5b4636'), cL = new THREE.Color('#8a6d53'), cD = new THREE.Color('#33271f');
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 다리 둘과 세 발가락
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.013, 0.03, -0.002);
    core.add(g);
    add(sph(1, 14, 10).scale(0.0098, 0.012, 0.0105), BROWN, g, '허벅지');
    const toes = [new THREE.CylinderGeometry(0.0032, 0.0036, LEG, 10).translate(0, -0.0185, 0)];
    for (const a of [-0.5, 0, 0.5]) toes.push(new THREE.CapsuleGeometry(0.0033, 0.0085, 4, 8).rotateX(PI / 2).translate(0, 0, 0.0055).rotateY(a).translate(0, -0.0268, 0));
    add(mergeGeometries(toes), LEGM, g, '발', 0.0014);
    return { g, s };
  });
  // 몸: 앞으로 숙인 달걀 몸 (구부정한 등) + 짧은 꽁지
  const torso = new THREE.Group();
  torso.position.y = 0.036;
  core.add(torso);
  add(paint(sph(1, 28, 20).scale(0.0315, 0.0345, 0.0325), (c, x, y, z) => c.copy(cB).lerp(cL, 0.8 * ss(z, 0.008, 0.024))).translate(0, 0.02, -0.004), PAINT, torso, '몸');
  { // 꽁지: 깃 다섯 장을 부채처럼 (한 덩어리면 뒤에서 까만 구멍처럼 보인다)
    const parts = [-2, -1, 1, 2, 0].map((k) => paint(sph(1, 14, 10).scale(0.0062, 0.0034, 0.0185), (c, x, y, z) => c.copy(cB).lerp(cL, 0.35 * ss(z, -0.012, 0.004)).lerp(cD, ss(-z, 0.007, 0.012))).translate(0, 0.0012 * (2 - Math.abs(k)), -0.0155).rotateY(k * 0.27));
    for (const g of parts) add(g.rotateX(-0.75).translate(0, 0.006, -0.0265), PAINT, torso, '꽁지', 0.0014);
  }

  // 털목도리: 목 밑동을 두른 하얀 솜뭉치
  const ruff = new THREE.Group();
  ruff.position.set(0, 0.046, 0.011);
  torso.add(ruff);
  { const N = 11, parts = []; for (let i = 0; i < N; i++) { const a = (i / N) * PI * 2, r = 0.0096 + 0.0014 * (i % 2); parts.push(sph(r, 12, 9).translate(Math.cos(a) * 0.0215, 0.0015 * (i % 2), Math.sin(a) * 0.0185)); } add(mergeGeometries(parts), FLUFF, ruff, '털목도리'); }

  // 목과 머리: 앞으로 쑥 내민 목 · 분홍 대머리 · 갈고리 부리
  const neck = new THREE.Group();
  neck.position.set(0, 0.046, 0.011);
  torso.add(neck);
  add(new THREE.CapsuleGeometry(0.0115, 0.013, 6, 14).translate(0, 0.012, 0).rotateX(0.45), PINK, neck, '목');
  const head = new THREE.Group();
  head.position.set(0, 0.029, 0.017);
  neck.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0245, 0.0225, 0.0235] };
  add(sph(1, 30, 22).scale(...HEAD.r), PINK, head, '대머리');
  C.makeFace(HEAD, { eye: 0.0215, gap: 0.0132, y: 0.0035, mouthY: -0.0145, mouthW: 0.008, blush: [0.0195, -0.0055, 0.0095] });
  head.children.find((o) => o.name === '입').visible = false; // 부리가 입이라 그린 입은 감춘다 (부리 밑에 입이 하나 더 보임)
  const cK = new THREE.Color('#efb74c'), cT = new THREE.Color('#7a5a30');
  add(taperTube([[0, -0.001, 0.0185], [0, 0.0005, 0.0265], [0, -0.0025, 0.034], [0, -0.0105, 0.0365]], (t) => 0.0072 * (1 - t) ** 0.55 + 0.0008, (c, t) => c.copy(cK).lerp(cT, ss(t, 0.62, 0.85))), PAINT, head, '부리', 0.0016);
  const hairs = [-1, 0, 1].map((k) => { // 머리카락 세 올
    const cv = new THREE.CatmullRomCurve3([[0, 0, 0], [k * 0.002, 0.007, -0.001], [k * 0.0065, 0.0115, 0.001 + 0.002 * (1 - Math.abs(k))]].map((v) => new THREE.Vector3(...v)));
    const m = add(new THREE.TubeGeometry(cv, 10, 0.0011, 6), HAIR, head, '머리카락', 0);
    m.position.set(k * 0.003, 0.0215, -0.002);
    return m;
  });
  const tip = new THREE.Object3D();
  tip.position.set(0, -0.008, 0.038);
  head.add(tip);

  // 날개: 넓은 판 하나 (끝은 손가락 깃 다섯) + 위에 덮깃. 접으면 옆구리에 착
  const wingShape = (s, pts) => new THREE.Shape(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(s * x, y, 0)), true, 'centripetal').getPoints(90).slice(0, -1).map((v) => new THREE.Vector2(v.x, v.y)));
  const plate = (s, pts, th, y, f) => paint(new THREE.ExtrudeGeometry(wingShape(s, pts), { depth: th, bevelEnabled: true, bevelThickness: 0.0018, bevelSize: 0.0014, bevelSegments: 2 }).rotateX(PI / 2).translate(0, y, 0), f);
  const FULL = [[-0.004, 0.014], [0.02, 0.019], [0.05, 0.019], [0.074, 0.013], [0.099, 0.008], [0.09, 0.002], [0.103, -0.003], [0.091, -0.0085], [0.1, -0.016], [0.087, -0.0185], [0.092, -0.027], [0.077, -0.0265], [0.077, -0.036], [0.064, -0.0325], [0.057, -0.038], [0.046, -0.0335], [0.036, -0.038], [0.025, -0.033], [0.013, -0.035], [0, -0.024]];
  const COVER = [[-0.004, 0.012], [0.02, 0.0175], [0.05, 0.0175], [0.07, 0.011], [0.066, 0], [0.055, -0.008], [0.043, -0.006], [0.032, -0.0115], [0.02, -0.0085], [0.009, -0.013], [-0.002, -0.01]];
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0245, 0.0385, 0.001);
    torso.add(g);
    add(plate(s, FULL, 0.0018, 0, (c, x, y, z) => c.copy(cB).lerp(cD, Math.max(ss(Math.abs(x), 0.06, 0.09), ss(-z, 0.02, 0.034)))), PAINT, g, '날개');
    add(plate(s, COVER, 0.0012, 0.0032, (c) => c.copy(cL)), PAINT, g, '덮깃', 0.0012);
    return { g, s };
  });

  hooks.lie = 0.042;
  hooks.topY = 0.15;
  hooks.bangX = 0;
  hooks.angerX = -0.05;
  hooks.sweatAt = [0.026, 0.115, 0.045];
  hooks.dust = 'red';
  hooks.breath = 2.2;
  const plume = sph(1, 8, 6).scale(0.0035, 0.0012, 0.009);
  hooks.hitFx = () => C.chips(plume, [BROWN, FLUFF], core, 0.06, 5);
  hooks.dieFx = () => C.chips(plume, [BROWN, DARK, FLUFF], core, 0.06, 9);

  // P 에 더하는 것: open 날개 펴기 · flap 날갯짓 (위로 +) · nx 목 내밀기 (+ 앞으로 숙임) · hx·hy·hz 머리 · step·gait 걸음 · tuck 다리 접기 · fluff 털목도리 부풀기 · hair 머리카락 흔들림
  let ph = 0;
  const G = C.walker(0.09);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { open: 0, flap: 0, nx: 0.04 * Math.sin(t * 1.6), hx: 0, hy: 0, hz: 0, step: ph, gait: 0, tuck: 0, fluff: 0, hair: 0.12 * Math.sin(t * 2.3) });
    if (state === 'idle') { // 목을 까딱이며 두리번 (새처럼 툭툭 끊어서)
      const c = t % 5;
      P.hy = 0.55 * (smooth(seg(c, 1, 1.12)) - 2 * smooth(seg(c, 2.1, 2.24)) + smooth(seg(c, 3.2, 3.34)));
      P.hz = 0.3 * (smooth(seg(c, 3.6, 3.75)) - smooth(seg(c, 4.4, 4.55)));
      return false;
    }
    if (state === 'walk') { // 어기적: 몸을 좌우로 크게 흔들며
      ph += dt * 2.3 * G.rate;
      P.gait = G.amp; P.rz = Math.sin(ph * PI * 2) * 0.1; P.y = Math.abs(Math.sin(ph * PI * 2)) * 0.0025; P.nx = 0.1 + 0.12 * Math.cos(ph * PI * 4); P.hair = 0.3 * Math.sin(ph * PI * 4);
      return true;
    }
    if (state === 'stretch') { // 날개를 쭉 → 부르르 → 털목도리를 부풀리고 접음
      const o = smooth(seg(u, 0.2, 0.75)) * (1 - smooth(seg(u, 1.9, 2.4)));
      P.open = o; P.flap = 0.35 * o + 0.05 * Math.sin(u * 44) * Math.sin(PI * seg(u, 0.9, 1.8)); P.nx = -0.35 * o; P.hx = -0.2 * o; P.fluff = Math.sin(PI * seg(u, 0.9, 2.2)); P.hair = 0.3 * Math.sin(u * 40) * o;
      if (u > 0.6 && u < 2) P.eyes = 'happy';
      return true;
    }
    if (state === 'attack') { // 날개 활짝 → 앞으로 뛰어 부리로 콕 (0.47초) → 접음
      const w = smooth(seg(u, 0, 0.24)), d = smooth(seg(u, 0.3, 0.47)), land = smooth(seg(u, 0.62, 1.05));
      P.open = w * (1 - smooth(seg(u, 0.6, 0.95))); P.flap = 0.8 * w * (1 - d) - 0.25 * d * (1 - land);
      P.y = 0.03 * Math.sin(PI * seg(u, 0.1, 0.47)); P.z = 0.05 * d * (1 - land); P.rx = lerp(-0.2 * w, 0.4, d) * (1 - land);
      P.nx = lerp(-0.5 * w, 0.65, d) * (1 - land); P.tuck = w * (1 - d) * 0.6; P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('hit', 0.47)) { C.dust(core, 0.004, 5, { size: 0.45, spread: 0.045 }); C.chips(plume, [BROWN], core, 0.05, 2, 0.2); }
      return true;
    }
    if (state === 'soar') { // 크게 두어 번 퍼덕 → 날개를 편 채 기우뚱 미끄러짐, 아래를 노려봄
      const beat = u < 0.6 ? 1 : 0.25 + 0.35 * Math.max(0, Math.sin(u * 2.4));
      P.open = smooth(seg(u, 0, 0.15)); P.flap = 0.1 + 0.6 * Math.sin(u * 17) * beat; P.y = -0.005 * Math.sin(u * 17) * beat; P.rz = 0.16 * Math.sin(u * 3.2); P.rx = 0.22; P.nx = 0.5; P.hx = 0.25; P.tuck = 1;
      P.eyes = 'angry'; P.mouth = 'grit';
      return true;
    }
    if (state === 'dizzy') { // 머리가 빙글빙글, 날개는 축
      P.rz = 0.12 * Math.sin(u * 6); P.rx = 0.1 * Math.cos(u * 6); P.nx = 0.15; P.hz = 0.45 * Math.sin(u * 6 + 0.6); P.hx = 0.25 * Math.cos(u * 6 + 0.6); P.open = 0.35; P.flap = -0.75; P.hair = 0.5 * Math.sin(u * 12);
      P.eyes = 'dizzy'; P.mouth = 'wavy';
      return true;
    }
    if (state === 'notice') { P.nx = -0.3; P.fluff = Math.sin(PI * seg(u, 0.12, 1)); P.open = 0.6 * Math.sin(PI * seg(u, 0.12, 0.6)); P.flap = 0.5; P.hair = 0.4 * Math.sin(u * 30); }
    if (state === 'angry') { const o = smooth(seg(u, 0.1, 0.25)) * (1 - smooth(seg(u, 0.85, 1.05))); P.open = 0.8 * o; P.flap = 0.4 + 0.3 * Math.sin(u * 22); P.fluff = o; P.nx = 0.25 * o; }
    return false;
  };
  hooks.apply = (P) => {
    const f = 1 - Math.min(1, Math.max(0, P.open)), lay = P.limp;
    for (const { g, s } of wings) { // 접음: 판을 세워 옆구리에 붙이고 끝을 뒤로 · 폄: 옆으로 쭉
      g.rotation.set(0.75 * f, 0, s * (P.flap * (1 - f) - 1.42 * f + (s > 0 ? 0.35 : 0) * lay)); // 아래에 깔린 날개는 접은 채로
      g.scale.x = lerp(1.08, 0.6, f);
    }
    neck.rotation.x = P.nx + 0.35 * lay;
    head.rotation.set(P.hx - 0.6 * P.nx, P.hy, P.hz);
    ruff.scale.setScalar(1 + 0.18 * P.fluff);
    hairs.forEach((m, i) => { m.rotation.z = P.hair * (1 - 0.2 * i); });
    for (const { g, s } of legs) {
      const p = (P.step + (s > 0 ? 0.5 : 0)) * PI * 2;
      g.rotation.x = Math.sin(p) * 0.5 * P.gait + 0.9 * P.tuck;
      g.position.y = 0.03 + 0.005 * Math.max(0, -Math.cos(p)) * P.gait + 0.006 * P.tuck;
    }
  };
  return C.api;
}
