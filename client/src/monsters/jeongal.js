// 컴퍼스 전갈: 모래바람 사막 어귀(Lv41~)의 전갈. 꼬리 끝이 컴퍼스(학용품)다 — 은빛 손잡이에서 바늘 다리와 노란 연필 다리가 벌어진다
// 납작한 호박빛 등딱지 다섯 마디 · 큰 집게 둘 · 다리 여섯. 걸을 때 사각사각
// 특기: 꼬리를 앞으로 가져와 컴퍼스를 빙글 돌려 봄 · 공격: 꼬리 바늘로 머리 너머 콕 (0.47초에 닿음)
// 스킬: 바늘을 제 옆에 꽂고 몸을 한 바퀴 돌려 큰 동그라미를 그음 (1.2초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, lerp } from './forestkit.js';

export const JEONGAL_MOTIONS = {
  walk: { label: '걷기 (사각사각)', loop: true },
  draw: { label: '컴퍼스 빙글', dur: 2.8 },
  attack: { label: '공격 (바늘 콕)', dur: 1.4 },
  skill: { label: '스킬 (동그라미 긋기)', dur: 2.2 }, // 닿는 순간 1.2초: 둘레 띠
};

const TOP = 0.13;
// 꼬리 마디: 밑동에서 위로 말려 올라가 머리 위에서 앞을 본다 (마디마다 앞으로 굽는 각)
const TAIL = [-0.62, 0.5, 0.52, 0.5, 0.42];
const REACH = [1.17, -0.1, -0.12, -0.1, 0.23]; // 앞으로 콕 뻗을 때 더하는 각: 머리를 타고 넘어 집게 앞 바닥에 컴퍼스 끝이 닿는다
const SEG_L = 0.027;

export function createJeongal({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '컴퍼스 전갈', motions: JEONGAL_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0014 });
  const { core, add, mat, hooks } = C;
  const SHELL = mat('#cf7a34', 0.5), DARK = mat('#8a4a22', 0.6), BELLY = mat('#f0b878', 0.7), CLAW = mat('#b85f28', 0.45);
  const STEEL = mat('#cfd5de', 0.25), WOOD = mat('#ffd04a', 0.6), CONE = mat('#f3d9a8', 0.8), LEAD = mat('#3a3a42', 0.5), RED = mat('#e0574a', 0.6);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 등딱지: 앞에서 뒤로 다섯 마디가 조금씩 포개짐
  [[0.026, 0.0335, 0.0165, 0.0225], [0.006, 0.034, 0.0175, 0.017], [-0.011, 0.0315, 0.0165, 0.0155], [-0.026, 0.0265, 0.0145, 0.0145], [-0.039, 0.0195, 0.0125, 0.013]].forEach(([z, w, h, d], i) => {
    const m = add(sph(1, 24, 14).scale(w, h, d), i % 2 ? DARK : SHELL, core, '등딱지');
    m.position.set(0, 0.024, z);
  });
  const under = add(sph(1, 20, 10).scale(0.027, 0.009, 0.045), BELLY, core, '배', 0.0014);
  under.position.set(0, 0.0125, -0.006);

  // 머리: 앞마디 위에 얹힌 둥근 얼굴
  const head = new THREE.Group();
  head.position.set(0, 0.034, 0.036);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0255, 0.0205, 0.0195] };
  add(sph(1, 26, 18).scale(...HEAD.r), SHELL, head, '머리');
  C.makeFace(HEAD, { eye: 0.021, gap: 0.0125, y: 0.004, mouthY: -0.008, mouthW: 0.0105, blush: [0.0175, -0.003, 0.0095] });

  // 집게 둘: 팔 두 마디 + 벌어지는 집게
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group();
    sh.position.set(s * 0.0255, 0.022, 0.03);
    sh.rotation.y = s * 0.75;
    core.add(sh);
    add(new THREE.CapsuleGeometry(0.0062, 0.016, 4, 10).rotateX(PI / 2).translate(0, 0, 0.012), DARK, sh, '팔');
    const el = new THREE.Group();
    el.position.set(0, 0, 0.026);
    el.rotation.y = -s * 0.95;
    sh.add(el);
    const palm = add(sph(1, 20, 14).scale(0.0145, 0.0115, 0.0175), CLAW, el, '집게');
    palm.position.z = 0.012;
    const tip = (side, len) => { // 안쪽으로 휜 집게 끝
      const g = new THREE.ConeGeometry(0.0072, len, 12).rotateX(PI / 2).translate(0, 0, len / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - side * 9 * p.getZ(i) ** 2);
      g.computeVertexNormals();
      return g;
    };
    const fixed = add(tip(s, 0.024), CLAW, el, '집게 끝');
    fixed.position.set(s * 0.0078, 0, 0.022);
    const jaw = new THREE.Group();
    jaw.position.set(-s * 0.0072, 0, 0.021);
    el.add(jaw);
    add(tip(-s, 0.021), CLAW, jaw, '집게 끝');
    return { sh, el, jaw, s };
  });

  // 다리 여섯: 옆으로 나와 무릎에서 꺾여 땅을 짚음
  const legs = [];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.024, 0.02, 0.01 - k * 0.018);
    hip.rotation.y = s * (PI / 2 - 0.45 + k * 0.45);
    core.add(hip);
    const th = new THREE.Group();
    th.rotation.x = -0.5;
    hip.add(th);
    add(new THREE.CylinderGeometry(0.003, 0.0038, 0.024, 8).rotateX(PI / 2).translate(0, 0, 0.012), DARK, th, '다리', 0.0014);
    const kn = new THREE.Group();
    kn.position.z = 0.024;
    th.add(kn);
    const kneeY = 0.02 + Math.sin(0.5) * 0.024, L = 0.04, a = Math.asin(kneeY / L) + 0.5;
    kn.rotation.x = a;
    add(sph(0.004, 10, 8), SHELL, kn, '무릎', 0.0012);
    add(new THREE.CylinderGeometry(0.0014, 0.003, L, 8).rotateX(PI / 2).translate(0, 0, L / 2), DARK, kn, '다리', 0.0014);
    legs.push({ hip, th, kn, s, k, base: hip.rotation.y, a });
  }

  // 꼬리: 마디 다섯 → 끝에 컴퍼스
  const joints = [];
  let up = core;
  TAIL.forEach((a, i) => {
    const j = new THREE.Group();
    j.position.set(0, i ? SEG_L : 0.03, i ? 0 : -0.046);
    up.add(j);
    const r = 0.0125 - i * 0.0011;
    const m = add(sph(1, 18, 12).scale(r, SEG_L * 0.62, r), i % 2 ? DARK : SHELL, j, '꼬리');
    m.position.y = SEG_L / 2;
    joints.push({ j, a });
    up = j;
  });
  // 컴퍼스: 손잡이 꼭지 · 둥근 이음쇠 · 벌어지는 두 다리 (바늘은 앞 · 연필은 뒤)
  const comp = new THREE.Group();
  comp.position.y = SEG_L + 0.002;
  up.add(comp);
  add(sph(0.0105, 18, 12), STEEL, comp, '이음쇠');
  add(new THREE.CylinderGeometry(0.0115, 0.0115, 0.006, 20).rotateZ(PI / 2), RED, comp, '이음쇠 나사', 0.0014);
  const leg = (parts) => { const g = new THREE.Group(); comp.add(g); for (const [geo, m, nm, o] of parts) add(geo, m, g, nm, o); return g; };
  const needle = leg([
    [new THREE.CylinderGeometry(0.0048, 0.0036, 0.028, 10).translate(0, 0.016, 0), STEEL, '바늘 다리'],
    [new THREE.ConeGeometry(0.003, 0.02, 10).translate(0, 0.039, 0), STEEL, '바늘', 0.0012],
  ]);
  const pencil = leg([
    [new THREE.CylinderGeometry(0.0062, 0.0062, 0.026, 6).translate(0, 0.016, 0), WOOD, '연필 다리'],
    [new THREE.CylinderGeometry(0.0026, 0.0062, 0.01, 6).translate(0, 0.034, 0), CONE, '깎은 자리'],
    [new THREE.ConeGeometry(0.0026, 0.006, 8).translate(0, 0.042, 0), LEAD, '심', 0.001],
  ]);

  // 바닥에 그은 동그라미 (특기·스킬 때만): 그린 만큼만 보이게 부채꼴로 열리는 띠
  const RING_N = 64;
  const ringGeo = new THREE.RingGeometry(0.965, 1, RING_N, 1).rotateX(-PI / 2);
  const ring = add(ringGeo, new THREE.MeshBasicMaterial({ color: '#4a4650', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }), core, '그은 선', 0);
  ring.castShadow = false;
  ring.visible = false;

  hooks.lie = 0.05;
  hooks.back = 0.035;
  hooks.topY = 0.14;
  hooks.bangX = 0;
  hooks.sweatAt = [0.024, 0.05, 0.045];
  hooks.dust = 'sand';
  hooks.breath = 2.6;
  const bit = new THREE.IcosahedronGeometry(0.0055, 0), leadBit = new THREE.IcosahedronGeometry(0.0032, 0), pecked = new THREE.Object3D(); // 연필심 가루 · 침이 찍는 자리
  pecked.position.set(0, 0.01, 0.062);
  core.add(pecked);
  hooks.hitFx = () => C.chips(bit, [SHELL, DARK], core, 0.03, 5);
  hooks.dieFx = () => C.chips(bit, [SHELL, DARK, WOOD, STEEL], core, 0.03, 8);

  // P 에 더하는 것: step 걸음 · tail 꼬리 뻗기 (1 앞으로 콕 · -1 뒤로 젖힘) · side 꼬리 옆으로 · open 컴퍼스 벌리기 · spin 컴퍼스 돌리기 · claw 집게 벌리기 · up 팔 들기 · line 그은 만큼(0~1) · lineR 반지름 · fade 선 옅어짐
  let ph = 0;
  const G = C.walker(0.055);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { step: ph, gait: 0, hx: 0, tail: 0.05 * Math.sin(t * 1.8), side: 0.1 * Math.sin(t * 1.3), open: 0.24, spin: 0, claw: 0.42, up: 0, line: 0, lineR: 0.05, fade: 0 });
    if (state === 'idle') { // 집게를 번갈아 딸깍
      const c = t % 3;
      P.claw = 0.42 - 0.42 * Math.sin(PI * seg(c, 0.4, 0.62)) - 0.42 * Math.sin(PI * seg(c, 0.7, 0.92));
      return false;
    }
    if (state === 'walk') {
      ph += dt * 4.2 * G.rate;
      P.step = ph;
      P.gait = G.amp;
      P.y = Math.abs(Math.sin(P.step * PI)) * 0.0015;
      P.rz = Math.sin(P.step * PI) * 0.02;
      return true;
    }
    if (state === 'draw') { // 꼬리를 앞으로 내려 벌리고 컴퍼스를 빙글 → 흐뭇
      const d = smooth(seg(u, 0.1, 0.6)) * (1 - smooth(seg(u, 2.0, 2.4)));
      P.tail = 0.95 * d;
      P.open = 0.24 + 0.2 * d;
      P.spin = PI * 2 * smooth(seg(u, 0.7, 1.8));
      P.up = -0.1 * d;
      P.hx = 0.15 * d;
      if (u > 1.95) { P.eyes = 'happy'; P.mouth = 'cat'; P.claw = 0.3 + 0.25 * Math.sin(u * 14); }
      return true;
    }
    if (state === 'attack') { // 꼬리를 뒤로 젖혔다가 머리 너머 콕 (0.47초)
      const wind = smooth(seg(u, 0, 0.3)) * (1 - seg(u, 0.3, 0.44)), hit = smooth(seg(u, 0.32, 0.47)) * (1 - smooth(seg(u, 0.7, 1.1)));
      P.tail = -0.4 * wind + 0.88 * hit;
      P.open = 0.24 - 0.2 * hit;
      P.z = 0.018 * hit;
      P.rx = -0.08 * wind + 0.12 * hit;
      P.up = 0.25 * wind;
      P.claw = 0.42 + 0.35 * wind;
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      if (once('hit', 0.47)) { C.chips(leadBit, [LEAD], pecked, 0, 5, 0.16, false); C.dust(pecked, 0, 3, { size: 0.32, spread: 0.012 }); } // 콕 찍힌 자리에서 연필심 가루가 튐
      return true;
    }
    if (state === 'skill') { // 꼬리를 번쩍 들어 겨눔 (부들부들) → 바늘을 바닥에 콱 → 몸이 한 바퀴 핑 돌며 둘레에 선이 그어짐 (1.2초에 다 돎)
      const HIT = 1.2;
      const aim = smooth(seg(u, 0.05, 0.4)), stab = smooth(seg(u, 0.55, 0.72)), end = 1 - smooth(seg(u, HIT + 0.35, HIT + 0.75));
      P.tail = (-0.35 * aim * (1 - stab) + 0.9 * stab) * end; // 바늘 끝이 앞쪽 바닥에 닿게 뻗는다
      P.side = 0.3 * stab * end;
      P.open = 0.24 + 0.55 * stab * end;
      const sp = smooth(seg(u, 0.72, HIT));
      P.ry = sp < 1 ? PI * 2 * sp : 0;
      P.rz = Math.sin(u * 46) * 0.03 * aim * (u < 0.55 ? 1 : 0);
      P.up = 0.25 * aim * end;
      P.claw = 0.42 + 0.35 * aim * end;
      P.line = seg(u, 0.72, HIT);
      P.lineR = 0.49; // 게임에서 바깥 반지름 3m (shared/monskill.js jeongal.r ÷ 배율 5.1 × 크기 1.2)
      P.fade = 1 - smooth(seg(u, HIT + 0.2, HIT + 0.7));
      if (once('pin', 0.68)) C.dust(core, 0.004, 6, { size: 0.55, spread: 0.05 });
      P.eyes = u < HIT + 0.35 ? 'angry' : 'happy';
      P.mouth = u < HIT + 0.35 ? 'grit' : 'cat';
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.up = 0.25; P.claw = 0.75; P.tail = -0.15; }
    return false;
  };
  hooks.apply = (P) => {
    joints.forEach(({ j, a }, i) => {
      const f = P.tail; // + 앞으로 뻗기 · - 뒤로 젖혀 펴기 · 쓰러지면 축 늘어짐
      j.rotation.x = lerp(a + (f > 0 ? REACH[i] : i < 2 ? 0.42 : 0.24) * f, i ? 0.1 : -1.5, P.limp);
      j.rotation.z = i < 2 ? -0.55 * P.side : 0;
    });
    comp.rotation.set(0.15 + 0.25 * Math.max(0, P.tail), P.spin, 0);
    needle.rotation.x = P.open;
    pencil.rotation.x = -P.open;
    head.rotation.x = P.hx ?? 0;
    for (const { sh, el, jaw, s } of arms) {
      sh.rotation.set(-P.up + 0.3 * P.limp, s * (0.75 + 0.5 * Math.max(0, P.up)), 0, 'YXZ'); // 팔을 들면 바깥으로도 벌려 얼굴을 안 가림
      el.rotation.x = -0.35 * P.up;
      jaw.rotation.y = -s * P.claw; // 안쪽 집게가 벌어짐
    }
    for (const L of legs) {
      const ph = P.step * PI + ((L.k + (L.s > 0 ? 1 : 0)) % 2) * PI;
      const lift = Math.max(0, Math.sin(ph)) * P.gait;
      L.hip.rotation.y = L.base + L.s * 0.22 * Math.cos(ph) * P.gait;
      L.th.rotation.x = -0.5 - 0.3 * lift + 0.6 * P.limp;
      L.kn.rotation.x = L.a + 0.15 * lift + 0.8 * P.limp;
    }
    ring.visible = P.line > 0.01 && P.fade > 0.01;
    if (ring.visible) {
      ringGeo.setDrawRange(0, Math.max(1, Math.round(P.line * RING_N)) * 6);
      ring.scale.setScalar(P.lineR);
      ring.position.y = 0.004;
      ring.rotation.y = -P.ry; // 몸이 돌아도 선은 제자리
      ring.material.opacity = 0.75 * P.fade;
    }
  };
  return C.api;
}
