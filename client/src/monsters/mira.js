// 두루마리 미라냥: 모래바람 사막 잠든 유적 가장 깊은 곳(Lv50~)의 고양이 미라. 두루마리 휴지로 온몸을 감아 한쪽 귀·눈가·꼬리만 나와 있다
// 두 발로 뒤뚱뒤뚱, 한 손에 두루마리. 특기: 풀린 끝자락을 주섬주섬 다시 감기 · 공격: 두루마리로 콩 (0.47초에 닿음)
// 스킬: 두루마리를 볼링공처럼 굴려 쭉 펼침 (0.9초) → 1.4초 뒤 홱 되감음 (종이 길은 monskill.js)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, bounce, lerp, taperTube } from './forestkit.js';

export const MIRA_MOTIONS = {
  walk: { label: '걷기 (뒤뚱뒤뚱)', loop: true },
  wrap: { label: '다시 감기', dur: 2.8 },
  attack: { label: '공격 (두루마리 콩)', dur: 1.4 },
  skill: { label: '스킬 (두루마리 풀기)', dur: 3.2 }, // 0.9초에 펼치고 2.3초에 되감음
};
const TOP = 0.142, HIP = 0.022;

export function createMira({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '두루마리 미라냥', motions: MIRA_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0016 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, vertexColors: true });
  const PAPER = mat('#fbf6ea', 0.95), SHADE = mat('#ded3bd', 0.95), FUR = mat('#e9964a', 0.9), INNER = mat('#f7b9ac', 0.9), CARD = mat('#b98a5c', 0.9);
  const cP = new THREE.Color('#fbf6ea'), cE = new THREE.Color('#c9bb9f'), cF = new THREE.Color('#e9964a'), cD = new THREE.Color('#c06a2a');
  const ss = THREE.MathUtils.smoothstep;
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const paint = (g, f) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  // 감은 종이: 몸 겉에 비스듬한 단을 층층이 (단마다 끝이 살짝 튀어나오고 아래가 그늘짐)
  const wrap = (g, n, tilt, amp, y0, y1) => {
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = ((y + tilt * x + 0.35 * tilt * z - y0) / (y1 - y0)) * n, w = v - Math.floor(v), k = 1 + amp * (1 - w) - amp * 0.4;
      p.setXYZ(i, x * k, y, z * k);
      c.copy(cP).lerp(cE, 0.12 * w + 0.83 * ss(w, 0.74, 0.9));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };

  // 몸통
  const trunk = new THREE.Group();
  trunk.position.set(0, 0.045, 0);
  core.add(trunk);
  add(wrap(sph(1, 30, 60).scale(0.0262, 0.0295, 0.0235), 5, 0.35, 0.07, -0.0295, 0.0295), PAINT, trunk, '몸');
  // 다리 · 팔
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0122, HIP, 0);
    core.add(g);
    add(wrap(new THREE.CylinderGeometry(0.0092, 0.0098, 0.02, 14, 14).translate(0, -0.008, 0), 2.5, 0.3, 0.09, -0.018, 0.002), PAINT, g, '다리');
    add(sph(1, 16, 10).scale(0.0105, 0.0062, 0.0135).translate(0, -0.0158, 0.0032), PAPER, g, '발', 0.0016);
    return { g, s };
  });
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0235, 0.012, 0.002);
    trunk.add(g);
    add(wrap(new THREE.CapsuleGeometry(0.0074, 0.018, 6, 18).translate(0, -0.012, 0), 3.2, 0.35, 0.09, -0.03, 0.004), PAINT, g, '팔');
    add(sph(1, 14, 10).scale(0.0082, 0.0078, 0.0082).translate(0, -0.0265, 0), s > 0 ? FUR : PAPER, g, '손', 0.0016);
    return { g, s };
  });
  // 풀린 끝자락 (왼팔에서 늘어짐)
  const strip = (len, w) => { const g = new THREE.BoxGeometry(w, len, 0.0013, 1, 10, 1).translate(0, -len / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = -p.getY(i) / len; p.setZ(i, p.getZ(i) + Math.sin(v * 4) * 0.004); p.setX(i, p.getX(i) + Math.sin(v * 3) * 0.002); } g.computeVertexNormals(); return g; };
  const loose = add(strip(0.03, 0.0105), PAPER, arms[0].g, '끝자락', 0.0013);
  loose.position.set(-0.004, -0.024, 0.003);
  // 두루마리 (오른손): 하얀 통 + 종이 심
  const rollG = new THREE.Group();
  rollG.position.set(0.0125, -0.03, 0.006); // 손이 심에 안쪽에서 꽂힌 자리 (겹치면 손이 통 겉으로 삐져나옴)
  arms[1].g.add(rollG);
  const roll = new THREE.Group();
  rollG.add(roll);
  add(new THREE.CylinderGeometry(0.0172, 0.0172, 0.023, 28).rotateZ(PI / 2), PAPER, roll, '두루마리');
  for (const s of [-1, 1]) {
    add(new THREE.RingGeometry(0.0062, 0.0082, 20).rotateY(s * PI / 2).translate(s * 0.0118, 0, 0), CARD, roll, '종이 심', 0);
    add(new THREE.CircleGeometry(0.0062, 18).rotateY(s * PI / 2).translate(s * 0.0117, 0, 0), mat('#6a4a30', 1), roll, '심 구멍', 0);
    add(new THREE.RingGeometry(0.0118, 0.0126, 24).rotateY(s * PI / 2).translate(s * 0.0117, 0, 0), SHADE, roll, '감긴 결', 0);
  }

  // 머리: 종이로 감고 눈가만 털이 보임 · 한쪽 귀는 밖으로, 다른 귀는 종이 속에 볼록
  const head = new THREE.Group();
  head.position.set(0, 0.092, 0.003);
  core.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0365, 0.0305, 0.0305] };
  const hg = sph(1, 60, 70).scale(...HEAD.r); // 가로 칸은 이마 줄무늬가 또렷할 만큼
  {
    const p = hg.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = ((y - 0.32 * x + 0.12 * z + 0.0305) / 0.061) * 5.2, w = v - Math.floor(v), up = 0.0205 - 0.16 * x, dn = -0.0042 + 0.1 * x;
      const gap = ss(z, 0.004, 0.012) * ss(y, dn - 0.0012, dn + 0.0006) * (1 - ss(y, up - 0.0006, up + 0.0012)); // 눈가 틈
      const k = 1 + (0.06 * (1 - w) + 0.012) * (1 - gap);
      p.setXYZ(i, x * k, y, z * k);
      c.copy(cP).lerp(cE, 0.12 * w + 0.83 * ss(w, 0.74, 0.9)).lerp(cF, gap).lerp(cD, gap * 0.8 * (Math.abs(x) < 0.0022 || (Math.abs(Math.abs(x) - 0.007) < 0.0018) ? ss(y, 0.0135, 0.016) : 0));
      col.push(c.r, c.g, c.b);
    }
    hg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    hg.computeVertexNormals();
  }
  add(hg, PAINT, head, '머리');
  C.makeFace({ ...HEAD, r: HEAD.r.map((v) => v * 1.012) }, { eye: 0.0265, gap: 0.0165, y: 0.0075, mouthY: -0.0095, mouthW: 0.0145, mouth: 'cat', blush: [0.0245, -0.0025, 0.0125], mouthShape: { ...HEAD, r: HEAD.r.map((v) => v * 1.075) } });
  const earG = () => { const g = new THREE.ConeGeometry(0.0135, 0.026, 20, 4).scale(1, 1, 0.55), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + 0.25 * (0.5 - Math.abs(p.getY(i) / 0.026)))); g.computeVertexNormals(); return g; };
  const ear = new THREE.Group();
  ear.position.set(0.0235, 0.0275, -0.002);
  ear.rotation.z = -0.42;
  head.add(ear);
  add(earG(), FUR, ear, '귀');
  add(new THREE.ConeGeometry(0.0078, 0.0165, 16).scale(1, 1, 0.3).translate(0, -0.002, 0.0062), INNER, ear, '귀속', 0);
  const bump = add(wrap(sph(1, 16, 18).scale(0.0135, 0.0125, 0.0105), 2.4, 0.3, 0.08, -0.0125, 0.0125), PAINT, head, '감긴 귀');
  bump.position.set(-0.0225, 0.0265, -0.002);
  bump.rotation.z = 0.5;
  const flag = add(strip(0.026, 0.0085), PAPER, head, '머리 끝자락', 0.0013); // 뒤통수에서 나풀
  flag.position.set(-0.016, 0.012, -0.0285);
  flag.rotation.set(0.5, PI + 0.4, 0); // + 라야 머리 바깥으로 나풀 (- 면 머리 속으로 파고듦)

  // 꼬리: 종이 밖으로 나온 줄무늬 털 꼬리
  const tail = new THREE.Group();
  tail.position.set(0, 0.031, -0.02);
  core.add(tail);
  add(taperTube([[0, 0, 0.003], [0, 0.002, -0.014], [0.002, 0.014, -0.026], [0.004, 0.031, -0.028], [0.001, 0.044, -0.021]], (t) => 0.0062 * (1 - 0.15 * t) * Math.min(1, (1 - t) * 7 + 0.35), (c, t) => c.copy(cF).lerp(cD, (t * 6) % 1 > 0.62 ? 1 : 0), { n: 40, seg: 14, cap: true }), PAINT, tail, '꼬리');

  hooks.lie = 0.04;
  hooks.topY = 0.158;
  hooks.bangX = 0;
  hooks.angerX = -0.055;
  hooks.sweatAt = [0.042, 0.115, 0.02];
  hooks.dust = 'paper';
  hooks.breath = 2.4;
  const bit = new THREE.BoxGeometry(0.0145, 0.0012, 0.011);
  hooks.hitFx = () => C.chips(bit, [PAPER, SHADE], core, 0.07, 6);
  hooks.dieFx = () => C.chips(bit, [PAPER, SHADE, PAPER], core, 0.07, 12);

  // P 에 더하는 것: hx·hy·hz 머리 · step·gait 걸음 · la·ra 팔 들기 (앞으로 +) · lz 팔 벌리기 · roll 두루마리 돌림 · has 손에 두루마리 · tw 꼬리 · ear 귀
  let ph = 0;
  const G = C.walker(0.04);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hx: 0, hy: 0, hz: 0, step: ph, gait: 0, la: 0.85 + 0.06 * Math.sin(t * 2), ra: 0.55 + 0.05 * Math.sin(t * 2 + 1), lz: 0.14, roll: 0, has: 1, tw: 0.3 * Math.sin(t * 2.4), ear: 0, flap: Math.sin(t * 3) * 0.2 });
    if (state === 'idle') { const c = t % 5; P.hz = 0.16 * Math.sin(PI * 2 * seg(c, 1.4, 3.4)); P.ear = 0.4 * Math.sin(PI * 2 * seg(c, 3.8, 4.2)); return false; }
    if (state === 'walk') { ph += dt * 1.9 * G.rate; const w = Math.sin(ph * PI * 2); P.gait = G.amp; P.rz = 0.09 * w; P.hz = -0.06 * w; P.y = Math.abs(w) * 0.003; P.la = 1.25 + 0.12 * w; P.ra = 0.7 - 0.2 * w; P.flap = 0.45 * w; return true; }
    if (state === 'wrap') { // 끝자락을 보고 갸웃 → 팔을 빙빙 돌려 감음 → 탁탁
      const k = smooth(seg(u, 0.6, 0.85)) * (1 - smooth(seg(u, 1.9, 2.1)));
      P.hx = 0.35 * smooth(seg(u, 0.1, 0.4)) * (1 - smooth(seg(u, 1.9, 2.2))); P.hy = -0.35 * smooth(seg(u, 0.1, 0.4)) * (1 - smooth(seg(u, 1.9, 2.2)));
      P.la = 0.85 + 0.5 * k; P.ra = 0.8 + k * (0.55 + 0.5 * Math.sin(u * 17)); P.lz = 0.14 - k * (0.25 + 0.3 * Math.cos(u * 17)); P.roll = u * 9 * k;
      if (u > 2.1) { P.eyes = 'happy'; P.hz = 0.12 * Math.sin((u - 2.1) * 9); }
      return true;
    }
    if (state === 'attack') { // 두루마리를 번쩍 → 콩 (0.47초)
      const w = smooth(seg(u, 0, 0.28)) * (1 - seg(u, 0.32, 0.45)), h = smooth(seg(u, 0.32, 0.47)) * (1 - smooth(seg(u, 0.65, 1.1)));
      P.ra = 0.55 + 2.0 * w + 1.0 * h; P.rx = -0.16 * w + 0.26 * h; P.z = -0.008 * w + 0.036 * h; P.hx = 0.05 * h; P.la = 0.85 - 0.5 * h; P.eyes = 'angry'; P.mouth = 'grit'; P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24); if (once('hit', 0.47)) { C.dust(core, 0.004, 4, { look: 'sand', size: 0.4, spread: 0.035 }); C.chips(bit, [PAPER, SHADE], core, 0.05, 3, 0.2); }
      return true;
    }
    if (state === 'skill') { // 뒤로 쭉 뺐다가 → 0.9초에 볼링처럼 굴림 → 끝을 잡고 버팀 → 2.3초에 홱 당김 → 툭툭
      const HIT = 0.9, BACK = 2.3, w = smooth(seg(u, 0.05, 0.6)) * (1 - seg(u, HIT - 0.14, HIT)), h = smooth(seg(u, HIT - 0.14, HIT)) * (1 - smooth(seg(u, BACK - 0.05, BACK + 0.15))), pull = Math.sin(PI * seg(u, BACK - 0.1, BACK + 0.45));
      P.ra = 0.55 - 1.7 * w + 0.75 * h + 1.0 * pull; P.rx = -0.05 * w + 0.32 * h - 0.3 * pull; P.hx = -0.25 * h; P.la = 0.85 + 0.5 * w; P.z = -0.01 * w + 0.014 * h; P.has = u < HIT ? 1 : smooth(seg(u, BACK + 0.35, BACK + 0.5)); P.roll = u < HIT ? 0 : -8 * seg(u, BACK + 0.35, BACK + 0.8);
      if (u > HIT + 0.3 && u < BACK - 0.1) P.x = Math.sin(u * 32) * 0.0012;
      if (once('go', HIT)) { C.dust(core, 0.004, 4, { look: 'sand', size: 0.45, spread: 0.035 }); C.chips(bit, [PAPER, SHADE], core, 0.02, 4, 0.2); }
      P.eyes = u < BACK + 0.4 ? 'angry' : 'happy'; P.mouth = u < BACK + 0.4 ? 'grit' : 'cat';
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.la = P.ra = state === 'angry' ? 1.35 : 1.7; P.ear = -0.3; }
    return false;
  };
  hooks.apply = (P) => {
    trunk.rotation.z = 0;
    head.rotation.set(P.hx - 0.5 * P.rx, P.hy, P.hz);
    arms[0].g.rotation.set(-P.la, 0, -P.lz + 0.25 * P.limp); // 아래에 깔린 팔은 몸에 붙임
    arms[1].g.rotation.set(-P.ra, 0, P.lz + 0.6 * P.limp);
    rollG.rotation.x = P.ra; // 두루마리는 늘 가로로
    roll.rotation.x = P.roll;
    rollG.visible = P.has > 0.05;
    rollG.scale.setScalar(Math.max(0.05, P.has));
    loose.rotation.set(P.la * 0.95, 0, P.flap * 0.5);
    flag.rotation.x = 0.5 + P.flap * 0.4;
    ear.rotation.x = -0.3 * P.ear; ear.rotation.z = -0.42 - 0.35 * P.ear;
    tail.rotation.set(-0.4 * P.limp, 0, P.tw);
    for (const L of legs) { const p = (P.step + (L.s > 0 ? 0.5 : 0)) * PI * 2; L.g.rotation.x = Math.sin(p) * 0.5 * P.gait; L.g.position.y = HIP + 0.005 * Math.max(0, -Math.cos(p)) * P.gait; }
  };
  return C.api;
}
