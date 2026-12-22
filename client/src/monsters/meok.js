// 먹물 벼루: 안개 늪 버들 웅덩이(Lv28~)의 네모난 검은 벼루(학용품). 앞쪽에 오목한 연지(먹물 고인 곳), 등에 먹 한 자루를 꽂고 다닌다
// 짧은 네 발로 뒤뚱뒤뚱. 특기: 먹을 앞뒤로 쓱쓱 갈아 먹물을 만듦 · 공격: 몸을 기울여 먹물을 찍 쏨 (0.47초에 닿음)
// 스킬 '먹물 웅덩이': 뒤로 기울여 먹물을 모았다가 앞쪽 세 방향으로 촥 뿌림 (1.0초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createCritter, PI, seg, smooth, wobble, bounce, outBack } from './forestkit.js';
import { angerPulse } from './anger.js';

export const MEOK_MOTIONS = {
  walk: { label: '걷기 (뒤뚱뒤뚱)', loop: true },
  grind: { label: '먹 갈기', dur: 2.6 },
  attack: { label: '공격 (먹물 찍)', dur: 1.4 },
  skill: { label: '스킬 (먹물 웅덩이)', dur: 2.3 }, // 닿는 순간 1.0초 (monskill.js SKILL_HIT)
};

const TOP = 0.112;
const W = 0.034, H = 0.025, D = 0.046; // 벼루 반너비 · 높이 · 반길이
const FOOT_H = 0.008; // 받침발 높이
const Y0 = FOOT_H + H; // 윗면 높이

export function createMeok({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '먹물 벼루', motions: MEOK_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const PAINT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, vertexColors: true });
  const RIM = mat('#4a4e59', 0.72);
  const CARVE = mat('#5d6270', 0.7);
  const PLAIN = mat('#3b3f4a', 0.45); // 먹 가는 바닥(연당): 물기에 젖어 살짝 윤
  const INK = new THREE.MeshStandardMaterial({ color: '#0b0c13', roughness: 0.06, metalness: 0.15 });
  const STICK = new THREE.MeshStandardMaterial({ color: '#1d1f27', roughness: 0.35, metalness: 0.05 });
  const GOLD = mat('#d4aa4c', 0.35);
  const FOOT = mat('#33363f', 0.8);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rrect = (w, d, r) => { // 모서리 둥근 네모 (xz 평면용, 가운데 기준)
    const sh = new THREE.Shape();
    sh.moveTo(-w + r, -d); sh.lineTo(w - r, -d); sh.quadraticCurveTo(w, -d, w, -d + r);
    sh.lineTo(w, d - r); sh.quadraticCurveTo(w, d, w - r, d); sh.lineTo(-w + r, d);
    sh.quadraticCurveTo(-w, d, -w, d - r); sh.lineTo(-w, -d + r); sh.quadraticCurveTo(-w, -d, -w + r, -d);
    return sh;
  };

  const slab = new THREE.Group();
  core.add(slab);
  // ── 몸통: 모서리 둥근 검푸른 돌. 군데군데 옅은 돌 얼룩과 결 ──
  const STONE_A = new THREE.Color('#3a3e49'), STONE_B = new THREE.Color('#4b505d'), STONE_C = new THREE.Color('#2d3039');
  const body = new RoundedBoxGeometry(W * 2, H, D * 2, 4, 0.0065).translate(0, FOOT_H + H / 2, 0);
  {
    const P = body.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const n = Math.sin(x * 210 + z * 90) * Math.sin(z * 170 - y * 120) + 0.5 * Math.sin((x + z) * 400 + y * 300);
      c.copy(STONE_A).lerp(STONE_B, THREE.MathUtils.clamp(n * 0.45, 0, 1)).lerp(STONE_C, THREE.MathUtils.clamp(-n * 0.35, 0, 1));
      if (y < FOOT_H + 0.004) c.lerp(STONE_C, 0.5); // 아래쪽은 그늘져 어둡게
      col.set([c.r, c.g, c.b], i * 3);
    }
    body.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  add(body, PAINT, slab, '벼루');
  // ── 윗면: 테두리(턱) 안쪽에 먹 가는 바닥, 앞쪽엔 먹물이 고이는 둥근 못(연지), 맨 앞 턱엔 구름 무늬 ──
  const FRONT_RIM = 0.013, SIDE_RIM = 0.0055;
  const innerW = W - SIDE_RIM, innerD = D - (FRONT_RIM + SIDE_RIM) / 2, innerZ = -(FRONT_RIM - SIDE_RIM) / 2;
  {
    const sh = rrect(W - 0.0015, D - 0.0015, 0.0055);
    const hole = rrect(innerW, innerD, 0.004);
    const hp = new THREE.Path(hole.getPoints(32).map((p) => new THREE.Vector2(p.x, p.y + innerZ * -1)).reverse());
    sh.holes.push(hp);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0035, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 10 });
    g.rotateX(-PI / 2).translate(0, Y0 - 0.0012, 0); // shape 의 y → -z 가 되므로 위에서 innerZ 부호를 뒤집어 둠
    add(g, RIM, slab, '턱', 0.0009);
  }
  // 연지: 앞쪽 둥근 못. 돌 턱(입술)으로 둘러싸고 그 안에 반짝이는 먹물
  const WELL_Z = innerZ + innerD - 0.0125, WELL_R = [0.02, 0.0105];
  { // 먹 가는 바닥(연당): 못 자리는 구멍을 뚫어 둠
    const sh = rrect(innerW, innerD, 0.004);
    const hole = new THREE.Path();
    hole.absellipse(0, -(WELL_Z - innerZ), WELL_R[0], WELL_R[1], 0, PI * 2, true);
    sh.holes.push(hole);
    add(new THREE.ShapeGeometry(sh, 16).rotateX(-PI / 2).translate(0, Y0 + 0.0004, innerZ), PLAIN, slab, '연당', 0);
  }
  const lip = add(new THREE.TorusGeometry(1, 0.11, 8, 40).rotateX(PI / 2).scale(WELL_R[0], 0.012, WELL_R[1]), RIM, slab, '못 턱', 0.0008);
  lip.position.set(0, Y0 + 0.0012, WELL_Z);
  const well = add(new THREE.CylinderGeometry(1, 0.85, 0.004, 32).scale(WELL_R[0] * 0.92, 1, WELL_R[1] * 0.9), mat('#08090e', 0.4), slab, '못', 0);
  well.position.set(0, Y0 - 0.0019, WELL_Z);
  const pool = add(new THREE.CircleGeometry(1, 32).rotateX(-PI / 2).scale(WELL_R[0] * 0.92, 1, WELL_R[1] * 0.9), INK, slab, '먹물', 0);
  pool.position.set(0, Y0 + 0.0009, WELL_Z);
  const shine = add(new THREE.CircleGeometry(1, 16).rotateX(-PI / 2).scale(0.0055, 1, 0.0009), mat('#56607c', 0.2), slab, '먹물 빛', 0); // 먹물 위 가는 반짝임 (크고 하야면 못이 눈알처럼 보여서 가늘고 어둡게)
  shine.position.set(-0.006, Y0 + 0.0011, WELL_Z - 0.004);
  shine.rotation.y = 0.3;
  const RIPPLE = new THREE.MeshBasicMaterial({ color: '#5a6380', transparent: true, opacity: 0, depthWrite: false });
  const ripple = add(new THREE.RingGeometry(0.85, 1, 32).rotateX(-PI / 2), RIPPLE, slab, '물결', 0);
  ripple.position.set(0.003, Y0 + 0.0012, WELL_Z);
  // 윗면 돋을새김: 먹 가는 바닥 뒤쪽 왼편에 매화 가지 한 줄기 (굽은 가지 · 다섯 잎 꽃 셋 · 봉오리 둘)
  {
    const RELIEF = mat('#474c58', 0.72), PETAL = mat('#505663', 0.68), PISTIL = mat('#3c404b', 0.75); // 벼루와 같은 돌빛 (조금만 밝게 돋움)
    const RY = Y0 + 0.0004; // 바닥 높이
    const branch = (pts, r0, r1) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, RY + 0.0006, z)));
      const g = new THREE.TubeGeometry(curve, 24, 1, 8);
      const P = g.attributes.position; // 굵기를 끝으로 갈수록 가늘게
      const N = 25, R = 9;
      for (let a = 0; a < N; a++) {
        const c = curve.getPoint(a / 24), rr = r0 + (r1 - r0) * (a / 24);
        for (let b = 0; b < R; b++) { const k = a * R + b; P.setXYZ(k, c.x + (P.getX(k) - c.x) * rr, c.y + (P.getY(k) - c.y) * rr * 0.7, c.z + (P.getZ(k) - c.z) * rr); }
      }
      g.computeVertexNormals();
      add(g, RELIEF, slab, '매화 가지', 0.0005);
    };
    branch([[-0.027, -0.039], [-0.02, -0.03], [-0.016, -0.02], [-0.008, -0.011], [-0.001, -0.004]], 0.0013, 0.0006);
    branch([[-0.018, -0.026], [-0.024, -0.017], [-0.026, -0.009]], 0.0009, 0.0005);
    const blossom = (x, z, r, rot) => {
      const f = new THREE.Group();
      f.position.set(x, RY + 0.0008, z);
      f.rotation.y = rot;
      slab.add(f);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * PI * 2;
        const pt = add(new THREE.SphereGeometry(1, 12, 8).scale(r * 0.52, r * 0.22, r * 0.46), PETAL, f, '매화', 0.0004);
        pt.position.set(Math.cos(a) * r * 0.55, 0, Math.sin(a) * r * 0.55);
        pt.rotation.y = -a;
      }
      add(new THREE.SphereGeometry(r * 0.24, 10, 8).scale(1, 0.7, 1), PISTIL, f, '꽃술', 0).position.y = r * 0.15;
    };
    blossom(-0.016, -0.027, 0.0058, 0.2);
    blossom(-0.006, -0.012, 0.0052, 1.0);
    blossom(-0.025, -0.011, 0.0046, 0.5);
    for (const [x, z] of [[-0.001, -0.004], [-0.027, -0.021]]) add(new THREE.SphereGeometry(0.0017, 10, 8).scale(1, 0.8, 1.2), PETAL, slab, '봉오리', 0.0004).position.set(x, RY + 0.001, z);
  }
  // 앞 모서리로 흘러내린 먹물 한 줄기
  const drip = add(new THREE.CapsuleGeometry(0.0011, 0.006, 4, 8).scale(1, 1, 0.5), INK, slab, '흘린 먹물', 0.0005);
  drip.position.set(-W + 0.008, Y0 - 0.0035, D + 0.0002);
  add(new THREE.SphereGeometry(0.0017, 10, 8).scale(1, 1.15, 0.45), INK, slab, '흘린 먹물', 0.0005).position.set(-W + 0.008, Y0 - 0.0075, D + 0.0003);
  // 얼굴: 앞면(돌)에 바로. 검은 돌이라 흰자를 둘러 또렷하게
  C.makeFace({ parent: slab, c: [0, FOOT_H + H * 0.5, D - 0.002], r: [W, H * 0.5, 0.0055] }, { eye: 0.0105, gap: 0.0105, y: FOOT_H + H * 0.56, mouthY: FOOT_H + H * 0.27, mouthW: 0.0075, blush: [0.0205, FOOT_H + H * 0.36, 0.0095], sclera: 1.08 });
  // ── 먹: 연당 뒤쪽에 비스듬히 선 검은 먹 한 자루. 금빛 테두리 도장 · 구름 그림, 아래 끝은 갈려서 젖어 반짝 ──
  const stick = new THREE.Group();
  stick.position.set(0.019, Y0, -0.011); // 구름이 가리지 않게 한쪽으로 비켜 섬
  slab.add(stick);
  add(new RoundedBoxGeometry(0.0135, 0.062, 0.0078, 2, 0.0016).translate(0, 0.031, 0), STICK, stick, '먹');
  add(new THREE.BoxGeometry(0.0137, 0.006, 0.008).translate(0, 0.003, 0), INK, stick, '먹 끝', 0); // 갈린 끝: 젖어 반짝
  add(new THREE.BoxGeometry(0.0095, 0.024, 0.0004).translate(0, 0.036, 0.004), GOLD, stick, '먹 도장', 0.0004); // 앞면 금빛 테두리
  add(new THREE.BoxGeometry(0.0072, 0.0214, 0.0005).translate(0, 0.036, 0.0041), STICK, stick, '먹 도장 속', 0);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.0042, 0.0016, 0.0005).translate(0, 0.0295 + i * 0.0065, 0.0044), GOLD, stick, '먹 글씨', 0); // 금빛 글씨 셋
  add(new THREE.TorusGeometry(0.0022, 0.0005, 6, 14, PI * 1.4).translate(0, 0.054, 0.0042), GOLD, stick, '먹 구름', 0);
  stick.rotation.x = -0.45;
  // 먹 끝 둘레의 젖은 자국 (갈아 낸 먹물이 번진 곳)
  const wet = add(new THREE.CircleGeometry(1, 20).rotateX(-PI / 2).scale(0.011, 1, 0.009), INK, slab, '젖은 자국', 0);
  wet.position.set(0.019, Y0 + 0.0006, -0.009);
  // 받침발: 모서리 둥근 짧은 돌 발 넷
  const feet = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const f = add(new RoundedBoxGeometry(0.013, FOOT_H + 0.002, 0.013, 2, 0.003), FOOT, slab, '발'); // 몸통과 같이 기울도록 벼루에 붙임
    f.userData.home = [sx * (W - 0.0095), FOOT_H / 2, sz * (D - 0.012)];
    return f;
  });

  hooks.lie = 0.035;
  hooks.topY = TOP;
  hooks.sweatAt = [0.035, 0.05, 0.03];
  hooks.breath = 2.0;
  // ── 먹물 튐: 반들반들한 먹물 방울이 날아가는 쪽으로 길게 늘어지며 날아가, 바닥에 톡 떨어지면 동그랗게 번진 먹 자국이 됨
  //    (가운데 웅덩이 + 둘레로 튄 작은 점들) → 잠시 남았다가 스며 사라짐 ──
  const DROP_M = new THREE.MeshStandardMaterial({ color: '#07080d', roughness: 0.08, metalness: 0.2 }); // 젖어 반들반들
  const SPOT_M = new THREE.MeshStandardMaterial({ color: '#0a0b12', roughness: 0.12, metalness: 0.15, transparent: true, opacity: 1, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const dropGeo = (() => { // 앞은 동글, 뒤로 매끈하게 가늘어지는 물방울
    const r = 0.0045, L = 0.012, pts = [];
    for (let i = 0; i <= 8; i++) { const a = PI - (i / 8) * (PI / 2); pts.push(new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r)); }
    for (let i = 1; i <= 10; i++) { const f = i / 10; pts.push(new THREE.Vector2(Math.max(0.0003, r * Math.pow(1 - f, 1.6)), f * L)); }
    pts.push(new THREE.Vector2(0, L + 0.0004));
    return new THREE.LatheGeometry(pts, 12);
  })();
  const spots = [0, 1, 2].map((seed) => { // 바닥 먹 자국: 둥글게 번진 웅덩이 (가장자리가 살짝 물결) + 둘레로 튄 점
    const sh = new THREE.Shape(), N = 32;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * PI * 2, r = 1 + 0.08 * Math.sin(a * 2 + seed * 2) + 0.05 * Math.sin(a * 3 + seed);
      i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const g = [new THREE.ShapeGeometry(sh, 4)];
    for (let d = 0; d < 5; d++) { const a = seed * 1.9 + d * 1.35, rr = 1.45 + 0.35 * ((d * 7 + seed) % 3); const c = new THREE.CircleGeometry(0.12 + 0.07 * ((d + seed) % 3), 10); c.translate(Math.cos(a) * rr, Math.sin(a) * rr, 0); g.push(c); }
    return mergeGeometries(g).rotateX(-PI / 2);
  });
  const SHINE_M = mat('#7f8aa8', 0.2);
  const inks = [];
  const kk = () => (C.fx.parent === C.root ? 1 : C.root.scale.x);
  const floorAt = () => (C.fx.parent === C.root ? 0 : C.root.position.y);
  const UP = new THREE.Vector3(0, 1, 0);
  const fling = (pos, v, size = 1) => {
    const m = new THREE.Mesh(dropGeo, DROP_M);
    m.userData.noOutline = true;
    m.castShadow = false;
    m.position.copy(pos);
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 6, 4), SHINE_M); // 방울 위 반짝 점
    hi.position.set(-0.0017, -0.0012, 0.0017);
    hi.userData.noOutline = true;
    m.add(hi);
    m.scale.setScalar(size * kk()); // 첫 화면부터 제 크기
    C.fx.add(m);
    inks.push({ m, hi, v: v.clone().multiplyScalar(kk()), size: size * kk(), age: 0, pool: null });
  };
  let lastT = null;
  const stepInk = (t) => {
    const dt = lastT === null ? 0 : Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    stepPools(dt);
    for (let i = inks.length - 1; i >= 0; i--) {
      const d = inks[i], m = d.m;
      d.age += dt;
      if (d.pool === null) {
        d.v.y -= 1.8 * kk() * dt;
        m.position.addScaledVector(d.v, dt);
        const sp = d.v.length() / kk(), st = Math.min(1.3, sp * 2);
        m.quaternion.setFromUnitVectors(UP, d.v.clone().normalize().negate()); // 날아가는 쪽으로 길쭉
        m.scale.set(d.size / (1 + st * 0.25), d.size * (0.5 + st), d.size / (1 + st * 0.25));
        if (m.position.y < floorAt() + 0.001 * kk() || d.age > 2) { // 톡 → 바닥에 번짐
          m.remove(d.hi);
          m.geometry = spots[i % 3];
          m.material = SPOT_M.clone();
          m.quaternion.setFromAxisAngle(UP, Math.random() * PI * 2);
          m.position.y = floorAt() + 0.0025 * kk() + (i % 8) * 0.0001 * kk();
          m.renderOrder = 2;
          d.pool = 0;
          m.scale.setScalar(1e-4);
          continue;
        }
      } else {
        d.pool += dt;
        const r = d.size * 0.0055 * (1 - Math.exp(-d.pool * 10)) * (1 + 0.15 * Math.exp(-d.pool * 6)); // 톡 떨어져 번짐
        m.scale.set(Math.max(1e-4, r), 1, Math.max(1e-4, r));
        m.material.opacity = d.pool > 1.8 ? Math.max(0, 1 - (d.pool - 1.8) / 0.7) : 1; // 스며 사라짐
        if (m.material.opacity <= 0) { C.fx.remove(m); m.material.dispose(); inks.splice(i, 1); }
      }
    }
  };
  // 한 방향으로 먹물 줄기를 쏨 (a: 앞에서 옆으로 돈 각도)
  const jet = (a, n, speed, size = 1, from = C.at(slab, 0, Y0 + 0.004, WELL_Z + 0.008)) => {
    const f = C.forward();
    const dx = f.x * Math.cos(a) + f.z * Math.sin(a), dz = -f.x * Math.sin(a) + f.z * Math.cos(a);
    for (let i = 0; i < n; i++) {
      const sp = speed * (0.55 + 0.6 * (i / Math.max(1, n - 1))) + Math.random() * 0.04, side = (Math.random() - 0.5) * 0.05;
      fling(from, new THREE.Vector3(dx * sp - dz * side, 0.28 + Math.random() * 0.14, dz * sp + dx * side), size * (0.6 + Math.random() * 0.6));
    }
  };
  const around = (n, speed, size = 1) => { // 둘레로 톡톡
    const c = C.at(slab, 0, Y0 + 0.004, WELL_Z);
    for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, sp = speed * (0.4 + Math.random() * 0.7); fling(c, new THREE.Vector3(Math.cos(a) * sp, 0.3 + Math.random() * 0.3, Math.sin(a) * sp), size * (0.5 + Math.random() * 0.6)); }
  };
  const chip = new THREE.BoxGeometry(0.006, 0.004, 0.006);
  hooks.hitFx = () => around(5, 0.22, 0.8);
  hooks.dieFx = () => { C.chips(chip, [RIM, FOOT], slab, 0.03, 6); around(8, 0.3, 1); };
  // 스킬: 앞쪽 세 방향(왼앞·앞·오른앞)으로 먹물을 촥
  // 먹물 웅덩이: 뿌린 먹물이 앞쪽 바닥에 떨어지며 넓고 반들반들한 웅덩이로 쫙 퍼짐 (물결이 둥글게 번짐) → 잠시 고였다가 스며 사라짐
  const POOL_M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.03, metalness: 0.35, transparent: true, opacity: 1, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); // 고인 먹: 가운데 새까맣고 가장자리 쪽빛, 볼록해서 반들반들 빛이 맺힘
  const WAVE_M = new THREE.MeshBasicMaterial({ color: '#46507a', transparent: true, opacity: 0.45, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
  const edgeR = (a, seed = 0) => 1 + 0.06 * Math.sin(a * 2 + 1 + seed) + 0.035 * Math.sin(a * 3 + seed * 2); // 매끈하게 둥근 가장자리
  const disc = (rOf, rings, colorOf) => { // 가운데서 가장자리까지 고리 여러 겹으로 된 둥근 판 (높이 · 색을 고리마다 줌)
    const N = 56, pos = [], col = [], idx = [];
    pos.push(0, 0, 0); col.push(...colorOf(0));
    for (let r = 1; r <= rings; r++) {
      const f = r / rings;
      for (let i = 0; i < N; i++) { const a = (i / N) * PI * 2, rr = rOf(a) * f; pos.push(Math.cos(a) * rr * 1.15, 0, Math.sin(a) * rr); col.push(...colorOf(f)); }
    }
    for (let i = 0; i < N; i++) idx.push(0, 1 + ((i + 1) % N), 1 + i);
    for (let r = 1; r < rings; r++) for (let i = 0; i < N; i++) {
      const a0 = 1 + (r - 1) * N + i, a1 = 1 + (r - 1) * N + ((i + 1) % N), b0 = a0 + N, b1 = a1 + N;
      idx.push(a0, a1, b1, a0, b1, b0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, colorOf(0).length));
    g.setIndex(idx);
    return g;
  };
  const C_IN = new THREE.Color('#030308'), C_OUT = new THREE.Color('#161a2e');
  const ss = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const POOL_EDGE = 1.12; // 고인 먹(0~1) 바깥으로 번진 띠까지의 반지름
  const poolGeo = (() => { // 한 장으로: 가운데 새까맣게 → 가장자리 쪽빛 → 바깥으로 갈수록 흐려져 땅에 스며듦 (끊김 없이 부드럽게)
    const g = disc((a) => edgeR(a) * POOL_EDGE, 20, (f) => {
      const c = C_IN.clone().lerp(C_OUT, ss(f, 0.55, 0.92));
      return [c.r, c.g, c.b, 1 - ss(f, 0.84, 1)];
    });
    const P = g.attributes.position;
    for (let k = 0; k < P.count; k++) { // 볼록한 먹물 (번진 띠는 땅에 붙어 납작)
      const x = P.getX(k) / 1.15, z = P.getZ(k), f = Math.hypot(x, z) / (edgeR(Math.atan2(z, x)) * POOL_EDGE);
      P.setY(k, 0.045 * (1 - ss(f, 0.55, 0.92)));
    }
    g.computeVertexNormals();
    return g;
  })();
  const waveGeo = new THREE.RingGeometry(0.96, 1, 48).rotateX(-PI / 2);
  const dotGeo = new THREE.SphereGeometry(1, 10, 6, 0, PI * 2, 0, PI / 2); // 웅덩이 둘레의 동그란 먹 방울 (반구)
  const DOT_M = new THREE.MeshStandardMaterial({ color: '#05060c', roughness: 0.04, metalness: 0.35, transparent: true, opacity: 1 });
  const POOL_R = 0.06, POOL_D = 0.11; // 웅덩이 반지름 · 벼루 앞으로 떨어진 거리
  const pools = [];
  const makePool = () => {
    const f = C.forward(), c = C.at(slab, 0, 0, 0), k = kk();
    const g = new THREE.Group();
    g.position.set(c.x + f.x * POOL_D * k, floorAt() + 0.0022 * k, c.z + f.z * POOL_D * k);
    g.rotation.y = Math.atan2(f.x, f.z);
    const pool = new THREE.Group();
    const ink = new THREE.Mesh(poolGeo, POOL_M.clone());
    ink.scale.y = 0.06; // 볼록한 정도 (반지름에 견줘 아주 얇게)
    ink.renderOrder = 4;
    pool.add(ink);
    for (let n = 0; n < 7; n++) { // 가장자리 바깥에 톡톡 떨어진 먹 방울
      const a = n * 0.9 + Math.random() * 0.5, rr = edgeR(a) * (1.2 + Math.random() * 0.3), sz = 0.05 + Math.random() * 0.05;
      const d = new THREE.Mesh(dotGeo, DOT_M.clone());
      d.scale.set(sz, sz * 0.35, sz);
      d.position.set(Math.cos(a) * rr * 1.15, 0, Math.sin(a) * rr);
      pool.add(d);
    }
    pool.traverse((m) => { m.userData.noOutline = true; });
    const shine = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#59627f', transparent: true, opacity: 0.18, depthWrite: false })); // 하늘이 비친 반들 자국
    shine.scale.set(0.25, 1, 0.06); shine.position.set(-0.3, 0.004, -0.25); shine.rotation.y = 0.3;
    shine.userData.noOutline = true; shine.renderOrder = 5;
    pool.add(shine);
    g.add(pool);
    const waves = [0, 1, 2].map(() => { const w = new THREE.Mesh(waveGeo, WAVE_M.clone()); w.userData.noOutline = true; w.renderOrder = 4; w.position.y = 0.0012; w.visible = false; g.add(w); return w; });
    g.visible = false; // 크기를 정하기 전 첫 화면에 반지름 1 짜리 웅덩이가 화면을 덮지 않게 (stepPools 가 다음 화면부터 키움)
    pool.scale.setScalar(1e-4);
    C.fx.add(g);
    pools.push({ g, pool, waves, age: -0.32, k }); // 먹물이 날아가 닿을 때까지 조금 기다렸다 퍼짐
  };
  const stepPools = (dt) => {
    for (let i = pools.length - 1; i >= 0; i--) {
      const d = pools[i];
      d.age += dt;
      const a = d.age, R = POOL_R * d.k;
      if (a < 0) { d.g.visible = false; continue; }
      d.g.visible = true;
      const grow = 1 - Math.exp(-a * 7), over = 1 + 0.08 * Math.exp(-a * 5) * Math.sin(a * 14); // 쫙 퍼지며 살짝 출렁
      d.pool.scale.set(Math.max(1e-4, R * grow * over), R, Math.max(1e-4, R * grow * over));
      d.waves.forEach((w, j) => { // 가운데서 둥글게 번지는 물결
        const wa = (a - j * 0.35) % 1.1;
        w.visible = a > j * 0.35 && a < 2.2;
        const r = Math.max(1e-4, R * (0.15 + 0.85 * wa / 1.1) * grow);
        w.scale.set(r * 1.1, 1, r);
        w.material.opacity = 0.45 * (1 - wa / 1.1);
      });
      const fade = a > 2.4 ? Math.max(0, 1 - (a - 2.4) / 0.8) : 1; // 스며 사라짐
      d.pool.traverse((m) => { if (m.material) m.material.opacity = fade; });
      d.waves.forEach((w) => { w.material.opacity *= fade; });
      if (fade <= 0) { C.fx.remove(d.g); d.g.traverse((m) => m.material && m.material.dispose()); pools.splice(i, 1); }
    }
  };
  const splash = () => { for (const a of [-0.6, 0, 0.6]) jet(a, 5, 0.3, 1.1); makePool(); };

  // 옆으로 기울 때 낮은 쪽 발 모서리를 축으로 (땅에 파묻히지 않게 몸을 그만큼 들어 올림)
  const ROLL_EDGE = W - 0.003;
  const roll = (P) => { P.y = (P.y ?? 0) + ROLL_EDGE * Math.abs(Math.sin(P.rz ?? 0)); };
  hooks.pose = (P, { state, u, t, once }) => {
    stepInk(t);
    P.rub = 0; P.step = 0; P.lean = 0; P.pop = 0; // 먹 앞뒤 · 걸음 · 앞으로 기울임 · 먹이 쏙 솟음
    if (state === 'idle') { P.ink = 0.85 + 0.04 * Math.sin(t * 1.3); return false; } // 가만히 있을 땐 먹물이 잔잔히 고여 있음
    if (state === 'walk') {
      P.step = u * 3;
      P.rz = Math.sin(P.step * PI) * 0.07; // 좌우로 뒤뚱: 들린 쪽 발이 한 걸음
      roll(P);
      return true;
    }
    if (state === 'grind') {
      // 먹을 쓱쓱 갈며 몸이 흔들 → 먹물이 차오름 → 뿌듯
      const g = seg(u, 0.2, 2.0);
      P.rub = Math.sin(g * PI * 10) * (g > 0 && g < 1 ? 1 : 0);
      P.rz = 0.04 * P.rub;
      P.ink = 0.4 + 0.6 * g;
      if (g > 0 && g < 1) P.eyes = 'squint';
      if (u > 2.0) { P.eyes = 'happy'; P.mouth = 'cat'; }
      roll(P);
      return true;
    }
    if (state === 'attack') {
      const lean = smooth(seg(u, 0, 0.27));
      const shot = seg(u, 0.27, 0.47);
      const back = smooth(seg(u, 0.75, 1.1));
      P.eyes = 'angry';
      P.mouth = 'grit';
      P.lean = (-0.22 * lean + 0.4 * smooth(shot)) * (1 - back);
      P.ink = 1 - 0.7 * smooth(shot) * (1 - back);
      if (once('shot', 0.47)) jet(0, 9, 0.45, 1.0); // 앞으로 먹물을 찍
      if (u >= 0.47 && u < 0.75) { const w = wobble(u - 0.47, 8, 26); P.sy = 1 - 0.1 * w; }
      roll(P);
      return true;
    }
    if (state === 'skill') {
      // 먹물 웅덩이: 몸을 뒤로 기울이며 먹물을 출렁출렁 모음 → 1.0초에 앞으로 확 숙이며 앞쪽 세 방향으로 먹물을 촥 → 기우뚱 제자리
      const HIT = 1.0;
      const gather = smooth(seg(u, 0, 0.35)) * (u < HIT ? 1 : 0); // 뒤로 기울인 정도
      const fill = smooth(seg(u, 0.15, HIT - 0.12)); // 먹물이 차오름
      const throwK = smooth(seg(u, HIT - 0.14, HIT)); // 앞으로 확 숙임
      const back = smooth(seg(u, HIT + 0.45, HIT + 1.1)); // 제자리로
      P.eyes = u < HIT ? 'squint' : 'angry';
      P.mouth = 'grit';
      const slosh = Math.sin(u * 16) * smooth(seg(u, 0.2, 0.4)) * (1 - throwK); // 출렁출렁
      P.lean = (-0.24 * gather * (1 - throwK) + 0.38 * throwK) * (1 - back);
      P.rz = 0.045 * slosh;
      P.rub = 0.6 * slosh; // 먹도 따라 흔들
      P.ink = u < HIT ? 0.5 + 0.7 * fill + 0.12 * slosh : 0.3 + 0.7 * back; // 뿌리고 나면 거의 비었다가 다시 고임
      if (u >= HIT) {
        const k = u - HIT;
        P.rz = 0.16 * bounce(k - 0.1, 4, 13); // 뿌린 힘에 기우뚱
        P.rx = -0.05 * bounce(k, 5, 16);
      }
      if (once('splash', HIT)) splash();
      if (u > HIT + 1.1) { P.eyes = 'happy'; P.mouth = 'cat'; }
      roll(P);
      return true;
    }
    if (state === 'notice') {
      // 깜짝: 무거운 돌이라 폴짝 뛰진 않고 몸이 덜컥 들썩, 꽂힌 먹이 쏙 솟았다 내려앉고 못의 먹물이 톡 튐
      const jolt = Math.sin(seg(u, 0.05, 0.25) * PI);
      P.y = 0.006 * jolt;
      P.lean = -0.06 * jolt;
      P.pop = outBack(seg(u, 0.08, 0.3)) * (1 - smooth(seg(u, 0.9, 1.2)));
      if (u > 0.25) { const w = wobble(u - 0.25, 6, 26); P.sy = 1 - 0.06 * w; P.sxz = 1 + 0.03 * w; }
      if (once('drop', 0.12)) around(2, 0.08, 0.6);
      P.eyeS = 1 + 0.35 * P.pop;
      P.blink = 1;
      P.mouth = 'o';
      P.bang = u < 0.08 ? 0 : u < 1.0 ? outBack(seg(u, 0.08, 0.28)) : 1 - seg(u, 1.0, 1.3);
      P.perk = P.pop;
      return true;
    }
    if (state === 'angry') {
      // 성남: 앞뒤로 쿵쿵 구르며 먹이 탁탁 떨고, 못의 먹물이 부글부글 끓어 톡톡 튐 (몸은 살짝만 붉게)
      const on = smooth(seg(u, 0.08, 0.2)) * (1 - smooth(seg(u, 0.85, 1.05)));
      P.lean = 0.07 * Math.sin(u * 22) * on;
      P.rub = 0.5 * Math.sin(u * 45) * on;
      P.ink = 1 + 0.12 * Math.abs(Math.sin(u * 30)) * on;
      P.y = 0.003 * Math.abs(Math.sin(u * 22)) * on;
      if (on > 0.5 && (once('b1', 0.3) || once('b2', 0.5) || once('b3', 0.7))) around(2, 0.06, 0.5);
      P.eyes = 'angry';
      P.blink = 1;
      P.mouth = 'grit';
      P.anger = angerPulse(u - 0.12, t);
      P.red = 0.15 * on;
      P.perk = on;
      roll(P);
      return true;
    }
    if (state === 'hit') {
      // 맞음: 뒤쪽 발 모서리를 축으로 덜컥 젖혀졌다 쿵 · 먹이 휘청, 먹물이 튐
      if (once('fx', 0)) hooks.hitFx();
      const w = wobble(u, 6, 26);
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.lean = -0.16 * Math.exp(-6 * u) * Math.max(0, Math.cos(u * 9)) ;
      P.rub = -0.8 * w;
      P.sy = 1 - 0.08 * w;
      P.sxz = 1 + 0.04 * w;
      P.ink = 1 - 0.3 * Math.exp(-4 * u);
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'frown';
      return true;
    }
    if (state === 'die') {
      // 쓰러짐: 부르르 떨다 옆 발 모서리를 축으로 기우뚱 넘어가 쿵 · 못의 먹물이 왈칵 쏟아짐 (폴짝 뛰지 않음) → 펑
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const shake = (1 - seg(u, 0, 0.3)) * Math.sin(u * 60) * 0.03;
      const tip = seg(u, 0.25, 0.6);
      P.rz = shake + (PI / 2) * tip * tip; // 처음엔 느리게, 점점 빨리 넘어감
      if (u > 0.6) P.rz = PI / 2 - 0.06 * Math.abs(bounce(u - 0.6, 7, 22)); // 쿵 하고 살짝 들썩
      P.rub = -0.6 * smooth(tip);
      P.eyes = u < 0.3 ? 'squint' : 'dead';
      P.mouth = 'wavy';
      P.blink = 1;
      P.limp = smooth(seg(u, 0.5, 0.65));
      roll(P);
      if (once('spill', 0.58)) { const f = C.forward(), r = new THREE.Vector3(f.z, 0, -f.x); for (let i = 0; i < 7; i++) fling(C.at(slab, 0, Y0, WELL_Z), new THREE.Vector3(-r.x * 0.25 + (Math.random() - 0.5) * 0.12, 0.15 + Math.random() * 0.15, -r.z * 0.25 + (Math.random() - 0.5) * 0.12), 0.9); }
      if (once('thud', 0.6)) C.puffs(core, 0.0, 4, { size: 0.5, spread: 0.03, rise: 0.012 });
      if (u > 1.25) P.show = u < 1.4 ? 1 + 0.12 * seg(u, 1.25, 1.4) : 1.12 * (1 - smooth(seg(u, 1.4, 1.52)));
      if (once('puff', 1.4)) { C.poof(core, 0.04); hooks.dieFx(); }
      return true;
    }
    return false;
  };

  hooks.apply = (P, { t }) => {
    // 앞뒤로 기울 때는 그쪽 발 끝 모서리를 축으로 (앞으로 숙이면 앞발로 버티고 뒷발이 들림)
    const zc = (P.lean >= 0 ? 1 : -1) * (D - 0.0055);
    slab.rotation.x = P.lean;
    slab.position.set(0, zc * Math.sin(P.lean), zc * (1 - Math.cos(P.lean)));
    stick.position.z = -0.011 + 0.009 * P.rub; // 먹을 앞뒤로 쓱쓱
    stick.position.y = Y0 + 0.02 * (P.pop ?? 0); // 깜짝 놀라면 먹이 쏙 솟음
    stick.rotation.x = -0.45 + 0.1 * P.rub + 0.03 * Math.sin(t * 1.3);
    stick.rotation.z = -0.2 + 0.04 * Math.sin(t * 0.9);
    const ink = (P.ink ?? 1) * (1 - (P.limp ?? 0)), k = 0.55 + 0.45 * Math.min(1, ink); // 쓰러지면 먹물이 쏟아져 못이 빔 // 먹물 양: 못을 채운 넓이와 높이
    pool.scale.set(k, 1, k);
    pool.visible = ink > 0.08;
    pool.position.y = Y0 + 0.0002 + 0.0009 * Math.min(1.2, ink);
    shine.visible = ink > 0.35;
    shine.position.y = pool.position.y + 0.0002;
    // 먹물에 동심 물결이 퍼짐 (2.4초마다)
    const r = (t % 2.4) / 2.4;
    ripple.scale.set(0.002 + r * 0.014 * k, 1, 0.0015 + r * 0.0075 * k);
    ripple.position.y = pool.position.y + 0.0002;
    RIPPLE.opacity = 0.55 * Math.sin(r * PI) * (ink > 0.3 ? 1 : 0);
    for (const [i, f] of feet.entries()) {
      const [hx, hy, hz] = f.userData.home;
      const lift = P.step ? Math.max(0, (hx > 0 ? 1 : -1) * Math.sin(P.step * PI)) : 0; // 들린 쪽 두 발
      f.position.set(hx, hy + lift * 0.005, hz);
      f.scale.y = 1 - 0.5 * P.limp;
    }
  };

  return C.api;
}
