// 가시 고슴도치: 깊은 숲 어귀(Lv21~)에 사는 동글동글 고슴도치. 등에 밤송이 같은 가시가 빼곡하고, 앞은 뾰족한 크림색 얼굴
// 특기: 몸을 공처럼 말고 데굴데굴 구르다 펴고 어질어질 · 공격: 몸을 말아 앞으로 데굴 박치기 (0.47초에 닿음)
// 맞으면 가시를 바짝 세운다. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const GOSUM_MOTIONS = {
  walk: { label: '걷기 (종종)', loop: true },
  curl: { label: '데굴데굴 구르기', dur: 3.0 },
  attack: { label: '공격 (데굴 박치기)', dur: 1.5 },
};

const TOP = 0.1;
const MID = 0.042; // 몸 가운데 높이 (말면 여기를 축으로 구른다)
const BODY = [0.048, 0.04, 0.054]; // 몸 타원 반지름

// 가시 덩이: 몸 겉면 뒤·위쪽에 원뿔을 고르게 꽂아 한 모양으로 (원뿔마다 메시를 만들지 않게)
// front: 몸을 말 때만 돋는 앞·아래 가시 (말면 밤송이처럼 온몸이 가시)
function quillGeometry(front = false) {
  const list = [];
  const N = 220;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N; // 피보나치 구: 고르게 흩은 방향
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if ((d.z > 0.3 || d.y < -0.3) !== front) continue; // 평소 가시는 얼굴(앞)과 배(아래)를 비우고, 말 때 가시는 거기만
    const p = new THREE.Vector3(d.x * BODY[0], d.y * BODY[1], d.z * BODY[2]);
    const n = new THREE.Vector3(d.x / BODY[0], d.y / BODY[1], d.z / BODY[2]).normalize();
    const dir = front ? n : n.clone().add(new THREE.Vector3(0, 0.15, -0.55)).normalize(); // 뒤로 빗어 넘긴 가시 (말 때 가시는 곧게)
    const len = 0.019 + ((i * 7) % 5) * 0.0012;
    const g = new THREE.ConeGeometry(0.0052, len, 5).translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    g.translate(p.x * 0.92, p.y * 0.92, p.z * 0.92);
    list.push(g);
  }
  const m = mergeGeometries(list);
  m.computeBoundingSphere();
  return m;
}
let QUILLS = null;
let QUILLS_FRONT = null;

export function createGosum({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '가시 고슴도치', motions: GOSUM_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const BACK = mat('#8a6248', 0.9);
  const QUILL = mat('#5a3c2b', 0.7);
  const FACE = mat('#f3dcc0', 0.9);
  const DARK = mat('#3a2a22', 0.5);
  const FOOT = mat('#6b4a3a', 0.85);
  const PINK = mat('#e9a89a', 0.9);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // core > ball(몸 가운데, 구를 때 도는 축) > inner(다시 바닥 기준)
  const ball = new THREE.Group();
  ball.position.y = MID;
  core.add(ball);
  const inner = new THREE.Group();
  inner.position.y = -MID;
  ball.add(inner);

  add(sph(1, 24, 18).scale(...BODY).translate(0, MID, -0.004), BACK, inner, '몸');
  const quills = new THREE.Group();
  quills.position.set(0, MID, -0.004);
  inner.add(quills);
  QUILLS ??= quillGeometry();
  add(QUILLS, QUILL, quills, '가시', 0.0015);
  const ballQuills = new THREE.Group(); // 말 때만 돋는 앞·아래 가시
  ballQuills.position.copy(quills.position);
  inner.add(ballQuills);
  QUILLS_FRONT ??= quillGeometry(true);
  add(QUILLS_FRONT, QUILL, ballQuills, '말린가시', 0.0015);

  // 얼굴: 앞쪽 크림색 탈 · 뾰족 주둥이 · 까만 코 (말면 몸 안으로 쏙)
  const face = new THREE.Group();
  inner.add(face);
  const FACE_SHAPE = { parent: face, c: [0, 0.038, 0.028], r: [0.034, 0.03, 0.028] };
  add(sph(1, 20, 14).scale(...FACE_SHAPE.r).translate(...FACE_SHAPE.c), FACE, face, '얼굴');
  add(new THREE.ConeGeometry(0.012, 0.024, 14).rotateX(PI / 2).translate(0, 0.031, 0.064), FACE, face, '주둥이');
  const nose = add(sph(0.0058, 12, 9), DARK, face, '코');
  nose.position.set(0, 0.031, 0.077);
  C.makeFace(FACE_SHAPE, { eye: 0.022, gap: 0.0145, y: 0.047, mouthY: 0.017, mouthW: 0.011, blush: [0.022, 0.03, 0.012] });
  for (const s of [-1, 1]) {
    const e = add(sph(1, 10, 8).scale(0.0075, 0.0085, 0.004), PINK, face, '귀');
    e.position.set(s * 0.026, 0.064, 0.016);
    e.rotation.z = -s * 0.4;
  }
  // 네 발 (종종걸음)
  const feet = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const f = add(sph(1, 10, 8).scale(0.011, 0.007, 0.013), FOOT, inner, '발');
    f.userData.home = [sx * 0.026, 0.006, sz * 0.026];
    return f;
  });

  hooks.lie = 0.045;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.07, 0.03];
  hooks.breath = 2.0;
  const quillBit = new THREE.ConeGeometry(0.0035, 0.013, 5);
  hooks.hitFx = () => C.chips(quillBit, [QUILL], ball, 0.01, 4, 0.35);
  hooks.dieFx = () => C.chips(quillBit, [QUILL, BACK], ball, 0.01, 6, 0.35);

  // 공처럼 말기: c 0 → 1 이면 얼굴·발이 몸 안으로 들어가고 가시가 몸을 감싼다
  hooks.pose = (P, { state, u, t, once }) => {
    P.curl = 0; P.roll = 0; P.quill = 1 + 0.03 * Math.sin(t * 2); P.step = 0; P.sniff = 0;
    if (state === 'idle') {
      // 코를 씰룩씰룩 킁킁, 가끔 가시를 부르르
      const c = t % 5.5;
      P.sniff = c < 1.6 ? Math.sin(c * 22) * Math.sin(seg(c, 0, 1.6) * PI) : 0;
      if (c > 3.5 && c < 4.0) { P.quill = 1 + 0.12 * Math.sin(seg(c, 3.5, 4.0) * PI); P.rz = Math.sin(c * 50) * 0.03; }
      return false;
    }
    if (state === 'walk') {
      // 종종걸음: 짧은 다리로 빠르게, 몸이 좌우로 뒤뚱
      const ph = u * 5;
      P.step = ph;
      P.y = Math.abs(Math.sin(ph * PI)) * 0.005;
      P.rz = Math.sin(ph * PI) * 0.06;
      P.rx = 0.05;
      P.sniff = Math.sin(u * 14) * 0.4;
      return true;
    }
    if (state === 'curl') {
      // 폭 말기 → 제자리에서 데굴데굴 (구르며 한 바퀴 빙) → 펴기 → 머리를 털며 어질어질
      P.curl = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 2.3, 2.6)));
      const r = seg(u, 0.4, 2.3);
      P.roll = PI * 2 * 3 * smooth(r);
      P.ry = PI * 2 * smooth(r);
      P.x = Math.sin(r * PI * 2) * 0.03;
      P.z = Math.sin(r * PI * 4) * 0.012;
      P.y = Math.abs(Math.sin(r * PI * 6)) * 0.006 * P.curl;
      P.quill = 1 + 0.1 * P.curl;
      if (u >= 2.6) { const w = wobble(u - 2.6, 6, 20); P.rz = 0.25 * w; P.eyes = 'dizzy'; P.mouth = 'wavy'; }
      return true;
    }
    if (state === 'attack') {
      // 폭 말기 → 앞으로 데굴 박치기(0.47초에 닿음) → 통 튕겨 돌아옴 → 펴고 씩씩
      P.curl = smooth(seg(u, 0, 0.22)) * (1 - smooth(seg(u, 0.85, 1.1)));
      const go = seg(u, 0.25, 0.47);
      const back = smooth(seg(u, 0.5, 0.85));
      P.z = lerp(lerp(-0.01 * smooth(seg(u, 0, 0.25)), 0.07, go * go), 0, back);
      P.roll = PI * 2 * go * (1 - back); // 앞으로 한 바퀴 굴렀다가 튕겨 돌아오며 거꾸로 한 바퀴 (펼 때는 늘 바로 선 얼굴)
      P.y = Math.sin(back * PI) * 0.022;
      P.quill = 1 + 0.18 * P.curl;
      if (once('bump', 0.47)) C.puffs(ball, 0.0, 4, { size: 0.8, spread: 0.02, rise: 0.03 });
      if (u > 1.1) { P.eyes = 'angry'; P.mouth = 'grit'; P.quill = 1.1; }
      return true;
    }
    if (state === 'hit') P.quill = 1 + 0.25 * Math.exp(-5 * u); // 가시가 바짝
    if (state === 'angry') P.quill = 1 + 0.2 * smooth(seg(u, 0.1, 0.3)) * (1 - seg(u, 0.85, 1.1));
    return false;
  };

  hooks.apply = (P) => {
    const c = P.curl;
    ball.rotation.x = P.roll + c * 0.4;
    // 말면 동그란 공: 앞뒤를 줄이고 위아래를 키움, 얼굴·발은 몸 안으로
    inner.scale.set(1, 1 + 0.12 * c, 1 - 0.15 * c);
    face.scale.setScalar(Math.max(0.01, 1 - 0.95 * c));
    face.position.set(0, -0.01 * c, -0.03 * c);
    face.rotation.set(0.15 * P.sniff * 0.3, 0.12 * P.sniff, 0);
    quills.scale.setScalar(P.quill * (1 + 0.08 * c));
    ballQuills.visible = c > 0.05;
    ballQuills.scale.setScalar(Math.max(0.01, P.quill * smooth(seg(c, 0.2, 1))));
    for (const [i, f] of feet.entries()) {
      const [hx, hy, hz] = f.userData.home;
      const lift = P.step ? Math.max(0, Math.sin(P.step * PI + (i === 0 || i === 3 ? 0 : PI))) : 0;
      f.position.set(hx, hy + lift * 0.006, hz + lift * 0.004);
      f.scale.setScalar(Math.max(0.01, 1 - c) * (P.limp ? 1 : 1));
    }
  };

  return C.api;
}
