// 색종이 도마뱀: 모래바람 사막 붉은 바위 골짜기(Lv44~)의 도마뱀. 목도리가 주름 접은 색종이다 — 접으면 목에 두른 색종이 깃, 펴면 커다란 부채
// 두 발로 서서 종종종 뛴다. 특기: 목도리를 활짝 폈다 접으며 뽐내기 · 공격: 폴짝 물기 (0.47초에 닿음)
// 스킬: 목도리를 활짝 펴고 부르르 떨다가 불꽃을 뿜음 (0.9초에 닿음, monskill.js SKILL_HIT)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, lerp, outBack, taperTube } from './forestkit.js';

export const DOMABAEM_MOTIONS = {
  walk: { label: '걷기 (종종종)', loop: true },
  fan: { label: '목도리 뽐내기', dur: 2.6 },
  attack: { label: '공격 (폴짝 덥석)', dur: 1.4 },
  skill: { label: '스킬 (목도리 불꽃)', dur: 2.2 }, // 닿는 순간 0.9초: 앞 부채꼴로 불꽃
};
const TOP = 0.125, HIP = 0.03;
const PAPER = ['#e0402e', '#ee8412', '#eebf12', '#3fa535', '#2380cc', '#8a4fcf']; // 색종이 여섯 색

export function createDomabaem({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '색종이 도마뱀', motions: DOMABAEM_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0022 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, vertexColors: true });
  const FRILL = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const SKIN = mat('#dd9550', 0.7), DARK = mat('#a8602c', 0.75), CREAM = mat('#ffe9c4', 0.8), FIRE = mat('#ff9a3c', 0.5), FIRE2 = mat('#ffd75a', 0.5);
  const cS = new THREE.Color('#dd9550'), cD = new THREE.Color('#a8602c'), cC = new THREE.Color('#ffe9c4');
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  // 몸통: 서 있는 콩 모양, 앞은 크림빛 배 · 등은 갈색 줄무늬
  add(paint(sph(1, 26, 20).scale(0.0225, 0.0285, 0.0225), (c, x, y, z) => c.copy(cS).lerp(cC, ss(z, 0.004, 0.012)).lerp(cD, z < -0.006 && Math.sin(y * 420) > 0.35 ? 0.7 : 0)).rotateX(0.22).translate(0, 0.048, -0.002), PAINT, core, '몸');
  // 다리 둘: 통통한 허벅지 + 앞으로 긴 발
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0165, HIP, -0.002);
    core.add(g);
    add(sph(1, 18, 12).scale(0.0098, 0.013, 0.0125), SKIN, g, '허벅지');
    add(new THREE.CapsuleGeometry(0.0046, 0.01, 4, 10).translate(0, -0.016, -0.002), SKIN, g, '다리');
    const foot = add(sph(1, 16, 10).scale(0.0078, 0.0046, 0.0145).translate(0, 0, 0.0055), DARK, g, '발');
    foot.position.set(0, -0.0255, -0.001);
    return { g, foot, s };
  });
  // 팔 둘: 짧고 앞으로 모음
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0185, 0.058, 0.007);
    core.add(g);
    add(new THREE.CapsuleGeometry(0.0043, 0.013, 4, 10).translate(0, -0.0085, 0), SKIN, g, '팔');
    add(sph(0.0058, 14, 10), DARK, g, '손').position.y = -0.0175;
    return { g, s };
  });
  // 꼬리: 뒤로 길게 끌리다 끝이 살짝 들림
  const tail = new THREE.Group();
  tail.position.set(0, 0.034, -0.014);
  core.add(tail);
  add(taperTube([[0, 0.004, 0.006], [0, -0.008, -0.018], [0, -0.019, -0.042], [0, -0.022, -0.068], [0, -0.012, -0.09]], (t) => lerp(0.0142, 0.0022, t ** 0.85),
    (c, t) => c.copy(cS).lerp(cD, Math.sin(t * 34) > 0.25 ? 0.75 : 0), { n: 40, seg: 16, cap: true }), PAINT, tail, '꼬리');

  // 머리: 옆으로 넓은 머리 + 넓적한 주둥이
  const head = new THREE.Group();
  head.position.set(0, 0.084, 0.011);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.004, 0], r: [0.0285, 0.0235, 0.0255] };
  add(sph(1, 30, 22).scale(...HEAD.r).translate(...HEAD.c), SKIN, head, '머리');
  const MUZ = { parent: head, c: [0, -0.005, 0.0165], r: [0.0205, 0.0118, 0.0185] };
  add(paint(sph(1, 24, 16).scale(...MUZ.r), (c, x, y) => c.copy(cS).lerp(cC, 1 - ss(y, -0.003, 0.003))).translate(...MUZ.c), PAINT, head, '주둥이');
  C.makeFace(HEAD, { eye: 0.0235, gap: 0.0158, y: 0.0105, mouthShape: MUZ, mouthY: -0.0055, mouthW: 0.0145, blush: [0.0225, -0.001, 0.011] });
  for (const s of [-1, 1]) add(sph(0.0014, 8, 6), DARK, head, '콧구멍', 0).position.set(s * 0.0055, 0.0015, 0.0325);
  for (let i = 0; i < 3; i++) { const m = add(new THREE.ConeGeometry(0.0042 - i * 0.0005, 0.011 - i * 0.002, 8), DARK, head, '볏', 0.0014); m.position.set(0, 0.0285 - i * 0.004, -0.002 - i * 0.0095); m.rotation.x = -0.35 - i * 0.4; }
  const mouthAt = new THREE.Object3D();
  mouthAt.position.set(0, -0.006, 0.037);
  head.add(mouthAt);

  // 목도리: 주름 접은 색종이 (정수리 쪽만 조금 트임). 모양은 하나이고 앞뒤·너비 배율로 접고 편다
  const frill = new THREE.Group();
  frill.position.set(0, 0.0765, 0.004);
  core.add(frill);
  {
    const N = 36, R0 = 0.014, R1 = 0.074, GAP = 0.6, pos = [], col = [], c = new THREE.Color(), w = new THREE.Color('#ffffff');
    const TH = 0.0011; // 종이 두께의 반: 얇은 상자처럼 앞뒤를 막아야 외곽선이 둘레에 고르게 둘린다
    const at = (i, k, d = 0) => { const a = GAP / 2 + (i / N) * (PI * 2 - GAP), r = lerp(R0, R1 * (i % 2 ? 1 : 0.95), k), z = -0.05 * k + (i % 2 ? 0.0062 : -0.0062) * k + d; return [Math.sin(a) * r, Math.cos(a) * r, z]; };
    for (let i = 0; i < N; i++) {
      c.set(PAPER[(i >> 1) % 6]).lerp(w, i % 2 ? 0.16 : 0);
      const face = (...qs) => { for (const q of qs) { pos.push(...q); col.push(c.r, c.g, c.b); } };
      for (const [a, b] of [[0, 0.5], [0.5, 1]]) {
        face(at(i, a, -TH), at(i, b, -TH), at(i + 1, a, -TH), at(i + 1, a, -TH), at(i, b, -TH), at(i + 1, b, -TH)); // 뒷면
        face(at(i, a, TH), at(i + 1, a, TH), at(i, b, TH), at(i + 1, a, TH), at(i + 1, b, TH), at(i, b, TH)); // 앞면
      }
      face(at(i, 1, -TH), at(i, 1, TH), at(i + 1, 1, -TH), at(i, 1, TH), at(i + 1, 1, TH), at(i + 1, 1, -TH)); // 둘레
      if (i === 0) face(at(0, 0, -TH), at(0, 0, TH), at(0, 1, -TH), at(0, 0, TH), at(0, 1, TH), at(0, 1, -TH)); // 트인 두 끝
      if (i === N - 1) face(at(N, 0, -TH), at(N, 1, -TH), at(N, 0, TH), at(N, 0, TH), at(N, 1, -TH), at(N, 1, TH));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    add(g, FRILL, frill, '색종이 목도리', 0.0024);
  }

  hooks.lie = 0.028;
  hooks.back = 0.036;
  hooks.topY = 0.14;
  hooks.bangX = 0;
  hooks.angerX = -0.05;
  hooks.sweatAt = [0.03, 0.1, 0.03];
  hooks.dust = 'red';
  hooks.breath = 3;
  const bit = new THREE.BoxGeometry(0.009, 0.0012, 0.009), SCRAPS = PAPER.map((c) => mat(c, 0.9)), flame = sph(0.0075, 10, 8);
  hooks.hitFx = () => C.chips(bit, SCRAPS, core, 0.06, 5);
  hooks.dieFx = () => C.chips(bit, SCRAPS, core, 0.06, 10);
  const spit = (n) => { // 입에서 앞으로 퍼지는 불꽃 (넓은 부채꼴은 monskill.js 가 바닥에)
    const f = C.forward();
    for (let i = 0; i < n; i++) { const a = (Math.random() - 0.5) * 1.1, s = Math.sin(a), c = Math.cos(a), v = 0.3 + Math.random() * 0.25; C.drift(flame, i % 2 ? FIRE : FIRE2, C.at(mouthAt, 0, 0, 0), { life: 0.45, size: 0.8 + Math.random() * 0.7, v: new THREE.Vector3((f.x * c + f.z * s) * v, -0.02 + Math.random() * 0.06, (f.z * c - f.x * s) * v) }); }
  };

  // P 에 더하는 것: open 목도리 펴기 (0 접음 ~ 1 활짝) · hx·hy 머리 · tw 꼬리 흔들기 · tx 꼬리 들기 · step·gait 걸음 · arm 팔 벌리기 · lean 다리 앞뒤로 짚기
  let ph = 0;
  const G = C.walker(0.3);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { open: 0.03 + 0.03 * Math.sin(t * 2.2), hx: 0, hy: 0, tw: 0.16 * Math.sin(t * 1.9), tx: 0, step: ph, gait: 0, arm: 0 });
    if (state === 'idle') { const c = t % 4.6; P.hy = 0.5 * Math.sin(PI * 2 * seg(c, 1.6, 3.6)); P.open += 0.16 * Math.sin(PI * seg(c, 0.4, 1.0)); return false; }
    if (state === 'walk') { // 두 발로 종종종, 팔을 덜렁덜렁
      ph += dt * 3.4 * G.rate;
      P.gait = G.amp; P.y = Math.abs(Math.sin(ph * PI * 2)) * 0.004; P.rz = Math.sin(ph * PI * 2) * 0.05; P.rx = 0.12; P.hx = -0.08; P.arm = 0.35; P.tx = 0.18;
      P.tw = -Math.sin(ph * PI * 2) * 0.22; P.open = 0.08;
      return true;
    }
    if (state === 'fan') { // 활짝! → 좌우로 뽐냄 → 접음
      const o = outBack(seg(u, 0.25, 0.55)) * (1 - smooth(seg(u, 1.95, 2.3)));
      P.open = Math.max(0.03, o); P.hy = 0.5 * Math.sin(PI * 2 * seg(u, 0.7, 1.9)); P.arm = 0.7 * o; P.rx = -0.1 * o; P.hx = -0.1 * o;
      P.sy *= 1 - 0.1 * Math.sin(PI * seg(u, 0, 0.3));
      if (u > 0.4) { P.eyes = 'happy'; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'attack') { // 웅크림 → 폴짝 뛰어 덥석 (0.47초) → 물러남
      const low = smooth(seg(u, 0, 0.24)) * (1 - seg(u, 0.24, 0.32)), j = seg(u, 0.24, 0.47), back = smooth(seg(u, 0.62, 1.1));
      P.sy *= (1 - 0.18 * low) * (1 - 0.12 * bounce(u - 0.47, 8, 24));
      P.y = Math.sin(j * PI) * 0.028; P.z = 0.05 * smooth(j) * (1 - back);
      P.rx = -0.18 * low + 0.34 * smooth(j) * (1 - back); P.hx = -0.2 * Math.sin(j * PI);
      P.open = 0.05 + 0.5 * Math.sin(PI * seg(u, 0.2, 0.9)); P.arm = 0.9 * Math.sin(PI * seg(u, 0.15, 0.8)); P.tx = 0.4 * smooth(j) * (1 - back) - 0.25 * low; // tx 는 - 가 위: 몸을 젖혀도 꼬리가 땅에 안 박히게
      P.eyes = 'angry'; P.mouth = u > 0.28 && u < 0.46 ? 'wide' : 'grit';
      if (once('hit', 0.47)) { C.dust(core, 0.004, 5, { size: 0.42, spread: 0.035 }); C.chips(bit, SCRAPS, core, 0.07, 3, 0.2); } // 내려앉는 바람에 색종이 몇 장이 팔랑
      return true;
    }
    if (state === 'skill') { // 목도리를 확 폄 (이것이 신호) → 몸을 젖혀 숨을 들이켬, 부르르 → 0.9초에 화르륵 → 접음
      const HIT = 0.9, end = 1 - smooth(seg(u, 1.65, 2.05));
      const o = outBack(seg(u, 0.08, 0.32)), draw = smooth(seg(u, 0.3, 0.7)) * (1 - seg(u, HIT - 0.12, HIT)), blow = smooth(seg(u, HIT - 0.1, HIT)) * (1 - smooth(seg(u, 1.45, 1.75)));
      P.open = Math.max(0.03, (o + 0.06 * Math.sin(u * 48) * draw + 0.08 * blow) * end);
      P.rx = -0.24 * draw + 0.2 * blow; P.hx = -0.22 * draw + 0.05 * blow; P.sxz *= 1 + 0.07 * draw; P.arm = 0.8 * o * end;
      P.tx = -0.32 * draw; P.red = 0.35 * draw; P.z = -0.01 * draw + 0.012 * blow; P.x = Math.sin(u * 60) * 0.0012 * blow;
      P.eyes = u < 1.6 ? 'angry' : 'happy'; P.mouth = blow > 0.2 ? 'wide' : draw > 0.2 ? 'grit' : 'cat';
      for (const [i, at] of [0.9, 1.0, 1.1, 1.2, 1.3].entries()) if (once(`f${i}`, at)) spit(6);
      return true;
    }
    if (state === 'notice') P.open = 0.85 * Math.sin(PI * seg(u, 0.12, 1.1)) ** 0.6;
    if (state === 'angry') { P.open = smooth(seg(u, 0.1, 0.25)) * (1 - smooth(seg(u, 0.85, 1.05))); P.arm = P.open; }
    if (state === 'hit') P.open = 0.5 * (1 - seg(u, 0, 0.6));
    return false;
  };
  hooks.apply = (P) => {
    const o = Math.max(0.02, P.open) * (1 - 0.7 * P.limp);
    head.rotation.set(P.hx, P.hy, 0);
    frill.scale.set(lerp(0.42, 1, o), lerp(0.42, 1, o), lerp(1.0, 0.2, Math.min(1, o)));
    frill.rotation.set(P.hx * 0.6 + lerp(0.25, 0, Math.min(1, o)), P.hy * 0.5, 0);
    tail.rotation.set(-P.tx + 0.15 * P.limp, P.tw, 0);
    for (const { g, s } of arms) g.rotation.set(-0.75 - 0.5 * P.arm, 0, s * (0.15 + 0.85 * P.arm));
    for (const { g, foot, s } of legs) {
      const p = (P.step + (s > 0 ? 0.5 : 0)) * PI * 2, a = Math.sin(p) * 0.6 * P.gait;
      g.rotation.x = a - P.rx * 0.8;
      g.position.y = HIP + 0.006 * Math.max(0, -Math.cos(p)) * P.gait;
      foot.rotation.x = -a * 0.7;
    }
  };
  return C.api;
}
