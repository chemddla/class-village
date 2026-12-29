// 줄자 모래지렁이: 모래바람 사막 골짜기, 마른 강바닥의 필드보스 (Lv45, shared/desert.js DESERT_WORM · 싸움은 forestboss.js · 기믹은 bossgimmick.js)
// 몸이 노란 줄자: 1m마다 굵은 눈금, 5·10·15m에 숫자. 코에 줄자 끝 쇠고리, 정수리에 빨간 잠금 단추, 쇠 송곳니 둘
// 몸통은 매 장면 다시 빚는 관 하나 — 서 있을 때는 통통한 지렁이, 뻗으면(lie) 땅에 납작 깔리는 줄자. 눈금은 꼬리(제자리)에서 잰 실제 길이(m)에 그려져 있다
// 뻗는 길이는 forestboss.js 가 setReach(m) 로 정한다. 동작 이름·닿는 때(hit)도 같은 표에서 읽는다
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, lerp, outBack, bounce } from './forestkit.js';

export const JULJA_SIZE = 2.4; // 게임 크기 (forestboss.js 의 size 와 같아야 눈금이 맞음)
const M = 1 / (1.5 * 1.7 * 2 * JULJA_SIZE); // 1m = 이만큼 (시안 단위)
export const JULJA_MOTIONS = {
  sleep: { label: '잠 (납작 엎드려)', loop: true },
  wake: { label: '깨어남', dur: 1.6 },
  idle: { label: '대기', loop: true },
  walk: { label: '걷기 (모래를 가르며)', loop: true },
  bite: { label: '쇠고리 물기', dur: 1.2, hit: 0.5 },
  dive: { label: '땅속 솟구치기', dur: 5.2, sink: 0.9, hit: 4.1 }, // hit = sink + 따라가기 + 멈춤 (forestboss.js dive)
  stretch: { label: '줄자 뻗기', dur: 3.2, hit: 1.3, reel: 2.3 }, // hit 에 쭉 뻗음 → reel 에 촤르륵 되감김
  howl: { label: '가오리 부르기', dur: 2.0, hit: 1.1 },
  phase: { label: '분노', dur: 1.6 },
  shell: { label: '줄자로 드러눕기 (기믹)', loop: true },
  burst: { label: '촤르륵 되감기 (기믹 실패)', dur: 1.9, hit: 1.0 },
  down: { label: '못 감고 끙끙 (무너짐)', loop: true },
};
const TOP = 0.185, LEN = 15, N = 40, S = 18; // LEN: 무늬 한 장이 담는 길이(m) · N·S: 관의 마디 수·둘레 칸

export function createJulja({ fxParent = null, onDone = null, outlineScale = 1, ground = null } = {}) {
  const C = createCritter({ name: '줄자 모래지렁이', motions: JULJA_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 });
  const { core, add, mat, hooks } = C;
  const YEL = mat('#ffc928', 0.55), CREAM = mat('#fff0c8', 0.8), STEEL = mat('#c9d2dc', 0.25), RED = mat('#e5383b', 0.35), SAND = mat('#dba468', 1), DARK = mat('#4a3626', 0.8);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // 줄자 무늬: 왼쪽 절반이 등(눈금·숫자), 오른쪽 절반이 크림빛 배. 아래(0m)에서 위(15m)로
  const TAPE = (() => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 2048;
    const g = cv.getContext('2d'), px = 2048 / LEN, y = (m) => 2048 - m * px;
    g.fillStyle = '#ffc928'; g.fillRect(0, 0, 256, 2048);
    g.fillStyle = '#fff0c8'; g.fillRect(142, 0, 100, 2048);
    g.fillStyle = '#e9a90f'; g.fillRect(0, 0, 5, 2048); g.fillRect(123, 0, 5, 2048);
    for (let k = 1; k < LEN * 4; k++) { // 1/4m 마다 짧은 금, 1/2m 는 조금 길게
      const m = k / 4; if (Number.isInteger(m)) continue;
      const w = k % 2 ? 14 : 24; g.fillStyle = '#6b4a1e'; g.fillRect(6, y(m) - 2, w, 4); g.fillRect(122 - w, y(m) - 2, w, 4);
      g.fillStyle = 'rgba(214,160,60,0.55)'; g.fillRect(142, y(m) - 2, 100, 4);
    }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 84px "Maplestory","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    for (let m = 1; m < LEN; m++) {
      const five = m % 5 === 0;
      g.fillStyle = five ? '#d62828' : '#3a2318'; g.fillRect(3, y(m) - (five ? 8 : 5.5), 122, five ? 16 : 11);
      if (five) { g.lineWidth = 12; g.strokeStyle = '#ffc928'; g.strokeText(m, 64, y(m) + 56); g.fillText(m, 64, y(m) + 56); }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  })();

  // 관: set(at) 의 at(s, o) 가 마디마다 o 에 자리(y,z,x) · 앞 방향(ty,tz) · 반너비 w · 반두께 h · 눈금 m 을 적는다
  const O = {};
  const tube = (n) => {
    const count = (n + 1) * (S + 1), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), idx = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, c = a + S + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.6); // 뻗으면 멀리까지 가므로 넉넉히
    return { g, set(at) {
      for (let i = 0; i <= n; i++) {
        at(i / n, O);
        const l = Math.hypot(O.ty, O.tz) || 1, uy = O.tz / l, uz = -O.ty / l; // 등 방향 (앞 × 오른쪽)
        for (let j = 0; j <= S; j++) {
          const v = i * (S + 1) + j, a = (j / S) * PI * 2, c = Math.cos(a), s = Math.sin(a), nx = c / O.w, nu = s / O.h, nl = Math.hypot(nx, nu);
          pos[v * 3] = O.x + c * O.w; pos[v * 3 + 1] = O.y + uy * s * O.h; pos[v * 3 + 2] = O.z + uz * s * O.h;
          nor[v * 3] = nx / nl; nor[v * 3 + 1] = uy * nu / nl; nor[v * 3 + 2] = uz * nu / nl;
          uv[v * 2] = a / (PI * 2); uv[v * 2 + 1] = O.m / LEN;
        }
      }
      for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true;
    } };
  };
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v)));
  const Q = new THREE.Vector3(), T = new THREE.Vector3();
  // 뒤쪽 등과 꼬리: 모래 밖으로 볼록 나온 등 하나와, 끝이 살짝 말린 꼬리 (뻗을 때는 모래 속으로)
  const back = new THREE.Group();
  core.add(back);
  for (const [pts, r0, r1, m0] of [[[[0, -0.045, -0.035], [0, 0.028, -0.07], [0, 0.03, -0.1], [0, -0.045, -0.135]], 0.031, 0.028, 2.1], [[[0, -0.04, -0.15], [0, 0.02, -0.17], [0, 0.055, -0.176], [0, 0.07, -0.2]], 0.024, 0.009, 4.0]]) {
    const cv = curve(pts), tb = tube(48), len = cv.getLength() / M;
    tb.set((s, o) => { cv.getPointAt(s, Q); cv.getTangentAt(s, T); const r = lerp(r0, r1, s); Object.assign(o, { x: Q.x, y: Q.y, z: Q.z, ty: -T.y, tz: -T.z, w: r, h: r, m: m0 + s * len }); }); // 앞을 보는 쪽이 머리라 방향을 뒤집음
    const ix = tb.g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
    add(tb.g, TAPE, back, m0 < 3 ? '등' : '꼬리');
  }
  add(sph(0.0095, 14, 10).translate(0, 0.0705, -0.2005), STEEL, back, '꼬리 끝');
  // 모래 둔덕: 몸이 나온 자리마다
  const mounds = [[0, 0, 0.056], [0, -0.0415, 0.044], [0, -0.085, 0.036], [0, -0.128, 0.042], [0, -0.156, 0.036]].map(([x, z, r], i) => {
    const g = new THREE.SphereGeometry(1, 18, 8, 0, PI * 2, 0, PI / 2), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), q = 1 + 0.09 * Math.sin(a * 3 + i) + 0.06 * Math.sin(a * 5 + i * 2); p.setX(k, p.getX(k) * q); p.setZ(k, p.getZ(k) * q); }
    g.computeVertexNormals();
    const m = add(g.scale(r, 0.017, r).translate(x, -0.002, z), SAND, i ? back : core, '모래 둔덕', 0.0014);
    m.castShadow = false;
    return m;
  });

  // 몸통과 머리
  const neck = tube(N);
  Object.assign(add(neck.g, TAPE, core, '줄자 몸').userData, { outlineGeometry: neck.g, noBatch: true }); // 외곽선도 같은 도형을 써야 매 장면 따라 움직임 · 모양이 바뀌므로 묶지 않음
  const head = new THREE.Group();
  core.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0435, 0.0385, 0.04] };
  add(sph(1, 32, 22).scale(...HEAD.r), YEL, head, '머리');
  const MUZ = { parent: head, c: [0, -0.0125, 0.0225], r: [0.0295, 0.0185, 0.0235] };
  add(sph(1, 26, 18).scale(...MUZ.r).translate(...MUZ.c), CREAM, head, '주둥이');
  C.makeFace(HEAD, { eye: 0.0335, gap: 0.0215, y: 0.0105, mouthShape: MUZ, mouthY: -0.018, mouthW: 0.0225, blush: [0.0335, -0.0035, 0.0155] });
  add(new THREE.TorusGeometry(0.0345, 0.0062, 10, 30).translate(0, 0, -0.0205), STEEL, head, '쇠테');
  for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.0052, 0.019, 10).rotateX(PI + 0.25).translate(s * 0.0155, -0.0285, 0.0365), STEEL, head, '쇠 송곳니', 0.0014);
  const ring = new THREE.Group(); // 코의 쇠고리: 줄자 끝 고리
  ring.position.set(0, -0.0035, 0.0445);
  head.add(ring);
  add(new THREE.BoxGeometry(0.0165, 0.0075, 0.0055), STEEL, ring, '쇠고리 판', 0.0014);
  add(new THREE.TorusGeometry(0.0082, 0.0023, 8, 20).translate(0, -0.0095, 0.002), STEEL, ring, '쇠고리', 0.0012);
  const button = new THREE.Group(); // 정수리의 빨간 잠금 단추
  button.position.set(0, 0.0365, -0.004);
  head.add(button);
  add(new THREE.CylinderGeometry(0.0135, 0.0155, 0.007, 18), DARK, button, '단추 받침', 0.0014);
  const knob = add(new THREE.CylinderGeometry(0.0098, 0.0104, 0.0105, 18).translate(0, 0.0065, 0), RED, button, '잠금 단추', 0.0014);

  hooks.lie = 0;
  hooks.topY = 0.2;
  hooks.bangX = 0;
  hooks.angerX = -0.07;
  hooks.sweatAt = [0.045, 0.16, 0.05];
  hooks.dust = 'red';
  hooks.breath = 1.8;
  const bit = new THREE.BoxGeometry(0.013, 0.0016, 0.009), grain = new THREE.IcosahedronGeometry(0.0075, 0);
  hooks.hitFx = () => C.chips(bit, [YEL, CREAM], core, 0.08, 5);
  hooks.dieFx = () => C.chips(bit, [YEL, CREAM, STEEL, RED], core, 0.08, 12);
  const sand = (n, v = 0.3) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; C.fall(grain, SAND, C.at(core, Math.cos(a) * 0.05, 0.01, Math.sin(a) * 0.05), new THREE.Vector3(Math.cos(a) * v * 0.6, v * (0.8 + Math.random() * 0.6), Math.sin(a) * v * 0.6), { outline: false, life: 0.9 }); } };

  // P 에 더하는 것: low 몸을 낮춤 (1 이면 모래 속까지) · lean 앞으로 뻗기 · sway 좌우로 휨 · lie 납작 드러누움 · ext 뻗은 만큼 (0~1 × reach) · shake 누운 줄이 떨림 · hx·hy 머리 · press 단추 눌림 · ring 고리 흔들림
  let gait = 1, ph = 0, reach = 12;
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { low: 0, lean: 0, sway: 0.008 * Math.sin(t * 1.7), lie: 0, ext: 0, shake: 0, hx: 0, hy: 0, press: 0, ring: 0.15 * Math.sin(t * 2.6) });
    if (state === 'idle') { const c = t % 4.4; P.hy = 0.5 * Math.sin(PI * 2 * seg(c, 1.6, 3.6)); P.low = 0.04 + 0.04 * Math.sin(t * 1.8); return false; }
    if (state === 'walk') { ph += dt * 5 * gait; P.sway = 0.022 * Math.sin(ph); P.low = 0.1 + 0.06 * Math.sin(ph * 2); P.lean = 0.02; P.hy = -0.25 * Math.cos(ph); P.ring = 0.4 * Math.sin(ph * 2); return true; }
    if (state === 'sleep') { P.low = 0.6 + 0.03 * Math.sin(t * 1.4); P.lean = 0.055; P.hx = 0.2; P.eyes = 'closed'; P.sway = 0; return true; }
    if (state === 'wake') { // 부르르 → 모래를 튀기며 벌떡
      const up = outBack(seg(u, 0.55, 0.95));
      P.low = 0.6 * (1 - up); P.lean = 0.055 * (1 - up); P.x = Math.sin(u * 55) * 0.0025 * (1 - seg(u, 0.5, 0.65)); P.hx = -0.3 * Math.sin(PI * seg(u, 0.7, 1.5)); P.ring = 0.6 * Math.sin(u * 30) * up;
      if (once('s', 0.6)) sand(12); P.eyes = u < 0.5 ? 'closed' : 'angry'; if (u > 0.8) P.mouth = 'gape';
      return true;
    }
    if (state === 'bite') { // 몸을 뒤로 젖혔다가 앞으로 덥석 (0.5초)
      const w = smooth(seg(u, 0, 0.32)) * (1 - seg(u, 0.34, 0.48)), h = smooth(seg(u, 0.34, 0.5)) * (1 - smooth(seg(u, 0.68, 1.1)));
      P.lean = -0.04 * w + 0.1 * h; P.low = 0.05 * w + 0.42 * h; P.hx = -0.45 * w + 0.35 * h; P.ring = -0.8 * w + 0.6 * h;
      P.eyes = 'angry'; P.mouth = u > 0.15 && u < 0.5 ? 'gape' : 'grit';
      return true;
    }
    if (state === 'dive') { // 고개를 박고 파고듦 → (모래 속) → 솟구쳐 입을 쩍 (forestboss.js 가 몸을 내리고 올림)
      const { sink, hit } = JULJA_MOTIONS.dive, d = smooth(seg(u, 0.1, 0.45)) * (u < hit - 0.2 ? 1 : 0), up = seg(u, hit - 0.1, hit + 0.15) * (1 - smooth(seg(u, hit + 0.55, hit + 1)));
      P.lean = 0.05 * d; P.low = 0.35 * d - 0.28 * up; P.hx = 0.9 * d - 0.75 * up; P.sway = 0.018 * Math.sin(u * 30) * d + 0.008 * Math.sin(t * 1.7) * (1 - d);
      if (once('a', 0.35)) sand(10); if (once('b', 0.65)) sand(10); if (once('c', hit)) sand(18, 0.5);
      P.eyes = 'angry'; P.mouth = up > 0.1 ? 'gape' : 'grit';
      return true;
    }
    if (state === 'stretch') { // 용수철처럼 움츠림 → 1.3초에 쭉 → 팽팽 → 2.3초에 촤르륵
      const { hit, reel } = JULJA_MOTIONS.stretch, w = smooth(seg(u, 0.05, 0.6)) * (1 - seg(u, hit - 0.16, hit - 0.04)), out = seg(u, hit - 0.16, hit) * (1 - seg(u, reel, reel + 0.18));
      P.lie = seg(u, hit - 0.2, hit - 0.06) * (1 - smooth(seg(u, reel + 0.14, reel + 0.45))); P.ext = Math.max(0.12, out);
      P.lean = -0.045 * w; P.low = 0.3 * w; P.hx = -0.25 * w; P.x = Math.sin(u * 55) * 0.0022 * w * seg(u, 0.6, 1.1); P.press = w;
      P.shake = 0.3 * bounce(u - hit, 5, 40) + 0.5 * seg(u, reel - 0.35, reel) * (u < reel ? Math.sin(u * 70) : 0);
      P.eyes = 'angry'; P.mouth = u > hit - 0.2 && u < reel ? 'gape' : 'grit';
      return true;
    }
    if (state === 'howl') { const h = smooth(seg(u, 0.1, 0.45)) * (1 - smooth(seg(u, 1.6, 1.95))); P.low = -0.14 * h; P.hx = -0.65 * h; P.sway = 0.012 * Math.sin(u * 22) * h; P.ring = 0.7 * Math.sin(u * 26) * h; P.eyes = 'angry'; P.mouth = 'gape'; if (once('s', 1.0)) sand(10); return true; }
    if (state === 'phase') { P.x = Math.sin(u * 55) * 0.003 * (1 - seg(u, 1.2, 1.5)); P.red = P.anger = Math.sin(PI * seg(u, 0.1, 1.5)); P.low = -0.1 * P.red; P.hy = 0.5 * Math.sin(u * 16) * (1 - seg(u, 1.1, 1.5)); P.press = Math.abs(Math.sin(u * 9)); P.eyes = 'angry'; P.mouth = 'grit'; if (once('s', 0.4)) sand(10); return true; }
    if (state === 'shell') { // 기믹: 모래 속으로 쑥 → 줄자가 되어 좌르르 드러누움. 누워서 흘끔흘끔
      P.low = smooth(seg(u, 0.05, 0.4)); P.hx = 0.6 * P.low * (1 - seg(u, 0.4, 0.5)); P.lie = u < 0.42 ? 0 : 1; P.ext = smooth(seg(u, 0.45, 1.0));
      if (once('a', 0.3)) sand(12); if (once('b', 0.48)) sand(10);
      P.shake = 0.25 * bounce(u - 1, 5, 36); P.hy = 0.4 * Math.sin(t * 1.3); P.eyes = 'open'; P.mouth = 'sulk';
      return true;
    }
    if (state === 'burst') { // 팽팽하게 떨다가 1초에 촤르륵 되감김
      const { hit } = JULJA_MOTIONS.burst;
      P.lie = 1 - smooth(seg(u, hit + 0.18, hit + 0.55)); P.ext = Math.max(0.1, 1 - seg(u, hit, hit + 0.2)); P.shake = u < hit ? Math.sin(u * 66) * (0.2 + 0.6 * seg(u, 0.2, hit)) : 0; P.press = u < hit ? 1 : 0;
      P.low = 0.3 * Math.sin(PI * seg(u, hit + 0.2, hit + 0.8)); if (once('s', hit + 0.18)) sand(14, 0.45);
      P.eyes = u < hit ? 'angry' : 'happy'; P.mouth = u < hit ? 'grit' : 'cat';
      return true;
    }
    if (state === 'down') { // 무너짐: 못이 박혀 되감기지 않음. 끙끙 당기다 축 늘어짐
      const pull = Math.max(0, Math.sin(u * 2.6)) ** 0.7;
      P.lie = 1; P.ext = 1 - 0.018 * pull; P.shake = Math.sin(u * 48) * 0.55 * pull; P.hy = 0.35 * Math.sin(u * 9) * pull; P.press = Math.abs(Math.sin(u * 8));
      P.eyes = pull > 0.15 ? 'squint' : 'dizzy'; P.mouth = pull > 0.15 ? 'grit' : 'wavy';
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.low = -0.12 * Math.sin(PI * seg(u, 0.1, 1)); P.ring = 0.6 * Math.sin(u * 26); }
    return false;
  };

  const UP = curve([[0, -0.03, -0.004], [0, 0.03, -0.02], [0, 0.085, -0.022], [0, 0.126, 0.004], [0, 0.138, 0.03]]);
  const upPts = Array.from({ length: N + 1 }, (_, i) => UP.getPointAt(i / N)), upTan = upPts.map((_, i) => UP.getTangentAt(i / N)), upLen = UP.getLength() / M;
  let lieK = 0, extK = 0;
  hooks.apply = (P, { state, u, dt }) => {
    // 뻗을 때는 동작 그대로(닿는 때가 맞게), 다른 동작으로 끊겨 돌아올 때만 스르륵
    const dying = state === 'die', want = dying ? lieK * 0.9 : P.lie;
    lieK = want >= lieK ? want : Math.max(want, lieK - dt * 6);
    extK = P.lie > 0.01 ? P.ext : lieK > 0.01 ? Math.max(0.1, extK - dt * 5) : 0;
    const L = extK * reach * M, k = smooth(Math.min(1, lieK)), low = P.low + 0.62 * P.limp, root = C.api.root;
    if (dying) core.rotation.set(0, 0, 0); // 모로 넘어가면 땅속 밑동이 보이므로 그 자리에 풀썩 엎드림
    const sinY = Math.sin(root.rotation.y), cosY = Math.cos(root.rotation.y), sc = root.scale.x;
    const gy = (z) => (ground && k > 0.01 && sc > 1.5 ? (ground(root.position.x + sinY * z * sc, root.position.z + cosY * z * sc) - root.position.y) / sc : 0); // 땅 높이를 따라 깔림
    if (k > 0.5 || (state === 'dive' && u > JULJA_MOTIONS.dive.sink && u < JULJA_MOTIONS.dive.hit)) P.anger = 0; // 누웠거나 땅속일 때 화남 표시가 혼자 떠 있지 않게
    let hx = 0, hyp = 0, hz = 0;
    neck.set((s, o) => {
      const i = Math.round(s * N), q = upPts[i], tq = upTan[i];
      const uy = q.y > 0 ? q.y * (1 - low) - 0.03 * Math.max(0, low) * s : q.y, uz = q.z + (P.lean + 0.05 * P.limp) * s * s, ux = P.sway * Math.sin(s * PI * 1.1);
      const fz = -0.004 + s * L, g = gy(fz), wave = P.shake * 0.012 * Math.sin(s * PI * 5) * Math.sin(s * PI);
      const fy = g + 0.0085 - 0.03 * Math.max(0, 1 - s * 14) + 0.004 * Math.abs(P.shake) * Math.abs(Math.sin(s * 30));
      const taper = lerp(0.036, 0.0305, s);
      o.x = lerp(ux, wave, k); o.y = lerp(uy, fy, k); o.z = lerp(uz, fz, k);
      o.ty = lerp(tq.y * (1 - low), 0, k); o.tz = lerp(tq.z + 2 * P.lean * s, 1, k) + 0.0001;
      o.w = lerp(taper, 0.046, k); o.h = lerp(taper, 0.0078, k);
      o.m = lerp(s * upLen, s * extK * reach, k > 0.5 ? 1 : 0);
      if (i === N) { hx = o.x; hyp = o.y; hz = o.z; }
    });
    head.position.set(hx, hyp + lerp(0.012, 0.026, k), hz + lerp(0.016, 0.02, k));
    head.rotation.set(P.hx * (1 - k), P.hy, 1.1 * P.limp);
    ring.rotation.x = P.ring;
    knob.position.y = -0.005 * P.press;
    back.position.y = -0.09 * Math.max(k, Math.max(0, low - 0.65) * 2);
    mounds[0].scale.setScalar(1 + 0.12 * Math.max(0, low));
    for (const m of mounds) m.position.y = -P.y; // 놀라 폴짝할 때도 모래는 땅에 그대로
  };
  // forestboss.js 가 부름: 뻗을 길이(m) · 걷는 빠르기
  C.api.setReach = (m) => { reach = m; };
  C.api.setSpeed = (v) => { gait = Math.max(0.5, Math.min(2, v / 0.15)); };
  return C.api;
}
