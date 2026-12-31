// 늪지기 만년필: 안개 늪 서쪽 끝 잉크 웅덩이의 필드보스 (Lv40). 펜촉을 아래로 하고 똑바로 선 커다란 만년필 (학용품)
// 맨 아래 금빛 펜촉(숨구멍·틈·새김 · 뒤에 검은 잉크 길)으로 서서 콩콩 뛰어다님 · 발밑엔 늘 잉크 웅덩이
// 짙은 손잡이 → 금빛 띠 → 반들반들한 남색 펜대 (배에 잉크 창: 파란 잉크가 출렁 · 위쪽에 큰 눈과 입) → 머리에 쓴 모자는 뚜껑 (금빛 띠·꼭지·클립)
// 양옆에 짧은 잉크빛 팔 둘 (금빛 소매)
// 동작: 잠(꾸벅꾸벅 · 모자가 눈을 덮음) · 깨어남 · 걷기(펜촉으로 콩콩) · 콕 찌르기(몸을 뒤로 젖혀 펜촉을 앞으로 콕) · 줄 긋기 돌진(글씨 쓰듯 기울여 땅에 잉크 줄을 그으며 미끄러짐)
//   · 잉크 퐁퐁(모자를 들썩 열고 잉크를 뿜어 먹물 벼루 부르기) · 빙글 휘두르기(팽이처럼 돌며 잉크를 뿌림) · 화남(쿵쿵 뛰며 모자가 달각달각)
// 몸 묶음의 바닥 가운데(0,0,0)가 펜촉 끝이라, 몸을 기울이면 펜촉 끝을 축으로 넘어간다
// 싸움(언제 무엇을 하는지·바닥 예고·맞았는지)은 forestboss.js. 여기는 몸과 동작 자세만. 몸 묶음·얼굴·공통 동작은 forestkit.js
import * as THREE from 'three';
import { createCritter, PI, seg, smooth, wobble } from './forestkit.js';

// hit: 공격이 닿는 때 (초) · dash 는 run 동안 앞으로 달린다 — forestboss.js 가 같은 값을 쓴다 (늑대 우두머리 UDU_MOTIONS 와 같은 짜임)
export const MANYEON_MOTIONS = {
  sleep: { label: '잠 (꾸벅꾸벅)', loop: true },
  wake: { label: '깨어남', dur: 2.4 },
  walk: { label: '걷기 (콩콩)', loop: true },
  bite: { label: '콕 찌르기', dur: 1.2, hit: 0.47 },
  dash: { label: '줄 긋기 돌진', dur: 2.2, run: [1.0, 1.6] },
  howl: { label: '잉크 퐁퐁 (먹물 벼루 부르기)', dur: 2.6, hit: 1.2 },
  tail: { label: '빙글 휘두르기', dur: 1.6, hit: 0.9 },
  phase: { label: '분노', dur: 1.8 },
  splat: { label: '먹물 방울 던지기', dur: 2.2, hit: 1.2 }, // 만년필 털기: hit 때 먹물 방울이 날아감 (forestboss.js)
};

const TOP = 0.178; // 모자 꼭지 높이
const R = 0.026; // 펜대 반지름
const NIB_LEN = 0.046; // 펜촉 길이 (끝이 땅, 뿌리가 이 높이)
const GRIP = [NIB_LEN + 0.002, 0.072]; // 손잡이 아래·위 높이
const BARREL = [0.072, 0.138]; // 펜대 아래·위 높이
const CAP_Y = 0.134; // 모자(뚜껑) 아래 끝 높이
const FACE = { c: [0, 0.112, 0], r: [R, 0.2, R] }; // 얼굴 판을 붙일 겉면: 위아래로 아주 긴 타원 = 원통 겉면과 거의 같음

// 펜촉 판: 뿌리가 넓고 어깨에서 살짝 불룩했다가 끝으로 뾰족 (눕혀 그림: 앞이 +z, 겉면이 +y) · 겉면이 볼록하게 휘고 끝은 살짝 안으로
function nibGeometry(hw, len, thick, bend = 10, droop = 1.2) {
  const sh = new THREE.Shape();
  sh.moveTo(-hw, 0);
  sh.quadraticCurveTo(-hw * 1.12, len * 0.3, -hw * 0.55, len * 0.7);
  sh.quadraticCurveTo(-hw * 0.2, len * 0.94, 0, len);
  sh.quadraticCurveTo(hw * 0.2, len * 0.94, hw * 0.55, len * 0.7);
  sh.quadraticCurveTo(hw * 1.12, len * 0.3, hw, 0);
  sh.lineTo(-hw, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 8 }).rotateX(PI / 2).translate(0, thick, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, p.getY(i) - bend * x * x - droop * z * z);
  }
  g.computeVertexNormals();
  return g;
}

export function createManyeon({ fxParent = null, onDone = null, outlineScale = 1 } = {}) {
  const C = createCritter({ name: '늪지기 만년필', motions: MANYEON_MOTIONS, top: TOP, fxParent, onDone, outlineScale, lift: 0 });
  const { root, core, add, mat, hooks } = C;
  const NAVY = mat('#25336e', 0.28); // 반들반들한 남색 옻칠
  const NAVY_D = mat('#1b2550', 0.35); // 손잡이 (조금 더 짙게)
  const GOLD = mat('#e6bd4f', 0.28);
  const GOLD_D = mat('#b98d2c', 0.4);
  const FEED = mat('#22222c', 0.6); // 펜촉 뒤 잉크 길 (검은 빗살)
  const FIN = mat('#3c3c4c', 0.55);
  const GLASS = mat('#d4def2', 0.1); // 잉크 창 유리
  const INK = mat('#3d6cf0', 0.15);
  const INKDROP = mat('#1c2a7a', 0.15);
  const ARM = mat('#2b3d92', 0.45);
  const SHINE = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 });
  const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
  const tube = (bottom, top, y0, y1, seg = 28) => new THREE.CylinderGeometry(top, bottom, y1 - y0, seg).translate(0, (y0 + y1) / 2, 0); // 아래 반지름 · 위 반지름 · 아래 높이 · 위 높이
  const ring = (r, t, y) => new THREE.TorusGeometry(r, t, 8, 30).rotateX(PI / 2).translate(0, y, 0); // 둘레를 감는 고리
  const shineStrip = (r0, r1, y0, y1) => new THREE.CylinderGeometry(r1, r0, y1 - y0, 24, 1, true, -0.95, 0.22).translate(0, (y0 + y1) / 2, 0); // 앞 왼쪽 위에 세로 반짝 줄

  // 발밑 잉크 웅덩이 (몸이 뛰거나 기울어도 땅에 그대로)
  // 가장자리가 물결치는 잉크 얼룩 모양 (반지름 1, 땅에 눕힘) · 씨앗마다 모양이 다름
  const blobGeo = (seed, n = 40) => {
    const sh = new THREE.Shape();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * PI * 2;
      const r = 1 + 0.13 * Math.sin(3 * a + seed) + 0.08 * Math.sin(5 * a + seed * 2.3) + 0.05 * Math.sin(9 * a + seed * 4.1);
      i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    return new THREE.ShapeGeometry(sh).rotateX(-PI / 2);
  };
  const BLOBS = [0.3, 1.7, 2.9, 4.4, 5.6].map((sd) => blobGeo(sd));
  const DOT = new THREE.CircleGeometry(1, 14).rotateX(-PI / 2);
  const HI = new THREE.CircleGeometry(1, 16).rotateX(-PI / 2).scale(1, 1, 0.45);
  const decalMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const POOL_M = decalMat('#141b46', 1); // 다 불투명 (겹친 곳이 더 진해지지 않게 · 마를 때만 옅어짐)
  const HI_M = decalMat('#ffffff', 0.38);
  const noLine = (o) => { o.traverse((m) => { m.userData.noOutline = true; m.castShadow = false; }); return o; };
  // 웅덩이 한 판: 큰 얼룩 + 둘레 작은 방울 몇 + 위쪽 반짝 (그룹을 키우면 같이 커짐)
  const puddle = (m, hm, sats = 4, seed = Math.random() * 9) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(BLOBS[Math.floor(seed * 7) % BLOBS.length], m));
    for (let i = 0; i < sats; i++) {
      const a = seed * 3 + i * 2.1 + Math.sin(i * 7 + seed) * 0.6, d = 1.28 + 0.4 * ((i * 0.37 + seed) % 1), r = 0.1 + 0.12 * ((i * 0.61 + seed * 0.3) % 1);
      const o = new THREE.Mesh(DOT, m);
      o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      o.scale.setScalar(r);
      g.add(o);
    }
    if (hm) {
      const h = new THREE.Mesh(HI, hm);
      h.position.set(-0.3, 0.02, -0.32);
      h.scale.set(0.32, 1, 0.32);
      h.rotation.y = 0.5;
      g.add(h);
    }
    return noLine(g);
  };
  const pool = puddle(POOL_M, HI_M, 5, 1.3);
  pool.position.y = 0.0009;
  root.add(pool); // 크기는 apply 에서 (숨 쉬듯 · 내려앉으면 퍼짐)

  // ── 펜촉 (맨 아래): 눕혀 그린 펜촉을 세워 끝이 땅을 짚게 · 겉면이 앞을 봄 · 뒤에 잉크 길 ──
  const nibG = new THREE.Group();
  nibG.position.y = NIB_LEN;
  nibG.rotation.x = PI / 2; // 눕힌 +z(끝)가 아래로, 겉면 +y 가 앞으로
  core.add(nibG);
  add(nibGeometry(0.017, NIB_LEN, 0.0026, 10, 1.6), GOLD, nibG, '펜촉', 0.0012);
  const topY = (x, z) => 0.0026 - 10 * x * x - 1.6 * z * z; // 펜촉 겉면 높이 (눕힌 좌표)
  const hole = add(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0016, 16), FEED, nibG, '숨구멍', 0);
  hole.position.set(0, topY(0, 0.015) + 0.0004, 0.015);
  hole.rotation.x = 3.2 * 0.015;
  for (let i = 0; i < 6; i++) { // 틈: 숨구멍에서 끝까지 (휨을 따라 마디마디)
    const z = 0.0195 + i * 0.0045;
    const m = add(new THREE.BoxGeometry(0.0011, 0.0012, 0.0047), FEED, nibG, '펜촉 틈', 0);
    m.position.set(0, topY(0, z) + 0.0003, z);
    m.rotation.x = 3.2 * z;
  }
  for (const s of [-1, 1]) { // 뿌리 쪽 새김 줄
    const m = add(new THREE.TorusGeometry(0.0095, 0.0007, 4, 16, PI * 0.42), GOLD_D, nibG, '새김', 0);
    m.rotation.set(-PI / 2, 0, s > 0 ? -PI * 0.21 : PI * 0.79);
    m.position.set(s * 0.0015, topY(0.007, 0.006) + 0.0004, 0.006);
  }
  add(nibGeometry(0.0115, NIB_LEN * 0.78, 0.0062, 6, 1.6).translate(0, -0.0068, 0), FEED, nibG, '잉크 길', 0.0012);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const z = 0.004 + i * 0.0065;
    const hw = 0.0115 * (1 - 0.35 * (z / (NIB_LEN * 0.78)) ** 2);
    add(new THREE.BoxGeometry(0.0034, 0.004, 0.0036).translate(s * (hw - 0.0012), -0.0052 - 1.6 * z * z, z), FIN, nibG, '빗살', 0.0006);
  }

  // ── 손잡이 · 금띠 · 펜대 ──
  const body = new THREE.Group(); // 펜촉 위 전부 (흔들 때 펜촉과 함께)
  core.add(body);
  add(ring(0.0155, 0.0028, NIB_LEN + 0.001), GOLD, body, '목 고리', 0.001);
  add(tube(0.017, 0.0235, GRIP[0], GRIP[1]), NAVY_D, body, '손잡이');
  add(tube(R, R, BARREL[0], BARREL[1]), NAVY, body, '펜대');
  add(tube(R + 0.0016, R + 0.0016, BARREL[0] - 0.001, BARREL[0] + 0.007), GOLD, body, '금띠', 0.001);
  add(new THREE.CylinderGeometry(R - 0.004, R - 0.004, 0.0012, 24).translate(0, BARREL[1] + 0.0004, 0), INK, body, '잉크 면', 0); // 펜대 꼭대기의 잉크 (모자를 열면 보임)
  const shine = add(shineStrip(R + 0.0005, R + 0.0005, BARREL[0] + 0.02, BARREL[1] - 0.006), SHINE, body, '반짝', 0);
  shine.renderOrder = 2;
  // 배의 잉크 창: 세로로 긴 알약 모양 테 + 안에 출렁이는 파란 잉크 (바닥에서부터 차오름)
  add(new THREE.CapsuleGeometry(0.0082, 0.0072, 6, 16).scale(1, 1, 0.3).translate(0, 0.0858, R - 0.0016), GOLD, body, '잉크 창 테', 0.001);
  add(new THREE.CapsuleGeometry(0.0066, 0.0072, 6, 16).scale(1, 1, 0.3).translate(0, 0.0858, R - 0.0006), GLASS, body, '잉크 창', 0); // 밝은 유리 (어두우면 벌린 입처럼 보여서)
  const ink = add(new THREE.CapsuleGeometry(0.0054, 0.006, 6, 14).scale(1, 1, 0.3).translate(0, 0.0086, 0), INK, body, '잉크', 0);
  ink.position.set(0, 0.0764, R + 0.0002);
  // 얼굴: 펜대 위쪽 (모자 바로 밑)
  C.makeFace({ parent: body, ...FACE }, { eye: 0.0175, gap: 0.0115, y: 0.1225, mouthY: 0.1085, mouthW: 0.0105, blush: [0.0175, 0.1135, 0.0095], sclera: 1.18 });
  // 잠잘 때 입에서 부푸는 잉크 코풍선 (반투명 파랑 + 반짝)
  const bubble = new THREE.Group();
  bubble.position.set(0.004, 0.1075, R + 0.002);
  body.add(bubble);
  const bubM = new THREE.MeshBasicMaterial({ color: '#5c86f2', transparent: true, opacity: 0.55, depthWrite: false });
  const bub = new THREE.Mesh(sph(1, 18, 14), bubM);
  bub.position.z = 1; // 입에 붙은 채 앞으로 부풂
  bubble.add(bub);
  const bubHi = new THREE.Mesh(sph(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }));
  bubHi.position.set(-0.4, 0.45, 1.6);
  bubble.add(bubHi);
  bubble.traverse((o) => { o.userData.noOutline = true; o.castShadow = false; });
  bubble.visible = false;

  // ── 팔 둘: 펜대 옆에서 나온 짧은 잉크빛 팔 · 금빛 소매 · 동그란 손 ──
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group();
    sh.position.set(s * (R - 0.003), 0.101, -0.002);
    body.add(sh);
    add(sph(0.0072, 12, 10), ARM, sh, '어깨', 0.001);
    add(new THREE.CapsuleGeometry(0.0055, 0.018, 4, 10).translate(0, -0.012, 0), ARM, sh, '팔');
    add(ring(0.0062, 0.0018, -0.019), GOLD, sh, '소매', 0.0008);
    add(sph(0.0075, 12, 10).translate(0, -0.026, 0), ARM, sh, '손');
    return { sh, s };
  });

  // ── 모자 (뚜껑): 금빛 띠 · 둥근 금빛 꼭지 · 뒤에 클립 (끝에 동그란 알) ──
  const cap = new THREE.Group();
  cap.position.y = CAP_Y;
  body.add(cap);
  const CR = R + 0.0032;
  add(tube(CR, CR - 0.001, 0, 0.038), NAVY, cap, '뚜껑');
  add(tube(CR + 0.001, CR + 0.001, -0.0008, 0.008), GOLD, cap, '뚜껑 띠', 0.001); // 뚜껑 밑면보다 살짝 아래로: 같은 높이면 열렸을 때 두 색이 지글거렸다
  add(new THREE.SphereGeometry(CR - 0.001, 20, 10, 0, PI * 2, 0, PI / 2).scale(1, 0.45, 1).translate(0, 0.038, 0), GOLD, cap, '뚜껑 꼭지');
  add(new THREE.BoxGeometry(0.0075, 0.03, 0.0042).translate(0, 0.02, -(CR + 0.0055)), GOLD, cap, '클립', 0.001);
  add(new THREE.BoxGeometry(0.0075, 0.006, 0.008).translate(0, 0.034, -(CR + 0.0025)), GOLD, cap, '클립 뿌리', 0.001);
  add(sph(0.0048, 12, 10).translate(0, 0.006, -(CR + 0.005)), GOLD, cap, '클립 알', 0.001);
  const capShine = add(shineStrip(CR + 0.0005, CR - 0.0005, 0.011, 0.034), SHINE, cap, '반짝', 0);
  capShine.renderOrder = 2;

  hooks.lie = CR; // 옆으로 누우면 펜촉 끝을 축으로 넘어가 몸이 땅에 닿음
  hooks.topY = TOP;
  hooks.sweatAt = [0.03, 0.13, 0.02];
  hooks.bangX = 0;
  hooks.angerX = 0.035;
  hooks.breath = 1.6;
  const drop = new THREE.SphereGeometry(0.005, 8, 6);
  const ZZ = new THREE.TorusGeometry(0.006, 0.0018, 6, 12);
  const ZM = mat('#eef6ff', 0.6);
  // ── 잉크 효과: 몸이 움직여도 제자리에 남도록 효과 묶음(C.fx)에 · 몸 크기 배율 K 를 곱해 게임 크기에서도 같은 비율 ──
  const FX = C.fx;
  const fxK = () => C.at(root, 1, 0, 0).distanceTo(C.at(root, 0, 0, 0));
  const ground = () => C.at(root, 0, 0, 0).y;
  const inks = []; // { o, kind, age, life, ... }
  const DROP = new THREE.SphereGeometry(1, 10, 8);
  const RING = new THREE.RingGeometry(0.88, 1, 36).rotateX(-PI / 2);
  const UP = new THREE.Vector3(0, 1, 0);
  let seq = 0;
  // 땅에 번지는 잉크 얼룩 (size: 몸 단위 반지름) — 톡 번졌다가 천천히 마름
  function splat(x, z, size, { life = 2.6, sats = 3, shine = true } = {}) {
    const K = fxK();
    const m = POOL_M.clone(), hm = shine ? HI_M.clone() : null;
    const g = puddle(m, hm, sats);
    seq = (seq + 1) % 40;
    g.position.set(x, ground() + (0.0006 + seq * 0.00002) * K, z);
    g.rotation.y = Math.random() * PI * 2;
    g.scale.set(size * K * 0.4, 1, size * K * 0.4); // 처음부터 작게 (다음 장면에 커지기 전 한 장면이 화면을 덮지 않게)
    g.renderOrder = 1;
    FX.add(g);
    inks.push({ o: g, kind: 'splat', age: 0, life, size: size * K, mats: [m, hm].filter(Boolean), op: [m.opacity, hm?.opacity] });
  }
  // 날아가는 잉크 방울: 나는 쪽으로 길쭉 · 땅에 닿으면 얼룩이 됨
  function inkDrop(pos, v, r = 0.0032) {
    const K = fxK();
    const o = noLine(new THREE.Mesh(DROP, INKDROP));
    o.position.copy(pos);
    FX.add(o);
    inks.push({ o, kind: 'drop', age: 0, life: 3, v: v.multiplyScalar(K), r: r * K, rr: r });
  }
  // 바닥 물결 고리: 퍼지며 옅어짐
  function ripple(x, z, from, to, life = 0.55) {
    const K = fxK();
    const m = decalMat('#1e2a70', 0.6);
    const o = noLine(new THREE.Mesh(RING, m));
    o.position.set(x, ground() + 0.0012 * K, z);
    o.scale.set(from * K, 1, from * K * 0.9);
    FX.add(o);
    inks.push({ o, kind: 'ring', age: 0, life, from: from * K, to: to * K, mats: [m] });
  }
  // 펜 줄: 펜촉이 지나간 자리를 이어 긋는 잉크 줄 (굵기가 붓처럼 조금씩 변함)
  const SEG = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2);
  let lastTip = null;
  function penLine(w) {
    const K = fxK();
    const p = C.at(core, 0, 0, 0);
    p.y = ground() + 0.0008 * K;
    if (lastTip) {
      const dx = p.x - lastTip.x, dz = p.z - lastTip.z, len = Math.hypot(dx, dz);
      if (len < 0.002 * K) return;
      const m = POOL_M.clone();
      const o = noLine(new THREE.Mesh(SEG, m));
      o.position.set((p.x + lastTip.x) / 2, p.y, (p.z + lastTip.z) / 2);
      o.rotation.y = Math.atan2(dx, dz);
      o.scale.set(w * K, 1, len + w * K * 0.3);
      o.renderOrder = 1;
      FX.add(o);
      inks.push({ o, kind: 'line', age: 0, life: 2.8, mats: [m], op: [m.opacity] });
      const cap = noLine(new THREE.Mesh(DOT, m)); // 마디마디 둥근 끝 (꺾여도 이어 보이게)
      cap.position.copy(p);
      cap.scale.setScalar(w * K * 0.5);
      cap.renderOrder = 1;
      FX.add(cap);
      inks.push({ o: cap, kind: 'line', age: 0, life: 2.8, mats: [] });
      if (Math.random() < 0.35) { // 옆으로 튀는 잔방울
        const a = o.rotation.y + (Math.random() < 0.5 ? 1 : -1) * (PI / 2), d = (0.012 + Math.random() * 0.012) * K;
        splat(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 0.0018 + Math.random() * 0.002, { life: 2.6, sats: 0, shine: false });
      }
    }
    lastTip = p;
  }
  function updateInks(dt) {
    const g0 = ground();
    for (let i = inks.length - 1; i >= 0; i--) {
      const q = inks[i];
      q.age += dt;
      const r = q.age / q.life;
      if (r >= 1) { FX.remove(q.o); q.mats?.forEach((m) => m.dispose()); inks.splice(i, 1); continue; }
      if (q.kind === 'drop') {
        q.v.y -= 1.6 * fxK() * dt;
        q.o.position.addScaledVector(q.v, dt);
        const sp = q.v.length();
        q.o.quaternion.setFromUnitVectors(UP, q.v.clone().normalize());
        const st = Math.min(1.5, 1 + sp * 1.8 / Math.max(0.2, fxK())); // 빠를수록 조금 길쭉 (너무 늘이면 막대처럼 보임)
        const grow = Math.min(1, q.age / 0.06);
        q.o.scale.set(q.r * grow, q.r * grow * st, q.r * grow);
        if (q.o.position.y <= g0) { // 땅에 닿음 → 얼룩
          splat(q.o.position.x, q.o.position.z, q.rr * (1.5 + Math.random() * 0.8), { sats: 2 + Math.floor(Math.random() * 3), shine: q.rr > 0.003 });
          FX.remove(q.o);
          inks.splice(i, 1);
        }
      } else if (q.kind === 'splat' || q.kind === 'line') {
        if (q.kind === 'splat') { const k = 1 - (1 - Math.min(1, q.age / 0.12)) ** 3; q.o.scale.set(q.size * (0.4 + 0.6 * k), 1, q.size * (0.4 + 0.6 * k)); }
        const f = r > 0.6 ? 1 - (r - 0.6) / 0.4 : 1; // 끝 무렵 마르며 옅어짐
        q.mats.forEach((m, j) => { m.opacity = (q.op?.[j] ?? 0.9) * f; });
      } else if (q.kind === 'ring') {
        const k = 1 - (1 - r) ** 2;
        const s = q.from + (q.to - q.from) * k;
        q.o.scale.set(s, 1, s * 0.9);
        q.mats[0].opacity = 0.6 * (1 - r);
      }
    }
  }
  // obj 의 y 높이에서 사방으로 잉크 방울 n 개 (sp: 옆으로 나는 빠르기)
  const splash = (obj, y, n, sp = 0.35, up = 0.45, r = 0.0032) => {
    const c = C.at(obj, 0, y, 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, s = sp * (0.5 + Math.random() * 0.6);
      inkDrop(c.clone(), new THREE.Vector3(Math.cos(a) * s, up * (0.7 + Math.random() * 0.6), Math.sin(a) * s), r * (0.7 + Math.random() * 0.6));
    }
  };
  // 발밑에서 톡: 웅덩이에 물결 + 작은 방울
  const footSplash = (n = 3, big = 1) => {
    const p = C.at(core, 0, 0, 0);
    ripple(p.x, p.z, 0.02 * big, 0.055 * big);
    if (n) splash(core, 0.003, n, 0.18 * big, 0.3, 0.0024);
  };
  // 잉크 자국: 펜촉 끝 땅에 납작한 얼룩 (몸이 앞으로 나가면 뒤로 줄이 이어짐 · 효과 자리는 몸 방향과 달라 동그랗게)
  hooks.hitFx = () => splash(body, 0.1, 5, 0.3);
  hooks.dieFx = () => {
    C.chips(drop, [GOLD, NAVY], body, 0.1, 4, 0.35); // 금빛·남색 조각 조금
    splash(body, 0.09, 14, 0.4, 0.5, 0.004);
    const p = C.at(core, 0, 0, 0);
    splat(p.x, p.z, 0.05, { life: 3.4, sats: 6 }); // 쏟아진 잉크가 크게 번짐
    ripple(p.x, p.z, 0.03, 0.1, 0.8);
  };

  hooks.pose = (P, { state, u, t, once }) => {
    // 모자 들썩·기울기 · 팔 들기(0 내림 ~ 1 번쩍) · 팔 앞뒤 흔들기 · 몸 위쪽 끄덕 · 잉크 출렁임
    P.capY = 0; P.capTilt = 0; P.arm = 0; P.swing = 0; P.nod = 0; P.slosh = 0; P.land = 0; P.bubble = 0;
    if (state === 'idle') {
      // 살랑살랑 흔들 · 가끔 모자를 톡 들었다 놓고 · 가끔 제자리에서 콩
      P.rz = 0.04 * Math.sin(t * 1.3);
      P.swing = 0.25 * Math.sin(t * 1.3);
      const c = t % 6;
      if (c > 2 && c < 2.5) { const k = Math.sin(seg(c, 2, 2.5) * PI); P.capY = 0.008 * k; P.capTilt = -0.15 * k; }
      if (c > 4 && c < 4.9) {
        // 웅크림(4.0~4.18) → 콩(4.18~4.5, 몸이 길쭉) → 철퍽 내려앉아 출렁(4.5~4.9)
        const pre = Math.sin(seg(c, 4, 4.18) * PI * 0.5) * (c < 4.18 ? 1 : 0);
        const air = c >= 4.18 && c < 4.5 ? seg(c, 4.18, 4.5) : -1;
        if (air >= 0) { P.y = 0.014 * Math.sin(air * PI); P.sy = 1 + 0.05 * Math.sin(air * PI); P.sxz = 1 - 0.025 * Math.sin(air * PI); }
        else if (c >= 4.5) { const w = wobble(c - 4.5, 4, 26); P.sy = 1 - 0.08 * w; P.sxz = 1 + 0.04 * w; P.land = Math.max(0, w); if (once(`hop${Math.floor(t / 6)}`, 0)) footSplash(2); }
        else { P.sy = 1 - 0.07 * pre; P.sxz = 1 + 0.035 * pre; }
      }
      return false;
    }
    if (state === 'sleep') {
      // 꾸벅꾸벅: 천천히 앞으로 숙여지며 모자가 눈 위로 흘러내림(0~2.7) → 움찔 바로 섬(2.7~2.9, 코풍선 톡) → 출렁 · 되풀이
      const c = t % 3.6;
      const dip = c < 2.7 ? smooth(c / 2.7) : 1 - smooth(seg(c, 2.7, 2.88));
      const jerk = c >= 2.88 ? wobble(c - 2.88, 3.5, 20) : 0;
      P.rx = 0.06 + 0.26 * dip - 0.05 * jerk;
      P.rz = 0.05 * Math.sin(t * 0.7) * (0.4 + dip);
      P.capTilt = 0.15 + 0.3 * dip;
      P.capY = -0.002 - 0.005 * dip;
      P.arm = -0.18;
      P.swing = 0.25 * dip; // 팔이 앞으로 축 늘어짐
      P.eyes = 'closed'; P.mouth = 'o'; P.blink = 0;
      P.sy = 1 + 0.025 * Math.sin(t * 1.8) - 0.03 * dip;
      // 코풍선: 숨 쉬듯 커졌다 작아지며 점점 커지다 움찔할 때 톡 터짐
      P.bubble = c < 2.7 ? (0.45 + 0.55 * dip) * (0.75 + 0.25 * Math.sin(t * 3.6)) : c < 2.74 ? 1.15 : 0;
      if (once(`pop${Math.floor(t / 3.6)}`, 0) && t > 3) splash(body, 0.108, 3, 0.1, 0.12, 0.0018);
      if (once(`z${Math.floor(t / 1.8)}`, 0)) C.drift(ZZ, ZM, C.at(cap, 0.012, 0.045, 0.01), { life: 2.2, size: 2.2, v: new THREE.Vector3(0.025, 0.06, 0) });
      return true;
    }
    if (state === 'wake') {
      // 번쩍(0.3) → 몸을 바로 세우고(0.4~1.0) → 모자가 퐁 튀어 올랐다 제자리(1.0~1.4) → 기지개(1.1~1.8) → 부르르 잉크를 털어냄(2.0)
      const up = smooth(seg(u, 0.4, 1.0));
      P.rx = 0.2 * (1 - up);
      P.eyes = u < 0.3 ? 'closed' : u < 1.0 ? 'wide' : 'angry';
      if (u < 0.3) P.bubble = 1 - u / 0.3 * 0.2; // 코풍선을 단 채 → 깜짝 놀라 톡 터짐
      if (once('wpop', 0.3)) splash(body, 0.108, 3, 0.12, 0.15, 0.0018);
      if (u >= 0.3 && u < 0.6) { const k = Math.sin(seg(u, 0.3, 0.6) * PI); P.y = 0.016 * k; P.sy = 1 + 0.07 * k; P.arm = 0.6 * k; } // 깜짝 콩
      const pop = seg(u, 1.0, 1.4);
      P.capTilt = 0.32 * (1 - up);
      P.capY = -0.004 * (1 - up) + 0.02 * Math.sin(pop * PI);
      if (u >= 0.6) P.arm = -0.15 * (1 - up) + 1.1 * Math.sin(seg(u, 1.1, 1.9) * PI); // 기지개: 팔을 머리 위로 쭉
      if (u >= 0.6) P.sy = 1 + 0.09 * Math.sin(seg(u, 1.1, 1.9) * PI);
      if (u > 1.3 && u < 1.8) { P.mouth = 'o'; P.eyes = 'closed'; } // 하품
      if (once('shake', 2.0)) splash(body, 0.1, 8, 0.35, 0.35);
      if (u >= 2.0) { const w = wobble(u - 2.0, 5, 30); P.rz = 0.1 * w; }
      return true;
    }
    if (state === 'walk') {
      // 펜촉 끝으로 콩콩: 뛰어오를 때 길쭉, 내려앉을 때 납작 · 팔은 번갈아 흔듦 · 잉크가 출렁
      const ph = (u * 2.6) % 1;
      P.y = 0.016 * Math.sin(ph * PI);
      const land = ph < 0.12 ? 1 - ph / 0.12 : ph > 0.92 ? (ph - 0.92) / 0.08 : 0;
      P.sy = 1 - 0.1 * land + 0.04 * Math.sin(ph * PI);
      P.sxz = 1 + 0.05 * land;
      P.rx = 0.08;
      P.rz = 0.05 * Math.sin(u * 2.6 * PI);
      P.swing = 0.6 * Math.sin(u * 2.6 * PI);
      P.arm = 0.15;
      P.slosh = 1;
      P.land = land;
      const n = Math.floor(u * 2.6);
      if (n > 0 && once(`st${n}`, n / 2.6 + 0.02)) footSplash(n % 2 ? 0 : 2); // 내려앉을 때마다 물결 · 두 걸음마다 방울
      return true;
    }
    if (state === 'bite') {
      // 몸을 뒤로 젖혀 펜촉을 앞으로 겨눔(0~0.3) → 앞으로 콕(0.47초에 닿음) → 잉크 튀고 바로 섬
      const pull = smooth(seg(u, 0, 0.3));
      const go = seg(u, 0.3, 0.47);
      const back = smooth(seg(u, 0.62, 1.05));
      const g2 = 1 - (1 - go) ** 2;
      P.rx = (-0.22 * pull - 0.5 * g2) * (1 - back); // 뒤로 젖힐수록 펜촉 끝이 앞으로 들림
      P.y = 0.036 * g2 * (1 - back);
      P.z = (-0.012 * pull * (1 - go) + 0.065 * g2) * (1 - back);
      P.sy = 1 - 0.07 * pull * (1 - go) + 0.05 * g2 * (1 - back);
      P.arm = 0.5 * pull * (1 - back);
      P.swing = -0.8 * pull * (1 - back);
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('bite', 0.47)) splash(nibG, 0.045, 7, 0.45, 0.35);
      return true;
    }
    if (state === 'dash') {
      // 움츠렸다 뒤로 젖혀 힘을 모음(0~1.0, 부들부들) → 글씨 쓰듯 앞으로 기울여 펜촉으로 땅에 줄을 쭉(1.0~1.6) → 멈칫하며 바로 섬
      const crouch = smooth(seg(u, 0, 0.4)) * (1 - smooth(seg(u, 0.95, 1.05)));
      const run = u >= 1.0 && u < 1.6 ? 1 : 0;
      const lean = smooth(seg(u, 0.95, 1.1)) * (1 - smooth(seg(u, 1.6, 2.0)));
      P.rx = -0.15 * crouch + 0.55 * lean;
      P.sy = 1 - 0.1 * crouch;
      P.sxz = 1 + 0.05 * crouch;
      P.rz = crouch ? Math.sin(u * 50) * 0.02 : run ? Math.sin(u * 30) * 0.03 : 0;
      P.arm = 0.2 + 0.3 * lean;
      P.swing = -1.1 * lean;
      P.slosh = run;
      P.eyes = 'angry'; P.mouth = 'grit';
      const paw = Math.sin(seg(u, 0.35, 0.5) * PI) + Math.sin(seg(u, 0.65, 0.8) * PI); // 황소처럼 펜촉으로 땅을 두 번 콩콩 긁음
      P.y += 0.007 * paw;
      if (once('paw1', 0.5) || once('paw2', 0.8)) footSplash(2, 0.8);
      if (once('go', 1.0)) { lastTip = null; footSplash(5, 1.3); }
      if (run) penLine(0.014 + 0.005 * Math.sin(u * 17)); // 펜촉이 지나간 자리에 잉크 줄
      if (once('stop', 1.6)) { lastTip = null; const p = C.at(core, 0, 0, 0); splat(p.x, p.z, 0.016, { sats: 4 }); splash(core, 0.004, 4, 0.25, 0.3, 0.0026); } // 멈춘 자리에 잉크가 고임
      if (u >= 1.6 && u < 2.1) { const w = wobble(u - 1.6, 5, 26); P.rx -= 0.12 * w; }
      return true;
    }
    if (state === 'splat') {
      // 만년필 털기: 잉크가 나오라고 펜을 탁탁 두 번 털고(0.15~0.65, 펜촉에 잉크가 맺힘) → 몸을 뒤로 크게 젖혔다가(0.7~1.05)
      // 앞으로 휙 털어(1.2초) 먹물 방울을 멀리 뿌림 → 펜촉이 앞으로 꺾인 채 부르르 → 섬
      const shake = Math.sin(seg(u, 0.15, 0.4) * PI) + Math.sin(seg(u, 0.4, 0.65) * PI);
      const pull = smooth(seg(u, 0.7, 1.05)) * (1 - smooth(seg(u, 1.08, 1.2)));
      const flick = smooth(seg(u, 1.08, 1.2)) * (1 - smooth(seg(u, 1.55, 2.0)));
      P.rx = 0.22 * shake - 0.45 * pull + 0.4 * flick; // 털 때 너무 숙이면 넘어지는 것처럼 보임
      P.y = 0.006 * shake + 0.01 * pull;
      P.z = -0.01 * pull + 0.03 * flick;
      P.sy = 1 - 0.04 * shake + 0.06 * pull - 0.05 * flick;
      P.arm = 0.35 * shake + 0.9 * pull + 0.4 * flick; // 팔을 번쩍 들었다가 털 때 앞으로
      P.swing = 0.6 * pull - 1.2 * flick;
      P.slosh = Math.min(1, shake + flick);
      P.capTilt = -0.25 * pull;
      P.eyes = u < 0.7 ? 'squint' : 'angry'; P.mouth = u < 1.1 ? 'grit' : 'o';
      if (once('drip1', 0.27) || once('drip2', 0.52)) splash(nibG, 0.045, 2, 0.15, 0.1); // 탁탁 털 때 펜촉에서 한두 방울
      if (once('flick', 1.2)) splash(nibG, 0.045, 14, 0.65, 0.55); // 먹물은 펜촉에서만 (뚜껑이 닫혀 있으니 머리에서는 안 나옴)
      if (u > 1.2 && u < 1.7) P.rz = Math.sin(u * 40) * 0.03 * (1 - seg(u, 1.2, 1.7));
      return true;
    }
    if (state === 'howl') {
      // 움츠렸다(0~0.5) → 팔을 번쩍(0.5~0.9) → 모자를 뚜껑처럼 들썩 열고(0.8~) 잉크를 퐁퐁퐁(1.2초에 부름) → 모자가 탁 닫힘(1.9~2.2)
      const crouch = Math.sin(seg(u, 0, 0.6) * PI);
      const open = smooth(seg(u, 0.8, 1.0)) * (1 - smooth(seg(u, 1.85, 2.05)));
      P.sy = 1 - 0.08 * crouch + 0.05 * open;
      P.arm = smooth(seg(u, 0.5, 0.9)) * (1 - smooth(seg(u, 1.9, 2.3)));
      P.capY = 0.012 * open + 0.003 * Math.abs(Math.sin(u * 22)) * open; // 뚜껑처럼 뒤로 젖혀 열림 (몸에서 멀리 떨어지지 않게)
      P.capTilt = -1.0 * open;
      P.rx = -0.08 * open;
      if (open > 0.5) { P.mouth = 'o'; P.eyes = 'closed'; }
      for (const [i, at] of [0.95, 1.2, 1.45].entries()) if (once(`ink${i}`, at)) splash(body, BARREL[1] + 0.004, 5, 0.22, 0.75, 0.0042); // 펜대 꼭대기에서 잉크가 퐁 솟았다 둘레에 후드득
      if (open > 0.6 && u < 1.8) { const n = Math.floor(u / 0.07); if (once(`jet${n}`, 0)) splash(body, BARREL[1] + 0.004, 1, 0.05, 0.55, 0.0028); } // 열려 있는 동안 분수처럼 졸졸
      if (once('shut', 2.05)) splash(cap, 0.01, 5, 0.3);
      if (u >= 2.05) { const w = wobble(u - 2.05, 5, 30); P.sy *= 1 - 0.05 * w; }
      return true;
    }
    if (state === 'tail') {
      // 움츠렸다(0~0.5) → 팽이처럼 한 바퀴 빙글 돌며 팔을 쫙 벌리고 잉크를 둘레로 뿌림(0.9초에 닿음) → 비틀하다 섬
      const crouch = smooth(seg(u, 0, 0.5)) * (1 - smooth(seg(u, 0.55, 0.7)));
      const spin = smooth(seg(u, 0.55, 1.15));
      P.ry = -spin * PI * 2;
      P.sy = 1 - 0.1 * crouch;
      P.rz = 0.22 * Math.sin(spin * PI);
      P.arm = 0.85 * Math.sin(spin * PI) + 0.2 * crouch;
      P.capTilt = 0.2 * Math.sin(spin * PI);
      P.slosh = 1;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('swoosh', 0.9)) { splash(body, 0.09, 12, 0.55, 0.25); footSplash(0, 1.6); }
      if (u >= 1.15) { const w = wobble(u - 1.15, 5, 24); P.rz = 0.08 * w; }
      return true;
    }
    if (state === 'phase') {
      // 쿵쿵 두 번 뛰며(0.1~0.5, 0.6~1.0) 팔을 번쩍 · 모자가 달각달각 · 잉크를 뚝뚝
      const hop = Math.sin(seg(u, 0.1, 0.5) * PI) + Math.sin(seg(u, 0.6, 1.0) * PI);
      P.y = 0.022 * hop;
      P.sy = 1 + 0.06 * hop;
      P.arm = 0.9 + 0.1 * Math.sin(u * 30);
      P.capY = 0.005 * Math.abs(Math.sin(u * 28));
      P.capTilt = 0.08 * Math.sin(u * 24);
      P.slosh = 1;
      P.anger = 1; P.red = 0.6;
      P.eyes = 'angry'; P.mouth = 'grit';
      if (once('s1', 0.5) || once('s2', 1.0)) footSplash(6, 1.4);
      if (u > 1.0) { const w = wobble(u - 1.0, 4, 28); P.sxz *= 1 + 0.05 * w; P.sy *= 1 - 0.07 * w; P.land = Math.max(0, w); }
      return true;
    }
    if (state === 'notice' || state === 'angry') { P.arm = 0.4; P.capY = 0.006; }
    if (state === 'die') { const k = smooth(seg(u, 0.35, 0.6)); P.capTilt = -0.75 * k; P.capY = 0.003 * k; } // 쓰러지면 뚜껑이 툭 열림
    return false;
  };

  // 늦게 따라오기: 몸이 기울거나 뛰면 모자와 팔이 한 박자 늦게 따라오며 출렁 (용수철 셋: 모자 앞뒤·옆, 위아래)
  const lag = { t: null, y: 0, vy: 0, rx: 0, rz: 0, ry: 0, s: [0, 0, 0], v: [0, 0, 0] };
  const clamp = (x, a) => Math.max(-a, Math.min(a, x));
  hooks.apply = (P, { t, dt: fdt = 0 }) => {
    updateInks(Math.min(0.05, fdt));
    const dt = lag.t == null ? 0 : Math.min(0.05, Math.max(0, t - lag.t));
    lag.t = t;
    if (dt > 0) {
      const vy = (P.y - lag.y) / dt, wx = (P.rx - lag.rx) / dt, wz = (P.rz - lag.rz) / dt, wy = (P.ry - lag.ry) / dt;
      const goal = [clamp(-0.1 * wx, 0.3), clamp(-0.1 * wz - 0.02 * wy, 0.3), clamp(-0.12 * vy, 0.006)];
      for (let i = 0; i < 3; i++) { // 덜 잦아드는 용수철 (흔들흔들 두세 번)
        lag.v[i] += ((goal[i] - lag.s[i]) * 320 - lag.v[i] * 13) * dt;
        lag.s[i] += lag.v[i] * dt;
      }
    } else lag.s = [0, 0, 0];
    lag.y = P.y; lag.vy = 0; lag.rx = P.rx; lag.rz = P.rz; lag.ry = P.ry;
    const [lx, lz, ly] = lag.s;
    // 뒤로 젖힐 때(음수)는 뒤쪽 가장자리를 경첩 삼아 열림 (가운데로 돌면 뒤 끝이 펜대에 파고듦)
    const ht = Math.min(0, P.capTilt ?? 0);
    cap.position.set(0, CAP_Y + (P.capY ?? 0) + ly - CR * Math.sin(ht), -CR * (1 - Math.cos(ht)));
    cap.rotation.x = (P.capTilt ?? 0) + lx;
    cap.rotation.z = lz;
    for (const { sh, s } of arms) {
      sh.rotation.z = s * (0.25 + 2.45 * Math.max(-0.2, P.arm ?? 0) + 0.6 * P.limp + 55 * ly) - 0.8 * lz;
      sh.rotation.x = s * (P.swing ?? 0) * 0.6 + 1.2 * lx;
    }
    // 잉크 창: 잉크 높이가 숨 쉬듯 출렁 (움직이면 더 크게)
    const bs = P.bubble ?? 0;
    bubble.visible = bs > 0.02 && P.show > 0.5;
    bubble.scale.setScalar(0.011 * bs);
    ink.scale.y = 0.74 + 0.05 * Math.sin(t * 2.2) + 0.1 * (P.slosh ?? 0) * Math.sin(t * 12);
    // 발밑 웅덩이: 천천히 숨 쉬듯 · 내려앉을 때 철퍽 퍼짐 · 쓰러지면 줄어듦
    const k = 1 + 0.05 * Math.sin(t * 1.6) + 0.22 * (P.land ?? 0);
    pool.visible = P.show > 0; // 쓰러져 사라지면 웅덩이도 함께
    pool.scale.set(0.028 * k * P.show * (1 - 0.5 * P.limp), 1, 0.025 * k * P.show * (1 - 0.5 * P.limp));
  };

  return C.api;
}
