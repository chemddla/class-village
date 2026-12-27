// 나침반 소라게: 모래바람 사막 어귀, 묻힌 배 남쪽 빈터의 필드보스 (Lv42, shared/desert.js DESERT_CRAB · 싸움은 forestboss.js · 기믹은 bossgimmick.js)
// 모래에 묻힌 배에서 주운 놋쇠 나침반을 껍데기로 쓴다: 둥근 놋쇠 통 · 크림빛 눈금판 · 빨강/하양 바늘 · 유리 뚜껑 · 회중시계 고리 · 따개비
// 산호빛 게: 둥근 얼굴 · 오른쪽 집게가 훨씬 큼 · 다리 넷
// 껍데기 속(shell)에서는 나침반이 땅에 반듯이 놓여 바늘이 정말 그 방위를 가리킨다 (needle: 세상 방위). 금(cracks)은 유리에 간다
// 동작 이름·닿는 때(hit)는 forestboss.js 가 같은 표에서 읽는다
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, lerp, outBack } from './forestkit.js';

export const SORAGE_MOTIONS = {
  sleep: { label: '잠 (껍데기 속)', loop: true },
  wake: { label: '깨어남', dur: 1.8 },
  idle: { label: '대기', loop: true },
  walk: { label: '걷기 (사각사각)', loop: true },
  bite: { label: '집게 콱', dur: 1.2, hit: 0.5 },
  dash: { label: '껍데기 구르기', dur: 2.5, run: [1.0, 1.75] }, // run 동안 forestboss.js 가 앞으로 옮김
  splat: { label: '물거품 뿜기', dur: 1.7, hit: 0.8 },
  tide: { label: '나침반 파도', dur: 3.5, spin: 1.2, hit: 2.8 }, // spin 초 동안 바늘이 돌다 멈춤 → hit 에 그쪽 반원으로 파도
  howl: { label: '땃쥐 부르기', dur: 2.0, hit: 1.1 },
  phase: { label: '분노', dur: 1.6 },
  shell: { label: '껍데기 나침반 (기믹)', loop: true },
  burst: { label: '물 터뜨리기 (기믹 실패)', dur: 2.0, hit: 1.2 },
  down: { label: '뒤집혀 버둥 (무너짐)', loop: true },
};
const R = 0.078, H = 0.054; // 나침반 반지름 · 높이

export function createSorage({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '나침반 소라게', motions: SORAGE_MOTIONS, top: 0.12, fxParent, onDone, outlineScale, lift: 0.0014 });
  const { core, add, mat, hooks } = C;
  const CORAL = mat('#ea7f5e', 0.55), DEEP = mat('#c4583c', 0.6), BELLY = mat('#ffd9b8', 0.7), TIP = mat('#fff0dc', 0.6);
  const BRASS = mat('#d9a548', 0.3), GOLD = mat('#f4cf6a', 0.25), DIAL = mat('#fff6df', 0.8), INK = mat('#5a4632', 0.8), RED = mat('#e5484a', 0.45), WHITE = mat('#f4f6fa', 0.4), SHELLY = mat('#cfc7b4', 0.9);
  const GLASS = new THREE.MeshStandardMaterial({ color: '#dff4ff', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false });
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // ── 게 몸 (껍데기 속으로 쏙 들어갈 때 통째로 작아지며 뒤로) ──
  const crab = new THREE.Group();
  core.add(crab);
  add(sph(1, 28, 18).scale(0.046, 0.03, 0.04).translate(0, 0.04, 0.022), CORAL, crab, '몸');
  add(sph(1, 20, 12).scale(0.038, 0.017, 0.034).translate(0, 0.0255, 0.026), BELLY, crab, '배', 0);
  const head = new THREE.Group();
  head.position.set(0, 0.048, 0.042);
  crab.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0385, 0.0295, 0.027] };
  add(sph(1, 32, 22).scale(...HEAD.r), CORAL, head, '머리');
  C.makeFace(HEAD, { eye: 0.0275, gap: 0.0175, y: 0.0065, mouthY: -0.0105, mouthW: 0.017, blush: [0.0265, -0.004, 0.0135] });
  const feelers = [-1, 1].map((s) => { // 더듬이
    const g = new THREE.Group();
    g.position.set(s * 0.014, 0.025, 0.006);
    head.add(g);
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [s * 0.006, 0.02, 0.004], [s * 0.02, 0.036, 0.012], [s * 0.036, 0.034, 0.02]].map((v) => new THREE.Vector3(...v)));
    add(new THREE.TubeGeometry(curve, 16, 0.0019, 8), DEEP, g, '더듬이', 0.0012);
    add(sph(0.0036, 10, 8), TIP, g, '더듬이 끝', 0.001).position.copy(curve.getPoint(1));
    return { g, s };
  });
  // 집게: 오른쪽(+x)이 큼
  const arms = [-1, 1].map((s) => {
    const k = s > 0 ? 1.55 : 0.95;
    const sh = new THREE.Group();
    sh.position.set(s * 0.036, 0.034, 0.036);
    crab.add(sh);
    add(new THREE.CapsuleGeometry(0.0085, 0.014, 5, 12).rotateX(PI / 2).translate(0, 0, 0.013), DEEP, sh, '팔');
    const el = new THREE.Group();
    el.position.z = 0.028;
    el.scale.setScalar(k);
    sh.add(el);
    add(sph(1, 24, 16).scale(0.0165, 0.0145, 0.019).translate(0, 0, 0.012), CORAL, el, '집게');
    const claw = (side, len, r) => {
      const g = new THREE.ConeGeometry(r, len, 14).rotateX(PI / 2).translate(0, 0, len / 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - side * 8 * p.getZ(i) ** 2);
      g.computeVertexNormals();
      return g;
    };
    add(claw(s, 0.028, 0.0095), CORAL, el, '집게 끝').position.set(s * 0.0085, 0, 0.022);
    const jaw = new THREE.Group();
    jaw.position.set(-s * 0.0085, 0, 0.021);
    el.add(jaw);
    add(claw(-s, 0.0245, 0.008), DEEP, jaw, '집게 끝');
    return { sh, el, jaw, s };
  });
  // 다리 넷
  const legs = [];
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.036, 0.032, 0.022 - k * 0.024);
    const base = s * (PI / 2 - 0.2 + k * 0.5);
    crab.add(hip);
    const th = new THREE.Group();
    hip.add(th);
    add(new THREE.CapsuleGeometry(0.0062, 0.026, 4, 10).rotateX(PI / 2).translate(0, 0, 0.018), DEEP, th, '다리');
    const kn = new THREE.Group();
    kn.position.z = 0.034;
    th.add(kn);
    const y = 0.032 + Math.sin(0.4) * 0.034, L = 0.056, a = Math.asin(y / L) + 0.4;
    add(sph(0.0068, 12, 8), CORAL, kn, '무릎', 0.0014);
    add(new THREE.CylinderGeometry(0.0018, 0.0056, L, 10).rotateX(PI / 2).translate(0, 0, L / 2), CORAL, kn, '다리');
    legs.push({ hip, th, kn, s, k, base, a });
  }

  // ── 나침반 껍데기: shell(자리·기울기) > roll(굴러감) > lay(모로 섬) ──
  const shell = new THREE.Group(), roll = new THREE.Group(), lay = new THREE.Group();
  core.add(shell); shell.add(roll); roll.add(lay);
  const box = new THREE.Group(); // 가운데가 원점이 되게 내림
  box.position.y = -H / 2;
  lay.add(box);
  const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
  add(lathe([[0.0001, 0], [0.05, 0.0015], [0.066, 0.009], [R - 0.002, 0.024], [R, H - 0.008], [R - 0.003, H - 0.004]]), BRASS, box, '나침반 통');
  add(new THREE.TorusGeometry(R - 0.002, 0.0052, 10, 44).rotateX(PI / 2).translate(0, H - 0.004, 0), GOLD, box, '테');
  add(new THREE.TorusGeometry(R - 0.0015, 0.0026, 8, 44).rotateX(PI / 2).translate(0, 0.026, 0), GOLD, box, '띠', 0.001);
  add(new THREE.CylinderGeometry(R - 0.006, R - 0.006, 0.003, 40).translate(0, H - 0.006, 0), DIAL, box, '눈금판', 0);
  for (let i = 0; i < 16; i++) { // 눈금: 네 방위는 길고 굵게
    const big = i % 4 === 0, m = add(new THREE.BoxGeometry(big ? 0.0042 : 0.0022, 0.0008, big ? 0.013 : 0.007).translate(0, 0, R - 0.014), INK, box, '눈금', 0);
    m.position.y = H - 0.0039; m.rotation.y = (i / 16) * PI * 2; m.castShadow = false;
  }
  const needle = new THREE.Group(); // 바늘: 빨강이 앞(+z)
  needle.position.y = H + 0.0015;
  box.add(needle);
  const blade = (s) => new THREE.ConeGeometry(0.0095, 0.052, 4).scale(1, 1, 0.42).rotateX(s * PI / 2).translate(0, 0, s * 0.026);
  add(blade(1), RED, needle, '바늘', 0.0014);
  add(blade(-1), WHITE, needle, '바늘', 0.0014);
  add(sph(0.0062, 14, 10).scale(1, 0.7, 1), GOLD, needle, '바늘 축', 0.0012);
  const glass = add(new THREE.SphereGeometry(R * 1.35, 32, 8, 0, PI * 2, 0, Math.asin((R - 0.004) / (R * 1.35))).translate(0, H - 0.004 - Math.sqrt((R * 1.35) ** 2 - (R - 0.004) ** 2), 0), GLASS, box, '유리', 0);
  glass.renderOrder = 3; glass.castShadow = false;
  // 유리에 간 금 셋 (번개꼴 띠)
  const cracks = [0.5, 2.5, 4.4].map((a) => {
    const g = new THREE.Group();
    g.rotation.y = a; g.visible = false;
    box.add(g);
    let px = 0, pz = 0.012;
    [[0.006, 0.026], [-0.005, 0.038], [0.007, 0.052], [0.001, 0.07]].forEach(([x, z]) => {
      const len = Math.hypot(x - px, z - pz), m = add(new THREE.BoxGeometry(0.0034, 0.001, len + 0.002), INK, g, '금', 0);
      m.position.set((x + px) / 2, H + 0.017 - z * 0.16, (z + pz) / 2); m.rotation.y = Math.atan2(x - px, z - pz); m.castShadow = false;
      px = x; pz = z;
    });
    return g;
  });
  // 회중시계 고리 · 따개비 · 불가사리
  add(new THREE.CylinderGeometry(0.0065, 0.008, 0.014, 14).rotateX(-PI / 2).translate(0, H * 0.55, -R - 0.005), GOLD, box, '꼭지');
  add(new THREE.TorusGeometry(0.0125, 0.0032, 10, 24).translate(0, H * 0.55, 0).rotateY(PI / 2).translate(0, 0, -R - 0.022), GOLD, box, '고리');
  for (const [a, y, r] of [[2.2, 0.018, 0.0095], [2.45, 0.03, 0.007], [2.0, 0.034, 0.006], [-2.0, 0.02, 0.008]]) {
    const m = add(new THREE.CylinderGeometry(r * 0.45, r, r * 0.95, 9), SHELLY, box, '따개비', 0.0012);
    m.position.set(Math.sin(a) * (R - 0.003), y, Math.cos(a) * (R - 0.003)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0.1, Math.cos(a)).normalize());
  }

  hooks.lie = 0.078;
  hooks.back = 0.07;
  hooks.topY = 0.125;
  hooks.bangX = 0;
  hooks.markZ = 0.03;
  hooks.angerX = -0.05;
  hooks.sweatAt = [0.036, 0.08, 0.05];
  hooks.dust = 'sand';
  hooks.breath = 2.0;
  const bit = new THREE.IcosahedronGeometry(0.006, 0), bubble = sph(0.0065, 14, 10);
  const FOAM = mat('#bfe8ff', 0.2);
  hooks.hitFx = () => C.chips(bit, [CORAL, BRASS], core, 0.05, 5);
  hooks.dieFx = () => { C.chips(bit, [CORAL, BRASS, GOLD], core, 0.05, 10); };
  const foam = (n, up = 0.06) => { for (let i = 0; i < n; i++) C.drift(bubble, FOAM, C.at(head, (Math.random() - 0.5) * 0.04, 0, 0.03), { life: 1 + Math.random() * 0.6, size: 0.5 + Math.random() * 0.6, v: C.forward().multiplyScalar(up * (0.2 + 0.5 * Math.random())).add(new THREE.Vector3((Math.random() - 0.5) * 0.08, up * (0.35 + 0.75 * Math.random()), (Math.random() - 0.5) * 0.08)) }); };

  // P 에 더하는 것: hide 껍데기 속으로 (0 나옴 ~ 1 쏙) · step 걸음 · claw 집게 벌림 · up 팔 들기 · snap 큰 집게 뻗기 · hx·hy 머리 · edge 껍데기를 모로 세움 · rollA 굴러간 각 · kick 다리 버둥 · hop 껍데기 들썩 · spin 바늘이 도는 빠르기
  let gait = 1; // 실제 걷는 빠르기에 맞춤 (setSpeed)
  let ph = 0;
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hide: 0, step: ph, gait: 0, claw: 0.35, up: 0, snap: 0, hx: 0, hy: 0, edge: 0, rollA: 0, kick: 0, hop: 0, spin: 0, wag: 0.12 * Math.sin(t * 2.1) });
    if (state === 'idle') { const c = t % 3.4; P.claw = 0.35 - 0.35 * Math.sin(PI * seg(c, 0.5, 0.7)) - 0.35 * Math.sin(PI * seg(c, 0.8, 1.0)); P.hy = 0.25 * Math.sin(PI * 2 * seg(c, 1.4, 3.0)); return false; }
    if (state === 'walk') { ph += dt * 2.6 * gait; P.step = ph; P.gait = 1; P.y = Math.abs(Math.sin(ph * PI)) * 0.003; P.rz = Math.sin(ph * PI) * 0.035; return true; }
    if (state === 'sleep') { P.hide = 1; P.hop = 0.02 * Math.sin(t * 1.6); P.eyes = 'closed'; return true; }
    if (state === 'wake') { // 껍데기가 덜컹덜컹 → 쏙 나옴 → 집게를 번쩍
      P.hop = 0.35 * Math.abs(Math.sin(u * 16)) * (1 - seg(u, 0.5, 0.7));
      P.hide = 1 - outBack(seg(u, 0.6, 0.95));
      P.up = 0.9 * smooth(seg(u, 0.9, 1.15)) * (1 - smooth(seg(u, 1.5, 1.8)));
      P.claw = 0.35 + 0.5 * P.up;
      P.eyes = 'angry';
      return true;
    }
    if (state === 'bite') { // 큰 집게를 뒤로 → 앞으로 콱 (0.5초)
      const w = smooth(seg(u, 0, 0.32)) * (1 - seg(u, 0.36, 0.48)), h = smooth(seg(u, 0.36, 0.5)) * (1 - smooth(seg(u, 0.75, 1.15)));
      P.up = 0.7 * w; P.claw = 0.35 + 0.6 * w - 0.35 * h; P.snap = h - 0.35 * w;
      P.ry = -0.35 * w + 0.25 * h; P.z = 0.02 * h; P.rx = -0.1 * w + 0.12 * h;
      P.eyes = 'angry'; P.mouth = 'grit';
      return true;
    }
    if (state === 'dash') { // 쏙 들어가 모로 서서 부르르 → 데굴데굴 → 툭 넘어져 고개를 내밂
      const [a, b] = SORAGE_MOTIONS.dash.run;
      P.hide = smooth(seg(u, 0.05, 0.3)) * (1 - outBack(seg(u, 2.05, 2.35)));
      P.edge = smooth(seg(u, 0.3, 0.6)) * (1 - smooth(seg(u, b + 0.05, b + 0.3)));
      P.rollA = -1.2 * smooth(seg(u, 0.55, 0.95)) + (PI * 6 + 1.2) * seg(u, a, b); // 뒤로 살짝 감았다가
      P.x = Math.sin(u * 60) * 0.0025 * seg(u, 0.6, 0.9) * (u < a ? 1 : 0);
      if (u > 2.1) P.eyes = 'dizzy';
      return true;
    }
    if (state === 'splat') { // 볼록 부풀었다 물거품을 뿜음 (0.8초)
      const w = smooth(seg(u, 0, 0.6)) * (1 - seg(u, 0.72, 0.82)), h = Math.sin(PI * seg(u, 0.74, 1.3));
      P.rx = -0.22 * w + 0.12 * h; P.hx = -0.25 * w; P.up = 0.4 * w; P.sxz *= 1 + 0.06 * w; P.y = 0.09 * Math.sin(0.22 * w);
      P.mouth = u > 0.74 && u < 1.3 ? 'o' : 'grit'; P.eyes = 'angry';
      if (once('f', 0.78)) foam(8, 0.12);
      return true;
    }
    if (state === 'tide') { // 납작 웅크려 등의 바늘을 보임 → 바늘이 멈추면 껍데기를 덜덜 → 쿵 내려앉으며 파도
      const { spin, hit } = SORAGE_MOTIONS.tide, low = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, hit + 0.15, hit + 0.55)));
      P.hide = 0.55 * low;
      P.hop = 0.12 * Math.abs(Math.sin(u * 22)) * seg(u, spin, hit) * (u < hit - 0.25 ? 1 : 0) + 0.8 * Math.sin(PI * seg(u, hit - 0.28, hit));
      P.spin = 1 - seg(u, spin - 0.25, spin);
      P.eyes = 'angry'; P.mouth = 'grit'; P.claw = 0.1;
      P.sy *= 1 - 0.14 * bounce(u - hit, 7, 22);
      return true;
    }
    if (state === 'howl') { // 집게를 번쩍 들고 딱딱딱
      const h = smooth(seg(u, 0.1, 0.4)) * (1 - smooth(seg(u, 1.6, 1.95)));
      P.up = 1.1 * h; P.claw = 0.35 + h * (0.35 * Math.sin(u * 24)); P.rx = -0.14 * h; P.y = 0.07 * Math.sin(0.14 * h); P.mouth = 'gape'; P.eyes = 'angry';
      if (once('f', 1.0)) foam(6);
      return true;
    }
    if (state === 'phase') { // 부르르 떨며 붉어짐, 집게로 땅을 쾅쾅
      P.x = Math.sin(u * 55) * 0.003 * (1 - seg(u, 1.2, 1.5)); P.red = Math.sin(PI * seg(u, 0.1, 1.5));
      P.up = 0.8 * Math.abs(Math.sin(u * 7)); P.eyes = 'angry'; P.mouth = 'grit'; P.anger = Math.sin(PI * seg(u, 0.1, 1.5));
      return true;
    }
    if (state === 'shell') { // 기믹: 껍데기 속으로 쏙. 가끔 들썩
      P.hide = smooth(seg(u, 0, 0.3)); P.hop = 0.5 * Math.sin(PI * seg(u, 0.22, 0.42)) + 0.05 * Math.abs(Math.sin(u * 3));
      return true;
    }
    if (state === 'burst') { // 껍데기가 부글부글 → 물이 터짐 (1.2초)
      P.hide = 1 - outBack(seg(u, 1.5, 1.85));
      P.x = Math.sin(u * 58) * 0.0035 * seg(u, 0.2, 1.1) * (u < 1.2 ? 1 : 0);
      P.hop = 0.9 * Math.sin(PI * seg(u, 1.0, 1.3)); P.sxz *= 1 + 0.08 * seg(u, 0.2, 1.15) * (u < 1.2 ? 1 : 0);
      if (once('a', 0.3)) foam(5); if (once('b', 0.7)) foam(6); if (once('c', 1.2)) foam(12, 0.16);
      return true;
    }
    if (state === 'down') { // 무너짐: 발라당 뒤집혀 다리를 버둥버둥 → 5.6초쯤 다시 뒤집음
      const f = outBack(seg(u, 0, 0.45)) * (1 - smooth(seg(u, 5.6, 5.95)));
      P.rz = PI * f; P.y = 0.105 * f + 0.05 * Math.sin(PI * seg(u, 0, 0.4)) + 0.05 * Math.sin(PI * seg(u, 5.55, 5.95));
      P.x = 0.02 * f * Math.sin(u * 5); P.kick = f; P.up = 0.5 * f + 0.5 * f * Math.sin(u * 9); P.claw = 0.5 + 0.4 * Math.sin(u * 13);
      P.eyes = 'dizzy'; P.mouth = 'wavy';
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.up = 0.6; P.claw = 0.8; }
    return false;
  };
  let needleA = null, needleOn = 0; // 세상 방위(라디안) · null 이면 흔들흔들
  hooks.apply = (P, { t, dt }) => {
    const h = Math.min(1, Math.max(0, P.hide));
    crab.scale.setScalar(Math.max(0.02, 1 - 0.75 * h));
    crab.position.set(0, 0.012 * h, -0.03 * h);
    crab.visible = h < 0.97;
    if (h > 0.6) { P.anger = 0; P.sweat = false; } // 숨은 동안 화남·땀 표시가 나침반을 가리지 않게
    // 껍데기: 평소엔 등에 비스듬히, 숨으면 땅에 반듯이 · 모로 서면 가운데가 반지름 높이
    const e = P.edge, tilt = -0.42 * (1 - h);
    shell.position.set(0, lerp(lerp(0.062, H / 2, h), R + 0.002, e) + 0.02 * P.hop, lerp(-0.034, 0, h));
    shell.rotation.x = tilt * (1 - e);
    roll.rotation.x = P.rollA * (e > 0.02 ? 1 : 0);
    lay.rotation.z = (PI / 2) * e;
    // 바늘: 도는 중 → 빙글 · 가리킬 방위가 있으면 그쪽 (몸이 돈 만큼 되돌림) · 없으면 살랑
    if (P.spin > 0.01 || needleA === 'spin') needle.rotation.y += dt * 16 * (needleA === 'spin' ? 1 : P.spin);
    else if (needleA !== null) { const want = needleA - C.api.root.rotation.y - P.ry, d = Math.atan2(Math.sin(want - needle.rotation.y), Math.cos(want - needle.rotation.y)); needle.rotation.y += d * Math.min(1, dt * 12) + 0.004 * Math.sin(t * 30); }
    else needle.rotation.y += (0.35 * Math.sin(t * 1.3) - needle.rotation.y % (PI * 2)) * Math.min(1, dt * 3);
    head.rotation.set(P.hx, P.hy, 0);
    for (const { g, s } of feelers) g.rotation.set(-0.2 * P.up + P.wag * 0.6, 0, s * P.wag - s * 0.5 * P.limp);
    for (const { sh, el, jaw, s } of arms) {
      const big = s > 0 ? P.snap : 0;
      sh.rotation.set(-P.up + 0.35 * P.limp, s * (0.75 + 0.75 * Math.max(0, P.up) - 0.7 * big), 0, 'YXZ');
      sh.position.z = 0.036 + 0.018 * Math.max(0, big);
      el.rotation.set(-0.3 * P.up, -s * (0.85 - 0.4 * big), 0);
      jaw.rotation.y = -s * P.claw;
    }
    for (const L of legs) {
      const p = P.step * PI + ((L.k + (L.s > 0 ? 1 : 0)) % 2) * PI, lift = Math.max(0, Math.sin(p)) * P.gait, kick = P.kick * Math.sin(t * 17 + L.k * 2 + L.s);
      L.hip.rotation.y = L.base + L.s * 0.25 * Math.cos(p) * P.gait + 0.3 * kick;
      L.th.rotation.x = -0.4 - 0.35 * lift - 0.3 * P.kick + 0.35 * kick + 0.5 * P.limp;
      L.kn.rotation.x = L.a + 0.2 * lift + 0.45 * kick + 0.6 * P.limp;
    }
  };
  // forestboss.js 가 부름: 바늘 (세상 방위 | 'spin' | null) · 색 (기믹 금색 · 파도 파랑 · 평소 빨강) · 유리의 금 · 걷는 빠르기
  C.api.setNeedle = (a, color = '#e5484a') => { needleA = a; if (needleOn !== color) { needleOn = color; RED.color.set(color); } };
  C.api.setCracks = (n) => cracks.forEach((g, i) => { g.visible = i < n; });
  C.api.setSpeed = (v) => { gait = Math.max(0.5, Math.min(2.2, v / 0.13)); };
  return C.api;
}
