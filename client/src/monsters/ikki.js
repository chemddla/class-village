// 이끼 나무자: 깊은 숲 이끼 골짜기(Lv26~)에 사는 오래된 나무 자. 눈금 위로 이끼가 소복이 끼었고, 발 없이 아래 끝으로 서서 콩콩 뛴다
// 특기: 앞으로 쿵 누워 땅을 재 보고(끙끙) 다시 벌떡 · 공격: 몸을 뒤로 젖혔다가 앞으로 휙 내리침 (0.47초에 닿음)
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, lerp, bounce } from './forestkit.js';

export const IKKI_MOTIONS = {
  walk: { label: '걷기 (콩콩)', loop: true },
  measure: { label: '땅 재 보기', dur: 2.4 },
  attack: { label: '공격 (휙 내리치기)', dur: 1.5 },
  skill: { label: '스킬 (한 자 내려치기)', dur: 2.8 }, // 0.9초에 꽂힘 → 1초 박혀 있음 (monskill.js SKILL_HIT)
};

const W = 0.036, H = 0.15, D = 0.011; // 자 너비·길이·두께
const TOP = H;
const HIT_RX = (PI / 2) * 0.985; // 공격 때 앞으로 넘어가는 각도: 거의 납작 엎어져 머리 끝(이끼)이 땅을 쿵 칠 만큼

export function createIkki({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '이끼 나무자', motions: IKKI_MOTIONS, top: TOP, fxParent, onDone, outlineScale });
  const { core, add, mat, hooks } = C;
  const WOOD = mat('#e0b878', 0.85);
  const INKM = mat('#5a3e26', 0.7);
  const MOSS = mat('#6f9a3a', 1);
  const MOSS2 = mat('#8db84a', 1);

  add(new RoundedBoxGeometry(W, H + 0.006, D, 3, 0.004).translate(0, (H + 0.006) / 2, 0), WOOD, core, '몸'); // 발 없이 아래 끝이 바로 땅에 닿음
  // 눈금: 왼쪽 가장자리를 따라 (5칸마다 길게) · 앞뒤 둘 다
  const ticks = [];
  for (let i = 1; i < 15; i++) {
    const len = i % 5 ? 0.006 : 0.011;
    for (const s of [1, -1]) ticks.push(new THREE.BoxGeometry(len, 0.0012, 0.0008).translate(-W / 2 + len / 2 + 0.002, 0.006 + i * 0.0098, s * (D / 2 + 0.0003)));
  }
  add(mergeGeometries(ticks), INKM, core, '눈금').userData.noOutline = true;
  // 이끼: 동그란 덩이 대신 표면에 납작 붙은 구름 모양 이끼 깔개 (알갱이 없이 얼룩 색으로 결을 냄), 꼭대기에서 앞뒤로 흘러내림
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pads = [[], []]; // 깔개 (진한 색 · 밝은 색)
  // 이끼 결: 여러 굵기 물결을 겹친 부드러운 울퉁불퉁 (-1~1 쯤)
  const mossNoise = (x, y, z) => (Math.sin(x * 900 + y * 310) * Math.sin(z * 820 - y * 560) * 0.5
    + Math.sin(x * 1700 - z * 1500 + y * 1300) * 0.3 + Math.sin(y * 2600 + x * 2100) * Math.sin(z * 2400) * 0.2);
  const DARK = new THREE.Color('#5c8730'), LIGHT = new THREE.Color('#93bf4e'), TIP = new THREE.Color('#a9cf62');
  function mossColor(g) { // 자리마다 진한·밝은 초록이 얼룩지게 (꼭짓점 색)
    const P = g.getAttribute('position'), col = [], c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const big = 0.5 + 0.5 * Math.sin(x * 260 + Math.sin(y * 180) * 2) * Math.sin(y * 230 - z * 300);
      const fine = 0.5 + 0.5 * mossNoise(x, y, z);
      c.copy(DARK).lerp(LIGHT, smooth(Math.min(1, big * 0.8 + 0.1))).lerp(TIP, smooth(Math.max(0, fine - 0.55) / 0.45) * 0.7);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  const MOSSV = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 1 });
  // (cx,cy,cz) 자리, n 바깥쪽, up 위쪽 방향으로 rx×ry 크기 이끼 한 자리. drip: 아래로 흘러내린 혀 모양
  function patch(c, n, up, rx, ry, { drip = 0, dense = 1, tone = 0 } = {}) {
    const N = new THREE.Vector3(...n).normalize();
    const V = new THREE.Vector3(...up).normalize();
    const U = new THREE.Vector3().crossVectors(V, N);
    const lobes = 9 + Math.floor(rnd() * 4), ph = rnd() * 6, ph2 = rnd() * 6;
    // 가장자리: 둥근 혹이 이어진 구름 모양(뾰족한 별 모양 X) + 크게 한쪽으로 쏠린 들쭉날쭉
    const rad = (a) => 0.9 + 0.14 * Math.sqrt(Math.abs(Math.sin(a * lobes / 2 + ph))) + 0.12 * Math.sin(2 * a + ph2) + 0.06 * Math.sin(3 * a + ph)
      + drip * Math.pow(Math.max(0, -Math.sin(a)), 6) * (0.6 + 0.4 * Math.sin(a * 9 + ph)); // 아래쪽(-V)으로 혀가 늘어짐
    const sh = new THREE.Shape();
    const K = 64;
    for (let i = 0; i <= K; i++) {
      const a = (i / K) * PI * 2, r = rad(a);
      const x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r;
      i ? sh.lineTo(x, y) : sh.moveTo(x, y);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0005, bevelEnabled: true, bevelThickness: 0.0013, bevelSize: 0.0009, bevelSegments: 3, curveSegments: 4 });
    const M = new THREE.Matrix4().makeBasis(U, V, N).setPosition(new THREE.Vector3(...c));
    pads[tone].push(mossColor(g.applyMatrix4(M)));
  }
  const top = H + 0.006, fz = D / 2 + 0.0001;
  // 머리 이끼: 따로 붙인 조각 대신 머리 끝을 통째로 감싼 한 덩이 (이음매 없이 앞·뒤·옆으로 이어짐)
  // 아래 가장자리는 혀처럼 흘러내린 곳이 있고, 끝은 몸 표면으로 둥글게 파고들어 턱이 지지 않는다
  const MT = top + 0.0028; // 이끼 꼭대기
  const tongues = [[0.35, 0.011, 0.45], [1.25, 0.006, 0.3], [2.3, 0.009, 0.4], [3.4, 0.004, 0.3], [4.1, 0.013, 0.5], [5.3, 0.007, 0.35]]; // [각도, 길이, 폭] (각도 0 = 오른쪽, π/2 = 앞)
  const yEdge = (a) => {
    let d = 0.0015 * Math.sqrt(Math.abs(Math.sin(a * 7 + 1)));
    for (const [c, len, w] of tongues) { const da = Math.atan2(Math.sin(a - c), Math.cos(a - c)); d += len * Math.exp(-(da * da) / (w * w * 0.5)); }
    return top - 0.009 - d;
  };
  const E = 0.0017; // 몸 겉면에서 이끼 두께
  const HX = W / 2, HZ = D / 2;
  const dirOf = (a, k) => { // 둥근 네모(초타원) 둘레 점: k 만큼 바깥으로
    const c = Math.cos(a), sn = Math.sin(a), n = 0.4;
    return [Math.sign(c) * Math.pow(Math.abs(c), n) * (HX + k), Math.sign(sn) * Math.pow(Math.abs(sn), n) * (HZ + k)];
  };
  const A = 96, S = 14, R = 5, Cn = 6, RR = 0.0026;
  const rows = []; // 각 줄: (a) => [x, y, z]
  for (let k = 0; k <= S; k++) rows.push((a) => { // 옆면 (아래 끝은 몸 표면에 붙었다가 둥글게 부풀어 오름)
    const t = k / S, flare = smooth(Math.min(1, t * 4)), puff = 0.0005 * Math.sin(a * 11 + t * 9);
    const [x, z] = dirOf(a, E * flare + puff * flare);
    return [x, lerp(yEdge(a), MT - RR, t), z];
  });
  for (let j = 1; j <= R; j++) rows.push((a) => { // 위쪽 둥근 모서리
    const f = (j / R) * PI / 2;
    const [x, z] = dirOf(a, E - RR * (1 - Math.cos(f)));
    return [x, MT - RR + RR * Math.sin(f), z];
  });
  for (let c = 1; c <= Cn; c++) rows.push((a) => { // 꼭대기 (살짝 볼록)
    const q = 1 - c / Cn;
    const [x, z] = dirOf(a, E - RR);
    return [x * q, MT + 0.0012 * (1 - q * q), z * q];
  });
  const pos = [], idx = [];
  rows.forEach((fn) => { for (let i = 0; i < A; i++) pos.push(...fn((i / A) * PI * 2)); });
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < A; i++) {
    const p0 = r * A + i, p1 = r * A + ((i + 1) % A), p2 = p0 + A, p3 = p1 + A;
    idx.push(p0, p1, p2, p1, p3, p2);
  }
  const capG = new THREE.BufferGeometry();
  capG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  capG.setIndex(idx);
  capG.computeVertexNormals();
  if (capG.index.array[0] !== undefined) { // 면이 안쪽을 보면 뒤집기 (첫 면 법선이 바깥인지)
    const v = (n) => new THREE.Vector3().fromArray(pos, n * 3);
    const [i0, i1, i2] = [idx[0], idx[1], idx[2]];
    const nn = new THREE.Vector3().crossVectors(v(i1).sub(v(i0)), v(i2).sub(v(i0)));
    if (nn.dot(v(i0).setY(0)) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; capG.setIndex(idx); capG.computeVertexNormals(); }
  }
  // 겉면: 알갱이를 붙이지 않고 표면 자체를 부드럽게 울퉁불퉁 + 진한·밝은 초록 얼룩 (도드라진 곳이 밝게)
  {
    const nrm = capG.getAttribute('normal');
    const P0 = capG.getAttribute('position');
    for (let i = 2 * A; i < P0.count; i++) { // 아래 두 줄(몸에 붙는 끝)은 그대로
      const x = P0.getX(i), y = P0.getY(i), z = P0.getZ(i);
      const d = 0.00055 * mossNoise(x, y, z);
      P0.setXYZ(i, x + nrm.getX(i) * d, y + nrm.getY(i) * d, z + nrm.getZ(i) * d);
    }
    capG.computeVertexNormals();
  }
  mossColor(capG);
  add(capG, MOSSV, core, '머리이끼', 0.0009);
  // 몸 곳곳에 작게 낀 이끼 (얼굴은 비켜서)
  patch([0.0135, 0.088, fz], [0, 0, 1], [0, 1, 0], 0.0065, 0.009, { drip: 0.5, tone: 1 });
  patch([-0.011, 0.035, fz], [0, 0, 1], [0.3, 1, 0], 0.007, 0.0055, { tone: 0 });
  patch([0.012, 0.022, fz], [0, 0, 1], [0, 1, 0], 0.005, 0.004, { tone: 1, dense: 0.8 });
  patch([-0.009, 0.11, -fz], [0, 0, -1], [0, 1, 0], 0.008, 0.012, { drip: 0.7, tone: 1 });
  patch([0.01, 0.045, -fz], [0, 0, -1], [0, 1, 0], 0.0075, 0.006, { tone: 0 });
  patch([W / 2 + 0.0001, 0.06, 0], [1, 0, 0], [0, 1, 0], D / 2, 0.007, { tone: 1, dense: 0.8 });
  add(mergeGeometries([...pads[0], ...pads[1]]), MOSSV, core, '이끼', 0.0009);
  const sprout = new THREE.Group(); // 꼭대기 새싹 (흔들흔들)
  sprout.position.set(0.004, H + 0.006 + 0.0035, 0); // 머리 이끼 꼭대기에 딱 붙임 (줄기 아래쪽은 이끼 속에 묻힘)
  core.add(sprout);
  add(new THREE.CylinderGeometry(0.0012, 0.0016, 0.017, 6).translate(0, 0.0055, 0), MOSS, sprout, '새싹줄기');
  for (const s of [-1, 1]) {
    const leaf = add(new THREE.SphereGeometry(1, 10, 6).scale(0.007, 0.0025, 0.004), MOSS2, sprout, '새싹잎');
    leaf.position.set(s * 0.006, 0.014, 0);
    leaf.rotation.z = s * 0.4;
  }
  // 얼굴: 앞면 위쪽 (평평한 면이라 아주 큰 타원으로 흉내)
  const BIG = 5;
  const FACE = { parent: core, c: [0.004, 0.11, D / 2 - BIG], r: [BIG, BIG, BIG] };
  C.makeFace(FACE, { eye: 0.017, gap: 0.009, y: 0.112, mouthY: 0.099, mouthW: 0.011, blush: [0.0135, 0.103, 0.009] });

  hooks.lie = W / 2;
  hooks.topY = TOP + 0.02;
  hooks.sweatAt = [0.02, 0.12, 0.008];
  const chip = new THREE.BoxGeometry(0.006, 0.003, 0.004);
  const mossBit = new THREE.IcosahedronGeometry(0.0035, 0).scale(1, 0.45, 1); // 납작한 이끼 부스러기
  hooks.hitFx = () => { C.chips(mossBit, [MOSS, MOSS2], core, 0.12, 4); C.chips(chip, [WOOD], core, 0.08, 2); };
  hooks.dieFx = () => { C.chips(mossBit, [MOSS, MOSS2], core, 0.08, 6); C.chips(chip, [WOOD], core, 0.06, 4); };
  const thud = (y) => C.puffs(core, y, 4, { size: 0.9, spread: 0.03, rise: 0.02 });

  hooks.pose = (P, { state, u, t, once }) => {
    P.sp = Math.sin(t * 2.2) * 0.2; // 새싹 흔들
    if (state === 'idle') {
      // 꼿꼿이 서서 흔들흔들, 가끔 기지개처럼 쭉
      P.rz = Math.sin(t * 1.1) * 0.05;
      const c = t % 7;
      if (c > 5 && c < 6) { const k = Math.sin(seg(c, 5, 6) * PI); P.sy *= 1 + 0.06 * k; P.sxz *= 1 - 0.03 * k; P.eyes = 'closed'; P.mouth = 'o'; }
      return false;
    }
    if (state === 'walk') {
      // 아래 끝으로 콩콩: 뛸 때마다 좌우로 번갈아 기울어짐
      const ph = u * 2.4;
      const f = ph % 1;
      const side = Math.floor(ph) % 2 ? 1 : -1;
      const air = Math.sin(f * PI);
      P.y = air * 0.016;
      P.rz = side * 0.1 * air;
      P.rx = 0.06;
      const near = Math.min(f, 1 - f); // 땅에 닿는 순간(f=0/1) 앞뒤로 부드럽게 눌림 (고리 이음에서 튀지 않게)
      const land = near < 0.14 ? Math.cos((near / 0.14) * PI / 2) ** 2 : 0;
      P.sy *= 1 - 0.08 * land + 0.05 * air;
      P.sp += side * 0.3 * air;
      return true;
    }
    if (state === 'measure') {
      // 앞으로 쿵 누움 → 엎드린 채 끙끙 (눈금으로 재는 중) → 벌떡 → 흔들흔들 뿌듯
      const down = smooth(seg(u, 0.1, 0.5));
      const up = smooth(seg(u, 1.6, 1.95));
      P.rx = (PI / 2) * (down - up) * 0.97;
      P.y = (D / 2 + 0.0014) * Math.sin(P.rx); // 앞면 이끼 두께만큼 더 들어 이끼가 땅에 묻히지 않게
      if (once('thud', 0.5)) thud(0.02);
      const strain = smooth(seg(u, 0.5, 0.62)) * (1 - smooth(seg(u, 1.48, 1.6))); // 끙끙 떨림은 서서히 켜고 끔
      if (u > 0.5 && u < 1.6) { P.eyes = 'squint'; P.mouth = 'wavy'; P.sweat = true; }
      P.rz = Math.sin(u * 20) * 0.03 * strain;
      P.sp = lerp(P.sp, Math.sin(u * 14) * 0.5, strain);
      if (u >= 1.9) { const w = bounce(u - 1.9, 5, 12); P.rz = 0.1 * w; P.sp += 0.25 * w; } // 벌떡 선 뒤 0 에서 시작하는 느린 흔들흔들
      if (u >= 1.95) { P.eyes = 'happy'; P.mouth = 'smile'; }
      return true;
    }
    if (state === 'attack') {
      // 뒤로 젖혀 힘 모으기 → 앞으로 휙(0.47초에 끝이 땅에 닿음) → 쿵 흙먼지 → 다시 일어섬
      const wind = smooth(seg(u, 0, 0.32));
      const whack = seg(u, 0.32, 0.47);
      const back = smooth(seg(u, 0.75, 1.2));
      P.rx = -0.35 * wind;
      P.eyes = 'angry';
      P.mouth = 'grit';
      if (u >= 0.32) P.rx = lerp(-0.35, HIT_RX, whack * whack);
      if (u >= 0.47) P.rx = lerp(HIT_RX - 0.06 * bounce(u - 0.47, 9, 30), 0, back); // 쿵 닿은 뒤 살짝 튕겨 오름 (0 에서 시작해 이음이 끊기지 않게)
      P.y = Math.max(0, (D / 2 + 0.0014) * Math.sin(P.rx));
      if (once('thud', 0.47)) { const f = C.forward(); for (let i = 0; i < 5; i++) thudAt(f); }
      P.sp = -0.6 * wind * (1 - smooth(seg(u, 0.32, 0.47))) + 0.8 * smooth(seg(u, 0.44, 0.52)) * (1 - smooth(seg(u, 0.8, 1.05))) + 0.4 * bounce(u - 0.47, 7, 22); // 새싹: 뒤로 젖혀졌다가 휙 앞으로 쏠리고 출렁
      return true;
    }
    if (state === 'skill') {
      // 한 자 내려치기: 몸을 쭉 늘이며(자가 길어짐) 크게 뒤로 젖혀 부들부들 → 휙! 0.9초에 길게 꽂힘 → 땅에 박혀 끙끙 빠져나오려 버둥 → 쑥 빠져 벌떡 → 어질
      const HIT = 0.9, OUT = 1.9;
      const wind = smooth(seg(u, 0, 0.65));
      const grow = smooth(seg(u, 0.05, 0.6)) * (1 - smooth(seg(u, HIT + 0.1, HIT + 0.45)));
      P.sy *= 1 + 0.2 * grow; // 자가 쭉 길어짐 (꽂힌 뒤 원래 길이로)
      P.sxz *= 1 - 0.05 * grow;
      const tremble = smooth(seg(u, 0.4, 0.55)) * (u < 0.7 ? 1 : 0);
      P.rx = -0.5 * wind + Math.sin(u * 40) * 0.025 * tremble;
      if (u >= 0.7) P.rx = lerp(-0.5, HIT_RX, seg(u, 0.7, HIT) ** 2);
      if (u >= HIT) {
        const pull = smooth(seg(u, OUT, OUT + 0.35));
        P.rx = lerp(HIT_RX - 0.05 * bounce(u - HIT, 9, 30), 0, pull) - 0.15 * Math.sin(pull * PI); // 빠질 때 반대로 살짝 넘어갔다 섬
        const stuck = smooth(seg(u, HIT + 0.15, HIT + 0.3)) * (1 - smooth(seg(u, OUT - 0.1, OUT)));
        P.rz = Math.sin(u * 16) * 0.07 * stuck; // 꽂힌 채 버둥버둥
        P.sp = lerp(P.sp, Math.sin(u * 14) * 0.6, stuck);
        if (u < OUT) { P.eyes = 'squint'; P.mouth = 'wavy'; P.sweat = stuck > 0.3; }
        if (u >= OUT + 0.35) { const w = bounce(u - OUT - 0.35, 5, 12); P.rz = 0.12 * w; P.sp += 0.3 * w; P.eyes = 'dizzy'; P.mouth = 'wavy'; }
      } else { P.eyes = 'angry'; P.mouth = 'grit'; P.sp = -0.7 * wind; }
      P.y = Math.max(0, (D / 2 + 0.0014) * Math.sin(P.rx));
      if (once('thud', HIT)) { const f = C.forward(); for (let i = 0; i < 9; i++) thudAt(f); C.puffs(core, 0.02, 5, { size: 1, spread: 0.05, rise: 0.02 }); }
      if (once('pop', OUT + 0.05)) thud(0.01);
      return true;
    }
    return false;
  };
  // 내리친 끝자리 흙먼지
  const dust = mat('#d8c7a4', 1);
  const dustGeo = new THREE.SphereGeometry(0.006, 6, 5);
  function thudAt(f) {
    const p = C.at(core, 0, 0.01, 0).addScaledVector(f, H * 0.9 * (fxParent ? C.root.scale.x : 1));
    C.fall(dustGeo, dust, p, new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.3 + Math.random() * 0.2, (Math.random() - 0.5) * 0.3), { life: 0.8 });
  }

  hooks.apply = (P) => {
    sprout.rotation.z = P.sp;
  };

  return C.api;
}
