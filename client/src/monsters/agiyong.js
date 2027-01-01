// 종이접기 새끼용: 눈꽃 설산 눈보라 봉우리의 작은 용. 흰 종이로 접은 모습이라 몸·목·꼬리·날개가 모두 각진 면이다
// 면마다 밝기가 조금씩 다르고(흰색 · 옅은 하늘빛 · 그늘), 접힌 자리에 옅은 회색 줄이 있다. 배와 날개 안쪽은 색종이 빨강, 뿔은 금색 색종이
// 날개는 부채처럼 접힌다: 접으면 흰 겉장 한 장만 몸에 딱 붙어 화살촉 모양, 펴면 밑에 겹쳐 있던 빨간 장 둘이 부채처럼 펼쳐져 위에서 크게 보인다
// 학생은 날개를 보고 스킬을 알아챈다 — 딱 접음: 날아들기(skill) · 활짝 폄: 찬 숨(breath). 평소에는 살짝만 벌리고 있다
// 특기: 제자리에서 날개를 파닥여 살짝 떠올랐다 내려옴 · 공격: 앞으로 콕 물기 (0.47초에 닿음)
// 스킬 '접고 날아들기': 0~1.0초 날개를 딱 접고 낮게 웅크려 부르르 → 1.0~1.4초 쭉 뻗어 날아드는 자세 (실제로 옮기는 것은 바깥 코드) → 1.4~2.4초 내려앉아 헉헉
// 스킬 '펴고 찬 숨': 0~1.0초 날개를 활짝 펴고 가슴을 부풀리며 고개를 뒤로 → 1.0~1.6초 고개를 내밀어 하얀 찬 숨 → 2.2초까지 날개를 내림
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, clamp01, seg, smooth, lerp, bounce, outBack } from './forestkit.js';

export const AGIYONG_MOTIONS = {
  walk: { label: '걷기 (팔랑팔랑)', loop: true },
  flutter: { label: '날개 파닥파닥', dur: 2.6 },
  attack: { label: '공격 (콕 물기)', dur: 1.4 }, // 닿는 순간 0.47초
  skill: { label: '스킬 (접고 날아들기: 1.0초에 날아듦 · 1.4초부터 헉헉)', dur: 2.4 },
  breath: { label: '스킬 (펴고 찬 숨: 1.0초에 뿜음)', dur: 2.2 }, // 1.0~1.6초 뿜음
};

const TOP = 0.104; // 뿔 끝 높이
const TRUNK_Y = 0.044; // 몸통 가운데 높이 (등 0.058 · 배 0.032)
const LEG_L = 0.036; // 다리 길이 (엉덩이 관절 → 발바닥)
const NECK0 = 0.5; // 평소 목 기울기 (곧게 위가 0 · 앞으로 +)
const NECK_L = 0.024;
const WING_L = 0.068; // 날개 한 장 길이
const REST_W = 0.18; // 평소 날개 벌림 (0 딱 접음 · 1 활짝 폄)
const SWEEP0 = 0.03, SWEEP1 = 1.75; // 날개가 향하는 쪽: 접으면 뒤로 · 펴면 옆에서 살짝 앞으로
const ROLL = 0.6; // 접었을 때 날개가 등 비탈에 얹히는 기울기
const FAN = 0.42; // 폈을 때 날개 장 사이 벌어짐
const GO = 1.0, END = 1.4; // 날아들기: 날아드는 때 · 내려앉는 때
const FIRE = 1.0, STOP = 1.6; // 찬 숨: 뿜기 시작 · 끝

const K = { white: '#ffffff', pale: '#e8f1fa', shade: '#cfdcea', red: '#e8554a', red2: '#d2463c', gold: '#f2c14e', gold2: '#dba83a', crease: '#aebac8' };

// 각진 면 모양: V 꼭짓점 목록 · F 면 목록 [[꼭짓점 번호들(둘레 순서), 색, 바깥쪽(없으면 모양 가운데에서 바깥으로)]]
// 꼭짓점을 면끼리 나눠 쓰지 않아서 면마다 밝기가 똑 끊어진다 (종이 접은 면)
function facets(V, F) {
  const pos = [], col = [], c = new THREE.Color();
  const ctr = [0, 0, 0];
  for (const v of V) for (let k = 0; k < 3; k++) ctr[k] += v[k] / V.length;
  for (const [ids, color, out] of F) {
    c.set(color);
    const fc = [0, 0, 0];
    for (const i of ids) for (let k = 0; k < 3; k++) fc[k] += V[i][k] / ids.length;
    const o = out ?? [fc[0] - ctr[0], fc[1] - ctr[1], fc[2] - ctr[2]];
    for (let k = 1; k < ids.length - 1; k++) {
      const a = V[ids[0]];
      let b = V[ids[k]], d = V[ids[k + 1]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      if ((uy * vz - uz * vy) * o[0] + (uz * vx - ux * vz) * o[1] + (ux * vy - uy * vx) * o[2] < 0) [b, d] = [d, b]; // 겉면이 바깥을 보게
      pos.push(...a, ...b, ...d);
      for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// 각진 통: 고리(같은 개수의 점)들을 차례로 이어 옆면을 만들고 두 끝을 막는다. 점 하나짜리 고리는 뾰족한 끝
// colorOf(마디 번호, 옆면 번호) · capA·capB: 두 끝 면 색 (없으면 안 막음)
function prism(rings, colorOf, capA = null, capB = null) {
  const V = [], F = [], start = [];
  for (const r of rings) { start.push(V.length); V.push(...r); }
  for (let j = 0; j < rings.length - 1; j++) {
    const A = rings[j], B = rings[j + 1], n = Math.max(A.length, B.length);
    for (let i = 0; i < n; i++) {
      const a0 = start[j] + (A.length === 1 ? 0 : i), a1 = start[j] + (A.length === 1 ? 0 : (i + 1) % n);
      const b0 = start[j + 1] + (B.length === 1 ? 0 : i), b1 = start[j + 1] + (B.length === 1 ? 0 : (i + 1) % n);
      F.push([A.length === 1 ? [a0, b1, b0] : B.length === 1 ? [a0, a1, b0] : [a0, a1, b1, b0], colorOf(j, i)]);
    }
  }
  const last = rings.length - 1;
  if (capA && rings[0].length > 2) F.push([rings[0].map((_, i) => start[0] + i), capA]);
  if (capB && rings[last].length > 2) F.push([rings[last].map((_, i) => start[last] + i), capB]);
  return facets(V, F);
}
// 접힌 자국: 모서리를 따라 놓는 가는 회색 줄 (여러 줄을 한 모양으로)
function creaseGeo(edges, w = 0.0011) {
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  return mergeGeometries(edges.map(([p, e]) => {
    const a = new THREE.Vector3(...p), d = new THREE.Vector3(...e).sub(a), len = d.length();
    const g = new THREE.BoxGeometry(w, len, w);
    g.applyQuaternion(q.setFromUnitVectors(up, d.clone().normalize()));
    g.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2);
    return g;
  }));
}

export function createAgiyong({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '종이접기 새끼용', motions: AGIYONG_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0.001 });
  const { core, add, mat, hooks } = C;
  const PAPER = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 종이: 면마다 색을 칠함
  const CREASE = mat(K.crease, 0.9);
  const WHITE = mat(K.white, 0.9), PALE = mat(K.pale, 0.9), RED = mat(K.red, 0.9), SNOW = mat('#ffffff', 1), ICE = mat('#cfe8fb', 0.6);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const LINE = 0.0026, LINE_S = 0.0019; // 윤곽선: 눈밭이 밝아서 다른 설산 몬스터보다 조금 굵게 (큰 부품 · 작은 부품)
  const crease = (edges, parent) => {
    const m = add(creaseGeo(edges), CREASE, parent, '접힌 자국', 0);
    m.userData.noOutline = true;
    m.castShadow = false;
    return m;
  };

  // ── 몸통: 등마루가 솟은 오각 통 (앞뒤로 좁아짐). 등 비탈은 흰색·옅은 하늘빛, 옆구리는 그늘, 배는 빨강 ──
  const trunk = new THREE.Group(); // 몸을 숙이고 낮추는 묶음 (목·꼬리·날개가 함께 따라감)
  trunk.position.set(0, TRUNK_Y, 0);
  core.add(trunk);
  const chest = new THREE.Group(); // 숨을 들이쉬면 몸통만 부풂
  trunk.add(chest);
  const RING = [[0, 0.014], [0.016, 0.003], [0.010, -0.012], [-0.010, -0.012], [-0.016, 0.003]]; // 등마루 · 오른 어깨 · 오른 배 · 왼 배 · 왼 어깨
  const ring = (z, k, dy = 0) => RING.map(([x, y]) => [x * k, y * k + dy, z]);
  const TR = [ring(-0.026, 0.5, 0.001), ring(-0.008, 1), ring(0.012, 0.95, 0.001), ring(0.027, 0.6, 0.004)];
  add(prism(TR, (j, i) => (i === 2 ? K.red : i === 1 || i === 3 ? K.shade : j % 2 ? K.pale : K.white), K.shade, K.white), PAPER, chest, '몸', LINE);
  crease([[TR[0][0], TR[1][0]], [TR[1][0], TR[2][0]], [TR[2][0], TR[3][0]],
    [TR[1][4], TR[1][0]], [TR[1][0], TR[1][1]], [TR[2][4], TR[2][0]], [TR[2][0], TR[2][1]]], chest);

  // ── 꼬리: 세모 통 두 마디 + 끝에 마름모 종이 (윗면은 희고 아랫면은 빨강) ──
  const TAIL_L = 0.021;
  const tri = (z, k) => [[0, 0.006 * k, z], [0.006 * k, -0.004 * k, z], [-0.006 * k, -0.004 * k, z]];
  const tailCol = (j, i) => (i === 1 ? K.red : i === 0 ? K.white : K.pale);
  const tail1 = new THREE.Group();
  tail1.position.set(0, 0.001, -0.024);
  trunk.add(tail1);
  add(prism([tri(0.004, 1), tri(-TAIL_L, 0.6)], tailCol, K.shade, null), PAPER, tail1, '꼬리', LINE_S);
  const tail2 = new THREE.Group();
  tail2.position.set(0, 0, -TAIL_L);
  tail1.add(tail2);
  add(prism([tri(0.001, 0.6), [[0, 0, -TAIL_L]]], tailCol, K.shade, null), PAPER, tail2, '꼬리 끝마디', LINE_S);
  const fin = new THREE.Group(); // 꼬리 끝 종이: 걸을 때 팔랑임
  fin.position.set(0, 0.0005, -0.014);
  tail2.add(fin);
  {
    const top = [[0, 0.0008, 0], [0.0062, 0, -0.006], [0, 0.0008, -0.0135], [-0.0062, 0, -0.006]];
    const Vf = [...top, ...top.map(([x, y, z]) => [x, y - 0.0012, z])];
    add(facets(Vf, [[[0, 1, 2], K.white, [0, 1, 0]], [[0, 2, 3], K.pale, [0, 1, 0]], [[4, 5, 6], K.red, [0, -1, 0]], [[4, 6, 7], K.red2, [0, -1, 0]],
      [[0, 1, 5, 4], K.pale], [[1, 2, 6, 5], K.pale], [[2, 3, 7, 6], K.pale], [[3, 0, 4, 7], K.pale]]), PAPER, fin, '꼬리 종이', LINE_S);
  }

  // ── 목: 앞 모서리가 선 마름모 통. 앞면은 희고 뒷면은 그늘 ──
  const neckG = new THREE.Group();
  neckG.position.set(0, 0.010, 0.022);
  trunk.add(neckG);
  const dia = (y, r) => [[0, y, r], [r, y, 0], [0, y, -r], [-r, y, 0]];
  const NK = [dia(-0.005, 0.0078), dia(NECK_L + 0.002, 0.0052)];
  add(prism(NK, (j, i) => (i === 0 || i === 3 ? K.white : K.shade), null, null), PAPER, neckG, '목', LINE);
  crease([[NK[0][0], NK[1][0]]], neckG);

  // ── 머리: 앞면이 가운데에서 접힌 각진 머리 (접힌 두 면에 눈이 하나씩). 금색 종이 뿔 둘, 위아래로 벌어지는 세모 주둥이 ──
  const head = new THREE.Group();
  head.position.set(0, NECK_L, 0);
  neckG.add(head);
  const HV = [
    [0, 0.020, 0.012], [0, 0.001, 0.012], // 0 앞 모서리 위 · 1 앞 모서리 아래
    [-0.014, 0.019, 0.004], [-0.013, 0, 0.0046], [0.014, 0.019, 0.004], [0.013, 0, 0.0046], // 2·3 왼 옆 모서리 · 4·5 오른 옆 모서리
    [-0.011, 0.017, -0.011], [-0.010, -0.001, -0.010], [0.011, 0.017, -0.011], [0.010, -0.001, -0.010], // 6·7 왼 뒤 · 8·9 오른 뒤
    [0, 0.023, -0.003], [0, -0.003, 0.001], // 10 정수리 · 11 턱 밑
  ];
  add(facets(HV, [
    [[0, 1, 3, 2], K.white], [[0, 1, 5, 4], K.white], // 눈이 붙는 앞 두 면
    [[2, 3, 7, 6], K.pale], [[4, 5, 9, 8], K.pale], [[6, 7, 9, 8], K.shade],
    [[0, 2, 10], K.pale], [[0, 4, 10], K.pale], [[2, 6, 10], K.white], [[4, 8, 10], K.white], [[6, 8, 10], K.shade],
    [[1, 3, 11], K.shade], [[1, 5, 11], K.shade], [[3, 7, 11], K.shade], [[5, 9, 11], K.shade], [[7, 9, 11], K.shade],
  ]), PAPER, head, '머리', LINE);
  crease([[HV[0], [0, 0.008, 0.012]], [HV[0], HV[10]], [HV[10], [0, 0.019, -0.0075]]], head);
  // 뿔: 금색 종이를 접은 세모뿔, 뒤 바깥으로 살짝 누움
  const hornGeo = prism([[[0, 0, 0.0034], [0.003, 0, -0.002], [-0.003, 0, -0.002]], [[0, 0.0115, 0]]], (j, i) => (i === 1 ? K.gold2 : K.gold), K.gold2, null);
  for (const s of [-1, 1]) {
    const h = add(hornGeo, PAPER, head, '뿔', LINE_S);
    h.position.set(s * 0.0062, 0.0188, -0.005);
    h.rotation.set(-0.5, 0, -s * 0.3);
  }
  // 주둥이: 윗턱·아랫턱 (벌리면 빨간 입 안이 보임). 표정 입 그림은 머리 속에 숨기고 턱을 벌려서 보여 준다
  const jawUp = new THREE.Group(), jawLo = new THREE.Group();
  jawUp.position.set(0, 0.0015, 0.008);
  jawLo.position.set(0, 0.001, 0.008);
  head.add(jawUp, jawLo);
  add(prism([[[-0.0065, 0, -0.002], [0.0065, 0, -0.002], [0, 0.0045, -0.002]], [[-0.003, 0.0003, 0.016], [0.003, 0.0003, 0.016], [0, 0.002, 0.016]]],
    (j, i) => (i === 0 ? K.red : K.white), null, K.pale), PAPER, jawUp, '윗턱', LINE_S);
  add(prism([[[-0.0055, 0, -0.002], [0.0055, 0, -0.002], [0, -0.003, -0.002]], [[-0.0025, 0, 0.014], [0.0025, 0, 0.014], [0, -0.0012, 0.014]]],
    (j, i) => (i === 0 ? K.red : K.shade), null, K.shade), PAPER, jawLo, '아래턱', LINE_S);
  const mouth = new THREE.Object3D(); // 입 끝: 찬 숨·눈가루가 나오는 자리
  mouth.position.set(0, 0.001, 0.025);
  head.add(mouth);
  // 눈: 접힌 앞 두 면 위에 하나씩. 면이 평평해서, 아주 큰 공의 겉면을 그 면에 맞대어 그림판을 붙인다
  const FR = 0.3, NX = 0.496, NZ = 0.868, EX = 0.0072, EY = 0.012, EZ = 0.012 - 0.571 * EX;
  const eyeShape = (s) => ({ parent: head, c: [s * (EX - NX * FR), EY, EZ - NZ * FR], r: [FR, FR, FR] });
  C.makeFace({ parent: head, c: [0, 0.006, -0.004], r: [0.004, 0.004, 0.004] },
    { eye: 0.026, gap: EX, y: EY, mouthY: 0.006, mouthW: 0.0008, eyeShapes: [eyeShape(-1), eyeShape(1)] });

  // ── 날개: 어깨에서 부채처럼 겹친 종이 석 장. 맨 위 장은 윗면이 희고, 밑의 두 장은 빨강 (모든 장의 아랫면도 빨강) ──
  // g 향하는 쪽(뒤 ↔ 옆) > pitch 끝을 들어 올림 > roll 접었을 때 등 비탈에 얹힘 > 장마다 부채꼴로 벌어짐
  const bladeGeo = (s, k) => {
    const f = k ? 0.85 : 1, L = WING_L * (k ? 0.94 : 1), rg = 0.0013, th = 0.0011; // 밑의 장은 조금 작아서 접으면 겉장에 다 가려짐
    const top = [[0, 0, 0.002], [s * 0.015 * f, -rg, -0.036], [s * 0.002, 0, -L], [-s * 0.007 * f, -rg, -0.030]]; // 뿌리 · 바깥 모서리 · 끝 · 안쪽 모서리
    const Vb = [...top, ...top.map(([x, y, z]) => [x, y - th, z])];
    const edge = k ? K.red2 : K.pale;
    return facets(Vb, [[[0, 1, 2], k ? K.red : K.white, [0, 1, 0]], [[0, 2, 3], k ? K.red2 : K.pale, [0, 1, 0]],
      [[4, 5, 6], K.red, [0, -1, 0]], [[4, 6, 7], K.red2, [0, -1, 0]],
      [[0, 1, 5, 4], edge], [[1, 2, 6, 5], edge], [[2, 3, 7, 6], edge], [[3, 0, 4, 7], edge]]);
  };
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.009, 0.0117, 0.010);
    trunk.add(g);
    const pitch = new THREE.Group(), roll = new THREE.Group();
    g.add(pitch);
    pitch.add(roll);
    const blades = [0, 1, 2].map((k) => {
      const b = new THREE.Group();
      b.position.set(0, -k * 0.0012, -k * 0.001);
      roll.add(b);
      add(bladeGeo(s, k), PAPER, b, k ? '날개 속장' : '날개', k ? LINE_S : LINE);
      if (!k) crease([[[0, 0.0002, 0], [s * 0.002, 0.0002, -WING_L + 0.004]]], b);
      return b;
    });
    return { g, pitch, roll, blades, s };
  });

  // ── 다리 넷: 위가 넓고 아래가 좁은 네모 통 + 앞으로 뾰족한 세모 발. 몸통이 낮아지면 앞발은 앞으로 뒷발은 뒤로 벌어져 발이 땅에 닿아 있다 ──
  const box = (y, rx, rz) => [[-rx, y, rz], [rx, y, rz], [rx, y, -rz], [-rx, y, -rz]];
  const legGeo = prism([box(0.004, 0.005, 0.0055), box(-0.016, 0.0038, 0.0042), box(-0.033, 0.0026, 0.0028)],
    (j, i) => (i === 0 ? K.white : i === 2 ? K.shade : K.pale), null, K.shade);
  const footGeo = prism([[[-0.0048, 0, -0.004], [0.0048, 0, -0.004], [0.0036, 0.0045, -0.004], [-0.0036, 0.0045, -0.004]],
    [[-0.002, 0, 0.011], [0.002, 0, 0.011], [0.0012, 0.0014, 0.011], [-0.0012, 0.0014, 0.011]]], (j, i) => (i === 0 ? K.shade : i === 2 ? K.white : K.pale), K.shade, K.pale);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
    const g = new THREE.Group();
    core.add(g);
    add(legGeo, PAPER, g, '다리', LINE_S);
    const foot = new THREE.Group();
    foot.position.set(0, -LEG_L, 0);
    g.add(foot);
    add(footGeo, PAPER, foot, '발', LINE_S);
    return { g, foot, s, f, hip: V3(s * (f > 0 ? 0.0105 : 0.0115), -0.008, f * 0.015), diag: s * f > 0 ? 0 : PI }; // 대각선 발끼리 같이 디딤
  });

  hooks.lie = 0.02;
  hooks.back = 0.03;
  hooks.topY = TOP;
  hooks.bangX = 0;
  hooks.markZ = 0.035;
  hooks.angerX = -0.04;
  hooks.sweatAt = [0.02, 0.088, 0.045];
  hooks.dust = 'snow';
  hooks.breath = 2.6;
  const scrap = new THREE.CylinderGeometry(0.006, 0.006, 0.0008, 3); // 찢긴 종이 조각 (납작한 세모)
  const flake = new THREE.OctahedronGeometry(0.0042, 0).scale(1, 0.4, 1); // 눈가루 조각 (납작한 마름모)
  const frost = new THREE.IcosahedronGeometry(0.006, 0); // 찬 숨 덩이 (각진 알)
  hooks.hitFx = () => C.chips(scrap, [WHITE, PALE, RED], trunk, 0, 5, 0.3);
  hooks.dieFx = () => C.chips(scrap, [WHITE, RED, PALE, WHITE], trunk, 0, 9, 0.3);
  // 눈 한 줌: obj 의 (y, z) 자리에서 dir 쪽(1 바라보는 쪽 · -1 그 반대)으로 부채꼴
  const snow = (obj, y, z, dir, n, speed) => {
    const at = C.at(obj, 0, y, z), f = C.forward();
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.2, s = Math.sin(a), c = Math.cos(a) * dir;
      C.fall(flake, SNOW, at.clone(), V3(f.x * c + f.z * s, 0, f.z * c - f.x * s).multiplyScalar(speed * (0.6 + Math.random() * 0.6)).setY(0.2 + Math.random() * 0.3), { outline: false, life: 0.8 });
    }
  };
  // 찬 숨: 입 끝에서 앞으로 퍼져 나가는 눈가루 조각과 하얀 덩이
  const blow = (n, speed) => {
    const at = C.at(mouth, 0, 0, 0), f = C.forward();
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 0.75, s = Math.sin(a), c = Math.cos(a), big = i % 3 === 0;
      C.drift(big ? frost : flake, i % 3 === 1 ? ICE : SNOW, at, { life: 0.5 + Math.random() * 0.25, size: (big ? 0.9 : 0.7) + Math.random() * 0.6,
        v: V3(f.x * c + f.z * s, 0, f.z * c - f.x * s).multiplyScalar(speed * (0.6 + Math.random() * 0.7)).setY((Math.random() - 0.4) * 0.07) });
    }
  };

  // P 에 더하는 것: nk 목 기울기 (+ 앞으로) · hx·hy·hz 머리 (숙임·돌림·갸웃) · jaw 입 벌림 · lean 몸 숙임 (+ 코가 아래로) · crouch 몸 낮춤 (높이)
  //   puff 가슴 부풂 · wing 날개 벌림 (0 딱 접음 · REST_W 평소 · 1 활짝) · wlift 날개 끝 들기 · wtw 좌우 날개 엇갈려 팔랑
  //   straight 꼬리를 곧게 (화살 자세) · tp 꼬리 들기 · tyw 꼬리 좌우 · step 걸음 박자 · gait 걷는 정도 · tuck 다리를 뒤로 모음 (날 때)
  let ph = 0;
  const G = C.walker(0.07);
  hooks.pose = (P, { state, u, t, dt, once }) => {
    Object.assign(P, { nk: 0, hx: 0, hy: 0, hz: 0, jaw: 0, lean: 0, crouch: 0, puff: 0, wing: REST_W, wlift: 0, wtw: 0,
      straight: 0, tp: 0, tyw: Math.sin(t * 1.4) * 0.15, step: ph, gait: 0, tuck: 0 });
    if (state === 'idle') { // 고개를 갸웃·두리번, 꼬리를 살랑, 가끔 날개를 바스락
      const c = t % 7;
      P.hy = 0.4 * Math.sin(PI * 2 * seg(c, 1, 3.4));
      P.hz = 0.16 * Math.sin(t * 0.8);
      P.tyw = 0.3 * Math.sin(t * 1.4);
      P.wing = REST_W + 0.03 * Math.sin(t * 1.1);
      P.wlift = 0.12 * Math.sin(PI * seg(c, 4.6, 5.3)) * Math.abs(Math.sin(t * 22));
      return false;
    }
    if (state === 'walk') { // 종종걸음: 걸음마다 날개와 꼬리 끝 종이가 팔랑팔랑
      ph += dt * 2.2 * G.rate;
      const a = G.amp, s = Math.sin(ph * PI), s2 = Math.sin(ph * PI * 2);
      P.step = ph;
      P.gait = a;
      P.y = 0.002 * Math.abs(s) * a;
      P.rz = 0.05 * s * a;
      P.ry = 0.06 * Math.cos(ph * PI) * a;
      P.nk = 0.06 * s2 * a;
      P.hz = -0.04 * s * a;
      P.wing = REST_W + 0.05 * a + 0.04 * s2 * a;
      P.wlift = 0.12 * Math.sin(ph * PI * 2 + 0.8) * a;
      P.wtw = 0.12 * s * a;
      P.tyw = 0.3 * Math.sin(ph * PI - 0.6) * a;
      P.tp = 0.1 * s2 * a;
      return true;
    }
    if (state === 'flutter') { // 살짝 웅크렸다가 날개를 펴 파닥파닥 → 살짝 떠올라 둥실 → 내려앉아 방긋
      const prep = smooth(seg(u, 0, 0.3)) * (1 - smooth(seg(u, 0.3, 0.45)));
      const up = smooth(seg(u, 0.35, 0.8)) * (1 - smooth(seg(u, 1.8, 2.2)));
      const on = smooth(seg(u, 0.2, 0.45)) * (1 - smooth(seg(u, 2.05, 2.35)));
      P.wing = lerp(REST_W, 0.92, on);
      P.wlift = on * (0.1 + 0.5 * Math.sin(u * 30));
      P.crouch = 0.008 * prep;
      P.y = up * (0.02 + 0.004 * Math.sin(u * 7.5));
      P.lean = -0.1 * up;
      P.nk = -0.1 * up;
      P.tp = 0.3 * up;
      P.tuck = 0.25 * up;
      P.sy *= 1 - 0.12 * bounce(u - 2.2, 7, 22);
      if (up > 0.5) P.eyeS = 1.2;
      if (u > 2.25) P.eyes = 'happy';
      if (once('lift', 0.4)) C.dust(core, 0, 4, { size: 0.5 });
      if (once('down', 2.2)) C.dust(core, 0, 3, { size: 0.45 });
      return true;
    }
    if (state === 'attack') { // 입을 벌리며 목을 뒤로 당겼다가 앞으로 콕 (0.47초에 앙 닫음) → 천천히 되돌림
      const pull = smooth(seg(u, 0, 0.3));
      const go = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.7, 1.15));
      const wind = pull * (1 - go), bite = smooth(go) * (1 - back);
      P.nk = -0.45 * wind + 0.7 * bite;
      P.hx = -0.15 * wind + 0.1 * bite;
      P.jaw = u < 0.47 ? 0.9 * pull : 0;
      P.z = -0.008 * wind + 0.018 * bite;
      P.lean = -0.06 * wind + 0.12 * bite;
      P.crouch = 0.004 * wind;
      P.wing = REST_W + 0.1 * bite;
      P.tp = 0.25 * bite;
      P.eyes = 'angry';
      if (u >= 0.47 && u < 0.7) P.rz = Math.sin(u * 60) * 0.03;
      if (once('bite', 0.47)) snow(mouth, 0, 0, 1, 3, 0.16);
      return true;
    }
    if (state === 'skill') { // 접고 날아들기: 날개를 딱 접고 낮게 웅크려 부르르 → 1.0초에 쭉 뻗어 날아듦 → 1.4초부터 내려앉아 헉헉
      const fold = smooth(seg(u, 0, 0.22));
      const low = smooth(seg(u, 0.1, 0.45));
      const arrow = low * (1 - smooth(seg(u, END, END + 0.2))); // 화살 자세: 목을 앞으로 눕히고 꼬리를 곧게
      const shake = u < GO ? smooth(seg(u, 0.3, 0.6)) * (0.5 + 0.5 * seg(u, 0.3, GO)) : 0; // 갈수록 세게 떪
      const dash = smooth(seg(u, GO, GO + 0.07)) * (1 - smooth(seg(u, END - 0.04, END + 0.1)));
      const pant = smooth(seg(u, END + 0.1, END + 0.3)) * (1 - smooth(seg(u, 2.15, 2.4)));
      const huff = Math.sin((u - END) * PI * 2 * 2.6);
      P.wing = u < END ? REST_W * (1 - fold) : lerp(0, REST_W + 0.12 * pant, smooth(seg(u, END + 0.05, END + 0.4)));
      P.crouch = 0.018 * arrow * (1 - 0.5 * dash) + 0.004 * pant;
      P.lean = 0.1 * arrow;
      P.nk = 0.75 * arrow + 0.2 * dash + 0.25 * pant;
      P.hx = 0.1 * arrow + 0.25 * pant;
      P.straight = arrow;
      P.z = -0.008 * low * (u < GO ? 1 - dash : 0) + 0.012 * dash;
      P.y = 0.004 * dash;
      P.tuck = dash;
      P.x = Math.sin(u * 75) * 0.0022 * shake;
      P.rz = Math.sin(u * 62) * 0.035 * shake;
      P.sy *= 1 - 0.06 * dash - 0.14 * bounce(u - END, 7, 22);
      P.puff = pant * (0.5 + 0.5 * huff);
      P.jaw = 0.3 * dash + pant * (0.45 + 0.3 * huff);
      P.sweat = pant > 0.5;
      if (once('go', GO)) { snow(core, 0, -0.02, -1, 7, 0.4); C.dust(core, 0, 5); }
      if (dash > 0.3 && once(`t${Math.floor(u / 0.07)}`, 0)) snow(core, 0.004, -0.03, -1, 1, 0.22);
      if (once('land', END)) { C.dust(core, 0, 4, { size: 0.55 }); snow(core, 0, 0.02, 1, 3, 0.18); }
      if (u < END) P.eyes = 'angry'; else if (pant > 0.4) P.eyes = 'closed';
      P.blink = 1;
      return true;
    }
    if (state === 'breath') { // 펴고 찬 숨: 날개를 활짝 펴고 가슴을 부풀리며 고개를 뒤로 → 1.0초에 고개를 내밀어 찬 숨 → 1.6초까지 뿜고 날개를 내림
      const open = outBack(seg(u, 0.05, 0.4), 1.4);
      const close = smooth(seg(u, 1.65, 2.15));
      const inhale = smooth(seg(u, 0.15, 0.9)) * (1 - smooth(seg(u, FIRE - 0.04, FIRE + 0.08)));
      const fire = smooth(seg(u, FIRE - 0.04, FIRE + 0.08)) * (1 - smooth(seg(u, STOP, STOP + 0.3)));
      P.wing = lerp(lerp(REST_W, 1, open), REST_W, close);
      P.wlift = 0.18 * inhale + (0.1 + 0.04 * Math.sin(u * 48)) * fire;
      P.puff = inhale + fire * (1 - seg(u, FIRE, STOP));
      P.lean = -0.22 * inhale + 0.12 * fire;
      P.nk = -0.55 * inhale + 0.5 * fire;
      P.hx = -0.35 * inhale + 0.05 * fire;
      P.jaw = fire * (0.85 + 0.1 * Math.sin(u * 40));
      P.z = -0.006 * inhale + 0.008 * fire;
      P.sy *= 1 + 0.04 * inhale;
      P.tp = 0.3 * inhale + 0.15 * fire;
      if (u < FIRE) P.rz = Math.sin(u * 50) * 0.012 * smooth(seg(u, 0.6, 0.95));
      if (once('puff', FIRE)) blow(9, 0.42);
      if (u >= FIRE && u < STOP && once(`b${Math.floor((u - FIRE) / 0.05)}`, 0)) blow(2, 0.34);
      if (u < STOP + 0.1) P.eyes = 'angry';
      P.blink = 1;
      return true;
    }
    if (state === 'notice') { P.wing = REST_W + 0.2; P.jaw = 0.4; P.tp = 0.3; } // 날개를 움찔, 입을 벌림
    if (state === 'angry') { P.wing = REST_W + 0.15 + 0.05 * Math.sin(u * 40); P.wlift = 0.1 * Math.sin(u * 40); P.jaw = 0.5; P.tp = 0.35; } // 날개를 부르르, 꼬리를 세움
    if (state === 'hit') P.wing = REST_W + 0.25 * Math.exp(-5 * u);
    if (state === 'die') P.jaw = 0.4;
    return false;
  };

  const hv = new THREE.Vector3();
  hooks.apply = (P, { t }) => {
    P.red = Math.min(P.red, 0.15); // 성나도 흰 종이가 분홍으로 물들지 않게
    const lp = P.limp;
    trunk.position.set(0, TRUNK_Y - P.crouch, 0);
    trunk.rotation.x = P.lean;
    chest.scale.set(1 + 0.14 * P.puff, 1 + 0.12 * P.puff, 1 + 0.05 * P.puff);
    // 목·머리: 목이 기울고 몸이 숙여져도 머리는 앞을 봄
    const nk = NECK0 + P.nk + 0.4 * lp;
    neckG.rotation.x = nk;
    head.rotation.set(P.hx - nk - P.lean, P.hy, P.hz - 0.25 * lp);
    const open = Math.max(P.jaw, P.mouth === 'o' || P.mouth === 'grit' ? 0.45 : P.mouth === 'wavy' ? 0.25 : 0); // 표정 입 대신 턱을 벌림
    jawUp.rotation.x = -0.25 * open;
    jawLo.rotation.x = 0.6 * open;
    // 꼬리: 평소엔 살짝 처졌다가 끝이 들림, 화살 자세에선 곧게
    tail1.rotation.set(lerp(-0.25, 0.04, P.straight) + 0.5 * P.tp - 0.3 * lp, 0.6 * P.tyw, 0);
    tail2.rotation.set(lerp(0.45, 0, P.straight) + P.tp - 0.3 * lp, P.tyw, 0);
    fin.rotation.z = Math.sin(t * 9) * 0.3 * P.gait;
    // 날개: 벌림 정도 하나로 향하는 쪽·기울기·부채 벌어짐이 함께 바뀜
    const w = Math.min(1.15, Math.max(0, P.wing + 0.25 * lp));
    for (const W of wings) {
      W.g.rotation.y = -W.s * lerp(SWEEP0, SWEEP1, w);
      W.pitch.rotation.x = 0.28 * w + P.wlift + W.s * P.wtw - 0.2 * lp;
      W.roll.rotation.z = -W.s * ROLL * Math.max(0, 1 - w);
      W.blades.forEach((b, k) => {
        b.rotation.y = W.s * k * FAN * Math.min(1, w);
        b.visible = k === 0 || w > 0.03; // 딱 접으면 빨간 속장은 숨김 (흰 화살촉만 보이게)
      });
    }
    // 다리: 엉덩이 관절은 몸통을 따라가고, 발이 땅에 닿도록 다리를 벌린다 (몸이 뜨면 뒤로 늘어뜨림)
    for (const L of legs) {
      hv.copy(L.hip).applyEuler(trunk.rotation).add(trunk.position);
      const h = hv.y + P.y; // 땅에서 관절까지 높이
      const air = Math.max(clamp01((h - LEG_L - 0.004) / 0.008), P.tuck);
      let rot = -L.f * Math.acos(Math.min(1, Math.max(0.3, h / LEG_L))); // 앞발은 앞으로 · 뒷발은 뒤로
      let up = 0;
      if (P.gait > 0.01) {
        const c = P.step * PI + L.diag;
        rot += 0.42 * Math.sin(c) * P.gait; // 디딘 발은 뒤로 쓸리고
        up = Math.max(0, -Math.cos(c)) * 0.004 * P.gait; // 앞으로 옮기는 발은 살짝 듦
      }
      rot = lerp(lerp(rot, lerp(0.35, 1.25, P.tuck), air), -L.f * 0.5, lp);
      L.g.position.set(hv.x, hv.y + up, hv.z);
      L.g.rotation.set(rot, 0, -L.s * 0.12 * lp);
      const loose = Math.max(air, lp);
      L.foot.rotation.x = -rot * (1 - loose) + 0.5 * loose; // 땅에 닿은 발바닥은 평평하게, 뜨면 발끝이 처짐
    }
  };
  return C.api;
}
