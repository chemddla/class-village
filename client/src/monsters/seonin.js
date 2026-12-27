// 선인장 연필꽂이: 모래바람 사막 어귀(Lv42~)의 둥근 선인장. 화분 대신 연필꽂이(학용품)에 담겼고, 가시가 색연필이다
// 하늘빛 연필꽂이에 모래 한 줌, 그 위에 골이 진 초록 선인장과 짧은 두 팔, 머리에 분홍 꽃. 걸을 때 통통 뜀
// 특기: 꽃이 활짝 피었다 오므림 · 공격: 온몸으로 콕 박치기 (0.47초에 닿음) · 스킬: 색연필 가시 셋을 세 갈래로 쏨 (1.0초)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, outBack, taperTube } from './forestkit.js';
import { MON_SKILLS } from '../../../shared/monskill.js';

export const SEONIN_MOTIONS = {
  walk: { label: '걷기 (통통)', loop: true },
  bloom: { label: '꽃 활짝', dur: 2.6 },
  attack: { label: '공격 (콕 박치기)', dur: 1.4 },
  skill: { label: '스킬 (가시 연필 세 자루)', dur: 2.0 }, // 쏘는 순간 1.0초
};

const TOP = 0.128;
const CUP = { r: 0.0315, r2: 0.0275, h: 0.042 };
const BODY = { y: 0.074, r: [0.0345, 0.0385, 0.0335] };
const COLORS = ['#ff6b5a', '#ffb53a', '#4f9df0', '#b06ee0', '#ff8fc0', '#ffe14d'];

export function createSeonin({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '선인장 연필꽂이', motions: SEONIN_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 });
  const { core, add, mat, hooks } = C;
  const GREEN = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, vertexColors: true });
  const TIN = mat('#6fb7dd', 0.4), RIM = mat('#4d92bd', 0.4), SAND = mat('#ecd29a', 1), CONE = mat('#f3d9a8', 0.8), PINK = mat('#ff8fb8', 0.7), YOLK = mat('#ffd84d', 0.7), LEAFY = mat('#5fa653', 0.8);
  const INKS = COLORS.map((c) => mat(c, 0.55));
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);

  // ── 연필꽂이 ──
  add(new THREE.CylinderGeometry(CUP.r, CUP.r2, CUP.h, 32).translate(0, CUP.h / 2, 0), TIN, core, '연필꽂이');
  for (const y of [0.004, CUP.h]) add(new THREE.TorusGeometry(y > 0.01 ? CUP.r : CUP.r2 + 0.0008, 0.0026, 8, 32).rotateX(PI / 2).translate(0, y, 0), RIM, core, '연필꽂이 테', 0.0014);
  { // 겉에 두른 흰 종이띠와 별: 학용품 티가 나게
    const band = add(new THREE.CylinderGeometry(CUP.r * 0.972 + 0.0013, CUP.r2 * 1.03 + 0.0013, CUP.h * 0.36, 32, 1, true).translate(0, CUP.h * 0.5, 0), mat('#fff6e2', 0.9), core, '종이띠', 0);
    band.castShadow = false;
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 + PI / 2, r = i % 2 ? 0.0032 : 0.0072; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    for (const a of [-0.9, 0, 0.9]) add(new THREE.ShapeGeometry(s), INKS[a ? 2 : 0], core, '별', 0).position.set(Math.sin(a) * 0.0317, CUP.h * 0.5, Math.cos(a) * 0.0317);
    core.children.filter((o) => o.name === '별').forEach((o) => { o.rotation.y = Math.atan2(o.position.x, o.position.z); });
  }
  add(sph(1, 24, 8).scale(CUP.r * 0.94, 0.006, CUP.r * 0.94).translate(0, CUP.h - 0.001, 0), SAND, core, '모래', 0.0012);

  // ── 선인장: 세로 골이 진 둥근 몸 (골은 짙고 등성이는 밝게) ──
  const cactus = new THREE.Group();
  cactus.position.y = CUP.h;
  core.add(cactus);
  const ribbed = (rx, ry, rz, ribs, depth) => {
    const g = sph(1, 64, 28), p = g.attributes.position, col = [];
    const dark = new THREE.Color('#3f8443'), lite = new THREE.Color('#86cc6a'), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 0.5 + 0.5 * Math.cos(Math.atan2(x, z) * ribs + PI);
      const k = 1 - depth * w * Math.sqrt(Math.max(0, 1 - y * y));
      p.setXYZ(i, x * rx * k, y * ry, z * rz * k);
      c.copy(lite).lerp(dark, 0.85 * w * w);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  const BY = BODY.y - CUP.h;
  add(ribbed(...BODY.r, 12, 0.075).translate(0, BY, 0), GREEN, cactus, '몸');
  const FACE = { parent: cactus, c: [0, BY, 0], r: BODY.r };
  C.makeFace(FACE, { eye: 0.0245, gap: 0.0135, y: BY + 0.005, mouthY: BY - 0.0095, mouthW: 0.013, blush: [0.0225, BY - 0.004, 0.0125] });
  // 두 팔: 옆으로 나와 위로 꺾임
  const armDark = new THREE.Color('#3f8443'), armLite = new THREE.Color('#86cc6a');
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.031, BY - 0.002, 0);
    cactus.add(g);
    // 옆으로 나와 위로 꺾이는 한 줄기 (몸과 같은 골 무늬, 끝은 둥글게)
    add(taperTube([[-0.002 * s, 0, 0], [0.007 * s, 0, 0], [0.0145 * s, 0.0035, 0], [0.0172 * s, 0.0115, 0], [0.0175 * s, 0.0205, 0]],
      (t) => 0.0072 + 0.0022 * THREE.MathUtils.smoothstep(t, 0.25, 0.75),
      (c, t, a) => c.copy(armLite).lerp(armDark, 0.8 * (0.5 + 0.5 * Math.cos(a * 6)) ** 2), { n: 22, seg: 36, cap: true }), GREEN, g, '팔');
    return { g, s };
  });
  // 색연필 한 자루 (뾰족한 끝이 +y 를 봄, 밑동이 0)
  const PEN = [[new THREE.CylinderGeometry(0.0036, 0.0036, 0.012, 6).translate(0, 0.006, 0), 0], [new THREE.CylinderGeometry(0.0013, 0.0036, 0.0062, 6).translate(0, 0.0151, 0), 1], [new THREE.ConeGeometry(0.0013, 0.0036, 6).translate(0, 0.02, 0), 0]];
  const pen = (parent, ink) => { const g = new THREE.Group(); parent.add(g); for (const [geo, wood] of PEN) add(geo, wood ? CONE : ink, g, '색연필 가시', 0.0012); return g; };
  // 가시: 얼굴을 비켜 위·옆·뒤로 박힘
  const thorns = new THREE.Group();
  thorns.position.y = BY;
  cactus.add(thorns);
  const Y = new THREE.Vector3(0, 1, 0);
  [[0.95, 0.78], [-0.95, 0.78], [1.75, 0.55], [-1.75, 0.55], [2.6, 0.7], [-2.6, 0.7], [2.15, 0.05], [-2.15, 0.05], [PI, 0.2], [0.32, 1.02], [-0.32, 1.02], [2.75, -0.35], [-2.75, -0.35], [PI, 1.0]].forEach(([a, e], i) => {
    const d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    const g = pen(thorns, INKS[i % INKS.length]);
    g.position.set(d.x * BODY.r[0] * 0.94, d.y * BODY.r[1] * 0.96, d.z * BODY.r[2] * 0.94);
    g.quaternion.setFromUnitVectors(Y, d);
  });
  // 꽃: 정수리에 꽃잎 여섯 (오므렸다 폈다)
  const flower = new THREE.Group();
  flower.position.y = BY + BODY.r[1] - 0.001;
  cactus.add(flower);
  add(sph(1, 14, 10).scale(0.0062, 0.005, 0.0062).translate(0, 0.004, 0), YOLK, flower, '꽃술', 0.0012);
  const petals = Array.from({ length: 6 }, (_, i) => {
    const r = new THREE.Group();
    r.rotation.y = (i / 6) * PI * 2;
    flower.add(r);
    const q = new THREE.Group();
    r.add(q);
    add(sph(1, 14, 10).scale(0.0068, 0.0024, 0.0098).translate(0, 0, 0.0115), PINK, q, '꽃잎', 0.0014);
    return q;
  });

  // ── 스킬로 날아가는 색연필 셋 (평소엔 숨김) ──
  const shots = [-1, 0, 1].map((k, i) => {
    const turn = new THREE.Group();
    turn.rotation.y = k * MON_SKILLS.seonin.gap;
    turn.position.y = 0.045;
    turn.visible = false;
    core.add(turn);
    const g = pen(turn, INKS[i * 2]);
    g.rotation.x = PI / 2;
    g.scale.setScalar(1.9);
    return { turn, g };
  });

  hooks.lie = 0.036;
  hooks.back = 0.02;
  hooks.topY = 0.14;
  hooks.bangX = 0;
  hooks.angerX = -0.045;
  hooks.sweatAt = [0.034, 0.095, 0.02];
  hooks.dust = 'sand';
  hooks.breath = 2.2;
  const chip = new THREE.ConeGeometry(0.0034, 0.014, 6), petal = new THREE.SphereGeometry(1, 10, 6).scale(0.0045, 0.001, 0.0062); // 빠지는 색연필 가시 · 꽃잎
  hooks.hitFx = () => C.chips(chip, INKS, core, 0.07, 5);
  hooks.dieFx = () => { C.chips(chip, INKS, core, 0.06, 6); C.chips(PEN[0][0], INKS, core, 0.08, 6); C.chips(petal, [PINK], core, 0.1, 4, 0.18); };

  // P 에 더하는 것: open 꽃 벌어짐 (0 오므림 ~ 1 활짝) · arm 팔 들기 · lean 선인장만 기울기 (앞 +) · puff 부풂 · shot 날아간 거리 (0~1, 음수면 숨김) · bare 가시 줄어듦
  hooks.pose = (P, { state, u, t, once }) => {
    Object.assign(P, { open: 0.35, arm: 0.06 * Math.sin(t * 1.9), lean: 0, tilt: 0.03 * Math.sin(t * 1.4), puff: 0, shot: -1, bare: 0 });
    if (state === 'idle') return false;
    if (state === 'walk') { // 통통: 웅크렸다 뛰고, 선인장이 뒤따라 출렁
      const c = (u * 2.1) % 1, j = seg(c, 0.2, 0.85);
      P.y = Math.sin(j * PI) * 0.013;
      P.sy = 1 - 0.09 * Math.sin(PI * seg(c, 0.85, 1.2)) - 0.07 * Math.sin(PI * seg(c, 0, 0.2)) + 0.05 * Math.sin(j * PI);
      P.tilt = 0.07 * Math.sin(u * 2.1 * PI);
      P.arm = 0.35 * Math.sin(j * PI);
      return true;
    }
    if (state === 'bloom') { // 몸을 움찔 오므렸다가 → 꽃이 활짝 → 살랑살랑 → 오므림
      const o = seg(u, 0.4, 0.75), off = smooth(seg(u, 1.9, 2.3));
      P.sy = 1 - 0.1 * Math.sin(PI * seg(u, 0.1, 0.42));
      P.open = (0.35 * (1 - smooth(seg(u, 0.1, 0.35))) + 1.05 * (o > 0 ? outBack(o) : 0)) * (1 - off) + 0.35 * off;
      P.arm = 0.6 * smooth(seg(u, 0.4, 0.7)) * (1 - off);
      P.tilt = 0.12 * Math.sin(u * 6) * smooth(seg(u, 0.7, 0.9)) * (1 - off);
      if (u > 0.45) { P.eyes = 'happy'; P.mouth = 'cat'; }
      if (once('p', 0.6)) for (let i = 0; i < 3; i++) C.drift(petal, PINK, C.at(flower, (i - 1) * 0.012, 0.01, 0), { life: 1.2, size: 0.8, v: new THREE.Vector3(0, 0.05, 0) });
      return true;
    }
    if (state === 'attack') { // 뒤로 젖혔다가 앞으로 콕 박치기 (0.47초)
      const wind = smooth(seg(u, 0, 0.3)) * (1 - seg(u, 0.3, 0.42)), hit = smooth(seg(u, 0.32, 0.47)) * (1 - smooth(seg(u, 0.66, 1.05)));
      P.rx = -0.22 * wind + 0.42 * hit;
      P.lean = -0.12 * wind + 0.2 * hit;
      P.z = 0.03 * hit;
      P.y = 0.012 * Math.sin(PI * seg(u, 0.3, 0.5)) + CUP.r2 * Math.abs(Math.sin(P.rx)); // 통 모서리로 서게 (땅에 안 박히게)
      P.arm = 0.7 * wind;
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24);
      if (once('hit', 0.47)) { C.dust(core, 0.004, 5, { size: 0.42, spread: 0.04 }); C.chips(chip, INKS, core, 0.09, 2, 0.2); }
      return true;
    }
    if (state === 'skill') { // 숨을 들이마셔 빵빵 → 부들부들 → 1.0초에 푸슝 (색연필 셋) → 홀쭉해져 휴
      const HIT = 1.0;
      const puff = smooth(seg(u, 0.05, 0.75)) * (1 - seg(u, HIT, HIT + 0.08));
      P.puff = 0.16 * puff - 0.09 * bounce(u - HIT, 5, 16);
      P.x = Math.sin(u * 60) * 0.0016 * smooth(seg(u, 0.5, 0.8)) * (u < HIT ? 1 : 0);
      P.lean = -0.1 * puff + 0.16 * Math.sin(PI * seg(u, HIT, HIT + 0.4));
      P.arm = 0.8 * puff;
      P.open = 0.35 - 0.3 * puff + 0.4 * Math.sin(PI * seg(u, HIT, HIT + 0.5));
      P.shot = u >= HIT && u < HIT + 0.3 ? seg(u, HIT, HIT + 0.3) : -1;
      P.bare = u >= HIT ? 1 - smooth(seg(u, HIT + 0.35, HIT + 0.8)) : 0; // 쏘고 나면 가시가 쏙 들어갔다 다시 돋음
      if (once('shoot', HIT)) C.dust(core, 0.004, 7, { size: 0.55, spread: 0.045 }); // 쏘는 힘에 통 둘레 모래가 밀려남
      P.eyes = u < HIT ? (u > 0.5 ? 'squint' : 'open') : u < HIT + 0.35 ? 'angry' : 'closed';
      P.mouth = u < HIT ? 'frown' : 'o';
      return true;
    }
    return false;
  };
  const S = 5.1 * 1.2; // 게임 배율(plaza-monsters SCALE) × KINDS.seonin.size — 색연필이 예고 띠 끝까지 날아가게
  hooks.apply = (P) => {
    cactus.rotation.set(P.lean + 0.1 * P.limp, 0, P.tilt - 0.3 * P.limp); // 쓰러지면 아래쪽 팔에 기대어 살짝 들림
    cactus.scale.set(1 + P.puff, 1 + P.puff * 0.7, 1 + P.puff);
    for (const { g, s } of arms) g.rotation.z = s * P.arm - (s > 0 ? 0.7 : 0.35) * P.limp;
    for (const q of petals) q.rotation.x = -1.15 + 1.05 * P.open; // 0 이면 오므려 위로, 1 이면 옆으로 활짝
    thorns.scale.setScalar(1 - 0.22 * P.bare);
    for (const { turn, g } of shots) {
      turn.visible = P.shot >= 0;
      if (turn.visible) { g.position.z = 0.03 + (P.shot * MON_SKILLS.seonin.len) / S; g.scale.setScalar(1.9 * (P.shot > 0.85 ? (1 - P.shot) / 0.15 + 0.01 : 1)); }
    }
  };
  return C.api;
}
