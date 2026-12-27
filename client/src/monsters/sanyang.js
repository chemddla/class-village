// 각도기 산양: 모래바람 사막 붉은 바위 골짜기 끝(Lv47~)의 산양. 뒤로 둥글게 휜 두 뿔이 눈금 새긴 각도기다
// 뽀얀 털에 긴 턱수염, 검은 발굽. 특기: 풀을 우물우물하며 고개를 갸웃 (각도 재기) · 공격: 고개 숙여 쿵 (0.47초에 닿음)
// 스킬: 발로 땅을 긁다가 바닥에 뜬 각도(30·60·90°)만큼 뿔로 휩쓸며 들이받음 (1.1초에 닿음, 넓이는 monskill.js)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, bounce, lerp, taperTube, furGeo } from './forestkit.js';

export const SANYANG_MOTIONS = {
  walk: { label: '걷기 (또각또각)', loop: true },
  chew: { label: '우물우물 · 갸웃', dur: 2.8 },
  attack: { label: '공격 (뿔 쿵)', dur: 1.4 },
  skill: { label: '스킬 (각도 재기)', dur: 2.2 }, // 닿는 순간 1.1초
};
const TOP = 0.15, HIP = 0.036;

export function createSanyang({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '각도기 산양', motions: SANYANG_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0016 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, vertexColors: true });
  const WOOL = mat('#efe2cc', 0.95), TAN = mat('#c79a68', 0.9), HOOF = mat('#4a3a32', 0.6), HORN = mat('#f3c94e', 0.35), INKM = mat('#4a3626', 0.8), NOSE = mat('#8a5a4a', 0.5), INNER = mat('#f2b7a4', 0.9);
  const cW = new THREE.Color('#efe2cc'), cT = new THREE.Color('#c79a68'), cL = new THREE.Color('#fff8ea');
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 몸통: 두툼한 통, 등줄기는 갈색 · 아래로 늘어진 털
  add(paint(sph(1, 30, 20).scale(0.0285, 0.0275, 0.042), (c, x, y) => c.copy(cW).lerp(cT, 0.75 * ss(y, 0.017, 0.0235)).lerp(cL, 1 - ss(y, -0.02, -0.006))).translate(0, 0.057, -0.009), PAINT, core, '몸');
  // 배 털: 앞뒷다리 사이에만 물방울꼴로 늘어짐 (다리를 덮으면 치마처럼 보인다)
  { const lock = [[0.0001, -0.0155], [0.0028, -0.0105], [0.0058, -0.004], [0.0068, 0.002], [0.0045, 0.0075], [0.0001, 0.009]].map(([r, y]) => new THREE.Vector2(r, y));
    const parts = []; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) parts.push(new THREE.LatheGeometry(lock, 12).translate(0, k === 1 ? -0.0015 : 0, 0).rotateZ(s * 0.16).translate(s * 0.0135, 0.0355, 0.001 - k * 0.0095)); add(mergeGeometries(parts), WOOL, core, '늘어진 털', 0.0014); }
  // 다리 넷
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0155, HIP, f > 0 ? 0.0135 : -0.0315);
    core.add(g);
    add(new THREE.CapsuleGeometry(f > 0 ? 0.0074 : 0.0088, 0.01, 4, 10).translate(0, -0.006, 0), WOOL, g, '다리');
    const knee = new THREE.Group();
    knee.position.y = -0.016;
    g.add(knee);
    add(new THREE.CylinderGeometry(0.0056, 0.0052, 0.013, 12).translate(0, -0.006, 0), WOOL, knee, '아랫다리');
    const hoof = add(new THREE.CylinderGeometry(0.006, 0.0075, 0.0085, 14), HOOF, knee, '발굽', 0.0014);
    hoof.position.y = -0.0156;
    return { g, knee, hoof, front: f > 0, diag: (s > 0) === (f > 0) ? 0 : 1 };
  });
  const tail = new THREE.Group();
  tail.position.set(0, 0.069, -0.047);
  core.add(tail);
  add(sph(1, 12, 9).scale(0.0065, 0.0055, 0.0125).translate(0, 0.002, -0.006), WOOL, tail, '꼬리', 0.0016);

  // 목 + 머리: 긴 얼굴 · 옆으로 처진 귀 · 턱수염
  add(paint(taperTube([[0, 0.066, 0.012], [0, 0.08, 0.026], [0, 0.094, 0.034]], (t) => lerp(0.0205, 0.0165, t), (c) => c.copy(cW), { n: 12 }), (c) => c.copy(cW)), PAINT, core, '목');
  const head = new THREE.Group();
  head.position.set(0, 0.0985, 0.038);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.003, 0], r: [0.0255, 0.0245, 0.0235] };
  add(paint(sph(1, 30, 22).scale(...HEAD.r), (c, x, y, z) => c.copy(cW).lerp(cT, 0.85 * Math.exp(-((x / 0.0065) ** 2)) * ss(y, 0.004, 0.012))).translate(...HEAD.c), PAINT, head, '머리');
  const MUZ = { parent: head, c: [0, -0.0095, 0.0155], r: [0.0148, 0.0112, 0.0165] };
  add(sph(1, 24, 16).scale(...MUZ.r).translate(...MUZ.c), mat('#fff8ea', 0.95), head, '주둥이');
  const nose = add(sph(1, 14, 10).scale(0.006, 0.0036, 0.003), NOSE, head, '코', 0);
  nose.position.set(0, -0.0045, 0.0312);
  C.makeFace(HEAD, { eye: 0.0225, gap: 0.0148, y: 0.0075, mouthShape: MUZ, mouthY: -0.0135, mouthW: 0.0105, blush: [0.0205, -0.002, 0.0105] });
  const beard = new THREE.Group();
  beard.position.set(0, -0.0185, 0.0165);
  head.add(beard);
  add(taperTube([[0, 0.003, 0], [0, -0.008, 0.0005], [0, -0.0165, 0.003], [0, -0.0225, 0.0075]], (t) => 0.0074 * (1 - t) ** 0.7 + 0.0007, (c) => c.copy(cL), { n: 14, seg: 10 }), PAINT, beard, '턱수염', 0.0016);
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0225, 0.0085, -0.004);
    g.rotation.y = s * 0.5; // 뒤로 살짝 젖혀 옆에서도 나뭇잎꼴로 보이게 (똑바로 옆이면 동그라미로 보인다)
    head.add(g);
    const leaf = sph(1, 20, 14), lp = leaf.attributes.position;
    for (let i = 0; i < lp.count; i++) { const k = 1 - 0.45 * ss(lp.getX(i) * s, -0.2, 1); lp.setY(i, lp.getY(i) * k); lp.setZ(i, lp.getZ(i) * k); } // 끝으로 갈수록 갸름하게
    leaf.computeVertexNormals();
    add(leaf.scale(0.0148, 0.0055, 0.0082).translate(s * 0.0115, 0, 0), WOOL, g, '귀', 0.0016);
    add(sph(1, 12, 8).scale(0.0095, 0.0028, 0.0045).translate(s * 0.0115, -0.0012, 0.0042), INNER, g, '귀속', 0);
    return { g, s };
  });

  // 각도기 뿔: 앞에서 솟아 뒤로 둥글게 넘어가는 반원 띠 (끝으로 갈수록 가늘게) · 밑변 막대와 가운데 점 · 10°마다 눈금
  const Rm = 0.0265, A1 = PI * 1.12; // 띠 가운데 반지름 · 끝 각
  const wd = (k) => lerp(0.0125, 0.0055, k ** 1.3), th = (k) => lerp(0.0092, 0.0042, k); // 띠 너비 · 두께
  const hornGeo = (() => {
    const N = 34, S = 14, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const k = i / N, a = k * A1, end = i === N ? 0.25 : 1;
      for (let j = 0; j <= S; j++) { // 모서리가 둥근 네모 단면
        const q = (j / S) * PI * 2, cq = Math.cos(q), sq = Math.sin(q), sg = (v) => Math.sign(v) * Math.abs(v) ** 0.5, r = Rm + sg(cq) * wd(k) / 2 * end;
        pos.push(sg(sq) * th(k) / 2 * end, Math.sin(a) * r, Math.cos(a) * r);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const q = i * (S + 1) + j; idx.push(q, q + 1, q + S + 1, q + 1, q + S + 2, q + S + 1); }
    const c0 = pos.length / 3; pos.push(0, 0, Rm);
    for (let j = 0; j < S; j++) idx.push(c0, j + 1, j);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();
  const barGeo = mergeGeometries([new THREE.CylinderGeometry(0.0023, 0.0023, Rm * 2, 10).rotateX(PI / 2), sph(0.0044, 12, 8)]);
  const tickGeo = (() => {
    const parts = [];
    for (let i = 1; i < 18; i++) {
      const a = (i / 18) * PI, k = a / A1, big = i % 3 === 0, len = wd(k) * (big ? 0.78 : 0.42);
      parts.push(new THREE.BoxGeometry(th(k) + 0.0014, len, big ? 0.0017 : 0.0012).translate(0, Rm + wd(k) / 2 - len / 2 - 0.0004, 0).rotateX(PI / 2 - a));
    }
    return mergeGeometries(parts);
  })();
  const horns = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0125, 0.0205, -0.0205);
    g.rotation.set(-0.22, s * 0.16, -s * 0.24);
    head.add(g);
    add(hornGeo, HORN, g, '각도기 뿔');
    add(barGeo, HORN, g, '각도기 밑변', 0.0014);
    add(tickGeo, INKM, g, '눈금', 0);
    return g;
  });

  hooks.lie = 0.032;
  hooks.back = 0.028;
  hooks.topY = 0.175;
  hooks.bangX = 0;
  hooks.angerX = -0.055;
  hooks.sweatAt = [0.03, 0.115, 0.05];
  hooks.dust = 'red';
  hooks.breath = 2.4;
  const tuft = furGeo(0.0088);
  hooks.hitFx = () => C.chips(tuft, [WOOL, TAN], core, 0.06, 5);
  hooks.dieFx = () => C.chips(tuft, [WOOL, TAN, HORN], core, 0.06, 8);

  // P 에 더하는 것: hx·hy·hz 머리 · step·gait 걸음 · fk·hk 앞·뒷다리 젖힘 · paw 오른 앞발로 긁기 · ear 귀 (들기 +) · beard 수염 흔들림
  let ph = 0;
  const G = C.walker(0.2);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hx: 0, hy: 0, hz: 0, step: ph, gait: 0, fk: 0, hk: 0, paw: 0, ear: 0.08 * Math.sin(t * 2.1), beard: 0.1 * Math.sin(t * 1.9), tw: 0.2 * Math.sin(t * 3) });
    if (state === 'idle') { const c = t % 4.8; P.ear += 0.5 * Math.sin(PI * seg(c, 0.8, 1.0)) + 0.5 * Math.sin(PI * seg(c, 1.05, 1.25)); P.hy = 0.4 * Math.sin(PI * 2 * seg(c, 2.2, 4.2)); return false; }
    if (state === 'walk') { ph += dt * 2.4 * G.rate; P.gait = G.amp; P.y = Math.abs(Math.sin(ph * PI * 2)) * 0.003; P.hx = Math.sin(ph * PI * 4) * 0.06; P.beard = 0.25 * Math.sin(ph * PI * 4); return true; }
    if (state === 'chew') { // 우물우물 → 고개를 이쪽저쪽 갸웃 (각도를 재듯 딱딱 멈춤)
      const a = smooth(seg(u, 1.1, 1.25)) - 2 * smooth(seg(u, 1.65, 1.82)) + smooth(seg(u, 2.25, 2.45));
      P.hz = 0.42 * a; P.beard = 0.3 * Math.sin(u * 15) * (u < 1.1 ? 1 : 0.3); P.hx = 0.05 * Math.sin(u * 15) * (u < 1.1 ? 1 : 0);
      P.mouth = u < 1.1 ? (Math.sin(u * 15) > 0 ? 'wavy' : 'cat') : 'smile'; if (u < 1.05) P.eyes = 'happy';
      return true;
    }
    if (state === 'attack') { // 고개를 젖혔다가 숙이며 쿵 (0.47초)
      const w = smooth(seg(u, 0, 0.26)) * (1 - seg(u, 0.28, 0.42)), h = smooth(seg(u, 0.28, 0.47)) * (1 - smooth(seg(u, 0.65, 1.1)));
      P.z = -0.018 * w + 0.052 * h; P.rx = -0.16 * w + 0.1 * h; P.hx = -0.3 * w + 0.95 * h; P.fk = -0.5 * w + 0.35 * h; P.hk = 0.3 * w - 0.35 * h; P.ear = -0.5 * (w + h);
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24); P.eyes = 'angry'; P.mouth = 'grit'; if (once('hit', 0.45)) C.dust(core, 0.004, 6, { size: 0.45, spread: 0.045 });
      return true;
    }
    if (state === 'skill') { // 고개를 숙이고 앞발로 땅을 벅벅벅 → 1.1초에 튀어 나가며 뿔을 좌우로 휩쓺 → 푸르르
      const HIT = 1.1, low = smooth(seg(u, 0.05, 0.3)) * (1 - smooth(seg(u, 1.55, 1.9))), go = smooth(seg(u, HIT - 0.12, HIT)) * (1 - smooth(seg(u, 1.5, 1.95)));
      P.hx = 0.75 * low + 0.15 * go; P.rx = 0.06 * low; P.paw = low * (u < HIT - 0.15 ? Math.max(0, Math.sin(seg(u, 0.25, HIT - 0.15) * PI * 6)) : 0);
      P.z = -0.02 * low * (1 - go) + 0.13 * go; P.y = 0.022 * Math.sin(PI * seg(u, HIT - 0.12, HIT + 0.06));
      P.ry = 0.75 * Math.sin(PI * 2 * seg(u, HIT - 0.06, HIT + 0.34)); P.ear = -0.6 * low; P.fk = -0.4 * go * (1 - seg(u, HIT, HIT + 0.2)); P.hk = 0.4 * go * (1 - seg(u, HIT, HIT + 0.2));
      for (const [i, at] of [0.32, 0.54, 0.76].entries()) if (once(`p${i}`, at)) C.dust(legs[1].hoof, 0, 4, { size: 0.42, spread: 0.012 });
      P.eyes = u < 1.6 ? 'angry' : 'happy'; P.mouth = u < 1.6 ? 'grit' : 'cat';
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.ear = state === 'angry' ? -0.6 : 0.7; if (state === 'angry') P.hx = 0.3; }
    return false;
  };
  hooks.apply = (P) => {
    head.rotation.set(P.hx - 0.4 * P.rx, P.hy, P.hz - 0.15 * P.limp);
    beard.rotation.set(-0.7 * P.hx, 0, P.beard);
    tail.rotation.set(0.35, P.tw, 0);
    for (const { g, s } of ears) g.rotation.z = s * (-0.35 + P.ear - 0.5 * P.limp);
    legs.forEach((L, i) => {
      const p = (P.step + L.diag * 0.5) * PI * 2, swing = Math.max(0, -Math.cos(p)), paw = i === 1 ? P.paw : 0;
      const a = Math.sin(p) * 0.45 * P.gait + (L.front ? P.fk : P.hk) - 0.55 * paw, fold = swing * 0.9 * P.gait + 0.7 * paw;
      L.g.rotation.x = a; L.knee.rotation.x = fold; L.hoof.rotation.x = -(a + fold) * 0.7 * (1 - P.limp);
      L.g.position.y = HIP + 0.004 * swing * P.gait + 0.003 * paw;
    });
  };
  return C.api;
}
