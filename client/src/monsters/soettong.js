// 지우개 쇠똥구리: 모래바람 사막 잠든 유적(Lv48~)의 남빛 풍뎅이. 지우개 가루를 뭉친 큰 공을 뒷발로 밀고 다닌다
// 앞을 보고 걸으며 뒤의 공이 데굴데굴. 특기: 뒤돌아 공을 톡톡 다듬기 · 공격: 머리 뿔로 쿵 (0.47초에 닿음)
// 스킬: 홱 뒤돌아 뒷발로 공을 뻥 (0.9초에 공이 떠남. 굴러가는 공은 monskill.js) → 가루를 다시 뭉침
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, bounce, lerp, taperTube } from './forestkit.js';

export const SOETTONG_MOTIONS = {
  walk: { label: '걷기 (데굴데굴)', loop: true },
  polish: { label: '공 다듬기', dur: 2.8 },
  attack: { label: '공격 (뿔 쿵)', dur: 1.4 },
  skill: { label: '스킬 (가루 공 굴리기)', dur: 3.1 }, // 공이 떠나는 순간 0.9초
};
const TOP = 0.082, HIP = 0.021, BR = 0.037, BZ = -0.09; // BR·BZ: 공 반지름 · 공 자리

// 지우개 가루 공 (반지름 1): 하얀 공에 분홍·하늘·회색 가루가 숭숭. 굴러가는 공(monskill.js)도 같은 모양을 쓴다
export function crumbBall() {
  const col = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const base = new THREE.SphereGeometry(0.95, 26, 18), p = base.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.035 * Math.sin(x * 7 + y * 3) * Math.cos(z * 6 - y * 4); p.setXYZ(i, x * k, y * k, z * k); }
  base.computeVertexNormals();
  const parts = [col(base, '#f3efe6')], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 34; i++) { // 고르게 흩은 가루 (둥근 소시지 모양)
    const y = 1 - (2 * (i + 0.5)) / 34, r = Math.sqrt(1 - y * y), a = i * 2.39996, n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    parts.push(col(new THREE.CapsuleGeometry(0.075 + 0.02 * (i % 3), 0.16 + 0.05 * (i % 4), 3, 8).rotateZ(i * 1.7).applyQuaternion(q.setFromUnitVectors(up, n)).translate(n.x * 0.95, n.y * 0.95, n.z * 0.95), ['#f29bb0', '#8cc7e8', '#fffdf6', '#c9c3b6'][i % 4]));
  }
  return mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
}

export function createSoettong({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '지우개 쇠똥구리', motions: SOETTONG_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.0014 });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true });
  const SHELL = mat('#34569b', 0.25), DARK = mat('#22386a', 0.4), FACE = mat('#5f86c9', 0.45), GOLD = mat('#f0b93a', 0.3), LEG = mat('#2b437c', 0.5), CR = [mat('#f29bb0', 0.9), mat('#fffdf6', 0.9), mat('#8cc7e8', 0.9)];
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const bug = new THREE.Group();
  core.add(bug);

  // 등딱지: 둥근 돔 · 가운데 갈라진 줄 · 금빛 테 / 앞가슴
  add(sph(1, 34, 20).scale(0.0325, 0.0125, 0.0375).translate(0, 0.021, -0.012), DARK, bug, '배');
  add(new THREE.SphereGeometry(1, 36, 18, 0, PI * 2, 0, PI / 2).scale(0.036, 0.034, 0.04).translate(0, 0.0215, -0.013), SHELL, bug, '등딱지');
  add(new THREE.TorusGeometry(1, 0.085, 10, 48).rotateX(PI / 2).scale(0.0362, 0.036, 0.0402).translate(0, 0.0215, -0.013), GOLD, bug, '등딱지 테', 0.0012);
  { const pts = []; for (let i = 0; i <= 12; i++) { const a = 0.12 + (i / 12) * (PI * 0.72); pts.push([0, 0.0215 + Math.sin(a) * 0.0342, -0.013 - Math.cos(PI - a) * -0.0402]); } add(taperTube(pts.map(([x, y, z]) => [x, y, z]), () => 0.0012, (c) => c.set('#1b2c55'), { n: 30, seg: 6 }), PAINT, bug, '갈라진 줄', 0); }
  for (const s of [-1, 1]) for (const [y, z, r] of [[0.044, -0.004, 0.0052], [0.04, -0.028, 0.0042]]) { const m = add(sph(1, 12, 8).scale(r, 0.0024, r), GOLD, bug, '금점', 0); m.position.set(s * 0.0215, y + 0.0045, z); m.rotation.z = -s * 0.72; m.rotation.x = z < -0.02 ? -0.35 : 0.15; }
  add(sph(1, 28, 18).scale(0.0275, 0.0205, 0.0165).translate(0, 0.0285, 0.0225), SHELL, bug, '앞가슴');

  // 머리: 넓적한 얼굴 · 삽날 같은 금빛 뿔 다섯 · 더듬이
  const head = new THREE.Group();
  head.position.set(0, 0.0265, 0.036);
  bug.add(head);
  const HEAD = { parent: head, c: [0, 0, 0], r: [0.0245, 0.0195, 0.0175] };
  add(sph(1, 32, 22).scale(...HEAD.r), FACE, head, '머리');
  C.makeFace(HEAD, { eye: 0.0225, gap: 0.0135, y: 0.0015, mouthY: -0.0085, mouthW: 0.0125, blush: [0.0185, -0.0055, 0.0105] });
  { const sp = []; for (let i = -2; i <= 2; i++) sp.push(new THREE.ConeGeometry(0.0044, i ? 0.0125 : 0.0165, 10).translate(0, 0.006, 0).rotateX(0.5).rotateZ(-i * 0.42).translate(Math.sin(i * 0.42) * 0.0185, Math.cos(i * 0.42) * 0.0155, 0.0052)); add(mergeGeometries(sp), GOLD, head, '삽날 뿔', 0.0014); }
  const ants = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.0185, 0.0095, 0.004);
    head.add(g);
    add(taperTube([[0, 0, 0], [s * 0.008, 0.005, 0.003], [s * 0.0145, 0.004, 0.007]], () => 0.0014, (c) => c.set('#22386a'), { n: 8, seg: 6 }), PAINT, g, '더듬이', 0.001);
    add(sph(1, 10, 8).scale(0.0042, 0.003, 0.003).translate(s * 0.0165, 0.0038, 0.0078), GOLD, g, '더듬이 끝', 0.001);
    return { g, s };
  });

  // 다리 여섯: 밖으로 벌린 마디 둘
  const legs = [];
  for (const [i, z] of [0.018, -0.008, -0.032].entries()) for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(s * 0.0255, HIP, z);
    bug.add(g);
    const yaw = [0.55, 0, -0.6][i];
    const inner = new THREE.Group();
    inner.rotation.y = -s * yaw;
    g.add(inner);
    add(new THREE.CapsuleGeometry(0.0036, 0.012, 4, 8).rotateZ(PI / 2 + s * 0.25).translate(s * 0.007, 0.0015, 0), LEG, inner, '다리', 0.0014);
    add(new THREE.CapsuleGeometry(0.0031, 0.0165, 4, 8).rotateZ(s * 0.22).translate(s * 0.0165, -0.0085, 0), LEG, inner, '아랫다리', 0.0014);
    legs.push({ g, s, i, ph: (i + (s > 0 ? 1 : 0)) % 2 });
  }

  // 가루 공
  const ball = new THREE.Group();
  ball.position.set(0, BR, BZ);
  core.add(ball);
  const roll = new THREE.Group();
  ball.add(roll);
  add(crumbBall().scale(BR, BR, BR), PAINT, roll, '가루 공', 0.0018);

  hooks.lie = 0.04;
  hooks.back = 0.07;
  hooks.topY = 0.1;
  hooks.bangX = 0;
  hooks.angerX = -0.045;
  hooks.markZ = 0.03;
  hooks.sweatAt = [0.03, 0.055, 0.045];
  hooks.dust = 'sand';
  hooks.breath = 2.4;
  const crumb = new THREE.CapsuleGeometry(0.0028, 0.006, 3, 6);
  hooks.hitFx = () => C.chips(crumb, CR, core, 0.04, 5);
  hooks.dieFx = () => C.chips(crumb, CR, core, 0.04, 10);

  // P 에 더하는 것: hx·hy 머리 · step·gait 걸음 · roll 공 구른 각 · ball 공 크기 · bz 공 앞뒤 · kick 뒷다리 차기 · lift 엉덩이 들기 · ant 더듬이
  let ph = 0, turn = 0;
  const G = C.walker(0.055);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { hx: 0, hy: 0, step: ph, gait: 0, roll: turn, ball: 1, bz: 0, kick: 0, lift: 0, spin: 0, bugZ: 0, pat: 0, hz: 0, ant: 0.15 * Math.sin(t * 3.1) });
    if (state === 'idle') { const c = t % 5; P.hy = 0.45 * Math.sin(PI * 2 * seg(c, 2, 4)); P.ant += 0.4 * Math.sin(PI * 3 * seg(c, 0.6, 1.4)); return false; }
    if (state === 'walk') { ph += dt * 2.6 * G.rate; turn += dt * 1.3 * G.rate * G.amp; P.gait = G.amp; P.lift = 0.1; P.y = Math.abs(Math.sin(ph * PI * 2)) * 0.0016; P.hx = 0.05 * Math.sin(ph * PI * 4); return true; }
    if (state === 'polish') { // 뒤돌아 앞발로 공을 톡톡 → 갸웃 → 만족
      const k = smooth(seg(u, 0.05, 0.45)) * (1 - smooth(seg(u, 2.25, 2.7)));
      P.spin = PI * k; P.bugZ = 0.013 * k; P.hx = 0.12 * k + 0.12 * Math.abs(Math.sin(u * 13)) * (u > 0.5 && u < 1.5 ? 1 : 0); P.pat = u > 0.5 && u < 1.5 ? Math.sin(u * 13) : 0;
      P.roll = turn + 1.2 * smooth(seg(u, 0.5, 1.5)); P.hz = 0.3 * Math.sin(PI * 2 * seg(u, 1.55, 2.2));
      if (u > 1.5) { P.eyes = 'happy'; P.mouth = 'cat'; }
      if (once('p1', 0.7) || once('p2', 1.1)) C.fall(crumb, CR[Math.floor(Math.random() * 3)], C.at(ball, 0, 0.02, 0.02), new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.3, 0.1), { life: 0.8, outline: false });
      return true;
    }
    if (state === 'attack') { // 몸을 낮춰 뒤로 → 뿔로 퍼올리듯 쿵 (0.47초)
      const w = smooth(seg(u, 0, 0.27)) * (1 - seg(u, 0.3, 0.42)), h = smooth(seg(u, 0.3, 0.47)) * (1 - smooth(seg(u, 0.65, 1.1)));
      P.bugZ = -0.012 * w + 0.045 * h; P.hx = 0.5 * w - 0.55 * h; P.lift = 0.14 * w - 0.12 * h; P.eyes = 'angry'; P.mouth = 'grit'; P.sy *= 1 - 0.1 * bounce(u - 0.47, 8, 24); if (once('hit', 0.47)) { C.dust(core, 0.004, 4, { size: 0.4, spread: 0.045 }); C.chips(crumb, CR, core, 0.03, 3, 0.2); }
      return true;
    }
    if (state === 'skill') { // 뒤돎(공이 앞으로) → 엉덩이를 들고 → 0.9초에 뻥 → 돌아봄 → 가루를 다시 뭉침
      const HIT = 0.9, t1 = smooth(seg(u, 0.05, 0.4)) * (1 - smooth(seg(u, 1.5, 1.95)));
      P.ry = PI * t1; const aim = smooth(seg(u, 0.4, 0.75)) * (1 - smooth(seg(u, 1.2, 1.5)));
      P.lift = 0.3 * aim; P.kick = -0.5 * aim * (1 - seg(u, HIT - 0.12, HIT)) + 1.2 * Math.sin(PI * seg(u, HIT - 0.1, HIT + 0.3)); P.bugZ = 0.014 * aim; P.x = Math.sin(u * 36) * 0.002 * aim * (u < HIT ? 1 : 0);
      P.ball = u < HIT ? 1 + 0.06 * aim : smooth(seg(u, 2.2, 2.75)) + 0.12 * Math.sin(PI * seg(u, 2.6, 2.9)); P.roll = turn + 6 * seg(u, 2.2, 2.9);
      if (once('go', HIT)) { C.dust(core, 0.004, 5, { size: 0.5, spread: 0.04 }); C.chips(crumb, CR, core, 0.02, 6, 0.25); } // 뒷발에 차인 모래와 지우개 가루
      P.eyes = u < 1.5 ? 'angry' : u > 2.7 ? 'happy' : 'open'; P.mouth = u < 1.5 ? 'grit' : 'cat';
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.ant = 0.6; P.lift = state === 'angry' ? 0.12 : 0; }
    return false;
  };
  hooks.apply = (P) => {
    bug.position.z = P.bugZ ?? 0;
    bug.rotation.set(P.lift, P.spin ?? 0, 0);
    bug.position.y = 0.03 * Math.max(0, P.lift);
    head.rotation.set(P.hx - 0.6 * P.lift, P.hy, P.hz ?? 0);
    for (const { g, s } of ants) g.rotation.set(-P.ant, 0, s * (0.2 * P.ant - 0.5 * P.limp));
    for (const L of legs) {
      const p = (P.step + L.ph * 0.5) * PI * 2;
      L.g.rotation.y = L.s * Math.sin(p) * 0.32 * P.gait;
      L.g.rotation.z = L.s * (0.3 * Math.max(0, -Math.cos(p)) * P.gait - 0.5 * P.limp);
      L.g.rotation.x = L.i === 2 ? P.kick : L.i === 0 ? -0.7 * Math.abs(P.pat ?? 0) * (L.s * (P.pat ?? 0) > 0 ? 1 : 0.2) : 0;
    }
    const bk = P.ball * (1 - smooth(seg(P.limp, 0.1, 0.8))); // 쓰러지면 공이 바스러지듯 작아짐
    ball.visible = bk > 0.02;
    ball.scale.setScalar(Math.max(0.02, bk));
    ball.position.set(0, BR * Math.max(0.02, bk), BZ + lerp(0, 0.02, 1 - Math.min(1, bk)));
    roll.rotation.x = P.roll;
  };
  return C.api;
}
