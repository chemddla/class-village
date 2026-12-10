// 부엉이: 깊은 숲 이끼 골짜기(Lv28~)에 사는 동글동글 부엉이. 커다란 얼굴판에 왕눈, 머리 위 귀깃 둘, 날개를 접고 뒤뚱뒤뚱
// 특기: 고개를 뒤로 빙 돌렸다가 부엉부엉 · 공격: 날개를 펴고 퍼덕 날아올라 앞으로 내리꽂기 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble, lerp } from './forestkit.js';

export const BUEONG_MOTIONS = {
  walk: { label: '걷기 (뒤뚱)', loop: true },
  hoot: { label: '고개 빙 · 부엉부엉', dur: 2.6 },
  attack: { label: '공격 (날아 내리꽂기)', dur: 1.5 },
  soar: { label: '날아올라 빙빙 (한밤 급강하)', loop: true }, // 스킬: 높이는 plaza-monsters 가 정함 (monskill.js)
};

const TOP = 0.12;

export function createBueong({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '부엉이', motions: BUEONG_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const BROWN = mat('#8b6a4a', 0.9);
  const DARK = mat('#5e4430', 0.9);
  const CREAM = mat('#ecdcbc', 0.95);
  const DISC = mat('#f4e8d0', 0.95);
  const BEAK = mat('#f0a43a', 0.5);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // 몸: 아래쪽 달걀 몸통 + 크림색 가슴(점무늬)
  add(sph(1, 22, 16).scale(0.04, 0.042, 0.037).translate(0, 0.042, 0), BROWN, core, '몸');
  add(sph(1, 16, 12).scale(0.026, 0.028, 0.014).translate(0, 0.036, 0.026), CREAM, core, '가슴');
  for (const [x, y] of [[-0.01, 0.045], [0.009, 0.042], [0, 0.03], [-0.012, 0.025], [0.012, 0.027]]) {
    const o = add(new THREE.ConeGeometry(0.0028, 0.005, 3).rotateX(PI), DARK, core, '점');
    o.position.set(x, y, 0.039 - Math.abs(x) * 0.4);
    o.rotation.x = -0.35;
    o.userData.noOutline = true;
  }
  // 머리 (고개 돌리기): 동그란 머리 · 얼굴판 둘 · 부리 · 귀깃
  const head = new THREE.Group();
  head.position.set(0, 0.078, 0);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0.006, 0], r: [0.038, 0.032, 0.034] };
  add(sph(1, 22, 16).scale(...HEAD.r).translate(...HEAD.c), BROWN, head, '머리');
  const discs = [-1, 1].map((s) => ({ parent: head, c: [s * 0.0155, 0.008, 0.024], r: [0.0155, 0.016, 0.008] }));
  for (const d of discs) add(sph(1, 18, 12).scale(...d.r).translate(...d.c), DISC, head, '얼굴판');
  const beak = add(new THREE.ConeGeometry(0.0055, 0.014, 8).rotateX(PI * 0.62), BEAK, head, '부리');
  beak.position.set(0, -0.002, 0.034);
  for (const s of [-1, 1]) {
    const tuft = add(new THREE.ConeGeometry(0.008, 0.02, 8), BROWN, head, '귀깃');
    tuft.position.set(s * 0.024, 0.036, 0.004);
    tuft.rotation.set(-0.15, 0, -s * 0.45);
  }
  C.makeFace(HEAD, { eye: 0.026, gap: 0.0155, y: 0.009, eyeShapes: discs, mouth: 'smile', mouthY: -0.014, mouthW: 0.009, blush: [0.027, -0.006, 0.01] });
  // 날개: 몸 옆에 접어 둠 (퍼덕일 때 벌어짐)
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.036, 0.062, -0.002);
    core.add(g);
    const w = add(sph(1, 14, 10).scale(0.009, 0.03, 0.026), DARK, g, '날개');
    w.position.set(0, -0.022, 0);
    return g;
  });
  for (const s of [-1, 1]) {
    const f = add(sph(1, 10, 8).scale(0.009, 0.004, 0.011), BEAK, core, '발');
    f.position.set(s * 0.014, 0.003, 0.02);
  }

  hooks.lie = 0.038;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.1, 0.02];
  hooks.bangX = 0.05;
  hooks.angerX = -0.05;
  const feather = new THREE.SphereGeometry(1, 8, 6).scale(0.006, 0.0015, 0.003);
  hooks.hitFx = () => C.chips(feather, [BROWN, CREAM], core, 0.07, 5);
  hooks.dieFx = () => C.chips(feather, [BROWN, CREAM, DARK], core, 0.06, 8);

  hooks.pose = (P, { state, u, t, once }) => {
    P.hy = 0; P.hz = 0; P.hx = 0; P.wing = 0; // 머리 돌림·갸웃·숙임 · 날개 펼침
    if (state === 'idle') {
      // 천천히 갸웃갸웃, 느릿느릿 눈 끔뻑
      P.hz = Math.sin(t * 0.8) * 0.15;
      const c = t % 6;
      if (c > 2 && c < 2.6) P.eyes = 'closed';
      if (c > 4 && c < 5) P.hy = 0.6 * Math.sin(seg(c, 4, 5) * PI);
      return false;
    }
    if (state === 'walk') {
      // 짧은 다리로 뒤뚱뒤뚱
      const ph = u * 3.2;
      P.rz = Math.sin(ph * PI) * 0.1;
      P.y = Math.abs(Math.sin(ph * PI)) * 0.006;
      P.wing = 0.1 * Math.abs(Math.sin(ph * PI));
      P.hz = -P.rz * 0.6;
      return true;
    }
    if (state === 'hoot') {
      // 고개를 뒤로 빙 (거꾸로 갔다가 다시) → 부엉부엉 두 번 (몸이 들썩)
      const turn = smooth(seg(u, 0.1, 0.7)) - smooth(seg(u, 0.9, 1.4));
      P.hy = PI * 0.95 * turn;
      for (const [a, b] of [[1.5, 1.9], [2.0, 2.4]]) if (u > a && u < b) { const k = Math.sin(seg(u, a, b) * PI); P.sy *= 1 + 0.08 * k; P.hx = -0.25 * k; P.mouth = 'o'; P.eyes = 'happy'; P.wing = 0.15 * k; }
      return true;
    }
    if (state === 'attack') {
      // 날개 활짝 → 퍼덕 날아오름 → 앞으로 내리꽂기(0.47초에 닿음) → 내려앉아 날개 접기
      const spread = smooth(seg(u, 0, 0.2));
      const rise = seg(u, 0.1, 0.32);
      const dive = seg(u, 0.32, 0.47);
      const land = smooth(seg(u, 0.6, 1.0));
      P.wing = (spread + 0.4 * Math.sin(u * 40) * (u < 0.47 ? 1 : 0)) * (1 - land);
      P.y = lerp(Math.sin(rise * PI / 2) * 0.05 * (1 - dive), 0, land);
      P.z = lerp(0.07 * dive * dive, 0, land);
      P.rx = u < 0.47 ? 0.7 * dive : lerp(0.7, 0, smooth(seg(u, 0.47, 0.8)));
      P.eyes = 'angry';
      P.mouth = 'grit';
      if (once('hit', 0.47)) C.chips(feather, [BROWN], core, 0.06, 3);
      return true;
    }
    if (state === 'soar') {
      // 날개를 크게 퍼덕이며 떠 있음: 아래(학생)를 노려봄
      P.wing = 0.75 + 0.45 * Math.sin(u * 22);
      P.y = 0.004 * Math.sin(u * 22 + 1);
      P.rx = 0.25;
      P.hx = 0.3;
      P.eyes = 'angry';
      P.mouth = 'grit';
      return true;
    }
    if (state === 'notice') P.wing = 0.4 * Math.sin(seg(u, 0.12, 0.6) * PI);
    if (state === 'angry') P.wing = 0.5 * Math.abs(Math.sin(u * 12)) * (u < 0.9 ? 1 : 0);
    return false;
  };

  hooks.apply = (P) => {
    head.rotation.set(P.hx, P.hy, P.hz);
    wings.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * (1.3 * P.wing + 0.6 * P.limp); });
  };

  return C.api;
}
