// 사냥매 (사냥꾼 Lv 40 패시브) 모형: 어깨가 넓고 뒤가 가는 몸 · 노란 눈과 눈썹뼈 · 갈고리 부리 · 끝이 손가락처럼 갈라진 날개 · 부채 꽁지. 늘 떠 있으므로 원점은 몸 가운데
// 깃털 색 셋(FEATHERS) 중 하나. 동작: 맴돌기(fly) · 날갯짓하며 쫓기(flap) · 내리꽂기(dive) · 발톱으로 채기(strike)
// 몸 묶음·얼굴은 monsters/forestkit.js. 어디로 날지는 hunt-hawk.js · 눈으로 점검은 _hawk.html
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, lerp, loft, taperTube } from './monsters/forestkit.js';

// back 등·덮깃 · wing 날개깃 · belly 배 · mark 배·등 무늬 · tip 날개 끝·꽁지 끝 · pattern 배 줄무늬(bars) · 등 점무늬(dots)
export const FEATHERS = [
  { name: '참매', back: '#71859a', wing: '#5d7086', belly: '#f6f3ec', mark: '#8b98a6', tip: '#3f4d5e', pattern: 'bars' },
  { name: '황조롱이', back: '#c4743f', wing: '#a95f30', belly: '#f5e2bf', mark: '#3d2b20', tip: '#3d2b20', pattern: 'dots' },
  { name: '흰매', back: '#faf8f3', wing: '#eeebe4', belly: '#ffffff', mark: '#c5cbd2', tip: '#8f99a5', pattern: '' },
];
export const HAWK_MOTIONS = {
  fly: { label: '맴돌기', loop: true },
  flap: { label: '쫓아가기', loop: true },
  dive: { label: '내리꽂기', loop: true },
  strike: { label: '채기', dur: 0.5 },
};

export function createHawk({ coat = 0, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '사냥매', motions: HAWK_MOTIONS, top: 0.05, outlineScale, lift: 0 });
  const { core, add, mat, hooks } = C, K = FEATHERS[coat % FEATHERS.length], ss = THREE.MathUtils.smoothstep;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const col = Object.fromEntries(['back', 'wing', 'belly', 'mark', 'tip'].map((k) => [k, new THREE.Color(K[k])]));
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, out = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); out.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
    return g;
  };
  // 깃 한 장: (x, z) 에서 a(라디안, 0 옆으로 · PI/2 뒤로) 쪽으로 뻗는 납작한 잎. w 반폭 · th 반두께
  // shade(c, t, up): 뿌리 0 → 끝 1 자리와 위·아랫면에 따라 색. 길이를 따라 고리를 촘촘히 두어 띠무늬가 또렷하다
  const leaf = ({ x, y = 0, z, a, len, w, th = 0.0009, base = 0.55, tip = 3, curl = 0 }, shade, n = 14) => {
    const S = 6, pos = [], cs = [], idx = [], c = new THREE.Color(), dx = Math.cos(a), dz = -Math.sin(a);
    for (let i = 0; i <= n; i++) {
      const t = i / n, k = Math.sqrt(Math.max(0, 1 - t ** tip)) * lerp(base, 1, ss(t, 0, 0.45)) * Math.sqrt(Math.min(1, t * 12)) + 0.02;
      for (let j = 0; j < S; j++) {
        const q = (j / S) * PI * 2, u = Math.cos(q) * w * k, v = Math.sin(q) * th * Math.min(1, k * 1.6);
        pos.push(x + dx * len * t - dz * u, y + v + curl * t * t, z + dz * len * t + dx * u);
        shade(c, t, Math.sin(q));
        cs.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) {
      const p = i * S + j, q = i * S + ((j + 1) % S);
      idx.push(p, p + S, q, q, p + S, q + S);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const mirror = (g, s) => { // 왼쪽 날개: 좌우로 뒤집고 면 방향도 되돌린다
    if (s > 0) return g;
    g.scale(-1, 1, 1);
    const i = g.index.array;
    for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
    g.computeVertexNormals();
    return g;
  };
  // 날개깃 색: 윗면은 날개 색, 아랫면은 배 색이 비친다. 끝은 짙고, 무늬 있는 매는 가로띠
  const quill = (dark, n) => (c, t, up) => {
    c.copy(col.wing);
    if (up < -0.1) c.lerp(col.belly, 0.6);
    if (K.pattern) c.lerp(col.tip, 0.5 * ss(Math.sin(t * PI * 2 * n), 0.25, 0.6) * ss(t, 0.15, 0.3));
    c.lerp(col.tip, 0.95 * ss(t, dark, dark + 0.14));
  };

  // 몸: 어깨가 넓고 꽁지 쪽으로 가늘어지는 물방울 (+Z 가 앞). 배는 밝게, 등은 짙게
  const torso = new THREE.Group();
  core.add(torso);
  add(loft([
    { z: 0.036, w: 0.0095, ht: 0.0085, hb: 0.0095, y: 0.0085 },
    { z: 0.027, w: 0.0158, ht: 0.0135, hb: 0.0155, y: 0.0045 },
    { z: 0.014, w: 0.0202, ht: 0.0165, hb: 0.0195, y: 0.0015 },
    { z: -0.001, w: 0.0188, ht: 0.0155, hb: 0.0178, y: 0.0005 },
    { z: -0.017, w: 0.0145, ht: 0.0122, hb: 0.0132, y: 0.0012 },
    { z: -0.032, w: 0.0094, ht: 0.0078, hb: 0.008, y: 0.0024 },
    { z: -0.043, w: 0.0052, ht: 0.0042, hb: 0.0042, y: 0.0032 },
  ], (c, sy, z, sx) => {
    c.copy(col.back).lerp(col.belly, ss(-sy, -0.12, 0.08));
    if (K.pattern === 'bars') c.lerp(col.mark, 0.8 * ss(Math.sin(z * 980 + Math.abs(sx) * 2.4), 0.3, 0.7) * ss(-sy, 0.12, 0.3) * (1 - ss(z, 0.024, 0.03)));
    if (K.pattern === 'dots') {
      const row = Math.floor(z / 0.0075), dz = (z / 0.0075 - row - 0.5) * 2, dx = Math.sin((Math.atan2(sx, sy) * 2.6 + (row & 1) * 0.5) * PI);
      c.lerp(col.mark, ss(1 - dz * dz * 0.9 - dx * dx * 1.3, 0.35, 0.6) * ss(Math.abs(sy), 0.12, 0.3) * (sy > 0 ? 1 : 0.55) * (1 - ss(z, 0.022, 0.028)));
    }
  }, { sub: 9, n: 2.15, seg: 40 }), PAINT, torso, '몸');

  // 꽁지: 깃 일곱 장을 활짝 편 부채 한 덩어리. 오므릴 때는 옆으로 좁힌다
  const tail = new THREE.Group();
  tail.position.set(0, 0.003, -0.034);
  torso.add(tail);
  add(mergeGeometries([-3, -2, -1, 0, 1, 2, 3].map((k) => leaf({ x: k * 0.0008, y: 0.0009 * (3 - Math.abs(k)) - 0.001, z: 0.002, a: PI / 2 + k * 0.17, len: 0.047 - 0.0012 * Math.abs(k), w: 0.0062, tip: 7 }, (c, t, up) => {
    quill(0.8, 3.2)(c, t, up);
    c.lerp(col.belly, 0.75 * ss(t, 0.95, 0.99)); // 맨 끝 밝은 테
  }, 17))), PAINT, tail, '꽁지', 0.0014);

  // 머리: 정수리가 납작하고 목이 굵다
  const head = new THREE.Group();
  head.position.set(0, 0.0125, 0.037);
  torso.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0178, 0.0162, 0.0184] };
  add(paint(sph(1, 34, 26).scale(...HEAD.r), (c, x, y, z) => { // 이마·뒤통수는 등 색, 볼·턱은 배 색
    const side = Math.abs(x);
    c.copy(col.back).lerp(col.belly, ss(-y, 0.0005, 0.0035) * ss(z, -0.009, 0.001));
    if (K.pattern === 'bars') { // 참매: 눈 위 흰 눈썹 줄 + 눈 뒤 짙은 줄
      c.lerp(col.tip, 0.75 * ss(-y, -0.0065, -0.005) * (1 - ss(-y, 0.0005, 0.0025)) * ss(side, 0.009, 0.012));
      c.lerp(col.belly, 0.95 * ss(y, 0.0055, 0.0068) * (1 - ss(y, 0.0088, 0.0102)) * ss(side, 0.007, 0.0095) * ss(z, -0.012, -0.006));
    } else if (K.pattern === 'dots') { // 황조롱이: 눈 밑으로 흐르는 수염 줄
      c.lerp(col.mark, 0.9 * ss(-y, 0, 0.002) * (1 - ss(-y, 0.0095, 0.012)) * (1 - ss(Math.abs(side - 0.0115), 0.0012, 0.0026)) * ss(z, 0, 0.003));
    } else c.lerp(col.mark, 0.6 * (1 - ss(Math.abs(y - 0.0005), 0.0012, 0.003)) * ss(side, 0.0125, 0.0145)); // 흰매: 눈 뒤 옅은 잿빛 줄
  }), PAINT, head, '머리');
  C.makeFace(HEAD, { eye: 0.0185, gap: 0.0098, y: 0.0024, mouthY: -0.01, mouthW: 0.005, sclera: 0.56 });
  head.children.find((o) => o.name === '입').visible = false; // 부리가 입
  const irises = head.children.filter((o) => o.name === '흰자');
  for (const m of irises) m.material.color.set('#ffcf3a'); // 매의 노란 눈
  // 눈썹뼈: 안쪽이 낮은 처마라 가만히 있어도 매섭게 보인다
  const BROW = mat('#' + col.back.clone().lerp(col.tip, K.pattern ? 0.55 : 0.45).getHexString(), 0.9);
  for (const s of [-1, 1]) add(taperTube([[s * 0.0045, 0.0056, 0.0172], [s * 0.0095, 0.0083, 0.0152], [s * 0.0142, 0.0092, 0.0098]], (t) => 0.0015 * Math.sin(PI * (0.14 + 0.78 * t)) + 0.0002, (c) => c.set('#fff'), { n: 10, seg: 8 }), BROW, head, '눈썹뼈', 0.0006);
  const cK = new THREE.Color('#f6bd3c'), cT = new THREE.Color('#3d3733');
  add(taperTube([[0, -0.0024, 0.0135], [0, -0.0008, 0.021], [0, -0.0028, 0.0272], [0, -0.0106, 0.0282]], (t) => 0.0062 * (1 - t) ** 0.85 + 0.0004, (c, t) => c.copy(cK).lerp(cT, ss(t, 0.6, 0.74)), { n: 20, seg: 12 }), PAINT, head, '부리', 0.0014);

  // 날개: 팔(어깨~손목)에 둘째날개깃 여섯, 손(손목~끝)에 첫째날개깃 여섯. 손깃 끝은 손가락처럼 벌어진다
  const ARM = 0.036;
  const armFeathers = () => [0, 1, 2, 3, 4, 5].map((i) => leaf({ x: 0.001 + i * 0.0068, y: -0.0008 * i, z: 0.004 + 0.0004 * i, a: 1.62 - i * 0.045, len: 0.035 + 0.0008 * i, w: 0.0061, tip: 5 }, quill(0.86, 2.2)));
  const handFeathers = () => [
    [1.42, 0.036], [1.18, 0.043], [0.94, 0.053], [0.7, 0.063], [0.47, 0.07], [0.25, 0.069],
  ].map(([a, len], i) => leaf({ x: 0.001 + i * 0.0012, y: -0.0048 - 0.0008 * i, z: 0.005 + i * 0.0011, a, len, w: i > 2 ? 0.0056 : 0.0062, tip: i > 2 ? 3 : 4, curl: 0.0012 * i }, quill(i > 2 ? 0.6 : 0.78, 2.6), 17));
  const cover = (c, t, up) => { c.copy(col.back); if (up < -0.1) c.lerp(col.belly, 0.85); };
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group(), out = new THREE.Group();
    g.position.set(s * 0.0135, 0.0115, 0.015);
    torso.add(g);
    add(mirror(mergeGeometries(armFeathers()), s), PAINT, g, '날개', 0.0014);
    add(mirror(mergeGeometries([ // 덮깃: 앞은 도톰한 팔, 뒤는 짧은 깃 한 줄
      ...[0, 1, 2, 3, 4].map((i) => leaf({ x: 0.002 + i * 0.008, y: 0.0014 - 0.0006 * i, z: 0.007 + 0.0004 * i, a: 1.6 - i * 0.05, len: 0.0165, w: 0.0062, th: 0.0011, base: 0.9, tip: 4 }, cover, 7)),
      leaf({ x: -0.006, y: 0.0004, z: 0.0062, a: -0.05, len: ARM + 0.0105, w: 0.0062, th: 0.0036, base: 0.95, tip: 3 }, cover, 10),
    ]), s), PAINT, g, '덮깃', 0.0012);
    out.position.set(s * ARM, 0, 0.002);
    g.add(out);
    add(mirror(mergeGeometries(handFeathers()), s), PAINT, out, '날개 끝', 0.0014);
    add(mirror(mergeGeometries([
      ...[1.35, 1, 0.66].map((a, i) => leaf({ x: 0.002 + i * 0.002, y: -0.0022 - 0.0006 * i, z: 0.005 + 0.001 * i, a, len: 0.0175 + 0.003 * i, w: 0.006, th: 0.0011, base: 0.9, tip: 4 }, cover, 7)),
      leaf({ x: -0.004, y: -0.0008, z: 0.0056, a: 0.14, len: 0.034, w: 0.0052, th: 0.0028, base: 1, tip: 2.4 }, cover, 10),
    ]), s), PAINT, out, '손 덮깃', 0.0012);
    return { g, out, s };
  });

  // 다리: 깃털 바지와 큼직한 노란 발, 짙은 갈고리 발톱. 뒤로 접었다가 챌 때 앞으로 뻗는다
  const LEGM = mat('#f6bd3c', 0.6), NAIL = mat('#3d3733', 0.5), legs = [-1, 1].map((s) => {
    const g = new THREE.Group(), foot = new THREE.Group();
    g.position.set(s * 0.0085, -0.0125, -0.006);
    torso.add(g);
    add(paint(sph(1, 18, 14).scale(0.0064, 0.0112, 0.0072).translate(0, -0.0035, 0), (c, x, y) => { c.copy(col.belly); if (K.pattern === 'bars') c.lerp(col.mark, 0.6 * ss(Math.sin(y * 1100), 0.3, 0.7)); }), PAINT, g, '허벅지', 0.0014);
    add(new THREE.CylinderGeometry(0.0023, 0.0023, 0.011, 10).translate(0, -0.0165, 0), LEGM, g, '정강이', 0.0012);
    foot.position.y = -0.0215;
    g.add(foot);
    const toes = [sph(0.0027, 10, 8)], nails = [];
    for (const a of [-0.6, 0, 0.6, PI]) {
      const L = a === PI ? 0.0055 : 0.0085, put = (q) => q.rotateX(0.3).rotateY(a);
      toes.push(put(new THREE.CapsuleGeometry(0.0022, L, 3, 8).rotateX(PI / 2).translate(0, 0, L / 2)));
      nails.push(put(new THREE.ConeGeometry(0.0018, 0.0062, 8).rotateX(PI / 2 + 0.75).translate(0, -0.0016, L + 0.0035)));
    }
    add(mergeGeometries(toes), LEGM, foot, '발', 0.0012);
    add(mergeGeometries(nails), NAIL, foot, '발톱', 0.0006);
    return { g, foot, s };
  });

  // P 에 더하는 것: flap 날갯짓(위로 +) · tip 날개 끝 꺾임 · fold 접기 · twist 날개 비틀기(앞전 들기 +) · claw 발톱 뻗기 · fan 꽁지 펴기 · hx 고개 · level 고개를 바로 드는 정도
  let beat = 0, bank = 0, pitch = 0, look = 0, rate = 1;
  hooks.breath = 2.6;
  hooks.blend = (a, b) => (b === 'dive' ? 0.1 : b === 'strike' ? 0.05 : a === 'strike' ? 0.15 : undefined);
  // 날갯짓 한 번: 내릴 때는 활짝 펴고, 올릴 때는 손목을 살짝 접어 올린다. 끝은 팔보다 늦게 따라온다
  const stroke = (P, amp, k = 1) => {
    const up = Math.max(0, Math.cos(beat));
    P.flap += amp * Math.sin(beat); P.tip += amp * 0.75 * Math.sin(beat - 1); P.fold += 0.26 * up * up * k; P.twist += 0.16 * Math.cos(beat) * k; P.y -= 0.0065 * amp * Math.sin(beat);
  };
  hooks.pose = (P, { state, u, t, dt }) => {
    Object.assign(P, { flap: 0.1, tip: 0.06, fold: 0, twist: 0, claw: 0, fan: 0.35, hx: 0.08, level: 0.7, rz: bank, rx: pitch, hy: look, sy: 1, sxz: 1 });
    if (state === 'idle' || state === 'fly') { // 두세 번 퍼덕이고 길게 미끄러진다
      const c = t % 3.6, on = smooth(seg(c, 0, 0.15)) * (1 - smooth(seg(c, 0.95, 1.25)));
      beat += dt * 14 * rate;
      P.flap = 0.17 + 0.025 * Math.sin(t * 2.1); P.tip = 0.13 + 0.03 * Math.sin(t * 2.1 - 0.8); P.fan = 0.6 - 0.2 * on; P.y = 0.0015 * Math.sin(t * 1.7);
      stroke(P, 0.55 * on, on);
      return true;
    }
    if (state === 'flap') {
      beat += dt * 18 * rate;
      P.flap = 0.14; P.tip = 0.06; P.eyes = 'angry'; P.fan = 0.2; P.hx = 0;
      stroke(P, 0.72);
      return true;
    }
    if (state === 'dive') { // 날개를 접고 화살처럼 → 닿기 직전 발톱을 내민다
      P.fold = 1; P.flap = 0.05; P.tip = 0; P.fan = 0; P.hx = 0.05; P.level = 0.25; P.eyes = 'angry'; P.claw = 0.75 * smooth(seg(u, 0.12, 0.24));
      return true;
    }
    if (state === 'strike') { // 몸을 젖혀 발톱을 내뻗고 날개를 활짝 세워 멈췄다가 힘차게 솟는다
      const k = 1 - smooth(seg(u, 0.14, 0.4));
      beat += dt * 20;
      P.claw = k; P.rx = pitch - 0.45 * k; P.fan = 0.25 + 0.75 * k; P.hx = 0.25 * k; P.eyes = 'angry';
      P.flap = lerp(0.12, 0.72, k); P.tip = lerp(0.06, 0.3, k); P.twist = 0.35 * k;
      stroke(P, 0.75 * (1 - k), 1 - k);
      return true;
    }
    return false;
  };
  hooks.apply = (P) => {
    const f = P.fold ?? 0;
    for (const { g, out, s } of wings) {
      g.rotation.set(-(P.twist ?? 0), s * 0.62 * f, s * (P.flap ?? 0), 'ZYX');
      g.scale.x = lerp(1, 0.56, f); // 접으면 팔이 몸에 붙고
      out.rotation.set(0, s * 0.98 * f, s * (P.tip ?? 0), 'YZX'); // 손깃은 뒤로 눕는다
      out.scale.z = lerp(1, 0.62, f);
    }
    tail.scale.x = lerp(0.42, 1.12, P.fan ?? 0.3);
    tail.rotation.x = 0.35 * (P.claw ?? 0);
    head.rotation.set((P.hx ?? 0) - (P.level ?? 0.7) * P.rx, P.hy ?? 0, -0.6 * P.rz); // 몸이 기울어도 고개는 되도록 바로
    for (const m of irises) m.visible = P.blink >= 0.5;
    const claw = P.claw ?? 0;
    for (const { g, foot } of legs) { g.rotation.x = lerp(1.62, -1.1, claw); g.position.y = lerp(-0.0085, -0.0125, claw); foot.rotation.x = lerp(1.1, -0.1, claw); foot.scale.z = lerp(0.7, 1, claw); } // + 는 뒤로
  };
  return Object.assign(C.api, {
    // 기울기: b 옆(+ 왼쪽으로 도는 만큼) · p 앞뒤(+ 아래로) · y 고개 · r 날갯짓 빠르기
    tilt(b, p, y = 0, r = 1) { bank = b; pitch = p; look = y; rate = r; },
  });
}
