// 연 꼬리 용: 눈꽃 설산 꼭대기 던전 "바람 끝 둥지"의 보스 (Lv59). 나쁜 용이 아니라 줄이 끊어져 떠밀려 온 연이라, 표정이 순하고 어리둥절하다
// 얼굴은 방패연: 네모난 흰 한지 · 가운데 둥근 방구멍(숨이 나오는 곳) · 이마에 빨간 꼭지 · 대나무 살(X 와 가로·세로)이 비침 · 크고 순한 눈 둘과 작은 입
// 몸은 길고 가는 종이 뱀 몸(흰 한지에 옅은 하늘빛 그늘 · 등에 작은 세모 지느러미 종이) · 짧은 앞발 둘 · 금색 종이 뿔 둘
// 꼬리는 빨강·파랑·노랑 색종이 띠가 번갈아 이어진 아주 긴 마디 꼬리. 평소에는 끝이 돌돌 말려 있고 물결치며 나부낀다
// 목에는 끊어진 연줄(가는 흰 줄, 끝이 풀림)이 늘어져 흔들린다. 늘 땅에서 조금 떠 있다 (그림자는 바깥 코드가 그림)
// 종이접기 새끼용(agiyong.js)을 부르는 보스라, 같은 방식으로 면이 똑 끊어지는 각진 종이 면으로 만든다
// 동작 이름·닿는 때(hit·hits·spin)는 forestboss.js 가 같은 표에서 읽는다. 맞는 판정·바닥 예고는 바깥 코드가 하고, 여기서는 몸짓과 눈가루·찬 숨만 낸다
// 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCritter, PI, seg, smooth, lerp, bounce, wobble, clamp01 } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · hits: 찬 숨을 뿜는 때 (rageHits: 화났을 때) · spin: 돌풍을 모으기 시작하는 때
export const YEONYONG_MOTIONS = {
  sleep: { label: '잠 (똬리 틀고 쿨쿨)', loop: true },
  wake: { label: '깨어남', dur: 2.2 },
  idle: { label: '대기', loop: true },
  walk: { label: '날기 (나풀나풀)', loop: true },
  bite: { label: '꼬리 찰싹', dur: 1.3, hit: 0.55 },
  stroke: { label: '찬 숨 (세 갈래 · 화나면 다섯)', dur: 3.0, hits: [1.0, 1.4, 1.8], rageHits: [1.0, 1.3, 1.6, 1.9, 2.2] },
  tail: { label: '꼬리 휘감기', dur: 2.2, hit: 1.1 },
  tide: { label: '돌풍', dur: 3.4, spin: 0.4, hit: 2.4 },
  howl: { label: '새끼용 부르기', dur: 2.4, hit: 1.2 },
  phase: { label: '분노', dur: 1.6 },
  soar: { label: '하늘로 떠오름 (기믹)', loop: true },
  burst: { label: '내리꽂기 (기믹 실패)', dur: 2.2, hit: 1.3 },
  down: { label: '끌려 내려와 철퍼덕 (무너짐)', loop: true },
  last: { label: '다시 묶인 연 (진 뒤)', dur: 4.0 },
  die: { label: '머쓱 (살포시 내려앉음)', dur: 2.0 },
};

const ALT = 0.085; // 평소 목 높이 (연 얼굴 아랫변이 땅에서 0.05 떠 있음)
const FLY_Z = 0.11; // 목 자리 (몸 한가운데가 가운데에 오도록 앞으로)
const KITE_W = 0.124, KITE_H = 0.16, KITE_T = 0.005; // 방패연 너비 · 높이 · 두께
const KC = 0.045; // 목에서 연 한가운데(방구멍)까지 높이
const KZ = 0.01; // 목에서 연 뒷면까지
const HOLE_R = 0.021; // 방구멍 반지름
const TOP = ALT + KC + KITE_H / 2 + 0.018; // 뿔 끝 높이
const NB = 6, BL = 0.04; // 몸 마디 수 · 마디 길이 (몸 0.24)
const NT = 12, TL = 0.034; // 꼬리 마디 수 · 마디 길이 (꼬리 0.41)
const HIGH = 0.45; // 기믹 때 떠오르는 높이
const LOW = 0.016; // 바닥에 내려앉았을 때 목 높이
const NS = 10; // 연줄 토막 수
const K = { paper: '#fffaf0', white: '#ffffff', pale: '#e8f1fa', shade: '#cfdcea', belly: '#dcebf7', fin: '#9fd0f0', fin2: '#86bfe6', bamboo: '#d9c48f',
  red: '#e8554a', red2: '#d2463c', blue: '#4f8de8', blue2: '#3f78d0', yellow: '#f6c945', yellow2: '#e0b030', gold: '#f2c14e', gold2: '#dba83a',
  string: '#ffffff', snow: '#ffffff', ice: '#cfe8fb' };
const TAIL_COLORS = [[K.red, K.red2], [K.blue, K.blue2], [K.yellow, K.yellow2]];

// 열쇠 시간표 → 그때의 값 (내려갈 땐 점점 빠르게)
const keyed = (list, u) => {
  for (let i = 0; i < list.length - 1; i++) {
    const [t0, a] = list[i], [t1, b] = list[i + 1];
    if (u >= t0 && u <= t1) { const k = t1 > t0 ? (u - t0) / (t1 - t0) : 1; return lerp(a, b, a > b ? k * k : smooth(k)); }
  }
  return u < list[0][0] ? list[0][1] : list[list.length - 1][1];
};

// 각진 면 모양: V 꼭짓점 목록 · F 면 목록 [[꼭짓점 번호들(둘레 순서), 색, 바깥쪽(없으면 모양 가운데에서 바깥으로)]]
// 꼭짓점을 면끼리 나눠 쓰지 않아서 면마다 밝기가 똑 끊어진다 (종이 접은 면 · 종이접기 새끼용과 같은 방식)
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

// 평소(떠서 살랑살랑) 자세 값. 동작마다 이 값에서 바꾼다
// alt 목 높이 · pitch 온몸 기울기 (+ 머리가 아래로) · yaw 온몸 돌리기 (+ 오른쪽) · roll 좌우 기우뚱
// hx·hy·hz 연 얼굴 (hx + 숙임 · - 젖힘) · hup 연 얼굴을 목에서 들어 올림
// bc 몸 마디마다 옆으로 굽힘 (똬리) · bw 몸 좌우 물결 · bwp 몸 위아래 물결 · bp0 몸 첫 마디 기울기 (- 아래로 늘어짐) · bp 그다음 마디마다 (+ 다시 들림) · zig 마디가 지그재그로 꺾임 (늘어짐)
// tc 꼬리 마디마다 옆으로 말림 · tcg 끝으로 갈수록 더 말림 · tp0 꼬리 첫 마디 들기 · tp 그다음 마디마다 · tw 꼬리 좌우 물결 · twp 위아래 물결 · wsp 물결 빠르기
// ar·al 오른 앞발·왼 앞발을 앞으로 듦 · asp 앞발을 옆으로 벌림 · strLen 연줄 길이 · taut 연줄이 팽팽함 (0~1) · ssw 연줄 흔들림
const REST = { alt: ALT, pitch: 0, yaw: 0, roll: 0, hx: -0.12, hy: 0, hz: 0, hup: 0, bc: 0, bw: 0.1, bwp: 0.04, bp0: 0, bp: 0, zig: 0,
  tc: -0.2, tcg: 0.08, tp0: 0.65, tp: 0, tw: 0.16, twp: 0.05, wsp: 2.2, ar: 0.3, al: 0.3, asp: 0.3, strLen: 0.1, taut: 0, ssw: 1 };
// 잠: 바닥에 내려앉아 몸과 꼬리를 둘둘 말고, 연 얼굴은 똬리에 기대어 뒤로 누움
const SLEEP_P = { alt: LOW, hx: -1.1, hup: 0.014, bc: 0.55, bw: 0, bwp: 0, tc: 0.5, tcg: 0.03, tp0: 0.1, tw: 0, twp: 0, wsp: 1, ar: 1.4, al: 1.4, asp: 0.5, ssw: 0 };
// 무너짐: 바닥에 납작하게 뻗음 (연 얼굴은 하늘을 보고 누워서 빙글빙글 도는 눈이 위에서 보인다), 몸은 지그재그로 풀리고 꼬리는 축 늘어짐
const DOWN_P = { alt: LOW, hx: -1.42, hup: 0.014, bc: 0.06, bw: 0, bwp: 0, zig: 1, tc: 0.1, tcg: 0.012, tp0: 0, tw: 0, twp: 0, wsp: 1, ar: 1.5, al: 1.5, asp: 1.2, ssw: 0 };
// P 의 값을 자세표 쪽으로 w 만큼 옮김
const toward = (P, pose, w) => { for (const k in pose) P[k] = lerp(P[k], pose[k], w); };
// 고개를 쳐든 뱀처럼 앞몸을 세움: 목이 0.1 높아지고 앞 마디가 아래로 늘어졌다 뒤로 갈수록 다시 평평해짐
const rear = (P, k) => { P.alt += 0.1 * k; P.bp0 -= 1.0 * k; P.bp += 0.2 * k; };

export function createYeonyong({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '연 꼬리 용', motions: YEONYONG_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 });
  const { core, add, mat, hooks } = C;
  const PAPER = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true }); // 종이: 면마다 색을 칠함
  const HANJI = mat(K.paper, 0.95), BAMBOO = mat(K.bamboo, 0.85), RED = mat(K.red, 0.9), BLUE = mat(K.blue, 0.9), YELLOW = mat(K.yellow, 0.9), WHITE = mat(K.white, 0.9);
  const STRING = mat(K.string, 0.9), SNOW = mat(K.snow, 1), ICE = mat(K.ice, 0.6);
  const LINE = 0.0026, LINE_S = 0.0019; // 윤곽선: 눈·얼음 굴이 밝아서 조금 굵게 (큰 부품 · 작은 부품)
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // 화나도 붉어지지 않는 부품 (색종이 꼬리·뿔·연줄): 흰 종이만 발그레해지게
  const calm = (m) => { m.userData.noRed = true; return m; };
  const flat = (m) => { m.userData.noOutline = true; m.castShadow = false; return m; };

  // ── 나는 묶음: 목 자리. 온몸의 높이·기울기를 정한다 (연 얼굴·몸 마디·꼬리 마디가 모두 여기서 이어짐) ──
  const fly = new THREE.Group();
  fly.name = '나는 몸';
  fly.rotation.order = 'YXZ'; // 먼저 방향을 돌리고, 그 방향으로 기울임
  fly.position.set(0, ALT, FLY_Z);
  core.add(fly);

  // ── 연 얼굴: 방구멍이 뚫린 네모난 한지 판 + 대나무 살 + 이마의 빨간 꼭지 + 금색 종이 뿔 둘 ──
  const head = new THREE.Group();
  head.name = '연 얼굴';
  head.rotation.order = 'YXZ';
  fly.add(head);
  {
    const sh = new THREE.Shape();
    sh.moveTo(-KITE_W / 2, -KITE_H / 2);
    sh.lineTo(KITE_W / 2, -KITE_H / 2);
    sh.lineTo(KITE_W / 2, KITE_H / 2);
    sh.lineTo(-KITE_W / 2, KITE_H / 2);
    sh.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, HOLE_R, 0, PI * 2, true);
    sh.holes.push(hole);
    add(new THREE.ExtrudeGeometry(sh, { depth: KITE_T, bevelEnabled: false, curveSegments: 28 }).translate(0, KC, KZ), HANJI, head, '방패연', LINE);
    // 대나무 살: 머릿살(윗변) · 허릿살(가로) · 중살(세로) · 장살 둘(X). 종이보다 살짝 두꺼워 앞에서는 비쳐 보이고, 방구멍 안과 뒷면에서는 살이 그대로 보인다
    const rib = (w, h) => new THREE.BoxGeometry(w, h, KITE_T + 0.0008);
    const diag = Math.hypot(KITE_W, KITE_H) - 0.006, ang = Math.atan2(KITE_W, KITE_H);
    const ribs = mergeGeometries([rib(KITE_W - 0.002, 0.004).translate(0, KITE_H / 2 - 0.003, 0), rib(KITE_W - 0.002, 0.0036), rib(0.0036, KITE_H - 0.002),
      rib(0.0036, diag).rotateZ(ang), rib(0.0036, diag).rotateZ(-ang)]).translate(0, KC, KZ + KITE_T / 2);
    flat(calm(add(ribs, BAMBOO, head, '대나무 살', 0)));
    // 꼭지: 이마의 빨간 둥근 무늬
    flat(calm(add(new THREE.CylinderGeometry(0.014, 0.014, 0.0008, 28).rotateX(PI / 2).translate(0, KC + 0.057, KZ + KITE_T + 0.0007), RED, head, '꼭지', 0)));
    // 뿔: 금색 종이를 접은 세모뿔, 윗변 두 귀퉁이에서 바깥으로 살짝 누움
    const hornGeo = prism([[[0, 0, 0.005], [0.006, 0, -0.004], [-0.006, 0, -0.004]], [[0, 0.024, 0]]], (j, i) => (i === 1 ? K.gold2 : K.gold), K.gold2, null);
    for (const s of [-1, 1]) {
      const h = calm(add(hornGeo, PAPER, head, '뿔', LINE_S));
      h.position.set(s * 0.04, KC + KITE_H / 2 - 0.002, KZ + KITE_T / 2);
      h.rotation.set(-0.15, 0, -s * 0.38);
    }
  }
  // 얼굴 그림: 연이 평평해서, 아주 큰 공의 겉면을 연 앞면에 맞대어 그림판을 붙인다. 눈은 방구멍 위 양옆, 작은 입은 방구멍 아래
  const FR = 4;
  C.makeFace({ parent: head, c: [0, KC, KZ + KITE_T + 0.001 - FR], r: [FR, FR, FR] },
    { eye: 0.052, gap: 0.038, y: KC + 0.03, mouthY: KC - 0.038, mouthW: 0.03, mouth: 'o', blush: [0.046, KC + 0.011, 0.022] });
  const holeAt = new THREE.Object3D(); // 방구멍: 찬 숨이 나오는 자리
  holeAt.position.set(0, KC, KZ + KITE_T + 0.004);
  head.add(holeAt);

  // ── 몸: 등마루가 솟은 오각 종이 통 여섯 마디가 목에서 뒤로 이어짐 (뒤로 갈수록 가늘어짐). 등 비탈은 흰색·옅은 하늘빛, 옆구리는 그늘, 배는 하늘빛 ──
  const RING = [[0, 0.017], [0.017, 0.004], [0.011, -0.013], [-0.011, -0.013], [-0.017, 0.004]]; // 등마루 · 오른 어깨 · 오른 배 · 왼 배 · 왼 어깨
  const ring = (z, k) => RING.map(([x, y]) => [x * k, y * k, z]);
  const thick = (i) => lerp(1, 0.6, i / NB); // 마디 굵기
  const bodySegs = [];
  for (let i = 0, parent = fly; i < NB; i++) {
    const g = new THREE.Group();
    g.position.set(0, 0, i ? -BL : 0);
    parent.add(g);
    add(prism([ring(0.006, thick(i)), ring(-BL - 0.006, thick(i + 1))],
      (j, f) => (f === 2 ? K.belly : f === 1 || f === 3 ? K.shade : (i + (f ? 1 : 0)) % 2 ? K.pale : K.white), K.shade, K.shade), PAPER, g, '몸 마디', LINE);
    if (i) { // 등 지느러미: 얇은 하늘빛 세모 종이
      const y0 = 0.017 * thick(i + 0.5) - 0.002, th = 0.0008;
      const tri = [[0, y0, -0.006], [0, y0 + 0.013 * thick(i), -0.025], [0, y0, -0.033]];
      const Vf = [...tri.map(([, y, z]) => [th, y, z]), ...tri.map(([, y, z]) => [-th, y, z])];
      calm(add(facets(Vf, [[[0, 1, 2], K.fin, [1, 0, 0]], [[3, 4, 5], K.fin2, [-1, 0, 0]], [[0, 1, 4, 3], K.fin, [0, 1, 1]], [[1, 2, 5, 4], K.fin2, [0, 1, -1]]]), PAPER, g, '등 지느러미', LINE_S));
    }
    bodySegs.push(g);
    parent = g;
  }

  // ── 앞발 둘: 위가 넓고 아래가 좁은 짧은 종이 통 + 뾰족한 발끝. 둘째 몸 마디 아래에 달려 늘어짐 ──
  const box = (y, rx, rz) => [[-rx, y, rz], [rx, y, rz], [rx, y, -rz], [-rx, y, -rz]];
  const armGeo = prism([box(0.004, 0.0055, 0.0055), box(-0.028, 0.004, 0.004), [[0, -0.04, 0.003]]], (j, f) => (j ? K.pale : f === 0 ? K.white : f === 2 ? K.shade : K.pale), K.shade, null);
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.013, -0.006, -0.012);
    bodySegs[1].add(g);
    add(armGeo, PAPER, g, '앞발', LINE_S);
    return { g, s };
  });

  // ── 꼬리: 가운데가 접힌 색종이 띠 열두 마디 (빨강 · 파랑 · 노랑이 번갈아). 끝으로 갈수록 좁아지고 맨 끝은 뾰족함 ──
  const strip = (z, w) => [[-w, 0, z], [0, 0.003, z], [w, 0, z], [w, -0.0014, z], [0, 0.0014, z], [-w, -0.0014, z]];
  const tailW = (j) => lerp(0.0145, 0.008, j / NT);
  const tailSegs = [];
  for (let j = 0, parent = bodySegs[NB - 1]; j < NT; j++) {
    const g = new THREE.Group();
    g.position.set(0, 0, j ? -TL : -BL);
    parent.add(g);
    const [c1, c2] = TAIL_COLORS[j % 3];
    const end = j === NT - 1 ? [[0, 0.001, -TL - 0.012]] : strip(-TL - 0.004, tailW(j + 1));
    calm(add(prism([strip(0.004, tailW(j)), end], (q, f) => (f === 0 ? c1 : c2), c2, c2), PAPER, g, '꼬리 띠', LINE_S));
    tailSegs.push(g);
    parent = g;
  }
  const tipAt = new THREE.Object3D(); // 꼬리 끝 (찰싹 닿는 자리)
  tipAt.position.set(0, 0, -TL - 0.01);
  tailSegs[NT - 1].add(tipAt);

  // ── 끊어진 연줄: 목에서 아래로 늘어진 가는 흰 줄. 몸이 기울어도 땅 쪽으로 늘어지도록 몸 묶음 밖(core)에 두고 매 장면 자리를 잡는다 ──
  const stringG = new THREE.Group();
  stringG.name = '연줄';
  core.add(stringG);
  const cordGeo = new THREE.CylinderGeometry(0.0012, 0.0012, 1, 6);
  const cords = Array.from({ length: NS }, () => calm(add(cordGeo, STRING, stringG, '연줄 토막', 0.0013)));
  const fray = new THREE.Group(); // 풀린 끝: 가는 올 세 가닥
  stringG.add(fray);
  for (const a of [-0.5, 0.05, 0.55]) {
    const m = calm(add(new THREE.CylinderGeometry(0.0007, 0.0004, 0.014, 5).translate(0, -0.007, 0), STRING, fray, '풀린 올', 0.001));
    m.rotation.set(a * 0.6, 0, a);
  }
  const pts = Array.from({ length: NS + 1 }, () => V3(0, 0, 0));
  const DOWN = V3(0, -1, 0), vA = V3(0, 0, 0), vB = V3(0, 0, 0), vN = V3(0, 0, 0);
  const placeString = (P, t) => {
    fly.updateMatrix();
    vN.set(0, -0.014, 0.006).applyMatrix4(fly.matrix); // 줄이 묶인 목 아래 (core 기준)
    const L = Math.max(0.02, P.strLen), hang = Math.max(0, vN.y - 0.003), taut = clamp01(P.taut);
    vB.set(0.02, 0.012, vN.z + 0.3); // 팽팽할 때 줄이 닿는 먼 땅
    for (let k = 0; k <= NS; k++) {
      const s = (L * k) / NS, p = pts[k];
      if (s <= hang) { // 공중에 늘어진 부분: 아래로 갈수록 크게 흔들림
        const sw = 0.02 * P.ssw * (s / L) ** 1.5;
        p.set(vN.x + sw * Math.sin(t * 2.3 - s * 9), vN.y - s, vN.z + sw * 0.7 * Math.sin(t * 1.7 - s * 7 + 1));
      } else { // 땅에 닿은 나머지는 바닥에 비스듬히 누움
        const r = s - hang;
        p.set(vN.x + 0.5 * r + 0.006 * Math.sin(r * 40), 0.003, vN.z + 0.87 * r);
      }
      if (taut > 0.001) p.lerp(vA.copy(vN).lerp(vB, k / NS), taut);
    }
    for (let k = 0; k < NS; k++) {
      const m = cords[k], len = Math.max(1e-4, vA.copy(pts[k + 1]).sub(pts[k]).length());
      m.position.copy(pts[k]).add(pts[k + 1]).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(DOWN, vA.divideScalar(len));
      m.scale.set(1, len, 1);
      if (k === NS - 1) { fray.position.copy(pts[NS]); fray.quaternion.copy(m.quaternion); }
    }
  };

  hooks.lie = 0;
  hooks.back = 0;
  hooks.topY = TOP + 0.015;
  hooks.bangX = 0.05;
  hooks.angerX = -0.06;
  hooks.markZ = FLY_Z;
  hooks.sweatAt = [0.055, ALT + 0.1, FLY_Z + 0.02];
  hooks.dust = 'snow';
  hooks.breath = 2.0;

  // ── 효과: 찢긴 종이 조각 · 눈가루 · 찬 숨 덩이 ──
  const scrap = new THREE.CylinderGeometry(0.007, 0.007, 0.0008, 3); // 찢긴 종이 조각 (납작한 세모)
  const flake = new THREE.OctahedronGeometry(0.0045, 0).scale(1, 0.4, 1); // 눈가루 조각 (납작한 마름모)
  const frost = new THREE.IcosahedronGeometry(0.007, 0); // 찬 숨 덩이 (각진 알)
  const rnd = (a = 1) => (Math.random() - 0.5) * a;
  // obj 가 바라보는 쪽 (효과 좌표)
  const dirOf = (obj) => C.at(obj, 0, 0, 1).sub(C.at(obj, 0, 0, 0)).normalize();
  // 찬 숨: 방구멍에서 연 얼굴이 보는 쪽으로 퍼져 나가는 눈가루와 하얀 덩이
  const blow = (n, speed, spread = 0.5, up = 0) => {
    const from = C.at(holeAt, 0, 0, 0), d = dirOf(holeAt);
    for (let i = 0; i < n; i++) {
      const big = i % 3 === 0, v = d.clone().multiplyScalar(speed * (0.6 + Math.random() * 0.7));
      v.x += rnd(spread) * speed; v.y += rnd(spread * 0.5) * speed + up; v.z += rnd(spread) * speed;
      C.drift(big ? frost : flake, i % 3 === 1 ? ICE : SNOW, from, { life: 0.5 + Math.random() * 0.3, size: (big ? 0.9 : 0.7) + Math.random() * 0.6, v });
    }
  };
  // 바람을 모음: 앞쪽 먼 데서 방구멍으로 빨려 드는 눈가루
  const gather = (n) => {
    const to = C.at(holeAt, 0, 0, 0), k = fxParent ? C.api.root.scale.x : 1;
    for (let i = 0; i < n; i++) {
      const off = dirOf(holeAt).multiplyScalar(0.22 + Math.random() * 0.1).add(V3(rnd(0.22), rnd(0.14), rnd(0.22)));
      C.drift(flake, i % 2 ? ICE : SNOW, to.clone().addScaledVector(off, k), { life: 0.5, size: 0.7 + Math.random() * 0.5, v: off.multiplyScalar(-1.8) });
    }
  };
  // 눈가루가 사방으로 튐
  const snowChips = (obj, y, n, speed = 0.3) => C.chips(flake, [SNOW, ICE], obj, y, n, speed, false);
  hooks.hitFx = () => C.chips(scrap, [WHITE, RED, BLUE, YELLOW], bodySegs[1], 0, 5, 0.3);
  hooks.dieFx = () => {};
  // 일정한 사이마다 한 번씩 (되풀이 동작에서 눈가루를 낼 때)
  const ticks = {};
  const every = (key, period, time) => { const i = Math.floor(time / period); if (ticks[key] === i) return false; ticks[key] = i; return true; };

  // 다시 묶인 연 (진 뒤): 연줄이 팽팽해지며(0.5~1.3초) 하늘로 반듯하게 떠오르고(0.3~1.6초), 몸은 연 아래로 곧게 늘어지고 꼬리는 뒤로 나부낌
  // → 오른 앞발로 먼 쪽을 가리키며(1.9~2.5초) 웃음. hold: 다 끝난 뒤 그 자세로 떠 있을 때
  const lastPose = (P, u, t) => {
    const up = smooth(seg(u, 0.3, 1.6)), pt = smooth(seg(u, 1.9, 2.5));
    P.alt = ALT + 0.34 * up + 0.008 * Math.sin(t * 1.5) * up;
    P.bp0 = -1.3 * up;
    P.bw = lerp(0.1, 0.04, up);
    P.bwp = lerp(0.04, 0.015, up);
    P.tp0 = lerp(REST.tp0, 0.85, up);
    P.tc = lerp(REST.tc, 0.02, up);
    P.tcg = lerp(REST.tcg, 0.02, up);
    P.tw = 0.12;
    P.hx = lerp(-0.12, 0.08, up);
    P.hz = 0.03 * Math.sin(t * 1.1) * up;
    P.roll = 0.03 * Math.sin(t * 0.9) * up;
    P.taut = smooth(seg(u, 0.5, 1.3));
    P.strLen = 0.1 + 0.4 * up;
    P.ar = lerp(0.3, 0.55 + 0.05 * Math.sin(t * 3), pt); // 몸이 곧게 늘어져 있어 앞발은 앞을 향한다: 오른발을 쭉 내밂
    P.al = lerp(0.3, -1.1, up); // 왼발은 배에 붙임
    P.asp = lerp(0.3, 0.12, up);
    if (u > 1.4) { P.eyes = 'happy'; P.blink = 1; P.mouth = 'smile'; }
    else if (u > 0.3) { P.eyeS = 1.3; P.blink = 1; }
  };

  let ph = 0, speed = 0, rage = false, seen = 'idle', held = false;
  hooks.pose = (P, { state, u, t, once }) => {
    if (state !== seen) { held = state === 'idle' && seen === 'last'; seen = state; } // 줄이 다시 묶인 뒤에는 그 자세로 떠 있음
    Object.assign(P, REST);
    if (state === 'last' || held) { lastPose(P, held ? 4 : u, t); return true; }
    if (state === 'idle') {
      // 떠서 살랑살랑: 위아래로 둥실, 가끔 어리둥절 두리번(1.5~4초), 가끔 제 꼬리를 돌아봄(5.5~7초)
      const c = t % 8;
      P.alt = ALT + 0.008 * Math.sin(t * 1.6);
      P.roll = 0.05 * Math.sin(t * 1.1);
      P.hy = 0.3 * Math.sin(PI * 2 * seg(c, 1.5, 4.0)) - 0.45 * Math.sin(PI * seg(c, 5.5, 7.0));
      P.hz = 0.06 * Math.sin(t * 0.9);
      P.ar = 0.3 + 0.1 * Math.sin(t * 1.3);
      P.al = 0.3 - 0.1 * Math.sin(t * 1.3);
      return true;
    }
    if (state === 'sleep') {
      // 똬리 틀고 쿨쿨: 바닥에 내려앉아 몸과 꼬리를 둘둘 말고, 연 얼굴이 숨결에 오르내림 · 연줄은 바닥에 늘어짐 · 방구멍에서 가끔 눈가루가 폴폴
      toward(P, SLEEP_P, 1);
      P.hx += 0.035 * Math.sin(t * 1.3);
      P.hup += 0.002 * Math.sin(t * 1.3);
      P.eyes = 'closed'; P.blink = 1; P.mouth = 'cat';
      if (every('zz', 2.4, t)) blow(2, 0.1, 0.3, 0.06);
      return true;
    }
    if (state === 'wake') {
      // 눈을 끔뻑(0.45초) → 바람에 훅 떠오르며(0.4~1.2초) 꼬리가 풀려 크게 나부낌 → 어리둥절 두리번 → 제자리
      const w = 1 - smooth(seg(u, 0.4, 1.2));
      toward(P, SLEEP_P, w);
      const whip = Math.sin(PI * seg(u, 0.5, 1.9));
      P.alt += 0.045 * Math.sin(PI * seg(u, 0.5, 1.7));
      P.pitch = -0.3 * Math.sin(PI * seg(u, 0.4, 1.3));
      P.tw += 0.3 * whip;
      P.bw += 0.12 * whip;
      P.wsp = 2.2 + 4 * whip;
      P.hy = 0.35 * Math.sin(PI * 2 * seg(u, 1.3, 2.1));
      if (u < 0.45) { P.eyes = 'closed'; P.blink = 1; P.mouth = 'cat'; }
      else if (u < 1.5) { P.eyeS = 1.35; P.blink = 1; }
      if (once('rise', 0.5)) { C.dust(core, 0.004, 9, { size: 0.8, spread: 0.08, speed: 0.2 }); snowChips(core, 0.02, 6, 0.3); }
      return true;
    }
    if (state === 'walk') {
      // 나풀나풀 날기: 몸을 앞으로 살짝 숙이고 온몸이 물결침, 꼬리는 뒤로 길게 풀려 나부낌
      const k = clamp01(speed / 0.12);
      P.alt = ALT + 0.01 * Math.sin(t * 3);
      P.pitch = 0.1;
      P.roll = 0.09 * Math.sin(t * 1.5);
      P.bw = 0.18;
      P.bwp = 0.06;
      P.tc = 0.03;
      P.tcg = 0.026;
      P.tp0 = 0.25;
      P.tw = 0.26;
      P.wsp = lerp(3.2, 6.5, k);
      P.ar = 0.1; P.al = 0.1;
      return true;
    }
    if (state === 'bite') {
      // 꼬리 찰싹: 몸을 살짝 틀었다(0~0.35초) 홱 돌려 곧게 편 꼬리 끝으로 앞을 찰싹(0.55초) → 되돌아옴
      const wind = smooth(seg(u, 0, 0.35)) * (1 - smooth(seg(u, 0.42, 0.55)));
      const snap = smooth(seg(u, 0.42, 0.55)) * (1 - smooth(seg(u, 0.8, 1.22)));
      P.ry = -0.5 * wind + PI * snap;
      P.tc = lerp(REST.tc, -0.12, snap) + 0.06 * wind; // 꼬리 끝은 말린 채로 (닿는 자리가 몸에서 너무 멀어지지 않게)
      P.tcg = lerp(REST.tcg, 0.07, snap);
      P.tp0 = lerp(REST.tp0, 0.05, snap);
      P.z = -0.09 * snap; // 돌면서 뒤로 물러나 꼬리만 앞에 닿게
      P.tw = 0.16 + 0.35 * snap * Math.abs(bounce(u - 0.55, 5, 24));
      P.bc = 0.1 * wind - 0.04 * snap;
      P.alt = ALT - 0.02 * snap;
      P.hy = -0.5 * snap; // 고개는 뒤돌아 꼬리 쪽을 봄
      if (u > 0.3 && u < 0.95) { P.eyes = 'squint'; P.mouth = 'wavy'; }
      if (once('hit', YEONYONG_MOTIONS.bite.hit)) { snowChips(tipAt, 0, 6, 0.32); C.dust(tipAt, 0, 4, { size: 0.5, spread: 0.02 }); }
      return true;
    }
    if (state === 'stroke') {
      // 찬 숨: 고개를 젖히고 숨을 들이쉼(0~1.0초, 몸이 부풂) → 고개를 왼쪽에서 오른쪽으로 돌리며 방구멍에서 하얀 찬 숨을 끊어 뿜음(1.0~2.3초) → 제자리
      const inh = smooth(seg(u, 0, 0.9)), out = smooth(seg(u, 0.92, 1.02)), on = inh * (1 - smooth(seg(u, 2.4, 2.95)));
      const turn = u < 1.0 ? -smooth(seg(u, 0.4, 1.0)) : lerp(-1, 1, smooth(seg(u, 1.0, 2.3))) * (1 - smooth(seg(u, 2.3, 2.8)));
      rear(P, 0.4 * on);
      P.hx = lerp(-0.12, lerp(-0.6, 0.1, out), on);
      P.hy = 0.5 * turn;
      P.yaw = 0.3 * turn;
      P.sxz *= 1 + 0.07 * inh * (1 - out);
      P.tp0 = lerp(REST.tp0, 0.7, on);
      P.ar = lerp(0.3, 0.9, on); P.al = P.ar;
      if (u < 0.95) { P.eyeS = 1 + 0.3 * inh; P.blink = 1; }
      else if (u < 2.4) { P.eyes = 'closed'; P.blink = 1; }
      if (u > 0.5 && u < 1.0 && every('in', 0.12, u)) gather(1);
      (rage ? YEONYONG_MOTIONS.stroke.rageHits : YEONYONG_MOTIONS.stroke.hits).forEach((at, i) => {
        if (once(`puff${i}`, at)) blow(10, 0.55);
        if (u > at && u < at + 0.25) { const k = Math.sin(PI * (u - at) / 0.25); P.z -= 0.008 * k; P.hx -= 0.08 * k; } // 뿜을 때마다 뒤로 움찔
      });
      if (u > 1.0 && u < 2.3 && every('mist', 0.09, u)) blow(1, 0.3, 0.3);
      return true;
    }
    if (state === 'tail') {
      // 꼬리 휘감기: 꼬리를 몸 옆으로 크게 당겨 감고 몸을 틀어 웅크림(0~1.1초 예고) → 1.1초에 곧게 편 꼬리로 둘레를 한 바퀴 휙 쓺(몸이 한 바퀴 돎) → 제자리
      const HIT = YEONYONG_MOTIONS.tail.hit;
      const wind = smooth(seg(u, 0, 0.9)), go = seg(u, HIT - 0.05, HIT + 0.5), spin = 1 - (1 - go) ** 2.2, settle = smooth(seg(u, HIT + 0.45, 2.1));
      const coil = wind * (1 - smooth(seg(u, HIT - 0.08, HIT + 0.04))), flung = smooth(seg(u, HIT - 0.08, HIT + 0.04)) * (1 - settle);
      P.ry = lerp(-0.7 * wind, PI * 2, spin);
      P.tc = lerp(REST.tc, 0.26, coil) * (1 - flung) - 0.1 * flung; // 쓸 때도 끝은 말려 있음 (쓰는 둘레가 너무 커지지 않게)
      P.tcg = REST.tcg * (1 - flung) * (1 - 0.5 * coil) + 0.05 * flung;
      P.tp0 = lerp(lerp(REST.tp0, 0.2, coil), 0.03, flung);
      P.tw = 0.16 * (1 - coil) * (1 - flung) + 0.05 * coil * Math.sin(u * 30);
      P.bc = 0.22 * coil + 0.08 * flung;
      P.alt = ALT - 0.012 * flung + 0.012 * coil;
      P.roll = -0.12 * coil + 0.14 * flung;
      P.hy = -0.35 * coil;
      P.x = Math.sin(u * 50) * 0.0015 * coil;
      if (coil > 0.3) { P.eyes = 'squint'; P.mouth = 'wavy'; }
      else if (flung > 0.3) { P.eyes = 'closed'; P.blink = 1; }
      if (u > HIT + 0.6 && u < 2.0) { P.eyes = 'dizzy'; P.blink = 1; P.hz = 0.12 * Math.sin(u * 9) * (1 - settle); } // 한 바퀴 돌고 나서 어질어질
      if (once('sweep', HIT)) { C.dust(core, 0.004, 14, { size: 0.9, spread: 0.12, speed: 0.34 }); snowChips(tipAt, 0, 8, 0.4); }
      if (once('sweep2', HIT + 0.2)) snowChips(tipAt, 0, 6, 0.4);
      return true;
    }
    if (state === 'tide') {
      // 돌풍: 몸을 곧추세움(~0.4초) → 연 얼굴을 바람 쪽으로 세워 부르르 떨며 바람을 모음(0.4~2.4초, 꼬리가 뒤로 곧게 나부낌) → 2.4초에 온몸을 앞으로 확 펼치며 돌풍 → 제자리
      const { spin: S, hit: HIT } = YEONYONG_MOTIONS.tide;
      const up = smooth(seg(u, 0, S)) * (1 - smooth(seg(u, HIT + 0.35, 3.3)));
      const call = smooth(seg(u, S, S + 0.15)) * (1 - smooth(seg(u, HIT - 0.3, HIT - 0.18)));
      const back = smooth(seg(u, HIT - 0.3, HIT - 0.1)) * (1 - seg(u, HIT - 0.06, HIT) ** 2);
      const gust = seg(u, HIT - 0.06, HIT) ** 2 * (1 - smooth(seg(u, HIT + 0.35, 3.2)));
      rear(P, up * (1 - 0.5 * gust));
      P.hx = lerp(-0.12, 0.04, up) - 0.5 * back + 0.32 * gust;
      P.hz = Math.sin(u * 50) * 0.045 * call;
      P.x = Math.sin(u * 75) * 0.0016 * call;
      P.z = -0.02 * back + 0.035 * gust;
      P.pitch = -0.12 * back + 0.2 * gust;
      P.sxz *= 1 + 0.015 * Math.sin(u * 44) * call + 0.08 * gust;
      P.tc = lerp(REST.tc, 0.008, up);
      P.tcg = lerp(REST.tcg, 0.006, up);
      P.tp0 = lerp(REST.tp0, 0.75, up) - 0.3 * gust;
      P.tw = 0.16 + 0.2 * call + 0.2 * gust;
      P.bw = 0.1 + 0.06 * call;
      P.wsp = 2.2 + 8 * Math.max(call, gust);
      P.ar = lerp(0.3, 0.7 + 0.7 * gust, up); P.al = P.ar;
      P.asp = 0.3 + 0.8 * gust;
      P.ssw = 1 + 2 * call;
      if (call > 0.3) { P.eyes = 'squint'; P.mouth = 'wavy'; }
      if (back > 0.3) { P.eyes = 'open'; P.eyeS = 1.3; P.blink = 1; }
      if (gust > 0.3) { P.eyes = 'closed'; P.blink = 1; P.mouth = 'o'; }
      if (call > 0.4 && every('wind', 0.1, u)) gather(2);
      if (once('gust', HIT)) { blow(26, 0.95, 0.9); C.dust(core, 0.004, 14, { size: 1, spread: 0.11, speed: 0.34 }); snowChips(core, 0.05, 8, 0.4); }
      if (once('gust2', HIT + 0.12)) blow(14, 0.8, 0.8);
      if (u > HIT && u < HIT + 0.4) { const w = wobble(u - HIT, 6, 30); P.sxz *= 1 + 0.05 * w; }
      return true;
    }
    if (state === 'howl') {
      // 새끼용 부르기: 앞몸을 세우고 하늘을 보며 길게 욺 (1.2초에 새끼용이 나옴) · 두 앞발을 들고 꼬리가 느릿하게 흔들림
      const h = smooth(seg(u, 0.1, 0.45)) * (1 - smooth(seg(u, 1.9, 2.3)));
      const cry = h * (0.5 + 0.5 * Math.sin(u * 7 - 1));
      rear(P, 0.8 * h);
      P.hx = lerp(-0.12, -0.8 - 0.06 * cry, h);
      P.hz = 0.04 * Math.sin(u * 14) * h;
      P.alt += 0.006 * cry;
      P.ar = lerp(0.3, 1.1, h); P.al = P.ar;
      P.asp = lerp(0.3, 0.7, h);
      P.tp0 = lerp(REST.tp0, 0.8, h);
      P.tw = 0.16 + 0.1 * h;
      if (h > 0.4) { P.eyes = 'closed'; P.blink = 1; P.mouth = 'o'; }
      if (once('call', YEONYONG_MOTIONS.howl.hit)) { blow(10, 0.4, 0.5); C.puffs(holeAt, 0, 5, { size: 0.5, spread: 0.03, rise: 0.05 }); }
      if (h > 0.5 && every('cry', 0.22, u)) blow(1, 0.3, 0.3);
      return true;
    }
    if (state === 'phase') {
      // 분노 (떼쓰기): 꼬리를 곤두세우고 온몸이 부르르, 두 앞발을 번갈아 동동 · 눈을 질끈 감고 발그레해짐 (무섭기보다 심통 난 모습)
      const k = Math.sin(PI * seg(u, 0.1, 1.5)), on = smooth(seg(u, 0.1, 0.3)) * (1 - smooth(seg(u, 1.25, 1.5)));
      const beat = Math.sin(u * 18);
      P.x = Math.sin(u * 55) * 0.0028 * on;
      P.red = 0.7 * k;
      P.anger = k;
      P.alt = ALT + 0.012 * Math.abs(Math.sin(u * 9)) * on;
      P.roll = 0.1 * beat * on;
      P.hz = 0.07 * Math.sin(u * 30) * on;
      P.hx = lerp(-0.12, 0.1, on);
      P.tp0 = lerp(REST.tp0, 1.35, on);
      P.tc = lerp(REST.tc, 0.0, on);
      P.tcg = lerp(REST.tcg, 0.004, on);
      P.tw = 0.16 + 0.12 * on;
      P.twp = 0.05 + 0.06 * on;
      P.wsp = 2.2 + 12 * on;
      P.ar = lerp(0.3, 0.9 + 0.6 * beat, on);
      P.al = lerp(0.3, 0.9 - 0.6 * beat, on);
      P.asp = lerp(0.3, 0.6, on);
      P.ssw = 1 + 3 * on;
      P.eyes = 'squint'; P.mouth = 'wavy';
      for (const [i, at] of [0.3, 0.6, 0.9, 1.2].entries()) if (once(`huff${i}`, at)) { C.puffs(holeAt, 0, 4, { size: 0.6, spread: 0.02, rise: 0.1 }); snowChips(tailSegs[NT - 1], 0, 3, 0.25); }
      return true;
    }
    if (state === 'soar') {
      // 하늘로 떠오름 (기믹): 처음 1초 동안 하늘 높이 떠오른 뒤, 그 높이에서 연처럼 좌우로 크게 흔들림 · 몸과 꼬리는 연 아래로 비스듬히 나부끼고 연줄이 땅 가까이까지 길게 늘어져 흔들림
      const rise = smooth(seg(u, 0, 1)), a = u * 1.25;
      P.alt = ALT + HIGH * (1 - (1 - seg(u, 0, 1)) ** 3) + 0.018 * Math.sin(u * 1.7) * rise;
      P.x = 0.075 * Math.sin(a) * rise;
      P.roll = -0.32 * Math.cos(a) * rise;
      P.yaw = 0.2 * Math.sin(a + 0.6) * rise;
      P.pitch = -0.35 * Math.sin(PI * seg(u, 0, 0.9)); // 떠오를 때 머리를 쳐듦
      P.hx = lerp(-0.12, 0.22, rise); // 위에서 아래를 내려다봄
      P.hz = 0.05 * Math.sin(u * 2.1) * rise;
      P.bp0 = -0.5 * rise;
      P.bp = 0.06 * rise;
      P.bw = 0.1 + 0.08 * rise;
      P.tp0 = lerp(REST.tp0, 0.12, rise);
      P.tc = lerp(REST.tc, 0.03, rise);
      P.tcg = lerp(REST.tcg, 0.03, rise);
      P.tw = 0.16 + 0.14 * rise;
      P.wsp = 2.2 + 1.2 * rise + 3 * (1 - rise);
      P.ar = 0.1; P.al = 0.1;
      P.asp = 0.5;
      P.strLen = lerp(0.1, HIGH + 0.05, rise);
      P.ssw = 1 + 1.2 * rise;
      if (u < 1.2) { P.eyeS = 1.35; P.blink = 1; }
      if (once('lift', 0.08)) { C.dust(core, 0.004, 10, { size: 0.8, spread: 0.08, speed: 0.22 }); snowChips(core, 0.03, 6, 0.3); }
      if (rise > 0.9 && every('drip', 0.5, u)) C.drift(flake, SNOW, C.at(tailSegs[NT - 1], 0, 0, 0), { life: 1.1, size: 0.8, v: V3(rnd(0.03), -0.09, rnd(0.03)) });
      return true;
    }
    if (state === 'burst') {
      // 내리꽂기 (기믹 실패): 높은 데서 머리를 아래로 돌리고(0~0.5초) 잠깐 멈췄다 → 1.3초에 바닥에 쾅 (눈가루) → 어질어질하다 다시 떠오름
      const HIT = YEONYONG_MOTIONS.burst.hit;
      const top = ALT + HIGH;
      const dive = smooth(seg(u, 0.05, 0.5)) * (1 - smooth(seg(u, 1.65, 2.1)));
      P.alt = keyed([[0, top], [0.5, top + 0.03], [0.95, top + 0.03], [HIT, 0.024], [1.65, 0.024], [2.15, ALT]], u);
      P.pitch = 1.45 * dive;
      P.hx = lerp(-0.12, 0, dive);
      P.z = 0.03 * smooth(seg(u, 0.95, HIT)) * (1 - smooth(seg(u, 1.65, 2.1)));
      P.bw = lerp(0.1, 0.05, dive);
      P.tc = lerp(REST.tc, -0.1, dive);
      P.tcg = lerp(REST.tcg, 0.05, dive);
      P.tp0 = lerp(REST.tp0, 0.04, dive);
      P.tw = 0.16 + 0.12 * dive;
      P.wsp = 2.2 + 7 * dive;
      P.x = Math.sin(u * 60) * 0.002 * smooth(seg(u, 0.5, 0.9)) * (1 - seg(u, 0.95, 1.0)); // 꽂기 전에 부르르
      P.ar = lerp(0.3, 1.2, dive); P.al = P.ar;
      P.strLen = lerp(0.3, 0.1, smooth(seg(u, 0, 1.2)));
      if (u < HIT) { P.eyes = 'squint'; P.mouth = 'wavy'; }
      else if (u < 2.0) { P.eyes = 'dizzy'; P.blink = 1; P.mouth = 'wavy'; }
      if (once('bang', HIT)) { C.dust(core, 0.004, 16, { size: 1.1, spread: 0.12, speed: 0.36 }); snowChips(holeAt, 0, 14, 0.45); C.puffs(holeAt, 0, 7, { size: 0.9, spread: 0.08, rise: 0.06 }); }
      if (u > HIT && u < HIT + 0.45) { const w = wobble(u - HIT, 6, 30); P.sxz *= 1 + 0.07 * w; P.sy *= 1 - 0.07 * w; }
      return true;
    }
    if (state === 'down') {
      // 끌려 내려와 철퍼덕: 0.5초에 걸쳐 바닥에 납작하게 뻗고 눈이 빙글빙글, 몸은 지그재그로 풀리고 꼬리가 축 늘어짐 → 6.5~6.95초에 다시 떠오름
      const f = smooth(seg(u, 0, 0.5)) * (1 - smooth(seg(u, 6.5, 6.95)));
      toward(P, DOWN_P, f);
      P.hz = 0.1 * Math.sin(u * 2.4) * f; // 어질어질 연 얼굴이 좌우로 까딱
      P.hx += 0.03 * Math.sin(u * 1.7) * f;
      P.al += 0.25 * Math.sin(u * 3.1) * f; // 앞발 하나가 움찔움찔
      P.tp0 += 0.05 * Math.max(0, Math.sin(u * 2.2)) * f; // 꼬리 끝이 가끔 들썩
      if (f > 0.4) { P.eyes = 'dizzy'; P.blink = 1; P.mouth = 'wavy'; }
      if (once('plop', 0.38)) { C.dust(core, 0.004, 12, { size: 0.85, spread: 0.1, speed: 0.24 }); snowChips(core, 0.02, 7, 0.3); }
      if (u > 0.38 && u < 0.8) { const w = wobble(u - 0.38, 6, 26); P.sxz *= 1 + 0.06 * w; P.sy *= 1 - 0.08 * w; }
      return true;
    }
    if (state === 'hit') { // 움찔: 바람에 밀린 연처럼 뒤로 젖혀지며 출렁, 꼬리가 크게 흔들림
      if (once('fx', 0)) hooks.hitFx();
      const e = Math.exp(-5 * u);
      P.flash = u < 0.12 ? 1 - u / 0.12 : 0;
      P.pitch = -0.3 * e;
      P.alt = ALT + 0.014 * e * Math.cos(u * 18);
      P.z = -0.025 * Math.sin(Math.min(1, u / 0.7) * PI);
      P.roll = 0.12 * e * Math.sin(u * 20);
      P.tw = 0.16 + 0.3 * e;
      P.wsp = 2.2 + 8 * e;
      P.eyes = u < 0.6 ? 'squint' : 'open';
      P.mouth = u < 0.5 ? 'o' : 'wavy';
      return true;
    }
    if (state === 'die') {
      // 쓰러지지 않는다: 머쓱하게 웃으며 땀을 삐질 흘리다(0.3~1.3초) 나뭇잎처럼 살랑살랑 낮게 내려앉음 (펑 사라지는 구름 없음)
      if (once('fx', 0)) hooks.hitFx();
      P.flash = u < 0.15 ? 1 - u / 0.15 : 0;
      const shy = smooth(seg(u, 0.15, 0.45)), dip = smooth(seg(u, 0.8, 1.7));
      P.alt = lerp(ALT, 0.055, dip) + 0.012 * Math.exp(-5 * u) * Math.cos(u * 18);
      P.roll = 0.12 * Math.sin(u * 5) * dip * (1 - 0.6 * seg(u, 1.5, 2.0));
      P.hx = -0.12 - 0.1 * shy;
      P.hz = -0.1 * shy;
      P.tp0 = lerp(REST.tp0, 0.12, dip);
      P.tw = 0.16 * (1 - 0.6 * dip);
      P.ar = lerp(0.3, 0.8, shy * (1 - dip)); // 앞발을 꼼지락
      P.al = P.ar + 0.2 * Math.sin(u * 16) * shy * (1 - dip);
      P.red = 0.3 * shy;
      P.sweat = u > 0.3 && u < 1.3;
      if (u > 0.2) { P.eyes = 'happy'; P.blink = 1; P.mouth = 'cat'; }
      return true;
    }
    if (state === 'angry') { // 두 앞발을 동동, 꼬리를 세움 (얼굴·떨림은 공통 동작)
      const k = smooth(seg(u, 0.14, 0.3)) * (1 - smooth(seg(u, 0.85, 1.1)));
      P.ar = 0.3 + (0.6 + 0.5 * Math.sin(u * 22)) * k;
      P.al = 0.3 + (0.6 - 0.5 * Math.sin(u * 22)) * k;
      P.tp0 = lerp(REST.tp0, 1.1, k);
      P.wsp = 2.2 + 8 * k;
    }
    return false;
  };

  hooks.apply = (P, { t, dt }) => {
    ph += dt * P.wsp;
    fly.position.set(0, P.alt, FLY_Z);
    fly.rotation.set(P.pitch, P.yaw, P.roll);
    head.position.set(0, P.hup, 0);
    head.rotation.set(P.hx, P.hy, P.hz);
    // 몸 마디: 목에서 뒤로 갈수록 물결이 늦게·크게 지나감
    for (let i = 0; i < NB; i++) {
      const w = 0.5 + 0.5 * (i / NB);
      bodySegs[i].rotation.set((i ? P.bp : P.bp0) + P.bwp * w * Math.sin(ph - i * 0.9 + 1.3),
        P.bc + P.bw * w * Math.sin(ph - i * 0.9) + P.zig * 0.28 * (i % 2 ? 1 : -1), 0);
    }
    // 꼬리 마디: 끝으로 갈수록 더 말리고 더 크게 나부낌
    for (let j = 0; j < NT; j++) {
      const w = 0.6 + 0.5 * (j / NT);
      tailSegs[j].rotation.set((j ? P.tp : P.tp0) + P.twp * w * Math.sin(ph * 1.3 - j * 0.8),
        P.tc + P.tcg * j + P.tw * w * Math.sin(ph - (NB + j) * 0.7) + P.zig * 0.3 * (j % 2 ? -1 : 1) * (1 - j / NT), 0);
    }
    for (const A of arms) A.g.rotation.set(-(A.s > 0 ? P.ar : P.al), 0, A.s * P.asp);
    placeString(P, t);
    // 느낌표·화남 표시와 땀은 연 얼굴 높이를 따라감
    const kiteTop = P.alt + P.hup + (KC + KITE_H / 2) * Math.cos(Math.min(PI / 2, Math.abs(P.hx + P.pitch)));
    hooks.topY = Math.max(0.09, kiteTop) + 0.03;
    hooks.sweatAt[1] = Math.max(0.05, kiteTop - 0.04);
  };

  // 바깥(forestboss.js)이 부름
  // setSpeed(v): 실제로 움직이는 빠르기 (모델 단위/초) 에 나부끼는 박자를 맞춤
  C.api.setSpeed = (v) => { speed = Number(v) || 0; };
  // setRage(on): 화났을 때 찬 숨을 다섯 번 끊어 뿜음 (부르지 않으면 세 번)
  C.api.setRage = (on) => { rage = !!on; };
  return C.api;
}
